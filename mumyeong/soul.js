// 무기 혼과 합일: 낀 무기 옆에 고유 무기를 하나 더 얹으면 그 힘이 같이 터져요. 같은 고유 무기를 거듭 얻으면 별이 붙고, 두 무기의 기운이 서로 다르면 둘이 섞인 합일이 터져요.
// 여기에는 표와 셈만 있어요. 들판에서 일어나는 일은 soul_run.js, 화면은 soul_ui.js예요. 기록은 core.js의 S.soul(얹은 것), S.us(더 얻은 수), S.fu(한 번이라도 터뜨린 합일)이고 환생해도 그대로예요. 숫자는 모두 어림이에요.
import { S, Q, PER, STAGE_N } from './core.js';
import { UNIQ, uniqSay } from './uniq.js';

export const SOUL = { on: true, k: 0.8, star: 0.2, big: 1.3, twice: 0.6, gap: 0.3, steps: [1, 2, 4, 8, 16], pow: 0.12, powStar: 0.02, powMix: 0.04, due: 0.16, dueAt: [60, 75] }; // on: 거짓이면 혼과 별이 꺼져요, k: 혼으로 얹은 힘의 몫, star: 별 하나마다 세지는 몫, big: 별 셋의 넓이와 수, twice·gap: 별 다섯의 두 번째 힘과 늦은 초, steps: 별마다 더 얻을 수, pow: 전투력에 넣는 몫, due: 적이 미리 셈하는 몫, dueAt: 그 몫이 차기 시작하는 레벨과 다 차는 레벨
export const MIX = { on: true, every: 6, wait: 0.8, force: 0.55, gain: 0.02 }; // on: 거짓이면 합일이 꺼져요, every: 몇 초마다, wait: 두 힘이 잠잠하면 이만큼 더 기다렸다가 저절로, force: 1초에 내는 몫(지역의 몫에 곱해요), gain: 처음 터뜨릴 때마다 영영 오르는 공격력과 체력
const LEG = [0, 0, 0, 0, 1, 1.25, 1.5]; // 등급의 배수. data.js의 legK와 같아요
const TEST = Q.has('soul') && ['new', 'zone', 'job', 'all', 'tower'].some((k) => Q.has(k)); // 시험: ?zone=3&soul이면 고유 무기 몇을 지니고 시작해요. 맛보기 판에서만 들어요

