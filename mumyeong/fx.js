// 무명검객 효과: 쇠 불티, 나무 부스러기, 먼지와 연기, 붓 자국, 기운, 엽전, 쪼개진 가면, 떠오르는 글자, 댓잎.
// 스킬 그림도 여기 있어요: 꽃잎, 독 안개, 초승달 검기, 나는 검, 맞은 번쩍임, 검풍, 독 물보라, 솟는 빛, 뱀, 잔상, 번개, 굵은 비도. 더 큰 것(도는 검, 바닥 진, 거대한 검, 용)은 fx_big.js에 있어요.
// 알갱이는 만들 때 잡아 둔 자리를 돌려 쓰고, 종류마다 한 번에 그려요(빛, 연기, 고리, 베기, 부스러기, 엽전, 댓잎, 스킬 그림).
// 움직임은 time.dt(느려짐 포함)를, 글자는 time.raw를 따라가요.
import { THREE, TAU, clamp, lerp, smooth, damp, rnd, rint, chance, ease, V, view, time, toScreen, canvasTex, fmtNum, report } from './core.js';
import { makeBig, DEEP } from './fx_big.js';
import { makeWay } from './fx_way.js';
import { LOUD, lamp, painter, hook, speak, numText, lowOf, step as voiceStep } from './voice.js'; // 알림의 차례

// ───────── 무늬 ─────────
// 이어 붙여도 티가 안 나는 잡음. 가로 px칸, 세로 py칸마다 되풀이돼요(u, v는 0~1)
function noise2(px, py) {
  const a = new Float32Array(px * py);
  for (let i = 0; i < a.length; i++) a[i] = Math.random();
  return (u, v) => {
    const x = u * px, y = v * py, ix = Math.floor(x), iy = Math.floor(y);
    let fx = x - ix, fy = y - iy; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    const x0 = ix % px, x1 = (ix + 1) % px, y0 = (iy % py) * px, y1 = ((iy + 1) % py) * px;
    return lerp(lerp(a[y0 + x0], a[y0 + x1], fx), lerp(a[y1 + x0], a[y1 + x1], fx), fy);
  };
}
// 붓 결. 빨강은 길게 뻗은 붓털 자국, 초록은 종이에 번지는 잔결
function brushTex() {
  const a = noise2(3, 26), b = noise2(5, 61), c = noise2(9, 113), d = noise2(16, 16), e = noise2(48, 40);
  return canvasTex(256, 128, (g, w, h) => {
    const im = g.createImageData(w, h), p = im.data;
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
      const u = x / w, v = y / h;
      const s = a(u, v) * 0.5 + b(u, v) * 0.32 + c(u, v) * 0.18, r = d(u, v) * 0.6 + e(u, v) * 0.4;
      p[i] = clamp((s - 0.5) * 2 + 0.5, 0, 1) * 255; p[i + 1] = clamp((r - 0.5) * 1.7 + 0.5, 0, 1) * 255; p[i + 2] = 0; p[i + 3] = 255;
    }
    g.putImageData(im, 0, 0);
  }, { data: true, repeat: [1, 1] });
}
// 뭉게뭉게 네 가지. 빨강은 짙기, 초록은 왼쪽 위에서 받는 빛
function puffTex() {
  return canvasTex(256, 256, (g, w, h) => {
    const im = g.createImageData(w, h), p = im.data, N = 128, f = new Float32Array(N * N);
    for (let cell = 0; cell < 4; cell++) {
      const a = noise2(4, 4), b = noise2(8, 8), c = noise2(17, 17), ox = (cell % 2) * N, oy = (cell >> 1) * N;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) f[y * N + x] = a(x / N, y / N) * 0.52 + b(x / N, y / N) * 0.31 + c(x / N, y / N) * 0.17;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const X = ((x + 0.5) / N) * 2 - 1, Y = ((y + 0.5) / N) * 2 - 1, r = Math.sqrt(X * X + Y * Y);
        const den = clamp(1.1 - r * 1.2 + (f[y * N + x] - 0.5) * 1.5, 0, 1) * clamp((1 - r) * 5, 0, 1);
        const lit = f[Math.min(N - 1, y + 5) * N + Math.min(N - 1, x + 5)] - f[Math.max(0, y - 5) * N + Math.max(0, x - 5)];
        const i = ((oy + y) * w + ox + x) * 4;
        p[i] = den * 255; p[i + 1] = clamp(0.56 + lit * 1.4 - Y * 0.22 - X * 0.08, 0, 1) * 255; p[i + 2] = 0; p[i + 3] = 255;
      }
    }
    g.putImageData(im, 0, 0);
  }, { data: true });
}
// 엽전에 비치는 빛. 돌 때마다 번쩍거리게 밝은 곳과 어두운 곳을 크게 벌려요
function coinCap() {
  return canvasTex(96, 96, (g, w, h) => {
    g.fillStyle = '#4a2a0d'; g.fillRect(0, 0, w, h);
    const a = g.createRadialGradient(36, 30, 3, 48, 48, 50);
    a.addColorStop(0, '#fff6cf'); a.addColorStop(0.2, '#ffdd84'); a.addColorStop(0.5, '#dda23c'); a.addColorStop(0.78, '#94611f'); a.addColorStop(1, '#4a2a0d');
    g.fillStyle = a; g.fillRect(0, 0, w, h);
    const b = g.createRadialGradient(70, 76, 0, 70, 76, 26);
    b.addColorStop(0, 'rgba(255,196,110,.65)'); b.addColorStop(1, 'rgba(255,196,110,0)');
    g.fillStyle = b; g.fillRect(0, 0, w, h);
  });
}
// 붓글씨 뒤에 까는 먹 얼룩(그림 주소로 돌려줘요)
function inkBlot() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 240;
  const g = c.getContext('2d');
  for (let i = 0; i < 26; i++) { // 종이에 번진 자리
    const x = 256 + rnd(-178, 178), y = 120 + rnd(-30, 30), r = rnd(44, 86), s = g.createRadialGradient(x, y, 0, x, y, r);
    s.addColorStop(0, 'rgba(18,12,8,.34)'); s.addColorStop(0.55, 'rgba(18,12,8,.2)'); s.addColorStop(1, 'rgba(18,12,8,0)');
    g.fillStyle = s; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  g.lineCap = 'round';
  for (let i = 0; i < 76; i++) { // 붓이 지나간 결. 양 끝은 갈라져요
    const k = i / 75, mid = 1 - Math.abs(k - 0.5) * 2, y = lerp(56, 186, k) + rnd(-3, 3);
    g.strokeStyle = `rgba(14,9,6,${rnd(0.26, 0.7).toFixed(2)})`; g.lineWidth = rnd(1.5, 6.5);
    g.beginPath(); g.moveTo(lerp(96, 28, mid) + rnd(-18, 34), y + rnd(-4, 4));
    g.quadraticCurveTo(256, y - 13 + rnd(-6, 6), lerp(408, 486, mid) + rnd(-62, 14), y + rnd(-7, 7)); g.stroke();
  }
  g.fillStyle = 'rgba(14,9,6,.78)';
  for (let i = 0; i < 22; i++) { // 튄 먹물
    const right = chance(0.6), x = right ? rnd(420, 504) : rnd(8, 90), y = rnd(34, 206), r = rnd(1, 4.6);
    g.beginPath(); g.ellipse(x, y, r * rnd(1, 1.7), r, 0, 0, TAU); g.fill();
  }
  return c.toDataURL('image/png');
}

// ───────── 모양 ─────────
// 삼각형을 (ox, oy, oz) 쪽이 겉이 되도록 스스로 뒤집어 쌓아요
function tri(P, a, b, c, ox, oy, oz) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  const back = (uy * vz - uz * vy) * ox + (uz * vx - ux * vz) * oy + (ux * vy - uy * vx) * oz < 0;
  const p = back ? c : b, q = back ? b : c;
  P.push(a[0], a[1], a[2], p[0], p[1], p[2], q[0], q[1], q[2]);
}
function four(P, a, b, c, d, ox, oy, oz) { tri(P, a, b, c, ox, oy, oz); tri(P, a, c, d, ox, oy, oz); }
function solid(P) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.computeVertexNormals(); // 꼭짓점을 나눠 쓰지 않아서 면마다 각이 져요
  return g;
}
function chipGeo() { // 모서리가 어긋난 납작한 나무 조각. 길이 1
  const P = [], h = 0.09;
  const t = [[-0.5, h, -0.2], [0.46, h, -0.3], [0.54, h, 0.16], [-0.3, h, 0.3]];
  const b = [[-0.44, -h, -0.26], [0.52, -h, -0.22], [0.4, -h, 0.24], [-0.4, -h, 0.22]];
  four(P, t[0], t[1], t[2], t[3], 0, 1, 0); four(P, b[0], b[1], b[2], b[3], 0, -1, 0);
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; four(P, t[i], t[j], b[j], b[i], t[i][0] + t[j][0], 0, t[i][2] + t[j][2]); }
  return solid(P);
}
function coinGeo() { // 엽전. 반지름 1, 가운데 네모 구멍, 바깥과 구멍 둘레는 도톰해요
  const P = [], N = 16;
  const at = (k, a, up) => {
    const hole = 0.34 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
    const r = k === 0 ? hole : k === 1 ? hole + 0.09 : k === 2 ? hole + 0.12 : k === 3 ? 0.8 : k === 4 ? 0.84 : 1;
    return [Math.cos(a) * r, up * (k === 2 || k === 3 ? 0.065 : 0.12), Math.sin(a) * r];
  };
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU, b = ((i + 1) / N) * TAU, m = (a + b) / 2, cx = Math.cos(m), cz = Math.sin(m);
    for (const up of [1, -1]) for (let k = 0; k < 5; k++) four(P, at(k, a, up), at(k + 1, a, up), at(k + 1, b, up), at(k, b, up), 0, up, 0);
    four(P, at(5, a, 1), at(5, b, 1), at(5, b, -1), at(5, a, -1), cx, 0, cz);
    four(P, at(0, a, 1), at(0, b, 1), at(0, b, -1), at(0, a, -1), -cx, 0, -cz);
  }
  return solid(P);
}
function leafGeo() { // 가운데가 접힌 댓잎. 길이 1(z 방향)
  const P = [], A = [0, 0, -0.5], C1 = [0, -0.012, -0.2], C2 = [0, 0, 0.12], E = [0, -0.06, 0.5];
  for (const s of [-1, 1]) {
    const e1 = [0.085 * s, 0.03, -0.22], e2 = [0.07 * s, 0.036, 0.12];
    tri(P, A, C1, e1, 0, 1, 0); four(P, C1, C2, e2, e1, 0, 1, 0); tri(P, C2, E, e2, 0, 1, 0);
  }
  return solid(P);
}
function mapleGeo() { // 다섯 갈래 단풍잎. 끝이 +z, 가운데가 살짝 패였어요
  const P = [], C = [0, -0.05, -0.04], R = [[0, 0.52], [26, 0.21], [52, 0.48], [82, 0.19], [112, 0.36], [150, 0.13], [180, 0.12]], o = [];
  for (let i = 0; i < R.length; i++) o.push(R[i]);
  for (let i = R.length - 2; i > 0; i--) o.push([360 - R[i][0], R[i][1]]);
  const at = (q) => { const a = (q[0] * Math.PI) / 180; return [Math.sin(a) * q[1], q[1] > 0.3 ? 0.05 : 0, Math.cos(a) * q[1]]; };
  for (let i = 0; i < o.length; i++) tri(P, C, at(o[i]), at(o[(i + 1) % o.length]), 0, 1, 0);
  tri(P, [0.02, 0, -0.1], [-0.02, 0, -0.1], [0, 0.04, -0.46], 0, 1, 0); // 꼭지
  return solid(P);
}
function quadGeo() { // x -1~1, y 0~1
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
}
function stripGeo(n) { // 긋는 방향으로 n칸 나눈 띠. x가 처음에서 끝(0~1), y가 바깥에서 안(0~1)
  const p = [], ix = [];
  for (let i = 0; i <= n; i++) {
    p.push(i / n, 0, 0, i / n, 1, 0);
    if (i < n) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix);
  return g;
}

// ───────── 스킬 그림의 모양 ─────────
// 자리와 밝기를 함께 쌓아요. 밝기가 0인 데는 안 보여서 끝이 스르르 사라져요
function sheet() {
  const P = [], C = [];
  const s = {
    tri(a, b, c, i, j, k) { P.push(...a, ...b, ...c); C.push(i, i, i, j, j, j, k, k, k); },
    four(a, b, c, d, i, j, k, l) { s.tri(a, b, c, i, j, k); s.tri(a, c, d, i, k, l); },
    done() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
      return g;
    },
  };
  return s;
}
function moonGeo() { // 땅과 나란히 누운 초승달. 너비 1, 볼록한 쪽이 앞(+z)
  const s = sheet(), N = 24, A = 1.22, q = 0.5 / Math.sin(A), IN = [0, 0.14, 0.46, 1], L = [0.3, 1, 0.36, 0];
  const th = (i) => ((i / N) * 2 - 1) * A, thin = (i) => 0.46 * Math.pow(Math.max(0, Math.cos((th(i) / A) * Math.PI * 0.5)), 0.75), dim = (i) => Math.min(1, (1 - Math.abs((i / N) * 2 - 1)) * 3.4);
  const p = (i, j) => { const a = th(i), r = 1 - thin(i) * IN[j]; return [Math.sin(a) * r * q, 0, (Math.cos(a) * r - 1) * q]; };
  for (let i = 0; i < N; i++) for (let j = 0; j < 3; j++) s.four(p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1), L[j] * dim(i), L[j] * dim(i + 1), L[j + 1] * dim(i + 1), L[j + 1] * dim(i));
  return s.done();
}
function windGeo() { // 둘레를 도는 바람 한 갈래. 반지름 1, 머리가 밝고 꼬리로 갈수록 옅어요
  const s = sheet(), N = 34, SPAN = 3.7, R = [1, 0.95, 0.8, 0.56], L = [0.2, 1, 0.3, 0];
  const p = (i, j) => { const u = i / N, a = u * SPAN, r = R[j] - (1 - u) * 0.1 * (1 - R[j]); return [Math.cos(a) * r, 0.14 * (R[j] - 0.56), Math.sin(a) * r]; };
  const l = (i, j) => { const u = i / N; return L[j] * Math.pow(u, 1.6) * Math.min(1, (1 - u) * 14); };
  for (let i = 0; i < N; i++) for (let j = 0; j < 3; j++) s.four(p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1), l(i, j), l(i + 1, j), l(i + 1, j + 1), l(i, j + 1));
  return s.done();
}
function crownGeo() { // 위로 튀어 오른 물 왕관. 밑 반지름 0.55, 높이 1
  const s = sheet(), N = 18, up = []; for (let i = 0; i < N; i++) up.push(i % 2 ? rnd(0.2, 0.36) : rnd(0.72, 1));
  const lo = (i) => { const a = (i / N) * TAU; return [Math.cos(a) * 0.55, 0, Math.sin(a) * 0.55]; };
  const hi = (i) => { const a = (i / N) * TAU, h = up[i % N], r = 0.6 + 0.42 * h; return [Math.cos(a) * r, h, Math.sin(a) * r]; };
  for (let i = 0; i < N; i++) { const j = i + 1; s.four(lo(i), lo(j), hi(j), hi(i), 0.85, 0.85, j % 2 ? 0.5 : 0.12, i % 2 ? 0.5 : 0.12); }
  return s.done();
}
function raysGeo() { // 바닥에서 솟는 빛 갈래. 반지름 1, 높이 1
  const s = sheet(), N = 12;
  for (let i = 0; i < N; i++) {
    const a = ((i + rnd(0.6)) / N) * TAU, r = rnd(0.3, 1), w = rnd(0.045, 0.12), h = rnd(0.45, 1), x = Math.cos(a) * r, z = Math.sin(a) * r;
    for (const t of [a, a + Math.PI / 2]) { const u = Math.cos(t) * w, v = Math.sin(t) * w; s.four([x - u, 0, z - v], [x + u, 0, z + v], [x + u * 0.3, h, z + v * 0.3], [x - u * 0.3, h, z - v * 0.3], 0.6, 0.6, 0, 0); }
  }
  return s.done();
}
function swordGeo() { // 날아가는 검. 길이 1쯤, 칼끝이 앞(+z)
  const s = sheet(), W = 0.05, H = 0.02, R = [[W, 0], [0, H], [-W, 0], [0, -H]];
  for (let i = 0; i < 4; i++) {
    const a = R[i], b = R[(i + 1) % 4], l = i % 2 ? 0.78 : 1;
    s.four([a[0], a[1], -0.2], [b[0], b[1], -0.2], [b[0], b[1], 0.4], [a[0], a[1], 0.4], l, l, l, l); s.tri([a[0], a[1], 0.4], [b[0], b[1], 0.4], [0, 0, 0.56], l, l, 1);
  }
  for (const y of [0.024, -0.024]) s.four([-0.14, y, -0.19], [0.14, y, -0.19], [0.1, y, -0.24], [-0.1, y, -0.24], 0.5, 0.5, 0.4, 0.4); // 날밑
  for (const t of [0, 1]) s.four(t ? [0, -0.02, -0.24] : [-0.02, 0, -0.24], t ? [0, 0.02, -0.24] : [0.02, 0, -0.24], t ? [0, 0.02, -0.42] : [0.02, 0, -0.42], t ? [0, -0.02, -0.42] : [-0.02, 0, -0.42], 0.3, 0.3, 0.22, 0.22); // 자루
  return s.done();
}
// 앞뒤로 이은 통. R은 [z, 가로, 세로, 높이, 밝기]의 줄이고 등이 밝고 배가 어두워요
function tube(s, R, N = 8) {
  const p = (q, i) => { const a = (i / N) * TAU; return [Math.cos(a) * q[1], q[3] + Math.sin(a) * q[2], q[0]]; }, l = (q, i) => q[4] * (0.62 + 0.38 * Math.sin((i / N) * TAU));
  for (let j = 0; j < R.length - 1; j++) for (let i = 0; i < N; i++) { const a = R[j], b = R[j + 1], k = i + 1; s.four(p(a, i), p(a, k), p(b, k), p(b, i), l(a, i), l(a, k), l(b, k), l(b, i)); }
}
function beadGeo() { // 뱀의 마디. 길이 1, 굵기 1. 등에 비늘 줄이 하나 있어요
  const s = sheet(); tube(s, [[-0.62, 0.2, 0.18, 0, 0.6], [-0.3, 0.46, 0.42, 0, 0.82], [0.05, 0.5, 0.46, 0, 1], [0.36, 0.44, 0.4, 0, 0.66], [0.62, 0.2, 0.18, 0, 0.45]]);
  s.four([-0.16, 0.47, -0.2], [0, 0.5, -0.42], [0.16, 0.47, -0.2], [0, 0.5, 0.3], 0.3, 0.3, 0.3, 0.3); return s.done();
}
function snakeGeo() { // 세모난 뱀 대가리. 코끝이 앞(+z), 길이 1쯤. 아래턱이 벌어졌어요
  const s = sheet();
  tube(s, [[-0.5, 0.2, 0.16, 0, 0.7], [-0.24, 0.42, 0.22, 0.03, 0.95], [0.02, 0.4, 0.22, 0.05, 1], [0.34, 0.2, 0.13, 0.06, 1], [0.54, 0.05, 0.05, 0.05, 0.9]]);
  tube(s, [[-0.2, 0.3, 0.06, -0.12, 0.55], [0.12, 0.26, 0.05, -0.2, 0.5], [0.42, 0.1, 0.03, -0.27, 0.45]], 6);
  for (const d of [-1, 1]) s.tri([0.1 * d, 0, 0.36], [0.15 * d, 0, 0.3], [0.12 * d, -0.19, 0.38], 1, 1, 1); // 독니
  return s.done();
}
function daggerGeo() { // 굵은 비도. 날이 앞(+z), 길이 1쯤
  const s = sheet();
  tube(s, [[-0.06, 0.05, 0.03, 0, 0.8], [0.04, 0.15, 0.04, 0, 1], [0.24, 0.1, 0.035, 0, 0.9], [0.66, 0, 0, 0, 1.3]], 4);
  tube(s, [[-0.36, 0.034, 0.034, 0, 0.4], [-0.06, 0.04, 0.04, 0, 0.55]], 6);
  for (let i = 0; i < 8; i++) { const p = (k, r) => { const a = (k / 8) * TAU; return [Math.cos(a) * r, 0, -0.44 + Math.sin(a) * r]; }; s.four(p(i, 0.05), p(i + 1, 0.05), p(i + 1, 0.09), p(i, 0.09), 0.6, 0.6, 0.9, 0.9); } // 고리
  return s.done();
}
function pikeGeo() { // 긴 창. 날이 앞(+z), 자루가 뒤로 길게
  const s = sheet();
  tube(s, [[0.02, 0.032, 0.026, 0, 0.8], [0.13, 0.115, 0.034, 0, 1], [0.3, 0.075, 0.03, 0, 0.92], [0.74, 0, 0, 0, 1.35]], 4);
  tube(s, [[-0.2, 0.012, 0.012, 0, 0.5], [-0.12, 0.075, 0.075, 0, 0.62], [0.02, 0.036, 0.036, 0, 0.95]], 6);
  tube(s, [[-1.9, 0, 0, 0, 0.5], [-1.84, 0.032, 0.032, 0, 0.75], [-1.74, 0.022, 0.022, 0, 0.4], [-0.1, 0.027, 0.027, 0, 0.55]], 5);
  return s.done();
}
function beamGeo(tail) { // 열십자로 겹친 빛 띠. z 0~1, 가운데가 밝아요. tail이면 0 쪽이 옅어져요
  const s = sheet(), a = tail ? 0 : 1, N = tail ? 4 : 1;
  for (let i = 0; i < N; i++) { const z0 = i / N, z1 = (i + 1) / N, l0 = lerp(a, 1, z0 * z0), l1 = lerp(a, 1, z1), w0 = tail ? lerp(0.25, 0.5, z0) : 0.5, w1 = tail ? lerp(0.25, 0.5, z1) : 0.5;
    for (const d of [-1, 1]) { s.four([0, 0, z0], [w0 * d, 0, z0], [w1 * d, 0, z1], [0, 0, z1], l0, 0, 0, l1); s.four([0, 0, z0], [0, w0 * d, z0], [0, w1 * d, z1], [0, 0, z1], l0, 0, 0, l1); } }
  return s.done();
}
function shadeGeo() { // 칼을 내지르는 사람. 키 1.7, 앞은 +z. 삿갓, 몸, 도포, 팔다리, 날리는 띠
  const s = sheet(), N = 6;
  const limb = (a, b, r0, r1, l0, l1) => {
    const d = V(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), u = V(0, 1, 0); if (Math.abs(d.y) > 0.9) u.set(1, 0, 0);
    const x = V().crossVectors(d, u).normalize(), y = V().crossVectors(x, d);
    const p = (o, r, i) => { const t = (i / N) * TAU, c = Math.cos(t) * r, n = Math.sin(t) * r; return [o[0] + x.x * c + y.x * n, o[1] + x.y * c + y.y * n, o[2] + x.z * c + y.z * n]; };
    for (let i = 0; i < N; i++) s.four(p(a, r0, i), p(a, r0, i + 1), p(b, r1, i + 1), p(b, r1, i), l0, l0, l1, l1);
  };
  limb([0, 1.66, 0.2], [0, 1.52, 0.17], 0.02, 0.4, 0.95, 0.6); limb([0, 1.54, 0.18], [0, 1.36, 0.14], 0.12, 0.09, 0.7, 0.7); // 갓과 머리
  limb([0, 1.36, 0.13], [0, 0.9, 0], 0.2, 0.14, 0.75, 0.6); limb([0, 0.9, 0], [0, 0.42, -0.14], 0.15, 0.33, 0.65, 0.12); // 몸과 도포 자락
  limb([0.08, 0.86, 0.02], [0.13, 0.5, 0.36], 0.09, 0.07, 0.6, 0.6); limb([0.13, 0.5, 0.36], [0.13, 0.03, 0.42], 0.07, 0.05, 0.6, 0.5); // 앞다리
  limb([-0.08, 0.86, -0.02], [-0.13, 0.47, -0.28], 0.09, 0.07, 0.6, 0.55); limb([-0.13, 0.47, -0.28], [-0.15, 0.05, -0.7], 0.07, 0.04, 0.55, 0.35); // 뒷다리
  limb([0.2, 1.3, 0.13], [0.32, 1.14, 0.4], 0.07, 0.055, 0.7, 0.75); limb([0.32, 1.14, 0.4], [0.24, 1.2, 0.72], 0.055, 0.04, 0.75, 0.85); // 내민 팔
  limb([-0.2, 1.3, 0.12], [-0.43, 1.12, -0.08], 0.07, 0.055, 0.65, 0.6); limb([-0.43, 1.12, -0.08], [-0.48, 1.28, -0.34], 0.055, 0.035, 0.6, 0.5);
  limb([0.24, 1.2, 0.68], [0.2, 1.27, 1.45], 0.03, 0.004, 1, 1); // 칼
  s.four([0.03, 1.42, 0.04], [0.03, 1.34, 0.04], [0.16, 1.36, -0.75], [0.16, 1.5, -0.75], 0.8, 0.8, 0, 0); return s.done(); // 띠
}
function petalGeo() { // 끝이 갈라진 꽃잎. 길이 1, 가운데가 살짝 접혔어요
  const P = [], A = [0, 0, -0.5], M = [0, -0.05, 0.05], N = [0, 0, 0.36];
  for (const s of [-1, 1]) { const a = [0.27 * s, 0.06, -0.12], b = [0.36 * s, 0.1, 0.16], c = [0.17 * s, 0.07, 0.5]; tri(P, A, M, a, 0, 1, 0); tri(P, M, b, a, 0, 1, 0); tri(P, M, N, b, 0, 1, 0); tri(P, N, c, b, 0, 1, 0); }
  return solid(P);
}

