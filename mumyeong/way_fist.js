// 권의 길. 쇠를 감은 주먹으로 바짝 붙어 두들기고, 네 번째에 올려쳐 멀리 날려 버려요. 붉은 기운으로 빚은 큰 주먹과 갈라지는 땅이 이 캐릭터의 그림이에요. 환생해서 여는 캐릭터예요.
// mu.js, field.js, data.js는 가져오지 않아요(돌고 도는 import가 돼요). 맨 아래의 fist 하나에 다 들어 있어요:
//   line 스킬 표, tint 빛깔, coat와 hat 차림, style과 basic 기본 공격, acts 기술 함수, grow 최고 레벨에서 커지는 것, fin 최고 레벨의 마무리, show 고르는 화면의 시범, omen 전직 연출
//   role 스킬 창에 보이는 갈래, kin 자동 사냥이 그 기술을 무엇처럼 다룰지, look 전직 연출에서 새 스킬을 보여 줄 때 빌려 쓰는 그림
import { view, TAU, clamp, lerp, rnd, angDiff } from './core.js';

const NONE = {};
// 전직 단계마다 기운의 빛깔. TINT가 주먹, GOLD가 터지는 빛이에요. STONE은 깨진 돌, DUST는 흙먼지
const TINT = ['#ff7a66', '#ff5f57', '#ffb24a', '#ff4f6a', '#ff3d3d', '#ffd35a'];
const GOLD = ['#ffe0b0', '#ffcf6b', '#ff6a50', '#ffe08a', '#ffc04a', '#ff5f57'];
const STONE = '#8f8377', DUST = '#a8957c';
// 기본 공격. reach 주먹이 닿는 거리(m), half 부채꼴의 반각, beat 네 박자의 세기, far 주먹 끝에서 더 뻗는 기운의 길이, fly 한 번에 나가는 기운 주먹의 수, blast 올려치기의 충격파 반지름, toss 날려 보내는 거리
// more는 앞의 다른 적이 받는 몫, rage는 진산후가 켜져 있을 때 날아가는 주먹이 받는 몫
const HIT = { reach: [2.5, 2.6, 2.8, 3, 3.2, 3.5], half: [0.75, 0.8, 0.85, 0.95, 1.05, 1.2], beat: [0.85, 0.85, 0.95, 1.5], far: [0, 0.7, 1.2, 1.8, 2.4, 3.2], fly: [0, 1, 1, 1, 2, 3], blast: [1.9, 2.2, 2.6, 3, 3.5, 4.2], toss: [1.1, 1.2, 1.3, 1.4, 1.5, 1.7], more: 0.55, rage: 0.5 };
const ROUND = ['jabR', 'jabL', 'jabR', 'upper'];

// ───────── 그림: 모두 40 x 24 칸 ─────────
const P = (v) => `${Math.round(v * 100)}%`;
const I = (d, w = 2.6) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const G = (d) => `<path d="${d}" fill="currentColor"/>`, O = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor"/>`, K = (d) => `<path d="${d}" fill="#17110c"/>`; // K는 바탕색으로 파낸 자리
const L = (d, w = 1.4) => `<path d="${d}" fill="none" stroke="#17110c" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`; // 바탕색 선
const E = (rx, ry, w = 2.2, y = 12) => `<ellipse cx="20" cy="${y}" rx="${rx}" ry="${ry}" fill="none" stroke="currentColor" stroke-width="${w}"/>`;
const turn = (n, g, a0 = 0) => Array.from({ length: n }, (_, i) => `<g transform="rotate(${Math.round(a0 + (i * 360) / n)} 20 12)">${g}</g>`).join('');
const put = (g, x, y, a = 0, k = 1) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${k})">${g}</g>`;
const all = (g, list) => list.map(([x, y, k = 1, a = 0]) => put(g, x, y, a, k)).join('');
const knob = G('M-11 -4h4.5Q-6 -7 -3 -7H4Q8 -7 8 -4.6 9 -3.4 8.4 -2 9.6 -.6 8.6 1 9.4 2.6 8 4 8 7 4 7H-3Q-6 7 -6.5 4H-11z') + L('M2 -3.4h5.6M2 -.4h6M2 2.8h5.4M-3.4 2.6Q.4 4.4 1.4 .4L-2 -1.6'); // 오른쪽을 보는 주먹
const face4 = G('M-8 -5Q-8 -8 -5 -8H5Q8 -8 8 -5V4Q8 8 4 8H-4Q-8 8 -8 4z') + L('M-4 -7.4V-1M0 -7.6V-1M4 -7.4V-1M-7.6 0H7.6M-5 4H3'); // 앞에서 본 주먹
const boot = G('M-4 -10H3V0Q9 1 11 5V7.5H-5V-1z') + L('M-3.4 -4.5h5.8M-4 4.6h14'), rock = G('M-5 5L-6 -1 -2 -6 3 -5 6 0 5 5z'), spark = G('M0 -6L1.6 -1.6 6 0 1.6 1.6 0 6 -1.6 1.6 -6 0 -1.6 -1.6z'); // 발, 돌, 번쩍임
const ART = {
  삼쇄권: all(knob, [[8.5, 18.5, 0.55], [19, 13, 0.75], [31, 6.8, 0.92]]) + I('M1 9h7M1 13.5h5M26 20h9', 2),
  비암권: put(knob, 28, 12, 0, 1.12) + I('M2 5q6 3 12 1M1 12h12M2 19q6 -3 12 -1', 2.6),
  돌산격: O(24, 4.6, 3.8) + G('M8 23L14 11Q17 7.4 24 9.4L31 13 29 17.6 22 16 19 23z') + I('M35 5l4 -3M35.5 12.5H40M35 19l4 3', 2.6) + I('M1 10h7M1 16h5', 2.2),
  쌍붕파: put(knob, 14, 6.2, 0, 0.8) + put(knob, 14, 17.8, 0, 0.8) + I('M26 3q5 9 0 18M32 1q7 11 0 22', 2.8),
  거암쇄: put(knob, 9, 12, 0, 0.92) + `<g transform="matrix(-1 0 0 1 40 0)">${put(knob, 9, 12, 0, 0.92)}</g>` + I('M20 4V0M20 24v-4M17.6 5.5L15.6 2M22.4 5.5l2 -3.5M17.6 18.5l-2 3.5M22.4 18.5l2 3.5', 2),
  십붕격: all(knob, [[7, 4, 0.36], [7, 12, 0.36], [7, 20, 0.36], [16, 7.5, 0.42], [16, 16.5, 0.42], [30, 12, 0.98]]) + I('M37 2l2 -1.5M37 22l2 1.5', 2),

  답산진: put(boot, 18, 9.5, 0, 0.98) + I('M4 20q16 6.5 32 0M1 14.5q.5 2.5 3 4M39 14.5q-.5 2.5 -3 4', 2.4),
  회쇄각: put(boot, 21, 12.5, -78, 0.86) + I('M6 6.5Q14 -2.5 27 1.5M34 17.5Q26 26.5 13 22.5', 2.8) + G('M25 -2.5l8 5 -8.5 3.5zM15 26.5l-8 -5 8.5 -3.5z'),
  기암붕: put(knob, 20, 10, -90, 0.98) + all(rock, [[6, 17.5, 0.9, -12], [34, 17.5, 0.9, 14]]) + I('M6 9V4M34 9V4M1 23.2h38', 2.2),
  낙암진: all(knob, [[7, 9, 0.62, 90], [20, 13.5, 0.78, 90], [33, 9, 0.62, 90]]) + I('M2 19.5q5 3 10 0M28 19.5q5 3 10 0M13 1.5v3M27 1.5v3', 2),
  붕지진: E(18, 9, 2.4, 13) + I('M20 13L12 9 9 11 4 8M20 13l6 -5 4 1.5 4 -5M20 13l-3 5 -5 .5 -2 3.5M20 13l5 3 1 5M20 13l9 1.5 6 3', 2),
  적쇄파: O(20, 12, 4.6) + turn(8, G('M17.6 5L20 -1.5 22.4 5 20 6.3z'), 0) + I('M3 6q-2.5 6 0 12M37 6q2.5 6 0 12', 2.6),

  추산붕: put(knob, 10, 12, 0, 0.98) + G('M22 23L27 6l4 4 3 -8 6 21z') + L('M31 10l-2 5 3 3 -1 5') + I('M21 3.5l3 2.5M20 20.5l1.5 -1.5', 2),
  척암격: I('M6 19Q7 3 21 3 31 3 33 11', 3) + G('M27.5 10.5h11L33 18.5z') + O(6, 20, 3.4) + I('M20 21.5h19M24.5 17.5l-4 -2', 2.4) + put(knob, 18.5, 12, -90, 0.52),
  진산후: G('M2 23V9Q2 1 11 1 18 1 18.5 7L21 11 18.5 12 18.6 13.5 13 14.5 18.5 17 17 20.5 12 20.5V23z') + I('M24.5 8q3.5 5 0 10M30 5q5.5 8 0 16M35.5 2q7 11 0 21', 2.6),
  부암쇄: G('M9 6.5Q14 1 21 3.5L29 1.5 31 4.5 24 8 15 9.5z') + O(6, 5, 3) + all(knob, [[9, 19, 0.5, -90], [20, 16.5, 0.62, -90], [31, 19, 0.5, -90]]),
  철암신: G('M20 .5L33 4.5 31.5 16Q28 21.5 20 23.8 12 21.5 8.5 16L7 4.5z') + L('M20 3v18M10 9.5q5 4.5 10 0 5 4.5 10 0M12.5 15.5h15', 1.7) + I('M2.5 8v8M37.5 8v8', 2.6),
  일점쇄: E(9.5, 9.5, 2.2) + O(20, 12, 3.2) + I('M20 -1v5M20 20v5M32 12h7M1 12h7', 2.6) + put(spark, 33.5, 4.5, 0, 0.7),

  난쇄권: all(knob, [[6, 3.8, 0.33], [6, 12, 0.33], [6, 20.2, 0.33], [14.5, 3.8, 0.33], [14.5, 12, 0.33], [14.5, 20.2, 0.33], [23, 3.8, 0.33], [23, 12, 0.33], [23, 20.2, 0.33]]) + put(spark, 33.5, 12, 0, 1.15),
  강암붕: put(knob, 20, 9, 90, 1) + G('M0 23.5L4 15l6 4.5 4 -2 6 6zM40 23.5L36 15l-6 4.5 -4 -2 -6 6z') + I('M8 8L5 3M32 8l3 -5', 2.6),
  팔산쇄: turn(8, G('M17 1.5h1V-1h4v2.5h1Q24 4.5 22.8 6.5h-5.6Q16 4.5 17 1.5z')) + O(20, 12, 2.8) + I('M3 12h4M33 12h4', 2.4),
  이산격: put(face4, 26, 11, 0, 1.36) + I('M1 5h11M1 11h8M1 17h11', 2.8),
  만산붕: G('M0 23.5L10 5l4.5 6L12 15l3.5 3 -2 5.5zM40 23.5L30 5l-4.5 6L28 15l-3.5 3 2 5.5zM16.5 9L20 1.5 23.5 9 20 12z') + I('M20 15l-1.5 3L21 20l-1 3.5', 2.2),
  천권붕산: put(knob, 20, 7.5, 90, 1.12) + G('M4 5.5Q0 5.5 0 2.5 0 -1 5 -1h30q5 0 5 3.5 0 3 -4 3H28.5V2h-17v3.5z') + I('M2 23l8 -5.5 4 4M38 23l-8 -5.5 -4 4', 2.8),
};

// ───────── 스킬 표: 칸 넷 x 전직 단계 여섯 ─────────
// n: k 한 번의 피해(공격력에 곱해요), hits 횟수, r 써도 되는 거리, wide 폭이나 반지름, long 길이, tall 주먹의 크기나 높이(모두 m), count 주먹이나 갈래의 수, secs 이어지는 초, more 곁의 적이 받는 몫. 빛깔 c는 아래에서 단계마다 넣어요
// roar와 pulse는 강화 스킬이 곁의 적에게 주는 작은 피해, open은 급소를 맞은 적이 더 아파하는 초, openK는 그 몫이에요
const hit = (p, n) => `피해 ${P(n.k * (n.hits || 1) * p)}`, jolt = (p, n) => `${hit(p, n)}, 기절 ${n.stun}초`, boost = (p, n) => `공격력 +${P(n.atk * p)}, 공격 속도 +${P(n.haste)}`, guard = (p, n) => `공격력 +${P(n.atk * p)}, 받는 피해 -${P(n.cut)}`, weak = (p, n) => `${hit(p, n)}, 받는 피해 +${P(n.openK)}`;
const SK = [
  [ // 1 자주 쓰는 것
    { name: '삼쇄권', act: 'fiTriple', cool: 5, n: { k: 0.88, hits: 3, r: 2.6, wide: 2.8 }, say: '주먹으로 3번 연달아 치기', val: hit },
    { name: '비암권', act: 'fiShot', cool: 5.5, n: { k: 2.8, hits: 2, count: 1, r: 5.2, long: 6.5, wide: 1.5 }, say: '기운 주먹 2번 날리기', val: hit },
    { name: '돌산격', act: 'fiRam', cool: 6, n: { k: 4.25, hits: 2, r: 4.6, long: 4.4, wide: 3 }, say: '파고들며 어깨로 들이받기', val: hit },
    { name: '쌍붕파', act: 'fiPress', cool: 6, n: { k: 4.8, hits: 3, r: 3.6, long: 6.2, wide: 3.4 }, say: '두 손으로 밀어 적 날리기', val: hit },
    { name: '거암쇄', act: 'fiSwing', cool: 6.5, n: { k: 5.45, hits: 4, r: 3.4, wide: 4, tall: 2 }, say: '좌우에서 큰 주먹으로 4번 치기', val: hit },
    { name: '십붕격', act: 'fiRush', cool: 7, n: { k: 3.1, hits: 10, r: 3.6, long: 4.4, wide: 3.2, count: 2 }, say: '앞으로 나가며 10번 치기', val: hit },
  ],
  [ // 2 넓게 쓰는 것
    { name: '답산진', act: 'fiStomp', cool: 7, n: { k: 2.1, hits: 1, count: 1, stun: 0.8, r: 2.8, wide: 3.5 }, say: '발로 땅 찍어 적 기절시키기', val: jolt },
    { name: '회쇄각', act: 'fiKick', cool: 8, n: { k: 2.45, hits: 2, r: 2.9, wide: 3.6 }, say: '뒤돌아 2번 차서 적 날리기', val: hit },
    { name: '기암붕', act: 'fiRocks', cool: 8.5, n: { k: 2.8, hits: 4, stun: 1, r: 4, wide: 4.8, tall: 1.9 }, say: '바위 주먹 4개 솟게 하기', val: jolt },
    { name: '낙암진', act: 'fiHail', cool: 9, n: { k: 2, hits: 9, r: 4.6, wide: 5, tall: 1.8 }, say: '주변에 주먹 9개 내리꽂기', val: hit },
    { name: '붕지진', act: 'fiFault', cool: 9.5, n: { k: 2, hits: 13, secs: 5, r: 4.2, wide: 5.2, count: 2 }, say: '땅을 갈라 5초 동안 뒤흔들기', val: hit },
    { name: '적쇄파', act: 'fiBlast', cool: 10, n: { k: 10.5, hits: 4, count: 8, r: 4.6, wide: 6.6 }, say: '붉은 기운을 4번 폭발시키기', val: hit },
  ],
  [ // 3 특별한 것
    { name: '추산붕', act: 'fiDrive', cool: 9, n: { k: 1.45, hits: 2, r: 5.5, long: 5.6, wide: 1.9 }, say: '적을 밀고 가 터뜨리기', val: hit },
    { name: '척암격', act: 'fiToss', cool: 11, n: { k: 2.1, hits: 2, stun: 1, r: 4.4, wide: 4.8 }, say: '적을 끌어당겨 메치기', val: jolt },
    { name: '진산후', act: 'fiShout', cool: 16, n: { secs: 7, atk: 0.4, haste: 0.3, roar: 0.5, r: 5, wide: 4.6 }, say: '7초 동안 강해지는 함성 지르기', val: boost },
    { name: '부암쇄', act: 'fiJuggle', cool: 11, n: { k: 1.12, hits: 10, r: 3.4, wide: 2.6, tall: 1.7 }, say: '적을 띄워 놓고 10번 치기', val: hit },
    { name: '철암신', act: 'fiIron', cool: 17, n: { secs: 9, atk: 0.4, haste: 0.3, cut: 0.35, pulse: 0.6, r: 5, wide: 3.2 }, say: '9초 동안 쇠처럼 단단해지기', val: guard },
    { name: '일점쇄', act: 'fiPoint', cool: 12, n: { k: 23, hits: 1, more: 0.35, open: 6, openK: 0.35, r: 6, long: 7, wide: 2.4 }, say: '가장 강한 적의 급소 치기', val: weak },
  ],
  [ // 4 필살기
    { name: '난쇄권', act: 'fiBarrage', cool: 18, n: { k: 0.63, hits: 15, r: 2.8, wide: 3.2, tall: 2 }, say: '쉬지 않고 15번 치기', val: hit },
    { name: '강암붕', act: 'fiDive', cool: 18, n: { k: 5.2, hits: 3, count: 5, r: 5.4, wide: 4.8, tall: 1.8 }, say: '뛰어올라 3번 땅 울리기', val: hit },
    { name: '팔산쇄', act: 'fiEight', cool: 19.5, n: { k: 9.5, hits: 3, count: 8, r: 5, long: 6.4, tall: 1.6 }, say: '여덟 방향으로 주먹 3번 뻗기', val: hit },
    { name: '이산격', act: 'fiTide', cool: 20, n: { k: 5.8, hits: 7, r: 6, long: 12, wide: 4.6, tall: 4.4 }, say: '집채만 한 주먹으로 쓸어버리기', val: hit },
    { name: '만산붕', act: 'fiQuake', cool: 20, n: { k: 11.4, hits: 5, count: 6, r: 5, wide: 7.4, tall: 2.4 }, say: '온 땅을 5번 무너뜨리기', val: hit },
    { name: '천권붕산', act: 'fiHeaven', cool: 21, n: { k: 22.5, hits: 4, count: 6, r: 7, wide: 8.2, tall: 7 }, say: '하늘에서 거대한 주먹 떨어뜨리기', val: hit },
  ],
];
for (const row of SK) row.forEach((m, job) => { m.n.c = TINT[job]; m.icon = ART[m.name]; });

