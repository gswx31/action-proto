// 지역 보물: 지역마다 거기서만 나오는 보물이 하나씩 있어요. 그 지역의 졸개를 오래 잡으면 나오고, 또 얻으면 여섯 단계까지 세져요. 한 번에 하나만 지녀요.
// 여기에는 표와 셈만 있어요. 들판에서 일어나는 일은 relic_run.js, 그림은 relic_art.js, 화면은 relic_ui.js예요. 기록은 core.js의 S.tz(단계), S.tw(지닌 것), S.th(마지막으로 얻은 뒤 잡은 몫)이고 환생해도 그대로예요.
// 불타는 사냥터도 여기 있어요: 열린 사냥터 가운데 셋이 한 시간마다 바뀌며 불타요. 시각과 S.top만으로 정해져서 따로 저장하지 않아요. 숫자는 모두 어림이에요.
import { S, Q, ZONE_N, STAGE_N, clamp, chance } from './core.js';
import { firstRelic } from './first.js';

export const TREASURE = { on: true, top: 6, up: 0.15, sure: 1.5, rich: 10, pow: [0.1, 0.02], most: 2 }; // on: 거짓이면 보물이 안 나와요, top: 단계의 끝, up: 단계마다 숫자가 커지는 몫, sure: 어림 수의 몇 배면 꼭 나오는지, rich: 우두머리 하나의 몫, pow: 전투력에 넣는 몫(밑값, 단계마다), most: 장비 드롭이 거드는 끝
const NEED = [900, 1500, 2400, 3600, 5000, 6000]; // 지역마다 하나가 나오기까지 잡는 수(어림). 그 뒤로는 150씩 늘어요
const TEST = Q.has('relic') && ['new', 'zone', 'job', 'all'].some((k) => Q.has(k)); // 시험: ?new&relic이면 금방 나오고, ?zone=3&relic=7이면 7번 보물을 지니고 시작해요. 맛보기 판에서만 들어요
export const TEST_Z = TEST ? clamp(Math.floor(+Q.get('relic')) || 0, 0, ZONE_N) - 1 : -1;
export const needOf = (z) => (TEST && TEST_Z < 0 ? 12 : (NEED[z] || NEED[5] + 150 * (z - 5)) * firstRelic(z));
export const lvK = (n) => 1 + TREASURE.up * (Math.max(1, n) - 1);

