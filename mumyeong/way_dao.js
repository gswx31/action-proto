// 도의 길. 불을 머금은 크고 넓은 칼이에요. 느리지만 한 방이 무겁고, 내리치면 땅이 갈라져 불길이 달리고, 휘두른 자리에는 불이 남아요. 환생해서 여는 캐릭터예요.
// mu.js, field.js, data.js는 가져오지 않아요(돌고 도는 import가 돼요). 맨 아래의 dao 하나에 다 들어 있어요:
//   line 스킬 표, tint 빛깔, coat와 hat 차림, style과 basic 기본 공격, acts 기술 함수, grow 최고 레벨에서 커지는 것, fin 최고 레벨의 마무리, show 고르는 화면의 시범
//   role 스킬 창에 보이는 갈래, kin 자동 사냥이 그 기술을 무엇처럼 다룰지(mu.js의 ROLE, field.js의 GATHER와 LONG과 think에서 써요)
import { view, TAU, clamp, lerp, rnd, angDiff } from './core.js';

const NONE = {};
// 전직 단계마다 불의 빛깔. TINT가 겉불, HOT이 속불이에요. 두 빛깔을 겹쳐야 불이 살아 보여요. SOOT는 그을음
const TINT = ['#ff9a4a', '#ff7a3a', '#ff5a36', '#ffae3a', '#ff4a38', '#ffd070'];
const HOT = ['#ffd9a0', '#ffc06a', '#ffb04a', '#fff0b8', '#ffc46a', '#ff5a30'];
const SOOT = '#5a4238';
// 기본 공격. reach 칼이 닿는 거리(m), half 부채꼴의 반각, fire 벤 자리에 남는 불, crack 세 번째에 땅으로 뻗는 금, beat 세 박자의 세기, more 앞의 다른 적이 받는 몫, wild 업화신의 불길이 받는 몫
const HIT = { reach: [2.7, 2.9, 3.4, 3.8, 4.2, 4.7], half: [1.3, 1.35, 1.4, 1.45, 1.5, 1.6], fire: [2, 2, 3, 3, 4, 5], crack: [1, 1, 1, 2, 2, 3], beat: [0.9, 0.9, 1.2], more: 0.6, wild: 0.55 };

// ───────── 그림: 모두 40 x 24 칸 ─────────
const P = (v) => `${Math.round(v * 100)}%`;
const I = (d, w = 2.6) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const G = (d) => `<path d="${d}" fill="currentColor"/>`, O = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor"/>`, K = (d) => `<path d="${d}" fill="#17110c"/>`; // K는 바탕색으로 파낸 자리
const E = (rx, ry, w = 2.2, y = 12) => `<ellipse cx="20" cy="${y}" rx="${rx}" ry="${ry}" fill="none" stroke="currentColor" stroke-width="${w}"/>`;
const turn = (n, g, a0 = 0) => Array.from({ length: n }, (_, i) => `<g transform="rotate(${Math.round(a0 + (i * 360) / n)} 20 12)">${g}</g>`).join('');
const put = (g, x, y, a = 0, k = 1) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${k})">${g}</g>`;
const all = (g, list) => list.map(([x, y, k = 1, a = 0]) => put(g, x, y, a, k)).join('');
const BLAZE = 'M.5 -8.5Q5.5 -3.5 5.5 1.5 5.5 7.5 0 7.5 -5.5 7.5 -5.5 2 -5.5 -1.5 -2.5 -4 -2 -1.5 -.5 -1 1.5 -4.5 .5 -8.5z', blaze = G(BLAZE), dark = K(BLAZE); // 불꽃 하나, 파낸 불꽃
const broad = G('M-4 -4H8Q16 -5 19.5 .5 11 5.5 -4 4.5z') + I('M-5.5 -6.5v13', 2.4) + I('M-7 .3h-8', 3); // 오른쪽을 보는 넓은 칼
const swell = G('M-10 9Q-9 -7 3 -8 11 -8 12 -1.5 7 -4.5 4.5 -.5 3 5 11 9z'), ball = O(0, 0, 3.6) + I('M2.5 -3l4 -5.5M-1 -4l2.5 -4.5M4 0l4 -4.5', 2); // 말려 오르는 물결, 꼬리 달린 불덩이
const ART = {
  반월화: G('M3 22Q1 2 20 1.5 39 2 37 22 31 9.5 20 9.5 9 9.5 3 22z') + put(blaze, 20, 17, 0, 0.72),
  화맥참: I('M1 20l7 -3 5 4 7 -5 5 4 6 -4 8 2', 3) + all(blaze, [[6, 9.5, 0.5], [17, 7.8, 0.68], [31, 6.8, 0.85]]),
  삼첩도: I('M5 18Q11 13 8 6', 2.4) + I('M14 20.5Q23 13 18 3', 3.4) + I('M25 22.5Q38 12 30 1.5', 4.6),
  염차륜: put(turn(6, G('M17 5Q17 0 22.5 -1 20.5 2 23 5z')) + E(6, 6, 3) + O(20, 12, 2), 9.8, 1.7, 0, 0.86) + I('M1 6h9M3 12h7M1 18h9', 2.4),
  낙일격: G('M8 23.5a12 10 0 0 1 24 0z') + K('M14.5 9h11v9L20 23.5l-5.5 -5.5z') + put(broad, 20, 7, 90, 0.62) + I('M3 17l3.5 1.5M37 17l-3.5 1.5M6.5 9l3.5 3.5M33.5 9L30 12.5', 2.2),
  천열참: I('M1 7h13M1 14h8M39 17H26M39 10h-7', 2.4) + G('M38 -1L25 11l3.5 1.5L2 25 15.5 12.5 12 11z'),

  염환참: E(15.5, 7.5, 2.4, 15) + all(blaze, [[5, 11, 0.46], [12, 6.5, 0.46], [20, 4.8, 0.46], [28, 6.5, 0.46], [35, 11, 0.46]]) + put(broad, 19, 15.4, 0, 0.5),
  작열지: G('M1 18.5Q4 13 20 13T39 18.5Q36 24 20 24T1 18.5z') + K('M9 18a2.4 1.4 0 1 0 4.8 0 2.4 1.4 0 1 0 -4.8 0M18.5 20.5a2 1.2 0 1 0 4 0 2 1.2 0 1 0 -4 0M26.5 17.5a2.6 1.5 0 1 0 5.2 0 2.6 1.5 0 1 0 -5.2 0') + all(blaze, [[11, 6.6, 0.7], [27, 6, 0.62]]),
  지축격: put(broad, 20, 5.5, 90, 0.62) + I('M11 17.5q9 5 18 0M5 14.5q1.5 5.5 6 8M35 14.5q-1.5 5.5 -6 8', 2.4),
  분화진: G('M3 23V12Q3 7 7.5 3 12 7 12 12v11zM15 23V7Q15 2 20 -1 25 2 25 7v16zM28 23V12Q28 7 32.5 3 37 7 37 12v11z') + K('M6.4 23v-7l1.1 -3 1.1 3v7zM18.8 23V11L20 7l1.2 4v12zM31.4 23v-7l1.1 -3 1.1 3v7z'),
  노도화: put(swell, 13, 12.6, 0, 1.25) + put(swell, 32, 15.8, 0, 0.7) + I('M1 23h38', 2),
  화옥진: E(17.5, 10.5, 2.4) + G('M20 9L16.5 3.5h7zM20 15l-3.5 5.5h7zM14 12L6.5 8v8zM26 12l7.5 -4v8z') + O(20, 12, 1.9),

  파진도: put(broad, 24, 12, 0, 0.82) + I('M1 4.5h12M1 12h6M1 19.5h12', 2.4),
  인화공: put(blaze, 20, 12.5, 0, 0.95) + I('M2 2l7 5M38 2l-7 5M2 22l7 -5M38 22l-7 -5', 2.4) + G('M12.5 9.5l-6 -.7 3 -4.4zM27.5 9.5l6 -.7 -3 -4.4zM12.5 14.5l-6 .7 3 4.4zM27.5 14.5l6 .7 -3 4.4z'),
  염심공: G('M20 23.5C4 14.5 5.5 1.5 13 1.5 18 1.5 20 5.5 20 5.5s2 -4 7 -4C34.5 1.5 36 14.5 20 23.5z') + put(dark, 20, 12.5, 0, 0.82),
  화인장: G('M8.5 .5h23v23h-23z') + '<path d="M11 3h18v18H11z" fill="none" stroke="#17110c" stroke-width="1.4"/>' + put(dark, 20, 12.4, 0, 0.92) + I('M2 4l3 2M2 20l3 -2M38 4l-3 2M38 20l-3 -2', 2.2),
  업화신: O(20, 8.5, 3.3) + G('M13.5 23.5q0 -11 6.5 -11t6.5 11z') + I('M9 22.5Q2.5 15 7 8.5q.5 3 2.5 3.5Q9 4 16 .5M31 22.5Q37.5 15 33 8.5q-.5 3 -2.5 3.5Q31 4 24 .5', 2.6),
  단악참: G('M0 23L12.5 3l5 6 -2.5 5 3 3.5L15.5 23zM40 23L28.5 4.5l-6 5.5 1.5 4.5 -3 3.5 2 5z') + I('M24 -1l-3.5 8', 2.6),

  광염무: turn(3, G('M18.2 8.5L16.5 1.5Q20 -2.5 24.5 .5 25 5.5 21.8 8.5z')) + O(20, 12, 2.6) + I('M5 6Q1.5 12 5 18M35 6q3.5 6 0 12', 2.4),
  폭산도: G('M1 23.5L13 10.5h14l12 13z') + K('M17.5 10.5h5l-1.5 4 3 1.5 -2 7.5h-3l1.5 -6 -3 -1.5z') + I('M20 8V0M14.5 8.5L9 2M25.5 8.5L31 2', 2.8) + O(4.5, 5, 2) + O(35.5, 5, 2),
  겁화우: all(ball, [[7, 10.5, 0.9], [17.5, 18.5, 0.95], [30, 14, 1.1]]),
  염도폭풍: I('M4 3h31', 3) + I('M9 8.3q9 2.5 21 -.5', 3) + I('M14 13.5q6 2 14 -.5M17 18.5q4 1.5 8 -.5M20 23h3', 2.8) + all(blaze, [[5, 16.5, 0.5], [35.5, 14.5, 0.55]]),
  화룡노호: G('M2 22Q1 10 10 7L7 1l8 4.5Q23 4.5 28 9l-1 2.5 -8 .5 7 3.5 -3 3.5 -8 -.5 -4 4z') + K('M16.5 8.3h3v2h-3z') + I('M31 10q3 -3 8 -2.5M30 14.5q4 -.5 8 2M27.5 18.5q4 .5 6 4', 2.4),
  적일분천: O(20, 8.5, 6.8) + I('M8.5 8.5H4M36 8.5h-4.5M11.5 1L8.5 -1M28.5 1l3 -2', 2.4) + I('M1 22.5l8 -2.5 5 2.5 6 -4 6 4 5 -2.5 8 2.5', 2.6),
};