// ───────── 여덟 기운 ─────────
export const ELEM = [
  { name: '불', c: '#ff7a33', d: '<path d="M12.600 1.800Q19.800 7.800 19.800 14.200A7.800 7.800 0 0 1 4.200 14.200Q4.200 10 8.600 6.200Q8.500 10.400 10.900 11.600Q13.800 7.400 12.600 1.800Z"/>' },
  { name: '얼음', c: '#7fdcff', d: '<path d="M12 2V22M3.300 7L20.700 17M20.700 7L3.300 17M8.800 3.600L12 6.400L15.200 3.600M8.800 20.400L12 17.600L15.200 20.400M3.400 11.400L7.200 9.300L6.700 5M20.600 12.600L16.800 14.700L17.300 19M3.400 12.600L7.200 14.700L6.700 19M20.600 11.400L16.800 9.300L17.300 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' },
  { name: '독', c: '#9fe04a', d: '<path fill-rule="evenodd" d="M12 1.800Q19.400 10.200 19.400 15A7.400 7.400 0 0 1 4.600 15Q4.600 10.200 12 1.800ZM9.300 11.800A2 2 0 1 0 9.300 15.800A2 2 0 1 0 9.300 11.800ZM14.700 11.800A2 2 0 1 0 14.700 15.800A2 2 0 1 0 14.700 11.800ZM10.300 18.200H13.700V19.900H10.300Z"/>' },
  { name: '벼락', c: '#ffe24d', d: '<path d="M14.600 1.500L4.600 13.600H10.600L8.400 22.500L19.400 9.600H13Z"/>' },
  { name: '검', c: '#dfe9f5', d: '<path d="M21.800 2.200L20.600 7.800L10.900 17.500L6.500 13.100L16.200 3.400ZM4.700 12.100L11.900 19.300L10.200 21L7.700 18.500L4.900 21.800L2.200 19.100L5.500 16.300L3 13.800Z"/>' },
  { name: '바위', c: '#d6a765', d: '<path d="M1.600 20.500L8.200 6.800L11.600 11.600L15 3.500L22.400 20.500Z"/>' },
  { name: '바람', c: '#8ff0c8', d: '<path d="M2.500 9H14.200A3.200 3.200 0 1 0 11.200 5M2.500 13.200H19A3 3 0 1 1 16.200 17.200M2.500 17.400H10.600A2.300 2.300 0 1 1 8.500 20.600" fill="none" stroke="currentColor" stroke-width="2.400" stroke-linecap="round"/>' },
  { name: '짐승', c: '#ff9ac4', d: '<path d="M12 10.800C15.600 10.800 18.400 14.600 18.400 17.800C18.400 21.600 14.700 21 12 21C9.300 21 5.600 21.600 5.600 17.800C5.600 14.600 8.400 10.800 12 10.800Z"/><ellipse cx="4.200" cy="11.300" rx="2.200" ry="2.900"/><ellipse cx="9" cy="5.800" rx="2.300" ry="3.200"/><ellipse cx="15" cy="5.800" rx="2.300" ry="3.200"/><ellipse cx="19.800" cy="11.300" rx="2.200" ry="2.900"/>' },
];
export const signOf = (e) => `<svg viewBox="0 0 24 24" fill="currentColor" style="color:${ELEM[e].c}" aria-label="${ELEM[e].name}">${ELEM[e].d}</svg>`;
// 스테이지마다 그 고유 무기의 기운. 한 줄이 한 지역이에요. 0 불, 1 얼음, 2 독, 3 벼락, 4 검, 5 바위, 6 바람, 7 짐승
const OF = [
  5, 0, 6, 5, 7, 4, 2, 6, 4, 5, 3, 0, 3, 4, 7, 1, 5, 1, 4, 1, 7, 2, 6, 0, 7,
  5, 4, 6, 3, 3, 6, 4, 6, 2, 5, 0, 2, 0, 5, 0, 2, 7, 2, 7, 2, 1, 6, 3, 4, 6,
  1, 6, 0, 4, 1, 7, 5, 4, 2, 5, 0, 4, 6, 0, 4, 6, 7, 5, 7, 6, 1, 0, 2, 6, 0,
  1, 7, 1, 3, 7, 5, 4, 5, 3, 0, 1, 6, 7, 5, 6, 3, 4, 5, 3, 0, 4, 3, 4, 6, 4,
];
export const elemOf = (i) => OF[i];

// ───────── 합일 스물여덟 ─────────
// a, b: 두 기운, n: 이름, c·d: 두 빛깔, hits: 몇 번 때리는지, m: 한꺼번에 여럿을 때리는 만큼 깎는 몫. 그림은 soul_run.js의 SHOW가 같은 차례로 내요
export const FUSE = [
  [0, 1, '빙화폭', '#ff8a3a', '#8fe6ff', 2, 0.85], [0, 2, '독염', '#b6ff2e', '#ff8a2a', 3, 0.85], [0, 3, '뇌화', '#ffb02e', '#ff5a1f', 2, 0.9], [0, 4, '화염검', '#ff6a22', '#ffd27a', 3, 0.85], [0, 5, '유성우', '#ff7a2a', '#8a5a3a', 5, 0.95], [0, 6, '화선풍', '#ff5a1a', '#ffd05a', 5, 0.95], [0, 7, '주작', '#ff4a2a', '#ffc040', 2, 0.85],
  [1, 2, '빙독무', '#7fe8b0', '#9fe4ff', 4, 0.85], [1, 3, '빙뢰', '#9fe4ff', '#fff07a', 3, 0.85], [1, 4, '빙검우', '#bfeaff', '#e8f6ff', 4, 0.85], [1, 5, '빙산', '#8fd8ff', '#ffffff', 1, 0.85], [1, 6, '빙설풍', '#dff4ff', '#8fd8ff', 5, 0.85], [1, 7, '백호', '#f2f8ff', '#8fd8ff', 3, 0.85],
  [2, 3, '독뢰', '#a8ff3a', '#e8ff9a', 2, 0.9], [2, 4, '독검진', '#8fe04a', '#d8ffb0', 6, 0.9], [2, 5, '독운석', '#7ec83a', '#5a7a2a', 5, 0.9], [2, 6, '독풍', '#9ae84a', '#d0ff9a', 3, 0.85], [2, 7, '만사굴', '#5fd06a', '#c8ff5a', 2, 0.9],
  [3, 4, '낙뢰검', '#fff07a', '#dfe9ff', 2, 0.85], [3, 5, '벽력암', '#ffe04a', '#b08a5a', 2, 0.85], [3, 6, '뇌운', '#c8b4ff', '#fff3a0', 5, 0.9], [3, 7, '뇌룡', '#ffe94a', '#a8c4ff', 6, 1.7],
  [4, 5, '검산', '#e4d4b4', '#d6a765', 3, 0.85], [4, 6, '질풍검', '#c8fff0', '#ffffff', 3, 0.85], [4, 7, '검룡', '#e8f0ff', '#b8c8e8', 6, 1.7],
  [5, 6, '황사풍', '#e0b060', '#a87a3a', 6, 0.9], [5, 7, '현무', '#8fc0a0', '#d6a765', 2, 0.85],
  [6, 7, '질풍랑', '#a8ffe0', '#ffffff', 3, 0.9],
].map(([a, b, n, c, d, hits, m]) => ({ a, b, n, c, d, hits, m }));
export const mixOf = (a, b) => (a === b ? -1 : FUSE.findIndex((f) => (f.a === a && f.b === b) || (f.a === b && f.b === a))); // 두 기운이 섞이면 몇째 합일인지. 같은 기운이면 -1
export const mixHas = (p) => !!(S.fu & (1 << p));
export const mixCount = () => { let n = 0; for (let p = 0; p < FUSE.length; p++) if (mixHas(p)) n++; return n; };
export const mixK = () => (MIX.on ? MIX.gain * mixCount() : 0); // 찾아낸 합일만큼 오르는 공격력과 체력
export function mixFind(p) { if (p < 0 || mixHas(p)) return false; S.fu |= 1 << p; return true; }

