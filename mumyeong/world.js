// 무명검객 세상: 해 질 녘에서 밤 사이의 산골 한 곳. 남에서 북으로 객잔 마당, 객잔 앞길, 깊은 대숲, 산채가 이어져요.
// 길(꺾은선)과 빈 터(원)의 목록을 먼저 정해 두고, 땅 색과 둔덕, 대나무, 바위, 집은 모두 그 목록을 비켜서 놓아요.
import { THREE, TAU, clamp, lerp, smooth, ease, view, report, canvasTex, dotTex } from './core.js';

// ───────── 자리 ─────────
const SIZE = { x0: -24, x1: 24, z0: -98, z1: 14 };
const START = { x: 0, z: 4 }, INN = { x: -6.2, z: 7.6 };
const MASTER = [[0, -3.5], [0, -33], [6, -62], [0, -90]];
// 졸개가 서는 곳(구역마다 12곳, 서로 3미터 이상, 고수 자리에서 6미터 이상)
const SPOTS = [
  [-6, -35, [-8.6, -11.2], [-6.2, -14.4], [-9.4, -14.6], [9.6, -14.2], [6.6, -17.6], [10.4, -17.8], [-9.6, -20.8], [-6, -23.4], [-9.8, -24.4], [6.4, -23.8], [9.4, -26.6], [1, -15.4]],
  [-35, -68, [-9.6, -45.2], [-6.6, -48], [-10, -48.6], [7, -44], [10.4, -44.6], [8.8, -47.8], [-11.2, -55.6], [-8, -58.6], [-11.6, -59], [16, -52.2], [17.2, -55.4], [-3, -51.6]],
  [-68, -98, [4.4, -74.4], [7.8, -75], [5.8, -78.6], [-5, -74.2], [-8.2, -74.4], [-6.6, -78], [-11.2, -83.8], [-8, -86.2], [-11.2, -87.2], [8.4, -83.4], [11.4, -84.2], [10.2, -87.4]],
];
// 빈 터 [x, z, 반지름]
const CLEAR = [
  [0.7, 2.5, 3.9], [0, -2, 3.3], [-6.6, 8.4, 3.2], [6.2, 7.4, 2.8], // 마당
  [-7.4, -12.4, 4.3], [8, -15.8, 4.5], [-8, -22.2, 4.5], [7.6, -25.4, 4.2], [0, -30.4, 4.5], [15.6, -21.2, 1.5], // 앞길
  [-8.2, -46.6, 4], [8.6, -45.6, 4.4], [-9.6, -57, 4.4], [6, -59, 4.5], [16.2, -53.6, 3.7], [-17.6, -51.8, 1.5], // 대숲
  [6, -76, 4.4], [-6.4, -75.6, 4.4], [-9.6, -85.2, 4.2], [9.6, -85, 4.2], [0, -87.6, 5], [16.8, -91.4, 1.4], // 산채
];
// 길 [너비, x, z, x, z, ...]
const PATHS = [
  [3.4, 0, 9.5, 0, -9], [3, 0, 5, -3.2, 7.4, -6.6, 8.4], [2.8, 1.5, 5, 6.2, 7.4], [2.7, -1, -3.9, -10, -4],
  [3.2, 0, -6, 0, -9, -1.6, -12, 2.2, -17.5, -1.8, -23, 0, -28, 0, -35],
  [2.8, -1.6, -12, -7.4, -12.4], [2.8, 2.2, -17.5, 8, -15.8], [2.8, -1.8, -23, -8, -22.2], [2.8, 0, -27.5, 7.6, -25.4], [2.7, 8, -15.8, 12.6, -18.6, 15.4, -21],
  [3, 0, -35, 0, -41, -3.6, -45, -5.4, -49.4, -1.6, -53, 3.4, -55.2, 6, -58.4, 6, -72],
  [2.8, 0, -41, 4.4, -42.8, 8.6, -45.6], [2.8, -5.4, -47.6, -8.2, -46.6], [2.8, -1.6, -53, -5.6, -55.2, -9.6, -57], [2.8, 8.6, -45.6, 13.4, -48.6, 16.2, -53.6],
  [2.8, 16.2, -53.6, 11.5, -58, 6, -59], [2.7, -8.2, -46.6, -14, -50.2, -17.4, -51.6],
  [3, 6, -76, -6.4, -75.6], [3, 6, -76, 4, -82, 0, -87.6], [3, -6.4, -75.6, -6, -81, -9.6, -85.2], [3, -9.6, -85.2, 0, -87.6], [3, 9.6, -85, 0, -87.6], [2.7, 9.6, -85, 14.2, -89.2, 16.6, -91.2],
];
const JARS = [
  [-2.9, 3.3], [-9.2, 7.6], [7.9, 6.2], [8.4, 7.3], [3.6, 0.4], [-10.9, -12.2], [-4.9, -9.4], [11.9, -15.4], [-11.6, -22.6], [10.9, -24.2],
  [-11.4, -46], [12.1, -46.6], [-12.9, -56.6], [18.9, -53.2], [2.6, -58], [9.3, -78.2], [-9.9, -77.4], [-13, -85.6], [12.9, -85.9],
];
const CHESTS = [[-9.6, -4.1, 0.4], [16.2, -21.8, -0.5], [-18.1, -52.3, 0.6], [17.2, -91.9, -0.6]]; // 객잔 뒤, 바위 뒤, 대나무 뒤, 큰 집 옆 바위 뒤
const DUEL = { back: 9, side: 2.5 }; // 대결 때 비우는 카메라 쪽 자리: 길이와 반 너비

// ───────── 늘 같은 세상이 나오게 씨앗을 정해 둔 난수 ─────────
let seed = 1;
const R = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const rr = (a, b) => a + R() * (b - a);
const hash = (x, y) => { let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function vn(x, y) { // 부드럽게 이어지는 얼룩 0~1
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return lerp(lerp(hash(i, j), hash(i + 1, j), a), lerp(hash(i, j + 1), hash(i + 1, j + 1), a), b);
}

// ───────── 길까지의 거리와 땅 높이 ─────────
const SEG = [];
const seg = (ax, az, bx, bz, r) => { const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz; SEG.push({ ax, az, dx, dz, r, k: l > 0 ? 1 / l : 0, z0: Math.min(az, bz) - r - 7, z1: Math.max(az, bz) + r + 7 }); };
for (const [x, z, r] of CLEAR) seg(x, z, x, z, r);
for (const [w, ...p] of PATHS) for (let i = 0; i + 3 < p.length; i += 2) seg(p[i], p[i + 1], p[i + 2], p[i + 3], w / 2);
const ROWS = Array.from({ length: 32 }, (_, i) => SEG.filter((s) => s.z0 < -134 + i * 6 && s.z1 > -140 + i * 6)); // 남북 6미터씩 나눠 가까운 것만 재요
function sd(x, z) { // 길과 빈 터까지의 거리. 안쪽이면 음수, 멀면 7
  const a = ROWS[clamp(Math.floor((z + 140) / 6), 0, 31)]; let d = 7;
  for (let i = 0; i < a.length; i++) {
    const s = a[i], px = x - s.ax, pz = z - s.az, t = clamp((px * s.dx + pz * s.dz) * s.k, 0, 1), ux = px - s.dx * t, uz = pz - s.dz * t;
    const q = Math.sqrt(ux * ux + uz * uz) - s.r; if (q < d) d = q;
  }
  return d;
}
const away = (x, z) => (z > 9 ? Math.min(sd(x, z), Math.abs(x) - 1.9) : sd(x, z)); // 마당 남쪽으로 이어진 큰길(걷지는 못해요)까지 넣은 거리
const zoneAt = (z) => (z > -6 ? 0 : z > -35 ? 1 : z > -68 ? 2 : 3);
const offBox = (x, z, x0, x1, z0, z1) => Math.max(x0 - x, x - x1, z0 - z, z - z1); // 네모 밖으로 나간 거리(안이면 음수)
const creekZ = (x) => -65.5 + 0.35 * Math.sin(x * 0.4 + 1);
function landY(x, z) {
  const ax = Math.abs(x), d = away(x, z), wild = smooth(0, 2.5, Math.min(offBox(x, z, -15.4, 15.4, -6, 12.8), offBox(x, z, -19.7, 19.7, -101, -69.4))); // 마당과 산채 안은 평평해요
  let y = wild * smooth(2.4, 6.4, d) * (0.2 + 0.8 * vn(x * 0.23 + 9, z * 0.23)) * 0.9;
  const ex = ax - 20 + (vn(z * 0.17, x > 0 ? 3.5 : 8.5) - 0.5) * 3; if (ex > 0) y += Math.min(8, ex * 0.55 + ex * ex * 0.05) * smooth(0.8, 3.2, d); // 동서 끝 비탈
  if (z < -101) y += Math.min(10, (-101 - z) * 0.6) * (0.25 + 0.75 * smooth(10, 24, ax)); // 큰 집 뒤는 산과 달이 보이게 낮게
  const c = Math.abs(z - creekZ(x)); if (c < 2.3) y = lerp(-0.95, y, smooth(1.1, 2.2, c)); // 개울
  return y;
}
const deckY = (z) => 0.06 + 0.42 * Math.sin(Math.PI * clamp((-63.1 - z) / 4.9, 0, 1)); // 다리 위
const groundY = (x, z) => (Math.abs(x - 6) < 1.9 && z < -63.1 && z > -68 ? deckY(z) : landY(x, z));
// 남쪽 위에서 42도로 내려다보는 카메라가 길을 볼 수 있게, 그 자리에 설 수 있는 가장 큰 키
function tallest(x, z) {
  if (z > 11) return 1.2 + Math.max(0, z - 12) * 0.32;
  for (let s = 0.8; s < 11; s += 0.9) if (sd(x, z - s) < 0.25) return 0.9 + s * 0.74;
  return 99;
}

// ───────── 색 ─────────
const HEX = new Map();
const col = (h) => { let c = HEX.get(h); if (!c) { c = new THREE.Color(h); HEX.set(h, c); } return c; };
const tint = (a, b, t) => new THREE.Color().copy(col(a)).lerp(col(b), t);
const sr = (h) => { const n = parseInt(h.slice(1), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; }; // 화면에 보이는 그대로의 값
const STONE = '#8d887a', STONE2 = '#a59f8d', WOOD = '#5c3d2b', WOOD2 = '#7f583b', RED = '#a03d2c', WALL = '#dcc89f', TILE = '#3d4853', TILE2 = '#5c6a78', TILE3 = '#7b8894', ROPE = '#b89f6c', STRAW = '#a98d5b', IRON = '#3f3d3f', BARK = '#5f4c3a';

// ───────── 모양 모으기: 상자, 기둥, 지붕을 한 덩어리로 합쳐요 ─────────
const UP = [0, 1, 0], DOWN = [0, -1, 0], SIDE = [[0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0]]; // 남, 북, 동, 서
const FACE = [[1, 3, 7, 5], [0, 4, 6, 2], [2, 6, 7, 3], [4, 5, 7, 6], [0, 2, 3, 1], [0, 1, 5, 4]]; // 상자 여섯 면. 맨 뒤가 바닥
const ICO = [0, 1].map((d) => new THREE.IcosahedronGeometry(1, d).attributes.position.array);
const _m = new THREE.Matrix4(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _q = new THREE.Quaternion(), _c = new THREE.Color();
const _s = new THREE.Vector3(), _v = new THREE.Vector3(), _w = new THREE.Vector3(), _u = new THREE.Vector3();

class Bag {
  constructor(o = {}) {
    this.p = []; this.n = []; this.c = []; this.t = o.uv ? [] : null; this.w = o.wave ? [] : null; // 점 배열의 4, 5번째는 무늬 자리, 6번째는 펄럭임
    this.ao = o.ao === undefined ? 0.28 : o.ao; // 땅에 가까울수록 조금 어둡게
    this.at(0, 0, 0);
  }
  at(x, y, z, ry = 0, s = 1) { this.ox = x; this.oy = y; this.oz = z; this.cs = Math.cos(ry) * s; this.sn = Math.sin(ry) * s; this.s = s; return this; }
  vert(x, y, z, nx, ny, nz, C, k, q) {
    const f = y < 1.3 && this.ao ? k * (1 - this.ao * (1 - Math.max(0, y) / 1.3)) : k;
    this.p.push(x + this.ox, y + this.oy, z + this.oz); this.n.push(nx, ny, nz); this.c.push(C.r * f, C.g * f, C.b * f);
    if (this.t) this.t.push(q[3] || 0, q[4] || 0);
    if (this.w) this.w.push(q[5] || 0);
  }
  tri(a, b, c, color, ref, k = 1, tilt = 0) { // ref: 겉면이 바라봐야 하는 쪽. 뒤집혀 있으면 알아서 뒤집어요
    const { cs, sn, s } = this, C = typeof color === 'string' ? col(color) : color;
    const ax = a[0] * cs + a[2] * sn, ay = a[1] * s, az = a[2] * cs - a[0] * sn, bx = b[0] * cs + b[2] * sn, by = b[1] * s, bz = b[2] * cs - b[0] * sn, cx = c[0] * cs + c[2] * sn, cy = c[1] * s, cz = c[2] * cs - c[0] * sn;
    const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az;
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz); if (l < 1e-7) return this;
    nx /= l; ny /= l; nz /= l;
    const back = ref && nx * (ref[0] * cs + ref[2] * sn) + ny * ref[1] * s + nz * (ref[2] * cs - ref[0] * sn) < 0;
    if (back) { nx = -nx; ny = -ny; nz = -nz; }
    if (tilt) { nx += (R() - 0.5) * tilt; nz += (R() - 0.5) * tilt; const q = Math.hypot(nx, ny, nz); nx /= q; ny /= q; nz /= q; }
    this.vert(ax, ay, az, nx, ny, nz, C, k, a);
    if (back) { this.vert(cx, cy, cz, nx, ny, nz, C, k, c); this.vert(bx, by, bz, nx, ny, nz, C, k, b); } else { this.vert(bx, by, bz, nx, ny, nz, C, k, b); this.vert(cx, cy, cz, nx, ny, nz, C, k, c); }
    return this;
  }
  quad(a, b, c, d, color, ref, k, tilt) { return this.tri(a, b, c, color, ref, k, tilt).tri(a, c, d, color, ref, k, tilt); }
  box(w, h, d, x, y, z, color, ry = 0, rx = 0, rz = 0, k = 1) { // (x, y, z)는 한가운데
    _m.makeRotationFromEuler(_e.set(rx, ry, rz)).setPosition(x, y, z); const P = [];
    for (let i = 0; i < 8; i++) { _v.set(i & 1 ? w / 2 : -w / 2, i & 2 ? h / 2 : -h / 2, i & 4 ? d / 2 : -d / 2).applyMatrix4(_m); P.push([_v.x, _v.y, _v.z]); }
    const n = !rx && !rz && y - h / 2 < 0.06 ? 5 : 6; // 땅에 닿은 바닥은 안 그려요
    for (let i = 0; i < n; i++) { const f = FACE[i]; this.quad(P[f[0]], P[f[1]], P[f[2]], P[f[3]], color, null, i === 2 ? k * 1.05 : k); }
    return this;
  }
  cyl(r0, r1, h, x, y, z, color, n = 6, rx = 0, rz = 0, ry = 0, k = 1, cap = true) { // (x, y, z)는 바닥 가운데. r0 아래, r1 위
    _m.makeRotationFromEuler(_e.set(rx, ry, rz)).setPosition(x, y, z);
    const P = (a, b, c) => { _v.set(a, b, c).applyMatrix4(_m); return [_v.x, _v.y, _v.z]; }, lo = [], hi = [], top = P(0, h, 0), bot = P(0, 0, 0);
    for (let i = 0; i <= n; i++) { const t = (i / n) * TAU, u = Math.sin(t), v = Math.cos(t); lo.push(P(u * r0, 0, v * r0)); hi.push(P(u * r1, h, v * r1)); }
    for (let i = 0; i < n; i++) {
      this.quad(lo[i], lo[i + 1], hi[i + 1], hi[i], color, null, k * (i % 2 ? 1 : 0.94));
      if (cap && r1 > 0.001) this.tri(top, hi[i], hi[i + 1], color, null, k * 1.05);
      if (cap && (rx || rz || y > 0.06) && r0 > 0.001) this.tri(bot, lo[i + 1], lo[i], color, null, k);
    }
    return this;
  }
  beam(pts, hw, hh, color, k = 1) { // 꺾은선을 따라가는 네모 막대. 점의 네 번째 값은 굵기 배수
    const n = pts.length - 1; let old = null;
    for (let i = 0; i <= n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n, i + 1)], p = pts[i], g = p[3] === undefined ? 1 : p[3];
      _v.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); _w.set(0, 1, 0).cross(_v); if (_w.lengthSq() < 1e-5) _w.set(1, 0, 0); _w.normalize(); _u.crossVectors(_v, _w);
      const at = (s, t) => [p[0] + (_w.x * hw * s + _u.x * hh * t) * g, p[1] + (_w.y * hw * s + _u.y * hh * t) * g, p[2] + (_w.z * hw * s + _u.z * hh * t) * g];
      const now = [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)];
      if (old) for (let j = 0; j < 4; j++) { const q = (j + 1) % 4; this.quad(old[j], old[q], now[q], now[j], color, null, j === 2 ? k * 1.06 : k); } else this.quad(now[3], now[2], now[1], now[0], color, null, k);
      if (i === n) this.quad(now[0], now[1], now[2], now[3], color, null, k);
      old = now;
    }
    return this;
  }
  blob(x, y, z, sx, sy, sz, color, id = 1, detail = 1, ry = 0, rough = 0.34) { // 울퉁불퉁한 돌과 잎 뭉치
    const a = ICO[detail], c = Math.cos(ry), s = Math.sin(ry); let q = [];
    for (let i = 0; i < a.length; i += 3) {
      const f = 1 - rough * hash(Math.round(a[i] * 40) + id * 131, Math.round(a[i + 1] * 40) * 57 + Math.round(a[i + 2] * 40)), px = a[i] * sx * f, pz = a[i + 2] * sz * f;
      q.push([x + px * c + pz * s, y + a[i + 1] * sy * f, z - px * s + pz * c]);
      if (q.length === 3) { this.tri(q[0], q[1], q[2], color, null, 0.9 + 0.18 * R()); q = []; }
    }
    return this;
  }
  bake() {
    const g = new THREE.BufferGeometry(), set = (name, a, n) => g.setAttribute(name, new THREE.Float32BufferAttribute(a, n));
    set('position', this.p, 3); set('normal', this.n, 3); set('color', this.c, 3); if (this.t) set('uv', this.t, 2); if (this.w) set('aW', this.w, 1);
    g.computeBoundingSphere(); this.p = this.n = this.c = this.t = this.w = null; return g;
  }
}

// 기와지붕: 안쪽 네모(rx, rz)에서 처마 네모(ex, ez)로 오목하게 흘러내리고 네 귀가 들려요. rz가 0이면 용마루가 생겨요
function roof(b, o) {
  const { x = 0, y, z = 0, ex, ez, rx, rz = 0, iz = 0, rise, lift = 0.5, c = TILE, c2 = TILE2, c3 = TILE3, step = 0.36, nv = 4, under = '#4d3627' } = o;
  const pt = (s, u, v, up = 0) => {
    const hx = lerp(rx, ex, v), hz = lerp(rz, ez, v), cz = z + lerp(iz, 0, v), Y = y + rise * Math.pow(1 - v, 1.55) + lift * Math.pow(Math.abs(u), 3.2) * v * v + up;
    return s === 0 ? [x + u * hx, Y, cz + hz] : s === 1 ? [x - u * hx, Y, cz - hz] : s === 2 ? [x + hx, Y, cz - u * hz] : [x - hx, Y, cz + u * hz];
  };
  for (let s = 0; s < 4; s++) {
    const half = s < 2 ? ex : ez, inner = s < 2 ? rx : rz, nu = Math.max(4, Math.round(half * 1.6)), low = (u) => { const p = pt(s, u, 1); p[1] -= 0.14; return p; }, deep = (u) => { const p = pt(s, u, 0.4); p[1] = y - 0.06; return p; };
    for (let i = 0; i < nu; i++) {
      const u0 = (i / nu) * 2 - 1, u1 = ((i + 1) / nu) * 2 - 1;
      for (let j = 0; j < nv; j++) b.quad(pt(s, u0, j / nv), pt(s, u1, j / nv), pt(s, u1, (j + 1) / nv), pt(s, u0, (j + 1) / nv), c, UP, 0.92 + (0.1 * j) / nv);
      b.quad(pt(s, u0, 1), pt(s, u1, 1), low(u1), low(u0), c3, SIDE[s], 0.8).quad(low(u0), low(u1), deep(u1), deep(u0), under, DOWN);
    }
    for (let i = -Math.floor(half / step); i <= half / step; i++) { // 기와 골
      const w = i * step, v0 = half > inner ? clamp((Math.abs(w) - inner) / (half - inner), 0, 1) : 0, ox = s < 2 ? 0.06 : 0, oz = s < 2 ? 0 : 0.06; if (v0 > 0.92) continue;
      let A = null;
      for (let j = 0; j <= nv; j++) {
        const v = lerp(v0, 1, j / nv), h = lerp(inner, half, v), p = pt(s, h > 0.01 ? clamp(w / h, -1, 1) : 0, v);
        const B = [[p[0] - ox, p[1] - 0.01, p[2] - oz], [p[0], p[1] + 0.085, p[2]], [p[0] + ox, p[1] - 0.01, p[2] + oz]];
        if (A) b.quad(A[0], B[0], B[1], A[1], c2, UP).quad(A[1], B[1], B[2], A[2], c2, UP, 0.88);
        A = B;
      }
      b.tri(A[0], A[1], A[2], c3, SIDE[s]);
    }
  }
  for (const [s, u] of [[0, 1], [0, -1], [1, 1], [1, -1]]) { // 귀마루. 끝이 살짝 들려요
    const P = []; for (let j = 0; j <= nv; j++) P.push(pt(s, u, j / nv, 0.06));
    const e = P[nv], d = P[nv - 1]; P.push([e[0] + (e[0] - d[0]) * 0.16, e[1] + 0.13, e[2] + (e[2] - d[2]) * 0.16, 0.7]); b.beam(P, 0.075, 0.075, c3);
  }
  const t = y + rise;
  if (rz > 0) b.box(rx * 2 + 0.14, 0.12, rz * 2 + 0.14, x, t + 0.02, z + iz, c3);
  else if (rx > 0) b.beam([[x - rx - 0.24, t + 0.36, z + iz, 0.8], [x - rx * 0.84, t + 0.15, z + iz], [x, t + 0.1, z + iz], [x + rx * 0.84, t + 0.15, z + iz], [x + rx + 0.24, t + 0.36, z + iz, 0.8]], 0.1, 0.12, c3);
  else b.cyl(0.13, 0.03, 0.42, x, t - 0.02, z + iz, c3, 6);
}

