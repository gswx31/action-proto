// 무명검객 숫자 표: 장비, 졸개, 고수, 셈식. 스킬과 빌드는 mu.js에 있어요. 숫자는 전부 어림이고 해 본 말로 고쳐요.
// 파밍은 한 줄이에요: 사냥하면 경험치와 은자와 장비가 나오고, 더 센 장비는 바로 갈아입고 나머지는 저절로 은자가 돼요.
import { S, level, rint, rnd, chance, pick, clamp } from './core.js';
import { MU_IDS, MU_MAX, lvOf, cur, learn, wear, spent } from './mu.js';

// ───────── 장비 ─────────
// 세기(p)는 (레벨 + 0.5) × 등급의 k. 모습과 이름은 세기를 따라가서, 갈아입을수록 늘 더 좋아 보여요. 등급은 색으로 보여요
export const GRADE = [
  { name: '일반', color: '#c9bfa8', k: 1 },
  { name: '고급', color: '#9ccf83', k: 1.3 },
  { name: '희귀', color: '#8dbcf0', k: 1.7 },
  { name: '영웅', color: '#c79bf0', k: 2.2 },
  { name: '전설', color: '#ffb84a', k: 3 },
];
const ODDS = [50, 30, 14, 5, 1]; // 등급이 나오는 몫
const TIER = [0, 0.1, 4, 7.5, 12, 19, 28]; // 세기가 이만큼이면 그 번째 모습
const SWORDS = [
  { name: '낡은 철검', look: { blade: '#8d9194', guard: '#4b3a28', grip: '#2e261e', len: 0.78, wide: 0.034, glow: null } },
  { name: '철검', look: { blade: '#a9aeb2', guard: '#5a4630', grip: '#3a2a1c', len: 0.84, wide: 0.036, glow: null } },
  { name: '강철검', look: { blade: '#cfd5da', guard: '#7a5a2c', grip: '#5a2a1e', len: 0.9, wide: 0.038, glow: null } },
  { name: '청강검', look: { blade: '#a8c8ee', guard: '#39506e', grip: '#1f2b3d', len: 0.94, wide: 0.038, glow: '#5f93e0' } },
  { name: '뇌전검', look: { blade: '#e9dcff', guard: '#3d3552', grip: '#241d33', len: 0.97, wide: 0.042, glow: '#a184ff' } },
  { name: '한빙검', look: { blade: '#dff6ff', guard: '#5b7f92', grip: '#26414f', len: 1.0, wide: 0.042, glow: '#8fe0ff' } },
  { name: '백호검', look: { blade: '#fff1cf', guard: '#c9962f', grip: '#6b2a16', len: 1.04, wide: 0.05, glow: '#ffbe4a' } },
];
const ROBES = [
  { name: '낡은 무명옷', look: { robe: '#cfc4ad', robe2: '#a99c82', sash: '#6b5d49', patch: '#9a8b6d' } },
  { name: '누비옷', look: { robe: '#b7a57f', robe2: '#7d6a48', sash: '#4e3f2c', quilt: true } },
  { name: '쪽빛 무복', look: { robe: '#3f64a0', robe2: '#22385c', sash: '#e6d6ae' } },
  { name: '흑의 장포', look: { robe: '#33363f', robe2: '#8c2f26', sash: '#a08a5c', cloak: '#8c2f26' } },
  { name: '비취 장포', look: { robe: '#2f7360', robe2: '#24503f', sash: '#c79a3d', trim: '#dcc489', wide: true } },
  { name: '은룡 장포', look: { robe: '#ccd6e2', robe2: '#5a6b86', sash: '#3d4a63', trim: '#8fa6c4', pads: '#aab8c9', cloak: '#46587a' } },
  { name: '금룡 장포', look: { robe: '#2a2530', robe2: '#5b3a1c', sash: '#d9a63f', trim: '#e3b04b', pads: '#d9a63f', cloak: '#7c1f1b', wide: true } },
];
const HATS = [
  { name: '낡은 머리띠', look: { hat: 'band', color: '#8d8371', color2: '#6d6455' } },
  { name: '붉은 두건', look: { hat: 'band', color: '#a8372b', color2: '#7d241b' } },
  { name: '삿갓', look: { hat: 'satgat', color: '#c2a36a', color2: '#8c713f' } },
  { name: '흑사립', look: { hat: 'veil', color: '#2c2a2e', color2: '#15141a' } },
  { name: '비단건', look: { hat: 'silk', color: '#355a78', color2: '#8fd6b4' } },
  { name: '은관', look: { hat: 'crown', color: '#dfe6ee', color2: '#8fa3b8' } },
  { name: '금관', look: { hat: 'crown', color: '#f0c04a', color2: '#a8751c' } },
];
export const SLOTS = { sword: SWORDS, robe: ROBES, hat: HATS };
export const SLOT_IDS = ['sword', 'robe', 'hat'];
export const SLOT_NAME = { sword: '무기', robe: '방어구', hat: '투구' };
export const SLOT_STAT = { sword: '공격력', robe: '체력', hat: '스킬 피해' };
const UNIT = { sword: 1.5, robe: 6.3, hat: 1.6 }, STEP = { sword: 1.6, robe: 7, hat: 1.5 }; // 세기 1과 강화 한 번이 그 칸에서 얼마인지
export const tierOf = (p) => { let i = 0; for (let k = 0; k < TIER.length; k++) if (p >= TIER[k] - 1e-6) i = k; return i; };
export const lookOf = (slot) => SLOTS[slot][tierOf(S.gear[slot].p)].look;
export const gearName = (slot, p = S.gear[slot].p) => SLOTS[slot][tierOf(p)].name;
const gearPower = (slot, g) => g.p * UNIT[slot] * (1 + 0.12 * g.up) + g.up * STEP[slot];

