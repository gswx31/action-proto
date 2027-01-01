// 쌍검의 길. 짧은 검 둘을 든 얼음의 검객이에요. 게임에서 가장 손이 빨라요. 스치는 적마다 느려지고, 적 사이를 꿰뚫고 다니며 얼렸다가 한꺼번에 깨뜨려요. 환생해서 여는 캐릭터예요.
// core.js만 가져와요(돌고 도는 import가 되지 않게). 맨 아래의 twin 하나에 다 들어 있어요:
//   line 스킬 표, tint 빛깔, coat와 hat 차림, style과 basic 기본 공격, acts 기술 함수, grow 최고 레벨에서 커지는 것, fin 최고 레벨의 마무리, show 고르는 화면의 시범, omen 전직 연출
//   role 스킬 창에 보이는 갈래, kin 자동 사냥이 그 기술을 무엇처럼 다룰지, look 전직 연출에서 새 스킬을 보여 줄 때 빌려 쓰는 그림
import { view, TAU, clamp, lerp, rnd, angDiff } from './core.js';

const NONE = {};
// 전직 단계마다 얼음의 빛깔. TINT가 얼음, PALE이 서릿빛이에요. 왼손과 오른손이 두 빛깔을 번갈아 써요
const TINT = ['#8fe4ff', '#a9d4ff', '#6fd0ff', '#b8f4ff', '#7fb4ff', '#d8f8ff'];
const PALE = ['#eafaff', '#ffffff', '#dff2ff', '#f4ffff', '#dbe8ff', '#8fe4ff'];
const SNOW = '#ffffff';
// 기본 공격. reach 칼이 닿는 거리(m), half 부채꼴의 반각, wind 앞으로 뻗는 얼음 칼바람의 길이, wide 그 폭, beat 네 박자의 세기, more 곁의 적이 받는 몫, cold 느려지는 초
const HIT = { reach: [2.5, 2.6, 2.8, 3, 3.2, 3.5], half: [1.05, 1.15, 1.25, 1.35, 1.45, 1.55], wind: [0, 0, 2.8, 3.6, 4.4, 5.4], wide: [1.1, 1.2, 1.4, 1.6, 1.8, 2.1], beat: [0.92, 0.92, 0.92, 1.24], more: 0.5, cold: 1.2 };

// ───────── 그림: 모두 40 x 24 칸 ─────────
const P = (v) => `${Math.round(v * 100)}%`;
const I = (d, w = 2.4) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const G = (d) => `<path d="${d}" fill="currentColor"/>`, O = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor"/>`, K = (d) => `<path d="${d}" fill="#0c1118"/>`; // K는 바탕색으로 파낸 자리
const E = (rx, ry, w = 2, y = 12) => `<ellipse cx="20" cy="${y}" rx="${rx}" ry="${ry}" fill="none" stroke="currentColor" stroke-width="${w}"/>`;
const turn = (n, g, a0 = 0) => Array.from({ length: n }, (_, i) => `<g transform="rotate(${Math.round(a0 + (i * 360) / n)} 20 12)">${g}</g>`).join('');
const put = (g, x, y, a = 0, k = 1) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${k})">${g}</g>`;
const all = (g, list) => list.map(([x, y, k = 1, a = 0]) => put(g, x, y, a, k)).join('');
const dirk = G('M-3 -2.3H6.5L11.5 0 6.5 2.3H-3z') + I('M-4 -4.2v8.4', 2) + I('M-5.4 0h-3.6', 2.6); // 오른쪽을 보는 짧은 검
const gem = G('M0 -9L3.8 -3 2.5 7.5H-2.5L-3.8 -3z') + K('M.4 -5.6L1.5 -2.6 1 6H.4z');            // 위로 솟은 얼음 결정
const arm = I('M0 -1.5V-10M0 -6.4l-2.8 -2.6M0 -6.4l2.8 -2.6', 1.9), flakeIcon = [0, 60, 120, 180, 240, 300].map((a) => put(arm, 0, 0, a)).join('') + O(0, 0, 1.7); // 눈꽃
const crescentIcon = G('M-4 -8Q9 -6.5 9 0 9 6.5 -4 8 3.4 4.4 3.4 0 3.4 -4.4 -4 -8z');
const body = O(0, -7, 3) + G('M-5 8q0 -11.5 5 -11.5T5 8z');
const ART = {
  쌍빙참: G('M2 21.5Q15 17 17.5 1 24 15 5 23.5zM17 21.5Q30 17 32.5 1 39 15 20 23.5z'),
  설인비: [[-40, 21], [-20, 26], [0, 29], [20, 26], [40, 21]].map(([a, d]) => put(put(gem, d, 0, 90, 0.72), 4, 12, a)).join('') + O(3.5, 12, 2.4),
  빙로참: put(dirk, 26, 8.4, 0, 1.05) + I('M2 5.5h10M1 10.5h8', 2.2) + all(gem, [[6, 19, 0.5], [15, 18, 0.62], [25, 18.6, 0.54], [35, 17.6, 0.68]]),
  교상참: G('M3 .5Q23 6 37.5 23.5 16 16.5 3 .5zM37 .5Q17 6 2.5 23.5 24 16.5 37 .5z') + I('M20 1v3M20 20v3M5 12h3M32 12h3', 2),
  쌍한자: put(dirk, 25, 6.4, 0, 1.15) + put(dirk, 15, 17.6, 180, 1.15) + I('M1 6.4h9M30 17.6h9', 1.8),
  폭설연참: I('M2 9L12 1M4 17L20 4M8 23L27 7M18 23L33 10M28 23.5L38 14.5', 2.4) + O(6, 5, 1.4) + O(33, 4, 1.8) + O(37, 9, 1.2) + O(5, 22, 1.6) + O(25, 2, 1.3),

  빙순진: E(17.5, 5, 1.8, 18.5) + all(gem, [[5, 13.5, 0.7], [35, 13.5, 0.7], [12.5, 11.5, 0.95], [27.5, 11.5, 0.95], [20, 11, 1.2]]),
  한인륜: E(11, 7.6, 1.6) + put(dirk, 20, 3, 0, 0.72) + put(dirk, 20, 21, 180, 0.72) + put(dirk, 5.6, 12.5, -78, 0.72) + put(dirk, 34.4, 11.5, 102, 0.72) + O(20, 12, 2.6),
  상화원: E(18.5, 9, 1.8, 13.5) + `<g transform="translate(20 13.5) scale(1.55 .74)">${flakeIcon}</g>` + O(6, 3.4, 1.4) + O(33, 3, 1.6),
  설월산: turn(6, put(crescentIcon, 28.4, 12, 0, 0.52)) + O(20, 12, 2),
  한파첩: E(5, 3, 2.6) + E(11, 6.6, 2.2) + E(17.8, 10.6, 1.8) + O(20, 12, 1.5) + I('M2.5 2.5l3 2M37.5 2.5l-3 2M2.5 21.5l3 -2M37.5 21.5l-3 -2', 2),
  동빙옥: G('M5 23.5L7 4l3.5 -3.5L13 5v18.5zM27 23.5V5L29.5 .5 33 4l2 19.5z') + I('M13 6L20 2.5 27 6M11 22.5h18', 2.4) + put(flakeIcon, 20, 13.4, 30, 0.62),

  설영섬: I('M3 20L13 6l8 13L33 5', 2.6) + G('M39 0l-3.4 10 -6 -5.2z') + O(3.5, 20, 2.6) + O(13, 6, 2.6) + O(21, 19, 2.6),
  결빙인: G('M9.5 23.5L6 9l7 -8.5h14L34 9l-3.5 14.5z') + '<circle cx="20" cy="7.6" r="3" fill="#0c1118"/>' + K('M14.8 21q0 -9.6 5.2 -9.6t5.2 9.6z') + I('M2 6l2.5 2M38 6l-2.5 2M1.5 16h3M38.5 16h-3', 2),
  설풍보: I('M2 7.5h20q5.5 0 5.5 -3.6 0 -3 -3 -3 -2.8 0 -2.8 2.5M7 13.5h25q6 0 6 4 0 3.6 -3.6 3.6 -3 0 -3 -2.6M2 19.5h15', 2.6) + put(flakeIcon, 34, 6.2, 0, 0.5),
  빙영쌍무: put(body, 20, 13.5, 0, 1.18) + all(`<circle cx="0" cy="-7" r="2.6" fill="none" stroke="currentColor" stroke-width="1.6"/>` + I('M-4.4 8q0 -11 4.4 -11T4.4 8z', 1.6), [[7, 14], [33, 14]]) + I('M13 3l-4 -3M27 3l4 -3', 1.8),
  흡한결: put(flakeIcon, 20, 12, 30, 0.72) + I('M5 3Q15 -1 25 2M35 21Q25 25 15 22M2.5 15Q2 8 7 6M37.5 9Q38 16 33 18', 2) + G('M29 4.2L23 5.4 24.6 -.6zM11 19.8l6 -1.2 -1.6 6zM10.5 7.6L5.4 9.8 5 3.6zM29.5 16.4l5.1 -2.2 .4 6.2z'),
  한사절: I('M1 3.5L39 19.5M2 21.5L37 2M22 -1L17 25M0 13.5L40 10M8 -1L33 25', 1.5) + G('M20.4 4.6l3.2 6 6 1.2 -6 2 -3.6 5.8 -2.6 -5.6 -6.6 -1.6 6.4 -2z'),

  쇄빙난무: turn(7, G('M18.4 6.4L20.4 -1.5 23 5.2z')) + I('M3 3l5 4M37 3l-5 4M3 21l5 -4M37 21l-5 -4', 2) + I('M14.5 7.5l11 9M25.5 7.5l-11 9', 2.8),
  빙봉기: G('M0 23.5L8.5 10l4 4.5L21 -.5l7.5 13 3.5 -3.6L40 23.5z') + K('M21 5l2.6 6 -2.4 1.4 1.6 10h-3.4l-.8 -9.6zM8.6 14l1.6 3 -1 6H7zM32 13l1 4.4 -1 5.6h-1.8z'),
  설검우: put(dirk, 7, 11, 66, 0.86) + put(dirk, 16, 13.5, 114, 0.86) + put(dirk, 25.5, 11, 66, 0.86) + put(dirk, 35, 13.5, 114, 0.86) + O(11.6, 2.4, 1.5) + O(30.5, 2.4, 1.5) + O(20.6, 1.6, 1.3),
  만상동결: E(18.6, 10.9, 1.8) + put(flakeIcon, 20, 12, 0, 0.98) + all(gem, [[6.4, 12, 0.46], [33.6, 12, 0.46]]),
  교빙쌍검: put(dirk, 19, 11, 48, 1.24) + put(dirk, 21, 11, 132, 1.24) + I('M1.5 23l7 -1.4M38.5 23l-7 -1.4M20 21.5v2', 2.2),
  한천설멸: O(20, 7, 6.6) + K('M20 2.4l1.3 3 3.2 .3 -2.4 2.1 .7 3.2 -2.8 -1.7 -2.8 1.7 .7 -3.2 -2.4 -2.1 3.2 -.3z') + put(dirk, 6.5, 10.5, 78, 0.9) + put(dirk, 33.5, 10.5, 102, 0.9) + G('M10 23.8l4 -6.4 2.6 2.6 3.4 -5.4 3.4 5.4 2.6 -2.6 4 6.4z'),
};