// ───────── 별 ─────────
export const starAt = (n) => { let s = 0; for (const k of SOUL.steps) { if (n < k) break; n -= k; s++; } return s; };
export const gemStar = (i) => (SOUL.on && S.uq[i] > 0 ? starAt(S.us[i]) : 0); // 그 고유 무기의 별(0~5)
export const gemNext = (i) => { let n = S.us[i]; for (const to of SOUL.steps) { if (n < to) return { n, to }; n -= to; } return null; }; // 다음 별까지: 얻은 수, 드는 수. 다 찼으면 null
export const gemK = (i) => 1 + SOUL.star * gemStar(i);
const MANY = new Set(['spike', 'cuts', 'wolf', 'snake', 'knives', 'bolt', 'shade', 'pet', 'bomb']), HARD = new Set(['echo', 'drink', 'pillars', 'lance']), bigger = {}; // 수가 느는 것, 넓이도 수도 없어서 그만큼 세지는 것. 나머지는 넓어져요
export function gemOf(i, s = gemStar(i)) { // 별 셋부터 달라지는 그 힘의 숫자
  const u = UNIQ[i]; if (s < 3) return u; const key = `${i}|${s > 4}`; if (bigger[key]) return bigger[key];
  const o = { ...u }, K = SOUL.big; if (u.fx === 'moon') o.secs = +(u.secs * K * (s > 4 ? 1.25 : 1)).toFixed(1); else if (MANY.has(u.fx)) { o.hits = Math.round(u.hits * K); o.k = (u.k * u.hits * K) / o.hits; } else if (HARD.has(u.fx)) o.k = u.k * K; else o.r = u.r * K; return (bigger[key] = o);
}
export const gemText = (i) => { const s = gemStar(i), g = gemNext(i); return S.uq[i] > 0 ? [s ? `★${s}` : '', g ? `${g.n}/${g.to}` : ''].filter(Boolean).join(' ') : ''; }; // ★2 3/4
export const gemLog = (r) => (r && r.u >= 0 && r.more ? [r.rose ? '고유 무기 승급' : '고유 무기 중첩', `${r.name} ${gemText(r.u)}`, UNIQ[r.u].c] : ['']); // 거듭 얻은 것을 알리는 왼쪽 한 줄. 알릴 것이 없으면 빈 글이라 안 떠요
export function gemDrop(i, first) { // 고유 무기를 얻었어요. 돌려주는 값: { star: 지금 별, rose: 별이 새로 붙었는지, more: 거듭 얻은 것인지, ask: 아직 못 본 합일을 낼 것인지 }
  const was = gemStar(i), more = SOUL.on && !first; if (more && S.us[i] < 9999) S.us[i]++; const star = gemStar(i); return { star, rose: star > was, more: more && (star > was || star < SOUL.steps.length), ask: askOf(i) };
}

