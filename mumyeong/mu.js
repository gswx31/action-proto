// 스킬과 빌드. 스킬 둘, 패시브 하나, 필살기 하나를 골라 끼우는 것이 빌드예요.
// 스킬 포인트는 따로 적어 두지 않고 셈해요: (레벨 - 1) + 따로 받은 것(S.bonus) - 여태 쓴 것. 그래서 초기화해도 잃거나 불어나지 않아요.
import { S, level } from './core.js';

export const KIND_NAME = { cho: '스킬', sim: '패시브', jeol: '필살기' };
export const MU_MAX = 10;
// 빌드 이름. 같은 결의 스킬이 둘 이상이면 그 이름으로 불러요
export const TAGS = {
  sword: { name: '검법', color: '#bfe4ff' },
  poison: { name: '독공', color: '#a6d977' },
  dart: { name: '암기', color: '#ffcf6b' },
  rush: { name: '필살기', color: '#ffe2a6' },
};
const I = (d, w = 2.6) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const P = (v) => Math.round(v * 100);
// zone: 해금되는 때(LOCK). cool: 다시 쓰기까지 걸리는 턴. tag: 대결 카드의 짧은 이름표. how(p): 세기가 p일 때의 효과.
// how의 숫자는 duel.js의 N과 짝이에요. 한쪽을 고치면 같이 고쳐요
export const MU = {
  // ── 스킬 ──
  kwae: { kind: 'cho', name: '쾌검', tags: ['sword'], zone: 0, cool: 2, tag: '3연속 베기', how: (p) => `공격력 ${P(0.5 * p)}% 베기 3회`, icon: I('M4 20Q16 17 20 3M13 21Q25 18 29 4M22 21Q34 18 38 5') },
  dokchim: { kind: 'cho', name: '독침', tags: ['poison', 'dart'], zone: 0, cool: 2, tag: '투척, 중독', how: (p) => `독침 2개, 개당 공격력 ${P(0.4 * p)}%, 중독 ${Math.round(3 * p)}`, icon: I('M4 9L27 4M10 19L33 14', 2.2) + '<path d="M27 1l9 1.500-7.500 5zM33 11l6.500 1.500-5.500 4.500z" fill="currentColor"/>' },
  ungi: { kind: 'cho', name: '운기조식', tags: ['rush'], zone: 0, cool: 3, tag: '내공, 체력 회복', how: (p) => `내공 +2, 체력 ${P(0.14 * p)}% 회복`, icon: I('M4 8q8-7 16 0t16 0M4 17q8-7 16 0t16 0') },
  maehwa: { kind: 'cho', name: '매화검', tags: ['sword'], zone: 1, cool: 3, tag: '5연속 베기', how: (p) => `공격력 ${P(0.4 * p)}% 베기 5회`, icon: [0, 1, 2, 3, 4].map((k) => `<circle cx="${(20 + 6.2 * Math.sin(k * 1.2566)).toFixed(1)}" cy="${(12 - 6.2 * Math.cos(k * 1.2566)).toFixed(1)}" r="4.300" fill="currentColor"/>`).join('') + '<circle cx="20" cy="12" r="2.300" fill="#241a12"/>' },
  dokjang: { kind: 'cho', name: '독장', tags: ['poison'], zone: 1, cool: 3, tag: '강한 중독', how: (p) => `공격력 ${P(0.6 * p)}% 피해, 중독 ${Math.round(6 * p)}`, icon: I('M20 2c6 7 9 10 9 14a9 7 0 0 1-18 0c0-4 3-7 9-14z') + '<circle cx="17" cy="16" r="1.7" fill="currentColor"/><circle cx="23" cy="13" r="1.4" fill="currentColor"/>' },
  bido: { kind: 'cho', name: '비도', tags: ['dart'], zone: 1, cool: 2, tag: '단검 투척', how: (p) => `단검 3개, 개당 공격력 ${P(0.55 * p)}%`, icon: '<path d="M38 12L20 8.500 15 12l5 3.500z" fill="currentColor"/>' + I('M15 12H4M15 7.500v9', 2.4) },
  sangong: { kind: 'cho', name: '산공독', tags: ['poison'], zone: 2, cool: 3, tag: '공격력 감소', how: (p) => `중독 ${Math.round(4 * p)}, 다음 적 공격 피해 ${P(Math.min(0.65, 0.4 * p))}% 감소`, icon: I('M8 20q-5-1-4-5.500 1-4 5.500-3.500Q11 4 18 5q5 .5 6.500 5 6-1.500 7.500 3 1 5-4 7z', 2.4) + '<circle cx="14" cy="14" r="1.700" fill="currentColor"/><circle cx="21" cy="15.500" r="1.700" fill="currentColor"/>' },
  jeomhyeol: { kind: 'cho', name: '점혈침', tags: ['dart'], zone: 2, cool: 4, tag: '받는 피해 증가', how: (p) => `공격력 ${P(0.6 * p)}% 피해, 2턴간 적이 받는 피해 +50%`, icon: I('M4 19l15-7M19 12l4-1.6') + '<circle cx="30" cy="8" r="2.6" fill="currentColor"/>' + I('M30 1.6v1.2M36 8h1.4M34.6 3.4l1-1M34.6 12.6l1 1', 2) },
  // ── 패시브 ──
  tonap: { kind: 'sim', name: '토납법', tags: [], zone: 0, how: (p) => `매 턴 체력 ${(3 * p).toFixed(1).replace('.0', '')}% 회복` },
  sojucheon: { kind: 'sim', name: '소주천', tags: ['rush'], zone: 0, how: (p) => `필살기 피해 +${P(0.2 * p)}%, 사용 후 내공 +1` },
  mandok: { kind: 'sim', name: '만독심법', tags: ['poison'], zone: 1, how: (p) => `공격 시 중독, 중독 피해 +${P(0.2 * p)}%` },
  siman: { kind: 'sim', name: '심안', tags: ['sword'], zone: 1, how: (p) => `치명타 피해 +${P(0.6 * p)}%, 치명타 시 내공 +1` },
  geomsim: { kind: 'sim', name: '검심', tags: ['sword'], zone: 2, how: (p) => `검 공격 피해 +${P(0.25 * p)}%` },
  tucheok: { kind: 'sim', name: '연속 투척', tags: ['dart'], zone: 2, how: (p) => `매 턴 단검 추가 투척, 공격력 ${P(0.4 * p)}%` },
  // ── 필살기 ──
  yeon: { kind: 'jeol', name: '연환검', tags: ['sword', 'rush'], zone: 0, how: (p) => `공격력 ${P(0.5 * p)}% 베기 12회, 마지막 ${P(1.5 * p)}%`, color: '#ffe2a6' },
  bal: { kind: 'jeol', name: '발도', tags: ['sword'], zone: 1, how: (p) => `공격력 ${P(p)}% 베기 8회`, color: '#bfe4ff' },
  mancheon: { kind: 'jeol', name: '만천화우', tags: ['dart', 'poison'], zone: 2, how: (p) => `암기 18개, 개당 공격력 ${P(0.45 * p)}%, 중독 ${Math.round(6 * p)}`, color: '#ffc27a' },
};
export const MU_IDS = Object.keys(MU);
export const idsOf = (kind) => MU_IDS.filter((id) => MU[id].kind === kind);

