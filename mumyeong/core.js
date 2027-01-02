// 무명검객 공통: three, 수학, 화면 정보, 저장, 알림.
// 다른 파일은 모두 여기서 THREE를 가져가요. three를 직접 import하지 않아요.
import * as THREE from '../shared/vendor/three-0.187.0/three.module.min.js';
export { THREE };

export const Q = new URLSearchParams(location.search);
export const DEV = Q.has('dev');

// ───────── 수학 ─────────
export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
export const rint = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
export const chance = (p) => Math.random() < p;
export const angDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a)); // a에서 b로 가는 가장 짧은 각
export const ease = {
  in2: (t) => t * t,
  in3: (t) => t * t * t,
  out2: (t) => 1 - (1 - t) * (1 - t),
  out3: (t) => 1 - (1 - t) ** 3,
  out5: (t) => 1 - (1 - t) ** 5,
  inOut2: (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2),
  back: (t) => { const c = 1.70158, u = t - 1; return 1 + (c + 1) * u * u * u + c * u * u; },
};
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
// 카메라에서 얼마나 떨어져야 가로 w, 세로 h 미터가 다 보이는지
export const fitDist = (fov, aspect, w, h) => { const t = Math.tan((fov * Math.PI) / 360); return Math.max(h / (2 * t), w / (2 * t * aspect)); };

// ───────── 화면과 시각(main.js가 채워요) ─────────
export const view = { w: 390, h: 844, dpr: 1, aspect: 0.46, portrait: true, low: false, few: false, touch: false, rest: false, top0: 0, bot0: 0 }; // rest: 절전 모드인지(rest_ui.js). top0, bot0: 세로 화면에서 위쪽 판의 아래 끝과 아래쪽 판의 위 끝(px). 그 사이가 싸움이 보이는 자리예요(screen.js가 재요)
export const time = {
  t: 0, dt: 0, raw: 0, scale: 1, // t: 게임 시각(초), dt: 느려짐이 들어간 프레임 시간, raw: 진짜 프레임 시간
  _to: 0, _k: 1,
  slow(k, secs) { this._k = k; this._to = performance.now() + secs * 1000; }, // 진짜 시간 secs초 동안 k배로 느리게
};
const _p = new THREE.Vector3();
export function toScreen(p, cam, out = {}) {
  _p.copy(p).project(cam);
  out.x = (_p.x * 0.5 + 0.5) * view.w; out.y = (-_p.y * 0.5 + 0.5) * view.h; out.behind = _p.z > 1;
  return out;
}

// ───────── 알림과 오류 ─────────
const H = {};
let errShown = 0;
export function report(e, where = '') {
  console.error('[무명검객]', where, e);
  if (!DEV || errShown > 6) return;
  errShown++;
  const d = document.createElement('div');
  d.style.cssText = 'position:fixed;left:6px;right:6px;bottom:' + (6 + errShown * 30) + 'px;z-index:99;background:#7a1d12;color:#fff;font:12px monospace;padding:4px 6px;white-space:pre-wrap;pointer-events:none';
  d.textContent = where + ' ' + (e && e.stack ? e.stack.slice(0, 300) : e);
  document.body.appendChild(d);
}
export const bus = {
  on(n, f) { (H[n] || (H[n] = [])).push(f); return () => { H[n] = H[n].filter((x) => x !== f); }; },
  emit(n, d) { const a = H[n]; if (a) for (const f of a.slice()) { try { f(d); } catch (e) { report(e, 'bus ' + n); } } },
};

// ───────── 바깥 틀(토스) ─────────
// 토스 묶음은 window.MM_PLATFORM에 이런 것을 넣어 줘요. 없으면 그냥 웹처럼 돌아요.
// { ready: Promise, saved: 저장된 글, save(글), haptic(종류), log(이름, 값), submitScore(수), share(글), askReview() }
export const hasPf = (name) => !!(window.MM_PLATFORM && typeof window.MM_PLATFORM[name] === 'function');
export function pf(name, ...a) {
  if (!hasPf(name)) return undefined;
  try { return window.MM_PLATFORM[name](...a); } catch (e) { report(e, '틀 ' + name); return undefined; }
}
export const track = (name, params = {}) => { pf('log', name, params); }; // 콘솔 분석에 보이는 행동 이름

