// 새 캐릭터 다섯의 그림: 바람결(gale), 회오리(twister), 화살(arrow), 큰 주먹(fist), 얼음 결정(crystal), 영물(beast), 곁을 따르는 영물(pet), 바닥 문양(seal).
// fx.js가 makeWay(K)로 불러요. 모양은 처음에 한 번만 만들고, 종류마다 메시 하나를 여러 번 찍어요. 다리와 날개와 꼬리는 셰이더가 움직여요.
import { THREE, TAU, clamp, lerp, smooth, damp, rnd, ease, V, view, angDiff, canvasTex, report } from './core.js';
import { DEEP } from './fx_big.js';

// ───────── 모양 쌓기 ─────────
// 면마다 색과 '물드는 정도'(0이면 제 색, 1이면 스킬 빛깔), 그리고 마디(aJ, aK)를 함께 적어요.
// 마디: 1 다리, 2 날개, 3 꼬리, 4 용의 물결. 대롱과 통은 결을 둥글게, 나머지는 각지게 비춰요
const REST = [0, 0, 0, 0];
function shape() {
  const P = [], C = [], J = [], K = [], G = [], paint = new Map(); let bone = null, soft = 0, gid = 0;
  const col = (c) => { let k = paint.get(c); if (!k) { k = new THREE.Color(c); paint.set(c, k); } return k; };
  function dot(p, k, w, l) {
    const o = bone ? bone(p) : null, a = o ? o[0] : REST, b = (o && o[1]) || REST;
    P.push(p[0], p[1], p[2]); C.push(k.r * l, k.g * l, k.b * l, w); J.push(a[0], a[1], a[2], a[3]); K.push(b[0], b[1], b[2], b[3]); G.push(soft);
  }
  const b = {
    joint(f) { bone = f || null; }, // f(자리) => [aJ, aK]
    tri(p, q, r, c, w = 0, l = 1) { const k = col(c), m = Array.isArray(l); dot(p, k, w, m ? l[0] : l); dot(q, k, w, m ? l[1] : l); dot(r, k, w, m ? l[2] : l); },
    four(p, q, r, s, c, w = 0, l = 1) { const m = Array.isArray(l); b.tri(p, q, r, c, w, m ? [l[0], l[1], l[2]] : l); b.tri(p, r, s, c, w, m ? [l[0], l[2], l[3]] : l); },
    loft(A, B, pick) { for (let j = 0; j < A.length; j++) { const k = (j + 1) % A.length, q = pick(j); b.four(A[j], A[k], B[k], B[j], q[0], q[1], q[2]); } },
    // 길을 따라 굵기가 바뀌는 대롱. 굵기 0이면 뾰족해요. paintAt(i)로 마디마다 색을 달리해요
    tube(path, rad, n, c, w = 0, l = 1, paintAt = null) {
      const R = [], t = V(), u = V(), v = V(); soft = ++gid;
      for (let i = 0; i < path.length; i++) {
        const a = path[Math.max(0, i - 1)], z = path[Math.min(path.length - 1, i + 1)], o = path[i], row = [];
        t.set(z[0] - a[0], z[1] - a[1], z[2] - a[2]).normalize();
        if (!i) { if (Math.abs(t.y) > 0.9) u.set(1, 0, 0); else u.set(0, 1, 0); } // 앞 마디의 결을 이어받아서 꼬이지 않아요
        u.addScaledVector(t, -u.dot(t)).normalize(); v.crossVectors(t, u);
        for (let j = 0; j < n; j++) { const g = (j / n) * TAU, x = Math.cos(g) * rad[i], y = Math.sin(g) * rad[i]; row.push([o[0] + u.x * x + v.x * y, o[1] + u.y * x + v.y * y, o[2] + u.z * x + v.z * y]); }
        R.push(row);
      }
      const same = [c, w, l];
      for (let i = 0; i < R.length - 1; i++) { const q = (paintAt && paintAt(i)) || same; b.loft(R[i], R[i + 1], () => q); }
      soft = 0;
    },
    // 앞뒤로 이은 통. 줄마다 [z, 반너비, 반높이, 가운데 높이, 밝기]. 배는 belly 색으로
    hull(rows, n, c, w = 1, l = 1, belly = null) {
      soft = ++gid;
      const R = rows.map((q) => Array.from({ length: n }, (_, j) => { const a = ((j + 0.5) / n) * TAU; return [Math.cos(a) * q[1], q[3] + Math.sin(a) * q[2], q[0]]; }));
      for (let i = 0; i < R.length - 1; i++) {
        const k = l * (rows[i][4] || 1), top = [c, w, k], low = belly ? [belly[0], belly[1], belly[2] * k] : top;
        b.loft(R[i], R[i + 1], (j) => (Math.sin(((j + 1) / n) * TAU) < -0.5 ? low : top));
      }
      soft = 0;
      for (const A of [R[0], R[R.length - 1]]) for (let j = 1; j < n - 1; j++) b.tri(A[0], A[j], A[j + 1], c, w, l * 0.9);
    },
    // 통의 겉에 붙는 무늬 줄. 등에서 옆구리로 내려오며 가늘어져요
    stripe(rows, z, s, a0, a1, half, c, w, l) {
      let i = 0; while (i < rows.length - 2 && rows[i + 1][0] < z) i++;
      const p = rows[i], q = rows[i + 1], k = clamp((z - p[0]) / (q[0] - p[0]), 0, 1), hw = lerp(p[1], q[1], k) * 1.035, hh = lerp(p[2], q[2], k) * 1.035, y = lerp(p[3], q[3], k), N = 5;
      const at = (j, d) => { const u = j / N, a = lerp(a0, a1, u), t = half * Math.pow(1 - u, 0.7) * d; return [Math.cos(a) * hw * s, y + Math.sin(a) * hh, z + Math.sin(u * 5) * half * 0.9 + t]; };
      for (let j = 0; j < N; j++) b.four(at(j, -1), at(j, 1), at(j + 1, 1), at(j + 1, -1), c, w, l);
    },
    gem(x, y, z, r, c, w = 0, l = 1) { // 작은 마름모 알
      const e = [[r, 0], [0, r], [-r, 0], [0, -r]];
      for (let i = 0; i < 4; i++) { const p = e[i], q = e[(i + 1) % 4]; for (const s of [r, -r]) b.tri([x + p[0], y, z + p[1]], [x + q[0], y, z + q[1]], [x, y + s, z], c, w, l); }
    },
    spike(a, z, r, c, w = 0, l = 1) { b.tube([a, z], [r, 0], 4, c, w, l); },
    // 납작한 깃. 뿌리에서 끝으로, half는 반너비
    feather(a, z, half, c, w, l0, l1) {
      const dx = z[0] - a[0], dz = z[2] - a[2], d = Math.hypot(dx, dz) || 1, sx = (-dz / d) * half, sz = (dx / d) * half, m = [lerp(a[0], z[0], 0.66), lerp(a[1], z[1], 0.66), lerp(a[2], z[2], 0.66)];
      const L = [m[0] + sx, m[1], m[2] + sz], R = [m[0] - sx, m[1], m[2] - sz], M = [m[0], m[1] + half * 0.25, m[2]], lm = lerp(l0, l1, 0.66);
      b.tri(a, L, M, c, w, [l0, lm, lm * 1.15]); b.tri(a, M, R, c, w, [l0 * 0.85, lm, lm * 0.8]); b.tri(L, z, M, c, w, [lm, l1, lm * 1.15]); b.tri(M, z, R, c, w, [lm, l1 * 0.85, lm * 0.8]);
    },
    // 하늘거리는 띠. 땅과 나란히 누워요
    band(path, half, c, w, l) {
      const at = (i, s) => { const a = path[Math.max(0, i - 1)], z = path[Math.min(path.length - 1, i + 1)], dx = z[0] - a[0], dz = z[2] - a[2], d = Math.hypot(dx, dz) || 1, o = path[i]; return [o[0] - (dz / d) * half[i] * s, o[1], o[2] + (dx / d) * half[i] * s]; };
      for (let i = 0; i < path.length - 1; i++) for (const s of [1, -1]) b.four(at(i, 0), at(i, s), at(i + 1, s), at(i + 1, 0), c, w, [l * 1.2, l * 0.8, l * 0.8, l * 1.2]);
    },
    done() {
      const N = new Float32Array(P.length), sum = new Map(), key = (i) => `${G[i]}|${Math.round(P[i * 3] * 5000)}|${Math.round(P[i * 3 + 1] * 5000)}|${Math.round(P[i * 3 + 2] * 5000)}`;
      for (let i = 0; i < G.length; i += 3) {
        const o = i * 3, ux = P[o + 3] - P[o], uy = P[o + 4] - P[o + 1], uz = P[o + 5] - P[o + 2], vx = P[o + 6] - P[o], vy = P[o + 7] - P[o + 1], vz = P[o + 8] - P[o + 2];
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        for (let j = 0; j < 3; j++) {
          N[o + j * 3] = nx; N[o + j * 3 + 1] = ny; N[o + j * 3 + 2] = nz;
          if (G[i]) { const k = key(i + j), q = sum.get(k); if (q) { q[0] += nx; q[1] += ny; q[2] += nz; } else sum.set(k, [nx, ny, nz]); }
        }
      }
      for (let i = 0; i < G.length; i++) {
        const o = i * 3, q = G[i] ? sum.get(key(i)) : null, x = q ? q[0] : N[o], y = q ? q[1] : N[o + 1], z = q ? q[2] : N[o + 2], d = Math.hypot(x, y, z);
        if (d > 1e-12) { N[o] = x / d; N[o + 1] = y / d; N[o + 2] = z / d; } else { N[o] = 0; N[o + 1] = 1; N[o + 2] = 0; }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
      g.setAttribute('aC', new THREE.Float32BufferAttribute(C, 4)); g.setAttribute('aJ', new THREE.Float32BufferAttribute(J, 4)); g.setAttribute('aK', new THREE.Float32BufferAttribute(K, 4));
      return g;
    },
  };
  return b;
}
const W = '#ffffff', INK = '#150c24', GOLD = '#ffc94a', EMBER = '#ff8a2c', IVORY = '#fff1cf', RED = '#e23a28', EYE = '#fff6a0';

// 다리 한 짝. 엉덩이(어깨)와 무릎에서 꺾여요. 발끝에는 발톱
function leg(b, s, pts, rad, phase, amp, flex, l, claw = true) {
  const H = pts[0], N = pts[1], j = [[1, phase, H[1], H[2]], [N[1], N[2], amp, flex]], at = (p) => [p[0] * s, p[1], p[2]], F = pts[pts.length - 1];
  b.joint(() => j); b.tube(pts.map(at), rad, 6, W, 1, l);
  if (claw) for (const d of [-0.05, 0, 0.05]) b.spike([F[0] * s + d, F[1] + 0.02, F[2] - 0.02], [F[0] * s + d * 1.3, F[1] - 0.03, F[2] + 0.09], 0.026, IVORY, 0, 1.2);
  b.joint(null);
}
// 네 발 달린 짐승의 네 다리. 앞발 둘, 뒷발 둘이 짝지어 땅을 박차요
function legs(b, x, fore, rf, hind, rh, l) {
  const put = (q) => q.map((p) => [x * p[0], p[1], p[2]]);
  leg(b, 1, put(fore), rf, 0, 0.78, 1.15, l); leg(b, -1, put(fore), rf, 0.65, 0.78, 1.15, l * 0.9);
  leg(b, 1, put(hind), rh, 2.9, 0.82, 0.95, l); leg(b, -1, put(hind), rh, 3.55, 0.82, 0.95, l * 0.9);
}
const tailBone = (z0, amp, phase = 0) => (p) => [[3, phase, Math.max(0, z0 - p[2]), amp]];

// ───────── 다섯 영물. 앞이 +z, 어깨높이가 1쯤 ─────────
function tigerGeo() { // 떡 벌어진 어깨, 둥근 귀, 검은 줄무늬, 고리 진 꼬리
  const b = shape(), T = [[-0.88, 0.1, 0.12, 0.86, 0.8], [-0.76, 0.22, 0.24, 0.83, 0.9], [-0.48, 0.26, 0.28, 0.8, 1], [-0.12, 0.23, 0.25, 0.76, 1], [0.24, 0.27, 0.29, 0.8, 1], [0.5, 0.3, 0.34, 0.86, 1], [0.72, 0.23, 0.28, 0.95, 1], [0.92, 0.18, 0.2, 1.03, 1]];
  b.hull(T, 10, W, 0.8, 0.86, [W, 0.35, 0.95]);
  for (const s of [1, -1]) for (let i = 0; i < 8; i++) b.stripe(T, -0.72 + i * 0.185, s, 1.6, i % 2 ? 0.15 : -0.35, 0.052, INK, 0.12, 1);
  const H = [[0.8, 0.17, 0.17, 1.05], [0.94, 0.28, 0.27, 1.1], [1.1, 0.28, 0.25, 1.1], [1.22, 0.19, 0.17, 1.04], [1.36, 0.15, 0.115, 0.99], [1.45, 0.07, 0.06, 0.99]];
  b.hull(H, 10, W, 0.72, 1, [W, 0.2, 1.05]);
  b.hull([[1.02, 0.15, 0.05, 0.86], [1.22, 0.12, 0.045, 0.81], [1.36, 0.07, 0.035, 0.8]], 8, W, 0.4, 0.95);
  b.four([0.1, 0.9, 1.06], [-0.1, 0.9, 1.06], [-0.08, 0.85, 1.34], [0.08, 0.85, 1.34], RED, 0, 1.1); b.gem(0, 1.03, 1.46, 0.045, INK, 0.1, 1);
  for (const s of [1, -1]) {
    b.tube([[0.18 * s, 1.27, 1], [0.23 * s, 1.4, 0.98], [0.25 * s, 1.46, 0.96]], [0.1, 0.09, 0.03], 6, W, 0.9, 0.8); b.gem(0.225 * s, 1.37, 1.06, 0.05, INK, 0.2, 1); // 둥근 귀
    b.gem(0.13 * s, 1.14, 1.235, 0.05, EYE, 0, 1.9);
    b.spike([0.085 * s, 0.93, 1.36], [0.085 * s, 0.77, 1.37], 0.028, W, 0, 1.4); b.spike([0.07 * s, 0.82, 1.32], [0.07 * s, 0.92, 1.34], 0.02, W, 0, 1.3);
    for (let i = 0; i < 3; i++) b.spike([0.24 * s, 1.12 - i * 0.09, 1], [(0.42 - i * 0.03) * s, 1.08 - i * 0.12, 0.84], 0.07, W, 0.35, 1.05); // 볼 털
    for (let i = 0; i < 3; i++) b.stripe(H, 0.92 + i * 0.09, s, 1.5, 0.75 - i * 0.1, 0.026, INK, 0.12, 1);
    b.stripe(H, 1.04, s, 0.35, -0.5, 0.028, INK, 0.12, 1);
  }
  legs(b, 1, [[0.2, 0.76, 0.5], [0.22, 0.42, 0.43], [0.22, 0.15, 0.52], [0.22, 0.06, 0.6], [0.22, 0.05, 0.73]], [0.17, 0.115, 0.085, 0.105, 0.06], [[0.19, 0.78, -0.6], [0.22, 0.46, -0.46], [0.21, 0.28, -0.74], [0.21, 0.07, -0.66], [0.21, 0.05, -0.52]], [0.21, 0.14, 0.075, 0.1, 0.06], 0.9);
  b.joint(tailBone(-0.84, 0.26)); b.tube([[0, 0.92, -0.82], [0, 0.98, -1.05], [0, 0.9, -1.3], [0, 0.92, -1.52], [0, 1.08, -1.72], [0, 1.3, -1.8], [0, 1.42, -1.74]], [0.07, 0.066, 0.063, 0.062, 0.062, 0.06, 0.02], 6, W, 0.8, 0.95, (i) => (i % 2 ? [INK, 0.12, 1] : null)); b.joint(null);
  return b.done();
}
function wolfGeo() { // 날씬한 허리, 긴 주둥이, 뾰족한 귀, 목의 갈기, 뒤로 뻗은 북슬한 꼬리
  const b = shape(), T = [[-0.82, 0.09, 0.1, 0.88, 0.8], [-0.66, 0.17, 0.19, 0.86, 0.9], [-0.3, 0.145, 0.16, 0.86, 1], [0.06, 0.18, 0.22, 0.82, 1], [0.38, 0.22, 0.31, 0.82, 1], [0.62, 0.2, 0.27, 0.9, 1], [0.86, 0.14, 0.17, 1.02, 1]];
  b.hull(T, 10, W, 1, 0.62, [W, 0.5, 1.2]);
  b.hull([[0.78, 0.13, 0.15, 1.05], [0.93, 0.2, 0.19, 1.11], [1.07, 0.175, 0.16, 1.1], [1.18, 0.1, 0.095, 1.045], [1.44, 0.075, 0.066, 1.01], [1.53, 0.035, 0.035, 1.015]], 10, W, 1, 0.8, [W, 0.4, 1.3]);
  b.hull([[1.04, 0.1, 0.035, 0.94], [1.24, 0.065, 0.03, 0.885], [1.44, 0.035, 0.022, 0.87]], 8, W, 0.55, 1);
  b.four([0.07, 0.96, 1.08], [-0.07, 0.96, 1.08], [-0.04, 0.905, 1.42], [0.04, 0.905, 1.42], RED, 0, 1.1); b.gem(0, 1.04, 1.53, 0.038, INK, 0.1, 1);
  for (const s of [1, -1]) {
    b.tri([0.05 * s, 1.24, 0.99], [0.2 * s, 1.18, 0.95], [0.18 * s, 1.58, 0.84], W, 1, 0.75); b.tri([0.05 * s, 1.24, 0.99], [0.12 * s, 1.2, 0.86], [0.18 * s, 1.58, 0.84], W, 1, 0.5); b.tri([0.2 * s, 1.18, 0.95], [0.12 * s, 1.2, 0.86], [0.18 * s, 1.58, 0.84], W, 1, 0.45); // 뾰족한 귀
    b.gem(0.105 * s, 1.14, 1.15, 0.045, EYE, 0, 1.9);
    b.spike([0.05 * s, 0.97, 1.44], [0.05 * s, 0.85, 1.45], 0.02, W, 0, 1.4); b.spike([0.045 * s, 0.89, 1.36], [0.045 * s, 0.98, 1.37], 0.015, W, 0, 1.3);
  }
  for (let r = 0; r < 3; r++) for (let i = 0; i < 9; i++) { // 겹겹이 뒤로 뻗은 갈기
    const a = ((i + r * 0.5) / 9) * TAU, c = Math.cos(a), s = Math.sin(a), z = 0.86 - r * 0.2, y = 1.02 - r * 0.09, w = 0.13 + r * 0.05, k = s > 0.3 ? 1.3 : 1;
    b.spike([c * w, y + s * w * 1.25, z], [c * (w + 0.12), y + s * (w * 1.25 + 0.15) * k, z - 0.36 * k], 0.085, W, r === 1 ? 0.55 : 1, r === 1 ? 1.15 : 0.8);
  }
  for (let i = 0; i < 5; i++) b.spike([0, 1.06 - i * 0.02, 0.28 - i * 0.22], [0, 1.24 - i * 0.03, 0.08 - i * 0.22], 0.07, W, 1, 1); // 등줄기 털
  legs(b, 0.86, [[0.19, 0.74, 0.44], [0.2, 0.44, 0.35], [0.2, 0.15, 0.43], [0.2, 0.05, 0.47], [0.2, 0.04, 0.6]], [0.14, 0.085, 0.058, 0.072, 0.04], [[0.18, 0.8, -0.6], [0.2, 0.5, -0.44], [0.2, 0.31, -0.74], [0.2, 0.06, -0.64], [0.2, 0.04, -0.52]], [0.17, 0.105, 0.052, 0.07, 0.04], 0.72);
  b.joint(tailBone(-0.78, 0.2)); b.tube([[0, 0.93, -0.76], [0, 0.96, -0.98], [0, 0.97, -1.24], [0, 1.02, -1.5], [0, 1.12, -1.78]], [0.055, 0.12, 0.165, 0.13, 0], 7, W, 1, 0.8, (i) => (i === 3 ? [W, 0.3, 1.25] : null));
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; b.spike([Math.cos(a) * 0.1, 0.97 + Math.sin(a) * 0.1, -1.18], [Math.cos(a) * 0.21, 1 + Math.sin(a) * 0.2, -1.56], 0.07, W, 0.8, 1); } b.joint(null);
  return b.done();
}
function birdGeo() { // 활짝 편 두 날개, 긴 꽁지깃 다섯, 머리 깃. 몸 가운데가 원점
  const b = shape();
  b.hull([[-0.56, 0.05, 0.05, 0.03, 0.8], [-0.32, 0.14, 0.13, 0], [0, 0.2, 0.2, 0], [0.25, 0.17, 0.18, 0.04], [0.42, 0.1, 0.11, 0.14]], 8, W, 1, 0.85, [GOLD, 0.2, 1]);
  b.tube([[0, 0.08, 0.32], [0, 0.22, 0.48], [0, 0.35, 0.58]], [0.125, 0.09, 0.08], 7, W, 1, 1);
  b.hull([[0.5, 0.06, 0.06, 0.38], [0.6, 0.115, 0.115, 0.4], [0.73, 0.09, 0.085, 0.39], [0.81, 0.045, 0.045, 0.37]], 8, W, 0.85, 1.1);
  b.tube([[0, 0.39, 0.76], [0, 0.38, 0.92], [0, 0.29, 1.03]], [0.06, 0.04, 0], 5, GOLD, 0, 1.2);
  for (let i = 0; i < 4; i++) { const k = i - 1.5; b.tube([[k * 0.02, 0.48, 0.62], [k * 0.06, 0.66, 0.5], [k * 0.1, 0.74, 0.3 - Math.abs(k) * 0.04]], [0.028, 0.022, 0], 4, i % 2 ? GOLD : EMBER, 0.25, 1.2); b.gem(k * 0.1, 0.74, 0.31 - Math.abs(k) * 0.04, 0.035, W, 0.6, 1.4); } // 머리 깃
  for (const s of [1, -1]) {
    b.gem(0.085 * s, 0.43, 0.71, 0.034, EYE, 0, 1.9);
    b.joint(() => [[2, s, 0.12, 0.08], [0.74, 0.17, 0, 0]]);
    b.tube([[0.08 * s, 0.08, 0.14], [0.45 * s, 0.17, 0.27], [0.78 * s, 0.18, 0.26], [1.18 * s, 0.17, 0.16], [1.42 * s, 0.16, 0]], [0.1, 0.085, 0.065, 0.045, 0], 6, W, 1, 1.15); // 날개뼈
    for (let i = 0; i < 7; i++) { const u = i / 6, a = lerp(0.1, 1.35, u), L = lerp(1.05, 0.86, u), x = lerp(1.2, 0.84, u), z = lerp(0.14, 0.2, u); b.feather([x * s, 0.165 - i * 0.004, z], [(x + Math.cos(a) * L) * s, 0.13 - i * 0.004, z - Math.sin(a) * L], 0.095, i % 2 ? W : EMBER, i % 2 ? 1 : 0.55, 0.95, 1.35); } // 손가락처럼 벌어진 첫째 깃
    for (let i = 0; i < 7; i++) { const x = lerp(0.84, 0.12, i / 6); b.feather([x * s, 0.14, 0.2], [(x + 0.12) * s, 0.09, -0.62 + i * 0.03], 0.09, i % 2 ? W : EMBER, i % 2 ? 1 : 0.55, 0.8, 1.1); }
    for (let i = 0; i < 9; i++) { const x = lerp(1.15, 0.14, i / 8); b.feather([x * s, 0.2, 0.22 - (i ? 0 : 0.05)], [(x + 0.1) * s, 0.165, -0.2], 0.075, i % 2 ? GOLD : W, i % 2 ? 0.15 : 0.7, 1.05, 1.2); } // 어깨 덮깃
    b.joint(null);
  }
  for (let i = 0; i < 5; i++) { // 꽁지깃. 끝에 눈 무늬
    const k = i - 2, a = k * 0.2, L = 2.05 - Math.abs(k) * 0.26, sn = Math.sin(a), cs = Math.cos(a), at = (u, y) => [sn * u * L, y, -0.46 - cs * u * L];
    b.joint(tailBone(-0.46, 0.17, i * 0.55)); b.band([at(0, 0.03), at(0.25, 0.08), at(0.5, 0.04), at(0.75, -0.06), at(0.92, -0.08)], [0.04, 0.055, 0.05, 0.045, 0.06], i % 2 ? GOLD : W, i % 2 ? 0.25 : 1, 1.05);
    const e = at(0.94, -0.08); b.feather([e[0] - sn * 0.02, e[1] + 0.005, e[2] + 0.12], [e[0] + sn * 0.3, e[1], e[2] - cs * 0.34], 0.15, i % 2 ? W : EMBER, i % 2 ? 1 : 0.3, 1, 1.3); b.gem(e[0], e[1] + 0.02, e[2] - 0.06, 0.06, GOLD, 0, 1.6);
  }
  b.joint(null); return b.done();
}
function turtleGeo() { // 둥근 등딱지와 조각난 무늬, 짧은 다리, 등 뒤에서 고개를 든 뱀
  const b = shape(), N = 8, at = (r, y, i) => { const a = (i / N) * TAU + TAU / 16; return [Math.sin(a) * r * 0.82, y, Math.cos(a) * r - 0.04]; }, R = [[0.36, 1.12], [0.72, 0.96], [0.95, 0.66]];
  const plate = (p, q, r, s) => { // 가운데가 솟은 등딱지 한 칸
    const m = [0, 1, 2].map((k) => (p[k] + q[k] + r[k] + s[k]) / 4), d = Math.hypot(m[0], m[1] - 0.35, m[2]) || 1, c = [m[0] + (m[0] / d) * 0.075, m[1] + ((m[1] - 0.35) / d) * 0.075, m[2] + (m[2] / d) * 0.075];
    for (const [u, v] of [[p, q], [q, r], [r, s], [s, p]]) b.tri(u, v, c, W, 1, [0.3, 0.3, 0.85]);
  };
  for (let i = 0; i < N; i++) {
    b.tri(at(R[0][0], R[0][1], i), at(R[0][0], R[0][1], i + 1), [0, 1.22, -0.04], W, 1, [0.35, 0.35, 0.95]);
    for (let k = 0; k < 2; k++) plate(at(R[k][0], R[k][1], i), at(R[k][0], R[k][1], i + 1), at(R[k + 1][0], R[k + 1][1], i + 1), at(R[k + 1][0], R[k + 1][1], i));
    b.four(at(0.95, 0.66, i), at(0.95, 0.66, i + 1), at(1.08, 0.46, i + 1), at(1.08, 0.46, i), W, 0.85, [0.7, 0.7, 1.25, 1.25]); // 바깥 테
    b.four(at(1.08, 0.46, i), at(1.08, 0.46, i + 1), at(0.86, 0.34, i + 1), at(0.86, 0.34, i), IVORY, 0.3, 0.7); b.tri(at(0.86, 0.34, i), at(0.86, 0.34, i + 1), [0, 0.3, 0], IVORY, 0.3, 0.55);
    for (let k = 0; k < 3; k++) b.tube([at(R[k][0], R[k][1] + 0.012, i), at(R[k][0], R[k][1] + 0.012, i + 1)], [0.024, 0.024], 3, W, 0.75, 1.6); // 빛나는 금
    b.tube([at(R[0][0], R[0][1] + 0.012, i), at(R[1][0], R[1][1] + 0.012, i), at(R[2][0], R[2][1] + 0.012, i), at(1.08, 0.47, i)], [0.022, 0.024, 0.024, 0.02], 3, W, 0.75, 1.6);
  }
  b.tube([[0, 0.52, 0.72], [0, 0.6, 1.02], [0, 0.78, 1.24]], [0.18, 0.15, 0.13], 7, W, 1, 0.75);
  b.hull([[1.12, 0.12, 0.12, 0.82], [1.28, 0.19, 0.165, 0.88], [1.46, 0.155, 0.125, 0.86], [1.6, 0.06, 0.06, 0.82]], 8, W, 1, 0.95, [IVORY, 0.3, 1]);
  for (const s of [1, -1]) b.gem(0.14 * s, 0.93, 1.42, 0.045, EYE, 0, 1.9);
  for (const s of [1, -1]) {
    leg(b, s, [[0.55, 0.52, 0.56], [0.72, 0.3, 0.66], [0.76, 0.12, 0.72], [0.77, 0.05, 0.84]], [0.2, 0.17, 0.16, 0.1], s > 0 ? 0 : 3.1, 0.5, 0.35, 0.75);
    leg(b, s, [[0.52, 0.5, -0.62], [0.68, 0.3, -0.7], [0.72, 0.12, -0.68], [0.73, 0.05, -0.56]], [0.2, 0.17, 0.15, 0.1], s > 0 ? 3.1 : 0, 0.5, 0.35, 0.75);
  }
  b.joint((p) => [[3, 0.8, Math.max(0, p[1] - 0.75), 0.16]]); // 뱀
  b.tube([[0, 0.45, -0.84], [0.1, 0.5, -1.2], [0.3, 0.74, -1.42], [0.24, 1.08, -1.42], [-0.02, 1.36, -1.28], [-0.12, 1.6, -1.05], [-0.04, 1.76, -0.82], [0, 1.78, -0.66]], [0.1, 0.115, 0.115, 0.11, 0.1, 0.09, 0.08, 0.075], 7, W, 0.6, 1.1, (i) => (i % 2 ? [W, 1, 0.55] : null));
  b.tube([[0, 1.78, -0.7], [0, 1.8, -0.56], [0, 1.78, -0.4], [0, 1.74, -0.26]], [0.075, 0.135, 0.1, 0], 7, W, 0.8, 1.15);
  for (const s of [1, -1]) { b.gem(0.08 * s, 1.84, -0.46, 0.032, EYE, 0, 1.9); b.spike([0, 1.74, -0.28], [0.05 * s, 1.72, -0.06], 0.013, RED, 0, 1.4); }
  b.joint(null); return b.done();
}
function dragonGeo() { // 물결치는 긴 몸, 사슴뿔, 긴 수염, 등지느러미. 몸 가운데 높이가 0
  const b = shape(), amp = (z) => 0.05 + 0.3 * smooth(0.55, -0.9, z), wave = (p) => [[4, 0, p[2], amp(p[2])]], hold = (z) => { const j = [[4, 0, z, amp(z)]]; return () => j; };
  const M = 24, T = Array.from({ length: M + 1 }, (_, i) => { const u = i / M, r = 0.255 * (u < 0.25 ? lerp(0.52, 1, smooth(0, 0.25, u)) : lerp(1, 0.06, Math.pow((u - 0.25) / 0.75, 1.4))); return [0.82 - u * 4, r, r, 0, i % 2 ? 0.72 : 1]; }).reverse();
  b.joint(wave); b.hull(T, 9, W, 1, 0.82, [IVORY, 0.25, 1]);
  for (let i = 1; i < M; i++) { const q = T[i], h = 0.1 + q[1] * 0.75; b.tri([0, q[1] * 0.85, q[0] + 0.1], [0, q[1] * 0.85, q[0] - 0.08], [0, q[1] + h, q[0] - 0.16], GOLD, 0.2, 1.15); } // 등지느러미
  for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; b.spike([0, 0, -3.02], [Math.cos(a) * 0.26, Math.sin(a) * 0.3, -3.62 - (i % 2) * 0.2], 0.07, i % 2 ? GOLD : EMBER, 0.3, 1.2); } // 꼬리 끝 갈기
  for (const z of [-0.28, -1.72]) { // 다리 두 쌍
    b.joint(hold(z)); const k = z < -1 ? 0.8 : 1;
    for (const s of [1, -1]) {
      b.tube([[0.14 * s * k, -0.06, z], [0.4 * s * k, -0.1, z - 0.14], [0.52 * s * k, -0.34, z + 0.02], [0.55 * s * k, -0.42, z + 0.16]], [0.12 * k, 0.095 * k, 0.06, 0.07], 6, W, 1, 0.8);
      for (const d of [-0.1, 0, 0.1]) b.spike([0.55 * s * k, -0.42, z + 0.14], [0.55 * s * k + d * 1.4, -0.52, z + 0.36], 0.036, IVORY, 0, 1.3);
    }
  }
  b.joint(hold(0.74));
  b.hull([[0.7, 0.14, 0.14, 0.01], [0.88, 0.23, 0.21, 0.05], [1.06, 0.21, 0.17, 0.06], [1.28, 0.125, 0.095, 0.02], [1.46, 0.145, 0.1, 0.035], [1.56, 0.075, 0.055, 0.02]], 9, W, 1, 1);
  b.hull([[0.9, 0.15, 0.05, -0.13], [1.18, 0.1, 0.04, -0.2], [1.4, 0.07, 0.03, -0.22]], 8, IVORY, 0.35, 1);
  b.four([0.11, -0.08, 0.96], [-0.11, -0.08, 0.96], [-0.07, -0.16, 1.4], [0.07, -0.16, 1.4], RED, 0, 1.2);
  for (const s of [1, -1]) {
    b.gem(0.145 * s, 0.15, 1.14, 0.055, EYE, 0, 1.9); b.tube([[0.07 * s, 0.17, 1.26], [0.17 * s, 0.25, 1.06], [0.27 * s, 0.32, 0.86]], [0.02, 0.042, 0], 4, GOLD, 0, 1.1); // 눈과 눈썹
    b.tube([[0.09 * s, 0.2, 0.94], [0.17 * s, 0.4, 0.76], [0.23 * s, 0.5, 0.48], [0.2 * s, 0.68, 0.2]], [0.06, 0.05, 0.038, 0], 5, IVORY, 0, 1.2); b.spike([0.2 * s, 0.45, 0.62], [0.36 * s, 0.68, 0.52], 0.036, IVORY, 0, 1.1); // 뿔
    b.tube([[0.1 * s, 0.02, 1.5], [0.34 * s, 0.12, 1.52], [0.56 * s, 0.08, 1.24], [0.64 * s, 0.14, 0.8], [0.54 * s, 0.24, 0.3]], [0.028, 0.026, 0.024, 0.02, 0], 4, GOLD, 0.15, 1.3); // 긴 수염
    b.spike([0.08 * s, -0.04, 1.44], [0.08 * s, -0.17, 1.45], 0.024, W, 0, 1.4); b.gem(0.05 * s, 0.12, 1.48, 0.035, W, 1, 1.4);
  }
  for (let i = 0; i < 9; i++) { const a = lerp(-0.4, Math.PI + 0.4, i / 8), c = Math.cos(a), s = Math.sin(a), k = i % 2 ? 1 : 1.25; b.tube([[c * 0.17, 0.03 + s * 0.16, 0.84], [c * 0.32, 0.04 + s * 0.29, 0.62], [c * 0.38 * k, 0.05 + s * 0.34 * k, 0.32 / k]], [0.07, 0.055, 0], 4, i % 2 ? GOLD : EMBER, 0.25, 1.1); } // 갈기
  b.joint(null); return b.done();
}
// ───────── 주먹, 결정, 화살, 꽃잎, 돌 ─────────
function fistGeo() { // 너비 1. 앞(+z)이 때리는 쪽, 위(+y)가 손등
  const b = shape();
  b.hull([[-0.5, 0.33, 0.24, 0, 0.8], [-0.32, 0.41, 0.28, 0, 0.9], [-0.05, 0.46, 0.29, 0.01], [0.16, 0.45, 0.27, 0], [0.3, 0.38, 0.2, 0, 0.5]], 14, W, 1, 0.62); // 손바닥과 손등. 어두워서 손가락 사이가 드러나요
  for (let i = 0; i < 4; i++) { // 손가락 넷. 손마디 셋이 도드라져요
    const x = -0.345 + i * 0.23, k = [0.94, 1.03, 1, 0.88][i], y = [-0.02, 0.02, 0.01, -0.03][i], z = [-0.01, 0.03, 0.02, -0.03][i];
    b.tube([[x * 0.86, 0.17 + y, -0.14], [x * 0.95, 0.2 + y, 0.08], [x, 0.225 + y, 0.27 + z], [x, 0.13 + y, 0.42 + z], [x, 0.0, 0.47 + z], [x, -0.13, 0.46 + z], [x, -0.235, 0.38 + z], [x * 0.98, -0.27, 0.2], [x * 0.96, -0.22, 0.04]], [0.05, 0.085, 0.142, 0.118, 0.106, 0.128, 0.122, 0.112, 0.07].map((r) => r * k), 9, W, 0.9, 1, (j) => (j === 1 || j === 2 ? [W, 0.62, 1.2] : j === 4 || j === 5 ? [W, 0.75, 1.1] : null));
  }
  b.tube([[-0.38, -0.02, -0.34], [-0.52, -0.06, -0.1], [-0.55, -0.14, 0.14], [-0.44, -0.2, 0.4], [-0.24, -0.17, 0.57], [-0.06, -0.12, 0.62]], [0.12, 0.14, 0.135, 0.13, 0.115, 0.07], 9, W, 0.85, 1.05, (j) => (j === 2 ? [W, 0.6, 1.2] : null)); // 엄지
  b.hull([[-1.45, 0.26, 0.24, 0, 0.35], [-1.05, 0.29, 0.26, 0, 0.6], [-0.7, 0.27, 0.225, 0, 0.8], [-0.5, 0.31, 0.24, 0]], 12, W, 1, 0.75); // 팔뚝
  for (const [z, r] of [[-0.62, 0.05], [-0.8, 0.04]]) { const row = Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * TAU; return [Math.cos(a) * 0.31, Math.sin(a) * 0.265, z]; }); b.tube(row, row.map(() => r), 5, GOLD, 0.1, 1.25); } // 금테 둘
  for (let i = 0; i < 4; i++) b.gem(-0.345 + i * 0.23, 0.375 - Math.abs(i - 1.4) * 0.018, 0.27, 0.045, GOLD, 0.1, 1.5); // 마디마다 박힌 쇠
  return b.done();
}
function iceGeo() { // 여섯 모 난 결정. 키 1, 끝이 뾰족해요
  const b = shape(), N = 6, at = (r, y, i, k = 0) => { const a = (i / N) * TAU; return [Math.cos(a) * r + k * 0.03, y, Math.sin(a) * r]; }, T = [0.05, 1, 0.02];
  for (let i = 0; i < N; i++) {
    const l = [1, 0.55, 0.8, 0.45, 0.95, 0.65][i], y0 = 0.66 + (i % 2) * 0.08, y1 = 0.66 + ((i + 1) % 2) * 0.08;
    b.four(at(0.15, -0.12, i), at(0.15, -0.12, i + 1), at(0.21, y1, i + 1, 1), at(0.21, y0, i, 1), W, 0.95, [l * 0.35, l * 0.35, l, l]); b.tri(at(0.21, y0, i, 1), at(0.21, y1, i + 1, 1), T, W, 0.45, [l * 1.1, l * 1.1, 1.5]);
  }
  return b.done();
}
function arrowGeo() { // 촉 끝이 원점, 뒤(-z)로 길이 1
  const b = shape(), S = [[0.075, 0, -0.2], [0, 0.03, -0.2], [-0.075, 0, -0.2], [0, -0.03, -0.2]];
  for (let i = 0; i < 4; i++) { const p = S[i], q = S[(i + 1) % 4]; b.tri(p, q, [0, 0, 0], W, 0.35, i % 2 ? 1.1 : 1.5); b.tri(p, q, [0, 0, -0.13], W, 0.9, 0.8); }
  for (const s of [1, -1]) b.tri([0.075 * s, 0, -0.2], [0.02 * s, 0, -0.16], [0.1 * s, 0, -0.3], W, 0.4, 1.3); // 미늘
  b.tube([[0, 0, -0.14], [0, 0, -0.5], [0, 0, -0.98]], [0.02, 0.018, 0.02], 5, W, 0.8, 1.1);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + Math.PI / 2, c = Math.cos(a), s = Math.sin(a), at = (r, z) => [c * r, s * r, z]; b.four(at(0.015, -0.7), at(0.095, -0.82), at(0.1, -1.04), at(0.015, -0.95), i ? W : GOLD, i ? 1 : 0.2, [0.9, 1.3, 1.3, 0.9]); } // 깃
  return b.done();
}
function petalGeo() { // 끝이 갈라진 꽃잎. 길이 1
  const b = shape(), A = [0, 0, -0.5], M = [0, -0.05, 0.05], N = [0, 0, 0.36];
  for (const s of [-1, 1]) { const a = [0.27 * s, 0.06, -0.12], c = [0.36 * s, 0.1, 0.16], d = [0.17 * s, 0.07, 0.5], l = s > 0 ? 1.15 : 0.9; b.tri(A, M, a, W, 0.9, l * 0.8); b.tri(M, c, a, W, 0.8, l); b.tri(M, N, c, W, 0.8, l); b.tri(N, d, c, W, 0.7, l * 1.15); }
  return b.done();
}
function stoneGeo() {
  const b = shape(), M = [[1, 0.1, 0.2], [0.2, -0.1, 0.9], [-0.9, 0.15, 0.4], [-0.5, -0.1, -0.8], [0.5, 0.1, -0.7]];
  for (let i = 0; i < 5; i++) { const p = M[i], q = M[(i + 1) % 5]; b.tri(p, q, [0.1, 0.7, 0], '#a08a68', 0.12, i % 2 ? 1 : 0.8); b.tri(p, q, [0, -0.6, 0.1], '#5d4c38', 0.2, 1); }
  return b.done();
}
function stripGeo(n) { // 바람 띠의 바탕. x는 꼬리에서 머리(0~1), y는 너비(-1~1). 휘는 것은 셰이더가 해요
  const p = [], ix = [];
  for (let i = 0; i <= n; i++) { for (const v of [-1, 0, 1]) p.push(i / n, v, 0); if (i < n) for (let j = 0; j < 2; j++) { const a = i * 3 + j; ix.push(a, a + 3, a + 1, a + 1, a + 3, a + 4); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g;
}

// ───────── 바닥 문양 ─────────
// 한 장에 여섯 칸(가로 셋, 세로 둘): 0 부적, 1 꽃, 2 눈꽃, 3 과녁, 4 갈라진 땅. 흰 획의 짙기만 써요
const CELL = { charm: 0, flower: 1, frost: 2, aim: 3, quake: 4 };
function sealTex(size) {
  return canvasTex(size * 3, size * 2, (g, w, h) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.lineCap = g.lineJoin = 'round'; g.strokeStyle = g.fillStyle = '#fff';
    const draw = [charm, flower, frost, aim, quake];
    for (let i = 0; i < draw.length; i++) {
      g.save(); g.translate((i % 3 + 0.5) * size, (Math.floor(i / 3) + 0.5) * size); g.scale(size * 0.48, size * 0.48); draw[i](g); g.restore();
    }
  }, { data: true });
}
function ink(g, lw, path, fill = false) { // 같은 길을 넓고 옅게, 좁고 짙게 겹쳐 그어서 빛이 번진 획처럼 보여요
  g.beginPath(); path(g);
  g.globalAlpha = 0.16; g.lineWidth = lw * 3.6; g.stroke(); g.globalAlpha = 0.3; g.lineWidth = lw * 2; g.stroke();
  g.globalAlpha = 1; if (fill) g.fill(); g.lineWidth = lw; g.stroke();
}
const round = (r) => (g) => { g.moveTo(r, 0); g.arc(0, 0, r, 0, TAU); };
const poly = (n, r, a0) => (g) => { for (let i = 0; i <= n; i++) { const a = a0 + (i / n) * TAU; if (i) g.lineTo(Math.cos(a) * r, Math.sin(a) * r); else g.moveTo(Math.cos(a) * r, Math.sin(a) * r); } };
const line = (...p) => (g) => { g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); };
function around(g, n, f, a0 = 0) { for (let i = 0; i < n; i++) { g.save(); g.rotate(a0 + (i / n) * TAU); f(i); g.restore(); } }
function charm(g) { // 부적: 여덟 괘, 겹친 네모 둘, 가운데에 휘갈긴 붓 자국
  ink(g, 0.026, round(0.95)); ink(g, 0.012, round(0.9));
  const BITS = [7, 3, 5, 1, 0, 4, 2, 6]; // 획이 이어졌는지 끊겼는지
  around(g, 8, (i) => { for (let k = 0; k < 3; k++) { const y = -0.845 + k * 0.04; if ((BITS[i] >> k) & 1) ink(g, 0.02, line(-0.13, y, 0.13, y)); else { ink(g, 0.02, line(-0.13, y, -0.03, y)); ink(g, 0.02, line(0.03, y, 0.13, y)); } } });
  ink(g, 0.02, poly(4, 0.68, 0)); ink(g, 0.02, poly(4, 0.68, Math.PI / 4)); ink(g, 0.018, round(0.46));
  ink(g, 0.034, line(-0.2, -0.3, 0.2, -0.3)); ink(g, 0.034, (c) => { c.moveTo(0, -0.38); c.lineTo(0, -0.12); c.bezierCurveTo(-0.3, -0.1, -0.3, 0.06, 0, 0.04); c.bezierCurveTo(0.3, 0.02, 0.3, 0.2, 0, 0.18); c.lineTo(0, 0.4); });
  ink(g, 0.026, line(-0.24, -0.18, -0.2, -0.06)); ink(g, 0.026, line(0.24, -0.18, 0.2, -0.06)); ink(g, 0.026, line(-0.17, 0.3, 0, 0.24, 0.17, 0.3));
  for (const x of [-0.13, 0.13]) ink(g, 0.02, round2(x, -0.21, 0.02), true);
}
const round2 = (x, y, r) => (g) => { g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU); };
const petal = (r0, r1, w) => (g) => { g.moveTo(0, -r0); g.bezierCurveTo(-w, -lerp(r0, r1, 0.35), -w * 0.9, -lerp(r0, r1, 0.85), 0, -r1); g.bezierCurveTo(w * 0.9, -lerp(r0, r1, 0.85), w, -lerp(r0, r1, 0.35), 0, -r0); };
function flower(g) { // 꽃: 다섯 잎이 두 겹, 테두리에 작은 꽃잎
  ink(g, 0.024, round(0.95));
  around(g, 20, (i) => { if (i % 2) ink(g, 0.014, round2(0, -0.83, 0.018), true); else ink(g, 0.016, petal(0.75, 0.92, 0.07)); });
  around(g, 5, () => { ink(g, 0.018, petal(0.2, 0.7, 0.3)); g.globalAlpha = 0.12; g.beginPath(); petal(0.2, 0.7, 0.3)(g); g.fill(); g.globalAlpha = 1; }, Math.PI / 5);
  around(g, 5, () => { ink(g, 0.028, petal(0.1, 0.62, 0.32)); ink(g, 0.012, line(0, -0.2, 0, -0.5)); ink(g, 0.012, line(0, -0.24, -0.08, -0.42)); ink(g, 0.012, line(0, -0.24, 0.08, -0.42)); });
  around(g, 10, () => { ink(g, 0.012, line(0, -0.08, 0, -0.2)); ink(g, 0.012, round2(0, -0.22, 0.014), true); }, 0.3); ink(g, 0.02, round(0.07), true);
}
function frost(g) { // 눈꽃: 여섯 갈래 결정
  ink(g, 0.022, round(0.95)); around(g, 12, (i) => { if (i % 2) ink(g, 0.014, line(0, -0.78, 0, -0.9)); else ink(g, 0.016, line(0, -0.76, 0.045, -0.83, 0, -0.91, -0.045, -0.83, 0, -0.76)); });
  around(g, 6, () => {
    ink(g, 0.032, line(0, 0, 0, -0.68)); for (const [y, l] of [[0.24, 0.13], [0.4, 0.19], [0.55, 0.12]]) for (const s of [1, -1]) ink(g, 0.022, line(0, -y, s * l * 0.86, -y - l * 0.62));
    ink(g, 0.018, line(0, -0.62, 0.05, -0.67, 0, -0.73, -0.05, -0.67, 0, -0.62), true);
  });
  ink(g, 0.022, poly(6, 0.2, Math.PI / 6)); ink(g, 0.014, poly(6, 0.33, 0)); around(g, 6, () => ink(g, 0.014, line(0, -0.42, 0.05, -0.5, 0, -0.58, -0.05, -0.5, 0, -0.42)), Math.PI / 6);
}
function aim(g) { // 과녁: 겹고리, 눈금, 안으로 모이는 화살촉 넷
  ink(g, 0.036, round(0.94)); ink(g, 0.022, round(0.5)); ink(g, 0.03, round(0.22)); ink(g, 0.02, round(0.05), true);
  around(g, 48, (i) => ink(g, i % 4 ? 0.01 : 0.02, line(0, -0.89, 0, i % 4 ? -0.84 : -0.78)));
  around(g, 4, () => { ink(g, 0.02, line(-0.075, -0.68, 0, -0.55, 0.075, -0.68, 0, -0.64, -0.075, -0.68), true); ink(g, 0.024, line(0, -0.44, 0, -0.28)); });
  around(g, 4, () => ink(g, 0.03, (c) => { c.arc(0, 0, 0.36, -Math.PI / 2 - 0.42, -Math.PI / 2 + 0.42); }), Math.PI / 4);
}
function quake(g) { // 갈라진 땅: 가운데서 뻗은 금과 곁가지, 둘레를 잇는 금
  const crack = (x, y, a, len, w, deep) => {
    const n = 6; for (let i = 0; i < n; i++) {
      const b = a + rnd(-0.55, 0.55), l = (len / n) * rnd(0.75, 1.25), X = x + Math.cos(b) * l, Y = y + Math.sin(b) * l, t = w * (1 - i / n) + 0.006; if (Math.hypot(X, Y) > 0.95) break;
      ink(g, t, line(x, y, X, Y)); if (deep && i > 0 && i < 5 && Math.random() < 0.62) crack(X, Y, b + (Math.random() < 0.5 ? 1 : -1) * rnd(0.6, 1.1), len * 0.36, w * 0.5, false); x = X; y = Y;
    }
  };
  for (let i = 0; i < 9; i++) crack(0, 0, ((i + rnd(-0.25, 0.25)) / 9) * TAU, rnd(0.8, 1.05), 0.062, true);
  for (const r of [0.3, 0.58]) for (let i = 0; i < 9; i++) { const a = ((i + rnd(0.3)) / 9) * TAU, b = a + rnd(0.3, 0.6), q = r * rnd(0.85, 1.15); ink(g, 0.016, line(Math.cos(a) * r, Math.sin(a) * r, Math.cos((a + b) / 2) * q, Math.sin((a + b) / 2) * q, Math.cos(b) * r, Math.sin(b) * r)); }
  ink(g, 0.05, poly(7, 0.07, 0.4), true);
}