// ───────── 재질 덧붙이기 ─────────
// 모든 재질이 나눠 쓰는 값. uHero 주인공 가슴의 화면 자리(픽셀), uHoleR 구멍 반지름(픽셀), uHeroDepth 카메라에서 주인공까지, uDot 체크무늬 한 칸
const U = { uT: { value: 0 }, uHero: { value: new THREE.Vector2(-9999, -9999) }, uHoleR: { value: 1 }, uHeroDepth: { value: 0 }, uDot: { value: 1 } };
const GL = {
  world: `
#ifdef USE_INSTANCING
  mat4 mmI = modelMatrix * instanceMatrix;
#else
  mat4 mmI = modelMatrix;
#endif
  vec4 mmW = mmI * vec4( transformed, 1.0 );
`,
  // 키가 클수록 많이 흔들려요. 비탈에 선 것은 땅 높이를 어림해서 빼요
  swayDef: `
vec2 swayAt( vec3 w ) {
  float g = max( max( 0.0, abs( w.x ) - 20.0 ) * 0.62, max( 0.0, - 101.0 - w.z ) * 0.3 ), h = max( 0.0, w.y - g ), k = min( h * h, 110.0 ) * 0.0019;
  return k * vec2( sin( uT * 0.85 + w.x * 0.21 + w.z * 0.16 ) + 0.35 * sin( uT * 2.3 + w.x * 0.8 + w.z * 0.6 ), 0.6 * cos( uT * 0.7 + w.z * 0.2 - w.x * 0.12 ) );
}
`,
  tall: 'vec2 swO = swayAt( mmW.xyz );\n',
  grass: 'vec2 swO = transformed.y * vec2( 0.17 * sin( uT * 1.7 + mmW.x * 0.6 + mmW.z * 0.4 ), 0.08 * cos( uT * 1.3 + mmW.x * 0.5 ) );\n',
  push: 'mvPosition.xyz += ( viewMatrix * vec4( swO.x, 0.0, swO.y, 0.0 ) ).xyz; gl_Position = projectionMatrix * mvPosition;\n',
  back: '#if defined( USE_SHADOWMAP )\n  worldPosition.xz += swO;\n#endif\n',
  holeDef: `
uniform vec2 uHero; uniform float uHoleR, uHeroDepth, uDot; varying vec2 vHole;
float bay2( vec2 a ) { a = floor( a ); return fract( a.x / 2.0 + a.y * a.y * 0.75 ); }
`,
  // 주인공보다 카메라에 가깝고 1미터보다 높은 조각을 주인공 둘레에서 버려요. 가장자리는 체크무늬로 성글어져요
  hole: `
  {
    float hr = distance( gl_FragCoord.xy, uHero ) / uHoleR;
    if ( hr < 1.0 && vHole.x > 1.0 && vHole.y < uHeroDepth - 0.7 ) {
      vec2 hc = gl_FragCoord.xy / uDot; float ht = bay2( hc * 0.5 ) * 0.25 + bay2( hc );
      if ( hr < 0.6 + 0.4 * ht ) discard;
    }
  }
`,
  // 대나무 마디: 밝은 띠와 그 위의 가는 그늘
  band: `
  {
    float nb = fract( vBH * 1.6 );
    diffuseColor.rgb *= mix( 0.58, 1.0, clamp( vBH * 0.42, 0.0, 1.0 ) ) * ( 1.0 + 0.6 * smoothstep( 0.87, 0.94, nb ) - 0.38 * ( 1.0 - smoothstep( 0.03, 0.1, nb ) ) );
  }
`,
  swing: `
  {
    float sa = 0.1 * sin( uT * 1.35 + instanceMatrix[ 3 ].x * 1.9 + instanceMatrix[ 3 ].z * 1.3 ) + 0.03 * sin( uT * 2.9 + instanceMatrix[ 3 ].x ), sc = cos( sa ), ss = sin( sa );
    transformed.xy = vec2( transformed.x * sc - transformed.y * ss, transformed.x * ss + transformed.y * sc );
  }
`,
  flame: `
  {
    float fl = uT * 8.0 + instanceMatrix[ 3 ].x * 5.3 + instanceMatrix[ 3 ].z * 3.1, fy = position.y * position.y;
    transformed.y *= 1.0 + 0.16 * sin( fl ) + 0.08 * sin( fl * 1.7 ); transformed.x += fy * 0.26 * sin( fl * 0.7 ); transformed.z += fy * 0.2 * cos( fl * 0.9 );
  }
`,
  wave: 'transformed += normal * aW * ( 0.17 * sin( uT * 2.0 + position.x * 1.3 + position.z * 0.9 + position.y * 1.5 ) + 0.06 * sin( uT * 4.6 + position.y * 3.0 + position.x ) );\n',
  // 철마다 물들이기. 밝고 어두운 결은 두고 빛깔만 바꿔요. uPick이 1이면 푸른 잎과 이끼만 골라요. uCap은 하늘을 보는 면에 덮이는 눈이나 낙엽
  dye: `
  {
    float dl = dot( diffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) ), dg = smoothstep( 0.03, 0.26, ( diffuseColor.g - max( diffuseColor.r, diffuseColor.b ) ) / ( diffuseColor.g + 0.001 ) );
    diffuseColor.rgb = mix( diffuseColor.rgb, mix( uDye.rgb, uDye2.rgb, clamp( dl * uDye2.a, 0.0, 1.0 ) ) * dl, uDye.a * mix( 1.0, dg, uPick ) );
    diffuseColor.rgb = mix( diffuseColor.rgb, uCap.rgb, uCap.a * smoothstep( 0.42, 0.8, vUp ) );
  }
`,
  up: `
#ifdef USE_INSTANCING
  mat3 upM = mat3( instanceMatrix ); vUp = normalize( mat3( modelMatrix ) * ( upM * ( objectNormal / max( vec3( dot( upM[ 0 ], upM[ 0 ] ), dot( upM[ 1 ], upM[ 1 ] ), dot( upM[ 2 ], upM[ 2 ] ) ), vec3( 0.000001 ) ) ) ) ).y;
#else
  vUp = normalize( mat3( modelMatrix ) * objectNormal ).y;
#endif
`,
  water: `
  {
    float wr = sin( vWp.x * 2.3 - uT * 1.5 + sin( vWp.z * 4.0 + uT * 0.7 ) * 1.4 ) * sin( vWp.z * 6.0 + vWp.x * 0.9 );
    diffuseColor.rgb += vec3( 0.4, 0.46, 0.45 ) * smoothstep( 0.7, 0.95, wr ) * 0.5;
  }
`,
};
const dyed = () => ({ uDye: { value: new THREE.Vector4(1, 1, 1, 0) }, uDye2: { value: new THREE.Vector4(1, 1, 1, 1) }, uCap: { value: new THREE.Vector4(1, 1, 1, 0) }, uPick: { value: 0 } }); // 재질마다 따로 갖는 물감. 세기가 0이면 제 빛깔 그대로예요
function patch(mat, o) { // o: dye 철 따라 물들이기, hole 주인공 둘레 구멍, sway 1 대나무 2 풀, soft 앞뒤 같은 밝기, band 마디, swing 등롱, flame 불꽃, wave 깃발, water 물결
  const key = 'mumyeong ' + JSON.stringify(o);
  const add = (s, at, code, before) => (code ? s.replace(at, before ? code + at : at + '\n' + code) : s);
  const pot = o.dye ? (mat.userData.dye = dyed()) : null; mat.customProgramCacheKey = () => key;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U, pot);
    let v = 'uniform float uT;\n', v0 = '', v1 = '', v2 = '', f = '', f0 = '', f1 = '';
    if (o.hole || o.sway || o.water) v1 += GL.world;
    if (o.sway) { if (o.sway === 1) v += GL.swayDef; v1 += (o.sway === 1 ? GL.tall : GL.grass) + GL.push; v2 += GL.back; }
    if (o.hole) { v += 'varying vec2 vHole;\n'; v1 += 'vHole = vec2( mmW.y, - mvPosition.z );\n'; f += GL.holeDef; f0 += GL.hole; }
    if (o.band) { v += 'varying float vBH;\n'; v0 += 'vBH = position.y * length( instanceMatrix[ 1 ].xyz );\n'; f += 'varying float vBH;\n'; f1 += GL.band; }
    if (o.wave) { v += 'attribute float aW;\n'; v0 += GL.wave; }
    if (o.swing) v0 += GL.swing;
    if (o.flame) v0 += GL.flame;
    if (o.dye) { v += 'varying float vUp;\n'; v0 += GL.up; f += 'varying float vUp; uniform vec4 uDye, uDye2, uCap; uniform float uPick;\n'; f1 += GL.dye; }
    if (o.water) { v += 'varying vec3 vWp;\n'; v1 += 'vWp = mmW.xyz;\n'; f += 'uniform float uT; varying vec3 vWp;\n'; f1 += GL.water; }
    let a = sh.vertexShader, b = sh.fragmentShader;
    a = add(a, '#include <common>', v); a = add(a, '#include <begin_vertex>', v0); a = add(a, '#include <project_vertex>', v1); a = add(a, '#include <worldpos_vertex>', v2);
    b = add(b, '#include <common>', f); b = add(b, '#include <clipping_planes_fragment>', f0, true); b = add(b, '#include <color_fragment>', f1); b = add(b, '#include <normal_fragment_begin>', o.soft ? 'normal = normalize( vNormal );\n' : '');
    sh.vertexShader = a; sh.fragmentShader = b;
  };
  return mat;
}

// ───────── 그림판 무늬 ─────────
function leafTex() { // 댓잎 한 다발. 위 가운데에서 아래로 늘어져요
  return canvasTex(256, 256, (g) => {
    g.fillStyle = 'rgba(126,158,88,.03)'; g.fillRect(0, 0, 256, 256); // 잎 가장자리가 검게 번지지 않게 옅은 풀색을 깔아요
    const A = ['#a8c474', '#97b768', '#86a95a'], B = ['#7d9f57', '#6d914d', '#5f8a4c'], twig = [[128, 0, 128, 118, 0], [128, 24, 74, 82, 0.8], [128, 28, 184, 80, -0.8], [128, 66, 90, 154, 0.36], [128, 72, 168, 152, -0.36]];
    const leaf = (x, y, a, l, w, k) => {
      g.save(); g.translate(x, y); g.rotate(a);
      for (const s of [1, -1]) { g.fillStyle = s > 0 ? A[k] : B[k]; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(s * w, l * 0.36, 0, l); g.closePath(); g.fill(); }
      g.restore();
    };
    g.strokeStyle = '#8a9e60'; g.lineWidth = 3.4; g.lineCap = 'round';
    for (const [x, y, u, v] of twig) { g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo((x + u) / 2, y + (v - y) * 0.35, u, v); g.stroke(); }
    for (const [x, y, u, v, a] of twig) {
      for (let i = -2; i <= 2; i++) leaf(u, v, a + i * 0.42 + rr(-0.1, 0.1), rr(56, 72), rr(18, 24), Math.floor(R() * 3));
      leaf((x + u) / 2, (y + v) / 2, a + 0.9, rr(40, 54), 17, 1); leaf((x + u) / 2, (y + v) / 2, a - 0.9, rr(40, 54), 17, 2);
    }
  });
}
const PANE = [0.004, 0.246], GUEST = [0.254, 0.496], DOOR = [0.504, 0.746], PAPER = [0.8, 0.95]; // 불 켜진 창 그림의 가로 자리
function paneTex(k) { // 창호지 창, 사람 그림자가 비친 창, 문, 종이 빛. k배로 또렷하게 그려요
  return canvasTex(512 * k, 128 * k, (g) => {
    g.scale(k, k);
    const lit = (x, w) => { const r = g.createRadialGradient(x + w / 2, 74, 4, x + w / 2, 66, 92); r.addColorStop(0, '#ffeab0'); r.addColorStop(0.5, '#ffcb74'); r.addColorStop(1, '#e6923e'); g.fillStyle = r; g.fillRect(x, 0, w, 128); };
    const bars = (x, nx, ny, h) => {
      g.fillStyle = '#5a3420'; for (let i = 1; i < nx; i++) g.fillRect(x + (128 * i) / nx - 1.5, 0, 3, h); for (let j = 1; j < ny; j++) g.fillRect(x, (h * j) / ny - 1.5, 128, 3);
      g.fillStyle = '#4a2a1a'; g.fillRect(x, 0, 128, 7); g.fillRect(x, 121, 128, 7); g.fillRect(x, 0, 7, 128); g.fillRect(x + 121, 0, 7, 128);
    };
    lit(0, 128); bars(0, 5, 4, 128);
    lit(128, 128); g.fillStyle = 'rgba(122,66,30,.78)'; // 잔을 든 손님
    g.beginPath(); g.arc(188, 60, 14, 0, TAU); g.fill(); g.beginPath(); g.arc(188, 42, 6, 0, TAU); g.fill(); g.beginPath(); g.ellipse(188, 112, 31, 38, 0, 0, TAU); g.fill(); g.fillRect(212, 74, 8, 22); g.fillRect(208, 66, 16, 10);
    bars(128, 5, 4, 128);
    lit(256, 128); bars(256, 4, 4, 88); g.fillStyle = '#6b4128'; g.fillRect(263, 88, 114, 34); g.fillStyle = '#7f5136'; g.fillRect(272, 94, 44, 22); g.fillRect(324, 94, 44, 22);
    lit(384, 128);
  });
}
// 깃발과 간판을 한 장에 모아 그려요 [x, y, 너비, 높이]
const ART = { inn: [0, 0, 180, 500], mask: [190, 0, 260, 380], toll: [460, 0, 300, 110], wood: [460, 120, 360, 110], ghost: [460, 240, 360, 120], plaque: [460, 370, 140, 140], drum: [610, 370, 140, 140], wine: [760, 370, 90, 90], way: [770, 0, 250, 80], cloth: [862, 372, 36, 116] };
const brush = () => { let f = ''; try { f = getComputedStyle(document.documentElement).getPropertyValue('--fh').trim(); } catch (e) { /* 없으면 바탕 글꼴 */ } return f || "'Nanum Myeongjo', 'Batang', serif"; };
function paintArt(g, k) { // k배로 또렷하게
  g.setTransform(k, 0, 0, k, 0, 0);
  const face = brush(), box = (r, fill, edge, w = 7) => { g.fillStyle = fill; g.fillRect(r[0], r[1], r[2], r[3]); if (edge) { g.strokeStyle = edge; g.lineWidth = w; g.strokeRect(r[0] + w * 1.4, r[1] + w * 1.4, r[2] - w * 2.8, r[3] - w * 2.8); } };
  const word = (s, x, y, px, color) => { g.font = px + 'px ' + face; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color; g.fillText(s, x, y); };
  const planks = (r, dark) => { g.strokeStyle = dark; g.lineWidth = 2; for (let i = 1; i < 4; i++) { const y = r[1] + (r[3] * i) / 4 + (i % 2 ? 2 : -3); g.beginPath(); g.moveTo(r[0], y); g.lineTo(r[0] + r[2], y + 2); g.stroke(); } };
  const mask = (x, y, s) => { // 가면: 흰 얼굴, 치켜 올라간 눈썹과 눈, 붉은 볼, 히죽 웃는 입
    const oval = (cx, cy, a, b, c, t = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x + cx * s, y + cy * s, a * s, b * s, t, 0, TAU); g.fill(); };
    oval(0, 4, 74, 96, '#2a1812'); oval(0, 0, 70, 92, '#f1e4c8'); oval(-22, -96, 15, 18, '#2a1812'); oval(22, -96, 15, 18, '#2a1812');
    for (const d of [-1, 1]) { oval(d * 32, -36, 28, 9, '#b23a28', d * 0.42); oval(d * 30, -12, 20, 9, '#1c120e', d * 0.3); oval(d * 26, -13, 5, 5, '#f0b64c'); oval(d * 42, 22, 13, 13, '#d5604a'); }
    oval(0, 14, 7, 15, '#d9c6a0'); g.strokeStyle = '#1c120e'; g.lineWidth = 9 * s; g.lineCap = 'round'; g.beginPath(); g.arc(x, y + 26 * s, 34 * s, 0.35, Math.PI - 0.35); g.stroke();
    g.strokeStyle = '#b23a28'; g.lineWidth = 6 * s; g.beginPath(); g.moveTo(x, y - 86 * s); g.lineTo(x, y - 46 * s); g.stroke();
  };
  g.fillStyle = '#8a7a5c'; g.fillRect(0, 0, 1024, 512);
  box(ART.inn, '#eedfba', '#a8352a', 9); word('객', 90, 160, 150, '#2a1c14'); word('잔', 90, 335, 150, '#2a1c14'); g.fillStyle = '#a8352a'; g.beginPath(); g.arc(90, 52, 20, 0, TAU); g.fill();
  box(ART.mask, '#a4311f', '#6d1d12', 9); mask(320, 190, 1.12);
  box(ART.toll, '#c9a468', '#7c5630'); planks(ART.toll, '#a88450'); word('통행세', 610, 58, 82, '#2a1a10');
  box(ART.wood, '#33271d', '#8a6a38', 5); word('깊은 대숲', 640, 178, 70, '#edca82');
  box(ART.ghost, '#241812', '#a4311f'); word('귀면방', 640, 303, 88, '#f0c874');
  box(ART.plaque, '#3a271b', null); mask(530, 444, 0.56);
  box(ART.drum, '#e2cda0', null); g.strokeStyle = '#a4311f'; g.lineWidth = 7; g.beginPath(); g.arc(680, 440, 56, 0, TAU); g.stroke(); mask(680, 444, 0.4);
  box(ART.wine, '#a8352a', null); word('술', 805, 417, 68, '#f6e6c0'); box(ART.way, '#c9a468', null); planks(ART.way, '#a88450'); word('대숲 가는 길', 888, 42, 44, '#2a1a10');
  box([856, 366, 48, 128], '#f4ecd8', null);
}

