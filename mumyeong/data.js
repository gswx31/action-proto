// 무명검객 숫자 표: 장비, 졸개, 보스, 스테이지, 셈식. 스킬과 직업은 mu.js에 있어요. 숫자는 전부 어림이고 해 본 말로 고쳐요.
// 파밍은 한 줄이에요: 사냥하면 경험치와 은자와 장비가 나오고, 더 센 장비는 바로 갈아입고 나머지는 저절로 은자가 돼요.
import { S, level, full, capped, JOB_LV, JOB_MAX, rint, rnd, chance, pick, clamp } from './core.js';

// ───────── 장비 ─────────
// 세기(p)는 (떨군 적의 레벨 + 0.5) × 등급의 k. 레벨은 전직까지 더한 수(1~90)예요. 모습과 이름은 세기를 따라가서, 갈아입을수록 늘 더 좋아 보여요. 등급은 색으로 보여요
export const GRADE = [
  { name: '일반', color: '#c9bfa8', k: 1 },
  { name: '고급', color: '#9ccf83', k: 1.3 },
  { name: '희귀', color: '#8dbcf0', k: 1.7 },
  { name: '영웅', color: '#c79bf0', k: 2.2 },
  { name: '전설', color: '#ffb84a', k: 3 },
];
const ODDS = [50, 30, 14, 5, 1]; // 등급이 나오는 몫
const TIER = [0, 0.1, 10, 26, 52, 88, 130]; // 세기가 이만큼이면 그 번째 모습
const SWORDS = [
  { name: '낡은 철검', look: { blade: '#8d9194', guard: '#4b3a28', grip: '#2e261e', len: 0.78, wide: 0.034, glow: null } },
  { name: '철검', look: { blade: '#a9aeb2', guard: '#5a4630', grip: '#3a2a1c', len: 0.84, wide: 0.036, glow: null } },
  { name: '강철검', look: { blade: '#cfd5da', guard: '#7a5a2c', grip: '#5a2a1e', len: 0.9, wide: 0.038, glow: null } },
  { name: '청강검', look: { blade: '#a8c8ee', guard: '#39506e', grip: '#1f2b3d', len: 0.94, wide: 0.038, glow: '#5f93e0' } },
  { name: '뇌전검', look: { blade: '#e9dcff', guard: '#3d3552', grip: '#241d33', len: 0.97, wide: 0.042, glow: '#a184ff' } },
  { name: '한빙검', look: { blade: '#dff6ff', guard: '#5b7f92', grip: '#26414f', len: 1.0, wide: 0.042, glow: '#8fe0ff' } },
  { name: '백호검', look: { blade: '#fff1cf', guard: '#c9962f', grip: '#6b2a16', len: 1.04, wide: 0.05, glow: '#ffbe4a' } },
];
// 독은 손에 끼는 권갑, 암기는 비도예요. 전직으로 캐릭터를 바꿔도 세기는 그대로고 이름과 모양만 바뀌어요
const CLAWS = [
  { name: '낡은 장갑', look: { blade: '#8a8f8a', guard: '#4b3a28', grip: '#2e261e', len: 0.78, wide: 0.034, glow: null } },
  { name: '가죽 권갑', look: { blade: '#a2ab9c', guard: '#5b4a2c', grip: '#3a2f1c', len: 0.84, wide: 0.036, glow: null } },
  { name: '강철 권갑', look: { blade: '#c6d2c4', guard: '#4f5f3c', grip: '#2c3a22', len: 0.9, wide: 0.038, glow: null } },
  { name: '청동 권갑', look: { blade: '#9fd0a4', guard: '#3d5f42', grip: '#1f3324', len: 0.94, wide: 0.038, glow: '#5fae6a' } },
  { name: '맹독 권갑', look: { blade: '#d6f0a4', guard: '#43603a', grip: '#22301c', len: 0.97, wide: 0.042, glow: '#8fd05a' } },
  { name: '독사 권갑', look: { blade: '#c4f7d2', guard: '#2f6a52', grip: '#173a2c', len: 1.0, wide: 0.042, glow: '#5fe08a' } },
  { name: '흑룡 권갑', look: { blade: '#ead8ff', guard: '#5a2f86', grip: '#241433', len: 1.04, wide: 0.05, glow: '#b27bf0' } },
];
const DAGGERS = [
  { name: '낡은 비도', look: { blade: '#918d88', guard: '#4b3a28', grip: '#2e261e', len: 0.78, wide: 0.034, glow: null } },
  { name: '철비도', look: { blade: '#aeb0b2', guard: '#5a4630', grip: '#3a221c', len: 0.84, wide: 0.036, glow: null } },
  { name: '강철 비도', look: { blade: '#d2d5da', guard: '#6e3a2c', grip: '#4a1f1a', len: 0.9, wide: 0.038, glow: null } },
  { name: '은비도', look: { blade: '#e6edf5', guard: '#5b6b80', grip: '#2a2f3d', len: 0.94, wide: 0.038, glow: '#9fb4d0' } },
  { name: '혈랑 비도', look: { blade: '#ffd2c4', guard: '#6b1f1b', grip: '#2c1212', len: 0.97, wide: 0.042, glow: '#ff6a4a' } },
  { name: '유성 비도', look: { blade: '#fff2c8', guard: '#8c6a2a', grip: '#3a2a18', len: 1.0, wide: 0.042, glow: '#ffcf6b' } },
  { name: '금룡 비도', look: { blade: '#ffe39a', guard: '#c9962f', grip: '#5b1f16', len: 1.04, wide: 0.05, glow: '#ffa92a' } },
];
const ARMS = { sword: SWORDS, poison: CLAWS, dart: DAGGERS }, KIND = { sword: 'sword', poison: 'claw', dart: 'daggers' };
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
const UNIT = { sword: 1.5, robe: 6.3, hat: 0.5 }, STEP = { sword: 1.6, robe: 7, hat: 0.8 }; // 세기 1과 강화 한 번이 그 칸에서 얼마인지
export const tierOf = (p) => { let i = 0; for (let k = 0; k < TIER.length; k++) if (p >= TIER[k] - 1e-6) i = k; return i; };
// 옷 색은 캐릭터를 따라가고, 전직할수록 화려해져요. 모양(망토, 깃)은 방어구를 따라가요
const COAT = {
  sword: [{ robe: '#3f64a0', robe2: '#22385c', sash: '#e6d6ae' }, { robe: '#dfe5ee', robe2: '#2f62a8', sash: '#2f62a8', cloak: '#2f62a8' }, { robe: '#1d2740', robe2: '#c9a24a', sash: '#d9a63f', cloak: '#2f62a8', trim: '#e3b04b', pads: '#d9a63f' }],
  poison: [{ robe: '#4f7d3c', robe2: '#2c4a25', sash: '#d8c98a' }, { robe: '#2c3a2a', robe2: '#6fae3f', sash: '#9ad05f', cloak: '#3f7a35' }, { robe: '#1f2a22', robe2: '#7d3fae', sash: '#a6d977', cloak: '#5a2f86', trim: '#a6d977', pads: '#6fae3f' }],
  dart: [{ robe: '#3a3440', robe2: '#221e28', sash: '#b5402f' }, { robe: '#2b2733', robe2: '#8c2f26', sash: '#d0a25a', cloak: '#8c2f26' }, { robe: '#17151d', robe2: '#b5822c', sash: '#e3b04b', cloak: '#6b1f1b', trim: '#e3b04b', pads: '#b5822c' }],
};
const rowOf = (slot, way = S.way) => (slot === 'sword' ? ARMS[way] || SWORDS : SLOTS[slot]);
export const lookOf = (slot) => { // sword에는 kind가 붙어요: sword 검, claw 권갑, daggers 비도
  const look = rowOf(slot)[tierOf(S.gear[slot].p)].look; if (slot === 'sword') return { ...look, kind: KIND[S.way] || 'sword' };
  return slot === 'robe' && COAT[S.way] ? { ...look, ...COAT[S.way][S.job] } : look;
};
export const classLook = (id, job) => ({ sword: { ...ARMS[id][[2, 4, 6][job]].look, kind: KIND[id] }, robe: { ...ROBES[2].look, ...COAT[id][job] }, hat: HATS[job > 1 ? 6 : { sword: 2, poison: 4, dart: 3 }[id]].look }); // 캐릭터 고르는 화면에 서 있는 모습
const baseName = (slot, p, way) => rowOf(slot, way)[tierOf(p)].name;
export const gearName = (slot, g = S.gear[slot], way = S.way) => (g.b ? `${STAGES[g.b - 1].boss.name}의 ${baseName(slot, g.p, way)}` : baseName(slot, g.p, way)); // 보스 장비에는 보스의 이름이 붙어요. 무기 이름은 캐릭터를 따라가요
const gearPower = (slot, g) => g.p * UNIT[slot] * (1 + 0.12 * g.up) + g.up * STEP[slot];
// 세트: 세 칸이 모두 같은 지역 보스의 장비면 공격력과 체력이 올라요
export const SET_K = 0.15;
export const setCount = (z, gear = S.gear) => SLOT_IDS.filter((s) => gear[s].b && Math.floor((gear[s].b - 1) / 3) === z).length;
const setOn = (gear) => [0, 1, 2].some((z) => setCount(z, gear) === 3);

