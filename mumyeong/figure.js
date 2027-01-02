// 인형: 관절 뼈 18개(칼을 드는 인형은 자루 뼈 하나 더)에 옷, 머리, 무기를 입힌 저폴리 인물. 몸 전체가 메시 하나라 가벼워요.
// 가면만 왼쪽 반, 오른쪽 반이 따로라서 이기면 진짜로 쪼개져 날아가요.
// 주인공이 드는 것은 blade.kind로 정해요: 검(sword), 권갑(claw), 단검 둘(daggers), 창(pike), 도(broad), 짧은 검 둘(pair), 수투(fist), 활(bow), 부채(fan), 석장(staff)
import { THREE, TAU, clamp, lerp, smooth, rnd, ease, canvasTex, dotTex, view } from './core.js';
import { UNIQ, mix as dye, uniqScale, uniqBlade, uniqCrest, uniqGlow, uniqMotes } from './uniq_art.js'; // 전설 무기의 윤곽

const { Vector3, Matrix4, Matrix3, Color, Euler, Quaternion, BufferGeometry, Float32BufferAttribute, Uint16BufferAttribute } = THREE;
const PI = Math.PI;

// ───────── 뼈 ─────────
const BONES = ['hip', 'spine', 'chest', 'head', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR', 'legL', 'shinL', 'legR', 'shinR', 'pony', 'pony2', 'cape', 'cape2'];
const B = {}; BONES.forEach((n, i) => { B[n] = i; });
B.pole = BONES.length; // 창과 도가 붙는 뼈예요. 손 안에서 자루가 앞뒤로 미끄러져요. 칼을 드는 인형만 가져요
const PARENT = { spine: 'hip', chest: 'spine', head: 'chest', armL: 'chest', foreL: 'armL', handL: 'foreL', armR: 'chest', foreR: 'armR', handR: 'foreR', legL: 'hip', shinL: 'legL', legR: 'hip', shinR: 'legR', pony: 'head', pony2: 'pony', cape: 'chest', cape2: 'cape', pole: 'handR' };
const THIGH = 0.36, SHIN = 0.44, HIP = 0.8;
const HC = [0, 1.475, 0.012], HR = 0.168; // 머리 가운데와 반지름
const rest = (W) => ({
  hip: [0, HIP, 0], spine: [0, 0.92, 0], chest: [0, 1.1, 0], head: [0, 1.33, 0],
  armL: [0.185 * W, 1.265, 0], foreL: [0.185 * W, 1.03, 0], handL: [0.185 * W, 0.815, 0],
  armR: [-0.185 * W, 1.265, 0], foreR: [-0.185 * W, 1.03, 0], handR: [-0.185 * W, 0.815, 0], pole: [-0.185 * W, 0.815, 0],
  legL: [0.085 * W, HIP, 0], shinL: [0.085 * W, HIP - THIGH, 0], legR: [-0.085 * W, HIP, 0], shinR: [-0.085 * W, HIP - THIGH, 0],
  pony: [0, 1.6, -0.14], pony2: [0, 1.36, -0.21], cape: [0, 1.27, -0.12], cape2: [0, 0.88, -0.19],
});

// ───────── 모양 만들기 ─────────
const _q = new Quaternion(), _e = new Euler(), _s = new Vector3(), _t = new Vector3();
const mx = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new Matrix4().compose(_t.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz));
const two = (a, b, t) => [a, 1 - t, b, t, 0, 0, 0, 0];
function pack(list) { // [뼈, 무게]들 가운데 큰 넷만 골라 합이 1이 되게
  list.sort((p, q) => q[1] - p[1]);
  let s = 0; for (let i = 0; i < 4; i++) s += list[i] ? list[i][1] : 0;
  const o = []; for (let i = 0; i < 4; i++) { const l = list[i]; o.push(l ? l[0] : 0, l ? l[1] / s : 0); }
  return o;
}
class Build {
  constructor() { this.P = []; this.N = []; this.C = []; this.I = []; this.W = []; this.M = []; this.X = []; this.n = 0; }
  // g: 모양, col: 색 글자 또는 (자리, 색) => 색 정하기, skin: 뼈 번호 또는 (자리) => 무게, m: 옮기기, metal: 쇠 느낌 0~1, 1을 넘는 만큼은 스스로 빛나요(숫자 또는 (자리, 차례) => 값)
  add(g, col, skin, m = null, metal = 0) {
    const p = g.attributes.position, nn = g.attributes.normal, nm = m ? new Matrix3().getNormalMatrix(m) : null;
    const v = new Vector3(), q = new Vector3(), c = new Color(), fixed = typeof col === 'function' ? null : new Color(col);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); q.fromBufferAttribute(nn, i);
      if (m) { v.applyMatrix4(m); q.applyMatrix3(nm).normalize(); }
      if (fixed) c.copy(fixed); else col(v, c, i);
      this.P.push(v.x, v.y, v.z); this.N.push(q.x, q.y, q.z); this.C.push(c.r, c.g, c.b); this.M.push(typeof metal === 'function' ? metal(v, i) : metal);
      if (typeof skin === 'number') { this.I.push(skin, 0, 0, 0); this.W.push(1, 0, 0, 0); } else {
        const s = skin(v); this.I.push(s[0], s[2], s[4], s[6]); this.W.push(s[1], s[3], s[5], s[7]);
      }
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) this.X.push(this.n + g.index.getX(i)); else for (let i = 0; i < p.count; i++) this.X.push(this.n + i);
    this.n += p.count; g.dispose();
    return this;
  }
  geo() {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(this.P, 3));
    g.setAttribute('normal', new Float32BufferAttribute(this.N, 3));
    g.setAttribute('color', new Float32BufferAttribute(this.C, 3));
    g.setAttribute('skinIndex', new Uint16BufferAttribute(this.I, 4));
    g.setAttribute('skinWeight', new Float32BufferAttribute(this.W, 4));
    g.setAttribute('aM', new Float32BufferAttribute(this.M, 1));
    g.setIndex(this.X);
    return g;
  }
}
// 위에서 아래로 내려가는 고리들을 이은 통. rows: [y, 가로 반지름, 세로 반지름, 가운데 x, 가운데 z]
function tube(rows, seg = 12, o = {}) {
  const P = [], X = [], arc = o.arc || null, n = arc ? seg + 1 : seg, R = rows.length;
  rows.forEach((r, j) => {
    const y = r[0], rx = r[1], rz = r[2] === undefined ? rx : r[2], cx = r[3] || 0, cz = r[4] || 0;
    for (let i = 0; i < n; i++) {
      const a = arc ? lerp(arc[0], arc[1], i / seg) : (i / seg) * TAU;
      const f = o.fold ? 1 + o.fold[1] * (j / (R - 1)) * Math.cos(a * o.fold[0]) : 1;
      P.push(cx + Math.sin(a) * rx * f, y + (o.wave ? o.wave(i, j, R) : 0), cz + Math.cos(a) * rz * f);
    }
  });
  for (let j = 0; j < R - 1; j++) for (let i = 0; i < seg; i++) {
    const i2 = arc ? i + 1 : (i + 1) % n, a = j * n + i, b = j * n + i2, c = (j + 1) * n + i, d = (j + 1) * n + i2;
    X.push(a, c, d, a, d, b);
  }
  if (o.top) { const k = P.length / 3, r = rows[0]; P.push(r[3] || 0, r[0], r[4] || 0); for (let i = 0; i < seg; i++) X.push(k, i, (i + 1) % n); }
  if (o.bottom) { const k = P.length / 3, r = rows[R - 1], s = (R - 1) * n; P.push(r[3] || 0, r[0], r[4] || 0); for (let i = 0; i < seg; i++) X.push(k, s + ((i + 1) % n), s + i); }
  let g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(P, 3)); g.setIndex(X);
  if (o.flat) g = g.toNonIndexed();
  g.computeVertexNormals();
  return g;
}
// 낫처럼 휜 납작한 날. pts: [x, y], ws: 폭의 반
function bladePath(pts, ws, th) {
  const P = [], X = [];
  pts.forEach((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, w = ws[i];
    P.push(p[0] + nx * w, p[1] + ny * w, 0, p[0], p[1], th, p[0] - nx * w, p[1] - ny * w, 0, p[0], p[1], -th);
  });
  for (let j = 0; j < pts.length - 1; j++) for (let i = 0; i < 4; i++) { const a = j * 4 + i, b = j * 4 + ((i + 1) % 4), c = a + 4, d = b + 4; X.push(a, b, d, a, d, c); }
  let g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(P, 3)); g.setIndex(X); g = g.toNonIndexed(); g.computeVertexNormals();
  return g;
}
const ball = (w = 12, h = 9) => new THREE.SphereGeometry(1, w, h);
const box = () => new THREE.BoxGeometry(1, 1, 1);
const grad = (hex, y0, k0, y1, k1) => { const b = new Color(hex); return (v, c) => { c.copy(b).multiplyScalar(lerp(k0, k1, clamp((v.y - y0) / (y1 - y0), 0, 1))); }; };
const dense = (rows, k) => { const o = []; for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < k; i++) { const a = rows[j], b = rows[j + 1], t = i / k, r = []; for (let q = 0; q < 5; q++) r.push(lerp(a[q] === undefined ? (q === 2 ? a[1] : 0) : a[q], b[q] === undefined ? (q === 2 ? b[1] : 0) : b[q], t)); o.push(r); } o.push(rows[rows.length - 1]); return o; };

// 무게 정하기
const torsoSkin = (v) => (v.y < 1.0 ? two(B.hip, B.spine, smooth(0.84, 0.98, v.y)) : two(B.spine, B.chest, smooth(1.0, 1.14, v.y)));
function skirtSkin(v) { // 치맛자락은 다리를 따라가되 엉덩이에도 조금 붙어 있어요
  const leg = smooth(0.86, 0.5, v.y) * 0.82, side = smooth(-0.13, 0.13, v.x), knee = smooth(0.54, 0.2, v.y) * 0.6, l = leg * side, r = leg * (1 - side);
  return pack([[B.hip, 1 - leg], [B.legL, l * (1 - knee)], [B.legR, r * (1 - knee)], [B.shinL, l * knee], [B.shinR, r * knee]]);
}
const legSkin = (s) => (v) => two(s > 0 ? B.legL : B.legR, s > 0 ? B.shinL : B.shinR, smooth(0.5, 0.38, v.y));
const armSkin = (s) => (v) => two(s > 0 ? B.armL : B.armR, s > 0 ? B.foreL : B.foreR, smooth(1.08, 0.98, v.y));
const ponySkin = (v) => (v.y > 1.38 ? two(B.head, B.pony, smooth(1.68, 1.5, v.y)) : two(B.pony, B.pony2, smooth(1.4, 1.24, v.y)));
const capeSkin = (v) => (v.y > 0.98 ? two(B.chest, B.cape, smooth(1.3, 1.08, v.y)) : two(B.cape, B.cape2, smooth(0.98, 0.72, v.y)));

const HAIR = '#1d181a', BOOT = '#2b231d';

function buildBody(o) {
  const b = new Build(), k = o.bulk, W = 1 + (k - 1) * 0.55, T = 1 + (k - 1) * 0.8, L = 1 + (k - 1) * 0.6;
  const ax = 0.185 * W, lx = 0.085 * W, gut = k > 1.3 ? 0.06 : 0, R2 = o.trim || o.robe2;
  const held = holdOf(o), loose = o.wide && (held === 'fan' || !KINDS.includes(held)), rk = o.hero ? o.rank || 0 : 0, GV = o.glove, SH = o.shoe, boot = SH ? SH.color : BOOT; // rk: 전직 단계. 두 손 무기는 넓은 소매를 걷어요. 날이 소매를 뚫지 않게

  // 윗도리
  b.add(tube([[1.35, 0.056, 0.056], [1.32, 0.088 * W, 0.076], [1.29, 0.146 * W, 0.1 * T], [1.235, 0.178 * W, 0.119 * T], [1.15, 0.17 * T, 0.126 * T, 0, 0.004], [1.05, 0.155 * T, 0.121 * T, 0, 0.004 + gut], [0.95, 0.143 * T, 0.115 * T, 0, gut], [0.86, 0.146 * T, 0.118 * T, 0, gut * 0.6]], 16), grad(o.robe, 0.86, 0.86, 1.25, 1.04), torsoSkin);
  // 엇갈린 깃
  for (const s of [1, -1]) {
    const lift = s > 0 ? 0.007 : 0;
    b.add(tube([[1.345, 0.02, 0.012, s * 0.05, 0.035], [1.3, 0.021, 0.012, s * 0.074, 0.08 * T + lift], [1.22, 0.022, 0.011, s * 0.06, 0.112 * T + lift], [1.1, 0.022, 0.011, s * 0.03, 0.124 * T + gut * 0.7 + lift], [0.94, 0.022, 0.01, s * -0.022, 0.114 * T + gut + lift]], 6), R2, torsoSkin);
  }
  // 목
  b.add(tube([[1.37, 0.05], [1.3, 0.055]], 10), o.skin, B.chest);

  // 치마(장삼, 장포) 또는 짧은 저고리 자락
  const rows = o.short
    ? [[0.9, 0.14 * T, 0.114 * T, 0, gut * 0.6], [0.8, 0.172 * T, 0.146 * T, 0, gut * 0.4], [0.68, 0.204 * T, 0.18 * T], [0.55, 0.232 * T, 0.208 * T], [0.45, 0.248 * T, 0.224 * T]]
    : [[0.9, 0.14 * T, 0.114 * T], [0.8, 0.166 * T, 0.138 * T], [0.66, 0.194 * T, 0.168 * T], [0.5, 0.222 * T, 0.196 * T], [0.34, 0.248 * T, 0.222 * T], [0.2, 0.268 * T, 0.242 * T], [0.115, 0.28 * T, 0.254 * T]];
  const hem = rows[rows.length - 1][0], c1 = new Color(o.robe), c2 = new Color(R2), quilt = o.quilt;
  b.add(tube(dense(rows, quilt ? 3 : 1), 18, { fold: [7, 0.05] }), (v, c) => {
    if (v.y < hem + 0.03) c.copy(c2); else c.copy(c1).multiplyScalar(lerp(0.72, 0.98, clamp((v.y - hem) / (0.85 - hem), 0, 1)));
    if (quilt && Math.sin(v.y * 62) > 0.6) c.multiplyScalar(0.8);
  }, skirtSkin);
  // 앞섶 세로 줄
  b.add(tube(rows.map((r) => [r[0] - 0.004, 0.017, 0.007, 0.05 + (0.9 - r[0]) * 0.03, Math.sqrt(Math.max(0, 1 - (0.05 / r[1]) ** 2)) * r[2] * (1 + 0.04 * (0.9 - r[0])) + (r[4] || 0) + 0.004]), 6), R2, skirtSkin);
  // 허리띠와 늘어진 끈
  b.add(tube([[0.95, 0.146 * T, 0.119 * T, 0, gut * 0.9], [0.935, 0.156 * T, 0.13 * T, 0, gut * 0.9], [0.872, 0.158 * T, 0.131 * T, 0, gut * 0.7], [0.858, 0.148 * T, 0.12 * T, 0, gut * 0.6]], 16), o.sash, torsoSkin);
  b.add(ball(8, 6), o.sash, B.hip, mx(0.05, 0.9, 0.134 * T + gut, 0, 0, 0, 0.032, 0.026, 0.022));
  for (const s of [0, 1]) b.add(tube([[0.9, 0.012, 0.006, 0.048 + s * 0.012, 0.14 * T + gut], [0.76, 0.02, 0.006, 0.05 + s * 0.034, 0.166 * T], [0.62, 0.022, 0.005, 0.05 + s * 0.046, 0.194 * T], [0.52 + s * 0.05, 0.021, 0.004, 0.05 + s * 0.05, 0.21 * T]], 6), o.sash, skirtSkin);
  if (o.patch) for (const p of [[-0.13, 0.52, 0.168, -0.6], [0.16, 0.36, 0.17, 0.7], [-0.09, 1.1, 0.108, -0.5]]) b.add(box(), o.patch, p[1] > 0.9 ? torsoSkin : skirtSkin, mx(p[0], p[1], p[2], -0.1, p[3], 0.1, 0.075, 0.085, 0.012));

  // 다리와 신
  for (const s of [1, -1]) {
    const x = s * lx, sh = s > 0 ? B.shinL : B.shinR;
    b.add(tube([[0.82, 0.075 * L, 0.08 * L, x], [0.62, 0.07 * L, 0.074 * L, x], [0.46, 0.06 * L, 0.066 * L, x], [0.3, 0.054 * L, 0.06 * L, x], [0.16, 0.046 * L, 0.052 * L, x]], 8), o.short ? '#4a4034' : '#3a332b', legSkin(s));
    if (o.short) { for (const y of [0.33, 0.25, 0.17]) b.add(tube([[y + 0.03, 0.055 * L, 0.06 * L, x], [y, 0.058 * L, 0.064 * L, x], [y - 0.03, 0.053 * L, 0.058 * L, x]], 8), '#b9a884', sh); }
    b.add(tube([[0.17, 0.05 * L, 0.056 * L, x], [0.07, 0.05 * L, 0.06 * L, x, 0.004], [0.012, 0.05 * L, 0.07 * L, x, 0.012]], 8, { bottom: true }), boot, sh);
    b.add(ball(10, 7), boot, sh, mx(x, 0.036, 0.062, 0, 0, 0, 0.05 * L, 0.036, 0.1));
    if (SH) { // 신은 신발: 목 긴 장화에 테를 두르고, 좋은 것은 발목과 코가 빛나요
      const g = SH.glow, c = SH.color2 || SH.color; b.add(tube([[0.34, 0.066 * L, 0.072 * L, x], [0.24, 0.064 * L, 0.07 * L, x], [0.12, 0.056 * L, 0.064 * L, x]], 9), boot, sh, null, 0.2);
      b.add(tube([[0.365, 0.068 * L, 0.074 * L, x], [0.35, 0.077 * L, 0.083 * L, x], [0.33, 0.068 * L, 0.074 * L, x]], 9), c, sh, null, 0.8);
      b.add(ball(7, 5), g || c, sh, mx(x, 0.05, 0.142, 0, 0, 0, 0.026 * L, 0.022, 0.034), g ? 1.7 : 0.7); if (g) b.add(tube([[0.15, 0.06 * L, 0.068 * L, x], [0.135, 0.068 * L, 0.076 * L, x], [0.12, 0.06 * L, 0.068 * L, x]], 9), g, sh, null, 1.6);
    }
  }

  // 팔
  for (const s of [1, -1]) {
    const x = s * ax, fore = s > 0 ? B.foreL : B.foreR, hand = s > 0 ? B.handL : B.handR, sk = armSkin(s);
    b.add(ball(10, 8), grad(o.robe, 1.18, 0.92, 1.34, 1.06), s > 0 ? B.armL : B.armR, mx(x * 0.98, 1.268, 0, 0, 0, 0, 0.076 * L, 0.07 * L, 0.078 * L));
    if (loose) {
      b.add(tube([[1.28, 0.066 * L, 0.07 * L, x], [1.15, 0.068 * L, 0.072 * L, x], [1.03, 0.072 * L, 0.076 * L, x], [0.94, 0.088 * L, 0.088 * L, x], [0.86, 0.112 * L, 0.102 * L, x], [0.795, 0.128 * L, 0.112 * L, x]], 12), (v, c) => { if (v.y < 0.81) c.copy(c2); else c.copy(c1).multiplyScalar(lerp(0.82, 1, clamp((v.y - 0.8) / 0.4, 0, 1))); }, sk);
      b.add(tube([[0.95, 0.036 * L], [0.83, 0.033 * L]].map((r) => [r[0], r[1], r[1], x]), 8), GV ? GV.color : o.skin, fore);
    } else {
      b.add(tube([[1.28, 0.066 * L, 0.07 * L, x], [1.15, 0.066 * L, 0.07 * L, x], [1.05, 0.08 * L, 0.084 * L, x], [1.005, 0.088 * L, 0.09 * L, x]], 12), (v, c) => { if (v.y < 1.02) c.copy(c2); else c.copy(c1).multiplyScalar(lerp(0.85, 1, clamp((v.y - 1) / 0.25, 0, 1))); }, sk);
      b.add(tube([[1.06, 0.05 * L], [0.95, 0.051 * L], [0.85, 0.04 * L]].map((r) => [r[0], r[1], r[1], x]), 9), GV ? GV.color : grad(o.robe2, 0.85, 0.7, 1.05, 0.85), fore, null, GV ? 0.35 : 0);
      for (const y of [0.97, 0.915, 0.865]) b.add(tube([[y + 0.012, 0.047 * L], [y, 0.054 * L], [y - 0.012, 0.046 * L]].map((r) => [r[0], r[1], r[1], x]), 9), GV ? GV.color2 || GV.color : o.sash, fore, null, GV ? 0.7 : 0);
    }
    b.add(ball(9, 7), GV ? GV.color : o.skin, hand, mx(x, 0.803, 0.004, 0, 0, 0, (GV ? 0.041 : 0.036) * L, (GV ? 0.05 : 0.046) * L, (GV ? 0.047 : 0.042) * L), GV ? 0.25 : 0);
    if (GV) { b.add(tube([[0.862, 0.042], [0.85, 0.052], [0.836, 0.044]].map((r) => [r[0], r[1] * L, r[1] * L, x]), 9), GV.color2 || GV.color, hand, null, 0.8); b.add(ball(7, 5), GV.glow || GV.color2 || GV.color, hand, mx(x + s * 0.036 * L, 0.812, 0.004, 0, 0, 0, 0.018, 0.024, 0.024), GV.glow ? 1.8 : 0.8); } // 손등의 구슬
    if (o.pads) {
      b.add(new THREE.SphereGeometry(1, 12, 5, 0, TAU, 0, PI * 0.46), o.pads, (v) => two(B.chest, s > 0 ? B.armL : B.armR, 0.62), mx(x * 1.06, 1.262, 0, 0, 0, s * -0.32, 0.118 * L, 0.088 * L, 0.118 * L), 0.7);
      b.add(tube([[1.272, 0.1 * L, 0.104 * L, x * 1.1], [1.258, 0.112 * L, 0.116 * L, x * 1.1], [1.246, 0.104 * L, 0.108 * L, x * 1.1]], 12), R2, (v) => two(B.chest, s > 0 ? B.armL : B.armR, 0.62), null, 0.5);
      const pad = () => two(B.chest, s > 0 ? B.armL : B.armR, 0.4), tc = o.trim || o.pads; // 전직할수록 어깨가 겹겹이 커지고 뿔이 솟아요
      if (rk >= 3) b.add(new THREE.SphereGeometry(1, 12, 5, 0, TAU, 0, PI * 0.44), tc, pad, mx(x * 1.2, 1.225, 0, 0, 0, s * -0.62, 0.15 * L, 0.09 * L, 0.14 * L), 0.85);
      if (rk >= 4) for (let i = 0; i < rk - 3; i++) for (const z of rk > 4 ? [-0.055, 0.055] : [0]) b.add(new THREE.ConeGeometry(0.036, rk > 4 ? 0.3 : 0.22, 5), tc, pad, mx(x * (1.55 + i * 0.35), 1.39 - i * 0.07, z, z * 3, 0, s * -(0.55 + i * 0.45)), 1.35);
    }
  }

  // 등에 걸친 것
  const lo = rk >= 3 ? 0.2 : 0.34, fl = 1 + Math.max(0, rk - 2) * 0.09; // 3차부터 땅에 끌릴 만큼 길고, 4차부터 단이 빛나요
  if (o.cloak) b.add(tube(dense([[1.315, 0.13 * W, 0.105], [1.24, 0.2 * W, 0.16], [1.05, 0.23 * W, 0.2], [0.78, 0.262 * W * fl, 0.246 * fl], [0.5, 0.295 * W * fl, 0.288 * fl], [lo, 0.31 * W * fl, 0.305 * fl]], 2), 12, { arc: [PI * 0.6, PI * 1.4], fold: [9, 0.035] }), (v, c) => { c.set(o.cloak); if (v.y < lo + 0.03 && o.trim) c.set(o.trim); else c.multiplyScalar(lerp(0.7, 1, clamp((v.y - lo) / 0.9, 0, 1))); }, capeSkin, null, rk >= 4 ? (v) => (v.y < lo + 0.03 ? 1.7 : 0) : 0);
  if (rk >= 3) { // 앞으로 늘어진 자락과 허리의 패
    const c3 = new Color(o.cloak || o.robe2), c4 = new Color(o.trim || R2);
    b.add(tube([[0.88, 0.152 * T, 0.126 * T], [0.8, 0.176 * T, 0.15 * T], [0.66, 0.206 * T, 0.182 * T], [0.5, 0.236 * T, 0.212 * T], [0.34, 0.263 * T, 0.24 * T], [0.19, 0.296 * T, 0.273 * T]], 8, { arc: [-0.4, 0.4] }), (v, c) => { c.copy(Math.abs(Math.atan2(v.x, v.z)) > 0.33 || v.y < 0.2 ? c4 : c3); }, skirtSkin, null, 0.25);
    b.add(new THREE.CylinderGeometry(0.048, 0.048, 0.02, 10), o.trim || '#d9a63f', B.hip, mx(0, 0.908, 0.142 * T, PI / 2), 1); b.add(ball(8, 6), o.sash, B.hip, mx(0, 0.908, 0.154 * T, 0, 0, 0, 0.026, 0.026, 0.014), rk >= 4 ? 1.9 : 0.6);
  }
  if (rk >= 5) for (const s of [1, -1]) { // 세운 깃과 어깨 뒤로 흐르는 긴 띠 둘
    b.add(tube([[1.56, 0.25, 0.24], [1.44, 0.19, 0.185], [1.31, 0.12, 0.105]], 8, { arc: s > 0 ? [PI * 0.36, PI * 0.86] : [PI * 1.14, PI * 1.64] }), (v, c) => { c.set(v.y > 1.52 ? o.trim || o.robe2 : o.cloak || o.robe2); }, B.chest, null, (v) => (v.y > 1.52 ? 1.5 : 0.1));
    b.add(tube(dense([[1.3, 0.03, 0.006, s * 0.17, -0.14], [1.05, 0.036, 0.006, s * 0.25, -0.26], [0.75, 0.04, 0.006, s * 0.31, -0.35], [0.4, 0.038, 0.005, s * 0.36, -0.42], [0.12, 0.006, 0.003, s * 0.4, -0.45]], 2), 6), o.trim || o.sash, capeSkin, null, 1.55);
  }
  if (o.cape === 'straw') {
    for (const [y0, r, l, col] of [[1.33, 0.12, 0.3, '#c2a565'], [1.2, 0.19, 0.34, '#a88b4e']]) b.add(tube(dense([[y0, r * W, r * 0.8], [y0 - l * 0.4, (r + 0.08) * W, r * 0.8 + 0.075], [y0 - l, (r + 0.13) * W, r * 0.8 + 0.12]], 2), 22, { arc: [PI * 0.5, PI * 1.5], wave: (i, j, R) => (j === R - 1 ? (i % 2 ? 0.045 : -0.02) : 0) }), (v, c, i) => { c.set(col).multiplyScalar(0.82 + 0.3 * ((i * 7919) % 13) / 13); }, (v) => two(B.chest, B.cape, smooth(1.2, 0.9, v.y) * 0.7));
  }
  if (o.cape === 'tiger') {
    b.add(tube(dense([[1.345, 0.09, 0.085], [1.305, 0.2 * W, 0.155 * T], [1.22, 0.245 * W, 0.19 * T], [1.05, 0.25 * W, 0.215 * T], [0.88, 0.235 * W, 0.225 * T], [0.74, 0.16 * W, 0.215 * T]], 4), 26, { arc: [PI * 0.42, PI * 1.58] }), (v, c) => {
      const a = Math.atan2(v.x, v.z), st = Math.sin(v.y * 46 + Math.sin(a * 5) * 1.6 + a * a * 0.4);
      c.set(st > 0.35 ? '#2b1b13' : '#cf7f2c'); if (v.y < 0.8 || v.y > 1.325) c.set('#ead9b8');
    }, capeSkin);
  }
  if (o.cape === 'fur') { // 털가죽: 옷이 밝으면 잿빛, 어두우면 흰빛
    const q = new Color(o.robe), fur = q.r + q.g + q.b > 1.5 ? '#7f8ea2' : '#ece6da', ruff = q.r + q.g + q.b > 1.5 ? '#f4f8fc' : '#c9bda8', fuzz = (hex) => (v, c, i) => { c.set(hex).multiplyScalar(0.8 + 0.34 * ((i * 7919) % 13) / 13); };
    b.add(tube(dense([[1.345, 0.1, 0.095], [1.31, 0.2 * W, 0.16 * T], [1.21, 0.262 * W, 0.205 * T], [1.06, 0.285 * W, 0.238 * T], [0.88, 0.29 * W, 0.262 * T], [0.68, 0.265 * W, 0.272 * T]], 2), 26, { arc: [PI * 0.42, PI * 1.58], wave: (i, j, R) => (j === R - 1 ? (i % 2 ? 0.055 : -0.03) : j % 2 ? (i % 2 ? 0.012 : -0.012) : 0) }), fuzz(fur), capeSkin);
    b.add(tube([[1.37, 0.09, 0.09], [1.352, 0.15 * W, 0.135 * T], [1.3, 0.2 * W, 0.172 * T], [1.245, 0.18 * W, 0.15 * T]], 22, { wave: (i, j) => (j ? (i % 2 ? 0.016 : -0.014) : 0), flat: true }), fuzz(ruff), B.chest);
  }

  buildHead(b, o);
  buildWeapon(b, o, ax);
  if (o.hero && held === 'claw') { // 독이 든 호리병
    const gx = 0.168 * T, gl = '#7c8f3a'; b.add(ball(10, 8), gl, B.hip, mx(gx, 0.8, 0.085, 0, 0, 0.12, 0.052, 0.054, 0.052)); b.add(ball(9, 7), gl, B.hip, mx(gx * 0.98, 0.868, 0.083, 0, 0, 0.12, 0.034, 0.034, 0.034));
    b.add(new THREE.CylinderGeometry(0.011, 0.014, 0.03, 7), '#5a2a1e', B.hip, mx(gx * 0.965, 0.908, 0.082, 0, 0, 0.12)); b.add(tube([[0.845, 0.03], [0.838, 0.036], [0.83, 0.03]].map((r) => [r[0], r[1], r[1], gx * 0.99, 0.084]), 9), '#b5402f', B.hip);
  } else if (o.hero && held === 'daggers') { // 허리춤에 꽂은 비도와 등 뒤의 단검집 둘
    for (let i = 0; i < 4; i++) { const a = -0.95 + i * 0.3, px = Math.sin(a) * 0.162 * T, pz2 = Math.cos(a) * 0.137 * T; b.add(box(), o.blade.blade, B.hip, mx(px, 0.872, pz2, -0.1, a, 0, 0.014, 0.085, 0.007), 0.85); b.add(ball(6, 5), o.blade.guard, B.hip, mx(px, 0.92, pz2, 0, 0, 0, 0.012, 0.012, 0.01), 0.7); }
    for (const s of [1, -1]) b.add(new THREE.CylinderGeometry(0.019, 0.015, 0.3, 8), o.blade.grip, B.hip, mx(s * 0.05, 0.9, -0.15 * T, 0, 0, s * 1.05));
  } else if (o.hero && held === 'pike') { // 허리 뒤에 엇갈려 꽂은 짧은 투창 둘과 왼쪽 허리의 밧줄
    for (const s of [1, -1]) { const m = mx(s * 0.02, 0.93, -0.15 * T, 0, 0, s * 0.95); b.add(new THREE.CylinderGeometry(0.011, 0.011, 0.36, 6), o.blade.grip, B.hip, m); b.add(new THREE.ConeGeometry(0.022, 0.085, 4), o.blade.blade, B.hip, m.clone().multiply(mx(0, 0.22, 0, 0, 0, 0, 1, 1, 0.5)), 0.85); b.add(ball(6, 5), '#b5402f', B.hip, m.clone().multiply(mx(0, 0.168, 0, 0, 0, 0, 0.021))); }
    b.add(new THREE.TorusGeometry(0.052, 0.013, 5, 10), '#b89a63', B.hip, mx(0.168 * T, 0.8, 0.06, 0.1, PI / 2 - 0.25, 0));
  } else if (o.hero && held === 'broad') { // 왼쪽 허리의 불씨 항아리와 앞의 넓은 띠쇠
    const gx = 0.172 * T, jar = (rows, n, c, m = 0) => b.add(tube(rows.map((r) => [r[0], r[1], r[1], gx, 0.06]), n), c, B.hip, null, m);
    jar([[0.94, 0.004], [0.935, 0.02], [0.915, 0.026], [0.9, 0.02], [0.885, 0.034], [0.85, 0.066], [0.79, 0.072], [0.73, 0.05], [0.72, 0.004]], 10, '#5f3320', 0.15); jar([[0.905, 0.024], [0.898, 0.031], [0.888, 0.027]], 9, '#c9973f', 0.8); jar([[0.948, 0.002], [0.942, 0.016], [0.936, 0.02]], 8, '#ff8a3a', 2.2); jar([[0.812, 0.0725], [0.8, 0.0745], [0.788, 0.0735]], 10, '#ff7a2a', 1.8);
    if (rk < 3) b.add(box(), o.blade.guard, B.hip, mx(0, 0.91, 0.137 * T, 0, 0, 0, 0.11, 0.07, 0.02), 0.9);
  } else if (o.hero && held === 'pair') { // 허리 뒤에 엇갈려 꽂은 짧은 칼집 둘
    for (const s of [1, -1]) { const m = mx(s * 0.035, 0.9, -0.155 * T, 0.12, 0, s * 1.0); b.add(new THREE.CylinderGeometry(0.019, 0.014, 0.46, 8), o.blade.grip, B.hip, m); for (const [q, r] of [[0.222, 0.023], [0.05, 0.021], [-0.222, 0.018]]) b.add(new THREE.CylinderGeometry(r, r, 0.03, 8), o.blade.guard, B.hip, m.clone().multiply(mx(0, q, 0)), 0.85); }
  } else if (o.hero && held === 'fist') { // 배의 둥근 쇠판과 오른쪽 허리에 감아 단 천 두루마리
    if (rk < 3) { b.add(new THREE.CylinderGeometry(0.058, 0.058, 0.02, 10), o.blade.guard, B.hip, mx(0, 0.91, 0.137 * T, PI / 2), 0.95); b.add(ball(7, 5), o.blade.glow || '#ffcf7a', B.hip, mx(0, 0.91, 0.15 * T, 0, 0, 0, 0.024, 0.024, 0.014), o.blade.glow ? 1.9 : 0.8); }
    for (const [z, c] of [[0.05, '#f0e4cc'], [-0.03, '#c8453a']]) b.add(new THREE.CylinderGeometry(0.036, 0.036, 0.07, 9), c, B.hip, mx(-0.172 * T, 0.846, z, 0, 0, PI / 2)); b.add(tube([[0.85, 0.018, 0.004, -0.205 * T, 0.05], [0.7, 0.022, 0.004, -0.222 * T, 0.055], [0.56, 0.02, 0.003, -0.236 * T, 0.05]], 5), '#f0e4cc', skirtSkin);
  } else if (o.hero && held === 'bow') { // 오른쪽 허리의 화살통과 화살 다섯
    const m = mx(-0.215 * T, 0.78, -0.12, -0.55, 0, 0.1); b.add(tube([[0.2, 0.056, 0.044], [0.17, 0.052, 0.04], [-0.2, 0.04, 0.032], [-0.215, 0.034, 0.028]], 9, { bottom: true }), o.blade.grip, B.hip, m, 0.1); for (const q of [0.185, -0.02, -0.19]) b.add(tube([[q + 0.014, 0.047, 0.036], [q, 0.06, 0.048], [q - 0.014, 0.044, 0.035]], 9), o.blade.guard, B.hip, m.clone(), 0.85);
    for (let i = 0; i < 5; i++) { const a = m.clone().multiply(mx((i - 2) * 0.018, 0.27 + (i % 2) * 0.03, (i % 2 ? 0.014 : -0.012), 0, 0, (2 - i) * 0.07)); b.add(new THREE.CylinderGeometry(0.004, 0.004, 0.2, 4), '#c8a878', B.hip, a); for (const r of [0, PI / 2]) b.add(box(), i % 2 ? '#f4efe0' : o.sash, B.hip, a.clone().multiply(mx(0, 0.055, 0, 0, r, 0, 0.026, 0.08, 0.003)), 0.2); }
  } else if (o.hero && held === 'fan') { // 왼쪽 허리에 꽂은 접은 부채와 매듭 술
    const m = mx(0.158 * T, 0.88, 0.07, 0.25, 0, -0.28); b.add(tube([[0.13, 0.021, 0.011], [-0.11, 0.013, 0.009]], 6, { top: true, bottom: true }), o.blade.grip, B.hip, m); b.add(tube([[0.135, 0.023, 0.013], [0.12, 0.025, 0.015], [0.1, 0.022, 0.012]], 6, { top: true }), o.blade.guard, B.hip, m.clone(), 0.9);
    const gx = 0.172 * T; b.add(new THREE.TorusGeometry(0.026, 0.009, 5, 10), '#8fe0c0', B.hip, mx(gx, 0.8, 0.075, 0, PI / 2 - 0.3, 0), 0.5); b.add(ball(6, 5), o.sash, B.hip, mx(gx, 0.755, 0.078, 0, 0, 0, 0.014)); b.add(tube([[0.75, 0.007, 0.007, gx, 0.08], [0.72, 0.017, 0.015, gx * 1.03, 0.083], [0.59, 0.021, 0.018, gx * 1.12, 0.09]], 6), o.sash, skirtSkin);
  } else if (o.hero && held === 'staff') { // 허리에 두른 굵은 구슬과 늘어뜨린 노란 부적
    for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU + 0.22; b.add(ball(6, 5), i % 7 === 3 ? o.blade.guard : '#6a3a24', B.hip, mx(Math.sin(a) * 0.172 * T, 0.862 - 0.02 * Math.cos(a), Math.cos(a) * 0.147 * T, 0, 0, 0, i % 7 === 3 ? 0.023 : 0.018), i % 7 === 3 ? 0.9 : 0.3); }
    for (const [a, h] of [[-1.15, 0.77], [-0.82, 0.75], [1.2, 0.76]]) { const m = mx(Math.sin(a) * 0.19 * T, h, Math.cos(a) * 0.166 * T, -0.14 * Math.cos(a), a, 0); b.add(box(), '#ffd95a', skirtSkin, m.clone().multiply(mx(0, 0, 0, 0, 0, 0, 0.058, 0.15, 0.004)), 1.1); b.add(box(), '#b0302a', skirtSkin, m.clone().multiply(mx(0, 0.005, 0.0025, 0, 0, 0, 0.008, 0.1, 0.002))); for (const [q, w] of [[0.04, 0.034], [0.01, 0.026], [-0.03, 0.036]]) b.add(box(), '#b0302a', skirtSkin, m.clone().multiply(mx(0, q, 0.0025, 0, 0, 0, w, 0.008, 0.002))); }
  } else if (o.hero) { // 왼쪽 허리의 칼집
    b.add(new THREE.CylinderGeometry(0.02, 0.016, 0.82, 8), o.blade.grip, B.hip, mx(0.165 * T, 0.79, -0.22, 1.12, 0, 0.05));
    b.add(new THREE.CylinderGeometry(0.024, 0.024, 0.05, 8), o.blade.guard, B.hip, mx(0.165 * T, 0.965, 0.13, 1.12, 0, 0.05), 0.8);
    b.add(new THREE.CylinderGeometry(0.02, 0.019, 0.05, 8), o.blade.guard, B.hip, mx(0.165 * T, 0.615, -0.575, 1.12, 0, 0.05), 0.8);
  }
  return b.geo();
}

