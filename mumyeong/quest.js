// 임무: 다음에 할 일을 하나씩 짚어 줘요. 마치고 보상을 받으면 다음 것이 나와요. 셈만 있고 화면은 quest_ui.js에 있어요.
// 첫 지역에서는 게임에 있는 것을 하나씩 해 보게 하고, 둘째 지역부터는 스테이지마다 사냥, 키우기, 보스가 되풀이돼요. 환생해도 이어져요.
// 두 가지가 있어요. 세는 것(사냥, 강화, 수련, 상자, 영약)은 임무를 받은 뒤로 한 것만 세고, 닿는 것(보스, 전직, 탑, 경지, 장비 칸)은 벌써 했으면 바로 마친 것으로 쳐요.
// core.js, data.js, grow.js만 가져와요. 수와 보상은 전부 어림이고 해 본 말로 고쳐요.
import { S, PER, STAGE_N, JOB_MAX, SLOT_IDS } from './core.js';
import { STAGES, ilvOf, UP_MAX, gainCoin, killsAt } from './data.js';
import { JING, gainXin, TRAIN_IDS, TR_MAX, trLv } from './grow.js';

const LIST = []; // { k: 무엇, n: 몇, s: 어느 스테이지쯤의 임무인지(보상의 크기) }
const add = (k, n, s) => LIST.push({ k, n, s });
// 첫 지역
for (const [s, ...list] of [
  [0, ['kill', 20], ['wear', 1], ['up', 3], ['boss', 0]],
  [1, ['kill', 60], ['train', 3], ['boss', 1]],
  [2, ['box', 1], ['wear', 5], ['kill', 100], ['tower', 3], ['boss', 2]],
  [3, ['brew', 1], ['jing', 1], ['kill', 50], ['boss', 3]],
  [4, ['up', 5], ['kill', 200], ['train', 3], ['kill', 300], ['boss', 4], ['job', 1]],
]) for (const [k, n] of list) add(k, n, s);
// 둘째 지역부터: 그 스테이지에서 잡을 만큼의 절반을 몇으로 나눠 사냥하고, 사이사이에 키워요. 탑은 지역마다 한 번이에요
const RISE = { 5: 2, 11: 3, 19: 4, 29: 5, 44: 6, 69: 7 }; // 이 스테이지의 보스 앞에서 이 경지까지
const HUNT = { norm: 0.5, horde: 0.9, elite: 0.1 }; // 사냥터의 종류마다 잡을 몫
let turn = 0; // 키우는 것을 돌아가며 시켜요
for (let s = PER; s < STAGE_N; s++) {
  const z = Math.floor(s / PER), i = s % PER, L = 6 * s, grow = [['box', 1 + Math.floor(z / 6)], ['train', z > 4 ? 3 : 5], ['brew', 1], ...(z < 7 ? [['up', 5]] : [])]; let sum = 0; for (let k = 1; k <= 6; k++) sum += killsAt(L + k);
  const all = Math.max(50, sum * HUNT[STAGES[s].kind]), c = Math.min(8, Math.ceil(all / (600 + 40 * z)));
  for (let k = 0; k < c; k++) { add('kill', Math.round(all / c / 10) * 10, s); const g = i === 2 && !k ? ['tower', 5 * Math.round((9 * z + 7) / 5)] : grow[turn++ % grow.length]; add(g[0], g[1], s); }
  if (RISE[s]) add('jing', RISE[s], s); add('boss', s, s); if (i === PER - 1 && z < JOB_MAX) add('job', z + 1, s);
}
const LAST = { k: 'kill', n: 1000, s: STAGE_N - 1, xin: true }; // 다 마친 뒤로는 사냥만 되풀이해요

const counted = { up: 1, train: 1, box: 1, brew: 1 }; // 창에서 할 때마다 세는 것
const now = (q) => { // 지금까지 한 몫
  if (q.k === 'kill') return S.masks - S.qn;
  if (q.k === 'up') return SLOT_IDS.every((k) => S.gear[k].up >= UP_MAX) ? q.n : S.qn; // 더 올릴 데가 없으면 마친 것으로 쳐요
  if (q.k === 'train') return TRAIN_IDS.every((id) => trLv(id) >= TR_MAX) ? q.n : S.qn;
  if (q.k === 'wear') return SLOT_IDS.filter((k) => k !== 'sword' && S.gear[k].s > 0).length; // 들고 시작하는 무기는 빼고 세요
  if (q.k === 'boss') return Math.max(S.best, S.top) > q.n ? 1 : 0;
  if (q.k === 'job') return S.job >= q.n || S.re > 0 ? 1 : 0;
  if (q.k === 'tower') return S.tower;
  if (q.k === 'jing') return S.jing >= q.n ? 1 : 0;
  return S.qn; // box, brew
};
const need = (q) => (q.k === 'boss' || q.k === 'job' || q.k === 'jing' ? 1 : q.n);
const TEXT = {
  kill: (n) => `적 ${n.toLocaleString('ko-KR')}명 처치`, wear: (n) => (n > 1 ? `방어구 ${n}부위 장착` : '방어구 장착'), up: (n) => `장비 강화 ${n}회`, train: (n) => `수련 ${n}회`, box: (n) => `장비 상자 ${n}개`, brew: () => '영약 사용',
  boss: (n) => `${STAGES[n].no} 보스 격파`, job: (n) => `${n}차 전직`, tower: (n) => `무한의 탑 ${n}층`, jing: (n) => `경지 돌파: ${JING[n].name}`,
};
const paid = (q) => { // 보상. 키우기와 사냥은 은자, 벽을 넘는 것은 심득
  const z = Math.floor(q.s / PER), x = q.xin ? 3 : { boss: 5, tower: 5, job: 10, jing: 10 }[q.k]; if (x) return { xin: x * (z + 1) };
  const L = ilvOf(STAGES[q.s]); return { coin: Math.round(z ? 6 + 3 * L : 3 + 2 * L) * 10 };
};
const take = () => { const q = quest(); S.qn = q.k === 'kill' ? S.masks : 0; }; // 새 임무를 받아요

export const quest = () => { if (S.qs < 0) aim(); return LIST[S.qs] || LAST; };
function aim() { // 임무가 없던 기록과 맛보기 판: 벌써 한 것들을 지나서 알맞은 자리부터 시작해요
  let i = LIST.length - 1; while (i >= 0 && (LIST[i].k !== 'boss' || !now(LIST[i]))) i--; S.qs = i + 1; take(); // 마지막으로 이긴 보스의 다음 것부터예요
}
export function questInfo() { // 화면에 보일 것. no: 몇째, text, now와 n: 얼마나 했는지(하나짜리는 안 보여요), ok: 마쳤는지, pay: 보상
  const q = quest(), n = need(q), v = Math.max(0, Math.min(n, Math.floor(now(q)))); return { q, no: S.qs + 1, text: TEXT[q.k](q.n), now: v, n, ok: v >= n, pay: paid(q) };
}
export function did(k, n = 1) { if (n > 0 && counted[k] && quest().k === k) S.qn += n; } // 창에서 무엇을 했을 때마다 불러요
export function claim() { // 보상을 받고 다음 임무로. 아직이면 null
  const o = questInfo(); if (!o.ok) return null; if (o.pay.coin) gainCoin(o.pay.coin); if (o.pay.xin) gainXin(o.pay.xin, 0); S.qs++; take(); return o;
}