// ───────── 도구: 기술 함수와 기본 공격이 같이 써요 ─────────
const at = (x, y, z) => ({ x, y, z });
const live = (o) => !!o && o.alive && !(o.drop > 0);
const few = (n) => (view.low ? Math.ceil(n / 2) : n); // 버거운 폰에서는 반만 그려요
const sparse = (M, m) => { const s = Math.max(1, Math.ceil(M / few(m))); return (i) => i % s === 0; }; // M곳 가운데 많아야 m곳만 고르기. 큰 주먹은 한 화면에 여덟까지라 나머지 자리는 솟는 기운으로 채워요
let madeFor = null, made = null;
const tools = (F) => { if (madeFor !== F) { madeFor = F; made = makeTools(F); } return made; };
function makeTools(F) {
  const ink = (n) => (n && n.c) || TINT[F.job] || TINT[0], hot = () => GOLD[F.job] || GOLD[0], pow = (n, p) => (n.k || 0) * (p || 1);
  const when = (t, fn) => F.later(t, () => { if (F.ok()) fn(F.me); }); // t초 뒤에. 쓰러졌거나 떠났으면 건너뛰어요
  const here = () => at(F.me.x, F.me.y, F.me.z), mid = (o, k = 0.6) => at(o.x, o.y + o.fig.height * k, o.z);
  const spot = (x, z, h = 0.06) => at(x, F.ground(x, z) + h, z);                                      // 그 자리의 땅에서 h만큼 위
  const off = (a, r, c = F.me, h = 0.06) => spot(c.x + Math.sin(a) * r, c.z + Math.cos(a) * r, h);     // c에서 a 쪽으로 r미터
  const front = (c, yaw, d, h = 1, s = 0) => at(c.x + Math.sin(yaw) * d + Math.cos(yaw) * s, c.y + h, c.z + Math.cos(yaw) * d - Math.sin(yaw) * s); // 앞으로 d, 위로 h, 오른쪽으로 s

  // ── 그림 ──
  const ringAt = (c, color, size, secs = 0.4) => F.fx('ring', at(c.x, c.y + 0.06, c.z), { color, size, secs, flat: true }); // 땅에 퍼지는 고리
  const halo = (p, color, size, secs = 0.26) => F.fx('ring', p, { color, size, secs });                                      // 허공에 서는 고리. 주먹이 공기를 때린 자국이에요
  const sparks = (p, n, color, power = 1) => F.fx('spark', p, { n, color, power }), stones = (p, n, power = 1.4) => F.fx('chips', p, { n, color: STONE, power });
  const dust = (p, n, size = 1.2) => F.fx('dust', p, { n, size }), smoke = (p, n, color = DUST) => F.fx('smoke', p, { n, color });
  const ghost = (color, secs = 0.3, d = 0, s = 0) => F.fx('shade', front(here(), F.me.yaw, d, 0, s), F.me.yaw, { secs, color });
  const flash = (color, k, secs = 0.12) => { F.fx('vignette', color, k); F.later(secs, () => F.fx('vignette', color, 0), true); }; // 화면 가장자리가 물들어요. 꺼지는 것은 꼭 불러요
  const squash = (k) => { const g = F.me.fig; if (g.squash) g.squash(k); };
  // 기운으로 빚은 큰 주먹 셋: punch는 앞으로, fall은 하늘에서, rise는 땅에서
  const punch = (p, yaw, size, long, color, secs = 0.16, stay = 0.1) => F.fx('fist', p, yaw, { kind: 'fly', size, long, secs, stay, color });
  const fall = (g, yaw, size, color, secs = 0.3, stay = 0.3) => F.fx('fist', g, yaw, { kind: 'drop', size, secs, stay, color }), rise = (g, yaw, size, color, secs = 0.16, stay = 0.3) => F.fx('fist', g, yaw, { kind: 'rise', size, secs, stay, color });
  const seal = (g, r, color, secs = 0.9) => F.fx('seal', g, { kind: 'quake', r, secs, color, spin: 0 }), rubble = (g, color, stay = 0.4) => F.fx('giant', g, { kind: 'wheel', size: 0.02, secs: 0.08, stay, color }); // rubble: 떨어지는 것은 안 보일 만큼 작게 하고, 갈라진 땅과 튀어 오르는 돌만 써요
  // 주먹이 꽂힌 자리: 겹친 번쩍임과 허공에 선 고리와 불티
  function bang(p, size, C, H, n = 7) { F.fx('impact', p, { color: C, size, secs: 0.24 }); F.fx('impact', p, { color: H, size: size * 0.55, secs: 0.18 }); halo(p, H, size * 0.95, 0.24); sparks(p, n, H, 0.7 + size * 0.2); }
  // 앞으로 밀려 나가는 충격파. 층마다 넓어져요
  function push3(c, yaw, long, wide, C, H, m = 3, gap = 0.05) { for (let i = 0; i < m; i++) when(i * gap, () => F.fx('crescent', front(c, yaw, 0.5 + i * 0.35, 0.8), yaw, { long: long * (1 - i * 0.12), secs: 0.26 + i * 0.04, color: i % 2 ? H : C, size: wide * (0.75 + i * 0.2) })); }
  // 땅이 무너지는 큰 한 방: 갈라진 땅 문양, 튀는 돌, 겹친 고리, 흙먼지. r은 크기(m), hard는 세기
  function crush(p, r, C, H, hard = 1) {
    const g = spot(p.x, p.z); seal(g, r, C, 0.6 + hard * 0.3); rubble(g, C, 0.25 + hard * 0.2); ringAt(g, H, r * 2.2, 0.36 + hard * 0.05); ringAt(g, C, r * 1.4, 0.3); dust(g, 6 + Math.round(hard * 4), 1 + hard * 0.35);
    if (hard >= 1.3) { F.fx('burst', g, { color: H, size: r * 1.1, secs: 0.55 }); smoke(at(g.x, g.y + 0.6, g.z), 5 + Math.round(hard * 4)); stones(at(g.x, g.y + 0.4, g.z), 8 + Math.round(hard * 4), 1.6 + hard * 0.4); }
    F.shake(0.024 * hard); F.snd('boom', { gain: Math.min(1, 0.5 + hard * 0.22), rate: Math.max(0.7, 1.16 - hard * 0.15) }); if (hard >= 1.3) F.snd('quake', { gain: Math.min(1, 0.3 + hard * 0.25), rate: 1.05 - hard * 0.1 });
  }
  function around8(c, r, m, a0, fn) { for (let i = 0; i < m; i++) { const a = a0 + (i * TAU) / m; fn(off(a, r, c), a, i); } } // 둘레에 고르게 m곳
  // 둘레의 기운을 p로 모아요
  function gather(p, secs, color, n = 6, r = 2.6) { const m = few(n), a0 = rnd(TAU); for (let i = 0; i < m; i++) F.fx('flow', off(a0 + (i * TAU) / m, r * rnd(0.8, 1.1), F.me, rnd(0.1, 1.8)), p, { n: 5, color, secs }); }
  const load = (secs, color, left) => F.fx('glint', left ? F.me.fig.palm : F.me.fig.hand, { secs: secs + 0.06, size: 0.7, color }); // 주먹에 힘이 실려요

  // ── 맞히기 ──
  function fling(e, c, r) { if (!live(e) || e.boss) return; const dx = e.x - c.x, dz = e.z - c.z, w = (r * (e.big || e.rich ? 0.45 : 1)) / Math.max(0.4, Math.hypot(dx, dz)); F.shove(e, dx * w, dz * w); }
  // test에 걸린 적을 한꺼번에 맞히고, 맞은 적들을 돌려줘요. 첫째만 크게 그리고 셋째부터는 조용해요
  // o: big 큰 한 방, soft 큰 그림 없이, clip 친 쪽, stun 기절 초, seen 한 번씩만 맞게, fling 바깥으로 날리는 거리(from에서), push 앞으로 미는 거리(a 쪽으로), mark 맞은 몸에 뜨는 번쩍임의 크기, open과 openK 받는 피해가 느는 초와 몫
  // blunt는 칼이 아니라 주먹이 때렸다는 표시예요
  function smite(test, k, o = NONE) {
    const list = F.foes.filter((e) => live(e) && !(o.seen && o.seen.has(e)) && test(e)).sort((a, b) => F.gapOf(a, F.me) - F.gapOf(b, F.me)), color = o.color || ink(), H = hot(), marks = view.low ? 1 : 3; let i = 0;
    for (const e of list) {
      if (!live(e)) continue; if (o.seen) o.seen.add(e); if (o.mark && i < marks) F.fx('impact', mid(e), { color: i % 2 ? H : color, size: o.mark, secs: 0.2 });
      F.strike(e, F.roll(k), { main: i === 0 && !o.soft, big: !!o.big, clip: o.clip || 'slashR', stun: o.stun || 0, open: o.open || 0, openK: o.openK || 0, color, quiet: i > (o.soft ? 0 : 1), blunt: true }); i++; if (!live(e)) continue;
      if (o.fling) fling(e, o.from || F.me, o.fling); if (o.push && !e.boss) { const w = o.push * (e.big || e.rich ? 0.45 : 1); F.shove(e, Math.sin(o.a) * w, Math.cos(o.a) * w); }
    }
    return list;
  }
  const inRing = (c, r) => (e) => F.gapOf(e, c) < r;
  const inFan = (c, r, half, yaw) => (e) => { const d = F.gapOf(e, c); return d < r && (d < 0.9 || Math.abs(angDiff(yaw, F.toward(c, e))) < half); };
  // c에서 yaw 쪽으로 from부터 head미터까지, 폭 wide인 줄
  const inLane = (c, yaw, head, wide, from = -0.4) => { const sx = Math.sin(yaw), cz = Math.cos(yaw), x = c.x, z = c.z; return (e) => { const dx = e.x - x, dz = e.z - z, u = dx * sx + dz * cz; return u > from && u < head + 0.35 && Math.abs(dx * cz - dz * sx) < wide * 0.5 + 0.35; }; };
  const times = (cut, max, test) => (e) => { if (!test(e)) return false; const m = cut.get(e) || 0; if (m >= max) return false; cut.set(e, m + 1); return true; }; // 한 적이 max번까지만 맞게
  // 맞은 적을 h미터 띄워요. hold면 secs초 동안 떠 있다가 떨어져요. 들판이 매 프레임 키를 땅으로 끌어내려서, 깎일 만큼 미리 더해 둬요. 보스는 뜨지 않아요
  function lift(list, h, secs, hold) {
    const up = list.filter((e) => live(e) && !e.boss); if (!up.length) return;
    F.run(secs, (t, dt) => { const k = Math.min(1, t / secs), y = h * (hold ? Math.max(0, Math.min(1, t / 0.14, (secs - t) / 0.1)) : Math.sin(Math.PI * k)) * Math.exp(16 * dt); for (const e of up) if (live(e)) e.y = F.ground(e.x, e.z) + y * (e.big || e.rich ? 0.5 : 1); });
  }

  // ── 노리기와 움직이기 ──
  const face = (f, r) => { const me = F.me, o = F.keep(f, r); if (o) me.yaw = F.toward(me, o); return o; };
  const close = (o, want, max) => { if (!live(o)) return; const me = F.me, step = clamp(F.gapOf(o, me) - want, 0, max), a = F.toward(me, o); if (step > 0.02) F.shove(me, Math.sin(a) * step, Math.cos(a) * step); }; // 거리가 남으면 파고들어요
  const near = (r, max, f) => F.around(r, max, live(f) && F.gapOf(f, F.me) < r + 1 ? f : null).filter(live);
  function pack(f, reach, r) { // 적이 가장 많이 모인 자리
    const list = near(reach, 12, f); let best = null, most = 0; for (const a of list) { let m = a.boss ? 4 : 0; for (const b of list) if (F.gapOf(a, b) < r) m++; if (m > most) { most = m; best = a; } }
    if (!best) return off(F.me.yaw, Math.min(2, reach * 0.5)); let x = 0, z = 0, m = 0; for (const b of list) if (F.gapOf(best, b) < r) { x += b.x; z += b.z; m++; } return spot(x / m, z / m);
  }
  // yaw 쪽으로 far미터를 secs초에 내달려요. step은 매 프레임(움직인 거리와 함께), done은 끝까지 달렸을 때만
  function dash(yaw, far, secs, step, done) {
    const sx = Math.sin(yaw), cz = Math.cos(yaw); let left = far, age = 0;
    F.run(secs, (t, dt) => { if (!F.ok()) return; age = t; const me = F.me, d = Math.min(left, (far / secs) * dt), x = me.x, z = me.z; left -= d; F.slide(me, sx * d, cz * d); me.ix = me.iz = 0; if (step) step(me, me.x - x, me.z - z); }, () => { if (F.ok() && age >= secs) done(F.me); });
  }
  // (x, z)까지 h미터 높이로 뛰어 secs초 뒤에 내리찍어요. 뛰다가 쓰러지면 땅에 내려놓아요
  function leap(x, z, h, secs, land) {
    const x0 = F.me.x, z0 = F.me.z; let gone = 0;
    F.run(secs, (t, dt) => {
      if (!F.ok()) return; const me = F.me, k = Math.min(1, t / secs), d = k - gone; gone = k; F.slide(me, (x - x0) * d, (z - z0) * d); me.ix = me.iz = 0;
      me.y = F.ground(me.x, me.z) + h * Math.sin(Math.PI * Math.pow(k, 1.5)) * Math.exp(16 * dt);
    }, () => { const me = F.me; if (!me) return; me.y = F.ground(me.x, me.z); if (F.ok() && gone >= 1) land(me); });
  }

  // 기운 주먹을 날려요. 지나가며 폭 wide 안의 적을 한 번씩 때리고 밀어요
  // o: seen 이미 맞은 적, size 주먹의 크기, h 떠 있는 높이, speed 빠르기(m/s), push 미는 거리, side 옆으로 비낀 자리, end 다 날아갔을 때
  function shot(c, yaw, long, wide, k, color, o = NONE) {
    const seen = o.seen || new Set(), secs = long / (o.speed || 20), size = o.size || wide * 0.8, a = front(c, yaw, 0.5, o.h || 1, o.side || 0); let mark = 1.6, age = 0; punch(a, yaw, size, long, color, secs, 0.12);
    F.run(secs, (t) => {
      if (!F.ok()) return; age = t; const u = 0.5 + long * Math.min(1, t / secs); if (u > mark) { mark = u + 2.2; if (size > 0.9) dust(off(yaw, u, a), 3, 0.6 + size * 0.3); }
      smite(inLane(a, yaw, u - 0.3, wide), k, { seen, big: true, push: o.push === undefined ? 0.5 : o.push, a: yaw, color, mark: 1 + size * 0.5 });
    }, () => { if (o.end && F.ok() && age >= secs) o.end(off(yaw, long, a)); });
  }
  return { ink, hot, pow, when, here, mid, spot, off, front, ringAt, halo, sparks, stones, dust, smoke, ghost, flash, squash, punch, fall, rise, seal, rubble, bang, push3, crush, around8, gather, load, smite, inRing, inFan, inLane, times, lift, face, close, near, pack, dash, leap, shot };
}

