// 부채의 길. 큰 부채로 꽃바람을 일으켜 앞의 적을 한꺼번에 밀고, 회오리로 모으고, 바람에 띄워 판을 휘저어요. 환생해서 여는 캐릭터예요.
// mu.js, field.js, data.js는 가져오지 않아요(돌고 도는 import가 돼요). 맨 아래의 fan 하나에 다 들어 있어요:
//   line 스킬 표, tint 빛깔, coat와 hat 차림, style과 basic 기본 공격, acts 기술 함수, grow 최고 레벨에서 커지는 것, fin 최고 레벨의 마무리, show 고르는 화면의 시범, omen 전직 연출
//   role 스킬 창에 보이는 갈래, kin 자동 사냥이 그 기술을 무엇처럼 다룰지, look 전직 연출에서 빌려 쓰는 그림
import { view, TAU, clamp, lerp, rnd, angDiff } from './core.js';

const NONE = {};
// 전직 단계마다 바람의 빛깔. TINT가 바람결, PALE이 꽃잎이에요. 두 빛깔을 겹쳐야 꽃바람이 살아 보여요
const TINT = ['#ff9ecb', '#ff84ba', '#e79bff', '#ff8ad8', '#b98cff', '#ffe9ae'];
const PALE = ['#fff0f7', '#ffe0ef', '#ffd3ec', '#ffe6a6', '#ffc0ea', '#ff9ecb'];
// 기본 공격. long 바람이 닿는 거리(m), half 부채꼴의 반각, push 세 번째에 밀어내는 거리(m), leaf 튀는 꽃잎의 수, side 곁바람의 줄 수, more 앞의 다른 적이 받는 몫
const HIT = { long: [3.8, 4.1, 4.6, 5.1, 5.7, 6.4], half: [0.62, 0.68, 0.76, 0.84, 0.92, 1.04], push: [1, 1.1, 1.25, 1.4, 1.55, 1.8], leaf: [5, 7, 9, 11, 13, 16], side: [0, 0, 1, 2, 2, 2], more: 0.6 };

// ───────── 그림: 모두 40 x 24 칸 ─────────
const P = (v) => `${Math.round(v * 100)}%`;
const I = (d, w = 2.6) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const G = (d) => `<path d="${d}" fill="currentColor"/>`, O = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor"/>`;
const KI = (d, w = 1.3) => `<path d="${d}" fill="none" stroke="#17110c" stroke-width="${w}" stroke-linecap="round"/>`; // 바탕색으로 그은 금
const E = (x, y, rx, ry, w = 2) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="none" stroke="currentColor" stroke-width="${w}"/>`;
const turn = (n, g, a0 = 0) => Array.from({ length: n }, (_, i) => `<g transform="rotate(${Math.round(a0 + (i * 360) / n)} 20 12)">${g}</g>`).join('');
const put = (g, x, y, a = 0, k = 1) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${k})">${g}</g>`;
const all = (g, list) => list.map(([x, y, k = 1, a = 0]) => put(g, x, y, a, k)).join('');
const vane = G('M0 9L-13 1.5A15 15 0 0 1 13 1.5z') + KI('M0 8V-5.5M0 8L-7.2 -3.8M0 8L7.2 -3.8') + O(0, 9, 1.8); // 위로 펼친 부채
const LEAF = 'M0 5Q-4.6 1 -2.6 -4.4L0 -2.6 2.6 -4.4Q4.6 1 0 5z', leaf = G(LEAF); // 꽃잎 하나
const bloom = [0, 72, 144, 216, 288].map((a) => `<g transform="rotate(${a})">${G('M0 -1Q-4.4 -4.6 -2.5 -9L0 -7.4 2.5 -9Q4.4 -4.6 0 -1z')}</g>`).join('') + `<circle r="1.5" fill="#17110c"/>`; // 꽃 한 송이
const moon = G('M-4 -8.5Q9 0 -4 8.5 2 0 -4 -8.5z'), cone = I('M-9 -9H9M-6.6 -4.4q6.6 2 12.4 -.2M-4.2 0q4.4 1.6 8 -.2M-2 4.3q2 1 4 0M0 8.6h.6', 2.6); // 오른쪽으로 나는 초승달, 회오리
const ART = {
  향풍선: put(vane, 9.5, 12, 90, 0.86) + I('M25 5.5q6 -3 12 -.5M27 12h11M25 18.5q6 3 12 .5', 2.4),
  삼월풍: put(moon, 7, 12, 0, 0.62) + put(moon, 18, 12, 0, 0.92) + put(moon, 31, 12, 0, 1.26),
  회연선: put(vane, 29, 12.5, 28, 0.74) + I('M20 4.5Q4 1 3.5 11 3.5 21 20 19.5', 2.4) + G('M24 19l-7 -4.2 1 8.4z'),
  난풍무: I('M3 21Q18 17 26 3M9 3Q20 9 36 5M8 12Q24 14 37 20', 2.6) + I('M2 8l6 1M30 11l7 1', 1.8) + all(leaf, [[16, 21, 0.6, 40], [33, 12.5, 0.56, -30]]),
  화시풍: [[33, 4, -8], [37, 12, 0], [33, 20, 8]].map(([x, y, a]) => put(put(leaf, -4, 0, 90, 0.9) + I('M-10 0h-16', 2) + I('M-23 -2.6l-3.4 2.6 3.4 2.6', 1.6), x, y, a)).join(''),
  쌍무선: put(vane, 9.5, 13, -34, 0.76) + put(vane, 30.5, 13, 34, 0.76) + I('M16.5 21q3.500 2.500 7 0M17.500 3.500q2.500 -2 5 0', 2),

  회화풍: put(cone, 20, 12, 0, 1.18) + all(leaf, [[5, 15, 0.66, -30], [35, 16, 0.66, 30]]),
  낙화환: E(20, 13, 15, 7.6, 1.8) + all(leaf, [[5, 13, 0.72, 10], [12, 6.6, 0.62, 60], [28, 6.6, 0.62, 120], [35, 13, 0.72, 170], [27, 20, 0.76, 230], [13, 20, 0.76, 300]]) + O(20, 9.5, 2.3) + G('M16.6 17q0 -5 3.400 -5t3.400 5z'),
  유풍행: put(cone, 8, 9.5, 0, 0.7) + put(cone, 21, 13, 0, 0.8) + put(cone, 33, 9, 0, 0.7) + I('M3 21.500q4 1.500 8 0M28 21q4 1.500 9 0', 1.8),
  화문진: E(20, 12, 18, 10.8, 1.8) + put(bloom, 20, 12.6, 0, 0.92) + O(5.5, 12, 1.3) + O(34.5, 12, 1.3),
  연파풍: I('M16.500 21.500a4 4 0 0 1 7 0M11.500 21.500a9 9 0 0 1 17 0M6.500 21.500a14 14 0 0 1 27 0M1.500 21.500a19 19 0 0 1 37 0', 2.3),
  만향설: all(leaf, [[7, 5, 0.8, 50], [18, 4, 0.6, 100], [29, 6, 0.9, 40], [36, 14, 0.6, 80], [24, 13, 0.82, 70], [12, 14, 0.66, 30], [31, 20.5, 0.72, 60], [5, 20, 0.56, 90]]) + I('M10 21.500l9 -1.500M15 9l5 -.8', 1.8),

  집향풍: put(leaf, 20, 12, 0, 0.96) + turn(4, I('M4 4.500Q8 11 14 11', 2.4) + G('M16.500 11.400l-4.600 -3.200 -.2 5.400z')),
  승풍무: I('M2 20.500q9 1 11 -6 2 -6.500 10 -6 6 0 8 -4.500', 2.8) + G('M36.500 .5l-8.500 1.800 5.500 6z') + all(leaf, [[8, 7, 0.62, 30], [22, 17, 0.7, 80], [33, 15, 0.56, 120]]),
  순풍결: put(vane, 20, 14.5, 0, 0.92) + I('M3 21V9M.8 11.600L3 8.400l2.200 3.200M37 21V9M34.800 11.600L37 8.400l2.200 3.200', 2),
  화우향: G('M20 23Q9 16.500 9 10.500 9 5.500 14 5.500 18 5.500 20 9.500 22 5.500 26 5.500 31 5.500 31 10.500 31 16.500 20 23z') + KI('M20 11v7M16.500 14.500h7', 2.2) + all(leaf, [[4, 8, 0.6, 20], [36, 8, 0.6, -20], [5.5, 18, 0.5, -30], [34.5, 18, 0.5, 30], [20, 2, 0.5, 0]]),
  부운선: I('M4 22q5 -3 10 0t11 0 10 -1M9 17.500q5.500 -2.500 11 0t11 -.5', 2.4) + O(20, 7, 3.4) + I('M9 11V4M6.700 6.400L9 3.200l2.300 3.200M31 11V4M28.700 6.400L31 3.200l2.300 3.200', 2),
  응화파: G('M20 20Q11.500 15 14.500 7L17.600 9.600 20 3l2.400 6.600L25.500 7Q28.500 15 20 20z') + KI('M20 18V11') + I('M8.500 6L4 3M31.500 6L36 3M8 14H2.500M32 14h5.500M10.500 20.500L7 23M29.500 20.500L33 23', 2.4),

  태풍안: turn(3, G('M20 6.500Q27.500 -1.500 38 4 29 3.500 26 10z')) + E(20, 12, 5.6, 5.6, 2.4) + O(20, 12, 1.8),
  삼주풍: put(cone, 7.5, 13, 0, 0.8) + put(cone, 32.5, 13, 0, 0.8) + put(cone, 20, 11, 0, 1.22) + I('M2 23h36', 1.6),
  화해난향: put(bloom, 20, 11.5, 0, 1.12) + all(bloom, [[5.5, 6, 0.48, 20], [34.5, 6, 0.48, 50], [6.5, 18.5, 0.54, 0], [33.500, 18.500, 0.54, 30]]),
  천풍주: G('M12.500 0h15v11.500H33L20 21 7 11.500h5.500z') + KI('M15 3.500q5 2 10 0M15 8q5 2 10 0M14.500 12.500q5.500 2 11 0', 1.6) + I('M1.500 21q4.500 2.800 10 1.600M38.500 21q-4.500 2.800 -10 1.600', 2.2),
  향룡무: I('M3 19q6 5 11 -1.500T24 9q3 -4.500 7 -3', 4.6) + G('M28.500 1.500l9 3.500 2 4.500 -7 1.500 -5.500 -2z') + KI('M33.300 5.700h.2', 1.8) + I('M29.500 2.500L25.500 .6', 1.8) + all(leaf, [[8, 9, 0.66, 30], [17, 4.5, 0.52, 70], [28, 18, 0.7, 110], [36, 16.5, 0.5, 60]]),
  화개풍비: put(bloom, 20, 12.4, 36, 0.76) + turn(8, G('M20 -1.500l3 4.700h-6z') + I('M20 2.500v1.500', 1.8), 22) + I('M1.500 7q3 5 0 10M38.500 7q-3 5 0 10', 2),
};

// ───────── 스킬 표: 칸 넷 x 전직 단계 여섯 ─────────
// n: k 한 번의 피해(공격력에 곱해요), hits 횟수, r 써도 되는 거리, wide 폭이나 반지름, long 바람의 길이(모두 m), half 부채꼴의 반각, count 부채나 회오리나 꽃잎의 수, side 회오리 하나의 반지름, secs 이어지는 초. 빛깔 c는 아래에서 단계마다 넣어요
const hit = (p, n) => `피해 ${P(n.k * (n.hits || 1) * p)}`, jolt = (p, n) => `${hit(p, n)}, 기절 ${n.stun}초`, boost = (p, n) => `공격력 +${P(n.atk * p)}, 공격 속도 +${P(n.haste)}`, cure = (p, n) => `${hit(p, n)}, 체력 ${P(n.heal)} 회복`;
const SK = [
  [ // 1 자주 쓰는 것
    { name: '향풍선', act: 'faGale', cool: 5, n: { k: 1.3, hits: 2, r: 3.8, long: 5, half: 0.8 }, say: '부채를 부쳐 앞의 적 2번 치기', val: hit },
    { name: '삼월풍', act: 'faMoons', cool: 5.5, n: { k: 1.45, hits: 3, r: 4.8, long: 7, wide: 2.8 }, say: '초승달 바람 3줄기 날리기', val: hit },
    { name: '회연선', act: 'faReturn', cool: 5.5, n: { k: 4.3, hits: 2, r: 4.8, long: 6, wide: 2.8, count: 1 }, say: '던진 부채가 돌아오며 2번 베기', val: hit },
    { name: '난풍무', act: 'faBlades', cool: 6, n: { k: 1.2, hits: 12, r: 4.4, long: 5.4, half: 0.95 }, say: '바람 칼날로 12번 몰아치기', val: hit },
    { name: '화시풍', act: 'faDarts', cool: 6.5, n: { k: 3.65, hits: 6, r: 6, long: 8, half: 0.6, count: 6 }, say: '꽃잎 화살을 6번 흩뿌리기', val: hit },
    { name: '쌍무선', act: 'faSway', cool: 7, n: { k: 5.2, hits: 6, r: 5, long: 7, half: 1.25 }, say: '양옆으로 번갈아 6번 부치기', val: hit },
  ],
  [ // 2 넓게 쓰는 것
    { name: '회화풍', act: 'faTwister', cool: 7, n: { k: 0.42, hits: 5, r: 4.4, wide: 2.8, count: 1, secs: 3 }, say: '3초 동안 회오리로 적 모으기', val: hit },
    { name: '낙화환', act: 'faPetal', cool: 8, n: { k: 0.5, hits: 10, r: 3.6, wide: 3.7, count: 5, secs: 5 }, say: '5초 동안 꽃잎 폭풍 두르기', val: hit },
    { name: '유풍행', act: 'faWalkers', cool: 9, n: { k: 1.15, hits: 10, r: 5, wide: 6, side: 1.8, count: 3, secs: 5 }, say: '회오리 3개를 5초 동안 풀어놓기', val: hit },
    { name: '화문진', act: 'faGarden', cool: 9, n: { k: 1.5, hits: 12, r: 4.4, wide: 4.9, count: 3, secs: 6 }, say: '6초 동안 적을 늦추는 꽃밭 깔기', val: hit },
    { name: '연파풍', act: 'faRipple', cool: 9, n: { k: 6.2, hits: 4, r: 4.8, wide: 5.8, count: 5, skin: 'moon' }, say: '바람 고리를 4겹으로 퍼뜨리기', val: hit },
    { name: '만향설', act: 'faBlizzard', cool: 10, n: { k: 4.2, hits: 10, r: 5.2, wide: 6.6, count: 2 }, say: '꽃보라로 10번 몰아 밀어내기', val: hit },
  ],
  [ // 3 특별한 것
    { name: '집향풍', act: 'faPull', cool: 10, n: { k: 1.05, hits: 3, r: 5, wide: 5, stun: 0.9 }, say: '한가운데로 빨아들여 3번 치기', val: jolt },
    { name: '승풍무', act: 'faRide', cool: 10, n: { k: 1.5, hits: 3, r: 6.4, wide: 2.4 }, say: '바람을 타고 3번 옮겨 가며 베기', val: hit },
    { name: '순풍결', act: 'faTail', cool: 16, n: { k: 0.35, r: 6, long: 4.6, half: 0.9, secs: 8, atk: 0.35, haste: 0.35, count: 1 }, say: '8초 동안 순풍을 등에 업기', val: boost },
    { name: '화우향', act: 'faMend', cool: 13, n: { k: 4.6, hits: 2, r: 5, wide: 5.2, heal: 0.25 }, say: '꽃비를 내려 체력 25% 회복하기', val: cure },
    { name: '부운선', act: 'faLift', cool: 13, n: { k: 3.7, hits: 4, r: 5, wide: 5.4, stun: 1.6, tall: 1.5, count: 4 }, say: '적을 띄워 놓고 4번 치기', val: jolt },
    { name: '응화파', act: 'faBloom', cool: 13, n: { k: 5.2, hits: 5, r: 6, wide: 6.6, count: 6 }, say: '적을 꽃봉오리에 모아 터뜨리기', val: hit },
  ],
  [ // 4 필살기
    { name: '태풍안', act: 'faTyphoon', cool: 18, n: { k: 0.95, hits: 10, r: 4.4, wide: 4.8, tall: 6 }, say: '태풍의 눈이 되어 10번 휩쓸기', val: hit },
    { name: '삼주풍', act: 'faTriad', cool: 18.5, n: { k: 1.3, hits: 12, r: 5, wide: 5.6, side: 2, count: 3, tall: 7 }, say: '거대한 회오리 3개로 휩쓸기', val: hit },
    { name: '화해난향', act: 'faSea', cool: 19, n: { k: 1.9, hits: 15, r: 5.2, wide: 6.4, count: 2 }, say: '꽃보라로 온 둘레를 뒤덮기', val: hit },
    { name: '천풍주', act: 'faPillar', cool: 19.5, n: { k: 8.2, hits: 5, r: 6.4, wide: 4.8, tall: 10, side: 0 }, say: '하늘의 바람 기둥 5번 내리꽂기', val: hit },
    { name: '향룡무', act: 'faDragon', cool: 20, n: { k: 5.7, hits: 10, r: 6.6, long: 12, wide: 3.8, tall: 1.15 }, say: '꽃바람 용으로 앞을 휩쓸기', val: hit },
    { name: '화개풍비', act: 'faFinale', cool: 21, n: { k: 15, hits: 6, r: 6.6, wide: 8, count: 8 }, say: '모두 끌어모았다 날려 버리기', val: hit },
  ],
];
for (const row of SK) row.forEach((m, job) => { m.n.c = TINT[job]; m.icon = ART[m.name]; });

