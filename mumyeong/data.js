// 무협 키우기 RPG 숫자 표: 장비, 졸개, 보스, 스테이지, 셈식. 스킬과 직업은 mu.js에 있어요. 숫자는 전부 어림이고 해 본 말로 고쳐요.
// 파밍은 한 줄이에요: 고른 스테이지의 졸개가 그 스테이지의 장비 한 벌(여섯 칸)을 떨궈요. 거기서 맞춰 입고 보스를 이기면 다음 스테이지가 열려요.
// 주운 장비는 인벤토리에 들어가고, 거기서 골라 껴요. 등급이 좋을수록 효과가 많이 붙어요. 스테이지마다 거기서만 나오는 고유 전설 무기가 하나씩 있어요(uniq.js).
import { S, level, full, capped, JOB_LV, JOB_MAX, PER, ZONE_N, STAGE_N, SLOT_IDS, rint, rnd, chance, pick, clamp, arena, FORCE, skillPow } from './core.js';
import { UNIQ, uniqSay } from './uniq.js';
import { WARE, WORD } from './names.js';
import { FAR } from './far.js';
import { addGrow, growKey, qiV, bagMax, restH, jingK, gainXin, XIN } from './grow.js';
import { WAYS, wayMap } from './ways.js';
import { RIVALS } from './rival.js';
import { DEPTH, openTo, nextOf, aimAt, keepAt, turnTo } from './depth.js';
import { relicPow, relicRest, burnOn, BURN } from './relic.js';
import { HUNT } from './hunt.js';
import { THIEF } from './thief.js';
import { gemK, gemOf, gemDrop, mixK, mixFind, soulPow, soulDue, soulPick } from './soul.js';
import { CRAFT } from './craft.js';
import { CLIMB, ELITE, rise, risePay, faceOf, faceN } from './climb.js';
export { SLOT_IDS };

// ───────── 장비 ─────────
// 세기(p)는 (스테이지의 장비 레벨 + 8) × 등급의 k. 스테이지가 높을수록, 등급이 좋을수록 세요. 한 번에 뛰는 폭은 작게 두고 오래 모을수록 세지게 했어요
// 등급은 일곱이에요. k를 고치면 core.js의 K14도 같이 고쳐요
export const GRADE = [
  { name: '일반', color: '#d3ccbe', k: 1 },
  { name: '고급', color: '#86a4ff', k: 1.12 },
  { name: '희귀', color: '#ffe150', k: 1.28 },
  { name: '영웅', color: '#cd90ff', k: 1.48 },
  { name: '전설', color: '#ff9a35', k: 1.72 },
  { name: '신화', color: '#ff5a4c', k: 2.02 },
  { name: '불멸', color: '#6ff0ff', k: 2.4 },
];
export const inkOf = (it) => GRADE[it.g].color; // 그 장비를 나타내는 빛깔
export const gearP = (lv, g, k = 1) => (lv + 8) * GRADE[g].k * k; // 그 레벨, 그 등급 장비의 세기
// 한 벌에 빛깔 하나. 0은 처음 차림이고, 스테이지 i의 졸개는 i + 1번 벌을 떨궈요. 이름은 names.js에 있어요
// m 날과 쇠, d 장식, g 자루, w 빛(없으면 null), h 투구 모양, c·c2 투구 빛깔
export const SETS = [
  { m: '#8d9194', d: '#4b3a28', g: '#2e261e', w: null, h: 'band', c: '#8d8371', c2: '#6d6455' },
  // 객잔 앞길
  { m: '#a9aeb2', d: '#5a4630', g: '#3a2a1c', w: null, h: 'band', c: '#a8372b', c2: '#7d241b' },
  { m: '#b3a58c', d: '#6b4a2a', g: '#3b2a1c', w: null, h: 'band', c: '#6b5a3c', c2: '#3f3422' },
  { m: '#cfd5da', d: '#7a5a2c', g: '#5a2a1e', w: null, h: 'satgat', c: '#c2a36a', c2: '#8c713f' },
  { m: '#c9b49a', d: '#7d4a2a', g: '#3a1f14', w: '#e08a4a', h: 'satgat', c: '#8a6a42', c2: '#5a4226' },
  { m: '#e6c98a', d: '#8a5a1c', g: '#3a2414', w: '#ffb14a', h: 'veil', c: '#3a2a1c', c2: '#1e150e' },
  // 깊은 대숲
  { m: '#b9d6a8', d: '#4f7a45', g: '#23381f', w: null, h: 'satgat', c: '#9aa05a', c2: '#6a7038' },
  { m: '#a6c98f', d: '#3d5f42', g: '#1f3324', w: '#7fd05a', h: 'veil', c: '#2b3a34', c2: '#16201c' },
  { m: '#a8c8ee', d: '#39506e', g: '#1f2b3d', w: '#5f93e0', h: 'veil', c: '#24344e', c2: '#121a28' },
  { m: '#8fa39a', d: '#26352c', g: '#121a15', w: '#6fd0a0', h: 'silk', c: '#22332a', c2: '#8fd6b4' },
  { m: '#c8f2dc', d: '#2f7360', g: '#173a2c', w: '#5fe0a0', h: 'crown', c: '#8fe0bc', c2: '#3a8a68' },
  // 귀면방 산채
  { m: '#d5d0c6', d: '#6b2420', g: '#2a1214', w: '#ff6a4a', h: 'veil', c: '#2c2a2e', c2: '#15141a' },
  { m: '#8a8f9a', d: '#2c2f38', g: '#15161c', w: '#9ab0d0', h: 'silk', c: '#2c2f38', c2: '#9aa6b8' },
  { m: '#ffd2c4', d: '#6b1f1b', g: '#2c1212', w: '#ff5a3a', h: 'crown', c: '#c25a44', c2: '#7d2a1c' },
  { m: '#e9dcff', d: '#3d3552', g: '#241d33', w: '#a184ff', h: 'crown', c: '#b9a0f0', c2: '#5a4790' },
  { m: '#fff1cf', d: '#c9962f', g: '#6b2a16', w: '#ffbe4a', h: 'crown', c: '#f0c04a', c2: '#a8751c' },
  // 설산 고개
  { m: '#e8eef5', d: '#7f93ab', g: '#34425a', w: '#bfe0ff', h: 'silk', c: '#dfe6ee', c2: '#8fa3b8' },
  { m: '#f4f7fb', d: '#5b6b80', g: '#2a2f3d', w: '#cfe6ff', h: 'crown', c: '#dfe6ee', c2: '#8fa3b8' },
  { m: '#cfe6f2', d: '#3f6a86', g: '#1c3344', w: '#7fd0ff', h: 'crown', c: '#9fd0e8', c2: '#3f6a86' },
  { m: '#dff6ff', d: '#5b9fc0', g: '#26414f', w: '#8fe8ff', h: 'crown', c: '#c8f2ff', c2: '#5b9fc0' },
  { m: '#c2ecff', d: '#1f5f9a', g: '#10304e', w: '#4fb8ff', h: 'horn', c: '#8fd8ff', c2: '#1f5f9a' },
  // 핏빛 숲
  { m: '#ffd0a8', d: '#a8341c', g: '#4a140c', w: '#ff7a2a', h: 'crown', c: '#ff9a5a', c2: '#a8341c' },
  { m: '#ffb8b0', d: '#7a1420', g: '#2e080e', w: '#ff4a5a', h: 'silk', c: '#8a1a26', c2: '#ff8a8a' },
  { m: '#ffe0b0', d: '#d0482a', g: '#5a160c', w: '#ff6a2a', h: 'crown', c: '#ffb060', c2: '#c03a1c' },
  { m: '#f0b0c0', d: '#5a1030', g: '#240616', w: '#ff3a7a', h: 'horn', c: '#a02a50', c2: '#4a0c26' },
  { m: '#ffc0a0', d: '#9a1018', g: '#360608', w: '#ff2a2a', h: 'horn', c: '#e04a3a', c2: '#7a0c12' },
  // 마교 총단
  { m: '#b8b0d0', d: '#2a2040', g: '#120c1e', w: '#9a6aff', h: 'horn', c: '#4a3a70', c2: '#1c142e' },
  { m: '#ffc0e0', d: '#5a1a6a', g: '#220a2a', w: '#e04aff', h: 'crown', c: '#b04ad0', c2: '#4a1458' },
  { m: '#fff6d8', d: '#b8862f', g: '#3a2a5a', w: '#ffe08a', h: 'crown', c: '#ffe9a8', c2: '#7a5ac0' },
  { m: '#e8d0ff', d: '#3a0c5a', g: '#16041f', w: '#b04aff', h: 'horn', c: '#8a3ad0', c2: '#2a0840' },
  { m: '#fffbe8', d: '#e0a830', g: '#7a3a10', w: '#fff0a0', h: 'horn', c: '#ffe08a', c2: '#c9861c' },
  // 7지역부터는 far.js에 있어요
  ...FAR.flatMap((r) => r.sets),
];
export const SLOT_NAME = { sword: '무기', robe: '갑옷', hat: '투구', glove: '장갑', shoe: '신발', charm: '목걸이' };
export const SLOT_STAT = { sword: '공격력', robe: '체력', hat: '방어력', glove: '공격 속도', shoe: '이동 속도', charm: '치명타' };
const NOUN = { sword: '검', poison: '권갑', dart: '비도', ...wayMap('noun') }, KIT = { sword: 'sword', poison: 'claw', dart: 'daggers', ...wayMap('kind') }, TAIL = wayMap('tail'); // 무기 이름과 모양은 캐릭터를 따라가요. TAIL은 고유 무기의 이름 뒤에 붙는 말이고, 없으면 NOUN을 써요
// 전설부터는 칸마다 정해진 특수 효과가 하나 붙어요. 무기는 스테이지마다 다른 고유 무기라서 uniq.js에 따로 있어요. v, odds, k가 그 세기이고(field.js가 써요) 신화는 1.25배, 불멸은 1.5배예요. say는 그 배수를 받아 설명을 써요
const pc = (v) => `${+(v * 100).toFixed(1)}%`;
export const LEGEND = {
  robe: { say: (k) => `처치한 적이 폭발, 공격력의 ${pc(0.7 * k)} 피해`, k: 0.7, r: 2.4 },
  hat: { say: (k) => `스킬 대기 시간 ${pc(0.2 * k)} 감소`, v: 0.2 },
  glove: { say: (k) => `${pc(0.3 * k)} 확률로 한 번 더 공격`, odds: 0.3 },
  shoe: { say: (k) => `처치할 때마다 체력 ${pc(0.02 * k)} 회복`, v: 0.02 },
  charm: { say: (k) => `장비 드롭 ${pc(0.5 * k)} 증가`, v: 0.5 },
};
export const legK = (g) => [0, 0, 0, 0, 1, 1.25, 1.5][g] || 0; // 등급마다 특수 효과의 배수. 0이면 없어요
export const legendOn = (slot) => legK(S.gear[slot].g);
// 고유 무기: 무기 칸의 전설 이상은 모두 그 스테이지의 고유 무기예요. 몇째 것인지 돌려주고, 아니면 -1이에요
export const uniqOf = (slot, it) => (slot === 'sword' && it.g > 3 && it.s > 0 ? it.s - 1 : -1);
export const uniqName = (i, way = S.way) => `${UNIQ[i].n}${TAIL[way] || NOUN[way] || '검'}`;
export const powerOf = (slot, it) => { const k = legK(it.g), u = uniqOf(slot, it); return !k ? '' : u >= 0 ? uniqSay(u, k * gemK(u), gemOf(u)) : LEGEND[slot] ? LEGEND[slot].say(k) : ''; }; // 그 장비의 특수 효과를 적은 글. 없으면 빈 글