// ───────── 기본 공격: 오른쪽, 왼쪽, 오른쪽으로 짧게 치고 네 번째에 올려쳐요. 올려친 자리에서 충격파가 퍼지고 적이 멀리 날아가요 ─────────
let beat = 0, fury = null; // fury는 주먹마다 기운이 날아가는 강화가 켜져 있는 동안만 있어요
function basic(F, f, T) {
  const { ink, hot, here, mid, spot, front, ringAt, halo, dust, stones, squash, punch, rise, seal, bang, push3, inRing, inFan, inLane, lift, shot } = tools(F);
  const j = clamp(F.job, 0, 5), C = ink(), H = hot(), i = beat++ % 4, up = i === 3, clip = ROUND[i], R = HIT.reach[j], me0 = F.me;
  const haste = Math.max(0.5, (F.stat.haste || 1) + (F.rage ? F.rage.haste || 0 : 0)), wind = clamp((up ? 0.2 : 0.13) / haste, up ? 0.1 : 0.07, 0.2), q = F.roll(T.dmg * HIT.beat[i]), step = clamp(F.gapOf(f, me0) - 1.05, 0, 1.3);
  f.due += q.dmg; me0.fig.play(clip, { wind, hold: up ? 0.14 : 0.03 }); F.snd(up ? 'swingBig' : 'swing', { gain: up ? 0.6 : 0.5, rate: (up ? 0.9 : 0.86 + i * 0.07) * rnd(0.97, 1.04) }); if (step > 0.02) F.shove(me0, Math.sin(me0.yaw) * step, Math.cos(me0.yaw) * step);
  F.later(wind, () => {
    f.due = Math.max(0, f.due - q.dmg); const o = F.ok() && F.keep(f, R + 0.5); if (!live(o)) return;
    const me = F.me, yaw = F.toward(me, o), c = here(), side = i === 1 ? -0.22 : 0.22, p = mid(o, up ? 0.72 : 0.6), part = { dmg: q.dmg * HIT.more, crit: false }, seen = new Set([o]);
    if (up) { // 올려치기
      const g = spot(o.x, o.z), B = HIT.blast[j]; bang(p, 2 + j * 0.3, C, H, 8 + j * 2); ringAt(g, C, B * 2.1, 0.36); ringAt(g, H, B * 1.3, 0.28); dust(g, 6 + j, 1 + j * 0.12); push3(c, yaw, 1.4 + HIT.far[j] * 0.8, 1.7 + j * 0.35, C, H, j > 2 ? 3 : j > 0 ? 2 : 1);
      if (j > 0) rise(g, yaw, 0.9 + j * 0.24, C, 0.12, 0.12); if (j > 2) seal(g, B * 0.85, C, 0.55); if (j > 3) stones(at(g.x, g.y + 0.3, g.z), 5 + j, 1.6); squash(0.5); F.shake(0.009 + j * 0.003); F.snd('palm', { gain: 0.45 + j * 0.05, rate: 1.05 - j * 0.03 }); if (j > 1) F.snd('boom', { gain: 0.16 + j * 0.05, rate: 1.35 - j * 0.05 });
    } else { // 짧게 치기. 전직할수록 주먹 끝에서 기운이 더 멀리 뻗어요
      const m = view.low ? Math.min(1, HIT.fly[j]) : HIT.fly[j]; bang(p, 1.05 + j * 0.13, i % 2 ? H : C, H, 4 + j); if (j > 1) halo(front(c, yaw, 0.9, 1, side), C, 0.9 + j * 0.16, 0.2);
      for (let a = 0; a < m; a++) punch(front(c, yaw, 0.5, 1.02 + (a % 2) * 0.2, side + (a - (m - 1) / 2) * 0.55), yaw, 0.5 + j * 0.13, 0.9 + HIT.far[j], a % 2 ? H : C, 0.13, 0.05);
      if (j > 0) F.fx('crescent', front(c, yaw, 0.5, 0.85, side), yaw, { long: 0.6 + HIT.far[j], secs: 0.2, color: C, size: 0.9 + j * 0.24 });
    }
    F.strike(o, q, { main: true, big: up, clip: i % 2 ? 'slashL' : 'slashR', color: C, blunt: true });
    const wide = inFan(c, R, HIT.half[j], yaw), lane = HIT.far[j] ? inLane(c, yaw, (R * 0.6 + HIT.far[j]) * F.wide, (1 + j * 0.2) * F.wide) : null, blast = up ? inRing(o, HIT.blast[j]) : null, thrown = live(o) ? [o] : [];
    for (const e of F.foes.slice()) if (e !== o && live(e) && (wide(e) || (lane && lane(e)) || (blast && blast(e)))) { seen.add(e); F.strike(e, part, { clip, quiet: true, color: C, blunt: true }); if (live(e)) thrown.push(e); }
    if (up) { for (const e of thrown) if (live(e) && !e.boss) { const a = F.toward(me, e), w = HIT.toss[j] * (e.big || e.rich ? 0.4 : 1); F.shove(e, Math.sin(a) * w, Math.cos(a) * w); } lift(thrown, 0.7 + j * 0.08, 0.32); }
    if (fury) shot(c, yaw, fury.long, fury.wide, T.dmg * HIT.rage * (up ? 1.5 : 1), up ? H : C, { seen, size: fury.size * (up ? 1.4 : 1), speed: 24, push: up ? 0.8 : 0.25, side });
  });
}