// ───────── 도구: 기술 함수와 기본 공격이 같이 써요 ─────────
const at = (x, y, z) => ({ x, y, z });
const up = (g, h) => at(g.x, g.y + h, g.z);
const live = (o) => !!o && o.alive && !(o.drop > 0);
const few = (n) => (view.low ? Math.ceil(n / 2) : n); // 버거운 폰에서는 반만 그려요
let madeFor = null, made = null;
const tools = (F) => { if (madeFor !== F) { madeFor = F; made = makeTools(F); } return made; };
function makeTools(F) {
  const ink = (n) => (n && n.c) || TINT[F.job] || TINT[0], pale = () => PALE[F.job] || PALE[0];
  const when = (t, fn) => F.later(t, () => { if (F.ok()) fn(F.me); }); // t초 뒤에. 쓰러졌거나 떠났으면 건너뛰어요
  const spot = (x, z, h = 0) => at(x, F.ground(x, z) + h, z);                                    // 그 자리의 땅에서 h만큼 위
  const off = (a, r, h = 0, c = F.me) => spot(c.x + Math.sin(a) * r, c.z + Math.cos(a) * r, h); // c에서 a 쪽으로 r미터
  const here = () => at(F.me.x, F.me.y, F.me.z), mid = (o, k = 0.6) => at(o.x, o.y + o.fig.height * k, o.z);

  // ── 그림 ──
  const ringAt = (g, color, size, secs = 0.35) => F.fx('ring', at(g.x, g.y + 0.06, g.z), { color, size, secs, flat: true });
  const wind = (c, yaw, long, wide, color, secs = 0.42, petal = true) => F.fx('gale', at(c.x, c.y + 0.4, c.z), yaw, { long, wide, secs, color, petal });              // 부채꼴로 퍼지는 바람결
  const swirl = (g, r, h, secs, color, to = null, petal = true) => F.fx('twister', g, { r, h, secs, color, to, petal });                                               // 땅에 선 회오리
  const arcAt = (c, yaw, long, size, color, secs = 0.26, h = 0.8) => F.fx('crescent', at(c.x, c.y + h, c.z), yaw, { long, secs, color, size });                        // 초승달 바람
  const leaves = (g, r, n, color, secs = 0.9) => F.fx('petals', g, { n: few(n), r, secs, color });                                                                      // 둘레로 흩어지는 꽃잎
  const mark = (g, r, secs, color, spin = 0.6) => F.fx('seal', g, { kind: 'flower', r, secs, color, spin });                                                           // 바닥에 피는 꽃 문양
  const puff = (g, n, color, power = 0.9) => F.fx('spark', g, { n, color, power });
  const flash = (color, k, secs = 0.12) => { F.fx('vignette', color, k); F.later(secs, () => F.fx('vignette', color, 0), true); }; // 화면 가장자리가 물들어요. 꺼지는 것은 꼭 불러요
  // 꽃 한 송이가 피며 터지는 자리. size는 크기(m)
  const pop = (g, size, color, inner) => { F.fx('splash', g, { color, size, secs: 0.45 }); F.fx('impact', up(g, 0.7), { color: inner, size: size * 0.9, secs: 0.26 }); };
  // 사방으로 부치는 바람. n갈래
  function spread(c, n, long, wide, color, inner, a0 = rnd(TAU), secs = 0.45) { const m = few(n); for (let i = 0; i < m; i++) wind(c, a0 + (i * TAU) / m, long, wide, i % 2 ? inner : color, secs, i % 2 === 0); }

  // ── 노리기 ──
  const face = (f, r) => { const m = F.me, o = F.keep(f, r); if (o) m.yaw = F.toward(m, o); return o; };
  const pack = (r, max, f) => F.around(r, max, live(f) && F.gapOf(f, F.me) < r + 1 ? f : null).filter(live); // 곁의 적을 가까운 차례로
  const inRing = (c, r) => F.foes.filter((e) => live(e) && F.gapOf(e, c) < r).sort((a, b) => F.gapOf(a, c) - F.gapOf(b, c));
  const inFan = (c, long, half, yaw) => F.foes.filter((e) => { if (!live(e)) return false; const d = F.gapOf(e, c); return d < long + 0.3 && (d < 1 || Math.abs(angDiff(yaw, F.toward(c, e))) < half); }).sort((a, b) => F.gapOf(a, c) - F.gapOf(b, c));
  // (x, z)에서 yaw 쪽으로 long미터, 폭 wide인 줄에 걸친 적을 가까운 차례로. seen에 든 적은 빼요
  function row(x, z, yaw, long, wide, seen, from = -0.4) {
    const sx = Math.sin(yaw), cz = Math.cos(yaw), list = [];
    for (const e of F.foes) { if (!live(e) || (seen && seen.has(e))) continue; const dx = e.x - x, dz = e.z - z, u = dx * sx + dz * cz; if (u > from && u < long + 0.4 && Math.abs(dx * cz - dz * sx) < wide * 0.5 + 0.35) list.push({ e, u }); }
    return list.sort((a, b) => a.u - b.u).map((q) => q.e);
  }
  // r 안에서 가장 많이 모여 선 자리
  function thick(f, r, near = 2.6) {
    let best = live(f) && F.gapOf(f, F.me) < r + 1.5 ? f : F.closest(r + 1), n = -1; if (!best) return off(F.me.yaw, 2.4); if (best.boss) return spot(best.x, best.z);
    for (const e of pack(r, 14, f)) { let m = 0; for (const o of F.foes) if (live(o) && F.gapOf(o, e) < near) m++; if (m > n) { n = m; best = e; } } return spot(best.x, best.z);
  }

  // ── 맞히고 움직이기 ──
  // 여럿을 한 번에 맞혀요. 첫째만 크게 그리고 셋째부터는 조용해요. o: big, soft 칼자국 없이, clip, stun, push 밀어내는 거리(m). 미는 쪽은 from이 있으면 거기서 바깥으로, 없으면 각 a
  function smite(list, k, color, o = NONE) {
    let i = 0;
    for (const e of list) {
      if (!live(e)) continue; const first = i === 0; if (i < (o.soft ? 2 : 4)) F.fx('impact', mid(e), { color, size: first && o.big ? 2.1 : 1.4 });
      F.strike(e, F.roll(k), { main: first && !o.soft, big: first && !!o.big, quiet: i > (o.soft ? 0 : 2), clip: o.clip, stun: o.stun || 0, color }); i++;
      if (o.push && live(e) && !e.boss) { const w = o.push * (e.big ? 0.4 : 1), b = o.from ? F.toward(o.from, e) : o.a || 0; F.shove(e, Math.sin(b) * w, Math.cos(b) * w); }
    }
    return i;
  }
  // c로 빨아들이기. 가운데 stay미터 안의 적은 그대로 두고, 한 번에 많아야 pull미터만 끌어요. spin이 있으면 돌면서 빨려 와요
  function suck(c, r, pull, stay = 0.6, spin = 0) {
    for (const e of F.foes) {
      if (!live(e) || e.boss) continue; const d = F.gapOf(e, c); if (d > r || d < 0.05) continue; const q = e.big ? 0.45 : 1, w = (Math.max(0, Math.min(pull, d - stay)) * q) / d, s = (spin * q) / d, dx = c.x - e.x, dz = c.z - e.z;
      F.shove(e, dx * w + dz * s, dz * w - dx * s);
    }
  }
  const chill = (list, secs) => { for (const e of list) if (live(e)) e.cold = Math.max(e.cold || 0, secs); }; // 꽃바람에 발이 묶여 느려져요
  // 적을 h미터까지 띄웠다가 secs초 뒤에 내려놓아요. 들판이 발을 땅으로 당기는 몫까지 더해 둬요. 보스는 뜨지 않아요
  const airy = (t, secs) => Math.min(1, t / 0.22) * clamp((secs - t) / 0.16, 0, 1);
  function hoist(list, h, secs) { const some = list.filter((e) => live(e) && !e.boss); if (some.length) F.run(secs, (t, dt) => { const k = airy(t, secs) * Math.exp(16 * Math.min(dt, 0.05)); some.forEach((e, i) => { if (live(e)) e.y = F.ground(e.x, e.z) + (h * (e.big ? 0.4 : 1) * (0.86 + 0.14 * Math.sin(t * 7 + i * 1.7))) * k; }); }); }
  function float(h, secs) { F.run(secs, (t, dt) => { if (F.ok()) { const m = F.me; m.y = F.ground(m.x, m.z) + h * airy(t, secs) * Math.exp(16 * Math.min(dt, 0.05)); } }); } // 주인공이 떠올라요
  // secs초를 hits번으로 고르게 나눠 불러요. 돌려주는 함수를 부르면 그쳐요
  function beatsOf(secs, hits, fn, each, done) { let i = 0; const gap = secs / hits; return F.run(secs, (t, dt) => { if (!F.ok()) return; if (each) each(t, dt); while (i < hits && t >= (i + 0.5) * gap) { const m = i++; fn(m, m === hits - 1, t); } }, done); } // done: 다 돌았거나 그쳤을 때
  // 줄을 따라 바람이 달려가며 닿는 적을 한 번씩 맞혀요. cut을 넘기면 여러 줄이 같이 써요
  function sweep(c, yaw, long, wide, secs, k, color, o = NONE) { const cut = o.cut || new Set(); F.run(secs, (t) => { if (!F.ok()) return; const list = row(c.x, c.z, yaw, long * Math.min(1, t / secs), wide, cut); for (const e of list) cut.add(e); smite(list, k, color, { a: yaw, ...o }); }); }
  return { ink, pale, when, spot, off, here, mid, ringAt, wind, swirl, arcAt, leaves, mark, puff, flash, pop, spread, face, pack, inRing, inFan, row, thick, smite, suck, chill, hoist, float, beatsOf, sweep };
}

// ───────── 기본 공격: 두 번 부쳐 치고, 세 번째에 크게 부쳐 멀리 밀어내요. 단계가 오르면 바람이 넓어지고 곁바람과 꽃잎이 늘어요 ─────────
let puffs = 0;
function basic(F, f, T) {
  const { ink, pale, off, here, mid, ringAt, wind, swirl, arcAt, leaves, puff, inFan } = tools(F), C = ink(), H = pale(), j = clamp(F.job, 0, 5), q = F.roll(T.dmg), big = ++puffs % 3 === 0, wait = big ? 0.2 : 0.12;
  f.due += q.dmg; F.me.fig.play('gust', { wind: wait, hold: big ? 0.12 : 0.05 }); F.snd(big ? 'swingBig' : 'swing', { gain: big ? 0.6 : 0.42, rate: rnd(0.88, 1) });
  F.later(wait, () => {
    f.due = Math.max(0, f.due - q.dmg); const o = F.ok() && F.keep(f, T.from + 1.4); if (!live(o)) return;
    const me = F.me, yaw = F.toward(me, o), long = Math.max(HIT.long[j] + (big ? 1 : 0), F.gapOf(o, me) + 0.6), half = HIT.half[j] * (big ? 1.2 : 1), wide = 2 * long * Math.sin(Math.min(1.35, half)), c = here(), part = { dmg: q.dmg * HIT.more, crit: false };
    wind(c, yaw, long, wide, C, big ? 0.5 : 0.36, true); arcAt(c, yaw, long * 0.8, (big ? 2.2 : 1.6) + j * 0.24, H, big ? 0.32 : 0.24, 0.85);
    for (let i = 0; i < few(HIT.side[j]); i++) arcAt(c, yaw + (i ? -1 : 1) * half * 0.62, long * 0.72, 1.2 + j * 0.16, C, 0.26, 0.7); // 양옆의 곁바람
    puff(off(yaw, 1.1, 0.9), few(HIT.leaf[j]), H, 0.7 + j * 0.07);
    if (big) { // 크게 부치기: 바람이 겹치고 꽃잎이 둘레로 흩날려요
      ringAt(off(yaw, 0.8), C, 2.2 + j * 0.4, 0.34); F.snd('whirl', { gain: 0.26, rate: 1.2 }); F.shake(0.008 + j * 0.002); if (j > 0) leaves(off(yaw, long * 0.4), 1.4 + j * 0.25, 7 + j * 3, H, 0.7);
      if (j > 2) wind(c, yaw, long * 0.75, wide * 0.6, H, 0.42, false); if (j > 3) { const s = puffs % 2 ? 0.5 : -0.5; swirl(off(yaw + s, 1.2), 0.5, 2.2, 0.6, C, off(yaw + s * 0.7, long)); } if (j > 4) F.fx('vortex', off(yaw, 1.4), { r: 2.2, secs: 0.45, color: H, turns: 1 });
    }
    F.fx('impact', mid(o), { color: H, size: 1.4 + j * 0.12 }); F.strike(o, q, { main: true, big, clip: F.flip(puffs), color: C });
    const reach = big ? HIT.push[j] : 0.16; for (const e of [o, ...inFan(c, long, half, yaw).filter((v) => v !== o)]) { if (e !== o) F.strike(e, part, { quiet: true, color: C }); if (live(e) && !e.boss) { const w = reach * (e.big ? 0.35 : 1), b = F.toward(me, e); F.shove(e, Math.sin(b) * w, Math.cos(b) * w); } }
    if (big) F.shove(me, -Math.sin(yaw) * 0.12, -Math.cos(yaw) * 0.12);
  });
}