// ───────── 처음에 고르는 빌드 셋. id는 TAGS와 같아요 ─────────
export const WAYS = [
  { id: 'sword', mu: ['kwae', 'geomsim'], cho: ['kwae', 'ungi'], text: '빠르고 강한 연속 베기' },
  { id: 'poison', mu: ['dokjang', 'mandok'], cho: ['dokjang', 'ungi'], text: '공격할수록 독 피해 누적' },
  { id: 'dart', mu: ['bido', 'tucheok'], cho: ['bido', 'dokchim'], text: '매 턴 추가로 날아가는 단검' },
];
export const wayOf = (id) => WAYS.find((w) => w.id === id);
export const wayBuild = (w, jeol = 'yeon') => ({ cho: w.cho.slice(), sim: w.mu[1], jeol });

// ───────── 배우고 끼우기 ─────────
export const lvOf = (id) => (S.mu[id] ? S.mu[id].l : 0);
export const powOf = (id) => 1 + 0.12 * Math.max(0, lvOf(id) - 1); // 한 레벨마다 12%
export const howOf = (id, more = 0) => MU[id].how(1 + 0.12 * Math.max(0, lvOf(id) - 1 + more));
let trial = null;
export const tryOn = (b) => { trial = b; }; // 고르기 전에 보여 주는 동안 아직 안 배운 빌드를 잠깐 끼워 봐요. null이면 원래대로
export const cur = () => trial || S.sets[S.si] || S.sets[0];
export const has = (id) => { const b = cur(); return b.sim === id || b.jeol === id || b.cho[0] === id || b.cho[1] === id; };
export const simPow = (id) => (cur().sim === id ? powOf(id) : 0); // 끼운 패시브면 그 세기, 아니면 0
export const learn = (id) => { if (lvOf(id) < 1) S.mu[id] = { l: 1 }; };
// slot: 스킬일 때 0이나 1. 다른 칸에 이미 있으면 서로 바꿔요
export function wear(id, slot = 0) {
  if (lvOf(id) < 1) return false;
  const b = cur(), k = MU[id].kind;
  if (k !== 'cho') { b[k] = id; return true; }
  const o = 1 - slot; if (b.cho[o] === id) b.cho[o] = b.cho[slot]; b.cho[slot] = id; return true;
}
export function buildTag(b = cur()) {
  const n = {}; for (const id of [b.sim, b.jeol, ...b.cho]) for (const t of MU[id] ? MU[id].tags : []) n[t] = (n[t] || 0) + (id === b.sim ? 1.5 : 1);
  let best = null, v = 1.9; for (const t in n) if (n[t] > v) { v = n[t]; best = t; }
  return best;
}
export const buildName = (b) => { const t = buildTag(b); return t ? `${TAGS[t].name} 빌드` : ''; };
export const suits = (id) => { const t = buildTag() || S.way; return MU[id].tags.includes(t); }; // 지금 빌드에 어울리는 스킬