// 강화. 횟수는 칸에 남아서 장비를 갈아입어도 잃지 않아요
export const UP_MAX = 12;
export const upCost = (slot) => Math.round(36 * 1.62 ** S.gear[slot].up);
export const canUpGear = (slot) => S.gear[slot].up < UP_MAX && S.coin >= upCost(slot);
export function upGear(slot) { if (!canUpGear(slot)) return false; S.coin -= upCost(slot); S.gear[slot].up++; return true; }

// ───────── 능력치 ─────────
export function heroStats(gear = S.gear) {
  const L = level();
  return {
    atk: (10 + gearPower('sword', gear.sword)) * (1 + 0.1 * L),
    hp: (100 + gearPower('robe', gear.robe)) * (1 + 0.09 * L),
    gi: (1 + 0.03 * L) * (1 + gearPower('hat', gear.hat) / 100), // 스킬과 필살기에 곱해요
  };
}
export function power(gear = S.gear) { // 전투력. 레벨과 장비와 끼운 스킬을 숫자 하나로
  const h = heroStats(gear), b = cur(); return Math.round(h.atk * 6 + h.hp * 0.8 + h.gi * 60 + 12 * [b.sim, b.jeol, ...b.cho].reduce((n, id) => n + lvOf(id), 0));
}

// ───────── 졸개 ─────────
// fig: figure.js의 makeFigure에 그대로 넘겨요. hpK, atkK: 구역 기준에 곱하는 값
export const FOES = {
  mong: { name: '산적 졸개', hpK: 1, atkK: 1, fig: { robe: '#7a6448', robe2: '#54432f', sash: '#3b2f22', hat: 'dugeon', hatColor: '#4a3b2a', mask: 'wood', weapon: 'club', size: 0.95, short: true } },
  nat: { name: '산적 낫잡이', hpK: 0.85, atkK: 1.15, fig: { robe: '#5d6b4c', robe2: '#3f4a34', sash: '#2f3526', hat: 'dugeon', hatColor: '#39432d', mask: 'pale', weapon: 'sickle', size: 0.93, bulk: 0.9, short: true } },
  chang: { name: '산적 창잡이', hpK: 1.1, atkK: 1.1, fig: { robe: '#6a5262', robe2: '#46343f', sash: '#2e2229', hat: 'dugeon', hatColor: '#3f2d38', mask: 'red', weapon: 'spear', size: 1, short: true } },
  deok: { name: '산적 장사', hpK: 2, atkK: 1.35, fig: { robe: '#8a5a3c', robe2: '#5b3823', sash: '#352013', hat: 'none', mask: 'ox', weapon: 'club', size: 1.16, bulk: 1.5, short: true } },
  kal: { name: '귀면방 호위', hpK: 1.3, atkK: 1.3, fig: { robe: '#3a3740', robe2: '#7d2a22', sash: '#7d2a22', hat: 'topknot', mask: 'ghost', weapon: 'dao', size: 1.04, short: true } },
};
export const FOE_SAY = ['거기 서라!', '통행세를 내라!', '저놈이다!', '또 네놈이냐!', '가진 것을 내놔라!', '이 길은 못 지나간다!', '덤벼라!'];
export const FOE_CRY = ['내 가면!', '두고 보자!', '크윽!', '졌다!', '이럴 수가!', '물러가자!', '형님께 알려라!'];
export function foeStats(kind, lv) {
  const k = FOES[kind], big = Math.sqrt(k.hpK);
  return {
    hp: (16 + 5.2 * lv ** 1.25) * k.hpK,
    atk: (3 + 1.15 * lv) * k.atkK,
    exp: (0.25 - 0.0028 * lv) * big, // 이기면 얻는 경험치(레벨의 몇 배인지)
    coin: Math.round((rint(3, 6) + 1.2 * lv) * big),
  };
}

