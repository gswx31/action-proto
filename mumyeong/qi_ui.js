// 내공 창: 위에는 환생, 아래에는 내공력으로 사는 것들이에요. 탭 다섯(공격, 방어, 획득, 편의, 캐릭터)으로 나눠 놓았어요. 스테이지 2-5를 이기면 열려요.
// 환생을 누르면 캐릭터 고르는 화면으로 가요(main.js의 rebirth). 셈은 전부 grow.js에 있어요. 클래스는 qi-로 시작해요.
// screen.js가 QI_CSS와 QI_HTML을 자기 것에 끼워 넣고, makeQiUi가 돌려준 draw를 창이 열려 있는 동안 불러요.
import { S, save, fmtNum } from './core.js';
import { STAGES } from './data.js';
import { QI, QI_TABS, HEROES, qiLv, qiSay, qiCost, canLearn, learn, qiGain, canReborn, RE_TOP, RE_EXP } from './grow.js';
import { LINES } from './mu.js';
import { put, putH, tog, anim, POP, GLOW, headHTML, holdOf, svg, IC } from './ui_kit.js';
import { pic } from './pics.js';
import { ICON } from './shop_ui.js';

const line = (d, w = 2) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`, solid = (d) => `<path d="${d}" fill="currentColor"/>`;
const INK = '#2a1c0d', etch = (d, w = 1.6) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`; // 채운 그림 위에 파는 금
const HEART = 'M12 20.800Q2.500 14 2.500 8.200A4.900 4.900 0 0 1 12 6.600A4.900 4.900 0 0 1 21.500 8.200Q21.500 14 12 20.800Z';
const ART = { // 항목마다의 빛깔과 그림
  atk: ['#ffb45a', ICON.atk], boss: ['#ff9ad0', ICON.boss], critK: ['#ffd24a', ICON.critK],
  skill: ['#c79bff', svg(solid('M11 3Q12 11 20.500 12.500Q12 14 11 22.500Q10 14 1.500 12.500Q10 11 11 3Z') + solid('M19.500 1Q19.900 4.200 23 4.700Q19.900 5.200 19.500 8.400Q19.100 5.200 16 4.700Q19.100 4.200 19.500 1Z'))],
  elem: ['#7ff0c8', svg(solid('M12.500 1.500Q20 8.500 20 14.800A8 7.700 0 0 1 4 14.800Q4 10.800 7.200 8.200Q7.800 11.400 9.800 12Q8.400 6.500 12.500 1.500Z') + etch('M12.500 12.500Q15.600 15 13.800 18.600'))],
  crit: ['#ff8a5a', svg(line('M12 1.800V6.600M12 17.400V22.200M1.800 12H6.600M17.400 12H22.200', 2.2) + line('M12 5.200A6.800 6.800 0 1 1 11.990 5.200Z') + solid('M12 9.300A2.700 2.700 0 1 1 11.990 9.300Z'))],
  haste: ['#8fe4ff', svg(line('M8 20.500L20.500 3.500M3 15.500L11.500 4M13.500 21.500L21.500 10.500', 2.4))],
  cool: ['#ffe45a', svg(solid('M14.500 1.500L4.500 13.500H10.800L8 22.500L19.500 9.300H12.800Z'))],
  hp: ['#ff7a5a', ICON.hp], def: ['#8fb4ff', ICON.def],
  dodge: ['#b8ffd8', svg(line('M2.500 8H14.500A3 3 0 1 0 11.500 5M2.500 12.500H18.500A3 3 0 1 1 15.500 15.500M2.500 17H10.500', 2.2))],
  leech: ['#ff6f8a', svg(solid(HEART) + etch('M12 8.500V16M8.250 12.250H15.750', 2.4))],
  move: ['#ffe08a', svg(solid('M7.500 2.500H14.500V11.500Q15.500 14 19 14.600Q22 15.200 22 18V20H6V15.500Q8 10 7.500 2.500Z') + line('M2 7.500H4.800M1.500 12H4.400M2 16.500H3.800', 1.9))],
  exp: ['#7fc4ff', ICON.exp], coin: ['#ffd976', ICON.coin], drop: ['#8fe07a', ICON.drop],
  fine: ['#d08cff', svg(solid('M6.500 3H17.500L22.500 9.500L12 22L1.500 9.500Z') + etch('M2 9.500H22M8.300 9.500L12 21M15.700 9.500L12 21M7 3.300L8.300 9.500L12 3.300L15.700 9.500L17 3.300', 1.1))],
  uniq: ['#ffb43a', svg(solid('M12 1L14.400 4.800V14.500H9.600V4.800ZM6 14.500H18V17.200H6ZM10.600 17.200H13.400V22.800H10.600Z') + line('M4 3.500L6 6M20 3.500L18 6M3 10H5.500M21 10H18.500', 1.7))],
  rich: ['#ff8f8f', svg(solid('M2 6L7 11L12 3L17 11L22 6L19.800 17.500H4.200ZM4.500 19H19.500V21.500H4.500Z'))],
  idle: ['#a8c8ff', svg(solid('M13.500 2.200A10 10 0 1 0 21.800 14.800A8.400 8.400 0 0 1 13.500 2.200Z') + solid('M18.500 3.200Q18.800 5.700 21.300 6Q18.800 6.300 18.500 8.800Q18.200 6.300 15.700 6Q18.200 5.700 18.500 3.200Z'))],
  gain: ['#9fe8ff', svg(line('M4 12A8 8 0 0 1 17.500 6.200M20 12A8 8 0 0 1 6.500 17.800', 2.3) + solid('M19.500 1.800V8.800H12.500ZM4.500 22.200V15.200H11.500Z') + solid('M12 9.300A2.700 2.700 0 1 1 11.990 9.300Z'))],
  speed: ['#c0a8ff', svg(`${solid('M2.500 17.500L8 12L2.500 6.500H6.500L12 12L6.500 17.500ZM10 17.500L15.500 12L10 6.500H14L19.500 12L14 17.500Z')}${line('M21.500 5V19', 2)}`)],
  auto: ['#9fdcff', IC.lamp],
  bag: ['#e0b07a', svg(solid('M4.800 8H19.200L21 21.500H3Z') + line('M8.300 8V6A3.700 3.700 0 0 1 15.700 6V8', 2.1) + etch('M12 11.200V18.200M8.500 14.700H15.500', 2.2))],
  rest: ['#9fb8ff', svg(solid('M5.500 2H18.500V5L13.600 12L18.500 19V22H5.500V19L10.400 12L5.500 5Z') + etch('M8.800 5.500H15.200M8.500 19H15.500', 1.5))],
  brew: ['#ff9a7a', svg(solid('M9.200 1.500H14.800V4H13.800V8Q19.800 10 19.800 15.300A7.800 7 0 0 1 4.200 15.300Q4.200 10 10.200 8V4H9.200Z') + etch('M6.300 14.200Q9.200 12.600 12 14.200T17.700 14.200', 1.5))],
  forge: ['#ffc27a', svg(solid('M2.500 6L8 2.500H16L20.500 6.500V10.500H9.500L2.500 9ZM11 10.500H15V22.500H11Z'))],
  start: ['#c9e6a8', svg(solid('M2 22V17.500H8V13H14V8.500H22V22Z') + solid('M7.500 1L12 6.500H9.200V10H5.800V6.500H3Z'))],
  ...Object.fromEntries(HEROES.map((id) => [id, [LINES[id].color, '']])), // 캐릭터는 그 무기 그림을 나중에 넣어요
};
const NOTE = { auto: '권장 전투력 달성 시 보스 자동 도전' }, noteOf = (id) => NOTE[id] || (HEROES.includes(id) ? LINES[id].say[0] : ''); // 한 번만 사는 것에 붙는 설명. 캐릭터는 첫 직업의 소개예요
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
.h-qi .h-scroll{min-height:min(560px,68vh)}
.qi-tabs{position:sticky;top:0;z-index:4;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px;margin:0 -6px;padding:3px 6px 9px;background:linear-gradient(180deg,#2b2723 86%,rgba(43,39,35,0))}
.qi-tab{height:42px;border:2px solid #7d5b26;background:linear-gradient(180deg,#4b4132,#231c14);box-shadow:0 0 0 1px #120c07,inset 0 2px 5px rgba(0,0,0,.5);color:rgba(244,239,226,.8)}
.qi-tab b{font-size:15.5px;line-height:1.2;white-space:nowrap}
.qi-tab.on{border-color:#ffe08a;background:linear-gradient(180deg,#f4d996,#d9aa52 52%,#bf8a36);color:#2a1c0d;box-shadow:0 0 0 1px #120c07,0 0 9px rgba(255,205,100,.45)}
.qi-tab .h-red{right:-3px;top:-4px;width:12px;height:12px}
.qi-list{display:grid;gap:6px}
.qi-tip{padding:0 2px 1px;font-size:14px;line-height:1.35;color:rgba(244,239,226,.72)}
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
@media (max-width:380px){.qi-row{gap:8px;padding-left:7px}.qi-i{width:40px;height:40px;padding:7px}.h-qi .qi-buy{width:68px}.qi-tab b{font-size:14.5px}}
@media (max-height:480px){.qi-top{padding:7px 9px}.qi-l{margin:3px 0 6px;font-size:13px}.h-qi .qi-go{height:42px}.h-qi .h-scroll{min-height:0}.qi-tab{height:36px}}
`;
export const QI_HTML = `<section class="h-sheet h-qi h-stn" role="dialog" aria-label="내공">${headHTML('내공', `<em>내공력</em>${ORB}<b></b>`)}
<div class="h-scroll"><div class="qi-top"><p class="qi-h"><b>환생</b><i></i><em></em></p>
<ul class="qi-l"><li><em>획득</em><span class="g"></span></li><li><em>초기화</em><span class="r">레벨, 전직, 스킬, 장비, 스테이지</span></li><li><em>유지</em><span class="k">은자, 도감, 수련, 내공, 경지, 동료</span></li></ul>
<button class="h-b h-big qi-go h-gold h-lac" type="button"></button></div>
<div class="qi-tabs">${QI_TABS.map(([id, name]) => `<button class="h-b qi-tab" data-t="${id}" type="button"><b>${name}</b><span class="h-red" hidden></span></button>`).join('')}</div>
${QI_TABS.map(([tab, , ids]) => `<div class="qi-list" data-p="${tab}" hidden>${tab === 'way' ? '<p class="qi-tip">전직, 환생할 때 선택 가능</p>' : ''}${ids.map((id) => `<div class="qi-row" data-q="${id}" style="--qc:${ART[id][0]}"><i class="qi-i">${ART[id][1]}</i><div class="qi-t"><p class="qi-n"><b>${QI[id].name}</b><i></i></p><p class="qi-v"></p></div><button class="h-b qi-buy h-lac" type="button"><b></b><span>${ORB}<em></em></span></button></div>`).join('')}</div>`).join('')}</div></section>`;

export function makeQiUi(U, sheet) {
  const { q, qa, press, play, poor, call } = U;
  const own = q('.h-sp b', sheet), top = q('.qi-top', sheet), times = q('.qi-h i', sheet), exp = q('.qi-h em', sheet), gain = q('.qi-l .g', sheet), go = q('.qi-go', sheet);
  const why = () => (canReborn() ? '' : `스테이지 ${STAGES[RE_TOP - 1].no} 클리어 필요`);
  press(go, () => { const w = why(); if (w) { poor(go, w); return; } call('rebirth'); });
  const box = q('.h-scroll', sheet), bar = q('.qi-tabs', sheet), pages = qa('.qi-list', sheet).map((e) => ({ e, id: e.dataset.p }));
  let tab = 'atk'; // 보고 있는 탭
  const tabs = qa('.qi-tab', sheet).map((e, i) => {
    const id = e.dataset.t, o = { e, id, ids: QI_TABS[i][2], red: q('.h-red', e) };
    press(e, () => { if (tab === id) return; tab = id; draw(); const p = pages.find((v) => v.id === id).e, y = p.offsetTop - bar.offsetHeight - box.offsetTop; if (box.scrollTop > y) box.scrollTop = y; anim(p, [{ opacity: 0.2, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], 200); }); return o;
  });
  const rows = qa('.qi-row', sheet).map((e) => {
    const id = e.dataset.q, hero = HEROES.includes(id), o = { e, id, at: e.parentNode.dataset.p, lv: q('.qi-n i', e), v: q('.qi-v', e), go: q('.qi-buy', e), t: q('.qi-buy>b', e), c: q('.qi-buy em', e), ic: q('.qi-i', e) }; if (hero) o.ic.innerHTML = pic('sword', 6, id); // 새 캐릭터는 그 무기 그림이에요
    holdOf(press, o.go, (held) => {
      if (!learn(id)) { if (!held) poor(o.go, qiLv(id) >= QI[id].max ? (QI[id].max > 1 ? '최대 레벨입니다' : '이미 구매했습니다') : '내공력이 부족합니다'); return false; }
      const first = qiLv(id) === 1; save(); U.refresh(); draw(); play('level', { gain: held ? 0.3 : 0.5 }); if (first) { play('gong', { gain: 0.45 }); U.log(hero ? '신규 캐릭터' : QI[id].max > 1 ? '내공 강화' : '해금', QI[id].name, ART[id][0]); }
      anim(o.ic, first ? [{ transform: 'scale(1.9)', filter: 'brightness(3)' }, { transform: 'none', filter: 'none' }] : POP, first ? 620 : 300); anim(o.lv, GLOW, 480); return true;
    }); return o;
  });
  function draw() {
    put(own, fmtNum(S.qi)); const can = canReborn();
    put(times, S.re ? `${S.re}회` : ''); put(exp, S.re ? `경험치 획득 +${Math.round(RE_EXP * S.re * 100)}%` : '');
    put(gain, `내공력 +${fmtNum(qiGain())}, 경험치 획득 +${Math.round(RE_EXP * 100)}%`);
    put(go, can ? '환생' : why()); tog(go, 'no', !can); tog(top, 'can', can);
    for (const p of pages) if (p.e.hidden === (p.id === tab)) p.e.hidden = p.id !== tab;
    for (const o of tabs) { const has = o.ids.some((id) => canLearn(id)); tog(o.e, 'on', o.id === tab); if (o.red.hidden === has) o.red.hidden = !has; }
    for (const o of rows) {
      if (o.at !== tab) continue; const n = qiLv(o.id), m = QI[o.id], max = n >= m.max, one = m.max === 1; put(o.lv, one ? '' : `Lv.${n}`); tog(o.e, 'has', n > 0);
      putH(o.v, noteOf(o.id) || `${qiSay(o.id)}${max ? '' : ` → <b>${qiSay(o.id, 1)}</b>`}`); put(o.t, max ? (one ? '보유 중' : '최대') : one ? '해금' : '강화'); tog(o.go, 'max', max); put(o.c, max ? '' : fmtNum(qiCost(o.id))); tog(o.go, 'no', !max && !canLearn(o.id));
    }
  }
  return { draw };
}
