// 무명검객 숫자 표: 구역, 졸개, 고수, 장비, 셈식. 무공과 빌드는 mu.js에 있어요. 숫자는 전부 어림이고 해 본 말로 고쳐요.
import { S, rint, rnd, chance, pick, clamp } from './core.js';
import { MU, OPTS, rollOpt, opt, addPages, pagePick, huntZone, lvOf, needOf, wear, has, plain, MU_MAX } from './mu.js';

// ───────── 장비 ─────────
// g: 등급(0~3), v: 세기. 검은 공격, 옷은 체력, 머리쓰개는 기 돌리는 힘(%)
export const GRADE = [
  { name: '평범함', color: '#c9bfa8' },
  { name: '쓸 만함', color: '#9ccf83' },
  { name: '귀함', color: '#8dbcf0' },
  { name: '보물', color: '#f0c65c' },
];
export const SWORDS = [
  { name: '이 빠진 철검', g: 0, v: 0, look: { blade: '#8d9194', guard: '#4b3a28', grip: '#2e261e', len: 0.78, wide: 0.034, glow: null } },
  { name: '무쇠 장검', g: 0, v: 4, look: { blade: '#a9aeb2', guard: '#5a4630', grip: '#3a2a1c', len: 0.84, wide: 0.036, glow: null } },
  { name: '갓 벼린 장검', g: 1, v: 8, look: { blade: '#cfd5da', guard: '#7a5a2c', grip: '#5a2a1e', len: 0.9, wide: 0.038, glow: null } },
  { name: '푸른 날 장검', g: 1, v: 13, look: { blade: '#a8c8ee', guard: '#39506e', grip: '#1f2b3d', len: 0.94, wide: 0.038, glow: '#5f93e0' } },
  { name: '벼락 맞은 검', g: 2, v: 20, look: { blade: '#e9dcff', guard: '#3d3552', grip: '#241d33', len: 0.97, wide: 0.042, glow: '#a184ff' } },
  { name: '서리 맺힌 검', g: 2, v: 29, look: { blade: '#dff6ff', guard: '#5b7f92', grip: '#26414f', len: 1.0, wide: 0.042, glow: '#8fe0ff' } },
  { name: '호랑이 이빨 검', g: 3, v: 42, look: { blade: '#fff1cf', guard: '#c9962f', grip: '#6b2a16', len: 1.04, wide: 0.05, glow: '#ffbe4a' } },
];
export const ROBES = [
  { name: '해진 무명 장삼', g: 0, v: 0, look: { robe: '#cfc4ad', robe2: '#a99c82', sash: '#6b5d49', patch: '#9a8b6d' } },
  { name: '솜 누빈 장삼', g: 0, v: 14, look: { robe: '#b7a57f', robe2: '#7d6a48', sash: '#4e3f2c', quilt: true } },
  { name: '쪽빛 장삼', g: 1, v: 30, look: { robe: '#3f64a0', robe2: '#22385c', sash: '#e6d6ae' } },
  { name: '먹빛 장포', g: 1, v: 52, look: { robe: '#33363f', robe2: '#8c2f26', sash: '#a08a5c', cloak: '#8c2f26' } },
  { name: '솔빛 비단 장포', g: 2, v: 82, look: { robe: '#2f7360', robe2: '#24503f', sash: '#c79a3d', trim: '#dcc489', wide: true } },
  { name: '은실 장포', g: 2, v: 122, look: { robe: '#ccd6e2', robe2: '#5a6b86', sash: '#3d4a63', trim: '#8fa6c4', pads: '#aab8c9', cloak: '#46587a' } },
  { name: '금실 장포', g: 3, v: 180, look: { robe: '#2a2530', robe2: '#5b3a1c', sash: '#d9a63f', trim: '#e3b04b', pads: '#d9a63f', cloak: '#7c1f1b', wide: true } },
];
export const HATS = [
  { name: '무명 머리띠', g: 0, v: 0, look: { hat: 'band', color: '#8d8371', color2: '#6d6455' } },
  { name: '붉은 영웅건', g: 0, v: 5, look: { hat: 'band', color: '#a8372b', color2: '#7d241b' } },
  { name: '대나무 죽립', g: 1, v: 11, look: { hat: 'satgat', color: '#c2a36a', color2: '#8c713f' } },
  { name: '검은 면사 죽립', g: 1, v: 18, look: { hat: 'veil', color: '#2c2a2e', color2: '#15141a' } },
  { name: '옥 장식 비단건', g: 2, v: 27, look: { hat: 'silk', color: '#355a78', color2: '#8fd6b4' } },
  { name: '은관', g: 2, v: 38, look: { hat: 'crown', color: '#dfe6ee', color2: '#8fa3b8' } },
  { name: '금관', g: 3, v: 54, look: { hat: 'crown', color: '#f0c04a', color2: '#a8751c' } },
];
export const SLOTS = { sword: SWORDS, robe: ROBES, hat: HATS };
export const SLOT_NAME = { sword: '검', robe: '옷', hat: '머리' };
export const SLOT_STAT = { sword: '공격', robe: '체력', hat: '기' };
export const gearOf = (slot) => SLOTS[slot][S.gear[slot].i];
export const gearPower = (slot, i = S.gear[slot].i, up = S.gear[slot].up) => SLOTS[slot][i].v * (1 + 0.12 * up) + up * (slot === 'sword' ? 1.6 : slot === 'robe' ? 7 : 1.5);
export const upCost = (slot) => Math.round(36 * 1.62 ** S.gear[slot].up); // 벼린 횟수는 칸에 남아요. 장비를 갈아입어도 잃지 않아요
export const UP_MAX = 12;
export const BAG_MAX = 12;
export const fullName = (slot, i, op) => (op ? `${OPTS[op.k].pre} ` : '') + SLOTS[slot][i].name;
export const sellOf = (it) => Math.round(12 * (SLOTS[it.slot][it.i].g + 1) * (1 + it.i * 0.6) * (it.op ? 1.3 : 1));

