// 직업과 스킬. 캐릭터는 검, 독, 암기 셋에 내공 상점에서 여는 일곱(ways.js)까지 열이고 저마다 스킬이 딱 넷이에요: 빠르게 쓰는 것, 넓게 쓰는 것, 특별한 것(돌진, 끌기, 강화, 소환 같은 것), 필살기. 패시브는 없어요.
// 스킬은 레벨을 올려 받는 스킬 포인트로만 세져요. 은자로는 못 올리고, 은자를 내면 다시 찍을 수는 있어요.
// 레벨 30에서 전직하면 캐릭터를 다시 고르고 레벨 1부터 시작해요. 그때 새 스킬 넷이 더 생기고, 스킬 레벨과 포인트는 처음부터예요. 전직은 다섯 번이라 많게는 스물넷이에요.
// 배운 스킬 가운데 넷을 골라 칸에 끼워요. 그 묶음이 프리셋이고 셋까지 만들어 둬요. 쿨타임이 긴 것만 골라도 되고 갈래가 겹쳐도 돼요.
// 스킬의 번호(code)는 전직 단계 × 4 + 갈래. 갈래는 0 빠른 것, 1 넓은 것, 2 특별한 것, 3 필살기예요.
// 스킬 포인트는 셈해서 구해요: (레벨 - 1) + 이 직업에서 이긴 보스가 준 것(gift) - 여태 쓴 것. 한 번 올리는 데 늘 1이에요.
import { S, level, full, capped, stagePt, ALL, JOB_LV, JOB_MAX, SK_MAX, SK_TOP, FORCE, powAt, newDecks } from './core.js';
import { wayOpen, canReborn, turnOver, qiV } from './grow.js';
import { WAY_LIST, WAY_KIN, wayMap, wayMix } from './ways.js';

export const GREAT = [10, 20, 60]; // 이 레벨마다 스킬이 진화해요. 마지막 것은 마지막 직업만 닿아요
const RANK = ['', '진', '극', '신'];
// 스킬 창에 보이는 갈래
const ROLE = { cuts: '근접', bloom: '주변', nova: '사방', giant: '낙하', blink: '연속 이동', wave: '직선', fly: '추적', orbit: '지속', ground: '장판', needles: '원거리', palm: '근접', bounce: '연쇄', blast: '폭발', knives: '원거리', clone: '분신', lance: '관통', point: '기절', dragon: '관통', dash: '돌진', pull: '끌어모으기', rage: '강화', bomb: '폭탄', pet: '소환', drain: '회복', curse: '약화', mind: '일격', stab: '암살', storm: '회오리' };
Object.assign(ROLE, wayMix('role'));
export const roleOf = (code) => { const m = skillC(code); return code % 4 === 3 ? '필살기' : m.act === 'mist' ? (m.n.cut ? '약화' : '주변') : ROLE[m.act] || '공격'; };
const P = (v) => `${Math.round(v * 100)}%`;
const I = (d, w = 2.6) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const F = (d) => `<path d="${d}" fill="currentColor"/>`, O = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor"/>`;
// 그림은 모두 40 x 24 칸이에요
const cuts = (n) => Array.from({ length: n }, (_, i) => { const x = 20 + (i - (n - 1) / 2) * 9; return I(`M${x - 7} 21Q${x + 5} 17 ${x + 8} 3`); }).join('');
const flower = (n, r, c) => Array.from({ length: n }, (_, i) => O((20 + r * Math.sin((i * 6.2832) / n)).toFixed(1), (12 - r * Math.cos((i * 6.2832) / n)).toFixed(1), c)).join('') + '<circle cx="20" cy="12" r="2.300" fill="#241a12"/>';
const swords = (n) => Array.from({ length: n }, (_, i) => { const x = 20 + (i - (n - 1) / 2) * 8.5; return F(`M${x} 22L${x - 1.8} 17V6L${x} 2l1.800 4v11z`) + I(`M${x - 3.6} 7.500h7.200`, 1.8); }).join('');
const knives = (n) => Array.from({ length: n }, (_, i) => { const y = 12 + (i - (n - 1) / 2) * 6.6; return F(`M37 ${y}L20 ${y - 2.6}l-4 2.600 4 2.600z`) + I(`M16 ${y}H6`, 2.2); }).join('');
const needles = (n) => Array.from({ length: n }, (_, i) => { const y = 8 + i * (n > 2 ? 5.4 : 8); return I(`M4 ${y + 5}L29 ${y}`, 2) + F(`M28 ${y - 2.4}l8 .9-6.500 4z`); }).join('');
const rain = (n) => Array.from({ length: n }, (_, i) => { const x = 5 + (30 * i) / (n - 1), y = i % 2 ? 3 : 8; return I(`M${x + 2} ${y}L${x - 1} ${y + 9}`, 2.2) + O(x - 1.6, y + 11, 1.7); }).join('');
const drop = I('M20 2c6 7 9 10 9 14a9 7 0 0 1-18 0c0-4 3-7 9-14z'), cloud = I('M8 20q-5-1-4-5.500 1-4 5.500-3.500Q11 4 18 5q5 .5 6.500 5 6-1.500 7.500 3 1 5-4 7z', 2.4), palm = I('M13 22v-9M17 22V5M21 22V3M25 22V6M29 22V12M13 22h16', 2.8), eye = I('M4 12q16-15 32 0-16 15-32 0z') + O(20, 12, 3.6);

