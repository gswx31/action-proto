// 활의 길. 가장 멀리 서서 바람 화살로 줄지은 적을 꿰뚫고, 노린 자리에 화살비를 내리고, 붙은 적에게서는 뒤로 뛰며 쏴요. 환생해서 여는 캐릭터예요.
// core.js 말고는 가져오지 않아요(돌고 도는 import가 돼요). 맨 아래의 bow 하나에 다 들어 있어요:
//   line 스킬 표, tint 빛깔, coat와 hat 차림, style과 basic 기본 공격, acts 기술 함수, grow 최고 레벨에서 커지는 것, fin 마무리, show 고르는 화면의 시범, omen 전직 연출
//   role 스킬 창에 보이는 갈래, kin 자동 사냥이 그 기술을 무엇처럼 다룰지, look 전직 연출에서 새 스킬을 보여 줄 때 빌려 쓰는 그림
import { view, TAU, clamp, rnd } from './core.js';

const NONE = {};
// 전직 단계마다 바람의 빛깔. TINT가 화살, PALE이 꼬리와 곁바람이에요
const TINT = ['#8fe8a0', '#6ff0b8', '#c4f27a', '#5fe6d0', '#9dffb0', '#eafff4'];
const PALE = ['#f0ffe8', '#e6fff4', '#fff6b8', '#dcfffa', '#f4ffd0', '#4ff0a0'];
// 기본 공격. prong 갈래의 수, spread 그 갈래들이 벌어진 각, long 날아가는 길이, wide 화살 한 대가 스치는 폭(m), size 화살의 크기. more는 함께 꿰뚫린 적이 받는 몫, near보다 붙은 적에게는 짧게 터뜨려요
const HIT = { prong: [1, 1, 3, 3, 5, 5], spread: [0, 0, 0.26, 0.32, 0.46, 0.56], long: [8, 8.4, 8.8, 9.2, 9.8, 10.6], wide: [1, 1.2, 1.2, 1.4, 1.5, 1.8], size: [1, 1.15, 1.2, 1.35, 1.5, 1.75], more: 0.6, near: 2 };

// ───────── 그림: 모두 40 x 24 칸 ─────────
const P = (v) => `${Math.round(v * 100)}%`;
const I = (d, w = 2.4) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const G = (d) => `<path d="${d}" fill="currentColor"/>`, O = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor"/>`, C0 = (x, y, r, w = 2) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="currentColor" stroke-width="${w}"/>`;
const K = (d, w = 2) => `<path d="${d}" fill="none" stroke="#17110c" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`; // 바탕색으로 파낸 줄
const put = (g, x, y, a = 0, k = 1) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${k})">${g}</g>`;
const turn = (n, g, a0 = 0) => Array.from({ length: n }, (_, i) => `<g transform="rotate(${Math.round(a0 + (i * 360) / n)} 20 12)">${g}</g>`).join('');
const shaft = G('M18 0L8.5-4.2 11 0 8.5 4.2z') + I('M10 0H-14', 2.2) + I('M-18-4l4.5 4-4.5 4M-13-4l4.500 4-4.500 4', 1.6); // 오른쪽으로 나는 화살
const mini = G('M8 0L1.500-3 3 0 1.500 3z') + I('M2 0H-6M-9-2.500l2.800 2.500-2.800 2.500', 1.8), bowI = I('M-2-10.500Q9.500 0-2 10.500', 2.6) + I('M-2-10.500L-6 0-2 10.500', 1.3); // 작은 화살, 활
const star5 = G('M0-6l1.700 3.900 4.200.4-3.200 2.800 1 4.200L0 3.100-3.700 5.300l1-4.200-3.200-2.800 4.200-.4z'), moon = (x, y, r) => G(`M${x} ${y - r}a${r} ${r} 0 1 0 ${r} ${r}a${r * 0.78} ${r * 0.78} 0 0 1-${r}-${r}z`);
const many = (g, list) => list.map(([x, y, a = 0, k = 1]) => put(g, x, y, a, k)).join('');
const ART = {
  관풍시: put(shaft, 20, 12) + I('M7 3.5q13-3 24 1.500M7 20.500q13 3 24-1.500', 1.7),
  산엽시: [-32, -16, 0, 16, 32].map((a, i) => put(I('M4 0H20', 1.6) + G('M34 0q-7-5-14 0 7 5 14 0z'), 2, 12, a, i % 2 ? 0.92 : 1.04)).join(''),
  질우시: put(bowI, 8, 12, 0, 0.95) + many(mini, [[19, 6, 0, 0.9], [31, 6, 0, 0.9], [23, 12], [35, 12, 0, 0.6], [19, 18, 0, 0.9], [31, 18, 0, 0.9]]),
  연비전: I('M2 20L11 5l9 14 9-13', 2.2) + O(11, 5, 2.8) + O(20, 19, 2.8) + put(G('M10 0L-1-6l3 6-3 6z'), 31, 8, 42, 0.9) + O(3, 20, 2),
  추월전: moon(31, 11, 9) + I('M2 21q3-14 17-13M4 23q8-7 17-7M2 13Q7 3 18 2.500', 1.9) + G('M23 8.500l-6-3.500.500 6.500zM25 15.500l-5.500-2.500.500 6zM22 2l-5.500-2 .500 5.500z'),
  삼관성: put(star5, 8, 12, 0, 0.95) + put(star5, 19, 12, 0, 1.1) + put(star5, 31, 12, 0, 1.35) + K('M3 12h33', 1.6) + I('M0 12h3.500M36 12h4', 2.2),
  낙우전: many(mini, [[10, 7, 90], [20, 9, 90], [30, 7, 90]]) + '<ellipse cx="20" cy="19.500" rx="15" ry="3.600" fill="none" stroke="currentColor" stroke-width="1.900"/>' + O(20, 19.5, 1.6),
  원월시: turn(8, G('M20 0l2.500 5h-5z') + I('M20 4.500v3', 1.7)) + C0(20, 12, 3.4, 1.8),
  작풍시: G('M26 0l2.200 6 6-2.800-2.800 6L38 12l-6.600 2.300 2.800 6-6-2.800-2.200 6-2.200-6-6 2.800 2.800-6L14 12l6.600-2.800-2.800-6 6 2.800z') + I('M1 12h11M4 7.500l4 4.500-4 4.500', 2.2) + K('M20 12h9M26 8.500l4 3.500-4 3.500', 2),
  전림진: '<ellipse cx="20" cy="17.500" rx="17" ry="5" fill="none" stroke="currentColor" stroke-width="1.700"/>' + many(mini, [[5, 9, 90, 0.95], [13, 13, 90, 0.95], [20, 6.5, 90, 0.95], [27, 13, 90, 0.95], [35, 9, 90, 0.95]]),
  적심우: C0(20, 12, 10.6, 1.8) + C0(20, 12, 6.2, 1.8) + O(20, 12, 2.6) + many(mini, [[4, 9, 90, 0.9], [36, 9, 90, 0.9], [4, 18, 90, 0.7], [36, 18, 90, 0.7]]),
  회천시: I('M9 3h22M12 8h17M15 13h12M18 18h7M20 22.500h3', 2.5) + I('M31 3q5 2.500-2 5M12 8q-4 2.500 3 5M27 13q3 2.500-2 5', 1.7) + put(mini, 6, 19, -35, 0.85) + put(mini, 35, 17, 215, 0.85),
  연풍보: I('M9 4L2 12l7 8M17 4l-7 8 7 8', 2.5) + put(shaft, 28, 12, 0, 0.62),
  박영시: put(mini, 20, 9, 90, 1.25) + I('M20 19L4 22M20 19l16 3M20 19L6 14M20 19l14-5', 1.7) + O(4, 22, 1.8) + O(36, 22, 1.8) + O(6, 14, 1.8) + O(34, 14, 1.8),
  응안공: I('M2 13Q20-5 38 9q-7 1-8 3-10 11-28 1z', 2.3) + O(21, 10.8, 4) + K('M21 8.400v4.800M18.600 10.800h4.800', 1.2) + I('M4 5Q18-4 33 2', 1.8),
  표월전: C0(20, 12, 7.6, 2.2) + I('M20 .8v6M20 17.200v6M8.500 12h6.500M25 12h6.500', 2.2) + O(20, 12, 1.9) + I('M3 5V1.500h5M37 5V1.500h-5M3 19v3.500h5M37 19v3.500h-5', 1.7),
  은삭시: I('M1 16q4-9 7 0t7 0 7-4', 2.2) + put(G('M12 0L1-5.500 4 0 1 5.500z') + I('M3 0h-5', 2.2), 25, 11, -8) + C0(5, 5, 3, 1.6) + C0(14, 4, 3, 1.6),
  분영궁: `<g opacity=".55">${put(bowI, 8, 12, 0, 0.8)}${put(bowI, 33, 12, 0, 0.8)}</g>` + put(bowI, 20, 12, 0, 1.05) + I('M15 12h12', 2) + G('M31 12l-6-3v6z'),
  관일시: C0(22, 12, 10, 2.4) + I('M22-1v1M22 24v1M34 2l1-1M34 22l1 1M10 2L9 1M10 22l-1 1', 1.8) + '<path d="M0 12h34" stroke="#17110c" stroke-width="8"/>' + G('M40 12L28 5.500 31 12l-3 6.500z') + I('M30 12H3M1 7l5 5-5 5', 3),
  천추우: put(shaft, 20, 12, -90, 0.62) + many(mini, [[5, 7, 90, 0.85], [12, 15, 90, 0.85], [28, 15, 90, 0.85], [35, 7, 90, 0.85], [5, 19, 90, 0.6], [35, 19, 90, 0.6]]),
  성락시: put(star5, 11, 16, 18, 1.35) + I('M17 11L31 1M18.500 15.500L38 3M20 20l16-9', 2.1),
  난비전: [[8, 3], [22, 5], [35, 3.5], [14, 9.5], [29, 10], [7, 15], [21, 14.5], [35, 16], [14, 20.5], [28, 20.5]].map(([x, y]) => put(mini, x, y, 0, 0.78)).join(''),
  만월시: O(20, 5.6, 5.4) + G('M15.500 12h9l3 11.500h-15z') + K('M20 13v8M17.500 18.500l2.500 3 2.500-3', 1.6) + I('M5 23h5M30 23h5M8 5h3M29 5h3', 2),
  천궁만시: [[6, 20, -58], [9, 14, -40], [13.5, 9, -24], [20, 6.5, -8], [27, 7, 8]].map(([x, y, a]) => put(mini, x, y, a, 0.85)).join('') + put(shaft, 25, 17, 0, 0.72) + I('M2 23.500Q1 1 30 1.500', 1.5),
};

