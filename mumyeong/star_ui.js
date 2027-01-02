// 사냥터 숙련을 보여 주는 것: 들판 위쪽 가운데의 사냥터 이름과 별 셋, 이동 창의 별과 모은 별 한 줄. 누르면 이동 창이 열려요.
// 별 옆의 그림은 그 사냥터의 특산(잘 나오는 칸), 맨 아래의 열 개의 점은 대두목까지 잡은 우두머리의 수예요(hunt.js).
// 셈은 여기 없어요. data.js의 STAR에 있어요. 클래스는 st-로 시작해요(들판의 이름표만 h-stg예요).
// screen.js가 STAR_CSS, STAR_HTML, STAR_ROW를 자기 것에 끼워 넣고, makeStarUi가 돌려준 draw를 1초에 네 번, row를 이동 창을 그릴 때 불러요.
import { S, fmtNum, arena } from './core.js';
import { stageNow, starOf, starNext, starSum, starK, STAR_N, STAR_K, STAR_TOP, favOf } from './data.js';
import { put, putH, tog, setX, anim, svg } from './ui_kit.js';
import { pic } from './pics.js';
import { HUNT } from './hunt.js';

export const STAR_PIC = svg('<path d="M12 1.600L15.200 8.300L22.500 9.200L17.100 14.200L18.500 21.400L12 17.900L5.500 21.400L6.900 14.200L1.500 9.200L8.800 8.300Z" fill="currentColor"/>');
export const STARS = `<span class="st-3">${`<i>${STAR_PIC}</i>`.repeat(3)}</span>`; // 별 셋. 얻은 만큼 켜요
export const starsOf = (n) => STARS.replace(/<i>/g, () => (n-- > 0 ? '<i class="on">' : '<i>')); // n개가 켜진 별 셋

export const STAR_CSS = `
.st-3{display:inline-flex;gap:1px;vertical-align:-2px}
.st-3 i{flex:none;width:15px;height:15px;color:rgba(255,246,224,.24)}
.st-3 i.on{color:#ffd24a;filter:drop-shadow(0 0 3px rgba(255,186,60,.75))}
.st-b{display:block;overflow:hidden;height:3px;background:rgba(0,0,0,.55);text-decoration:none}
.st-b i{display:block;height:100%;background:linear-gradient(90deg,#c98f2e,#ffe08a);transform-origin:0 50%;transform:scaleX(0)}
.h-stg{position:absolute;z-index:3;left:calc(var(--sl) + 142px);right:calc(var(--sr) + 100px);top:calc(var(--st) + 8px);display:grid;justify-items:center;align-content:start;min-height:48px;padding:4px 16px 5px;overflow:hidden;color:#fff;text-align:center;background:linear-gradient(90deg,rgba(14,10,7,0),rgba(14,10,7,.64) 24%,rgba(14,10,7,.64) 76%,rgba(14,10,7,0))}
.h-stg[hidden],.h-root:not([data-m=field]) .h-stg,.h-root.boss .h-stg{display:none}
.h-stg b{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:700 14px/1.35 var(--fb);text-shadow:0 1px 2px #000}
.h-stg .st-3{height:16px}
.st-r{display:flex;align-items:center;gap:6px;height:18px}
.st-f{flex:none;width:20px;height:20px;text-decoration:none}
.st-f:empty{display:none}
.st-f svg,.h-fv svg{display:block;width:100%;height:100%}
.st-d{display:flex;align-items:center;gap:3px;height:12px;margin-top:3px}
.st-d i{width:6px;height:6px;border-radius:50%;background:rgba(0,0,0,.5);box-shadow:inset 0 0 0 1px rgba(255,214,150,.5)}
.st-d i:last-child{width:13px;height:12px;margin-left:1px;border-radius:0;background:rgba(255,214,150,.42);box-shadow:none;clip-path:polygon(0 0,24% 30%,76% 30%,100% 0,90% 66%,50% 100%,10% 66%)}
.st-d i.on{background:#ff9a3a;box-shadow:0 0 5px #ff7a2a,inset 0 0 0 1px #ffe0a8}
.st-d i.on:last-child{background:#ff5a2a;box-shadow:none}
.st-d.full i{animation:st-full .42s ease-in-out infinite alternate}
@keyframes st-full{from{filter:brightness(1)}to{filter:brightness(1.9)}}
.h-stg .st-b{width:84px;max-width:100%;margin-top:3px}
.h-cell{position:relative}
.h-cn1{display:flex;align-items:baseline}
.h-cn1 span{flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis}
.h-cn1 em{flex:none;margin-left:auto;padding-left:6px;font:400 12.5px/1 var(--fb);color:rgba(244,239,226,.78);font-variant-numeric:tabular-nums}
.h-c2 .st-3 i{width:16px;height:16px}
.h-cell>.st-b{position:absolute;left:0;right:0;bottom:0}
.st-t{position:relative;display:flex;align-items:center;gap:7px;height:38px;margin-bottom:5px;padding:0 10px 2px;background:rgba(8,5,3,.5);box-shadow:inset 0 0 0 1px rgba(214,170,92,.34);font-size:14.5px;color:rgba(244,239,226,.86);font-variant-numeric:tabular-nums}
.st-t>i{flex:none;width:18px;height:18px;color:#ffd24a}
.st-t b{font:700 16px/1 var(--fb);color:#fff}
.st-t span{margin-left:auto}
.st-t em{color:#8ff08a}
.st-t .st-b{position:absolute;left:0;right:0;bottom:0}
@media (max-width:380px){.h-stg{left:calc(var(--sl) + 134px);right:calc(var(--sr) + 92px);padding:4px 10px 0}.h-stg b{font-size:13px}.h-cn1 em{padding-left:4px;font-size:11.5px}}
@media (orientation:landscape),(min-width:901px){.h-stg{left:calc(var(--sl) + 168px);right:auto;width:190px}}
`;
export const STAR_HTML = `<button class="h-b h-stg" type="button" aria-label="사냥터" hidden><b></b><span class="st-r"><s class="st-f"></s>${STARS}</span><s class="st-b"><i></i></s>${HUNT.dae.on ? `<span class="st-d">${'<i></i>'.repeat(HUNT.dae.need)}</span>` : ''}</button>`;
export const STAR_ROW = `<p class="st-t"><i>${STAR_PIC}</i><b></b><span>공격력, 체력 <em></em></span><s class="st-b"><i></i></s></p>`; // 이동 창 맨 위: 모은 별과 지금까지 오른 능력치