// ───────── 구역 ─────────
export const ZONES = [
  { name: '객잔 앞길', foes: ['mong', 'mong', 'nat'], lv: [1, 4] },
  { name: '깊은 대숲', foes: ['nat', 'chang', 'chang', 'deok'], lv: [5, 11] },
  { name: '귀면방 산채', foes: ['chang', 'deok', 'kal', 'kal'], lv: [12, 19] },
];
export const zoneNow = () => clamp(S.beaten - 1, 0, 2); // 지금 나다닐 수 있는 가장 먼 구역

// ───────── 고수(대결 상대) ─────────
// moves: clip은 figure 동작, winds는 앞선 타격에서 다음 타격까지 걸리는 초, dmg는 atk에 곱하는 값. prize: 이기면 주는 것. gear는 [칸, 등급], mu는 전수받는 필살기
export const MASTERS = [
  {
    name: '귀면방 졸개', nick: '', lv: 1, hp: 92, atk: 9,
    fig: { robe: '#7a4a35', robe2: '#4f2d1f', sash: '#2e1a11', hat: 'dugeon', hatColor: '#3b2418', mask: 'wood', weapon: 'club', size: 1.04, bulk: 1.12, short: true },
    moves: [
      { clip: 'overhead', winds: [1.05], dmg: [1] },
      { clip: 'slashR', winds: [0.95], dmg: [0.9] },
    ],
    intro: '거기 서라! 이 길을 지나려면 통행세를 내야지.', half: '이놈, 보통이 아니구나!', win: '두고 보자! 형님들이 가만두지 않을 거다!', lose: '돌아가라. 이 길은 못 지나간다.',
    prize: { nick: '강호초출', gear: ['sword', 2] },
  },
  {
    name: '막도', nick: '쌍겸귀', lv: 4, hp: 560, atk: 17,
    fig: { robe: '#4d5b3e', robe2: '#c7502e', sash: '#23291b', hat: 'none', mask: 'fox', weapon: 'sickles', size: 1.05, bulk: 0.86, cape: 'straw' },
    moves: [
      { clip: ['slashR', 'slashL'], winds: [0.88, 0.46], dmg: [0.75, 0.75] },
      { clip: ['spin'], winds: [1.0], dmg: [1.3] },
      { clip: ['slashR', 'slashL', 'slashR'], winds: [0.8, 0.4, 0.4], dmg: [0.55, 0.55, 0.7] },
    ],
    intro: '졸개들을 쓰러뜨린 놈이 너냐? 대숲을 지나갈 생각은 버려라.', half: '내 쌍겸을 버텨 내다니!', win: '졌다... 이 발도술은 네가 가져라.', lose: '고작 이 정도냐. 더 수련하고 와라.',
    prize: { nick: '죽림검', mu: 'bal', gear: ['robe', 2] },
  },
  {
    name: '우공', nick: '철퇴역사', lv: 11, hp: 1850, atk: 40,
    fig: { robe: '#7b3f2c', robe2: '#d0a25a', sash: '#2b1710', hat: 'none', mask: 'ox', weapon: 'maul', size: 1.24, bulk: 1.55, short: true },
    moves: [
      { clip: ['overhead'], winds: [1.25], dmg: [1.55] },
      { clip: ['spin', 'overhead'], winds: [1.05, 0.72], dmg: [0.95, 1.1] },
      { clip: ['overhead'], winds: [1.85], dmg: [2.0] },
    ],
    intro: '이 다리를 건너려면 나부터 쓰러뜨려야 할 걸세.', half: '허허, 내가 밀리다니!', win: '내가 졌네. 내가 익힌 암기술을 자네에게 전수하지.', lose: '아직 멀었군. 힘을 더 기르고 오게.',
    prize: { nick: '철벽검', mu: 'mancheon', gear: ['hat', 3] },
  },
  {
    name: '곽산', nick: '귀면방주', lv: 19, hp: 5200, atk: 82,
    fig: { robe: '#2b2730', robe2: '#b8862f', sash: '#8c2a20', hat: 'none', mask: 'tiger', weapon: 'dao', size: 1.2, bulk: 1.25, cape: 'tiger' },
    moves: [
      { clip: ['slashR', 'slashL', 'overhead'], winds: [0.78, 0.38, 0.58], dmg: [0.6, 0.6, 1] },
      { clip: ['thrust'], winds: [0.7], dmg: [1.15] },
      { clip: ['overhead'], winds: [1.45], dmg: [1.9] },
      { clip: ['slashR', 'slashL', 'slashR', 'spin'], winds: [0.8, 0.34, 0.34, 0.62], dmg: [0.45, 0.45, 0.45, 1] },
    ],
    intro: '내 부하들을 쓰러뜨린 게 네놈이냐. 그 실력, 직접 확인해 주마.', half: '이제야 몸이 좀 풀리는군.', win: '내가... 지다니. 네놈의 이름을 기억해 두마.', lose: '실력이 부족하구나. 다시 덤벼라.',
    prize: { nick: '일도양단', gear: ['sword', 4] },
  },
];
export const masterTitle = (m) => (m.nick ? `${m.nick} ${m.name}` : m.name);

