// 창의 길. 번개 창으로 멀찍이 서서 줄지은 적을 꿰뚫고, 찌르며 뛰어들고, 창끝에서 번개가 갈라져 튀어요. 환생해서 여는 캐릭터예요.
// mu.js, field.js, data.js는 가져오지 않아요(돌고 도는 import가 돼요). 맨 아래의 spear 하나에 다 들어 있어요:
//   line 스킬 표, tint 빛깔, coat와 hat 차림, style과 basic 기본 공격, acts 기술 함수, grow 최고 레벨에서 커지는 것, fin 최고 레벨의 마무리, show 고르는 화면의 시범
//   role 스킬 창에 보이는 갈래, kin 자동 사냥이 그 기술을 무엇처럼 다룰지(mu.js의 ROLE, field.js의 GATHER와 LONG과 think에서 써요)
import { view, TAU, clamp, rnd, pick } from './core.js';

const NONE = {};
// 전직 단계마다 번개의 빛깔. TINT가 줄기, PALE이 곁가지예요. 두 빛깔을 섞어 써야 번개가 살아 보여요
const TINT = ['#a99bff', '#7fd4ff', '#c48cff', '#8fa2ff', '#5ff0ff', '#f1eaff'];
const PALE = ['#e3dcff', '#dcf5ff', '#f2dcff', '#ffe58a', '#e2fdff', '#b07cff'];
// 기본 공격. long 찌르는 길이, wide 그 줄의 폭, turn 세 번째에 돌려 베는 반지름(m), arc 번개가 옮겨붙는 수, blade 나란히 나가는 창날. more는 줄에 함께 걸린 적, spark는 번개가 옮겨붙은 적이 받는 몫
const HIT = { long: [4.6, 5, 5.6, 6.2, 6.8, 7.6], wide: [1.1, 1.3, 1.5, 1.9, 2.2, 2.6], turn: [3.4, 3.6, 3.9, 4.2, 4.5, 4.9], arc: [1, 1, 2, 3, 4, 5], blade: [1, 1, 1, 2, 2, 3], more: 0.6, spark: 0.35 };

// ───────── 그림: 모두 40 x 24 칸 ─────────
const P = (v) => `${Math.round(v * 100)}%`;
const I = (d, w = 2.6) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const G = (d) => `<path d="${d}" fill="currentColor"/>`, O = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor"/>`, K = (d) => `<path d="${d}" fill="#17110c"/>`; // K는 바탕색으로 파낸 자리
const turn = (n, g, a0 = 0) => Array.from({ length: n }, (_, i) => `<g transform="rotate(${Math.round(a0 + (i * 360) / n)} 20 12)">${g}</g>`).join('');
const put = (g, x, y, a = 0, k = 1) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${k})">${g}</g>`;
const pike = G('M18 0L7-4.2l3 4.2-3 4.2z') + I('M9 0H-17', 2.4), down = G('M0 11L-3.8 1.5 0 4l3.8-2.5z') + I('M0 3V-11', 2.2); // 오른쪽을 보는 창, 아래로 꽂히는 창
const ZIG = 'M2.6-10L-6 1.4h4.8L-2.6 10 6-2.4H1.2z', zig = G(ZIG);
const wing = G('M22 17Q23 5 38 1q-.5 5-4 7.5 2.5 0 4-.5-1.5 5-6 6.5 1.5.5 3 .2-4 5.5-13 2.3z');
const ART = {
  섬뢰창: I('M11 5.5a3.4 6.5 0 1 0 .1 0M22 5.5a3.4 6.5 0 1 0 .1 0', 2) + put(pike, 20, 12),
  산뢰창: [[0, 34], [12.2, 31], [-12.2, 31], [24.5, 25], [-24.5, 25]].map(([a, l]) => put(I(`M5 0H${l - 8}`, 2) + G(`M${l} 0l-8-2.8v5.6z`), 4, 12, a)).join(''),
  취우창: [[17, 3.5], [30, 7.5], [39, 12], [30, 16.5], [17, 20.5]].map(([x, y]) => put(G('M0 0l-8-2.7v5.4z') + I('M-8 0h-8', 2), x, y)).join(''),
  삼차뢰: I('M1 12h30M13 12q0-8 8-8h7M13 12q0 8 8 8h7', 2.6) + G('M40 12l-9-3.4v6.8zM36 4l-8-3v6zM36 20l-8-3v6z'),
  뇌행진: put(zig, 7, 15, 0, 0.62) + put(zig, 19, 13.5, 0, 0.8) + put(zig, 33, 11.5) + I('M1 23h38', 2),
  관천뢰: G('M1 12L9 4.5h30v15H9z') + '<path d="M9 12l6-3.5 4 6 6-6 4 5 9-2.5" fill="none" stroke="#17110c" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
  환뢰무: put(pike, 20, 12, -24, 0.86) + I('M3.5 9Q8 1 19 1.2M36.5 15q-4.5 8-15.5 7.8', 2.4),
  연뢰망: O(5, 18, 3) + O(15, 5, 3) + O(26, 18, 3) + O(36, 6, 3) + I('M5 18l6-4-2-2 6-7M15 5l3 7 3-1 5 7M26 18l3-6 2 1 5-7', 2),
  오창뢰진: I('M20 1.5L26.5 21.4 9.5 9.1h21L13.5 21.4z', 1.9) + O(20, 1.8, 2) + O(30.5, 9.1, 2) + O(26.5, 21.4, 2) + O(13.5, 21.4, 2) + O(9.5, 9.1, 2),
  뇌익선: wing + `<g transform="matrix(-1 0 0 1 40 0)">${wing}</g>` + O(20, 9, 2.4),
  역뢰창: put(pike, 8, 14, -90, 0.52) + put(pike, 20, 11.5, -90, 0.62) + put(pike, 32, 14, -90, 0.52) + I('M1 23h38', 2.2),
  팔뢰옥: I('M30.2 7.8l-6-6h-8.4l-6 6v8.4l6 6h8.4l6-6z', 1.9) + put(zig, 20, 12, 0, 0.66) + [[30.2, 7.8], [24.2, 1.8], [15.8, 1.8], [9.8, 7.8], [9.8, 16.2], [15.8, 22.2], [24.2, 22.2], [30.2, 16.2]].map(([x, y]) => O(x, y, 1.8)).join(''),
  돌뢰창: I('M2 4l6 8-6 8M10 4l6 8-6 8', 2.4) + put(pike, 27, 12, 0, 0.66),
  추창섬: I('M3 22q0-10 5-10t5 10M5.5 6a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0', 1.7) + I('M14 10l5-4 1 4.5 6-5', 2.2) + put(down, 32, 12),
  뇌린갑: G('M20 .5l13 4V12q0 7.5-13 11.5Q7 19.5 7 12V4.5z') + put(K(ZIG), 20, 11.5, 0, 0.74),
  인뢰삭: G('M1 12l9-6.5v13z') + I('M9 12h6', 2.6) + I('M15 12l6-5 1 3.5 8-6M15 12l7 .5 1-2 8 1.5M15 12l6 5 1-3.5 8 6', 1.9) + O(34, 4, 3) + O(35.5, 12, 3) + O(34, 20, 3),
  삼뢰추영: put(down, 7, 13.5, 0, 0.82) + put(down, 20, 13.5, 0, 0.82) + put(down, 33, 13.5, 0, 0.82) + I('M8 3q5-3.5 11 0M21 3q5-3.5 11 0', 2),
  만뢰체: O(20, 5, 3.6) + G('M13 23q0-13 7-13t7 13z') + put(zig, 6, 12, 8, 0.86) + put(zig, 34, 12, -8, 0.86),
  천락창: put(down, 20, 10.5, 0, 0.95) + I('M2 23l7-1.5 4-5M38 23l-7-1.5-4-5M9 6l2 5M31 6l-2 5', 2.4),
  뇌우창: G('M8 10.5q-6 0-6-4.5 0-4 5-4.2Q10-.8 16 .8q4-2 8 0 6-1.6 8 2 6 .2 6 4 0 3.7-5 3.7z') + put(down, 9, 17.5, 8, 0.52) + put(down, 20, 18, 8, 0.52) + put(down, 31, 17.5, 8, 0.52),
  백뢰자: [-10, -6.5, -3.2, 0, 3.2, 6.5, 10].map((y) => I(`M${2 + Math.abs(y) * 0.5} ${12 + y}L26 ${(12 + y * 0.12).toFixed(1)}`, 1.6)).join('') + G('M40 12l-7 2-2 6-2-6-5-2 5-2 2-6 2 6z'),
  팔방섬: turn(8, G('M20 0l2.6 5.5h-5.2z') + I('M20 5v3.5', 2)) + O(20, 12, 2.4),
  창림폭뢰: [[5, 13], [12.5, 10], [20, 13], [27.5, 10], [35, 13]].map(([x, y]) => put(down, x, y, 0, 0.72)).join('') + I('M1 22.5l5-1.5 5 1.5 5-1.5 5 1.5 5-1.5 5 1.5 5-1.5', 1.8),
  천창강뢰: G('M20 24L11 11.5l5.5 2V0h7v13.5l5.5-2z') + I('M8 1L4.5 8l4 1L4 17M32 1l3.5 7-4 1L36 17', 2.4) + I('M2 23l6-1M38 23l-6-1', 2.2),
};