// ───────── 기술 함수: (노린 적, 숫자, 세기) => 동작이 걸리는 초 ─────────
const acts = (F) => {
  const { ink, hot, pow, when, here, mid, spot, off, front, ringAt, halo, sparks, stones, dust, smoke, ghost, flash, squash, punch, fall, rise, seal, rubble, bang, push3, crush, around8, gather, load, smite, inRing, inFan, inLane, times, lift, face, close, near, pack, dash, leap, shot } = tools(F);
  const halt = {}, stopOf = (key) => { const q = halt[key]; halt[key] = null; if (q) q(); }; // 이어지는 기술을 다시 쓰면 앞의 것은 거둬요
  const jab = (i, wind, hold = 0.02) => F.me.fig.play(i % 2 ? 'jabL' : 'jabR', { wind, hold }), side = (i) => (i % 2 ? 'slashL' : 'slashR');

  // 삼쇄권: 오른쪽, 왼쪽, 올려치기. fly가 있으면 칠 때마다 기운 주먹이 그만큼 더 날아가요
  function fiTriple(f, n, p) {
    const C = ink(n), H = hot(), k = pow(n, p), N = n.hits, gap = 0.15, lead = 0.1;
    for (let i = 0; i < N; i++) {
      const last = i === N - 1;
      when(i * gap, (me) => { close(face(f, n.r + 1.2), 1.1, 0.8); if (last) me.fig.play('upper', { wind: lead, hold: 0.16 }); else jab(i, lead); F.snd(last ? 'swingBig' : 'swing', { gain: 0.5 + i * 0.1, rate: 0.95 - i * 0.05 }); });
      when(i * gap + lead, (me) => {
        const yaw = me.yaw, c = here(), seen = new Set(); bang(front(c, yaw, 1.2, 1 + i * 0.12, i % 2 ? -0.25 : 0.25), 1.5 + i * 0.5, C, H, 6 + i * 3); punch(front(c, yaw, 0.6, 1), yaw, 0.8 + i * 0.25, 1.3, i % 2 ? H : C, 0.12, 0.06); F.snd('palm', { gain: 0.4 + i * 0.12, rate: 1.15 - i * 0.08 });
        smite(inFan(c, n.wide, last ? 1.3 : 1, yaw), k, { seen, big: last, clip: side(i), fling: last ? 1.3 : 0.1, color: C });
        if (last) { ringAt(off(yaw, 1.2, c), H, n.wide * 1.5, 0.34); push3(c, yaw, 1.8, 2, C, H, 2); dust(off(yaw, 1, c), 7, 1.1); F.shake(0.02); squash(0.5); }
        if (n.fly) shot(c, yaw, n.fly, 1.7, k, i % 2 ? H : C, { seen, size: 1.1 + i * 0.25 });
      });
    }
    return N * gap + 0.16;
  }

  // 비암권: 허리에서 힘을 모아 기운 주먹을 오른손, 왼손으로 내질러요. count는 한 번에 나가는 주먹의 수
  function fiShot(f, n, p) {
    const C = ink(n), H = hot(), k = pow(n, p), M = n.count || 1, gap = 0.24, lead = 0.2; load(lead, H);
    for (let i = 0; i < n.hits; i++) {
      when(i * gap, () => { face(f, n.r + 2); jab(i, lead, 0.1); F.snd('swingBig', { gain: 0.6, rate: 1 + i * 0.06 }); if (i) load(lead, H, i % 2); });
      when(i * gap + lead, (me) => {
        const c = here(), A = i % 2 ? H : C, seen = new Set(); halo(front(c, me.yaw, 0.8, 1), A, 2, 0.26); sparks(front(c, me.yaw, 0.7, 1), 8, H); F.shove(me, -Math.sin(me.yaw) * 0.12, -Math.cos(me.yaw) * 0.12); F.shake(0.014); F.snd('palm', { gain: 0.6, rate: 1.1 });
        for (let q = 0; q < M; q++) { const yaw = me.yaw + (q - (M - 1) / 2) * 0.34, mainOne = q === (M - 1) / 2; shot(c, yaw, n.long, n.wide, k, A, { seen, size: n.wide * 0.95, side: i % 2 ? -0.2 : 0.2, push: 0.9, speed: 19, end: mainOne ? (g) => { bang(at(g.x, g.y + 0.9, g.z), 2.2, A, H); ringAt(g, A, 3, 0.34); F.snd('boom', { gain: 0.35, rate: 1.35 }); } : null }); }
      });
    }
    return n.hits * gap + 0.14;
  }

  // 돌산격: 몸을 웅크리고 파고들며 어깨로 들이받아요. 부딪힌 자리에서 산이 무너지듯 앞이 터져요
  function fiRam(f, n, p) {
    const C = ink(n), H = hot(), k = pow(n, p), lead = 0.1, secs = 0.2, me0 = F.me, o = face(f, n.r + 1.5), yaw = me0.yaw, far = clamp(o ? F.gapOf(o, me0) - 0.4 : n.long * 0.7, 1.2, n.long), c0 = here(), seen = new Set(); let mark = 0, went = 0;
    me0.fig.play('block', { wind: lead, hold: secs + 0.14 }); F.snd('swingBig', { gain: 0.75, rate: 0.8 }); dust(c0, 8, 1.3); ringAt(c0, H, 2, 0.24);
    when(lead, () => dash(yaw, far, secs, (me, dx, dz) => {
      went += Math.hypot(dx, dz); if (went > mark) { mark = went + 0.9; ghost(mark > 2 ? H : C, 0.28); dust(spot(me.x, me.z), 3, 1); }
      smite(inLane(c0, yaw, (me.x - c0.x) * Math.sin(yaw) + (me.z - c0.z) * Math.cos(yaw) + 0.7, n.wide * 0.6), k, { seen, big: true, push: 0.9, a: yaw, mark: 1.8, color: C });
    }, (me) => {
      const c = here(), g = off(yaw, 1.1, c); me.fig.play('palm', { wind: 0.04, hold: 0.22 }); bang(front(c, yaw, 1, 1.1), 3.4, C, H, 14); crush(g, n.wide * 0.7, C, H, 1.2); push3(c, yaw, 2.6, n.wide, C, H, 3); stones(front(c, yaw, 1.2, 0.8), 9, 1.8); squash(0.7);
      if (n.count) for (let i = 0; i < few(n.count); i++) when(0.05 + i * 0.05, () => rise(off(yaw + (i - (n.count - 1) / 2) * 0.42, 2.4, c), yaw, 1.6, i % 2 ? H : C, 0.12, 0.2)); // 앞에 바위 주먹이 줄지어 솟아요
      smite(inFan(c, n.wide, 1.25, yaw), k, { big: true, fling: 1.7, from: c, color: C });
    }));
    return lead + secs + 0.26;
  }

  // 쌍붕파: 두 손을 모아 밀면 기운의 벽이 세 겹으로 나가요. 뒤엣것일수록 크고 멀리 밀어요
  function fiPress(f, n, p) {
    const C = ink(n), H = hot(), k = pow(n, p), lead = 0.3, gap = 0.12; close(face(f, n.r + 1.5), 1.4, 0.9); F.me.fig.play('palm', { wind: lead, hold: n.hits * gap + 0.12 }); load(lead, H); load(lead, H, true); gather(F.me.fig.chest, lead * 0.9, C, 5, 2); F.snd('whirl', { gain: 0.45, rate: 0.9 });
    when(lead, (me) => { const c = here(), yaw = me.yaw; for (const s of [-0.5, 0.5]) punch(front(c, yaw, 0.5, 1.05, s), yaw, 1.3, n.long * 0.8, s > 0 ? C : H, 0.3, 0.15); dust(off(yaw, 0.8, c), 9, 1.4); F.shove(me, -Math.sin(yaw) * 0.25, -Math.cos(yaw) * 0.25); squash(0.4); });
    for (let i = 0; i < n.hits; i++) when(lead + i * gap, (me) => {
      const c = here(), yaw = me.yaw, u = (i + 1) / n.hits, A = i % 2 ? H : C, last = i === n.hits - 1, L1 = n.long * (0.7 + 0.3 * u); halo(front(c, yaw, 0.9 + i * 0.7, 1.1), A, 1.8 + i * 1, 0.3); F.fx('crescent', front(c, yaw, 0.6, 0.7 + i * 0.2), yaw, { long: L1, secs: 0.34, color: A, size: n.wide * (0.8 + 0.35 * i) });
      if (last) { ringAt(off(yaw, 1.5, c), C, n.wide * 1.8, 0.4); stones(front(c, yaw, 1.6, 0.4), 8, 1.8); if (n.twin) for (const s of [-0.55, 0.55]) punch(front(c, yaw, 0.6, 1.1, s * 2), yaw + s * 0.5, 1.9, n.long, H, 0.32, 0.15); }
      smite(inFan(c, L1, last ? 0.95 : 0.75, yaw), k, { big: true, clip: side(i), push: last ? 1.6 : 0.35, a: yaw, mark: 1.5 + i * 0.4, color: C }); F.shake(0.014 + i * 0.009); F.snd('palm', { gain: 0.6 + i * 0.15, rate: 1.05 - i * 0.1 }); if (last) F.snd('boom', { gain: 0.6, rate: 1.05 });
    });
    return lead + n.hits * gap + 0.16;
  }

  // 거암쇄: 집어삼킬 듯한 큰 주먹이 오른쪽, 왼쪽에서 번갈아 앞을 휩쓸고, 마지막에는 두 주먹이 가운데서 맞부딪혀요. tall은 주먹의 크기
  function fiSwing(f, n, p) {
    const C = ink(n), H = hot(), k = pow(n, p), gap = 0.24, lead = 0.16, S = n.tall || 2, W = n.wide * 0.62;
    for (let i = 0; i < n.hits; i++) {
      const last = i === n.hits - 1, s = i % 2 ? -1 : 1, t0 = i * gap + (last ? 0.08 : 0);
      when(t0, (me) => { close(face(f, n.r + 1.5), 1.4, 0.9); me.fig.play(last ? 'palm' : side(i), { wind: lead, hold: last ? 0.28 : 0.03 }); F.snd('swingBig', { gain: 0.6 + i * 0.07, rate: 0.85 - i * 0.04 }); });
      when(t0 + lead * 0.4, (me) => { const c = here(), yaw = me.yaw; for (const q of last ? [-1, 1] : [s]) punch(front(c, yaw, 1.7, 1.05, q * W), yaw - q * 1.571, S * (last ? 1.25 : 1), last ? W * 0.75 : W * 1.9, q > 0 ? C : H, last ? 0.12 : 0.18, last ? 0.25 : 0.08); });
      when(t0 + lead, (me) => {
        const c = here(), yaw = me.yaw, g = off(yaw, 1.7, c);
        if (last) { bang(front(c, yaw, 1.7, 1.1), 4, C, H, 16); crush(g, n.wide * 0.72, C, H, 1.5); flash(C, 0.3, 0.12); F.slow(0.35, 0.07); if (n.twin) around8(g, n.wide * 0.75, few(4), yaw, (b, a, q) => rise(b, a, 1.5, q % 2 ? H : C, 0.14, 0.25)); }
        else { F.fx('crescent', front(c, yaw, 1.4, 0.8, s * 0.8), yaw - s * 0.9, { long: 1.6, secs: 0.26, color: i % 2 ? H : C, size: n.wide * 0.75 }); dust(g, 6, 1.3); F.shake(0.018); F.snd('palm', { gain: 0.65, rate: 0.9 }); }
        smite(inFan(c, n.wide, 1.3, yaw), k, last ? { big: true, fling: 1.6, from: c, mark: 2.4, color: C } : { big: true, clip: side(i), push: 0.4, a: yaw - s * 1.3, mark: 1.8, color: C });
      });
    }
    return n.hits * gap + 0.3;
  }

  // 십붕격: 한 걸음씩 나아가며 좌우 주먹을 열 번 꽂아요. 갈수록 주먹이 커지고 마지막은 앞을 다 날려 버려요. count는 마지막에 나가는 큰 주먹의 수
  function fiRush(f, n, p) {
    const C = ink(n), H = hot(), k = pow(n, p), N = n.hits, gap = 0.09, lead = 0.12; face(f, n.r + 1.5); load(lead, H); load(lead, H, true); F.snd('roar', { gain: 0.35, rate: 1.3 });
    for (let i = 0; i < N; i++) {
      const last = i === N - 1, u = i / Math.max(1, N - 1), t0 = i * gap + (last ? 0.12 : 0);
      when(t0, (me) => { const o = face(f, n.r + 1.5); close(o, 1.2, 0.5); if (last) me.fig.play('upper', { wind: lead, hold: 0.24 }); else jab(i, Math.min(lead, 0.07), 0); });
      when(t0 + lead, (me) => {
        const c = here(), yaw = me.yaw, s = i % 2 ? -1 : 1, A = i % 2 ? H : C;
        if (last) { const m = n.count || 1; bang(front(c, yaw, 1.4, 1.1), 4.2, C, H, 16); for (let q = 0; q < m; q++) punch(front(c, yaw, 0.6, 1.2, (q - (m - 1) / 2) * 1.2), yaw + (q - (m - 1) / 2) * 0.24, 2.3, n.long * 1.3, q % 2 ? H : C, 0.22, 0.2); crush(off(yaw, 1.6, c), n.wide * 0.75, C, H, 1.5); push3(c, yaw, n.long, n.wide * 1.1, C, H, 3); flash(H, 0.3, 0.1); F.slow(0.3, 0.08); squash(0.8); }
        else { punch(front(c, yaw, 0.5, 0.75 + (i % 3) * 0.35, s * (0.2 + u * 0.4)), yaw, 0.8 + u * 0.7, 1.6 + u * 1.4, A, 0.11, 0.05); if (i % 2 === 0) bang(front(c, yaw, 1.3, 1, s * 0.3), 1.6 + u * 1.2, A, H, 5); if (i % 3 === 2) { ringAt(off(yaw, 1, c), A, 2 + u * 2, 0.26); dust(off(yaw, 0.6, c), 4, 1); } F.shake(0.007 + u * 0.007); F.snd('palm', { gain: 0.35 + u * 0.3, rate: 1.3 - u * 0.3 }); }
        smite(last ? inFan(c, n.long + 0.8, 1.1, yaw) : inFan(c, n.wide, 1, yaw), k, { big: last || i % 3 === 2, clip: side(i), fling: last ? 1.9 : 0, push: last ? 0 : 0.12, a: yaw, from: c, color: C });
      });
    }
    return N * gap + 0.42;
  }

  // 답산진: 발을 높이 들어 땅을 찍어요. 울림에 적이 튀어 올랐다가 기절해요. count는 퍼지는 울림의 수
  function fiStomp(f, n, p) {
    const C = ink(n), H = hot(), R = n.wide, lead = 0.26, N = n.count || 1; close(face(f, n.r + 1.2), 1.3, 0.8); F.me.fig.play('stomp', { wind: lead, hold: 0.18 }); F.snd('swing', { gain: 0.6, rate: 0.7 });
    when(lead, () => {
      const c = here(), g = spot(c.x, c.z); crush(g, R * 0.8, C, H, 1); stones(at(c.x, c.y + 0.2, c.z), 8, 1.4); squash(0.9); F.snd('quake', { gain: 0.6, rate: 1.1 });
      for (let i = 0; i < N; i++) when(0.05 + i * 0.14, () => { ringAt(g, i % 2 ? H : C, R * (2.1 + i * 0.5), 0.42); around8(g, R * (0.72 + i * 0.3), few(6), i * 0.5, (b) => dust(b, 3, 1.1)); if (i) { F.shake(0.018); F.snd('boom', { gain: 0.35, rate: 1.2 }); } });
      lift(smite(inRing(c, R + 0.2), pow(n, p), { big: true, stun: n.stun, mark: 1.6, color: C }), 0.7, 0.34);
    });
    return lead + 0.24;
  }

  // 회쇄각: 등을 돌리며 뒤꿈치로 한 바퀴, 더 크게 또 한 바퀴. 발끝을 따라 기운이 번지고 적이 바깥으로 날아가요. twin이면 끝에 주먹이 사방으로 뻗어요
  function fiKick(f, n, p) {
    const C = ink(n), H = hot(), k = pow(n, p), gap = 0.32, lead = 0.2; close(face(f, n.r + 1.2), 1.4, 0.8);
    for (let i = 0; i < n.hits; i++) {
      const last = i === n.hits - 1, R = n.wide * (last ? 1 : 0.84), A = i % 2 ? H : C, m = few(6);
      when(i * gap, (me) => { me.fig.play('spin', { wind: lead, hold: last ? 0.16 : 0 }); F.snd('swingBig', { gain: 0.6 + i * 0.15, rate: 0.95 - i * 0.12 }); });
      when(i * gap + lead * 0.45, (me) => { const a0 = me.yaw + 2.2; for (let q = 0; q < m; q++) when(q * 0.022, () => { const a = a0 - (q * TAU) / m, c = here(); F.fx('crescent', front(c, a, R * 0.45, 0.85 + i * 0.15), a, { long: R * 0.5, secs: 0.24, color: q % 2 ? H : C, size: 1.5 + i * 0.5 }); dust(off(a, R * 0.7, c), 2, 1); }); });
      when(i * gap + lead, (me) => {
        const c = here(); ringAt(c, A, R * 2.1, 0.36); halo(at(c.x, c.y + 0.9, c.z), H, R * 0.9, 0.24); if (last) { rubble(spot(c.x, c.z), C, 0.25); ringAt(c, H, R * 2.7, 0.44); if (n.twin) around8(c, 0.9, few(6), me.yaw, (b, a, q) => punch(at(b.x, b.y + 0.9, b.z), a, 1.3, R, q % 2 ? H : C, 0.2, 0.12)); }
        smite(inRing(c, R + 0.2), k, { big: last, clip: side(i), fling: last ? 1.6 : 0.15, mark: 1.5 + i * 0.4, color: C }); F.shake(0.014 + i * 0.012); F.snd('palm', { gain: 0.55 + i * 0.15, rate: 0.95 }); if (last) F.snd('boom', { gain: 0.45, rate: 1.15 });
      });
    }
    return n.hits * gap + 0.1;
  }

  // 기암붕: 땅을 찍으면 적들의 발밑에서 바위 주먹이 차례로 솟아 적을 퍼 올려요. tall은 주먹의 크기
  function fiRocks(f, n, p) {
    const C = ink(n), H = hot(), k = pow(n, p), S = n.tall || 1.9, R = 1.5 + S * 0.6, lead = 0.24, gap = 0.15, shaken = new Set(); face(f, n.r + 1.5); F.me.fig.play('stomp', { wind: lead, hold: 0.3 }); F.snd('swing', { gain: 0.6, rate: 0.7 });
    when(lead, () => { const g = spot(F.me.x, F.me.z); seal(g, n.wide * 0.6, C, 0.9); ringAt(g, H, n.wide * 1.7, 0.45); dust(g, 9, 1.4); F.shake(0.022); F.snd('quake', { gain: 0.6, rate: 1 }); around8(g, n.wide * 0.8, few(4), rnd(TAU), (b) => stones(at(b.x, b.y + 0.2, b.z), 5, 1.4)); });
    for (let i = 0; i < n.hits; i++) when(lead + 0.08 + i * gap, () => {
      const list = near(n.wide + 1, 8, f), o = list.length ? list[i % list.length] : null, g = o ? spot(o.x, o.z) : off(rnd(TAU), rnd(1.4, n.wide * 0.8)), A = i % 2 ? H : C, last = i === n.hits - 1;
      rise(g, F.toward(F.me, g), S * (1 + i * 0.08), A, 0.13, 0.32); rubble(g, A, 0.25); stones(at(g.x, g.y + 0.3, g.z), 7, 1.7); halo(at(g.x, g.y + S * 0.7, g.z), H, S * 1.1, 0.24); dust(g, 6, 1.3); F.shake(0.016 + i * 0.004); F.snd('boom', { gain: 0.42 + i * 0.07, rate: 1.25 - i * 0.07 });
      lift(smite(inRing(g, R), k, { big: true, clip: side(i), stun: last ? n.stun : 0, fling: last ? 0.8 : 0.1, from: g, color: C, seen: last ? shaken : null }), 1.1, 0.34);
      if (last) { ringAt(g, C, n.wide * 1.8, 0.4); smite(inRing(F.me, n.wide), k * 0.1, { soft: true, seen: shaken, stun: n.stun, color: C }); } // 마지막 울림에 둘레가 다 기절해요
    });
    return lead + n.hits * gap + 0.14;
  }

  // 낙암진: 하늘을 보고 주먹을 치켜들면 큰 주먹이 둘레를 빙 돌며 내리꽂혀요. tall은 주먹의 크기
  function fiHail(f, n, p) {
    const C = ink(n), H = hot(), k = pow(n, p), N = n.hits, S = n.tall || 1.8, R = 1.3 + S * 0.7, lead = 0.26, gap = 0.12, drop = 0.24, a0 = rnd(TAU); face(f, n.r + 1.5); F.me.fig.play('cheer', { wind: 0.18, hold: 0.7 }); F.snd('roar', { gain: 0.5, rate: 0.95 }); gather(F.me.fig.hand, lead, H, 5); ringAt(F.me, C, n.wide * 1.9, 0.5);
    for (let i = 0; i < N; i++) when(lead + i * gap, () => {
      const list = near(n.wide, 9, f), o = list.length && (i % 3 < 2 || list.length < 3) ? list[i % list.length] : null, g = o ? spot(o.x + rnd(-0.3, 0.3), o.z + rnd(-0.3, 0.3)) : off(a0 + i * 0.7, n.wide * (0.45 + 0.4 * ((i % 3) / 2))), A = i % 2 ? H : C, last = i === N - 1, s = S * (last ? 1.5 : rnd(0.9, 1.1)); // 적이 많으면 셋에 하나는 빈 둘레를 돌며 떨어져요
      fall(g, F.me.yaw, s, A, drop, 0.18); ringAt(g, A, R * 1.3, drop); if (i % 3 === 0) F.snd('swing', { gain: 0.3, rate: 0.6 });
      when(drop, () => { F.fx('impact', at(g.x, g.y + 0.5, g.z), { color: H, size: s * 1.3 }); ringAt(g, A, R * 2, 0.3); dust(g, 5, 1.2); if (i % 2 === 0) stones(at(g.x, g.y + 0.2, g.z), 5, 1.5); if (last) crush(g, R * 1.4, C, H, 1.3); else { F.shake(0.013); F.snd('boom', { gain: 0.4, rate: rnd(1.15, 1.35) }); } smite(inRing(g, last ? R * 1.4 : R), k, { big: i % 3 === 0 || last, clip: side(i), fling: last ? 1.3 : 0.12, from: g, color: C }); });
    });
    return lead + 0.62;
  }

  // 붕지진: 두 주먹으로 땅을 갈라요. 갈라진 땅이 몇 초 동안 들썩이며 그 위의 적을 치고 느리게 해요. 끝에는 땅이 통째로 솟구쳐요. count는 한 번에 들썩이는 자리의 수
  function fiFault(f, n, p) {
    const C = ink(n), H = hot(), k = pow(n, p), R = n.wide, N = n.hits, gap = n.secs / N, lead = 0.34; face(f, n.r + 1.5); F.me.fig.play('overhead', { wind: lead, hold: 0.32 }); F.snd('swingBig', { gain: 0.75, rate: 0.7 }); load(lead, H); load(lead, H, true); stopOf('fault');
    when(lead, (me) => {
      const g = pack(f, Math.min(3, n.r), 3); let i = 0; seal(g, R, C, n.secs + 0.3); seal(g, R * 0.55, H, n.secs * 0.6); crush(at(me.x + (g.x - me.x) * 0.4, me.y, me.z + (g.z - me.z) * 0.4), R * 0.5, C, H, 1.6); squash(0.8);
      halt.fault = F.run(n.secs, (t) => {
        if (!F.ok() || i >= N || t < i * gap + 0.1) return; const s = i++, end = i === N, m = Math.min(n.count || 2, view.low ? 2 : 5), A = s % 2 ? H : C;
        for (let q = 0; q < m; q++) { const b = off(rnd(TAU), R * Math.sqrt(rnd(0.05, 0.85)), g); F.fx('splash', b, { color: A, size: rnd(1.1, 1.7), secs: 0.4 }); stones(at(b.x, b.y + 0.15, b.z), 4, 1.7); if (q === 0) dust(b, 5, 1.3); if (s % 4 === 2 && q < 2) rise(b, rnd(TAU), 1.3, A, 0.12, 0.14); }
        if (s % 2 === 0) ringAt(g, A, R * (1.3 + 0.7 * ((s / 2) % 2)), 0.45); F.shake(0.009); if (s % 2) F.snd('quake', { gain: 0.3, rate: rnd(1, 1.2) });
        if (end) { crush(g, R * 0.85, C, H, 1.8); around8(g, R * 0.6, few(6), rnd(TAU), (b, a, q) => rise(b, a, 1.9, q % 2 ? H : C, 0.14, 0.3)); }
        const list = smite(inRing(g, R + 0.2), k, { soft: !end && s % 3 > 0, big: end, clip: side(s), fling: end ? 1 : 0, from: g, color: C }); for (const e of list) if (live(e)) e.cold = Math.max(e.cold || 0, 0.7); if (end) lift(list, 1.2, 0.36); else if (s % 3 === 0) lift(list, 0.35, 0.22);
      });
    });
    return lead + 0.3;
  }

  // 적쇄파: 기운을 몸 안에 눌러 담았다가 네 번 터뜨려요. 터질 때마다 더 멀리 퍼지고 마지막은 하늘까지 솟아요. count는 뻗어 나가는 갈래의 수
  function fiBlast(f, n, p) {
    const C = ink(n), H = hot(), k = pow(n, p), N = n.hits, R = n.wide, lead = 0.42, gap = 0.26, me0 = F.me; face(f, n.r + 1.5); me0.fig.play('taunt', { wind: 0.2, hold: lead }); F.snd('whirl', { gain: 0.7, rate: 0.65 }); gather(me0.fig.chest, lead * 0.9, C, 8, 3.4); F.fx('vortex', spot(me0.x, me0.z), { r: R * 0.6, secs: lead, color: C, turns: -2 }); flash(C, 0.4, lead); when(lead - 0.12, (me) => me.fig.play('cheer', { wind: 0.12, hold: N * gap }));
    for (let i = 0; i < N; i++) when(lead + i * gap, () => {
      const last = i === N - 1, u = (i + 1) / N, r = R * lerp(0.5, 1, u), c = here(), g = spot(c.x, c.z), A = i % 2 ? H : C, m = few(n.count || 8), a0 = i * 0.4;
      for (let q = 0; q < m; q++) { const a = a0 + (q * TAU) / m; F.fx('crescent', front(c, a, 0.5, 0.7 + (q % 2) * 0.3), a, { long: r * 0.9, secs: 0.3, color: q % 2 ? H : C, size: r * 0.42 }); }
      F.fx('splash', g, { color: A, size: r * 1.1, secs: 0.5 }); ringAt(g, A, r * 2.2, 0.42); halo(at(c.x, c.y + 1, c.z), H, r * 0.9, 0.3); smoke(at(c.x, c.y + 0.8, c.z), 5 + i * 2, C); F.shake(0.026 + i * 0.01); F.snd('boom', { gain: 0.6 + i * 0.12, rate: 1.2 - i * 0.12 });
      if (last) { crush(g, r * 0.7, C, H, 2.2); F.fx('burst', g, { color: C, size: r * 0.9, secs: 0.8 }); F.fx('petals', g, { n: 24, r: r * 0.8, secs: 1.1, color: H }); flash(H, 0.5, 0.18); F.slow(0.3, 0.1); }
      smite(inRing(c, r + 0.3), k, { big: true, clip: side(i), fling: last ? 1.8 : 0.1, mark: 1.8 + i * 0.3, color: C });
    });
    return lead + N * gap + 0.12;
  }

  // 추산붕: 커다란 기운 주먹을 앞세우고 내달려요. 걸린 적은 다 같이 밀려가다가 벽에 부딪힌 것처럼 한꺼번에 터져요
  function fiDrive(f, n, p) {
    const C = ink(n), H = hot(), k = pow(n, p), W = n.wide, lead = 0.14, me0 = F.me, o = face(f, n.r + 1.5), yaw = me0.yaw, sx = Math.sin(yaw), cz = Math.cos(yaw), far = clamp(o ? F.gapOf(o, me0) + 1.6 : n.long, 2.8, n.long), secs = 0.16 + far * 0.03, c0 = here(), seen = new Set(), held = []; let mark = 0.6;
    me0.fig.play('jabR', { wind: lead, hold: secs + 0.05 }); load(lead, H); F.snd('swingBig', { gain: 0.8, rate: 0.78 }); dust(c0, 9, 1.4); ringAt(c0, H, 2.2, 0.26);
    when(lead, () => {
      punch(front(c0, yaw, 1.1, 1), yaw, W * 1.05, far, C, secs, 0.1); F.snd('whirl', { gain: 0.55, rate: 0.85 });
      dash(yaw, far, secs, (me, dx, dz) => {
        const u = (me.x - c0.x) * sx + (me.z - c0.z) * cz; if (u > mark) { mark = u + 1; ghost(H, 0.24); for (const s of view.low ? [0] : [-0.5, 0.5]) dust(spot(me.x + cz * s * W, me.z - sx * s * W), 3, 1.2); if (n.twin && !view.low) rise(off(yaw + (mark % 2 > 1 ? 1 : -1) * 1.571, W * 0.8), yaw, 1.4, C, 0.12, 0.3); }
        for (const e of held) if (live(e)) F.slide(e, dx * (e.big || e.rich ? 0.6 : 1), dz * (e.big || e.rich ? 0.6 : 1)); // 걸린 적은 같이 밀려가요
        for (const e of smite(inLane(c0, yaw, u + 1.1, W, u - 0.6), k, { seen, big: true, push: 0.2, a: yaw, mark: 1.8, color: C })) if (!e.boss) held.push(e);
      }, (me) => {
        const c = here(), g = off(yaw, 1.5, c), wall = front(c, yaw, 2, 1.1); me.fig.play('palm', { wind: 0.05, hold: 0.26 }); bang(front(c, yaw, 1.4, 1.1), 3.6, C, H, 14); halo(wall, C, 4.4, 0.36); crush(g, 1.6 + W * 0.45, C, H, 1.4); stones(wall, 12, 2); smoke(wall, 7); squash(0.7);
        for (const s of view.low ? [0] : [-0.7, 0, 0.7]) F.fx('crescent', front(c, yaw, 1, 0.8), yaw + s, { long: 2.6, secs: 0.3, color: s ? H : C, size: 1.9 });
        smite((e) => seen.has(e) || inFan(c, 2.6 + W * 0.4, 1.25, yaw)(e), k, { big: true, fling: 1.8, from: c, color: C });
      });
    });
    return lead + secs + 0.26;
  }

  // 척암격: 둘레의 적을 움켜쥐듯 끌어당겨 머리 위로 들었다가 땅에 메쳐요
  function fiToss(f, n, p) {
    const C = ink(n), H = hot(), k = pow(n, p), R = n.wide, me0 = F.me; face(f, n.r + 1.5); me0.fig.play('taunt', { wind: 0.14, hold: 0.14 }); F.snd('whirl', { gain: 0.8, rate: 0.7 }); F.fx('vortex', spot(me0.x, me0.z), { r: R, secs: 0.45, color: C, turns: -1.5 }); ringAt(me0, H, R * 2, 0.4); let list = [];
    when(0.16, (me) => {
      list = smite(inRing(here(), R), k, { soft: true, mark: 1.3, color: C }).filter(live); const m = few(6), g = off(me.yaw, 1.3); list.forEach((e, i) => { if (i < m) F.fx('flow', mid(e), i % 2 ? me.fig.palm : me.fig.hand, { n: 5, color: i % 2 ? H : C, secs: 0.24 }); });
      for (const e of list) if (!e.boss) { const d = F.gapOf(e, g), v = d > 0.9 ? ((d - 0.9) / d) * (e.big || e.rich ? 0.5 : 1) : 0; F.shove(e, (g.x - e.x) * v, (g.z - e.z) * v); }
    });
    when(0.36, (me) => { me.fig.play('overhead', { wind: 0.36, hold: 0.32 }); F.snd('swingBig', { gain: 0.8, rate: 0.72 }); lift(list, 1.9, 0.4, true); const g = off(me.yaw, 1.3); halo(at(g.x, g.y + 2, g.z), H, 2.4, 0.4); load(0.36, H); load(0.36, H, true); if (n.count) around8(g, R * 0.7, few(n.count), me.yaw, (b, a, i) => when(0.2 + i * 0.03, () => fall(b, a, 1.7, i % 2 ? H : C, 0.16, 0.25))); });
    when(0.74, (me) => {
      const c = here(), g = off(me.yaw, 1.3, c); bang(at(g.x, g.y + 0.6, g.z), 3.6, C, H, 14); crush(g, 2.4 + R * 0.12, C, H, 1.5); push3(c, me.yaw, 2.4, 3, C, H, 2); squash(0.8); F.slow(0.4, 0.06);
      smite((e) => F.gapOf(e, g) < R * 0.72 || F.gapOf(e, c) < 2.4, k, { big: true, stun: n.stun, fling: 0.7, from: g, color: C });
    });
    return 1;
  }

  // 진산후: 땅이 울리는 함성을 질러 강해져요. 함성을 들은 적은 잠깐 굳어요. wave가 있으면 기본 공격마다 기운 주먹이 날아가요
  function fiShout(f, n, p) {
    const C = ink(n), H = hot(), R = n.wide, me0 = F.me, c = here(), mine = n.wave ? { long: 3.4 + n.wave, wide: 1.5, size: 1.1 + n.wave * 0.2 } : null; let next = 0.4;
    me0.fig.play('cheer', { wind: 0.16, hold: 0.4 }); F.snd('roar', { gain: 0.9, rate: 0.85 }); flash(C, 0.35, 0.35); F.fx('burst', spot(c.x, c.z), { color: H, size: 3.6, secs: 0.8 }); seal(spot(c.x, c.z), R * 0.6, C, 1); squash(0.6);
    for (let i = 0; i < 4; i++) when(0.12 + i * 0.09, () => { halo(at(c.x, c.y + 1.4, c.z), i % 2 ? H : C, 1.6 + i * 1.5, 0.36); ringAt(c, i % 2 ? C : H, R * (0.8 + i * 0.45), 0.4); F.shake(0.014); if (i % 2 === 0) around8(c, R * (0.4 + i * 0.2), few(5), i, (b) => dust(b, 3, 1.2)); }); // 입에서 퍼지는 울림
    when(0.2, () => smite(inRing(c, R), n.roar * (p || 1), { soft: true, stun: 0.6, fling: 0.4, color: C }));
    F.buff({ secs: n.secs, atk: (n.atk || 0) * (p || 1), haste: n.haste || 0, darts: 0, cut: n.cut || 0, tox: 0, color: C }); stopOf('shout'); fury = mine;
    halt.shout = F.run(n.secs, (t) => { if (!F.ok() || t < next) return; next += 0.6; const g = here(); F.fx('splash', spot(g.x, g.z), { color: C, size: 1.5, secs: 0.4 }); sparks(at(g.x, g.y + 1.1, g.z), 5, H, 0.7); if (mine) { load(0.3, H); load(0.3, H, true); } }, () => { if (fury === mine) fury = null; }); // 몸에서 기운이 피어올라요
    return 0.42;
  }

  // 부암쇄: 올려쳐서 띄운 적을 떨어지지 않게 두들기다가, 마지막에 땅으로 내리꽂아요. tall은 띄우는 높이
  function fiJuggle(f, n, p) {
    const C = ink(n), H = hot(), k = pow(n, p), N = n.hits, h = n.tall || 1.7, lead = 0.18, gap = 0.085, end = lead + (N - 2) * gap + 0.26; let g = null, list = []; const o = face(f, n.r + 1.5); close(o, 1.15, 1.6); F.me.fig.play('upper', { wind: lead, hold: 0.06 }); F.snd('swingBig', { gain: 0.7, rate: 0.95 }); load(lead, H);
    const inside = (e) => !!g && F.gapOf(e, g) < n.wide + 0.3;
    when(lead, (me) => {
      const e = live(o) ? o : F.closest(3.5); g = e ? spot(e.x, e.z) : off(me.yaw, 1.3); rise(g, me.yaw, 1.8, C, 0.12, 0.2); bang(at(g.x, g.y + 1.2, g.z), 2.8, C, H, 12); ringAt(g, H, n.wide * 2, 0.36); dust(g, 9, 1.3); F.shake(0.022); F.snd('boom', { gain: 0.45, rate: 1.2 });
      list = smite(inside, k, { big: true, color: C }).filter(live); for (const q of list) if (!q.boss) { const d = F.gapOf(q, g), v = d > 0.8 ? ((d - 0.8) / d) * (q.big || q.rich ? 0.4 : 0.8) : 0; F.shove(q, (g.x - q.x) * v, (g.z - q.z) * v); } lift(list, h, end - lead, true); // 한데 모아 띄워요
    });
    for (let i = 1; i < N - 1; i++) when(lead + 0.08 + i * gap, (me) => {
      if (!g) return; me.yaw = F.toward(me, g); jab(i, 0.05, 0); const a = rnd(TAU), A = i % 2 ? H : C, y = 0.5 + h * rnd(0.5, 1), b = at(g.x + Math.sin(a) * 0.9, g.y + y, g.z + Math.cos(a) * 0.9); punch(b, a + Math.PI, 0.9 + (n.twin ? 0.4 : 0), 1.3, A, 0.1, 0.05); if (i % 2) bang(at(g.x, g.y + y, g.z), 1.9, A, H, 5); if (n.twin && i % 2 === 0) punch(at(g.x - Math.sin(a) * 1.1, g.y + y, g.z - Math.cos(a) * 1.1), a, 1.3, 1.5, H, 0.1, 0.05); // 떠 있는 적의 사방에서 주먹이 꽂혀요
      smite(inside, k, { big: i % 4 === 3, clip: side(i), soft: i % 2 === 0, color: C }); F.shake(0.008); F.snd('palm', { gain: 0.38, rate: 1.1 + i * 0.03 });
    });
    when(end - 0.2, (me) => { me.fig.play('overhead', { wind: 0.2, hold: 0.28 }); F.snd('swingBig', { gain: 0.75, rate: 0.75 }); if (g) fall(g, me.yaw, 2.6 + (n.twin ? 0.9 : 0), C, 0.2, 0.3); });
    when(end, () => { if (!g) return; crush(g, n.wide * 0.9, C, H, 1.6); squash(0.8); F.slow(0.35, 0.07); smite((e) => inside(e) || F.gapOf(e, g) < n.wide + 0.6, k, { big: true, fling: 1.4, from: g, color: C }); });
    return end + 0.24;
  }

  // 철암신: 두 주먹을 맞부딪혀 몸을 쇠처럼 굳혀요. 강해지고 덜 아프고, 몸에서 나는 쇳소리에 곁의 적이 밀려나요
  function fiIron(f, n, p) {
    const C = ink(n), H = hot(), R = n.wide, me0 = F.me, c = here(), q0 = n.pulse * (p || 1); let next = 0.9, i = 0;
    me0.fig.play('block', { wind: 0.12, hold: 0.36 }); F.snd('gong', { gain: 0.6, rate: 1.1 }); F.snd('hitBig', { gain: 0.5, rate: 0.7 }); bang(front(c, me0.yaw, 0.5, 1.15), 2.6, H, C, 14); F.fx('burst', spot(c.x, c.z), { color: H, size: 3.8, secs: 0.8 }); ringAt(c, C, R * 2.2, 0.45); flash(H, 0.35, 0.25); squash(0.7);
    around8(c, 1.5, few(6), me0.yaw, (b, a, q) => { rise(b, a, 1.1, q % 2 ? H : C, 0.14, 0.35); stones(at(b.x, b.y + 0.2, b.z), 3, 1.2); }); // 바위가 몸을 감싸듯 솟아요
    F.buff({ secs: n.secs, atk: (n.atk || 0) * (p || 1), haste: n.haste || 0, darts: 0, cut: n.cut || 0, tox: 0, color: H }); stopOf('iron'); stopOf('orb'); const orb = F.fx('orbit', me0, { kind: 'orb', n: n.count || 3, r: 1.15, y: 1, secs: n.secs, color: H, size: 0.5, spin: 3 }); halt.orb = () => { if (orb && orb.stop) orb.stop(); };
    halt.iron = F.run(n.secs, (t) => {
      if (!F.ok() || t < next) return; next += 0.9; const g = here(), hot1 = i++ % 2; halo(at(g.x, g.y + 1, g.z), hot1 ? C : H, 2.2, 0.32); ringAt(g, hot1 ? H : C, R * 2, 0.4); F.fx('glint', F.me.fig.chest, { secs: 0.35, size: 0.9, color: H });
      if (n.count && i % 2) around8(g, R * 0.75, few(4), rnd(TAU), (b, a, q) => rise(b, a, 1.2, q % 2 ? H : C, 0.12, 0.2)); const list = smite(inRing(g, R), q0, { soft: true, fling: 0.35, from: g, color: C }); if (list.length) F.snd('hit', { gain: 0.3, rate: 0.7 });
    }, () => stopOf('orb'));
    return 0.46;
  }

  // 일점쇄: 가장 센 적의 급소를 노려보다가 한 걸음에 파고들어 딱 한 번 쳐요. 힘이 등 뒤로 뚫고 나가고, 맞은 적은 한동안 더 아파해요
  function fiPoint(f, n, p) {
    const C = ink(n), H = hot(), k = pow(n, p), me0 = F.me, aim = 0.4, step = 0.1, lead = aim + step; let o = null, best = -1; for (const e of near(n.r + 1.5, 99, f)) { const v = (e.boss ? 1e15 : 0) + e.hp; if (v > best) { best = v; o = e; } } if (!o) return 0.1;
    me0.yaw = F.toward(me0, o); me0.fig.play('jabR', { wind: lead, hold: 0.42 }); F.fx('seal', spot(o.x, o.z), { kind: 'aim', r: 1.5, secs: lead + 0.15, color: H, spin: 2.4 }); F.fx('glint', o.fig.chest || mid(o), { secs: lead, size: 1, color: C }); gather(me0.fig.hand, aim, H, 7); load(lead, C); F.snd('drum', { gain: 0.6 }); F.snd('cue', { gain: 0.5, rate: 0.8 }); F.slow(0.5, 0.16); flash(C, 0.4, lead);
    when(aim, () => { if (!live(o)) return; const me = F.me, yaw = me.yaw = F.toward(me, o), far = Math.max(0.05, F.gapOf(o, me) - 1.05), m = few(4), c = here(); for (let i = 0; i < m; i++) F.fx('shade', off(yaw, (far * i) / m, c, 0), yaw, { secs: 0.3 + i * 0.05, color: i % 2 ? H : C }); F.snd('swingBig', { gain: 0.8, rate: 1.1 }); dash(yaw, far, step, null, () => {}); });
    when(lead + 0.02, (me) => {
      const e = live(o) ? o : F.closest(3), yaw = me.yaw = e ? F.toward(me, e) : me.yaw, c = here(), b = e ? mid(e, 0.65) : front(c, yaw, 1.2, 1.1), g = e ? spot(e.x, e.z) : off(yaw, 1.2, c); F.slow(0.15, 0.16); flash(H, 0.6, 0.16); F.shake(0.05); squash(0.6);
      F.fx('impact', b, { color: H, size: 5.6, secs: 0.34 }); F.fx('impact', b, { color: '#ffffff', size: 2.6, secs: 0.22 }); for (let i = 0; i < 3; i++) when(i * 0.05, () => halo(front(b, yaw, 0.4 + i * 1.1, 0), i % 2 ? H : C, 2 + i * 1.3, 0.34)); // 등 뒤로 뚫고 나가는 고리
      F.fx('lance', b, front(b, yaw, n.long, 0), { color: C, size: 1.6 + n.wide * 0.2, secs: 0.14 }); F.fx('crescent', at(b.x, g.y + 0.8, b.z), yaw, { long: n.long, secs: 0.32, color: H, size: n.wide }); sparks(b, 20, H, 2); rubble(g, C, 0.5); seal(g, 2.2, C, 1); dust(off(yaw, 1, g), 10, 1.6); F.snd('hitBig', { gain: 1, rate: 0.7 }); F.snd('boom', { gain: 0.9, rate: 0.85 }); F.snd('crack', { gain: 0.7, rate: 0.8 });
      if (n.twin) for (const s of [-1, 1]) punch(front(c, yaw, 0.8, 1.1, s * 0.9), yaw - s * 0.05, 2.2, n.long * 0.8, s > 0 ? C : H, 0.2, 0.2);
      if (e) { F.strike(e, F.roll(k), { main: true, big: true, clip: 'slashR', color: C, open: n.open || 0, openK: n.openK || 0, blunt: true }); if (live(e) && !e.boss) F.shove(e, Math.sin(yaw) * 1.6, Math.cos(yaw) * 1.6); }
      const lane = inLane(c, yaw, n.long + 1, n.wide); smite((q) => q !== e && (lane(q) || F.gapOf(q, g) < n.wide * 0.8), k * (n.more || 0.35), { big: true, push: 1.4, a: yaw, open: n.open || 0, openK: (n.openK || 0) * 0.5, color: H });
    });
    return lead + 0.5;
  }

  // 난쇄권: 제자리에서 숨 쉴 틈 없이 두들겨요. 잔상과 함께 주먹이 벽처럼 쏟아지고, 마지막 한 방에 다 날아가요. tall은 마지막 주먹의 크기
  function fiBarrage(f, n, p) {
    const C = ink(n), H = hot(), k = pow(n, p), N = n.hits, R = n.wide, lead = 0.14, gap = 0.075, end = lead + (N - 1) * gap + 0.26, S = n.tall || 2; close(face(f, n.r + 1.5), 1.2, 1.2); load(lead, H); load(lead, H, true); flash(C, 0.28, end); F.snd('roar', { gain: 0.45, rate: 1.2 });
    for (let i = 0; i < N - 1; i++) when(lead + i * gap, (me) => {
      const o = face(f, n.r + 1.5); if (o && i % 3 === 0) close(o, 1.2, 0.5); jab(i, 0.05, 0); const c = here(), yaw = me.yaw, u = i / N, A = i % 2 ? H : C, col = ((i * 2) % 5) - 2, row = i % 3; // 다섯 줄 세 층으로 벽을 채워요
      punch(front(c, yaw, 0.55, 0.55 + row * 0.45, col * 0.36), yaw, 0.75 + u * 0.35, R * 0.62, A, 0.1, 0.06); if (n.twin) punch(front(c, yaw, 0.5, 1.45 - row * 0.4, -col * 0.55), yaw - col * 0.12, 0.95, R * 0.8, A === C ? H : C, 0.12, 0.05); if (i % 2 === 0) F.fx('impact', front(c, yaw, 1.4, 0.6 + row * 0.4, col * 0.3), { color: H, size: 1.4 + u, secs: 0.18 }); if (i % 4 === 1) { ghost(A, 0.26, 0.1, i % 8 === 1 ? 0.6 : -0.6); ringAt(off(yaw, 1.1, c), A, R * (0.7 + u * 0.6), 0.28); }
      smite(inFan(c, R, 1, yaw), k, { soft: i % 3 > 0, big: i % 5 === 4, clip: side(i), color: C }); F.shake(0.005 + u * 0.006); if (i % 2 === 0) F.snd('palm', { gain: 0.34 + u * 0.2, rate: 1.25 + (i % 3) * 0.08 });
    });
    when(end - 0.2, (me) => { face(f, n.r + 1.5); me.fig.play('jabR', { wind: 0.2, hold: 0.32 }); load(0.2, C); gather(me.fig.hand, 0.18, H, 5); });
    when(end, (me) => {
      const c = here(), yaw = me.yaw, g = off(yaw, 1.4, c); punch(front(c, yaw, 0.6, 1.1), yaw, S, R * 1.3, C, 0.18, 0.25); bang(front(c, yaw, 1.4, 1.1), 2 + S, C, H, 16); crush(g, R * 0.75, C, H, 1.4); push3(c, yaw, R, R, C, H, 3); flash(H, 0.35, 0.12); F.slow(0.3, 0.09); squash(0.7);
      smite(inFan(c, R + 0.8, 1.2, yaw), k, { big: true, fling: 2, from: c, color: C });
    });
    return end + 0.26;
  }

  // 강암붕: 높이 뛰어올라 두 주먹으로 땅을 찍어요. 찍은 자리에서 울림이 두 번 더 번지고, 그때마다 바위 주먹이 빙 둘러 솟아요. count는 솟는 주먹의 수, tall은 그 크기
  function fiDive(f, n, p) {
    const C = ink(n), H = hot(), k = pow(n, p), R = n.wide, air = 0.56, me0 = F.me; face(f, n.r + 1.5); const q0 = pack(f, n.r, 2.8), d = F.gapOf(q0, me0), v = d > 0.7 ? (d - 0.7) / d : 0, c0 = here(); me0.yaw = d > 0.2 ? F.toward(me0, q0) : me0.yaw;
    me0.fig.play('overhead', { wind: air, hold: 0.46 }); F.snd('swingBig', { gain: 0.8, rate: 0.7 }); dust(c0, 12, 1.5); ringAt(c0, H, 2.8, 0.3); load(air, H); load(air, C, true); ringAt(q0, C, R * 1.4, air); for (let i = 1; i < 4; i++) when(i * 0.12, () => ghost(i % 2 ? H : C, 0.34));
    leap(me0.x + (q0.x - me0.x) * v, me0.z + (q0.z - me0.z) * v, 3.4, air, (me) => {
      const g = off(me.yaw, 0.6); bang(at(g.x, g.y + 0.5, g.z), 4, C, H, 16); crush(g, R * 0.7, C, H, 2); flash(C, 0.4, 0.14); F.slow(0.3, 0.09); squash(1.1); lift(smite(inRing(g, R * 0.8), k, { big: true, fling: 0.2, from: g, color: C }), 0.9, 0.3);
      for (let j = 1; j < n.hits; j++) when(j * 0.26, () => {
        const last = j === n.hits - 1, r = R * (0.5 + (0.4 * j) / (n.hits - 1)), A = j % 2 ? H : C, M = few((n.count || 5) + j), big = sparse(M, 4); around8(g, r, M, me.yaw + j * 0.5, (b, a, i) => { if (big(i)) rise(b, a, (n.tall || 1.8) * (0.85 + j * 0.2), i % 2 ? C : H, 0.13, last ? 0.35 : 0.1); else F.fx('splash', b, { color: i % 2 ? C : H, size: 1.7 + j * 0.3, secs: 0.42 }); dust(b, 3, 1.2); }); ringAt(g, A, r * 2.5, 0.45); seal(g, r, A, 0.7); F.shake(0.028 + j * 0.01); F.snd('boom', { gain: 0.6 + j * 0.12, rate: 1.05 - j * 0.1 }); F.snd('quake', { gain: 0.5, rate: 1 });
        lift(smite(inRing(g, R + 0.2), k, { big: true, clip: side(j), fling: last ? 1.7 : 0.1, from: g, mark: 1.8, color: A }), 0.8, 0.3);
      });
    });
    return air + 0.62;
  }

  // 팔산쇄: 팔방으로 큰 주먹이 한꺼번에 뻗어 나가요. 세 번 뻗을 때마다 비껴 나가고 커져요. count는 갈래의 수, tall은 주먹의 크기
  function fiEight(f, n, p) {
    const C = ink(n), H = hot(), k = pow(n, p), M = n.count || 8, gap = 0.36, lead = 0.24, S = n.tall || 1.6; face(f, n.r + 1.5); if (n.hits > 1) { F.snd('roar', { gain: 0.6, rate: 0.95 }); flash(C, 0.3, n.hits * gap); }
    for (let i = 0; i < n.hits; i++) {
      const last = i === n.hits - 1, u = n.hits > 1 ? i / (n.hits - 1) : 1, A = i % 2 ? H : C, B = i % 2 ? C : H;
      when(i * gap, (me) => { me.fig.play(i % 2 ? 'spin' : 'stomp', { wind: lead, hold: last ? 0.24 : 0 }); F.snd('swingBig', { gain: 0.65, rate: 0.85 - i * 0.05 }); });
      when(i * gap + lead, (me) => {
        const c = here(), g = spot(c.x, c.z), a0 = me.yaw + (i % 2) * (Math.PI / M), long = n.long * lerp(0.75, 1, u), secs = 0.24, seen = new Set(), m = few(M);
        for (let q = 0; q < m; q++) { const a = a0 + (q * TAU) / m; punch(front(c, a, 0.7, 0.95), a, S * lerp(0.8, 1.15, u), long, q % 2 ? B : A, secs, 0.14); }
        ringAt(g, A, long * 2, 0.4); ringAt(g, B, long * 1.2, 0.3); seal(g, 1.6 + u * 1.4, A, 0.7); dust(g, 9, 1.5); squash(0.5); F.shake(0.026 + u * 0.014); F.snd('boom', { gain: 0.6 + u * 0.2, rate: 1.1 - u * 0.15 }); F.snd('palm', { gain: 0.6, rate: 0.9 });
        if (last) { crush(g, 2.8, C, H, 1.5); F.fx('vortex', g, { r: long * 0.8, secs: 0.5, color: C, turns: 1 }); if (n.tip) when(secs, () => around8(c, long, few(6), a0, (b, a, q) => { rise(b, a, S * 1.1, q % 2 ? H : C, 0.12, 0.25); dust(b, 3, 1.2); })); } // tip: 주먹이 닿은 끝마다 바위가 솟아요
        F.run(secs, (t) => { if (F.ok()) smite(inRing(c, 0.9 + long * Math.min(1, t / secs)), k, { seen, big: true, clip: side(i), fling: last ? 1.8 : 0.25, from: c, mark: 1.9, color: A }); });
      });
    }
    return n.hits * gap + 0.22;
  }

  // 이산격: 두 손을 뒤로 당겼다 밀면 집채만 한 주먹이 땅을 갈아엎으며 앞으로 나가요. 걸린 적은 앞으로 밀려가다 끝에서 한꺼번에 터져요. tall은 주먹의 크기
  function fiTide(f, n, p) {
    const C = ink(n), H = hot(), k = pow(n, p), N = n.hits, S = n.tall || 4.4, W = n.wide, L1 = n.long, lead = 0.46, secs = L1 / 13; face(f, n.r + 2); F.me.fig.play('palm', { wind: lead, hold: 0.5 }); F.snd('drum', { gain: 0.6 }); F.snd('whirl', { gain: 0.7, rate: 0.6 }); gather(F.me.fig.hand, lead * 0.9, H, 8, 3.4); load(lead, H); load(lead, C, true); ringAt(F.me, H, 6, lead); flash(C, 0.42, lead + secs * 0.6);
    when(lead, (me) => {
      const c = here(), yaw = me.yaw, cut = new Map(), g0 = off(yaw, 1.2, c); let tick = 0, mark = 1.4, age = 0; punch(front(c, yaw, 0.8, S * 0.42), yaw, S, L1, C, secs, 0.3); F.shake(0.045); F.slow(0.4, 0.08); crush(g0, 2.6, C, H, 1.6); squash(0.8); F.shove(me, -Math.sin(yaw) * 0.4, -Math.cos(yaw) * 0.4); F.snd('roar', { gain: 0.8, rate: 0.75 });
      if (n.twin) for (const s of [-1, 1]) punch(front(c, yaw, 0.4, S * 0.26, s * W * 0.55), yaw, S * 0.55, L1, H, secs * 1.1, 0.25);
      const lane = (t) => inLane(c, yaw, Math.min(L1, (L1 * t) / secs + 1.2), W, Math.max(-0.4, (L1 * t) / secs - 5));
      F.run(secs + 0.24, (t) => {
        if (!F.ok()) return; age = t; const u = 0.8 + (L1 * Math.min(1, t / secs));
        if (u > mark && t < secs) { mark = u + 1.5; const b = off(yaw, u, c), A = Math.round(u) % 2 ? H : C; F.fx('crescent', front(c, yaw, u - 0.6, 0.7), yaw, { long: 1.8, secs: 0.3, color: A, size: W * 1.1 }); dust(b, 6, 1.8); stones(at(b.x, b.y + 0.3, b.z), 5, 1.8); for (const s of view.low ? [1] : [-1, 1]) F.fx('splash', spot(b.x + Math.cos(yaw) * s * W * 0.5, b.z - Math.sin(yaw) * s * W * 0.5), { color: A, size: 1.9, secs: 0.45 }); F.shake(0.018); F.snd('quake', { gain: 0.35, rate: 1.05 }); } // 양옆으로 흙과 기운이 튀어요
        if (t < tick || t > secs + 0.2) return; tick = Math.max(tick + 0.055, t); smite(times(cut, N - 1, lane(t)), k, { big: true, clip: side(Math.round(t * 20)), push: 0.42, a: yaw, color: C });
      }, () => {
        if (!F.ok() || age < secs) return; const g = off(yaw, L1, c); bang(at(g.x, g.y + S * 0.4, g.z), S * 1.3, C, H, 18); crush(g, W * 0.8, C, H, 2.2); flash(H, 0.45, 0.14); for (let j = 1; j < 4; j++) when(j * 0.03, () => { const b = off(yaw, L1 * (1 - j * 0.24), c); ringAt(b, j % 2 ? H : C, W, 0.32); F.fx('splash', b, { color: j % 2 ? C : H, size: 2.4, secs: 0.45 }); });
        smite(inLane(c, yaw, L1 + 1.6, W * 1.15), k, { big: true, fling: 1.6, from: at(g.x - Math.sin(yaw) * 2, g.y, g.z - Math.cos(yaw) * 2), color: H }); // 지나온 땅까지 한꺼번에 터져요
      });
    });
    return lead + secs * 0.7 + 0.2;
  }

  // 만산붕: 발과 주먹으로 번갈아 땅을 부숴요. 다섯 번 칠수록 무너지는 땅이 넓어지고, 마지막에는 산만 한 바위 주먹들이 둘레에 솟아요. count는 마지막에 솟는 주먹의 수, tall은 그 크기
  function fiQuake(f, n, p) {
    const C = ink(n), H = hot(), k = pow(n, p), N = n.hits, R = n.wide, lead = 0.24, gap = 0.36, S = n.tall || 2.4, end = (N - 1) * gap + 0.14; face(f, n.r + 1.5); F.snd('roar', { gain: 0.7, rate: 0.75 }); flash(C, 0.32, end);
    for (let i = 0; i < N; i++) {
      const last = i === N - 1, u = i / Math.max(1, N - 1), t0 = last ? end : i * gap, w = last ? lead + 0.12 : lead;
      when(t0, (me) => { me.fig.play(i % 2 || last ? 'overhead' : 'stomp', { wind: w, hold: last ? 0.42 : 0.02 }); F.snd('swingBig', { gain: 0.6 + u * 0.2, rate: 0.85 - u * 0.2 }); if (last) { load(w, H); load(w, H, true); gather(me.fig.hand, w * 0.9, H, 6, 3); } });
      when(t0 + w, () => {
        const c = here(), g = spot(c.x, c.z), r = R * lerp(0.55, 1, u), A = i % 2 ? H : C, B = i % 2 ? C : H; seal(g, r * 0.95, A, last ? 1.5 : 0.8); ringAt(g, A, r * 2.2, 0.45); ringAt(g, B, r * 1.4, 0.34); if (i % 2 === 0 || last) rubble(g, A, last ? 0.8 : 0.3);
        around8(g, r * 0.62, few(4 + i), i * 0.7, (b, a, q) => { dust(b, 4, 1.4); if (q % 2 === 0) stones(at(b.x, b.y + 0.2, b.z), 4, 1.7 + u * 0.4); else F.fx('splash', b, { color: B, size: 1.6 + u, secs: 0.42 }); }); squash(0.6 + u * 0.5); F.shake(0.03 + u * 0.04); F.snd('quake', { gain: 0.6 + u * 0.35, rate: 1.05 - u * 0.3 }); F.snd('boom', { gain: 0.5 + u * 0.4, rate: 1.1 - u * 0.3 });
        if (last) { F.fx('burst', g, { color: H, size: 6.5, secs: 0.9 }); smoke(at(g.x, g.y + 0.8, g.z), 14); flash(H, 0.55, 0.18); F.slow(0.25, 0.14); around8(g, r * 0.7, few(n.count || 6), rnd(TAU), (b, a, q) => { rise(b, a, S, q % 2 ? H : C, 0.16, 0.55); if (q % 3 === 0) rubble(b, C, 0.5); }); }
        lift(smite(inRing(c, r + 0.3), k, { big: true, clip: side(i), fling: last ? 1.9 : 0.05, mark: 1.8, color: A }), last ? 1.6 : 0.6, last ? 0.4 : 0.26);
      });
    }
    return end + lead + 0.5;
  }

  // 천권붕산: 하늘로 주먹을 뻗으면 구름을 뚫고 거대한 주먹이 떨어져요. 꽂힌 주먹이 땅을 세 번 더 짓누르고, 그때마다 둘레에 주먹이 쏟아져요. count는 쏟아지는 주먹의 수, tall은 거대한 주먹의 크기
  function fiHeaven(f, n, p) {
    const C = ink(n), H = hot(), k = pow(n, p), N = n.hits, R = n.wide, S = n.tall || 7, lead = 0.5, drop = 0.5, gap = 0.27, me0 = F.me; face(f, n.r + 2); const g = pack(f, n.r, 3.6);
    me0.fig.play('cheer', { wind: 0.24, hold: lead + drop - 0.4 }); F.snd('roar', { gain: 0.9, rate: 0.65 }); F.snd('drum', { gain: 0.7 }); F.slow(0.45, 0.2); flash(H, 0.5, lead + drop); gather(me0.fig.hand, lead * 0.9, C, 8, 3.6); F.fx('vortex', spot(me0.x, me0.z), { r: 4.5, secs: 0.7, color: C, turns: -2 }); ringAt(me0, H, 7, lead); F.fx('seal', g, { kind: 'aim', r: R * 0.7, secs: lead + drop, color: H, spin: 1.4 });
    when(lead - 0.1, () => { ringAt(g, C, R * 1.8, drop + 0.1); F.snd('whirl', { gain: 0.8, rate: 0.5 }); }); when(lead + drop - 0.3, (me) => { me.yaw = F.gapOf(g, me) > 0.3 ? F.toward(me, g) : me.yaw; me.fig.play('overhead', { wind: 0.3, hold: 0.7 }); }); // 하늘의 주먹과 같이 내리쳐요
    when(lead, (me) => fall(g, me.yaw, S, C, drop, N * gap + 0.35));
    for (let j = 0; j < N; j++) when(lead + drop + j * gap, () => {
      const last = j === N - 1, u = j / Math.max(1, N - 1), A = j % 2 ? H : C;
      if (!j) { bang(at(g.x, g.y + 1.2, g.z), 6.5, C, H, 20); crush(g, R * 0.6, C, H, 2.6); smoke(at(g.x, g.y + 1.4, g.z), 14); flash(C, 0.7, 0.22); F.slow(0.2, 0.2); F.shake(0.085); squash(1); }
      else {
        const r = R * lerp(0.5, 0.85, u), M = few((n.count || 6) + (last ? 2 : 0)), big = sparse(M, last ? 4 : view.low ? 2 : 3); around8(g, r, M, j * 0.6, (b, a, i) => { const B = i % 2 ? H : C; if (!big(i)) F.fx('splash', b, { color: B, size: 2 + u, secs: 0.45 }); else if (last) rise(b, a, S * 0.36, B, 0.14, 0.5); else fall(b, a, S * 0.3, B, 0.12, 0.05); dust(b, 3, 1.4); });
        ringAt(g, A, R * (1.2 + u), 0.45); seal(g, R * lerp(0.6, 1, u), A, last ? 1.4 : 0.6); F.shake(0.045 + j * 0.008); F.snd('boom', { gain: 0.8 + u * 0.2, rate: 1 - j * 0.08 }); F.snd('quake', { gain: 0.7, rate: 0.9 - u * 0.2 }); if (last) { F.fx('burst', g, { color: H, size: R * 0.8, secs: 1 }); stones(at(g.x, g.y + 0.6, g.z), 14, 2.4); flash(H, 0.55, 0.2); }
      }
      lift(smite(inRing(g, j ? R : R * 0.85), k, { big: true, clip: side(j), fling: last ? 2 : 0.1, from: g, mark: 2, color: A }), last ? 1.6 : 0.7, last ? 0.4 : 0.24);
    });
    return lead + drop + N * gap * 0.75;
  }

  // 마무리 둘. 최고 레벨에서만 나와요
  // 두 주먹을 땅에 꽂으면 충격파가 화면 끝까지 퍼지며 적을 날려요
  function fiRing(f, n, p) {
    const C = ink(n), H = hot(), k = pow(n, p), R = n.wide, secs = 0.4; F.me.fig.play('stomp', { wind: 0.2, hold: 0.16 }); F.snd('swingBig', { gain: 0.8, rate: 0.7 });
    when(0.2, () => {
      const c = here(), g = spot(c.x, c.z), seen = new Set(), m = few(8); let j = 0; crush(g, 2.6, C, H, 1.5); ringAt(g, C, R * 2.2, secs + 0.1); ringAt(g, H, R * 1.6, secs); flash(C, 0.3, 0.12); squash(0.8); for (let i = 0; i < m; i++) { const a = (i * TAU) / m; F.fx('crescent', front(c, a, 0.6, 0.7), a, { long: R * 0.9, secs, color: i % 2 ? H : C, size: R * 0.42 }); }
      F.run(secs, (t) => { if (!F.ok()) return; const r = R * Math.min(1, t / secs); while (j < 3 && r >= R * (0.3 + j * 0.3)) { j++; around8(g, r, few(5), j, (b) => { dust(b, 4, 1.5); stones(at(b.x, b.y + 0.2, b.z), 3, 1.6); }); } smite(inRing(c, r + 0.5), k, { seen, big: true, fling: 1.6, from: c, color: C }); });
    });
    return 0.46;
  }
  // 하늘에서 커다란 주먹 하나가 내리꽂혀요
  function fiCrash(f, n, p) {
    const C = ink(n), H = hot(), k = pow(n, p), R = n.wide, drop = 0.4, g = pack(f, n.r, 3.2); F.me.fig.play('cheer', { wind: 0.16, hold: 0.3 }); fall(g, F.me.yaw, n.tall || 5, C, drop, 0.6); ringAt(g, H, R * 1.6, drop); F.snd('whirl', { gain: 0.6, rate: 0.6 });
    when(drop, () => { bang(at(g.x, g.y + 1, g.z), 4.6, C, H, 16); crush(g, R * 0.7, C, H, 2.2); flash(H, 0.45, 0.16); F.slow(0.3, 0.1); around8(g, R * 0.7, few(n.count || 5), rnd(TAU), (b, a, i) => rise(b, a, 1.6, i % 2 ? H : C, 0.14, 0.35)); lift(smite(inRing(g, R), k, { big: true, fling: 1.6, from: g, color: C }), 1.2, 0.36); });
    return 0.48;
  }

  return { fiTriple, fiShot, fiRam, fiPress, fiSwing, fiRush, fiStomp, fiKick, fiRocks, fiHail, fiFault, fiBlast, fiDrive, fiToss, fiShout, fiJuggle, fiIron, fiPoint, fiBarrage, fiDive, fiEight, fiTide, fiQuake, fiHeaven, fiRing, fiCrash };
};

