"""Copy a login-free rating (relay_eval item printed by watch_feedback.py) into a GitHub issue,
so the maker can read the reply in '평가 모아보기' without logging in.

usage: python tools/mirror_relay.py <item.json>     (one item, or a list: every relay_eval in it)
prints the new issue URL(s). Issues carry <!-- claude --> so the watcher does not wake on them.
"""
import json
import pathlib
import subprocess
import sys

REPO = 'gswx31/action-proto'
MARK = '<!-- claude -->'
RATES = [('hand', '손맛(타격감)'), ('weight', '묵직함'), ('resp', '조작 반응'), ('again', '또 하고 싶음')]
DIFF = {'easy': '쉬움', 'ok': '적당', 'hard': '어려움'}
DIRS = {'keep': '더 다듬기', 'controls': '조작 바꾸기', 'boss': '보스 바꾸기', 'other': '다른 게임'}


def issue_body(item):
    d = item['data']
    r = d.get('r') or {}
    lines = [f"## {d.get('title', '?')} v{d.get('build', '?')} 평가", '']
    lines += [f"- {name}: {r.get(k) or '-'}" for k, name in RATES]
    lines.append(f"- 난이도: {DIFF.get(d.get('d'), '-')}")
    lines.append(f"- 다음엔: {DIRS.get(d.get('n'), '-')}")
    if (d.get('m') or '').strip():
        lines += ['', '**메모**', d['m'].strip()]
    lines += ['', '---', '**자동 기록**'] + [str(s) for s in (d.get('s') or [])]
    lines += ['', f"_로그인 없이 보낸 평가 · {item.get('time', '')}_", MARK,
              f"<!-- playtest {json.dumps({'slug': d.get('slug'), 'build': d.get('build'), 'r': r, 'd': d.get('d'), 'n': d.get('n'), 'via': 'relay'}, ensure_ascii=False)} -->"]
    return '\n'.join(lines)


def main():
    data = json.loads(pathlib.Path(sys.argv[1]).read_text(encoding='utf-8'))
    items = data if isinstance(data, list) else [data]
    for item in items:
        if item.get('kind') != 'relay_eval':
            continue
        title = item['data'].get('head') or f"[평가] {item['data'].get('title', '?')} v{item['data'].get('build', '?')}"
        r = subprocess.run(['gh', 'issue', 'create', '-R', REPO, '--title', title[:240], '--label', '평가', '--body-file', '-'],
                           input=issue_body(item), capture_output=True, text=True, encoding='utf-8')
        print(r.stdout.strip() or r.stderr.strip())


if __name__ == '__main__':
    main()