// ───────── 스킬 표: 칸 넷 x 전직 단계 여섯 ─────────
// n: k 한 번의 피해(공격력에 곱해요), hits 횟수, r 써도 되는 거리, wide 폭이나 반지름, long 길이(모두 m), count 창이나 갈래의 수, secs 이어지는 초. 빛깔 c는 아래에서 단계마다 넣어요
const hit = (p, n) => `피해 ${P(n.k * (n.hits || 1) * p)}`, jolt = (p, n) => `${hit(p, n)}, 기절 ${n.stun}초`, boost = (p, n) => `공격력 +${P(n.atk * p)}, 공격 속도 +${P(n.haste)}`;
const SK = [
  [ // 1 자주 쓰는 것
    { name: '섬뢰창', act: 'spPierce', cool: 5, n: { k: 0.85, hits: 3, r: 4.6, long: 6, wide: 1.2, fork: 2 }, say: '줄지은 적을 3번 꿰뚫기', val: hit },
    { name: '산뢰창', act: 'spPierce', cool: 5, n: { k: 1.35, hits: 3, r: 4.8, long: 5.8, wide: 1.2, prong: 5, spread: 1.3, fork: 2 }, say: '부챗살 번개로 3번 찌르기', val: hit },
    { name: '취우창', act: 'spFlurry', cool: 5.5, n: { k: 1.05, hits: 8, r: 4.6, long: 5.8, wide: 2.4 }, say: '앞의 적들을 8번 찌르기', val: hit },
    { name: '삼차뢰', act: 'spTrident', cool: 6, n: { k: 4.8, hits: 3, r: 5.4, long: 8, wide: 2.8, count: 3 }, say: '번개로 이은 창을 3번 날리기', val: hit },
    { name: '뇌행진', act: 'spMarch', cool: 6.5, n: { k: 7.2, hits: 3, r: 6, long: 8.5, wide: 1.8, count: 6 }, say: '번개 기둥이 앞으로 3번 내달리기', val: hit },
    { name: '관천뢰', act: 'spBeam', cool: 7, n: { k: 2.5, hits: 12, r: 7, long: 11, wide: 3 }, say: '굵은 번개 줄기로 12번 꿰뚫기', val: hit },
  ],
  [ // 2 넓게 쓰는 것
    { name: '환뢰무', act: 'spSweep', cool: 7, n: { k: 2, hits: 1, r: 3.8, wide: 4.2, count: 5 }, say: '창을 크게 돌려 주변을 휩쓸기', val: hit },
    { name: '연뢰망', act: 'spChain', cool: 8, n: { k: 1.1, hits: 4, r: 5, wide: 5.6, link: 8 }, say: '적에서 적으로 번개가 4번 번지기', val: hit },
    { name: '오창뢰진', act: 'spField', cool: 9.5, n: { k: 1, hits: 10, r: 4.4, wide: 4.6, count: 5, secs: 5 }, say: '꽂은 창끼리 5초 동안 번개 치기', val: hit },
    { name: '뇌익선', act: 'spWing', cool: 9, n: { k: 1.1, hits: 15, r: 4.2, wide: 4.4, count: 3, secs: 6 }, say: '번개 날개가 6초 동안 주변을 베기', val: hit },
    { name: '역뢰창', act: 'spErupt', cool: 8.5, n: { k: 5.6, hits: 4, r: 4.6, wide: 5.6, count: 4 }, say: '땅에서 번개 창이 4번 솟구치기', val: hit },
    { name: '팔뢰옥', act: 'spField', cool: 10, n: { k: 1.9, hits: 20, r: 4.8, wide: 5.8, count: 8, secs: 7, cage: true }, say: '7초 동안 적을 번개 감옥에 가두기', val: hit },
  ],
  [ // 3 특별한 것
    { name: '돌뢰창', act: 'spCharge', cool: 9, n: { k: 2.8, hits: 1, r: 6, long: 7.5, wide: 2 }, say: '번개처럼 내달리며 꿰뚫기', val: hit },
    { name: '추창섬', act: 'spHurl', cool: 10, n: { k: 2.4, hits: 2, r: 7, wide: 2.6, count: 1 }, say: '던진 창으로 옮겨 가 터뜨리기', val: hit },
    { name: '뇌린갑', act: 'spArmor', cool: 16, n: { k: 0.35, r: 7, wide: 4.6, secs: 8, atk: 0.3, haste: 0.3, count: 2 }, say: '8초 동안 번개 갑옷 두르기', val: boost },
    { name: '인뢰삭', act: 'spDrag', cool: 12, n: { k: 4.2, hits: 3, r: 6, long: 7.5, wide: 6.5, count: 10, stun: 1.2 }, say: '번개 밧줄로 끌어와 한 줄로 세우기', val: jolt },
    { name: '삼뢰추영', act: 'spHurl', cool: 13, n: { k: 2.5, hits: 6, r: 7.5, wide: 3, count: 3 }, say: '던진 창으로 3번 옮겨 가 터뜨리기', val: hit },
    { name: '만뢰체', act: 'spArmor', cool: 17, n: { k: 0.9, r: 7, wide: 6, secs: 9, atk: 0.4, haste: 0.4, count: 3, storm: true }, say: '9초 동안 벼락을 몰고 다니기', val: boost },
  ],
  [ // 4 필살기
    { name: '천락창', act: 'spLeap', cool: 18, n: { k: 4.5, hits: 2, r: 5, wide: 4.6, count: 5 }, say: '뛰어올라 번개 창을 내리꽂기', val: hit },
    { name: '뇌우창', act: 'spStorm', cool: 18.5, n: { k: 0.95, hits: 16, r: 5, wide: 5.6 }, say: '하늘에서 번개 창 16자루 쏟기', val: hit },
    { name: '백뢰자', act: 'spFlurry', cool: 19, n: { k: 1.35, hits: 22, r: 5, long: 7.5, wide: 3.2, burst: true }, say: '숨 쉴 틈 없이 22번 찌르기', val: hit },
    { name: '팔방섬', act: 'spCross', cool: 19.5, n: { k: 5.2, hits: 8, r: 6, wide: 4.6 }, say: '여덟 방향으로 가로지르며 꿰뚫기', val: hit },
    { name: '창림폭뢰', act: 'spForest', cool: 20, n: { k: 7, hits: 8, r: 5.4, wide: 6, count: 9 }, say: '창의 숲을 세워 한꺼번에 터뜨리기', val: hit },
    { name: '천창강뢰', act: 'spHeaven', cool: 21, n: { k: 22.5, hits: 4, r: 7, wide: 5.6, tall: 11 }, say: '거대한 번개 창 4자루 내리꽂기', val: hit },
  ],
];
for (const row of SK) row.forEach((m, job) => { m.n.c = TINT[job]; m.icon = ART[m.name]; });

// ───────── 도구: 기술 함수와 기본 공격이 같이 써요 ─────────
const at = (x, y, z) => ({ x, y, z });
const up = (g, h) => at(g.x, g.y + h, g.z);
const live = (o) => !!o && o.alive && !(o.drop > 0);
const half = (n) => (view.low ? Math.ceil(n / 2) : n); // 버거운 폰에서는 반만 그려요
let madeFor = null, made = null;
const tools = (F) => { if (madeFor !== F) { madeFor = F; made = makeTools(F); } return made; };
function makeTools(F) {
  const ink = (n) => (n && n.c) || TINT[F.job] || TINT[0], pale = () => PALE[F.job] || PALE[0];
  const when = (t, fn) => F.later(t, () => { if (F.ok()) fn(F.me); }); // t초 뒤에. 쓰러졌거나 떠났으면 건너뛰어요
  const bolt = (a, b, color, width = 1, secs = 0.18) => F.fx('bolt', a, b, { color, width, secs });
  const lance = (a, b, color, size = 1, secs = 0.14) => F.fx('lance', a, b, { color, size, secs, kind: 'pike' }); // kind는 창 모양이 생기면 쓰라고 적어 둬요. 지금은 굵은 날이에요
  const ringAt = (g, color, size, secs = 0.35) => F.fx('ring', at(g.x, g.y + 0.06, g.z), { color, size, secs, flat: true });
  const spot = (x, z, h = 0) => at(x, F.ground(x, z) + h, z);                                             // 그 자리의 땅에서 h만큼 위
  const off = (a, r, h = 0, c = F.me) => spot(c.x + Math.sin(a) * r, c.z + Math.cos(a) * r, h);          // c에서 a 쪽으로 r미터
  const mid = (o, k = 0.6) => at(o.x, o.y + o.fig.height * k, o.z), foot = (o) => at(o.x, o.y, o.z);
  const tip = (d = 1.1, h = 1) => { const m = F.me; return at(m.x + Math.sin(m.yaw) * d, m.y + h, m.z + Math.cos(m.yaw) * d); }; // 내민 창끝
  const face = (f, r) => { const m = F.me, o = F.keep(f, r); if (o) m.yaw = F.toward(m, o); return o; };
  const pack = (r, max, f) => F.around(r, max, live(f) && F.gapOf(f, F.me) < r + 1 ? f : null).filter(live); // 곁의 적을 가까운 차례로
  const flash = (color, k, secs = 0.1) => { F.fx('vignette', color, k); F.later(secs, () => F.fx('vignette', color, 0), true); }; // 화면 가장자리가 번쩍여요. 꺼지는 것은 꼭 불러요
  const thunder = (g, color, w = 2, h = 6.5, secs = 0.2) => bolt(at(g.x + rnd(-0.7, 0.7), g.y + h, g.z - rnd(0.8)), g, color, w, secs); // 하늘에서 떨어지는 벼락

  // (x, z)에서 yaw 쪽으로 long미터, 폭 wide인 줄에 걸친 적을 가까운 차례로. seen에 든 적은 빼요
  function row(x, z, yaw, long, wide, seen) {
    const sx = Math.sin(yaw), cz = Math.cos(yaw), list = [];
    for (const e of F.foes) { if (!live(e) || (seen && seen.has(e))) continue; const dx = e.x - x, dz = e.z - z, u = dx * sx + dz * cz; if (u > -0.3 && u < long + 0.4 && Math.abs(dx * cz - dz * sx) < wide * 0.5 + 0.35) list.push({ e, u }); }
    return list.sort((a, b) => a.u - b.u).map((q) => q.e);
  }
  // 여럿을 한 번에 맞혀요. 첫째만 크게 그리고 넷째부터는 조용해요. o: big, clip, stun, push 밀어내는 거리(m), a 미는 각
  function smite(list, k, color, o = NONE) {
    let i = 0;
    for (const e of list) {
      if (!live(e)) continue; const first = i === 0; if (i < 5) F.fx('impact', mid(e), { color, size: first ? 2 : 1.4 });
      F.strike(e, F.roll(k), { main: first, big: first && !!o.big, quiet: i > 2, clip: o.clip, stun: o.stun || 0, color }); i++;
      if (o.push && live(e) && !e.boss) { const w = o.push * (e.big ? 0.4 : 1); F.shove(e, Math.sin(o.a) * w, Math.cos(o.a) * w); }
    }
    return i;
  }
  // c 둘레 r미터의 적을 한꺼번에. push가 있으면 c에서 바깥으로 밀어내요
  function blast(c, r, k, color, o = NONE) {
    const list = F.foes.filter((e) => live(e) && F.gapOf(e, c) < r).sort((a, b) => F.gapOf(a, c) - F.gapOf(b, c)); smite(list, k, color, { big: o.big, clip: o.clip, stun: o.stun });
    if (o.push) for (const e of list) if (live(e) && !e.boss) { const w = (o.push * (e.big ? 0.4 : 1)) / Math.max(0.4, F.gapOf(e, c)); F.shove(e, (e.x - c.x) * w, (e.z - c.z) * w); }
    return list.length;
  }
  // 창끝 g에서 번개가 n갈래로 갈라져 뻗어요. 그림만 있어요
  function fork(g, yaw, n, long, color, w = 0.8) { for (let i = 0; i < n; i++) { const a = yaw + (n > 1 ? (i / (n - 1) - 0.5) * 1.5 : 0) + rnd(-0.16, 0.16), r = long * rnd(0.7, 1.05); bolt(g, off(a, r, rnd(0.1, 0.7), g), color, w, 0.17); } }
  // 맞은 적 o에게서 곁의 n명에게 번개가 옮겨붙어요. q는 피해
  function arc(o, n, r, q, color, seen) {
    const list = F.foes.filter((e) => live(e) && !seen.has(e) && F.gapOf(e, o) < r).sort((a, b) => F.gapOf(a, o) - F.gapOf(b, o)).slice(0, n), from = mid(o);
    for (const e of list) { seen.add(e); bolt(from, mid(e), color, 0.9, 0.2); F.strike(e, q, { quiet: true, color }); }
    return list.length;
  }
  // 땅에 꽂혀 서 있는 창. 1.2초마다 새로 세워서, 다른 그림에 밀려나도 다시 보여요. still이 거짓이 되면 더 세우지 않아요
  function plant(g, secs, color, size = 1.25, still = () => true) { for (let t = 0; t < secs - 0.05; t += 1.2) when(t, () => { if (still()) lance(up(g, 0.144), up(g, 0.14), color, size, clamp(secs - t, 0.1, 1.3)); }); }
  // 내리꽂힌 자리에서 번개가 n갈래로 땅을 타고 뻗어요. hard는 세기
  function crash(g, r, color, pal, n, hard = 1) {
    ringAt(g, color, r * 2.2, 0.45); ringAt(g, pal, r * 1.2, 0.3); F.fx('burst', g, { color, size: r * 0.9, secs: 0.6 }); F.fx('dust', g, { n: 10, size: 1.3 }); F.fx('spark', up(g, 0.4), { n: 14, color: pal, power: 1.4 });
    const a0 = rnd(TAU), m = half(n); for (let i = 0; i < m; i++) bolt(up(g, 0.25), off(a0 + (i * TAU) / m, r * rnd(0.8, 1.05), 0.12, g), i % 2 ? pal : color, 1.5, 0.26);
    F.shake(Math.min(0.06, 0.034 * hard)); F.snd('boom', { gain: Math.min(1, 0.6 * hard), rate: 1.15 }); F.snd('zap', { gain: 0.6, rate: 0.8 });
  }
  // (x, z)로 번쩍 옮겨 가요. 막힌 자리면 그대로 서 있고 거짓을 돌려줘요
  function warp(x, z, color, w = 2) {
    const me = F.me, x0 = me.x, y0 = me.y, z0 = me.z, yaw0 = me.yaw; if (F.blocked(x, z) || !F.clearTo(x, z)) return false;
    me.x = x; me.z = z; me.y = F.ground(x, z); me.ix = me.iz = 0; me.v = 0;
    F.fx('shade', at(x0, y0, z0), yaw0, { secs: 0.4, color }); bolt(at(x0, y0 + 0.95, z0), at(x, me.y + 0.95, z), color, w, 0.24); return true;
  }
  return { ink, pale, when, bolt, lance, ringAt, spot, off, mid, foot, tip, face, pack, flash, thunder, row, smite, blast, fork, arc, plant, crash, warp };
}

