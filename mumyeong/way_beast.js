// 소환의 길. 고리 달린 석장과 부적으로 영물을 불러요. 백호, 주작, 현무, 청룡과 늑대 영혼이 곁에서 같이 물고 할퀴고 태워요. 환생해서 여는 캐릭터예요.
// mu.js, field.js, data.js는 가져오지 않아요(돌고 도는 import가 돼요). 맨 아래의 beast 하나에 다 들어 있어요:
//   line 스킬 표, tint 빛깔, coat와 hat 차림, style과 basic 기본 공격, acts 기술 함수, grow 최고 레벨에서 커지는 것, fin 최고 레벨의 마무리, show 고르는 화면의 시범, omen 전직 연출
//   role 스킬 창에 보이는 갈래, kin 자동 사냥이 그 기술을 무엇처럼 다룰지, look 전직 연출에서 빌려 쓰는 그림
import { view, TAU, clamp, rnd } from './core.js';

const NONE = {};
// 전직 단계마다 혼불의 빛깔. TINT가 자줏빛 기운, PALE이 부적의 노란빛이에요
const TINT = ['#c79bff', '#d68aff', '#b98cff', '#e886f4', '#a98aff', '#f0d8ff'];
const PALE = ['#ffe27a', '#ffd95a', '#ffeb9a', '#ffd24a', '#fff0a0', '#ffc93a'];
// 영물마다의 빛깔 [몸, 밝은 결]
const KIN = { tiger: ['#ffe9a8', '#fffaf0'], bird: ['#ff6a3c', '#ffc46a'], turtle: ['#3fd6b8', '#c4fff0'], dragon: ['#5aa8ff', '#d8ecff'], wolf: ['#b27cff', '#e8d6ff'] };
// 기본 공격. dart 던지는 부적, mate 함께 달려드는 영물, wide 부적이 터지는 반지름(m), size 영물의 크기, set 번갈아 나오는 영물. bite는 영물의 이빨이, more는 곁에서 휩쓸린 적이 받는 몫
const HIT = {
  dart: [1, 1, 2, 2, 3, 4], mate: [1, 1, 1, 2, 2, 3], wide: [1.4, 1.6, 1.9, 2.2, 2.6, 3.1], size: [0.68, 0.76, 0.84, 0.92, 1, 1.12], bite: 0.4, more: 0.5,
  set: [['wolf'], ['wolf', 'tiger'], ['wolf', 'tiger', 'bird'], ['tiger', 'bird', 'wolf', 'turtle'], ['dragon', 'tiger', 'bird', 'wolf', 'turtle'], ['dragon', 'bird', 'tiger', 'turtle', 'wolf']],
};

// ───────── 그림: 모두 40 x 24 칸 ─────────
const P = (v) => `${Math.round(v * 100)}%`;
const I = (d, w = 2.6) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const D = (d, w = 1.5) => `<path d="${d}" fill="none" stroke="#17110c" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`; // 바탕색으로 그은 줄
const G = (d) => `<path d="${d}" fill="currentColor"/>`, O = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor"/>`, K = (d) => `<path d="${d}" fill="#17110c"/>`; // K는 바탕색으로 파낸 자리
const E = (rx, ry, w = 2, y = 12) => `<ellipse cx="20" cy="${y}" rx="${rx}" ry="${ry}" fill="none" stroke="currentColor" stroke-width="${w}"/>`;
const put = (g, x, y, a = 0, k = 1) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${k})">${g}</g>`, back = (g, x, y, k = 1) => `<g transform="matrix(${-k} 0 0 ${k} ${x} ${y})">${g}</g>`; // back은 왼쪽을 보게 뒤집은 것
const all = (g, list) => list.map(([x, y, k = 1, a = 0]) => put(g, x, y, a, k)).join('');
const paper = G('M-5 -9.5H5V9.5H-5z') + D('M-2.6 -6.2h5.2M0 -6.2V5.8M-2.8 -1.6h5.6M-2.2 3L0 5.8 2.2 3'); // 부적 한 장
const wolf = G('M-11 7Q-10 -1 -4 -4L-5 -10.5 0 -6 3 -11 5 -4.5 12 0 11 3.5 5 4 1 9 -4 6z') + K('M2.5 -2.5l3.6 1.5 -3.6 .8z') + D('M6 1.8h4.6', 1.2);
const tiger = G('M-9.5 -10l5 2.2Q0 -9.2 4.5 -7.8L9.5 -10 9 -3.5Q10.5 3 6.5 7 3.5 10.5 0 10.5T-6.5 7Q-10.5 3 -9 -3.5z') + K('M-6 -1.2l4 1.2 -3.6 1.6zM6 -1.2l-4 1.2 3.6 1.6zM-1.8 4h3.6L0 6z') + D('M0 -7.5v3.5M-3 -7v2.2M3 -7v2.2M-8.5 3l3 .4M8.5 3l-3 .4', 1.3);
const bird = G('M0 4Q-6 -3 -18 -6 -14 1 -6.5 4 -9 7 -11 11 -4 10 0 6 4 10 11 11 9 7 6.5 4 14 1 18 -6 6 -3 0 4z') + G('M-2.8 -.5Q-3 -6 1 -6.5L5 -5 2.5 -3.2Q3 1 0 5z');
const turtle = G('M-11.5 4.5Q-11 -8 0 -8T11.5 4.5z') + G('M11 .5Q17 -3.5 18 .8 17.5 4.5 11 4.5z') + I('M-7 6v2.5M6.5 6v2.5', 3.2) + D('M-4 -3.2h8l3 3.6 -2.2 3.6h-9.6L-7 .4zM-4 -3.2L-6 -6M4 -3.2L6 -6M-7 .4h-3.6M7 .4h3.6', 1.2);
const drake = G('M-15 9Q-16 -4 -5 -6.5L-10 -11.5 0 -8Q7 -8 13 -3.5L12 0 5 .5 11 4 7.5 7.5 -1 5.5 -5 10z') + K('M1 -4.2h3.4v1.8h-3.4z') + I('M-1 -7Q-6 -12 -14 -10', 1.8);
const claws = I('M-6 -10Q-1 -2 -7 10M1 -11Q6 -1 0 11M8 -10Q13 -1 7 10', 3.2), flame = G('M.5 -8.5Q5.5 -3.5 5.5 1.5 5.5 7.5 0 7.5 -5.5 7.5 -5.5 2 -5.5 -1.5 -2.5 -4 -2 -1.5 -.5 -1 1.5 -4.5 .5 -8.5z');
const ART = {
  영부탄: put(paper, 9, 13, -14, 0.86) + put(flame, 24, 7.5, 60, 0.72) + put(flame, 33, 17, 70, 0.86) + I('M16 13l4 -2.5M17 18h7', 2),
  쌍랑교: put(wolf, 10.5, 12, 0, 0.9) + back(wolf, 29.5, 12, 0.9),
  군작비: all(bird, [[9, 7, 0.46, -10], [22, 13, 0.6, 6], [33, 5, 0.4, -6], [34, 19, 0.36, 8]]) + I('M2 17h8M5 22h11', 1.8),
  호영조: put(claws, 27, 12, 14, 0.95) + put(tiger, 9.5, 12, 0, 0.74),
  회령부: put(paper, 33, 7, 24, 0.62) + I('M2 21L10 6l8 13 9 -11', 2.4) + O(10, 5, 2.6) + O(18, 20, 2.6) + O(2.5, 21, 2),
  소룡관: put(drake, 26, 12, 0, 0.8) + I('M1 8h9M3 13h8M1 18h11', 2.2),

  무갑진: put(turtle, 19, 9.5, 0, 0.9) + I('M4 19q16 6 32 0M1 14.5q.5 3 3 4.5M39 14.5q-.5 3 -3 4.5', 2.2),
  부령진: E(18.5, 10.8, 1.8) + E(13, 7, 1.4) + put(paper, 20, 12, 0, 0.78) + O(3, 12, 2.2) + O(37, 12, 2.2) + O(11, 3, 1.9) + O(29, 3, 1.9) + O(11, 21, 1.9) + O(29, 21, 1.9),
  작염우: put(bird, 20, 7, 0, 0.82) + all(flame, [[6, 18.5, 0.5], [15, 20, 0.42], [25, 19.5, 0.46], [34.5, 18, 0.52]]),
  환부무: E(16, 8.5, 1.6) + all(paper, [[20, 5, 0.42], [35, 11, 0.42, 20], [28, 19, 0.42, 40], [12, 19, 0.42, -40], [5, 11, 0.42, -20]]) + O(20, 12, 3),
  군랑습: put(wolf, 9, 6, 0, 0.56) + back(wolf, 31, 6, 0.56) + put(wolf, 9, 18.5, 0, 0.56) + back(wolf, 31, 18.5, 0.56) + O(20, 12, 2.6),
  호소파: put(tiger, 11, 12, 0, 0.98) + I('M24 7q3 5 0 10M29 4q5 8 0 16M34.5 1.5q7 10.5 0 21', 2.4),

  소랑부: put(paper, 8.5, 12, 0, 0.95) + put(wolf, 27, 12, 0, 0.98),
  인령부: put(paper, 20, 12, 0, 0.74) + I('M2 3l7 4M38 3l-7 4M2 21l7 -4M38 21l-7 -4', 2.2) + G('M13 9.5l-6 .2 2.8 -4.6zM27 9.5l6 .2 -2.8 -4.6zM13 14.5l-6 -.2 2.8 4.6zM27 14.5l6 -.2 -2.8 4.6z'),
  무령갑: G('M20 .5l11.5 6v11L20 23.5 8.5 17.5v-11z') + D('M20 6l6 3.2v5.6L20 18l-6 -3.2V9.2zM20 6V.5M26 9.2l5.5 -2.7M26 14.8l5.5 2.7M20 18v5.5M14 14.8l-5.5 2.7M14 9.2L8.5 6.5', 1.4) + I('M4 6v12M36 6v12', 2.2),
  쌍령소: put(tiger, 10.5, 12.5, 0, 0.92) + put(bird, 29, 11.5, -8, 0.6) + I('M21 3v18', 1.6),
  흡령부: put(paper, 8, 12, 0, 0.9) + I('M38 4q-10 -2 -13 4t-9 3M39 12q-9 1 -12 1.5t-11 -.5M38 20q-10 2 -13 -3t-9 -2.5', 2.2) + O(37, 4, 2.6) + O(38, 12, 2.6) + O(37, 20, 2.6),
  사령소환: put(tiger, 8, 6.5, 0, 0.52) + put(bird, 31, 6, 0, 0.46) + put(turtle, 8, 18, 0, 0.5) + put(drake, 32, 18, 0, 0.5) + put(paper, 20, 12, 0, 0.72),

  청룡횡천: put(drake, 28, 9, 0, 0.92) + I('M1 21q7 -10 13 -4t12 1 13 0M3 7q5 -4 9 -1', 2.6),
  백호압산: put(tiger, 20, 8.5, 0, 0.86) + I('M2 22.5l8 -3.5 5 3 5 -3 5 3 5 -3 8 3.5M4 4l3 7M36 4l-3 7', 2.2),
  주작염천: put(bird, 20, 9, 0, 1.06) + O(20, 3, 1.4) + all(flame, [[4, 17, 0.62], [12, 20.5, 0.44], [28, 20.5, 0.44], [36, 17, 0.62]]),
  현무진악: put(turtle, 19, 8, 0, 1) + I('M20 18v5M12 18.5l-6 4M28 18.5l6 4M3 16l-2 3M37 16l2 3', 2.4),
  군령답파: put(tiger, 32, 8, 0, 0.6) + put(wolf, 17, 6, 0, 0.56) + put(wolf, 20, 18, 0, 0.62) + put(drake, 5, 14, 0, 0.4) + I('M27 22h11M1 4h7M1 22h9', 1.8),
  사령귀일: put(tiger, 20, 5, 0, 0.44) + put(turtle, 19.5, 20, 0, 0.42) + back(bird, 34, 12, 0.38) + put(drake, 6.5, 12.5, 0, 0.42) + O(20, 12.6, 3) + I('M13 12.6h2M25 12.6h2', 1.8),
};

