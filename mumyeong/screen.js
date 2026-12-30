// 무명검객 화면: 들판 위의 글자와 단추, 스킬 단추, 이름표와 말풍선, 장비와 스킬과 지역 이동 창, 캐릭터 고르기와 전직, 제목, 방치 보상, 승리 창, 끝 카드.
// 3D는 건드리지 않아요. ctx.root 안에 DOM만 넣어요. 클래스와 움직임 이름은 h-로 시작하고, on이나 ok 같은 상태 이름은 h- 클래스에 붙여서만 써요.
// refresh()는 바뀐 값만 DOM에 써요. 화면 시간은 느려짐이 없는 진짜 시간(time.raw)으로 흘러요.
// 화면에 뜨는 글은 실제 게임에서 쓰는 짧은 말로만 써요: 단추와 이름표는 낱말, 알림은 '은자가 부족합니다' 꼴. 풀어 쓴 설명은 넣지 않아요.
import { S, save, wipe, bus, view, time, toScreen, report, buzz, clamp, lerp, smooth, damp, rnd, V, fmtNum, level, capped, JOB_LV, JOB_MAX, PER, pf, hasPf, ALL } from './core.js';
import { GRADE, inkOf, SLOT_IDS, ownCount, gearName, uniqOf, uniqName, canUpGear, boxCost, offer, hushIt, gainOf, power, ZONES, TOLL, masterTitle, STAGES, stageNow, stageLock, heroStats, jobStats, killNeed, killsLeft } from './data.js';
import { LINES, LINE_IDS, roleOf, skTop, jobName, skillOf, skillC, codeOf, lvOf, pool, rankOf, rankC, nextC, valC, line, pts, spent, canUp, raise, autoSpend, setSlot, usePreset, resetCost, resetSkills, tint } from './mu.js';
import { COIN } from './signs.js';
import { make, put, putH, tog, setX, anim, stop, POP, NOPE, GLOW, tagOf, svg, IC, cut, ring, GOLD, headHTML, trayHTML, railOf } from './ui_kit.js';
import { pic, maskPic, skPic, heroPic } from './pics.js';
import { GEAR_CSS, GEAR_HTML, makeGearUi } from './gear_ui.js';
import { BOOK_CSS, BOOK_HTML, makeBookUi } from './book_ui.js';
import { SHOP_CSS, SHOP_HTML, makeShopUi } from './shop_ui.js';
import { QI_CSS, QI_HTML, makeQiUi } from './qi_ui.js';
import { BREW, BREW_IDS, brewLeft, qiOpen, qiGain, canReborn, canLearn, QI_IDS, qiLv, speed, RE_EXP, RE_TOP, wayOpen, wayNeed } from './grow.js';
import { UNIQ } from './uniq.js';
import { MINI_CSS, makeMini } from './minimap.js';

const r2 = (v) => +v.toFixed(2);
const euro = (w) => { const k = (w.charCodeAt(w.length - 1) - 0xac00) % 28; return `${w}${k && k !== 8 ? '으로' : '로'}`; }; // 검객으로, 검호로
const spanOf = (sec) => { const m = Math.max(1, Math.round(sec / 60)), h = Math.floor(m / 60), r = m % 60; return h ? (r ? `${h}시간 ${r}분` : `${h}시간`) : `${m}분`; };

// 붉은 도장. 칭호를 새기고, 세 글자 칭호는 옛 도장처럼 끝에 '인'을 붙여 네 칸을 채워요. 못 새기는 칭호면 '무명'
function sealIn(nick) {
  const t = /\s/.test(nick) || nick.length > 4 || nick.length < 2 ? '무명' : nick.length === 3 ? `${nick}인` : nick;
  return [...t].map((c) => `<i>${c}</i>`).join('');
}
const TILT = [[-2, 1.05], [1.6, 0.97], [-1.2, 1.06], [2, 1]]; // 붓글씨처럼 글자마다 기울기와 크기를 조금씩 달리해요
const vert = (t) => [...t].map((c, i) => `<i style="--r:${TILT[i % 4][0]}deg;--z:${TILT[i % 4][1]};--d:${i}">${c}</i>`).join('');
const GAME = '떠돌이 검객 키우기'; // 게임 이름. index.html에 적힌 이름과 같게 맞춰요(스토어판은 build.mjs가 이 줄을 바꿔요). 화면에 보이는 금빛 이름은 img/title_1.webp와 title_2.webp예요. 이름이 바뀌면 python/mumyeong에서 node art/make.mjs load 로 다시 뽑아요

// ───────── 그림판으로 그리는 바탕: 한지와 붓 자국 ─────────
function hanji() {
  const n = 200, c = document.createElement('canvas'); c.width = c.height = n;
  const g = c.getContext('2d'); g.fillStyle = '#f1e6cd'; g.fillRect(0, 0, n, n); g.lineCap = 'round';
  const tile = (x, y, m, f) => { for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const X = x + i * n, Y = y + j * n; if (X > -m && X < n + m && Y > -m && Y < n + m) f(X, Y); } }; // 가장자리를 넘는 것은 맞은편에도 그려서 이어 붙인 티를 없애요
  for (let k = 0; k < 22; k++) { // 옅은 얼룩
    const r = rnd(18, 46), col = k % 2 ? '150,112,62' : '255,250,236';
    tile(rnd(n), rnd(n), r, (x, y) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${col},.1)`); q.addColorStop(1, `rgba(${col},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); });
  }
  for (let k = 0; k < 110; k++) { // 닥나무 섬유
    const a = rnd(Math.PI * 2), l = rnd(8, 34), b = rnd(-0.22, 0.22), dx = Math.cos(a) * l, dy = Math.sin(a) * l, w = rnd(0.4, 1.1);
    const ink = k % 3 ? `rgba(122,92,52,${rnd(0.07, 0.2).toFixed(2)})` : `rgba(255,252,242,${rnd(0.25, 0.5).toFixed(2)})`;
    tile(rnd(n), rnd(n), 40, (x, y) => { g.strokeStyle = ink; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + dx / 2 - dy * b, y + dy / 2 + dx * b, x + dx, y + dy); g.stroke(); });
  }
  return c.toDataURL('image/jpeg', 0.88);
}
// 명령판과 창의 바탕이 되는 돌. 얼룩과 정 자국과 실금이 있어요
function stone() {
  const n = 192, c = document.createElement('canvas'); c.width = c.height = n;
  const g = c.getContext('2d'); g.fillStyle = '#35312c'; g.fillRect(0, 0, n, n); g.lineCap = 'round';
  const tile = (x, y, f) => { for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) f(x + i * n, y + j * n); };
  for (let k = 0; k < 26; k++) { const r = rnd(16, 44), col = k % 2 ? '12,9,7' : '128,114,96'; tile(rnd(n), rnd(n), (x, y) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${col},.17)`); q.addColorStop(1, `rgba(${col},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }); }
  for (let k = 0; k < 900; k++) { g.fillStyle = k % 2 ? `rgba(0,0,0,${rnd(0.08, 0.26).toFixed(2)})` : `rgba(214,196,164,${rnd(0.03, 0.11).toFixed(2)})`; const z = rnd(0.6, 1.9); g.fillRect(rnd(n), rnd(n), z, z); }
  for (let k = 0; k < 7; k++) { // 실금. 어두운 줄 밑에 밝은 줄을 붙여 파인 것처럼 보여요
    const pts2 = [[rnd(n), rnd(n)]], a = rnd(6); for (let i = 0; i < 5; i++) { const p = pts2[i]; pts2.push([p[0] + Math.cos(a + rnd(-0.7, 0.7)) * 11, p[1] + Math.sin(a + rnd(-0.7, 0.7)) * 11]); }
    tile(0, 0, (x, y) => { for (const [d, ink] of [[1, 'rgba(206,186,150,.12)'], [0, 'rgba(0,0,0,.42)']]) { g.strokeStyle = ink; g.lineWidth = 1; g.beginPath(); pts2.forEach((p, i) => (i ? g.lineTo(x + p[0], y + p[1] + d) : g.moveTo(x + p[0], y + p[1] + d))); g.stroke(); } });
  }
  return c.toDataURL('image/jpeg', 0.86);
}
// 마른 붓이 지나간 자국. 뒤로 갈수록 갈라져요. w: 길이, h: 붓 폭, down이면 위에서 아래로
function brush(w, h, down) {
  const c = document.createElement('canvas'); c.width = down ? h : w; c.height = down ? w : h;
  const g = c.getContext('2d'), n = Math.round(h / 2), ph = rnd(6), bend = (x) => Math.sin((x / w) * 2.4 + ph) * h * 0.022;
  if (down) { g.translate(h, 0); g.rotate(Math.PI / 2); }
  g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const v = (i + 0.5) / n, e = Math.sin(v * Math.PI), y = h * (0.07 + 0.86 * v) + rnd(-1.5, 1.5); // e: 붓 한가운데가 1, 가장자리가 0
    const end = w * (0.985 - (1 - e) * rnd(0.03, 0.14) - rnd(0.06)), dry = w * rnd(0.42, 0.88);
    let x = w * (0.012 + (1 - e) * rnd(0.01, 0.06) + rnd(0.012));
    g.lineWidth = rnd(1.8, 4);
    while (x < end) {
      const wet = x < dry, to = Math.min(end, wet ? dry + rnd(w * 0.08) : x + rnd(w * 0.03, w * 0.13)), mid = (x + to) / 2;
      g.strokeStyle = `rgba(20,15,11,${((wet ? 0.62 : 0.4) + 0.3 * e).toFixed(2)})`;
      g.beginPath(); g.moveTo(x, y + bend(x)); g.quadraticCurveTo(mid, y + bend(mid), to, y + bend(to)); g.stroke();
      x = to + rnd(w * 0.006, w * 0.045);
    }
  }
  return c;
}

