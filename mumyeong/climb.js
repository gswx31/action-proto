// 무한의 탑을 오르며 쌓는 혼: 층을 깰 때마다 셋 가운데 하나를 골라 얹고, 얹은 것끼리 기운이 다르면 합일이 저절로 늘어요. 쓰러지거나 나가면 다 흩어져요.
// 여기에는 표와 셈만 있어요. 들판에서 터지는 것은 climb_run.js, 고르는 카드와 윗줄은 climb_ui.js, 층을 넘기는 것은 trial_run.js, 층의 세기는 data.js의 towerStage예요. 숫자는 모두 어림이에요.
// on이 거짓이면 예전 탑으로 돌아가요: 최고 층의 다음 층에서 시작하고, 고를 것도 쌓이는 것도 없어요.
import { S, PER, STAGE_N, arena } from './core.js';
import { uniqSay } from './uniq.js';
import { SOUL, MIX, FUSE, elemOf, mixOf, mixHas, mixForce, gemStar, gemOf, wornUniq, soulNow, soulUp } from './soul.js';

export const CLIMB = {
  on: true, slots: 5, cards: 3, top: 5,    // 얹을 수 있는 수, 한 번에 나오는 카드, 별의 끝
  back: 10,                                // 최고 층에서 이만큼 아래의 다섯 층 묶음에서 시작해요
  few: 0.6,                                // 벌써 깬 층에 나오는 적의 몫
  low: 0.1,                                // 벌써 깬 층이 주는 은자의 몫
  rise: 3,                                 // 이만큼마다 한 번은 별이 오르는 카드가 꼭 섞여요
  pick: 4, zz: 0.7,                        // 자동일 때 저절로 고르기까지(초). 화면을 쉬게 둔 동안에는 zz
  wait: 0.4, gone: 0.55,                   // 깬 뒤 카드가 뜨기까지, 고른 뒤 다음 층이 열리기까지(초)
  k: 1, star: 0.35,                        // 얹은 힘의 몫(soul.js의 SOUL.k에 곱해요), 별 하나마다 세지는 몫
  mix: 1.3, mixStar: 0.15, mixMany: 0.04,  // 합일의 몫(MIX.force에 곱해요), 두 혼의 별 하나마다, 지닌 합일 하나마다 세지는 몫. 기운을 고루 모을수록 서로를 키워요
  gap: 0.28, first: 0.8, ask: 3.1,         // 합일 사이의 가장 짧은 틈, 새로 생긴 합일이 처음 터지기까지, 처음 보는 합일 사이의 틈(초)
  big: [3, 1.15], own: [3, 0.55],          // 한꺼번에 보이는 큰 그림의 수와 한 그림이 차지하는 초: 합일, 혼. 넘치면 그림 없이 피해만 들어가요
  rage: [0, 0.16],                         // 첫 값을 0.25로 두면 체력이 그 아래로 떨어질 때 한 번, 지닌 합일이 이 틈으로 다 터져요. 0이면 꺼져 있어요
  pay: [1, 0.05, 24],                      // 적의 체력이 미리 셈하는 몫: 처음, 고른 수마다, 어디까지. 아무거나 골라도 예전의 최고 층 언저리까지 가게 맞춘 어림이에요
};
// 다섯 층마다 되풀이되는 층의 얼굴. n 나오는 수, hp·atk 그 층의 졸개에 곱하는 값, big 정예, rich 우두머리, max·low 한꺼번에 서는 수, pack 무리의 크기. 다섯째 층은 고수예요
export const FACE = [null,
  { n: 24, hp: 0.5, atk: 0.75, big: 0, rich: 0, max: 24, low: 14, pack: [8, 10] },
  { n: 15, hp: 1, atk: 1, big: 1, rich: 0, max: 16, low: 10, pack: [5, 7] },
  { n: 10, hp: 1, atk: 1, big: 4, rich: 0, max: 12, low: 9, pack: [2, 3] },
  { n: 19, hp: 0.8, atk: 0.9, big: 0, rich: 2, max: 20, low: 12, pack: [7, 9] },
];
export const ELITE = { hp: 4, atk: 1.6, size: 1.28 }; // 탑에 섞여 나오는 정예. 그 층의 졸개에 곱해요
// 높이 오를수록 달라지는 빛. 다섯 층마다 하나씩, 끝까지 가면 처음으로 돌아가요. mood는 낮 0과 밤 1 사이, sky는 하늘과 안개, sun은 해와 달의 빛, k는 그 빛을 섞는 몫
export const LIGHT = [
  { mood: 0.55, sky: '#b5623a', sun: '#ffb070', k: 0.34 }, // 노을
  { mood: 0.95, sky: '#1c2c55', sun: '#9dbcff', k: 0.12 }, // 밤
  { mood: 0.95, sky: '#6a1420', sun: '#ff6a5a', k: 0.5 },  // 붉은 달
  { mood: 0.7, sky: '#cfe0ee', sun: '#ffffff', k: 0.42 },  // 흰빛
];
export const lightAt = (f) => LIGHT[Math.floor(Math.max(0, f - 1) / 5) % LIGHT.length];