// ───────── 기술 함수: (노린 적, 숫자, 세기) => 동작이 걸리는 초 ─────────
const acts = (F) => {
  const { ink, pale, when, spot, off, here, mid, ringAt, wind, swirl, arcAt, leaves, mark, puff, flash, pop, spread, face, pack, inRing, inFan, row, thick, smite, suck, chill, hoist, float, beatsOf, sweep } = tools(F);
  const halt = {}, stopOf = (key) => { if (halt[key]) halt[key](); halt[key] = null; }; // 이어지는 기술을 다시 쓰면 앞의 것은 거둬요

  // 향풍선: 부채를 크게 부쳐 부채꼴의 꽃바람을 일으켜요. 부칠 때마다 더 멀리 퍼져요. twin이면 양옆으로 바람결이 하나씩 더 퍼져요
  function faGale(f, n, p) {
    const C = ink(n), H = pale(), gap = 0.26;
    for (let i = 0; i < n.hits; i++) {
      when(i * gap, (me) => { face(f, n.r + 1.5); me.fig.play('gust', { wind: 0.14, hold: 0.08 }); F.snd('swingBig', { gain: 0.6, rate: 0.95 + i * 0.08 }); });
      when(0.14 + i * gap, (me) => {
        const end = i === n.hits - 1, yaw = me.yaw, c = here(), long = n.long * (end ? 1 : 0.86), wide = 2 * long * Math.sin(Math.min(1.35, n.half));
        wind(c, yaw, long, wide, C, 0.46, true); wind(c, yaw, long * 0.7, wide * 0.55, H, 0.36, false);
        for (const s of [-1, 1]) { arcAt(c, yaw + s * n.half * 0.6, long * 0.8, 1.7, s > 0 ? H : C, 0.32, 0.7); if (n.twin && end) wind(c, yaw + s * n.half * 0.9, long * 0.8, wide * 0.4, H, 0.42, true); }
        puff(off(yaw, 1.2, 0.9), 10, H, 1); F.snd('whirl', { gain: 0.3, rate: 1.3 }); F.shake(end ? 0.018 : 0.008);
        smite(inFan(c, n.long, n.half, yaw), n.k * p, C, { big: end, push: end ? 1.5 : 0.2, from: c, clip: F.flip(i) });
      });
    }
    return 0.18 + n.hits * gap;
  }

  // 삼월풍: 부칠 때마다 초승달 바람이 하나씩 날아가요. 뒤로 갈수록 달이 차올라요. count만큼 나란히 갈라져 날아가요
  function faMoons(f, n, p) {
    const C = ink(n), H = pale(), gap = 0.19, N = n.count || 1;
    for (let i = 0; i < n.hits; i++) {
      when(i * gap, (me) => { face(f, n.r + 1.5); me.fig.play(i % 2 ? 'slashL' : 'gust', { wind: 0.1, hold: 0.04 }); F.snd('swing', { gain: 0.55, rate: 1 + i * 0.1 }); });
      when(0.1 + i * gap, (me) => {
        const end = i === n.hits - 1, yaw = me.yaw, c = off(yaw, 0.4), cut = new Set(), fat = 0.8 + i * 0.22, secs = 0.34;
        for (let j = 0; j < N; j++) {
          const s = j - (N - 1) / 2, a = yaw + s * 0.42; arcAt(c, a, n.long, n.wide * fat * (s ? 0.75 : 1), C, secs, 0.62 + i * 0.14); if (!view.low) arcAt(off(a, -0.5, 0, c), a, n.long * 0.92, n.wide * fat * 0.6, H, secs + 0.06, 0.8 + i * 0.14);
          sweep(c, a, n.long, n.wide * (0.9 + 0.1 * i), secs, n.k * p, C, { cut, big: end, push: end ? 1.1 : 0.15, clip: F.flip(i) });
        }
        ringAt(c, H, 1.6 + i * 0.6, 0.28); if (end) { leaves(off(yaw, n.long * 0.45), 2, 12, H, 0.8); F.snd('swingBig', { gain: 0.5, rate: 1.1 }); F.shake(0.018); }
      });
    }
    return 0.2 + n.hits * gap;
  }

  // 회연선: 활짝 편 부채가 빙글빙글 날아갔다가 제비처럼 휘어 돌아와요. 갈 때 한 번, 올 때 한 번 베어요. count는 던지는 부채의 수
  function faReturn(f, n, p) {
    const C = ink(n), H = pale(), secs = 0.78, N = n.count || 1; const o = face(f, n.r + 1.5); F.me.fig.play('throw', { wind: 0.14, hold: 0.3 }); F.snd('throw', { gain: 0.7, rate: 0.75 });
    when(0.14, (me) => {
      const x = me.x, z = me.z, yaw = me.yaw, long = Math.max(n.long, o ? Math.min(F.gapOf(o, me) + 1.4, n.long + 1.5) : 0), seen = [new Set(), new Set()]; F.snd('whirl', { gain: 0.6, rate: 1.4 });
      for (let j = 0; j < N; j++) {
        const s = j - (N - 1) / 2, a = yaw + s * 0.62, bend = (j % 2 ? -1 : 1) * 1.1, sx = Math.sin(a), cz = Math.cos(a), g = at(x, me.y, z); let tick = 0;
        F.fx('orbit', g, { kind: 'sword', n: 5, r: 0.5 + n.wide * 0.06, y: 0.85, secs: secs + 0.12, color: j % 2 ? H : C, size: 0.5, spin: 17 * (j % 2 ? -1 : 1) }); // 부챗살이 도는 모습
        F.run(secs, (t) => {
          if (!F.ok()) return; const u = Math.min(1, t / secs), d = Math.sin(Math.PI * u) * long, w = Math.sin(TAU * u) * bend, m = F.me, back = Math.max(0, u * 2 - 1) ** 2, x0 = lerp(x, m.x, back), z0 = lerp(z, m.z, back), px = g.x, pz = g.z, way = u < 0.5 ? 0 : 1; // 돌아올 때는 움직인 주인공을 따라와요
          g.x = x0 + sx * d + cz * w; g.z = z0 + cz * d - sx * w; g.y = F.ground(g.x, g.z);
          const list = inRing(g, n.wide * 0.5 + 0.7).filter((e) => !seen[way].has(e)); for (const e of list) seen[way].add(e); smite(list, n.k * p, C, { big: true, push: way ? 0 : 0.35, a, clip: F.flip(way) });
          if (t < tick) return; tick = t + (view.low ? 0.14 : 0.085); arcAt(g, Math.atan2(g.x - px, g.z - pz), 0.7, n.wide * 0.62, j % 2 ? H : C, 0.2, 0.75); puff(up(g, 0.85), 3, H, 0.5); // 지나간 길에 바람결과 꽃잎이 남아요
        }, () => { if (F.ok() && !j) { puff(off(F.me.yaw, 0.5, 1.1), 8, H, 0.7); F.snd('swing', { gain: 0.5, rate: 1.5 }); } });
      }
      when(secs * 0.5, () => { const g = off(yaw, long); ringAt(g, H, n.wide * 1.3, 0.3); leaves(g, 1.6, 9, H, 0.6); F.snd('swing', { gain: 0.4, rate: 0.8 }); F.shake(0.01); });
    });
    return 0.52;
  }

  // 난풍무: 춤추듯 부채를 놀려 바람 칼날을 쏟아요. 칼날이 양옆에서 엇갈려 지나가고, 마지막에 크게 부쳐요. twin이면 하늘에서도 칼날이 떨어져요
  function faBlades(f, n, p) {
    const C = ink(n), H = pale(), gap = 0.078, lead = 0.1; face(f, n.r + 1.5); F.snd('whirl', { gain: 0.6, rate: 1.3 });
    for (let i = 0; i < n.hits; i++) when(lead + i * gap, (me) => {
      const end = i === n.hits - 1; if (!end && !F.crowd(n.long + 1.5)) return; if (i % 4 === 0) face(f, n.r + 1.5);
      const yaw = me.yaw, c = here(), s = i % 2 ? 1 : -1, u = 1 + ((i * 0.37) % 1) * (n.long - 1.8), g = off(yaw + s * n.half * 0.5, u), b = yaw - s * 1.15; if (end || i % 3 === 0) me.fig.play(end ? 'gust' : i % 2 ? 'slashL' : 'slashR', { wind: 0.04, hold: end ? 0.2 : 0.02 });
      if (end) { wind(c, yaw, n.long + 0.8, n.long * 1.6, C, 0.5, true); arcAt(c, yaw, n.long, 3.4, H, 0.34); leaves(off(yaw, 2.2), 2.4, 16, H, 0.8); F.snd('swingBig', { gain: 0.8, rate: 0.9 }); F.shake(0.028); }
      else {
        arcAt(off(b + Math.PI, 1.5, 0, g), b, 3, 1.5 + (i % 3) * 0.25, i % 3 ? C : H, 0.2, 0.55 + (i % 4) * 0.22); if (!view.low || i % 2) F.fx('slash', up(g, 0.9), { angle: s * 0.6 + rnd(-0.4, 0.4), size: 2.6, color: H, secs: 0.2, width: 0.9 });
        if (n.twin && i % 2 && !view.low) arcAt(off(yaw + rnd(-1, 1), rnd(1, n.long)), rnd(TAU), 1.2, 1.7, H, 0.22, 1.5); if (i % 2 === 0) F.snd('swing', { gain: 0.32, rate: 1.25 + i * 0.03 }); if (i % 4 === 2) F.shake(0.009);
      }
      smite(inFan(c, n.long, n.half, yaw), n.k * p, C, { big: end, push: end ? 1.5 : 0.04, from: c, clip: F.flip(i) });
    });
    return lead + n.hits * gap + 0.16;
  }

  // 화시풍: 등 뒤에 떠오른 꽃잎들이 화살이 되어 부챗살로 날아가 꿰뚫어요. count는 한 번에 날아가는 화살의 수
  function faDarts(f, n, p) {
    const C = ink(n), H = pale(), lead = 0.2, gap = 0.13, fly = 0.16, M = few(n.count), m0 = F.me; face(f, n.r + 1.5); m0.fig.play('cheer', { wind: 0.14, hold: 0.06 }); F.snd('draw', { gain: 0.6, rate: 1.3 }); leaves(here(), 1.7, 18, H, 0.8); ringAt(m0, C, 3, 0.4);
    for (let i = 0; i < n.hits; i++) when(lead + i * gap, (me) => {
      const o = face(f, n.r + 1.5); if (i && !o) return; const end = i === n.hits - 1, yaw = me.yaw, c = here(), sx = Math.sin(yaw), cz = Math.cos(yaw), list = inFan(c, n.long, n.half, yaw);
      if (i % 2 === 0 || end) me.fig.play('gust', { wind: 0.05, hold: end ? 0.18 : 0.03 }); F.snd('throw', { gain: 0.45, rate: 1.2 + i * 0.07 });
      for (let j = 0; j < M; j++) {
        const s = M > 1 ? (j / (M - 1) - 0.5) * 2 : 0, from = at(c.x - sx * 0.5 + cz * s * 1.3, c.y + 2.1 - Math.abs(s) * 0.7, c.z - cz * 0.5 - sx * s * 1.3), e = i % 2 ? list[(j + i) % Math.max(1, list.length)] : null, to = e ? mid(e, 0.5) : off(yaw + s * n.half * 0.92 + rnd(-0.05, 0.05), n.long * rnd(0.72, 1), 0.3); // 한 번은 고르게 펼치고, 한 번은 적을 노려요
        F.fx('arrow', from, to, { secs: fly, color: j % 2 ? H : C, size: end ? 1.3 : 1, stick: 0.3 }); if (j % 2 === 0) F.fx('dart', from, to, { secs: fly, color: H, size: 1.3, off: 0 });
      }
      when(fly * 0.75, () => { smite(inFan(c, n.long, n.half, yaw), n.k * p, C, { big: end, push: end ? 0.9 : 0.06, a: yaw, clip: F.flip(i) }); if (i % 2) puff(off(yaw, n.long * 0.55, 0.7), 7, H, 0.9); if (end) { wind(c, yaw, n.long, n.long * 0.9, C, 0.42, true); F.shake(0.022); } });
    });
    return lead + n.hits * gap + 0.16;
  }

  // 쌍무선: 두 부채를 든 듯 왼쪽과 오른쪽을 번갈아 부쳐요. 적이 이리저리 쓸리다가 마지막 한 번에 앞으로 날아가요. twin이면 부칠 때마다 작은 회오리가 하나씩 걸어 나가요
  function faSway(f, n, p) {
    const C = ink(n), H = pale(), gap = 0.21, lead = 0.12; face(f, n.r + 1.5);
    for (let i = 0; i < n.hits; i++) {
      const end = i === n.hits - 1, s = i % 2 ? 1 : -1;
      when(i * gap, (me) => { if (i && !F.crowd(n.long + 1.5)) return; if (i % 2 === 0) face(f, n.r + 1.5); me.fig.play(end ? 'gust' : s > 0 ? 'slashL' : 'slashR', { wind: lead, hold: end ? 0.2 : 0.03 }); F.snd('swingBig', { gain: 0.6, rate: 0.85 + i * 0.05 }); });
      when(lead + i * gap, (me) => {
        const yaw = me.yaw, c = here(), a = yaw + (end ? 0 : s * 0.5), A = i % 2 ? H : C;
        wind(c, a, n.long * (end ? 1.15 : 1), n.long * (end ? 1.9 : 1.25), A, 0.5, true); arcAt(c, a, n.long * 0.9, 3 + i * 0.16, i % 2 ? C : H, 0.32, 0.85); arcAt(off(a + s * 1.4, 1), a - s * 0.5, n.long * 0.6, 2, A, 0.36, 0.5);
        if (i % 3 === 2) leaves(off(a, 2.6), 2.6, 14, H, 0.8); if (n.twin && (!view.low || i % 2)) swirl(off(a, 1.2), 0.75, 3, 0.7, A, off(a + s * 0.3, n.long)); ringAt(off(a, 1), A, 3, 0.3); F.snd('whirl', { gain: 0.3, rate: 1.1 + (i % 2) * 0.2 }); F.shake(end ? 0.034 : 0.014);
        smite(inFan(c, n.long, n.half, yaw), n.k * p, C, { big: true, push: end ? 2 : 0.45, a: end ? yaw : yaw + s * 1.4, clip: F.flip(i) });
        if (end) { for (const q of [-1, 1]) wind(c, yaw + q * 0.85, n.long * 0.85, n.long * 0.7, H, 0.46, true); F.fx('burst', off(yaw, 1), { color: C, size: 3, secs: 0.6 }); flash(C, 0.3, 0.14); F.snd('boom', { gain: 0.4, rate: 1.4 }); }
      });
    }
    return lead + n.hits * gap + 0.12;
  }

  // 회화풍: 적이 모인 자리에 회오리를 세워요. 몇 초 동안 서서 둘레의 적을 휘감아 당겨요. count만큼 세워요
  function faTwister(f, n, p) {
    const C = ink(n), H = pale(), N = n.count || 1, R = n.wide; face(f, n.r + 1.5); F.me.fig.play('gust', { wind: 0.18, hold: 0.16 }); F.snd('swingBig', { gain: 0.6, rate: 0.85 });
    when(0.18, (me) => {
      const c = thick(f, n.r, R), g = Array.from({ length: N }, (_, j) => (N > 1 ? off(me.yaw + 0.5 + (j * TAU) / N, R * 0.6, 0, c) : c)), reach = N > 1 ? R * 1.35 : R; F.snd('whirl', { gain: 0.8, rate: 0.9 }); wind(here(), me.yaw, Math.max(2, F.gapOf(c, me)), 1.8, H, 0.3, true);
      g.forEach((q, j) => { swirl(q, R * (N > 1 ? 0.42 : 0.52), 3.8, n.secs, j % 2 ? H : C); ringAt(q, C, R * 1.4, 0.4); }); F.fx('dust', c, { n: 8, size: 1 });
      beatsOf(n.secs, n.hits, (i, end) => {
        smite(inRing(c, reach), n.k * p, C, { soft: i % 2 === 1, big: end, clip: F.flip(i) }); suck(c, reach + 1, 0.8, 0.5, 0.35); ringAt(c, i % 2 ? H : C, reach * 1.9, 0.45);
        if (i % 2 === 0) { leaves(c, reach * 0.8, 10, H, 0.9); F.snd('whirl', { gain: 0.34, rate: 1.1 }); } if (end) { pop(c, R * 0.8, C, H); F.shake(0.014); }
      });
    });
    return 0.42;
  }

  // 낙화환: 꽃잎이 고리를 이루어 몇 초 동안 주인공과 함께 돌아요. count는 고리에 도는 꽃날의 수. twin이면 바깥에 거꾸로 도는 고리가 하나 더 있어요
  function faPetal(f, n, p) {
    const C = ink(n), H = pale(), m0 = F.me, R = n.wide, rings = []; let a = m0.yaw, next = 0; stopOf('petal'); if (halt.rings) halt.rings.forEach((q) => q.stop());
    m0.fig.play('spin', { wind: 0.2, hold: 0.12 }); F.snd('whirl', { gain: 0.7, rate: 1.1 }); mark(here(), R * 0.8, 0.8, C, 1.6); ringAt(m0, C, R * 2.1, 0.5);
    const ring = (o) => { const q = F.fx('orbit', m0, o); if (q && q.stop) rings.push(q); }; ring({ kind: 'knife', n: n.count, r: R * 0.72, y: 0.75, secs: n.secs, color: C, size: 0.7, spin: 4.6 }); if (n.twin) ring({ kind: 'knife', n: n.count, r: R * 1.02, y: 1.05, secs: n.secs, color: H, size: 0.62, spin: -3.8 }); halt.rings = rings;
    halt.petal = beatsOf(n.secs, n.hits, (i, end) => {
      const me = F.me; smite(inRing(me, R + 0.25), n.k * p, C, { soft: i % 3 > 0, big: end, clip: 'slashR', push: end ? 1 : 0.05, from: me });
      if (i % 2 === 0) F.snd('swing', { gain: 0.24, rate: 1.2 + (i % 4) * 0.08 }); if (end) { spread(me, 4, R + 1, 2.4, C, H); F.snd('swingBig', { gain: 0.5 }); }
    }, (t, dt) => {
      a += dt * 5; if (t < next) return; next = t + (view.low ? 0.3 : 0.16); const me = F.me, i = Math.round(t / 0.16);
      for (const s of [0, Math.PI]) arcAt(off(a + s, R * 0.75), a + s + Math.PI / 2, 1.4, 1.7, s ? H : C, 0.28, 0.6 + 0.2 * (i % 3)); if (i % 4 === 0) leaves(me, R * 0.95, 18, i % 8 ? C : H, 1.1); // 꽃잎이 고리를 따라 흘러요
    }, () => rings.forEach((q) => q.stop()));
    return 0.34;
  }

  // 유풍행: 회오리들이 저마다 적을 찾아 걸어 다녀요. 스친 적은 바람에 끌려 같이 걸어요. count는 회오리의 수, side는 하나의 반지름
  let roam = 0;
  function faWalkers(f, n, p) {
    const C = ink(n), H = pale(), id = ++roam, N = n.count, leg = n.secs / 4, S = n.side; face(f, n.r + 1.5); F.me.fig.play('gust', { wind: 0.16, hold: 0.2 }); F.snd('whirl', { gain: 0.8, rate: 0.95 }); F.snd('swingBig', { gain: 0.5, rate: 0.9 }); ringAt(F.me, C, 4, 0.4); leaves(here(), 2.4, 18, H, 0.9);
    when(0.16, (me) => {
      const walk = Array.from({ length: N }, (_, j) => { const g = off(me.yaw + (j - (N - 1) / 2) * 0.8, 1.3); return { ax: g.x, az: g.z, bx: g.x, bz: g.z, x: g.x, z: g.z }; }); let turnN = -1;
      beatsOf(n.secs, n.hits, (i, end) => {
        if (id !== roam) return; const seen = new Set();
        walk.forEach((w, j) => {
          const list = inRing(w, S).filter((e) => !seen.has(e)); for (const e of list) seen.add(e); smite(list, n.k * p, j % 2 ? H : C, { soft: j > 0, big: end, clip: F.flip(i) });
          for (const e of list) if (live(e) && !e.boss) { const q = e.big ? 0.4 : 1; F.shove(e, clamp(w.x + (w.bx - w.ax) * 0.12 - e.x, -0.8, 0.8) * q, clamp(w.z + (w.bz - w.az) * 0.12 - e.z, -0.8, 0.8) * q); } // 걸어가는 쪽으로 데려가요
          if ((i + j) % 2 === 0) { const g = spot(w.x, w.z); ringAt(g, j % 2 ? H : C, S * 1.9, 0.4); puff(up(g, 1), 5, H, 0.9); }
        });
        if (i % 2 === 0) F.snd('whirl', { gain: 0.3, rate: 1 + (i % 3) * 0.12 });
      }, (t) => {
        if (id !== roam) return; const m = Math.min(3, Math.floor(t / leg));
        if (m !== turnN) { // 다음 갈 곳을 골라요. 서로 다른 적을 좇고, 적이 없으면 둘레를 거닐어요
          turnN = m; const list = pack(n.wide + 1, 12, null);
          walk.forEach((w, j) => { const o = list.length ? list[(j * Math.max(1, Math.floor(list.length / N)) + m) % list.length] : null, to = o ? at(o.x, 0, o.z) : off(j * 2.1 + m * 1.3, n.wide * 0.55), dx = to.x - w.x, dz = to.z - w.z, d = Math.hypot(dx, dz) || 1, q = Math.min(1, (3.4 * leg) / d); w.ax = w.x; w.az = w.z; w.bx = w.x + dx * q; w.bz = w.z + dz * q; swirl(spot(w.ax, w.az), S * 0.62, 3.6 + (j % 2) * 0.6, leg + 0.12, j % 2 ? H : C, spot(w.bx, w.bz), !view.low || j === 0); });
        }
        const u = clamp((t - m * leg) / leg, 0, 1); for (const w of walk) { w.x = lerp(w.ax, w.bx, u); w.z = lerp(w.az, w.bz, u); }
      });
    });
    return 0.4;
  }

  // 화문진: 바닥에 큰 꽃 문양이 피고, 그 위에 꽃이 번갈아 터져요. 밟은 적은 느려져요. count는 한 번에 피는 꽃의 수
  function faGarden(f, n, p) {
    const C = ink(n), H = pale(), eye = here(), R = n.wide, M = few(n.count); F.me.fig.play('spin', { wind: 0.2, hold: 0.14 }); F.snd('ult', { gain: 0.35, rate: 1.4 }); F.snd('whirl', { gain: 0.5, rate: 0.9 }); let a = rnd(TAU); stopOf('garden');
    mark(eye, R, n.secs + 0.3, C, 0.35); mark(eye, R * 0.5, n.secs + 0.3, H, -0.7); ringAt(eye, C, R * 2.2, 0.6); leaves(eye, R, 24, H, 1.2); flash(C, 0.25, 0.2);
    halt.garden = beatsOf(n.secs, n.hits, (i, end) => {
      const list = inRing(eye, R + 0.25); chill(list, 0.8); smite(list, n.k * p, C, { soft: i % 2 === 1, big: end, push: end ? 0.8 : 0, from: eye, clip: F.flip(i) }); a += 2.4;
      for (let j = 0; j < M; j++) { const e = j === 0 && list.length ? list[i % list.length] : null, g = e ? spot(e.x, e.z) : off(a + (j * TAU) / M, R * (0.35 + 0.5 * ((i + j * 2) % 3) * 0.5), 0, eye); F.fx('splash', g, { color: j % 2 ? H : C, size: 1.5 + (i % 3) * 0.3, secs: 0.5 }); ringAt(g, j % 2 ? C : H, 1.8, 0.4); if (j === 0) puff(up(g, 0.6), 6, H, 1); }
      if (i % 3 === 2) leaves(eye, R * 0.9, 16, i % 2 ? H : C, 1.2); if (i % 2 === 0) F.snd('cue', { gain: 0.16, rate: 1 + (i % 6) * 0.1 }); if (end) { F.fx('burst', eye, { color: H, size: R * 0.9, secs: 0.7 }); F.shake(0.02); F.snd('boom', { gain: 0.4, rate: 1.3 }); }
    });
    return 0.4;
  }

  // 연파풍: 발밑에서 바람 고리가 겹겹이 퍼져 나가요. 한 겹은 초승달로, 한 겹은 꽃바람으로 번갈아 퍼져요. count는 한 겹의 갈래 수
  function faRipple(f, n, p) {
    const C = ink(n), H = pale(), gap = 0.23, secs = 0.3, R = n.wide, a0 = F.me.yaw;
    for (let i = 0; i < n.hits; i++) {
      when(i * gap, (me) => { me.fig.play(i % 2 ? 'gust' : 'spin', { wind: 0.14, hold: 0.06 }); F.snd('swingBig', { gain: 0.5, rate: 0.85 + i * 0.09 }); });
      when(0.14 + i * gap, () => {
        const end = i === n.hits - 1, c = here(), M = few(n.count + (end ? 2 : 0)), a = a0 + i * 0.5, cut = new Set(), r1 = R * (end ? 1.05 : 1), A = i % 2 ? H : C;
        for (let j = 0; j < M; j++) { const b = a + (j * TAU) / M; if (i % 2) wind(c, b, r1, (r1 * TAU * 0.8) / M, A, secs + 0.16, j % 2 === 0); else arcAt(c, b, r1 * 0.95, (r1 * 3.4) / M, j % 2 ? H : C, secs + 0.06, 0.6); }
        ringAt(c, A, r1 * 2.15, secs + 0.18); ringAt(c, H, r1 * 1.2, secs); if (end) { leaves(c, R, 24, H, 1); F.fx('burst', c, { color: C, size: 3.4, secs: 0.6 }); flash(C, 0.28); } F.snd('whirl', { gain: 0.4, rate: 0.9 + i * 0.1 }); F.shake(end ? 0.032 : 0.014);
        F.run(secs, (t) => { if (!F.ok()) return; const r = r1 * Math.min(1, t / secs) + 0.3, list = inRing(c, r).filter((e) => !cut.has(e)); for (const e of list) cut.add(e); smite(list, n.k * p, C, { big: true, push: end ? 1.5 : 0.12, from: c, clip: F.flip(i) }); });
      });
    }
    return 0.18 + n.hits * gap;
  }

  // 만향설: 빙글빙글 돌며 부채를 부쳐 눈보라 같은 꽃보라를 일으켜요. 바람 줄기가 등대 불빛처럼 둘레를 훑고 적이 바깥으로 밀려나요. count는 한 번에 뻗는 줄기의 수
  function faBlizzard(f, n, p) {
    const C = ink(n), H = pale(), lead = 0.2, gap = 0.115, R = n.wide, N = n.count, secs = n.hits * gap, a0 = F.me.yaw; for (let t = 0; t < secs; t += 0.36) when(t, (me) => me.fig.play('spin', { wind: 0.24, hold: 0 })); F.snd('whirl', { gain: 0.9, rate: 0.75 }); F.snd('ult', { gain: 0.35, rate: 1.3 }); flash(H, 0.35, lead + secs); mark(here(), R * 0.6, secs + 0.4, C, 2);
    for (let i = 0; i < n.hits; i++) when(lead + i * gap, (me) => {
      const end = i === n.hits - 1, c = here(), a = a0 + i * 1.12; for (let j = 0; j < N; j++) { const b = a + (j * TAU) / N; wind(c, b, R, R * 0.8, j % 2 ? H : C, 0.4, true); if (!view.low) arcAt(off(b, R * 0.5), b + 1.3, 1.8, 2.2, j % 2 ? C : H, 0.28, 0.5 + (i % 3) * 0.4); }
      if (i % 3 === 0) leaves(c, R * (0.6 + 0.12 * (i % 4)), 24, i % 2 ? C : H, 1.1); if (i % 4 === 1) F.fx('vortex', c, { r: R * 0.9, secs: 0.6, color: C, turns: 2 }); if (i % 2 === 0) F.snd('swing', { gain: 0.4, rate: 0.9 + i * 0.03 }); F.shake(end ? 0.04 : 0.012);
      smite(inRing(me, R + 0.25), n.k * p, C, { big: end || i % 3 === 0, push: end ? 2.2 : 0.18, from: me, clip: F.flip(i) }); chill(inRing(me, R), 1);
      if (end) { spread(c, 8, R + 0.6, 3.6, C, H, a, 0.55); ringAt(c, H, R * 2.3, 0.5); F.fx('burst', c, { color: H, size: 4.4, secs: 0.7 }); F.snd('swingBig', { gain: 0.9, rate: 0.75 }); F.slow(0.4, 0.1); }
    });
    return lead + secs + 0.18;
  }

  // 집향풍: 부채를 당겨 부치면 둘레의 적이 한가운데로 빨려 와요. 마지막에 위로 말아 올리며 쳐요. twin이면 작은 회오리들이 둘레를 돌며 몰아와요
  function faPull(f, n, p) {
    const C = ink(n), H = pale(), gap = 0.2, lead = 0.16, R = n.wide, M = few(7); const o = face(f, n.r + 1.5); F.me.fig.play('spin', { wind: 0.18, hold: 0.06 }); F.snd('whirl', { gain: 0.9, rate: 0.75 }); const c = off(F.me.yaw, clamp(o ? F.gapOf(o, F.me) * 0.6 : 1.8, 1.4, 2.8));
    F.fx('vortex', c, { r: R * 0.9, secs: 0.75, color: C, turns: -2.4 }); mark(c, R * 0.62, 0.9, C, -2.4); for (let j = 0; j < M; j++) F.fx('flow', off((j * TAU) / M, R, 0.5, c), up(c, 0.9), { n: 7, color: j % 2 ? H : C, secs: 0.5 }); // 꽃잎이 가운데로 흘러 들어가요
    if (n.twin) for (let j = 0; j < few(4); j++) { const a = (j * TAU) / few(4); swirl(off(a, R * 0.95, 0, c), 0.8, 3, 0.62, j % 2 ? H : C, off(a + 1.2, 0.9, 0, c)); }
    for (let i = 0; i < n.hits; i++) when(lead + i * gap, (me) => {
      const end = i === n.hits - 1; ringAt(c, i % 2 ? H : C, R * (2 - i * 0.45), 0.34); smite(inRing(c, R + 0.3), n.k * p, C, { stun: i ? 0 : n.stun, big: end, clip: F.flip(i) }); if (!end) suck(c, R + 0.4, i ? 1.6 : 3, 0.5, 0.5);
      F.snd('whirl', { gain: 0.4, rate: 1 + i * 0.2 }); F.shake(end ? 0.024 : 0.01); if (!end) return;
      me.fig.play('gust', { wind: 0.02, hold: 0.18 }); swirl(c, 1.3, 4, 0.8, C); hoist(inRing(c, 1.8), 0.8, 0.5); pop(c, 3, C, H); leaves(c, 2.4, 18, H, 0.9); F.snd('swingBig', { gain: 0.7, rate: 0.9 });
    });
    return lead + n.hits * gap + 0.12;
  }

  // 승풍무: 바람에 올라타 적에서 적으로 미끄러지며 길에 선 적을 베어요. 내려선 자리마다 꽃바람이 일어요. twin이면 양옆으로 그림자가 같이 춤춰요
  function faRide(f, n, p) {
    const C = ink(n), H = pale(), gap = 0.27, glide = 0.16, used = new Set(); F.me.fig.play('draw', { wind: 0.08, hold: 0 }); F.snd('whirl', { gain: 0.6, rate: 1.5 }); ringAt(F.me, C, 3, 0.3); leaves(here(), 1.6, 12, H, 0.7);
    for (let i = 0; i < n.hits; i++) when(0.08 + i * gap, (me) => {
      const end = i === n.hits - 1, list = pack(n.r + 1.5, 14, f), o = !i && live(f) && list.includes(f) ? f : list.filter((e) => !used.has(e)).sort((a, b) => b.d - a.d)[0] || list[0]; if (!o) return; used.add(o);
      const yaw = (me.yaw = F.toward(me, o)), sx = Math.sin(yaw), cz = Math.cos(yaw), x0 = me.x, z0 = me.z, c = here(), run = clamp(F.gapOf(o, me) + 1.3, 1.6, n.r + 1.6); let left = run, tick = 0;
      me.fig.play(end ? 'spin' : i % 2 ? 'slashL' : 'slashR', { wind: 0.09, hold: 0.08 }); F.snd('swingBig', { gain: 0.6, rate: 1.2 + i * 0.08 }); wind(c, yaw, run + 1, n.wide * 1.1, C, 0.4, true); arcAt(c, yaw, run, n.wide * 0.9, H, glide + 0.1, 0.8);
      F.run(glide, (t, dt) => { // 미끄러지는 동안 꽃빛 그림자가 남아요
        if (!F.ok()) return; const m = F.me, d = Math.min(left, (run / glide) * dt); left -= d; F.slide(m, sx * d, cz * d); m.ix = m.iz = 0; m.yaw = yaw; if (t < tick) return; tick = t + 0.055;
        F.fx('shade', here(), yaw, { secs: 0.34, color: C }); if (n.twin && !view.low) for (const s of [-1.1, 1.1]) F.fx('shade', at(m.x + cz * s, m.y, m.z - sx * s), yaw, { secs: 0.26, color: H });
      }, () => {
        if (!F.ok()) return; const m = F.me, g = here(), long = Math.max(1, Math.hypot(m.x - x0, m.z - z0)), list2 = row(x0, z0, yaw, long + 0.6, n.wide); if (live(o) && !list2.includes(o) && F.gapOf(o, m) < 2.6) list2.unshift(o);
        smite(list2, n.k * p, C, { big: true, push: end ? 1 : 0.2, from: end ? g : null, a: yaw, clip: F.flip(i) }); F.fx('slash', at((x0 + m.x) / 2, m.y + 0.9, (z0 + m.z) / 2), { angle: F.angle(F.flip(i)), size: 3 + run * 0.2, color: H, secs: 0.28, width: 1.2 }); ringAt(g, C, n.wide * 1.5, 0.3); leaves(g, end ? 2.6 : 1.6, end ? 18 : 9, H, 0.7);
        if (end) { spread(g, 6, 2.8, 1.8, C, H, yaw, 0.4); F.snd('whirl', { gain: 0.5, rate: 1.1 }); } F.shake(end ? 0.024 : 0.012);
      });
    });
    return 0.12 + n.hits * gap;
  }

  // 순풍결: 등 뒤에서 순풍이 불어요. 몇 초 동안 세지고 빨라지며, 틈틈이 등 뒤에서 온 바람이 앞의 적을 저절로 쳐요. count는 바람 줄기의 수
  function faTail(f, n, p) {
    const C = ink(n), H = pale(), m0 = F.me, N = n.count || 1; m0.fig.play('cheer', { wind: 0.16, hold: 0.32 }); F.snd('ult', { gain: 0.5, rate: 1.3 }); F.snd('whirl', { gain: 0.8, rate: 1.1 }); F.beam(C, 0.7, 0.8); flash(C, 0.3, 0.2); F.shake(0.02);
    mark(here(), 2.2, 1.2, C, 1.4); swirl(here(), 1.1, 3.4, 0.9, C); leaves(here(), 2.2, 20, H, 1.1); ringAt(m0, H, 4.4, 0.5); F.fx('burst', here(), { color: H, size: 2.8, secs: 0.7 });
    F.buff({ secs: n.secs, atk: (n.atk || 0) * p, haste: n.haste || 0, darts: 0, cut: n.cut || 0, tox: 0, color: C });
    let hitAt = 0.6, puffAt = 0.3, i = 0; stopOf('tail');
    halt.tail = F.run(n.secs, (t) => {
      if (!F.ok()) return; const me = F.me, yaw = me.yaw, sx = Math.sin(yaw), cz = Math.cos(yaw);
      if (t >= puffAt) { puffAt = t + (view.low ? 0.6 : 0.36); const s = i % 2 ? 0.7 : -0.7; F.fx('flow', at(me.x - sx * 1.8 + cz * s, me.y + 0.6 + (i % 3) * 0.35, me.z - cz * 1.8 - sx * s), at(me.x + sx * 1.2, me.y + 1, me.z + cz * 1.2), { n: 5, color: i % 2 ? H : C, secs: 0.45 }); i++; } // 등을 스쳐 앞으로 흐르는 꽃잎
      if (t < hitAt || !n.k) return; hitAt = t + 0.8; const list = inFan(me, n.long, n.half, yaw); if (!list.length) return; const back = off(yaw + Math.PI, 1);
      for (let j = 0; j < N; j++) { const a = yaw + (j - (N - 1) / 2) * 0.5; wind(back, a, n.long + 1, n.long * 0.8, j % 2 ? H : C, 0.42, true); arcAt(back, a, n.long + 0.6, 1.9, H, 0.34, 0.9); } F.snd('whirl', { gain: 0.2, rate: 1.4 }); smite(list, n.k * p, C, { soft: true, push: 0.25, a: yaw });
    });
    return 0.34;
  }

  // 화우향: 꽃비가 내려 체력이 차요. 맞은 적의 기운은 꽃잎이 되어 돌아와요. twin이면 꽃비가 더 촘촘해요
  function faMend(f, n, p) {
    const C = ink(n), H = pale(), m0 = F.me, R = n.wide, N = few(n.twin ? 14 : 9); m0.fig.play('cheer', { wind: 0.18, hold: 0.45 }); F.snd('skill', { gain: 0.5, rate: 1.2 }); F.snd('whirl', { gain: 0.5, rate: 0.85 }); F.beam(H, 0.8, 0.9); mark(here(), R * 0.85, 1.2, C, 0.8); ringAt(m0, C, R * 2, 0.6); leaves(here(), R * 0.8, 24, H, 1.2);
    for (let j = 0; j < N; j++) when(0.06 + j * 0.045, () => { const a = j * 2.4, g = off(a, R * (0.25 + 0.7 * ((j * 0.37) % 1)), 0.1); F.fx('arrow', at(g.x + 0.5, g.y + 5, g.z - 0.4), g, { secs: 0.3, color: j % 2 ? C : H, size: 0.8, stick: 0.25 }); if (j % 3 === 0) when(0.3, () => ringAt(g, H, 1.5, 0.35)); }); // 하늘에서 내리는 꽃잎
    for (let i = 0; i < n.hits; i++) when(0.24 + i * 0.24, (me) => {
      const list = inRing(me, R + 0.25), end = i === n.hits - 1; list.slice(0, few(8)).forEach((e, q) => F.fx('flow', mid(e), me.fig.chest, { n: 7, color: q % 2 ? H : C, secs: 0.42 })); smite(list, n.k * p, C, { big: end, push: end ? 0.6 : 0, from: me, clip: F.flip(i) }); chill(list, 1.2);
      ringAt(me, i % 2 ? H : C, R * 1.8, 0.4); F.snd('whirl', { gain: 0.35, rate: 1.1 + i * 0.15 }); F.shake(0.012);
    });
    when(0.66, (me) => { F.mend(n.heal, C); puff(me.fig.chest, 14, H, 0.9); mark(here(), 1.8, 0.8, H, -1.4); });
    return 0.64;
  }

  // 부운선: 발밑에서 올려 부친 바람에 적들이 구름처럼 떠올라 꼼짝 못 해요. 떠 있는 동안 치고, 마지막에 바닥으로 내리쳐요. count는 받쳐 올리는 회오리의 수
  function faLift(f, n, p) {
    const C = ink(n), H = pale(), R = n.wide, lead = 0.2, gap = 0.2, M = few(n.count), air = lead + n.hits * gap; face(f, n.r + 1.5); F.me.fig.play('gust', { wind: lead, hold: 0.1 }); F.snd('swingBig', { gain: 0.7, rate: 0.75 }); const c = off(F.me.yaw, 1.4); mark(c, R * 0.9, air + 0.3, C, 1);
    when(lead, () => {
      const list = inRing(c, R + 0.3); suck(c, R + 0.3, 0.9, 1.4); hoist(list, n.tall, air - 0.08); F.snd('whirl', { gain: 0.9, rate: 1 }); ringAt(c, H, R * 2, 0.5); F.fx('cloud', c, { r: R * 0.7, secs: 1.1, color: H }); F.fx('dust', c, { n: 10, size: 1.2 });
      for (let j = 0; j < M; j++) { const a = 0.6 + (j * TAU) / M; swirl(off(a, R * 0.55, 0, c), 0.9, 2.6, air - lead + 0.15, j % 2 ? H : C, off(a + 1.4, R * 0.5, 0, c), j < 2); }
    });
    for (let i = 0; i < n.hits; i++) when(lead + 0.06 + i * gap, (me) => {
      const end = i === n.hits - 1, list = inRing(c, R + 0.4), a = i * 1.9; smite(list, n.k * p, C, { stun: i ? 0 : n.stun, big: end, push: end ? 0.5 : 0, from: c, clip: F.flip(i) }); if (i % 2 === 0) F.shake(0.012);
      if (!end) { me.fig.play(i % 2 ? 'slashL' : 'slashR', { wind: 0.05, hold: 0.06 }); for (const s of [0, 2.1, 4.2]) arcAt(off(a + s + Math.PI, R * 0.6, 0, c), a + s, R * 1.1, 2, s ? H : C, 0.24, 1.5 + n.tall * 0.4); F.snd('swing', { gain: 0.45, rate: 1.1 + i * 0.1 }); return; } // 떠 있는 적 사이로 칼바람이 지나가요
      me.fig.play('overhead', { wind: 0.04, hold: 0.2 }); for (const e of list.slice(0, few(5))) { const g = spot(e.x, e.z); F.fx('lance', up(g, n.tall + 3), up(g, 0.3), { color: H, size: 1.2, secs: 0.1 }); F.fx('splash', g, { color: C, size: 1.8, secs: 0.45 }); }
      ringAt(c, C, R * 2.2, 0.45); F.fx('dust', c, { n: 14, size: 1.5 }); leaves(c, R * 0.8, 18, H, 0.9); F.snd('boom', { gain: 0.6, rate: 1.15 }); F.shake(0.036);
    });
    return air + 0.16;
  }

  // 응화파: 꽃봉오리가 적을 감싸 모으고, 한순간에 활짝 피며 터져요. count는 꽃잎의 수. twin이면 터진 둘레에 작은 꽃이 줄지어 피어요
  function faBloom(f, n, p) {
    const C = ink(n), H = pale(), R = n.wide, gap = 0.16, lead = 0.16, T = lead + (n.hits - 1) * gap + 0.12; face(f, n.r + 1.5); F.me.fig.play('gust', { wind: 0.14, hold: T - 0.3 }); F.snd('whirl', { gain: 0.8, rate: 0.7 }); const c = thick(f, n.r, 3), bud = { x: c.x, y: c.y, z: c.z };
    mark(c, R * 0.75, T, C, -3); F.fx('orbit', bud, { kind: 'sword', n: n.count, r: R * 0.42, y: 0.5, secs: T + 0.05, color: C, size: 0.9, spin: -5 }); ringAt(c, H, R * 2, 0.5); // 꽃잎이 될 빛날이 봉오리를 지어 돌아요
    for (let i = 0; i < n.hits - 1; i++) when(lead + i * gap, () => {
      smite(inRing(c, R + 0.3), n.k * p, C, { soft: i % 2 === 1, clip: F.flip(i) }); suck(c, R + 0.5, 1.7, 0.45, 0.4); ringAt(c, i % 2 ? H : C, R * (1.7 - i * 0.3), 0.3); for (let j = 0; j < few(4); j++) F.fx('flow', off(i + (j * TAU) / few(4), R * 0.9, 0.4, c), up(c, 1), { n: 6, color: j % 2 ? H : C, secs: 0.32 }); F.snd('swing', { gain: 0.4, rate: 0.9 + i * 0.15 });
    });
    when(T - 0.1, (me) => { me.fig.play('spin', { wind: 0.1, hold: 0.24 }); F.fx('impact', up(c, 1), { color: H, size: 3.4, secs: 0.16 }); });
    when(T, () => {
      F.slow(0.35, 0.12); flash(C, 0.45, 0.16); mark(c, R, 1.1, H, 0.5); spread(c, n.count + 2, R, R * 0.62, C, H, 0.3, 0.55); pop(c, 5, C, H); F.fx('burst', c, { color: H, size: 5, secs: 0.75 }); leaves(c, R, 24, C, 1.3); ringAt(c, C, R * 2.3, 0.5); puff(up(c, 0.8), 24, H, 1.7); F.snd('boom', { gain: 0.8, rate: 1 }); F.snd('swingBig', { gain: 0.8, rate: 0.8 }); F.shake(0.045);
      const list = inRing(c, R + 0.5); hoist(list, 0.9, 0.42); smite(list, n.k * p, C, { big: true, push: 1.7, from: c });
      if (n.twin) for (let j = 0; j < few(6); j++) when(0.12 + j * 0.03, () => { const g = off((j * TAU) / few(6), R * 0.8, 0, c); mark(g, 1.4, 0.7, j % 2 ? H : C); F.fx('splash', g, { color: C, size: 1.8, secs: 0.45 }); });
    });
    return T + 0.26;
  }

  // 태풍안: 태풍의 눈에 떠올라요. 둘레를 두른 거대한 태풍이 적을 휘감아 돌리다가 바깥으로 날려요. tall은 태풍의 높이
  function faTyphoon(f, n, p) {
    const C = ink(n), H = pale(), R = n.wide, lead = 0.22, gap = 0.14, secs = n.hits * gap, eye = here(), m0 = F.me; m0.fig.play('spin', { wind: 0.2, hold: 0 }); when(0.4, (me) => me.fig.play('cheer', { wind: 0.14, hold: secs - 0.35 })); F.snd('whirl', { gain: 1, rate: 0.6 }); F.snd('roar', { gain: 0.35, rate: 0.7 }); flash(C, 0.4, lead + secs * 0.8); float(1.1, lead + secs + 0.1);
    swirl(eye, R * 0.72, n.tall, lead + secs + 0.25, C); swirl(eye, R * 0.4, n.tall * 0.7, lead + secs + 0.15, H, null, false); mark(eye, R, lead + secs, C, 2.6); F.fx('dust', eye, { n: 14, size: 1.6 });
    for (let i = 0; i < n.hits; i++) when(lead + i * gap, () => {
      const end = i === n.hits - 1, a = i * 1.3; if (!end) suck(eye, R + 1, 0.5, R * 0.55, 0.75); smite(inRing(eye, R + 0.35), n.k * p, C, { soft: i % 3 === 1, big: end || i % 3 === 0, push: end ? 2.6 : 0, from: eye, clip: 'slashR' });
      for (const s of [0, Math.PI]) arcAt(off(a + s, R * 0.8, 0, eye), a + s + 1.6, 2.4, 2.8, s ? H : C, 0.3, 0.6 + (i % 4) * 0.5); if (i % 3 === 0) { F.fx('vortex', eye, { r: R * 1.05, secs: 0.6, color: i % 2 ? H : C, turns: 2.4 }); F.snd('whirl', { gain: 0.5, rate: 0.75 + i * 0.03 }); } if (i % 4 === 1) leaves(eye, R, 24, H, 1.1); F.shake(end ? 0.05 : 0.014);
      if (end) { spread(eye, 8, R + 2, 4, C, H, a, 0.55); ringAt(eye, H, R * 2.8, 0.55); F.fx('burst', eye, { color: H, size: 5, secs: 0.8 }); F.snd('boom', { gain: 0.9, rate: 0.9 }); F.slow(0.35, 0.12); }
    });
    return lead + secs + 0.16;
  }

  // 삼주풍: 하늘까지 닿는 회오리가 둘레에 서서 크게 돌다가, 한가운데로 모여 하나로 합쳐져요. count는 회오리의 수, side는 하나의 반지름
  function faTriad(f, n, p) {
    const C = ink(n), H = pale(), R = n.wide, N = n.count, lead = 0.26, gap = 0.135, secs = n.hits * gap, eye = here(), a0 = F.me.yaw, legs = 3, leg = secs / legs; F.me.fig.play('cheer', { wind: 0.2, hold: 0.5 }); F.snd('ult', { gain: 0.5, rate: 0.9 }); F.snd('whirl', { gain: 1, rate: 0.65 }); flash(C, 0.4, lead + secs * 0.7); ringAt(eye, C, R * 2.2, 0.6); F.fx('burst', eye, { color: C, size: 3.6, secs: 0.7 });
    const post = (j, m) => (m >= legs ? eye : off(a0 + (j * TAU) / N + m * 1.5, R * (0.85 - 0.12 * m), 0, eye)), Tint = [C, H, '#ffffff', C, H]; // 서는 자리. 마지막에는 한가운데예요
    for (let m = 0; m < legs; m++) when(lead * 0.4 + m * leg, (me) => { for (let j = 0; j < N; j++) swirl(post(j, m), n.side * 0.62, n.tall * (0.86 + (j % 2) * 0.14), leg + (m ? 0.14 : 0.24), Tint[j % 5], post(j, m + 1), !view.low && j < 3); if (m) me.fig.play(m % 2 ? 'gust' : 'spin', { wind: 0.16, hold: 0.2 }); F.snd('whirl', { gain: 0.6, rate: 0.75 + m * 0.12 }); });
    for (let i = 0; i < n.hits; i++) when(lead + i * gap, () => {
      const end = i === n.hits - 1, late = i > n.hits * 0.6; if (!end) suck(eye, R + 1, late ? 0.9 : 0.3, 0.8, late ? 0.3 : 0.7); smite(inRing(eye, R + 0.35), n.k * p, C, { soft: i % 3 === 1, big: end || i % 4 === 0, push: end ? 2 : 0, from: eye, clip: F.flip(i) });
      const q = post(i % N, Math.min(legs, (i * legs) / n.hits)); ringAt(q, i % 2 ? H : C, n.side * 2.2, 0.35); F.fx('dust', q, { n: 5, size: 1.1 }); if (i % 3 === 0) { arcAt(q, i * 2.1, 2.6, 2.6, H, 0.3, 1.1); F.shake(0.014); } if (i % 5 === 2) leaves(eye, R, 24, H, 1.1);
      if (end) { swirl(eye, R * 0.46, n.tall * 1.3, 0.9, H); pop(eye, 5.4, C, H); F.fx('burst', eye, { color: H, size: 5.4, secs: 0.8 }); spread(eye, 6, R + 1, 4.4, C, H, a0, 0.5); hoist(inRing(eye, R * 0.8), 1.6, 0.6); F.snd('boom', { gain: 0.9, rate: 0.85 }); F.shake(0.055); F.slow(0.35, 0.14); }
    });
    return lead + secs + 0.2;
  }

  // 화해난향: 춤을 추면 둘레가 온통 꽃바다가 돼요. 꽃이 여기저기서 터지고 꽃보라가 겹겹이 돌아요. count는 한 번에 터지는 꽃의 수
  function faSea(f, n, p) {
    const C = ink(n), H = pale(), R = n.wide, lead = 0.26, gap = 0.115, secs = n.hits * gap, eye = here(), dance = ['spin', 'gust', 'slashL', 'slashR'], M = few(n.count); for (let t = 0, i = 0; t < lead + secs - 0.2; t += 0.34, i++) when(t, (me) => me.fig.play(dance[i % 4], { wind: 0.22, hold: 0.04 })); F.snd('ult', { gain: 0.55, rate: 1.15 }); F.snd('whirl', { gain: 0.7, rate: 0.9 }); flash(C, 0.42, lead + secs); F.slow(0.5, 0.14);
    mark(eye, R, lead + secs + 0.5, C, 0.5); mark(eye, R * 0.55, lead + secs + 0.5, H, -0.9); F.fx('burst', eye, { color: H, size: 4, secs: 0.8 }); ringAt(eye, C, R * 2.2, 0.7);
    for (let i = 0; i < n.hits; i++) when(lead + i * gap, () => {
      const end = i === n.hits - 1, list = inRing(eye, R + 0.35); smite(list, n.k * p, C, { soft: i % 3 > 0, big: end || i % 3 === 0, push: end ? 1.8 : 0, from: eye, clip: F.flip(i) }); if (i % 4 === 0) chill(list, 1.5);
      if (i % 2 === 0) leaves(eye, R * (0.55 + 0.15 * (i % 4)), 24, i % 4 ? C : H, 1.2);
      for (let j = 0; j < M; j++) { const e = j % 2 === 0 && list.length ? list[(i + j) % list.length] : null, g = e ? spot(e.x, e.z) : off(i * 2.4 + j * 2.1, R * (0.3 + 0.65 * ((i * 0.41 + j * 0.23) % 1)), 0, eye); pop(g, 2 + (i % 3) * 0.4, j % 2 ? H : C, j % 2 ? C : H); if (!view.low && i % 3 === j) mark(g, 1.5, 0.8, H, 1.2); }
      if (i % 3 === 1) { const a = i * 1.7; wind(eye, a, R, R * 0.9, H, 0.45, true); wind(eye, a + Math.PI, R, R * 0.9, C, 0.45, true); } if (i % 3 === 0) F.snd('cue', { gain: 0.26, rate: 1 + i * 0.05 }); if (i % 2) F.snd('swing', { gain: 0.35, rate: 1 + (i % 5) * 0.08 }); F.shake(end ? 0.05 : 0.011);
      if (end) { spread(eye, 8, R + 1, 4, C, H, 0, 0.6); F.fx('burst', eye, { color: C, size: 5.6, secs: 0.9 }); ringAt(eye, H, R * 2.6, 0.6); F.snd('boom', { gain: 0.8, rate: 1 }); F.snd('swingBig', { gain: 0.8, rate: 0.75 }); }
    });
    return lead + secs + 0.2;
  }

  // 천풍주: 하늘에서 바람 기둥이 내리꽂혀요. 떨어진 자리에서 바람이 꽃 모양으로 갈라져 퍼지고, 마지막 기둥이 가장 굵어요. side는 함께 떨어지는 작은 기둥의 수
  function faPillar(f, n, p) {
    const C = ink(n), H = pale(), lead = 0.24, gap = 0.3, fall = 0.2, N = n.hits; face(f, n.r + 1.5); F.me.fig.play('cheer', { wind: 0.2, hold: 0.16 }); F.beam(C, 0.8, 1); F.snd('ult', { gain: 0.5, rate: 0.85 }); F.snd('whirl', { gain: 0.8, rate: 0.6 }); flash(C, 0.36, lead + N * gap);
    for (let i = 0; i < N; i++) when(lead + i * gap, (me) => {
      const end = i === N - 1, list = pack(n.r + 1, 10, f), o = list.length ? list[end ? 0 : i % list.length] : null, g = o ? spot(o.x, o.z) : off(me.yaw + rnd(-0.6, 0.6), 3), R = n.wide * (end ? 1.15 : 1), fat = end ? 1.7 : 1.1, M = few(n.side || 0); if (o) me.yaw = F.toward(me, o); if (i % 2 === 0 || end) me.fig.play(end ? 'overhead' : 'gust', { wind: fall, hold: end ? 0.3 : 0.06 });
      mark(g, R * 0.8, fall + 0.5, C, 2); ringAt(g, H, R * 1.4, fall); for (const s of [-0.5, 0, 0.5]) F.fx('lance', at(g.x + s * fat * 2, g.y + n.tall, g.z - 0.6), at(g.x + s * fat, g.y + 0.5, g.z), { color: s ? H : C, size: s ? 1.6 : 2.6 * fat, secs: fall }); // 기둥이 될 빛줄기 셋이 먼저 꽂혀요
      for (let j = 0; j < M; j++) { const q = off(i + (j * TAU) / M, R * 0.85, 0, g); F.fx('lance', up(q, n.tall * 0.8), up(q, 0.4), { color: H, size: 1.5, secs: fall }); when(fall, () => swirl(q, 0.7, 4, 0.45, H, null, false)); }
      F.snd('swing', { gain: 0.5, rate: 0.6 });
      when(fall, () => {
        swirl(g, 0.9 * fat, n.tall, end ? 0.9 : 0.5, i % 2 ? H : C); pop(g, end ? 5.4 : 3.4, C, H); spread(g, end ? 8 : 5, R, R * (end ? 0.7 : 0.8), C, H, i * 0.6, 0.45); ringAt(g, C, R * 2.2, 0.45); F.fx('dust', g, { n: end ? 16 : 9, size: 1.5 }); if (end || i % 2 === 0) F.fx('burst', g, { color: H, size: end ? 5.4 : 3, secs: 0.6 });
        F.snd('boom', { gain: end ? 1 : 0.6, rate: end ? 0.8 : 1.05 + i * 0.05 }); F.shake(end ? 0.06 : 0.03); if (end) { leaves(g, R, 24, H, 1.2); flash(H, 0.5, 0.16); F.slow(0.3, 0.16); F.snd('quake', { gain: 0.6 }); }
        const near = inRing(g, R + 0.2); if (end) hoist(near, 1.5, 0.5); else suck(g, R + 0.8, 0.5, 0.8); smite(near, n.k * p, C, { big: true, push: end ? 1.8 : 0, from: g, clip: F.flip(i) });
      });
    });
    return lead + (N - 1) * gap + fall + 0.28;
  }

  // 향룡무: 부채를 크게 부치면 꽃잎으로 빚은 용이 앞을 휩쓸고 지나가요. 용이 지난 길에 꽃바람이 일어요. tall은 용의 크기. twin이면 두 마리가 엇갈려 날아요
  function faDragon(f, n, p) {
    const C = ink(n), H = pale(), lead = 0.34, secs = 0.9, S = n.tall || 1, N = n.twin ? 2 : 1; face(f, n.r + 1.5); F.me.fig.play('gust', { wind: lead, hold: 0.45 }); F.snd('roar', { gain: 0.9, rate: 1.05 }); F.snd('whirl', { gain: 0.8, rate: 0.7 }); F.slow(0.5, 0.14); flash(C, 0.4, lead + 0.4); mark(here(), 2.8, lead + 0.7, C, 3); leaves(here(), 2.6, 24, H, 0.9);
    for (let j = 0; j < few(6); j++) F.fx('flow', off((j * TAU) / few(6), 3, 0.4), F.me.fig.chest, { n: 6, color: j % 2 ? H : C, secs: lead });
    when(lead, (me) => {
      const yaw = me.yaw, sx = Math.sin(yaw), cz = Math.cos(yaw), c = off(yaw, -0.4), count = new Map(), on = (u, s) => spot(c.x + sx * u + cz * s, c.z + cz * u - sx * s); let tick = 0, gust = 0.6, side = 1, m = 0;
      for (let j = 0; j < N; j++) { const s = N > 1 ? (j ? 1 : -1) : 0, g = on(0, s * 2.2); F.fx('dragon', g, yaw - s * 0.18, { kind: 'dragon', long: n.long, secs, size: S * (N > 1 ? 0.9 : 1), color: j ? H : C }); } wind(c, yaw, 7, n.wide * 1.7, C, 0.5, true); arcAt(c, yaw, n.long, n.wide, H, secs * 0.7, 0.7); F.snd('swingBig', { gain: 0.9, rate: 0.7 }); F.shake(0.04);
      F.run(secs + 0.3, (t) => {
        if (!F.ok()) return; const head = (n.long * t) / secs;
        if (head > gust && head < n.long) { gust = head + 1.7; side = -side; const g = on(head, side * n.wide * 0.3), b = yaw + side * 0.9; wind(g, b, 3, 2.6, side > 0 ? H : C, 0.4, true); F.fx('splash', on(head, 0), { color: C, size: 2.4, secs: 0.5 }); if (++m % 3 === 0) leaves(on(head, 0), 2.6, 18, H, 0.9); F.shake(0.014); }
        if (t < tick) return; tick = t + 0.075; const list = row(c.x, c.z, yaw, Math.min(head + 0.5, n.long + 0.8), n.wide, null, Math.max(-0.5, head - 7.5 * S)).filter((e) => (count.get(e) || 0) < n.hits); for (const e of list) count.set(e, (count.get(e) || 0) + 1); // 한 적이 hits번까지만 맞아요
        smite(list, n.k * p, C, { big: true, push: 0.14, a: yaw, clip: F.flip(Math.round(t * 20)) });
      }, () => { // 끝까지 간 용이 꽃으로 흩어지며, 덜 맞은 몫을 채워요
        if (!F.ok()) return; const g = on(n.long * 0.85, 0); leaves(g, 3.4, 24, H, 1.2); ringAt(g, C, 6, 0.5); F.fx('burst', g, { color: H, size: 4, secs: 0.7 }); F.snd('boom', { gain: 0.5, rate: 1.2 });
        const rest = row(c.x, c.z, yaw, n.long + 0.6, n.wide + 0.4).filter((e) => { const q = count.get(e) || 0; return q > 0 && q < n.hits; }); for (const e of rest) F.strike(e, F.roll(n.k * p * (n.hits - count.get(e))), { main: e === rest[0], big: true, quiet: e !== rest[0], clip: 'slashR', color: C });
      });
    });
    return lead + secs * 0.8;
  }

  // 화개풍비: 떠올라 온 둘레의 적을 바람 덩이 하나로 끌어모아 띄웠다가, 부채 한 번에 꽃처럼 터뜨려 날려 보내요. count는 터질 때의 갈래 수
  function faFinale(f, n, p) {
    const C = ink(n), H = pale(), R = n.wide, lead = 0.28, gap = 0.17, pulls = Math.max(1, n.hits - 2), T = lead + pulls * gap + 0.2, eye = here(), ball = up(eye, 2.2), M = few(8); F.me.fig.play('spin', { wind: 0.24, hold: 0.02 }); when(0.3, (me) => me.fig.play('cheer', { wind: 0.12, hold: T - 0.62 })); F.snd('ult', { gain: 0.7, rate: 0.75 }); F.snd('whirl', { gain: 1, rate: 0.55 }); F.beam(C, T, 1.2); flash(C, 0.45, T); float(1.7, T + 0.3);
    mark(eye, R * 0.95, T, C, -3.4); F.fx('vortex', eye, { r: R, secs: T, color: C, turns: -3.4 }); swirl(eye, 2, 7, T, C); F.fx('orbit', ball, { kind: 'knife', n: 8, r: 2, y: 0, secs: T, color: H, size: 0.9, spin: -9 });
    for (let j = 0; j < M; j++) F.fx('flow', off((j * TAU) / M, R, 0.4, eye), ball, { n: 9, color: j % 2 ? H : C, secs: T * 0.8 });
    for (let i = 0; i < pulls; i++) when(lead + i * gap, () => { const list = inRing(eye, R + 0.4); smite(list, n.k * p, C, { soft: i % 2 === 1, big: i % 2 === 0, clip: F.flip(i) }); suck(eye, R + 1, 2.4, 1.2, 0.6); if (i === 1) hoist(list, 1.5, T - lead - gap + 0.1); ringAt(eye, i % 2 ? H : C, R * (2.2 - i * 0.4), 0.34); for (const s of [0, 2.1, 4.2]) arcAt(off(i + s, R * 0.8, 0, eye), i + s + Math.PI + 0.5, R * 0.6, 2.6, s ? H : C, 0.28, 0.8); F.snd('swing', { gain: 0.5, rate: 0.7 + i * 0.15 }); F.shake(0.016 + i * 0.004); });
    when(T - 0.14, (me) => { me.fig.play('gust', { wind: 0.14, hold: 0.36 }); F.fx('impact', ball, { color: H, size: 5, secs: 0.2 }); F.slow(0.3, 0.12); });
    when(T, () => {
      mark(eye, R * 1.1, 1.3, H, 0.5); spread(eye, n.count + 2, R + 2, R * 0.7, C, H, 0, 0.65); pop(eye, 7, C, H); F.fx('burst', eye, { color: H, size: 7, secs: 0.9 }); leaves(eye, R, 24, H, 1.4); ringAt(eye, C, R * 2.6, 0.6); puff(up(eye, 1), 30, H, 2); flash(H, 0.65, 0.2); F.snd('boom', { gain: 1, rate: 0.75 }); F.snd('quake', { gain: 0.7 }); F.snd('swingBig', { gain: 1, rate: 0.65 }); F.shake(0.08);
      smite(inRing(eye, R + 0.5), n.k * p, C, { big: true, push: 1.2, from: eye });
    });
    when(T + 0.2, () => { const m = few(n.count); for (let j = 0; j < m; j++) arcAt(eye, ((j + 0.5) * TAU) / m, R, 3.8, j % 2 ? H : C, 0.4, 0.7); leaves(eye, R * 0.7, 24, C, 1.2); ringAt(eye, H, R * 3, 0.6); F.snd('whirl', { gain: 0.7, rate: 0.9 }); F.shake(0.04); smite(inRing(eye, R + 1.4), n.k * p, C, { big: true, push: 2.6, from: eye, clip: 'slashR' }); });
    return T + 0.42;
  }

  // ───────── 최고 레벨의 마무리로만 쓰는 것 넷 ─────────
  // 꽃바람이 여러 갈래로 뻗어요
  function faStar(f, n, p) {
    const C = ink(n), H = pale(), N = n.count || 6; F.me.fig.play('spin', { wind: 0.1, hold: 0.12 });
    when(0.08, (me) => {
      const c = here(), cut = new Set(), list = []; for (let j = 0; j < N; j++) { const a = me.yaw + (j * TAU) / N; if (!view.low || j % 2 === 0) wind(c, a, n.long, n.wide * 1.3, j % 2 ? H : C, 0.46, true); arcAt(c, a, n.long * 0.95, n.wide, j % 2 ? C : H, 0.34, 0.8); for (const e of row(c.x, c.z, a, n.long, n.wide, cut)) { cut.add(e); list.push(e); } }
      list.sort((a, b) => a.d - b.d); smite(list, n.k * p, C, { big: true, push: 0.9, from: c }); ringAt(c, H, n.long * 1.6, 0.4); F.snd('swingBig', { gain: 0.6, rate: 1 }); F.snd('whirl', { gain: 0.4, rate: 1.3 }); F.shake(0.026); flash(C, 0.24);
    });
    return 0.28;
  }
  // 꽃고리가 퍼지며 적을 밀어내요
  function faHalo(f, n, p) {
    const C = ink(n), H = pale(), R = n.wide, secs = 0.4, M = few(10); F.me.fig.play('gust', { wind: 0.12, hold: 0.14 });
    when(0.12, () => {
      const c = here(), seen = new Set(); mark(c, R * 0.9, 0.9, C, 1.6); for (let j = 0; j < M; j++) { const a = (j * TAU) / M; arcAt(c, a, R * 0.92, R * 0.42, j % 2 ? H : C, secs, 0.6); if (j % 2) when(0.2, () => F.fx('splash', off(a, R * 0.62, 0, c), { color: H, size: 1.9, secs: 0.45 })); } leaves(c, R, 24, H, 1); ringAt(c, C, R * 2.2, secs + 0.15); F.snd('swingBig', { gain: 0.7, rate: 0.85 }); F.shake(0.03); flash(C, 0.3);
      F.run(secs, (t) => { if (!F.ok()) return; const list = inRing(c, R * Math.min(1, t / secs) + 0.4).filter((e) => !seen.has(e)); for (const e of list) seen.add(e); smite(list, n.k * p, C, { big: true, push: 1.5, from: c }); });
    });
    return 0.44;
  }
  // 꽃잎 화살이 하늘에서 쏟아져요. side는 한 자리에서 맞는 거리
  function faFall(f, n, p) {
    const C = ink(n), H = pale(), gap = 0.1, fly = 0.24, M = few(4); F.snd('draw', { gain: 0.5, rate: 1.3 }); ringAt(F.me, C, n.wide * 1.8, 0.5);
    for (let i = 0; i < n.hits; i++) when(0.05 + i * gap, () => {
      const list = pack(n.wide, 12, f), o = list.length ? list[i % list.length] : null, g = o ? spot(o.x, o.z) : off(i * 2.4, n.wide * 0.5), end = i === n.hits - 1; F.snd('throw', { gain: 0.45, rate: 1.1 + i * 0.08 });
      for (let j = 0; j < M; j++) { const q = off(i + (j * TAU) / M, j ? n.side * 0.6 : 0, 0.15, g); F.fx('arrow', at(q.x + 1, q.y + 6.5, q.z - 1), q, { secs: fly, color: j % 2 ? H : C, size: 1.5, stick: 0.4 }); }
      when(fly, () => { ringAt(g, C, n.side * 2, 0.34); F.fx('splash', g, { color: H, size: n.side, secs: 0.42 }); F.shake(0.014); if (end) { leaves(g, n.side * 1.4, 18, H, 0.9); F.snd('boom', { gain: 0.45, rate: 1.3 }); } smite(inRing(g, n.side), n.k * p, C, { big: true, push: end ? 0.8 : 0.1, from: g, clip: F.flip(i) }); });
    });
    return 0.1 + n.hits * gap;
  }
  // 집채만 한 부채가 일으킨 바람이 앞을 통째로 휩쓸어요
  function faTitan(f, n, p) {
    const C = ink(n), H = pale(), lead = 0.18; face(f, n.r + 1); F.me.fig.play('gust', { wind: lead, hold: 0.36 }); F.snd('whirl', { gain: 0.9, rate: 0.55 }); mark(here(), 3, 0.7, C, 3);
    when(lead, (me) => {
      const yaw = me.yaw, c = off(yaw, -1.2), secs = 0.42; for (const [l, w, A] of [[1, 1, C], [0.85, 0.7, H], [0.7, 0.4, C]]) wind(c, yaw, n.long * l, n.wide * 1.2 * w, A, 0.62, true); for (let i = 0; i < 3; i++) when(i * 0.07, () => arcAt(c, yaw, n.long, n.wide * (0.75 - i * 0.12), i % 2 ? H : C, secs, 0.9 + i * 0.3));
      for (const s of [-1, 1]) swirl(off(yaw + s * 0.7, 1.6), 1, 4.4, 0.75, s > 0 ? H : C, off(yaw + s * 0.24, n.long * 0.85), !view.low); leaves(off(yaw, n.long * 0.4), 3.6, 24, H, 1.1); F.snd('swingBig', { gain: 1, rate: 0.6 }); F.snd('boom', { gain: 0.7, rate: 0.9 }); F.shake(0.055); F.slow(0.4, 0.12); flash(C, 0.5, 0.2);
      sweep(c, yaw, n.long, n.wide, secs, n.k * p, C, { big: true, push: 2.2 }); const g = off(yaw, n.long * 0.8); when(secs, () => { ringAt(g, H, 7, 0.45); F.fx('burst', g, { color: C, size: 3.6, secs: 0.6 }); });
    });
    return 0.52;
  }

  return { faGale, faMoons, faReturn, faBlades, faDarts, faSway, faTwister, faPetal, faWalkers, faGarden, faRipple, faBlizzard, faPull, faRide, faTail, faMend, faLift, faBloom, faTyphoon, faTriad, faSea, faPillar, faDragon, faFinale, faStar, faHalo, faFall, faTitan };
};

