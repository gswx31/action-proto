// 장비 창: 돌판에 금테를 두른 여섯 칸 가방. 칸을 누르면 아래에 그 장비 하나가 자세히 나와요.
// 더 센 장비는 주울 때 저절로 갈아입어서 여기서 하는 일은 강화뿐이에요.
// screen.js가 GEAR_CSS와 GEAR_HTML을 자기 것에 끼워 넣고, makeGearUi가 돌려준 draw를 창이 열려 있는 동안 불러요.
import { S, save, fmtNum, rnd, STAGE_N } from './core.js';
import { GRADE, SLOT_IDS, SLOT_NAME, SLOT_STAT, LEGEND, legendOn, SET_STEPS, stepK, setCount, setBonus, BOOK_K, bookCount, ownCount, hasPiece, gearName, upCost, UP_MAX, upGear, canUpGear, power, ZONES, stageNow, heroStats } from './data.js';
import { COIN } from './signs.js';
import { make, put, putH, tog, anim, POP, GLOW, tagOf, headHTML, cut, ring, GOLD, IC } from './ui_kit.js';
import { pic } from './pics.js';

const pct = (v) => `${Math.round(v * 100)}%`, pct1 = (v) => `${+(v * 100).toFixed(1)}%`; // 뒤의 것은 강화 한 번에 조금씩 오르는 능력치에 써요
export const statOf = (slot, st) => (slot === 'sword' ? fmtNum(st.atk) : slot === 'robe' ? fmtNum(st.hp) : (slot === 'charm' ? '+' : '') + pct1(st[{ hat: 'gi', glove: 'haste', shoe: 'move', charm: 'crit' }[slot]])); // 그 칸이 맡은 능력치. 치명타는 기본 확률에 더해지는 몫이에요
const upped = (slot) => ({ ...S.gear, [slot]: { ...S.gear[slot], up: S.gear[slot].up + 1 } }); // 그 칸을 한 번 더 강화한 차림
const cheap = () => SLOT_IDS.filter((k) => S.gear[k].up < UP_MAX).sort((a, b) => upCost(a) - upCost(b))[0]; // 다음 강화가 가장 싼 칸
function upAll() { const got = []; for (let k = cheap(); k && upGear(k); k = cheap()) got.push(k); return got; } // 싼 것부터 은자가 되는 만큼
function planAll() { const coin = S.coin, ups = SLOT_IDS.map((k) => S.gear[k].up), n = upAll().length; S.coin = coin; SLOT_IDS.forEach((k, i) => { S.gear[k].up = ups[i]; }); return n; } // 몇 번 되는지만 세고 되돌려요