// ───────── 지금 오르는 탑 ─────────
// was: 들어설 때의 최고 층, n: 여태 고른 수, held: 얹은 혼 [{ i, star }], stood: 마지막 힘을 벌써 썼는지. 저장하지 않아요
export const rise = { on: false, was: 0, n: 0, held: [], stood: false };
export const rising = () => CLIMB.on && SOUL.on && rise.on && arena.on === 'tower';
export function riseBegin() { rise.on = CLIMB.on && SOUL.on; rise.was = S.tower; rise.n = 0; rise.held = []; rise.stood = false; }
export function riseEnd() { rise.on = false; rise.n = 0; rise.held = []; rise.stood = false; }
export const riseFrom = (best) => Math.floor((Math.max(1, best - CLIMB.back) - 1) / 5) * 5 + 1; // 시작하는 층: 최고 23층이면 11층, 7층이면 1층
export const risePay = () => (rise.on ? CLIMB.pay[0] + CLIMB.pay[1] * Math.min(CLIMB.pay[2], rise.n) : 1);
export const faceOf = (f) => FACE[f % FACE.length];
export const faceN = (v, f) => (v > 0 && f <= rise.was ? Math.max(1, Math.round(v * CLIMB.few)) : v);

// ───────── 별과 세기 ─────────
const LEG = [0, 0, 0, 0, 1, 1.25, 1.5]; // 등급의 배수. data.js의 legK와 같아요
export const starOn = (s) => (s < 3 ? s + 1 : CLIMB.top); // 0, 1, 2, 3, 5. 셋과 다섯에서 모양이 달라져요
export const starFrom = (i) => gemStar(i);                // 모아 둔 별에서 시작해요
export const climbK = (i, star) => (LEG[S.uq[i]] || 1) * (1 + CLIMB.star * star) * SOUL.k * CLIMB.k; // 안 가진 고유 무기도 전설의 세기로 얹혀요
export const climbZone = () => Math.floor(Math.min(S.top, STAGE_N - 1) / PER); // 탑에서는 가장 멀리 간 지역의 세기를 내요
export const climbSay = (i, star) => { // 카드에 적는 두 줄: 언제, 무엇이 얼마나
  const u = gemOf(i, star), k = climbK(i, star), t = uniqSay(i, k, u).split(', ')[0], cut = t.length - u.name.length, pct = u.hits ? u.k * k * soulUp(i, climbZone()) * u.hits : (u.atk || 0) * k;
  return { when: t.slice(0, cut).replace('확률로', '').trim(), name: u.name, pct: pct > 0 ? `${Math.round((pct * 100) / 5) * 5}%` : '' };
};

// ───────── 합일 ─────────
export const bearers = () => { const a = wornUniq(), b = soulNow(), L = rise.held.slice(); if (b >= 0 && b !== a) L.unshift({ i: b, star: gemStar(b) }); if (a >= 0) L.unshift({ i: a, star: gemStar(a) }); return L; }; // 낀 무기, 얹은 혼, 탑에서 얹은 혼
export function mixList(list = bearers()) { // 지금 낼 수 있는 합일들. 같은 합일을 낼 짝이 여럿이면 별이 많은 쪽으로 세어요
  const at = {}; if (!MIX.on) return [];
  for (let x = 0; x < list.length; x++) for (let y = x + 1; y < list.length; y++) { const p = mixOf(elemOf(list[x].i), elemOf(list[y].i)), s = list[x].star + list[y].star; if (p >= 0 && !(at[p] && at[p].star >= s)) at[p] = { p, star: s }; }
  return Object.values(at);
}
export const mixPay = (m, z, n = 1) => mixForce(z) * CLIMB.mix * (1 + CLIMB.mixStar * m.star) * (1 + CLIMB.mixMany * (n - 1)); // n: 지닌 합일의 수
export function bornOf(i, list = bearers()) { // 이 혼을 얹으면 새로 생기는 합일들. 못 본 것이 앞이에요
  const have = new Set(mixList(list).map((m) => m.p)), out = new Set(); for (const o of list) { const p = MIX.on ? mixOf(elemOf(o.i), elemOf(i)) : -1; if (p >= 0 && !have.has(p)) out.add(p); }
  return [...out].sort((a, b) => mixHas(a) - mixHas(b));
}