// 강화. 횟수는 칸에 남아서 장비를 갈아입어도 잃지 않아요
export const UP_MAX = 20;
export const upCost = (slot) => Math.round(36 * 1.5 ** S.gear[slot].up);
export const canUpGear = (slot) => S.gear[slot].up < UP_MAX && S.coin >= upCost(slot);
export function upGear(slot) { if (!canUpGear(slot)) return false; S.coin -= upCost(slot); S.gear[slot].up++; return true; }

// ───────── 능력치 ─────────
const JOB_K = [1, 1.25, 1.6]; // 전직마다 오르는 공격력과 체력
export function heroStats(gear = S.gear, job = S.job, L = full()) {
  const k = JOB_K[job] * (setOn(gear) ? 1 + SET_K : 1);
  return {
    atk: (10 + gearPower('sword', gear.sword)) * (1 + 0.1 * L) * k,
    hp: (100 + gearPower('robe', gear.robe)) * (1 + 0.09 * L) * k,
    gi: 1 + gearPower('hat', gear.hat) / 100, // 스킬과 필살기와 중독에 곱해요
  };
}
export const jobStats = () => heroStats(S.gear, S.job + 1, (S.job + 1) * JOB_LV + 1); // 지금 전직하면 되는 능력치
// 제때 장비를 맞춘 주인공의 공격력과 체력 어림. 적의 세기는 모두 여기에 맞춰요
const aimAtk = (L) => 10 + 5 * L + 0.5 * L * L + 0.0035 * L ** 3, aimHp = (L) => 90 + 22 * L + 2.2 * L * L + 0.01 * L ** 3;
const ZONE_K = [1, 1.2, 1.5], ZONE_HP = [1, 1.25, 2.2]; // 전직으로 오르는 만큼을 조금 덜 따라가요. 그래서 전직하면 수월해져요
const PACE = [1, 0.7, 0.5]; // 전직할수록 레벨이 천천히 올라요
export function power(gear = S.gear) { // 전투력. 레벨과 장비와 스킬을 숫자 하나로
  const h = heroStats(gear); return Math.round(h.atk * (3 + 3 * h.gi) + h.hp * 0.8 + 12 * S.sk.reduce((n, l) => n + l, 0));
}

