// 장비 창: 위에 낀 장비 여섯 칸, 아래에 인벤토리 서른 칸이에요. 장비를 누르면 설명이 떠요.
// 인벤토리의 것은 지금 낀 것과 나란히 세우고, 끼면 달라지는 능력치를 초록과 빨강으로 보여 줘요. '장착'을 누르거나 그 칸을 한 번 더 누르면 껴요. 강화는 칸에 남아서 갈아 껴도 그대로예요.
// '일괄 판매'를 누르면 고르는 상태가 돼요. 약한 것은 미리 골라져 있고, 등급이나 칸을 눌러 더하고 빼요. 어느 등급이든 팔 수 있어요.
// screen.js가 GEAR_CSS와 GEAR_HTML을 자기 것에 끼워 넣고, makeGearUi가 돌려준 draw를 창이 열려 있는 동안 불러요.
import { S, save, fmtNum, rnd, PER, STAGE_N } from './core.js';
import { GRADE, SLOT_IDS, SLOT_NAME, SLOT_STAT, LEGEND, legK, inkOf, SET_NAME, SET_STEPS, stepK, setCount, setBonus, BOOK_K, bookCount, ownCount, hasPiece, gearName, baseOf, upCost, UP_MAX, upGear, canUpGear, power, STAGES, stageNow, heroStats, OPT, EL, elOf, BAG_MAX, wearing, gainOf, priceOf, setFit, wear, wearBest, sell, sweep, junk } from './data.js';
import { COIN } from './signs.js';
import { make, put, putH, tog, anim, POP, GLOW, headHTML, cut, ring, GOLD, IC } from './ui_kit.js';
import { pic } from './pics.js';

const pct = (v) => `${Math.round(v * 100)}%`, pct1 = (v) => `${+(v * 100).toFixed(1)}%`; // 뒤의 것은 강화 한 번에 조금씩 오르는 능력치에 써요
const upped = (slot) => ({ ...S.gear, [slot]: { ...S.gear[slot], up: S.gear[slot].up + 1 } }); // 그 칸을 한 번 더 강화한 차림
const cheap = () => SLOT_IDS.filter((k) => S.gear[k].up < UP_MAX).sort((a, b) => upCost(a) - upCost(b))[0]; // 다음 강화가 가장 싼 칸
function upAll() { const got = []; for (let k = cheap(); k && upGear(k); k = cheap()) got.push(k); return got; } // 싼 것부터 은자가 되는 만큼
function planAll() { const coin = S.coin, ups = SLOT_IDS.map((k) => S.gear[k].up), n = upAll().length; S.coin = coin; SLOT_IDS.forEach((k, i) => { S.gear[k].up = ups[i]; }); return n; } // 몇 번 되는지만 세고 되돌려요