export function makeStarUi(U, e, rowE) {
  const { q, qa, press } = U, name = q('b', e), s = qa('.st-3 i', e), bar = q('.st-b i', e), sum = q('b', rowE), up = q('em', rowE), rb = q('.st-b i', rowE), fav = q('.st-f', e), pips = qa('.st-d i', e); let at = -1, was = 0, got = -1;
  press(e, () => U.open('map'));
  function draw() {
    const on = !!S.way && !arena.on; if (e.hidden === on) e.hidden = !on; if (!on) return;
    const T = stageNow(), n = starOf(T.i); put(name, `${T.no} ${T.name}`); putH(fav, favOf(T) ? pic(favOf(T), T.set, S.way) : ''); s.forEach((o, k) => tog(o, 'on', k < n)); setX(bar, starNext(T.i).k);
    if (at === T.i && n > was) anim(s[n - 1], [{ transform: 'scale(4.2) rotate(-50deg)', opacity: 0, filter: 'brightness(3)' }, { transform: 'scale(1.5)', opacity: 1, filter: 'brightness(2)', offset: 0.55 }, { transform: 'none', opacity: 1, filter: 'none' }], 760); // 새로 붙은 별
    at = T.i; was = n; if (!pips.length || got === S.dae) return;
    pips.forEach((o, k) => tog(o, 'on', k < S.dae)); tog(pips[0].parentNode, 'full', S.dae >= pips.length); if (got >= 0 && S.dae > got) anim(pips[S.dae - 1], [{ transform: 'scale(5)', filter: 'brightness(3)' }, { transform: 'none', filter: 'none' }], 620); got = S.dae; // 우두머리를 하나 잡을 때마다 점이 하나 켜져요
  }
  function row() { const n = starSum(), to = Math.min(STAR_TOP, (Math.floor(n / STAR_N) + 1) * STAR_N); put(sum, `${n}/${to}`); put(up, `+${Math.round(starK() * 100)}%${n < STAR_TOP ? ` → +${Math.round((Math.floor(n / STAR_N) + 1) * STAR_K * 100)}%` : ''}`); setX(rb, n < STAR_TOP ? (n % STAR_N) / STAR_N : 1); }
  return { draw, row };
}
export const countOf = (i) => { const g = starNext(i); return g.n > 0 ? `${fmtNum(Math.min(g.n, g.to))}/${fmtNum(g.to)}` : ''; }; // 다음 별까지 잡은 수