// ───────── 저장 ─────────
export const MORE_WAYS = ['spear', 'twin', 'fist', 'dao', 'bow', 'fan', 'beast']; // 내공 상점에서 여는 캐릭터(ways.js). 값이 싼 것부터
export const WHO = ['sword', 'poison', 'dart', ...MORE_WAYS].find((id) => id === Q.get('way')) || ''; // ?way=bow면 활로 시작하는 맛보기 판. ?job, ?zone과 같이 써도 되고, 혼자 쓰면 ?all처럼 이어져요
export const ALL = Q.has('all') || (!!WHO && !Q.has('job') && !Q.has('zone')); // Lv.30에서 시작하고, 전직할 때마다 다시 Lv.30이라 5차 전직까지 이어서 해 보는 판
export const TRY = Q.has('job') ? clamp(Math.floor(+Q.get('job')) || 1, 1, 5) : 0; // ?job=3이면 3차 전직 바로 앞(2차 직업 Lv.30)에서 시작하는 판
export const PALS = Q.has('mate'); // ?mate면 동료 일곱이 모인 채로 3지역에서 시작하고, 마지막 한 명이 곧 난입하는 판
export const GO = Q.has('zone') ? clamp(Math.floor(+Q.get('zone')) || 1, 1, 20) : PALS ? 3 : 0; // ?zone=9면 9지역에 막 들어선 모습으로 시작하는 판
export const RE = Q.has('re') ? clamp(Math.floor(+Q.get('re')) || 0, 0, 9) : -1; // ?re면 첫 환생 바로 앞, ?re=2면 두 번 환생한 모습으로 시작하는 판
export const KIT = (Q.get('kit') || '').replace(/,/g, ' '); // ?kit=donut,quake면 어느 보스든 이 큰 기술만 쓰는 시험판(boss_kit.js의 SHAPE)
export const DEEP = Q.has('deep') ? clamp(Math.floor(+Q.get('deep')) || 1, 1, 2) : 0; // ?zone=4&deep=1이면 4지역 앞의 보스를 다 이기고 그 악몽(2면 지옥) 앞에 선 판. 열 때마다 새로 시작해요
export const TOW = Q.has('tower') ? clamp(Math.floor(+Q.get('tower')) || 12, 1, 300) : 0; // ?tower면 최고 기록 12층인 모습으로, ?tower=30이면 30층인 모습으로 곧바로 무한의 탑에 들어가는 판. 기록은 남기지 않아요
const KEY0 = DEEP ? `mumyeong:deep${DEEP}` : TOW ? 'mumyeong:tower' : RE >= 0 ? `mumyeong:re${RE}` : ALL ? 'mumyeong:all' : GO ? `mumyeong:zone${GO}${PALS ? ':mate' : ''}` : TRY ? `mumyeong:job${TRY}` : Q.has('new') ? 'mumyeong:new' : 'mumyeong:v1', KEY = KEY0 + (WHO ? `:${WHO}` : ''); // 맛보기 판과 ?new(열 때마다 처음부터)는 기록을 따로 둬요
export const JOB_LV = 30, JOB_MAX = 5; // 이 레벨에 전직해요. 전직은 다섯 번이고, 마지막 직업은 레벨에 끝이 없어요
export const PER = 5, ZONE_N = 20, STAGE_N = ZONE_N * PER; // 지역마다 스테이지 다섯, 지역 스물이라 모두 백이에요. 앞의 여섯 지역은 전직 단계와 짝이고, 그 뒤는 마지막 직업으로 올라가요
export const JING_N = 8; // 경지의 수(grow.js의 JING)
export const MATE_N = 8; // 동료가 될 수 있는 고수의 수(rival.js)
export const SLOT_IDS = ['sword', 'robe', 'hat', 'glove', 'shoe', 'charm']; // 장비 여섯 칸: 무기, 갑옷, 투구, 장갑, 신발, 목걸이
export const FORCE = [1.4, 1.75, 2.5, 3.3, 4.6, 5.8]; // 전직 단계마다 스킬 넷이 1초에 내는 몫(어림)
export const bareGear = () => Object.fromEntries(SLOT_IDS.map((k) => [k, { g: 0, p: 0, up: 0, s: 0, o: [] }])); // 처음 차림
const fresh = () => ({
  v: 1,
  lv: 1, // 레벨(1~30). 소수점은 다음 레벨까지 찬 경험치
  job: 0, // 전직 단계(0~5). 전직하면 캐릭터를 다시 고르고 lv는 1로 돌아가요
  way: '', // 지금 캐릭터(mu.js의 LINES): sword, poison, dart와 MORE_WAYS. 비어 있으면 맨 처음에 골라요
  per: PER, // 지역마다 스테이지 수. v10까지의 기록(셋)을 알아보고 옮겨 줘요
  top: 0, stage: 0, // 보스를 이긴 스테이지 수(0~100), 지금 고른 스테이지(0~99). 표는 data.js의 STAGES
  own: Array(STAGE_N).fill(0), // 스테이지마다 모은 장비. SLOT_IDS 차례로 한 자리씩 켜져서 여섯을 다 모으면 63이에요
  bag: [], low: 4, // 인벤토리와 자동 판매 등급(0~4). 이 등급보다 낮고 입은 것보다 약한 장비는 줍자마자 팔아요. 처음은 4라서 전설 이상만 남아요. 0이면 안 팔아요
  uq: Array(STAGE_N).fill(0), // 스테이지마다 얻은 고유 무기의 가장 좋은 등급(4~6). 0이면 아직 못 얻은 것
  hunt: Array(STAGE_N).fill(0), // 고유 무기를 마지막으로 얻은 뒤 그 스테이지에서 잡은 몫. 많이 쌓이면 꼭 나와요(data.js)
  ms: Array(STAGE_N).fill(0), // 스테이지마다 잡은 마리 수. 많이 잡으면 별이 셋까지 붙어요(data.js의 STAR). 환생해도 그대로예요
  hush: {}, // 더 좋은 장비 알림을 닫은 칸과 그 장비의 등급. 그보다 높은 등급이 나올 때까지 그 칸은 알리지 않아요
  bal: 17, // 숫자 판. 없으면 v12까지의 기록이에요. 옛 기록이면 장비의 세기를 지금 셈으로 옮겨요(아래 load)
  dryG: 0, // 영웅 이상 장비 없이 잡은 마리 수. 많이 쌓이면 다음 장비가 꼭 영웅이에요(data.js)
  coin: 0, // 은자
  gear: bareGear(), // g: 등급(0~6), p: 세기(data.js), up: 그 칸을 강화한 횟수(갈아입어도 그대로), s: 어느 벌인지(0은 처음 차림, 스테이지 번호 + 1). 잠근 장비에는 lock: 1(안 팔려요), 재련한 장비에는 rf: [바꾸는 줄, 횟수]가 붙어요
  nick: '무명검객', // 칭호
  masks: 0, jars: 0, duels: 0, lost: 0, // 처치, 깬 항아리, 이긴 보스전, 진 보스전
  secs: 0, // 논 시간
  auto: true, abo: false, spd: 0, // 자동 사냥, 보스까지 자동으로 도전하는지, 고른 배속(0이면 ×1, 하나에 0.5배씩). 뒤의 둘은 내공 상점에서 열어요
  mute: false, still: false, // 소리 끔, 진동 끔
  tr: {}, br: {}, // 수련마다 올린 횟수, 영약마다 남은 초(grow.js)
  re: 0, qi: 0, qk: {}, // 환생 횟수, 남은 내공력, 내공마다의 레벨(grow.js)
  best: 0, // 지난 생까지 가장 많이 이긴 스테이지 수
  fell: 0, // 보스 자동 진행 중에 거듭 쓰러져 물러났을 때의 전투력. 그보다 세지면 가장 높은 스테이지로 돌아가요. 0이면 물러나 있지 않아요
  tower: 0, // 무한의 탑에서 오른 층(trial_run.js). 환생해도 그대로예요
  jing: 0, xin: 0, // 경지(grow.js의 JING)와 모아 둔 심득. 환생해도 그대로예요
  mate: -1, mates: Array(MATE_N).fill(0), // 데리고 다니는 동료(rival.js의 몇째인지, 없으면 -1)와 고수마다 이긴 횟수. 환생해도 그대로예요
  tz: Array(ZONE_N).fill(0), tw: -1, th: Array(ZONE_N).fill(0), // 지역 보물(relic.js): 단계(0이면 없음), 지닌 것(없으면 -1), 마지막으로 얻은 뒤 잡은 몫. 환생해도 그대로예요
  thf: 300, // 다음 황금 도적까지 남은 사냥 시간(초). thief_run.js가 써요. 환생해도 그대로예요
  dae: 0, fb: 0, stl: 300, // 대두목까지 잡은 우두머리(0~10), 가장 길었던 연속 처치, 다음 비석까지 남은 사냥 시간(초). 모두 hunt_run.js가 써요. 환생해도 그대로예요
  soul: -1, us: Array(STAGE_N).fill(0), fu: 0, // 무기 혼(soul.js): 얹은 고유 무기(없으면 -1), 고유 무기마다 처음 뒤로 더 얻은 수, 한 번이라도 터뜨린 합일(한 자리씩). 환생해도 그대로예요
  dm: Array(STAGE_N).fill(0), // 보스마다 이번 생에 이긴 깊은 단계: 0이면 보통까지, 1이면 악몽까지, 2면 지옥까지(depth.js). 환생하면 지워요
  fi: 0, // 처음 10분에서 마친 걸음의 수(first.js). 첫 생에만 세고, 환생하면 더 안 봐요
  near: [], // 아직 못 이긴 보스에게 가장 가까이 간 기록: [스테이지, 남은 체력(%)]이고 악몽과 지옥이면 셋째에 단계(1, 2)가 붙어요. 도전 단추에 보여요. 이기면 안 보이고, 환생하면 지워요
  qs: 0, qn: 0, noq: false, // 임무(quest.js): 지금 몇째인지, 그 임무를 받은 뒤로 한 몫, 화면에서 껐는지. 환생해도 이어져요
  seen: {}, // 한 번씩만 보여 준 것
  at: 0, // 마지막으로 저장한 때
});
export const S = fresh();
export const level = () => Math.floor(S.lv + 1e-9);
export const full = () => S.job * JOB_LV + level(); // 전직까지 더한 레벨. 셈은 모두 이 수로 해서 전직해도 약해지지 않아요
export const capped = () => S.job < JOB_MAX && level() >= JOB_LV; // 전직해야 더 오르는 레벨
export const skillPow = (l = level()) => { const n = 1.2 * (Math.max(1, l) - 1); return 1 + 0.02 * Math.min(76, n) + 0.003 * Math.max(0, n - 76); }; // 스킬의 피해에 곱하는 값. 이 직업의 레벨을 따라 스킬 넷이 같이 세져요(Lv.30이면 1.7배, Lv.64부터는 천천히)