// ───────── 셰이더 ─────────
// 빛으로 빚은 몸. aW: 걸음(각), 흩어진 정도(0~1), 다리를 젓는 크기, 밝기
const SOUL_V = `
attribute vec4 aC;
attribute vec4 aJ;
attribute vec4 aK;
attribute vec4 aW;
varying vec3 vN;
varying vec3 vC;
varying vec3 vT;
varying vec3 vP;
varying vec3 vS;
varying vec2 vD;
vec3 rich(vec3 c) { return max(vec3(0.0), mix(vec3(dot(c, vec3(0.3, 0.59, 0.11))), c, 1.5)); }
vec2 turn(vec2 q, float a) { float c = cos(a); float s = sin(a); return vec2(q.x * c - q.y * s, q.x * s + q.y * c); }
void main() {
  vec3 p = position;
  vec3 n = normal;
  float ph = aW.x;
  if (aJ.x > 3.5) {
    p.x += sin(ph + aJ.z * 2.1) * aJ.w;
    p.y += sin(ph * 0.7 + aJ.z * 1.6 + 1.0) * aJ.w * 0.55;
  } else if (aJ.x > 2.5) {
    p.x += sin(ph * 0.5 + aJ.y - aJ.z * 2.6) * aJ.w * aJ.z;
    p.y += cos(ph * 0.5 + aJ.y - aJ.z * 2.0) * aJ.w * 0.6 * aJ.z;
  } else if (aJ.x > 1.5) {
    float sd = aJ.y;
    if (abs(p.x) > aK.x) {
      float o = sd * (sin(ph - 1.0) * 0.55 - 0.05);
      vec2 e = vec2(aK.x * sd, aK.y);
      p.xy = e + turn(p.xy - e, o);
      n.xy = turn(n.xy, o);
    }
    float a = sd * (sin(ph) * 0.62 + 0.14);
    vec2 h = vec2(aJ.z * sd, aJ.w);
    p.xy = h + turn(p.xy - h, a);
    n.xy = turn(n.xy, a);
  } else if (aJ.x > 0.5) {
    float f = aW.z * aK.w * max(0.0, -cos(ph + aJ.y)) * (1.0 - smoothstep(aK.x - 0.07, aK.x + 0.07, p.y));
    p.yz = aK.xy + turn(p.yz - aK.xy, f);
    n.yz = turn(n.yz, f);
    float a = aW.z * aK.z * sin(ph + aJ.y);
    p.yz = aJ.zw + turn(p.yz - aJ.zw, a);
    n.yz = turn(n.yz, a);
  }
  mat3 m = mat3(instanceMatrix);
  vN = m * (n / max(vec3(dot(m[0], m[0]), dot(m[1], m[1]), dot(m[2], m[2])), vec3(1e-8)));
  vT = rich(instanceColor);
  vC = aC.rgb * mix(vec3(1.0), vT, aC.a);
  vS = position;
  vD = aW.yw;
  vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.0);
  vP = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;
// 밤에는 테가 하얗게 빛나고, 눈밭처럼 밝은 땅에서는 몸이 짙어져서 윤곽이 드러나요
const SOUL_F = `
uniform float uT;
uniform float uDay;
varying vec3 vN;
varying vec3 vC;
varying vec3 vT;
varying vec3 vP;
varying vec3 vS;
varying vec2 vD;
void main() {
  float k = 0.5 + 0.25 * sin(vS.x * 13.0 + vS.y * 7.0 + sin(vS.z * 9.0) * 2.0) + 0.25 * sin(vS.y * 17.0 - vS.z * 11.0 + sin(vS.x * 8.0) * 2.0);
  float cut = k - (vD.x * 1.12 - 0.06);
  if (cut < 0.0) discard;
  vec3 n = normalize(vN + vec3(0.0, 1e-6, 0.0));
  if (!gl_FrontFacing) n = -n;
  vec3 v = normalize(cameraPosition - vP);
  float d = smoothstep(-0.5, 0.8, dot(n, normalize(vec3(-0.45, 0.8, 0.5))));
  float rim = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 2.1);
  vec3 edge = mix(mix(vT, vec3(1.0), 0.45), vT * 0.95, uDay * 0.55);
  float flow = pow(0.5 + 0.5 * sin(vS.z * 6.0 + vS.y * 5.0 - uT * 9.0), 7.0);
  vec3 c = vC * mix(0.46, 1.08, d) * mix(1.0, 0.86, uDay);
  c += edge * rim * mix(1.05, 0.6, uDay) + vT * flow * 0.26;
  c += edge * (1.0 - smoothstep(0.0, 0.14, cut)) * smoothstep(0.0, 0.08, vD.x) * 1.6;
  gl_FragColor = vec4(c * vD.y, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;
// 바람 띠. aX.x가 종류예요
// 0 결: aW 머리(0~1), 꼬리 길이, 반너비(m), 짙기. aX 휘는 폭(m), 뜨는 높이(m), 끝의 높이 차(m)
// 1 앞머리: aW.w 짙기. aX 반각, 두께, 들린 높이
// 2 회오리 띠: aW 밑 높이(0~1), 반너비, 무늬, 짙기. aX 시작 각, 감는 각, 감으며 오르는 높이
const WIND_V = `
attribute vec4 aW;
attribute vec4 aX;
uniform float uT;
varying vec3 vC;
varying vec4 vQ;
varying float vM;
vec3 path(float s) {
  float b = aX.y;
  return vec3(b * s * s + 0.2 * sin(s * 7.0 + b * 9.0) * s * min(1.0, abs(b) * 4.0), aX.w * s + aX.z * 4.0 * s * (1.0 - s), s);
}
void main() {
  float u = position.x;
  float v = position.y;
  mat4 m = viewMatrix * modelMatrix * instanceMatrix;
  vec4 mv;
  if (aX.x < 0.5) {
    float s = max(0.0, aW.x - aW.y * (1.0 - u));
    vec3 a = (m * vec4(path(s), 1.0)).xyz;
    vec3 b = (m * vec4(path(s + 0.02), 1.0)).xyz;
    vec3 e = cross(b - a, a);
    e /= max(length(e), 1e-5);
    mv = vec4(a + e * (v * aW.z * mix(0.12, 1.0, u) * (1.0 - 0.9 * smoothstep(0.82, 1.0, u))), 1.0);
  } else if (aX.x < 1.5) {
    float a = (u * 2.0 - 1.0) * aX.y;
    float o = 0.5 + 0.5 * v;
    float r = 1.0 - aX.z * (1.0 - o) * max(0.05, cos((u * 2.0 - 1.0) * 1.5));
    mv = m * vec4(sin(a) * r, aX.w * o * o, cos(a) * r, 1.0);
  } else {
    float h = clamp(aW.x + aX.w * u + v * aW.y, 0.0, 1.1);
    float a = aX.y + aX.z * u;
    float r = mix(0.2, 1.0, pow(h, 1.2));
    mv = m * vec4(sin(a) * r + sin(h * 4.0 + uT * 5.0) * 0.13 * h, h, cos(a) * r + cos(h * 3.4 + uT * 4.3) * 0.13 * h, 1.0);
  }
  vC = instanceColor;
  vQ = vec4(u, v, aW.w, aW.z);
  vM = aX.x;
  gl_Position = projectionMatrix * mv;
}
`;
const WIND_F = `
${DEEP}
varying vec3 vC;
varying vec4 vQ;
varying float vM;
void main() {
  float u = vQ.x;
  float v = vQ.y;
  float a;
  float hot;
  if (vM < 0.5) {
    float w = max(0.0, 1.0 - abs(v));
    a = w * (1.6 - 0.6 * w) * pow(max(u, 0.0), 1.2) * (1.0 - smoothstep(0.94, 1.0, u));
    hot = smoothstep(0.5, 1.0, w) * u;
  } else if (vM < 1.5) {
    float e = abs(u * 2.0 - 1.0);
    a = pow(max(0.0, v * 0.5 + 0.5), 1.8) * (1.0 - smoothstep(0.86, 1.0, v)) * (1.0 - e * e * e);
    a *= 0.62 + 0.38 * sin(u * 34.0 + v * 5.0);
    hot = smoothstep(0.35, 0.8, v) * 0.8;
  } else {
    a = smoothstep(-1.0, -0.55, v) * (1.0 - smoothstep(0.0, 1.0, v)) * pow(max(0.0, sin(3.14159 * u)), 0.6);
    a *= 0.66 + 0.34 * sin(v * 8.0 + u * 11.0 + vQ.w);
    hot = (1.0 - smoothstep(0.0, 0.45, abs(v + 0.4))) * u * 0.9;
  }
  vec3 c = mix(vC, vec3(1.0, 0.98, 0.94), clamp(hot, 0.0, 1.0) * 0.6 * (1.0 - 0.75 * uDay));
  gl_FragColor = vec4(deep(c), clamp(a * vQ.z, 0.0, 1.0));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb *= gl_FragColor.a * (1.0 - 0.22 * uDay);
  gl_FragColor.a *= 1.0 - 0.6 * (1.0 - 0.8 * uDay);
}
`;
// 바닥 문양. aW: 칸, 짙기, 돌린 각, 나이(0~1)
const SEAL_V = `
attribute vec4 aW;
varying vec2 vQ;
varying vec3 vC;
varying vec4 vK;
void main() {
  vec4 mv = viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0);
  vQ = position.xz;
  vC = instanceColor;
  vK = aW;
  vec4 c = projectionMatrix * mv;
  vec4 d = projectionMatrix * vec4(mv.xy, mv.z + 0.25, 1.0);
  c.z = d.z / d.w * c.w;
  gl_Position = c;
}
`;
const SEAL_F = `
${DEEP}
uniform sampler2D uTex;
varying vec2 vQ;
varying vec3 vC;
varying vec4 vK;
void main() {
  float d = length(vQ);
  bool land = vK.x > 3.5;
  float g = land ? 0.0 : (d > 0.735 ? vK.z : -vK.z * 0.6);
  float cs = cos(g);
  float sn = sin(g);
  vec2 q = vec2(vQ.x * cs - vQ.y * sn, vQ.x * sn + vQ.y * cs) * 0.48 + 0.5;
  float r = texture2D(uTex, (vec2(mod(vK.x, 3.0), 1.0 - floor(vK.x / 3.0 + 0.01)) + clamp(q, 0.01, 0.99)) / vec2(3.0, 2.0)).r;
  if (d > 1.0) discard;
  float young = 1.0 - vK.w;
  vec3 c;
  float a;
  float add;
  float under;
  if (land) {
    float fire = smoothstep(0.5, 0.95, r) * young;
    c = mix(vec3(0.014, 0.009, 0.008), vC * 1.7 + 0.12, fire);
    a = clamp(r * 1.25, 0.0, 1.0);
    add = 0.45 * fire * (1.0 - uDay);
    under = 0.34 * (1.0 - smoothstep(0.2, 0.95, d));
  } else {
    float rim = 1.0 - smoothstep(0.006, 0.02, abs(d - 0.735));
    a = clamp(max(r, rim), 0.0, 1.0);
    a = a + (1.0 - a) * (0.1 + 0.16 * (1.0 - d) + 0.3 * young * young * (1.0 - d));
    c = deep(mix(vC, vec3(1.0), 0.35 * r * (1.0 - uDay)) * (1.0 + 0.5 * young * (1.0 - uDay)));
    add = 0.65 * (1.0 - 0.85 * uDay);
    under = uDay * 0.5 * (1.0 - smoothstep(0.8, 1.0, d));
  }
  a *= vK.y;
  under *= vK.y * (1.0 - a);
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * a + vec3(0.09, 0.1, 0.17) * under, a * (1.0 - add) + under);
}
`;

// 영물마다: 한 걸음에 가는 거리, 나는지, 크기, 눈 자리[옆, 위, 앞], 몸 가운데 높이
const KIN = {
  tiger: { make: tigerGeo, stride: 2.5, fly: false, big: 0.95, eye: [0.13, 1.14, 1.24], mid: 0.8 },
  wolf: { make: wolfGeo, stride: 2.4, fly: false, big: 0.95, eye: [0.105, 1.14, 1.16], mid: 0.8 },
  turtle: { make: turtleGeo, stride: 1.5, fly: false, big: 0.95, eye: [0.14, 0.93, 1.43], mid: 0.7 },
  bird: { make: birdGeo, stride: 3, fly: true, big: 0.95, eye: [0.085, 0.43, 0.72], mid: 0.1, high: 1.35 },
  dragon: { make: dragonGeo, stride: 3, fly: true, big: 1.1, eye: [0.145, 0.15, 1.15], mid: 0, high: 1.05 },
};
const TURN = TAU * 20; // 걸음 각을 이만큼마다 되감아요. 셰이더의 느린 물결(0.5, 0.7배)도 여기서 딱 이어져요

export function makeWay(K) {
  const { cam, at, colorOf, floorAt, reach, glow, halo, puff, mote, gust, swarm, show, few, again, flowOf, hue, upload, ring, impact, dust, star, uDay } = K;
  const low = view.low, half = (n) => (low ? Math.ceil(n / 2) : n), noop = () => {};
  const _q = new THREE.Quaternion(), _t = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _m = new THREE.Matrix4(), _p = V(), _s = V(), _x = V(), _y = V(), _z = V(), _u = V(), _g = V(), UP = V(0, 1, 0);
  const uT = { value: 0 }, SOIL = colorOf('#b9a98a'), WARM = colorOf('#fff0c0'), PALE = colorOf('#ffffff');

  // ───────── 찍는 묶음 ─────────
  // 한 프레임 동안 lay로 차례차례 놓고, update 끝에서 한꺼번에 올려요. aW(와 aX)는 하나마다 따로 주는 숫자 넷이에요
  const ALL = [];
  const soul = new THREE.ShaderMaterial({ vertexShader: SOUL_V, fragmentShader: SOUL_F, uniforms: { uT, uDay }, side: THREE.DoubleSide, toneMapped: false, fog: false });
  const thinMat = (vertexShader, fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms, transparent: true, depthWrite: false, premultipliedAlpha: true, side: THREE.DoubleSide, forceSinglePass: true, toneMapped: false, fog: false });
  function kit(geo, mat, cap, order = 0, two = false) {
    const own = (name) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(name, a); return a; };
    const k = { cap, n: 0, a: own('aW'), b: two ? own('aX') : null, m: null };
    k.m = swarm(geo, mat, cap); k.m.renderOrder = order; ALL.push(k); return k;
  }
  function lay(k, x, y, z, sx, sy, sz, c, a0 = 0, a1 = 0, a2 = 0, a3 = 1) { // 돌림은 _q에 넣어 두고 불러요
    if (k.n >= k.cap) return -1; const i = k.n++, a = k.m.instanceColor.array, w = k.a.array, o = i * 4;
    _m.compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz)).toArray(k.m.instanceMatrix.array, i * 16);
    a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; w[o] = a0; w[o + 1] = a1; w[o + 2] = a2; w[o + 3] = a3; return o;
  }
  const GALE = low ? 6 : 12, TWIST = low ? 4 : 8, ARROW = low ? 24 : 48, FIST = low ? 8 : 16, ICE = low ? 7 : 14, BEAST = low ? 7 : 14, PET = low ? 5 : 6, SEAL = low ? 6 : 12;
  const LINE = half(9), BELT = half(8), SHARD = half(10), FOIL = half(14), WISP = half(9), LEAF = low ? 70 : 170;
  const windK = kit(stripGeo(low ? 12 : 18), thinMat(WIND_V, WIND_F, { uT, uDay }), GALE * (LINE + 2) + TWIST * BELT + ARROW, 12, true);
  const flat = new THREE.BufferGeometry(); flat.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, -1, 0, 1, 1, 0, 1, 1, 0, -1], 3)); flat.setIndex([0, 1, 2, 0, 2, 3]);
  const sealK = kit(flat, thinMat(SEAL_V, SEAL_F, { uDay, uTex: { value: sealTex(low ? 256 : 384) } }), SEAL + ICE + FIST, 9);
  const arrowK = kit(arrowGeo(), soul, ARROW), fistK = kit(fistGeo(), soul, FIST), iceK = kit(iceGeo(), soul, ICE * SHARD * 2), petalK = kit(petalGeo(), soul, LEAF), stoneK = kit(stoneGeo(), soul, low ? 20 : 48);
  const kin = {}; for (const id in KIN) kin[id] = kit(KIN[id].make(), soul, BEAST + PET);

  // 띠 하나 놓기. 돌림은 _q에
  function blow(x, y, z, sx, sy, sz, c, w0, w1, w2, w3, kind, x1, x2, x3) {
    if (!(w3 > 0.004)) return; const o = lay(windK, x, y, z, sx, sy, sz, c, w0, w1, w2, w3); if (o < 0) return;
    const b = windK.b.array; b[o] = kind; b[o + 1] = x1; b[o + 2] = x2; b[o + 3] = x3;
  }
  function stamp(cell, x, y, z, r, c, a, ang, age) { if (!(a > 0.004)) return; _q.identity(); lay(sealK, x, y + 0.035, z, r, 1, r, c, cell, a, ang, age); }
  // 앞(+z)을 f로, 위(+y)를 u 쪽으로 돌려요. _x, _y, _z에 세 축이 남아요
  function basis(fx, fy, fz, ux, uy, uz) {
    _z.set(fx, fy, fz); if (_z.lengthSq() < 1e-8) _z.set(0, 0, 1); _z.normalize(); _x.crossVectors(_u.set(ux, uy, uz), _z); if (_x.lengthSq() < 1e-6) _x.set(1, 0, 0); _x.normalize(); _y.crossVectors(_z, _x);
    _q.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
  }
  const camYaw = () => { const e = cam.matrixWorld.elements; return Math.atan2(-e[2], e[0]); }; // 화면을 바라보는 각
  function flake(x, y, z, s, c, seed, t) { // 팔랑이는 꽃잎 하나
    _q.setFromEuler(_e.set(t * (4 + 4 * hue(seed)) + seed, seed * 2.1 + t * 2, t * (3 + 4 * hue(seed + 1)), 'YXZ')); lay(petalK, x, y, z, s, s, s, c, 0, 0, 0, 1.05 + 0.2 * hue(seed + 2));
  }

  // ───────── 바람결: 휘어진 줄기 여럿이 부채꼴로 번져요 ─────────
  const GA = few(GALE, () => ({ yaw: 0, long: 5, wide: 3.2, petal: false, fl: 0 }));
  function gale(p, yaw, o) {
    const { long = 5, wide = 3.2, secs = 0.45, color = '#ffc4dc', petal = false } = o || {}, e = again(GA, p, secs, color); if (!e) return;
    e.yaw = yaw || 0; e.long = Math.max(0.3, long); e.wide = wide; e.petal = !!petal; e.fl = floorAt(e.x, e.z); e.y = Math.max(e.y, e.fl + 0.7);
    const sx = Math.sin(e.yaw), cz = Math.cos(e.yaw); gust(e.x + sx * long * 0.5, e.y, e.z + cz * long * 0.5, long * 0.6, 5);
    for (let i = half(5); i > 0; i--) { const f = rnd(-0.5, 0.5) * (wide / e.long), v = rnd(3, 6.5); puff(e.x + sx * 0.5, e.fl + 0.15, e.z + cz * 0.5, (sx + cz * f) * v, rnd(0.2, 0.8), (cz - sx * f) * v, 0.18, 0.55, rnd(0.4, 0.65), SOIL, 0.4, 2.6); }
  }
  function moveGales(dt) {
    for (let q = 0; q < GA.length; q++) {
      const e = GA[q]; if (!e.on) continue; const k = flowOf(e, dt); if (k < 0) continue;
      const fade = Math.min(1, k * 9) * (1 - smooth(0.58, 1, k)), sp = Math.atan2(e.wide * 0.5, e.long), big = 1 + (reach(_g.set(e.x, e.y, e.z)) - 1) * 0.3;
      for (let i = 0; i < LINE; i++) {
        const h1 = hue(i * 3 + q * 5), h2 = hue(i * 3 + 1 + q * 5), h3 = hue(i * 3 + 2 + q * 5), f = clamp(((i + 0.5) / LINE) * 2 - 1 + (h1 - 0.5) * 0.2, -1, 1), go = clamp((k * 1.35 - h2 * 0.24) / 0.95, 0, 1), head = ease.out2(go) * (0.84 + 0.22 * h3);
        _q.setFromEuler(_e.set(0, e.yaw + f * sp * 0.92, 0, 'YXZ'));
        blow(e.x, lerp(e.y - 0.4, e.y + 0.65, h3), e.z, 1, 1, e.long, i % 3 === 2 ? PALE : e.c, head, 0.42 + 0.3 * h1, (0.09 + 0.13 * h2) * big, fade * (i % 3 === 2 ? 0.6 : 1), 0, f * e.wide * 0.16 + (h1 - 0.5) * 1.1, 0.12 + 0.3 * h2, (h1 - 0.35) * 0.5);
      }
      const front = ease.out2(clamp(k * 1.25, 0, 1)); _q.setFromEuler(_e.set(0, e.yaw, 0, 'YXZ')); // 부채꼴 앞머리. 땅을 쓸며 나가요
      for (let j = 0; j < (low ? 1 : 2); j++) { const R = e.long * front * (1 - j * 0.24); if (R > 0.2) blow(e.x, e.fl + 0.14 + j * 0.45, e.z, R, 1, R, e.c, 0, 0, 0, fade * (0.85 - j * 0.3), 1, sp * 1.05, 0.34, 0.55); }
      const gx = Math.sin(e.yaw) * e.long * front * 0.8, gz = Math.cos(e.yaw) * e.long * front * 0.8; halo(e.x + gx, e.fl + 0.03, e.z + gz, Math.max(0.5, e.wide * 0.5 * front), 0, 0, 1, e.c, 0.4 * fade, 0.1, 0.6, 1, 0.1);
      if (e.petal) for (let i = half(8); i > 0; i--) { // 바람에 실린 꽃잎
        const h1 = hue(i * 5 + q), h2 = hue(i * 5 + 1 + q), f = (h1 * 2 - 1) * sp * 0.9, d = e.long * ease.out2(clamp(k * 1.2 - h2 * 0.2, 0, 1)) * (0.65 + 0.4 * h2), a = e.yaw + f + Math.sin(k * 7 + i) * 0.1;
        flake(e.x + Math.sin(a) * d, e.y + (h2 - 0.4) * 0.9 + Math.sin(k * 6 + i * 2) * 0.22, e.z + Math.cos(a) * d, 0.24 * big * Math.min(1, k * 8) * (1 - smooth(0.75, 1, k)), e.c, i + q * 9, e.t * 2);
      }
    }
  }

  // ───────── 회오리: 띠가 겹쳐 돌며 위로 넓어져요 ─────────
  const TW = few(TWIST, () => ({ b: V(), walk: false, h: 4, petal: false, tick: 0 }));
  function twister(p, o) {
    const { r = 1.5, h = 4, secs = 2, color = '#ffd0e4', to = null, petal = false } = o || {}, e = again(TW, p, secs, color); if (!e) return;
    e.r = r; e.h = h; e.petal = !!petal; e.tick = 0; e.walk = !!(to && at(to, e.b)); e.y = floorAt(e.x, e.z);
    gust(e.x, e.y + h * 0.3, e.z, r * 1.8, 5); dust(e, { n: 8, size: clamp(r * 0.8, 0.8, 1.8) });
  }
  function moveTwisters(dt) {
    for (let q = 0; q < TW.length; q++) {
      const e = TW[q]; if (!e.on) continue; const k = flowOf(e, dt); if (k < 0) continue;
      const t = e.t, x = e.walk ? lerp(e.x, e.b.x, k) : e.x, z = e.walk ? lerp(e.z, e.b.z, k) : e.z, fl = floorAt(x, z), up = ease.out3(clamp(t / 0.28, 0, 1)), out = smooth(0, Math.min(0.35, e.life * 0.4), e.life - t), S = e.r * (0.5 + 0.5 * up) * (1.25 - 0.25 * out), H = e.h * up;
      _q.identity();
      for (let i = 0; i < BELT; i++) { // 아래는 빠르고 좁게, 위는 느리고 넓게
        const u = i / BELT, h1 = hue(i * 2 + q * 11), h2 = hue(i * 2 + 1 + q * 11), inner = i % 4 === 3, w = 0.055 + 0.07 * u + 0.03 * h1;
        blow(x, fl + 0.02, z, S * (inner ? 0.72 : 1), H, S * (inner ? 0.72 : 1), inner ? PALE : e.c, 0.03 + u * 0.8 + 0.03 * Math.sin(t * 3 + i), w, i * 1.7, out * up * (inner ? 0.55 : 0.95), 2, e.seed + i * 2.4 + t * (15 - 6 * u) * (0.9 + 0.2 * h2), 3 + 1.9 * h1, 0.1 + 0.1 * h2);
      }
      halo(x, fl + 0.035, z, S * 0.95, 0.15, (t * 2.4) % 1, 1, e.c, 0.75 * out, 0.14, 0.45, 0, 0.2); halo(x, fl + 0.03, z, S * 1.1, 0, 0, 1, e.c, 0.45 * out, 0.1, 0.6, 1, 0.1);
      for (let i = half(5); i > 0; i--) { // 감아 오르는 빛
        const h1 = hue(i * 7 + q), w = (t * (0.7 + 0.5 * h1) + h1) % 1, a = e.seed + i * 1.3 + t * 11, R = S * lerp(0.25, 1.08, Math.pow(w, 1.2)), c = Math.cos(a), s = Math.sin(a), n = 0.32 * R;
        glow(x + s * R, fl + w * H, z + c * R, 0.05, c * n, 0.12, -s * n, 0, e.c, out * Math.sin(w * Math.PI), 0, 0.6, 0.7, 0.2);
      }
      if (e.petal) for (let i = 0; i < FOIL; i++) {
        const h1 = hue(i * 3 + q), h2 = hue(i * 3 + 1 + q), w = (t * (0.45 + 0.35 * h1) + h2) % 1, a = e.seed + i * 2.4 + t * 8, R = S * lerp(0.3, 1.2, Math.pow(w, 1.1)) * (0.9 + 0.25 * h1);
        flake(x + Math.sin(a) * R, fl + 0.1 + w * H * 1.02, z + Math.cos(a) * R, 0.25 * out * Math.min(1, w * 8) * (1 - smooth(0.82, 1, w)), e.c, i + q * 5, t);
      }
      e.tick += dt; if (e.tick > (low ? 0.16 : 0.08) && out > 0.5) { e.tick = 0; const a = rnd(TAU), c = Math.cos(a), s = Math.sin(a); puff(x + s * S * 0.4, fl + 0.12, z + c * S * 0.4, s * 1.3 + c * 2.6, rnd(0.4, 1.1), c * 1.3 - s * 2.6, 0.16, 0.6, rnd(0.45, 0.7), SOIL, 0.45, 2.4); gust(x, fl + 0.8, z, S * 1.5, 1.4); }
    }
  }

  // ───────── 화살: 긴 빛 꼬리를 끌고 날아가 박혀요 ─────────
  const AR = few(ARROW, () => ({ d: V(), hd: 0, yaw: 0, secs: 0.16, stick: 0.4, arc: 0, hit: false })), GONE = 0.18;
  function arrow(from, to, o) {
    const { secs = 0.16, color = '#8dffd0', size = 1, arc = 0, stick = 0.4 } = o || {}; if (!at(to, _g)) return;
    const fly = Math.max(0.03, secs), hold = Math.max(0, stick), e = again(AR, from, fly + hold + GONE, color); if (!e) return;
    e.d.set(_g.x - e.x, _g.y - e.y, _g.z - e.z); if (e.d.lengthSq() < 1e-6) e.d.set(0, 0, 0.01); e.hd = Math.hypot(e.d.x, e.d.z); e.yaw = Math.atan2(e.d.x, e.d.z);
    e.secs = fly; e.stick = hold; e.arc = arc; e.hit = false; e.r = size * 1.1 * (1 + (reach(_g) - 1) * 0.35);
  }
  function moveArrows(dt) {
    for (let q = 0; q < AR.length; q++) {
      const e = AR[q]; if (!e.on || flowOf(e, dt) < 0) continue;
      const d = e.d, S = e.r, k = Math.min(1, e.t / e.secs), rest = Math.max(0, e.t - e.secs), x = e.x + d.x * k, y = e.y + d.y * k + e.arc * 4 * k * (1 - k), z = e.z + d.z * k, len = Math.max(0.01, Math.hypot(d.x, d.y, d.z));
      const vy = d.y + e.arc * 4 * (1 - 2 * k), sway = rest > 0 ? Math.sin(rest * 85) * 0.09 * Math.exp(-rest * 11) * len : 0; // 박히면 부르르 떨어요
      const tail = Math.min(k, (3.6 + 2.4 * S) / len) * (1 - smooth(0, 0.2, rest));
      if (tail > 0.004) { _q.setFromEuler(_e.set(0, e.yaw, 0, 'YXZ')); blow(e.x, e.y, e.z, 1, 1, Math.max(0.01, e.hd), e.c, k, tail, 0.12 * S, 0.95 * (1 - smooth(0, 0.2, rest)), 0, 0, e.arc, d.y); }
      basis(d.x + (e.hd > 0.01 ? (d.z / e.hd) * sway : sway), vy, d.z - (e.hd > 0.01 ? (d.x / e.hd) * sway : 0), 0, Math.abs(vy) > e.hd * 12 ? 0 : 1, Math.abs(vy) > e.hd * 12 ? 1 : 0);
      const dig = rest > 0 ? 0.1 * S : 0, w = S * 1.15; lay(arrowK, x + _z.x * dig, y + _z.y * dig, z + _z.z * dig, w, w, S * Math.min(1, k * 5 + 0.2), e.c, 0, smooth(e.stick, e.stick + GONE, rest), 0, rest > 0 ? 1.1 : 1.5);
      if (!rest) {
        const n = Math.min(len * k, 1.1 * S); glow(x, y, z, 0.11 * S, _z.x * n, _z.y * n, _z.z * n, 0, e.c, 0.85, 0, 0.7, 0.7, 0.3); glow(x, y, z, 0.26 * S, 0, 0, 0, 2, e.c, 0.8, e.seed + e.t * 6, 0.5, 0.9, 0.4);
      } else {
        if (!e.hit) { e.hit = true; for (let i = half(3); i > 0; i--) mote(x, y, z, rnd(-2, 2) - _z.x * 2, rnd(0.5, 2.5), rnd(-2, 2) - _z.z * 2, rnd(0.05, 0.09) * S, rnd(0.25, 0.4), e.c, 1, -0.4); }
        if (rest < 0.14) { const f = 1 - rest / 0.14; glow(x, y, z, 0.62 * S * (0.6 + 0.4 * f), 0, 0, 0, 2, e.c, f, e.seed, 0.45, 0.9, 0.8); glow(x, y, z, 0.45 * S, 0, 0, 0, 1, e.c, 0.6 * f, 0, 0.75, 0.3, 0.6); }
      }
    }
  }

  // ───────── 큰 주먹: 날아가거나, 내리꽂히거나, 솟아요 ─────────
  const FI = few(FIST, () => ({ kind: 'fly', yaw: 0, long: 6, secs: 0.3, stay: 0.3, fl: 0, hit: false, cy: 0 })), MELT = 0.26, ROCK = half(8);
  function fist(p, yaw, o) {
    const { kind = 'fly', size = 2, long = 6, secs = 0.3, stay = 0.3, color = '#ff7a5c' } = o || {}, go = Math.max(0.06, secs), hold = Math.max(0, stay), e = again(FI, p, go + hold + MELT, color); if (!e) return;
    e.kind = kind === 'drop' || kind === 'rise' ? kind : 'fly'; e.yaw = yaw || 0; e.r = size; e.long = long; e.secs = go; e.stay = hold; e.hit = false; e.fl = floorAt(e.x, e.z); e.cy = camYaw() + (e.seed / TAU - 0.5) * 0.5;
    if (e.kind === 'fly') { e.y = Math.max(e.y, e.fl + size * 0.36); ring(e, { color, size: size * 1.5, secs: 0.3 }); gust(e.x + Math.sin(e.yaw) * long * 0.5, e.y, e.z + Math.cos(e.yaw) * long * 0.5, long * 0.5, 4.5); } else e.y = e.fl;
    if (e.kind === 'rise') slam(e, e.x, e.z, 0.8); // 솟을 때는 땅이 먼저 터져요
  }
  function slam(e, x, z, k) {
    const R = e.r * k, y = e.fl; _g.set(x, y + 0.3, z); impact(_g, { color: e.c, size: R * 1.8, secs: 0.28 }); ring(_g, { color: e.c, size: R * 3, secs: 0.45, flat: true }); dust(_g, { n: 9, size: clamp(R * 0.8, 1, 2.2) }); gust(x, y + 0.5, z, R * 2, 5);
    for (let i = half(8); i > 0; i--) { const a = rnd(TAU), s = Math.sin(a), c = Math.cos(a), v = rnd(2, 5); mote(x + s * R * 0.3, y + 0.2, z + c * R * 0.3, s * v, rnd(3, 6.5), c * v, rnd(0.07, 0.13), rnd(0.4, 0.7), e.c, 1, -0.4); }
  }
  function moveFists(dt) {
    for (let q = 0; q < FI.length; q++) {
      const e = FI[q]; if (!e.on || flowOf(e, dt) < 0) continue;
      const t = e.t, u = clamp(t / e.secs, 0, 1), rest = t - e.secs, S0 = e.r, gone = smooth(e.stay, e.stay + MELT, rest), vis = 1 - gone, sx = Math.sin(e.yaw), cz = Math.cos(e.yaw), cx = Math.sin(e.cy), cc = Math.cos(e.cy);
      let x = e.x, y = e.y, z = e.z, S = S0, run = 0, fast = 0;
      if (e.kind === 'fly') {
        const g = ease.out2(u); run = e.long * g; fast = 1 - u * 0.55; S = S0 * lerp(0.5, 1, ease.out3(clamp(u * 2.6, 0, 1))); x += sx * run; z += cz * run; y = Math.max(y, floorAt(x, z) + S * 0.34); basis(sx, 0, cz, 0, 1, 0);
        if (rest >= 0 && !e.hit) { e.hit = true; _g.set(x + sx * S * 0.6, y, z + cz * S * 0.6); impact(_g, { color: e.c, size: S * 1.5, secs: 0.26 }); ring(_g, { color: e.c, size: S * 2, secs: 0.35 }); gust(_g.x, _g.y, _g.z, S * 1.6, 5); }
      } else if (e.kind === 'drop') {
        const g = Math.pow(u, 1.8); y = e.fl + S * 0.5 + (1 - g) * (7 + S); run = (7 + S) * g; fast = rest < 0 ? 0.4 + 0.6 * u : 0; basis(0, -1, 0, cx, 0, cc);
        if (rest >= 0 && !e.hit) { e.hit = true; slam(e, x, z, 1); }
      } else {
        const g = ease.back(u); y = e.fl - S * 0.95 + S * 1.9 * g; run = S * 1.9 * u; fast = 1 - u; basis(0, 1, 0, -cx, 0, -cc);
      }
      const pop = rest > 0 ? 1 + 0.1 * Math.sin(Math.min(1, rest / 0.16) * Math.PI) : 1, thick = S * pop, long = S * (1 + 0.16 * fast); // 닿는 순간 뭉툭해져요
      lay(fistK, x, y, z, thick, thick, long, e.c, 0, Math.max(gone, 0.7 * (1 - smooth(0, 0.07, t))), 0, 1 + 0.65 * (rest > 0 ? Math.exp(-rest * 10) : fast * 0.35));
      const fx = _z.x, fy = _z.y, fz = _z.z, ax = _x.x, ay = _x.y, az = _x.z, bx = _y.x, by = _y.y, bz = _y.z;
      glow(x, y, z, S * 1.05, 0, 0, 0, 1, e.c, 0.42 * vis, 0, 0.75, 0.05, -S * 0.7);
      if (fast > 0.02) { // 주먹을 감싸고 끌리는 기운
        const n = Math.min(run, S * 2.6);
        for (let i = 0; i < WISP; i++) { const a = (i / WISP) * TAU + e.seed, c = Math.cos(a) * S * 0.47, s = Math.sin(a) * S * 0.38, b = -S * (0.1 + 0.35 * hue(i + q)), l = n * (0.6 + 0.5 * hue(i * 3 + q)); glow(x + ax * c + bx * s + fx * b, y + ay * c + by * s + fy * b, z + az * c + bz * s + fz * b, S * 0.05, fx * l, fy * l, fz * l, 0, i % 3 ? e.c : WARM, 0.8 * fast, 0, 0.6, 0.6, 0.2); }
        glow(x + fx * S * 0.45, y + fy * S * 0.45, z + fz * S * 0.45, S * 0.6, 0, 0, 0, 1, e.c, 0.5 * fast, 0, 0.8, 0.5, 0.3);
      }
      if (e.kind === 'fly') { halo(x, floorAt(x, z) + 0.035, z, S * 0.85, 0, 0, 1, e.c, 0.5 * vis, 0.1, 0.65, 1, 0.1); continue; }
      if (e.kind === 'drop' && rest < 0) { halo(x, e.fl + 0.035, z, S * 0.95, 0, 0, 1, e.c, 0.35 + 0.4 * u, 0.1, 0.4, 1, 0.1); continue; }
      const since = e.kind === 'drop' ? rest : t; stamp(4, x, e.fl, z, S * 1.35 * ease.out3(clamp(since / 0.12, 0, 1)), e.c, vis, 0, clamp(since / (e.stay + 0.3), 0, 1));
      if (since < 0.7) for (let i = 0; i < ROCK; i++) { // 튀어 오르는 돌
        const h1 = hue(i * 3 + q * 7), h2 = hue(i * 3 + 1 + q * 7), a = e.seed + ((i + h1 * 0.7) / ROCK) * TAU, y1 = e.fl + (4.5 + 4 * h1) * since - 15 * since * since; if (y1 < e.fl - 0.2) continue;
        const s = (0.1 + 0.12 * h2) * clamp(S * 0.5, 0.7, 1.6), d = S * 0.35 + S * (0.7 + h2) * since; _q.setFromEuler(_e.set(since * 11 * h1 + i, i * 2, since * 9 * h2, 'YXZ')); lay(stoneK, x + Math.sin(a) * d, y1, z + Math.cos(a) * d, s, s, s, e.c, 0, smooth(0.45, 0.7, since), 0, 1);
      }
    }
  }

  // ───────── 얼음 결정 ─────────
  const IC = few(ICE, () => ({ h: 1.8, n: 7, broke: false })), SNAP = 0.38;
  function crystal(p, o) {
    const { r = 1.6, h = 1.8, n = 7, secs = 0.9, color = '#8fe4ff' } = o || {}, e = again(IC, p, Math.max(0.2, secs) + SNAP, color); if (!e) return;
    e.r = r; e.h = h; e.n = Math.min(SHARD, Math.max(1, Math.round(low ? n * 0.5 : n))); e.broke = false; e.y = floorAt(e.x, e.z); ring(e, { color, size: r * 2.1, secs: 0.35, flat: true });
  }
  function moveIce(dt) {
    for (let q = 0; q < IC.length; q++) {
      const e = IC[q]; if (!e.on || flowOf(e, dt) < 0) continue;
      const t = e.t, end = e.life - SNAP, b = t - end, late = clamp(b / SNAP, 0, 1), c = e.c;
      stamp(2, e.x, e.y, e.z, e.r * 1.2 * ease.out3(clamp(t / 0.2, 0, 1)), c, 0.85 * (1 - late), e.seed, clamp(t / 0.4, 0, 1));
      if (b >= 0 && !e.broke) { e.broke = true; star(null, e.x, e.y + e.h * 0.45, e.z, clamp(e.r * 0.7, 0.5, 1.6), 0.22, c, 0.9); gust(e.x, e.y + 0.5, e.z, e.r * 1.4, 3); for (let i = half(8); i > 0; i--) { const a = rnd(TAU), v = rnd(1.5, 4); mote(e.x + Math.sin(a) * e.r * 0.4, e.y + rnd(0.2, 1) * e.h * 0.8, e.z + Math.cos(a) * e.r * 0.4, Math.sin(a) * v, rnd(0.5, 3), Math.cos(a) * v, rnd(0.05, 0.1), rnd(0.3, 0.6), c, 1, -0.4); } }
      for (let i = 0; i < e.n; i++) {
        const h1 = hue(i * 3 + q * 7), h2 = hue(i * 3 + 1 + q * 7), a = e.seed + i * 2.39996, m = i ? Math.sqrt(i / e.n) : 0, d = e.r * 0.72 * m, sn = Math.sin(a), cs = Math.cos(a), k = ease.back(clamp((t - m * 0.07) / 0.15, 0, 1)), H = e.h * (1 - 0.52 * m) * (i ? 0.75 + 0.4 * h1 : 1), w = e.r * lerp(1.15, 0.7, m) * (0.85 + 0.35 * h2) * 0.8, x = e.x + sn * d, z = e.z + cs * d;
        if (k <= 0) continue;
        if (b < 0) { // 가운데는 곧게, 바깥은 밖으로 기울어요
          const quiver = b > -0.12 ? Math.sin(t * 95 + i) * 0.03 : 0; _q.setFromAxisAngle(_u.set(cs, 0, -sn), 0.52 * m + (h2 - 0.5) * 0.16 + quiver).multiply(_t.setFromAxisAngle(UP, h1 * TAU));
          lay(iceK, x, e.y, z, w * Math.min(1, k), H * k, w * Math.min(1, k), c, 0, 0, 0, 1 + 0.6 * Math.exp(-t * 12) + (b > -0.12 ? 0.35 : 0));
          const tw = Math.pow(Math.max(0, Math.sin(t * 5 + i * 2.1)), 6); if (tw > 0.1) glow(x + sn * H * 0.45 * m, e.y + H * 0.92, z + cs * H * 0.45 * m, 0.2 * tw + 0.05, 0, 0, 0, 2, c, tw, h1, 0.45, 0.95, 0.5);
        } else for (let j = 0; j < 2; j++) { // 조각나 튀어요
          const g1 = hue(i * 5 + j * 3 + q), g2 = hue(i * 5 + j * 3 + 1 + q), v = 1.6 + 3 * g1, s = w * (0.45 + 0.25 * g2) * (1 - 0.4 * late), y = e.y + H * (0.25 + 0.5 * j) + (1.4 + 2.6 * g2) * b - 8 * b * b; if (y < e.y - 0.1) continue;
          _q.setFromEuler(_e.set(b * 14 * (g1 - 0.4) + i, g2 * 6 + b * 6, b * 12 * (g2 - 0.5) + j * 1.3, 'YXZ')); lay(iceK, x + (sn + (g1 - 0.5)) * v * b, y, z + (cs + (g2 - 0.5)) * v * b, s, H * 0.4 * (1 - 0.4 * late), s, c, 0, smooth(0.25, 1, late), 0, 1.3);
        }
      }
      glow(e.x, e.y + e.h * 0.4, e.z, Math.max(e.r, e.h * 0.6), 0, 0, 0, 1, c, 0.38 * (1 - late) * Math.min(1, t * 8), 0, 0.75, 0.05, -e.r * 0.5);
    }
  }

  // ───────── 영물 그리기 ─────────
  // (x, y, z)는 발밑(나는 것은 몸 가운데), 앞은 yaw, pitch가 음수면 고개를 들어요
  function animal(id, x, y, z, yaw, pitch, roll, S, c, ph, gone, gait, light) {
    const D = KIN[id], s = S * D.big; _q.setFromEuler(_e.set(pitch, yaw, roll, 'YXZ')); lay(kin[id], x, y, z, s, s, s, c, ph % TURN, gone, gait, light);
    const v = 1 - gone; if (v < 0.05) return;
    glow(x, y + D.mid * s, z, s * 1.5, 0, 0, 0, 1, c, 0.4 * v, 0, 0.75, 0, -s * 1.1); // 몸 뒤에 번지는 빛
    for (let i = -1; i < 2; i += 2) { _g.set(D.eye[0] * i, D.eye[1], D.eye[2]).applyQuaternion(_q); glow(x + _g.x * s, y + _g.y * s, z + _g.z * s, 0.13 * s, 0, 0, 0, 1, WARM, 0.85 * v, 0, 0.6, 0.9, 0.12 * s); }
  }
  // ───────── 달려드는 영물 ─────────
  const BE = few(BEAST, () => ({ b: V(), kind: 'tiger', yaw: 0, len: 1, secs: 0.5, stay: 0.25, tick: 0, hit: false, f0: 0, f1: 0, up: 0 })), SCAT = 0.3;
  function beast(from, to, o) {
    const { kind = 'tiger', secs = 0.5, size = 1, color = '#d68aff', stay = 0.25 } = o || {}; if (!at(to, _g)) return;
    const go = Math.max(0.08, secs), hold = Math.max(0, stay), e = again(BE, from, go + hold + SCAT, color); if (!e) return;
    e.kind = KIN[kind] ? kind : 'tiger'; e.b.copy(_g); e.secs = go; e.stay = hold; e.r = size; e.tick = 0; e.hit = false; const dx = e.b.x - e.x, dz = e.b.z - e.z, D = KIN[e.kind], S = size * D.big;
    e.len = Math.hypot(dx, dz); e.yaw = e.len > 0.05 ? Math.atan2(dx, dz) : camYaw(); e.f0 = floorAt(e.x, e.z); e.f1 = floorAt(e.b.x, e.b.z); e.up = Math.max(0, e.y - e.f0 - 1.4); // 하늘에서 부르면 뛰어내려요
    if (D.fly) { e.y = Math.max(e.y, e.f0 + D.high * S * 0.8); e.b.y = Math.max(e.b.y, e.f1 + D.high * S * 0.55); }
    ring(e, { color, size: 2.4 * size, secs: 0.35, flat: !e.up }); gust(e.x + dx * 0.5, e.f0 + 0.7, e.z + dz * 0.5, e.len * 0.5 + 1, 3.6);
    for (let i = half(8); i > 0; i--) mote(e.x + rnd(-0.6, 0.6) * S, Math.max(e.y, e.f0) + rnd(0.1, 1) * S, e.z + rnd(-0.6, 0.6) * S, rnd(-1.5, 1.5), rnd(0.5, 2.5), rnd(-1.5, 1.5), rnd(0.06, 0.12), rnd(0.3, 0.5), e.c, 1, -0.4);
  }
  function moveBeasts(dt) {
    for (let q = 0; q < BE.length; q++) {
      const e = BE[q]; if (!e.on || flowOf(e, dt) < 0) continue;
      const D = KIN[e.kind], S = e.r * D.big, t = e.t, u = clamp(t / e.secs, 0, 1), rest = Math.max(0, t - e.secs), g = u * (0.82 + 0.18 * u), sx = Math.sin(e.yaw), cz = Math.cos(e.yaw), gone = Math.max(1 - smooth(0, 0.11, t), smooth(e.stay, e.stay + SCAT, rest)), light = 1.05 + 0.5 * Math.exp(-t * 14);
      const speed = e.len / e.secs, over = (1 - Math.exp(-rest * 6)) * (D.fly ? Math.min(speed * 0.16, 2.2 * S) : 0.3 * S), x = lerp(e.x, e.b.x, g) + sx * over, z = lerp(e.z, e.b.z, g) + cz * over, fl = lerp(e.f0, e.f1, g); let y, pitch, ph, gait = 1, roll = 0;
      if (D.fly) { // 새는 내리꽂히다 다시 떠오르고, 용은 물결치며 지나가요
        const dive = Math.sin(g * Math.PI) * 0.35 * S, rise = rest * rest * 3 * S; y = lerp(e.y, e.b.y, g) + dive + rise; pitch = clamp(-Math.atan2(e.b.y - e.y + Math.cos(g * Math.PI) * 1.1 * S, Math.max(0.6, e.len)), -0.9, 0.9) * (rest ? Math.exp(-rest * 6) : 1) - Math.min(0.45, rest * 1.4);
        ph = e.kind === 'bird' ? t * 17 : t * 13; roll = Math.sin(t * 6 + e.seed) * 0.14;
      } else {
        const n = Math.max(1, Math.round(e.len / (D.stride * S))), f = g * n, slow = e.kind === 'turtle'; y = fl + Math.abs(Math.sin(f * Math.PI)) * S * (slow ? 0.16 : 0.42) * (rest ? 0 : 1) + e.up * (1 - g) * (1 - g);
        pitch = rest ? 0 : -Math.sin(f * TAU + 0.9) * (slow ? 0.07 : 0.2); ph = f * TAU + rest * 5; gait = rest ? 0.45 * Math.exp(-rest * 5) : 1;
      }
      animal(e.kind, x, y, z, e.yaw, pitch, roll, e.r, e.c, ph, gone, gait, light);
      const v = 1 - gone, n = Math.min(e.len * g, 2.8 * S) * (1 - smooth(0, 0.2, rest)), m = y + D.mid * S;
      if (n > 0.1) for (let i = half(5); i > 0; i--) { const h1 = hue(i * 3 + q), a = (h1 - 0.5) * 0.9 * S, h = (hue(i * 3 + 1 + q) - 0.4) * 0.9 * S, l = n * (0.6 + 0.4 * h1); glow(x + cz * a - sx * 0.5 * S, m + h, z - sx * a - cz * 0.5 * S, 0.055 * S, sx * l, -Math.sin(pitch) * l, cz * l, 0, i % 2 ? e.c : WARM, 0.75 * v, 0, 0.6, 0.5, 0); } // 옆으로 흐르는 빛줄기
      halo(x, fl + 0.035, z, 1.05 * S, 0, 0, 1, e.c, 0.5 * v, 0.1, 0.55, 1, 0.1);
      if (rest > 0 && !e.hit) { e.hit = true; const X = e.b.x + sx * 0.6 * S, Z = e.b.z + cz * 0.6 * S; star(null, X, m, Z, 0.75 * S, 0.22, e.c, 0.9); if (!D.fly) dust(_g.set(X, fl, Z), { n: 7, size: 1.2 * S }); gust(X, m, Z, 2 * S, 4); }
      e.tick += dt; if (e.tick > (low ? 0.08 : 0.04)) { // 몸에서 떨어지는 빛. 흩어질 때는 더 많이
        e.tick = 0; for (let i = rest > e.stay ? half(3) : 1; i > 0; i--) { const b = rnd(-0.9, 0.9) * S; mote(x + sx * b + rnd(-0.25, 0.25) * S, m + rnd(-0.4, 0.4) * S, z + cz * b + rnd(-0.25, 0.25) * S, rnd(-0.6, 0.6), rnd(0.4, 2.2), rnd(-0.6, 0.6), rnd(0.06, 0.12) * Math.min(1.4, S), rnd(0.3, 0.55), e.c, 1, -0.4); }
        if (!D.fly && !rest && y - fl < 0.15 * S) puff(x - sx * 0.6 * S, fl + 0.12, z - cz * 0.6 * S, -sx * 1.5, 0.5, -cz * 1.5, 0.2 * S, 0.55 * S, 0.45, SOIL, 0.45, 3);
      }
    }
  }

  // ───────── 곁을 따르는 영물 ─────────
  const PE = few(PET, () => ({ o: null, id: 0, kind: 'wolf', side: 1, idx: 0, p: V(), l: V(), lt: -1, hit: false, yaw: 0, ph: 0, gait: 0, ox: 0, oz: 0, face: 0, fresh: true, tick: 0 })), GO = 0.15, HOLD = 0.3, BACK = 0.58;
  function pet(obj, o) {
    const { kind = 'wolf', secs = 8, color = '#d68aff', size = 0.6, side = 1 } = o || {}, s = side < 0 ? -1 : 1; let idx = 0;
    for (let i = 0; i < PE.length; i++) for (const w of PE) if (w.on && w.o === obj && w.side === s && w.idx === idx) { idx++; break; } // 같은 쪽에 이미 있으면 한 칸 뒤로
    const e = again(PE, obj, secs, color); if (!e) return { stop: noop, lunge: noop };
    e.o = obj; e.kind = KIN[kind] ? kind : 'wolf'; e.r = size; e.side = s; e.idx = idx; e.lt = -1; e.hit = false; e.fresh = true; e.ph = rnd(6); e.gait = 0; e.tick = 0; e.p.set(e.x, e.y, e.z); e.ox = e.x; e.oz = e.z; e.face = Number.isFinite(obj.yaw) ? obj.yaw : camYaw();
    const id = ++e.id;
    return {
      stop() { if (e.id === id && e.on) e.life = Math.min(e.life, e.t + 0.4); },
      lunge(p) { // 달려드는 동안 또 부르면 새 자리로 다시 달려들어요
        if (e.id !== id || !e.on || !at(p, _g)) return; const S = size * KIN[e.kind].big, dx = _g.x - e.p.x, dz = _g.z - e.p.z, d = Math.hypot(dx, dz), k = d > 1e-3 ? Math.max(0, d - 0.7 * S) / d : 0;
        e.l.set(e.p.x + dx * k, _g.y, e.p.z + dz * k); e.lt = 0; e.hit = false; if (d > 0.05) e.yaw = Math.atan2(dx, dz); gust(e.p.x, e.p.y + 0.4, e.p.z, 1.2, 2);
      },
    };
  }
  function movePets(dt) {
    for (let q = 0; q < PE.length; q++) {
      const e = PE[q]; if (!e.on) continue; if (flowOf(e, dt) < 0) { e.o = null; continue; }
      const D = KIN[e.kind], S = e.r * D.big, t = e.t; if (at(e.o, _g)) { e.x = _g.x; e.y = _g.y; e.z = _g.z; }
      const mx = e.x - e.ox, mz = e.z - e.oz; e.ox = e.x; e.oz = e.z; if (e.o && Number.isFinite(e.o.yaw)) e.face = e.o.yaw; else if (mx * mx + mz * mz > 4e-4) e.face = Math.atan2(mx, mz);
      const sn = Math.sin(e.face), cs = Math.cos(e.face), back = 0.75 + 0.35 * S + e.idx * 0.95 + Math.sin(t * 0.9 + e.seed) * 0.12, off = e.side * (0.85 + 0.35 * S + e.idx * 0.3) + Math.sin(t * 1.3 + e.seed * 2) * 0.1, gx = e.x - sn * back + cs * off, gz = e.z - cs * back - sn * off;
      const P = e.p, ox = P.x, oz = P.z, far = (gx - ox) * (gx - ox) + (gz - oz) * (gz - oz) > 196;
      if (e.fresh || far) P.set(gx, 0, gz); else { P.x = damp(ox, gx, 5.5, dt); P.z = damp(oz, gz, 5.5, dt); }
      let fl = floorAt(P.x, P.z); if (Math.abs(fl - e.y) > 1.8) fl = e.y; // 무대 위처럼 땅이 다르면 주인 발밑을 따라요
      const base = D.fly ? fl + 1.15 + 0.45 * S + Math.sin(t * 2.2 + e.seed) * 0.13 : fl; P.y = e.fresh || far ? base : damp(P.y, base, 9, dt);
      const speed = e.fresh || far || dt < 1e-5 ? 0 : Math.hypot(P.x - ox, P.z - oz) / dt; e.fresh = false;
      let x = P.x, y = P.y, z = P.z, pitch = 0, rush = 0;
      if (e.lt >= 0) { // 달려들었다가 돌아와요
        e.lt += dt; const k = e.lt < GO ? ease.out2(e.lt / GO) : e.lt < HOLD ? 1 : 1 - smooth(HOLD, BACK, e.lt), lf = floorAt(e.l.x, e.l.z), ly = D.fly ? Math.max(e.l.y, lf + 0.45 * S) : Math.abs(lf - e.y) > 1.8 ? e.y : lf;
        x = lerp(x, e.l.x, k); z = lerp(z, e.l.z, k); y = lerp(y, ly, k) + (D.fly ? 0 : Math.sin(clamp(e.lt < GO ? e.lt / GO : (e.lt - HOLD) / (BACK - HOLD), 0, 1) * Math.PI) * 0.55 * S); rush = e.lt < GO ? 1 : e.lt < HOLD ? 0.35 : 0.7; pitch = e.lt < GO ? -0.25 : 0;
        if (e.lt < GO) { const dx = e.l.x - P.x, dz = e.l.z - P.z, d = Math.hypot(dx, dz) || 1, n = Math.min(d * k, 2.6); for (let i = -1; i < 2; i++) glow(x + (dz / d) * i * 0.22 * S, y + (D.mid + 0.2 * i) * S, z - (dx / d) * i * 0.22 * S, 0.06 * S + 0.015, (dx / d) * n, 0, (dz / d) * n, 0, i ? e.c : WARM, 0.85, 0, 0.6, 0.6, 0.1); }
        else if (!e.hit) { e.hit = true; const X = x + Math.sin(e.yaw) * 0.7 * S, Z = z + Math.cos(e.yaw) * 0.7 * S; star(null, X, y + D.mid * S, Z, 0.45 + 0.4 * S, 0.2, e.c, 0.9); for (let i = half(4); i > 0; i--) mote(X, y + D.mid * S, Z, rnd(-2, 2), rnd(0.5, 2.5), rnd(-2, 2), rnd(0.05, 0.09), rnd(0.25, 0.4), e.c, 1, -0.4); }
        if (e.lt >= BACK) e.lt = -1;
      }
      if (e.lt < 0 || e.lt >= HOLD) { const want = e.lt < 0 && speed > 0.9 ? Math.atan2(P.x - ox, P.z - oz) : e.face; e.yaw += angDiff(e.yaw, want) * (1 - Math.exp(-9 * dt)); }
      e.gait = damp(e.gait, rush || clamp(speed / 3.2, 0, 1), rush ? 30 : 8, dt);
      e.ph = (e.ph + (D.fly ? (e.kind === 'bird' ? 8 : 5) + 6 * e.gait : Math.min(20, 1.8 + (Math.max(speed, rush * 9) / (D.stride * S)) * TAU * e.gait)) * dt) % TURN;
      const hop = D.fly ? 0 : Math.abs(Math.sin(e.ph * 0.5)) * 0.2 * S * e.gait * (e.kind === 'turtle' ? 0.3 : 1), breathe = D.fly ? 0 : Math.sin(t * 2.4 + e.seed) * 0.02;
      const gone = Math.max(1 - smooth(0, 0.35, t), 1 - smooth(0, 0.4, e.life - t));
      animal(e.kind, x, y + hop, z, e.yaw, pitch + breathe - Math.sin(e.ph) * 0.07 * e.gait * (D.fly ? 0 : 1), D.fly ? Math.sin(t * 1.7) * 0.1 : 0, e.r, e.c, e.ph, gone, e.gait, 1.05 + 0.45 * rush);
      halo(x, (D.fly ? fl : y) + 0.035, z, 0.95 * S, 0, 0, 1, e.c, (D.fly ? 0.3 : 0.45) * (1 - gone), 0.1, 0.55, 1, 0.1);
      e.tick += dt; if (e.tick > (low ? 0.4 : 0.2)) { e.tick = 0; mote(x + rnd(-0.4, 0.4) * S, y + D.mid * S + rnd(-0.3, 0.3) * S, z + rnd(-0.4, 0.4) * S, rnd(-0.2, 0.2), rnd(0.3, 0.9), rnd(-0.2, 0.2), rnd(0.04, 0.08), rnd(0.4, 0.7), e.c, 0.9, -0.4); }
    }
  }

  // ───────── 바닥 문양 ─────────
  const SE = few(SEAL, () => ({ cell: 0, spin: 0.6 }));
  function seal(p, o) {
    const { kind = 'charm', r = 2.4, secs = 1, color = '#ffd65c', spin = 0.6 } = o || {}, e = again(SE, p, secs, color); if (!e) return;
    e.cell = CELL[kind] === undefined ? 0 : CELL[kind]; e.r = r; e.spin = e.cell === 4 ? 0 : spin; e.y = floorAt(e.x, e.z);
  }
  function moveSeals(dt) {
    for (let q = 0; q < SE.length; q++) {
      const e = SE[q]; if (!e.on) continue; const k = flowOf(e, dt); if (k < 0) continue;
      const t = e.t, open = clamp(t / Math.min(0.24, e.life * 0.4), 0, 1), out = 1 - smooth(0.72, 1, k), quakes = e.cell === 4, grow = quakes ? ease.out3(open) : ease.back(open), beat = quakes ? 1 : 0.88 + 0.12 * Math.sin(t * 8);
      stamp(e.cell, e.x, e.y, e.z, e.r * (quakes ? grow : 0.35 + 0.65 * grow), e.c, Math.min(1, open * 2) * out * beat, e.seed + t * e.spin, quakes ? k : clamp(t / 0.45, 0, 1));
      if (quakes) { halo(e.x, e.y + 0.04, e.z, e.r * 0.9, 0, 0, 1, e.c, 0.55 * out * (1 - k), 0.1, 0.7, 1, 0.1); continue; }
      halo(e.x, e.y + 0.045, e.z, e.r * 1.12, 0, 0, 1, e.c, 0.26 * out * open, 0.1, 0.7, 1, 0.1);
      for (let i = half(6); i > 0; i--) { const h1 = hue(i * 5 + q), w = (t * (0.8 + 0.5 * h1) + h1) % 1, a = e.seed + i * 1.05 + t * e.spin, d = e.r * (i % 2 ? 0.94 : 0.72); glow(e.x + Math.sin(a) * d, e.y + 0.1 + w * 1.1, e.z + Math.cos(a) * d, 0.045, 0, 0.35, 0, 0, e.c, 0.8 * out * open * Math.sin(w * Math.PI), 0, 0.65, 0.6, 0.2); } // 테에서 오르는 빛
    }
  }

  // ───────── 매 프레임 ─────────
  // 한 가지가 터져도 나머지 일곱은 계속 그려요
  const MOVE = [['바람결', moveGales], ['회오리', moveTwisters], ['화살', moveArrows], ['주먹', moveFists], ['결정', moveIce], ['영물', moveBeasts], ['곁의 영물', movePets], ['문양', moveSeals]], bad = {};
  function update(dt) {
    uT.value = K.T() % 600;
    for (let i = 0; i < ALL.length; i++) ALL[i].n = 0;
    for (let i = 0; i < MOVE.length; i++) { try { MOVE[i][1](dt); } catch (e) { if (!bad[MOVE[i][0]]) { bad[MOVE[i][0]] = true; report(e, 'fx_way ' + MOVE[i][0]); } } }
    for (let i = 0; i < ALL.length; i++) { const k = ALL[i]; show(k.m, k.n); if (k.n) { upload(k.a, k.n * 4); if (k.b) upload(k.b, k.n * 4); } }
  }
  return { api: { gale, twister, arrow, fist, crystal, beast, pet, seal }, update };
}