// ───────── 스킬 표: 칸 넷 x 전직 단계 여섯 ─────────
// n: k 한 번의 피해(공격력에 곱해요), hits 횟수, r 써도 되는 거리, wide 폭이나 반지름, long 길이, tall 높이나 크기(모두 m), count 갈래의 수, secs 이어지는 초, more 곁의 적이 받는 몫. 빛깔 c는 아래에서 단계마다 넣어요
const hit = (p, n) => `피해 ${P(n.k * (n.hits || 1) * p)}`, jolt = (p, n) => `${hit(p, n)}, 기절 ${n.stun}초`, boost = (p, n) => `공격력 +${P(n.atk * p)}, 공격 속도 +${P(n.haste)}`;
const SK = [
  [ // 1 자주 쓰는 것
    { name: '쌍빙참', act: 'twFlurry', cool: 5, n: { k: 0.66, hits: 4, r: 2.6, wide: 2.8 }, say: '쌍검으로 빠르게 4번 베기', val: hit },
    { name: '설인비', act: 'twFan', cool: 5.5, n: { k: 0.88, hits: 5, more: 0.4, r: 6, long: 6.5, wide: 1.5 }, say: '얼음 칼날 5개 날리기', val: hit },
    { name: '빙로참', act: 'twGlide', cool: 6, n: { k: 2.15, hits: 4, r: 5, long: 6, wide: 2 }, say: '얼음 길로 미끄러지며 4번 베기', val: hit },
    { name: '교상참', act: 'twCross', cool: 6, n: { k: 3.6, hits: 4, r: 5.4, long: 7.5, wide: 2.8 }, say: '엇갈린 칼바람 4번 날리기', val: hit },
    { name: '쌍한자', act: 'twPierce', cool: 6.5, n: { k: 10.9, hits: 2, r: 6, long: 7.5, wide: 2.2 }, say: '오가며 2번 꿰뚫기', val: hit },
    { name: '폭설연참', act: 'twBlizzard', cool: 7, n: { k: 2, hits: 16, r: 5.4, long: 6.5, wide: 3 }, say: '눈보라처럼 앞을 16번 베기', val: hit },
  ],
  [ // 2 넓게 쓰는 것
    { name: '빙순진', act: 'twSprout', cool: 7, n: { k: 1.08, hits: 2, r: 3, wide: 3.6, tall: 1.3 }, say: '주변에 얼음 기둥 솟구치기', val: hit },
    { name: '한인륜', act: 'twOrbit', cool: 8, n: { k: 0.5, hits: 10, count: 4, secs: 5, r: 3, wide: 3 }, say: '얼음 검 4자루가 돌며 베기', val: hit },
    { name: '상화원', act: 'twFrost', cool: 9, n: { k: 0.95, hits: 12, count: 2, secs: 6, r: 3.8, wide: 4.4 }, say: '6초 동안 서리밭 깔기', val: hit },
    { name: '설월산', act: 'twMoons', cool: 9, n: { k: 3.1, hits: 6, count: 8, r: 4.8, wide: 5.6 }, say: '사방으로 얼음 칼바람 6번 날리기', val: hit },
    { name: '한파첩', act: 'twWaves', cool: 9.5, n: { k: 5.3, hits: 5, r: 5, wide: 6.2 }, say: '냉기를 5번 퍼뜨려 밀어내기', val: hit },
    { name: '동빙옥', act: 'twPrison', cool: 10, n: { k: 4.2, hits: 10, count: 8, r: 5.4, wide: 5, tall: 2.6 }, say: '얼음 감옥에 가두고 깨뜨리기', val: hit },
  ],
  [ // 3 특별한 것
    { name: '설영섬', act: 'twBlink', cool: 9, n: { k: 1, hits: 3, more: 0.6, r: 5.6, wide: 1.8 }, say: '적 사이를 3번 꿰뚫고 다니기', val: hit },
    { name: '결빙인', act: 'twFreeze', cool: 11, n: { k: 2.2, hits: 2, stun: 1.3, r: 4, wide: 4.8 }, say: '주변의 적을 얼려 멈추기', val: jolt },
    { name: '설풍보', act: 'twHaste', cool: 16, n: { secs: 8, atk: 0.22, haste: 0.5, r: 5, wide: 2.8 }, say: '8초 동안 눈보라처럼 빨라지기', val: boost },
    { name: '빙영쌍무', act: 'twMirror', cool: 11, n: { k: 2, hits: 6, r: 5.4, wide: 2.8 }, say: '잔상과 함께 6번 베기', val: hit },
    { name: '흡한결', act: 'twGather', cool: 12, n: { k: 5.2, hits: 3, stun: 1, r: 5, wide: 6 }, say: '적을 끌어모아 한꺼번에 얼리기', val: jolt },
    { name: '한사절', act: 'twThread', cool: 12, n: { k: 2.5, hits: 10, r: 6, wide: 4.4 }, say: '얼음 실을 둘러치고 한꺼번에 끊기', val: hit },
  ],
  [ // 4 필살기
    { name: '쇄빙난무', act: 'twDance', cool: 18, n: { k: 0.53, hits: 18, r: 3.6, wide: 3.6 }, say: '난무 끝에 얼음 깨뜨리기', val: hit },
    { name: '빙봉기', act: 'twMountain', cool: 18, n: { k: 5.2, hits: 3, r: 5, wide: 5, tall: 5.4 }, say: '거대한 얼음 산 솟구치기', val: hit },
    { name: '설검우', act: 'twRain', cool: 19.5, n: { k: 1.2, hits: 24, r: 6, wide: 6.2, tall: 1.5 }, say: '하늘에서 얼음 검 24자루 쏟기', val: hit },
    { name: '만상동결', act: 'twZero', cool: 19.5, n: { k: 13.5, hits: 3, stun: 1.2, count: 7, r: 6.4, wide: 7.6 }, say: '온 주변을 얼렸다가 깨뜨리기', val: jolt },
    { name: '교빙쌍검', act: 'twTwinFall', cool: 20, n: { k: 14.3, hits: 4, count: 6, r: 6.8, wide: 7, tall: 4.4 }, say: '거대한 얼음 검 2자루 내리꽂기', val: hit },
    { name: '한천설멸', act: 'twWinter', cool: 21, n: { k: 5.6, hits: 16, count: 8, r: 7, wide: 8.4, tall: 8 }, say: '한겨울을 불러 16번 베고 깨기', val: hit },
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
  const ink = (n) => (n && n.c) || TINT[F.job] || TINT[0], pale = () => PALE[F.job] || PALE[0], pow = (n, p) => (n.k || 0) * (p || 1);
  const when = (t, fn) => F.later(t, () => { if (F.ok()) fn(F.me); }); // t초 뒤에. 쓰러졌거나 떠났으면 건너뛰어요
  const here = () => at(F.me.x, F.me.y, F.me.z), mid = (o, k = 0.6) => at(o.x, o.y + o.fig.height * k, o.z);
  const spot = (x, z, h = 0.06) => at(x, F.ground(x, z) + h, z);                                   // 그 자리의 땅에서 h만큼 위
  const out = (a, r, c = F.me, h = 0.06) => spot(c.x + Math.sin(a) * r, c.z + Math.cos(a) * r, h); // c에서 a 쪽으로 r미터

  // 칼이 지나가는 화면 각도. angle은 옆으로 벨 때, along은 땅을 따라 앞으로 그을 때
  function angle(clip) { if (typeof F.angle === 'function') return F.angle(clip); let a = Math.atan2(Math.sin(F.me.yaw) * 0.67, Math.cos(F.me.yaw)); if (clip === 'slashL') a += Math.PI; return a + (Math.cos(a) < 0 ? 0.42 : -0.42) + rnd(-0.18, 0.18); }
  const along = (yaw) => Math.atan2(-Math.cos(yaw) * 0.67, Math.sin(yaw));

  // ── 그림 ──
  const ringAt = (c, color, size, secs = 0.4) => F.fx('ring', at(c.x, c.y + 0.06, c.z), { color, size, secs, flat: true });
  // 땅에서 솟은 얼음 결정 무리. 결정은 한 번에 여덟 무리(버거운 폰은 넷)까지만 서 있을 수 있어서, 자리가 차면 작은 것은 땅에서 솟는 칼날 하나로 바꿔 그려요. 큰 것은 늘 결정으로 그려요
  const CAP = view.low ? 4 : 8; let stand = [];
  function ice(p, r, h, color, n = 6, secs = 0.8) {
    const now = performance.now(); stand = stand.filter((t) => t > now); if (stand.length < CAP || r >= 1.3) { stand.push(now + (secs + 0.38) * 1000); F.fx('crystal', p, { r, h, n, secs, color }); return; }
    shard(at(p.x, p.y - 0.3, p.z), at(p.x + rnd(-0.2, 0.2), p.y + h * 0.95, p.z + rnd(-0.2, 0.2)), color, clamp(h * 0.62, 0.6, 2.4), 0.1);
  }
  const flake = (p, r, color, secs = 1, spin = 0.6) => F.fx('seal', p, { kind: 'frost', r, secs, color, spin }); // 바닥의 눈꽃 문양
  const snow = (c, r, n = 14, secs = 1, color = SNOW) => F.fx('petals', spot(c.x, c.z), { n, r, secs, color }); // 휘도는 눈송이
  const fog = (c, r, color, secs = 1.2) => F.fx('cloud', spot(c.x, c.z), { r, secs, color });           // 바닥에 깔리는 냉기
  const grit = (p, n, color, power = 1.2) => F.fx('chips', p, { n, color, power });                     // 튀는 얼음 조각
  const shard = (a, b, color, size = 1, secs = 0.14) => F.fx('sword', a, b, { secs, color, size });     // 날아가는 얼음 칼날
  const ghost = (color, secs = 0.3, p = here(), yaw = F.me.yaw) => F.fx('shade', p, yaw, { secs, color });
  const flash = (color, k, secs = 0.12) => { F.fx('vignette', color, k); F.later(secs, () => F.fx('vignette', color, 0), true); }; // 화면 가장자리에 서리가 껴요. 꺼지는 것은 꼭 불러요
  const cut = (p, ang, size, color, width = 1.2, secs = 0.22) => F.fx('slash', p, { angle: ang, size, color, secs, width });
  const front = (c, yaw, d, h = 0.95) => at(c.x + Math.sin(yaw) * d, c.y + h, c.z + Math.cos(yaw) * d);
  // yaw 쪽으로 날아가는 얼음 초승달. d는 떠나는 자리
  const moon = (c, yaw, long, size, color, secs = 0.24, h = 0.8, d = 0.4) => F.fx('crescent', front(c, yaw, d, h), yaw, { long, secs, color, size });
  const cross = (p, size, A, B, width = 1.6, secs = 0.3, tilt = 0.74) => { cut(p, tilt, size, A, width, secs); cut(p, Math.PI - tilt, size, B, width, secs); }; // X자
  // a에서 b까지 곧은 빛줄기 하나. 꿰뚫고 지나간 길이에요
  function streak(a, b, color, width = 1, secs = 0.3, h = 0.85) { const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz); if (len > 0.3) cut(at((a.x + b.x) / 2, (a.y + b.y) / 2 + h, (a.z + b.z) / 2), along(Math.atan2(dx, dz)), Math.max(3.2, len * 1.15), color, width, secs); }
  function iceRing(c, r, n, size, h, color, gap = 0.02, secs = 0.8, spikes = 4) { const m = few(n), a0 = rnd(TAU); for (let i = 0; i < m; i++) when(i * gap, () => ice(out(a0 + (i * TAU) / m, r, c), size * rnd(0.85, 1.15), h * rnd(0.85, 1.15), color, spikes, secs)); }
  // 두 줄로 어긋나며 앞으로 솟는 결정. 나아갈수록 커져요
  function iceRow(c, yaw, long, n, side, size, h, color, gap = 0.03, secs = 0.7) { const m = few(n), cz = Math.cos(yaw), sx = Math.sin(yaw); for (let i = 0; i < m; i++) when(i * gap, () => { const u = (long * (i + 0.7)) / m, s = (i % 2 ? 1 : -1) * side, g = 0.75 + (0.5 * i) / m; ice(spot(c.x + sx * u + cz * s, c.z + cz * u - sx * s), size * g, h * g, color, 4, secs); }); }
  // 두 칼끝에 냉기가 맺혀요
  function chillTips(secs, A, B) { const fig = F.me.fig; F.fx('glint', fig.tip, { secs, size: 0.5, color: A }); if (fig.tipL) F.fx('glint', fig.tipL, { secs, size: 0.5, color: B }); }
  function drawIn(secs, color, r = 3, n = 6) { const m = few(n), a0 = rnd(TAU); for (let i = 0; i < m; i++) F.fx('flow', out(a0 + (i * TAU) / m, rnd(r * 0.7, r), F.me, rnd(0.2, 2)), F.me.fig.tip, { n: 4, color, secs }); } // 둘레의 냉기를 칼끝에 모아요
  function encase(e, color, secs) { const w = e.boss ? 1.5 : e.big ? 1 : 0.62; ice(spot(e.x, e.z), w, Math.min(3.4, e.fig.height * 0.95), color, 5, secs); } // 몸을 감싼 얼음
  // 얼음이 한꺼번에 깨지는 소리와 그림. r은 크기(m), hard는 세기
  function shatter(c, r, A, B, hard = 1) {
    const g = spot(c.x, c.z), m = few(2 + Math.round(hard * 2)), a0 = rnd(TAU); grit(at(g.x, g.y + 0.9, g.z), 10 + hard * 6, B, 1.4 + hard * 0.4); F.fx('impact', at(g.x, g.y + 0.9, g.z), { color: B, size: r * 1.1, secs: 0.28 });
    for (let i = 0; i < m; i++) { const q = out(a0 + (i * TAU) / m, r * 0.6, g, 0.7); grit(q, 6, i % 2 ? A : B, 1.4); F.fx('spark', q, { n: 5, color: A, power: 1.2 }); }
    ringAt(g, B, r * 2.2, 0.42); ringAt(g, A, r * 1.4, 0.3); F.shake(0.018 + 0.014 * hard); F.snd('crack', { gain: Math.min(1, 0.5 + hard * 0.2), rate: Math.max(0.8, 1.3 - hard * 0.14) }); if (hard > 1.2) F.snd('boom', { gain: 0.3 + hard * 0.15, rate: 1.35 - hard * 0.12 });
  }

  // ── 맞히기 ──
  const chill = (e, secs = 1.6) => { if (live(e)) e.cold = Math.max(e.cold || 0, secs); };              // 냉기에 맞으면 느려져요
  function bite(e, k, o = NONE) { if (!live(e)) return; F.strike(e, F.roll(k), o); chill(e, o.cold); } // 하나만 맞히기
  function fling(e, c, r) { if (!live(e) || e.boss) return; const dx = e.x - c.x, dz = e.z - c.z, w = (r * (e.big ? 0.4 : 1)) / Math.max(0.4, Math.hypot(dx, dz)); F.shove(e, dx * w, dz * w); }
  function pull(c, r, keep, big = 0.5) { for (const e of F.foes) if (live(e) && !e.boss) { const d = F.gapOf(e, c); if (d < r && d > keep) { const v = ((d - keep) / d) * (e.big ? big : 1); F.shove(e, (c.x - e.x) * v, (c.z - e.z) * v); } } } // c로 끌려와 keep만큼 떨어져 서요
  // test에 걸린 적을 한꺼번에 맞히고 느리게 해요. 첫째만 크게 그리고 셋째부터는 조용해요
  // o: big 큰 한 방, soft 칼자국 없이, clip 벤 쪽, stun 기절 초, seen 한 번씩만 맞게, fling 바깥으로 날리는 거리(from에서), push 앞으로 미는 거리(a 쪽으로), cold 느려지는 초
  function smite(test, k, o = NONE) {
    const list = F.foes.filter((e) => live(e) && !(o.seen && o.seen.has(e)) && test(e)).sort((a, b) => a.d - b.d), color = o.color || ink(); let i = 0;
    for (const e of list) {
      if (!live(e)) continue; if (o.seen) o.seen.add(e);
      F.strike(e, F.roll(k), { main: i === 0 && !o.soft, big: !!o.big, clip: o.clip, stun: o.stun || 0, color, quiet: i > (o.soft ? 0 : 1) }); i++; if (!live(e)) continue;
      chill(e, o.cold); if (o.fling) fling(e, o.from || F.me, o.fling); if (o.push && !e.boss) { const w = o.push * (e.big ? 0.4 : 1); F.shove(e, Math.sin(o.a) * w, Math.cos(o.a) * w); }
    }
    return i;
  }
  const inRing = (c, r) => (e) => F.gapOf(e, c) < r;
  const inFan = (c, r, half, yaw) => (e) => { const d = F.gapOf(e, c); return d < r && (d < 0.9 || Math.abs(angDiff(yaw, F.toward(c, e))) < half); };
  // (x, z)에서 yaw 쪽으로 head미터까지, 폭 wide인 줄
  const inLane = (x, z, yaw, head, wide, from = -0.4) => { const sx = Math.sin(yaw), cz = Math.cos(yaw); return (e) => { const dx = e.x - x, dz = e.z - z, u = dx * sx + dz * cz; return u > from && u < head + 0.35 && Math.abs(dx * cz - dz * sx) < wide * 0.5 + 0.35; }; };
  // 앞으로 나아가며 줄 위의 적을 한 번씩 베요
  function sweep(c, yaw, long, wide, k, o = NONE) { const seen = o.seen || new Set(), secs = o.time || 0.26; F.run(secs, (t) => { if (F.ok()) smite(inLane(c.x, c.z, yaw, 0.5 + (long - 0.5) * Math.min(1, t / secs), wide), k, { ...o, seen, a: yaw }); }); }
  // 둘레로 퍼지며 한 번씩 베요
  function spread(c, R, k, o = NONE) { const seen = o.seen || new Set(), secs = o.time || 0.22; F.run(secs, (t) => { if (F.ok()) smite(inRing(c, 0.8 + (R - 0.8) * Math.min(1, t / secs)), k, { ...o, seen, from: c }); }); }

  // ── 노리기와 움직이기 ──
  const face = (f, r) => { const me = F.me, o = F.keep(f, r); if (o) me.yaw = F.toward(me, o); return o; };
  const close = (o, want, max) => { if (!live(o)) return; const me = F.me, step = clamp(F.gapOf(o, me) - want, 0, max), a = F.toward(me, o); if (step > 0.02) F.shove(me, Math.sin(a) * step, Math.cos(a) * step); }; // 거리가 남으면 파고들어요
  const near = (r, max, f) => F.around(r, max, live(f) && F.gapOf(f, F.me) < r + 1 ? f : null).filter(live);
  function thick(f, reach, r) { // 적이 가장 많이 모인 자리
    const list = near(reach, 12, f); let best = null, most = 0; for (const a of list) { let m = a.boss ? 4 : 0; for (const b of list) if (F.gapOf(a, b) < r) m++; if (m > most) { most = m; best = a; } }
    if (!best) return out(F.me.yaw, Math.min(2, reach * 0.5)); let x = 0, z = 0, m = 0; for (const b of list) if (F.gapOf(best, b) < r) { x += b.x; z += b.z; m++; } return spot(x / m, z / m);
  }
  function clearOf(x, z) { const me = F.me; for (const k of [1, 0.7, 0.4]) { const a = me.x + (x - me.x) * k, b = me.z + (z - me.z) * k; if (!F.blocked(a, b) && F.clearTo(a, b)) return at(a, me.y, b); } return here(); } // 벽에 막히면 그 앞까지만 가요
  // (x, z)까지 secs초 만에 미끄러져요. each(주인공, 0~1)는 가는 동안, end(주인공)는 다 갔을 때
  function dash(x, z, secs, end, each) {
    const g = clearOf(x, z), x0 = F.me.x, z0 = F.me.z; let done = 0;
    F.run(secs, (t) => { if (!F.ok()) return; const me = F.me, k = Math.min(1, t / secs), d = k - done; done = k; F.slide(me, (g.x - x0) * d, (g.z - z0) * d); me.ix = me.iz = 0; if (each) each(me, k); }, () => { if (F.ok() && done >= 1 && end) end(F.me); });
  }
  // o를 꿰뚫고 past미터 지나쳐 서요. 떠난 자리에 잔상이 남아요. end(주인공, 떠난 자리, 간 쪽)
  function pass(o, past, secs, color, end) {
    const me = F.me, c = here(), yaw = F.toward(me, o), d = F.gapOf(o, me) + past; me.yaw = yaw; ghost(color, 0.32, c, yaw);
    dash(me.x + Math.sin(yaw) * d, me.z + Math.cos(yaw) * d, secs, (m) => { m.yaw = yaw; if (end) end(m, c, yaw); });
  }
  return { ink, pale, pow, when, here, mid, spot, out, angle, along, ringAt, ice, flake, snow, fog, grit, shard, ghost, flash, cut, front, moon, cross, streak, iceRing, iceRow, chillTips, drawIn, encase, shatter, chill, bite, fling, pull, smite, inRing, inFan, inLane, sweep, spread, face, close, near, thick, dash, pass };
}