// ───────── 모양새 ─────────
const CSS = `${GEAR_CSS}
:where(.h-root) :where(h1,h2,p,ul,li){margin:0;padding:0;list-style:none;font-size:inherit;font-weight:inherit}
:where(.h-root) :where(i,em){font-style:normal}
:where(.h-root) :where(b,h1,h2){font-family:var(--fh);font-weight:700}
.h-root,.h-root *,.h-root *::before,.h-root *::after{box-sizing:border-box}
.h-root [hidden]{display:none!important}
.h-root svg{display:block;width:100%;height:100%}
.h-root{position:fixed;inset:0;z-index:5;overflow:hidden;pointer-events:none;color:var(--pap);font:15px/1.4 var(--fb);font-synthesis:none;word-break:keep-all;text-align:left;
-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;-webkit-text-size-adjust:100%;
--g2:#f3d48a;--dim:rgba(241,230,205,.72);--ik2:rgba(42,33,25,.78);--ln:rgba(42,33,25,.17)}

/* 바탕 셋: 옻칠한 나무판(h-lac), 한지(h-pap), 금테 두른 돌판(h-stn). 모서리를 깎고 안쪽에 가는 줄을 둘러요 */
.h-lac,.h-pap,.h-stn{position:relative;isolation:isolate}
.h-lac::before,.h-lac::after,.h-pap::before,.h-pap::after{content:"";position:absolute;inset:0;z-index:-1;pointer-events:none}
.h-lac::before{clip-path:${cut(8)};background:linear-gradient(180deg,rgba(255,232,190,.13),rgba(255,232,190,.02) 42%,rgba(0,0,0,.14)),repeating-linear-gradient(91deg,rgba(255,206,140,.045) 0 1px,rgba(255,206,140,0) 1px 5px,rgba(0,0,0,.07) 5px 6px,rgba(0,0,0,0) 6px 11px),rgba(26,20,14,.82)}
.h-lac::after{clip-path:${ring(8, 3, 4)};background:linear-gradient(180deg,rgba(228,183,95,.8),rgba(190,138,56,.42))}
.h-pap{color:var(--ink)}
.h-pap::before{clip-path:${cut(14)};background:radial-gradient(130% 80% at 50% 0,rgba(255,250,235,.4),rgba(150,112,62,.17)),var(--h-hanji,none),var(--pap)}
.h-pap::after{clip-path:${ring(14, 5, 6.2, 9, 9.7)};background:rgba(92,66,36,.5)}
.h-pap .h-lac{color:var(--pap)}
.h-pap .h-lac::before{background:linear-gradient(180deg,#4a3926,#241a11 72%)}
.h-stn{color:#f4efe2;--ink:#f4efe2;--ik2:rgba(244,239,226,.76);--ln:rgba(214,170,92,.26)}
.h-stn::before{content:"";position:absolute;inset:0;z-index:-1;pointer-events:none;border:3px solid #a57a34;border-color:#d8ae5c #97702f #6f4f1e #b98c40;background:linear-gradient(180deg,rgba(255,232,190,.1),rgba(0,0,0,.28)),var(--h-stone,none),#35312c;box-shadow:0 0 0 1px #150f09,inset 0 0 0 1px #1a120a,inset 0 0 0 2px rgba(255,226,160,.16),inset 0 0 26px rgba(0,0,0,.6)}
.h-stn h2,.h-stn .h-mn b,.h-stn .h-mj b,.h-stn .h-mv b{color:var(--g2)}
.h-stn .h-mn i{color:#fff}
.h-stn .h-ms,.h-stn .h-mv{color:#f4efe2}
.h-stn .h-scroll{scrollbar-color:rgba(214,170,92,.5) transparent}
/* 네모난 칸: 두꺼운 금테와 안쪽 그림자. 장비는 등급 색 테두리 */
.h-cel,.h-b.h-cel{position:relative;display:block;padding:0;border:2px solid var(--gc,#a57a34);background:radial-gradient(circle at 50% 38%,#4b4132,#17120d 88%);box-shadow:0 0 0 1px #120c07,inset 0 0 0 1px rgba(0,0,0,.65),inset 0 3px 7px rgba(0,0,0,.7)}
.h-seal{display:inline-grid;flex:none;grid-auto-flow:column;grid-template-rows:1fr 1fr;direction:rtl;padding:.2em .22em;background:var(--seal);color:#fcefdb;font:700 15px/1.06 var(--fh);text-align:center;clip-path:polygon(3% 5%,20% 0,46% 3%,78% 0,97% 4%,100% 28%,96% 51%,100% 80%,95% 97%,70% 100%,45% 96%,17% 100%,0 95%,4% 64%,0 36%);transform:rotate(-4deg)}
.h-seal i{width:1.08em}
.h-tray{display:block;position:relative;isolation:isolate;flex:none;width:60px;height:60px;--gc:#c9bfa8}
.h-tray::before,.h-tray::after{content:"";position:absolute;inset:0;z-index:-1}
.h-tray::before{clip-path:${cut(7)};background:radial-gradient(circle at 50% 46%,#4a3a25,#1c150f 80%)}
.h-tray::after{clip-path:${ring(7, 2, 3.3)};background:var(--gc)}
.h-pic{position:absolute;inset:5px}

/* 누르는 것 */
.h-b{position:relative;appearance:none;-webkit-appearance:none;margin:0;border:0;border-radius:0;padding:0;background:none;color:inherit;font:15px/1.25 var(--fb);text-align:center;cursor:pointer;pointer-events:auto;touch-action:manipulation;transition:transform .13s ease-out}
.h-b:active{transform:translateY(1px) scale(.96);transition-duration:.04s}
.h-b:focus{outline:none}
.h-b:focus-visible{outline:2px solid var(--g2);outline-offset:1px}
.h-big{display:grid;place-items:center;width:100%;height:54px;font:700 18px/1 var(--fh)}
.h-gold,.h-pap .h-gold{color:#2a1c0d}
.h-gold::before,.h-pap .h-gold::before{background:${GOLD}}
.h-gold::after{background:rgba(74,45,12,.5)}

/* 모드에 따라 보이고 숨기기 */
.h-tl,.h-tr,.h-bot,.h-live,.h-sh{opacity:0;visibility:hidden;transition:opacity .22s,transform .22s,visibility 0s .22s}
.h-tl{transform:translate3d(-24px,0,0)}.h-bot{transform:translate3d(0,26px,0)}
.h-root[data-m=field]>:is(.h-tl,.h-tr,.h-bot,.h-live,.h-sh),.h-root[data-m=title]>.h-tr{opacity:1;visibility:visible;transform:none;transition:opacity .4s .08s,transform .55s .08s cubic-bezier(.2,.8,.2,1),visibility 0s}
.h-sh{position:absolute;left:0;right:0}
.h-sh1{top:0;height:calc(var(--st) + 130px);background:linear-gradient(180deg,rgba(14,10,7,.42),rgba(14,10,7,0))}
.h-sh2{bottom:0;height:calc(var(--sb) + 250px);background:linear-gradient(0deg,rgba(14,10,7,.58),rgba(14,10,7,0))}

/* 위 왼쪽: 칭호와 전투력. 화면 왼쪽 끝에 꽂힌 나무패 */
.h-tl{position:absolute;z-index:3;left:0;top:calc(var(--st) + 8px);padding:7px 22px 9px calc(var(--sl) + 14px);contain:layout style}
.h-tl::before,.h-tl::after{left:-20px}
.h-tl::before{clip-path:${cut(9)}}
.h-tl::after{clip-path:${ring(9, 3, 4)}}
.h-nick{display:inline-block;font:700 15px/1.3 var(--fh);color:var(--g2);white-space:nowrap;transform-origin:0 50%}
.h-pw{display:flex;align-items:baseline;gap:5px;font-size:13.5px;color:var(--dim)}
.h-pw b{display:inline-block;font-size:16.5px;color:var(--g2);font-variant-numeric:tabular-nums}

/* 마신 영약과 남은 시간. 나무패 바로 아래에 줄지어요 */
.h-brs{position:absolute;z-index:3;left:calc(var(--sl) + 8px);top:calc(var(--st) + 94px);max-width:calc(100% - var(--sl) - var(--sr) - 190px);display:flex;flex-wrap:wrap;gap:3px 4px}
.h-root:not([data-m=field]) .h-brs{display:none}
.h-br{display:flex;align-items:center;gap:4px;height:21px;padding:0 8px 0 3px;background:rgba(14,10,7,.68);box-shadow:inset 0 0 0 1px var(--bc)}
.h-br i{width:15px;height:15px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff 0 10%,var(--bc) 48%,#2a120a 110%)}
.h-br b{font:700 12.5px/1 var(--fb);color:#fff;font-variant-numeric:tabular-nums}

/* 오른쪽: 은자와 소리. 맨 위 오른쪽은 토스 단추 자리라 비워 둬요 */
.h-tr{position:absolute;z-index:16;right:0;top:calc(var(--st) + 60px);display:flex;gap:5px;padding-right:calc(var(--sr) + 8px);contain:layout style}
.h-root[data-m=title] .h-optb,.h-root:not([data-m=title]) .h-mute:not(.h-optb){display:none}
.h-root[data-m=title] .h-tr{right:auto;left:calc(var(--sl) + 10px);top:calc(var(--st) + 10px)}
.h-cn{display:flex;align-items:center;gap:5px;margin-top:3px}
.h-cn i{width:17px;height:17px}
.h-cn b{font-size:16.5px;line-height:1.15;font-variant-numeric:tabular-nums;white-space:nowrap}
.h-mute{width:48px;height:48px;padding:12px}
.h-mute .off,.h-mute.no .on{display:none}
.h-mute.no .off{display:inline}
.h-mute.no{color:rgba(241,230,205,.55)}

/* 아래: 전직 줄, 보스 줄, 명령판 */
.h-bot{position:absolute;z-index:2;left:0;right:0;bottom:0;max-width:520px;margin:0 auto;padding:0 calc(var(--sr) + 5px) calc(var(--sb) + 5px) calc(var(--sl) + 5px);display:flex;flex-direction:column;gap:6px}
.h-row{display:flex;align-items:center;gap:9px;width:100%;min-height:52px;padding:5px 7px 5px 11px;text-align:left}
.h-mk{flex:none;width:36px;height:37px}
.h-rt{flex:1;min-width:0}
.h-rt b,.h-rt em{display:block;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.h-rt b{font-size:clamp(15px,4.5vw,17px);line-height:1.3}
.h-rt em{font-size:13.5px;line-height:1.3;color:var(--dim)}
.h-go{position:relative;isolation:isolate;flex:none;display:grid;place-items:center;height:40px;padding:1px 13px 0;font:700 16px/1 var(--fh);white-space:nowrap;clip-path:${cut(6)};background:rgba(241,230,205,.14);color:var(--dim)}
.h-next:not(.ok) .h-rt b{color:var(--dim)}
.h-next:not(.ok) .h-mk{opacity:.66}
.h-next.ok::after{clip-path:${ring(8, 2, 4)};background:linear-gradient(180deg,#f8dea0,#c99238)}
.h-next.ok .h-rt em{color:var(--g2)}
.h-next.ok .h-go{background:${GOLD};color:#2a1c0d}
.h-next.ok .h-go::after{content:"";position:absolute;inset:0;z-index:-1;background:#fff8e0;opacity:0;animation:h-glow 2.8s ease-in-out infinite}

/* 권장 전투력이 모자란 보스: 도전은 그대로 할 수 있고, 줄 아래에 지금까지 모은 만큼 막대가 차올라요 */
.h-hq{display:none;position:absolute;left:3px;right:3px;bottom:3px;height:5px;overflow:hidden;background:#0d0906;box-shadow:0 -1px 0 #6f4f1e;pointer-events:none}
.h-hq i{display:block;height:100%;background:linear-gradient(180deg,#ffb27a,#cf3b24 55%,#8f1f14);transform-origin:0 50%;transform:scaleX(0)}
.h-next.low{padding-bottom:9px}
.h-next.low .h-hq{display:block}
.h-next.low.ok .h-go{background:linear-gradient(180deg,#7a4a2c,#4a2716);color:#ffe3b0}
.h-next.low.ok .h-go::after{display:none}

/* 명령판: 왼쪽에 초상과 체력, 가운데 스킬 네 칸, 오른쪽 장비 여섯 칸, 맨 아래 단추 일곱 */
.h-cmd{--ch:46px;--sw:56px;--gw:44px;--fw:47px;display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:7px 8px;padding:10px 9px 9px}
.h-cmd::after{content:"";position:absolute;inset:-2px;z-index:-1;pointer-events:none;--n:radial-gradient(circle,#fff0c0 0 1.5px,#c9983f 2px 4px,#3a2710 4.5px 5.500px,transparent 6px);background:var(--n) 0 0/13px 13px no-repeat,var(--n) 100% 0/13px 13px no-repeat,var(--n) 0 100%/13px 13px no-repeat,var(--n) 100% 100%/13px 13px no-repeat} /* 네 귀퉁이의 금못 */
.h-me{display:grid;grid-template-columns:var(--fw) minmax(0,1fr);grid-template-rows:auto auto auto;align-content:space-between;gap:4px 5px;width:100%;color:#f4efe2;text-align:left}
.h-fc{height:52px;overflow:hidden;background:radial-gradient(circle at 50% 30%,var(--pc,#bfe4ff),#1a130d 96%);--gc:#d8ae5c}
.h-lv{min-width:0;align-self:center;white-space:nowrap}
.h-jb{display:block;font-size:13px;line-height:1.3;color:var(--g2);transform-origin:0 60%}
.h-lvn{display:block;font-size:16px;line-height:1.25;letter-spacing:-.3px;transform-origin:0 60%;font-variant-numeric:tabular-nums}
.h-hp,.h-yr{position:relative;grid-column:1/-1;overflow:hidden;background:#0d0906;box-shadow:0 0 0 1px #8d6a2c,inset 0 1px 3px #000}
.h-hp{height:15px}.h-yr{height:12px;margin-bottom:1px}
.h-hp i,.h-yr i{position:absolute;inset:0;transform-origin:0 50%}
.h-hpg{background:#f0dcae;opacity:.55}
.h-hpf{background:linear-gradient(180deg,#8fe07a,#3f9a35 48%,#24691f)}
.h-me.low .h-hpf{background:linear-gradient(180deg,#ff9a72,#cf3b24 48%,#8f1f14)}
.h-yr i{background:linear-gradient(180deg,#c9a2ff,#7a4ac0 50%,#4f2c8c)}
.h-hp span,.h-yr span{position:absolute;inset:0;display:grid;place-items:center;font:700 11.5px/1 var(--fb);color:#fff;text-shadow:0 1px 2px #000,0 0 2px #000;font-variant-numeric:tabular-nums}
.h-yr span{font-size:11px}
.h-goal.on{color:#ffe08a}
.h-sks{display:grid;grid-template-columns:repeat(2,var(--sw));grid-auto-rows:var(--ch);gap:4px;align-content:center}
.h-sw{position:relative}
.h-sc{width:100%;height:100%}
.h-sc .h-mi{position:absolute;inset:4px 5px 7px;color:var(--pc,#f3d48a);filter:drop-shadow(0 1px 1px #000)}
.h-sc.pas{border-color:#6d6455}
.h-sc.pas .h-mi{opacity:.72}
.h-sc.ult{border-color:#d9653f}
.h-sc.ult.rdy::after{content:"";position:absolute;inset:-2px;pointer-events:none;box-shadow:0 0 10px #ff8a4a,inset 0 0 9px rgba(255,150,80,.75);animation:h-breath 1.7s ease-in-out infinite}
.h-sc.on{border-color:#ffe99c;box-shadow:0 0 0 1px #120c07,0 0 10px #ffd35a,inset 0 0 9px rgba(255,211,90,.7)}
.h-pie{position:absolute;inset:0;pointer-events:none;background:conic-gradient(rgba(8,5,3,0) calc((1 - var(--c,0))*360deg),rgba(8,5,3,.74) 0)} /* 남은 시간만큼 어두운 부채꼴 */
.h-sec{position:absolute;inset:0;display:grid;place-items:center;font:700 20px/1 var(--fh);color:#fff6dd;text-shadow:0 1px 4px #000,0 0 3px #000;pointer-events:none;font-variant-numeric:tabular-nums}
.h-nb{position:absolute;right:0;bottom:0;min-width:15px;padding:1px 3px 0;background:rgba(10,7,4,.82);color:#ffe08a;font:700 12px/14px var(--fb);text-align:center;text-decoration:none;font-variant-numeric:tabular-nums}
.h-sc kbd{display:none;position:absolute;left:3px;top:2px;font:11px/1 var(--fb);color:#fff;opacity:.6}
.h-pls{position:absolute;z-index:2;right:-6px;top:-10px;width:32px;height:30px;padding:3px 1px 0 0;display:grid;place-items:start end}
.h-pls i{display:grid;place-items:center;width:23px;height:23px;border:1px solid #5a3a10;background:${GOLD};color:#2a1c0d;font:700 21px/1 var(--fh);box-shadow:0 0 0 1px #150f09,0 0 11px rgba(255,205,100,.9);animation:h-plus 1.3s ease-in-out infinite}
.h-eqs{display:grid;grid-template-columns:repeat(3,var(--gw));grid-auto-rows:var(--ch);gap:4px;align-content:center}
.h-eq{width:100%;height:100%}
.h-eq .h-pc0{position:absolute;inset:2px}
.h-eq.nil .h-pc0{opacity:.5}
.h-eq.leg{box-shadow:0 0 0 1px #120c07,0 0 8px var(--gc),inset 0 0 9px var(--gc)}
.h-eq .h-nb{color:#fff}
.h-eq .h-nb:empty{display:none}
.h-acts{grid-column:1/-1;display:flex;gap:4px}
.h-ab{flex:1 1 0;min-width:0;height:50px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px}
.h-ab::before{clip-path:none;border:2px solid #8d6a2c;border-color:#b98c40 #7d5b26 #5c4119 #97702f;background:linear-gradient(180deg,#5b4c38,#2d251b 55%,#1f1812);box-shadow:0 0 0 1px #120c07,inset 0 1px 0 rgba(255,240,205,.25)}
.h-ab::after{display:none}
.h-ab b{font-size:14px;line-height:1.15;white-space:nowrap;color:var(--g2)}
.h-ic{flex:none;width:21px;height:21px;color:var(--g2)}
.h-ab kbd{display:none;position:absolute;left:5px;top:4px;font:11px/1 var(--fb);opacity:.55}
.h-auto .lb{fill:rgba(241,230,205,.1)}.h-auto .lr{stroke:currentColor;opacity:.6}
.h-auto:not(.on){color:rgba(241,230,205,.66)}
.h-auto:not(.on) .h-ic{color:rgba(241,230,205,.6)}
.h-auto:not(.on) b{color:inherit}
.h-auto.on,.h-auto.on b{color:#2a1c0d}
.h-auto.on::before{background:${GOLD}}
.h-auto.on .h-ic{color:#3a2410}
.h-auto.on .lb{fill:#fff6d6}.h-auto.on .lr{stroke:#c65a26;opacity:.85}
.h-dot:empty{display:none}
.h-dot{position:absolute;right:-1px;top:-9px;min-width:26px;height:26px;padding:0 6px;background:var(--seal);color:#fff2da;font:700 15px/26px var(--fb);clip-path:polygon(4% 6%,50% 0,96% 5%,100% 52%,95% 96%,48% 100%,5% 94%,0 48%)}
.h-red{position:absolute;right:5px;top:-4px;width:14px;height:14px;border-radius:50%;background:#e2452f;box-shadow:0 0 0 2px rgba(26,20,14,.9)}
.h-ci{display:inline-block;flex:none;width:17px;height:17px}

/* 들판 위의 다른 판도 명령판과 같은 돌과 금테 */
:is(.h-tl,.h-mute,.h-boss,.h-pi,.h-row)::before{clip-path:none;border:2px solid #8d6a2c;border-color:#c99a48 #7d5b26 #5c4119 #a57a34;background:linear-gradient(180deg,rgba(255,232,190,.12),rgba(0,0,0,.3)),var(--h-stone,none),#35312c;box-shadow:0 0 0 1px #120c07,inset 0 0 9px rgba(0,0,0,.55)}
:is(.h-tl,.h-mute,.h-boss,.h-pi,.h-row)::after{display:none}
.h-next.ok::before,.h-job::before,.h-plate.ok .h-pi::before{border-color:#ffe9a8 #d9a94e #a8772a #f0c96a}
.h-stn .h-lac::before{clip-path:none;border:2px solid #8d6a2c;border-color:#d8ae5c #7d5b26 #5c4119 #a57a34;box-shadow:0 0 0 1px #120c07,inset 0 1px 0 rgba(255,245,215,.3)}
.h-stn .h-lac::after{display:none}
.h-pi b,.h-boss b{color:var(--g2)}

/* 보스의 말. 명령판과 그 위의 줄(전직, 도전) 바로 위에 얼굴과 함께 떠요. 알림 줄은 저절로 이 위로 올라가요 */
.h-vo{display:none;align-items:center;gap:10px;min-height:60px;padding:8px 13px 8px 9px;pointer-events:none;transition:opacity .2s}
.h-vo.on{display:flex}
.h-vo.bye{opacity:0}
.h-vf{flex:none;width:46px;height:46px;--gc:#d8ae5c}
.h-vt{flex:1;min-width:0;text-align:left}
.h-vt b{display:block;overflow:hidden;font-size:14.5px;line-height:1.3;white-space:nowrap;text-overflow:ellipsis;color:var(--g2)}
.h-vt span{display:block;font-size:15.5px;line-height:1.32;color:#fff;text-shadow:0 1px 2px #000}

/* 왼쪽에 한 줄씩 쌓였다 사라지는 알림. 새 줄이 맨 아래예요 */
.h-logs{position:absolute;left:calc(var(--sl) + 8px);right:calc(var(--sr) + 60px);bottom:100%;padding-bottom:8px;display:flex;flex-direction:column;align-items:flex-start;gap:1px}
.h-ln{display:none;max-width:100%;overflow:hidden;padding:2px 26px 2px 8px;background:linear-gradient(90deg,rgba(10,7,4,.6),rgba(10,7,4,.4) 60%,rgba(10,7,4,0));color:#fff;font-size:14px;line-height:1.4;white-space:nowrap;text-overflow:ellipsis;text-shadow:0 1px 2px #000;transition:opacity .3s}
.h-ln.on{display:block}
.h-ln.bye{opacity:0}
.h-ln b{margin-left:5px;font:700 14.5px/1.4 var(--fb)}
.h-ln em{margin-left:6px;color:#ffe08a}
.h-ln em:empty,.h-ln b:empty{display:none}

/* 연속 처치. 단계가 오르면 불꽃이 커져요 */
.h-stk{position:absolute;z-index:3;right:calc(var(--sr) + 9px);top:calc(var(--st) + 116px);display:none;text-align:right;white-space:nowrap;pointer-events:none;--fc:#fff}
.h-stk.on{display:block}
.h-root.boss .h-stk{top:calc(var(--st) + 178px)}
.h-stk p{display:flex;align-items:center;justify-content:flex-end;gap:2px;transform-origin:100% 50%}
.h-stk b{font-size:32px;line-height:1.05;color:#fff;text-shadow:0 0 9px var(--fc),0 2px 3px #000,0 0 2px #000;font-variant-numeric:tabular-nums}
.h-stk span{display:block;font:700 14px/1.2 var(--fh);color:var(--g2);text-shadow:0 1px 3px #000,0 0 2px #000}
.h-stk i{display:none;width:28px;height:28px;color:var(--fc);filter:drop-shadow(0 0 6px var(--fc));transform-origin:50% 100%;animation:h-fire .5s ease-in-out infinite alternate}
.h-stk.s1{--fc:#ff9a3a}.h-stk.s2{--fc:#ff5a2a}.h-stk.s3{--fc:#8fe0ff}
.h-stk:is(.s1,.s2,.s3) i{display:block}
.h-stk.s2 i{width:35px;height:35px}.h-stk.s3 i{width:42px;height:42px}
.h-stk.s2 b{font-size:36px}.h-stk.s3 b{font-size:40px}

/* 이름표와 말풍선 */
.h-live{position:absolute;inset:0;z-index:1}
.h-plate,.h-bub{position:absolute;left:0;top:0;display:none;transition:none}
.h-plate.on,.h-bub.on{display:block;will-change:transform}
.h-plate{padding-bottom:7px;white-space:nowrap}
.h-pi{display:block;min-height:48px;padding:6px 15px 7px;text-align:center;transform-origin:50% 100%;transition:transform .13s ease-out}
.h-plate:active .h-pi{transform:scale(.94)}
.h-pi b{display:block;font-size:16.5px;line-height:1.25}
.h-pi em{display:block;font-size:13.5px;line-height:1.25;color:#f0b09a}
.h-plate.ok .h-pi em{color:var(--g2)}
.h-plate.ok .h-pi::after{clip-path:${ring(8, 2, 4)};background:linear-gradient(180deg,#f8dea0,#c99238)}
.h-tail{position:absolute;left:-7px;bottom:0;width:14px;height:8px;clip-path:polygon(0 0,100% 0,50% 100%);background:rgba(26,20,14,.88)}
.h-bub{padding-bottom:7px}
.h-bb{position:relative;isolation:isolate;display:block;width:max-content;max-width:min(250px,76vw);padding:7px 14px 8px;color:var(--ink);font-size:15.5px;line-height:1.3;text-align:center}
.h-bb::before{content:"";position:absolute;inset:0;z-index:-1;clip-path:${cut(6)};background:#f6ecd5}
.h-bub .h-tail{background:#f6ecd5}

/* 구역 이름과 알림 한 줄. 위에서부터 알림, 구역 이름 차례로 서로 겹치지 않게 놓아요 */
.h-zone{position:absolute;z-index:4;left:50%;top:calc(var(--st) + max(24%,172px));width:320px;height:86px;margin-left:-160px;display:none}
.h-zone.on{display:block}
.h-zone canvas{position:absolute;inset:0;width:100%;height:100%;opacity:0;transform-origin:0 50%}
.h-zone b{position:absolute;inset:0;display:grid;place-items:center;opacity:0;font-size:36px;line-height:1.1;letter-spacing:.05em;white-space:nowrap;color:#f8efd9;text-shadow:0 1px 5px rgba(0,0,0,.6)}
.h-toasts{position:absolute;z-index:50;left:0;right:0;top:calc(var(--st) + 122px);display:flex;flex-direction:column;align-items:center;gap:5px}
.h-toast{position:relative;display:none;max-width:min(96%,460px);padding:8px 38px 9px;text-align:center;font-size:16px;line-height:1.35;color:#f8efd9;background:linear-gradient(90deg,rgba(23,18,13,0),rgba(23,18,13,.86) 15%,rgba(23,18,13,.86) 85%,rgba(23,18,13,0));transition:opacity .2s}
.h-toast.on{display:block}
.h-toast.bye{opacity:0}
.h-toast::before,.h-toast::after{content:"";position:absolute;left:0;right:0;height:1px;background:linear-gradient(90deg,rgba(228,183,95,0),rgba(228,183,95,.85) 30%,rgba(228,183,95,.85) 70%,rgba(228,183,95,0))}
.h-toast::before{top:0}.h-toast::after{bottom:0}

/* 창: 아래에서 올라오는 판 */
.h-scrim{position:absolute;inset:0;z-index:20;pointer-events:auto;touch-action:none;background:rgba(12,9,6,.36);opacity:0;visibility:hidden;transition:opacity .22s,visibility 0s .22s}
.h-scrim.on{opacity:1;visibility:visible;transition:opacity .22s}
.h-sheet{position:absolute;z-index:30;left:0;right:0;bottom:0;max-width:560px;max-height:86%;margin:0 auto;padding:12px 20px 0;display:flex;flex-direction:column;pointer-events:auto;touch-action:none;visibility:hidden;transform:translate3d(0,105%,0);transition:transform .22s cubic-bezier(.5,0,.9,.5),visibility 0s .22s}
.h-sheet.on{visibility:visible;transform:none;transition:transform .36s cubic-bezier(.16,.9,.24,1),visibility 0s}
.h-sheet::before,.h-sheet::after{bottom:-30px}
.h-sheet.h-stn{padding-left:16px;padding-right:16px}
.h-hd{display:flex;align-items:center;gap:10px;flex:none;min-height:50px;padding-left:3px}
.h-hd h2{font-size:27px;line-height:1.2}
.h-sp{flex:1;min-width:0;display:flex;align-items:center;justify-content:flex-end;gap:6px;white-space:nowrap}
.h-sp i{width:19px;height:19px}
.h-sp em{font-size:15px;color:var(--ik2)}
.h-sp b{font-size:18px;line-height:1.1;font-variant-numeric:tabular-nums}
.h-x{flex:none;width:48px;height:48px;padding:13px;margin-right:-10px}
.h-scroll{flex:0 1 auto;min-height:0;overflow-x:hidden;overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y;margin:0 -6px;padding:0 6px calc(var(--sb) + 14px);scrollbar-width:thin;scrollbar-color:rgba(42,33,25,.3) transparent}
.h-mr .h-mu.max{font-size:14.5px}

/* 스테이지 고르기: 위에 지역 탭 여섯, 아래에 스테이지 다섯 줄 */
.h-zts{flex:none;display:flex;gap:4px;margin:0 -4px;padding:6px 4px 9px;overflow-x:auto;overscroll-behavior:contain;touch-action:pan-x;scrollbar-width:none}
.h-zts::-webkit-scrollbar{display:none}
.h-zts .h-zt{flex:1 0 58px}
.h-zt{height:46px;border:2px solid #7d5b26;background:linear-gradient(180deg,#4b4132,#231c14);box-shadow:0 0 0 1px #120c07,inset 0 2px 5px rgba(0,0,0,.5);color:rgba(244,239,226,.8)}
.h-zt b{display:block;font-size:15.5px;line-height:1.2}
.h-zt small{display:block;font-size:12px;line-height:1.2;font-variant-numeric:tabular-nums}
.h-zt.no{color:rgba(244,239,226,.45)}
.h-zt.on{border-color:#ffe08a;background:${GOLD};color:#2a1c0d;box-shadow:0 0 0 1px #120c07,0 0 9px rgba(255,205,100,.45)}
.h-zt .h-red{right:-3px;top:-5px;width:13px;height:13px}
.h-cells{display:grid;gap:5px;padding-top:2px}
.h-cell{display:flex;align-items:center;gap:9px;width:100%;min-height:70px;padding:5px 9px 5px 6px;border:2px solid #7d5b26;background:linear-gradient(180deg,rgba(20,15,10,.5),rgba(20,15,10,.78));box-shadow:0 0 0 1px #120c07,inset 0 2px 6px rgba(0,0,0,.5);text-align:left;color:#f4efe2}
.h-c0{flex:none;width:44px;height:48px;display:grid;place-items:center;--gc:#7d5b26}
.h-c0 .h-mk{width:34px;height:35px}
.h-c1{flex:1 1 0;min-width:0}
.h-c1>*{display:block;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.h-cn1{font-size:16.5px;line-height:1.35;color:var(--g2)}
.h-cn1 u{margin-right:5px;text-decoration:none;color:#fff;font-variant-numeric:tabular-nums}
.h-kd{display:inline-block;margin-right:5px;padding:1px 5px;font:700 12.5px/1.3 var(--fb);color:#d8cdb6;box-shadow:inset 0 0 0 1px rgba(216,205,182,.5)}
.h-kd.horde{background:#2f6b3a;color:#e2ffd8;box-shadow:inset 0 0 0 1px #8fdc84}
.h-kd.elite{background:#6a2f8c;color:#f8e6ff;box-shadow:inset 0 0 0 1px #d59bff}
.h-cd1{font-size:13px;line-height:1.5}
.h-cl{font-size:13px;line-height:1.35;color:rgba(244,239,226,.76)}
.h-cu{font:700 13px/1.4 var(--fb);color:color-mix(in srgb,var(--uc) 62%,#8d8371)}
.h-cu::before{content:"";display:inline-block;width:8px;height:8px;margin:0 5px 1px 1px;transform:rotate(45deg);box-shadow:inset 0 0 0 1.5px currentColor}
.h-cu.has{color:var(--uc)}.h-cu.has::before{background:currentColor}
.h-c2{flex:none;max-width:74px;text-align:right;font-size:12.5px;line-height:1.35;color:rgba(244,239,226,.76)}
.h-c2 b{display:block;font:700 14px/1.35 var(--fb);color:#fff;font-variant-numeric:tabular-nums}
.h-cell.own .h-cg{color:#ffb84a}
.h-cp.can{color:#a8e88a}
.h-cell.no .h-c2{opacity:.55}
.h-cell.no .h-mk{opacity:.4;filter:grayscale(1)}
.h-cell.no .h-c1{opacity:.55}
.h-cell.on{border-color:#ffe08a;box-shadow:0 0 0 1px #120c07,0 0 10px rgba(255,205,100,.45),inset 0 0 14px rgba(255,205,100,.2)}
.h-tag{position:absolute;left:-2px;right:-2px;bottom:-3px;z-index:1;padding:1px 0;text-align:center;background:#a86a12;color:#fff4de;font:12px/1.25 var(--fb);text-decoration:none}
.h-tag:empty{display:none}
.h-tag.in{background:var(--seal)}
.h-tag.lk{background:#574f43}
.h-db{display:flex;gap:8px;margin-top:10px}
.h-big.no{opacity:.45}
.h-ft{flex:none;display:flex;gap:8px;padding:11px 0 calc(var(--sb) + 14px);border-top:1px solid var(--ln)}
.h-ft .h-big{height:50px;font-size:16.5px}
.h-mus .h-scroll{padding-bottom:0}
.h-mus .h-mi{clip-path:none;border:2px solid #a57a34;box-shadow:0 0 0 1px #120c07,inset 0 3px 7px rgba(0,0,0,.6);color:var(--pc,#f3d48a)}
.h-mus .h-mu::before{clip-path:none}.h-mus .h-mu::after{display:none}

/* 캐릭터 고르기와 전직. 뒤에 3D 인형 셋이 서 있어서 창 바깥은 비워 둬요 */
.h-pick{position:absolute;z-index:34;left:0;right:0;bottom:0;display:none;padding:0 calc(var(--sr) + 8px) calc(var(--sb) + 8px) calc(var(--sl) + 8px)}
.h-pick.on{display:block;animation:h-fade .3s both}
.h-pk{max-width:520px;margin:0 auto;padding:12px 12px 13px;pointer-events:auto;--pc:#bfe4ff}
.h-pkt{text-align:center;font:700 17px/1.2 var(--fh);color:var(--g2)}
.h-pkb{display:flex;gap:6px;margin:0 -12px;padding:9px 12px 7px;overflow-x:auto;overscroll-behavior:contain;touch-action:pan-x;scrollbar-width:none}
.h-pkb::-webkit-scrollbar{display:none}
.h-pc{flex:0 0 calc((100% - 12px)/3.2);min-width:0;padding:6px 5px 5px;border:2px solid #6f5426;background:linear-gradient(180deg,rgba(255,240,205,.1),rgba(0,0,0,.35));box-shadow:0 0 0 1px #120c07,inset 0 2px 6px rgba(0,0,0,.5);color:rgba(244,239,226,.72)}
.h-pc>b{display:inline-block;padding-bottom:4px;font-size:23px;line-height:1.15;color:var(--pc)}
.h-pc>small{margin-left:4px;font-size:12.5px;line-height:1.2}
.h-pc>em{position:absolute;right:-2px;top:-7px;padding:1px 6px;background:var(--seal);color:#fff2da;font-size:12px;line-height:1.35}
.h-pcl{display:flex;align-items:center;gap:4px;height:25px;border-top:1px solid rgba(214,170,92,.22);text-align:left}
.h-pcl i{flex:none;width:31px;height:19px;color:var(--pc)}
.h-pcl s{min-width:0;overflow:hidden;text-decoration:none;font-size:13px;letter-spacing:-.4px;white-space:nowrap}
.h-pc.on{border-color:var(--pc);background:linear-gradient(180deg,rgba(255,240,205,.24),rgba(255,240,205,.05));box-shadow:0 0 0 1px #120c07,0 0 13px var(--pc),inset 0 0 12px rgba(0,0,0,.4);color:#fff}
.h-pc.lk>:not(em){opacity:.4}
.h-pc.lk>em{background:#57503f}
.h-pc>em.nw{background:#2f7d3a}
.h-pkr{display:none;padding:7px 0 0;border-top:1px solid var(--ln);text-align:center;font-size:14px;line-height:1.5;color:var(--dim)}
.h-pick.re .h-pkr{display:block}
.h-pkr b{display:block;font-size:16px;line-height:1.45;color:#a8e8ff}
.h-say{padding:1px 0 8px;text-align:center;font-size:15px;line-height:1.3;color:#fff}
.h-pks{display:none;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px;padding:8px 0 7px;border-top:1px solid var(--ln)}
.h-pick.up .h-pks{display:grid}
.h-pks li{display:flex;flex-direction:column;align-items:center;min-width:0;text-align:center;white-space:nowrap}
.h-pks .h-mi{width:44px;height:26px;padding:3px 4px;color:var(--pc)}
.h-pks .o{color:rgba(241,230,205,.7);opacity:.85}
.h-pks .n{width:62px;height:40px;padding:5px;box-shadow:inset 0 0 0 2px var(--pc)}
.h-pks s{text-decoration:none;font-size:12.5px;line-height:1.35;color:var(--dim)}
.h-pks b{font-size:15px;line-height:1.35;letter-spacing:-.3px;color:var(--g2)}
.h-pks .h-ar{width:0;height:0;margin:2px 0 4px;border:7px solid transparent;border-top:8px solid var(--g2);border-bottom:0}
.h-pick.up .h-pkt{font-size:21px}
.h-pkd{display:none;flex-wrap:wrap;justify-content:center;gap:0 13px;padding:6px 0 0;border-top:1px solid var(--ln);font-size:14px;line-height:1.5}
.h-pick.up .h-pkd{display:flex}
.h-pkd p{white-space:nowrap}
.h-pkd em{margin-right:6px;color:var(--dim)}
.h-pkd s{text-decoration:none;color:var(--dim)}
.h-pkd s::after{content:"→";padding:0 5px;color:var(--g2)}
.h-pkd b{font-size:16px;color:var(--g2);font-variant-numeric:tabular-nums}
.h-pkd .k{color:#c9e6a8}
.h-pick:not(.up):not(.re) .h-pl{display:none}
.h-pick .h-pl{flex:0 0 32%}
.h-away .h-big+.h-big{margin-top:8px}
.h-spk{position:absolute;left:50%;top:50%;width:0;height:0}
.h-spk i{position:absolute;left:0;top:-1px;width:11px;height:2px;background:#e9a63c;opacity:0;transform-origin:0 50%}

/* 방치 보상. 얻은 것이 많으면 목록만 밀려 올라가요 */
.h-away{position:absolute;z-index:32;left:50%;top:50%;width:min(350px,calc(100% - 32px));max-height:calc(100% - 124px - var(--st) - var(--sb));display:flex;flex-direction:column;padding:24px 26px 22px;pointer-events:auto;touch-action:pan-y;opacity:0;visibility:hidden;transform:translate(-50%,-46%);transition:opacity .2s,transform .2s,visibility 0s .2s}
.h-away.on{opacity:1;visibility:visible;transform:translate(-50%,-50%);transition:opacity .28s,transform .42s cubic-bezier(.16,.9,.24,1)}
.h-away>*{flex:none}
.h-away .h-list{flex:0 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain}
.h-away h2{padding-right:46px;font-size:24px;line-height:1.3}
.h-away .h-seal{position:absolute;right:24px;top:22px}
.h-awt{margin-top:4px;color:var(--ik2)}
.h-list{margin:13px 0 18px;font-size:16px;line-height:1.35}
.h-list li{display:flex;align-items:center;gap:11px;min-height:38px;padding:4px 0}
.h-list li+li{border-top:1px solid var(--ln)}
.h-list b{margin-left:auto;font-size:18px;white-space:nowrap;font-variant-numeric:tabular-nums}
.h-list .h-tray+span,.h-list span{min-width:0}
.h-li>svg{color:var(--g2)}
.h-li{position:relative;flex:none;width:28px;height:28px;display:grid;place-items:center}
.h-li>svg{width:25px;height:25px}
.h-li .h-tray{width:34px;height:34px;margin:-3px}.h-li .h-pic{inset:3px}

/* 이긴 창: 얻은 장비를 등급 색 칸으로 */
.h-wgs{display:flex;justify-content:center;gap:8px;margin-top:13px}
.h-wgs:empty{display:none}
.h-wg{flex:1 1 0;min-width:0;max-width:112px;text-align:center}
.h-wc{width:64px;height:64px;margin:0 auto 5px;padding:3px;box-shadow:0 0 0 1px #120c07,0 0 11px var(--gc),inset 0 3px 7px rgba(0,0,0,.6)}
.h-wg b{display:block;font:700 13.5px/1.3 var(--fb);color:var(--gc)}
.h-wg em{display:block;font-size:12.5px;line-height:1.35;white-space:nowrap}
.h-win{padding:22px 20px 20px}
.h-win .h-list b{color:var(--g2)}

/* 제목 */
.h-v{writing-mode:vertical-rl;display:flex;align-items:center;font-family:var(--fh);font-weight:700}
.h-v i{display:block;flex:none;writing-mode:horizontal-tb;width:1.2em;height:1.06em;line-height:1.06em;text-align:center;transform:rotate(var(--r)) scale(var(--z))}
.h-title{position:absolute;inset:0;z-index:15;opacity:0;visibility:hidden;transition:opacity .55s,visibility 0s .55s;background:linear-gradient(180deg,rgba(14,10,7,.3),rgba(14,10,7,0) 30%,rgba(14,10,7,0) 58%,rgba(14,10,7,.7))}
.h-root[data-m=title] .h-title{opacity:1;visibility:visible;transition:opacity .4s}
.h-start{position:absolute;left:0;right:0;bottom:calc(var(--sb) + 10.5vh);text-align:center;text-shadow:0 1px 5px rgba(0,0,0,.75)}
.h-start em{display:block;margin-bottom:5px;font-size:17px;color:var(--g2)}
.h-start em:empty{display:none}
.h-start b{display:block;font-size:23px;line-height:1.3;color:#f8efd9}
.h-root[data-m=title] .h-start b{animation:h-breath 3.4s ease-in-out infinite}
.h-end.on .h-seal{animation:h-stamp .3s 1.05s cubic-bezier(.3,.7,.4,1) both}
.h-title.go .h-start{animation:h-fade .6s 1.1s both}

/* 끝 카드: 족자가 펼쳐지고 칭호가 나와요 */
.h-end{position:absolute;inset:0;z-index:40;overflow-y:auto;overscroll-behavior:contain;pointer-events:auto;touch-action:pan-y;opacity:0;visibility:hidden;transition:opacity .3s,visibility 0s .3s;background:radial-gradient(120% 70% at 50% 36%,rgba(40,29,19,.76),rgba(12,9,6,.94))}
.h-end.on{opacity:1;visibility:visible;transition:opacity .5s}
.h-ebox{min-height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:20px;padding:calc(var(--st) + 56px) 20px calc(var(--sb) + 20px)}
.h-roll{flex:none;width:2.5em;font-size:min(22vw,clamp(38px,calc((100vh - 426px - var(--st) - var(--sb)) / 5.4),84px))} /* 단추 둘까지 한 화면에 들어오게 족자 크기를 화면 높이에서 정해요 */
@supports (height:1dvh){.h-roll{font-size:min(22vw,clamp(38px,calc((100dvh - 426px - var(--st) - var(--sb)) / 5.4),84px))}}
.h-rp{position:relative;display:flex;justify-content:center;height:5em;padding-top:.36em;color:var(--ink);background:linear-gradient(90deg,rgba(90,62,30,.28),rgba(90,62,30,0) 12%,rgba(90,62,30,0) 88%,rgba(90,62,30,.28)),var(--h-hanji,none),var(--pap)}
.h-rp::after{content:"";position:absolute;inset:.1em .15em;border:1px solid rgba(92,66,36,.5)}
.h-rp .h-seal{position:absolute;left:.72em;bottom:1.15em;font-size:.235em}
.h-rod{position:relative;z-index:1;display:block;height:.19em;margin:0 -.17em;background:linear-gradient(90deg,var(--gold) 0 .1em,rgba(0,0,0,0) .1em calc(100% - .1em),var(--gold) calc(100% - .1em)),linear-gradient(180deg,#7a5030,#3b2312 60%,#24150a)}
.h-end.on .h-rp{animation:h-roll .8s .15s cubic-bezier(.35,.6,.2,1) both}
.h-end.on .h-rod.b{animation:h-rod .8s .15s cubic-bezier(.35,.6,.2,1) both}
.h-end.on .h-v i{animation:h-ltr .5s calc(.55s + var(--d)*.12s) cubic-bezier(.2,.8,.2,1) both}
.h-end.on .h-seal{animation-delay:1.3s}
.h-end.on .h-etx{animation:h-fade .5s .85s both}
.h-etx{width:min(340px,100%);text-align:center}
.h-from{font:700 17px/1.4 var(--fh);color:var(--g2)}
.h-end .h-list{width:min(230px,100%);margin:9px auto 10px;font-size:16px;color:#f1e6cd}
.h-end .h-list li{min-height:0;padding:2px 0;border:0}
.h-end .h-list b{color:#fbe3a6}
.h-note{margin-bottom:16px;font-size:15px;line-height:1.45;color:var(--dim)}
.h-etx .h-big+.h-big{margin-top:9px}
.h-wipe.arm{color:#ffd9c8}
.h-wipe.arm::before{background:linear-gradient(180deg,#a83c2b,#7c2719)}

@keyframes h-fire{from{transform:scale(.93,.9) rotate(-3deg)}to{transform:scale(1.05,1.12) rotate(3deg)}}
@keyframes h-lit{0%,100%{filter:brightness(1)}50%{filter:brightness(1.9) saturate(1.3)}}
@keyframes h-plus{0%,100%{transform:none}50%{transform:scale(1.13)}}
@keyframes h-glow{0%,100%{opacity:0}50%{opacity:.42}}
@keyframes h-breath{0%,100%{opacity:.5}50%{opacity:1}}
@keyframes h-fade{from{opacity:0}to{opacity:1}}
@keyframes h-ltr{from{opacity:0;transform:translateY(-.07em) rotate(var(--r)) scale(calc(var(--z)*1.14))}}
@keyframes h-stamp{0%{opacity:0;transform:rotate(-13deg) scale(1.9)}65%{opacity:1;transform:rotate(-4deg) scale(.93)}100%{opacity:1;transform:rotate(-4deg)}}
@keyframes h-roll{from{clip-path:inset(0 0 100% 0)}to{clip-path:inset(0 0 0 0)}}
@keyframes h-rod{from{transform:translateY(-5em)}to{transform:none}}

/* 가로 화면과 PC: 창은 오른쪽에 뜨고 아래 단추는 오른쪽 아래에 모여요 */
@media (orientation:landscape),(min-width:901px){
.h-bot{left:auto;right:0;width:calc(420px + var(--sr));max-width:none;margin:0;padding:0 calc(var(--sr) + 14px) calc(var(--sb) + 14px) 0}
.h-logs{left:auto;right:100%;bottom:calc(var(--sb) + 14px);width:calc(100vw - 432px - var(--sl) - var(--sr))} /* 왼쪽 아래 빈 자리에 쌓여요 */
.h-sh2{height:190px}
.h-boss{top:calc(var(--st) + 12px);left:calc(var(--sl) + 226px);right:calc(var(--sr) + 200px);max-width:460px}
.h-root.boss .h-toasts{top:calc(var(--st) + 78px)}
.h-pick{left:calc(var(--sl) + 22px);right:auto;top:0;bottom:0;width:400px;padding:0;align-items:center}
.h-pick.on{display:flex}
.h-pk{width:100%;margin:0}
.h-toasts{top:calc(var(--st) + 16px)}
.h-zone{top:calc(var(--st) + 17%)}
.h-sheet{left:auto;right:calc(var(--sr) + 14px);bottom:calc(var(--sb) + 14px);width:400px;max-width:none;max-height:calc(100% - 76px - var(--st) - var(--sb));margin:0;padding:14px 22px 6px;transform:translate3d(calc(100% + 70px),0,0)} /* 맨 위 54px는 토스 단추 자리라 창도 그 아래에서 시작해요 */
.h-sheet::before,.h-sheet::after{bottom:0}
.h-scroll{padding-bottom:12px}
.h-ft{padding-bottom:10px}
.h-ebox{flex-direction:row;gap:52px;padding-top:calc(var(--st) + 20px)}
.h-roll{font-size:min(13.4vh,84px)}
}
/* 세로가 짧은 폰(높이 780px 아래): 창을 토스 단추 자리(맨 위 54px) 바로 아래까지 올리고 줄 높이를 줄여요 */
@media (orientation:portrait) and (max-width:900px) and (max-height:780px){.h-sheet{max-height:calc(100% - var(--st) - 54px);padding-top:10px}.h-hd{min-height:44px}.h-mr{padding:7px 0}.h-ft{padding-top:8px}.h-ft .h-big{height:46px}.h-pk{padding:8px 10px 9px}.h-pkb{padding:6px 0 4px}.h-pc>b{font-size:20px}.h-pcl{height:21px}.h-say{padding-bottom:5px;font-size:14px}.h-pks{padding:5px 0 4px}.h-pks .h-mi{height:22px;padding:2px 4px}.h-pks .n{height:33px;padding:4px}.h-pks .h-ar{margin:1px 0 2px}.h-pick.up .h-say{display:none}.h-pkd{padding-top:4px;font-size:12.5px;line-height:1.4}.h-pkd b{font-size:14px}.h-db{margin-top:7px}.h-pick .h-big{height:46px}.h-cell{min-height:64px}.h-zt{height:44px}.h-win .h-big{height:46px}.h-win .h-list{margin:8px 0 10px}.h-win .h-list li{min-height:30px;padding:2px 0}}
@media (orientation:portrait) and (max-height:780px){.h-row{min-height:46px;padding-top:2px;padding-bottom:2px}.h-card .h-go,.h-card .h-no,.h-job.h-card .h-go{height:40px}.h-vo{min-height:54px;padding-top:4px;padding-bottom:4px}} /* 낮은 화면에서는 아래쪽 줄을 얇게 해서 싸움이 더 보이게 */
/* 세로 화면의 보스전: 이름판 자리에 보스 체력을 올리고 미니맵을 치워서, 싸우는 자리를 넓게 써요 */
@media (orientation:portrait) and (max-width:900px){.h-root.boss[data-m=field]>.h-tl{opacity:0;visibility:hidden;transform:translate3d(-24px,0,0);transition:opacity .2s,transform .2s,visibility 0s .2s}.h-root.boss .h-boss{top:calc(var(--st) + 8px);left:calc(var(--sl) + 8px);right:calc(var(--sr) + 104px);max-width:none;margin:0;padding:6px 13px 10px}.h-root.boss .h-boss b{min-width:0;overflow:hidden;text-overflow:ellipsis;font-size:16px}.h-root.boss[data-m=field] .h-mini:not(.off){opacity:0;visibility:hidden}.h-root.boss[data-m=field] .h-stk{top:calc(var(--st) + 118px)}}
@media (max-width:380px){.h-tl{padding-right:17px}.h-cmd{--sw:50px;--gw:42px;--fw:40px;gap:7px 7px;padding:9px 8px 8px}.h-jb{font-size:12.5px}.h-lvn{font-size:14.5px}.h-acts{gap:3px}.h-ab b{font-size:13px}.h-cell{gap:7px;padding-right:7px}.h-sheet.h-stn{padding-left:13px;padding-right:13px}.h-pcl i{width:27px}.h-pcl s{font-size:12.5px}}
@media (max-height:480px){.h-lead{display:none}.h-cmd{--ch:38px;gap:5px 8px;padding:8px}.h-fc{height:40px}.h-ab{height:41px;gap:0}.h-ic{width:19px;height:19px}.h-ab b{font-size:12.5px}.h-root .h-stk,.h-root.boss .h-stk{left:calc(var(--sl) + 14px);right:auto;top:calc(var(--st) + 118px);text-align:left}.h-stk p{justify-content:flex-start;transform-origin:0 50%}.h-row{min-height:46px}.h-bot{gap:4px}.h-start{bottom:calc(var(--sb) + 6vh)}.h-pk{max-height:calc(100% - 12px);overflow-y:auto;touch-action:pan-y;padding:8px 14px 9px}.h-pkb{padding:5px 0 3px}.h-pcl{height:20px}.h-pick .h-big{height:44px}.h-db{margin-top:6px}.h-pc>b{font-size:20px}.h-pick.up .h-pkt{font-size:17px}.h-pick.up .h-say{display:none}.h-pks{padding:5px 0 4px}.h-pks .h-mi{height:22px;padding:2px 4px}.h-pks .n{height:33px;padding:4px}.h-pks .h-ar{margin:1px 0 2px}.h-pkd{padding-top:4px;font-size:12.5px;line-height:1.4}.h-pkd b{font-size:14px}
.h-away{width:min(420px,calc(100% - 32px));max-height:calc(100% - 16px - var(--st) - var(--sb));padding:12px 22px}.h-away .h-seal{top:12px}.h-away .h-list{margin:6px 0 8px}.h-away .h-list li{min-height:30px;padding:2px 0}.h-away .h-big{height:42px}.h-wgs{margin-top:5px}.h-wc{width:50px;height:50px;margin-bottom:3px}
.h-sheet{padding-top:8px}.h-hd{min-height:44px}.h-x{height:44px;padding:11px 13px}.h-pwr{padding-bottom:4px}.h-pwr b{font-size:21px}.h-bag .h-bd{margin-bottom:6px;padding:9px}.h-bag .h-six{grid-template-columns:repeat(6,1fr);gap:5px}.h-bag .h-sl{height:56px}.h-bag .h-all{height:40px;margin-bottom:6px}.h-mr{padding:5px 0}.h-ft{padding-top:7px}.h-ft .h-big{height:42px}} /* 누운 폰: 장비 여섯 칸을 한 줄로 놓아 강화 단추까지 한눈에 보여요 */
@media (orientation:landscape) and (max-height:380px){.h-cmd{--ch:34px}.h-fc{height:36px}.h-row{min-height:0;padding-top:2px;padding-bottom:2px}} /* 작은 폰을 눕혔을 때: 전직 줄이 은자 줄 아래에서 시작하게 조금씩 줄여요 */
@media (max-height:700px){.h-vo.on~.h-fit{display:none}} /* 낮은 화면: 보스가 말하는 동안은 장비 알림 자리를 말 상자가 써요 */
@media (orientation:portrait) and (min-height:781px){.h-scrim.on~.h-toasts{top:calc(var(--st) + 66px)}} /* 창이 열리면 알림이 창의 머리를 가리지 않게 올려요 */
@media (hover:hover) and (pointer:fine){.h-ab kbd,.h-sc kbd{display:block}.h-b:hover:not(.h-plate):not(.no){filter:brightness(1.1)}}
@media (prefers-reduced-motion:reduce){.h-root *,.h-root *::after{animation-duration:.01s!important;animation-delay:0s!important;animation-iteration-count:1!important}}
.h-root:not([data-m=field]) .h-boss{display:none}
.h-low .h-go::after,.h-low .h-start b,.h-low .h-job::before,.h-low .h-pls i,.h-low .h-stk i,.h-low .h-sc::after{animation:none!important}
/* 알림 카드 둘: 더 좋은 장비(닫기, 장착)와 전직하기. 글은 두 줄까지 접혀요 */
.h-fit .h-rt b{white-space:normal;line-height:1.2;max-height:2.4em}
.h-card .h-go,.h-card .h-no{height:44px;min-width:56px;padding:0 12px;font:700 16px/1 var(--fh)}
.h-no{flex:none;color:rgba(241,230,205,.86)}
.h-no::before{content:"";position:absolute;inset:0;z-index:-1;clip-path:${cut(6)};background:rgba(241,230,205,.17)}
.h-no{isolation:isolate}
.h-card{pointer-events:auto}
.h-job.h-card .h-go{height:48px;padding:0 16px;font-size:18px}
.h-lead{font-size:10.5px;letter-spacing:-.05em;color:var(--dim)}
/* 최고 레벨에서 달라진 스킬: 금테와 금빛 이름 */
.h-sc.gr8{border-color:#ffd976;box-shadow:0 0 0 1px #120c07,0 0 9px rgba(255,206,92,.75),inset 0 0 10px rgba(255,206,92,.45)}
.h-sc.gr8 .h-nb{color:#2a1c0d;background:linear-gradient(180deg,#ffe9a8,#d9a63f)}
.h-mr.gr8 .h-mi{border-color:#ffd976;box-shadow:0 0 0 1px #120c07,0 0 11px rgba(255,206,92,.7),inset 0 0 9px rgba(255,206,92,.35)}
.h-mr.gr8 .h-mn b{color:#ffe08a;text-shadow:0 0 9px rgba(255,196,84,.55)}
/* 극(Lv.50)은 푸른빛, 신(Lv.100)은 붉은 금빛 */
.h-sc.gr9{border-color:#a8f0ff;box-shadow:0 0 0 1px #0c141c,0 0 12px rgba(110,220,255,.85),inset 0 0 11px rgba(120,226,255,.5)}
.h-sc.gr9 .h-nb{color:#08222c;background:linear-gradient(180deg,#d8fbff,#5cc4e0)}
.h-mr.gr9 .h-mi{border-color:#a8f0ff;box-shadow:0 0 0 1px #0c141c,0 0 14px rgba(110,220,255,.8),inset 0 0 10px rgba(120,226,255,.4)}
.h-mr.gr9 .h-mn b{color:#b8f4ff;text-shadow:0 0 10px rgba(96,214,255,.7)}
.h-sc.gr10{border-color:#fff0c0;box-shadow:0 0 0 1px #2a0d08,0 0 16px rgba(255,120,60,.95),inset 0 0 13px rgba(255,176,84,.7)}
.h-sc.gr10 .h-nb{color:#fff6dc;background:linear-gradient(180deg,#ff9a4a,#b8321c)}
.h-mr.gr10 .h-mi{border-color:#fff0c0;box-shadow:0 0 0 1px #2a0d08,0 0 18px rgba(255,120,60,.95),inset 0 0 12px rgba(255,176,84,.6)}
.h-mr.gr10 .h-mn b{color:#ffd9a0;text-shadow:0 0 12px rgba(255,110,50,.9)}
.h-mx{font-size:13.5px;line-height:1.4;color:rgba(244,239,226,.55)}
.h-mx b{margin-right:5px;font:700 13px/1.4 var(--fb);color:#ffd976}
.h-mx:empty{display:none}
.h-mus .sh-tabs{padding-bottom:7px}.h-mus .sh-tab{height:40px}
.mu-ss{flex:none;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;padding:0 0 9px}
.h-mus .h-gt{flex:1;min-width:0}
.mu-s{position:relative}
.mu-s i{padding:3px 8px;color:var(--pc,#f3d48a)}
.mu-s b{overflow:hidden;text-overflow:ellipsis}
.mu-s u{position:absolute;right:4px;top:2px;text-decoration:none;font:700 12px/1.2 var(--fb);color:#fff;text-shadow:0 0 3px #000}
.mu-r{flex:none;width:66px;display:grid;gap:5px}
.h-mus .mu-e{height:36px;font-size:14.5px}
.h-mus .mu-e.in{opacity:.55}
.h-mr .mu-r .h-mu{width:100%;height:40px}
.h-sub{flex:none;display:flex;gap:5px;padding:0 0 9px}
.h-st{position:relative;flex:1 1 0;height:42px;border:2px solid #7d5b26;background:linear-gradient(180deg,#4b4132,#231c14);box-shadow:0 0 0 1px #120c07,inset 0 2px 5px rgba(0,0,0,.5);color:rgba(244,239,226,.8)}
.h-st b{font-size:16px;line-height:1.2}
.h-st.on{border-color:#ffe08a;background:linear-gradient(180deg,#f4d996,#d9aa52 52%,#bf8a36);color:#2a1c0d;box-shadow:0 0 0 1px #120c07,0 0 9px rgba(255,205,100,.45)}
.h-sr{display:flex;align-items:center;gap:12px;padding:9px 2px;border-top:1px solid rgba(214,170,92,.28)}
.h-sr>b{flex:1;font-size:17px;color:var(--g2)}
.h-set .h-sr .h-big{flex:none;width:184px;height:46px;font-size:16px}
.h-set .h-sr .no{opacity:.6}
@media (max-height:480px){.h-st{height:34px}}
.h-abo{position:absolute;right:-2px;top:-8px;padding:0 5px;height:19px;border-radius:3px;background:var(--seal);color:#fff2da;font:700 12px/19px var(--fb)}
.h-ab .h-spn{display:block;height:22px;font:700 17px/22px var(--fb);color:#fff}
.h-spd.on .h-spn{color:#ffe08a}
@media (max-width:380px){.mu-r{width:58px}}
@media (max-height:480px){.h-mus .sh-tab{height:34px}.mu-s{height:52px}.mu-s i{height:28px}.h-ab .h-spn{height:19px;font-size:15px;line-height:19px}}
${BOOK_CSS}
${SHOP_CSS}
${QI_CSS}
${MINI_CSS}`;