// ───────── 장비 효과 ─────────
// 등급이 좋을수록 많이 붙어요: 일반 없음, 고급 하나, 희귀 둘, 영웅과 전설 셋, 신화와 불멸 넷. 희귀부터 무기에는 꼭 속성이 붙어요
// el: 때릴 때마다 더해지는 속성 피해(v는 공격력에 곱하는 몫). at: 붙는 칸, v: 희귀에서의 크기, say: 속성이 하는 일
export const EL = { fire: { name: '화염', color: '#ff9a4a' }, ice: { name: '냉기', color: '#8fdcff' }, bolt: { name: '번개', color: '#ffe45a' }, venom: { name: '맹독', color: '#b6f05a' } };
export const ELS = Object.keys(EL);
export const OPT = {
  fire: { name: '화염 피해', el: true, v: 0.22, at: ['sword', 'glove', 'charm'], say: '3초 동안 불탐' },
  ice: { name: '냉기 피해', el: true, v: 0.18, at: ['sword', 'glove', 'charm'], say: '적이 느려짐' },
  bolt: { name: '번개 피해', el: true, v: 0.18, at: ['sword', 'glove', 'charm'], say: '곁의 적 둘에게 튐' },
  venom: { name: '맹독 피해', el: true, v: 0.18, at: ['sword', 'glove', 'charm'], say: '적을 중독시킴' },
  atk: { name: '공격력', v: 0.06, at: ['sword', 'glove', 'charm'] },
  hp: { name: '체력', v: 0.08, at: ['robe', 'hat', 'shoe'] },
  crit: { name: '치명타 확률', v: 0.04, at: ['sword', 'glove', 'charm'] },
  critK: { name: '치명타 피해', v: 0.18, at: ['sword', 'charm'] },
  haste: { name: '공격 속도', v: 0.06, at: ['glove', 'shoe'] },
  move: { name: '이동 속도', v: 0.07, at: ['shoe'] },
  boss: { name: '보스 피해', v: 0.1, at: ['sword', 'hat', 'charm'] },
  leech: { name: '처치 시 체력 회복', v: 0.012, at: ['robe', 'hat', 'glove'] },
  dodge: { name: '회피', v: 0.04, at: ['robe', 'shoe'] },
  cool: { name: '스킬 대기 시간 감소', v: 0.05, at: ['hat', 'robe'] },
  coin: { name: '은자 획득', v: 0.12, at: ['robe', 'shoe', 'charm'] },
  exp: { name: '경험치 획득', v: 0.06, at: ['hat', 'shoe'] },
  drop: { name: '장비 드롭', v: 0.08, at: ['shoe', 'charm'] },
};
const OPT_N = [0, 1, 2, 3, 3, 4, 4], OPT_K = [0, 0.7, 1, 1.3, 1.6, 1.9, 2.3];
export function rollOpts(slot, g, want = '') { // 한 장비에 속성은 하나까지. want가 있으면 그 효과는 꼭 붙어요
  const out = []; let pool = Object.keys(OPT).filter((id) => OPT[id].at.includes(slot));
  const take = (id) => { out.push([id, +(OPT[id].v * OPT_K[g] * rnd(0.85, 1.15)).toFixed(4)]); pool = pool.filter((k) => k !== id && !(OPT[id].el && OPT[k].el)); };
  if (want && g && pool.includes(want)) take(want); if (slot === 'sword' && g > 1 && !(want && OPT[want].el)) take(pick(ELS)); while (out.length < OPT_N[g] && pool.length) take(pick(pool)); const q = rollGilt(slot, g); if (q) out.push(q); return out; // 금빛 줄은 늘 맨 뒤에 붙어요
}
// ───────── 금빛 줄 ─────────
// 영웅부터 한 장비에 하나까지 붙는 특별한 효과. 보통 효과처럼 o에 [이름, 크기]로 들어가요. 싸움에서 하는 일은 gear_run.js에 있어요
// v: 영웅에서의 크기(등급마다 1.2배), w: 전투력에 넣는 몫(영웅에서), say: 적을 글. nm(몇째 스킬)은 그 스킬의 이름이에요
const GILT_ODDS = [0, 0, 0, 0.35, 0.65, 1, 1], GILT_UP = 1.2; // 등급마다 붙는 확률(모두 0이면 새로 안 붙어요), 등급마다 커지는 몫
const more1 = (v) => (v > 1.005 ? ` (+2 확률 ${pc0(v - 1)})` : ''), big1 = (v) => +(1 + v).toFixed(1); // 장비를 둘 떨굴 확률, 몇 배인지
export const GILT = {
  gWave: { at: 'sword', v: 0.9, w: 0.05, say: (v) => `4번째 공격마다 검기 발사 (${pc0(v)})` },
  gWide: { at: 'sword', v: 0.25, w: 0.045, say: (v) => `기본 공격 범위 +${pc0(v)}` },
  gMore: { at: 'sword', v: 0.6, w: 0.05, say: (v) => `기본 공격 대상 +2 (피해 ${pc0(v)})` },
  gAgain: { at: 'glove', v: 0.25, w: 0.05, say: (v, nm) => `${nm(0)} ${pc0(v)} 확률로 한 번 더 발동` },
  gQuick: { at: 'glove', v: 0.35, w: 0.055, say: (v) => `스킬 사용 시 3초간 공격 속도 +${pc0(v)}` },
  gCrit: { at: 'glove', v: 0.3, w: 0.05, say: (v) => `기본 공격 치명타 시 스킬 대기 시간 -${+v.toFixed(2)}초` },
  gUlt: { at: 'hat', v: 0.2, w: 0.05, say: (v) => `필살기 대기 시간 -${pc0(v)}` },
  gReady: { at: 'hat', v: 0.03, w: 0.045, say: (v) => `처치 시 ${pc(v)} 확률로 스킬 하나 즉시 준비` },
  gBroad: { at: 'hat', v: 0.25, w: 0.04, say: (v, nm) => `${nm(1)} 범위 +${pc0(v)}` },
  gMend: { at: 'robe', v: 0.15, w: 0.045, say: (v) => `필살기 사용 시 체력 ${pc0(v)} 회복` },
  gGuard: { at: 'robe', v: 0.4, w: 0.05, say: (v) => `스킬 사용 중 받는 피해 -${pc0(Math.min(0.6, v))}` },
  gPack: { at: 'robe', v: 0.2, w: 0.045, say: (v) => `주변에 적 5명 이상이면 공격력 +${pc0(v)}` },
  gRun: { at: 'shoe', v: 0.5, w: 0.02, say: (v) => `처치 시 2초간 이동 속도 +${pc0(v)}` },
  gFirst: { at: 'shoe', v: 1, w: 0.04, say: (v) => `이동 후 첫 공격 피해 ${big1(v)}배` },
  gThird: { at: 'shoe', v: 0.35, w: 0.05, say: (v, nm) => `${nm(2)} 위력 +${pc0(v)}` },
  gHunt: { at: 'charm', v: 0.25, w: 0.05, say: (v) => `우두머리, 정예, 보스에게 스킬 피해 +${pc0(v)}` },
  gLoad: { at: 'charm', v: 1, w: 0.045, say: (v) => `30명 처치마다 다음 스킬 위력 ${big1(v)}배` },
  gLoot: { at: 'charm', v: 1, w: 0.02, say: (v) => `우두머리 장비 드롭 +1${more1(v)}` },
};
function pc0(v) { return `${Math.round(v * 100)}%`; }
const ORD = ['첫째 스킬', '둘째 스킬', '셋째 스킬', '필살기'], giltV = (id, g) => +(GILT[id].v * GILT_UP ** Math.max(0, g - 3)).toFixed(4);
const sureGilt = (slot, g, list) => { if (!list.some((o) => GILT[o[0]])) { const id = pick(giltAt(slot)); list.push([id, giltV(id, g)]); } return list; }; // 금빛 줄이 꼭 붙게
const giltAt = (slot, not = '') => Object.keys(GILT).filter((id) => GILT[id].at === slot && id !== not);
const rollGilt = (slot, g) => { if (!chance(GILT_ODDS[g] || 0)) return null; const id = pick(giltAt(slot)); return [id, giltV(id, g)]; };
export const isGilt = (q) => !!(q && GILT[q[0]]);
export const giltOf = (it) => (it && it.o ? it.o.find(isGilt) : null) || null; // 그 장비의 금빛 줄 [이름, 크기]. 없으면 null
export const giltSay = (q, nm = (i) => ORD[i]) => GILT[q[0]].say(q[1], nm);
export const giltSum = (gear = S.gear) => { const t = {}; for (const k of SLOT_IDS) { const q = giltOf(gear[k]); if (q && GILT[q[0]].at === k) t[q[0]] = q[1]; } return t; }; // 입고 있는 금빛 줄의 크기들
// ───────── 강화의 마디 ─────────
// 강화가 +10, +15, +20에 닿으면 그 칸에 효과가 하나 켜지고, 마디마다 세져요. 칸에 남는 것이라 갈아 껴도 그대로예요. v: 마디마다의 크기, w: 전투력에 넣는 몫
export const MARK_AT = [10, 15, 20]; // 아주 큰 수로 바꾸면 꺼져요
export const MARK = {
  sword: { name: '검기', v: [6, 5, 4], w: [0.02, 0.03, 0.04] },         // 몇 번째 공격마다 검기가 나가는지
  glove: { name: '연타', v: [0.08, 0.14, 0.2], w: [0.02, 0.03, 0.045] }, // 기본 공격이 두 번 맞을 확률
  hat: { name: '집중', v: [0.06, 0.1, 0.15], w: [0.02, 0.035, 0.05] },   // 쓴 스킬이 바로 다시 준비될 확률
  robe: { name: '활력', v: [0.003, 0.005, 0.008], w: [0, 0, 0] },        // 처치마다 회복. 처치 시 체력 회복에 더하니 전투력은 거기서 올라요
  shoe: { name: '질풍', v: [0.08, 0.14, 0.2], w: [0.01, 0.015, 0.02] },  // 걷는 빠르기
  charm: { name: '기세', v: [0.2, 0.35, 0.5], w: [0.01, 0.02, 0.03] },   // 연속 처치 보너스가 커지는 몫
};
export const markStep = (slot, up = S.gear[slot].up) => MARK_AT.filter((n) => up >= n).length; // 몇째 마디까지 왔는지. 0이면 아직이에요
export const markV = (slot, up = S.gear[slot].up) => { const n = markStep(slot, up); return n ? MARK[slot].v[n - 1] : 0; };
const extraK = (gear) => SLOT_IDS.reduce((n, k) => { const q = giltOf(gear[k]), m = markStep(k, gear[k].up); return n + (q ? (GILT[q[0]].w * q[1]) / GILT[q[0]].v : 0) + (m ? MARK[k].w[m - 1] : 0); }, 1); // 금빛 줄과 마디가 올려 주는 전투력(어림)
export const elOf = (g) => { const o = (g.o || []).find((q) => OPT[q[0]] && OPT[q[0]].el); return o ? o[0] : ''; }; // 그 장비의 속성. 없으면 빈 글
const ZERO = { ...Object.fromEntries(Object.keys(OPT).map((k) => [k, 0])), def: 0 }; // def는 수련과 영약에만 있어요
export function optSum(gear = S.gear) { const t = { ...ZERO }; for (const k of SLOT_IDS) for (const [id, v] of gear[k].o || []) if (id in t) t[id] += v; return t; }
export function fillOpts() { for (const k of SLOT_IDS) { const g = S.gear[k]; if (g.s && !g.o.length) g.o = rollOpts(k, g.g); } } // 효과가 없던 때의 기록에도 붙여 줘요

// 옷 색은 캐릭터를 따라가고, 전직할수록 화려해져요. 깃과 어깨는 입은 벌의 빛깔이에요
const COAT = {
  sword: [
    { robe: '#3f64a0', robe2: '#22385c', sash: '#e6d6ae' },
    { robe: '#dfe5ee', robe2: '#2f62a8', sash: '#2f62a8', cloak: '#2f62a8' },
    { robe: '#1d2740', robe2: '#c9a24a', sash: '#d9a63f', cloak: '#2f62a8', trim: '#e3b04b', pads: '#d9a63f' },
    { robe: '#f1ead8', robe2: '#c9a24a', sash: '#8c2a20', cloak: '#8c2a20', trim: '#e3b04b', pads: '#d9a63f', wide: true },
    { robe: '#16181f', robe2: '#3f7fd0', sash: '#9fd0ff', cloak: '#1d3f7a', trim: '#7fc0ff', pads: '#3f6fb0', wide: true },
    { robe: '#ffffff', robe2: '#9fd8ff', sash: '#ffe08a', cloak: '#dcecff', trim: '#ffe9a8', pads: '#ffe08a', wide: true },
  ],
  poison: [
    { robe: '#4f7d3c', robe2: '#2c4a25', sash: '#d8c98a' },
    { robe: '#2c3a2a', robe2: '#6fae3f', sash: '#9ad05f', cloak: '#3f7a35' },
    { robe: '#1f2a22', robe2: '#7d3fae', sash: '#a6d977', cloak: '#5a2f86', trim: '#a6d977', pads: '#6fae3f' },
    { robe: '#4a1f5e', robe2: '#a6d977', sash: '#e0c24a', cloak: '#2a1238', trim: '#c9f08a', pads: '#8fbf4a', wide: true },
    { robe: '#101a12', robe2: '#39d07a', sash: '#c9f08a', cloak: '#0d3b26', trim: '#5fe0a0', pads: '#2f8f5a', wide: true },
    { robe: '#e9f7d8', robe2: '#7d3fae', sash: '#b6f05a', cloak: '#5a1f86', trim: '#d6ff9a', pads: '#b6f05a', wide: true },
  ],
  dart: [
    { robe: '#3a3440', robe2: '#221e28', sash: '#b5402f' },
    { robe: '#2b2733', robe2: '#8c2f26', sash: '#d0a25a', cloak: '#8c2f26' },
    { robe: '#17151d', robe2: '#b5822c', sash: '#e3b04b', cloak: '#6b1f1b', trim: '#e3b04b', pads: '#b5822c' },
    { robe: '#7c1f1b', robe2: '#17151d', sash: '#e3b04b', cloak: '#17151d', trim: '#ffcf6b', pads: '#b5822c' },
    { robe: '#1a1430', robe2: '#8a6fe0', sash: '#d8c8ff', cloak: '#2a1d52', trim: '#a890ff', pads: '#6a52c0' },
    { robe: '#f6e6b8', robe2: '#17151d', sash: '#ff8a3a', cloak: '#c9962f', trim: '#fff2c8', pads: '#ffcf6b' },
  ],
  ...wayMap('coat'),
};
// 한 벌의 모습. 창에 그리는 그림과 몸에 입히는 옷이 같은 값을 써요. 장갑과 신발은 color 하나, 목걸이는 줄(color)과 구슬(gem)
export function itemLook(slot, s = S.gear[slot].s, way = S.way, uq = -1) { // uq: 고유 무기면 몇째 것인지. 날이 더 길고 넓고, 저마다의 빛깔로 빛나요
  const e = SETS[s], k = Math.min(1, s / 30);
  if (slot === 'sword') { const u = UNIQ[uq]; return { blade: e.m, guard: u ? u.c : e.d, grip: e.g, glow: u ? u.c : e.w, len: +(0.78 + 0.34 * k + (u ? 0.08 : 0)).toFixed(3), wide: +((0.034 + 0.022 * k) * (u ? 1.25 : 1)).toFixed(4), kind: KIT[way] || 'sword', ...(u ? { uniq: uq } : {}) }; }
  if (slot === 'robe') return { ...(s ? { robe: '#b7a57f', robe2: e.d, sash: e.g } : { robe: '#cfc4ad', robe2: '#a99c82', sash: '#6b5d49', patch: '#9a8b6d' }), ...(s === 1 || s === 2 ? { quilt: true } : {}), ...(s > 3 ? { trim: e.m } : {}), ...(s > 8 ? { pads: e.d } : {}) };
  if (slot === 'hat') return { hat: e.h, color: e.c, color2: e.c2 };
  if (slot === 'charm') return { color: e.m, gem: e.w || e.d };
  return { color: e.d, color2: e.m, glow: e.w };
}
export function lookOf(slot) { // 지금 입은 것. 갑옷은 캐릭터의 옷 색 위에 그 벌의 깃과 어깨를 얹어요
  const it = S.gear[slot], uq = uniqOf(slot, it), look = itemLook(slot, it.s, S.way, uq); if ((slot === 'glove' || slot === 'shoe') && it.g > 2) look.glow = look.glow || GRADE[it.g].color; // 영웅부터는 앞 지역의 것도 빛나요
  if (slot === 'sword' && uq < 0) { const el = elOf(it); if (el) look.glow = EL[el].color; } // 무기는 속성의 빛깔로 빛나요. 고유 무기는 저마다의 빛깔이에요
  if (slot !== 'robe' || !COAT[S.way]) return look;
  const mine = { ...look, ...COAT[S.way][S.job] }; for (const k of ['trim', 'pads']) if (look[k]) mine[k] = look[k]; return mine;
}
export const classLook = (id, job) => ({ sword: itemLook('sword', job * PER + 3, id), robe: { ...itemLook('robe', 3), ...COAT[id][job] }, hat: itemLook('hat', job ? job * PER + PER : WAYS[id] ? WAYS[id].hat : { sword: 3, poison: 9, dart: 5 }[id]), glove: itemLook('glove', job * PER + 3), shoe: itemLook('shoe', job * PER + 3) }); // 캐릭터 고르는 화면에 서 있는 모습
// 장비 이름. wareName은 짧은 이름(청강검, 맹호 전포), gearName은 효과까지 붙은 이름(화염의 추혼 청강검). 재련해서 효과가 바뀌면 이름도 바뀌어요
export const wareName = (slot, s, way = S.way) => (slot === 'sword' ? `${WARE[s][0]}${NOUN[way] || '검'}` : WARE[s][SLOT_IDS.indexOf(slot)]);
export function gearName(slot, g = S.gear[slot], way = S.way) {
  const u = uniqOf(slot, g), base = wareName(slot, g.s, way); if (u >= 0) return uniqName(u, way); if (g.g > 3 && g.s) return `${STAGES[g.s - 1].boss.name}의 ${base}`;
  const o = (g.o || []).map((q) => q[0]).filter((id) => WORD[id]), el = o.find((id) => OPT[id].el), rest = o.filter((id) => id !== el), of = el || rest[1], say = [];
  if (of && (g.g > 1 || el)) say.push(WORD[of][1]); if (rest[0] && !(g.g < 2 && el)) say.push(WORD[rest[0]][g.g > 2 ? 2 : 0]); return [...say, base].join(' ');
}

// 도감: 스테이지마다 장비 여섯 칸을 한 번씩 다 얻으면 능력치가 영영 올라요. 그 스테이지의 고유 무기를 얻으면 하나가 더 올라요. 팔린 것도 모은 걸로 쳐요
// 지역의 다섯 스테이지마다 오르는 능력치와 크기. 앞이 장비 여섯, 뒤가 고유 무기예요. 뒤 지역일수록 많이 올라요
const BOOK = [[['atk', 0.012], ['crit', 0.008]], [['hp', 0.02], ['exp', 0.03]], [['coin', 0.04], ['haste', 0.012]], [['boss', 0.02], ['critK', 0.04]], [['drop', 0.05], ['atk', 0.03]]];
const bookK = (z) => 1 + 0.15 * Math.min(5, z) + 0.03 * Math.max(0, z - 5);
const BOOKS = Array.from({ length: STAGE_N }, (_, i) => BOOK[i % PER].map(([id, v]) => [id, +(v * bookK(Math.floor(i / PER))).toFixed(4)]));
export const BOOK_ALL = 2 ** SLOT_IDS.length - 1;
export const hasPiece = (i, slot) => !!(S.own[i] & (1 << SLOT_IDS.indexOf(slot)));
export const ownCount = (i) => SLOT_IDS.filter((k) => hasPiece(i, k)).length;
export const bookOf = (i) => ({ set: BOOKS[i][0], uniq: BOOKS[i][1], hasSet: S.own[i] === BOOK_ALL, hasUniq: S.uq[i] > 0 }); // set, uniq: [능력치, 크기]
export function bookSum() { const t = { ...ZERO }; for (let i = 0; i < STAGE_N; i++) { const b = bookOf(i); if (b.hasSet) t[b.set[0]] += b.set[1]; if (b.hasUniq) t[b.uniq[0]] += b.uniq[1]; } return t; }
export const TOWER_K = 0.02, towerK = () => Math.floor(S.tower / 10) * TOWER_K; // 무한의 탑: 열 층을 오를 때마다 공격력과 체력이 이만큼씩 영구히 올라요
export function climbed(f) { if (f > S.tower) { S.tower = f; rev++; } }
// 사냥터 숙련: 한 사냥터에서 이만큼 잡을 때마다 별이 하나씩, 셋까지 붙어요. 별 하나마다 그 사냥터의 은자와 장비 드롭이 STAR_GET만큼 오르고, 모은 별 STAR_N개마다 공격력과 체력이 STAR_K만큼 영구히 올라요. 환생해도 그대로예요. 숫자는 어림이에요
export const STAR = { norm: [200, 1500, 5000], horde: [500, 4000, 12000], elite: [30, 250, 800] }, STAR_GET = 0.2, STAR_N = 10, STAR_K = 0.1, STAR_TOP = STAGE_N * 3;
export const starOf = (i) => { const n = S.ms[i], t = STAR[STAGES[i].kind]; return n < t[0] ? 0 : n < t[1] ? 1 : n < t[2] ? 2 : 3; }; // 그 스테이지의 별(0~3)
export const starGain = (i) => STAR_GET * starOf(i); // 그 사냥터에서 은자와 장비 드롭에 더하는 몫
export const starNext = (i) => { const n = S.ms[i], to = STAR[STAGES[i].kind][Math.min(2, starOf(i))]; return { n, to, k: Math.min(1, n / to) }; }; // 다음 별까지: 잡은 수, 드는 수, 찬 몫
export const starSum = () => { let n = 0; for (let i = 0; i < STAGE_N; i++) n += starOf(i); return n; };
export const starK = () => Math.floor(starSum() / STAR_N) * STAR_K;
export function hunted(i, n = 1) { const was = starOf(i); S.ms[i] += n; const now = starOf(i); if (now === was) return 0; rev++; return now; } // n마리를 잡았어요. 별이 새로 붙었으면 이제 몇 개인지를 돌려줘요
const allSum = (gear = S.gear, brew = true) => { const t = optSum(gear), b = bookSum(); for (const k in b) t[k] += b[k]; const k = towerK() + starK() + mixK(); t.atk += k; t.hp += k; if (S.mate >= 0) { const [id, v] = mateGive(S.mate); t[id] += v; } return addGrow(t, brew); }; // 장비 효과와 도감과 동료와 수련과 영약과 내공을 더한 것

