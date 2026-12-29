// 장비 창: 여섯 칸, 세트, 수집. 더 센 장비는 주울 때 저절로 갈아입어서 여기서 하는 일은 강화뿐이에요.
// screen.js가 GEAR_CSS와 GEAR_HTML을 자기 것에 끼워 넣고, makeGearUi가 돌려준 draw를 창이 열려 있는 동안 불러요.
import { S, save, fmtNum, rnd, PER } from './core.js';
import { GRADE, SLOT_IDS, SLOT_NAME, SLOT_STAT, LEGEND, legendOn, SET_STEPS, setCount, BOOK_K, BOOK_ALL, bookCount, ownCount, gearName, upCost, UP_MAX, upGear, canUpGear, power, ZONES, stageNow, heroStats } from './data.js';
import { COIN } from './signs.js';
import { make, put, putH, tog, anim, POP, GLOW, GRADE_INK, tagOf, trayHTML, headHTML } from './ui_kit.js';
import { pic } from './pics.js';

const pct = (v) => `${Math.round(v * 100)}%`;
export const statOf = (slot, st) => (slot === 'sword' ? fmtNum(st.atk) : slot === 'robe' ? fmtNum(st.hp) : slot === 'hat' ? pct(st.gi) : slot === 'glove' ? pct(st.haste) : slot === 'shoe' ? pct(st.move) : pct(st.crit)); // 그 칸이 맡은 능력치
const upped = (slot) => heroStats({ ...S.gear, [slot]: { ...S.gear[slot], up: S.gear[slot].up + 1 } }); // 한 번 더 강화했을 때의 능력치

export const GEAR_CSS = `
.h-g{display:flex;align-items:center;gap:12px;padding:8px 0;border-top:1px solid var(--ln)}
.h-g:first-child{border-top:0}
.h-gt{flex:1;min-width:0}
.h-gn{display:flex;flex-wrap:wrap;align-items:baseline;gap:0 6px}
.h-gn b{font-size:17px;line-height:1.3;color:var(--gi)}
.h-gn i{display:inline-block;font:700 17px/1 var(--fh);color:var(--seal)}
.h-gs{font-size:15px;line-height:1.4;color:var(--ik2)}
.h-gs b{font-size:16px;color:var(--ink);font-variant-numeric:tabular-nums}
.h-up{flex:none;width:88px;height:56px;display:grid;place-content:center;gap:4px}
.h-up b{font-size:16.5px;line-height:1.1;white-space:nowrap}
.h-up span{display:flex;align-items:center;justify-content:center;gap:4px;font-size:15px;line-height:1.1;color:var(--g2);white-space:nowrap}
.h-up em{font-variant-numeric:tabular-nums}
.h-up.no{opacity:.45}
.h-up.max::before{background:none}.h-up.max{color:var(--ik2)}.h-up.max::after{background:var(--ln)}
.h-pwr{flex:none;display:flex;align-items:baseline;gap:9px;padding:0 3px 8px;font-size:15px;color:var(--ik2)}
.h-pwr b{display:inline-block;font-size:28px;line-height:1.2;color:var(--ink);font-variant-numeric:tabular-nums;transform-origin:0 60%}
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
.h-boss{position:absolute;z-index:3;left:calc(var(--sl) + 10px);right:calc(var(--sr) + 10px);top:calc(var(--st) + 116px);max-width:520px;margin:0 auto;padding:7px 15px 11px;opacity:0;visibility:hidden;transform:translate3d(0,-10px,0);transition:opacity .2s,transform .2s,visibility 0s .2s}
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
.h-mu{flex:none;width:52px;height:52px;font:700 27px/1 var(--fh)}
.h-mu.no{opacity:.32}
.h-g .up{color:#a2361f}
.h-gl{font-size:14px;line-height:1.35;color:#a05a08}
.h-gl:empty{display:none}
.h-sets{padding:9px 3px 2px;border-top:1px solid var(--ln);font-size:14.5px;line-height:1.6;color:var(--ik2)}
.h-sets p{display:flex;align-items:baseline;gap:8px;white-space:nowrap}
.h-sets b{font-size:15px;color:var(--ink)}
.h-sets i{font:700 15px/1 var(--fh);color:#a2361f}
.h-sets span{margin-left:auto}
.h-sets .on span{color:#a2361f}
`;

