"""시험판 자동 확인: 폰 화면 크기로 한 파일 캔버스 게임을 띄워 시범(가만둠) → 마구 누르기 순으로 돌리고
오류, 프레임 간격, 장면 캡처를 뽑는다.
  python tools/check.py <index.html> <out_dir> [--seconds 24] [--mash 8]
결과: <out_dir>/report.json, <out_dir>/sheet.jpg, <out_dir>/shot_XX.png
*.workers.dev 는 막는다. 글꼴(fonts.googleapis/gstatic)은 허용한다.
"""
import argparse, json, os, random, sys, time
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw, ImageFont

ap = argparse.ArgumentParser()
ap.add_argument('html'); ap.add_argument('out')
ap.add_argument('--seconds', type=float, default=24); ap.add_argument('--mash', type=float, default=8)
ap.add_argument('--w', type=int, default=390); ap.add_argument('--h', type=int, default=844)
A = ap.parse_args()
os.makedirs(A.out, exist_ok=True)
FRAME_JS = """(() => { const ts = []; const raf = window.requestAnimationFrame.bind(window);
  window.__ft = ts; window.requestAnimationFrame = (cb) => raf((t) => { ts.push(t); if (ts.length > 4000) ts.shift(); cb(t); }); })();"""
rep = {'errors': [], 'console': [], 'shots': [], 'frames': {}}
random.seed(3)
with sync_playwright() as p:
    b = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    ctx = b.new_context(viewport={'width': A.w, 'height': A.h}, device_scale_factor=2, is_mobile=True, has_touch=True, locale='ko-KR')
    ctx.route('**/*.workers.dev/**', lambda r: r.abort())
    ctx.add_init_script(FRAME_JS)
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: rep['errors'].append(str(e)[:300]))
    pg.on('console', lambda m: m.type in ('error', 'warning') and rep['console'].append(f'{m.type}: {m.text[:200]}'))
    url = 'file:///' + os.path.abspath(A.html).replace('\\', '/')
    t0 = time.time(); pg.goto(url, wait_until='load')
    marks = [1, 3, 6, 10, 15, A.seconds]
    k = 0
    for m in marks:
        while time.time() - t0 < m: time.sleep(0.05)
        f = os.path.join(A.out, f'shot_{k:02d}.png'); pg.screenshot(path=f, timeout=60000); rep['shots'].append({'t': m, 'phase': 'attract', 'file': f}); k += 1
    # 마구 누르기: 마우스로 누르기, 끌기, 오래 누르기를 섞는다(입력 처리 오류 찾기)
    W, H = A.w, A.h
    tm = time.time()
    while time.time() - tm < A.mash:
        x, y = random.uniform(20, W - 20), random.uniform(H * 0.25, H - 30)
        pg.mouse.move(x, y); pg.mouse.down()
        for _ in range(random.randint(0, 12)):
            x = min(W - 5, max(5, x + random.uniform(-60, 60))); y = min(H - 5, max(5, y + random.uniform(-60, 60))); pg.mouse.move(x, y); time.sleep(0.016)
        time.sleep(random.choice([0.02, 0.08, 0.3, 0.7])); pg.mouse.up(); time.sleep(random.uniform(0.02, 0.25))
    f = os.path.join(A.out, f'shot_{k:02d}.png'); pg.screenshot(path=f); rep['shots'].append({'t': round(time.time() - t0, 1), 'phase': 'after mash', 'file': f})
    ft = pg.evaluate('window.__ft || []')
    b.close()
if len(ft) > 10:
    d = sorted(ft[i + 1] - ft[i] for i in range(len(ft) - 1))
    rep['frames'] = {'n': len(d), 'p50_ms': round(d[len(d) // 2], 2), 'p95_ms': round(d[int(len(d) * 0.95)], 2), 'max_ms': round(d[-1], 2),
                     'note': 'headless Chromium on this PC; compare runs, not absolute phone fps'}
ims = [Image.open(s['file']).resize((195, 422)) for s in rep['shots']]
sheet = Image.new('RGB', (len(ims) * 201, 450), 'white'); d = ImageDraw.Draw(sheet)
try: fnt = ImageFont.truetype('C:/Windows/Fonts/malgunbd.ttf', 16)
except Exception: fnt = None
for i, (im, s) in enumerate(zip(ims, rep['shots'])):
    sheet.paste(im, (i * 201, 0)); d.text((i * 201 + 4, 426), f"{s['t']}s {s['phase']}", fill='black', font=fnt)
sheet.save(os.path.join(A.out, 'sheet.jpg'), quality=85)
json.dump(rep, open(os.path.join(A.out, 'report.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(json.dumps({'errors': rep['errors'][:5], 'console': rep['console'][:5], 'frames': rep['frames'], 'sheet': os.path.join(A.out, 'sheet.jpg')}, ensure_ascii=False))