// ───────── 스킬 표: 칸 넷 x 전직 단계 여섯 ─────────
// n: k 한 번의 피해(공격력에 곱해요), hits 횟수, r 써도 되는 거리, wide 폭이나 반지름, long 길이(모두 m), count 그림에 보이는 화살이나 갈래의 수, secs 이어지는 초, stun 기절 초, more 표식이 늘리는 피해. 빛깔 c는 아래에서 단계마다 넣어요
const hit = (p, n) => `피해 ${P(n.k * (n.hits || 1) * p)}`, jolt = (p, n) => `${hit(p, n)}, 기절 ${n.stun}초`, brand = (p, n) => `${hit(p, n)}, 받는 피해 +${P(n.more)}`, boost = (p, n) => `공격력 +${P(n.atk * p)}, 공격 속도 +${P(n.haste)}`;
const SK = [
  [ // 1 자주 쓰는 것
    { name: '관풍시', act: 'boPierce', cool: 5, n: { k: 2.6, hits: 1, r: 7, long: 9.5, wide: 1.4 }, say: '바람 화살로 줄지은 적 꿰뚫기', val: hit },
    { name: '산엽시', act: 'boFan', cool: 5.5, n: { k: 2.15, hits: 2, r: 6.6, long: 8.5, wide: 1.2, count: 5, spread: 1 }, say: '화살을 부챗살로 2번 쏘기', val: hit },
    { name: '질우시', act: 'boRapid', cool: 5.5, n: { k: 1.05, hits: 8, r: 7, long: 9, wide: 1.8 }, say: '앞의 적들에게 8번 빠르게 쏘기', val: hit },
    { name: '연비전', act: 'boBounce', cool: 6, n: { k: 2.4, hits: 6, r: 7, wide: 1.7, count: 1 }, say: '적 사이를 튕기며 6번 맞히기', val: hit },
    { name: '추월전', act: 'boSeek', cool: 6.5, n: { k: 2.75, hits: 8, r: 7.5, wide: 1.6, count: 8 }, say: '달빛 화살 8자루가 쫓아가기', val: hit },
    { name: '삼관성', act: 'boTrio', cool: 7, n: { k: 10.5, hits: 3, r: 7.5, long: 12, wide: 2.2 }, say: '별빛 화살을 한 줄로 3번 쏘기', val: hit },
  ],
  [ // 2 넓게 쓰는 것
    { name: '낙우전', act: 'boShower', cool: 7, n: { k: 0.7, hits: 3, r: 7, wide: 2.8, count: 5 }, say: '노린 자리에 화살비 3번 내리기', val: hit },
    { name: '원월시', act: 'boCircle', cool: 8, n: { k: 2.45, hits: 2, r: 6, wide: 6.6, count: 10 }, say: '돌면서 사방으로 2번 쏘기', val: hit },
    { name: '작풍시', act: 'boBomb', cool: 8.5, n: { k: 3.6, hits: 3, r: 7, wide: 2.7, count: 0 }, say: '꽂힌 화살을 3번 터뜨리기', val: hit },
    { name: '전림진', act: 'boWard', cool: 9.5, n: { k: 1.5, hits: 12, r: 7, wide: 3.8, count: 7, secs: 6 }, say: '6초 동안 화살 결계 세우기', val: hit },
    { name: '적심우', act: 'boAim', cool: 9.5, n: { k: 5.2, hits: 5, r: 7.5, wide: 4.6, count: 7 }, say: '과녁 위로 화살비 5번 쏟기', val: hit },
    { name: '회천시', act: 'boTwist', cool: 10, n: { k: 5.2, hits: 8, r: 7.5, wide: 5 }, say: '회오리로 모아 8번 터뜨리기', val: hit },
  ],
  [ // 3 특별한 것
    { name: '연풍보', act: 'boRetreat', cool: 9, n: { k: 1.45, hits: 2, r: 6.5, long: 8.5, wide: 1.3, count: 3 }, say: '뒤로 뛰며 화살 2번 쏘기', val: hit },
    { name: '박영시', act: 'boTrap', cool: 10.5, n: { k: 2.1, hits: 2, r: 7, wide: 3.2, count: 5, stun: 1.3 }, say: '덫 화살로 발을 묶고 터뜨리기', val: jolt },
    { name: '응안공', act: 'boHawk', cool: 16, n: { k: 0.35, r: 7.5, wide: 7.5, secs: 8, atk: 0.35, haste: 0.3, count: 2 }, say: '8초 동안 매의 눈으로 조준하기', val: boost },
    { name: '표월전', act: 'boMark', cool: 11, n: { k: 5.5, hits: 2, r: 7.5, wide: 1.8, count: 7, secs: 5, more: 0.3 }, say: '적에게 표식을 남기고 터뜨리기', val: brand },
    { name: '은삭시', act: 'boRope', cool: 12.5, n: { k: 5, hits: 3, r: 7.5, long: 11, wide: 5.6, count: 12, stun: 1.2 }, say: '밧줄 화살로 끌어모아 꿰뚫기', val: jolt },
    { name: '분영궁', act: 'boClone', cool: 13, n: { k: 2.6, hits: 10, r: 7.5, long: 11, wide: 1.8, count: 2 }, say: '분신과 함께 10번 쏘기', val: hit },
  ],
  [ // 4 필살기
    { name: '관일시', act: 'boTitan', cool: 18, n: { k: 4.8, hits: 2, r: 7.5, long: 14, wide: 4, count: 0 }, say: '거대한 화살로 앞을 꿰뚫기', val: hit },
    { name: '천추우', act: 'boSky', cool: 18.5, n: { k: 0.97, hits: 16, r: 7.5, wide: 5.6, side: 1.8 }, say: '하늘로 쏜 화살을 16번 쏟기', val: hit },
    { name: '성락시', act: 'boMeteor', cool: 19, n: { k: 7, hits: 4, r: 7.5, wide: 4, count: 0 }, say: '별똥별 화살을 4번 내리꽂기', val: hit },
    { name: '난비전', act: 'boGatling', cool: 19.5, n: { k: 1.36, hits: 30, r: 7.5, long: 10.5, wide: 3 }, say: '폭풍처럼 30번 몰아 쏘기', val: hit },
    { name: '만월시', act: 'boMoon', cool: 20, n: { k: 9.5, hits: 6, r: 7.5, wide: 4.8, count: 0 }, say: '달빛 기둥을 6번 내리기', val: hit },
    { name: '천궁만시', act: 'boArmada', cool: 21, n: { k: 22.5, hits: 4, r: 7.5, long: 13, wide: 6, count: 9 }, say: '하늘을 메운 화살을 4번 날리기', val: hit },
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
  // ── 그림 ──
  const arrow = (a, b, color, size = 1, secs = 0.16, arc = 0, stick = 0.2) => F.fx('arrow', a, b, { color, size, secs, arc, stick });
  const dart = (a, b, color, size = 1, secs = 0.16) => F.fx('dart', a, b, { color, size, secs, off: 0 }); // 수가 많을 때 곁에 섞는 가는 화살
  const cord = (a, b, color, width = 1, secs = 0.2) => F.fx('bolt', a, b, { color, width, secs });        // 화살에 매인 빛 끈
  const gale = (g, yaw, long, wide, color, secs = 0.4) => F.fx('gale', up(g, 0.7), yaw, { long, wide, secs, color });
  const wake = (g, yaw, long, size, color, secs = 0.28) => F.fx('crescent', up(g, 0.95), yaw, { long, secs, color, size }); // 화살이 가르고 간 바람
  const target = (g, r, color, secs, spin = 0.6) => F.fx('seal', up(g, 0.05), { kind: 'aim', r, secs, color, spin });
  const ringAt = (g, color, size, secs = 0.35) => F.fx('ring', up(g, 0.06), { color, size, secs, flat: true });
  const spark = (g, n, color, power = 1) => F.fx('spark', g, { n, color, power });
  const leaves = (g, n, r, color, secs = 0.9) => F.fx('petals', g, { n: half(n), r, secs, color });
  const flash = (color, k, secs = 0.1) => { F.fx('vignette', color, k); F.later(secs, () => F.fx('vignette', color, 0), true); }; // 화면 가장자리가 번쩍여요. 꺼지는 것은 꼭 불러요
  // ── 자리 ──
  const spot = (x, z, h = 0) => at(x, F.ground(x, z) + h, z);                                                  // 그 자리의 땅에서 h만큼 위
  const off = (a, r, h = 0, c = F.me) => spot(c.x + Math.sin(a) * r, c.z + Math.cos(a) * r, h);               // c에서 a 쪽으로 r미터
  const along = (c, yaw, u, s = 0, h = 0) => at(c.x + Math.sin(yaw) * u + Math.cos(yaw) * s, c.y + h, c.z + Math.cos(yaw) * u - Math.sin(yaw) * s); // c에서 앞으로 u, 옆으로 s, 위로 h
  const nock = (s = 0, h = 1.25, d = 0.65) => along(F.me, F.me.yaw, d, s, h);                                 // 활줌통 앞. 화살이 떠나는 자리
  const mid = (o, k = 0.6) => at(o.x, o.y + o.fig.height * k, o.z), foot = (o) => at(o.x, o.y, o.z);
  // ── 고르기 ──
  const face = (f, r) => { const m = F.me, o = F.keep(f, r); if (o) m.yaw = F.toward(m, o); return o; };
  const pack = (r, max, f) => F.around(r, max, live(f) && F.gapOf(f, F.me) < r + 1 ? f : null).filter(live); // 곁의 적을 가까운 차례로
  // 화살비를 내릴 자리. r 안의 적 가운데 둘레 R미터에 적이 가장 많이 모인 곳이에요. 아무도 없으면 앞쪽 땅
  function nest(f, r, R) {
    const list = pack(r + 1, 12, f); let best = null, top = 0;
    for (const o of list) { let c = o === f ? 0.5 : 0; for (const e of F.foes) if (live(e) && F.gapOf(e, o) < R) c++; if (c > top) { top = c; best = o; } }
    return best ? spot(best.x, best.z) : off(F.me.yaw, 4.5);
  }
  // (x, z)에서 yaw 쪽으로 long미터, 폭 wide인 줄에 걸친 적을 가까운 차례로. seen에 든 적은 빼요
  function row(x, z, yaw, long, wide, seen) {
    const sx = Math.sin(yaw), cz = Math.cos(yaw), list = [];
    for (const e of F.foes) { if (!live(e) || (seen && seen.has(e))) continue; const dx = e.x - x, dz = e.z - z, u = dx * sx + dz * cz; if (u > -0.3 && u < long + 0.4 && Math.abs(dx * cz - dz * sx) < wide * 0.5 + 0.35) list.push({ e, u }); }
    return list.sort((a, b) => a.u - b.u).map((q) => q.e);
  }
  // ── 맞히기 ──
  // 여럿을 맞혀요. 첫째만 크게 그리고 넷째부터는 조용해요. tally를 나눠 쓰면 여러 번에 걸친 것도 한 번으로 세요. o: big, clip, stun, open과 openK 표식, cold 느려지는 초, push 미는 거리(a 쪽으로)
  function smite(list, k, color, o = NONE) {
    const T = o.tally || { n: 0 }; let c = 0;
    for (const e of list) {
      if (!live(e)) continue; const i = T.n++, first = i === 0; c++; if (i < 4) F.fx('impact', mid(e), { color, size: first ? 1.9 : 1.3 });
      F.strike(e, F.roll(k), { main: first, big: first && !!o.big, quiet: i > 2, clip: o.clip, stun: o.stun || 0, open: o.open || 0, openK: o.openK || 0, color }); if (!live(e)) continue;
      if (o.cold) e.cold = Math.max(e.cold || 0, o.cold);
      if (o.push && !e.boss) { const w = o.push * (e.big ? 0.4 : 1); F.shove(e, Math.sin(o.a) * w, Math.cos(o.a) * w); }
    }
    return c;
  }
  const near = (c, r) => F.foes.filter((e) => live(e) && F.gapOf(e, c) < r).sort((a, b) => F.gapOf(a, c) - F.gapOf(b, c));
  // c 둘레 r미터의 적을 한꺼번에. out이 있으면 바깥으로 밀어내요
  function blast(c, r, k, color, o = NONE) {
    const list = near(c, r); smite(list, k, color, o);
    if (o.out) for (const e of list) if (live(e) && !e.boss) { const w = (o.out * (e.big ? 0.4 : 1)) / Math.max(0.4, F.gapOf(e, c)); F.shove(e, (e.x - c.x) * w, (e.z - c.z) * w); }
    return list.length;
  }
  function gather(c, r, w) { for (const e of near(c, r)) if (!e.boss) { const q = w * (e.big ? 0.5 : 1); F.shove(e, (c.x - e.x) * q, (c.z - e.z) * q); } } // c로 끌어당겨요. w는 남은 거리의 몫
  // 화살이 나는 동안 줄에 걸친 적을 닿는 차례로 찾아 줘요. seen을 나눠 쓰면 여러 갈래라도 한 적은 한 번만 맞아요
  function pierce(c, yaw, long, wide, secs, seen, fn) {
    const step = (u) => { const list = row(c.x, c.z, yaw, u, wide, seen); if (!list.length) return; for (const e of list) seen.add(e); fn(list); };
    F.run(secs, (t) => { if (F.ok()) step(long * Math.min(1, t / secs)); }, () => { if (F.ok()) step(long); });
  }
  // 꿰뚫는 화살 한 대. 그림과 맞히기를 같이 해요. o: at 떠나는 자리, size, secs, seen, tally, tone 화살만 다른 빛깔, bare 그림 없이, 나머지는 smite로
  function loose(yaw, long, wide, k, color, o = NONE) {
    const c = o.at || foot(F.me), secs = o.secs || 0.17; if (!o.bare) arrow(along(c, yaw, 0.6, 0, 1.25), along(c, yaw, long, 0, 0.75), o.tone || color, o.size || 1, secs, 0, 0.12);
    pierce(c, yaw, long, wide, secs, o.seen || new Set(), (list) => smite(list, k, color, { big: o.big, push: o.push, a: yaw, clip: o.clip, tally: o.tally }));
  }
  // 비스듬히 떨어지는 화살. h는 떠난 높이
  const fall = (g, color, size = 1, secs = 0.16, stick = 0.5, h = 7) => arrow(at(g.x + rnd(0.6, 1.4) * h * 0.17, g.y + h, g.z - rnd(0.5, 1.2) * h * 0.15), up(g, 0.08), color, size, secs, 0, stick);
  function drizzle(g, R, n, color, secs = 0.17) { for (let i = 0; i < half(n); i++) { const a = rnd(TAU), q = off(a, R * Math.sqrt(rnd(1)), 0, g); dart(at(q.x + 1, q.y + 6.5, q.z - 0.8), up(q, 0.05), color, rnd(0.9, 1.3), secs); } } // 사이사이 섞이는 가는 비
  // 화살이 터져요. hard는 세기
  function pop(g, r, color, pal, hard = 1) {
    F.fx('splash', g, { color, size: r * 1.3, secs: 0.45 }); ringAt(g, color, r * 2.1, 0.4); spark(up(g, 0.4), half(8 + hard * 5), pal, 1 + hard * 0.3);
    if (hard > 1) { F.fx('burst', g, { color: pal, size: r, secs: 0.6 }); ringAt(g, pal, r * 1.2, 0.28); F.fx('dust', g, { n: 9, size: 1.3 }); }
    F.shake(Math.min(0.055, 0.018 * hard)); F.snd('boom', { gain: Math.min(1, 0.36 * hard + 0.14), rate: 1.35 - hard * 0.12 });
  }
  const pull = (wind, hold = 0.08, rate = 1.4) => { F.me.fig.play('shoot', { wind, hold }); if (wind > 0.12) F.snd('draw', { gain: 0.35, rate }); }; // 시위를 당겨요
  const twang = (gain = 0.55, rate = 1.1) => F.snd('throw', { gain, rate });                                                              // 시위를 놓는 소리
  return { ink, pale, when, arrow, dart, cord, gale, wake, target, ringAt, spark, leaves, flash, spot, off, along, nock, mid, foot, face, pack, nest, row, smite, near, blast, gather, pierce, loose, fall, drizzle, pop, pull, twang };
}

// ───────── 기본 공격: 바람 화살로 줄지은 적을 모두 꿰뚫어요. 네 번째마다 시위를 더 당겨 크게 쏘고, 붙은 적에게는 화살이 짧게 터져요 ─────────
let beats = 0;
function basic(F, f, T) {
  const { ink, pale, gale, wake, ringAt, spark, along, foot, mid, arrow, near, pierce, pull, twang } = tools(F), C = ink(), H = pale(), j = clamp(F.job, 0, 5), q = F.roll(T.dmg), full = ++beats % 4 === 0, wind = full ? 0.2 : 0.14;
  f.due += q.dmg; pull(wind, 0.06, full ? 1.2 : 1.5);
  F.later(wind, () => {
    const o = F.ok() && F.keep(f, T.from + 1.6), paid = () => { f.due = Math.max(0, f.due - q.dmg); }; if (!live(o)) { paid(); return; }
    const me = F.me, W = F.wide, gap = F.gapOf(o, me) * W, yaw = F.toward(me, o), c = foot(me), seen = new Set([o]), part = (k) => ({ dmg: q.dmg * k, crit: false }); let m = 0; // gap은 곧은 거리
    const also = (list) => { for (const e of list) { F.strike(e, part(HIT.more), { quiet: m > 1, color: C }); if (m++ < 3) F.fx('impact', mid(e), { color: C, size: 1.2 }); } }; // 함께 꿰뚫린 적
    twang(full ? 0.6 : 0.45, rnd(1.1, 1.25) - (full ? 0.2 : 0)); ringAt(along(c, yaw, 0.6), H, 0.9 + j * 0.18, 0.2);
    if (gap < HIT.near) { // 붙은 적: 화살이 코앞에서 바람으로 터져요
      const R = 1.5 + j * 0.16, g = foot(o); arrow(along(c, yaw, 0.4, 0, 1.25), mid(o), C, HIT.size[j], 0.06, 0, 0.05);
      F.later(0.05, () => {
        paid(); if (!F.ok()) return; F.fx('splash', g, { color: C, size: 1.5 + j * 0.2, secs: 0.34 }); gale(c, yaw, 2.2 + j * 0.2, 2 + j * 0.2, H, 0.28); spark(mid(o), 6 + j, H, 0.9);
        F.strike(o, q, { main: true, big: full, color: C }); for (const e of near(g, R)) if (!seen.has(e)) { seen.add(e); also([e]); } if (live(o) && !o.boss) F.shove(o, Math.sin(yaw) * 0.5, Math.cos(yaw) * 0.5);
      });
      return;
    }
    const long = Math.max(HIT.long[j] * W, gap + 0.8), wide = HIT.wide[j] * W * (full ? 1.4 : 1), N = HIT.prong[j], fly = 0.16, size = HIT.size[j] * (full ? 1.45 : 1);
    for (let i = 0; i < N; i++) {
      const s = i - (N - 1) / 2, a = yaw + (N > 1 ? (s / (N - 1)) * HIT.spread[j] : 0), core = s === 0, L = core ? long : long * 0.88;
      if (core || !view.low || full) arrow(along(c, a, 0.6, 0, 1.25), along(c, a, L, 0, 0.75), core ? C : H, core ? size : size * 0.78, fly, 0, 0.1);
      pierce(c, a, L, wide, fly, seen, also);
    }
    if (full) { wake(along(c, yaw, 0.8), yaw, long * 0.7, 1.2 + j * 0.22, H, 0.26); if (j > 1) gale(c, yaw, 3 + j * 0.5, 1.4 + j * 0.3, C, 0.34); if (j > 3) F.shake(0.008); }
    F.later(fly * Math.min(1, gap / long), () => { paid(); if (!F.ok() || !live(o)) return; F.fx('impact', mid(o), { color: C, size: 1.4 + j * 0.12 }); F.strike(o, q, { main: true, big: full, color: C }); });
    F.shove(me, -Math.sin(yaw) * 0.04, -Math.cos(yaw) * 0.04);
  });
}

// ───────── 기술 함수: (노린 적, 숫자, 세기) => 동작이 걸리는 초 ─────────
const acts = (F) => {
  const { ink, pale, when, arrow, dart, cord, gale, wake, target, ringAt, spark, leaves, flash, spot, off, along, nock, mid, foot, face, pack, nest, row, smite, near, blast, gather, pierce, loose, fall, drizzle, pop, pull, twang } = tools(F);
  const halt = {}, stopOf = (key) => { const q = halt[key]; halt[key] = null; if (q) q(); }; // 이어지는 기술을 다시 쓰면 앞의 것은 거둬요

  // 관풍시: 시위를 끝까지 당겼다가 바람을 두른 화살 한 대로 줄을 꿰뚫어요. twin이면 양옆으로 두 대가 나란히 날아요
  function boPierce(f, n, p) {
    const C = ink(n), H = pale(), lead = 0.26; face(f, n.r + 1.5); pull(lead, 0.14, 1.05); F.fx('glint', nock(0, 1.25, 0.8), { secs: lead + 0.05, size: 0.7, color: H });
    when(lead, (me) => {
      const yaw = me.yaw, c = foot(me), seen = new Set(), tally = { n: 0 }; loose(yaw, n.long, n.wide, n.k * p, C, { size: 2, seen, tally, big: true, push: 0.9 });
      if (n.twin) for (const s of [-1, 1]) loose(yaw, n.long * 0.94, n.wide, n.k * p, C, { at: along(c, yaw, 0, s * n.wide * 0.62), size: 1.3, tone: H, seen, tally, push: 0.9 });
      wake(along(c, yaw, 0.7), yaw, n.long * 0.8, 2, H, 0.34); gale(along(c, yaw, 0.5), yaw, n.long * 0.6, n.wide * 1.7, C, 0.4); ringAt(along(c, yaw, 0.6), C, 2.2, 0.26); F.fx('dust', c, { n: 7, size: 0.9 });
      twang(0.8, 0.85); F.snd('swingBig', { gain: 0.45, rate: 1.4 }); F.shake(0.018); F.shove(me, -Math.sin(yaw) * 0.25, -Math.cos(yaw) * 0.25);
    });
    return lead + 0.22;
  }

  // 산엽시: 화살 여러 대를 한꺼번에 메겨 부챗살로 흩뿌려요. 두 번째는 첫 번째의 사이사이를 메워요
  function boFan(f, n, p) {
    const C = ink(n), H = pale(), gap = 0.26, N = n.count || 5, step = n.spread / Math.max(1, N - 1);
    for (let i = 0; i < n.hits; i++) {
      when(i * gap, () => { face(f, n.r + 1.5); pull(0.15, 0.06, 1.3 + i * 0.1); });
      when(0.15 + i * gap, (me) => {
        const end = i === n.hits - 1, yaw = me.yaw, c = foot(me), seen = new Set(), tally = { n: 0 };
        for (let j = 0; j < N; j++) loose(yaw + (j - (N - 1) / 2) * step + (i % 2 ? step * 0.5 : 0), n.long * (1 - Math.abs(j - (N - 1) / 2) * 0.03), n.wide, n.k * p, C, { size: 1.1, tone: (i + j) % 2 ? H : C, seen, tally, big: end, push: end ? 0.6 : 0.15, bare: view.low && j % 2 === 1, clip: F.flip(i) });
        gale(c, yaw, n.long * 0.55, n.long * 0.55 * n.spread, i % 2 ? H : C, 0.36); if (end) leaves(along(c, yaw, 2.2, 0, 0.8), 14, 2.2, C, 0.8); twang(0.65, 1 + i * 0.12); F.shake(end ? 0.016 : 0.008);
      });
    }
    return 0.2 + n.hits * gap;
  }

  // 질우시: 손이 안 보이게 이어 쏘아요. 화살이 높낮이와 옆자리를 바꿔 가며 한 줄기 빗발이 돼요. twin이면 두 대씩 나가요
  function boRapid(f, n, p) {
    const C = ink(n), H = pale(), gap = 0.075, lead = 0.1; face(f, n.r + 1.5); pull(lead, 0.04, 1.7);
    for (let i = 0; i < n.hits; i++) when(lead + i * gap, (me) => {
      const end = i === n.hits - 1; if (!end && !F.crowd(n.long + 1)) return; if (i % 2 === 1) me.fig.play('shoot', { wind: 0.05, hold: 0.02 });
      const yaw = me.yaw, c = foot(me), s = (i % 2 ? 1 : -1) * n.wide * rnd(0.08, 0.3), h = 1.05 + (i % 3) * 0.2, L = n.long * (end ? 1.1 : rnd(0.86, 1));
      arrow(along(c, yaw, 0.6, s * 0.5, h), along(c, yaw, L, s, 0.75), i % 3 === 2 ? H : C, end ? 1.8 : 1, 0.12, 0, 0.08); if (n.twin && !view.low) dart(along(c, yaw, 0.5, -s, h + 0.2), along(c, yaw, L, -s * 1.9, 0.8), H, 1.4, 0.13);
      smite(row(c.x, c.z, yaw, n.long, n.wide), n.k * p, C, { big: end, push: end ? 0.8 : 0.04, a: yaw, clip: F.flip(i) }); twang(0.32, 1.25 + (i / n.hits) * 0.45);
      if (i % 3 === 0) ringAt(along(c, yaw, 0.6), H, 1.2, 0.16); if (end) { wake(along(c, yaw, 0.7), yaw, n.long * 0.7, 1.7, C, 0.28); F.shake(0.016); }
    });
    return lead + n.hits * gap + 0.12;
  }

  // 연비전: 제비처럼 날래게 적에서 적으로 튕겨요. 옮겨 갈 적이 없으면 높이 솟았다가 같은 적에게 되돌아와요. count가 늘면 곁제비가 같이 날아요
  function boBounce(f, n, p) {
    const C = ink(n), H = pale(), hop = 0.13, birds = n.count || 1, lead = 0.16; face(f, n.r + 1.5); pull(lead, 0.14, 1.35);
    const leap = (b, i, from, last, seen) => {
      if (i >= n.hits) return; const list = F.foes.filter((e) => live(e) && e !== last && F.gapOf(e, from) < (i ? 5.4 : n.r + 1)).sort((x, y) => F.gapOf(x, from) - F.gapOf(y, from));
      const o = !i && !b && live(f) ? f : list.find((e) => !seen.has(e)) || list[0] || (live(last) ? last : null); if (!o) return;
      const back = o === last, secs = back ? hop * 1.5 : hop, lone = b > 0, K1 = lone ? H : C; seen.add(o); arrow(from, mid(o), K1, lone ? 0.95 : 1.45, secs, back ? 2.4 : 0.55, 0.05);
      if (!lone) dart(from, mid(o, 0.75), H, 1, secs);
      when(secs, () => {
        const g = mid(o), end = i === n.hits - 1; ringAt(foot(o), K1, lone ? 1.4 : 2.2, 0.26); if (i < 5 || end) F.fx('impact', g, { color: K1, size: lone ? 1.3 : 1.9 }); if (!lone) { spark(g, 6, H, 1); twang(0.42, 1.1 + i * 0.09); if (end) { pop(foot(o), n.wide, C, H, 1); F.shake(0.018); } }
        if (live(o)) F.strike(o, F.roll(n.k * p * (lone ? 0.4 : 1)), { main: !lone, big: end && !lone, quiet: lone, clip: F.flip(i), color: K1 });
        if (!lone) for (const e of near(foot(o), n.wide)) if (e !== o) F.strike(e, F.roll(n.k * p * 0.4), { quiet: true, color: C }); // 튕긴 자리의 곁바람
        leap(b, i + 1, g, o, seen);
      });
    };
    when(lead, () => { twang(0.65, 1); for (let b = 0; b < birds; b++) when(b * 0.05, () => leap(b, 0, nock(), null, new Set())); });
    return lead + Math.min(0.5, n.hits * hop * 0.6);
  }

  // 추월전: 달무리처럼 둘레로 퍼졌던 화살들이 저마다 적을 골라 휘어 들어가요. hits를 넘는 화살은 덤이라 약해요
  function boSeek(f, n, p) {
    const C = ink(n), H = pale(), lead = 0.2, N = Math.max(n.hits, n.count || 0), out1 = 0.17, dive = 0.16; face(f, n.r + 1); pull(lead, 0.3, 1.1); ringAt(F.me, C, 3, 0.4);
    when(lead, (me) => {
      const yaw = me.yaw, c = foot(me); twang(0.8, 0.9); F.fx('crescent', up(c, 1.6), yaw, { long: 0.8, secs: 0.4, color: H, size: 3 }); F.snd('whirl', { gain: 0.35, rate: 1.7 });
      for (let i = 0; i < N; i++) when(i * 0.045, () => {
        const s = i % 2 ? 1 : -1, u = Math.floor(i / 2) / Math.max(1, Math.floor(N / 2)), a = yaw + s * (1.9 - u * 1.2), g = at(me.x + Math.sin(a) * 2.2, c.y + 1.6 + u * 1.7, me.z + Math.cos(a) * 2.2), tone = i % 3 === 2 ? H : C, weak = i >= n.hits;
        if (!view.low || i % 2 === 0) arrow(nock(), g, tone, weak ? 0.9 : 1.2, out1, 0.3, 0);
        when(out1, () => {
          const list = pack(n.r + 1.5, 8, f), o = list.length ? list[i % list.length] : null; if (!o) return; arrow(g, mid(o), tone, weak ? 1 : 1.5, dive, 0.5, 0.12);
          when(dive, () => {
            const q = foot(o); if (i < 8) { F.fx('impact', mid(o), { color: tone, size: 1.8 }); ringAt(q, tone, 2.2, 0.26); } if (i % 2 === 0) F.snd('hit', { gain: 0.35, rate: 1.3 });
            if (live(o)) F.strike(o, F.roll(n.k * p * (weak ? 0.5 : 1)), { main: i % 2 === 0, big: i === n.hits - 1, quiet: i % 2 === 1, clip: F.flip(i), color: C });
            for (const e of near(q, n.wide)) if (e !== o) F.strike(e, F.roll(n.k * p * 0.35), { quiet: true, color: C });
          });
        });
      });
    });
    return lead + N * 0.045 + 0.2;
  }

  // 삼관성: 별 셋을 한 줄로 꿰는 화살. 쏠 때마다 화살과 별이 커져요. side면 곁화살이 나란히 날아요
  function boTrio(f, n, p) {
    const C = ink(n), H = pale(), gap = 0.32, lead = 0.24;
    for (let i = 0; i < n.hits; i++) {
      when(i * gap, () => { face(f, n.r + 1.5); pull(lead, 0.05, 1.2 - i * 0.12); F.fx('glint', nock(0, 1.3, 0.9), { secs: lead + 0.08, size: 0.8 + i * 0.35, color: H }); });
      when(lead + i * gap, (me) => {
        const end = i === n.hits - 1, yaw = me.yaw, c = foot(me), size = 2 + i * 0.9, W = n.wide * (0.8 + i * 0.2), tip = along(c, yaw, n.long, 0, 0.9); loose(yaw, n.long, W, n.k * p, C, { size, secs: 0.18, big: true, push: 0.5 + i * 0.4, tone: i === 1 ? H : C, clip: F.flip(i) });
        for (let j = 0; j < 3; j++) when(j * 0.05, () => { const g = along(c, yaw, n.long * (0.28 + j * 0.3), 0, 1); F.fx('glint', g, { secs: 0.4, size: 1 + i * 0.4, color: j % 2 ? H : C }); F.fx('ring', g, { color: j % 2 ? C : H, size: W * (0.9 + j * 0.15), secs: 0.32 }); spark(g, 5, H, 0.9); }); // 화살이 꿰고 지나간 별 셋
        cord(along(c, yaw, 0.8, 0, 1.2), tip, H, 1.1 + i * 0.4, 0.3); if (n.side) for (const s of [-1, 1]) dart(along(c, yaw, 0.4, s * W * 0.4, 1.3), along(c, yaw, n.long * 0.9, s * W * 0.5, 0.8), H, 2, 0.18);
        wake(along(c, yaw, 0.8), yaw, n.long * 0.75, 1.8 + i * 0.6, C, 0.34); twang(0.75, 1 - i * 0.1); F.snd('swingBig', { gain: 0.4 + i * 0.15, rate: 1.3 - i * 0.15 }); F.shake(0.014 + i * 0.012); F.shove(me, -Math.sin(yaw) * 0.12, -Math.cos(yaw) * 0.12);
        if (end) { gale(c, yaw, n.long * 0.7, W * 1.7, H, 0.45); flash(C, 0.35, 0.12); F.slow(0.45, 0.1); when(0.18, () => pop(off(yaw, n.long, 0, c), 2, C, H, 1.4)); }
      });
    }
    return lead + n.hits * gap;
  }

  // 낙우전: 하늘로 한 대 쏘아 올리면 노린 자리에 화살비가 세 차례 내려요
  function boShower(f, n, p) {
    const C = ink(n), H = pale(), lead = 0.18, gap = 0.2; face(f, n.r + 1); const g = nest(f, n.r, n.wide); pull(lead, 0.16, 1.3); target(g, n.wide, C, lead + 0.3 + n.hits * gap);
    when(lead, () => { const a = nock(0, 1.6, 0.4); arrow(a, at(a.x + (g.x - a.x) * 0.3, a.y + 7.5, a.z + (g.z - a.z) * 0.3), C, 1.4, 0.2, 0, 0); twang(0.6, 1.2); });
    for (let i = 0; i < n.hits; i++) when(lead + 0.24 + i * gap, () => {
      const end = i === n.hits - 1, N = half(n.count + (end ? 2 : 0)), a0 = i * 1.1; for (let j = 0; j < N; j++) fall(off(a0 + (j * TAU) / N, n.wide * (j % 2 ? 0.75 : 0.38), 0, g), j % 3 === 2 ? H : C, 1.15, 0.15, 0.4); drizzle(g, n.wide, 3, H, 0.16);
      when(0.15, () => { ringAt(g, C, n.wide * 2, 0.3); F.fx('dust', g, { n: 6, size: 1 }); spark(up(g, 0.3), 7, H, 0.9); F.snd('hit', { gain: 0.45, rate: 0.95 + i * 0.1 }); F.shake(end ? 0.016 : 0.008); blast(g, n.wide, n.k * p, C, { big: end, clip: F.flip(i), out: end ? 0.5 : 0 }); });
    });
    return lead + 0.3;
  }

  // 원월시: 한 바퀴 돌며 화살을 둥글게 흩뿌려요. 두 번째 바퀴는 반 칸씩 비껴 나가요
  function boCircle(f, n, p) {
    const C = ink(n), H = pale(), gap = 0.32, lead = 0.18, N = n.count || 10, fly = 0.2;
    for (let i = 0; i < n.hits; i++) {
      when(i * gap, (me) => { me.fig.play('spin', { wind: lead, hold: 0.06 }); F.snd('whirl', { gain: 0.45, rate: 1.4 + i * 0.15 }); });
      when(lead + i * gap, (me) => {
        const c = foot(me), a0 = me.yaw + (i * Math.PI) / N, m = half(N), seen = new Set(), tally = { n: 0 }, end = i === n.hits - 1;
        for (let j = 0; j < m; j++) { const a = a0 + (j * TAU) / m; arrow(along(c, a, 0.5, 0, 1.2), along(c, a, n.wide, 0, 0.6), (i + j) % 2 ? H : C, 1.25, fly, 0, 0.2); }
        F.fx('vortex', up(c, 0.05), { r: 1.8, secs: 0.4, color: C, turns: 1.4 }); ringAt(c, C, n.wide * 2, 0.42); if (end) { ringAt(c, H, n.wide * 1.3, 0.34); F.fx('burst', c, { color: H, size: 2.6, secs: 0.5 }); } twang(0.75, 0.95 + i * 0.12); F.shake(0.016 + i * 0.008);
        const step = (u) => { const list = near(c, u).filter((e) => !seen.has(e)); for (const e of list) seen.add(e); smite(list, n.k * p, C, { big: end, tally, clip: F.flip(i) }); for (const e of list) if (live(e) && !e.boss) { const w = (e.big ? 0.2 : 0.55) / Math.max(0.4, F.gapOf(e, c)); F.shove(e, (e.x - c.x) * w, (e.z - c.z) * w); } };
        F.run(fly, (t) => { if (F.ok()) step((n.wide * t) / fly); }, () => { if (F.ok()) step(n.wide + 0.3); });
      });
    }
    return lead + n.hits * gap;
  }

  // 작풍시: 적의 발밑에 박힌 화살이 부풀다가 터져요. count가 있으면 터진 자리에서 작은 화살이 사방으로 튀어요
  function boBomb(f, n, p) {
    const C = ink(n), H = pale(), gap = 0.24, fuse = 0.3, used = new Set();
    for (let i = 0; i < n.hits; i++) {
      when(i * gap, () => { if (!i) face(f, n.r + 1); pull(0.13, 0.05, 1.3 + i * 0.1); });
      when(0.13 + i * gap, (me) => {
        const list = pack(n.r + 1, 10, f), o = !i && list.includes(f) ? f : list.find((e) => !used.has(e) && ![...used].some((u) => F.gapOf(u, e) < 1.4)) || list[i % Math.max(1, list.length)], g = o ? spot(o.x, o.z) : off(me.yaw, 4.5); if (o) { used.add(o); me.yaw = F.toward(me, o); }
        arrow(nock(), up(g, 0.3), C, 1.6, 0.15, 0.7, fuse); twang(0.55, 1 + i * 0.1);
        when(0.15, () => { F.fx('glint', up(g, 0.8), { secs: fuse, size: 1.1, color: H }); ringAt(g, H, n.wide * 1.2, fuse); F.snd('cue', { gain: 0.25, rate: 1.5 + i * 0.2 }); });
        when(0.15 + fuse, () => {
          const end = i === n.hits - 1, a0 = rnd(TAU); pop(g, n.wide, C, H, end ? 1.8 : 1.3); F.fx('smoke', up(g, 0.6), { n: 6, color: H }); for (let j = 0; j < 3; j++) gale(g, a0 + (j * TAU) / 3, n.wide * 1.1, 1.6, j ? H : C, 0.32);
          if (n.count) for (let j = 0, m = half(n.count); j < m; j++) { const a = a0 + (j * TAU) / m; dart(up(g, 0.6), off(a, n.wide * 1.25, 0.2, g), j % 2 ? H : C, 1.6, 0.2); }
          blast(g, n.wide, n.k * p, C, { big: true, clip: F.flip(i), out: 0.7 });
        });
      });
    }
    return 0.2 + n.hits * gap;
  }

  // 전림진: 둥글게 꽂힌 화살들이 몇 초 동안 서로에게 바람 화살을 쏘아 보내요. 안에 든 적은 발이 느려져요
  let wardId = 0;
  function boWard(f, n, p) {
    const C = ink(n), H = pale(), id = ++wardId, N = n.count, tick = n.secs / n.hits, lead = 0.5, R = n.wide * 0.92, skip = view.low ? 2 : 1; face(f, n.r + 1); const g = nest(f, n.r, n.wide), a0 = rnd(TAU), post = Array.from({ length: N }, (_, j) => off(a0 + (j * TAU) / N, R, 0, g)), far = Math.max(1, Math.floor(N / 2));
    pull(0.16, 0.2, 1.1); when(0.16, () => { twang(0.8, 0.8); arrow(nock(0, 1.6, 0.4), at(F.me.x, F.me.y + 8, F.me.z), H, 1.3, 0.18, 0, 0); });
    post.forEach((q, j) => { if (j % skip === 0) when(0.24 + j * 0.03, () => fall(q, j % 2 ? H : C, 1.7, 0.16, 1.5)); if (j % skip === 0) for (let t = 1.5; t < n.secs - 0.2; t += 1.4) when(0.4 + t, () => { if (id === wardId) arrow(up(q, 0.5), up(q, 0.08), j % 2 ? H : C, 1.7, 0.05, 0, Math.min(1.5, n.secs - t)); }); }); // 꽂힌 화살은 틈틈이 새로 세워요
    when(0.42, () => { ringAt(g, C, R * 2.3, 0.5); target(g, R, C, n.secs, 0.3); F.fx('dust', g, { n: 8, size: 1.2 }); F.snd('quake', { gain: 0.3, rate: 1.4 }); F.shake(0.014); });
    for (let i = 0; i < n.hits; i++) when(lead + i * tick, () => {
      if (id !== wardId) return; const M = half(4); for (let j = 0; j < M; j++) { const a = post[(i * 2 + j) % N], b = post[(i * 2 + j + far) % N]; arrow(up(a, 1), up(b, 0.7), (i + j) % 2 ? H : C, 1.05, 0.14, 0, 0.05); }
      if (i % 2 === 0) { twang(0.28, 1.4 + (i % 4) * 0.08); if (i % 4 === 0) { ringAt(g, H, R * 2, 0.4); leaves(g, 10, R * 0.8, C, 0.9); } } blast(g, n.wide + 0.2, n.k * p, C, { cold: tick + 0.4, clip: F.flip(i) });
    });
    return 0.42;
  }

  // 적심우: 커다란 과녁을 띄우고 바깥 고리부터 가운데로 좁혀 오는 화살비를 쏟아요. 마지막은 큰 화살이 한복판에 꽂혀요
  function boAim(f, n, p) {
    const C = ink(n), H = pale(), lead = 0.46, gap = 0.2, R = n.wide; face(f, n.r + 1); const g = nest(f, n.r, R); pull(0.3, 0.2, 0.95); target(g, R, C, lead + n.hits * gap + 0.5, 0.9); ringAt(g, H, R * 2.2, 0.5); F.snd('cue', { gain: 0.35, rate: 1.1 });
    when(0.3, () => { twang(0.9, 0.85); const a = nock(0, 1.7, 0.4); for (const s of [-0.5, 0, 0.5]) arrow(a, at(a.x + s * 2, a.y + 8.5, a.z), s ? H : C, 1.4, 0.2, 0, 0); });
    for (let i = 0; i < n.hits; i++) when(lead + i * gap, () => {
      const end = i === n.hits - 1, r = R * (0.92 - (0.75 * i) / Math.max(1, n.hits - 1)), N = half(n.count), a0 = i * 0.45;
      if (end) { arrow(at(g.x + 2, g.y + 11, g.z - 1.6), up(g, 0.1), C, 4, 0.16, 0, 0.7); for (let j = 0; j < half(6); j++) fall(off((j * TAU) / half(6), R * 0.5, 0, g), H, 1.4, 0.16, 0.5); } else for (let j = 0; j < N; j++) fall(off(a0 + (j * TAU) / N, r, 0, g), (i + j) % 2 ? H : C, 1.45, 0.15, 0.45); drizzle(g, R, 4, H);
      when(0.16, () => { ringAt(g, i % 2 ? H : C, r * 2.2, 0.32); if (end) { pop(g, R * 0.7, C, H, 2.2); flash(C, 0.4, 0.14); F.slow(0.4, 0.12); } else { F.snd('hitBig', { gain: 0.4, rate: 1 + i * 0.08 }); F.shake(0.014); spark(up(off(a0, r, 0, g), 0.3), 7, H, 1); } blast(g, R + 0.2, n.k * p, C, { big: end, clip: F.flip(i), out: end ? 0.9 : 0 }); });
    });
    return lead + 0.25;
  }

  // 회천시: 빙글빙글 도는 화살이 땅에 꽂히면 회오리가 서서 둘레의 적을 말아 올렸다가 한꺼번에 터져요. twin이면 작은 회오리 둘이 걸어 들어와요
  function boTwist(f, n, p) {
    const C = ink(n), H = pale(), lead = 0.24, gap = 0.14, land = lead + 0.2, R = n.wide, secs = n.hits * gap + 0.1; face(f, n.r + 1); const g = nest(f, n.r, R); pull(lead, 0.25, 0.9);
    when(lead, (me) => { const c = foot(me), yaw = F.toward(me, g); arrow(nock(), up(g, 0.4), C, 2.4, 0.2, 0.8, secs); for (const s of [-1, 1]) arrow(nock(s * 0.3), up(g, 0.5), H, 1.1, 0.2, 1.6, 0); wake(along(c, yaw, 0.8), yaw, Math.max(1, F.gapOf(me, g) - 1.5), 1.8, H, 0.3); twang(0.85, 0.8); });
    when(land, () => { F.fx('twister', g, { r: R * 0.36, h: 5.2, secs, color: C }); if (n.twin) for (const s of [-1, 1]) F.fx('twister', off(s * 1.6, R * 0.95, 0, g), { r: R * 0.2, h: 3.2, secs, color: H, to: g }); F.fx('vortex', up(g, 0.05), { r: R, secs: secs + 0.1, color: C, turns: 3 }); ringAt(g, C, R * 2.1, 0.5); F.snd('whirl', { gain: 0.9, rate: 0.8 }); });
    for (let i = 0; i < n.hits; i++) when(land + 0.04 + i * gap, () => {
      const end = i === n.hits - 1; if (!end) {
        gather(g, R + 0.4, 0.22); blast(g, R + 0.2, n.k * p, C, { clip: F.flip(i) }); const M = half(3); for (let j = 0; j < M; j++) { const a = i * 0.9 + (j * TAU) / M; arrow(off(a, R * 0.9, 0.5 + i * 0.12, g), off(a + 1.5, R * 0.55, 0.9 + i * 0.22, g), j % 2 ? H : C, 1.1, 0.14, 0, 0); } // 회오리를 타고 도는 화살
        if (i % 2 === 0) { F.snd('swing', { gain: 0.35, rate: 1.1 + i * 0.07 }); F.shake(0.01); } return;
      }
      const M = half(12); for (let j = 0; j < M; j++) { const a = (j * TAU) / M; arrow(up(g, 1.4), off(a, R * 1.15, 0.2, g), j % 2 ? H : C, 1.4, 0.2, 0.5, 0.35); } // 말려 올라간 화살이 한꺼번에 쏟아져 나가요
      pop(g, R * 0.75, C, H, 2.4); leaves(up(g, 0.8), 22, R, C, 1); flash(C, 0.45, 0.14); F.slow(0.4, 0.12); F.snd('boom', { gain: 0.7, rate: 0.9 }); blast(g, R + 0.5, n.k * p, C, { big: true, out: 1.2 });
    });
    return land + 0.3;
  }

  // 연풍보: 적에게서 훌쩍 물러나며 공중에서 두 번 쏘아요. gust면 떠난 자리에 바람이 터져 쫓아오던 적을 밀어내요
  function boRetreat(f, n, p) {
    const C = ink(n), H = pale(), m0 = F.me, o = face(f, n.r + 1.5), back = F.freeDir(m0, m0.yaw + Math.PI, 2.4), g = foot(m0), run = !o || F.gapOf(o, m0) < 4.5 ? 2.8 : 1.4; // 이미 멀면 조금만 물러나요
    F.shove(m0, Math.sin(back) * run, Math.cos(back) * run); m0.fig.play('shoot', { wind: 0.12, hold: 0.04 }); if (m0.fig.squash) m0.fig.squash(0.7); F.fx('shade', g, m0.yaw, { secs: 0.4, color: C }); F.fx('dust', g, { n: 10, size: 1.1 }); gale(g, m0.yaw, 2.4, 2, H, 0.32); F.snd('swing', { gain: 0.5, rate: 1.4 });
    if (n.gust) when(0.06, () => { pop(g, 2.2, C, H, 1.2); blast(g, 2.4, n.k * p * 0.5, C, { out: 1.3 }); });
    for (let i = 0; i < n.hits; i++) {
      if (i) when(0.1 + i * 0.16, (me) => { face(f, n.r + 2.5); me.fig.play('shoot', { wind: 0.06, hold: 0.06 }); });
      when(0.12 + i * 0.2, (me) => {
        const yaw = me.yaw, c = foot(me), N = n.count || 3, seen = new Set(), tally = { n: 0 }, end = i === n.hits - 1; for (let j = 0; j < N; j++) { const s = j - (N - 1) / 2; loose(yaw + s * 0.17, n.long, n.wide, n.k * p, C, { size: s ? 1 : 1.5, tone: s ? H : C, seen, tally, big: end, push: 0.8, clip: F.flip(i) }); }
        F.fx('shade', c, yaw, { secs: 0.28, color: H }); ringAt(along(c, yaw, 0.6), C, 1.7, 0.22); wake(along(c, yaw, 0.7), yaw, n.long * 0.5, 1.3, H, 0.24); twang(0.6, 1.05 + i * 0.15); F.shake(0.012);
      });
    }
    return 0.2 + n.hits * 0.2;
  }

  // 박영시: 땅에 꽂힌 덫 화살에서 빛 끈이 뻗어 발을 묶고, 한 박자 뒤에 끈을 타고 터져요
  function boTrap(f, n, p) {
    const C = ink(n), H = pale(), lead = 0.18, R = n.wide; face(f, n.r + 1); const g = nest(f, n.r, R); pull(lead, 0.12, 1.2); when(lead, () => { arrow(nock(), up(g, 0.15), C, 1.9, 0.18, 1, 0.8); twang(0.65, 0.95); });
    when(lead + 0.18, () => {
      const list = near(g, R + 0.2), N = half(n.count), a0 = rnd(TAU); ringAt(g, C, R * 2.1, 0.45); target(g, R * 0.8, H, 0.9, 1.4); F.fx('dust', g, { n: 6, size: 1 }); F.snd('zap', { gain: 0.35, rate: 1.4 }); F.shake(0.014);
      for (let j = 0; j < N; j++) { const q = off(a0 + (j * TAU) / N, R * 0.95, 0.06, g); dart(up(g, 0.6), q, H, 1.3, 0.12); cord(up(g, 0.35), q, H, 0.8, 0.55); } // 말뚝 화살
      list.slice(0, half(6)).forEach((e) => cord(up(g, 0.4), mid(e, 0.15), C, 1.1, 0.55)); smite(list, n.k * p, C, { stun: n.stun, cold: 2.5 }); gather(g, R + 0.2, 0.3);
    });
    for (let i = 1; i < n.hits; i++) when(lead + 0.18 + i * 0.5, () => { const N = half(n.count), a0 = i; pop(g, R * 0.8, C, H, 1.4); for (let j = 0; j < N; j++) { const q = off(a0 + (j * TAU) / N, R * 0.7, 0, g); arrow(up(q, -0.2), up(q, 2.4), j % 2 ? H : C, 1.2, 0.14, 0, 0); } blast(g, R + 0.2, n.k * p, C, { big: true, out: 0.4, clip: F.flip(i) }); }); // 땅에서 솟는 화살
    return lead + 0.34;
  }

  // 응안공: 매의 눈을 떠요. 몇 초 동안 세지고 빨라지고, 겨눈 적마다 과녁이 뜨며 어깨 위에서 화살이 저절로 날아가요
  function boHawk(f, n, p) {
    const C = ink(n), H = pale(), m0 = F.me, g = foot(m0); m0.fig.play('cheer', { wind: 0.16, hold: 0.35 }); F.snd('ult', { gain: 0.55, rate: 1.35 }); F.snd('draw', { gain: 0.6, rate: 0.9 }); F.beam(C, 0.8, 0.9); flash(C, 0.35, 0.16); target(g, 2.6, C, 1.1, 2); ringAt(g, H, 5, 0.5);
    F.fx('burst', g, { color: C, size: 3, secs: 0.7 }); leaves(up(g, 0.6), 16, 1.8, C, 1); F.fx('glint', at(m0.x + Math.sin(m0.yaw) * 0.25, m0.y + 1.55, m0.z + Math.cos(m0.yaw) * 0.25), { secs: 0.6, size: 1.2, color: H });
    for (const s of [-1, 1]) for (let j = 0; j < 3; j++) arrow(along(g, m0.yaw, -0.2, s * 0.3, 1.3), along(g, m0.yaw, -0.9 - j * 0.25, s * (1.5 + j * 0.35), 2.7 - j * 0.6), j % 2 ? H : C, 1.2, 0.2, 0, 0.35); // 날개처럼 펼쳐지는 화살 깃
    F.buff({ secs: n.secs, atk: (n.atk || 0) * p, haste: n.haste || 0, darts: 0, cut: n.cut || 0, tox: 0, color: C }); let next = 0.6, turnN = 0; stopOf('hawk');
    halt.hawk = F.run(n.secs, (t) => {
      if (!F.ok() || !n.k || t < next) return; next = t + 0.6; const me = F.me, list = pack(n.wide, 12, null).sort((a, b) => (b.boss ? 9e15 : b.hp) - (a.boss ? 9e15 : a.hp)).slice(0, n.count || 2); if (!list.length) return; turnN++; twang(0.22, 1.5); // 가장 튼튼한 적부터 겨눠요
      list.forEach((o, i) => { const s = (i + turnN) % 2 ? 0.6 : -0.6, a = along(me, me.yaw, -0.2, s, 2.1); if (i < 3) target(foot(o), 0.9, C, 0.45, 2); arrow(a, mid(o), i % 2 ? H : C, 1.1, 0.16, 0.4, 0.08); when(0.16, () => { if (live(o)) F.strike(o, F.roll(n.k * p), { quiet: i > 0, color: C }); }); });
    });
    return 0.36;
  }

  // 표월전: 적마다 달 모양 표식을 박아요. 표식이 있는 동안 피해를 더 받고, 한 박자 뒤에 표식이 모두 터져요
  function boMark(f, n, p) {
    const C = ink(n), H = pale(), lead = 0.18, fly = 0.17; face(f, n.r + 1); const list = pack(n.r + 1, n.count, f), tally = { n: 0 }; pull(lead, 0.16, 1.15);
    when(lead, () => twang(0.7, 1.05));
    list.forEach((o, i) => when(lead + i * 0.035, () => {
      if (!live(o)) return; arrow(nock(0, 1.3), mid(o), i % 2 ? H : C, 1.35, fly, 0.5 + (i % 3) * 0.4, 0.3);
      when(fly, () => { const g = foot(o); if (i < 8 && (!view.low || i % 2 === 0)) { target(g, 1.1, C, 1.1, 1.2); F.fx('crescent', up(g, 1.3), i, { long: 0.3, secs: 0.4, color: H, size: 1.2 }); } smite([o], n.k * p, C, { open: n.secs, openK: n.more, tally }); if (i % 2 === 0) F.snd('cue', { gain: 0.2, rate: 1.4 + i * 0.06 }); });
    }));
    for (let i = 1; i < n.hits; i++) when(lead + fly + list.length * 0.035 + i * 0.34, () => {
      const t2 = { n: 0 }, seen = new Set(); F.shake(0.026); F.snd('boom', { gain: 0.55, rate: 1.2 }); flash(C, 0.25);
      list.forEach((o, j) => { if (!live(o)) return; const g = foot(o); if (j < 7) { ringAt(g, j % 2 ? H : C, n.wide * 2, 0.36); F.fx('splash', g, { color: C, size: n.wide * 1.2, secs: 0.42 }); if (j < 4) spark(mid(o), 7, H, 1.2); } seen.add(o); smite([o], n.k * p, C, { big: true, clip: F.flip(j), tally: t2 }); });
      for (const o of [...seen]) for (const e of near(foot(o), n.wide)) if (!seen.has(e)) { seen.add(e); F.strike(e, F.roll(n.k * p * 0.5), { quiet: true, color: C, open: n.secs, openK: n.more }); } // 터진 표식이 곁으로 옮아요
    });
    return lead + 0.3 + list.length * 0.02;
  }

  // 은삭시: 밧줄을 맨 화살을 적의 한가운데에 박고 감아 당겨요. 한데 뭉친 적을 마지막에 큰 화살로 꿰뚫어요. twin이면 마지막이 세 대예요
  function boRope(f, n, p) {
    const C = ink(n), H = pale(), lead = 0.2, gap = 0.24, last = lead + 0.2 + (n.hits - 1) * gap + 0.12, R = n.wide; face(f, n.r + 1); const g = nest(f, n.r, R * 0.7), post = up(g, 1); pull(lead, 0.1, 1); let list = [];
    when(lead, () => { arrow(nock(), up(g, 0.2), C, 2, 0.18, 0.6, 0.9); cord(nock(), post, H, 1.2, 0.3); twang(0.75, 0.85); });
    for (let i = 0; i < n.hits - 1; i++) when(lead + 0.2 + i * gap, () => {
      if (!i) list = near(g, R + 0.2).slice(0, n.count); let j = 0; for (const e of list) if (live(e) && j++ < half(9)) cord(post, mid(e), j % 2 ? H : C, i ? 0.9 : 1.4, 0.24);
      ringAt(g, C, R * (2 - i * 0.7), 0.4); F.fx('vortex', up(g, 0.05), { r: R * (0.8 - i * 0.2), secs: 0.4, color: C, turns: 1.2 }); F.snd('whirl', { gain: 0.6, rate: 1.1 + i * 0.25 }); F.shake(0.014); smite(list, n.k * p, C, { stun: i ? 0 : n.stun, clip: F.flip(i) });
      for (const e of list) { if (!live(e) || e.boss) continue; const d = F.gapOf(e, g), w = d < 0.5 ? 0 : (e.big ? 0.45 : 0.85) * (1 - 0.45 / d); F.shove(e, (g.x - e.x) * w, (g.z - e.z) * w); } // 말뚝 바로 곁까지 끌려와요
    });
    when(last - 0.12, (me) => { me.yaw = F.toward(me, g); pull(0.12, 0.16, 0.8); });
    when(last, (me) => {
      const yaw = me.yaw, c = foot(me), seen = new Set(), tally = { n: 0 }, o = { size: 2.9, seen, tally, big: true, push: 0.8 }; loose(yaw, n.long, 2.4, n.k * p, C, o); if (n.twin) for (const s of [-0.14, 0.14]) loose(yaw + s, n.long * 0.95, 2, n.k * p, C, { ...o, size: 1.7, tone: H });
      wake(along(c, yaw, 0.8), yaw, n.long * 0.8, 2.4, H, 0.34); twang(0.9, 0.75); F.snd('swingBig', { gain: 0.6, rate: 1.1 }); F.shake(0.028); flash(C, 0.25);
      when(0.12, () => { pop(g, 2.2, C, H, 1.5); const rest = near(g, 2.4).filter((e) => !seen.has(e)); for (const e of rest) seen.add(e); smite(rest, n.k * p, C, { tally }); }); // 줄에서 비껴 선 적도 말뚝이 터지며 맞아요
    });
    return last + 0.2;
  }

  // 분영궁: 바람으로 빚은 분신이 양옆에 서서 같은 곳을 겨눠요. 화살이 한 점으로 모여 꿰뚫고, 마지막에는 다 같이 크게 쏘아요
  function boClone(f, n, p) {
    const C = ink(n), H = pale(), lead = 0.26, gap = 0.13, N = n.count || 2, m0 = F.me; face(f, n.r + 1.5); pull(lead, 0.06, 1); F.snd('ult', { gain: 0.35, rate: 1.5 }); ringAt(m0, C, 4.4, 0.4);
    const seat = (me, j) => { const s = (j % 2 ? 1 : -1) * (1.25 + Math.floor(j / 2) * 1.05); return along(foot(me), me.yaw, -0.35 - Math.floor(j / 2) * 0.35, s); }; // j째 분신이 서는 자리
    for (let j = 0; j < N; j++) { const g = seat(m0, j); F.fx('burst', g, { color: H, size: 1.4, secs: 0.4 }); leaves(up(g, 0.6), 8, 0.8, C, 0.6); }
    for (let t = 0; t < lead + n.hits * gap; t += 0.26) when(t, (me) => { for (let j = 0; j < N; j++) if (!view.low || j < 2) F.fx('shade', seat(me, j), me.yaw, { secs: 0.36, color: j % 2 ? H : C }); });
    for (let i = 0; i < n.hits; i++) when(lead + i * gap, (me) => {
      const end = i === n.hits - 1; if (!end && !F.crowd(n.long + 1)) return; const o = face(f, n.r + 2), yaw = me.yaw, c = foot(me), d = o ? clamp(F.gapOf(o, me), 2.5, n.long) : 6, seen = new Set(), tally = { n: 0 }, hub = along(c, yaw, d); if (i % 2 === 0 || end) me.fig.play('shoot', { wind: 0.05, hold: end ? 0.2 : 0.02 });
      loose(yaw, n.long, n.wide, n.k * p, C, { size: end ? 3 : 1.4, secs: 0.15, seen, tally, big: end, push: end ? 1.2 : 0.06, clip: F.flip(i) });
      for (let j = 0; j < N; j++) { const q = seat(me, j); loose(F.toward(q, hub), F.gapOf(q, hub) + 2.5, n.wide * 0.8, n.k * p, C, { at: q, size: end ? 2 : 1.1, tone: H, secs: 0.15, seen, tally, big: end, bare: view.low && (i + j) % 2 === 1, clip: F.flip(i) }); }
      twang(0.45, 1.1 + i * 0.04); if (i % 3 === 0) ringAt(hub, C, 2.4, 0.26); if (!end) return;
      wake(along(c, yaw, 0.8), yaw, n.long * 0.8, 2.8, C, 0.36); gale(c, yaw, n.long * 0.6, 4, H, 0.42); F.snd('swingBig', { gain: 0.7, rate: 1 }); F.shake(0.034); flash(C, 0.3); when(0.15, () => pop(hub, 2.6, C, H, 1.7));
    });
    return lead + n.hits * gap + 0.16;
  }

  // 관일시: 온몸으로 당긴 거대한 화살이 해를 꿰듯 앞을 뚫고 지나가고, 뒤따르는 바람이 한 번 더 휩쓸어요. count는 양옆에서 같이 나는 화살의 수
  function boTitan(f, n, p) {
    const C = ink(n), H = pale(), m0 = F.me, lead = 0.5, fly = 0.34; face(f, n.r + 1.5); pull(lead, 0.3, 0.7); F.snd('whirl', { gain: 0.6, rate: 1.3 }); ringAt(m0, C, 6, lead); target(foot(m0), 2.2, C, lead + 0.2, 2.4);
    for (let j = 0; j < half(8); j++) { const a = rnd(TAU); F.fx('flow', off(a, 3, rnd(0.3, 2.6)), nock(0, 1.3, 0.7), { n: 4, color: j % 2 ? H : C, secs: lead - 0.05 }); } // 둘레의 바람이 화살촉에 모여요
    F.fx('glint', nock(0, 1.3, 0.9), { secs: lead, size: 1.6, color: H });
    when(lead, (me) => {
      const yaw = me.yaw, c = foot(me), seen = new Set(), side = n.count || 0, back = along(c, yaw, -1.5, 0, 1.7); arrow(back, along(c, yaw, n.long, 0, 1), C, 6, fly, 0, 0.3); F.fx('sword', back, along(c, yaw, n.long, 0, 1), { secs: fly, color: H, size: 2.6 }); F.slow(0.4, 0.14); flash(C, 0.5, 0.24); F.shake(0.05); twang(1, 0.6); F.snd('boom', { gain: 0.7, rate: 1 }); F.snd('swingBig', { gain: 0.8, rate: 0.75 });
      for (let j = 0; j < side; j++) { const s = (j % 2 ? 1 : -1) * n.wide * (0.34 + Math.floor(j / 2) * 0.24); arrow(along(c, yaw, -0.5, s, 1.4), along(c, yaw, n.long * 0.94, s, 0.8), H, 2, fly * 1.05, 0, 0.25); }
      for (const s of [-1, 1]) wake(along(c, yaw, 0.5, s * n.wide * 0.3), yaw + s * 0.06, n.long * 0.85, 2.2, s > 0 ? H : C, fly + 0.1); let mark = 0;
      F.run(fly, (t) => { if (!F.ok() || t < mark) return; mark = t + 0.075; const g = along(c, yaw, n.long * Math.min(1, t / fly), 0, 1.1); F.fx('ring', g, { color: C, size: n.wide * 1.1, secs: 0.4 }); ringAt(at(g.x, c.y, g.z), H, n.wide, 0.3); }); // 화살이 뚫고 간 바람의 고리
      pierce(c, yaw, n.long, n.wide, fly, seen, (list) => smite(list, n.k * p, C, { big: true, push: 1.4, a: yaw })); F.shove(me, -Math.sin(yaw) * 0.6, -Math.cos(yaw) * 0.6);
      for (let i = 1; i < n.hits; i++) when(0.16 + i * 0.2, () => { gale(c, yaw, n.long, n.wide * 1.3, i % 2 ? H : C, 0.5); leaves(along(c, yaw, n.long * 0.4, 0, 0.8), 20, 3, C, 0.9); F.snd('swingBig', { gain: 0.6, rate: 0.9 }); F.shake(0.026); pierce(c, yaw, n.long, n.wide * 1.15, 0.22, new Set(), (list) => smite(list, n.k * p, H, { big: true, push: 0.8, a: yaw, clip: F.flip(i) })); });
      when(fly, () => pop(off(yaw, n.long, 0, c), 2.6, C, H, 1.6));
    });
    return lead + 0.55;
  }

  // 천추우: 하늘로 이어 쏜 화살들이 한꺼번에 소나기로 되돌아와요. 적을 하나씩 찾아 꽂히고, side미터 안의 곁도 같이 맞아요
  function boSky(f, n, p) {
    const C = ink(n), H = pale(), ups = 4, lead = 0.56, gap = clamp(1.3 / n.hits, 0.05, 0.09), side = n.side || 1.8, R = n.wide; face(f, n.r + 1); const g0 = nest(f, n.r, R); ringAt(g0, C, R * 2, 0.8); F.beam(C, 0.8, 0.9);
    for (let i = 0; i < ups; i++) when(i * 0.09, (me) => { me.fig.play('shoot', { wind: 0.06, hold: 0.04 }); when(0.06, () => { for (const s of [-1, 0, 1]) { if (view.low && s) continue; const a = nock(s * 0.2, 1.8, 0.3); arrow(a, at(a.x + s * 1.6, a.y + 9, a.z + rnd(-0.8, 0.8)), s ? H : C, 1.5, 0.2, 0, 0); } twang(0.5, 1.1 + i * 0.1); }); });
    when(lead - 0.1, () => { flash(C, 0.3, 0.3 + n.hits * gap); target(g0, R, C, 0.3 + n.hits * gap, 0.4); F.snd('whirl', { gain: 0.5, rate: 1.1 }); });
    for (let i = 0; i < n.hits; i++) when(lead + i * gap, () => {
      const list = near(g0, R), all = list.length ? list : pack(n.r, 10, f), o = all.length ? all[i % all.length] : null, g = o ? spot(o.x + rnd(-0.2, 0.2), o.z + rnd(-0.2, 0.2)) : off(rnd(TAU), rnd(R), 0, g0), big = i % 4 === 3;
      fall(g, i % 3 === 2 ? H : C, big ? 2.4 : 1.6, 0.14, 0.45, 8.5); drizzle(g0, R, 3, i % 2 ? H : C, 0.16);
      when(0.14, () => {
        ringAt(g, C, side * (big ? 2.4 : 1.7), 0.28); if (big) { pop(g, side * 1.1, C, H, 1.1); } else { if (i % 2) spark(up(g, 0.3), 6, H, 1); if (i % 3 === 0) F.snd('hit', { gain: 0.4, rate: rnd(0.9, 1.15) }); }
        if (live(o)) { F.fx('impact', mid(o), { color: C, size: 1.7 }); F.strike(o, F.roll(n.k * p), { main: i % 2 === 0, big, quiet: i % 3 > 0, clip: F.flip(i), color: C }); } for (const e of near(g, side)) if (e !== o) F.strike(e, F.roll(n.k * p * 0.5), { quiet: true, color: C });
      });
    });
    return lead + n.hits * gap * 0.7 + 0.1;
  }

  // 성락시: 꼬리를 길게 끄는 별똥별 화살이 비스듬히 떨어져요. 마지막 별이 가장 커요. count는 함께 떨어지는 잔별의 수
  function boMeteor(f, n, p) {
    const C = ink(n), H = pale(), lead = 0.3, gap = 0.34, drop = 0.3; face(f, n.r + 1); pull(0.22, 0.3, 0.8); F.beam(C, 0.8, 0.9); F.snd('ult', { gain: 0.45, rate: 1.2 }); when(0.22, () => { const a = nock(0, 1.7, 0.4); arrow(a, at(a.x - 1.5, a.y + 10, a.z - 1), H, 2, 0.22, 0, 0); twang(0.8, 0.8); });
    for (let i = 0; i < n.hits; i++) when(lead + i * gap, () => {
      const end = i === n.hits - 1, list = pack(n.r + 1, 10, f), o = !list.length ? null : list[end ? 0 : (i * 2) % list.length], g = end || !o ? nest(f, n.r, n.wide) : spot(o.x, o.z), R = n.wide * (end ? 1.25 : 1), size = end ? 5.4 : 3.6, s = i % 2 ? 1 : -1, high = at(g.x + s * 5, g.y + 12, g.z - 4);
      ringAt(g, C, R * 1.7, drop); target(g, R * 0.6, H, drop + 0.1, 2); arrow(high, up(g, 0.15), C, size, drop, 0, 0.6); F.fx('sword', high, up(g, 0.5), { secs: drop, color: H, size: size * 0.42 }); F.snd('whirl', { gain: 0.45, rate: 1.5 - i * 0.12 }); // 별빛 심지
      for (let q = 1; q < 5; q++) when((q * drop) / 5, () => spark(at(high.x + ((g.x - high.x) * q) / 5, high.y + ((g.y - high.y) * q) / 5, high.z + ((g.z - high.z) * q) / 5), 5, q % 2 ? H : C, 0.6)); // 떨어지며 흩어지는 별가루
      for (let j = 0; j < half(n.count || 0); j++) { const q = off(rnd(0.8) + (j * TAU) / half(n.count), R * 0.75, 0, g); arrow(at(q.x + s * 3.5, q.y + 9, q.z - 3), up(q, 0.1), H, 1.7, drop + 0.04, 0, 0.4); }
      when(drop, () => { pop(g, R * 0.75, C, H, end ? 2.6 : 1.7); F.fx('impact', up(g, 0.5), { color: H, size: R * 1.1, secs: 0.3 }); const M = half(5), a0 = rnd(TAU); for (let j = 0; j < M; j++) { const a = a0 + (j * TAU) / M; cord(up(g, 0.2), off(a, R, 0.12, g), j % 2 ? H : C, 1.2, 0.28); } if (end) { flash(C, 0.5, 0.15); F.slow(0.35, 0.14); F.snd('quake', { gain: 0.6 }); } blast(g, R, n.k * p, C, { big: true, clip: F.flip(i), out: end ? 1.1 : 0.2 }); }); // 다섯 갈래로 터지는 별빛
    });
    return lead + n.hits * gap + 0.1;
  }

  // 난비전: 한자리에 버티고 서서 화살을 폭풍처럼 몰아 쏘아요. 갈수록 빨라 보이게 소리가 높아지고 발밑의 바람이 커져요. twin이면 빗겨 나는 화살이 더 나가요
  function boGatling(f, n, p) {
    const C = ink(n), H = pale(), lead = 0.3, gap = 0.048, total = n.hits * gap, m0 = F.me; face(f, n.r + 1.5); pull(lead, 0.03, 0.8); ringAt(m0, C, 5, lead); F.snd('whirl', { gain: 0.6, rate: 1.4 }); flash(C, 0.3, lead + total);
    for (let t = 0; t < total; t += 0.45) when(lead + t, (me) => { F.fx('vortex', up(foot(me), 0.05), { r: 1.6 + t, secs: 0.5, color: C, turns: 2 }); face(f, n.r + 2); });
    for (let i = 0; i < n.hits; i++) when(lead + i * gap, (me) => {
      const end = i === n.hits - 1; if (!end && !F.crowd(n.long + 1)) return; const yaw = me.yaw, c = foot(me), a = i * 2.4, s = Math.sin(a) * (0.35 + (i % 5) * 0.12), h = 1.35 + Math.cos(a) * 0.55, W = n.wide;
      if (i % 3 === 0) me.fig.play('shoot', { wind: 0.04, hold: 0.03 }); if (end) return finish(me, yaw, c);
      if (!view.low || i % 2 === 0) arrow(along(c, yaw, 0.3, s, h), along(c, yaw, n.long * rnd(0.85, 1), s * W * 0.7, 0.7), i % 3 === 2 ? H : C, 1.15, 0.12, 0, 0.04); if (i % 2 && !view.low) dart(along(c, yaw, 0.2, -s, h + 0.3), along(c, yaw, n.long * 0.9, -s * W * 0.9, 0.8), H, 1.3, 0.12);
      if (n.twin && i % 3 === 1) for (const k of [-0.3, 0.3]) dart(along(c, yaw, 0.4, k, 1.2), along(c, yaw + k, n.long * 0.8, 0, 0.7), C, 1.7, 0.13);
      smite(row(c.x, c.z, yaw, n.long, W), n.k * p, C, { push: 0.03, a: yaw, clip: F.flip(i) }); if (i % 2 === 0) twang(0.26, 1.15 + (i / n.hits) * 0.6); if (i % 5 === 4) { F.shake(0.01); wake(along(c, yaw, 0.8), yaw, n.long * 0.6, 1.9, H, 0.22); }
    });
    function finish(me, yaw, c) { // 마지막은 다섯 갈래로 크게 터뜨려요
      const seen = new Set(), tally = { n: 0 }; for (let j = -2; j < 3; j++) loose(yaw + j * 0.13, n.long * 1.1, j ? 1.4 : n.wide, n.k * p, C, { size: j ? 1.9 : 3.2, tone: j % 2 ? H : C, seen, tally, big: true, push: 1.4 });
      gale(c, yaw, n.long * 0.8, n.wide * 2, C, 0.45); ringAt(c, H, 5, 0.4); twang(1, 0.75); F.snd('boom', { gain: 0.7, rate: 1.1 }); F.shake(0.045); F.slow(0.35, 0.12); F.shove(me, -Math.sin(yaw) * 0.4, -Math.cos(yaw) * 0.4);
    }
    return lead + total + 0.18;
  }

  // 만월시: 보름달로 쏘아 올린 화살이 달빛 기둥이 되어 내려와요. 가운데를 돌며 떨어지다가 마지막에 한복판을 비춰요. count는 곁에 서는 잔기둥의 수
  function boMoon(f, n, p) {
    const C = ink(n), H = pale(), lead = 0.62, gap = 0.21, R = n.wide; face(f, n.r + 1); const g0 = nest(f, n.r, R), sky = up(g0, 8.5); pull(0.26, 0.34, 0.75); F.beam(H, 0.7, 1); F.snd('gong', { gain: 0.3, rate: 1.3 });
    when(0.26, () => { arrow(nock(0, 1.6, 0.4), sky, C, 2.2, 0.22, 0, 0); twang(0.8, 0.8); });
    when(0.46, () => { F.fx('glint', sky, { secs: 0.7, size: 4, color: H }); F.fx('ring', sky, { color: H, size: 4.6, secs: 0.8 }); F.fx('ring', sky, { color: C, size: 3.2, secs: 1 }); target(g0, R, C, 0.3 + n.hits * gap, 0.5); flash(C, 0.3, 0.2 + n.hits * gap); }); // 하늘에 뜬 달과 땅에 비친 달무리
    const pillar = (g, size, color, secs = 0.1) => { F.fx('lance', up(g, 9), up(g, 0.2), { color, size, secs }); arrow(up(g, 9.5), up(g, 0.1), H, size * 0.8, secs, 0, 0.35); };
    for (let i = 0; i < n.hits; i++) when(lead + i * gap, () => {
      const end = i === n.hits - 1, a = i * 2.2, g = end ? g0 : off(a, R * 0.42, 0, g0); pillar(g, end ? 5 : 2.8, C); if (end) { const M = half(4); for (let j = 0; j < M; j++) F.fx('lance', up(off((j * TAU) / M, R * 0.7, 0, g0), 8), off((j * TAU) / M, R * 0.7, 0.2, g0), { color: H, size: 1.6, secs: 0.14 }); }
      for (let j = 0; j < half(n.count || 0); j++) pillar(off(a + ((j + 1) * TAU) / (n.count + 1), R * 0.8, 0, g0), 1.5, H, 0.12);
      when(0.1, () => { ringAt(g, C, R * (end ? 2.6 : 1.7), 0.42); ringAt(g, H, R * 0.9, 0.3); F.fx('burst', g, { color: H, size: end ? 4.6 : 2.4, secs: 0.6 }); spark(up(g, 0.4), end ? 18 : 8, H, 1.2); F.snd('boom', { gain: end ? 0.9 : 0.35, rate: end ? 0.85 : 1.3 + i * 0.05 }); F.shake(end ? 0.05 : 0.018); if (end) { leaves(up(g, 0.6), 24, R, H, 1.2); flash(H, 0.5, 0.16); F.slow(0.35, 0.14); } blast(g0, R + (end ? 0.5 : 0.1), n.k * p, C, { big: true, clip: F.flip(i), out: end ? 1.1 : 0 }); });
    });
    return lead + n.hits * gap + 0.12;
  }

  // 천궁만시: 등 뒤의 하늘에 화살이 벽처럼 늘어섰다가 네 차례로 날아가요. 마지막에는 가장 큰 화살이 함께 꿰뚫어요
  function boArmada(f, n, p) {
    const C = ink(n), H = pale(), lead = 0.66, gap = 0.36, fly = 0.26, N = n.count, m0 = F.me; face(f, n.r + 1.5); m0.fig.play('shoot', { wind: lead, hold: 0.1 }); F.beam(C, 0.9, 1.3); F.snd('ult', { gain: 0.6, rate: 0.95 }); F.snd('draw', { gain: 0.8, rate: 0.6 }); target(foot(m0), 3, C, lead + n.hits * gap, 1.2); flash(C, 0.35, lead);
    const seat = (c, yaw, j, lift = 0) => { const u = N > 1 ? j / (N - 1) - 0.5 : 0; return along(c, yaw, -1.3 - lift * 0.3, u * n.wide * 1.35, 2.2 + lift * 0.9 + Math.cos(u * Math.PI) * 1.5); }; // 부챗살로 늘어선 화살의 자리
    for (let j = 0; j < N; j++) when(0.08 + j * 0.045, (me) => { if (view.low && j % 2) return; const c = foot(me), q = seat(c, me.yaw, j, j % 2); arrow(along(q, me.yaw, -1.6, 0, 0.3), along(q, me.yaw, 0.3), j % 2 ? H : C, 1.8, 0.14, 0, Math.max(0.06, lead - 0.18 - j * 0.045)); F.fx('glint', q, { secs: 0.35, size: 0.9, color: H }); if (j % 3 === 0) F.snd('cue', { gain: 0.18, rate: 1.1 + j * 0.06 }); }); // 하늘에 하나씩 떠올라요
    for (let i = 0; i < n.hits; i++) when(lead + i * gap, (me) => {
      const end = i === n.hits - 1, yaw = (face(f, n.r + 2), me.yaw), c = foot(me), W = n.wide * (end ? 1.15 : 1), M = half(N + (end ? 3 : 0)), seen = new Set(), tally = { n: 0 }; me.fig.play('shoot', { wind: 0.04, hold: end ? 0.4 : 0.12 });
      for (let j = 0; j < M; j++) { const u = j / Math.max(1, M - 1) - 0.5, to = n.long * (0.55 + ((j * 5 + i * 3) % 7) * 0.075); arrow(seat(c, yaw, (j * (N - 1)) / Math.max(1, M - 1), i % 2), spot(c.x + Math.sin(yaw) * to + Math.cos(yaw) * u * W, c.z + Math.cos(yaw) * to - Math.sin(yaw) * u * W, 0.1), (i + j) % 2 ? H : C, end ? 2.4 : 1.9, fly, 0.7, 0.4); }
      for (let j = 0; j < half(5); j++) { const s = rnd(-0.5, 0.5) * W; dart(along(c, yaw, -1, s, rnd(2.5, 4.5)), along(c, yaw, n.long * rnd(0.6, 1), s, 0.4), H, 1.8, fly); }
      if (end) { arrow(along(c, yaw, -2.5, 0, 4), along(c, yaw, n.long, 0, 0.8), C, 7, fly + 0.04, 0, 0.5); for (const s of [-1, 1]) wake(along(c, yaw, 0.6, s * W * 0.25), yaw, n.long * 0.85, 3, s > 0 ? H : C, 0.4); }
      gale(c, yaw, n.long * 0.8, W * 1.2, i % 2 ? H : C, 0.42); twang(0.9, 0.85 + i * 0.06); F.snd('swingBig', { gain: 0.6, rate: 1.1 - i * 0.06 }); F.shake(end ? 0.04 : 0.02);
      pierce(c, yaw, n.long, W, fly, seen, (list) => smite(list, n.k * p, C, { big: true, push: end ? 1.6 : 0.2, a: yaw, tally, clip: F.flip(i) }));
      when(fly, () => { for (let j = 0; j < half(4); j++) { const g = off(yaw + rnd(-0.22, 0.22), n.long * rnd(0.4, 0.9), 0, c); ringAt(g, j % 2 ? H : C, 3.4, 0.4); F.fx('splash', g, { color: C, size: 2.4, secs: 0.45 }); } F.snd('boom', { gain: end ? 1 : 0.5, rate: end ? 0.75 : 1.1 }); F.shake(end ? 0.065 : 0.026); if (!end) return; pop(off(yaw, n.long * 0.6, 0, c), W * 0.7, C, H, 3); flash(C, 0.6, 0.18); F.slow(0.3, 0.18); F.snd('quake', { gain: 0.7 }); leaves(off(yaw, n.long * 0.5, 0.8, c), 24, W * 0.6, C, 1.2); });
    });
    return lead + (n.hits - 1) * gap + fly + 0.25;
  }

  // ───────── 최고 레벨의 마무리로만 쓰는 것 셋 ─────────
  // 둘레의 적마다 하늘에서 화살이 하나씩 떨어져요
  function boHail(f, n, p) {
    const C = ink(n), H = pale(), list = pack(n.wide, view.low ? 10 : 16, f); flash(C, 0.3, 0.2); twang(0.6, 1.3);
    list.forEach((o, i) => when(0.04 + i * 0.03, () => {
      if (!live(o)) return; const g = foot(o); if (i < 12) fall(g, i % 2 ? H : C, 2.1, 0.13, 0.4, 8);
      when(0.13, () => { if (i < 7) { ringAt(g, C, 2.6, 0.3); F.fx('splash', g, { color: i % 2 ? H : C, size: 1.7, secs: 0.38 }); } if (i % 3 === 0) F.snd('hit', { gain: 0.45, rate: rnd(0.9, 1.1) }); if (!i) F.shake(0.022); if (live(o)) F.strike(o, F.roll(n.k * p), { main: i < 2, big: i === 0, quiet: i > 2, clip: F.flip(i), color: C }); });
    }));
    return 0.2 + list.length * 0.03;
  }
  // 바람 화살이 꽃잎처럼 여러 갈래로 퍼져 나가요
  function boRose(f, n, p) {
    const C = ink(n), H = pale(), N = n.count || 8, fly = 0.2;
    when(0.05, (me) => {
      const c = foot(me), seen = new Set(), tally = { n: 0 }; for (let j = 0; j < N; j++) { const a = me.yaw + (j * TAU) / N, show = !view.low || j % 2 === 0; loose(a, n.long, n.wide, n.k * p, C, { size: 1.9, secs: fly, tone: j % 2 ? H : C, seen, tally, big: true, push: 0.5, bare: !show }); if (show) gale(c, a, n.long * 0.6, 1.8, j % 2 ? C : H, 0.38); }
      ringAt(c, C, n.long * 1.8, 0.42); leaves(up(c, 0.7), 20, 2.6, C, 0.9); twang(0.8, 0.9); F.snd('swingBig', { gain: 0.55, rate: 1.15 }); F.shake(0.028); flash(C, 0.25);
    });
    return 0.26;
  }
  // 커다란 별똥별 화살이 떨어져 땅을 뒤덮어요
  function boComet(f, n, p) {
    const C = ink(n), H = pale(), drop = 0.38, R = n.wide, g = nest(f, 8, R * 0.7), high = at(g.x - 7, g.y + 14, g.z - 5); target(g, R * 0.8, C, drop + 0.4, 2.4); ringAt(g, H, R * 1.9, drop); arrow(high, up(g, 0.2), C, 7, drop, 0, 0.8); F.fx('sword', high, up(g, 0.6), { secs: drop, color: H, size: 2.8 }); F.snd('whirl', { gain: 0.6, rate: 0.7 });
    when(drop, () => { pop(g, R * 0.75, C, H, 3); const M = half(8); for (let j = 0; j < M; j++) { const a = (j * TAU) / M; arrow(up(g, 1), off(a, R * 1.05, 0.1, g), j % 2 ? H : C, 1.6, 0.22, 1, 0.4); } F.snd('quake', { gain: 0.7 }); flash(C, 0.5, 0.18); F.slow(0.3, 0.14); blast(g, R, n.k * p, C, { big: true, out: 1.5 }); });
    return drop + 0.1;
  }

  return { boPierce, boFan, boRapid, boBounce, boSeek, boTrio, boShower, boCircle, boBomb, boWard, boAim, boTwist, boRetreat, boTrap, boHawk, boMark, boRope, boClone, boTitan, boSky, boMeteor, boGatling, boMoon, boArmada, boHail, boRose, boComet };
};

// ───────── 최고 레벨에서 커지는 것. 세기 k와 횟수 hits, 초 secs는 그대로 두고 갈래와 폭과 길이를 키워요 ─────────
const grow = {
  boPierce: (n) => ({ ...n, wide: n.wide * 1.4, long: n.long + 2, twin: true }),
  boFan: (n) => ({ ...n, count: (n.count || 5) + 4, spread: n.spread + 0.4, long: n.long + 1.5 }),
  boRapid: (n) => ({ ...n, wide: n.wide * 1.5, long: n.long + 1.5, twin: true }),
  boBounce: (n) => ({ ...n, count: (n.count || 1) + 2, wide: n.wide * 1.35 }),
  boSeek: (n) => ({ ...n, count: (n.count || 8) + 4, wide: n.wide * 1.35 }),
  boTrio: (n) => ({ ...n, wide: n.wide * 1.45, long: n.long + 2, side: true }),
  boShower: (n) => ({ ...n, wide: n.wide * 1.35, count: (n.count || 5) + 4 }),
  boCircle: (n) => ({ ...n, wide: n.wide * 1.18, count: (n.count || 10) + 6 }),
  boBomb: (n) => ({ ...n, wide: n.wide * 1.35, count: 6 }),
  boWard: (n) => ({ ...n, wide: n.wide * 1.25, count: n.count + 2 }),
  boAim: (n) => ({ ...n, wide: n.wide * 1.25, count: n.count + 4 }),
  boTwist: (n) => ({ ...n, wide: n.wide * 1.25, twin: true }),
  boRetreat: (n) => ({ ...n, count: (n.count || 3) + 2, long: n.long + 1.5, wide: n.wide * 1.3, gust: true }),
  boTrap: (n) => ({ ...n, wide: n.wide * 1.35, count: (n.count || 5) + 3 }),
  boHawk: (n) => ({ ...n, wide: n.wide + 1, count: (n.count || 2) + 2 }),
  boMark: (n) => ({ ...n, wide: n.wide * 1.4, count: n.count + 5 }),
  boRope: (n) => ({ ...n, wide: n.wide * 1.3, long: n.long + 1.5, count: n.count + 6, twin: true }),
  boClone: (n) => ({ ...n, count: (n.count || 2) + 2, wide: n.wide * 1.3, long: n.long + 1.5 }),
  boTitan: (n) => ({ ...n, wide: n.wide * 1.3, long: n.long + 2, count: 4 }),
  boSky: (n) => ({ ...n, wide: n.wide * 1.2, side: (n.side || 1.8) * 1.45 }),
  boMeteor: (n) => ({ ...n, wide: n.wide * 1.3, count: 5 }),
  boGatling: (n) => ({ ...n, wide: n.wide * 1.45, long: n.long + 1.5, twin: true }),
  boMoon: (n) => ({ ...n, wide: n.wide * 1.25, count: 3 }),
  boArmada: (n) => ({ ...n, wide: n.wide * 1.25, long: n.long + 2, count: n.count + 4 }),
};
// 칸마다 최고 레벨의 마무리. k는 읽는 쪽이 넣어요
const fin = [
  { act: 'boHail', n: { hits: 1, r: 9, wide: 7.5 }, say: '주변의 적마다 화살이 떨어짐' },
  { act: 'boRose', n: { hits: 1, r: 9, long: 8, wide: 1.6, count: 8 }, say: '바람 화살이 여덟 갈래로 뻗음' },
  { act: 'boSeek', n: { hits: 8, r: 9, wide: 1.6, count: 8 }, say: '화살 8자루가 적을 쫓아감' },
  { act: 'boComet', n: { hits: 1, r: 9, wide: 6 }, say: '큰 별똥별 화살이 떨어짐' },
];

// ───────── 고르는 화면의 시범. 동작부터 그림까지 스스로 다 해요. 그사이에 캐릭터가 치워졌으면 아무것도 그리지 않아요 ─────────
let shows = 0;
function show(kit) {
  const { fx, snd, color, fig, out } = kit || NONE; if (!fx || !out) return;
  const j = clamp(Math.floor(kit.job || 0), 0, 5), C = color || TINT[j], H = PALE[j], rain = ++shows % 3 === 0, root = fig && fig.root, wind = rain ? 0.3 : 0.24;
  const draw = (name, ...a) => (typeof fx[name] === 'function' ? fx[name](...a) : null), play = (name, o) => { if (typeof snd === 'function') snd(name, o); else if (snd && snd.play) snd.play(name, o); };
  const after = (ms, fn) => setTimeout(() => { if (!root || (root.parent && root.visible)) fn(); }, ms), shot = (a, b, c, size, secs = 0.18, arc = 0, stick = 0.3) => draw('arrow', a, b, { color: c, size, secs, arc, stick });
  if (fig) fig.play('shoot', { wind, hold: 0.16 }); play('draw', { gain: 0.25, rate: 1.3 });
  after(wind * 1000, () => {
    const yaw = root ? root.rotation.y : 0; play('throw', { gain: 0.45, rate: rain ? 0.9 : 1.1 });
    if (rain) { // 하늘로 쏜 화살이 앞자리에 비로 내려요. 단계마다 빗줄기가 늘어요
      const g = out(1.9, 0, 0.06), N = 4 + j * 2; shot(out(0.4, 0, 1.6), out(0.9, 0, 6.5), C, 1.2, 0.2, 0, 0); draw('seal', g, { kind: 'aim', r: 1 + j * 0.12, secs: 1, color: C, spin: 0.8 });
      for (let i = 0; i < N; i++) after(280 + i * 40, () => { const a = i * 2.4, d = 0.2 + ((i * 5) % 7) * (0.1 + j * 0.015), k = Math.sin(a) * d, u = 1.9 + Math.cos(a) * d; shot(out(u - 0.7, k + 0.5, 5.5), out(u, k, 0.08), i % 3 === 2 ? H : C, 1 + j * 0.1, 0.15, 0, 0.45); if (i % 3 === 0) { play('hit', { gain: 0.2, rate: 1.2 }); draw('ring', out(u, k, 0.06), { color: C, size: 1.2 + j * 0.15, secs: 0.3, flat: true }); } });
    } else { // 꿰뚫는 화살. 단계마다 갈래가 늘고 굵어져요
      const N = HIT.prong[j]; for (let i = 0; i < N; i++) { const k = i - (N - 1) / 2; shot(out(0.55, k * 0.12, 1.25), out(3.3, k * 0.5, 0.95), k ? H : C, (k ? 0.8 : 1.1) * HIT.size[j]); }
      draw('ring', out(0.6, 0, 1.2), { color: H, size: 0.9 + j * 0.15, secs: 0.24 }); draw('crescent', out(0.6, 0, 0.95), yaw, { long: 2, secs: 0.28, color: H, size: 0.9 + j * 0.16 }); if (j > 1) draw('gale', out(0.5, 0, 0.8), yaw, { long: 2.4 + j * 0.15, wide: 0.9 + j * 0.25, secs: 0.4, color: C }); draw('spark', out(3.2, 0, 0.9), { n: 6 + j * 2, color: C, power: 0.8 });
    }
    if (j === 3 && root) for (const k of [-0.85, 0.85]) { draw('shade', out(-0.25, k, 0), yaw, { secs: 0.8, color: C }); shot(out(0.3, k, 1.2), out(3, k * 0.4, 0.95), H, 1.1, 0.2); } // 함께 쏘는 분신
    if (j === 4) { draw('twister', out(-0.9, 0, 0), { r: 0.7, h: 3, secs: 1, color: C }); for (let i = 0; i < 6; i++) after(i * 60, () => shot(out(0, 0, 1.4), out(Math.cos(i * 1.047) * 1.7, Math.sin(i * 1.047) * 1.7, 1.7 + (i % 2) * 0.5), i % 2 ? H : C, 0.9, 0.2, 0.3, 0.1)); } // 달무리처럼 퍼지는 화살
    if (j === 5) { // 등 뒤에 늘어섰다가 떨어지는 큰 화살
      for (let i = 0; i < 7; i++) { const u = i / 6 - 0.5; shot(out(-1.2, u * 3, 1.6), out(-0.9, u * 3, 1.9 + Math.cos(u * 3.1416) * 1), i % 2 ? H : C, 1, 0.16, 0, 0.6); }
      shot(out(-1.4, 1.2, 7), out(-1.3, 0, 0.15), C, 4, 0.36, 0, 0.8); after(360, () => { play('boom', { gain: 0.3, rate: 1.15 }); draw('ring', out(-1.3, 0, 0.06), { color: C, size: 4, secs: 0.5, flat: true }); draw('burst', out(-1.3, 0, 0.05), { color: H, size: 2.2, secs: 0.6 }); draw('petals', out(-1.3, 0, 0.5), { n: 14, r: 1.4, secs: 1, color: C }); });
    }
  });
}

// ───────── 전직 연출. 3차부터 주인공 둘레에 화살이 꽂히고, 4차는 회오리가 서고, 5차는 등 뒤로 커다란 화살이 떨어져요 ─────────
function omen(kit) {
  const { can, snd, after, shake, ring, foot, sky, root } = kit, j = clamp(Math.floor(kit.job || 3), 3, 5), C = kit.color || TINT[j], H = PALE[j], N = 3 + j * 2, up1 = (g, x, h, z) => at(g.x + x, g.y + h, g.z + z);
  can('seal', up1(foot, 0, 0.05, 0), { kind: 'aim', r: 1.6 + j * 0.3, secs: 1.6, color: C, spin: 1 }); snd('draw', 0.6, 0.8);
  for (let i = 0; i < N; i++) after(80 + i * 50, () => { const c = i % 2 ? H : C, g = ring(i, N, 1.9, 0.08); can('arrow', ring(i, N, 2.5, 7), g, { color: c, size: 1.5 + (j - 3) * 0.35, secs: 0.16, stick: 1.2 }); can('ring', g, { color: c, size: 1.6, secs: 0.35, flat: true }); if (i % 2 === 0) snd('throw', 0.45, 0.9 + i * 0.05); });
  after(120 + N * 50, () => { for (let i = 0; i < N; i += j > 3 && view.low ? 2 : 1) can('arrow', ring(i, N, 1.8, 0.9), ring(i + Math.floor(N / 2), N, 1.8, 1.3), { color: i % 2 ? H : C, size: 1, secs: 0.2, stick: 0 }); can('petals', up1(foot, 0, 0.6, 0), { n: 18, r: 2, secs: 1.1, color: C }); snd('whirl', 0.6, 1.2); shake(0.02); }); // 꽂힌 화살끼리 바람을 주고받아요
  if (j > 3) { can('twister', foot, { r: 2, h: 5.5, secs: 1.3, color: C }); for (let i = 0; i < 6; i++) after(200 + i * 70, () => { const a = ring(i, 6, 1.5, 0.6 + i * 0.35), b = ring(i + 1, 6, 1.7, 1.2 + i * 0.4); can('arrow', a, b, { color: i % 2 ? C : H, size: 1.3, secs: 0.16, stick: 0 }); }); if (root) can('burst', foot, { color: H, size: 3.4, secs: 0.8 }); } // 회오리를 타고 오르는 화살
  if (j > 4) {
    for (let i = 0; i < 9; i++) after(i * 45, () => { const u = i / 8 - 0.5, q = up1(sky, u * 5.5, 3 + Math.cos(u * 3.1416) * 1.7, 0.4); can('arrow', up1(q, 0, -1.8, 0), q, { color: i % 2 ? H : C, size: 1.9, secs: 0.16, stick: 1 }); can('glint', q, { secs: 0.4, size: 1.1, color: H }); }); // 등 뒤의 하늘에 늘어서는 화살 벽
    after(120, () => can('arrow', up1(sky, 3, 13, -3), up1(sky, 0, 0.2, 0), { color: C, size: 8, secs: 0.44, stick: 1.4 }));
    after(560, () => { shake(0.07); can('burst', sky, { color: C, size: 4.4, secs: 0.8 }); can('ring', up1(sky, 0, 0.06, 0), { color: C, size: 6.5, secs: 0.5, flat: true }); can('ring', up1(sky, 0, 0.06, 0), { color: H, size: 4, secs: 0.4, flat: true }); can('splash', sky, { color: H, size: 4, secs: 0.6 }); snd('boom', 1, 0.9); snd('quake', 0.6, 1); });
  }
}

export const bow = {
  id: 'bow',
  line: {
    id: 'bow', name: '활', color: '#6ff0b8', deep: '#17694a',
    jobs: ['궁객', '궁호', '궁왕', '궁제', '궁존', '궁신'],
    say: ['가장 멀리서 줄지은 적을 꿰뚫는다', '하늘로 쏜 화살을 비처럼 내린다', '매의 눈으로 겨누고 빠르게 쏜다', '표식을 남기고 화살을 몰아 쏜다', '달빛 화살로 적을 끝까지 쫓는다', '하늘을 메운 화살을 한꺼번에 쏜다'],
    sk: SK,
  },
  tint: TINT, noun: '활', tail: '궁', kind: 'bow',
  // 풀빛과 흰색에서 시작해요. 전직할수록 짙은 숲빛에 금빛 테가 붙고, 마지막은 흰 옷에 맑은 초록빛이에요
  coat: [
    { robe: '#6fae6a', robe2: '#f2f5e6', sash: '#3f6b3c' },
    { robe: '#f2f6ea', robe2: '#4f9a62', sash: '#2f6b45', cloak: '#5fae74' },
    { robe: '#2f7a4c', robe2: '#e6f0c8', sash: '#c4f27a', cloak: '#1f5636', trim: '#d8e88a', pads: '#4f8f4a' },
    { robe: '#17503f', robe2: '#8fe8d4', sash: '#e8d27a', cloak: '#0f3a30', trim: '#8ff0dc', pads: '#2f8a74', wide: true },
    { robe: '#0f2c20', robe2: '#5fd07a', sash: '#ffe08a', cloak: '#17452c', trim: '#a8ffb8', pads: '#3a8a4a', wide: true },
    { robe: '#fbfff8', robe2: '#6ff0b8', sash: '#ffe9a0', cloak: '#c8ffe4', trim: '#ffffff', pads: '#8ff5c8', wide: true },
  ],
  hat: 6, // 댓잎 삿갓. 연둣빛이에요
  style: { from: 7, gap: 5.4, every: 0.66, dmg: 0.95 },
  basic, acts, grow, fin, show, omen,
  role: { boPierce: '관통', boFan: '부챗살', boRapid: '연사', boBounce: '연쇄', boSeek: '추적', boTrio: '관통', boShower: '화살비', boCircle: '사방', boBomb: '폭발', boWard: '장판', boAim: '화살비', boTwist: '회오리', boRetreat: '후퇴', boTrap: '속박', boHawk: '강화', boMark: '표식', boRope: '모으기', boClone: '분신', boTitan: '관통', boSky: '낙하', boMeteor: '낙하', boGatling: '연사', boMoon: '낙하', boArmada: '관통', boHail: '낙하', boRose: '사방', boComet: '낙하' },
  // 노린 자리에 내리는 화살비는 멀리서도 닿으니 무리를 기다리지 않고 바로 써요. 그래서 여기에 적지 않아요
  kin: { boCircle: 'nova', boWard: 'ground', boHawk: 'rage', boMark: 'curse', boRope: 'pull' },
  look: { boPierce: 'lance', boFan: 'knives', boRapid: 'knives', boBounce: 'bounce', boSeek: 'bounce', boTrio: 'lance', boShower: 'rain', boCircle: 'burst', boBomb: 'bomb', boWard: 'ground', boAim: 'rain', boTwist: 'pull', boRetreat: 'dash', boTrap: 'bomb', boHawk: 'rage', boMark: 'knives', boRope: 'pull', boClone: 'knives', boTitan: 'lance', boSky: 'rain', boMeteor: 'sky', boGatling: 'knives', boMoon: 'sky', boArmada: 'rain', boHail: 'rain', boRose: 'burst', boComet: 'sky' },
};