// ───────── 스킬 표: 칸 넷 x 전직 단계 여섯 ─────────
// n: k 한 번의 피해(공격력에 곱해요), hits 횟수, r 써도 되는 거리, wide 폭이나 반지름, long 길이(모두 m), count 영물이나 부적의 수, secs 이어지는 초, tall 영물의 크기, kin 부르는 영물, c 빛깔(없으면 단계의 자줏빛)
const hit = (p, n) => `피해 ${P(n.k * (n.hits || 1) * p)}`, jolt = (p, n) => `${hit(p, n)}, 기절 ${n.stun}초`;
const call = (p, n) => `공격력 +${P(n.atk * p)}, 공격 속도 +${P(n.haste)}, 영물 피해 ${P(n.k * p)}`, guard = (p, n) => `받는 피해 -${P(n.cut)}, 공격력 +${P(n.atk * p)}`;
const T1 = KIN.tiger[0], B1 = KIN.bird[0], U1 = KIN.turtle[0], D1 = KIN.dragon[0], W1 = KIN.wolf[0];
const SK = [
  [ // 1 자주 쓰는 것
    { name: '영부탄', act: 'beCharm', cool: 5, n: { k: 0.54, hits: 5, r: 5.8, wide: 1.3 }, say: '부적 불덩이 5개 던지기', val: hit },
    { name: '쌍랑교', act: 'beBite', cool: 5.5, n: { k: 1.45, hits: 4, r: 5.4, wide: 1.6, count: 2, tall: 1, c: W1 }, say: '늑대들이 달려들어 4번 물기', val: hit },
    { name: '군작비', act: 'beFlock', cool: 6, n: { k: 0.86, hits: 10, r: 6, wide: 1.4, count: 1, c: B1 }, say: '불새 떼가 10번 내리꽂히기', val: hit },
    { name: '호영조', act: 'beClaw', cool: 6, n: { k: 4.8, hits: 3, r: 5, long: 6, wide: 3.4, tall: 1.4, c: T1 }, say: '호랑이 발톱으로 3번 할퀴기', val: hit },
    { name: '회령부', act: 'beSkip', cool: 6.5, n: { k: 2.45, hits: 9, r: 6.4, wide: 1.2 }, say: '적 사이를 튕기는 부적 던지기', val: hit },
    { name: '소룡관', act: 'beDrake', cool: 7, n: { k: 5.2, hits: 6, r: 6.6, long: 10, wide: 2.8, tall: 1.5, c: D1 }, say: '청룡이 오가며 6번 꿰뚫기', val: hit },
  ],
  [ // 2 넓게 쓰는 것
    { name: '무갑진', act: 'beShell', cool: 7, n: { k: 1.05, hits: 2, r: 4, wide: 4.4, count: 6, tall: 1.3, c: U1 }, say: '현무의 등껍질로 땅 울리기', val: hit },
    { name: '부령진', act: 'beSeal', cool: 8, n: { k: 0.5, hits: 10, r: 4.4, wide: 4.8, count: 6, secs: 5 }, say: '부적 결계로 5초 동안 태우기', val: hit },
    { name: '작염우', act: 'beEmber', cool: 9, n: { k: 0.9, hits: 12, r: 5, wide: 5.4, side: 1.4, tall: 1.5, c: B1 }, say: '주작이 불비를 12번 쏟기', val: hit },
    { name: '환부무', act: 'beRound', cool: 9, n: { k: 1.2, hits: 15, r: 4.4, wide: 4.6, count: 8, secs: 6, skin: 'orb' }, say: '부적을 6초 동안 두르기', val: hit },
    { name: '군랑습', act: 'bePack', cool: 9.5, n: { k: 5.2, hits: 5, r: 4.8, wide: 5.6, count: 5, tall: 1.15, c: W1 }, say: '늑대 떼가 사방에서 5번 덮치기', val: hit },
    { name: '호소파', act: 'beRoar', cool: 10, n: { k: 10.4, hits: 4, r: 5, wide: 6.4, stun: 0.6, tall: 2.6, c: T1 }, say: '호랑이 포효로 4번 뒤흔들기', val: jolt },
  ],
  [ // 3 특별한 것
    { name: '소랑부', act: 'beKin', cool: 14, n: { k: 0.45, r: 6.5, wide: 1.4, secs: 8, atk: 0.15, haste: 0.15, kin: ['wolf'], c: W1 }, say: '늑대를 불러 8초 함께 싸우기', val: call },
    { name: '인령부', act: 'beGather', cool: 11, n: { k: 1.1, hits: 4, r: 6, wide: 5.6, count: 9, stun: 1 }, say: '부적으로 적을 한데 끌어모으기', val: jolt },
    { name: '무령갑', act: 'beGuard', cool: 16, n: { k: 0.4, r: 6, wide: 3.8, secs: 8, atk: 0.25, haste: 0.1, cut: 0.3, count: 3, c: U1 }, say: '8초 동안 현무의 갑옷 두르기', val: guard },
    { name: '쌍령소', act: 'beKin', cool: 16, n: { k: 0.9, r: 7, wide: 1.8, secs: 9, atk: 0.3, haste: 0.3, kin: ['tiger', 'bird'], c: T1 }, say: '백호와 주작 불러 함께 싸우기', val: call },
    { name: '흡령부', act: 'beDrain', cool: 12, n: { k: 7.5, hits: 2, r: 5.4, wide: 6, count: 8, heal: 0.25 }, say: '혼을 빨아 체력 25% 채우기', val: (p, n) => `${hit(p, n)}, 체력 ${P(n.heal)} 회복` },
    { name: '사령소환', act: 'beKin', cool: 17, n: { k: 1.05, r: 7.5, wide: 2.2, secs: 9, atk: 0.42, haste: 0.4, kin: ['tiger', 'bird', 'turtle', 'dragon'] }, say: '네 영물을 불러 함께 싸우기', val: call },
  ],
  [ // 4 필살기
    { name: '청룡횡천', act: 'beWyrm', cool: 18, n: { k: 1.15, hits: 8, r: 6, wide: 5, long: 11, tall: 2.2, c: D1 }, say: '거대한 청룡으로 휩쓸기', val: hit },
    { name: '백호압산', act: 'bePounce', cool: 18, n: { k: 7.8, hits: 2, r: 6, wide: 5.2, count: 1, tall: 3.2, skin: 'orb', c: T1 }, say: '거대한 백호가 내리덮치기', val: hit },
    { name: '주작염천', act: 'bePhoenix', cool: 19.5, n: { k: 2, hits: 14, r: 6, wide: 6, side: 1.7, tall: 3.2, c: B1 }, say: '주작이 하늘을 덮고 불비 쏟기', val: hit },
    { name: '현무진악', act: 'beTurtle', cool: 20, n: { k: 10, hits: 4, r: 6, wide: 6.4, count: 1, stun: 1, tall: 3.8, skin: 'orb', c: U1 }, say: '거대한 현무를 떨어뜨리기', val: jolt },
    { name: '군령답파', act: 'beStampede', cool: 20, n: { k: 5.7, hits: 10, r: 6.5, long: 12, wide: 6, tall: 1.6 }, say: '영물 떼가 앞을 10번 짓밟기', val: hit },
    { name: '사령귀일', act: 'beFour', cool: 21, n: { k: 18, hits: 5, r: 7, wide: 7, tall: 2.8, skin: 'orb' }, say: '네 영물이 사방에서 덮치기', val: hit },
  ],
];
for (const row of SK) row.forEach((m, job) => { m.n.c = m.n.c || TINT[job]; m.icon = ART[m.name]; });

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
  const ringAt = (g, color, size, secs = 0.35) => F.fx('ring', at(g.x, g.y + 0.06, g.z), { color, size, secs, flat: true });
  const spot = (x, z, h = 0) => at(x, F.ground(x, z) + h, z);                                    // 그 자리의 땅에서 h만큼 위
  const off = (a, r, h = 0, c = F.me) => spot(c.x + Math.sin(a) * r, c.z + Math.cos(a) * r, h); // c에서 a 쪽으로 r미터
  const by = (d, s, h = 0) => { const m = F.me, sx = Math.sin(m.yaw), cz = Math.cos(m.yaw); return spot(m.x + sx * d + cz * s, m.z + cz * d - sx * s, h); }; // 주인공의 앞으로 d, 옆으로 s
  const mid = (o, k = 0.6) => at(o.x, o.y + o.fig.height * k, o.z), foot = (o) => at(o.x, o.y, o.z);
  const tip = (d = 0.8, h = 1.5) => { const m = F.me; return at(m.x + Math.sin(m.yaw) * d, m.y + h, m.z + Math.cos(m.yaw) * d); }; // 치켜든 석장의 고리
  const face = (f, r) => { const m = F.me, o = F.keep(f, r); if (o) m.yaw = F.toward(m, o); return o; };
  const pack = (r, max, f) => F.around(r, max, live(f) && F.gapOf(f, F.me) < r + 1 ? f : null).filter(live); // 곁의 적을 가까운 차례로
  const aim = (f, r, d = 3) => { const o = face(f, r); return o ? spot(o.x, o.z) : off(F.me.yaw, d); };       // 노린 적의 자리. 없으면 앞쪽
  const flash = (color, k, secs = 0.1) => { F.fx('vignette', color, k); F.later(secs, () => F.fx('vignette', color, 0), true); }; // 화면 가장자리가 물들어요. 꺼지는 것은 꼭 불러요

  // 영물 하나가 from에서 to로 달려들어요. 빛깔은 영물마다 정해져 있어요
  const leap = (kind, from, to, size = 1, secs = 0.22, stay = 0.15, color = KIN[kind][0]) => F.fx('beast', from, to, { kind, secs, size, color, stay });
  const stamp = (g, r, color, secs = 0.8, spin = 0.6) => F.fx('seal', g, { kind: 'charm', r, secs, color, spin }); // 바닥의 부적 문양
  const quake = (g, r, color, secs = 0.7) => F.fx('seal', g, { kind: 'quake', r, secs, color, spin: 0 });          // 갈라진 땅
  // 위아래에서 맞물리는 이빨
  function fang(g, color, size = 1.7) { F.fx('slash', up(g, 0.22), { angle: -0.55, size, color, secs: 0.2, width: 1.3 }); if (!view.low) F.fx('slash', up(g, -0.18), { angle: 3.7, size, color, secs: 0.2, width: 1.3 }); }
  // 나란한 발톱 자국 셋
  function claw(g, angle, color, size = 2.4) { const m = view.low ? 0 : 1; for (let j = -m; j <= m; j++) F.fx('slash', at(g.x + j * size * 0.17, g.y + j * size * 0.05, g.z), { angle, size: size * (j ? 0.82 : 1), color, secs: 0.26, width: 1.5 }); }
  // 등껍질 조각이 둘레로 밀려 나가요
  function plates(g, r, color, n = 6, a0 = 0) { const m = half(n); for (let j = 0; j < m; j++) F.fx('crescent', up(g, 0.55), a0 + (j * TAU) / m, { long: r * 0.85, secs: 0.38, color, size: (r * 3.4) / m }); }
  // 불씨가 떨어진 자리
  function flare(g, r, color, hot) { F.fx('splash', g, { color, size: r * 1.7, secs: 0.45 }); F.fx('spark', up(g, 0.35), { n: 7, color: hot, power: 1 }); }

  // (x, z)에서 yaw 쪽으로 long미터, 폭 wide인 줄에 걸친 적을 가까운 차례로. seen에 든 적은 빼요
  function row(x, z, yaw, long, wide, seen) {
    const sx = Math.sin(yaw), cz = Math.cos(yaw), list = [];
    for (const e of F.foes) { if (!live(e) || (seen && seen.has(e))) continue; const dx = e.x - x, dz = e.z - z, u = dx * sx + dz * cz; if (u > -0.3 && u < long + 0.4 && Math.abs(dx * cz - dz * sx) < wide * 0.5 + 0.35) list.push({ e, u }); }
    return list.sort((a, b) => a.u - b.u).map((q) => q.e);
  }
  const near = (c, r) => F.foes.filter((e) => live(e) && F.gapOf(e, c) < r).sort((a, b) => F.gapOf(a, c) - F.gapOf(b, c)); // c 둘레의 적
  // 여럿을 한 번에 맞혀요. 첫째만 크게 그리고 넷째부터는 조용해요. o: big, clip, stun, push 밀어내는 거리(m), a 미는 각(없으면 from에서 바깥으로)
  function smite(list, k, color, o = NONE) {
    let i = 0;
    for (const e of list) {
      if (!live(e)) continue; const first = i === 0; if (i < 4) F.fx('impact', mid(e), { color, size: first ? 2 : 1.4 });
      F.strike(e, F.roll(k), { main: first, big: first && !!o.big, quiet: i > 2, clip: o.clip, stun: o.stun || 0, color }); i++;
      if (!o.push || !live(e) || e.boss) continue;
      const w = o.push * (e.big ? 0.4 : 1), d = o.from ? Math.max(0.4, F.gapOf(e, o.from)) : 1; F.shove(e, (o.from ? (e.x - o.from.x) / d : Math.sin(o.a || 0)) * w, (o.from ? (e.z - o.from.z) / d : Math.cos(o.a || 0)) * w);
    }
    return i;
  }
  const blast = (c, r, k, color, o = NONE) => smite(near(c, r), k, color, { ...o, from: c }); // c 둘레의 적을 한꺼번에
  // 적 하나와 그 곁. 곁의 적은 more만큼(보통 절반) 맞아요
  function pop(o, g, r, k, color, opt = NONE) {
    if (live(o)) F.strike(o, F.roll(k), { main: opt.main !== false, big: !!opt.big, quiet: !!opt.quiet, clip: opt.clip, stun: opt.stun || 0, color });
    if (r > 0) for (const e of F.foes.slice()) if (e !== o && live(e) && F.gapOf(e, g) < r) F.strike(e, F.roll(k * (opt.more || 0.5)), { quiet: true, color });
  }
  // 영물이 문 자리의 그림. 영물마다 달라요
  function mark(kind, g, size = 1) {
    const [c, h] = KIN[kind], b = up(g, 0.85);
    if (kind === 'wolf') fang(b, h, 1.6 * size);
    else if (kind === 'tiger') claw(b, -1.05, h, 2 * size);
    else if (kind === 'bird') flare(g, 0.95 * size, c, h);
    else if (kind === 'turtle') { ringAt(g, c, 3.2 * size, 0.36); F.fx('dust', g, { n: 5, size: 0.9 * size }); }
    else { F.fx('splash', g, { color: c, size: 1.9 * size, secs: 0.4 }); F.fx('impact', b, { color: h, size: 1.9 * size }); }
  }
  const CRY = { wolf: ['swing', 1.25], tiger: ['swingBig', 1], bird: ['throw', 0.8], turtle: ['quake', 1.4], dragon: ['zap', 0.75] };
  const cry = (kind, gain = 0.4) => { const [name, rate] = CRY[kind]; F.snd(name, { gain, rate: rate * rnd(0.95, 1.06) }); };
  // 큰 것이 떨어진 자리
  function crash(g, r, color, hot, hard = 1) {
    quake(g, r * 0.9, color, 1); ringAt(g, color, r * 2.2, 0.5); ringAt(g, hot, r * 1.3, 0.34); F.fx('burst', g, { color, size: r * 0.9, secs: 0.6 }); F.fx('dust', g, { n: 12, size: 1.5 }); F.fx('spark', up(g, 0.4), { n: 14, color: hot, power: 1.4 });
    F.shake(Math.min(0.06, 0.036 * hard)); F.snd('boom', { gain: Math.min(1, 0.65 * hard) }); F.snd('quake', { gain: Math.min(0.9, 0.45 * hard) });
  }
  return { ink, pale, when, ringAt, spot, off, by, mid, foot, tip, face, pack, aim, flash, leap, stamp, quake, fang, claw, plates, flare, row, near, smite, blast, pop, mark, cry, crash };
}

