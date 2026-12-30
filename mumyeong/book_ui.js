// 도감 창: 스테이지마다 장비 여섯 칸과 고유 무기를 모아요. 다 모으면 능력치가 영영 올라요. '파밍하러 가기'를 누르면 그 스테이지로 가서 자동으로 사냥해요.
// 줄 하나가 스테이지 하나예요. 위에는 이름과 모은 수, 가운데는 그림 일곱, 아래는 받을 능력치와 단추예요.
// screen.js가 BOOK_CSS와 BOOK_HTML을 자기 것에 끼워 넣고, makeBookUi가 돌려준 draw를 창이 열려 있는 동안 불러요.
import { S, clamp, PER, SLOT_IDS } from './core.js';
import { ZONES, STAGES, stageNow, stageLock, OPT, SLOT_NAME, GRADE, bookOf, bookSum, ownCount, hasPiece, uniqName, uqLeft, legK, BOOK_ALL } from './data.js';
import { UNIQ, uniqSay } from './uniq.js';
import { put, putH, tog, anim, POP, headHTML, cut, GOLD } from './ui_kit.js';
import { pic } from './pics.js';

const pct = (v) => `${+(v * 100).toFixed(1)}%`;
const gain = ([id, v]) => `${OPT[id].name} +${pct(v)}`;

export const BOOK_CSS = `
.bk-sum{flex:none;display:flex;flex-wrap:wrap;gap:3px 12px;min-height:25px;padding:0 3px 8px;font-size:14px;line-height:1.35;color:#c9e6a8;font-variant-numeric:tabular-nums}
.bk-sum em{color:rgba(244,239,226,.6)}
.bk-tabs{flex:none;display:flex;gap:4px;margin:0 -4px;padding:2px 4px 9px;overflow-x:auto;overscroll-behavior:contain;touch-action:pan-x;scrollbar-width:none}
.bk-tabs::-webkit-scrollbar{display:none}
.bk-tabs .h-zt{flex:1 0 58px}
.bk-list{display:grid;gap:6px;padding-top:2px}
.bk-row{padding:8px 9px 9px;border:2px solid #7d5b26;background:linear-gradient(180deg,rgba(20,15,10,.5),rgba(20,15,10,.78));box-shadow:0 0 0 1px #120c07,inset 0 2px 6px rgba(0,0,0,.5)}
.bk-row.all{border-color:#ffe08a;box-shadow:0 0 0 1px #120c07,0 0 9px rgba(255,205,100,.35),inset 0 0 14px rgba(255,205,100,.14)}
.bk-row.no{opacity:.5}
.bk-t{display:flex;align-items:baseline;gap:6px;white-space:nowrap}
.bk-t b{overflow:hidden;font-size:16.5px;line-height:1.3;text-overflow:ellipsis;color:var(--g2)}
.bk-t u{text-decoration:none;color:#fff}
.bk-t em{margin-left:auto;font:700 14.5px/1.3 var(--fb);color:#fff;font-variant-numeric:tabular-nums}
.bk-row.all .bk-t em{color:#ffe08a}
.bk-p{display:grid;grid-template-columns:repeat(6,minmax(0,1fr)) minmax(0,1.5fr);gap:4px;margin:5px 0 6px}
.bk-p i{position:relative;height:42px;padding:4px;background:#141210;box-shadow:inset 0 0 0 1.5px #4a4540,inset 0 3px 7px 1px #000}
.bk-p i>svg{opacity:.26;filter:grayscale(1) brightness(.55)}
.bk-p i.on{background:radial-gradient(circle,#5a4526,#1b1510 78%);box-shadow:inset 0 0 0 1.5px #e3b55c}
.bk-p i.on>svg{opacity:1;filter:none}
.bk-p i.u{box-shadow:inset 0 0 0 1.5px color-mix(in srgb,var(--uc) 45%,#2a2420),inset 0 3px 7px 1px #000}
.bk-p i.u.on{background:radial-gradient(circle,color-mix(in srgb,var(--uc) 46%,#15110d),#15110d 80%);box-shadow:inset 0 0 0 2px var(--uc),0 0 8px color-mix(in srgb,var(--uc) 60%,transparent)}
.bk-e{font-size:14px;line-height:1.45;color:rgba(244,239,226,.62)}
.bk-e p{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.bk-e p.on{color:#c9e6a8}
.bk-e b{margin-right:6px;font:700 14px/1.45 var(--fb);color:rgba(244,239,226,.8)}
.bk-e .q b{color:var(--uc)}
.bk-e .q.wrap{white-space:normal}
.bk-b{display:flex;align-items:center;gap:8px;margin-top:5px}
.bk-b span{flex:1;min-width:0;font-size:13px;line-height:1.3;color:rgba(244,239,226,.62);font-variant-numeric:tabular-nums}
.h-book .bk-go{flex:none;height:44px;padding:0 15px;font:700 15.5px/1 var(--fh);color:#2a1c0d}
.h-book .bk-go::before{clip-path:${cut(6)};border:0;background:${GOLD}}
.h-book .bk-go.here{color:rgba(244,239,226,.75)}.h-book .bk-go.here::before{background:#2c2620}
.bk-row.no .bk-go{color:rgba(244,239,226,.6)}.bk-row.no .bk-go::before{background:#3a342d}
@media (max-height:700px){.bk-p i{height:36px}}
`;
export const BOOK_HTML = `<section class="h-sheet h-book h-stn" role="dialog" aria-label="도감">${headHTML('도감', '<em>완성</em><b></b>')}
<p class="bk-sum"></p><div class="bk-tabs">${ZONES.map((z, k) => `<button class="h-b h-zt" data-z="${k}" type="button"><b>${z.short}</b><small></small></button>`).join('')}</div>
<div class="h-scroll"><div class="bk-list">${Array.from({ length: PER }, () => `<div class="bk-row"><p class="bk-t"><b><u></u> <span></span></b><em></em></p><div class="bk-p">${'<i></i>'.repeat(SLOT_IDS.length)}<i class="u"></i></div><div class="bk-e"><p class="s"><b>장비 6종</b><span></span></p><p class="q"><b></b><span></span></p></div><div class="bk-b"><span></span><button class="h-b bk-go h-lac" type="button"></button></div></div>`).join('')}</div></div></section>`;