// 3차 전직부터의 그림. 스킬마다 하나씩 따로 그려요. K는 바탕색으로 파낸 자리, turn은 가운데를 돌려 n번, put은 옮기고 돌리고 줄여서 놓기
const K = (d) => `<path d="${d}" fill="#17110c"/>`, E = (rx, ry, w = 2.2, y = 12) => `<ellipse cx="20" cy="${y}" rx="${rx}" ry="${ry}" fill="none" stroke="currentColor" stroke-width="${w}"/>`;
const turn = (n, g, a0 = 0) => Array.from({ length: n }, (_, i) => `<g transform="rotate(${Math.round(a0 + (i * 360) / n)} 20 12)">${g}</g>`).join('');
const put = (g, x, y, a = 0, k = 1) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${k})">${g}</g>`;
const falling = F('M-2-5h4v9L0 9l-2-5z') + I('M-4.500-5h9M0-5v-4', 2), dagger = F('M9 0L0-3l-4 3 4 3z') + I('M-4 0h-6', 2.4), bug = O(0, 0, 2.6) + O(3.6, 0, 1.7) + I('M-1-2l-4-4M1-2l0-5M-1 2l-4 4M1 2l0 5M5-1l3-2M5 1l3 2', 1.5);
const person = (x) => O(x, 5, 3.4) + F(`M${x - 7} 23q0-13 7-13t7 13z`), shadow = (x) => I(`M${x - 5} 22q0-10 5-10t5 10M${x - 2.5} 6a2.500 2.500 0 1 0 5 0 2.500 2.500 0 1 0-5 0`, 1.7);
const ART = {
  월영참: F('M21 1A11 11 0 1 0 21 23A8 11 0 0 1 21 1z') + I('M24 5q6 7 0 14', 2.8) + I('M31 2q8 10 0 20', 2.4),
  파천검: I('M20 0v3M11 4.500h18', 3) + F('M14.500 6.500h11V16L20 24l-5.500-8z') + K('M19.200 8h1.600v10h-1.600z') + I('M1 17l7 1.500 3 4.500M39 17l-7 1.500-3 4.500', 2.4),
  섬전검: F('M26 0L11 13h7.500L14 24 31 9h-8z') + I('M2 6h9M1 12h6M3 18h8', 2.2),
  검륜: turn(4, F('M20 8.500L17.800 5 20-.5 22.200 5z'), 45) + O(20, 12, 2.4) + I('M8 7Q4 12 8 17M32 7q4 5 0 10', 2.2),
  칠성검진: I('M4 5l8-1 6 5 7 2 1 9 10 1 1-9-12-1', 1.6) + O(4, 5, 2.4) + O(12, 4, 2.4) + O(18, 9, 2.4) + O(25, 11, 2.8) + O(26, 20, 2.4) + O(36, 21, 2.4) + O(37, 12, 2.4),
  천지검륜: turn(8, F('M20 7L18.600 4 20 0l1.400 4z')) + E(4, 4, 2.2) + O(20, 12, 1.6) + I('M7 3Q0 12 7 21M33 3q7 9 0 18', 2.4),
  검기충천: F('M20 0l2.600 5v12h-5.200V5z') + I('M14 18h12M20 18v5', 2.6) + I('M4 14l4-5 4 5M28 14l4-5 4 5M4 21l4-5 4 5M28 21l4-5 4 5', 2.4),
  무아지경: O(20, 7.6, 3.4) + F('M20 12q5 0 6 4l7 3q1 4-4 4H11q-5 0-4-4l7-3q1-4 6-4z') + I('M7 12A13 11 0 0 1 33 12', 2) + I('M3 6l3 2M37 6l-3 2', 2),
  심검: I('M20 22.500C5 14 6 2 13.500 2 18 2 20 6 20 6s2-4 6.500-4C34 2 35 14 20 22.500z', 2.6) + F('M20 19l-2-3.500V8h4v7.500z') + I('M16 8h8', 1.8),
  만검난무: put(falling, 6, 8, 14, 0.75) + put(falling, 13, 15, 14, 0.75) + put(falling, 18, 6, 14, 0.75) + put(falling, 25, 15, 14, 0.75) + put(falling, 30, 6, 14, 0.75) + put(falling, 36, 14, 14, 0.75),
  검룡승천: I('M3 21q9 3 10-4t8-6 5-4', 4) + F('M22 8l1-6 4 2 3-4 1 4 8 5-3 3-6-1-4 3z') + K('M29.500 5.500h2.600v1.600h-2.600z') + I('M9 13l-3-3M16 9l-3-4M20 16l4 3', 2),
  천지개벽: put(falling, 8, 9, 0, 0.9) + put(falling, 20, 9, 0, 1.15) + put(falling, 32, 9, 0, 0.9) + I('M1 21h9l4-2 4 4 4-4 4 3 4-1h9', 2.2),
  비천독사: I('M29 6q-8-6-14-1t4 7 5 8-19 1', 3.8) + F('M27 3q7-2 9 3 0 4-5 4-4 0-4-3z') + K('M30.500 5h2v1.600h-2z') + I('M35 8l4 1.500M37 8.600l2-1', 1.4),
  폭독장: put(palm, 7, 5, 0, 0.62) + I('M20 0v2M5 3l5 3M35 3l-5 3M2 13h6M38 13h-6M5 22l5-3M35 22l-5-3', 2.6),
  천독파: E(10, 5.6, 2.6) + E(18, 10.4, 2.4) + F('M20 6q4 5 4 7.500a4 3 0 0 1-8 0Q16 11 20 6z'),
  부골독: F('M20 0c7 0 10 4 10 8 0 3-1 4.500-3 5.500V17H13v-3.500c-2-1-3-2.500-3-5.500 0-4 3-8 10-8z') + K('M13.500 7h4.500v4h-4.500zM22 7h4.500v4H22zM19 12h2v2.500h-2z') + I('M3 19q17 6 34 0', 2.8),
  멸절독무: I('M3 20q16 5 28-1 7-5 2-11-5-5-12-3-7 3-5 7 3 4 8 2 3-2 1-4', 3) + I('M2 13h8M5 7h7', 2.4),
  독지옥: I('M2 15q4.500-4 9 0t9 0 9 0 9 0M2 21.500q4.500-4 9 0t9 0 9 0 9 0', 2.6) + F('M20 0q5 5 3 9-3 3-6 0-2-4 3-9z') + O(8, 7, 2.4) + O(32, 6, 2.8) + O(27, 2, 1.4),
  오독신공: F('M20 3q6 7 6 11a6 5.500 0 0 1-12 0q0-4 6-11z') + put(bug, 6, 6, 35, 0.8) + put(bug, 34, 6, 145, 0.8) + put(bug, 6, 19, -35, 0.8) + put(bug, 34, 19, -145, 0.8),
  만독귀원: turn(4, I('M20 0q8 1 6 8', 2.6)) + F('M20 6.500q4 4.500 4 7a4 3.500 0 0 1-8 0q0-2.500 4-7z'),
  무형지독: '<path d="M20 2c6 7 9 10 9 14a9 7 0 0 1-18 0c0-4 3-7 9-14z" fill="none" stroke="currentColor" stroke-width="2.600" stroke-dasharray="4 3.600"/>' + O(5, 7, 1.8) + O(35, 7, 1.8) + O(4, 17, 2.4) + O(36, 17, 2.4) + O(20, 15, 2),
  독충난무: put(bug, 8, 7, -20) + put(bug, 20, 16, 10) + put(bug, 32, 7, -35),
  독룡강림: F('M20 5l4 1 8-6-2 8 5 4-8 3-3 8h-8l-3-8-8-3 5-4-2-8 8 6z') + K('M13.500 9.500l5 2-1 1.800-4-1zM26.500 9.500l-5 2 1 1.800 4-1zM17.500 18h1.600v3h-1.600zM21 18h1.600v3H21z') + O(5, 19, 2) + O(35, 19, 2),
  만독천하: O(20, 9.5, 9.5) + '<path d="M13 8q3-5 8-4M26 11q0 5-6 5.500-4 0-4-3 1-3 4-2" fill="none" stroke="#17110c" stroke-width="1.900" stroke-linecap="round"/>' + I('M1 22l7-1 3 2h18l3-2 7 1M4 14l3 2M36 14l-3 2M4 5l4 1M36 5l-4 1', 2.4),
  회선비도: I('M5 20Q3 3 20 3q13 0 14 9', 2.8) + F('M28.500 10.500h11L34 18z') + put(dagger, 18, 14, -25, 0.95),
  환영비도: person(20) + shadow(7) + shadow(33),
  파공비도: F('M40 12L25 6l-5 6 5 6z') + I('M20 12H2', 3.2) + I('M14 2q6 10 0 20M7 4q5 8 0 16', 2.2),
  철질려: F('M13 0l2.600 12.500L25 21l-12-3.500L1 21l9.400-8.500z') + F('M32 7l1.700 7.600L40 20l-8-2.400-8 2.400 6.300-5.400z') + K('M12 12.500h2v2h-2z') + I('M28 3l2 1.500M37 3l-2 1.500', 1.8),
  쇄혼침: Array.from({ length: 7 }, (_, i) => `<g transform="rotate(${(i - 3) * 25} 20 23)">${I('M20 17V5', 2)}${O(20, 3.5, 1.9)}</g>`).join('') + O(20, 22, 2.6),
  혈륜: turn(6, F('M18 8Q15 2 23-1q-2 5 1 9z')) + E(5.4, 5.4, 3) + O(20, 12, 1.6),
  백발백중: E(10.5, 10.5, 2.4) + E(5.4, 5.4, 2.2) + F('M20 12l7-4.500 3 1.500-1 3z') + I('M28 9l10-6', 2.6),
  무영수: put(dagger, 26, 7, -18, 1.15) + put(dagger, 26, 18, -18, 1.15) + I('M3 9l8-2.500M1 14l7-2M5 20l8-2.500', 2),
  천변만화: put(dagger, 22, 4, -26, 1.1) + put(dagger, 26, 12, 0, 1.1) + put(dagger, 22, 20, 26, 1.1) + O(6, 12, 3.4),
  폭우비침: turn(12, I('M20 6V.8', 2)) + turn(6, F('M20 9.500l-1.500-3h3z')) + O(20, 12, 2.4) + I('M2 8l4 1.500M2 16l4-1.500M38 8l-4 1.500M38 16l-4-1.500', 2),
  혈선풍: I('M5 3.500q15 6 30 0M9 9q11 5 22 0M13 14.500q7 4 14 0M17 20q3 2.500 6 0', 3) + put(dagger, 6, 17, -60, 0.65) + put(dagger, 34, 17, -120, 0.65),
  멸천우: [[6, 5], [15, 11], [23, 4], [31, 11], [38, 4]].map(([x, y]) => put(dagger, x, y, 112, 0.72)).join('') + I('M2 22l6-3 5 3 7-4 7 4 5-3 6 3', 2.2),
};