// ───────── 기본 공격: 석장을 내밀어 부적을 던지면, 곁에서 영물이 튀어나와 같은 적을 물어요. 네 번째에는 석장을 치켜들고 더 큰 영물을 불러요 ─────────
let beats = 0;
function basic(F, f, T) {
  const { ink, pale, ringAt, spot, by, mid, tip, pack, leap, stamp, mark } = tools(F), j = clamp(F.job, 0, 5), C = ink(), H = pale(), grand = ++beats % 4 === 0, wind = 0.13, fly = 0.12, q = F.roll(T.dmg), b = q.dmg * HIT.bite, part = (k) => ({ dmg: q.dmg * k, crit: false });
  const give = (v) => { f.due = Math.max(0, f.due - v); }; f.due += q.dmg + b; // 부적과 이빨을 따로 세고, 닿을 때마다 덜어요
  F.me.fig.play(grand ? 'call' : 'thrust', { wind, hold: 0.06 }); F.snd('throw', { gain: 0.42, rate: rnd(1.05, 1.2) });
  F.later(wind, () => {
    const o = F.ok() && F.keep(f, T.from + 1.4); if (!live(o)) { give(q.dmg + b); return; }
    const me = F.me, set = HIT.set[j], list = pack(T.from + 1, 5, o), N = HIT.dart[j], M = half(HIT.mate[j]), R = HIT.wide[j] * (grand ? 1.3 : 1), S = HIT.size[j] * (grand ? 1.45 : 1), A = tip(), from = (i) => at(A.x + rnd(-0.25, 0.25), A.y + (i ? rnd(-0.2, 0.5) : 0), A.z + rnd(-0.25, 0.25));
    for (let i = 0; i < N; i++) if (!view.low || i < 2) F.fx('dart', from(i), mid(list[i % list.length] || o), { secs: fly, color: i % 2 ? C : H, size: 1.5 + j * 0.14, off: 0.05 });
    const mates = []; for (let i = 0; i < M; i++) { const kind = set[(beats + i) % set.length], e = list[i % list.length] || o, s = (beats + i) % 2 ? 1 : -1, g = spot(e.x, e.z, kind === 'bird' ? 0.7 : 0); mates.push({ kind, e }); leap(kind, by(-0.2 - i * 0.3, s * (0.9 + i * 0.35), kind === 'bird' ? 1.9 : 0), g, S, 0.19, 0.12); }
    F.later(fly, () => { // 부적이 터져요
      give(q.dmg); if (!F.ok() || !live(o)) return; const g = spot(o.x, o.z), seen = new Set([o]);
      F.fx('impact', mid(o), { color: C, size: 1.5 + j * 0.14 }); F.fx('spark', mid(o), { n: 4 + j, color: H, power: 0.8 }); if (j > 1 || grand) ringAt(g, grand ? H : C, R * 1.9, 0.3); if (grand) { stamp(g, R, H, 0.6, 1.4); F.shake(0.008 + j * 0.002); }
      F.strike(o, q, { main: true, big: grand, color: C });
      for (const e of [...list.slice(0, N), ...F.foes]) if (!seen.has(e) && live(e) && (F.gapOf(e, g) < R || list.indexOf(e) > -1 && list.indexOf(e) < N)) { seen.add(e); F.strike(e, part(HIT.more), { quiet: true, color: C }); }
    });
    F.later(0.21, () => { // 영물이 물어요
      give(b); if (!F.ok()) return;
      mates.forEach(({ kind, e }, i) => { if (!live(e)) return; mark(kind, spot(e.x, e.z), 0.8 + S * 0.35); F.strike(e, part(HIT.bite), { quiet: i > 0, clip: F.flip(beats + i), color: KIN[kind][0] }); });
    });
  });
}