// ───────── 기본 공격: 두 번 찌르고 세 번째에 크게 돌려 베요. 찌를 때마다 창끝에서 번개가 갈라져 곁으로 튀어요 ─────────
let beats = 0;
function basic(F, f, T) {
  const { ink, pale, bolt, lance, ringAt, off, mid, row, arc, fork, thunder } = tools(F), C = ink(), H = pale(), j = clamp(F.job, 0, 5), q = F.roll(T.dmg), round = ++beats % 3 === 0, wind = round ? 0.26 : 0.12;
  f.due += q.dmg; F.me.fig.play(round ? 'spin' : 'thrust', { wind, hold: 0.06 }); F.snd(round ? 'swingBig' : 'swing', { gain: round ? 0.6 : 0.5, rate: rnd(1.12, 1.28) });
  F.later(wind, () => {
    f.due = Math.max(0, f.due - q.dmg); const o = F.ok() && F.keep(f, T.from + 1.4); if (!live(o)) return;
    const me = F.me, gap = F.gapOf(o, me), yaw = F.toward(me, o), sx = Math.sin(yaw), cz = Math.cos(yaw), part = (k) => ({ dmg: q.dmg * k, crit: false });
    if (round) { // 돌려 베기: 창을 길게 잡고 한 바퀴. 창끝을 따라 번개 고리가 남아요
      const R = HIT.turn[j], step = clamp(gap - R + 0.3, 0, 1.3), N = 3 + Math.ceil(j * 0.6), M = half(4 + j); if (step > 0.02) F.shove(me, sx * step, cz * step);
      for (let i = 0; i < N; i++) F.fx('crescent', at(me.x, me.y + 0.75, me.z), yaw + (i * TAU) / N, { long: R * 0.75, secs: 0.24, color: i % 2 ? H : C, size: 1.9 + j * 0.22 });
      for (let i = 0; i < M; i++) bolt(off(yaw + (i * TAU) / M, R * 0.85, 0.7), off(yaw + ((i + 1) * TAU) / M, R * 0.85, 0.7), i % 2 ? H : C, 0.8 + j * 0.12, 0.2);
      ringAt(me, C, R * 2, 0.32); F.snd('zap', { gain: 0.3, rate: 1.2 }); F.shake(0.008 + j * 0.002); F.strike(o, q, { main: true, big: true, clip: 'slashR', color: C });
      for (const e of F.foes.slice()) { if (e === o || !live(e) || F.gapOf(e, me) > R) continue; F.strike(e, part(HIT.more), { quiet: true, color: C }); if (live(e) && !e.boss) { const w = (e.big ? 0.15 : 0.4) / Math.max(0.4, F.gapOf(e, me)); F.shove(e, (e.x - me.x) * w, (e.z - me.z) * w); } }
      return;
    }
    const W = F.wide, long = Math.max(HIT.long[j] * W, gap * W + 0.7), wide = HIT.wide[j] * W, N = half(HIT.blade[j]), y = me.y + 1, seen = new Set([o]), end = at(me.x + sx * long, y - 0.15, me.z + cz * long); let last = o;
    for (let i = 0; i < N; i++) { const s = (i - (N - 1) / 2) * wide * 0.45; lance(at(me.x + sx * 0.5 + cz * s, y, me.z + cz * 0.5 - sx * s), at(end.x + cz * s, end.y, end.z - sx * s), C, 0.85 + j * 0.09, 0.09); }
    bolt(at(me.x + sx * 0.9, y, me.z + cz * 0.9), end, H, 0.9 + j * 0.12, 0.17); if (j > 2) ringAt(at(me.x + sx, me.y, me.z + cz), C, 1.2 + j * 0.3, 0.22);
    F.fx('impact', mid(o), { color: C, size: 1.5 + j * 0.12 }); F.strike(o, q, { main: true, color: C });
    for (const e of row(me.x, me.z, yaw, long, wide, seen)) { seen.add(e); last = e; F.strike(e, part(HIT.more), { quiet: true, color: C }); }
    if (!arc(last, HIT.arc[j], 3.2, part(HIT.spark), C, seen)) fork(end, yaw, half(Math.min(3, 1 + Math.floor(j / 2))), 1.4 + j * 0.15, H, 0.7); // 옮겨붙을 적이 없으면 허공으로 갈라져요
    if (j > 4) thunder(end, H, 1.5, 5.5, 0.18); if (beats % 2) F.snd('zap', { gain: 0.2, rate: 1.35 });
    F.shove(me, sx * 0.08, cz * 0.08);
  });
}

