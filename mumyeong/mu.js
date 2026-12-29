// 무공과 파밍. 초식 둘, 심법 하나, 절기 하나를 골라 끼우는 것이 빌드예요.
// 비급 낱장을 모으면 배우고, 더 모으면 성(1~10)이 올라요. 장비에는 빌드를 돕는 말이 한 줄 붙어요.
import { S, rint, rnd, pick, chance, clamp } from './core.js';

export const KIND_NAME = { cho: '초식', sim: '심법', jeol: '절기' };
export const MU_MAX = 10;
// 빌드 이름. 같은 결의 무공이 둘 이상이면 그 이름으로 불러요
export const TAGS = {
  counter: { name: '되받는 검', color: '#ffcf6b' },
  poison: { name: '독 묻은 검', color: '#a6d977' },
  crit: { name: '한 점을 노리는 검', color: '#ff9f78' },
  shield: { name: '쓰러지지 않는 검', color: '#93c9ee' },
  rush: { name: '몰아치는 검', color: '#ffe2a6' },
};
const I = (d, w = 2.6) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
// zone: 낱장을 지닌 졸개가 나오는 구역. cool: 다시 쓰기까지 걸리는 합. card: 대결 카드 글. how: 무공 창 글. field: 들판에서 하는 일. fit: 잘 맞는 무공
export const MU = {
  // ── 초식 ──
  heup: { kind: 'cho', name: '흡기', tags: ['shield'], zone: 0, cool: 3, card: '꾹 눌러 체력을 뺏어요', how: '꾹 누르고 있는 만큼 상대 체력을 뺏어 와요. 고리가 겹치기 전에 손을 떼야 해요.', fit: ['cheolpo', 'jang'], icon: I('M36 12a16 10 0 1 1-6-7.6M28 12a8 5 0 1 1-4-4.4') + '<circle cx="20" cy="12" r="2.4" fill="currentColor"/>' },
  ungi: { kind: 'cho', name: '운기조식', tags: ['rush'], zone: 0, cool: 2, card: '내공 둘, 덜 아파요', how: '내공 둘을 모으고 체력을 조금 되찾아요. 바로 다음 상대 공격은 절반만 아파요.', fit: ['sojucheon', 'jang'], icon: I('M4 8q8-7 16 0t16 0M4 17q8-7 16 0t16 0') },
  samyeon: { kind: 'cho', name: '삼연참', tags: ['crit', 'poison'], zone: 0, cool: 2, card: '세 번 맞춰 눌러요', how: '세 번 이어 베요. 고리가 겹칠 때마다 누르면 셋 다 급소예요.', fit: ['siman', 'mandok'], icon: I('M4 20Q16 17 20 3M13 21Q25 18 29 4M22 21Q34 18 38 5') },
  dokjang: { kind: 'cho', name: '독장', tags: ['poison'], zone: 1, cool: 3, card: '독을 남겨요', how: '손바닥으로 독을 남겨요. 독은 합이 바뀔 때마다 상대 체력을 깎아요.', fit: ['mandok', 'yeon'], icon: I('M20 2c6 7 9 10 9 14a9 7 0 0 1-18 0c0-4 3-7 9-14z') + '<circle cx="17" cy="16" r="1.7" fill="currentColor"/><circle cx="23" cy="13" r="1.4" fill="currentColor"/>' },
  geup: { kind: 'cho', name: '급소 찌르기', tags: ['crit'], zone: 1, cool: 2, card: '딱 맞춰 찔러요', how: '고리가 빨리 닫혀요. 딱 맞으면 두 배 넘게 아프고, 어긋나면 스치기만 해요.', fit: ['siman', 'bal'], icon: I('M3 12h26M24 6l10 6-10 6M36 4v16') },
  jeom: { kind: 'cho', name: '점혈', tags: ['counter'], zone: 2, cool: 4, card: '다음 공격이 느려져요', how: '혈도를 짚어요. 바로 다음 상대 공격이 느려지고 약해져서 받아치기 쉬워요.', fit: ['myeong', 'bal'], icon: I('M4 19l15-7M19 12l4-1.6') + '<circle cx="30" cy="8" r="2.6" fill="currentColor"/>' + I('M30 1.6v1.2M36 8h1.4M34.6 3.4l1-1M34.6 12.6l1 1', 2) },
  hosin: { kind: 'cho', name: '호신강기', tags: ['shield'], zone: 2, cool: 3, card: '막아 줄 기운을 둘러요', how: '몸에 기운을 둘러요. 맞으면 체력보다 이것이 먼저 닳아요.', fit: ['cheolpo', 'jang'], icon: I('M20 2l12 4v6c0 5-5 8.6-12 10.6C13 20.6 8 17 8 12V6z') },
  sarang: { kind: 'cho', name: '사량발천근', tags: ['counter'], zone: 2, cool: 3, card: '받아치면 크게 돌려줘요', how: '이번 상대 공격을 받아치면 그 힘을 몇 배로 돌려줘요. 받아치기도 조금 쉬워져요.', fit: ['myeong', 'bal'], icon: I('M8 5h14a7 7 0 0 1 0 14H10M14 14l-5 5 5 4') },
  // ── 심법 ──
  tonap: { kind: 'sim', name: '토납법', tags: [], zone: 0, how: '합이 바뀔 때마다 체력이 조금씩 차요.', field: '들판에서 체력이 빨리 차요', fit: ['heup'] },
  sojucheon: { kind: 'sim', name: '소주천', tags: ['rush'], zone: 0, how: '몰아친 뒤에도 내공 하나가 남아요. 몰아치기도 세져요.', field: '들판에서 절기를 더 자주 써요', fit: ['ungi', 'jang', 'yeon'] },
  mandok: { kind: 'sim', name: '만독심법', tags: ['poison'], zone: 1, how: '벨 때마다 독이 쌓여요. 여러 번 베는 무공일수록 좋아요.', field: '벤 졸개가 독으로 저절로 깎여요', fit: ['yeon', 'samyeon', 'dokjang'] },
  siman: { kind: 'sim', name: '심안', tags: ['crit'], zone: 1, how: '급소가 훨씬 아파지고, 급소를 칠 때마다 내공이 하나 모여요.', field: '들판에서도 가끔 급소를 쳐요', fit: ['geup', 'samyeon', 'bal'] },
  cheolpo: { kind: 'sim', name: '철포삼', tags: ['shield'], zone: 2, how: '넘치는 회복이 호신강기가 돼요. 강기를 두른 동안에는 더 세게 베요.', field: '졸개에게 맞아도 절반만 아파요', fit: ['heup', 'hosin', 'jang'] },
  myeong: { kind: 'sim', name: '명경심법', tags: ['counter'], zone: 2, how: '받아친 칼이 두 배 넘게 세게 돌아가요. 다 받아치면 틈이 두 합 이어져요.', field: '졸개 칼을 절반은 받아쳐요', fit: ['sarang', 'jeom', 'bal'] },
  // ── 절기 ──
  yeon: { kind: 'jeol', name: '연환베기', tags: ['poison', 'rush'], zone: 0, how: '톡톡 누른 만큼 베요. 베는 횟수가 가장 많아요.', hand: '톡톡 빠르게 눌러요', cue: '톡톡 눌러요!', color: '#ffe2a6', field: '이따금 세 번 이어 베요', fit: ['mandok', 'sojucheon'] },
  bal: { kind: 'jeol', name: '발도', tags: ['counter', 'crit'], zone: 1, how: '쓱쓱 그은 만큼 베고, 칼을 넣을 때 한꺼번에 터져요. 앞서 받아친 수만큼 더 세요.', hand: '상대를 가로질러 쓱 그어요', cue: '쓱쓱 그어요!', color: '#bfe4ff', field: '이따금 한 칼에 크게 베요', fit: ['myeong', 'sarang', 'siman'] },
  jang: { kind: 'jeol', name: '장풍', tags: ['shield', 'rush'], zone: 2, how: '꾹 눌러 모았다가 세 번 쏴요. 두른 호신강기까지 함께 터뜨려요.', hand: '꾹 눌렀다가 고리가 겹칠 때 떼요', cue: '꾹 눌렀다 떼요!', color: '#ffc27a', field: '이따금 둘레의 졸개를 한꺼번에 밀쳐요', fit: ['cheolpo', 'hosin', 'sojucheon'] },
};
export const MU_IDS = Object.keys(MU);
export const idsOf = (kind) => MU_IDS.filter((id) => MU[id].kind === kind);

