// 무명검객의 큰 그림: 둘레를 도는 것(orbit), 바닥에 깔리는 것(pool), 하늘에서 떨어지는 것(giant), 앞으로 휩쓰는 것(dragon).
// fx.js가 makeBig(K)로 불러요. 모양은 처음에 한 번만 만들고, 종류마다 메시 하나를 여러 번 찍어요.
import { THREE, TAU, clamp, lerp, smooth, rnd, ease, V, view } from './core.js';

// ───────── 모양 쌓기 ─────────
// 면마다 색과 '물드는 정도'(0이면 제 색, 1이면 스킬 빛깔)를 함께 적어요. 앞뒤를 다 그려서 감는 방향은 안 가려요
function body() {
  const P = [], C = [], paint = new Map();
  const col = (c) => { let k = paint.get(c); if (!k) { k = new THREE.Color(c); paint.set(c, k); } return k; };
  const b = {
    tri(p, q, r, c, w = 0, l = 1) { const k = col(c); P.push(...p, ...q, ...r); for (let i = 0; i < 3; i++) C.push(k.r * l, k.g * l, k.b * l, w); },
    four(p, q, r, s, c, w, l) { b.tri(p, q, r, c, w, l); b.tri(p, r, s, c, w, l); },
    // 길을 따라 굵기가 바뀌는 대롱. 굵기 0이면 뾰족해요. paintAt(i)로 마디마다 색을 달리할 수 있어요
    tube(path, rad, n, c, w, l, paintAt) {
      const R = [], t = V(), u = V(), v = V(), ref = V();
      for (let i = 0; i < path.length; i++) {
        const a = path[Math.max(0, i - 1)], z = path[Math.min(path.length - 1, i + 1)], o = path[i], ring = [];
        t.set(z[0] - a[0], z[1] - a[1], z[2] - a[2]).normalize(); ref.set(0, 1, 0); if (Math.abs(t.y) > 0.92) ref.set(1, 0, 0);
        u.crossVectors(t, ref).normalize(); v.crossVectors(t, u);
        for (let j = 0; j < n; j++) { const g = (j / n) * TAU, x = Math.cos(g) * rad[i], y = Math.sin(g) * rad[i]; ring.push([o[0] + u.x * x + v.x * y, o[1] + u.y * x + v.y * y, o[2] + u.z * x + v.z * y]); }
        R.push(ring);
      }
      for (let i = 0; i < R.length - 1; i++) { const q = paintAt ? paintAt(i) : null; b.loft(R[i], R[i + 1], q ? q[0] : c, q ? q[1] : w, q ? q[2] : l); }
    },
    loft(A, B, c, w, l) { for (let j = 0; j < A.length; j++) { const k = (j + 1) % A.length; b.four(A[j], A[k], B[k], B[j], c, w, l); } },
    fill(A, c, w, l) { for (let j = 1; j < A.length - 1; j++) b.tri(A[0], A[j], A[j + 1], c, w, l); },
    gem(x, y, z, r, c, w, l) { // 작은 마름모 알
      const e = [[r, 0], [0, r], [-r, 0], [0, -r]];
      for (let i = 0; i < 4; i++) { const p = e[i], q = e[(i + 1) % 4]; for (const s of [r, -r]) b.tri([x + p[0], y, z + p[1]], [x + q[0], y, z + q[1]], [x, y + s, z], c, w, l); }
    },
    hoop(R, r, n, c, w, l) { // 누운 고리
      const at = (i, j) => { const a = (i / n) * TAU, g = (j / 4) * TAU, q = R + Math.cos(g) * r; return [Math.cos(a) * q, Math.sin(g) * r, Math.sin(a) * q]; };
      for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) b.four(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), c, w, l);
    },
    done() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(C, 4)); g.computeVertexNormals();
      return g;
    },
  };
  return b;
}
const STEEL = '#dce6f0', IRON = '#59616e', GOLD = '#f0b63c', RED = '#a8231c', DARK = '#33201a', IVORY = '#f3e2b4';