function buildHead(b, o) {
  const [hx, hy, hz] = HC, H = B.head, col = o.hatColor || '#6b5d49', col2 = o.hatColor2 || o.robe2;
  b.add(ball(18, 14), o.skin, H, mx(hx, hy, hz, 0, 0, 0, HR, HR * 1.06, HR));
  b.add(ball(6, 5), o.skin, H, mx(0, 1.452, hz + HR * 0.99, 0, 0, 0, 0.017, 0.02, 0.016));
  for (const s of [1, -1]) {
    b.add(ball(7, 6), o.skin, H, mx(s * 0.164, 1.462, 0.004, 0, 0, 0, 0.017, 0.032, 0.024));
    if (o.hero) {
      b.add(ball(8, 6), '#1a1416', H, mx(s * 0.058, 1.48, hz + 0.155, 0, s * 0.35, 0, 0.016, 0.026, 0.01));
      b.add(box(), HAIR, H, mx(s * 0.062, 1.524, hz + 0.152, -0.25, s * 0.38, s * 0.26, 0.056, 0.012, 0.012));
    } else { // 가면이 벗겨지면 드러나는 놀란 눈
      b.add(ball(10, 8), '#fbf6ea', H, mx(s * 0.06, 1.487, hz + 0.134, 0, 0, 0, 0.037, 0.043, 0.03));
      b.add(ball(6, 5), '#1a1416', H, mx(s * 0.057, 1.486, hz + 0.163, 0, 0, 0, 0.012, 0.014, 0.008));
      b.add(box(), HAIR, H, mx(s * 0.064, 1.553, hz + 0.138, -0.3, s * 0.35, s * -0.3, 0.05, 0.012, 0.012));
    }
  }
  if (!o.hero) b.add(ball(8, 6), '#5a2320', H, mx(0, 1.402, hz + 0.147, 0, 0, 0, 0.022, 0.018, 0.012));
  else b.add(box(), '#8a5642', H, mx(0, 1.408, hz + 0.152, 0.2, 0, 0, 0.032, 0.007, 0.008));

  // 머리카락
  const hat = o.hat, covered = hat === 'dugeon' || hat === 'horn';
  b.add(new THREE.SphereGeometry(HR * 1.06, 14, 8, PI * 1.5 - 1.92, 3.84, PI * 0.24, PI * 0.42), HAIR, H, mx(hx, hy, hz - 0.004));
  if (!covered) b.add(new THREE.SphereGeometry(HR * 1.07, 16, 6, 0, TAU, 0, PI * 0.31), HAIR, H, mx(hx, hy + 0.002, hz - 0.004, -0.12));
  if (o.hero || hat === 'none') for (const s of [1, -1]) b.add(tube([[1.61, 0.026, 0.016, s * 0.085, 0.13], [1.54, 0.022, 0.014, s * 0.135, 0.118], [1.44, 0.017, 0.012, s * 0.16, 0.1], [1.33, 0.004, 0.004, s * 0.163, 0.108]], 6), HAIR, H);
  const bun = () => b.add(ball(10, 8), HAIR, H, mx(0, 1.688, -0.03, 0, 0, 0, 0.056, 0.05, 0.056));
  const tail = (y = 1.67) => b.add(tube([[y, 0.028, 0.026, 0, -0.1], [y - 0.07, 0.05, 0.042, 0, -0.185], [y - 0.2, 0.053, 0.04, 0, -0.22], [y - 0.36, 0.045, 0.034, 0, -0.23], [y - 0.52, 0.03, 0.022, 0, -0.22], [y - 0.66, 0.004, 0.004, 0, -0.205]], 8, { top: true }), HAIR, ponySkin);
  const ribbons = (c, y = 1.53, long = 1) => { for (const s of [1, -1]) b.add(tube([[y, 0.014, 0.006, s * 0.012, -0.18], [y - 0.11 * long, 0.02, 0.005, s * 0.038, -0.222], [y - 0.24 * long, 0.022, 0.005, s * 0.056, -0.25], [y - 0.37 * long, 0.02, 0.004, s * 0.066, -0.262]], 6), c, ponySkin); };
  const ring = (c, y, r, h, m = 0) => b.add(tube([[y + h, r - 0.008, r - 0.008, 0, hz - 0.004], [y + h * 0.55, r, r, 0, hz - 0.004], [y - h * 0.55, r + 0.002, r + 0.002, 0, hz - 0.004], [y - h, r - 0.006, r - 0.006, 0, hz - 0.004]], 18), c, H, null, m);

  if (hat === 'band') {
    bun(); tail(); ring(col, 1.542, 0.179, 0.022);
    b.add(box(), col2, H, mx(0, 1.543, hz + 0.183, -0.2, 0, 0, 0.05, 0.034, 0.012));
    b.add(tube([[1.655, 0.044, 0.044, 0, -0.03], [1.64, 0.05, 0.05, 0, -0.03], [1.622, 0.05, 0.05, 0, -0.028]], 10), col, H);
    b.add(ball(7, 6), col, H, mx(0, 1.54, -0.178, 0, 0, 0, 0.026, 0.022, 0.018)); ribbons(col);
  } else if (hat === 'satgat' || hat === 'veil') {
    const c = new Color(col);
    b.add(tube(dense([[1.8, 0.004], [1.765, 0.06], [1.68, 0.2], [1.6, 0.35], [1.588, 0.362]].map((r) => [r[0], r[1], r[1], 0, 0]), 2), 24), (v, k, i) => { const r = Math.hypot(v.x, v.z); k.copy(c).multiplyScalar((i % 2 ? 0.86 : 1.02) * (0.8 + 0.3 * clamp((v.y - 1.58) / 0.2, 0, 1))); if (r > 0.352) k.set(col2); }, H, mx(0, 0, 0, 0.05));
    b.add(tube([[1.625, 0.16, 0.16], [1.59, 0.15, 0.15], [1.56, 0.158, 0.158]], 14), col2, H);
    b.add(tube([[1.48, 0.03, 0.026, 0, -0.17], [1.36, 0.05, 0.036, 0, -0.205], [1.2, 0.044, 0.03, 0, -0.22], [1.04, 0.004, 0.004, 0, -0.21]], 8), HAIR, ponySkin);
    if (hat === 'veil') b.add(tube(dense([[1.6, 0.325], [1.46, 0.322], [1.3, 0.33], [1.17, 0.338]].map((r) => [r[0], r[1], r[1], 0, 0]), 2), 22, { arc: [PI * 0.3, PI * 1.7], fold: [13, 0.03] }), grad(col2, 1.17, 1.5, 1.6, 0.9), (v) => two(B.head, B.pony, smooth(1.55, 1.15, v.y) * 0.45));
    else for (const s of [1, -1]) b.add(tube([[1.59, 0.008, 0.008, s * 0.158, 0.03], [1.45, 0.007, 0.007, s * 0.17, 0.05], [1.335, 0.007, 0.007, s * 0.06, 0.13]], 5), o.sash, H);
  } else if (hat === 'silk') {
    b.add(tube([[1.775, 0.04, 0.04, 0, -0.035], [1.765, 0.09, 0.09, 0, -0.03], [1.71, 0.128, 0.128, 0, -0.018], [1.63, 0.158, 0.158, 0, -0.002], [1.55, 0.181, 0.181, 0, 0.006], [1.53, 0.176, 0.176, 0, 0.008]], 18, { top: true }), grad(col, 1.53, 0.82, 1.77, 1.12), H);
    ring(col2, 1.55, 0.183, 0.013, 0.5);
    b.add(ball(9, 7), col2, H, mx(0, 1.6, hz + 0.172, 0, 0, 0, 0.022, 0.028, 0.014), 0.5);
    tail(1.52); ribbons(col, 1.52, 1.35);
  } else if (hat === 'crown') {
    bun(); tail(1.62);
    b.add(tube([[1.765, 0.066, 0.066, 0, -0.03], [1.715, 0.058, 0.058, 0, -0.03], [1.66, 0.064, 0.064, 0, -0.03]], 15, { wave: (i, j) => (j === 0 ? (i % 3 === 0 ? 0.045 : -0.012) : 0), flat: true }), col, H, null, 1);
    b.add(new THREE.CylinderGeometry(0.007, 0.007, 0.27, 6), col2, H, mx(0, 1.7, -0.03, 0, 0, PI / 2), 1);
    for (const s of [1, -1]) b.add(ball(7, 6), col, H, mx(s * 0.137, 1.7, -0.03, 0, 0, 0, 0.016), 1);
    ring(col, 1.55, 0.18, 0.009, 1); b.add(ball(8, 6), '#c8372a', H, mx(0, 1.552, hz + 0.18, 0, 0, 0, 0.015, 0.018, 0.01), 0.4);
  } else if (hat === 'dugeon') {
    b.add(new THREE.SphereGeometry(HR * 1.1, 16, 7, 0, TAU, 0, PI * 0.4), grad(col, 1.52, 0.85, 1.66, 1.1), H, mx(hx, hy + 0.004, hz - 0.004, -0.1));
    ring(new Color(col).multiplyScalar(0.75).getStyle(), 1.527, 0.183, 0.018);
    b.add(ball(7, 6), col, H, mx(0, 1.51, -0.18, 0, 0, 0, 0.03, 0.026, 0.022)); ribbons(col, 1.5, 0.6);
  } else if (hat === 'horn') { // 뿔 투구
    b.add(new THREE.SphereGeometry(HR * 1.13, 16, 7, 0, TAU, 0, PI * 0.42), grad(col2, 1.52, 0.95, 1.68, 1.35), H, mx(hx, hy + 0.004, hz - 0.004, -0.08), 0.7); ring(col, 1.53, 0.192, 0.017, 1);
    b.add(tube([[1.52, 0.188, 0.19], [1.45, 0.212, 0.218], [1.39, 0.222, 0.23], [1.32, 0.25, 0.258]], 14, { arc: [PI * 0.5, PI * 1.5] }), (v, c) => { c.set(v.y < 1.33 ? col : col2); }, H, null, 0.75);
    b.add(tube([[1.7, 0.012, 0.09, 0, 0], [1.665, 0.016, 0.15, 0, 0]], 6, { top: true }), col, H, null, 1);
    for (const s of [1, -1]) b.add(tube([[2.0, 0.003, 0.003, s * 0.2, 0.05], [1.9, 0.017, 0.017, s * 0.268, 0.04], [1.79, 0.029, 0.029, s * 0.283, 0.03], [1.69, 0.039, 0.039, s * 0.24, 0.025], [1.61, 0.047, 0.047, s * 0.155, 0.02]], 8), grad(col, 1.6, 0.7, 1.95, 1.25), H, null, 0.85);
    b.add(new THREE.ConeGeometry(0.034, 0.13, 4), col, H, mx(0, 1.625, hz + 0.178, -0.28, 0, 0, 1, 1, 0.4), 1); b.add(ball(8, 6), '#ff5a3a', H, mx(0, 1.568, hz + 0.19, 0, 0, 0, 0.018, 0.022, 0.012), 1.6);
    tail(1.5);
  } else if (hat === 'topknot') {
    bun(); b.add(tube([[1.66, 0.046, 0.046, 0, -0.03], [1.648, 0.054, 0.054, 0, -0.03], [1.632, 0.05, 0.05, 0, -0.03]], 10), o.sash, H); ribbons(o.sash, 1.63, 0.8);
  } else { // 풀어 헤친 긴 머리
    b.add(tube(dense([[1.58, 0.17, 0.172, 0, 0.006], [1.44, 0.184, 0.184, 0, 0.002], [1.3, 0.178, 0.186, 0, -0.008], [1.16, 0.16, 0.172, 0, -0.035], [1.02, 0.11, 0.13, 0, -0.07]], 2), 14, { arc: [PI * 0.52, PI * 1.48], fold: [15, 0.05] }), grad(HAIR, 1.02, 1.5, 1.58, 1), ponySkin);
  }
}