// ───────── 배우고 끼우기 ─────────
export const lvOf = (id) => (S.mu[id] ? S.mu[id].l : 0);
export const powOf = (id) => 1 + 0.12 * Math.max(0, lvOf(id) - 1); // 한 성마다 12%
export const needOf = (id) => { const l = lvOf(id); return l < 1 ? 4 : 2 + 2 * l; }; // 다음 성까지 드는 낱장
export const cur = () => S.sets[S.si] || S.sets[0];
export const has = (id) => { const b = cur(); return b.sim === id || b.jeol === id || b.cho[0] === id || b.cho[1] === id; };
export const plain = (b) => b.cho[0] === 'heup' && b.cho[1] === 'ungi' && b.sim === 'tonap' && b.jeol === 'yeon'; // 처음 그대로인 빌드 칸
export const simPow = (id) => (cur().sim === id ? powOf(id) : 0); // 끼운 심법이면 그 세기, 아니면 0
// 낱장을 얻어요. 돌려주는 값: { mu, n, learned, up, coin }
export function addPages(id, n) {
  const m = S.mu[id] || (S.mu[id] = { l: 0, p: 0 }), r = { mu: id, n, learned: false, up: 0, coin: 0 };
  if (m.l >= MU_MAX) { r.coin = n * 15; S.coin += r.coin; return r; }
  m.p += n;
  while (m.l < MU_MAX && m.p >= needOf(id)) { m.p -= needOf(id); m.l++; if (m.l === 1) r.learned = true; else r.up++; }
  if (r.learned) S.news.mu = 1;
  return r;
}
// slot: 초식일 때 0이나 1. 다른 칸에 이미 있으면 서로 바꿔요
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
export const buildName = (b) => { const t = buildTag(b); return t ? TAGS[t].name : '제멋대로 검'; };