// 동료: 난입 고수를 처음 이기면 합류하고, 같은 고수를 UP만큼 이길 때마다 별이 다섯까지 붙어요. 데리고 다니는 한 명만 같이 싸우고 능력치를 올려 줘요. 숫자는 어림이에요
// k: 동료의 한 방(공격력에 곱해요), up: 별 하나마다 세지는 몫
export const MATE = { up: [1, 3, 8, 20, 50], k: 0.55, more: 0.5 };
export const mateStar = (i) => MATE.up.filter((n) => S.mates[i] >= n).length; // 0이면 아직 합류하지 않았어요
export const mateNext = (i) => { const n = S.mates[i], to = MATE.up[Math.min(MATE.up.length - 1, mateStar(i))]; return { n, to, k: Math.min(1, n / to) }; }; // 다음 별까지: 이긴 수, 드는 수, 찬 몫
export const mateGive = (i) => { const [id, v] = RIVALS[i].mate.give; return [id, v * Math.max(1, mateStar(i))]; }; // 데리고 다니면 오르는 능력치와 크기
export const mateHit = (i) => MATE.k * (1 + MATE.more * (Math.max(1, mateStar(i)) - 1));
export const mateSum = () => S.mates.filter((n) => n > 0).length;
export function mateWon(i) { // 겨뤄서 이겼어요. 별이 새로 붙었으면 이제 몇 개인지를 돌려줘요. 첫 동료는 바로 데리고 다녀요
  const was = mateStar(i); S.mates[i]++; rev++; const now = mateStar(i); if (!was && mateSum() === 1) S.mate = i; return now > was ? now : 0;
}
export function mateTake(i) { S.mate = S.mate === i ? -1 : i; rev++; } // 데리고 다니던 동료를 또 고르면 쉬게 해요

// 강화. 횟수는 칸에 남아서 장비를 갈아입어도 잃지 않아요
let rev = 0; // 장비가 바뀔 때마다 하나씩 올라가요
export const UP_MAX = 20;
export const upCost = (slot) => Math.round(12 * 1.5 ** S.gear[slot].up * (1 - qiV('forge'))) * 5;
export const canUpGear = (slot) => S.gear[slot].up < UP_MAX && S.coin >= upCost(slot);
export function putSoul(i) { S.soul = i; S.seen.sl = 1; rev++; } // 혼을 손으로 골랐어요. 그 뒤로는 저절로 바뀌지 않아요
export function autoSoul() { const i = soulPick(); if (i < 0 || i === S.soul) return false; S.soul = i; rev++; return true; } // 고유 무기가 둘이 되면 저절로 얹어요
export function foundMix(p) { if (!mixFind(p)) return false; rev++; return true; } // 처음 터뜨린 합일이면 참
export function upGear(slot) { if (!canUpGear(slot)) return false; S.coin -= upCost(slot); S.gear[slot].up++; rev++; return true; }

// ───────── 능력치 ─────────
const STEP_LV = JOB_LV / PER; // 스테이지 하나가 여섯 레벨이에요
const JOB_K = [1, 1.15, 1.35, 1.6, 1.9, 2.3]; // 전직마다 오르는 공격력과 체력
const CRAFT_K = CRAFT.on ? CRAFT.foe : 1; // 캐릭터마다 쌓고 터뜨리는 몫(craft.js)만큼 적의 체력도 늘려요. 권장 전투력은 그대로예요
const BASE = { atk: 30, hp: 300, lv: 0.05 }; // 맨몸의 공격력과 체력, 레벨마다 오르는 몫
const UNIT = { sword: 1.2, robe: 12, hat: 1.4 }, STEP = { sword: 1.2, robe: 12, hat: 2 }, UP_K = 0.07; // 세기 1과 강화 한 번이 그 칸에서 얼마인지, 강화 한 번에 장비가 세지는 몫
export const DEF = 500; // 방어력이 이만큼이면 받는 피해가 절반이에요
const SOFT = { glove: 0.045, shoe: 0.03, charm: 0.025 }; // 빠르기와 치명타는 세질수록 천천히 올라요
const plain = (slot, g) => g.p * UNIT[slot] * (1 + UP_K * g.up) + g.up * STEP[slot];
// 네 칸은 곁다리로 공격력이나 체력도 줘요: [어느 칸의 셈을 따르는지, 그 몫]. 몫을 0으로 두면 꺼져요. 적의 세기를 맞추는 DUE에도 똑같이 들어가요
const SIDE = { glove: ['sword', 0.35], charm: ['sword', 0.35], shoe: ['robe', 0.45], hat: ['robe', 0.3] };
const sideSum = (of, at) => Object.keys(SIDE).reduce((n, k) => (SIDE[k][0] === of ? n + plain(of, at(k)) * SIDE[k][1] : n), 0);
export const sideStat = (slot) => (SIDE[slot] ? SLOT_STAT[SIDE[slot][0]] : ''), sideOf = (slot, it) => (SIDE[slot] ? plain(SIDE[slot][0], { p: it.p, up: S.gear[slot].up }) * SIDE[slot][1] : 0); // 그 이름과, 장비 하나가 주는 크기
const soft = (slot, g) => SOFT[slot] * Math.log2(1 + (g.p * (1 + UP_K * g.up) + g.up * 2) / 2);
export const baseOf = (slot, it) => { const g = { p: it.p, up: S.gear[slot].up }; return UNIT[slot] ? plain(slot, g) : soft(slot, g); }; // 장비 하나가 주는 기본 능력치. 강화는 칸에 남으니 그 칸의 강화까지 얹어서 견줘요
export function heroStats(gear = S.gear, job = S.job, L = full()) {
  const k = JOB_K[job], o = allSum(gear), els = ELS.filter((id) => o[id] > 0).map((id) => [id, o[id] * (1 + qiV('elem'))]);
  return {
    atk: (BASE.atk + plain('sword', gear.sword) + sideSum('sword', (q) => gear[q])) * (1 + BASE.lv * L) * k * (1 + o.atk) * (1 + qiV('atk')) * (1 + jingK()), // 내공과 경지의 공격력과 체력은 다른 것과 섞지 않고 통째로 곱해요
    hp: (BASE.hp + plain('robe', gear.robe) + sideSum('robe', (q) => gear[q])) * (1 + BASE.lv * L) * k * (1 + o.hp) * (1 + qiV('hp')) * (1 + jingK()),
    def: plain('hat', gear.hat) * (1 + o.def),      // 방어력. 받는 피해를 1 + def / DEF로 나눠요
    haste: 1 + soft('glove', gear.glove) + o.haste, // 기본 공격의 빠르기
    move: 1 + soft('shoe', gear.shoe) + o.move + markV('shoe', gear.shoe.up),     // 걷는 빠르기
    crit: soft('charm', gear.charm) + o.crit,       // 더해지는 치명타 확률
    critK: o.critK, boss: o.boss, leech: o.leech + markV('robe', gear.robe.up), dodge: Math.min(0.35, o.dodge), cool: o.cool, coin: o.coin, exp: o.exp, drop: o.drop, els, el: els.reduce((n, q) => n + q[1], 0), gilt: giltSum(gear), flow: markV('charm', gear.charm.up), // 장비 효과. els는 속성마다 공격력의 몇 배인지
  };
}
export const jobStats = () => heroStats(S.gear, S.job + 1, (S.job + 1) * JOB_LV + 1); // 지금 전직하면 되는 능력치
const skillK = (z) => FORCE[z] || FORCE[JOB_MAX] * (1 + 0.12 * (z - JOB_MAX)); // 그 지역에 맞춘 주인공이 스킬로 1초에 내는 몫(어림)
// 전투력 = 1초에 주는 피해와 버티는 힘을 곱한 값의 제곱근. 보스전은 먼저 쓰러뜨리면 이기는 싸움이라 두 힘의 곱으로 갈려요. 그래서 권장 전투력을 넘기면 정말로 이길 만해요
const might = (h, kit) => 2 * Math.sqrt(h.atk * (1.5 * h.haste + kit / (1 - Math.min(0.5, h.cool))) * (1 + (0.05 + h.crit) * (0.6 + h.critK)) * (1 + h.el * 1.2 + h.boss * 0.6) * h.hp * (1 + h.def / DEF) * (1 + h.dodge + h.leech * 4));
const deckPow = () => skillPow() * (1 + qiV('skill')) * (1 + jingK()); // 스킬이 레벨과 내공과 경지로 세진 몫
const NONE = { critK: 0, boss: 0, leech: 0, dodge: 0, cool: 0, coin: 0, exp: 0, drop: 0, el: 0 };
const FLAIR = { sword: 0.12, robe: 0.06, hat: 0.06, glove: 0.06, shoe: 0.03, charm: 0.03 }, flair = (gear) => SLOT_IDS.reduce((n, k) => n + FLAIR[k] * legK(gear[k].g), 1); // 전설부터 붙는 특수 효과도 전투력에 넣어요(어림). 안 넣으면 특수 효과가 없는 장비가 더 좋다고 나와요
const force = (gear = S.gear) => might(heroStats(gear), FORCE[S.job] * deckPow()) * flair(gear) * extraK(gear) * (1 + relicPow()) * (1 + soulPow(gear)); // 반올림하지 않은 전투력. 조금 오르는 것도 놓치지 않고 견줘요
export const power = (gear = S.gear) => Math.round(force(gear)); // 전투력. 레벨과 장비와 스킬을 숫자 하나로
// 그 레벨의 스테이지에서 장비를 맞춘 주인공 어림(희귀쯤, 강화도 제때). 적의 세기와 권장 전투력은 모두 여기에 맞춰요
const DUE = Array.from({ length: ZONE_N * JOB_LV + 301 }, (_, L) => { // 마지막 직업은 레벨에 끝이 없어서 300레벨 더 셈해 둬요. far는 6지역을 지난 뒤로 지나온 지역 수(도감이 쌓이는 몫)
 
  const job = clamp(Math.ceil(L / JOB_LV) - 1, 0, JOB_MAX), far = Math.max(0, L / JOB_LV - JOB_MAX - 1), g = { p: (L + 8) * 1.25, up: Math.min(UP_MAX, 2 + L / 12) }, k = JOB_K[job] * (1.02 + 0.03 * job + 0.02 * far), aid = Math.min(1, L / 12), h = { atk: (BASE.atk + plain('sword', g) + sideSum('sword', () => g) * aid) * (1 + BASE.lv * L) * k * soulDue(L), hp: (BASE.hp + plain('robe', g) + sideSum('robe', () => g) * aid) * (1 + BASE.lv * L) * k, def: plain('hat', g), haste: 1 + soft('glove', g), move: 1 + soft('shoe', g), crit: soft('charm', g) };
  return { ...h, power: might({ ...h, ...NONE }, skillK(Math.max(0, Math.ceil(L / JOB_LV) - 1)) * 1.35) };
});
export const due = (L) => DUE[clamp(Math.round(L), 1, DUE.length - 1)];
// 레벨이 오르는 빠르기(어림). 옛날 RPG처럼 레벨 하나에 잡아야 하는 보통 졸개의 수로 적어요. 보통으로 사냥하면 한 시간에 삼천 마리쯤 잡아요
// 한 지역의 서른 레벨 안에서 갈수록 오래 걸려서, 앞쪽 스테이지는 금방 지나가고 정예와 지역의 마지막에서 오래 사냥해요. LONG은 지역마다 곱하는 값이에요
const LONG = [1.1, 2.2, 4, 6, 7.5, 9], longK = (z) => LONG[z] || LONG[5] * 1.03 ** (z - 5);
export const killsAt = (L) => 8 * 1.135 ** ((L - 1) % JOB_LV) * longK(Math.floor((L - 1) / JOB_LV)); // 레벨 L에서 다음 레벨까지. L은 전직까지 더한 레벨
export const perKill = () => 1 / killsAt(full()); // 보통 졸개 하나가 주는 경험치(레벨의 몇 배인지)
// 지역의 벽: 셋째 지역부터 적이 확 세져요. 졸개도 보스도 체력에 wall, 공격력에 wallA를 곱해요. 환생해서 내공을 쌓아야 넘을 수 있어요
const WALL = [1, 1.15, 1.6, 2.4, 3.6], wall = (z) => WALL[z] || 3.6 * 1.32 ** (z - 4), wallA = (z) => wall(z) ** 0.75;

// ───────── 스테이지의 종류 ─────────
// 지역마다 다섯: 보통, 소굴, 보통, 정예, 그리고 지역의 우두머리가 있는 보통. 소굴은 떼로 몰려오는 대신 장비가 적고, 정예는 몇 안 되는 대신 세고 좋은 것을 줘요
// max·low: 한꺼번에 나와 있는 수(low는 약한 기기), pack: 한 무리의 수, hp·atk: 졸개의 세기, exp·coin: 한 마리가 주는 몫, drop: 장비가 떨어질 확률, odds: 등급이 나오는 몫
// see: 알아채는 거리(m), gap: 여럿이 번갈아 치는 간격(초), size: 몸집, w: 한 마리를 몇 마리로 칠지(오래 좋은 것이 안 나올 때 셈), meter: 화면에 보일 [적의 수, 적의 세기, 장비] 1~3
export const KIND = {
  norm: { name: '사냥터', say: '적과 장비가 고르게 나옴', max: 16, low: 10, pack: [4, 5], hp: 1, atk: 1, exp: 0.26, coin: 0.1, drop: 0.03, odds: [52, 30, 14, 3.4, 0.5, 0.08, 0.02], see: 5.5, gap: 0.45, size: 1, w: 1, meter: [2, 1, 2] },
  horde: { name: '소굴', say: '적 많음, 장비 적음', max: 30, low: 18, pack: [8, 10], hp: 0.42, atk: 0.42, exp: 0.13, coin: 0.06, drop: 0.008, odds: [60, 28, 10, 1.7, 0.25, 0.04, 0.01], see: 9, gap: 0.22, size: 0.94, w: 0.4, meter: [3, 1, 1] },
  elite: { name: '정예', say: '적고 강함, 장비 많음', max: 5, low: 4, pack: [1, 2], hp: 8, atk: 1.8, exp: 1.5, coin: 0.45, drop: 0.19, odds: [0, 42, 36, 17.5, 3.8, 0.6, 0.1], see: 5.5, gap: 0.6, size: 1.2, w: 6, meter: [1, 3, 3] },
};
const PLAN = ['norm', 'horde', 'norm', 'elite', 'norm'];