// ───────── 무기 ─────────
// 손목에서 아래(-y)로 뻗어 있어요. tip, base는 휘두른 자국을 그릴 자리
// 칼 대신 드는 것: claw는 손등에 낀 권갑과 발톱 셋, daggers는 거꾸로 쥔 단검 둘, pike는 두 손으로 쥐는 긴 창, broad는 어깨에 걸치는 크고 넓은 도,
// pair는 두 손에 든 짧은 곧은 검, fist는 두 손을 감싼 쇠 수투, bow는 왼손에 든 활, fan은 오른손에 편 큰 부채, staff는 머리가 둥글고 고리가 달린 석장. 색과 크기는 칼과 같은 값(blade guard grip len wide glow)에서 나와요
// blade.uniq가 0~99면 그 스테이지의 전설 무기예요. 생김새와 빛깔은 uniq_art.js에서 오고 크기만 len과 wide를 따라가요
const KINDS = ['claw', 'daggers', 'pike', 'broad', 'pair', 'fist', 'bow', 'fan', 'staff'], TWO = ['claw', 'daggers', 'pair', 'fist']; // TWO: 두 손에 하나씩
const holdOf = (o) => (o.weapon === 'sword' ? (KINDS.includes(o.blade.kind) ? o.blade.kind : 'sword') : o.weapon);
const uniqOf = (o) => (o.weapon === 'sword' && o.blade.uniq !== null && UNIQ[o.blade.uniq]) || null;
const clawLen = (l) => l.len * 0.3, dagLen = (l) => l.len * 0.37, pikeLen = (l) => 0.62 + l.len * 0.95, broadLen = (l) => l.len * 0.92 + 0.12, broadW = (l) => l.wide * 1.5 + 0.01, BUTT = 0.55; // 창은 손에서 창끝까지. BUTT: 손에서 창 밑까지
const pairLen = (l) => l.len * 0.6, fistK = (l) => 0.92 + (l.len - 0.78) * 0.3, bowLen = (l) => 0.16 + l.len * 0.5, fanLen = (l) => 0.1 + l.len * 0.42, fanA = (l) => Math.min(1.16, 0.98 + (l.wide - 0.034) * 5), staffLen = (l) => 0.58 + l.len * 0.8, staffR = (l) => 0.07 + l.wide * 0.7, BRACE = 0.095; // 활은 줌에서 고자까지, 부채는 사북에서 살 끝까지와 편 각의 반, 석장은 손에서 머리 끝까지와 고리의 반지름. BRACE: 왼손에서 시위까지
// 전설 무기의 크기(미터): [날 길이, 날 폭의 반, 날 두께의 반, 코등이 그림 한 칸, 손에서 날 밑까지]
const UDIM = {
  sword: (l) => [l.len, l.wide * 0.9 + 0.014, 0.011, 0.0088, 0.075], broad: (l) => [l.len * 0.92 + 0.1, l.wide * 1.25 + 0.02, 0.012, 0.0098, 0.07], pike: (l) => [0.3 + l.len * 0.12, l.wide * 0.9 + 0.012, 0.011, 0.008, 0],
  daggers: (l) => [l.len * 0.425, l.wide * 0.7 + 0.008, 0.008, 0.0058, 0.058], claw: (l) => [l.len * 0.345, l.wide * 0.36 + 0.004, 0.007, 0.0056, 0.047],
  pair: (l) => [l.len * 0.62, l.wide * 0.78 + 0.01, 0.01, 0.0066, 0.068], fist: (l) => [l.len * 0.26, l.wide * 0.55 + 0.008, 0.008, 0.0058, 0.05], bow: (l) => [l.len * 0.34, l.wide * 0.6 + 0.008, 0.009, 0.0058, bowLen(l) * 0.78],
  fan: (l) => [fanLen(l) * 0.42, l.wide * 0.42 + 0.007, 0.006, 0.0052, fanLen(l) * 0.74], staff: (l) => [0.26 + l.len * 0.1, l.wide * 0.85 + 0.011, 0.011, 0.0074, 0],
};
function udim(l, held) { const [L0, W0, th, k, y] = (UDIM[held] || UDIM.sword)(l), [a, b] = uniqScale(l.uniq, held), L = L0 * Math.min(a, 1.16); return { L, W: W0 * b, th, k, y: held === 'pike' ? pikeLen(l) - L : held === 'staff' ? staffLen(l) - L : y, a: held === 'fan' ? fanA(l) : 0 }; }
// 손에서 본 자리: 날들이 놓일 곳(list)과 코등이가 놓일 곳(crest). s는 왼손이 1, 오른손이 -1
function seats(held, s, d) {
  if (held === 'claw') return { list: [-1, 0, 1].map((k) => mx(s * 0.024, -d.y, 0.004 + k * 0.043, PI - k * 0.12, s * 2.24, 0)), crest: mx(s * 0.05, -0.012, 0.004, PI, s * PI / 2, 0) };
  if (held === 'fist') return { list: [mx(s * 0.074, d.y, 0.004, PI, s * PI / 2, 0)], crest: mx(s * 0.078, -0.006, 0.004, PI, s * PI / 2, 0) }; // 손등판에 뉘어 마디 앞으로 내밀어요
  if (held === 'pair') { const m = mx(0, -d.y, 0, PI, s > 0 ? PI : 0, 0); return { list: [m], crest: m }; }
  if (held === 'bow') return { list: [1, -1].map((q) => mx(0, 0.085, q * d.y, q * (PI / 2 + 0.16), q * PI / 2, 0)), crest: mx(0, -0.045, 0, PI, PI / 2, 0) }; // 활대의 위아래 끝. 날이 활의 결을 따라 누워요
  if (held === 'fan') return { list: [-1, -0.5, 0, 0.5, 1].map((k) => mx(Math.sin(k * d.a) * d.y, -Math.cos(k * d.a) * d.y, 0, PI, 0, -k * d.a)), crest: mx(0, -0.1, 0, PI, 0, 0) }; // 부챗살 다섯의 끝
  const m = held === 'daggers' ? mx(0, -0.012, 0.004 - d.y, -PI / 2, -PI / 2 + s * 0.7, 0) : mx(0, -d.y, 0, PI, 0, 0); return { list: [m], crest: m };
}
function addShell(b, s, skin, m) { // uniq_art.js가 돌려준 세모들을 몸에 붙여요
  if (!s.P.length) return; const g = new BufferGeometry(), K = {}; g.setAttribute('position', new Float32BufferAttribute(s.P, 3)); g.computeVertexNormals();
  b.add(g, (v, c, i) => { const h = s.C[i]; c.copy(K[h] || (K[h] = new Color(h))); }, skin, m, (v, i) => s.M[i]);
}
const CAPS = { claw: [40, 70], daggers: [190, 110], pair: [190, 110], fist: [110, 70], bow: [150, 110], fan: [46, 110] }; // 날 하나와 코등이에 쓰는 세모의 끝수. 없으면 400, 220
function buildUniq(b, l, held, s, ax, bone) { // 전설 무기의 날과 코등이. 두 손에 드는 것은 한 손씩
  const d = udim(l, held), [c0, c1] = CAPS[held] || [400, 220], { list, crest } = seats(held, s, d), at = (m) => mx(s * ax, 0.815, 0).multiply(m);
  for (const m of list) addShell(b, uniqBlade(l.uniq, held, d.L, d.W, d.th, c0), bone, at(m));
  addShell(b, uniqCrest(l.uniq, held, d.k, c1), bone, at(crest));
}
function buildClaw(b, l, s, ax, gv, u) {
  if (u) { // 전설: 가벼운 팔목 보호대와 손등 판만 두고 발톱과 문양은 윤곽대로
    const hand = s > 0 ? B.handL : B.handR, fore = s > 0 ? B.foreL : B.foreR, x = s * ax, dark = dye(u.q, '#1a120c', 0.3);
    b.add(tube([[0.995, 0.056], [0.975, 0.066], [0.875, 0.06], [0.855, 0.05]].map((r) => [r[0], r[1], r[1], x]), 8), dark, fore, null, 0.3);
    b.add(tube([[0.985, 0.06], [0.972, 0.073], [0.958, 0.06]].map((r) => [r[0], r[1], r[1], x]), 8), u.d, fore, null, 1.2);
    b.add(ball(7, 5), gv ? gv.color : dark, hand, mx(x, 0.802, 0.004, 0, 0, 0, 0.047, 0.057, 0.053), gv ? 0.3 : 0.1); b.add(box(), u.d, hand, mx(x + s * 0.022, 0.768, 0.004, 0, 0, 0, 0.044, 0.026, 0.118), 1.1);
    buildUniq(b, l, 'claw', s, ax, hand); return;
  }
  const hand = s > 0 ? B.handL : B.handR, fore = s > 0 ? B.foreL : B.foreR, x = s * ax, n = clawLen(l), w = l.wide * 0.38, bc = new Color(l.blade);
  b.add(tube([[0.995, 0.056], [0.98, 0.064], [0.93, 0.066], [0.87, 0.058], [0.855, 0.05]].map((r) => [r[0], r[1], r[1], x]), 10), l.grip, fore); // 팔목 보호대
  for (const y of [0.972, 0.884]) b.add(tube([[y + 0.011, 0.062], [y, 0.07], [y - 0.011, 0.062]].map((r) => [r[0], r[1], r[1], x]), 10), l.guard, fore, null, 0.85);
  b.add(ball(9, 7), gv ? gv.color : l.grip, hand, mx(x, 0.802, 0.004, 0, 0, 0, 0.046, 0.056, 0.052), gv ? 0.3 : 0); // 장갑
  b.add(ball(9, 7), l.guard, hand, mx(x + s * 0.032, 0.808, 0.004, 0, 0, 0, 0.024, 0.052, 0.048), 0.85); // 손등 판
  b.add(box(), l.guard, hand, mx(x + s * 0.02, 0.762, 0.004, 0, 0, 0, 0.046, 0.024, 0.098), 0.85);
  for (const k of [-1, 0, 1]) { // 살짝 휜 발톱 셋
    const z = 0.004 + k * 0.034, y = 0.768; b.add(tube([[y, w, w * 0.62, x + s * 0.02, z], [y - n * 0.42, w * 0.92, w * 0.52, x + s * 0.042, z * 1.2], [y - n * 0.78, w * 0.6, w * 0.34, x + s * 0.04, z * 1.35], [y - n, 0.0015, 0.001, x + s * 0.02, z * 1.42]], 4, { flat: true }), (v, c) => { c.copy(bc).multiplyScalar(0.8 + 0.35 * clamp((y - v.y) / n, 0, 1)); }, hand, null, 0.85);
  }
}
function buildDagger(b, l, s, ax, u) { // 손잡이는 주먹을 지나고 날은 새끼손가락 쪽(-z)으로 나와요
  if (u) {
    const hand = s > 0 ? B.handL : B.handR, x = s * ax; b.add(tube([[0.082, 0.014], [0.064, 0.0175], [-0.054, 0.0165]], 7, { top: true }), dye(u.q, '#1a120c', 0.3), hand, mx(x, 0.803, 0.004, PI / 2, PI / 2, 0));
    b.add(ball(6, 5), u.d, hand, mx(x, 0.803, 0.092, 0, 0, 0, 0.022, 0.022, 0.018), 1.2); buildUniq(b, l, 'daggers', s, ax, hand); return;
  }
  const hand = s > 0 ? B.handL : B.handR, x = s * ax, n = dagLen(l), w = l.wide * 0.64, m = () => mx(x, 0.803, 0.004, PI / 2, PI / 2, 0);
  b.add(tube([[0.075, 0.013], [0.06, 0.0165], [0, 0.015], [-0.052, 0.0155]], 8, { top: true }), l.grip, hand, m());
  b.add(ball(8, 6), l.guard, hand, mx(x, 0.803, 0.084, 0, 0, 0, 0.021, 0.021, 0.018), 0.9);
  b.add(box(), l.guard, hand, mx(x, 0.803, -0.056, 0, 0, 0, 0.03, 0.105, 0.017), 0.9);
  b.add(bladePath([[0, -0.062], [-0.004, -0.062 - n * 0.4], [-0.014, -0.062 - n * 0.76], [-0.036, -0.062 - n]], [w * 0.82, w, w * 0.86, 0.002], 0.0075), l.blade, hand, m(), 0.85);
}
const REACH = { sword: null, club: [0.34, 0.76], sickle: [0.2, 0.44], sickles: [0.2, 0.44], spear: [0.85, 1.32], dao: [0.3, 0.9], maul: [0.6, 0.98], glaive: [0.8, 1.4], twin: [0.25, 0.9], none: [0.05, 0.1] };
function buildPike(b, l, ax, u) { // 긴 창. 자루는 손을 지나 뒤로도 뻗어요
  const S = B.pole, y = 0.815, at = (r) => r.map((q) => [y + q[0], q[1], q[2] === undefined ? q[1] : q[2], -ax]), f = pikeLen(l), n = u ? udim(l, 'pike').y : f - 0.2 - l.len * 0.14, h = f - n, w = l.wide * 0.95 + 0.004;
  const wood = u ? dye(u.q, '#3a2618', 0.35) : l.grip, iron = u ? u.d : l.guard, lit = u ? 1.2 : 0.9; // n: 손에서 창날 밑까지
  b.add(tube(at([[BUTT - 0.07, 0.0165], [0, 0.0175], [-n, 0.0165]]), 7), dye(wood, '#ffffff', 0.08), S); b.add(tube(at([[0.26, 0.017], [0.25, 0.0205], [-0.2, 0.0205], [-0.21, 0.017]]), 7), dye(wood, '#120c07', 0.45), S); // 손이 오가는 데는 가죽을 감아요
  b.add(tube(at([[BUTT, 0.002], [BUTT - 0.05, 0.021], [BUTT - 0.12, 0.023], [BUTT - 0.135, 0.016]]), 7), iron, S, null, lit); for (const q of [0.29, -0.24]) b.add(tube(at([[q + 0.014, 0.017], [q, 0.025], [q - 0.014, 0.017]]), 7), iron, S, null, lit);
  b.add(tube(at([[-n + 0.1, 0.017], [-n + 0.08, 0.026], [-n, 0.022]]), 7), iron, S, null, lit); b.add(tube(at([[-n + 0.17, 0.014], [-n + 0.15, 0.056], [-n + 0.08, 0.05], [-n + 0.04, 0.02]]), 9), u ? dye(u.c, '#1a120c', 0.12) : '#b5402f', S, null, u ? 1.15 : 0); // 술
  if (u) { buildUniq(b, l, 'pike', -1, ax, S); return; }
  b.add(box(), iron, S, mx(-ax, y - n, 0, 0, 0, 0, 0.105, 0.02, 0.032), 1);
  b.add(tube(at([[-n, 0.015, 0.013], [-n - h * 0.3, w, 0.012], [-n - h * 0.62, w * 0.82, 0.01], [-f, 0.002, 0.001]]), 4, { flat: true }), l.blade, S, null, 0.9);
}
function buildBroad(b, l, ax, u) { // 크고 넓은 도. +x가 날이고 끝은 등 쪽으로 젖혀져요
  const S = B.pole, x = -ax, y = 0.815, at = (r) => r.map((q) => [y + q[0], q[1], q[2] === undefined ? q[1] : q[2], x]), n = broadLen(l), w = broadW(l), grip = u ? dye(u.q, '#1a120c', 0.3) : l.grip, iron = u ? u.d : l.guard, lit = u ? 1.2 : 1;
  b.add(tube(at([[0.17, 0.017], [0.15, 0.0205], [0.04, 0.019], [-0.062, 0.021]]), 8, { top: true }), grip, S); for (const q of [0.12, 0.055, -0.01]) b.add(tube(at([[q + 0.012, 0.0195], [q, 0.024], [q - 0.012, 0.0195]]), 7), dye(grip, '#ffffff', 0.22), S);
  b.add(new THREE.TorusGeometry(0.036, 0.0095, 4, 9), iron, S, mx(x, y + 0.206, 0), lit); b.add(tube(at([[0.235, 0.006], [0.255, 0.03, 0.008], [0.37, 0.036, 0.006], [0.39, 0.004]]).reverse(), 5), u ? dye(u.c, '#1a120c', 0.12) : '#a8322a', S, null, u ? 1.15 : 0); // 고리와 고리에 묶은 천
  if (u) { buildUniq(b, l, 'broad', -1, ax, S); return; }
  b.add(new THREE.CylinderGeometry(0.07, 0.07, 0.016, 12), iron, S, mx(x, y - 0.066, 0), 1);
  const line = [[0, 0], [0.05, 0.3], [0.2, 0.58], [0.16, 0.78], [-0.28, 0.93], [-0.8, 1]], fat = [0.72, 0.82, 1, 1.04, 0.6, 0.03], put = (dx, k) => bladePath(line.map(([a, q], i) => [x + (a + dx * fat[i]) * w, y - 0.076 - q * n]), fat.map((q) => q * k * w), 0.013 * (k > 0.5 ? 1 : 0.62));
  b.add(put(0, 1), l.blade, S, null, 0.8); b.add(put(0.6, 0.42), dye(l.blade, '#ffffff', 0.4), S, null, 1.12); // 숫돌에 갈린 날
  if (l.glow) b.add(bladePath([[x - w * 0.1, y - 0.1], [x + w * 0.02, y - 0.1 - n * 0.5], [x + w * 0.04, y - 0.1 - n * 0.72]], [0.004, 0.009, 0.002], 0.0145), l.glow, S, null, 1.8);
}
function buildPair(b, l, s, ax, u) { // 짧고 곧은 검 하나. 두 손에 똑같이 들어요
  const S = s > 0 ? B.handL : B.handR, x = s * ax, y = 0.815, at = (r) => r.map((q) => [y + q[0], q[1], q[2] === undefined ? q[1] : q[2], x]), n = pairLen(l), w = l.wide * 0.47 + 0.004, bc = new Color(l.blade), iron = u ? u.d : l.guard, lit = u ? 1.2 : 1;
  b.add(tube(at([[0.082, 0.014], [0.066, 0.0175], [0, 0.016], [-0.06, 0.0165]]), 8, { top: true }), u ? dye(u.q, '#1a120c', 0.3) : l.grip, S); b.add(tube(at([[0.03, 0.0165], [0.02, 0.021], [0.01, 0.0165]]), 7), iron, S, null, lit);
  b.add(ball(7, 5), iron, S, mx(x, y + 0.093, 0, 0, 0, 0, 0.021, 0.019, 0.019), lit); b.add(tube(at([[0.106, 0.004], [0.12, 0.014], [0.19, 0.018], [0.205, 0.004]]).reverse(), 6), u ? dye(u.c, '#1a120c', 0.12) : '#5fb8f0', S, null, u ? 1.15 : 0.2);
  if (u) { buildUniq(b, l, 'pair', s, ax, S); return; }
  b.add(box(), iron, S, mx(x, y - 0.066, 0, 0, 0, 0, 0.1, 0.018, 0.034), 1); for (const q of [1, -1]) b.add(ball(6, 5), iron, S, mx(x + q * 0.05, y - 0.071, 0, 0, 0, 0, 0.013), 1);
  b.add(tube(at([[-0.072, w, 0.0068], [-0.072 - n * 0.5, w * 0.96, 0.0062], [-0.072 - n * 0.82, w * 0.88, 0.0055], [-0.072 - n, 0.002, 0.001]]), 4, { flat: true }), (v, c) => { c.copy(bc).multiplyScalar(0.9 + 0.25 * clamp((y - v.y) / 0.6, 0, 1)); }, S, null, 0.85);
}
function buildFist(b, l, s, ax, gv, u) { // 쇠 수투. 손등판과 마디에 굵은 징이 있고 손목과 손등이 빛나요
  const hand = s > 0 ? B.handL : B.handR, fore = s > 0 ? B.foreL : B.foreR, x = s * ax, k = fistK(l), iron = u ? u.d : l.guard, hide = u ? dye(u.q, '#1a120c', 0.3) : l.grip, stud = u ? u.h : l.blade, hot = u ? u.c : l.glow, lit = u ? 1.2 : 0.95, fat = 0.016 + l.wide * 0.09;
  const cuff = (r, c, bone, m) => b.add(tube(r.map((q) => [q[0], q[1] * k, q[1] * k, x]), 10), c, bone, null, m);
  cuff([[1.0, 0.056], [0.982, 0.07], [0.9, 0.075], [0.862, 0.064], [0.85, 0.052]], hide, fore, 0.15); for (const y of [0.978, 0.89]) cuff([[y + 0.013, 0.068], [y, 0.081], [y - 0.013, 0.068]], iron, fore, lit); // 팔목 보호대
  b.add(ball(9, 7), gv ? gv.color : hide, hand, mx(x, 0.798, 0.004, 0, 0, 0, 0.056 * k, 0.063 * k, 0.062 * k), 0.3); // 큼직한 장갑
  b.add(ball(9, 7), iron, hand, mx(x + s * 0.034 * k, 0.804, 0.004, 0, 0, 0, 0.034 * k, 0.06 * k, 0.059 * k), lit); b.add(box(), iron, hand, mx(x + s * 0.006 * k, 0.75, 0.004, 0, 0, 0, 0.064 * k, 0.034, 0.126 * k), lit); // 손등판과 마디쇠
  for (let i = 0; i < 4; i++) b.add(ball(6, 5), stud, hand, mx(x + s * 0.006 * k, 0.732, 0.004 + (i - 1.5) * 0.031 * k, 0, 0, 0, fat, fat * 1.25, fat), u ? 1.4 : 1.1); // 마디마다 굵은 징
  if (!u) for (const [y, z] of [[0.826, -0.026], [0.826, 0.034], [0.782, -0.03], [0.782, 0.038]]) b.add(ball(5, 4), stud, hand, mx(x + s * 0.062 * k, y, z, 0, 0, 0, 0.0115), 1.1);
  cuff([[0.861, 0.05], [0.848, 0.066], [0.835, 0.05]], hot || iron, hand, hot ? 1.9 : 1); if (!u) b.add(ball(7, 5), hot || stud, hand, mx(x + s * 0.068 * k, 0.804, 0.004, 0, 0, 0, 0.013, 0.021, 0.021), hot ? 2.1 : 1.2);
  if (u) buildUniq(b, l, 'fist', s, ax, hand);
}
const bowLine = (H) => [[0, 0], [H * 0.2, -0.028], [H * 0.52, 0.03], [H * 0.82, 0.115], [H, 0.1]]; // 활대의 옆모습. [줌에서 잰 길이, 몸 쪽으로 휜 만큼]
function buildBow(b, l, ax, u) { // 왼손의 활. 활대는 주먹을 앞뒤로 지나고 시위는 팔 쪽에 있어요. 팔을 앞으로 뻗으면 바로 서요
  const S = B.handL, y = 0.803, H = u ? udim(l, 'bow').y : bowLen(l), k = 0.7 + l.wide * 8, m = () => mx(ax, y, 0, 0, -PI / 2, 0), limb = u ? u.m : l.blade, wood = u ? dye(u.q, '#1a120c', 0.25) : l.grip, iron = u ? u.d : l.guard, lit = u ? 1.25 : 0.95, z1 = H * 0.93, c0 = new Color(limb);
  for (const d of [1, -1]) {
    const p = bowLine(H).map((q) => [q[0] * d, q[1]]), w = [0.017, 0.021, 0.02, 0.015, 0.006].map((q) => q * k); b.add(bladePath(p, w, 0.011), (v, c) => { c.copy(c0).multiplyScalar(0.72 + 0.42 * clamp(Math.abs(v.z) / H, 0, 1)); }, S, m(), u ? 1.2 : 0.8);
    b.add(bladePath(p.map((q) => [q[0], q[1] - 0.004]), w.map((q) => q * 0.42), 0.0145), wood, S, m(), 0.1); b.add(ball(7, 5), iron, S, mx(ax, y + 0.104, d * H * 0.985, 0, 0, 0, 0.013, 0.017, 0.02), lit); // 등나무 심과 고자
    b.add(tube([[0.014, 0.018], [0, 0.027], [-0.014, 0.018]], 7), iron, S, mx(ax, y - 0.004, d * 0.082, PI / 2), lit); b.add(tube([[0.012, 0.014], [0, 0.022], [-0.012, 0.014]], 6), iron, S, mx(ax, y + 0.028, d * H * 0.52, PI / 2), lit);
    if (l.glow && !u) b.add(ball(6, 5), l.glow, S, mx(ax, y - 0.028, d * H * 0.24, 0, 0, 0, 0.014, 0.011, 0.034), 2);
    const g = tube([[1, 0.0045], [0, 0.0045]], 3), a = g.attributes.position, n = g.attributes.normal; // 시위 반쪽. 끝은 왼손을, 가운데는 pole 뼈를 따라가요
    for (let i = 0; i < a.count; i++) { const far = d > 0 ? a.getY(i) > 0.5 : a.getY(i) < 0.5, nx = n.getX(i), nz = n.getZ(i); a.setXYZ(i, (far ? ax : -ax) + a.getX(i), 0.815 + (far ? BRACE : 0) - a.getZ(i), far ? d * z1 : 0); n.setXYZ(i, nx, -nz, 0); }
    b.add(g, u ? dye(u.c, '#ffffff', 0.5) : l.glow || '#f4ecd8', (v) => two(v.x > 0 ? B.handL : B.pole, B.hip, 0), null, u || l.glow ? 2 : 1.35);
  }
  b.add(tube([[0.08, 0.016], [0.055, 0.021], [-0.055, 0.021], [-0.08, 0.016]], 8), wood, S, mx(ax, y, 0.002, PI / 2)); b.add(ball(7, 5), u ? u.c : l.glow || iron, S, mx(ax, y - 0.034, 0, 0, 0, 0, 0.012, 0.012, 0.024), u || l.glow ? 1.9 : 1); // 줌통
  if (u) buildUniq(b, l, 'bow', 1, ax, S);
}
function pleat(r0, r1, a0, n) { // 부챗살 사이에 접힌 종이. -y를 가운데로 a0씩 양옆으로 펴요
  const P = [], at = (i, r) => { const a = lerp(-a0, a0, i / n); return [Math.sin(a) * r, -Math.cos(a) * r, (i % 2 ? 0.007 : -0.007) * Math.min(1, r / 0.3)]; };
  for (let i = 0; i < n; i++) { const a = at(i, r0), b = at(i, r1), c = at(i + 1, r1), d = at(i + 1, r0); P.push(...a, ...b, ...c, ...a, ...c, ...d); }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g;
}
function buildFan(b, l, ax, u) { // 활짝 편 큰 부채. 사북이 주먹에 있고 살은 손끝 쪽으로 퍼져요
  const S = B.handR, x = -ax, y = 0.815, R = fanLen(l), a0 = fanA(l), m = () => mx(x, y, 0), at = (r) => r.map((q) => [y + q[0], q[1], q[2] === undefined ? q[1] : q[2], x]), iron = u ? u.d : l.guard, wood = u ? dye(u.q, '#1a120c', 0.2) : l.grip, hot = u ? u.c : l.glow, lit = u ? 1.25 : 0.95;
  const leaf = new Color(u ? dye(u.m, u.c, 0.35) : dye(l.blade, l.glow || l.guard, 0.38)), N = 9; b.add(pleat(R * 0.36, R * 0.8, a0, 16), (v, c) => { c.copy(leaf).multiplyScalar(lerp(0.62, 1.1, clamp((Math.hypot(v.x - x, v.y - y) / R - 0.36) / 0.44, 0, 1))); }, S, m(), u ? 1.15 : 0.35);
  b.add(pleat(R * 0.8, R * 0.86, a0, 16), hot || iron, S, m(), hot ? 1.7 : 0.9); b.add(pleat(R * 0.86, R * 0.93, a0, 16), leaf.clone().multiplyScalar(0.8).getStyle(), S, m(), u ? 1.15 : 0.35);
  for (let i = 0; i < N; i++) { // 살. 양 끝의 겉살은 굵어요
    const a = lerp(-a0, a0, i / (N - 1)), end = i === 0 || i === N - 1; b.add(box(), end ? iron : wood, S, mx(x + Math.sin(a) * R * 0.46, y - Math.cos(a) * R * 0.46, 0, 0, 0, a, end ? 0.017 : 0.008, R * 0.94, end ? 0.024 : 0.018), end ? lit : 0.2);
    if (!u) b.add(bladePath([[0, -R * 0.86], [0, -R], [0, -R * 1.13]], [0.007, 0.011 + l.wide * 0.12, 0.001], 0.0065), l.blade, S, mx(x, y, 0, 0, 0, a), 1.1); // 살 끝의 날
  }
  b.add(new THREE.CylinderGeometry(0.024, 0.024, 0.036, 9), iron, S, mx(x, y - 0.03, 0, PI / 2), lit); b.add(tube(at([[0.06, 0.013], [0.045, 0.018], [-0.02, 0.019], [-0.05, 0.026, 0.014]]), 7, { top: true }), wood, S); b.add(ball(6, 5), hot || iron, S, mx(x, y - 0.03, 0, 0, 0, 0, 0.012, 0.012, 0.024), hot ? 1.9 : 1);
  b.add(tube(at([[0.066, 0.004], [0.085, 0.015], [0.17, 0.02], [0.185, 0.004]]).reverse(), 6), u ? dye(u.c, '#1a120c', 0.12) : '#e8608f', S, null, u ? 1.15 : 0.2); // 매듭 술
  if (u) buildUniq(b, l, 'fan', -1, ax, S);
}
function buildStaff(b, l, ax, u) { // 긴 석장. 둥근 머리에 고리 여럿이 걸려 있어요. 손이 닿는 데는 창과 같아요
  const S = B.pole, x = -ax, y = 0.815, at = (r) => r.map((q) => [y + q[0], q[1], q[2] === undefined ? q[1] : q[2], x]), f = staffLen(l), r = u ? 0.09 : staffR(l), n = u ? udim(l, 'staff').y : f - 2 * r - 0.05, wood = u ? dye(u.q, '#3a2618', 0.35) : l.grip, iron = u ? u.d : l.guard, hot = u ? u.c : l.glow, lit = u ? 1.2 : 0.95;
  b.add(tube(at([[BUTT - 0.07, 0.0165], [0, 0.0175], [-n, 0.0165]]), 7), dye(wood, '#ffffff', 0.08), S); b.add(tube(at([[0.26, 0.017], [0.25, 0.0205], [-0.2, 0.0205], [-0.21, 0.017]]), 7), dye(wood, '#120c07', 0.45), S);
  b.add(tube(at([[BUTT, 0.002], [BUTT - 0.03, 0.026], [BUTT - 0.1, 0.024], [BUTT - 0.115, 0.016]]), 7), iron, S, null, lit); for (const q of [0.29, -0.24, 0.1 - n]) b.add(tube(at([[q + 0.014, 0.017], [q, 0.026], [q - 0.014, 0.017]]), 7), iron, S, null, lit);
  b.add(tube(at([[-n + 0.07, 0.017], [-n + 0.045, 0.031], [-n + 0.015, 0.024], [-n - 0.012, 0.014]]), 8), iron, S, null, lit); // 고리를 받치는 꽃받침
  const cy = y - n - (u ? 0.066 : r), ring = dye(iron, '#ffffff', 0.25); b.add(new THREE.TorusGeometry(r, 0.0115, 5, 16), iron, S, mx(x, cy, 0), lit);
  for (const d of [1, -1]) for (const a of u || l.len < 0.95 ? [1.2, 2] : [0.85, 1.45, 2.05]) b.add(new THREE.TorusGeometry(0.027, 0.0052, 4, 9), ring, S, mx(x + d * (Math.sin(a) * r + 0.013), cy - Math.cos(a) * r + 0.017, 0, 0, d * 0.95, 0), 1.15); // 걸린 고리들
  for (const d of [1, -1]) b.add(box(), u ? dye(u.c, '#fff2c0', 0.35) : '#ffd95a', S, mx(x + d * 0.032, y - n + 0.13, 0.012, 0.08, 0, d * 0.16, 0.034, 0.12, 0.004), 1.15); // 목에 묶은 부적
  if (u) { buildUniq(b, l, 'staff', -1, ax, S); return; }
  b.add(new THREE.TorusGeometry(r * 0.68, 0.0065, 4, 14), l.blade, S, mx(x, cy, 0), 1); b.add(ball(9, 7), hot || l.blade, S, mx(x, cy, 0, 0, 0, 0, r * 0.3), hot ? 2 : 1.15); for (const q of [r * 0.48, -r * 0.48]) b.add(box(), l.blade, S, mx(x, cy + q, 0, 0, 0, 0, 0.012, r * 0.42, 0.012), 1);
  b.add(tube(at([[-f + 0.055, 0.012], [-f + 0.036, 0.021, 0.018], [-f, 0.002]]), 7), l.blade, S, null, 1); // 머리 위의 꼭지
}
function buildWeapon(b, o, ax) {
  const S = B.handR, x = -ax, y = 0.815, at = (r) => r.map((q) => [y + q[0], q[1], q[2] === undefined ? q[1] : q[2], x + (q[3] || 0), q[4] || 0]);
  const wood = '#7a5432', iron = '#7d838b', held = holdOf(o), u = uniqOf(o);
  if (held === 'claw') { for (const s of [1, -1]) buildClaw(b, o.blade, s, ax, o.glove, u); } else if (held === 'daggers') { for (const s of [1, -1]) buildDagger(b, o.blade, s, ax, u); } else if (held === 'pike') buildPike(b, o.blade, ax, u); else if (held === 'broad') buildBroad(b, o.blade, ax, u);
  else if (held === 'pair') { for (const s of [1, -1]) buildPair(b, o.blade, s, ax, u); } else if (held === 'fist') { for (const s of [1, -1]) buildFist(b, o.blade, s, ax, o.glove, u); } else if (held === 'bow') buildBow(b, o.blade, ax, u); else if (held === 'fan') buildFan(b, o.blade, ax, u); else if (held === 'staff') buildStaff(b, o.blade, ax, u); else if (u) { // 전설 검
    b.add(tube(at([[0.095, 0.016], [0.075, 0.02], [0, 0.018], [-0.066, 0.018]]), 8, { top: true }), dye(u.q, '#1a120c', 0.3), S); for (const q of [0.05, 0.005, -0.04]) b.add(tube(at([[q + 0.01, 0.018], [q, 0.0225], [q - 0.01, 0.018]]), 7), dye(u.d, '#ffffff', 0.15), S, null, 0.4);
    b.add(ball(7, 5), u.d, S, mx(x, y + 0.108, 0, 0, 0, 0, 0.027, 0.023, 0.023), 1.25); b.add(tube(at([[0.122, 0.004], [0.14, 0.018], [0.235, 0.024], [0.25, 0.004]]).reverse(), 6), dye(u.c, '#1a120c', 0.12), S, null, 1.15);
    buildUniq(b, o.blade, 'sword', -1, ax, S);
  } else if (o.weapon === 'sword') {
    const l = o.blade, w = l.wide / 2 + 0.004, tip = -0.08 - l.len, bc = new Color(l.blade);
    b.add(tube(at([[0.09, 0.015], [0.07, 0.018], [0, 0.0165], [-0.065, 0.016]]), 8, { top: true }), (v, c) => { c.set(l.grip); if (Math.sin(v.y * 160) > 0) c.multiplyScalar(1.35); }, S);
    b.add(ball(8, 6), l.guard, S, mx(x, y + 0.1, 0, 0, 0, 0, 0.023, 0.02, 0.02), 1);
    b.add(tube(at([[0.118, 0.004], [0.135, 0.016], [0.22, 0.02], [0.235, 0.004]]).reverse(), 7), '#b5402f', S);
    b.add(box(), l.guard, S, mx(x, y - 0.072, 0, 0, 0, 0, 0.13, 0.02, 0.036), 1);
    b.add(tube(at([[-0.08, w, 0.0065], [-0.08 - l.len * 0.5, w * 0.95, 0.006], [tip + l.len * 0.13, w * 0.88, 0.0055], [tip, 0.002, 0.001]]), 4, { flat: true }), (v, c) => { c.copy(bc).multiplyScalar(0.92 + 0.2 * clamp((y - v.y) / 1, 0, 1)); }, S, null, 0.85);
  } else if (o.weapon === 'club') {
    b.add(tube(at([[0.1, 0.018], [0.08, 0.026], [-0.1, 0.027], [-0.42, 0.041], [-0.68, 0.054], [-0.74, 0.046], [-0.755, 0.004]]), 9, { top: true }), (v, c) => { c.set(wood).multiplyScalar(0.85 + 0.25 * Math.sin(v.y * 40 + v.x * 60)); }, S);
    for (const q of [-0.44, -0.6]) b.add(tube(at([[q + 0.018, 0.05], [q, 0.056], [q - 0.018, 0.052]]), 9), iron, S, null, 0.9);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; b.add(new THREE.ConeGeometry(0.012, 0.04, 5), iron, S, mx(x + Math.sin(a) * 0.058, y - 0.68 + (i % 2) * 0.05, Math.cos(a) * 0.058, PI / 2 * Math.cos(a), 0, -PI / 2 * Math.sin(a)), 0.9); }
  } else if (o.weapon === 'sickle' || o.weapon === 'sickles') {
    const one = (bone, hx, d) => {
      b.add(tube([[y + 0.09, 0.013], [y - 0.1, 0.015], [y - 0.4, 0.014]].map((r) => [r[0], r[1], r[1], hx]), 7, { top: true }), wood, bone);
      b.add(tube([[y - 0.34, 0.019], [y - 0.4, 0.021]].map((r) => [r[0], r[1], r[1], hx]), 7), iron, bone, null, 0.9);
      b.add(bladePath([[0, -0.38], [0.075, -0.435], [0.155, -0.43], [0.22, -0.375], [0.25, -0.29], [0.245, -0.2]].map((p) => [hx + p[0] * d, y + p[1]]), [0.024, 0.03, 0.028, 0.023, 0.015, 0.002], 0.006), '#c4cbd1', bone, null, 0.9);
    };
    one(B.handR, -ax, 1); if (o.weapon === 'sickles') one(B.handL, ax, -1);
  } else if (o.weapon === 'spear') {
    b.add(tube(at([[0.58, 0.013], [0.56, 0.016], [-0.4, 0.016], [-1.02, 0.015]]), 7, { top: true }), wood, S);
    b.add(tube(at([[-0.86, 0.016], [-0.88, 0.046], [-0.95, 0.04], [-1.0, 0.018]]), 9), '#b5402f', S);
    b.add(tube(at([[-1.0, 0.014, 0.012], [-1.07, 0.038, 0.009], [-1.15, 0.033, 0.008], [-1.33, 0.002, 0.001]]), 4, { flat: true }), '#cfd6dc', S, null, 0.9);
  } else if (o.weapon === 'dao') {
    b.add(tube(at([[0.12, 0.018], [0.1, 0.02], [-0.06, 0.018]]), 8, { top: true }), '#3a2418', S);
    b.add(new THREE.CylinderGeometry(0.052, 0.052, 0.014, 12), '#b98a34', S, mx(x, y - 0.066, 0), 1);
    b.add(tube(at([[0.13, 0.006], [0.15, 0.024, 0.01], [0.3, 0.03, 0.008], [0.32, 0.004]]).reverse(), 6), '#a8322a', S);
    b.add(bladePath([[0, -0.07], [0.002, -0.28], [0.01, -0.52], [0.024, -0.72], [0.05, -0.9]].map((p) => [x + p[0], y + p[1]]), [0.03, 0.036, 0.046, 0.05, 0.002], 0.008), '#c9ced4', S, null, 0.9);
  } else if (o.weapon === 'maul') {
    b.add(tube(at([[0.24, 0.018], [0.2, 0.022], [-0.7, 0.024]]), 8, { top: true }), wood, S);
    b.add(tube(at([[0.02, 0.026], [-0.12, 0.026]]), 8), '#3a2418', S);
    b.add(new THREE.IcosahedronGeometry(0.16, 1), '#5c626a', S, mx(x, y - 0.82, 0), 0.9);
    b.add(tube(at([[-0.79, 0.162], [-0.82, 0.172], [-0.85, 0.162]]), 14), '#b98a34', S, null, 1);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, u = i % 2 ? 0.07 : -0.07; b.add(new THREE.ConeGeometry(0.02, 0.06, 5), '#8d949c', S, mx(x + Math.sin(a) * 0.155, y - 0.82 + u, Math.cos(a) * 0.155, PI / 2 * Math.cos(a), 0, -PI / 2 * Math.sin(a)), 0.9); }
  } else if (o.weapon === 'glaive') { // 언월도: 긴 자루 끝에 달처럼 휜 넓은 날
    b.add(tube(at([[0.6, 0.004], [0.55, 0.024], [0.5, 0.017], [-0.4, 0.017], [-0.86, 0.017]]), 7), '#4a2a1e', S); for (const q of [0.42, -0.5]) b.add(tube(at([[q + 0.02, 0.02], [q, 0.024], [q - 0.02, 0.02]]), 7), '#d0a240', S, null, 1);
    b.add(tube(at([[-0.82, 0.02], [-0.85, 0.05], [-0.9, 0.046], [-0.94, 0.02]]), 9), '#d0a240', S, null, 1); b.add(tube(at([[-0.72, 0.017], [-0.75, 0.048], [-0.83, 0.036]]), 8), o.sash, S);
    b.add(bladePath([[0.0, -0.9], [0.012, -1.0], [0.026, -1.12], [0.06, -1.25], [0.115, -1.36], [0.19, -1.45]].map((p) => [x + p[0], y + p[1]]), [0.034, 0.068, 0.088, 0.08, 0.05, 0.002], 0.009), '#d5dbe2', S, null, 0.9);
    b.add(bladePath([[-0.04, -1.04], [-0.1, -1.06], [-0.15, -1.13]].map((p) => [x + p[0], y + p[1]]), [0.034, 0.022, 0.002], 0.007), '#d5dbe2', S, null, 0.9); // 등에 돋은 가시
  } else if (o.weapon === 'twin') { // 쌍검
    for (const s of [1, -1]) {
      const bone = s > 0 ? B.handL : B.handR, hx = s * ax, up = (r) => r.map((q) => [y + q[0], q[1], q[2] === undefined ? q[1] : q[2], hx]);
      b.add(tube(up([[0.09, 0.014], [0.07, 0.017], [0, 0.0155], [-0.065, 0.015]]), 8, { top: true }), '#2c1c1a', bone); b.add(ball(8, 6), '#d0a240', bone, mx(hx, y + 0.098, 0, 0, 0, 0, 0.021), 1);
      b.add(tube(up([[0.118, 0.004], [0.14, 0.017], [0.25, 0.022], [0.265, 0.004]]).reverse(), 6), o.sash, bone); b.add(box(), '#d0a240', bone, mx(hx, y - 0.072, 0, 0, 0, 0, 0.115, 0.02, 0.034), 1);
      b.add(tube(up([[-0.08, 0.021, 0.0065], [-0.5, 0.02, 0.006], [-0.78, 0.018, 0.0055], [-0.9, 0.002, 0.001]]), 4, { flat: true }), '#e2e8ef', bone, null, 0.9);
    }
  }
}

