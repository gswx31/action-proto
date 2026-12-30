// 내공 창: 위에는 환생, 아래에는 내공력으로 배우는 내공 여덟 가지예요. 스테이지 3-5를 이기면 열려요.
// 환생을 누르면 캐릭터 고르는 화면으로 가요(main.js의 rebirth). 셈은 전부 grow.js에 있어요. 클래스는 qi-로 시작해요.
// screen.js가 QI_CSS와 QI_HTML을 자기 것에 끼워 넣고, makeQiUi가 돌려준 draw를 창이 열려 있는 동안 불러요.
import { S, save, fmtNum } from './core.js';
import { STAGES } from './data.js';
import { QI, QI_IDS, qiLv, qiSay, qiNum, qiCost, canLearn, learn, qiGain, canReborn, reNeed, RE_EXP, WAY_AT } from './grow.js';
import { LINES } from './mu.js';
import { put, putH, tog, anim, POP, GLOW, headHTML, holdOf, svg } from './ui_kit.js';

const line = (d, w = 2) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`, solid = (d) => `<path d="${d}" fill="currentColor"/>`;
const ART = { // 내공마다의 그림과 빛깔
  step: ['#ffb45a', svg(`${solid('M9 2.500H14.500V10.500Q19.500 11.500 20 15H9Z')}${line('M5.500 18.300Q12.500 15.800 20 18.300M2.800 21.300Q12.500 17.600 21.800 21.300', 1.700)}`)],
  bolt: ['#ffe45a', svg(solid('M14.500 1.500L4.500 13.500H10.800L8 22.500L19.500 9.300H12.800Z'))],
  sword: ['#9fdcff', svg(`${solid('M12 1.200L13.600 4.200V13H10.400V4.200ZM8.700 13.200H15.300V14.900H8.700ZM11.200 15H12.800V18.300H11.200Z')}${line('M5.300 8Q1.200 12.800 5 17.300Q8.300 21.500 13 20.900M18.700 8Q22.800 12.800 19 17.300', 1.600)}`)],
  chain: ['#ff9ad0', svg(`${line('M10.200 14.300A4.200 4.200 0 0 1 4.300 14.300A4.200 4.200 0 0 1 4.300 8.400L6.800 5.900A4.200 4.200 0 0 1 12.700 5.900', 2.300)}${line('M13.800 9.700A4.200 4.200 0 0 1 19.700 9.700A4.200 4.200 0 0 1 19.700 15.600L17.200 18.100A4.200 4.200 0 0 1 11.300 18.100', 2.300)}${line('M9 15L15 9', 2)}`)],
  again: ['#ff7a5a', svg(`${solid('M12 21.500Q3 15.500 3 9.800A4.700 4.700 0 0 1 12 8.200A4.700 4.700 0 0 1 21 9.800Q21 15.500 12 21.500Z')}<path d="M12 18V11.500M9 14L12 11L15 14" fill="none" stroke="#2a1208" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round"/>${line('M8.500 3.800L9.300 1.800M12 3.800V1.400M15.500 3.800L14.700 1.800', 1.600)}`)],
  breath: ['#8fe0a0', svg(`${line('M2.500 8.500H13.500A3 3 0 1 0 10.800 4.200', 2)}${line('M2.500 12.500H18.300A3.200 3.200 0 1 1 15.600 17.400', 2)}${line('M4.500 16.500H9.800A2.500 2.500 0 1 1 7.700 20.300', 2)}`)],
  root: ['#ffd976', svg(`<circle cx="12" cy="12" r="4.800" fill="currentColor"/>${line('M12 1.600V4.400M12 19.600V22.400M1.600 12H4.400M19.600 12H22.400M4.700 4.700L6.600 6.600M17.400 17.400L19.300 19.300M4.700 19.300L6.600 17.400M17.400 6.600L19.300 4.700', 1.900)}`)],
  warp: ['#c0a8ff', svg(`${solid('M2.500 17.500L8 12L2.500 6.500H6.500L12 12L6.500 17.500ZM10 17.500L15.500 12L10 6.500H14L19.500 12L14 17.500Z')}${line('M21.500 5V19', 2)}`)],
};
const ORB = '<i class="qi-o"></i>'; // 내공력을 나타내는 푸른 구슬