export const GEAR_CSS = `
/* 돌판(h-bd): 어두운 돌에 두꺼운 금테 */
.h-bd{position:relative;isolation:isolate;margin-bottom:9px;padding:14px;color:var(--pap)}
.h-bd::before,.h-bd::after{content:"";position:absolute;inset:0;z-index:-1;pointer-events:none}
.h-bd::before{clip-path:${cut(9)};background:radial-gradient(90% 60% at 22% 0,rgba(255,244,220,.16),rgba(255,244,220,0)),repeating-linear-gradient(117deg,rgba(255,255,255,.022) 0 2px,rgba(0,0,0,0) 2px 9px,rgba(0,0,0,.09) 9px 11px,rgba(0,0,0,0) 11px 17px),linear-gradient(180deg,#4c4a47,#312f2f 46%,#222123)}
.h-bd::after{clip-path:${ring(9, 0, 3, 4.2, 5)};background:linear-gradient(160deg,#ffe9ae,#c8923a 34%,#8a5a1e 62%,#e3b55c)}
.h-six{display:grid;grid-template-columns:repeat(3,1fr);gap:9px}
.h-bag .h-sl{height:92px;isolation:isolate;--gc:#c9bfa8}
.h-sl::before,.h-sl::after{content:"";position:absolute;inset:0;z-index:-2;clip-path:${cut(5)}}
.h-sl::before{background:linear-gradient(150deg,#0c0a09,#2b2724 70%,#3a3531)}
.h-sl::after{z-index:1;clip-path:${ring(5, 1.5, 4.5)};background:var(--gc);pointer-events:none}
.h-gw{position:absolute;inset:4px;z-index:-1;background:radial-gradient(circle at 50% 48%,var(--gc),rgba(0,0,0,0) 70%);opacity:.2;pointer-events:none}
.h-in{position:absolute;inset:4px;z-index:-1;box-shadow:inset 0 5px 12px rgba(0,0,0,.85),inset 0 -2px 5px rgba(0,0,0,.5);pointer-events:none}
.h-sl .h-pic{inset:9px 9px 8px}
.h-sl[data-g="3"] .h-gw{opacity:.32}.h-sl[data-g="4"] .h-gw{opacity:.46;animation:h-legend 2.2s ease-in-out infinite}
@keyframes h-legend{0%,100%{opacity:.34}50%{opacity:.62}}
.h-sn{position:absolute;z-index:2;right:9px;bottom:7px;font:700 18px/1 var(--fh);color:#ffe08a;text-shadow:0 0 3px #000,0 1px 2px #000,1px 0 1px #000,-1px 0 1px #000;font-variant-numeric:tabular-nums}
.h-su{position:absolute;z-index:2;right:7px;top:7px;width:19px;height:19px;opacity:0;filter:drop-shadow(0 0 2px #000) brightness(1.35)}
.h-sl.up .h-su{opacity:1}
.h-bag .h-sl.on{box-shadow:0 0 0 2.5px #fff3c8,0 0 15px 3px rgba(255,212,116,.6)}
/* 고른 장비 하나 */
.h-dt{display:flex;align-items:center;gap:12px;min-height:104px;--gc:#c9bfa8}
.h-gn{display:flex;flex-wrap:wrap;align-items:baseline;gap:0 7px}
.h-gn b{font-size:19px;line-height:1.3;color:var(--gc)}
.h-gn i{display:inline-block;font:700 19px/1 var(--fh);color:#ffe08a}
.h-gs,.h-gp{font-size:15px;line-height:1.45;color:rgba(241,230,205,.86);font-variant-numeric:tabular-nums}
.h-gs b{font-size:16.5px;color:#fff8e6}
.h-dt .up{color:#9be27f}
.h-gl{font-size:14.5px;line-height:1.35;color:#ffb84a}
.h-gl:empty{display:none}
.h-bag .h-up{flex:none;width:94px;height:64px;display:grid;place-content:center;gap:5px}
.h-up b{font-size:19px;line-height:1.1;white-space:nowrap}
.h-up span{display:flex;align-items:center;justify-content:center;gap:4px;font-size:15.5px;line-height:1.1;white-space:nowrap}
.h-up em{font-variant-numeric:tabular-nums}
.h-bag .h-up.max{color:rgba(241,230,205,.7)}.h-bag .h-up.max::before{background:#1d1b1b}.h-bag .h-up.max b{font-size:16px}
.h-bag .h-all{height:50px;margin-bottom:9px}
.h-all b{font-size:18px}.h-all i{display:inline-block;margin-left:7px}
.h-bag .h-up.no,.h-bag .h-all.no{color:rgba(241,230,205,.5)}
.h-bag .h-up.no::before,.h-bag .h-all.no::before{background:linear-gradient(180deg,#403d3a,#272525)}
/* 세트, 조각, 도감 */
.h-sets{margin-bottom:0;padding:12px 15px;font-size:14.5px;line-height:1.55;color:rgba(241,230,205,.62)}
.h-sets p{display:flex;align-items:baseline;gap:8px;white-space:nowrap}
.h-sets b{font-size:16.5px;color:#f3d48a}
.h-sets i{font:700 16px/1 var(--fh);color:#fff8e6}
.h-sets span{margin-left:auto}
.h-sets em{flex:none;width:34px}
.h-sets .on,.h-sets .on i{color:#ffd976}
.h-sets .on{text-shadow:0 0 9px rgba(255,190,80,.45)}
.h-sets hr{height:1px;margin:7px 0;border:0;background:linear-gradient(90deg,rgba(227,181,92,.6),rgba(227,181,92,.08))}
.h-pcs{display:grid;grid-template-columns:repeat(6,1fr);gap:6px;margin-top:5px}
.h-pcs i{position:relative;height:46px;padding:5px;background:#141210;box-shadow:inset 0 0 0 1.5px #4a4540,inset 0 3px 7px 1px #000}
.h-pcs i>svg{opacity:.3;filter:grayscale(1) brightness(.6)}
.h-pcs i.on{background:radial-gradient(circle,#5a4526,#1b1510 78%);box-shadow:inset 0 0 0 1.5px #e3b55c}
.h-pcs i.on>svg{opacity:1;filter:none}
.h-pwr{flex:none;display:flex;align-items:baseline;gap:9px;padding:0 3px 7px;font-size:15px;color:var(--ik2)}
.h-pwr b{display:inline-block;font-size:26px;line-height:1.2;color:var(--ink);font-variant-numeric:tabular-nums;transform-origin:0 60%}
.h-gt{flex:1;min-width:0}
@media (max-height:700px){.h-bag .h-sl{height:80px}.h-dt{min-height:92px}.h-bag .h-all{height:46px}}

/* 전직 줄, 스킬 단추 넷, 보스 체력 */
.h-job::after{clip-path:${ring(8, 2, 4)};background:linear-gradient(180deg,#fff0bd,#e0a23a)}
.h-job .h-mk{height:36px;padding:3px;color:var(--g2)}
.h-job .h-rt em{color:var(--g2)}
.h-job .h-go{background:${GOLD};color:#2a1c0d}
.h-job::before{animation:h-lit 1.5s ease-in-out infinite}
.h-job{min-height:64px}
.h-job .h-rt b{font-size:20px;color:#fff0c4}
.h-job .h-go{height:46px;padding:1px 19px 0;font-size:19px}
.h-next.wait .h-go{background:none}
.h-sb{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}
.h-sw{position:relative}
.h-skb{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;width:100%;height:58px;padding:4px 2px 3px}
.h-skb .h-mi{flex:none;width:44px;height:26px;color:var(--g2)}
.h-skn{display:flex;align-items:baseline;justify-content:center;gap:4px;max-width:100%;white-space:nowrap}
.h-skn b{font-size:clamp(12.5px,3.6vw,14.5px);line-height:1.2;letter-spacing:-.4px}
.h-skn s{font:12px/1.2 var(--fb);color:var(--g2);text-decoration:none}
.h-pas{color:var(--dim);pointer-events:auto}
.h-pas .h-mi{opacity:.72}
.h-pas::after{background:rgba(241,230,205,.26)}
.h-skb.big::after{clip-path:${ring(8, 2, 4)};background:linear-gradient(180deg,#ffb27a,#b5402f)}
.h-skb.big.rdy .h-mi{color:#ffd9a0;animation:h-breath 1.6s ease-in-out infinite}
.h-skb.on::after{clip-path:${ring(8, 1, 4)};background:#ffe08a}
.h-cd{position:absolute;inset:0;clip-path:${cut(8)};overflow:hidden;pointer-events:none}
.h-cd::before{content:"";position:absolute;inset:0;background:rgba(9,6,4,.68);transform-origin:50% 100%;transform:scaleY(var(--c,0))}
.h-cs{position:absolute;left:0;right:0;top:9px;font:700 20px/1.1 var(--fh);color:#fff6dd;text-shadow:0 1px 4px #000;pointer-events:none;font-variant-numeric:tabular-nums}
.h-skb kbd{display:none;position:absolute;left:8px;top:6px;font:12.5px/1 var(--fb);opacity:.55}
.h-plus{position:absolute;z-index:2;right:-8px;top:-17px;width:46px;height:44px;display:grid;place-items:center}
.h-plus i{display:grid;place-items:center;width:28px;height:28px;border-radius:50%;background:${GOLD};color:#2a1c0d;font:700 21px/1 var(--fh);box-shadow:0 0 0 2px rgba(26,20,14,.9),0 0 11px rgba(255,205,100,.75);animation:h-plus 1.3s ease-in-out infinite}
.h-boss.h-lac{position:absolute} /* 뒤에 오는 h-lac의 relative를 이겨요 */
.h-boss{z-index:3;left:calc(var(--sl) + 10px);right:calc(var(--sr) + 10px);top:calc(var(--st) + 116px);max-width:520px;margin:0 auto;padding:7px 15px 11px;opacity:0;visibility:hidden;transform:translate3d(0,-10px,0);transition:opacity .2s,transform .2s,visibility 0s .2s}
.h-boss.on{opacity:1;visibility:visible;transform:none;transition:opacity .25s,transform .35s cubic-bezier(.2,.8,.2,1)}
.h-boss p{display:flex;align-items:baseline;justify-content:space-between;gap:10px;white-space:nowrap}
.h-boss b{font-size:17px;line-height:1.35}
.h-boss span{font-size:14px;color:var(--dim);font-variant-numeric:tabular-nums}
.h-bh{position:relative;height:11px;margin-top:3px;overflow:hidden;background:rgba(0,0,0,.6);clip-path:polygon(5px 0,calc(100% - 5px) 0,100% 50%,calc(100% - 5px) 100%,5px 100%,0 50%)}
.h-bh i{position:absolute;inset:0;transform-origin:0 50%}
.h-bh .g{background:#ffdf9a;opacity:.6}
.h-bh .f{background:linear-gradient(180deg,#ff8a5c,#cf3b24 48%,#8f1f14)}
.h-root.boss .h-toasts{top:calc(var(--st) + 176px)}

/* 스킬 창: 네 줄이 다예요 */
.h-mi{display:block}
.h-mj{flex:none;display:flex;align-items:baseline;gap:9px;padding:0 3px 8px;font-size:15px;color:var(--ik2)}
.h-mj b{font-size:20px;line-height:1.2;color:#a2361f}
.h-mr{display:flex;align-items:center;gap:12px;padding:9px 0;border-top:1px solid var(--ln)}
.h-mr .h-mi,.h-pks .h-mi{flex:none;color:#f3d48a;background:radial-gradient(circle at 50% 46%,#4a3a25,#1c150f 80%);clip-path:${cut(6)}}
.h-mr .h-mi{width:60px;height:50px;padding:10px 6px}
.h-mn{display:flex;align-items:baseline;gap:7px;white-space:nowrap}
.h-mn b{font-size:18px;line-height:1.3}
.h-mn i{display:inline-block;font:700 16px/1 var(--fh);color:#a2361f}
.h-mn em{margin-left:auto;font-size:13px;color:var(--ik2)}
.h-ms{font-size:14.5px;line-height:1.35;color:var(--ik2)}
.h-mv{font-size:14.5px;line-height:1.4;color:var(--ink)}
.h-mv b{color:#a2361f;font-size:15px}
.h-mu{flex:none;width:52px;height:52px}
.h-mr .h-mu{font:700 27px/1 var(--fh)}
.h-mu.no{opacity:.32}
`;