// ───────── 얹은 혼 ─────────
export const wornUniq = (g = S.gear.sword) => (g.g > 3 && g.s > 0 ? g.s - 1 : -1); // 낀 무기가 몇째 고유 무기인지. 아니면 -1
export const soulNow = () => (SOUL.on && S.soul >= 0 && S.uq[S.soul] > 0 ? S.soul : -1);
const share = (z) => [0.7, 0.8, 1, 1.2, 1.5, 1.8][z] || 1.8 + 0.06 * (z - 5); // 지역마다 고유 무기가 1초에 내는 몫. uniq.js의 SHARE와 같아요
export const mixForce = (z) => MIX.force * share(z) * MIX.every; // 합일 한 번이 내는 몫(공격력의 몇 배)
export const soulK = (i) => LEG[S.uq[i]] * gemK(i) * SOUL.k; // 혼으로 얹은 힘의 배수. 회복과 공격력 증가에도 곱해요
export const soulUp = (i, z) => share(z) / share(Math.floor(i / PER)); // 피해는 지금 지역에 맞춰 세져요. 회복과 공격력 증가에는 안 곱해요
export const soulSay = (i, z) => { const u = gemOf(i); return uniqSay(i, soulK(i), { ...u, k: u.k * soulUp(i, z) }); };
export const pairNow = (g) => { const a = wornUniq(g), b = soulNow(); return MIX.on && a >= 0 && b >= 0 ? mixOf(OF[a], OF[b]) : -1; }; // 지금 낸 수 있는 합일
export function askOf(i) { const a = wornUniq(); if (!SOUL.on || !MIX.on || a < 0) return false; const p = mixOf(OF[a], OF[i]); return p >= 0 && !mixHas(p); } // 낀 무기와 아직 못 본 합일을 내는지
export function soulPow(gear = S.gear) { // 전투력에 넣는 몫
  if (!SOUL.on) return 0; const a = wornUniq(gear.sword), b = soulNow(); return (a >= 0 ? SOUL.powStar * gemStar(a) : 0) + (b >= 0 ? SOUL.pow * LEG[S.uq[b]] + SOUL.powStar * gemStar(b) : 0) + (pairNow(gear.sword) >= 0 ? SOUL.powMix : 0);
}
export const soulDue = (L) => { const [a, b] = SOUL.dueAt; return SOUL.on ? 1 + SOUL.due * Math.min(1, Math.max(0, (L - a) / (b - a))) * Math.min(1, b / L) : 1; }; // 적이 미리 셈하는 몫. 고유 무기가 둘이 되는 셋째 지역부터 차고, 그 뒤로는 혼의 몫이 스킬보다 작아지는 만큼 줄어요
export function soulPick() { // 저절로 얹을 것. 손으로 고른 적이 있거나 그대로 둘 것이면 -1
  if (!SOUL.on || S.seen.sl) return -1; const now = soulNow(), a = wornUniq(); if (now >= 0 && now !== a) return -1;
  let best = -1, bv = -1, n = 0; for (let i = 0; i < STAGE_N; i++) { if (!(S.uq[i] > 0)) continue; n++; if (i === a) continue; const p = a >= 0 ? mixOf(OF[a], OF[i]) : -1, v = LEG[S.uq[i]] * gemK(i) + (p >= 0 ? (mixHas(p) ? 0.5 : 0.8) : 0) + i * 0.0001; if (v > bv) { bv = v; best = i; } } return n > 1 ? best : -1;
}
export function soulTry() { // 시험으로 지니고 시작하는 것들
  if (!TEST || S.seen.st) return; S.seen.st = 1; const top = Math.max(1, S.top); [0, 1, 2, 4, 5, 6].forEach((i, k) => { S.uq[i] = Math.max(S.uq[i], k === 1 ? 5 : 4); S.us[i] = [0, 7, 1, 3, 0, 31][k]; }); for (const i of [10, 15, 28]) if (i < top + 5) { S.uq[i] = Math.max(S.uq[i], 4); S.us[i] = 2; }
  const g = S.gear.sword; if (wornUniq() < 0) { g.g = 4; if (!(g.s > 0)) g.s = 1; } S.uq[g.s - 1] = Math.max(S.uq[g.s - 1], g.g);
}