// ───────── 기술 함수: (노린 적, 숫자, 세기) => 동작이 걸리는 초 ─────────
const acts = (F) => {
  const { ink, pale, when, bolt, lance, ringAt, spot, off, mid, foot, tip, face, pack, flash, thunder, row, smite, blast, fork, arc, plant, crash, warp } = tools(F);
  const halt = {}, stopOf = (key) => { if (halt[key]) halt[key](); halt[key] = null; }; // 이어지는 기술을 다시 쓰면 앞의 것은 거둬요

  // 섬뢰창, 산뢰창: 줄지은 적을 한 번에 꿰뚫어요. prong이 있으면 부챗살로 갈라져 나가고, 끝에서 번개가 곁의 적에게 튀어요
  function spPierce(f, n, p) {
    const C = ink(n), H = pale(), gap = 0.18, N = n.prong || 1, spread = n.spread || 0, branch = n.fork || 2;
    for (let i = 0; i < n.hits; i++) {
      when(i * gap, (me) => { if (i && !F.crowd(n.long + 1)) return; face(f, n.r + 1.5); me.fig.play('thrust', { wind: 0.1, hold: 0.05 }); F.snd('swing', { gain: 0.5, rate: 1.2 + i * 0.08 }); });
      when(0.1 + i * gap, (me) => {
        const end = i === n.hits - 1, yaw = me.yaw, x = me.x, z = me.z, y = me.y + 1, seen = new Set(), list = []; let far = null;
        for (let j = 0; j < N; j++) {
          const a = yaw + (N > 1 ? (j / (N - 1) - 0.5) * spread : 0), core = Math.abs(j - (N - 1) / 2) < 0.6, sx = Math.sin(a), cz = Math.cos(a), to = at(x + sx * n.long, y - 0.15, z + cz * n.long);
          if (core) { far = to; lance(at(x + sx * 0.5, y, z + cz * 0.5), to, C, end ? 1.55 : 1.15, 0.11); }
          bolt(at(x + sx * 0.9, y, z + cz * 0.9), to, j % 2 ? H : C, core ? 1.4 : 1.1, 0.2); if (!core && end && !view.low) fork(to, a, 1, 1.4, H);
          for (const e of row(x, z, a, n.long, n.wide, seen)) { seen.add(e); list.push(e); }
        }
        list.sort((a, b) => a.d - b.d); smite(list, n.k * p, C, { big: end, push: end ? 0.9 : 0.2, a: yaw, clip: F.flip(i) });
        const last = list[list.length - 1]; if (!last || !arc(last, branch, 3.4, F.roll(n.k * p * 0.4), H, seen)) fork(far, yaw, half(branch), 1.8, H);
        ringAt(at(x + Math.sin(yaw) * 0.8, me.y, z + Math.cos(yaw) * 0.8), C, end ? 3 : 2, 0.26); F.snd('zap', { gain: end ? 0.55 : 0.32, rate: 1.15 + i * 0.07 }); F.shake(end ? 0.022 : 0.008);
        const go = end ? 0.4 : 0.12; F.shove(me, Math.sin(yaw) * go, Math.cos(yaw) * go);
      });
    }
    return 0.16 + n.hits * gap;
  }

  // 취우창, 백뢰자: 소나기처럼 쏟아지는 찌르기. burst면 기운을 모았다가 마지막에 커다란 창을 내질러요. twin이면 양옆의 잔상도 같이 찔러요
  function spFlurry(f, n, p) {
    const C = ink(n), H = pale(), gap = n.hits > 12 ? 0.055 : 0.075, lead = n.burst ? 0.3 : 0.07, m0 = F.me; face(f, n.r + 1.5);
    if (n.burst) {
      m0.fig.play('draw', { wind: 0.24, hold: 0.02 }); F.snd('draw', { gain: 0.9, rate: 0.85 }); F.snd('whirl', { gain: 0.5, rate: 1.5 }); F.slow(0.5, 0.14); ringAt(m0, C, 6, lead); flash(C, 0.3, lead);
      for (let j = 0; j < half(6); j++) when(j * 0.04, () => bolt(off(rnd(TAU), 2.6, rnd(0.4, 2.2)), tip(0.8), j % 2 ? H : C, 0.9, 0.16)); // 둘레의 번개를 창끝에 모아요
    }
    for (let i = 0; i < n.hits; i++) when(lead + i * gap, (me) => {
      const end = i === n.hits - 1; if (!end && !F.crowd(n.long + 1)) return;
      const yaw = me.yaw, sx = Math.sin(yaw), cz = Math.cos(yaw), s = end ? 0 : rnd(-0.5, 0.5) * n.wide * 0.75, L = n.long * (end ? 1.2 : rnd(0.75, 1)), from = at(me.x + sx * 0.4 + cz * s, me.y + (end ? 1 : rnd(0.6, 1.4)), me.z + cz * 0.4 - sx * s), to = at(from.x + sx * L, me.y + 0.8, from.z + cz * L), grand = end && n.burst;
      if (end || i % 2 === 0) me.fig.play('thrust', { wind: 0.04, hold: end ? 0.24 : 0.02 });
      if (end || !view.low || i % 2 === 0) lance(from, to, i % 3 === 2 ? H : C, grand ? 3 : end ? 1.7 : 0.95, end ? 0.15 : 0.09);
      if (i % 3 === 0) bolt(from, to, H, 1, 0.14);
      if (n.twin && i % 3 === 1) for (const k of [-1.5, 1.5]) { const g = at(me.x + cz * k - sx * 0.3, me.y, me.z - sx * k - cz * 0.3); F.fx('shade', g, yaw, { secs: 0.24, color: H }); bolt(up(g, 1), at(g.x + sx * n.long * 0.9, me.y + 0.8, g.z + cz * n.long * 0.9), C, 1.1, 0.16); }
      smite(row(me.x, me.z, yaw, n.long * (end ? 1.2 : 1), n.wide), n.k * p, C, { big: end, push: end ? 1.4 : 0.05, a: yaw, clip: F.flip(i) });
      if (i % 2 === 0) F.snd('swing', { gain: 0.34, rate: 1.25 + (i / n.hits) * 0.5 }); if (i % 4 === 3) { F.snd('zap', { gain: 0.28, rate: 1.2 }); F.shake(0.01); }
      if (!end) return;
      F.snd('zap', { gain: 0.6, rate: 0.85 }); F.shake(grand ? 0.045 : 0.024); fork(to, yaw, half(grand ? 5 : 3), grand ? 2.6 : 1.7, H, 1); ringAt(at(to.x, me.y, to.z), C, grand ? 6 : 3, 0.4);
      if (grand) { F.snd('boom', { gain: 0.8 }); F.slow(0.35, 0.12); flash(C, 0.45, 0.14); }
    });
    return lead + n.hits * gap + 0.14;
  }

  // 삼차뢰: 나란한 창들이 번개로 이어진 채 날아가며 그 사이의 적까지 쓸어요
  function spTrident(f, n, p) {
    const C = ink(n), H = pale(), N = n.count, fly = 0.28, gap = 0.26, w = n.wide / Math.max(1, N - 1);
    for (let i = 0; i < n.hits; i++) {
      when(i * gap, (me) => { face(f, n.r + 2); me.fig.play('thrust', { wind: 0.1, hold: 0.07 }); F.snd('throw', { gain: 0.6, rate: 0.85 + i * 0.1 }); });
      when(0.1 + i * gap, (me) => {
        const end = i === n.hits - 1, yaw = me.yaw, sx = Math.sin(yaw), cz = Math.cos(yaw), x = me.x, y = me.y + 0.9, z = me.z, cut = new Set(); let mark = 0.02;
        const lane = (j, u) => { const s = (j - (N - 1) / 2) * w; return at(x + sx * u + cz * s, y, z + cz * u - sx * s); }; // j째 창이 u미터 날아간 자리
        for (let j = 0; j < N; j++) if (!view.low || j % 2 === 0) lance(lane(j, 0.5), lane(j, n.long), C, end ? 1.5 : 1.2, fly);
        ringAt(at(x + sx * 0.8, me.y, z + cz * 0.8), C, n.wide, 0.3); F.snd('zap', { gain: 0.42, rate: 1 + i * 0.08 }); F.shake(end ? 0.026 : 0.012);
        const sweep = (u) => { const list = row(x, z, yaw, u, n.wide, cut); for (const e of list) cut.add(e); smite(list, n.k * p, C, { big: true, push: 0.7, a: yaw, clip: F.flip(i) }); };
        F.run(fly, (t) => {
          if (!F.ok()) return; const u = 0.5 + (n.long - 0.5) * Math.min(1, t / fly); sweep(u); if (t < mark) return; mark = t + 0.06;
          for (let j = 1; j < N; j++) bolt(lane(j - 1, u), lane(j, u), j % 2 ? H : C, 1.2, 0.15); // 나는 창끼리 번개로 이어져요
        }, () => { if (F.ok()) sweep(n.long); });
      });
    }
    return 0.2 + n.hits * gap;
  }

  // 뇌행진: 하늘에서 떨어지는 번개 기둥이 앞으로 줄지어 내달려요. lane은 나란한 줄의 수
  function spMarch(f, n, p) {
    const C = ink(n), H = pale(), step = 0.05, gap = 0.27, lanes = n.lane || 1, m0 = F.me; face(f, n.r + 2); m0.fig.play('overhead', { wind: 0.2, hold: 0.05 + n.hits * gap }); F.snd('swingBig', { gain: 0.7, rate: 1.2 });
    for (let i = 0; i < n.hits; i++) when(0.2 + i * gap, (me) => {
      const yaw = me.yaw, sx = Math.sin(yaw), cz = Math.cos(yaw), x = me.x, z = me.z, cut = new Set(); F.snd('zap', { gain: 0.6, rate: 0.8 + i * 0.1 }); F.snd('boom', { gain: 0.35, rate: 1.3 }); F.shake(0.02); flash(C, 0.22);
      for (let s = 0; s < n.count; s++) when(s * step, () => {
        const u = 1 + ((n.long - 1) * s) / Math.max(1, n.count - 1);
        for (let l = 0; l < lanes; l++) {
          if (view.low && lanes > 1 && (s + l) % 2) continue; const q = (l - (lanes - 1) / 2) * n.wide, g = spot(x + sx * u + cz * q, z + cz * u - sx * q);
          thunder(g, (s + l) % 2 ? H : C, 2.1, 6.5, 0.2); if (lanes < 2 || (s + l) % 2 === 0) ringAt(g, C, n.wide * 1.3, 0.28);
        }
        if (s % 2 === 0) { const g = spot(x + sx * u, z + cz * u); F.fx('dust', g, { n: 5, size: 0.9 }); F.fx('spark', up(g, 0.3), { n: 6, color: H, power: 1.1 }); }
        const list = row(x, z, yaw, u + 0.3, n.wide * lanes, cut); for (const e of list) cut.add(e); smite(list, n.k * p, C, { big: true, push: 0.4, a: yaw, clip: F.flip(i) });
      });
    });
    return 0.25 + n.hits * gap;
  }

  // 관천뢰: 창끝에서 굵은 번개 줄기를 뿜어요. 주인공이 적을 따라 도는 대로 줄기도 따라 돌아요. twin이면 양옆으로 두 줄기가 더 나가요
  function spBeam(f, n, p) {
    const C = ink(n), H = pale(), lead = 0.32, tick = 0.09, secs = n.hits * tick, m0 = F.me; face(f, n.r + 2);
    m0.fig.play('thrust', { wind: lead, hold: secs + 0.15 }); F.snd('whirl', { gain: 0.7, rate: 1.5 }); F.snd('ult', { gain: 0.45, rate: 1.3 }); ringAt(m0, C, 6, lead); flash(C, 0.35, lead + secs);
    for (let j = 0; j < half(8); j++) when(j * 0.035, () => bolt(off(rnd(TAU), 2.8, rnd(0.4, 2.4)), tip(1.1), j % 2 ? H : C, 0.9, 0.15));
    for (let i = 0; i < n.hits; i++) when(lead + i * tick, (me) => {
      const end = i === n.hits - 1, yaw = me.yaw, sx = Math.sin(yaw), cz = Math.cos(yaw), A = tip(0.9), to = (s) => at(me.x + sx * n.long + cz * s, me.y + 0.8, me.z + cz * n.long - sx * s), side = i % 2 ? 1 : -1;
      if (i % 2 === 0 || end) lance(A, to(0), C, n.wide * (end ? 1.45 : 1.05), 0.15); bolt(A, to(rnd(-0.4, 0.4)), H, 2.4, 0.17); bolt(A, to(side * n.wide * 0.45), C, 1.8, 0.17);
      const u = rnd(1.5, n.long * 0.8), g = at(me.x + sx * u, me.y + 0.9, me.z + cz * u); bolt(g, spot(g.x + sx * 0.9 + cz * side * n.wide * rnd(0.7, 1.1), g.z + cz * 0.9 - sx * side * n.wide * rnd(0.7, 1.1), 0.1), H, 0.9, 0.14); // 줄기에서 옆으로 튀는 곁번개
      const list = row(me.x, me.z, yaw, n.long, n.wide);
      if (n.twin) for (const a of [yaw - 0.42, yaw + 0.42]) { bolt(A, at(me.x + Math.sin(a) * n.long * 0.85, me.y + 0.7, me.z + Math.cos(a) * n.long * 0.85), C, 1.9, 0.14); const seen = new Set(list); list.push(...row(me.x, me.z, a, n.long * 0.85, n.wide * 0.6, seen)); }
      smite(list, n.k * p, C, { big: end, push: 0.12, a: yaw, clip: F.flip(i) });
      if (i % 3 === 0) { F.snd('zap', { gain: 0.42, rate: 0.85 + i * 0.03 }); F.shake(0.016); ringAt(at(A.x, me.y, A.z), C, 2.8, 0.25); }
      F.shove(me, -sx * 0.05, -cz * 0.05); if (end) { F.snd('boom', { gain: 0.8, rate: 0.9 }); F.shake(0.045); fork(to(0), yaw, half(4), 3, H, 1.4); }
    });
    return lead + secs + 0.16;
  }

  // 환뢰무: 창을 길게 잡고 한 바퀴 크게 휩쓸어요. 창끝이 지나간 자리에 번개 고리가 그려져요
  function spSweep(f, n, p) {
    const C = ink(n), H = pale(), m0 = F.me, N = n.hits || 1, gap = 0.34, M = half(10);
    for (let i = 0; i < N; i++) {
      when(i * gap, (me) => { me.fig.play('spin', { wind: 0.3, hold: 0.1 }); F.snd('whirl', { gain: 0.7, rate: 1.1 }); F.snd('swingBig', { gain: 0.5, rate: 0.9 }); });
      const a0 = m0.yaw + 2 + i; for (let j = 0; j < M; j++) when(0.06 + i * gap + (j * 0.24) / M, () => { const a = a0 - (j * TAU) / M; bolt(off(a, n.wide * 0.9, 0.75), off(a - TAU / M, n.wide * 0.9, 0.75), j % 2 ? H : C, 1.5, 0.26); });
      when(0.3 + i * gap, (me) => {
        const m = n.count || 5; for (let j = 0; j < m; j++) F.fx('crescent', at(me.x, me.y + 0.75, me.z), a0 + (j * TAU) / m, { long: n.wide * 0.85, secs: 0.3, color: j % 2 ? H : C, size: 2.6 });
        ringAt(me, C, n.wide * 2.2, 0.45); F.fx('vortex', at(me.x, me.y + 0.05, me.z), { r: n.wide * 0.9, secs: 0.5, color: C, turns: 1 }); F.snd('zap', { gain: 0.5, rate: 0.95 }); F.shake(0.026);
        blast(me, n.wide + 0.2, n.k * p, C, { big: true, push: 0.8, clip: 'slashR' });
      });
    }
    return 0.1 + N * gap;
  }

  // 연뢰망: 번개가 적에서 적으로 번져 그물을 짜요. 한 번은 가까운 적부터, 한 번은 먼 적부터라 그물눈이 달라져요
  function spChain(f, n, p) {
    const C = ink(n), H = pale(), gap = 0.18, far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z); face(f, n.r + 2); F.me.fig.play('thrust', { wind: 0.12, hold: n.hits * gap }); F.snd('whirl', { gain: 0.4, rate: 1.6 });
    for (let i = 0; i < n.hits; i++) when(0.12 + i * gap, (me) => {
      const left = pack(n.wide, n.link, f), start = tip(1.1), end = i === n.hits - 1; let from = start, j = 0; F.snd('zap', { gain: 0.45, rate: 1 + i * 0.07 }); if (end) { F.shake(0.02); ringAt(me, C, n.wide * 1.8, 0.4); }
      while (left.length) {
        let b = 0; for (let q = 1; q < left.length; q++) if (!j && i % 2 ? far(left[q], from) > far(left[b], from) : far(left[q], from) < far(left[b], from)) b = q;
        const o = left.splice(b, 1)[0], a = from, m = j++; from = mid(o);
        when(m * 0.022, () => {
          if (!live(o)) return; if (m < 7) bolt(a, mid(o), m % 2 ? H : C, 1.2, 0.18); if (m < 5) F.fx('impact', mid(o), { color: C, size: 1.5 }); if (n.sky && m < 4) thunder(foot(o), H, 1.5, 5.5, 0.16);
          F.strike(o, F.roll(n.k * p), { main: m === 0, big: end && m === 0, quiet: m > 1, clip: F.flip(m), color: C });
        });
      }
      if (j > 2) when(j * 0.022, () => bolt(from, start, H, 0.8, 0.16)); else if (!j) fork(start, me.yaw, half(4), 3, C); // 창끝으로 돌아와 그물을 닫아요
    });
    return 0.2 + n.hits * gap;
  }

  // 오창뢰진, 팔뢰옥: 둘레에 꽂은 창들이 몇 초 동안 번개를 주고받아요. 그냥은 별 모양, cage면 담을 둘러 적을 가둬요
  let fieldId = 0;
  function spField(f, n, p) {
    const C = ink(n), H = pale(), id = ++fieldId, m0 = F.me, x = m0.x, z = m0.z, eye = spot(x, z), N = n.count, R = n.wide * 0.88, a0 = m0.yaw + Math.PI / N, tick = n.secs / n.hits, lead = 0.3 + N * 0.045, leap = Math.max(1, Math.floor((N - 1) / 2)), skip = view.low ? Math.ceil(N / 3) : 1;
    const post = Array.from({ length: N }, (_, j) => off(a0 + (j * TAU) / N, R, 0, eye)), top = (j, h = 1.3) => up(post[j % N], h);
    m0.fig.play('cheer', { wind: 0.16, hold: 0.3 }); F.snd('throw', { gain: 0.8, rate: 0.75 }); ringAt(eye, C, R * 2.3, 0.6);
    post.forEach((g, j) => when(0.1 + j * 0.045, () => {
      const shown = j % skip === 0; if (shown) lance(at(g.x + (g.x - x) * 0.25, g.y + 6, g.z + (g.z - z) * 0.25), up(g, 0.3), C, 1.3, 0.15);
      when(0.15, () => { if (shown) plant(g, n.secs, C, 1.3, () => id === fieldId); ringAt(g, C, 2, 0.3); F.fx('dust', g, { n: 4, size: 0.7 }); if (j % 2 === 0) F.snd('hit', { gain: 0.45, rate: 0.7 }); });
    }));
    for (let i = 0; i < n.hits; i++) when(lead + i * tick, () => {
      if (id !== fieldId) return;
      if (n.cage) for (let j = i % 2; j < N; j += 2) { bolt(top(j, 1.4), top(j + 1, 1.4), C, 1.4, 0.3); if (!view.low) bolt(top(j, 0.45), top(j + 1, 0.45), H, 0.9, 0.26); } // 이웃한 창끼리 이어서 담을 둘러요
      else for (let j = 0; j < N; j++) bolt(top(j), top(j + leap), j % 2 ? H : C, 1.2, 0.26); // 건너편 창과 이어서 별을 그려요
      const list = F.foes.filter((e) => live(e) && F.gapOf(e, eye) < n.wide + 0.2).sort((a, b) => a.d - b.d); list.slice(0, half(3)).forEach((e, q) => bolt(top(i + q * 2), mid(e), H, 1, 0.17)); smite(list, n.k * p, C, { clip: F.flip(i) });
      if (n.cage) for (const e of list) { const d = F.gapOf(e, eye); if (live(e) && !e.boss && d > n.wide * 0.55) F.shove(e, ((x - e.x) / d) * 0.4, ((z - e.z) / d) * 0.4); } // 담에 닿은 적은 안으로 튕겨요
      if (i % 2 === 0) F.snd('zap', { gain: 0.3, rate: 1.05 + (i % 4) * 0.06 }); if (i % 3 === 0) ringAt(eye, C, R * 2.1, 0.5); if (n.cage && i % 4 === 0) { thunder(list.length ? foot(pick(list)) : eye, C, 2, 6.5, 0.22); F.shake(0.01); }
    });
    return 0.45;
  }

  // 뇌익선: 등에서 뻗은 번개 날개가 몇 초 동안 주인공과 함께 돌며 스치는 적을 베어요. 적 하나가 다 해서 hits번 맞는 빠르기로 돌아요
  function spWing(f, n, p) {
    const C = ink(n), H = pale(), m0 = F.me, N = n.count, w = (n.hits * TAU) / (N * n.secs); let a = m0.yaw, mark = 0, tail = 0, beat = 0, c = 0; stopOf('wing');
    m0.fig.play('cheer', { wind: 0.16, hold: 0.3 }); F.snd('ult', { gain: 0.45, rate: 1.35 }); F.snd('whirl', { gain: 0.7 }); F.fx('burst', spot(m0.x, m0.z), { color: C, size: 3, secs: 0.7 }); ringAt(m0, C, n.wide * 2.1, 0.5);
    halt.wing = F.run(n.secs, (t, dt) => {
      if (!F.ok()) return; const me = F.me, da = w * dt;
      for (const e of F.foes.slice()) {
        if (!live(e) || F.gapOf(e, me) > n.wide + 0.2) continue; const th = F.toward(me, e) - a;
        for (let j = 0; j < N; j++) { const q = (((th - (j * TAU) / N) % TAU) + TAU) % TAU; if (q >= da) continue; const m = c++; if (m % 2 === 0) F.fx('impact', mid(e), { color: C, size: 1.5 }); F.strike(e, F.roll(n.k * p), { main: m % 4 === 0, quiet: m % 3 > 0, clip: 'slashR', color: C }); break; }
      }
      a = (a + da) % TAU;
      if (t >= mark) {
        mark = t + (view.low ? 0.11 : 0.075); const back = tail++ % 2; // 큰 깃과 뒤따르는 짧은 깃을 번갈아 그려요
        for (let j = 0; j < N; j++) { const b = a + (j * TAU) / N - (back ? 0.3 : 0), r = n.wide * (back ? 0.72 : 1); bolt(at(me.x + Math.sin(b) * 0.35, me.y + 1.25, me.z + Math.cos(b) * 0.35), off(b, r, back ? 0.9 : 0.6), back ? H : C, back ? 1.1 : 1.7, 0.15); if (!back) F.fx('crescent', off(b, r * 0.86, 0.75), b + Math.PI / 2, { long: 0.9, secs: 0.2, color: C, size: 1.7 }); }
      }
      if (t >= beat) { beat = t + 0.42; F.snd('whirl', { gain: 0.24, rate: 1.4 }); ringAt(me, C, n.wide * 2, 0.4); }
    }, () => { if (F.ok()) { ringAt(F.me, H, n.wide * 2.2, 0.4); F.snd('zap', { gain: 0.3, rate: 0.9 }); } });
    return 0.36;
  }

  // 역뢰창: 창을 땅에 꽂으면 번개 창이 발밑에서 거꾸로 솟아요. 안에서 바깥으로 번져 나가요
  function spErupt(f, n, p) {
    const C = ink(n), H = pale(), m0 = F.me, gap = 0.19, M = n.count || 4; face(f, n.r + 1); m0.fig.play('overhead', { wind: 0.22, hold: 0.15 + n.hits * gap * 0.6 }); F.snd('swingBig', { gain: 0.8, rate: 0.8 });
    when(0.22, (me) => { const g = off(me.yaw, 0.9); thunder(g, C, 2.3, 6, 0.22); ringAt(g, C, 3, 0.3); F.fx('dust', g, { n: 10, size: 1.2 }); F.snd('quake', { gain: 0.5 }); F.shake(0.025); });
    const sprout = (g, size, color) => lance(up(g, -0.5), at(g.x + rnd(-0.15, 0.15), g.y + 1.7 * size, g.z), color, 1.15 * size, 0.1);
    for (let i = 0; i < n.hits; i++) when(0.28 + i * gap, (me) => {
      const end = i === n.hits - 1, R = n.wide * (0.35 + (0.6 * i) / Math.max(1, n.hits - 1)), a0 = me.yaw + i * 0.7;
      for (let j = 0; j < M; j++) { const g = off(a0 + (j * TAU) / M, R); if (j < half(M)) sprout(g, end ? 1.4 : 1, C); if (j % 2 === 0) bolt(up(g, 0.1), at(g.x + rnd(-0.5, 0.5), g.y + 3.6, g.z), H, 1.3, 0.18); }
      for (const o of pack(n.wide, 2, f)) sprout(foot(o), 1.25, H);
      ringAt(me, C, R * 2.3, 0.4); F.snd('zap', { gain: 0.5, rate: 0.85 + i * 0.08 }); F.snd('boom', { gain: end ? 0.7 : 0.3, rate: 1.2 }); F.shake(end ? 0.04 : 0.018); if (end) flash(C, 0.3);
      blast(me, n.wide + 0.2, n.k * p, C, { big: true, push: end ? 0.9 : 0.1, clip: F.flip(i) });
    });
    return 0.34 + n.hits * gap;
  }

  // 돌뢰창: 번개가 되어 화면을 가로질러요. 지나간 줄에 굵은 번개가 남아요. twin이면 양옆으로 잔상이 같이 달려요
  function spCharge(f, n, p) {
    const C = ink(n), H = pale(), secs = 0.2, N = n.hits || 1, gap = 0.36, m0 = F.me; m0.fig.play('draw', { wind: 0.1, hold: 0 }); F.snd('draw', { gain: 0.6, rate: 1.3 }); ringAt(m0, C, 3, 0.25);
    for (let i = 0; i < N; i++) when(0.12 + i * gap, (me) => {
      const o = face(f, n.r + 2), yaw = me.yaw, sx = Math.sin(yaw), cz = Math.cos(yaw), x0 = me.x, y0 = me.y, z0 = me.z, run = o ? clamp(F.gapOf(o, me) + 3, 5, n.long) : n.long, cut = new Set(), sides = n.twin ? [-1.3, 1.3] : []; let left = run, mark = 0;
      me.fig.play('thrust', { wind: 0.04, hold: 0.3 }); F.snd('swingBig', { gain: 0.8, rate: 1.25 }); F.snd('zap', { gain: 0.5, rate: 1.1 }); F.fx('dust', at(x0, y0 + 0.05, z0), { n: 10, size: 1 });
      lance(at(x0, y0 + 1, z0), at(x0 + sx * (run + 1.6), y0 + 0.95, z0 + cz * (run + 1.6)), C, 1.7, secs);
      F.run(secs, (t, dt) => {
        if (!F.ok()) return; const d = Math.min(left, (run / secs) * dt); left -= d; F.slide(me, sx * d, cz * d); me.ix = me.iz = 0; me.yaw = yaw;
        if (t >= mark) { mark = t + 0.045; F.fx('shade', at(me.x, me.y, me.z), yaw, { secs: 0.32, color: C }); for (const s of sides) if (!view.low) F.fx('shade', at(me.x + cz * s, me.y, me.z - sx * s), yaw, { secs: 0.24, color: H }); }
        for (const e of F.foes.slice()) if (live(e) && !cut.has(e) && F.gapOf(e, me) < n.wide * 0.5 + 0.7) {
          cut.add(e); const m = cut.size; F.strike(e, F.roll(n.k * p), { main: m < 4, big: m === 1, quiet: m > 3, clip: F.flip(m), color: C }); if (m < 7) F.fx('impact', mid(e), { color: C, size: 1.9 });
          if (live(e) && !e.boss) { const s = (e.x - me.x) * cz - (e.z - me.z) * sx < 0 ? -1 : 1, w = e.big ? 0.3 : 0.8; F.shove(e, cz * s * w, -sx * s * w); } // 길 양옆으로 갈라 밀어요
        }
      }, () => {
        if (!F.ok()) return; const me1 = F.me, A = at(x0, y0 + 0.85, z0), B = at(me1.x, me1.y + 0.85, me1.z); if (F.gapOf(me1, A) > 0.6) { bolt(A, B, C, 2.8, 0.32); bolt(A, B, H, 1.3, 0.24); for (const s of sides) bolt(at(A.x + cz * s, A.y, A.z - sx * s), at(B.x + cz * s, B.y, B.z - sx * s), H, 1.5, 0.28); }
        let m = 0; for (const e of cut) if (live(e) && m++ < half(4)) thunder(foot(e), H, 1.5, 5, 0.2); // 스친 적마다 벼락이 뒤따라요
        ringAt(me1, C, 3.4, 0.35); fork(tip(1.4), yaw, half(3), 2, H, 1); F.fx('dust', at(me1.x, me1.y + 0.05, me1.z), { n: 8, size: 1 }); F.snd('zap', { gain: 0.6, rate: 0.85 }); F.shake(0.028);
      });
    });
    return 0.18 + N * gap;
  }

  // 추창섬, 삼뢰추영: 던진 창이 적을 꿰뚫고 땅에 꽂히면, 번개가 되어 그 자리로 옮겨 가 터뜨려요. count만큼 다른 적을 쫓아요. fan이면 세 자루가 나란히 날아가요
  function spHurl(f, n, p) {
    const C = ink(n), H = pale(), N = n.count || 1, fly = 0.16, beat = 0.4, used = new Set(), lanes = n.fan ? [0, -1.1, 1.1] : [0];
    for (let i = 0; i < N; i++) {
      when(i * beat, (me) => { if (!i) face(f, n.r + 1); me.fig.play('throw', { wind: 0.12, hold: 0.08 }); });
      when(0.12 + i * beat, (me) => {
        const list = pack(n.r + 1, 14, f), o = i || !list.includes(f) ? list.filter((e) => !used.has(e)).sort((a, b) => b.d - a.d)[0] || list[0] : f; if (!o) return; // 다음은 아직 안 맞은 가장 먼 적
        used.add(o); const yaw = (me.yaw = F.toward(me, o)), sx = Math.sin(yaw), cz = Math.cos(yaw), gap = F.gapOf(o, me), g = spot(o.x, o.z), end = i === N - 1; F.snd('throw', { gain: 0.8, rate: 0.8 }); F.snd('zap', { gain: 0.3, rate: 1.4 });
        const A = tip(0.5, 1.2); for (const s of lanes) (s && view.low ? bolt : lance)(at(A.x + cz * s * 0.5, A.y, A.z - sx * s * 0.5), at(g.x + cz * s, g.y + 0.5, g.z - sx * s), s ? H : C, s ? 1.25 : 1.6, fly);
        smite(row(me.x, me.z, yaw, gap + 0.6, n.fan ? 3.2 : 1.2), n.k * p, C, { a: yaw, push: 0.1 });
        when(fly, (m) => {
          for (const s of lanes) if (!s || !view.low) plant(spot(g.x + cz * s, g.z - sx * s), 0.5, s ? H : C, s ? 1.25 : 1.6); for (const r of [0.9, -0.9, 0]) if (warp(g.x + sx * r, g.z + cz * r, C, 2.4)) break; // 창을 지나쳐 서고, 막혔으면 그 앞에 서요
          m.fig.play('spin', { wind: 0.06, hold: 0.12 }); crash(g, n.wide, C, H, end ? 7 : 5, end ? 1 : 0.7); thunder(g, H, 2, 6, 0.24); if (end) flash(C, 0.3);
          blast(g, n.wide, n.k * p, C, { big: true, push: 0.7, clip: F.flip(i) }); m.yaw = live(o) ? F.toward(m, o) : m.yaw;
        });
      });
    }
    return 0.1 + N * beat;
  }

  // 뇌린갑, 만뢰체: 벼락을 맞아들여 몸에 둘러요. 몇 초 동안 세지고, 곁의 적에게 번개가 저절로 튀어요. storm이면 하늘에서 벼락이 따라다녀요
  function spArmor(f, n, p) {
    const C = ink(n), H = pale(), m0 = F.me, g = spot(m0.x, m0.z); m0.fig.play('cheer', { wind: 0.16, hold: 0.35 }); F.snd('ult', { gain: 0.6, rate: 1.25 }); F.snd('zap', { gain: 0.7, rate: 0.75 }); F.shake(0.035); flash(C, 0.4, 0.16); F.beam(C, 0.8, 0.9);
    thunder(up(g, 0.9), C, 3.4, 8, 0.32); thunder(g, H, 1.8, 8, 0.4); crash(g, n.storm ? 4.4 : 3, C, H, n.storm ? 8 : 5, 0.8); F.fx('spark', m0.fig.chest, { n: 18, color: H, power: 1.3 });
    F.buff({ secs: n.secs, atk: (n.atk || 0) * p, haste: n.haste || 0, darts: 0, cut: n.cut || 0, tox: 0, color: C });
    let mark = 0.3, zap = 0.5, odd = 0, px = m0.x, pz = m0.z; stopOf('armor');
    halt.armor = F.run(n.secs, (t) => {
      if (!F.ok()) return; const me = F.me;
      if (t >= mark) { // 몸을 타고 흐르는 번개
        mark = t + (view.low ? 0.26 : 0.15); const a = rnd(TAU), b = a + rnd(1.2, 2.6), r = n.storm ? 0.75 : 0.5; bolt(at(me.x + Math.sin(a) * r, me.y + rnd(0.2, 1), me.z + Math.cos(a) * r), at(me.x + Math.sin(b) * r, me.y + rnd(0.9, 1.9), me.z + Math.cos(b) * r), odd++ % 2 ? H : C, 0.6, 0.14);
        if (Math.hypot(me.x - px, me.z - pz) > 0.7) { F.fx('shade', at(px, me.y, pz), me.yaw, { secs: 0.35, color: C }); px = me.x; pz = me.z; } // 움직이면 잔상이 남아요
      }
      if (!n.k || t < zap) return; zap = t + 0.5; const list = pack(n.wide, n.count || 2, null); if (!list.length) return; F.snd('zap', { gain: 0.2, rate: 1.3 });
      list.forEach((e, i) => { if (n.storm) { thunder(foot(e), i % 2 ? H : C, 1.8, 6, 0.2); if (i < 2) ringAt(foot(e), C, 2, 0.28); } else bolt(at(me.x, me.y + 1.1, me.z), mid(e), i % 2 ? H : C, 0.9, 0.18); F.strike(e, F.roll(n.k * p), { quiet: true, color: C }); });
    });
    return 0.34;
  }

  // 인뢰삭: 번개 밧줄이 둘레의 적을 낚아채 앞에 한 줄로 세우고, 마지막에 그 줄을 꿰뚫어요. twin이면 마지막이 세 자루예요
  function spDrag(f, n, p) {
    const C = ink(n), H = pale(), m0 = F.me, gap = 0.2, last = 0.32 + (n.hits - 1) * gap; face(f, n.r + 2); const yaw = m0.yaw, sx = Math.sin(yaw), cz = Math.cos(yaw), x = m0.x, z = m0.z, list = pack(n.wide, n.count, f);
    m0.fig.play('spin', { wind: 0.2, hold: 0.06 }); F.snd('whirl', { gain: 0.8, rate: 1.2 }); ringAt(m0, C, n.wide * 2, 0.45); F.fx('vortex', at(x, m0.y + 0.05, z), { r: n.wide * 0.7, secs: 0.5, color: C, turns: 1.5 });
    const rope = (w, secs) => { const A = tip(0.9, 1.1); let i = 0; for (const o of list) if (live(o) && i++ < (view.low ? 5 : 9)) bolt(A, mid(o), i % 2 ? H : C, w, secs); };
    for (let i = 0; i < n.hits - 1; i++) when(0.2 + i * gap, () => {
      rope(i ? 0.9 : 1.4, 0.24); F.snd('zap', { gain: 0.6 - i * 0.1, rate: 0.9 + i * 0.12 }); smite(list, n.k * p, C, { stun: i ? 0 : n.stun, clip: F.flip(i) }); if (i) return; F.shake(0.022); let c = 0;
      for (const o of list) { if (!live(o) || o.boss) continue; const u = Math.min(n.long - 0.6, 1.8 + Math.floor(c / 2) * 0.8), s = c % 2 ? 0.36 : -0.36, w = o.big ? 0.5 : 1; c++; F.shove(o, (x + sx * u + cz * s - o.x) * w, (z + cz * u - sx * s - o.z) * w); } // 앞줄부터 둘씩 세워요
    });
    when(last - 0.1, (me) => { me.yaw = yaw; me.fig.play('thrust', { wind: 0.1, hold: 0.2 }); });
    when(last, (me) => { // 세워 둔 줄을 꿰뚫어요
      const to = at(x + sx * n.long, me.y + 0.8, z + cz * n.long), seen = new Set(list.filter(live)), all = [...seen, ...row(me.x, me.z, yaw, n.long, n.twin ? 3.8 : 2.2, seen)], A = tip(0.5); lance(A, to, C, 2.2, 0.13);
      if (n.twin) for (const s of [-1.1, 1.1]) lance(at(A.x + cz * s * 0.6, A.y, A.z - sx * s * 0.6), at(to.x + cz * s, to.y, to.z - sx * s), H, 1.6, 0.16);
      bolt(tip(0.9), to, H, 2.2, 0.26); bolt(tip(0.9), to, C, 1.4, 0.32);
      smite(all, n.k * p, C, { big: true, push: 0.6, a: yaw }); fork(to, yaw, half(4), 2.2, H, 1); ringAt(me, C, 4, 0.35); F.snd('swingBig', { gain: 0.8 }); F.snd('zap', { gain: 0.6, rate: 0.8 }); F.shake(0.034); flash(C, 0.25);
    });
    return last + 0.16;
  }

  // 천락창: 뛰어올라 벼락을 창에 모았다가 내리꽂아요. 한 박자 뒤에 땅에서 번개 창이 둘레로 솟아요
  function spLeap(f, n, p) {
    const C = ink(n), H = pale(), m0 = F.me, rise = 0.3, hang = 0.1, dive = 0.12, air = rise + hang + dive, tall = 3.4, o = face(f, n.r + 1.5), yaw = m0.yaw, sx = Math.sin(yaw), cz = Math.cos(yaw), run = o ? clamp(F.gapOf(o, m0) - 0.9, 0, 5) : 2; let left = run, mark = 0.05;
    m0.fig.play('overhead', { wind: air, hold: 0.3 }); if (m0.fig.squash) m0.fig.squash(0.8); F.snd('swingBig', { gain: 0.7, rate: 1.4 }); F.fx('dust', spot(m0.x, m0.z, 0.05), { n: 12, size: 1.2 }); ringAt(m0, C, 3.4, 0.3);
    F.run(air, (t, dt) => {
      if (!F.ok()) return; const me = F.me, d = Math.min(left, (run / air) * dt), h = t < rise ? tall * (1 - (1 - t / rise) ** 2) : t < rise + hang ? tall : tall * (1 - clamp((t - rise - hang) / dive, 0, 1) ** 2); left -= d;
      F.slide(me, sx * d, cz * d); me.ix = me.iz = 0; me.yaw = yaw; const y = F.ground(me.x, me.z); me.y = y + h * Math.exp(16 * Math.min(dt, 0.05)); // 들판이 발을 땅으로 당기는 몫까지 더해 둬요
      if (t >= mark && t < rise + hang) { mark = t + 0.06; bolt(at(me.x + rnd(-2.4, 2.4), y + h + rnd(3.5, 5), me.z - rnd(1.5)), at(me.x, y + h + 2, me.z), H, 1.2, 0.13); }
    }, () => {
      if (!F.ok()) return; const me = F.me, g = off(yaw, 0.9); lance(up(g, 5.5), up(g, 0.4), C, 2.6, 0.06); thunder(g, C, 3, 8, 0.3); crash(g, n.wide, C, H, 7, 1.3); F.snd('quake', { gain: 0.5 }); F.slow(0.35, 0.12); flash(C, 0.45, 0.14); plant(g, 0.6, C, 1.7);
      blast(g, n.wide, n.k * p, C, { big: true, push: 0.3, clip: 'slashL' });
      for (let i = 1; i < n.hits; i++) when(i * 0.19, () => {
        const M = half(n.count || 5), a0 = me.yaw + i; for (let j = 0; j < M; j++) { const q = off(a0 + (j * TAU) / M, n.wide * 0.68, 0, g); lance(up(q, -0.5), up(q, 1.7), j % 2 ? H : C, 1.25, 0.1); }
        ringAt(g, H, n.wide * 2.4, 0.42); F.snd('zap', { gain: 0.6, rate: 1 }); F.shake(0.026); blast(g, n.wide + 0.3, n.k * p, C, { big: true, push: 0.9, clip: 'slashR' });
      });
    });
    return air + n.hits * 0.19 + 0.1;
  }

  // 뇌우창: 하늘에서 번개 창이 쏟아져요. 한 자루마다 노린 적과 그 곁이 같이 맞고, 자루를 타고 벼락이 내려와요. side는 곁까지 맞는 거리라, 클수록 창도 굵어요
  function spStorm(f, n, p) {
    const C = ink(n), H = pale(), gap = clamp(1.25 / n.hits, 0.045, 0.09), m0 = F.me, side = n.side || 1.5, fat = side / 1.5; m0.fig.play('cheer', { wind: 0.18, hold: 0.3 + n.hits * gap * 0.6 }); F.snd('swingBig', { gain: 0.6, rate: 1.3 }); F.snd('whirl', { gain: 0.5, rate: 0.9 }); ringAt(m0, C, n.wide * 2, 0.8); flash(C, 0.3, 0.2 + n.hits * gap);
    for (let i = 0; i < n.hits; i++) when(0.2 + i * gap, () => {
      const list = pack(n.wide, 14, null), o = list.length ? list[i % list.length] : null, g = o ? spot(o.x + rnd(-0.25, 0.25), o.z + rnd(-0.25, 0.25)) : off(rnd(TAU), rnd(1, n.wide)), big = i % 4 === 3;
      if (!view.low || i % 2 === 0) lance(at(g.x + rnd(0.5, 1.5), g.y + 7, g.z - rnd(0.3, 1.1)), up(g, 0.35), i % 3 === 2 ? H : C, (big ? 2 : 1.45) * (0.5 + fat * 0.5), 0.14);
      when(0.14, () => {
        if (i % 2 === 0) thunder(g, C, 1.8, 7, 0.18); ringAt(g, C, (big ? 4 : 2.6) * fat, 0.3); if (i % 2) { F.fx('spark', up(g, 0.4), { n: 7, color: H, power: 1.1 }); if (n.side && !view.low) fork(up(g, 0.3), rnd(TAU), 3, side * 1.2, H, 0.9); } if (i % 3 === 0) F.snd('zap', { gain: 0.4, rate: rnd(0.9, 1.15) }); if (big) { F.shake(0.016); F.snd('boom', { gain: 0.35, rate: 1.35 }); }
        if (live(o)) { F.fx('impact', mid(o), { color: C, size: 1.8 }); F.strike(o, F.roll(n.k * p), { main: i % 2 === 0, big, quiet: i % 3 > 0, clip: F.flip(i), color: C }); }
        for (const e of F.foes.slice()) if (e !== o && live(e) && F.gapOf(e, g) < side) F.strike(e, F.roll(n.k * p * 0.5), { quiet: true, color: C });
      });
    });
    return 0.36 + n.hits * gap;
  }

  // 팔방섬: 적 한가운데를 여덟 방향으로 가로질러요. 지나간 줄이 모여 번개 별이 되고, 마지막에 별이 통째로 터져요. tips면 별의 여덟 끝에 창이 꽂혀요
  function spCross(f, n, p) {
    const C = ink(n), H = pale(), m0 = F.me, o = F.keep(f, n.r + 1), c = o ? { x: o.x, z: o.z } : off(m0.yaw, 2.5), gap = 0.11, lead = 0.16, R = n.wide * 0.92; let a = o ? F.toward(o, m0) : m0.yaw + Math.PI;
    m0.fig.play('draw', { wind: 0.14, hold: 0.02 }); F.snd('draw', { gain: 0.9, rate: 1.2 }); ringAt(spot(c.x, c.z), C, R * 2.2, 0.9); F.slow(0.5, 0.14); flash(C, 0.35, lead + n.hits * gap);
    for (let i = 0; i < n.hits; i++) when(lead + i * gap, (me) => {
      if (live(o)) { c.x = o.x; c.z = o.z; } a += Math.PI + Math.PI / Math.max(1, n.hits); const x0 = me.x, z0 = me.z, end = i === n.hits - 1; // 가운데는 노린 적을 따라가요
      for (const k of [1, 0.7, 0.4]) if (warp(c.x + Math.sin(a) * R * k, c.z + Math.cos(a) * R * k, i % 2 ? H : C, 2.4)) break; // 막혔으면 가까이 서요
      const long = Math.hypot(me.x - x0, me.z - z0), yaw = long > 0.5 ? Math.atan2(me.x - x0, me.z - z0) : F.toward(me, c), list = long > 0.5 ? row(x0, z0, yaw, long, 2.2) : []; me.yaw = yaw; me.fig.play(i % 2 ? 'slashL' : 'thrust', { wind: 0.03, hold: 0.06 });
      if (long > 0.5 && (!view.low || i % 2 === 0)) lance(at(x0, me.y + 1, z0), at(me.x + Math.sin(yaw) * 0.8, me.y + 0.95, me.z + Math.cos(yaw) * 0.8), C, 1.5, 0.08);
      if (live(o) && !list.includes(o) && F.gapOf(o, me) < R + 2) list.unshift(o); if (!end) smite(list, n.k * p, C, { push: 0.1, a: yaw, clip: F.flip(i) });
      F.snd('zap', { gain: i % 2 ? 0.35 : 0.5, rate: 1 + i * 0.05 }); if (i % 2 === 0) F.snd('swing', { gain: 0.45, rate: 1.3 + i * 0.04 }); F.shake(0.012);
      if (!end) return; const g = spot(c.x, c.z); F.slow(0.3, 0.14); crash(g, R, C, H, 8, 1.4); blast(g, R + 0.3, n.k * p, C, { big: true, push: 0.6 });
      for (let j = 0; j < half(4); j++) { const b = a + (j * Math.PI) / 4; bolt(off(b, R, 0.5, g), off(b + Math.PI, R, 0.5, g), j % 2 ? H : C, 2, 0.34); }
      if (n.tips) for (let j = 0; j < 8; j++) { if (view.low && j % 2) continue; const q = off(a + (j * TAU) / 8, R, 0, g); when(0.12 + j * 0.02, () => { lance(at(q.x + 0.5, q.y + 6, q.z - 0.8), up(q, 0.35), j % 2 ? H : C, 1.6, 0.13); if (j % 2 === 0) ringAt(q, C, 2.8, 0.4); }); }
    });
    return lead + n.hits * gap + 0.2;
  }

  // 창림폭뢰: 두 겹으로 꽂힌 창의 숲이 번개를 주고받다가, 한꺼번에 벼락을 부르며 터져요. wave면 터진 자리에서 창이 두 겹으로 다시 솟아요
  function spForest(f, n, p) {
    const C = ink(n), H = pale(), m0 = F.me, eye = spot(m0.x, m0.z), N = n.count, inner = Math.max(1, Math.floor(N / 3)), outer = Math.max(1, N - inner), lead = 0.6, gap = 0.14, boom = lead + (n.hits - 1) * gap + 0.14;
    const post = Array.from({ length: N }, (_, j) => (j < inner ? off(0.5 + (j * TAU) / inner, n.wide * 0.42, 0, eye) : off(((j - inner) * TAU) / outer, n.wide * 0.9, 0, eye)));
    m0.fig.play('cheer', { wind: 0.2, hold: boom - 0.45 }); F.snd('throw', { gain: 0.9, rate: 0.7 }); F.snd('whirl', { gain: 0.6, rate: 0.8 }); ringAt(eye, C, n.wide * 2.2, 0.9); flash(C, 0.3, boom - 0.05);
    post.forEach((g, j) => { if (view.low && j % 2) return; when(0.1 + j * 0.04, () => { lance(at(g.x + 0.6, g.y + 7, g.z - 1), up(g, 0.35), C, 1.7, 0.13); when(0.13, () => { plant(g, Math.max(0.2, boom - 0.26 - j * 0.04), C, 1.7); ringAt(g, C, 2.2, 0.3); F.fx('dust', g, { n: 4, size: 0.8 }); if (j % 2 === 0) F.snd('hit', { gain: 0.5, rate: 0.7 }); }); }); });
    for (let i = 0; i < n.hits - 1; i++) when(lead + i * gap, () => {
      for (let q = half(5); q > 0; q--) { const a = pick(post), b = pick(post); if (a !== b) bolt(up(a, 1.6), up(b, 1.6), q % 2 ? H : C, 1.4, 0.2); }
      blast(eye, n.wide + 0.2, n.k * p, C, { clip: F.flip(i) }); F.snd('zap', { gain: 0.42, rate: 0.9 + i * 0.06 }); if (i % 2 === 0) F.shake(0.014);
    });
    when(boom - 0.14, (me) => { me.fig.play('overhead', { wind: 0.14, hold: 0.35 }); F.snd('swingBig', { gain: 0.8, rate: 0.8 }); });
    when(boom, (me) => {
      F.slow(0.3, 0.16); flash(C, 0.55, 0.18); post.forEach((g, j) => { if (j % 2 === 0) { thunder(g, j % 4 ? H : C, 2.4, 7.5, 0.3); if (j % 4 === 0) ringAt(g, C, 4.4, 0.45); } }); crash(eye, n.wide, C, H, 8, 1.6); F.snd('quake', { gain: 0.7 });
      const m = half(6); for (let j = 0; j < m; j++) F.fx('crescent', up(eye, 0.7), me.yaw + (j * TAU) / m, { long: n.wide, secs: 0.36, color: j % 2 ? H : C, size: 3.4 });
      blast(eye, n.wide + 0.8, n.k * p, C, { big: true, push: 1.2 });
      if (n.wave) for (const s of [0, 1]) when(0.2 + s * 0.12, () => { const M = half(5), R = n.wide * (s ? 0.72 : 0.36); for (let j = 0; j < M; j++) { const q = off(((j + s * 0.5) * TAU) / M, R, 0, eye); lance(up(q, -0.5), up(q, 2.8), s ? H : C, 2, 0.1); } ringAt(eye, H, R * 2.6, 0.45); F.snd('zap', { gain: 0.6, rate: 0.9 - s * 0.15 }); F.shake(0.03); });
    });
    return boom + 0.3;
  }

  // 천창강뢰: 하늘을 덮는 거대한 번개 창이 차례로 내리꽂혀요. 마지막 하나가 가장 커요. side는 함께 떨어지는 작은 창의 수
  function spHeaven(f, n, p) {
    const C = ink(n), H = pale(), m0 = F.me, N = n.hits || 1, fall = 0.28, gap = 0.42, tall = n.tall || 11, lead = N > 1 ? 0.22 : 0.06;
    m0.fig.play('cheer', { wind: 0.2, hold: 0.2 + N * gap * 0.8 }); F.beam(C, 0.9, 1.2); F.snd('ult', { gain: 0.6, rate: 0.8 }); if (N > 1) for (let j = 0; j < half(6); j++) when(j * 0.035, () => { const g = off(rnd(TAU), rnd(1, 4)); bolt(up(g, 8), up(off(rnd(TAU), rnd(1, 4)), 6), j % 2 ? H : C, 1.6, 0.2); }); // 하늘에서 번개가 먼저 엉겨요
    for (let i = 0; i < N; i++) when(lead + i * gap, (me) => {
      const end = i === N - 1, list = pack(n.r + 1, 9, f), o = list.length ? list[end ? 0 : i % list.length] : null, g = o ? spot(o.x, o.z) : off(me.yaw, 3), size = end ? 4.6 : 3.1, r = n.wide * (end ? 1.15 : 1), M = n.side || 0;
      ringAt(g, C, r * 1.6, fall); F.snd('whirl', { gain: 0.5, rate: 0.7 }); lance(at(g.x + 1.4, g.y + tall, g.z - 2), up(g, 0.9), C, size, fall); // 창끝이 땅에 닿게 조금 위를 겨눠요
      for (const s of [-1, 1]) bolt(at(g.x + 1.4 + s * 1.6, g.y + tall, g.z - 2), up(g, 0.5), s > 0 ? H : C, 2, fall);
      for (let j = 0; j < M; j++) { const q = off(rnd(0.6) + (j * TAU) / M, r * 0.7, 0, g); lance(at(q.x + 1, q.y + tall * 0.8, q.z - 1.4), up(q, 0.4), H, 1.7, fall); }
      when(fall, () => {
        crash(g, r, C, H, end ? 9 : 6, end ? 2 : 1.4); thunder(g, H, 3.6, tall, 0.32); F.snd('quake', { gain: end ? 0.8 : 0.4 }); flash(C, end ? 0.6 : 0.4, 0.15); if (end) F.slow(0.3, 0.18);
        if (end) { const m = half(8); for (let j = 0; j < m; j++) F.fx('crescent', up(g, 0.7), (j * TAU) / m, { long: r, secs: 0.4, color: j % 2 ? H : C, size: 4 }); }
        blast(g, r, n.k * p, C, { big: true, push: end ? 1.4 : 0.2, clip: F.flip(i) });
      });
    });
    return lead + (N - 1) * gap + fall + 0.25;
  }

  // ───────── 최고 레벨의 마무리로만 쓰는 것 셋 ─────────
  // 여덟 갈래로 창이 뻗어 나가요
  function spStar(f, n, p) {
    const C = ink(n), H = pale(), N = n.count || 8;
    when(0.05, (me) => {
      const x = me.x, y = me.y + 1, z = me.z, cut = new Set(), list = [];
      for (let j = 0; j < N; j++) {
        const a = me.yaw + (j * TAU) / N, sx = Math.sin(a), cz = Math.cos(a), to = at(x + sx * n.long, y - 0.2, z + cz * n.long); if (j % 2 === 0) lance(at(x + sx * 0.5, y, z + cz * 0.5), to, C, 1.35, 0.14); if (j % 2 || !view.low) bolt(at(x + sx * 0.7, y, z + cz * 0.7), to, j % 2 ? H : C, 1.6, 0.24);
        for (const e of row(x, z, a, n.long, n.wide, cut)) { cut.add(e); list.push(e); }
      }
      list.sort((a, b) => a.d - b.d); smite(list, n.k * p, C, { big: true }); ringAt(me, C, n.long * 1.7, 0.4); F.fx('spark', at(x, y, z), { n: 14, color: H, power: 1.4 }); F.snd('zap', { gain: 0.6, rate: 0.9 }); F.snd('swingBig', { gain: 0.5, rate: 1.2 }); F.shake(0.028); flash(C, 0.25);
    });
    return 0.24;
  }
  // 둘레의 적마다 벼락이 떨어져요
  function spBlitz(f, n, p) {
    const C = ink(n), H = pale(), list = pack(n.wide, view.low ? 10 : 16, f); flash(C, 0.35, 0.2); F.snd('ult', { gain: 0.3, rate: 1.5 });
    list.forEach((o, i) => when(0.05 + i * 0.03, () => {
      if (!live(o)) return; const g = foot(o); if (i < 11) thunder(g, i % 2 ? H : C, 2.3, 7, 0.2); if (i < 7) { ringAt(g, C, 2.6, 0.32); F.fx('impact', mid(o), { color: C, size: 1.9 }); } if (i % 3 === 0) F.snd('zap', { gain: 0.5, rate: rnd(0.85, 1.1) });
      F.strike(o, F.roll(n.k * p), { main: i < 2, big: i === 0, quiet: i > 2, clip: F.flip(i), color: C }); if (!i) F.shake(0.026);
    }));
    return 0.12 + list.length * 0.03;
  }
  // 집채만 한 창이 등 뒤에서 날아와 화면을 가로질러요
  function spTitan(f, n, p) {
    const C = ink(n), H = pale(), m0 = F.me, fly = 0.36, back = 3.5; face(f, n.r + 1); m0.fig.play('thrust', { wind: 0.16, hold: 0.35 }); F.snd('swingBig', { gain: 0.9, rate: 0.7 }); ringAt(m0, C, 5, 0.3);
    when(0.16, (me) => {
      const yaw = me.yaw, sx = Math.sin(yaw), cz = Math.cos(yaw), x = me.x, y = me.y, z = me.z, cut = new Set(), on = (u, s, h) => at(x + sx * u + cz * s, y + h, z + cz * u - sx * s); let mark = 0;
      lance(on(-back, 0, 1.7), on(n.long, 0, 1.1), C, 4.2, fly); F.snd('boom', { gain: 0.8, rate: 0.85 }); F.snd('zap', { gain: 0.7, rate: 0.7 }); F.shake(0.05); F.slow(0.45, 0.12); flash(C, 0.5, 0.25);
      const sweep = (u) => { const list = row(x, z, yaw, u, n.wide, cut); for (const e of list) cut.add(e); smite(list, n.k * p, C, { big: true, push: 1.5, a: yaw }); };
      F.run(fly, (t) => {
        if (!F.ok()) return; const u = -back + (n.long + back) * Math.min(1, t / fly); if (u > 0) sweep(u); if (t < mark) return; mark = t + 0.07;
        F.fx('crescent', on(u, 0, 0.7), yaw, { long: 2.6, secs: 0.26, color: C, size: n.wide }); for (const s of [-0.45, 0.45]) bolt(on(u - 3.4, s * n.wide, 0.5), on(u, s * n.wide * 0.6, 0.7), s > 0 ? H : C, 1.7, 0.2); // 창이 가르는 바람과 따라오는 번개
      }, () => { if (!F.ok()) return; sweep(n.long); const g = on(n.long, 0, 0); ringAt(g, C, 7, 0.45); fork(up(g, 0.6), yaw, half(5), 3, H, 1.4); });
    });
    return 0.5;
  }

  return { spPierce, spFlurry, spTrident, spMarch, spBeam, spSweep, spChain, spField, spWing, spErupt, spCharge, spHurl, spArmor, spDrag, spLeap, spStorm, spCross, spForest, spHeaven, spStar, spBlitz, spTitan };
};