// ───────── 기술 함수: (노린 적, 숫자, 세기) => 동작이 걸리는 초 ─────────
const SIDE = [-1, 1, -1.9, 1.9, 2.7]; // 곁에 서는 영물의 자리
const acts = (F) => {
  const { ink, pale, when, ringAt, spot, off, by, mid, foot, tip, face, pack, aim, flash, leap, stamp, quake, fang, claw, plates, flare, row, near, smite, blast, pop, mark, cry, crash } = tools(F);
  const halt = {}, stopOf = (key) => { const h = halt[key]; halt[key] = null; if (h) h(); }; // 이어지는 기술을 다시 쓰면 앞의 것은 거둬요

  // 영부탄: 머리 위에 부채처럼 펼친 부적이 불덩이가 되어 차례로 날아가요. pair면 두 장씩 날아가요
  function beCharm(f, n, p) {
    const C = ink(n), H = pale(), N = n.hits, lead = 0.2, gap = 0.1, fly = 0.17; face(f, n.r + 1.5); F.me.fig.play('call', { wind: 0.16, hold: 0.1 + N * gap }); F.snd('whirl', { gain: 0.4, rate: 1.5 });
    const seat = (i, h = 0) => { const s = i - (N - 1) / 2; return by(-0.25, s * 0.55, 2.7 - Math.abs(s) * 0.22 + h); };
    for (let i = 0; i < N; i++) when(0.02 + i * 0.025, () => F.fx('glint', seat(i), { secs: lead + i * gap, size: 0.55, color: i % 2 ? C : H }));
    for (let i = 0; i < N; i++) when(lead + i * gap, () => {
      const list = pack(n.r + 1, 6, f), o = list[i % Math.max(1, list.length)], end = i === N - 1; if (!o) return; const g = spot(o.x, o.z);
      F.fx('dart', seat(i), mid(o), { secs: fly, color: i % 2 ? C : H, size: 2.3, off: 0 }); if (n.pair) F.fx('dart', seat(i, 0.6), up(g, 0.3), { secs: fly, color: C, size: 1.9, off: 0.3 }); F.snd('throw', { gain: 0.42, rate: 1.05 + i * 0.06 });
      when(fly, () => { flare(g, n.wide, C, H); F.fx('impact', mid(o), { color: H, size: end ? 2.4 : 1.7 }); if (n.pair || end) ringAt(g, C, n.wide * 2, 0.3); if (end) { stamp(g, n.wide * 1.1, H, 0.5, 1.6); F.shake(0.014); F.snd('boom', { gain: 0.4, rate: 1.4 }); } pop(o, g, n.wide, n.k * p, C, { big: end, clip: F.flip(i) }); });
    });
    return lead + N * gap + 0.12;
  }

  // 쌍랑교: 늑대 둘이 양옆에서 뛰어들어 물고, 지나쳤다가 돌아와 또 물어요. count가 둘보다 많으면 뒤따르는 늑대가 늘어요
  function beBite(f, n, p) {
    const C = ink(n), H = KIN.wolf[1], N = n.hits, gap = 0.17, more = half(Math.max(0, n.count - 2)); face(f, n.r + 1.5); F.me.fig.play('thrust', { wind: 0.12, hold: N * gap }); F.snd('roar', { gain: 0.25, rate: 1.7 }); for (const s of [-1.3, 1.3]) stamp(by(-0.2, s), 0.7, C, 0.5, 2);
    for (let i = 0; i < N; i++) when(0.08 + i * gap, (me) => {
      const o = F.keep(f, n.r + 2), s = i % 2 ? 1 : -1, end = i === N - 1; if (!o) return; const g = spot(o.x, o.z), a = F.toward(me, o);
      const A = i < 2 ? by(-0.3, s * 1.4) : off(a + s * 0.75, 2.8, 0, g), B = i < 2 ? off(a + s * 0.5, 1.2, 0, g) : off(a + Math.PI - s * 0.6, 1.2, 0, g); // 첫 번은 곁에서, 다음은 적의 뒤에서
      leap('wolf', A, B, n.tall, 0.2, end ? 0.3 : 0.1); for (let j = 0; j < more; j++) leap('wolf', off(a + s * (1.5 + j * 0.6), 3, 0, g), off(a - s * (1.6 - j * 0.6), 1, 0, g), n.tall * 0.8, 0.22, 0.1);
      when(0.11, () => { fang(mid(o), H, end ? 2.6 : 1.9); F.fx('impact', mid(o), { color: C, size: end ? 2.2 : 1.5 }); if (end) { ringAt(g, C, n.wide * 2.2, 0.3); F.shake(0.016); } cry('wolf', 0.45); pop(o, g, n.wide, n.k * p, C, { big: end, clip: F.flip(i) }); });
    });
    return 0.16 + N * gap;
  }

  // 군작비: 어깨 너머에서 떠오른 불새들이 차례로 내리꽂혀요. count는 한 번에 함께 나는 새의 수예요
  function beFlock(f, n, p) {
    const C = ink(n), H = KIN.bird[1], N = n.hits, gap = 0.075, fly = 0.24; face(f, n.r + 1.5); F.me.fig.play('call', { wind: 0.14, hold: N * gap }); F.snd('whirl', { gain: 0.45, rate: 1.3 }); F.fx('petals', by(-0.6, 0, 1), { n: 14, r: 1.8, secs: 0.9, color: H }); ringAt(F.me, C, 3, 0.4);
    for (let i = 0; i < N; i++) when(0.1 + i * gap, () => {
      const list = pack(n.r + 1, 7, f), o = list[i % Math.max(1, list.length)], s = (i % 2 ? 1 : -1) * (0.6 + (i % 5) * 0.45), end = i === N - 1; if (!o) return; const g = spot(o.x, o.z);
      if (!view.low || i % 2 === 0 || end) for (let j = 0; j < Math.min(3, n.count); j++) leap('bird', by(-1.2 - j * 0.5, s + j * 0.8, 2.2 + (i % 3) * 0.6 + j * 0.4), at(g.x, g.y + 0.6 + j * 0.3, g.z), end ? 1.3 : 0.62, fly, 0.06);
      if (i % 2 === 0) cry('bird', 0.34);
      when(fly, () => { if (i % 2 === 0 || end) flare(g, end ? 1.8 : 1, C, H); else F.fx('impact', mid(o), { color: H, size: 1.5 }); if (end) { ringAt(g, C, n.wide * 2.6, 0.35); F.snd('boom', { gain: 0.35, rate: 1.4 }); F.shake(0.014); } pop(o, g, n.wide, n.k * p, C, { big: end, main: i % 2 === 0, clip: F.flip(i) }); });
    });
    return 0.2 + N * gap + 0.12;
  }

  // 호영조: 등 뒤에서 뛰쳐나온 호랑이가 앞을 엇갈려 할퀴어요. 갈수록 커지고, 마지막에는 두 발로 할퀴어요. twin이면 두 마리예요
  function beClaw(f, n, p) {
    const C = ink(n), H = KIN.tiger[1], N = n.hits, gap = 0.26;
    for (let i = 0; i < N; i++) {
      const s = i % 2 ? 1 : -1, end = i === N - 1;
      when(i * gap, (me) => { if (i && !F.crowd(n.long + 1)) return; face(f, n.r + 1.5); me.fig.play(end ? 'thrust' : F.flip(i), { wind: 0.14, hold: 0.08 }); leap('tiger', by(-1.4, s * 1.1), by(n.long * 0.5, -s * 0.3), n.tall * (0.8 + i * 0.2), 0.2, end ? 0.4 : 0.14); if (n.twin) leap('tiger', by(-1, -s * 1.8), by(n.long * 0.6, s * 0.9), n.tall * 0.8, 0.22, 0.14); });
      when(0.16 + i * gap, (me) => {
        const list = row(me.x, me.z, me.yaw, n.long, n.wide), g = by(n.long * 0.45, 0, 0.95), S = 3 + i * 0.5; cry('tiger', end ? 0.8 : 0.55); if (end) F.snd('roar', { gain: 0.45, rate: 1.25 });
        claw(g, s < 0 ? -0.85 : -2.3, C, S); if (end) claw(up(g, 0.1), -2.3, H, S); F.fx('crescent', by(0.8, 0, 0.8), me.yaw, { long: n.long * 0.7, secs: 0.28, color: H, size: n.wide * 0.8 });
        ringAt(g, C, n.wide * (end ? 1.6 : 1.1), 0.3); if (end) quake(by(n.long * 0.45, 0), n.wide * 0.6, C, 0.6); F.fx('dust', by(n.long * 0.45, 0), { n: 6, size: 1 }); F.shake(end ? 0.03 : 0.014);
        smite(list, n.k * p, C, { big: end, push: end ? 1.1 : 0.3, a: me.yaw, clip: F.flip(i) });
      });
    }
    return 0.2 + N * gap;
  }

  // 회령부: 부적 한 장이 적에서 적으로 튕겨 다녀요. 튕길 때마다 다른 영물의 빛으로 바뀌어요. twin이면 두 장이 얽혀 날아요
  function beSkip(f, n, p) {
    const H = pale(), hue = [ink(n), T1, B1, U1, D1], N = n.hits, gap = 0.105, fly = 0.085, seen = new Map(), m0 = F.me; let last = null, from = null; face(f, n.r + 1.5); m0.fig.play('throw', { wind: 0.1, hold: 0.16 }); F.snd('throw', { gain: 0.6, rate: 0.95 });
    for (let i = 0; i < N; i++) when(0.1 + i * gap, () => {
      const A = from || tip(0.6, 1.2), list = pack(n.r + 1, 12, i ? null : f), rank = (e) => (e === last ? 50 : 0) + (seen.get(e) || 0) * 6 + Math.hypot(e.x - A.x, e.z - A.z), o = i ? list.sort((a, b) => rank(a) - rank(b))[0] : list[0]; if (!o) return; // 덜 맞은 가까운 적으로
      const c = hue[i % hue.length], g = spot(o.x, o.z), B = mid(o), end = i === N - 1; seen.set(o, (seen.get(o) || 0) + 1); last = o; from = B;
      F.fx('dart', A, B, { secs: fly, color: H, size: 2.4, off: 0 }); F.fx('flow', A, B, { n: 5, color: c, secs: 0.3 }); if (n.twin) F.fx('dart', up(A, 0.5), up(B, -0.3), { secs: fly, color: c, size: 1.9, off: 0.2 });
      when(fly, () => { F.fx('impact', B, { color: c, size: end ? 2.6 : 1.8 }); if (i % 2 === 0 || end) stamp(g, end ? 1.8 : 0.9, end ? H : c, 0.45, 2); if (n.twin) ringAt(g, c, n.wide * 2, 0.26); F.snd('zap', { gain: 0.26, rate: 1.1 + i * 0.06 }); if (end) F.shake(0.016); pop(o, g, n.wide, n.k * p, c, { big: end, clip: F.flip(i), more: 0.3 }); });
    });
    when(0.16 + N * gap, (me) => { if (from) F.fx('flow', from, me.fig.chest || up(me, 1.1), { n: 8, color: H, secs: 0.35 }); }); // 부적이 손으로 돌아와요
    return 0.18 + N * gap;
  }

  // 소룡관: 작은 청룡이 줄지은 적을 꿰뚫고 갔다가 되돌아와 또 꿰뚫고, 끝에는 하늘로 솟아요. twin이면 두 마리가 엇갈려요
  function beDrake(f, n, p) {
    const C = ink(n), H = KIN.dragon[1], N = n.hits, gap = 0.19, m0 = F.me; face(f, n.r + 1.5); m0.fig.play('thrust', { wind: 0.14, hold: N * gap }); F.snd('roar', { gain: 0.5, rate: 1.35 }); ringAt(m0, C, 3.4, 0.35); F.fx('splash', by(0.7, 0), { color: C, size: 2.2, secs: 0.4 });
    const yaw = m0.yaw, sx = Math.sin(yaw), cz = Math.cos(yaw), x = m0.x, z = m0.z, lane = (u, s, h) => spot(x + sx * u + cz * s, z + cz * u - sx * s, h);
    for (let i = 0; i < N; i++) when(0.12 + i * gap, () => {
      const out = i % 2 === 0, s = ((i % 3) - 1) * n.wide * 0.22, end = i === N - 1, A = lane(out ? 0.4 : n.long, s, 0.7), B = lane(out ? n.long : 0.6, -s, 0.7);
      leap('dragon', A, B, n.tall, gap + 0.05, end ? 0.3 : 0.04); if (n.twin) leap('dragon', lane(out ? n.long : 0.6, s + 1.1, 0.9), lane(out ? 0.4 : n.long, -s - 1.1, 0.9), n.tall * 0.75, gap + 0.05, 0.04);
      F.fx('lance', A, B, { color: H, size: 1.1, secs: gap }); cry('dragon', 0.4); F.shake(end ? 0.03 : 0.01);
      when(gap * 0.5, () => { smite(row(x, z, yaw, n.long, n.wide), n.k * p, C, { big: end, push: out ? 0.25 : -0.2, a: yaw, clip: F.flip(i) }); F.fx('splash', lane(n.long * 0.5, 0, 0.05), { color: C, size: n.wide * 0.9, secs: 0.36 }); });
      if (end) when(gap, () => { const g = lane(n.long * 0.6, 0, 0); leap('dragon', up(g, 0.3), up(g, 6), n.tall * 1.2, 0.35, 0.05); ringAt(g, C, n.wide * 2, 0.45); F.fx('burst', g, { color: H, size: 2.6, secs: 0.6 }); });
    });
    return 0.22 + N * gap;
  }

  // 무갑진: 하늘에서 떨어진 현무가 땅을 울려요. 등껍질 조각이 둘레로 밀려 나가며 적을 밀어요. count는 조각의 수예요
  function beShell(f, n, p) {
    const C = ink(n), H = KIN.turtle[1], N = n.hits, fall = 0.24, gap = 0.26; face(f, n.r + 1); F.me.fig.play('call', { wind: 0.2, hold: 0.2 + N * gap * 0.5 }); F.snd('swingBig', { gain: 0.5, rate: 0.75 }); const g0 = by(1.3, 0); stamp(g0, 1.5, C, 0.5); leap('turtle', up(g0, 4), g0, n.tall, fall, 0.3 + N * gap);
    for (let i = 0; i < N; i++) when(fall + i * gap, (me) => {
      const end = i === N - 1, R = n.wide * (end ? 1 : 0.7); plates(me, R, i % 2 ? H : C, n.count, me.yaw + i * 0.5); ringAt(me, C, R * 2.2, 0.42); ringAt(me, H, R * 1.3, 0.3); if (end) quake(spot(me.x, me.z), n.wide * 0.85, C, 0.7);
      F.fx('dust', g0, { n: 10, size: 1.3 }); F.snd('quake', { gain: 0.6, rate: 1.1 - i * 0.1 }); F.snd('boom', { gain: 0.4, rate: 1.2 }); F.shake(0.026); blast(me, n.wide + 0.2, n.k * p, C, { big: true, push: end ? 0.9 : 0.2, clip: F.flip(i) });
    });
    return fall + N * gap;
  }

  // 부령진: 바닥에 그린 부적 문양 위로 부적들이 떠서 돌며, 안에 든 적을 태우고 느리게 해요. count는 떠 있는 부적의 수예요
  let sealId = 0;
  function beSeal(f, n, p) {
    const C = ink(n), H = pale(), id = ++sealId, m0 = F.me, eye = spot(m0.x, m0.z), N = n.count, R = n.wide * 0.86, lead = 0.28, tick = (n.secs - lead) / n.hits; m0.fig.play('call', { wind: 0.2, hold: 0.25 }); F.snd('skill', { gain: 0.5, rate: 0.85 }); F.snd('whirl', { gain: 0.5, rate: 0.9 });
    if (halt.seal) stopOf('seal'); const ring = F.fx('orbit', eye, { kind: 'orb', n: half(N), r: R, y: 1.2, secs: n.secs, color: H, size: 0.8, spin: 0.9 }); halt.seal = () => { if (ring && ring.stop) ring.stop(); };
    stamp(eye, n.wide, C, n.secs, 0.35); if (!view.low) stamp(eye, n.wide * 0.5, H, n.secs, -0.7); ringAt(eye, H, n.wide * 2.2, 0.6);
    for (let i = 0; i < n.hits; i++) when(lead + i * tick, () => {
      if (id !== sealId) return; const list = near(eye, n.wide + 0.2), a0 = i * 0.45, end = i === n.hits - 1; list.slice(0, half(4)).forEach((e, j) => { F.fx('flow', off(a0 + (j * TAU) / 4, R, 1.2, eye), mid(e), { n: 5, color: H, secs: 0.24 }); if (j < 2) F.fx('splash', foot(e), { color: C, size: 1.2, secs: 0.34 }); });
      for (const e of list) e.cold = Math.max(e.cold || 0, 1); smite(list, n.k * p, C, { big: end, clip: F.flip(i) }); if (i % 2 === 0) { F.snd('zap', { gain: 0.24, rate: 0.9 + (i % 4) * 0.08 }); ringAt(eye, i % 4 ? H : C, n.wide * 1.9, 0.5); }
      if (end) { F.fx('burst', eye, { color: H, size: n.wide, secs: 0.6 }); ringAt(eye, C, n.wide * 2.4, 0.5); F.shake(0.018); }
    });
    return 0.44;
  }

  // 작염우: 주작이 머리 위를 가로질러 날며 불씨를 쏟아요. side는 불씨 하나가 터지는 반지름이에요
  function beEmber(f, n, p) {
    const C = ink(n), H = KIN.bird[1], N = n.hits, gap = clamp(1.1 / N, 0.06, 0.1), fall = 0.2, m0 = F.me, side = n.side || 1.4, T = n.tall || 1.5, passes = N > 9 ? 2 : 1; m0.fig.play('call', { wind: 0.18, hold: 0.2 + N * gap * 0.6 }); F.snd('whirl', { gain: 0.5, rate: 1.1 }); ringAt(m0, C, n.wide * 2, 0.7);
    for (let q = 0; q < passes; q++) when(0.05 + q * 0.5, (me) => { const a = me.yaw + 1.2 + q * 1.9; leap('bird', off(a, n.wide + 1.5, 4.6), off(a + Math.PI, n.wide + 1.5, 4.2), T, 0.7, 0.05); cry('bird', 0.6); });
    F.fx('petals', up(m0, 2.5), { n: 18, r: n.wide * 0.7, secs: 1.3, color: H });
    for (let i = 0; i < N; i++) when(0.2 + i * gap, () => {
      const list = pack(n.wide, 12, null), o = list.length ? list[i % list.length] : null, g = o ? spot(o.x + rnd(-0.25, 0.25), o.z + rnd(-0.25, 0.25)) : off(rnd(TAU), rnd(1, n.wide)), big = i % 4 === 3; F.fx('dart', at(g.x + rnd(-1.4, 1.4), g.y + 4.6, g.z + rnd(-0.8, 0.8)), up(g, 0.2), { secs: fall, color: i % 3 ? C : H, size: big ? 3.4 : 2.5, off: 0 });
      when(fall, () => { if (!view.low || i % 2 === 0) flare(g, side * (big ? 1.2 : 0.85), i % 3 ? C : H, H); if (big) { ringAt(g, C, side * 2.4, 0.3); F.shake(0.012); F.snd('boom', { gain: 0.32, rate: 1.4 }); } else if (i % 3 === 0) F.snd('hit', { gain: 0.3, rate: 0.8 }); pop(o, g, side, n.k * p, C, { big, main: i % 2 === 0, quiet: i % 3 > 0, clip: F.flip(i) }); });
    });
    return 0.36 + N * gap;
  }

  // 환부무: 부적들이 주인공을 따라다니며 둘레를 돌아요. 스친 적은 부적에 데어요. twin이면 안쪽에 거꾸로 도는 고리가 하나 더 있어요
  function beRound(f, n, p) {
    const C = ink(n), H = pale(), m0 = F.me, tick = n.secs / n.hits; let i = 0, a = 0; stopOf('round'); m0.fig.play('call', { wind: 0.16, hold: 0.26 }); F.snd('ult', { gain: 0.4, rate: 1.4 }); F.snd('whirl', { gain: 0.6 }); stamp(spot(m0.x, m0.z), 2, C, 0.8, 1.6);
    const rings = [F.fx('orbit', m0, { kind: 'orb', n: half(n.count), r: n.wide * 0.8, y: 0.95, secs: n.secs, color: H, size: 1.1, spin: 3.6 })]; if (n.twin || !view.low) rings.push(F.fx('orbit', m0, { kind: 'orb', n: half(n.twin ? n.count : Math.ceil(n.count / 2)), r: n.wide * 0.45, y: 1.35, secs: n.secs, color: C, size: 0.7, spin: -4.4 }));
    halt.round = F.run(n.secs, (t) => {
      if (!F.ok() || i >= n.hits || t < 0.2 + i * tick * 0.96) return; const me = F.me, end = ++i === n.hits; a += 1.3; F.fx('crescent', off(a, n.wide * 0.6, 0.85), a + Math.PI / 2, { long: 1.6, secs: 0.26, color: i % 2 ? H : C, size: 1.8 });
      const list = near(me, n.wide + 0.2); list.slice(0, half(3)).forEach((e) => F.fx('spark', mid(e), { n: 5, color: H, power: 0.8 })); smite(list, n.k * p, C, { big: end, clip: F.flip(i) }); if (i % 3 === 0) { F.snd('whirl', { gain: 0.24, rate: 1.4 }); ringAt(me, C, n.wide * 2, 0.42); }
    }, () => { for (const r of rings) if (r && r.stop) r.stop(); });
    return 0.36;
  }

  // 군랑습: 늑대 떼가 둘레의 어둠에서 튀어나와 가로질러 물어요. 마지막에는 모두 한가운데로 몰려들어요. count는 한 번에 덮치는 수예요
  function bePack(f, n, p) {
    const C = ink(n), H = KIN.wolf[1], N = n.hits, M = half(n.count), gap = 0.22, m0 = F.me, eye = spot(m0.x, m0.z); m0.fig.play('call', { wind: 0.18, hold: N * gap * 0.8 }); F.snd('roar', { gain: 0.6, rate: 1.5 }); F.fx('cloud', eye, { r: n.wide * 0.8, secs: 1.4, color: '#6a4a9a' }); ringAt(eye, C, n.wide * 2.2, 0.6); flash(C, 0.25, 0.3);
    for (let i = 0; i < N; i++) when(0.16 + i * gap, (me) => {
      const end = i === N - 1, a0 = i * 1.1 + me.yaw, R = n.wide + 0.8; for (let j = 0; j < M; j++) { const a = a0 + (j * TAU) / M; leap('wolf', off(a, R), end ? off(a, 0.9) : off(a + Math.PI * 0.8, R * 0.6), n.tall * (end ? 1.25 : 1), 0.24, end ? 0.25 : 0.05); }
      cry('wolf', 0.55); when(0.13, (m) => {
        const list = near(m, n.wide + 0.2); list.slice(0, half(4)).forEach((e) => fang(mid(e), H, 1.9)); smite(list, n.k * p, C, { big: true, clip: F.flip(i), push: end ? 0.8 : -0.1, from: m }); F.shake(end ? 0.032 : 0.014); F.fx('dust', off(a0, 2), { n: 6, size: 1 });
        if (end) { ringAt(m, H, n.wide * 2.2, 0.45); F.fx('vortex', at(m.x, m.y + 0.05, m.z), { r: n.wide * 0.8, secs: 0.5, color: C, turns: 1.4 }); F.snd('roar', { gain: 0.5, rate: 1.7 }); }
      });
    });
    return 0.2 + N * gap;
  }

  // 호소파: 등 뒤에 우뚝 선 커다란 호랑이가 거푸 포효해요. 포효가 둘레로 퍼지며 적을 밀고 기절시켜요. twin이면 양옆에 두 마리가 더 서요
  function beRoar(f, n, p) {
    const C = ink(n), H = KIN.tiger[1], N = n.hits, gap = 0.27, lead = 0.34, m0 = F.me, stay = N * gap + 0.3; face(f, n.r + 1); m0.fig.play('call', { wind: 0.26, hold: N * gap }); leap('tiger', by(-3.4, 0.3, 2.5), by(-1.7, 0), n.tall, 0.3, stay); if (n.twin) for (const s of [-2.6, 2.6]) leap('tiger', by(-3, s * 1.3), by(-0.9, s), n.tall * 0.62, 0.3, stay);
    flash(C, 0.35, lead + N * gap); stamp(spot(m0.x, m0.z), 2.6, C, lead + N * gap, 0.4);
    for (let i = 0; i < N; i++) when(lead + i * gap, (me) => {
      const end = i === N - 1, m = view.low ? 3 : 6, mouth = at(me.x, me.y + 1.7, me.z); F.snd('roar', { gain: end ? 0.95 : 0.6, rate: 0.95 + i * 0.07 }); if (end) F.snd('quake', { gain: 0.6 });
      for (let j = 0; j < m; j++) F.fx('gale', at(me.x, me.y + 0.5, me.z), me.yaw + i * 0.4 + (j * TAU) / m, { long: n.wide, wide: n.wide * 0.95, secs: 0.4, color: (i + j) % 2 ? H : C });
      F.fx('ring', mouth, { color: H, size: 2.4 + i * 0.5, secs: 0.3 }); ringAt(me, C, n.wide * 2.2, 0.42); ringAt(me, H, n.wide * 1.4, 0.32); if (end) quake(spot(me.x, me.z), n.wide * 0.9, C, 0.8); F.shake(end ? 0.045 : 0.024);
      blast(me, n.wide + 0.2, n.k * p, C, { big: true, stun: i === 0 || end ? n.stun : 0, push: end ? 1.1 : 0.25, clip: F.flip(i) });
    });
    return lead + N * gap + 0.05;
  }

  // 소랑부, 쌍령소, 사령소환: 부적에서 나온 영물이 몇 초 동안 곁에서 같이 싸워요. 저마다 0.8초마다 한 번씩 달려들고, 영물마다 때리는 법이 달라요
  function beKin(f, n, p) {
    const C = ink(n), H = pale(), m0 = F.me, set = n.kin, N = set.length, every = 0.8, grand = N > 3; let on = true, turn = 0, glowT = 0.6; stopOf('kin');
    m0.fig.play('call', { wind: 0.2, hold: 0.34 }); F.snd('ult', { gain: 0.35 + N * 0.06, rate: 1.2 }); F.snd('roar', { gain: 0.3 + N * 0.1, rate: N > 1 ? 1.05 : 1.6 }); F.shake(0.012 + N * 0.007); const eye = spot(m0.x, m0.z);
    stamp(eye, 1.8 + N * 0.5, C, 1.2, 1); if (N > 1) stamp(eye, 1 + N * 0.25, H, 1.2, -1.4); ringAt(eye, H, 3 + N, 0.5); if (N > 1) F.beam(C, 0.6, 0.6 + N * 0.08); if (grand) { flash(C, 0.4, 0.2); F.fx('vortex', eye, { r: 2.8, secs: 0.8, color: C, turns: 2 }); }
    const pets = set.map((kind, i) => { const g = by(-0.5, SIDE[i % 5] * 1.1); when(i * 0.07, () => { leap(kind, up(g, grand ? 5.5 : 2.6), kind === 'bird' ? up(g, 1.4) : g, grand ? 1.5 : 1.1, 0.26, 0.12); F.fx('burst', g, { color: KIN[kind][0], size: 1.8, secs: 0.6 }); }); return { kind, s: SIDE[i % 5], next: 0.55 + (i * every) / N, pet: null }; });
    when(0.34, (me) => { if (on) for (const q of pets) q.pet = F.fx('pet', me, { kind: q.kind, secs: n.secs - 0.34, color: KIN[q.kind][0], size: 0.62 + N * 0.05, side: q.s }) || null; });
    F.buff({ secs: n.secs, atk: (n.atk || 0) * p, haste: n.haste || 0, darts: 0, cut: n.cut || 0, tox: 0, color: C });
    halt.kin = F.run(n.secs, (t) => {
      if (!F.ok()) { stopOf('kin'); return; } if (t > glowT) { glowT = t + 1.2; ringAt(F.me, C, 2.4 + N * 0.4, 0.5); }
      for (const q of pets) {
        if (t < q.next) continue; const list = pack(n.r, Math.max(3, N + 1), null), o = list[turn % Math.max(1, list.length)]; if (!o) { q.next = t + 0.2; continue; } turn++; q.next = t + every;
        const g = spot(o.x, o.z), c = KIN[q.kind][0]; if (q.pet && q.pet.lunge) q.pet.lunge(g); else leap(q.kind, by(0, q.s), g, 0.8, 0.2, 0.1);
        if (q.kind === 'dragon') F.fx('lance', by(0.2, q.s, 1), mid(o), { color: c, size: 1, secs: 0.16 });
        when(0.2, () => { mark(q.kind, g, 0.8 + n.wide * 0.18); cry(q.kind, 0.28); pop(o, g, n.wide * (q.kind === 'wolf' ? 0.75 : 1), n.k * p, c, { main: false, big: grand, stun: q.kind === 'turtle' ? 0.3 : 0, clip: F.flip(turn) }); });
      }
    }, () => { on = false; for (const q of pets) if (q.pet && q.pet.stop) q.pet.stop(); });
    return 0.4;
  }

  // 인령부: 문양 하나를 던져 놓고 둘레의 적마다 부적을 붙여 가운데로 끌어당겨요. 다 모이면 늑대들이 덮쳐요. ring이면 문양이 두 겹이에요
  function beGather(f, n, p) {
    const C = ink(n), H = pale(), N = n.hits, gap = 0.17, lead = 0.24, c = aim(f, n.r + 1.5, 2.6), list = near(c, n.wide).slice(0, n.count), show = half(8); F.me.fig.play('call', { wind: 0.16, hold: 0.1 + N * gap }); F.snd('throw', { gain: 0.6, rate: 0.85 }); F.snd('whirl', { gain: 0.6, rate: 1.1 });
    stamp(c, n.wide * 0.55, C, 0.4 + N * gap, -2.2); if (n.ring) stamp(c, n.wide, H, 0.4 + N * gap, 1.4); F.fx('vortex', c, { r: n.wide * 0.8, secs: 0.3 + N * gap, color: C, turns: 2.4 });
    list.slice(0, show).forEach((o, i) => when(0.06 + i * 0.015, () => F.fx('dart', tip(), mid(o), { secs: 0.14, color: H, size: 1.7, off: 0 })));
    for (let i = 0; i < N - 1; i++) when(lead + i * gap, () => {
      let j = 0; for (const o of list) { if (!live(o)) continue; if (j++ < show) F.fx('flow', mid(o), up(c, 0.8), { n: 4, color: i % 2 ? C : H, secs: 0.26 }); } smite(list, n.k * p, C, { stun: i ? 0 : n.stun, clip: F.flip(i) }); F.snd('zap', { gain: 0.35, rate: 0.9 + i * 0.12 }); ringAt(c, H, n.wide * (1.8 - i * 0.4), 0.3);
      for (const o of list) if (live(o) && !o.boss) { const d = F.gapOf(o, c), w = Math.max(0, d - 0.7) * (o.big ? 0.3 : 0.62); if (d > 0.7) F.shove(o, ((c.x - o.x) / d) * w, ((c.z - o.z) / d) * w); }
    });
    const last = lead + (N - 1) * gap; when(last - 0.14, () => { const m = half(4); for (let j = 0; j < m; j++) leap('wolf', off((j * TAU) / m + 0.6, 3, 0, c), off((j * TAU) / m + 0.6, 0.6, 0, c), 1, 0.16, 0.25); });
    when(last, () => { fang(up(c, 0.9), KIN.wolf[1], 3); F.fx('burst', c, { color: H, size: 2.6, secs: 0.6 }); ringAt(c, C, n.wide * 1.5, 0.4); F.snd('hitBig', { gain: 0.7 }); F.shake(0.026); smite([...new Set([...near(c, n.wide * 0.6), ...list])], n.k * p, C, { big: true, push: 0.2, from: c }); });
    return last + 0.18;
  }

  // 무령갑: 현무의 등껍질을 둘러 덜 아파요. 껍질 조각이 몸 둘레를 돌고, 1초마다 땅을 울려 곁의 적을 밀어내요. count는 껍질 조각의 수예요
  function beGuard(f, n, p) {
    const C = ink(n), H = KIN.turtle[1], m0 = F.me; let mark1 = 1, k = 0, on = true, pet = null; stopOf('kin'); m0.fig.play('call', { wind: 0.2, hold: 0.34 }); F.snd('gong', { gain: 0.35, rate: 1.2 }); F.snd('quake', { gain: 0.5, rate: 1.2 }); F.shake(0.024); const eye = spot(m0.x, m0.z);
    leap('turtle', up(eye, 4.5), up(eye, 0.1), 1.8, 0.28, 0.35); stamp(eye, 2.4, C, 1.1, 0.8); when(0.28, (me) => { plates(me, n.wide, C, 6); for (let j = 0; j < 3; j++) F.fx('ring', at(me.x, me.y + 0.3 + j * 0.7, me.z), { color: j % 2 ? H : C, size: 2.6 - j * 0.5, secs: 0.5 }); if (on) pet = F.fx('pet', me, { kind: 'turtle', secs: n.secs - 0.28, color: C, size: 0.8, side: -1 }) || null; });
    const ring = F.fx('orbit', m0, { kind: 'orb', n: n.count, r: 1.25, y: 0.9, secs: n.secs, color: C, size: 1.2, spin: 1.8 }); F.buff({ secs: n.secs, atk: (n.atk || 0) * p, haste: n.haste || 0, darts: 0, cut: n.cut || 0, tox: 0, color: C });
    halt.kin = F.run(n.secs, (t) => {
      if (!F.ok()) { stopOf('kin'); return; } if (t < mark1) return; mark1 = t + 1; const me = F.me; if (!F.crowd(n.wide + 0.5)) return; plates(me, n.wide, k++ % 2 ? H : C, 4, k * 0.6); ringAt(me, C, n.wide * 2.1, 0.45); if (pet && pet.lunge) { const o = near(me, n.wide)[0]; if (o) pet.lunge(foot(o)); }
      F.snd('quake', { gain: 0.3, rate: 1.4 }); blast(me, n.wide + 0.2, n.k * p, C, { push: 0.5, clip: F.flip(k) });
    }, () => { on = false; if (ring && ring.stop) ring.stop(); if (pet && pet.stop) pet.stop(); });
    return 0.4;
  }

  // 흡령부: 늑대 영혼들이 적에게서 혼불을 물고 돌아와요. 마지막에 체력이 차요. twin이면 돌아오는 불빛이 곱절이에요
  function beDrain(f, n, p) {
    const C = ink(n), H = KIN.wolf[1], N = n.hits, gap = 0.36, m0 = F.me; face(f, n.r + 1); m0.fig.play('call', { wind: 0.2, hold: N * gap }); F.snd('whirl', { gain: 0.6, rate: 0.75 }); stamp(spot(m0.x, m0.z), n.wide * 0.6, C, 0.4 + N * gap, -1.6); F.fx('cloud', spot(m0.x, m0.z), { r: n.wide * 0.7, secs: 1.2, color: '#5a3a86' });
    for (let i = 0; i < N; i++) when(0.14 + i * gap, (me) => {
      const list = pack(n.wide, n.count, f), show = list.slice(0, half(4)), end = i === N - 1; show.forEach((e, j) => leap('wolf', off(F.toward(me, e) + (j % 2 ? 0.6 : -0.6), 1), foot(e), 0.95, 0.16, 0.06));
      when(0.16, (m) => {
        smite(list, n.k * p, C, { big: true, clip: F.flip(i) }); show.forEach((e) => { const g = foot(e); fang(mid(e), H, 1.7); leap('wolf', g, spot(m.x + (g.x - m.x) * 0.2, m.z + (g.z - m.z) * 0.2), 0.8, 0.26, 0.05); F.fx('flow', mid(e), m.fig.chest || up(m, 1.1), { n: n.twin ? 14 : 8, color: n.twin ? pale() : C, secs: 0.4 }); });
        ringAt(m, C, n.wide * (end ? 1.4 : 2), 0.4); F.snd('poison', { gain: 0.35, rate: 1.3 }); F.shake(0.016);
      });
    });
    when(0.14 + N * gap + 0.16, (me) => { F.mend(n.heal, C); F.fx('burst', spot(me.x, me.z), { color: pale(), size: 3, secs: 0.7 }); ringAt(me, H, 3.2, 0.4); });
    return 0.2 + N * gap;
  }

  // 청룡횡천: 거대한 청룡이 적진을 옆으로 가르고 되돌아 가른 다음, 뒤에서 앞으로 길게 휩쓸고 하늘로 올라요. twin이면 양옆에 새끼 용이 따라요
  function beWyrm(f, n, p) {
    const C = ink(n), H = KIN.dragon[1], N = n.hits, lead = 0.32, gap = 0.14, g = aim(f, n.r + 1.5), yaw = F.me.yaw, R = n.wide + 2.5, x = F.me.x, z = F.me.z, sx = Math.sin(yaw), cz = Math.cos(yaw), wide = n.wide * 0.8; F.me.fig.play('call', { wind: 0.28, hold: 0.3 + N * gap }); F.snd('roar', { gain: 0.95, rate: 0.85 }); F.snd('whirl', { gain: 0.6, rate: 0.7 }); flash(C, 0.4, lead + N * gap); stamp(g, n.wide * 0.8, C, 0.9, 0.9); F.fx('cloud', g, { r: n.wide * 0.8, secs: 1.6, color: '#7fb0e0' });
    const cross = (s, d) => leap('dragon', at(g.x + cz * s * R + sx * d, g.y + 1, g.z - sx * s * R + cz * d), at(g.x - cz * s * R - sx * d, g.y + 0.8, g.z + sx * s * R - cz * d), n.tall, 0.42, 0.04);
    when(0.14, () => cross(1, 1.4)); when(0.56, () => { cross(-1, 1.4); F.snd('roar', { gain: 0.5, rate: 1.1 }); });
    const big = lead + (N - 3) * gap; when(big, () => { F.fx('dragon', by(-3, 0, 0.5), yaw, { kind: 'dragon', long: n.long + 3, secs: 0.6, size: n.tall * 0.55, color: C }); if (n.twin) for (const s of [-2.4, 2.4]) leap('dragon', by(-2.5, s, 0.8), by(n.long, s * 0.6, 0.8), n.tall * 0.55, 0.55, 0.04); F.snd('swingBig', { gain: 0.9, rate: 0.7 }); F.slow(0.45, 0.12); });
    for (let i = 0; i < N; i++) when(lead + i * gap, () => {
      const end = i === N - 1, run = i >= N - 3, s = ((i % 4) - 1.5) * n.wide * 0.45, w = run ? spot(x + sx * n.long * 0.33 * (i - N + 4), z + cz * n.long * 0.33 * (i - N + 4)) : spot(g.x + cz * s, g.z - sx * s); F.fx('splash', w, { color: i % 2 ? H : C, size: run ? 3.4 : 2.6, secs: 0.5 }); ringAt(w, C, run ? 5 : 3.4, 0.36);
      const seen = new Set(near(g, n.wide)); if (run) for (const e of row(x, z, yaw, n.long, wide * 1.2, seen)) seen.add(e); smite([...seen], n.k * p, C, { big: run, push: run ? 0.5 : 0.1, a: yaw, clip: F.flip(i) }); if (i % 2 === 0) cry('dragon', 0.5); F.shake(end ? 0.045 : 0.018); if (end) { F.fx('burst', w, { color: H, size: 4, secs: 0.7 }); F.snd('boom', { gain: 0.8 }); }
    });
    return lead + N * gap + 0.2;
  }

  // 백호압산: 하늘에서 거대한 백호가 뛰어내려 적을 짓누르고, 앞발로 크게 할퀴어요. count가 늘면 곁에 작은 호랑이가 같이 뛰어내려요
  function bePounce(f, n, p) {
    const C = ink(n), H = KIN.tiger[1], N = n.hits, fall = 0.36, lead = 0.2, g = aim(f, n.r + 1.5), yaw = F.me.yaw, cubs = half(Math.max(0, (n.count || 1) - 1)); F.me.fig.play('call', { wind: 0.24, hold: 0.7 }); F.snd('roar', { gain: 0.9, rate: 0.9 }); F.beam(C, 0.7, 0.8); stamp(g, n.wide * 0.7, C, lead + fall, 1.8); ringAt(g, H, n.wide * 1.8, lead + fall);
    when(lead, () => { leap('tiger', off(yaw + Math.PI + 0.35, 6.5, 7, g), g, n.tall, fall, 0.5 + N * 0.3); for (let j = 0; j < cubs; j++) { const q = off(yaw + 1 + (j * TAU) / cubs, n.wide * 0.65, 0, g); leap('tiger', up(off(yaw + Math.PI, 3, 0, q), 5), q, n.tall * 0.4, fall + 0.06, 0.5); } F.snd('swingBig', { gain: 0.8, rate: 0.65 }); });
    when(lead + fall, () => { crash(g, n.wide, C, H, 1.5); plates(g, n.wide, C, 8, yaw); flash(C, 0.5, 0.14); F.slow(0.32, 0.14); blast(g, n.wide, n.k * p, C, { big: true, push: 0.15, stun: 0.5, clip: 'slashL' }); });
    for (let i = 1; i < N; i++) when(lead + fall + i * 0.32, () => { claw(up(g, 1.2), i % 2 ? -0.8 : -2.3, H, 5.4); if (!view.low) claw(up(g, 0.9), i % 2 ? -2.3 : -0.8, C, 4.6); const m = half(5); for (let j = 0; j < m; j++) F.fx('crescent', up(g, 0.8), yaw + (j - (m - 1) / 2) * 0.5, { long: n.wide, secs: 0.34, color: j % 2 ? H : C, size: 3 }); F.snd('roar', { gain: 0.6, rate: 1.2 }); F.snd('swingBig', { gain: 0.9, rate: 0.8 }); F.shake(0.045); ringAt(g, H, n.wide * 2.4, 0.42); blast(g, n.wide + 0.3, n.k * p, C, { big: true, push: 1, clip: 'slashR' }); });
    return lead + fall + N * 0.32;
  }

  // 주작염천: 거대한 주작이 등 뒤에서 날아올라 하늘을 가로지르며 불비를 쏟고, 돌아와 한가운데로 내리꽂혀요. twin이면 양옆에 작은 새 둘이 같이 날아요
  function bePhoenix(f, n, p) {
    const C = ink(n), H = KIN.bird[1], N = n.hits, lead = 0.26, gap = 0.085, fall = 0.2, m0 = F.me, side = n.side || 1.7, span = N * gap, dive = lead + span + 0.12; aim(f, n.r + 1.5); m0.fig.play('call', { wind: 0.24, hold: span }); F.snd('ult', { gain: 0.6, rate: 1.1 }); F.snd('whirl', { gain: 0.7, rate: 0.75 }); flash(C, 0.45, lead + span); ringAt(m0, C, n.wide * 2.2, 0.8); F.beam(C, 0.8, 0.9);
    when(0.08, () => { leap('bird', by(-6, -1.5, 3), by(9, 1.5, 6), n.tall, lead + span * 0.8, 0.05); if (n.twin) for (const s of [-3, 3]) leap('bird', by(-6.5, s, 2.4), by(8, s * 1.3, 5), n.tall * 0.5, lead + span * 0.8, 0.05); F.fx('petals', by(1, 0, 3), { n: 24, r: n.wide * 0.8, secs: 1.6, color: H }); F.snd('roar', { gain: 0.45, rate: 1.8 }); });
    for (let i = 0; i < N - 1; i++) when(lead + i * gap, () => {
      const list = pack(n.wide, 14, null), o = list.length ? list[i % list.length] : null, u = -2 + (i / N) * n.wide * 1.7, g = o ? spot(o.x + rnd(-0.3, 0.3), o.z + rnd(-0.3, 0.3)) : by(u, rnd(-2.6, 2.6)); F.fx('dart', at(g.x + rnd(-0.6, 0.6), g.y + 5.2, g.z + rnd(-0.6, 0.6)), up(g, 0.2), { secs: fall, color: i % 2 ? H : C, size: 3.6, off: 0 }); if (!view.low) F.fx('dart', by(u, rnd(-3, 3), 5), by(u + 0.4, rnd(-3, 3), 0.1), { secs: fall + 0.05, color: C, size: 2.4, off: 0 });
      when(fall, () => { if (!view.low || i % 2 === 0) flare(g, side, C, H); if (i % 3 === 0) { ringAt(g, H, side * 2.4, 0.32); F.snd('boom', { gain: 0.4, rate: 1.3 }); F.shake(0.016); } pop(o, g, side, n.k * p, C, { big: i % 3 === 0, main: i % 2 === 0, quiet: i % 3 > 0, clip: F.flip(i), more: 0.6 }); });
    });
    when(dive - 0.26, (me) => leap('bird', by(4, 2, 7), at(me.x, me.y + 0.8, me.z), n.tall * 1.1, 0.26, 0.2));
    when(dive, (me) => { const g = spot(me.x, me.z), m = half(8); crash(g, n.wide, C, H, 1.5); F.slow(0.35, 0.14); for (let j = 0; j < m; j++) F.fx('splash', off((j * TAU) / m, n.wide * 0.62, 0, g), { color: j % 2 ? H : C, size: 2.8, secs: 0.6 }); blast(g, n.wide + 0.3, n.k * p, C, { big: true, push: 1 }); });
    return dive + 0.24;
  }

  // 현무진악: 산만 한 현무가 떨어져 발을 구를 때마다 땅이 더 멀리까지 흔들려요. count가 늘면 물기둥이 두 겹이에요
  function beTurtle(f, n, p) {
    const C = ink(n), H = KIN.turtle[1], N = n.hits, lead = 0.24, fall = 0.4, gap = 0.34, g = aim(f, n.r + 1.5), rows = n.count || 1, a0 = rnd(TAU); F.me.fig.play('call', { wind: 0.26, hold: 0.4 + N * gap * 0.6 }); F.snd('ult', { gain: 0.6, rate: 0.75 }); F.beam(C, 0.8, 1); stamp(g, n.wide * 0.8, C, lead + fall, 1.2); ringAt(g, H, n.wide * 2, lead + fall); flash(C, 0.35, lead + fall);
    when(lead, () => { leap('turtle', up(g, 11), g, n.tall, fall, 0.3 + N * gap); F.snd('whirl', { gain: 0.6, rate: 0.6 }); });
    for (let i = 0; i < N; i++) when(lead + fall + i * gap, () => {
      const end = i === N - 1, R = n.wide * (0.6 + (0.4 * i) / Math.max(1, N - 1)), m = half(6);
      if (!i || end) { crash(g, R, C, H, end ? 1.9 : 1.6); F.slow(0.32, 0.14); if (end) flash(C, 0.55, 0.15); } else { ringAt(g, C, R * 2.2, 0.45); F.fx('dust', g, { n: 12, size: 1.6 }); F.snd('quake', { gain: 0.7, rate: 1 - i * 0.05 }); F.snd('boom', { gain: 0.5, rate: 0.9 }); F.shake(0.036); }
      plates(g, R, i % 2 ? H : C, 6, a0 + i * 0.5); for (let q = 0; q < rows; q++) for (let j = 0; j < m; j++) F.fx('splash', off(a0 + i * 0.5 + q * 0.5 + (j * TAU) / m, R * (0.8 - q * 0.35), 0, g), { color: (j + q) % 2 ? H : C, size: 1.9 + i * 0.25, secs: 0.5 });
      blast(g, n.wide + 0.2, n.k * p, C, { big: true, stun: !i ? n.stun : 0, push: end ? 1.3 : -0.12, clip: F.flip(i) });
    });
    return lead + fall + (N - 1) * gap + 0.24;
  }

  // 군령답파: 등 뒤에서 몰려온 영물 떼가 주인공을 지나쳐 앞을 짓밟고 달려가요. 마지막은 커다란 호랑이와 용이에요. lane은 한 번에 달리는 줄의 수
  const HERD = ['wolf', 'tiger', 'wolf', 'bird', 'dragon', 'wolf', 'turtle', 'tiger', 'wolf', 'bird'];
  function beStampede(f, n, p) {
    const C = ink(n), H = pale(), N = n.hits, lead = 0.3, gap = 0.13, run = 0.42, lanes = n.lane || 2; aim(f, n.r + 1.5); const m0 = F.me, yaw = m0.yaw, sx = Math.sin(yaw), cz = Math.cos(yaw), x = m0.x, z = m0.z, lane = (u, s, h = 0) => spot(x + sx * u + cz * s, z + cz * u - sx * s, h);
    m0.fig.play('call', { wind: 0.26, hold: N * gap }); F.snd('roar', { gain: 0.95, rate: 0.95 }); F.snd('quake', { gain: 0.7, rate: 1.2 }); for (const s of [-0.3, 0.3]) stamp(lane(-2.5, s * n.wide), n.wide * 0.3, s > 0 ? H : C, 0.4 + N * gap, s * 5); flash(C, 0.35, lead + N * gap);
    for (let i = 0; i < N; i++) when(lead - 0.16 + i * gap, () => {
      const end = i === N - 1;
      if (end) { leap('tiger', lane(-4.5, -1.6), lane(n.long, -0.8), n.tall * 1.9, run, 0.15); leap('dragon', lane(-4.5, 2, 1.6), lane(n.long + 1, 1, 1.2), n.tall * 1.4, run, 0.1); }
      else for (let j = 0; j < half(lanes); j++) { const kind = HERD[(i * 2 + j) % HERD.length], s = (((i * 0.37 + j / lanes) % 1) - 0.5) * n.wide * 0.95, h = kind === 'bird' ? 1.8 : kind === 'dragon' ? 0.9 : 0; leap(kind, lane(-4, s, h), lane(n.long * rnd(0.9, 1.05), s * 0.9, h), n.tall * (kind === 'turtle' ? 0.85 : rnd(0.8, 1.1)), run, 0.04); }
      when(0.16, () => {
        const u = 1.5 + ((i * 2.7) % (n.long - 2)); F.fx('dust', lane(u, rnd(-0.4, 0.4) * n.wide), { n: 8, size: 1.5 }); F.fx('crescent', lane(1 + (i % 3) * 2.5, 0, 0.7), yaw, { long: n.long * 0.5, secs: 0.3, color: i % 2 ? H : C, size: n.wide * 0.75 }); if (i % 2 === 0) { ringAt(lane(u, 0), C, n.wide, 0.32); F.snd('quake', { gain: 0.4, rate: 1.3 }); } F.shake(end ? 0.05 : 0.02);
        smite(row(x, z, yaw, n.long, n.wide), n.k * p, C, { big: true, push: end ? 1.6 : 0.16, a: yaw, clip: F.flip(i) }); if (end) { const g = lane(n.long * 0.55, 0); crash(g, n.wide * 0.8, C, H, 1.5); F.snd('roar', { gain: 0.7, rate: 1.15 }); F.slow(0.4, 0.12); }
      });
    });
    return lead + N * gap + 0.24;
  }

  // 사령귀일: 네 영물이 적의 네 쪽에 내려서서 하나씩 덮치고, 끝에 한꺼번에 가운데로 모여 터져요. wave면 터진 자리에서 늑대 떼가 바깥으로 내달려요
  const FOUR = ['tiger', 'bird', 'turtle', 'dragon'];
  function beFour(f, n, p) {
    const C = ink(n), H = pale(), N = n.hits, lead = 0.62, gap = 0.27, g = aim(f, n.r + 1.5), a0 = F.me.yaw + Math.PI / 4, R = n.wide * 0.95, post = (j, h = 0) => off(a0 + (j * TAU) / 4, R, h, g), kindAt = (i) => FOUR[i % 4], all4 = lead + (N - 1) * gap + 0.3;
    F.me.fig.play('call', { wind: 0.3, hold: all4 - 0.3 }); F.snd('gong', { gain: 0.6, rate: 0.9 }); F.snd('ult', { gain: 0.6, rate: 0.85 }); F.beam(C, 1, 1.1); flash(C, 0.45, all4); stamp(g, n.wide, C, all4, 0.5); if (!view.low) stamp(g, n.wide * 0.55, H, all4, -1);
    FOUR.forEach((kind, j) => when(0.08 + j * 0.1, () => { const q = post(j), [c, h] = KIN[kind]; leap(kind, up(q, 7), kind === 'bird' ? up(q, 1.8) : q, n.tall, 0.24, lead - 0.36 + j * (gap - 0.1)); when(0.24, () => { ringAt(q, c, 5, 0.4); F.fx('burst', q, { color: h, size: 2.4, secs: 0.6 }); F.fx('dust', q, { n: 6, size: 1.2 }); F.shake(0.018); cry(kind, 0.6); }); }));
    for (let i = 0; i < N - 1; i++) when(lead + i * gap, () => {
      const kind = kindAt(i), [c, h] = KIN[kind], up1 = kind === 'bird' ? 2 : kind === 'dragon' ? 0.9 : 0; leap(kind, post(i % 4, up1), off(a0 + (i * TAU) / 4 + Math.PI, 1.4, up1 * 0.4, g), n.tall, 0.18, 0.1); F.snd('roar', { gain: 0.6, rate: [1, 1.7, 0.75, 0.9][i % 4] });
      when(0.15, () => {
        mark(kind, g, 2.6); ringAt(g, c, n.wide * 2, 0.4); if (kind === 'tiger') claw(up(g, 1.2), -2.3, c, 5); else if (kind === 'turtle') plates(g, n.wide, c, 6); else { const m = half(6); for (let j = 0; j < m; j++) F.fx('splash', off((j * TAU) / m, n.wide * 0.5, 0, g), { color: j % 2 ? h : c, size: 2.4, secs: 0.5 }); }
        F.shake(0.034); F.snd('boom', { gain: 0.5, rate: 1.1 }); blast(g, n.wide, n.k * p, c, { big: true, push: -0.2, stun: i ? 0 : 0.5, clip: F.flip(i) });
      });
    });
    when(all4 - 0.2, () => { FOUR.forEach((kind, j) => leap(kind, post(j, kind === 'bird' ? 3 : 0), up(g, 0.4), n.tall * 1.15, 0.2, 0.12)); F.slow(0.4, 0.14); });
    when(all4, () => {
      crash(g, n.wide, C, H, 2); F.snd('roar', { gain: 0.9, rate: 0.7 }); F.fx('vortex', g, { r: n.wide * 0.8, secs: 0.6, color: C, turns: 1.6 }); FOUR.forEach((kind, j) => { F.fx('crescent', up(g, 0.7), a0 + (j * TAU) / 4, { long: n.wide * 1.1, secs: 0.45, color: KIN[kind][0], size: 4.6 }); F.fx('burst', post(j), { color: KIN[kind][0], size: 2.2, secs: 0.6 }); ringAt(g, KIN[kind][0], n.wide * (1.2 + j * 0.45), 0.35 + j * 0.1); });
      if (n.wave) { const m = half(6); for (let j = 0; j < m; j++) { const a = a0 + (j * TAU) / m; leap('wolf', off(a, 0.8, 0, g), off(a, n.wide * 1.15, 0, g), 1.3, 0.34, 0.1); } }
      blast(g, n.wide + 0.4, n.k * p, C, { big: true, push: 1.4 });
    });
    return all4 + 0.3;
  }

  // ───────── 최고 레벨의 마무리로만 쓰는 것 셋 ─────────
  // 늑대들이 사방으로 내달려요
  function beHowl(f, n, p) {
    const C = ink(n), H = KIN.wolf[1], N = n.count || 6; F.me.fig.play('call', { wind: 0.08, hold: 0.2 });
    when(0.05, (me) => {
      const x = me.x, z = me.z, cut = new Set(), list = []; F.snd('roar', { gain: 0.5, rate: 1.6 }); ringAt(me, C, n.long * 1.8, 0.4); stamp(spot(x, z), 2, C, 0.5, 2); flash(C, 0.25);
      for (let j = 0; j < N; j++) { const a = me.yaw + (j * TAU) / N; if (!view.low || j % 2 === 0) leap('wolf', off(a, 0.7), off(a, n.long), 1.15, 0.3, 0.1); for (const e of row(x, z, a, n.long, n.wide, cut)) { cut.add(e); list.push(e); } }
      when(0.14, () => { list.sort((a, b) => a.d - b.d); list.slice(0, half(4)).forEach((e) => fang(mid(e), H, 2)); smite(list, n.k * p, C, { big: true }); F.shake(0.026); });
    });
    return 0.26;
  }
  // 커다란 부적 문양이 찍히며 터져요
  function beStamp(f, n, p) {
    const C = ink(n), H = pale(), m0 = F.me, g = spot(m0.x, m0.z); m0.fig.play('call', { wind: 0.2, hold: 0.14 }); stamp(g, n.wide, H, 0.7, 2.4); ringAt(g, C, n.wide, 0.24); F.snd('cue', { gain: 0.4, rate: 0.8 });
    const m = half(8); for (let j = 0; j < m; j++) F.fx('dart', off((j * TAU) / m, n.wide * 0.8, 4, g), off((j * TAU) / m, n.wide * 0.8, 0.1, g), { secs: 0.22, color: j % 2 ? C : H, size: 2.6, off: 0 });
    when(0.24, () => { for (let j = 0; j < m; j++) F.fx('splash', off((j * TAU) / m, n.wide * 0.8, 0, g), { color: j % 2 ? C : H, size: 2, secs: 0.5 }); F.fx('burst', g, { color: H, size: 4, secs: 0.6 }); ringAt(g, C, n.wide * 2.2, 0.45); F.snd('boom', { gain: 0.7, rate: 1.1 }); F.shake(0.034); flash(C, 0.3); blast(g, n.wide, n.k * p, C, { big: true, push: 1.1 }); });
    return 0.42;
  }
  // 집채만 한 백호가 등 뒤에서 뛰쳐나와 앞을 가로질러요
  function beTitan(f, n, p) {
    const C = T1, H = KIN.tiger[1], fly = 0.4, back1 = 4; face(f, n.r + 1); F.me.fig.play('call', { wind: 0.14, hold: 0.36 }); F.snd('roar', { gain: 0.95, rate: 0.8 }); ringAt(F.me, C, 5, 0.3);
    when(0.14, (me) => {
      const yaw = me.yaw, sx = Math.sin(yaw), cz = Math.cos(yaw), x = me.x, z = me.z, cut = new Set(), on = (u, s = 0, h = 0) => spot(x + sx * u + cz * s, z + cz * u - sx * s, h); let beat = 0; leap('tiger', on(-back1), on(n.long), 4.4, fly, 0.25); F.snd('boom', { gain: 0.7, rate: 0.85 }); F.slow(0.45, 0.12); flash(C, 0.5, 0.25); F.shake(0.05);
      const sweep = (u) => { const list = row(x, z, yaw, u, n.wide, cut); for (const e of list) cut.add(e); smite(list, n.k * p, C, { big: true, push: 1.5, a: yaw }); };
      F.run(fly, (t) => { if (!F.ok()) return; const u = -back1 + (n.long + back1) * Math.min(1, t / fly); if (u > 0) sweep(u); if (t < beat) return; beat = t + 0.08; F.fx('dust', on(u, rnd(-1.5, 1.5)), { n: 8, size: 1.6 }); F.fx('crescent', on(u, 0, 0.8), yaw, { long: 2.4, secs: 0.26, color: C, size: n.wide * 0.8 }); }, () => { if (!F.ok()) return; sweep(n.long); const g = on(n.long); claw(up(g, 1.4), -0.9, H, 5); quake(g, n.wide * 0.6, C, 0.7); ringAt(g, C, 7, 0.45); });
    });
    return 0.52;
  }

  return { beCharm, beBite, beFlock, beClaw, beSkip, beDrake, beShell, beSeal, beEmber, beRound, bePack, beRoar, beKin, beGather, beGuard, beDrain, beWyrm, bePounce, bePhoenix, beTurtle, beStampede, beFour, beHowl, beStamp, beTitan };
};

