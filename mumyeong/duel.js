// 대결: 이름난 고수와 1대1 턴 대결. 내 차례에는 초식을 고르고, 상대 차례에는 칼이 닿는 순간 눌러 받아쳐요.
import { S, save, time, view, clamp, lerp, rnd, rint, chance, ease, angDiff, toScreen, V, buzz, report, fmtNum, track, pf, hasPf, TAU } from './core.js';
import { MASTERS, GRADE, SLOT_NAME, WAYS, takeWay, heroStats, masterTitle, givePrize, fullName } from './data.js';
import { MU, KIND_NAME, TAGS, cur, powOf, simPow, lvOf, needOf, opt, optText, buildName } from './mu.js';

// ───────── 숫자(해 보고 고치는 곳) ─────────
// 시간은 초, 0은 칼이 닿는 순간이에요
export const N = {
  gap: 3.15, // 두 사람 사이(m)
  perfect: [-0.11, 0.05], good: [-0.25, 0.08], // 받아치기, 막기로 쳐 주는 때
  lock: 0.28, // 헛손질하면 잠깐 못 눌러요
  counter: 0.35, goodCut: 0.4, breathCut: 0.5, breathWide: 1.35, breakMul: 1.5,
  crit: 0.6, critWin: [-0.14, 0.12], // 베기 급소: 닿는 순간 한 번 더 누르면
  absorb: { tick: 0.09, dmg: 0.075, heal: 1.4, free: [0.95, 1.65], warn: 0.28, hurt: 0.55, cool: 3 },
  yeon: { secs: 2.5, gap: 0.085, dmg: 0.4, end: 1.4, idle: 0.4, max: 22 },
  bal: { secs: 2.9, gap: 0.2, dmg: 0.85, idle: 0.62, max: 9, px: 46 },
  jang: { n: 3, close: 0.72, perfect: 0.09, good: 0.2, dmg: [1, 1.8, 2.7], burst: 2.6 }, // burst: 두른 강기를 터뜨릴 때 곱해요
  samyeon: { dmg: 0.46, crit: 0.34, gap: 0.3 }, dokjang: { dmg: 0.5, psn: 5 }, geup: { dmg: 2.1, graze: 0.65, wind: 0.46, win: [-0.08, 0.06] },
  jeom: { dmg: 0.4, slow: 1.35, weak: 0.7 }, hosin: 0.22, sarang: { k: 2.4, wide: 1.35 }, ungi: 0.06, tonap: 0.03,
  feel: { // 맞는 순간의 손맛. k: 얼마나 느려지나, stop: 멈칫(초), push: 밀리는 거리(m), zoom: 화면이 당겨지는 만큼(도)
    hit: { k: 0.05, stop: 0.055, push: 0.17, zoom: 1.5, shake: 0.022 }, big: { k: 0.04, stop: 0.1, push: 0.32, zoom: 2.8, shake: 0.05 }, gi: { k: 0.2, stop: 0.018, push: 0.07, zoom: 0.5, shake: 0.014 },
  },
  psn: { dmg: 0.1, keep: 0.75, per: 0.6 }, // 독 하나가 한 합에 깎는 양, 합마다 남는 비율, 만독심법이 벨 때마다 쌓는 양
};
const jo = (w, a, b) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return w + (c >= 0 && c < 11172 && c % 28 ? a : b); };
const REACH = { club: 1.12, sickle: 1.02, sickles: 1.0, spear: 1.6, dao: 1.2, maul: 1.3, sword: 1.18, none: 0.9 };
const STOP = { stop: true };