// ───────── 떠돌이 고수: 들판에 서 있다가 누르면 대결해요. 이기면 장비와 스킬 포인트를 줘요. call: 지나갈 때 거는 말 ─────────
const RIVALS = [
  { name: '만복', call: '거기, 잠깐 서 보게.', nick: '현상금 사냥꾼', fig: { robe: '#8b6f47', robe2: '#5a4327', sash: '#3a5a4a', hat: 'dugeon', hatColor: '#6b5636', mask: 'pale', weapon: 'club', size: 1, bulk: 1.2, cape: 'straw', short: true },
    moves: [{ clip: ['overhead'], winds: [1.1], dmg: [1.3] }, { clip: ['slashR', 'slashL'], winds: [0.86, 0.5], dmg: [0.7, 0.7] }],
    intro: '네 목에 현상금이 걸렸더군. 미안하지만 잡아가야겠네.', half: '듣던 것보다 빠르구먼!', win: '내가 졌네. 이건 자네가 가져가게.', lose: '현상금은 내가 받아 가겠네.' },
  { name: '홍랑', call: '거기 검객, 이리 와 봐.', nick: '홍의검객', fig: { robe: '#a8342c', robe2: '#2c2024', sash: '#e0c68a', hat: 'none', mask: 'fox', weapon: 'sword', size: 0.98, bulk: 0.82, wide: true },
    moves: [{ clip: ['slashL', 'slashR'], winds: [0.76, 0.36], dmg: [0.65, 0.65] }, { clip: ['thrust'], winds: [0.72], dmg: [1.05] }, { clip: ['slashR', 'spin'], winds: [0.8, 0.56], dmg: [0.6, 0.9] }],
    intro: '네가 소문의 그 검객이구나. 한 수 겨뤄 볼까?', half: '제법이네.', win: '내가 졌어. 이건 네가 가져.', lose: '실망이네. 더 강해져서 와.' },
  { name: '돌쇠', call: '거기, 힘 좀 쓰나?', nick: '괴력장사', fig: { robe: '#8c5a35', robe2: '#d8b77a', sash: '#b5402f', hat: 'topknot', mask: 'ox', weapon: 'maul', size: 1.18, bulk: 1.55, short: true },
    moves: [{ clip: ['overhead'], winds: [1.3], dmg: [1.6] }, { clip: ['spin'], winds: [1.05], dmg: [1.25] }, { clip: ['overhead'], winds: [1.75], dmg: [1.8] }],
    intro: '힘으로 나를 이긴 놈은 아직 없다. 덤벼라!', half: '이놈, 힘이 장사구나!', win: '내가 힘에서 밀리다니! 이건 네가 가져라.', lose: '힘부터 더 기르고 와라!' },
  { name: '서문 도령', call: '한 수 청해도 되겠소?', nick: '백면서생', fig: { robe: '#d9d3c2', robe2: '#4a6076', sash: '#4a6076', hat: 'silk', hatColor: '#31435a', hatColor2: '#c9b27a', mask: 'pale', weapon: 'sword', size: 1.02, bulk: 0.84, wide: true },
    moves: [{ clip: ['thrust'], winds: [0.95], dmg: [1.1] }, { clip: ['slashR', 'slashL', 'thrust'], winds: [0.9, 0.5, 0.62], dmg: [0.5, 0.5, 0.8] }],
    intro: '소문은 들었소. 한 수 가르쳐 주시오.', half: '과연 대단하시오!', win: '내가 졌소. 이것을 받으시오.', lose: '좋은 승부였소. 다음에 또 겨룹시다.' },
  { name: '연이', call: '내 창 한번 받아 볼래?', nick: '장창수', fig: { robe: '#3f6f6a', robe2: '#24403e', sash: '#e6b45a', hat: 'topknot', mask: 'red', weapon: 'spear', size: 1, bulk: 0.86 },
    moves: [{ clip: ['thrust', 'thrust'], winds: [0.78, 0.42], dmg: [0.7, 0.7] }, { clip: ['spin'], winds: [0.92], dmg: [1.15] }, { clip: ['thrust', 'overhead'], winds: [0.76, 0.66], dmg: [0.6, 0.95] }],
    intro: '내 창을 피한 사람은 아직 없어. 간다!', half: '내 창을 버텼어?', win: '졌다, 졌어. 자, 받아.', lose: '아직 멀었어. 다음에 또 와!' },
  { name: '막손', call: '그 칼, 좀 보여 다오.', nick: '대장장이', fig: { robe: '#4b4650', robe2: '#a5632c', sash: '#2b2220', hat: 'dugeon', hatColor: '#2e2a30', mask: 'ghost', weapon: 'dao', size: 1.1, bulk: 1.25, short: true },
    moves: [{ clip: ['slashR', 'overhead'], winds: [0.92, 0.7], dmg: [0.75, 1] }, { clip: ['slashL'], winds: [0.88], dmg: [1.1] }, { clip: ['spin', 'slashR'], winds: [0.98, 0.5], dmg: [0.8, 0.8] }],
    intro: '내가 직접 만든 칼이다. 네 칼이 버티는지 보자!', half: '내 칼에 이가 나가다니!', win: '훌륭한 솜씨다. 내가 만든 물건을 주마.', lose: '칼부터 손보고 오너라!' },
];
let lastRival = -1;
// 지금 레벨에 맞는 떠돌이 하나. MASTERS와 똑같은 모양이고 rival이 참이에요. 장비는 가장 약한 칸의 것을 줘요
export function nextRival() {
  let k = rint(0, RIVALS.length - 1); if (k === lastRival) k = (k + 1) % RIVALS.length; lastRival = k;
  const lv = Math.max(2, level() + rint(-1, 1)), slot = SLOT_IDS.slice().sort((a, b) => S.gear[a].p - S.gear[b].p)[0];
  return { ...RIVALS[k], lv, hp: Math.round(0.6 * (60 + 100 * lv + 9 * lv * lv)), atk: Math.round(0.85 * (6 + 2.6 * lv + 0.075 * lv * lv)), rival: true, prize: { gear: [slot, rollGrade(2)], pt: 1, coin: 30 + 14 * lv, exp: 0.5 } };
}