// ───────── 졸개 ─────────
// fig: figure.js의 makeFigure에 그대로 넘겨요. hpK, atkK: 구역 기준에 곱하는 값
export const FOES = {
  mong: { name: '몽둥이 졸개', hpK: 1, atkK: 1, fig: { robe: '#7a6448', robe2: '#54432f', sash: '#3b2f22', hat: 'dugeon', hatColor: '#4a3b2a', mask: 'wood', weapon: 'club', size: 0.95, short: true } },
  nat: { name: '낫 든 졸개', hpK: 0.85, atkK: 1.15, fig: { robe: '#5d6b4c', robe2: '#3f4a34', sash: '#2f3526', hat: 'dugeon', hatColor: '#39432d', mask: 'pale', weapon: 'sickle', size: 0.93, bulk: 0.9, short: true } },
  chang: { name: '창 든 졸개', hpK: 1.1, atkK: 1.1, fig: { robe: '#6a5262', robe2: '#46343f', sash: '#2e2229', hat: 'dugeon', hatColor: '#3f2d38', mask: 'red', weapon: 'spear', size: 1, short: true } },
  deok: { name: '덩치 졸개', hpK: 2, atkK: 1.35, fig: { robe: '#8a5a3c', robe2: '#5b3823', sash: '#352013', hat: 'none', mask: 'ox', weapon: 'club', size: 1.16, bulk: 1.5, short: true } },
  kal: { name: '칼 든 호위', hpK: 1.3, atkK: 1.3, fig: { robe: '#3a3740', robe2: '#7d2a22', sash: '#7d2a22', hat: 'topknot', mask: 'ghost', weapon: 'dao', size: 1.04, short: true } },
};
export const FOE_SAY = ['거기 서라!', '통행세를 내라!', '저놈이다!', '또 네놈이냐!', '가진 것을 내놔라!', '이 길은 못 지나간다!', '덤벼라!'];
export const FOE_CRY = ['내 가면!', '두고 보자!', '크윽!', '졌다!', '이럴 수가!', '물러가자!', '형님께 알려라!'];