// ───────── 졸개 ─────────
// fig: figure.js의 makeFigure에 그대로 넘겨요. hpK, atkK: 지역 기준에 곱하는 값
// 스테이지마다 두 종류씩이에요. 앞길은 흙색 산적, 대숲은 도롱이를 걸친 초록 도적, 산채는 검붉은 귀면방이라 어디인지 한눈에 보여요
export const FOES = {
  mong: { name: '산적 졸개', hpK: 1, atkK: 1, fig: { robe: '#7a6448', robe2: '#54432f', sash: '#3b2f22', hat: 'dugeon', hatColor: '#4a3b2a', mask: 'wood', weapon: 'club', size: 0.95, short: true } },
  nat: { name: '산적 낫잡이', hpK: 0.85, atkK: 1.15, fig: { robe: '#5d6b4c', robe2: '#3f4a34', sash: '#2f3526', hat: 'dugeon', hatColor: '#39432d', mask: 'pale', weapon: 'sickle', size: 0.93, bulk: 0.9, short: true } },
  geom: { name: '산적 칼잡이', hpK: 1.05, atkK: 1.1, fig: { robe: '#8a4f33', robe2: '#55301f', sash: '#2e1c13', hat: 'topknot', mask: 'wood', weapon: 'dao', size: 0.98, bulk: 1.05, short: true } },
  hunt: { name: '산적 사냥꾼', hpK: 0.95, atkK: 1.15, fig: { robe: '#a08a5c', robe2: '#6b5836', sash: '#3f3320', hat: 'satgat', hatColor: '#b0925a', hatColor2: '#7d6338', mask: 'pale', weapon: 'spear', size: 0.97, bulk: 0.92, short: true } },
  deok: { name: '산적 장사', hpK: 2, atkK: 1.35, fig: { robe: '#8a5a3c', robe2: '#5b3823', sash: '#352013', hat: 'none', mask: 'ox', weapon: 'club', size: 1.16, bulk: 1.5, short: true } },
  ssang: { name: '산적 쌍낫꾼', hpK: 0.95, atkK: 1.25, fig: { robe: '#6e4a5a', robe2: '#c7703e', sash: '#33222a', hat: 'dugeon', hatColor: '#4a2f3a', mask: 'fox', weapon: 'sickles', size: 0.97, bulk: 0.88, short: true } },
  juk: { name: '대숲 도적', hpK: 1, atkK: 1.05, fig: { robe: '#4c6b45', robe2: '#2f452c', sash: '#c2a565', hat: 'satgat', hatColor: '#9aa05a', hatColor2: '#6a7038', mask: 'wood', weapon: 'sickle', size: 1, cape: 'straw', short: true } },
  chang: { name: '대숲 창잡이', hpK: 1.1, atkK: 1.1, fig: { robe: '#3f6f5a', robe2: '#254236', sash: '#d8c98a', hat: 'dugeon', hatColor: '#2c4a3a', mask: 'red', weapon: 'spear', size: 1.02, short: true } },
  veil: { name: '대숲 검객', hpK: 1.05, atkK: 1.25, fig: { robe: '#2f4a4a', robe2: '#1d2f30', sash: '#8fd6b4', hat: 'veil', hatColor: '#2b3a34', hatColor2: '#16201c', mask: 'fox', weapon: 'sword', size: 1.02, bulk: 0.84, wide: true } },
  dok: { name: '대숲 독술사', hpK: 0.9, atkK: 1.3, fig: { robe: '#6b7f3a', robe2: '#5a3a78', sash: '#c7e08a', hat: 'silk', hatColor: '#4a3566', hatColor2: '#b6d86a', mask: 'pale', weapon: 'none', size: 0.98, bulk: 0.86, wide: true } },
  maul: { name: '대숲 철퇴꾼', hpK: 2, atkK: 1.35, fig: { robe: '#5a6b3a', robe2: '#3a4526', sash: '#2a2f1a', hat: 'none', mask: 'ox', weapon: 'maul', size: 1.18, bulk: 1.5, short: true } },
  jang: { name: '대숲 장창수', hpK: 1.2, atkK: 1.2, fig: { robe: '#2f6b6a', robe2: '#1f4342', sash: '#e6b45a', hat: 'topknot', mask: 'red', weapon: 'spear', size: 1.08, bulk: 0.98, cape: 'straw' } },
  musa: { name: '귀면방 무사', hpK: 1.2, atkK: 1.2, fig: { robe: '#46343f', robe2: '#a03328', sash: '#2a1c22', hat: 'dugeon', hatColor: '#7d2a22', mask: 'ghost', weapon: 'dao', size: 1.05, bulk: 1.1, short: true } },
  pasu: { name: '귀면방 파수꾼', hpK: 1.15, atkK: 1.25, fig: { robe: '#33363f', robe2: '#6b2420', sash: '#a03328', hat: 'satgat', hatColor: '#3a3036', hatColor2: '#1f1a1e', mask: 'ghost', weapon: 'spear', size: 1.06, short: true } },
  kal: { name: '귀면방 호위', hpK: 1.35, atkK: 1.3, fig: { robe: '#3a3740', robe2: '#7d2a22', sash: '#d0a25a', hat: 'topknot', mask: 'red', weapon: 'dao', size: 1.1, bulk: 1.2 } },
  jagaek: { name: '귀면방 자객', hpK: 0.95, atkK: 1.4, fig: { robe: '#1f1c24', robe2: '#3a3044', sash: '#c0392b', hat: 'veil', hatColor: '#19171d', hatColor2: '#0e0d11', mask: 'pale', weapon: 'sickles', size: 0.98, bulk: 0.84, short: true } },
  jangsu: { name: '귀면방 장수', hpK: 2.1, atkK: 1.4, fig: { robe: '#5b1f1b', robe2: '#c9962f', sash: '#241214', hat: 'none', mask: 'ox', weapon: 'maul', size: 1.24, bulk: 1.5, cape: 'tiger', short: true } },
  chinwi: { name: '귀면방 친위대', hpK: 1.3, atkK: 1.35, fig: { robe: '#241f2c', robe2: '#b8862f', sash: '#8c2a20', hat: 'crown', hatColor: '#c9962f', hatColor2: '#7d5a1c', mask: 'ghost', weapon: 'sword', size: 1.1, bulk: 1.08, wide: true } },
};
export const FOE_SAY = ['거기 서라!', '통행세를 내라!', '저놈이다!', '또 네놈이냐!', '가진 것을 내놔라!', '이 길은 못 지나간다!', '덤벼라!'];
export const FOE_CRY = ['내 가면!', '두고 보자!', '크윽!', '졌다!', '이럴 수가!', '물러가자!', '형님께 알려라!'];
export function foeStats(kind, lv, zone) { // lv는 그 지역 안의 레벨(1~30)
  const k = FOES[kind], big = Math.sqrt(k.hpK), L = zone * JOB_LV + lv;
  return {
    hp: aimAtk(L) * (1.4 + 0.055 * L) * ZONE_HP[zone] * k.hpK,
    atk: (aimHp(L) / 30) * ZONE_K[zone] * k.atkK,
    exp: (0.3 / (1 + 0.07 * (lv - 1))) * PACE[zone] * big, // 이기면 얻는 경험치(레벨의 몇 배인지)
    coin: Math.round((rint(3, 6) + 1.2 * L) * big),
  };
}
export function expGap(L) { // 나보다 약한 적은 경험치를 덜 주고, 센 적은 더 줘요. L은 전직까지 더한 레벨
  const g = L - full(); return g >= 0 ? Math.min(1.5, 1 + 0.12 * g) : Math.max(0.03, 0.75 ** Math.max(0, -g - 2)); // 두 레벨 아래까지는 그대로
}