// ───────── 카드 ─────────
const roll = (n) => Math.floor(Math.random() * n);
const shuffle = (a) => { for (let k = a.length - 1; k > 0; k--) { const j = roll(k + 1), t = a[k]; a[k] = a[j]; a[j] = t; } return a; };
const cardUp = (h) => ({ i: h.i, up: true, from: h.star, star: starOn(h.star), born: [] });
const cardNew = (i, list) => ({ i, up: false, from: -1, star: starFrom(i), born: bornOf(i, list) });
export const poolEnd = () => Math.min(STAGE_N, (climbZone() + 2) * PER); // 가 본 지역과 그다음 지역까지
export function deal() { // 카드 셋. 고를 것이 없으면 빈 목록
  const list = bearers(), ups = rise.held.filter((h) => h.star < CLIMB.top); if (rise.held.length >= CLIMB.slots) return shuffle(ups.slice()).slice(0, CLIMB.cards).map(cardUp);
  const mine = new Set(list.map((o) => o.i)), pool = []; for (let i = 0; i < poolEnd(); i++) if (!mine.has(i)) pool.push(i);
  const out = [], els = (e) => out.reduce((n, c) => n + (elemOf(c.i) === e ? 1 : 0), 0);
  const put = (c) => { if (c) { out.push(c); const k = pool.indexOf(c.i); if (k >= 0) pool.splice(k, 1); } };
  if (ups.length && rise.n % CLIMB.rise === CLIMB.rise - 1) put(cardUp(ups[roll(ups.length)]));
  const fits = pool.map((i) => cardNew(i, list)).filter((c) => c.born.length && !els(elemOf(c.i))); // 하나는 꼭 새 합일을 내요. 못 본 합일이 더 잘 나와요
  if (fits.length) { let sum = 0; const w = fits.map((c) => (sum += mixHas(c.born[0]) ? 1 : 3)), r = Math.random() * sum; put(fits[w.findIndex((v) => v > r)]); }
  while (out.length < CLIMB.cards && pool.length) { const far = pool.filter((i) => !els(elemOf(i))), from = far.length ? far : pool.filter((i) => els(elemOf(i)) < 2); if (!from.length) break; put(cardNew(from[roll(from.length)], list)); } // 되도록 기운이 다 다르게. 셋이 같은 기운일 수는 없어요
  return shuffle(out);
}
export const dealGift = () => rise.held.map((h) => ({ i: h.i, up: h.star < CLIMB.top, from: h.star, star: h.star < CLIMB.top ? starOn(h.star) : h.star, born: [], gift: true })); // 고수를 이긴 층: 지닌 혼 가운데 하나를 집으로 가져가요
const worth = (c) => (LEG[S.uq[c.i]] || 1) * (1 + CLIMB.star * c.star) + c.i * 0.0001;
export function choose(cards) { // 저절로 고를 때: 못 본 합일, 아는 합일, 별, 센 것 차례예요. 가져갈 때는 없던 것, 별이 가까운 것 차례예요
  let best = -1, bv = -1; cards.forEach((c, n) => {
    const fresh = c.born.filter((p) => !mixHas(p)).length, v = worth(c) + (c.gift ? (S.uq[c.i] > 0 ? 20 * nearStar(c.i) : 100) : fresh ? 300 + fresh * 10 : c.born.length ? 200 + c.born.length * 10 : c.up ? 100 : 0); if (v > bv) { bv = v; best = n; }
  }); return best;
}
function nearStar(i) { let n = S.us[i]; for (const to of SOUL.steps) { if (n < to) return (n + 1) / to; n -= to; } return 0; }
export function take(c) { // 골랐어요. 몇째 자리에 앉았는지 돌려줘요
  rise.n++; let k = rise.held.findIndex((h) => h.i === c.i); if (k >= 0) { rise.held[k].star = c.star; return k; }
  rise.held.push({ i: c.i, star: c.star }); return rise.held.length - 1;
}
