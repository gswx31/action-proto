// 무한의 탑에서 혼을 고르는 카드 셋과, 얹은 혼이 줄지어 앉는 윗줄이에요. 셈은 climb.js에 있어요. 클래스는 cl-로 시작해요.
// screen.js가 CLIMB_CSS를 제 것에 끼워 넣고, makeClimbUi가 돌려준 draw를 1초에 네 번, update를 매 프레임 불러요. 카드를 띄우는 것은 trial_run.js의 offerUp이에요.
// 카드가 떠 있는 동안 들판의 시간은 멎어요. 자동이면 아무도 만지지 않은 지 CLIMB.pick초 뒤에 테두리가 다 차며 저절로 골라요. 이 초는 진짜 시간이라 배속에 짧아지지 않아요.
import { S, view, V, toScreen, clamp } from './core.js';
import { uniqName } from './data.js';
import { UNIQ } from './uniq.js';
import { ELEM, FUSE, signOf, elemOf, mixHas, gemNext, starAt } from './soul.js';
import { CLIMB, rise, rising, climbSay, choose } from './climb.js';
import { pic } from './pics.js';
import { make, put, putH, tog, anim, GOLD } from './ui_kit.js';

const PIPS = `<span class="sl-p">${'<i></i>'.repeat(CLIMB.top)}</span>`, GUARD = 0.28; // GUARD: 카드가 막 떴을 때 잘못 누른 것을 흘려듣는 시간(초)

