// 무명검객 화면: 들판 위의 글자와 단추, 스킬 단추, 이름표와 말풍선, 장비와 스킬과 지역 이동 창, 캐릭터 고르기와 전직, 제목, 방치 보상, 승리 창, 끝 카드.
// 3D는 건드리지 않아요. ctx.root 안에 DOM만 넣어요. 클래스와 움직임 이름은 h-로 시작하고, on이나 ok 같은 상태 이름은 h- 클래스에 붙여서만 써요.
// refresh()는 바뀐 값만 DOM에 써요. 화면 시간은 느려짐이 없는 진짜 시간(time.raw)으로 흘러요.
// 화면에 뜨는 글은 실제 게임에서 쓰는 짧은 말로만 써요: 단추와 이름표는 낱말, 알림은 '은자가 부족합니다' 꼴. 풀어 쓴 설명은 넣지 않아요.
import { S, save, wipe, bus, view, time, toScreen, report, buzz, clamp, lerp, smooth, damp, rnd, V, fmtNum, level, capped, JOB_LV, JOB_MAX, PER, pf, hasPf, arena } from './core.js';
import { GRADE, inkOf, SLOT_IDS, ownCount, gearName, uniqOf, uniqName, canUpGear, boxCost, offer, hushIt, gainOf, power, ZONES, masterTitle, STAGES, stageNow, stageLock, heroStats, jobStats, towerK, starOf, starNext, mateSum, giltOf, evenOf, favOf } from './data.js';
import { bossOf, plainTitle, needOf, deepOpen, deepNext, deepTurn, firstWin } from './data.js';
import { DEPTH } from './depth.js';
import { LINES, LINE_IDS, roleOf, jobName, skillOf, rankOf, nextOf, valOf, line, tint } from './mu.js';
import { COIN, MIND } from './signs.js';
import { make, put, putH, tog, setX, anim, stop, POP, NOPE, GLOW, tagOf, svg, IC, cut, ring, GOLD, headHTML, trayHTML, railOf } from './ui_kit.js';
import { pic, maskPic, skPic, heroPic } from './pics.js';
import { GEAR_CSS, GEAR_HTML, makeGearUi, giltText } from './gear_ui.js';
import { BOOK_CSS, BOOK_HTML, makeBookUi } from './book_ui.js';
import { SHOP_CSS, SHOP_HTML, makeShopUi } from './shop_ui.js';
import { QI_CSS, QI_HTML, makeQiUi } from './qi_ui.js';
import { QUEST_CSS, QUEST_HTML, makeQuestUi } from './quest_ui.js';
import { REST_CSS, REST_HTML, makeRestUi } from './rest_ui.js';
import { STAR_CSS, STAR_HTML, STAR_ROW, STARS, STAR_PIC, starsOf, countOf, makeStarUi } from './star_ui.js';
import { MATE_CSS, MATE_HTML, makeMateUi } from './mate_ui.js';
import { BREW, BREW_IDS, brewLeft, qiOpen, qiGain, canReborn, canLearn, QI_IDS, qiLv, speed, restH, RE_EXP, RE_TOP, wayOpen, wayNeed, jingNow, jingNext, jingK, canBreak, breakJing } from './grow.js';
import { UNIQ } from './uniq.js';
import { RELIC_CSS, RELIC_HTML, makeRelicUi } from './relic_ui.js';
import { SOUL_CSS, SOUL_HTML, makeSoulUi } from './soul_ui.js';
import { gemLog, gemText } from './soul.js';
import { LOUD, painter, speak, card, logSkip, folds, keeps } from './voice.js'; // 알림의 차례
import { firstLife } from './first.js';
import { CLIMB_CSS, makeClimbUi } from './climb_ui.js';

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
const GAME = '무협 키우기 RPG'; // 게임 이름. index.html에 적힌 이름과 같게 맞춰요(스토어판은 build.mjs가 이 줄을 바꿔요). 화면에 보이는 금빛 이름은 img/title_1.webp와 title_2.webp예요. 이름이 바뀌면 python/mumyeong에서 node art/logo.mjs 로 다시 뽑아요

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
.h-stn h2,.h-stn .h-mn b,.h-stn .h-mj b{color:var(--g2)}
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
.h-tl,.h-bot,.h-live,.h-sh{opacity:0;visibility:hidden;transition:opacity .22s,transform .22s,visibility 0s .22s}
.h-tl{transform:translate3d(-24px,0,0)}.h-bot{transform:translate3d(0,26px,0)}
.h-root[data-m=field]>:is(.h-tl,.h-bot,.h-live,.h-sh){opacity:1;visibility:visible;transform:none;transition:opacity .4s .08s,transform .55s .08s cubic-bezier(.2,.8,.2,1),visibility 0s}
.h-sh{position:absolute;left:0;right:0}
.h-sh1{top:0;height:calc(var(--st) + 130px);background:linear-gradient(180deg,rgba(14,10,7,.42),rgba(14,10,7,0))}
.h-sh2{bottom:0;height:calc(var(--sb) + 250px);background:linear-gradient(0deg,rgba(14,10,7,.58),rgba(14,10,7,0))}

