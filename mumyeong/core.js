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
export const view = { w: 390, h: 844, dpr: 1, aspect: 0.46, portrait: true, low: false, touch: false };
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
export const ALL = Q.has('all'); // 스킬을 다 배운 채로 빌드 셋을 견줘 보는 판
const KEY = ALL ? 'mumyeong:all' : Q.has('new') ? 'mumyeong:new' : 'mumyeong:v1'; // ?all은 스킬을 다 배운 채로, ?new는 열 때마다 처음부터 보는 판이라 기록을 따로 둬요
const fresh = () => ({
  v: 1,
  lv: 1, // 레벨. 소수점은 다음 레벨까지 찬 경험치
  coin: 0, // 은자
  gear: { sword: { g: 0, p: 0, up: 0 }, robe: { g: 0, p: 0, up: 0 }, hat: { g: 0, p: 0, up: 0 } }, // g: 등급, p: 세기(data.js), up: 그 칸을 강화한 횟수(갈아입어도 그대로)
  mu: { dokchim: { l: 1 }, ungi: { l: 1 }, tonap: { l: 1 }, yeon: { l: 1 } }, // 스킬마다 레벨. 표는 mu.js
  bonus: 0, // 레벨 말고 따로 받은 스킬 포인트
  sets: [0, 1, 2].map(() => ({ cho: ['dokchim', 'ungi'], sim: 'tonap', jeol: 'yeon' })), si: 0, // 빌드. 셋을 다 쓰는 것은 ?all뿐이에요
  way: '', // 처음에 고른 빌드(mu.js의 WAYS). 비어 있으면 첫 상대를 이긴 뒤 골라요
  beaten: 0, // 이긴 고수 수(0~4). 다음 상대는 MASTERS[beaten]
  nick: '무명검객', // 칭호
  masks: 0, jars: 0, duels: 0, lost: 0, rivals: 0, // 처치, 깬 항아리, 이긴 대결, 진 대결, 이긴 떠돌이
  secs: 0, // 논 시간
  auto: true, mute: false, duelAuto: false, // 자동 사냥, 소리 끔, 대결 자동
  seen: {}, // 한 번씩만 보여 준 손짓
  at: 0, // 마지막으로 저장한 때
});
export const S = fresh();
export const level = () => Math.floor(S.lv + 1e-9);
let mem = null, farAt = -1e9, old = null;
export const takeOld = () => { const d = old; old = null; return d; }; // 네 번째 시안까지의 기록. data.js의 upgrade가 지금 규칙으로 옮겨요
export function load() {
  if (Q.has('new')) return false;
  let raw = null;
  try { raw = localStorage.getItem(KEY); } catch (e) { raw = mem; }
  const far = window.MM_PLATFORM && window.MM_PLATFORM.saved; // 토스가 간직한 기록. 더 나중 것을 써요
  if (far) { try { if (!raw || (JSON.parse(far).at || 0) > (JSON.parse(raw).at || 0)) raw = far; } catch (e) { /* 깨진 기록은 버려요 */ } }
  if (!raw) return false;
  try {
    const d = JSON.parse(raw), f = fresh();
    if (!d || d.v !== 1) return false;
    for (const k in f) if (d[k] !== undefined && typeof d[k] === typeof f[k]) S[k] = d[k];
    if (d.bonus === undefined) old = d;
    for (const k of ['sword', 'robe', 'hat']) if (!S.gear[k]) S.gear[k] = f.gear[k];
    for (let i = 0; i < 3; i++) if (!S.sets[i] || !Array.isArray(S.sets[i].cho)) S.sets[i] = f.sets[i];
    return true;
  } catch (e) { return false; }
}
export function save() {
  S.at = Date.now();
  const s = JSON.stringify(S); mem = s;
  try { localStorage.setItem(KEY, s); } catch (e) { /* 막혀 있으면 이번 판에서만 기억해요 */ }
  const n = performance.now(); if (n - farAt > 4000) { farAt = n; pf('save', s); } // 토스 쪽은 4초에 한 번까지만
}
export function wipe() { const f = fresh(); f.mute = S.mute; for (const k in f) S[k] = f[k]; save(); }

// ───────── 글자 ─────────
export const fmtNum = (n) => (n >= 100000 ? (n / 10000).toFixed(1).replace(/\.0$/, '') + '만' : Math.round(n).toLocaleString('ko-KR'));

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
  const n = performance.now(), far = hasPf('haptic'); if (n - lastBuzz < (far ? 90 : 45) || S.mute) return; lastBuzz = n;
  if (far) { pf('haptic', ms < 12 ? 'tickWeak' : ms < 26 ? 'basicMedium' : 'success'); return; }
  try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* 없음 */ }
}