// ───────── 장비에 붙는 말 ─────────
export const OPTS = {
  counter: { name: '받아친 피해', pre: '되받는' }, poison: { name: '독 피해', pre: '독 바른' }, crit: { name: '급소 피해', pre: '날 선' }, shield: { name: '호신강기', pre: '단단한' },
  rush: { name: '몰아치기 피해', pre: '몰아치는' }, heal: { name: '회복', pre: '기를 먹는' }, years: { name: '얻는 내공', pre: '해묵은' }, coin: { name: '얻는 은자', pre: '값나가는' },
};
const OK = Object.keys(OPTS);
export function rollOpt(g) { return g > 0 ? { k: pick(OK), v: rint([0, 8, 16, 30][g], [0, 15, 28, 45][g]) } : null; }
export const optText = (o) => (o ? `${OPTS[o.k].name} +${o.v}%` : '');
// 찬 장비 셋에서 k를 다 더한 배수
export const opt = (k) => { let v = 0; for (const s of ['sword', 'robe', 'hat']) { const o = S.gear[s].op; if (o && o.k === k) v += o.v; } return 1 + v / 100; };

// ───────── 떨구는 것 ─────────
export const huntZone = (max) => (S.hunt >= 0 && S.hunt <= max ? S.hunt : max);
export function pagePick(zone) { // 그 구역에서 나오는 무공 하나. 끼운 것은 어디서나 나오고, 아직 못 배운 것도 조금 더 잘 나와요
  const list = MU_IDS.filter((id) => (MU[id].zone === zone || has(id)) && lvOf(id) < MU_MAX); if (!list.length) return pick(MU_IDS.filter((id) => MU[id].zone === zone));
  let sum = 0; const w = list.map((id) => { const v = has(id) ? 1.7 : lvOf(id) < 1 ? 1.5 : 1; sum += v; return v; }); let r = rnd(sum);
  for (let i = 0; i < list.length; i++) if ((r -= w[i]) <= 0) return list[i]; return list[0];
}
export const pageDrop = (zone, p) => (chance(p) ? addPages(pagePick(zone), rint(1, 2)) : null);

// ───────── 경지: 내공이 쌓이면 부르는 말이 달라져요 ─────────
const REALM = [[0, '삼류'], [3, '이류'], [7, '일류'], [12, '절정'], [18, '초절정'], [30, '화경']];
export const realm = (lv) => { let n = '삼류'; for (const [a, b] of REALM) if (lv >= a) n = b; return n; };
export const pctOf = (id) => Math.round(powOf(id) * 100);
export { clamp };