// ───────── 스킬 표: 칸 넷 x 전직 단계 여섯 ─────────
// n: k 한 번의 피해(공격력에 곱해요), hits 횟수, r 써도 되는 거리, wide 폭이나 반지름, long 길이, tall 높이나 크기(모두 m), count 갈래나 기둥의 수, secs 이어지는 초, more 곁의 적이 받는 몫. 빛깔 c는 아래에서 단계마다 넣어요
const hit = (p, n) => `피해 ${P(n.k * (n.hits || 1) * p)}`, jolt = (p, n) => `${hit(p, n)}, 기절 ${n.stun}초`, boost = (p, n) => `공격력 +${P(n.atk * p)}, 공격 속도 +${P(n.haste)}`;
const SK = [
  [ // 1 자주 쓰는 것
    { name: '반월화', act: 'daCleave', cool: 5, n: { k: 2.7, hits: 1, r: 2.9, wide: 3.3 }, say: '앞의 적들을 크게 베기', val: hit },
    { name: '화맥참', act: 'daRift', cool: 6, n: { k: 2.3, hits: 2, count: 1, r: 5.4, long: 6.5, wide: 1.2 }, say: '땅을 갈라 불길 내뿜기', val: hit },
    { name: '삼첩도', act: 'daTriple', cool: 6, n: { k: 2.9, hits: 3, r: 3.2, wide: 3 }, say: '점점 커지는 칼로 3번 베기', val: hit },
    { name: '염차륜', act: 'daRoll', cool: 6, n: { k: 2.4, hits: 6, count: 1, r: 6.6, long: 9, wide: 1.7 }, say: '불타는 칼바람을 굴려 6번 베기', val: hit },
    { name: '낙일격', act: 'daLeap', cool: 7, n: { k: 11, hits: 2, count: 5, r: 6.2, wide: 4.2, tall: 2.6 }, say: '뛰어올라 내리찍어 주변의 적 날리기', val: hit },
    { name: '천열참', act: 'daSever', cool: 7, n: { k: 16.5, hits: 2, count: 1, r: 8.5, long: 14, wide: 3.2 }, say: '땅을 길게 가르고 불길로 터뜨리기', val: hit },
  ],
  [ // 2 넓게 쓰는 것
    { name: '염환참', act: 'daRing', cool: 7, n: { k: 2.2, hits: 1, count: 1, r: 2.8, wide: 3.4 }, say: '한 바퀴 돌며 주변을 불로 휩쓸기', val: hit },
    { name: '작열지', act: 'daScorch', cool: 8, n: { k: 0.6, hits: 9, secs: 4.5, r: 3, wide: 3.3 }, say: '땅을 불바다로 만들어 계속 태우기', val: hit },
    { name: '지축격', act: 'daQuake', cool: 8, n: { k: 4, hits: 3, count: 4, stun: 1, r: 3.8, wide: 5.2 }, say: '땅을 3번 내리쳐 주변의 적 기절', val: jolt },
    { name: '분화진', act: 'daErupt', cool: 9, n: { k: 2, hits: 10, r: 4.8, wide: 5 }, say: '땅에서 불기둥 10개 뿜어 올리기', val: hit },
    { name: '노도화', act: 'daWave', cool: 10, n: { k: 7.5, hits: 4, r: 6, long: 8, wide: 5.4 }, say: '불의 파도를 4번 밀어 보내기', val: hit },
    { name: '화옥진', act: 'daCage', cool: 10, n: { k: 5, hits: 9, r: 5.6, wide: 7 }, say: '불의 고리로 조이며 9번 태우기', val: hit },
  ],
  [ // 3 특별한 것
    { name: '파진도', act: 'daCharge', cool: 9, n: { k: 3, hits: 1, secs: 3, r: 5.5, long: 5.5, wide: 1.5 }, say: '돌진하며 지나간 길 불태우기', val: hit },
    { name: '인화공', act: 'daDraw', cool: 11, n: { k: 1.9, hits: 2, stun: 1, r: 4.6, wide: 5 }, say: '적을 빨아들여 한꺼번에 내리찍기', val: jolt },
    { name: '염심공', act: 'daBlaze', cool: 16, n: { secs: 7, atk: 0.4, haste: 0.25, r: 5, wide: 2.6 }, say: '7초 동안 강해지고 가까운 적 불태우기', val: boost },
    { name: '화인장', act: 'daBrand', cool: 10, n: { k: 5, hits: 2, count: 6, more: 0.4, r: 6.4, wide: 2.3 }, say: '적 6명에게 불도장을 찍어 터뜨리기', val: hit },
    { name: '업화신', act: 'daBlaze', cool: 17, n: { secs: 9, atk: 0.55, haste: 0.4, wave: 1, r: 5, wide: 3.4 }, say: '9초 동안 공격할 때마다 불길 날리기', val: boost },
    { name: '단악참', act: 'daFell', cool: 12, n: { k: 26, hits: 1, more: 0.35, count: 5, r: 7, wide: 3 }, say: '가장 강한 적에게 뛰어올라 내리베기', val: hit },
  ],
  [ // 4 필살기
    { name: '광염무', act: 'daWhirl', cool: 18, n: { k: 1.2, hits: 8, r: 2.9, wide: 3.5 }, say: '불타는 칼로 8번 돌며 베기', val: hit },
    { name: '폭산도', act: 'daVolcano', cool: 18, n: { k: 4, hits: 4, count: 1, r: 4.4, wide: 4.6 }, say: '땅에 칼을 꽂아 4번 폭발시키기', val: hit },
    { name: '겁화우', act: 'daMeteor', cool: 20, n: { k: 3.4, hits: 8, r: 6, wide: 6.6, tall: 2.2 }, say: '하늘에서 불덩이 8개 떨어뜨리기', val: hit },
    { name: '염도폭풍', act: 'daStorm', cool: 20, n: { k: 1.8, hits: 22, count: 3, secs: 6, r: 5, wide: 5.4 }, say: '6초 동안 불 회오리로 주변 휩쓸기', val: hit },
    { name: '화룡노호', act: 'daWyrm', cool: 20, n: { k: 5.8, hits: 10, r: 6.4, long: 12, wide: 2.8, tall: 1.1 }, say: '불의 용 두 마리로 적을 휩쓸기', val: hit },
    { name: '적일분천', act: 'daDoom', cool: 21, n: { k: 22.5, hits: 4, count: 6, r: 7, wide: 8.5, tall: 5.8 }, say: '붉은 해와 함께 떨어져 4번 폭발시키기', val: hit },
  ],
];
for (const row of SK) row.forEach((m, job) => { m.n.c = TINT[job]; m.icon = ART[m.name]; });

// ───────── 도구: 기술 함수와 기본 공격이 같이 써요 ─────────
const at = (x, y, z) => ({ x, y, z });
const live = (o) => !!o && o.alive && !(o.drop > 0);
const few = (n) => (view.low ? Math.ceil(n / 2) : n); // 버거운 폰에서는 반만 그려요
let madeFor = null, made = null;
const tools = (F) => { if (madeFor !== F) { madeFor = F; made = makeTools(F); } return made; };
function makeTools(F) {
  const ink = (n) => (n && n.c) || TINT[F.job] || TINT[0], hot = () => HOT[F.job] || HOT[0], pow = (n, p) => (n.k || 0) * (p || 1);
  const when = (t, fn) => F.later(t, () => { if (F.ok()) fn(F.me); }); // t초 뒤에. 쓰러졌거나 떠났으면 건너뛰어요
  const here = () => at(F.me.x, F.me.y, F.me.z), mid = (o, k = 0.6) => at(o.x, o.y + o.fig.height * k, o.z);
  const spot = (x, z, h = 0.06) => at(x, F.ground(x, z) + h, z);                                         // 그 자리의 땅에서 h만큼 위
  const out = (a, r, c = F.me, h = 0.06) => spot(c.x + Math.sin(a) * r, c.z + Math.cos(a) * r, h);       // c에서 a 쪽으로 r미터

  // 칼이 지나가는 화면 각도. angle은 옆으로 벨 때, chop은 머리 위에서 앞으로 내리칠 때, along은 땅을 따라 앞으로 그을 때
  function angle(clip) { if (typeof F.angle === 'function') return F.angle(clip); let a = Math.atan2(Math.sin(F.me.yaw) * 0.67, Math.cos(F.me.yaw)); if (clip === 'slashL') a += Math.PI; return a + (Math.cos(a) < 0 ? 0.42 : -0.42) + rnd(-0.18, 0.18); }
  const chop = (yaw) => Math.atan2(-1.04 - Math.cos(yaw), 1.5 * Math.sin(yaw)) + rnd(-0.08, 0.08), along = (yaw) => Math.atan2(-Math.cos(yaw) * 0.67, Math.sin(yaw));

  // ── 그림 ──
  const flame = (p, size, color, secs = 0.45) => F.fx('splash', p, { color, size, secs });               // 왕관처럼 솟는 불길 하나
  const ringAt = (c, color, size, secs = 0.4) => F.fx('ring', at(c.x, c.y + 0.06, c.z), { color, size, secs, flat: true });
  const crack = (p, color, stay = 0.8) => F.fx('giant', p, { kind: 'sword', size: 0.02, secs: 0.08, stay, color }); // 칼은 안 보일 만큼 작게 하고, 달아오른 갈라진 땅과 튀는 돌만 써요
  const seam = (a, b, color, secs = 0.65, width = 1.3) => F.fx('bolt', a, b, { color, secs, width });    // 불빛이 새어 나오는 금. 줄기를 바닥에 눕혀서 그려요
  const sparks = (p, n, color, power = 1) => F.fx('spark', p, { n, color, power });
  const soot = (c, n, h = 0.8) => F.fx('smoke', at(c.x, c.y + h, c.z), { n, color: SOOT });
  const embers = (c, r, color, n = 14, secs = 1) => F.fx('petals', spot(c.x, c.z), { n, r, secs, color }); // 둘레를 도는 불티
  const ghost = (color, secs = 0.35) => F.fx('shade', here(), F.me.yaw, { secs, color });
  const flash = (color, k, secs = 0.12) => { F.fx('vignette', color, k); F.later(secs, () => F.fx('vignette', color, 0), true); }; // 화면 가장자리가 달아올라요. 꺼지는 것은 꼭 불러요
  // c에서 yaw 쪽으로 반지름 R인 불의 반달. inner가 있으면 안쪽에 속불을 하나 더 겹쳐요
  function moon(c, yaw, R, color, inner, secs = 0.3) {
    const sx = Math.sin(yaw), cz = Math.cos(yaw), a = R - 0.9, b = R * 0.55 - 0.4; F.fx('crescent', at(c.x + sx * a, c.y + 0.75, c.z + cz * a), yaw, { long: 0.9, secs, color, size: R * 1.7 });
    if (inner) F.fx('crescent', at(c.x + sx * b, c.y + 0.86, c.z + cz * b), yaw, { long: 0.9, secs: secs * 0.85, color: inner, size: R * 1.15 });
  }
  // 굵은 칼자국 하나. d는 앞으로, h는 위로 떨어진 자리
  const brush = (c, yaw, ang, size, color, width = 1.8, d = 1, h = 0.95, secs = 0.3) => F.fx('slash', at(c.x + Math.sin(yaw) * d, c.y + h, c.z + Math.cos(yaw) * d), { angle: ang, size, color, secs, width });
  function circle(c, r, n, size, color, secs = 0.45) { const m = few(n), a0 = rnd(TAU); for (let i = 0; i < m; i++) flame(out(a0 + (i * TAU) / m, r, c), size * rnd(0.85, 1.15), color, secs); }
  // 칼이 지나간 자리를 따라 불길이 차례로 솟아요. a0에서 a1까지 n개
  function trail(c, n, a0, a1, r, size, color, gap = 0.028) { const m = few(n); for (let i = 0; i < m; i++) when(i * gap, () => flame(out(a0 + ((a1 - a0) * (i + 0.5)) / m, r, c), size * rnd(0.85, 1.15), color, 0.5)); }
  // c에서 사방으로 뻗는 금 n줄. 줄기가 넉넉하면 두 마디로 꺾어 그려요
  function star(c, n, long, color, secs = 0.75) {
    const m = few(n), two = m * 2 <= (view.low ? 6 : 14), a0 = rnd(TAU), h = 0.14 + long * (two ? 0.02 : 0.03);
    for (let i = 0; i < m; i++) {
      const a = a0 + (i * TAU) / m, root = out(a, 0.3, c, h), b = out(a, long * 0.5, c, h), end = out(a + rnd(-0.22, 0.22), long * rnd(0.85, 1.05), c, h);
      if (two) { seam(root, b, color, secs, 1.6); seam(b, end, color, secs, 1.1); } else seam(root, end, color, secs, 1.4);
    }
  }
  // 칼끝에 불이 붙어요. 힘을 모으는 동안 불티가 튀어요
  function kindle(secs, color) { const fig = F.me.fig, m = clamp(Math.round(secs / 0.1), 1, 5); F.fx('glint', fig.tip, { secs: secs + 0.08, size: 0.6, color }); for (let i = 0; i < m; i++) when(i * 0.1, () => sparks(fig.tip, 4, color, 0.5)); }
  // 둘레의 기운을 칼끝에 모아요
  function gather(secs, color, n = 5) { const m = few(n), a0 = rnd(TAU); for (let i = 0; i < m; i++) F.fx('flow', out(a0 + (i * TAU) / m, rnd(2, 3), F.me, rnd(0.2, 2)), F.me.fig.tip, { n: 4, color, secs }); }
  // 땅이 터지는 큰 한 방: 갈라진 땅, 솟는 불길, 검은 연기, 빛살. r은 크기(m), hard는 세기
  function boom(c, r, color, inner, hard = 1) {
    const g = spot(c.x, c.z); crack(g, color, 0.6 + hard * 0.25); flame(g, r * 1.5, color, 0.58); flame(g, r * 0.9, inner, 0.44); ringAt(g, inner, r * 2.2, 0.5);
    F.fx('burst', g, { color: inner, size: r * 0.95, secs: 0.6 }); soot(g, 5 + hard * 5); sparks(at(g.x, g.y + 0.4, g.z), 10 + hard * 7, inner, 1.2 + hard * 0.4);
    F.shake(0.026 * hard); F.snd('boom', { gain: Math.min(1, 0.55 + hard * 0.2), rate: Math.max(0.75, 1.2 - hard * 0.14) });
  }

  // ── 맞히기 ──
  // 불이 붙어요. 3초 동안 0.5초마다 조금씩 타요
  function sear(e) { if (!live(e)) return; const q = F.stat.atk * (0.03 + 0.006 * F.job); e.burnQ = e.burn > 0 ? Math.max(e.burnQ || 0, q) : q; e.burn = Math.max(e.burn || 0, 3); }
  function fling(e, c, r) { if (!live(e) || e.boss) return; const dx = e.x - c.x, dz = e.z - c.z, w = (r * (e.big ? 0.4 : 1)) / Math.max(0.4, Math.hypot(dx, dz)); F.shove(e, dx * w, dz * w); }
  // test에 걸린 적을 한꺼번에 맞히고 불을 붙여요. 첫째만 크게 그리고 셋째부터는 조용해요
  // o: big 큰 한 방, soft 칼자국 없이 태우기만, clip 벤 쪽, stun 기절 초, seen 한 번씩만 맞게, fling 바깥으로 날리는 거리(from에서), push 앞으로 미는 거리(a 쪽으로)
  function smite(test, k, o = NONE) {
    const list = F.foes.filter((e) => live(e) && !(o.seen && o.seen.has(e)) && test(e)).sort((a, b) => a.d - b.d), color = o.color || ink(); let i = 0;
    for (const e of list) {
      if (!live(e)) continue; if (o.seen) o.seen.add(e);
      F.strike(e, F.roll(k), { main: i === 0 && !o.soft, big: !!o.big, clip: o.clip, stun: o.stun || 0, color, quiet: i > (o.soft ? 0 : 1) }); i++; if (!live(e)) continue;
      sear(e); if (o.fling) fling(e, o.from || F.me, o.fling); if (o.push && !e.boss) { const w = o.push * (e.big ? 0.4 : 1); F.shove(e, Math.sin(o.a) * w, Math.cos(o.a) * w); }
    }
    return i;
  }
  const inRing = (c, r) => (e) => F.gapOf(e, c) < r;
  const inFan = (c, r, half, yaw) => (e) => { const d = F.gapOf(e, c); return d < r && (d < 0.9 || Math.abs(angDiff(yaw, F.toward(c, e))) < half); };
  // (x, z)에서 yaw 쪽으로 from부터 head미터까지, 폭 wide인 줄
  const inLane = (x, z, yaw, head, wide, from = -0.4) => { const sx = Math.sin(yaw), cz = Math.cos(yaw); return (e) => { const dx = e.x - x, dz = e.z - z, u = dx * sx + dz * cz; return u > from && u < head + 0.35 && Math.abs(dx * cz - dz * sx) < wide * 0.5 + 0.35; }; };
  const times = (cut, max, test) => (e) => { if (!test(e)) return false; const m = cut.get(e) || 0; if (m >= max) return false; cut.set(e, m + 1); return true; }; // 한 적이 max번까지만 맞게

  // ── 노리기와 움직이기 ──
  const face = (f, r) => { const me = F.me, o = F.keep(f, r); if (o) me.yaw = F.toward(me, o); return o; };
  const close = (o, want, max) => { if (!live(o)) return; const me = F.me, step = clamp(F.gapOf(o, me) - want, 0, max), a = F.toward(me, o); if (step > 0.02) F.shove(me, Math.sin(a) * step, Math.cos(a) * step); }; // 거리가 남으면 파고들어요
  const near = (r, max, f) => F.around(r, max, live(f) && F.gapOf(f, F.me) < r + 1 ? f : null).filter(live);
  function thick(f, reach, r) { // 적이 가장 많이 모인 자리
    const list = near(reach, 12, f); let best = null, most = 0; for (const a of list) { let m = a.boss ? 4 : 0; for (const b of list) if (F.gapOf(a, b) < r) m++; if (m > most) { most = m; best = a; } }
    if (!best) return out(F.me.yaw, Math.min(2, reach * 0.5)); let x = 0, z = 0, m = 0; for (const b of list) if (F.gapOf(best, b) < r) { x += b.x; z += b.z; m++; } return spot(x / m, z / m);
  }
  // (x, z)까지 h미터 높이로 뛰어 secs초 뒤에 내리찍어요. 들판이 매 프레임 키를 땅으로 끌어내려서, 깎일 만큼 미리 더해 둬요. 뛰다가 쓰러지면 땅에 내려놓아요
  function leap(x, z, h, secs, land) {
    const x0 = F.me.x, z0 = F.me.z; let done = 0;
    F.run(secs, (t, dt) => {
      if (!F.ok()) return; const me = F.me, k = Math.min(1, t / secs), d = k - done; done = k; F.slide(me, (x - x0) * d, (z - z0) * d); me.ix = me.iz = 0;
      me.y = F.ground(me.x, me.z) + h * Math.sin(Math.PI * Math.pow(k, 1.6)) * Math.exp(16 * dt);
    }, () => { const me = F.me; if (!me) return; me.y = F.ground(me.x, me.z); if (F.ok() && done >= 1) land(me); }); // 다 뛰었을 때만 내리찍어요
  }

  // ── 달리는 불 ──
  // 불의 반달을 날려요. seen에 든 적은 이미 베인 적이라 그냥 지나가요
  function gale(c, yaw, long, wide, k, color, seen, secs = 0.36) {
    let mark = 1.6; F.fx('crescent', at(c.x + Math.sin(yaw) * 0.6, c.y + 0.75, c.z + Math.cos(yaw) * 0.6), yaw, { long, secs, color, size: wide * 1.05 });
    F.run(secs, (t) => {
      if (!F.ok()) return; const u = 0.6 + long * Math.min(1, t / secs); if (u > mark) { mark = u + 1.9; flame(out(yaw, u, c), 0.9 + wide * 0.18, color, 0.42); }
      smite(inLane(c.x, c.z, yaw, u, wide), k, { seen, big: true, push: 0.4, a: yaw, color });
    });
  }
  // 땅에 난 금을 따라 불길이 달려요. yaws는 갈래마다의 각. o.again이면 이미 난 금에서 한 번 더 솟는 불길이라 금은 새로 긋지 않아요
  function fissure(c, yaws, long, wide, k, color, o = NONE) {
    const seen = new Set(), from = 0.9, many = yaws.length, N = many > 3 ? 2 : many > 1 ? (view.low ? 2 : 4) : clamp(Math.round((long - from) / 1.2), 2, view.low ? 5 : 8);
    const secs = (long - from) / (o.speed || 24), h = 0.12 + ((long - from) / N) * 0.05, last = yaws.map((a) => out(a, from, c, h)); let j = 0;
    F.run(secs, (t) => {
      if (!F.ok()) return; const q = Math.min(1, t / secs);
      while (j < N && q >= (j + 1) / N - 1e-6) {
        const far = from + ((long - from) * (j + 1)) / N;
        yaws.forEach((a, i) => { const g = out(a, far, c, h); if (!o.again) seam(last[i], g, color, 0.75, many > 1 ? 1.3 : 1.6); last[i] = g; if (many < 3 || (i + j) % 2 === 0) flame(g, (o.again ? 1.8 : 1.2) + (0.6 * (j + 1)) / N, o.again ? hot() : color, 0.5); });
        j++;
      }
      for (const a of yaws) smite(inLane(c.x, c.z, a, from + (long - from) * q, wide), k, { seen, big: true, push: 0.35, a, color });
    });
  }
  return { ink, hot, pow, when, here, mid, spot, out, angle, chop, along, flame, ringAt, crack, seam, sparks, soot, embers, ghost, flash, moon, brush, circle, trail, star, kindle, gather, boom, sear, fling, smite, inRing, inFan, inLane, times, face, close, near, thick, leap, gale, fissure };
}