// ───────── 기본 공격: 오른손과 왼손을 번갈아 아주 빠르게 베고, 네 번째마다 X자로 긋거나 한 바퀴 돌며 크게 베요 ─────────
let beat = 0, swift = null; // swift는 설풍보가 켜져 있는 동안만 있어요
function basic(F, f, T) {
  const { ink, pale, here, spot, out, angle, ringAt, ice, snow, grit, ghost, cut, front, moon, cross, chill, inRing, inFan, inLane } = tools(F);
  const j = clamp(F.job, 0, 5), C = ink(), H = pale(), i = beat % 4, big = i === 3, whirl = big && beat % 8 === 7, clip = whirl ? 'spin' : big ? 'slashR' : F.flip(i), me0 = F.me; beat++;
  const haste = Math.max(0.6, (F.stat.haste || 1) + (F.rage ? F.rage.haste || 0 : 0)), wind = clamp((big ? 0.12 : 0.09) / haste, 0.045, 0.12), q = F.roll(T.dmg * HIT.beat[i]), step = clamp(F.gapOf(f, me0) - 1.05, 0, 0.9);
  f.due += q.dmg; me0.fig.play(clip, { wind, hold: big ? 0.08 : 0.02 }); F.snd(big ? 'swingBig' : 'swing', { gain: big ? 0.5 : 0.42, rate: (big ? 1.2 : 1.3 + i * 0.07) * rnd(0.97, 1.04) }); if (step > 0.02) F.shove(me0, Math.sin(me0.yaw) * step, Math.cos(me0.yaw) * step);
  F.later(wind, () => {
    f.due = Math.max(0, f.due - q.dmg); const R = HIT.reach[j] * (big ? 1.1 : 1), o = F.ok() && F.keep(f, R + 0.5); if (!live(o)) return;
    const me = F.me, yaw = F.toward(me, o), c = here(), A = i % 2 ? H : C, B = i % 2 ? C : H, long = HIT.wind[j] * (big ? 1.25 : 1) * F.wide, part = { dmg: q.dmg * HIT.more, crit: false };
    const near1 = whirl ? inRing(c, R) : inFan(c, R, HIT.half[j], yaw), lane = long ? inLane(c.x, c.z, yaw, long, HIT.wide[j] * F.wide) : null;
    if (whirl) { // 두 칼을 벌리고 한 바퀴. 단계가 오르면 얼음 초승달이 사방으로 흩어져요
      const N = few(3 + j), a0 = rnd(TAU); for (let k = 0; k < N; k++) moon(c, a0 + (k * TAU) / N, R * 0.6, 1.3 + j * 0.16, k % 2 ? H : C, 0.24, 0.75); ringAt(c, C, R * 2, 0.3); if (j > 1) F.fx('vortex', spot(c.x, c.z), { r: R, secs: 0.35, color: C, turns: 1 }); if (j > 3) snow(c, R, 10, 0.7);
    } else if (big) { // X자로 긋고, 그 자리에 얼음이 맺혀요
      cross(front(c, yaw, 1.1), 2.5 + j * 0.34, C, H, 1.3 + j * 0.12, 0.26); if (long) for (const s of [-0.16, 0.16]) moon(c, yaw + s, long, 1.7 + j * 0.2, s > 0 ? H : C, 0.3); if (j > 0) ice(out(yaw, clamp(F.gapOf(o, c) + 0.4, 1, R)), 0.45 + j * 0.1, 0.7 + j * 0.2, C, 4, 0.5);
      grit(front(c, yaw, 1.3), 4 + j, H, 1);
    } else {
      cut(front(c, yaw, 1), angle(clip), 1.9 + j * 0.3, A, 1 + j * 0.08, 0.18); if (long) moon(c, yaw, long, 1.3 + j * 0.2, A, 0.26, 0.65 + 0.18 * i); if (j > 4) moon(c, yaw, long * 0.7, 1.5, B, 0.22, 1.15); // 마지막 직업은 두 겹
    }
    if (big) { F.shake(0.005 + j * 0.0015); F.snd('crack', { gain: 0.14 + j * 0.02, rate: 1.5 }); }
    F.strike(o, q, { main: true, big, clip, color: A }); chill(o, HIT.cold);
    for (const e of F.foes.slice()) if (e !== o && live(e) && (near1(e) || (lane && lane(e)))) { F.strike(e, part, { clip, quiet: true, color: C }); chill(e, HIT.cold); }
    if (swift) { // 설풍보: 잔상이 한발 늦게 같은 자리를 베어요
      const s = i % 2 ? 1 : -1, g = at(c.x + Math.cos(yaw) * s * 0.7 - Math.sin(yaw) * 0.4, c.y, c.z - Math.sin(yaw) * s * 0.7 - Math.cos(yaw) * 0.4); if (!view.low || big) ghost(B, 0.22, g, yaw); cut(front(g, yaw, 1.3, 1.1), angle(F.flip(i + 1)), 2 + j * 0.2, B, 0.9, 0.2);
      if (swift.echo && live(o)) F.strike(o, { dmg: q.dmg * swift.echo, crit: false }, { quiet: true, color: B });
    }
  });
}