// ───────── 최고 레벨에서 커지는 것. 세기 k와 횟수 hits, 초 secs는 그대로 두고 갈래와 폭과 길이를 키워요 ─────────
const grow = {
  faGale: (n) => ({ ...n, long: n.long + 1.5, half: Math.min(1.5, n.half * 1.35), twin: true }),
  faMoons: (n) => ({ ...n, long: n.long + 1.5, wide: n.wide * 1.15, count: (n.count || 1) + 2 }),
  faReturn: (n) => ({ ...n, long: n.long + 1.5, wide: n.wide * 1.3, count: (n.count || 1) + 2 }),
  faBlades: (n) => ({ ...n, long: n.long + 1.3, half: Math.min(1.5, n.half * 1.3), twin: true }),
  faDarts: (n) => ({ ...n, long: n.long + 2, half: Math.min(1.2, n.half * 1.45), count: n.count + 4 }),
  faSway: (n) => ({ ...n, long: n.long + 1.6, half: Math.min(1.6, n.half * 1.2), twin: true }),
  faTwister: (n) => ({ ...n, wide: n.wide * 1.25, count: (n.count || 1) + 2 }),
  faPetal: (n) => ({ ...n, wide: n.wide * 1.3, count: n.count + 3, twin: true }),
  faWalkers: (n) => ({ ...n, side: n.side * 1.25, count: n.count + 2, wide: n.wide + 1 }),
  faGarden: (n) => ({ ...n, wide: n.wide * 1.3, count: n.count + 2 }),
  faRipple: (n) => ({ ...n, wide: n.wide * 1.3, count: n.count + 3 }),
  faBlizzard: (n) => ({ ...n, wide: n.wide * 1.2, count: n.count + 1 }),
  faPull: (n) => ({ ...n, wide: n.wide * 1.35, twin: true }),
  faRide: (n) => ({ ...n, wide: n.wide * 1.6, r: n.r + 1, twin: true }),
  faTail: (n) => ({ ...n, long: n.long + 2, half: Math.min(1.4, n.half * 1.35), count: (n.count || 1) + 2 }),
  faMend: (n) => ({ ...n, wide: n.wide * 1.3, twin: true }),
  faLift: (n) => ({ ...n, wide: n.wide * 1.3, count: n.count + 2, tall: n.tall + 0.7 }),
  faBloom: (n) => ({ ...n, wide: n.wide * 1.2, count: n.count + 3, twin: true }),
  faTyphoon: (n) => ({ ...n, wide: n.wide * 1.3, tall: n.tall + 2.5 }),
  faTriad: (n) => ({ ...n, wide: n.wide * 1.2, side: n.side * 1.2, count: n.count + 1, tall: n.tall + 2 }),
  faSea: (n) => ({ ...n, wide: n.wide * 1.25, count: n.count + 1 }),
  faPillar: (n) => ({ ...n, wide: n.wide * 1.25, tall: n.tall + 2, side: (n.side || 0) + 4 }),
  faDragon: (n) => ({ ...n, long: n.long + 2, wide: n.wide * 1.45, tall: (n.tall || 1) * 1.2, twin: true }),
  faFinale: (n) => ({ ...n, wide: n.wide * 1.2, count: n.count + 4 }),
};
// 칸마다 최고 레벨의 마무리. k는 읽는 쪽이 넣어요
const fin = [
  { act: 'faStar', n: { hits: 1, r: 9, long: 7, wide: 2, count: 6 }, say: '꽃바람이 여섯 갈래로 뻗음' },
  { act: 'faHalo', n: { hits: 1, r: 9, wide: 7.5 }, say: '꽃고리가 퍼지며 적을 밀어냄' },
  { act: 'faFall', n: { hits: 6, r: 9, wide: 6.5, side: 2.4 }, say: '꽃잎 화살이 하늘에서 쏟아짐' },
  { act: 'faTitan', n: { hits: 1, r: 9, long: 13, wide: 6 }, say: '거대한 부채 바람이 앞을 휩쓺' },
];