// ───────── 기본 공격: 오른쪽, 왼쪽으로 크게 베고 세 번째에 땅을 내리찍어요. 벤 자리에 불이 남고, 찍은 자리에서 금이 뻗어요 ─────────
let beat = 0, wild = null; // wild는 불길을 날리는 강화가 켜져 있는 동안만 있어요
function basic(F, f, T) {
  const { ink, hot, here, out, angle, chop, flame, ringAt, crack, seam, sparks, moon, brush, trail, sear, inFan, gale } = tools(F);
  const j = clamp(F.job, 0, 5), C = ink(), H = hot(), turnN = beat++ % 3, smash = turnN === 2, clip = smash ? 'overhead' : F.flip(turnN), R = HIT.reach[j], me0 = F.me;
  const haste = Math.max(0.5, (F.stat.haste || 1) + (F.rage ? F.rage.haste || 0 : 0)), wind = clamp(0.3 / haste, 0.14, 0.3), q = F.roll(T.dmg * HIT.beat[turnN]), step = clamp(F.gapOf(f, me0) - 1.3, 0, 1.1);
  f.due += q.dmg; me0.fig.play(clip, { wind, hold: 0.12 }); F.snd('swingBig', { gain: smash ? 0.72 : 0.55, rate: (smash ? 0.74 : 0.86) * rnd(0.97, 1.05) }); if (step > 0.02) F.shove(me0, Math.sin(me0.yaw) * step, Math.cos(me0.yaw) * step);
  F.later(wind, () => {
    f.due = Math.max(0, f.due - q.dmg); const o = F.ok() && F.keep(f, R + 0.5); if (!live(o)) return;
    const me = F.me, yaw = F.toward(me, o), c = here(), s = clip === 'slashL' ? -1 : 1, part = { dmg: q.dmg * HIT.more, crit: false }, inside = inFan(c, smash ? R + 0.3 : R, HIT.half[j], yaw), seen = new Set([o]);
    if (smash) {
      const g = out(yaw, clamp(F.gapOf(o, c), 1, R * 0.55), c), m = HIT.crack[j]; brush(c, yaw, chop(yaw), 2.6 + j * 0.42, C, 1.9 + j * 0.12, 0.9, 1.15); flame(g, 1.5 + j * 0.32, C, 0.5); ringAt(g, H, 2.2 + j * 0.7, 0.34); sparks(at(g.x, g.y + 0.3, g.z), 6 + j * 2, H, 1.1); F.fx('dust', g, { n: 6 + j, size: 1 + j * 0.1 });
      for (let i = 0; i < m; i++) { const e = out(yaw + (i - (m - 1) / 2) * 0.62, R * 1.05, c, 0.16); seam(at(g.x, g.y + 0.1, g.z), e, C, 0.55, 1.1 + j * 0.1); flame(e, 0.9 + j * 0.15, H, 0.42); }
      if (j > 2) crack(g, C, 0.35); if (me.fig.squash) me.fig.squash(0.4); F.shake(0.008 + j * 0.003); F.snd('boom', { gain: 0.26 + j * 0.05, rate: 1.35 - j * 0.05 });
    } else {
      const a = HIT.half[j] * 0.85; moon(c, yaw, R, C, j > 1 ? H : null, 0.27); brush(c, yaw, angle(clip), 2.5 + j * 0.42, C, 1.6 + j * 0.12); trail(c, HIT.fire[j], yaw - a * s, yaw + a * s, R * 0.8, 0.85 + j * 0.14, C, 0.03);
      if (j > 3) F.fx('crescent', at(c.x + Math.sin(yaw), c.y + 0.7, c.z + Math.cos(yaw)), yaw, { long: R * 0.95, secs: 0.32, color: H, size: R * 0.8 }); // 4차부터는 칼바람이 앞으로 뻗어요
    }
    F.strike(o, q, { main: true, big: smash, clip, color: C }); sear(o);
    for (const e of F.foes.slice()) if (e !== o && live(e) && inside(e)) { seen.add(e); F.strike(e, part, { clip, quiet: true, color: C }); sear(e); }
    if (wild) gale(c, yaw, 6, wild.wide, T.dmg * HIT.wild, smash ? C : H, seen);
  });
}

