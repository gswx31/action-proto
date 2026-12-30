// 내공 창: 위에는 환생, 아래에는 내공력으로 사는 것 열둘이에요(능력치 여덟, 배속, 보스 자동 진행, 새 캐릭터 둘). 스테이지 2-5를 이기면 열려요.
// 환생을 누르면 캐릭터 고르는 화면으로 가요(main.js의 rebirth). 셈은 전부 grow.js에 있어요. 클래스는 qi-로 시작해요.
// screen.js가 QI_CSS와 QI_HTML을 자기 것에 끼워 넣고, makeQiUi가 돌려준 draw를 창이 열려 있는 동안 불러요.
import { S, save, fmtNum } from './core.js';
import { STAGES } from './data.js';
import { QI, QI_IDS, qiLv, qiSay, qiCost, canLearn, learn, qiGain, canReborn, RE_TOP, RE_EXP } from './grow.js';
import { put, putH, tog, anim, POP, GLOW, headHTML, holdOf, svg, IC } from './ui_kit.js';
import { pic } from './pics.js';
import { ICON } from './shop_ui.js';

const line = (d, w = 2) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`, solid = (d) => `<path d="${d}" fill="currentColor"/>`;
const ART = { // 항목마다의 빛깔과 그림
  atk: ['#ffb45a', ICON.atk], hp: ['#ff7a5a', ICON.hp], boss: ['#ff9ad0', ICON.boss], critK: ['#ffd24a', ICON.critK],
  cool: ['#ffe45a', svg(solid('M14.500 1.500L4.500 13.500H10.800L8 22.500L19.500 9.300H12.800Z'))],
  exp: ['#7fc4ff', ICON.exp], drop: ['#8fe07a', ICON.drop], coin: ['#ffd976', ICON.coin],
  speed: ['#c0a8ff', svg(`${solid('M2.500 17.500L8 12L2.500 6.500H6.500L12 12L6.500 17.500ZM10 17.500L15.500 12L10 6.500H14L19.500 12L14 17.500Z')}${line('M21.500 5V19', 2)}`)],
  auto: ['#9fdcff', IC.lamp], spear: ['#7fd8e8', ''], dao: ['#e8b07f', ''],
};
const NOTE = { auto: '권장 전투력 달성 시 보스 자동 도전', spear: '전직, 환생할 때 선택 가능', dao: '전직, 환생할 때 선택 가능' }; // 한 번만 사는 것에 붙는 설명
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
.qi-row{--qc:#9fdcff;display:flex;align-items:center;gap:10px;min-height:62px;padding:6px 8px 6px 9px;border:2px solid #7d5b26;background:linear-gradient(180deg,rgba(20,15,10,.5),rgba(20,15,10,.78));box-shadow:0 0 0 1px #120c07,inset 0 2px 6px rgba(0,0,0,.5)}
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
<ul class="qi-l"><li><em>획득</em><span class="g"></span></li><li><em>초기화</em><span class="r">레벨, 전직, 스킬, 장비, 스테이지</span></li><li><em>유지</em><span class="k">은자, 도감, 수련, 내공</span></li></ul>
<button class="h-b h-big qi-go h-gold h-lac" type="button"></button></div>
<div class="qi-list">${QI_IDS.map((id) => `<div class="qi-row" data-q="${id}" style="--qc:${ART[id][0]}"><i class="qi-i">${ART[id][1]}</i><div class="qi-t"><p class="qi-n"><b>${QI[id].name}</b><i></i></p><p class="qi-v"></p></div><button class="h-b qi-buy h-lac" type="button"><b></b><span>${ORB}<em></em></span></button></div>`).join('')}</div></div></section>`;

export function makeQiUi(U, sheet) {
  const { q, qa, press, play, poor, call } = U;
  const own = q('.h-sp b', sheet), top = q('.qi-top', sheet), times = q('.qi-h i', sheet), exp = q('.qi-h em', sheet), gain = q('.qi-l .g', sheet), go = q('.qi-go', sheet);
  const why = () => (canReborn() ? '' : `스테이지 ${STAGES[RE_TOP - 1].no} 클리어 필요`);
  press(go, () => { const w = why(); if (w) { poor(go, w); return; } call('rebirth'); });
  const rows = qa('.qi-row', sheet).map((e) => {
    const id = e.dataset.q, o = { e, id, lv: q('.qi-n i', e), v: q('.qi-v', e), go: q('.qi-buy', e), t: q('.qi-buy>b', e), c: q('.qi-buy em', e), ic: q('.qi-i', e) }; if (id === 'spear' || id === 'dao') o.ic.innerHTML = pic('sword', 6, id); // 새 캐릭터는 그 무기 그림이에요
    holdOf(press, o.go, (held) => {
      if (!learn(id)) { if (!held) poor(o.go, qiLv(id) >= QI[id].max ? (QI[id].max > 1 ? '최대 레벨입니다' : '이미 구매했습니다') : '내공력이 부족합니다'); return false; }
      const first = qiLv(id) === 1; save(); U.refresh(); draw(); play('level', { gain: held ? 0.3 : 0.5 }); if (first) { play('gong', { gain: 0.45 }); U.log(QI[id].max > 1 ? '내공 강화' : '해금', QI[id].name, ART[id][0]); }
      anim(o.ic, first ? [{ transform: 'scale(1.9)', filter: 'brightness(3)' }, { transform: 'none', filter: 'none' }] : POP, first ? 620 : 300); anim(o.lv, GLOW, 480); return true;
    }); return o;
  });
  function draw() {
    put(own, fmtNum(S.qi)); const can = canReborn();
    put(times, S.re ? `${S.re}회` : ''); put(exp, S.re ? `경험치 획득 +${Math.round(RE_EXP * S.re * 100)}%` : '');
    put(gain, `내공력 +${fmtNum(qiGain())}, 경험치 획득 +${Math.round(RE_EXP * 100)}%`);
    put(go, can ? '환생' : why()); tog(go, 'no', !can); tog(top, 'can', can);
    for (const o of rows) {
      const n = qiLv(o.id), m = QI[o.id], max = n >= m.max, one = m.max === 1; put(o.lv, one ? '' : `Lv.${n}`); tog(o.e, 'has', n > 0);
      putH(o.v, NOTE[o.id] || `${qiSay(o.id)}${max ? '' : ` → <b>${qiSay(o.id, 1)}</b>`}`); put(o.t, max ? (one ? '보유 중' : '최대') : one ? '해금' : '강화'); tog(o.go, 'max', max); put(o.c, max ? '' : fmtNum(qiCost(o.id))); tog(o.go, 'no', !max && !canLearn(o.id));
    }
  }
  return { draw };
}