// ───────── 고르는 화면의 시범. 동작부터 그림까지 스스로 다 해요. 그사이에 캐릭터가 치워졌으면 아무것도 그리지 않아요 ─────────
let shows = 0;
function show(kit) {
  const { fx, snd, color, fig, out } = kit || NONE; if (!fx || !out) return;
  const j = clamp(Math.floor(kit.job || 0), 0, 5), C = color || TINT[j], H = PALE[j], turnN = shows++ % 3, big = turnN === 2, wait = big ? 0.26 : 0.18, root = fig && fig.root, yaw = root ? root.rotation.y : 0;
  const draw = (name, ...a) => (typeof fx[name] === 'function' ? fx[name](...a) : null), play = (name, o) => { if (typeof snd === 'function') snd(name, o); else if (snd && snd.play) snd.play(name, o); };
  const after = (ms, fn) => setTimeout(() => { if (!root || (root.parent && root.visible)) fn(); }, ms);
  if (fig) fig.play('gust', { wind: wait, hold: 0.14 });
  after(wait * 1000, () => {
    play(big ? 'swingBig' : 'swing', { gain: 0.36, rate: big ? 0.85 : 0.95 }); play('whirl', { gain: 0.12 + j * 0.03, rate: 1.25 });
    draw('gale', out(0.2, 0, 0.4), yaw, { long: 2.5 + j * 0.12, wide: 1.8 + j * 0.24, secs: 0.45, color: C, petal: true }); draw('crescent', out(0.4, 0, 0.85), yaw, { long: 1.7, secs: 0.3, color: H, size: 1.2 + j * 0.16 }); draw('spark', out(0.8, 0, 1), { n: 6 + j * 2, color: H, power: 0.7 }); // 부칠 때마다 부채꼴 바람과 꽃잎
    if (j > 0) for (const k of [-1, 1]) draw('crescent', out(0.3, k * 0.35, 0.65), yaw + k * 0.5, { long: 1.5, secs: 0.28, color: k > 0 ? H : C, size: 0.8 + j * 0.1 });
    if (big) { // 크게 부치기: 꽃잎이 둘레로 흩날리고 회오리가 서요
      draw('petals', out(0, 0, 0.05), { n: 10 + j * 3, r: 1.2 + j * 0.14, secs: 1, color: H }); draw('ring', out(0, 0, 0.06), { color: C, size: 2 + j * 0.3, secs: 0.4, flat: true });
      const N = j < 2 ? 0 : j < 4 ? 1 : 2; for (let i = 0; i < N; i++) { const k = N > 1 ? (i ? 1 : -1) : 0; draw('twister', out(0.9, k * 0.6, 0), { r: 0.5, h: 2 + j * 0.2, secs: 0.9, color: i ? H : C, to: out(1.9, k * 1.1, 0), petal: true }); }
    }
    if (j === 3) draw('seal', out(0, 0, 0.04), { kind: 'flower', r: 1.4, secs: 0.9, color: C, spin: 1 }); // 발밑에 피는 꽃
    if (j === 4 && root) { draw('orbit', root, { kind: 'knife', n: 6, r: 1.15, y: 0.9, secs: 1, color: H, size: 0.5, spin: 5 }); draw('seal', out(0, 0, 0.04), { kind: 'flower', r: 1.6, secs: 1, color: C, spin: -1.4 }); } // 둘레를 도는 꽃날
    if (j === 5) { // 등 뒤에 서는 금빛 회오리와 큰 꽃
      draw('seal', out(-0.6, 0, 0.04), { kind: 'flower', r: 2, secs: 1.2, color: H, spin: 0.8 }); if (!big) return; draw('twister', out(-1.5, 0, 0), { r: 0.95, h: 5, secs: 1.2, color: C, petal: true }); play('boom', { gain: 0.22, rate: 1.3 });
      for (let i = 0; i < 6; i++) { const a = i * 1.047; after(i * 40, () => draw('splash', out(-0.4 + Math.cos(a) * 1.5, Math.sin(a) * 1.5, 0.05), { color: i % 2 ? H : C, size: 0.9, secs: 0.5 })); }
    }
  });
}