// ───────── 셰이더 ─────────
// pull: 화면에 보이는 자리와 크기는 그대로 두고 깊이만 m미터 카메라 쪽으로 당겨요(몸이나 땅에 파묻히지 않게)
const PULL = `
vec4 pull(vec4 mv, float m) {
  vec4 c = projectionMatrix * mv;
  float n = projectionMatrix[3][2] / (projectionMatrix[2][2] - 1.0);
  vec4 d = projectionMatrix * vec4(mv.xy, min(mv.z + m, -n * 1.1), 1.0);
  c.z = d.z / d.w * c.w;
  return c;
}
`;
const OUT = `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb *= gl_FragColor.a;
`;
// 빛 알갱이. aP 자리와 반지름, aV 꼬리와 종류(0 줄기, 1 둥근 번짐, 2 별빛), aC 색과 짙기, aX 돌림, 빛 더하기, 가운데 밝기, 당김
const GLOW_V = `
attribute vec4 aP;
attribute vec4 aV;
attribute vec4 aC;
attribute vec4 aX;
uniform float uH;
varying vec2 vQ;
varying float vL;
varying vec4 vC;
varying vec3 vK;
${PULL}
void main() {
  vec3 h = (viewMatrix * vec4(aP.xyz, 1.0)).xyz;
  vec3 mv;
  float px = 2.0 * max(0.05, -h.z) / (projectionMatrix[1][1] * uH);
  float s = aP.w > 0.0 ? max(aP.w, px * 1.25) : 0.0;
  float x = position.x;
  float y = position.y;
  if (aV.w < 0.5) {
    vec3 tl = (viewMatrix * vec4(aP.xyz - aV.xyz, 1.0)).xyz;
    vec3 vd = normalize(h);
    vec3 sd = cross(h - tl, vd);
    float sl = length(sd);
    sd = sl > 1e-4 ? sd / sl : vec3(1.0, 0.0, 0.0);
    vec3 fw = cross(vd, sd);
    mv = mix(tl, h, y) + fw * ((y * 2.0 - 1.0) * s) + sd * (x * s);
    vL = sl / max(s, 1e-4);
    vQ = vec2(x, mix(-1.0, vL + 1.0, y));
  } else {
    float c = cos(aX.x);
    float n = sin(aX.x);
    float z = y * 2.0 - 1.0;
    mv = h + vec3(x * c - z * n, x * n + z * c, 0.0) * s;
    vL = 0.0;
    vQ = vec2(x, z);
  }
  vC = aC;
  vK = vec3(aV.w, aX.y, aX.z);
  gl_Position = pull(vec4(mv, 1.0), aX.w);
}
`;
const GLOW_F = `
${DEEP}
varying vec2 vQ;
varying float vL;
varying vec4 vC;
varying vec3 vK;
void main() {
  vec3 c = vC.rgb;
  vec3 hot = vec3(1.0, 0.95, 0.84);
  float a = 0.0;
  if (vK.x < 0.5) {
    float t = vL > 0.05 ? clamp(vQ.y / vL, 0.0, 1.0) : 1.0;
    float w = mix(0.2, 1.0, t * t);
    float dy = vQ.y < 0.0 ? vQ.y : max(0.0, vQ.y - vL);
    float d = length(vec2(vQ.x / w, dy));
    float core = 1.0 - smoothstep(0.12, 0.62, d);
    float halo = max(0.0, 1.0 - d);
    a = (core + halo * halo * 0.6) * mix(0.06, 1.0, t);
    c = mix(c, hot, core * t * vK.z);
  } else if (vK.x < 1.5) {
    float d = length(vQ);
    float f = max(0.0, 1.0 - d);
    a = f * f * (1.6 - 0.6 * f);
    c = mix(c, hot, (1.0 - smoothstep(0.0, 0.5, d)) * vK.z);
  } else {
    vec2 q = abs(vQ);
    vec2 r = max(vec2(0.0), vec2(1.0) - q);
    r *= r;
    float f = max(0.0, 1.0 - length(vQ) * 2.4);
    a = r.x * (1.0 - smoothstep(0.0, 0.02 + 0.15 * r.x, q.y)) + r.y * (1.0 - smoothstep(0.0, 0.02 + 0.15 * r.y, q.x)) + f * f;
    c = mix(c, hot, clamp(a, 0.0, 1.0) * vK.z);
  }
  gl_FragColor = vec4(deep(c), clamp(a, 0.0, 1.0) * vC.a);
  ${OUT}
  gl_FragColor.rgb *= 1.0 - 0.35 * uDay * vK.y;
  gl_FragColor.a *= 1.0 - vK.y * (1.0 - 0.7 * uDay);
}
`;
// 먼지와 연기. aP 자리와 크기, aC 색과 짙기, aX 돌림, 삭은 정도, 무늬 번호, 당김
const PUFF_V = `
attribute vec4 aP;
attribute vec4 aC;
attribute vec4 aX;
varying vec2 vT;
varying vec4 vC;
varying float vE;
${PULL}
void main() {
  vec2 q = vec2(position.x, position.y * 2.0 - 1.0);
  vec2 o = vec2(mod(aX.z, 2.0), floor(aX.z * 0.5));
  float c = cos(aX.x);
  float n = sin(aX.x);
  vT = (o + q * 0.48 + 0.5) * 0.5;
  vC = aC;
  vE = aX.y;
  vec4 mv = viewMatrix * vec4(aP.xyz, 1.0);
  mv.xy += vec2(q.x * c - q.y * n, q.x * n + q.y * c) * aP.w;
  gl_Position = pull(mv, aX.w);
}
`;
const PUFF_F = `
uniform sampler2D uTex;
uniform float uAmb;
varying vec2 vT;
varying vec4 vC;
varying float vE;
void main() {
  vec4 t = texture2D(uTex, vT);
  float a = smoothstep(vE, vE + 0.3, t.r);
  float rim = a * (1.0 - smoothstep(vE + 0.16, vE + 0.5, t.r));
  vec3 c = vC.rgb * mix(0.62, 1.12, t.g) * uAmb;
  c = mix(c, c * vec3(0.46, 0.43, 0.42), rim * 0.55);
  gl_FragColor = vec4(c, a * vC.a);
  ${OUT}
}
`;
// 붓으로 한 바퀴 돌린 고리. aP 자리와 반지름, aC 색과 짙기, aX 흐른 정도, 씨앗, 눕기, 당김, aY 두께, 빛 더하기, 종류(1이면 땅에 깔리는 빛)
const RING_V = `
attribute vec4 aP;
attribute vec4 aC;
attribute vec4 aX;
attribute vec4 aY;
varying vec2 vQ;
varying vec4 vC;
varying vec4 vR;
varying float vA;
${PULL}
void main() {
  vec2 q = vec2(position.x, position.y * 2.0 - 1.0);
  vec4 mv;
  if (aX.z > 0.5) {
    mv = viewMatrix * vec4(aP.xyz + vec3(q.x, 0.0, -q.y) * aP.w, 1.0);
  } else {
    mv = viewMatrix * vec4(aP.xyz, 1.0);
    mv.xy += q * aP.w;
  }
  vQ = q;
  vC = aC;
  vR = vec4(aX.x, aX.y, max(aY.x, 0.001), aY.z);
  vA = aY.y;
  gl_Position = pull(mv, aX.w);
}
`;
const RING_F = `
${DEEP}
uniform sampler2D uTex;
varying vec2 vQ;
varying vec4 vC;
varying vec4 vR;
varying float vA;
void main() {
  float d = length(vQ);
  vec3 c = vC.rgb;
  float a = max(0.0, 1.0 - d);
  if (vR.w > 0.5) {
    a *= a;
  } else {
    float o = fract(atan(vQ.y, vQ.x + 1e-5) * 0.15915494 + vR.y);
    float b = texture2D(uTex, vec2(o * 2.0, d * 0.9 + vR.y)).r;
    float e = abs(d - 0.66) / (vR.z * mix(1.2, 0.5, o)) + (0.5 - b) * 0.8;
    a = 1.0 - smoothstep(0.5, 1.0, e);
    a *= smoothstep(0.0, 0.04, o) * (1.0 - smoothstep(0.92, 1.0, o));
    a *= smoothstep(vR.x * 0.9 - 0.2, vR.x * 0.9 + 0.12, b);
    c = mix(c, c * vec3(1.0, 0.7, 0.34), smoothstep(0.3, 0.95, e));
  }
  gl_FragColor = vec4(deep(c), a * vC.a);
  ${OUT}
  gl_FragColor.rgb *= 1.0 - 0.35 * uDay * vA;
  gl_FragColor.a *= 1.0 - vA * (1.0 - 0.7 * uDay);
}
`;
// 베기 자국. aP 자리와 크기, aA 각도, 두께, 휜 쪽, 흐른 정도(1이면 빛이 다 지워지고 1.45면 먹까지 사라져요), aC 색과 짙기, aX 씨앗, 당김, 먹 짙기, 휜 가운데가 맞은 자리에서 비켜난 정도
const CUT_V = `
attribute vec4 aP;
attribute vec4 aA;
attribute vec4 aC;
attribute vec4 aX;
varying vec4 vC;
varying vec4 vS;
varying float vI;
${PULL}
void main() {
  float u = position.x;
  float v = mix(-0.34, 1.22, position.y);
  float th = (u - 0.5) * 2.4;
  float R = aP.w * 0.54;
  float k = 2.62 * pow(max(u, 1e-4), 0.55) * pow(max(1.0 - u, 1e-4), 0.9);
  float r = R - aP.w * (0.012 + 0.165 * aA.y * k) * v;
  vec2 q = vec2(sin(th) * r, (cos(th) * r - R * aX.w) * 0.84 * aA.z);
  float c = cos(aA.x);
  float n = sin(aA.x);
  vec4 mv = viewMatrix * vec4(aP.xyz, 1.0);
  mv.xyz += vec3(q.x * c - q.y * n, q.x * n + q.y * c, (1.0 - cos(th)) * aP.w * 0.4);
  vC = aC;
  vS = vec4(u, v, aA.w, aX.x);
  vI = aX.z;
  gl_Position = pull(mv, aX.y);
}
`;
// head는 붓이 지나간 데까지, dry는 붓이 마른 정도. a가 크림빛 획이고 k가 그 밑에 남는 먹이에요
const CUT_F = `
uniform sampler2D uTex;
varying vec4 vC;
varying vec4 vS;
varying float vI;
void main() {
  float u = vS.x;
  float v = vS.y;
  float t = vS.z;
  float sd = vS.w;
  float b = texture2D(uTex, vec2(u * 0.85 + sd, v * 0.4 + sd * 3.7)).r;
  float g = texture2D(uTex, vec2(u * 3.0 - sd, v * 0.5 + sd)).g;
  float x = 1.0 - clamp(t / 0.42, 0.0, 1.0);
  float y = clamp((t - 0.36) / 0.64, 0.0, 1.0);
  float z = clamp((t - 0.5) / 0.95, 0.0, 1.0);
  float head = 1.27 * (1.0 - x * x * x);
  float lead = smoothstep(0.0, 0.06, head - u - (1.0 - b) * 0.2);
  float dry = smoothstep(0.28, 1.0, u) * 0.56 + t * 0.16;
  float a = lead * smoothstep(0.0, 0.16, u - mix(-0.3, 1.25, y * y) + (b - 0.35) * 0.34);
  a *= smoothstep(-0.07, 0.05, v + (g - 0.5) * 0.12) * (1.0 - smoothstep(0.5, 0.97, v + (0.5 - b) * 0.5));
  a *= smoothstep(dry - 0.14, dry + 0.12, b);
  float k = lead * smoothstep(0.0, 0.2, u - mix(-0.34, 1.3, z * z) + (b - 0.35) * 0.4);
  k *= smoothstep(-0.3, -0.05, v + (g - 0.5) * 0.12) * (1.0 - smoothstep(0.7, 1.0, v + (0.5 - b) * 0.4));
  k *= smoothstep(dry - 0.02, dry + 0.26, b) * vI;
  float mid = smoothstep(0.0, 0.26, v) * (1.0 - smoothstep(0.42, 0.9, v));
  vec3 rim = mix(vec3(1.0, 0.62, 0.2), vC.rgb, 0.3);
  vec3 cl = mix(rim, vC.rgb, clamp(mid * 1.3, 0.0, 1.0));
  cl = mix(cl, vec3(1.0, 0.97, 0.9), (1.0 - smoothstep(0.0, 0.22, head - u)) * x);
  a *= vC.a;
  k *= vC.a * (1.0 - a);
  float al = a + k;
  gl_FragColor = vec4((cl * a + vec3(0.012, 0.008, 0.005) * k) / max(al, 1e-4), al);
  ${OUT}
  gl_FragColor.a *= 1.0 - 0.22 * a;
}
`;