// ───────── 지역 ─────────
export const ZONES = [
  { name: '객잔 앞길', short: '앞길', foes: ['mong', 'mong', 'nat'] },
  { name: '깊은 대숲', short: '대숲', foes: ['juk', 'chang', 'veil', 'maul'] },
  { name: '귀면방 산채', short: '산채', foes: ['musa', 'pasu', 'kal', 'jangsu'] },
];

// ───────── 고수 ─────────
// 첫 졸개는 객잔 앞을 막은 상대고, 나머지 셋은 지역마다 마지막 스테이지의 보스예요. 보스의 레벨과 체력과 공격력은 아래 STAGES가 정해요
// moves: clip은 figure 동작, winds는 앞선 타격에서 다음 타격까지 걸리는 초, dmg는 atk에 곱하는 값. size: 자리의 크기, many: 내려치는 자리 수, fan: 찌르는 갈래 수, from: 이 거리부터 써요(m)
// sign: 체력이 절반이 되면 바로 쓰는 큰 기술(그 뒤로는 섞어 써요). run: 쫓아오는 빠르기, every: 보통 공격 간격(초), arm: 보통 공격이 닿는 거리(m). nick: 처음 이기면 받는 칭호는 title에 있어요
export const MASTERS = [
  {
    name: '귀면방 졸개', nick: '', lv: 1, hp: 170, atk: 7,
    fig: { robe: '#7a4a35', robe2: '#4f2d1f', sash: '#2e1a11', hat: 'dugeon', hatColor: '#3b2418', mask: 'wood', weapon: 'club', size: 1.04, bulk: 1.12, short: true },
    moves: [
      { clip: 'overhead', winds: [1.05], dmg: [1] },
      { clip: 'slashR', winds: [0.95], dmg: [0.9] },
    ],
    intro: '거기 서라! 이 길을 지나려면 통행세를 내야지.', half: '이놈, 보통이 아니구나!', win: '두고 보자! 형님들이 가만두지 않을 거다!', lose: '돌아가라. 이 길은 못 지나간다.',
    title: '강호초출',
  },
  {
    name: '막도', nick: '쌍겸귀',
    fig: { robe: '#4d5b3e', robe2: '#c7502e', sash: '#23291b', hat: 'none', mask: 'fox', weapon: 'sickles', size: 1.05, bulk: 0.86, cape: 'straw' },
    moves: [
      { clip: ['slashR', 'slashL'], winds: [0.88, 0.46], dmg: [0.75, 0.75] },
      { clip: ['spin'], winds: [1.0], dmg: [1.3] },
      { clip: ['slashR', 'slashL', 'slashR'], winds: [0.8, 0.4, 0.4], dmg: [0.55, 0.55, 0.7] },
    ],
    sign: { clip: ['thrust', 'thrust', 'thrust'], winds: [0.95, 0.6, 0.6], dmg: [0.8, 0.8, 1], size: 1.5, from: 7 }, run: 4.1, every: 0.9,
    intro: '졸개들을 쓰러뜨린 놈이 너냐? 대숲을 지나갈 생각은 버려라.', half: '내 쌍겸을 버텨 내다니!', win: '졌다... 내 칼은 네가 가져라.', lose: '고작 이 정도냐. 더 수련하고 와라.',
    title: '죽림검',
  },
  {
    name: '우공', nick: '철퇴역사',
    fig: { robe: '#7b3f2c', robe2: '#d0a25a', sash: '#2b1710', hat: 'none', mask: 'ox', weapon: 'maul', size: 1.24, bulk: 1.55, short: true },
    moves: [
      { clip: ['overhead'], winds: [1.3], dmg: [1.4], many: 3, from: 5 },
      { clip: ['spin', 'overhead'], winds: [1.05, 0.72], dmg: [0.95, 1.1] },
      { clip: ['overhead'], winds: [1.85], dmg: [2.0], size: 1.6 },
    ],
    sign: { clip: ['spin', 'overhead'], winds: [1.45, 0.95], dmg: [1.6, 1.2], size: 1.35, many: 4 }, run: 2.9, every: 1.6,
    intro: '이 다리를 건너려면 나부터 쓰러뜨려야 할 걸세.', half: '허허, 내가 밀리다니!', win: '내가 졌네. 이건 자네가 가져가게.', lose: '아직 멀었군. 힘을 더 기르고 오게.',
    title: '철벽검',
  },
  {
    name: '곽산', nick: '귀면방주',
    fig: { robe: '#2b2730', robe2: '#b8862f', sash: '#8c2a20', hat: 'none', mask: 'tiger', weapon: 'dao', size: 1.2, bulk: 1.25, cape: 'tiger' },
    moves: [
      { clip: ['slashR', 'slashL', 'overhead'], winds: [0.78, 0.38, 0.58], dmg: [0.6, 0.6, 1] },
      { clip: ['thrust'], winds: [0.8], dmg: [1.15], size: 1.6, from: 7 },
      { clip: ['overhead'], winds: [1.45], dmg: [1.9], size: 1.5 },
      { clip: ['slashR', 'slashL', 'slashR', 'spin'], winds: [0.8, 0.34, 0.34, 0.62], dmg: [0.45, 0.45, 0.45, 1] },
    ],
    sign: { clip: ['thrust', 'spin', 'overhead'], winds: [0.9, 0.75, 0.95], dmg: [0.9, 1, 1.3], size: 1.3, many: 6, from: 7 }, run: 3.8, every: 0.95,
    intro: '내 부하들을 쓰러뜨린 게 네놈이냐. 그 실력, 직접 확인해 주마.', half: '이제야 몸이 좀 풀리는군.', win: '내가... 지다니. 네놈의 이름을 기억해 두마.', lose: '실력이 부족하구나. 다시 덤벼라.',
    title: '일도양단',
  },
];
export const masterTitle = (m) => (m.nick ? `${m.nick} ${m.name}` : m.name);