const p = (v) => `${+(v * 100).toFixed(1)}%`, n1 = (v) => +v.toFixed(1), many = (v) => Math.max(1, Math.round(v));
// 스무 보물. 숫자는 첫 단계의 것이고 단계마다 up만큼 커져요. say(q, k): 화면에 보이는 효과 한 줄
export const RELIC = [
  { name: '놋방울', c: '#ffd36a', step: 0.03, max: 0.6, secs: 4, say: (q, k) => `처치 시 공격 범위 +${p(q.step * k)} (최대 +${p(q.max)})` },
  { name: '대나무 피리', c: '#a9f0b8', k: 0.35, wait: 0.5, most: 40, say: (q, k) => `스킬이 한 번 더 발동 (피해 ${p(q.k * k)})` },
  { name: '도깨비 가면', c: '#5aa8ff', rich: 2, atk: 0.5, secs: 20, say: (q, k) => `우두머리 출현 ${q.rich}배, 처치 시 피해 ${p(q.atk * k)} 증가` },
  { name: '얼음 구슬', c: '#a8e6ff', secs: 1.5, k: 0.6, r: 2.2, most: 6, say: (q, k) => `치명타 시 빙결, 처치하면 주변까지 빙결 (${p(q.k * k)})` },
  { name: '단풍 부적', c: '#ff5a3a', max: 12, k: 0.8, r: 2, say: (q, k) => `처치한 자리에 단풍, 스킬 사용 시 폭발 (${p(q.k * k)})` },
  { name: '흑옥 인장', c: '#9a6ae0', secs: 8, fast: 1, say: (q, k) => `필살기 후 ${n1(q.secs * k)}초간 스킬 대기 시간 절반` },
  { name: '모래시계', c: '#f0cf8a', n: 6, in: 0.3, wait: 8, say: (q, k) => `한 번에 ${q.n}명 처치 시 스킬 대기 시간 초기화 (${n1(q.wait / k)}초마다)` },
  { name: '불씨 화로', c: '#ff8a3a', k: 0.4, secs: 3, r: 1.15, gap: 0.9, say: (q, k) => `지나간 자리가 ${q.secs}초 동안 불탐 (${p(q.k * k)})` },
  { name: '벌집 향낭', c: '#ffc23a', pack: 0.4, more: 1 / 3, low: 0.15, max: 40, say: (q, k) => `적이 ${p(q.pack * k)} 더 많이 출현` },
  { name: '나침반', c: '#7fd8ff', every: 100, coin: 20, min: 2, say: (q, k) => `${many(q.every / k)}명 처치마다 보물 상자 출현` },
  { name: '강물 등불', c: '#ffcf7a', max: 10, r: 7, k: 0.7, gap: 0.16, hold: 0.9, say: (q, k) => `처치 시 등불이 적에게 날아가 폭발 (${p(q.k * k)})` },
  { name: '토용 병사', c: '#d99a6a', every: 25, secs: 15, max: 3, k: 0.9, say: (q, k) => `${q.every}명 처치마다 토용 병사 소환 (${p(q.k * k)})` },
  { name: '부러진 현판', c: '#ffe08a', k: 4, r: 4, stun: 1.2, say: (q, k) => `스킬 4개를 모두 쓰면 거대한 검 낙하 (${p(q.k * k)})` },
  { name: '매의 깃털', c: '#e0b070', every: 3, k: 1.5, r: 8.5, open: 0.3, secs: 3, say: (q, k) => `매가 ${q.every}초마다 가장 강한 적 공격 (${p(q.k * k)})` },
  { name: '혼불 초롱', c: '#7ff0ff', secs: 3, hp: 0.4, wait: 90, k: 0.5, r: 1.7, say: (q, k) => `쓰러지면 혼불로 변신 후 부활 (체력 ${p(Math.min(1, q.hp * k))})` },
  { name: '용의 비늘', c: '#6fe0b4', every: 10, k: 0.9, hits: 6, r: 11, say: (q, k) => `스킬 ${q.every}번마다 용 소환 (${p(q.k * k)} × ${q.hits})` },
  { name: '저승 명부', c: '#a884d8', low: 0.15, boss: 0.04, say: (q, k) => `체력 ${p(q.low * k)} 이하인 적 즉시 처치 (보스 ${p(q.boss * k)})` },
  { name: '선녀의 부채', c: '#ffc4e0', r: 6, max: 9, say: (q, k) => `스킬 사용 시 ${n1(Math.min(q.max, q.r * k))}m 안의 적을 앞으로 모음` },
  { name: '벼락 북', c: '#ffe45a', every: 1, k: 0.9, r: 2, say: (q, k) => `${q.every}초마다 적이 많은 곳에 벼락 (${p(q.k * k)})` },
  { name: '이름 없는 검자루', c: '#dfe8f6', k: 0.45, wait: 0.13, say: (q, k) => `기본 공격이 두 번 적중 (피해 ${p(q.k * k)})` },
];
export const relicSay = (z, n = S.tz[z]) => RELIC[z].say(RELIC[z], lvK(n));
export const relicPow = () => (TREASURE.on && S.tw >= 0 && S.tz[S.tw] > 0 ? TREASURE.pow[0] + TREASURE.pow[1] * S.tz[S.tw] : 0); // 지닌 보물이 전투력에 더하는 몫
export const relicSum = () => S.tz.reduce((n, v) => n + (v > 0 ? 1 : 0), 0);
export const chaseK = (z) => (S.tz[z] >= TREASURE.top ? 1 : Math.min(1, S.th[z] / (needOf(z) * TREASURE.sure))); // 다음 하나까지 찬 몫
export function relicHunt(z, w, more = 1) { // 그 지역에서 w만큼 잡았어요. 나왔으면 이제 몇 단계인지, 아니면 0
  if (!TREASURE.on || S.tz[z] >= TREASURE.top) return 0; const N = needOf(z); S.th[z] += w;
  if (S.th[z] < N * TREASURE.sure && !chance((w * more) / N)) return 0; S.th[z] = 0; return ++S.tz[z];
}
export function relicRest(z, w) { if (TREASURE.on && S.tz[z] < TREASURE.top) S.th[z] = Math.min(needOf(z) * TREASURE.sure, S.th[z] + w); } // 쉬는 동안 잡은 몫은 쌓이기만 해요. 꽉 찼으면 돌아와서 처음 잡는 적이 줘요

// ───────── 불타는 사냥터 ─────────
export const BURN = { on: true, from: 6, gain: 1.5, relic: 2, gap: 0.6 }; // on: 거짓이면 꺼져요, from: 사냥터가 이만큼 열려야 셋(그 전에는 하나), gain: 경험치와 은자, relic: 보물이 나올 확률, gap: 약한 적이라 줄어드는 경험치의 바닥
const HOUR = 3600000, mix = (h, k) => { let x = (h * 374761393 + k * 668265263) | 0; x = Math.imul(x ^ (x >>> 13), 1274126177); return (x ^ (x >>> 16)) >>> 0; }; // 시각마다 늘 같은 어림수
let hotKey = '', hot = [];
export function burning() { // 지금 불타는 스테이지들. 가까운 곳, 가운데, 오래된 곳에서 하나씩
  if (!BURN.on) return hot; const h = Math.floor(Date.now() / HOUR), n = Math.min(S.top + 1, STAGE_N), key = `${h}|${n}`; if (key === hotKey) return hot; hotKey = key;
  if (n < BURN.from) return (hot = [mix(h, 1) % n]);
  const a = n - 5 + (mix(h, 1) % 5), old = n - 5, half = Math.ceil(old / 2), c = mix(h, 3) % half; let b = old > half ? half + (mix(h, 2) % (old - half)) : n - 5 + (mix(h, 2) % 5); if (b === a) b = b + 1 < n ? b + 1 : b - 1;
  return (hot = [a, b, c]);
}
export const burnOn = (i) => burning().includes(i);
export const burnLeft = () => Math.max(1, Math.ceil((HOUR - (Date.now() % HOUR)) / 60000)); // 바뀌기까지 남은 분
