"""Publish one game's current state to GitHub Pages.

usage: python tools/deploy.py <slug|hub> "<short note in Korean>"

- Does nothing (exit 0) until the maker approves publishing, i.e. until the
  file .deploy-ok exists in the repo root. Agents may call it freely.
- Bumps that game's number in version.json, stamps <meta name="build"> into
  <slug>/index.html, then commits and pushes only that game's folder plus the
  shared kit, hub page and version.json (so a half-edited other game is never
  published).
- One deploy at a time (lock directory .deploy.lock).
"""
import datetime
import json
import os
import pathlib
import re
import subprocess
import sys
import time

ROOT = pathlib.Path(__file__).resolve().parent.parent
SITE = 'https://gswx31.github.io/action-proto/'


def git(*args, check=True):
    r = subprocess.run(['git', *args], cwd=ROOT, capture_output=True, text=True, encoding='utf-8')
    if check and r.returncode != 0:
        raise SystemExit(f"git {' '.join(args)} failed: {r.stderr.strip() or r.stdout.strip()}")
    return r


def stamp(html, build):
    tag = f'<meta name="build" content="{build}">'
    if re.search(r'<meta name="build" content="[^"]*">', html):
        return re.sub(r'<meta name="build" content="[^"]*">', tag, html, count=1)
    m = re.search(r'<head[^>]*>', html)
    if not m:
        raise SystemExit('no <head> tag to stamp the build number into')
    return html[:m.end()] + '\n' + tag + html[m.end():]


def same_as_last_upload(slug):
    """True when <slug>/index.html differs from the committed one only by the build stamp."""
    norm = lambda s: re.sub(r'<meta name="build" content="[^"]*">', '', s).replace('\r\n', '\n')
    prev = git('show', f'HEAD:{slug}/index.html', check=False)
    if prev.returncode != 0:
        return False  # never uploaded
    cur = (ROOT / slug / 'index.html').read_text(encoding='utf-8')
    return norm(prev.stdout) == norm(cur)


def main():
    if len(sys.argv) < 2:
        print(__doc__)
        return 2
    slug = sys.argv[1].strip().strip('/')
    note = (sys.argv[2] if len(sys.argv) > 2 else '').strip()[:200]
    if not (ROOT / '.deploy-ok').exists():
        print('deploy skipped: not approved yet (.deploy-ok missing). Nothing was published.')
        return 0
    if slug != 'hub' and not (ROOT / slug / 'index.html').exists():
        print(f'no such game folder: {slug}/index.html')
        return 1

    lock = ROOT / '.deploy.lock'
    t0 = time.time()
    while True:
        try:
            os.mkdir(lock)
            break
        except FileExistsError:
            if time.time() - t0 > 240:
                print('deploy lock timeout (another deploy stuck?)')
                return 1
            time.sleep(1)
    try:
        if slug != 'hub' and same_as_last_upload(slug):
            print(f'deploy skipped: {slug} has not changed since its last upload')
            return 0
        vf = ROOT / 'version.json'
        data = json.loads(vf.read_text(encoding='utf-8')) if vf.exists() else {}
        games = data.setdefault('games', {})
        now = datetime.datetime.now()
        paths = ['shared', 'index.html', 'version.json', '.nojekyll', '.gitignore']
        if slug != 'hub':
            g = games.setdefault(slug, {'v': 0})
            g['v'] = int(g.get('v', 0)) + 1
            g['time'] = now.strftime('%m-%d %H:%M')
            g['note'] = note
            hist = g.setdefault('history', [])
            hist.insert(0, {'v': g['v'], 'time': g['time'], 'note': note})
            del hist[20:]
            f = ROOT / slug / 'index.html'
            f.write_text(stamp(f.read_text(encoding='utf-8'), g['v']), encoding='utf-8')
            paths.insert(0, slug)
        data['updated'] = now.isoformat(timespec='seconds')
        vf.write_text(json.dumps(data, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')

        existing = [p for p in paths if (ROOT / p).exists()]
        git('add', '--', *existing)
        if git('diff', '--cached', '--quiet', check=False).returncode == 0:
            print('nothing new to deploy')
            return 0
        head = f"{slug} v{games[slug]['v']}: {note}" if slug != 'hub' else f'hub: {note}'
        git('commit', '-q', '-m', head + '\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>')
        r = git('push', '-q', 'origin', 'main', check=False)
        if r.returncode != 0:
            git('pull', '--rebase', '-q', 'origin', 'main')
            git('push', '-q', 'origin', 'main')
        url = SITE + ('' if slug == 'hub' else slug + '/')
        print(f'deployed: {head} -> {url} (GitHub Pages usually updates within 1-2 minutes)')
        return 0
    finally:
        try:
            os.rmdir(lock)
        except OSError:
            pass


if __name__ == '__main__':
    sys.exit(main())