// ───────── 화면 글자 모양 ─────────
const EDGE = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]].map((d) => `${(d[0] * 0.075).toFixed(3)}em ${(d[1] * 0.075).toFixed(3)}em 0 INK`).join(','), edge = (c) => EDGE.replace(/INK/g, c);
const CSS = `
.f-layer{position:fixed;inset:0;overflow:hidden;pointer-events:none;z-index:0;-webkit-user-select:none;user-select:none}
.f-vig{position:absolute;inset:0;opacity:0;--f-vc:#17120d;background:radial-gradient(ellipse 62% 58% at 50% 48%,transparent 45%,var(--f-vc) 116%);will-change:opacity}
.f-num,.f-word{position:absolute;left:0;top:0;white-space:nowrap;opacity:0;visibility:hidden;isolation:isolate;will-change:transform,opacity;font-family:var(--fh,serif);line-height:1;color:#fff3d6}
.f-num{font-size:28px;text-shadow:${edge('#17120d')},0 .12em .16em rgba(0,0,0,.55)}
.f-n-gold{color:#f5c964}.f-n-heal{color:#bdf08d}.f-n-hurt{color:#ff7d55}.f-n-big{color:#ffd65c}.f-n-big.f-n-heal{color:#bdf08d}.f-n-big.f-n-hurt{color:#ff7d55}
.f-n-fire{color:#ff9a4a}.f-n-ice{color:#8fdcff}.f-n-bolt{color:#ffe45a}.f-n-venom{color:#b6f05a}.f-n-mate{color:#a8ecff}
.f-n-exp{color:#d9b8ff}.f-n-gold,.f-n-big{z-index:1}.f-n-crit{z-index:2;color:#ffb02e;letter-spacing:-.02em;text-shadow:${edge('#7a1408')},0 .1em 0 #3a0703,0 0 .5em rgba(255,70,20,.75)}
.f-word{z-index:3;font-size:58px;text-shadow:0 .035em 0 rgba(0,0,0,.6),0 0 .14em rgba(0,0,0,.45)}
.f-word b{display:block;font-weight:inherit;letter-spacing:.02em}
.f-word i{position:absolute;z-index:-1;left:-1.15em;right:-1.15em;top:50%;height:2.5em;margin-top:-1.25em;background:var(--f-ink) center/100% 100% no-repeat}
.f-w-sm{text-shadow:0 0 .1em #17120d,0 .04em .08em #17120d,0 0 .3em rgba(0,0,0,.6)}.f-w-gold,.f-w-big{color:#ffd65c}.f-w-heal{color:#c6f29b}.f-w-hurt{color:#ff8d66}
`;
const tags = (cls, head) => (cls ? String(cls).trim().split(/\s+/).map((c) => ' ' + head + c).join('') : '');

// ───────── 자리 돌려 쓰기 ─────────
// cap개를 미리 만들어 두는 통. 살아 있는 것은 늘 앞쪽 n개에 모여 있고, 꽉 차면 있던 것을 차례로 덮어써요
function pool(cap, make) {
  const a = []; for (let i = 0; i < cap; i++) a.push(make());
  let turn = 0;
  const p = {
    a, cap, n: 0,
    take() { if (p.n < cap) return a[p.n++]; turn = (turn + 1) % cap; return a[turn]; },
    drop(i) { const l = --p.n, t = a[i]; a[i] = a[l]; a[l] = t; }, // 뒤에서 앞으로 훑을 때만 불러요
  };
  return p;
}