// ───────── 졸개 ─────────
// fig: figure.js의 makeFigure에 그대로 넘겨요. hpK, atkK: 지역 기준에 곱하는 값
// 지역마다 여섯 종류씩이에요. 앞길은 흙색 산적, 대숲은 도롱이를 걸친 초록 도적, 산채는 검붉은 귀면방, 설산은 얼음 가면의 빙궁, 핏빛 숲은 붉은 혈교, 총단은 뿔 가면의 마교라 어디인지 한눈에 보여요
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
  // 설산 고개: 털가죽을 걸친 산도적과 얼음 가면의 빙궁 무사
  seol: { name: '설산 도적', hpK: 1, atkK: 1.05, fig: { robe: '#8fa3b8', robe2: '#5a6b80', sash: '#3d4a5c', hat: 'dugeon', hatColor: '#e6edf5', mask: 'pale', weapon: 'dao', size: 1, bulk: 1.12, cape: 'fur', short: true } },
  neuk: { name: '설산 사냥꾼', hpK: 0.95, atkK: 1.15, fig: { robe: '#c9d3de', robe2: '#6b7a8c', sash: '#4a3a2c', hat: 'satgat', hatColor: '#e6edf5', hatColor2: '#a9b8c8', mask: 'wood', weapon: 'spear', size: 1, cape: 'fur', short: true } },
  bmusa: { name: '빙궁 무사', hpK: 1.1, atkK: 1.2, fig: { robe: '#dfe9f2', robe2: '#4f86b0', sash: '#2f5a86', hat: 'topknot', mask: 'ice', weapon: 'sword', size: 1.04, wide: true } },
  bchang: { name: '빙궁 창수', hpK: 1.15, atkK: 1.2, fig: { robe: '#a9c8e0', robe2: '#2f5a86', sash: '#e6f4ff', hat: 'veil', hatColor: '#dfe9f2', hatColor2: '#8fb0cc', mask: 'ice', weapon: 'spear', size: 1.05 } },
  bhowi: { name: '빙궁 호위', hpK: 1.35, atkK: 1.3, fig: { robe: '#3f6a94', robe2: '#cfe6f7', sash: '#8fd8ff', hat: 'crown', hatColor: '#c8f2ff', hatColor2: '#5b9fc0', mask: 'ice', weapon: 'glaive', size: 1.1, bulk: 1.12 } },
  byeok: { name: '빙궁 역사', hpK: 2, atkK: 1.4, fig: { robe: '#5b7f9e', robe2: '#dff0fa', sash: '#26415c', hat: 'none', mask: 'ice', weapon: 'maul', size: 1.24, bulk: 1.55, cape: 'fur', short: true } },
  // 핏빛 숲: 붉은 옷에 핏빛 가면의 혈교
  hjol: { name: '혈교 교도', hpK: 1, atkK: 1.1, fig: { robe: '#8a2a26', robe2: '#4a1416', sash: '#1f0c0e', hat: 'dugeon', hatColor: '#5a1518', mask: 'blood', weapon: 'sickle', size: 0.99, short: true } },
  hdo: { name: '혈교 도객', hpK: 1.15, atkK: 1.2, fig: { robe: '#5a1a1c', robe2: '#c2482f', sash: '#e0b070', hat: 'topknot', mask: 'blood', weapon: 'dao', size: 1.06, bulk: 1.12 } },
  hdok: { name: '혈교 독인', hpK: 0.95, atkK: 1.35, fig: { robe: '#4a2238', robe2: '#8fae3a', sash: '#c7e08a', hat: 'veil', hatColor: '#3a1420', hatColor2: '#1c0a10', mask: 'pale', weapon: 'none', size: 1, bulk: 0.9, wide: true } },
  hssang: { name: '혈교 쌍검수', hpK: 1.05, atkK: 1.35, fig: { robe: '#b03a34', robe2: '#2a1012', sash: '#ffd0a0', hat: 'silk', hatColor: '#6b1a1c', hatColor2: '#ff9a7a', mask: 'fox', weapon: 'twin', size: 1.02, bulk: 0.86, wide: true } },
  hjeong: { name: '혈교 집행자', hpK: 1.4, atkK: 1.35, fig: { robe: '#2a0e12', robe2: '#c22a2a', sash: '#ff8a5a', hat: 'crown', hatColor: '#c22a2a', hatColor2: '#5a0e12', mask: 'blood', weapon: 'glaive', size: 1.12, bulk: 1.1 } },
  hcheol: { name: '혈교 철퇴꾼', hpK: 2.1, atkK: 1.45, fig: { robe: '#6b1c1a', robe2: '#1f0a0c', sash: '#d0703a', hat: 'none', mask: 'ox', weapon: 'maul', size: 1.26, bulk: 1.55, short: true } },
  // 마교 총단: 검은 옷에 보랏빛, 뿔 난 마귀 가면
  mmusa: { name: '마교 무사', hpK: 1.1, atkK: 1.2, fig: { robe: '#221a2e', robe2: '#6a3a9a', sash: '#c79bf0', hat: 'dugeon', hatColor: '#2e2240', mask: 'demon', weapon: 'sword', size: 1.05, short: true } },
  mchang: { name: '마교 창수', hpK: 1.2, atkK: 1.2, fig: { robe: '#2c2438', robe2: '#8a2a4a', sash: '#e0a0c0', hat: 'satgat', hatColor: '#2a2036', hatColor2: '#120c1a', mask: 'demon', weapon: 'spear', size: 1.08 } },
  mja: { name: '마교 자객', hpK: 0.95, atkK: 1.45, fig: { robe: '#15111d', robe2: '#4a3a70', sash: '#a184ff', hat: 'veil', hatColor: '#120e1a', hatColor2: '#08060c', mask: 'ghost', weapon: 'twin', size: 1, bulk: 0.84, short: true } },
  msul: { name: '마교 술사', hpK: 0.95, atkK: 1.45, fig: { robe: '#3a1a5a', robe2: '#120a1e', sash: '#e04aff', hat: 'silk', hatColor: '#2a1240', hatColor2: '#d08aff', mask: 'pale', weapon: 'none', size: 1.03, bulk: 0.88, wide: true } },
  mho: { name: '마교 호법', hpK: 1.45, atkK: 1.4, fig: { robe: '#1a1424', robe2: '#c9962f', sash: '#7a3ab0', hat: 'crown', hatColor: '#c9962f', hatColor2: '#5a3a12', mask: 'demon', weapon: 'glaive', size: 1.14, bulk: 1.14, wide: true } },
  mgeo: { name: '마교 거한', hpK: 2.2, atkK: 1.5, fig: { robe: '#2a1a3a', robe2: '#8a2a2a', sash: '#120a1a', hat: 'none', mask: 'demon', weapon: 'maul', size: 1.3, bulk: 1.6, short: true } },
};
for (const r of FAR) Object.assign(FOES, r.foes);
export const FOE_SAY = ['거기 서라!', '통행세를 내라!', '저놈이다!', '또 네놈이냐!', '가진 것을 내놔라!', '이 길은 못 지나간다!', '덤벼라!'];
export const FOE_CRY = ['내 가면!', '두고 보자!', '크윽!', '졌다!', '이럴 수가!', '물러가자!', '형님께 알려라!'];
export function foeStats(kind, lv, zone, K = KIND.norm) { // lv는 그 지역 안의 레벨(1~30). K는 스테이지의 종류
  const k = FOES[kind], big = Math.sqrt(k.hpK), L = zone * JOB_LV + lv, h = due(L);
  return {
    hp: h.atk * mobK(zone) * k.hpK * K.hp * wall(zone) * CRAFT_K,
    atk: (h.hp / 32) * (1 + h.def / DEF) * k.atkK * K.atk * wallA(zone),
    exp: (perKill() * big * K.exp) / KIND.norm.exp, // 이기면 얻는 경험치(레벨의 몇 배인지). 주인공의 레벨과 전직 단계를 따라가서, 앞선 지역으로 먼저 가도 갑자기 빨라지지 않아요
    coin: Math.max(1, Math.round((rint(3, 6) + 1.2 * L) * big * K.coin)),
  };
}
const MOB = [1.3, 1.35, 1.45, 1.55, 1.65, 1.75], mobK = (z) => MOB[z] || 1.75 + 0.05 * (z - 5); // 졸개의 체력. 막 들어갔을 때는 두세 번, 장비를 맞추면 한두 번에 쓰러지게 맞춘 어림이에요
export function expGap(L, low = 0.05) { // 나보다 많이 약한 적은 경험치를 덜 주고, 센 적은 더 줘요. L은 전직까지 더한 레벨
  const g = L - full(); return g >= 0 ? Math.min(2.5, 1 + 0.08 * g) : Math.max(low, 0.86 ** Math.max(0, -g - 6)); // 여섯 레벨 아래까지는 그대로
}

// ───────── 지역 ─────────
// say와 cry가 있으면 그 지역 졸개는 그 말을 해요
export const ZONES = [
  { name: '객잔 앞길', short: '앞길' },
  { name: '깊은 대숲', short: '대숲' },
  { name: '귀면방 산채', short: '산채' },
  { name: '설산 고개', short: '설산', say: ['거기 서라!', '빙궁의 땅이다!', '얼어 죽고 싶으냐!', '발자국이 있다!', '돌아가라!', '이 고개는 못 넘는다!'], cry: ['차, 차갑다!', '내 가면!', '궁주님께 알려라!', '크윽!', '미끄러진다!', '물러가자!'] },
  { name: '핏빛 숲', short: '혈림', say: ['혈마님을 위하여!', '제물이다!', '붉게 물들여라!', '침입자다!', '숲을 더럽히지 마라!', '덤벼라!'], cry: ['혈마님!', '내 가면!', '크윽!', '이럴 수가!', '숲으로 숨어라!', '두고 보자!'] },
  { name: '마교 총단', short: '마교', say: ['천마님을 위하여!', '침입자다!', '포위하라!', '감히 총단에!', '살아서 못 나간다!', '덤벼라!'], cry: ['천마님!', '내 가면!', '크윽!', '말도 안 돼!', '좌사님께 알려라!', '물러서라!'] },
  ...FAR.map(({ name, short, say, cry }) => ({ name, short, say, cry })),
];