/* 위 왼쪽: 칭호와 전투력. 화면 왼쪽 끝에 꽂힌 나무패 */
.h-tl{position:absolute;z-index:3;left:0;top:calc(var(--st) + 8px);padding:7px 22px 9px calc(var(--sl) + 14px);contain:layout style}
.h-tl::before,.h-tl::after{left:-20px}
.h-tl::before{clip-path:${cut(9)}}
.h-tl::after{clip-path:${ring(9, 3, 4)}}
.h-nick{display:inline-block;font:700 15px/1.3 var(--fh);color:var(--g2);white-space:nowrap;transform-origin:0 50%}
.h-nk{white-space:nowrap}
.h-nk b{display:inline-block;margin-right:5px;font-size:15px;line-height:1.3;transform-origin:0 50%}
.h-pw{display:flex;align-items:baseline;gap:5px;font-size:13.5px;color:var(--dim)}
.h-pu{position:absolute;left:100%;top:50px;margin-left:8px;opacity:0;font:700 17px/1.3 var(--fh);color:#8ff08a;text-decoration:none;text-shadow:0 1px 3px #000,0 0 3px #000;white-space:nowrap;pointer-events:none;font-variant-numeric:tabular-nums} /* 전투력이 오르면 이름판 옆에 잠깐 떠요 */
.h-pw b{display:inline-block;font-size:16.5px;color:var(--g2);font-variant-numeric:tabular-nums}

/* 마신 영약과 남은 시간. 임무 줄 바로 아래에 줄지어요 */
.h-brs{position:absolute;z-index:3;left:calc(var(--sl) + 8px);top:calc(var(--st) + 148px);max-width:calc(100% - var(--sl) - var(--sr) - 190px);display:flex;flex-wrap:wrap;gap:3px 4px}
.h-root:not([data-m=field]) .h-brs{display:none}
.h-br{display:flex;align-items:center;gap:4px;height:21px;padding:0 8px 0 3px;background:rgba(14,10,7,.68);box-shadow:inset 0 0 0 1px var(--bc)}
.h-br i{width:15px;height:15px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff 0 10%,var(--bc) 48%,#2a120a 110%)}
.h-br b{font:700 12.5px/1 var(--fb);color:#fff;font-variant-numeric:tabular-nums}

/* 첫 화면 왼쪽 위의 소리 단추. 들판에서는 오른쪽 위를 비워 둬요(맨 위 54px는 토스 단추 자리). 소리와 진동은 이동 창의 옵션 탭에 있어요 */
.h-tr{position:absolute;z-index:16;left:calc(var(--sl) + 10px);top:calc(var(--st) + 10px);contain:layout style}
.h-root:not([data-m=title])>.h-tr{display:none}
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
.h-go small{display:block;margin-top:2px;font:600 11.5px/1 var(--fb);font-variant-numeric:tabular-nums}
/* 악몽과 지옥: 보스 줄의 낱말(누르면 단계가 바뀌어요), 이긴 단계를 보여 주는 세 등불, 장비 그림 귀퉁이의 표시 */
.h-dpw{position:relative;flex:none;display:grid;place-items:center;align-content:center;gap:6px;min-width:46px;height:40px;margin-left:-3px;padding:0 5px;color:var(--di);background:linear-gradient(180deg,rgba(0,0,0,.18),rgba(0,0,0,.46));box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--di) 55%,transparent);cursor:pointer}
.h-dpw::after{content:"";position:absolute;inset:-6px -4px}
.h-dpw u{text-decoration:none;font:700 15.5px/1 var(--fh);white-space:nowrap;text-shadow:0 0 9px color-mix(in srgb,var(--di) 70%,transparent),0 1px 2px #000}
.h-dpw u:empty{display:none}
.h-dl{display:flex;justify-content:center;gap:5px;text-decoration:none}
.h-dl i{--lc:#f3d48a;display:block;width:7px;height:7px;transform:rotate(45deg);background:rgba(255,246,224,.1);box-shadow:inset 0 0 0 1px rgba(255,246,224,.36)}
.h-dl i:nth-child(2){--lc:#b56bff}.h-dl i:nth-child(3){--lc:#ff4a30}
.h-dl i.on{background:var(--lc);box-shadow:0 0 6px var(--lc),0 0 0 1px rgba(0,0,0,.7)}
.h-dl i.can{background:var(--lc);box-shadow:0 0 6px var(--lc);animation:h-dlb 1.7s ease-in-out infinite}
@keyframes h-dlb{0%,100%{opacity:.25}50%{opacity:1}}
.h-dm{position:absolute;left:-2px;right:-2px;bottom:-3px;z-index:1;height:15px;align-items:center;background:rgba(14,10,7,.88)}
.h-dm.up{bottom:auto;top:-4px}
.h-dp{position:absolute;z-index:3;left:0;top:0;width:17px;height:17px;text-decoration:none;clip-path:polygon(0 0,100% 0,0 100%);background:linear-gradient(135deg,#d9aaff,#7a1fe0);pointer-events:none}
.h-dp~s{left:16px}
.h-dp.d2{background:linear-gradient(135deg,#ffae8a,#d61c0a)}
/* 무한의 탑 안: 같은 줄에 층과 남은 적, 나가기 */
.h-next.tw .h-rt b{color:#e6dcff}
.h-next.tw .h-mk{opacity:1;padding:3px 4px;color:#c9b3ff}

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
.h-lk{position:absolute;inset:-4px;padding:5px;z-index:2;pointer-events:none;visibility:hidden;background:conic-gradient(#fff3b4 calc(var(--l,0)*360deg),rgba(255,214,90,.16) 0);-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);mask-composite:exclude} /* 지금 누르면 연계가 이어지는 단추. 남은 시간만큼 빛나는 테가 줄어요 */
.h-sc.lnk{box-shadow:0 0 0 1px #120c07,0 0 14px #ffc13a,inset 0 0 12px rgba(255,211,90,.65);filter:brightness(1.18)}
.h-sc.lnk .h-lk{visibility:visible}
.h-sc kbd{display:none;position:absolute;left:3px;top:2px;font:11px/1 var(--fb);color:#fff;opacity:.6}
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
.h-stk{position:absolute;z-index:3;right:calc(var(--sr) + 11px);top:calc(var(--st) + 62px);display:none;text-align:right;white-space:nowrap;pointer-events:none;--fc:#fff}
.h-stk.on,.h-stk.wv{display:block}
.h-root:not([data-m=field]) .h-stk{display:none}
.h-stk:not(.on) p,.h-stk:not(.on)>span{display:none}
.h-root.boss .h-stk{top:calc(var(--st) + 72px)}
.h-stk p{display:flex;align-items:center;justify-content:flex-end;gap:2px;transform-origin:100% 50%}
.h-stk b{font-size:32px;line-height:1.05;color:#fff;text-shadow:0 0 9px var(--fc),0 2px 3px #000,0 0 2px #000;font-variant-numeric:tabular-nums}
.h-stk span{display:block;font:700 14px/1.2 var(--fh);color:var(--g2);text-shadow:0 1px 3px #000,0 0 2px #000}
.h-stk.best span{color:#ffd24a;text-shadow:0 0 8px #ff9a2a,0 1px 3px #000}
.h-wv{display:none;transform-origin:100% 50%;font:700 14px/1.3 var(--fh);color:#bfe6ff;text-shadow:0 1px 3px #000,0 0 2px #000}
.h-stk.wv .h-wv{display:block}
/* 화면 밖에 솟은 비석 쪽을 가리키는 화살표 */
.h-edge{position:absolute;left:-21px;top:-21px;width:42px;height:42px;display:none;filter:drop-shadow(0 0 1px #053a2a) drop-shadow(0 0 6px #37e6ae) drop-shadow(0 1px 2px #000)}
.h-edge.on{display:block}
.h-edge::before{content:'';position:absolute;inset:0;background:#c9fff0;clip-path:polygon(50% 2%,90% 84%,50% 62%,10% 84%);animation:h-edge .6s ease-in-out infinite alternate}
/* 황금 도적 쪽을 가리키는 화살표. 둘레의 가는 고리가 남은 시간이에요 */
.h-thf{position:absolute;left:-26px;top:-26px;width:52px;height:52px;display:none;filter:drop-shadow(0 0 1px #3a2000) drop-shadow(0 0 7px #ffae2a) drop-shadow(0 1px 2px #000)}
.h-thf.on{display:block}
.h-thf::before{content:'';position:absolute;inset:0;border-radius:50%;background:conic-gradient(#ffe08a calc(var(--k,1)*360deg),rgba(44,26,4,.62) 0);-webkit-mask:radial-gradient(closest-side,transparent calc(100% - 4px),#000 calc(100% - 3px));mask:radial-gradient(closest-side,transparent calc(100% - 4px),#000 calc(100% - 3px))}
.h-thf b{position:absolute;inset:9px;background:linear-gradient(180deg,#fff3c4,#ffc22e);clip-path:polygon(50% 0,92% 88%,50% 66%,8% 88%)}
/* 황금 시간: 가장자리의 따뜻한 빛과 맨 위의 금빛 줄 */
.h-gld{position:absolute;inset:0;pointer-events:none;opacity:0;transition:opacity .6s;background:radial-gradient(ellipse 78% 62% at 50% 48%,rgba(255,200,90,.04) 30%,rgba(255,178,52,.2) 78%,rgba(255,158,28,.4) 112%)}
.h-gld.on{opacity:1}
.h-gbar{position:absolute;z-index:6;left:0;right:0;top:var(--st);height:5px;display:none;pointer-events:none;background:rgba(34,20,4,.72)}
.h-gbar.on{display:block}
.h-root:not([data-m=field]) .h-gbar{display:none}
.h-gbar i{display:block;height:100%;transform-origin:0 50%;background:linear-gradient(180deg,#fff6cf,#ffcb42 45%,#dc9416);box-shadow:0 0 9px #ffb52e}
@keyframes h-edge{from{transform:translateY(4px)}to{transform:translateY(-3px)}}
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
.h-plate.gd .h-pi{min-height:0;padding:4px 12px 5px}
.h-plate.gd .h-pi em{display:none}
.h-plate.gd .h-pi b{color:#ffd95e;text-shadow:0 0 8px rgba(255,170,30,.7),0 1px 2px #000}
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
/* 이동 창 맨 위의 무한의 탑 한 줄 */
.h-twr{flex:none;display:flex;align-items:center;gap:9px;width:100%;min-height:56px;margin-top:8px;padding:5px 8px 5px 9px;border:2px solid #6a5a9c;background:linear-gradient(180deg,rgba(46,36,76,.8),rgba(20,14,34,.92));box-shadow:0 0 0 1px #120c07,inset 0 2px 6px rgba(0,0,0,.5);text-align:left;color:#f4efe2}
.h-twr .h-mk{width:32px;height:34px;padding:2px 3px;color:#c9b3ff}
.h-twr .h-rt b{color:#e6dcff}
.h-twr .h-rt em{color:rgba(244,239,226,.76);font-variant-numeric:tabular-nums}
.h-twr .h-go{background:${GOLD};color:#2a1c0d}
.h-twr.in{border-color:#ffe08a}
.h-twr.in .h-go{background:rgba(241,230,205,.14);color:var(--dim)}
.h-cells{display:grid;gap:5px;padding-top:2px}
.h-cell{display:flex;align-items:center;gap:9px;width:100%;min-height:70px;padding:5px 9px 5px 6px;border:2px solid #7d5b26;background:linear-gradient(180deg,rgba(20,15,10,.5),rgba(20,15,10,.78));box-shadow:0 0 0 1px #120c07,inset 0 2px 6px rgba(0,0,0,.5);text-align:left;color:#f4efe2}
.h-c0{flex:none;width:44px;height:48px;display:grid;place-items:center;--gc:#7d5b26}
.h-c0 .h-mk{width:34px;height:35px}
.h-c1{flex:1 1 0;min-width:0}
.h-c1>*{display:block;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.h-cn1{font-size:16.5px;line-height:1.35;color:var(--g2)}
.h-cn1 u{margin-right:5px;text-decoration:none;color:#fff;font-variant-numeric:tabular-nums}
.h-fv{flex:none;align-self:center;width:21px;height:21px;margin:-2px 0 -2px 6px;text-decoration:none}
.h-fv:empty{display:none}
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
.h-mus .h-mi{clip-path:none;border:2px solid #a57a34;box-shadow:0 0 0 1px #120c07,inset 0 3px 7px rgba(0,0,0,.6);color:var(--pc,#f3d48a)}

/* 캐릭터 고르기와 전직. 뒤에 3D 인형들이 서 있어서 창 바깥은 비워 둬요. 카드는 옆으로 밀어 봐요 */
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
.h-pc.lk{order:1} /* 잠긴 캐릭터는 뒤로 보내요 */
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
/* 아래쪽 카드는 한 번에 하나만. 첫 생의 첫 보스를 이길 만하면 그 줄이 빛나요 */
.h-bot>.h-row.out{display:none!important}.h-bot>.h-fit.in:not([hidden]){display:flex!important}
.h-next.lit{animation:h-ripe 1.3s ease-in-out infinite}.h-next.lit::after{background:linear-gradient(180deg,#fff6cf,#ffc640)}
/* 좁고 낮은 화면: 큰 글이 뜬 동안 그 밑의 임무 줄과 이름표는 숨고, 알림 줄은 위로 비켜요 */
.h-root.h-ban .h-qst,.h-plate.un{visibility:hidden}.h-root.h-ban:not(.boss) .h-toasts{top:calc(var(--st) + 46px)}
@keyframes h-ripe{0%,100%{filter:none}50%{filter:brightness(1.45)}}
@media (orientation:portrait) and (max-height:700px){.h-root .h-bot{gap:3px}.h-root .h-bot>.h-row{min-height:43px}.h-root .h-next.low{padding-bottom:6px}}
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
/* 세로 화면의 보스전: 이름판 자리에 보스 체력을 올려서, 싸우는 자리를 넓게 써요 */
@media (orientation:portrait) and (max-width:900px){.h-root.boss[data-m=field]>.h-tl{opacity:0;visibility:hidden;transform:translate3d(-24px,0,0);transition:opacity .2s,transform .2s,visibility 0s .2s}.h-root .h-boss{top:calc(var(--st) + 8px);left:calc(var(--sl) + 8px);right:calc(var(--sr) + 104px);max-width:none;margin:0;padding:6px 13px 10px}.h-root.boss .h-boss b{min-width:0;overflow:hidden;text-overflow:ellipsis;font-size:16px}}
@media (max-width:380px){.h-tl{padding-right:17px}.h-cmd{--sw:50px;--gw:42px;--fw:40px;gap:7px 7px;padding:9px 8px 8px}.h-jb{font-size:12.5px}.h-lvn{font-size:14.5px}.h-acts{gap:3px}.h-ab b{font-size:13px}.h-cell{gap:7px;padding-right:7px}.h-sheet.h-stn{padding-left:13px;padding-right:13px}.h-pcl i{width:27px}.h-pcl s{font-size:12.5px}}
@media (max-height:480px){.h-boss b{min-width:0;overflow:hidden;text-overflow:ellipsis}.h-lead{display:none}.h-cmd{--ch:38px;gap:5px 8px;padding:8px}.h-fc{height:40px}.h-ab{height:41px;gap:0}.h-ic{width:19px;height:19px}.h-ab b{font-size:12.5px}.h-root .h-stk,.h-root.boss .h-stk{left:calc(var(--sl) + 14px);right:auto;top:calc(var(--st) + 174px);text-align:left}.h-stk p{justify-content:flex-start;transform-origin:0 50%}.h-row{min-height:46px}.h-bot{gap:4px}.h-start{bottom:calc(var(--sb) + 6vh)}.h-pk{max-height:calc(100% - 12px);overflow-y:auto;touch-action:pan-y;padding:8px 14px 9px}.h-pkb{padding:5px 0 3px}.h-pcl{height:20px}.h-pick .h-big{height:44px}.h-db{margin-top:6px}.h-pc>b{font-size:20px}.h-pick.up .h-pkt{font-size:17px}.h-pick.up .h-say{display:none}.h-pks{padding:5px 0 4px}.h-pks .h-mi{height:22px;padding:2px 4px}.h-pks .n{height:33px;padding:4px}.h-pks .h-ar{margin:1px 0 2px}.h-pkd{padding-top:4px;font-size:12.5px;line-height:1.4}.h-pkd b{font-size:14px}
.h-away{width:min(420px,calc(100% - 32px));max-height:calc(100% - 16px - var(--st) - var(--sb));padding:12px 22px}.h-away .h-seal{top:12px}.h-away .h-list{margin:6px 0 8px}.h-away .h-list li{min-height:30px;padding:2px 0}.h-away .h-big{height:42px}.h-wgs{margin-top:5px}.h-wc{width:50px;height:50px;margin-bottom:3px}
.h-sheet{padding-top:8px}.h-hd{min-height:44px}.h-x{height:44px;padding:11px 13px}.h-pwr{padding-bottom:4px}.h-pwr b{font-size:21px}.h-bag .h-bd{margin-bottom:6px;padding:9px}.h-bag .h-six{grid-template-columns:repeat(6,1fr);gap:5px}.h-bag .h-sl{height:56px}.h-bag .h-all{height:40px;margin-bottom:6px}.h-mr{padding:5px 0}.h-ft{padding-top:7px}.h-ft .h-big{height:42px}} /* 누운 폰: 장비 여섯 칸을 한 줄로 놓아 강화 단추까지 한눈에 보여요 */
@media (orientation:landscape) and (max-height:380px){.h-cmd{--ch:34px}.h-fc{height:36px}.h-row{min-height:0;padding-top:2px;padding-bottom:2px}} /* 작은 폰을 눕혔을 때: 전직 줄이 은자 줄 아래에서 시작하게 조금씩 줄여요 */
@media (max-height:700px){.h-vo.on~.h-fit{display:none}} /* 낮은 화면: 보스가 말하는 동안은 장비 알림 자리를 말 상자가 써요 */
@media (orientation:portrait) and (min-height:781px){.h-scrim.on~.h-toasts{top:calc(var(--st) + 66px)}} /* 창이 열리면 알림이 창의 머리를 가리지 않게 올려요 */
@media (hover:hover) and (pointer:fine){.h-ab kbd,.h-sc kbd{display:block}.h-b:hover:not(.h-plate):not(.no){filter:brightness(1.1)}}
@media (prefers-reduced-motion:reduce){.h-root *,.h-root *::after{animation-duration:.01s!important;animation-delay:0s!important;animation-iteration-count:1!important}}
.h-root:not([data-m=field]) .h-boss{display:none}
.h-low .h-go::after,.h-low .h-start b,.h-low .h-job::before,.h-low .h-stk i,.h-low .h-sc::after{animation:none!important}
/* 알림 카드 둘: 더 좋은 장비(닫기, 장착)와 전직하기. 글은 두 줄까지 접혀요 */
.h-fit .h-rt b{white-space:normal;line-height:1.2;max-height:2.4em}
.h-card .h-go,.h-card .h-no{height:44px;min-width:56px;padding:0 12px;font:700 16px/1 var(--fh)}
.h-no{flex:none;color:rgba(241,230,205,.86)}
.h-no::before{content:"";position:absolute;inset:0;z-index:-1;clip-path:${cut(6)};background:rgba(241,230,205,.17)}
.h-no{isolation:isolate}
.h-card{pointer-events:auto}
.h-job.h-card .h-go{height:48px;padding:0 16px;font-size:18px}
.h-lead{font-size:10.5px;letter-spacing:-.05em;color:var(--dim)}
/* 진화한 스킬. 진은 금테와 금빛 이름 */
.h-sc.gr8{border-color:#ffd976;box-shadow:0 0 0 1px #120c07,0 0 9px rgba(255,206,92,.75),inset 0 0 10px rgba(255,206,92,.45)}
.h-mr.gr8 .h-mi{border-color:#ffd976;box-shadow:0 0 0 1px #120c07,0 0 11px rgba(255,206,92,.7),inset 0 0 9px rgba(255,206,92,.35)}
.h-mr.gr8 .h-mn b{color:#ffe08a;text-shadow:0 0 9px rgba(255,196,84,.55)}
/* 극은 푸른빛, 신은 붉은 금빛 */
.h-sc.gr9{border-color:#a8f0ff;box-shadow:0 0 0 1px #0c141c,0 0 12px rgba(110,220,255,.85),inset 0 0 11px rgba(120,226,255,.5)}
.h-mr.gr9 .h-mi{border-color:#a8f0ff;box-shadow:0 0 0 1px #0c141c,0 0 14px rgba(110,220,255,.8),inset 0 0 10px rgba(120,226,255,.4)}
.h-mr.gr9 .h-mn b{color:#b8f4ff;text-shadow:0 0 10px rgba(96,214,255,.7)}
.h-sc.gr10{border-color:#fff0c0;box-shadow:0 0 0 1px #2a0d08,0 0 16px rgba(255,120,60,.95),inset 0 0 13px rgba(255,176,84,.7)}
.h-mr.gr10 .h-mi{border-color:#fff0c0;box-shadow:0 0 0 1px #2a0d08,0 0 18px rgba(255,120,60,.95),inset 0 0 12px rgba(255,176,84,.6)}
.h-mr.gr10 .h-mn b{color:#ffd9a0;text-shadow:0 0 12px rgba(255,110,50,.9)}
.h-mx{font-size:13.5px;line-height:1.4;color:rgba(244,239,226,.55)}
.h-mx b{margin-right:5px;font:700 13px/1.4 var(--fb);color:#ffd976}
.h-mx:empty{display:none}
.h-mus .h-gt{flex:1;min-width:0}
.h-sub{flex:none;display:flex;gap:5px;padding:0 0 9px}
.h-st{position:relative;flex:1 1 0;height:42px;border:2px solid #7d5b26;background:linear-gradient(180deg,#4b4132,#231c14);box-shadow:0 0 0 1px #120c07,inset 0 2px 5px rgba(0,0,0,.5);color:rgba(244,239,226,.8)}
.h-st b{font-size:16px;line-height:1.2}
.h-st.on{border-color:#ffe08a;background:linear-gradient(180deg,#f4d996,#d9aa52 52%,#bf8a36);color:#2a1c0d;box-shadow:0 0 0 1px #120c07,0 0 9px rgba(255,205,100,.45)}
.h-sr{display:flex;align-items:center;gap:12px;padding:9px 2px;border-top:1px solid rgba(214,170,92,.28)}
.h-sr>b{flex:1;font-size:17px;color:var(--g2)}
.h-set .h-sr .h-big{flex:none;width:184px;height:46px;font-size:16px}
.h-set .h-sr .no{opacity:.6}
.h-set .h-scroll{min-height:min(447px,58vh)} /* 이동 탭과 키를 맞춰서, 오갈 때 탭이 제자리에 있어요 */
@media (max-height:480px){.h-st{height:34px}.h-set .h-scroll{min-height:0}}
.h-abo{position:absolute;right:-2px;top:-8px;padding:0 5px;height:19px;border-radius:3px;background:var(--seal);color:#fff2da;font:700 12px/19px var(--fb)}
.h-ab .h-spn{display:block;height:22px;font:700 17px/22px var(--fb);color:#fff}
.h-spd.on .h-spn{color:#ffe08a}
@media (max-height:480px){.h-ab .h-spn{height:19px;font-size:15px;line-height:19px}}
${BOOK_CSS}
${SHOP_CSS}
${QI_CSS}
${QUEST_CSS}${REST_CSS}${STAR_CSS}${MATE_CSS}
${RELIC_CSS}
${SOUL_CSS}
${CLIMB_CSS}
/* 경지: 스킬 창 맨 위의 한 칸. 심득을 모아 돌파해요 */
.h-jg{--jc:#b9b2a4;flex:none;display:flex;align-items:center;gap:10px;margin:0 0 9px;padding:7px 8px 9px 11px;border:2px solid color-mix(in srgb,var(--jc) 72%,#3a2a14);background:linear-gradient(180deg,color-mix(in srgb,var(--jc) 24%,#17110c),#120d09);box-shadow:0 0 0 1px #120c07,inset 0 2px 6px rgba(0,0,0,.5)}
.h-jgt{flex:1;min-width:0}
.h-jgt p{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.h-jgn{font-size:12.5px;color:rgba(244,239,226,.6)}
.h-stn .h-jgn b{margin-right:8px;font-size:21px;line-height:1.3;color:var(--jc);text-shadow:0 0 12px color-mix(in srgb,var(--jc) 60%,transparent)}
.h-jge{font-size:13.5px;line-height:1.45;color:rgba(244,239,226,.82);font-variant-numeric:tabular-nums}
.h-jge b{font:700 14px/1.45 var(--fb);color:#c9e6a8}
.h-jgb{display:block;position:relative;height:16px;margin-top:4px;overflow:hidden;background:#0d0906;box-shadow:0 0 0 1px #2f6f8c,inset 0 1px 3px #000}
.h-jgb i{position:absolute;inset:0;transform-origin:0 50%;background:linear-gradient(180deg,#9be6fb,#3a9fc4 50%,#1c5f86)}
.h-jgb span{position:absolute;inset:0;display:grid;place-items:center;font:700 11.5px/1 var(--fb);color:#fff;text-shadow:0 1px 2px #000,0 0 2px #000;font-variant-numeric:tabular-nums}
.h-mus .h-jgo{flex:none;width:86px;height:58px;display:grid;place-content:center;gap:3px;color:rgba(244,239,226,.62)}
.h-jgo b{font-size:18px;line-height:1.15}
.h-jgo small{font:700 12.5px/1.1 var(--fb)}
.h-mus .h-jgo.h-gold{color:#2a1c0d}
@media (max-width:380px){.h-jg{gap:7px;padding-left:9px}.h-jge{font-size:12.5px}.h-mus .h-jgo{width:74px}}`;

// ───────── 뼈대 ─────────
const rowHTML = (c, go, mk = '') => `<button class="h-b h-row ${c} h-lac" type="button" hidden><i class="h-mk">${mk}</i><span class="h-rt"><b></b><em></em></span><i class="h-go">${go}</i></button>`;
const FOUR = [0, 1, 2, 3], KEYS = ['Q', 'W', 'E', 'R'];
const skillBtn = (i) => `<div class="h-sw" data-i="${i}"><button class="h-b h-cel h-sc${i === 3 ? ' ult' : ''}" type="button">${KEYS[i] ? `<kbd>${KEYS[i]}</kbd>` : ''}<i class="h-mi"></i><i class="h-pie"></i><em class="h-sec"></em><i class="h-lk"></i></button></div>`;
const FLAME = svg('<path d="M12.600 1.800Q19.600 7.600 19.600 14.200A7.600 7.600 0 0 1 4.400 14.200Q4.400 10 8.600 6.400Q8.500 10.400 10.900 11.600Q13.800 7.400 12.600 1.800Z" fill="currentColor"/><path d="M12.200 12.200Q15.600 14.600 14.800 17.400A3.200 3.200 0 0 1 8.900 17.200Q8.700 14.800 12.200 12.200Z" fill="#fff6d0"/>');
const HTML = `
<div class="h-sh h-sh1"></div><div class="h-sh h-sh2"></div>
<div class="h-live"></div>
<div class="h-tl h-lac"><p class="h-nk"><b></b><span class="h-nick"></span></p><span class="h-pw">전투력<b></b></span><u class="h-pu"></u><span class="h-cn" aria-label="은자"><i>${COIN}</i><b></b></span></div>
${QUEST_HTML}${REST_HTML}${STAR_HTML}
${RELIC_HTML}
${SOUL_HTML}
<div class="h-brs">${BREW_IDS.map((id) => `<span class="h-br" style="--bc:${BREW[id].color}" hidden><i></i><b></b></span>`).join('')}<span class="h-br h-bst" hidden><i></i><b></b></span></div>
<div class="h-stk"><em class="h-wv"></em><p><i>${FLAME}</i><b></b></p><span>연속 처치</span></div>
<div class="h-tr"><button class="h-b h-mute h-lac" type="button">${IC.snd}</button></div>
<div class="h-boss h-lac" role="img" aria-label="보스 체력"><p><b></b><span></span></p><div class="h-bh"><i class="g"></i><i class="f"></i></div><div class="h-bk" hidden><i></i></div></div>
<div class="h-bot"><div class="h-logs"></div><div class="h-vo h-stn"><i class="h-cel h-vf"></i><span class="h-vt"><b></b><span></span></span></div><div class="h-row h-fit h-card h-lac" hidden><div class="h-fgi" hidden></div><i class="h-mk"></i><span class="h-rt"><b></b><em></em></span><button class="h-b h-no" type="button">닫기</button><button class="h-b h-go" type="button">장착</button></div><div class="h-row h-job h-card h-lac" hidden><i class="h-mk">${IC.job}</i><span class="h-rt"><b></b><em></em></span><button class="h-b h-go" type="button">전직하기</button></div>${rowHTML('h-next', '도전')}
<div class="h-cmd h-stn"><button class="h-b h-me" type="button" aria-label="스킬"><i class="h-cel h-fc"></i><span class="h-lv"><b class="h-jb"></b><b class="h-lvn"></b><em class="h-lead"></em></span><span class="h-hp"><i class="h-hpg"></i><i class="h-hpf"></i><span></span></span><span class="h-yr"><i></i><span class="h-goal"></span></span></button>
<div class="h-sks">${FOUR.map(skillBtn).join('')}</div>
<div class="h-eqs">${SLOT_IDS.map((k) => `<button class="h-b h-cel h-eq" data-s="${k}" type="button"><i class="h-pc0"></i><s class="h-nb"></s></button>`).join('')}</div>
<div class="h-acts">
<button class="h-b h-ab h-lac" data-w="bag" type="button"><kbd>B</kbd><i class="h-ic">${IC.gear}</i><b>장비</b><span class="h-red" hidden></span></button>
<button class="h-b h-ab h-lac" data-w="mu" type="button"><kbd>K</kbd><i class="h-ic">${IC.skill}</i><b>스킬</b><span class="h-red" hidden></span></button>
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
${MATE_HTML}
<section class="h-sheet h-mus h-stn" role="dialog" aria-label="스킬">${headHTML('스킬', '')}
<p class="h-mj"><b></b><span></span></p>
<div class="h-jg"><div class="h-jgt"><p class="h-jgn"><b></b><span>우두머리, 정예, 보스에게서 심득 획득</span></p><p class="h-jge"></p><span class="h-jgb"><i></i><span></span></span></div><button class="h-b h-jgo h-lac" type="button"><b>돌파</b><small></small></button></div>
<div class="h-scroll">
${FOUR.map(() => '<div class="h-mr"><i class="h-mi"></i><div class="h-gt"><p class="h-mn"><b></b><em></em></p><p class="h-ms"></p><p class="h-mv"></p><p class="h-mx"></p></div></div>').join('')}</div></section>
<section class="h-sheet h-set h-stn" role="dialog" aria-label="옵션">${headHTML('옵션', '')}
<div class="h-scroll"><p class="h-sr"><b>소리</b><button class="h-b h-big h-lac" type="button"></button></p><p class="h-sr"><b>진동</b><button class="h-b h-big h-lac" type="button"></button></p><p class="h-sr"><b>임무 표시</b><button class="h-b h-big h-lac" type="button"></button></p><p class="h-sr"><b>절전 모드</b><button class="h-b h-big h-gold h-lac" type="button">시작</button></p><p class="h-sr"><b>진행 기록</b><button class="h-b h-big h-lac" type="button"></button></p></div></section>
<section class="h-sheet h-map h-stn" role="dialog" aria-label="스테이지 이동">${headHTML('이동', '<em></em>')}
<button class="h-b h-twr" type="button"><i class="h-mk">${IC.tower}</i><span class="h-rt"><b>무한의 탑</b><em></em></span><i class="h-go"></i></button>
<div class="h-zts">${ZONES.map((z, k) => `<button class="h-b h-zt" data-z="${k}" type="button"><b>${z.short}</b><small></small><span class="h-red" hidden></span></button>`).join('')}</div>
<div class="h-scroll">${STAR_ROW}<div class="h-cells">${Array.from({ length: PER }, () => `<button class="h-b h-cell" type="button"><span class="h-cel h-c0"><i class="h-mk"></i><u class="h-tag"></u></span><span class="h-c1"><b class="h-cn1"><u></u><span></span><s class="h-fv"></s><em></em></b><span class="h-cd1"><em class="h-kd"></em><span></span></span><span class="h-cl"></span><span class="h-cu"></span></span><span class="h-c2">${STARS}<b class="h-cg"></b><span>권장 전투력</span><b class="h-cp"></b></span><s class="st-b"><i></i></s></button>`).join('')}</div></div></section>
<section class="h-away h-off h-stn" role="dialog" aria-label="방치 보상"><h2>방치 보상</h2><span class="h-seal"></span><p class="h-awt"></p><ul class="h-list"></ul><button class="h-b h-big h-ok h-gold h-lac" type="button">받기</button></section>
<section class="h-away h-win h-stn" role="dialog" aria-label="보스 격파"><h2></h2><span class="h-seal"></span><p class="h-awt"></p><p class="h-wgs"></p><ul class="h-list"></ul><button class="h-b h-big h-wn h-gold h-lac" type="button"></button><button class="h-b h-big h-wk h-lac" type="button">계속 사냥</button><button class="h-b h-big h-ws h-lac" type="button" hidden>공유</button></section>
<section class="h-pick" role="dialog" aria-label="캐릭터 선택"><div class="h-pk h-stn"><p class="h-pkt"></p>
<div class="h-pkb">${LINE_IDS.map((id) => `<button class="h-b h-pc" data-id="${id}" type="button" style="--pc:${LINES[id].color}"><em hidden>현재</em><b></b><small>${LINES[id].name}</small>${FOUR.map(() => '<span class="h-pcl"><i></i><s></s></span>').join('')}</button>`).join('')}</div>
<p class="h-say"></p><p class="h-pkr"><b></b>레벨, 전직, 스킬, 장비, 스테이지 초기화</p><ul class="h-pks">${FOUR.map(() => '<li><i class="h-mi o"></i><s></s><i class="h-ar"></i><i class="h-mi n"></i><b></b></li>').join('')}</ul>
<div class="h-pkd"><p><em>레벨</em><s></s><b></b></p><p><em>공격력</em><s></s><b></b></p><p><em>체력</em><s></s><b></b></p><p class="k">장비, 은자 유지</p></div>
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
    live: q('.h-live'), tl: q('.h-tl'), qst: q('.h-qst'), nick: q('.h-nick'), jn: q('.h-nk b'), jb: q('.h-jb'), lvn: q('.h-lvn'), lead: q('.h-lead'), goal: q('.h-goal'), pw: q('.h-pw b'), pu: q('.h-pu'), me: q('.h-me'), face: q('.h-fc'), hpg: q('.h-hpg'), hpf: q('.h-hpf'), hpt: q('.h-hp span'), yr: q('.h-yr i'), yrBox: q('.h-yr'),
    cn: q('.h-cn'), coin: q('.h-cn b'), mute: q('.h-mute'), boss: q('.h-boss'), bot: q('.h-bot'), logs: q('.h-logs'), stk: q('.h-stk'), fit: q('.h-fit'), job: q('.h-job'), next: q('.h-next'), cmd: q('.h-cmd'), sks: q('.h-sks'),
    red: q('.h-ab[data-w=bag] .h-red'), redM: q('.h-ab[data-w=map] .h-red'), redS: q('.h-ab[data-w=shop] .h-red'), redK: q('.h-ab[data-w=mu] .h-red'), spd: q('.h-spd'), spn: q('.h-spn'), abo: q('.h-abo'), auto: q('.h-auto'), zone: q('.h-zone'), scrim: q('.h-scrim'), away: q('.h-off'), win: q('.h-win'), pick: q('.h-pick'), title: q('.h-title'), end: q('.h-end'), wipe: q('.h-wipe'), toasts: q('.h-toasts'),
  };
  const sheets = { bag: q('.h-bag'), mu: q('.h-mus'), book: q('.h-book'), shop: q('.h-shop'), qi: q('.h-qi'), map: q('.h-map'), opt: q('.h-set'), mate: q('.h-mate') };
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
    const n = power(); if (n === pwN) return; const up = pwN >= 0 ? n - pwN : 0; pwN = n; put(D.pw, fmtNum(n)); dirty = true; if (up <= 0) return;
    anim(D.pw, GLOW, 620); put(D.pu, `▲ ${fmtNum(up)}`); anim(D.pu, [{ opacity: 0, transform: 'translateY(12px) scale(.8)' }, { opacity: 1, transform: 'scale(1.12)', offset: 0.14 }, { opacity: 1, transform: 'none', offset: 0.24 }, { opacity: 1, transform: 'none', offset: 0.72 }, { opacity: 0, transform: 'translateY(-10px)' }], 1700, { easing: 'ease-out' });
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
  const jobE = { t: q('b', D.job), s: q('em', D.job) }, nx = { mk: q('.h-mk', D.next), t: q('b', D.next), s: q('em', D.next), go: q('.h-go', D.next), bar: D.next.appendChild(make('i', 'h-hq', '<i></i>')).firstChild, key: '', dp: D.next.insertBefore(make('i', 'h-dpw', '<u></u><s class="h-dl"><i></i><i></i><i></i></s>'), q('.h-rt', D.next)), open: -1, at: -1 };
  function drawJob() {
    const on = capped(); if (D.job.hidden === on) { D.job.hidden = !on; dirty = true; if (on) { anim(D.job, [{ opacity: 0, transform: 'translateY(22px) scale(.94)' }, { opacity: 1, transform: 'translateY(-5px) scale(1.04)', offset: 0.55 }, { opacity: 1, transform: 'none' }], 620); zone(`${S.job + 1}차 전직 가능`); play('gong', { gain: 0.5 }); } }
    if (on) { put(jobE.t, `${S.job + 1}차 전직 가능`); put(jobE.s, `Lv.${JOB_LV} 달성 | 새 스킬 4개`); }
  }
  function bossNow() { const b = field('bossInfo'); return b && b.D ? b : { D: bossOf(stageNow()), state: 'stand', wait: 0 }; }
  function higher() { const i = Math.min(S.top, STAGES.length - 1); return i > S.stage ? STAGES[i] : null; } // 갈 수 있는 더 높은 스테이지
  // 악몽과 지옥의 등불 셋: 금빛, 보랏빛, 붉은빛. 이긴 단계는 켜지고, 도전할 수 있고 권장 전투력을 채운 단계는 깜박여요
  const deepLit = (list, i, mine) => list.forEach((e, k) => { const on = i < S.top && (!k || S.dm[i] >= k); tog(e, 'on', on); tog(e, 'can', !on && (k ? k <= deepOpen(i) : i === S.top) && mine >= needOf(i, k)); });
  function deepWord(m, shown) { // 보스 줄의 낱말. 보통을 이긴 보스에게만 있고, 보통일 때는 등불만 보여요
    const open = shown ? deepOpen(m.stage) : 0, d = m.deep || 0, e = nx.dp; e.hidden = !open; if (!open) { if (shown) { nx.at = m.stage; nx.open = 0; } return; }
    put(e.firstChild, d ? DEPTH.name[d] : ''); if (e._d !== d) { e._d = d; e.style.setProperty('--di', DEPTH.ink[d]); } deepLit([...e.lastChild.children], m.stage, power());
    if (nx.at === m.stage && open > nx.open) anim(e, [{ transform: 'none', filter: 'brightness(1)' }, { transform: 'scale(1.35)', filter: 'brightness(2.6)', offset: 0.18 }, { transform: 'none', filter: 'brightness(1)', offset: 0.4 }, { transform: 'scale(1.2)', filter: 'brightness(2.2)', offset: 0.6 }, { transform: 'none', filter: 'brightness(1)' }], 1500); nx.at = m.stage; nx.open = open; // 새 단계가 열렸어요
  }
  press(nx.dp, () => { if (arena.on || nx.up || !deepOpen(bossNow().D.stage)) return; deepTurn(bossNow().D.stage); field('redress'); nx.key = ''; drawNext(); anim(nx.dp, POP, 260); });
  // 다음에 할 일 한 줄. 고른 스테이지의 보스고, 이긴 보스가 다시 나오길 기다리는 동안에는 더 높은 스테이지예요. 싸우는 동안에는 치우고 위쪽 체력 줄만 보여요
  function drawNext() {
    const tw = !!arena.on; tog(D.next, 'tw', tw);
    if (tw) deepWord(stageNow().boss, false); if (tw) { // 무한의 탑 안: 층과 남은 적, 나가기. 고수와 싸우는 층에서는 그 이름이에요
      const tn = field('left') || 0, tb = field('bossBar'), tt = `무한의 탑 ${arena.floor}층`, ts = tn > 0 ? `남은 적 ${tn}` : tb ? tb.name : '', tkey = `tw|${tt}|${ts}`; if (tkey === nx.key) return;
      nx.key = tkey; nx.who = tt; nx.ok = false; nx.low = false; nx.up = null; dirty = true;
      D.next.hidden = false; putH(nx.mk, IC.tower); put(nx.t, tt); put(nx.s, ts); put(nx.go, '나가기'); tog(D.next, 'ok', false); tog(D.next, 'wait', false); tog(D.next, 'low', false); return;
    }
    const b = bossNow(), m = b.D, wait = b.state === 'wait', beat = !firstWin(m), done = beat && !deepOpen(m.stage) && capped(), up = wait || done ? higher() : null;
    const hide = b.state === 'meet' || b.state === 'fight' || (done && !up && !deepOpen(m.stage)), ok = !!up || !wait, need = up || wait ? 0 : needOf(m.stage, m.deep), mine = need ? power() : 0, low = mine < need; // 전직을 미루고 있으면 이긴 보스 대신 다음 스테이지로 가는 줄이에요. 레벨이나 전투력이 모자라도 도전은 늘 할 수 있어요
    const who = up ? up.name : plainTitle(m), sub = up ? `다음 스테이지 | ${up.K.name}` : wait ? '재등장 대기 중' : `권장 전투력 ${low ? `${fmtNum(mine)}/` : ''}${fmtNum(need)}`; // 모자라면 얼마나 모았는지도 보여요
    const nr = !up && !wait && !beat && S.near[0] === m.stage && (S.near[2] || 0) === (m.deep || 0) ? S.near[1] : 0; // 지난 도전에서 가장 많이 깎았을 때 남은 체력
    putH(nx.go, up ? '이동' : wait ? `${Math.max(1, Math.ceil(b.wait))}초` : nr ? `도전<small>${nr}% 남음</small>` : '도전'); nx.up = up; tog(D.next, 'low', low); if (low) setX(nx.bar, mine / need);
    deepWord(m, !up); const key = `${m.deep || 0}|${who}|${sub}|${hide}|${ok}`; if (key === nx.key) return;
    const ripe = ok && !hide && nx.who === who && (!nx.ok || (nx.low && !low)); nx.key = key; nx.who = who; nx.ok = ok; nx.low = low; dirty = true;
    D.next.hidden = hide; putH(nx.mk, maskPic((up ? up.boss : m).fig.mask)); put(nx.t, who); tog(D.next, 'ok', ok); tog(D.next, 'wait', wait && !up); put(nx.s, sub);
    if (ripe) anim(D.next, [{ transform: 'none' }, { transform: 'translateY(-7px) scale(1.02)', offset: 0.4 }, { transform: 'none' }], 520); // 방금 보스가 다시 나왔거나 권장 전투력을 채웠어요
  }
  press(q('.h-go', D.job), () => { if (capped()) call('openPick', S.job + 1); });
  press(D.next, () => { if (arena.on) call('towerQuit'); else if (nx.up) call('travel', nx.up.i, false); else if (bossNow().state === 'wait') toast('보스 재등장 대기 중'); else field('challenge'); });

  // 인벤토리에 더 센 장비가 있으면 카드로 알려요. '장착'을 누르면 바로 끼고, '닫기'를 누르면 그 칸은 더 높은 등급이 나올 때까지 알리지 않아요
  const ft = { gi: q('.h-fgi', D.fit), mk: q('.h-mk', D.fit), t: q('b', D.fit), s: q('em', D.fit), key: '', it: null };
  function drawFit() {
    const b = field('bossInfo'), it = cur === 'field' && S.way && !(b && (b.state === 'fight' || b.state === 'meet')) ? offer() : null, key = it ? `${it.k}|${it.s}|${it.g}|${it.p}|${S.way}|${giltOf(it)}|${giltOf(S.gear[it.k])}` : ''; ft.it = it; if (key === ft.key) return;
    ft.key = key; dirty = true; D.fit.hidden = !it; if (!it) return; D.fit.style.setProperty('--gc', inkOf(it)); putH(ft.mk, pic(it.k, it.s, S.way, uniqOf(it.k, it))); put(ft.t, gearName(it.k, it)); put(ft.s, evenOf(it) ? GRADE[it.g].name : `${GRADE[it.g].name} | 전투력 +${fmtNum(Math.max(1, gainOf(it)))}`);
    const now = giltOf(S.gear[it.k]), gold = giltOf(it); ft.gi.hidden = !gold; tog(ft.gi, 'two', !!now); putH(ft.gi, gold ? `${now ? `<div><small>장착 중</small><p class="h-gi">${giltText(now)}</p></div>` : ''}<div>${now ? `<small>${evenOf(it) ? '다른 효과' : '새 장비'}</small>` : ''}<p class="h-gi">${giltText(gold)}</p></div>` : ''); // 금빛 줄이 먼저예요
    anim(D.fit, [{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], 260);
  }
  press(q('.h-go', D.fit), () => { const it = ft.it; if (it && S.bag.includes(it)) { delete S.hush[it.k]; bag.fit(it); } });
  press(q('.h-no', D.fit), () => { if (ft.it) { hushIt(ft.it); save(); refresh(); } });
  // 카드는 한 번에 하나만 보여요: 전직, 보물, 장비, 보스 차례예요. LOUD.card초 동안 안 누르면 보스 줄에 자리를 내주고, 장비는 아래 단추의 붉은 점으로 남아요
  const cd = { e: null, key: '', t: 0, away: 0, at: 0, past: new Set() }; let rz = null; // rz: 보물 카드. relic_ui.js가 나중에 만들어 넣어서 처음 쓸 때 찾아요
  function cards() { // refresh는 처치나 은자마다 불려서, 흐른 시간은 시계로 재요
    const at = performance.now(), r = Math.min(0.5, (at - cd.at) / 1000); cd.at = at; rz = rz || q('.rz-card');
    const tw = !!arena.on, b = tw ? null : bossNow(), fight = !tw && (b.state === 'fight' || b.state === 'meet' || !!field('bossBar')), keyOf = (e) => (e === D.job ? 'job' : e === D.fit ? `fit|${ft.key}` : e === rz ? `rz|${rz.textContent}` : 'next'); let to = null;
    if (!LOUD.on) { for (const e of [D.job, rz, D.fit, D.next]) if (e) { tog(e, 'out', false); tog(e, 'in', false); } cd.e = null; return; }
    if (!sheet && !busy()) { if (cd.away > 0) cd.away -= r; if (cd.e && cd.e !== D.next) { cd.t += r; if (cd.e === D.job ? cd.t > LOUD.job[0] && !D.next.hidden : cd.t > LOUD.card) { if (cd.e === D.job) cd.away = LOUD.job[1]; else cd.past.add(cd.key); cd.e = null; } } }
    if (!fight) for (const e of tw ? [D.next] : [D.job, rz, D.fit, D.next]) { if (!e || e.hidden || (e === D.job && cd.away > 0 && !D.next.hidden) || (e === D.fit && vo.on && view.h <= 700) /* 낮은 화면에서는 말 상자가 이 자리를 써요 */ || cd.past.has(keyOf(e))) continue; to = e; break; }
    const key = to ? keyOf(to) : ''; if (to !== cd.e || key !== cd.key) { cd.t = 0; cd.key = key; } if (cd.past.size > 40) cd.past.clear();
    for (const e of [D.job, rz, D.fit, D.next]) if (e) { const out = e !== to; if (e.classList.contains('out') !== out) { e.classList.toggle('out', out); dirty = true; } tog(e, 'in', !out); } cd.e = to;
    tog(D.next, 'lit', firstLife() && S.top === 0 && nx.ok && !nx.low && !tw);
  }
  D.bot.addEventListener('pointerdown', () => { cd.t = 0; });
  // 스킬 네 칸. 늘 지금 직업의 넷이에요
  const sk = FOUR.map((i) => { const e = q(`.h-sw[data-i="${i}"]`), o = { e, b: q('.h-sc', e), ic: q('.h-mi', e), cd: q('.h-pie', e), cs: q('.h-sec', e), lk: q('.h-lk', e), l: 0, k: -1, g8: 0 }; press(o.b, () => cast(i)); return o; });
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
  function bloom(ups) { // 레벨이 올라서 스킬이 진화했어요. 한꺼번에 여럿이면 소리는 한 번만 내요
    play('gong', { gain: 0.45 }); field('forged');
    for (const i of ups) {
      log('스킬 진화', skillOf(i).name, '#ffd976'); if (sheet === 'mu') anim(rows[i].e, [{ filter: 'brightness(2.2)' }, { filter: 'none' }], 700);
      anim(sk[i].b, [{ transform: 'rotateY(90deg) scale(1.2)', filter: 'brightness(2.8)' }, { transform: 'scale(1.2)', filter: 'brightness(2)', offset: 0.5 }, { transform: 'none', filter: 'none' }], 720);
    }
  }
  function drawSkills() {
    const on = !!S.way; if (D.sks.hidden === on) { D.sks.hidden = !on; dirty = true; } if (!on) return;
    const key = `${S.way}|${S.job}`, fresh = key !== skKey, was = skKey, ups = []; skKey = key;
    sk.forEach((o, i) => {
      const g8 = rankOf(i); if (!fresh && o.g8 === g8) return; if (!fresh && g8 > o.g8) ups.push(i); o.g8 = g8;
      const m = skillOf(i); o.ic.innerHTML = skPic(m); o.b.setAttribute('aria-label', m.name); tog(o.b, 'gr8', g8 > 0); tog(o.b, 'gr9', g8 > 1); tog(o.b, 'gr10', g8 > 2); if (!fresh || !was) return;
      if (!i) gearT = 0.7; logQ.push(['새 스킬', m.name, tint()]); play('skill', { gain: 0.4, rate: 1 + i * 0.09, delay: 0.6 + i * 0.24 }); // 전직하면 하나씩 새 스킬로 뒤집혀요
      anim(o.b, [{ transform: 'rotateY(90deg) scale(1.2)', filter: 'brightness(2.4)' }, { transform: 'scale(1.16)', filter: 'brightness(1.8)', offset: 0.5 }, { transform: 'none', filter: 'none' }], 620, { delay: 600 + i * 240, fill: 'backwards' });
    });
    if (ups.length) bloom(ups);
  }
  function coolDown() { // 재사용 시간은 매 프레임 줄어들어요
    const a = field('skills'); if (!a) return;
    for (const i of FOUR) {
      const o = sk[i], s = a[i]; if (!s) continue; const k = s.all > 0 ? clamp(s.left / s.all, 0, 1) : 0, c = Math.round(k * 100) / 100;
      if (o.k !== c) { if (o.k > 0 && c === 0) anim(o.b, POP, 260); o.k = c; o.cd.style.setProperty('--c', c); }
      put(o.cs, s.left > 0.05 ? String(Math.ceil(s.left)) : ''); tog(o.b, 'on', s.on); tog(o.b, 'rdy', c === 0);
      const l = Math.round((s.link || 0) * 50) / 50; if (o.l !== l) { o.l = l; o.lk.style.setProperty('--l', l); tog(o.b, 'lnk', l > 0); }
    }
  }
  // 보스 체력
  const bb = { n: q('b', D.boss), p: q('span', D.boss), g: q('.g', D.boss), f: q('.f', D.boss), u: q('.h-bk', D.boss), ui: q('.h-bk i', D.boss), on: false, k: 1, w: 1, uk: 0 };
  function bossHp(r) {
    const b = field('bossBar') || null;
    if (!!b !== bb.on) { bb.on = !!b; dirty = true; tog(D.boss, 'on', bb.on); tog(R, 'boss', bb.on); if (b) bb.k = bb.w = b.k; }
    if (!b) return;
    bb.k = Math.abs(b.k - bb.k) < 0.002 ? b.k : damp(bb.k, b.k, 18, r); bb.w = Math.max(bb.k, damp(bb.w, bb.k, 3.2, r));
    if (bb.ink !== b.ink) { bb.ink = b.ink; bb.n.style.color = b.ink || ''; } put(bb.n, `${b.name} Lv.${b.lv}`); put(bb.p, `${Math.ceil(clamp(b.k, 0, 1) * 100)}%`); setX(bb.f, clamp(bb.k, 0, 1)); setX(bb.g, clamp(bb.w, 0, 1));
    const g = b.gauge; if (bb.u.hidden !== !g) { bb.u.hidden = !g; bb.uk = 0; dirty = true; } if (!g) return; // 무력화 게이지. 다 차면 보스가 비틀거리고, 그동안 남은 시간만큼 줄어요
    bb.uk = damp(bb.uk, g.k, 16, r); setX(bb.ui, clamp(bb.uk, 0, 1)); tog(bb.u, 'on', g.on);
  }

  // 영약의 남은 시간. 1초마다 줄어요
  const brs = qa('.h-br:not(.h-bst)').map((el, i) => ({ e: el, id: BREW_IDS[i], t: q('b', el) })), bst = { e: q('.h-bst'), t: q('.h-bst b'), c: '' }, clockOf = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`; // bst: 비석의 폭풍
  function drawBrews() { for (const o of brs) { const s = brewLeft(o.id), on = s > 0; if (o.e.hidden === on) o.e.hidden = !on; if (on) put(o.t, clockOf(s)); } const w = field('storm'); if (bst.e.hidden === !!w) bst.e.hidden = !w; if (!w) return; if (bst.c !== w.c) { bst.c = w.c; bst.e.style.setProperty('--bc', w.c); } put(bst.t, `${w.n} ${clockOf(Math.max(0, w.left))}`); }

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
  // 옵션(이동 창의 둘째 탭): 소리, 진동, 임무 표시, 절전 모드, 처음부터 다시 시작(두 번 눌러야 지워져요)
  const [optS, optV, optQ, optZ, optW] = qa('.h-sr button', sheets.opt); let wipeAt = 0; // wipeAt: 이때까지 한 번 더 누르면 지워요
  function drawOpt() { put(optS, S.mute ? '꺼짐' : '켜짐'); tog(optS, 'no', S.mute); put(optV, S.still ? '꺼짐' : '켜짐'); tog(optV, 'no', S.still); put(optQ, S.noq ? '꺼짐' : '켜짐'); tog(optQ, 'no', S.noq); const arm = performance.now() < wipeAt; put(optW, WIPE[arm ? 1 : 0]); tog(optW, 'arm', arm); }
  press(optS, () => { S.mute = !S.mute; if (ctx.snd && ctx.snd.setMute) ctx.snd.setMute(S.mute); save(); drawMute(); drawOpt(); play('tap'); }, true);
  press(optV, () => { S.still = !S.still; save(); drawOpt(); buzz(20); });
  press(optQ, () => { S.noq = !S.noq; save(); drawOpt(); refresh(); dirty = true; });
  press(optZ, () => rest.start());
  press(optW, () => { if (performance.now() < wipeAt) { wipe(); location.reload(); return; } wipeAt = performance.now() + 3500; drawOpt(); setTimeout(drawOpt, 3600); });

  // ───────── 장비 창은 gear_ui.js에 있어요 ─────────
  const poor = (e, text) => { anim(e, NOPE, 260); toast(text, 1.6); };
  const U = { ctx, root: R, q, qa, press, play, toast, poor, refresh: () => refresh(), log: (...a) => log(...a), close: () => close(), fit: (it) => bag.fit(it), field, call, open: (name, tab) => { if (tab) shop.turn(tab); open(name); } }; // 떼어 낸 창이 쓰는 도구
  const bag = makeGearUi(U, sheets.bag), book = makeBookUi(U, sheets.book), shop = makeShopUi(U, sheets.shop), qi = makeQiUi(U, sheets.qi), mate = makeMateUi(U, sheets.mate), quest = makeQuestUi(U, q('.h-qst')), stars = makeStarUi(U, q('.h-stg'), q('.st-t')), rest = makeRestUi(U, () => { lock = performance.now() + 350; dirty = true; refresh(); });
  const treas = makeRelicUi(U, sheets, () => { dirty = true; }); // 지역 보물과 불타는 사냥터
  const gems = makeSoulUi(U, sheets); // 무기 혼과 합일
  const souls = makeClimbUi(U); // 무한의 탑에서 고르는 혼
  // 장비와 도감, 상점과 내공, 이동과 옵션, 스킬과 동료는 짝이에요. 창 위의 탭으로 오가요
  const subs = {};
  for (const pair of [[['bag', '장비'], ['book', '도감']], [['shop', '상점'], ['qi', '내공']], [['map', '이동'], ['opt', '옵션']], [['mu', '스킬'], ['mate', '동료']]]) for (const [name] of pair) {
    const bar = make('div', 'h-sub', pair.map(([id, text]) => `<button class="h-b h-st" data-o="${id}" type="button"><b>${text}</b><span class="h-red" hidden></span></button>`).join('')), o = (subs[name] = { bar, red: {} }); q('.h-hd', sheets[name]).after(bar);
    for (const e of qa('.h-st', bar)) { const id = e.dataset.o; o.red[id] = q('.h-red', e); tog(e, 'on', id === name); press(e, () => { if (id !== name) open(id); }); }
  }

  // ───────── 스킬 창: 지금 직업의 스킬 넷. 고르거나 찍는 것 없이 지금 세기와 다음 진화를 보여요. 그 위에 경지가 있어요 ─────────
  const muJ = q('.h-mj b'), muS = q('.h-mj span'), rows = qa('.h-mr', sheets.mu).map((e) => ({ e, ic: q('.h-mi', e), n: q('.h-mn b', e), kd: q('.h-mn em', e), say: q('.h-ms', e), val: q('.h-mv', e), mx: q('.h-mx', e) }));
  const jg = { e: q('.h-jg'), n: q('.h-jgn b'), s: q('.h-jge'), bar: q('.h-jgb i'), t: q('.h-jgb span'), go: q('.h-jgo'), gn: q('.h-jgo small'), c: '' };
  function drawJing() { // 경지: 지금 이름, 돌파하면 커지는 몫, 모은 심득
    const J = jingNow(), N = jingNext(), up = (n) => `+${Math.round(jingK(n) * 100)}%`, ok = canBreak(); if (jg.c !== J.color) { jg.c = J.color; jg.e.style.setProperty('--jc', J.color); }
    put(jg.n, J.name); putH(jg.s, `공격력, 체력, 스킬 피해 ${N ? `${S.jing ? `${up(S.jing)} → ` : ''}<b>${up(S.jing + 1)}</b>` : up(S.jing)}`); setX(jg.bar, N ? clamp(S.xin / N.need, 0, 1) : 1); put(jg.t, N ? `심득 ${fmtNum(S.xin)}/${fmtNum(N.need)}` : `심득 ${fmtNum(S.xin)}`); put(jg.gn, N ? N.name : '최고 경지'); tog(jg.go, 'h-gold', ok);
  }
  press(jg.go, () => {
    if (!jingNext()) { poor(jg.go, '최고 경지입니다'); return; } const was = power(); if (!breakJing()) { poor(jg.go, '심득이 부족합니다'); return; }
    const J = jingNow(); save(); close(); st = heroStats(); if (ctx.heroHp > 0) ctx.heroHp = st.hp; field('ascend', J.name, J.color); zone(`${J.name} 돌파`); log('경지 돌파', J.name, J.color, `전투력 +${fmtNum(Math.max(1, power() - was))}`); refresh(); // 창을 닫고 들판에서 빛이 올라요
  });
  function drawMu() {
    drawJing();
    const L = line(); put(muJ, jobName()); put(muS, S.way ? (S.job >= JOB_MAX ? `마지막 직업 | ${L.say[S.job]}` : L.say[S.job]) : '');
    rows.forEach((o, i) => {
      const none = !S.way; if (o.e.hidden !== none) o.e.hidden = none; if (none) return;
      const m = skillOf(i), rk = rankOf(i), nx = nextOf(i); putH(o.ic, skPic(m)); put(o.n, m.name); put(o.kd, `${roleOf(i)} | ${m.cool}초`); put(o.say, m.plain ? `${m.plain}, 마무리: ${m.end}` : m.say); put(o.val, valOf(i)); tog(o.e, 'gr8', rk > 0); tog(o.e, 'gr9', rk > 1); tog(o.e, 'gr10', rk > 2);
      putH(o.mx, nx ? `<b>Lv.${nx.at}</b>${nx.name}: ${m.great ? '' : `${nx.plain}, `}마무리${m.great ? ` 추가: ${nx.fins[nx.fins.length - 1].say}` : `: ${nx.end}`}` : '');
    });
  }

  // ───────── 스테이지 이동 창: 지역 스물을 옆으로 미는 탭으로, 고른 지역의 다섯 스테이지를 줄로. 누르면 거기로 가서 사냥해요 ─────────
  let mapZ = 0;
  const mapN = q('.h-sp em', sheets.map), zts = q('.h-zts', sheets.map), rail = railOf(zts), tabs = qa('.h-zt', zts).map((e, z) => { const o = { e, n: q('small', e), red: q('.h-red', e) }; press(e, () => { if (mapZ === z) return; mapZ = z; rail(e); drawMap(); q('.h-scroll', sheets.map).scrollTop = 0; for (const c of cells) anim(c.e, [{ opacity: 0.2, transform: 'translateY(5px)' }, { opacity: 1, transform: 'none' }], 200, { delay: c.n * 24, fill: 'backwards' }); }); return o; });
  const cells = qa('.h-cell').map((e, n) => { const o = { n, e, mk: q('.h-mk', e), tag: q('.h-tag', e), no: q('.h-cn1 u', e), name: q('.h-cn1 span', e), kd: q('.h-kd', e), say: q('.h-cd1 span', e), who: q('.h-cl', e), uq: q('.h-cu', e), gear: q('.h-cg', e), need: q('.h-cp', e), cnt: q('.h-cn1 em', e), fv: q('.h-fv', e), st: qa('.st-3 i', e), bar: q('.st-b i', e) }; press(e, () => goStage(mapZ * PER + n, o)); return o; });
  function goStage(i, o) {
    if (stageLock(i)) { poor(o.e, stageLock(i)); return; }
    close(); call('travel', i, false);
  }
  const twr = { e: q('.h-twr', sheets.map), s: q('.h-twr em', sheets.map), go: q('.h-twr .h-go', sheets.map) };
  press(twr.e, () => { close(); call(arena.on ? 'towerQuit' : 'towerGo'); });
  function deepRow(o, T, mine, here) { // 이동 창의 한 줄: 세 등불과, 아직 못 이긴 다음 단계의 권장 전투력
    const i = T.i, d = deepNext(i) || (deepOpen(i) ? S.dm[i] : 0), need = needOf(i, d), c = d ? DEPTH.ink[d] : ''; put(o.need, fmtNum(need)); tog(o.need, 'can', !d && mine >= need); if (o.dc !== c) { o.dc = c; o.need.style.color = c; }
    if (!o.dl) { if (!DEPTH.on) return; o.dl = o.tag.parentNode.appendChild(make('s', 'h-dl h-dm', '<i></i><i></i><i></i>')); } const hide = i > S.top || !DEPTH.on; if (o.dl.hidden !== hide) o.dl.hidden = hide; tog(o.dl, 'up', here); deepLit([...o.dl.children], i, mine);
  }
  function drawMap() {
    stars.row(); treas.map(mapZ); gems.map(mapZ);
    const now = stageNow().i, nxt = higher(), mine = power(), tk = Math.round(towerK() * 100); put(mapN, ZONES[mapZ].name);
    twr.e.hidden = !(S.top > 0); tog(twr.e, 'in', !!arena.on); put(twr.go, arena.on ? '나가기' : '도전'); put(twr.s, arena.on ? `${arena.floor}층 도전 중` : `최고 ${S.tower}층${tk ? ` | 공격력, 체력 +${tk}%` : ''}`); // 무한의 탑: 가장 높이 깬 층과 그 층까지 쌓인 능력치
    tabs.forEach((o, z) => { tog(o.e, 'on', z === mapZ); tog(o.e, 'no', z * PER > S.top); put(o.n, `${clamp(S.top - z * PER, 0, PER)}/${PER}`); o.red.hidden = !nxt || nxt.zone !== z || z === mapZ; });
    for (const o of cells) {
      const T = STAGES[mapZ * PER + o.n], lk = !!stageLock(T.i), here = T.i === now, n = ownCount(T.i);
      tog(o.e, 'on', here); tog(o.e, 'no', lk); tog(o.e, 'own', n === SLOT_IDS.length && S.uq[T.i] > 0); tog(o.tag, 'in', here); tog(o.tag, 'lk', lk);
      put(o.tag, here ? (S.auto && !arena.on ? '사냥 중' : '현재') : lk ? '잠김' : T.i < S.top && !DEPTH.on ? '격파' : '');
      putH(o.mk, maskPic(T.boss.fig.mask)); put(o.no, T.no); put(o.name, T.name); putH(o.fv, favOf(T) ? pic(favOf(T), T.set, S.way) : ''); put(o.kd, T.K.name); tog(o.kd, 'horde', T.kind === 'horde'); tog(o.kd, 'elite', T.kind === 'elite');
      put(o.say, T.kind === 'norm' ? '' : T.K.say); put(o.who, `보스 ${masterTitle(T.boss)}`); put(o.uq, uniqName(T.i)); o.uq.style.setProperty('--uc', UNIQ[T.i].c); tog(o.uq, 'has', S.uq[T.i] > 0); put(o.gear, `도감 ${n + (S.uq[T.i] ? 1 : 0)}/7`); deepRow(o, T, mine, here); { const n = starOf(T.i); o.st.forEach((x, k) => tog(x, 'on', k < n)); put(o.cnt, lk || n > 2 ? '' : countOf(T.i)); setX(o.bar, lk ? 0 : starNext(T.i).k); } // 숙련 별과 다음 별까지 잡은 수
       o.e.setAttribute('aria-label', `${T.no} ${T.name}`);
    }
  }

  // ───────── 창 열고 닫기 ─────────
  const DRAW = { bag: bag.draw, mu: drawMu, book: book.draw, shop: shop.draw, qi: qi.draw, map: drawMap, opt: drawOpt, mate: mate.draw };
  const busy = () => awayOn || winOn || endOn || pickOn;
  const scrim = () => tog(D.scrim, 'on', !!sheet || awayOn || winOn);
  function open(name) {
    if (cur !== 'field' || busy() || !sheets[name] || (name === 'qi' && !qiOpen())) return;
    if (sheet === name) { close(); return; }
    if (sheet) {
      if (subs[sheet] && subs[sheet].red[name]) for (const o of [sheets[sheet], sheets[name]]) { o.style.transition = 'none'; setTimeout(() => { o.style.transition = ''; }, 60); } // 짝인 창끼리는 미끄러지지 않고 바로 바뀌어요
      tog(sheets[sheet], 'on', false);
    }
    sheet = name; st = heroStats(); if (name === 'map') { mapZ = stageNow().zone; if (S.top > 0) S.seen.tower = 1; } if (name === 'book') book.aim(); if (name === 'shop') { shop.aim(); S.seen.shop = 1; } if (name === 'mate') S.seen.mt = mateSum(); DRAW[name]();
    const sc = q('.h-scroll', sheets[name]); sc.scrollTop = 0; tog(sheets[name], 'on', true); scrim(); play('page', { delay: 0.03 });
    if (name === 'map') { const c = q('.h-cell.on', sheets.map), t = tabs[mapZ].e; if (c) sc.scrollTop = Math.max(0, c.offsetTop - sc.offsetTop - Math.min(120, sc.clientHeight * 0.2)); rail(t, false); }
    if (name === 'book') { S.seen.book = 1; const c = qa('.bk-row', sheets.book)[stageNow().n]; if (c) sc.scrollTop = Math.max(0, c.offsetTop - sc.offsetTop - 60); }
  }
  function close() { if (!sheet) return; tog(sheets[sheet], 'on', false); sheet = null; scrim(); }
  function closeAway() { if (!awayOn) return; awayOn = false; tog(D.away, 'on', false); scrim(); hold = 0.25; }
  function hideEnd() { if (!endOn) return; endOn = false; tog(D.end, 'on', false); disarm(); }
  function closeAll() { const e = endOn; close(); closeAway(); if (winOn) closeWin(false); if (e) moreWalk(); } // 안드로이드 뒤로 가기도 여기로 와요. 끝 카드를 닫는 것은 '계속하기'와 같아서 endClose도 알려요
  press(D.scrim, () => { if (awayOn) closeAway(); else if (winOn) closeWin(false); else close(); });
  for (const e of qa('.h-x')) press(e, close);
  press(q('.h-ok'), closeAway);
  const CAST = { KeyQ: 0, Digit1: 0, Numpad1: 0, KeyW: 1, Digit2: 1, Numpad2: 1, KeyE: 2, Digit3: 2, Numpad3: 2, KeyR: 3, Space: 3, Digit4: 3, Numpad4: 3 }, OPEN = { KeyB: 'bag', KeyK: 'mu', KeyC: 'book', KeyS: 'shop', KeyN: 'qi', KeyP: 'map', KeyO: 'opt', KeyM: 'mate' };
  window.addEventListener('keydown', (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const c = e.code; if (rest.on) { e.preventDefault(); rest.stop(); return; } // 절전 모드는 아무 글쇠로나 꺼져요
    if (pickOn) return; // 캐릭터 고르기의 글쇠는 main.js가 맡아요
    if (c === 'Escape') { if (sheet) close(); else if (awayOn) closeAway(); else if (winOn) closeWin(false); else if (endOn) moreWalk(); return; }
    if (c === 'Enter' && performance.now() > lock) { if (winOn) { e.preventDefault(); closeWin(true); } else if (awayOn) { e.preventDefault(); closeAway(); } return; }
    if (cur !== 'field' || busy() || performance.now() < lock) return; // 제목에서 누른 스페이스가 필살기로 새지 않게
    if (OPEN[c]) { play('tap'); open(OPEN[c]); return; }
    if (c === 'KeyA') { play('tap'); toggleAuto(); return; }
    if (c === 'KeyF') { play('tap'); nextSpeed(); return; }
    if (c === 'KeyZ') { play('tap'); rest.start(); return; }
    if (CAST[c] !== undefined && !sheet && S.way) { e.preventDefault(); cast(CAST[c]); }
  });

  // ───────── 방치 보상 ─────────
  let awayQ = null;
  const li = (icon, name, val, ink = '') => `<li><i class="h-li">${icon}</i><span${ink ? ` style="color:${ink}"` : ''}>${name}</span><b>${val}</b></li>`;
  function away(res) {
    if (!res) return;
    if (cur !== 'field') { awayQ = res; return; } // 들판이 나오면 그때 보여요
    rest.stop();
    close(); awayQ = null;
    const L = [li(IC.chi, '경험치', `+${fmtNum(res.exp)}`)];
    if (res.to > res.from) L.push(li(IC.up, '레벨 업', `Lv.${res.to}`));
    if (res.kills) L.push(li(IC.gear, '처치', `+${fmtNum(res.kills)}`));
    if (res.starUp > 0) L.push(li(`<span style="color:#ffd24a">${STAR_PIC}</span>`, '숙련 별', starsOf(res.star)));
    L.push(li(COIN, '은자', `+${fmtNum(res.coin)}`)); if (res.xin) L.push(li(MIND, '심득', `+${fmtNum(res.xin)}`));
    for (const d of res.gear) L.push(li(trayHTML(pic(d.slot, d.s, S.way, d.u)), tagOf(d, d.name), d.rose ? gemText(d.u) : d.better ? `전투력 +${fmtNum(d.up)}` : d.more ? gemText(d.u) : '인벤토리', inkOf(d)));
    putH(q('.h-list', D.away), L.join(''));
    res.gear.forEach((d, i) => { const t = qa('.h-tray', D.away)[i]; if (t) t.style.setProperty('--gc', inkOf(d)); });
    put(q('.h-awt', D.away), `${res.name ? `${res.name} | ` : ''}${spanOf(res.hours * 3600)}${res.hours >= restH() ? ' (최대)' : ''}`);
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
    if (!D0 || !r) return; const name = masterTitle(D0);
    if (!r.first) { // 다시 잡은 보스는 창 없이 왼쪽 알림으로만 알려요. '보스 처치'는 field.js가 벌써 띄웠어요
      for (const g of r.gears) { gear(g); if (g.done) log('도감 완성', g.book, '#f3d48a'); } log('은자 획득', '', '', `+${fmtNum(r.coin)}`); log('심득 획득', '', '', `+${fmtNum(r.xin)}`); refresh(); setTimeout(() => call('winDone', false), 0); return;
    }
    close(); const deep = D0.deep || 0, next = deep ? null : STAGES[D0.stage + 1], L = [];
    for (const g of r.gears) if (g.done) L.push(li(IC.gear, '도감 완성', g.book));
    if (r.nick) L.push(li(IC.job, '칭호', r.nick));
    if (r.to > r.from) L.push(li(IC.up, '레벨 업', `Lv.${r.to}`));
    L.push(li(COIN, '은자', `+${fmtNum(r.coin)}`)); if (r.xin) L.push(li(MIND, '심득', `+${fmtNum(r.xin)}`));
    if (deep) { if (deep < 2) L.push(li(IC.chi, `${DEPTH.name[deep + 1]} 개방`, D0.name)); } else L.push(next ? li(IC.map, `스테이지 ${next.no} 개방`, next.name) : li(IC.map, '모든 스테이지 완료', `${STAGES.length}/${STAGES.length}`));
    winJob = capped() ? S.job + 1 : 0; winNext = !!next && !winJob; // 전직할 수 있으면 전직부터
    wn.h.style.color = deep ? DEPTH.ink[deep] : ''; put(wn.h, `${name} 격파`); putH(wn.seal, sealIn(S.nick)); put(wn.t, secs > 0 ? `${Math.round(secs)}초` : ''); putH(wn.l, L.join(''));
    putH(wn.g, r.gears.map((g) => `<i class="h-wg" style="--gc:${inkOf(g)}"><i class="h-cel h-wc">${pic(g.slot, g.s, S.way, g.u)}${g.dp ? `<u class="h-dp d${g.dp}"></u>` : ''}</i><b>${g.name}</b><em>${g.rose ? gemText(g.u) : g.better ? `전투력 +${fmtNum(g.up)}` : g.coin ? `은자 +${fmtNum(g.coin)}` : g.more ? gemText(g.u) : '인벤토리'}</em></i>`).join(''));
    qa('.h-wc', D.win).forEach((e, i) => anim(e, [{ transform: 'scale(.3)', opacity: 0, filter: 'brightness(3)' }, { transform: 'scale(1.15)', opacity: 1, filter: 'brightness(1.6)', offset: 0.6 }, { transform: 'none', filter: 'none' }], 460, { delay: 260 + i * 170, fill: 'backwards' })); // 하나씩 튀어나와요
    put(wn.go, winNext ? '다음 스테이지' : winJob ? `${winJob}차 전직` : next ? '계속 사냥' : '확인'); wn.keep.hidden = !(winNext || winJob);
    winText = `${name} 격파! 칭호 '${S.nick}' 획득`; wn.share.hidden = !(r.nick && hasPf('share'));
    winOn = true; tog(D.win, 'on', true); scrim(); lock = performance.now() + 700; play('page'); // 싸우며 톡톡 치던 손가락이 단추를 누르지 않게
  }
  function closeWin(next) {
    if (!winOn) return; const job = next && winJob; winOn = false; tog(D.win, 'on', false); scrim(); refresh();
    call('winDone', !!next && winNext); if (job) call('openPick', job);
  }
  press(wn.go, () => closeWin(true)); press(wn.keep, () => closeWin(false)); press(wn.share, () => { pf('share', winText); });

  // ───────── 캐릭터 고르기와 전직 ─────────
  // job이 0이면 처음 고르기, 1부터 5는 전직, re면 환생이에요. 카드 열에 갈래마다 될 직업과 스킬 넷이 보이고(잠긴 것은 여는 조건이 붙어요), 전직이면 그 아래에 지금 스킬이 무엇으로 바뀌는지 나란히 보여요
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
    const old = S.at > 0 && (S.secs > 3 || S.masks > 0 || S.lv > 1.001); // 저장이 있고 조금이라도 했던 사람
    put(tGo, view.touch ? '터치하여 시작' : '클릭하여 시작'); put(tWho, old ? `${jobName()} Lv.${level()}` : '');
    D.title.classList.remove('go'); void D.title.offsetWidth; D.title.classList.add('go');
  }

  // ───────── 쌓이는 알림, 연속 처치, 알림 한 줄, 구역 이름 ─────────
  const logs = [];
  for (let i = 0; i < 5; i++) { const e = make('p', 'h-ln', '<span></span><b></b><em></em>'); D.logs.appendChild(e); logs.push({ e, t: q('span', e), n: q('b', e), v: q('em', e), on: false, left: 0 }); }
  // 왼쪽에 한 줄: 글 [이름] 덧붙임. 이름은 색을 입혀요. 다섯 줄이 다 차면 가장 오래된 것부터 치워요
  function log(text, name = '', color = '', tail = '') {
    if ((!text && !name) || logSkip(text)) return;
    if (cur !== 'field') { if (logQ.length < CAP) logQ.push([text, name, color, tail]); return; }
    const all = LOUD.on ? logs.slice(0, LOUD.lines) : logs, twin = LOUD.on ? all.find((x) => x.on && (folds(x.s, text) || (x.s === text && x.m === name && x.v0 === tail))) : null; // 같은 알림은 한 줄로 접어요
    let o = twin || all.find((x) => !x.on); if (!o) { const soft = all.filter((x) => !keeps(x.s)), from = soft.length ? soft : all; o = from[0]; for (const x of from) if (x.left < o.left) o = x; }
    o.many = twin ? (o.many || 1) + 1 : 1; o.s = text; o.v0 = tail; if (twin) { if (o.m !== name) name = ''; tail = `x${o.many}`; } o.m = name;
    o.on = true; o.left = LOUD.on && keeps(text) ? 5 : 3; put(o.t, text || ''); put(o.n, name ? `[${name}]` : ''); if (o.c !== color) { o.c = color; o.n.style.color = color || ''; } put(o.v, tail ? String(tail) : '');
    tog(o.e, 'bye', false); D.logs.appendChild(o.e); tog(o.e, 'on', true); // 새 줄이 맨 아래에 오고 앞의 것은 위로 밀려요
    anim(o.e, [{ transform: 'translateX(-26px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 220);
  }
  function gear(r) { // 얻은 장비. 인벤토리에 들어갔거나 자동 판매로 은자가 됐어요
    if (!r || !GRADE[r.g]) return; rest.gear(r); const kind = (r.dp ? `${DEPTH.name[r.dp]} ` : '') + (r.u >= 0 ? `${GRADE[r.g].name} 고유 무기` : `${GRADE[r.g].name} 장비`), ink = inkOf(r);
    if (!r.coin) log(`${kind} 획득`, `${r.gilt ? '◆ ' : ''}${r.name}`, ink); else log(`${kind} 판매`, r.name, ink, `은자 +${fmtNum(r.coin)}`);
    log(...gemLog(r)); // 거듭 얻은 고유 무기의 별
  }
  // 연속 처치. 한 프레임에 여럿 잡아도 화면은 한 번만 고쳐요
  const sr = { p: q('p', D.stk), n: q('b', D.stk), s: q('span', D.stk), w: q('.h-wv', D.stk), want: 0, step: 0, now: 0, lv: 0, wait: 0, on: false, pop: false, best: false, wave: 0 };
  function streak(n, step = 0, o = null) { sr.want = Math.max(0, Math.floor(n) || 0); sr.step = clamp(Math.floor(step) || 0, 0, 3); sr.best = !!(o && o.best); if (o && o.pop) sr.pop = true; } // pop: 숫자가 크게 번쩍여요, best: 가장 길었던 기록을 넘었어요
  function drawWave() { const n = field('wave') || 0; if (n === sr.wave) return; sr.wave = n; dirty = true; tog(D.stk, 'wv', n > 0); if (!n) return; put(sr.w, `물결 ${n}`); anim(sr.w, [{ transform: 'scale(1.7)', filter: 'brightness(2)' }, { transform: 'none', filter: 'none' }], 420); }
  function drawStreak(r) {
    if (sr.wait > 0) sr.wait -= r; if (sr.now === sr.want && sr.lv === sr.step) return; if (sr.wait > 0 && sr.want > 0) return;
    const up = sr.want > sr.now, rise = sr.step > sr.lv; sr.now = sr.want; sr.lv = sr.step; sr.wait = 0.07; if (sr.on !== sr.now > 1) { sr.on = !sr.on; dirty = true; tog(D.stk, 'on', sr.on); } if (!sr.on) return;
    put(sr.n, String(sr.now)); for (let i = 1; i < 4; i++) tog(D.stk, `s${i}`, sr.lv === i); put(sr.s, sr.best ? '최고 기록' : '연속 처치'); tog(D.stk, 'best', sr.best);
    if (sr.pop) { sr.pop = false; anim(sr.p, [{ transform: 'scale(2.3)', filter: 'brightness(3)' }, { transform: 'scale(1.7)', filter: 'brightness(1.7)', offset: 0.5 }, { transform: 'none', filter: 'none' }], 760); } else if (up) anim(sr.p, [{ transform: `scale(${rise ? 1.7 : 1.22})` }, { transform: 'none' }], rise ? 420 : 150);
  }
  const toasts = []; let toastQ = null, zoneQ = '', zoneT = 0, zoneY = -1; // zoneY: 떠 있는 큰 글의 위쪽(px). 누운 화면에서는 안 써요
  for (let i = 0; i < 2; i++) { const e = make('div', 'h-toast'); D.toasts.appendChild(e); toasts.push({ e, on: false, left: 0, s: '' }); }
  function toast(text, secs = 2.2) {
    if (!text) return;
    if (cur !== 'field') { toastQ = [text, secs]; return; } // 들판이 아니면 마지막 하나만 기억해 뒀다가 보여요
    let o = toasts.find((x) => x.on && x.s === text);
    if (o) { o.left = secs; tog(o.e, 'bye', false); return; }
    o = toasts.find((x) => !x.on) || (toasts[0].left < toasts[1].left ? toasts[0] : toasts[1]);
    o.on = true; o.left = secs; o.s = text; put(o.e, text); tog(o.e, 'bye', false);
    D.toasts.appendChild(o.e); tog(o.e, 'on', true); if (LOUD.on && zoneT > 0) layZone(); // 떠 있던 큰 글은 알림 줄 아래로 비켜요
    anim(o.e, [{ transform: 'translateY(-8px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 240);
  }
  function zone(name) {
    if (!name) return;
    if (cur !== 'field') { zoneQ = name; return; } if (speak(name, {}, 'zone')) return; // 차례가 되면 아래의 banner가 그려요
    const t = q('b', D.zone); put(t, name); zoneT = 1.8; tog(D.zone, 'on', true);
    anim(zoneInk, [{ transform: 'scaleX(.04)', opacity: 0.2 }, { transform: 'scaleX(1)', opacity: 0.92, offset: 0.17 }, { transform: 'scaleX(1)', opacity: 0.92, offset: 0.82 }, { transform: 'scaleX(1)', opacity: 0 }], 1800, { easing: 'ease-out' });
    anim(t, [{ transform: 'translateX(-12px)', opacity: 0 }, { transform: 'translateX(-12px)', opacity: 0, offset: 0.07 }, { transform: 'none', opacity: 1, offset: 0.24 }, { transform: 'none', opacity: 1, offset: 0.82 }, { transform: 'translateX(6px)', opacity: 0 }], 1800, { easing: 'ease-out' });
  }
  function layZone() { // 큰 글의 자리. 임무 줄과 알림 줄 아래, 주인공의 머리 위
    D.zone.style.top = ''; tog(R, 'h-ban', false); zoneY = -1; if (view.portrait) { const H = view.bot0 - view.top0, low = toasts.some((x) => x.on) ? D.toasts.offsetTop + D.toasts.offsetHeight : 0; let y = Math.max(view.top0 + Math.max(4, H / 6 - 43), low, lim.hudB); if (ctx.hero && ctx.hero.root && ctx.cam) { ctx.hero.root.getWorldPosition(_w); _w.y += 1.95; toScreen(_w, ctx.cam, _s); if (!_s.behind) y = Math.min(y, _s.y - 88); } y = Math.round(Math.max(y, view.top0 - 6)); D.zone.style.top = `${y}px`; zoneY = y; painter.low = y + 78; tog(R, 'h-ban', y < Math.max(low, lim.hudB) - 10); } else painter.low = 0;
  }
  // 큰 글: 먹 위에 한 줄, 들판 위쪽 3분의 1 안. 주인공의 머리는 덮지 않아요
  function banner(text, o) {
    if (cur !== 'field') return; const t = q('b', D.zone), ms = o.secs * 1000, e = make('span', '', ''), em = [...text].reduce((n, c) => n + (c.charCodeAt(0) > 255 ? 1.06 : 0.6), 0); t._s = null; t.textContent = ''; e.textContent = o.ask ? text.slice(0, -1) : text; if (o.ask) { const k = make('span', '', '?'); k.style.color = '#ffd54a'; e.append(k); } t.append(e);
    t.style.fontSize = `${Math.min(36, 272 / Math.max(1, em)).toFixed(1)}px`; t.style.color = o.color || ''; layZone();
    zoneT = o.secs; tog(D.zone, 'on', true); anim(zoneInk, [{ transform: 'scaleX(.04)', opacity: 0.2 }, { transform: 'scaleX(1)', opacity: 0.92, offset: 0.14 }, { transform: 'scaleX(1)', opacity: 0.92, offset: 0.85 }, { transform: 'scaleX(1)', opacity: 0 }], ms, { easing: 'ease-out' });
    anim(t, [{ transform: 'translateX(-12px)', opacity: 0 }, { transform: 'none', opacity: 1, offset: 0.16 }, { transform: 'none', opacity: 1, offset: 0.85 }, { transform: 'translateX(6px)', opacity: 0 }], ms, { easing: 'ease-out' });
  }
  painter.big = banner; painter.log = log; painter.busy = () => treas.on || gems.on;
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
    const tb = D.tl.offsetTop + D.tl.offsetHeight, qh = D.qst.offsetHeight; lim.top = D.tl.offsetTop; lim.hudR = Math.max(D.tl.offsetWidth, D.qst.offsetWidth); lim.hudB = qh ? D.qst.offsetTop + qh : tb; // 이름판과 그 아래의 임무 줄
    lim.trL = view.w - 108; lim.trB = lim.top + 46; if ((sr.on || sr.wave) && D.stk.offsetLeft > view.w / 2) lim.trB = D.stk.offsetTop + D.stk.offsetHeight; /* 오른쪽 위의 토스 단추와 연속 처치 숫자 자리 */ lim.bot = D.bot.offsetTop; lim.botL = D.bot.offsetLeft;
    view.top0 = view.portrait ? (bb.on ? D.boss.offsetTop + D.boss.offsetHeight + 16 : tb + 5) : 0; view.bot0 = view.portrait ? lim.bot + (LOUD.on ? (cd.e && cd.e.offsetHeight ? cd.e : D.cmd) : D.next.hidden ? D.cmd : D.next).offsetTop : view.h; // 잠깐 뜨는 알림 줄은 셈하지 않아요. 뜰 때마다 화면이 움직이면 어지러워요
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
      if (o.title !== d.title) { o.title = d.title; o.t.style.color = d.ink || ''; o.t.textContent = d.title || ''; o.w = 0; }
      if (o.sub !== d.sub) { o.sub = d.sub; o.s.textContent = d.sub || ''; o.w = 0; }
      const gd = !!d.gold; if (o.gold !== gd) { o.gold = gd; o.e.classList.toggle('gd', gd); o.w = 0; } // 황금 도적의 이름은 작고 금빛이에요
      const ok = !!d.ok; if (o.ok !== ok) { o.ok = ok; o.e.classList.toggle('ok', ok); }
      if (!o.w) { o.w = o.e.offsetWidth; o.h = o.e.offsetHeight; }
      place(o, _s.x, _s.y - 4, true); tog(o.e, 'un', zoneT > 0 && zoneY >= 0 && o.py < zoneY + 80 && o.py + o.h > zoneY + 6 && o.px < view.w / 2 + 150 && o.px + o.w > view.w / 2 - 150); // 큰 글 밑에서는 숨어요
    }
  }
  // 말풍선은 하나만. 센 적과 싸우거나 붉은 자리가 있으면 안 뜨고, 주인공을 덮으면 바로 걷어요
  const quiet = () => LOUD.on && !!(field('bossBar') || field('red'));
  function covers(o, x, y) { const h = ctx.hero; if (!h || !h.root || !ctx.cam) return false; h.root.getWorldPosition(_w); toScreen(_w, ctx.cam, _s); const hx = _s.x, hb = _s.y; _w.y += 1.9; toScreen(_w, ctx.cam, _s); return x + o.w > hx - 24 && x < hx + 24 && y + o.h > _s.y && y < hb; }
  function bubble(obj, text, secs = 1.4) {
    if (!obj || !text || cur !== 'field' || quiet()) return;
    if (!obj.isObject3D && !obj.isVector3) { obj = obj.head || obj.root; if (!obj) return; } // 인형째 넘겨도 머리를 찾아요
    if (LOUD.on && bubP.some((b) => b.on && b.obj !== obj)) return;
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
    if (!bubN) return; const shy = quiet();
    for (const o of bubP) {
      if (!o.on) continue;
      o.left -= r; if (shy || (LOUD.on && o.px === o.px && covers(o, o.px, o.py))) o.left = 0;
      if (o.left <= 0) { o.on = false; o.obj = null; bubN--; o.e.classList.remove('on'); continue; }
      if (o.obj.isVector3) _w.copy(o.obj); else o.obj.getWorldPosition(_w);
      _w.y += o.off; toScreen(_w, ctx.cam, _s);
      const vis = inView(); if (vis !== o.vis) { o.vis = vis; o.e.style.visibility = vis ? '' : 'hidden'; }
      if (!vis) continue;
      const dim = o.left < 0.18 ? Math.round((o.left / 0.18) * 10) / 10 : 1; if (dim !== o.dim) { o.dim = dim; o.b.style.opacity = dim; }
      place(o, _s.x, _s.y, false);
    }
  }
  // ───────── 비석 화살표 ─────────
  const edge = { e: make('i', 'h-edge'), on: false, at: '' }; D.live.appendChild(edge.e);
  function layEdge() { // 솟은 비석이 화면 밖이면 그쪽 가장자리에서 가리켜요
    const p = field('stone'); let on = false;
    if (p) {
      toScreen(p, ctx.cam, _s); const x0 = 24, x1 = view.w - 24, y0 = (view.portrait ? view.top0 : lim.top) + 62, y1 = (view.portrait ? view.bot0 : view.h) - 40, x = (x0 + x1) / 2, y = (y0 + y1) / 2, k = _s.behind ? -1 : 1, dx = (_s.x - x) * k, dy = (_s.y - y) * k;
      on = _s.behind || _s.x < 6 || _s.x > view.w - 6 || _s.y < y0 - 30 || _s.y > y1 + 20;
      if (on) { const s = Math.min((x1 - x) / Math.max(1, Math.abs(dx)), (y1 - y) / Math.max(1, Math.abs(dy))), at = `translate3d(${Math.round(x + dx * s)}px,${Math.round(y + dy * s)}px,0) rotate(${Math.atan2(dx, -dy).toFixed(2)}rad)`; if (at !== edge.at) { edge.at = at; edge.e.style.transform = at; } }
    }
    if (on !== edge.on) { edge.on = on; tog(edge.e, 'on', on); }
  }
  // ───────── 황금 도적 ─────────
  const thf = { e: make('i', 'h-thf', '<b></b>'), b: null, on: false, at: '', turn: '', k: -1 }, gld = { e: make('div', 'h-gld'), bar: make('div', 'h-gbar', '<i></i>'), f: null, on: false }; thf.b = q('b', thf.e); gld.f = q('i', gld.bar); D.live.append(thf.e); D.live.prepend(gld.e); R.appendChild(gld.bar);
  function layThief() { // 화면 밖이나 가로 화면의 오른쪽 판 뒤에 있는 도적을 가장자리에서 가리키고, 황금 시간의 남은 만큼을 맨 위에 그려요
    const o = field('thief'), g = field('golden') || 0; let on = false;
    if (o) {
      toScreen(o.tip, ctx.cam, _s); const under = !view.portrait && lim.botL > 200 && _s.y > lim.bot, side = under || (!view.portrait && lim.botL > 200 && lim.bot < view.h * 0.6) ? lim.botL : view.w, x0 = 29, x1 = side - 29, y0 = (view.portrait ? view.top0 : lim.top) + 66, y1 = (view.portrait ? view.bot0 : view.h) - 44, x = (x0 + x1) / 2, y = (y0 + y1) / 2, k = _s.behind ? -1 : 1, dx = (_s.x - x) * k, dy = (_s.y - y) * k;
      on = _s.behind || _s.x < 4 || _s.x > (under ? side : view.w) - 4 || _s.y < y0 - 40 || _s.y > y1 + 24;
      if (on) {
        const s = Math.min((x1 - x) / Math.max(1, Math.abs(dx)), (y1 - y) / Math.max(1, Math.abs(dy))), at = `translate3d(${Math.round(x + dx * s)}px,${Math.round(y + dy * s)}px,0)`, turn = `rotate(${Math.atan2(dx, -dy).toFixed(2)}rad)`, left = Math.round(o.k * 100) / 100;
        if (at !== thf.at) { thf.at = at; thf.e.style.transform = at; } if (turn !== thf.turn) { thf.turn = turn; thf.b.style.transform = turn; } if (left !== thf.k) { thf.k = left; thf.e.style.setProperty('--k', left); }
      }
    }
    if (on !== thf.on) { thf.on = on; tog(thf.e, 'on', on); } const lit = g > 0; if (lit !== gld.on) { gld.on = lit; tog(gld.e, 'on', lit); tog(gld.bar, 'on', lit); } if (lit) setX(gld.f, g);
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
    zoneT = 0; tog(D.zone, 'on', false); tog(R, 'h-ban', false);
  }

  // ───────── 다시 쓰기와 모드 ─────────
  let nick = null, jobWas = -1, topWas = -1, jingWas = -1, told = -1; // told: 돌파할 수 있다고 알린 경지
  function news() { // 새 직업은 창이 닫힌 뒤에 알려요. 열린 스테이지는 main.js가 알려요
    if (busy()) return;
    if (qiOpen() && !S.seen.re) { S.seen.re = 1; save(); zone('환생 개방'); log('환생 개방', '상점 > 내공', '#9fdcff'); play('gong', { gain: 0.5 }); }
    if (S.top > 0 && !S.seen.tw) { S.seen.tw = 1; save(); log('무한의 탑 개방', '이동', '#c9b3ff'); } // 첫 보스를 이긴 뒤에 한 번만 알려요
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
    if (jingWas !== S.jing) { const J = jingNow(); put(D.jn, J.name); D.jn.style.color = J.color; dirty = true; if (jingWas >= 0) anim(D.jn, GLOW, 1100, { delay: 300 }); jingWas = S.jing; }
    const jb = jobName(); if (D.jb._s !== jb) { const was = D.jb._s; put(D.jb, jb); if (was) anim(D.jb, GLOW, 1100, { delay: 300 }); }
    const rB = !S.seen.book && S.own.some((v) => v > 0), qi1 = qiOpen(), rQ = qi1 && ((!S.re && canReborn()) || QI_IDS.some((id) => canLearn(id))), rS = !S.seen.shop && S.coin >= boxCost(); // 붉은 점: 도감을 처음 볼 때, 처음 환생할 수 있을 때와 살 내공이 있을 때, 상점을 처음 볼 때
    D.red.hidden = !(rB || (LOUD.on && treas.wait) || offer() || SLOT_IDS.some(canUpGear)); D.redS.hidden = !(rS || rQ); subs.bag.red.book.hidden = !rB; subs.shop.red.qi.hidden = !rQ; if (subs.shop.bar.hidden === qi1) subs.shop.bar.hidden = !qi1; drawFit();
    D.redM.hidden = !(higher() || (S.top > 0 && !S.seen.tower)); // 더 높은 스테이지가 열려 있거나, 무한의 탑을 아직 안 봤어요
    const rK = canBreak(), rM = mateSum() > (S.seen.mt || 0); D.redK.hidden = !(rK || rM); subs.mu.red.mate.hidden = subs.mate.red.mate.hidden = !rM; subs.mate.red.mu.hidden = !rK; if (rK && told !== S.jing) { told = S.jing; log('경지 돌파 가능', '스킬', '#ffd976'); play('gong', { gain: 0.3 }); } // 심득이 다 모였으면 한 번만 알려요
    drawBrews(); drawWave(); stars.draw(); treas.draw(); gems.draw(); souls.draw(); if (quest.draw()) dirty = true;
    drawPower();
    tog(D.auto, 'on', S.auto); const abo = S.auto && S.abo && qiLv('auto') > 0; if (D.abo.hidden === abo) D.abo.hidden = !abo; const sp = qiLv('speed') > 0; if (D.spd.hidden === sp) { D.spd.hidden = !sp; dirty = true; } if (sp) { put(D.spn, `×${speed()}`); tog(D.spd, 'on', speed() > 1); } if (D.auto._p !== S.auto) { D.auto._p = S.auto; D.auto.setAttribute('aria-pressed', S.auto); }
    drawMute(); drawJob(); drawNext(); drawSkills(); drawEq(); news(); cards();
    if (sheet) DRAW[sheet]();
  }
  function mode(m) {
    const was = cur; cur = m; R.dataset.m = m; tog(R, 'h-low', view.low); drawMute();
    if (m !== 'end') hideEnd(); if (m !== 'field') rest.stop();
    if (m === 'title') drawTitle();
    if (m === 'field' || m === 'title') closePick();
    if (m !== 'field') { close(); closeAway(); clearLive(); treas.hide(); gems.hide(); souls.off(); return; }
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
    const r = Math.min(0.1, time.raw > 0 ? time.raw : dt || 0); rest.step(r);
    if ((poll -= r) <= 0) { poll = 0.25; refresh(); }
    if (dirty) measure();
    roll(r); hpBar(r); coolDown(); bossHp(r);
    if (logQ.length && (gearT -= r) <= 0) { gearT = 0.24; log(...logQ.shift()); }
    treas.update(r); gems.update(r); souls.update(r); drawStreak(r); voStep(r); fade(logs, r, 0.3); fade(toasts, r, 0.21);
    if (zoneT > 0 && (zoneT -= r) <= 0) { tog(D.zone, 'on', false); tog(R, 'h-ban', false); }
    if (ctx.cam) {
      if ((plateList && plateList.length) || bubN) ctx.cam.updateMatrixWorld(); // 카메라가 방금 옮겨 간 자리로 맞춰요. 안 그러면 한 박자 늦게 따라와요
      layPlates(); layBubs(r); layEdge(); layThief();
    }
  }

  mode(ctx.mode || 'title');
  return { mode, refresh, toast, log, streak, gear, zone, bubble, voice, plates, relic: (o) => { save(); card('relic', 4.8, (late) => { if (late) o.p = null; treas.got(o); }); }, mix: (p) => card('mix', 3.1, () => gems.mix(p)), climb: (...a) => souls.show(...a), climbOff: () => souls.off(), soulHit: (n) => souls.hit(n), fused: (p) => { souls.fused(p); if (ctx.trial) ctx.trial.fused(p); }, away, end, win, pick, closePick, open, closeAll, get anyOpen() { return !!sheet || awayOn || winOn || endOn; }, get blocking() { return awayOn || winOn || endOn; }, wakeUp: () => rest.stop(), update };
}