// ───────── 기술 함수: (노린 적, 숫자, 세기) => 동작이 걸리는 초 ─────────
const acts = (F) => {
  const { ink, pale, pow, when, here, mid, spot, out, angle, along, ringAt, ice, flake, snow, fog, grit, shard, ghost, flash, cut, front, moon, cross, streak, iceRing, iceRow, chillTips, drawIn, encase, shatter, chill, bite, pull, smite, inRing, inFan, inLane, sweep, spread, face, close, near, thick, dash, pass } = tools(F);
  const halt = {}, stopOf = (key) => { const q = halt[key]; halt[key] = null; if (q) q(); }; // 이어지는 기술을 다시 쓰면 앞의 것은 거둬요

  // 쌍빙참: 오른쪽, 왼쪽을 눈 깜짝할 새 번갈아 베고 마지막에 X자로 그어요. fly가 있으면 벨 때마다 초승달이 그만큼 더 날아가요
  function twFlurry(f, n, p) {
    const C = ink(n), H = pale(), k = pow(n, p), N = n.hits, gap = 0.11, wind = 0.06;
    for (let i = 0; i < N; i++) {
      const last = i === N - 1, clip = F.flip(i), A = i % 2 ? H : C; let on = true; // 둘레에 적이 없으면 남은 칼은 쉬어요
      when(i * gap, (me) => { if (i && !F.crowd(6)) { on = false; return; } close(face(f, n.r + 1.4), 1.2, 0.8); me.fig.play(clip, { wind, hold: last ? 0.14 : 0 }); F.snd('swing', { gain: 0.5, rate: 1.2 + i * 0.09 }); });
      when(i * gap + wind, (me) => {
        if (!on) return; const yaw = me.yaw, c = here(), seen = new Set(); cut(front(c, yaw, 1, 0.7 + 0.18 * (i % 3)), angle(clip), n.wide * (0.85 + i * 0.08), A, 1.2, 0.2); moon(c, yaw, n.fly ? n.wide + n.fly : 1.1, n.wide * 0.72, A, n.fly ? 0.3 : 0.2, 0.7 + 0.15 * (i % 3));
        if (last) { cross(front(c, yaw, 1.3), n.wide * 1.15, C, H, 1.6, 0.28); ice(out(yaw, 1.6, c), 0.6, 0.9, C, 5, 0.5); grit(front(c, yaw, 1.5), 8, H); F.shake(0.014); F.snd('crack', { gain: 0.35, rate: 1.35 }); }
        smite(inFan(c, n.wide, 1.2, yaw), k, { clip, big: last, color: A, seen }); if (n.fly) sweep(c, yaw, n.wide + n.fly, n.wide * 0.8, k, { seen, clip, color: A });
      });
    }
    return N * gap + 0.14;
  }

  // 설인비: 앞에 부챗살로 뜬 얼음 칼날이 차례로 날아가 박혀요. 박힌 자리에 얼음이 돋아요. twin이면 칼날마다 짝이 하나씩 더 따라가요
  function twFan(f, n, p) {
    const C = ink(n), H = pale(), k = pow(n, p), N = n.hits, lead = 0.2, gap = 0.05, fly = 0.15; face(f, n.r + 1); F.me.fig.play('spin', { wind: lead, hold: 0.16 }); F.snd('draw', { gain: 0.6, rate: 1.4 }); chillTips(lead + 0.1, C, H);
    const side = (i) => i - (N - 1) / 2, from = (c, yaw, i, h = 1.25) => at(c.x + Math.sin(yaw) * 0.7 + Math.cos(yaw) * side(i) * 0.34, c.y + h - Math.abs(side(i)) * 0.1, c.z + Math.cos(yaw) * 0.7 - Math.sin(yaw) * side(i) * 0.34);
    when(0.05, (me) => { const c = here(); for (let i = 0; i < N; i++) if (!view.low || i % 2 === 0) F.fx('glint', from(c, me.yaw, i), { secs: lead + i * gap, size: 0.5, color: i % 2 ? H : C }); });
    for (let i = 0; i < N; i++) when(lead + i * gap, (me) => {
      const list = near(n.r + 1, N, f), o = list.length ? list[i % list.length] : null, c = here(), a = from(c, me.yaw, i), g = o ? spot(o.x, o.z) : out(me.yaw + side(i) * 0.22, n.long, c), A = i % 2 ? H : C, top = o ? mid(o) : at(g.x, g.y + 0.5, g.z);
      shard(a, top, A, 0.95, fly); F.snd('throw', { gain: 0.4, rate: 1.25 + i * 0.06 }); if (n.twin) shard(from(c, me.yaw, i, 1.8), at(top.x + rnd(-0.5, 0.5), top.y - 0.3, top.z + rnd(-0.5, 0.5)), i % 2 ? C : H, 0.8, fly + 0.03);
      when(fly, () => { const w = live(o) ? spot(o.x, o.z) : g; if (i % 2 === 0 || n.twin) ice(w, 0.5 * (n.twin ? 1.4 : 1), 0.8 * (n.twin ? 1.4 : 1), C, 4, 0.5); grit(at(w.x, w.y + 0.8, w.z), 5, H); if (live(o)) bite(o, k, { main: true, big: i === N - 1, clip: F.flip(i), color: A }); smite((e) => e !== o && F.gapOf(e, w) < n.wide, k * (n.more || 0.4), { soft: true, color: C }); });
    });
    return lead + N * gap + 0.12;
  }

  // 빙로참: 발밑에 얼음 길이 깔리고, 그 위를 미끄러지며 베요. 지나간 길에서 결정이 세 번 돋아 뒤따라 찔러요
  function twGlide(f, n, p) {
    const C = ink(n), H = pale(), k = pow(n, p), W = n.wide, secs = 0.24, o = face(f, n.r + 1.5), me0 = F.me, yaw = me0.yaw, far = clamp(o ? F.gapOf(o, me0) + 1.5 : n.long, 3, n.long), c = here(), seen = new Set(), sx = Math.sin(yaw), cz = Math.cos(yaw); let mark = 0.4, j = 0, went = far;
    me0.fig.play('slashL', { wind: 0.1, hold: 0.1 }); F.snd('swing', { gain: 0.7, rate: 1.1 }); F.snd('whirl', { gain: 0.4, rate: 1.4 }); ringAt(c, H, 2, 0.25); chillTips(secs + 0.1, C, H); when(0.12, (me) => me.fig.play('slashR', { wind: 0.1, hold: 0.16 }));
    dash(me0.x + sx * far, me0.z + cz * far, secs, (me) => {
      const b = here(); went = clamp((b.x - c.x) * sx + (b.z - c.z) * cz, 1, n.long); streak(c, b, H, 1.3, 0.4, 0.12); cross(front(b, yaw, 0.6), 2.6, C, H, 1.4, 0.24); fog(at((b.x + c.x) / 2, c.y, (b.z + c.z) / 2), went * 0.4, C, 0.9); if (me.fig.squash) me.fig.squash(0.3);
      for (let i = 1; i < n.hits; i++) when(i * 0.11, () => { const s = W * (0.12 + 0.17 * i); iceRow(c, yaw, went, n.twin ? 6 : 4, s, 0.5 + i * 0.1, 0.7 + i * 0.3, i % 2 ? C : H, 0.015, 0.5); smite(inLane(c.x, c.z, yaw, went, W), k, { soft: i < n.hits - 1, big: i === n.hits - 1, clip: F.flip(i), color: C }); F.snd('crack', { gain: 0.3 + i * 0.08, rate: 1.5 - i * 0.12 }); F.shake(0.008 + i * 0.004); });
    }, (me) => { const u = (me.x - c.x) * sx + (me.z - c.z) * cz; if (u > mark) { mark = u + 1.1; ghost(j++ % 2 ? H : C, 0.28); flake(spot(me.x, me.z), W * 0.55, C, 0.8, 0); } smite(inLane(c.x, c.z, yaw, u + 0.6, W), k, { seen, clip: 'slashL', push: 0.25, a: yaw, color: C }); });
    return secs + 0.3;
  }

  // 교상참: 두 칼을 엇갈려 그으면 X자 칼바람이 커지면서 날아가요. 두 번 이어져요. twin이면 양옆으로도 초승달이 갈라져요
  function twCross(f, n, p) {
    const C = ink(n), H = pale(), k = pow(n, p), sets = Math.max(1, Math.round(n.hits / 2)), wind = 0.12, gap = 0.27;
    for (let j = 0; j < sets; j++) {
      const last = j === sets - 1; let on = true; when(j * gap, (me) => { if (j && !F.crowd(n.long)) { on = false; return; } face(f, n.r + 1.5); me.fig.play(j % 2 ? 'spin' : 'slashR', { wind, hold: last ? 0.2 : 0.02 }); chillTips(wind + 0.05, C, H); F.snd('swingBig', { gain: 0.6, rate: 1.15 + j * 0.12 }); });
      when(j * gap + wind, (me) => {
        if (!on) return; const yaw = me.yaw, c = here(), A = j % 2 ? H : C, B = j % 2 ? C : H, S = n.wide * (1 + j * 0.2), M = few(5);
        for (let i = 0; i < M; i++) when(i * 0.045, () => cross(front(c, yaw, 0.9 + (n.long * i) / M, 1), S * (0.75 + (0.55 * i) / M), A, B, 1.7, 0.22)); for (const s of [-1, 1]) moon(c, yaw, n.long, S * 0.9, s > 0 ? B : A, 0.3, 0.95 + s * 0.3);
        if (n.twin) for (const s of [-0.5, 0.5]) moon(c, yaw + s, n.long * 0.8, S * 0.7, s > 0 ? A : B, 0.3);
        sweep(c, yaw, n.long, S, k, { clip: 'slashR', big: true, push: 0.3, color: A }); when(0.07, () => sweep(c, yaw, n.long, S, k, { clip: 'slashL', big: last, push: 0.2, color: B }));
        F.shake(0.016 + j * 0.006); F.snd('whirl', { gain: 0.4, rate: 1.3 }); if (last) when(0.28, () => { const g = out(yaw, n.long * 0.85, c); ice(g, 1.1, 1.7, C, 7, 0.7); shatter(g, 1.6, C, H, 0.7); });
      });
    }
    return sets * gap + 0.16;
  }

  // 쌍한자: 두 칼을 나란히 뻗어 적을 꿰뚫고 지나갔다가, 돌아서서 한 번 더 꿰뚫어요. 두 줄의 얼음 자국이 나란히 남아요
  function twPierce(f, n, p) {
    const C = ink(n), H = pale(), k = pow(n, p), lead = 0.14, gap = 0.34; face(f, n.r + 1.5); F.me.fig.play('thrust', { wind: lead, hold: 0.12 }); chillTips(lead + 0.1, C, H); drawIn(lead, H, 2.4, 4); F.snd('draw', { gain: 0.7, rate: 1.3 });
    for (let i = 0; i < n.hits; i++) {
      if (i) when(i * gap, (me) => { face(f, n.r + 3); me.fig.play('thrust', { wind: lead, hold: 0.2 }); chillTips(lead + 0.1, H, C); });
      when(i * gap + lead, (me) => {
        const o = F.keep(f, n.r + 3), to = o || out(me.yaw, 2.6), A = i % 2 ? H : C, B = i % 2 ? C : H; F.snd('swingBig', { gain: 0.8, rate: 1.05 + i * 0.15 }); F.slow(0.4, 0.05);
        pass(to, 1.7, 0.07, A, (m, c, yaw) => {
          const b = here(), len = Math.max(n.long, Math.hypot(b.x - c.x, b.z - c.z) + 0.8), sx = Math.sin(yaw), cz = Math.cos(yaw), list = n.twin ? [-0.55, -0.2, 0.2, 0.55] : [-0.24, 0.24];
          for (const s of list) F.fx('lance', at(c.x + cz * s, c.y + 1, c.z - sx * s), at(c.x + sx * len + cz * s, c.y + 0.9, c.z + cz * len - sx * s), { color: s > 0 ? A : B, size: 1.5 + n.wide * 0.12, secs: 0.09 }); // 나란한 두 줄
          streak(c, out(yaw, len, c), H, 1.5, 0.4, 1); iceRow(c, yaw, len, 6, n.wide * 0.4, 0.55, 1.1 + i * 0.4, A, 0.025, 0.6); ringAt(b, B, 2.6, 0.3); grit(front(b, yaw, 0.4), 10, H, 1.4);
          smite(inLane(c.x, c.z, yaw, len, n.wide), k, { big: true, clip: F.flip(i), color: A, cold: 2 }); F.shake(0.026 + i * 0.01); F.snd('crack', { gain: 0.6, rate: 1.15 - i * 0.1 }); flash(C, 0.22, 0.08); if (m.fig.squash) m.fig.squash(0.4);
        });
      });
    }
    return n.hits * gap + 0.18;
  }

  // 폭설연참: 앞에 눈보라를 몰아치며 숨 쉴 틈 없이 베어요. 마지막에 큰 X자와 함께 길이 얼어붙어요
  function twBlizzard(f, n, p) {
    const C = ink(n), H = pale(), k = pow(n, p), N = n.hits, gap = 0.08, L = n.long; face(f, n.r + 1.5); F.snd('whirl', { gain: 0.8, rate: 1.1 }); flash(C, 0.28, N * gap); let quit = false;
    for (let i = 0; i < N; i++) when(0.05 + i * gap, (me) => {
      const last = i === N - 1; if (quit || (i && !F.crowd(L + 1.5))) { quit = true; return; } const o = face(f, n.r + 1.5); if (i % 4 === 0) close(o, 1.6, 0.6); if (i % 2 === 0) me.fig.play(F.flip(i / 2), { wind: 0.045, hold: 0 });
      const yaw = me.yaw, c = here(), A = i % 2 ? H : C, b = yaw + rnd(-0.45, 0.45), d = rnd(1, L * 0.75); cut(front(c, b, d, rnd(0.5, 1.6)), rnd(TAU), rnd(2.4, 3.4) * (0.8 + i * 0.025), A, 1.1, 0.2);
      if (i % 4 === 0) { F.fx('gale', at(c.x, c.y + 0.5, c.z), yaw, { long: L, wide: n.wide * 1.3, secs: 0.42, color: C }); snow(out(yaw, L * 0.45, c), L * 0.5, 16, 0.8); } if (i % 2) { const s = rnd(-1, 1) * n.wide * 0.5; shard(at(c.x + Math.cos(yaw) * s, c.y + rnd(0.7, 1.7), c.z - Math.sin(yaw) * s), front(c, yaw + rnd(-0.28, 0.28), L, 0.6), A, 0.7, 0.16); } if (i % 3 === 0) moon(c, b, L * 0.8, n.wide * 0.6, A, 0.26, rnd(0.6, 1.2));
      if (n.twin && i % 5 === 2) iceRow(c, yaw + rnd(-0.4, 0.4), L, 3, 0.3, 0.55, 1, H, 0.03, 0.5);
      smite(inFan(c, L, 0.62, yaw), k, { clip: F.flip(i), soft: i % 2 === 1 && !last, big: last, color: A, push: 0.04, a: yaw }); F.snd('swing', { gain: 0.38, rate: 1.2 + (i % 5) * 0.08 }); if (i % 4 === 0) F.shake(0.01);
      if (last) { me.fig.play('spin', { wind: 0.05, hold: 0.22 }); cross(front(c, yaw, L * 0.35, 1.1), 5.4, C, H, 2.2, 0.36); iceRow(c, yaw, L, 8, n.wide * 0.35, 0.8, 1.7, C, 0.025, 0.7); shatter(out(yaw, L * 0.5, c), 2.4, C, H, 1.3); }
    });
    return N * gap + 0.24;
  }

  // 빙순진: 두 칼을 땅에 꽂으면 눈꽃이 번지고, 결정이 안쪽에서 바깥쪽으로 두 겹 솟아요
  function twSprout(f, n, p) {
    const C = ink(n), H = pale(), k = pow(n, p), R = n.wide, T = n.tall || 1.3, lead = 0.22, N = n.hits; close(face(f, n.r + 1.5), 1.6, 0.8); F.me.fig.play('overhead', { wind: lead, hold: 0.24 }); F.snd('swingBig', { gain: 0.65, rate: 1.1 }); chillTips(lead, C, H);
    when(lead, (me) => { const c = here(); flake(c, R, C, 0.9, 0.2); ringAt(c, H, R * 2.1, 0.45); F.snd('quake', { gain: 0.35, rate: 1.5 }); F.shake(0.018); if (me.fig.squash) me.fig.squash(0.5); });
    for (let i = 0; i < N; i++) when(lead + 0.04 + i * 0.17, () => {
      const c = here(), r = R * lerp(0.42, 0.86, N > 1 ? i / (N - 1) : 1), last = i === N - 1; iceRing(c, r, 4 + i * 3, 0.55 + i * 0.2, T * (0.8 + i * 0.5), i % 2 ? H : C, 0.012, 0.6); if (last && n.twin) when(0.1, () => iceRing(c, R * 1.08, 8, 0.85, T * 1.8, C, 0.01, 0.6));
      smite(inRing(c, R), k, { big: last, clip: F.flip(i), fling: last ? 0.6 : 0, from: c, color: C }); F.snd('crack', { gain: 0.45, rate: 1.4 - i * 0.2 }); F.shake(0.014 + i * 0.006);
    });
    return lead + 0.3;
  }

  // 한인륜: 얼음 검이 몸 둘레를 돌며 스치는 적을 베요. 끝날 때는 사방으로 흩어져 날아가요. twin이면 안쪽에 거꾸로 도는 고리가 하나 더 있어요
  function twOrbit(f, n, p) {
    const C = ink(n), H = pale(), k = pow(n, p), R = n.wide, N = n.hits, gap = n.secs / N, me0 = F.me; let i = 0, a = rnd(TAU); face(f, n.r + 1.5); me0.fig.play('spin', { wind: 0.16, hold: 0.1 }); F.snd('draw', { gain: 0.7, rate: 1.2 }); F.snd('whirl', { gain: 0.5, rate: 1.2 }); stopOf('orbit');
    const root = me0.fig.root || me0, rings = [F.fx('orbit', root, { kind: 'sword', n: n.count, r: R * 0.82, y: 0.9, secs: n.secs, color: C, size: 0.8, spin: 5 })]; if (n.twin) rings.push(F.fx('orbit', root, { kind: 'knife', n: 5, r: R * 0.45, y: 1.3, secs: n.secs, color: H, size: 0.9, spin: -6.5 }));
    const stop = F.run(n.secs, (t) => {
      if (!F.ok() || i >= N || t < (i + 0.7) * gap) return; const s = i++, c = here(), A = s % 2 ? H : C; a += 1.9; moon(at(c.x + Math.sin(a) * R * 0.6, c.y, c.z + Math.cos(a) * R * 0.6), a + 1.4, 1.5, R * 0.6, A, 0.28, 0.85, 0);
      if (s % 3 === 1) snow(c, R, 10, 0.9); if (s % 3 === 0) F.snd('whirl', { gain: 0.3, rate: 1.4 }); smite(inRing(c, R + 0.2), k, { clip: F.flip(s), soft: s % 2 === 1, color: A });
    }, () => { if (!F.ok() || i < N) return; const c = here(), M = few(n.count + 2); for (let j = 0; j < M; j++) { const b = a + (j * TAU) / M; shard(out(b, R * 0.8, c, 0.9), out(b, R * 1.9, c, 0.2), j % 2 ? H : C, 0.9, 0.16); } ringAt(c, C, R * 2.6, 0.35); F.snd('throw', { gain: 0.5, rate: 1.2 }); });
    halt.orbit = () => { stop(); for (const q of rings) if (q && q.stop) q.stop(); };
    return 0.34;
  }

  // 상화원: 선 자리에 커다란 눈꽃이 피고, 그 위의 적은 발이 얼며 계속 베여요. count는 한 번에 돋는 결정의 수
  function twFrost(f, n, p) {
    const C = ink(n), H = pale(), k = pow(n, p), R = n.wide, N = n.hits, gap = n.secs / N, lead = 0.24; let i = 0; face(f, n.r + 1.5); F.me.fig.play('overhead', { wind: lead, hold: 0.22 }); chillTips(lead, C, H); F.snd('swing', { gain: 0.6, rate: 0.9 });
    when(lead, () => {
      const c = here(); flake(c, R, C, n.secs, 0.22); flake(c, R * 0.55, H, n.secs, -0.4); if (n.twin) flake(c, R * 0.8, H, n.secs, 0.12); ringAt(c, H, R * 2.2, 0.6); fog(c, R * 0.9, C, 2.2); snow(c, R, 18, 1.4); iceRing(c, R * 0.92, 6, 0.5, 0.9, C, 0.03, 0.9); F.snd('crack', { gain: 0.4, rate: 0.95 }); F.shake(0.014);
      F.run(n.secs, (t) => {
        if (!F.ok() || i >= N || t < i * gap + 0.1) return; const s = i++, m = few(n.count || 2); for (let j = 0; j < m; j++) ice(out(rnd(TAU), R * Math.sqrt(rnd(0.04, 0.85)), c), rnd(0.45, 0.75), rnd(0.8, 1.4), j % 2 ? H : C, 4, 0.55);
        if (s % 2 === 0) ringAt(c, s % 4 ? H : C, R * 2, 0.7); if (s % 4 === 3) { snow(c, R, 14, 1.3); fog(c, R * 0.8, C, 1.8); } if (s % 2) F.snd('crack', { gain: 0.14, rate: 1.7 }); smite(inRing(c, R + 0.2), k, { soft: true, cold: 2, color: C });
      });
    });
    return lead + 0.24;
  }

  // 설월산: 빙글빙글 돌며 얼음 초승달을 사방으로 뿌려요. 뿌릴 때마다 조금씩 틀어져서 꽃처럼 겹쳐요
  function twMoons(f, n, p) {
    const C = ink(n), H = pale(), k = pow(n, p), R = n.wide, N = n.hits, M = few(n.count || 8), gap = 0.14, a0 = F.me.yaw; face(f, n.r + 1.5); F.snd('whirl', { gain: 0.8, rate: 1.05 });
    for (let i = 0; i < N; i++) when(0.08 + i * gap, (me) => {
      const c = here(), A = i % 2 ? H : C, last = i === N - 1; if (i % 2 === 0) me.fig.play('spin', { wind: 0.12, hold: last ? 0.2 : 0 }); for (let j = 0; j < M; j++) if (last || (i + j) % 2 === 0) moon(c, a0 + i * 0.2 + (j * TAU) / M, R - 0.9, 1.5 + i * 0.16, A, 0.32, 0.65 + 0.12 * (i % 3), 0.5); // 앞의 다섯 번은 반씩 엇갈려 뿌려요
      if (i % 2 === 0) ringAt(c, H, R * 1.9, 0.35); if (last) { snow(c, R, 18, 1); ringAt(c, C, R * 2.3, 0.45); iceRing(c, R * 0.85, 6, 0.7, 1.2, C, 0.02, 0.6); }
      spread(c, R, k, { time: 0.2, clip: F.flip(i), big: last, fling: last ? 0.9 : 0.06, color: A }); F.snd('swing', { gain: 0.5, rate: 1.1 + i * 0.07 }); F.shake(0.009 + i * 0.002);
    });
    return N * gap + 0.22;
  }

  // 한파첩: 두 칼을 벌려 칠 때마다 냉기의 고리가 겹겹이 퍼져요. 갈수록 넓어지고, 마지막 고리는 그대로 얼어붙어요
  function twWaves(f, n, p) {
    const C = ink(n), H = pale(), k = pow(n, p), N = n.hits, gap = 0.21; face(f, n.r + 1.5); chillTips(0.2, C, H); drawIn(0.16, H, 3, 5);
    for (let i = 0; i < N; i++) {
      const last = i === N - 1; when(i * gap, (me) => { me.fig.play(last ? 'overhead' : F.flip(i), { wind: 0.12, hold: last ? 0.26 : 0 }); });
      when(i * gap + 0.12, (me) => {
        const c = here(), R = n.wide * lerp(0.62, 1, N > 1 ? i / (N - 1) : 1), A = i % 2 ? H : C, B = i % 2 ? C : H; ringAt(c, A, R * 2.1, 0.42); when(0.06, () => ringAt(c, B, R * 1.7, 0.4)); when(0.12, () => ringAt(c, A, R * 1.3, 0.36)); flake(c, R * 0.7, A, 0.5, i % 2 ? -0.8 : 0.8);
        const M = few(4), a0 = rnd(TAU); for (let j = 0; j < M; j++) F.fx('gale', at(c.x, c.y + 0.3, c.z), a0 + (j * TAU) / M, { long: R, wide: R * 1.1, secs: 0.36, color: A }); if (i % 2 === 0) fog(c, R * 0.75, A, 0.9);
        if (last) { iceRing(c, R * 0.88, n.twin ? 12 : 8, 0.8, 1.7, C, 0.012, 0.7); if (n.twin) iceRing(c, R * 0.55, 6, 0.7, 1.2, H, 0.012, 0.7); F.fx('burst', spot(c.x, c.z), { color: H, size: 3.4, secs: 0.6 }); if (me.fig.squash) me.fig.squash(0.6); flash(C, 0.3, 0.12); }
        spread(c, R, k, { time: 0.18, clip: F.flip(i), big: last, fling: last ? 1.1 : 0.22, color: A, cold: 2 }); F.shake(0.012 + i * 0.005); F.snd('boom', { gain: 0.25 + i * 0.07, rate: 1.7 - i * 0.12 }); F.snd('whirl', { gain: 0.4, rate: 1.2 + i * 0.06 });
      });
    }
    return N * gap + 0.24;
  }

  // 동빙옥: 적이 모인 곳에 얼음 벽이 빙 둘러 솟고, 벽에서 돋은 칼날이 안을 오가며 베요. 마지막에 감옥째 깨져요. count는 벽을 이룬 기둥의 수
  function twPrison(f, n, p) {
    const C = ink(n), H = pale(), k = pow(n, p), N = n.hits, R = n.wide, T = n.tall || 2.6, lead = 0.3, gap = 0.13, end = lead + N * gap + 0.14, M = n.count || 8; face(f, n.r + 1.5); const g = thick(f, n.r, 3); let a = rnd(TAU);
    F.me.fig.play('cheer', { wind: 0.2, hold: 0.5 }); F.snd('roar', { gain: 0.4, rate: 1.5 }); flake(g, R, C, end, 0.35); ringAt(g, H, R * 2, lead); flash(C, 0.3, end - 0.1); chillTips(lead, C, H); when(end - 0.24, (me) => { me.yaw = F.toward(me, g); me.fig.play('slashR', { wind: 0.22, hold: 0.24 }); chillTips(0.2, H, C); });
    when(lead * 0.7, () => { iceRing(g, R * 0.94, M, 0.95, T, C, 0.02, end - lead * 0.7 - 0.12, 5); F.snd('quake', { gain: 0.6, rate: 1.3 }); F.snd('crack', { gain: 0.5, rate: 0.9 }); F.shake(0.026); pull(g, R + 1, R * 0.45, 0.4); });
    for (let i = 0; i < N - 1; i++) when(lead + i * gap, () => {
      a += 2.4; const A = i % 2 ? H : C; for (const s of n.twin && !view.low ? [-0.5, 0.5] : [0]) shard(out(a + s, R * 0.9, g, 1.5), out(a + s + Math.PI, R * 0.7, g, 0.5), A, 1.15, 0.13); if (i % 2 === 0) cut(at(g.x, g.y + 1, g.z), rnd(TAU), R * 0.85, A, 1.4, 0.24); if (i % 3 === 0) ringAt(g, A, R * 1.7, 0.3);
      F.snd('swing', { gain: 0.42, rate: 1.15 + i * 0.04 }); F.shake(0.008); smite(inRing(g, R), k, { soft: i % 3 > 0, clip: F.flip(i), color: A }); pull(g, R + 0.8, R * 0.4, 0.2);
    });
    when(end, () => { cross(at(g.x, g.y + 1.3, g.z), R * 1.5, C, H, 2.4, 0.38); ice(g, R * 0.45, T * 1.3, H, 9, 0.35); shatter(g, R * 0.8, C, H, 1.8); F.fx('burst', g, { color: H, size: 4.2, secs: 0.6 }); snow(g, R, 20, 1.1); flash(H, 0.42, 0.14); F.slow(0.3, 0.1); smite(inRing(g, R + 0.2), k, { big: true, clip: 'slashR', fling: 1, from: g, color: C }); });
    return end + 0.24;
  }

  // 설영섬: 번쩍이며 적에서 적으로 꿰뚫고 다녀요. 지나간 길마다 빛줄기와 잔상이 남아요
  function twBlink(f, n, p) {
    const C = ink(n), H = pale(), k = pow(n, p), N = n.hits, gap = 0.17, lead = 0.1, been = new Set(); let last = null; const me0 = F.me; face(f, n.r + 1.5); me0.fig.play('draw', { wind: lead, hold: 0 }); F.snd('draw', { gain: 0.8, rate: 1.4 }); ringAt(me0, H, 2.4, 0.25); flash(C, 0.24, lead + N * gap);
    for (let i = 0; i < N; i++) when(lead + i * gap, (me) => {
      const list = near(n.r + 1.5, 9, f), o = list.find((e) => !been.has(e)) || list.find((e) => e !== last) || list[0]; if (!o) return; been.add(o); last = o; const A = i % 2 ? H : C, B = i % 2 ? C : H, end = i === N - 1;
      me.fig.play(i % 2 ? 'slashL' : 'slashR', { wind: 0.05, hold: end ? 0.24 : 0.02 }); F.snd('swing', { gain: 0.6, rate: 1.3 + i * 0.1 });
      pass(o, 1.4, 0.06, A, (m, c, yaw) => {
        const b = here(), len = Math.hypot(b.x - c.x, b.z - c.z); streak(c, b, A, 1.6, 0.34); streak(c, b, SNOW, 0.6, 0.42, 1.05); if (live(o)) { F.fx('impact', mid(o), { color: B, size: 2 }); grit(mid(o), 6, H); } if (n.twin) ice(spot(o.x, o.z), 0.8, 1.5, C, 6, 0.55); ringAt(b, B, 1.8, 0.24);
        bite(o, k, { main: true, big: true, clip: F.flip(i), color: A }); smite((e) => e !== o && inLane(c.x, c.z, yaw, len, n.wide)(e), k * (n.more || 0.6), { soft: true, color: A }); F.shake(0.012 + i * 0.003);
        if (end) { cross(front(b, yaw, -1.2), 3.2, C, H, 1.5, 0.3); F.snd('crack', { gain: 0.45, rate: 1.3 }); }
      });
    });
    return lead + N * gap + 0.18;
  }

  // 결빙인: 두 칼을 맞부딪치면 찬 빛이 퍼져 적이 얼음 속에 갇혀요. 잠깐 뒤 얼음이 저마다 깨져요
  function twFreeze(f, n, p) {
    const C = ink(n), H = pale(), k = pow(n, p), R = n.wide, lead = 0.26, hold = 0.62; face(f, n.r + 1.5); F.me.fig.play('cheer', { wind: lead, hold: 0.2 }); chillTips(lead, C, H); drawIn(lead, H, R * 0.8, 6); F.snd('cue', { gain: 0.4, rate: 1.5 });
    when(lead, () => {
      const c = here(), got = F.foes.filter((e) => live(e) && F.gapOf(e, c) < R); flake(c, R, C, hold + 0.3, 0.15); ringAt(c, SNOW, R * 2.2, 0.3); ringAt(c, C, R * 2, 0.5); fog(c, R * 0.85, H, 1.1); F.fx('impact', at(c.x, c.y + 1.6, c.z), { color: SNOW, size: 2.6, secs: 0.3 }); flash(H, 0.45, 0.12); F.slow(0.35, 0.1); F.snd('crack', { gain: 0.7, rate: 0.85 }); F.snd('gong', { gain: 0.25, rate: 1.6 }); F.shake(0.02);
      const seen = new Set(); spread(c, R, k, { seen, time: 0.16, stun: n.stun, cold: 2.6, color: C }); got.slice(0, few(9)).forEach((e, i) => when(0.04 + i * 0.015, () => { if (live(e)) encase(e, i % 2 ? H : C, hold - 0.06); }));
      when(hold, () => { got.slice(0, few(6)).forEach((e, i) => when(i * 0.02, () => { if (live(e)) { grit(mid(e), 9, H, 1.5); F.fx('impact', mid(e), { color: C, size: 1.8 }); } })); shatter(c, R * 0.6, C, H, 0.9); if (n.twin) { iceRing(c, R * 0.9, 8, 0.8, 1.5, C, 0.01, 0.5); snow(c, R, 18, 1); } smite(inRing(c, R + 0.4), k, { big: true, clip: 'slashR', color: H, cold: 2 }); });
    });
    return lead + 0.3;
  }

  // 설풍보: 발밑에 눈바람이 일고 손이 훨씬 빨라져요. 켜져 있는 동안 기본 공격마다 잔상이 한 번 더 베고, 곁의 적은 저절로 느려져요. echo는 잔상이 주는 몫
  function twHaste(f, n, p) {
    const C = ink(n), H = pale(), R = n.wide, me0 = F.me, mine = { echo: n.echo || 0 }; let next = 0.35, i = 0; me0.fig.play('cheer', { wind: 0.16, hold: 0.22 }); F.snd('whirl', { gain: 0.8, rate: 1.4 }); F.snd('cue', { gain: 0.5, rate: 1.3 }); flash(C, 0.32, 0.25); F.shake(0.014);
    const c0 = here(); F.fx('vortex', spot(c0.x, c0.z), { r: R, secs: 0.6, color: C, turns: 3 }); F.fx('burst', spot(c0.x, c0.z), { color: H, size: 3, secs: 0.7 }); snow(c0, R, 20, 1.2); flake(c0, R, C, 0.9, 1.6); for (const s of [-1, 1]) ghost(s > 0 ? H : C, 0.5, at(c0.x + Math.cos(me0.yaw) * s * 0.8, c0.y, c0.z - Math.sin(me0.yaw) * s * 0.8));
    F.buff({ secs: n.secs, atk: (n.atk || 0) * (p || 1), haste: n.haste || 0, darts: 0, cut: n.cut || 0, tox: 0, color: C }); stopOf('haste'); swift = mine;
    halt.haste = F.run(n.secs, (t) => {
      if (!F.ok() || t < next) return; next += 0.5; i++; const me = F.me; ringAt(me, i % 2 ? H : C, R * 1.4, 0.4); if (i % 3 === 0) snow(me, R * 0.8, 9, 0.9); if (i % 4 === 2) F.fx('vortex', spot(me.x, me.z), { r: R * 0.6, secs: 0.5, color: C, turns: 2 }); if (n.twin && i % 2) iceRing(here(), R * 0.8, 3, 0.45, 0.8, C, 0.03, 0.5); for (const e of F.foes) if (live(e) && F.gapOf(e, me) < R) chill(e, 1);
    }, () => { if (swift === mine) swift = null; });
    return 0.32;
  }

  // 빙영쌍무: 얼음 잔상 둘이 갈라져 나와 셋이 적을 에워싸고 베요. 마지막에는 셋이 한꺼번에 가운데를 꿰뚫어요
  function twMirror(f, n, p) {
    const C = ink(n), H = pale(), k = pow(n, p), N = n.hits, R = n.wide, lead = 0.16, gap = 0.17, o = face(f, n.r + 1.5), me0 = F.me, S = n.twin ? 4 : 2; close(o, 1.5, 1.4); let g = o ? spot(o.x, o.z) : out(me0.yaw, 1.6); me0.fig.play('draw', { wind: lead, hold: 0 }); F.snd('draw', { gain: 0.7, rate: 1.2 });
    for (let j = 0; j < S; j++) { const a = me0.yaw + Math.PI + ((j + 1) * TAU) / (S + 1); if (view.low && j > 1) continue; F.fx('flow', F.me.fig.tip, out(a, 1.8, g, 0.9), { n: 5, color: j % 2 ? H : C, secs: lead }); }
    for (let i = 0; i < N; i++) when(lead + i * gap, (me) => {
      if (live(o)) g = spot(o.x, o.z); const last = i === N - 1, base = F.toward(g, me); me.yaw = F.toward(me, g); me.fig.play(F.flip(i), { wind: 0.05, hold: last ? 0.26 : 0 });
      for (let j = 1; j <= S; j++) { // 잔상들. 벨 때마다 자리를 조금씩 옮겨요
        if (view.low && j > 2) continue; const a = base + (j * TAU) / (S + 1) + (i % 2 ? 0.3 : -0.3), q = out(a, last ? 2.3 : 1.7, g, 0), A = j % 2 ? C : H; ghost(A, last ? 0.4 : 0.24, q, a + Math.PI); if (last) { const w = out(a + Math.PI, 2.4, g, 0); streak(q, w, A, 1.7, 0.4); } else cut(at(g.x + Math.sin(a) * 0.6, g.y + 0.7 + 0.22 * j, g.z + Math.cos(a) * 0.6), along(a) + rnd(-0.7, 0.7), R * 0.95, A, 1.2, 0.2);
      }
      cut(front(here(), me.yaw, 1), angle(F.flip(i)), R, i % 2 ? H : C, 1.3, 0.22); F.snd('swing', { gain: 0.5, rate: 1.1 + i * 0.07 }); if (i % 2 === 0) F.shake(0.009);
      if (!last) { smite(inRing(g, R), k, { clip: F.flip(i), color: i % 2 ? H : C }); return; }
      pass(g, 1.8, 0.07, C, () => { ice(g, 1.2, 2, C, 8, 0.45); cross(at(g.x, g.y + 1, g.z), R * 1.5, C, H, 1.9, 0.34); shatter(g, R * 0.8, C, H, 1.1); smite(inRing(g, R + 0.3), k, { big: true, clip: 'slashR', fling: 0.5, from: g, color: C }); });
    });
    return lead + N * gap + 0.24;
  }

  // 흡한결: 거꾸로 도는 눈바람이 적을 발치로 끌어와 한 덩이로 얼리고, 한 바퀴 돌며 깨뜨려요
  function twGather(f, n, p) {
    const C = ink(n), H = pale(), k = pow(n, p), R = n.wide, me0 = F.me, c = here(); face(f, n.r + 1.5); me0.fig.play('spin', { wind: 0.2, hold: 0.1 }); F.snd('whirl', { gain: 0.9, rate: 0.85 }); F.fx('vortex', spot(c.x, c.z), { r: R, secs: 0.6, color: C, turns: -2.5 }); F.fx('twister', spot(c.x, c.z), { r: 1.5, h: 4, secs: 0.75, color: H }); ringAt(c, C, R * 2, 0.45); snow(c, R * 0.8, 18, 0.8);
    when(0.16, () => {
      const list = near(R, few(8), f); list.forEach((e, i) => F.fx('flow', mid(e), at(c.x, c.y + 1, c.z), { n: 4, color: i % 2 ? H : C, secs: 0.3 })); smite(inRing(c, R), k, { soft: true, color: C }); pull(c, R, 1.35); when(0.12, () => pull(c, R, 1.35));
    });
    when(0.44, (me) => { me.fig.play('overhead', { wind: 0.06, hold: 0.12 }); flake(c, 3, C, 0.6, 0.2); iceRing(c, 1.6, n.twin ? 9 : 6, 0.85, 1.9, C, 0.01, 0.42, 6); flash(H, 0.4, 0.12); F.slow(0.35, 0.08); F.snd('crack', { gain: 0.65, rate: 0.85 }); F.shake(0.02); smite(inRing(c, R * 0.62), k, { stun: n.stun, clip: 'slashL', color: H, cold: 2.4 }); });
    when(0.72, (me) => { me.fig.play('spin', { wind: 0.12, hold: 0.22 }); F.snd('swingBig', { gain: 0.8, rate: 1.05 }); });
    when(0.84, () => { const M = few(8), a0 = rnd(TAU); for (let j = 0; j < M; j++) moon(c, a0 + (j * TAU) / M, R * 0.6, 1.8, j % 2 ? H : C, 0.3); shatter(c, R * 0.55, C, H, 1.6); F.fx('burst', spot(c.x, c.z), { color: H, size: 3.6, secs: 0.6 }); if (n.twin) iceRing(c, R * 0.7, 8, 0.8, 1.5, H, 0.012, 0.6); smite(inRing(c, R * 0.72), k, { big: true, clip: 'slashR', fling: 0.9, from: c, color: C }); });
    return 1.08;
  }

  // 한사절: 적이 모인 곳을 별 모양으로 다섯 번 가로지르며 얼음 실을 걸어요. 칼을 거두면 실이 팽팽해졌다가 한꺼번에 끊어져요
  function twThread(f, n, p) {
    const C = ink(n), H = pale(), k = pow(n, p), R = n.wide, N = Math.max(1, Math.floor(n.hits / 2)), rest = n.hits - N, lead = 0.12, gap = 0.13, me0 = F.me, lines = []; face(f, n.r + 1.5); const g = thick(f, n.r, 3); let a = F.toward(g, me0);
    me0.fig.play('draw', { wind: lead, hold: 0 }); F.snd('draw', { gain: 0.8, rate: 1.3 }); flash(C, 0.3, lead + N * gap + 0.4); ringAt(g, C, R * 2, 0.7);
    for (let i = 0; i < N; i++) when(lead + i * gap, (me) => {
      a += Math.PI * 0.8; const c = here(), q = out(a, R * 0.72, g, 0), A = i % 2 ? H : C; me.yaw = F.toward(me, q); ghost(A, 0.6, c); me.fig.play(F.flip(i), { wind: 0.04, hold: 0 }); F.snd('swing', { gain: 0.5, rate: 1.4 + i * 0.08 });
      dash(q.x, q.z, 0.07, () => { const b = here(); lines.push([c, b]); streak(c, b, A, 0.7, 0.75, 0.9); ringAt(b, A, 1.6, 0.26); smite(inRing(g, R), k, { soft: i % 2 === 1, clip: F.flip(i), color: A }); F.shake(0.009); });
    });
    const t1 = lead + N * gap + 0.12; when(t1, (me) => { me.yaw = F.toward(me, g); me.fig.play('block', { wind: 0.1, hold: 0.2 }); F.snd('cue', { gain: 0.45, rate: 1.7 }); lines.forEach(([x, y], i) => { streak(x, y, i % 2 ? C : SNOW, 1.2, 0.34, 0.9); if (n.twin) streak(x, y, H, 0.7, 0.34, 1.6); }); }); // 실이 팽팽해져요
    for (let i = 0; i < rest; i++) when(t1 + 0.28 + i * 0.045, () => {
      const l = lines[i % Math.max(1, lines.length)], m = l ? spot((l[0].x + l[1].x) / 2, (l[0].z + l[1].z) / 2, 0.9) : at(g.x, g.y + 0.9, g.z); grit(m, 8, i % 2 ? C : H, 1.5); cut(at(g.x + rnd(-0.6, 0.6), g.y + rnd(0.7, 1.5), g.z), rnd(TAU), R * 0.9, i % 2 ? H : C, 1.4, 0.24);
      if (!i) { shatter(g, R * 0.6, C, H, 1.6); ice(g, 1.5, 2.6, H, 8, 0.4); if (n.twin) iceRing(g, R * 0.7, 8, 0.8, 1.6, C, 0.01, 0.5); flash(H, 0.4, 0.12); F.slow(0.3, 0.08); } smite(inRing(g, R + 0.2), k, { big: i === 0, soft: i > 0, clip: F.flip(i), fling: i === rest - 1 ? 0.8 : 0, from: g, color: C });
    });
    return t1 + 0.28 + rest * 0.045 + 0.12;
  }

  // 쇄빙난무: 적 둘레를 번쩍이며 눈에 보이지 않게 베어요. 벨 때마다 얼음이 덧붙고, 칼을 거두는 순간 한꺼번에 깨져요
  function twDance(f, n, p) {
    const C = ink(n), H = pale(), k = pow(n, p), R = n.wide, last4 = Math.min(4, n.hits - 1), N = n.hits - last4, gap = 0.07, lead = 0.12, o = face(f, n.r + 1.5), me0 = F.me; let g = o ? spot(o.x, o.z) : out(me0.yaw, 1.6), a = o ? F.toward(o, me0) : me0.yaw + Math.PI;
    me0.fig.play('draw', { wind: lead, hold: 0 }); F.snd('draw', { gain: 0.9, rate: 1.3 }); flash(C, 0.35, lead + N * gap + 0.25); flake(g, R, C, lead + N * gap + 0.4, 1.2); F.slow(0.5, 0.1);
    for (let i = 0; i < N; i++) when(lead + i * gap, (me) => {
      if (live(o)) g = spot(o.x, o.z); const A = i % 2 ? H : C, grow1 = 1 + (0.6 * i) / N; a += 2.4;
      if (i % 2 === 0) { const c = here(), q = out(a, 1.7, g, 0); ghost(A, 0.3, c); dash(q.x, q.z, 0.05, (m) => { m.yaw = F.toward(m, g); }); me.fig.play(i % 4 ? 'slashL' : 'slashR', { wind: 0.04, hold: 0 }); } else ghost(A, 0.26, out(a, 1.9, g, 0), a + Math.PI);
      cut(at(g.x + rnd(-0.5, 0.5), g.y + rnd(0.6, 1.5), g.z + rnd(-0.3, 0.3)), rnd(TAU), R * 0.95 * grow1, A, 1.2 + grow1 * 0.3, 0.24); if (i % 3 === 0) moon(at(g.x, g.y, g.z), a, R * 0.7, 1.8 * grow1, A, 0.26, 0.9, 0.2); if (i % 4 === 3) ice(out(a, rnd(0.4, R * 0.55), g), 0.7, 1 + i * 0.07, i % 8 === 3 ? H : C, 5, 0.3 + (N - i) * gap + 0.2);
      if (n.twin && i % 3 === 1) shard(out(a, R * 1.1, g, 1.8), out(a + Math.PI, R * 0.4, g, 0.4), H, 1, 0.12); smite(inRing(g, R), k, { clip: F.flip(i), soft: i % 3 > 0, color: A }); F.snd('swing', { gain: 0.42, rate: 1.2 + i * 0.03 }); if (i % 3 === 0) F.shake(0.009);
    });
    const t1 = lead + N * gap; when(t1, (me) => { me.yaw = F.toward(me, g); me.fig.play('block', { wind: 0.08, hold: 0.24 }); ice(g, R * 0.42, 2.8, C, 9, 0.34); ringAt(g, H, R * 1.6, 0.25); F.snd('cue', { gain: 0.5, rate: 1.6 }); });
    for (let i = 0; i < last4; i++) when(t1 + 0.3 + i * 0.05, () => {
      if (!i) { cross(at(g.x, g.y + 1.2, g.z), R * 1.6, C, H, 2.4, 0.4); shatter(g, R * 0.8, C, H, 2); F.fx('burst', g, { color: H, size: 4, secs: 0.6 }); snow(g, R, 20, 1.2); flash(H, 0.5, 0.14); F.slow(0.25, 0.12); if (n.twin) iceRing(g, R * 0.85, 8, 0.9, 1.9, C, 0.01, 0.55); } else { ringAt(g, i % 2 ? C : H, R * (1.2 + i * 0.4), 0.36); grit(at(g.x, g.y + 1, g.z), 9, H, 1.8); }
      smite(inRing(g, R + 0.2), k, { big: i === 0, soft: i > 0, clip: F.flip(i), fling: i === last4 - 1 ? 1.2 : 0, from: g, color: C });
    });
    return t1 + 0.3 + last4 * 0.05 + 0.16;
  }

  // 빙봉기: 땅을 찍으면 얼음이 앞으로 달려가며 점점 커지다가, 세 번째에 산 하나가 통째로 솟아요. twin이면 양옆에도 봉우리가 붙어요
  function twMountain(f, n, p) {
    const C = ink(n), H = pale(), k = pow(n, p), R = n.wide, T = n.tall || 5.4, N = n.hits, lead = 0.34, gap = 0.26; close(face(f, n.r + 1.5), 2, 0.8); const g = thick(f, n.r, 2.8); F.me.yaw = F.toward(F.me, g);
    F.me.fig.play('overhead', { wind: lead, hold: N * gap }); chillTips(lead, C, H); drawIn(lead, H, 3.4, 7); F.snd('swingBig', { gain: 0.8, rate: 0.85 }); flash(C, 0.34, lead + N * gap); flake(g, R, C, lead + N * gap + 0.5, 0.3);
    for (let i = 0; i < N; i++) when(lead + i * gap, (me) => {
      const c = here(), u = N > 1 ? i / (N - 1) : 1, last = i === N - 1, w = at(lerp(c.x, g.x, 0.45 + 0.55 * u), g.y, lerp(c.z, g.z, 0.45 + 0.55 * u)), q = spot(w.x, w.z), S = lerp(0.3, 1, u * u);
      ice(q, R * 0.62 * S + 0.3, T * S, C, 6 + i * 2, last ? 1 : 0.5); if (last) { ice(q, R * 0.4, T * 0.72, H, 6, 0.95); iceRing(q, R * 0.8, 8, 1, T * 0.34, H, 0.015, 0.85, 5); if (n.twin) for (const s of [-1, 1]) when(0.08, () => ice(out(me.yaw + (s * Math.PI) / 2, R * 0.75, q), R * 0.36, T * 0.66, C, 7, 0.85)); }
      ringAt(q, H, R * (0.9 + 1.3 * u), 0.45); F.fx('dust', q, { n: 6 + i * 3, size: 1 + i * 0.4, color: '#dcecf6' }); grit(at(q.x, q.y + 0.5, q.z), 8 + i * 4, H, 1.4 + i * 0.4); F.shake(0.02 + i * 0.018); F.snd('quake', { gain: 0.5 + i * 0.22, rate: 1.3 - i * 0.2 }); F.snd('crack', { gain: 0.5 + i * 0.15, rate: 1.15 - i * 0.12 });
      if (last) { F.fx('burst', q, { color: H, size: 5, secs: 0.8 }); fog(q, R, C, 1.6); flash(H, 0.5, 0.16); F.slow(0.28, 0.14); if (me.fig.squash) me.fig.squash(0.8); when(0.82, () => { grit(at(q.x, q.y + T * 0.5, q.z), 22, H, 2); snow(q, R, 22, 1.3); F.snd('crack', { gain: 0.4, rate: 0.8 }); }); }
      smite(inRing(g, R), k, { big: true, clip: F.flip(i), fling: last ? 1.3 : 0, from: g, color: C, cold: 2.4 });
    });
    return lead + N * gap + 0.26;
  }

  // 설검우: 두 칼을 하늘로 던지듯 치켜들면, 왼쪽 하늘과 오른쪽 하늘에서 얼음 검이 엇갈려 쏟아져요. tall은 검의 크기
  function twRain(f, n, p) {
    const C = ink(n), H = pale(), k = pow(n, p), N = n.hits, S = n.tall || 1.5, R = 1.3 + S * 0.35, lead = 0.34, gap = 0.055, fall = 0.18; face(f, n.r + 2); F.me.fig.play('cheer', { wind: 0.2, hold: 0.7 }); F.snd('roar', { gain: 0.4, rate: 1.5 }); F.snd('whirl', { gain: 0.6, rate: 1.1 }); chillTips(lead, C, H); flash(C, 0.32, lead + N * gap);
    const c0 = here(); flake(c0, n.wide, C, lead + N * gap + 0.3, 0.5); for (const s of [-0.5, 0.5]) shard(at(c0.x, c0.y + 1.6, c0.z), at(c0.x + s * 3, c0.y + 7, c0.z - 0.5), s > 0 ? H : C, 1.2, 0.2); snow(c0, n.wide, 20, 1.6);
    for (let i = 0; i < N; i++) when(lead + i * gap, () => {
      const list = near(n.wide, 10, f), o = list.length ? list[i % list.length] : null, s = i % 2 ? 1 : -1, last = i === N - 1, g = o ? spot(o.x + rnd(-0.35, 0.35), o.z + rnd(-0.35, 0.35)) : out(rnd(TAU), rnd(1, n.wide * 0.8)), A = i % 2 ? H : C;
      shard(at(g.x + s * 3.2, g.y + 6.5, g.z - 1), at(g.x, g.y + 0.25, g.z), A, S * rnd(0.9, 1.15), fall); if (n.twin && i % 3 === 0) { const q = out(rnd(TAU), rnd(1, n.wide * 0.9)); shard(at(q.x - s * 3, q.y + 6, q.z - 1), at(q.x, q.y + 0.2, q.z), C, S * 0.8, fall + 0.04); } if (i % 3 === 0) F.snd('throw', { gain: 0.35, rate: 1.3 });
      when(fall, () => { ringAt(g, A, R * 1.5, 0.28); if (i % 3 === 0) { ice(g, 0.6, 1.1, i % 2 ? C : H, 4, 0.5); grit(at(g.x, g.y + 0.3, g.z), 5, H); } if (i % 4 === 0) { F.shake(0.01); F.snd('crack', { gain: 0.3, rate: rnd(1.3, 1.6) }); } smite(inRing(g, R), k, { clip: F.flip(i), soft: i % 3 === 2, big: last, color: A }); });
    });
    when(lead + N * gap + 0.05, () => { const g = thick(f, n.wide, 2.6); for (const s of [-1, 1]) F.fx('giant', spot(g.x + s * 0.7, g.z), { kind: 'sword', size: 3.4 * S * 0.8, secs: 0.18, stay: 0.3, color: s > 0 ? H : C }); when(0.18, () => { shatter(g, 2.2, C, H, 1.4); iceRing(g, 2, 6, 0.7, 1.3, C, 0.01, 0.5); }); }); // 끝을 알리는 큰 검 둘. 피해는 앞의 것들에 다 들어 있어요
    return lead + N * gap * 0.55 + 0.2;
  }

  // 만상동결: 숨을 고르는 동안 세상이 느려지고, 찬 빛이 온 둘레를 얼려요. 안쪽부터 바깥쪽으로 두 번에 걸쳐 깨져요. count는 얼음 기둥이 선 줄의 수
  function twZero(f, n, p) {
    const C = ink(n), H = pale(), k = pow(n, p), R = n.wide, M = n.count || 7, lead = 0.44, hold = 0.56; face(f, n.r + 2); F.me.fig.play('cheer', { wind: lead, hold: hold + 0.1 }); F.snd('gong', { gain: 0.5, rate: 0.8 }); F.snd('whirl', { gain: 0.5, rate: 0.6 }); chillTips(lead, C, H); drawIn(lead, H, 5, 8); F.fx('vortex', spot(F.me.x, F.me.z), { r: R * 0.8, secs: lead, color: C, turns: -2 }); F.slow(0.45, 0.2); flash(H, 0.4, lead);
    when(lead, () => {
      const c = here(), a0 = rnd(TAU), got = F.foes.filter((e) => live(e) && F.gapOf(e, c) < R), rows = view.low ? 1 : 2; flash(C, 0.6, hold); F.slow(0.3, 0.16); flake(c, R, C, hold + 0.5, 0.1); flake(c, R * 0.6, H, hold + 0.4, -0.2); ringAt(c, SNOW, R * 2.3, 0.35); ringAt(c, C, R * 2, 0.6); fog(c, R * 0.9, C, 1.6); F.snd('crack', { gain: 0.9, rate: 0.7 }); F.snd('boom', { gain: 0.5, rate: 1.3 }); F.shake(0.035);
      for (let i = 0; i < few(M); i++) for (let j = 1; j <= rows; j++) when(0.02 + j * 0.05 + i * 0.004, () => ice(out(a0 + (i * TAU) / few(M) + j * 0.35, (R * j) / (rows + 0.3), c), 0.6 + j * 0.24, 1 + j * 1.05, (i + j) % 2 ? H : C, 5, hold + (j > 1 ? 0.24 : 0) - j * 0.05)); // 퍼지며 솟는 얼음 숲
      spread(c, R, k, { time: 0.2, stun: n.stun, cold: 3, color: C }); got.slice(0, few(7)).forEach((e, i) => when(0.1 + i * 0.012, () => { if (live(e)) encase(e, H, hold - 0.1); }));
      when(hold, (me) => { me.fig.play('spin', { wind: 0.05, hold: 0.24 }); shatter(c, R * 0.5, C, H, 1.6); smite(inRing(c, R), k, { big: true, clip: 'slashR', color: H, cold: 2 }); });
      when(hold + 0.24, () => { const Q = few(8); for (let i = 0; i < Q; i++) moon(c, a0 + (i * TAU) / Q, R * 0.85, 2.4, i % 2 ? H : C, 0.34); shatter(c, R * 0.85, H, C, 2.4); F.fx('burst', spot(c.x, c.z), { color: H, size: 5, secs: 0.7 }); snow(c, R, 22, 1.4); if (n.twin) iceRing(c, R * 0.95, 10, 1.1, 2.4, C, 0.01, 0.6); flash(SNOW, 0.6, 0.16); F.slow(0.25, 0.12); smite(inRing(c, R + 0.3), k, { big: true, clip: 'slashL', fling: 1.6, from: c, color: C }); });
    });
    return lead + hold + 0.44;
  }

  // 교빙쌍검: 왼쪽 하늘과 오른쪽 하늘에서 산만 한 얼음 검이 하나씩 떨어져 엇갈려 꽂히고, 그 자리에서 거대한 X자가 터져요. count는 둘레에 솟는 결정의 수, tall은 검의 크기
  function twTwinFall(f, n, p) {
    const C = ink(n), H = pale(), k = pow(n, p), R = n.wide, T = n.tall || 4.4, M = n.count || 6, lead = 0.4, fall = 0.26; face(f, n.r + 2); const g = thick(f, n.r, 3.2); F.me.yaw = F.toward(F.me, g);
    F.me.fig.play('cheer', { wind: 0.24, hold: lead }); F.snd('roar', { gain: 0.6, rate: 1.2 }); F.snd('drum', { gain: 0.6 }); chillTips(lead, C, H); drawIn(lead, H, 4, 7); flake(g, R, C, 1.7, 0.4); ringAt(g, H, R * 2, lead + fall); flash(C, 0.42, lead + fall); F.slow(0.5, 0.14);
    [-1, 1].forEach((s, i) => when(lead + i * 0.22, (me) => {
      const A = s > 0 ? H : C; me.fig.play(i ? 'slashL' : 'slashR', { wind: fall, hold: i ? 0.3 : 0 }); F.snd('swingBig', { gain: 0.8, rate: 0.7 + i * 0.1 }); shard(at(g.x + s * 8, g.y + 11, g.z - 1.5), at(g.x - s * 0.5, g.y + 0.3, g.z), A, T, fall); F.fx('giant', spot(g.x - s * 1, g.z + s * 0.35), { kind: 'sword', size: T * 1.75, secs: fall, stay: 0.85 - i * 0.22, color: A });
      when(fall, () => { ringAt(g, A, R * 1.8, 0.45); iceRing(g, R * (0.36 + 0.2 * i), 5, 0.8, 1.6, A, 0.012, 0.55); grit(at(g.x, g.y + 1, g.z), 16, H, 1.9); F.shake(0.045 + i * 0.012); F.snd('boom', { gain: 0.8, rate: 1.1 - i * 0.12 }); F.snd('crack', { gain: 0.5, rate: 0.95 }); flash(A, 0.4, 0.08); smite(inRing(g, R), k, { big: true, clip: F.flip(i), color: A, cold: 2.5 }); });
    }));
    const t1 = lead + fall + 0.44; when(t1, () => { cross(at(g.x, g.y + 1.6, g.z), R * 1.55, C, H, 2.6, 0.5); cross(at(g.x, g.y + 1.6, g.z), R * 1.1, SNOW, SNOW, 1, 0.42); F.shake(0.05); F.slow(0.22, 0.16); flash(SNOW, 0.6, 0.16); F.snd('boom', { gain: 0.9, rate: 0.95 }); smite(inRing(g, R), k, { big: true, clip: 'slashR', color: H }); });
    when(t1 + 0.3, () => { iceRing(g, R * 0.84, M + 2, 1.1, 2.6, C, 0.012, 0.6, 5); if (n.twin) iceRing(g, R * 1.1, M + 4, 0.9, 1.8, H, 0.012, 0.6); shatter(g, R * 0.8, C, H, 2.4); F.fx('burst', g, { color: H, size: 5.4, secs: 0.8 }); snow(g, R, 22, 1.4); fog(g, R * 0.8, C, 1.4); F.snd('quake', { gain: 0.8, rate: 0.9 }); smite(inRing(g, R + 0.2), k, { big: true, clip: 'slashL', fling: 1.7, from: g, color: C }); });
    return t1 + 0.5;
  }

  // 한천설멸: 온 화면이 겨울이 돼요. 눈보라 속을 여덟 번 가르고, 거대한 검 넷이 네 귀에 꽂히고, 그 가운데서 얼음 봉우리가 솟았다가 산산이 깨져요
  function twWinter(f, n, p) {
    const C = ink(n), H = pale(), k = pow(n, p), R = n.wide, T = n.tall || 8, half = Math.floor(n.hits / 2), quart = Math.floor(half / 2), end4 = n.hits - half - quart, lead = 0.46, gap = 0.1, t1 = lead + half * gap + 0.08, t2 = t1 + quart * 0.13 + 0.34, me0 = F.me; face(f, n.r + 2); const g = thick(f, n.r, 3.6); let a = F.toward(g, me0);
    me0.fig.play('cheer', { wind: 0.3, hold: 0.16 }); F.snd('roar', { gain: 0.8, rate: 0.95 }); F.snd('gong', { gain: 0.5, rate: 0.7 }); F.slow(0.4, 0.2); flash(C, 0.6, t2 + 0.2); chillTips(lead, C, H); drawIn(lead, H, 6, 8); flake(g, R, C, t2 + 0.7, 0.35); flake(g, R * 0.62, H, t2 + 0.6, -0.55); F.fx('vortex', g, { r: R, secs: 1.1, color: C, turns: 3 }); snow(g, R, 24, 1.8); fog(g, R, H, 2.4);
    if (!view.low) for (const s of [0, Math.PI]) { const q = out(s + 0.8, R * 0.9, g); F.fx('twister', q, { r: 1.3, h: 6, secs: t2, color: s ? H : C, to: out(s + 0.8 + 2.4, R * 0.9, g) }); } // 가장자리를 걷는 눈기둥 둘
    for (let i = 0; i < half; i++) when(lead + i * gap, (me) => { // 별 모양으로 가로지르며 베기
      a += Math.PI * 0.77; const c = here(), A = i % 2 ? H : C, q = out(a, Math.min(4.2, R * 0.5), g, 0); me.yaw = F.toward(me, q); ghost(A, 0.45, c); me.fig.play(F.flip(i), { wind: 0.04, hold: 0 }); F.snd('swing', { gain: 0.55, rate: 1.15 + i * 0.07 });
      dash(q.x, q.z, 0.06, () => { const b = here(); streak(c, b, A, 1.9, 0.5); streak(c, b, SNOW, 0.6, 0.55, 1.1); for (const s of [-1, 1]) moon(g, a + s * 0.8 + i, R * 0.8, 2.2 + i * 0.12, s > 0 ? A : C, 0.34, 0.8, 0.6); if (n.twin) shard(out(a, R, g, 4), out(a + Math.PI, R * 0.4, g, 0.3), H, 1.6, 0.14); if (i % 2) ringAt(g, A, R * 1.7, 0.35); F.shake(0.014); smite(inRing(g, R), k, { clip: F.flip(i), soft: i % 2 === 1, color: A }); });
    });
    when(t1 - 0.06, (me) => { const c = here(), d = F.gapOf(c, g); if (d > 2) { ghost(H, 0.4); dash(lerp(c.x, g.x, (d - 1.8) / d), lerp(c.z, g.z, (d - 1.8) / d), 0.08); } me.fig.play('overhead', { wind: 0.36, hold: t2 - t1 }); });
    for (let i = 0; i < quart; i++) when(t1 + i * 0.13, () => { // 네 귀에 꽂히는 거대한 검
      const b = (i * TAU) / quart + 0.78, q = out(b, R * 0.52, g), A = i % 2 ? H : C; F.fx('giant', q, { kind: 'sword', size: T * 0.95, secs: 0.24, stay: t2 - t1 - i * 0.13 - 0.1, color: A }); F.snd('swingBig', { gain: 0.6, rate: 0.7 });
      when(0.24, () => { ringAt(g, A, R * 1.9, 0.4); ice(out(b, R * 0.52 + 0.8, g), 1, 2, H, 6, 0.6); F.shake(0.034); F.snd('boom', { gain: 0.65, rate: 1.15 - i * 0.05 }); smite(inRing(g, R), k, { big: true, clip: F.flip(i), color: A, cold: 3 }); });
    });
    when(t2, () => { ice(g, R * 0.52, T, C, 12, 0.5); ice(g, R * 0.34, T * 0.7, H, 8, 0.48); iceRing(g, R * 0.78, n.count || 8, 1.2, T * 0.36, C, 0.012, 0.46, 5); if (n.twin) iceRing(g, R * 1.05, 10, 1, T * 0.26, H, 0.01, 0.44); ringAt(g, SNOW, R * 2.4, 0.4); F.shake(0.06); F.slow(0.3, 0.14); F.snd('quake', { gain: 1, rate: 0.8 }); F.snd('crack', { gain: 0.7, rate: 0.7 }); });
    for (let i = 0; i < end4; i++) when(t2 + 0.42 + i * 0.06, (me) => {
      if (!i) { cross(at(g.x, g.y + 2, g.z), R * 1.7, C, H, 2.8, 0.55); shatter(g, R * 0.9, C, H, 2.8); F.fx('burst', g, { color: H, size: 6.5, secs: 0.9 }); snow(g, R, 24, 1.8); flash(SNOW, 0.85, 0.22); F.slow(0.18, 0.2); F.shake(0.08); F.snd('boom', { gain: 1, rate: 0.8 }); if (me.fig.squash) me.fig.squash(1); } else { const M = few(6); for (let j = 0; j < M; j++) moon(g, i * 0.4 + (j * TAU) / M, R * 0.9, 2.6, (i + j) % 2 ? H : C, 0.32, 0.6 + i * 0.25); grit(at(g.x, g.y + 1 + i, g.z), 12, H, 2.2); ringAt(g, i % 2 ? C : H, R * (1.4 + i * 0.4), 0.5); }
      smite(inRing(g, R + 0.2), k, { big: i % 2 === 0, soft: i % 2 === 1, clip: F.flip(i), fling: i === end4 - 1 ? 1.9 : 0, from: g, color: i % 2 ? H : C });
    });
    return t2 + 0.5;
  }

  // 마무리 넷. 최고 레벨에서만 나와요
  // 발밑의 눈꽃이 여섯 갈래로 뻗으며 결정이 줄지어 솟아요
  function twBloom(f, n, p) {
    const C = ink(n), H = pale(), k = pow(n, p), N = n.count || 6, L = n.long || 6.5; F.me.fig.play('overhead', { wind: 0.18, hold: 0.2 }); F.snd('swing', { gain: 0.7, rate: 0.9 }); chillTips(0.18, C, H);
    when(0.18, (me) => {
      const c = here(), seen = new Set(), M = view.low ? 3 : 4; flake(c, L, C, 1, 0); ringAt(c, H, L * 2, 0.5); F.snd('crack', { gain: 0.7, rate: 0.95 }); F.shake(0.024); flash(C, 0.3, 0.12);
      for (let j = 0; j < M; j++) when(j * 0.06, () => { const m = view.low && j % 2 ? Math.ceil(N / 2) : N; for (let i = 0; i < m; i++) ice(out(me.yaw + (i * TAU) / m, (L * (j + 0.8)) / M, c), 0.5 + j * 0.12, 0.9 + j * 0.45, (i + j) % 2 ? H : C, 4, 0.6); });
      for (let i = 0; i < N; i++) sweep(c, me.yaw + (i * TAU) / N, L, n.wide, k, { seen, big: true, clip: F.flip(i), color: C, time: 0.24 });
    });
    return 0.44;
  }
  // 서리 고리가 화면 끝까지 퍼지며 적을 밀어내요
  function twHalo(f, n, p) {
    const C = ink(n), H = pale(), k = pow(n, p), R = n.wide, secs = 0.4; F.me.fig.play('spin', { wind: 0.18, hold: 0.12 }); F.snd('whirl', { gain: 0.8, rate: 1 });
    when(0.18, () => { const c = here(), M = few(10), a0 = rnd(TAU); for (let i = 0; i < M; i++) moon(c, a0 + (i * TAU) / M, R * 0.92, R * 0.42, i % 2 ? H : C, secs, 0.75, 0.2); ringAt(c, C, R * 2.2, secs + 0.12); ringAt(c, SNOW, R * 1.8, secs); fog(c, R * 0.7, C, 1); snow(c, R * 0.9, 18, 1); F.shake(0.028); F.snd('crack', { gain: 0.5, rate: 1.1 }); spread(c, R, k, { time: secs, big: true, clip: 'slashR', fling: 1.2, color: C }); });
    return 0.46;
  }
  // 등 뒤에 뜬 얼음 검이 하나씩 적을 쫓아가 박혀요
  function twVolley(f, n, p) {
    const C = ink(n), H = pale(), k = pow(n, p), N = n.hits, me0 = F.me; me0.fig.play('cheer', { wind: 0.14, hold: 0.24 }); F.snd('draw', { gain: 0.6, rate: 1.4 });
    const from = (me, i) => { const a = lerp(-1.35, 1.35, N > 1 ? i / (N - 1) : 0.5), s = Math.sin(a) * 1.5, h = 1.2 + Math.cos(a) * 1.4; return at(me.x + Math.cos(me.yaw) * s - Math.sin(me.yaw) * 0.5, me.y + h, me.z - Math.sin(me.yaw) * s - Math.cos(me.yaw) * 0.5); };
    for (let i = 0; i < N; i++) if (!view.low || i % 2 === 0) F.fx('glint', from(me0, i), { secs: 0.22 + i * 0.05, size: 0.7, color: i % 2 ? H : C });
    for (let i = 0; i < N; i++) when(0.2 + i * 0.05, (me) => {
      const list = near(n.r, 8, f), o = list.length ? list[i % list.length] : null; if (!o) return; const A = i % 2 ? H : C; shard(from(me, i), mid(o), A, 1.3, 0.15); if (i % 2 === 0) F.snd('throw', { gain: 0.4, rate: 1.3 + i * 0.04 });
      when(0.15, () => { if (!live(o)) return; bite(o, k, { main: true, big: i % 2 === 0, clip: F.flip(i), color: A }); ice(spot(o.x, o.z), 0.55, 1, A, 4, 0.45); });
    });
    return 0.34;
  }
  // 적이 모인 곳에 얼음 봉우리 하나가 솟았다가 깨져요
  function twPeak(f, n, p) {
    const C = ink(n), H = pale(), k = pow(n, p), R = n.wide, T = n.tall || 4.6, g = thick(f, n.r, 3.2); F.me.fig.play('overhead', { wind: 0.24, hold: 0.24 }); flake(g, R, C, 1, 0.4); ringAt(g, H, R * 1.8, 0.26); F.snd('swingBig', { gain: 0.7, rate: 0.9 });
    when(0.24, () => { ice(g, R * 0.5, T, C, 9, 0.6); iceRing(g, R * 0.72, n.count || 7, 0.9, T * 0.4, H, 0.012, 0.55); F.fx('burst', g, { color: H, size: 4, secs: 0.6 }); shatter(g, R * 0.7, C, H, 1.8); F.snd('quake', { gain: 0.7, rate: 1 }); flash(H, 0.42, 0.14); F.slow(0.3, 0.1); smite(inRing(g, R), k, { big: true, clip: 'slashR', fling: 1.2, from: g, color: C, cold: 2.4 }); });
    return 0.5;
  }

  return { twFlurry, twFan, twGlide, twCross, twPierce, twBlizzard, twSprout, twOrbit, twFrost, twMoons, twWaves, twPrison, twBlink, twFreeze, twHaste, twMirror, twGather, twThread, twDance, twMountain, twRain, twZero, twTwinFall, twWinter, twBloom, twHalo, twVolley, twPeak };
};