// ───────── 최고 레벨에서 커지는 것. 세기 k와 횟수 hits, 초 secs는 그대로 두고 갈래와 폭과 길이를 키워요 ─────────
const grow = {
  spPierce: (n) => ({ ...n, prong: (n.prong || 1) + 2, spread: (n.spread || 0.4) + 0.4, long: n.long + 1.5, wide: n.wide * 1.3, fork: (n.fork || 2) + 2 }),
  spFlurry: (n) => ({ ...n, long: n.long + 1.5, wide: n.wide * 1.45, twin: true }),
  spTrident: (n) => ({ ...n, count: n.count + 2, wide: n.wide * 1.7, long: n.long + 2 }),
  spMarch: (n) => ({ ...n, lane: (n.lane || 1) + 2, long: n.long + 2, count: n.count + 1 }),
  spBeam: (n) => ({ ...n, wide: n.wide * 1.5, long: n.long + 2, twin: true }),
  spSweep: (n) => ({ ...n, wide: n.wide * 1.4, count: (n.count || 5) + 4 }),
  spChain: (n) => ({ ...n, wide: n.wide + 1.6, link: n.link + 6, sky: true }),
  spField: (n) => ({ ...n, wide: n.wide * 1.25, count: n.count + 2 }),
  spWing: (n) => ({ ...n, wide: n.wide * 1.3, count: n.count + 2 }),
  spErupt: (n) => ({ ...n, wide: n.wide * 1.3, count: (n.count || 4) + 3 }),
  spCharge: (n) => ({ ...n, long: n.long + 2.5, wide: n.wide * 1.8, twin: true }),
  spHurl: (n) => ({ ...n, wide: n.wide * 1.5, r: n.r + 1, fan: true }),
  spArmor: (n) => ({ ...n, wide: n.wide + 1.5, count: (n.count || 2) + 2, storm: true }),
  spDrag: (n) => ({ ...n, wide: n.wide * 1.3, long: n.long + 2, count: n.count + 6, twin: true }),
  spLeap: (n) => ({ ...n, wide: n.wide * 1.4, count: (n.count || 5) + 4 }),
  spStorm: (n) => ({ ...n, wide: n.wide * 1.25, side: 2.6 }),
  spCross: (n) => ({ ...n, wide: n.wide * 1.3, tips: true }),
  spForest: (n) => ({ ...n, wide: n.wide * 1.3, count: n.count + 1, wave: true }),
  spHeaven: (n) => ({ ...n, wide: n.wide * 1.3, tall: (n.tall || 11) + 2, side: (n.side || 0) + 3 }),
};
// 칸마다 최고 레벨의 마무리. k는 읽는 쪽이 넣어요
const fin = [
  { act: 'spStar', n: { hits: 1, r: 9, long: 7.5, wide: 1.5, count: 8 }, say: '번개 창이 여덟 갈래로 뻗음' },
  { act: 'spBlitz', n: { hits: 1, r: 9, wide: 7.5 }, say: '주변의 적마다 벼락이 떨어짐' },
  { act: 'spStorm', n: { hits: 8, r: 9, wide: 6.5, side: 2 }, say: '번개 창 8자루가 쏟아짐' },
  { act: 'spTitan', n: { hits: 1, r: 9, long: 13, wide: 5 }, say: '거대한 번개 창이 앞을 가로지름' },
];