// ───────── 최고 레벨에서 커지는 것. 세기 k와 횟수 hits, 초 secs는 그대로 두고 영물의 수와 폭과 길이를 키워요 ─────────
const grow = {
  beCharm: (n) => ({ ...n, wide: n.wide * 1.6, r: n.r + 0.6, pair: true }),
  beBite: (n) => ({ ...n, wide: n.wide * 1.5, count: n.count + 2, tall: n.tall * 1.2 }),
  beFlock: (n) => ({ ...n, wide: n.wide * 1.5, count: n.count + 1 }),
  beClaw: (n) => ({ ...n, wide: n.wide * 1.4, long: n.long + 1.5, tall: n.tall * 1.2, twin: true }),
  beSkip: (n) => ({ ...n, wide: n.wide * 1.7, r: n.r + 1, twin: true }),
  beDrake: (n) => ({ ...n, wide: n.wide * 1.5, long: n.long + 2, tall: n.tall * 1.25, twin: true }),
  beShell: (n) => ({ ...n, wide: n.wide * 1.35, count: n.count + 3, tall: n.tall * 1.3 }),
  beSeal: (n) => ({ ...n, wide: n.wide * 1.3, count: n.count + 4 }),
  beEmber: (n) => ({ ...n, wide: n.wide * 1.25, side: (n.side || 1.4) * 1.6, tall: (n.tall || 1.5) * 1.35 }),
  beRound: (n) => ({ ...n, wide: n.wide * 1.3, count: n.count + 4, twin: true }),
  bePack: (n) => ({ ...n, wide: n.wide * 1.3, count: n.count + 3 }),
  beRoar: (n) => ({ ...n, wide: n.wide * 1.25, tall: n.tall * 1.25, twin: true }),
  beKin: (n) => ({ ...n, wide: n.wide * 1.4, kin: [...n.kin, 'wolf'] }),
  beGather: (n) => ({ ...n, wide: n.wide * 1.3, count: n.count + 6, ring: true }),
  beGuard: (n) => ({ ...n, wide: n.wide * 1.35, count: n.count + 3 }),
  beDrain: (n) => ({ ...n, wide: n.wide * 1.3, count: n.count + 6, twin: true }),
  beWyrm: (n) => ({ ...n, wide: n.wide * 1.3, long: n.long + 2, tall: n.tall * 1.25, twin: true }),
  bePounce: (n) => ({ ...n, wide: n.wide * 1.3, tall: n.tall * 1.25, count: n.count + 3 }),
  bePhoenix: (n) => ({ ...n, wide: n.wide * 1.25, side: n.side * 1.4, tall: n.tall * 1.25, twin: true }),
  beTurtle: (n) => ({ ...n, wide: n.wide * 1.25, tall: n.tall * 1.25, count: n.count + 1 }),
  beStampede: (n) => ({ ...n, wide: n.wide * 1.35, long: n.long + 2, lane: 3, tall: n.tall * 1.15 }),
  beFour: (n) => ({ ...n, wide: n.wide * 1.25, tall: n.tall * 1.25, wave: true }),
};
// 칸마다 최고 레벨의 마무리. k는 읽는 쪽이 넣어요
const fin = [
  { act: 'beHowl', n: { hits: 1, r: 9, long: 7.5, wide: 1.9, count: 6 }, say: '늑대 떼가 사방으로 내달림' },
  { act: 'beStamp', n: { hits: 1, r: 9, wide: 7.5 }, say: '커다란 부적 문양이 터짐' },
  { act: 'beEmber', n: { hits: 8, r: 9, wide: 6.5, side: 1.8, tall: 2 }, say: '주작의 불씨 8개가 쏟아짐' },
  { act: 'beTitan', n: { hits: 1, r: 9, long: 13, wide: 5.4 }, say: '집채만 한 백호가 앞을 가로지름' },
];