export const CLIMB_CSS = `
/* 얹은 혼 다섯 자리. 사냥터 이름이 있던 곳에 서요 */
.cl-r{position:absolute;z-index:3;left:calc(var(--sl) + 142px);right:calc(var(--sr) + 100px);top:calc(var(--st) + 8px);display:flex;justify-content:center;gap:4px;height:44px;padding-top:4px;pointer-events:none}
.cl-r[hidden],.h-root:not([data-m=field]) .cl-r,.h-root.boss .cl-r{display:none}
.cl-r>span{flex:0 1 27px;display:grid;justify-items:center;align-content:start;gap:4px}
.cl-r i.s{display:block;width:26px;height:26px;padding:4px;border-radius:50%;background:rgba(14,10,7,.62);box-shadow:inset 0 0 0 1.5px rgba(214,170,92,.4)}
.cl-r i.s svg{display:block;width:100%;height:100%}
.cl-r .on i.s{background:radial-gradient(circle,color-mix(in srgb,var(--ec) 52%,#15110d),#15110d 84%);box-shadow:inset 0 0 0 1.5px var(--ec),0 0 8px color-mix(in srgb,var(--ec) 70%,transparent)}
.cl-r .sl-p{gap:1.5px;height:5px;visibility:hidden}
.cl-r .on .sl-p{visibility:visible}
.cl-r .sl-p i{width:4px;height:4px;box-shadow:0 0 0 .5px rgba(255,214,130,.45)}
.cl-r .sl-p i.on{box-shadow:0 0 4px rgba(255,186,60,.9)}
/* 카드 셋 */
.cl-o{position:absolute;z-index:2;inset:0;pointer-events:auto;touch-action:none;background:radial-gradient(circle at 50% 42%,rgba(8,6,12,.12),rgba(8,6,12,.62) 72%)}
.cl-o[hidden],.h-root:not([data-m=field]) .cl-o{display:none}
.h-root.cl .h-zone,.h-root.cl .h-brs,.h-root.cl .h-logs,.h-root.cl .h-vo,.h-root.cl .h-fit,.h-root.cl .rz-card,.h-root.cl .h-stk,.h-root.cl .h-live{visibility:hidden}
.cl-b{position:absolute;left:0;right:0;display:flex;flex-wrap:wrap;justify-content:center;gap:8px;padding:0 8px}
.cl-c{--ec:#fff;--uc:#fff;position:relative;flex:0 1 128px;min-width:0;max-width:calc((100% - 16px)/3);display:grid;grid-template-rows:72px auto auto auto auto;justify-items:center;padding:9px 5px 9px;color:#f4efe2;text-align:center;background:linear-gradient(180deg,color-mix(in srgb,var(--ec) 30%,#17110c),#17110c 46%,#0f0b08);box-shadow:inset 0 0 0 1.5px color-mix(in srgb,var(--ec) 62%,#2b2013),0 0 0 1px #0a0705,0 7px 18px rgba(0,0,0,.6),0 0 16px color-mix(in srgb,var(--ec) 34%,transparent);border-radius:7px;will-change:transform}
.cl-c[hidden]{display:none}
.cl-c.gift{background:linear-gradient(180deg,#5a4319,#1a130b 52%,#0f0b08);box-shadow:inset 0 0 0 1.5px #ffd976,0 0 0 1px #0a0705,0 7px 18px rgba(0,0,0,.6),0 0 18px rgba(255,205,100,.45)}
.cl-c .cl-s{position:absolute;left:6px;top:6px;width:25px;height:25px;filter:drop-shadow(0 0 5px color-mix(in srgb,var(--ec) 80%,transparent)) drop-shadow(0 1px 1px #000)}
.cl-c .cl-s svg,.cl-c .cl-k svg,.cl-c .cl-m svg{display:block;width:100%;height:100%}
.cl-c .cl-n{position:absolute;right:5px;top:6px;padding:1px 6px 2px;font:700 12px/1.3 var(--fb);color:#fff;background:#2f7d3a;border-radius:3px}
.cl-c .cl-n[hidden]{display:none}
.cl-c .cl-k{width:68px;height:68px;margin-top:5px;padding:3px;border-radius:50%;background:radial-gradient(circle,color-mix(in srgb,var(--uc) 50%,transparent),transparent 70%)}
.cl-c b.t{width:100%;margin-top:4px;overflow:hidden;white-space:nowrap;text-overflow:clip;font:700 16px/1.35 var(--fb);color:var(--uc);text-shadow:0 1px 2px #000}
.cl-c em.w{display:block;width:100%;height:32px;overflow:hidden;font-size:12px;line-height:16px;color:#e9e0cc;white-space:nowrap}
.cl-c p{display:flex;align-items:center;justify-content:center;gap:6px;height:19px;margin-top:3px}
.cl-c p .sl-p{gap:2.5px}
.cl-c p b{font:700 13.5px/1 var(--fb);color:#ffd976;font-variant-numeric:tabular-nums}
.cl-c .sl-p i.up{animation:cl-up .7s ease-in-out infinite alternate}
@keyframes cl-up{from{background:#fff6cf;box-shadow:0 0 0 1px #5a3a08,0 0 10px 2px #ffd24a;transform:rotate(45deg) scale(1.5)}to{transform:rotate(45deg) scale(1)}}
.cl-c .cl-m{display:flex;align-items:center;justify-content:center;gap:3px;width:100%;height:24px;margin-top:4px;border-top:1px solid rgba(214,170,92,.32);padding-top:5px;font:700 15px/1 var(--fh);white-space:nowrap}
.cl-c .cl-m i{flex:none;width:16px;height:16px}
.cl-c .cl-m u{margin-left:3px;text-decoration:none;color:var(--mc);text-shadow:0 1px 2px #000}
.cl-c .cl-m.ask u{font-size:19px;letter-spacing:1px;color:#ffd54a;text-shadow:0 0 9px rgba(255,190,60,.95),0 1px 1px #000;animation:cl-ask 1s ease-in-out infinite alternate}
.cl-c .cl-m small{margin-left:3px;font:700 12px/1 var(--fb);color:#ffd976}
@keyframes cl-ask{from{opacity:.62}to{opacity:1}}
.cl-c>svg.cl-e{position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none}
.cl-e rect{fill:none;stroke:#ffe08a;stroke-width:3;stroke-linecap:round;filter:drop-shadow(0 0 4px #ffb93c)}
.cl-b.five .cl-c{flex-basis:106px;grid-template-rows:54px auto auto auto;padding:7px 4px 8px}
.cl-b.five .cl-k{width:52px;height:52px}
.cl-b.five em.w,.cl-b.five .cl-m i{display:none}
.cl-b.five .cl-m{height:20px;padding-top:4px;margin-top:3px}
@media (orientation:portrait) and (max-height:780px){.h-root.cl .h-qst{visibility:hidden}} /* 낮은 화면에서 카드 다섯이 두 줄이면 임무 줄까지 올라가요 */
@media (max-width:380px){.cl-r{left:calc(var(--sl) + 132px);right:calc(var(--sr) + 92px);gap:2px}.cl-r>span{flex-basis:25px}.cl-r i.s{width:24px;height:24px}.cl-b{gap:6px;padding:0 6px}.cl-c{max-width:calc((100% - 12px)/3);padding:8px 3px 8px}.cl-c b.t{font-size:15px}.cl-c em.w{font-size:11.5px}}
@media (max-width:340px){.cl-r i.s{width:19px;height:19px;padding:3px}.cl-r .sl-p{gap:1px}.cl-r .sl-p i{width:3px;height:3px}.cl-c .cl-m{gap:2px;font-size:13px}.cl-c .cl-m i{width:14px;height:14px}.cl-c .cl-m u,.cl-c .cl-m small{margin-left:1px}}
@media (orientation:portrait) and (max-height:600px){.cl-b.five{gap:4px 6px}.cl-b.five .cl-c{grid-template-rows:38px auto auto auto;padding:4px 3px}.cl-b.five .cl-k{width:36px;height:36px;margin-top:2px}}
@media (orientation:landscape) and (max-width:1300px){.h-root.cl .h-bot,.h-root.cl .h-qst{visibility:hidden;opacity:0}} /* 누운 화면에서는 오른쪽 아래 판이 카드를 덮어서, 고르는 동안만 비켜요 */
@media (orientation:landscape),(min-width:901px){.cl-r{left:calc(var(--sl) + 168px);right:auto;width:190px}}
`;