// ───────── 땅 ─────────
// 스테이지마다 제 땅이 하나씩 있어요(world.js의 setTheme). 첫 땅에만 객잔 마당이 딸려 있어요. 땅을 바꾸는 것은 main.js의 settle 한 곳에서만 해요
export const EDGE = [-6, -35, -68]; // 옛 땅의 구역이 시작하는 z. 첫 값은 마당이 끝나는 자리예요
export const land = { i: 0, zone: 0, yard: true }; // 지금 서 있는 땅: 몇째 스테이지의 것인지, 어느 지역인지, 마당이 딸렸는지
export const arena = { on: '', st: null, left: 0, rich: 0, big: 0, floor: 0 }; // 던전과 탑에 들어가 있을 때(trial_run.js). on: 무엇인지, st: 사냥터를 대신하는 가짜 스테이지, left: 아직 안 나온 적의 수, rich: 아직 안 나온 우두머리의 수, floor: 탑의 지금 층
export const zoneAt = (z) => (land.yard && z > EDGE[0] ? -1 : land.zone); // -1은 객잔 마당

const opts = (a) => (Array.isArray(a) ? a.filter((q) => Array.isArray(q) && typeof q[0] === 'string' && +q[1] > 0).slice(0, 6).map((q) => [q[0], +q[1]]) : []); // 장비 효과: [이름, 크기]들
const K12 = [1, 1.3, 1.7, 2.2, 3], K13 = [1, 1.15, 1.35, 1.6, 2], K14 = [1, 1.12, 1.28, 1.48, 1.72, 2.02, 2.4], G_MAX = K14.length - 1; // 숫자 판마다 등급이 곱하던 몫. K14는 data.js의 GRADE와 같아요
const tags = (g) => ({ ...(+g.dp > 0 ? { dp: +g.dp > 1 ? 2 : 1 } : {}), ...(g.lock ? { lock: 1 } : {}), ...(Array.isArray(g.rf) ? { rf: [Math.max(0, Math.floor(+g.rf[0]) || 0), Math.max(0, Math.floor(+g.rf[1]) || 0)] } : {}) }); // 장비에 붙은 표시: 악몽(1)이나 지옥(2)에서 나온 것, 잠금, 재련
let mem = null, farAt = -1e9;
export function load() {
  if (Q.has('new') || DEEP || TOW) return false;
  let raw = null;
  try { raw = localStorage.getItem(KEY); } catch (e) { raw = mem; }
  const far = window.MM_PLATFORM && window.MM_PLATFORM.saved; // 토스가 간직한 기록. 더 나중 것을 써요
  try { if (raw) JSON.parse(raw); } catch (e) { raw = null; } // 글이 깨졌으면 토스의 기록이라도 써요
  if (far) { try { if (!raw || (JSON.parse(far).at || 0) > (JSON.parse(raw).at || 0)) raw = far; } catch (e) { /* 깨진 기록은 버려요 */ } }
  if (!raw) return false;
  try {
    const d = JSON.parse(raw), f = fresh();
    if (!d || d.v !== 1) return false;
    for (const k in f) if (d[k] !== undefined && d[k] !== null && typeof d[k] === typeof f[k]) S[k] = d[k];
    if (d.job === undefined) S.way = ''; // v9까지의 기록: 레벨과 장비와 은자는 그대로 두고, 캐릭터는 다시 고르고, 스테이지는 처음부터 올라가요
    if (!['', 'sword', 'poison', 'dart', ...MORE_WAYS].includes(S.way)) S.way = '';
    S.job = clamp(Math.floor(S.job) || 0, 0, JOB_MAX); S.lv = Math.max(1, S.lv || 1); if (S.job < JOB_MAX) S.lv = Math.min(S.lv, JOB_LV);
    if (d.per === undefined) { // v10까지는 지역마다 스테이지가 셋이었어요. 이긴 데까지를 다섯짜리 자리로 옮겨요
      const t = Math.max(0, Math.floor(S.top) || 0), n = Math.max(0, Math.floor(S.stage) || 0);
      S.top = Math.floor(t / 3) * PER + [0, 1, 3][t % 3]; S.stage = Math.floor(n / 3) * PER + [0, 2, 4][n % 3]; S.own = f.own;
    }
    S.per = PER; S.top = clamp(Math.floor(S.top) || 0, 0, STAGE_N); S.stage = clamp(Math.floor(S.stage) || 0, 0, Math.min(S.top, STAGE_N - 1));
    S.fell = Math.max(0, +S.fell || 0); S.spd = clamp(Math.floor(S.spd) || 0, 0, 4); if (d.still === undefined) S.still = S.mute;
    const bal = d.bal === undefined ? 12 : Math.floor(+d.bal) || 0; S.bal = f.bal;
    const force = (p, gr) => (bal > 13 ? p : (p / K13[Math.min(gr, 4)]) * K14[gr]); // 등급이 다섯이던 때의 세기를 지금 셈으로
    for (const k of SLOT_IDS) {
      const g = S.gear[k] && typeof S.gear[k] === 'object' ? S.gear[k] : f.gear[k], n = (v) => Math.max(0, +v || 0), gr = clamp(Math.floor(n(g.g)), 0, G_MAX), p = n(g.p), was = p / K12[Math.min(gr, 4)]; // was: 등급을 뺀 옛 세기
      const s = g.s === undefined ? (p ? clamp(Math.round(was / (JOB_LV / PER)), 1, STAGE_N) : 0) : clamp(Math.floor(n(g.s)), 0, STAGE_N); // 옛 장비는 세기에 맞는 스테이지의 것으로 봐요
      S.gear[k] = { g: gr, p: p && bal < 13 ? (was + 7.5) * K14[gr] : force(p, gr), up: Math.floor(n(g.up)), s, o: opts(g.o), ...tags(g) };
    }
    S.bag = (Array.isArray(S.bag) ? S.bag : []).filter((g) => g && SLOT_IDS.includes(g.k) && +g.p > 0).slice(0, 60).map((g) => { const gr = clamp(Math.floor(+g.g) || 0, 0, G_MAX); return { k: g.k, g: gr, p: force(+g.p, gr), s: clamp(Math.floor(+g.s) || 1, 1, STAGE_N), o: opts(g.o), n: g.n ? 1 : 0, ...tags(g) }; }); S.low = bal > 13 ? clamp(Math.floor(S.low) || 0, 0, 4) : 4;
    S.own = f.own.map((n, i) => Math.floor(Array.isArray(S.own) && +S.own[i]) & 63);
    S.uq = f.uq.map((n, i) => { const g = Math.floor(Array.isArray(S.uq) && +S.uq[i]) || 0; return g > 3 && g <= G_MAX ? g : 0; }); S.hunt = f.hunt.map((n, i) => Math.max(0, (Array.isArray(S.hunt) && +S.hunt[i]) || 0)); if (Array.isArray(S.hush)) S.hush = {};
    S.near = Array.isArray(S.near) && (S.near.length === 2 || S.near.length === 3) && S.near.every((n) => Number.isFinite(n) && n >= 0) ? S.near : [];
    S.dm = f.dm.map((n, i) => (i < S.top ? clamp(Math.floor(Array.isArray(S.dm) && +S.dm[i]) || 0, 0, 2) : 0));
    S.ms = f.ms.map((n, i) => Math.max(0, Math.floor(Array.isArray(S.ms) && +S.ms[i]) || 0));
    S.fi = d.fi === undefined ? (S.masks > 1500 || S.re > 0 || S.job > 0 ? 99 : S.masks > 60 ? 2 : 0) : clamp(Math.floor(S.fi) || 0, 0, 99); if (!S.fi && S.masks > 1500) S.fi = 99; // 오래 사냥한 옛 기록은 처음 10분을 안 봐요
    S.dae = clamp(Math.floor(S.dae) || 0, 0, 10); S.fb = Math.max(0, Math.floor(S.fb) || 0); S.stl = clamp(+S.stl || 0, 0, 900);
    S.thf = clamp(+S.thf || 0, 0, 480);
    for (const it of [S.gear.sword, ...S.bag.filter((q) => q.k === 'sword')]) if (it.g > 3 && it.s > 0) S.uq[it.s - 1] = Math.max(S.uq[it.s - 1], it.g); // 가지고 있는 전설 이상의 무기는 그 스테이지의 고유 무기예요
    for (const k of ['tr', 'br', 'qk']) { const o = S[k]; S[k] = {}; if (!Array.isArray(o)) for (const q in o) if (+o[q] > 0) S[k][q] = k === 'br' ? Math.min(7200, +o[q]) : Math.min(100, Math.floor(+o[q])); }
    for (const k of ['re', 'qi']) S[k] = Math.max(0, Math.floor(S[k]) || 0); S.best = clamp(Math.floor(S.best) || 0, 0, STAGE_N);
    if (bal < 17) { // 내공을 새로 짰어요. 옛 내공에 쓴 내공력은 두 배로 돌려주고, 열어 둔 캐릭터는 그대로 열어 둬요
      let paid = 0; for (const q in S.qk) { const n = S.qk[q]; paid += q === 'root' ? 3 * n + (n * (n - 1)) / 2 : 4 * n + 1.5 * n * (n - 1); }
      S.qi += Math.round(paid * 2); S.qk = {}; if (S.re > 0 || S.way === 'spear') S.qk.spear = 1; if (S.re > 1 || S.way === 'dao') S.qk.dao = 1;
    }
    S.tower = Math.max(0, Math.floor(S.tower) || 0); S.jing = clamp(Math.floor(S.jing) || 0, 0, JING_N - 1); S.xin = Math.max(0, Math.floor(d.xin === undefined ? +d.keys : S.xin) || 0); // v37까지 모은 열쇠는 쓸 데가 없었어요. 그만큼 심득으로 바꿔 줘요
    S.tz = f.tz.map((n, i) => clamp(Math.floor(Array.isArray(S.tz) && +S.tz[i]) || 0, 0, 6)); S.th = f.th.map((n, i) => Math.max(0, (Array.isArray(S.th) && +S.th[i]) || 0)); S.tw = clamp(Math.floor(+S.tw), -1, ZONE_N - 1); if (!(S.tz[S.tw] > 0)) S.tw = -1;
    S.us = f.us.map((n, i) => (S.uq[i] > 0 ? clamp(Math.floor(Array.isArray(S.us) && +S.us[i]) || 0, 0, 9999) : 0)); S.fu = Math.max(0, Math.floor(+S.fu) || 0) & (2 ** 28 - 1); S.soul = Number.isFinite(+S.soul) ? clamp(Math.floor(+S.soul), -1, STAGE_N - 1) : -1; if (!(S.uq[S.soul] > 0)) S.soul = -1;
    S.mates = f.mates.map((n, i) => Math.max(0, Math.floor(Array.isArray(S.mates) && +S.mates[i]) || 0)); S.mate = clamp(Math.floor(+S.mate), -1, MATE_N - 1); if (!(S.mates[S.mate] > 0)) S.mate = -1;
    S.qs = d.qs === undefined ? -1 : Math.floor(+S.qs) || 0; S.qn = Math.max(0, Math.floor(+S.qn) || 0); // -1이면 quest.js가 알맞은 자리를 찾아요
    return true;
  } catch (e) { Object.assign(S, fresh()); return false; } // 읽다가 깨진 데가 나오면 반쯤 읽은 것을 버리고 처음부터예요
}
export function save() {
  S.at = Date.now();
  if (TOW) return; const s = JSON.stringify(S); mem = s;
  try { localStorage.setItem(KEY, s); } catch (e) { /* 막혀 있으면 이번 판에서만 기억해요 */ }
  const n = performance.now(); if (n - farAt > 4000) { farAt = n; pf('save', s); } // 토스 쪽은 4초에 한 번까지만
}
export function wipe() { const f = fresh(); f.mute = S.mute; f.still = S.still; for (const k in f) S[k] = f[k]; farAt = -1e9; save(); }