export const QI_CSS = `
.qi-o{flex:none;display:inline-block;width:16px;height:16px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff 0 8%,#9fe8ff 24%,#3a9ae0 58%,#123a78 100%);box-shadow:0 0 7px rgba(110,200,255,.85)}
.h-qi .h-sp i.qi-o{width:18px;height:18px}
.h-qi .h-sp b{font-size:20px;color:#a8e8ff}
.qi-top{margin-bottom:8px;padding:10px 11px 11px;border:2px solid #7d5b26;background:radial-gradient(90% 120% at 50% 0,rgba(96,176,255,.2),rgba(0,0,0,0)),linear-gradient(180deg,rgba(20,15,10,.5),rgba(20,15,10,.78));box-shadow:0 0 0 1px #120c07,inset 0 2px 6px rgba(0,0,0,.5)}
.qi-top.can{border-color:#9fdcff;box-shadow:0 0 0 1px #120c07,0 0 12px rgba(110,200,255,.5),inset 0 0 14px rgba(110,200,255,.18)}
.qi-h{display:flex;align-items:baseline;gap:8px;white-space:nowrap}
.qi-h b{font-size:20px;line-height:1.25;color:#cfefff}
.qi-h i{font:700 15px/1.3 var(--fb);color:#fff;font-variant-numeric:tabular-nums}
.qi-h em{margin-left:auto;font-size:13.5px;color:#c9e6a8;font-variant-numeric:tabular-nums}
.qi-l{margin:6px 0 9px;font-size:14px;line-height:1.5}
.qi-l li{display:flex;gap:9px}
.qi-l em{flex:none;width:44px;color:rgba(244,239,226,.58)}
.qi-l .g{color:#a8e8ff}.qi-l .r{color:#ffb39a}.qi-l .k{color:#c9e6a8}
.h-qi .qi-go{height:48px;font-size:18px}
.h-qi .qi-go.no{color:rgba(244,239,226,.72)}.h-qi .qi-go.no::before{background:linear-gradient(180deg,#403d3a,#272525)}
.qi-list{display:grid;gap:6px}
.qi-row{--qc:#9fdcff;display:flex;align-items:center;gap:10px;min-height:72px;padding:7px 8px 7px 9px;border:2px solid #7d5b26;background:linear-gradient(180deg,rgba(20,15,10,.5),rgba(20,15,10,.78));box-shadow:0 0 0 1px #120c07,inset 0 2px 6px rgba(0,0,0,.5)}
.qi-row.has{border-color:color-mix(in srgb,var(--qc) 62%,#6f4f1e)}
.qi-i{flex:none;width:46px;height:46px;padding:8px;border-radius:50%;color:var(--qc);background:radial-gradient(circle,color-mix(in srgb,var(--qc) 34%,#1a130d),#130e0a 78%);box-shadow:inset 0 0 0 1.5px var(--qc),0 0 9px color-mix(in srgb,var(--qc) 34%,transparent)}
.qi-row:not(.has) .qi-i{opacity:.5;filter:saturate(.3)}
.qi-t{flex:1;min-width:0}
.qi-n{white-space:nowrap}
.qi-n b{font-size:16.5px;line-height:1.3;color:var(--g2)}
.qi-n i{margin-left:6px;font:700 14px/1.3 var(--fb);color:#fff;font-variant-numeric:tabular-nums}
.qi-s{font-size:13.5px;line-height:1.35;color:rgba(244,239,226,.82)}
.qi-row:not(.has) .qi-s{color:rgba(244,239,226,.55)}
.qi-v{font-size:13.5px;line-height:1.35;color:rgba(244,239,226,.62);font-variant-numeric:tabular-nums}
.qi-v:empty{display:none}
.qi-v b{font:700 14px/1.35 var(--fb);color:#c9e6a8}
.h-qi .qi-buy{flex:none;width:76px;height:50px;display:grid;place-content:center;gap:2px;color:#f4efe2;touch-action:pan-y}
.qi-buy>b{font-size:15.5px;line-height:1.15}
.qi-buy span{display:flex;align-items:center;justify-content:center;gap:4px;font-size:15px;line-height:1.1;font-variant-numeric:tabular-nums}
.qi-buy.max span{display:none}
.h-qi .qi-buy.no{opacity:.5}
@media (max-width:380px){.qi-row{gap:8px;padding-left:7px}.qi-i{width:40px;height:40px;padding:7px}.h-qi .qi-buy{width:68px}}
@media (max-height:480px){.qi-top{padding:7px 9px}.qi-l{margin:3px 0 6px;font-size:13px}.h-qi .qi-go{height:42px}}
`;
export const QI_HTML = `<section class="h-sheet h-qi h-stn" role="dialog" aria-label="내공">${headHTML('내공', `<em>내공력</em>${ORB}<b></b>`)}
<div class="h-scroll"><div class="qi-top"><p class="qi-h"><b>환생</b><i></i><em></em></p>
<ul class="qi-l"><li><em>획득</em><span class="g"></span></li><li><em>초기화</em><span class="r">레벨, 전직, 스킬, 스테이지</span></li><li><em>유지</em><span class="k">장비, 강화, 은자, 도감, 수련, 내공</span></li></ul>
<button class="h-b h-big qi-go h-gold h-lac" type="button"></button></div>
<div class="qi-list">${QI_IDS.map((id) => `<div class="qi-row" data-q="${id}" style="--qc:${ART[id][0]}"><i class="qi-i">${ART[id][1]}</i><div class="qi-t"><p class="qi-n"><b>${QI[id].name}</b><i></i></p><p class="qi-s"></p><p class="qi-v"></p></div><button class="h-b qi-buy h-lac" type="button"><b></b><span>${ORB}<em></em></span></button></div>`).join('')}</div></div></section>`;

