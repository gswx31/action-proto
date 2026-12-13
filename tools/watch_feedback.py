"""Wait until the maker leaves new feedback, then print it and exit.

usage: python tools/watch_feedback.py [--interval 45] [--hours 10] [--topic ap-...] [--state path] [--no-github]

Run it in the background from the main Claude session; when it exits, the
session is woken up, reads the printed feedback, acts on it, and starts the
watcher again.

Two channels:
1. GitHub (repo gswx31/action-proto), for people logged in to GitHub:
   - a new issue that does not carry the marker <!-- claude --> (the rating
     card's "깃허브로 보내기" creates one with the label 평가), or
   - a new comment without the marker (every comment Claude posts carries it,
     so only the maker's own replies wake the session).
2. The login-free relay (ntfy.sh topic used by shared/playtest.js):
   - {"k":"eval",...} from the rating card's "바로 보내기"
   - {"k":"talk",...} from the hub's message box
   ntfy keeps messages about 12 hours, so feedback sent while this PC is off
   for longer than that is lost from the relay (GitHub issues are kept).

State lives in feedback/.seen.json (not published).
"""
import argparse
import datetime
import json
import pathlib
import subprocess
import sys
import time
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
REPO = 'gswx31/action-proto'
TOPIC = 'ap-8f3ed0c76f6d4f368dfd'
MARK = '<!-- claude -->'


def fetch_issues():
    r = subprocess.run(
        ['gh', 'issue', 'list', '-R', REPO, '--state', 'all', '--limit', '100',
         '--json', 'number,title,body,createdAt,state,labels,comments,url'],
        capture_output=True, text=True, encoding='utf-8')
    if r.returncode != 0:
        raise RuntimeError(r.stderr.strip() or 'gh failed')
    return json.loads(r.stdout or '[]')


def http_get(url, limit=200_000):
    req = urllib.request.Request(url, headers={'User-Agent': 'action-proto-watch'})
    with urllib.request.urlopen(req, timeout=20) as r:
        return r.read(limit).decode('utf-8', 'replace')


def fetch_relay(topic, since):
    text = http_get(f'https://ntfy.sh/{topic}/json?poll=1&since={since}')
    out = []
    for line in text.splitlines():
        try:
            m = json.loads(line)
        except Exception:
            continue
        if m.get('event') == 'message':
            out.append(m)
    return out


def relay_item(m):
    body = m.get('message', '')
    att = m.get('attachment') or {}
    if att.get('url') and att.get('size', 0) <= 200_000:  # long bodies arrive as a file
        try:
            body = http_get(att['url'])
        except Exception as e:
            body = f'(attachment unreadable: {e})'
    when = datetime.datetime.fromtimestamp(m.get('time', 0)).strftime('%m-%d %H:%M:%S')
    try:
        data = json.loads(body)
    except Exception:
        data = None
    if isinstance(data, dict) and data.get('k') in ('eval', 'talk'):
        return {'kind': 'relay_' + data['k'], 'id': m.get('id'), 'time': when, 'data': data}
    return {'kind': 'relay_raw', 'id': m.get('id'), 'time': when, 'text': str(body)[:2000]}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--interval', type=float, default=45)
    ap.add_argument('--hours', type=float, default=10)
    ap.add_argument('--topic', default=TOPIC)
    ap.add_argument('--state', default=str(ROOT / 'feedback' / '.seen.json'))
    ap.add_argument('--no-github', action='store_true')
    a = ap.parse_args()
    state_path = pathlib.Path(a.state)
    try:
        seen = json.loads(state_path.read_text(encoding='utf-8'))
    except Exception:
        seen = None
    first = seen is None
    seen = seen or {}
    issues_seen = seen.get('issues')
    if issues_seen is None:  # older state format: issue snapshot at top level
        issues_seen = {k: v for k, v in seen.items() if not k.startswith('_')} if not first else None
    relay_t = seen.get('_relay_t')       # unix time of the newest relay message handled
    relay_ids = list(seen.get('_relay_ids', []))

    def save():
        state_path.parent.mkdir(parents=True, exist_ok=True)
        state_path.write_text(json.dumps({'issues': issues_seen, '_relay_t': relay_t, '_relay_ids': relay_ids[-300:]},
                                         ensure_ascii=False, indent=1), encoding='utf-8')

    end = time.time() + a.hours * 3600
    errors = 0
    announced = False

    def failed(where, e):
        nonlocal errors
        errors += 1
        if errors in (1, 10, 50):
            print(f'[watch] {where} fetch failed ({errors}x): {e}', flush=True)

    while time.time() < end:
        new, ok_any = [], False
        # --- relay (login-free); a failed round advances nothing, so nothing is lost ---
        try:
            if relay_t is None:  # first run: whatever is already there counts as handled
                msgs = fetch_relay(a.topic, 'all')
                relay_t = max([m.get('time', 0) for m in msgs] + [int(time.time())])
                relay_ids = [m.get('id') for m in msgs]
            else:
                for m in fetch_relay(a.topic, max(0, int(relay_t) - 2)):
                    if m.get('id') in relay_ids:
                        continue
                    relay_ids.append(m.get('id'))
                    relay_t = max(relay_t, m.get('time', 0))
                    new.append(relay_item(m))
            ok_any = True
        except Exception as e:
            failed('relay', e)
        # --- GitHub ---
        if not a.no_github:
            try:
                issues = fetch_issues()
                snap = {str(i['number']): sorted(c.get('id', '') for c in i.get('comments', [])) for i in issues}
                if issues_seen is not None:
                    for i in issues:
                        key = str(i['number'])
                        known = set(issues_seen.get(key, []))
                        if key not in issues_seen and MARK not in (i.get('body') or ''):
                            new.append({'kind': 'new_issue', 'number': i['number'], 'title': i['title'], 'url': i['url'],
                                        'labels': [l['name'] for l in i.get('labels', [])],
                                        'createdAt': i['createdAt'], 'body': i.get('body', '')})
                        if key in issues_seen:
                            for c in i.get('comments', []):
                                if c.get('id') in known or MARK in (c.get('body') or ''):
                                    continue
                                new.append({'kind': 'new_comment', 'number': i['number'], 'title': i['title'],
                                            'url': c.get('url') or i['url'], 'createdAt': c.get('createdAt'),
                                            'body': c.get('body', '')})
                issues_seen = snap
                ok_any = True
            except Exception as e:
                failed('github', e)
        if ok_any:
            errors = 0
            save()
        if not announced:
            announced = True
            print(f'[watch] running {datetime.datetime.now():%H:%M} (relay topic {a.topic}, github {"off" if a.no_github else "on"})', flush=True)
        if new:
            print('[watch] NEW FEEDBACK')
            print(json.dumps(new, ensure_ascii=False, indent=1))
            return 0
        time.sleep(a.interval)
    print('[watch] timeout: no new feedback; restart the watcher if still needed')
    return 0


if __name__ == '__main__':
    sys.exit(main())