// act: field.js가 하는 일의 이름, cool: 재사용 대기 시간(초), say: 무엇을 하는지 한 줄, val: 세기가 p일 때의 숫자
// n 안에서 k: 공격력에 곱하는 값, hits: 때리는 수, wide: 둘레로 닿는 거리(m), r: 써도 되는 거리(m), tox: 중독, secs: 이어지는 시간(초), long: 뻗는 거리(m), count: 그림에 보이는 개수, skin: 그림의 종류, c: 빛깔
const hit = (p, n) => `피해 ${P(n.k * (n.hits || 1) * p)}`;
const hitTox = (p, n) => `${hit(p, n)}, 중독 ${n.tox}`;
const boost = (p, n) => `공격력 +${P(n.atk * p)}, 공격 속도 +${P(n.haste)}`, volley = (p, n) => `단검 +${n.darts}개, 공격 속도 +${P(n.haste)}${n.atk ? `, 공격력 +${P(n.atk * p)}` : ''}`;
export const LINES = {
  sword: {
    id: 'sword', name: '검', color: '#bfe4ff', deep: '#2f62a8', jobs: ['검객', '검호', '검왕', '검제', '검존', '검신'],
    say: ['가까이 붙어 빠르게 벤다', '주변의 적을 한꺼번에 벤다', '넓은 범위를 검으로 휩쓴다', '떠다니는 검이 함께 싸운다', '검룡을 불러 적을 휩쓴다', '하늘에서 거대한 검을 내리꽂는다'],
    sk: [
      [{ name: '쾌검', act: 'cuts', cool: 5, n: { k: 0.9, hits: 3, r: 2.4 }, say: '앞의 적들을 3번 베기', val: hit, icon: cuts(3) },
        { name: '매화검', act: 'bloom', cool: 6, n: { k: 0.9, hits: 5, r: 2.2, wide: 2.8 }, say: '주변의 적을 5번 베기', val: hit, icon: flower(5, 6.2, 4.3) },
        { name: '매화만개', act: 'bloom', cool: 6, n: { k: 1.1, hits: 8, r: 2.8, wide: 3.8 }, say: '넓은 범위를 8번 베기', val: hit, icon: flower(8, 8.2, 3.2) + flower(5, 4, 1.8) },
        { name: '월영참', act: 'nova', cool: 6, n: { k: 4.8, hits: 3, count: 8, r: 4.6, wide: 5.4, skin: 'moon', c: '#cfdcff' }, say: '사방으로 검기 3번 날리기', val: hit, icon: ART.월영참 },
        { name: '파천검', act: 'giant', cool: 7, n: { k: 11, hits: 2, r: 5.6, wide: 3.6, tall: 5.5, skin: 'sword', c: '#7fbcff' }, say: '거대한 검 내리꽂기', val: hit, icon: ART.파천검 },
        { name: '섬전검', act: 'blink', cool: 7, n: { k: 2.8, hits: 12, r: 7, c: '#fff0b0' }, say: '번개처럼 옮겨 다니며 12번 베기', val: hit, icon: ART.섬전검 }],
      [{ name: '검기', act: 'wave', cool: 7, n: { k: 2.2, r: 4.6, long: 6, wide: 1.1 }, say: '앞으로 검기 날리기', val: hit, icon: I('M12 3q13 9 0 18M21 2q15 10 0 20', 2.8) },
        { name: '이기어검', act: 'fly', cool: 8, n: { k: 1.3, hits: 4, r: 6.5 }, say: '검 4자루를 날리기', val: hit, icon: swords(3) },
        { name: '천검', act: 'fly', cool: 8, n: { k: 1.5, hits: 8, r: 7 }, say: '검 8자루를 날리기', val: hit, icon: swords(4) + I('M3 12h2M35 12h2', 2) },
        { name: '검륜', act: 'orbit', cool: 9, n: { k: 1.2, hits: 16, count: 4, secs: 6, r: 3.4, wide: 2.7, skin: 'sword', c: '#cfdcff' }, say: '검 4자루가 주변을 돌며 베기', val: hit, icon: ART.검륜 },
        { name: '칠성검진', act: 'ground', cool: 10, n: { k: 1.9, hits: 16, count: 7, secs: 6, r: 3.6, wide: 3.8, skin: 'swords', c: '#7fbcff' }, say: '땅에 꽂은 검 7자루로 주변을 베기', val: hit, icon: ART.칠성검진 },
        { name: '천지검륜', act: 'orbit', cool: 10, n: { k: 1.9, hits: 24, count: 8, secs: 8, r: 4.2, wide: 3.8, skin: 'sword', c: '#fff0b0' }, say: '검 8자루가 넓게 돌며 베기', val: hit, icon: ART.천지검륜 }],
      [{ name: '질풍참', act: 'dash', cool: 9, n: { k: 3, r: 5.5, long: 5.5, wide: 1.2 }, say: '앞으로 돌진하며 지나간 적 모두 베기', val: hit, icon: I('M2 6h13M1 12h9M4 18h11', 2.6) + F('M39 12L20 3l5 9-5 9z') },
        { name: '선풍검', act: 'pull', cool: 11, n: { k: 0.9, hits: 4, r: 4.4, wide: 5, stun: 1 }, say: '주변의 적을 끌어모아 4번 베기, 기절 1초', val: hit, icon: I('M4 4q16 7 32 0M9 10.500q11 5 22 0M14 16.500q6 3.500 12 0', 3) + O(20, 21.5, 2) },
        { name: '검기충천', act: 'rage', cool: 16, n: { secs: 7, atk: 0.35, haste: 0.3, r: 5 }, say: '7초 동안 공격력과 공격 속도 증가', val: boost, icon: ART.검기충천 },
        { name: '섬광참', act: 'dash', cool: 10, n: { k: 3.4, hits: 3, r: 6, long: 5.5, wide: 1.4, c: '#cfdcff' }, say: '3번 연달아 돌진하며 베기', val: hit, icon: I('M3 20L19 4M12 21L28 5M21 22L37 6', 3) + F('M40 2l-8 2 5 5z') },
        { name: '무아지경', act: 'rage', cool: 17, n: { secs: 9, atk: 0.5, haste: 0.4, r: 5, c: '#7fbcff' }, say: '9초 동안 공격력과 공격 속도 크게 증가', val: boost, icon: ART.무아지경 },
        { name: '심검', act: 'mind', cool: 12, n: { k: 26, hits: 1, r: 7, more: 0.35, c: '#fff0b0' }, say: '가장 강한 적 하나를 보이지 않는 검으로 베기', val: hit, icon: ART.심검 }],
      [{ name: '연환검', act: 'blink', cool: 18, n: { k: 1.15, hits: 10, r: 5, c: '#bfe4ff' }, say: '적 사이를 옮겨 다니며 10번 베기', val: hit, icon: cuts(4) },
        { name: '회풍검', act: 'storm', cool: 18, n: { k: 1.35, hits: 10, secs: 3.5, r: 5, wide: 2.8, c: '#bfe4ff' }, say: '적을 따라다니는 회오리로 10번 베기', val: hit, icon: I('M3 19Q22 16 37 3M3 12h9M28 12h9', 3) },
        { name: '무쌍검', act: 'burst', cool: 20, n: { k: 2, hits: 12, r: 3.4, wide: 4.4 }, say: '넓은 범위를 12번 베기', val: hit, icon: I('M3 20Q22 17 37 3M37 20Q18 17 3 3', 3) + O(20, 13, 2.6) },
        { name: '만검난무', act: 'rain', cool: 20, n: { k: 1.3, hits: 30, r: 5.6, wide: 7, skin: 'sword', c: '#cfdcff' }, say: '하늘에서 검 30자루 쏟기', val: hit, icon: ART.만검난무 },
        { name: '검룡승천', act: 'dragon', cool: 20, n: { k: 6, hits: 10, r: 6, long: 11, wide: 2.8, skin: 'dragon', c: '#7fbcff' }, say: '검룡을 불러 적을 휩쓸기', val: hit, icon: ART.검룡승천 },
        { name: '천지개벽', act: 'giant', cool: 21, n: { k: 22.5, hits: 4, count: 5, r: 7, wide: 8, tall: 11, skin: 'sword', c: '#fff0b0' }, say: '하늘에서 거대한 검 5자루 떨어뜨리기', val: hit, icon: ART.천지개벽 }],
    ],
  },
  poison: {
    id: 'poison', name: '독', color: '#a6d977', deep: '#3f7a35', jobs: ['독객', '독귀', '독왕', '독제', '독존', '만독신'],
    say: ['중독시켜 천천히 쓰러뜨린다', '독으로 적을 약하게 만든다', '온 사방을 독으로 뒤덮는다', '독사와 독충을 부린다', '쌓인 독을 한꺼번에 터뜨린다', '땅과 하늘을 독으로 물들인다'],
    sk: [
      [{ name: '독침', act: 'needles', cool: 5, n: { k: 0.8, hits: 3, tox: 3, r: 6 }, say: '독 바른 침 3개 던지기', val: hitTox, icon: needles(2) },
        { name: '독장', act: 'palm', cool: 6, n: { k: 3.6, tox: 6, r: 2.4, wide: 2 }, say: '독이 실린 손바닥 치기', val: hitTox, icon: palm },
        { name: '만독장', act: 'palm', cool: 6, n: { k: 7, tox: 10, r: 2.6, wide: 3 }, say: '독이 넓게 퍼지는 손바닥 치기', val: hitTox, icon: palm + I('M5 8q3-3 0-6M35 8q-3-3 0-6', 2) },
        { name: '비천독사', act: 'bounce', cool: 6, n: { k: 2.4, hits: 6, tox: 10, r: 6.4, skin: 'snake', c: '#c79bf0' }, say: '독사가 적 사이를 옮겨 다니며 6번 물기', val: hitTox, icon: ART.비천독사 },
        { name: '폭독장', act: 'blast', cool: 6, n: { k: 11, more: 0.5, tox: 8, r: 3, wide: 4.4, c: '#4fe0a0' }, say: '쌓인 중독을 한꺼번에 터뜨리기', val: (p, n) => `피해 ${P(n.k * p)}, 중독 하나마다 +${P(n.more * p)}`, icon: ART.폭독장 },
        { name: '천독파', act: 'nova', cool: 6, n: { k: 9, hits: 3, count: 12, tox: 16, r: 5, wide: 6, skin: 'venom', c: '#c4ff6a' }, say: '사방으로 독 물결 3번 퍼뜨리기', val: hitTox, icon: ART.천독파 }],
      [{ name: '독무', act: 'mist', cool: 8, n: { k: 1.4, tox: 4, r: 2.4, wide: 3 }, say: '주변에 독 안개 뿌리기', val: hitTox, icon: cloud },
        { name: '산공독', act: 'mist', cool: 9, n: { k: 2.2, tox: 6, r: 2.8, wide: 3.6, cut: 0.4, secs: 5 }, say: '독 안개로 적 공격력 40% 감소', val: hitTox, icon: cloud + O(14, 14, 1.7) + O(21, 15.5, 1.7) },
        { name: '절명독', act: 'mist', cool: 9, n: { k: 4.5, tox: 9, r: 3.4, wide: 4.4, cut: 0.5, secs: 6 }, say: '독 안개로 적 공격력 50% 감소', val: hitTox, icon: cloud + I('M13 12l5 5M18 12l-5 5M23 12l4 4M27 12l-4 4', 1.8) },
        { name: '부골독', act: 'ground', cool: 9, n: { k: 0.75, hits: 12, tox: 12, secs: 6, r: 3.6, wide: 3.8, skin: 'venom', c: '#c79bf0' }, say: '독 웅덩이를 만들어 계속 중독시키기', val: hitTox, icon: ART.부골독 },
        { name: '멸절독무', act: 'mist', cool: 9, n: { k: 15, tox: 16, r: 4, wide: 5.4, cut: 0.6, secs: 7, c: '#4fe0a0' }, say: '독 안개로 적 공격력 60% 감소', val: hitTox, icon: ART.멸절독무 },
        { name: '독지옥', act: 'ground', cool: 10, n: { k: 1.7, hits: 16, tox: 24, secs: 8, r: 4.6, wide: 5.6, cut: 0.6, skin: 'venom', c: '#c4ff6a' }, say: '넓은 땅을 독으로 뒤덮기', val: hitTox, icon: ART.독지옥 }],
      [{ name: '사행보', act: 'dash', cool: 9, n: { k: 2, tox: 4, r: 5, long: 5, wide: 1.2 }, say: '독을 흘리며 적 사이로 돌진하기', val: hitTox, icon: I('M2 19q6-9 11-4t10-4 8-6', 3.6) + F('M28 2l11 2.500-7 6.500z') + O(9, 6, 2) + O(18, 5, 1.5) },
        { name: '독사 소환', act: 'pet', cool: 14, n: { k: 0.9, hits: 10, tox: 2, secs: 8, r: 5.5 }, say: '8초 동안 독사가 함께 싸우기', val: hitTox, icon: I('M9 22q-7-2-3-7t13-3 7-7', 3.8) + F('M24 1q9-1 11 4-2 4.500-8 3.500-5-2-3-7.500z') + K('M30 3.500h2.200v1.700h-2.200z') + I('M35 6l4 1.500', 1.6) },
        { name: '만독지체', act: 'rage', cool: 16, n: { secs: 8, atk: 0.25, cut: 0.3, tox: 2, r: 4 }, say: '8초 동안 받는 피해 30% 감소, 가까운 적 중독', val: (p, n) => `공격력 +${P(n.atk * p)}, 받는 피해 -${P(n.cut)}`, icon: drop + I('M15 15l4 4M19 15l-4 4M22 12l3 3M25 12l-3 3', 1.8) },
        { name: '흡기공', act: 'drain', cool: 12, n: { k: 5, hits: 1, heal: 0.25, r: 4, wide: 4.6, c: '#c79bf0' }, say: '적의 기운을 빨아들여 체력 25% 회복', val: hit, icon: O(20, 12, 4.4) + I('M3 3q8 1 11 6M37 3q-8 1-11 6M3 21q8-1 11-6M37 21q-8-1-11-6', 2.6) },
        { name: '만독귀원', act: 'pull', cool: 11, n: { k: 3.2, hits: 4, tox: 6, r: 4.8, wide: 6.4, stun: 1.2, c: '#4fe0a0' }, say: '넓은 범위의 적을 독 소용돌이로 끌어모으기', val: hitTox, icon: ART.만독귀원 },
        { name: '무형지독', act: 'curse', cool: 13, n: { k: 9, hits: 1, tox: 24, more: 0.4, secs: 7, r: 6, wide: 8.5, c: '#c4ff6a' }, say: '7초 동안 적이 받는 피해 40% 증가', val: hitTox, icon: ART.무형지독 }],
      [{ name: '독우', act: 'rain', cool: 18, n: { k: 0.7, hits: 14, tox: 6, r: 5, wide: 5.2 }, say: '하늘에서 독 비 내리기', val: hitTox, icon: rain(4) },
        { name: '만독우', act: 'rain', cool: 19, n: { k: 0.9, hits: 18, tox: 9, r: 5, wide: 5.8 }, say: '더 넓게 독 비 내리기', val: hitTox, icon: rain(5) },
        { name: '만천독우', act: 'rain', cool: 20, n: { k: 1.5, hits: 24, tox: 12, r: 5.4, wide: 6.6 }, say: '온 사방에 독 비 퍼붓기', val: hitTox, icon: rain(7) },
        { name: '독충난무', act: 'orbit', cool: 20, n: { k: 2.1, hits: 22, count: 16, tox: 16, secs: 7, r: 4.6, wide: 4.4, skin: 'bug', c: '#c79bf0' }, say: '독충 떼를 풀어 주변의 적을 물기', val: hitTox, icon: ART.독충난무 },
        { name: '독룡강림', act: 'dragon', cool: 20, n: { k: 5.6, hits: 10, tox: 20, r: 6, long: 11, wide: 3, skin: 'dragon', c: '#4fe0a0' }, say: '독룡을 불러 적을 휩쓸기', val: hitTox, icon: ART.독룡강림 },
        { name: '만독천하', act: 'giant', cool: 21, n: { k: 29, hits: 3, count: 1, tox: 40, r: 7, wide: 8, tall: 6.5, skin: 'orb', c: '#c4ff6a' }, say: '하늘에서 거대한 독 구슬 떨어뜨리기', val: hitTox, icon: ART.만독천하 }],
    ],
  },
  dart: {
    id: 'dart', name: '암기', color: '#ffcf6b', deep: '#8c2f26', jobs: ['자객', '살수', '암왕', '암제', '암존', '암신'],
    say: ['멀리서 단검을 던진다', '여러 적에게 단검을 던진다', '쏟아지는 암기로 휩쓴다', '던진 단검이 적 사이를 튕긴다', '분신과 함께 단검을 던진다', '거대한 암기로 모두 꿰뚫는다'],
    sk: [
      [{ name: '비도', act: 'knives', cool: 5, n: { k: 0.8, hits: 3, r: 6.5 }, say: '단검 3개 던지기', val: hit, icon: knives(1) },
        { name: '연환비도', act: 'knives', cool: 6, n: { k: 0.95, hits: 5, r: 6.8 }, say: '단검 5개 던지기', val: hit, icon: knives(2) },
        { name: '추혼비도', act: 'knives', cool: 6, n: { k: 1.2, hits: 8, r: 7 }, say: '단검 8개 던지기', val: hit, icon: knives(3) },
        { name: '회선비도', act: 'bounce', cool: 6, n: { k: 1.85, hits: 8, r: 7, skin: 'knife', c: '#ff8a5a' }, say: '단검이 적 사이를 튕기며 8번 맞히기', val: hit, icon: ART.회선비도 },
        { name: '환영비도', act: 'clone', cool: 7, n: { k: 1.25, hits: 18, count: 2, r: 7, c: '#b89cff' }, say: '분신 둘과 함께 단검 18개 던지기', val: hit, icon: ART.환영비도 },
        { name: '파공비도', act: 'lance', cool: 7, n: { k: 8.4, hits: 4, r: 8, long: 11, wide: 1.5, c: '#ffd35a' }, say: '모두 꿰뚫는 비도 4개 던지기', val: hit, icon: ART.파공비도 }],
      [{ name: '점혈침', act: 'point', cool: 8, n: { k: 1.4, hits: 1, stun: 1.5, more: 0.3, secs: 5, r: 6 }, say: '적 하나를 기절시키는 침', val: (p, n) => `피해 ${P(n.k * p)}, 기절 ${n.stun}초`, icon: I('M4 19l15-7M19 12l4-1.6') + O(30, 8, 2.6) + I('M30 1.6v1.200M36 8h1.400', 2) },
        { name: '탈혼침', act: 'point', cool: 9, n: { k: 1.7, hits: 3, stun: 2, more: 0.4, secs: 5, r: 6.4 }, say: '적 셋을 기절시키는 침', val: (p, n) => `피해 ${P(n.k * p)}, 기절 ${n.stun}초`, icon: needles(2) + O(35, 4, 1.8) },
        { name: '단혼침', act: 'point', cool: 9, n: { k: 2.4, hits: 5, stun: 2.5, more: 0.5, secs: 5, r: 6.8 }, say: '적 다섯을 기절시키는 침', val: (p, n) => `피해 ${P(n.k * p)}, 기절 ${n.stun}초`, icon: needles(3) },
        { name: '철질려', act: 'ground', cool: 9, n: { k: 1.5, hits: 12, count: 18, secs: 6, r: 4.4, wide: 3.8, skin: 'spikes', c: '#ff8a5a' }, say: '바닥에 쇠 가시를 뿌려 계속 찌르기', val: hit, icon: ART.철질려 },
        { name: '쇄혼침', act: 'point', cool: 9, n: { k: 4.2, hits: 7, stun: 3, more: 0.6, secs: 6, r: 7, c: '#b89cff' }, say: '적 일곱을 기절시키는 침', val: (p, n) => `피해 ${P(n.k * p)}, 기절 ${n.stun}초`, icon: ART.쇄혼침 },
        { name: '혈륜', act: 'dragon', cool: 10, n: { k: 5.6, hits: 8, r: 7, long: 11, wide: 2.4, skin: 'wheel', c: '#ffd35a' }, say: '거대한 표창으로 적을 휩쓸기', val: hit, icon: ART.혈륜 }],
      [{ name: '벽력탄', act: 'bomb', cool: 9, n: { k: 3.4, hits: 1, r: 6.5, wide: 2.8 }, say: '던진 자리에서 터지는 폭탄', val: hit, icon: O(18, 14, 8.8) + I('M24 7l4-4q3-2 5 1', 2.6) + K('M12.500 11l4-3 1.500 1.800-3.500 3z') + I('M35 0v2.500M39 5.500h-2.500', 2) },
        { name: '연환쇄', act: 'pull', cool: 11, n: { k: 1.2, hits: 3, r: 6, wide: 6.4, stun: 1, rope: true }, say: '쇠사슬로 멀리 있는 적까지 끌어오기', val: hit, icon: I('M2 12a5 4 0 1 0 10 0 5 4 0 1 0-10 0M10 12a5 4 0 1 0 10 0 5 4 0 1 0-10 0M18 12a5 4 0 1 0 10 0 5 4 0 1 0-10 0', 2.4) + F('M27 12l12-6-3.500 6 3.500 6z') },
        { name: '천수', act: 'rage', cool: 15, n: { secs: 7, haste: 0.3, darts: 2, r: 6.5 }, say: '7초 동안 단검을 더 많이, 더 빨리 던지기', val: volley, icon: I('M20 12L6 3M20 12L34 3M20 12L4 14M20 12l16 2M20 12l-7 10M20 12l7 10', 2.2) },
        { name: '연환벽력탄', act: 'bomb', cool: 11, n: { k: 3.6, hits: 5, r: 7, wide: 2.8, c: '#ff8a5a' }, say: '폭탄 5개를 연달아 던지기', val: hit, icon: O(9, 16, 5.8) + O(20.5, 10, 5.8) + O(32, 16, 5.8) + I('M12 11l2.500-3.500M23.500 5l2.500-3.500M35 11l2.500-3.500', 2.4) },
        { name: '암영살', act: 'stab', cool: 10, n: { k: 16, hits: 1, more: 0.3, secs: 5, r: 7, c: '#b89cff' }, say: '가장 강한 적의 등 뒤로 돌아가 찌르기', val: hit, icon: shadow(8) + put(dagger, 27, 12, 0, 1.5) },
        { name: '천변만화', act: 'rage', cool: 17, n: { secs: 9, atk: 0.4, haste: 0.4, darts: 4, r: 6.5, c: '#ffd35a' }, say: '9초 동안 단검을 쏟아붓기', val: volley, icon: ART.천변만화 }],
      [{ name: '유성표', act: 'rain', cool: 18, n: { k: 0.7, hits: 12, r: 5, wide: 5.2 }, say: '하늘에서 표창 12개 쏟기', val: hit, icon: rain(4) },
        { name: '만천화우', act: 'rain', cool: 19, n: { k: 0.8, hits: 18, r: 5.4, wide: 6 }, say: '하늘에서 암기 18개 쏟기', val: hit, icon: rain(6) },
        { name: '천라지망', act: 'rain', cool: 20, n: { k: 1.1, hits: 24, r: 5.6, wide: 6.6 }, say: '하늘에서 암기 24개 쏟기', val: hit, icon: rain(8) },
        { name: '폭우비침', act: 'nova', cool: 20, n: { k: 7.8, hits: 5, count: 24, r: 5.6, wide: 7, skin: 'needle', c: '#ff8a5a' }, say: '사방으로 침을 5번 쏟기', val: hit, icon: ART.폭우비침 },
        { name: '혈선풍', act: 'orbit', cool: 20, n: { k: 2.7, hits: 22, count: 12, secs: 7, r: 5, wide: 4.8, skin: 'knife', c: '#b89cff' }, say: '단검 12개가 주변을 돌며 베기', val: hit, icon: ART.혈선풍 },
        { name: '멸천우', act: 'rain', cool: 21, n: { k: 2.4, hits: 40, r: 6, wide: 8, skin: 'knife', end: true, c: '#ffd35a' }, say: '하늘에서 암기 40개 쏟기', val: hit, icon: ART.멸천우 }],
    ],
  },
};
for (const W of WAY_LIST) LINES[W.id] = { ...W.line, grow: W.grow, fin: W.fin }; // 내공 상점에서 여는 일곱
export const LINE_IDS = Object.keys(LINES);
// 전직 단계마다 스킬의 배수에 곱하는 몫이에요. 위의 표는 스킬끼리의 비율이고, 화면에 보이는 숫자는 여기를 거친 거예요. 전체를 세게, 약하게 할 때는 여기만 고쳐요(data.js의 FORCE와 같이)
const TRIM = [0.74, 0.62, 0.44, 0.375, 0.34, 0.31], by5 = (v) => Math.max(1, Math.round(v * 20)) / 20;
for (const id of LINE_IDS) for (const slot of [0, 1, 2, 3]) LINES[id].sk[slot].forEach((m, job) => { if (m.n.k) m.n.k = by5(m.n.k * TRIM[job]); if (m.act === 'blast') m.n.more = by5(m.n.more * TRIM[job]); });
// 전직 단계마다 공격의 빛깔. 스킬의 c와 맞춰 두었어요
const TINT = { sword: ['#bfe4ff', '#ffc4d4', '#bfe4ff', '#cfdcff', '#7fbcff', '#fff0b0'], poison: ['#9ad05f', '#9ad05f', '#a6d977', '#c79bf0', '#4fe0a0', '#c4ff6a'], dart: ['#ffcf6b', '#ffcf6b', '#ffe08a', '#ff8a5a', '#b89cff', '#ffd35a'], ...wayMap('tint') };
export const tint = (id = S.way, job = S.job) => (TINT[id] || TINT.sword)[job];

