// 동료 창: 난입 고수 여덟을 줄로 보여 줘요. 합류한 줄을 누르면 데리고 다니고, 데리고 다니던 동료를 또 누르면 쉬게 해요.
// 셈은 여기 없어요. 이긴 횟수와 별과 능력치는 data.js의 MATE, 들판에서 싸우는 몸은 mate.js예요. 클래스는 mt-로 시작해요.
// screen.js가 MATE_CSS와 MATE_HTML을 자기 것에 끼워 넣고, makeMateUi가 돌려준 draw를 창이 열려 있는 동안 불러요.
import { S, save, fmtNum } from './core.js';
import { RIVALS } from './rival.js';
import { MATE, OPT, mateStar, mateNext, mateGive, mateSum, mateTake, masterTitle } from './data.js';
import { DUET, SIGN } from './duo.js';
import { maskPic } from './pics.js';
import { STAR_PIC } from './star_ui.js';
import { put, putH, tog, setX, anim, POP, headHTML } from './ui_kit.js';

const TOP = MATE.up.length;

export const MATE_CSS = `
.h-mate .h-scroll{min-height:min(470px,60vh)}
.mt-tip{padding:0 2px 7px;font-size:14px;line-height:1.35;color:rgba(244,239,226,.72)}
.mt-list{display:grid;gap:6px}
.mt-row{--mc:#9fdcff;position:relative;display:flex;align-items:center;gap:10px;width:100%;min-height:66px;padding:6px 9px 9px;overflow:hidden;text-align:left;border:2px solid #7d5b26;background:linear-gradient(180deg,rgba(20,15,10,.5),rgba(20,15,10,.78));box-shadow:0 0 0 1px #120c07,inset 0 2px 6px rgba(0,0,0,.5);color:#f4efe2;touch-action:pan-y}
.mt-row.has{border-color:color-mix(in srgb,var(--mc) 46%,#6f4f1e)}
.mt-row.on{border-color:#ffe08a;box-shadow:0 0 0 1px #120c07,0 0 11px rgba(255,205,100,.5),inset 0 0 18px rgba(255,205,100,.16)}
.mt-i{flex:none;display:grid;place-items:center;width:48px;height:50px}
.mt-i svg{width:100%;height:100%}
.mt-row:not(.has) .mt-i{filter:grayscale(1) brightness(.42)}
.mt-t{flex:1;min-width:0}
.mt-t>span{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mt-n em{margin-right:5px;font-size:13px;color:rgba(244,239,226,.64)}
.mt-n b{font:700 16.5px/1.35 var(--fb);color:var(--mc)}
.mt-g{font-size:14px;line-height:1.4;font-variant-numeric:tabular-nums}
.mt-g b{color:#c9e6a8}
.mt-d{font-size:13.5px;line-height:1.4;color:rgba(244,239,226,.8)}
.mt-d b{margin-right:6px;font:700 14px/1.4 var(--fb);color:var(--mc)}
.mt-row:not(.has) .mt-d,.mt-row:not(.has) .mt-d b{color:rgba(244,239,226,.52)}
.mt-row:not(.has) .mt-n b,.mt-row:not(.has) .mt-g,.mt-row:not(.has) .mt-g b{color:rgba(244,239,226,.52)}
.mt-r{flex:none;display:grid;justify-items:end;gap:5px;min-width:88px}
.mt-5{display:inline-flex;gap:1px}
.mt-5 i{flex:none;width:16px;height:16px;color:rgba(255,246,224,.2)}
.mt-5 i.on{color:#ffd24a;filter:drop-shadow(0 0 3px rgba(255,186,60,.75))}
.mt-c{font-size:13px;line-height:1.2;color:rgba(244,239,226,.72);font-variant-numeric:tabular-nums}
.mt-c b{display:inline-block;padding:2px 7px 3px;font:700 13px/1.2 var(--fb);color:#2a1c0d;background:linear-gradient(180deg,#f4d996,#d9aa52)}
.mt-row>.st-b{position:absolute;left:0;right:0;bottom:0}
@media (max-width:380px){.mt-row{gap:8px;padding-left:7px;padding-right:7px}.mt-i{width:42px}.mt-n em{display:none}.mt-r{min-width:80px}.mt-5 i{width:15px;height:15px}}
@media (max-height:480px){.h-mate .h-scroll{min-height:0}.mt-row{min-height:58px}}
`;
export const MATE_HTML = `<section class="h-sheet h-mate h-stn" role="dialog" aria-label="동료">${headHTML('동료', '<em>합류</em><b></b>')}
<div class="h-scroll"><p class="mt-tip">난입 고수를 이기면 합류</p><div class="mt-list">${RIVALS.map((R, i) => `<button class="h-b mt-row" data-i="${i}" type="button" style="--mc:${R.mate.c}"><span class="mt-i">${maskPic(R.fig.mask)}</span><span class="mt-t"><span class="mt-n"><em>${R.nick}</em><b>${R.name}</b></span><span class="mt-g"></span>${DUET.on ? `<span class="mt-d"><b>${SIGN[i].name}</b>${SIGN[i].use}</span>` : ''}</span><span class="mt-r"><span class="mt-5">${`<i>${STAR_PIC}</i>`.repeat(TOP)}</span><span class="mt-c"></span></span><s class="st-b"><i></i></s></button>`).join('')}</div></div></section>`;

export function makeMateUi(U, sheet) {
  const { q, qa, press, play, poor } = U, sum = q('.h-sp b', sheet);
  const rows = qa('.mt-row', sheet).map((e, i) => {
    const o = { e, i, g: q('.mt-g', e), c: q('.mt-c', e), s: qa('.mt-5 i', e), ic: q('.mt-i', e), bar: q('.st-b i', e) };
    press(e, () => { if (!mateStar(i)) { poor(e, '아직 합류하지 않았습니다'); return; } mateTake(i); save(); U.refresh(); draw(); if (S.mate === i) { play('level', { gain: 0.4 }); anim(o.ic, POP, 300); U.log('동료', masterTitle(RIVALS[i]), RIVALS[i].mate.c); } });
    return o;
  });
  function draw() {
    put(sum, `${mateSum()}/${RIVALS.length}`);
    for (const o of rows) {
      const n = mateStar(o.i), on = S.mate === o.i, g = mateNext(o.i), [id, v] = mateGive(o.i);
      tog(o.e, 'has', n > 0); tog(o.e, 'on', on); put(o.g, `${OPT[id].name} +${Math.round(v * 100)}%`); putH(o.c, on ? '<b>동행 중</b>' : n >= TOP ? '최고' : n ? `승리 ${fmtNum(g.n)}/${g.to}` : '');
      o.s.forEach((x, k) => tog(x, 'on', k < n)); setX(o.bar, n ? (n >= TOP ? 1 : g.k) : 0);
      o.e.setAttribute('aria-pressed', on);
    }
  }
  return { draw };
}