const CSS = `
.d-wrap{position:absolute;inset:0;display:none;pointer-events:none;font-family:var(--fb);color:var(--pap);overflow:hidden}
.d-wrap.on{display:block}
.d-wrap button{font-family:var(--fb);touch-action:none;-webkit-tap-highlight-color:transparent}
.d-top{position:absolute;left:calc(var(--sl) + 12px);right:calc(var(--sr) + 12px);top:calc(var(--st) + 8px);transition:opacity .3s}
.d-nm{height:40px;margin-right:var(--tw);display:flex;align-items:baseline;gap:7px;white-space:nowrap;overflow:hidden;text-shadow:0 1px 5px rgba(0,0,0,.85)}
.d-nm small{font-size:15px;opacity:.88}.d-nm b{font:400 27px/40px var(--fh)}.d-nm i{font-style:normal;font-size:14px;color:var(--gold)}
.d-bar{position:relative;height:13px;margin-top:6px;background:rgba(20,15,11,.74);box-shadow:inset 0 0 0 1px rgba(217,169,78,.6);clip-path:polygon(7px 0,calc(100% - 7px) 0,100% 50%,calc(100% - 7px) 100%,7px 100%,0 50%)}
.d-bar u,.d-bar i{position:absolute;inset:2px;transform-origin:left;display:block}
.d-bar u{background:#f0dcae;opacity:.75;transition:transform .5s .18s ease-out}
.d-bar s{position:absolute;inset:2px 2px 45%;transform-origin:left;background:linear-gradient(#d8f0ff,#6fb4e6);transform:scaleX(0);transition:transform .2s}
.d-fb i{background:linear-gradient(#d4583f,#96291d)}.d-mb i{background:linear-gradient(#a9cf7e,#5c8b3d)}
.d-row{display:flex;align-items:center;gap:8px;margin-top:8px;min-height:40px}
.d-st{flex:1;font-size:15px;text-shadow:0 1px 4px #000}.d-st em{font-style:normal;color:#ffd98a}.d-st em.g{display:inline-block;margin-right:4px;padding:1px 8px;background:rgba(38,66,24,.85);color:#c9f29a}
.d-mini{pointer-events:auto;height:40px;padding:0 13px;font-size:14px;color:var(--pap);background:rgba(23,18,13,.72);border:1px solid rgba(241,230,205,.28);border-radius:3px}
.d-mini.on{border-color:var(--gold);color:#ffdf9c}
.d-hint{position:absolute;left:50%;top:calc(var(--st) + 150px);transform:translate(-50%,-8px);opacity:0;transition:opacity .15s,transform .15s;padding:9px 20px;background:rgba(23,18,13,.82);border:1px solid rgba(181,64,47,.8);font-size:18px;white-space:nowrap;clip-path:polygon(10px 0,100% 0,100% calc(100% - 10px),calc(100% - 10px) 100%,0 100%,0 10px)}
.d-hint.on{opacity:1;transform:translate(-50%,0)}
.d-hint span{display:inline-block;width:9px;height:9px;margin-left:7px;border-radius:50%;background:#e9d8b0;vertical-align:1px}.d-hint span.p{background:#ffc64a;box-shadow:0 0 8px #ffc64a}.d-hint span.g{background:#8fa9b8}.d-hint span.x{background:#8c2f22}
.d-ring{position:absolute;left:0;top:0;width:92px;height:92px;margin:-46px 0 0 -46px;border-radius:50%;border:4px solid #f7e8c4;box-shadow:0 0 0 1px rgba(0,0,0,.45),inset 0 0 0 1px rgba(0,0,0,.4);opacity:0;will-change:transform,opacity}
.d-ring.hot{border-color:#ffc64a;box-shadow:0 0 14px #ffb52e,inset 0 0 10px rgba(255,181,46,.7)}
.d-tgt{position:absolute;left:0;top:0;width:92px;height:92px;margin:-46px 0 0 -46px;border-radius:50%;border:2px solid rgba(255,240,205,.75);background:rgba(20,14,9,.22);opacity:0;transition:opacity .12s}
.d-combo{position:absolute;right:calc(var(--sr) + 18px);top:36%;font:400 54px/1 var(--fh);color:#ffe2a6;text-shadow:0 2px 0 #3b1f0b,0 0 14px rgba(255,170,60,.7);opacity:0;transition:opacity .25s;text-align:right}
.d-combo small{display:block;font-size:20px;margin-top:4px}.d-combo.on{opacity:1}
.d-cue{position:absolute;left:50%;bottom:calc(var(--sb) + 46px);transform:translateX(-50%);text-align:center;opacity:0;transition:opacity .15s;width:min(320px,80vw)}
.d-cue.on{opacity:1}.d-cue b{font:400 33px/1.2 var(--fh);color:#ffe9bb;text-shadow:0 2px 8px #000,0 0 3px #000}
.d-cue i{display:block;height:7px;margin-top:9px;background:rgba(20,15,11,.7);box-shadow:inset 0 0 0 1px rgba(217,169,78,.6)}.d-cue u{display:block;height:100%;background:var(--gold);transform-origin:left}
.d-me{position:absolute;left:calc(var(--sl) + 12px);right:calc(var(--sr) + 12px);bottom:calc(var(--sb) + 126px);display:flex;align-items:center;gap:10px;max-width:460px;margin:0 auto}
.d-me .d-bar{flex:1;margin:0;height:15px}.d-hpn{font-style:normal;font-size:14px;min-width:78px;text-align:right;text-shadow:0 1px 4px #000}
.d-pips{display:flex;gap:6px}.d-pips i{width:19px;height:19px;transform:rotate(45deg);background:rgba(20,15,11,.74);box-shadow:inset 0 0 0 1px rgba(217,169,78,.75);transition:background .15s,box-shadow .15s}
.d-pips i.on{background:radial-gradient(#fff1c4,#ffb52e);box-shadow:0 0 10px #ffab2e}
.d-cards{position:absolute;left:50%;bottom:calc(var(--sb) + 14px);width:min(460px,calc(100vw - 20px));transform:translate(-50%,0);display:grid;grid-template-columns:repeat(3,1fr);gap:8px;transition:transform .2s ease-out,opacity .15s}
.d-cards.off{transform:translate(-50%,150px);opacity:0}.d-cards.off *{pointer-events:none!important}
.d-card{pointer-events:auto;height:100px;padding:8px 4px 6px;color:var(--pap);border:0;background:linear-gradient(160deg,#3a2c20,#17120d 70%);box-shadow:inset 0 0 0 1px rgba(217,169,78,.55);clip-path:polygon(11px 0,100% 0,100% calc(100% - 11px),calc(100% - 11px) 100%,0 100%,0 11px);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px}
.d-card svg{width:38px;height:22px;color:#e9c987}.d-card b{font:400 23px/1.1 var(--fh);white-space:nowrap}.d-card.long b{font-size:19px;letter-spacing:-.5px}.d-card span{font-size:13px;opacity:.85;line-height:1.25;letter-spacing:-.3px}
.d-card:active,.d-rush:active{filter:brightness(1.3)}.d-card.no{filter:grayscale(.8);opacity:.5}.d-card.hide{visibility:hidden}
.d-rush{pointer-events:auto;grid-column:1/-1;height:64px;border:0;color:#24170a;background:linear-gradient(100deg,#b8791f,#ffd37a 48%,#b8791f);clip-path:polygon(14px 0,100% 0,calc(100% - 14px) 100%,0 100%);display:none;align-items:center;justify-content:center;gap:12px;animation:dRush 1s ease-in-out infinite alternate}
.d-rush.on{display:flex}.d-rush b{font:400 28px/1 var(--fh)}.d-rush span{font-size:14px;text-align:left}
@keyframes dRush{from{filter:brightness(.96)}to{filter:brightness(1.16)}}
.d-bub{position:absolute;left:0;top:0;max-width:210px;padding:8px 13px;background:var(--pap);color:var(--ink);font-size:15px;line-height:1.35;border-radius:12px;opacity:0;transition:opacity .15s;white-space:normal;word-break:keep-all}
.d-bub.on{opacity:1}
.d-say{position:absolute;left:50%;bottom:calc(var(--sb) + 22px);transform:translate(-50%,12px);width:min(460px,calc(100vw - 24px));padding:20px 20px 18px;background:rgba(23,18,13,.93);box-shadow:inset 0 0 0 1px rgba(217,169,78,.65),inset 0 0 0 4px rgba(23,18,13,1),inset 0 0 0 5px rgba(217,169,78,.28);opacity:0;transition:opacity .18s,transform .18s;word-break:keep-all}
.d-say.on{opacity:1;transform:translate(-50%,0)}.d-say b{position:absolute;left:16px;top:-17px;padding:3px 13px;font:400 19px/1.4 var(--fh);background:var(--seal);color:#fff3da}.d-say p{margin:0;font-size:18px;line-height:1.55}
.d-say i{position:absolute;right:14px;bottom:9px;width:9px;height:9px;border-right:2px solid var(--gold);border-bottom:2px solid var(--gold);transform:rotate(45deg);animation:dNext .7s infinite alternate}@keyframes dNext{to{transform:translateY(3px) rotate(45deg)}}
.d-intro{position:absolute;left:calc(var(--sl) + 22px);top:calc(var(--st) + 84px);writing-mode:vertical-rl;font-family:var(--fh);text-shadow:0 2px 10px #000,0 0 3px #000;opacity:0;transform:translateX(-26px);transition:opacity .3s,transform .45s cubic-bezier(.2,.9,.3,1)}
.d-intro.on{opacity:1;transform:none}.d-intro small{font-size:25px;letter-spacing:3px;color:#ffd98a}.d-intro b{font-weight:400;font-size:62px;letter-spacing:4px;line-height:1.05}
.d-teach{position:absolute;left:0;right:0;top:30%;text-align:center;opacity:0;transition:opacity .12s;word-break:keep-all}.d-teach.on{opacity:1}
.d-teach b{display:block;font:400 42px/1.2 var(--fh);color:#ffe9bb;text-shadow:0 2px 10px #000,0 0 4px #000;animation:dTeach .45s ease-in-out infinite alternate}.d-teach span{display:block;margin-top:6px;font-size:17px;text-shadow:0 1px 6px #000,0 0 3px #000}@keyframes dTeach{to{transform:scale(1.07)}}
.d-end{position:absolute;inset:0;display:none;overflow-y:auto;padding:12px 0;background:rgba(12,9,7,.42)}.d-end.on{display:flex;animation:dIn .25s}
@keyframes dIn{from{opacity:0}}
.d-paper{pointer-events:auto;position:relative;margin:auto;width:min(372px,calc(100vw - 32px));padding:30px 22px 20px;text-align:center;color:var(--ink);background:linear-gradient(#f6edd8,#e9dbbb);box-shadow:0 14px 40px rgba(0,0,0,.55),inset 0 0 0 1px #b99a5e,inset 0 0 0 6px #f3e8cf,inset 0 0 0 7px rgba(185,154,94,.5);word-break:keep-all;animation:dPop .35s cubic-bezier(.2,1.3,.4,1)}
@keyframes dPop{from{transform:scale(.86) translateY(14px)}}
.d-paper h3{margin:0 0 4px;font-weight:400;font-size:16px;color:#7a6445}.d-nick{display:block;font:400 50px/1.15 var(--fh);margin:2px 0 6px}.d-paper p{margin:5px 0;font-size:16px;line-height:1.5}
.d-seal{position:absolute;right:18px;top:16px;width:54px;height:54px;background:var(--seal);color:#fff0d2;font:400 33px/54px var(--fh);transform:rotate(7deg);animation:dSeal .3s .25s both cubic-bezier(.3,1.5,.5,1)}@keyframes dSeal{from{opacity:0;transform:scale(2) rotate(-8deg)}}
.d-got{margin:12px 0 2px;padding:0;list-style:none;text-align:left}.d-got li{padding:9px 4px;border-top:1px dashed rgba(122,100,69,.5);font-size:16px;line-height:1.4}.d-got li em{font-style:normal;font-size:14px;color:#8a7250;display:block}
.d-btns{display:flex;gap:9px;margin-top:16px}.d-btns button{flex:1;height:52px;border:0;font-size:17px;color:#fff2d6;background:#2c2119;box-shadow:inset 0 0 0 1px rgba(217,169,78,.7);clip-path:polygon(9px 0,100% 0,100% calc(100% - 9px),calc(100% - 9px) 100%,0 100%,0 9px)}.d-btns button.sub{background:transparent;color:var(--ink);box-shadow:inset 0 0 0 1px #a5895a}.d-btns button:active{filter:brightness(1.25)}
.d-nick.sm{font-size:36px}.d-ways{display:grid;gap:8px;margin:12px 0 8px}
.d-way{display:flex;align-items:center;gap:12px;width:100%;min-height:84px;padding:10px 12px 10px 16px;border:0;text-align:left;color:#fff2d6;background:linear-gradient(90deg,var(--wc) 0 5px,rgba(0,0,0,0) 5px),linear-gradient(110deg,#3d2f22,#17120d 78%);box-shadow:inset 0 0 0 1px rgba(217,169,78,.5);clip-path:polygon(0 0,100% 0,100% calc(100% - 11px),calc(100% - 11px) 100%,0 100%)}
.d-way svg{flex:none;width:46px;height:28px;color:var(--wc)}.d-way b{display:block;font:400 22px/1.25 var(--fh);color:var(--wc)}.d-way em{display:block;margin-top:2px;font-style:normal;font-size:14.5px;line-height:1.38}.d-way i{display:block;margin-top:3px;font-style:normal;font-size:13px;opacity:.72}.d-way:active{filter:brightness(1.3)}
@media (orientation:landscape) and (max-height:560px){.d-paper.ways{width:min(780px,calc(100vw - 40px));padding:16px 20px 12px}.d-ways{grid-template-columns:repeat(3,1fr)}}
@media (max-height:640px){.d-hint{top:calc(var(--st) + 118px)}.d-me{bottom:calc(var(--sb) + 104px)}.d-card{height:80px}.d-card svg{display:none}.d-rush{height:52px}.d-intro b{font-size:44px}.d-paper{padding:20px 18px 14px}.d-nick{font-size:38px}}
@media (max-width:350px){.d-card span{font-size:12px}.d-nm b{font-size:23px}.d-nm small{font-size:13px}.d-mini{padding:0 9px}}
`;
const HTML = `
<div class="d-top"><div class="d-nm"><small></small><b></b><i></i></div><div class="d-bar d-fb"><u></u><i></i></div>
<div class="d-row"><span class="d-st"></span><button type="button" class="d-mini d-auto">맡기기</button><button type="button" class="d-mini d-quit">물러나기</button></div></div>
<div class="d-hint"></div><div class="d-tgt"></div><div class="d-combo"></div>
<div class="d-me"><div class="d-pips"><i></i><i></i><i></i></div><div class="d-bar d-mb"><u></u><i></i><s></s></div><em class="d-hpn"></em></div>
<div class="d-cue"><b></b><i><u></u></i></div>
<div class="d-cards off">
<button type="button" class="d-rush" data-c="rush"><b>몰아치기</b><span></span></button>
<button type="button" class="d-card" data-c="slash"><svg viewBox="0 0 40 24"><path d="M2 21C16 20 30 11 38 2c-3 11-15 21-36 19z" fill="currentColor"/></svg><b>베기</b><span>내공 하나를 모아요</span></button>
<button type="button" class="d-card" data-c="a"></button>
<button type="button" class="d-card" data-c="b"></button>
</div>
<div class="d-bub"></div><div class="d-intro"><b></b><small></small></div><div class="d-teach"><b></b><span></span></div>
<div class="d-say"><b></b><p></p><i></i></div><div class="d-end"></div>`;

