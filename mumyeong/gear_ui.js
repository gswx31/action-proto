// 장비 창: 위에 낀 장비 여섯 칸, 가운데에 고른 장비 하나, 아래에 인벤토리 서른 칸이에요.
// 인벤토리에서 고르고 '장착'을 누르거나 한 번 더 누르면 껴요. 강화는 칸에 남아서 갈아 껴도 그대로예요.
// screen.js가 GEAR_CSS와 GEAR_HTML을 자기 것에 끼워 넣고, makeGearUi가 돌려준 draw를 창이 열려 있는 동안 불러요.
import { S, save, fmtNum, rnd, STAGE_N } from './core.js';
import { GRADE, SLOT_IDS, SLOT_NAME, SLOT_STAT, LEGEND, legendOn, SET_STEPS, stepK, setCount, setBonus, BOOK_K, bookCount, ownCount, hasPiece, gearName, upCost, UP_MAX, upGear, canUpGear, power, ZONES, stageNow, heroStats, OPT, EL, elOf, BAG_MAX, wearing, gainOf, priceOf, bestOf, wear, wearBest, sell, junk } from './data.js';
import { COIN } from './signs.js';
import { make, put, putH, tog, anim, POP, GLOW, tagOf, headHTML, cut, ring, GOLD, IC } from './ui_kit.js';
import { pic } from './pics.js';

const pct = (v) => `${Math.round(v * 100)}%`, pct1 = (v) => `${+(v * 100).toFixed(1)}%`; // 뒤의 것은 강화 한 번에 조금씩 오르는 능력치에 써요
export const statOf = (slot, st) => (slot === 'sword' ? fmtNum(st.atk) : slot === 'robe' ? fmtNum(st.hp) : slot === 'hat' ? fmtNum(st.def) : (slot === 'charm' ? '+' : '') + pct1(st[{ glove: 'haste', shoe: 'move', charm: 'crit' }[slot]])); // 그 칸이 맡은 능력치. 치명타는 기본 확률에 더해지는 몫이에요
const upped = (slot) => ({ ...S.gear, [slot]: { ...S.gear[slot], up: S.gear[slot].up + 1 } }); // 그 칸을 한 번 더 강화한 차림
const cheap = () => SLOT_IDS.filter((k) => S.gear[k].up < UP_MAX).sort((a, b) => upCost(a) - upCost(b))[0]; // 다음 강화가 가장 싼 칸
function upAll() { const got = []; for (let k = cheap(); k && upGear(k); k = cheap()) got.push(k); return got; } // 싼 것부터 은자가 되는 만큼
function planAll() { const coin = S.coin, ups = SLOT_IDS.map((k) => S.gear[k].up), n = upAll().length; S.coin = coin; SLOT_IDS.forEach((k, i) => { S.gear[k].up = ups[i]; }); return n; } // 몇 번 되는지만 세고 되돌려요

const optLine = ([id, v], atk) => { const o = OPT[id]; return o ? `<span${o.el ? ` style="color:${EL[id].color}"` : ''}>${o.name} +${o.el ? fmtNum(Math.max(1, v * atk)) : `${+(v * 100).toFixed(1)}%`}${o.el ? `<small>${o.say}</small>` : ''}</span>` : ''; }; // 장비 효과 한 줄