// ───────── 고르는 화면의 시범. 동작부터 그림까지 스스로 다 해요. 그사이에 캐릭터가 치워졌으면 아무것도 그리지 않아요 ─────────
let shows = 0;
function show(kit) {
  const { fx, snd, color, fig, out } = kit, j = clamp(Math.floor(kit.job || 0), 0, 5), C = color || TINT[j], H = PALE[j], round = ++shows % 3 === 0, root = fig && fig.root; if (!fx || !out) return;
  const draw = (name, ...a) => (typeof fx[name] === 'function' ? fx[name](...a) : null), play = (name, o) => { if (typeof snd === 'function') snd(name, o); else if (snd && snd.play) snd.play(name, o); };
  const after = (ms, fn) => setTimeout(() => { if (!root || (root.parent && root.visible)) fn(); }, ms), arcOf = (a, b, c, width, secs = 0.2) => draw('bolt', a, b, { color: c, width, secs });
  if (fig) fig.play(round ? 'spin' : 'thrust', { wind: round ? 0.26 : 0.2, hold: 0.14 });
  after(round ? 260 : 200, () => {
    play(round ? 'swingBig' : 'swing', { gain: 0.35, rate: 1.15 }); play('zap', { gain: 0.16 + j * 0.03, rate: 1.2 });
    if (round) { // 돌려 베기: 몸 둘레에 번개 고리
      const R = 1.1 + j * 0.14, M = 6 + j, p = (i) => out(Math.cos((i * TAU) / M) * R, Math.sin((i * TAU) / M) * R, 0.75); for (let i = 0; i < M; i++) arcOf(p(i), p(i + 1), i % 2 ? H : C, 0.7 + j * 0.08, 0.26);
      draw('ring', out(0, 0, 0.06), { color: C, size: R * 2.3, secs: 0.4, flat: true }); draw('vortex', out(0, 0, 0.05), { r: R, secs: 0.5, color: C, turns: 1 });
    } else { // 찌르기: 창끝에서 번개가 갈라져요. 단계마다 갈래가 늘어요
      const N = j > 1 ? 3 : 1, far = out(2.7, 0, 1); for (let i = 0; i < N; i++) { const k = (i - (N - 1) / 2) * 0.55; draw('lance', out(0.5, k * 0.6, 1.1), out(2.7, k, 1), { color: C, size: 0.62 + j * 0.05, secs: 0.13, kind: 'pike' }); if (i) arcOf(out(1.7, k - 0.55, 1.05), out(1.7, k, 1.05), H, 0.8, 0.24); }
      for (let i = 0; i < 2 + j; i++) arcOf(far, out(3.1 + rnd(0.5), (i - (1 + j) / 2) * 0.5, rnd(0.4, 1.6)), i % 2 ? H : C, 0.7); draw('spark', far, { n: 6 + j * 2, color: C, power: 0.8 });
    }
    if (j === 3) for (const k of [-1, 1]) { const g = out(0.1, k * 1.05, 0.14), h = out(0.1, k * 1.05, 0.144); draw('lance', h, g, { color: C, size: 1, secs: 0.9, kind: 'pike' }); arcOf(out(0.1, k * 1.05, 1), out(-0.5, -k * 0.5, 1.5), H, 0.8, 0.4); } // 양옆에 꽂힌 창
    if (j === 4 && root) for (const k of [-0.85, 0.85]) { draw('shade', out(-0.25, k, 0), root.rotation.y, { secs: 0.8, color: C }); arcOf(out(-0.9, k, 0.9), out(1.6, k * 0.7, 0.9), H, 1.1, 0.3); } // 함께 찌르는 잔상
    if (j === 5) { draw('lance', out(-1.2, 0.5, 6.5), out(-1.2, 0, 0.7), { color: C, size: 2.6, secs: 0.24, kind: 'pike' }); arcOf(out(-1.2, -0.8, 6), out(-1.2, 0, 0.3), H, 1.6, 0.3); after(240, () => { play('boom', { gain: 0.3, rate: 1.2 }); draw('ring', out(-1.2, 0, 0.06), { color: C, size: 4, secs: 0.5, flat: true }); draw('burst', out(-1.2, 0, 0.05), { color: H, size: 2, secs: 0.6 }); for (let i = 0; i < 6; i++) arcOf(out(-1.2, 0, 0.3), out(-1.2 + Math.cos(i * 1.047) * 1.9, Math.sin(i * 1.047) * 1.9, 0.12), i % 2 ? H : C, 1, 0.28); }); } // 등 뒤로 떨어지는 거대한 창
  });
}