// ───────── 가면 ─────────
const MASK_ART = {
  wood(g) {
    face(g, '#b08350', '#7d5630'); g.strokeStyle = 'rgba(80,48,22,.35)'; g.lineWidth = 3;
    for (let i = 0; i < 7; i++) { g.beginPath(); g.moveTo(52 + i * 26, 20); g.bezierCurveTo(40 + i * 27, 90, 66 + i * 24, 160, 50 + i * 27, 244); g.stroke(); }
    eyes(g, 78, 104, 24, 9, 0.18, '#1c120b'); arcMouth(g, 128, 176, 46, 20, '#1c120b'); g.fillStyle = '#e8d3a2'; for (const x of [108, 128, 148]) g.fillRect(x - 6, 178, 12, 10);
    nose(g, '#8d6238');
  },
  pale(g) {
    face(g, '#f1e9d8', '#c9bda4'); dot(g, 70, 150, 19, '#d4573f'); dot(g, 186, 150, 19, '#d4573f');
    eyes(g, 82, 108, 19, 12, -0.12, '#231815'); g.strokeStyle = '#231815'; g.lineWidth = 7; brow(g, 82, 78, 24, -0.25); dot(g, 128, 186, 11, '#a8372b'); nose(g, '#d9ccb2');
  },
  red(g) {
    face(g, '#bd3a2a', '#7c1f17'); g.strokeStyle = '#1d1010'; g.lineWidth = 13; brow(g, 80, 84, 30, 0.42);
    eyes(g, 82, 112, 23, 14, 0.25, '#f3c74f'); dot(g, 84, 113, 7, '#1d1010'); dot(g, 172, 113, 7, '#1d1010'); arcMouth(g, 128, 178, 50, 18, '#2a0d0a', true); fang(g, 96, 182, 1); fang(g, 160, 182, 1); nose(g, '#8f281d');
  },
  ox(g) {
    face(g, '#6e452d', '#3e2416'); g.fillStyle = '#c39768'; g.beginPath(); g.ellipse(128, 186, 62, 46, 0, 0, TAU); g.fill();
    dot(g, 106, 180, 9, '#2a160d'); dot(g, 150, 180, 9, '#2a160d'); g.strokeStyle = '#e3b14a'; g.lineWidth = 8; g.beginPath(); g.arc(128, 202, 19, 0.15 * PI, 0.85 * PI); g.stroke();
    eyes(g, 78, 108, 20, 13, 0.2, '#f6e6c4'); dot(g, 82, 110, 8, '#1a0d08'); dot(g, 174, 110, 8, '#1a0d08'); g.fillStyle = '#e9dcc0'; g.beginPath(); g.moveTo(128, 34); g.lineTo(150, 76); g.lineTo(128, 98); g.lineTo(106, 76); g.fill();
  },
  ghost(g) {
    face(g, '#6b7d99', '#35415a'); g.strokeStyle = '#161c2a'; g.lineWidth = 12; brow(g, 80, 82, 30, 0.5);
    eyes(g, 80, 112, 25, 17, 0.2, '#ffe27a'); dot(g, 84, 114, 8, '#161c2a'); dot(g, 172, 114, 8, '#161c2a'); arcMouth(g, 128, 176, 56, 26, '#161c2a'); fang(g, 98, 178, 1); fang(g, 158, 178, 1); fang(g, 116, 204, -1); fang(g, 140, 204, -1); nose(g, '#46546e');
  },
  fox(g) {
    face(g, '#f6efe3', '#cdbfa8'); g.strokeStyle = '#c23b28'; g.lineWidth = 9;
    for (const s of [1, -1]) { g.beginPath(); g.moveTo(128 + s * 14, 60); g.quadraticCurveTo(128 + s * 50, 74, 128 + s * 78, 58); g.stroke(); for (const d of [0, 16]) { g.beginPath(); g.moveTo(128 + s * 52, 162 + d); g.lineTo(128 + s * 84, 156 + d * 1.4); g.stroke(); } }
    eyes(g, 80, 112, 27, 9, 0.38, '#c23b28'); eyes(g, 80, 112, 20, 5, 0.38, '#1d1210'); g.fillStyle = '#1d1210'; g.beginPath(); g.moveTo(114, 172); g.lineTo(142, 172); g.lineTo(128, 188); g.fill(); g.strokeStyle = '#1d1210'; g.lineWidth = 5; g.beginPath(); g.moveTo(100, 200); g.quadraticCurveTo(114, 212, 128, 194); g.quadraticCurveTo(142, 212, 156, 200); g.stroke();
    dot(g, 128, 52, 12, '#c23b28');
  },
  tiger(g) {
    face(g, '#dd8d30', '#9c5516'); g.fillStyle = '#f6ead2'; g.beginPath(); g.ellipse(128, 188, 58, 42, 0, 0, TAU); g.fill(); g.strokeStyle = '#1f1310'; g.lineWidth = 11; g.lineCap = 'round';
    for (const s of [1, -1]) { for (const [y, l] of [[36, 34], [62, 46]]) { g.beginPath(); g.moveTo(128 + s * 10, y + 8); g.quadraticCurveTo(128 + s * l * 0.7, y - 4, 128 + s * l, y + 10); g.stroke(); } for (const y of [138, 160]) { g.beginPath(); g.moveTo(128 + s * 96, y); g.lineTo(128 + s * 66, y + 6); g.stroke(); } }
    g.beginPath(); g.moveTo(128, 24); g.lineTo(128, 70); g.stroke(); eyes(g, 80, 114, 25, 14, 0.34, '#e8e06a'); dot(g, 84, 114, 8, '#1f1310'); dot(g, 172, 114, 8, '#1f1310'); g.fillStyle = '#7d2a22'; g.beginPath(); g.moveTo(110, 156); g.lineTo(146, 156); g.lineTo(128, 174); g.fill(); arcMouth(g, 128, 190, 42, 20, '#3a120d'); fang(g, 104, 190, 1); fang(g, 152, 190, 1);
  },
  ice(g) { // 얼음을 깎아 만든 탈
    face(g, '#d3efff', '#5f9cc8'); const tri = (c, ...p) => { g.fillStyle = c; for (const s of [1, -1]) { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(128 + s * x, y) : g.moveTo(128 + s * x, y))); g.fill(); } };
    tri('rgba(255,255,255,.75)', [0, 18], [44, 40], [0, 92]); tri('rgba(110,176,220,.55)', [44, 40], [96, 96], [36, 84]); tri('rgba(255,255,255,.6)', [100, 118], [58, 134], [78, 188]); tri('rgba(84,148,200,.6)', [58, 134], [78, 188], [34, 166]); tri('rgba(120,190,232,.6)', [0, 236], [40, 214], [0, 196]);
    g.strokeStyle = '#2f6fa8'; g.lineWidth = 9; brow(g, 80, 84, 32, 0.36); eyes(g, 80, 114, 27, 11, 0.3, '#153a63'); eyes(g, 82, 114, 15, 6, 0.3, '#9ff4ff'); g.fillStyle = '#a5d6f2'; g.beginPath(); g.moveTo(128, 104); g.lineTo(142, 154); g.lineTo(114, 154); g.fill();
    g.strokeStyle = '#1f4f80'; g.lineWidth = 7; g.beginPath(); g.moveTo(98, 186); g.lineTo(128, 178); g.lineTo(158, 186); g.stroke();
  },
  blood(g) { // 붉은 옻칠에 금 무늬
    face(g, '#a5141c', '#43060a'); g.strokeStyle = '#f0c258'; g.lineCap = 'round'; g.lineWidth = 6;
    for (const s of [1, -1]) { const X = (x) => 128 + s * x; g.beginPath(); g.moveTo(X(10), 30); g.bezierCurveTo(X(26), 60, X(58), 40, X(66), 62); g.stroke(); g.beginPath(); g.arc(X(66), 166, 17, 0, TAU * 0.78); g.stroke(); g.beginPath(); g.arc(X(66), 166, 6, 0, TAU); g.stroke(); g.beginPath(); g.moveTo(X(60), 192); g.quadraticCurveTo(X(46), 216, X(16), 228); g.stroke(); g.beginPath(); g.moveTo(X(100), 104); g.lineTo(X(88), 134); g.stroke(); }
    g.lineWidth = 11; brow(g, 80, 86, 32, 0.4); eyes(g, 80, 114, 29, 15, 0.26, '#f0c258'); eyes(g, 80, 114, 23, 10, 0.26, '#170406'); dot(g, 86, 115, 5, '#ffe9a0'); dot(g, 170, 115, 5, '#ffe9a0');
    g.fillStyle = '#f0c258'; g.beginPath(); g.moveTo(128, 40); g.lineTo(141, 64); g.lineTo(128, 92); g.lineTo(115, 64); g.fill(); dot(g, 128, 65, 6, '#a5141c'); nose(g, '#6f0c12'); arcMouth(g, 128, 194, 34, 9, '#170406', true);
  },
  demon(g) { // 검은 귀신 탈
    face(g, '#2b2634', '#09070d'); g.strokeStyle = '#8a4ad8'; g.lineCap = 'round'; g.lineWidth = 5;
    for (const s of [1, -1]) { const X = (x) => 128 + s * x; for (const q of [[[20, 28], [34, 48], [28, 66]], [[96, 128], [76, 144], [84, 170]], [[76, 144], [54, 156], [58, 176]]]) { g.beginPath(); q.forEach(([x, y], i) => (i ? g.lineTo(X(x), y) : g.moveTo(X(x), y))); g.stroke(); } }
    g.strokeStyle = '#d9a63f'; g.lineWidth = 13; brow(g, 78, 82, 34, 0.52); eyes(g, 80, 114, 29, 17, 0.34, '#5a1a12'); eyes(g, 80, 114, 24, 12, 0.34, '#ff5a2a'); eyes(g, 84, 115, 9, 7, 0.34, '#ffe9a0'); nose(g, '#14101a');
    arcMouth(g, 128, 172, 60, 28, '#5a0f14'); fang(g, 90, 176, 1.5); fang(g, 166, 176, 1.5); fang(g, 112, 208, -1); fang(g, 144, 208, -1); fang(g, 128, 196, 0.7);
  },
};
// 7지역부터의 탈 여섯
Object.assign(MASK_ART, {
  sand(g) { // 모래빛 천을 감고 눈만 내놓았어요
    face(g, '#d9bd8a', '#8f7144'); g.lineCap = 'round';
    for (let i = 0; i < 9; i++) { const y = 30 + i * 25; if (y > 86 && y < 134) continue; g.strokeStyle = i % 2 ? 'rgba(110,80,40,.55)' : 'rgba(255,240,205,.55)'; g.lineWidth = 7; g.beginPath(); g.moveTo(14, y + (i % 3) * 7); g.quadraticCurveTo(128, y - 16 + (i % 2) * 30, 244, y + 8 - (i % 3) * 7); g.stroke(); }
    g.fillStyle = '#3a2414'; g.beginPath(); g.moveTo(20, 96); g.quadraticCurveTo(128, 82, 236, 96); g.lineTo(232, 136); g.quadraticCurveTo(128, 124, 24, 136); g.fill();
    eyes(g, 80, 114, 25, 11, 0.16, '#ffe9bd'); dot(g, 84, 114, 8, '#1b6f74'); dot(g, 172, 114, 8, '#1b6f74'); g.fillStyle = '#2f9aa0'; g.beginPath(); g.moveTo(128, 40); g.lineTo(143, 60); g.lineTo(128, 82); g.lineTo(113, 60); g.fill(); dot(g, 128, 60, 6, '#d8fff8');
  },
  gold(g) { // 무덤을 지키는 황금 탈
    face(g, '#f2c34c', '#9a6416'); g.lineCap = 'round'; g.strokeStyle = '#8a5510'; g.lineWidth = 7;
    for (const s of [1, -1]) { const X = (x) => 128 + s * x; for (const [a, b] of [[20, 58], [44, 82], [68, 104]]) { g.beginPath(); g.moveTo(X(a * 0.5), 24 + a * 0.1); g.lineTo(X(b), 22 + a * 0.62); g.stroke(); } g.beginPath(); g.moveTo(X(100), 128); g.quadraticCurveTo(X(84), 176, X(46), 216); g.stroke(); }
    g.strokeStyle = '#3b230a'; g.lineWidth = 9; brow(g, 80, 84, 30, 0.05); eyes(g, 80, 110, 27, 11, 0.02, '#3b230a'); eyes(g, 80, 110, 14, 6, 0.02, '#7ff0e0'); g.fillStyle = '#d29a2a'; g.beginPath(); g.moveTo(128, 88); g.lineTo(143, 154); g.lineTo(113, 154); g.fill();
    g.strokeStyle = '#3b230a'; g.lineWidth = 8; g.beginPath(); g.moveTo(98, 184); g.quadraticCurveTo(128, 192, 158, 184); g.stroke(); dot(g, 128, 54, 13, '#2aa79a'); dot(g, 124, 50, 4, '#dffff8'); g.fillStyle = '#c98e22'; g.fillRect(116, 204, 24, 34);
  },
  clay(g) { // 구운 흙으로 빚은 병사의 얼굴
    face(g, '#b77a55', '#6f442c'); g.strokeStyle = '#7d4c31'; g.lineWidth = 9; brow(g, 80, 86, 26, -0.1); eyes(g, 80, 112, 22, 9, 0, '#5c3521'); eyes(g, 80, 114, 20, 5, 0, '#c98d68'); nose(g, '#8f5a3b');
    g.strokeStyle = '#5c3521'; g.lineWidth = 8; g.lineCap = 'round'; g.beginPath(); g.moveTo(104, 182); g.lineTo(152, 182); g.stroke(); g.lineWidth = 6; for (const s of [1, -1]) { g.beginPath(); g.moveTo(128 + s * 6, 170); g.quadraticCurveTo(128 + s * 30, 166, 128 + s * 42, 184); g.stroke(); }
    g.strokeStyle = 'rgba(58,30,16,.8)'; g.lineWidth = 4; for (const q of [[[186, 26], [170, 60], [190, 84], [178, 104]], [[40, 150], [64, 168], [58, 194], [80, 214]], [[214, 150], [196, 164], [204, 184]]]) { g.beginPath(); q.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); }
    g.fillStyle = 'rgba(230,190,150,.4)'; for (const [x, y, r] of [[90, 48, 12], [160, 150, 9], [60, 134, 8]]) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
  },
  sea(g) { // 비늘 돋은 물고기 탈
    face(g, '#2f86b8', '#123f66'); g.strokeStyle = 'rgba(170,235,255,.5)'; g.lineWidth = 4;
    for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(38 + i * 36 + (j % 2) * 18, 20 + j * 19, 17, 0.1 * PI, 0.9 * PI); g.stroke(); }
    dot(g, 74, 116, 29, '#e8fbff'); dot(g, 182, 116, 29, '#e8fbff'); dot(g, 78, 118, 16, '#ffb03a'); dot(g, 178, 118, 16, '#ffb03a'); dot(g, 80, 119, 8, '#0a1c2c'); dot(g, 176, 119, 8, '#0a1c2c');
    g.fillStyle = '#bfeefa'; g.beginPath(); g.ellipse(128, 196, 56, 32, 0, 0, TAU); g.fill(); g.fillStyle = '#0d2b44'; g.beginPath(); g.ellipse(128, 194, 40, 17, 0, 0, TAU); g.fill(); for (const x of [100, 119, 137, 156]) fang(g, x, 180, 0.9);
    g.strokeStyle = '#7fe0f0'; g.lineWidth = 7; g.lineCap = 'round'; for (const s of [1, -1]) for (const y of [150, 168]) { g.beginPath(); g.moveTo(128 + s * 74, y); g.lineTo(128 + s * 100, y - 9); g.stroke(); }
  },
  skull(g) { // 흰 해골 탈
    face(g, '#f3eee0', '#b3a88c'); eyes(g, 80, 110, 33, 28, 0.1, '#15100c'); eyes(g, 82, 114, 11, 11, 0, '#ff6a2a'); eyes(g, 82, 114, 5, 5, 0, '#ffe7a8');
    g.fillStyle = '#15100c'; g.beginPath(); g.moveTo(128, 132); g.lineTo(145, 164); g.lineTo(128, 156); g.lineTo(111, 164); g.fill(); g.fillRect(76, 184, 104, 30); g.fillStyle = '#f3eee0'; for (let i = 0; i < 6; i++) { g.fillRect(80 + i * 17, 180, 12, 16); g.fillRect(80 + i * 17, 202, 12, 15); }
    g.strokeStyle = '#8d8167'; g.lineWidth = 5; g.lineCap = 'round'; for (const q of [[[150, 18], [142, 42], [158, 62]], [[46, 158], [62, 168], [64, 188]], [[210, 158], [194, 168], [192, 188]]]) { g.beginPath(); q.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); }
  },
  jade(g) { // 옥을 깎은 용의 탈
    face(g, '#6fd8ae', '#1f7258'); g.strokeStyle = '#d9b04a'; g.lineCap = 'round'; g.lineWidth = 8;
    for (const s of [1, -1]) { const X = (x) => 128 + s * x; g.beginPath(); g.moveTo(X(8), 40); g.quadraticCurveTo(X(40), 26, X(62), 52); g.quadraticCurveTo(X(80), 72, X(100), 66); g.stroke(); g.beginPath(); g.moveTo(X(30), 176); g.quadraticCurveTo(X(76), 160, X(96), 200); g.stroke(); g.lineWidth = 6; g.beginPath(); g.arc(X(82), 150, 13, 0, TAU * 0.75); g.stroke(); g.lineWidth = 8; }
    g.strokeStyle = '#0f4a3a'; g.lineWidth = 11; brow(g, 80, 88, 30, 0.38); eyes(g, 80, 114, 27, 13, 0.3, '#0f4a3a'); eyes(g, 80, 114, 21, 9, 0.3, '#ffe37a'); eyes(g, 84, 115, 5, 8, 0.2, '#12241d'); g.fillStyle = '#4bb48c'; g.beginPath(); g.ellipse(128, 164, 30, 18, 0, 0, TAU); g.fill(); dot(g, 116, 164, 5, '#0f4a3a'); dot(g, 140, 164, 5, '#0f4a3a');
    arcMouth(g, 128, 188, 46, 13, '#0c3429'); fang(g, 98, 190, 1.1); fang(g, 158, 190, 1.1); dot(g, 128, 62, 10, '#ffe9a8');
  },
});
const HORN = { ox: '#efe2c4', fox: '#f0e4d2', tiger: '#d2822a', ice: '#aee6ff', demon: '#e2d2a8', sand: '#c9a66a', gold: '#f0c24a', sea: '#5fc0e0', jade: '#e6c25a' };
function face(g, a, b) {
  g.beginPath(); g.moveTo(128, 14); g.bezierCurveTo(206, 14, 242, 60, 238, 122); g.bezierCurveTo(234, 190, 176, 244, 128, 246); g.bezierCurveTo(80, 244, 22, 190, 18, 122); g.bezierCurveTo(14, 60, 50, 14, 128, 14);
  const r = g.createRadialGradient(128, 100, 20, 128, 128, 132); r.addColorStop(0, a); r.addColorStop(0.62, a); r.addColorStop(1, b); g.fillStyle = r; g.fill();
}
function eyes(g, x, y, w, h, tilt, c) { g.fillStyle = c; for (const s of [1, -1]) { g.save(); g.translate(s > 0 ? x : 256 - x, y); g.rotate(tilt * s); g.beginPath(); g.ellipse(0, 0, w, h, 0, 0, TAU); g.fill(); g.restore(); } }
function brow(g, x, y, w, tilt) { for (const s of [1, -1]) { g.save(); g.translate(s > 0 ? x : 256 - x, y); g.rotate(tilt * s); g.beginPath(); g.moveTo(-w, 0); g.lineTo(w, 0); g.stroke(); g.restore(); } }
function dot(g, x, y, r, c) { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
function nose(g, c) { g.fillStyle = c; g.beginPath(); g.moveTo(128, 116); g.lineTo(144, 152); g.lineTo(112, 152); g.fill(); }
function arcMouth(g, x, y, w, h, c, up) { g.fillStyle = c; g.beginPath(); if (up) { g.moveTo(x - w, y + h); g.quadraticCurveTo(x, y - h, x + w, y + h); g.quadraticCurveTo(x, y + h * 0.6, x - w, y + h); } else { g.moveTo(x - w, y); g.quadraticCurveTo(x, y + h * 2.4, x + w, y); g.quadraticCurveTo(x, y + h * 0.7, x - w, y); } g.fill(); }
function fang(g, x, y, d) { g.fillStyle = '#fbf3df'; g.beginPath(); g.moveTo(x - 7, y); g.lineTo(x + 7, y); g.lineTo(x, y + 18 * d); g.fill(); }

const maskTex = {};
function texOf(kind) {
  if (!maskTex[kind]) maskTex[kind] = canvasTex(256, 256, (g) => { MASK_ART[kind](g); g.fillStyle = HORN[kind] || '#888'; g.fillRect(0, 0, 11, 11); });
  return maskTex[kind];
}
let _crack = null;
function crackTex() { // 밝기가 '몇 번째로 갈라지는지'예요. 어두울수록 먼저 금이 가요
  if (_crack) return _crack;
  _crack = canvasTex(256, 256, (g) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 256); g.lineCap = 'round';
    const line = (pts, t0, t1, w) => { for (let i = 0; i < pts.length - 1; i++) { const v = Math.round(lerp(t0, t1, i / Math.max(1, pts.length - 2)) * 255); g.strokeStyle = `rgb(${v},${v},${v})`; g.lineWidth = w * (1 - 0.35 * i / pts.length); g.beginPath(); g.moveTo(...pts[i]); g.lineTo(...pts[i + 1]); g.stroke(); } };
    line([[128, 116], [190, 128], [216, 108], [240, 118]], 0.62, 0.9, 5); line([[118, 62], [84, 50], [66, 28]], 0.5, 0.75, 5); line([[136, 90], [170, 70], [186, 38]], 0.42, 0.7, 5);
    line([[122, 146], [84, 158], [58, 146], [28, 162]], 0.48, 0.86, 5); line([[134, 176], [166, 196], [178, 226]], 0.66, 0.92, 5); line([[84, 158], [72, 188], [88, 214]], 0.78, 0.94, 4); line([[190, 128], [196, 160], [214, 172]], 0.8, 0.94, 4);
    line([[128, 12], [120, 38], [134, 62], [122, 88], [136, 112], [122, 138], [134, 164], [120, 192], [132, 218], [128, 248]], 0.08, 0.46, 7);
  }, { data: true });
  return _crack;
}
const maskGeo = {};
const ZIG = [0, 0.013, -0.011, 0.014, -0.012, 0.011, -0.013, 0.012, -0.01, 0.009, 0];
const LOWHAT = { satgat: 1, veil: 1, horn: 1 }; // 이런 것을 쓰면 가면의 뿔과 결정이 뚫고 나오지 않게 짧게 해요
function halves(kind, low) { // 오른쪽 반(-x), 왼쪽 반(+x). 가운데가 원점이 되게 옮긴 모양과 원래 자리
  const key = low ? kind + '_' : kind; if (maskGeo[key]) return maskGeo[key];
  const out = [], R = HR * 1.13, A = PI * 0.44;
  for (const s of [-1, 1]) {
    const g = new THREE.SphereGeometry(R, 7, 10, s < 0 ? PI / 2 - A : PI / 2, A, PI * 0.17, PI * 0.66), p = g.attributes.position, uv = g.attributes.uv;
    for (let j = 0; j <= 10; j++) for (let i = 0; i <= 7; i++) {
      const n = j * 8 + i, u = s < 0 ? uv.getX(n) * 0.5 : 0.5 + uv.getX(n) * 0.5, edge = s < 0 ? i === 7 : i === 0;
      if (edge) p.setX(n, ZIG[j]);
      uv.setXY(n, 0.06 + 0.88 * u + (edge ? ZIG[j] * 2.2 : 0), 0.06 + 0.88 * (1 - j / 10));
    }
    g.computeVertexNormals();
    const P = [], N = [], U = [], X = [], v = new Vector3(), M = mx(HC[0], HC[1] - 0.006, HC[2], 0, 0, 0, 1, 1.1, 1.06);
    const put = (geo, m, fixUv) => { const k = P.length / 3, q = geo.attributes.position, nn = geo.attributes.normal, nm = new Matrix3().getNormalMatrix(m || new Matrix4()); for (let i = 0; i < q.count; i++) { v.fromBufferAttribute(q, i); if (m) v.applyMatrix4(m); P.push(v.x, v.y - 1.33, v.z); v.fromBufferAttribute(nn, i).applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z); if (fixUv) U.push(0.02, 0.98); else U.push(geo.attributes.uv.getX(i), geo.attributes.uv.getY(i)); } const n2 = geo.index ? geo.index.count : q.count; for (let i = 0; i < n2; i++) X.push(k + (geo.index ? geo.index.getX(i) : i)); geo.dispose(); };
    put(g, M, false);
    if (kind === 'ox') put(tube([[1.83, 0.003, 0.003, s * 0.27, 0.05], [1.77, 0.016, 0.016, s * 0.268, 0.06], [1.69, 0.028, 0.028, s * 0.235, 0.075], [1.62, 0.037, 0.037, s * 0.165, 0.095], [1.6, 0.036, 0.036, s * 0.1, 0.11]], 8), null, true);
    if (kind === 'fox') put(tube([[1.84, 0.003, 0.003, s * 0.125, 0.055], [1.76, 0.032, 0.014, s * 0.112, 0.07], [1.64, 0.058, 0.02, s * 0.095, 0.1]], 8), null, true);
    if (kind === 'tiger') put(tube([[1.755, 0.006, 0.006, s * 0.135, 0.06], [1.745, 0.034, 0.016, s * 0.133, 0.066], [1.7, 0.046, 0.02, s * 0.125, 0.08], [1.63, 0.04, 0.02, s * 0.105, 0.1]], 9), null, true);
    if (kind === 'demon') put(tube(low ? [[1.622, 0.003, 0.003, s * 0.112, 0.268], [1.605, 0.013, 0.013, s * 0.112, 0.256], [1.583, 0.022, 0.022, s * 0.1, 0.225], [1.555, 0.03, 0.026, s * 0.08, 0.17]] : [[1.93, 0.003, 0.003, s * 0.13, 0.2], [1.85, 0.014, 0.014, s * 0.172, 0.215], [1.75, 0.024, 0.024, s * 0.178, 0.21], [1.66, 0.033, 0.033, s * 0.14, 0.185], [1.58, 0.038, 0.036, s * 0.088, 0.145]], 8), null, true);
    if (kind === 'gold') put(tube(low ? [[1.62, 0.004, 0.004, s * 0.05, 0.19], [1.6, 0.03, 0.012, s * 0.05, 0.175], [1.56, 0.036, 0.016, s * 0.05, 0.15]] : [[1.9, 0.004, 0.004, s * 0.075, 0.11], [1.82, 0.034, 0.011, s * 0.068, 0.125], [1.7, 0.046, 0.013, s * 0.055, 0.13], [1.58, 0.04, 0.018, s * 0.045, 0.14]], 6, { flat: true }), null, true);
    if (kind === 'sea') for (const [yt, xt, yb, xb] of low ? [[1.47, 0.29, 1.42, 0.16]] : [[1.66, 0.31, 1.52, 0.155], [1.5, 0.33, 1.43, 0.16]]) put(tube([[yt, 0.004, 0.003, s * xt, 0.0], [lerp(yb, yt, 0.5), 0.03, 0.008, s * lerp(xb, xt, 0.6), 0.04], [yb, 0.045, 0.012, s * xb, 0.08]], 5, { flat: true }), null, true);
    if (kind === 'jade') put(tube(low ? [[1.62, 0.003, 0.003, s * 0.14, 0.24], [1.6, 0.014, 0.014, s * 0.12, 0.22], [1.56, 0.024, 0.022, s * 0.085, 0.165]] : [[2.0, 0.003, 0.003, s * 0.2, 0.0], [1.88, 0.013, 0.013, s * 0.185, 0.04], [1.76, 0.019, 0.019, s * 0.135, 0.075], [1.66, 0.024, 0.024, s * 0.095, 0.105], [1.58, 0.028, 0.026, s * 0.075, 0.13]], 7), null, true), low || put(tube([[1.86, 0.003, 0.003, s * 0.27, 0.12], [1.81, 0.011, 0.011, s * 0.215, 0.095], [1.76, 0.015, 0.015, s * 0.14, 0.077]], 6), null, true);
    if (kind === 'ice') for (const [yt, xt, zt, yb, xb, zb, w] of low ? [[1.57, 0.27, 0.07, 1.47, 0.16, 0.1, 0.026], [1.45, 0.25, 0.09, 1.38, 0.14, 0.12, 0.022]] : [[1.84, 0.03, 0.1, 1.6, 0.035, 0.135, 0.032], [1.8, 0.14, 0.08, 1.58, 0.095, 0.12, 0.034], [1.69, 0.25, 0.05, 1.5, 0.155, 0.085, 0.032], [1.49, 0.245, 0.09, 1.4, 0.145, 0.115, 0.022]]) put(tube([[yt, 0.002, 0.002, s * xt, zt], [lerp(yb, yt, 0.55), w * 0.8, w * 0.7, s * lerp(xb, xt, 0.55), lerp(zb, zt, 0.55)], [yb, w, w * 0.8, s * xb, zb]], 5, { flat: true }), null, true);
    const geo = new BufferGeometry(); geo.setAttribute('position', new Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new Float32BufferAttribute(N, 3)); geo.setAttribute('uv', new Float32BufferAttribute(U, 2)); geo.setIndex(X);
    geo.computeBoundingBox(); const c = geo.boundingBox.getCenter(new Vector3()); geo.translate(-c.x, -c.y, -c.z);
    out.push({ geo, c, s });
  }
  return (maskGeo[key] = out);
}
function wholeMask(kind, low) { // 두 반을 붙인 한 장. 졸개는 깨지기 전까지 이걸 써요
  const key = kind + (low ? '_' : '') + '+'; if (maskGeo[key]) return maskGeo[key];
  const P = [], N = [], U = [], X = [];
  for (const h of halves(kind, low)) { const p = h.geo.attributes.position, n = h.geo.attributes.normal, u = h.geo.attributes.uv, k = P.length / 3; for (let i = 0; i < p.count; i++) { P.push(p.getX(i) + h.c.x, p.getY(i) + h.c.y, p.getZ(i) + h.c.z); N.push(n.getX(i), n.getY(i), n.getZ(i)); U.push(u.getX(i), u.getY(i)); } for (let i = 0; i < h.geo.index.count; i++) X.push(k + h.geo.index.getX(i)); }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(P, 3)); g.setAttribute('normal', new Float32BufferAttribute(N, 3)); g.setAttribute('uv', new Float32BufferAttribute(U, 2)); g.setIndex(X); return (maskGeo[key] = g);
}