// ───────── 장비 설명 ─────────
const optLine = ([id, v], atk) => { const o = OPT[id]; return o ? `<p class="h-to"${o.el ? ` style="color:${EL[id].color}"` : ''}>${o.name} +${o.el ? fmtNum(Math.max(1, v * atk)) : pct1(v)}</p>` : ''; }; // 장비 효과 한 줄
const FLAT = { sword: 1, robe: 1, hat: 1 }, baseText = (slot, it) => (FLAT[slot] ? fmtNum(baseOf(slot, it)) : `+${pct1(baseOf(slot, it))}`);
function tip(slot, it, tag, atk) { // 장비 하나의 설명. 이름은 등급의 빛깔이고, 그 아래로 기본 능력치와 붙은 효과가 한 줄씩이에요
  const up = S.gear[slot].up, leg = legK(it.g), z = it.z - 1, n = it.z ? setCount(z) : 0;
  return `<div class="h-tip" style="--gc:${inkOf(it)}"><p class="h-tg">${tag}</p><b class="h-tn">${gearName(slot, it)}${up ? ` +${up}` : ''}</b><p class="h-tt">${GRADE[it.g].name}${it.z ? ' 세트' : ''} ${SLOT_NAME[slot]}</p><p class="h-tm"><b>${baseText(slot, it)}</b>${SLOT_STAT[slot]}</p>${(it.o || []).map((o) => optLine(o, atk)).join('')}${leg ? `<p class="h-tlg">${LEGEND[slot].say(leg)}</p>` : ''}${it.z ? `<p class="h-ts">${SET_NAME[z]} 세트 ${n}/${SLOT_IDS.length}</p>` : ''}</div>`;
}
const GAPS = [ // 끼거나 강화하면 달라지는 것. [이름, 값, 백분율인지]
  ['공격력', (h) => h.atk], ['체력', (h) => h.hp], ['방어력', (h) => h.def], ['속성 피해', (h) => h.el * h.atk], ['공격 속도', (h) => h.haste, 1], ['치명타 확률', (h) => h.crit, 1], ['치명타 피해', (h) => h.critK, 1], ['보스 피해', (h) => h.boss, 1], ['스킬 대기 시간 감소', (h) => h.cool, 1],
  ['이동 속도', (h) => h.move, 1], ['회피', (h) => h.dodge, 1], ['처치 시 회복', (h) => h.leech, 1], ['은자 획득', (h) => h.coin, 1], ['경험치 획득', (h) => h.exp, 1], ['장비 드롭', (h) => h.drop, 1],
];
const gaps = (a, b) => GAPS.map(([name, f, p]) => { const d = f(b) - f(a), n = p ? Math.round(Math.abs(d) * 1000) / 10 : Math.round(Math.abs(d)); return n ? `<span class="${d > 0 ? 'up' : 'dn'}">${name} ${d > 0 ? '▲' : '▼'}${p ? `${n}%` : fmtNum(n)}</span>` : ''; }).join('');