// ───────── 하늘과 산등성이 ─────────
const DEG = Math.PI / 180, MOON = [[8, 12.5], [-31, 14.5]]; // 달이 뜬 곳 [방위, 높이](도). 대결에서는 고수 어깨 너머, 제목 화면(가로)에서는 객잔 지붕 옆
const SKY_V = `
varying vec3 vD;
void main() { vD = position; vec4 p = projectionMatrix * vec4( mat3( viewMatrix ) * position, 1.0 ); gl_Position = p.xyww; }
`;
const SKY_F = `
uniform vec3 uFog, uLow, uMid, uTop, uGlow, uMoon, uMoonDir; uniform float uNight, uT; varying vec3 vD;
float h21( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
float vnz( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( h21( i ), h21( i + vec2( 1.0, 0.0 ) ), f.x ), mix( h21( i + vec2( 0.0, 1.0 ) ), h21( i + vec2( 1.0, 1.0 ) ), f.x ), f.y ); }
void main() {
  vec3 d = normalize( vD ); float e = d.y, az = atan( d.x, - d.z );
  vec3 c = mix( uLow, uMid, smoothstep( 0.02, 0.17, e ) ); c = mix( c, uTop, smoothstep( 0.13, 0.46, e ) );
  float g = az + 0.72; c = mix( c, uGlow, 0.62 * exp( - g * g * 1.6 ) * exp( - max( 0.0, e - 0.03 ) * 8.0 ) );
  vec2 q = vec2( az * 2.6 + uT * 0.004, e * 17.0 ); float n = vnz( q + 20.0 ) * 0.62 + vnz( q * 2.7 + 5.0 ) * 0.38;
  float band = smoothstep( 0.48, 0.74, n ) * smoothstep( 0.04, 0.12, e ) * ( 1.0 - smoothstep( 0.3, 0.52, e ) );
  c = mix( c, mix( uLow, uGlow, 0.35 ) * 1.06, band * 0.42 );
  if ( uNight > 0.02 ) {
    vec2 s = vec2( az * 34.0, e * 40.0 ), i = floor( s ), f = fract( s ) - 0.5; float h = h21( i + 0.5 ); vec2 o = vec2( h21( i + 3.1 ), h21( i + 7.7 ) ) * 0.7 - 0.35;
    float st = ( 1.0 - smoothstep( 0.03, 0.11, length( f - o ) ) ) * step( 0.7, h ) * ( 0.65 + 0.35 * sin( uT * ( 1.0 + h * 2.0 ) + h * 90.0 ) );
    c += vec3( 0.85, 0.9, 1.0 ) * st * uNight * smoothstep( 0.1, 0.24, e ) * ( 1.0 - band );
  }
  float r = length( d - uMoonDir );
  c += uMoon * ( exp( - r * 9.0 ) * 0.15 + exp( - r * 26.0 ) * 0.22 ) * mix( 0.5, 1.0, uNight );
  c = mix( c, uMoon * ( 0.92 + 0.1 * vnz( ( d.xy - uMoonDir.xy ) * 72.0 + 11.0 ) ), ( 1.0 - smoothstep( 0.0356, 0.0378, r ) ) * mix( 0.85, 1.0, uNight ) );
  c = mix( uFog, c, smoothstep( - 0.03, 0.07, e ) );
  gl_FragColor = vec4( c + ( h21( gl_FragCoord.xy * 0.37 ) - 0.5 ) / 200.0, 1.0 );
}
`;
const RIDGE_V = `
attribute vec3 aM; varying vec3 vM;
void main() { vM = aM; vec3 p = position; p.xz -= cameraPosition.xz * aM.x * aM.x * 0.014; vec4 q = projectionMatrix * vec4( mat3( viewMatrix ) * p, 1.0 ); q.z = q.w * 0.99999; gl_Position = q; }
`;
const RIDGE_F = `
uniform vec3 uFog, uFar, uNear; varying vec3 vM;
void main() {
  float l = vM.x / 3.0; vec3 c = mix( uFar, uNear, l ) * ( 1.0 + vM.z * mix( 0.09, 0.2, l ) );
  c = mix( c, uFog, clamp( pow( 1.0 - clamp( vM.y, 0.0, 1.0 ), 1.4 ) * mix( 1.15, 0.95, l ), 0.0, 1.0 ) );
  gl_FragColor = vec4( vM.y > 1.5 ? vec3( 1.0, 0.8, 0.48 ) : c, 1.0 );
}
`;
function ridgeGeo() { // 멀리서 가까이로 네 겹. 봉우리 [방위, 높이, 반 너비](도). 종이를 접은 듯 비탈마다 밝기가 달라요
  const P = [], M = [], dir = (az, el) => { const a = az * DEG, e = el * DEG; P.push(Math.sin(a) * Math.cos(e) * 100, Math.sin(e) * 100, -Math.cos(a) * Math.cos(e) * 100); };
  const face = (l, a, b, c, d, fold) => { for (const q of [a, b, c, a, c, d]) { dir(q[0], q[1]); M.push(l, q[2], fold); } };
  const LAYER = [
    { base: 5, wob: 2.2, lo: 8, hi: 14, peak: [[-38, 13, 9], [-25, 15.5, 7], [-13.5, 13.5, 6], [-6.5, 15.5, 5.5], [1, 11, 5], [15, 12.5, 5.5], [21.5, 15.5, 7], [32, 12, 8], [43, 15, 9]] },
    { base: 3.6, wob: 1.8, lo: 6, hi: 10, peak: [[-30, 9, 8], [-19, 11, 7], [-9.5, 8, 6], [-1.5, 9.2, 5.5], [6, 6.5, 5], [12.5, 8.2, 6], [24, 10.5, 8], [37, 9, 8]] },
    { base: 2.6, wob: 1.5, lo: 4, hi: 7, peak: [[-34, 6.5, 8], [-16, 5.8, 7], [-3, 4.4, 6], [9, 5, 6], [22, 6.6, 8], [36, 6, 8]] },
    { base: 1.4, wob: 1.1, lo: 2.4, hi: 4.4, peak: [[-40, 4, 9], [-21, 4.2, 9], [-7, 3, 7], [5, 2.7, 7], [17, 3.9, 9], [33, 4.3, 10]] },
  ];
  const high = (l, az) => {
    const L = LAYER[l], a = az * DEG; let m = 0;
    for (const [c, h, w] of L.peak) { const d = Math.abs(((((az - c + 540) % 360) + 360) % 360) - 180); if (d < w) m = Math.max(m, (h - L.base) * (1 - d / w)); }
    return L.base + m + L.wob * (vn(Math.cos(a) * 9 + 30 + l * 7, Math.sin(a) * 9 + 30) - 0.4);
  };
  LAYER.forEach((L, l) => {
    for (let a = 54; a < 306; a += rr(11, 19)) L.peak.push([a > 180 ? a - 360 : a, rr(L.lo, L.hi), rr(6, 10)]);
    const n = l < 2 ? 300 : 600, tree = (i) => (l === 3 ? hash(i % n, 77) * 0.55 : l === 2 ? hash(i % n, 78) * 0.22 : 0); let e0 = high(l, -180); // 가까운 겹은 나무 끝이 삐죽삐죽해요
    for (let i = 0; i < n; i++) {
      const a0 = -180 + (i * 360) / n, a1 = -180 + ((i + 1) * 360) / n, e1 = high(l, a1), fold = clamp(((e1 - e0) * n) / 300, -1, 1) * 0.7 + (hash(i >> 2, l + 5) - 0.5) * 0.4;
      face(l, [a0, -7, 0], [a1, -7, 0], [a1, e1 + tree(i + 1), 1], [a0, e0 + tree(i), 1], fold); e0 = e1;
    }
    if (l === 1) { // 산마루의 작은 탑. 창 하나에 불이 켜져 있어요
      let e = high(1, -1.6) - 0.35; const x = -1.6;
      for (let t = 0; t < 4; t++) {
        const w = 0.66 - t * 0.12; face(1, [x - w * 0.6, e, 1], [x + w * 0.6, e, 1], [x + w * 0.56, e + 0.42, 1], [x - w * 0.56, e + 0.42, 1], -0.9);
        if (t < 2) face(1, [x - 0.09, e + 0.1, 2], [x + 0.09, e + 0.1, 2], [x + 0.09, e + 0.32, 2], [x - 0.09, e + 0.32, 2], 0);
        face(1, [x - w, e + 0.38, 1], [x + w, e + 0.38, 1], [x + w * 0.42, e + 0.64, 1], [x - w * 0.42, e + 0.64, 1], -1.6); e += 0.6;
      }
      face(1, [x - 0.05, e, 1], [x + 0.05, e, 1], [x + 0.02, e + 0.5, 1], [x - 0.02, e + 0.5, 1], -1.6);
    }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aM', new THREE.Float32BufferAttribute(M, 3)); return g;
}

// ───────── 여러 번 찍어 쓰는 작은 모양 ─────────
const geoOf = (o, idx) => { const g = new THREE.BufferGeometry(); for (const k in o) g.setAttribute(k, new THREE.Float32BufferAttribute(o[k][0], o[k][1])); if (idx) g.setIndex(idx); g.computeBoundingSphere(); return g; };
const BEND = 8; // 대나무 끝이 휘는 정도(줄기 굵기의 몇 배)
function stalkGeo() { // 키 1, 굵기 1짜리 줄기. 찍을 때 늘려요
  const P = [], N = [], I = [], n = 6, m = 4;
  for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const y = j / m, a = (i / n) * TAU, r = lerp(1, 0.42, y); P.push(Math.sin(a) * r + BEND * y * y, y, Math.cos(a) * r); N.push(Math.sin(a), 0, Math.cos(a)); }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; I.push(a, a + 1, b + 1, a, b + 1, b); }
  return geoOf({ position: [P, 3], normal: [N, 3] }, I);
}
function leafGeo() { // 우산처럼 세 갈래로 처진 잎 다발
  const P = [], N = [], T = [], I = [];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + 0.3, dx = Math.sin(a), dz = Math.cos(a), k = i * 4;
    for (const [u, r, y, s] of [[0, -0.14, 0.06, -0.52], [1, -0.14, 0.06, 0.52], [1, 1.1, -0.66, 0.66], [0, 1.1, -0.66, -0.66]]) { P.push(dx * r + dz * s, y, dz * r - dx * s); N.push(dx * 0.45, 0.89, dz * 0.45); T.push(u, r < 0 ? 1 : 0); }
    I.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  return geoOf({ position: [P, 3], normal: [N, 3], uv: [T, 2] }, I);
}
function tuftGeo() { // 풀 한 포기: 뾰족한 잎 여섯
  const P = [], N = [], C = [], lo = 0.5, hi = 1.18;
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + 0.2 * (i % 2), dx = Math.sin(a), dz = Math.cos(a), h = 0.34 + 0.16 * ((i * 7) % 5) / 4, l = 0.1 + 0.13 * ((i * 3) % 4) / 3, w = 0.034;
    P.push(dx * 0.04 + dz * w, 0, dz * 0.04 - dx * w, dx * 0.04 - dz * w, 0, dz * 0.04 + dx * w, dx * (0.04 + l), h, dz * (0.04 + l));
    N.push(0, 1, 0, 0, 1, 0, 0, 1, 0); C.push(lo, lo, lo, lo, lo, lo, hi, hi, hi);
  }
  return geoOf({ position: [P, 3], normal: [N, 3], color: [C, 3] });
}
function ringGeo(rows, n, facet = 0.05) { // 돌려 깎은 모양 [반지름, 높이, 색]을 아래에서 위로. 색이 부드럽게 이어져요
  const P = [], C = [], I = [];
  rows.forEach(([r, y, h]) => { const c = col(h); for (let i = 0; i <= n; i++) { const a = (i / n) * TAU, k = i % 2 ? 1 + facet : 1 - facet; P.push(Math.sin(a) * r, y, Math.cos(a) * r); C.push(c.r * k, c.g * k, c.b * k); } });
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; if (rows[j][0] > 0) I.push(a, a + 1, b + 1); if (rows[j + 1][0] > 0) I.push(a, b + 1, b); }
  return geoOf({ position: [P, 3], color: [C, 3] }, I);
}
const lanternGeo = () => ringGeo([ // 고리가 원점이에요. 술, 몸통, 뚜껑, 끈
  [0, -0.8, '#c0392b'], [0.035, -0.6, '#c0392b'], [0.08, -0.57, '#4a2a1a'], [0.14, -0.52, '#e4562b'], [0.205, -0.43, '#ff9440'], [0.228, -0.335, '#ffbd68'], [0.205, -0.24, '#ff9440'], [0.14, -0.155, '#e4562b'], [0.085, -0.115, '#4a2a1a'], [0.012, -0.09, '#3a2418'], [0.012, 0, '#3a2418'],
], 8, 0.06);
const flameGeo = () => ringGeo([[0.05, 0, '#ff8a2c'], [0.15, 0.08, '#ffc452'], [0.19, 0.24, '#ffdf86'], [0.13, 0.46, '#ffb040'], [0.055, 0.7, '#ff7a28'], [0, 0.95, '#ea4a1e']], 6, 0.08);
function pineGeo() { // 구부정한 소나무. 우산 같은 잎 뭉치가 층층이 얹혀 있어요
  const b = new Bag({ ao: 0.2 });
  b.cyl(0.2, 0.14, 1.5, 0, 0, 0, BARK, 7, 0.03, -0.12, 0, 1, false).cyl(0.14, 0.1, 1.5, 0.18, 1.46, 0.04, BARK, 6, -0.08, 0.2, 0, 1, false).cyl(0.1, 0.06, 1.5, -0.12, 2.9, -0.08, BARK, 6, 0.06, -0.12, 0, 1, false);
  b.beam([[0.1, 2.3, 0], [0.9, 2.95, 0.2]], 0.05, 0.05, BARK).beam([[-0.05, 1.95, 0], [-0.95, 2.45, -0.1]], 0.05, 0.05, BARK);
  b.blob(0.08, 4.45, -0.02, 1.05, 0.5, 0.95, '#53794a', 11, 1).blob(1.05, 3.15, 0.25, 0.98, 0.4, 0.82, '#4a6e45', 12, 1).blob(-1.05, 2.7, -0.12, 1.02, 0.42, 0.88, '#436440', 13, 1).blob(0.1, 3.6, -0.75, 0.85, 0.36, 0.7, '#4f7347', 14, 1);
  return b.bake();
}
const JAR = [[0, 0, '#5a3524'], [0.17, 0, '#5a3524'], [0.27, 0.16, '#7d4a2e'], [0.305, 0.31, '#9a6040'], [0.27, 0.46, '#84502f'], [0.18, 0.55, '#6a3e28'], [0.215, 0.6, '#d8c294'], [0.2, 0.66, '#e0cc9e'], [0, 0.71, '#e6d4a8']]; // 헝겊으로 덮은 항아리
function lathe(b, rows, n, jag) { for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < n; i++) { const p = (q, k) => { const a = (k / n) * TAU, y = q[1] + (jag && q[3] ? jag * hash(k % n, 5) : 0); return [Math.sin(a) * q[0], y, Math.cos(a) * q[0]]; }; b.quad(p(rows[j], i), p(rows[j], i + 1), p(rows[j + 1], i + 1), p(rows[j + 1], i), rows[j + 1][2], null, i % 2 ? 1.04 : 0.95); } return b; }
const brokenJar = () => lathe(new Bag(), [JAR[0], JAR[1], JAR[2], [0.29, 0.2, '#7d4a2e', 1], [0.255, 0.2, '#3a2318', 1], [0.2, 0.1, '#2c1a12'], [0, 0.05, '#2c1a12']], 9, 0.16);
function chestBox(open) { // 쇠띠 두른 나무 궤. 열리면 안에 엽전이 반짝여요
  const b = new Bag({ ao: 0.2 }), W = 0.72, D = 0.46, H = 0.36;
  b.box(W, H, D, 0, H / 2, 0, '#8a5a35'); for (const x of [-0.27, 0.27]) b.box(0.07, H + 0.01, D + 0.03, x, H / 2, 0, IRON); b.box(W + 0.03, 0.05, D + 0.03, 0, 0.05, 0, IRON).box(W + 0.03, 0.045, D + 0.03, 0, H - 0.02, 0, IRON);
  const a = open ? 1.9 : 0, c = Math.cos(a), s = Math.sin(a), hz = -D / 2, turn = (x, y, z) => { const v = z - hz; return [x, H + y * c + v * s, hz + v * c - y * s]; }; // 뚜껑은 뒤쪽 경첩으로 열려요
  const arc = Array.from({ length: 6 }, (_, i) => { const t = (i / 5) * Math.PI; return [Math.sin(t) * 0.2, D / 2 * Math.cos(t) + D / 2 + hz]; });
  for (let i = 0; i < 5; i++) for (const [x0, x1, k, color] of [[-W / 2, W / 2, 0, i % 2 ? '#96643c' : '#8a5a35'], [-0.305, -0.235, 0.012, IRON], [0.235, 0.305, 0.012, IRON]]) {
    const [y0, z0] = arc[i], [y1, z1] = arc[i + 1], g = 1 + k * 4, f = (x, y, z) => turn(x, y * g, z * g); b.quad(f(x0, y0, z0), f(x1, y0, z0), f(x1, y1, z1), f(x0, y1, z1), color, null);
  }
  for (const x of [-W / 2, W / 2]) for (let i = 1; i < 4; i++) { const p = arc[0], q = arc[i], r = arc[i + 1]; b.tri(turn(x, p[0], p[1]), turn(x, q[0], q[1]), turn(x, r[0], r[1]), '#7a4e2e', [x, 0, 0]); }
  if (open) b.quad(turn(-W / 2, 0, -hz), turn(W / 2, 0, -hz), turn(W / 2, 0, hz), turn(-W / 2, 0, hz), '#573826', [0, 0.3, 1]); // 뚜껑 안쪽
  if (open) { b.quad([-W / 2 + 0.05, H + 0.006, hz + 0.05], [W / 2 - 0.05, H + 0.006, hz + 0.05], [W / 2 - 0.05, H + 0.006, -hz - 0.05], [-W / 2 + 0.05, H + 0.006, -hz - 0.05], '#3a2418', UP); b.blob(0, H - 0.03, 0, 0.27, 0.1, 0.15, '#f0bd55', 4, 1); }
  else b.box(0.12, 0.14, 0.04, 0, H, D / 2 + 0.02, '#d9a94e');
  return b;
}