// ───────── 최고 레벨에서 커지는 것. 세기 k와 횟수 hits, 초 secs는 그대로 두고 주먹의 수와 크기, 폭과 길이를 키워요 ─────────
const grow = {
  fiTriple: (n) => ({ ...n, wide: n.wide * 1.25, fly: 4.5 }),
  fiShot: (n) => ({ ...n, count: 3, long: n.long + 1.5, wide: n.wide * 1.25 }),
  fiRam: (n) => ({ ...n, long: n.long + 1.2, wide: n.wide * 1.35, count: 5 }),
  fiPress: (n) => ({ ...n, long: n.long + 2, wide: n.wide * 1.35, twin: true }),
  fiSwing: (n) => ({ ...n, wide: n.wide * 1.25, tall: (n.tall || 2) * 1.4, twin: true }),
  fiRush: (n) => ({ ...n, wide: n.wide * 1.25, long: n.long + 2, count: 3 }),
  fiStomp: (n) => ({ ...n, wide: n.wide * 1.35, count: 3 }),
  fiKick: (n) => ({ ...n, wide: n.wide * 1.3, twin: true }),
  fiRocks: (n) => ({ ...n, wide: n.wide * 1.2, tall: (n.tall || 1.9) * 1.45 }),
  fiHail: (n) => ({ ...n, wide: n.wide * 1.15, tall: (n.tall || 1.8) * 1.5 }),
  fiFault: (n) => ({ ...n, wide: n.wide * 1.3, count: (n.count || 2) + 2 }),
  fiBlast: (n) => ({ ...n, wide: n.wide * 1.25, count: (n.count || 8) + 4 }),
  fiDrive: (n) => ({ ...n, wide: n.wide * 1.6, long: n.long + 2, twin: true }),
  fiToss: (n) => ({ ...n, wide: n.wide * 1.35, count: 6 }),
  fiShout: (n) => ({ ...n, wide: n.wide * 1.4, wave: (n.wave || 0) + 2 }),
  fiJuggle: (n) => ({ ...n, wide: n.wide * 1.4, tall: (n.tall || 1.7) + 0.6, twin: true }),
  fiIron: (n) => ({ ...n, wide: n.wide * 1.45, count: 6 }),
  fiPoint: (n) => ({ ...n, wide: n.wide * 1.6, long: n.long + 3, twin: true }),
  fiBarrage: (n) => ({ ...n, wide: n.wide * 1.3, tall: (n.tall || 2) * 1.5, twin: true }),
  fiDive: (n) => ({ ...n, wide: n.wide * 1.3, tall: (n.tall || 1.8) * 1.35, count: (n.count || 5) + 2 }),
  fiEight: (n) => ({ ...n, long: n.long * 1.3, tall: (n.tall || 1.6) * 1.35, tip: true }),
  fiTide: (n) => ({ ...n, wide: n.wide * 1.3, long: n.long + 2, tall: (n.tall || 4.4) * 1.25, twin: true }),
  fiQuake: (n) => ({ ...n, wide: n.wide * 1.2, tall: (n.tall || 2.4) * 1.4, count: (n.count || 6) + 2 }),
  fiHeaven: (n) => ({ ...n, wide: n.wide * 1.15, tall: (n.tall || 7) * 1.3, count: (n.count || 6) + 2 }),
};
// 칸마다 최고 레벨의 마무리. k는 읽는 쪽이 넣어요
const fin = [
  { act: 'fiEight', n: { hits: 1, r: 9, long: 6, tall: 1.8, count: 8 }, say: '여덟 방향으로 큰 주먹이 뻗음' },
  { act: 'fiRing', n: { hits: 1, r: 9, wide: 7.5 }, say: '충격파가 퍼지며 적을 날림' },
  { act: 'fiRocks', n: { hits: 5, r: 9, wide: 6.5, tall: 2.2, stun: 0.5 }, say: '바위 주먹 5개가 솟구침' },
  { act: 'fiCrash', n: { hits: 1, r: 9, wide: 6.5, tall: 5.4, count: 6 }, say: '커다란 주먹이 하늘에서 떨어짐' },
];