export const GEAR_CSS = `
.f-num.f-n-fire{color:#ff9a4a}.f-num.f-n-ice{color:#9fe2ff}.f-num.f-n-bolt{color:#ffec7a}.f-num.f-n-venom{color:#c2f56a}
.h-fit{--gc:#c9bfa8}
.h-fit::after{clip-path:${ring(8, 2, 4)};background:var(--gc)}
.h-fit .h-mk{position:relative;width:40px;height:40px;padding:3px;background:radial-gradient(circle,rgba(255,235,190,.2),rgba(0,0,0,.35));box-shadow:inset 0 0 0 1.5px var(--gc)}
.h-fit .h-mk svg{width:100%;height:100%}
.h-fit .h-rt b{color:var(--gc)}
.h-fit .h-rt em{color:#9be27f}
.h-fit .h-go{background:${GOLD};color:#2a1c0d}
/* 고른 장비의 설명. 인벤토리의 것이면 낀 것과 나란히 세워요 */
.h-dock{position:relative;z-index:3}
.h-bag .h-pop{position:absolute;z-index:5;left:-3px;right:-3px;top:-3px;padding:9px;background:#0c0a09;box-shadow:0 0 0 2px #8a6428,0 0 0 3.5px #120c07,0 12px 30px 6px rgba(0,0,0,.72);opacity:0;visibility:hidden;transform:translateY(7px);transition:opacity .12s,transform .16s,visibility 0s .16s}
.h-bag .h-pop.low{top:calc(100% - 4px)}
.h-bag .h-pop.on{opacity:1;visibility:visible;transform:none;transition:opacity .14s,transform .2s cubic-bezier(.2,.8,.2,1)}
.h-tips{display:grid;grid-template-columns:1fr;gap:7px}
.h-tips.two{grid-template-columns:1fr 1fr}
.h-tip{--gc:#c9bfa8;min-width:0;padding:7px 7px 9px;text-align:center;font-size:13.5px;line-height:1.44;color:#a9bcff;background:#15110f;background:radial-gradient(100% 78px at 50% 0,color-mix(in srgb,var(--gc) 30%,rgba(0,0,0,0)),rgba(0,0,0,0)),#15110f;box-shadow:inset 0 0 0 1px #4d4338}
.h-tip:last-child{box-shadow:inset 0 0 0 1.5px var(--gc)}
.h-tg{font-size:12.5px;color:rgba(241,230,205,.62)}
.h-tn{display:block;font:700 16.5px/1.28 var(--fh);color:var(--gc);word-break:keep-all}
.h-tt{font-size:12.5px;color:rgba(241,230,205,.62)}
.h-tm{margin:1px 0 2px;color:rgba(241,230,205,.8)}
.h-tm b{margin-right:5px;font:700 21px/1.25 var(--fh);color:#fff8e6;font-variant-numeric:tabular-nums}
.h-tlg{margin-top:2px;line-height:1.35;color:#ffb055;word-break:keep-all}
.h-ts{margin-top:2px;color:#5fe36b}
.h-dif{display:flex;flex-wrap:wrap;justify-content:center;gap:0 11px;margin-top:7px;font-size:14px;line-height:1.5;color:rgba(241,230,205,.72);font-variant-numeric:tabular-nums}
.h-dif:empty{display:none}
.h-pop .up{color:#7fe37a}.h-pop .dn{color:#ff8b78}
.h-vd{display:flex;align-items:center;gap:7px;margin-top:7px}
.h-vd>p{flex:1;min-width:0;font-size:14px;line-height:1.25;color:rgba(241,230,205,.8);font-variant-numeric:tabular-nums}
.h-vd>p b{display:block;font:700 21px/1.2 var(--fh)}
.h-bag .h-pop .h-px{position:absolute;z-index:2;right:2px;top:1px;width:38px;height:36px;padding:10px;color:rgba(241,230,205,.75)}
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
.h-ic0 em{position:absolute;z-index:2;right:3px;top:1px;font:700 12.5px/1.2 var(--fb);color:#7fe37a;text-shadow:0 0 3px #000,0 1px 1px #000}
.h-ic0 em.dn{color:#d9705f;opacity:.85}
.h-ic0[data-g="4"]::before,.h-ic0[data-g="5"]::before,.h-ic0[data-g="6"]::before{content:"";position:absolute;inset:2px;background:radial-gradient(circle,var(--gc),rgba(0,0,0,0) 72%);opacity:.34;animation:h-legend 2.2s ease-in-out infinite;pointer-events:none}
.h-bag .h-ic0.pk{box-shadow:0 0 0 2.5px #ffd976}
.h-ic0.pk::after{content:"✓";position:absolute;z-index:3;right:2px;bottom:2px;width:18px;height:18px;border-radius:50%;background:#f0c062;color:#23170a;font:700 13px/18px var(--fb);text-align:center;box-shadow:0 0 0 1px #000}
.h-ic0 u,.h-sl u{position:absolute;z-index:2;left:4px;bottom:4px;width:8px;height:8px;border-radius:50%;background:var(--el);box-shadow:0 0 5px var(--el),0 0 0 1px #000}
.h-sl u{left:9px;bottom:10px;width:10px;height:10px}
.h-ic0 s{position:absolute;z-index:2;left:4px;top:4px;width:7px;height:7px;border-radius:50%;background:#ff5a3a;box-shadow:0 0 0 1px #000}
.h-ib{display:grid;grid-template-columns:1fr 1fr;gap:7px;margin-top:10px}
.h-bag .h-ib .h-big{height:46px;margin:0;font-size:17px}
.h-ib .no{opacity:.45}
.h-aut{margin-top:10px}
.h-aut p{display:flex;align-items:baseline;justify-content:space-between;gap:8px;margin-bottom:5px;font-size:15px;color:#f3d48a;white-space:nowrap}
.h-aut p em{font-size:13.5px;color:rgba(241,230,205,.72)}
.h-chs{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:4px}
.h-chs[hidden]{display:none}
.h-bag .h-ch{--gc:#c9bfa8;height:38px;font-size:13.5px;color:rgba(241,230,205,.55);background:rgba(0,0,0,.36);box-shadow:inset 0 0 0 1px rgba(227,181,92,.28)}
.h-bag .h-ch.on{color:var(--gc);background:rgba(255,235,190,.09);box-shadow:inset 0 0 0 1.5px var(--gc)}
.h-bag .h-ch.nil{opacity:.35}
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
.h-sl[data-g="3"] .h-gw,.h-sl.set .h-gw{opacity:.34}.h-sl[data-g="4"] .h-gw,.h-sl[data-g="5"] .h-gw,.h-sl[data-g="6"] .h-gw{opacity:.46;animation:h-legend 2.2s ease-in-out infinite}.h-sl[data-g="6"] .h-gw{animation-duration:1.3s}
@keyframes h-legend{0%,100%{opacity:.34}50%{opacity:.62}}
.h-sn{position:absolute;z-index:2;right:9px;bottom:7px;font:700 18px/1 var(--fh);color:#ffe08a;text-shadow:0 0 3px #000,0 1px 2px #000,1px 0 1px #000,-1px 0 1px #000;font-variant-numeric:tabular-nums}
.h-su{position:absolute;z-index:2;right:7px;top:7px;width:19px;height:19px;opacity:0;filter:drop-shadow(0 0 2px #000) brightness(1.35)}
.h-sl.up .h-su{opacity:1}
.h-bag .h-sl.on{box-shadow:0 0 0 2.5px #fff3c8,0 0 15px 3px rgba(255,212,116,.6)}
/* 강화, 장착, 판매 단추 */
.h-bag .h-up{flex:none;width:92px;height:52px;display:grid;place-content:center;gap:3px}
.h-up b{font-size:17.5px;line-height:1.1;white-space:nowrap}
.h-up span{display:flex;align-items:center;justify-content:center;gap:4px;font-size:14.5px;line-height:1.1;white-space:nowrap}
.h-up span[hidden]{display:none}
.h-up em{font-variant-numeric:tabular-nums}
.h-bag .h-sell{width:82px}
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
.h-sets .h-std{font-size:13.5px;color:rgba(241,230,205,.55)}
.h-sets .grn,.h-sets .grn b{color:#5fe36b}
.h-pcs.set{margin:6px 0 4px}
.h-pcs.set i.on{background:radial-gradient(circle,#24502a,#10190f 78%);box-shadow:inset 0 0 0 1.5px #5fe36b}
@media (max-height:700px){.h-bag .h-sl{height:80px}.h-bag .h-all{height:46px}}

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

const cell = (n) => `<button class="h-b h-ic0" data-b="${n}" type="button"><i class="h-pic"></i><em></em></button>`;
const chip = (g, name, ink) => `<button class="h-b h-ch" data-c="${g}" type="button" style="--gc:${ink}">${name}</button>`;
export const GEAR_HTML = `<section class="h-sheet h-bag h-pap" role="dialog" aria-label="장비">${headHTML('장비', `<i>${COIN}</i><b></b>`)}
<p class="h-pwr"><span>전투력</span><b></b></p><div class="h-scroll">
<div class="h-dock"><div class="h-bd h-six">${SLOT_IDS.map((s) => `<button class="h-b h-sl" data-s="${s}" type="button" aria-label="${SLOT_NAME[s]}"><i class="h-gw"></i><i class="h-in"></i><i class="h-pic"></i><i class="h-su">${IC.up}</i><b class="h-sn"></b></button>`).join('')}</div>
<div class="h-pop"><div class="h-tips"></div><p class="h-dif"></p><div class="h-vd"><p></p><button class="h-b h-up h-sell h-lac" type="button"><b>판매</b><span><i class="h-ci">${COIN}</i><em></em></span></button><button class="h-b h-up h-act h-gold h-lac" type="button"><b></b><span><i class="h-ci">${COIN}</i><em></em></span></button></div><button class="h-b h-px" type="button" aria-label="닫기">${IC.x}</button></div></div>
<div class="h-bd h-inv"><p class="h-ih"><b>인벤토리</b><i></i></p><div class="h-ig">${Array.from({ length: BAG_MAX }, (_, n) => cell(n)).join('')}</div>
<div class="h-ib"><button class="h-b h-big h-fits h-gold h-lac" type="button">자동 장착</button><button class="h-b h-big h-sells h-lac" type="button">일괄 판매</button></div>
<div class="h-aut"><p><span></span><em></em></p><div class="h-chs h-cha">${chip(-1, '끄기', '#c9bfa8')}${GRADE.slice(0, 4).map((g, i) => chip(i, g.name, g.color)).join('')}</div><div class="h-chs h-chg" hidden>${GRADE.map((g, i) => chip(i, g.name, g.color)).join('')}</div></div></div>
<button class="h-b h-big h-all h-gold h-lac" type="button"><span><b>모두 강화</b><i></i></span></button>
<div class="h-bd h-sets"><p class="h-st1"><b></b><i></i><span></span></p><p class="h-std"></p><div class="h-pcs set">${'<i></i>'.repeat(SLOT_IDS.length)}</div>${SET_STEPS.map(([n]) => `<p class="h-stp"><em>${n}개</em><span></span></p>`).join('')}<hr>
<p class="h-st2"><b></b><i></i><span></span></p><div class="h-pcs own">${'<i></i>'.repeat(SLOT_IDS.length)}</div><hr>
<p class="h-st3"><b>도감</b><i></i><span></span></p></div></div></section>`;

export function makeGearUi(U, sheet) {
  const { q, press, play, toast, poor } = U;
  const purse = q('.h-sp b', sheet), pw = q('.h-pwr b', sheet), gr = {}, setP = q('.h-st1', sheet), whereP = q('.h-std', sheet), nowP = q('.h-st2', sheet), bookP = q('.h-st3', sheet), steps = [...sheet.querySelectorAll('.h-stp')], pcs = [...q('.h-pcs.own', sheet).children], zcs = [...q('.h-pcs.set', sheet).children];
  const pop = q('.h-pop', sheet), tips = q('.h-tips', pop), dif = q('.h-dif', pop), vd = q('.h-vd>p', pop), act = q('.h-act', pop), actT = q('b', act), actC = q('span', act), actN = q('em', act), sellB = q('.h-sell', pop), sellN = q('em', sellB), all = q('.h-all', sheet), allN = q('.h-all i', sheet);
  const countP = q('.h-ih i', sheet), fits = q('.h-fits', sheet), sells = q('.h-sells', sheet), lowT = q('.h-aut p span', sheet), lowN = q('.h-aut p em', sheet), autoC = q('.h-cha', sheet), pickC = q('.h-chg', sheet);
  const spk = make('i', 'h-spk', '<i></i>'.repeat(8)); // 강화할 때 튀는 불티. 칸을 옮겨 다니며 써요
  let sel = '', want = '', bulk = null, pcsKey = '', zcsKey = '', allKey = ''; // sel: 설명을 띄운 것. 낀 장비면 칸 이름, 인벤토리면 그 장비, 없으면 빈 글. want: 열 때 고를 칸. bulk: 일괄 판매로 고르는 중이면 고른 장비들
  const isOn = () => sheet.classList.contains('on'), won = (n) => `은자 +${fmtNum(n)}`;
  const show = (v) => { sel = sel === v ? '' : v; draw(); };
  for (const slot of SLOT_IDS) {
    const e = q(`.h-sl[data-s=${slot}]`, sheet); gr[slot] = { e, key: '', pic: q('.h-pic', e), up: q('.h-sn', e) };
    press(e, () => { if (!bulk) show(slot); });
  }
  const cells = [...sheet.querySelectorAll('.h-ic0')].map((e, n) => {
    const o = { e, key: '', pic: q('.h-pic', e), dir: q('em', e) };
    press(e, () => {
      const it = S.bag[n]; if (!it) { if (sel) show(sel); return; }
      if (bulk) { if (!bulk.delete(it)) bulk.add(it); draw(); return; }
      it.n = 0; if (sel === it) fit(it); else show(it);
    }); return o;
  });
  press(q('.h-px', pop), () => { sel = ''; draw(); });
  sheet.addEventListener('click', (e) => { if (sel && !e.target.closest('button,.h-pop')) { sel = ''; draw(); } }); // 빈 데를 누르면 설명을 접어요
  press(act, () => { if (typeof sel === 'string') forge(); else fit(sel); }); press(all, forgeAll);
  press(sellB, () => { if (!sel || typeof sel === 'string') return; const n = sell(sel); sel = ''; save(); play('coin'); toast(won(n), 1.4); U.refresh(); draw(); });
  press(fits, () => {
    if (bulk) { bulk = null; draw(); return; }
    const was = power(), n = wearBest(); if (!n) { poor(fits, '더 강한 장비가 없습니다'); return; }
    sel = ''; dressed(); toast(`장비 ${n}개 장착, 전투력 +${fmtNum(Math.max(1, power() - was))}`, 1.8); SLOT_IDS.forEach((k, i) => flash(k, i * 40));
  });
  press(sells, () => {
    if (!bulk) { if (!S.bag.length) { poor(sells, '판매할 장비가 없습니다'); return; } sel = ''; bulk = new Set(junk()); draw(); return; }
    const list = S.bag.filter((it) => bulk.has(it)); if (!list.length) { poor(sells, '선택한 장비가 없습니다'); return; }
    let n = 0; for (const it of list) n += sell(it); bulk = null; save(); play('coin'); toast(`장비 ${list.length}개 판매, ${won(n)}`, 1.8); U.refresh(); draw();
  });
  const autos = [...autoC.children].map((e, i) => { press(e, () => { S.low = i; save(); clear(); draw(); }); return e; }); // 끄기, 일반, 고급, 희귀, 영웅
  const kinds = [...pickC.children].map((e, g) => { press(e, () => { const list = S.bag.filter((it) => it.g === g); if (!bulk || !list.length) return; const full = list.every((it) => bulk.has(it)); for (const it of list) if (full) bulk.delete(it); else bulk.add(it); draw(); }); return e; });
  function clear() { const r = sweep(); if (r.n) { U.log('장비 판매', `${r.n}개`, GRADE[0].color, won(r.coin)); play('coin', { gain: 0.6 }); U.refresh(); } } // 자동 판매가 켜져 있으면 약해진 장비를 정리해요
  function dressed() { if (U.ctx.dressHero) U.ctx.dressHero(); play('gear'); clear(); save(); U.refresh(); if (isOn()) draw(); }
  function fit(it) { // 인벤토리의 장비를 껴요. 들판의 '장착' 줄도 이걸 불러요
    if (!S.bag.includes(it)) return; const k = it.k, up = wear(it); sel = ''; dressed(); U.log('장착', gearName(k), inkOf(S.gear[k]), up > 0 ? `전투력 +${fmtNum(up)}` : ''); if (isOn()) { flash(k); anim(pw, GLOW, 520); } else U.field('forged');
  }
  function draw() {
    if (!isOn()) { sel = want; want = ''; bulk = null; } // 창을 막 여는 때예요
    if (sel && typeof sel !== 'string' && !S.bag.includes(sel)) sel = '';
    put(purse, fmtNum(S.coin)); put(pw, fmtNum(power()));
    for (const slot of SLOT_IDS) {
      const o = gr[slot], g = S.gear[slot], el = elOf(g), key = `${S.way}|${g.s}|${g.g}|${g.z}|${el}`;
      if (o.key !== key) { const first = !o.key; o.key = key; o.pic.innerHTML = pic(slot, g.s); o.e.dataset.g = g.g; tog(o.e, 'set', !!g.z); o.e.style.setProperty('--gc', inkOf(g)); dot(o.e, el); if (!first) anim(o.pic, POP, 320); }
      put(o.up, g.up ? `+${g.up}` : ''); tog(o.e, 'on', sel === slot); tog(o.e, 'up', canUpGear(slot));
    }
    let better = 0;
    cells.forEach((o, n) => {
      const it = S.bag[n], el = it ? elOf(it) : '', key = it ? `${S.way}|${it.k}|${it.s}|${it.g}|${it.z}|${el}|${it.n}` : '';
      if (o.key !== key) { o.key = key; o.pic.innerHTML = it ? pic(it.k, it.s) : ''; tog(o.e, 'has', !!it); if (it) { o.e.style.setProperty('--gc', inkOf(it)); o.e.dataset.g = it.g; } else { o.e.style.removeProperty('--gc'); delete o.e.dataset.g; } dot(o.e, el); const s = q('s', o.e); if (it && it.n) { if (!s) o.e.appendChild(document.createElement('s')); } else if (s) s.remove(); o.e.setAttribute('aria-label', it ? gearName(it.k, it) : '빈 칸'); }
      const d = it ? gainOf(it) : 0, up = d > 0.5; if (up) better++; put(o.dir, up ? '▲' : d < -0.5 ? '▼' : ''); tog(o.dir, 'dn', !up);
      tog(o.e, 'on', !!it && sel === it); tog(o.e, 'pk', !!it && !!bulk && bulk.has(it));
    });
    put(countP, `${S.bag.length}/${BAG_MAX}`); tog(countP, 'full', S.bag.length >= BAG_MAX);
    const list = bulk ? S.bag.filter((it) => bulk.has(it)) : null;
    put(fits, bulk ? '취소' : '자동 장착'); tog(fits, 'h-gold', !bulk); tog(fits, 'no', !bulk && !better && !setFit().length);
    put(sells, bulk ? `판매 ${list.length}개` : '일괄 판매'); tog(sells, 'h-gold', !!bulk); tog(sells, 'no', bulk ? !list.length : !S.bag.length);
    autoC.hidden = !!bulk; pickC.hidden = !bulk; put(lowT, bulk ? '등급별 선택' : '자동 판매'); put(lowN, bulk ? (list.length ? won(list.reduce((n, it) => n + priceOf(it), 0)) : '') : S.low ? `${GRADE[S.low - 1].name} 이하, 전투력이 낮은 장비` : '');
    if (bulk) kinds.forEach((e, g) => { const own = S.bag.filter((it) => it.g === g); tog(e, 'nil', !own.length); tog(e, 'on', own.length > 0 && own.every((it) => bulk.has(it))); }); else autos.forEach((e, i) => tog(e, 'on', i ? i <= S.low : !S.low));
    drawPop();
    const ak = `${S.coin}|${SLOT_IDS.map((k) => S.gear[k].up)}`; if (allKey !== ak) { allKey = ak; const n = planAll(); put(allN, n ? `+${n}` : ''); tog(all, 'no', !n); all.hidden = !cheap(); }
    // 세트는 지금 스테이지의 지역 것을 보여 줘요. 오른쪽에는 지금 받고 있는 몫이에요(앞 지역 세트로 받는 것일 수도 있어요)
    const nowS = stageNow(), z = nowS.zone, n = setCount(z), bonus = setBonus(), zk = `${S.way}|${z}`;
    put(q('b', setP), `${SET_NAME[z]} 세트`); tog(setP, 'grn', true); put(q('i', setP), `${n}/${SLOT_IDS.length}`); put(q('span', setP), bonus ? `적용 중 +${pct(bonus)}` : ''); steps.forEach((e, i) => { put(q('span', e), `공격력, 체력 +${pct(stepK(i, z))}`); tog(e, 'on', n >= SET_STEPS[i][0]); });
    put(whereP, `드롭: ${[PER - 2, PER - 1].map((k) => { const T = STAGES[z * PER + k]; return `${T.no} ${T.name}`; }).join(', ')}`); if (zcsKey !== zk) { zcsKey = zk; zcs.forEach((e, i) => { e.innerHTML = pic(SLOT_IDS[i], (z + 1) * PER); }); } zcs.forEach((e, i) => tog(e, 'on', S.gear[SLOT_IDS[i]].z > z));
    const own = ownCount(nowS.i), done = own === SLOT_IDS.length, pk = `${S.way}|${nowS.i}`; if (pcsKey !== pk) { pcsKey = pk; pcs.forEach((e, i) => { e.innerHTML = pic(SLOT_IDS[i], nowS.set); }); }
    put(q('b', nowP), nowS.name); put(q('i', nowP), `${own}/${SLOT_IDS.length}`); put(q('span', nowP), `공격력, 체력 +${pct(BOOK_K)}`); tog(nowP, 'on', done); pcs.forEach((e, i) => tog(e, 'on', hasPiece(nowS.i, SLOT_IDS[i])));
    const books = bookCount(); put(q('i', bookP), `${books}/${STAGE_N}`); put(q('span', bookP), books ? `공격력, 체력 +${pct(books * BOOK_K)}` : ''); tog(bookP, 'on', books > 0);
  }
  function drawPop() { // 고른 장비의 설명. 낀 것이면 강화, 인벤토리의 것이면 낀 것과 견줘요
    tog(pop, 'on', !!sel); if (!sel) return;
    const worn = typeof sel === 'string', slot = worn ? sel : sel.k, now = S.gear[slot], st = heroStats(), pwr = power(), max = now.up >= UP_MAX, next = worn ? (max ? null : upped(slot)) : wearing(sel), diff = next ? power(next) - pwr : 0;
    tog(pop, 'low', worn); tog(tips, 'two', !worn); putH(tips, worn ? tip(slot, now, '장착 중', st.atk) : tip(slot, now, '장착 중', st.atk) + tip(slot, sel, '선택한 장비', st.atk));
    putH(dif, next ? gaps(st, heroStats(next)) : ''); putH(vd, next ? `${worn ? '강화' : '장착'} 시 전투력<b class="${diff >= 0 ? 'up' : 'dn'}">${diff >= 0 ? '▲' : '▼'} ${fmtNum(worn ? Math.max(1, diff) : Math.abs(diff))}</b>` : '');
    put(actT, worn ? (max ? '최대 강화' : '강화') : '장착'); actC.hidden = !worn || max; if (worn && !max) put(actN, fmtNum(upCost(slot))); tog(act, 'no', worn && !max && !canUpGear(slot)); tog(act, 'max', worn && max); sellB.hidden = worn; if (!worn) put(sellN, fmtNum(priceOf(sel)));
  }
  function dot(e, el) { let u = q('u', e); if (!el) { if (u) u.remove(); return; } if (!u) { u = document.createElement('u'); e.appendChild(u); } u.style.setProperty('--el', EL[el].color); } // 속성 빛깔의 점
  function spark(e) {
    e.appendChild(spk);
    for (const s of spk.children) { const a = Math.round(rnd(360)), d = Math.round(rnd(34, 58)); anim(s, [{ transform: `rotate(${a}deg) translateX(12px)`, opacity: 1 }, { transform: `rotate(${a}deg) translateX(${d}px) scaleX(.2)`, opacity: 0 }], rnd(260, 480), { easing: 'cubic-bezier(.1,.7,.3,1)' }); }
  }
  function flash(slot, wait = 0) { const o = gr[slot], w = { delay: wait }; anim(o.pic, [{ transform: 'none', filter: 'brightness(1)' }, { transform: 'scale(1.18)', filter: 'brightness(2.2)', offset: 0.3 }, { transform: 'none', filter: 'brightness(1)' }], 340, w); anim(o.up, [{ transform: 'scale(1.9)' }, { transform: 'none' }], 340, w); }
  function clang() { U.field('forged'); save(); play('gear'); play('clang', { gain: 0.3, rate: 0.82, delay: 0.03 }); U.refresh(); draw(); anim(pw, GLOW, 520); } // 모루에 망치가 닿는 소리
  function forge() {
    if (!sel || S.gear[sel].up >= UP_MAX) return;
    if (!upGear(sel)) { poor(act, '은자가 부족합니다'); return; }
    clang(); spark(gr[sel].e); flash(sel); anim(q('.h-tm b', tips), GLOW, 420);
  }
  function forgeAll() {
    const got = upAll(); if (!got.length) { poor(all, '은자가 부족합니다'); return; }
    clang(); spark(gr[got[got.length - 1]].e); [...new Set(got)].forEach((k, i) => flash(k, i * 60)); toast(`강화 +${got.length}`, 1.6);
  }
  return { draw, fit, pick(slot) { want = slot; } };
}