// ───────── 고르는 화면의 시범. 동작부터 그림까지 스스로 다 해요. 그사이에 캐릭터가 치워졌으면 아무것도 그리지 않아요 ─────────
let shows = 0;
function show(kit) {
  const { fx, snd, color, fig, out } = kit || NONE; if (!fx || !out) return;
  const j = clamp(Math.floor(kit.job || 0), 0, 5), C = color || TINT[j], H = PALE[j], turn = shows++, grand = turn % 3 === 2, root = fig && fig.root, set = HIT.set[j], wind = grand ? 0.28 : 0.2;
  const draw = (name, ...a) => (typeof fx[name] === 'function' ? fx[name](...a) : null), play = (name, o) => { if (typeof snd === 'function') snd(name, o); else if (snd && snd.play) snd.play(name, o); };
  const after = (ms, fn) => setTimeout(() => { if (!root || (root.parent && root.visible)) fn(); }, ms), pet = (kind, a, b, size, secs = 0.3, stay = 0.35) => draw('beast', a, b, { kind, size, secs, stay, color: KIN[kind][0] });
  if (fig) fig.play(grand ? 'call' : 'thrust', { wind, hold: 0.2 });
  after(wind * 1000, () => {
    play('throw', { gain: 0.35, rate: 1.1 }); draw('ring', out(0, 0, 0.06), { color: C, size: 1.8 + j * 0.3, secs: 0.4, flat: true });
    if (grand) { // 석장을 치켜들면 발밑에 부적 문양이 돌고, 곁에 영물이 내려서요
      const N = Math.min(4, 1 + Math.ceil(j / 2)); draw('seal', out(0, 0, 0.03), { kind: 'charm', r: 1.2 + j * 0.14, secs: 1.1, color: C, spin: 1 }); play('roar', { gain: 0.16 + j * 0.03, rate: 1.5 - j * 0.08 });
      for (let i = 0; i < N; i++) { const kind = set[i % set.length], s = (i % 2 ? 1 : -1) * (0.95 + Math.floor(i / 2) * 0.5), d = 0.3 - Math.floor(i / 2) * 0.8, air = kind === 'bird' ? 1.2 : 0; after(i * 80, () => { pet(kind, out(d, s, 2.6 + air), out(d + 0.15, s, air), 0.6 + j * 0.05, 0.26, 0.7); draw('burst', out(d, s, 0.05), { color: KIN[kind][0], size: 1.1, secs: 0.5 }); }); }
    } else { // 부적을 던지고 영물이 함께 달려들어요. 단계마다 수가 늘어요
      const N = HIT.dart[j], M = HIT.mate[j]; for (let i = 0; i < N; i++) { const s = (i - (N - 1) / 2) * 0.45; draw('dart', out(0.5, s * 0.5, 1.4), out(2.6, s, 0.8), { secs: 0.16, color: i % 2 ? C : H, size: 1.6 + j * 0.1, off: 0 }); }
      for (let i = 0; i < M; i++) { const kind = set[(turn + i) % set.length], s = ((turn + i) % 2 ? 1 : -1) * (0.7 + i * 0.25), h = kind === 'bird' ? 1.5 : 0; pet(kind, out(-0.4, s, h), out(2.3, s * 0.4, h * 0.5), 0.6 + j * 0.06, 0.26); }
      after(170, () => { const g = out(2.6, 0, 0.8); draw('impact', g, { color: H, size: 1.3 + j * 0.14 }); draw('spark', g, { n: 6 + j * 2, color: C, power: 0.8 }); if (j > 1) draw('splash', out(2.6, 0, 0.05), { color: C, size: 1 + j * 0.18, secs: 0.45 }); play('hit', { gain: 0.25 }); });
    }
    if (j === 3) draw('orbit', root || out(0, 0, 0), { kind: 'orb', n: 6, r: 1.15, y: 0.95, secs: 1.1, color: H, size: 0.7, spin: 4 }); // 몸을 도는 부적
    if (j === 4) { pet('dragon', out(-1.4, -1.5, 0.6), out(1.8, 1.2, 1.6), 1, 0.7, 0.2); draw('vortex', out(0, 0, 0.05), { r: 1.4, secs: 0.7, color: C, turns: 2 }); } // 몸을 감고 지나가는 청룡
    if (j === 5) { pet('tiger', out(-1.6, 0.6, 5.5), out(-1.4, 0, 0), 1.9, 0.32, 0.9); after(320, () => { play('boom', { gain: 0.3, rate: 1.1 }); play('roar', { gain: 0.3, rate: 0.95 }); draw('ring', out(-1.4, 0, 0.06), { color: KIN.tiger[0], size: 4, secs: 0.5, flat: true }); draw('burst', out(-1.4, 0, 0.05), { color: H, size: 2.2, secs: 0.6 }); }); } // 등 뒤에 내려서는 백호
  });
}