// ───────── 고르는 화면의 시범. 동작부터 그림까지 스스로 다 해요. 그사이에 캐릭터가 치워졌으면 아무것도 그리지 않아요 ─────────
let shows = 0;
function show(kit) {
  const { fx, snd, color, fig, out } = kit || NONE; if (!fx || !out) return;
  const j = clamp(Math.floor(kit.job || 0), 0, 5), C = color || TINT[j], H = GOLD[j], root = fig && fig.root, round = shows++ % 3 === 2, N = round ? 1 : 4;
  const draw = (name, ...a) => (typeof fx[name] === 'function' ? fx[name](...a) : null), play = (name, o) => { if (typeof snd === 'function') snd(name, o); else if (snd && snd.play) snd.play(name, o); };
  const after = (ms, fn) => setTimeout(() => { if (!root || (root.parent && root.visible)) fn(); }, ms), yawNow = () => (root ? root.rotation.y : 0);
  for (let i = 0; i < N; i++) after(i * 190, () => {
    const up = !round && i === N - 1, wind = round ? 0.3 : up ? 0.2 : 0.12; if (fig) { fig.play(round ? 'stomp' : ROUND[i], { wind, hold: up || round ? 0.2 : 0.03 }); draw('glint', i % 2 ? fig.palm : fig.hand, { secs: wind, size: 0.5, color: H }); }
    after(wind * 1000, () => {
      const yaw = yawNow(); play(up || round ? 'swingBig' : 'swing', { gain: 0.36, rate: 0.9 + i * 0.06 });
      if (round) { // 땅 찍기: 갈라진 땅에서 바위 주먹이 솟아요. 단계마다 늘어요
        const g = out(0, 0, 0.06), m = 2 + j; draw('seal', g, { kind: 'quake', r: 1.4 + j * 0.16, secs: 0.9, color: C, spin: 0 }); draw('ring', g, { color: H, size: 2.4 + j * 0.45, secs: 0.42, flat: true }); draw('chips', out(0.3, 0, 0.3), { n: 8 + j, color: STONE, power: 1.2 }); draw('dust', g, { n: 9, size: 1.1 }); play('boom', { gain: 0.22 + j * 0.03, rate: 1.2 });
        for (let q = 0; q < m; q++) { const a = (q * TAU) / m; after(70 + q * 35, () => draw('fist', out(Math.cos(a) * 1.5, Math.sin(a) * 1.5, 0.05), yaw + a, { kind: 'rise', size: 0.7 + j * 0.08, secs: 0.14, stay: 0.35, color: q % 2 ? H : C })); }
      } else if (up) { // 올려치기: 충격파가 서고 앞이 터져요
        const p = out(1.05, 0, 1.35); draw('impact', p, { color: C, size: 1.9 + j * 0.24, secs: 0.26 }); draw('ring', p, { color: H, size: 1.7 + j * 0.24, secs: 0.3 }); draw('ring', out(0.9, 0, 0.06), { color: C, size: 2.2 + j * 0.4, secs: 0.4, flat: true }); draw('spark', p, { n: 10 + j * 2, color: H, power: 1 }); draw('dust', out(0.9, 0, 0.05), { n: 7, size: 1 }); if (j > 0) draw('fist', out(1.1, 0, 0.05), yaw, { kind: 'rise', size: 0.9 + j * 0.16, secs: 0.14, stay: 0.25, color: C }); play('palm', { gain: 0.35, rate: 1 });
      } else { // 짧게 치기: 주먹 끝에서 기운이 뻗어요
        const s = i % 2 ? -0.2 : 0.2, A = i % 2 ? H : C, m = j > 3 ? 2 : 1; draw('impact', out(0.95, s, 1.1), { color: A, size: 1 + j * 0.12, secs: 0.18 }); draw('spark', out(0.95, s, 1.1), { n: 4 + j, color: H, power: 0.6 }); draw('ring', out(0.8, s, 1.1), { color: A, size: 0.8 + j * 0.1, secs: 0.2 });
        for (let q = 0; q < m; q++) draw('fist', out(0.5, s + (q - (m - 1) / 2) * 0.5, 1.1), yaw, { kind: 'fly', size: 0.45 + j * 0.09, long: 1.1 + j * 0.24, secs: 0.13, stay: 0.06, color: q ? H : A });
      }
      if (!up && !round) return;
      if (j === 3) for (let q = 0; q < 4; q++) { const a = 0.785 + q * 1.571; after(120 + q * 60, () => draw('fist', out(Math.cos(a) * 1.7, Math.sin(a) * 1.7, 0.05), yaw + a, { kind: 'drop', size: 1, secs: 0.2, stay: 0.4, color: q % 2 ? H : C })); } // 둘레에 꽂히는 주먹
      if (j === 4) { draw('vortex', out(0, 0, 0.05), { r: 1.6, secs: 0.8, color: C, turns: 2 }); if (root) for (const k of [-0.8, 0.8]) { draw('shade', out(-0.3, k, 0), yaw, { secs: 0.8, color: k > 0 ? C : H }); draw('fist', out(0.2, k, 1.1), yaw, { kind: 'fly', size: 1.2, long: 2, secs: 0.22, stay: 0.2, color: k > 0 ? C : H }); } } // 함께 내지르는 잔상
      if (j === 5) { draw('fist', out(-1.5, 0, 0.05), yaw, { kind: 'drop', size: 3, secs: 0.36, stay: 0.7, color: C }); after(360, () => { play('boom', { gain: 0.32, rate: 0.95 }); draw('burst', out(-1.5, 0, 0.05), { color: H, size: 2.4, secs: 0.6 }); draw('ring', out(-1.5, 0, 0.06), { color: C, size: 4.2, secs: 0.5, flat: true }); draw('seal', out(-1.5, 0, 0.06), { kind: 'quake', r: 1.9, secs: 0.9, color: H, spin: 0 }); }); } // 등 뒤로 떨어지는 거대한 주먹
    });
  });
}