// ───────── 기술 함수: (노린 적, 숫자, 세기) => 동작이 걸리는 초 ─────────
const TRI = [{ at: 0, wind: 0.22, s: 0.78, clip: 'slashR' }, { at: 0.34, wind: 0.26, s: 1.02, clip: 'slashL' }, { at: 0.72, wind: 0.38, s: 1.36, clip: 'overhead' }]; // 삼첩도의 세 박자. s는 칼의 크기
const acts = (F) => {
  const { ink, hot, pow, when, here, mid, spot, out, angle, chop, along, flame, ringAt, crack, sparks, soot, embers, ghost, flash, moon, brush, circle, trail, star, kindle, gather, boom, sear, smite, inRing, inFan, inLane, times, face, close, near, thick, leap, gale, fissure } = tools(F);
  const halt = {}, stopOf = (key) => { const q = halt[key]; halt[key] = null; if (q) q(); }; // 이어지는 기술을 다시 쓰면 앞의 것은 거둬요

  // 반월화: 칼을 한껏 젖혔다가 앞을 반달 모양으로 크게 베요. 벤 자리를 따라 불이 남아요. fly가 있으면 불의 반달이 그만큼 더 날아가요
  function daCleave(f, n, p) {
    const C = ink(n), H = hot(), k = pow(n, p), lead = 0.34; close(face(f, n.r + 1.5), 1.6, 1); F.me.fig.play('slashR', { wind: lead, hold: 0.22 }); F.snd('swingBig', { gain: 0.85, rate: 0.72 }); kindle(lead, H);
    when(lead, (me) => {
      const yaw = me.yaw, c = here(), seen = new Set(); moon(c, yaw, n.wide, C, H, 0.34); brush(c, yaw, angle('slashR'), n.wide * 1.2, C, 2.2); trail(c, 6, yaw - 1.3, yaw + 1.3, n.wide * 0.82, 1.5, C);
      smite(inFan(c, n.wide, 1.5, yaw), k, { big: true, clip: 'slashR', seen, fling: 0.7, color: C }); F.shove(me, Math.sin(yaw) * 0.25, Math.cos(yaw) * 0.25); F.shake(0.024); F.snd('whirl', { gain: 0.4, rate: 0.75 }); F.snd('boom', { gain: 0.3, rate: 1.3 });
      if (n.fly) gale(c, yaw, n.wide + n.fly, n.wide, k, H, seen, 0.42);
    });
    return lead + 0.26;
  }

  // 화맥참: 땅을 내리치면 금이 달려가고 그 위로 불길이 솟아요. 금이 식기 전에 한 번 더 뿜어요. count는 갈래의 수
  function daRift(f, n, p) {
    const C = ink(n), H = hot(), k = pow(n, p), lead = 0.34, N = n.count || 1; face(f, n.r + 2); F.me.fig.play('overhead', { wind: lead, hold: 0.24 }); F.snd('swingBig', { gain: 0.85, rate: 0.7 }); kindle(lead, H);
    when(lead, (me) => {
      const yaw = me.yaw, c = here(), g = out(yaw, 1.1, c), yaws = Array.from({ length: N }, (_, i) => yaw + (i - (N - 1) / 2) * 0.5);
      brush(c, yaw, chop(yaw), 3.4, C, 2.2, 0.9, 1.2); crack(g, C, 0.8); flame(g, 2.2, H); sparks(at(g.x, g.y + 0.3, g.z), 12, H, 1.3); F.shake(0.03); F.snd('boom', { gain: 0.6, rate: 1.1 }); F.snd('quake', { gain: 0.5 });
      for (let i = 0; i < n.hits; i++) when(i * 0.32, () => { if (i) { F.snd('boom', { gain: 0.45, rate: 1.25 }); F.shake(0.018); } fissure(c, yaws, n.long, n.wide, k, i % 2 ? H : C, { again: i > 0, speed: i ? 36 : 24 }); });
    });
    return lead + 0.3;
  }

  // 삼첩도: 오른쪽, 왼쪽, 내리찍기. 벨 때마다 칼의 기운이 커져요
  function daTriple(f, n, p) {
    const C = ink(n), H = hot(), k = pow(n, p);
    TRI.forEach((q, i) => {
      const last = i === TRI.length - 1, R = n.wide * q.s, s = q.clip === 'slashL' ? -1 : 1; let on = true; // 둘레에 적이 없으면 남은 박자는 쉬어요
      when(q.at, (me) => { if (i && !F.crowd(7)) { on = false; return; } close(face(f, n.r + 2), 1.5, 1.2); me.fig.play(q.clip, { wind: q.wind, hold: last ? 0.28 : 0.02 }); F.snd('swingBig', { gain: 0.6 + i * 0.14, rate: 0.96 - i * 0.13 }); if (last) kindle(q.wind, H); });
      when(q.at + q.wind, (me) => {
        if (!on) return; const yaw = me.yaw, c = here(), seen = new Set(); moon(c, yaw, R, C, i ? H : null, 0.28 + i * 0.03);
        if (last) { brush(c, yaw, chop(yaw), R * 1.2, C, 2.5, 1, 1.3, 0.34); boom(out(yaw, R * 0.42, c), R * 0.62, C, H, 1.1); trail(c, 5, yaw - 1.2, yaw + 1.2, R * 0.88, 1.7, H); if (me.fig.squash) me.fig.squash(0.6); } else { brush(c, yaw, angle(q.clip), R * 1.15, C, 1.8 + i * 0.3); trail(c, 3 + i, yaw - 1.2 * s, yaw + 1.2 * s, R * 0.82, 1.1 + i * 0.3, C); F.shake(0.012 + i * 0.006); }
        smite(inFan(c, R, 1.45 + i * 0.12, yaw), k, { big: true, clip: q.clip, seen, fling: last ? 1 : 0.15, color: C });
        if (n.fly) gale(c, yaw, R + n.fly, R * 0.95, k, i % 2 ? H : C, seen);
      });
    });
    return 1.26;
  }

  // 염차륜: 불타는 칼바람이 땅을 구르며 걸린 적을 끌고 가요. 덩치 큰 적에게 닿으면 다 베고서야 지나가요. count는 바퀴의 수
  function daRoll(f, n, p) {
    const C = ink(n), H = hot(), k = pow(n, p), lead = 0.32, N = n.count || 1, cut = new Map(); face(f, n.r + 2); F.me.fig.play('spin', { wind: lead, hold: 0.2 }); F.snd('swingBig', { gain: 0.85, rate: 0.7 }); kindle(lead, H);
    when(lead, (me) => { const c = here(), yaw = me.yaw; moon(c, yaw, 2.8, C, H); F.shake(0.022); F.snd('whirl', { gain: 0.85, rate: 0.68 }); F.snd('boom', { gain: 0.35, rate: 1.3 }); for (let i = 0; i < N; i++) wheel(c, yaw + (i - (N - 1) / 2) * 0.5, n, k, C, H, cut, i); });
    return lead + 0.3;
  }
  function wheel(c, yaw, n, k, C, H, cut, order) {
    const sx = Math.sin(yaw), cz = Math.cos(yaw), r = n.wide, left = (e) => (cut.get(e) || 0) < n.hits, spotNow = () => spot(c.x + sx * u, c.z + cz * u); let u = 1, tick = 0, draw = 0, i = order, age = 0, over = false;
    const stop = F.run(2.2, (t, dt) => {
      if (!F.ok() || over) return; age = t; const g = spotNow(), inside = inRing(g, r + 0.35), held = F.foes.some((e) => live(e) && (e.boss || e.big) && inside(e) && left(e)), v = held ? 1.5 : 8.2; u += v * dt;
      if ((tick -= dt) <= 0) { tick = 0.09; smite(times(cut, n.hits, inside), k, { big: i % 3 === 0, clip: F.flip(i), push: 0.55, a: yaw, color: C }); }
      if ((draw -= dt) <= 0) {
        draw = view.low ? 0.12 : 0.075; i++; const a = i * 1.9;
        for (const b of [a, a + Math.PI]) F.fx('crescent', at(g.x + Math.sin(b) * r * 0.55, g.y + 0.75, g.z + Math.cos(b) * r * 0.55), b, { long: r * 0.3, secs: 0.17, color: b === a ? C : H, size: r * 1.5 }); // 빙빙 도는 두 날
        F.fx('slash', at(g.x, g.y + 0.9, g.z), { angle: a, size: r * 1.8, color: i % 2 ? H : C, secs: 0.16, width: 1.5 }); if (i % 2 === 0) flame(g, r * 0.95, C, 0.45); if (i % 4 === 0) F.fx('vortex', g, { r: r * 1.1, secs: 0.4, color: H, turns: 2 }); if (i % 5 === 0) F.snd('whirl', { gain: 0.45, rate: 0.8 });
      }
      if (u >= n.long) { over = true; stop(); }
    }, () => { if (!F.ok() || !(over || age >= 2.2)) return; const g = spotNow(); flame(g, r * 1.9, C, 0.5); flame(g, r * 1.1, H, 0.4); ringAt(g, H, r * 2.6, 0.4); soot(g, 6); F.shake(0.018); F.snd('boom', { gain: 0.5, rate: 1.15 }); });
  }

  // 낙일격: 높이 뛰어올라 내리찍어요. 땅이 별 모양으로 갈라지고, 뒤이어 불의 고리가 둘레를 날려요
  function daLeap(f, n, p) {
    const C = ink(n), H = hot(), k = pow(n, p), R = n.wide, air = 0.5, me0 = F.me, o = face(f, n.r + 1.5), yaw = me0.yaw, d = o ? clamp(F.gapOf(o, me0) - 1.1, 0, n.r + 0.5) : 2, c0 = here();
    me0.fig.play('overhead', { wind: air, hold: 0.34 }); F.snd('swingBig', { gain: 0.8, rate: 0.7 }); F.fx('dust', c0, { n: 10, size: 1.3 }); ringAt(c0, H, 2.6, 0.3); kindle(air, H); ghost(C, 0.4); for (let i = 1; i < 4; i++) when(i * 0.11, () => ghost(i % 2 ? H : C, 0.3)); // 뛰어오르는 동안의 잔상
    leap(me0.x + Math.sin(yaw) * d, me0.z + Math.cos(yaw) * d, n.tall || 2.6, air, (me) => {
      const c = here(), g = out(me.yaw, 1, c); brush(c, me.yaw, chop(me.yaw), 5.2, C, 2.6, 0.9, 1.5, 0.34); boom(g, R * 0.7, C, H, 1.6); star(g, n.count || 5, R, C, 0.9); if (me.fig.squash) me.fig.squash(1);
      flash(C, 0.35, 0.14); F.slow(0.3, 0.08); smite(inRing(g, R), k, { big: true, clip: 'slashR', fling: 0.3, from: g, color: C });
      when(0.24, () => { circle(g, R * 0.85, 7, 2.1, H, 0.55); ringAt(g, C, R * 2.4, 0.5); F.fx('vortex', spot(g.x, g.z), { r: R, secs: 0.55, color: C, turns: 1 }); F.shake(0.03); F.snd('quake', { gain: 0.7, rate: 0.9 }); smite(inRing(g, R + 0.4), k, { big: true, fling: 1.7, from: g, color: H }); });
    });
    return air + 0.4;
  }

  // 천열참: 칼에 불을 모았다가 화면 끝까지 닿는 한칼. 갈라진 금이 잠깐 뒤 한꺼번에 터져요. count가 둘을 넘으면 양옆으로도 갈라져요
  function daSever(f, n, p) {
    const C = ink(n), H = hot(), k = pow(n, p), L = n.long, lead = 0.52, side = (n.count || 1) > 1 ? 0.34 : 0, me0 = F.me; face(f, n.r + 2);
    me0.fig.play('overhead', { wind: lead, hold: 0.42 }); F.snd('drum', { gain: 0.6 }); F.snd('whirl', { gain: 0.7, rate: 0.6 }); kindle(lead, H); gather(lead, H, 6); ringAt(me0, H, 6, lead); flash(H, 0.35, lead);
    when(lead, (me) => {
      const yaw = me.yaw, c = here(), yaws = side ? [yaw - side, yaw, yaw + side] : [yaw]; F.slow(0.3, 0.1); F.shake(0.055); flash(C, 0.5, 0.16); F.snd('boom', { gain: 1, rate: 0.82 }); F.snd('swingBig', { gain: 0.8, rate: 0.6 }); if (me.fig.squash) me.fig.squash(0.8);
      brush(c, yaw, along(yaw), L * 0.72, H, 2.6, L * 0.4, 1, 0.38); brush(c, yaw, chop(yaw), 5.2, C, 2.6, 0.9, 1.6, 0.34);
      for (let i = 0; i < 4; i++) when(i * 0.05, () => { const u = 0.6 + i * L * 0.2; F.fx('crescent', at(c.x + Math.sin(yaw) * u, c.y + 0.9, c.z + Math.cos(yaw) * u), yaw, { long: L * 0.38, secs: 0.32, color: i % 2 ? H : C, size: n.wide * (1 + i * 0.22) }); }); // 나아갈수록 커지는 불의 반달
      for (let i = 0; i < 3; i++) when(i * 0.1, () => crack(out(yaw, 1.8 + i * L * 0.33, c), C, 0.9));
      fissure(c, yaws, L, n.wide, k, C, { speed: 44 });
      when(0.44, () => {
        const lanes = yaws.map((a) => inLane(c.x, c.z, a, L, n.wide * 1.15)); F.shake(0.05); F.snd('boom', { gain: 0.95, rate: 1 }); F.snd('quake', { gain: 0.7, rate: 0.85 }); flash(H, 0.3, 0.12);
        for (const a of yaws) { const core = a === yaw, m = few(core ? 5 : 2); for (let j = 0; j < m; j++) { const g = out(a, (L * (j + 0.7)) / (m + 0.3), c); flame(g, core ? 3 : 2.2, j % 2 ? H : C, 0.55); if (core && j % 2 === 0) { F.fx('burst', g, { color: H, size: 3, secs: 0.6 }); soot(g, 6); } } }
        smite((e) => lanes.some((q) => q(e)), k, { big: true, fling: 1.2, from: c, color: H });
      });
    });
    return lead + 0.55;
  }

  // 염환참: 칼끝을 따라 둘레에 불이 붙고, 한 바퀴를 다 돌면 바깥으로 터져 나가요. count는 겹겹이 퍼지는 고리의 수
  function daRing(f, n, p) {
    face(f, n.r + 1.5); const C = ink(n), H = hot(), R = n.wide, lead = 0.28, N = n.count || 1, M = few(6), a0 = F.me.yaw - 1.6; F.me.fig.play('spin', { wind: lead, hold: 0.14 }); F.snd('swingBig', { gain: 0.85, rate: 0.75 });
    for (let i = 0; i < M; i++) when(0.05 + (i * lead) / M, () => flame(out(a0 + (i * TAU) / M, R * 0.6), 1.4, C, 0.36));
    when(lead, () => {
      const c = here(); for (let i = 0; i < 5; i++) F.fx('crescent', at(c.x, c.y + 0.75, c.z), a0 + (i * TAU) / 5, { long: R * 0.85, secs: 0.32, color: i % 2 ? H : C, size: R * 0.85 });
      F.fx('vortex', spot(c.x, c.z), { r: R, secs: 0.5, color: C, turns: 1 }); ringAt(c, H, R * 2.2, 0.45); for (let i = 0; i < N; i++) when(0.05 + i * 0.18, () => { circle(c, R * (0.95 + i * 0.34), 7 + i * 2, 1.6 + i * 0.4, i % 2 ? H : C, 0.5); if (i) { ringAt(c, C, R * 3, 0.4); F.snd('boom', { gain: 0.45, rate: 1.15 }); } });
      smite(inRing(c, R + 0.2), pow(n, p), { big: true, clip: 'slashR', fling: 0.9, color: C }); F.shake(0.026); F.snd('whirl', { gain: 0.6, rate: 0.7 }); F.snd('boom', { gain: 0.4, rate: 1.25 });
    });
    return lead + 0.24;
  }

  // 작열지: 칼을 꽂은 자리에서 땅이 녹아 끓어요. 그 위의 적은 계속 타요. jets는 한 번에 솟는 불길의 수
  function daScorch(f, n, p) {
    const C = ink(n), H = hot(), k = pow(n, p), R = n.wide, lead = 0.32, gap = n.secs / n.hits; close(face(f, n.r + 1.5), 1.5, 1); F.me.fig.play('overhead', { wind: lead, hold: 0.3 }); F.snd('swingBig', { gain: 0.8, rate: 0.75 }); kindle(lead, H);
    when(lead, (me) => {
      const g = out(me.yaw, 0.9), lava = F.fx('pool', g, { kind: 'venom', r: R, n: 7, secs: n.secs, color: C }); let i = 0; crack(g, C, 0.8); star(g, 5, R, C, 0.8); sparks(at(g.x, g.y + 0.3, g.z), 14, H, 1.3); F.shake(0.03); F.snd('boom', { gain: 0.65, rate: 1 }); F.snd('quake', { gain: 0.4 });
      F.run(n.secs, (t) => {
        if (!F.ok() || i >= n.hits || t < i * gap + 0.12) return; const s = i++, m = Math.min(n.jets || 2, view.low ? 3 : 9); for (let j = 0; j < m; j++) flame(out(rnd(TAU), R * Math.sqrt(rnd(0.05, 0.9)), g), rnd(1.1, 1.7) * (1 + m * 0.05), j % 2 ? H : C, 0.5);
        if (s % 3 === 1) embers(g, R * 0.9, C, 12, 1.1); if (s % 2) F.snd('boom', { gain: 0.16, rate: 1.5 }); smite(inRing(g, R + 0.2), k, { soft: true, color: C });
      }, () => { if (lava && lava.stop) lava.stop(); });
    });
    return lead + 0.28;
  }

  // 지축격: 땅을 세 번 내리쳐요. 칠수록 울림이 넓어지고, 마지막에 땅이 갈라지며 적이 기절해요. twin이면 끝에 불기둥이 빙 둘러 솟아요
  function daQuake(f, n, p) {
    const C = ink(n), H = hot(), k = pow(n, p), lead = 0.3, gap = 0.4; close(face(f, n.r + 1.5), 1.5, 1);
    for (let i = 0; i < n.hits; i++) {
      const last = i === n.hits - 1; when(i * gap, (me) => { me.fig.play('overhead', { wind: lead, hold: last ? 0.3 : 0 }); F.snd('swingBig', { gain: 0.55 + i * 0.12, rate: 0.9 - i * 0.1 }); });
      when(i * gap + lead, (me) => {
        const g = out(me.yaw, 1.1), R = n.wide * lerp(0.72, 1, i / Math.max(1, n.hits - 1)); crack(g, i % 2 ? H : C, 0.5); ringAt(g, C, R * 2.2, 0.5); ringAt(g, H, R * 1.4, 0.36); circle(g, R * 0.6, 4 + i, 1.3 + i * 0.45, i % 2 ? H : C, 0.48); if (me.fig.squash) me.fig.squash(0.4 + i * 0.2);
        if (last) { star(g, n.count || 4, R, C, 0.85); F.fx('burst', g, { color: H, size: 4.4, secs: 0.7 }); soot(g, 12); flash(C, 0.3, 0.12); if (n.twin) when(0.1, () => { circle(g, R * 0.95, 8, 2.6, H, 0.6); ringAt(g, C, R * 3, 0.5); F.snd('boom', { gain: 0.5, rate: 0.9 }); }); }
        F.shake(0.024 + i * 0.011); F.snd('quake', { gain: 0.5 + i * 0.15, rate: 1 - i * 0.08 }); F.snd('boom', { gain: 0.45 + i * 0.2, rate: 1.2 - i * 0.12 }); smite(inRing(g, R), k, { big: last, fling: last ? 0.9 : 0, from: g, stun: last ? n.stun : 0, color: C });
      });
    }
    return n.hits * gap + 0.2;
  }

  // 분화진: 적들의 발밑에서 불기둥이 차례로 솟아요. tall은 기둥의 크기
  function daErupt(f, n, p) {
    const C = ink(n), H = hot(), k = pow(n, p), lead = 0.3, gap = 0.1, S = n.tall || 1, R = 2.5 * S; face(f, n.r + 2); F.me.fig.play('overhead', { wind: lead, hold: 0.36 }); F.snd('swingBig', { gain: 0.8, rate: 0.74 }); kindle(lead, H);
    when(lead, (me) => { const g = out(me.yaw, 1); crack(g, C, 0.6); star(g, 5, n.wide * 0.75, C, 0.9); F.shake(0.024); F.snd('quake', { gain: 0.6 }); });
    for (let i = 0; i < n.hits; i++) when(lead + 0.08 + i * gap, () => {
      const list = near(n.wide + 1, 8, f), o = list.length ? list[i % list.length] : null, g = o ? spot(o.x, o.z) : out(rnd(TAU), rnd(1.2, n.wide * 0.8)), A = i % 2 ? H : C, B = i % 2 ? C : H;
      F.fx('burst', g, { color: A, size: 2.1 * S, secs: 0.44 }); flame(g, 1.8 * S, B, 0.46); sparks(at(g.x, g.y + 0.5, g.z), 6, B, 1.4); if (i % 3 === 0) soot(g, 4, 1.4); F.snd('boom', { gain: 0.4, rate: 1.35 - i * 0.03 }); F.shake(0.012);
      smite(inRing(g, R), k, { big: i % 3 === 0, clip: F.flip(i), fling: 0.12, from: g, color: C });
    });
    return lead + 0.42;
  }

  // 노도화: 좌우로 휘두를 때마다 넓은 불의 파도가 적을 밀고 나가요
  function daWave(f, n, p) {
    const C = ink(n), H = hot(), k = pow(n, p), gap = 0.32;
    for (let i = 0; i < n.hits; i++) {
      const last = i === n.hits - 1, clip = F.flip(i); let on = true;
      when(i * gap, (me) => { if (i && !F.crowd(n.long + 1)) { on = false; return; } face(f, n.r + 2); me.fig.play(clip, { wind: 0.2, hold: last ? 0.26 : 0.02 }); F.snd('swingBig', { gain: 0.62, rate: 0.82 + i * 0.05 }); });
      when(i * gap + 0.2, (me) => { if (!on) return; const c = here(), A = i % 2 ? H : C; brush(c, me.yaw, angle(clip), 4.2, A, 2.2); surge(c, me.yaw, n.long, n.wide * (last ? 1.2 : 1), k, A, clip); F.shake(last ? 0.032 : 0.016); F.snd('whirl', { gain: 0.5, rate: 0.7 + i * 0.06 }); if (last) F.snd('boom', { gain: 0.6, rate: 1 }); });
    }
    return n.hits * gap + 0.2;
  }
  function surge(c, yaw, long, wide, k, color, clip) { // 불의 파도 한 겹. 나아갈수록 높아져요
    const sx = Math.sin(yaw), cz = Math.cos(yaw), secs = long / 17, row = view.low ? 2 : wide > 7 ? 4 : 3, seen = new Set(); let mark = 0.9; F.fx('crescent', at(c.x + sx * 0.4, c.y + 0.7, c.z + cz * 0.4), yaw, { long, secs: secs * 1.05, color, size: wide * 1.05 });
    F.run(secs, (t) => {
      if (!F.ok()) return; const u = 0.9 + (long - 0.9) * Math.min(1, t / secs);
      if (u >= mark) { mark = u + 2.4; for (let j = 0; j < row; j++) { const s = ((j + 0.5) / row - 0.5) * wide * 0.92; flame(spot(c.x + sx * u + cz * s, c.z + cz * u - sx * s), 1.6 + u * 0.09, color, 0.46); } }
      smite(inLane(c.x, c.z, yaw, u, wide), k, { seen, big: true, clip, push: 0.9, a: yaw, color });
    });
  }

  // 화옥진: 커다란 불의 고리가 조여들며 적을 가운데로 몰고, 마지막에 칼을 내리쳐 한꺼번에 터뜨려요. twin이면 안쪽에 거꾸로 도는 고리가 하나 더 있어요
  function daCage(f, n, p) {
    const C = ink(n), H = hot(), k = pow(n, p), N = n.hits, secs = 1.5, gap = secs / N, me0 = F.me; face(f, n.r + 2); const q = thick(f, n.r, 3.2), d = Math.max(0.01, F.gapOf(q, me0)), w = Math.min(1, 2.2 / d), g = spot(me0.x + (q.x - me0.x) * w, me0.z + (q.z - me0.z) * w); let i = 0, a = rnd(TAU);
    me0.fig.play('cheer', { wind: 0.18, hold: 0.7 }); F.snd('roar', { gain: 0.6, rate: 0.8 }); flash(C, 0.32, secs * 0.6); kindle(0.4, H); when(secs - 0.42, (me) => { me.fig.play('overhead', { wind: 0.4, hold: 0.32 }); kindle(0.36, H); });
    F.run(secs + 0.02, (t) => {
      if (!F.ok() || i >= N || t < (i + 0.98) * gap) return; const end = i === N - 1, u = i / Math.max(1, N - 1), R = lerp(n.wide, 1.7, Math.pow(u, 0.85)), A = i % 2 ? H : C; i++; a += 0.5;
      if (end) { boom(g, 4, C, H, 2); star(g, 6, n.wide * 0.8, C, 0.95); circle(g, 3, 7, 2.2, H, 0.55); flash(H, 0.5, 0.16); F.slow(0.25, 0.12); F.snd('quake', { gain: 0.9, rate: 0.8 }); smite(inRing(g, n.wide * 0.9), k, { big: true, clip: 'slashR', fling: 1.5, from: g, color: H }); return; }
      const m = few(5), S = 1.4 + 0.8 * u; for (let j = 0; j < m; j++) flame(out(a + (j * TAU) / m, R, g), S, A, 0.34); if (n.twin) for (let j = 0; j < few(3); j++) flame(out(-a * 1.4 + (j * TAU) / few(3), R * 0.55, g), S * 0.85, A === C ? H : C, 0.32);
      F.fx('vortex', g, { r: R, secs: 0.4, color: A, turns: 1 }); ringAt(g, A, R * 2.1, 0.28); F.snd('whirl', { gain: 0.5, rate: 0.68 + i * 0.05 }); F.shake(0.008 + i * 0.002); smite(inRing(g, R + 0.9), k, { soft: true, color: C });
      const next = lerp(n.wide, 1.7, Math.pow(i / Math.max(1, N - 1), 0.85)); for (const e of F.foes) if (live(e) && !e.boss) { const l = F.gapOf(e, g), go = l < R + 0.9 ? l - Math.max(1.2, next * 0.8) : 0; if (go > 0.05) { const v = (go / l) * (e.big ? 0.5 : 1); F.shove(e, (g.x - e.x) * v, (g.z - e.z) * v); } } // 고리에 밀려 가운데로 몰려요
    });
    return secs + 0.2;
  }

  // 파진도: 칼을 뒤로 젖힌 채 적을 밀고 내달리다 끝에서 올려 베요. 지나간 길은 몇 초 동안 타올라요. twin이면 길 양옆으로 불담이 솟아요
  function daCharge(f, n, p) {
    const C = ink(n), H = hot(), k = pow(n, p), W = n.wide, lead = 0.1, secs = 0.26, me0 = F.me, o = face(f, n.r + 1.5), yaw = me0.yaw, sx = Math.sin(yaw), cz = Math.cos(yaw), far = clamp(o ? F.gapOf(o, me0) + 1.1 : n.long, 2.6, n.long), c = here(), seen = new Set();
    me0.fig.play('slashR', { wind: lead + secs, hold: 0.2 }); F.snd('swingBig', { gain: 0.8, rate: 0.82 }); F.fx('dust', c, { n: 8, size: 1.3 }); ringAt(c, H, 2, 0.28); kindle(lead + secs, H);
    when(lead, () => {
      let left = far, mark = 0.2, age = 0; F.snd('whirl', { gain: 0.6, rate: 0.9 });
      F.run(secs, (t, dt) => {
        if (!F.ok()) return; age = t; const me = F.me, d = Math.min(left, (far / secs) * dt); left -= d; F.slide(me, sx * d, cz * d); me.ix = me.iz = 0; const u = (me.x - c.x) * sx + (me.z - c.z) * cz;
        if (u > mark) { mark = u + 1.2; ghost(u > 2.4 ? H : C, 0.3); flame(spot(me.x - sx * 0.4, me.z - cz * 0.4), 1 + W * 0.35, C, 0.5); } smite(inLane(c.x, c.z, yaw, u + 0.7, W), k, { seen, big: true, clip: 'slashR', push: 1, a: yaw, color: C });
      }, () => {
        if (!F.ok() || age < secs) return; const me = F.me, b = here(), went = clamp((b.x - c.x) * sx + (b.z - c.z) * cz, 0.6, n.long), S = 1.7 + W * 0.55; moon(b, yaw, S, C, H); brush(b, yaw, angle('slashL'), S * 1.35, C, 2.1); F.shake(0.024); F.snd('boom', { gain: 0.45, rate: 1.2 });
        smite(inFan(b, S, 1.4, yaw), k, { seen, big: true, clip: 'slashR', fling: 0.9, color: C }); if (me.fig.squash) me.fig.squash(0.5);
        const lava = [0.12, 0.5, 0.88].map((v) => F.fx('pool', spot(c.x + sx * went * v, c.z + cz * went * v), { kind: 'venom', r: W * 0.62, n: 4, secs: n.secs, color: C })), path = inLane(c.x, c.z, yaw, went, W); let next = 0.2;
        if (n.twin) for (let i = 0; i < 3; i++) when(i * 0.06, () => { const v = went * (0.2 + i * 0.35); for (const s of view.low ? [i % 2 ? 1 : -1] : [-1, 1]) flame(spot(c.x + sx * v + cz * s * W * 0.55, c.z + cz * v - sx * s * W * 0.55), 2.4, s > 0 ? H : C, 0.6); });
        F.run(n.secs, (s) => { if (!F.ok() || s < next) return; next += 0.5; flame(out(yaw, rnd(went), c), 0.9 + W * 0.2, H, 0.45); for (const e of F.foes) if (live(e) && path(e)) sear(e); }, () => { for (const v of lava) if (v && v.stop) v.stop(); });
      });
    });
    return lead + secs + 0.24;
  }

  // 인화공: 칼을 치켜들어 둘레의 적을 불길째 끌어당기고, 한데 모인 자리를 내리찍어요
  function daDraw(f, n, p) {
    const C = ink(n), H = hot(), k = pow(n, p), R = n.wide, me0 = F.me; face(f, n.r + 1.5); me0.fig.play('cheer', { wind: 0.14, hold: 0.12 }); F.snd('whirl', { gain: 0.85, rate: 0.6 }); F.fx('vortex', spot(me0.x, me0.z), { r: R, secs: 0.6, color: C, turns: -2 }); ringAt(me0, H, R * 2, 0.45); kindle(0.3, H);
    when(0.14, (me) => {
      const list = F.foes.filter((e) => live(e) && F.gapOf(e, me) < R), m = few(7); list.forEach((e, i) => { if (i < m) F.fx('flow', mid(e), me.fig.tip, { n: 4, color: i % 2 ? H : C, secs: 0.34 }); }); smite(inRing(here(), R), k, { soft: true, color: C });
      for (const e of list) if (live(e) && !e.boss) { const d = F.gapOf(e, me), v = d > 1.35 ? ((d - 1.35) / d) * (e.big ? 0.5 : 1) : 0; F.shove(e, (me.x - e.x) * v, (me.z - e.z) * v); }
    });
    when(0.32, (me) => { me.fig.play('overhead', { wind: 0.34, hold: 0.3 }); F.snd('swingBig', { gain: 0.8, rate: 0.72 }); });
    when(0.66, (me) => {
      const c = here(), g = out(me.yaw, 0.8, c); brush(c, me.yaw, chop(me.yaw), 4, C, 2.3, 0.9, 1.3, 0.32); boom(g, 2.6 + (n.count || 0) * 0.15, C, H, 1.3); circle(g, 2.4, 6, 1.6, C, 0.5); if (n.count) star(g, n.count, R, C, 0.85); if (me.fig.squash) me.fig.squash(0.7);
      F.snd('quake', { gain: 0.5 }); smite(inRing(c, R), k, { big: true, clip: 'slashR', stun: n.stun, fling: 0.4, color: C });
    });
    return 0.92;
  }

  // 염심공, 업화신: 몸에 불을 붙여 강해져요. 곁의 적은 저절로 타요. wave가 있으면 기본 공격마다 불길이 앞으로 날아가요
  function daBlaze(f, n, p) {
    const C = ink(n), H = hot(), R = n.wide, me0 = F.me, mine = n.wave ? { wide: 2.4 + n.wave * 0.6 } : null; let next = 0.3, a = rnd(TAU);
    me0.fig.play('cheer', { wind: 0.2, hold: 0.26 }); F.snd('roar', { gain: 0.6, rate: 1.05 }); F.snd('boom', { gain: 0.5, rate: 1.1 }); F.shake(0.022); flash(C, 0.35, 0.3); F.fx('burst', spot(me0.x, me0.z), { color: H, size: n.wave ? 4.4 : 3, secs: 0.8 }); embers(me0, R, C, 18, 1.2); ringAt(me0, H, R * 2, 0.5); circle(me0, 1.3, 6, n.wave ? 2 : 1.5, C, 0.55);
    F.buff({ secs: n.secs, atk: (n.atk || 0) * (p || 1), haste: n.haste || 0, darts: 0, cut: n.cut || 0, tox: 0, color: C }); stopOf('blaze'); wild = mine;
    halt.blaze = F.run(n.secs, (t) => {
      if (!F.ok() || t < next) return; next += 0.5; a += 1.1; const me = F.me, m = n.wave ? 3 : 2; for (let j = 0; j < m; j++) flame(out(a + (j * TAU) / m, R * 0.72), n.wave ? 1.3 : 1, j % 2 ? H : C, 0.48); // 불꽃이 둘레를 돌아요
      for (const e of F.foes) if (live(e) && F.gapOf(e, me) < R) sear(e); if (n.wave && Math.round(next * 2) % 4 === 0) embers(me, R, H, 10, 1.1);
    }, () => { if (wild === mine) wild = null; });
    return 0.36;
  }

  // 화인장: 칼을 그으면 적마다 불도장이 찍히고, 잠깐 뒤 차례로 터져요. 적이 적으면 도장이 겹쳐서 더 아파요
  function daBrand(f, n, p) {
    const C = ink(n), H = hot(), k = pow(n, p), R = n.wide; face(f, n.r + 2); F.me.fig.play('slashL', { wind: 0.22, hold: 0.16 }); F.snd('swingBig', { gain: 0.7, rate: 0.85 }); kindle(0.22, H);
    when(0.22, (me) => {
      const list = near(n.r + 1, n.count, f), two = list.length < 3 ? 1.5 : 1, c = here(); moon(c, me.yaw, 2.6, C, H); F.snd('skill', { gain: 0.4, rate: 0.8 });
      list.forEach((e, i) => when(i * 0.05, (m) => {
        if (!live(e)) return; let g = spot(e.x, e.z); F.fx('flow', m.fig.tip, mid(e), { n: 5, color: H, secs: 0.14 }); F.fx('impact', mid(e), { color: H, size: 2 }); ringAt(g, C, 2.2, 0.7); F.strike(e, F.roll(k * two), { main: i === 0, big: i === 0, clip: 'slashL', color: C, quiet: i > 1 }); sear(e);
        when(0.35, () => { if (live(e)) { ringAt(e, H, 1.5, 0.35); F.fx('glint', mid(e, 0.9), { secs: 0.35, size: 0.7, color: H }); } }); // 터지기 앞서 한 번 더 달아올라요
        when(0.72, () => {
          if (live(e)) g = spot(e.x, e.z); if (i < 3) crack(g, C, 0.4); flame(g, R * 1.15, C, 0.55); flame(g, R * 0.7, H, 0.42); ringAt(g, H, R * 2.1, 0.4); soot(g, 4); F.shake(0.018); F.snd('boom', { gain: 0.5, rate: 1.1 + i * 0.05 });
          if (live(e)) { F.strike(e, F.roll(k * two), { main: true, big: true, clip: 'slashR', color: C }); sear(e); } smite((q) => q !== e && F.gapOf(q, g) < R, k * (n.more || 0.4), { soft: true, fling: 0.5, from: g, color: C });
        });
      }));
    });
    return 0.55;
  }

  // 단악참: 가장 센 적에게 높이 뛰어올라 위에서 아래로 한칼에 갈라요. 곁의 적은 충격에 날아가요
  function daFell(f, n, p) {
    const C = ink(n), H = hot(), k = pow(n, p), R = n.wide, me0 = F.me, air = 0.56; let o = null, best = -1; for (const e of near(n.r + 1.5, 99, f)) { const v = (e.boss ? 1e15 : 0) + e.hp; if (v > best) { best = v; o = e; } } if (!o) return 0.1;
    me0.yaw = F.toward(me0, o); const yaw = me0.yaw, d = Math.max(0, F.gapOf(o, me0) - 1.2), c0 = here(); me0.fig.play('overhead', { wind: air, hold: 0.44 }); F.snd('drum', { gain: 0.6 }); F.snd('swingBig', { gain: 0.8, rate: 0.62 }); F.slow(0.45, 0.14); flash(C, 0.4, air); F.fx('dust', c0, { n: 12, size: 1.5 }); ringAt(o, H, 3, air); kindle(air, H); ghost(C, 0.45);
    for (let i = 1; i < 4; i++) when(i * 0.12, () => ghost(i % 2 ? H : C, 0.34));
    leap(me0.x + Math.sin(yaw) * d, me0.z + Math.cos(yaw) * d, 3.4, air, (me) => {
      const e = live(o) ? o : F.closest(4), g = e ? spot(e.x, e.z) : out(me.yaw, 1.2); F.slow(0.25, 0.14); flash(H, 0.5, 0.14); for (const [size, color, width] of [[8.5, C, 2.6], [6.5, H, 1.3]]) F.fx('slash', at(g.x, g.y + 1.7, g.z), { angle: -1.57 + rnd(-0.08, 0.08), size, color, secs: 0.42, width });
      boom(g, 3.2, C, H, 2); star(g, n.count || 5, 2.4 + R * 0.8, C, 0.95); F.snd('quake', { gain: 0.8, rate: 0.8 }); if (me.fig.squash) me.fig.squash(1); if (e) { F.strike(e, F.roll(k), { main: true, big: true, clip: 'slashR', color: C }); sear(e); }
      smite((v) => v !== e && F.gapOf(v, g) < R, k * (n.more || 0.35), { big: true, fling: 1.4, from: g, color: H });
    });
    return air + 0.44;
  }

  // 광염무: 불타는 칼을 잡고 빙빙 돌며 적에게 다가가요. 두 날의 불이 둘레를 쓸고, 마지막 바퀴에 터져요. twin이면 바깥에 불의 고리가 하나 더 돌아요
  function daWhirl(f, n, p) {
    const C = ink(n), H = hot(), k = pow(n, p), N = n.hits, R = n.wide, gap = 0.2, secs = N * gap; let i = 0, a = F.me.yaw; face(f, n.r + 1.5); for (let t = 0; t < secs - 0.1; t += 0.34) when(t, (me) => me.fig.play('spin', { wind: 0.24, hold: 0 })); F.snd('swingBig', { gain: 0.8, rate: 0.72 }); flash(C, 0.3, secs * 0.6);
    F.run(secs, (t, dt) => {
      if (!F.ok()) return; const me = F.me, o = F.closest(6); if (o) { const d = F.gapOf(o, me); if (d > 1.4) { const b = F.toward(me, o), v = Math.min(2.6 * dt, d - 1.4); F.slide(me, Math.sin(b) * v, Math.cos(b) * v); } }
      if (i >= N || t < (i + 0.7) * gap) return; const end = i === N - 1, c = here(); i++; a += 2.3;
      for (const b of [a, a + Math.PI]) { const A = b === a ? C : H; F.fx('crescent', at(c.x + Math.sin(b) * R * 0.5, c.y + 0.6 + 0.25 * (i % 2), c.z + Math.cos(b) * R * 0.5), b, { long: R * 0.35, secs: 0.26, color: A, size: R * 1.3 }); flame(out(b, R * 0.85, c), 1.5, A, 0.45); if (n.twin && (!view.low || b === a)) flame(out(b + 1.57, R * 1.25, c), 1.7, A, 0.42); }
      brush(c, a, a, R * 1.3, i % 2 ? H : C, 1.8, 0.6); if (i % 3 === 1) F.fx('vortex', spot(c.x, c.z), { r: R, secs: 0.6, color: C, turns: 2 }); F.snd('whirl', { gain: 0.55, rate: 0.72 + i * 0.03 }); F.shake(0.01 + i * 0.001);
      smite(inRing(c, R + 0.2), k, { big: end, clip: F.flip(i), fling: end ? 1.4 : 0, color: C }); if (end) { boom(c, R * 0.75, C, H, 1.4); circle(c, R, 8, 1.9, H, 0.55); }
    });
    return secs + 0.2;
  }

  // 폭산도: 땅 깊이 칼을 꽂으면 화산처럼 거듭 터져요. 터질 때마다 커지고, 튀어 오른 불덩이가 둘레에 떨어져요. count는 한 번에 튀는 불덩이의 수, tall은 그 크기
  function daVolcano(f, n, p) {
    const C = ink(n), H = hot(), k = pow(n, p), R = n.wide, N = n.hits, lead = 0.38, gap = 0.34; let g = null; close(face(f, n.r + 1.5), 1.6, 1); F.me.fig.play('overhead', { wind: lead, hold: N * gap + 0.1 }); F.snd('swingBig', { gain: 0.85, rate: 0.66 }); kindle(lead, H); gather(lead, H, 5);
    when(lead, (me) => { g = out(me.yaw, 1); crack(g, C, 1.7); star(g, 6, R * 0.9, C, 1.2); F.fx('pool', g, { kind: 'venom', r: R * 0.5, n: 5, secs: N * gap + 0.7, color: C }); F.shake(0.03); F.snd('quake', { gain: 0.7, rate: 0.85 }); if (me.fig.squash) me.fig.squash(0.8); });
    for (let i = 0; i < N; i++) when(lead + 0.14 + i * gap, () => {
      if (!g) return; const last = i === N - 1, s = 1 + i * 0.22, balls = few(n.count || 1); F.fx('burst', g, { color: i % 2 ? H : C, size: 2.8 * s, secs: 0.52 }); flame(g, 2.7 * s, C, 0.55); flame(g, 1.6 * s, H, 0.42); circle(g, R * (0.36 + 0.17 * i), 3 + i, 1.2 + i * 0.2, i % 2 ? C : H, 0.45); ringAt(g, H, R * (1.3 + i * 0.32), 0.42); soot(g, 6 + i * 2, 1.4); sparks(at(g.x, g.y + 0.6, g.z), 10 + i * 3, H, 1.8);
      if (i === 2) crack(g, C, 1); for (let j = 0; j < balls; j++) F.fx('giant', out(rnd(TAU), R * rnd(0.5, 0.95), g), { kind: 'orb', size: n.tall || 1.2, secs: 0.4 + j * 0.07, stay: 0.05, color: j % 2 ? H : C }); // 불덩이가 자리를 다 써서 땅의 금이 지워지기 앞서 한 번 더 갈라요
      F.shake(0.03 + i * 0.007); F.snd('boom', { gain: 0.65 + i * 0.1, rate: 1.1 - i * 0.08 }); if (last) { flash(C, 0.45, 0.14); F.slow(0.35, 0.08); } smite(inRing(g, R), k, { big: true, clip: F.flip(i), fling: last ? 1.4 : 0.1, from: g, color: C });
    });
    return lead + N * gap + 0.12;
  }

  // 겁화우: 칼을 치켜들면 하늘에서 불덩이가 쏟아져요. tall은 불덩이의 크기
  function daMeteor(f, n, p) {
    const C = ink(n), H = hot(), k = pow(n, p), N = n.hits, S = n.tall || 2.2, R = S * 1.12, lead = 0.34, gap = 0.17, fall = 0.4; face(f, n.r + 2); F.me.fig.play('cheer', { wind: 0.2, hold: 0.6 }); F.snd('roar', { gain: 0.6, rate: 0.8 }); flash(C, 0.36, lead + N * gap); gather(lead, C, 5); ringAt(F.me, H, n.wide * 1.6, 0.5);
    for (let i = 0; i < N; i++) when(lead + i * gap, () => {
      const list = near(n.wide, 10, f), o = list.length ? list[i % list.length] : null, g = o ? spot(o.x + rnd(-0.4, 0.4), o.z + rnd(-0.4, 0.4)) : out(rnd(TAU), rnd(1, n.wide * 0.8)); F.fx('giant', g, { kind: 'orb', size: S * rnd(0.92, 1.12), secs: fall, stay: 0.05, color: i % 3 === 1 ? H : C }); if (i % 2 === 0) F.snd('swing', { gain: 0.3, rate: 0.6 });
      when(fall, () => { const last = i === N - 1; soot(g, 4); F.shake(last ? 0.036 : 0.018); F.snd('boom', { gain: last ? 0.9 : 0.55, rate: last ? 0.95 : rnd(1.05, 1.25) }); if (last) { F.fx('burst', g, { color: H, size: 4, secs: 0.7 }); star(g, 5, n.wide * 0.6, C, 0.8); } smite(inRing(g, R), k, { big: i % 2 === 1, clip: F.flip(i), fling: last ? 1.1 : 0.2, from: g, color: C }); });
    });
    return lead + 0.6;
  }

  // 염도폭풍: 주인공을 따라다니는 불 회오리. 불기둥 여럿이 빙빙 돌며 적을 조금씩 끌어들이고, 끝날 때 크게 터져요. count는 도는 불기둥의 수
  function daStorm(f, n, p) {
    const C = ink(n), H = hot(), k = pow(n, p), R = n.wide, N = n.hits, gap = n.secs / N, M = n.count || 3; let i = 0, a = rnd(TAU); face(f, n.r + 1.5); F.me.fig.play('spin', { wind: 0.34, hold: 0.2 }); F.snd('roar', { gain: 0.8, rate: 0.85 }); F.snd('whirl', { gain: 0.8, rate: 0.6 }); flash(C, 0.4, 0.5); stopOf('storm');
    halt.storm = F.run(n.secs, (t) => {
      if (!F.ok() || i >= N || t < (i + 0.7) * gap) return; const s = i++, end = i === N, c = here(), b = a + 1.9; a += 0.74;
      for (let j = 0; j < few(M); j++) { const r = R * (0.42 + 0.25 * ((s + j) % 3)); flame(out(a + (j * TAU) / few(M), r, c), 1.5 + r * 0.14, (s + j) % 2 ? H : C, 0.48); }
      F.fx('crescent', at(c.x + Math.sin(b) * R * 0.6, c.y + 0.85, c.z + Math.cos(b) * R * 0.6), b + 1.2, { long: 1.7, secs: 0.32, color: s % 2 ? H : C, size: R * 0.75 }); // 둘레를 감아 도는 칼바람
      if (s % 2 === 0) F.fx('vortex', spot(c.x, c.z), { r: R * (s % 4 ? 0.65 : 1), secs: 0.75, color: s % 4 ? H : C, turns: 2 }); if (s % 5 === 0) embers(c, R * 0.95, C, 18, 1.25); if (s % 3 === 0) { F.snd('whirl', { gain: 0.5, rate: rnd(0.68, 0.8) }); F.shake(0.01); }
      if (end) { boom(c, R * 0.7, C, H, 1.7); circle(c, R * 0.9, 8, 2.2, H, 0.55); flash(H, 0.35, 0.14); }
      smite(inRing(c, R), k, { soft: !end && s % 3 > 0, big: end, clip: F.flip(s), fling: end ? 1.6 : 0, color: C }); if (!end) for (const e of F.foes) if (live(e) && !e.boss) { const d = F.gapOf(e, c); if (d < R + 0.6 && d > 1.5) { const v = (e.big ? 0.06 : 0.16) / d; F.shove(e, (c.x - e.x) * v, (c.z - e.z) * v); } }
    });
    return 0.52;
  }

  // 화룡노호: 두 번 휘두르면 불의 용 두 마리가 양옆에서 솟아 대상을 엇갈려 지나가요. tall은 용의 크기
  function daWyrm(f, n, p) {
    const C = ink(n), H = hot(), k = pow(n, p), S = n.tall || 1.1, lead = 0.36, secs = 0.95, each = Math.max(1, Math.round(n.hits / 2)), me0 = F.me; face(f, n.r + 3); me0.fig.play('slashR', { wind: lead, hold: 0.06 }); F.snd('roar', { gain: 1, rate: 0.88 }); F.slow(0.5, 0.14); flash(C, 0.4, lead + 0.4); gather(lead, H, 6); kindle(lead, H);
    for (const s of [-1, 1]) when(lead + (s > 0 ? 0.2 : 0), (me) => {
      const o = live(f) && F.gapOf(f, me) < n.r + 4 ? f : F.closest(n.r + 3), yaw = o ? F.toward(me, o) : me.yaw, far = o ? Math.max(2.5, F.gapOf(o, me)) : 4, sy = Math.sin(yaw), cy = Math.cos(yaw), A = s > 0 ? H : C;
      const from = spot(me.x - sy * 0.4 + cy * s * 2.6, me.z - cy * 0.4 - sy * s * 2.6), b = Math.atan2(me.x + sy * far - from.x, me.z + cy * far - from.z), cut = new Map(); let tick = 0, mark = 1;
      if (s > 0) me.fig.play('slashL', { wind: 0.12, hold: 0.34 }); F.fx('dragon', from, b, { kind: 'dragon', long: n.long, secs, size: S, color: A }); crack(from, A, 0.6); brush(here(), yaw, angle(s > 0 ? 'slashL' : 'slashR'), 4.6, A, 2.3); F.snd('boom', { gain: 0.6, rate: 1.05 }); F.snd('whirl', { gain: 0.6, rate: 0.7 }); F.shake(0.034);
      F.run(secs + 0.35, (t) => {
        if (!F.ok()) return; const head = (n.long * t) / secs; if (head > mark && head < n.long) { mark = head + 1.9; flame(out(b, head, from), 1.6 + S * 0.4, A, 0.5); if (t < secs * 0.8) F.shake(0.012); }
        if (t < tick) return; tick = t + 0.08; smite(times(cut, each, inLane(from.x, from.z, b, Math.min(head + 0.4, n.long + 0.8), n.wide, Math.max(-0.6, head - 6.5 * S))), k, { big: true, clip: F.flip(Math.round(t * 20)), push: 0.12, a: b, color: A });
      });
    });
    return lead + secs * 0.8;
  }

  // 적일분천: 하늘 높이 뛰어올라, 떨어지는 붉은 해와 함께 내리꽂혀요. 땅이 사방으로 갈라지고 폭발이 겹겹이 퍼져 나가요. count는 갈라지는 금의 수, tall은 해의 크기
  function daDoom(f, n, p) {
    const C = ink(n), H = hot(), k = pow(n, p), R = n.wide, N = n.hits, lead = 0.4, air = 0.76, me0 = F.me; face(f, n.r + 2); const c0 = thick(f, n.r, 3.6);
    me0.fig.play('cheer', { wind: 0.2, hold: 0.2 }); F.snd('roar', { gain: 0.9, rate: 0.7 }); F.snd('drum', { gain: 0.7 }); F.slow(0.45, 0.2); flash(H, 0.45, lead + air); gather(lead, C, 7); ringAt(me0, C, 8, lead); F.fx('vortex', spot(me0.x, me0.z), { r: 5.5, secs: 0.6, color: H, turns: -2 }); kindle(lead, H);
    when(lead, (me) => {
      const d = F.gapOf(c0, me), q = d > 0.9 ? (d - 0.9) / d : 0; me.fig.play('overhead', { wind: air, hold: 0.5 }); F.fx('dust', here(), { n: 12, size: 1.7 }); ringAt(c0, H, R * 1.5, air); F.snd('whirl', { gain: 0.8, rate: 0.55 }); ghost(C, 0.5); for (let i = 1; i < 4; i++) when(i * 0.17, () => ghost(i % 2 ? H : C, 0.4));
      F.fx('giant', c0, { kind: 'orb', size: n.tall || 5.8, secs: air, stay: 0.9, color: H });
      leap(me.x + (c0.x - me.x) * q, me.z + (c0.z - me.z) * q, 4.4, air, (m) => {
        const g = spot(c0.x, c0.z); brush(here(), m.yaw, chop(m.yaw), 8, C, 2.6, 0.9, 2, 0.42); boom(g, 4.8, C, H, 2.4); star(g, n.count || 6, R, C, 1.1); crack(out(rnd(TAU), 3.2, g), H, 1); soot(g, 18, 1.4); flash(C, 0.7, 0.22); F.slow(0.2, 0.2); F.shake(0.08); F.snd('quake', { gain: 1, rate: 0.7 }); if (m.fig.squash) m.fig.squash(1.2);
        smite(inRing(g, R), k, { big: true, clip: 'slashR', fling: 0.2, from: g, color: C });
        for (let j = 1; j < N; j++) when(j * 0.25, () => { const last = j === N - 1, r = R * lerp(0.42, 0.95, (j - 1) / Math.max(1, N - 2)); circle(g, r, 3 + j * 2, 2 + j * 0.45, j % 2 ? H : C, 0.5); ringAt(g, j % 2 ? C : H, r * 2.4, 0.5); if (last) F.fx('vortex', g, { r: R, secs: 0.6, color: C, turns: 1 }); F.shake(0.04 + j * 0.006); F.snd('boom', { gain: 0.8, rate: 1 - j * 0.07 }); smite(inRing(g, R), k, { big: true, clip: F.flip(j), fling: last ? 1.9 : 0, from: g, color: j % 2 ? H : C }); });
      });
    });
    return lead + air + 0.46;
  }

  // 마무리 셋. 최고 레벨에서만 나와요
  // 발밑에서 땅이 여러 갈래로 갈라지며 불길이 달려요
  function daStar(f, n, p) {
    const C = ink(n), H = hot(), N = n.count || 6; F.me.fig.play('overhead', { wind: 0.2, hold: 0.2 }); F.snd('swingBig', { gain: 0.8, rate: 0.75 });
    when(0.2, (me) => { const c = here(), yaws = Array.from({ length: N }, (_, i) => me.yaw + (i * TAU) / N); boom(c, 2.2, C, H, 1.4); flash(C, 0.3, 0.12); F.snd('quake', { gain: 0.7, rate: 0.9 }); fissure(c, yaws, n.long, n.wide, pow(n, p), C, { speed: 17 }); if (me.fig.squash) me.fig.squash(0.6); });
    return 0.46;
  }
  // 불의 고리가 화면 끝까지 퍼지며 적을 날려요
  function daHalo(f, n, p) {
    const C = ink(n), H = hot(), k = pow(n, p), R = n.wide, secs = 0.44, M = few(8); F.me.fig.play('spin', { wind: 0.2, hold: 0.12 }); F.snd('whirl', { gain: 0.85, rate: 0.62 });
    when(0.2, () => {
      const c = here(), seen = new Set(), a0 = rnd(TAU); let j = 0; for (let i = 0; i < M; i++) F.fx('crescent', at(c.x, c.y + 0.7, c.z), a0 + (i * TAU) / M, { long: R * 0.92, secs, color: i % 2 ? H : C, size: R * 0.5 }); ringAt(c, C, R * 2.2, secs + 0.15); ringAt(c, H, R * 1.5, secs); F.shake(0.036); flash(C, 0.32, 0.14); F.snd('boom', { gain: 0.75, rate: 0.92 });
      F.run(secs, (t) => { if (!F.ok()) return; const r = R * Math.min(1, t / secs); while (j < 2 && r >= R * (j ? 0.95 : 0.5)) { j++; circle(c, r, j > 1 ? 8 : 4, 1.4 + j * 0.4, j % 2 ? H : C, 0.5); } smite(inRing(c, r + 0.4), k, { seen, big: true, clip: 'slashR', fling: 1.3, from: c, color: C }); });
    });
    return 0.5;
  }
  // 작은 해가 떨어져 땅을 뒤덮어요
  function daSunfall(f, n, p) {
    const C = ink(n), H = hot(), k = pow(n, p), R = n.wide, fall = 0.46, g = thick(f, n.r, 3.2); F.fx('giant', g, { kind: 'orb', size: n.tall || 4.4, secs: fall, stay: 0.7, color: H }); ringAt(g, C, R * 1.6, fall); F.snd('whirl', { gain: 0.6, rate: 0.6 });
    when(fall, () => { boom(g, R * 0.72, C, H, 2); star(g, n.count || 6, R, C, 0.95); circle(g, R * 0.7, 6, 2.2, H, 0.55); flash(H, 0.5, 0.18); F.slow(0.3, 0.12); F.snd('quake', { gain: 0.8, rate: 0.8 }); smite(inRing(g, R), k, { big: true, clip: 'slashR', fling: 1.4, from: g, color: C }); });
    return 0.5;
  }

  return { daCleave, daRift, daTriple, daRoll, daLeap, daSever, daRing, daScorch, daQuake, daErupt, daWave, daCage, daCharge, daDraw, daBlaze, daBrand, daFell, daWhirl, daVolcano, daMeteor, daStorm, daWyrm, daDoom, daStar, daHalo, daSunfall };
};

