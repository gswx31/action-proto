"""Wait until the maker leaves new feedback on GitHub, then print it and exit.

usage: python tools/watch_feedback.py [--interval 45] [--hours 10]

Run it in the background from the main Claude session; when it exits, the
session is woken up, reads the printed feedback, acts on it, and starts the
watcher again.

What counts as new feedback (repo gswx31/action-proto):
- a new issue (the in-game rating card creates one with the label 평가,
  but any issue the maker opens counts), or
- a new comment on any issue that does NOT contain the marker
  <!-- claude --> (every comment Claude posts carries that marker, so only
  the maker's own replies wake the session).

State lives in feedback/.seen.json (not published).
"""
import argparse
import datetime
import json
import pathlib
import subprocess
import sys
import time

ROOT = pathlib.Path(__file__).resolve().parent.parent
REPO = 'gswx31/action-proto'
MARK = '<!-- claude -->'
STATE = ROOT / 'feedback' / '.seen.json'


def fetch():
    r = subprocess.run(
        ['gh', 'issue', 'list', '-R', REPO, '--state', 'all', '--limit', '100',
         '--json', 'number,title,body,createdAt,state,labels,comments,url'],
        capture_output=True, text=True, encoding='utf-8')
    if r.returncode != 0:
        raise RuntimeError(r.stderr.strip() or 'gh failed')
    return json.loads(r.stdout or '[]')


def load():
    try:
        return json.loads(STATE.read_text(encoding='utf-8'))
    except Exception:
        return None


def save(seen):
    STATE.parent.mkdir(parents=True, exist_ok=True)
    STATE.write_text(json.dumps(seen, ensure_ascii=False, indent=1), encoding='utf-8')


def snapshot(issues):
    return {str(i['number']): sorted(c.get('id', '') for c in i.get('comments', [])) for i in issues}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--interval', type=float, default=45)
    ap.add_argument('--hours', type=float, default=10)
    a = ap.parse_args()
    seen = load()
    end = time.time() + a.hours * 3600
    errors = 0
    while time.time() < end:
        try:
            issues = fetch()
            errors = 0
        except Exception as e:  # network or gh hiccup: keep waiting
            errors += 1
            if errors in (1, 10, 50):
                print(f'[watch] fetch failed ({errors}x): {e}', flush=True)
            time.sleep(a.interval)
            continue
        if seen is None:  # first run: everything that exists now is already known
            seen = snapshot(issues)
            save(seen)
            print(f'[watch] start {datetime.datetime.now():%H:%M}, {len(issues)} issues known', flush=True)
        new = []
        for i in issues:
            key = str(i['number'])
            known = set(seen.get(key, []))
            if key not in seen and MARK not in (i.get('body') or ''):  # issues Claude opens carry the marker
                new.append({'kind': 'new_issue', 'number': i['number'], 'title': i['title'],
                            'url': i['url'], 'labels': [l['name'] for l in i.get('labels', [])],
                            'createdAt': i['createdAt'], 'body': i.get('body', '')})
            for c in i.get('comments', []):
                if c.get('id') in known or MARK in (c.get('body') or ''):
                    continue
                if key in seen:
                    new.append({'kind': 'new_comment', 'number': i['number'], 'title': i['title'],
                                'url': c.get('url') or i['url'], 'createdAt': c.get('createdAt'),
                                'body': c.get('body', '')})
        seen = snapshot(issues)
        save(seen)
        if new:
            print('[watch] NEW FEEDBACK')
            print(json.dumps(new, ensure_ascii=False, indent=1))
            return 0
        time.sleep(a.interval)
    print('[watch] timeout: no new feedback; restart the watcher if still needed')
    return 0


if __name__ == '__main__':
    sys.exit(main())