// ───────── 지금 캐릭터 ─────────
export const line = () => LINES[S.way] || LINES.sword;
export const styleOf = () => (LINES[S.way] ? S.way : 'sword'); // 기본 공격의 결
export const jobName = (id = S.way, job = S.job) => (LINES[id] ? LINES[id].jobs[job] : '떠돌이');
export const baseSkill = (slot, id = S.way, job = S.job) => (LINES[id] || LINES.sword).sk[slot][job]; // 그 캐릭터의 slot째 스킬
const deck = () => S.decks[S.dk], stageOf = (code) => Math.floor(code / 4); // 지금 프리셋, 그 스킬을 배운 전직 단계
export const codeOf = (slot) => deck()[slot], kindOf = (slot) => deck()[slot] % 4; // 그 칸에 낀 스킬의 번호와 갈래
export const lvOf = (code) => S.kl[code] || 1;
export const pool = () => Array.from({ length: (S.job + 1) * 4 }, (_, i) => i).reverse(); // 배운 스킬들. 새로 배운 것부터
export const skillC = (code, l = lvOf(code)) => { const r = rankAt(l), z = stageOf(code); return r ? great(code % 4, r, S.way, z) : baseSkill(code % 4, S.way, z); }; // 번호로 찾은 스킬의 지금 모습
export const skillOf = (slot, id, job) => (id === undefined ? skillC(codeOf(slot)) : baseSkill(slot, id, job)); // 칸에 낀 스킬. 캐릭터를 적어 주면 처음 배울 때의 모습이에요