// ───────── 스킬 포인트 ─────────
const LOCK = [1, 5, 12]; // zone마다 해금되는 레벨
const BASE = ['dokchim', 'ungi', 'tonap', 'yeon'], GIFT = { bal: [2, '막도'], mancheon: [3, '우공'] }; // 처음부터 가진 것, 고수를 이기면 전수받는 것
const gratis = (id) => { const w = wayOf(S.way); return BASE.includes(id) || (!!w && w.mu.includes(id)) || (!!GIFT[id] && S.beaten >= GIFT[id][0]); }; // 포인트 없이 배운 것
export function lockText(id) { // 아직 못 배우는 까닭. 배울 수 있으면 빈 글
  if (lvOf(id) > 0 || gratis(id)) return '';
  if (GIFT[id]) return `${GIFT[id][1]} 격파 시 획득`;
  const n = LOCK[MU[id].zone]; return level() < n ? `Lv.${n} 해금` : '';
}
const stepOf = (l) => (l < 1 ? 1 : l < 4 ? 1 : l < 7 ? 2 : 3); // l레벨에서 다음 레벨까지 드는 포인트. 0이면 배우기
const paid = (l) => { let n = 0; for (let k = 1; k < l; k++) n += stepOf(k); return n; };
export const spent = () => MU_IDS.reduce((n, id) => { const l = lvOf(id); return l < 1 ? n : n + paid(l) + (gratis(id) ? 0 : 1); }, 0);
export const pts = () => Math.max(0, level() - 1 + S.bonus - spent());
export const costOf = (id) => stepOf(lvOf(id));
export const canUp = (id) => lvOf(id) < MU_MAX && !lockText(id) && pts() >= costOf(id);
export function raise(id) { if (!canUp(id)) return false; S.mu[id] = { l: lvOf(id) + 1 }; return true; }
export function autoSpend() { // 끼운 스킬 가운데 낮은 것부터 고르게 올려요. 돌려주는 값은 올린 횟수
  const b = cur(), ids = [b.sim, b.cho[0], b.cho[1], b.jeol]; let n = 0;
  for (;;) { const can = ids.filter(canUp).sort((x, y) => lvOf(x) - lvOf(y)); if (!can.length) return n; raise(can[0]); n++; }
}

// ───────── 빌드 고르기와 초기화 ─────────
export function takeWay(id) { // 처음 한 번은 공짜. 두 스킬을 배우고 바로 끼워요
  const w = wayOf(id); if (!w) return false;
  S.way = id; w.mu.forEach(learn); S.sets[S.si] = wayBuild(w, cur().jeol); return true;
}
export const redoCost = () => 50 + 20 * spent(); // 스킬 초기화 값(은자)
export function redoWay(id) { // 은자를 내고 처음부터 다시. 쓴 포인트는 다 돌아오고, 고른 빌드의 두 스킬은 그대로 받아요
  const w = wayOf(id), c = redoCost(); if (!w || S.coin < c) return false;
  S.coin -= c; S.way = id; for (const q of MU_IDS) S.mu[q] = { l: gratis(q) ? 1 : 0 };
  for (const b of S.sets) { if (lvOf(b.sim) < 1) b.sim = 'tonap'; if (lvOf(b.jeol) < 1) b.jeol = 'yeon'; b.cho = b.cho.map((q) => (lvOf(q) < 1 ? '' : q)); for (let k = 0; k < 2; k++) if (!b.cho[k]) b.cho[k] = b.cho[1 - k] === 'dokchim' ? 'ungi' : 'dokchim'; }
  S.sets[S.si] = wayBuild(w, cur().jeol); return true;
}

// ───────── v8까지의 스킬 이름을 지금 것으로 옮겨요. 레벨은 그대로예요 ─────────
const WAS = { heup: 'dokchim', samyeon: 'kwae', geup: 'maehwa', jeom: 'jeomhyeol', hosin: 'sangong', sarang: 'bido', cheolpo: 'geomsim', myeong: 'tucheok', jang: 'mancheon' };
export function renameMu(d) { // 옮긴 것이 있으면 참. 두 번 불러도 괜찮아요
  let n = 0; const to = (id) => { if (!WAS[id]) return id; n++; return WAS[id]; };
  if (d.mu) for (const id in WAS) if (d.mu[id]) { d.mu[WAS[id]] = d.mu[id]; delete d.mu[id]; n++; }
  for (const b of Array.isArray(d.sets) ? d.sets : []) if (b) { b.sim = to(b.sim); b.jeol = to(b.jeol); if (Array.isArray(b.cho)) b.cho = b.cho.map(to); }
  if (d.way === 'counter') { d.way = 'dart'; n++; } else if (d.way === 'shield') { d.way = 'sword'; n++; }
  return n > 0;
}
export function settleMu() { // 옮긴 뒤: 고른 빌드의 두 스킬은 꼭 갖고, 이미 올린 것 때문에 포인트가 모자라지 않게 해요
  const w = wayOf(S.way); if (w) w.mu.forEach(learn); S.bonus = Math.max(S.bonus, spent() - (level() - 1));
}