// ───────── 전직 연출. 3차부터 주인공 둘레에 나오는 것이에요. 바위 주먹이 솟고, 하늘에서 주먹이 꽂히고, 마지막은 거대한 주먹이 등 뒤에 떨어져요 ─────────
function omen(kit) {
  const { can, snd, after, shake, job, color, root, foot, sky, ring } = kit, j = clamp(Math.floor(job || 3), 3, 5), C = color || TINT[j], H = GOLD[j], N = 2 + j, stay = j > 3 ? 0.25 : 0.7, yaw = root ? root.rotation.y : 0, aimIn = (p) => Math.atan2(foot.x - p.x, foot.z - p.z);
  can('seal', foot, { kind: 'quake', r: 2 + (j - 3) * 0.5, secs: 1.4, color: C, spin: 0 }); can('dust', foot, { n: 12, size: 1.6 });
  for (let i = 0; i < N; i++) after(i * 60, () => { const p = ring(i, N, 1.9, 0.05); can('fist', p, aimIn(p) + Math.PI, { kind: 'rise', size: 1.1 + (j - 3) * 0.2, secs: 0.16, stay, color: i % 2 ? H : C }); can('chips', ring(i, N, 1.9, 0.3), { n: 5, color: STONE, power: 1.4 }); if (i % 2 === 0) { snd('boom', 0.32, 1.25 - i * 0.05); shake(0.012); } });
  if (j > 3) {
    const M = view.low ? 2 : 4; after(560, () => { for (let i = 0; i < M; i++) { const p = ring(i, M, 0.6, 1); can('fist', p, aimIn(p) + Math.PI, { kind: 'fly', size: 1.3, long: 2.6, secs: 0.3, stay: 0.2, color: i % 2 ? C : H }); } for (let i = 0; i < 6; i++) can('crescent', ring(i, 6, 0.4, 0.8), aimIn(ring(i, 6, 0.4, 0.8)) + Math.PI, { long: 2.6, secs: 0.36, color: i % 2 ? H : C, size: 1.5 }); can('ring', foot, { color: H, size: 6.5, secs: 0.5, flat: true }); can('vortex', foot, { r: 2.6, secs: 0.9, color: C, turns: 2 }); snd('roar', 0.7, 0.9); snd('palm', 0.7, 0.9); shake(0.03); }); // 사방으로 뻗는 주먹
  }
  if (j === 5) {
    can('seal', sky, { kind: 'aim', r: 2.4, secs: 1.1, color: H, spin: 1.6 }); after(600, () => can('fist', sky, yaw, { kind: 'drop', size: 4.6, secs: 0.5, stay: 1.3, color: C })); // 다른 주먹들을 다 부른 뒤에 불러야 자리를 뺏기지 않아요
    after(1100, () => { can('burst', sky, { color: H, size: 4.6, secs: 0.9 }); can('ring', sky, { color: C, size: 7, secs: 0.5, flat: true }); can('giant', sky, { kind: 'wheel', size: 0.02, secs: 0.08, stay: 0.9, color: C }); can('impact', at(sky.x, sky.y + 1.4, sky.z), { color: H, size: 4.4, secs: 0.34 }); shake(0.075); snd('boom', 1, 0.8); snd('quake', 0.7, 0.8); }); // 등 뒤로 떨어지는 거대한 주먹
  }
}