// ───────── 보스 ─────────
// 스테이지마다 하나씩 서른이에요. 레벨과 체력과 공격력은 아래 STAGES가 정해요. call: 가까이 가면 거는 말
// moves: clip은 figure 동작, winds는 앞선 타격에서 다음 타격까지 걸리는 초, dmg는 atk에 곱하는 값. size: 자리의 크기, many: 내려치는 자리 수, fan: 찌르는 갈래 수, from: 이 거리부터 써요(m)
// sign: 체력이 절반이 되면 바로 쓰는 큰 기술(그 뒤로는 섞어 써요). run: 쫓아오는 빠르기, every: 보통 공격 간격(초), arm: 보통 공격이 닿는 거리(m). el: 기술에 실리는 기운(ice, blood, fire, venom). title: 처음 이기면 받는 칭호
const WHO = [
  // ── 객잔 앞길 ──
  { name: '만복', call: '거기, 잠깐 서 보게.', nick: '현상금 사냥꾼', fig: { robe: '#8b6f47', robe2: '#5a4327', sash: '#3a5a4a', hat: 'dugeon', hatColor: '#6b5636', mask: 'pale', weapon: 'club', size: 1, bulk: 1.2, cape: 'straw', short: true },
    moves: [{ clip: ['overhead'], winds: [1.15], dmg: [1.3] }, { clip: ['slashR', 'slashL'], winds: [0.86, 0.5], dmg: [0.7, 0.7] }],
    sign: { clip: ['overhead'], winds: [1.4], dmg: [1.6], size: 1.4 }, run: 3, every: 1.5,
    intro: '네 목에 현상금이 걸렸더군. 미안하지만 잡아가야겠네.', half: '듣던 것보다 빠르구먼!', win: '내가 졌네. 이건 자네가 가져가게.', lose: '현상금은 내가 받아 가겠네.' },
  { name: '털보', call: '내 소굴에서 뭐 하는 게냐!', nick: '산적 두목', fig: { robe: '#6b4a2e', robe2: '#a8552e', sash: '#241811', hat: 'topknot', mask: 'wood', weapon: 'dao', size: 1.12, bulk: 1.4, cape: 'tiger', short: true },
    moves: [{ clip: ['slashR', 'overhead'], winds: [0.95, 0.7], dmg: [0.7, 1] }, { clip: ['spin'], winds: [1.05], dmg: [1.2] }],
    sign: { clip: ['spin', 'spin'], winds: [1.1, 0.8], dmg: [1, 1.2], size: 1.15 }, run: 3.2, every: 1.4,
    intro: '이 많은 놈들을 다 때려눕혔다고? 재미있는 놈이군.', half: '얘들아, 뭐 하고 있어!', win: '아이고, 졌소! 소굴에 있는 것 다 가져가시오!', lose: '소굴에 제 발로 들어온 걸 후회해라!' },
  { name: '홍랑', call: '거기 검객, 이리 와 봐.', nick: '홍의검객', fig: { robe: '#a8342c', robe2: '#2c2024', sash: '#e0c68a', hat: 'none', mask: 'fox', weapon: 'sword', size: 0.98, bulk: 0.82, wide: true },
    moves: [{ clip: ['slashL', 'slashR'], winds: [0.76, 0.36], dmg: [0.65, 0.65] }, { clip: ['thrust'], winds: [0.75], dmg: [1.05], size: 1.25, from: 5.5 }, { clip: ['slashR', 'spin'], winds: [0.8, 0.56], dmg: [0.6, 0.9] }],
    sign: { clip: ['thrust', 'thrust', 'spin'], winds: [0.85, 0.55, 0.6], dmg: [0.7, 0.7, 1], size: 1.2, from: 5.5 }, run: 3.9, every: 1,
    intro: '네가 소문의 그 검객이구나. 한 수 겨뤄 볼까?', half: '제법이네.', win: '내가 졌어. 이건 네가 가져.', lose: '실망이네. 더 강해져서 와.' },
  { name: '돌쇠', call: '거기, 힘 좀 쓰나?', nick: '괴력장사', fig: { robe: '#8c5a35', robe2: '#d8b77a', sash: '#b5402f', hat: 'topknot', mask: 'ox', weapon: 'maul', size: 1.18, bulk: 1.55, short: true },
    moves: [{ clip: ['overhead'], winds: [1.3], dmg: [1.6], size: 1.35 }, { clip: ['spin'], winds: [1.05], dmg: [1.25] }, { clip: ['overhead', 'overhead'], winds: [1.2, 0.85], dmg: [1, 1.2] }],
    sign: { clip: ['overhead', 'overhead', 'overhead'], winds: [1.2, 0.8, 0.8], dmg: [1, 1, 1.3], size: 1.2, from: 5 }, run: 2.8, every: 1.7,
    intro: '힘으로 나를 이긴 놈은 아직 없다. 덤벼라!', half: '이놈, 힘이 장사구나!', win: '내가 힘에서 밀리다니! 이건 네가 가져라.', lose: '힘부터 더 기르고 와라!' },
  { name: '막도', call: '졸개들을 쓰러뜨린 놈이 너냐?', nick: '쌍겸귀', fig: { robe: '#4d5b3e', robe2: '#c7502e', sash: '#23291b', hat: 'none', mask: 'fox', weapon: 'sickles', size: 1.05, bulk: 0.86, cape: 'straw' },
    moves: [{ clip: ['slashR', 'slashL'], winds: [0.88, 0.46], dmg: [0.75, 0.75] }, { clip: ['spin'], winds: [1.0], dmg: [1.3] }, { clip: ['slashR', 'slashL', 'slashR'], winds: [0.8, 0.4, 0.4], dmg: [0.55, 0.55, 0.7] }],
    sign: { clip: ['thrust', 'thrust', 'thrust'], winds: [0.95, 0.6, 0.6], dmg: [0.8, 0.8, 1], size: 1.5, from: 7 }, run: 4.1, every: 0.9,
    intro: '대숲을 지나갈 생각은 버려라. 여기가 네 끝이다.', half: '내 쌍겸을 버텨 내다니!', win: '졌다... 앞길은 이제 네 것이다.', lose: '고작 이 정도냐. 더 수련하고 와라.', title: '앞길평정' },
  // ── 깊은 대숲 ──
  { name: '도칠', call: '대숲 통행세는 더 비싸다!', nick: '대숲 두령', fig: { robe: '#4c6b45', robe2: '#2a3d28', sash: '#c2a565', hat: 'satgat', hatColor: '#9aa05a', hatColor2: '#6a7038', mask: 'wood', weapon: 'sickle', size: 1.06, bulk: 1.1, cape: 'straw', short: true },
    moves: [{ clip: ['slashR', 'slashL'], winds: [0.84, 0.46], dmg: [0.7, 0.75] }, { clip: ['thrust'], winds: [0.85], dmg: [1.1], size: 1.2, from: 5 }],
    sign: { clip: ['slashR', 'slashL', 'spin'], winds: [0.8, 0.42, 0.62], dmg: [0.55, 0.55, 1.1], size: 1.15 }, run: 3.6, every: 1.15,
    intro: '앞길 놈들과는 다를 거다. 각오해라!', half: '제법 하는구나!', win: '크윽, 대숲도 이제 끝장인가.', lose: '대숲을 우습게 봤구나!' },
  { name: '사영', call: '내 뱀들을 밟지 마.', nick: '독사낭자', el: 'venom', fig: { robe: '#5a3a78', robe2: '#8fbf4a', sash: '#c7e08a', hat: 'silk', hatColor: '#3a2456', hatColor2: '#b6d86a', mask: 'pale', weapon: 'none', size: 1, bulk: 0.84, wide: true },
    moves: [{ clip: ['overhead'], winds: [1.15], dmg: [0.95], many: 4, from: 6.5 }, { clip: ['thrust'], winds: [0.9], dmg: [1], fan: 3, from: 5.5 }],
    sign: { clip: ['overhead', 'overhead'], winds: [1.15, 0.9], dmg: [0.9, 1], many: 5, from: 7 }, run: 3.7, every: 1.1, arm: 2.6,
    intro: '독사 굴에 들어온 손님은 오랜만이네.', half: '독이 안 통하다니!', win: '내 뱀들을 이기다니. 이건 가져가.', lose: '물리기 전에 돌아가.' },
  { name: '서문 도령', call: '한 수 청해도 되겠소?', nick: '백면서생', fig: { robe: '#d9d3c2', robe2: '#4a6076', sash: '#4a6076', hat: 'silk', hatColor: '#31435a', hatColor2: '#c9b27a', mask: 'pale', weapon: 'sword', size: 1.02, bulk: 0.84, wide: true },
    moves: [{ clip: ['thrust'], winds: [1.0], dmg: [1.1], fan: 3, from: 5 }, { clip: ['slashR', 'slashL', 'thrust'], winds: [0.9, 0.5, 0.62], dmg: [0.5, 0.5, 0.8] }],
    sign: { clip: ['thrust', 'thrust'], winds: [1.15, 0.75], dmg: [1, 1], fan: 5, size: 1.15, from: 6 }, run: 3.6, every: 1.1,
    intro: '소문은 들었소. 한 수 가르쳐 주시오.', half: '과연 대단하시오!', win: '내가 졌소. 이것을 받으시오.', lose: '좋은 승부였소. 다음에 또 겨룹시다.' },
  { name: '묵영', call: '무기를 뽑아라.', nick: '흑죽검귀', fig: { robe: '#1f2b26', robe2: '#3f6f5a', sash: '#8fd6b4', hat: 'veil', hatColor: '#16201c', hatColor2: '#0c120f', mask: 'ghost', weapon: 'sword', size: 1.1, bulk: 0.95, wide: true },
    moves: [{ clip: ['slashR', 'slashL', 'slashR', 'thrust'], winds: [0.76, 0.34, 0.34, 0.5], dmg: [0.45, 0.45, 0.45, 0.9], size: 1.1 }, { clip: ['thrust'], winds: [0.7], dmg: [1.2], size: 1.6, from: 7 }, { clip: ['spin'], winds: [0.92], dmg: [1.2], size: 1.15 }],
    sign: { clip: ['thrust', 'thrust', 'thrust', 'spin'], winds: [0.8, 0.46, 0.46, 0.6], dmg: [0.65, 0.65, 0.65, 1.2], size: 1.35, from: 7 }, run: 4.1, every: 0.9,
    intro: '이 숲에서 백 명을 이겼다. 네가 백한 번째다.', half: '이 검을 받아 내다니.', win: '백한 번째는... 내가 졌군.', lose: '백한 번째.' },
  { name: '우공', call: '젊은이, 다리를 건너려는가?', nick: '철퇴역사', fig: { robe: '#7b3f2c', robe2: '#d0a25a', sash: '#2b1710', hat: 'none', mask: 'ox', weapon: 'maul', size: 1.24, bulk: 1.55, short: true },
    moves: [{ clip: ['overhead'], winds: [1.3], dmg: [1.4], many: 3, from: 5 }, { clip: ['spin', 'overhead'], winds: [1.05, 0.72], dmg: [0.95, 1.1] }, { clip: ['overhead'], winds: [1.85], dmg: [2.0], size: 1.6 }],
    sign: { clip: ['spin', 'overhead'], winds: [1.45, 0.95], dmg: [1.6, 1.2], size: 1.35, many: 4 }, run: 2.9, every: 1.6,
    intro: '이 다리를 건너려면 나부터 쓰러뜨려야 할 걸세.', half: '허허, 내가 밀리다니!', win: '내가 졌네. 다리를 건너가게.', lose: '아직 멀었군. 힘을 더 기르고 오게.', title: '대숲평정' },
  // ── 귀면방 산채 ──
  { name: '연이', call: '내 창 한번 받아 볼래?', nick: '장창수', fig: { robe: '#3f6f6a', robe2: '#24403e', sash: '#e6b45a', hat: 'topknot', mask: 'red', weapon: 'spear', size: 1, bulk: 0.86 },
    moves: [{ clip: ['thrust', 'thrust'], winds: [0.8, 0.46], dmg: [0.7, 0.7], size: 1.35, from: 5.8 }, { clip: ['spin'], winds: [0.95], dmg: [1.15], size: 1.15 }, { clip: ['thrust', 'overhead'], winds: [0.76, 0.66], dmg: [0.6, 0.95] }],
    sign: { clip: ['thrust', 'thrust', 'thrust', 'thrust'], winds: [0.9, 0.48, 0.48, 0.48], dmg: [0.6, 0.6, 0.6, 0.9], size: 1.4, from: 6.5 }, run: 3.7, every: 1.05, arm: 2.9,
    intro: '내 창을 피한 사람은 아직 없어. 간다!', half: '내 창을 버텼어?', win: '졌다, 졌어. 자, 받아.', lose: '아직 멀었어. 다음에 또 와!' },
  { name: '조평', call: '침입자다! 모두 일어나라!', nick: '귀면방 부장', fig: { robe: '#33363f', robe2: '#a03328', sash: '#d0a25a', hat: 'satgat', hatColor: '#3a3036', hatColor2: '#1f1a1e', mask: 'ghost', weapon: 'dao', size: 1.12, bulk: 1.25 },
    moves: [{ clip: ['slashR', 'slashL', 'overhead'], winds: [0.86, 0.42, 0.62], dmg: [0.55, 0.55, 0.95] }, { clip: ['overhead'], winds: [1.2], dmg: [1.1], many: 3, from: 6 }],
    sign: { clip: ['spin', 'thrust', 'overhead'], winds: [0.95, 0.7, 0.8], dmg: [0.9, 0.8, 1.1], size: 1.15, from: 6 }, run: 3.5, every: 1.15,
    intro: '혼자서 여기까지 들어오다니, 겁이 없군.', half: '다들 뭘 하고 있나!', win: '방주님께 뭐라고 말씀드려야...', lose: '산채는 아무나 드나드는 곳이 아니다.' },
  { name: '막손', call: '그 무기, 좀 보여 다오.', nick: '대장장이', el: 'fire', fig: { robe: '#4b4650', robe2: '#a5632c', sash: '#2b2220', hat: 'dugeon', hatColor: '#2e2a30', mask: 'ghost', weapon: 'dao', size: 1.1, bulk: 1.25, short: true },
    moves: [{ clip: ['slashR', 'overhead'], winds: [0.92, 0.7], dmg: [0.75, 1] }, { clip: ['overhead'], winds: [1.25], dmg: [1.1], many: 5, from: 6.5 }, { clip: ['spin', 'slashR'], winds: [0.98, 0.5], dmg: [0.8, 0.8] }],
    sign: { clip: ['spin', 'overhead'], winds: [1.0, 0.95], dmg: [0.9, 1.2], size: 1.15, many: 7 }, run: 3.4, every: 1.2,
    intro: '내가 직접 만든 칼이다. 네 무기가 버티는지 보자!', half: '내 칼에 이가 나가다니!', win: '훌륭한 솜씨다. 내가 만든 물건을 주마.', lose: '무기부터 손보고 오너라!' },
  { name: '위강', call: '방주님께 가려거든 나를 넘어라.', nick: '친위대장', fig: { robe: '#241f2c', robe2: '#c9962f', sash: '#8c2a20', hat: 'crown', hatColor: '#c9962f', hatColor2: '#7d5a1c', mask: 'red', weapon: 'glaive', size: 1.18, bulk: 1.2, wide: true },
    moves: [{ clip: ['slashR', 'spin'], winds: [0.85, 0.58], dmg: [0.7, 1.1], size: 1.15 }, { clip: ['overhead', 'thrust'], winds: [1.0, 0.6], dmg: [1, 1], size: 1.2, from: 6 }, { clip: ['overhead'], winds: [1.4], dmg: [1.8], size: 1.55 }],
    sign: { clip: ['spin', 'spin', 'overhead'], winds: [0.95, 0.66, 0.85], dmg: [0.9, 0.9, 1.5], size: 1.3 }, run: 3.7, every: 1.05, arm: 2.7,
    intro: '친위대장 위강이다. 한 걸음도 못 지나간다.', half: '이 힘은 뭐지?', win: '방주님, 죄송합니다.', lose: '방주님의 상대가 못 된다.' },
  { name: '곽산', call: '내 산채가 제법 소란스럽군.', nick: '귀면방주', fig: { robe: '#2b2730', robe2: '#b8862f', sash: '#8c2a20', hat: 'none', mask: 'tiger', weapon: 'dao', size: 1.2, bulk: 1.25, cape: 'tiger' },
    moves: [{ clip: ['slashR', 'slashL', 'overhead'], winds: [0.78, 0.38, 0.58], dmg: [0.6, 0.6, 1] }, { clip: ['thrust'], winds: [0.8], dmg: [1.15], size: 1.6, from: 7 }, { clip: ['overhead'], winds: [1.45], dmg: [1.9], size: 1.5 }, { clip: ['slashR', 'slashL', 'slashR', 'spin'], winds: [0.8, 0.34, 0.34, 0.62], dmg: [0.45, 0.45, 0.45, 1] }],
    sign: { clip: ['thrust', 'spin', 'overhead'], winds: [0.9, 0.75, 0.95], dmg: [0.9, 1, 1.3], size: 1.3, many: 6, from: 7 }, run: 3.8, every: 0.95,
    intro: '내 부하들을 쓰러뜨린 게 네놈이냐. 그 실력, 직접 확인해 주마.', half: '이제야 몸이 좀 풀리는군.', win: '내가... 지다니. 네놈의 이름을 기억해 두마.', lose: '실력이 부족하구나. 다시 덤벼라.', title: '산채평정' },
  // ── 설산 고개 ──
  { name: '한설', call: '이 고개는 혼자 넘는 게 아니다.', nick: '설산창객', el: 'ice', fig: { robe: '#c9d8e6', robe2: '#3f6a94', sash: '#8c2f26', hat: 'satgat', hatColor: '#e6edf5', hatColor2: '#a9b8c8', mask: 'pale', weapon: 'spear', size: 1.08, bulk: 0.95, cape: 'fur' },
    moves: [{ clip: ['thrust', 'thrust', 'spin'], winds: [0.78, 0.42, 0.56], dmg: [0.6, 0.6, 1], size: 1.3, from: 6 }, { clip: ['thrust'], winds: [0.95], dmg: [1.1], fan: 3, size: 1.2, from: 6 }],
    sign: { clip: ['thrust', 'thrust', 'overhead'], winds: [0.9, 0.5, 0.75], dmg: [0.7, 0.7, 1.3], fan: 3, size: 1.25, many: 4, from: 7 }, run: 3.8, every: 1, arm: 2.9,
    intro: '눈길에 발자국이 하나라니, 간이 크군.', half: '추위를 타지 않는 건가?', win: '네 발자국이 더 깊구나. 가져가라.', lose: '눈이 그치면 다시 와라.' },
  { name: '철곰', call: '누가 내 곳간을 뒤지나!', nick: '설산 두목', fig: { robe: '#6b7a8c', robe2: '#e6edf5', sash: '#4a3a2c', hat: 'none', mask: 'ox', weapon: 'maul', size: 1.26, bulk: 1.6, cape: 'fur', short: true },
    moves: [{ clip: ['overhead', 'spin'], winds: [1.1, 0.72], dmg: [1.1, 1.1], size: 1.2 }, { clip: ['overhead'], winds: [1.3], dmg: [1.2], many: 4, from: 6 }],
    sign: { clip: ['overhead', 'overhead', 'spin'], winds: [1.15, 0.78, 0.8], dmg: [1, 1, 1.4], size: 1.35, from: 6 }, run: 3.2, every: 1.4,
    intro: '겨울 양식은 내가 지킨다. 썩 꺼져라!', half: '으악, 따갑다!', win: '알았다, 알았어! 다 가져가라!', lose: '곳간은 내가 지켰다!' },
  { name: '백무', call: '빙궁의 땅이다. 돌아가라.', nick: '빙궁호법', el: 'ice', fig: { robe: '#dfe9f2', robe2: '#2f5a86', sash: '#8fd8ff', hat: 'veil', hatColor: '#dfe9f2', hatColor2: '#8fb0cc', mask: 'ice', weapon: 'glaive', size: 1.14, bulk: 1.05, wide: true },
    moves: [{ clip: ['slashR', 'slashL', 'spin'], winds: [0.78, 0.42, 0.58], dmg: [0.55, 0.55, 1.1], size: 1.15 }, { clip: ['overhead'], winds: [1.15], dmg: [1.1], many: 5, from: 7 }],
    sign: { clip: ['overhead', 'spin', 'overhead'], winds: [1.0, 0.7, 0.85], dmg: [0.9, 1, 1.3], size: 1.2, many: 5, from: 7 }, run: 3.7, every: 1.05, arm: 2.7,
    intro: '허락 없이 들어온 자는 얼려서 돌려보낸다.', half: '얼음이 깨지다니!', win: '길을 열어 주마. 이것도 가져가라.', lose: '얼음 맛이 어떠냐.' },
  { name: '설아', call: '궁주님은 아무나 만나지 않으셔.', nick: '빙궁쌍검', el: 'ice', fig: { robe: '#eef6ff', robe2: '#8fb8e0', sash: '#5b86c0', hat: 'crown', hatColor: '#c8f2ff', hatColor2: '#5b9fc0', mask: 'fox', weapon: 'twin', size: 1.04, bulk: 0.84, wide: true },
    moves: [{ clip: ['slashR', 'slashL', 'slashR', 'slashL', 'spin'], winds: [0.72, 0.3, 0.3, 0.3, 0.5], dmg: [0.4, 0.4, 0.4, 0.4, 1], size: 1.05 }, { clip: ['thrust', 'thrust'], winds: [0.74, 0.42], dmg: [0.85, 0.95], size: 1.5, from: 7 }],
    sign: { clip: ['spin', 'thrust', 'spin', 'thrust'], winds: [0.85, 0.5, 0.55, 0.5], dmg: [0.8, 0.7, 0.8, 1.1], size: 1.25, from: 7 }, run: 4.2, every: 0.8,
    intro: '내 두 검을 막으면 길을 열어 줄게.', half: '손이 시리지도 않아?', win: '약속은 약속이지. 지나가.', lose: '궁주님을 뵐 실력이 아니야.' },
  { name: '서린', call: '문을 닫아라. 손님이 왔구나.', nick: '북해빙궁주', el: 'ice', fig: { robe: '#ffffff', robe2: '#3f86c0', sash: '#8fe8ff', hat: 'crown', hatColor: '#c8f2ff', hatColor2: '#1f5f9a', mask: 'ice', weapon: 'sword', size: 1.16, bulk: 0.95, wide: true, cape: 'fur' },
    moves: [{ clip: ['overhead'], winds: [1.1], dmg: [1.05], many: 6, from: 7.5 }, { clip: ['thrust'], winds: [0.95], dmg: [1.15], fan: 5, size: 1.2, from: 7 }, { clip: ['slashR', 'slashL', 'spin'], winds: [0.74, 0.36, 0.52], dmg: [0.55, 0.55, 1.15], size: 1.2 }],
    sign: { clip: ['spin', 'overhead', 'thrust'], winds: [1.0, 0.85, 0.75], dmg: [1.1, 1, 1.1], size: 1.35, many: 7, fan: 5, from: 8 }, run: 3.9, every: 0.95,
    intro: '내 궁까지 걸어온 사람은 십 년 만이구나.', half: '얼음 아래 잠든 힘을 보여 주마.', win: '겨울이 끝나는구나. 네 이름을 빙궁에 새겨 두마.', lose: '봄이 오면 다시 오너라.', title: '설산신룡' },
  // ── 핏빛 숲 ──
  { name: '적운', call: '붉은 숲에 혼자 왔나?', nick: '혈랑도객', el: 'blood', fig: { robe: '#7a1f1c', robe2: '#2a0e10', sash: '#e0a060', hat: 'topknot', mask: 'blood', weapon: 'dao', size: 1.12, bulk: 1.15 },
    moves: [{ clip: ['slashR', 'slashL', 'slashR'], winds: [0.74, 0.36, 0.36], dmg: [0.6, 0.6, 0.8], size: 1.15 }, { clip: ['thrust', 'overhead'], winds: [0.76, 0.56], dmg: [0.8, 1.1], size: 1.3, from: 6.5 }],
    sign: { clip: ['thrust', 'slashL', 'overhead'], winds: [0.8, 0.42, 0.66], dmg: [0.8, 0.7, 1.4], size: 1.4, from: 7 }, run: 4, every: 0.95,
    intro: '이 숲에 들어온 이상 그냥은 못 나간다.', half: '재미있군, 재미있어!', win: '이 숲보다 매운 놈이 있었군.', lose: '숲이 더 붉어지겠군.' },
  { name: '구독', call: '교도들이여, 손님이 왔다!', nick: '혈교 향주', el: 'venom', fig: { robe: '#4a2238', robe2: '#c22a2a', sash: '#c7e08a', hat: 'silk', hatColor: '#3a1420', hatColor2: '#b6d86a', mask: 'pale', weapon: 'none', size: 1.08, bulk: 0.95, wide: true },
    moves: [{ clip: ['overhead'], winds: [1.05], dmg: [0.95], many: 5, from: 7 }, { clip: ['spin'], winds: [0.95], dmg: [1.15], size: 1.25 }],
    sign: { clip: ['overhead', 'overhead', 'overhead'], winds: [1.05, 0.72, 0.72], dmg: [0.85, 0.85, 1], many: 5, from: 8 }, run: 3.7, every: 1, arm: 2.6,
    intro: '혈마님께 바칠 제물이 제 발로 왔구나.', half: '교도들은 어디 갔느냐!', win: '혈마님, 저를 버리지 마소서!', lose: '혈마님께서 기뻐하시겠군.' },
  { name: '매향', call: '꽃잎이 왜 붉은지 알아?', nick: '쌍검마녀', el: 'blood', fig: { robe: '#c23a44', robe2: '#2a0e18', sash: '#ffd0a0', hat: 'silk', hatColor: '#6b1a2c', hatColor2: '#ff9a9a', mask: 'fox', weapon: 'twin', size: 1.05, bulk: 0.82, wide: true },
    moves: [{ clip: ['spin', 'spin'], winds: [0.84, 0.5], dmg: [0.8, 0.9], size: 1.1 }, { clip: ['slashR', 'slashL', 'slashR', 'thrust'], winds: [0.7, 0.32, 0.32, 0.44], dmg: [0.45, 0.45, 0.45, 0.9], size: 1.15 }, { clip: ['thrust'], winds: [0.8], dmg: [1.1], fan: 3, size: 1.25, from: 7 }],
    sign: { clip: ['spin', 'spin', 'spin', 'thrust'], winds: [0.82, 0.46, 0.46, 0.5], dmg: [0.7, 0.7, 0.8, 1.1], size: 1.3, from: 6 }, run: 4.3, every: 0.8,
    intro: '내 춤을 끝까지 본 사람은 없어.', half: '박자를 맞추다니, 제법이네.', win: '끝까지 봐 준 사람은 네가 처음이야.', lose: '춤은 여기까지야.' },
  { name: '모충', call: '제단에 손대지 마라!', nick: '혈교 장로', el: 'blood', fig: { robe: '#2a0e12', robe2: '#c22a2a', sash: '#ffcf8a', hat: 'crown', hatColor: '#d0703a', hatColor2: '#5a0e12', mask: 'blood', weapon: 'glaive', size: 1.18, bulk: 1.1, wide: true },
    moves: [{ clip: ['overhead', 'spin'], winds: [1.0, 0.6], dmg: [1.1, 1.1], size: 1.25 }, { clip: ['overhead'], winds: [1.1], dmg: [1.05], many: 6, from: 7 }, { clip: ['thrust', 'thrust'], winds: [0.78, 0.44], dmg: [0.8, 1], size: 1.45, from: 7 }],
    sign: { clip: ['spin', 'overhead', 'spin'], winds: [0.92, 0.7, 0.6], dmg: [1, 1, 1.3], size: 1.4, many: 5 }, run: 3.7, every: 1, arm: 2.8,
    intro: '늙었다고 얕보지 마라. 이 언월도는 아직 뜨겁다.', half: '이 늙은이가 밀리다니!', win: '교의 운도 다했구나.', lose: '젊은 놈이 끈기가 없구나.' },
  { name: '노적성', call: '피가 끓는구나.', nick: '혈마', el: 'blood', fig: { robe: '#5a0c12', robe2: '#ff5a2a', sash: '#120406', hat: 'horn', hatColor: '#e04a3a', hatColor2: '#7a0c12', mask: 'blood', weapon: 'dao', size: 1.28, bulk: 1.3, cape: 'tiger' },
    moves: [{ clip: ['slashR', 'slashL', 'overhead'], winds: [0.72, 0.34, 0.5], dmg: [0.6, 0.6, 1.2], size: 1.25 }, { clip: ['overhead'], winds: [1.05], dmg: [1.1], many: 7, from: 8 }, { clip: ['thrust', 'spin'], winds: [0.74, 0.5], dmg: [0.9, 1.1], size: 1.5, from: 7.5 }],
    sign: { clip: ['spin', 'thrust', 'overhead', 'spin'], winds: [0.9, 0.56, 0.62, 0.56], dmg: [0.9, 0.9, 1.1, 1.3], size: 1.4, many: 6, from: 8 }, run: 4, every: 0.85,
    intro: '내 숲을 헤치고 여기까지 오다니. 마음에 드는구나.', half: '아직이다. 더 붉게 타올라라!', win: '내 피가... 식는구나. 이 숲은 네 것이다.', lose: '이 숲은 아무도 돌려보내지 않는다.', title: '항마대협' },
  // ── 마교 총단 ──
  { name: '철웅', call: '문을 열고 싶으면 힘으로 열어라.', nick: '마교 수문장', el: 'fire', fig: { robe: '#2a2036', robe2: '#8a2a2a', sash: '#c9962f', hat: 'none', mask: 'demon', weapon: 'maul', size: 1.32, bulk: 1.6, short: true },
    moves: [{ clip: ['overhead', 'overhead'], winds: [1.05, 0.66], dmg: [1, 1.3], size: 1.4, from: 5 }, { clip: ['spin'], winds: [0.95], dmg: [1.3], size: 1.4 }, { clip: ['overhead'], winds: [1.15], dmg: [1.1], many: 6, from: 7 }],
    sign: { clip: ['overhead', 'overhead', 'overhead', 'spin'], winds: [1.0, 0.6, 0.6, 0.66], dmg: [0.9, 0.9, 1.1, 1.3], size: 1.45, from: 6 }, run: 3.4, every: 1.2,
    intro: '이 문은 백 년 동안 열린 적이 없다.', half: '문이... 흔들린다!', win: '열렸구나... 백 년 만에.', lose: '백 년 더 기다려라.' },
  { name: '독고준', call: '전원, 포위하라!', nick: '마교 대주', el: 'fire', fig: { robe: '#1f1a28', robe2: '#c23a2a', sash: '#ffcf8a', hat: 'crown', hatColor: '#c23a2a', hatColor2: '#4a120c', mask: 'red', weapon: 'dao', size: 1.16, bulk: 1.15 },
    moves: [{ clip: ['slashR', 'slashL', 'slashR', 'overhead'], winds: [0.7, 0.32, 0.32, 0.46], dmg: [0.5, 0.5, 0.5, 1.1], size: 1.2 }, { clip: ['thrust'], winds: [0.85], dmg: [1.1], fan: 5, size: 1.25, from: 7 }],
    sign: { clip: ['thrust', 'overhead', 'spin'], winds: [0.82, 0.62, 0.56], dmg: [0.9, 1, 1.3], fan: 5, many: 6, size: 1.3, from: 8 }, run: 4, every: 0.9,
    intro: '천 명을 뚫고 온 게 너 하나라고?', half: '병사들은 다 어디 갔지?', win: '천 명이 하나를 못 막다니.', lose: '끌고 나가라!' },
  { name: '무영', call: '뒤를 조심해라.', nick: '마교 우사', el: 'dark', fig: { robe: '#120e1a', robe2: '#5a4790', sash: '#a184ff', hat: 'veil', hatColor: '#120e1a', hatColor2: '#08060c', mask: 'ghost', weapon: 'twin', size: 1.08, bulk: 0.86 },
    moves: [{ clip: ['thrust', 'spin'], winds: [0.66, 0.44], dmg: [0.9, 1], size: 1.5, from: 8 }, { clip: ['slashR', 'slashL', 'slashR', 'slashL', 'slashR', 'spin'], winds: [0.66, 0.26, 0.26, 0.26, 0.26, 0.44], dmg: [0.36, 0.36, 0.36, 0.36, 0.36, 1.1], size: 1.15 }],
    sign: { clip: ['thrust', 'thrust', 'thrust', 'thrust', 'spin'], winds: [0.74, 0.4, 0.4, 0.4, 0.5], dmg: [0.6, 0.6, 0.6, 0.8, 1.3], size: 1.5, from: 8 }, run: 4.5, every: 0.75,
    intro: '내 그림자를 본 자는 많지 않다.', half: '내가 보이는 건가?', win: '그림자도 언젠가는 지는군.', lose: '뒤를 조심하라고 했을 텐데.' },
  { name: '흑풍', call: '천마님께 가는 길은 여기까지다.', nick: '마교 좌사', el: 'dark', fig: { robe: '#1a1424', robe2: '#c9962f', sash: '#7a3ab0', hat: 'horn', hatColor: '#8a3ad0', hatColor2: '#2a0840', mask: 'demon', weapon: 'glaive', size: 1.24, bulk: 1.2, wide: true },
    moves: [{ clip: ['slashR', 'spin', 'overhead'], winds: [0.76, 0.46, 0.56], dmg: [0.6, 0.9, 1.2], size: 1.3 }, { clip: ['overhead'], winds: [1.0], dmg: [1.1], many: 7, from: 8 }, { clip: ['thrust'], winds: [0.8], dmg: [1.2], fan: 5, size: 1.35, from: 8 }],
    sign: { clip: ['spin', 'spin', 'overhead', 'thrust'], winds: [0.84, 0.5, 0.6, 0.56], dmg: [0.8, 0.9, 1.1, 1.3], size: 1.4, many: 6, fan: 5, from: 8 }, run: 4, every: 0.9, arm: 2.8,
    intro: '백 합을 버티면 인정해 주마.', half: '벌써 백 합인가.', win: '인정한다. 가라, 천마님께서 기다리신다.', lose: '백 합도 못 버티는군.' },
  { name: '구천강', call: '드디어 왔구나.', nick: '천마', el: 'dark', fig: { robe: '#0e0a16', robe2: '#8a3ad0', sash: '#ffcf6b', hat: 'horn', hatColor: '#ffcf6b', hatColor2: '#5a1a8a', mask: 'demon', weapon: 'sword', size: 1.32, bulk: 1.15, wide: true, cape: 'tiger' },
    moves: [{ clip: ['slashR', 'slashL', 'slashR', 'spin'], winds: [0.68, 0.3, 0.3, 0.44], dmg: [0.5, 0.5, 0.5, 1.2], size: 1.3 }, { clip: ['overhead'], winds: [0.98], dmg: [1.1], many: 9, from: 9 }, { clip: ['thrust', 'thrust'], winds: [0.8, 0.46], dmg: [0.95, 1.1], fan: 5, size: 1.4, from: 8 }, { clip: ['overhead'], winds: [1.5], dmg: [2.2], size: 2 }],
    sign: { clip: ['spin', 'thrust', 'overhead', 'spin', 'overhead'], winds: [0.86, 0.5, 0.56, 0.5, 0.7], dmg: [0.9, 0.9, 1, 1, 1.5], size: 1.45, many: 8, fan: 7, from: 9 }, run: 4.2, every: 0.8,
    intro: '객잔 앞에서부터 지켜보고 있었다. 어디 보여 보아라.', half: '좋다. 이제 온 힘을 다하마.', win: '하늘 위에 하늘이 있었구나. 강호는 이제 네 것이다.', lose: '하늘은 아직 높다. 다시 올라오너라.', title: '천하제일인' },
];
for (const r of FAR) WHO.push(...r.who);
export const plainTitle = (m) => (m.nick ? `${m.nick} ${m.name}` : m.name), masterTitle = (m) => (m.deep ? `${DEPTH.name[m.deep]} ${m.name}` : plainTitle(m)); // 악몽과 지옥의 보스는 '악몽 만복'처럼 짧게 불러요