// ───────── 전직 연출. 3차에는 꽃 문양과 회오리 셋, 4차에는 꽃바람 용과 도는 회오리, 5차에는 하늘에서 거대한 금빛 바람 바퀴가 등 뒤에 떨어져요 ─────────
function omen(kit) {
  const { can, snd, after, shake, root, foot, sky, ring } = kit || NONE; if (!can || !ring) return;
  const j = clamp(Math.floor(kit.job || 3), 3, 5), C = kit.color || TINT[j], H = PALE[j], N = few(4 + j), R = 1.7 + (j - 3) * 0.25;
  can('seal', foot, { kind: 'flower', r: 1.9 + (j - 3) * 0.6, secs: 1.7, color: C, spin: 0.9 }); can('petals', foot, { n: 16 + (j - 3) * 4, r: R + 0.4, secs: 1.4, color: H }); snd('whirl', 0.6, 0.9);
  for (let i = 0; i < N; i++) after(i * 60, () => { // 둘레로 꽃이 차례로 피며 바람이 번져요
    can('splash', ring(i, N, R, 0.05), { color: i % 2 ? H : C, size: 1.6 + (j - 3) * 0.3, secs: 0.6 }); can('gale', ring(i, N, 0.5, 0.4), (i * TAU) / N, { long: 2.4 + (j - 3) * 0.7, wide: 1.6, secs: 0.5, color: i % 2 ? H : C, petal: true }); if (i % 2 === 0) snd('cue', 0.2, 1 + i * 0.1);
  });
  const M = j === 3 ? 3 : 4; after(180, () => { snd('swingBig', 0.6, 0.85); for (let i = 0; i < M; i++) can('twister', ring(i, M, R + 0.3, 0), { r: 0.5 + (j - 3) * 0.1, h: 2.6 + (j - 3) * 0.8, secs: 1.2, color: i % 2 ? H : C, to: ring(i + 1, M, R + 0.3, 0), petal: !view.low }); }); // 회오리들이 둘레를 걸어 돌아요
  if (j > 3) { if (root) can('orbit', root, { kind: 'knife', n: 8, r: 1.4, y: 1, secs: 1.4, color: H, size: 0.8, spin: 6 }); after(320, () => { can('vortex', foot, { r: 2.8, secs: 0.9, color: C, turns: 2.2 }); can('ring', foot, { color: H, size: 6, secs: 0.55, flat: true }); }); }
  if (j === 4 && foot) { can('dragon', { x: foot.x - 4.5, y: foot.y, z: foot.z - 1.3 }, 1.45, { kind: 'dragon', long: 10, secs: 1.1, size: 1, color: C }); snd('roar', 0.7, 1.1); }
  if (j === 5 && sky) {
    can('giant', sky, { kind: 'wheel', size: 4.4, secs: 0.55, stay: 1.2, color: C }); for (const s of [-1, 1]) can('lance', { x: sky.x + s * 1.2, y: sky.y + 10, z: sky.z }, { x: sky.x + s * 0.5, y: sky.y + 0.8, z: sky.z }, { color: H, size: 2.2, secs: 0.5 });
    after(550, () => { shake(0.07); snd('boom', 1, 0.9); snd('quake', 0.6, 1); can('twister', sky, { r: 1.6, h: 8, secs: 1.5, color: C, petal: true }); can('seal', sky, { kind: 'flower', r: 3.2, secs: 1.5, color: H, spin: 0.7 }); can('burst', sky, { color: H, size: 5, secs: 0.9 }); can('ring', sky, { color: C, size: 7, secs: 0.55, flat: true }); for (let i = 0; i < few(6); i++) can('gale', { x: sky.x, y: sky.y + 0.4, z: sky.z }, (i * TAU) / few(6), { long: 4, wide: 2.8, secs: 0.6, color: i % 2 ? H : C, petal: true }); });
  }
}