// ───────── 구역 ─────────
export const ZONES = [
  { name: '객잔 앞길', foes: ['mong', 'mong', 'nat'], lv: [1, 4], gear: [1, 2] },
  { name: '깊은 대숲', foes: ['nat', 'chang', 'chang', 'deok'], lv: [5, 11], gear: [2, 4] },
  { name: '귀면방 산채', foes: ['chang', 'deok', 'kal', 'kal'], lv: [12, 19], gear: [4, 6] },
];
export const zoneNow = () => clamp(S.beaten - 1, 0, 2); // 지금 나다닐 수 있는 가장 먼 구역

// ───────── 고수(대결 상대) ─────────
// moves: say는 화면에 뜨는 귀띔, clip은 figure 동작, winds는 앞선 타격에서 다음 타격까지 걸리는 초, dmg는 atk에 곱하는 값
export const MASTERS = [
  {
    name: '통행세 받는 졸개', nick: '', lv: 1, hp: 92, atk: 9,
    fig: { robe: '#7a4a35', robe2: '#4f2d1f', sash: '#2e1a11', hat: 'dugeon', hatColor: '#3b2418', mask: 'wood', weapon: 'club', size: 1.04, bulk: 1.12, short: true },
    moves: [
      { say: '몽둥이를 크게 내려쳐요', clip: 'overhead', winds: [1.05], dmg: [1] },
      { say: '옆으로 휘둘러요', clip: 'slashR', winds: [0.95], dmg: [0.9] },
    ],
    intro: '거기, 칼 찬 양반. 이 길은 통행세를 내야 지나간다.', half: '이놈, 보통이 아니구나!', win: '내 가면이... 형님들이 가만두지 않을 거다!', lose: '돌아가라. 이 길은 못 지나간다.',
    prize: { nick: '공짜손님', gear: ['sword', 1] }, // 무공은 WAYS에서 골라요
  },
  {
    name: '막도', nick: '쌍겸귀', lv: 4, hp: 560, atk: 17,
    fig: { robe: '#4d5b3e', robe2: '#c7502e', sash: '#23291b', hat: 'none', mask: 'fox', weapon: 'sickles', size: 1.05, bulk: 0.86, cape: 'straw' },
    moves: [
      { say: '낫 두 번', clip: ['slashR', 'slashL'], winds: [0.88, 0.46], dmg: [0.75, 0.75] },
      { say: '크게 돌아요', clip: ['spin'], winds: [1.0], dmg: [1.3] },
      { say: '낫 세 번', clip: ['slashR', 'slashL', 'slashR'], winds: [0.8, 0.4, 0.4], dmg: [0.55, 0.55, 0.7] },
    ],
    intro: '대숲에서 나보다 조용히 걷는 놈은 처음이다. 이름이 뭐냐.', half: '빠르구나. 이름을 숨길 만하다.', win: '가면이 쪼개진 건 스무 해 만이다. 이 발도술, 네가 가져가라.', lose: '이름도 없이 여기까지 왔느냐. 가서 더 걷고 와라.',
    prize: { nick: '대숲검', mu: 'bal', gear: ['robe', 2] },
  },
  {
    name: '우공', nick: '철퇴역사', lv: 11, hp: 1850, atk: 40,
    fig: { robe: '#7b3f2c', robe2: '#d0a25a', sash: '#2b1710', hat: 'none', mask: 'ox', weapon: 'maul', size: 1.24, bulk: 1.55, short: true },
    moves: [
      { say: '철퇴를 내려찍어요', clip: ['overhead'], winds: [1.25], dmg: [1.55] },
      { say: '한 바퀴 돌고 또 내려쳐요', clip: ['spin', 'overhead'], winds: [1.05, 0.72], dmg: [0.95, 1.1] },
      { say: '높이 들고 기다려요', clip: ['overhead'], winds: [1.85], dmg: [2.0] },
    ],
    intro: '이 다리를 건너려면 나를 넘어뜨려야 한다.', half: '허허, 내가 뒤로 밀린 건 처음일세.', win: '내가 졌네. 자네라면 내 장풍을 물려줘도 되겠어.', lose: '힘이 더 붙거든 다시 오게.',
    prize: { nick: '철벽검', mu: 'jang', gear: ['hat', 3] },
  },
  {
    name: '곽산', nick: '귀면방주', lv: 19, hp: 5200, atk: 82,
    fig: { robe: '#2b2730', robe2: '#b8862f', sash: '#8c2a20', hat: 'none', mask: 'tiger', weapon: 'dao', size: 1.2, bulk: 1.25, cape: 'tiger' },
    moves: [
      { say: '세 번 이어 베어요', clip: ['slashR', 'slashL', 'overhead'], winds: [0.78, 0.38, 0.58], dmg: [0.6, 0.6, 1] },
      { say: '찔러요', clip: ['thrust'], winds: [0.7], dmg: [1.15] },
      { say: '칼을 높이 들었어요', clip: ['overhead'], winds: [1.45], dmg: [1.9] },
      { say: '네 번 몰아쳐요', clip: ['slashR', 'slashL', 'slashR', 'spin'], winds: [0.8, 0.34, 0.34, 0.62], dmg: [0.45, 0.45, 0.45, 1] },
    ],
    intro: '우리 애들 가면을 죄다 쪼갠 게 너로구나. 어디, 내 것도 쪼개 보아라.', half: '이제야 재미가 나는구나.', win: '내 가면을 쪼갠 놈은 네가 처음이다. 오늘부터 너를 일도양단이라 부르겠다.', lose: '칼은 좋은데 손이 아직이다. 다시 와라, 기다리마.',
    prize: { nick: '일도양단', gear: ['sword', 6] },
  },
];
// ───────── 떠돌이 고수: 들판에 서 있다가 누르면 대결해요. 귀면방이 돈 주고 부른 사람들. 저마다 지닌 비급(mu)이 달라요 ─────────
const RIVALS = [
  { name: '만복', nick: '봇짐장수', mu: ['heup', 'tonap'], fig: { robe: '#8b6f47', robe2: '#5a4327', sash: '#3a5a4a', hat: 'dugeon', hatColor: '#6b5636', mask: 'pale', weapon: 'club', size: 1, bulk: 1.2, cape: 'straw', short: true },
    moves: [{ say: '봇짐째 내려쳐요', clip: ['overhead'], winds: [1.1], dmg: [1.3] }, { say: '왼쪽 오른쪽', clip: ['slashR', 'slashL'], winds: [0.86, 0.5], dmg: [0.7, 0.7] }],
    intro: '귀면방이 너를 잡아 오면 은자를 준다더군. 미안하게 됐네.', half: '듣던 것보다 빠르구먼!', win: '내가 졌네. 이 비급은 자네가 가져가게.', lose: '아직 이르네. 더 익히고 오게.' },
  { name: '홍랑', nick: '붉은 소매', mu: ['siman', 'geup'], fig: { robe: '#a8342c', robe2: '#2c2024', sash: '#e0c68a', hat: 'none', mask: 'fox', weapon: 'sword', size: 0.98, bulk: 0.82, wide: true },
    moves: [{ say: '빠르게 두 번', clip: ['slashL', 'slashR'], winds: [0.76, 0.36], dmg: [0.65, 0.65] }, { say: '찔러요', clip: ['thrust'], winds: [0.72], dmg: [1.05] }, { say: '돌면서 베어요', clip: ['slashR', 'spin'], winds: [0.8, 0.56], dmg: [0.6, 0.9] }],
    intro: '귀면방이 은자를 많이 주더라. 원망은 그쪽에 해.', half: '제법이네.', win: '내 검을 다 읽었구나. 이건 네가 가져.', lose: '오늘은 여기까지 해. 객잔은 저쪽이야.' },
  { name: '돌쇠', nick: '산채 씨름꾼', mu: ['cheolpo', 'hosin'], fig: { robe: '#8c5a35', robe2: '#d8b77a', sash: '#b5402f', hat: 'topknot', mask: 'ox', weapon: 'maul', size: 1.18, bulk: 1.55, short: true },
    moves: [{ say: '크게 내려찍어요', clip: ['overhead'], winds: [1.3], dmg: [1.6] }, { say: '한 바퀴 돌아요', clip: ['spin'], winds: [1.05], dmg: [1.25] }, { say: '높이 들고 뜸을 들여요', clip: ['overhead'], winds: [1.75], dmg: [1.8] }],
    intro: '힘으로 나를 이긴 놈은 아직 없다. 덤벼라!', half: '이놈, 힘이 장사구나!', win: '내가 힘에서 밀리다니. 이 비급은 네가 가질 만하다.', lose: '힘부터 더 기르고 와라!' },
  { name: '서문 도령', nick: '책방', mu: ['myeong', 'jeom'], fig: { robe: '#d9d3c2', robe2: '#4a6076', sash: '#4a6076', hat: 'silk', hatColor: '#31435a', hatColor2: '#c9b27a', mask: 'pale', weapon: 'sword', size: 1.02, bulk: 0.84, wide: true },
    moves: [{ say: '책에서 본 한 수', clip: ['thrust'], winds: [0.95], dmg: [1.1] }, { say: '책에서 본 세 수', clip: ['slashR', 'slashL', 'thrust'], winds: [0.9, 0.5, 0.62], dmg: [0.5, 0.5, 0.8] }],
    intro: '책에서 익힌 초식이 통하는지 보고 싶소. 한 수 부탁하오.', half: '책에 없는 검이로군.', win: '많이 배웠소. 이 책은 그대가 가지시오.', lose: '좋은 승부였소. 다음에 또 겨룹시다.' },
  { name: '연이', nick: '긴 창', mu: ['sarang', 'samyeon'], fig: { robe: '#3f6f6a', robe2: '#24403e', sash: '#e6b45a', hat: 'topknot', mask: 'red', weapon: 'spear', size: 1, bulk: 0.86 },
    moves: [{ say: '두 번 찔러요', clip: ['thrust', 'thrust'], winds: [0.78, 0.42], dmg: [0.7, 0.7] }, { say: '창대로 쓸어요', clip: ['spin'], winds: [0.92], dmg: [1.15] }, { say: '찌르고 내려쳐요', clip: ['thrust', 'overhead'], winds: [0.76, 0.66], dmg: [0.6, 0.95] }],
    intro: '내 창 안쪽으로 들어온 사람은 아직 없어.', half: '그 안으로 들어왔다고?', win: '내 창을 뚫은 사람은 네가 처음이야. 자, 받아.', lose: '거리부터 재고 덤벼.' },
  { name: '막손', nick: '대장간', mu: ['sojucheon', 'dokjang', 'mandok'], fig: { robe: '#4b4650', robe2: '#a5632c', sash: '#2b2220', hat: 'dugeon', hatColor: '#2e2a30', mask: 'ghost', weapon: 'dao', size: 1.1, bulk: 1.25, short: true },
    moves: [{ say: '무겁게 두 번', clip: ['slashR', 'overhead'], winds: [0.92, 0.7], dmg: [0.75, 1] }, { say: '크게 휘둘러요', clip: ['slashL'], winds: [0.88], dmg: [1.1] }, { say: '돌아서 또 베어요', clip: ['spin', 'slashR'], winds: [0.98, 0.5], dmg: [0.8, 0.8] }],
    intro: '내가 벼린 칼이다. 네 칼이 버티는지 보자.', half: '내 칼에 이가 나가다니!', win: '네 솜씨가 더 낫구나. 내가 벼린 것을 가져가라.', lose: '칼을 더 벼려서 오너라.' },
];
let lastRival = -1;
// 지금 내공에 맞는 떠돌이 하나. MASTERS와 똑같은 모양이고 rival이 참이에요. prize.pages: [무공, 낱장 수]
export function nextRival() {
  let k = rint(0, RIVALS.length - 1); if (k === lastRival) k = (k + 1) % RIVALS.length; lastRival = k;
  const z = zoneNow(), lv = Math.max(2, Math.floor(S.lv) + rint(-1, 1)), slot = pick(['sword', 'robe', 'hat']);
  const best = ZONES[z].gear[1], i = clamp(S.gear[slot].i + rint(0, 1), ZONES[z].gear[0], best);
  const list = RIVALS[k].mu.filter((id) => lvOf(id) < MU_MAX), id = list.find((q) => has(q)) || pick(list.length ? list : RIVALS[k].mu);
  return { ...RIVALS[k], lv, hp: Math.round(0.6 * (60 + 100 * lv + 9 * lv * lv)), atk: Math.round(0.85 * (6 + 2.6 * lv + 0.075 * lv * lv)), rival: true, prize: { gear: [slot, i], pages: [id, rint(4, 6)], coin: 30 + 14 * lv, years: 0.5 } };
}
export const masterTitle = (m) => (m.nick ? `${m.nick} ${m.name}` : m.name);