// ───────── 재질 ─────────
const RIM = { value: new Color(0.32, 0.26, 0.18) }; // 가장자리에 도는 빛. 모든 인형이 함께 써요
export function setRim(hex, k) { RIM.value.set(hex).multiplyScalar(k); }
function rimCode(s) {
  s.uniforms.uRim = RIM;
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uRim;')
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat rimK = 1.0 - saturate(dot(normalize(vViewPosition), normal));\ntotalEmissiveRadiance += uRim * rimK * rimK * rimK * (0.35 + 0.65 * saturate(normal.y + 0.4));');
}
function bodyMat() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    rimCode(s);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aM;\nvarying float vM;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvM = aM;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vM;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.32, min(vM, 1.0));\nmetalnessFactor = mix(metalnessFactor, 0.72, min(vM, 1.0));')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * max(vM - 1.0, 0.0);');
  };
  return m;
}
function maskMat(kind) {
  const m = new THREE.MeshStandardMaterial({ map: texOf(kind), roughness: 0.55, metalness: 0, alphaTest: 0.5, side: THREE.DoubleSide }), u = { value: 0 };
  m.userData.crack = u;
  m.onBeforeCompile = (s) => {
    rimCode(s); s.uniforms.uCrack = u; s.uniforms.uCrackMap = { value: crackTex() };
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uCrack;\nuniform sampler2D uCrackMap;')
      .replace('#include <map_fragment>', '#include <map_fragment>\nfloat ck = texture2D(uCrackMap, vMapUv).r;\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.02, 0.012, 0.008), step(ck, uCrack) * 0.94);\nif (!gl_FrontFacing) diffuseColor.rgb *= 0.4;');
  };
  return m;
}
let blobGeo = null, blobMat = null;

// ───────── 자세 ─────────
// 관절마다 [x, y, z] 회전. x가 음수면 앞으로(팔은 앞으로 들기, 다리는 앞으로 내딛기), y가 양수면 왼쪽으로
const J = ['hip', 'spine', 'chest', 'head', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR', 'legL', 'shinL', 'legR', 'shinR'];
const JI = {}; J.forEach((n, i) => { JI[n] = i * 3; });
const HX = J.length * 3, HY = HX + 1, HZ = HX + 2, YAW = HX + 3, GR = HX + 4, RX = HX + 5, AY = RX + 3, SL = RX + 6, LG = RX + 7, LW = RX + 8, NP = RX + 9; // RX부터 아홉 칸은 창과 도를 쥔 모양이에요(GRIP)
const EX = { hx: HX, hy: HY, hz: HZ, yaw: YAW, gr: GR };
const set = (a, n, x, y = 0, z = 0) => { const i = JI[n]; a[i] = x; a[i + 1] = y; a[i + 2] = z; };
function pz(o, from) {
  const a = from ? Float32Array.from(from) : new Float32Array(NP); if (!from) a[GR] = 1;
  for (const k in o) { if (EX[k] !== undefined) a[EX[k]] = o[k]; else set(a, k, ...o[k]); }
  return a;
}
const G = pz({ hip: [0, 0.3], spine: [0.06, -0.08], chest: [0.02, -0.06], head: [0, -0.16], armR: [-0.85, -0.1, -0.08], foreR: [-0.95], handR: [-0.55], armL: [-0.4, -0.2, 0.16], foreL: [-1.35], legR: [-0.4, 0, -0.04], shinR: [0.36], legL: [0.34, 0, 0.06], shinL: [0.28] });
const BACK = { legR: [0.24, 0, -0.05], shinR: [0.22], legL: [-0.3, 0, 0.06], shinL: [0.3] };
const FRONT = { legR: [-0.48, 0, -0.04], shinR: [0.42], legL: [0.44, 0, 0.06], shinL: [0.2] };
// 어깨에서 손 자리까지 두 마디를 이은 오른팔의 각. H: 어깨에서 잰 손 자리, E: 팔꿈치를 굽힐 쪽(둘 다 가슴이 보는 쪽에서 잰 값). 마디 길이는 아래 UA, FA와 같아요
function armTo(H, E) {
  const n = new Vector3(...H), d = clamp(n.length(), 0.08, 0.445), p = new Vector3(...E); n.normalize(); p.addScaledVector(n, -p.dot(n)).normalize();
  const a = (0.235 * 0.235 - 0.215 * 0.215 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, 0.235 * 0.235 - a * a)), x = new Vector3().crossVectors(n, p), y = n.clone().multiplyScalar(-a / 0.235).addScaledVector(p, -h / 0.235);
  const e = new Euler().setFromRotationMatrix(new Matrix4().makeBasis(x, y, new Vector3().crossVectors(x, y)), 'YXZ'), w = (v) => Math.atan2(Math.sin(v), Math.cos(v)), u = [e.x, e.y, e.z], v = [w(PI - e.x), w(e.y + PI), w(e.z + PI)];
  return { armR: Math.abs(u[1]) + Math.abs(u[2]) <= Math.abs(v[1]) + Math.abs(v[2]) ? u : v, foreR: [-Math.acos(clamp((a * (d - a) - h * h) / (0.235 * 0.215), -1, 1))] };
}
const AIM = { hip: [0, -0.45], spine: [0, -0.2], chest: [0, -0.35], head: [0, 0.95], armL: [-1.65, 0.29], foreL: [0], handL: [0.08, 0, 0.71], handR: [0], legL: [-0.42, 0.25, 0.06], shinL: [0.34], legR: [0.38, -0.15, -0.06], shinR: [0.2] }; // 왼팔을 뻗어 활을 바로 세우고 옆으로 선 몸
const CLIPS = {
  slashR: { ts: 0.12, A: pz({ hip: [0, -0.35], spine: [0, -0.3], chest: [0, -0.35], head: [0, 0.8], armR: [-1.45, -0.85], foreR: [-0.55], handR: [-0.35], armL: [-0.9, -0.5, 0.1], foreL: [-1.0], ...BACK }),
    C: pz({ hip: [0, 0.05], spine: [0.06, 0.05], chest: [0, 0.1], head: [0, -0.18], armR: [-1.5, -0.15], foreR: [-0.12], handR: [-0.05], armL: [-0.5, 0.1, 0.3], foreL: [-0.9], ...FRONT, hz: 0.05 }),
    F: pz({ hip: [0, 0.38], spine: [0.1, 0.3], chest: [0, 0.35], head: [0, -0.85], armR: [-1.2, 1.0], foreR: [-0.4], handR: [0.1], armL: [0.2, 0.3, 0.45], foreL: [-0.7], ...FRONT, hz: 0.07 }) },
  slashL: { ts: 0.12, A: pz({ hip: [0, 0.35], spine: [0, 0.3], chest: [0, 0.35], head: [0, -0.85], armR: [-1.4, 1.1], foreR: [-1.0], handR: [-0.35], armL: [0.1, 0.2, 0.35], foreL: [-1.0], ...BACK }),
    C: pz({ hip: [0, 0], spine: [0.06, 0], chest: [0, 0], armR: [-1.5, -0.02], foreR: [-0.12], handR: [-0.05], armL: [-0.3, 0, 0.35], foreL: [-0.9], ...FRONT, hz: 0.05 }),
    F: pz({ hip: [0, -0.3], spine: [0.08, -0.25], chest: [0, -0.3], head: [0, 0.75], armR: [-1.35, -1.0], foreR: [-0.25], handR: [0.05], armL: [-0.6, -0.5, 0.2], foreL: [-1.0], ...FRONT, hz: 0.07 }) },
  overhead: { ts: 0.13, A: pz({ hip: [0, 0.05], spine: [-0.16, 0], chest: [-0.14, 0], head: [0.24, 0], armR: [-2.75, 0.12], foreR: [-0.85], handR: [-0.25], armL: [-2.6, -0.3], foreL: [-0.95], ...BACK }),
    C: pz({ spine: [0.22, 0], chest: [0.16, 0], head: [-0.25, 0], armR: [-1.45, 0.1], foreR: [-0.15], handR: [-0.1], armL: [-1.35, -0.4], foreL: [-0.35], legR: [-0.6, 0, -0.05], shinR: [0.6], legL: [0.45, 0, 0.06], shinL: [0.35], hz: 0.08 }),
    F: pz({ spine: [0.34, 0], chest: [0.24, 0], head: [-0.4, 0], armR: [-0.95, 0.1], foreR: [-0.1], handR: [0.05], armL: [-0.9, -0.4], foreL: [-0.3], legR: [-0.75, 0, -0.05], shinR: [0.85], legL: [0.45, 0, 0.06], shinL: [0.55], hz: 0.1 }) },
  thrust: { ts: 0.1, A: pz({ hip: [0, -0.45], spine: [0, -0.25], chest: [0, -0.3], head: [0, 0.95], armR: [0.35, 0.85], foreR: [-1.55], handR: [-0.35], armL: [-1.2, 0.3], foreL: [-0.6], ...BACK }),
    C: pz({ hip: [0, 0.25], spine: [0.12, 0.15], chest: [0.02, 0.25], head: [-0.1, -0.62], armR: [-1.52, -0.6], foreR: [-0.05], handR: [0], armL: [0.35, 0.2, 0.5], foreL: [-0.6], legR: [-0.78, 0, -0.04], shinR: [0.7], legL: [0.62, 0, 0.06], shinL: [0.1], hz: 0.14 }) },
  spin: { ts: 0.36, A: pz({ hip: [0, -0.4], spine: [0, -0.3], chest: [0, -0.3], head: [0, 0.9], armR: [-1.35, -0.9], foreR: [-0.6], handR: [-0.2], armL: [-1.0, -0.7], foreL: [-1.0], ...BACK, yaw: -0.35 }),
    C: pz({ hip: [0, 0], spine: [0.08, 0.05], chest: [0, 0.05], armR: [-1.5, -0.1], foreR: [-0.08], handR: [0], armL: [-1.4, 0.9], foreL: [-0.3], legR: [-0.35, 0, -0.06], shinR: [0.5], legL: [0.35, 0, 0.08], shinL: [0.4], yaw: TAU }),
    F: pz({ hip: [0, 0.2], spine: [0.1, 0.2], chest: [0, 0.2], head: [0, -0.5], armR: [-1.3, 0.8], foreR: [-0.25], handR: [0.05], armL: [-0.8, 0.6, 0.3], foreL: [-0.6], ...FRONT, yaw: TAU + 0.3 }) },
  palm: { ts: 0.1, trail: false, A: pz({ hip: [0, 0.3], spine: [0, 0.2], chest: [0, 0.3], head: [0, -0.7], armL: [0.4, 0, 0.25], foreL: [-1.95], armR: [-0.1, -0.1, -0.25], foreR: [-0.4], handR: [1.3], ...FRONT }),
    C: pz({ hip: [0, -0.25], spine: [0.1, -0.15], chest: [0, -0.25], head: [0, 0.62], armL: [-1.52, 0.6], foreL: [-0.05], handL: [0.7], armR: [0.1, -0.2, -0.35], foreR: [-0.4], handR: [1.3], legL: [-0.6, 0, 0.05], shinL: [0.55], legR: [0.5, 0, -0.06], shinR: [0.15], hz: 0.1 }) },
  throw: { ts: 0.1, trail: false, A: pz({ hip: [0, 0.35], spine: [-0.05, 0.25], chest: [0, 0.35], head: [0, -0.8], armL: [-2.2, 0.1, 0.5], foreL: [-1.7], armR: [-0.1, -0.1, -0.25], foreR: [-0.4], handR: [1.3], ...FRONT }),
    C: pz({ hip: [0, -0.3], spine: [0.12, -0.2], chest: [0.04, -0.3], head: [0, 0.7], armL: [-1.45, 0.45], foreL: [-0.08], handL: [0.3], armR: [0.15, -0.2, -0.35], foreR: [-0.4], handR: [1.3], legL: [-0.55, 0, 0.05], shinL: [0.5], legR: [0.45, 0, -0.06], shinR: [0.2], hz: 0.06 }) },
  draw: { ts: 0.09, A: null, C: null, F: pz({ hip: [0, -0.35], spine: [0.1, -0.3], chest: [0, -0.35], head: [0, 0.9], armR: [-1.4, -1.15], foreR: [-0.1], handR: [0.05], armL: [-0.3, 0.2, 0.5], foreL: [-0.7], legR: [-0.8, 0, -0.04], shinR: [0.8], legL: [0.6, 0, 0.06], shinL: [0.25], hz: 0.12 }) },
  parry: { quick: true, hold: 0.06, C: pz({ hip: [0, 0.05], spine: [0, 0], chest: [0, -0.05], armR: [-1.5, 0.35], foreR: [-0.8], handR: [-0.8], armL: [-0.7, -0.3], foreL: [-1.3], legR: [-0.42, 0, -0.04], shinR: [0.4], legL: [0.36, 0, 0.06], shinL: [0.3] }),
    F: pz({ hip: [0, -0.2], spine: [-0.03, -0.15], chest: [0, -0.2], head: [0, 0.5], armR: [-1.75, -0.45], foreR: [-0.55], handR: [-0.6], armL: [-0.9, -0.4], foreL: [-1.2], legR: [-0.42, 0, -0.04], shinR: [0.4], legL: [0.4, 0, 0.06], shinL: [0.35] }) },
  block: { quick: true, hold: 0.12, trail: false, C: pz({ hip: [0, 0.05], spine: [-0.06, 0], chest: [-0.02, 0], armR: [-1.2, 0.35], foreR: [-1.15], handR: [0.1, 0, 1.3], armL: [-1.25, -0.4], foreL: [-1.2], legR: [-0.3, 0, -0.05], shinR: [0.45], legL: [0.45, 0, 0.06], shinL: [0.45], hz: -0.06 }) },
  hit: { quick: true, hold: 0.06, trail: false, C: pz({ hip: [0, 0.1], spine: [-0.26, 0.1], chest: [-0.18, 0.1], head: [-0.26, 0], armR: [-0.35, 0, -0.55], foreR: [-0.7], handR: [0.4], armL: [-0.45, 0, 0.6], foreL: [-0.8], legR: [-0.3, 0, -0.06], shinR: [0.4], legL: [0.3, 0, 0.08], shinL: [0.4], hz: -0.1 }) },
  fall: { quick: true, stay: true, dur: 0.34, trail: false, C: pz({ hip: [-1.42, 0], spine: [-0.08, 0], chest: [0.12, 0], head: [0.25, 0.2], armR: [-2.3, 0, -0.55], foreR: [-0.3], handR: [0.2], armL: [-2.2, 0, 0.6], foreL: [-0.4], legL: [-0.6, 0, 0.12], shinL: [0.75], legR: [-0.25, 0, -0.12], shinR: [0.4], hy: -0.66, hz: -0.25, gr: 0 }) },
  blown: { quick: true, air: true, dur: 0.6, hold: 0, trail: false, C: pz({ hip: [0, 0], spine: [-0.3, 0], chest: [-0.24, 0], head: [-0.34, 0.1], armR: [-1.5, 0.2, -1.05], foreR: [-0.35], handR: [0.3], armL: [-1.35, -0.2, 1.1], foreL: [-0.45], legR: [-0.75, 0, -0.42], shinR: [0.55], legL: [-0.25, 0, 0.46], shinL: [0.85], hy: 0.12, gr: 0 }) }, // 날아가요. 도는 것은 update가 더해요
  bow: { quick: true, dur: 0.28, hold: 0.55, trail: false, C: pz({ hip: [0, 0], spine: [0.26, 0], chest: [0.12, 0], head: [0.2, 0], armR: [-1.15, 0.5], foreR: [-1.1], handR: [2.1], armL: [-1.15, -0.5], foreL: [-1.1], legR: [0, 0, -0.03], shinR: [0.05], legL: [0, 0, 0.03], shinL: [0.05] }) },
  cheer: { quick: true, dur: 0.16, hold: 0.7, hop: 0.07, trail: false, C: pz({ hip: [0, 0.1], spine: [-0.1, 0], chest: [-0.08, 0], head: [-0.15, 0], armR: [-2.85, 0.1, -0.1], foreR: [-0.15], handR: [-0.1], armL: [0.1, 0, 0.45], foreL: [-1.6], legR: [-0.1, 0, -0.1], shinR: [0.1], legL: [0.05, 0, 0.1], shinL: [0.1] }) },
  taunt: { quick: true, dur: 0.12, hold: 0.2, hop: 0.16, trail: false, C: pz({ hip: [0, 0], spine: [-0.12, 0], chest: [-0.08, 0], head: [0.1, 0], armR: [-2.5, -0.2, -0.2], foreR: [-0.6], handR: [-0.5], armL: [-0.6, 0.3, 0.6], foreL: [-1.3], legR: [-0.2, 0, -0.12], shinR: [0.35], legL: [-0.2, 0, 0.12], shinL: [0.35] }) },
  // 권: 좌우 짧은 주먹, 올려치기, 발로 땅 찍기. jabL은 아래에서 jabR을 뒤집어 만들어요
  jabR: { ts: 0.07, A: pz({ hip: [0, -0.3], spine: [0.04, -0.2], chest: [0, -0.25], head: [0, 0.68], armR: [0.45, 0, -0.14], foreR: [-2.0], handR: [0], armL: [-0.95, -0.15, 0.1], foreL: [-1.5], ...BACK }),
    C: pz({ hip: [0, 0.3], spine: [0.1, 0.2], chest: [0.02, 0.3], head: [-0.06, -0.72], armR: [-1.52, -0.74], foreR: [-0.04], handR: [0], armL: [-0.5, 0.1, 0.2], foreL: [-1.95], ...FRONT, hz: 0.12 }) },
  jabL: null,
  upper: { ts: 0.12, A: pz({ hip: [0, -0.3], spine: [0.3, -0.2], chest: [0.12, -0.3], head: [-0.32, 0.7], armR: [0.3, 0.1, -0.16], foreR: [-1.3], handR: [0], armL: [-0.9, -0.2, 0.12], foreL: [-1.7], legR: [-0.72, 0, -0.06], shinR: [1.2], legL: [-0.1, 0, 0.1], shinL: [1.05] }),
    C: pz({ hip: [0, 0.32], spine: [-0.1, 0.2], chest: [-0.1, 0.25], head: [0.08, -0.66], armR: [-1.95, -0.35], foreR: [-1.0], handR: [0], armL: [0.2, 0, 0.32], foreL: [-1.3], legR: [-0.22, 0, -0.05], shinR: [0.14], legL: [0.26, 0, 0.06], shinL: [0.08], hy: 0.08, hz: 0.1 }),
    F: pz({ hip: [0, 0.42], spine: [-0.16, 0.24], chest: [-0.14, 0.28], head: [0, -0.8], armR: [-2.6, -0.2, -0.05], foreR: [-0.55], handR: [0], armL: [0.3, 0, 0.36], foreL: [-1.1], legR: [-0.3, 0, -0.05], shinR: [0.4], legL: [0.2, 0, 0.06], shinL: [0.2], hy: 0.17, hz: 0.12 }) },
  stomp: { ts: 0.1, trail: false, A: pz({ hip: [0, 0.1], spine: [-0.1, 0], chest: [-0.04, 0], head: [0.1, -0.1], armR: [-0.95, 0, -0.55], foreR: [-1.3], handR: [-0.1], armL: [-0.95, 0, 0.55], foreL: [-1.3], legR: [-1.65, 0, -0.06], shinR: [1.55], legL: [0.04, 0, 0.06], shinL: [0.08], hy: 0.05 }),
    C: pz({ hip: [0, 0.05], spine: [0.28, 0], chest: [0.14, 0], head: [-0.3, 0], armR: [-0.3, 0, -0.42], foreR: [-0.55], handR: [-0.1], armL: [-0.3, 0, 0.42], foreL: [-0.55], legR: [-0.72, 0, -0.12], shinR: [0.86], legL: [0.36, 0, 0.14], shinL: [0.72], hz: 0.05 }) },
  // 활: 들어 당겼다 놓기. pull이면 당기는 동안 시위가 오른손을 따라와요(makeFigure의 nock). 놓는 때가 wind예요
  shoot: { ts: 0.05, trail: false, pull: true, hold: 0.12, A: pz({ ...AIM, ...armTo([0.035, 0.035, 0.13], [-0.84, 0.3, -0.54]) }), C: pz({ ...AIM, ...armTo([-0.02, 0.05, 0.1], [-0.84, 0.3, -0.54]), hz: -0.02 }), F: pz({ ...AIM, ...armTo([-0.33, 0.03, -0.05], [-0.84, 0.3, -0.54]), handL: [0.22, 0, 0.71], hz: -0.03 }) },
  // 부채: 바깥에서 안으로 크게 부치기. 손목을 돌려 부채의 면으로 바람을 밀어요
  gust: { ts: 0.16, A: pz({ hip: [0, -0.4], spine: [-0.04, -0.3], chest: [0, -0.4], head: [0, 0.98], armR: [-1.55, -0.95, -0.05], foreR: [-0.5], handR: [-0.2, 1.3], armL: [-0.75, -0.4, 0.12], foreL: [-1.15], ...BACK, hz: -0.04 }),
    C: pz({ hip: [0, 0.08], spine: [0.1, 0.1], chest: [0.02, 0.12], head: [0, -0.28], armR: [-1.5, -0.1], foreR: [-0.1], handR: [0, 1.45], armL: [-0.2, 0.2, 0.42], foreL: [-0.8], ...FRONT, hz: 0.08 }),
    F: pz({ hip: [0, 0.42], spine: [0.1, 0.3], chest: [0, 0.38], head: [0, -0.95], armR: [-1.3, 1.0], foreR: [-0.35], handR: [0.1, 1.2], armL: [0.3, 0.2, 0.55], foreL: [-0.6], ...FRONT, hz: 0.1 }) },
  // 석장: 몸을 낮췄다가 치켜들어 부르기. 왼손은 앞으로 펴요
  call: { ts: 0.14, trail: false, hold: 0.25, A: pz({ hip: [0, 0.1], spine: [0.22, 0], chest: [0.12, 0], head: [-0.14, -0.1], armR: [-0.7, 0.1, -0.12], foreR: [-1.2], handR: [-0.4], armL: [-0.6, -0.1, 0.1], foreL: [-1.4], legR: [-0.55, 0, -0.05], shinR: [0.8], legL: [0.3, 0, 0.07], shinL: [0.6] }),
    C: pz({ hip: [0, 0.05], spine: [-0.12, 0], chest: [-0.1, 0], head: [-0.16, -0.05], armR: [-2.8, 0.1, -0.12], foreR: [-0.15], handR: [-0.1], armL: [-1.35, 0.45, 0.2], foreL: [-0.25], handL: [0.6], legR: [-0.24, 0, -0.08], shinR: [0.16], legL: [0.24, 0, 0.1], shinL: [0.12], hy: 0.02 }) },
};
const READY = pz({ hip: [0, 0.5], spine: [0.16, 0.2], chest: [0.08, 0.32], head: [-0.12, -0.95], armR: [-0.25, 1.05], foreR: [-0.9], handR: [-0.2], armL: [-0.35, 0, 0.12], foreL: [-1.15], legR: [-0.75, 0, -0.04], shinR: [0.95], legL: [0.55, 0, 0.06], shinL: [0.5] });
CLIPS.draw.A = READY; CLIPS.draw.C = CLIPS.slashL.C;
CLIPS.jabL = { ...CLIPS.jabR, A: mirror(CLIPS.jabR.A), C: mirror(CLIPS.jabR.C), left: true };
for (const k of ['thrust', 'palm', 'throw', 'block', 'hit', 'fall', 'blown', 'bow', 'cheer', 'taunt', 'jabR', 'jabL', 'upper', 'stomp', 'shoot', 'gust', 'call']) if (!CLIPS[k].F) CLIPS[k].F = CLIPS[k].C;

// 두 손 무기의 동작. 손목은 칼처럼 꺾지 않아요. left면 왼손이, both면 두 손이 긋는 동작이에요
const soft = (a, x, y = 0) => { const o = Float32Array.from(a); set(o, 'handR', x === undefined ? clamp(a[JI.handR], -0.35, 0.2) : x, y); return o; };
function mirror(a) {
  const o = Float32Array.from(a);
  for (const n of ['arm', 'fore', 'hand', 'leg', 'shin']) for (let q = 0; q < 3; q++) { const l = JI[n + 'L'] + q, r = JI[n + 'R'] + q, k = q ? -1 : 1; o[l] = a[r] * k; o[r] = a[l] * k; }
  for (const n of ['hip', 'spine', 'chest', 'head']) for (const q of [1, 2]) o[JI[n] + q] = -a[JI[n] + q];
  o[HX] = -a[HX]; o[YAW] = -a[YAW]; return o;
}
const DUAL = {};
for (const k in CLIPS) { const d = CLIPS[k]; DUAL[k] = { ...d, A: d.A ? soft(d.A) : d.A, C: soft(d.C), F: soft(d.F) }; }
{
  const R = CLIPS.slashR, r = DUAL.slashR = { ...R, A: soft(R.A, -0.3, 0.4), C: soft(R.C, -0.05, 0.75), F: soft(R.F, 0.1, 0.75) };
  DUAL.slashL = { ...r, A: mirror(r.A), C: mirror(r.C), F: mirror(r.F), left: true };
  DUAL.overhead.both = true;
  const S = CLIPS.spin; // 두 팔을 벌리고 돌아요
  DUAL.spin = { ...S, both: true, A: soft(S.A), C: pz({ handR: [0, 0.5], handL: [0, -0.5], armR: [-1.5, -1.1], foreR: [-0.1], armL: [-1.5, 1.1], foreL: [-0.1] }, soft(S.C)), F: pz({ handR: [0, 0.5], handL: [0, -0.5], armR: [-1.3, -0.85], foreR: [-0.35], armL: [-1.3, 0.85], foreL: [-0.35] }, soft(S.F)) };
  const legs = { legR: [-0.75, 0, -0.04], shinR: [0.95], legL: [0.55, 0, 0.06], shinL: [0.5] }; // 가슴 앞에 엇갈렸던 두 손을 한꺼번에 벌려요
  DUAL.draw = { ...CLIPS.draw, both: true, A: pz({ spine: [0.2, 0], chest: [0.1, 0], head: [-0.16, 0], armR: [-0.95, 0.6], foreR: [-1.35], armL: [-1.3, -0.6], foreL: [-1.2], ...legs }),
    C: pz({ spine: [0.08, 0], chest: [0.02, 0], armR: [-1.5, -0.3], foreR: [-0.15], handR: [0, 0.6], armL: [-1.5, 0.3], foreL: [-0.15], handL: [0, -0.6], ...FRONT, hz: 0.06 }),
    F: pz({ spine: [0.1, 0], chest: [0, 0], head: [-0.06, 0], armR: [-1.35, -1.15], foreR: [-0.15], handR: [0, 0.6], armL: [-1.35, 1.15], foreL: [-0.15], handL: [0, -0.6], ...FRONT, hz: 0.12 }) };
  const up = { armR: [-2.75, 0.1, -0.14], foreR: [-0.2], handR: [0], armL: [-2.75, -0.1, 0.14], foreL: [-0.2] }; DUAL.cheer.C = DUAL.cheer.F = pz(up, soft(CLIPS.cheer.C));
}

// 제 동작을 따로 갖는 무기. 수투는 찌르기를 주먹으로, 활은 왼손에 들었으니 한 손으로 하는 동작을 왼손으로 해요
const OWN = { fist: { ...DUAL, thrust: DUAL.jabR }, bow: { ...CLIPS } };
for (const k of ['slashR', 'slashL', 'thrust', 'draw', 'block', 'parry', 'cheer', 'taunt']) { const d = CLIPS[k]; OWN.bow[k] = { ...d, A: d.A ? mirror(d.A) : d.A, C: mirror(d.C), F: mirror(d.F) }; }