export function makeDuel(ctx) {
  const style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);
  const el = document.createElement('div'); el.className = 'd-wrap'; el.innerHTML = HTML; ctx.root.appendChild(el);
  const $ = (q) => el.querySelector(q);
  const dom = { top: $('.d-top'), nick: $('.d-nm small'), name: $('.d-nm b'), lv: $('.d-nm i'), fu: $('.d-fb u'), fi: $('.d-fb i'), st: $('.d-st'), auto: $('.d-auto'), quit: $('.d-quit'), hint: $('.d-hint'), tgt: $('.d-tgt'), combo: $('.d-combo'), me: $('.d-me'), pips: [...el.querySelectorAll('.d-pips i')], mu: $('.d-mb u'), mi: $('.d-mb i'), hpn: $('.d-hpn'), cue: $('.d-cue'), cueB: $('.d-cue b'), cueU: $('.d-cue u'), cards: $('.d-cards'), rush: $('.d-rush'), rushN: $('.d-rush b'), rushT: $('.d-rush span'), ms: $('.d-mb s'), bub: $('.d-bub'), intro: $('.d-intro'), teach: $('.d-teach'), say: $('.d-say'), sayN: $('.d-say b'), sayP: $('.d-say p'), end: $('.d-end') };
  const card = {}; el.querySelectorAll('[data-c]').forEach((b) => { card[b.dataset.c] = b; });
  const ringEls = []; for (let i = 0; i < 6; i++) { const r = document.createElement('div'); r.className = 'd-ring'; el.insertBefore(r, dom.combo); ringEls.push({ el: r, ring: null }); }

  // ───────── 상태 ─────────
  let on = false, gen = 0, clock = 0, frameAt = 0, phase = 'none', cs = 'base', csK = 5;
  let who = null, D = null, foe = null, me = null, st = null, fHp = 1, fMax = 1, mHp = 1, mMax = 1;
  let ids = ['slash', 'heup', 'ungi'], cools = {}, psn = 0, shd = 0, stance = 0, slowed = 0, chain = 0, rushP = 1; // 카드 셋, 쉬는 합, 상대에게 쌓인 독, 내 강기, 사량발천근, 점혈, 이어 받아친 수, 절기 세기
  let pips = 0, round = 0, broke = 0, breath = false, half = false, dead = false, meDead = false, lastMove = -1, held = false, armedAt = 0, lockT = 0, stats = null, t0 = 0;
  let hits = [], crits = [], rush = null, teach = null, picker = null, tapper = null, ender = null, loopSnd = null, aura = null, bubT = 0, cueEnd = 0, cueLen = 1, cueOn = false;
  const waits = [], cues = [], moves = new Map(), home = { fx: 0, fz: 0, hx: 0, hz: 0 };
  let faceMe = null; // 숫자면 그쪽을 봐요. null이면 상대를 봐요
  const a = V(), b = V(), c = V(), scr = {};
  const C = { x: 0, y: 2, z: 5, tx: 0, ty: 1, tz: 0, fov: 44 }, sway = { x: 0, y: 0 };
  const auto = () => S.duelAuto;
  const snd = (n, o) => ctx.snd && ctx.snd.play(n, o);

  // ───────── 게임 시각으로 기다리기 ─────────
  const until = (t) => new Promise((ok, no) => { waits.push({ t, ok, no }); });
  const wait = (s) => until(clock + s);
  const at = (t, f) => { cues.push({ t, f }); };
  const tapOr = (secs) => new Promise((ok, no) => { const t = { ok, no }; tapper = t; at(clock + secs, () => { if (tapper === t) { tapper = null; ok(false); } }); });
  function cancel() {
    gen++; cues.length = 0; hits = []; crits = []; rush = null; teach = null; moves.clear();
    for (const w of waits.splice(0)) w.no(STOP);
    for (const p of [picker, tapper, ender]) if (p) p.no(STOP);
    picker = tapper = ender = null; hushLoop(); stopAura(); clearRings(); time.slow(1, 0);
  }
  function hushLoop() { if (loopSnd) { loopSnd.stop(); loopSnd = null; } }
  function startLoop(name) { hushLoop(); loopSnd = ctx.snd && ctx.snd.loop ? ctx.snd.loop(name) : null; }
  function stopAura() { if (aura) { aura.stop(); aura = null; } }

  // ───────── 화면 조각 ─────────
  const scaleX = (n, k) => { n.style.transform = `scaleX(${clamp(k, 0, 1).toFixed(4)})`; };
  function bars() {
    scaleX(dom.fi, fHp / fMax); scaleX(dom.fu, fHp / fMax); scaleX(dom.mi, mHp / mMax); scaleX(dom.mu, mHp / mMax);
    scaleX(dom.ms, shd / mMax); dom.hpn.textContent = shd >= 1 ? `${fmtNum(Math.ceil(mHp))} +${fmtNum(shd)}` : `${fmtNum(Math.ceil(mHp))} / ${fmtNum(mMax)}`; dom.pips.forEach((p, i) => p.classList.toggle('on', i < pips));
    ctx.heroHp = mHp;
  }
  function state() {
    const t = broke > 0 ? '상대가 비틀거려요. 지금 치면 1.5배' : stance ? '받아치면 몇 배로 돌려줘요' : slowed ? '상대 혈도가 막혔어요' : breath ? '숨을 골랐어요' : '';
    dom.st.innerHTML = `${round}합 ${psn >= 1 ? `<em class="g">독 ${Math.round(psn)}</em>` : ''}${t ? `<em>${t}</em>` : ''}`;
  }
  function addPip(n) { const p = pips; pips = Math.min(3, pips + n); if (pips > p) { bars(); if (pips === 3) snd('level', { gain: 0.7 }); } }
  function hint(m) { dom.hint.innerHTML = ''; dom.hint.append(m.say); for (const h of hits) { const s = document.createElement('span'); dom.hint.append(s); h.dot = s; } dom.hint.classList.add('on'); }
  function cue(text, secs) { dom.cueB.textContent = text; cueLen = secs; cueEnd = clock + secs; cueOn = true; dom.cue.classList.add('on'); }
  function cueOff() { cueOn = false; dom.cue.classList.remove('on'); }
  function combo(n) { if (!n) { dom.combo.classList.remove('on'); return; } dom.combo.innerHTML = `${n}<small>연격</small>`; dom.combo.classList.add('on'); dom.combo.animate([{ transform: 'scale(1.3)' }, { transform: 'scale(1)' }], 120); }
  function say(name, text) { dom.sayN.textContent = name; dom.sayP.textContent = text; dom.say.classList.add('on'); }
  function hush() { dom.say.classList.remove('on'); }
  function bubble(text, secs = 1.8) { dom.bub.textContent = text; dom.bub.classList.add('on'); bubT = clock + secs; }
  function ring(T, lead, where) { const r = ringEls.find((q) => !q.ring); if (!r) return null; r.ring = { T, lead, where, off: 0 }; r.el.className = 'd-ring'; return r; }
  function clearRings() { for (const r of ringEls) { r.ring = null; r.el.style.opacity = 0; } dom.tgt.style.opacity = 0; }
  function dropRing(T) { for (const r of ringEls) if (r.ring && r.ring.T === T) { r.ring = null; r.el.style.opacity = 0; } }
  function wherePoint(w, out) {
    me.chest.getWorldPosition(a); foe.chest.getWorldPosition(b);
    if (w === 'foe') return out.copy(b); if (w === 'me') return out.copy(a);
    return out.copy(a).lerp(b, 0.5).setY(a.y * 0.5 + b.y * 0.5 + 0.12);
  }
  function drawRings() {
    let any = null;
    for (const r of ringEls) {
      const q = r.ring; if (!q) continue;
      const k = (q.T - clock) / q.lead; if (k > 1) continue;
      if (k < -0.35) { r.ring = null; r.el.style.opacity = 0; continue; }
      toScreen(wherePoint(q.where, c), ctx.cam, scr); any = any || { x: scr.x, y: scr.y };
      const s = k >= 0 ? 1 + 1.9 * k : 1 + k * 0.5; r.el.style.transform = `translate3d(${any.x.toFixed(1)}px,${any.y.toFixed(1)}px,0) scale(${s.toFixed(3)})`;
      r.el.style.opacity = k >= 0 ? (0.35 + 0.65 * (1 - k)).toFixed(2) : Math.max(0, 1 + k * 3).toFixed(2);
      const d = clock - q.T; r.el.classList.toggle('hot', d > -0.12 && d < 0.09);
    }
    dom.tgt.style.opacity = any ? 1 : 0; if (any) dom.tgt.style.transform = `translate3d(${any.x.toFixed(1)}px,${any.y.toFixed(1)}px,0)`;
  }

  // ───────── 몸 옮기기 ─────────
  function go(f, x, z, dur, o = {}) {
    const p = f.root.position, d = Math.hypot(x - p.x, z - p.z);
    moves.set(f, { x0: p.x, z0: p.z, x, z, t0: clock, dur: Math.max(0.01, dur), e: o.e || ease.inOut2, back: o.back });
    if (o.run !== false && d > 0.5) { f.speed = clamp(d / dur, 2, 9); f.loop('run'); if (ctx.fx) ctx.fx.dust(c.set(p.x, 0.05, p.z), { n: 5, size: 0.8 }); }
    return until(clock + dur);
  }
  const headPos = (f, out) => { f.head.getWorldPosition(out); return out; };
  const foeHome = (d = 0.3) => go(foe, home.fx, home.fz, d, { run: false, e: ease.out2 });
  const meHome = (d = 0.3) => { me.loop('guard'); return go(me, home.hx, home.hz, d, { run: false, e: ease.out2 }); };
  const far = () => 0.12 * (foe.opts.size - 1) * 5 + 0.1 * Math.max(0, foe.opts.bulk - 1);

  // ───────── 때리기, 맞기 ─────────
  const bite = (k, secs) => { if (performance.now() + secs * 1000 > time._to) time.slow(k, secs); }; // 맞는 순간의 멈칫. 이미 더 길게 느려져 있으면 그대로 둬요
  function punch(big, gi) { // 멈칫하고, 밀리고, 화면이 살짝 당겨져요
    const F = N.feel[big ? 'big' : gi ? 'gi' : 'hit']; bite(F.k, F.stop); foe.shove(F.push); C.fov = Math.max((C.gf || C.fov) - 4.5, C.fov - F.zoom); if (ctx.shake) ctx.shake(F.shake);
  }
  function hitFoe(mult, o = {}) {
    const d = Math.max(1, Math.round(st.atk * mult * (o.gi ? st.gi * rushP : 1) * (broke > 0 && !o.counter && !o.psn ? N.breakMul : 1) * (shd > 0 ? 1 + 0.3 * simPow('cheolpo') : 1) * rnd(0.94, 1.06)));
    if (!o.psn && simPow('mandok')) { psn = Math.min(60, psn + N.psn.per * simPow('mandok')); state(); }
    const was = fHp / fMax; fHp = Math.max(0, fHp - d); stats.dealt += d; bars();
    const now = fHp / fMax; foe.crack(1 - now); foe.flash('#ffc888', 0.12); foe.squash(o.big ? 1.6 : 0.7);
    if (!o.counter && !o.still) foe.play('hit', { wind: 0.03, hold: o.big ? 0.14 : o.gi ? 0.02 : 0.07 });
    if (!o.psn) punch(o.big, o.gi);
    foe.chest.getWorldPosition(a); headPos(foe, b);
    if (ctx.fx) {
      if (o.slash !== false) ctx.fx.slash(a, { angle: o.angle === undefined ? rnd(-0.7, 0.7) : o.angle, size: o.big ? 2.5 : o.counter ? 1.4 : 1.8, color: o.color || '#fff0cf', secs: o.big ? 0.28 : 0.2, width: o.big ? 1.5 : 1 });
      ctx.fx.chips(b, { n: o.big ? 12 : o.gi ? 4 : 7, power: o.big ? 1.4 : 0.9 }); if (o.big) ctx.fx.spark(a, { n: 16, color: '#ffd59a' }); else if (!o.gi && !o.psn) ctx.fx.spark(a, { n: 7, color: '#ffe6bb', power: 0.9 });
      ctx.fx.num(b.setY(b.y + 0.28), fmtNum(d), { cls: o.psn ? 'heal' : o.big ? 'big' : '' });
    }
    snd(o.big ? 'hitBig' : 'hit', { gain: o.psn ? 0.4 : o.counter ? 0.7 : 1 }); buzz(o.big ? 24 : o.gi ? 9 : 14);
    for (const q of [0.75, 0.5, 0.25]) if (was > q && now <= q) { snd('crack'); if (ctx.fx) ctx.fx.chips(headPos(foe, b), { n: 9, power: 1.2 }); }
    if (!half && now <= 0.5 && now > 0) { half = true; bubble(D.half); }
    if (fHp <= 0) dead = true;
    return d;
  }
  function critHit(mult, o = {}) { // 급소
    const s = simPow('siman'); stats.crit++; hitFoe(mult * (1 + 0.6 * s) * opt('crit'), { big: true, angle: Math.PI - rnd(0.2, 0.5), ...o }); if (s) addPip(1); if (ctx.fx) ctx.fx.word('급소!', { cls: 'gold', secs: 0.5 });
  }
  function guardUp(n) { shd = Math.min(mMax * 0.7, shd + n * opt('shield')); bars(); }
  function hurtMe(d, o = {}) {
    d = Math.max(1, Math.round(d * (breath ? N.breathCut : 1) * rnd(0.95, 1.05)));
    if (shd > 0) { // 강기가 먼저 닳아요
      const eat = Math.min(shd, d); shd -= eat; d = Math.round(d - eat); if (shd < 1) { shd = 0; snd('crack', { gain: 0.6 }); }
      if (d < 1) { bars(); headPos(me, b); if (ctx.fx) { ctx.fx.num(b.setY(b.y + 0.2), `강기 ${fmtNum(eat)}`); ctx.fx.ring(b.setY(b.y - 0.6), { size: 1.5, color: '#a9dcff', secs: 0.3 }); } snd('block'); buzz(12); me.shove(0.06); me.play('block', { wind: 0.04 }); return; }
    }
    mHp = Math.max(0, mHp - d); bars();
    headPos(me, b); if (ctx.fx) { ctx.fx.num(b.setY(b.y + 0.2), fmtNum(d), { cls: 'hurt' }); ctx.fx.vignette('#8c1f14', o.soft ? 0.22 : 0.5); at(clock + 0.22, () => ctx.fx.vignette('#8c1f14', 0)); }
    me.shove(o.soft ? 0.07 : 0.24); if (!o.soft) { bite(0.08, 0.07); me.play('hit', { wind: 0.04, hold: 0.08 }); me.flash('#ff8a70', 0.14); snd('hurt'); buzz(30); ctx.shake && ctx.shake(0.04); } else { snd('block'); buzz(12); ctx.shake && ctx.shake(0.015); }
    if (mHp <= 0) meDead = true;
  }
  function heal(h) { // 넘친 회복은 철포삼이 강기로 바꿔요
    h *= opt('heal'); const n = Math.max(0, Math.min(h, mMax - mHp)), over = h - n; mHp += n; if (over > 0 && simPow('cheolpo')) guardUp(over * 0.8 * simPow('cheolpo')); bars(); return n;
  }
  function clash(out) { me.chest.getWorldPosition(a); foe.chest.getWorldPosition(b); return out.copy(a).lerp(b, 0.45).setY(a.y + 0.22); }

  // 상대 칼 하나의 결과
  function land(h) {
    h.done = true; dropRing(h.T); clash(c); const F = ctx.fx;
    if (h.answer === 'perfect') {
      stats.perfect++; if (h.dot) h.dot.className = 'p'; time.slow(0.07, 0.075); snd('clang'); buzz(16); ctx.shake && ctx.shake(0.022);
      if (F) { F.spark(c, { n: 26, color: '#ffe3a8', power: 1.5 }); F.ring(c, { size: 1.3, color: '#ffe9b8', secs: 0.3 }); F.word('받아쳤다', { cls: 'gold', secs: 0.5 }); }
      chain++; addPip(1); hitFoe(N.counter * (1 + 1.2 * simPow('myeong')) * (stance ? N.sarang.k * stance : 1) * opt('counter'), { counter: !stance, big: !!stance, angle: rnd(-0.9, 0.9) });
    } else if (h.answer === 'good') { stats.good++; if (h.dot) h.dot.className = 'g'; if (F) F.spark(c, { n: 8, color: '#cfe0ea', power: 0.8 }); hurtMe(st0Atk * h.dmg * N.goodCut, { soft: true }); }
    else { stats.miss++; if (h.dot) h.dot.className = 'x'; if (F) { me.chest.getWorldPosition(a); F.slash(a, { angle: rnd(-0.6, 0.6), size: 1.5, color: '#e8a08c', secs: 0.18 }); F.dust(c.setY(0.1), { n: 6 }); } hurtMe(st0Atk * h.dmg); }
  }
  let st0Atk = 1;

  // ───────── 카드 고르기 ─────────
  const idOf = (k) => (k === 'a' ? ids[1] : k === 'b' ? ids[2] : k);
  function deal() { // 끼운 초식 둘을 카드에 놓아요
    const q = cur(); ids = ['slash', q.cho[0], q.cho[1]];
    for (const k of ['a', 'b']) { const m = MU[idOf(k)]; card[k].innerHTML = `<svg viewBox="0 0 40 24">${m.icon}</svg><b>${m.name}</b><span></span>`; card[k].classList.toggle('long', m.name.length > 4); }
  }
  function autoPick() {
    if (pips >= 3) return 'rush'; const low = mHp < mMax * 0.5;
    for (const id of [ids[1], ids[2]]) { if (cools[id] > 0) continue; if (id === 'heup' ? low : id === 'hosin' ? shd <= 0 : id === 'ungi' ? pips < 2 : true) return id; }
    return 'slash';
  }
  function choose() {
    const first = who === 0 && S.beaten === 0, J = MU[cur().jeol];
    card.rush.classList.toggle('on', pips >= 3); dom.rushN.textContent = J.name; dom.rushT.textContent = J.hand;
    for (const k of ['a', 'b']) { const id = idOf(k), w = cools[id] || 0; card[k].classList.toggle('no', w > 0); card[k].classList.toggle('hide', first && round < 4); card[k].querySelector('span').textContent = w > 0 ? `${w}합 뒤에 쓸 수 있어요` : MU[id].card; }
    card.slash.classList.toggle('no', first && pips >= 3);
    dom.cards.classList.remove('off'); armedAt = performance.now() + 260;
    return new Promise((ok, no) => {
      const p = { ok, no }; picker = p;
      if (auto()) at(clock + 0.42, () => { if (picker === p) { picker = null; ok(autoPick()); } });
    });
  }
  function choice(k) {
    if (!picker || performance.now() < armedAt) return; const q = card[k].classList;
    if (q.contains('hide') || q.contains('no') || (k === 'rush' && pips < 3)) { snd('tap', { rate: 0.7, gain: 0.5 }); return; }
    const p = picker; picker = null; held = true; snd('tap'); p.ok(idOf(k));
  }
  for (const k in card) card[k].addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); choice(k); });
  const release = () => { held = false; };
  window.addEventListener('pointerup', release); window.addEventListener('pointercancel', release); window.addEventListener('blur', release);

  // ───────── 내 차례 ─────────
  async function myTurn() {
    phase = 'mine'; cam('base', 5); for (const k in cools) if (cools[k] > 0) cools[k]--;
    if (simPow('tonap') && round > 1) { const h = heal(mMax * N.tonap * simPow('tonap')); if (h >= 1 && ctx.fx) ctx.fx.num(headPos(me, b).setY(b.y + 0.2), '+' + fmtNum(h), { cls: 'heal' }); }
    if (psn >= 1) { hitFoe(N.psn.dmg * psn * (1 + 0.2 * simPow('mandok')) * opt('poison'), { psn: true, slash: false }); psn *= N.psn.keep; if (psn < 1) psn = 0; state(); if (dead) return; await wait(0.3); }
    state(); const k = await choose(); dom.cards.classList.add('off'); if (MU[k] && MU[k].cool) cools[k] = MU[k].cool;
    await DO[k](); phase = 'mine'; crits = []; if (broke > 0) { broke--; if (!dead && broke <= 0) foe.loop('guard'); }
    state(); if (!dead) await wait(0.12);
  }
  const near = (side = 0.48, d = 1.02) => go(me, home.fx + side, home.fz + d + far(), 0.3); // 상대 앞으로 파고들기
  const cho = (id) => powOf(id) * st.gi;
  async function doSlash() {
    cam('mine', 7); near(); await wait(0.16);
    me.play('slashR', { wind: 0.32, hold: 0.12 }); const T = clock + 0.32; ring(T, 0.32, 'foe'); const q = { T, win: N.critWin, hit: auto() && chance(0.35), used: false }; crits = [q];
    at(T - 0.08, () => snd('swing')); await until(T); hitFoe(1, { angle: rnd(-0.35, 0.1) }); addPip(1);
    await until(T + N.critWin[1]); crits = [];
    if (q.hit && !dead) { me.play('slashL', { wind: 0.1, hold: 0.12 }); snd('swing'); await wait(0.1); time.slow(0.1, 0.06); critHit(N.crit); }
    if (dead) return; await wait(0.16); await meHome(0.3);
  }
  async function doSamyeon() { // 세 번 이어 베기. 닿을 때마다 누르면 급소
    const A = N.samyeon, p = cho('samyeon'), clips = ['slashR', 'slashL', 'slashR']; cam('mine', 7); near(0.46, 1); await wait(0.14);
    crits = [0, 1, 2].map((k) => ({ T: clock + 0.34 + A.gap * k, win: [-0.13, 0.07], hit: auto() && chance(0.4), used: false })); const list = crits; list.forEach((q) => ring(q.T, 0.34, 'foe'));
    for (let k = 0; k < 3 && !dead; k++) {
      const q = list[k]; me.play(clips[k], { wind: Math.max(0.05, q.T - clock), hold: 0.03 }); at(q.T - 0.07, () => snd('swing', { gain: 0.7, rate: 1 + 0.08 * k })); await until(q.T); hitFoe(A.dmg * p, { angle: (k % 2 ? Math.PI : 0) + rnd(-0.5, 0.5) });
      await until(q.T + 0.07); if (q.hit && !dead) critHit(A.crit * p, { angle: (k % 2 ? 0 : Math.PI) + rnd(-0.4, 0.4) });
    }
    crits = []; addPip(1); if (dead) return; await wait(0.18); await meHome(0.3);
  }
  async function doGeup() { // 언제 닫힐지 모르는 빠른 고리
    const A = N.geup, p = cho('geup'); cam('mine', 7); go(me, home.fx + 0.3, home.fz + 1.5 + far(), 0.28); me.loop('ready'); await wait(0.34 + rnd(0.05, 0.45));
    const T = clock + A.wind, q = { T, win: A.win, hit: auto() && chance(0.5), used: false }; ring(T, A.wind, 'foe'); crits = [q]; me.play('thrust', { wind: A.wind, hold: 0.18 }); at(T - 0.08, () => snd('swingBig'));
    await until(T + A.win[1]); crits = []; if (q.hit) { time.slow(0.08, 0.1); critHit(A.dmg * p, { angle: 0.1 }); } else hitFoe(A.graze * p, { angle: 0.1 });
    addPip(1); if (dead) return; await wait(0.2); await meHome(0.3);
  }
  async function doDokjang() {
    cam('mine', 7); near(0.4, 1.05); await wait(0.18); startLoop('charge'); me.play('palm', { wind: 0.34, hold: 0.16 }); await wait(0.34); hushLoop(); snd('palm');
    hitFoe(N.dokjang.dmg * cho('dokjang'), { slash: false }); psn = Math.min(60, psn + N.dokjang.psn * powOf('dokjang')); state(); foe.flash('#9bd06a', 0.4); foe.chest.getWorldPosition(a);
    if (ctx.fx) { ctx.fx.ring(a, { size: 2, color: '#a6d977', secs: 0.4 }); ctx.fx.flow(me.palm, foe.chest, { n: 12, color: '#a6d977', secs: 0.3 }); ctx.fx.word('독이 퍼졌다', { secs: 0.6 }); }
    addPip(1); if (dead) return; await wait(0.3); await meHome(0.3);
  }
  async function doJeom() {
    cam('mine', 7); near(0.34, 1.1); await wait(0.2); me.play('thrust', { wind: 0.2, hold: 0.1 }); await wait(0.2); snd('tap', { rate: 1.4 }); hitFoe(N.jeom.dmg * cho('jeom'), { slash: false });
    slowed = powOf('jeom'); foe.loop('stagger'); foe.chest.getWorldPosition(a); if (ctx.fx) { ctx.fx.spark(a, { n: 12, color: '#ffe9a8', power: 0.7 }); ctx.fx.ring(a, { size: 0.9, color: '#ffe9a8', secs: 0.45 }); ctx.fx.word('혈도를 짚었다', { secs: 0.7 }); }
    addPip(1); state(); if (dead) return; await wait(0.3); await meHome(0.3);
  }
  async function doHosin() {
    cam('base', 5); me.loop('charge'); startLoop('charge'); if (ctx.fx) { aura = ctx.fx.aura(me.root, { color: '#a9dcff', r: 0.6 }); ctx.fx.ring(c.copy(me.root.position).setY(0.06), { size: 2.6, color: '#a9dcff', secs: 0.6, flat: true }); }
    await wait(0.45); guardUp(mMax * N.hosin * powOf('hosin')); snd('level', { gain: 0.6, rate: 0.85 }); if (ctx.fx) ctx.fx.num(headPos(me, b).setY(b.y + 0.2), `강기 ${fmtNum(shd)}`); addPip(1); await wait(0.25); hushLoop(); stopAura(); me.loop('guard');
  }
  async function doSarang() {
    cam('base', 5); me.loop('ready'); snd('draw', { gain: 0.6 }); stance = powOf('sarang'); state(); if (ctx.fx) { ctx.fx.ring(c.copy(me.root.position).setY(0.06), { size: 2.2, color: '#ffcf6b', secs: 0.5, flat: true }); ctx.fx.word('오너라', { secs: 0.7 }); } addPip(1); await wait(0.5);
  }
  async function doHeup() {
    const A = N.absorb, p = powOf('heup'); cam('mine', 6); if (auto()) held = true;
    await go(me, home.fx + 0.35, home.fz + 1.95 + far(), 0.22); me.loop('absorb'); foe.loop('stagger'); startLoop('absorb'); if (ctx.fx) aura = ctx.fx.aura(me.root, { color: '#a7e3c4', r: 0.55 });
    const s = clock, free = rnd(...A.free); let n = 0, got = 0, slip = false; const goal = auto() ? free - (chance(0.8) ? 0.12 : -1) : 1e9;
    ring(s + free, 0.55, 'foe'); at(s + free - A.warn, () => { snd('cue'); if (ctx.fx) ctx.fx.glint(foe.tip, { secs: 0.26 }); });
    cue('고리가 겹치기 전에 떼요', free);
    while (!dead && (n < 3 || (held && clock - s < goal))) {
      if (clock - s >= free) { slip = true; break; }
      const d = Math.max(1, Math.round(st.atk * A.dmg * st.gi * p * (broke > 0 ? N.breakMul : 1))); fHp = Math.max(0, fHp - d); stats.dealt += d; got += heal(d * A.heal); foe.crack(1 - fHp / fMax); bars(); if (fHp <= 0) dead = true;
      if (ctx.fx) { ctx.fx.flow(foe.chest, me.palm, { n: 3, color: '#b6f0cf', secs: 0.34 }); if (n % 3 === 0) ctx.fx.num(headPos(foe, b).setY(b.y + 0.2), fmtNum(d * 3)); }
      if (loopSnd) loopSnd.set(0.7 + n * 0.02, 0.9 + n * 0.035); buzz(6); n++; await wait(A.tick);
    }
    hushLoop(); stopAura(); cueOff(); clearRings(); if (got > 0 && ctx.fx) ctx.fx.num(headPos(me, b).setY(b.y + 0.2), '+' + fmtNum(got), { cls: 'heal' });
    if (slip) { foe.loop('guard'); foe.play('slashR', { wind: 0.12 }); if (ctx.fx) ctx.fx.word('뿌리쳤어요', { secs: 0.7 }); await wait(0.12); hurtMe(st0Atk * A.hurt); await wait(0.25); if (!meDead) await meHome(0.3); } else { me.loop('guard'); foe.loop(broke > 0 ? 'stagger' : 'guard'); if (!dead) await meHome(0.26); }
  }
  async function doUngi() {
    cam('base', 5); me.loop('charge'); startLoop('charge'); if (ctx.fx) { aura = ctx.fx.aura(me.root, { color: '#ffd890', r: 0.6 }); ctx.fx.ring(c.copy(me.root.position).setY(0.06), { size: 2.4, color: '#ffe0a0', secs: 0.6, flat: true }); }
    await wait(0.35); addPip(1); snd('level', { gain: 0.5 }); await wait(0.25); addPip(1); snd('level', { gain: 0.6, rate: 1.12 }); breath = true; const hh = heal(mMax * N.ungi * powOf('ungi')); if (hh >= 1 && ctx.fx) ctx.fx.num(headPos(me, b).setY(b.y + 0.2), '+' + fmtNum(hh), { cls: 'heal' }); await wait(0.2); hushLoop(); stopAura(); me.loop('guard'); state();
  }
  async function doRush() {
    const id = cur().jeol, art = MU[id], sj = simPow('sojucheon');
    rushP = powOf(id) * (1 + 0.2 * sj) * opt('rush') * (id === 'bal' ? 1 + 0.1 * Math.min(6, chain) : 1); chain = 0; pips = sj ? 1 : 0; bars(); phase = 'rush'; cam('rush', 6); stats.rush++;
    if (ctx.fx) { ctx.fx.word(art.name, { cls: 'big', secs: 0.9 }); aura = ctx.fx.aura(me.root, { color: art.color, r: 0.7 }); ctx.fx.vignette('#0c0806', 0.55); } snd('drum'); foe.loop('stagger');
    try { if (id === 'bal') await rushBal(); else if (id === 'jang') await rushJang(); else await rushYeon(); } finally { rush = null; cueOff(); combo(0); stopAura(); hushLoop(); clearRings(); if (ctx.fx) ctx.fx.vignette('#0c0806', 0); }
    if (dead) return; faceMe = null; foe.loop('guard'); foeHome(0.3); await meHome(0.36);
  }
  async function rushYeon() { // 톡톡: 누른 만큼 베어요
    const R = N.yeon; let n = 0, q = 0, last = clock; await go(me, home.fx + 0.42, home.fz + 1.0 + far(), 0.24); me.loop('guard');
    const end = clock + R.secs; rush = { down() { if (q < 3) q++; } }; cue(MU.yeon.cue, R.secs); last = clock;
    while (clock < end && !dead && n < R.max) {
      if (auto() && clock - last > 0.15) q = Math.max(q, 1);
      if (q > 0 || clock - last > R.idle) {
        if (q > 0) q--; n++; last = clock; const l = n % 2 === 0; me.play(n % 6 === 5 ? 'overhead' : l ? 'slashL' : 'slashR', { wind: 0.05, hold: 0.01 }); snd('swing', { gain: 0.5, rate: 1.1 });
        hitFoe(R.dmg, { gi: true, angle: (l ? Math.PI : 0) + rnd(-0.75, 0.75), color: '#ffe6b4' }); combo(n); foe.root.position.x = home.fx + rnd(-0.05, 0.05); await wait(R.gap);
      } else await wait(0.008);
    }
    rush = null; cueOff(); foe.root.position.x = home.fx; if (dead) return;
    me.play('spin', { wind: 0.44, hold: 0.2 }); at(clock + 0.2, () => snd('swingBig')); await wait(0.44); time.slow(0.12, 0.16); hitFoe(R.end, { gi: true, big: true, angle: -0.2 }); await wait(0.24);
  }
  async function rushBal() { // 긋기: 그은 결대로 지나가며 베고, 칼을 넣을 때 한꺼번에 터져요
    const R = N.bal, cuts = [], q = []; let last = clock, sx = 0, sy = 0; me.loop('ready'); await go(me, home.fx + 0.5, home.fz + 2.1, 0.22, { run: false }); snd('draw');
    const end = clock + R.secs; last = clock;
    rush = { down(x, y) { sx = x; sy = y; }, move(x, y) { if (Math.hypot(x - sx, y - sy) < R.px) return; if (q.length < 2) q.push(Math.atan2(y - sy, x - sx)); sx = x; sy = y; } }; cue(MU.bal.cue, R.secs);
    const spots = [[0.5, 1.45], [-0.55, -1.3], [-0.6, 1.35], [0.6, -1.2]]; let i = 0;
    while (clock < end && cuts.length < R.max) {
      if (auto() && clock - last > 0.34) q.push(rnd(TAU));
      if ((q.length && clock - last >= R.gap) || clock - last > R.idle) {
        const ang = q.length ? q.shift() : rnd(-0.8, 0.8); q.length = 0; last = clock; i = (i + 1) % 4; const p = spots[i], x = home.fx + p[0], z = home.fz + p[1];
        faceMe = Math.atan2(x - me.root.position.x, z - me.root.position.z); me.play('draw', { wind: 0.05, hold: 0.06 }); snd('swingBig', { rate: 1.2 }); go(me, x, z, 0.08, { run: false, e: ease.out2 });
        foe.chest.getWorldPosition(a); if (ctx.fx) { ctx.fx.slash(a, { angle: -ang, size: 2.9, color: '#cfeaff', secs: 0.3, width: 0.8 }); ctx.fx.dust(c.set(x, 0.05, z), { n: 4 }); } foe.flash('#bfe2ff', 0.1); foe.play('hit', { wind: 0.03, hold: 0 }); buzz(10); ctx.shake && ctx.shake(0.016); cuts.push(ang); combo(cuts.length);
      }
      await wait(0.008);
    }
    rush = null; cueOff(); foe.loop('stagger'); faceMe = Math.atan2(0.2, 1); go(me, home.fx + 0.62, home.fz + 2.2, 0.16, { run: false, e: ease.out2 }); me.loop('ready'); await wait(0.5); snd('draw', { rate: 1.35 }); snd('block', { gain: 0.5, rate: 1.5 }); me.loop('idle'); if (ctx.fx) ctx.fx.glint(me.hand, { secs: 0.3, size: 0.7 }); await wait(0.22);
    for (let k = 0; k < cuts.length && !dead; k++) { hitFoe(R.dmg, { gi: true, angle: -cuts[k], color: '#cfeaff', big: k === cuts.length - 1 }); await wait(0.065); }
    await wait(0.2);
  }
  async function rushJang() { // 꾹 눌러 모았다가 고리가 겹칠 때 떼기, 세 번
    const R = N.jang; me.loop('charge'); await go(me, home.fx + 0.34, home.fz + 2.35, 0.24, { run: false }); let push = 0;
    for (let k = 0; k < R.n && !dead; k++) {
      let down = held && k > 0 ? false : held, up = null; rush = { down() { down = true; }, up(tau) { up = tau; } };
      cue('꾹 눌러요', 1.3); const s = clock; while (!down && !auto() && clock - s < 1.3) await wait(0.008);
      up = null; const T = clock + R.close; ring(T, R.close, 'foe'); cue('고리가 겹칠 때 떼요', R.close); me.loop('charge'); startLoop('charge'); const lucky = auto() ? T + rnd(-0.17, 0.17) : down ? null : T + 0.23;
      while (up === null && clock < T + 0.22) { if (loopSnd) loopSnd.set(0.8, 0.8 + 0.7 * (1 - (T - clock) / R.close)); if (lucky !== null && clock >= lucky) up = clock; await wait(0.008); }
      const d = up === null ? 9 : Math.abs(up - T), lv = d <= R.perfect ? 2 : d <= R.good ? 1 : 0; rush = null; hushLoop(); clearRings(); cueOff();
      me.play('palm', { wind: 0.1, hold: 0.16 }); await wait(0.1); snd('palm', { gain: 0.7 + 0.15 * lv }); foe.chest.getWorldPosition(a); me.palm.getWorldPosition(b);
      if (ctx.fx) { ctx.fx.ring(b, { size: 1.2 + lv * 0.5, color: '#ffd08a', secs: 0.3 }); ctx.fx.ring(a, { size: 2 + lv, color: '#ffb55e', secs: 0.4 }); ctx.fx.flow(me.palm, foe.chest, { n: 8 + lv * 6, color: '#ffcf8c', secs: 0.22 }); ctx.fx.dust(c.set(foe.root.position.x, 0.05, foe.root.position.z), { n: 8, size: 1.3 }); if (lv === 2) ctx.fx.word('딱 맞았다', { cls: 'gold', secs: 0.5 }); }
      if (lv === 2) time.slow(0.1, 0.1); hitFoe(R.dmg[lv], { gi: true, big: lv > 0, slash: false });
      if (k === 0 && shd >= 1 && !dead) { const q = shd; shd = 0; hitFoe((q * R.burst * rushP) / st.atk, { big: true, slash: false }); bars(); if (ctx.fx) { ctx.fx.ring(a, { size: 3.4, color: '#a9dcff', secs: 0.5 }); ctx.fx.word('강기를 터뜨렸다', { secs: 0.8 }); } } ctx.shake && ctx.shake(0.03 + 0.02 * lv); push -= 0.16 + 0.16 * lv; go(foe, home.fx, home.fz + push, 0.2, { run: false, e: ease.out3 }); await wait(0.38);
    }
    rush = null;
  }

  const DO = { slash: doSlash, heup: doHeup, ungi: doUngi, samyeon: doSamyeon, dokjang: doDokjang, geup: doGeup, jeom: doJeom, hosin: doHosin, sarang: doSarang, rush: doRush };

  // ───────── 상대 차례 ─────────
  async function foeTurn() {
    phase = 'foe'; cam('foe', 5); state(); let i = rint(0, D.moves.length - 1); if (i === lastMove && D.moves.length > 1) i = (i + 1) % D.moves.length; if (round === 1 && who === 0) i = 0; lastMove = i;
    const m = D.moves[i], clips = [].concat(m.clip), s = clock + 0.2; hits = []; let T = s; const n = m.winds.length;
    const slow = slowed ? N.jeom.slow : 1, weak = slowed ? Math.max(0.35, 1 - (1 - N.jeom.weak) * slowed) : 1;
    for (let k = 0; k < n; k++) { T += m.winds[k] * slow; hits.push({ T, k, dmg: (m.dmg[k] || 1) * weak, answer: null, touched: false, done: false }); }
    hint(m); const mine = hits; if (who === 0 && !S.seen.parry && !auto()) teach = { h: hits[0], on: false };
    const w = REACH[foe.opts.weapon] || 1.1, nx = home.hx - 0.42, nz = home.hz - w - far(), run = Math.min(0.42, m.winds[0] * 0.5);
    const clipAt = (k, t) => at(t, () => { if (!meDead && !dead) { foe.play(clips[Math.min(k, clips.length - 1)], { wind: Math.max(0.06, mine[k].T - clock), hold: 0.12 }); } });
    at(s, () => { go(foe, nx, nz, run, { e: ease.inOut2 }); }); clipAt(0, s + run * 0.55); at(s + run, () => foe.loop('guard'));
    mine.forEach((h, k) => {
      if (k) clipAt(k, mine[k - 1].T + 0.03);
      const g = Math.max(k ? mine[k - 1].T + 0.05 : s, h.T - 0.3); at(g, () => { if (dead || meDead) return; snd('cue', { gain: k ? 0.6 : 1 }); if (ctx.fx) ctx.fx.glint(foe.tip, { secs: 0.24, size: 0.75 }); });
      at(Math.max(s, h.T - 0.55), () => { if (!h.done) ring(h.T, Math.min(0.55, h.T - clock), 'mid'); }); at(h.T - 0.09, () => snd(clips[Math.min(k, clips.length - 1)] === 'slashL' ? 'swing' : 'swingBig', { gain: 0.8, rate: 0.9 }));
      if (auto()) { const r = Math.random(); if (r < 0.24) h.answer = 'perfect'; else if (r < 0.82) h.answer = 'good'; if (h.answer) at(h.T - 0.05, () => me.play(h.answer === 'perfect' ? 'parry' : 'block', { wind: 0.04 })); }
    });
    while (clock < T + 0.34 && !dead && !meDead) await wait(0.01);
    clearRings(); if (dead || meDead) { cues.length = 0; hits = []; dom.hint.classList.remove('on'); return; }
    const clean = mine.every((h) => h.answer === 'perfect'); hits = []; breath = false; stance = 0; slowed = 0; dom.hint.classList.remove('on');
    if (clean) { broke = simPow('myeong') ? 2 : 1; foe.loop('stagger'); if (ctx.fx) ctx.fx.word('틈이 났다', { cls: 'gold', secs: 0.7 }); snd('crack'); state(); await foeHome(0.4); foe.loop('stagger'); await wait(0.1); } else { foe.loop('guard'); await foeHome(0.34); }
    me.loop('guard');
  }
  function parry(tau) {
    if (teach && teach.on) { const h = teach.h; teach = null; S.seen.parry = 1; save(); time.slow(1, 0); dom.teach.classList.remove('on'); h.answer = 'perfect'; h.touched = true; me.play('parry', { wind: 0.03, hold: 0.12 }); land(h); return; }
    if (auto() || tau < lockT) return; const w = (breath ? N.breathWide : 1) * (stance ? N.sarang.wide : 1);
    const h = hits.find((q) => !q.done && !q.answer && tau >= q.T + N.good[0] * w && tau <= q.T + N.good[1] * w);
    if (h) {
      const d = tau - h.T; h.answer = d >= N.perfect[0] * w && d <= N.perfect[1] * w ? 'perfect' : 'good'; me.play(h.answer === 'perfect' ? 'parry' : 'block', { wind: 0.035, hold: 0.12 });
      if (clock >= h.T) { h.touched = true; land(h); }
    } else if (hits.some((q) => !q.done)) { lockT = tau + N.lock; stats.whiff++; me.play('parry', { wind: 0.05, hold: 0.02 }); snd('swing', { gain: 0.35, rate: 1.2 }); }
  }

  // ───────── 시작과 끝 ─────────
  async function flow(my) {
    try {
      await intro();
      for (;;) {
        round++; await myTurn(); if (dead) { await win(); return; } if (meDead) { await lose(); return; }
        await foeTurn(); if (dead) { await win(); return; } if (meDead) { await lose(); return; }
      }
    } catch (e) { if (e === STOP || my !== gen) return; report(e, '대결'); leave(false); }
  }
  async function intro() {
    phase = 'intro'; dom.top.style.opacity = 0; dom.me.style.opacity = 0; cam('intro', 30); snd('drum'); await wait(0.25); cam('introB', 1.6);
    dom.intro.querySelector('small').textContent = D.nick; dom.intro.querySelector('b').textContent = D.name; dom.intro.classList.toggle('on', !!D.nick || !!D.rival || who > 0);
    foe.play('taunt'); await wait(0.45); say(masterTitle(D), D.intro); await tapOr(auto() ? 1.6 : 6); hush(); dom.intro.classList.remove('on');
    cam('base', 4); me.loop('guard'); foe.loop('guard'); snd('draw'); dom.top.style.opacity = 1; dom.me.style.opacity = 1; await wait(0.5); t0 = clock;
    try { window.Playtest && window.Playtest.fightStart(); } catch (e) { /* 없음 */ } track('duel_start', { who: masterTitle(D) });
  }
  function report2(won) {
    const secs = Math.round(clock - t0), name = masterTitle(D); track(won ? 'duel_win' : 'duel_lose', { who: name, secs, round });
    try { window.Playtest && window.Playtest.fightEnd({ result: won ? 'win' : 'lose', seconds: secs, cause: name, summary: { 합: round, 받아침: stats.perfect, 막음: stats.good, 놓침: stats.miss, 내공: Math.round(S.lv * 10) / 10, 빌드: buildName() } }); } catch (e) { /* 없음 */ }
  }
  async function win() {
    phase = 'end'; cues.length = 0; hits = []; crits = []; clearRings(); cueOff(); combo(0); dom.hint.classList.remove('on'); dom.cards.classList.add('off'); moves.clear();
    time.slow(0.12, 0.62); cam('win', 9); snd('split'); buzz(45); headPos(foe, b); const parts = foe.split();
    if (ctx.fx) { ctx.fx.shards(parts, { p: b.clone(), power: 1.25 }); ctx.fx.chips(b, { n: 22, power: 1.6 }); ctx.fx.slash(b, { angle: -1.2, size: 3.4, color: '#fff2d2', secs: 0.42, width: 1.6 }); ctx.fx.vignette('#0c0806', 0.35); }
    foe.play('hit', { wind: 0.05, hold: 0.25 }); foe.loop('kneel'); await wait(0.32); snd('down'); faceMe = null; me.loop('guard'); dom.top.style.opacity = 0; dom.me.style.opacity = 0;
    const back = go(me, home.hx, home.hz - 0.7, 0.4, { run: false }); await back; me.play('bow'); S.duels++; report2(true);
    // 상 받기
    const got = givePrize(D.prize);
    if (typeof who === 'number') S.beaten = Math.max(S.beaten, who + 1); else S.rivals++; mHp = mMax = heroStats().hp; ctx.heroHp = mHp; save(); pf('submitScore', Math.round(S.lv * 100) / 100);
    await wait(0.4); say(masterTitle(D), D.win); await tapOr(auto() ? 2 : 7); hush(); if (ctx.dressHero) ctx.dressHero(); if (ctx.fx) ctx.fx.vignette('#0c0806', 0);
    snd('gong'); card2(got); await new Promise((ok, no) => { ender = { ok, no }; });
    if (!S.way && S.beaten > 0) { // 첫 비급 고르기. 고른 대로 네 칸이 바로 채워져요
      ways(); snd('page'); const k = await new Promise((ok, no) => { ender = { ok, no }; }); takeWay(k); save(); snd('level'); buzz(20); track('way', { way: k });
      setTimeout(() => { if (ctx.mode === 'field' && ctx.ui) ctx.ui.toast(`이제 ${TAGS[k].name}이에요. 무공 창에서 언제든 바꿀 수 있어요`, 3.4); }, 1700);
    }
    dom.end.classList.remove('on'); if (who === 1 && hasPf('askReview')) pf('askReview'); leave(true);
  }
  function li(t, sub, color) { const l = document.createElement('li'); l.textContent = t; if (color) l.style.borderLeft = `4px solid ${color}`, l.style.paddingLeft = '10px'; if (sub) { const e = document.createElement('em'); e.textContent = sub; l.append(e); } return l; }
  function btn(t, k, cls) { const q = document.createElement('button'); q.type = 'button'; q.textContent = t; if (cls) q.className = cls; q.addEventListener('pointerdown', (e) => e.stopPropagation()); q.addEventListener('click', () => { if (performance.now() < endAt) return; snd('tap'); if (k === 'share') { pf('share', `${masterTitle(D)}의 가면을 쪼갰어요. 제 별호는 이제 '${S.nick}'이에요.`); return; } const r = ender; if (r) { ender = null; r.ok(k); } }); return q; }
  let endAt = 0; // 카드가 뜨자마자 잘못 눌리지 않게
  function paper() { endAt = performance.now() + 320; dom.end.scrollTop = 0; dom.end.innerHTML = ''; const d = document.createElement('div'); d.className = 'd-paper'; dom.end.append(d); dom.end.classList.add('on'); return d; }
  function ways() {
    const d = paper(), h = document.createElement('h3'), n = document.createElement('b'), u = document.createElement('div'), p = document.createElement('p'); d.classList.add('ways'); n.className = 'd-nick sm'; u.className = 'd-ways';
    h.textContent = '졸개 보따리에 비급이 세 권 있어요'; n.textContent = '하나를 골라요'; p.textContent = '나머지는 돌아다니면서 모을 수 있어요';
    for (const w of WAYS) { const q = btn('', w.id, 'd-way'); q.style.setProperty('--wc', TAGS[w.id].color); q.innerHTML = `<svg viewBox="0 0 40 24">${MU[w.mu[0]].icon}</svg><span><b>${TAGS[w.id].name}</b><em>${w.text}</em><i>${w.mu.map((m) => MU[m].name).join(', ')}</i></span>`; u.append(q); }
    d.append(h, n, u, p);
  }
  function card2(g) {
    const d = paper(), seal = document.createElement('div'), h = document.createElement('h3'), n = document.createElement('b'), u = document.createElement('ul'), r = document.createElement('div'); seal.className = 'd-seal'; seal.textContent = '승'; n.className = 'd-nick'; u.className = 'd-got'; r.className = 'd-btns';
    h.textContent = g.nick ? '새 별호가 생겼어요' : `${masterTitle(D)}에게 이겼어요`; n.textContent = g.nick || `${round}합`; d.append(seal, h, n);
    if (g.nick) { const p = document.createElement('p'); p.textContent = '이제 다들 이 이름으로 불러요.'; d.append(p); }
    if (g.pages) {
      const q = g.pages, m = MU[q.mu], l = lvOf(q.mu), k = KIND_NAME[m.kind];
      if (q.learned) u.append(li(`${k} ${jo(m.name, '을', '를')} 배웠어요`, q.taught ? `바로 끼웠어요. ${m.how}` : `무공 창에서 끼울 수 있어요. ${m.how}`, m.color || '#d9a94e'));
      else if (q.up) u.append(li(`${jo(m.name, '이', '가')} ${l}성이 됐어요`, '더 세졌어요', '#d9a94e'));
      else u.append(li(`${m.name} 비급 낱장 ${q.n}장`, q.coin ? `이미 다 익혀서 은자 ${fmtNum(q.coin)}냥으로 바꿨어요` : `${needOf(q.mu) - S.mu[q.mu].p}장 더 모으면 ${l < 1 ? '배울 수 있어요' : `${l + 1}성이에요`}`, '#d9a94e'));
    }
    if (g.gear) { const q = g.gear, nm = fullName(q.slot, q.i, q.op); u.append(li(`${SLOT_NAME[q.slot]} ${nm}`, [q.better ? '바로 갈아입었어요' : q.coin ? `은자 ${fmtNum(q.coin)}냥에 팔았어요` : '행낭에 넣었어요', optText(q.op)].filter(Boolean).join('. '), GRADE[q.item.g].color)); }
    if (g.coin) u.append(li(`은자 ${fmtNum(g.coin)}냥`)); u.append(li(`내공 ${g.years >= 1 ? g.years + '년' : Math.round(g.years * 12) + '달'}`, `받아친 칼 ${stats.perfect}번, 막은 칼 ${stats.good}번`)); d.append(u);
    r.append(btn('좋아요', 'go')); if (hasPf('share')) r.append(btn('자랑하기', 'share', 'sub')); d.append(r);
  }
  async function lose() {
    phase = 'end'; cues.length = 0; hits = []; crits = []; clearRings(); cueOff(); combo(0); dom.hint.classList.remove('on'); dom.cards.classList.add('off'); moves.clear();
    time.slow(0.3, 0.5); cam('lose', 4); me.play('fall'); snd('down'); if (ctx.fx) ctx.fx.vignette('#0c0806', 0.6); foe.loop('idle'); S.lost++; report2(false); save(); await wait(0.9);
    foeHome(0.4); say(masterTitle(D), D.lose); await tapOr(6); hush();
    const d = paper(), h = document.createElement('h3'), n = document.createElement('b'), p = document.createElement('p'), q = document.createElement('p'), r = document.createElement('div'); n.className = 'd-nick'; r.className = 'd-btns';
    h.textContent = `${round}합 버텼어요`; n.textContent = '쓰러졌어요'; const left = Math.round((fHp / fMax) * 100); p.textContent = `상대 체력은 ${left}% 남아 있었어요. 잃은 것은 없어요.`;
    q.textContent = D.lv - S.lv > 1.5 ? `내공이 ${Math.ceil(D.lv - S.lv)}년쯤 모자라요. 더 걷고 와도 돼요.` : stats.miss > stats.perfect ? '고리가 겹치는 순간 누르면 받아칠 수 있어요.' : '숨 고르기 다음에는 받아치기가 더 쉬워요.';
    d.append(h, n, p, q); r.append(btn('한 번 더 겨뤄요', 'again'), btn('물러나요', 'leave', 'sub')); d.append(r);
    const k = await new Promise((ok, no) => { ender = { ok, no }; }); dom.end.classList.remove('on'); if (ctx.fx) ctx.fx.vignette('#0c0806', 0);
    if (k === 'again') { const w = who; cancel(); begin(w); } else leave(false);
  }
  function leave(won) {
    const w = who; cancel(); on = false; phase = 'none'; el.classList.remove('on'); dom.cards.classList.add('off'); dom.end.classList.remove('on'); hush(); dom.intro.classList.remove('on'); dom.bub.classList.remove('on'); dom.teach.classList.remove('on'); dom.hint.classList.remove('on'); faceMe = null; me.loop('idle');
    if (ctx.fx) ctx.fx.vignette('#0c0806', 0); ctx.duelDone(w, won);
  }
  function begin(w) {
    who = w; D = typeof w === 'number' ? MASTERS[w] : w; foe = ctx.field.figOf(w); me = ctx.hero; st = heroStats(); st0Atk = D.atk; fMax = fHp = D.hp; mMax = mHp = st.hp;
    pips = 0; round = 0; cools = {}; psn = shd = stance = slowed = chain = broke = 0; rushP = 1; breath = half = dead = meDead = false; lastMove = -1; lockT = 0; crits = []; rush = teach = null; deal(); faceMe = null; held = false; stats = { dealt: 0, perfect: 0, good: 0, miss: 0, whiff: 0, crit: 0, rush: 0 };
    const p = foe.root.position; home.fx = p.x; home.fz = p.z; home.hx = p.x; home.hz = p.z + N.gap; me.root.position.set(home.hx, 0, home.hz); me.root.rotation.y = Math.PI; foe.root.rotation.y = 0; foe.root.visible = true; me.loop('idle'); foe.loop('idle'); foe.crack(0);
    dom.nick.textContent = D.nick; dom.name.textContent = D.name; dom.lv.textContent = `내공 ${D.lv}년`; dom.auto.classList.toggle('on', S.duelAuto); dom.auto.textContent = S.duelAuto ? '맡기는 중' : '맡기기'; dom.quit.style.display = who === 0 ? 'none' : ''; dom.auto.style.display = who === 0 ? 'none' : '';
    dom.end.classList.remove('on'); dom.cards.classList.add('off'); clearRings(); bars(); state(); el.classList.add('on'); on = true; flow(gen);
  }
  dom.auto.addEventListener('pointerdown', (e) => e.stopPropagation()); dom.quit.addEventListener('pointerdown', (e) => e.stopPropagation());
  dom.auto.addEventListener('click', () => { S.duelAuto = !S.duelAuto; dom.auto.classList.toggle('on', S.duelAuto); dom.auto.textContent = S.duelAuto ? '맡기는 중' : '맡기기'; snd('tap'); save(); if (S.duelAuto && picker) { const p = picker; at(clock + 0.3, () => { if (picker === p) { picker = null; p.ok(autoPick()); } }); } });
  dom.quit.addEventListener('click', () => { if (phase === 'end' || phase === 'none') return; snd('tap'); report2(false); leave(false); });

  // ───────── 카메라 ─────────
  function cam(name, k) { cs = name; csK = k; }
  function shot(o) { // 상대가 선 자리를 기준으로 [옆, 높이, 남쪽으로 떨어진 거리], 보는 곳
    const s = foe ? foe.opts.size : 1, wide = view.aspect > 1, h = 1 + (s - 1) * 0.7;
    const R = {
      base: [-0.78, 2.5, 6.2, 0.06, 1.0, 0.2, 44], mine: [-0.95, 2.15, 5.25, 0.1, 1.0, 0.45, 43], foe: [-0.9, 2.3, 6.0, 0, 0.98, 1.7, 43], rush: [-1.5, 1.75, 4.5, 0.12, 1.0, 0.4, 44],
      intro: [0.85, 1.25, 2.7, 0, 1.28, 0, 40], introB: [-0.35, 1.5, 3.1, 0, 1.22, 0, 42], win: [-0.95, 1.42, 2.75, 0.04, 1.12, 0, 42], lose: [-0.5, 2.9, 5.9, 0, 0.45, 2.7, 44],
    }[o] || [-0.78, 2.5, 6.2, 0, 1, 0.2, 44];
    const w = wide ? 0.92 : 1; C.gx = home.fx + R[0] * (wide ? 1.25 : 1); C.gy = R[1] * h * (wide ? 0.86 : 1); C.gz = home.fz + R[2] * (0.6 + 0.4 * h) * w; C.gtx = home.fx + R[3]; C.gty = R[4] * h; C.gtz = home.fz + R[5]; C.gf = wide ? R[6] - 7 : R[6];
  }
  // main이 매 프레임 불러요: 지금 카메라 자리와 보는 곳을 돌려줘요
  function shotNow(out, dt) {
    shot(cs); const k = 1 - Math.exp(-csK * Math.min(dt, 0.05)); sway.x += dt; const sx = 0.012 * Math.sin(sway.x * 0.9), sy = 0.01 * Math.sin(sway.x * 1.3);
    if (C.fresh) { C.x = C.gx; C.y = C.gy; C.z = C.gz; C.tx = C.gtx; C.ty = C.gty; C.tz = C.gtz; C.fov = C.gf; C.fresh = false; }
    C.x = lerp(C.x, C.gx, k); C.y = lerp(C.y, C.gy, k); C.z = lerp(C.z, C.gz, k); C.tx = lerp(C.tx, C.gtx, k); C.ty = lerp(C.ty, C.gty, k); C.tz = lerp(C.tz, C.gtz, k); C.fov = lerp(C.fov, C.gf, k);
    out.p.set(C.x + sx, C.y + sy, C.z); out.t.set(C.tx, C.ty, C.tz); out.fov = C.fov; return out;
  }

  // ───────── 매 프레임 ─────────
  function update(dt) {
    if (!on) return; clock += dt; frameAt = performance.now();
    for (let i = 0; i < cues.length; i++) if (cues[i].t <= clock) { const q = cues.splice(i--, 1)[0]; try { q.f(); } catch (e) { report(e, '대결 때맞춤'); } }
    if (teach && !teach.on && clock >= teach.h.T - 0.035) { teach.on = true; time.slow(0.02, 12); dom.teach.querySelector('b').textContent = '지금 누르세요!'; dom.teach.querySelector('span').textContent = '고리가 겹칠 때 누르면 받아쳐요'; dom.teach.classList.add('on'); }
    for (const h of hits.slice()) {
      if (h.done) continue; const late = N.good[1] * (breath ? N.breathWide : 1) * (stance ? N.sarang.wide : 1);
      if (!h.touched && clock >= h.T) { h.touched = true; if (h.answer) land(h); else if (!auto()) time.slow(0.4, 0.17); } else if (h.touched && clock >= h.T + late) land(h);
    }
    for (const [f, m] of moves) { const k = clamp((clock - m.t0) / m.dur, 0, 1), e = m.e(k); f.root.position.x = lerp(m.x0, m.x, e); f.root.position.z = lerp(m.z0, m.z, e); if (k >= 1) moves.delete(f); }
    const p = me.root.position, q = foe.root.position, turn = 1 - Math.exp(-16 * dt);
    me.root.rotation.y += angDiff(me.root.rotation.y, faceMe === null ? Math.atan2(q.x - p.x, q.z - p.z) : faceMe) * (faceMe === null ? turn : 1 - Math.exp(-40 * dt));
    foe.root.rotation.y += angDiff(foe.root.rotation.y, phase === 'rush' && cur().jeol === 'bal' ? 0 : Math.atan2(p.x - q.x, p.z - q.z)) * turn;
    foe.update(dt);
    for (let i = waits.length - 1; i >= 0; i--) if (waits[i].t <= clock) waits.splice(i, 1)[0].ok();
    if (cueOn) { const k = (cueEnd - clock) / cueLen; scaleX(dom.cueU, k); }
    if (bubT) { if (clock > bubT) { bubT = 0; dom.bub.classList.remove('on'); } else { headPos(foe, c); c.y += 0.42 * foe.opts.size; toScreen(c, ctx.cam, scr); const w = dom.bub.offsetWidth, h = dom.bub.offsetHeight; dom.bub.style.transform = `translate3d(${clamp(scr.x - w / 2, 8, view.w - w - 8).toFixed(1)}px,${clamp(scr.y - h, 130, view.h - 200).toFixed(1)}px,0)`; } }
  }
  const tauOf = (ts) => clock + clamp(((ts || performance.now()) - frameAt) / 1000, -0.05, 0.05) * time.scale;
  function down(x, y, ts) {
    if (!on) return; held = true; if (tapper) { const t = tapper; tapper = null; t.ok(true); return; }
    const tau = tauOf(ts); if (phase === 'foe') parry(tau); else if (phase === 'rush' && rush && rush.down) rush.down(x, y, tau);
    else if (phase === 'mine' && crits.length) { // 급소: 고리가 겹칠 때
      const q = crits.find((z) => !z.used && tau <= z.T + z.win[1]); if (!q) return; const d = tau - q.T;
      if (d >= q.win[0]) { q.used = true; q.hit = true; } else if (d > q.win[0] - 0.12) { q.used = true; snd('swing', { gain: 0.3 }); }
    }
  }
  function move(x, y) { if (on && phase === 'rush' && rush && rush.move) rush.move(x, y); }
  function up(x, y, ts) { if (!on) return; if (phase === 'rush' && rush && rush.up) rush.up(tauOf(ts)); held = false; }
  function key(code, isDown, ts) { // PC: 스페이스는 누르기, 1 2 3 4는 카드
    if (!on) return false; const wb = ender ? dom.end.querySelectorAll('.d-way') : []; if (wb.length) { const w = { Digit1: 0, Digit2: 1, Digit3: 2 }[code]; if (isDown && w !== undefined) wb[w].click(); return w !== undefined || code === 'Space'; }
    const m = { Digit1: 'slash', Digit2: 'a', Digit3: 'b', Digit4: 'rush', KeyR: 'rush' }[code];
    if (m) { if (isDown && picker) { armedAt = 0; choice(m); } else if (!isDown) held = false; return true; }
    if (code === 'Space' || code === 'Enter' || code === 'KeyJ') { if (isDown) { if (ender) { const r = dom.end.querySelector('button'); if (r) r.click(); return true; } if (picker) { armedAt = 0; choice(pips >= 3 ? 'rush' : 'slash'); return true; } down(view.w / 2, view.h / 2, ts); } else up(view.w / 2, view.h / 2, ts); return true; }
    if (phase === 'rush' && isDown && rush && rush.move && code.startsWith('Arrow')) { const g = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[code]; rush.down(0, 0); rush.move(g[0] * 99, g[1] * 99); return true; }
    return false;
  }
  return { start(w) { C.fresh = true; cs = 'intro'; if (on) cancel(); begin(w); }, update, late: () => { if (on) drawRings(); }, shot: shotNow, down, move, up, key, get on() { return on; }, get phase() { return phase; }, quit() { if (!on) return false; if (phase === 'end') { if (tapper) { const t = tapper; tapper = null; t.ok(true); } else if (ender && !dom.end.querySelector('.d-way')) { const r = ender; ender = null; r.ok('leave'); } return true; } report2(false); leave(false); return true; } };
}