// ───────── 최고 레벨에서 커지는 것. 세기 k와 횟수 hits, 초 secs는 그대로 두고 갈래와 폭과 길이를 키워요 ─────────
const grow = {
  twFlurry: (n) => ({ ...n, wide: n.wide * 1.2, fly: 3.5 }),
  twFan: (n) => ({ ...n, wide: n.wide * 1.45, twin: true }),
  twGlide: (n) => ({ ...n, wide: n.wide * 1.45, long: n.long + 2, twin: true }),
  twCross: (n) => ({ ...n, wide: n.wide * 1.3, long: n.long + 2, twin: true }),
  twPierce: (n) => ({ ...n, wide: n.wide * 1.5, long: n.long + 2.5, twin: true }),
  twBlizzard: (n) => ({ ...n, wide: n.wide * 1.35, long: n.long + 1.5, twin: true }),
  twSprout: (n) => ({ ...n, wide: n.wide * 1.3, tall: (n.tall || 1.3) * 1.4, twin: true }),
  twOrbit: (n) => ({ ...n, wide: n.wide * 1.3, count: 7, twin: true }),
  twFrost: (n) => ({ ...n, wide: n.wide * 1.35, count: 5, twin: true }),
  twMoons: (n) => ({ ...n, wide: n.wide * 1.25, count: 12 }),
  twWaves: (n) => ({ ...n, wide: n.wide * 1.25, twin: true }),
  twPrison: (n) => ({ ...n, wide: n.wide * 1.25, tall: (n.tall || 2.6) * 1.35, count: 12, twin: true }),
  twBlink: (n) => ({ ...n, wide: n.wide * 1.7, r: n.r + 1, twin: true }),
  twFreeze: (n) => ({ ...n, wide: n.wide * 1.35, twin: true }),
  twHaste: (n) => ({ ...n, wide: n.wide * 1.5, echo: 0.4, twin: true }),
  twMirror: (n) => ({ ...n, wide: n.wide * 1.35, twin: true }),
  twGather: (n) => ({ ...n, wide: n.wide * 1.3, twin: true }),
  twThread: (n) => ({ ...n, wide: n.wide * 1.3, twin: true }),
  twDance: (n) => ({ ...n, wide: n.wide * 1.35, twin: true }),
  twMountain: (n) => ({ ...n, wide: n.wide * 1.25, tall: (n.tall || 5.4) * 1.3, twin: true }),
  twRain: (n) => ({ ...n, wide: n.wide * 1.2, tall: (n.tall || 1.5) * 1.4, twin: true }),
  twZero: (n) => ({ ...n, wide: n.wide * 1.2, count: 10, twin: true }),
  twTwinFall: (n) => ({ ...n, wide: n.wide * 1.2, tall: (n.tall || 4.4) * 1.3, count: 9, twin: true }),
  twWinter: (n) => ({ ...n, wide: n.wide * 1.15, tall: (n.tall || 8) * 1.25, count: 11, twin: true }),
};
// 칸마다 최고 레벨의 마무리. k는 읽는 쪽이 넣어요
const fin = [
  { act: 'twBloom', n: { hits: 1, r: 9, long: 6.5, wide: 1.7, count: 6 }, say: '눈꽃이 여섯 갈래로 얼어붙음' },
  { act: 'twHalo', n: { hits: 1, r: 9, wide: 7.5 }, say: '서리 고리가 퍼지며 적을 밀어냄' },
  { act: 'twVolley', n: { hits: 8, r: 9 }, say: '얼음 검 8자루가 적을 쫓음' },
  { act: 'twPeak', n: { hits: 1, r: 9, wide: 5.6, tall: 4.6, count: 7 }, say: '얼음 봉우리가 솟았다가 깨짐' },
];