// ───────── 최고 레벨에서 커지는 것. 세기 k와 횟수 hits, 초 secs는 그대로 두고 갈래와 폭과 길이를 키워요 ─────────
const grow = {
  daCleave: (n) => ({ ...n, wide: n.wide * 1.25, fly: 4.5 }),
  daRift: (n) => ({ ...n, count: 3, long: n.long + 1.5, wide: n.wide * 1.3 }),
  daTriple: (n) => ({ ...n, wide: n.wide * 1.25, fly: 3.5 }),
  daRoll: (n) => ({ ...n, count: 3, wide: n.wide * 1.15 }),
  daLeap: (n) => ({ ...n, wide: n.wide * 1.3, count: 7, tall: (n.tall || 2.6) + 0.8 }),
  daSever: (n) => ({ ...n, count: 3, wide: n.wide * 1.25, long: n.long + 3 }),
  daRing: (n) => ({ ...n, wide: n.wide * 1.3, count: 2 }),
  daScorch: (n) => ({ ...n, wide: n.wide * 1.35, jets: 5 }),
  daQuake: (n) => ({ ...n, wide: n.wide * 1.25, count: 7, twin: true }),
  daErupt: (n) => ({ ...n, wide: n.wide * 1.2, tall: (n.tall || 1) * 1.45 }),
  daWave: (n) => ({ ...n, wide: n.wide * 1.4, long: n.long + 3 }),
  daCage: (n) => ({ ...n, wide: n.wide * 1.15, twin: true }),
  daCharge: (n) => ({ ...n, wide: n.wide * 1.6, long: n.long + 2, twin: true }),
  daDraw: (n) => ({ ...n, wide: n.wide * 1.35, count: 6 }),
  daBlaze: (n) => ({ ...n, wide: n.wide * 1.5, wave: (n.wave || 0) + 2 }),
  daBrand: (n) => ({ ...n, wide: n.wide * 1.6, r: n.r + 1 }),
  daFell: (n) => ({ ...n, wide: n.wide * 1.7, count: 7 }),
  daWhirl: (n) => ({ ...n, wide: n.wide * 1.3, twin: true }),
  daVolcano: (n) => ({ ...n, wide: n.wide * 1.25, count: 2, tall: 1.8 }),
  daMeteor: (n) => ({ ...n, tall: (n.tall || 2.2) * 1.45, wide: n.wide * 1.1 }),
  daStorm: (n) => ({ ...n, wide: n.wide * 1.25, count: 5 }),
  daWyrm: (n) => ({ ...n, tall: (n.tall || 1.1) * 1.35, wide: n.wide * 1.35, long: n.long + 2 }),
  daDoom: (n) => ({ ...n, tall: (n.tall || 5.8) * 1.3, wide: n.wide * 1.15, count: 7 }),
};
// 칸마다 최고 레벨의 마무리. k는 읽는 쪽이 넣어요
const fin = [
  { act: 'daStar', n: { hits: 1, r: 9, long: 6.5, wide: 1.7, count: 6 }, say: '땅이 여섯 갈래로 갈라지며 불길이 솟음' },
  { act: 'daHalo', n: { hits: 1, r: 9, wide: 7.5 }, say: '불의 고리가 퍼지며 적을 날림' },
  { act: 'daErupt', n: { hits: 6, r: 9, wide: 7, tall: 1.2 }, say: '불기둥 6개가 솟구침' },
  { act: 'daSunfall', n: { hits: 1, r: 9, wide: 6.5, tall: 4.6, count: 7 }, say: '작은 해가 떨어져 땅을 뒤덮음' },
];