// 스킬을 고르기 전에 보여 주는 동안 맞아 주는 상대. hp와 atk는 duel.js가 주인공 세기에 맞춰 정해요
export const PARTNER = { name: '수련 상대', nick: '', lv: 1, hp: 100, atk: 5, show: true, redo: false, at: null, intro: '', half: '', win: '', lose: '', prize: {},
  fig: { robe: '#a08a63', robe2: '#6d5a3c', sash: '#4a3b26', hat: 'topknot', mask: 'wood', weapon: 'club', size: 1.02, bulk: 1.05, short: true },
  moves: [{ clip: ['slashR', 'overhead'], winds: [0.9, 0.62], dmg: [0.7, 1] }] };

// ───────── 얻는 것 ─────────
export const expNeed = (L = level()) => Math.round(30 * L ** 1.45); // 다음 레벨까지 드는 경험치
export const expNow = () => Math.floor((S.lv - level()) * expNeed() + 1e-6);
export function gainExp(y) { const a = level(), exp = Math.max(1, Math.round(y * expNeed(a))); S.lv += y; return { exp, up: level() - a }; }
export function gainCoin(n) { n = Math.round(n); S.coin += n; return n; }
function rollGrade(min = 0) { let r = rnd(ODDS.slice(min).reduce((a, b) => a + b, 0)); for (let g = min; g < ODDS.length; g++) if ((r -= ODDS[g]) <= 0) return g; return min; }
const sellOf = (g, p) => Math.round(8 * (g + 1) * (1 + 0.25 * p));
// 더 세면 바로 갈아입고, 아니면 저절로 팔아요. 돌려주는 값: { slot, g, t: 모습 번호, name, better, up: 오른 전투력, coin: 판 값 }
export function giveGear(slot, lv, g, k = rnd(0.9, 1.1)) {
  const p = (lv + 0.5) * GRADE[g].k * k, now = S.gear[slot], r = { slot, g, t: tierOf(p), name: gearName(slot, p), better: p > now.p, up: 0, coin: 0 };
  if (!r.better) { r.coin = gainCoin(sellOf(g, p)); return r; }
  const was = power(); if (now.p > 0) gainCoin(sellOf(now.g, now.p)); now.p = p; now.g = g; r.up = power() - was; return r;
}
let dry = 0; // 장비가 안 나온 마리 수. 오래 안 나오면 꼭 나와요
export function rollDrop(lv, chanceOf = 0.2, min = 0) {
  if (!chance(++dry > 6 ? 1 : chanceOf)) return null;
  dry = 0; return giveGear(pick(SLOT_IDS), lv, rollGrade(min));
}
// 대결에서 이긴 상을 다 주고 무엇을 받았는지 돌려줘요
export function givePrize(D) {
  const p = D.prize, r = { nick: null, mu: null, gear: null, pt: 0, coin: 0, exp: 0, from: level(), to: 0 };
  if (p.nick) { S.nick = p.nick; r.nick = p.nick; }
  if (p.mu && lvOf(p.mu) < 1) { learn(p.mu); wear(p.mu); r.mu = p.mu; } // 전수받은 필살기는 바로 끼워요
  if (p.gear) r.gear = giveGear(p.gear[0], D.lv, p.gear[1], 1.05);
  if (p.pt) { S.bonus += p.pt; r.pt = p.pt; }
  if (p.coin) r.coin = gainCoin(p.coin);
  r.exp = gainExp(p.exp || 1).exp; r.to = level(); return r;
}
// 앱을 꺼 둔 동안 쌓인 것. 열두 시간까지. 1분이 안 되면 null
export function offline(ms) {
  const h = Math.min(12, ms / 3600000); if (h < 1 / 60 || S.beaten < 1) return null;
  const z = zoneNow(), from = level(), lv0 = S.lv, e = gainExp(0.8 * Math.sqrt(h) * (1 + 0.3 * z)), coin0 = S.coin, gear = []; S.masks += Math.round(h * 46);
  gainCoin(h * 90 * (1 + z) * rnd(0.9, 1.1));
  for (let k = 0; k < Math.min(3, Math.floor(h * 1.5)); k++) { const d = giveGear(pick(SLOT_IDS), rint(ZONES[z].lv[0], ZONES[z].lv[1]), rollGrade()); if (d.better) gear.push(d); }
  return { hours: h, exp: e.exp, lv0, from, to: level(), coin: S.coin - coin0, gear };
}