// 무기를 들고 다니는 모양
const CARRY = { claw: 'claw', daggers: 'daggers', sword: 'trail', sickle: 'low', sickles: 'low', pike: 'up', broad: 'shoulder', spear: 'up', club: 'shoulder', dao: 'shoulder', maul: 'shoulder', glaive: 'up', twin: 'twin', pair: 'pair', fist: 'fist', bow: 'bow', fan: 'fan', staff: 'up', none: 'low' };
function carry(a, kind, s = 0) {
  if (kind === 'claw') { // 두 팔을 벌리고 발톱을 앞으로
    set(a, 'armR', -0.28 - 0.34 * s, 0, -0.36); set(a, 'foreR', -0.95); set(a, 'handR', -0.1, 0.3); set(a, 'armL', -0.28 + 0.34 * s, 0, 0.36); set(a, 'foreL', -0.95); set(a, 'handL', -0.1, -0.3);
  } else if (kind === 'daggers') { // 거꾸로 쥔 날이 팔 아래로 눕게
    set(a, 'armR', -0.1 - 0.32 * s, 0, -0.32); set(a, 'foreR', -0.62); set(a, 'handR', 0, 0.12); set(a, 'armL', -0.1 + 0.32 * s, 0, 0.32); set(a, 'foreL', -0.62); set(a, 'handL', 0, -0.12);
  } else if (kind === 'fist') { // 두 주먹을 허리 앞에 가볍게 쥐어요
    set(a, 'armR', -0.22 - 0.4 * s, 0, -0.3); set(a, 'foreR', -1.2); set(a, 'handR', 0); set(a, 'armL', -0.22 + 0.4 * s, 0, 0.3); set(a, 'foreL', -1.2); set(a, 'handL', 0);
  } else if (kind === 'bow') { // 왼손의 활은 옆구리에 비스듬히 눕히고 오른손은 비워요
    set(a, 'armL', 0.02 + 0.12 * s, 0, 0.27); set(a, 'foreL', -0.38); set(a, 'handL', -0.32); set(a, 'armR', -0.05 - 0.36 * s, 0, -0.15); set(a, 'foreR', -0.4); set(a, 'handR', 0);
  } else if (kind === 'fan') { // 가슴 앞에 펴 들고 살랑살랑 부쳐요
    set(a, 'armR', -0.5 + 0.06 * s, 0, -0.26); set(a, 'foreR', -1.5); set(a, 'handR', -0.4 + 0.5 * s, 0, 0.12);
  } else if (kind === 'twin' || kind === 'pair') { // 두 칼을 뒤로 늘어뜨려요
    set(a, 'armR', 0.16 - 0.14 * s, 0, -0.28); set(a, 'foreR', -0.3); set(a, 'handR', 0.95); set(a, 'armL', 0.16 + 0.14 * s, 0, 0.28); set(a, 'foreL', -0.3); set(a, 'handL', 0.95);
  } else if (kind === 'trail') { set(a, 'armR', 0.2 - 0.12 * s, 0, -0.2); set(a, 'foreR', -0.3); set(a, 'handR', 1.0); }
  else if (kind === 'shoulder') { set(a, 'armR', -0.45 + 0.05 * s, 0, -0.1); set(a, 'foreR', -2.1); set(a, 'handR', -1.2); }
  else if (kind === 'up') { set(a, 'armR', -0.45 + 0.06 * s, 0, -0.12); set(a, 'foreR', -1.35); set(a, 'handR', -1.34); }
  else { set(a, 'armR', -0.1 - 0.35 * s, 0, -0.16); set(a, 'foreR', -0.6); set(a, 'handR', -0.3); }
}
const LOOPS = {
  idle(a, st) {
    const b = Math.sin(st.t * 1.7 + st.seed); a.fill(0); a[GR] = 1;
    set(a, 'hip', 0, 0.08, 0.02 * Math.sin(st.t * 0.7)); set(a, 'spine', 0.02 + 0.012 * b); set(a, 'chest', 0.02 * b); set(a, 'head', -0.02 - 0.015 * b, 0.12 * Math.sin(st.t * 0.45 + st.seed));
    set(a, 'armL', 0.04 + 0.02 * b, 0, 0.14); set(a, 'foreL', -0.25); set(a, 'legL', 0.05, 0, 0.05); set(a, 'shinL', 0.06); set(a, 'legR', -0.08, 0, -0.05); set(a, 'shinR', 0.08);
    carry(a, st.carry, 0.2 * b);
  },
  walk(a, st) {
    const p = st.ph, s = Math.sin(p), c = Math.cos(p), A = 0.4; a.fill(0); a[GR] = 1;
    set(a, 'hip', 0, -0.1 * s); set(a, 'spine', 0.05, 0.06 * s); set(a, 'chest', 0, 0.12 * s); set(a, 'head', -0.03, -0.08 * s);
    set(a, 'legL', -A * s, 0, 0.03); set(a, 'shinL', 0.1 + 0.7 * Math.max(0, c)); set(a, 'legR', A * s, 0, -0.03); set(a, 'shinR', 0.1 + 0.7 * Math.max(0, -c));
    set(a, 'armL', 0.4 * s, 0, 0.12); set(a, 'foreL', -0.35 + 0.15 * s); carry(a, st.carry, s);
  },
  run(a, st) {
    const p = st.ph, s = Math.sin(p), c = Math.cos(p), A = 0.74; a.fill(0); a[GR] = 1;
    set(a, 'hip', 0.05, -0.16 * s); set(a, 'spine', 0.16, 0.1 * s); set(a, 'chest', 0.05, 0.2 * s); set(a, 'head', -0.2, -0.14 * s);
    set(a, 'legL', -A * s - 0.1, 0, 0.03); set(a, 'shinL', 0.25 + 1.2 * Math.max(0, c)); set(a, 'legR', A * s - 0.1, 0, -0.03); set(a, 'shinR', 0.25 + 1.2 * Math.max(0, -c));
    set(a, 'armL', 0.62 * s - 0.05, 0, 0.16); set(a, 'foreL', -1.0 + 0.2 * s); a[HY] = 0.045 * s * s;
    carry(a, st.carry, s); if (st.carry === 'trail') set(a, 'armR', 0.42 - 0.1 * s, 0, -0.3);
    if (st.carry === 'daggers') { set(a, 'armR', 0.62 - 0.12 * s, 0, -0.36); set(a, 'foreR', -0.3); set(a, 'armL', 0.62 + 0.12 * s, 0, 0.36); set(a, 'foreL', -0.3); } // 두 팔을 뒤로 젖히고 달려요
    else if (st.carry === 'pair') { set(a, 'armR', 0.58 - 0.12 * s, 0, -0.38); set(a, 'foreR', -0.28); set(a, 'handR', 0.8); set(a, 'armL', 0.58 + 0.12 * s, 0, 0.38); set(a, 'foreL', -0.28); set(a, 'handL', 0.8); } // 두 검을 날개처럼 뒤로 뻗어요
    else if (st.carry === 'fist') { set(a, 'armR', -0.05 - 0.7 * s, 0, -0.22); set(a, 'foreR', -1.5); set(a, 'armL', -0.05 + 0.7 * s, 0, 0.22); set(a, 'foreL', -1.5); }
    else if (st.carry === 'bow') { set(a, 'armL', 0.12 + 0.1 * s, 0, 0.32); set(a, 'foreL', -0.45); set(a, 'handL', -0.15); set(a, 'armR', -0.05 - 0.62 * s, 0, -0.16); set(a, 'foreR', -1.0); }
    else if (st.carry === 'fan') { set(a, 'armR', 0.36 - 0.1 * s, 0, -0.36); set(a, 'foreR', -0.35); set(a, 'handR', 0.7, 0.4); }
  },
  flee(a, st) {
    LOOPS.run(a, st); const w = Math.sin(st.t * 26);
    set(a, 'armR', -2.75 + 0.2 * w, 0, -0.35); set(a, 'foreR', -0.3); set(a, 'handR', -0.3 * w); set(a, 'armL', -2.75 - 0.2 * w, 0, 0.35); set(a, 'foreL', -0.3); set(a, 'head', 0.05, 0.15 * w);
  },
  guard(a, st) {
    const b = Math.sin(st.t * 2.4 + st.seed); a.set(G);
    a[JI.shinR] += 0.05 * b; a[JI.legR] -= 0.025 * b; a[JI.shinL] += 0.05 * b; a[JI.armR] += 0.035 * b; a[JI.foreR] -= 0.03 * b; a[JI.chest] += 0.015 * b; a[JI.handR + 2] = 0.05 * Math.sin(st.t * 1.3);
    if (st.dual) { set(a, 'armR', -0.72 + 0.03 * b, -0.12, -0.24); set(a, 'foreR', -1.4 - 0.03 * b); set(a, 'handR', 0, 0.35); set(a, 'armL', -0.98 - 0.03 * b, 0.05, 0.2); set(a, 'foreL', -1.25 + 0.03 * b); set(a, 'handL', 0, -0.35); a[JI.spine] += 0.06; } // 두 손을 앞에 세워요
    if (st.carry === 'fist') { const q = Math.sin(st.t * 5 + st.seed); set(a, 'armR', -0.62 + 0.05 * q, 0.05, -0.2); set(a, 'foreR', -1.85); set(a, 'handR', 0); set(a, 'armL', -1.0 - 0.05 * q, 0.05, 0.12); set(a, 'foreL', -1.45); set(a, 'handL', 0); a[HY] += 0.012 * q; } // 주먹을 턱 앞에 세우고 가볍게 뛰어요
    if (st.carry === 'bow') { // 왼발을 앞에 두고 활을 반쯤 들어요
      set(a, 'hip', 0, -0.35); set(a, 'spine', 0.06, -0.12); set(a, 'chest', 0.02 + 0.015 * b, -0.2); set(a, 'head', 0, 0.62); set(a, 'armL', -0.75 + 0.02 * b, 0.1, 0.1); set(a, 'foreL', -0.75); set(a, 'handL', 0.05, 0, 0.5); set(a, 'armR', -0.5 + 0.03 * b, 0.42, -0.1); set(a, 'foreR', -1.6); set(a, 'handR', 0);
      set(a, 'legL', -0.4 - 0.025 * b, 0, 0.05); set(a, 'shinL', 0.36 + 0.05 * b); set(a, 'legR', 0.34, 0, -0.06); set(a, 'shinR', 0.28 + 0.05 * b);
    }
    if (st.carry === 'fan') { set(a, 'armR', -0.8 + 0.035 * b, -0.15, -0.16); set(a, 'foreR', -1.1); set(a, 'handR', -0.35 + 0.08 * b, 0.35); } // 부채로 앞을 가려요
    if (st.heavy) { a[JI.armR] = -0.55; a[JI.foreR] = -1.75; a[JI.handR] = -0.75 + 0.05 * b; a[JI.armL] = -0.85; a[JI.armL + 1] = -0.55; a[JI.foreL] = -1.3; }
  },
  ready(a, st) { if (st.dual || st.carry === 'bow' || st.carry === 'fan') { LOOPS.guard(a, st); return; } a.set(READY); a[JI.spine] += 0.015 * Math.sin(st.t * 3); a[JI.handR + 2] = 0.02 * Math.sin(st.t * 31); },
  charge(a, st) {
    const b = Math.sin(st.t * 37) * 0.012; a.fill(0); a[GR] = 1;
    set(a, 'hip', 0, 0.35); set(a, 'spine', 0.16 + b, 0.15); set(a, 'chest', 0.05, 0.25); set(a, 'head', -0.1, -0.7);
    set(a, 'armL', 0.35, 0, 0.3); set(a, 'foreL', -1.95 + b * 3); set(a, 'armR', 0.05, -0.1, -0.3); set(a, 'foreR', -0.5); set(a, 'handR', 1.35);
    set(a, 'legR', -0.62, 0, -0.08); set(a, 'shinR', 0.75); set(a, 'legL', 0.5, 0, 0.1); set(a, 'shinL', 0.45);
  },
  absorb(a, st) {
    const b = Math.sin(st.t * 29) * 0.018; a.fill(0); a[GR] = 1;
    set(a, 'hip', 0, -0.25); set(a, 'spine', 0.03, -0.12); set(a, 'chest', -0.03, -0.2); set(a, 'head', 0, 0.52);
    set(a, 'armL', -1.5 + b, 0.5); set(a, 'foreL', -0.18 - b); set(a, 'handL', 0.75); set(a, 'armR', 0.05, -0.15, -0.35); set(a, 'foreR', -0.45); set(a, 'handR', 1.35);
    set(a, 'legL', -0.45, 0, 0.06); set(a, 'shinL', 0.5); set(a, 'legR', 0.42, 0, -0.08); set(a, 'shinR', 0.35);
  },
  stagger(a, st) {
    const u = st.t * 5 + st.seed; a.fill(0); a[GR] = 1;
    set(a, 'hip', 0, 0.1, 0.06 * Math.sin(u)); set(a, 'spine', 0.18 + 0.08 * Math.cos(u), 0, 0.1 * Math.sin(u)); set(a, 'chest', 0.1, 0, 0.08 * Math.sin(u + 0.5)); set(a, 'head', 0.2 * Math.cos(u + 1), 0, 0.22 * Math.sin(u + 1));
    set(a, 'armL', -0.15, 0, 0.3); set(a, 'foreL', -0.35); set(a, 'armR', -0.2, 0, -0.3); set(a, 'foreR', -0.35); set(a, 'handR', st.dual ? 0 : 0.55); set(a, 'legL', 0.12, 0, 0.12); set(a, 'shinL', 0.3); set(a, 'legR', -0.2, 0, -0.12); set(a, 'shinR', 0.35);
  },
  sit(a, st) {
    const b = Math.sin(st.t * 1.5); a.fill(0); a[GR] = 0; a[HY] = -0.655;
    set(a, 'spine', 0.03 + 0.015 * b); set(a, 'chest', 0.02 * b); set(a, 'head', 0.06); set(a, 'legL', -1.45, 0.75); set(a, 'shinL', 0, 0, -2.2); set(a, 'legR', -1.4, -0.75); set(a, 'shinR', 0, 0, 2.2);
    set(a, 'armL', -0.55, 0.1, 0.24); set(a, 'foreL', -0.55); set(a, 'armR', -0.5, -0.1, -0.26); set(a, 'foreR', -0.55); if (st.dual) { const h = st.carry === 'daggers' ? 1.2 : st.carry === 'twin' || st.carry === 'pair' ? -0.42 : 0; set(a, 'handR', h); set(a, 'handL', h); } else if (st.carry === 'bow') { set(a, 'handR', 0); set(a, 'handL', 1.1); } else set(a, 'handR', -0.42, 0, 0.5); // 단검과 활은 허벅지 위에 뉘어요
  },
  kneel(a, st) {
    const b = Math.sin(st.t * 2.6); a.fill(0); a[GR] = 0; a[HY] = -0.39;
    set(a, 'spine', 0.26 + 0.03 * b); set(a, 'chest', 0.12); set(a, 'head', 0.24 + 0.02 * b); set(a, 'legR', -1.6, 0, -0.05); set(a, 'shinR', 1.6); set(a, 'legL', 0.12, 0, 0.08); set(a, 'shinL', 1.52);
    set(a, 'armR', -0.75, 0.05, -0.1); set(a, 'foreR', -0.45); set(a, 'handR', (st.dual && st.carry !== 'twin' && st.carry !== 'pair') || st.carry === 'bow' ? 0.1 : 0.9); set(a, 'armL', -0.7, -0.2, 0.1); set(a, 'foreL', -0.95); if (st.carry === 'pair') set(a, 'handL', 0.9); if (st.carry === 'bow') set(a, 'handL', 1.4);
  },
};

// ───────── 창과 도를 쥐는 법 ─────────
// 오른손의 자리와 무기가 겨누는 쪽을 먼저 정하고, 두 팔은 거기에 맞춰 거꾸로 풀어요. 그래서 긴 자루가 몸과 땅을 뚫지 않고 두 손이 자루에 붙어 있어요
// 쥔 모양: [오른손 x, y, z(가슴에서 잰 자리), 겨누는 쪽(좌우, 위아래), 날 돌리기, 자루를 앞으로 민 만큼, 왼손이 오른손보다 앞인 만큼, 왼손을 붙인 정도 0~1]
// 겨누는 쪽은 인형이 보는 쪽에서 잰 각이에요. 0, 0이면 바로 앞, 좌우가 음수면 오른쪽. 날 돌리기는 0이면 왼쪽으로, PI면 오른쪽으로, PI / 2면 아래로 베는 날
const PIKE = { up: [-0.42, -0.02, 0.16, -0.3, 1.5, 0, -0.52, 0, 0], walk: [-0.42, -0.03, 0.17, -0.3, 1.38, 0, -0.3, 0, 0], trail: [-0.36, -0.18, -0.02, -2.85, -0.12, 0, -0.15, 0, 0], couch: [-0.36, -0.15, 0.1, -0.06, 0.05, 0, -0.25, 0, 0],
  aim: [-0.25, -0.04, 0.33, -0.15, 0.04, 0, -0.15, -0.33, 1], ready: [-0.2, 0, 0.28, -1.45, 0.5, 0, -0.1, -0.34, 1], sit: [-0.3, -0.12, 0.2, -0.4, 1.35, 0, 0, 0, 0], lean: [-0.3, 0, 0.28, -0.2, 1.5, 0, 0, 0, 0] };
const BROAD = { up: [0, 0.03, 0.24, -2.54, 0.69, -0.45, 0, -0.11, 0], aim: [-0.06, 0, 0.21, -1.8, 0.95, 0, 0, -0.11, 1] };
const LOW = { legR: [-0.75, 0, -0.04], shinR: [0.95], legL: [0.55, 0, 0.06], shinL: [0.5] };
const laid = (a, x, y, w) => { for (let i = 0; i < 9; i++) a[RX + i] = lerp(x[i], y[i], w); a[AY] += (a[1] + a[4] + a[7]) * w; return a; }; // 들고 다니는 모양. w가 1이면 몸이 도는 만큼 무기도 같이 돌아요
const brace = (a, s) => { set(a, 'hip', 0, 0.12); set(a, 'spine', 0.12 + 0.015 * s, 0.02); set(a, 'chest', 0.04); set(a, 'head', -0.1, -0.14); }; // 낮게 버틴 몸
// 동작마다 몸은 CLIPS의 것을 쓰고 쥔 모양을 얹어요. how: { A, C, F }마다 [쥔 모양, 몸을 고칠 것]. 적지 않은 동작은 들고 다니는 모양 그대로예요
function gripClips(up, how) {
  const out = {};
  for (const k in CLIPS) {
    const d = CLIPS[k], s = how[k], one = (w) => { const q = s && (s[w] || s.C), b = d[w] || d.C; if (!q) return laid(Float32Array.from(b), up, up, 1); const a = !q[1] ? Float32Array.from(b) : q[1] instanceof Float32Array ? Float32Array.from(q[1]) : pz(q[1], b); a.set(q[0], RX); return a; };
    out[k] = { ...d, A: d.A ? one('A') : d.A, C: one('C'), F: one('F') };
  }
  return out;
}
const DOWN = PI / 2, GRIP = {
  pike: {
    clips: gripClips(PIKE.up, {
      thrust: { A: [[-0.15, -0.06, 0.265, 0, 0.02, 0, -0.2, -0.5, 1], pz({ hip: [0, 0.5], spine: [0.04, 0.25], chest: [0, 0.35], head: [0, -1.0], legR: [-0.3, 0, -0.04], shinR: [0.55], legL: [0.42, 0, 0.06], shinL: [0.6], hz: -0.06 })], C: [[-0.22, 0.03, 0.4, 0, -0.02, 0, 0.25, -0.2, 1]] },
      slashR: { A: [[0.04, -0.05, 0.28, -1.9, 0.1, 0, 0.33, -0.2, 1], { hip: [0, -0.25], spine: [0, -0.2], chest: [0, -0.25], head: [0, 0.6] }], C: [[-0.04, 0, 0.36, -0.1, 0.03, 0, 0.33, -0.2, 1]], F: [[-0.02, -0.05, 0.32, 1.9, 0.05, 0, 0.33, -0.14, 1]] },
      slashL: { A: [[0.02, -0.05, 0.3, 2, 0.1, PI, 0.33, -0.14, 1]], C: [[-0.04, 0, 0.36, 0.1, 0.03, PI, 0.33, -0.2, 1]], F: [[-0.1, -0.05, 0.28, -1.95, 0.05, PI, 0.33, -0.2, 1]] },
      overhead: { A: [[-0.05, 0.42, 0.24, 0.12, 2.15, DOWN, 0.33, -0.18, 1]], C: [[-0.04, 0.06, 0.36, 0, 0.1, DOWN, 0.33, -0.2, 1]], F: [[-0.06, -0.06, 0.35, 0, -0.42, DOWN, 0.33, -0.2, 1]] },
      spin: { A: [[0.02, -0.05, 0.3, -1.9, 0.08, 0, 0.33, -0.2, 1]], C: [[-0.05, -0.02, 0.36, -0.6, 0.02, 0, 0.33, -0.2, 1]], F: [[-0.02, -0.05, 0.35, 0.9, 0.04, 0, 0.33, -0.15, 1]] },
      draw: { A: [[-0.14, -0.1, 0.24, 0.05, -0.02, 0, -0.3, -0.48, 1], pz({ hip: [0, 0.5], spine: [0.16, 0.25], chest: [0.06, 0.3], head: [-0.12, -0.98], ...LOW })], C: [[-0.22, 0.02, 0.4, 0, -0.02, 0, 0.3, -0.2, 1], CLIPS.thrust.C] }, // 웅크렸다가 창을 앞세워 뛰쳐나가요
      throw: { A: [[-0.34, 0.22, 0.02, 0.05, 0.12, 0, -0.05, 0, 0], mirror(CLIPS.throw.A)], C: [[-0.24, 0.16, 0.36, 0, -0.06, 0, 0.33, 0, 0], mirror(CLIPS.throw.C)] }, // 어깨 위로 들었다 내질러요
      cheer: { C: [[-0.4, 0.44, 0.12, 0, 1.5, 0, -0.25, 0, 0]] }, taunt: { C: [[-0.4, 0.3, 0.15, -0.2, 1.5, 0, -0.3, 0, 0]] },
      hit: { C: [[-0.25, -0.02, 0.36, -0.15, 0.3, 0, -0.15, -0.33, 1], { hip: [0, 0.4], spine: [-0.24, 0.22], chest: [-0.16, 0.28], head: [-0.26, -0.6] }] },
      block: { C: [[-0.3, 0.06, 0.33, -1.5, 0.12, 0, -0.1, -0.5, 1]] }, parry: { C: [[-0.3, 0.06, 0.33, -1.5, 0.12, 0, -0.1, -0.5, 1]], F: [[-0.28, 0.14, 0.32, -1.35, 0.3, 0, -0.1, -0.45, 1]] },
      fall: { C: [[-0.5, -0.05, -0.04, -0.5, 0, 0, 0, 0, 0]] }, blown: { C: [[-0.42, -0.02, 0.1, -1.3, 0.35, 0, -0.1, 0, 0]] },
    }),
    loop(a, n, st) { // 싸울 때는 두 손으로 앞을 겨누고, 달릴 때는 옆구리에 끼고 앞을 겨누다가 싸움이 멀어지면 뒤로 늘어뜨려요
      const s = Math.sin(st.ph), b = Math.sin(st.t * 1.7 + st.seed), calm = smooth(1.2, 2, st.t - st.war);
      if (n === 'guard') { set(a, 'hip', 0, 0.4); set(a, 'spine', 0.08, 0.22); set(a, 'chest', 0.02 + 0.015 * b, 0.28); set(a, 'head', 0, -0.82); a.set(PIKE.aim, RX); a[RX + 1] += 0.008 * b; a[AY + 1] += 0.015 * b; }
      else if (n === 'ready') { const q = Math.sin(st.t * 3); brace(a, q); a.set(PIKE.ready, RX); a[AY + 1] += 0.012 * q; }
      else if (n === 'run' || n === 'flee') { laid(a, PIKE.couch, PIKE.trail, calm); a[RX + 2] -= 0.05 * s * calm; a[AY + 1] += 0.02 * s; }
      else if (n === 'walk') { laid(a, PIKE.couch, PIKE.walk, calm); a[RX + 2] += 0.03 * s; }
      else laid(a, PIKE.up, n === 'sit' ? PIKE.sit : n === 'kneel' ? PIKE.lean : PIKE.up, 1);
    },
  },
  broad: {
    clips: gripClips(BROAD.up, {
      slashR: { A: [[-0.06, -0.06, 0.28, -2.3, 0.4, 0, 0, -0.11, 1]], C: [[-0.04, 0, 0.36, 0.1, 0.05, 0, 0.05, -0.11, 1]], F: [[0.05, -0.05, 0.3, 2.1, 0, 0, 0, -0.11, 1]] },
      slashL: { A: [[0.06, -0.05, 0.3, 2.2, 0.2, PI, 0, -0.11, 1]], C: [[-0.04, 0, 0.36, -0.1, 0.05, PI, 0.05, -0.11, 1]], F: [[-0.1, -0.05, 0.28, -2.1, 0.15, PI, 0, -0.11, 1]] },
      overhead: { A: [[-0.05, 0.44, 0.24, 0.25, 2.2, DOWN, 0, -0.11, 1]], C: [[-0.04, 0.06, 0.36, 0, 0.15, DOWN, 0.05, -0.11, 1]], F: [[-0.06, -0.06, 0.35, 0, -0.78, DOWN, 0.05, -0.11, 1]] },
      spin: { A: [[-0.06, -0.06, 0.28, -2.2, 0.12, 0, 0, -0.11, 1]], C: [[-0.1, -0.02, 0.36, -0.5, 0.02, 0, 0.05, -0.11, 1]], F: [[0, -0.05, 0.33, 0.9, 0.05, 0, 0.05, -0.11, 1]] },
      thrust: { A: [[-0.16, -0.1, 0.1, 0, 0.05, DOWN, 0, -0.11, 0]], C: [[-0.24, 0.05, 0.37, 0, 0, DOWN, 0, -0.11, 0]] },
      draw: { A: [[-0.1, -0.12, 0.26, -2.5, -0.2, 0, 0, -0.11, 1], pz({ hip: [0, -0.35], spine: [0.16, -0.3], chest: [0.06, -0.35], head: [-0.1, 0.95], ...LOW })], C: [[-0.04, 0, 0.36, -0.1, 0.1, 0, 0.05, -0.11, 1]], F: [[0.05, 0.02, 0.3, 1.7, 0.5, 0, 0, -0.11, 1], CLIPS.slashR.F] }, // 땅을 끌다가 올려 베요
      cheer: { C: [[-0.24, 0.5, 0.16, 0, 1.45, 0, 0, 0, 0]] }, taunt: { C: [[-0.24, 0.46, 0.18, 0, 1.4, 0, 0, 0, 0]] },
      hit: { C: [[-0.06, -0.02, 0.24, -1.8, 0.8, 0, 0, -0.11, 1]] }, block: { C: [[-0.16, 0, 0.34, -1.4, 0.9, DOWN, 0, -0.11, 1]] }, parry: { C: [[-0.16, 0, 0.34, -1.4, 0.9, DOWN, 0, -0.11, 1]] },
      fall: { C: [[-0.5, -0.05, -0.04, -0.5, 0, 0, 0, 0, 0]] }, blown: { C: [[-0.42, -0.02, 0.1, -1.3, 0.5, 0, 0, 0, 0]] },
    }),
    loop(a, n, st) { // 쉴 때도 달릴 때도 어깨에 걸치고, 싸울 때는 두 손으로 치켜들어요
      const b = Math.sin(st.t * 1.7 + st.seed);
      if (n === 'guard' || n === 'ready') { if (n === 'ready') brace(a, Math.sin(st.t * 3)); a.set(BROAD.aim, RX); a[RX + 1] += 0.008 * b; a[AY + 1] += 0.02 * b; }
      else { laid(a, BROAD.up, BROAD.up, 1); a[RX + 1] += 0.005 * b; if (n === 'run' || n === 'walk' || n === 'flee') a[AY + 1] += (n === 'walk' ? 0.02 : 0.045) * Math.cos(st.ph * 2); }
    },
  },
};
// 석장은 창과 같이 쥐고, 부르기와 땅 찍기만 달라요. 다닐 때는 머리를 앞으로 세워 들어요
const STAFF = { run: [-0.4, -0.06, 0.13, -0.15, 0.95, 0, -0.2, 0, 0], aim: [-0.25, -0.03, 0.32, -0.3, 0.72, 0, -0.1, -0.32, 1] };
{
  const own = gripClips(PIKE.up, { call: { A: [[-0.22, -0.06, 0.28, -0.1, 1.3, 0, -0.1, -0.3, 1]], C: [[-0.27, 0.4, 0.14, 0, 1.5, 0, -0.1, 0, 0]] }, stomp: { A: [[-0.3, 0.16, 0.24, -0.1, 1.45, 0, 0.05, 0, 0]], C: [[-0.32, -0.02, 0.24, -0.1, 1.5, 0, -0.2, 0, 0]] },
    gust: { A: [[0.04, -0.02, 0.28, -1.9, 0.35, 0, 0.33, -0.2, 1]], C: [[-0.04, 0.02, 0.36, -0.1, 0.12, 0, 0.33, -0.2, 1]], F: [[-0.02, -0.02, 0.32, 1.9, 0.2, 0, 0.33, -0.14, 1]] } });
  GRIP.staff = {
    clips: { ...GRIP.pike.clips, call: own.call, stomp: own.stomp, gust: own.gust },
    loop(a, n, st) {
      GRIP.pike.loop(a, n, st); const s = Math.sin(st.ph), b = Math.sin(st.t * 1.7 + st.seed);
      if (n === 'guard') { a.set(STAFF.aim, RX); a[RX + 1] += 0.008 * b; a[AY + 1] += 0.02 * b; }
      else if (n === 'run' || n === 'flee') { const y0 = a[1] + a[4] + a[7]; a.set(STAFF.run, RX); a[AY] += y0; a[RX + 2] += 0.03 * s; a[AY + 1] += 0.03 * s; }
    },
  };
}
const UA = 0.235, FA = 0.215, ARM = 0.445, UP = new Vector3(0, 1, 0), SIDE = new Vector3(1, 0, 0); // 위팔, 아래팔, 팔을 다 뻗은 길이
const _ch = new Vector3(), _sh = new Vector3(), _hd = new Vector3(), _hl = new Vector3(), _dr = new Vector3(), _n = new Vector3(), _p = new Vector3(), _bx = new Vector3(), _by = new Vector3(), _bz = new Vector3();
const _qc = new Quaternion(), _qi = new Quaternion(), _qa = new Quaternion(), _qr = new Quaternion(), _q1 = new Quaternion(), _q2 = new Quaternion(), _ae = new Euler(), _bm = new Matrix4();
// 어깨 S에서 손 H까지 두 마디를 이어요. 팔꿈치는 바깥 아래 뒤쪽으로 굽히고, 닿지 않으면 H를 닿는 데까지 당겨 와요. 답은 위팔 _q1과 아래팔 _q2
function bend(S, H, s) {
  _n.subVectors(H, S); let d = _n.length(); if (d < 1e-4) { _n.set(0, -1, 0); d = 1e-4; } else _n.divideScalar(d);
  d = clamp(d, 0.08, ARM); H.copy(S).addScaledVector(_n, d);
  _p.set(s * 0.45, -0.75, -0.4).applyQuaternion(_qc); _p.addScaledVector(_n, -_p.dot(_n)); if (_p.lengthSq() < 1e-4) { _p.set(s, 0, 0).applyQuaternion(_qc); _p.addScaledVector(_n, -_p.dot(_n)); } _p.normalize();
  const a = (UA * UA - FA * FA + d * d) / (2 * d), h = Math.sqrt(Math.max(0, UA * UA - a * a)); _bx.crossVectors(_n, _p); // 팔꿈치 경첩. 두 마디가 같은 경첩으로 굽어요
  _by.copy(_n).multiplyScalar(-a / UA).addScaledVector(_p, -h / UA); _bz.crossVectors(_bx, _by); _q1.setFromRotationMatrix(_bm.makeBasis(_bx, _by, _bz));
  _by.copy(_n).multiplyScalar(-(d - a) / FA).addScaledVector(_p, h / FA); _bz.crossVectors(_bx, _by); _q2.setFromRotationMatrix(_bm.makeBasis(_bx, _by, _bz));
}
// 창이나 도를 쥔 두 팔의 관절을 정해요. cur는 지금 자세, st.front와 st.back은 손에서 무기 끝과 밑까지
function grasp(bone, cur, st) {
  _qc.copy(bone.hip.quaternion); _ch.copy(bone.spine.position).applyQuaternion(_qc).add(bone.hip.position); _qc.multiply(bone.spine.quaternion); _ch.add(_hd.copy(bone.chest.position).applyQuaternion(_qc)); _qc.multiply(bone.chest.quaternion); // 가슴의 자리와 돈 각
  _sh.copy(bone.armR.position).applyQuaternion(_qc).add(_ch); _hd.set(cur[RX], cur[RX + 1], cur[RX + 2]).applyQuaternion(_qc).add(_ch); bend(_sh, _hd, -1);
  const y = _hd.y, ay = cur[AY]; let p = cur[AY + 1], sl = cur[SL], s = Math.sin(p);
  if (!st.air) { // 끝도 밑도 땅에 들어가지 않게 각을 눌러요. 세워 든 창은 위로 밀어 올려요
    const back = st.back - sl, bow = (v) => { const q = Math.asin(clamp(v, -1, 1)); p = Math.cos(p) < 0 ? PI - q : q; s = Math.sin(p); };
    if (y + s * (st.front + sl) < 0.05) bow((0.05 - y) / (st.front + sl)); else if (y - s * back < 0.02) { if (s > 0.5) sl = st.back - (y - 0.02) / s; else bow((y - 0.02) / back); }
  }
  _qa.setFromEuler(_ae.set(-PI / 2 - p, ay, 0, 'YXZ')); _dr.set(Math.sin(ay) * Math.cos(p), s, Math.cos(ay) * Math.cos(p));
  if (st.air) { _qr.setFromAxisAngle(SIDE, cur[0]); _qa.premultiply(_qr); _dr.applyQuaternion(_qr); } // 공중제비를 돌 때는 무기도 몸을 따라 돌아요
  _qa.multiply(_qr.setFromAxisAngle(UP, cur[AY + 2])); _qi.copy(_qc).invert(); bone.armR.quaternion.multiplyQuaternions(_qi, _q1); bone.foreR.quaternion.multiplyQuaternions(_q1.invert(), _q2);
  bone.handR.quaternion.identity(); _q2.invert(); bone.pole.quaternion.multiplyQuaternions(_q2, _qa); bone.pole.position.copy(_dr).multiplyScalar(sl).applyQuaternion(_q2); // 주먹은 팔뚝을 따르고, 자루만 겨누는 쪽으로 돌려 끼워요
  let w = cur[LW]; if (w < 0.01) return; // 왼손은 자루를 따라가요. 너무 멀면 놓아요
  _sh.copy(bone.armL.position).applyQuaternion(_qc).add(_ch); _hl.copy(_hd).addScaledVector(_dr, cur[LG]); w *= 1 - smooth(ARM * 1.12, ARM * 1.5, _sh.distanceTo(_hl)); if (w < 0.01) return;
  bend(_sh, _hl, 1); bone.armL.quaternion.slerp(_qa.multiplyQuaternions(_qi, _q1), w); bone.foreL.quaternion.slerp(_qa.multiplyQuaternions(_q1.invert(), _q2), w); bone.handL.quaternion.slerp(_qa.identity(), w);
}