// ───────── 고르는 화면의 시범. 동작부터 그림까지 스스로 다 해요. 그사이에 캐릭터가 치워졌으면 아무것도 그리지 않아요 ─────────
let shows = 0;
export function show(kit) {
  const { fx, snd, color, fig, out } = kit || NONE; if (!fx || !out) return;
  const j = clamp(Math.floor(kit.job || 0), 0, 5), C = color || TINT[j], H = HOT[j], turnN = shows++ % 3, smash = turnN === 2, clip = smash ? 'overhead' : turnN ? 'slashL' : 'slashR', wind = smash ? 0.36 : 0.3, root = fig && fig.root;
  const draw = (name, ...a) => (typeof fx[name] === 'function' ? fx[name](...a) : null), play = (name, o) => { if (typeof snd === 'function') snd(name, o); else if (snd && snd.play) snd.play(name, o); };
  const after = (ms, fn) => setTimeout(() => { if (!root || (root.parent && root.visible)) fn(); }, ms);
  if (fig) { fig.play(clip, { wind, hold: 0.16 }); draw('glint', fig.tip, { secs: wind, size: 0.5, color: H }); }
  after(wind * 1000, () => {
    const yaw = root ? root.rotation.y : 0; play('swingBig', { gain: 0.4, rate: smash ? 0.74 : 0.86 });
    if (smash) { // 내리찍기: 땅이 갈라지고 불길이 솟아요. 단계마다 갈래가 늘어요
      const g = out(1.1, 0, 0.05), m = 1 + Math.ceil(j / 2); draw('slash', out(0.7, 0, 1.2), { angle: -1.5, size: 2 + j * 0.3, color: C, secs: 0.3, width: 1.9 }); draw('splash', g, { color: C, size: 1.2 + j * 0.24, secs: 0.52 }); draw('ring', g, { color: H, size: 1.7 + j * 0.5, secs: 0.4, flat: true }); draw('spark', out(1.1, 0, 0.4), { n: 8 + j * 3, color: H, power: 1 }); draw('dust', g, { n: 6, size: 0.9 });
      for (let i = 0; i < m; i++) { const k = (i - (m - 1) / 2) * 0.75, b = out(2.2 - Math.abs(k) * 0.4, k, 0.12); draw('bolt', out(1.1, 0, 0.12), b, { color: C, width: 1, secs: 0.6 }); after(60 + i * 40, () => draw('splash', b, { color: H, size: 0.8 + j * 0.1, secs: 0.5 })); }
      play('boom', { gain: 0.2 + j * 0.03, rate: 1.25 });
    } else { // 크게 베기: 벤 자리를 따라 불이 남아요
      const m = 2 + Math.ceil(j * 0.6), s = turnN ? -1 : 1; draw('slash', out(0.6, 0, 1.05), { angle: turnN ? 2.7 : 0.4, size: 2 + j * 0.4, color: C, secs: 0.3, width: 2 }); draw('crescent', out(0.5, 0, 0.8), yaw, { long: 0.9, secs: 0.32, color: C, size: 1.9 + j * 0.28 }); if (j > 1) draw('crescent', out(0.2, 0, 0.95), yaw, { long: 0.9, secs: 0.28, color: H, size: 1.4 + j * 0.2 });
      for (let i = 0; i < m; i++) { const a = ((i + 0.5) / m - 0.5) * 2.3 * s; after(i * 45, () => draw('splash', out(Math.cos(a) * 1.35, Math.sin(a) * 1.35, 0.05), { color: i % 2 ? H : C, size: 0.75 + j * 0.1, secs: 0.5 })); }
    }
    if (j === 3) { draw('vortex', out(0, 0, 0.05), { r: 1.5, secs: 0.8, color: C, turns: 2 }); draw('petals', out(0, 0, 0.05), { n: 14, r: 1.5, secs: 1, color: H }); } // 몸을 감아 도는 불바람
    if (j === 4) for (const k of [-0.7, 0.7]) draw('dragon', out(-0.7, k, 0.4), yaw, { kind: 'dragon', long: 5, secs: 0.9, size: 0.42, color: k > 0 ? H : C }); // 양옆을 지나가는 불의 용
    if (j === 5) { draw('giant', out(-1.5, 0, 0), { kind: 'orb', size: 2.4, secs: 0.36, stay: 0.5, color: H }); after(360, () => { play('boom', { gain: 0.3, rate: 1 }); draw('burst', out(-1.5, 0, 0.05), { color: C, size: 2.2, secs: 0.6 }); draw('ring', out(-1.5, 0, 0.06), { color: C, size: 4, secs: 0.5, flat: true }); }); } // 등 뒤로 떨어지는 붉은 해
  });
}