// ───────── 스테이지 ─────────
// 지역 스물에 다섯씩, 모두 백이에요. 앞의 여섯 지역은 전직 단계와 짝이지만, 앞 보스만 이기면 전직하지 않아도 먼저 갈 수 있어요. 7지역부터는 far.js에 있어요
const PLACE = [
  ['객잔 앞길', '산적 소굴', '갈대 고개', '장사 마당', '산군 바위'],
  ['대숲 입구', '독사 굴', '깊은 대숲', '검객의 숲', '나무다리'],
  ['산채 입구', '무사 숙소', '산채 뒷길', '친위대 막사', '방주의 뜰'],
  ['눈 덮인 고개', '산도적 굴', '얼음 길', '빙궁 안뜰', '빙궁 대전'],
  ['붉은 숲 입구', '혈교 소굴', '핏빛 계곡', '혈교 제단', '혈마의 뜰'],
  ['총단 정문', '마교 병영', '어둠의 회랑', '호법의 방', '천마전'],
  ...FAR.map((r) => r.place),
];
const PACK = [ // 스테이지마다 나오는 졸개. 되풀이한 만큼 자주 나와요
  ['mong', 'mong', 'nat'], ['mong', 'mong', 'nat', 'geom'], ['geom', 'geom', 'hunt'], ['deok', 'ssang'], ['ssang', 'geom', 'hunt'],
  ['juk', 'juk', 'chang'], ['juk', 'juk', 'dok'], ['veil', 'chang', 'dok'], ['maul', 'veil'], ['jang', 'jang', 'veil'],
  ['musa', 'musa', 'pasu'], ['musa', 'musa', 'jagaek'], ['kal', 'jagaek', 'pasu'], ['chinwi', 'jangsu'], ['chinwi', 'kal', 'kal'],
  ['seol', 'seol', 'neuk'], ['seol', 'seol', 'neuk'], ['bmusa', 'bmusa', 'bchang'], ['bhowi', 'byeok'], ['bhowi', 'bmusa', 'bchang'],
  ['hjol', 'hjol', 'hdo'], ['hjol', 'hjol', 'hdok'], ['hssang', 'hdo', 'hdok'], ['hjeong', 'hcheol'], ['hjeong', 'hssang', 'hdo'],
  ['mmusa', 'mmusa', 'mchang'], ['mmusa', 'mmusa', 'mja'], ['mja', 'msul', 'mchang'], ['mho', 'mgeo'], ['mho', 'mja', 'mmusa'],
  ...FAR.flatMap((r) => r.pack),
];
// 지역의 다섯 스테이지마다: 보스와 싸우는 시간 어림(초), 보스의 공격력. 도전은 언제든 할 수 있고 막는 것은 보스의 세기뿐이에요
// 어느 보스든 바로 앞 보스보다 세게 맞췄어요. 정예와 지역의 마지막 보스는 더 큰 벽이라, 거기서 레벨과 장비와 강화를 쌓고 가야 해요. 맨 처음 보스(1-1)만 가벼워요
const SECS = [20, 22, 25, 30, 40], BITE = [1.15, 1.15, 1.15, 1.2, 1.25];
const round3 = (n) => { const u = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 1); return Math.round(n / u) * u; }; // 권장 전투력은 앞의 두 자리만 남겨요
export const lvShow = (zone, lv) => lv + Math.max(0, zone - JOB_MAX) * JOB_LV; // 화면에 적는 적의 레벨. 7지역부터는 마지막 직업의 레벨처럼 서른을 넘어서 이어져요
function forceAt(i) { // i째 스테이지의 보스와 권장 전투력. 마지막 스테이지를 넘어서도 이어져서 악몽과 지옥의 세기로도 써요
  const zone = Math.floor(i / PER), n = i % PER, lv = STEP_LV * (n + 1), L = zone * JOB_LV + lv, h = due(L), sk = skillK(zone), secs = i ? SECS[n] : 14, bite = i ? BITE[n] : 1;
  return {
    zone, lv, L, need: round3(h.power * Math.sqrt((secs / 20) * bite) * wall(zone) ** 0.875 * 1.15),
    hp: Math.round(h.atk * (1.5 * h.haste + sk * 1.35) * 0.55 * secs * wall(zone) * CRAFT_K), atk: h.hp * (1 + h.def / DEF) * 0.06 * bite * wallA(zone),
  };
}
export const STAGES = WHO.map((D, i) => {
  const { lv, L, need, hp, atk } = forceAt(i), zone = Math.floor(i / PER), n = i % PER, kind = PLAN[n];
  return {
    i, zone, n, kind, K: KIND[kind], no: `${zone + 1}-${n + 1}`, name: PLACE[zone][n], lv: [lv - STEP_LV + 1, lv], foes: PACK[i], land: FAR[zone - 6] ? FAR[zone - 6].land[n] : null, // land: 7지역부터의 하늘과 바람, 땅이 없을 때 빌려 쓸 땅(like)
   
    set: i + 1, ilv: L, need, // 여기서 나오는 벌, 그 장비의 레벨, 권장 전투력
    boss: { ...D, stage: i, big: n === PER - 1, lv: lvShow(zone, lv), full: L, hp, atk },
  };
});
export const stageHome = () => STAGES[clamp(S.stage, 0, STAGES.length - 1)], stageNow = () => arena.st || stageHome(); // Home은 고른 스테이지, Now는 지금 싸우는 곳. 던전과 탑에서는 가짜 스테이지예요
export function stageLock(i) { // 아직 못 가는 까닭. 갈 수 있으면 빈 글
  return i > S.top ? `${STAGES[i - 1].boss.name} 격파 필요` : ''; // 앞 보스만 이기면 열려요. 레벨이나 전직으로는 막지 않아요
}
// ───────── 악몽과 지옥(depth.js) ─────────
// 이긴 보스는 더 세게 다시 만날 수 있어요. 카드에 올려 둔 단계(shown)는 저장하지 않고, 스테이지를 옮길 때마다 새로 골라요
const shown = { i: -1, d: 0 }, deeper = new Map(), beyond = new Map();
const aheadOf = (i, d) => { const k = i + d * DEPTH.step; if (!beyond.has(k)) beyond.set(k, forceAt(k)); return beyond.get(k); };
export const needOf = (i, d = 0) => (d ? aheadOf(i, d).need : STAGES[i].need); // 그 단계의 권장 전투력
export const deepOpen = (i) => openTo(i < S.top, S.dm[i]), deepNext = (i) => nextOf(i < S.top, S.dm[i]); // 도전할 수 있는 가장 깊은 단계, 아직 못 이긴 다음 단계(없으면 0)
export function deepAt(i = stageHome().i) { // 그 스테이지의 카드에 올라 있는 단계
  const top = deepOpen(i); if (!top) { shown.i = -1; return 0; } if (shown.i !== i) { shown.i = i; shown.d = aimAt(S.dm[i], power(), (d) => needOf(i, d)); } return Math.min(shown.d, top);
}
export function deepTurn(i = stageHome().i) { const d = turnTo(deepAt(i), deepOpen(i)); shown.i = i; shown.d = d; return d; } // 카드의 낱말을 눌렀어요
export const deepPick = (i, d) => { shown.i = i; shown.d = d; }; // 맛보기 판(?deep)이 써요
export function bossOf(st = stageNow(), d = st.arena ? 0 : deepAt(st.i)) { // 그 단계의 보스. 표에 있는 보스는 건드리지 않고 베껴 써요
  if (!d) return st.boss; const key = `${st.i}:${d}`; if (deeper.has(key)) return deeper.get(key);
  const F = aheadOf(st.i, d), b = st.boss, D = { ...b, deep: d, lv: b.lv + d * DEPTH.step * STEP_LV, full: F.L, hp: F.hp, atk: F.atk, fig: { ...b.fig, size: (b.fig.size || 1) * DEPTH.size[d] } }; deeper.set(key, D); return D;
}
export const autoNeed = (i, d) => needOf(i, d) * DEPTH.auto[d]; // 자동으로 도전할 전투력
export const firstWin = (D) => (D.deep ? S.dm[D.stage] < D.deep : D.stage >= S.top); // 이번 생에 처음 이기는 것인지. 상을 주기 전에 불러요
export function deepWon(D, auto) { // 악몽이나 지옥을 이겼어요
  const i = D.stage, first = firstWin(D); if (first) S.dm[i] = D.deep; if (auto) { shown.i = i; shown.d = keepAt(D.deep, S.dm[i], power(), (d) => autoNeed(i, d)); } else if (first) shown.i = -1; // 다시 이긴 것이면 고른 단계를 그대로 둬요
}
const lvIn = (z) => full() - z * JOB_LV; // 주인공의 레벨을 그 지역의 눈금으로
const LAST = STAGE_N - 1; // 마지막 스테이지에는 끝이 없어요. 레벨 30을 넘으면 졸개도 장비도 따라 세져요
// 졸개의 레벨은 스테이지마다 정해져 있어요. 막 들어가면 버겁고, 거기서 오래 사냥하면 쉬워져요. 첫 사냥터만 주인공을 따라와요
export function foeLv(st) {
  if (st.arena) return rint(st.lv[0], st.lv[1]);
  if (st.i === 0) return clamp(lvIn(0) + rint(-1, 1), st.lv[0], st.lv[1]);
  const top = st.i === LAST ? Math.max(st.lv[1], lvIn(st.zone)) : st.lv[1]; return rint(top - 2, top);
}
export const ilvOf = (st) => (st.i === LAST ? Math.max(st.ilv, full()) : st.ilv);