// ───────── 떠돌이 고수: 지역마다 첫째와 둘째 스테이지의 보스예요. call: 가까이 가면 거는 말 ─────────
const RIVALS = [
  { name: '만복', call: '거기, 잠깐 서 보게.', nick: '현상금 사냥꾼', fig: { robe: '#8b6f47', robe2: '#5a4327', sash: '#3a5a4a', hat: 'dugeon', hatColor: '#6b5636', mask: 'pale', weapon: 'club', size: 1, bulk: 1.2, cape: 'straw', short: true },
    moves: [{ clip: ['overhead'], winds: [1.15], dmg: [1.3] }, { clip: ['slashR', 'slashL'], winds: [0.86, 0.5], dmg: [0.7, 0.7] }],
    sign: { clip: ['overhead'], winds: [1.4], dmg: [1.6], size: 1.4 }, run: 3, every: 1.5,
    intro: '네 목에 현상금이 걸렸더군. 미안하지만 잡아가야겠네.', half: '듣던 것보다 빠르구먼!', win: '내가 졌네. 이건 자네가 가져가게.', lose: '현상금은 내가 받아 가겠네.' },
  { name: '홍랑', call: '거기 검객, 이리 와 봐.', nick: '홍의검객', fig: { robe: '#a8342c', robe2: '#2c2024', sash: '#e0c68a', hat: 'none', mask: 'fox', weapon: 'sword', size: 0.98, bulk: 0.82, wide: true },
    moves: [{ clip: ['slashL', 'slashR'], winds: [0.76, 0.36], dmg: [0.65, 0.65] }, { clip: ['thrust'], winds: [0.75], dmg: [1.05], size: 1.25, from: 5.5 }, { clip: ['slashR', 'spin'], winds: [0.8, 0.56], dmg: [0.6, 0.9] }],
    sign: { clip: ['thrust', 'thrust', 'spin'], winds: [0.85, 0.55, 0.6], dmg: [0.7, 0.7, 1], size: 1.2, from: 5.5 }, run: 3.9, every: 1,
    intro: '네가 소문의 그 검객이구나. 한 수 겨뤄 볼까?', half: '제법이네.', win: '내가 졌어. 이건 네가 가져.', lose: '실망이네. 더 강해져서 와.' },
  { name: '돌쇠', call: '거기, 힘 좀 쓰나?', nick: '괴력장사', fig: { robe: '#8c5a35', robe2: '#d8b77a', sash: '#b5402f', hat: 'topknot', mask: 'ox', weapon: 'maul', size: 1.18, bulk: 1.55, short: true },
    moves: [{ clip: ['overhead'], winds: [1.3], dmg: [1.6], size: 1.35 }, { clip: ['spin'], winds: [1.05], dmg: [1.25] }, { clip: ['overhead', 'overhead'], winds: [1.2, 0.85], dmg: [1, 1.2] }],
    sign: { clip: ['overhead', 'overhead', 'overhead'], winds: [1.2, 0.8, 0.8], dmg: [1, 1, 1.3], size: 1.2, from: 5 }, run: 2.8, every: 1.7,
    intro: '힘으로 나를 이긴 놈은 아직 없다. 덤벼라!', half: '이놈, 힘이 장사구나!', win: '내가 힘에서 밀리다니! 이건 네가 가져라.', lose: '힘부터 더 기르고 와라!' },
  { name: '서문 도령', call: '한 수 청해도 되겠소?', nick: '백면서생', fig: { robe: '#d9d3c2', robe2: '#4a6076', sash: '#4a6076', hat: 'silk', hatColor: '#31435a', hatColor2: '#c9b27a', mask: 'pale', weapon: 'sword', size: 1.02, bulk: 0.84, wide: true },
    moves: [{ clip: ['thrust'], winds: [1.0], dmg: [1.1], fan: 3, from: 5 }, { clip: ['slashR', 'slashL', 'thrust'], winds: [0.9, 0.5, 0.62], dmg: [0.5, 0.5, 0.8] }],
    sign: { clip: ['thrust', 'thrust'], winds: [1.15, 0.75], dmg: [1, 1], fan: 5, size: 1.15, from: 6 }, run: 3.6, every: 1.1,
    intro: '소문은 들었소. 한 수 가르쳐 주시오.', half: '과연 대단하시오!', win: '내가 졌소. 이것을 받으시오.', lose: '좋은 승부였소. 다음에 또 겨룹시다.' },
  { name: '연이', call: '내 창 한번 받아 볼래?', nick: '장창수', fig: { robe: '#3f6f6a', robe2: '#24403e', sash: '#e6b45a', hat: 'topknot', mask: 'red', weapon: 'spear', size: 1, bulk: 0.86 },
    moves: [{ clip: ['thrust', 'thrust'], winds: [0.8, 0.46], dmg: [0.7, 0.7], size: 1.35, from: 5.8 }, { clip: ['spin'], winds: [0.95], dmg: [1.15], size: 1.15 }, { clip: ['thrust', 'overhead'], winds: [0.76, 0.66], dmg: [0.6, 0.95] }],
    sign: { clip: ['thrust', 'thrust', 'thrust', 'thrust'], winds: [0.9, 0.48, 0.48, 0.48], dmg: [0.6, 0.6, 0.6, 0.9], size: 1.4, from: 6.5 }, run: 3.7, every: 1.05, arm: 2.9,
    intro: '내 창을 피한 사람은 아직 없어. 간다!', half: '내 창을 버텼어?', win: '졌다, 졌어. 자, 받아.', lose: '아직 멀었어. 다음에 또 와!' },
  { name: '막손', call: '그 칼, 좀 보여 다오.', nick: '대장장이', fig: { robe: '#4b4650', robe2: '#a5632c', sash: '#2b2220', hat: 'dugeon', hatColor: '#2e2a30', mask: 'ghost', weapon: 'dao', size: 1.1, bulk: 1.25, short: true },
    moves: [{ clip: ['slashR', 'overhead'], winds: [0.92, 0.7], dmg: [0.75, 1] }, { clip: ['overhead'], winds: [1.25], dmg: [1.1], many: 5, from: 6.5 }, { clip: ['spin', 'slashR'], winds: [0.98, 0.5], dmg: [0.8, 0.8] }],
    sign: { clip: ['spin', 'overhead'], winds: [1.0, 0.95], dmg: [0.9, 1.2], size: 1.15, many: 7 }, run: 3.4, every: 1.2,
    intro: '내가 직접 만든 칼이다. 네 칼이 버티는지 보자!', half: '내 칼에 이가 나가다니!', win: '훌륭한 솜씨다. 내가 만든 물건을 주마.', lose: '칼부터 손보고 오너라!' },
];