// ───────── 고르는 화면의 시범. 두 칼로 빠르게 세 번 베고, 마지막에 X자로 크게 그어요 ─────────
// 고르는 화면이 주는 도구(fx, out, fig)와 전직 연출이 주는 도구(can, after, foot) 어느 쪽으로 불러도 돼요. 그사이에 캐릭터가 치워졌으면 아무것도 그리지 않아요
function show(kit) {
  const { fx, snd, color, fig } = kit || NONE, root = (kit && kit.root) || (fig && fig.root); if (!kit || !(kit.can || fx) || !(kit.out || root)) return;
  const j = clamp(Math.floor(kit.job || 0), 0, 5), C = color || TINT[j], H = PALE[j], yawOf = () => (root ? root.rotation.y : 0);
  const draw = (name, ...a) => (kit.can ? kit.can(name, ...a) : typeof fx[name] === 'function' ? fx[name](...a) : null);
  const play = (name, gain, rate) => { if (snd && snd.play) snd.play(name, { gain, rate }); else if (typeof snd === 'function') { if (kit.can) snd(name, gain, rate); else snd(name, { gain, rate }); } };
  const out = kit.out || ((d, k, h) => { const x = Math.sin(yawOf()), z = Math.cos(yawOf()), q = root.position; return at(q.x + x * d + z * k, q.y + h, q.z + z * d - x * k); }); // 앞으로 d, 옆으로 k, 높이 h
  const still = () => !root || (root.parent && root.visible), after = (ms, fn) => (kit.after ? kit.after(ms, () => { if (still()) fn(); }) : setTimeout(() => { if (still()) fn(); }, ms));
  if (fig) { draw('glint', fig.tip, { secs: 0.6, size: 0.45, color: C }); if (fig.tipL) draw('glint', fig.tipL, { secs: 0.6, size: 0.45, color: H }); }
  for (let i = 0; i < 3; i++) after(i * 130, () => { // 오른쪽, 왼쪽, 오른쪽
    if (fig) fig.play(i % 2 ? 'slashL' : 'slashR', { wind: 0.07, hold: 0.02 });
    after(70, () => { const A = i % 2 ? H : C; play('swing', 0.32, 1.25 + i * 0.1); draw('slash', out(0.65, 0, 0.85 + i * 0.2), { angle: i % 2 ? 2.7 : 0.4, size: 1.8 + j * 0.28, color: A, secs: 0.22, width: 1.1 + j * 0.06 }); if (j > 1) draw('crescent', out(0.4, 0, 0.65 + i * 0.2), yawOf(), { long: 1 + j * 0.3, secs: 0.26, color: A, size: 1.2 + j * 0.16 }); });
  });
  after(430, () => {
    if (fig) fig.play('spin', { wind: 0.14, hold: 0.16 });
    after(140, () => { // 큰 X자. 단계마다 눈꽃과 결정이 늘어요
      const m = 1 + j; play('swingBig', 0.35, 1.15); play('crack', 0.2 + j * 0.03, 1.35); for (const [a, c] of [[0.74, C], [2.4, H]]) draw('slash', out(0.9, 0, 1.05), { angle: a, size: 2.3 + j * 0.34, color: c, secs: 0.3, width: 1.5 + j * 0.1 }); draw('chips', out(1, 0, 1), { n: 6 + j * 2, color: H, power: 1.1 });
      draw('ring', out(0.2, 0, 0.06), { color: C, size: 1.8 + j * 0.45, secs: 0.4, flat: true }); if (j > 0) draw('seal', out(0, 0, 0.05), { kind: 'frost', r: 0.9 + j * 0.16, secs: 0.9, color: C, spin: 0.5 });
      for (let i = 0; i < m; i++) { const k = (i - (m - 1) / 2) * 0.5; after(i * 35, () => draw('crystal', out(1.35 - Math.abs(k) * 0.35, k, 0.02), { r: 0.32 + j * 0.03, h: 0.5 + j * 0.1 - Math.abs(k) * 0.12, n: 4, secs: 0.7, color: i % 2 ? H : C })); }
    });
    if (j === 3 && root) draw('orbit', root, { kind: 'sword', n: 4, r: 0.95, y: 0.9, secs: 0.95, color: C, size: 0.5, spin: 6 }); // 몸을 도는 얼음 검
    if (j === 4) for (const k of [-0.9, 0.9]) { draw('shade', out(-0.1, k, 0), yawOf(), { secs: 0.7, color: k > 0 ? H : C }); after(140, () => draw('slash', out(0.6, k * 0.8, 1), { angle: k > 0 ? 2.4 : 0.74, size: 2, color: k > 0 ? H : C, secs: 0.26 })); } // 함께 베는 잔상 둘
    if (j === 5) { // 등 뒤에 엇갈려 꽂히는 거대한 얼음 검 둘
      for (const s of [-1, 1]) after(s > 0 ? 130 : 0, () => { draw('giant', out(-1.3, s * 0.75, 0), { kind: 'sword', size: 3.6, secs: 0.3, stay: 0.5, color: s > 0 ? H : C }); draw('sword', out(-1.2, s * 3.4, 5.5), out(-1.2, -s * 0.2, 0.4), { secs: 0.3, color: s > 0 ? H : C, size: 1.8 }); });
      after(440, () => { play('boom', 0.28, 1.2); draw('ring', out(-1.2, 0, 0.06), { color: C, size: 4, secs: 0.5, flat: true }); draw('burst', out(-1.2, 0, 0.05), { color: H, size: 2.2, secs: 0.6 }); draw('petals', out(-0.6, 0, 0.05), { n: 18, r: 1.8, secs: 1, color: SNOW }); });
    }
  });
}