// ───────── 네 번째 시안까지의 기록을 지금 규칙으로 옮겨요. 배운 것과 강화한 것은 하나도 잃지 않아요 ─────────
export function upgrade(d) {
  const G = [0, 0, 1, 1, 2, 3, 4], K = [0, 2.6, 5.3, 8.7, 13.2, 19.4, 28.5], of = (o, k) => clamp(Math.floor((o && o[k]) || 0), 0, 99); let left = 0;
  for (const s of SLOT_IDS) { const o = d.gear && d.gear[s], i = Math.min(6, of(o, 'i')); S.gear[s] = { g: G[i], p: K[i], up: Math.min(UP_MAX, of(o, 'up')) }; }
  for (const id of MU_IDS) { const m = d.mu && d.mu[id]; left += of(m, 'p'); S.mu[id] = { l: Math.min(MU_MAX, of(m, 'l')) }; }
  for (const id of ['dokchim', 'ungi', 'tonap', 'yeon']) learn(id);
  for (const it of Array.isArray(d.bag) ? d.bag : []) S.coin += sellOf(G[Math.min(6, of(it, 'i'))], K[Math.min(6, of(it, 'i'))]);
  S.bonus = Math.max(0, spent() - (level() - 1)) + Math.ceil(left / 4);
  S.nick = { '이름 없는 검객': '무명검객', '공짜손님': '강호초출', '대숲검': '죽림검' }[S.nick] || S.nick;
}
