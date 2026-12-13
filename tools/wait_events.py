"""Block until something the main session should react to happens, print it, exit.

usage: python tools/wait_events.py <journal.jsonl> [--skip kit,late-blade,chain-throw] [--hours 4]

Events (first one wins):
- kit_done: the workflow journal has a result for the agent labelled "kit"
- deployed:<slug>: version.json shows a game number higher than at start
"""
import argparse
import json
import pathlib
import sys
import time

ROOT = pathlib.Path(__file__).resolve().parent.parent


def versions():
    try:
        g = json.loads((ROOT / 'version.json').read_text(encoding='utf-8')).get('games', {})
        return {k: int(v.get('v', 0)) for k, v in g.items()}
    except Exception:
        return {}


def kit_done(journal):
    try:
        lines = pathlib.Path(journal).read_text(encoding='utf-8').splitlines()
    except Exception:
        return False
    kit_ids = set()
    for line in lines:
        try:
            r = json.loads(line)
        except Exception:
            continue
        if r.get('type') == 'started' and r.get('label') == 'kit':
            kit_ids.add(r.get('agentId'))
        if r.get('type') == 'result' and r.get('agentId') in kit_ids:
            return True
    return False


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('journal')
    ap.add_argument('--skip', default='')
    ap.add_argument('--hours', type=float, default=4)
    a = ap.parse_args()
    skip = set(filter(None, a.skip.split(',')))
    start = versions()
    end = time.time() + a.hours * 3600
    while time.time() < end:
        if 'kit' not in skip and kit_done(a.journal):
            print('EVENT kit_done')
            return 0
        now = versions()
        for slug, v in now.items():
            if slug not in skip and v > start.get(slug, 0):
                print(f'EVENT deployed:{slug} v{v}')
                return 0
        time.sleep(15)
    print('EVENT timeout')
    return 0


if __name__ == '__main__':
    sys.exit(main())