// ───────── 뼈대 ─────────
const rowHTML = (c, go, mk = '') => `<button class="h-b h-row ${c} h-lac" type="button" hidden><i class="h-mk">${mk}</i><span class="h-rt"><b></b><em></em></span><i class="h-go">${go}</i></button>`;
const FOUR = [0, 1, 2, 3], KEYS = ['Q', 'W', 'E', 'R'];
const skillBtn = (i) => `<div class="h-sw" data-i="${i}"><button class="h-b h-cel h-sc${i === 3 ? ' ult' : ''}" type="button">${KEYS[i] ? `<kbd>${KEYS[i]}</kbd>` : ''}<i class="h-mi"></i><i class="h-pie"></i><s class="h-nb"></s><em class="h-sec"></em></button><button class="h-b h-pls" type="button" aria-label="스킬 레벨 올리기" hidden><i>+</i></button></div>`;
const FLAME = svg('<path d="M12.600 1.800Q19.600 7.600 19.600 14.200A7.600 7.600 0 0 1 4.400 14.200Q4.400 10 8.600 6.400Q8.500 10.400 10.900 11.600Q13.800 7.400 12.600 1.800Z" fill="currentColor"/><path d="M12.200 12.200Q15.600 14.600 14.800 17.400A3.200 3.200 0 0 1 8.900 17.200Q8.700 14.800 12.200 12.200Z" fill="#fff6d0"/>');
const HTML = `
<div class="h-sh h-sh1"></div><div class="h-sh h-sh2"></div>
<div class="h-live"></div>
<div class="h-tl h-lac"><span class="h-nick"></span><span class="h-pw">전투력<b></b></span><span class="h-cn" aria-label="은자"><i>${COIN}</i><b></b></span></div>
<div class="h-brs">${BREW_IDS.map((id) => `<span class="h-br" style="--bc:${BREW[id].color}" hidden><i></i><b></b></span>`).join('')}</div>
<div class="h-stk"><p><i>${FLAME}</i><b></b></p><span>연속 처치</span></div>
<div class="h-tr"><button class="h-b h-mute h-lac" type="button">${IC.snd}</button><button class="h-b h-mute h-optb h-lac" type="button" aria-label="옵션">${IC.opt}</button></div>
<div class="h-boss h-lac" role="img" aria-label="보스 체력"><p><b></b><span></span></p><div class="h-bh"><i class="g"></i><i class="f"></i></div></div>
<div class="h-bot"><div class="h-logs"></div><div class="h-vo h-stn"><i class="h-cel h-vf"></i><span class="h-vt"><b></b><span></span></span></div><div class="h-row h-fit h-card h-lac" hidden><i class="h-mk"></i><span class="h-rt"><b></b><em></em></span><button class="h-b h-no" type="button">닫기</button><button class="h-b h-go" type="button">장착</button></div><div class="h-row h-job h-card h-lac" hidden><i class="h-mk">${IC.job}</i><span class="h-rt"><b></b><em></em></span><button class="h-b h-go" type="button">전직하기</button></div>${rowHTML('h-next', '도전')}
<div class="h-cmd h-stn"><button class="h-b h-me" type="button" aria-label="스킬"><i class="h-cel h-fc"></i><span class="h-lv"><b class="h-jb"></b><b class="h-lvn"></b><em class="h-lead"></em></span><span class="h-hp"><i class="h-hpg"></i><i class="h-hpf"></i><span></span></span><span class="h-yr"><i></i><span class="h-goal"></span></span></button>
<div class="h-sks">${FOUR.map(skillBtn).join('')}</div>
<div class="h-eqs">${SLOT_IDS.map((k) => `<button class="h-b h-cel h-eq" data-s="${k}" type="button"><i class="h-pc0"></i><s class="h-nb"></s></button>`).join('')}</div>
<div class="h-acts">
<button class="h-b h-ab h-lac" data-w="bag" type="button"><kbd>B</kbd><i class="h-ic">${IC.gear}</i><b>장비</b><span class="h-red" hidden></span></button>
<button class="h-b h-ab h-lac" data-w="mu" type="button"><kbd>K</kbd><i class="h-ic">${IC.skill}</i><b>스킬</b><span class="h-dot"></span></button>
<button class="h-b h-ab h-lac" data-w="shop" type="button"><kbd>S</kbd><i class="h-ic">${IC.shop}</i><b>상점</b><span class="h-red" hidden></span></button>
<button class="h-b h-ab h-lac" data-w="map" type="button"><kbd>P</kbd><i class="h-ic">${IC.map}</i><b>이동</b><span class="h-red" hidden></span></button>
<button class="h-b h-ab h-spd h-lac" type="button" hidden><kbd>F</kbd><b class="h-spn"></b><b>배속</b></button>
<button class="h-b h-ab h-auto h-lac" type="button"><kbd>A</kbd><i class="h-ic">${IC.lamp}</i><b>자동</b><span class="h-abo" hidden>보스</span></button></div></div></div>
<div class="h-zone"><b></b></div>
<div class="h-scrim"></div>
${GEAR_HTML}
${BOOK_HTML}
${SHOP_HTML}
${QI_HTML}
<section class="h-sheet h-mus h-stn" role="dialog" aria-label="스킬">${headHTML('스킬', '<em>스킬 포인트</em><b></b>')}
<p class="h-mj"><b></b><span></span></p>
<div class="sh-tabs">${[1, 2, 3].map((n) => `<button class="h-b sh-tab mu-d" type="button"><b>프리셋 ${n}</b></button>`).join('')}</div>
<div class="mu-ss">${FOUR.map(() => '<button class="h-b sh-k mu-s" type="button"><i></i><b></b><u></u></button>').join('')}</div>
<div class="h-scroll">
${Array.from({ length: (JOB_MAX + 1) * 4 }, () => '<div class="h-mr" hidden><i class="h-mi"></i><div class="h-gt"><p class="h-mn"><b></b><i></i><em></em></p><p class="h-ms"></p><p class="h-mv"></p><p class="h-mx"></p></div><div class="mu-r"><button class="h-b h-big mu-e h-lac" type="button">장착</button><button class="h-b h-mu h-gold h-lac" type="button" aria-label="레벨 올리기">+</button></div></div>').join('')}</div>
<div class="h-ft"><button class="h-b h-big h-spread h-lac" type="button">자동 분배</button><button class="h-b h-big mu-x h-lac" type="button"></button></div></section>
<section class="h-sheet h-set h-stn" role="dialog" aria-label="옵션">${headHTML('옵션', '')}
<div class="h-scroll"><p class="h-sr"><b>소리</b><button class="h-b h-big h-lac" type="button"></button></p><p class="h-sr"><b>진동</b><button class="h-b h-big h-lac" type="button"></button></p><p class="h-sr"><b>진행 기록</b><button class="h-b h-big h-lac" type="button"></button></p></div></section>
<section class="h-sheet h-map h-stn" role="dialog" aria-label="스테이지 이동">${headHTML('이동', '<em></em>')}
<div class="h-zts">${ZONES.map((z, k) => `<button class="h-b h-zt" data-z="${k}" type="button"><b>${z.short}</b><small></small><span class="h-red" hidden></span></button>`).join('')}</div>
<div class="h-scroll"><div class="h-cells">${Array.from({ length: PER }, () => '<button class="h-b h-cell" type="button"><span class="h-cel h-c0"><i class="h-mk"></i><u class="h-tag"></u></span><span class="h-c1"><b class="h-cn1"><u></u><span></span></b><span class="h-cd1"><em class="h-kd"></em><span></span></span><span class="h-cl"></span><span class="h-cu"></span></span><span class="h-c2"><b class="h-cg"></b><span>권장 전투력</span><b class="h-cp"></b></span></button>').join('')}</div></div></section>
<section class="h-away h-off h-stn" role="dialog" aria-label="방치 보상"><h2>방치 보상</h2><span class="h-seal"></span><p class="h-awt"></p><ul class="h-list"></ul><button class="h-b h-big h-ok h-gold h-lac" type="button">받기</button></section>
<section class="h-away h-win h-stn" role="dialog" aria-label="보스 격파"><h2></h2><span class="h-seal"></span><p class="h-awt"></p><p class="h-wgs"></p><ul class="h-list"></ul><button class="h-b h-big h-wn h-gold h-lac" type="button"></button><button class="h-b h-big h-wk h-lac" type="button">계속 사냥</button><button class="h-b h-big h-ws h-lac" type="button" hidden>공유</button></section>
<section class="h-pick" role="dialog" aria-label="캐릭터 선택"><div class="h-pk h-stn"><p class="h-pkt"></p>
<div class="h-pkb">${LINE_IDS.map((id) => `<button class="h-b h-pc" data-id="${id}" type="button" style="--pc:${LINES[id].color}"><em hidden>현재</em><b></b><small>${LINES[id].name}</small>${FOUR.map(() => '<span class="h-pcl"><i></i><s></s></span>').join('')}</button>`).join('')}</div>
<p class="h-say"></p><p class="h-pkr"><b></b>레벨, 전직, 스킬, 장비, 스테이지 초기화</p><ul class="h-pks">${FOUR.map(() => '<li><i class="h-mi o"></i><s></s><i class="h-ar"></i><i class="h-mi n"></i><b></b></li>').join('')}</ul>
<div class="h-pkd"><p><em>레벨</em><s></s><b></b></p><p><em>공격력</em><s></s><b></b></p><p><em>체력</em><s></s><b></b></p><p class="k">스킬 포인트 초기화 | 장비, 은자 유지</p></div>
<div class="h-db"><button class="h-b h-big h-pl h-lac" type="button">나중에</button><button class="h-b h-big h-pg h-gold h-lac" type="button"></button></div></div></section>
<div class="h-title"><h1 class="gt" aria-label="${GAME}"></h1><div class="h-start"><em></em><b></b></div></div>
<div class="h-end" role="dialog" aria-label="격파 기록"><div class="h-ebox"><div class="h-roll"><i class="h-rod"></i><div class="h-rp"><div class="h-v"></div><span class="h-seal"></span></div><i class="h-rod b"></i></div>
<div class="h-etx"><p class="h-from"></p><ul class="h-list"></ul><p class="h-note"></p><button class="h-b h-big h-more h-gold h-lac" type="button">계속하기</button><button class="h-b h-big h-wipe h-lac" type="button"><span></span></button></div></div></div>
<div class="h-toasts" role="status"></div>`;