// ───────── 셈식 ─────────
// 힘, 몸, 기를 따로 찍지 않아요. 내공이 오르면 다 같이 세지고, 달라지는 건 무공과 장비로 정해요
export function heroStats() {
  return {
    atk: (10 + gearPower('sword')) * (1 + 0.1 * S.lv),
    hp: (100 + gearPower('robe')) * (1 + 0.09 * S.lv),
    gi: (1 + 0.03 * S.lv) * (1 + gearPower('hat') / 100), // 초식과 절기에 곱해요
  };
}
export function foeStats(kind, lv) {
  const k = FOES[kind];
  return {
    hp: (16 + 5.2 * lv ** 1.25) * k.hpK,
    atk: (3 + 1.15 * lv) * k.atkK,
    years: (0.1 + 0.022 * lv) * Math.sqrt(k.hpK), // 이기면 느는 내공(년)
    coin: Math.round((rint(3, 6) + 1.2 * lv) * Math.sqrt(k.hpK)),
  };
}
// 내공을 얻어요. 돌려주는 값은 새로 찬 해의 수
export function gainYears(y) {
  const a = Math.floor(S.lv + 1e-9); S.lv += y * opt('years'); return Math.floor(S.lv + 1e-9) - a;
}
export function gainCoin(n) { n = Math.round(n * opt('coin')); S.coin += n; return n; }