// ───────── 스킬의 진화 ─────────
// 스킬이 레벨 10에 닿으면 이름 앞에 '진'이 붙어요. 수와 폭이 커지고, 스킬 끝에 마무리가 한 번 더 나와요
// 20에서 '극', 마지막 직업은 60에서 '신'이 붙어요. 그때마다 빛깔이 바뀌고 마무리가 하나씩 더 이어져요
const rankAt = (l) => GREAT.filter((v) => l >= v).length;
export const rankC = (code) => rankAt(lvOf(code)), rankOf = (slot) => rankC(codeOf(slot)); // 진화한 횟수(0~3)
const HUE = { sword: ['', '', '#7fe0ff', '#ff8ad0'], poison: ['', '', '#ff7ad8', '#fff07a'], dart: ['', '', '#ff7a5a', '#9ae8ff'], spear: ['', '', '#ffe45a', '#ff9af0'], dao: ['', '', '#6fc8ff', '#ffb0f0'], twin: ['', '', '#c79bff', '#fff0a8'], fist: ['', '', '#ffd24a', '#8fd8ff'], bow: ['', '', '#ffe45a', '#ff9ad0'], fan: ['', '', '#8fe4ff', '#ffe08a'], beast: ['', '', '#7fffd0', '#ffb05a'] }, hueOf = (id, r) => (HUE[id] || ['', '', '#ffd76a', '#ffffff'])[r] || ''; // 극과 신의 빛깔
const by1 = (v) => Math.max(1, Math.round(v)), by01 = (v) => Math.round(v * 10) / 10;
const GROW = {
  cuts: (n) => ({ hits: n.hits + 2 }), flurry: (n) => ({ hits: n.hits + 6 }), bloom: (n) => ({ hits: n.hits + 3, wide: by01(n.wide * 1.25) }), burst: (n) => ({ hits: n.hits + 4, wide: by01(n.wide * 1.2) }), storm: (n) => ({ hits: n.hits + 5, wide: by01(n.wide * 1.25), secs: n.secs + 1.5 }),
  nova: (n) => ({ hits: n.hits + 2, wide: by01(n.wide * 1.15) }), giant: (n) => ({ ...(n.count > 1 ? { count: n.count + 2 } : { hits: n.hits + 1 }), wide: by01(n.wide * 1.2), tall: by01(n.tall * 1.15) }), blink: (n) => ({ hits: n.hits + 6 }),
  wave: (n) => ({ long: n.long + 2, wide: by01(n.wide * 1.5) }), fly: (n) => ({ hits: by1(n.hits * 1.5) }), orbit: (n) => ({ hits: by1(n.hits * 1.3), count: by1(n.count * 1.5), secs: n.secs + 2 }), ground: (n) => ({ hits: by1(n.hits * 1.3), secs: n.secs + 2, wide: by01(n.wide * 1.2), ...(n.count ? { count: n.count + 3 } : {}) }),
  needles: (n) => ({ hits: n.hits + 2 }), palm: (n) => ({ wide: by01(n.wide * 1.35), tox: by1(n.tox * 1.4) }), bounce: (n) => ({ hits: n.hits + 4 }), blast: (n) => ({ wide: by01(n.wide * 1.2), more: by01(n.more * 13) / 10 }), knives: (n) => ({ hits: by1(n.hits * 1.6) }), clone: (n) => ({ hits: by1(n.hits * 1.4) }),
  lance: (n) => ({ hits: n.hits + 2, wide: by01(n.wide * 1.2) }), point: (n) => ({ stun: n.stun + 1, secs: n.secs + 2 }), dragon: (n) => ({ hits: n.hits + 4, wide: by01(n.wide * 1.2) }), dash: (n) => ({ hits: (n.hits || 1) + 1 }), pull: (n) => ({ hits: n.hits + 2, wide: by01(n.wide * 1.2) }),
  rage: (n) => ({ secs: n.secs + 3, ...(n.atk ? { atk: by01(n.atk * 12) / 10 } : {}), ...(n.haste ? { haste: by01(n.haste * 12) / 10 } : {}), ...(n.darts ? { darts: n.darts + 1 } : {}) }), bomb: (n) => ({ hits: n.hits + 2 }), pet: (n) => ({ hits: by1(n.hits * 1.5), secs: n.secs + 4 }),
  mist: (n) => ({ wide: by01(n.wide * 1.3), tox: by1(n.tox * 1.4) }), curse: (n) => ({ secs: n.secs + 3, more: by01(n.more * 10 + 1.5) / 10 }), mind: (n) => ({ k: by5(n.k * 1.3) }), stab: (n) => ({ k: by5(n.k * 1.3) }), rain: (n) => ({ hits: by1(n.hits * 1.4) }), drain: (n) => ({ heal: by01(n.heal * 10 + 1) / 10, k: by5(n.k * 1.5) }),
};
// 칸마다의 마무리. 본래 스킬과 같은 동작이면 다음 칸의 것을 써요. 세기는 본래 스킬이 주는 피해의 절반쯤이에요
const FIN = {
  sword: [{ act: 'giant', n: { hits: 1, count: 1, r: 8, wide: 3.4, tall: 6, skin: 'sword' }, say: '거대한 검 낙하' }, { act: 'nova', n: { hits: 2, count: 10, r: 8, wide: 5.4, skin: 'moon' }, say: '사방으로 검기' }, { act: 'fly', n: { hits: 6, r: 8 }, say: '검 6자루 추격' }, { act: 'rain', n: { hits: 14, r: 8, wide: 6, skin: 'sword' }, say: '하늘에서 검 비' }],
  poison: [{ act: 'bounce', n: { hits: 6, r: 8, tox: 4, skin: 'snake' }, say: '독사 습격' }, { act: 'ground', n: { hits: 8, secs: 4, r: 8, wide: 3.4, tox: 6, skin: 'venom' }, say: '독 웅덩이' }, { act: 'nova', n: { hits: 2, count: 10, r: 8, wide: 5.4, tox: 6, skin: 'venom' }, say: '사방으로 독 물결' }, { act: 'dragon', n: { hits: 6, r: 8, long: 10, wide: 2.6, tox: 8, skin: 'dragon' }, say: '독룡 돌진' }],
  dart: [{ act: 'bounce', n: { hits: 8, r: 8, skin: 'knife' }, say: '튕기는 비도' }, { act: 'ground', n: { hits: 8, count: 12, secs: 4, r: 8, wide: 3.4, skin: 'spikes' }, say: '쇠 가시' }, { act: 'bomb', n: { hits: 3, r: 8, wide: 2.8 }, say: '폭탄 3개' }, { act: 'dragon', n: { hits: 6, r: 8, long: 10, wide: 2.2, skin: 'wheel' }, say: '거대한 표창' }],
};
const total = (n) => (n.k || 0) * (n.hits || 1), greats = {};
const calm = (act) => act === 'rage' || WAY_KIN[act] === 'rage'; // 강화 스킬
function great(slot, rank = 1, id = S.way, job = S.job) {
  if (!LINES[id]) id = 'sword'; const key = `${id}${slot}${job}${rank}`; if (greats[key]) return greats[key];
  const m = baseSkill(slot, id, job), a = m.n, L = LINES[id], n = { ...a, ...((L.grow && L.grow[m.act]) || GROW[m.act] || ((v) => ({ hits: by1((v.hits || 1) * 1.4) })))(a) }, hue = hueOf(id, rank), list = L.fin || FIN[id], ends = [0, 1, 2, 3].map((i) => list[(slot + i) % 4]).filter((e) => e.act !== m.act).slice(0, rank); let say = m.say; if (hue) n.c = hue;
  for (const k of ['hits', 'count', 'secs']) if (a[k] && a[k] !== n[k]) say = say.replace(new RegExp(`(^|[^0-9])${a[k]}(번|개|자루|초)`), `$1${n[k]}$2`); // 글 속의 수도 같이 바꿔요
  for (const k of ['heal', 'more']) if (a[k] && a[k] !== n[k]) say = say.replace(P(a[k]), P(n[k]));
  const sum = (calm(m.act) ? 0 : total(a)) || total(baseSkill(0, id, job).n), end = ends.map((e) => e.say).join(', ');
  return (greats[key] = { ...m, great: true, rank, name: `${RANK[rank]} ${m.name}`, n, say: `${say}, 마지막에 ${end}`, plain: say, end, fins: ends.map((e) => ({ act: e.act, say: e.say, n: { c: hue || a.c || tint(id, job), ...e.n, k: by5((sum * (slot === 3 ? 0.35 : 0.5)) / (e.n.hits || 1)) } })) });
}
export const skTop = () => (S.job < JOB_MAX ? SK_MAX : SK_TOP);
export const nextC = (code) => { const r = rankC(code) + 1; return GREAT[r - 1] <= skTop() ? { ...great(code % 4, r, S.way, stageOf(code)), at: GREAT[r - 1] } : null; }; // 다음에 진화할 모습과 그 레벨(at). 스킬 창이 미리 보여 줘요. 더 없으면 null
const lift = (code) => (FORCE[S.job] / FORCE[stageOf(code)]) ** 0.9 * (1 + qiV('skill')); // 앞 단계에서 배운 스킬도 지금 직업의 세기를 거의 따라가고, 내공의 스킬 피해량이 붙어요
const calmC = (code) => calm(skillC(code, 1).act), powC = (code, l) => powAt(l) * (calmC(code) ? 1 : lift(code)); // 강화 스킬의 공격력 증가는 스킬 레벨만 따라요
const numC = (code, n) => (n.k && calmC(code) ? { ...n, k: n.k * lift(code) } : n); // 강화 스킬에 딸린 피해(같이 싸우는 영물, 몸에서 이는 불길)는 다른 스킬처럼 따라 올라요
export const powOf = (slot) => powC(codeOf(slot), lvOf(codeOf(slot)));
export const numOf = (slot) => numC(codeOf(slot), skillOf(slot).n);
export const endPow = (slot) => powAt(lvOf(codeOf(slot))) * lift(codeOf(slot)); // 진화한 스킬의 마무리
export const valC = (code, more = 0) => { const l = lvOf(code) + more, m = skillC(code, l); return m.val(powC(code, l), numC(code, m.n)); };
// ───────── 스킬 포인트와 프리셋 ─────────
export const spent = () => Object.values(S.kl).reduce((n, l) => n + l - 1, 0);
const gift = () => { let n = 0; for (let i = S.ptop; i < S.top; i++) n += stagePt(i); return n; }; // 이 직업에서 이긴 보스들이 준 포인트
export const pts = () => Math.max(0, level() - 1 + gift() - spent());
export const canUp = (code) => lvOf(code) < skTop() && pts() > 0;
export function raise(code) { if (!canUp(code)) return false; S.kl[code] = lvOf(code) + 1; return true; }
export function autoSpend() { // 지금 프리셋의 스킬 넷을 다음 진화가 가까운 것부터 하나씩 몰아 올려요. 돌려주는 값은 올린 횟수
  let n = 0; for (let left = pts(); left > 0; left--, n++) { const can = [0, 3, 1, 2].map(codeOf).filter((c) => lvOf(c) < skTop()).sort((a, b) => rankC(a) - rankC(b) || lvOf(b) - lvOf(a)); if (!can.length) break; S.kl[can[0]] = lvOf(can[0]) + 1; } return n;
}
export function setSlot(slot, code) { // 칸에 스킬을 끼워요. 이미 다른 칸에 있으면 자리를 맞바꿔요
  const d = deck(), was = d.indexOf(code); if (was === slot || code < 0 || code >= (S.job + 1) * 4) return false; if (was >= 0) d[was] = d[slot]; d[slot] = code; return true;
}
export const usePreset = (i) => { if (i === S.dk || !S.decks[i]) return false; S.dk = i; return true; };
export const resetCost = () => (3 + full()) * 20; // 스킬 초기화 값(은자)
export function resetSkills() { if (!spent() || S.coin < resetCost()) return false; S.coin -= resetCost(); S.kl = {}; return true; }

// ───────── 캐릭터 고르기와 전직 ─────────
const newSkills = () => { S.kl = {}; S.ptop = S.top; S.decks[S.dk] = newDecks(S.job)[0]; }; // 스킬 레벨과 포인트를 처음으로 돌리고, 새로 배운 넷을 지금 프리셋에 끼워요
export function takeWay(id) { if (!LINES[id]) return false; S.way = id; S.decks = newDecks(S.job); newSkills(); return true; } // 맨 처음 고르기
export function takeJob(id) { // 레벨 30에서 전직. 레벨 1과 새 스킬 넷으로 시작해요. 스킬 포인트는 처음부터고, 장비와 은자는 그대로예요
  if (!LINES[id] || !capped()) return false; S.job++; S.lv = ALL ? JOB_LV : 1; S.way = id; newSkills(); return true;
}
export function reborn(id) { // 환생. 고른 캐릭터로 레벨 1부터 다시 시작해요. 돌려주는 값은 얻은 내공력이고, 못 하면 0이에요
  if (!LINES[id] || !wayOpen(id) || !canReborn()) return 0; const got = turnOver(); S.way = id; S.decks = newDecks(0); S.dk = 0; newSkills(); return got;
}