export const GEAR_CSS = `
.f-num.f-n-fire{color:#ff9a4a}.f-num.f-n-ice{color:#9fe2ff}.f-num.f-n-bolt{color:#ffec7a}.f-num.f-n-venom{color:#c2f56a}
.h-fit{--gc:#c9bfa8}
.h-fit::after{clip-path:${ring(8, 2, 4)};background:var(--gc)}
.h-fit .h-mk{position:relative;width:40px;height:40px;padding:3px;background:radial-gradient(circle,rgba(255,235,190,.2),rgba(0,0,0,.35));box-shadow:inset 0 0 0 1.5px var(--gc)}
.h-fit .h-mk svg{width:100%;height:100%}
.h-fit .h-rt b{color:var(--gc)}
.h-fit .h-rt em{color:#9be27f}
.h-fit .h-go{background:${GOLD};color:#2a1c0d}
/* 고른 장비의 효과와 단추 */
.h-ops{display:flex;flex-direction:column;font-size:15px;line-height:1.45;color:#dfe9ff}
.h-ops:empty{display:none}
.h-ops small{margin-left:6px;font-size:13px;color:rgba(241,230,205,.62)}
.h-dt .dn{color:#ff9a7a}
.h-dbs{flex:none;display:flex;flex-direction:column;gap:7px}
.h-bag .h-sell{height:46px}
.h-sell b{font-size:16px}
/* 인벤토리 */
.h-inv{padding:12px 13px 13px}
.h-ih{display:flex;align-items:baseline;gap:8px;margin-bottom:8px}
.h-ih b{font-size:17px;color:#f3d48a}
.h-ih i{font:700 16px/1 var(--fh);color:#fff8e6;font-variant-numeric:tabular-nums}
.h-ih i.full{color:#ff9a7a}
.h-ig{display:grid;grid-template-columns:repeat(6,1fr);gap:5px}
.h-bag .h-ic0{position:relative;aspect-ratio:1;min-width:0;background:linear-gradient(150deg,#0c0a09,#2b2724 70%,#3a3531);box-shadow:inset 0 0 0 1.5px #4a4540,inset 0 3px 7px 1px #000;--gc:#4a4540}
.h-bag .h-ic0.has{background:radial-gradient(circle at 50% 48%,color-mix(in srgb,var(--gc) 34%,#15110d),#15110d 78%);box-shadow:inset 0 0 0 2px var(--gc),inset 0 3px 7px 1px rgba(0,0,0,.7)}
.h-bag .h-ic0.on{box-shadow:0 0 0 2.5px #fff3c8,0 0 12px 2px rgba(255,212,116,.6)}
.h-ic0 .h-pic{inset:5px}
.h-ic0 .h-su{right:2px;top:2px;width:17px;height:17px;opacity:0;color:#9be27f}
.h-ic0.up .h-su{opacity:1}
.h-ic0 u,.h-sl u{position:absolute;z-index:2;left:4px;bottom:4px;width:8px;height:8px;border-radius:50%;background:var(--el);box-shadow:0 0 5px var(--el),0 0 0 1px #000}
.h-sl u{left:9px;bottom:10px;width:10px;height:10px}
.h-ic0 s{position:absolute;z-index:2;left:4px;top:4px;width:7px;height:7px;border-radius:50%;background:#ff5a3a;box-shadow:0 0 0 1px #000}
.h-ib{display:grid;grid-template-columns:1fr 1fr;gap:7px;margin-top:10px}
.h-bag .h-ib .h-big{height:46px;margin:0;font-size:17px}
.h-ib .no{opacity:.45}
.h-bag .h-low{display:flex;justify-content:space-between;align-items:center;width:100%;height:42px;margin-top:7px;padding:0 13px;font-size:15px;color:rgba(241,230,205,.86);background:rgba(0,0,0,.32);box-shadow:inset 0 0 0 1px rgba(227,181,92,.35)}
.h-low b{color:#f3d48a}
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

const cell = (n) => `<button class="h-b h-ic0" data-b="${n}" type="button"><i class="h-pic"></i><i class="h-su">${IC.up}</i></button>`;
export const GEAR_HTML = `<section class="h-sheet h-bag h-pap" role="dialog" aria-label="장비">${headHTML('장비', `<i>${COIN}</i><b></b>`)}
<p class="h-pwr"><span>전투력</span><b></b></p><div class="h-scroll">
<div class="h-bd h-six">${SLOT_IDS.map((s) => `<button class="h-b h-sl" data-s="${s}" type="button" aria-label="${SLOT_NAME[s]}"><i class="h-gw"></i><i class="h-in"></i><i class="h-pic"></i><i class="h-su">${IC.up}</i><b class="h-sn"></b></button>`).join('')}</div>
<div class="h-bd h-dt"><div class="h-gt"><p class="h-gn"><b></b><i></i></p><p class="h-gs"></p><p class="h-ops"></p><p class="h-gl"></p><p class="h-gp"></p></div><div class="h-dbs"><button class="h-b h-up h-gold h-lac" type="button"><b></b><span><i class="h-ci">${COIN}</i><em></em></span></button><button class="h-b h-up h-sell h-lac" type="button" hidden><b>판매</b><span><i class="h-ci">${COIN}</i><em></em></span></button></div></div>
<div class="h-bd h-inv"><p class="h-ih"><b>인벤토리</b><i></i></p><div class="h-ig">${Array.from({ length: BAG_MAX }, (_, n) => cell(n)).join('')}</div>
<div class="h-ib"><button class="h-b h-big h-fits h-gold h-lac" type="button">자동 장착</button><button class="h-b h-big h-sells h-lac" type="button">일괄 판매</button></div>
<button class="h-b h-low" type="button"><span>약한 장비 자동 판매</span><b></b></button></div>
<button class="h-b h-big h-all h-gold h-lac" type="button"><span><b>모두 강화</b><i></i></span></button>
<div class="h-bd h-sets"><p class="h-st1"><b></b><i></i><span></span></p>${SET_STEPS.map(([n]) => `<p class="h-stp"><em>${n}개</em><span></span></p>`).join('')}<hr>
<p class="h-st2"><b></b><i></i><span></span></p><div class="h-pcs">${'<i></i>'.repeat(SLOT_IDS.length)}</div><hr>
<p class="h-st3"><b>도감</b><i></i><span></span></p></div></div></section>`;

const LOW = ['끄기', '일반', '고급 이하', '희귀 이하']; // 자동 판매 등급
export function makeGearUi(U, sheet) {
  const { q, press, play, toast, poor } = U;
  const purse = q('.h-sp b', sheet), pw = q('.h-pwr b', sheet), gr = {}, setP = q('.h-st1', sheet), nowP = q('.h-st2', sheet), bookP = q('.h-st3', sheet), steps = [...sheet.querySelectorAll('.h-stp')], pcs = [...q('.h-pcs', sheet).children];
  const box = q('.h-dt', sheet), dt = { name: q('.h-gn b', box), up: q('.h-gn i', box), stat: q('.h-gs', box), pw: q('.h-gp', box), ops: q('.h-ops', box), leg: q('.h-gl', box), btn: q('.h-up', box), lab: q('.h-up b', box), cost: q('.h-up span', box), num: q('.h-up em', box), sell: q('.h-sell', box), price: q('.h-sell em', box) }, all = q('.h-all', sheet), allN = q('.h-all i', sheet);
  const countP = q('.h-ih i', sheet), fits = q('.h-fits', sheet), sells = q('.h-sells', sheet), lowB = q('.h-low', sheet), lowT = q('.h-low b', sheet);
  const spk = make('i', 'h-spk', '<i></i>'.repeat(8)); // 강화할 때 튀는 불티. 칸을 옮겨 다니며 써요
  let sel = 'sword', want = '', pcsKey = '', allKey = ''; // sel: 고른 것. 낀 장비면 칸 이름, 인벤토리면 그 장비. want: 열 때 고를 칸
  const slide = () => anim(box, [{ transform: 'translateY(5px)', opacity: 0.35 }, { transform: 'none', opacity: 1 }], 200), isOn = () => sheet.classList.contains('on');
  for (const slot of SLOT_IDS) {
    const e = q(`.h-sl[data-s=${slot}]`, sheet); gr[slot] = { e, key: '', pic: q('.h-pic', e), up: q('.h-sn', e) };
    press(e, () => { if (sel === slot) return; sel = slot; draw(); slide(); });
  }
  const cells = [...sheet.querySelectorAll('.h-ic0')].map((e, n) => { const o = { e, key: '', pic: q('.h-pic', e) }; press(e, () => { const it = S.bag[n]; if (!it) return; if (sel === it) { fit(it); return; } sel = it; it.n = 0; draw(); slide(); }); return o; });
  press(dt.btn, () => { if (typeof sel === 'string') forge(); else fit(sel); }); press(all, forgeAll);
  press(dt.sell, () => { if (typeof sel === 'string') return; const slot = sel.k, n = sell(sel); sel = slot; save(); play('coin'); toast(`은자 +${fmtNum(n)}`, 1.4); U.refresh(); draw(); });
  press(fits, () => { const was = power(), n = wearBest(); if (!n) { poor(fits, '더 강한 장비가 없습니다'); return; } if (typeof sel !== 'string') sel = sel.k; dressed(); toast(`장비 ${n}개 장착, 전투력 +${fmtNum(Math.max(1, power() - was))}`, 1.8); SLOT_IDS.forEach((k, i) => flash(k, i * 40)); });
  press(sells, () => { const list = junk(); if (!list.length) { poor(sells, '판매할 장비가 없습니다'); return; } if (typeof sel !== 'string') sel = sel.k; let n = 0; for (const it of list) n += sell(it); save(); play('coin'); toast(`장비 ${list.length}개 판매, 은자 +${fmtNum(n)}`, 1.8); U.refresh(); draw(); });
  press(lowB, () => { S.low = (S.low + 1) % LOW.length; save(); play('tap'); draw(); });
  function dressed() { if (U.ctx.dressHero) U.ctx.dressHero(); save(); play('gear'); U.refresh(); if (isOn()) draw(); }
  function fit(it) { // 인벤토리의 장비를 껴요. 들판의 '장착' 줄도 이걸 불러요
    if (!S.bag.includes(it)) return; const k = it.k, up = wear(it), g = S.gear[k]; sel = k; dressed(); U.log('장착', gearName(k), GRADE[g.g].color, up > 0 ? `전투력 +${fmtNum(up)}` : ''); if (isOn()) { flash(k); anim(pw, GLOW, 520); } else U.field('forged');
  }
  function draw() {
    if (!isOn()) { sel = want || (bestOf() || cheap() || 'sword'); want = ''; } // 창을 막 여는 때예요. 더 센 장비나 강화할 수 있는 칸부터 골라 둬요
    if (typeof sel !== 'string' && !S.bag.includes(sel)) sel = sel.k;
    const st = heroStats(), pwr = power(); put(purse, fmtNum(S.coin)); put(pw, fmtNum(pwr));
    for (const slot of SLOT_IDS) {
      const o = gr[slot], g = S.gear[slot], el = elOf(g), key = `${S.way}|${g.s}|${g.g}|${el}`;
      if (o.key !== key) { const first = !o.key; o.key = key; o.pic.innerHTML = pic(slot, g.s); o.e.dataset.g = g.g; o.e.style.setProperty('--gc', GRADE[g.g].color); dot(o.e, el); if (!first) anim(o.pic, POP, 320); }
      put(o.up, g.up ? `+${g.up}` : ''); tog(o.e, 'on', sel === slot); tog(o.e, 'up', canUpGear(slot));
    }
    cells.forEach((o, n) => {
      const it = S.bag[n], el = it ? elOf(it) : '', key = it ? `${S.way}|${it.k}|${it.s}|${it.g}|${el}|${it.n}` : '';
      if (o.key !== key) { o.key = key; o.pic.innerHTML = it ? pic(it.k, it.s) : ''; tog(o.e, 'has', !!it); if (it) o.e.style.setProperty('--gc', GRADE[it.g].color); else o.e.style.removeProperty('--gc'); dot(o.e, el); const s = q('s', o.e); if (it && it.n) { if (!s) o.e.appendChild(document.createElement('s')); } else if (s) s.remove(); o.e.setAttribute('aria-label', it ? gearName(it.k, it) : '빈 칸'); }
      tog(o.e, 'on', !!it && sel === it); tog(o.e, 'up', !!it && gainOf(it) > 0.5);
    });
    put(countP, `${S.bag.length}/${BAG_MAX}`); tog(countP, 'full', S.bag.length >= BAG_MAX); tog(fits, 'no', !bestOf()); tog(sells, 'no', !junk().length); put(lowT, LOW[S.low]);
    const worn = typeof sel === 'string', slot = worn ? sel : sel.k, g = worn ? S.gear[slot] : sel, now = S.gear[slot], max = now.up >= UP_MAX, next = worn ? (max ? null : upped(slot)) : wearing(sel), after = next ? heroStats(next) : st, diff = next ? power(next) - pwr : 0;
    box.style.setProperty('--gc', GRADE[g.g].color); put(dt.name, tagOf(g.g, gearName(slot, g))); put(dt.up, worn && g.up ? `+${g.up}` : ''); put(dt.leg, g.g === 4 ? LEGEND[slot].say : ''); putH(dt.ops, (g.o || []).map((o) => optLine(o, st.atk)).join(''));
    const a = statOf(slot, st), b = statOf(slot, after); putH(dt.stat, `${SLOT_STAT[slot]} <b>${a}</b>${next && a !== b ? ` → <b class="${diff >= 0 ? 'up' : 'dn'}">${b}</b>` : ''}`);
    putH(dt.pw, next ? `전투력 <span class="${diff >= 0 ? 'up' : 'dn'}">${diff >= 0 ? '+' : '-'}${fmtNum(worn ? Math.max(1, diff) : Math.abs(diff))}</span>` : '');
    put(dt.lab, worn ? (max ? '최대 강화' : '강화') : '장착'); dt.cost.hidden = !worn || max; if (worn && !max) put(dt.num, fmtNum(upCost(slot))); tog(dt.btn, 'no', worn && !max && !canUpGear(slot)); tog(dt.btn, 'max', worn && max); dt.sell.hidden = worn; if (!worn) put(dt.price, fmtNum(priceOf(sel)));
    const ak = `${S.coin}|${SLOT_IDS.map((k) => S.gear[k].up)}`; if (allKey !== ak) { allKey = ak; const n = planAll(); put(allN, n ? `+${n}` : ''); tog(all, 'no', !n); all.hidden = !cheap(); }
    // 세트는 지금 스테이지의 지역 것을 보여 줘요. 오른쪽에는 지금 받고 있는 몫이에요(앞 지역 세트로 받는 것일 수도 있어요)
    const nowS = stageNow(), z = nowS.zone, n = setCount(z), bonus = setBonus();
    put(q('b', setP), `${ZONES[z].short} 세트`); put(q('i', setP), `${n}/${SLOT_IDS.length}`); put(q('span', setP), bonus ? `적용 중 +${pct(bonus)}` : ''); steps.forEach((e, i) => { put(q('span', e), `공격력, 체력 +${pct(stepK(i, z))}`); tog(e, 'on', n >= SET_STEPS[i][0]); });
    const own = ownCount(nowS.i), done = own === SLOT_IDS.length, pk = `${S.way}|${nowS.i}`; if (pcsKey !== pk) { pcsKey = pk; pcs.forEach((e, i) => { e.innerHTML = pic(SLOT_IDS[i], nowS.set); }); }
    put(q('b', nowP), nowS.name); put(q('i', nowP), `${own}/${SLOT_IDS.length}`); put(q('span', nowP), `공격력, 체력 +${pct(BOOK_K)}`); tog(nowP, 'on', done); pcs.forEach((e, i) => tog(e, 'on', hasPiece(nowS.i, SLOT_IDS[i])));
    const books = bookCount(); put(q('i', bookP), `${books}/${STAGE_N}`); put(q('span', bookP), books ? `공격력, 체력 +${pct(books * BOOK_K)}` : ''); tog(bookP, 'on', books > 0);
  }
  function dot(e, el) { let u = q('u', e); if (!el) { if (u) u.remove(); return; } if (!u) { u = document.createElement('u'); e.appendChild(u); } u.style.setProperty('--el', EL[el].color); } // 속성 빛깔의 점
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
  return { draw, fit, pick(slot) { want = slot; } };
}