// 칼날: 날은 밝은 쇠, 가운데 골은 스킬 빛깔. L은 [높이, 반너비]이고 칼끝이 y 0
function edge(b, L, thick) {
  for (let i = 0; i < L.length - 1; i++) {
    const [y0, w0] = L[i], [y1, w1] = L[i + 1], z0 = i ? thick : 0, z1 = thick;
    for (const s of [1, -1]) for (const t of [1, -1]) {
      b.four([w0 * s, y0, 0], [w1 * s, y1, 0], [w1 * 0.42 * s, y1, z1 * 0.8 * t], [w0 * 0.42 * s, y0, z0 * 0.8 * t], STEEL, 0.3, s > 0 ? 1.05 : 0.8);
      b.four([w0 * 0.42 * s, y0, z0 * 0.8 * t], [w1 * 0.42 * s, y1, z1 * 0.8 * t], [0, y1, z1 * t], [0, y0, z0 * t], '#ffffff', 1, s > 0 ? 1.15 : 0.85);
    }
  }
}
function swordGeo() { // 키 1. 칼끝이 아래(y 0), 자루가 위
  const b = body();
  edge(b, [[0, 0], [0.15, 0.064], [0.7, 0.055]], 0.021);
  b.tube([[-0.19, 0.672, 0], [-0.11, 0.715, 0], [0, 0.722, 0], [0.11, 0.715, 0], [0.19, 0.672, 0]], [0.008, 0.03, 0.042, 0.03, 0.008], 5, GOLD, 0);
  b.gem(0, 0.722, 0, 0.052, '#ffffff', 1, 1.3);
  b.tube([[0, 0.74, 0], [0, 0.8, 0], [0, 0.86, 0], [0, 0.92, 0]], [0.024, 0.027, 0.024, 0.026], 6, RED, 0, 1, (i) => [i % 2 ? DARK : RED, 0, 1]);
  b.tube([[0, 0.915, 0], [0, 0.95, 0], [0, 1, 0]], [0.022, 0.042, 0], 6, GOLD, 0);
  b.tube([[0, 0.965, 0], [0.06, 0.93, 0.02], [0.075, 0.86, 0.03], [0.08, 0.75, 0.03]], [0.008, 0.012, 0.024, 0.018], 4, '#d8362a', 0);
  return b.done();
}
function knifeGeo() { // 길이 1. 넓적한 비도. 칼끝이 y 0
  const b = body();
  edge(b, [[0, 0], [0.26, 0.12], [0.5, 0.085], [0.6, 0.05]], 0.035);
  b.tube([[-0.11, 0.6, 0], [0, 0.61, 0], [0.11, 0.6, 0]], [0.012, 0.035, 0.012], 4, GOLD, 0);
  b.tube([[0, 0.61, 0], [0, 0.74, 0], [0, 0.86, 0]], [0.035, 0.042, 0.032], 5, DARK, 0, 1, (i) => [i ? DARK : RED, 0, 1]);
  b.tube([[0, 0.85, 0], [0.07, 0.92, 0], [0, 1, 0], [-0.07, 0.92, 0], [0, 0.85, 0]], [0.018, 0.022, 0.022, 0.022, 0.018], 4, GOLD, 0);
  return b.done();
}
function bugGeo() { // 독충. 길이 1, 머리가 앞(+z). 날개가 위로 들려 있어서 키를 흔들면 날갯짓이 돼요
  const b = body();
  b.tube([[0, -0.04, -0.62], [0, 0, -0.44], [0, 0.03, -0.28], [0, 0.04, -0.12], [0, 0.04, 0.02]], [0, 0.17, 0.23, 0.2, 0.1], 6, '#ffffff', 1, 1, (i) => (i === 0 ? [DARK, 0.2, 1] : i % 2 ? ['#ffffff', 1, 1.1] : ['#2a1830', 0.3, 1]));
  b.tube([[0, 0.04, 0], [0, 0.07, 0.14], [0, 0.05, 0.28]], [0.1, 0.18, 0.09], 6, '#ffffff', 1, 0.75);
  b.tube([[0, 0.05, 0.26], [0, 0.04, 0.38], [0, 0, 0.5]], [0.09, 0.14, 0.03], 5, '#2a1830', 0.3, 1);
  for (const s of [1, -1]) {
    b.gem(0.11 * s, 0.1, 0.4, 0.06, '#ff5a3a', 0, 1.6);
    b.four([0.06 * s, 0.14, 0.16], [0.68 * s, 0.56, 0.12], [0.62 * s, 0.5, -0.2], [0.07 * s, 0.14, 0.02], '#ffffff', 0.45, 1.1);
    b.four([0.06 * s, 0.13, 0.04], [0.48 * s, 0.38, -0.2], [0.36 * s, 0.32, -0.46], [0.05 * s, 0.13, -0.08], '#ffffff', 0.7, 0.9);
  }
  return b.done();
}
function thornGeo() { // 쇠 가시(마름쇠). 가운데가 원점이고 가시 하나가 늘 위로
  const b = body(), S = Math.sqrt(8) / 3;
  for (let i = 0; i < 4; i++) {
    const a = (i / 3) * TAU, d = i === 3 ? [0, 1.25, 0] : [Math.cos(a) * S, -0.34, Math.sin(a) * S], at = (k) => [d[0] * k, d[1] * k, d[2] * k];
    b.tube([at(0), at(0.12), at(0.62), at(1)], [0.12, 0.2, 0.1, 0], 4, IRON, 0.1, 1, (k) => (k === 2 ? ['#ffffff', 0.9, 1.25] : [k ? IRON : '#2c313a', 0.1, 1]));
  }
  return b.done();
}
function wheelGeo() { // 큰 표창. 반지름 1, y가 두께. 휘어진 날 넷
  const b = body(), at = (r, a, y = 0) => [Math.cos(a) * r, y, Math.sin(a) * r];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU, O = [at(0.3, a - 0.6), at(0.6, a - 0.32), at(0.86, a + 0.08), at(1, a + 0.46), at(0.68, a + 0.5), at(0.42, a + 0.62), at(0.3, a + 0.7)];
    for (const s of [1, -1]) for (let j = 0; j < O.length - 1; j++) {
      const m = at(j > 1 && j < 4 ? 0.7 : 0.46, a + 0.16, 0.12 * s), out = j < 3; // 바깥 날은 밝게, 안쪽은 어둡게
      b.tri(O[j], O[j + 1], m, out ? STEEL : IRON, out ? 0.3 : 0.2, out ? 1.1 : 1);
    }
    for (const s of [1, -1]) b.tri(at(0.46, a + 0.16, 0.12 * s), at(0.7, a + 0.16, 0.12 * s), at(0.9, a + 0.36, 0.04 * s), '#ffffff', 1, 1.2);
  }
  b.hoop(0.33, 0.1, 14, GOLD, 0, 1); b.hoop(0.2, 0.05, 10, '#ffffff', 1, 1.4);
  return b.done();
}
function orbGeo() { // 독 구슬. 반지름 1. 소용돌이 무늬
  const g = new THREE.IcosahedronGeometry(1, 3), p = g.getAttribute('position'), C = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), s = Math.sin(y * 5 + Math.atan2(z, x) * 2 + Math.sin(x * 4) * 0.8), l = 0.16 + 0.95 * Math.pow(0.5 + 0.5 * s, 2);
    C[i * 4] = l; C[i * 4 + 1] = l; C[i * 4 + 2] = l; C[i * 4 + 3] = 1;
  }
  g.deleteAttribute('uv'); g.setAttribute('aC', new THREE.BufferAttribute(C, 4));
  return g;
}
function rockGeo() {
  const b = body(), M = [[1, 0.1, 0.2], [0.2, -0.1, 0.9], [-0.9, 0.15, 0.4], [-0.5, -0.1, -0.8], [0.5, 0.1, -0.7]], T = [0.1, 0.7, 0], B = [0, -0.6, 0.1];
  for (let i = 0; i < 5; i++) { const p = M[i], q = M[(i + 1) % 5]; b.tri(p, q, T, '#a08a68', 0, i % 2 ? 1 : 0.8); b.tri(p, q, B, '#5d4c38', 0, 1); }
  return b.done();
}
// ───────── 용 ─────────
function jointGeo() { // 몸통 마디. 반지름 1, 앞이 +z. 뒤가 벌어져서 이어 놓으면 비늘처럼 겹쳐요
  const b = body(), N = 8, ring = (r, z) => Array.from({ length: N }, (_, j) => { const a = ((j + 0.5) / N) * TAU; return [Math.cos(a) * r, Math.sin(a) * r, z]; });
  const R = [ring(1.16, -0.72), ring(1.1, -0.42), ring(0.84, 0.72)];
  for (let i = 0; i < 2; i++) for (let j = 0; j < N; j++) {
    const k = (j + 1) % N, a = ((j + 1) / N) * TAU, belly = Math.sin(a) < -0.5, top = Math.sin(a) > 0.5;
    b.four(R[i][j], R[i][k], R[i + 1][k], R[i + 1][j], belly ? IVORY : '#ffffff', belly ? 0.15 : 1, i === 0 ? (belly ? 0.8 : 1.35) : belly ? 1 : top ? 0.62 : 0.42);
  }
  for (const s of [1, -1]) b.tri([0.17 * s, 0.9, 0.5], [0.13 * s, 1, -0.5], [0, 1.95, -0.95], GOLD, 0.12, s > 0 ? 1.1 : 0.85); // 등지느러미
  b.tri([0.13, 1, -0.5], [-0.13, 1, -0.5], [0, 1.95, -0.95], GOLD, 0.12, 0.7);
  return b.done();
}
function headGeo() { // 용머리. 앞이 +z. 뿔, 수염, 갈기, 벌린 입
  const b = body(), ring = (z, w, t, l, y = 0) => [[w, y, z], [w * 0.74, y + t * 0.72, z], [0, y + t, z], [-w * 0.74, y + t * 0.72, z], [-w, y, z], [-w * 0.76, y + l, z], [0, y + l, z], [w * 0.76, y + l, z]];
  const U = [ring(-1, 0.78, 0.74, -0.7), ring(-0.25, 0.98, 0.95, -0.4), ring(0.55, 0.7, 0.56, -0.22), ring(1.45, 0.56, 0.4, -0.18), ring(1.72, 0.58, 0.5, -0.16), ring(2, 0.34, 0.24, -0.1)];
  for (let i = 0; i < U.length - 1; i++) b.loft(U[i], U[i + 1], '#ffffff', 1, [0.5, 0.62, 0.8, 1, 1.2][i]);
  b.fill(U[5], '#ffffff', 1, 0.9);
  const J = [ring(-0.3, 0.6, 0.1, -0.34, -0.42), ring(0.7, 0.5, 0.06, -0.26, -0.78), ring(1.55, 0.36, 0.05, -0.18, -1), ring(1.75, 0.14, 0.02, -0.08, -1)];
  for (let i = 0; i < 3; i++) b.loft(J[i], J[i + 1], IVORY, 0.2, i ? 1 : 0.8);
  b.four([0.5, -0.34, 0], [-0.5, -0.34, 0], [-0.32, -0.9, 1.5], [0.32, -0.9, 1.5], '#d8301c', 0, 1.2); b.four([0.5, -0.24, 0], [-0.5, -0.24, 0], [-0.4, -0.2, 1.7], [0.4, -0.2, 1.7], '#7c120c', 0, 1); // 입안
  for (const s of [1, -1]) {
    b.gem(0.68 * s, 0.6, 0.38, 0.2, '#fff27a', 0, 1.8); // 눈
    b.tube([[0.3 * s, 0.62, 0.95], [0.66 * s, 0.86, 0.4], [0.98 * s, 1.1, -0.3]], [0.06, 0.15, 0], 4, GOLD, 0); // 눈썹
    b.tube([[0.38 * s, 0.75, -0.35], [0.62 * s, 1.35, -0.95], [0.86 * s, 1.6, -1.8], [0.74 * s, 2.15, -2.7]], [0.24, 0.19, 0.13, 0], 5, IVORY, 0, 1.1); // 뿔과 곁가지
    b.tube([[0.72 * s, 1.48, -1.25], [1.12 * s, 1.95, -1.4], [1.3 * s, 2.3, -1.9]], [0.13, 0.09, 0], 4, IVORY, 0, 1);
    b.tube([[0.42 * s, 0.1, 1.75], [1.15 * s, 0.35, 1.9], [1.85 * s, 0.25, 1.1], [2.15 * s, 0.4, -0.3], [1.8 * s, 0.6, -1.9]], [0.1, 0.095, 0.08, 0.06, 0], 4, GOLD, 0.15, 1.2); // 긴 수염
    b.tube([[0.4 * s, -0.12, 1.75], [0.36 * s, -0.62, 1.72]], [0.09, 0], 4, '#ffffff', 0); b.tube([[0.5 * s, -0.12, 1.1], [0.48 * s, -0.46, 1.08]], [0.08, 0], 4, '#ffffff', 0); // 이빨
    b.tube([[0.26 * s, -0.92, 1.5], [0.28 * s, -0.5, 1.55]], [0.08, 0], 4, '#ffffff', 0);
    b.tube([[0.2 * s, 0.42, 1.72], [0.26 * s, 0.68, 1.6]], [0.13, 0.03], 5, '#ffffff', 1, 1.3); // 콧방울
  }
  for (let i = 0; i < 9; i++) { // 갈기
    const a = lerp(-0.45, Math.PI + 0.45, i / 8), c = Math.cos(a), s = Math.sin(a), k = i % 2 ? 1 : 1.25;
    b.tube([[c * 0.72, s * 0.68, -0.55], [c * 1.25, s * 1.15, -1.1], [c * 1.55 * k, s * 1.35 * k + 0.1, -2 * k]], [0.26, 0.2, 0], 4, i % 2 ? '#ffdc70' : '#f08a2c', 0.12, 1.1);
  }
  for (const x of [-0.2, 0, 0.2]) b.tube([[x, -1.12, 1.25], [x * 1.6, -1.6, 0.95], [x * 2, -1.85, 0.3]], [0.12, 0.1, 0], 4, '#ffdc70', 0.1, 1); // 턱수염
  return b.done();
}
function legsGeo() { // 다리 한 쌍
  const b = body();
  for (const s of [1, -1]) {
    b.tube([[0.6 * s, -0.1, 0], [1.35 * s, 0.05, -0.35], [1.75 * s, -0.6, 0.1], [1.85 * s, -0.85, 0.45]], [0.42, 0.36, 0.2, 0.24], 5, '#ffffff', 1, 0.7);
    for (const f of [-0.45, 0, 0.45]) b.tube([[1.85 * s, -0.85, 0.45], [(1.85 + f) * s, -0.85, 0.9], [(1.85 + f * 1.5) * s, -1.2, 1.25]], [0.16, 0.13, 0], 4, IVORY, 0, 1.1);
    b.tube([[1.35 * s, 0.1, -0.35], [1.7 * s, 0.5, -1.05]], [0.24, 0], 4, GOLD, 0.1, 1);
  }
  return b.done();
}
function tailGeo() { // 꼬리 끝 불꽃 갈기. 뒤가 -z
  const b = body();
  for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU, c = Math.cos(a), s = Math.sin(a), k = i % 2 ? 1 : 1.3; b.tube([[0, 0, 0.3], [c * 0.55, s * 0.55, -0.7], [c * 0.5 * k, s * 0.5 * k, -2 * k]], [0.2, 0.26, 0], 4, i % 2 ? '#ffdc70' : '#f08a2c', 0.12, 1.1); }
  return b.done();
}
function arcGeo() { // 도는 칼 뒤에 끌리는 빛 띠. 반지름 1, 머리가 +z
  const P = [], C = [], N = 12, R = [0.9, 1, 1.1], L = [0, 1, 0], at = (i, j) => { const u = i / N, a = -u, r = 1 + (R[j] - 1) * (1 - 0.6 * u); return [Math.sin(a) * r, 0, Math.cos(a) * r]; }, l = (i, j) => L[j] * Math.pow(1 - i / N, 1.2);
  const push = (i, j) => { const k = l(i, j); P.push(...at(i, j)); C.push(k, k, k); };
  for (let i = 0; i < N; i++) for (let j = 0; j < 2; j++) { push(i, j); push(i + 1, j); push(i + 1, j + 1); push(i, j); push(i + 1, j + 1); push(i, j + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  return g;
}

// ───────── 셰이더 ─────────
// 단단한 것. 해는 늘 왼쪽 위 앞에서 비추고, 테두리는 스킬 빛깔로 빛나요
const RICH = `
vec3 rich(vec3 c) { return max(vec3(0.0), mix(vec3(dot(c, vec3(0.3, 0.59, 0.11))), c, 1.55)); }
`; // 옅은 빛깔도 멀리서 또렷하게 진하게 눌러요
const BODY_V = `
${RICH}
attribute vec4 aC;
varying vec3 vN;
varying vec3 vC;
varying vec3 vT;
varying vec3 vW;
void main() {
  mat3 m = mat3(instanceMatrix);
  vN = m * (normal / max(vec3(dot(m[0], m[0]), dot(m[1], m[1]), dot(m[2], m[2])), vec3(1e-8)));
  vT = rich(instanceColor);
  vC = aC.rgb * mix(vec3(1.0), vT, aC.a);
  vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;
const BODY_F = `
varying vec3 vN;
varying vec3 vC;
varying vec3 vT;
varying vec3 vW;
void main() {
  vec3 n = normalize(vN + vec3(0.0, 1e-6, 0.0));
  if (!gl_FrontFacing) n = -n;
  vec3 l = normalize(vec3(-0.45, 0.8, 0.5));
  vec3 v = normalize(cameraPosition - vW);
  float d = smoothstep(-0.35, 0.75, dot(n, l));
  float rim = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 2.4);
  float sp = pow(max(dot(n, normalize(l + v)), 0.0), 26.0);
  vec3 c = vC * mix(0.34, 1.12, d) + vT * rim * 0.75 + vec3(1.0, 0.96, 0.86) * sp * 0.5;
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;
// 바닥 그림. aK: 종류(0 독, 1 검진, 2 갈라진 땅, 3 그림자, 4 가시밭), 흐른 몫이나 개수, 씨앗, 짙기
const LAND_V = `
${RICH}
attribute vec4 aK;
varying vec2 vQ;
varying vec3 vC;
varying vec4 vK;
void main() {
  vec4 mv = viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0);
  vQ = position.xz;
  vC = rich(instanceColor);
  vK = aK;
  vec4 c = projectionMatrix * mv;
  vec4 d = projectionMatrix * vec4(mv.xy, mv.z + 0.25, 1.0);
  c.z = d.z / d.w * c.w;
  gl_Position = c;
}
`;
// 눈밭처럼 바닥이 밝은 땅에서는 더하는 빛이 하얗게 타요. uDay(0~1)만큼 빛깔을 짙게 하고, 더하는 대신 덮어요
export const DEEP = `
uniform float uDay;
vec3 deep(vec3 c) {
  vec3 q = c * mix(vec3(1.0), vec3(0.86, 0.93, 1.0), uDay);
  float lo = min(q.r, min(q.g, q.b)) * 0.7, hi = max(q.r, max(q.g, q.b));
  return mix(c, (q - lo) / max(hi - lo, 1e-3) * hi * 0.9, uDay);
}
`;
const LAND_F = `
${DEEP}
uniform float uT;
varying vec2 vQ;
varying vec3 vC;
varying vec4 vK;
float hs(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float ns(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hs(i), hs(i + vec2(1.0, 0.0)), f.x), mix(hs(i + vec2(0.0, 1.0)), hs(i + vec2(1.0, 1.0)), f.x), f.y);
}
float ln(float d, float at, float w) { return 1.0 - smoothstep(w * 0.35, w, abs(d - at)); }
void main() {
  float d = length(vQ), sd = vK.z, a = 0.0, add = 0.0;
  if (d > 1.0) discard;
  vec2 dir = vQ / max(d, 1e-3);
  vec3 c = vC;
  if (vK.x < 0.5) {
    float e = 0.8 + 0.2 * ns(dir * 2.3 + sd + uT * 0.12);
    a = (1.0 - smoothstep(e - 0.05, e, d)) * 0.9;
    float n = ns(vQ * 3.0 + sd + vec2(uT * 0.3, -uT * 0.22)) * 0.6 + ns(vQ * 7.0 - sd - uT * 0.35) * 0.4;
    c = vC * (0.08 + 0.34 * n) + vC * (1.0 - smoothstep(0.0, 0.07, abs(n - 0.5))) * 0.5 + vC * smoothstep(e - 0.17, e - 0.05, d) * 0.85;
    vec2 g = vQ * 5.0 + sd, id = floor(g);
    float ph = fract(uT * (0.5 + 0.5 * hs(id)) + hs(id + 7.0));
    vec2 o = fract(g) - 0.5 - (vec2(hs(id + 3.0), hs(id + 5.0)) - 0.5) * 0.4;
    float b = length(o), r = 0.3 * ph;
    c += vC * ((1.0 - smoothstep(0.02, 0.08, abs(b - r))) * 1.3 + (1.0 - smoothstep(r * 0.6, r + 0.01, b)) * 0.3) * (1.0 - ph * ph);
  } else if (vK.x < 1.5) {
    float an = atan(vQ.x, vQ.y);
    a = ln(d, 0.95, 0.035) + ln(d, 0.71, 0.02) * 0.8 + ln(d, 0.3, 0.025) * 0.8 + (1.0 - d) * 0.22;
    a += step(0.72, d) * step(d, 0.94) * (1.0 - smoothstep(0.08, 0.13, abs(fract(an * 4.4563384 + uT * 0.35) - 0.5))) * 0.5;
    float n = floor(max(vK.y, 3.0) + 0.5), m = floor((n - 1.0) * 0.5), h = 3.14159265 / n;
    for (int j = 0; j < 10; j++) {
      if (float(j) >= n) break;
      float g = (float(j) * 2.0 + m) * h;
      a += ln(dot(vQ, vec2(sin(g), cos(g))), 0.82 * cos(m * h), 0.016) * (1.0 - step(0.83, d)) * 0.7;
    }
    a = min(a, 1.0); add = 0.7 * (1.0 - 0.75 * uDay); c = deep(vC);
  } else if (vK.x < 2.5) {
    float s = (atan(vQ.y, vQ.x) * 0.15915494 + 0.5) * 9.0, id = floor(s), len = 0.55 + 0.45 * hs(vec2(id, sd));
    float lin = abs(fract(s) - 0.5 + (ns(vec2(d * 8.0, id * 3.7 + sd)) - 0.5) * 0.75) * 0.698 * d;
    float w = 0.075 * max(0.0, 1.0 - d / len);
    float cr = 1.0 - smoothstep(w * 0.65, w + 0.002, lin), pit = 1.0 - smoothstep(0.1, 0.2, d + (ns(vQ * 14.0 + sd) - 0.5) * 0.12);
    a = max(cr * step(d, len), pit);
    float heat = 1.0 - vK.y;
    c = mix(vec3(0.014, 0.009, 0.006), vC * 1.6 + 0.15, max((1.0 - smoothstep(0.0, w * 0.6 + 0.001, lin)) * step(d, len), pit * 0.6) * heat);
  } else if (vK.x < 3.5) {
    float r = max(ln(d, 0.93, 0.06), ln(d, 0.93 - 0.75 * vK.y, 0.045) * 0.8);
    a = max(0.62 * (1.0 - smoothstep(0.45, 0.95, d)), r);
    c = mix(vec3(0.0), vC * 1.3, r);
  } else {
    float n = ns(vQ * 5.0 + sd);
    float r = ln(d, 0.93, 0.04) * 0.7;
    a = max(0.5 * (1.0 - smoothstep(0.55, 0.92, d + (n - 0.5) * 0.3)), r);
    c = mix(vC * 0.05, vC, r);
  }
  gl_FragColor = vec4(c, clamp(a, 0.0, 1.0) * vK.w);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb *= gl_FragColor.a;
  gl_FragColor.a *= 1.0 - add;
}
`;

export function makeBig(K) {
  const { cam, at, colorOf, floorAt, glow, halo, puff, mote, gust, swarm, show, lit, few, again, flowOf, hue, upload, ring, impact, splash, dust, uDay } = K;
  const low = view.low, _q = new THREE.Quaternion(), _t = new THREE.Quaternion(), _m = new THREE.Matrix4(), _p = V(), _s = V(), _x = V(), _y = V(), _z = V(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), UP = V(0, 1, 0);
  const uT = { value: 0 }, NIGHT = colorOf('#1c2a44'), SOIL = colorOf('#b9a98a'), WARM = colorOf('#fff0c0');
  const bodyMat = new THREE.ShaderMaterial({ vertexShader: BODY_V, fragmentShader: BODY_F, side: THREE.DoubleSide, toneMapped: false, fog: false });
  const landMat = new THREE.ShaderMaterial({ vertexShader: LAND_V, fragmentShader: LAND_F, uniforms: { uT, uDay }, transparent: true, depthWrite: false, premultipliedAlpha: true, side: THREE.DoubleSide, toneMapped: false, fog: false });

  // ───────── 찍는 묶음 ─────────
  // 한 프레임 동안 lay로 차례차례 놓고, update 끝에서 한꺼번에 올려요
  const ALL = [];
  function kit(geo, cap, mesh) { const k = { m: mesh || swarm(geo, bodyMat, cap), cap, n: 0 }; ALL.push(k); return k; }
  function lay(k, x, y, z, sx, sy, sz, c, l = 1) { // 돌림은 _q에 넣어 두고 불러요
    if (k.n >= k.cap) return; const i = k.n++, a = k.m.instanceColor.array;
    _m.compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz)).toArray(k.m.instanceMatrix.array, i * 16); a[i * 3] = c.r * l; a[i * 3 + 1] = c.g * l; a[i * 3 + 2] = c.b * l;
  }
  const swordK = kit(swordGeo(), 90), knifeK = kit(knifeGeo(), 64), bugK = kit(bugGeo(), 64), thornK = kit(thornGeo(), 72), wheelK = kit(wheelGeo(), 8), orbK = kit(orbGeo(), 40), rockK = kit(rockGeo(), 64);
  const jointK = kit(jointGeo(), 56), headK = kit(headGeo(), 2), legsK = kit(legsGeo(), 4), tailK = kit(tailGeo(), 2);
  const arcK = kit(null, 64, lit(arcGeo(), 64));
  const flatGeo = new THREE.BufferGeometry(); flatGeo.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, -1, 0, 1, 1, 0, 1, 1, 0, -1], 3)); flatGeo.setIndex([0, 1, 2, 0, 2, 3]);
  const LAND = 20, landA = new THREE.InstancedBufferAttribute(new Float32Array(LAND * 4), 4); landA.setUsage(THREE.DynamicDrawUsage); flatGeo.setAttribute('aK', landA);
  const landK = kit(null, LAND, swarm(flatGeo, landMat, LAND)); landK.m.renderOrder = 1; // 붉은 자리(2)보다 먼저 그려서, 바닥의 독이나 진이 붉은 자리를 가리지 않아요
  function land(kind, x, y, z, r, c, k, seed, a) {
    if (landK.n >= LAND || !(a > 0.004)) return; const i = landK.n * 4, d = landA.array; d[i] = kind; d[i + 1] = k; d[i + 2] = seed; d[i + 3] = a;
    _q.identity(); lay(landK, x, y + 0.03, z, r, 1, r, c);
  }
  // 칼끝이 (tx, ty, tz)를 보게. 넓은 면은 위를 봐요
  function point(tx, ty, tz, roll) {
    _y.set(-tx, -ty, -tz).normalize(); _x.crossVectors(UP, _y); if (_x.lengthSq() < 1e-5) _x.set(1, 0, 0); _x.normalize(); _z.crossVectors(_x, _y);
    _q.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)); if (roll) _q.multiply(_t.setFromAxisAngle(UP, roll));
  }
  // 앞(+z)이 (tx, ty, tz)를 보게. 등은 위로
  function face(tx, ty, tz) {
    _z.set(tx, ty, tz); if (_z.lengthSq() < 1e-8) _z.set(0, 0, 1); _z.normalize(); _x.crossVectors(UP, _z); if (_x.lengthSq() < 1e-5) _x.set(1, 0, 0); _x.normalize(); _y.crossVectors(_z, _x);
    _q.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
  }
  const faceCam = () => { const e = cam.matrixWorld.elements; return Math.atan2(-e[2], e[0]); }; // 넓은 면이 화면을 보는 각
  const NONE = { stop() {} };

  // ───────── 둘레를 도는 것 ─────────
  const OR = few(4, () => ({ o: null, id: 0, kind: 'sword', n: 0, h: 1, size: 1, spin: 3.4 }));
  function orbit(obj, o) {
    const { kind = 'sword', n = 4, r = 3, y = 1, secs = 6, color = '#cfdcff', size = 1, spin = 3.4 } = o || {}, e = again(OR, obj, secs, color); if (!e) return NONE;
    e.o = obj; e.kind = kind; e.r = r; e.h = y; e.size = size; e.spin = spin; e.n = Math.min(16, Math.max(1, Math.round(low && kind === 'bug' ? n * 0.65 : n)));
    const id = ++e.id; ring(obj, { color, size: r * 2.2, secs: 0.4, flat: true });
    return { stop() { if (e.id === id && e.on) e.life = Math.min(e.life, e.t + 0.25); } };
  }
  function moveOrbits(dt) {
    for (let q = 0; q < OR.length; q++) {
      const e = OR[q]; if (!e.on) continue;
      if (flowOf(e, dt) < 0) { e.o = null; continue; }
      if (at(e.o, _p)) { e.x = _p.x; e.y = _p.y; e.z = _p.z; }
      const t = e.t, on = ease.out3(clamp(t / 0.35, 0, 1)) * smooth(0, 0.25, e.life - t), bug = e.kind === 'bug', knife = e.kind === 'knife', dir = e.spin < 0 ? -1 : 1, X = e.x, Y = e.y + e.h, Z = e.z, r = e.r;
      const S = (knife ? 1.35 : bug ? 0.85 : 2.1) * e.size;
      for (let i = 0; i < e.n; i++) {
        const a = (i / e.n) * TAU + t * e.spin, h1 = hue(i * 3 + q), h2 = hue(i * 3 + 1 + q), sn = Math.sin(a), cs = Math.cos(a), tx = cs * dir, tz = -sn * dir;
        if (bug) { // 떼로 붕붕거려요
          const w = t * (5 + 4 * h1) + h2 * 9, rr = r + Math.sin(w) * 0.38, x = X + sn * rr, y = Y + Math.sin(w * 1.3) * 0.3 + (h2 - 0.5) * 0.5, z = Z + cs * rr, s = S * on * (0.8 + 0.45 * h1);
          face(tx + sn * Math.cos(w) * 0.5, Math.cos(w * 1.3) * 0.25, tz + cs * Math.cos(w) * 0.5);
          lay(bugK, x, y, z, s, s * (0.55 + 0.6 * Math.sin(t * 70 + i * 2)), s, e.c, 1.1);
          glow(x, y, z, 0.42 * s, 0, 0, 0, 1, e.c, 0.42, 0, 0.7, 0.1, 0.1); glow(x, y, z, 0.07, tx * 0.7, 0, tz * 0.7, 0, e.c, 0.6 * on, 0, 0.5, 0.4, 0.1);
          continue;
        }
        if (e.kind === 'orb') { // 빛나는 구슬
          const x = X + sn * r, y = Y + Math.sin(t * 3 + i * 1.7) * 0.12, z = Z + cs * r, s = 0.16 * e.size * on * (1 + 0.12 * Math.sin(t * 8 + i * 2.1));
          _q.setFromAxisAngle(UP, a); lay(orbK, x, y, z, s, s, s, e.c, 1.35); lay(arcK, X, y - 0.02, Z, r * dir, r * 0.7, r, e.c, 0.55 * on);
          glow(x, y, z, 3.1 * s, 0, 0, 0, 1, e.c, 0.55 * on, 0, 0.8, 0.1, 0.1); glow(x, y, z, 1.5 * s, 0, 0, 0, 2, e.c, (0.55 + 0.35 * Math.sin(t * 9 + i * 2.3)) * on, t * 2, 0.4, 0.9, 0.4);
          continue;
        }
        const x = X + sn * r, y = Y + Math.sin(t * 3 + i * 1.7) * 0.1, z = Z + cs * r, out = knife ? 0.35 : 0.5;
        if (knife) point(Math.sin(a + t * 13 * dir), 0, Math.cos(a + t * 13 * dir), 0); else point(tx + sn * out, -0.1, tz + cs * out, 0); // 단검은 팽글팽글 돌아요
        const mid = 0.45 * S; lay(knife ? knifeK : swordK, x - _y.x * mid, y - _y.y * mid, z - _y.z * mid, S * 1.35 * on, S * on, S * 1.6 * on, e.c, 1.1);
        _q.setFromAxisAngle(UP, a); // 거꾸로 돌면 띠를 좌우로 뒤집어요
        lay(arcK, X, y - 0.04, Z, r * dir, r, r, e.c, 0.75 * on);
        glow(x, y, z, 0.5 * S * (knife ? 0.55 : 0.36), 0, 0, 0, 1, e.c, 0.3 * on, 0, 0.8, 0.1, 0.1);
        if (!knife) glow(x - _y.x * mid, y, z - _y.z * mid, 0.2 * S, 0, 0, 0, 2, e.c, (0.5 + 0.5 * Math.sin(t * 9 + i * 2.3)) * on, t * 2, 0.4, 0.9, 0.4);
      }
      const fl = floorAt(X, Z);
      halo(X, fl + 0.035, Z, r, 0.15, (t * e.spin) / TAU, 1, e.c, 0.6 * on, 0.1, 0.5, 0, 0.2); halo(X, fl + 0.03, Z, r * 1.15, 0, 0, 1, e.c, 0.2 * on, 0.1, 0.7, 1, 0.1);
    }
  }

  // ───────── 바닥에 깔리는 것 ─────────
  const PO = few(4, () => ({ id: 0, kind: 'venom', n: 0, tick: 0, turn: 0 })), BUB = low ? 3 : 6;
  function pool(p, o) {
    const { kind = 'venom', r = 3.6, n = 7, secs = 6, color = '#c4ff6a' } = o || {}, e = again(PO, p, secs, color); if (!e) return NONE;
    e.kind = kind; e.r = r; e.tick = 0; e.turn = 0; e.y = floorAt(e.x, e.z); e.n = kind === 'swords' ? clamp(Math.round(n), 3, 10) : Math.min(18, Math.max(3, Math.round(low ? n * 0.7 : n)));
    if (kind === 'venom') splash(p, { color, size: r * 1.1, secs: 0.5 }); else ring(p, { color, size: r * 2.2, secs: 0.45, flat: true });
    const id = ++e.id; return { stop() { if (e.id === id && e.on) e.life = Math.min(e.life, e.t + 0.35); } };
  }
  function movePools(dt) {
    for (let q = 0; q < PO.length; q++) {
      const e = PO[q]; if (!e.on || flowOf(e, dt) < 0) continue;
      const t = e.t, on = smooth(0, 0.35, e.life - t), open = ease.out3(clamp(t / 0.45, 0, 1)), r = e.r; e.tick += dt;
      if (e.kind === 'swords') { // 검진. 검이 차례로 꽂히고, 검과 검 사이로 빛이 달려요
        if (uDay.value > 0.1) land(4, e.x, e.y - 0.008, e.z, (r / 0.82) * open * 1.04, NIGHT, 0, e.seed, 0.9 * on * uDay.value); // 밝은 땅에서는 어둡게 깔고 그 위에 빛을 그어요
        land(1, e.x, e.y, e.z, (r / 0.82) * open, e.c, e.n, e.seed, 0.85 * on * (0.85 + 0.15 * Math.sin(t * 6)));
        const yaw = faceCam(), S = 2.5;
        for (let i = 0; i < e.n; i++) {
          const a = (i / e.n) * TAU, x = e.x + Math.sin(a) * r, z = e.z + Math.cos(a) * r, k = clamp((t - i * 0.05) / 0.2, 0, 1), rest = t - i * 0.05 - 0.2; if (k <= 0) continue;
          const y = e.y - 0.36 + (1 - k * k) * 6, sh = rest > 0 ? Math.sin(rest * 60) * 0.1 * Math.exp(-rest * 9) : 0, fire = Math.pow(0.5 + 0.5 * Math.sin(t * 5 - a), 4);
          _q.setFromEuler(_e.set(Math.cos(a) * 0.12, yaw + (hue(i) - 0.5) * 0.6, -Math.sin(a) * 0.12 + sh, 'YXZ')); lay(swordK, x, y, z, S * 1.5 * on, S, S * 1.7 * on, e.c, 1 + 0.5 * fire);
          glow(x, y + S * 0.75, z, 0.24 + 0.1 * fire, 0, S * 0.8, 0, 0, e.c, (k < 1 ? 0.8 : 0.28 + 0.4 * fire) * on, 0, 0.75, 0.2, 0.1);
          if (rest > 0) { halo(x, e.y + 0.035, z, 0.75, 0, 0, 1, e.c, 0.5 * on, 0.1, 0.7, 1, 0.1); if (rest < 0.16) glow(x, e.y + 0.25, z, 0.9, 0, 0, 0, 2, e.c, 1 - rest / 0.16, i, 0.45, 0.9, 0.8); }
        }
        if (t > 0.5) for (let j = 0; j < 2; j++) { // 별 모양으로 오가는 검광
          const w = t * 3.2 + j * 0.5, i = Math.floor(w) + j * 3, f = w - Math.floor(w), m = Math.floor((e.n - 1) / 2), a = ((i * m) % e.n / e.n) * TAU, b = (((i + 1) * m) % e.n / e.n) * TAU, g = Math.min(1, f * 1.7), h = Math.max(0, f * 1.7 - 0.55);
          const ax = Math.sin(a) * r, az = Math.cos(a) * r, dx = Math.sin(b) * r - ax, dz = Math.cos(b) * r - az, l = Math.max(0, g - Math.min(1, h));
          glow(e.x + ax + dx * g, e.y + 0.75, e.z + az + dz * g, 0.17, dx * l, 0, dz * l, 0, e.c, 0.95 * on * (1 - smooth(0.75, 1, f)), 0, 0.6, 0.9, 0.5);
        }
      } else if (e.kind === 'spikes') { // 가시밭. 물결처럼 차례로 솟구쳐 찔러요
        land(4, e.x, e.y, e.z, r * 1.08 * open, e.c, 0, e.seed, 0.9 * on);
        for (let i = 0; i < e.n; i++) {
          const h1 = hue(i * 2 + q), h2 = hue(i * 2 + 1 + q), a = e.seed + i * 2.39996, d = r * Math.sqrt((i + 0.55) / e.n) * 0.94, k = clamp((t - d * 0.05) / 0.3, 0, 1); if (k <= 0) continue;
          const x = e.x + Math.sin(a) * d, z = e.z + Math.cos(a) * d, w = (t * 2 - d * 0.18 + 8) % 1, jab = t > 0.5 ? Math.sin(Math.PI * clamp(w / 0.32, 0, 1)) : 0, S = (0.62 + 0.22 * h1) * on * Math.min(1, k * 3);
          _q.setFromEuler(_e.set((h1 - 0.5) * 0.35 + (1 - k) * 5, h2 * TAU, (h2 - 0.5) * 0.35, 'YXZ'));
          lay(thornK, x, e.y + S * 0.3 + Math.sin(k * Math.PI) * 1.5, z, S, S * (1 + 0.75 * jab), S, e.c, 1 + 0.5 * jab);
          if (jab > 0.05) glow(x, e.y + S * (1.35 + 0.95 * jab), z, 0.26, 0, 0, 0, 2, e.c, jab * on, h1 * 3, 0.4, 0.9, 0.6);
        }
      } else { // 독 웅덩이. 거품이 부풀다 터지고 김이 올라와요
        land(0, e.x, e.y, e.z, r * 1.12 * open, e.c, 0, e.seed, on);
        halo(e.x, e.y + 0.05, e.z, r * 1.35, 0, 0, 1, e.c, 0.3 * on, 0.1, 0.8, 1, 0.1);
        for (let i = 0; i < BUB; i++) {
          const w = t * (0.75 + 0.5 * hue(i + q * 3)) + hue(i + 9), id = Math.floor(w), f = w - id, h1 = hue(i * 5 + id * 3 + q), h2 = hue(i * 7 + id * 11 + q), a = h1 * TAU, d = r * 0.82 * Math.sqrt(h2) * open, x = e.x + Math.sin(a) * d, z = e.z + Math.cos(a) * d, s = (0.2 + 0.24 * h1) * ease.out2(Math.min(1, f / 0.8)) * on;
          if (f < 0.84) { _q.identity(); lay(orbK, x, e.y + s * 0.25, z, s, s * 1.05, s, e.c, 0.95); } else { const g = (f - 0.84) / 0.16; halo(x, e.y + 0.09, z, 0.3 + 0.45 * g, g, h2, 1, e.c, 1 - g, 0.16, 0.4, 0, 0.35); }
        }
        if (e.tick > (low ? 0.2 : 0.1) && e.life - t > 0.6) {
          e.tick = 0; const a = rnd(TAU), d = r * Math.sqrt(rnd()), x = e.x + Math.sin(a) * d, z = e.z + Math.cos(a) * d;
          mote(x, e.y + 0.1, z, rnd(-0.2, 0.2), rnd(1.4, 2.8), rnd(-0.2, 0.2), rnd(0.07, 0.13), rnd(0.5, 0.9), e.c, 0.9, -0.3);
          if (e.turn++ % 3 === 0) puff(x, e.y + 0.25, z, rnd(-0.2, 0.2), 0.55, rnd(-0.2, 0.2), 0.35, 0.95, 1.1, e.c, 0.42, 1.2);
        }
      }
    }
  }

  // ───────── 하늘에서 떨어지는 것 ─────────
  const GI = few(6, () => ({ kind: 'sword', fall: 0.4, stay: 0.5, size: 5, hit: false, tick: 0 })), ROCK = low ? 5 : 10, FADE = 0.4;
  function giant(p, o) {
    const { kind = 'sword', size = 5, secs = 0.45, stay = 0.5, color = '#7fbcff' } = o || {}, fall = Math.max(0.08, secs), e = again(GI, p, fall + stay + FADE, color); if (!e) return;
    e.kind = kind; e.size = size; e.fall = fall; e.stay = stay; e.hit = false; e.tick = 0; e.y = floorAt(e.x, e.z);
    e.r = kind === 'sword' ? clamp(size * 0.46, 1.8, 4.6) : clamp(size * 0.72, 1.6, 5); // 갈라지는 땅의 반지름
  }
  function crash(e) { // 닿는 순간 한 번
    const c = e.c, R = e.r, m = low ? 6 : 12;
    _z.set(e.x, e.y + 0.4, e.z); impact(_z, { color: c, size: R * 1.7, secs: 0.3 }); ring(_z, { color: c, size: R * 3, secs: 0.5, flat: true }); dust(_z, { n: 10, size: clamp(R * 0.6, 1, 2.4) });
    if (e.kind === 'orb') splash(_z, { color: c, size: R * 1.9, secs: 0.6 });
    gust(e.x, e.y + 0.5, e.z, R * 2, 5);
    for (let i = 0; i < m; i++) {
      const a = ((i + rnd(0.6)) / m) * TAU, s = Math.sin(a), z = Math.cos(a), v = rnd(2.5, 5);
      mote(e.x + s * R * 0.2, e.y + 0.3, e.z + z * R * 0.2, s * v, rnd(3, 7), z * v, rnd(0.07, 0.14), rnd(0.45, 0.8), c, 1, -0.4);
      if (e.kind === 'orb' && i % 2 === 0) puff(e.x + s * R * 0.3, e.y + 0.5, e.z + z * R * 0.3, s * 4, 0.9, z * 4, 0.6, 1.6, rnd(0.8, 1.2), c, 0.6, 3);
    }
  }
  function moveGiants(dt) {
    for (let q = 0; q < GI.length; q++) {
      const e = GI[q]; if (!e.on || flowOf(e, dt) < 0) continue;
      const t = e.t, k = clamp(t / e.fall, 0, 1), g = Math.pow(k, 1.9), rest = t - e.fall, S = e.size, R = e.r, X = e.x, Z = e.z, fl = e.y, c = e.c, end = 1 - smooth(e.stay, e.stay + FADE, rest);
      if (rest >= 0 && !e.hit) { e.hit = true; crash(e); }
      const Y = fl + (1 - g) * (10 + S * 0.8);
      if (rest < 0) land(3, X, fl, Z, R * (0.55 + 0.45 * k), c, k, e.seed, 0.35 + 0.65 * k);
      else { land(2, X, fl, Z, R * (0.7 + 0.3 * ease.out3(clamp(rest / 0.12, 0, 1))), c, clamp(rest / (e.stay + FADE * 0.6), 0, 1), Math.floor(e.seed * 9), end); halo(X, fl + 0.04, Z, R * 1.3, 0, 0, 1, c, 0.8 * end * (1 - 0.6 * clamp(rest / e.stay, 0, 1)), 0.1, 0.75, 1, 0.1); }
      if (e.kind === 'sword') {
        const sh = rest > 0 ? Math.sin(rest * 55) * 0.05 * Math.exp(-rest * 8) : 0, y = Y - S * 0.13 * g, thin = Math.max(0.001, end);
        _q.setFromEuler(_e.set(-0.1 + sh, faceCam() + (e.seed / TAU - 0.5) * 0.7, 0.07 + sh, 'YXZ')); lay(swordK, X, y, Z, S * 1.5 * thin, S, S * 1.7 * thin, c, 1.05 + (rest > 0 ? 0.8 * Math.exp(-rest * 7) : 0.2));
        glow(X, y + S * 0.7, Z, S * 0.1, 0, S * 0.7, 0, 0, c, 0.4 * end, 0, 0.8, 0.1, -0.2); // 칼을 감싼 빛
        glow(X, y + S * 0.72, Z, S * 0.12, 0, 0, 0, 2, c, end * (0.5 + 0.3 * Math.sin(t * 20)), t, 0.4, 0.9, 1);
        if (rest < 0) { glow(X, y, Z, S * 0.13, 0, -S * 1.6, 0, 0, c, 0.65, 0, 0.8, 0.3, 0); for (const s of [-1, 1]) glow(X + s * S * 0.1, y + S * 0.3, Z, S * 0.022, 0, -S * 1.5, 0, 0, WARM, 0.8, 0, 0.6, 0.8, 0.2); }
      } else if (e.kind === 'orb') {
        const h = S * 0.5; // 닿으면 납작하게 퍼지며 웅덩이가 돼요
        if (rest < 0.16) {
          const f = clamp(rest / 0.16, 0, 1), w = h * (1 + 0.7 * f), y = Y + h * (1 - f) * 0.92;
          _q.setFromEuler(_e.set(t * 3, t * 4 + e.seed, 0, 'YXZ')); if (f > 0) _q.identity(); lay(orbK, X, y, Z, w, h * Math.max(0.02, 1 - f) * (1 + 0.12 * (1 - f)), w, c, 1.15);
          glow(X, y, Z, h * 1.9, 0, 0, 0, 1, c, 0.6 * (1 - f), 0, 0.8, 0.1, -h);
          if (rest < 0) { for (let i = 0; i < 5; i++) { const a = i * 1.2566 + t * 6; glow(X + Math.sin(a) * h * 0.8, y + h * 0.4, Z + Math.cos(a) * h * 0.8, h * 0.13, 0, -S * 1.2, 0, 0, c, 0.75, 0, 0.6, 0.4, 0.2); } e.tick += dt; if (e.tick > 0.05) { e.tick = 0; mote(X + rnd(-h, h) * 0.7, y + h, Z + rnd(-h, h) * 0.7, 0, 1, 0, 0.16, 0.5, c, 0.9, -0.4); } }
        }
        if (rest > 0.03) land(0, X, fl, Z, R * 1.1 * ease.out3(clamp((rest - 0.03) / 0.25, 0, 1)), c, 0, e.seed, end);
      } else { // 큰 표창. 돌면서 떨어져 비스듬히 박혀요
        const h = S * 0.5, spin = rest < 0 ? t * 22 : e.fall * 22 + (1 - Math.exp(-rest * 14)) * 0.5, y = Y + h * 0.42, s = h * Math.max(0.001, end);
        _q.setFromEuler(_e.set(lerp(0.25, 0.95, g), faceCam() + 0.35, 0, 'YXZ')).multiply(_t.setFromAxisAngle(UP, spin)); lay(wheelK, X, y, Z, s, s * 1.2, s, c, 1.05 + (rest > 0 ? 0.6 * Math.exp(-rest * 7) : 0.2));
        glow(X, y, Z, h * 1.1, 0, 0, 0, 1, c, 0.35 * end, 0, 0.8, 0.1, -0.3); if (rest < 0) for (let i = 0; i < 4; i++) { const a = i * 1.5708 - spin; glow(X + Math.cos(a) * h * 0.9, y, Z + Math.sin(a) * h * 0.9, h * 0.08, 0, -S * 0.7, 0, 0, c, 0.8, 0, 0.6, 0.6, 0.3); }
      }
      if (rest > 0 && rest < 0.75) { // 튀어 오르는 돌. 자리는 시각으로 바로 셈해요
        for (let i = 0; i < ROCK; i++) {
          const h1 = hue(i * 3 + q * 7), h2 = hue(i * 3 + 1 + q * 7), a = e.seed + ((i + h1 * 0.7) / ROCK) * TAU, v = R * (0.8 + 1.3 * h2), y = fl + (5 + 5 * h1) * rest - 15 * rest * rest; if (y < fl - 0.2) continue;
          const s = (0.12 + 0.17 * h2) * clamp(R / 2.6, 0.7, 1.5) * (1 - smooth(0.5, 0.75, rest)); _q.setFromEuler(_e.set(rest * 11 * h1 + i, i * 2, rest * 9 * h2, 'YXZ')); lay(rockK, X + Math.sin(a) * (R * 0.2 + v * rest), y, Z + Math.cos(a) * (R * 0.2 + v * rest), s, s, s, c);
        }
        if (rest < 0.3) { const f = 1 - rest / 0.3; glow(X, fl + S * 0.9, Z, R * 0.34 * f + 0.05, 0, S * 0.9, 0, 0, c, 0.7 * f, 0, 0.85, 0.5, 0.3); } // 솟는 빛기둥
      }
      if (rest > e.stay && e.kind !== 'orb') { e.tick += dt; if (e.tick > 0.05) { e.tick = 0; mote(X + rnd(-0.3, 0.3), fl + rnd(0.2, S * 0.8), Z + rnd(-0.3, 0.3), rnd(-0.5, 0.5), rnd(1, 2.5), rnd(-0.5, 0.5), rnd(0.07, 0.13), 0.5, c, 1, -0.5); } } // 빛으로 흩어져요
    }
  }

  // ───────── 앞으로 휩쓰는 것 ─────────
  const DR = few(2, () => ({ kind: 'dragon', yaw: 0, long: 11, secs: 1, size: 1, fl2: 0, tick: 0, sx: 0, cz: 1 })), JOINT = low ? 15 : 24, GAP = low ? 0.54 : 0.34, OUT = 0.7;
  function dragon(from, yaw, o) {
    const { kind = 'dragon', long = 11, secs = 1, size = 1, color = '#7fbcff' } = o || {}, run = Math.max(0.15, secs), e = again(DR, from, run + (kind === 'wheel' ? 0.35 : OUT), color); if (!e) return;
    e.kind = kind; e.yaw = yaw || 0; e.long = long; e.secs = run; e.size = size; e.tick = 0; e.sx = Math.sin(e.yaw); e.cz = Math.cos(e.yaw); e.y = floorAt(e.x, e.z); e.fl2 = floorAt(e.x + e.sx * long, e.z + e.cz * long);
    ring(from, { color, size: 4.4 * size, secs: 0.45, flat: true }); dust(from, { n: 10, size: 1.5 }); gust(e.x + e.sx * long * 0.4, e.y + 0.8, e.z + e.cz * long * 0.4, long * 0.6, 4);
  }
  // 용이 지나는 길. u는 떠난 자리에서 앞으로 간 거리, back은 머리에서 뒤로 떨어진 거리
  const W = { x: 0, y: 0, z: 0 };
  function way(e, u, back, w) {
    const s = e.size, side = Math.sin(u * 0.85 + e.seed) * 1.15 * s * Math.min(1, 0.12 + back / (2.6 * s)), f = clamp(u / e.long, 0, 1), over = Math.max(0, u - e.long), under = Math.max(0, 0.6 - u);
    w.x = e.x + e.sx * u + e.cz * side; w.z = e.z + e.cz * u - e.sx * side;
    w.y = lerp(e.y, e.fl2, f) + s * (1.25 + 0.42 * Math.sin(u * 1.05 + e.seed * 2)) - under * 1.7 + Math.min(9, over * over * 0.13 + over * 0.25); // 땅에서 솟고, 끝에서는 하늘로 올라가요
    return w;
  }
  const A = { x: 0, y: 0, z: 0 }, B = { x: 0, y: 0, z: 0 };
  function moveDragons(dt) {
    for (let q = 0; q < DR.length; q++) {
      const e = DR[q]; if (!e.on || flowOf(e, dt) < 0) continue;
      const t = e.t, go = (e.long * t) / e.secs, c = e.c, s = e.size, rest = Math.max(0, t - e.secs), end = 1 - smooth(0.25, 1, rest / (e.life - e.secs)), fl = lerp(e.y, e.fl2, clamp(go / e.long, 0, 1));
      e.tick += dt; const tick = e.tick > (low ? 0.07 : 0.035); if (tick) e.tick = 0;
      if (e.kind === 'wheel') { // 비스듬히 누워 굴러가요. 멀리서도 날이 보여요
        const h = 1.45 * s, x = e.x + e.sx * go, z = e.z + e.cz * go, y = fl + h * 0.78, spin = t * 17, w = h * Math.min(1, t * 9) * Math.max(0.001, end);
        _q.setFromEuler(_e.set(0, e.yaw, 0.82, 'YXZ')).multiply(_t.setFromAxisAngle(UP, spin)); lay(wheelK, x, y, z, w, w * 1.3, w, c, 1.15);
        for (let i = 0; i < 4; i++) { // 날 끝에서 끌리는 빛. 돌림을 그대로 따라가요
          const a = (i / 4) * TAU + 0.46; _x.set(Math.cos(a), 0, Math.sin(a)).applyQuaternion(_q); _z.set(-Math.sin(a), 0, Math.cos(a)).applyQuaternion(_q);
          glow(x + _x.x * w, y + _x.y * w, z + _x.z * w, 0.15 * s, -_z.x * w * 0.9, -_z.y * w * 0.9, -_z.z * w * 0.9, 0, c, 0.9 * end, 0, 0.6, 0.7, 0.3);
        }
        for (const d of [-0.55, 0, 0.55]) glow(x + e.cz * d * h, fl + 0.25 + Math.abs(d) * 0.6, z - e.sx * d * h, 0.13 * s, e.sx * Math.min(go, 3.4), 0, e.cz * Math.min(go, 3.4), 0, c, 0.7 * end, 0, 0.6, 0.6, 0.2);
        glow(x, y, z, h * 1.25, 0, 0, 0, 1, c, 0.4 * end, 0, 0.8, 0.1, -0.3); halo(x, fl + 0.035, z, h * 1.5, 0, 0, 1, c, 0.65 * end, 0.1, 0.7, 1, 0.1);
        for (let i = 0; i < 3; i++) { const u = go - 0.6 - i * 1.5; if (u > 0) land(2, e.x + e.sx * u, fl, e.z + e.cz * u, 1.15 * s, c, clamp(0.25 + i * 0.25, 0, 1), i * 5 + Math.floor(e.seed * 9), 0.8 * end * (1 - i * 0.25)); } // 패인 자국
        if (tick && !rest) { mote(x, fl + 0.2, z, -e.sx * 3 + rnd(-2, 2), rnd(2, 5), -e.cz * 3 + rnd(-2, 2), rnd(0.07, 0.13), rnd(0.3, 0.55), c, 1, -0.4); puff(x, fl + 0.15, z, rnd(-1, 1), 0.7, rnd(-1, 1), 0.3, 0.85, 0.55, SOIL, 0.55, 3); }
        continue;
      }
      if (t < 0.7) land(2, e.x + e.sx * 0.6, e.y, e.z + e.cz * 0.6, 2.3 * s, c, clamp(t / 0.7, 0, 1), Math.floor(e.seed * 9), 1 - smooth(0.4, 0.7, t)); // 땅을 뚫고 나온 자리
      for (let i = 0; i < JOINT; i++) {
        const back = (0.75 + i * GAP) * s, u = go - back; if (u < -1.6) break; // 아직 땅속이에요
        const f = i / (JOINT - 1), r = s * 0.6 * (f < 0.22 ? lerp(0.82, 1.06, f / 0.22) : lerp(1.06, 0.24, Math.pow((f - 0.22) / 0.78, 1.25))) * Math.max(0.001, end);
        way(e, u, back, W); way(e, u + 0.2, back - 0.2, A); way(e, u - 0.2, back + 0.2, B); const tx = A.x - B.x, ty = A.y - B.y, tz = A.z - B.z;
        face(tx, ty, tz); lay(jointK, W.x, W.y, W.z, r, r, (GAP * s) / 1.12, c, 1 + 0.35 * Math.sin(t * 14 - i * 0.7)); // 비늘을 타고 빛이 흘러요
        if (i === Math.round(JOINT * 0.2) || i === Math.round(JOINT * 0.56)) lay(legsK, W.x, W.y, W.z, r * 1.05, r * 1.05, r * 1.05, c, 1.1);
        if (i === JOINT - 1) lay(tailK, W.x, W.y, W.z, s * 0.6 * end, s * 0.6 * end, s * 0.6 * end, c, 1.2);
        if (i % (low ? 4 : 2) === 0) glow(W.x, W.y, W.z, r * 2.1, 0, 0, 0, 1, c, 0.32 * end, 0, 0.8, 0, -r);
        if (i % 6 === 2 && u > 0 && u < e.long) halo(W.x, fl + 0.035, W.z, 1.5 * s, 0, 0, 1, c, 0.4 * end, 0.1, 0.7, 1, 0.1);
      }
      way(e, go, 0, W); way(e, go + 0.25, 0, A); way(e, go - 0.25, 0.25, B); const tx = A.x - B.x, ty = A.y - B.y, tz = A.z - B.z, hs = 0.74 * s * Math.max(0.001, end);
      face(tx, ty * 0.7, tz); lay(headK, W.x, W.y + 0.12 * s, W.z, hs, hs, hs, c, 1.2);
      const l = 1 / Math.max(1e-4, Math.hypot(tx, ty, tz)), fx = tx * l, fy = ty * l, fz = tz * l, mx = W.x + fx * hs * 1.7, my = W.y + fy * hs * 1.7 - 0.25 * hs, mz = W.z + fz * hs * 1.7;
      glow(mx, my, mz, 0.6 * s, 0, 0, 0, 1, c, 0.75 * end, 0, 0.75, 0.7, 0.2); // 입에 문 기운
      for (const d of [-1, 1]) glow(W.x + fz * d * 0.5 * hs + fx * 0.3 * hs, W.y + 0.62 * hs, W.z - fx * d * 0.5 * hs + fz * 0.3 * hs, 0.1 * s, fx * 1.1, fy * 1.1, fz * 1.1, 0, WARM, 0.9 * end, 0, 0.5, 0.9, 0.5); // 눈빛이 끌려요
      halo(W.x, fl + 0.035, W.z, 2.1 * s, 0, 0, 1, c, 0.65 * end * (rest ? 0.4 : 1), 0.1, 0.7, 1, 0.1);
      if (tick) {
        const a = rnd(TAU), u = go - rnd(0.5, 7) * s; mote(mx, my, mz, fx * 3 + rnd(-1.5, 1.5), rnd(-0.5, 2), fz * 3 + rnd(-1.5, 1.5), rnd(0.08, 0.16), rnd(0.3, 0.6), c, 1, -0.4);
        if (u > 0) { way(e, u, 3, B); mote(B.x + Math.sin(a) * 0.7, B.y, B.z + Math.cos(a) * 0.7, Math.sin(a), rnd(0.5, 2), Math.cos(a), rnd(0.06, 0.12), rnd(0.4, 0.8), c, 0.9, -0.4); }
        if (!rest) puff(W.x + Math.sin(a) * 0.5, fl + 0.15, W.z + Math.cos(a) * 0.5, Math.sin(a) * 2, 0.6, Math.cos(a) * 2, 0.35, 0.95, 0.6, SOIL, 0.5, 3);
      }
    }
  }

  // ───────── 매 프레임 ─────────
  function update(dt) {
    uT.value = K.T() % 600;
    for (let i = 0; i < ALL.length; i++) ALL[i].n = 0;
    moveOrbits(dt); movePools(dt); moveGiants(dt); moveDragons(dt);
    if (landK.n) upload(landA, landK.n * 4);
    for (let i = 0; i < ALL.length; i++) show(ALL[i].m, ALL[i].n);
  }
  return { api: { orbit, pool, giant, dragon }, update };
}