export function makeBookUi(U, sheet) {
  const { q, qa, press, poor, call } = U;
  let zone = 0;
  const all = q('.h-sp b', sheet), sum = q('.bk-sum', sheet), strip = q('.bk-tabs', sheet), box = q('.h-scroll', sheet);
  const tabs = qa('.h-zt', sheet).map((e, z) => { press(e, () => { if (zone === z) return; zone = z; draw(); box.scrollTop = 0; rows.forEach((o, n) => anim(o.e, [{ opacity: 0.2, transform: 'translateY(5px)' }, { opacity: 1, transform: 'none' }], 200, { delay: n * 24, fill: 'backwards' })); }); return { e, n: q('small', e) }; });
  const rows = qa('.bk-row', sheet).map((e, n) => {
    const o = { e, key: '', no: q('.bk-t u', e), name: q('.bk-t span', e), n: q('.bk-t em', e), p: [...q('.bk-p', e).children], set: q('.bk-e .s', e), uq: q('.bk-e .q', e), left: q('.bk-b span', e), go: q('.bk-go', e) };
    press(o.go, () => { const i = zone * PER + n, why = stageLock(i); if (why) { poor(o.go, why); return; } call('farm', i); });
    return o;
  });
  const full = (i) => S.own[i] === BOOK_ALL, seen = (z) => { let n = 0; for (let k = 0; k < PER; k++) n += (full(z * PER + k) ? 1 : 0) + (S.uq[z * PER + k] ? 1 : 0); return n; };
  function draw() {
    let done = 0; for (let i = 0; i < STAGES.length; i++) done += (full(i) ? 1 : 0) + (S.uq[i] ? 1 : 0);
    put(all, `${done}/${STAGES.length * 2}`);
    const t = bookSum(), got = Object.keys(t).filter((k) => t[k] > 0); putH(sum, got.length ? got.map((k) => `<span>${gain([k, t[k]])}</span>`).join('') : '<em>완성한 도감 없음</em>');
    tabs.forEach((o, z) => { tog(o.e, 'on', z === zone); tog(o.e, 'no', z * PER > S.top); put(o.n, `${seen(z)}/${PER * 2}`); });
    const now = S.beaten > 0 ? stageNow().i : -1;
    rows.forEach((o, n) => {
      const i = zone * PER + n, T = STAGES[i], B = bookOf(i), u = UNIQ[i], own = ownCount(i), lk = !!stageLock(i), hunt = i === now && S.auto, key = `${S.way}|${i}`;
      if (o.key !== key) { o.key = key; SLOT_IDS.forEach((k, j) => { o.p[j].innerHTML = pic(k, T.set, S.way); o.p[j].setAttribute('aria-label', SLOT_NAME[k]); }); o.p[6].innerHTML = pic('sword', T.set, S.way, i); o.e.style.setProperty('--uc', u.c); put(o.no, T.no); put(o.name, T.name); }
      put(o.n, `${own + (B.hasUniq ? 1 : 0)}/7`); SLOT_IDS.forEach((k, j) => tog(o.p[j], 'on', hasPiece(i, k))); tog(o.p[6], 'on', B.hasUniq);
      tog(o.e, 'all', B.hasSet && B.hasUniq); tog(o.e, 'no', lk);
      put(q('span', o.set), gain(B.set)); tog(o.set, 'on', B.hasSet);
      put(q('b', o.uq), uniqName(i)); put(q('span', o.uq), gain(B.uniq)); tog(o.uq, 'on', B.hasUniq);
      put(o.left, lk ? '' : B.hasUniq ? `${GRADE[S.uq[i]].name} | ${uniqSay(i, legK(S.uq[i]))}` : `고유 무기 확정까지 ${uqLeft(i)}마리`);
      put(o.go, lk ? '잠김' : hunt ? '사냥 중' : '파밍하러 가기'); tog(o.go, 'here', hunt);
    });
  }
  return { draw, aim() { // 창을 열 때: 지금 있는 지역을 펴요
    zone = clamp(stageNow().zone, 0, ZONES.length - 1); draw(); const e = tabs[zone].e; strip.scrollLeft = Math.max(0, e.offsetLeft - strip.clientWidth / 2 + e.offsetWidth / 2);
  }, pop(i) { const o = rows[i % PER]; if (Math.floor(i / PER) === zone && o) anim(o.e, POP, 320); } };
}