export const fan = {
  id: 'fan',
  line: {
    id: 'fan', name: '부채', color: '#ff9ecb', deep: '#8a2f66',
    jobs: ['선객', '선랑', '선왕', '선제', '선존', '선신'],
    say: ['꽃바람을 부쳐 적을 밀어낸다', '초승달 바람과 꽃잎을 두른다', '회오리를 풀어 판을 휘젓는다', '꽃밭을 깔고 칼바람을 쏟는다', '적을 띄워 놓고 용을 부른다', '세상의 바람을 부채에 담는다'],
    sk: SK,
  },
  tint: TINT, noun: '부채', tail: '선', kind: 'fan',
  // 분홍과 흰색에서 시작해 자줏빛으로 짙어지고, 마지막은 흰 옷에 금빛과 꽃빛이에요
  coat: [
    { robe: '#f2a8c8', robe2: '#fff4f8', sash: '#c2508a' },
    { robe: '#fff2f7', robe2: '#ee7fb0', sash: '#d0508c', cloak: '#f08cb8' },
    { robe: '#7a3a8c', robe2: '#ffd0ea', sash: '#ff9ed0', cloak: '#a850b4', trim: '#ffc4e8', pads: '#c070c8' },
    { robe: '#f4e2f6', robe2: '#a03a8a', sash: '#ffd98a', cloak: '#8a2f7a', trim: '#ffb0dc', pads: '#d06ab4', wide: true },
    { robe: '#2e1440', robe2: '#c878f0', sash: '#ff9ed8', cloak: '#5c2486', trim: '#f0a8ff', pads: '#9a50d0', wide: true },
    { robe: '#fffaf4', robe2: '#ffb0d0', sash: '#ffd05a', cloak: '#ffd6e6', trim: '#ffe08a', pads: '#ffc861', wide: true },
  ],
  hat: 27, // 꽃자줏빛 관이에요
  style: { from: 3.4, gap: 1.95, every: 0.62, dmg: 0.6 },
  basic, acts, grow, fin, show, omen,
  role: { faGale: '밀치기', faMoons: '직선', faReturn: '왕복', faBlades: '연타', faDarts: '관통', faSway: '밀치기', faTwister: '회오리', faPetal: '지속', faWalkers: '회오리', faGarden: '장판', faRipple: '주변', faBlizzard: '밀치기', faPull: '모으기', faRide: '이동', faTail: '강화', faMend: '회복', faLift: '기절', faBloom: '모으기', faTyphoon: '주변', faTriad: '회오리', faSea: '주변', faPillar: '낙하', faDragon: '관통', faFinale: '모으기', faStar: '사방', faHalo: '밀치기', faFall: '낙하', faTitan: '직선' },
  kin: { faTwister: 'ground', faPetal: 'orbit', faWalkers: 'ground', faGarden: 'ground', faRipple: 'nova', faBlizzard: 'nova', faPull: 'pull', faTail: 'rage', faMend: 'drain', faLift: 'nova', faBloom: 'pull', faTyphoon: 'nova', faTriad: 'nova', faSea: 'nova', faPillar: 'giant', faFinale: 'nova', faHalo: 'nova', faFall: 'rain' },
  look: { faGale: 'wave', faMoons: 'wave', faReturn: 'bounce', faBlades: 'cuts', faDarts: 'knives', faSway: 'wave', faTwister: 'burst', faPetal: 'orbit', faWalkers: 'burst', faGarden: 'mist', faRipple: 'nova', faBlizzard: 'burst', faPull: 'pull', faRide: 'dash', faTail: 'rage', faMend: 'drain', faLift: 'blast', faBloom: 'pull', faTyphoon: 'burst', faTriad: 'burst', faSea: 'curse', faPillar: 'sky', faDragon: 'dragon', faFinale: 'blast', faStar: 'nova', faHalo: 'nova', faFall: 'rain', faTitan: 'wave' },
};