const WIPE = ['처음부터 다시 시작', '한 번 더 누르면 초기화'];
const CAP = 11; // 들판에서 쪽지와 알림을 미뤄 두는 개수의 끝

export function makeUi(ctx) {
  if (!document.getElementById('h-style')) { const s = document.createElement('style'); s.id = 'h-style'; s.textContent = CSS; document.head.appendChild(s); }
  const R = make('div', 'h-root', HTML);
  R.style.setProperty('--h-hanji', `url(${hanji()})`);
  R.style.setProperty('--h-stone', `url(${stone()})`);
  (ctx.root || document.body).appendChild(R);
  const q = (s, p = R) => p.querySelector(s), qa = (s, p = R) => [...p.querySelectorAll(s)];
  const D = {
    live: q('.h-live'), tl: q('.h-tl'), nick: q('.h-nick'), jb: q('.h-jb'), lvn: q('.h-lvn'), lead: q('.h-lead'), goal: q('.h-goal'), pw: q('.h-pw b'), me: q('.h-me'), face: q('.h-fc'), hpg: q('.h-hpg'), hpf: q('.h-hpf'), hpt: q('.h-hp span'), yr: q('.h-yr i'), yrBox: q('.h-yr'),
    tr: q('.h-tr'), cn: q('.h-cn'), coin: q('.h-cn b'), mute: q('.h-mute'), boss: q('.h-boss'), bot: q('.h-bot'), logs: q('.h-logs'), stk: q('.h-stk'), fit: q('.h-fit'), job: q('.h-job'), next: q('.h-next'), cmd: q('.h-cmd'), sks: q('.h-sks'),
    acts: q('.h-acts'), red: q('.h-ab[data-w=bag] .h-red'), redM: q('.h-ab[data-w=map] .h-red'), redS: q('.h-ab[data-w=shop] .h-red'), spd: q('.h-spd'), spn: q('.h-spn'), abo: q('.h-abo'), dotM: q('.h-dot'), auto: q('.h-auto'), zone: q('.h-zone'), scrim: q('.h-scrim'), away: q('.h-off'), win: q('.h-win'), pick: q('.h-pick'), title: q('.h-title'), end: q('.h-end'), wipe: q('.h-wipe'), toasts: q('.h-toasts'),
  };
  const sheets = { bag: q('.h-bag'), mu: q('.h-mus'), book: q('.h-book'), shop: q('.h-shop'), qi: q('.h-qi'), map: q('.h-map'), opt: q('.h-set') };
  sheets.bag.classList.replace('h-pap', 'h-stn'); // 창은 모두 돌판이에요
  const zoneInk = brush(640, 172); D.zone.prepend(zoneInk);

  let gearT = 0; const logQ = []; // 들판 밖에서 온 알림. 들판이 나오면 하나씩 보여요
  let cur = '', sheet = null, awayOn = false, winOn = false, endOn = false, pickOn = false; // 지금 모드와 열린 창
  let dirty = true, poll = 0, lock = 0; // lock: 이 시각까지는 누름을 받지 않아요
  let st = heroStats(); // 지금 능력치
  const field = (f, ...a) => { const m = ctx.field; return m && m[f] ? m[f](...a) : undefined; };
  const call = (f, ...a) => { if (ctx[f]) ctx[f](...a); };

  // ───────── 누르기 ─────────
  // 뒤의 게임 화면으로 새지 않게 여기서 멈춰요. 제목 화면은 아무것도 받지 않아서 캔버스가 그대로 받아요
  for (const n of ['pointerdown', 'mousedown', 'touchstart', 'touchmove', 'wheel']) R.addEventListener(n, stop, { passive: true });
  R.addEventListener('contextmenu', (e) => e.preventDefault());
  const play = (n, o) => { if (ctx.snd && ctx.snd.play) ctx.snd.play(n, o); };
  const press = (e, fn, quiet) => e.addEventListener('click', (ev) => {
    ev.stopPropagation();
    if (ev.detail) e.blur(); // 손으로 누른 뒤에는 초점을 남기지 않아요(스페이스 바가 또 누르지 않게)
    if (performance.now() < lock) return;
    if (ctx.snd && ctx.snd.wake) ctx.snd.wake();
    if (!quiet) play('tap');
    buzz(6);
    try { fn(); } catch (x) { report(x, '화면 단추'); }
  });

  // ───────── 위쪽: 레벨, 전투력, 은자, 체력 ─────────
  let lv = -1, lvN = -1, pwN = -1, coin = -1, coinN = -1, coinL = 0, coinWas = 0, hold = 0; // 화면에 보이는 값. 진짜 값을 따라 부드럽게 올라가요
  let hp = -1, hpG = 1, hpK = 1, hpWait = 0;
  function drawLv() {
    const n = Math.floor(lv + 1e-9); setX(D.yr, n >= JOB_LV && capped() ? 1 : clamp(lv - n, 0, 1)); // 레벨 30이면 전직할 때까지 가득 차 있어요
    if (n !== lvN) { lvN = n; put(D.lvn, `Lv.${n}`); }
    const full = n >= JOB_LV && capped(); put(D.goal, full ? '전직 가능' : `${(Math.floor(clamp(lv - n, 0, 1) * 10000) / 100).toFixed(2)}%`); putH(D.lead, full || S.job >= JOB_MAX || !S.way ? '' : `전직 Lv.${JOB_LV}`); tog(D.goal, 'on', full);
  }
  function drawPower() {
    const n = power(); if (n === pwN) return; const up = pwN >= 0 && n > pwN; pwN = n; put(D.pw, fmtNum(n)); dirty = true; if (up) anim(D.pw, GLOW, 620);
  }
  function drawCoin() {
    const n = Math.round(coin); if (n === coinN) return; coinN = n;
    const s = fmtNum(n); put(D.coin, s); if (s.length !== coinL) { coinL = s.length; dirty = true; } // 자릿수가 바뀌면 주머니 폭도 달라져요
  }
  function lvUp() {
    anim(D.lvn, GLOW, 820); anim(D.yrBox, [{ backgroundColor: '#f8df9f' }, { backgroundColor: '#0d0906' }], 700); log('레벨 업', `Lv.${Math.floor(lv + 1e-9)}`, '#f3d48a');
  }
  function roll(r) {
    if (lv < 0 || S.lv < lv - 1e-6) { lv = S.lv; drawLv(); }
    if (coin < 0) { coin = coinWas = S.coin; drawCoin(); }
    if (awayOn) return; // 방치 보상을 받은 뒤에 올라가요
    if (hold > 0) { hold -= r; return; }
    if (lv !== S.lv) {
      const y = Math.floor(lv + 1e-9);
      lv = S.lv - lv < 0.01 ? S.lv : Math.min(S.lv, Math.max(damp(lv, S.lv, 5, r), lv + r * 0.15));
      drawLv(); if (Math.floor(lv + 1e-9) > y) lvUp();
    }
    if (S.coin > coinWas) anim(D.cn, POP, 260);
    coinWas = S.coin;
    if (coin !== S.coin) { coin = Math.abs(S.coin - coin) < 0.6 ? S.coin : damp(coin, S.coin, 9, r); drawCoin(); }
  }
  function hpBar(r) {
    const h = ctx.heroHp, k = typeof h === 'number' && st.hp > 0 ? clamp(h / st.hp, 0, 1) : 1;
    if (hp < 0) hp = hpG = hpK = k;
    if (k < hpK - 0.001) hpWait = 0.3; // 줄어든 자리에 옅은 잔상이 잠깐 머물렀다가 따라와요
    hpK = k;
    hp = Math.abs(k - hp) < 0.002 ? k : damp(hp, k, 16, r);
    if (hpG <= hp) hpG = hp; else if (hpWait > 0) hpWait -= r; else hpG = hpG - hp < 0.003 ? hp : damp(hpG, hp, 4.5, r);
    setX(D.hpf, hp); setX(D.hpg, hpG); put(D.hpt, fmtNum(Math.max(0, Math.ceil(typeof h === 'number' ? Math.min(h, st.hp) : st.hp)))); tog(D.me, 'low', k < 0.35);
  }

  // ───────── 아래쪽: 전직, 보스, 명령판 ─────────
  const jobE = { t: q('b', D.job), s: q('em', D.job) }, nx = { mk: q('.h-mk', D.next), t: q('b', D.next), s: q('em', D.next), go: q('.h-go', D.next), bar: D.next.appendChild(make('i', 'h-hq', '<i></i>')).firstChild, key: '' };
  function drawJob() {
    const on = capped(); if (D.job.hidden === on) { D.job.hidden = !on; dirty = true; if (on) { anim(D.job, [{ opacity: 0, transform: 'translateY(22px) scale(.94)' }, { opacity: 1, transform: 'translateY(-5px) scale(1.04)', offset: 0.55 }, { opacity: 1, transform: 'none' }], 620); zone(`${S.job + 1}차 전직 가능`); play('gong', { gain: 0.5 }); } }
    if (on) { put(jobE.t, `${S.job + 1}차 전직 가능`); put(jobE.s, `Lv.${JOB_LV} 달성 | 새 스킬 4개`); }
  }
  function bossNow() { const b = field('bossInfo'); return b && b.D ? b : { D: S.beaten > 0 ? stageNow().boss : TOLL, state: 'stand', wait: 0 }; }
  function higher() { const i = Math.min(S.top, STAGES.length - 1); return S.beaten > 0 && i > S.stage ? STAGES[i] : null; } // 갈 수 있는 더 높은 스테이지
  // 다음에 할 일 한 줄. 고른 스테이지의 보스고, 이긴 보스가 다시 나오길 기다리는 동안에는 더 높은 스테이지예요. 싸우는 동안에는 치우고 위쪽 체력 줄만 보여요
  function drawNext() {
    const b = bossNow(), m = b.D, toll = m.stage === undefined, wait = b.state === 'wait', beat = !toll && m.stage < S.top, done = beat && capped(), up = wait || done ? higher() : null;
    const hide = b.state === 'meet' || b.state === 'fight' || (toll && wait) || (done && !up), left = toll || up || wait ? 0 : killsLeft(m.stage), all = left ? killNeed(m.stage) : 0, ok = !left && (!!up || !wait), need = toll || up || wait ? 0 : STAGES[m.stage].need, mine = need ? power() : 0, low = left > 0 || mine < need; // 전직을 미루고 있으면 이긴 보스 대신 다음 스테이지로 가는 줄이에요. 레벨이 모자라도 도전은 늘 할 수 있어요
    const who = up ? up.name : masterTitle(m), sub = left ? `처치 ${fmtNum(all - left)}/${fmtNum(all)} | 권장 ${fmtNum(need)}` : up ? `다음 스테이지 | ${up.K.name}` : wait ? '재등장 대기 중' : toll ? `Lv.${m.lv}` : `권장 전투력 ${low ? `${fmtNum(mine)}/` : ''}${fmtNum(need)}`; // 모자라면 얼마나 모았는지도 보여요
    put(nx.go, up ? '이동' : wait ? `${Math.max(1, Math.ceil(b.wait))}초` : '도전'); nx.up = up; tog(D.next, 'low', low); if (low) setX(nx.bar, left ? (all - left) / all : mine / need); // 정해진 수를 잡을 때까지는 처치 수, 그 뒤에는 전투력
    const key = `${who}|${sub}|${hide}|${ok}`; if (key === nx.key) return;
    const ripe = ok && !hide && nx.who === who && (!nx.ok || (nx.low && !low)); nx.key = key; nx.who = who; nx.ok = ok; nx.low = low; dirty = true;
    D.next.hidden = hide; putH(nx.mk, maskPic((up ? up.boss : m).fig.mask)); put(nx.t, who); tog(D.next, 'ok', ok); tog(D.next, 'wait', (wait && !up) || left > 0); put(nx.s, sub);
    if (ripe) anim(D.next, [{ transform: 'none' }, { transform: 'translateY(-7px) scale(1.02)', offset: 0.4 }, { transform: 'none' }], 520); // 방금 보스가 다시 나왔거나 권장 전투력을 채웠어요
  }
  press(q('.h-go', D.job), () => { if (capped()) call('openPick', S.job + 1); });
  press(D.next, () => { if (nx.up) call('travel', nx.up.i, false); else if (bossNow().state === 'wait') toast('보스 재등장 대기 중'); else field('challenge'); });

  // 인벤토리에 더 센 장비가 있으면 카드로 알려요. '장착'을 누르면 바로 끼고, '닫기'를 누르면 그 칸은 더 높은 등급이 나올 때까지 알리지 않아요
  const ft = { mk: q('.h-mk', D.fit), t: q('b', D.fit), s: q('em', D.fit), key: '', it: null };
  function drawFit() {
    const b = field('bossInfo'), it = cur === 'field' && S.way && !(b && (b.state === 'fight' || b.state === 'meet')) ? offer() : null, key = it ? `${it.k}|${it.s}|${it.g}|${it.p}|${S.way}` : ''; ft.it = it; if (key === ft.key) return;
    ft.key = key; dirty = true; D.fit.hidden = !it; if (!it) return; D.fit.style.setProperty('--gc', inkOf(it)); putH(ft.mk, pic(it.k, it.s, S.way, uniqOf(it.k, it))); put(ft.t, gearName(it.k, it)); put(ft.s, `${GRADE[it.g].name} | 전투력 +${fmtNum(Math.max(1, gainOf(it)))}`);
    anim(D.fit, [{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], 260);
  }
  press(q('.h-go', D.fit), () => { const it = ft.it; if (it && S.bag.includes(it)) { delete S.hush[it.k]; bag.fit(it); } });
  press(q('.h-no', D.fit), () => { if (ft.it) { hushIt(ft.it); save(); refresh(); } });
  // 스킬 네 칸. 찍을 포인트가 있으면 칸마다 '+'가 떠요
  const sk = FOUR.map((i) => { const e = q(`.h-sw[data-i="${i}"]`), o = { e, b: q('.h-sc', e), ic: q('.h-mi', e), l: q('.h-nb', e), cd: q('.h-pie', e), cs: q('.h-sec', e), up: q('.h-pls', e), k: -1 }; press(o.b, () => cast(i)); press(o.up, () => grow(codeOf(i), o.e)); return o; });
  press(D.me, () => open('mu'));
  // 장비 여섯 칸과 초상. 바뀐 것만 다시 그려요
  const eq = SLOT_IDS.map((k) => { const e = q(`.h-eq[data-s="${k}"]`), o = { k, e, pic: q('.h-pc0', e), up: q('.h-nb', e), key: '' }; press(e, () => { bag.pick(k); open('bag'); }); return o; });
  let faceKey = '';
  function drawEq() {
    for (const o of eq) {
      const g = S.gear[o.k], key = `${S.way}|${g.s}|${g.g}`; put(o.up, g.up ? `+${g.up}` : ''); if (o.key === key) continue;
      const first = !o.key; o.key = key; o.pic.innerHTML = pic(o.k, g.s, S.way, uniqOf(o.k, g)); o.e.style.setProperty('--gc', g.s ? inkOf(g) : '#6d6455'); tog(o.e, 'nil', !g.s); tog(o.e, 'leg', g.g > 3); o.e.setAttribute('aria-label', gearName(o.k)); if (!first) anim(o.e, POP, 420);
    }
    const f = `${S.way}|${S.job}`; if (f === faceKey) return; const was = faceKey; faceKey = f; try { D.face.innerHTML = heroPic(S.way, S.job); } catch (x) { report(x, '영웅 초상'); } R.style.setProperty('--pc', tint()); if (was) anim(D.face, POP, 520); // 갈래와 전직 단계마다 다른 얼굴
  }
  let skKey = '';
  function cast(i) { if (field('press', i) === false) anim(sk[i].b, NOPE, 220); }
  const slotOf = (code) => FOUR.find((i) => codeOf(i) === code), rowOf = (code) => (sheet === 'mu' ? rows.find((o) => o.code === code) : null);
  function grow(code, el) { // 스킬 하나를 한 레벨 올려요
    const was = rankC(code), i = slotOf(code);
    if (!raise(code)) { poor(el, lvOf(code) >= skTop() ? '최대 레벨입니다' : '스킬 포인트가 부족합니다'); return; }
    save(); refresh(); if (rankC(code) > was) bloom(code); play('level', { gain: 0.5 }); if (i !== undefined) { anim(sk[i].ic, POP, 320); anim(sk[i].l, GLOW, 520); }
    const o = rowOf(code); if (o) { anim(o.ic, POP, 320); anim(o.l, GLOW, 520); anim(o.val, [{ transform: 'translateX(5px)', opacity: 0.3 }, { transform: 'none', opacity: 1 }], 260); }
  }
  function bloom(code) { // 스킬이 진화해서 달라졌어요
    const m = skillC(code), i = slotOf(code), o = rowOf(code); log('스킬 진화', m.name, '#ffd976'); play('gong', { gain: 0.45 }); field('forged');
    if (i !== undefined) anim(sk[i].b, [{ transform: 'rotateY(90deg) scale(1.2)', filter: 'brightness(2.8)' }, { transform: 'scale(1.2)', filter: 'brightness(2)', offset: 0.5 }, { transform: 'none', filter: 'none' }], 720);
    if (o) anim(o.e, [{ filter: 'brightness(2.2)' }, { filter: 'none' }], 700);
  }
  function drawSkills() {
    const on = !!S.way; if (D.sks.hidden === on) { D.sks.hidden = !on; dirty = true; } if (!on) return;
    const key = `${S.way}|${S.job}`, fresh = key !== skKey, was = skKey; skKey = key;
    sk.forEach((o, i) => {
      const code = codeOf(i), g8 = rankOf(i), swap = !fresh && o.code !== code; o.code = code; tog(o.b, 'ult', code % 4 === 3); tog(o.b, 'gr8', g8 > 0); tog(o.b, 'gr9', g8 > 1); tog(o.b, 'gr10', g8 > 2); if (!fresh && (swap || o.g8 !== g8)) { const m = skillOf(i); o.ic.innerHTML = skPic(m); o.b.setAttribute('aria-label', m.name); if (swap) anim(o.b, [{ transform: 'rotateY(90deg)' }, { transform: 'none' }], 260); } o.g8 = g8;
      if (fresh) { const m = skillOf(i); o.ic.innerHTML = skPic(m); o.b.setAttribute('aria-label', m.name); if (was) { if (!i) gearT = 0.7; logQ.push(['새 스킬', m.name, tint()]); anim(o.b, [{ transform: 'rotateY(90deg) scale(1.2)', filter: 'brightness(2.4)' }, { transform: 'scale(1.16)', filter: 'brightness(1.8)', offset: 0.5 }, { transform: 'none', filter: 'none' }], 620, { delay: 600 + i * 240, fill: 'backwards' }); play('skill', { gain: 0.4, rate: 1 + i * 0.09, delay: 0.6 + i * 0.24 }); } } // 전직하면 하나씩 새 스킬로 뒤집혀요
      put(o.l, String(lvOf(code))); const up = canUp(code); if (o.up.hidden === up) o.up.hidden = !up;
    });
  }
  function coolDown() { // 재사용 시간은 매 프레임 줄어들어요
    const a = field('skills'); if (!a) return;
    for (const i of FOUR) {
      const o = sk[i], s = a[i]; if (!s) continue; const k = s.all > 0 ? clamp(s.left / s.all, 0, 1) : 0, c = Math.round(k * 100) / 100;
      if (o.k !== c) { if (o.k > 0 && c === 0) anim(o.b, POP, 260); o.k = c; o.cd.style.setProperty('--c', c); }
      put(o.cs, s.left > 0.05 ? String(Math.ceil(s.left)) : ''); tog(o.b, 'on', s.on); tog(o.b, 'rdy', c === 0);
    }
  }
  // 보스 체력
  const bb = { n: q('b', D.boss), p: q('span', D.boss), g: q('.g', D.boss), f: q('.f', D.boss), on: false, k: 1, w: 1 };
  function bossHp(r) {
    const b = field('bossBar') || null;
    if (!!b !== bb.on) { bb.on = !!b; dirty = true; tog(D.boss, 'on', bb.on); tog(R, 'boss', bb.on); if (b) bb.k = bb.w = b.k; }
    if (!b) return;
    bb.k = Math.abs(b.k - bb.k) < 0.002 ? b.k : damp(bb.k, b.k, 18, r); bb.w = Math.max(bb.k, damp(bb.w, bb.k, 3.2, r));
    put(bb.n, `${b.name} Lv.${b.lv}`); put(bb.p, `${Math.ceil(clamp(b.k, 0, 1) * 100)}%`); setX(bb.f, clamp(bb.k, 0, 1)); setX(bb.g, clamp(bb.w, 0, 1));
  }

  // 영약의 남은 시간. 1초마다 줄어요
  const brs = qa('.h-br').map((el, i) => ({ e: el, id: BREW_IDS[i], t: q('b', el) }));
  function drawBrews() { for (const o of brs) { const s = brewLeft(o.id), on = s > 0; if (o.e.hidden === on) o.e.hidden = !on; if (on) put(o.t, `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`); } }

  function toggleAuto() { // 수동, 자동 사냥, 보스까지 자동(내공 상점에서 열면)의 차례로 바뀌어요
    if (!S.auto) { S.auto = true; S.abo = false; } else if (!S.abo && qiLv('auto') > 0) S.abo = true; else S.auto = false;
    save(); refresh(); toast(!S.auto ? '자동 사냥 중지' : S.abo ? '보스 자동 진행 시작' : '자동 사냥 시작', 1); if (S.auto && S.abo && S.top !== S.stage && S.top < STAGES.length) call('travel', S.top, false); // 보스 자동은 가장 높은 스테이지에서 이어 가요
  }
  function nextSpeed() { if (!qiLv('speed')) return; S.spd = (S.spd + 1) % (qiLv('speed') + 1); save(); refresh(); toast(`배속 ×${speed()}`, 1); }
  press(D.spd, nextSpeed);
  press(D.auto, toggleAuto);
  function drawMute() { tog(D.mute, 'no', S.mute); const l = S.mute ? '소리 켜기' : '소리 끄기'; if (D.mute._l !== l) { D.mute._l = l; D.mute.setAttribute('aria-label', l); } }
  press(D.mute, () => { S.mute = !S.mute; if (ctx.snd && ctx.snd.setMute) ctx.snd.setMute(S.mute); save(); drawMute(); play('tap'); }, true);
  for (const e of qa('.h-ab[data-w]')) press(e, () => open(e.dataset.w));
  press(q('.h-optb'), () => open('opt'));
  // 옵션: 소리, 진동, 처음부터 다시 시작(두 번 눌러야 지워져요)
  const [optS, optV, optW] = qa('.h-sr button', sheets.opt); let wipeAt = 0; // wipeAt: 이때까지 한 번 더 누르면 지워요
  function drawOpt() { put(optS, S.mute ? '꺼짐' : '켜짐'); tog(optS, 'no', S.mute); put(optV, S.still ? '꺼짐' : '켜짐'); tog(optV, 'no', S.still); const arm = performance.now() < wipeAt; put(optW, WIPE[arm ? 1 : 0]); tog(optW, 'arm', arm); }
  press(optS, () => { S.mute = !S.mute; if (ctx.snd && ctx.snd.setMute) ctx.snd.setMute(S.mute); save(); drawMute(); drawOpt(); play('tap'); }, true);
  press(optV, () => { S.still = !S.still; save(); drawOpt(); buzz(20); });
  press(optW, () => { if (performance.now() < wipeAt) { wipe(); location.reload(); return; } wipeAt = performance.now() + 3500; drawOpt(); setTimeout(drawOpt, 3600); });

  // ───────── 장비 창은 gear_ui.js에 있어요 ─────────
  const poor = (e, text) => { anim(e, NOPE, 260); toast(text, 1.6); };
  const U = { ctx, root: R, q, qa, press, play, toast, poor, refresh: () => refresh(), log: (...a) => log(...a), close: () => close(), fit: (it) => bag.fit(it), field, call }; // 떼어 낸 창이 쓰는 도구
  const bag = makeGearUi(U, sheets.bag), book = makeBookUi(U, sheets.book), shop = makeShopUi(U, sheets.shop), qi = makeQiUi(U, sheets.qi);
  // 장비와 도감, 상점과 내공은 짝이에요. 창 위의 탭으로 오가요
  const subs = {};
  for (const pair of [[['bag', '장비'], ['book', '도감']], [['shop', '상점'], ['qi', '내공']]]) for (const [name] of pair) {
    const bar = make('div', 'h-sub', pair.map(([id, text]) => `<button class="h-b h-st" data-o="${id}" type="button"><b>${text}</b><span class="h-red" hidden></span></button>`).join('')), o = (subs[name] = { bar, red: {} }); q('.h-hd', sheets[name]).after(bar);
    for (const e of qa('.h-st', bar)) { const id = e.dataset.o; o.red[id] = q('.h-red', e); tog(e, 'on', id === name); press(e, () => { if (id !== name) open(id); }); }
  }

  // ───────── 스킬 창: 위에서 프리셋과 칸을 고르고, 아래 목록의 스킬을 그 칸에 끼워요. +를 누르면 한 레벨 올라요 ─────────
  const ptsT = q('.h-sp b', sheets.mu), muJ = q('.h-mj b'), muS = q('.h-mj span'), allB = q('.h-spread'), rsB = q('.mu-x');
  let at = 0; // 고른 칸
  const locked = (e) => { if (!(ctx.field && ctx.field.fighting)) return false; poor(e, '보스전 중에는 변경할 수 없습니다'); return true; };
  const dks = qa('.mu-d', sheets.mu); dks.forEach((e, i) => press(e, () => { if (i === S.dk || locked(e)) return; usePreset(i); save(); refresh(); play('page', { gain: 0.6 }); }));
  const slots = qa('.mu-s', sheets.mu).map((e, i) => { press(e, () => { at = i; drawMu(); }); return { e, ic: q('i', e), n: q('b', e), l: q('u', e) }; });
  const rows = qa('.h-mr', sheets.mu).map((e) => { const o = { e, code: -1, ic: q('.h-mi', e), n: q('.h-mn b', e), l: q('.h-mn i', e), kd: q('.h-mn em', e), say: q('.h-ms', e), val: q('.h-mv', e), mx: q('.h-mx', e), up: q('.h-mu', e), eq: q('.mu-e', e) }; press(o.up, () => grow(o.code, o.up)); press(o.eq, () => equip(o)); return o; });
  function equip(o) { // 고른 칸에 끼워요. 다른 칸에 있던 스킬이면 자리를 맞바꿔요
    if (locked(o.eq)) return; if (codeOf(at) === o.code) { poor(o.eq, '이미 장착한 스킬입니다'); return; }
    if (setSlot(at, o.code)) { save(); refresh(); play('gear', { gain: 0.5 }); anim(slots[at].e, POP, 320); }
  }
  function drawMu() {
    const L = line(), list = pool().sort((a, b) => (b >> 2) - (a >> 2) || a - b); put(ptsT, String(pts())); put(muJ, jobName()); put(muS, S.way ? (S.job >= JOB_MAX ? `마지막 직업 | ${L.say[S.job]}` : L.say[S.job]) : '');
    dks.forEach((e, i) => tog(e, 'on', i === S.dk));
    slots.forEach((o, i) => { const m = skillOf(i); putH(o.ic, skPic(m)); put(o.n, m.name); put(o.l, `Lv.${lvOf(codeOf(i))}`); tog(o.e, 'on', i === at); });
    rows.forEach((o, r) => {
      const code = list[r], none = code === undefined || !S.way; if (o.e.hidden !== none) o.e.hidden = none; if (none) { o.code = -1; return; } o.code = code;
      const m = skillC(code), l = lvOf(code), max = l >= skTop(), i = slotOf(code), rk = rankC(code), nx = nextC(code); putH(o.ic, skPic(m)); put(o.n, m.name); put(o.l, `Lv.${l}`); put(o.kd, `${roleOf(code)} | ${m.cool}초`); put(o.say, m.plain ? `${m.plain}, 마무리: ${m.end}` : m.say); tog(o.e, 'gr8', rk > 0); tog(o.e, 'gr9', rk > 1); tog(o.e, 'gr10', rk > 2);
      putH(o.mx, nx ? `<b>Lv.${nx.at}</b>${nx.name}: ${m.great ? '' : `${nx.plain}, `}마무리${m.great ? ` 추가: ${nx.fins[nx.fins.length - 1].say}` : `: ${nx.end}`}` : '');
      putH(o.val, `${valC(code)}${max ? '' : ` → <b>${valC(code, 1)}</b>`}`); put(o.up, max ? '최대' : '+'); tog(o.up, 'max', max); tog(o.up, 'no', !canUp(code)); put(o.eq, i === undefined ? '장착' : '장착 중'); tog(o.eq, 'in', i !== undefined);
    });
    tog(allB, 'no', !FOUR.some((i) => canUp(codeOf(i)))); put(rsB, `초기화 (은자 ${fmtNum(resetCost())})`); tog(rsB, 'no', !spent() || S.coin < resetCost());
  }
  press(allB, () => { // 지금 프리셋의 넷에 남은 포인트를 나눠요
    const codes = FOUR.map(codeOf), had = codes.map(rankC), n = autoSpend(); if (!n) { poor(allB, pts() ? '모두 최대 레벨입니다' : '스킬 포인트가 부족합니다'); return; }
    save(); refresh(); codes.forEach((c, i) => { if (rankC(c) > had[i]) bloom(c); }); play('level', { gain: 0.6 }); for (const c of codes) { const o = rowOf(c); if (o) { anim(o.ic, POP, 360); anim(o.l, GLOW, 520); } }
  });
  press(rsB, () => { if (locked(rsB)) return; if (!resetSkills()) { poor(rsB, spent() ? '은자가 부족합니다' : '초기화할 스킬이 없습니다'); return; } save(); refresh(); play('skill', { gain: 0.45 }); toast('스킬 포인트 초기화 완료', 1.6); });

  // ───────── 스테이지 이동 창: 지역 스물을 옆으로 미는 탭으로, 고른 지역의 다섯 스테이지를 줄로. 누르면 거기로 가서 사냥해요 ─────────
  let mapZ = 0;
  const mapN = q('.h-sp em', sheets.map), zts = q('.h-zts', sheets.map), rail = railOf(zts), tabs = qa('.h-zt', zts).map((e, z) => { const o = { e, n: q('small', e), red: q('.h-red', e) }; press(e, () => { if (mapZ === z) return; mapZ = z; rail(e); drawMap(); q('.h-scroll', sheets.map).scrollTop = 0; for (const c of cells) anim(c.e, [{ opacity: 0.2, transform: 'translateY(5px)' }, { opacity: 1, transform: 'none' }], 200, { delay: c.n * 24, fill: 'backwards' }); }); return o; });
  const cells = qa('.h-cell').map((e, n) => { const o = { n, e, mk: q('.h-mk', e), tag: q('.h-tag', e), no: q('.h-cn1 u', e), name: q('.h-cn1 span', e), kd: q('.h-kd', e), say: q('.h-cd1 span', e), who: q('.h-cl', e), uq: q('.h-cu', e), gear: q('.h-cg', e), need: q('.h-cp', e) }; press(e, () => goStage(mapZ * PER + n, o)); return o; });
  function goStage(i, o) {
    if (stageLock(i)) { poor(o.e, stageLock(i)); return; }
    close(); call('travel', i, false);
  }
  function drawMap() {
    const now = S.beaten > 0 ? stageNow().i : -1, nxt = higher(), mine = power(); put(mapN, ZONES[mapZ].name);
    tabs.forEach((o, z) => { tog(o.e, 'on', z === mapZ); tog(o.e, 'no', z * PER > S.top); put(o.n, `${clamp(S.top - z * PER, 0, PER)}/${PER}`); o.red.hidden = !nxt || nxt.zone !== z || z === mapZ; });
    for (const o of cells) {
      const T = STAGES[mapZ * PER + o.n], lk = !!stageLock(T.i), here = T.i === now, n = ownCount(T.i);
      tog(o.e, 'on', here); tog(o.e, 'no', lk); tog(o.e, 'own', n === SLOT_IDS.length && S.uq[T.i] > 0); tog(o.tag, 'in', here); tog(o.tag, 'lk', lk);
      put(o.tag, here ? (S.auto ? '사냥 중' : '현재') : lk ? '잠김' : T.i < S.top ? '격파' : '');
      putH(o.mk, maskPic(T.boss.fig.mask)); put(o.no, T.no); put(o.name, T.name); put(o.kd, T.K.name); tog(o.kd, 'horde', T.kind === 'horde'); tog(o.kd, 'elite', T.kind === 'elite');
      put(o.say, T.kind === 'norm' ? '' : T.K.say); put(o.who, `보스 ${masterTitle(T.boss)}`); put(o.uq, uniqName(T.i)); o.uq.style.setProperty('--uc', UNIQ[T.i].c); tog(o.uq, 'has', S.uq[T.i] > 0); put(o.gear, `도감 ${n + (S.uq[T.i] ? 1 : 0)}/7`); put(o.need, fmtNum(T.need)); tog(o.need, 'can', mine >= T.need); o.e.setAttribute('aria-label', `${T.no} ${T.name}`);
    }
  }

  // ───────── 창 열고 닫기 ─────────
  const DRAW = { bag: bag.draw, mu: drawMu, book: book.draw, shop: shop.draw, qi: qi.draw, map: drawMap, opt: drawOpt };
  const busy = () => awayOn || winOn || endOn || pickOn;
  const scrim = () => tog(D.scrim, 'on', !!sheet || awayOn || winOn);
  function open(name) {
    if (cur !== 'field' || busy() || !sheets[name] || (name === 'qi' && !qiOpen())) return;
    if (sheet === name) { close(); return; }
    if (sheet) {
      if (subs[sheet] && subs[sheet].red[name]) for (const o of [sheets[sheet], sheets[name]]) { o.style.transition = 'none'; setTimeout(() => { o.style.transition = ''; }, 60); } // 짝인 창끼리는 미끄러지지 않고 바로 바뀌어요
      tog(sheets[sheet], 'on', false);
    }
    sheet = name; st = heroStats(); if (name === 'map') mapZ = stageNow().zone; if (name === 'book') book.aim(); if (name === 'shop') { shop.aim(); S.seen.shop = 1; } DRAW[name]();
    const sc = q('.h-scroll', sheets[name]); sc.scrollTop = 0; tog(sheets[name], 'on', true); scrim(); play('page', { delay: 0.03 });
    if (name === 'map') { const c = q('.h-cell.on', sheets.map), t = tabs[mapZ].e; if (c) sc.scrollTop = Math.max(0, c.offsetTop - sc.offsetTop - 120); rail(t, false); }
    if (name === 'book') { S.seen.book = 1; const c = qa('.bk-row', sheets.book)[stageNow().n]; if (c) sc.scrollTop = Math.max(0, c.offsetTop - sc.offsetTop - 60); }
  }
  function close() { if (!sheet) return; tog(sheets[sheet], 'on', false); sheet = null; scrim(); }
  function closeAway() { if (!awayOn) return; awayOn = false; tog(D.away, 'on', false); scrim(); hold = 0.25; }
  function hideEnd() { if (!endOn) return; endOn = false; tog(D.end, 'on', false); disarm(); }
  function closeAll() { const e = endOn; close(); closeAway(); if (winOn) closeWin(false); if (e) moreWalk(); } // 안드로이드 뒤로 가기도 여기로 와요. 끝 카드를 닫는 것은 '계속하기'와 같아서 endClose도 알려요
  press(D.scrim, () => { if (awayOn) closeAway(); else if (winOn) closeWin(false); else close(); });
  for (const e of qa('.h-x')) press(e, close);
  press(q('.h-ok'), closeAway);
  const CAST = { KeyQ: 0, Digit1: 0, Numpad1: 0, KeyW: 1, Digit2: 1, Numpad2: 1, KeyE: 2, Digit3: 2, Numpad3: 2, KeyR: 3, Space: 3, Digit4: 3, Numpad4: 3 }, OPEN = { KeyB: 'bag', KeyK: 'mu', KeyC: 'book', KeyS: 'shop', KeyN: 'qi', KeyP: 'map', KeyO: 'opt' };
  window.addEventListener('keydown', (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const c = e.code;
    if (pickOn) return; // 캐릭터 고르기의 글쇠는 main.js가 맡아요
    if (c === 'Escape') { if (sheet) close(); else if (awayOn) closeAway(); else if (winOn) closeWin(false); else if (endOn) moreWalk(); return; }
    if (c === 'Enter' && performance.now() > lock) { if (winOn) { e.preventDefault(); closeWin(true); } else if (awayOn) { e.preventDefault(); closeAway(); } return; }
    if (cur !== 'field' || busy() || performance.now() < lock) return; // 제목에서 누른 스페이스가 필살기로 새지 않게
    if (OPEN[c] && (c === 'KeyK' || c === 'KeyO' || !D.acts.hidden)) { play('tap'); open(OPEN[c]); return; }
    if (c === 'KeyA' && !D.acts.hidden) { play('tap'); toggleAuto(); return; }
    if (c === 'KeyF' && !D.acts.hidden) { play('tap'); nextSpeed(); return; }
    if (CAST[c] !== undefined && !sheet && S.way) { e.preventDefault(); cast(CAST[c]); }
  });

  // ───────── 방치 보상 ─────────
  let awayQ = null;
  const li = (icon, name, val, ink = '') => `<li><i class="h-li">${icon}</i><span${ink ? ` style="color:${ink}"` : ''}>${name}</span><b>${val}</b></li>`;
  function away(res) {
    if (!res) return;
    if (cur !== 'field') { awayQ = res; return; } // 들판이 나오면 그때 보여요
    close(); awayQ = null;
    const L = [li(IC.chi, '경험치', `+${fmtNum(res.exp)}`)];
    if (res.to > res.from) L.push(li(IC.up, '레벨 업', `Lv.${res.to}`));
    if (res.kills) L.push(li(IC.gear, '처치', `+${fmtNum(res.kills)}`));
    L.push(li(COIN, '은자', `+${fmtNum(res.coin)}`));
    for (const d of res.gear) L.push(li(trayHTML(pic(d.slot, d.s, S.way, d.u)), tagOf(d, d.name), d.better ? `전투력 +${fmtNum(d.up)}` : '인벤토리', inkOf(d)));
    putH(q('.h-list', D.away), L.join(''));
    res.gear.forEach((d, i) => { const t = qa('.h-tray', D.away)[i]; if (t) t.style.setProperty('--gc', inkOf(d)); });
    put(q('.h-awt', D.away), `${res.name ? `${res.name} | ` : ''}${spanOf(res.hours * 3600)}${res.hours >= 12 ? ' (최대)' : ''}`);
    lv = res.lv0; coin = coinWas = Math.max(0, S.coin - res.coin); drawLv(); drawCoin(); // 창을 닫으면 위쪽 숫자가 여기서부터 올라가요
    awayOn = true; tog(D.away, 'on', true); scrim(); lock = performance.now() + 350; play('page');
  }

  // ───────── 끝 카드 ─────────
  let armId = 0, armed = false;
  const wipeT = q('span', D.wipe);
  function disarm() { clearTimeout(armId); armed = false; put(wipeT, WIPE[0]); tog(D.wipe, 'arm', false); }
  function moreWalk() { hideEnd(); bus.emit('endClose'); }
  press(q('.h-more'), moreWalk);
  press(D.wipe, () => {
    if (armed) { clearTimeout(armId); wipe(); location.reload(); return; }
    armed = true; put(wipeT, WIPE[1]); tog(D.wipe, 'arm', true); armId = setTimeout(disarm, 3500);
  });
  disarm();
  function end(data) {
    const d = { secs: S.secs, masks: S.masks, duels: S.duels, lost: S.lost, ...data }, last = STAGES[STAGES.length - 1].boss;
    close(); closeAway(); disarm();
    putH(q('.h-v', D.end), vert(S.nick)); putH(q('.h-seal', D.end), sealIn(S.nick));
    put(q('.h-from'), `${masterTitle(last)} 격파`);
    putH(q('.h-list', D.end), [['플레이 시간', spanOf(d.secs)], ['처치', fmtNum(d.masks)], ['보스전', `${fmtNum(d.duels)}승 ${fmtNum(d.lost)}패`]].map(([k, v]) => `<li><span>${k}</span><b>${v}</b></li>`).join(''));
    put(q('.h-note'), S.job < JOB_MAX ? `모든 스테이지 완료 | ${S.job + 1}차 전직 Lv.${JOB_LV}` : `모든 스테이지 완료 | ${STAGES[STAGES.length - 1].name}의 적과 장비는 계속 강해짐`);
    endOn = true; D.end.scrollTop = 0; tog(D.end, 'on', true); lock = performance.now() + 900; // 싸우며 톡톡 치던 손가락이 단추를 누르지 않게
    play('page'); play('block', { gain: 0.45, rate: 0.7, delay: 1.42 }); // 도장 찍는 소리
  }

  // ───────── 보스 격파 창 ─────────
  const wn = { h: q('h2', D.win), seal: q('.h-seal', D.win), t: q('.h-awt', D.win), g: q('.h-wgs', D.win), l: q('.h-list', D.win), go: q('.h-wn'), keep: q('.h-wk'), share: q('.h-ws') };
  let winNext = false, winJob = 0, winText = '';
  function win(D0, r, secs) {
    if (!D0 || !r) return; const name = masterTitle(D0), toll = D0.stage === undefined;
    if (!r.first) { // 다시 잡은 보스는 창 없이 왼쪽 알림으로만 알려요. '보스 처치'는 field.js가 벌써 띄웠어요
      for (const g of r.gears) { gear(g); if (g.done) log('도감 완성', g.book, '#f3d48a'); } log('은자 획득', '', '', `+${fmtNum(r.coin)}`); refresh(); setTimeout(() => call('winDone', false), 0); return;
    }
    close(); const next = toll ? STAGES[0] : STAGES[D0.stage + 1], L = [];
    for (const g of r.gears) if (g.done) L.push(li(IC.gear, '도감 완성', g.book));
    if (r.nick) L.push(li(IC.job, '칭호', r.nick));
    if (r.pt) L.push(li(IC.skill, '스킬 포인트', `+${r.pt}`));
    if (r.to > r.from) L.push(li(IC.up, '레벨 업', `Lv.${r.to}`));
    L.push(li(COIN, '은자', `+${fmtNum(r.coin)}`));
    L.push(next ? li(IC.map, `스테이지 ${next.no} 개방`, next.name) : li(IC.map, '모든 스테이지 완료', `${STAGES.length}/${STAGES.length}`));
    winJob = capped() ? S.job + 1 : 0; winNext = !!next && !toll && !winJob; // 전직할 수 있으면 전직부터
    put(wn.h, `${name} 격파`); putH(wn.seal, sealIn(S.nick)); put(wn.t, secs > 0 ? `${Math.round(secs)}초` : ''); putH(wn.l, L.join(''));
    putH(wn.g, r.gears.map((g) => `<i class="h-wg" style="--gc:${inkOf(g)}"><i class="h-cel h-wc">${pic(g.slot, g.s, S.way, g.u)}</i><b>${g.name}</b><em>${g.better ? `전투력 +${fmtNum(g.up)}` : g.coin ? `은자 +${fmtNum(g.coin)}` : '인벤토리'}</em></i>`).join(''));
    qa('.h-wc', D.win).forEach((e, i) => anim(e, [{ transform: 'scale(.3)', opacity: 0, filter: 'brightness(3)' }, { transform: 'scale(1.15)', opacity: 1, filter: 'brightness(1.6)', offset: 0.6 }, { transform: 'none', filter: 'none' }], 460, { delay: 260 + i * 170, fill: 'backwards' })); // 하나씩 튀어나와요
    put(wn.go, winNext ? '다음 스테이지' : winJob ? `${winJob}차 전직` : toll ? '사냥 시작' : next ? '계속 사냥' : '확인'); wn.keep.hidden = !(winNext || winJob);
    winText = `${name} 격파! 칭호 '${S.nick}' 획득`; wn.share.hidden = !(r.nick && !toll && hasPf('share'));
    winOn = true; tog(D.win, 'on', true); scrim(); lock = performance.now() + 700; play('page'); // 싸우며 톡톡 치던 손가락이 단추를 누르지 않게
  }
  function closeWin(next) {
    if (!winOn) return; const job = next && winJob; winOn = false; tog(D.win, 'on', false); scrim(); refresh();
    call('winDone', !!next && winNext); if (job) call('openPick', job);
  }
  press(wn.go, () => closeWin(true)); press(wn.keep, () => closeWin(false)); press(wn.share, () => { pf('share', winText); });

  // ───────── 캐릭터 고르기와 전직 ─────────
  // job이 0이면 처음 고르기, 1부터 5는 전직, re면 환생이에요. 카드 다섯에 갈래마다 될 직업과 스킬 넷이 보이고(잠긴 것은 여는 조건이 붙어요), 전직이면 그 아래에 지금 스킬이 무엇으로 바뀌는지 나란히 보여요
  let pickJob = 0, pickId = 'sword', pickRe = false, sayT = 0; // sayT: 이 시각까지는 잠긴 캐릭터의 조건을 그대로 보여요
  const pk = { box: q('.h-pk'), t: q('.h-pkt'), tabs: qa('.h-pc').map((e) => ({ e, id: e.dataset.id, now: q('em', e), n: q('b', e), sk: qa('.h-pcl', e).map((x) => ({ ic: q('i', x), n: q('s', x) })) })), say: q('.h-say'), sk: qa('.h-pks li').map((e) => ({ e, o: q('.o', e), n: q('.n', e), was: q('s', e), name: q('b', e) })), d: qa('.h-pkd p:not(.k)').map((e) => ({ a: q('s', e), b: q('b', e) })), gain: q('.h-pkr b'), go: q('.h-pg'), late: q('.h-pl') }, pkRail = railOf(q('.h-pkb'));
  function pick(job, id, re = false) {
    const first = !pickOn, moved = first || id !== pickId; pickOn = true; pickJob = job; pickRe = re; pickId = LINES[id] ? id : 'sword'; if (moved) sayT = 0;
    const L = LINES[pickId], up = job > 0; if (first) { close(); lock = performance.now() + 350; }
    tog(D.pick, 'up', up); tog(D.pick, 're', re); pk.box.style.setProperty('--pc', L.color);
    for (const o of pk.tabs) { const lk = !wayOpen(o.id), tag = lk ? wayNeed(o.id) : (up || re) && o.id === S.way ? '현재' : ''; tog(o.e, 'on', o.id === pickId); tog(o.e, 'lk', lk); put(o.now, tag); o.now.hidden = !tag; put(o.n, jobName(o.id, job)); o.sk.forEach((x, i) => { const m = skillOf(i, o.id, job); putH(x.ic, skPic(m)); put(x.n, m.name); }); }
    put(pk.t, up ? `${job}차 전직${job >= JOB_MAX ? ' (마지막)' : ''}` : re ? `환생 ${S.re + 1}회` : '캐릭터 선택'); if (performance.now() > sayT) put(pk.say, L.say[job]); if (re) put(pk.gain, `내공력 +${fmtNum(qiGain())}, 경험치 획득 +${Math.round(RE_EXP * 100)}%`); put(pk.late, re ? '취소' : '나중에');
    if (up) pk.sk.forEach((o, i) => {
      const m = skillOf(i, pickId, job), w = skillOf(i, S.way, S.job); putH(o.n, skPic(m)); put(o.name, m.name); putH(o.o, skPic(w)); put(o.was, w.name);
      if (moved) anim(o.n, [{ transform: 'rotateY(90deg) scale(.8)', filter: 'brightness(2.6)' }, { transform: 'none', filter: 'none' }], 340, { delay: 60 + i * 90, fill: 'backwards' });
    });
    if (up) { const a = heroStats(), b = jobStats(); [[JOB_LV, 1], [a.atk, b.atk], [a.hp, b.hp]].forEach(([x, y], i) => { put(pk.d[i].a, fmtNum(x)); put(pk.d[i].b, fmtNum(y)); }); }
    put(pk.go, `${euro(jobName(pickId, job))} ${up ? '전직' : re ? '환생' : '시작'}`);
    if (moved) { const c = pk.tabs.find((o) => o.id === pickId); if (c) pkRail(c.e, !first); if (c) anim(c.e, [{ transform: 'none' }, { transform: 'translateY(-5px) scale(1.04)', offset: 0.4 }, { transform: 'none' }], 300); }
    tog(D.pick, 'on', true); scrim();
    return view.portrait ? pk.box.offsetHeight / Math.max(1, view.h) : 0; // 창이 아래에서부터 덮는 몫. 인형을 그 위에 세워요
  }
  function closePick() { if (!pickOn) return; pickOn = false; tog(D.pick, 'on', false); dirty = true; }
  for (const o of pk.tabs) press(o.e, () => {
    if (wayOpen(o.id)) { call('choose', o.id); return; }
    anim(o.e, NOPE, 260); sayT = performance.now() + 2600; put(pk.say, `${wayNeed(o.id)} 후 선택 가능${qiOpen() ? '' : ` (${STAGES[RE_TOP - 1].no} 클리어 시 환생 개방)`}`); // 잠긴 캐릭터
  });
  press(pk.go, () => call('confirmPick')); press(pk.late, () => call('cancelPick'));

  // ───────── 제목 ─────────
  const tGo = q('.h-start b'), tWho = q('.h-start em');
  function drawTitle() {
    const old = S.at > 0 && (S.secs > 3 || S.beaten > 0 || S.masks > 0 || S.lv > 1.001); // 저장이 있고 조금이라도 했던 사람
    put(tGo, view.touch ? '터치하여 시작' : '클릭하여 시작'); put(tWho, old ? `${jobName()} Lv.${level()}` : '');
    D.title.classList.remove('go'); void D.title.offsetWidth; D.title.classList.add('go');
  }

  // ───────── 쌓이는 알림, 연속 처치, 알림 한 줄, 구역 이름 ─────────
  const logs = [];
  for (let i = 0; i < 5; i++) { const e = make('p', 'h-ln', '<span></span><b></b><em></em>'); D.logs.appendChild(e); logs.push({ e, t: q('span', e), n: q('b', e), v: q('em', e), on: false, left: 0 }); }
  // 왼쪽에 한 줄: 글 [이름] 덧붙임. 이름은 색을 입혀요. 다섯 줄이 다 차면 가장 오래된 것부터 치워요
  function log(text, name = '', color = '', tail = '') {
    if (!text && !name) return;
    if (cur !== 'field') { if (logQ.length < CAP) logQ.push([text, name, color, tail]); return; }
    let o = logs.find((x) => !x.on); if (!o) { o = logs[0]; for (const x of logs) if (x.left < o.left) o = x; }
    o.on = true; o.left = 3; put(o.t, text || ''); put(o.n, name ? `[${name}]` : ''); if (o.c !== color) { o.c = color; o.n.style.color = color || ''; } put(o.v, tail ? String(tail) : '');
    tog(o.e, 'bye', false); D.logs.appendChild(o.e); tog(o.e, 'on', true); // 새 줄이 맨 아래에 오고 앞의 것은 위로 밀려요
    anim(o.e, [{ transform: 'translateX(-26px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 220);
  }
  function gear(r) { // 얻은 장비. 인벤토리에 들어갔거나 자동 판매로 은자가 됐어요
    if (!r || !GRADE[r.g]) return; const kind = r.u >= 0 ? `${GRADE[r.g].name} 고유 무기` : `${GRADE[r.g].name} 장비`, ink = inkOf(r);
    if (!r.coin) log(`${kind} 획득`, r.name, ink); else log(`${kind} 판매`, r.name, ink, `은자 +${fmtNum(r.coin)}`);
  }
  // 연속 처치. 한 프레임에 여럿 잡아도 화면은 한 번만 고쳐요
  const sr = { p: q('p', D.stk), n: q('b', D.stk), want: 0, step: 0, now: 0, lv: 0, wait: 0 };
  function streak(n, step = 0) { sr.want = Math.max(0, Math.floor(n) || 0); sr.step = clamp(Math.floor(step) || 0, 0, 3); }
  function drawStreak(r) {
    if (sr.wait > 0) sr.wait -= r; if (sr.now === sr.want && sr.lv === sr.step) return; if (sr.wait > 0 && sr.want > 0) return;
    const up = sr.want > sr.now, rise = sr.step > sr.lv; sr.now = sr.want; sr.lv = sr.step; sr.wait = 0.07; tog(D.stk, 'on', sr.now > 1); if (sr.now < 2) return;
    put(sr.n, String(sr.now)); for (let i = 1; i < 4; i++) tog(D.stk, `s${i}`, sr.lv === i);
    if (up) anim(sr.p, [{ transform: `scale(${rise ? 1.7 : 1.22})` }, { transform: 'none' }], rise ? 420 : 150);
  }
  const toasts = []; let toastQ = null, zoneQ = '', zoneT = 0;
  for (let i = 0; i < 2; i++) { const e = make('div', 'h-toast'); D.toasts.appendChild(e); toasts.push({ e, on: false, left: 0, s: '' }); }
  function toast(text, secs = 2.2) {
    if (!text) return;
    if (cur !== 'field') { toastQ = [text, secs]; return; } // 들판이 아니면 마지막 하나만 기억해 뒀다가 보여요
    let o = toasts.find((x) => x.on && x.s === text);
    if (o) { o.left = secs; tog(o.e, 'bye', false); return; }
    o = toasts.find((x) => !x.on) || (toasts[0].left < toasts[1].left ? toasts[0] : toasts[1]);
    o.on = true; o.left = secs; o.s = text; put(o.e, text); tog(o.e, 'bye', false);
    D.toasts.appendChild(o.e); tog(o.e, 'on', true);
    anim(o.e, [{ transform: 'translateY(-8px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 240);
  }
  function zone(name) {
    if (!name) return;
    if (cur !== 'field') { zoneQ = name; return; }
    const t = q('b', D.zone); put(t, name); zoneT = 1.8; tog(D.zone, 'on', true);
    anim(zoneInk, [{ transform: 'scaleX(.04)', opacity: 0.2 }, { transform: 'scaleX(1)', opacity: 0.92, offset: 0.17 }, { transform: 'scaleX(1)', opacity: 0.92, offset: 0.82 }, { transform: 'scaleX(1)', opacity: 0 }], 1800, { easing: 'ease-out' });
    anim(t, [{ transform: 'translateX(-12px)', opacity: 0 }, { transform: 'translateX(-12px)', opacity: 0, offset: 0.07 }, { transform: 'none', opacity: 1, offset: 0.24 }, { transform: 'none', opacity: 1, offset: 0.82 }, { transform: 'translateX(6px)', opacity: 0 }], 1800, { easing: 'ease-out' });
  }
  function fade(list, r, out) { // 시간이 다 된 알림을 내보내요
    for (const o of list) {
      if (!o.on) continue;
      o.left -= r; if (o.left <= 0) tog(o.e, 'bye', true);
      if (o.left <= -out) { o.on = false; tog(o.e, 'on', false); tog(o.e, 'bye', false); }
    }
  }

  // ───────── 이름표와 말풍선 ─────────
  const lim = { top: 8, hudR: 200, hudB: 110, trL: 1e4, trB: 8, bot: 0, botL: 0 }; // 이름표가 비켜 갈 자리. 화면 크기나 글자가 바뀔 때만 다시 재요
  function measure() {
    dirty = false;
    lim.top = D.tl.offsetTop; lim.hudR = D.tl.offsetWidth; lim.hudB = D.tl.offsetTop + D.tl.offsetHeight;
    lim.trL = D.tr.offsetLeft; lim.trB = D.tr.offsetTop + D.tr.offsetHeight; lim.bot = D.bot.offsetTop; lim.botL = D.bot.offsetLeft;
    if (mini && mini.el.offsetHeight) { lim.trL = Math.min(lim.trL, mini.el.offsetLeft); lim.trB = Math.max(lim.trB, mini.el.offsetTop + mini.el.offsetHeight); } // 이름표가 미니맵도 비켜요
    view.top0 = view.portrait ? (bb.on ? D.boss.offsetTop + D.boss.offsetHeight + 16 : D.tr.offsetTop + D.tr.offsetHeight - 14) : 0; view.bot0 = view.portrait ? lim.bot + (D.next.hidden ? D.cmd.offsetTop : D.next.offsetTop) : view.h; // 잠깐 뜨는 알림 줄은 셈하지 않아요. 뜰 때마다 화면이 움직이면 어지러워요
  }
  const plateP = [], bubP = [], _w = V(), _s = { x: 0, y: 0, behind: false };
  let plateList = null, bubN = 0;
  for (let i = 0; i < 6; i++) {
    const e = make('button', 'h-b h-plate', '<span class="h-pi h-lac"><b></b><em></em></span><i class="h-tail"></i>'); e.type = 'button'; D.live.appendChild(e);
    const o = { e, tail: q('.h-tail', e), t: q('b', e), s: q('em', e), title: '', sub: '', ok: false, on: false, d: null, w: 0, h: 0, px: NaN, py: NaN, tx: NaN };
    plateP.push(o); press(e, () => { if (o.d && o.d.tap) o.d.tap(); });
  }
  for (let i = 0; i < 8; i++) {
    const e = make('div', 'h-bub', '<span class="h-bb"></span><i class="h-tail"></i>'); D.live.appendChild(e);
    bubP.push({ e, b: q('.h-bb', e), tail: q('.h-tail', e), obj: null, off: 0, left: 0, on: false, vis: true, dim: 1, w: 0, h: 0, px: NaN, py: NaN, tx: NaN });
  }
  // 화면 자리 (x, y) 위에 올려놓아요. 화면 끝에서는 안쪽으로 밀고, 꼬리는 가리키던 곳을 그대로 가리켜요
  function place(o, x, y, dodge) {
    const half = o.w / 2, lo = half + 7, hi = view.w - half - 7, left = (hi > lo ? clamp(x, lo, hi) : view.w / 2) - half;
    let top = lim.top; if (dodge) top += Math.max(lerp(lim.hudB - lim.top + 4, 0, smooth(lim.hudR - 14, lim.hudR + 46, left)), lerp(0, lim.trB - lim.top + 4, smooth(lim.trL - 46, lim.trL + 14, left + o.w))); // 위쪽 두 귀퉁이의 글자를 부드럽게 비켜요
    let base = Math.max(y, top + o.h); if (dodge && left + o.w > lim.botL && lim.bot > 0) base = Math.max(Math.min(base, lim.bot - 5), lim.top + o.h);
    const px = Math.round(left * 2) / 2, py = Math.round((base - o.h) * 2) / 2, tx = Math.round(clamp(x - left, 14, Math.max(14, o.w - 14)));
    if (px !== o.px || py !== o.py) { o.px = px; o.py = py; o.e.style.transform = `translate3d(${px}px,${py}px,0)`; }
    if (tx !== o.tx) { o.tx = tx; o.tail.style.transform = `translateX(${tx}px)`; }
  }
  const inView = () => !_s.behind && _s.x > -30 && _s.x < view.w + 30 && _s.y > 2 && _s.y < view.h;
  function plates(list) { plateList = list; } // 자리는 update에서 잡아요(카메라가 움직인 뒤라서 떨리지 않아요)
  function layPlates() {
    const n = plateList ? Math.min(plateList.length, plateP.length) : 0;
    for (let i = 0; i < plateP.length; i++) {
      const o = plateP[i], d = i < n ? plateList[i] : null; let vis = false;
      if (d && d.p) { toScreen(d.p, ctx.cam, _s); vis = inView(); }
      if (vis !== o.on) { o.on = vis; o.e.classList.toggle('on', vis); }
      o.d = vis ? d : null; if (!vis) continue;
      if (o.title !== d.title) { o.title = d.title; o.t.textContent = d.title || ''; o.w = 0; }
      if (o.sub !== d.sub) { o.sub = d.sub; o.s.textContent = d.sub || ''; o.w = 0; }
      const ok = !!d.ok; if (o.ok !== ok) { o.ok = ok; o.e.classList.toggle('ok', ok); }
      if (!o.w) { o.w = o.e.offsetWidth; o.h = o.e.offsetHeight; }
      place(o, _s.x, _s.y - 4, true);
    }
  }
  function bubble(obj, text, secs = 1.4) {
    if (!obj || !text || cur !== 'field') return;
    if (!obj.isObject3D && !obj.isVector3) { obj = obj.head || obj.root; if (!obj) return; } // 인형째 넘겨도 머리를 찾아요
    let o = bubP.find((b) => b.on && b.obj === obj) || bubP.find((b) => !b.on);
    if (!o) { o = bubP[0]; for (const b of bubP) if (b.left < o.left) o = b; }
    if (!o.on) bubN++;
    if (obj.isVector3) _w.copy(obj); else obj.getWorldPosition(_w);
    o.on = true; o.obj = obj; o.left = secs; o.off = _w.y < 0.6 ? 1.95 : 0.42; // 발밑을 넘겨받으면 키만큼 올려요
    o.vis = true; o.dim = 1; o.e.style.visibility = ''; o.b.style.opacity = '';
    o.b.textContent = text; o.e.classList.add('on'); o.w = o.e.offsetWidth; o.h = o.e.offsetHeight; o.px = NaN;
    anim(o.b, [{ transform: 'translateY(6px) scale(.7)', opacity: 0 }, { transform: 'translateY(-1px) scale(1.05)', opacity: 1, offset: 0.6 }, { transform: 'none', opacity: 1 }], 240, { easing: 'ease-out' });
  }
  function layBubs(r) {
    if (!bubN) return;
    for (const o of bubP) {
      if (!o.on) continue;
      o.left -= r;
      if (o.left <= 0) { o.on = false; o.obj = null; bubN--; o.e.classList.remove('on'); continue; }
      if (o.obj.isVector3) _w.copy(o.obj); else o.obj.getWorldPosition(_w);
      _w.y += o.off; toScreen(_w, ctx.cam, _s);
      const vis = inView(); if (vis !== o.vis) { o.vis = vis; o.e.style.visibility = vis ? '' : 'hidden'; }
      if (!vis) continue;
      const dim = o.left < 0.18 ? Math.round((o.left / 0.18) * 10) / 10 : 1; if (dim !== o.dim) { o.dim = dim; o.b.style.opacity = dim; }
      place(o, _s.x, _s.y, false);
    }
  }
  // ───────── 보스의 말 ─────────
  // 얼굴, 이름, 말 한마디. 새 말이 오면 바로 바꾸고, 창이 열려 있는 동안에는 숨어요. D가 없으면 치워요
  const vo = { e: q('.h-vo'), f: q('.h-vf'), n: q('.h-vt b'), t: q('.h-vt span'), left: 0, on: false, bad: false };
  function voShow(on) { if (vo.on === on) return; vo.on = on; tog(vo.e, 'on', on); dirty = true; }
  function voBad(x) { vo.bad = true; vo.left = 0; vo.e.hidden = true; report(x, '보스 대사 창'); }
  function voice(m, text, secs = 2.8) {
    if (vo.bad) return;
    try {
      if (!m || !text || cur !== 'field') { vo.left = 0; voShow(false); return; }
      putH(vo.f, maskPic(m.fig && m.fig.mask)); put(vo.n, masterTitle(m)); put(vo.t, text); vo.left = secs; tog(vo.e, 'bye', false); dirty = true; // 줄 수가 달라지면 아래 판의 키도 달라져요
      voShow(!sheet && !busy()); if (vo.on) anim(vo.e, [{ transform: 'translateY(12px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 220);
    } catch (x) { voBad(x); }
  }
  function voStep(r) {
    if (vo.bad || (vo.left <= 0 && !vo.on)) return;
    try { vo.left -= r; tog(vo.e, 'bye', vo.left < 0.2); voShow(vo.left > 0 && !sheet && !busy()); } catch (x) { voBad(x); }
  }
  function clearLive() { // 들판을 떠날 때 글자를 모두 치워요
    voice(null); plateList = null; for (const o of plateP) { o.d = null; if (o.on) { o.on = false; o.e.classList.remove('on'); } }
    bubN = 0; for (const o of bubP) { o.on = false; o.obj = null; o.e.classList.remove('on'); }
    streak(0); drawStreak(1); for (const o of [...logs, ...toasts]) { o.on = false; tog(o.e, 'on', false); tog(o.e, 'bye', false); }
    zoneT = 0; tog(D.zone, 'on', false);
  }

  // ───────── 미니맵과 처치 수판은 minimap.js에 있어요 ─────────
  let mini = null;
  try { mini = makeMini(ctx, D.tr); press(mini.el, () => { if (!D.acts.hidden) open('map'); }); } catch (e) { report(e, '미니맵 만들기'); }

  // ───────── 다시 쓰기와 모드 ─────────
  let nick = null, jobWas = -1, topWas = -1;
  function news() { // 새 직업은 창이 닫힌 뒤에 알려요. 열린 스테이지는 main.js가 알려요
    if (busy()) return;
    if (qiOpen() && !S.seen.re) { S.seen.re = 1; save(); zone('환생 개방'); log('환생 개방', '상점 > 내공', '#9fdcff'); play('gong', { gain: 0.5 }); }
    if (jobWas >= 0 && S.job > jobWas) log(S.job >= JOB_MAX ? '마지막 전직 완료' : `${S.job}차 전직 완료`, jobName(), tint()); jobWas = S.job;
    if (topWas >= 0 && S.top > topWas) { const T = STAGES[S.top]; if (!T) log('모든 스테이지 완료'); } topWas = S.top;
  }
  function refresh() {
    if (cur !== 'field') return;
    st = heroStats();
    if (nick !== S.nick) {
      const first = nick === null; nick = S.nick; put(D.nick, nick); dirty = true; for (const e of qa('.h-hd .h-seal,.h-off .h-seal')) putH(e, sealIn(nick));
      if (!first) anim(D.nick, [{ transform: 'none', color: '#f3d48a' }, { transform: 'scale(1.3)', color: '#fff3c8', offset: 0.35 }, { transform: 'none', color: '#f3d48a' }], 900, { delay: 500 }); // 새 칭호
    }
    const jb = jobName(); if (D.jb._s !== jb) { const was = D.jb._s; put(D.jb, jb); if (was) anim(D.jb, GLOW, 1100, { delay: 300 }); }
    const acts = S.beaten > 0 || ALL; if (D.acts.hidden === acts) { D.acts.hidden = !acts; dirty = true; } // 첫 상대를 이기기 전에는 도전과 스킬만 보여요
    const rB = !S.seen.book && S.own.some((v) => v > 0), qi1 = qiOpen(), rQ = qi1 && ((!S.re && canReborn()) || QI_IDS.some((id) => canLearn(id))), rS = !S.seen.shop && S.coin >= boxCost(); // 붉은 점: 도감을 처음 볼 때, 처음 환생할 수 있을 때와 살 내공이 있을 때, 상점을 처음 볼 때
    D.red.hidden = !(rB || offer() || SLOT_IDS.some(canUpGear)); D.redS.hidden = !(rS || rQ); subs.bag.red.book.hidden = !rB; subs.shop.red.qi.hidden = !rQ; if (subs.shop.bar.hidden === qi1) subs.shop.bar.hidden = !qi1; drawFit(); const n = pool().some((c) => canUp(c)) ? pts() : 0, was = +D.dotM._s || 0; put(D.dotM, n ? String(n) : ''); if (n > was) anim(D.dotM, POP, 360);
    D.redM.hidden = !higher(); // 더 높은 스테이지가 열려 있어요
    drawBrews();
    drawPower();
    tog(D.auto, 'on', S.auto); const abo = S.auto && S.abo && qiLv('auto') > 0; if (D.abo.hidden === abo) D.abo.hidden = !abo; const sp = qiLv('speed') > 0; if (D.spd.hidden === sp) { D.spd.hidden = !sp; dirty = true; } if (sp) { put(D.spn, `×${speed()}`); tog(D.spd, 'on', speed() > 1); } if (D.auto._p !== S.auto) { D.auto._p = S.auto; D.auto.setAttribute('aria-pressed', S.auto); }
    drawMute(); drawJob(); drawNext(); drawSkills(); drawEq(); news();
    if (sheet) DRAW[sheet]();
  }
  function mode(m) {
    const was = cur; cur = m; R.dataset.m = m; tog(R, 'h-low', view.low); drawMute();
    if (m !== 'end') hideEnd();
    if (m === 'title') drawTitle();
    if (m === 'field' || m === 'title') closePick();
    if (m !== 'field') { close(); closeAway(); clearLive(); return; }
    if (was === m) { refresh(); return; }
    lock = performance.now() + 420; hold = 0.55; poll = 0.25; gearT = 0.7; dirty = true; refresh();
    if (toastQ) { const a = toastQ; toastQ = null; toast(a[0], a[1]); }
    if (zoneQ) { const a = zoneQ; zoneQ = ''; zone(a); }
    if (awayQ) away(awayQ);
  }
  window.addEventListener('resize', () => { dirty = true; });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { dirty = true; for (const o of plateP) o.w = 0; }); // 글꼴이 늦게 오면 폭을 다시 재요

  function update(dt) {
    if (cur !== 'field') return;
    const r = Math.min(0.1, time.raw > 0 ? time.raw : dt || 0);
    if ((poll -= r) <= 0) { poll = 0.25; refresh(); }
    if (dirty) measure();
    roll(r); hpBar(r); coolDown(); bossHp(r);
    if (logQ.length && (gearT -= r) <= 0) { gearT = 0.24; log(...logQ.shift()); }
    drawStreak(r); voStep(r); fade(logs, r, 0.3); fade(toasts, r, 0.21);
    if (mini) mini.update(r, !!sheet || awayOn || winOn || endOn);
    if (zoneT > 0 && (zoneT -= r) <= 0) tog(D.zone, 'on', false);
    if (ctx.cam) {
      if ((plateList && plateList.length) || bubN) ctx.cam.updateMatrixWorld(); // 카메라가 방금 옮겨 간 자리로 맞춰요. 안 그러면 한 박자 늦게 따라와요
      layPlates(); layBubs(r);
    }
  }

  mode(ctx.mode || 'title');
  return { mode, refresh, toast, log, streak, gear, zone, bubble, voice, plates, away, end, win, pick, closePick, open, closeAll, get anyOpen() { return !!sheet || awayOn || winOn || endOn; }, get blocking() { return awayOn || winOn || endOn; }, update };
}
