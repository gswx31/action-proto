"""Technical go/no-go check of a published game (NOT a feel review): it loads, has no errors,
a fight can start, and a fight can finish both ways.

usage: python tools/live_check.py <slug> [--base https://gswx31.github.io/action-proto/] [--out reports/<slug>/live]
"""
import argparse
import json
import pathlib
import random
import time

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('slug')
    ap.add_argument('--base', default='https://gswx31.github.io/action-proto/')
    ap.add_argument('--out', default='')
    a = ap.parse_args()
    out = pathlib.Path(a.out or ROOT / 'reports' / a.slug / 'live')
    out.mkdir(parents=True, exist_ok=True)
    url = a.base.rstrip('/') + '/' + a.slug + '/'
    rep = {'url': url, 'errors': [], 'console': [], 'checks': {}}
    bust = f'v={int(time.time())}'

    def ok(name, cond, detail=''):
        rep['checks'][name] = bool(cond) if not detail or cond else f'FAIL: {detail}'
        print(('PASS ' if cond else 'FAIL ') + name + ('' if cond else f'  :: {detail}'), flush=True)

    with sync_playwright() as p:
        b = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
        ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True,
                            has_touch=True, locale='ko-KR')
        pg = ctx.new_page()
        pg.on('pageerror', lambda e: rep['errors'].append(str(e)[:300]))
        pg.on('console', lambda m: m.type == 'error' and rep['console'].append(m.text[:200]))

        # 1. real-time load and a few seconds of human-ish input
        pg.goto(f'{url}?{bust}', wait_until='load')
        pg.wait_for_timeout(1500)
        st = pg.evaluate('window.__game && __game.state()')
        ok('loads with __game hook on the title screen', st and st.get('screen') == 'title', st)
        badge = pg.evaluate("(() => { const h = document.querySelector('playtest-kit'); const e = h && h.shadowRoot && h.shadowRoot.querySelector('.badge'); return e ? e.textContent : null; })()")
        ok('kit badge shows a build number', bool(badge) and badge.startswith('v'), badge)
        pg.screenshot(path=str(out / '1_title.png'))
        pg.touchscreen.tap(195, 420)
        pg.wait_for_timeout(700)
        st = pg.evaluate('__game.state()')
        ok('a tap starts the fight', st.get('screen') == 'fight', st.get('screen'))
        random.seed(7)
        t_end = time.time() + 6
        while time.time() < t_end:
            x, y = random.randint(60, 330), random.randint(420, 760)
            if random.random() < 0.5:
                pg.touchscreen.tap(x, y)
            else:
                pg.mouse.move(x, y); pg.mouse.down(); pg.mouse.move(x + random.choice([-60, 60]), y + random.choice([-40, 0, 40]), steps=3); pg.mouse.up()
            pg.wait_for_timeout(random.randint(120, 380))
        pg.screenshot(path=str(out / '2_fight.png'))
        ev = pg.evaluate('__game.events.length')
        ok('input produced game events', ev > 20, ev)

        # 2. deterministic full fights: skilled bot and masher
        for skill, label in ((1, 'skilled'), (0, 'masher')):
            pg.goto(f'{url}?test=1&bot=1&botskill={skill}&seed=1&{bust}', wait_until='load')
            pg.wait_for_timeout(300)
            pg.evaluate('__game.start()')
            res, sim = None, 0
            for _ in range(400):  # up to 400 s of simulated time
                pg.evaluate('__game.advance(1000)')
                sim += 1
                st = pg.evaluate('__game.state()')
                if st.get('screen') == 'result':
                    res = st
                    break
            pg.screenshot(path=str(out / f'3_result_{label}.png'))
            last = pg.evaluate("(() => { const e = __game.events; for (let i = e.length - 1; i >= 0; i--) if (e[i].type === 'result') return e[i]; return null; })()")
            rep[f'{label}_result'] = {'sim_s': sim, 'result_event': last}
            ok(f'{label} bot reaches the result screen', res is not None, f'still {st.get("screen")} after {sim}s')
        rep['errors_total'] = len(rep['errors']) + len(rep['console'])
        ok('no page errors or console errors', rep['errors_total'] == 0, rep['errors'][:3] + rep['console'][:3])
        b.close()
    (out / 'report.json').write_text(json.dumps(rep, ensure_ascii=False, indent=1), encoding='utf-8')
    print(json.dumps({k: rep[k] for k in rep if k.endswith('_result')}, ensure_ascii=False))
    print('ALL OK' if all(v is True for v in rep['checks'].values()) else 'SOME CHECKS FAILED')


if __name__ == '__main__':
    main()