export const dao = {
  id: 'dao',
  line: {
    id: 'dao', name: '도', color: '#ff8a4a', deep: '#8a2a16',
    jobs: ['도객', '도귀', '도왕', '도제', '도존', '도신'],
    say: ['크고 무거운 칼로 한꺼번에 벤다', '땅을 갈라 불길을 내뿜는다', '세 번 내리쳐 온 땅을 뒤흔든다', '불타는 칼바람을 굴려 보낸다', '뛰어올라 해처럼 내리찍는다', '하늘과 땅을 한칼에 불태운다'],
    sk: SK,
  },
  tint: TINT, noun: '도', kind: 'broad',
  // 처음부터 불빛 옷. 전직할수록 검은 바탕에 달아오른 테와 어깨가 붙고, 마지막은 흰 옷에 타오르는 붉은 망토예요
  coat: [
    { robe: '#7a2c1e', robe2: '#2a1a18', sash: '#e0a050', cloak: '#2a1a18' },
    { robe: '#2a1f22', robe2: '#c2481f', sash: '#ff9a4a', cloak: '#8a2a16' },
    { robe: '#1c1618', robe2: '#c9822a', sash: '#ff7a3a', cloak: '#a8321a', trim: '#e3a04b', pads: '#c2702a' },
    { robe: '#a83a1c', robe2: '#ffc25a', sash: '#1c1618', cloak: '#1c1618', trim: '#ffcf6b', pads: '#d9a63f', wide: true },
    { robe: '#140f12', robe2: '#ff4a2e', sash: '#ffb060', cloak: '#6a1010', trim: '#ff7a4a', pads: '#b03a20', wide: true },
    { robe: '#fff2dc', robe2: '#ff5a2a', sash: '#ffc23a', cloak: '#d8381c', trim: '#ffe08a', pads: '#ffb43a', wide: true },
  ],
  hat: 21, // 적염 투구. 불빛 관이에요
  style: { from: 2.7, gap: 1.35, every: 0.85, dmg: 1.1 },
  basic, acts, grow, fin, show,
  role: { daCleave: '근접', daRift: '직선', daTriple: '연타', daRoll: '관통', daLeap: '도약', daSever: '관통', daRing: '주변', daScorch: '장판', daQuake: '기절', daErupt: '폭발', daWave: '직선', daCage: '끌어모으기', daCharge: '돌진', daDraw: '끌어모으기', daBlaze: '강화', daBrand: '폭발', daFell: '일격', daWhirl: '주변', daVolcano: '폭발', daMeteor: '낙하', daStorm: '지속', daWyrm: '관통', daDoom: '낙하', daStar: '사방', daHalo: '주변', daSunfall: '낙하' },
  kin: { daRing: 'nova', daScorch: 'ground', daQuake: 'nova', daErupt: 'nova', daCage: 'nova', daDraw: 'pull', daBlaze: 'rage', daFell: 'mind', daWhirl: 'nova', daVolcano: 'nova', daMeteor: 'rain', daStorm: 'orbit', daDoom: 'giant' },
};