export function makeQiUi(U, sheet) {
  const { q, qa, press, play, poor, call } = U;
  const own = q('.h-sp b', sheet), top = q('.qi-top', sheet), times = q('.qi-h i', sheet), exp = q('.qi-h em', sheet), gain = q('.qi-l .g', sheet), go = q('.qi-go', sheet);
  const why = () => (canReborn() ? '' : `스테이지 ${STAGES[Math.min(STAGES.length, reNeed()) - 1].no} 클리어 필요`);
  press(go, () => { const w = why(); if (w) { poor(go, w); return; } call('rebirth'); });
  const rows = qa('.qi-row', sheet).map((e) => {
    const id = e.dataset.q, o = { e, id, lv: q('.qi-n i', e), s: q('.qi-s', e), v: q('.qi-v', e), go: q('.qi-buy', e), t: q('.qi-buy>b', e), c: q('.qi-buy em', e), ic: q('.qi-i', e) };
    holdOf(press, o.go, (held) => {
      if (!learn(id)) { if (!held) poor(o.go, qiLv(id) >= QI[id].max ? '최대 레벨입니다' : '내공력이 부족합니다'); return false; }
      const first = qiLv(id) === 1; save(); U.refresh(); draw(); play('level', { gain: held ? 0.3 : 0.5 }); if (first) { play('gong', { gain: 0.45 }); U.log('내공 습득', QI[id].name, ART[id][0]); }
      anim(o.ic, first ? [{ transform: 'scale(1.9)', filter: 'brightness(3)' }, { transform: 'none', filter: 'none' }] : POP, first ? 620 : 300); anim(o.lv, GLOW, 480); return true;
    }); return o;
  });
  function draw() {
    put(own, fmtNum(S.qi)); const can = canReborn(), next = Object.keys(WAY_AT).find((id) => WAY_AT[id] === S.re + 1);
    put(times, S.re ? `${S.re}회` : ''); put(exp, S.re ? `경험치 획득 +${Math.round(RE_EXP * S.re * 100)}%` : '');
    put(gain, `내공력 +${fmtNum(qiGain())}, 경험치 획득 +${Math.round(RE_EXP * 100)}%${next ? `, 신규 캐릭터 '${LINES[next].name}'` : ''}`);
    put(go, can ? '환생' : why()); tog(go, 'no', !can); tog(top, 'can', can);
    for (const o of rows) {
      const n = qiLv(o.id), m = QI[o.id], max = n >= m.max; put(o.lv, `Lv.${n}`); put(o.s, qiSay(o.id, n ? 0 : 1)); tog(o.e, 'has', n > 0);
      putH(o.v, n && !max ? `${qiNum(o.id)} → <b>${qiNum(o.id, 1)}</b>` : ''); put(o.t, max ? '최대' : n ? '강화' : '습득'); tog(o.go, 'max', max); put(o.c, fmtNum(qiCost(o.id))); tog(o.go, 'no', !max && !canLearn(o.id));
    }
  }
  return { draw };
}