// ───────── 전직 연출: 3차부터 주인공 둘레에 나오는 것. 3차는 눈꽃 위에 결정이 빙 둘러 솟고, 4차는 얼음 검이 둘러서고, 5차는 등 뒤에 거대한 쌍검이 엇갈려 떨어져요 ─────────
function omen(kit) {
  if (!kit || !kit.can || !kit.foot) return; const { can, snd = () => {}, after = (ms, fn) => setTimeout(fn, ms), shake = () => {}, foot, root, ring } = kit, j = clamp(Math.floor(kit.job || 0), 0, 5), C = kit.color || TINT[j], H = PALE[j], N = few(4 + j); if (j < 3) return;
  const round = ring || ((i, M, d, h) => { const a = (i * TAU) / M; return at(foot.x + Math.sin(a) * d, foot.y + h, foot.z + Math.cos(a) * d); });
  can('seal', foot, { kind: 'frost', r: 1.5 + j * 0.25, secs: 2, color: C, spin: 0.6 }); can('petals', foot, { n: 14 + j * 2, r: 1.6 + j * 0.2, secs: 1.5, color: SNOW }); can('vortex', foot, { r: 1.3 + j * 0.2, secs: 0.9, color: C, turns: 2 }); snd('whirl', 0.6, 1.2);
  for (let i = 0; i < N; i++) after(120 + i * 55, () => { can('crystal', round(i, N, 1.3 + j * 0.14, 0), { r: 0.32 + j * 0.04, h: 0.7 + j * 0.16, n: 4, secs: 1.5 - i * 0.04, color: i % 2 ? H : C }); if (i % 2 === 0) snd('crack', 0.35, 1.5 - i * 0.05); });
  if (root) can('orbit', root, { kind: 'sword', n: j > 3 ? 8 : 5, r: 1.1 + j * 0.12, y: 0.95, secs: 1.4, color: H, size: 0.6 + (j - 3) * 0.1, spin: 5 });
  if (j > 3) { // 얼음 검이 하늘에서 내려와 둘러 꽂히고, 바깥으로 초승달이 퍼져요
    const M = view.low ? 4 : 6; for (let i = 0; i < M; i++) after(380 + i * 70, () => { const b = round(i, M, 2.1, 0.25); can('sword', at(b.x + (i % 2 ? 1.4 : -1.4), b.y + 5, b.z - 0.6), b, { secs: 0.2, color: i % 2 ? C : H, size: 1.3 }); if (i % 2 === 0) snd('throw', 0.4, 1.2); });
    after(860, () => { const Q = few(8); for (let i = 0; i < Q; i++) can('crescent', at(foot.x, foot.y + 0.9, foot.z), (i * TAU) / Q, { long: 2.8, secs: 0.4, color: i % 2 ? H : C, size: 1.6 }); can('ring', foot, { color: H, size: 5.4, secs: 0.5, flat: true }); snd('crack', 0.7, 0.95); shake(0.03); });
  }
  if (j > 4) { // 등 뒤로 떨어지는 거대한 쌍검과 얼음 산
    const sky = kit.sky || at(foot.x - 0.3, foot.y, foot.z - 2.1); snd('gong', 0.5, 0.75);
    [-1, 1].forEach((s, i) => after(300 + i * 170, () => { const c = s > 0 ? H : C; can('giant', at(sky.x + s * 0.95, sky.y, sky.z + s * 0.2), { kind: 'sword', size: 7.4, secs: 0.42, stay: 1.3 - i * 0.17, color: c }); can('sword', at(sky.x + s * 5.5, sky.y + 9, sky.z), at(sky.x - s * 0.6, sky.y + 0.6, sky.z), { secs: 0.42, color: c, size: 3 }); after(420, () => { can('ring', sky, { color: c, size: 5.6, secs: 0.45, flat: true }); can('impact', at(sky.x, sky.y + 1, sky.z), { color: c, size: 3.4 }); snd('boom', 0.75, 1.1 - i * 0.12); shake(0.05); }); }));
    after(1000, () => { can('crystal', sky, { r: 1.9, h: 3.6, n: 10, secs: 1.1, color: C }); for (const [a, c] of [[0.74, C], [2.4, H]]) can('slash', at(sky.x, sky.y + 2.4, sky.z), { angle: a, size: 6.4, color: c, secs: 0.5, width: 2.2 }); can('burst', sky, { color: H, size: 4.4, secs: 0.8 }); can('petals', sky, { n: 24, r: 3.2, secs: 1.5, color: SNOW }); snd('quake', 0.6, 1); snd('crack', 0.8, 0.8); shake(0.065); });
  }
}