// ═════════ 세상 만들기 ═════════
export function makeWorld(ctx) {
  seed = 20261229;
  const { scene } = ctx, low = view.low;
  const B = [new Bag(), new Bag(), new Bag(), new Bag()]; // 구역마다 한 덩어리로 합칠 것: 마당, 앞길, 대숲, 산채
  const lit = new Bag({ uv: 1, ao: 0 }), art = new Bag({ uv: 1, wave: 1, ao: 0 }); // 불 켜진 창, 깃발과 간판
  const lamps = [], fires = [], glow = [], sources = [], chunks = [];
  const root = new THREE.Group(); scene.add(root); // 땅에 붙은 것은 모두 여기 달려요. 뒤의 세 지역에서는 통째로 좌우를 뒤집어요(하늘과 빛과 번짐은 바깥에 둬요)
  const words = new Bag({ uv: 1, wave: 1, ao: 0 }), WORDY = new Set([ART.inn, ART.toll, ART.wood, ART.ghost, ART.wine, ART.way]); // 글씨 있는 간판. 뒤집히면 숨겨요

  // ───────── 재질 ─────────
  const lam = (o) => new THREE.MeshLambertMaterial(o), basic = (o) => new THREE.MeshBasicMaterial(o);
  const fine = low ? 1 : 2, tex = { leaf: leafTex(), pane: paneTex(fine), art: canvasTex(1024 * fine, 512 * fine, (g) => paintArt(g, fine)) };
  const M = {
    earth: patch(lam({ vertexColors: true }), { dye: 1 }),
    paint: patch(lam({ vertexColors: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -2 }), { dye: 1 }), // 땅에 칠한 길. 겹쳐 칠한 차례대로 보여요
    still: patch(lam({ vertexColors: true }), { hole: 1, dye: 1 }), many: patch(lam({ vertexColors: true }), { hole: 1, dye: 1 }), // 하나로 합친 것과 여러 번 찍는 것은 재질을 나눠 둬야 매 프레임 갈아 끼우지 않아요
    stalk: patch(lam({}), { hole: 1, sway: 1, band: 1, dye: 1 }),
    leaf: patch(lam({ map: tex.leaf, alphaTest: 0.36, side: THREE.DoubleSide }), { hole: 1, sway: 1, soft: 1, dye: 1 }),
    tuft: patch(lam({ vertexColors: true, side: THREE.DoubleSide }), { sway: 2, soft: 1, dye: 1 }),
    water: patch(lam({ vertexColors: true }), { water: 1, dye: 1 }),
    ice: patch(lam({ vertexColors: true, emissive: '#123a5c' }), { hole: 1 }), coal: patch(lam({ vertexColors: true, emissive: '#7a1408' }), { hole: 1 }),
    art: patch(lam({ map: tex.art, vertexColors: true, side: THREE.DoubleSide }), { hole: 1, wave: 1 }),
    pane: patch(basic({ map: tex.pane, vertexColors: true, toneMapped: false }), { hole: 1 }),
    lamp: patch(basic({ vertexColors: true, toneMapped: false }), { hole: 1, swing: 1 }),
    flame: patch(basic({ vertexColors: true, toneMapped: false }), { flame: 1 }),
    jar: patch(lam({ vertexColors: true }), { dye: 1 }), piece: lam({ vertexColors: true, side: THREE.DoubleSide }),
    // 그림자에는 구멍을 내지 않고 흔들림만 똑같이 넣어요
    stalkDark: patch(new THREE.MeshDepthMaterial(), { sway: 1 }), leafDark: patch(new THREE.MeshDepthMaterial({ map: tex.leaf, alphaTest: 0.36, side: THREE.DoubleSide }), { sway: 1 }), manyDark: new THREE.MeshDepthMaterial(),
  };
  let asked = 0;
  const write = () => document.fonts.load('60px ' + brush(), '객잔통행세깊은대숲귀면방술가는길').then((got) => { // 붓글씨 글꼴이 늦게 오면 간판을 다시 써요
    if (got.length) { paintArt(tex.art.image.getContext('2d'), fine); tex.art.needsUpdate = true; } else if (asked++ < 8) setTimeout(write, 500 * asked);
  }).catch(() => { /* 바탕 글꼴 그대로 */ });
  try { if (document.fonts && document.fonts.load) write(); } catch (e) { report(e, '간판 글꼴'); }

  const put = (geo, mat, o = {}) => { const m = new THREE.Mesh(geo, mat); m.castShadow = !!o.cast; m.receiveShadow = !!o.recv; m.renderOrder = o.order || 0; m.frustumCulled = !o.always; m.matrixAutoUpdate = false; (o.sky ? scene : root).add(m); return m; };
  // 같은 모양을 남북 20미터씩 잘라 한꺼번에 그려요. hide는 대결 때 상대 둘레 몇 미터까지 숨길지(없으면 늘 그려요)
  function spread(geo, mat, list, o = {}) {
    const bins = new Map();
    for (const t of list) { const k = Math.floor((t.z + 200) / 20), a = bins.get(k); if (a) a.push(t); else bins.set(k, [t]); }
    for (const a of bins.values()) {
      const n = a.length, m = new THREE.InstancedMesh(geo, mat, n), x = new Float32Array(n), z = new Float32Array(n); let z0 = 1e9, z1 = -1e9;
      for (let i = 0; i < n; i++) {
        const t = a[i]; _q.setFromEuler(_e.set(t.rx || 0, t.ry || 0, t.rz || 0)); m.setMatrixAt(i, _m.compose(_v.set(t.x, t.y, t.z), _q, _s.set(t.sx, t.sy, t.sz))); if (t.c) m.setColorAt(i, t.c);
        x[i] = t.ox === undefined ? t.x : t.ox; z[i] = t.oz === undefined ? t.z : t.oz; z0 = Math.min(z0, t.z); z1 = Math.max(z1, t.z);
      }
      m.castShadow = !!o.cast; m.receiveShadow = !!o.recv; m.renderOrder = o.order || 0; m.matrixAutoUpdate = false; if (o.dark) m.customDepthMaterial = o.dark;
      m.computeBoundingSphere(); root.add(m); chunks.push({ only: o.only || 0, m, n, x, z, z0, z1, near: o.hide || 0, keep: o.hide ? m.instanceMatrix.array.slice() : null, cut: false });
    }
  }

  // ───────── 막힌 것 적어 두기(4미터 칸, 사람 반지름 0.35를 더해서) ─────────
  const cells = new Map();
  const lay = (o, x0, z0, x1, z1) => { for (let i = Math.floor((x0 - 0.6) / 4); i <= Math.floor((x1 + 0.6) / 4); i++) for (let j = Math.floor((z0 - 0.6) / 4); j <= Math.floor((z1 + 0.6) / 4); j++) { const k = i * 512 + j, a = cells.get(k); if (a) a.push(o); else cells.set(k, [o]); } };
  const round = (x, z, r) => { const q = r + 0.35; lay({ q, x, z }, x - q, z - q, x + q, z + q); };
  const block = (x0, x1, z0, z1) => lay({ q: 0, x0: x0 - 0.35, x1: x1 + 0.35, z0: z0 - 0.35, z1: z1 + 0.35 }, x0 - 0.35, z0 - 0.35, x1 + 0.35, z1 + 0.35);
  function hit(x, z, pad = 0) {
    const a = cells.get(Math.floor(x / 4) * 512 + Math.floor(z / 4)); if (!a) return false;
    for (let i = 0; i < a.length; i++) { const o = a[i]; if (o.q > 0 ? (x - o.x) * (x - o.x) + (z - o.z) * (z - o.z) < (o.q + pad) * (o.q + pad) : x > o.x0 - pad && x < o.x1 + pad && z > o.z0 - pad && z < o.z1 + pad) return true; }
    return false;
  }
  const nearProp = (x, z, r) => { for (const p of JARS) if (Math.hypot(p[0] - x, p[1] - z) < r) return true; for (const p of CHESTS) if (Math.hypot(p[0] - x, p[1] - z) < r) return true; return false; };

  // ───────── 불빛, 천, 간판 놓기 ─────────
  const puff = (k, x, y, z, s, color, a) => glow.push({ k, x, y, z, s, c: sr(color), a, id: R() }); // k: 0 등불 번짐 1 바닥 빛 2 불 번짐 3 불티 4 반딧불이 5 안개 6 연기 7 바닥 불빛
  const source = (x, y, z, p, fire) => sources.push({ x, y, z, p, fire, d: 0, want: false, used: false }); // 주인공이 가까이 오면 진짜 빛이 옮겨 가는 자리
  const hang = (x, y, z, s = 1, light = 0) => { // 등롱. (x, y, z)는 고리 자리
    lamps.push({ x, y, z, sx: s, sy: s, sz: s, ry: rr(0, TAU) }); puff(0, x, y - 0.33 * s, z, 1.05 * s, '#ff9c4c', 0.5);
    if (light) { puff(1, x, landY(x, z) + 0.06, z, 2.5, '#ff9a4a', 0.2); source(x, y - 0.4, z + 0.15, 1, false); }
  };
  const flame = (x, y, z, s, big = 0) => { // 불꽃 한 줄기. big이면 큰불의 한가운데
    fires.push({ x, y, z, sx: s, sy: s, sz: s, ry: rr(0, TAU) }); if (big < 0) return;
    puff(2, x, y + 0.35 * s, z, big ? 2.8 : 1.6 * s, '#ff8a3a', big ? 0.46 : 0.48); puff(7, x, landY(x, z) + 0.06, z, big ? 6 : 3, '#ff7a30', big ? 0.4 : 0.24);
    for (let i = 0; i < (big ? 12 : 3); i++) puff(3, x + rr(-0.3, 0.3) * s, y + 0.3 * s, z + rr(-0.3, 0.3) * s, rr(0.035, 0.07), '#ffb45a', 1);
    source(x, y + 0.7 * s, z + 0.2, big ? 2.4 : 1.1, true);
  };
  const cloth = (r, x, y, z, w, h, ry = 0, o = {}) => { // (x, y, z)는 위쪽 가운데. hang 1 위가 매인 깃발, 0 판때기
    const { nx = 2, ny = 6, hang: free = 1, c = '#ffffff' } = o, P = [];
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const u = i / nx, v = j / ny; P.push([(u - 0.5) * w, -v * h, 0, (r[0] + u * r[2]) / 1024, 1 - (r[1] + v * r[3]) / 512, free ? Math.pow(v, 1.3) : 0]); }
    const to = WORDY.has(r) ? words : art; to.at(x, y, z, ry); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; to.quad(P[a], P[a + nx + 1], P[a + nx + 2], P[a + 1], c, SIDE[0]); }
  };
  const sign = (r, x, y, z, w, h, ry = 0) => cloth(r, x, y + h / 2, z, w, h, ry, { nx: 1, ny: 1, hang: 0 }); // (x, y, z)는 한가운데
  const pane = (x, y, z, w, h, s, cell) => { const ex = s < 2 ? w / 2 : 0, ez = s < 2 ? 0 : w / 2; lit.at(0, 0, 0).quad([x - ex, y - h / 2, z - ez, cell[0], 0], [x + ex, y - h / 2, z + ez, cell[1], 0], [x + ex, y + h / 2, z + ez, cell[1], 1], [x - ex, y + h / 2, z - ez, cell[0], 1], '#ffffff', SIDE[s]); };
  const stoneLamp = (b, x, z, s = 1) => { // 석등
    const y = landY(x, z), ry = rr(-0.3, 0.3); b.at(x, y, z, ry, s).cyl(0.36, 0.3, 0.14, 0, 0, 0, STONE, 8).cyl(0.14, 0.12, 0.62, 0, 0.14, 0, STONE2, 8).cyl(0.2, 0.32, 0.14, 0, 0.74, 0, STONE, 8);
    b.box(0.4, 0.36, 0.4, 0, 1.06, 0, STONE2).cyl(0.47, 0.12, 0.23, 0, 1.24, 0, '#7f7b6e', 8).cyl(0.07, 0.02, 0.18, 0, 1.46, 0, STONE, 6); lit.at(x, y, z, ry, s);
    for (let i = 0; i < 4; i++) { const d = SIDE[i], ex = i < 2 ? 0.12 : 0, ez = i < 2 ? 0 : 0.12, cx = d[0] * 0.207, cz = d[2] * 0.207; lit.quad([cx - ex, 0.94, cz - ez, PAPER[0], 0.2], [cx + ex, 0.94, cz + ez, PAPER[1], 0.2], [cx + ex, 1.18, cz + ez, PAPER[1], 0.8], [cx - ex, 1.18, cz - ez, PAPER[0], 0.8], '#ffffff', d); }
    puff(0, x, y + 1.08 * s, z, 0.95, '#ffb35c', 0.5); puff(1, x, y + 0.06, z, 2.2, '#ffa04e', 0.2); source(x, y + 1.15, z + 0.3, 0.75, false); round(x, z, 0.34 * s);
  };
  const postLamp = (b, x, z, d = 1) => { // 등롱을 매단 장대. d: 등롱이 걸린 쪽(1 동쪽, -1 서쪽)
    const y = landY(x, z); b.at(x, y, z).cyl(0.17, 0.14, 0.2, 0, 0, 0, STONE, 7).cyl(0.075, 0.055, 2.6, 0, 0, 0, WOOD, 6, 0, rr(-0.03, 0.03)).beam([[0, 2.36, 0], [d * 0.64, 2.48, 0]], 0.035, 0.035, WOOD).beam([[0, 1.98, 0], [d * 0.36, 2.4, 0]], 0.024, 0.024, WOOD2);
    hang(x + d * 0.56, y + 2.44, z, 1, 1); round(x, z, 0.1);
  };
  const rope = (b, a, c, sag, n = 10, w = 0.014, color = '#4a3826') => { const p = []; for (let i = 0; i <= n; i++) { const t = i / n; p.push([lerp(a[0], c[0], t), lerp(a[1], c[1], t) - sag * 4 * t * (1 - t), lerp(a[2], c[2], t)]); } b.at(0, 0, 0).beam(p, w, w, color); };
  const garland = (b, a, c, sag, n) => { rope(b, a, c, sag, 12); for (let i = 1; i <= n; i++) { const t = i / (n + 1); hang(lerp(a[0], c[0], t), lerp(a[1], c[1], t) - sag * 4 * t * (1 - t), lerp(a[2], c[2], t), rr(0.78, 0.92), i % 3 === 2 ? 1 : 0); } };
  const TOP = 0.0125, slab = (b, x, z, r, color) => { // 납작돌. 인물의 발밑 그늘이 가려지지 않게 아주 얇아요
    const n = R() < 0.5 ? 6 : 7, a0 = rr(0, 1), T = [], L = []; for (let i = 0; i < n; i++) { const a = a0 + (i / n) * TAU, q = r * rr(0.84, 1.1), u = Math.sin(a) * q, v = Math.cos(a) * q * 0.82; L.push([x + u, 0, z + v]); T.push([x + u * 0.92, TOP, z + v * 0.92]); }
    const k = rr(1.12, 1.36); b.at(0, 0, 0); for (let i = 0; i < n; i++) { const j = (i + 1) % n; b.tri([x, TOP, z], T[i], T[j], color, UP, k).quad(L[i], L[j], T[j], T[i], color, UP, k * 0.72); }
  };

  // ───────── 객잔 마당 ─────────
  {
    const b = B[0], X = -8.4, Z = 0.8;
    // 객잔 1층: 기단, 벽, 나무 뼈대, 붉은 툇기둥, 아래 지붕
    b.at(X, 0, Z).box(8.7, 0.34, 6.9, 0, 0.17, 0.65, STONE).box(8.95, 0.1, 7.15, 0, 0.3, 0.65, STONE2).box(2.6, 0.18, 0.5, 0, 0.09, 4.35, STONE2);
    b.box(8, 2.6, 5, 0, 1.64, 0, WALL).box(8.06, 0.5, 5.06, 0, 0.6, 0, WOOD2).box(8.1, 0.16, 5.12, 0, 2.62, 0, WOOD);
    for (const s of [-1, 1]) { for (const x of [-4, -2.45, -1.08, 1.08, 2.45, 4]) b.box(0.17, 2.6, 0.1, x, 1.64, s * 2.53, WOOD); for (const z of [-2.5, -0.85, 0.85, 2.5]) b.box(0.1, 2.6, 0.17, s * 4.03, 1.64, z, WOOD); }
    for (const x of [-4.15, -1.5, 1.5, 4.15]) b.cyl(0.14, 0.12, 2.45, x, 0.35, 3.62, RED, 8).box(0.52, 0.13, 0.2, x, 2.7, 3.62, WOOD2);
    b.box(8.7, 0.18, 0.16, 0, 2.86, 3.62, WOOD);
    roof(b, { y: 2.95, z: 0.45, ex: 4.95, ez: 4, rx: 3.55, rz: 2.05, iz: -0.45, rise: 0.95, lift: 0.42 });
    // 2층: 벽, 난간, 위 지붕, 굴뚝
    b.box(7, 2.75, 4, 0, 4.6, 0, WALL).box(7.08, 0.14, 4.08, 0, 3.98, 0, WOOD).box(7.08, 0.16, 4.08, 0, 5.3, 0, WOOD);
    for (const s of [-1, 1]) { for (const x of [-3.5, -1.12, 1.12, 3.5]) b.box(0.14, 2.7, 0.08, x, 4.6, s * 2.03, WOOD); for (const z of [-2, -0.95, 0.95, 2]) b.box(0.08, 2.7, 0.14, s * 3.53, 4.6, z, WOOD); }
    b.box(7.3, 0.06, 0.06, 0, 4.24, 2.46, RED).box(7.3, 0.05, 0.05, 0, 3.98, 2.46, RED); for (let x = -3.6; x < 3.7; x += 0.72) b.box(0.05, 0.62, 0.05, x, 3.95, 2.46, RED);
    roof(b, { y: 5.85, ex: 4.6, ez: 3, rx: 2.4, rise: 1.75, lift: 0.55 });
    b.box(0.56, 4.5, 0.56, -4.45, 2.25, -1.7, '#8a6f5c').box(0.72, 0.14, 0.72, -4.45, 4.5, -1.7, STONE);
    for (let i = 0; i < 5; i++) puff(6, X - 4.45, 4.7, Z - 1.7, 1, '#ffffff', 0.2);
    // 불 켜진 창과 문
    pane(X - 0.5, 1.38, Z + 2.56, 1, 2, 0, DOOR); pane(X + 0.5, 1.38, Z + 2.56, 1, 2, 0, DOOR); pane(X - 3.22, 1.72, Z + 2.56, 1.3, 1.2, 0, PANE); pane(X - 1.76, 1.72, Z + 2.56, 1.1, 1.2, 0, GUEST); pane(X + 1.76, 1.72, Z + 2.56, 1.1, 1.2, 0, PANE); pane(X + 3.22, 1.72, Z + 2.56, 1.3, 1.2, 0, GUEST);
    pane(X + 4.05, 1.72, Z, 1.45, 1.2, 2, PANE); pane(X + 4.05, 1.72, Z + 1.68, 1.4, 1.2, 2, GUEST); pane(X - 2.3, 4.62, Z + 2.03, 1.7, 1.08, 0, PANE); pane(X, 4.62, Z + 2.03, 1.7, 1.08, 0, PANE); pane(X + 2.3, 4.62, Z + 2.03, 1.7, 1.08, 0, GUEST); pane(X + 3.53, 4.62, Z, 1.6, 1.08, 2, PANE);
    for (const x of [-2.3, 0, 2.3]) puff(0, X + x, 4.5, Z + 2.4, 1.5, '#ffb35c', 0.26); puff(0, X + 3.9, 4.5, Z, 1.4, '#ffb35c', 0.24); puff(1, X, 0.42, Z + 4.4, 2.6, '#ffb35c', 0.3); puff(1, X, 0.07, Z + 6, 3.4, '#ffa850', 0.26); puff(1, X + 5.2, 0.07, Z + 0.8, 2.6, '#ffa850', 0.2);
    // 처마 등롱, 지붕 귀 등롱, 툇마루 술독
    for (const x of [-3, -1, 1, 3]) hang(X + x, 2.83, Z + 4.42, 1, x === -1 || x === 3 ? 1 : 0); hang(X + 4.55, 6.24, Z + 2.96, 1.15); hang(X - 4.55, 6.24, Z + 2.96, 1.15);
    for (const [x, s] of [[-3.75, 1.5], [-3.05, 1.2], [3.1, 1.35]]) { lathe(b.at(X + x, 0.35, Z + 3.05, 0, s), JAR, 9); sign(ART.wine, X + x, 0.35 + 0.31 * s, Z + 3.05 + 0.315 * s, 0.32 * s, 0.32 * s); }
    block(-13.2, -4.05, -2, 4.9);
    // 객잔 깃발: 제목 화면 왼쪽에 크게 보여요
    b.at(-3.05, 0, 4.75, 0.3).cyl(0.21, 0.17, 0.3, 0, 0, 0, STONE, 7).cyl(0.06, 0.045, 5.5, 0, 0, 0, WOOD, 6).beam([[-0.16, 5.22, 0], [1.32, 5.28, 0]], 0.03, 0.03, WOOD).cyl(0.08, 0.01, 0.22, 0, 5.48, 0, '#d9a94e', 6); cloth(ART.inn, -2.42, 5.2, 4.555, 1.12, 3.1, 0.3, { ny: 8 }); round(-3.05, 4.75, 0.1);
    // 우물
    b.at(7.6, 0, 2, 0.35); for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; b.box(0.55, 0.62 + 0.05 * (i % 3), 0.26, Math.sin(a) * 0.74, 0.31, Math.cos(a) * 0.74, i % 2 ? STONE : STONE2, a); }
    b.cyl(0.64, 0.64, 0.02, 0, 0.36, 0, '#26404a', 9).box(0.1, 2, 0.1, -0.86, 1, 0, WOOD).box(0.1, 2, 0.1, 0.86, 1, 0, WOOD).box(1.9, 0.1, 0.1, 0, 1.72, 0, WOOD2).box(2.2, 0.07, 0.92, 0, 2.12, 0.34, STRAW, 0, 0.6).box(2.2, 0.07, 0.92, 0, 2.12, -0.34, STRAW, 0, -0.6, 0, 0.9).box(2.3, 0.1, 0.14, 0, 2.4, 0, '#8a7145').box(0.02, 0.8, 0.02, 0.3, 1.3, 0, ROPE).cyl(0.11, 0.14, 0.22, 0.3, 0.76, 0, WOOD2, 7); round(7.6, 2, 0.88);
    // 짐수레와 짐
    b.at(10.9, 0, 9, 0.4).box(1.3, 0.1, 2.3, 0, 0.74, 0, WOOD2); for (const s of [-1, 1]) { b.box(0.06, 0.32, 2.3, s * 0.64, 0.94, 0, WOOD).box(0.07, 0.07, 1.7, s * 0.5, 0.7, 1.8, WOOD, 0, 0.14).cyl(0.56, 0.56, 0.1, s > 0 ? 0.84 : -0.74, 0.56, -0.1, WOOD, 11, 0, Math.PI / 2).cyl(0.13, 0.13, 0.16, s > 0 ? 0.88 : -0.72, 0.56, -0.1, STRAW, 7, 0, Math.PI / 2); for (let i = 0; i < 3; i++) b.box(0.02, 0.98, 0.07, s * 0.85, 0.56, -0.1, STRAW, 0, (i * Math.PI) / 3); }
    b.blob(-0.22, 1.08, -0.62, 0.42, 0.3, 0.36, '#c2ac7a', 21).blob(0.32, 1.06, -0.2, 0.36, 0.28, 0.4, '#b39c6a', 22).blob(-0.18, 1.42, -0.4, 0.36, 0.24, 0.32, '#cbb685', 23).cyl(0.26, 0.24, 0.6, -0.22, 0.79, 0.55, WOOD2, 8).cyl(0.24, 0.22, 0.54, 0.36, 0.79, 0.7, '#8d6240', 8); round(10.9, 9, 1.3);
    // 장작 헛간
    b.at(13.2, 0, 3.4); for (const x of [-1.05, 1.05]) for (const z of [-1.3, 1.3]) b.box(0.12, x < 0 ? 2.4 : 2.05, 0.12, x, x < 0 ? 1.2 : 1.02, z, WOOD); b.box(2.8, 0.1, 3.4, 0, 2.28, 0, STRAW, 0, 0, -0.17).box(2.86, 0.04, 0.12, 0, 2.36, 1.1, '#8a7145', 0, 0, -0.17).box(2.86, 0.04, 0.12, 0, 2.36, -1.1, '#8a7145', 0, 0, -0.17);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 7 - (j % 2); i++) b.cyl(0.115, 0.115, rr(0.95, 1.1), -0.78 + i * 0.25 + (j % 2) * 0.12, 0.12 + j * 0.2, -0.7, i % 3 ? '#a07a52' : '#8a6644', 6, Math.PI / 2); block(11.9, 14.5, 1.7, 5.1);
    // 감나무
    b.at(12, 0, -3.3).cyl(0.27, 0.18, 1.5, 0, 0, 0, BARK, 7, 0, 0.06).cyl(0.17, 0.08, 1.6, -0.09, 1.45, 0, BARK, 6, 0.5, -0.35).cyl(0.15, 0.07, 1.6, -0.09, 1.45, 0, BARK, 6, -0.42, 0.5);
    [[0.65, 2.95, 0.75, 1], [-0.95, 2.95, -0.55, 1.02], [0, 3.55, 0.05, 1.05], [0.35, 2.7, -0.95, 0.85], [-0.55, 2.75, 0.95, 0.85]].forEach(([x, y, z, s], i) => b.blob(x, y, z, s, s * 0.62, s, ['#94703a', '#a87c38', '#7f7440', '#8b6b36', '#9c7a3e'][i], 31 + i));
    for (let i = 0; i < 13; i++) { const a = i * 2.4, r = 0.7 + 0.75 * ((i * 5) % 7) / 7; b.blob(Math.sin(a) * r, 2.55 + ((i * 3) % 5) * 0.24, Math.cos(a) * r + 0.25, 0.1, 0.09, 0.1, '#ea7f2e', i, 0); } round(12, -3.3, 0.35);
    // 빨랫줄
    b.at(0, 0, 0).cyl(0.05, 0.04, 2, 6.5, 0, -4.7, WOOD, 6, 0, 0.05).cyl(0.05, 0.04, 2, 9.5, 0, -4.7, WOOD, 6, 0, -0.05); rope(b, [6.42, 1.95, -4.7], [9.58, 1.95, -4.7], 0.1, 6, 0.012, ROPE); cloth(ART.cloth, 7.1, 1.86, -4.7, 0.62, 0.92, 0, { ny: 3, c: '#9fb2c4' }); cloth(ART.cloth, 7.95, 1.83, -4.7, 0.7, 1.05, 0, { ny: 3, c: '#e6d8bd' }); cloth(ART.cloth, 8.8, 1.86, -4.7, 0.56, 0.8, 0, { ny: 3, c: '#c0674e' }); round(6.5, -4.7, 0.08); round(9.5, -4.7, 0.08);
    // 평상 둘: 상과 술병, 잔
    for (const [x, z, ry] of [[-10.9, 6.6, 0.15], [-2.6, 10.9, -0.2]]) {
      b.at(x, 0, z, ry).box(2, 0.09, 1.5, 0, 0.42, 0, WOOD2); for (const u of [-0.88, 0.88]) for (const v of [-0.64, 0.64]) b.box(0.12, 0.4, 0.12, u, 0.2, v, WOOD); for (let i = 0; i < 5; i++) b.box(0.38, 0.02, 1.46, -0.8 + i * 0.4, 0.472, 0, i % 2 ? '#8f6544' : '#9a6f4b');
      b.box(0.72, 0.05, 0.5, 0.1, 0.76, 0, WOOD).box(0.06, 0.26, 0.4, -0.18, 0.62, 0, WOOD).box(0.06, 0.26, 0.4, 0.38, 0.62, 0, WOOD).cyl(0.07, 0.035, 0.2, -0.04, 0.785, 0.06, '#dfe4dc', 7).cyl(0.03, 0.045, 0.05, 0.16, 0.785, 0.1, '#e8e2d0', 6).cyl(0.03, 0.045, 0.05, 0.24, 0.785, -0.1, '#e8e2d0', 6).cyl(0.13, 0.15, 0.05, 0.02, 0.785, -0.12, '#a34a34', 8).box(0.5, 0.06, 0.42, -0.6, 0.51, 0.1, '#8f3a2c', 0.2).box(0.5, 0.06, 0.42, 0.72, 0.51, -0.16, '#48627a', -0.3); round(x, z, 1);
    }
    // 등롱 줄: 객잔 지붕에서 마당을 가로질러 문까지
    b.at(6.4, 0, -1.2).cyl(0.18, 0.15, 0.22, 0, 0, 0, STONE, 7).cyl(0.07, 0.05, 3.95, 0, 0, 0, WOOD, 6); round(6.4, -1.2, 0.1);
    garland(b, [-3.82, 6.2, 3.76], [6.4, 3.86, -1.2], 0.85, 6); garland(b, [6.4, 3.8, -1.2], [2.6, 3.36, -6.1], 0.42, 3); garland(b, [-3.5, 3.3, -2.74], [-2.6, 3.36, -6.1], 0.28, 2);
    // 문 0: 통행세 간판과 기둥
    b.at(0, 0, 0); for (const x of [-2.15, 2.15]) b.cyl(0.28, 0.23, 0.3, x, 0, -6.15, STONE, 7).box(0.28, 3.4, 0.28, x, 1.7, -6.15, WOOD).box(0.5, 0.1, 0.42, x, 3.12, -6.15, WOOD2);
    b.box(5.7, 0.22, 0.26, 0, 3.32, -6.15, WOOD).box(5.9, 0.08, 0.5, 0, 3.47, -6.15, TILE).box(2.54, 0.98, 0.07, 0, 2.48, -6.12, '#7c5630').box(0.03, 0.3, 0.03, -0.9, 3.1, -6.12, ROPE).box(0.03, 0.3, 0.03, 0.9, 3.1, -6.12, ROPE); sign(ART.toll, 0, 2.48, -6.075, 2.4, 0.88); hang(-2.62, 3.2, -6.05, 1, 1); hang(2.62, 3.2, -6.05, 1, 1);
    b.box(0.2, 1.25, 0.2, -2.15, 0.62, -5.86, WOOD2).box(0.09, 1.02, 0.12, 2.06, 0.51, -5.8, WOOD2).box(0.09, 1.16, 0.12, 2.24, 0.58, -5.8, WOOD2);
    b.at(3.5, 0, -4.6, -0.3).box(1, 0.07, 0.56, 0, 0.74, 0, WOOD2).box(0.9, 0.66, 0.05, 0, 0.36, 0.2, '#8d6240').box(0.05, 0.7, 0.5, -0.44, 0.36, 0, WOOD).box(0.05, 0.7, 0.5, 0.44, 0.36, 0, WOOD).box(0.34, 0.2, 0.24, -0.2, 0.87, 0, '#a34a34').box(0.14, 0.02, 0.03, -0.2, 0.975, 0, '#3a2418').box(0.36, 0.03, 0.22, 0.24, 0.79, 0.04, '#f0e4c6', 0.2); round(3.5, -4.6, 0.5);
    // 울타리
    for (const s of [-1, 1]) {
      const x0 = s * 2.5, x1 = s * 15.2; b.at(0, 0, 0); for (let i = 0; i <= 9; i++) b.cyl(0.08, 0.06, rr(1.25, 1.5), lerp(x0, x1, i / 9), 0, -6, WOOD, 6, rr(-0.04, 0.04), rr(-0.04, 0.04));
      for (const y of [0.42, 0.98]) b.beam([[x0, y, -5.92], [(x0 + x1) / 2, y + rr(-0.04, 0.04), -5.92], [x1, y, -5.92]], 0.03, 0.035, WOOD2);
      for (let x = 2.65; x < 15.1; x += 0.22) b.box(0.06, rr(0.95, 1.18), 0.025, s * x, 0.56, -6, R() < 0.5 ? '#a89a66' : '#94895a', 0, 0, rr(-0.03, 0.03)); block(Math.min(x0, x1), Math.max(x0, x1), -6.1, -5.9);
    }
    // 돌담
    const wall = (x0, z0, x1, z1) => {
      const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 1.6), w = Math.hypot(x1 - x0, z1 - z0) / n, ry = Math.atan2(z0 - z1, x1 - x0);
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n, h = 1.02 + rr(-0.05, 0.05), x = lerp(x0, x1, t), z = lerp(z0, z1, t); b.at(x, 0, z, ry).box(w + 0.02, h, 0.4, 0, h / 2, 0, i % 2 ? '#a39a85' : '#978e79');
        for (let k = 0; k < 3; k++) b.box(rr(0.24, 0.42), rr(0.16, 0.24), 0.45, rr(-0.55, 0.55), 0.2 + k * 0.28, 0, k % 2 ? STONE : STONE2);
        for (const s of [-1, 1]) { b.quad([-w / 2 - 0.01, h + 0.24, 0], [w / 2 + 0.01, h + 0.24, 0], [w / 2 + 0.01, h, s * 0.36], [-w / 2 - 0.01, h, s * 0.36], TILE, UP); for (const u of [-0.5, 0, 0.5]) b.beam([[u, h + 0.26, 0], [u, h + 0.025, s * 0.37]], 0.04, 0.03, TILE2); } b.box(w + 0.02, 0.09, 0.12, 0, h + 0.28, 0, TILE3);
      }
    };
    wall(15.2, 12.6, 15.2, -5.8); wall(-15.2, 12.6, -15.2, -5.8); wall(2.1, 12.6, 15.2, 12.6); wall(-15.2, 12.6, -2.1, 12.6); block(-15.4, 15.4, 12.4, 12.8); block(15, 15.4, -6, 12.8); block(-15.4, -15, -6, 12.8);
    b.at(0, 0, 12.6); for (const x of [-1.95, 1.95]) b.box(0.36, 1.7, 0.42, x, 0.85, 0, '#978e79').box(0.56, 0.1, 0.62, x, 1.74, 0, TILE).box(0.3, 0.14, 0.34, x, 1.84, 0, TILE3); b.cyl(0.07, 0.06, 3.6, -1.8, 0.82, 0, WOOD2, 7, 0, -Math.PI / 2).cyl(0.06, 0.05, 3.6, -1.8, 0.45, 0, WOOD, 7, 0, -Math.PI / 2); // 남쪽 문은 늘 잠겨 있어요
  }

  // ───────── 객잔 앞길 ─────────
  const rocks = [], rock = (x, z, s, sy = 0.8, solid = true, y = landY(x, z)) => { rocks.push({ x, y: y + s * sy * 0.26, z, rx: rr(-0.16, 0.16), ry: rr(0, TAU), rz: rr(-0.16, 0.16), sx: s * rr(0.92, 1.22), sy: s * sy, sz: s * rr(0.85, 1.08), c: tint('#969082', '#777a68', R()) }); if (solid) round(x, z, s * 0.95); };
  {
    const b = B[1];
    for (const [x, z, s] of [[-3.3, -8.8, 1], [3.1, -20.6, 0.85], [-4.2, -26.8, 0.9], [13.1, -13, 1.1], [-12.6, -17.6, 1.05], [2.9, -10.6, 0.7]]) { // 돌탑
      b.at(x, landY(x, z), z, rr(0, 3), s); let y = 0; for (let i = 0; i < 6; i++) { const r = 0.46 - i * 0.068; b.blob(rr(-0.04, 0.04), y + r * 0.34, rr(-0.04, 0.04), r, r * 0.42, r * 0.9, i % 2 ? STONE2 : STONE, 41 + i, i < 3 ? 1 : 0, i); y += r * 0.62; } round(x, z, 0.42 * s);
    }
    b.at(2.5, 0, -8.3).cyl(0.085, 0.07, 1.75, 0, 0, 0, WOOD, 6, 0, 0.04).box(1.36, 0.46, 0.06, 0.04, 1.36, 0.05, '#8a6238', 0, 0, 0.03).cyl(0.2, 0.17, 0.14, 0, 0, 0, STONE, 7); sign(ART.way, 2.54, 1.36, -8.215, 1.28, 0.41); round(2.5, -8.3, 0.12); // 길 알림판
    postLamp(b, 2.9, -13.6, -1); postLamp(b, -3.9, -18.3, 1); postLamp(b, 5.3, -31.2, -1); postLamp(b, -5.3, -31, 1); postLamp(b, 3.4, -23.6, -1);
    for (const [x, z, s, h] of [[17, -18.6, 1.25, 1.5], [17.4, -88.6, 0.95, 1.7], [-12.9, -9.4, 0.8, 0.9], [13.9, -15.4, 0.75, 0.8], [-13.4, -24.6, 0.9, 1], [3.6, -12, 0.5, 0.7], [12.6, -26.4, 0.7, 0.9], [-5.6, -27.6, 0.55, 0.8], [-2.9, -15.6, 0.42, 0.7], [18, -22.6, 0.8, 1.1], [-14.6, -60.2, 0.8, 0.9], [2.3, -50.2, 0.6, 0.8], [-14.6, -47.4, 0.75, 0.9], [14.6, -44.4, 0.7, 0.9], [11.2, -55, 0.7, 0.8], [0.4, -47.8, 0.55, 0.8], [20.4, -55.6, 0.9, 1], [11.4, -79.6, 0.5, 0.7], [-13.6, -90, 0.7, 0.8], [-3.6, -82.8, 0.4, 0.6]]) rock(x, z, s, h);
    // 문 1: 대나무 벽 사이의 나무문. 작은 기와지붕을 얹었어요
    b.at(0, 0, -35); for (const x of [-2.68, 2.68]) b.cyl(0.32, 0.27, 0.3, x, 0, 0, STONE, 8).cyl(0.18, 0.16, 3.2, x, 0.2, 0, RED, 8).box(0.7, 0.14, 0.24, x, 2.95, 0, WOOD2);
    b.box(6, 0.24, 0.26, 0, 3.05, 0, WOOD).box(5.4, 0.14, 0.18, 0, 2.7, 0, WOOD2); roof(b, { y: 3.2, ex: 3.6, ez: 0.95, rx: 3, rise: 0.62, lift: 0.3, step: 0.34, nv: 3 });
    b.box(2.06, 0.7, 0.07, 0, 2.66, 1.02, '#241a12').box(0.03, 0.2, 0.03, -0.8, 3.08, 1, ROPE).box(0.03, 0.2, 0.03, 0.8, 3.08, 1, ROPE); sign(ART.wood, 0, 2.66, -33.93, 1.96, 0.6); hang(-1.75, 3.02, -34.3, 1, 1); hang(1.75, 3.02, -34.3, 1, 1);
  }

  // ───────── 깊은 대숲 ─────────
  {
    const b = B[2];
    for (const [x, z, s] of [[-2.15, -39.5, 1], [2, -44, 1], [-12.7, -44.2, 0.95], [12.9, -42.6, 1], [-4.9, -59.6, 1], [1.1, -61.3, 1.05], [10.95, -61.2, 1.05], [19.9, -50.9, 0.9], [-1.1, -49.4, 0.95], [-13.9, -52.8, 0.9]]) stoneLamp(b, x, z, s);
    postLamp(b, 2.05, -37.6, -1); postLamp(b, -1.1, -45.8, -1); postLamp(b, 0.9, -57.3, 1); postLamp(b, 14.7, -58.7, -1); postLamp(b, 12.2, -51.3, 1);
    // 길가의 나무 장승
    b.at(-2.4, 0, -37.3, 0.18).cyl(0.23, 0.2, 2.15, 0, 0, 0, '#86623f', 8).cyl(0.31, 0.24, 0.26, 0, 2.12, 0, WOOD, 8).cyl(0.2, 0.15, 0.24, 0, 2.38, 0, WOOD, 8).blob(0, 1.46, 0.22, 0.075, 0.13, 0.1, '#a07850', 3, 0);
    for (const s of [-1, 1]) b.blob(s * 0.1, 1.66, 0.17, 0.068, 0.068, 0.06, '#efe4c8', 5, 0).box(0.045, 0.045, 0.03, s * 0.1, 1.66, 0.235, '#1c120e').box(0.15, 0.035, 0.05, s * 0.1, 1.78, 0.19, '#3a2418', 0, 0, s * -0.35); b.box(0.24, 0.05, 0.05, 0, 1.2, 0.2, RED).box(0.05, 0.7, 0.03, 0, 0.66, 0.215, '#3a2418'); round(-2.4, -37.3, 0.24);
    // 다리: 무지개처럼 살짝 굽은 널다리
    for (let i = 0; i < 18; i++) { const z = -63.24 - i * 0.272, s = (deckY(z - 0.05) - deckY(z + 0.05)) / 0.1; b.at(0, 0, 0).box(rr(3.36, 3.5), 0.07, 0.25, 6 + rr(-0.03, 0.03), deckY(z) - 0.03, z, i % 3 ? '#9a7048' : '#876040', rr(-0.012, 0.012), Math.atan(s), 0, 1.25); }
    for (const x of [4.28, 7.72]) {
      const P = [], Q = [], H = []; for (let i = 0; i <= 8; i++) { const z = -63.1 - (i / 8) * 4.9, y = deckY(z); P.push([x, y - 0.14, z]); Q.push([x, y + 0.86, z]); H.push([x, y + 0.48, z]); if (i % 2 === 0) b.box(0.11, 0.98, 0.11, x, y + 0.42, z, RED, 0, 0, 0, 1.15); }
      b.beam(P, 0.09, 0.1, WOOD).beam(Q, 0.055, 0.045, RED, 1.1).beam(H, 0.03, 0.03, RED, 1.05); b.cyl(0.16, 0.12, 0.2, x, -0.95, -65.5, STONE, 6).box(0.18, 1.2, 0.18, x, -0.4, -64.7, WOOD).box(0.18, 1.2, 0.18, x, -0.4, -66.4, WOOD);
    }
    for (const x of [4.05, 7.95]) { b.at(x, 0, -62.9).cyl(0.08, 0.06, 2.3, 0, 0, 0, WOOD, 6).beam([[0, 2.12, 0], [x < 6 ? 0.4 : -0.4, 2.2, 0]], 0.03, 0.03, WOOD); hang(x + (x < 6 ? 0.34 : -0.34), 2.17, -62.9, 0.9, 1); round(x, -62.9, 0.1); }
    b.at(0, 0, 0); for (const x of [4.3, 7.7]) b.box(0.2, 1.55, 0.2, x, 0.74, -67.72, WOOD).box(0.3, 0.08, 0.3, x, 1.55, -67.72, TILE); // 문 2의 밧줄 기둥
    for (let i = 0; i < 26; i++) { const x = rr(-21, 21), z = creekZ(x) + rr(-1.1, 1.1); if (Math.abs(x - 6) > 2) rock(x, z, rr(0.22, 0.5), 0.7, false, -0.62); }
  }

  // ───────── 산채 ─────────
  {
    const b = B[3], tent = '#8a4a36', tent2 = '#7a5a3c';
    const logs = (x0, z0, x1, z1) => { // 끝을 뾰족하게 깎은 통나무 울짱
      const L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / 0.4); b.at(0, 0, 0);
      for (let i = 0; i <= n; i++) { const x = lerp(x0, x1, i / n) + rr(-0.03, 0.03), z = lerp(z0, z1, i / n) + rr(-0.03, 0.03), h = rr(2.25, 2.75), r = rr(0.165, 0.2), c = i % 3 ? (i % 2 ? '#84603f' : '#75553a') : '#926c48', u = rr(-0.03, 0.03), v = rr(-0.03, 0.03); b.cyl(r, r * 0.94, h, x, 0, z, c, 5, u, v, 0, 1, false).cyl(r * 0.94, 0, 0.42, x - v * h, h - 0.01, z + u * h, '#b08a5c', 5, 0, 0, 0, 1, false); }
      const ox = z1 === z0 ? 0 : x0 > 0 ? -0.19 : 0.19, oz = z1 === z0 ? 0.19 : 0; for (const y of [0.85, 1.85]) b.beam([[x0 + ox, y, z0 + oz], [(x0 + x1) / 2 + ox, y + 0.05, (z0 + z1) / 2 + oz], [x1 + ox, y, z1 + oz]], 0.035, 0.045, ROPE);
    };
    logs(3.75, -69.6, -19.5, -69.6); logs(8.25, -69.6, 19.5, -69.6); logs(-19.5, -70, -19.5, -99.5); logs(19.5, -70, 19.5, -99.5); block(-19.8, 3.9, -69.8, -69.4); block(8.1, 19.8, -69.8, -69.4); block(-19.8, -19.2, -100, -69.4); block(19.2, 19.8, -100, -69.4);
    // 산채 문기둥과 가면 간판
    b.at(6, 0, -69.6); for (const x of [-1.95, 1.95]) b.cyl(0.22, 0.18, 3.7, x, 0, 0, '#6b4a33', 8).box(0.46, 0.1, 0.46, x, 3.7, 0, TILE); b.box(5, 0.24, 0.24, 0, 3.3, 0, WOOD).box(4.5, 0.12, 0.16, 0, 2.95, 0, WOOD2).box(1.12, 1.12, 0.08, 0, 3.2, 0.17, '#241812', 0, 0, Math.PI / 4); sign(ART.plaque, 6, 3.2, -69.37, 0.78, 0.78);
    cloth(ART.cloth, 4.95, 2.89, -69.5, 0.5, 0.8, 0, { ny: 3, c: '#c2442f' }); cloth(ART.cloth, 7.05, 2.89, -69.5, 0.5, 0.8, 0, { ny: 3, c: '#c2442f' }); round(4.05, -69.6, 0.2); round(7.95, -69.6, 0.2);
    // 망루 둘
    for (const [x, z] of [[1.7, -71.6], [10.4, -71.6]]) {
      b.at(x, 0, z); for (const u of [-1, 1]) for (const v of [-1, 1]) b.beam([[u * 0.95, 0, v * 0.95], [u * 0.72, 3.35, v * 0.72]], 0.085, 0.085, WOOD);
      for (const y of [0.9, 2.1]) { const r = 0.95 - y * 0.068; for (const s of [-1, 1]) b.box(r * 2, 0.07, 0.06, 0, y, s * r, WOOD2).box(0.06, 0.07, r * 2, s * r, y, 0, WOOD2); } b.beam([[-0.9, 0.9, 0.9], [0.8, 2.1, 0.82]], 0.03, 0.035, WOOD2).beam([[0.9, 0.9, 0.9], [-0.8, 2.1, 0.82]], 0.03, 0.035, WOOD2);
      b.box(2.1, 0.12, 2.1, 0, 3.4, 0, WOOD2); for (const s of [-1, 1]) { b.box(2.1, 0.07, 0.07, 0, 4.12, s * 1, WOOD).box(0.07, 0.07, 2.1, s * 1, 4.12, 0, WOOD).box(2.06, 0.42, 0.04, 0, 3.72, s * 1, '#a08256').box(0.04, 0.42, 2.06, s * 1, 3.72, 0, '#a08256'); for (const u of [-1, 1]) b.box(0.1, 1.75, 0.1, s * 0.98, 4.3, u * 0.98, WOOD); }
      roof(b, { y: 5.1, ex: 1.5, ez: 1.5, rx: 0, rise: 1.05, lift: 0.12, c: '#8d7547', c2: '#a88d5a', c3: '#7a6440', step: 0.3, nv: 3 }); for (let i = 0; i < 8; i++) b.box(0.5, 0.05, 0.05, 0, 0.35 + i * 0.4, 1.06 - i * 0.032, STRAW);
      sign(ART.plaque, x, 3.74, z + 1.035, 0.5, 0.5); hang(x, 5, z + 0.7, 1, 1); round(x, z, 1.15);
    }
    // 천막 셋
    for (const [x, z, ry, w, l, h, c] of [[-14.6, -74.8, 0.9, 3.2, 3.6, 2.5, tent], [-15.6, -80.6, 1.35, 3, 3.4, 2.4, tent2], [14.9, -76.6, -0.95, 3.2, 3.6, 2.5, tent]]) {
      b.at(x, 0, z, ry); const cut = (t) => { const v = (t - 0.5) * l, y = h - 0.16 * Math.sin(Math.PI * t); return [[-w / 2, 0, v], [-w * 0.22, y * 0.52, v], [0, y, v], [w * 0.22, y * 0.52, v], [w / 2, 0, v]]; };
      for (let i = 0; i < 4; i++) { const A = cut(i / 4), C = cut((i + 1) / 4); for (let j = 0; j < 4; j++) b.quad(A[j], C[j], C[j + 1], A[j + 1], i % 2 ? c : '#b59a6e', [j < 2 ? -1 : 1, 0.5, 0], j === 1 || j === 2 ? 1.06 : 0.95); }
      for (const s of [0, 1]) { const A = cut(s), f = [0, 0, s ? 1 : -1], m = [0, 0, A[0][2]]; for (let j = 0; j < 4; j++) b.tri(m, A[j], A[j + 1], c, f, 0.78); const v = A[0][2] + (s ? 0.02 : -0.02); if (s) b.tri([-w * 0.17, 0, v], [w * 0.17, 0, v], [0, h * 0.62, v], '#241812', f); for (const d of [-1, 1]) b.beam([[d * (w / 2 + 0.08), 0, v], [-d * 0.2, h + 0.34, v]], 0.04, 0.04, WOOD); }
      round(x, z, w * 0.55);
    }
    // 큰 모닥불과 둘러앉는 통나무
    b.at(-1.4, 0, -80.2); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; b.blob(Math.sin(a) * 0.98, 0.1, Math.cos(a) * 0.98, 0.25, 0.2, 0.22, i % 2 ? STONE : '#6f6a5e', 60 + i, 0, a); } for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.2; b.beam([[Math.sin(a) * 0.72, 0.04, Math.cos(a) * 0.72], [Math.sin(a + 0.4) * -0.12, 0.86, Math.cos(a + 0.4) * -0.12]], 0.075, 0.075, i % 2 ? '#4a3326' : '#5c3d2b'); }
    b.cyl(0.62, 0.5, 0.06, 0, 0, 0, '#c4562a', 9); for (const [x, z, a] of [[2, 0.9, 0.5], [-1.8, 1.1, -0.5], [0.3, -2, 1.5]]) b.cyl(0.2, 0.2, 1.3, x - Math.sin(a) * 0.65, 0.2, z - Math.cos(a) * 0.65, '#84603f', 7, Math.PI / 2, 0, a);
    flame(-1.4, 0.12, -80.2, 1.75, 1); for (const [x, z, s] of [[-0.3, 0.12, 1.15], [0.32, 0.05, 1.2], [0.05, -0.32, 1.1], [0.02, 0.34, 0.95]]) flame(-1.4 + x, 0.1, -80.2 + z, s, -1); for (let i = 0; i < 4; i++) puff(6, -1.4, 1.9, -80.2, 1.3, '#ffffff', 0.16); round(-1.4, -80.2, 1.25);
    // 횃불, 화로
    const torch = (x, z, h = 1.75) => { b.at(x, 0, z).cyl(0.06, 0.05, h, 0, 0, 0, WOOD, 6).cyl(0.06, 0.14, 0.2, 0, h - 0.04, 0, IRON, 7).cyl(0.12, 0.1, 0.06, 0, h + 0.14, 0, '#d8662c', 6); flame(x, h + 0.14, z, 0.62); round(x, z, 0.12); };
    for (const [x, z] of [[3.55, -70.9], [8.45, -70.9], [-14.1, -82.9], [14.1, -82.3], [-5.2, -92.9], [4.9, -92.9], [-1.4, -73.4]]) torch(x, z);
    for (const x of [-2.5, 2.5]) { b.at(x, 0, -93); for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; b.beam([[Math.sin(a) * 0.4, 0, Math.cos(a) * 0.4], [Math.sin(a) * 0.16, 0.74, Math.cos(a) * 0.16]], 0.035, 0.035, IRON); } b.cyl(0.26, 0.44, 0.28, 0, 0.7, 0, '#4a4648', 9).cyl(0.36, 0.3, 0.06, 0, 0.95, 0, '#e0682c', 8); flame(x, 0.96, -93, 1.05); flame(x + 0.14, 0.96, -92.92, 0.7, -1); round(x, -93, 0.42); }
    // 큰북
    b.at(6.9, 0, -92.7, -0.35); for (const s of [-1, 1]) b.beam([[s * 0.95, 0, 0.3], [s * 0.62, 1.05, 0]], 0.06, 0.06, WOOD).beam([[s * 0.95, 0, -0.3], [s * 0.62, 1.05, 0]], 0.06, 0.06, WOOD); b.box(1.7, 0.1, 0.1, 0, 0.62, 0, WOOD).cyl(0.72, 0.8, 0.36, 0, 1.45, -0.36, RED, 14, Math.PI / 2).cyl(0.8, 0.72, 0.36, 0, 1.45, 0, RED, 14, Math.PI / 2);
    { const n = 14, r = ART.drum, f = (i) => { const u = Math.sin((i / n) * TAU), v = Math.cos((i / n) * TAU); return [u * 0.72, 1.45 + v * 0.72, 0.366, (r[0] + (0.5 + u * 0.49) * r[2]) / 1024, 1 - (r[1] + (0.5 - v * 0.49) * r[3]) / 512, 0]; }, m = [0, 1.45, 0.366, (r[0] + r[2] / 2) / 1024, 1 - (r[1] + r[3] / 2) / 512, 0]; art.at(6.9, 0, -92.7, -0.35); for (let i = 0; i < n; i++) art.tri(m, f(i + 1), f(i), '#ffffff', SIDE[0]); } round(6.9, -92.7, 0.9);
    // 가면 깃발
    for (const [x, z, h, ry, s] of [[-1.7, -72.1, 4.3, 0.1, 1], [12.7, -72.6, 4.1, -0.12, 1], [-12.7, -78, 4, 0.25, 0.95], [13.7, -80.4, 4, -0.2, 0.95], [-6.6, -93.4, 5, 0.08, 1.25], [9.3, -93.2, 5, -0.1, 1.25]]) {
      b.at(x, 0, z, ry).cyl(0.17, 0.14, 0.22, 0, 0, 0, STONE, 7).cyl(0.06, 0.045, h, 0, 0, 0, WOOD, 6).beam([[-0.62 * s, h - 0.24, 0], [0.62 * s, h - 0.24, 0]], 0.03, 0.03, WOOD).cyl(0.09, 0.0, 0.3, 0, h, 0, '#d9a94e', 6); cloth(ART.mask, x + Math.sin(ry) * 0.06, h - 0.26, z + Math.cos(ry) * 0.06, 1.08 * s, 1.58 * s, ry, { ny: 7 }); round(x, z, 0.12);
    }
    // 큰 집(귀면방)
    b.at(0, 0, -97).box(14.4, 0.5, 6.2, 0, 0.25, 0.3, '#7d776a').box(14.7, 0.1, 6.5, 0, 0.46, 0.3, STONE).box(3.6, 0.26, 0.6, 0, 0.13, 3.7, STONE); b.box(13, 3, 4.6, 0, 2, -0.4, '#6f4a35').box(13.06, 0.5, 4.66, 0, 0.75, -0.4, '#54362a').box(13.1, 0.2, 4.7, 0, 3.3, -0.4, WOOD);
    for (const x of [-6.2, -3.8, -1.55, 1.55, 3.8, 6.2]) b.cyl(0.26, 0.22, 0.16, x, 0.5, 2.75, STONE, 8).cyl(0.19, 0.165, 2.95, x, 0.5, 2.75, RED, 8).box(0.66, 0.15, 0.24, x, 3.3, 2.75, WOOD2).box(0.18, 2.9, 0.1, x, 2, 1.93, WOOD);
    b.box(13.2, 0.24, 0.24, 0, 3.46, 2.75, WOOD); roof(b, { y: 3.55, z: 0.3, ex: 7.7, ez: 3.9, rx: 4.6, rise: 1.85, lift: 0.7, step: 0.42 });
    pane(-0.72, 1.72, -95.06, 1.42, 2.3, 0, DOOR); pane(0.72, 1.72, -95.06, 1.42, 2.3, 0, DOOR); pane(-2.68, 1.9, -95.06, 1.7, 1.3, 0, PANE); pane(2.68, 1.9, -95.06, 1.7, 1.3, 0, GUEST); pane(-5, 1.9, -95.06, 1.7, 1.3, 0, PANE); pane(5, 1.9, -95.06, 1.7, 1.3, 0, PANE);
    b.box(2.86, 1.02, 0.09, 0, 2.92, 4.3, '#1c130e').box(0.04, 0.2, 0.04, -1.1, 3.48, 4.26, ROPE).box(0.04, 0.2, 0.04, 1.1, 3.48, 4.26, ROPE); sign(ART.ghost, 0, 2.92, -92.64, 2.64, 0.88); for (const x of [-5, -2.7, 2.7, 5]) hang(x, 3.46, -92.9, 1.25, Math.abs(x) < 3 ? 1 : 0); for (const x of [-5, -2.68, 0, 2.68, 5]) puff(0, x, 1.9, -94.8, 1.7, '#ffb35c', 0.24); puff(1, 0, 0.58, -94, 3, '#ffa850', 0.26); block(-7.4, 7.4, -100.2, -93.35);
    // 궤짝, 나무통, 창을 꽂은 틀
    for (const [x, z, s, ry] of [[-11.9, -71.4, 0.8, 0.2], [-12.7, -71.7, 0.62, -0.3], [16.6, -72.2, 0.85, 0.4], [16.8, -80.2, 0.75, 0.1], [-17.4, -77.6, 0.8, 0.5], [-10.6, -91.4, 0.8, -0.2]]) { b.at(x, 0, z, ry).box(s, s, s, 0, s / 2, 0, '#8d6642').box(s + 0.04, 0.08, s + 0.04, 0, s * 0.16, 0, WOOD).box(s + 0.04, 0.08, s + 0.04, 0, s * 0.86, 0, WOOD); round(x, z, s * 0.62); }
    for (const [x, z] of [[-13.6, -71.5], [17.6, -73.4], [-17.8, -83.6], [-11.7, -91.9], [16.9, -85]]) { b.at(x, 0, z).cyl(0.3, 0.36, 0.42, 0, 0, 0, '#84603f', 9, 0, 0, 0, 1, false).cyl(0.36, 0.3, 0.42, 0, 0.42, 0, '#8d6642', 9).cyl(0.375, 0.375, 0.06, 0, 0.36, 0, IRON, 9); round(x, z, 0.36); }
    b.at(-15.9, 0, -88.2, 1.2); for (const s of [-1, 1]) b.box(0.1, 1.2, 0.1, s * 0.9, 0.6, 0, WOOD); b.box(1.9, 0.08, 0.08, 0, 1.1, 0, WOOD2).box(1.9, 0.08, 0.08, 0, 0.45, 0, WOOD2); for (let i = 0; i < 5; i++) b.cyl(0.025, 0.02, 2.2, -0.66 + i * 0.33, 0, 0.16, STRAW, 5, -0.12, rr(-0.05, 0.05)).cyl(0.055, 0, 0.3, -0.66 + i * 0.33, 2.16, -0.1, '#8d949a', 4); round(-15.9, -88.2, 0.8);
  }

  // ───────── 움직이는 문 셋 ─────────
  const part = (b, x, y, z) => { const m = new THREE.Mesh(b.bake(), M.still); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; root.add(m); return m; };
  const gates = [[-2.6, 2.6, -6.7, -5.3], [-3.2, 3.2, -35.9, -34.3], [4, 8, -68.4, -67]].map(([x0, x1, z0, z1]) => ({ x0, x1, z0, z1, open: false, t: 0, move: null }));
  { // 문 0: 붉은 띠 차단봉. 돌추가 달려 번쩍 들려요
    const b = new Bag({ ao: 0 }); for (let i = 0; i < 11; i++) b.cyl(0.075, 0.075, 0.4, i * 0.4, 0, 0, i % 2 ? '#e9dcbc' : '#b23f2c', 8, 0, -Math.PI / 2, 0, 1, i === 10);
    b.cyl(0.06, 0.06, 0.7, 0, 0, 0, WOOD, 6, 0, Math.PI / 2).box(0.42, 0.44, 0.4, -0.52, -0.16, 0, STONE2).box(0.06, 0.5, 0.44, -0.52, -0.14, 0, ROPE).box(0.16, 0.16, 0.3, 0, 0, 0, IRON);
    const m = part(b, -2.15, 1.08, -5.8); gates[0].move = (t) => { m.rotation.z = 1.25 * ease.back(t); };
  }
  { // 문 1: 두 짝 나무문이 북쪽으로 활짝 열려요
    const leaf = (d) => { const b = new Bag({ ao: 0.2 }); for (let i = 0; i < 5; i++) b.box(0.465, 2.5, 0.08, d * (0.24 + i * 0.478), 1.33, 0, i % 2 ? '#8a6040' : '#7a5338'); for (const y of [0.42, 2.2]) { b.box(2.36, 0.17, 0.13, d * 1.2, y, 0, WOOD); for (let i = 0; i < 5; i++) b.box(0.07, 0.07, 0.17, d * (0.24 + i * 0.478), y, 0, IRON); } b.box(0.09, 0.26, 0.18, d * 2.2, 1.3, 0, '#c99a45'); return part(b, -d * 2.4, 0, -35); };
    const a = leaf(1), c = leaf(-1); gates[1].move = (t) => { const k = 1.75 * ease.inOut2(t); a.rotation.y = k; c.rotation.y = -k; };
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) B[1].at(0, 0, 0).cyl(0.085, 0.075, rr(2.2, 2.6), s * (2.98 + i * 0.17), 0, -35 + rr(-0.03, 0.03), i % 2 ? '#8b9a58' : '#7c8c50', 6, 0, rr(-0.02, 0.02)); // 문 옆 대울타리
  }
  { // 문 2: 다리 끝을 막은 밧줄이 두 가닥으로 풀려 떨어져요
    const half = (d) => { const b = new Bag({ ao: 0 }); b.beam([[0, 0, 0], [d * 0.6, -0.13, 0], [d * 1.2, -0.19, 0], [d * 1.66, -0.2, 0, 1.5]], 0.034, 0.034, ROPE); for (let i = 0; i < 4; i++) b.box(0.08, 0.3 - 0.03 * (i % 2), 0.015, d * (0.34 + i * 0.4), -0.24 - 0.03 * i, 0.02, i % 2 ? '#e9dcbc' : '#c2442f'); return part(b, 6 - d * 1.68, 1.36, -67.72); };
    const a = half(1), c = half(-1); gates[2].move = (t) => { const k = 1.45 * (1 - Math.cos(t * Math.PI * 1.5) * Math.exp(-3 * t)); a.rotation.z = -k; c.rotation.z = k; };
  }

  // ───────── 풀, 들꽃, 소나무 ─────────
  const tufts = [], tuft = (x, z, s, tall, a, b) => tufts.push({ x, y: landY(x, z) - 0.02, z, ry: rr(0, TAU), sx: s, sy: s * tall, sz: s, c: tint(a, b, R()) });
  for (let gz = 12.3; gz > -69; gz -= 1.02) for (let gx = -21.4; gx < 21.5; gx += 1.02) {
    const x = gx + rr(-0.5, 0.5), z = gz + rr(-0.5, 0.5), d = sd(x, z), k = zoneAt(z), n = vn(x * 0.5 + 40, z * 0.5);
    let p = k === 0 ? (d > 0.4 ? 0.08 + 0.5 * smooth(0.55, 0.8, n) + (Math.abs(x) > 13.6 || z > 11 || z < -5.1 ? 0.42 : 0) : 0) : k === 1 ? (d > 0.1 ? 0.3 + 0.62 * n : d > -0.6 ? 0.14 : 0.012) : d > 0.2 ? 0.14 + 0.36 * n : 0.01;
    if (low) p *= 0.6; if (R() > p || Math.abs(z - creekZ(x)) < 1.9 || hit(x, z, -0.2)) continue;
    for (let i = k === 1 && d > 0 ? (R() < 0.55 ? 3 : 2) : 1; i > 0; i--) tuft(x + (i > 1 ? rr(-0.4, 0.4) : 0), z + (i > 1 ? rr(-0.4, 0.4) : 0), rr(0.8, 1.3) * (d < 0 ? 0.62 : 1 + 0.45 * smooth(1.5, 4, d)), rr(0.85, 1.25), k === 2 ? '#5d7a45' : '#7d9150', k === 2 ? '#7f9152' : R() < 0.3 ? '#c0ad68' : '#96a55a');
  }
  for (let i = 0; i < 110; i++) { const x = rr(-20, 20), z = creekZ(x) + (R() < 0.5 ? -1 : 1) * rr(1.5, 2.3); if (Math.abs(x - 6) > 2.5) tuft(x, z, rr(1, 1.4), rr(1.5, 2.3), '#8d9c5a', '#b9b173'); } // 개울가 갈대
  for (let i = 0; i < 170; i++) { const x = rr(-19, 19), z = rr(-70.2, -93), d = sd(x, z); if (d > 0.5 && (Math.abs(x) > 15.8 || z > -71.4 || R() < 0.3) && !hit(x, z, -0.2)) tuft(x, z, rr(0.7, 1.15), 1, '#8b8a52', '#a89c60'); }
  for (let i = 0; i < 150; i++) { // 들꽃
    const x = rr(-19, 19), z = rr(-7, -33.5), d = sd(x, z); if (d < 0.15 || d > 5 || hit(x, z)) continue;
    const y = landY(x, z) + rr(0.2, 0.36), s = rr(0.06, 0.09), a = rr(0, TAU), c = ['#f2e8cc', '#ecc25a', '#d98a6a', '#c9b3d6'][Math.floor(R() * 4)], f = (k) => [Math.sin(a + k) * s, 0, Math.cos(a + k) * s];
    B[1].at(x, y, z); B[1].ao = 0; B[1].tri(f(0), f(2.1), f(4.2), c, UP).tri(f(1.05), f(3.15), f(5.25), c, UP, 0.9); B[1].ao = 0.28;
  }
  const pines = [];
  for (const [x, z, s] of [[-13.9, -14.6, 1.15], [14.4, -11, 1.05], [13.4, -29, 1.05], [-13.8, -27.8, 1.1], [4.3, -10.2, 0.9], [-5.4, -8, 0.8], [17.9, 2.6, 1.1], [-17.8, 6.4, 1.15], [18.4, 10.4, 0.9], [-17.6, -3.4, 1.05], [-21.8, -74.6, 1.2], [22, -81, 1.25], [-21.9, -90, 1.2], [21.6, -96, 1.2], [-11.4, -101.8, 1.05], [12.2, -102, 1], [-16.4, -103, 1.2], [17, -103.5, 1.25], [-8.4, 19.5, 0.5], [9.4, 22, 0.6]]) {
    const k = Math.min(s, tallest(x, z) / 5); if (k < 0.4) continue; const w = k * rr(0.95, 1.12); pines.push({ x, y: landY(x, z) - 0.05, z, ry: rr(0, TAU), sx: w, sy: k, sz: w, c: tint('#ffffff', '#cfd8a4', R()) }); round(x, z, 0.24 * k);
  }

  // ───────── 대나무 ─────────
  const stalks = [], leaves = [];
  const bamboo = (x, z, h0, h1, gap = 0.55) => {
    if ((low && R() < 0.35) || away(x, z) < gap || Math.abs(z - creekZ(x)) < 1.9 || hit(x, z, -0.12) || nearProp(x, z, 0.8)) return;
    const h = Math.min(rr(h0, h1), tallest(x, z)); if (h < 1.4) return;
    const r = rr(0.075, 0.125) * (0.5 + 0.5 * Math.min(1, h / 8)), c = tint('#5f8a4c', '#93b365', R()); if (R() < 0.12) c.lerp(col('#bfae62'), 0.55);
    stalks.push({ x, y: landY(x, z) - 0.06, z, rx: rr(-0.055, 0.055), ry: rr(0, TAU), rz: rr(-0.055, 0.055), sx: r, sy: h, sz: r, c });
  };
  for (let gz = -37.2; gz > -63.4; gz -= 1.22) for (let gx = -23.4; gx < 23.5; gx += 1.22) { const x = gx + rr(-0.5, 0.5), z = gz + rr(-0.5, 0.5); if (sd(x, z) < 3.4 || R() > 0.32) bamboo(x, z, 6.4, 10.4); }
  for (const z of [-35.35, -36, -36.65]) for (let x = z > -36.1 ? 4 : 3.1; x < 24; x += 0.68) for (const s of [-1, 1]) bamboo(s * (x + rr(-0.16, 0.16)), z + rr(-0.16, 0.16), 6, 9.4, 0.4); // 문 1 옆의 빽빽한 벽
  for (const [x, z, n] of [[-15, -9.8, 7], [16.4, -8.8, 7], [-15.8, -20.4, 8], [-15.2, -30.4, 8], [15, -31.2, 8], [18, -14, 7], [-18.6, -14.6, 6], [19, -27, 7], [10.6, -32, 6], [-9.6, -32.4, 7], [-17.6, -49.1, 9], [12.2, -12, 4]]) for (let i = 0; i < n; i++) { const a = rr(0, TAU), r = Math.sqrt(R()) * 1.6; bamboo(x + Math.sin(a) * r, z + Math.cos(a) * r * 0.8, 5.2, 8.8, 0.65); }
  for (let z = 11; z > -101; z -= 2.1) for (const s of [-1, 1]) for (let i = 0; i < 2; i++) bamboo(s * rr(z > -6 ? 16.8 : 20.6, 27), z + rr(-1, 1), 6, 10, 1); // 동서 끝
  for (let i = 0; i < 44; i++) bamboo((R() < 0.5 ? -1 : 1) * rr(13.5, 27), rr(-101.5, -110), 7, 10.5, 1);
  for (let i = 0; i < 46; i++) bamboo((R() < 0.5 ? -1 : 1) * rr(3.4, 21), rr(15, 32), 3, 6.5, 1);
  for (const s of stalks) {
    if (sd(s.x, s.z) < 3) round(s.x, s.z, 0.1);
    _q.setFromEuler(_e.set(s.rx, s.ry, s.rz)); _m.compose(_v.set(s.x, s.y, s.z), _q, _s.set(s.sx, s.sy, s.sz));
    const young = s.sy < 3.2, n = young ? 3 : low ? 4 : R() < 0.4 ? 6 : 5, big = clamp(s.sy / 8, 0.5, 1.08), warm = R();
    for (let i = 0; i < n; i++) {
      const f = lerp(young ? 0.36 : 0.46, 1, (i + rr(0, 0.6)) / n), a = rr(0, TAU), k = big * rr(0.86, 1.28); _w.set(BEND * f * f, f, 0).applyMatrix4(_m);
      leaves.push({ x: _w.x + Math.sin(a) * 0.2, y: _w.y, z: _w.z + Math.cos(a) * 0.2, rx: rr(-0.2, 0.2), ry: a, rz: rr(-0.2, 0.2), sx: k, sy: k, sz: k, c: new THREE.Color(rr(0.78, 1.08) + warm * 0.12, rr(0.84, 1.06), rr(0.66, 0.92)), ox: s.x, oz: s.z });
    }
  }
  block(-24, -3.35, -35.85, -34.75); block(3.35, 24, -35.85, -34.75);

  // ───────── 땅 ─────────
  const earth = new Bag({ ao: 0 }), paint = new Bag({ ao: 0 });
  const soil = (x, z, d, y) => { // 그 자리의 흙과 풀 색
    const n = vn(x * 0.35 + 3, z * 0.35), k = zoneAt(z), green = smooth(0.1, 3, d + (n - 0.5) * 2.2);
    if (k === 0 && offBox(x, z, -15.2, 15.2, -6, 12.6) < 0) _c.copy(col('#93865f')).lerp(col('#7f7351'), n).lerp(col('#7b7c4b'), 0.55 * smooth(1.2, 4, d) * (0.4 + 0.6 * vn(x * 0.6, z * 0.6 + 9)));
    else if (k < 2) _c.copy(col('#857b54')).lerp(col('#71804a'), green).lerp(col('#8f9455'), n * green * 0.6);
    else if (k === 2 || Math.abs(x) > 19.8 || z < -100) _c.copy(col('#73694a')).lerp(col('#566842'), green).lerp(col('#7d6f48'), n * 0.42);
    else _c.copy(col('#8f8260')).lerp(col('#76694c'), n).lerp(col('#6f6a48'), 0.4 * smooth(2, 5, d));
    if (y > 2) _c.lerp(col('#7c7868'), 0.6 * smooth(2, 5, y)); if (y < -0.15) _c.copy(col('#565c4e')).lerp(col('#767a6b'), n);
    return _c;
  };
  {
    const xs = [], zs = []; for (let x = -56; x < 57; x += x > -28 && x < 26.5 ? 1.65 : 3.4) xs.push(x); for (let z = 46; z > -136; z -= z > 16 || z < -103 ? 3.4 : z < -62 && z > -69 ? 0.8 : 1.65) zs.push(z);
    const P = xs.map((x) => zs.map((z) => { const f = Math.abs(x) < 50 ? 0.46 : 0, u = x + rr(-f, f), v = z + rr(-f, f) * (z < -61 && z > -70 ? 0.25 : 1); return [u, landY(u, v), v]; }));
    for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < zs.length; j++) {
      const a = P[i][j], b = P[i + 1][j], c = P[i + 1][j + 1], d = P[i][j + 1];
      for (const [p, q, r] of R() < 0.5 ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]]) { const x = (p[0] + q[0] + r[0]) / 3, z = (p[2] + q[2] + r[2]) / 3; earth.tri(p, q, r, soil(x, z, away(x, z), (p[1] + q[1] + r[1]) / 3), UP, 0.94 + 0.12 * R(), 0.14); }
    }
  }
  { // 길과 빈 터 칠하기: 어두운 가장자리, 밝은 흙, 많이 밟혀 더 밝은 가운데 차례로 겹쳐요
    const DY = 0.004, TONE = [['#7d7350', '#736c49', '#5f5a3e', '#7a6c4d'], ['#a39267', '#9c8b62', '#857854', '#9b8961'], ['#b5a376', '#ad9b70', '#968861', '#ab996e']];
    const trace = (p) => { // 꺾은선을 부드럽게 이어요
      const n = p.length / 2, at = (i) => { const k = clamp(i, 0, n - 1) * 2; return [p[k], p[k + 1]]; }, out = [];
      for (let i = 0; i < n - 1; i++) { const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), m = Math.max(2, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / 0.95)); for (let j = 0; j < m; j++) { const t = j / m, f = (k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t); out.push([f(0), f(1)]); } }
      out.push(at(n - 1)); return out;
    };
    const strip = (pts, half, wob, layer, id) => {
      let old = null; for (let i = 0; i < pts.length; i++) {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], p = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l;
        const h0 = half + wob * (vn(i * 0.7 + id * 9, 3) * 2 - 1), h1 = half + wob * (vn(i * 0.7 + id * 9, 40) * 2 - 1), now = [[p[0] - tz * h0, DY, p[1] + tx * h0], [p[0] + tz * h1, DY, p[1] - tx * h1]];
        if (old && Math.abs(p[1] - creekZ(p[0])) > 2.7) paint.quad(old[0], now[0], now[1], old[1], TONE[layer][zoneAt(p[1])], UP, 0.96 + 0.08 * R()); old = now;
      }
    };
    const blot = (x, z, r, wob, color, id, k = 1) => { const n = Math.max(8, Math.round(r * 4.4)), P = []; for (let i = 0; i < n; i++) { const a = (i / n) * TAU, q = r * (1 + wob * (vn(i * 0.9 + id * 7.3, id + 0.5) * 2 - 1)); P.push([x + Math.sin(a) * q, DY, z + Math.cos(a) * q]); } for (let i = 0; i < n; i++) paint.tri([x, DY, z], P[i], P[(i + 1) % n], color, UP, k * (0.97 + 0.06 * R())); };
    const lines = PATHS.map(([w, ...p]) => [w, trace(p)]); lines.push([3.4, trace([0, 9, 0, 15, 0.4, 23, -0.4, 33, 0, 45])]);
    for (let l = 0; l < 3; l++) {
      lines.forEach(([w, pts], i) => { strip(pts, [w / 2 + 0.5, w / 2 + 0.06, w * 0.24][l], [0.34, 0.2, 0.3][l], l, i); if (l < 2) for (const p of [pts[0], pts[pts.length - 1]]) if (p[1] < 12) blot(p[0], p[1], w / 2 + (l ? 0.04 : 0.46), 0.08, TONE[l][zoneAt(p[1])], i); });
      CLEAR.forEach(([x, z, r], i) => blot(x, z, [r + 0.44, r, r * 0.6][l], [0.1, 0.06, 0.2][l], TONE[l][zoneAt(z)], i + 30));
    }
    for (let i = 0; i < 90; i++) { const x = rr(-19, 19), z = rr(9, -92), r = rr(0.3, 0.85); if (sd(x, z) < -r * 0.7 && Math.abs(z - creekZ(x)) > 3.4) blot(x, z, r, 0.24, TONE[R() < 0.5 ? 1 : 2][zoneAt(z)], i, R() < 0.5 ? 0.9 : 1.05); } // 얼룩
    for (let i = 0; i < (low ? 260 : 460); i++) { // 떨어진 댓잎과 단풍잎
      const x = rr(-20, 20), z = rr(11, -92), k = zoneAt(z); if (sd(x, z) > 0.7 || (k !== 2 && R() < 0.62) || Math.abs(z - creekZ(x)) < 3) continue;
      const a = rr(0, TAU), l = rr(0.08, 0.15), w = l * 0.3, u = Math.sin(a), v = Math.cos(a), y = DY + 0.004; paint.quad([x - u * l, y, z - v * l], [x + v * w, y, z - u * w], [x + u * l, y, z + v * l], [x - v * w, y, z + u * w], ['#b3a75a', '#8b9850', '#b98a48', '#6f8246'][Math.floor(R() * 4)], UP, 1);
    }
  }
  // 납작돌: 마당 돌길, 객잔 앞, 앞길, 대숲 드문드문
  for (let z = 9.2; z > -5.2; z -= 0.86) { slab(B[0], -0.44 + rr(-0.1, 0.1), z + rr(-0.1, 0.1), rr(0.36, 0.45), STONE2); slab(B[0], 0.46 + rr(-0.1, 0.1), z - 0.4 + rr(-0.1, 0.1), rr(0.36, 0.45), STONE); }
  for (let i = 0; i < 9; i++) slab(B[0], lerp(-1.3, -8.2, i / 8) + rr(-0.1, 0.1), lerp(5.8, 6.1, i / 8) + Math.sin(i * 0.8) * 0.3 + 0.5, rr(0.32, 0.42), i % 2 ? STONE : STONE2);
  { const p = PATHS[4]; for (let i = 1; i + 3 < p.length; i += 2) { const L = Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]); for (let s = 0; s < L; s += 0.92) if (R() < 0.8) slab(B[1], lerp(p[i], p[i + 2], s / L) + rr(-0.55, 0.55), lerp(p[i + 1], p[i + 3], s / L), rr(0.26, 0.42), R() < 0.5 ? STONE : STONE2); } }
  { const p = PATHS[10]; for (let i = 1; i + 3 < p.length; i += 2) { const L = Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]); for (let s = 0.4; s < L; s += 1.25) { const z = lerp(p[i + 1], p[i + 3], s / L); if (R() < 0.62 && z > -62.6) slab(B[2], lerp(p[i], p[i + 2], s / L) + rr(-0.5, 0.5), z, rr(0.24, 0.38), '#8a8873'); } } }
  // 동서 끝 비탈의 바위 절벽
  for (let z = 9; z > -106; z -= rr(3.6, 5.4)) for (const s of [-1, 1]) { const x = s * rr(22, 27), h = rr(2, 4.4); if (Math.abs(z - creekZ(x)) < 4) continue; const b = B[zoneAt(z)]; b.at(x, landY(x, z) - 0.6, z, rr(0, 3)); b.ao = 0; b.blob(0, h * 0.35, 0, rr(1.9, 3), h, rr(1.9, 2.8), R() < 0.5 ? '#7d796a' : '#8a8472', Math.round(z * -3) + (s > 0 ? 500 : 0), 1, 0, 0.42); b.ao = 0.28; }
  for (let i = 0; i < 90; i++) { const x = rr(-20.5, 20.5), z = rr(-7.5, -99), s = rr(0.22, 0.6); if (sd(x, z) > s + 0.55 && !hit(x, z, 0.4) && !nearProp(x, z, 1.2) && Math.abs(z - creekZ(x)) > 2.4) rock(x, z, s, rr(0.6, 0.95)); }
  // 개울물
  const pond = new Bag({ ao: 0 }); for (let x = -52; x < 52; x += 1.6) { const a = creekZ(x), b = creekZ(x + 1.6), y = -0.38; for (let i = 0; i < 4; i++) pond.quad([x, y, a - 2.3 + i * 1.15], [x + 1.6, y, b - 2.3 + i * 1.15], [x + 1.6, y, b - 1.15 + i * 1.15], [x, y, a - 1.15 + i * 1.15], i === 1 || i === 2 ? '#3f6066' : '#56777a', UP, 0.93 + 0.14 * R()); }

  // ───────── 장면에 넣기 ─────────
  put(pond.bake(), M.water, { recv: true, order: 4 }); put(earth.bake(), M.earth, { recv: true, order: 5 }); put(paint.bake(), M.paint, { recv: true, order: 6 }); // 땅은 나중에 그려야 가려진 곳을 덜 칠해요
  for (const b of B) put(b.bake(), M.still, { cast: true, recv: true });
  put(art.bake(), M.art); const boards = put(words.bake(), M.art); put(lit.bake(), M.pane);
  spread(new Bag({ ao: 0.36 }).blob(0, 0, 0, 1, 1, 1, '#ffffff', 3, 1, 0, 0.36).bake(), M.many, rocks, { cast: true, recv: true, hide: 2.6, dark: M.manyDark });
  spread(pineGeo(), M.many, pines, { cast: true, recv: true, hide: 5.6, dark: M.manyDark });
  spread(stalkGeo(), M.stalk, stalks, { cast: true, recv: true, hide: 5, dark: M.stalkDark });
  spread(leafGeo(), M.leaf, leaves, { cast: true, hide: 5, dark: M.leafDark });
  spread(tuftGeo(), M.tuft, tufts, { recv: true });
  spread(lanternGeo(), M.lamp, lamps); spread(flameGeo(), M.flame, fires);

  // ───────── 부술 수 있는 항아리와 숨은 상자 ─────────
  const props = [], fit = []; // fit: 몇 번째 모양인지, 돌린 각, 크기
  JARS.forEach(([x, z], n) => { props.push({ x, z, kind: 'jar', broken: false, kept: false, y: groundY(x, z) }); fit.push({ n, x, ry: rr(0, TAU), s: rr(1.12, 1.45) }); });
  CHESTS.forEach(([x, z, ry], n) => { props.push({ x, z, kind: 'chest', broken: false, kept: false, y: groundY(x, z) }); fit.push({ n, x, ry, s: 1.15 }); });
  const several = (b, n) => { const m = new THREE.InstancedMesh(b.bake(), M.jar, n); for (let i = 0; i < n; i++) m.setColorAt(i, tint('#ffffff', '#cdb59a', hash(i, 9))); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.matrixAutoUpdate = false; m.customDepthMaterial = M.manyDark; root.add(m); return m; };
  const jarA = several(lathe(new Bag(), JAR, 10), JARS.length), jarB = several(brokenJar(), JARS.length), boxA = several(chestBox(false), CHESTS.length), boxB = several(chestBox(true), CHESTS.length);
  const stand = (m, p, q, on) => { _q.setFromEuler(_e.set(0, q.ry, 0)); m.setMatrixAt(q.n, _m.compose(_v.set(q.x, p.y, p.z), _q, _s.setScalar(on ? q.s : 0))); m.instanceMatrix.needsUpdate = true; };
  props.forEach((p, i) => { const jar = p.kind === 'jar'; stand(jar ? jarA : boxA, p, fit[i], true); stand(jar ? jarB : boxB, p, fit[i], false); });
  jarB.visible = boxB.visible = false; // 하나라도 부서진 뒤부터 그려요
  // 날아갈 조각. 부를 때마다 새 메시를 주지만 모양과 재질은 나눠 써요
  const shard = (j0, j1, span) => {
    const b = new Bag({ ao: 0 }), c = JAR[(j0 + j1) >> 1], r = c[0] * 0.9, p = (q, k) => { const a = (k / 2 - 0.5) * span; return [Math.sin(a) * q[0], q[1] - c[1], Math.cos(a) * q[0] - r]; };
    for (let j = j0; j < j1; j++) for (let k = 0; k < 2; k++) b.quad(p(JAR[j], k), p(JAR[j], k + 1), p(JAR[j + 1], k + 1), p(JAR[j + 1], k), JAR[j + 1][2], null, 0.95 + 0.1 * k);
    return { g: b.bake(), y: c[1], r };
  };
  const bit = { low: shard(1, 3, 1.35), high: shard(3, 5, 1.7), lid: { g: lathe(new Bag({ ao: 0 }), [[0.215, -0.06, '#d8c294'], [0.2, 0, '#e0cc9e'], [0, 0.05, '#e6d4a8']], 9).bake(), y: 0.66, r: 0 },
    plank: { g: new Bag({ ao: 0 }).box(0.5, 0.05, 0.15, 0, 0, 0, '#96643c').bake(), y: 0.4, r: 0.12 }, strap: { g: new Bag({ ao: 0 }).box(0.07, 0.02, 0.3, 0, 0, 0, IRON).bake(), y: 0.46, r: 0.2 }, lock: { g: new Bag({ ao: 0 }).box(0.12, 0.14, 0.05, 0, 0, 0, '#d9a94e').bake(), y: 0.38, r: 0.26 } };
  function breakProp(i) {
    const p = props[i]; if (!p || p.broken) return [];
    p.broken = true; const q = fit[i], jar = p.kind === 'jar', out = []; stand(jar ? jarA : boxA, p, q, false); stand(jar ? jarB : boxB, p, q, true); (jar ? jarB : boxB).visible = true;
    const add = (o, b) => { const a = b * world.flip, m = new THREE.Mesh(o.g, M.piece); m.position.set(p.x + Math.sin(a) * o.r * q.s, p.y + o.y * q.s, p.z + Math.cos(a) * o.r * q.s); m.rotation.y = a; m.scale.setScalar(q.s); m.castShadow = true; m.userData.shared = true; out.push(m); };
    if (jar) { for (let k = 0; k < 4; k++) add(bit.low, q.ry + k * 1.57); for (let k = 0; k < 3; k++) add(bit.high, q.ry + 0.5 + k * 2.09); add(bit.lid, q.ry); }
    else { for (let k = 0; k < 4; k++) add(bit.plank, q.ry + k * 1.57); add(bit.strap, q.ry + 0.9); add(bit.strap, q.ry - 0.9); add(bit.lock, q.ry); }
    return out;
  }

  // ───────── 번짐, 불티, 반딧불이, 안개, 연기(한 번에 그려요) ─────────
  for (const [x, z, s] of [[-13, -40, 8], [6, -40.5, 7], [14, -40, 8], [-4, -44, 6], [2.5, -48.6, 8], [-15, -55, 8], [10, -51.5, 7], [-4.4, -57, 6], [14.6, -60, 8], [-13, -62.4, 8], [0, -63.6, 7], [-6, -65.5, 7], [-14, -65.4, 8], [11, -65.6, 7], [17.6, -65.4, 8], [3, -65.8, 6], [-17, -46, 7], [19, -47, 7]]) puff(5, x, rr(0.35, 1.2), z, s * 0.62, '#ffffff', rr(0.13, 0.22));
  for (const [x, z, s] of [[-13, -20, 8], [12, -30, 8], [-6, -29, 7], [14, -10, 7], [-13, -90, 7], [13, -72, 7]]) puff(5, x, rr(0.3, 0.8), z, s * 0.6, '#ffffff', rr(0.07, 0.12));
  for (let i = 0; i < 30; i++) { const near = i < 14, x = rr(-15, 15), z = near ? rr(-60, -68) : rr(-9, -58); puff(4, x, rr(0.7, 1.9), z, rr(0.09, 0.14), '#d9f08a', 0.95); }
  const G = { uFlip: { value: 1 }, uWarm: { value: new THREE.Vector4(1, 1, 1, 1) }, uMap: { value: dotTex() }, uT: U.uT, uLamp: { value: 1 }, uNight: { value: 0 }, uMist: { value: new THREE.Vector3(1, 1, 1) }, uFogR: { value: new THREE.Vector2(20, 60) } };
  {
    const ORDER = [3, 2, 4, 5, 6, 0, 1, 2]; glow.sort((a, b) => ORDER[a.k] - ORDER[b.k]); // 안개와 연기를 먼저, 빛을 나중에
    const P = [], Q = [], K = [], C = [], I = []; glow.forEach((o, i) => { for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(o.x, o.y, o.z); Q.push(u, v); K.push(o.k, o.s, o.id, o.a); C.push(o.c[0], o.c[1], o.c[2]); } const n = i * 4; I.push(n, n + 1, n + 2, n, n + 2, n + 3); });
    put(geoOf({ position: [P, 3], aQ: [Q, 2], aK: [K, 4], aC: [C, 3] }, I), new THREE.ShaderMaterial({
      uniforms: G, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, // 빛은 더하고 안개는 덮어요
      vertexShader: `
attribute vec2 aQ; attribute vec4 aK; attribute vec3 aC; uniform float uT, uLamp, uNight, uFlip; uniform vec4 uWarm; uniform vec2 uFogR; uniform vec3 uMist; varying vec2 vQ; varying vec4 vC;
void main() {
  float k = aK.x, s = aK.y, id = aK.z, a = aK.w, veil = 0.0, flat_ = 0.0; vec3 p = position;
  if ( k < 0.5 ) a *= uLamp * ( 0.93 + 0.07 * sin( uT * 2.1 + id * 40.0 ) );
  else if ( k < 1.5 ) { a *= uLamp; flat_ = 1.0; }
  else if ( k < 2.5 ) { float w = 0.86 + 0.09 * sin( uT * 7.0 + id * 30.0 ) + 0.05 * sin( uT * 13.0 + id * 9.0 ); a *= w * mix( 0.8, 1.0, uNight ); s *= w; }
  else if ( k < 3.5 ) { float f = fract( uT * ( 0.2 + 0.2 * fract( id * 7.3 ) ) + id * 9.0 ); p.y += f * 3.0; p.x += ( sin( id * 50.0 + f * 6.0 ) * 0.5 + 0.35 ) * f; p.z += cos( id * 70.0 + f * 5.0 ) * 0.4 * f; a *= ( 1.0 - f ) * smoothstep( 0.0, 0.08, f ); s *= 1.0 - 0.45 * f; }
  else if ( k < 4.5 ) { p += vec3( sin( uT * 0.5 + id * 60.0 ) * 1.3, sin( uT * 0.9 + id * 33.0 ) * 0.35, cos( uT * 0.4 + id * 47.0 ) * 1.3 ); float w = max( 0.0, sin( uT * 1.1 + id * 90.0 ) ); a *= uNight * uWarm.w * w * w * w; }
  else if ( k < 5.5 ) { p.x += sin( uT * 0.06 + id * 20.0 ) * 2.6; p.z += cos( uT * 0.05 + id * 31.0 ) * 0.8; flat_ = 1.0; veil = 1.0; }
  else if ( k < 6.5 ) { float f = fract( uT * 0.075 + id * 5.0 ); p.y += f * 4.6; p.x += f * f * 1.9; s *= 0.45 + 1.5 * f; a *= smoothstep( 0.0, 0.15, f ) * ( 1.0 - f ); veil = 1.0; }
  else { a *= ( 0.88 + 0.08 * sin( uT * 7.0 + id * 30.0 ) + 0.04 * sin( uT * 13.0 ) ) * mix( 0.6, 1.0, uNight ); flat_ = 1.0; }
  p.x *= uFlip;
  vec4 mv = viewMatrix * vec4( flat_ > 0.5 ? p + vec3( aQ.x * s, 0.0, - aQ.y * s ) : p, 1.0 );
  if ( flat_ < 0.5 ) { mv.xy += aQ * s; mv.z += min( 0.35, s * 0.5 ); }
  gl_Position = projectionMatrix * mv; a *= 1.0 - smoothstep( uFogR.x, uFogR.y, - mv.z );
  vQ = aQ * 0.5 + 0.5; vC = veil > 0.5 ? vec4( uMist * a, a ) : vec4( aC * uWarm.rgb * a, 0.0 );
}
`,
      fragmentShader: `
uniform sampler2D uMap; varying vec2 vQ; varying vec4 vC;
void main() { float t = texture2D( uMap, vQ ).a; if ( t < 0.004 ) discard; gl_FragColor = vC * t; }
`,
    }), { order: 3, always: true, sky: 1 });
  }

  // ───────── 하늘, 안개, 빛 ─────────
  const MOOD = {}; // [해 질 녘, 밤]. 화면에 보이는 색 그대로 섞어요
  for (const [k, a, b] of [['fog', '#aebfb8', '#22303c'], ['low', '#e8b27c', '#2c3d50'], ['mid', '#cfa58a', '#1d2b3e'], ['top', '#6f87a8', '#141d2b'], ['glow', '#ff9a5a', '#33475f'], ['moon', '#fbeacb', '#fff3d6'], ['far', '#b79f98', '#34465d'], ['near', '#4d6468', '#141e29'], ['mist', '#d2dad0', '#52687a'], ['sun', '#ffdfb8', '#b4c8ee'], ['sky', '#c3cce0', '#8096c4'], ['soil', '#9a8a6a', '#4a5160']]) MOOD[k] = [sr(a), sr(b)];
  const vec = () => ({ value: new THREE.Vector3() });
  const SU = { uT: U.uT, uNight: G.uNight, uFog: vec(), uLow: vec(), uMid: vec(), uTop: vec(), uGlow: vec(), uMoon: vec(), uFar: vec(), uNear: vec(), uMoonDir: vec() };
  let moonAt = -1;
  function moon(i) { if (i === moonAt) return; moonAt = i; const a = MOON[i][0] * DEG, e = MOON[i][1] * DEG; SU.uMoonDir.value.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); }
  moon(0);
  put(new THREE.BoxGeometry(100, 100, 100), new THREE.ShaderMaterial({ uniforms: SU, vertexShader: SKY_V, fragmentShader: SKY_F, side: THREE.BackSide, depthWrite: false }), { order: 50, always: true, sky: 1 });
  put(ridgeGeo(), new THREE.ShaderMaterial({ uniforms: SU, vertexShader: RIDGE_V, fragmentShader: RIDGE_F, side: THREE.DoubleSide, depthWrite: false }), { order: 51, always: true, sky: 1 });
  scene.fog = new THREE.Fog('#aebfb8', 24, 62); scene.background = new THREE.Color('#aebfb8');
  const hemi = new THREE.HemisphereLight('#c3cce0', '#9a8a6a', 2), sun = new THREE.DirectionalLight('#ffdfb8', 3.1), REACH = 17; scene.add(hemi, sun, sun.target);
  const sunX = new THREE.Vector3(), sunY = new THREE.Vector3(), sunZ = new THREE.Vector3(-0.43, 0.743, 0.513).normalize(); sunX.set(0, 1, 0).cross(sunZ).normalize(); sunY.crossVectors(sunZ, sunX); // 남서쪽 하늘에서 비춰요. 객잔 그늘이 첫 대결 자리까지 닿지 않고, 남쪽을 보는 고수의 가면이 밝아요
  sun.castShadow = !low; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.026; sun.shadow.radius = 1.6;
  { const c = sun.shadow.camera; c.left = c.bottom = -REACH; c.right = c.top = REACH; c.near = 1; c.far = 76; c.updateProjectionMatrix(); }
  // 진짜 점 빛은 셋뿐이에요. 주인공에게 가까운 등불 자리로 스르르 옮겨 다녀요
  const slots = []; for (let i = 0; i < (low ? 2 : 3); i++) { const l = new THREE.PointLight('#ffb066', 0, 13, 1.8); l.position.set(0, -50, 0); scene.add(l); slots.push({ l, s: null, a: 0 }); }
  let lampK = 1, pickT = 0;
  function lightStep(dt, hx, hz) {
    pickT -= dt;
    if (pickT <= 0) {
      pickT = 0.3; for (let i = 0; i < sources.length; i++) { const s = sources[i], dx = s.x * world.flip - hx, dz = s.z - hz + 1.5; s.d = dx * dx + dz * dz - s.p * 8; s.want = false; }
      for (let k = 0; k < slots.length; k++) { let best = null; for (let i = 0; i < sources.length; i++) { const s = sources[i]; if (!s.want && s.d < 330 && (!best || s.d < best.d)) best = s; } if (best) best.want = true; }
    }
    for (let i = 0; i < slots.length; i++) {
      const o = slots[i], keep = !!o.s && o.s.want; o.a = clamp(o.a + (keep ? dt : -dt) * 2.8, 0, 1);
      if (!keep && o.a <= 0) {
        if (o.s) { o.s.used = false; o.s = null; }
        for (let j = 0; j < sources.length; j++) { const s = sources[j]; if (s.want && !s.used) { s.used = true; o.s = s; o.l.position.set(s.x * world.flip, s.y, s.z); o.l.distance = s.fire ? 17 : 12; break; } }
      }
      const s = o.s, t = U.uT.value; o.l.intensity = s ? o.a * lampK * s.p * (s.fire ? 24 * (0.9 + 0.07 * Math.sin(t * 9 + s.x) + 0.05 * Math.sin(t * 14.3 + s.z)) : 20) : 0;
    }
  }
  // ───────── 지역의 빛깔: 0~2는 제 빛깔, 3 눈 덮인 고개, 4 붉은 숲, 5 마교 총단 ─────────
  // 하늘과 빛. 앞의 세 지역은 때(setMood)에 따라 섞고, 뒤의 세 지역은 늘 이 빛깔이에요. air: 안개가 닿는 거리의 몫
  const LOOK = {
    3: { fog: '#cddfec', low: '#e9f1f6', mid: '#a6cbe8', top: '#4585c6', glow: '#fff1d2', moon: '#fffdf2', far: '#a6bdd4', near: '#6485a2', mist: '#eef6fb', sun: '#fff0d6', sky: '#a4c4f4', soil: '#c6d8ec', sunK: 3.05, skyK: 1.95, lamp: 0.62, night: 0, air: 1, bulb: '#ffb870', warm: [1, 0.96, 0.9] },
    4: { fog: '#c98468', low: '#ffb26c', mid: '#e06c50', top: '#6b3c68', glow: '#ffd070', moon: '#ffe2b4', far: '#ad5852', near: '#592c36', mist: '#efbd9a', sun: '#ffc083', sky: '#d6a6b4', soil: '#a05c40', sunK: 3.3, skyK: 2, lamp: 0.85, night: 0.12, air: 0.95, bulb: '#ffae60', warm: [1.05, 0.88, 0.78] },
    5: { fog: '#381923', low: '#73282a', mid: '#301524', top: '#130a19', glow: '#e8522a', moon: '#ff8d68', far: '#4e2430', near: '#1c0d17', mist: '#7c4048', sun: '#f0b0a4', sky: '#a283a6', soil: '#74403a', sunK: 2.75, skyK: 2.6, lamp: 1.3, night: 1, air: 0.92, bulb: '#ff8448', warm: [1.2, 0.8, 0.62] },
  };
  for (const k in LOOK) for (const n in LOOK[k]) if (typeof LOOK[k][n] === 'string' && n !== 'bulb') LOOK[k][n] = sr(LOOK[k][n]);
  // 스테이지의 성격: 사냥터, 소굴(어둑하고 안개 짙게), 사냥터, 정예(횃불이 도드라지게), 보스 앞마당(극적으로). hot: 지평선과 해가 물드는 몫
  const ACT = [{ sun: 1, sky: 1, lamp: 1, dim: 1, air: 1, hot: 0 }, { sun: 0.82, sky: 0.88, lamp: 1.25, dim: 0.84, air: 0.56, hot: 0 }, { sun: 1, sky: 1, lamp: 1, dim: 1, air: 1, hot: 0 }, { sun: 0.88, sky: 0.9, lamp: 1.6, dim: 0.92, air: 0.85, hot: 0.05 }, { sun: 1.14, sky: 0.8, lamp: 1.35, dim: 0.86, air: 0.74, hot: 0.24 }];
  const HOT = ['#ff9f5c', '#ffc46a', '#ff7440', '#86c4ff', '#ff4c28', '#ff3418'].map(sr);
  // 재질마다의 물감 [빛깔, 세기, 밝은 데의 빛깔, 밝은 데로 넘어가는 빠르기, 밝기, 푸른 것만 고르기]와 윗면 덮개 [빛깔, 세기]
  const DYE = {
    3: { earth: [['#dfeaf6', 0.95, '#ffffff', 3, 2.5, 0]], paint: [['#a9b9cc', 0.8, '#dfe6ee', 2.4, 1.02, 0]], still: [['#a9bccb', 0.16, '#dfe9f2', 2, 1, 0], ['#dfeaf6', 0.92]], many: [['#8fb0bd', 0.75, '#c8dde2', 3, 1.2, 1], ['#e6eff8', 0.95]], stalk: [['#8fa3b2', 0.8, '#d2dde4', 3, 1.25, 0]], leaf: [['#c9dcec', 0.93, '#ffffff', 3, 2.7, 0]], tuft: [['#b4c9d8', 0.88, '#f2f7fb', 2.6, 2.2, 0]], water: [['#86c2e2', 0.95, '#d6f0fa', 5, 3.6, 0]], jar: [['#ffffff', 0, '#ffffff', 1, 1, 0], ['#dfeaf6', 0.8]] },
    4: { earth: [['#7a2f1c', 0.8, '#c26a30', 3.6, 1.05, 0]], paint: [['#9a6242', 0.6, '#d29a62', 2.6, 1.02, 0]], still: [['#b8502a', 0.6, '#d8783a', 3, 1, 1], ['#a83a1c', 0.3]], many: [['#c02a18', 0.95, '#f07a2a', 4, 1.15, 1], ['#b03c1c', 0.24]], stalk: [['#5a3426', 0.9, '#8c5638', 3.4, 0.62, 0]], leaf: [['#c41f14', 0.96, '#ff7a28', 3, 0.92, 0]], tuft: [['#a83418', 0.88, '#e89038', 3, 1, 0]], water: [['#8a5430', 0.75, '#e09a58', 5, 1.2, 0]], jar: [['#ffffff', 0, '#ffffff', 1, 1, 0], ['#a83a1c', 0.15]] },
    5: { earth: [['#5c2f3c', 0.85, '#8c5550', 3.4, 0.98, 0]], paint: [['#7c5454', 0.75, '#b48474', 2.4, 1, 0]], still: [['#7a3a3c', 0.34, '#b06a58', 2, 0.95, 0], ['#40202c', 0.35]], many: [['#5e2430', 0.8, '#94443a', 3, 0.9, 0], ['#40202c', 0.25]], stalk: [['#45303c', 0.92, '#7a5058', 3, 0.6, 0]], leaf: [['#6e1420', 0.95, '#d03c24', 2.6, 0.8, 0]], tuft: [['#5c2430', 0.9, '#a04c3c', 2.6, 0.95, 0]], water: [['#d8330e', 0.96, '#ff9a34', 6, 3.4, 0]], jar: [['#ffffff', 0, '#ffffff', 1, 1, 0]] },
  };
  const lum = (c) => c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722;
  const pour = (v, hex, a, k) => { const c = col(hex), m = k / Math.max(0.02, lum(c)); v.set(c.r * m, c.g * m, c.b * m, a); }; // 밝기를 1로 맞춘 물감. 재질의 밝고 어두운 결에 곱해요
  function dye(t) { // 재질을 물들여요. 앞의 세 지역이면 세기를 0으로 돌려 제 빛깔이 나와요
    for (const name in DYE[3]) {
      const u = M[name].userData.dye; if (!u) continue; const d = DYE[t] && DYE[t][name]; if (!d) { u.uDye.value.w = u.uCap.value.w = 0; continue; }
      const [a, k, b, rise, bright, pick] = d[0]; pour(u.uDye.value, a, k, bright); pour(u.uDye2.value, b, rise, bright); u.uPick.value = pick;
      if (d[1]) { const c = col(d[1][0]); u.uCap.value.set(c.r, c.g, c.b, d[1][1]); } else u.uCap.value.w = 0;
    }
  }
  let theme = 0, act = 0, moodAt = 0, thick = -1; // 지역, 지역 안의 스테이지, 마지막으로 받은 때, 우리가 당겨 둔 안개 끝
  const mix = [0, 0, 0], DIM = { fog: 1, low: 1, mid: 1, top: 1, far: 1, near: 1, mist: 1 }, WARM = { fog: 0.6, low: 1.5, mid: 1.1, glow: 2, far: 0.7, sun: 0.7, moon: 1 };
  const blend = (name, k) => {
    const q = LOOK[theme], a = q ? q[name] : MOOD[name][0], b = q ? a : MOOD[name][1], A = ACT[act], d = DIM[name] ? A.dim : 1, h = A.hot * (WARM[name] || 0), H = HOT[theme];
    for (let i = 0; i < 3; i++) mix[i] = lerp(lerp(a[i], b[i], k) * d, H[i], h); return mix;
  };
  const toVec = (u, name, k) => u.value.fromArray(blend(name, k)), toCol = (c, name, k) => { blend(name, k); c.setRGB(mix[0], mix[1], mix[2], THREE.SRGBColorSpace); };
  function setMood(v) { // 0 해 질 녘, 1 밤
    const k = moodAt = clamp(+v || 0, 0, 1), q = LOOK[theme], A = ACT[act];
    toVec(SU.uFog, 'fog', k); toVec(SU.uLow, 'low', k); toVec(SU.uMid, 'mid', k); toVec(SU.uTop, 'top', k); toVec(SU.uGlow, 'glow', k); toVec(SU.uMoon, 'moon', k); toVec(SU.uFar, 'far', k); toVec(SU.uNear, 'near', k); toVec(G.uMist, 'mist', k);
    toCol(scene.fog.color, 'fog', k); scene.background.copy(scene.fog.color); toCol(sun.color, 'sun', k); toCol(hemi.color, 'sky', k); toCol(hemi.groundColor, 'soil', k);
    sun.intensity = (q ? q.sunK : lerp(3.1, 2.6, k)) * A.sun; hemi.intensity = (q ? q.skyK : lerp(2, 2.4, k)) * A.sky; lampK = (q ? q.lamp : lerp(0.6, 1, k)) * A.lamp; G.uLamp.value = Math.min(1.5, (q ? lerp(0.5, 1, q.lamp) : lerp(0.55, 1, k)) * lerp(1, A.lamp, 0.6)); G.uNight.value = q ? q.night : smooth(0.35, 1, k);
    const w = q ? clamp(q.lamp, 0, 1) : k; M.pane.color.setScalar(lerp(0.84, 1, w)); M.lamp.color.setScalar(lerp(0.88, 1, w));
    const g = q ? q.warm : null; G.uWarm.value.set(g ? g[0] : 1, g ? g[1] : 1, g ? g[2] : 1, g ? 0 : 1); // 반딧불이는 앞의 세 지역에만 있어요
    for (const o of slots) o.l.color.set(q ? q.bulb : '#ffb066');
  }
  function turn(f) { // 땅을 좌우로 뒤집어요. 바깥에 알려 준 자리도 그 자리에서 같이 옮겨요
    if (f === world.flip) return; world.flip = f; root.scale.x = f; root.updateMatrix(); root.updateMatrixWorld(true); boards.visible = f > 0; G.uFlip.value = f;
    const over = (p) => { p.x = p.x ? -p.x : 0; }; world.masters.forEach(over); props.forEach(over); over(world.inn); for (const z of world.zones) z.spots.forEach(over);
    props.forEach((p, i) => { const was = p.broken, jar = p.kind === 'jar'; p.broken = p.kept; p.kept = was; if (p.broken !== was) { stand(jar ? jarA : boxA, p, fit[i], !p.broken); stand(jar ? jarB : boxB, p, fit[i], p.broken); } }); // 깨진 항아리와 상자는 앞 땅과 뒤 땅이 따로 기억해요(kept: 다른 땅에서의 모습)
    for (const s of sources) s.want = s.used = false; for (const o of slots) { o.s = null; o.a = 0; o.l.intensity = 0; } pickT = 0; world.gateRev++;
  }
  function setTheme(zone, n) { // zone 지역 0~5, n 지역 안의 몇째 스테이지 0~4. 몇 번을 불러도 같은 모습이에요
    try { theme = clamp(Math.round(+zone || 0), 0, 5); act = clamp(Math.round(+n || 0), 0, 4); turn(theme > 2 ? -1 : 1); dye(theme); thick = -1; setMood(moodAt); } catch (e) { report(e, '지역 빛깔'); }
  }
  { // 뒤의 세 지역에만 서는 것: 얼음 기둥, 붉은 단풍나무, 달아오른 흑석. 걸을 수 없는 자리에만 놓아서 길은 그대로예요
    const shardGeo = () => { const b = new Bag({ ao: 0.2 }); for (const [x, z, h, r, rx, rz] of [[0, 0, 2.3, 0.34, 0.05, -0.06], [0.42, 0.1, 1.5, 0.25, 0.1, -0.34], [-0.4, 0.14, 1.25, 0.23, 0.12, 0.38], [0.08, 0.42, 0.9, 0.2, 0.42, 0.05], [-0.1, -0.36, 1.6, 0.22, -0.26, 0.1]]) b.cyl(r * 0.8, r, h * 0.62, x, -0.1, z, '#9fb0c0', 5, rx, rz, 0, 1, false).cyl(r, 0, h * 0.38, x - Math.sin(rz) * h * 0.61, h * 0.61 * Math.cos(rx) * Math.cos(rz) - 0.1, z + Math.cos(rz) * Math.sin(rx) * h * 0.61, '#ffffff', 5, rx, rz, 0, 1, false); return b.bake(); };
    const mapleGeo = () => { const b = new Bag({ ao: 0.2 }); b.cyl(0.21, 0.13, 1.9, 0, 0, 0, '#4a2f24', 7, 0.04, -0.08, 0, 1, false).beam([[0.1, 1.6, 0], [0.85, 2.7, 0.2]], 0.06, 0.06, '#4a2f24').beam([[0.1, 1.5, 0], [-0.7, 2.6, -0.1]], 0.06, 0.06, '#4a2f24'); b.blob(0.1, 3.5, 0, 1.25, 0.95, 1.15, '#cf3a1c', 21, 1).blob(1.05, 2.85, 0.3, 0.95, 0.66, 0.85, '#b82a18', 22, 1).blob(-0.95, 2.75, 0.1, 1, 0.7, 0.9, '#e0561f', 23, 1).blob(0.1, 2.95, 0.85, 0.85, 0.55, 0.7, '#d9742a', 24, 1); return b.bake(); };
    const sow = (n, z0, z1, gap, make) => { const out = []; for (let i = 0; i < n * 14 && out.length < n; i++) { const x = rr(-20, 20), z = rr(z0, z1), d = sd(x, z); if (d < gap || d > gap + 3.4 || hit(x, z, 0.5) || nearProp(x, z, 1.4) || Math.abs(z - creekZ(x)) < 2.6 || out.some((o) => Math.hypot(o.x - x, o.z - z) < 1.8)) continue; const o = make(x, z); if (o) out.push(o); } return out; };
    const spire = (a, b, h) => (x, z) => { const s = Math.min(rr(0.6, h), tallest(x, z) / 2.4); return s < 0.35 ? null : { x, y: landY(x, z) - 0.06, z, ry: rr(0, TAU), sx: s * rr(0.85, 1.15), sy: s, sz: s, c: tint(a, b, R()) }; };
    const maple = (x, z) => { const s = Math.min(rr(0.85, 1.35), tallest(x, z) / 4.5); return s < 0.4 ? null : { x, y: landY(x, z) - 0.05, z, ry: rr(0, TAU), sx: s, sy: s, sz: s, c: tint('#ffffff', '#ffb070', R()) }; };
    const many = low ? 0.6 : 1, spike = shardGeo();
    spread(spike, M.ice, sow(34 * many, -8, -33, 2.5, spire('#8fd0f2', '#d8f2ff', 1.25)), { cast: true, recv: true, hide: 3, dark: M.manyDark, only: 3 });
    spread(new Bag({ ao: 0 }).blob(0, 0, 0, 1, 1, 1, '#c3d2e0', 31, 1, 0, 0.16).bake(), M.many, sow(46 * many, -7, -34, 1.1, (x, z) => { const s = rr(0.7, 1.5); return { x, y: landY(x, z) - 0.04, z, ry: rr(0, TAU), sx: s, sy: s * rr(0.2, 0.32), sz: s * rr(0.6, 0.9), c: col('#ffffff') }; }), { recv: true, only: 3 }); // 쌓인 눈
    spread(mapleGeo(), M.many, sow(40 * many, -37, -62, 0.8, maple), { cast: true, recv: true, hide: 5, dark: M.manyDark, only: 4 });
    spread(spike, M.coal, sow(30 * many, -70, -95, 1.5, spire('#4a2c34', '#a03a26', 1.2)), { cast: true, recv: true, hide: 3, dark: M.manyDark, only: 5 });
  }

  // ───────── 바깥에서 부르는 것 ─────────
  function blocked(x, z) { // 뒤집힌 뒤의 자리로 물어요. 문, 길과 빈 터, 그 바깥 물건 차례로 봐요
    x *= world.flip; if (!(x > SIZE.x0 + 0.4 && x < SIZE.x1 - 0.4 && z > SIZE.z0 + 0.4 && z < SIZE.z1 - 0.4)) return true;
    for (let i = 0; i < 3; i++) { const g = gates[i]; if (!g.open && x > g.x0 && x < g.x1 && z > g.z0 && z < g.z1) return true; }
    const d = sd(x, z); if (d <= 0) return false;
    if (d > (z > -6 ? 1.6 : z > -35 ? 2.4 : z > -68 ? 0.45 : 1.4) || Math.abs(z - creekZ(x)) < 2.1) return true;
    return hit(x, z);
  }
  function openGate(i) { const g = gates[i]; if (!g || g.open) return; g.open = true; g.t = 0; world.gateRev++; }
  function duelMode(on, p0, dir) { // p0: 상대가 선 자리. dir: 상대에게서 카메라 쪽 {x, z}. 대결 카메라는 늘 남쪽이라 거꾸로 주어도 남쪽을 비워요
    const p = p0 && { x: p0.x * world.flip, z: p0.z }; let dx = 0, dz = 1; const l = dir ? Math.hypot(dir.x || 0, dir.z || 0) : 0; if (l > 1e-4) { const k = ((dir.z || 0) < -1e-4 ? -1 : 1) / l; dx = (dir.x || 0) * k * world.flip; dz = (dir.z || 0) * k; }
    for (const c of chunks) {
      if (!c.keep) continue;
      const a = c.m.instanceMatrix.array; let cut = false; if (c.cut) a.set(c.keep);
      if (on && p) for (let i = 0; i < c.n; i++) {
        const x = c.x[i] - p.x, z = c.z[i] - p.z, back = x * dx + z * dz; if (x * x + z * z >= c.near * c.near && !(back > 0 && back < DUEL.back && Math.abs(x * dz - z * dx) < DUEL.side)) continue;
        for (let j = i * 16, e = j + 11; j < e; j++) if (j % 4 !== 3) a[j] = 0; cut = true;
      }
      if (cut || c.cut) c.m.instanceMatrix.needsUpdate = true; c.cut = cut;
    }
  }
  const buf = new THREE.Vector2(), at = new THREE.Vector3(), TEXEL = (REACH * 2) / 1024; let clock = 0;
  function update(dt, heroPos) {
    dt = clamp(+dt || 0, 0, 0.1); clock += dt; U.uT.value = clock;
    const cam = ctx.cam, h = heroPos || START, hx = h.x || 0, hy = h.y || 0, hz = h.z || 0, fog = scene.fog;
    if (ctx.mode === 'title') moon(1); else if (cam && cam.matrixWorld.elements[9] > 0.5) moon(0); // 하늘이 안 보일 만큼 내려다볼 때 달을 옮겨요
    if (fog.far !== thick) { const k = ctx.mode === 'title' || ctx.mode === 'pick' ? 1 : (LOOK[theme] ? LOOK[theme].air : 1) * ACT[act].air; fog.far = thick = fog.near + (fog.far - fog.near) * k; } // 카메라가 정한 안개를 지역과 스테이지에 맞게 당겨요
    if (cam) { // 주인공 둘레 구멍: 가슴이 화면 어디에, 얼마나 멀리 있는지
      cam.updateMatrixWorld(); if (ctx.renderer) ctx.renderer.getDrawingBufferSize(buf); else buf.set(view.w * view.dpr, view.h * view.dpr);
      at.set(hx, hy + 1, hz).applyMatrix4(cam.matrixWorldInverse); const far = -at.z; at.applyMatrix4(cam.projectionMatrix);
      U.uHero.value.set((at.x * 0.5 + 0.5) * buf.x, (at.y * 0.5 + 0.5) * buf.y); U.uHeroDepth.value = far; U.uHoleR.value = far > 0.2 ? Math.max(1, (1.9 * cam.projectionMatrix.elements[5] * buf.y * 0.5) / far) : 1; U.uDot.value = Math.max(1, Math.round(buf.y / Math.max(1, view.h)));
      for (let i = 0; i < chunks.length; i++) { const c = chunks[i], z = cam.position.z; c.m.visible = (!c.only || c.only === theme) && (z > c.z1 ? z - c.z1 : z < c.z0 ? c.z0 - z : 0) < fog.far + 6; } // 안개에 다 묻힌 것은 안 그려요
    }
    G.uFogR.value.set(fog.near, fog.far);
    // 그림자 빛은 주인공을 따라가요. 그림자 점 크기만큼씩 옮겨야 가장자리가 떨리지 않아요
    const shade = !view.low && !(ctx.renderer && ctx.renderer.shadowMap && !ctx.renderer.shadowMap.enabled); if (sun.castShadow !== shade) sun.castShadow = shade; // main이 그림자를 끄면 같이 꺼요
    const a = Math.round((hx * sunX.x + hy * sunX.y + (hz - 3) * sunX.z) / TEXEL) * TEXEL, b = Math.round((hx * sunY.x + hy * sunY.y + (hz - 3) * sunY.z) / TEXEL) * TEXEL, c = hx * sunZ.x + hy * sunZ.y + (hz - 3) * sunZ.z;
    sun.target.position.set(0, 0, 0).addScaledVector(sunX, a).addScaledVector(sunY, b).addScaledVector(sunZ, c); sun.position.copy(sun.target.position).addScaledVector(sunZ, 38);
    for (let i = 0; i < 3; i++) { const g = gates[i]; if (g.open && g.t < 1) { g.t = Math.min(1, g.t + dt / 0.8); g.move(g.t); } }
    lightStep(dt, hx, hz);
  }

  const world = {
    size: SIZE, start: START, inn: { ...INN }, flip: 1, setTheme,
    zones: SPOTS.map(([z1, z0, ...p]) => ({ z0, z1, spots: p.map(([x, z]) => ({ x, z })) })), // z0이 북쪽 끝, z1이 남쪽 끝
    masters: MASTER.map(([x, z]) => ({ x, z })), blocked, groundY: (x, z) => groundY(x * world.flip, z), openGate, gateRev: 0, props, breakProp, setMood, duelMode, update,
  };
  setTheme(0, 0); update(0, START);
  return world;
}