// ───────── 스테이지 ─────────
// 지역 셋에 셋씩, 모두 아홉이에요. 지역은 전직 단계와 짝이에요: 앞길은 떠돌이, 대숲은 1차 전직, 산채는 2차 전직 뒤에 열려요.
// 한 스테이지에서 파밍하다가 그 보스를 이기면 다음 스테이지가 열려요. 보스마다 자기 장비를 하나씩 떨궈요. 첫째는 방어구, 둘째는 투구, 셋째는 무기예요
const WHO = [RIVALS[0], RIVALS[1], MASTERS[1], RIVALS[2], RIVALS[3], MASTERS[2], RIVALS[4], RIVALS[5], MASTERS[3]];
const PACK = [ // 스테이지마다 나오는 졸개. 되풀이한 만큼 자주 나와요
  ['mong', 'mong', 'nat'], ['geom', 'geom', 'hunt'], ['ssang', 'ssang', 'deok'],
  ['juk', 'juk', 'chang'], ['veil', 'veil', 'dok'], ['jang', 'jang', 'maul'],
  ['musa', 'musa', 'pasu'], ['kal', 'jagaek', 'jagaek'], ['chinwi', 'chinwi', 'jangsu'],
];
const SPAN = [[1, 9], [10, 19], [20, 29]], SECS = [20, 22, 28]; // 졸개 레벨, 제 레벨에 보스와 싸우는 시간 어림(초)
export const STAGES = WHO.map((D, i) => {
  const zone = Math.floor(i / 3), n = i % 3, lv = 10 * (n + 1), L = zone * JOB_LV + lv, slot = ['robe', 'hat', 'sword'][n];
  return {
    i, zone, lv: SPAN[n], name: `${ZONES[zone].name} ${n + 1}`, short: `${ZONES[zone].short} ${n + 1}`, foes: PACK[i], slot, // slot: 여기서 잘 나오는 장비 칸. 보스 장비도 같은 칸이에요
    boss: { ...D, stage: i, big: n === 2, slot, lv, full: L, hp: Math.round(aimAtk(L) * (1.7 + 0.125 * L) * SECS[n] * ZONE_HP[zone]), atk: aimHp(L) * 0.065 * ZONE_K[zone] },
  };
});
export const stageNow = () => STAGES[clamp(S.stage, 0, STAGES.length - 1)];
export function stageLock(i) { // 아직 못 가는 까닭. 갈 수 있으면 빈 글
  const z = STAGES[i].zone; if (z > S.job) return `${z}차 전직 필요`; return i > S.top ? `${STAGES[i - 1].boss.name} 격파 필요` : '';
}
const topOf = (st) => (st.i === STAGES.length - 1 ? Math.max(st.lv[1], level()) : st.lv[1]); // 마지막 스테이지에는 끝이 없어요. 레벨 30을 넘으면 졸개도 따라 세져서 경험치가 끊기지 않아요
export const foeLv = (st) => clamp((S.job > st.zone ? 99 : level()) + rint(-1, 1), st.lv[0], topOf(st)); // 졸개는 스테이지 안에서 주인공 레벨을 따라와요