export function makeClimbUi(U) {
  const { ctx, root: R, q, qa, press, play } = U, hide = (e, v) => { if (e.hidden !== v) e.hidden = v; }, lit = (list, n) => list.forEach((o, k) => tog(o, 'on', k < n));
  // ───────── 윗줄 ─────────
  const row = make('div', 'cl-r', `<span><i class="s"></i>${PIPS}</span>`.repeat(CLIMB.slots)); row.hidden = true; q('.h-bot').before(row);
  const seats = [...row.children].map((e) => ({ e, s: q('.s', e), p: qa('.sl-p i', e), at: 0, was: -1 }));
  function draw() {
    hide(row, !rising()); if (row.hidden) return;
    seats.forEach((o, n) => { const h = rise.held[n]; tog(o.e, 'on', !!h); if (!h) { putH(o.s, ''); o.was = -1; return; } const e = elemOf(h.i); putH(o.s, signOf(e)); if (o.ec !== e) { o.ec = e; o.e.style.setProperty('--ec', ELEM[e].c); } lit(o.p, h.star); o.was = h.star; });
  }
  const beat = (o, k, ms) => { const now = performance.now(); if (now < o.at || view.rest) return; o.at = now + ms * 0.8; anim(o.s, [{ transform: 'none' }, { transform: `scale(${k})`, filter: 'brightness(1.9)', offset: 0.3 }, { transform: 'none' }], ms); };
  function hit(n) { const o = seats[n]; if (o && !row.hidden) beat(o, 1.14, 260); } // n째 혼이 터졌어요
  function fused(p) { if (row.hidden) return; const f = FUSE[p]; rise.held.forEach((h, n) => { const e = elemOf(h.i), o = seats[n]; if (o && (e === f.a || e === f.b)) { o.at = 0; beat(o, 1.42, 420); } }); } // 합일이 터지면 그 두 기운이 번쩍여요

  // ───────── 카드 ─────────
  const over = make('div', 'cl-o', '<div class="cl-b"></div>'), box = q('.cl-b', over); over.hidden = true; q('.h-bot').before(over);
  const cards = Array.from({ length: CLIMB.slots }, (_, n) => {
    const e = make('button', 'h-b cl-c', `<i class="cl-k"></i><b class="t"></b><em class="w"></em><p>${PIPS}<b></b></p><span class="cl-m"></span><i class="cl-s"></i><small class="cl-n" hidden>신규</small><svg class="cl-e" aria-hidden="true"><rect x="1.500" y="1.500" rx="6" pathLength="100" stroke-dasharray="0 200"/></svg>`); e.type = 'button'; e.hidden = true; box.append(e); press(e, () => pick(n), true);
    return { e, k: q('.cl-k', e), t: q('b.t', e), w: q('.w', e), p: qa('.sl-p i', e), pct: q('p b', e), m: q('.cl-m', e), s: q('.cl-s', e), n: q('.cl-n', e), r: q('rect', e) };
  });
  const big = q('.sl-m'); let list = [], done = null, auto = -1, t = 0, age = 0, left = 0, late = null; const at = V(), px = { x: 0, y: 0 }; // late: 처음 본 합일의 이름이 떠 있는 동안 기다리는 카드
  function face(o, c) { // 카드 한 장
    const u = UNIQ[c.i], e = elemOf(c.i), say = climbSay(c.i, c.star), own = S.uq[c.i] > 0; o.e.style.setProperty('--ec', ELEM[e].c); o.e.style.setProperty('--uc', u.c);
    putH(o.k, pic('sword', 0, S.way, c.i)); put(o.t, uniqName(c.i)); putH(o.s, signOf(e)); hide(o.n, own); tog(o.e, 'gift', !!c.gift);
    putH(o.w, `${say.when}<br>${say.name}`); o.r.setAttribute('stroke-dasharray', '0 200');
    if (c.gift) { // 집으로 가져갈 것: 별은 모아 둔 별, 숫자는 다음 별까지 모은 수
      const was = own ? starAt(S.us[c.i]) : 0, now = own ? starAt(S.us[c.i] + 1) : 0; lit(o.p, now); o.p.forEach((x, k) => tog(x, 'up', k >= was && k < now)); const g = own && gemNext(c.i); put(o.pct, g ? (now > was ? '승급' : `${g.n + 1}/${g.to}`) : ''); o.m.className = 'cl-m'; putH(o.m, '<u style="--mc:#ffd976">영구 획득</u>'); return;
    }
    lit(o.p, c.star); o.p.forEach((x, k) => tog(x, 'up', c.up && k >= c.from && k < c.star)); put(o.pct, say.pct);
    const p = c.born.length ? c.born[0] : -1, ask = p >= 0 && !mixHas(p); o.m.className = `cl-m${ask ? ' ask' : ''}`; if (p < 0) { putH(o.m, c.up ? '<u style="--mc:#ffd976">승급</u>' : ''); return; }
    const f = FUSE[p]; putH(o.m, `<i>${signOf(f.a === e ? f.a : f.b)}</i><i>${signOf(f.a === e ? f.b : f.a)}</i><u style="--mc:${f.c}">${ask ? '???' : f.n}</u>${c.born.length > 1 ? `<small>+${c.born.length - 1}</small>` : ''}`);
  }
  const hero = () => { if (!ctx.hero || !ctx.cam) return { x: view.w / 2, y: view.h * 0.42 }; at.copy(ctx.hero.root.position); at.y += 1; toScreen(at, ctx.cam, px); return px; };
  let seen = ''; // 카드를 놓은 때의 화면 크기. 눕히거나 세우면 다시 놓아요
  function place() { seen = `${view.w}|${view.h}`; const bot = view.portrait ? view.bot0 - 14 : view.h - 20, top = view.portrait ? view.top0 + 6 : 10, H = box.offsetHeight; box.style.top = `${Math.round(Math.max(top, Math.min(bot - H, top + (bot - top - H) * 0.72)))}px`; }
  function show(cs, fn) { // trial_run.js의 offerUp이 불러요
    off(); list = cs; done = fn; auto = choose(cs); t = age = 0; draw(); tog(box, 'five', cs.length > 3); cards.forEach((o, n) => { hide(o.e, !cs[n]); if (cs[n]) face(o, cs[n]); });
    hide(over, false); tog(R, 'cl', true); place(); if (view.rest) return;
    const h = hero(); cards.forEach((o, n) => { if (!cs[n]) return; const b = o.e.getBoundingClientRect(), x = h.x - b.left - b.width / 2, y = h.y - b.top - b.height / 2; anim(o.e, [{ transform: `translate(${x}px,${y}px) scale(.08) rotate(${(n - 1) * 24}deg)`, opacity: 0, filter: 'brightness(4)' }, { transform: `translate(0,-14px) scale(1.05)`, opacity: 1, filter: 'brightness(1.5)', offset: 0.7 }, { transform: 'none', opacity: 1, filter: 'none' }], 460, { delay: n * 65, fill: 'backwards' }); });
  }
  function off() { list = []; done = null; auto = -1; left = 0; hide(over, true); tog(R, 'cl', false); }
  function pick(n) { // 골랐어요. 고른 카드는 윗줄의 제 자리로 날아가고 나머지는 흩어져요
    const c = list[n], fn = done; if (!c || !fn || age < GUARD) return; done = null; auto = -1; const k = fn(c), o = cards[n]; play(c.up ? 'level' : 'link', { gain: 0.55, rate: c.up ? 1.25 : 1.1 }); if (view.rest) { off(); draw(); return; }
    draw(); const seat = seats[k], a = o.e.getBoundingClientRect(), b = (seat ? seat.s : row).getBoundingClientRect(), x = b.left + b.width / 2 - a.left - a.width / 2, y = b.top + b.height / 2 - a.top - a.height / 2;
    anim(o.e, [{ transform: 'none', filter: 'brightness(1)' }, { transform: 'scale(1.13)', filter: 'brightness(2.2)', offset: 0.34 }, { transform: `translate(${x}px,${y}px) scale(.12)`, filter: 'brightness(3)', opacity: 0.9 }], 430, { fill: 'forwards' });
    cards.forEach((w, j) => { if (j !== n && list[j]) anim(w.e, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translate(${(j - n) * 22}px,26px) scale(.86)` }], 220, { fill: 'forwards' }); });
    if (seat) anim(seat.e, [{ transform: 'scale(.4)', opacity: 0 }, { transform: 'scale(1.7)', opacity: 1, filter: 'brightness(2.4)', offset: 0.5 }, { transform: 'none', filter: 'none' }], 420, { delay: 380, fill: 'backwards' }); left = 0.44;
  }
  function calm() { for (const o of cards) if (o.e.getAnimations) o.e.getAnimations().forEach((a) => a.cancel()); }
  window.addEventListener('pointerdown', () => { if (done) { t = 0; } }, { capture: true, passive: true }); // 만지는 동안에는 저절로 고르지 않아요
  function update(r) {
    if (late && (big.hidden || view.rest)) open(late); if (over.hidden) return; if (seen !== `${view.w}|${view.h}`) { place(); size(); } if (left > 0) { if ((left -= r) <= 0) { off(); calm(); } return; } if (!done) return; age += r;
    if (ctx.ui && ctx.ui.anyOpen) { t = 0; return; } const on = S.auto || view.rest, to = view.rest ? CLIMB.zz : CLIMB.pick; t = on ? t + r : 0;
    cards.forEach((o, n) => { const k = n === auto && on ? clamp(t / to, 0, 1) * 100 : 0; if (o.fill !== k) { o.fill = k; o.r.setAttribute('stroke-dasharray', `${k} 200`); } }); if (on && t >= to) pick(auto);
  }
  const open = (a) => { late = null; calm(); show(...a); size(); };
  const size = () => cards.forEach((o) => { const w = o.e.clientWidth, h = o.e.clientHeight; if (w) { o.r.setAttribute('width', w - 3); o.r.setAttribute('height', h - 3); } });
  return { draw, hit, fused, show: (...a) => { if (big && !big.hidden && !view.rest) late = a; else open(a); }, off: () => { late = null; off(); calm(); draw(); }, update };
}