export const twin = {
  id: 'twin',
  line: {
    id: 'twin', name: '쌍검', color: '#8fe4ff', deep: '#1f4f8a',
    jobs: ['쌍검객', '쌍검호', '쌍검왕', '쌍검제', '쌍검존', '쌍검신'],
    say: ['두 자루 검으로 가장 빠르게 벤다', '얼음 칼날을 날려 적을 늦춘다', '서리밭을 깔고 눈보라처럼 달린다', '잔상과 함께 적진을 벤다', '온 주변을 얼렸다가 깨뜨린다', '하늘에서 한겨울을 불러내린다'],
    sk: SK,
  },
  tint: TINT, noun: '쌍검', tail: '쌍검', kind: 'pair',
  // 하늘빛과 흰색에서 시작해 남빛, 은빛을 지나, 마지막은 흰 옷에 얼음빛이에요
  coat: [
    { robe: '#8cc4e4', robe2: '#f2f8fb', sash: '#3f7fb4' },
    { robe: '#eef6fb', robe2: '#5aa6d8', sash: '#2f5f9a', cloak: '#7fc0e6' },
    { robe: '#1f3563', robe2: '#a9dcf5', sash: '#e8f6ff', cloak: '#2a4a8a', trim: '#8fe4ff', pads: '#4a7ab8' },
    { robe: '#c4d0de', robe2: '#24407a', sash: '#8fe4ff', cloak: '#36589a', trim: '#f4fbff', pads: '#9fb4cc', wide: true },
    { robe: '#101c40', robe2: '#c2d4e6', sash: '#7fd0ff', cloak: '#1c3c80', trim: '#e4f2ff', pads: '#8fa8c8', wide: true },
    { robe: '#fbfeff', robe2: '#8fe4ff', sash: '#c4dcff', cloak: '#d4f4ff', trim: '#ffffff', pads: '#a4ecff', wide: true },
  ],
  hat: 19, // 설산의 얼음빛 관이에요
  style: { from: 2.3, gap: 1.2, every: 0.36, dmg: 0.46 },
  basic, acts, grow, fin, show, omen,
  role: {
    twFlurry: '연타', twFan: '원거리', twGlide: '돌진', twCross: '직선', twPierce: '관통', twBlizzard: '연타', twSprout: '주변', twOrbit: '지속', twFrost: '장판', twMoons: '사방', twWaves: '주변', twPrison: '장판', twBlink: '연속 이동', twFreeze: '기절', twHaste: '강화', twMirror: '분신', twGather: '끌어모으기', twThread: '연속 이동',
    twDance: '연타', twMountain: '폭발', twRain: '낙하', twZero: '기절', twTwinFall: '낙하', twWinter: '사방', twBloom: '사방', twHalo: '주변', twVolley: '추적', twPeak: '폭발',
  },
  kin: { twSprout: 'nova', twOrbit: 'orbit', twFrost: 'ground', twMoons: 'nova', twWaves: 'nova', twPrison: 'nova', twFreeze: 'nova', twHaste: 'rage', twGather: 'pull', twThread: 'nova', twDance: 'nova', twMountain: 'giant', twRain: 'rain', twZero: 'nova', twTwinFall: 'giant', twWinter: 'giant' },
  look: {
    twFlurry: 'cuts', twFan: 'knives', twGlide: 'dash', twCross: 'wave', twPierce: 'lance', twBlizzard: 'cuts', twSprout: 'nova', twOrbit: 'orbit', twFrost: 'ground', twMoons: 'nova', twWaves: 'burst', twPrison: 'ground', twBlink: 'blink', twFreeze: 'burst', twHaste: 'rage', twMirror: 'dash', twGather: 'pull', twThread: 'blink',
    twDance: 'mind', twMountain: 'blast', twRain: 'rain', twZero: 'burst', twTwinFall: 'giant', twWinter: 'giant', twBloom: 'nova', twHalo: 'burst', twVolley: 'knives', twPeak: 'blast',
  },
};