// ───────── 얻는 것 ─────────
export const expNeed = (L = full()) => Math.round(30 * L ** 1.45); // 다음 레벨까지 드는 경험치
export const expNow = () => (capped() ? expNeed() : Math.floor((S.lv - level()) * expNeed() + 1e-6));
export function gainExp(y) { // y는 레벨의 몇 배인지. 레벨 30이면 전직할 때까지 안 올라요
  if (capped()) return { exp: 0, up: 0 };
  const a = level(), exp = Math.max(1, Math.round(y * expNeed())); S.lv += y; if (S.job < JOB_MAX) S.lv = Math.min(S.lv, JOB_LV); return { exp, up: level() - a };
}
export function gainCoin(n) { n = Math.round(n); S.coin += n; return n; }
function rollGrade(min = 0) { let r = rnd(ODDS.slice(min).reduce((a, b) => a + b, 0)); for (let g = min; g < ODDS.length; g++) if ((r -= ODDS[g]) <= 0) return g; return min; }
const sellOf = (g, p) => Math.round(8 * (g + 1) * (1 + 0.25 * p));
const BOSS_K = [1, 1, 1.35, 1.14, 1.04]; // 보스 장비는 같은 레벨의 여느 영웅 장비보다 조금 세요. 그래서 주우면 거의 늘 입게 되고 세트가 맞춰져요(어림)
// 더 세면 바로 갈아입고, 아니면 저절로 팔아요. b: 보스 장비면 그 스테이지 번호 + 1. 돌려주는 값: { slot, g, t: 모습 번호, name, better, up: 오른 전투력, coin: 판 값 }
export function giveGear(slot, lv, g, k = rnd(0.9, 1.1), b = 0) {
  const p = (lv + 0.5) * GRADE[g].k * k * (b ? BOSS_K[g] : 1), now = S.gear[slot], next = { g, p, up: now.up, b }, was = power(), r = { slot, g, b, t: tierOf(p), name: gearName(slot, next), better: power({ ...S.gear, [slot]: next }) > was, up: 0, coin: 0 };
  if (!r.better) { r.coin = gainCoin(sellOf(g, p)); return r; }
  if (now.p > 0) gainCoin(sellOf(now.g, now.p)); S.gear[slot] = next; r.up = power() - was; return r;
}
let dry = 0; // 장비가 안 나온 마리 수. 오래 안 나오면 꼭 나와요
const SURE = 400; // 영웅 이상 없이 이만큼 잡으면 다음 장비는 영웅이에요(어림)
const slotFor = (slot) => (chance(0.6) ? slot : pick(SLOT_IDS.filter((s) => s !== slot))); // 그 스테이지의 칸이 열에 여섯
export function rollDrop(lv, chanceOf = S.masks <= 30 ? 0.5 : 0.24, min = 0) { // 졸개 한 마리, 상자 하나마다 불러요. 처음 서른 마리까지는 둘에 하나쯤 떨어져요(어림)
  S.dryG++; if (!chance(++dry > 6 ? 1 : chanceOf)) return null;
  dry = 0; const g = rollGrade(S.dryG >= SURE ? Math.max(3, min) : min); if (g > 2) S.dryG = 0;
  return giveGear(slotFor(stageNow().slot), lv, g);
}
// 보스 장비: 처음에는 꼭, 다음부터는 셋에 하나쯤이고 세 번 잇달아 안 나오면 네 번째에는 꼭 나와요(어림)
const BOSS_P = 0.35, BOSS_MAX = 4;
export const hasBossGear = (i) => !!S.own[i];                                       // 한 번이라도 얻었는지
export const bossGearLeft = (i) => (i >= S.top ? 1 : clamp(BOSS_MAX - (S.miss[i] || 0), 1, BOSS_MAX)); // 몇 번 더 이기면 꼭 나오는지
const bossGrade = (D) => (D.big ? 3 : 2);
const bossGearLv = (D) => clamp(full(), D.full, (Math.floor(D.stage / 3) + 1) * JOB_LV); // 보스가 떨구는 장비는 그 지역 안에서 주인공 레벨을 따라와요. 그래서 앞 보스를 다시 잡아도 쓸 만하고 세트를 맞출 수 있어요
export const bossGearName = (i, way = S.way) => { const D = STAGES[i].boss; return gearName(D.slot, { p: (bossGearLv(D) + 0.5) * GRADE[bossGrade(D)].k * BOSS_K[bossGrade(D)] * 1.05, b: i + 1 }, way); };
// 보스를 이긴 상을 다 주고 무엇을 받았는지 돌려줘요. first가 거짓이면 다시 잡은 것이라 덜 줘요. own: 그 보스의 장비를 받았는지
export function givePrize(D, first = true) {
  const L = D.full || 1, toll = D.stage === undefined, i = D.stage, r = { first, nick: null, gear: null, own: false, pt: 0, coin: 0, exp: 0, from: level(), to: 0 };
  if (first && D.title) { S.nick = D.title; r.nick = D.title; }
  if (toll) r.gear = giveGear('sword', L, 2, 1.05);
  else if (first || bossGearLeft(i) <= 1 || chance(BOSS_P)) {
    r.gear = giveGear(D.slot, bossGearLv(D), first ? bossGrade(D) : rollGrade(bossGrade(D)), first ? 1.05 : undefined, i + 1); r.own = true; S.own[i] = 1; S.miss[i] = 0; if (r.gear.g > 2) S.dryG = 0;
  } else { r.gear = giveGear(slotFor(D.slot), bossGearLv(D), rollGrade(1)); S.miss[i]++; }
  if (first && !toll) { r.pt = D.big ? 2 : 1; if (Math.floor(i / 3) === S.job) S.bonus += r.pt; else r.pt = 0; }
  r.coin = gainCoin(first ? 60 + 40 * L : 20 + 12 * L);
  r.exp = gainExp(first ? 1 : 0.5 * PACE[Math.floor((L - 1) / JOB_LV)] * expGap(L)).exp; r.to = level(); return r;
}
// 앱을 꺼 둔 동안 고른 스테이지에서 쌓인 것. 열두 시간까지. 1분이 안 되면 null
export function offline(ms) {
  const h = Math.min(12, ms / 3600000); if (h < 1 / 60 || S.beaten < 1) return null;
  const st = stageNow(), L = st.zone * JOB_LV + foeLv(st), from = level(), lv0 = S.lv, e = gainExp(2.6 * Math.sqrt(h) * PACE[st.zone] * expGap(L)), coin0 = S.coin, gear = []; S.masks += Math.round(h * 46);
  gainCoin(h * (40 + 60 * L) * rnd(0.9, 1.1));
  for (let k = 0; k < Math.min(3, Math.floor(h * 1.5)); k++) { const d = giveGear(slotFor(st.slot), L, rollGrade()); if (d.better) gear.push(d); }
  return { hours: h, name: st.name, exp: e.exp, lv0, from, to: level(), coin: S.coin - coin0, gear };
}