// ───────── 글자 ─────────
const cut1 = (v) => (v >= 1000 ? Math.floor(v).toLocaleString('ko-KR') : v.toFixed(1).replace(/\.0$/, ''));
export const fmtNum = (n) => (n >= 1e8 ? `${cut1(n / 1e8)}억` : n >= 100000 ? `${cut1(n / 10000)}만` : Math.round(n).toLocaleString('ko-KR'));

// ───────── 그림판 무늬 ─────────
export function canvasTex(w, h, draw, o = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = o.data ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  if (o.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(o.repeat[0], o.repeat[1]); }
  t.anisotropy = 4;
  return t;
}
let _dot = null;
export function dotTex() { // 가운데가 밝은 둥근 번짐
  if (!_dot) _dot = canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
  return _dot;
}

// 진동. 토스 안에서는 토스 진동, 웹에서는 안드로이드만 돼요
let lastBuzz = 0;
export function buzz(ms = 8) {
  const n = performance.now(), far = hasPf('haptic'); if (n - lastBuzz < (far ? 90 : 45) || S.still || view.rest) return; lastBuzz = n;
  if (far) { pf('haptic', ms < 12 ? 'tickWeak' : ms < 26 ? 'basicMedium' : 'success'); return; }
  try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* 없음 */ }
}