export const spear = {
  id: 'spear',
  line: {
    id: 'spear', name: '창', color: '#b3a6ff', deep: '#3d35a0',
    jobs: ['창객', '창호', '창왕', '창제', '창존', '창신'],
    say: ['멀찍이 서서 번개 창으로 꿰뚫는다', '던진 창으로 번개처럼 옮겨 간다', '꽂은 창끼리 번개를 주고받는다', '번개가 되어 적진을 가로지른다', '창의 숲을 세워 한꺼번에 터뜨린다', '거대한 번개 창이 하늘에서 떨어진다'],
    sk: SK,
  },
  tint: TINT, noun: '창', kind: 'pike',
  // 처음부터 번개 빛 옷. 전직할수록 밝은 테와 어깨가 붙고, 마지막은 흰 옷에 보랏빛이에요
  coat: [
    { robe: '#4a4f9c', robe2: '#2a2c5e', sash: '#e8e2ff' },
    { robe: '#e6e9f6', robe2: '#5a52c0', sash: '#5a52c0', cloak: '#4a44a8' },
    { robe: '#1c1a3a', robe2: '#8fd0ff', sash: '#b9a8ff', cloak: '#3a35a0', trim: '#9fe0ff', pads: '#6a62d0' },
    { robe: '#d8dcf4', robe2: '#3a2f8f', sash: '#ffe58a', cloak: '#2a2470', trim: '#b9a8ff', pads: '#8a80e8', wide: true },
    { robe: '#0e1226', robe2: '#3fc8f0', sash: '#9ff2ff', cloak: '#10345a', trim: '#6ff0ff', pads: '#2f8fd0', wide: true },
    { robe: '#f6f8ff', robe2: '#a89cff', sash: '#9ff2ff', cloak: '#c9d4ff', trim: '#ffffff', pads: '#b9a8ff', wide: true },
  ],
  hat: 14, // 뇌전 투구. 보랏빛 관이에요
  style: { from: 4.3, gap: 3.4, every: 0.6, dmg: 0.74 },
  basic, acts, grow, fin, show,
  role: { spPierce: '관통', spFlurry: '연타', spTrident: '직선', spMarch: '직선', spBeam: '관통', spSweep: '주변', spChain: '연쇄', spField: '장판', spWing: '지속', spErupt: '주변', spCharge: '돌진', spHurl: '순간 이동', spArmor: '강화', spDrag: '끌어모으기', spLeap: '낙하', spStorm: '낙하', spCross: '연속 이동', spForest: '장판', spHeaven: '낙하', spStar: '사방', spBlitz: '주변', spTitan: '관통' },
  kin: { spSweep: 'nova', spChain: 'nova', spField: 'ground', spWing: 'orbit', spErupt: 'nova', spArmor: 'rage', spDrag: 'pull', spLeap: 'giant', spStorm: 'rain', spForest: 'nova', spHeaven: 'giant' },
};