// ───────── 전직 연출(3차부터). 부적이 둘레에 꽂히고, 영물이 하나씩 내려서요. 마지막에는 거대한 백호가 등 뒤에 떨어져요 ─────────
function omen(kit) {
  const { can, snd, after, shake, job, color, root, foot, sky, ring } = kit, N = 4 + job, H = PALE[clamp(job, 0, 5)], pet = (kind, a, b, size, secs, stay) => can('beast', a, b, { kind, size, secs, stay, color: KIN[kind][0] });
  can('seal', foot, { kind: 'charm', r: 1.8 + (job - 3) * 0.5, secs: 1.6, color, spin: 0.9 }); can('vortex', foot, { r: 2.2, secs: 0.9, color, turns: 2 }); snd('whirl', 0.6, 0.9);
  for (let i = 0; i < N; i++) after(i * 55, () => { can('dart', ring(i, N, 1.8, 5), ring(i, N, 1.8, 0.2), { secs: 0.16, color: i % 2 ? color : H, size: 2.6, off: 0 }); after(160, () => { can('splash', ring(i, N, 1.8, 0.05), { color: i % 2 ? color : H, size: 1.3, secs: 0.5 }); }); if (i % 2 === 0) snd('throw', 0.4, 1 + i * 0.05); });
  can('orbit', root, { kind: 'orb', n: 4 + job, r: 1.35, y: 1, secs: 1.4, color: H, size: 0.9, spin: 4 });
  const side = job > 4 ? ['bird', 'turtle', 'dragon', 'wolf', 'wolf'] : job > 3 ? ['tiger', 'bird', 'turtle', 'wolf'] : ['wolf', 'wolf', 'tiger'], M = side.length; // 단계마다 둘레에 내려서는 영물이 늘어요
  side.forEach((kind, i) => after(260 + i * 90, () => { const h = kind === 'bird' ? 1.5 : kind === 'dragon' ? 0.6 : 0; pet(kind, ring(i, M, 3.4, 3 + h), ring(i, M, 2.1, h), 0.8 + (job - 3) * 0.1, 0.24, 0.9); can('burst', ring(i, M, 2.1, 0), { color: KIN[kind][0], size: 1.5, secs: 0.6 }); snd(kind === 'bird' ? 'throw' : 'hitBig', 0.4, 0.9 + i * 0.08); }));
  if (job > 3) { snd('roar', 0.8, 1); can('dragon', { x: foot.x - 4.5, y: foot.y + 0.6, z: foot.z - 1.3 }, 1.45, { kind: 'dragon', long: 10, secs: 1.1, size: job > 4 ? 1.2 : 0.95, color: KIN.dragon[0] }); }
  if (job > 4) { pet('tiger', { x: sky.x, y: sky.y + 10, z: sky.z - 1.5 }, sky, 3.6, 0.52, 1.3); after(520, () => { shake(0.07); can('seal', sky, { kind: 'quake', r: 3, secs: 1.1, color: H, spin: 0 }); can('burst', sky, { color, size: 4, secs: 0.8 }); can('ring', sky, { color: KIN.tiger[0], size: 6.5, secs: 0.5, flat: true }); can('dust', sky, { n: 12, size: 1.6 }); snd('boom', 1, 1); snd('quake', 0.6, 1); snd('roar', 0.9, 0.8); }); }
}