export const GEAR_HTML = `<section class="h-sheet h-bag h-pap" role="dialog" aria-label="장비">${headHTML('장비', `<i>${COIN}</i><b></b>`)}
<p class="h-pwr"><span>전투력</span><b></b></p><div class="h-scroll">
<div class="h-bd h-six">${SLOT_IDS.map((s) => `<button class="h-b h-sl" data-s="${s}" type="button" aria-label="${SLOT_NAME[s]}"><i class="h-gw"></i><i class="h-in"></i><i class="h-pic"></i><i class="h-su">${IC.up}</i><b class="h-sn"></b></button>`).join('')}</div>
<div class="h-bd h-dt"><div class="h-gt"><p class="h-gn"><b></b><i></i></p><p class="h-gs"></p><p class="h-gp"></p><p class="h-gl"></p></div><button class="h-b h-up h-gold h-lac" type="button"><b></b><span><i class="h-ci">${COIN}</i><em></em></span></button></div>
<button class="h-b h-big h-all h-gold h-lac" type="button"><span><b>모두 강화</b><i></i></span></button>
<div class="h-bd h-sets"><p class="h-st1"><b></b><i></i><span></span></p>${SET_STEPS.map(([n]) => `<p class="h-stp"><em>${n}개</em><span></span></p>`).join('')}<hr>
<p class="h-st2"><b></b><i></i><span></span></p><div class="h-pcs">${'<i></i>'.repeat(SLOT_IDS.length)}</div><hr>
<p class="h-st3"><b>도감</b><i></i><span></span></p></div></div></section>`;