export function makeFx(ctx) {
  const scene = ctx.scene, cam = ctx.cam;
  const GOLD = new THREE.Color('#ffd98a'), INK = new THREE.Color('#1d140c'), WHITE = new THREE.Color(1, 1, 1);
  const _a = V(), _b = V(), _c = V(), _r = V(), _f = V(), _p = V(), _s = V(), _o = { x: 0, y: 0, behind: false };
  const _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _m = new THREE.Matrix4();
  const RN = new Float32Array(64); for (let i = 0; i < 64; i++) RN[i] = Math.random();
  const uH = { value: 844 }, uAmb = { value: 1 }, uDay = { value: 0 }, uBrush = { value: brushTex() }, uPuff = { value: puffTex() };
  hook(ctx); const uDim = { value: 1 }; let lum = 0; // 스킬 빛의 짙기, 이번 프레임에 더한 빛의 합
  let T = rnd(50); // 효과 시각
  let clock = 0; // 글자 시각
  let warm = 4; // 처음 몇 프레임은 빈 것도 한 번씩 그려서, 첫 타격 때 셰이더를 엮느라 멈칫하지 않게 해요

  // ───────── 도우미 ─────────
  const paints = new Map();
  function colorOf(c) {
    if (c && c.isColor) return c;
    let k = paints.get(c);
    if (!k) { k = new THREE.Color(c); paints.set(c, k); }
    return k;
  }
  // Vector3, Object3D, 인형(root가 있는 것), {x, y, z}를 모두 세계 좌표로 바꿔요. 없으면 null
  function at(o, out) {
    if (!o) return null;
    if (o.isVector3) return out.copy(o);
    if (o.isObject3D) return o.getWorldPosition(out);
    if (o.root && o.root.isObject3D) return o.root.getWorldPosition(out);
    return out.set(o.x || 0, o.y || 0, o.z || 0);
  }
  const moves = (o) => (o && (o.isObject3D || (o.root && o.root.isObject3D)) ? o : null); // 따라다녀야 하는 것만
  function floorAt(x, z) {
    const w = ctx.world;
    if (w && w.groundY) { try { const y = w.groundY(x, z); if (Number.isFinite(y)) return y; } catch (e) { /* 아직 덜 만들어졌으면 0 */ } }
    return 0;
  }
  // 들판 카메라는 20미터 넘게 떨어져 있어서, 먼 알갱이는 조금 키워야 눈에 보여요. 대결 거리에서는 1
  function reach(p) { const d = cam.position.distanceTo(p); return Number.isFinite(d) ? Math.pow(clamp(d / 8, 1, 3.2), 0.7) : 1; }
  const count = (n) => (n > 0 ? Math.min(60, Math.max(1, Math.round(view.low ? n / 2 : n))) : 0);
  // 한꺼번에 스무 명이 맞아도 폰이 버티게, 통이 차오를수록 한 번에 꺼내는 수를 줄여요
  const thin = (m, p) => { const k = p.n / p.cap; return m < 2 || k < 0.35 ? m : Math.max(1, Math.round(m * lerp(1, 0.3, clamp((k - 0.35) / 0.65, 0, 1)))); };
  const doneQ = []; // 도착을 알릴 함수들. update 끝에 한꺼번에 불러요
  function fire(cb) { if (typeof cb === 'function') doneQ.push(cb); }

  // ───────── 그리는 묶음 ─────────
  const noRay = () => {};
  function dimmed(mt) { // 비치는 효과는 모두 uDim 하나로 옅어져요. 불투명한 것(용의 몸)은 그대로예요
    if (!mt || !mt.isShaderMaterial || !mt.transparent || !mt.premultipliedAlpha || mt.uniforms.uDim) return; const s = mt.fragmentShader, i = s.lastIndexOf('}'); if (i < 0) return;
    mt.uniforms.uDim = uDim; mt.fragmentShader = `uniform float uDim;\n${s.slice(0, i)}  gl_FragColor *= uDim;\n${s.slice(i)}`;
  }
  function lightStep(raw) { // 곁에 붉은 자리가 있거나 빛이 한꺼번에 너무 많이 겹치면 스킬 빛을 눌러요
    const L = LOUD.light, f = ctx.field; const near = !!(f && f.red && ctx.mode === 'field' && f.red()), to = !LOUD.on || !L.on ? 1 : Math.min(near ? L.near : 1, lum > L.most ? Math.max(L.least, L.most / lum) : 1);
    uDim.value = Math.abs(to - uDim.value) < 0.004 ? to : damp(uDim.value, to, L.pace, raw); lamp.sum = lum; lamp.dim = uDim.value; lamp.near = near; lum = 0;
  }
  function still(m, order) {
    m.frustumCulled = false; m.matrixAutoUpdate = false; m.castShadow = m.receiveShadow = false;
    m.visible = false; m.renderOrder = order; m.raycast = noRay; dimmed(m.material);
    scene.add(m); return m;
  }
  function upload(attr, len) { // 쓴 만큼만 올려요
    const r = attr._span || (attr._span = { start: 0, count: 0 });
    r.start = 0; r.count = len;
    attr.updateRanges.length = 0; attr.updateRanges.push(r); attr.needsUpdate = true;
  }
  const paint = (vertexShader, fragmentShader, uniforms) => new THREE.ShaderMaterial({
    vertexShader, fragmentShader, uniforms, transparent: true, depthWrite: false, premultipliedAlpha: true, side: THREE.DoubleSide, toneMapped: false, fog: false,
  });
  // 모양 하나를 cap번까지 찍는 묶음. parts는 [이름, 칸 수]이고 한 프레임에 한 번만 올려요
  function batch(geo, cap, parts, mat, order) {
    let stride = 0; for (const p of parts) stride += p[1];
    const data = new Float32Array(cap * stride), ib = new THREE.InstancedInterleavedBuffer(data, stride, 1), g = new THREE.InstancedBufferGeometry();
    ib.setUsage(THREE.DynamicDrawUsage);
    g.setIndex(geo.index); g.setAttribute('position', geo.getAttribute('position'));
    let off = 0; for (const p of parts) { g.setAttribute(p[0], new THREE.InterleavedBufferAttribute(ib, p[1], off)); off += p[1]; }
    g.instanceCount = 0;
    const mesh = still(new THREE.Mesh(g, mat), order);
    const b = {
      data, n: 0,
      next() { return b.n < cap ? b.n++ * stride : -1; },
      end() {
        let n = b.n; b.n = 0;
        if (!n && warm > 0) { data.fill(0, 0, stride); n = 1; }
        g.instanceCount = n; mesh.visible = n > 0;
        if (n) upload(ib, n * stride);
      },
    };
    return b;
  }
  const quad = quadGeo();
  const PF = batch(quad, 170, [['aP', 4], ['aC', 4], ['aX', 4]], paint(PUFF_V, PUFF_F, { uTex: uPuff, uAmb }), 10);
  const RB = batch(quad, 110, [['aP', 4], ['aC', 4], ['aX', 4], ['aY', 4]], paint(RING_V, RING_F, { uTex: uBrush, uDay }), 11);
  const CB = batch(stripGeo(40), 18, [['aP', 4], ['aA', 4], ['aC', 4], ['aX', 4]], paint(CUT_V, CUT_F, { uTex: uBrush }), 12);
  const GB = batch(quad, 1500, [['aP', 4], ['aV', 4], ['aC', 4], ['aX', 4]], paint(GLOW_V, GLOW_F, { uH, uDay }), 13);

  // 메시를 여러 번 찍는 묶음(부스러기, 엽전, 댓잎)
  function swarm(geo, mat, cap) {
    const m = new THREE.InstancedMesh(geo, mat, cap);
    m.setColorAt(0, WHITE); // 색 칸을 미리 만들어요
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceColor.setUsage(THREE.DynamicDrawUsage);
    m.count = 0;
    return still(m, 0);
  }
  function put(m, i, x, y, z, s, c, l) { // 돌림은 _q에 넣어 두고 불러요
    _m.compose(_p.set(x, y, z), _q, _s.set(s, s, s)).toArray(m.instanceMatrix.array, i * 16);
    const a = m.instanceColor.array; a[i * 3] = c.r * l; a[i * 3 + 1] = c.g * l; a[i * 3 + 2] = c.b * l;
  }
  function show(m, n) {
    if (!n && warm > 0) { m.instanceMatrix.array.fill(0, 0, 16); m.instanceMatrix.array[15] = 1; n = 1; }
    m.count = n; m.visible = n > 0;
    if (n) { upload(m.instanceMatrix, n * 16); upload(m.instanceColor, n * 3); }
  }

  // 빛 알갱이 하나 적기. kind 0은 (tx, ty, tz)만큼 꼬리가 달린 줄기, 1은 둥근 번짐, 2는 별빛. add가 1에 가까울수록 빛처럼 더해져요
  function glow(x, y, z, s, tx, ty, tz, kind, c, a, rot, add, core, near) {
    const o = GB.next(); if (o < 0) return; lum += a * add * s * s;
    const d = GB.data;
    d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = s;
    d[o + 4] = tx; d[o + 5] = ty; d[o + 6] = tz; d[o + 7] = kind;
    d[o + 8] = c.r; d[o + 9] = c.g; d[o + 10] = c.b; d[o + 11] = a;
    d[o + 12] = rot; d[o + 13] = add; d[o + 14] = core; d[o + 15] = near;
  }
  // 고리 하나 적기. disc가 1이면 고리 대신 둥글게 깔리는 빛
  function halo(x, y, z, r, k, seed, flat, c, a, th, add, disc, near) {
    const o = RB.next(); if (o < 0) return; lum += a * add * r * r * (disc ? 0.5 : 0.25);
    const d = RB.data;
    d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = disc ? r : r / 0.66;
    d[o + 4] = c.r; d[o + 5] = c.g; d[o + 6] = c.b; d[o + 7] = a;
    d[o + 8] = k; d[o + 9] = seed; d[o + 10] = flat; d[o + 11] = near;
    d[o + 12] = th; d[o + 13] = add; d[o + 14] = disc; d[o + 15] = 0;
  }

  // ───────── 쇠 불티 ─────────
  const SP = pool(view.low ? 130 : 220, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, life: 1, s: 0, fl: 0, add: 0, hot: 0, c: GOLD }));
  function fleck(x, y, z, vx, vy, vz, s, life, fl, c, add, hot, wait) {
    const p = SP.take();
    p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.t = -wait; p.life = life; p.s = s; p.fl = fl; p.c = c; p.add = add; p.hot = hot;
  }
  function spark(p, o) {
    const { n = 14, color = '#ffd9a0', power = 1 } = o || {};
    if (!at(p, _a)) return;
    const x = _a.x, y = _a.y, z = _a.z, k = reach(_a), c = colorOf(color), pw = Math.pow(clamp(power, 0.2, 4), 0.6), fl = floorAt(x, z);
    for (let i = thin(count(n), SP); i > 0; i--) {
      const a = rnd(TAU), u = rnd(-0.35, 1), h = Math.sqrt(1 - u * u), v = rnd(2.4, 7) * pw;
      fleck(x, y, z, Math.cos(a) * h * v, u * v * 0.8 + 1.1, Math.sin(a) * h * v, rnd(0.008, 0.017) * k, rnd(0.25, 0.45), fl, c, 0.65, 1, 0);
    }
    star(null, x, y, z, 0.2 * pw * k, 0.13, c, 0.5); // 부딪힌 자리에 짧은 별빛
  }
  function moveSparks(dt) {
    const dr = Math.exp(-1.8 * dt);
    for (let i = SP.n - 1; i >= 0; i--) {
      const s = SP.a[i]; s.t += dt;
      if (s.t < 0) continue;
      const k = s.t / s.life;
      if (k >= 1) { SP.drop(i); continue; }
      s.vx *= dr; s.vz *= dr; s.vy = s.vy * dr - 12 * dt;
      s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
      if (s.y < s.fl + 0.02 && s.vy < 0) { s.y = s.fl + 0.02; s.vy *= -0.4; s.vx *= 0.6; s.vz *= 0.6; }
      const e = Math.min(s.t, 0.05) * (1 - k * 0.4);
      glow(s.x, s.y, s.z, s.s * (1 - k * 0.5), s.vx * e, s.vy * e, s.vz * e, 0, s.c, Math.pow(1 - k, 0.7), 0, s.add, s.hot * (1 - k), 0.3);
    }
  }

  // ───────── 작은 빛 점: 기운이 닿은 자리, 가면 조각 뒤에 흩날리는 금빛 ─────────
  const MO = pool(130, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, life: 1, s: 0, a: 1, grow: 0, c: GOLD }));
  function mote(x, y, z, vx, vy, vz, s, life, c, a, grow) {
    const m = MO.take();
    m.x = x; m.y = y; m.z = z; m.vx = vx; m.vy = vy; m.vz = vz; m.t = 0; m.life = life; m.s = s; m.c = c; m.a = a; m.grow = grow;
  }
  function moveMotes(dt) {
    const dr = Math.exp(-2.6 * dt);
    for (let i = MO.n - 1; i >= 0; i--) {
      const m = MO.a[i]; m.t += dt;
      const k = m.t / m.life;
      if (k >= 1) { MO.drop(i); continue; }
      m.vx *= dr; m.vy *= dr; m.vz *= dr;
      m.x += m.vx * dt; m.y += m.vy * dt; m.z += m.vz * dt;
      glow(m.x, m.y, m.z, m.s * (1 + m.grow * k), 0, 0, 0, 1, m.c, m.a * (1 - k) * (1 - k), 0, 0.65, 0.8, 0.45);
    }
  }

  // ───────── 반짝 ─────────
  const ST = pool(20, () => ({ o: null, p: V(), t: 0, life: 1, s: 0, rot: 0, near: 0, c: GOLD }));
  function star(o, x, y, z, s, secs, c, near) {
    const g = ST.take();
    g.o = o; g.p.set(x, y, z); g.t = 0; g.life = Math.max(0.03, secs); g.s = s; g.c = c; g.near = near; g.rot = rnd(-0.35, 0.35);
  }
  function glint(target, o) {
    const { secs = 0.3, size = 0.5, color = '#ffe9b0' } = o || {};
    if (!at(target, _a)) return;
    star(moves(target), _a.x, _a.y, _a.z, size * 0.62 * (1 + (reach(_a) - 1) * 0.35), secs, colorOf(color), 1.4);
  }
  function moveStars(dt) {
    for (let i = ST.n - 1; i >= 0; i--) {
      const s = ST.a[i]; s.t += dt;
      const k = s.t / s.life;
      if (k >= 1) { s.o = null; ST.drop(i); continue; }
      if (s.o) at(s.o, s.p);
      const e = Math.sin(Math.PI * Math.pow(k, 0.55)), z = s.s * (0.35 + 0.65 * e), p = s.p;
      glow(p.x, p.y, p.z, z * 0.6, 0, 0, 0, 1, s.c, e * 0.45, 0, 0.75, 0.2, s.near);
      glow(p.x, p.y, p.z, z * 0.6, 0, 0, 0, 2, s.c, e * 0.7, s.rot + 0.785 - k * 0.6, 0.5, 0.8, s.near);
      glow(p.x, p.y, p.z, z, 0, 0, 0, 2, s.c, e, s.rot + k * 0.9, 0.35, 1, s.near);
    }
  }

  // ───────── 먼지와 연기 ─────────
  const PU = pool(view.low ? 60 : 96, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, life: 1, s0: 0, s1: 0, rot: 0, w: 0, cell: 0, a: 1, drag: 3, c: WHITE }));
  function puff(x, y, z, vx, vy, vz, s0, s1, life, c, a, drag) {
    const p = PU.take();
    p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.t = 0; p.life = life; p.s0 = s0; p.s1 = s1; p.c = c; p.a = a; p.drag = drag;
    p.rot = rnd(-0.6, 0.6); p.w = rnd(-0.6, 0.6); p.cell = rint(0, 3);
  }
  function dust(p, o) {
    const { n = 8, size = 1, color = '#b9a98a' } = o || {};
    if (!at(p, _a)) return;
    const x = _a.x, z = _a.z, y = Math.max(_a.y, floorAt(x, z)), k = size * reach(_a), c = colorOf(color), off = rnd(TAU), m = thin(count(n), PU);
    for (let i = 0; i < m; i++) {
      const a = off + ((i + rnd(0.7)) / m) * TAU, v = rnd(0.7, 1.8) * size, s = rnd(0.75, 1.2) * k;
      puff(x + Math.cos(a) * 0.1 * size, y + 0.08 * k, z + Math.sin(a) * 0.1 * size, Math.cos(a) * v, rnd(0.2, 0.75) * size, Math.sin(a) * v, 0.1 * s, 0.3 * s, rnd(0.42, 0.75), c, 0.62, 3.4);
    }
  }
  function smoke(p, o) {
    const { n = 14, color = '#f1ece0' } = o || {};
    if (!at(p, _a)) return;
    const x = _a.x, z = _a.z, fl = floorAt(x, z), y = _a.y - fl < 0.45 ? fl + 0.8 : _a.y; // 발밑을 받으면 몸 가운데로 올려요
    const k = 1 + (reach(_a) - 1) * 0.25, c = colorOf(color);
    for (let i = thin(count(n), PU); i > 0; i--) {
      const a = rnd(TAU), u = rnd(-0.6, 0.8), h = Math.sqrt(1 - u * u), v = rnd(1.1, 2.6), cx = Math.cos(a) * h, cz = Math.sin(a) * h;
      puff(x + cx * 0.16, Math.max(fl + 0.14, y + u * 0.55), z + cz * 0.16, cx * v, u * v * 0.7 + 0.4, cz * v, rnd(0.2, 0.3) * k, rnd(0.44, 0.7) * k, rnd(0.5, 0.88), c, 0.9, 4.6);
    }
    gust(x, y, z, 2.8, 2.4);
  }
  function movePuffs(dt) {
    const d = PF.data;
    for (let i = PU.n - 1; i >= 0; i--) {
      const p = PU.a[i]; p.t += dt;
      const k = p.t / p.life;
      if (k >= 1) { PU.drop(i); continue; }
      const dr = Math.exp(-p.drag * dt);
      p.vx *= dr; p.vz *= dr; p.vy = p.vy * dr + 0.5 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rot += p.w * dt;
      const o = PF.next(); if (o < 0) continue;
      const s = lerp(p.s0, p.s1, ease.out3(k));
      d[o] = p.x; d[o + 1] = p.y; d[o + 2] = p.z; d[o + 3] = s;
      d[o + 4] = p.c.r; d[o + 5] = p.c.g; d[o + 6] = p.c.b; d[o + 7] = p.a * Math.min(1, p.t * 24) * (1 - k * k * k);
      d[o + 8] = p.rot; d[o + 9] = 0.04 + 0.74 * Math.pow(k, 1.5); d[o + 10] = p.cell; d[o + 11] = 0.12 + s * 0.4;
    }
  }

  // ───────── 고리 ─────────
  const RG = pool(28, () => ({ x: 0, y: 0, z: 0, r: 1, t: 0, life: 1, seed: 0, flat: 0, c: GOLD }));
  function ring(p, o) {
    const { color = '#fff2cc', size = 1.6, secs = 0.35, flat = false } = o || {};
    if (!at(p, _a)) return;
    const r = RG.take();
    r.x = _a.x; r.z = _a.z; r.y = flat ? floorAt(_a.x, _a.z) + 0.035 : _a.y;
    r.r = size / 2; r.t = 0; r.life = Math.max(0.05, secs); r.seed = Math.random(); r.flat = flat ? 1 : 0; r.c = colorOf(color);
    if (size > 1.2) gust(r.x, r.y + 0.3, r.z, size, size);
  }
  function moveRings(dt) {
    for (let i = RG.n - 1; i >= 0; i--) {
      const r = RG.a[i]; r.t += dt;
      const k = r.t / r.life;
      if (k >= 1) { RG.drop(i); continue; }
      const e = ease.out3(k);
      halo(r.x, r.y, r.z, r.r * (0.2 + 0.8 * e), k, r.seed, r.flat, r.c, 1 - k * k * k, lerp(0.2, 0.07, e), 0.3, 0, r.flat ? 0.3 : 0.6);
    }
  }

  // ───────── 베기 자국 ─────────
  const CT = pool(18, () => ({ x: 0, y: 0, z: 0, ang: 0, size: 1, w: 1, flip: 1, t: 0, life: 1, seed: 0, c: WHITE }));
  function slash(p, o) {
    const { angle = 0, size = 1.7, color = '#fff6dd', secs = 0.22, width = 1 } = o || {};
    if (CT.n >= (view.low ? 6 : 10) && size < 2) return; // 붐빌 때는 작은 획부터 쉬어요
    if (!at(p, _a)) return;
    const c = CT.take(), x = _a.x, y = _a.y, z = _a.z, k = reach(_a), cs = Math.cos(angle), sn = Math.sin(angle);
    c.x = x; c.y = y; c.z = z; c.ang = angle; c.size = size; c.w = width; c.t = 0; c.life = Math.max(0.05, secs); c.seed = Math.random(); c.c = colorOf(color);
    c.flip = cs < -1e-6 ? -1 : 1; // 오른쪽에서 왼쪽으로 그어도 호는 위로 휘어요
    // 붓끝에서 튀는 먹물 몇 방울. 긋는 쪽(화면 기준)으로 날아가요
    const m = cam.matrixWorld.elements, dx = m[0] * cs + m[4] * sn, dy = m[1] * cs + m[5] * sn, dz = m[2] * cs + m[6] * sn, fl = floorAt(x, z);
    for (let i = count(4); i > 0; i--) {
      const r = size * rnd(0.2, 0.46), v = size * rnd(1.5, 3);
      fleck(x + dx * r, y + dy * r + rnd(-0.06, 0.1), z + dz * r, dx * v + rnd(-0.5, 0.5), dy * v + rnd(-0.2, 0.9), dz * v + rnd(-0.5, 0.5), rnd(0.009, 0.018) * k, rnd(0.24, 0.4), fl, INK, 0, 0, secs * 0.25);
    }
    gust(x, y, z, size * 1.5, size * 1.5);
  }
  function moveCuts(dt) {
    const d = CB.data, across = 2 * Math.tan((cam.fov * Math.PI) / 360) * Math.min(cam.aspect, 0.8); // 1미터 앞에서 보이는 폭
    for (let i = CT.n - 1; i >= 0; i--) {
      const c = CT.a[i]; c.t += dt;
      const k = c.t / c.life;
      if (k >= 1.45) { CT.drop(i); continue; }
      const o = CB.next(); if (o < 0) continue;
      // 카메라가 바짝 다가와도 획이 화면 폭의 4분의 1을 넘지 않게 굵기를 눌러요. 아주 큰 획은 비켜 휘지 않고 맞은 자리를 곧장 지나가요
      const dist = _a.set(c.x, c.y, c.z).distanceTo(cam.position), thick = Math.min(0.012 + 0.165 * c.w, (0.347 * dist * across) / Math.max(0.1, c.size));
      d[o] = c.x; d[o + 1] = c.y; d[o + 2] = c.z; d[o + 3] = c.size * (0.92 + 0.1 * Math.min(1, k * 2.2));
      d[o + 4] = c.ang; d[o + 5] = Math.max(0.05, (thick - 0.012) / 0.165); d[o + 6] = c.flip; d[o + 7] = k;
      d[o + 8] = c.c.r; d[o + 9] = c.c.g; d[o + 10] = c.c.b; d[o + 11] = 1;
      d[o + 12] = c.seed; d[o + 13] = 0.7; d[o + 14] = 0.62; d[o + 15] = lerp(0.74, 1 - 0.694 * thick, smooth(2.4, 3.2, c.size));
    }
  }

  // ───────── 기운과 엽전이 따라가는 곳 ─────────
  // 한 번 부를 때마다 하나. 출발지와 도착지를 프레임마다 한 번만 재고, 다 닿으면 onEnd를 불러요
  const JB = pool(72, () => ({ from: null, to: null, fp: V(), tp: V(), t: 0, end: 0, cb: null }));
  const FL = pool(view.low ? 160 : 260, () => ({ j: null, dx: 0, dy: 0, dz: 0, r: 0, d: 0, u: 1, s: 0, qx: 0, qy: 0, qz: 0, fresh: true, c: GOLD }));
  const COIN = view.low ? 48 : 80, CN = pool(COIN, () => ({ j: null, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, sx: 0, sy: 0, sz: 0, ax: V(1, 0, 0), ang: 0, w: 0, t: 0, tb: 0, tf: 1, s: 0, fl: 0 }));
  function job(from, to, end, cb) {
    if (JB.n >= JB.cap) endJob(0);
    const j = JB.take();
    j.from = moves(from); j.to = moves(to); at(from, j.fp); at(to, j.tp); j.t = 0; j.end = end; j.cb = cb;
    return j;
  }
  function endJob(i) {
    const j = JB.a[i];
    for (let k = FL.n - 1; k >= 0; k--) if (FL.a[k].j === j) FL.drop(k);
    for (let k = CN.n - 1; k >= 0; k--) if (CN.a[k].j === j) CN.drop(k);
    fire(j.cb); j.cb = null; j.from = null; j.to = null;
    JB.drop(i);
  }
  function moveJobs(dt) { for (let i = 0; i < JB.n; i++) { const j = JB.a[i]; j.t += dt; if (j.from) at(j.from, j.fp); if (j.to) at(j.to, j.tp); } }
  function closeJobs() { for (let i = JB.n - 1; i >= 0; i--) if (JB.a[i].t >= JB.a[i].end) endJob(i); }

  function flow(from, to, o) {
    const { n = 10, color = '#ffe08a', secs = 0.7, onEnd = null } = o || {};
    if (!at(from, _a) || !at(to, _b)) { fire(onEnd); return; }
    const len = Math.max(0.12, secs), j = job(from, to, len, onEnd), k = reach(_a), c = colorOf(color), m = thin(count(n), FL), off = rnd(TAU);
    for (let i = 0; i < m; i++) {
      const f = FL.take(), u = 1 - (2 * (i + 0.5)) / m, a = off + i * 2.39996, h = Math.sqrt(1 - u * u), last = i === m - 1;
      f.j = j; f.c = c; f.fresh = true;
      f.dx = Math.cos(a) * h; f.dy = u * 0.8 + 0.25; f.dz = Math.sin(a) * h; // 둥글게 고루 퍼져요
      f.r = rnd(0.32, 0.6) * (0.55 + 0.45 * k); f.s = rnd(0.02, 0.036) * k;
      f.d = (last ? 0.28 : rnd(0.28)) * len; f.u = (last ? 0.72 : rnd(0.62, 0.72)) * len; // 하나둘 차례로 닿고, 마지막 하나가 딱 secs에 닿아요
    }
  }
  function moveFlow(dt) {
    const lag = 1 - Math.exp(-20 * dt);
    for (let i = FL.n - 1; i >= 0; i--) {
      const f = FL.a[i], j = f.j, t = (j.t - f.d) / f.u, A = j.fp, Z = j.tp;
      if (t <= 0) continue;
      if (t >= 1) { mote(Z.x, Z.y, Z.z, 0, 0, 0, f.s * 3, 0.17, f.c, 0.5, 0.6); FL.drop(i); continue; }
      // 앞쪽에서는 동그랗게 퍼지고(b), 뒤쪽에서는 휘어 돌며 점점 빠르게 빨려 들어가요(k)
      const b = t < 0.42 ? 1 - Math.pow(1 - t / 0.42, 3) : 1, k = t < 0.2 ? 0 : Math.pow((t - 0.2) / 0.8, 1.6), m = 1 - k;
      const w0 = m * m, w1 = 2 * m * k, w2 = k * k, r = f.r * (b * w0 + 2.1 * w1), s = w0 + w1;
      const x = A.x * s + f.dx * r + Z.x * w2, y = A.y * s + f.dy * r + f.r * 0.6 * w1 + Z.y * w2, z = A.z * s + f.dz * r + Z.z * w2;
      if (f.fresh) { f.fresh = false; f.qx = x; f.qy = y; f.qz = z; }
      f.qx += (x - f.qx) * lag; f.qy += (y - f.qy) * lag; f.qz += (z - f.qz) * lag;
      let tx = x - f.qx, ty = y - f.qy, tz = z - f.qz;
      const tl = Math.sqrt(tx * tx + ty * ty + tz * tz), top = f.s * 20;
      if (tl > top) { const q = top / tl; tx *= q; ty *= q; tz *= q; }
      glow(x, y, z, f.s * (0.75 + 0.5 * Math.sin(t * Math.PI)), tx, ty, tz, 0, f.c, Math.min(1, t * 9), 0, 0.5, 0.9, 0.35);
    }
  }

  // ───────── 날아가는 암기(단검, 침) ─────────
  const DART = view.low ? 60 : 110, blade = new THREE.ConeGeometry(0.03, 0.34, 4); blade.rotateX(Math.PI / 2); blade.scale(1, 0.4, 1); // 뾰족한 쪽이 앞(+z)
  const dartMesh = swarm(blade, new THREE.MeshBasicMaterial({ toneMapped: false, fog: false }), DART), AHEAD = V(0, 0, 1), STEEL = new THREE.Color('#dfe8ee');
  const DT = pool(DART, () => ({ a: V(), b: V(), t: 0, secs: 1, s: 1, c: GOLD }));
  function dart(from, to, o) { // secs초 뒤에 to에 닿아요. off: 맞는 자리가 흩어지는 폭
    const { secs = 0.16, color = '#e8f1ff', size = 1, off = 0.1 } = o || {}; if (!at(from, _a) || !at(to, _b)) return;
    const d = DT.take(); d.a.copy(_a); d.b.set(_b.x + rnd(-off, off), _b.y + rnd(-off, off), _b.z); d.t = 0; d.secs = secs > 0.03 ? secs : 0.03; d.s = size * reach(_a); d.c = colorOf(color);
  }
  function moveDarts(dt) {
    for (let i = DT.n - 1; i >= 0; i--) { const d = DT.a[i]; d.t += dt; if (d.t >= d.secs) DT.drop(i); }
    for (let i = 0; i < DT.n; i++) {
      const d = DT.a[i], k = d.t / d.secs; _c.copy(d.b).sub(d.a); if (_c.lengthSq() < 1e-6) _c.copy(AHEAD); _c.normalize(); _q.setFromUnitVectors(AHEAD, _c);
      const x = lerp(d.a.x, d.b.x, k), y = lerp(d.a.y, d.b.y, k), z = lerp(d.a.z, d.b.z, k), l = 0.55 * d.s * Math.min(1, k * 4);
      put(dartMesh, i, x, y, z, d.s, STEEL, 1); glow(x, y, z, 0.03 * d.s, _c.x * l, _c.y * l, _c.z * l, 0, d.c, 0.8, 0, 0.5, 0.8, 0.35);
    }
    show(dartMesh, DT.n);
  }

  const coinMesh = swarm(coinGeo(), new THREE.MeshMatcapMaterial({ matcap: coinCap(), toneMapped: false, fog: false }), COIN);
  function coins(p, to, o) {
    const { n = 5, onEnd = null } = o || {}, goal = to || p;
    if (!at(p, _a) || !at(goal, _b)) { fire(onEnd); return; }
    const j = job(p, goal, 0, onEnd), x = _a.x, y = _a.y, z = _a.z, k = reach(_a), fl = floorAt(x, z), m = thin(Math.min(24, count(n)), CN);
    for (let i = 0; i < m; i++) {
      const c = CN.take(), a = rnd(TAU), v = rnd(0.5, 1.4) * (0.6 + 0.4 * k), b = rnd(TAU);
      c.j = j; c.x = c.sx = x; c.y = c.sy = y; c.z = c.sz = z;
      c.vx = Math.cos(a) * v; c.vz = Math.sin(a) * v; c.vy = rnd(2.7, 4.1) * (0.75 + 0.25 * k);
      c.ax.set(Math.cos(b), rnd(-0.35, 0.35), Math.sin(b)).normalize(); c.ang = rnd(TAU); c.w = rnd(12, 22);
      c.s = rnd(0.054, 0.064) * k; c.fl = fl;
      c.t = -i * 0.02; c.tb = rnd(0.36, 0.5) + i * 0.03; c.tf = rnd(0.3, 0.38); // tb까지 튀어 오르고, 그 뒤 tf초 동안 날아가요
      j.end = Math.max(j.end, i * 0.02 + c.tb + c.tf);
    }
  }
  function moveCoins(dt) {
    for (let i = CN.n - 1; i >= 0; i--) {
      const c = CN.a[i]; c.t += dt; c.ang += c.w * dt;
      if (c.t < 0) continue;
      if (c.t < c.tb) {
        c.vy -= 13 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt;
        if (c.y < c.fl + c.s && c.vy < 0) { c.y = c.fl + c.s; c.vy *= -0.5; c.vx *= 0.6; c.vz *= 0.6; }
        c.sx = c.x; c.sy = c.y; c.sz = c.z;
      } else {
        const q = (c.t - c.tb) / c.tf, Z = c.j.tp;
        if (q >= 1) { mote(Z.x, Z.y, Z.z, 0, 0, 0, c.s * 1.9, 0.2, GOLD, 0.7, 0.5); CN.drop(i); continue; }
        const k = Math.pow(q, 1.5), m = 1 - k, w0 = m * m, w1 = 2 * m * k, w2 = k * k;
        c.x = c.sx * (w0 + w1) + c.vx * 0.3 * w1 + Z.x * w2; c.y = c.sy * (w0 + w1) + 0.7 * w1 + Z.y * w2; c.z = c.sz * (w0 + w1) + c.vz * 0.3 * w1 + Z.z * w2;
      }
    }
    for (let i = 0; i < CN.n; i++) {
      const c = CN.a[i], s = c.t < 0 ? 0 : c.t < c.tb ? c.s * Math.min(1, 0.4 + c.t * 8) : c.s * (1 - 0.4 * clamp((c.t - c.tb) / c.tf, 0, 1));
      _q.setFromAxisAngle(c.ax, c.ang); put(coinMesh, i, c.x, c.y, c.z, s, WHITE, 1);
    }
    show(coinMesh, CN.n);
  }

  // ───────── 나무 부스러기 ─────────
  const CHIP = view.low ? 90 : 160, CH = pool(CHIP, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, ax: V(1, 0, 0), ang: 0, w: 0, t: 0, life: 1, s: 0, fl: 0, hit: 0, l: 1, c: GOLD }));
  const chipMesh = swarm(chipGeo(), new THREE.MeshLambertMaterial({ emissive: '#2a1a0c', emissiveIntensity: 0.7, fog: false }), CHIP);
  function chips(p, o) {
    const { n = 8, color = '#a8814f', power = 1 } = o || {};
    if (!at(p, _a)) return;
    const x = _a.x, y = _a.y, z = _a.z, k = reach(_a), c = colorOf(color), pw = Math.pow(clamp(power, 0.2, 4), 0.6), fl = floorAt(x, z);
    for (let i = thin(count(n), CH); i > 0; i--) {
      const h = CH.take(), a = rnd(TAU), v = rnd(0.8, 2.9) * pw;
      h.x = x + rnd(-0.05, 0.05); h.y = y + rnd(-0.05, 0.05); h.z = z + rnd(-0.05, 0.05);
      h.vx = Math.cos(a) * v; h.vz = Math.sin(a) * v; h.vy = rnd(1.2, 3.6) * pw;
      h.ax.set(rnd(-1, 1), rnd(-0.6, 0.6), rnd(-1, 1)); if (h.ax.lengthSq() < 0.01) h.ax.set(1, 0, 0); h.ax.normalize();
      h.ang = rnd(TAU); h.w = rnd(9, 21); h.t = 0; h.life = rnd(0.85, 1.25); h.s = rnd(0.05, 0.1) * k; h.fl = fl; h.hit = 0; h.c = c; h.l = rnd(0.72, 1.3);
    }
  }
  function moveChips(dt) {
    for (let i = CH.n - 1; i >= 0; i--) {
      const h = CH.a[i]; h.t += dt;
      if (h.t >= h.life) { CH.drop(i); continue; }
      if (h.hit > 1) continue; // 바닥에 누웠어요
      h.vy -= 10.5 * dt; h.x += h.vx * dt; h.y += h.vy * dt; h.z += h.vz * dt; h.ang += h.w * dt;
      const lo = h.fl + h.s * 0.12;
      if (h.y < lo && h.vy < 0) {
        h.y = lo; h.hit++;
        if (h.hit > 1) h.ax.set(0, 1, 0);
        else { h.vy *= -0.38; h.vx *= 0.5; h.vz *= 0.5; h.w *= 0.55; }
      }
    }
    for (let i = 0; i < CH.n; i++) {
      const h = CH.a[i];
      _q.setFromAxisAngle(h.ax, h.ang); put(chipMesh, i, h.x, h.y, h.z, h.s * (1 - smooth(0.7, 1, h.t / h.life)), h.c, h.l);
    }
    show(chipMesh, CH.n);
  }

  // ───────── 쪼개진 조각 던지기 ─────────
  const SH = pool(48, () => ({ m: null, c: V(), v: V(), ax: V(0, 0, 1), lc: V(), s0: V(1, 1, 1), w: 0, rad: 0.1, big: 1, fl: 0, t: 0, tick: 0, hits: 0, trail: false }));
  const fresh = []; // 이번에 던질 것들
  function shards(meshes, o) {
    const { p = null, power = 1 } = o || {};
    if (!meshes || !meshes.length) return;
    fresh.length = 0; _c.set(0, 0, 0);
    for (let i = 0; i < meshes.length; i++) {
      const m = meshes[i]; if (!m || !m.isObject3D) continue;
      if (SH.n >= SH.cap) dropShard(0);
      const s = SH.take(), g = m.geometry;
      if (!m.matrixAutoUpdate) { m.matrix.decompose(m.position, m.quaternion, m.scale); m.matrixAutoUpdate = true; }
      if (m.parent) scene.attach(m); else scene.add(m);
      m.visible = true;
      s.m = m; s.s0.copy(m.scale); s.t = 0; s.tick = 0; s.hits = 0; s.lc.set(0, 0, 0); s.rad = 0.12;
      if (g) { // 메시의 원점이 아니라 조각의 한가운데를 축으로 돌아야 자연스러워요
        if (!g.boundingSphere) g.computeBoundingSphere();
        s.lc.copy(g.boundingSphere.center); s.rad = clamp(g.boundingSphere.radius * Math.max(Math.abs(m.scale.x), Math.abs(m.scale.y), Math.abs(m.scale.z)), 0.02, 0.8);
      }
      s.c.copy(s.lc).multiply(m.scale).applyQuaternion(m.quaternion).add(m.position);
      s.fl = floorAt(s.c.x, s.c.z); _c.add(s.c); fresh.push(s);
    }
    const n = fresh.length; if (!n) return;
    if (!at(p, _a)) _a.copy(_c).multiplyScalar(1 / n);
    cam.updateMatrixWorld();
    _r.setFromMatrixColumn(cam.matrixWorld, 0); _f.setFromMatrixColumn(cam.matrixWorld, 2); // 화면 오른쪽, 카메라 쪽
    _b.set(cam.position.x - _a.x, 0, cam.position.z - _a.z); if (_b.lengthSq() < 1e-4) _b.set(0, 0, 1); _b.normalize();
    const pw = Math.pow(clamp(power, 0.2, 4), 0.6), k = reach(_a);
    if (n === 2) {
      // 가면 두 쪽: 화면 양옆으로 갈라지며 돌고 카메라 쪽으로 조금 날아와요. 갈라진 틈에서는 금빛 가루가 터져요
      const dist = cam.position.distanceTo(_a), wide = dist * Math.tan((cam.fov * Math.PI) / 360) * cam.aspect, side = clamp(wide * 0.85, 1.1, 2.3) * pw;
      const gap = _c.copy(fresh[0].c).sub(fresh[1].c).dot(_r), first = gap > 0.004 ? 1 : -1;
      for (let i = 0; i < 2; i++) {
        const s = fresh[i], d = i ? -first : first;
        s.v.copy(_r).multiplyScalar(d * side * rnd(0.92, 1.08)).addScaledVector(_b, Math.min(2, dist * 0.26) * pw * rnd(0.85, 1.1)); s.v.y += rnd(2.5, 3) * Math.sqrt(pw);
        s.ax.copy(_f).multiplyScalar(-d).addScaledVector(_r, rnd(-0.45, 0.45)); s.ax.y += rnd(-0.35, 0.35); s.ax.normalize();
        s.w = rnd(7.5, 10.5); s.trail = true; s.big = 1 + (k - 1) * 0.55; s.rad *= s.big; // 멀리서 볼 때는 날아오르며 커져요
      }
      for (let i = count(12); i > 0; i--) { const a = rnd(TAU), v = rnd(0.5, 1.9) * pw, h = Math.cos(a) * v; mote(_a.x, _a.y, _a.z, _r.x * h, Math.sin(a) * v + 0.5, _r.z * h, rnd(0.016, 0.034) * k, rnd(0.35, 0.75), GOLD, 0.9, -0.4); }
    } else {
      for (let i = 0; i < n; i++) {
        const s = fresh[i], v = rnd(1.2, 2.6) * pw;
        _c.copy(s.c).sub(_a); if (_c.lengthSq() < 1e-5) _c.set(rnd(-1, 1), rnd(0.1, 1), rnd(-1, 1)); _c.normalize();
        s.v.set(_c.x * v + rnd(-0.5, 0.5), rnd(1.7, 3.3) * pw + Math.max(0, _c.y) * 0.8, _c.z * v + rnd(-0.5, 0.5)).addScaledVector(_b, 0.5 * pw);
        s.ax.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)); if (s.ax.lengthSq() < 0.01) s.ax.set(1, 0, 0); s.ax.normalize();
        s.w = rnd(5, 13); s.trail = false; s.big = 1 + (k - 1) * 0.25; s.rad *= s.big;
      }
    }
    fresh.length = 0;
  }
  function free(o) {
    if (o.geometry) o.geometry.dispose();
    const t = o.material; if (Array.isArray(t)) { for (const x of t) x.dispose(); } else if (t) t.dispose();
  }
  function dropShard(i) {
    const s = SH.a[i], m = s.m; s.m = null; SH.drop(i);
    if (!m) return;
    scene.remove(m); if (!(m.userData && m.userData.shared)) m.traverse(free);
  }
  // 가면 두 쪽은 화면 옆으로 새어 나가지 않아요. 던진 뒤에 카메라가 바짝 다가와도, 가장자리에 가까울수록 스르르 느려져요
  function leash(s, dt) {
    const e = cam.matrixWorld.elements, v = s.v, x = s.c.x - e[12], y = s.c.y - e[13], z = s.c.z - e[14], far = -(x * e[8] + y * e[9] + z * e[10]);
    if (!(far > 0.3)) return;
    const soft = 1 - Math.exp(-20 * dt), lim = far * Math.tan((cam.fov * Math.PI) / 360) * cam.aspect * 0.72;
    const off = x * e[0] + y * e[1] + z * e[2], d = off < 0 ? -1 : 1, out = ((v.x * e[0] + v.z * e[2]) * d - (lim - off * d) * 5) * soft;
    if (out > 0) { v.x -= e[0] * d * out; v.z -= e[2] * d * out; }
    const h = Math.max(0.01, Math.sqrt(x * x + z * z)), fast = (-(v.x * x + v.z * z) / h - far * 0.3) * soft; // 카메라로 다가오는 빠르기도 눌러요
    if (fast > 0) { v.x += (x / h) * fast; v.z += (z / h) * fast; }
  }
  function moveShards(dt) {
    for (let i = SH.n - 1; i >= 0; i--) {
      const s = SH.a[i], m = s.m; s.t += dt;
      if (!m || s.t >= 1.8) { dropShard(i); continue; }
      s.v.y -= 11.5 * dt; if (s.trail && !s.hits) leash(s, dt);
      s.c.addScaledVector(s.v, dt);
      const lo = s.fl + s.rad * 0.45;
      if (s.c.y < lo && s.v.y < 0) {
        s.c.y = lo;
        if (s.v.y < -0.9) {
          s.v.y *= s.hits++ ? -0.36 : -0.48; s.v.x *= 0.6; s.v.z *= 0.6; s.w *= 0.62;
          if (s.trail && s.hits === 1) for (let k = 0; k < 2; k++) puff(s.c.x + rnd(-0.08, 0.08), s.fl + 0.08, s.c.z + rnd(-0.08, 0.08), rnd(-0.6, 0.6), 0.3, rnd(-0.6, 0.6), 0.07, 0.24, 0.45, colorOf('#b9a98a'), 0.5, 3.4);
        } else { s.v.set(0, 0, 0); s.w = 0; }
      }
      if (s.w) m.quaternion.premultiply(_q.setFromAxisAngle(s.ax, s.w * dt));
      // 튀어나올 때 잠깐 커졌다가, 끝에서 작아지며 사라져요
      const k = lerp(1, s.big, smooth(0, 0.16, s.t)) * (s.t < 0.24 ? 1 + 0.2 * Math.sin((s.t / 0.24) * Math.PI) : 1) * (1 - smooth(1.25, 1.8, s.t));
      // 날아오르는 가면은 큰 붓 자국에 가려지면 안 돼요. 보이는 자리와 크기는 그대로 두고 카메라 쪽으로 1미터쯤 당겨 그려요
      const near = s.trail ? 1.05 * (1 - smooth(0.3, 0.7, s.t)) : 0, f = near > 0 ? Math.max(0.5, 1 - near / Math.max(0.1, s.c.distanceTo(cam.position))) : 1;
      m.scale.copy(s.s0).multiplyScalar(Math.max(0.001, k * f));
      _p.copy(s.c).sub(cam.position).multiplyScalar(f).add(cam.position);
      m.position.copy(s.lc).multiply(m.scale).applyQuaternion(m.quaternion).negate().add(_p);
      if (s.trail && s.t < 0.85) {
        s.tick += dt;
        if (s.tick > (view.low ? 0.09 : 0.045)) { s.tick = 0; mote(s.c.x + rnd(-0.06, 0.06), s.c.y + rnd(-0.06, 0.06), s.c.z + rnd(-0.06, 0.06), rnd(-0.25, 0.25), rnd(0, 0.5), rnd(-0.25, 0.25), rnd(0.02, 0.042) * reach(s.c), rnd(0.3, 0.55), GOLD, 0.85, -0.5); }
      }
    }
  }

  // ───────── 발밑에서 피어오르는 기운 ─────────
  const AU = []; for (let i = 0; i < 10; i++) AU.push({ o: null, off: false, id: 0, c: GOLD, r: 0.5, k: 0, t: 0, p: V() });
  let auTurn = 0;
  function aura(obj, o) {
    const { color = '#9fd8ff', r = 0.5 } = o || {}, target = obj && !obj.isObject3D ? obj.root : obj;
    if (!target || !target.isObject3D) return { stop() {} };
    let a = null; for (let i = 0; i < AU.length && !a; i++) if (!AU[i].o) a = AU[i];
    if (!a) { auTurn = (auTurn + 1) % AU.length; a = AU[auTurn]; }
    a.o = target; a.off = false; a.c = colorOf(color); a.r = r; a.k = 0; a.t = rnd(10);
    const id = ++a.id;
    return { stop() { if (a.id === id) a.off = true; } };
  }
  function moveAura(dt) {
    let live = 0; for (let i = 0; i < AU.length; i++) if (AU[i].o) live++;
    const n = view.low || live > 4 ? 8 : 16; // 정예가 여럿이면 하나씩은 성기게
    for (let i = 0; i < AU.length; i++) {
      const a = AU[i]; if (!a.o) continue;
      let q = a.o, seen = true; while (q && q !== scene) { if (!q.visible) seen = false; q = q.parent; }
      if (!q) a.off = true; // 장면에서 빠졌으면 스스로 꺼져요
      a.t += dt; a.k = damp(a.k, a.off ? 0 : 1, a.off ? 7 : 5, dt);
      if (a.off && a.k < 0.02) { a.o = null; continue; }
      if (!seen) continue;
      const p = a.o.getWorldPosition(a.p), k = reach(p), tall = 0.9 + 0.9 * a.r;
      for (let w = 0; w < n; w++) {
        const h1 = RN[w * 4], h2 = RN[w * 4 + 1], h3 = RN[w * 4 + 2], h4 = RN[w * 4 + 3];
        const f = (a.t * (0.6 + 0.5 * h1) + h2) % 1, g = h3 * TAU + a.t * (0.7 + 0.6 * h4) + f * 1.7, cs = Math.cos(g), sn = Math.sin(g);
        const r = a.r * (0.7 + 0.45 * h1) * (1 - f * 0.4), len = 0.1 + 0.24 * (1 - f);
        glow(p.x + cs * r, p.y + 0.05 + f * (0.6 + h4) * tall, p.z + sn * r, 0.021 * k * (1.1 - f * 0.6), -sn * 0.06, len, cs * 0.06, 0, a.c, Math.sin(Math.PI * Math.pow(f, 0.7)) * 0.8 * a.k, 0, 0.55, 0.35, 0.2);
      }
      for (let w = 0; w < 2; w++) { const f = (a.t * 0.9 + w * 0.5) % 1; halo(p.x, p.y + 0.035, p.z, a.r * (0.5 + 0.8 * f), f * 0.7, RN[w + i * 2], 1, a.c, (1 - f) * Math.min(1, f * 6) * 0.6 * a.k, 0.13, 0.5, 0, 0.12); }
      halo(p.x, p.y + 0.03, p.z, a.r * 1.7, 0, 0, 1, a.c, (0.34 + 0.06 * Math.sin(a.t * 5)) * a.k, 0.1, 0.8, 1, 0.1);
    }
  }

  // ───────── 바람에 날리는 것: 댓잎, 눈, 단풍, 불티, 꽃잎, 재, 금빛 가루, 빛나는 포자 ─────────
  // n 개수, fall 내려가는 빠르기(불티는 위로), wind 바람을 타는 몫, wob 흔들림, s 크기
  const AIR = {
    leaf: { n: 40, fall: -0.42, wind: 1, wob: 1, s: 1, tint: ['#86a95a', '#6f9a4e', '#5f8a4c', '#a3b465', '#c2b063', '#a57d42'] },
    snow: { n: 72, fall: -0.5, wind: 0.42, wob: 0.8, s: 0.62, tint: ['#ffffff', '#f2f8ff', '#e2ecf8'] },
    maple: { n: 36, fall: -0.58, wind: 0.85, wob: 1.35, s: 1.5, tint: ['#d8402a', '#c22f22', '#e8622c', '#b0241c', '#e88a34'] },
    ember: { n: 48, fall: 0.85, wind: 0.5, wob: 1.2, s: 0.14, tint: ['#ff8a2e', '#ffb347', '#ff5e1f'] },
    petal: { n: 46, fall: -0.36, wind: 0.8, wob: 1.25, s: 0.72, tint: ['#ffd3df', '#ffb9cd', '#ff9fba', '#ffe9ef', '#ffc6d6'] },
    ash: { n: 52, fall: -0.24, wind: 0.6, wob: 1.1, s: 0.42, tint: ['#2c282a', '#4a4344', '#1c191b', '#6b605d'] },
    reed: { n: 56, fall: -0.1, wind: 1.5, wob: 0.9, s: 0.3, tint: ['#ffe2a0', '#fff0c8', '#f2c878', '#ffd98a'] },
    spore: { n: 44, fall: 0.12, wind: 0.3, wob: 1.4, s: 0.16, tint: ['#9cffd6', '#c9a6ff', '#8fe4ff', '#d8ff9c'] },
  };
  const LEAF = 72, LV = [];
  for (let i = 0; i < LEAF; i++) LV.push({ x: rnd(-30, 30), y: rnd(-30, 30), z: rnd(-30, 30), vx: 0, vy: 0, vz: 0, s: rnd(0.2, 0.31), k: rnd(0.7, 1.35), f: rnd(1.1, 2.4), h: rnd(TAU), w: rnd(1.6, 4.2) * (chance(0.5) ? 1 : -1), c: WHITE });
  const leafMesh = swarm(leafGeo(), new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, emissive: '#1c2410', emissiveIntensity: 0.6, fog: false }), AIR.leaf.n);
  const mapleMesh = swarm(mapleGeo(), new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, emissive: '#4a1208', emissiveIntensity: 0.6, fog: false }), AIR.maple.n);
  const flakeMesh = swarm(petalGeo(), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false, fog: false }), AIR.ash.n); // 꽃잎과 재
  let leafTo = '', leafKind = 'leaf', leafK = 0;
  function dress(kind) { leafKind = kind; const c = AIR[kind].tint; for (let i = 0; i < LEAF; i++) LV[i].c = colorOf(c[i % c.length]); }
  dress('leaf');
  function leaves(kind) { leafTo = !kind ? '' : AIR[kind] ? kind : 'leaf'; } // 종류가 바뀌면 있던 것이 옅어진 뒤에 새것이 나와요
  // 칼바람. 가까운 잎을 바깥으로 밀어요
  function gust(x, y, z, r, pow) {
    if (leafK < 0.05) return;
    for (let i = 0; i < LEAF; i++) {
      const l = LV[i], dx = l.x - x, dy = l.y - y, dz = l.z - z, d2 = dx * dx + dy * dy + dz * dz;
      if (!(d2 < r * r)) continue;
      const d = Math.sqrt(d2) + 0.15, k = ((1 - d / (r + 0.15)) * pow * 1.6) / d;
      l.vx += dx * k; l.vy += dy * k + pow * 0.2; l.vz += dz * k;
    }
  }
  function moveLeaves(dt) {
    const swap = leafTo && leafTo !== leafKind; if (swap && leafK < 0.05) dress(leafTo);
    leafK = damp(leafK, leafTo === leafKind ? 1 : 0, swap ? 5 : 2.4, dt);
    const K = AIR[leafKind], leafy = leafKind === 'leaf', maple = leafKind === 'maple', snow = leafKind === 'snow', reed = leafKind === 'reed', flake = leafKind === 'petal' || leafKind === 'ash', slow = leafKind === 'spore';
    const duel = ctx.mode === 'duel', n = leafK < 0.02 ? 0 : Math.round((view.low ? K.n / 2 : K.n) * (duel ? 0.6 : 1));
    if (!n) { show(leafMesh, 0); show(mapleMesh, 0); show(flakeMesh, 0); return; }
    // 카메라 앞에 상자를 하나 두고, 벗어난 잎은 반대쪽에서 다시 들어와요. 상자 크기는 보이는 넓이에 맞춰요
    const hero = ctx.hero && ctx.hero.root, far = clamp(hero ? cam.position.distanceTo(hero.position) : 12, 3, 28), e = cam.matrixWorld.elements;
    const lo = Math.max(2, far * 0.4), hi = far * 1.15 + 3, mid = (lo + hi) / 2, Hf = (hi - lo) / 2;
    const tn = Math.tan((cam.fov * Math.PI) / 360) * 1.08, Hu = hi * tn + 0.3, Hr = hi * tn * cam.aspect + 0.3;
    const cx = cam.position.x - e[8] * mid, cy = cam.position.y - e[9] * mid, cz = cam.position.z - e[10] * mid;
    const g = 0.8 + 0.35 * Math.sin(T * 0.31) + 0.25 * Math.sin(T * 0.83), dr = Math.exp(-2.4 * dt), len = clamp(far / 16, 0.5, 1.3);
    for (let i = 0; i < n; i++) {
      const l = LV[i]; l.vx *= dr; l.vy *= dr; l.vz *= dr;
      const rx = l.x + (1.05 * g * l.k * K.wind + Math.sin(T * l.f + l.h) * 0.45 * K.wob + l.vx) * dt - cx;
      const ry = l.y + (K.fall * l.k + Math.sin(T * l.f * 1.7 + l.h) * 0.22 * K.wob + l.vy) * dt - cy;
      const rz = l.z + (0.4 * g * l.k * K.wind + Math.cos(T * l.f * 0.8 + l.h) * 0.35 * K.wob + l.vz) * dt - cz;
      let a = rx * e[0] + ry * e[1] + rz * e[2], b = rx * e[4] + ry * e[5] + rz * e[6], c = -(rx * e[8] + ry * e[9] + rz * e[10]);
      a -= 2 * Hr * Math.round(a / (2 * Hr)); b -= 2 * Hu * Math.round(b / (2 * Hu)); c -= 2 * Hf * Math.round(c / (2 * Hf));
      l.x = cx + e[0] * a + e[4] * b - e[8] * c; l.y = cy + e[1] * a + e[5] * b - e[9] * c; l.z = cz + e[2] * a + e[6] * b - e[10] * c;
      const edge = clamp(Math.min((1 - Math.abs(a) / Hr) * 7, (1 - Math.abs(b) / Hu) * 7, (1 - Math.abs(c) / Hf) * 5, (l.y + 0.05) * 3), 0, 1);
      const e1 = edge * leafK, size = l.s * len * K.s;
      if (snow || reed) { glow(l.x, l.y, l.z, size, 0, 0, 0, 1, l.c, (reed ? 0.75 : 0.9) * e1, 0, reed ? 0.35 : 0, 0, 0); continue; }
      if (!leafy && !maple && !flake) { // 불티는 깜빡이며 위로 떠오르고, 포자는 천천히 밝아졌다 어두워져요
        const a1 = (0.62 + 0.38 * Math.sin(T * (slow ? 1.1 + l.f * 0.5 : 5 + l.f * 3) + l.h * 7)) * e1;
        glow(l.x, l.y, l.z, size, 0.05, 0.11 * l.k, 0.02, 0, l.c, a1, 0, 0.7, 0.8, 0); if (i % 3 === 0) glow(l.x, l.y, l.z, size * 4, 0, 0, 0, 1, l.c, 0.3 * a1, 0, 0.9, 0, 0);
        continue;
      }
      _e.set(Math.sin(T * l.f + l.h) * 0.7, l.h * 3 + T * 0.35 * l.k, T * l.w + l.h, 'YXZ'); _q.setFromEuler(_e);
      put(flake ? flakeMesh : maple ? mapleMesh : leafMesh, i, l.x, l.y, l.z, size * e1, l.c, 1);
    }
    show(leafMesh, leafy ? n : 0); show(mapleMesh, maple ? n : 0); show(flakeMesh, flake ? n : 0);
  }

  // ───────── 스킬 그림: 꽃잎, 독 안개, 초승달, 나는 검, 맞은 번쩍임, 검풍, 독 물보라, 솟는 빛 ─────────
  // 몇 개씩만 만들어 두고 돌려 써요. 모자라면 가장 오래된 것을 다시 써요. 자리는 받을 때 베껴 둬요
  const UP = V(0, 1, 0), SIDE = [-1, 1];
  const shine = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, toneMapped: false, fog: false }); // 빛으로만 그려요. 어두워지면 사라져요. 앞뒤를 한 번에 그려야 매 프레임 재질을 새로 엮지 않아요
  const few = (n, more) => Array.from({ length: n }, () => ({ on: false, t: 0, life: 1, x: 0, y: 0, z: 0, r: 1, seed: 0, c: WHITE, ...(more ? more() : null) }));
  function again(list, p, secs, color) { // 하나 꺼내 p에 놓아요. 자리를 못 읽으면 null
    if (!at(p, _a)) return null;
    let e = list[0];
    for (let i = 0; i < list.length; i++) { const q = list[i]; if (!q.on) { e = q; break; } if (q.t > e.t) e = q; }
    e.on = true; e.t = 0; e.life = Math.max(0.05, secs); e.x = _a.x; e.y = _a.y; e.z = _a.z; e.seed = rnd(TAU); e.c = colorOf(color);
    return e;
  }
  function flowOf(e, dt) { e.t += dt; const k = e.t / e.life; if (k < 1) return k; e.on = false; return -1; } // 흐른 몫(0~1). 다 됐으면 -1
  function put3(m, i, x, y, z, sx, sy, sz, c, l) { // 가로, 높이, 세로를 따로. 돌림은 _q에 넣어 두고 불러요
    _m.compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz)).toArray(m.instanceMatrix.array, i * 16);
    const a = m.instanceColor.array, b = l * l; a[i * 3] = c.r * b; a[i * 3 + 1] = c.g * b; a[i * 3 + 2] = c.b * b;
  }
  function lit(geo, n) { // 겹쳐 더하는 빛은 화면에서 실제보다 두껍게 보여서, 밝기를 한 번 더 곱해 가장자리를 또렷하게 해요
    const a = geo.getAttribute('color').array; for (let i = 0; i < a.length; i++) a[i] *= a[i];
    const m = swarm(geo, shine, n); m.renderOrder = 12; return m;
  }
  const hue = (i) => RN[i & 63]; // 번호마다 늘 같은 어림수

  // 꽃잎: 둘레로 돌며 퍼졌다가 흩어져요
  const PT = few(view.low ? 2 : 3, () => ({ n: 0 })), PETAL = 24;
  const petalMesh = swarm(petalGeo(), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false, fog: false }), PT.length * PETAL);
  function petals(p, o) {
    const { n = 14, r = 2.6, secs = 0.9, color = '#ffc4d4' } = o || {}, e = again(PT, p, secs, color); if (!e) return;
    e.r = r; e.n = Math.min(PETAL, count(n)); e.y = floorAt(e.x, e.z); gust(e.x, e.y + 0.7, e.z, r * 1.1, 2.4);
  }
  function movePetals(dt) {
    let m = 0;
    for (let q = 0; q < PT.length; q++) {
      const e = PT[q]; if (!e.on) continue;
      const k = flowOf(e, dt); if (k < 0) continue;
      const out = ease.out3(k), s = 0.2 * (1 + (reach(_c.set(e.x, e.y, e.z)) - 1) * 0.5) * Math.min(1, k * 9) * (1 - smooth(0.6, 1, k));
      for (let i = 0; i < e.n; i++) {
        const a1 = hue(i * 3 + q), a2 = hue(i * 3 + 1 + q), a3 = hue(i * 3 + 2 + q), a = e.seed + (i / e.n) * TAU + out * (2.8 + 1.8 * a1), r = e.r * (0.22 + 0.78 * out) * (0.6 + 0.42 * a2);
        _e.set(T * (3 + 4 * a1) + a2 * 9, a, T * (2 + 5 * a3) + a1 * 9, 'YXZ'); _q.setFromEuler(_e);
        put(petalMesh, m++, e.x + Math.cos(a) * r, e.y + 0.25 + a3 * 0.95 + Math.sin(k * Math.PI) * (0.3 + 0.65 * a1), e.z + Math.sin(a) * r, s * (0.75 + 0.5 * a2), e.c, 0.8 + 0.28 * a3);
      }
      halo(e.x, e.y + 0.035, e.z, e.r * (0.3 + 0.7 * out), k, e.seed / TAU, 1, e.c, (1 - k) * 0.55, 0.07, 0.5, 0, 0.3);
    }
    show(petalMesh, m);
  }

  // 독 안개: 바닥에 깔려 부풀었다가 옅어져요
  const CD = few(view.low ? 2 : 3), MIST = view.low ? 7 : 12;
  function cloud(p, o) {
    const { r = 3, secs = 2.2, color = '#8fd05a' } = o || {}, e = again(CD, p, secs, color); if (!e) return;
    e.r = r; e.y = floorAt(e.x, e.z);
  }
  function moveClouds(dt) {
    const d = PF.data;
    for (let q = 0; q < CD.length; q++) {
      const e = CD[q]; if (!e.on) continue;
      const k = flowOf(e, dt); if (k < 0) continue;
      const out = ease.out3(Math.min(1, k * 2.4)), fade = Math.min(1, k * 10) * (1 - smooth(0.42, 1, k));
      halo(e.x, e.y + 0.03, e.z, e.r * (0.45 + 0.65 * out), 0, 0, 1, e.c, 0.36 * fade, 0.1, 0.55, 1, 0.1); // 바닥에 비치는 빛
      for (let i = 0; i < MIST; i++) {
        const o = PF.next(); if (o < 0) break;
        const a1 = hue(i * 2 + q * 7), a2 = hue(i * 2 + 1 + q * 7), a = e.seed + (i / MIST) * TAU + e.t * (0.2 + 0.35 * a1) * (i % 2 ? 1 : -1);
        const far = e.r * out * (i % 3 ? 0.52 + 0.32 * a1 : 0.08 + 0.2 * a1), s = e.r * (0.2 + 0.15 * a2) * (0.5 + 0.5 * out) * (1 + 0.25 * k);
        d[o] = e.x + Math.cos(a) * far; d[o + 1] = e.y + s * 0.5 + 0.1 * a2 + 0.3 * k; d[o + 2] = e.z + Math.sin(a) * far; d[o + 3] = s;
        d[o + 4] = e.c.r; d[o + 5] = e.c.g; d[o + 6] = e.c.b; d[o + 7] = 0.5 * fade;
        d[o + 8] = a1 * TAU + e.t * (a2 - 0.5) * 0.6; d[o + 9] = 0.05 + 0.5 * k * k; d[o + 10] = i & 3; d[o + 11] = 0.1 + s * 0.3;
      }
    }
  }

  // 초승달 검기: yaw 쪽으로 날아가요. 뒤에 옅은 달이 하나 더 따라와요
  const MN = few(view.low ? 12 : 24, () => ({ yaw: 0, long: 6, fl: 0 })), moonMesh = lit(moonGeo(), MN.length * 2);
  function crescent(p, yaw, o) {
    const { long = 6, secs = 0.32, color = '#bfe4ff', size = 2.4 } = o || {}, e = again(MN, p, secs, color); if (!e) return;
    e.yaw = yaw || 0; e.long = long; e.r = size; e.fl = floorAt(e.x, e.z); e.y = Math.max(e.y, e.fl + 0.45);
    gust(e.x + Math.sin(e.yaw) * long * 0.4, e.y, e.z + Math.cos(e.yaw) * long * 0.4, long * 0.5, 3.4);
  }
  function moveMoons(dt) {
    let m = 0;
    for (let q = 0; q < MN.length; q++) {
      const e = MN[q]; if (!e.on) continue;
      const k = flowOf(e, dt); if (k < 0) continue;
      const sx = Math.sin(e.yaw), cz = Math.cos(e.yaw), go = e.long * k * (1.2 - 0.2 * k), w = e.r * (0.55 + 0.45 * Math.min(1, k * 4)) * (1 + 0.12 * k), l = Math.min(1, k * 14) * (1 - smooth(0.66, 1, k));
      _q.setFromEuler(_e.set(0, e.yaw, 0.2, 'YXZ'));
      put3(moonMesh, m++, e.x + sx * go, e.y, e.z + cz * go, w, w, w * 1.15, e.c, l);
      put3(moonMesh, m++, e.x + sx * (go - 0.4), e.y - 0.06, e.z + cz * (go - 0.4), w * 1.14, w, w * 1.6, e.c, 0.45 * l);
      for (const s of [-1, 1]) { // 양 끝에서 끌리는 빛줄기
        const x = e.x + sx * (go - w * 0.4) + cz * w * 0.48 * s, z = e.z + cz * (go - w * 0.4) - sx * w * 0.48 * s, n = Math.min(1.4, go);
        glow(x, e.y + 0.1 * s * w, z, 0.035, sx * n, 0, cz * n, 0, e.c, 0.7 * l, 0, 0.6, 0.6, 0.2);
      }
      halo(e.x + sx * go, e.fl + 0.03, e.z + cz * go, w * 0.75, 0, 0, 1, e.c, 0.4 * l, 0.1, 0.7, 1, 0.1);
    }
    show(moonMesh, m);
  }

  // 나는 검: 날아가 박히고, 부르르 떨다가 얇아지며 사라져요
  const SW = few(view.low ? 16 : 30, () => ({ b: V(), d: V(), secs: 0.16 })), STAY = 0.3;
  const swordMesh = swarm(swordGeo(), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, toneMapped: false, fog: false }), SW.length);
  function sword(from, to, o) {
    const { secs = 0.16, color = '#d8efff', size = 1 } = o || {}; if (!at(to, _b)) return;
    const fly = Math.max(0.03, secs), e = again(SW, from, fly + STAY, color); if (!e) return;
    e.secs = fly; e.r = size * 1.5 * (1 + (reach(_a) - 1) * 0.35); e.b.copy(_b); e.d.set(_b.x - e.x, _b.y - e.y, _b.z - e.z);
    if (e.d.lengthSq() < 1e-6) e.d.copy(AHEAD); e.d.normalize();
  }
  function moveSwords(dt) {
    let m = 0;
    for (let q = 0; q < SW.length; q++) {
      const e = SW[q]; if (!e.on || flowOf(e, dt) < 0) continue;
      const d = e.d, S = e.r, k = Math.min(1, e.t / e.secs), g = Math.pow(k, 1.35), rest = e.t - e.secs, thin = rest > 0 ? 1 - smooth(0.6, 1, rest / STAY) : Math.min(1, k * 6);
      const ex = e.b.x - d.x * 0.42 * S, ey = e.b.y - d.y * 0.42 * S, ez = e.b.z - d.z * 0.42 * S; // 칼끝이 맞은 자리에 닿게
      const shake = rest > 0 ? Math.sin(rest * 95) * 0.045 * Math.exp(-rest * 14) * S : 0, x = lerp(e.x, ex, g) + d.z * shake, y = lerp(e.y, ey, g), z = lerp(e.z, ez, g) - d.x * shake;
      _q.setFromUnitVectors(AHEAD, d); put3(swordMesh, m++, x, y, z, S * thin, S * thin, S, e.c, 1);
      const len = (rest > 0 ? 0.5 : 0.5 + 1.1 * k) * S, hx = x + d.x * 0.5 * S, hy = y + d.y * 0.5 * S, hz = z + d.z * 0.5 * S;
      glow(hx, hy, hz, 0.085 * S, d.x * len, d.y * len, d.z * len, 0, e.c, 0.55 * thin, 0, 0.8, 0.3, 0.25); // 칼을 감싼 빛과 꼬리
      if (rest > 0 && rest < 0.12) { const f = 1 - rest / 0.12; glow(e.b.x, e.b.y, e.b.z, 0.42 * S * (0.6 + 0.4 * f), 0, 0, 0, 2, e.c, f, e.seed, 0.45, 0.9, 0.9); }
    }
    show(swordMesh, m);
  }

  // 맞은 자리: 별 모양으로 터지고 빛살이 바깥으로 뻗어요
  const IM = few(view.low ? 10 : 20), RAY = view.low ? 3 : 6;
  function impact(p, o) {
    const { color = '#fff', size = 1.4, secs = 0.22 } = o || {}, e = again(IM, p, secs, color); if (!e) return;
    e.r = size * 0.5 * (1 + (reach(_a) - 1) * 0.35);
  }
  function moveImpacts(dt) {
    const w = cam.matrixWorld.elements;
    for (let q = 0; q < IM.length; q++) {
      const e = IM[q]; if (!e.on) continue;
      const k = flowOf(e, dt); if (k < 0) continue;
      const out = ease.out3(k), f = 1 - k, r = e.r;
      glow(e.x, e.y, e.z, r * (0.45 + 0.3 * out), 0, 0, 0, 1, e.c, 0.45 * f, 0, 0.75, 0.2, 1);
      glow(e.x, e.y, e.z, r * (0.7 + 0.5 * out), 0, 0, 0, 2, e.c, f, e.seed, 0.4, 0.85, 1);
      glow(e.x, e.y, e.z, r * (0.45 + 0.35 * out), 0, 0, 0, 2, e.c, 0.8 * f, e.seed + 0.785, 0.4, 0.85, 1);
      for (let i = 0; i < RAY; i++) {
        const a = e.seed + ((i + hue(i + q) * 0.7) / RAY) * TAU, cs = Math.cos(a), sn = Math.sin(a), h = r * (0.35 + (0.7 + 0.6 * hue(i * 5 + q)) * out), n = r * 0.55 * f;
        const dx = w[0] * cs + w[4] * sn, dy = w[1] * cs + w[5] * sn, dz = w[2] * cs + w[6] * sn;
        glow(e.x + dx * h, e.y + dy * h, e.z + dz * h, 0.03 * r + 0.012, dx * n, dy * n, dz * n, 0, e.c, f, 0, 0.55, 0.8, 1);
      }
    }
  }

  // 검풍: 바닥과 허리 높이에서 두 겹으로 돌아요
  const VX = few(view.low ? 3 : 4, () => ({ turns: 1.5 })), windMesh = lit(windGeo(), VX.length * 4);
  function vortex(p, o) {
    const { r = 3.4, secs = 0.6, color = '#dff1ff', turns = 1.5 } = o || {}, e = again(VX, p, secs, color); if (!e) return;
    e.r = r; e.turns = turns; e.y = floorAt(e.x, e.z); gust(e.x, e.y + 0.7, e.z, r * 1.15, 4.2);
    for (let i = count(8); i > 0; i--) { const a = rnd(TAU), c = Math.cos(a), s = Math.sin(a); puff(e.x + c * r * 0.5, e.y + 0.12, e.z + s * r * 0.5, c * 2.4 - s * 2.2, rnd(0.2, 0.6), s * 2.4 + c * 2.2, 0.14, 0.42, rnd(0.4, 0.65), colorOf('#b9a98a'), 0.42, 3.4); }
  }
  function moveWinds(dt) {
    let m = 0;
    for (let q = 0; q < VX.length; q++) {
      const e = VX[q]; if (!e.on) continue;
      const k = flowOf(e, dt); if (k < 0) continue;
      const out = ease.out3(k), spin = e.turns * TAU * k * (1.55 - 0.55 * k), l = Math.min(1, k * 10) * (1 - smooth(0.5, 1, k));
      for (let j = 0; j < 4; j++) {
        const high = j > 1, R = e.r * (0.42 + 0.58 * out) * (high ? 0.8 : 1), a = e.seed + (j % 2) * Math.PI + (high ? 0.9 + spin * 1.15 : spin);
        _q.setFromEuler(_e.set(high ? 0.1 : 0, -a, high ? 0.07 : 0, 'YXZ'));
        put3(windMesh, m++, e.x, e.y + (high ? 0.95 : 0.1), e.z, R, R, R, e.c, l * (high ? 1 : 0.6));
      }
      halo(e.x, e.y + 0.035, e.z, e.r * (0.3 + 0.75 * out), k, e.seed / TAU, 1, e.c, (1 - k) * 0.7, lerp(0.16, 0.05, out), 0.4, 0, 0.3);
    }
    show(windMesh, m);
  }

  // 독 물보라: 왕관처럼 튀어 오르고 방울이 흩어져요
  const SL = few(view.low ? 6 : 12), crownMesh = lit(crownGeo(), SL.length), DROP = view.low ? 5 : 9;
  function splash(p, o) {
    const { color = '#9ad05f', size = 1.6, secs = 0.4 } = o || {}, e = again(SL, p, secs, color); if (!e) return;
    const fl = floorAt(e.x, e.z); if (e.y - fl < 1.4) e.y = fl + 0.04; // 몸에 맞은 것은 발밑에서 튀어요
    e.r = size * 0.5;
  }
  function moveSplash(dt) {
    let m = 0;
    for (let q = 0; q < SL.length; q++) {
      const e = SL[q]; if (!e.on) continue;
      const k = flowOf(e, dt); if (k < 0) continue;
      const out = ease.out3(k), r = e.r, w = r * (0.55 + 0.85 * out), z = 0.03 * reach(_c.set(e.x, e.y, e.z));
      _q.setFromAxisAngle(UP, e.seed); put3(crownMesh, m++, e.x, e.y, e.z, w, r * 1.5 * Math.sin(Math.PI * Math.pow(k, 0.6)) + 0.01, w, e.c, 0.8 * (1 - k * k));
      for (let i = 0; i < DROP; i++) {
        const a1 = hue(i * 2 + q * 5), a2 = hue(i * 2 + 1 + q * 5), a = e.seed + ((i + a1 * 0.6) / DROP) * TAU, cs = Math.cos(a), sn = Math.sin(a), far = r * (0.4 + (0.8 + 0.7 * a1) * k), top = r * (1.5 + 1.3 * a2);
        glow(e.x + cs * far, e.y + 4 * top * k * (1 - k) + 0.05, e.z + sn * far, z * (1.2 - 0.6 * k), cs * r * 0.12, (1 - 2 * k) * top * 0.35, sn * r * 0.12, 0, e.c, 1 - k * k, 0, 0.45, 0.5, 0.3);
      }
      halo(e.x, e.y, e.z, r * (0.4 + 1.1 * out), k, e.seed / TAU, 1, e.c, (1 - k) * 0.8, lerp(0.2, 0.06, out), 0.45, 0, 0.3);
    }
    show(crownMesh, m);
  }

  // 솟는 빛: 전직과 필살기. 바닥에서 갈래갈래 올라와요
  const BU = few(3), rayMesh = lit(raysGeo(), BU.length * 2);
  function burst(p, o) {
    const { color = '#ffe08a', size = 3, secs = 0.8 } = o || {}, e = again(BU, p, secs, color); if (!e) return;
    e.r = size * 0.5; e.y = floorAt(e.x, e.z); gust(e.x, e.y + 0.5, e.z, size, 3.6); const s = reach(_a);
    for (let i = count(16); i > 0; i--) { const a = rnd(TAU), r = e.r * rnd(0.2, 1); mote(e.x + Math.cos(a) * r, e.y + rnd(0.05, 0.5), e.z + Math.sin(a) * r, 0, rnd(2, 5), 0, rnd(0.022, 0.042) * s, rnd(0.5, 1) * e.life, e.c, 0.9, -0.4); }
  }
  function moveBursts(dt) {
    let m = 0;
    for (let q = 0; q < BU.length; q++) {
      const e = BU[q]; if (!e.on) continue;
      const k = flowOf(e, dt); if (k < 0) continue;
      const rise = ease.out3(Math.min(1, k * 2.4)), out = ease.out3(k), l = Math.min(1, k * 14) * (1 - smooth(0.35, 1, k)), R = e.r * (0.55 + 0.45 * rise), H = e.r * 2.6 * rise * (1 + 0.15 * k);
      _q.setFromAxisAngle(UP, e.seed + k * 0.7); put3(rayMesh, m++, e.x, e.y, e.z, R, H, R, e.c, 0.8 * l);
      _q.setFromAxisAngle(UP, -e.seed - k * 1.1); put3(rayMesh, m++, e.x, e.y, e.z, R * 0.6, H * 1.25, R * 0.6, e.c, 0.6 * l);
      halo(e.x, e.y + 0.03, e.z, e.r * 1.3, 0, 0, 1, e.c, 0.5 * l, 0.1, 0.7, 1, 0.1);
      halo(e.x, e.y + 0.035, e.z, e.r * (0.3 + 1.1 * out), k, e.seed / TAU, 1, e.c, (1 - k) * 0.9, lerp(0.18, 0.05, out), 0.4, 0, 0.3);
    }
    show(rayMesh, m);
  }

  // (dx, dy, dz) 쪽을 보게 _q를 맞춰요. 위아래가 뒤집히지 않아요
  function aim(dx, dy, dz) { _q.setFromEuler(_e.set(-Math.atan2(dy, Math.sqrt(dx * dx + dz * dz)), Math.atan2(dx, dz), 0, 'YXZ')); }

  // 뱀: 마디가 구불거리며 날아가 문 자리로 스르르 빨려 들어가요
  const SK = few(view.low ? 5 : 9, () => ({ b: V(), secs: 0.3, len: 1, arc: 0 })), BEAD = view.low ? 9 : 14, DIVE = 0.2, EYE = new THREE.Color('#ffe14a'), TONGUE = new THREE.Color('#ff3b30');
  const scaly = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, toneMapped: false, fog: false });
  const beadMesh = swarm(beadGeo(), scaly, SK.length * BEAD), headMesh = swarm(snakeGeo(), scaly, SK.length);
  function snake(from, to, o) {
    const { secs = 0.35, color = '#9ad05f', size = 1 } = o || {}; if (!at(to, _b)) return;
    const fly = Math.max(0.05, secs), e = again(SK, from, fly + DIVE, color); if (!e) return;
    e.secs = fly; e.b.copy(_b); e.len = Math.max(0.3, _a.distanceTo(_b)); e.arc = Math.min(1, e.len * 0.16) * rnd(0.5, 1.1); e.r = size * (1 + (reach(_a) - 1) * 0.35);
  }
  function wriggle(e, d, out) { // 길에서 d미터 간 자리. 양 끝에서는 덜 휘어요
    const u = d / e.len, dx = e.b.x - e.x, dz = e.b.z - e.z, h = Math.sqrt(dx * dx + dz * dz) || 1, w = Math.sin((d * 5.2) / e.r - e.t * 9 + e.seed) * 0.24 * e.r * Math.min(1, 0.25 + u * 4) * clamp((1 - u) * 4, 0.12, 1);
    return out.set(e.x + dx * u + (dz / h) * w, lerp(e.y, e.b.y, u) + Math.sin(Math.PI * clamp(u, 0, 1)) * e.arc, e.z + dz * u - (dx / h) * w);
  }
  function moveSnakes(dt) {
    let m = 0, h = 0;
    for (let q = 0; q < SK.length; q++) {
      const e = SK[q]; if (!e.on) continue;
      if (flowOf(e, dt) < 0) { star(null, e.b.x, e.b.y, e.b.z, 0.4 * e.r, 0.16, e.c, 0.8); continue; }
      const body = 2.1 * e.r, step = body / BEAD, late = e.t - e.secs, go = late < 0 ? e.len * (e.t / e.secs) : e.len + body * (late / DIVE);
      for (let i = 0; i <= BEAD; i++) {
        const d = go - i * step; if (d < 0 || d > e.len) continue;
        wriggle(e, d, _c); wriggle(e, d + 0.04, _b); const dx = _b.x - _c.x, dy = _b.y - _c.y, dz = _b.z - _c.z, n = 1 / (Math.sqrt(dx * dx + dy * dy + dz * dz) || 1); aim(dx, dy, dz);
        if (i) { const k = i / BEAD, w = e.r * 0.23 * (i < 2 ? 0.8 : 1 - k * k * 0.86); put3(beadMesh, m++, _c.x, _c.y, _c.z, w, w, step * 1.5, e.c, i % 3 ? 1 : 0.72); continue; }
        const s = e.r * 0.5, tx = dx * n, ty = dy * n, tz = dz * n, lick = 0.16 + 0.14 * Math.sin(e.t * 46), sx = tz, sz = -tx;
        put3(headMesh, h++, _c.x, _c.y, _c.z, s, s, s, e.c, 1);
        for (const j of SIDE) { glow(_c.x + tx * s * 0.2 + sx * j * s * 0.26, _c.y + s * 0.24, _c.z + tz * s * 0.2 + sz * j * s * 0.26, 0.09 * s + 0.01, 0, 0, 0, 1, EYE, 1, 0, 0.4, 0.4, 0.12); const L = s * (0.5 + lick); glow(_c.x + tx * L + sx * j * 0.07 * s, _c.y + ty * L, _c.z + tz * L + sz * j * 0.07 * s, 0.03 * s + 0.006, tx * s * lick * 1.6, 0, tz * s * lick * 1.6, 0, TONGUE, 0.9, 0, 0.2, 0.1, 0.1); }
        glow(_c.x, _c.y, _c.z, e.r * 0.6, 0, 0, 0, 1, e.c, 0.3, 0, 0.85, 0, -0.1);
      }
    }
    show(beadMesh, m); show(headMesh, h);
  }

  // 잔상: 칼을 내지르는 사람 모양이 빛깔로 남았다가 옅어져요
  const SA = few(view.low ? 6 : 12, () => ({ yaw: 0 })), shadeMesh = lit(shadeGeo(), SA.length);
  function shade(p, yaw, o) {
    const { secs = 0.4, color = '#b89cff', size = 1 } = o || {}, e = again(SA, p, secs, color); if (!e) return;
    e.yaw = yaw || 0; e.r = size;
  }
  function moveShades(dt) {
    let m = 0;
    for (let q = 0; q < SA.length; q++) {
      const e = SA[q]; if (!e.on) continue;
      const k = flowOf(e, dt); if (k < 0) continue;
      const f = Math.min(1, k * 12) * (1 - smooth(0.3, 1, k)), sx = Math.sin(e.yaw), cz = Math.cos(e.yaw), go = 0.22 * ease.out3(k) * e.r, s = e.r * (1 + 0.05 * k);
      _q.setFromAxisAngle(UP, e.yaw); put3(shadeMesh, m++, e.x + sx * go, e.y, e.z + cz * go, s * (1 - 0.25 * k), s * (1 + 0.08 * k), s, e.c, 0.95 * f);
      halo(e.x, e.y + 0.04, e.z, 0.75 * e.r, 0, 0, 1, e.c, 0.45 * f, 0.1, 0.7, 1, 0.1);
      for (let i = 0; i < 3; i++) { const y = e.y + (0.5 + 0.42 * i) * e.r, x = (hue(i * 3 + q) - 0.5) * 0.5 * e.r; glow(e.x + cz * x, y, e.z - sx * x, 0.03 * e.r, sx * 0.9 * e.r, 0, cz * 0.9 * e.r, 0, e.c, 0.5 * f, 0, 0.7, 0.3, 0.1); } // 등 뒤로 끌리는 빛줄기
    }
    show(shadeMesh, m);
  }

  // 끌린 자국: 빠르게 날아가는 몸이 지나간 한 토막. 이어서 부르면 긴 빛줄기로 보여요
  const TL = few(view.low ? 30 : 60, () => ({ dx: 0, dy: 0, dz: 0 }));
  function trail(from, to, o) {
    const { secs = 0.25, color = '#ffe08a', size = 0.3 } = o || {}; if (!at(to, _b)) return; const e = again(TL, from, secs, color); if (!e) return;
    e.dx = _b.x - e.x; e.dy = _b.y - e.y; e.dz = _b.z - e.z; e.r = size;
  }
  function moveTrails(dt) {
    for (let q = 0; q < TL.length; q++) {
      const e = TL[q]; if (!e.on) continue; const k = flowOf(e, dt); if (k < 0) continue;
      const f = 1 - k; glow(e.x + e.dx, e.y + e.dy, e.z + e.dz, e.r * (0.3 + 0.7 * f), e.dx * 1.15, e.dy * 1.15, e.dz * 1.15, 0, e.c, 0.95 * f, 0, 0.35, 0.7, 0.4);
    }
  }

  // 번개: 꺾이는 줄기와 곁가지. 0.18초 사이에 세 번 모양이 바뀌어요
  const ZIG = view.low ? 6 : 9, BRANCH = view.low ? 1 : 2, BO = few(view.low ? 6 : 14, () => ({ b: V() })), boltMesh = lit(beamGeo(false), BO.length * (ZIG + BRANCH * 3) * 2);
  function bolt(from, to, o) {
    const { secs = 0.18, color = '#fff0b0', width = 1 } = o || {}; if (!at(to, _b)) return;
    const e = again(BO, from, secs, color); if (!e) return;
    e.b.copy(_b); e.r = width * 0.3 * (1 + (reach(_a) - 1) * 0.5);
  }
  function link(m, a, b, w, c, l) { // a에서 b까지 빛 띠 두 겹(빛깔과 하얀 심)
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, n = Math.sqrt(dx * dx + dy * dy + dz * dz) * 1.04; aim(dx, dy, dz);
    put3(boltMesh, m++, a.x, a.y, a.z, w, w, n, c, l); put3(boltMesh, m++, a.x, a.y, a.z, w * 0.34, w * 0.34, n, WHITE, l); return m;
  }
  const _u = V(), _v = V(), _d = V(), _g = V(), _h = V();
  function moveBolts(dt) {
    let m = 0;
    for (let q = 0; q < BO.length; q++) {
      const e = BO[q]; if (!e.on) continue;
      const k = flowOf(e, dt); if (k < 0) continue;
      const turn = Math.floor(k * 3) * 17 + q * 13 + Math.floor(e.seed * 10), l = 1 - k * k * 0.85, w = e.r * (1 - 0.45 * k);
      _d.set(e.b.x - e.x, e.b.y - e.y, e.b.z - e.z); const len = _d.length() || 0.01, amp = clamp(len * 0.1, 0.08, 0.6); _d.multiplyScalar(1 / len);
      if (Math.abs(_d.y) > 0.9) _u.set(1, 0, 0); else _u.set(_d.z, 0, -_d.x).normalize(); _v.crossVectors(_d, _u);
      _c.set(e.x, e.y, e.z);
      for (let i = 1; i <= ZIG; i++) {
        const u = i / ZIG; _g.set(e.x, e.y, e.z).addScaledVector(_d, len * u);
        if (i < ZIG) _g.addScaledVector(_u, (hue(turn + i * 7) - 0.5) * 2 * amp).addScaledVector(_v, (hue(turn + i * 5 + 31) - 0.5) * 1.6 * amp);
        m = link(m, _c, _g, w, e.c, l);
        for (let j = 0; j < BRANCH; j++) if (i === 2 + j * Math.floor(ZIG / 2)) { // 곁가지는 옆으로 새며 가늘어져요
          _h.copy(_g); const s = hue(turn + j * 11) < 0.5 ? -1 : 1, one = Math.min(0.5, len / ZIG);
          for (let z = 0; z < 3; z++) { _b.copy(_h).addScaledVector(_d, one * 0.7).addScaledVector(_u, s * one * (0.4 + hue(turn + z * 3 + j))).addScaledVector(_v, (hue(turn + z + j * 9) - 0.5) * one * 1.6); m = link(m, _h, _b, w * (0.55 - 0.14 * z), e.c, l * 0.8); _h.copy(_b); }
        }
        _c.copy(_g);
      }
      glow(e.b.x, e.b.y, e.b.z, 1.9 * e.r, 0, 0, 0, 1, e.c, 0.6 * l, 0, 0.8, 0.4, 0.8); glow(e.b.x, e.b.y, e.b.z, 2.4 * e.r, 0, 0, 0, 2, e.c, l, e.seed, 0.45, 1, 0.9); glow(e.x, e.y, e.z, 1.2 * e.r, 0, 0, 0, 1, e.c, 0.5 * l, 0, 0.8, 0.4, 0.4);
    }
    show(boltMesh, m);
  }

  // 굵은 비도: 긴 빛줄기를 끌고 날아가 터지고, 지나간 줄은 잠깐 남아요. kind가 pike면 긴 창이에요
  const LC = few(view.low ? 8 : 16, () => ({ b: V(), d: V(), secs: 0.2, len: 1, hit: false, pike: false })), LINGER = 0.3;
  const lanceMesh = swarm(daggerGeo(), scaly, LC.length), pikeMesh = swarm(pikeGeo(), scaly, LC.length), trailMesh = lit(beamGeo(true), LC.length * 2);
  function lance(from, to, o) {
    const { secs = 0.22, color = '#ffd35a', size = 1, kind = '' } = o || {}; if (!at(to, _b)) return;
    const fly = Math.max(0.04, secs), e = again(LC, from, fly + LINGER, color); if (!e) return;
    e.secs = fly; e.hit = false; e.pike = kind === 'pike'; e.b.copy(_b); e.d.copy(_b).sub(_a); e.len = e.d.length(); if (e.len < 1e-3) { e.len = 1e-3; e.d.copy(AHEAD); } else e.d.multiplyScalar(1 / e.len); e.r = size * 1.1 * (1 + (reach(_a) - 1) * 0.35);
    gust((_a.x + _b.x) / 2, (_a.y + _b.y) / 2, (_a.z + _b.z) / 2, e.len * 0.55, 3.2);
  }
  function moveLances(dt) {
    let m = 0, t = 0, v = 0;
    for (let q = 0; q < LC.length; q++) {
      const e = LC[q]; if (!e.on || flowOf(e, dt) < 0) continue;
      const d = e.d, S = e.r, u = Math.min(1, e.t / e.secs), rest = Math.max(0, e.t - e.secs) / LINGER, go = e.len * u, x = e.x + d.x * go, y = e.y + d.y * go, z = e.z + d.z * go, f = (1 - rest) * (1 - rest);
      aim(d.x, d.y, d.z);
      if (rest < 0.5) { const s = S * Math.min(1, u * 6) * (1 - smooth(0.2, 0.5, rest)); put3(e.pike ? pikeMesh : lanceMesh, e.pike ? v++ : m++, x - d.x * 0.5 * S, y - d.y * 0.5 * S, z - d.z * 0.5 * S, s, s, S, STEEL, 1); }
      const w = S * 0.5 * (rest > 0 ? 1 + rest * 0.6 : 1); put3(trailMesh, t++, e.x, e.y, e.z, w, w, Math.max(0.01, go), e.c, 0.9 * f); put3(trailMesh, t++, e.x, e.y, e.z, w * 0.3, w * 0.3, Math.max(0.01, go), WHITE, 0.85 * f);
      if (!rest) {
        const n = Math.min(go, 1.8 * S); glow(x, y, z, 0.2 * S, d.x * n, d.y * n, d.z * n, 0, e.c, 0.8, 0, 0.75, 0.5, 0.3); glow(x, y, z, 0.5 * S, 0, 0, 0, 2, e.c, 0.8, e.t * 9, 0.5, 0.9, 0.5);
        for (const j of SIDE) { const a = e.t * 38, c = Math.cos(a) * 0.2 * S * j, v = Math.sin(a) * 0.2 * S * j, b = go - 0.35 * S; if (b > 0) glow(e.x + d.x * b + d.z * c, e.y + d.y * b + v, e.z + d.z * b - d.x * c, 0.04 * S, d.x * n * 0.6, d.y * n * 0.6, d.z * n * 0.6, 0, e.c, 0.8, 0, 0.6, 0.6, 0.3); } // 둘레를 감아 도는 빛
      } else if (!e.hit) { e.hit = true; star(null, e.b.x, e.b.y, e.b.z, 0.85 * S, 0.24, e.c, 0.9); ring(e.b, { color: e.c, size: 1.3 * S, secs: 0.3 }); spark(e.b, { n: 8, color: e.c, power: 1.2 }); }
    }
    show(lanceMesh, m); show(pikeMesh, v); show(trailMesh, t);
  }

  // ───────── 큰 것: fx_big.js ─────────
  const idle = () => {};
  const KIT = { ctx, scene, cam, at, colorOf, floorAt, reach, count, glow, halo, puff, mote, gust, swarm, put, put3, show, lit, few, again, flowOf, shine, hue, still, upload, ring, impact, splash, dust, spark, star, chips, bolt, V, uDay, warm: () => warm, T: () => T }; // 따로 둔 파일에 빌려주는 도구
  let big = { api: { orbit: () => ({ stop() {} }), pool: idle, giant: idle, dragon: idle }, update: idle }; // 못 만들면 큰 그림만 빠져요
  try {
    big = makeBig(KIT);
  } catch (e) { report(e, 'fx_big'); }
  // ───────── 새 캐릭터 다섯의 그림: fx_way.js(바람결, 회오리, 화살, 주먹, 결정, 영물, 문양) ─────────
  let way = { api: {}, update: idle }; // 못 만들면 이 그림들만 빠져요
  try { way = makeWay(KIT); } catch (e) { report(e, 'fx_way'); }

  // ───────── 화면 글자 ─────────
  const css = document.createElement('style'); css.textContent = CSS; document.head.appendChild(css);
  const root = ctx.root || document.body, layer = document.createElement('div');
  layer.className = 'f-layer'; layer.setAttribute('aria-hidden', 'true'); layer.style.setProperty('--f-ink', `url(${inkBlot()})`);
  root.insertBefore(layer, root.firstChild); // 맨 앞에 넣어서 창과 단추보다 아래에 깔려요
  const vig = document.createElement('div'); vig.className = 'f-vig'; layer.appendChild(vig);
  const NM = [], WD = [], ASIDE = [0, 0, 0, 1, -1, 1, -1], ABOVE = [0, 1, 2, 0.5, 0.5, 1.5, 1.5]; // 숫자가 비켜 갈 자리: 옆으로 숫자 폭의 몇 배, 위로 글자 크기의 몇 배
  for (let i = 0; i < (view.low ? 28 : 40); i++) { const el = document.createElement('div'); el.className = 'f-num'; layer.appendChild(el); NM.push({ el, on: false, t: 0, b: 0, idle: 0, life: 1, p: V(), x: 0, y: 0, dx: 0, dy: 0, fs: 28, half: 28, rank: 0, from: 1, pop: 1.3, key: null, kind: '', pre: '', say: '', cls: '', sum: 0, many: 0, crit: false, big: false, small: false, zoom: 1 }); }
  for (let i = 0; i < 4; i++) {
    const el = document.createElement('div'), ink = document.createElement('i'), tx = document.createElement('b');
    el.className = 'f-word'; el.append(ink, tx); layer.appendChild(el);
    WD.push({ el, ink, tx, on: false, t: 0, hold: 1, o: null, held: false, p: V(), fs: 58, rot: 0, flip: 1, half: 100 });
  }
  let nmRush = 0, wdAt = 0;
  function wideOf(s) { let w = 0; for (let i = 0; i < s.length; i++) w += s.charCodeAt(i) > 255 ? 1 : 0.58; return w; } // 글자 폭 어림(em)

  // cls: gold 은자, exp 경험치, crit 치명타, big, heal, hurt와 속성(fire ice bolt venom)과 동료(mate)
  // key와 val을 주면 같은 적에게 잇달아 들어간 피해를 한 숫자로 모아요. pre는 앞에 붙는 글, soft면 모을 숫자가 없을 때 새로 띄우지 않아요. k는 글자 크기에 곱하는 값
  // 자리가 겹치면 위나 옆으로 비켜서 떠요. 한꺼번에 몰리면 작은 것부터 건너뛰고, 큰 것과 금색은 지켜요
  const KINDS = /gold|exp|heal|hurt|fire|ice|bolt|venom|mate/, JOIN = 0.45, OPEN = 1; // 이만큼 끊기면 새 숫자, 이만큼 지나도 새 숫자(초)
  function paintNum(n) {
    const s = (n.key ? n.pre + fmtNum(n.sum) : n.say) + (n.crit ? '!' : '');
    n.fs = clamp(view.w * 0.056, 20, 28) * (n.crit ? 1.42 : n.big ? 1.26 : 1) * (1 + Math.min(0.28, n.many * 0.03)) * (n.small ? 0.82 : 1) * (n.k || 1);
    n.half = Math.min(view.w / 2, (wideOf(s) * n.fs) / 2 + 4);
    n.el.className = 'f-num' + tags(n.cls, 'f-n-'); n.el.textContent = s; n.el.style.fontSize = n.fs.toFixed(1) + 'px'; n.el.style.color = n.ink || '';
  }
  function taken(n, x, y) { // 그 자리에 다른 숫자가 떠 있는지
    for (let i = 0; i < NM.length; i++) { const q = NM[i]; if (q.on && q !== n && Math.abs(q.x - x) < (q.half + n.half) * 0.84 && Math.abs(q.y - y) < (q.fs + n.fs) * 0.44) return true; }
    for (const m of MI) if (m.on && Math.abs(m.x - x) < (m.half + n.half) * 0.9 && Math.abs(m.y - y) < (m.fs + n.fs) * 0.5) return true; // 작은 글도 비켜 가요
    return false;
  }
  function full() { // 숫자가 LOUD.nums만큼 떠 있으면 가장 작은 것
    if (!LOUD.on) return null; let k = 0, w = null; for (const q of NM) if (q.on) { k++; if (!w || q.rank < w.rank || (q.rank === w.rank && q.sum < w.sum)) w = q; } return k >= LOUD.nums ? w : null;
  }
  // 작은 글: 먹 없이 금빛으로, 머리 위에서 떠오르며 사라져요. 두 줄까지고 줄마다 자리가 따로라 안 겹쳐요
  const MI = [0, 1].map((i) => { const el = document.createElement('div'); el.className = 'f-word f-w-gold f-w-sm'; layer.appendChild(el); return { el, i, on: false, t: 0, x: 0, y: 0, fs: 29, half: 60 }; });
  painter.small = (text, color, slot) => {
    const m = MI[slot] || MI[0]; m.on = true; m.t = 0; m.fs = Math.min(clamp(view.w * 0.15, 44, 96) * LOUD.small.size, (view.w * 0.7) / Math.max(1, wideOf(text))); m.half = (wideOf(text) * m.fs) / 2 + 8;
    m.el.textContent = text; m.el.style.fontSize = m.fs.toFixed(1) + 'px'; m.el.style.color = color; m.el.style.visibility = 'visible'; drawMini(m);
  };
  function drawMini(m) {
    const h = ctx.hero, L = LOUD.small, k = clamp(m.t / L.secs, 0, 1); if (!h || !h.root) return; h.root.getWorldPosition(_p); _p.y += (h.height || 1.66) + L.up; toScreen(_p, cam, _o);
    const x = clamp(_o.x, m.half, Math.max(m.half, view.w - m.half)), y = Math.max((view.top0 || 0) + m.fs * (m.i ? 0.7 : 1.9), lowOf() + m.fs * 0.55, _o.y - m.i * (m.fs * 1.15 + L.rise) - L.rise * ease.out2(k)); m.x = x; m.y = y;
    m.el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) translate(-50%,-50%) scale(${lerp(0.7, 1, Math.min(1, m.t / 0.1)).toFixed(3)})`; m.el.style.opacity = _o.behind ? '0' : (Math.min(1, m.t / 0.06) * clamp((1 - k) / 0.3, 0, 1)).toFixed(2);
  }
  const topOf = (n) => (view.top0 || 0) + n.fs * 0.75;
  function num(p, text, o) {
    if (view.rest || numText(text, o)) return; // 절전 모드에서는 아무것도 안 보여요
    const { cls = '', key = null, val = 0, pre = '', soft = false, k: zoom = 1 } = o || {}, c = String(cls), crit = c.includes('crit'), big = crit || c.includes('big'), kind = (KINDS.exec(c) || ['hit'])[0];
    const rank = big || kind === 'gold' ? 2 : kind === 'exp' || kind === 'hurt' ? 1 : 0, sums = key !== null && val > 0;
    if (sums) for (let i = 0; i < NM.length; i++) {
      const n = NM[i]; if (!n.on || n.key !== key || n.kind !== kind || n.idle > JOIN || n.t > OPEN) continue;
      n.sum += val; n.many++; n.idle = 0; n.b = 0; n.from = 1; n.pop = crit ? 1.28 : 1.12; n.rank = Math.max(n.rank, rank); n.small = false;
      if (crit) n.cls = c; else if (big && !n.crit) n.cls = c; n.crit = n.crit || crit; n.big = n.big || big; n.life = n.t + (n.big ? 0.9 : 0.7); paintNum(n); return;
    }
    if (soft || (rank < 2 && nmRush > (rank ? 20 : 9))) return;
    const say = typeof text === 'number' ? fmtNum(text) : String(text == null ? '' : text) || (val > 0 ? pre + fmtNum(val) : ''); if (!say || !at(p, _a)) return; // 글 없이 val만 주면 그 수를 글로 써요
    let n = null; // 빈 자리, 없으면 덜 중한 것 가운데 가장 오래된 것
    for (let i = 0; i < NM.length; i++) { const q = NM[i]; if (!q.on) { n = q; break; } if (!n || q.rank < n.rank || (q.rank === n.rank && q.t > n.t)) n = q; }
    if (n.on && n.rank > rank) return; const weak = full(); if (weak) { if (weak.rank > rank || (weak.rank === rank && weak.sum > val)) return; n = weak; } // 한꺼번에 떠 있는 수가 차면 가장 작은 것이 비켜요
    n.small = nmRush > 5 && !rank; nmRush = Math.min(40, nmRush + 1);
    n.on = true; n.t = n.b = n.idle = 0; n.life = big ? 1.05 : 0.85; n.p.copy(_a); n.rank = rank; n.from = 0.55; n.pop = crit ? 1.6 : 1.25;
    n.key = sums ? key : null; n.kind = kind; n.sum = val; n.many = 0; n.pre = pre; n.say = say; n.cls = c; n.crit = crit; n.big = big; n.k = (o && o.k) || 1; n.ink = (o && o.ink) || ''; n.zoom = zoom; paintNum(n); // k: 더 크게, ink: 빛깔
    toScreen(n.p, cam, _o); let free = false;
    for (let k = 0; k < ASIDE.length && !free; k++) { n.dx = ASIDE[k] * n.half * 1.8; n.dy = -ABOVE[k] * n.fs; free = !taken(n, clamp(_o.x + n.dx, n.half, view.w - n.half), Math.max(topOf(n), _o.y + n.dy - n.fs * 1.55)); }
    if (!free && !rank) { n.on = false; n.el.style.visibility = 'hidden'; return; } // 빈 자리가 없으면 작은 숫자는 띄우지 않아요
    n.el.style.visibility = 'visible'; drawNum(n);
  }
  function drawNum(n) {
    toScreen(n.p, cam, _o);
    const t = n.t, b = n.b, left = n.life - t, r = ease.out3(clamp(t / 0.36, 0, 1)), top = topOf(n);
    const sc = b < 0.08 ? lerp(n.from, n.pop, b / 0.08) : b < 0.2 ? lerp(n.pop, 1, ease.out2((b - 0.08) / 0.12)) : 1;
    n.x = clamp(_o.x + n.dx, n.half, view.w - n.half); n.y = Math.max(top, _o.y + n.dy - n.fs * 1.55);
    const x = clamp(_o.x + n.dx * r, n.half, view.w - n.half), y = Math.max(top, _o.y + n.dy - n.fs * (0.2 + 1.35 * r) - Math.min(t, 1.2) * 12);
    n.el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) translate(-50%,-50%) scale(${sc.toFixed(3)})`;
    n.el.style.opacity = _o.behind ? '0' : left < 0.26 ? Math.max(0, left / 0.26).toFixed(2) : '1';
  }

  function word(text, o) {
    if (view.rest || speak(text, o || {}, 'word')) return; // 얼마나 크게 말할지는 voice.js가 정해요
    const { p = null, cls = '', secs = 0.8, color = '' } = o || {}, s = String(text == null ? '' : text);
    if (!s) return;
    const held = !!at(p, _a);
    if (!held) for (let i = 0; i < WD.length; i++) { const w = WD[i]; if (w.on && !w.held) w.t = Math.max(w.t, w.hold + 0.1); } // 가운데에는 하나만. 앞엣것은 얼른 비켜요
    const w = WD[wdAt]; wdAt = (wdAt + 1) % WD.length;
    w.on = true; w.t = 0; w.hold = Math.max(0.2, secs); w.held = held; w.o = moves(p); if (held) w.p.copy(_a);
    w.rot = rnd(-4.5, 2.5); w.flip = chance(0.5) ? -1 : 1;
    w.fs = Math.min(clamp(view.w * 0.15, 44, 96) * (String(cls).includes('big') ? 1.2 : 1), (view.w * 0.84) / Math.max(1, wideOf(s))); // 긴 말도 화면 안에 들어오게
    w.half = Math.min(view.w / 2, (wideOf(s) * w.fs) / 2 + 10);
    w.el.className = 'f-word' + tags(cls, 'f-w-'); w.el.style.color = color; w.tx.textContent = s;
    if (o && o.ask) { w.tx.textContent = s.slice(0, -1); const mk = document.createElement('s'); mk.textContent = '?'; mk.style.cssText = 'color:#ffd54a;text-decoration:none'; w.tx.append(mk); } // 아직 못 본 합일을 낼 고유 무기는 끝의 물음표만 금빛이에요
    w.el.style.fontSize = w.fs.toFixed(1) + 'px'; w.el.style.visibility = 'visible';
    drawWord(w);
  }
  function drawWord(w) {
    const t = w.t, out = clamp((t - w.hold) / 0.22, 0, 1);
    let x = view.w / 2, y = view.h * 0.27, a = 1;
    if (w.held) {
      if (w.o) at(w.o, w.p);
      toScreen(w.p, cam, _o); if (_o.behind) a = 0;
      x = clamp(_o.x, w.half, view.w - w.half); y = clamp(_o.y, w.fs * 1.3, view.h - w.fs * 1.3);
    }
    // 도장처럼 쿵 내려앉고, 살짝 눌렸다 펴지고, 머물다 옅어져요
    const sc = t < 0.12 ? lerp(1.35, 1, ease.in2(t / 0.12)) : t < 0.25 ? 1 - 0.045 * Math.sin(((t - 0.12) / 0.13) * Math.PI) : 1 + 0.05 * out;
    a *= Math.min(1, t / 0.05) * (1 - out);
    w.el.style.transform = `translate3d(${x.toFixed(1)}px,${(y - 8 * out).toFixed(1)}px,0) translate(-50%,-50%) rotate(${w.rot.toFixed(1)}deg) scale(${sc.toFixed(3)})`;
    w.el.style.opacity = a.toFixed(2);
    // 먹은 글자가 닿는 때에 퍼지고, 그 뒤로도 천천히 번져요
    const k = ease.out3(clamp((t - 0.05) / 0.16, 0, 1)), sp = 0.55 + 0.45 * k + 0.06 * Math.min(1, t);
    w.ink.style.transform = `scale(${(sp * w.flip).toFixed(3)},${sp.toFixed(3)})`; w.ink.style.opacity = (0.92 * k).toFixed(2);
  }

  let vigTo = 0, vigK = 0, vigSeen = 0, vigColor = '';
  function vignette(color, k) {
    vigTo = clamp(+k || 0, 0, 1);
    if (!vigTo || !color) return; // 옅어질 때는 있던 색 그대로
    const c = colorOf(color);
    if (c.r * 0.3 + c.g * 0.59 + c.b * 0.11 > 0.6) vigTo *= 0.45; // 하얗게 번쩍이지 않게 밝은 색은 눌러요
    if (color !== vigColor) { vigColor = color; vig.style.setProperty('--f-vc', color.isColor ? color.getStyle() : color); }
  }
  function moveText(raw) {
    clock += raw; nmRush = Math.max(0, nmRush - raw * 45); voiceStep(raw);
    for (const m of MI) if (m.on) { m.t += raw; if (m.t >= LOUD.small.secs || view.rest) { m.on = false; m.el.style.visibility = 'hidden'; m.el.style.opacity = '0'; } else drawMini(m); }
    for (let i = 0; i < NM.length; i++) {
      const n = NM[i]; if (!n.on) continue;
      n.t += raw; n.b += raw; n.idle += raw;
      if (n.t >= n.life) { n.on = false; n.key = null; n.el.style.visibility = 'hidden'; n.el.style.opacity = '0'; } else drawNum(n);
    }
    for (let i = 0; i < WD.length; i++) {
      const w = WD[i]; if (!w.on) continue;
      w.t += raw;
      if (w.t >= w.hold + 0.22) { w.on = false; w.o = null; w.el.style.visibility = 'hidden'; w.el.style.opacity = '0'; } else drawWord(w);
    }
    vigK = Math.abs(vigTo - vigK) < 0.004 ? vigTo : damp(vigK, vigTo, 10, raw);
    if (vigK !== vigSeen) { vigSeen = vigK; vig.style.opacity = vigK.toFixed(3); }
  }

  // ───────── 매 프레임 ─────────
  const bad = {};
  function part(name, f, dt) { // 한 군데가 터져도 나머지 효과와 게임은 계속 돌아요
    try { f(dt); } catch (e) { if (!bad[name]) { bad[name] = true; report(e, 'fx ' + name); } }
  }
  const bigStep = (dt) => big.update(dt), wayStep = (dt) => way.update(dt);
  function update(dt) {
    dt = clamp(dt || 0, 0, 0.1); T += dt;
    cam.updateMatrixWorld(); // 카메라가 막 움직였어도 글자가 한 프레임 늦지 않게
    uH.value = view.h || 844;
    const f = scene.fog; uAmb.value = f && f.color ? clamp(0.46 + (f.color.r * 0.3 + f.color.g * 0.59 + f.color.b * 0.11) * 1.2, 0.5, 1) : 1; // 밤에는 연기가 하얗게 뜨지 않게
    const land = ctx.world && ctx.world.land, F = land && land.floor; uDay.value = F ? clamp(((F[0] * 0.3 + F[1] * 0.59 + F[2] * 0.11) / 255 - 0.52) / 0.26, 0, 1) : 0; shine.opacity = (1 - 0.45 * uDay.value) * uDim.value;
    part('불티', moveSparks, dt);
    part('따라가기', moveJobs, dt); part('기운', moveFlow, dt); part('엽전', moveCoins, dt); part('암기', moveDarts, dt); part('도착', closeJobs, dt);
    part('조각', moveShards, dt); part('부스러기', moveChips, dt);
    part('빛점', moveMotes, dt); part('반짝', moveStars, dt); part('오라', moveAura, dt);
    part('연기', movePuffs, dt); part('고리', moveRings, dt); part('베기', moveCuts, dt); part('댓잎', moveLeaves, dt);
    part('꽃잎', movePetals, dt); part('안개', moveClouds, dt); part('검기', moveMoons, dt); part('나는 검', moveSwords, dt);
    part('맞은 자리', moveImpacts, dt); part('검풍', moveWinds, dt); part('물보라', moveSplash, dt); part('솟는 빛', moveBursts, dt);
    part('뱀', moveSnakes, dt); part('잔상', moveShades, dt); part('번개', moveBolts, dt); part('비도', moveLances, dt); part('큰 그림', bigStep, dt); part('새 그림', wayStep, dt);
    part('끌린 자국', moveTrails, dt);
    PF.end(); RB.end(); CB.end(); GB.end(); part('빛의 짙기', lightStep, clamp(time.raw > 0 ? time.raw : dt, 0, 0.1));
    part('글자', moveText, clamp(time.raw > 0 ? time.raw : dt, 0, 0.1));
    if (doneQ.length) { // 여기서 다시 효과를 불러도 엉키지 않아요
      const n = doneQ.length;
      for (let i = 0; i < n; i++) { try { doneQ[i](); } catch (e) { report(e, 'fx onEnd'); } }
      doneQ.splice(0, n);
    }
    if (warm > 0) warm--;
  }

  return {
    spark, chips, dust, smoke, ring, slash, flow, dart, coins, shards, glint, aura, num, word, vignette, leaves, update,
    petals, cloud, crescent, sword, impact, vortex, splash, burst, // 스킬마다 다른 그림
    snake, shade, bolt, lance, trail, ...big.api, ...way.api,
  };
}
