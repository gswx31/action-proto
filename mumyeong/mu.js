// 직업과 스킬. 캐릭터는 검, 독, 암기 셋이고 저마다 스킬이 딱 넷이에요: 스킬 둘, 패시브 하나, 필살기 하나.
// 레벨 30에서 전직하면 캐릭터를 다시 고르고 레벨 1부터 시작해요. 그때 스킬 넷이 통째로 더 센 것으로 바뀌어요.
// 스킬 포인트는 셈해서 구해요: (레벨 - 1) + 보스가 준 것(S.bonus) - 여태 쓴 것. 한 번 올리는 데 늘 1이에요.
import { S, level, capped } from './core.js';

export const SK_MAX = 10;
export const SLOT_KIND = ['스킬', '스킬', '패시브', '필살기'];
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

// act: field.js가 하는 일의 이름, cool: 재사용 대기 시간(초), say: 무엇을 하는지 한 줄, val: 세기가 p일 때의 숫자
// n 안에서 k: 공격력에 곱하는 값, hits: 때리는 수, wide: 둘레로 닿는 거리(m), r: 써도 되는 거리(m), tox: 중독, secs: 이어지는 시간(초)
const hit = (p, n) => `피해 ${P(n.k * (n.hits || 1) * p)}`;
const hitTox = (p, n) => `${hit(p, n)}, 중독 ${n.tox}`;
export const LINES = {
  sword: {
    id: 'sword', name: '검', color: '#bfe4ff', deep: '#2f62a8', jobs: ['검객', '검호', '검왕'], say: ['가까이 붙어 빠르게 벤다', '주변의 적을 한꺼번에 벤다', '넓은 범위를 검으로 휩쓴다'],
    sk: [
      [{ name: '쾌검', act: 'cuts', cool: 5, n: { k: 0.9, hits: 3, r: 2.4 }, say: '적 하나를 3번 베기', val: hit, icon: cuts(3) },
        { name: '매화검', act: 'bloom', cool: 6, n: { k: 0.9, hits: 5, r: 2.2, wide: 2.8 }, say: '주변의 적을 5번 베기', val: hit, icon: flower(5, 6.2, 4.3) },
        { name: '매화만개', act: 'bloom', cool: 6, n: { k: 1.1, hits: 8, r: 2.8, wide: 3.8 }, say: '넓은 범위를 8번 베기', val: hit, icon: flower(8, 8.2, 3.2) + flower(5, 4, 1.8) }],
      [{ name: '검기', act: 'wave', cool: 7, n: { k: 2.2, r: 4.6, long: 6, wide: 1.1 }, say: '앞으로 검기 날리기', val: hit, icon: I('M12 3q13 9 0 18M21 2q15 10 0 20', 2.8) },
        { name: '이기어검', act: 'fly', cool: 8, n: { k: 1.3, hits: 4, r: 6.5 }, say: '검 4자루를 날리기', val: hit, icon: swords(3) },
        { name: '천검', act: 'fly', cool: 8, n: { k: 1.5, hits: 8, r: 7 }, say: '검 8자루를 날리기', val: hit, icon: swords(4) + I('M3 12h2M35 12h2', 2) }],
      [{ name: '검심', n: { dmg: 0.25 }, say: '모든 피해 증가', val: (p, n) => `피해 +${P(n.dmg * p)}`, icon: swords(1) + I('M10 12a10 9 0 1 0 20 0 10 9 0 1 0-20 0', 1.8) },
        { name: '심안', n: { crit: 0.2, critK: 0.5 }, say: '치명타 확률과 피해 증가', val: (p, n) => `치명타 확률 +${P(n.crit)}, 피해 +${P(n.critK * p)}`, icon: eye },
        { name: '신검합일', n: { dmg: 0.3, crit: 0.25, critK: 0.6 }, say: '모든 피해와 치명타 증가', val: (p, n) => `피해 +${P(n.dmg * p)}, 치명타 확률 +${P(n.crit)}`, icon: eye + I('M20 1v3M20 20v3', 2.4) }],
      [{ name: '연환검', act: 'flurry', cool: 18, n: { k: 0.8, hits: 12, r: 2.6 }, say: '적 하나를 12번 베기', val: hit, icon: cuts(4) },
        { name: '회풍검', act: 'burst', cool: 18, n: { k: 1.6, hits: 8, r: 2.8, wide: 3.4 }, say: '주변의 적을 8번 베기', val: hit, icon: I('M3 19Q22 16 37 3M3 12h9M28 12h9', 3) },
        { name: '무쌍검', act: 'burst', cool: 20, n: { k: 2, hits: 12, r: 3.4, wide: 4.4 }, say: '넓은 범위를 12번 베기', val: hit, icon: I('M3 20Q22 17 37 3M37 20Q18 17 3 3', 3) + O(20, 13, 2.6) }],
    ],
  },
  poison: {
    id: 'poison', name: '독', color: '#a6d977', deep: '#3f7a35', jobs: ['독객', '독귀', '독왕'], say: ['중독시켜 천천히 쓰러뜨린다', '독으로 적을 약하게 만든다', '온 사방을 독으로 뒤덮는다'],
    sk: [
      [{ name: '독침', act: 'needles', cool: 5, n: { k: 0.8, hits: 3, tox: 3, r: 6 }, say: '독 바른 침 3개 던지기', val: hitTox, icon: needles(2) },
        { name: '독장', act: 'palm', cool: 6, n: { k: 3.6, tox: 6, r: 2.4, wide: 2 }, say: '독이 실린 손바닥 치기', val: hitTox, icon: palm },
        { name: '만독장', act: 'palm', cool: 6, n: { k: 7, tox: 10, r: 2.6, wide: 3 }, say: '독이 넓게 퍼지는 손바닥 치기', val: hitTox, icon: palm + I('M5 8q3-3 0-6M35 8q-3-3 0-6', 2) }],
      [{ name: '독무', act: 'mist', cool: 8, n: { k: 1.4, tox: 4, r: 2.4, wide: 3 }, say: '주변에 독 안개 뿌리기', val: hitTox, icon: cloud },
        { name: '산공독', act: 'mist', cool: 9, n: { k: 2.2, tox: 6, r: 2.8, wide: 3.6, cut: 0.4, secs: 5 }, say: '독 안개로 적 공격력 40% 감소', val: hitTox, icon: cloud + O(14, 14, 1.7) + O(21, 15.5, 1.7) },
        { name: '절명독', act: 'mist', cool: 9, n: { k: 4.5, tox: 9, r: 3.4, wide: 4.4, cut: 0.5, secs: 6 }, say: '독 안개로 적 공격력 50% 감소', val: hitTox, icon: cloud + I('M13 12l5 5M18 12l-5 5M23 12l4 4M27 12l-4 4', 1.8) }],
      [{ name: '독공', n: { tox: 1, toxK: 0.1 }, say: '모든 공격에 중독 1 추가', val: (p, n) => `중독 피해 +${P(n.toxK * p)}`, icon: drop },
        { name: '만독심법', n: { tox: 2, toxK: 0.2 }, say: '모든 공격에 중독 2 추가', val: (p, n) => `중독 피해 +${P(n.toxK * p)}`, icon: drop + O(17, 16, 1.7) + O(23, 13, 1.4) },
        { name: '만독지체', n: { tox: 3, toxK: 0.4 }, say: '모든 공격에 중독 3 추가', val: (p, n) => `중독 피해 +${P(n.toxK * p)}`, icon: drop + I('M15 15l4 4M19 15l-4 4M22 12l3 3M25 12l-3 3', 1.8) }],
      [{ name: '독우', act: 'rain', cool: 18, n: { k: 0.7, hits: 14, tox: 6, r: 5, wide: 5.2 }, say: '하늘에서 독 비 내리기', val: hitTox, icon: rain(4) },
        { name: '만독우', act: 'rain', cool: 19, n: { k: 0.9, hits: 18, tox: 9, r: 5, wide: 5.8 }, say: '더 넓게 독 비 내리기', val: hitTox, icon: rain(5) },
        { name: '독룡강림', act: 'rain', cool: 20, n: { k: 1.5, hits: 24, tox: 12, r: 5.4, wide: 6.6 }, say: '온 사방에 독 비 퍼붓기', val: hitTox, icon: rain(7) }],
    ],
  },
  dart: {
    id: 'dart', name: '암기', color: '#ffcf6b', deep: '#8c2f26', jobs: ['자객', '살수', '암왕'], say: ['멀리서 단검을 던진다', '여러 적에게 단검을 던진다', '쏟아지는 암기로 휩쓴다'],
    sk: [
      [{ name: '비도', act: 'knives', cool: 5, n: { k: 0.8, hits: 3, r: 6.5 }, say: '단검 3개 던지기', val: hit, icon: knives(1) },
        { name: '연환비도', act: 'knives', cool: 6, n: { k: 0.95, hits: 5, r: 6.8 }, say: '단검 5개 던지기', val: hit, icon: knives(2) },
        { name: '추혼비도', act: 'knives', cool: 6, n: { k: 1.2, hits: 8, r: 7 }, say: '단검 8개 던지기', val: hit, icon: knives(3) }],
      [{ name: '점혈침', act: 'point', cool: 8, n: { k: 1.4, hits: 1, stun: 1.5, more: 0.3, secs: 5, r: 6 }, say: '적 하나를 기절시키는 침', val: (p, n) => `피해 ${P(n.k * p)}, 기절 ${n.stun}초`, icon: I('M4 19l15-7M19 12l4-1.6') + O(30, 8, 2.6) + I('M30 1.6v1.200M36 8h1.400', 2) },
        { name: '탈혼침', act: 'point', cool: 9, n: { k: 1.7, hits: 3, stun: 2, more: 0.4, secs: 5, r: 6.4 }, say: '적 셋을 기절시키는 침', val: (p, n) => `피해 ${P(n.k * p)}, 기절 ${n.stun}초`, icon: needles(2) + O(35, 4, 1.8) },
        { name: '단혼침', act: 'point', cool: 9, n: { k: 2.4, hits: 5, stun: 2.5, more: 0.5, secs: 5, r: 6.8 }, say: '적 다섯을 기절시키는 침', val: (p, n) => `피해 ${P(n.k * p)}, 기절 ${n.stun}초`, icon: needles(3) }],
      [{ name: '연속 투척', n: { odds: 0.35, k: 0.8 }, say: '가끔 단검 하나 더 던지기', val: (p, n) => `확률 ${P(n.odds)}, 피해 ${P(n.k * p)}`, icon: knives(1) + I('M8 5h9M8 19h9', 2) },
        { name: '쌍수 투척', n: { odds: 0.5, k: 1.2 }, say: '자주 단검 하나 더 던지기', val: (p, n) => `확률 ${P(n.odds)}, 피해 ${P(n.k * p)}`, icon: I('M8 4l24 16M32 4L8 20', 2.6) + O(20, 12, 2.4) },
        { name: '천수', n: { odds: 0.7, k: 1.8 }, say: '거의 매번 단검 하나 더 던지기', val: (p, n) => `확률 ${P(n.odds)}, 피해 ${P(n.k * p)}`, icon: I('M20 12L6 3M20 12L34 3M20 12L4 14M20 12l16 2M20 12l-7 10M20 12l7 10', 2.2) }],
      [{ name: '유성표', act: 'rain', cool: 18, n: { k: 0.7, hits: 12, r: 5, wide: 5.2 }, say: '하늘에서 표창 12개 쏟기', val: hit, icon: rain(4) },
        { name: '만천화우', act: 'rain', cool: 19, n: { k: 0.8, hits: 18, r: 5.4, wide: 6 }, say: '하늘에서 암기 18개 쏟기', val: hit, icon: rain(6) },
        { name: '천라지망', act: 'rain', cool: 20, n: { k: 1.1, hits: 24, r: 5.6, wide: 6.6 }, say: '하늘에서 암기 24개 쏟기', val: hit, icon: rain(8) }],
    ],
  },
};
export const LINE_IDS = Object.keys(LINES);