export const beast = {
  id: 'beast',
  line: {
    id: 'beast', name: '소환', color: '#d68aff', deep: '#5a2a86',
    jobs: ['소환객', '소환호', '소환왕', '소환제', '소환존', '소환신'],
    say: ['부적으로 늑대를 불러 함께 싸운다', '늑대와 백호가 함께 달려든다', '주작을 불러 불비를 쏟는다', '백호와 주작을 거느리고 싸운다', '늑대 떼와 청룡이 적진을 덮친다', '네 영물이 사방에서 덮친다'],
    sk: SK,
  },
  tint: TINT, noun: '석장', tail: '석장', kind: 'staff',
  // 자줏빛 도포와 노란 부적 띠에서 시작해요. 전직할수록 금빛 테와 어깨가 붙고, 마지막은 흰 도포에 자줏빛 망토예요
  coat: [
    { robe: '#6a3f96', robe2: '#3a2258', sash: '#ffd95a' },
    { robe: '#54307e', robe2: '#e2c464', sash: '#ffe27a', cloak: '#331c52' },
    { robe: '#2a1a40', robe2: '#a866e0', sash: '#ffd24a', cloak: '#6a34a0', trim: '#ffdf7a', pads: '#8a4cc4' },
    { robe: '#eadcf8', robe2: '#7a3cb4', sash: '#ffcf3a', cloak: '#4a2078', trim: '#ffd95a', pads: '#c79bff', wide: true },
    { robe: '#170f26', robe2: '#c06aff', sash: '#ffe680', cloak: '#5a1c92', trim: '#ffc94a', pads: '#9a4ae0', wide: true },
    { robe: '#fffaf0', robe2: '#c78aff', sash: '#ffc93a', cloak: '#8a3ad0', trim: '#ffe9a0', pads: '#ffd45a', wide: true },
  ],
  hat: 28, // 금빛에 자줏빛이 섞인 관
  style: { from: 4.6, gap: 3.4, every: 0.7, dmg: 0.62 },
  basic, acts, grow, fin, show, omen,
  role: {
    beCharm: '폭발', beBite: '연타', beFlock: '연타', beClaw: '근접', beSkip: '연쇄', beDrake: '관통', beShell: '주변', beSeal: '장판', beEmber: '낙하', beRound: '지속', bePack: '주변', beRoar: '기절',
    beKin: '소환', beGather: '끌어모으기', beGuard: '보호', beDrain: '회복', beWyrm: '관통', bePounce: '낙하', bePhoenix: '낙하', beTurtle: '기절', beStampede: '직선', beFour: '소환', beHowl: '사방', beStamp: '주변', beTitan: '관통',
  },
  kin: { beShell: 'nova', beSeal: 'ground', beEmber: 'rain', beRound: 'orbit', bePack: 'nova', beRoar: 'nova', beKin: 'rage', beGather: 'pull', beGuard: 'rage', beDrain: 'drain', bePounce: 'giant', bePhoenix: 'rain', beTurtle: 'giant', beFour: 'giant' },
  look: {
    beCharm: 'bomb', beBite: 'dash', beFlock: 'rain', beClaw: 'cuts', beSkip: 'bounce', beDrake: 'dragon', beShell: 'burst', beSeal: 'curse', beEmber: 'sky', beRound: 'orbit', bePack: 'dash', beRoar: 'blast',
    beKin: 'rage', beGather: 'pull', beGuard: 'rage', beDrain: 'drain', beWyrm: 'dragon', bePounce: 'giant', bePhoenix: 'sky', beTurtle: 'giant', beStampede: 'wave', beFour: 'storm', beHowl: 'dash', beStamp: 'blast', beTitan: 'wave',
  },
};