// ───────── 휘두른 자국 ─────────
const TN = 12, TS = 3; // 기억하는 자리 수, 사이를 메우는 수
class Trail {
  constructor(color) {
    const n = (TN - 1) * TS + 1, g = new BufferGeometry(); this.n = n;
    this.pos = new Float32Array(n * 6); this.col = new Float32Array(n * 6); this.c = new Color(color); this.a = []; this.b = []; this.life = []; this.len = 0;
    for (let i = 0; i < TN; i++) { this.a.push(new Vector3()); this.b.push(new Vector3()); this.life.push(0); }
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    const X = []; for (let i = 0; i < n - 1; i++) X.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2); g.setIndex(X);
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, fog: false }));
    this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.matrixAutoUpdate = false; this.mesh.renderOrder = 5;
  }
  push(tip, base) { // 맨 앞에 새 자리
    const la = this.a.pop(), lb = this.b.pop(); this.life.pop(); this.a.unshift(la.copy(tip)); this.b.unshift(lb.copy(base)); this.life.unshift(1); this.len = Math.min(TN, this.len + 1);
  }
  update(dt) {
    if (!this.len) { this.mesh.visible = false; return; }
    let alive = 0; for (let i = 0; i < this.len; i++) { this.life[i] -= dt * 6.2; if (this.life[i] > 0) alive = i + 1; }
    this.len = alive; if (alive < 2) { this.mesh.visible = false; if (!alive) this.len = 0; return; }
    const P = this.pos, C = this.col, c = this.c;
    for (let k = 0; k < this.n; k++) {
      const f = Math.min(k / TS, alive - 1), i1 = Math.floor(f), t = f - i1, i0 = Math.max(0, i1 - 1), i2 = Math.min(alive - 1, i1 + 1), i3 = Math.min(alive - 1, i1 + 2), o = k * 6;
      for (let q = 0; q < 2; q++) {
        const S = q ? this.b : this.a, p0 = S[i0], p1 = S[i1], p2 = S[i2], p3 = S[i3], t2 = t * t, t3 = t2 * t, w0 = -0.5 * t3 + t2 - 0.5 * t, w1 = 1.5 * t3 - 2.5 * t2 + 1, w2 = -1.5 * t3 + 2 * t2 + 0.5 * t, w3 = 0.5 * t3 - 0.5 * t2;
        P[o + q * 3] = p0.x * w0 + p1.x * w1 + p2.x * w2 + p3.x * w3; P[o + q * 3 + 1] = p0.y * w0 + p1.y * w1 + p2.y * w2 + p3.y * w3; P[o + q * 3 + 2] = p0.z * w0 + p1.z * w1 + p2.z * w2 + p3.z * w3;
      }
      const l = Math.max(0, lerp(this.life[i1], this.life[i2], t)) * (f >= alive - 1 ? 0 : 1), e = l * l * 0.85;
      C[o] = c.r * e; C[o + 1] = c.g * e; C[o + 2] = c.b * e; C[o + 3] = c.r * e * 0.12; C[o + 4] = c.g * e * 0.12; C[o + 5] = c.b * e * 0.12;
    }
    this.mesh.geometry.attributes.position.needsUpdate = true; this.mesh.geometry.attributes.color.needsUpdate = true; this.mesh.visible = true;
  }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

// ───────── 인형 ─────────
const geoCache = new Map(), worn = []; // worn: 주인공이 요즘 입은 차림. 장비를 계속 바꾸니 열두 벌까지만 두고 오래된 것은 버려요
function bodyOf(key, o) {
  let g = geoCache.get(key); if (!g) { g = buildBody(o); geoCache.set(key, g); }
  if (o.hero) { const i = worn.indexOf(key); if (i >= 0) worn.splice(i, 1); worn.push(key); if (worn.length > 12) { const k = worn.shift(), old = geoCache.get(k); geoCache.delete(k); if (old) old.dispose(); } }
  return g;
}
const DIM = { claw: '#c4e79a', daggers: '#ffe0a0', pike: '#c6d8ff', broad: '#ffcf9a', pair: '#cdf0ff', fist: '#ffb39a', bow: '#b8ffe0', fan: '#ffd0e6', staff: '#e6c4ff' }; // 빛나지 않는 무기의 자국 빛깔
const BASIC = { blade: '#a9aeb2', guard: '#5a4630', grip: '#3a2a1c', len: 0.9, wide: 0.036, glow: null };
const HATS = ['none', 'topknot', 'band', 'satgat', 'veil', 'silk', 'crown', 'dugeon', 'horn'], CAPES = ['straw', 'tiger', 'fur'];
function norm(o) { // 모르는 이름이 와도 가까운 것으로 그려요
  const n = { robe: '#8a7a5c', robe2: '#5b4d36', sash: '#3b2f22', skin: '#dcae86', hat: 'topknot', hatColor: null, hatColor2: null, mask: null, weapon: 'sword', cape: null, size: 1, bulk: 1, hero: false, short: false, wide: false, pads: null, cloak: null, trim: null, quilt: false, patch: null, blade: BASIC, glove: null, shoe: null, rank: 0, light: false, ...o };
  if (n.mask && !MASK_ART[n.mask]) n.mask = 'wood'; if (n.weapon !== 'sword' && !REACH[n.weapon]) n.weapon = 'sword'; if (!HATS.includes(n.hat)) n.hat = 'topknot'; if (n.cape && !CAPES.includes(n.cape)) n.cape = 'fur';
  if (!n.blade) n.blade = BASIC; if (!n.size) n.size = 1; if (!n.bulk) n.bulk = 1; return n;
}
// ───────── 몸 둘레에 뜬 것 (3차 전직부터) ─────────
// 갈래마다 [3차, 4차, 5차]. n: 개수, k: 크기, c: 빛, a: 몸 빛깔, b: 꾸밈 빛깔
const HALO = {
  sword: [{ n: 3, k: 0.56, c: '#ffd772', a: '#fff0c4', b: '#c9962f' }, { n: 4, k: 0.68, c: '#6fb8ff', a: '#cfe8ff', b: '#3f6fb0' }, { n: 6, k: 0.86, c: '#a8e4ff', a: '#ffffff', b: '#ffd86a' }],
  poison: [{ n: 3, k: 0.075, c: '#9ae04a', a: '#5f9a2c', b: '#d8ff8a' }, { n: 5, k: 0.095, c: '#39e08a', a: '#157a48', b: '#b6ffd0' }, { n: 8, k: 0.12, c: '#c46aff', a: '#6a2aa0', b: '#d0ff6a' }],
  dart: [{ n: 4, k: 0.34, c: '#ffbe4a', a: '#ffe6b0', b: '#8c2f26' }, { n: 6, k: 0.42, c: '#a184ff', a: '#e0d4ff', b: '#4a3790' }, { n: 10, k: 0.5, c: '#ffa040', a: '#fff4d0', b: '#d9861f' }],
  spear: [{ n: 4, k: 0.5, c: '#8fb4ff', a: '#dfeaff', b: '#6f8cff' }, { n: 6, k: 0.58, c: '#a58aff', a: '#ece4ff', b: '#6a4fd8' }, { n: 8, k: 0.7, c: '#bfe0ff', a: '#ffffff', b: '#ffe27a' }],
  dao: [{ n: 3, k: 0.42, c: '#ff8a3a', a: '#ffcf8a', b: '#c8401c' }, { n: 5, k: 0.5, c: '#ff5f2a', a: '#ffb066', b: '#a82a18' }, { n: 8, k: 0.56, c: '#ffc04a', a: '#fff0c0', b: '#ff5a26' }],
  twin: [{ n: 4, k: 0.3, c: '#8fe4ff', a: '#e2f7ff', b: '#5fb8f0' }, { n: 6, k: 0.36, c: '#6fc8ff', a: '#d6efff', b: '#4a8ff0' }, { n: 8, k: 0.44, c: '#c4f2ff', a: '#ffffff', b: '#8fd0ff' }],
  fist: [{ n: 4, k: 0.105, c: '#ff6a50', a: '#c8503c', b: '#ffb46a' }, { n: 4, k: 0.125, c: '#ff4f45', a: '#ff8a66', b: '#ffd27a' }, { n: 6, k: 0.145, c: '#ffb04a', a: '#ff7458', b: '#ffe08a' }],
  bow: [{ n: 5, k: 0.52, c: '#6ff0b8', a: '#dcffee', b: '#35c98a' }, { n: 7, k: 0.6, c: '#4fe0d0', a: '#d4fff8', b: '#2aa8b0' }, { n: 9, k: 0.72, c: '#b8ff9a', a: '#ffffff', b: '#ffe27a' }],
  fan: [{ n: 3, k: 0.17, c: '#ff9ecb', a: '#ffe6f1', b: '#ff6aa8' }, { n: 5, k: 0.19, c: '#ff86d8', a: '#ffdcf6', b: '#d85ac8' }, { n: 7, k: 0.23, c: '#ffc0dc', a: '#ffffff', b: '#ffcf6a' }],
  beast: [{ n: 5, k: 0.2, c: '#ffd95a', a: '#ffe27a', b: '#c23a2a' }, { n: 7, k: 0.23, c: '#e0a0ff', a: '#ffdc66', b: '#8a2ac0' }, { n: 10, k: 0.26, c: '#ffe27a', a: '#fff0a8', b: '#d8402a' }],
};
const haloGeo = {}; let haloMat = null;
const _hm = new Matrix4(), _he = new Euler(), _hq = new Quaternion(), _hp = new Vector3(), _hs = new Vector3();
const moteMat = (c) => glowMats['*' + c] || (glowMats['*' + c] = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); // 전설 무기 둘레를 도는 조각
const auraMat = (c) => glowMats[c] || (glowMats[c] = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
function haloShape(id, j) { // 한 자루의 모양과 그것을 감싼 빛. 날 끝이 +y
  const key = id + j; if (haloGeo[key]) return haloGeo[key];
  const h = HALO[id][j], b = new Build(), k = h.k; let g;
  if (id === 'poison') {
    b.add(new THREE.IcosahedronGeometry(k, 2), (v, c) => { c.set(h.a).lerp(_c.set(h.b), clamp(v.y / k * 0.5 + 0.3 + 0.3 * Math.sin(v.x * 60 + v.y * 34), 0, 1)); }, 0, null, 1.55);
    for (const [x, z, r] of [[0.95, 0.3, 0.26], [-0.7, 0.8, 0.2], [0.1, -1.1, 0.22]]) b.add(ball(6, 5), h.b, 0, mx(x * k, k * 0.7 * z, z * k, 0, 0, 0, r * k), 1.7);
    g = new THREE.SphereGeometry(k * 1.75, 12, 9);
  } else if (id === 'spear') { // 번개를 벼린 창끝. 미늘이 돋고 뒤로 꺾인 꼬리를 끌어요
    const w = 0.042 + j * 0.008; b.add(tube([[k, 0.002, 0.001], [k * 0.72, w, 0.009], [k * 0.52, w * 0.62, 0.009], [k * 0.44, 0.012, 0.008]], 4, { flat: true }), h.a, 0, null, 1.55);
    for (const s of [1, -1]) b.add(bladePath([[s * 0.008, k * 0.47], [s * w * 1.35, k * 0.42], [s * w * 1.9, k * 0.6]], [0.012, 0.014, 0.001], 0.006), h.a, 0, null, 1.6);
    b.add(bladePath([[0, k * 0.46], [w * 0.55, k * 0.33], [-w * 0.5, k * 0.24], [w * 0.4, k * 0.1], [-w * 0.2, 0], [0, -k * 0.16]], [0.012, 0.013, 0.012, 0.01, 0.008, 0.001], 0.007), h.b, 0, null, 1.9);
    g = tube([[k * 1.08, 0.003, 0.003], [k * 0.74, w * 2, 0.034], [k * 0.46, w * 2.1, 0.032], [k * 0.2, w * 1.1, 0.024], [-k * 0.2, 0.003, 0.003]], 8);
  } else if (id === 'dao') { // 불붙은 도. 등에서 불꽃이 일어요
    const w = 0.05 + j * 0.008, line = [[0, 0.02], [w * 0.16, k * 0.34], [w * 0.2, k * 0.66], [-w * 0.35, k * 0.88], [-w * 1.3, k]], fat = [0.6, 0.86, 1, 0.7, 0.03];
    b.add(bladePath(line, fat.map((q) => q * w), 0.009), h.a, 0, null, 1.5); b.add(bladePath(line.map((p, i) => [p[0] + w * fat[i] * 0.72, p[1]]), fat.map((q) => q * w * 0.34), 0.0105), '#fff2c8', 0, null, 1.9);
    for (const [y, q] of [[0.3, 0.9], [0.52, 1.2], [0.74, 1]]) b.add(bladePath([[-w * 0.7, k * y], [-w * (0.9 + q * 0.5), k * (y + 0.05)], [-w * (1 + q), k * (y + 0.2)]], [0.022, 0.016, 0.001], 0.006), h.b, 0, null, 1.9);
    b.add(tube([[0.03, 0.014], [-0.1, 0.012]], 6), '#3a1a12', 0); b.add(ball(7, 5), h.b, 0, mx(0, -0.112, 0, 0, 0, 0, 0.02), 1.5);
    g = tube([[k * 1.08, 0.004, 0.004, -w * 1.3], [k * 0.86, w * 1.5, 0.034, -w * 0.4], [k * 0.5, w * 1.9, 0.036, -w * 0.1], [0.04, w * 1.2, 0.03], [-0.03, 0.004, 0.004]], 8);
  } else if (id === 'twin') { // 모난 얼음 조각. 곁에 작은 것이 돋아요
    const w = 0.046 + j * 0.008; b.add(tube([[k, 0.002], [k * 0.6, w], [k * 0.06, w * 0.82], [-k * 0.28, 0.002]], 6, { flat: true }), h.a, 0, null, 1.5);
    for (const s of [1, -1]) b.add(tube([[k * (s > 0 ? 0.5 : 0.36), 0.002], [k * 0.24, w * 0.5], [0, w * 0.4], [-k * 0.12, 0.002]], 5, { flat: true }), h.b, 0, mx(s * w * 0.75, k * 0.02, 0, 0, 0, s * -0.5), 1.7);
    g = tube([[k * 1.1, 0.003], [k * 0.6, w * 1.9], [0, w * 1.9], [-k * 0.4, 0.003]], 8);
  } else if (id === 'fist' && !j) { // 달아오른 바위 조각
    b.add(new THREE.IcosahedronGeometry(k, 0), (v, c, i) => { c.set(h.a).lerp(_c.set(h.b), (Math.floor(i / 3) * 7) % 5 === 0 ? 0.8 : 0.12); }, 0, mx(0, 0, 0, 0.3, 0.2, 0, 1, 1.25, 0.85), 1.45); b.add(new THREE.IcosahedronGeometry(k * 0.4, 0), h.b, 0, mx(k * 1.15, k * 0.7, 0), 1.7); b.add(new THREE.IcosahedronGeometry(k * 0.3, 0), h.a, 0, mx(-k * 0.95, -k * 0.9, k * 0.3), 1.6);
    g = new THREE.SphereGeometry(k * 1.7, 10, 8);
  } else if (id === 'fist') { // 기운으로 빚은 주먹. 마디가 +y
    b.add(box(), h.a, 0, mx(0, -k * 0.15, 0, 0, 0, 0, k * 1.5, k * 1.05, k), 1.5); for (let i = 0; i < 4; i++) b.add(box(), h.a, 0, mx((i - 1.5) * k * 0.4, k * 0.52, 0, 0, 0, 0, k * 0.35, k * 0.52, k * 0.92), 1.75);
    b.add(box(), h.b, 0, mx(k * 0.12, k * 0.2, k * 0.62, 0, 0, 0.35, k * 0.95, k * 0.34, k * 0.32), 1.6); b.add(tube([[-k * 0.62, k * 0.6, k * 0.48], [-k * 0.8, k * 0.76, k * 0.62], [-k * 1.02, k * 0.6, k * 0.48]], 8), h.b, 0, null, 1.7); // 엄지와 손목 테
    g = new THREE.SphereGeometry(k * 1.75, 10, 8);
  } else if (id === 'bow') { // 빛으로 빚은 화살
    const w = 0.026 + j * 0.005; b.add(tube([[k * 0.84, 0.0075], [-k * 0.02, 0.006]], 5), h.a, 0, null, 1.7); b.add(tube([[k * 1.04, 0.002, 0.001], [k * 0.86, w, 0.008], [k * 0.8, w * 0.35, 0.007]], 4, { flat: true }), h.a, 0, null, 1.6);
    for (const r of [0, PI / 2]) b.add(bladePath([[0, k * 0.2], [0, k * 0.12], [0, k * 0.02], [0, -k * 0.06]], [0.003, w * 0.9, w * 1.05, 0.003], 0.003), h.b, 0, mx(0, 0, 0, 0, r, 0), 1.8);
    g = tube([[k * 1.12, 0.003], [k * 0.86, w * 1.8], [k * 0.5, w * 0.95], [k * 0.08, w * 1.6], [-k * 0.12, 0.003]], 8);
  } else if (id === 'fan') { // 작은 부채와 곁에 날리는 꽃잎 셋
    const m = () => mx(0, 0, 0, 0, 0, PI); b.add(pleat(k * 0.32, k * 0.84, 0.95, 8), h.a, 0, m(), 1.4); b.add(pleat(k * 0.84, k, 0.95, 8), h.b, 0, m(), 1.8);
    for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.475; b.add(box(), h.b, 0, mx(Math.sin(a) * k * 0.5, Math.cos(a) * k * 0.5, 0, 0, 0, -a, 0.007, k * 0.98, 0.014), 1.3); } b.add(ball(6, 5), h.b, 0, mx(0, 0, 0, 0, 0, 0, 0.018), 1.7);
    for (const [x, y, z, r] of [[1.15, 0.75, 0.35, 0.8], [-1.2, 0.3, -0.3, -0.6], [0.55, -0.45, 0.3, 2.1]]) b.add(bladePath([[0, -0.22 * k], [0, -0.04 * k], [0, 0.14 * k], [0, 0.22 * k]], [0.001, k * 0.13, k * 0.12, k * 0.03], 0.004), h.a, 0, mx(x * k, y * k, z * k, r, r * 0.6, r), 1.7);
    g = tube([[k * 1.14, k * 0.45, 0.025], [k * 0.82, k * 0.98, 0.04], [k * 0.3, k * 0.42, 0.034], [-0.03, 0.01, 0.01]], 10);
  } else if (id === 'beast') { // 노란 부적. 앞뒤에 붉은 글발
    b.add(box(), h.a, 0, mx(0, 0, 0, 0, 0, 0, k * 0.5, k, 0.006), 1.35); for (const [y, u, v] of [[0.4, 0.34, 0.06], [-0.02, 0.05, 0.66], [0.2, 0.26, 0.045], [0.05, 0.32, 0.045], [-0.12, 0.22, 0.045], [-0.4, 0.3, 0.05]]) b.add(box(), h.b, 0, mx(0, y * k, 0, 0, 0, 0, u * k, v * k, 0.0095), 1.2);
    g = new THREE.BoxGeometry(k * 0.7, k * 1.22, 0.035);
  } else {
    const w = id === 'sword' ? 0.03 + j * 0.007 : 0.026 + j * 0.005;
    b.add(tube([[0.05 + k, 0.002, 0.001], [0.05 + k * 0.82, w * (id === 'sword' ? 0.88 : 1.15), 0.006], [0.05 + k * 0.4, w * 0.95, 0.007], [0.045, w * (id === 'sword' ? 1 : 0.5), 0.007]], 4, { flat: true }), h.a, 0, null, 1.5);
    if (id === 'sword') { b.add(box(), h.b, 0, mx(0, 0.036, 0, 0, 0, 0, 0.13 + j * 0.03, 0.024, 0.036), 1.15); for (const s of [1, -1]) b.add(new THREE.ConeGeometry(0.014, 0.05, 4), h.b, 0, mx(s * (0.068 + j * 0.015), 0.056, 0, 0, 0, s * -0.5), 1.15); b.add(tube([[0.03, 0.014], [-0.1, 0.012]], 6), '#3a2a2a', 0); b.add(ball(7, 5), h.b, 0, mx(0, -0.112, 0, 0, 0, 0, 0.02), 1.3); }
    else { b.add(tube([[0.05, 0.013], [-0.06, 0.011]], 6), h.b, 0, null, 1); b.add(tube([[-0.055, 0.022, 0.006], [-0.075, 0.03, 0.007], [-0.095, 0.022, 0.006]], 6), h.b, 0, null, 1.2); b.add(tube([[-0.09, 0.008, 0.004], [-0.17, 0.018, 0.004], [-0.27, 0.002, 0.002]], 5), h.c, 0, null, 1.6); }
    g = tube([[0.1 + k, 0.003, 0.003], [0.04 + k * 0.8, w * 2.1, 0.03], [0.05, w * 2, 0.028], [-0.02, 0.004, 0.004]], 8);
  }
  return (haloGeo[key] = [b.geo(), g]);
}
const _c = new Color();
const glowMats = {}, NONE = {};
const _w = new Vector3(), _w2 = new Vector3();