// ───────── 지금 캐릭터 ─────────
export const line = () => LINES[S.way] || LINES.sword;
export const styleOf = () => (LINES[S.way] ? S.way : 'sword'); // 기본 공격의 결
export const jobName = (id = S.way, job = S.job) => (LINES[id] ? LINES[id].jobs[job] : '떠돌이');
export const skillOf = (slot, id = S.way, job = S.job) => (LINES[id] || LINES.sword).sk[slot][job]; // 그 캐릭터의 slot째 스킬
export const powAt = (l) => 1 + 0.12 * Math.max(0, l - 1); // 한 레벨마다 12%
export const powOf = (slot) => powAt(S.sk[slot]);
export const valOf = (slot, more = 0) => { const m = skillOf(slot); return m.val(powAt(S.sk[slot] + more), m.n); };
export const passive = (key) => { const v = skillOf(2).n[key] || 0; return key === 'crit' || key === 'odds' || key === 'tox' ? v : v * powOf(2); }; // 패시브 효과. 없으면 0

// ───────── 스킬 포인트 ─────────
export const spent = () => S.sk.reduce((n, l) => n + l - 1, 0);
export const pts = () => Math.max(0, level() - 1 + S.bonus - spent());
export const canUp = (slot) => S.sk[slot] < SK_MAX && pts() > 0;
export function raise(slot) { if (!canUp(slot)) return false; S.sk[slot]++; return true; }
export function autoSpend() { // 낮은 것부터 고르게. 돌려주는 값은 올린 횟수
  let n = 0; for (;;) { const can = [0, 1, 3, 2].filter(canUp).sort((a, b) => S.sk[a] - S.sk[b]); if (!can.length) return n; raise(can[0]); n++; }
}

// ───────── 캐릭터 고르기와 전직 ─────────
const newSkills = () => { S.sk = [1, 1, 1, 1]; S.bonus = 0; };
export function takeWay(id) { if (!LINES[id]) return false; S.way = id; newSkills(); return true; } // 맨 처음 고르기
export function takeJob(id) { // 레벨 30에서 전직. 레벨 1과 새 스킬 넷으로 시작해요. 장비와 은자는 그대로예요
  if (!LINES[id] || !capped()) return false; S.job++; S.lv = 1; S.way = id; newSkills(); return true;
}