export const GEAR_HTML = `<section class="h-sheet h-bag h-pap" role="dialog" aria-label="장비">${headHTML('장비', `<i>${COIN}</i><b></b>`)}
<p class="h-pwr"><span>전투력</span><b></b></p><div class="h-scroll">
${SLOT_IDS.map((s) => `<div class="h-g" data-s="${s}">${trayHTML()}<div class="h-gt"><p class="h-gn"><b></b><i></i></p><p class="h-gs"></p><p class="h-gl"></p></div><button class="h-b h-up h-lac" type="button"><b></b><span><i class="h-ci">${COIN}</i><em></em></span></button></div>`).join('')}
<div class="h-sets"><p class="h-st1"><b></b><i></i><span></span></p><p class="h-st2"><b>수집</b><i></i><span></span></p></div></div></section>`;

export function makeGearUi(U, sheet) {
  const { q, press, play, toast, poor } = U;
  const purse = q('.h-sp b', sheet), pw = q('.h-pwr b', sheet), gr = {}, setP = q('.h-st1', sheet), bookP = q('.h-st2', sheet);
  const spk = make('i', 'h-spk', '<i></i>'.repeat(8)); // 강화할 때 튀는 불티. 칸을 옮겨 다니며 써요
  for (const slot of SLOT_IDS) {
    const e = q(`.h-g[data-s=${slot}]`, sheet), o = { e, key: '', tray: q('.h-tray', e), pic: q('.h-pic', e), name: q('.h-gn b', e), up: q('.h-gn i', e), stat: q('.h-gs', e), leg: q('.h-gl', e), btn: q('.h-up', e), lab: q('.h-up b', e), cost: q('.h-up span', e), num: q('.h-up em', e) };
    gr[slot] = o; press(o.btn, () => forge(slot));
  }
  function draw() {
    const st = heroStats(); put(purse, fmtNum(S.coin)); put(pw, fmtNum(power()));
    for (const slot of SLOT_IDS) {
      const o = gr[slot], g = S.gear[slot], max = g.up >= UP_MAX, key = `${S.way}|${g.s}|${g.g}`;
      if (o.key !== key) { const first = !o.key; o.key = key; o.pic.innerHTML = pic(slot, g.s); o.tray.style.setProperty('--gc', GRADE[g.g].color); o.e.style.setProperty('--gi', GRADE_INK[g.g]); if (!first) anim(o.tray, POP, 320); }
      put(o.name, tagOf(g.g, gearName(slot))); put(o.up, g.up ? `+${g.up}` : ''); put(o.leg, legendOn(slot) ? LEGEND[slot].say : '');
      putH(o.stat, `${SLOT_STAT[slot]} <b>${statOf(slot, st)}</b>${max ? '' : ` → <b class="up">${statOf(slot, upped(slot))}</b>`}`);
      put(o.lab, max ? '최대 강화' : '강화'); o.cost.hidden = max; if (!max) put(o.num, fmtNum(upCost(slot)));
      tog(o.btn, 'no', !max && !canUpGear(slot)); tog(o.btn, 'max', max);
    }
    const z = stageNow().zone, n = setCount(z), step = [...SET_STEPS].reverse().find(([need]) => n >= need), next = SET_STEPS.find(([need]) => n < need);
    put(q('b', setP), `${ZONES[z].short} 세트`); put(q('i', setP), `${n}/6`); put(q('span', setP), step ? `공격력, 체력 +${pct(step[1])}` : `${next[0]}개 착용 시 +${pct(next[1])}`); tog(setP, 'on', !!step);
    const books = bookCount(); put(q('i', bookP), `${books}벌`); put(q('span', bookP), books ? `공격력, 체력 +${pct(books * BOOK_K)}` : '한 벌마다 +2%'); tog(bookP, 'on', books > 0);
  }
  function spark(tray) {
    tray.appendChild(spk);
    for (const s of spk.children) { const a = Math.round(rnd(360)), d = Math.round(rnd(28, 48)); anim(s, [{ transform: `rotate(${a}deg) translateX(9px)`, opacity: 1 }, { transform: `rotate(${a}deg) translateX(${d}px) scaleX(.2)`, opacity: 0 }], rnd(260, 480), { easing: 'cubic-bezier(.1,.7,.3,1)' }); }
  }
  function forge(slot) {
    const o = gr[slot]; if (S.gear[slot].up >= UP_MAX) return;
    if (!upGear(slot)) { poor(o.btn, '은자가 부족합니다'); return; }
    save(); play('gear'); play('clang', { gain: 0.3, rate: 0.82, delay: 0.03 }); // 모루에 망치가 닿는 소리
    U.refresh(); spark(o.tray); anim(o.pic, POP, 300); anim(o.up, [{ transform: 'scale(1.7)' }, { transform: 'none' }], 320); anim(o.stat, [{ transform: 'translateX(5px)', opacity: 0.3 }, { transform: 'none', opacity: 1 }], 260); anim(pw, GLOW, 520);
  }
  return { draw };
}