export function makeFigure(opts = {}) {
  let o = norm(opts); const thin = !!o.light, shade = !view.low && !thin; // thin: 떼로 나오는 졸개. 그림자를 끄고 가면은 한 장으로 그려요
  const root = new THREE.Group(), inner = new THREE.Group(); root.add(inner);
  const W = 1 + (o.bulk - 1) * 0.55, R = rest(W), bones = [], bone = {};
  for (const n of o.weapon === 'sword' ? [...BONES, 'pole'] : BONES) {
    const b = new THREE.Bone(), p = PARENT[n], r = R[n]; b.name = n; bone[n] = b; bones.push(b);
    if (p) { const q = R[p]; b.position.set(r[0] - q[0], r[1] - q[1], r[2] - q[2]); bone[p].add(b); } else { b.position.set(...r); inner.add(b); }
    b.rotation.order = n.startsWith('hand') || n.startsWith('pony') || n.startsWith('cape') ? 'XYZ' : 'YXZ';
  }
  const mat = bodyMat(), mesh = new THREE.SkinnedMesh(new BufferGeometry(), mat);
  mesh.frustumCulled = false; mesh.castShadow = shade; mesh.receiveShadow = false; inner.add(mesh);
  root.updateMatrixWorld(true);
  const skel = new THREE.Skeleton(bones);
  mesh.bind(skel, new Matrix4());

  if (!blobGeo) { blobGeo = new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2); blobMat = new THREE.MeshBasicMaterial({ map: dotTex(), color: 0x000000, transparent: true, opacity: 0.42, depthWrite: false, fog: false }); }
  const blob = new THREE.Mesh(blobGeo, blobMat); blob.position.y = 0.014; blob.scale.setScalar(1.05 * o.size * (0.7 + 0.3 * o.bulk)); blob.renderOrder = 1; root.add(blob);

  const chest = new THREE.Object3D(), head = new THREE.Object3D(), hand = new THREE.Object3D(), tip = new THREE.Object3D(), base = new THREE.Object3D(), palm = new THREE.Object3D(), tipL = new THREE.Object3D(), baseL = new THREE.Object3D();
  chest.position.set(0, 0.06, 0.08); bone.chest.add(chest); head.position.set(0, 0.15, 0); bone.head.add(head); bone.handR.add(hand, tip, base); palm.position.set(0, -0.06, 0.02); bone.handL.add(palm, tipL, baseL);

  // 가면
  let masks = [], mMat = null;
  if (o.mask && MASK_ART[o.mask]) {
    mMat = maskMat(o.mask);
    if (thin) oneMask(); else twoMasks();
  }
  function oneMask() { const m = new THREE.Mesh(wholeMask(o.mask, LOWHAT[o.hat]), mMat); m.userData = { shared: true, whole: true }; bone.head.add(m); masks.push(m); }
  function twoMasks() { for (const h of halves(o.mask, LOWHAT[o.hat])) { const m = new THREE.Mesh(h.geo, mMat); m.position.copy(h.c); m.userData = { shared: true, c: h.c, s: h.s }; m.castShadow = shade; bone.head.add(m); masks.push(m); } }

  // 옷 입히기
  const lamps = []; let glows = [], trailL = null; // 왼손 자국은 두 손 무기를 처음 들 때 한 번만 만들어요
  const st = { t: rnd(10), ph: rnd(TAU), seed: rnd(TAU), carry: 'low', dual: false, heavy: o.weapon === 'maul' || o.weapon === 'club', grip: null, front: 1, back: 0.3, low: 0, bow: 0, own: null, war: -9, air: false }, TINT = new Color('#fff4da');
  function shine(b, c, rows, x, y, turn) {
    const m = new THREE.Mesh(tube(rows, 8), auraMat(c)); m.renderOrder = 4; m.position.set(x, y, 0); m.rotation.x = turn; b.add(m); glows.push(m); return m;
  }
  function haze(l, held, q) { // 수투, 활, 부채를 감싸는 빛. [고리들, 옆으로 민 만큼, 세운 각]. q는 전설 무기의 크기
    if (held === 'fist') { const k = fistK(l); return [[[0.05, 0.05 * k, 0.055 * k], [0.02, 0.082 * k, 0.082 * k], [-0.05, 0.088 * k, 0.092 * k], [-0.12 - (q ? q.L * 0.5 : 0), 0.02, 0.03]], 0.012, 0]; }
    if (held === 'bow') { const H = (q ? q.y + q.L * 0.9 : bowLen(l)), w = l.wide * 0.3; return [[[H * 1.06, 0.004, 0.004, 0, -0.09], [H * 0.8, 0.02 + w, 0.032 + w, 0, -0.095], [H * 0.5, 0.024 + w, 0.036 + w, 0, -0.02], [0, 0.024, 0.04, 0, 0.012], [-H * 0.5, 0.024 + w, 0.036 + w, 0, -0.02], [-H * 0.8, 0.02 + w, 0.032 + w, 0, -0.095], [-H * 1.06, 0.004, 0.004, 0, -0.09]], 0, PI / 2]; }
    const R = q ? q.y + q.L : fanLen(l) * 1.1, a = Math.sin(fanA(l)); return [[[-0.03, 0.02, 0.012], [-R * 0.4, R * 0.44 * a, 0.03], [-R * 0.72, R * 0.8 * a, 0.038], [-R * 0.92, R * 0.55 * a, 0.03], [-R * 1.06, R * 0.12, 0.01]], 0, 0];
  }
  function relic(l, held, q, u) { // 전설 무기의 빛과 둘레를 도는 조각들
    for (const s of TWO.includes(held) ? [1, -1] : [held === 'bow' ? 1 : -1]) {
      const b = s > 0 ? bone.handL : st.grip ? bone.pole : bone.handR, claw = held === 'claw', veil = held === 'fist' || held === 'bow' || held === 'fan' ? haze(l, held, q) : null, mo = uniqMotes(l.uniq, held, q.L, q.W), seat = new THREE.Object3D(); seat.applyMatrix4(seats(held, s, q).crest); if (mo || !(claw || veil)) b.add(seat);
      if (claw) shine(b, u.c, [[-0.02, 0.03, 0.045], [-0.06, 0.05, 0.08], [-0.05 - q.L * 0.6, 0.044, 0.082], [-0.09 - q.L, 0.004, 0.02]], s * 0.032, 0, 0).userData = { beat: 2 + s };
      else if (veil) shine(b, u.c, veil[0], s * veil[1], 0, veil[2]).userData = { beat: 2 + s };
      else shine(seat, u.c, uniqGlow(l.uniq, held, q.L, q.W, q.th).rows.reverse(), 0, 0, 0).userData = { seat, beat: 2 + s };
      if (mo) { const g = new BufferGeometry(), m = new THREE.Mesh(g, moteMat(u.c)); g.setAttribute('position', new Float32BufferAttribute(mo.P, 3)); m.renderOrder = 4; m.position.y = mo.y; m.userData = { seat, spin: mo.spin, flat: mo.flat }; seat.add(m); glows.push(m); }
    }
  }
  const shimmer = () => { for (const m of glows) { const q = m.userData; if (q.spin) m.rotation[q.flat ? 'z' : 'y'] = st.t * q.spin; else if (q.beat) { const k = 1 + 0.08 * Math.sin(st.t * 3.1 + q.beat); m.scale.set(k, 1, k); } } }; // 전설 무기의 빛은 숨 쉬듯 커졌다 작아져요
  function dress() {
    const held = holdOf(o), l = o.blade, u = uniqOf(o), q = u && udim(l, held); st.carry = CARRY[held] || 'low'; st.dual = TWO.includes(held) || held === 'twin'; st.grip = GRIP[held] ? held : null; st.own = OWN[held] || null; st.bow = held === 'bow' ? BRACE : 0;
    if (bone.pole) { (st.bow ? bone.handL : bone.handR).add(bone.pole); if (!st.grip) { bone.pole.position.set(0, st.bow, 0); bone.pole.quaternion.identity(); } } // 활을 들면 pole 뼈는 왼손으로 옮겨 가서 시위의 가운데가 돼요
    st.low = u && held === 'sword' ? Math.max(0, Math.acos(Math.min(1, 0.78 / (0.08 + q.L))) - 0.9) : 0; (st.grip ? bone.pole : st.bow ? bone.handL : bone.handR).add(tip, base); // low: 긴 전설 검의 끝이 땅에 닿지 않게 손목을 더 들어요
    const key = JSON.stringify([o.robe, o.robe2, o.sash, o.skin, o.hat, o.hatColor, o.hatColor2, o.weapon, o.cape, o.bulk, o.hero, o.short, o.wide, o.pads, o.cloak, o.trim, o.quilt, o.patch, o.blade, o.glove, o.shoe, o.rank]);
    mesh.geometry = bodyOf(key, o);
    if (held === 'claw') { const n = u ? q.L : clawLen(l); tip.position.set(-0.03, -0.05 - n, 0); base.position.set(-0.02, -0.04, 0); tipL.position.set(0.03, -0.05 - n, 0); baseL.position.set(0.02, -0.04, 0); }
    else if (held === 'daggers') { const n = u ? q.L : dagLen(l); tip.position.set(0, -0.05, -0.07 - n); base.position.set(0, -0.01, -0.05); tipL.position.copy(tip.position); baseL.position.copy(base.position); }
    else if (held === 'pair') { const n = u ? q.L : pairLen(l); tip.position.set(0, -0.07 - n, 0); base.position.set(0, -0.12 - n * 0.2, 0); tipL.position.copy(tip.position); baseL.position.copy(base.position); }
    else if (held === 'fist') { tip.position.set(0, -0.12 - (u ? q.L * 0.4 : 0.03), 0); base.position.set(0, 0.07, 0); tipL.position.copy(tip.position); baseL.position.copy(base.position); }
    else if (held === 'bow') { tip.position.set(0, -0.16, 0); base.position.set(0, 0.02, 0); tipL.position.copy(tip.position); baseL.position.copy(base.position); } // 활 한가운데의 앞. 화살이 나가는 자리예요
    else if (held === 'fan') { const n = u ? q.y + q.L : fanLen(l) * 1.1; tip.position.set(0, -n, 0); base.position.set(0, -n * 0.4, 0); tipL.position.copy(tip.position); baseL.position.copy(base.position); }
    else if (held === 'staff') { const n = staffLen(l); st.front = n; st.back = BUTT; tip.position.set(0, -n, 0); base.position.set(0, 0.36 - n, 0); tipL.position.copy(tip.position); baseL.position.copy(base.position); }
    else if (st.grip) { // 창은 창날 언저리만, 도는 날 전체가 자국을 남겨요
      const pike = held === 'pike', n = pike ? pikeLen(l) : u ? q.y + q.L : 0.076 + broadLen(l); st.front = n; st.back = pike ? BUTT : 0.24;
      tip.position.set(pike ? 0 : u ? uniqGlow(l.uniq, held, q.L, q.W, q.th).tip : -0.8 * broadW(l), -n, 0); base.position.set(0, pike ? 0.25 + (u ? q.L : 0.2 + l.len * 0.14) - n : -0.3, 0); tipL.position.copy(tip.position); baseL.position.copy(base.position);
    } else { const r = o.weapon === 'sword' ? [0.3, 0.08 + (u ? q.L : l.len)] : REACH[o.weapon] || REACH.none; tip.position.set(0, -r[1], 0); base.position.set(0, -r[0], 0); tipL.position.copy(tip.position); baseL.position.copy(base.position); }
    for (const m of glows) { (m.userData.seat || m).removeFromParent(); m.geometry.dispose(); } glows.length = 0;
    if (st.dual && !trailL) trailL = new Trail('#ffe9bd');
    if (o.hero) { const c = u ? u.c : l.glow; for (const T of [trail, trailL]) if (T) { T.c.set(c || DIM[held] || '#ffe9bd'); if (c) T.c.lerp(TINT, 0.35); } } // 자국의 색은 무기의 빛을 따라가요
    if (o.weapon !== 'sword') return; if (u) { relic(l, held, q, u); return; } if (!l.glow) return;
    if (held === 'sword') { shine(bone.handR, l.glow, [[-0.05, 0.01, 0.01], [-0.12, 0.05, 0.03], [-0.08 - l.len * 0.85, 0.042, 0.026], [-0.12 - l.len, 0.004, 0.004]], 0, 0, 0); if (!o.hero) trail.c.set(l.glow).lerp(TINT, 0.35); return; }
    if (held === 'pike') { const n = pikeLen(l), h = 0.2 + l.len * 0.14, w = l.wide * 0.95; shine(bone.pole, l.glow, [[h - n + 0.04, 0.012, 0.012], [h * 0.7 - n, w + 0.028, 0.032], [h * 0.36 - n, w * 0.8 + 0.022, 0.028], [-n - 0.05, 0.004, 0.004]], 0, 0, 0); return; }
    if (held === 'broad') { const n = broadLen(l), w = broadW(l), y = -0.076; shine(bone.pole, l.glow, [[-0.05, 0.012, 0.012], [y - n * 0.3, w + 0.018, 0.034, w * 0.05], [y - n * 0.58, w * 1.1 + 0.02, 0.034, w * 0.2], [y - n * 0.8, w * 1.1 + 0.018, 0.032, w * 0.1], [y - n * 1.03, 0.006, 0.006, -w * 0.8]], 0, 0, 0); return; }
    if (held === 'staff') { const n = staffLen(l), r = staffR(l); shine(bone.pole, l.glow, [[0.08 + 2 * r - n, 0.012, 0.012], [0.05 + r * 1.6 - n, r * 0.9, 0.034], [0.05 + r - n, r * 1.3, 0.04], [0.05 + r * 0.3 - n, r * 0.95, 0.034], [-n - 0.05, 0.004, 0.004]], 0, 0, 0); return; }
    if (held === 'bow' || held === 'fan') { const z = haze(l, held); shine(held === 'bow' ? bone.handL : bone.handR, l.glow, z[0], z[1], 0, z[2]); return; }
    for (const s of [1, -1]) {
      const b = s > 0 ? bone.handL : bone.handR;
      if (held === 'claw') { const n = clawLen(l); shine(b, l.glow, [[-0.02, 0.03, 0.045], [-0.06, 0.05, 0.075], [-0.05 - n * 0.6, 0.042, 0.075], [-0.09 - n, 0.004, 0.02]], s * 0.032, 0, 0); }
      else if (held === 'fist') { const z = haze(l, held); shine(b, l.glow, z[0], s * z[1], 0, z[2]); }
      else if (held === 'pair') { const n = pairLen(l); shine(b, l.glow, [[-0.05, 0.01, 0.01], [-0.11, 0.045, 0.028], [-0.08 - n * 0.82, 0.038, 0.024], [-0.12 - n, 0.004, 0.004]], 0, 0, 0); }
      else { const n = dagLen(l); shine(b, l.glow, [[-0.05, 0.01, 0.01], [-0.1, 0.03, 0.045], [-0.06 - n * 0.8, 0.026, 0.04], [-0.1 - n, 0.004, 0.004]], 0, -0.012, PI / 2); }
    }
  }
  const trail = new Trail(o.hero ? '#ffe9bd' : '#d8c8a8');
  dress();
  inner.scale.setScalar(o.size);

  // 움직임 상태
  const cur = new Float32Array(NP), tgt = new Float32Array(NP), from = new Float32Array(NP);
  let loop = 'idle', clip = null, flash = 0, flashT = 1, sq = 0, sqv = 0, kz = 0, crackK = 0, lastX = null, lastZ = 0, lastYaw = 0, vf = 0, vs = 0, dead = false, step = 0;
  const cloth = [bone.pony, bone.pony2, bone.cape, bone.cape2].map((b, i) => ({ b, x: 0, z: 0, vx: 0, vz: 0, k: [70, 46, 60, 40][i], d: [8, 6, 9, 7][i], g: [0.16, 0.12, 0.13, 0.1][i], lo: i < 2 ? -0.25 : 0.02, hi: i < 2 ? 1.1 : 0.8 }));
  function pose(a) { LOOPS[loop](a, st); if (st.grip) GRIP[st.grip].loop(a, loop, st); else if (st.low && (loop === 'idle' || loop === 'walk')) a[JI.handR] += st.low; } // 되풀이 자세에 무기를 쥔 모양을 더해요
  pose(cur);

  function apply() {
    for (let i = 0; i < J.length; i++) { const b = bone[J[i]], k = i * 3; b.rotation.set(cur[k], cur[k + 1], cur[k + 2]); }
    // 발이 땅에 닿게 엉덩이 높이를 맞춰요
    let need = 0;
    for (const l of ['legL', 'legR']) {
      const a = cur[JI[l]], s = a + cur[JI[l === 'legL' ? 'shinL' : 'shinR']];
      need = Math.max(need, THIGH * Math.cos(a) + SHIN * Math.cos(s) + Math.max(0.15 * Math.sin(s), -0.04 * Math.sin(s)));
    }
    bone.hip.position.set(cur[HX], HIP + cur[HY] + (need - HIP) * cur[GR], cur[HZ]);
    inner.rotation.y = cur[YAW]; if (st.grip) grasp(bone, cur, st); else if (st.bow) nock();
  }
  function nock() { // 시위 가운데(pole 뼈)를 당긴 만큼 오른손으로 끌어가고, 놓으면 잠깐 떨게 해요
    const p = bone.pole.position; let w = 0; p.set(0, st.bow, 0); if (!clip || !clip.d.pull) return;
    const c = clip, r = c.wind - c.ts; w = c.t < r ? smooth(0.25, 1, c.t / Math.max(0.01, c.ta)) : 1 - clamp((c.t - r) / c.ts, 0, 1);
    if (w > 0.01) { bone.handR.updateWorldMatrix(true, false); bone.handL.updateWorldMatrix(true, false); bone.handL.worldToLocal(_w.setFromMatrixPosition(bone.handR.matrixWorld)); if (_w.y > st.bow) p.lerp(_w, w); }
    else { const s = c.t - c.wind; if (s >= 0) p.y += 0.022 * Math.sin(s * 95) * Math.exp(-s * 16); }
  }
  const mark = (T, t, b) => { if (!T.mesh.parent && root.parent) root.parent.add(T.mesh); t.getWorldPosition(_w); b.getWorldPosition(_w2); T.push(_w, _w2); }; // 자국에 새 자리 하나
  const mix = (out, a, b, t) => { for (let i = 0; i < NP; i++) out[i] = a[i] + (b[i] - a[i]) * t; };

  // 몸 둘레에 뜬 것. 인스턴스 둘(몸, 빛)로 한꺼번에 그려요
  let ring = null, ringK = '', ringS = 0;
  function unring() { if (!ring) return; for (const m of ring.m) { m.removeFromParent(); m.dispose(); } ring = null; }
  function spinRing(dt) {
    const { id, j, h, m } = ring, t = st.t, n = h.n; ringS += ((clip && clip.d.stay ? 0 : 1) - ringS) * (1 - Math.exp(-5 * dt)); // 쓰러지면 사그라져요
    for (let i = 0; i < n; i++) {
      let k = ringS;
      if (id === 'sword') { // 3, 4차는 등 뒤에 부채처럼 펴고, 5차는 바퀴처럼 돌아요
        const a = j > 1 ? (i / n) * TAU + t * 0.6 : (i - (n - 1) / 2) * (j ? 0.4 : 0.46) + 0.1 * Math.sin(t * 0.8), r = 0.3 + j * 0.03 + 0.03 * Math.sin(t * 1.7 + i * 1.1);
        _hp.set(Math.sin(a) * r, 1.14 + Math.cos(a) * r, -0.52 - 0.03 * (i % 2)); _he.set(0, j > 1 ? 0 : 0.5 * Math.sin(t * 0.9 + i * 1.3), -a, 'ZYX');
      } else if (id === 'poison') {
        const a = (i / n) * TAU + t * 0.95; _hp.set(Math.sin(a) * (0.7 + j * 0.05), 1.0 + (j > 1 ? (i % 2 ? 0.26 : -0.22) : 0) + 0.13 * Math.sin(t * 1.6 + i * 2.1), Math.cos(a) * (0.7 + j * 0.05)); _he.set(t * 0.7 + i, a, 0, 'XYZ'); k *= 1 + 0.1 * Math.sin(t * 3 + i * 1.7);
      } else if (id === 'spear') { // 3, 4차는 어깨 위로 둘러서고, 5차는 등 뒤에서 돌아요. 모두 앞을 겨누고 번갈아 내질러요
        const a = j > 1 ? (i / n) * TAU + t * 0.8 : (i - (n - 1) / 2) * (j ? 0.46 : 0.62), r = 0.57 + j * 0.05, jab = Math.max(0, Math.sin(t * 2.6 + i * 2.4)) ** 4 * clamp(0.5 + Math.cos(a), 0, 1);
        _hp.set(Math.sin(a) * r, 1.18 + Math.cos(a) * r, (j > 1 ? -0.84 : -0.5) + 0.24 * jab + 0.02 * Math.sin(t * 1.9 + i)); _he.set(PI / 2, -a, 0, 'XYZ');
      } else if (id === 'dao') { // 허리 둘레에 눕힌 톱니바퀴. 칼끝이 바깥을 보고, 5차는 비스듬히 기울어 돌아요
        const a = (i / n) * TAU + t * (1.5 + j * 0.25), r = 0.5 + 0.03 * Math.sin(t * 2.2 + i * 1.9);
        _hp.set(Math.sin(a) * r, 0.98 + (j > 1 ? 0.15 * Math.sin(a - t * 0.5) : 0.04 * Math.sin(t * 1.6 + i)), Math.cos(a) * r); _he.set(PI / 2, a, 0, 'YXZ');
      } else if (id === 'twin') { // 등 뒤에서 바퀴처럼 돌아요. 5차는 안팎 두 겹이 엇갈려 돌아요
        const d = j > 1 && i % 2 ? -1 : 1, a = (i / n) * TAU + t * 0.85 * d, r = 0.4 + j * 0.04 + (d < 0 ? 0.24 : 0) + 0.03 * Math.sin(t * 1.9 + i * 1.3); _hp.set(Math.sin(a) * r, 1.16 + Math.cos(a) * r, d > 0 ? -0.5 : -0.62); _he.set(0, t * 1.4 + i, -a, 'ZYX');
      } else if (id === 'fist') { // 어깨 둘레에 떠서 앞을 보고 번갈아 내질러요. 3차의 바위는 제자리에서 굴러요
        const a = (i - (n - 1) / 2) * (j > 1 ? 0.62 : 0.86), r = 0.66 + j * 0.04, jab = j ? Math.max(0, Math.sin(t * 2.8 + i * 2.4)) ** 6 : 0; _hp.set(Math.sin(a) * r, 1.1 + Math.cos(a) * r * 0.78 + 0.035 * Math.sin(t * 1.7 + i * 1.9), -0.28 + 0.34 * jab);
        if (j) _he.set(PI / 2 + 0.1 * Math.sin(t * 1.5 + i), 0, 0, 'XYZ'); else _he.set(t * 0.6 + i, t * 0.45 + i * 2, 0, 'XYZ'); k *= 1 + 0.12 * jab;
      } else if (id === 'bow') { // 등 뒤에 부채처럼 펼쳐져 차례로 들썩여요
        const a = (i - (n - 1) / 2) * ((1.7 + j * 0.35) / (n - 1)) + 0.04 * Math.sin(t * 0.9), r = 0.34 + j * 0.03 + 0.08 * Math.max(0, Math.sin(t * 1.8 - i * 0.45)) ** 6; _hp.set(Math.sin(a) * r, 1.08 + Math.cos(a) * r, -0.5 - 0.03 * (i % 2)); _he.set(0, 0.4 * Math.sin(t * 0.9 + i * 1.3), -a, 'ZYX');
      } else if (id === 'fan') { // 몸 둘레를 돌며 저마다 팔랑여요
        const d = j > 1 && i % 2 ? -1 : 1, a = (i / n) * TAU + t * 0.9 * d; _hp.set(Math.sin(a) * (0.74 + j * 0.04), (j > 1 ? (d > 0 ? 1.24 : 0.74) : 1.0) + 0.08 * Math.sin(t * 1.7 + i * 1.7), Math.cos(a) * (0.74 + j * 0.04)); _he.set(0.35 * Math.sin(t * 1.4 + i), a + 0.7 * Math.sin(t * 1.1 + i * 2.1), 0.3 * Math.sin(t * 1.2 + i * 1.4), 'YXZ');
      } else if (id === 'beast') { // 바깥을 보고 둥글게 돌아요. 5차는 위아래 두 줄이 엇갈려 돌아요
        const d = j > 1 && i % 2 ? -1 : 1, a = (i / n) * TAU + t * 0.75 * d, r = 0.72 + j * 0.04; _hp.set(Math.sin(a) * r, (j > 1 ? (d > 0 ? 1.36 : 0.8) : 1.08) + 0.05 * Math.sin(t * 1.8 + i * 2.2), Math.cos(a) * r); _he.set(0.08 * Math.sin(t * 2.1 + i), a, 0.1 * Math.sin(t * 1.5 + i * 1.7), 'YXZ');
      } else {
        const d = j > 1 && i % 2 ? -1 : 1, a = (i / n) * TAU + t * 1.3 * d, r = 0.74 + j * 0.05; _hp.set(Math.sin(a) * r, (j > 1 ? (d > 0 ? 1.3 : 0.78) : 1.05) + 0.05 * Math.sin(t * 2 + i), Math.cos(a) * r); _he.set(0, d > 0 ? a : a + PI, -PI / 2, 'XYZ');
      }
      _hm.compose(_hp, _hq.setFromEuler(_he), _hs.setScalar(Math.max(0.001, k))); m[0].setMatrixAt(i, _hm); m[1].setMatrixAt(i, _hm);
    }
    m[0].instanceMatrix.needsUpdate = m[1].instanceMatrix.needsUpdate = true; m[0].visible = m[1].visible = ringS > 0.02;
  }
  const wrap = (a) => { for (const i of [0, YAW]) a[i] = Math.atan2(Math.sin(a[i]), Math.cos(a[i])); }; // 여러 바퀴 돈 각을 한 바퀴 안으로

  const fig = {
    root, height: 1.66 * o.size, chest, head, hand, tip, tipL, palm, mask: o.mask, opts: o, speed: 0,
    get steps() { return step; },
    get busy() { return !!clip; },
    get looping() { return loop; },
    loop(name) { if (!LOOPS[name]) name = 'idle'; if (clip && clip.d.stay) clip = null; loop = name; return fig; },
    // 한 번 동작. wind초 뒤가 맞는 순간이에요
    play(name, p) {
      p = p || NONE; if (name === 'flee') { clip = null; loop = 'flee'; wrap(cur); return 0; }
      const d = (st.grip ? GRIP[st.grip].clips : st.own || (st.dual ? DUAL : CLIPS))[name]; if (!d || !d.C) return 0; // 없는 이름이면 아무 일도 없어요
      const wind = Math.max(0.02, p.wind === undefined ? (d.quick ? d.dur || 0.05 : 0.24) : p.wind);
      let ts = Math.min(d.ts || 0.12, wind * 0.5), ta = Math.min(0.36, wind - ts);
      if (d.quick) { ts = wind; ta = 0; }
      clip = { d, name, t: 0, wind: d.air && wind < 0.2 ? d.dur : wind, ts, ta, flip: Math.random() < 0.55, dir: Math.random() < 0.5 ? 1 : -1, hold: p.hold === undefined ? (d.hold === undefined ? 0.09 : d.hold) : p.hold, then: p.then, hitAt: false };
      wrap(cur); from.set(cur);
      if (name === 'hit' || name === 'block') sqv -= 2.2;
      if (d.air) { sqv -= 1.6; for (const q of cloth) q.vx += 5; return clip.wind; }
      return wind + 0.1 + clip.hold;
    },
    flash(color = '#ffffff', secs = 0.12) { mat.emissive.set(color); if (mMat) mMat.emissive.set(color); flash = flashT = secs; },
    eyes(c) { // 가면의 두 눈에서 새는 빛. 빛깔을 안 주면 꺼요
      for (const m of lamps) { m.removeFromParent(); m.geometry.dispose(); } lamps.length = 0; if (!c || dead) return;
      for (const s of [-1, 1]) for (const [r, mat2] of [[0.026, moteMat(c)], [0.055, auraMat(c)]]) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), mat2); m.scale.set(1.35, 0.7, 0.6); m.position.set(s * HR * 0.62, HC[1] - 1.33 + HR * 0.15, HC[2] + HR * 1.02); m.renderOrder = 4; bone.head.add(m); lamps.push(m); }
    },
    crack(k) { crackK = clamp(k, 0, 1); if (mMat) mMat.userData.crack.value = Math.min(0.95, crackK * 0.95); if (!thin) masks.forEach((m) => { const g = 0.013 * crackK * crackK; m.position.x = m.userData.c.x + m.userData.s * g; m.rotation.y = m.userData.s * 0.12 * crackK * crackK; }); sqv -= 0.8; },
    split() {
      if (masks.length && masks[0].userData.whole) { masks[0].removeFromParent(); masks = []; twoMasks(); } // 한 장이던 가면을 이제 둘로 나눠요
      const out = masks; masks = [];
      for (const m of out) { m.updateWorldMatrix(true, false); const w = m.matrixWorld.clone(); m.removeFromParent(); w.decompose(m.position, m.quaternion, m.scale); m.userData = { shared: true, side: m.userData.s }; }
      return out;
    },
    mend() { if (dead) return false; if (mMat && !masks.length) { if (thin) oneMask(); else twoMasks(); } fig.crack(0); return true; }, // 쪼개진 가면을 새로 씌워요. 쓰러진 졸개를 다시 쓸 때
    hasMask: () => masks.length > 0,
    setGear({ sword, robe, hat, glove, shoe, job }) { // 장갑과 신발은 { color, color2, glow }
      const n = { ...o };
      if (sword) n.blade = sword;
      if (robe) Object.assign(n, { wide: false, pads: null, cloak: null, trim: null, quilt: false, patch: null }, robe);
      if (hat) { n.hat = hat.hat; n.hatColor = hat.color; n.hatColor2 = hat.color2; }
      if (glove) n.glove = glove; if (shoe) n.shoe = shoe; if (job !== undefined) n.rank = job;
      const was = st.grip; o = n; fig.opts = o; dress(); if (st.grip && st.grip !== was) { clip = null; pose(tgt); cur.set(tgt.subarray(RX), RX); apply(); } // 새로 쥔 창과 도는 바로 제자리에. 게임이 멈춘 채 바꿔도 맞아요
    },
    // 전직 단계에 맞춰 차림을 키우고, 3차부터 몸 둘레에 검, 독구슬, 비도, 번개 창끝, 불붙은 도, 얼음 조각(twin), 바위와 주먹(fist), 빛화살(bow), 부채와 꽃잎(fan), 부적(beast)을 띄워요
    halo(id, job = 0) {
      if (o.hero && o.rank !== job) { o = { ...o, rank: job }; fig.opts = o; dress(); }
      if (!HALO[id]) id = 'sword'; const j = Math.min(5, Math.floor(job)) - 3, key = j >= 0 ? id + j : ''; if (key === ringK) return; unring(); ringK = key; if (!key) return;
      if (!haloMat) haloMat = bodyMat(); const h = HALO[id][j], g = haloShape(id, j), m = [new THREE.InstancedMesh(g[0], haloMat, h.n), new THREE.InstancedMesh(g[1], auraMat(h.c), h.n)];
      for (const q of m) { q.frustumCulled = false; q.castShadow = q.receiveShadow = false; q.scale.setScalar(o.size); root.add(q); } m[1].renderOrder = 4; ring = { id, j, h, m }; ringS = 0; spinRing(0.02);
    },
    squash(k = 1) { sqv -= 2.4 * k; },
    shove(d) { kz = Math.max(-0.55, kz - d); }, // 보고 있는 쪽의 반대로 밀렸다가 돌아와요. 서 있는 자리는 그대로예요
    update(dt) {
      if (dead) return;
      dt = Math.min(dt, 0.05); st.t += dt;
      const stride = loop === 'walk' ? 1.15 : 2.05, ph0 = st.ph; st.ph += (Math.max(0.2, fig.speed) * dt * TAU) / (stride * o.size);
      if (Math.floor(ph0 / PI + 0.5) !== Math.floor(st.ph / PI + 0.5)) step++; if (st.ph > 1000 * TAU) st.ph -= 1000 * TAU;

      st.air = !!clip && !!clip.d.air; if (loop === 'guard' || (clip && !clip.d.quick)) st.war = st.t; // war: 마지막으로 싸운 때
      if (clip) {
        const c = clip, d = c.d; c.t += dt; let end = false;
        if (d.air) { // 뒤로 넘어가며 한 바퀴. 반은 공중제비, 반은 누운 채 팽이처럼 돌아요. 끝에는 제 발로 서요
          const u = clamp(c.t / c.wind, 0, 1), a = smooth(0, 0.2, u), z = smooth(0.8, 1, u), w = Math.sin(c.t * 24) * 0.22 * (1 - z), x0 = from[0], y0 = from[YAW];
          pose(tgt); mix(cur, from, d.C, a); for (let i = 0; i < NP; i++) cur[i] += (tgt[i] - cur[i]) * z;
          cur[JI.armR] += w; cur[JI.armL] -= w; cur[JI.legR] -= w; cur[JI.legL] += w;
          if (c.flip) { cur[0] = x0 * (1 - a) - TAU * smooth(0, 0.96, u); cur[YAW] = y0 * (1 - a) + 0.4 * c.dir * Math.sin(PI * u); cur[HY] += 0.2 * Math.sin(PI * u); }
          else { cur[0] = x0 * (1 - a) - 1.35 * smooth(0, 0.25, u) * (1 - z); cur[YAW] = y0 * (1 - a) + c.dir * TAU * ease.out2(u); }
          if (u >= 1) end = true;
        } else if (c.t < c.ta && d.A) mix(cur, from, d.A, ease.out3(c.t / c.ta));
        else if (c.t < c.wind - c.ts && d.A) { cur.set(d.A); const q = smooth(0, 0.3, c.t - c.ta); cur[JI.armR] -= 0.1 * q; cur[JI.spine] -= 0.04 * q; cur[JI.handR + 2] += 0.025 * Math.sin(st.t * 43) * q; if (st.grip) { cur[SL] -= 0.05 * q; cur[AY + 1] += 0.012 * Math.sin(st.t * 43) * q; } }
        else if (c.t < c.wind) { const t = (c.t - (c.wind - c.ts)) / c.ts; if (d.quick) mix(cur, from, d.C, ease.out2(t)); else mix(cur, d.A, d.C, c.name === 'spin' ? ease.inOut2(t) : ease.in2(t)); }
        else if (c.t < c.wind + 0.1) mix(cur, d.C, d.F, ease.out2((c.t - c.wind) / 0.1));
        else if (d.stay) cur.set(d.F);
        else if (c.t < c.wind + 0.1 + c.hold) cur.set(d.F);
        else end = true;
        if (d.hop && !end) cur[HY] += d.hop * Math.sin(PI * clamp(c.t / (c.wind + 0.1 + c.hold), 0, 1));
        if (!c.hitAt && c.t >= c.wind) { c.hitAt = true; if (!d.quick && !d.air) { for (const q of cloth) { q.vx += 3.5; q.vz += rnd(-3, 3); } sqv += 1.1; } }
        if (end) { if (!d.air) cur.set(d.F); wrap(cur); clip = null; if (c.then) c.then(); }
        else if (d.trail !== false && !d.quick && c.t > c.wind - c.ts && c.t < c.wind + 0.11 && dt > 0) { apply(); root.updateWorldMatrix(true, true); if (!d.left) mark(trail, tip, base); if (trailL && (d.left || d.both)) mark(trailL, tipL, baseL); }
      } else {
        pose(tgt); const k = 1 - Math.exp(-(loop === 'run' || loop === 'walk' || loop === 'flee' ? 20 : 13) * dt);
        for (let i = 0; i < NP; i++) cur[i] += (tgt[i] - cur[i]) * k;
      }
      apply();

      // 옷자락과 머리끈: 움직이는 반대쪽으로 끌려요
      const p = root.position, yaw = root.rotation.y; if (lastX === null) { lastX = p.x; lastZ = p.z; lastYaw = yaw; }
      if (dt > 0) {
        let vx = (p.x - lastX) / dt, vz = (p.z - lastZ) / dt; if (Math.abs(vx) > 14 || Math.abs(vz) > 14) { vx = 0; vz = 0; }
        const s = Math.sin(yaw), c = Math.cos(yaw), kk = 1 - Math.exp(-14 * dt); vf += (vx * s + vz * c - vf) * kk; vs += (vx * c - vz * s - vs) * kk;
        const w = clamp(Math.atan2(Math.sin(yaw - lastYaw), Math.cos(yaw - lastYaw)) / dt, -8, 8), h = Math.min(dt, 0.033);
        for (let i = 0; i < 4; i++) {
          const q = cloth[i], gust = 0.07 * Math.sin(st.t * 1.9 + i * 0.9 + st.seed) + 0.04 * Math.sin(st.t * 5.3 + i * 1.7);
          const tx = clamp(vf * q.g + 0.08 + gust, q.lo, q.hi), tz = clamp(-vs * q.g + w * 0.05 + gust * 0.6, -0.7, 0.7);
          q.vx += ((tx - q.x) * q.k - q.vx * q.d) * h; q.vz += ((tz - q.z) * q.k - q.vz * q.d) * h; q.x = clamp(q.x + q.vx * h, q.lo - 0.05, q.hi + 0.3); q.z = clamp(q.z + q.vz * h, -1, 1); q.b.rotation.set(q.x, 0, q.z);
        }
      }
      lastX = p.x; lastZ = p.z; lastYaw = yaw;

      if (kz !== 0) { kz *= Math.exp(-7.5 * dt); if (kz > -0.002) kz = 0; inner.position.z = blob.position.z = kz; }
      // 말랑한 몸
      sqv += (-sq * 260 - sqv * 17) * Math.min(dt, 0.02); sq = clamp(sq + sqv * dt, -0.22, 0.16); inner.scale.set(o.size * (1 - sq * 0.45), o.size * (1 + sq), o.size * (1 - sq * 0.45));
      if (flash > 0) { flash -= dt; const f = clamp(flash / flashT, 0, 1); mat.emissiveIntensity = f * 0.75; if (mMat) mMat.emissiveIntensity = f * 0.75; if (flash <= 0) { mat.emissive.set(0); if (mMat) mMat.emissive.set(0); } }
      trail.update(dt); if (trailL) trailL.update(dt); if (ring) spinRing(dt); if (glows.length) shimmer();
    },
    dispose() { if (dead) return; dead = true; unring(); trail.dispose(); if (trailL) trailL.dispose(); masks.forEach((m) => m.removeFromParent()); for (const m of lamps) m.geometry.dispose(); for (const m of glows) m.geometry.dispose(); root.removeFromParent(); mat.dispose(); skel.dispose(); },
  };
  apply();
  return fig;
}