// ───────── 얻는 것 ─────────
export const expNeed = (L = full()) => Math.round(killsAt(L) * (6 + 2 * L)); // 다음 레벨까지 드는 경험치
export const expNow = () => (capped() ? expNeed() : Math.floor((S.lv - level()) * expNeed() + 1e-6));
export function gainExp(y) { // y는 레벨의 몇 배인지. 레벨 30이면 전직할 때까지 안 올라요
  if (capped()) return { exp: 0, up: 0 };
  const a = level(), exp = Math.max(1, Math.round(y * expNeed())); S.lv += y; if (S.job < JOB_MAX) S.lv = Math.min(S.lv, JOB_LV); return { exp, up: level() - a };
}
export function gainKills(n) { // 보통 졸개 n마리 몫의 경험치. 레벨마다 드는 수가 달라서 한 레벨씩 나눠 더해요
  const a = level(); let exp = 0; for (let i = 0; i < 300 && n > 0.01 && !capped(); i++) { const k = killsAt(full()), use = Math.min(n, Math.max(1 - (S.lv - level()), 1e-4) * k); exp += gainExp(use / k).exp; n -= use; } return { exp, up: level() - a };
}
export function gainCoin(n) { n = Math.round(n); S.coin += n; return n; }
export function rollGrade(odds, min = 0) { let r = rnd(odds.slice(min).reduce((a, b) => a + b, 0)); for (let g = min; g < odds.length; g++) if ((r -= odds[g]) <= 0) return g; return min; }
const WORTH = [1, 2, 3, 5, 9, 16, 30], sellOf = (g, p) => Math.round(5 * WORTH[g] * (1 + 0.2 * p)); // 등급마다 파는 값
export const favOf = (st) => (HUNT.fav.on ? SLOT_IDS[st.i % SLOT_IDS.length] : ''); // 특산: 그 스테이지에서 잘 나오는 칸. 차례로 돌아가서 한 지역의 다섯 스테이지가 저마다 다르고, 두 지역이면 여섯 칸이 다 나와요
export const slotFor = (st, not = [], fav = '') => { // 어느 칸이 나올지. 아직 이 스테이지의 것을 못 모은 칸이 세 배로 잘 나와요. fav: 더 잘 나오는 칸
  const list = SLOT_IDS.filter((k) => !not.includes(k)), w = list.map((k) => (hasPiece(st.i, k) ? 1 : 3) * (k === fav ? HUNT.fav.k : 1)); let r = rnd(w.reduce((a, b) => a + b, 0));
  for (let i = 0; i < list.length; i++) if ((r -= w[i]) <= 0) return list[i]; return list[0];
};
// ───────── 인벤토리 ─────────
// 그 스테이지의 장비 하나를 인벤토리에 넣어요. 자동 판매 등급보다 낮고 입은 것보다 약하면 바로 팔아요. 가득 차면 가장 싼 것부터 팔아요
// 돌려주는 값: { slot, g, s: 어느 벌, u: 고유 무기면 몇째 것인지(아니면 -1), first: 그 고유 무기를 처음 얻었는지, name, tag: 바닥에 쓸 짧은 이름, better: 입은 것보다 센지, up: 끼면 오르는 전투력, coin: 판 값(안 팔았으면 0), fresh: 처음 모은 것인지, done: 이걸로 그 스테이지의 도감을 다 채웠는지, book: 그 스테이지의 이름 }
const locked = (it) => ({ ...(it.dp ? { dp: it.dp } : {}), ...(it.lock ? { lock: 1 } : {}), ...(it.rf ? { rf: it.rf } : {}) }), asWorn = (it) => ({ g: it.g, p: it.p, up: S.gear[it.k].up, s: it.s, o: it.o || [], ...locked(it) });
export function lockIt(it) { if (it.lock) delete it.lock; else it.lock = 1; rev++; return !!it.lock; } // 잠근 장비는 자동 판매와 일괄 판매에서 빠져요. 입고 있는 것도 잠글 수 있어요
export const wearing = (it) => ({ ...S.gear, [it.k]: asWorn(it) }); // 그것을 꼈을 때의 차림
export const gainOf = (it) => force(wearing(it)) - force();
const EVEN = 0.02; // 전투력 차이가 이보다 작고 금빛 줄이 서로 다르면 취향대로 고를 장비예요. 그때는 ▲를 안 붙이고 둘을 나란히 보여 줘요
export const evenOf = (it, gain = gainOf(it)) => { const a = giltOf(it), b = giltOf(S.gear[it.k]); return !!a && !!b && a[0] !== b[0] && Math.abs(gain) < force() * EVEN; };
const weak = (it) => { const d = gainOf(it); return d <= 0.5 && !evenOf(it, d); }; // 저절로 팔아도 되는 것: 입은 것보다 약한 장비. 취향대로 고를 것은 남겨 둬요
export const seen = (it) => { if (it.n) { it.n = 0; rev++; } }; // 새로 얻은 표시를 지워요
export const priceOf = (it) => sellOf(it.g, it.p);
export function giveGear(slot, st, g, k = rnd(0.9, 1.1), want = '') {
  const bit = 1 << SLOT_IDS.indexOf(slot), had = S.own[st.i], it = { k: slot, g, p: gearP(ilvOf(st), g, k), s: st.set, o: st.gold ? sureGilt(slot, g, rollOpts(slot, g, want)) : rollOpts(slot, g, want), n: 1, ...(st.deep ? { dp: st.deep } : {}) }, u = uniqOf(slot, it), gain = gainOf(it), even = evenOf(it, gain), first = u >= 0 && !S.uq[u]; rev++;
  S.own[st.i] = had | bit; if (u >= 0) { S.uq[u] = Math.max(S.uq[u], g); S.hunt[u] = 0; }
  const r = { slot, g, s: it.s, u, dp: st.deep || 0, first, name: gearName(slot, it), tag: u >= 0 || g > 3 ? gearName(slot, it) : wareName(slot, it.s), better: gain > 0.5 && !even, even, gilt: !!giltOf(it), up: Math.max(1, Math.round(gain)), coin: 0, fresh: !(had & bit), done: had !== BOOK_ALL && S.own[st.i] === BOOK_ALL, book: `${st.no} ${st.name}` };
  if (u >= 0) Object.assign(r, gemDrop(u, first)); // 거듭 얻은 고유 무기에는 별이 붙어요(soul.js)
  if (!r.better && !even && g < Math.min(4, S.low)) { r.coin = gainCoin(priceOf(it)); return r; }
  S.bag.push(it); if (S.bag.length > bagMax()) { const out = S.bag.filter((q) => !q.lock && gainOf(q) <= 0.5).sort((a, b) => priceOf(a) - priceOf(b))[0] || S.bag.find((q) => !q.lock) || S.bag[0], got = sell(out); if (out === it) r.coin = got; } return r; // 방금 얻은 것이 팔렸으면 팔았다고 알려요
}
let bestKey = '', best = null; // 다시 고르지 않게 기억해 둬요
export function bestOf() { // 인벤토리에서 끼면 전투력이 가장 많이 오르는 것. 없으면 null
  const key = `${rev}|${growKey()}|${S.bag.length}|${full()}|${S.way}`; if (key === bestKey) return best; bestKey = key; best = null; let v = 0.5; for (const it of S.bag) { const d = gainOf(it); if (d > v) { v = d; best = it; } } return best;
}
// 화면에 '더 좋은 장비'로 알릴 것. 닫은 칸은 그때보다 높은 등급이 나올 때까지 알리지 않고, 전투력이 1%도 안 오르는 것도 알리지 않아요
let tipKey = '', tip = null;
export function offer() {
  const key = `${rev}|${growKey()}|${S.bag.length}|${full()}|${S.way}|${SLOT_IDS.map((k) => S.hush[k] ?? '').join()}`; if (key === tipKey) return tip; tipKey = key; tip = null; let v = force() * 0.01;
  for (const it of S.bag) if (it.g > (S.hush[it.k] ?? -1)) { const d = gainOf(it); if (d > v && !evenOf(it, d)) { v = d; tip = it; } }
  return tip || (tip = S.bag.find((it) => it.n && it.g > (S.hush[it.k] ?? -1) && evenOf(it)) || null); // 더 센 것이 없으면 취향대로 고를 것을 한 번 보여 줘요
}
export const hushIt = (it) => { if (evenOf(it)) seen(it); else S.hush[it.k] = it.g; }; // 취향대로 고를 것을 닫으면 그것만 다시 안 보여 줘요
export function wear(it) { // 끼고, 입고 있던 것은 그 자리에 넣어요. 돌려주는 값은 달라진 전투력
  const i = S.bag.indexOf(it); if (i < 0) return 0; const was = power(), now = S.gear[it.k]; S.gear[it.k] = asWorn(it); rev++;
  if (now.s) S.bag[i] = { k: it.k, g: now.g, p: now.p, s: now.s, o: now.o || [], n: 0, ...locked(now) }; else S.bag.splice(i, 1); return power() - was;
}
export function wearBest() { // 가장 세지는 차림으로. 바꾼 수를 돌려줘요. 닫아 둔 알림도 다시 켜요
  let n = 0; S.hush = {}; for (let it = bestOf(); it && n < 30; it = bestOf()) { wear(it); n++; } return n;
}
export function sell(it) { const i = S.bag.indexOf(it); if (i < 0) return 0; S.bag.splice(i, 1); rev++; return gainCoin(priceOf(it)); }
// 자동 판매: 갈아입고 나서 약해진 것도 같이 팔아요. 전설 이상은 남겨요. 판 수와 은자를 돌려줘요
export function sweep() { const list = S.bag.filter((it) => !it.lock && it.g < Math.min(4, S.low) && weak(it)); let coin = 0; for (const it of list) coin += sell(it); return { n: list.length, coin }; }
export const junk = () => S.bag.filter((it) => !it.lock && it.g < 4 && weak(it)); // '일괄 판매'에서 먼저 골라 두는 것: 입은 것보다 약한 장비. 전설 이상은 손으로 고르면 팔려요
let dry = 0; // 장비가 안 나온 만큼. 오래 안 나오면 꼭 나와요
const DRY = 80; // 장비 없이 이만큼 잡으면 하나는 꼭 나와요
const SURE = 2000; // 영웅 이상 없이 이만큼 잡으면 다음 장비는 영웅이에요(어림). 소굴의 졸개는 0.4마리, 정예는 여섯 마리로 쳐요
// 고유 무기: 그 스테이지의 졸개에게서 아주 드물게 나와요. 못 얻은 채로 오래 잡으면 꼭 나와요. 한 마리의 몫은 소굴이 0.4, 정예가 6이에요
export const UQ_ODDS = 0.0004, UQ_SURE = 4000, UQ_G = [0, 0, 0, 0, 80, 17, 3]; // 한 마리마다의 확률, 꼭 나오는 수, 등급이 나오는 몫(어림)
const uqK = () => 1 + qiV('uniq'), fineK = () => 1 + qiV('fine'), finer = (odds) => odds.map((v, g) => (g > 2 ? v * fineK() : v)); // 내공이 올려 주는 고유 무기의 몫, 영웅 이상의 몫, 그것을 얹은 등급표
export const uqLeft = (i) => Math.max(1, Math.ceil((UQ_SURE - S.hunt[i]) / (STAGES[i].K.w * uqK()))); // 꼭 나오기까지 남은 마리 수
// 졸개 한 마리, 상자 하나마다 불러요. sure면 꼭 나와요. min은 가장 낮은 등급. 처음 마흔 마리까지는 잘 떨어져요
export const dropMore = (st) => 1 + allSum().drop + LEGEND.charm.v * legendOn('charm') + starGain(st.i); // 장비 드롭을 늘리는 것을 모두 더한 배수. 지역 보물이 써요
export function rollDrop(st = stageNow(), sure = false, min = 0, want = '') { // want: 우두머리와 정예의 재주에 딸린 효과. 그 효과가 붙는 칸의 장비로 나와요
  const K = st.K, more = 1 + allSum().drop + LEGEND.charm.v * legendOn('charm') + starGain(st.i); S.dryG += K.w * fineK(); dry += K.w; S.hunt[st.i] += K.w * uqK();
  if (!sure && (S.hunt[st.i] >= UQ_SURE || chance(UQ_ODDS * K.w * more * uqK()))) return giveGear('sword', st, rollGrade(UQ_G));
  if (!sure && !chance(K.drop * more * (S.masks <= 40 ? 3 : 1)) && dry < DRY) return null;
  dry = 0; const g = rollGrade(finer(K.odds), S.dryG >= SURE ? Math.max(3, min) : min); if (g > 2) S.dryG = 0;
  const fav = sure ? '' : favOf(st); let slot = slotFor(st, [], fav); if (want && !OPT[want].at.includes(slot)) { if (slot === fav) want = ''; else slot = pick(OPT[want].at); } return giveGear(slot, st, g, undefined, want); // 특산이 나왔으면 재주에 딸린 효과보다 그 칸이 먼저예요
}
// 보스를 이긴 상을 다 주고 무엇을 받았는지 돌려줘요. first가 거짓이면 다시 잡은 것이라 덜 줘요. gears: 받은 장비들(좋은 것부터)
export const TALLY = 500; // 이만큼 잡을 때마다 처치 보상(희귀 이상 장비 하나)
const RE = [[0, 30, 50, 17.6, 2, 0.35, 0.05], [0, 0, 58, 33, 7.5, 1.3, 0.2]]; // 다시 잡았을 때 등급이 나오는 몫: 보통 보스, 지역의 우두머리
export const crownG = (st) => (st.zone > 13 ? 6 : st.zone > 2 ? 5 : 4); // 지역의 우두머리를 처음 이기면 꼭 주는 등급: 앞의 세 지역은 전설, 그 뒤는 신화, 귀신 마을부터는 불멸
export function firstBlade() { S.gear.sword = { ...S.gear.sword, g: 2, p: gearP(ilvOf(STAGES[0]), 2), s: STAGES[0].set, o: rollOpts('sword', 2) }; rev++; } // 캐릭터를 처음 고르면 들고 시작하는 무기
function deepPrize(D, first) { // 악몽과 지옥의 상. 이름과 생김새와 도감은 그 스테이지의 것이고, 세기는 다섯이나 열 스테이지 뒤의 것이에요
  const d = D.deep, st = STAGES[D.stage], L = D.full, at = { ...st, ilv: L, deep: d, gold: first && d > 1 }, r = { first, deep: d, nick: null, gears: [], coin: 0, exp: 0, from: level(), to: 0 }, got = [];
  const give = (slot, g, k) => { got.push(slot); r.gears.push(giveGear(slot, at, g, k)); if (g > 2) S.dryG = 0; }, fine = (min, k) => { const slot = slotFor(st, got), g = rollGrade(RE[1], min); give(slot, slot === 'sword' ? Math.min(g, 3) : g, k); }; // 고유 무기는 제 몫으로만 나와요
  if (first) { give('sword', Math.max(rollGrade(UQ_G, d + 3), D.big ? crownG(st) : 0), 1.05); fine(3, 1.05); fine(3, 1.05); } // 처음이면 고유 무기 하나는 꼭: 악몽은 전설부터, 지옥은 신화부터
  else { if (chance(DEPTH.uniq[d])) give('sword', rollGrade(UQ_G)); else fine(3); if (d > 1) fine(2); }
  r.xin = gainXin(first ? (D.big ? XIN.big : XIN.boss) : XIN.again, st.zone + d); r.coin = gainCoin(first ? 40 + 20 * L : 10 + 6 * L);
  r.exp = gainKills(first ? Math.min(killsAt(full()) * 0.5, 400) : 40 * expGap(L)).exp; r.to = level(); return r;
}
export function giveGilt(st) { // 첫 우두머리가 떨구는 영웅 장비. 금빛 줄이 꼭 붙어요
  const slot = slotFor(st, ['sword']), r = giveGear(slot, st, 3, 1.1), it = S.bag[S.bag.length - 1]; if (!it || it.k !== slot || it.g !== 3 || giltOf(it)) return r;
  const id = pick(giltAt(slot)); it.o.push([id, giltV(id, 3)]); rev++; const d = gainOf(it); return { ...r, gilt: true, better: d > 0.5, up: Math.max(1, Math.round(d)) };
}
export function givePrize(D, first = true) {
  if (D.deep) return deepPrize(D, first);
  const st = STAGES[D.stage], L = D.full || 1, r = { first, nick: null, gears: [], coin: 0, exp: 0, from: level(), to: 0 };
  if (first && D.title) { S.nick = D.title; r.nick = D.title; }
  const lucky = !first && chance(D.big ? 0.1 : 0.05), got = [], list = first ? (D.big ? [crownG(st), 2, 2] : [3, 1, 1]) : [lucky ? rollGrade(UQ_G) : rollGrade(RE[D.big ? 1 : 0])]; // 처음 이기면 셋. 지역의 우두머리는 그 스테이지의 고유 무기를 꼭 줘요. 다시 이기면 하나이고, 가끔 고유 무기예요
  for (const g of list) { const slot = lucky || (first && g > 3) ? 'sword' : slotFor(st, got); got.push(slot); r.gears.push(giveGear(slot, st, g, first ? 1.05 : undefined)); if (g > 2) S.dryG = 0; }
  r.xin = gainXin(first ? (D.big ? XIN.big : XIN.boss) : XIN.again, st.zone);
  r.coin = gainCoin(first ? 40 + 20 * L : 10 + 6 * L);
  r.exp = gainKills(first ? Math.min(killsAt(full()) * 0.5, 400) : 40 * expGap(L)).exp; r.to = level(); return r;
}
// 난입 고수: 사냥하다 보면 이따금 뛰어들어 겨루자고 하는 떠돌이(rival.js). 주인공의 레벨에 맞춰 세지고, 열두 초쯤이면 이기는 체력이에요. 져도 잃는 것은 없어요
export function rivalOf(st, R) {
  const L = Math.max(st.ilv, full()), z = clamp(Math.ceil(L / JOB_LV) - 1, 0, ZONE_N - 1), h = due(L);
  return { ...R, rival: true, stage: st.i, big: false, lv: lvShow(z, L - z * JOB_LV), full: L, hp: Math.round(h.atk * (1.5 * h.haste + skillK(z) * 1.35) * 0.55 * 12 * wall(z) * CRAFT_K), atk: h.hp * (1 + h.def / DEF) * 0.055 * wallA(z) };
}
export function rivalPrize(D) { // 희귀 이상 장비 둘과 은자와 경험치. 드물게 하나가 그 스테이지의 고유 무기예요
  const st = STAGES[D.stage], lucky = chance(0.05), got = [], gears = [];
  for (let k = 0; k < 2; k++) { const u = lucky && !k, slot = u ? 'sword' : slotFor(st, got), g = rollGrade(u ? UQ_G : RE[1]); got.push(slot); if (g > 2) S.dryG = 0; gears.push(giveGear(slot, st, g, 1.05)); }
  return { gears, xin: gainXin(XIN.rival, st.zone), coin: gainCoin(30 + 18 * st.ilv), exp: gainKills(60 * expGap(D.full)).exp };
}
// ───────── 사냥의 박자(hunt.js) ─────────
export function killPay(st = stageNow()) { // 지금 스테이지의 졸개 한 마리가 주는 몫. 구슬과 일망타진과 대두목의 상을 이것으로 세요
  const lv = foeLv(st), n = st.foes.length, hot = burnOn(st.i), m = hot ? BURN.gain : 1, r = { exp: 0, coin: 0 }; for (const k of st.foes) { const q = foeStats(k, lv, st.zone, st.K); r.exp += (m * q.exp * expGap(st.zone * JOB_LV + lv, hot ? BURN.gap : undefined)) / n; r.coin += (m * q.coin) / n; } return r; // 불타는 사냥터에서는 그만큼 커요
}
export function daeOf(st = stageNow()) { // 대두목. 권장 전투력의 주인공이 secs초쯤에 이기는 체력이에요. 전투력이 그 8할이면 secs의 1.25배쯤 걸려요. 레벨은 주인공을 따라가되 그 지역의 레벨을 넘지 않아요
  const D = HUNT.dae, z = st.zone, L = st.i === LAST ? ilvOf(st) : clamp(full(), st.i ? st.ilv : 1, (z + 1) * JOB_LV), h = due(L), up = st.need / due(st.ilv).power; // up: 권장 전투력이 그 레벨의 어림보다 몇 배인지
  return { lv: lvShow(z, L - z * JOB_LV), full: L, hp: Math.round(h.atk * (1.5 * h.haste + skillK(z) * 1.35) * D.secs * up), atk: h.hp * (1 + h.def / DEF) * D.bite * wallA(z) };
}
export function daePrize(st) { // 희귀 이상 장비를 칸마다 하나씩. 하나는 영웅 이상이고, 드물게 하나가 그 스테이지의 고유 무기예요. gears: 좋은 것이 뒤에
  const D = HUNT.dae, lucky = chance(D.uniq), odds = finer(st.K.odds), got = [], gears = [];
  for (let k = 0; k < D.loot; k++) { const u = lucky && !k, slot = u ? 'sword' : slotFor(st, got.length < SLOT_IDS.length ? got : []), g = u ? rollGrade(UQ_G) : rollGrade(odds, k === 1 ? 3 : 2); got.push(slot); if (g > 2) S.dryG = 0; gears.push(giveGear(slot, st, g, 1.05)); }
  return { gears: gears.sort((a, b) => a.g - b.g), xin: gainXin(XIN.rival, st.zone) };
}
// ───────── 황금 도적(thief.js) ─────────
export const thiefPay = (st, mobs, secs) => { const lv = foeLv(st); let hp = 0, coin = 0; for (const k of st.foes) { const q = foeStats(k, lv, st.zone); hp += q.hp / st.foes.length; coin += q.coin / st.foes.length; } return { hp: Math.max(hp * mobs, (daeOf(st).hp * secs) / HUNT.dae.secs), coin }; }; // hp: 도적의 체력. 졸개 mobs마리 몫과, 권장 전투력의 주인공이 secs초 치는 몫 가운데 큰 쪽. coin: 졸개 한 마리의 은자. 정예와 소굴에서도 보통 졸개로 쳐요
const sackOdds = (st) => finer(st.K.odds).map((v, g) => (g > 2 ? v * THIEF.rare : v));
export function thiefGear(st, min) { const g = rollGrade(sackOdds(st), min); if (g > 2) S.dryG = 0; return giveGear(slotFor(st), st, g); } // 금자루에서 튀어나오는 것 하나
export function thiefPrize(st, n, min, best, uniq) { // 잡은 상. 하나는 best 등급 이상이고, uniq 확률로 하나가 그 스테이지의 고유 무기예요. 좋은 것이 뒤에
  const lucky = chance(uniq), got = [], gears = [];
  for (let k = 0; k < n; k++) { const u = lucky && !k, slot = u ? 'sword' : slotFor(st, got.length < SLOT_IDS.length ? got : []), g = u ? rollGrade(UQ_G) : rollGrade(sackOdds(st), k === 1 ? best : min); got.push(slot); if (g > 2) S.dryG = 0; gears.push(giveGear(slot, st, g, 1.05)); }
  return gears.sort((a, b) => a.g - b.g);
}
// ───────── 무한의 탑 ─────────
// 층마다 지금 사냥터의 졸개가 떼로 몰려오고, 다섯 층마다 떠돌이 고수(rival.js)가 하나 막아서요. 층이 곧 적의 레벨이라 어느 사냥터에서 들어가도 세기는 같아요
// lv0·lv: 1층의 레벨과 한 층에 오르는 레벨, n: 한 층의 졸개 수(고수 앞으로 갈수록 둘씩 늘어요), boss: 몇 층마다 고수인지, hp·atk: 졸개의 세기에 곱하는 값, secs: 고수를 이기는 데 드는 초(어림), coin: 층을 깨면 주는 은자(밑값, 레벨마다), rest: 다음 층까지의 틈(초), stall: 이만큼 아무도 못 잡으면 먼 적을 가까이 다시 불러요
export const TOWER = { lv0: 4, lv: 2, n: 12, boss: 5, hp: 1, atk: 1, secs: 12, coin: [10, 6], rest: 0.9, stall: 12 };
const towerL = (f) => TOWER.lv0 + TOWER.lv * f, towerZ = (L) => Math.max(0, Math.ceil(L / JOB_LV) - 1);
export const towerBossAt = (f) => f % TOWER.boss === 0, towerN = (f) => (rise.on && faceOf(f) ? faceN(faceOf(f).n, f) : TOWER.n + 2 * (f % TOWER.boss)), towerCoin = (f) => Math.round((TOWER.coin[0] + TOWER.coin[1] * towerL(f)) * (towerBossAt(f) ? 3 : 1) * towerLow(f));
const towerLow = (f) => (rise.on && f <= rise.was ? CLIMB.low : 1); // 벌써 깬 층은 은자를 조금만 줘요
export const towerBig = (f) => (rise.on && faceOf(f) ? faceN(faceOf(f).big, f) : 0), towerRich = (f) => (rise.on && faceOf(f) ? faceN(faceOf(f).rich, f) : 0); // 그 층에 섞여 나오는 정예와 우두머리의 수
export function towerStage(f) { // f층의 가짜 스테이지. 땅과 졸개의 생김새는 고른 스테이지의 것이고 세기만 그 층의 것이에요. zone은 고른 스테이지의 것을 그대로 둬서(졸개의 말, 지도와 도감이 여는 탭) 지역의 벽은 K에 곱해 넣어요
  const home = stageHome(), L = towerL(f), zt = towerZ(L), zh = home.zone, lv = L - zh * JOB_LV, H = KIND.horde;
  const K = { ...H, max: 16, low: 10, pack: [6, 8], see: 16, drop: 0, hp: (H.hp * TOWER.hp * mobK(zt) * wall(zt)) / (mobK(zh) * wall(zh)), atk: (H.atk * TOWER.atk * wallA(zt)) / wallA(zh) };
  const F = rise.on ? faceOf(f) : null; if (F) Object.assign(K, { max: F.max, low: F.low, pack: F.pack, hp: K.hp * F.hp * risePay(), atk: K.atk * F.atk, coin: (H.coin || 1) * towerLow(f), big: ELITE }); // 혼을 쌓으며 오르는 탑은 층마다 얼굴이 달라요(climb.js)
  return { ...home, arena: 'tower', floor: f, kind: 'horde', K, lv: [lv, lv] };
}
export function towerBoss(f, R) { // 다섯 층마다 막아서는 고수. 난입 고수(rivalOf)와 같은 셈이고 레벨만 그 층의 것이에요
  const L = towerL(f), z = towerZ(L), h = due(L);
  return { ...R, trial: true, stage: stageHome().i, big: false, lv: lvShow(z, L - z * JOB_LV), full: L, hp: Math.round(h.atk * (1.5 * h.haste + skillK(z) * 1.35) * 0.55 * TOWER.secs * wall(z) * CRAFT_K * risePay()), atk: h.hp * (1 + h.def / DEF) * 0.055 * wallA(z) };
}
export function giveSoul(i) { // 탑에서 가져온 혼 하나. 처음이면 그 고유 무기를 전설로 얻고, 있던 것이면 하나 더 얻은 것이 돼요. 돌려주는 값은 soul_run.js의 got과 같은 꼴이에요
  const first = !(S.uq[i] > 0); if (first) { S.uq[i] = 4; S.hunt[i] = 0; } rev++; return { u: i, first, name: uniqName(i), ...gemDrop(i, first) };
}
export function towerPrize() { // 고수를 이긴 층에서 주는 장비 하나. 고른 스테이지의 것이고 희귀 이상이에요
  const st = stageHome(), g = rollGrade(RE[1]); if (g > 2) S.dryG = 0; return giveGear(slotFor(st), st, g, 1.05);
}
// ───────── 은자로 사는 것 ─────────
// 장비 상자: 고른 칸의 장비가 나와요. 지금 스테이지의 것이라 무기의 전설 이상은 그 스테이지의 고유 무기예요. 열 개를 한꺼번에 열면 하나는 꼭 영웅 이상이에요
export const BOX = [0, 0, 68, 27, 4.2, 0.7, 0.1]; // 등급이 나오는 몫(%)
export const boxCost = (n = 1) => Math.round(3 + 6 * ilvOf(stageHome())) * 10 * n;
export function openBox(slot, n = 1) { // 받은 장비들. 은자가 모자라면 null
  const st = stageHome(), cost = boxCost(n), out = []; if (S.coin < cost) return null; S.coin -= cost; let good = false;
  for (let i = 0; i < n; i++) { const g = rollGrade(BOX, n > 9 && i === n - 1 && !good ? 3 : 2); if (g > 2) good = true; out.push(giveGear(slot, st, g)); } return out;
}
// 재련: 끼고 있는 장비의 효과 한 줄을 바꿔요. 처음 고른 줄만 계속 바꿀 수 있고 할수록 비싸져요. 새 효과 둘이 나오고, 지금 것을 그대로 둬도 돼요. 무기의 속성은 속성끼리 바뀌어요
const REFORGE = [1, 1, 1, 1.6, 2.4, 3.2, 4];
export const canReforge = (slot) => S.gear[slot].s > 0 && S.gear[slot].o.length > 0;
export const reforgeLine = (slot) => (S.gear[slot].rf ? S.gear[slot].rf[0] : -1); // 바꿀 수 있는 줄. 아직 안 골랐으면 -1
const GILT_COST = 3; // 금빛 줄을 바꾸는 값은 보통 줄의 세 배. 금빛 줄은 금빛 줄끼리만 바뀌고, 다른 줄을 재련할 때는 건드리지 않아요
export const reforgeCost = (slot, line = reforgeLine(slot)) => { const g = S.gear[slot]; return (isGilt(g.o[line]) ? GILT_COST : 1) * Math.round((2 + 0.8 * (STAGES[Math.max(0, g.s - 1)].ilv + (g.dp || 0) * DEPTH.step * STEP_LV)) * REFORGE[g.g] * 1.25 ** (g.rf ? g.rf[1] : 0)) * 10; };
export function reforge(slot, line) { // 은자를 내고 새 효과 둘을 돌려줘요. 못 하면 null
  const g = S.gear[slot], cost = reforgeCost(slot, line), was = g.o[line]; if (!was || (g.rf && g.rf[0] !== line) || S.coin < cost) return null;
  S.coin -= cost; g.rf = [line, (g.rf ? g.rf[1] : 0) + 1];
  if (isGilt(was)) { const two = giltAt(slot, was[0]); return two.map((id) => [id, giltV(id, g.g)]); }
  const rest = g.o.filter((_, i) => i !== line).map((q) => q[0]), el = OPT[was[0]] && OPT[was[0]].el, busy = rest.some((id) => OPT[id] && OPT[id].el);
  const pool = Object.keys(OPT).filter((id) => OPT[id].at.includes(slot) && !rest.includes(id) && (slot === 'sword' && el ? OPT[id].el : !(OPT[id].el && busy))), a = pick(pool), more = pool.filter((id) => id !== a);
  return [a, more.length ? pick(more) : a].map((id) => [id, +(OPT[id].v * OPT_K[g.g] * rnd(0.9, 1.25)).toFixed(4)]);
}
export function setLine(slot, line, q) { S.gear[slot].o[line] = q; rev++; }
// 앱을 꺼 둔 동안 고른 스테이지에서 쌓인 것. 열두 시간까지(내공으로 늘려요). 1분이 안 되면 null
export function offline(ms) {
  const h = Math.min(restH(), ms / 3600000); if (h < 1 / 60) return null;
  const st = stageHome(), K = st.K, L = st.zone * JOB_LV + foeLv(st), from = level(), lv0 = S.lv, o = allSum(S.gear, false), k = 1 + qiV('idle'), n = 1000 * h ** 0.65 * k; // n: 보통 졸개로 친 수, k: 내공의 방치 보상
  const e = gainKills(n * (1 + o.exp) * expGap(L) * (K.exp / K.w / KIND.norm.exp)), coin0 = S.coin, gear = [], kills = Math.round(n / K.w), star0 = starOf(st.i); S.masks += kills;
  gainCoin(h ** 0.65 * (60 + 40 * L) * (1 + o.coin + starGain(st.i)) * k * rnd(0.9, 1.1)); hunted(st.i, kills);
  for (let i = 0; i < Math.min(5, Math.floor(h * K.meter[2])); i++) { const g = rollGrade(finer(K.odds)), d = giveGear(slotFor(st, [], favOf(st)), st, g); if (d.better || d.u >= 0) gear.push(d); }
  relicRest(st.zone, kills * K.w); // 지역 보물까지의 몫도 쌓여요
  S.hunt[st.i] = Math.max(S.hunt[st.i], Math.min(UQ_SURE * 0.9, S.hunt[st.i] + kills * K.w * uqK()));
  return { hours: h, name: st.name, exp: e.exp, lv0, from, to: level(), coin: S.coin - coin0, xin: gainXin(h ** 0.65 * XIN.rest * k, st.zone), gear, kills, star: starOf(st.i), starUp: starOf(st.i) - star0 };
}