export const fist = {
  id: 'fist',
  line: {
    id: 'fist', name: '권', color: '#ff5f57', deep: '#8a1c22',
    jobs: ['권객', '권호', '권왕', '권제', '권존', '권신'],
    say: ['쇠를 감은 주먹으로 바짝 붙어 친다', '발로 땅을 찍어 적을 뒤흔든다', '기합을 지르고 바위 주먹을 솟게 한다', '하늘에서 주먹을 비처럼 꽂는다', '쇠 같은 몸으로 온 땅을 무너뜨린다', '하늘에서 거대한 주먹을 떨어뜨린다'],
    sk: SK,
  },
  tint: TINT, noun: '수투', tail: '수투', kind: 'fist',
  // 붉은 바탕에 금빛 띠. 팔과 가슴이 드러나 보이게 망토 없이 시작해요. 전직할수록 금빛 테와 어깨가 붙고, 마지막은 금빛 옷에 붉은 망토예요
  coat: [
    { robe: '#b8322c', robe2: '#3a1a18', sash: '#e8b23f' },
    { robe: '#8f1f24', robe2: '#e0a63a', sash: '#ffcf6b', trim: '#e0a63a' },
    { robe: '#2b1416', robe2: '#d8372f', sash: '#ffc04a', trim: '#e8b23f', pads: '#b8322c' },
    { robe: '#c9282a', robe2: '#ffd27a', sash: '#2b1416', trim: '#ffd06a', pads: '#e0a63a', wide: true },
    { robe: '#170d10', robe2: '#ff4a3d', sash: '#ffc84a', cloak: '#8a1218', trim: '#ffb83a', pads: '#c9282a', wide: true },
    { robe: '#ffd98a', robe2: '#d8262a', sash: '#fff3cf', cloak: '#b3121c', trim: '#fff0b8', pads: '#ffc23a', wide: true },
  ],
  hat: 1, // 붉은 머리띠예요
  style: { from: 2.1, gap: 1.1, every: 0.46, dmg: 0.62 },
  basic, acts, grow, fin, show, omen,
  role: { fiTriple: '연타', fiShot: '직선', fiRam: '돌진', fiPress: '밀치기', fiSwing: '근접', fiRush: '연타', fiStomp: '기절', fiKick: '주변', fiRocks: '기절', fiHail: '낙하', fiFault: '장판', fiBlast: '폭발', fiDrive: '돌진', fiToss: '메치기', fiShout: '강화', fiJuggle: '띄우기', fiIron: '방어', fiPoint: '일격', fiBarrage: '연타', fiDive: '도약', fiEight: '사방', fiTide: '관통', fiQuake: '주변', fiHeaven: '낙하', fiRing: '주변', fiCrash: '낙하' },
  kin: { fiStomp: 'nova', fiKick: 'nova', fiRocks: 'nova', fiHail: 'rain', fiFault: 'ground', fiBlast: 'nova', fiToss: 'pull', fiShout: 'rage', fiIron: 'rage', fiPoint: 'mind', fiDive: 'giant', fiEight: 'nova', fiQuake: 'nova', fiHeaven: 'giant' },
  look: { fiTriple: 'palm', fiShot: 'bomb', fiRam: 'dash', fiPress: 'palm', fiSwing: 'blast', fiRush: 'palm', fiStomp: 'blast', fiKick: 'burst', fiRocks: 'blast', fiHail: 'bomb', fiFault: 'curse', fiBlast: 'burst', fiDrive: 'dash', fiToss: 'pull', fiShout: 'rage', fiJuggle: 'palm', fiIron: 'rage', fiPoint: 'blast', fiBarrage: 'palm', fiDive: 'blast', fiEight: 'burst', fiTide: 'wave', fiQuake: 'blast', fiHeaven: 'bomb', fiRing: 'burst', fiCrash: 'bomb' },
};