export function makeGearUi(U, sheet) {
  const { q, press, play, toast, poor } = U;
  const purse = q('.h-sp b', sheet), pw = q('.h-pwr b', sheet), gr = {}, setP = q('.h-st1', sheet), nowP = q('.h-st2', sheet), bookP = q('.h-st3', sheet), steps = [...sheet.querySelectorAll('.h-stp')], pcs = [...q('.h-pcs', sheet).children];
  const box = q('.h-dt', sheet), dt = { name: q('.h-gn b', box), up: q('.h-gn i', box), stat: q('.h-gs', box), pw: q('.h-gp', box), leg: q('.h-gl', box), btn: q('.h-up', box), lab: q('.h-up b', box), cost: q('.h-up span', box), num: q('.h-up em', box) }, all = q('.h-all', sheet), allN = q('.h-all i', sheet);
  const spk = make('i', 'h-spk', '<i></i>'.repeat(8)); // 강화할 때 튀는 불티. 칸을 옮겨 다니며 써요
  let sel = 'sword', pcsKey = '', allKey = ''; // sel: 고른 칸
  for (const slot of SLOT_IDS) {
    const e = q(`.h-sl[data-s=${slot}]`, sheet); gr[slot] = { e, key: '', pic: q('.h-pic', e), up: q('.h-sn', e) };
    press(e, () => { if (sel === slot) return; sel = slot; draw(); anim(box, [{ transform: 'translateY(5px)', opacity: 0.35 }, { transform: 'none', opacity: 1 }], 200); });
  }
  press(dt.btn, forge); press(all, forgeAll);
  function draw() {
    if (!sheet.classList.contains('on')) sel = cheap() || 'sword'; // 창을 막 여는 때예요. 강화할 수 있는 칸부터 골라 둬요
    const st = heroStats(), pwr = power(); put(purse, fmtNum(S.coin)); put(pw, fmtNum(pwr));
    for (const slot of SLOT_IDS) {
      const o = gr[slot], g = S.gear[slot], key = `${S.way}|${g.s}|${g.g}`;
      if (o.key !== key) { const first = !o.key; o.key = key; o.pic.innerHTML = pic(slot, g.s); o.e.dataset.g = g.g; o.e.style.setProperty('--gc', GRADE[g.g].color); if (!first) anim(o.pic, POP, 320); }
      put(o.up, g.up ? `+${g.up}` : ''); tog(o.e, 'on', sel === slot); tog(o.e, 'up', canUpGear(slot));
    }
    const g = S.gear[sel], max = g.up >= UP_MAX, next = max ? null : upped(sel);
    box.style.setProperty('--gc', GRADE[g.g].color); put(dt.name, tagOf(g.g, gearName(sel))); put(dt.up, g.up ? `+${g.up}` : ''); put(dt.leg, legendOn(sel) ? LEGEND[sel].say : '');
    putH(dt.stat, `${SLOT_STAT[sel]} <b>${statOf(sel, st)}</b>${max ? '' : ` → <b class="up">${statOf(sel, heroStats(next))}</b>`}`); putH(dt.pw, max ? '' : `전투력 <span class="up">+${fmtNum(Math.max(1, power(next) - pwr))}</span>`);
    put(dt.lab, max ? '최대 강화' : '강화'); dt.cost.hidden = max; if (!max) put(dt.num, fmtNum(upCost(sel))); tog(dt.btn, 'no', !max && !canUpGear(sel)); tog(dt.btn, 'max', max);
    const ak = `${S.coin}|${SLOT_IDS.map((k) => S.gear[k].up)}`; if (allKey !== ak) { allKey = ak; const n = planAll(); put(allN, n ? `+${n}` : ''); tog(all, 'no', !n); all.hidden = !cheap(); }
    // 세트는 지금 스테이지의 지역 것을 보여 줘요. 오른쪽에는 지금 받고 있는 몫이에요(앞 지역 세트로 받는 것일 수도 있어요)
    const now = stageNow(), z = now.zone, n = setCount(z), bonus = setBonus();
    put(q('b', setP), `${ZONES[z].short} 세트`); put(q('i', setP), `${n}/${SLOT_IDS.length}`); put(q('span', setP), bonus ? `적용 중 +${pct(bonus)}` : ''); steps.forEach((e, i) => { put(q('span', e), `공격력, 체력 +${pct(stepK(i, z))}`); tog(e, 'on', n >= SET_STEPS[i][0]); });
    const own = ownCount(now.i), done = own === SLOT_IDS.length, pk = `${S.way}|${now.i}`; if (pcsKey !== pk) { pcsKey = pk; pcs.forEach((e, i) => { e.innerHTML = pic(SLOT_IDS[i], now.set); }); }
    put(q('b', nowP), now.name); put(q('i', nowP), `${own}/${SLOT_IDS.length}`); put(q('span', nowP), `공격력, 체력 +${pct(BOOK_K)}`); tog(nowP, 'on', done); pcs.forEach((e, i) => tog(e, 'on', hasPiece(now.i, SLOT_IDS[i])));
    const books = bookCount(); put(q('i', bookP), `${books}/${STAGE_N}`); put(q('span', bookP), books ? `공격력, 체력 +${pct(books * BOOK_K)}` : ''); tog(bookP, 'on', books > 0);
  }
  function spark(e) {
    e.appendChild(spk);
    for (const s of spk.children) { const a = Math.round(rnd(360)), d = Math.round(rnd(34, 58)); anim(s, [{ transform: `rotate(${a}deg) translateX(12px)`, opacity: 1 }, { transform: `rotate(${a}deg) translateX(${d}px) scaleX(.2)`, opacity: 0 }], rnd(260, 480), { easing: 'cubic-bezier(.1,.7,.3,1)' }); }
  }
  function flash(slot, wait = 0) { const o = gr[slot], w = { delay: wait }; anim(o.pic, [{ transform: 'none', filter: 'brightness(1)' }, { transform: 'scale(1.18)', filter: 'brightness(2.2)', offset: 0.3 }, { transform: 'none', filter: 'brightness(1)' }], 340, w); anim(o.up, [{ transform: 'scale(1.9)' }, { transform: 'none' }], 340, w); }
  function clang() { U.field('forged'); save(); play('gear'); play('clang', { gain: 0.3, rate: 0.82, delay: 0.03 }); U.refresh(); draw(); anim(pw, GLOW, 520); } // 모루에 망치가 닿는 소리
  function forge() {
    if (S.gear[sel].up >= UP_MAX) return;
    if (!upGear(sel)) { poor(dt.btn, '은자가 부족합니다'); return; }
    clang(); spark(gr[sel].e); flash(sel); anim(dt.stat, [{ transform: 'translateX(5px)', opacity: 0.3 }, { transform: 'none', opacity: 1 }], 260);
  }
  function forgeAll() {
    const got = upAll(); if (!got.length) { poor(all, '은자가 부족합니다'); return; }
    clang(); spark(gr[got[got.length - 1]].e); [...new Set(got)].forEach((k, i) => flash(k, i * 60)); toast(`강화 +${got.length}`, 1.6);
  }
  return { draw };
}