// ───────── 장비 줍기 ─────────
// 더 센 것은 바로 갈아입고 벗은 것은 행낭에 넣어요. 손수 고른 칸(pin)은 저절로 바꾸지 않아요. 행낭이 차면 가장 싼 것부터 팔아요
// 돌려주는 값: { slot, i, item, op, better: 갈아입었는지, coin: 팔았으면 은자 }
function stow(it) {
  if (!it.op && it.i < 1) return 0; // 처음 차고 있던 것은 버려요
  S.bag.push(it); S.news.bag = 1; if (S.bag.length <= BAG_MAX) return 0;
  let k = 0; for (let j = 1; j < S.bag.length; j++) if (sellOf(S.bag[j]) < sellOf(S.bag[k])) k = j;
  const [out] = S.bag.splice(k, 1), c = sellOf(out); S.coin += c; return out === it ? c : 0;
}
export function giveGear(slot, i, op) {
  const list = SLOTS[slot]; i = clamp(i, 0, list.length - 1);
  const item = list[i], g = S.gear[slot], better = i > g.i && !g.pin; if (op === undefined) op = rollOpt(item.g);
  let coin = 0;
  if (better) { const old = { slot, i: g.i, op: g.op || null }; g.i = i; g.op = op; stow(old); } else coin = stow({ slot, i, op });
  return { slot, i, item, op, better, coin };
}
export function wearBag(k) { // 행낭의 k번째 것을 차요. 일부러 약한 것을 골랐으면 그 칸은 저절로 안 바뀌고, 가장 센 것을 차면 다시 저절로 바뀌어요
  const it = S.bag[k]; if (!it) return null;
  const g = S.gear[it.slot], old = { slot: it.slot, i: g.i, op: g.op || null }; g.i = it.i; g.op = it.op;
  if (!old.op && old.i < 1) S.bag.splice(k, 1); else S.bag[k] = old;
  g.pin = S.bag.some((b) => b.slot === it.slot && b.i > it.i) ? 1 : 0;
  return it;
}
export function sellBag(k) { const [it] = S.bag.splice(k, 1); if (!it) return 0; const c = sellOf(it); S.coin += c; return c; }
export function rollDrop(zone, p = 0.15) {
  if (!chance(p)) return null;
  const [a, b] = ZONES[zone].gear;
  return giveGear(pick(['sword', 'robe', 'hat']), rint(a, b));
}
// ───────── 첫 비급: 처음 이긴 뒤 셋 가운데 하나를 골라요. id는 mu.js의 TAGS와 같아요 ─────────
export const WAYS = [
  { id: 'poison', mu: ['dokjang', 'mandok'], cho: ['dokjang', 'ungi'], text: '벨 때마다 독이 쌓이고, 합이 바뀔 때마다 상대 체력이 깎여요' },
  { id: 'counter', mu: ['sarang', 'myeong'], cho: ['sarang', 'ungi'], text: '상대 칼을 받아치면 그 힘을 몇 배로 돌려줘요' },
  { id: 'shield', mu: ['hosin', 'cheolpo'], cho: ['hosin', 'heup'], text: '기운을 둘러 버티고, 두른 동안에는 더 세게 베요' },
];
export function takeWay(id) { // 두 무공을 배우고, 손대지 않은 빌드 칸(갑부터)에 끼워서 바로 써요
  const w = WAYS.find((q) => q.id === id); if (!w) return false;
  for (const m of w.mu) if (lvOf(m) < 1) addPages(m, needOf(m));
  const k = S.sets.findIndex(plain); if (k >= 0) S.si = k;
  S.sets[S.si] = { cho: w.cho.slice(), sim: w.mu[1], jeol: 'yeon' }; S.way = id; return true;
}
// 대결에서 이긴 상. prize의 것을 다 주고 무엇을 받았는지 돌려줘요
export function givePrize(p) {
  const r = { nick: null, gear: null, pages: null, coin: 0, years: p.years || 1 };
  if (p.nick) { S.nick = p.nick; r.nick = p.nick; }
  if (p.mu) { // 고수가 가르쳐 주는 무공. 바로 배우고 바로 끼워요
    const fresh = lvOf(p.mu) < 1; r.pages = addPages(p.mu, needOf(p.mu)); r.pages.taught = true; if (fresh) wear(p.mu, 0);
  }
  if (p.pages) r.pages = addPages(p.pages[0], p.pages[1]);
  if (p.gear) r.gear = giveGear(p.gear[0], p.gear[1]);
  if (p.coin) r.coin = gainCoin(p.coin);
  gainYears(r.years); return r;
}
// 앱을 꺼 둔 동안 쌓인 것. 열두 시간까지. 1분이 안 되면 null
export function offline(ms) {
  const h = Math.min(12, ms / 3600000);
  if (h < 1 / 60 || S.beaten < 1) return null;
  const z = huntZone(zoneNow()), masks = Math.round(h * 46), was = S.lv, up = gainYears(h * (0.9 + 0.75 * z)), coin = gainCoin(h * 90 * (1 + z) * rnd(0.9, 1.1)); S.masks += masks;
  const drops = [], pages = []; for (let k = 0; k < Math.min(3, Math.floor(h * 1.5)); k++) { const d = rollDrop(z, 0.7); if (d) drops.push(d); }
  let left = Math.min(40, Math.floor(h * 6)); while (left > 0 && pages.length < 4) { const n = Math.min(left, Math.max(2, Math.ceil(left / 2))), id = pagePick(z), old = pages.find((q) => q.mu === id), r = addPages(id, n); left -= n; if (old) { old.n += n; old.up += r.up; old.learned = old.learned || r.learned; } else pages.push(r); }
  return { hours: h, masks, years: S.lv - was, coin, up, drops, pages };
}
export { MU };
