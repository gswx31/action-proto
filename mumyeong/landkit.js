// 땅 짓는 도구 모음. 옛 땅(world.js)과 스테이지마다의 새 땅(land_1.js ~ land_6.js)이 함께 써요. 쓰는 법은 KIT.md에 있어요.
// 앞쪽은 world.js에서 옮겨 온 것(난수, 색, 모양 모으기, 지붕, 재질, 무늬, 하늘), 뒤쪽은 새 땅을 짓는 K예요.
import { THREE, TAU, DEV, clamp, lerp, smooth, view, canvasTex } from './core.js';

// ───────── 늘 같은 세상이 나오게 씨앗을 정해 둔 난수 ─────────
let seed = 1;
const reseed = (n) => { seed = n; }; // 땅을 짓기 바로 앞에 불러요. 씨앗은 1보다 크고 21억보다 작은 수
const aside = (n, make) => { const keep = seed; seed = n; try { return make(); } finally { seed = keep; } }; // 차례를 흐트러뜨리지 않고 따로 난수를 써요
const R = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const rr = (a, b) => a + R() * (b - a);
const hash = (x, y) => { let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function vn(x, y) { // 부드럽게 이어지는 얼룩 0~1
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return lerp(lerp(hash(i, j), hash(i + 1, j), a), lerp(hash(i, j + 1), hash(i + 1, j + 1), a), b);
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
    this.p = []; this.n = []; this.c = []; this.t = o.uv ? [] : null; this.w = o.wave ? [] : null; this.m = o.mark ? [] : null; this.mk = null; // 점 배열의 4, 5번째는 무늬 자리, 6번째는 펄럭임. mark는 깃발에 새긴 무늬의 빛깔
    this.ao = o.ao === undefined ? 0.28 : o.ao; // 땅에 가까울수록 조금 어둡게
    this.at(0, 0, 0);
  }
  at(x, y, z, ry = 0, s = 1) { this.ox = x; this.oy = y; this.oz = z; this.cs = Math.cos(ry) * s; this.sn = Math.sin(ry) * s; this.s = s; return this; }
  vert(x, y, z, nx, ny, nz, C, k, q) {
    const f = y < 1.3 && this.ao ? k * (1 - this.ao * (1 - Math.max(0, y) / 1.3)) : k;
    this.p.push(x + this.ox, y + this.oy, z + this.oz); this.n.push(nx, ny, nz); this.c.push(C.r * f, C.g * f, C.b * f);
    if (this.t) this.t.push(q[3] || 0, q[4] || 0);
    if (this.w) this.w.push(q[5] || 0);
    if (this.m) { const M = this.mk || C; this.m.push(M.r, M.g, M.b); }
  }
  mark(c) { this.mk = c ? col(c) : null; return this; }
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
    set('position', this.p, 3); set('normal', this.n, 3); set('color', this.c, 3); if (this.t) set('uv', this.t, 2); if (this.w) set('aW', this.w, 1); if (this.m) set('aB', this.m, 3);
    g.computeBoundingSphere(); this.p = this.n = this.c = this.t = this.w = this.m = null; return g;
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
// uHoleY 이 높이 위만 뚫어요(비탈진 새 땅에서는 주인공 발밑 + 1), uDeep [이 높이 아래로, 1미터마다 몇 미터 먼 듯이] 벼랑 밑이 안개에 잠겨요, uGrain 바닥 결 열네 장
const U = { uT: { value: 0 }, uHero: { value: new THREE.Vector2(-9999, -9999) }, uHoleR: { value: 1 }, uHeroDepth: { value: 0 }, uDot: { value: 1 }, uHoleY: { value: 1 }, uDeep: { value: new THREE.Vector2(-1000, 0) }, uGrain: { value: null } };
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
uniform vec2 uHero; uniform float uHoleR, uHeroDepth, uDot, uHoleY; varying vec2 vHole;
float bay2( vec2 a ) { a = floor( a ); return fract( a.x / 2.0 + a.y * a.y * 0.75 ); }
`,
  // 주인공보다 카메라에 가깝고 1미터보다 높은 조각을 주인공 둘레에서 버려요. 가장자리는 체크무늬로 성글어져요
  hole: `
  {
    float hr = distance( gl_FragCoord.xy, uHero ) / uHoleR;
    if ( hr < 1.0 && vHole.x > uHoleY && vHole.y < uHeroDepth - 0.7 ) {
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
  // ── 아래는 새 땅의 재질 ──
  deep: '#ifdef USE_FOG\n  vFogDepth += max( 0.0, uDeep.x - mmW.y ) * uDeep.y;\n#endif\n',
  // 바닥과 물이 함께 쓰는 값. aB 바깥(밝은) 빛깔, aG [경계까지 거리, 안쪽 결, 바깥 결] 또는 [물가까지 거리, 종류, 밝기], aE [경계의 울퉁불퉁, 테두리 그늘, 안쪽 결의 세기, 바깥 결의 세기] 또는 [흐르는 쪽 x, z, 0, 0]
  faceV: 'attribute vec3 aB, aG; attribute vec4 aE; varying vec3 vGb, vGg; varying vec4 vGe; varying vec2 vGp;\n',
  face: '{ vec3 gN = abs( normal ); vGb = aB; vGg = aG; vGe = aE; vGp = gN.y > 0.55 ? mmW.xz : ( gN.x > gN.z ? mmW.zy : mmW.xy ); }\n',
  faceF: 'uniform sampler2DArray uGrain; uniform float uT; varying vec3 vGb, vGg; varying vec4 vGe; varying vec2 vGp;\n',
  // 한 삼각형 안에서 두 바닥의 경계를 또렷하게 그어요. 결은 5미터마다 되풀이돼요
  ground: `
  {
    float gq = texture( uGrain, vec3( vGp * 0.057, 0.0 ) ).r, gm = texture( uGrain, vec3( vGp * 0.21 + 0.37, 0.0 ) ).r;
    float ge = vGg.x + ( gm - 0.5 ) * vGe.x, gk = smoothstep( - 0.045, 0.045, ge ), gg = texture( uGrain, vec3( vGp * 0.2, floor( ( gk < 0.5 ? vGg.y : vGg.z ) + 0.5 ) ) ).r;
    diffuseColor.rgb = mix( diffuseColor.rgb, vGb, gk ) * max( 0.12, 1.0 + ( gg - 0.5 ) * 2.0 * mix( vGe.z, vGe.w, gk ) ) * ( 0.88 + 0.24 * gq ) * ( 1.0 - vGe.y * ( 1.0 - smoothstep( 0.0, 0.42, abs( ge ) ) ) );
  }
`,
  // 물 0, 용암 1, 얼음 2, 독과 기운 3
  fluid: `
  {
    float wk = floor( vGg.y + 0.5 ), wg = vGg.z; vec2 wp = vGp, wf = vGe.xy * uT; vec3 w1 = vGb;
    float wa = texture( uGrain, vec3( wp * 0.1 - wf * 0.1 + uT * 0.006, 0.0 ) ).r;
    float wb = texture( uGrain, vec3( wp * 0.17 - wf * 0.17 + vec2( wa * 0.2, - uT * 0.012 ), 0.0 ) ).r;
    float wc = texture( uGrain, vec3( wp * 0.2, 9.0 ) ).r, wd = texture( uGrain, vec3( wp * 0.06 + vec2( uT * 0.013, - uT * 0.008 ), 0.0 ) ).r;
    float we = vGg.x + ( wc - 0.45 ) * 0.3, wl = 1.0 - smoothstep( 0.0, 0.05, abs( wa - wb ) ); if ( we > 0.0 ) discard;
    if ( wk < 0.5 ) {
      diffuseColor.rgb = mix( diffuseColor.rgb, w1, 0.3 * wb + 0.55 * wl ) + w1 * 0.7 * ( 1.0 - smoothstep( 0.05, 0.2 + 0.1 * sin( uT * 1.3 + wp.x * 0.8 ), - we ) );
      totalEmissiveRadiance += w1 * wg * ( 0.1 + 0.4 * wl );
    } else if ( wk < 1.5 ) {
      float wh = max( smoothstep( 0.5, 0.72, wa * 0.55 + wb * 0.45 ), 0.8 * ( 1.0 - smoothstep( 0.0, 0.06, abs( wb - 0.4 ) ) ) );
      wh = max( wh, 0.75 * ( 1.0 - smoothstep( 0.1, 0.4, - we ) ) );
      diffuseColor.rgb *= 1.0 - 0.8 * wh; totalEmissiveRadiance += ( w1 * wh * wh * ( 1.5 + 0.2 * sin( uT * 1.1 + wa * 9.0 ) ) + w1 * vec3( 0.2, 0.09, 0.05 ) ) * wg;
    } else if ( wk < 2.5 ) {
      diffuseColor.rgb = mix( diffuseColor.rgb * ( 0.8 + 0.4 * wb ), vec3( 0.75, 0.88, 0.96 ), smoothstep( 0.56, 0.92, wc ) * 0.8 );
      totalEmissiveRadiance += w1 * wg * smoothstep( 0.45, 0.95, wd ) * ( 1.0 - 0.6 * smoothstep( 0.56, 0.92, wc ) );
    } else {
      diffuseColor.rgb = mix( diffuseColor.rgb, w1, 0.35 * wb ); totalEmissiveRadiance += w1 * wg * ( 0.1 + 0.3 * wb + 0.6 * wl + 0.5 * ( 1.0 - smoothstep( 0.05, 0.3, - we ) ) );
    }
  }
`,
  gem: 'totalEmissiveRadiance += diffuseColor.rgb * 0.62;\n', // 스스로 은은히 빛나는 돌과 버섯
  mark: 'diffuseColor.rgb = mix( vColor.rgb, vGb, sampledDiffuseColor.r ) * ( 0.3 + 0.9 * sampledDiffuseColor.g );\n', // 깃발: 무늬판의 빨강은 새긴 무늬, 초록은 천의 주름
};
const dyed = () => ({ uDye: { value: new THREE.Vector4(1, 1, 1, 0) }, uDye2: { value: new THREE.Vector4(1, 1, 1, 1) }, uCap: { value: new THREE.Vector4(1, 1, 1, 0) }, uPick: { value: 0 } }); // 재질마다 따로 갖는 물감. 세기가 0이면 제 빛깔 그대로예요
function patch(mat, o) { // o: dye 철 따라 물들이기, hole 주인공 둘레 구멍, sway 1 대나무 2 풀, soft 앞뒤 같은 밝기, band 마디, swing 등롱, flame 불꽃, wave 깃발, water 물결. 새 땅: ground 바닥, fluid 물과 용암, gem 빛나는 돌, mark 깃발 무늬, deep 벼랑 밑 안개
  const key = 'mumyeong ' + JSON.stringify(o);
  const add = (s, at, code, before) => (code ? s.replace(at, before ? code + at : at + '\n' + code) : s);
  const pot = o.dye ? (mat.userData.dye = dyed()) : null; mat.customProgramCacheKey = () => key;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U, pot);
    let v = 'uniform float uT;\n', v0 = '', v1 = '', v2 = '', v3 = '', f = '', f0 = '', f1 = '';
    if (o.hole || o.sway || o.water || o.ground || o.fluid || o.deep) v1 += GL.world;
    if (o.sway) { if (o.sway === 1) v += GL.swayDef; v1 += (o.sway === 1 ? GL.tall : GL.grass) + GL.push; v2 += GL.back; }
    if (o.hole) { v += 'varying vec2 vHole;\n'; v1 += 'vHole = vec2( mmW.y, - mvPosition.z );\n'; f += GL.holeDef; f0 += GL.hole; }
    if (o.band) { v += 'varying float vBH;\n'; v0 += 'vBH = position.y * length( instanceMatrix[ 1 ].xyz );\n'; f += 'varying float vBH;\n'; f1 += GL.band; }
    if (o.wave) { v += 'attribute float aW;\n'; v0 += GL.wave; }
    if (o.swing) v0 += GL.swing;
    if (o.flame) v0 += GL.flame;
    if (o.dye) { v += 'varying float vUp;\n'; v0 += GL.up; f += 'varying float vUp; uniform vec4 uDye, uDye2, uCap; uniform float uPick;\n'; f1 += GL.dye; }
    if (o.water) { v += 'varying vec3 vWp;\n'; v1 += 'vWp = mmW.xyz;\n'; f += 'uniform float uT; varying vec3 vWp;\n'; f1 += GL.water; }
    if (o.deep) { v += 'uniform vec2 uDeep;\n'; v3 += GL.deep; }
    if (o.ground || o.fluid) { v += GL.faceV; v1 += GL.face; f += GL.faceF; f1 += o.ground ? GL.ground : GL.fluid; }
    if (o.gem) f1 += GL.gem;
    if (o.mark) { v += 'attribute vec3 aB; varying vec3 vGb;\n'; v0 += 'vGb = aB;\n'; f += 'varying vec3 vGb;\n'; f1 += GL.mark; }
    let a = sh.vertexShader, b = sh.fragmentShader;
    a = add(a, '#include <common>', v); a = add(a, '#include <begin_vertex>', v0); a = add(a, '#include <project_vertex>', v1); a = add(a, '#include <worldpos_vertex>', v2); a = add(a, '#include <fog_vertex>', v3);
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

function mapleGeo() { // 단풍나무. 붉은 잎 뭉치 넷
  const b = new Bag({ ao: 0.2 }); b.cyl(0.21, 0.13, 1.9, 0, 0, 0, '#4a2f24', 7, 0.04, -0.08, 0, 1, false).beam([[0.1, 1.6, 0], [0.85, 2.7, 0.2]], 0.06, 0.06, '#4a2f24').beam([[0.1, 1.5, 0], [-0.7, 2.6, -0.1]], 0.06, 0.06, '#4a2f24');
  b.blob(0.1, 3.5, 0, 1.25, 0.95, 1.15, '#cf3a1c', 21, 1).blob(1.05, 2.85, 0.3, 0.95, 0.66, 0.85, '#b82a18', 22, 1).blob(-0.95, 2.75, 0.1, 1, 0.7, 0.9, '#e0561f', 23, 1).blob(0.1, 2.95, 0.85, 0.85, 0.55, 0.7, '#d9742a', 24, 1); return b.bake();
}
function shardGeo() { // 땅에서 솟은 모난 기둥 다섯. 얼음 기둥과 달아오른 돌에 써요
  const b = new Bag({ ao: 0.2 });
  for (const [x, z, h, r, rx, rz] of [[0, 0, 2.3, 0.34, 0.05, -0.06], [0.42, 0.1, 1.5, 0.25, 0.1, -0.34], [-0.4, 0.14, 1.25, 0.23, 0.12, 0.38], [0.08, 0.42, 0.9, 0.2, 0.42, 0.05], [-0.1, -0.36, 1.6, 0.22, -0.26, 0.1]]) b.cyl(r * 0.8, r, h * 0.62, x, -0.1, z, '#9fb0c0', 5, rx, rz, 0, 1, false).cyl(r, 0, h * 0.38, x - Math.sin(rz) * h * 0.61, h * 0.61 * Math.cos(rx) * Math.cos(rz) - 0.1, z + Math.cos(rz) * Math.sin(rx) * h * 0.61, '#ffffff', 5, rx, rz, 0, 1, false);
  return b.bake();
}

// ───────── 번짐, 불티, 반딧불이, 안개, 연기: 점 하나가 네모 하나. 한 땅을 한 번에 그려요 ─────────
const ORDER = [3, 2, 4, 5, 6, 0, 1, 2];
function glowGeo(glow) { // glow: [{ k, x, y, z, s, c, a, id }]. k: 0 등불 번짐 1 바닥 빛 2 불 번짐 3 불티 4 반딧불이 5 안개 6 연기 7 바닥 불빛
  glow.sort((a, b) => ORDER[a.k] - ORDER[b.k]); // 안개와 연기를 먼저, 빛을 나중에
  const P = [], Q = [], K = [], C = [], I = []; glow.forEach((o, i) => { for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(o.x, o.y, o.z); Q.push(u, v); K.push(o.k, o.s, o.id, o.a); C.push(o.c[0], o.c[1], o.c[2]); } const n = i * 4; I.push(n, n + 1, n + 2, n, n + 2, n + 3); });
  return geoOf({ position: [P, 3], aQ: [Q, 2], aK: [K, 4], aC: [C, 3] }, I);
}
const lightMat = (uniforms, vertexShader, fragmentShader) => new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }); // 빛은 더하고 안개는 덮어요
const glowMat = (G) => lightMat(G, `
attribute vec2 aQ; attribute vec4 aK; attribute vec3 aC; uniform float uT, uLamp, uNight; uniform vec4 uWarm; uniform vec2 uFogR; uniform vec3 uMist; varying vec2 vQ; varying vec4 vC;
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
  vec4 mv = viewMatrix * vec4( flat_ > 0.5 ? p + vec3( aQ.x * s, 0.0, - aQ.y * s ) : p, 1.0 );
  if ( flat_ < 0.5 ) { mv.xy += aQ * s; mv.z += min( 0.35, s * 0.5 ); }
  gl_Position = projectionMatrix * mv; a *= 1.0 - smoothstep( uFogR.x, uFogR.y, - mv.z );
  vQ = aQ * 0.5 + 0.5; vC = veil > 0.5 ? vec4( uMist * a, a ) : vec4( aC * uWarm.rgb * a, 0.0 );
}
`, `
uniform sampler2D uMap; varying vec2 vQ; varying vec4 vC;
void main() { float t = texture2D( uMap, vQ ).a; if ( t < 0.004 ) discard; gl_FragColor = vC * t; }
`);

// ───────── 여러 땅이 함께 쓰는 모양. 한 번만 짓고 버리지 않아요 ─────────
const KEEP = new Map();
function once(name, make) { let g = KEEP.get(name); if (!g) { let h = 7; for (const c of name) h = (h * 31 + c.charCodeAt(0)) % 2147483600; KEEP.set(name, (g = aside(h + 1, make))); } return g; }

// ───────── 부술 수 있는 항아리와 숨은 상자 한 벌 ─────────
let BIT = null;
function bits() { // 날아갈 조각. 부를 때마다 새 메시를 주지만 모양과 재질은 나눠 써요
  if (BIT) return BIT;
  const shard = (j0, j1, span) => {
    const b = new Bag({ ao: 0 }), c = JAR[(j0 + j1) >> 1], r = c[0] * 0.9, p = (q, k) => { const a = (k / 2 - 0.5) * span; return [Math.sin(a) * q[0], q[1] - c[1], Math.cos(a) * q[0] - r]; };
    for (let j = j0; j < j1; j++) for (let k = 0; k < 2; k++) b.quad(p(JAR[j], k), p(JAR[j], k + 1), p(JAR[j + 1], k + 1), p(JAR[j + 1], k), JAR[j + 1][2], null, 0.95 + 0.1 * k);
    return { g: b.bake(), y: c[1], r };
  };
  return (BIT = { low: shard(1, 3, 1.35), high: shard(3, 5, 1.7), lid: { g: lathe(new Bag({ ao: 0 }), [[0.215, -0.06, '#d8c294'], [0.2, 0, '#e0cc9e'], [0, 0.05, '#e6d4a8']], 9).bake(), y: 0.66, r: 0 },
    plank: { g: new Bag({ ao: 0 }).box(0.5, 0.05, 0.15, 0, 0, 0, '#96643c').bake(), y: 0.4, r: 0.12 }, strap: { g: new Bag({ ao: 0 }).box(0.07, 0.02, 0.3, 0, 0, 0, IRON).bake(), y: 0.46, r: 0.2 }, lock: { g: new Bag({ ao: 0 }).box(0.12, 0.14, 0.05, 0, 0, 0, '#d9a94e').bake(), y: 0.38, r: 0.26 } });
}
function propSet(root, M, list, get = once) { // list: [{ kind: 'jar' 또는 'chest', x, y, z, ry, s }]. get: 모양을 어디서 얻는지(새 땅은 함께 쓰고, 옛 땅은 난수 차례를 지키려고 그 자리에서 지어요)
  const num = { jar: 0, chest: 0 }, fit = list.map((p) => ({ n: num[p.kind]++, ry: p.ry, s: p.s })), props = list.map((p) => ({ x: p.x, z: p.z, kind: p.kind, broken: false, y: p.y })), own = [];
  const several = (geo, n) => { const m = new THREE.InstancedMesh(geo, M.jar, Math.max(1, n)); m.count = n; for (let i = 0; i < n; i++) m.setColorAt(i, tint('#ffffff', '#cdb59a', hash(i, 9))); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.matrixAutoUpdate = false; m.customDepthMaterial = M.manyDark; m.visible = n > 0; root.add(m); own.push(m); return m; };
  const jarA = several(get('jarA', () => lathe(new Bag(), JAR, 10).bake()), num.jar), jarB = several(get('jarB', () => brokenJar().bake()), num.jar), boxA = several(get('boxA', () => chestBox(false).bake()), num.chest), boxB = several(get('boxB', () => chestBox(true).bake()), num.chest);
  const stand = (m, p, q, on) => { _q.setFromEuler(_e.set(0, q.ry, 0)); m.setMatrixAt(q.n, _m.compose(_v.set(p.x, p.y, p.z), _q, _s.setScalar(on ? q.s : 0))); m.instanceMatrix.needsUpdate = true; };
  const set = (i, broken) => { const p = props[i], q = fit[i], jar = p.kind === 'jar'; p.broken = broken; stand(jar ? jarA : boxA, p, q, !broken); stand(jar ? jarB : boxB, p, q, broken); if (broken) (jar ? jarB : boxB).visible = true; };
  props.forEach((p, i) => set(i, false)); jarB.visible = boxB.visible = false; // 하나라도 부서진 뒤부터 그려요
  function smash(i) { // 부수고, 날아갈 조각을 돌려줘요
    const p = props[i]; if (!p || p.broken) return []; const q = fit[i], out = [], B = bits(); set(i, true);
    const add = (o, a) => { const m = new THREE.Mesh(o.g, M.piece); m.position.set(p.x + Math.sin(a) * o.r * q.s, p.y + o.y * q.s, p.z + Math.cos(a) * o.r * q.s); m.rotation.y = a; m.scale.setScalar(q.s); m.castShadow = true; m.userData.shared = true; out.push(m); };
    if (p.kind === 'jar') { for (let k = 0; k < 4; k++) add(B.low, q.ry + k * 1.57); for (let k = 0; k < 3; k++) add(B.high, q.ry + 0.5 + k * 2.09); add(B.lid, q.ry); }
    else { for (let k = 0; k < 4; k++) add(B.plank, q.ry + k * 1.57); add(B.strap, q.ry + 0.9); add(B.strap, q.ry - 0.9); add(B.lock, q.ry); }
    return out;
  }
  return { props, set, smash, dispose() { for (const m of own) { root.remove(m); m.dispose(); } } };
}

export { reseed, aside, once, R, rr, hash, vn, col, tint, sr, geoOf, lathe, roof, patch, Bag, U, BEND, DEG, MOON, JAR };
export { STONE, STONE2, WOOD, WOOD2, RED, WALL, TILE, TILE2, TILE3, ROPE, STRAW, IRON, BARK, UP, DOWN, SIDE };
export { leafTex, paneTex, paintArt, brush, PANE, GUEST, DOOR, PAPER, ART, SKY_V, SKY_F, RIDGE_V, RIDGE_F, ridgeGeo };
export { stalkGeo, leafGeo, tuftGeo, lanternGeo, flameGeo, pineGeo, mapleGeo, shardGeo, glowGeo, glowMat, propSet };

// ═════════ 새 땅의 재질과 무늬 ═════════
// 바닥의 결 열네 장. 가운데 밝기가 제 빛깔이고, 5미터마다 이어져요
const GRAIN = { cloud: 0, dirt: 1, grass: 2, slab: 3, tile: 4, rock: 5, snow: 6, plankX: 7, plankZ: 8, ice: 9, leaf: 10, sand: 11, brick: 12, cloth: 13 };
const MADE = new Set(['slab', 'tile', 'plankX', 'plankZ', 'brick', 'cloth', 'ice']); // 사람이 깐 바닥은 울퉁불퉁하지 않아요
let GR = null;
function grainStep() { // 한 장씩 그려요. 남은 것이 없으면 거짓. 제목 화면에서 미리 조금씩 그려 두면 첫 땅이 빨리 열려요
  if (!GR) GR = grainKit(); if (GR.d >= GR.D) return false; aside(977 + GR.d * 31, () => GR.draw(GR.d)); GR.d++; return GR.d < GR.D;
}
function grainTex() {
  while (grainStep()); const { n, D, data } = GR, t = new THREE.DataArrayTexture(data, n, n, D); t.format = THREE.RedFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true;
  return t;
}
function grainKit() {
  const n = view.low ? 256 : 512, S = 512, D = 14, data = new Uint8Array(n * n * D), cv = document.createElement('canvas'); cv.width = cv.height = n;
  const g = cv.getContext('2d', { willReadFrequently: true }), ink = (v, a = 1) => `rgba(${v | 0},${v | 0},${v | 0},${a})`, line = (v, a, w) => { g.strokeStyle = ink(v, a); g.lineWidth = w; };
  g.setTransform(n / S, 0, 0, n / S, 0, 0); g.lineCap = 'round'; // 512칸으로 그려요. 한 칸이 1센티미터쯤이에요
  const wrap = (x, y, r, f) => { for (const u of [-S, 0, S]) for (const v of [-S, 0, S]) if (x + u > -r && x + u < S + r && y + v > -r && y + v < S + r) { g.save(); g.translate(x + u, y + v); f(); g.restore(); } }; // 끝과 끝이 이어지게
  const dot = (x, y, rx, ry, a, v, o) => wrap(x, y, Math.max(rx, ry) + 1, () => { g.rotate(a); g.fillStyle = ink(v, o); g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, TAU); g.fill(); });
  const path = (P, x, y) => { g.beginPath(); P.forEach(([a, b], i) => (i ? g.lineTo(a - x, b - y) : g.moveTo(a - x, b - y))); };
  const cloud = (id, oct) => { // 이어지는 얼룩 한 장(0~1). 작게 셈한 뒤 부드럽게 늘려요
    const m = 128, s = new Float32Array(m * m), out = new Float32Array(n * n); let lo = 9, hi = -9;
    for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) {
      let v = 0; for (const [p, w] of oct) { const a = (x / m) * p, b = (y / m) * p, i = Math.floor(a), j = Math.floor(b), u = smooth(0, 1, a - i), t = smooth(0, 1, b - j), h = (q, r) => hash((q % p) + id * 37, (r % p) + p * 11); v += w * lerp(lerp(h(i, j), h(i + 1, j), u), lerp(h(i, j + 1), h(i + 1, j + 1), u), t); }
      s[y * m + x] = v; if (v < lo) lo = v; if (v > hi) hi = v;
    }
    const k = 1 / (hi - lo); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = (x / n) * m, b = (y / n) * m, i = a | 0, j = b | 0, u = a - i, t = b - j, i1 = (i + 1) % m, j1 = (j + 1) % m; out[y * n + x] = (lerp(lerp(s[j * m + i], s[j * m + i1], u), lerp(s[j1 * m + i], s[j1 * m + i1], u), t) - lo) * k; }
    return out;
  };
  const stones = (per, jit, id, f) => { // 모난 돌로 빈틈없이 나눠요. f(꼭짓점들, 가운데 x, y, 돌의 난수)
    const z = S / per, at = (i, j) => { const a = ((i % per) + per) % per, b = ((j % per) + per) % per; return [(i + 0.5 + (hash(a + id * 13, b) - 0.5) * jit) * z, (j + 0.5 + (hash(a, b + id * 29) - 0.5) * jit) * z]; };
    for (let j = 0; j < per; j++) for (let i = 0; i < per; i++) {
      const [x, y] = at(i, j); let P = [[x - z * 2, y - z * 2], [x + z * 2, y - z * 2], [x + z * 2, y + z * 2], [x - z * 2, y + z * 2]];
      for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) {
        if (!u && !v) continue; const [p, q] = at(i + u, j + v), nx = p - x, ny = q - y, c = (nx * (p + x) + ny * (q + y)) / 2, N = [];
        for (let k = 0; k < P.length; k++) { const A = P[k], B = P[(k + 1) % P.length], a = nx * A[0] + ny * A[1] - c, b = nx * B[0] + ny * B[1] - c; if (a <= 0) N.push(A); if (a * b < 0) { const t = a / (a - b); N.push([lerp(A[0], B[0], t), lerp(A[1], B[1], t)]); } }
        P = N;
      }
      if (P.length > 2) f(P, x, y, hash(i + id * 7, j + 91));
    }
  };
  const inset = (P, x, y, d) => P.map(([a, b]) => { const l = Math.hypot(a - x, b - y) || 1, k = Math.max(0.3, 1 - d / l); return [x + (a - x) * k, y + (b - y) * k]; });
  const specks = (m, r0, r1, lo, hi, a) => { for (let i = 0; i < m; i++) { const r = rr(r0, r1); dot(rr(0, S), rr(0, S), r, r * rr(0.6, 1), rr(0, 3), rr(lo, hi), a); } };
  const planks = () => { // 널빤지: 폭 32칸, 옆으로 길어요
    for (let j = 0; j < 16; j++) {
      const y = j * 32, a = rr(0, S); g.fillStyle = ink(rr(112, 150)); g.fillRect(0, y, S, 32); g.fillStyle = ink(rr(112, 150)); g.fillRect(a, y, S - a, 32); if (R() < 0.5) g.fillRect(0, y, rr(0, 1) * a * 0.5, 32);
      for (let i = 0; i < 5; i++) { const v = y + rr(5, 28), w = rr(-2, 2); line(rr(84, 104), 0.5, rr(0.8, 1.8)); g.beginPath(); g.moveTo(0, v); g.bezierCurveTo(S * 0.3, v + w * 2, S * 0.6, v - w * 2, S, v); g.stroke(); }
      line(48, 1, 2.6); g.beginPath(); g.moveTo(0, y); g.lineTo(S, y); g.moveTo(a, y); g.lineTo(a, y + 32); g.stroke(); line(178, 0.5, 1.4); g.beginPath(); g.moveTo(0, y + 2.6); g.lineTo(S, y + 2.6); g.stroke();
      for (const s of [-7, 7]) for (const u of [8, 24]) dot(a + s, y + u, 1.7, 1.7, 0, 50, 1);
    }
  };
  const base = [cloud(1, [[4, 0.5], [9, 0.3], [19, 0.2]]), cloud(2, [[7, 0.5], [17, 0.3], [37, 0.2]])];
  const DRAW = [
    null,
    () => { specks(900, 0.8, 2.4, 78, 176, 0.5); for (let i = 0; i < 74; i++) { const x = rr(0, S), y = rr(0, S), r = rr(2.6, 6.5), a = rr(0, 3), k = rr(0.6, 0.95); dot(x + r * 0.3, y - r * 0.35, r * 1.1, r * k, a, 70, 0.55); dot(x, y, r, r * k, a, rr(150, 186), 1); dot(x - r * 0.2, y + r * 0.24, r * 0.5, r * k * 0.4, a, 214, 0.7); } },
    () => { g.fillStyle = ink(112); g.fillRect(0, 0, S, S); for (let i = 0; i < 1700; i++) { const x = rr(0, S), y = rr(0, S), l = rr(9, 25), a = rr(-0.9, 0.9), v = i < 700 ? rr(66, 100) : rr(116, 196), w = rr(1.3, 2.6); wrap(x, y, 27, () => { line(v, 0.85, w); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(Math.sin(a) * l * 0.3, -l * 0.6, Math.sin(a) * l, -Math.cos(a) * l); g.stroke(); }); } },
    () => { g.fillStyle = ink(56); g.fillRect(0, 0, S, S); stones(5, 0.72, 3, (P, x, y, h) => wrap(x, y, 160, () => { const Q = inset(P, x, y, 5); path(Q, x, y); g.fillStyle = ink(112 + h * 44); g.fill(); g.lineJoin = 'round'; line(190, 0.5, 2); path(inset(P, x, y, 7), x, y); g.closePath(); g.stroke(); path(inset(P, x + 6, y + 6, 11), x, y); g.fillStyle = ink(116 + h * 46); g.fill(); })); specks(420, 0.8, 2.6, 84, 160, 0.4); },
    () => { g.fillStyle = ink(58); g.fillRect(0, 0, S, S); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const x = i * 128, y = j * 128, v = rr(114, 146); g.fillStyle = ink(v + 34); g.fillRect(x + 2.5, y + 2.5, 123, 123); g.fillStyle = ink(v - 24); g.fillRect(x + 5, y + 5, 120.5, 120.5); g.fillStyle = ink(v); g.fillRect(x + 5, y + 5, 118, 118); if (R() < 0.3) { line(70, 0.8, 1.6); g.beginPath(); g.moveTo(x + rr(10, 118), y + 5); g.lineTo(x + rr(40, 90), y + rr(40, 90)); g.lineTo(x + 5, y + rr(20, 118)); g.stroke(); } } specks(380, 0.8, 2.4, 90, 164, 0.4); },
    () => { stones(4, 0.95, 5, (P, x, y, h) => wrap(x, y, 260, () => { path(P, x, y); g.fillStyle = ink(94 + h * 66); g.fill(); for (let k = 0; k < P.length; k++) { const A = P[k], B = P[(k + 1) % P.length], w = hash(k + (h * 999 | 0), 3); path([[x, y], A, B], x, y); g.fillStyle = ink(w > 0.5 ? 196 : 48, 0.1 + 0.2 * Math.abs(w - 0.5)); g.fill(); } line(46, 0.75, 1.8); path(P, x, y); g.closePath(); g.stroke(); })); specks(300, 0.8, 3, 74, 184, 0.4); },
    () => { specks(260, 6, 20, 118, 150, 0.12); specks(420, 0.6, 1.3, 220, 255, 0.8); for (let i = 0; i < 26; i++) { const y = rr(0, S), x = rr(0, S), l = rr(50, 130), b = rr(-10, 10); wrap(x, y, 132, () => { line(150, 0.3, 3); g.beginPath(); g.moveTo(-l / 2, 0); g.quadraticCurveTo(0, b, l / 2, 0); g.stroke(); }); } },
    planks,
    () => { g.save(); g.translate(S, 0); g.rotate(Math.PI / 2); planks(); g.restore(); },
    () => { g.fillStyle = ink(96); g.fillRect(0, 0, S, S); specks(90, 8, 26, 84, 122, 0.16); stones(3, 0.95, 9, (P, x, y, h) => wrap(x, y, 330, () => { for (let k = 0; k < P.length; k++) { const A = P[k], B = P[(k + 1) % P.length], mx = (A[0] + B[0]) / 2 + (hash(Math.round(A[0] + B[0]), 1) - 0.5) * 26 - x, my = (A[1] + B[1]) / 2 + (hash(Math.round(A[1] + B[1]), 2) - 0.5) * 26 - y; line(236, 0.8, 1 + 2.4 * hash(Math.round(A[0] + B[0]), 4)); g.beginPath(); g.moveTo(A[0] - x, A[1] - y); g.lineTo(mx, my); g.lineTo(B[0] - x, B[1] - y); g.stroke(); if (h > 0.3) { line(214, 0.6, 1.1); g.beginPath(); g.moveTo(mx, my); g.lineTo(mx * (0.7 - 0.35 * h), my * (0.35 + 0.35 * h)); g.stroke(); } } })); specks(90, 1, 2.6, 190, 235, 0.5); },
    () => { g.fillStyle = ink(104); g.fillRect(0, 0, S, S); for (let i = 0; i < 620; i++) { const x = rr(0, S), y = rr(0, S), l = rr(6, 13), a = rr(0, TAU), v = i < 200 ? rr(60, 96) : rr(110, 204); wrap(x, y, 15, () => { g.rotate(a); g.fillStyle = ink(v); g.beginPath(); g.moveTo(0, -l); g.quadraticCurveTo(l * 0.62, 0, 0, l); g.quadraticCurveTo(-l * 0.62, 0, 0, -l); g.fill(); line(v - 34, 0.7, 1); g.beginPath(); g.moveTo(0, -l); g.lineTo(0, l); g.stroke(); }); } },
    () => { for (let i = 0; i < 40; i++) { const y = i * 12.8, a = rr(2, 6), p = Math.floor(rr(0, 3)) * TAU + TAU, t = rr(0, 6); for (const [d, v] of [[0, 104], [4, 156]]) { line(v, 0.3, 3.4); g.beginPath(); for (let x = 0; x <= S; x += 16) g.lineTo(x, y + d + Math.sin((x / S) * p + t) * a); g.stroke(); } } specks(700, 0.7, 1.6, 84, 186, 0.5); },
    () => { g.fillStyle = ink(64); g.fillRect(0, 0, S, S); for (let j = 0; j < 16; j++) for (let i = -1; i < 4; i++) { const x = i * 128 + (j % 2) * 64, v = 112 + 40 * hash((i + 4) % 4, j + 5); g.fillStyle = ink(v); g.fillRect(x + 1.6, j * 32 + 1.6, 124.8, 28.8); g.fillStyle = ink(v + 26, 0.7); g.fillRect(x + 1.6, j * 32 + 1.6, 124.8, 2.4); } specks(420, 0.8, 2.2, 84, 160, 0.4); },
    () => { for (let i = 0; i < 128; i++) { line(i % 2 ? 142 : 114, 0.35, 2); g.beginPath(); g.moveTo(0, i * 4 + 2); g.lineTo(S, i * 4 + 2); g.moveTo(i * 4 + 2, 0); g.lineTo(i * 4 + 2, S); g.stroke(); } },
  ];
  const BLOT = [0, 70, 34, 26, 18, 46, 30, 22, 22, 40, 30, 44, 26, 12]; // 결마다 얼룩을 섞는 세기
  return { n, D, data, d: 0, draw(d) {
    const o = d * n * n, c = base[d ? 1 : 0]; if (!d) { for (let i = 0; i < n * n; i++) data[i] = c[i] * 255; return; }
    g.globalAlpha = 1; g.fillStyle = ink(128); g.fillRect(0, 0, S, S); DRAW[d](); const im = g.getImageData(0, 0, n, n).data, k = BLOT[d]; for (let i = 0; i < n * n; i++) data[o + i] = clamp(im[i * 4] + (c[i] - 0.5) * k, 0, 255);
  } };
}

// 깃발 무늬판: 가로 넷, 세로 둘. 빨강은 새긴 무늬, 초록은 천의 주름, 비친 데는 끝이 갈라진 자리
const MARK = { plain: 0, fire: 1, claw: 2, snow: 3, moon: 4, eye: 5, ring: 6, bars: 7 };
function flagTex() {
  return canvasTex(512, 512, (g) => {
    const cell = (i, draw, tail) => {
      g.save(); g.translate((i % 4) * 128, Math.floor(i / 4) * 256); g.beginPath(); g.rect(0, 0, 128, 256); g.clip();
      const v = g.createLinearGradient(0, 0, 128, 0); for (let k = 0; k <= 8; k++) v.addColorStop(k / 8, `rgb(0,${k % 2 ? 226 : 172},0)`); g.fillStyle = v; g.fillRect(0, 0, 128, 256); // 세로 주름
      g.fillStyle = 'rgba(0,70,0,.5)'; g.fillRect(0, 0, 128, 7); g.fillStyle = 'rgb(255,190,0)'; g.fillRect(6, 10, 3, 240); g.fillRect(119, 10, 3, 240); // 가장자리 줄
      g.fillStyle = g.strokeStyle = 'rgb(255,214,0)'; g.lineCap = g.lineJoin = 'round'; draw(g);
      g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; g.beginPath(); if (tail === 1) { g.moveTo(-2, 258); g.lineTo(64, 206); g.lineTo(130, 258); } else { g.moveTo(-2, 258); for (let k = 0; k <= 8; k++) g.lineTo(k * 16, k % 2 ? 258 : 232 + ((k * 7) % 5) * 3); g.lineTo(130, 258); } g.closePath(); g.fill(); // 끝: 1 제비꼬리, 아니면 해진 끝
      g.restore();
    };
    const poly = (P) => { g.beginPath(); P.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); }, disc = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }, hoop = (x, y, r, w) => { g.lineWidth = w; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); };
    const cut = (f) => { g.save(); g.fillStyle = g.strokeStyle = 'rgb(0,200,0)'; f(); g.restore(); }; // 무늬 속을 천 빛깔로 도려내요
    cell(0, () => {}, 1);
    cell(1, () => { g.beginPath(); g.moveTo(64, 48); g.bezierCurveTo(70, 82, 108, 98, 100, 142); g.bezierCurveTo(96, 170, 34, 172, 28, 142); g.bezierCurveTo(22, 118, 44, 112, 44, 88); g.bezierCurveTo(56, 98, 58, 76, 64, 48); g.fill(); cut(() => { g.beginPath(); g.moveTo(66, 100); g.bezierCurveTo(70, 118, 86, 126, 80, 144); g.bezierCurveTo(76, 156, 52, 156, 50, 142); g.bezierCurveTo(48, 128, 62, 122, 66, 100); g.fill(); }); }, 0);
    cell(2, () => { for (let k = 0; k < 3; k++) { const x = 34 + k * 27, y = 58 + (k % 2) * -8; poly([[x + 10, y], [x + 14, y + 40], [x - 4, y + 112], [x - 12, y + 118], [x - 4, y + 44]]); } disc(64, 194, 6); }, 0);
    cell(3, () => { g.lineWidth = 6; for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU, X = (r, t) => [64 + Math.sin(a + t) * r, 112 - Math.cos(a + t) * r]; g.beginPath(); g.moveTo(64, 112); g.lineTo(...X(46, 0)); g.moveTo(...X(26, 0)); g.lineTo(...X(40, 0.38)); g.moveTo(...X(26, 0)); g.lineTo(...X(40, -0.38)); g.stroke(); } disc(64, 112, 8); }, 1);
    cell(4, () => { disc(60, 110, 42); cut(() => disc(78, 100, 36)); disc(86, 100, 7); }, 1);
    cell(5, () => { g.beginPath(); g.moveTo(16, 114); g.quadraticCurveTo(64, 58, 112, 114); g.quadraticCurveTo(64, 160, 16, 114); g.fill(); cut(() => { disc(64, 112, 21); }); poly([[64, 88], [72, 112], [64, 138], [56, 112]]); for (const x of [36, 64, 92]) poly([[x - 5, 76 - Math.abs(x - 64) * -0.3], [x, 48 + Math.abs(x - 64) * 0.4], [x + 5, 76 + Math.abs(x - 64) * 0.3]]); }, 0);
    cell(6, () => { hoop(64, 112, 42, 9); hoop(64, 112, 22, 6); for (let k = 0; k < 4; k++) disc(64 + Math.sin(k * TAU / 4 + 0.785) * 32, 112 + Math.cos(k * TAU / 4 + 0.785) * 32, 6); }, 1);
    cell(7, () => { for (let k = 0; k < 4; k++) g.fillRect(9, 30 + k * 52, 110, 24); }, 1);
  });
}

// 바닥 문양, 폭포, 빛의 장막, 큰 달, 빛나는 금. 네모 하나씩이고 한 땅을 한 번에 그려요
// aK: [종류, 도는 빠르기 또는 폭, 난수, 세기]. 종류: 0 진법 1 꽃 문양 2 둥근 빛 3 폭포 4 빛의 장막 5 달 6 빛나는 금
const beamMat = (G) => lightMat({ uT: G.uT, uFogR: G.uFogR, uGrain: U.uGrain }, `
attribute vec2 aQ; attribute vec4 aK; attribute vec3 aC, aD; varying vec2 vQ; varying vec4 vK; varying vec3 vC, vD; varying float vF;
void main() { vQ = aQ; vK = aK; vC = aC; vD = aD; vec4 mv = modelViewMatrix * vec4( position, 1.0 ); vF = - mv.z; gl_Position = projectionMatrix * mv; }
`, `
uniform float uT; uniform vec2 uFogR; uniform sampler2DArray uGrain; varying vec2 vQ; varying vec4 vK; varying vec3 vC, vD; varying float vF;
float aa; float ln( float d, float w ) { return 1.0 - smoothstep( w, w + aa, abs( d ) ); }
vec2 rot( vec2 p, float a ) { float c = cos( a ), s = sin( a ); return vec2( p.x * c - p.y * s, p.x * s + p.y * c ); }
float sq( vec2 p, float r ) { vec2 a = abs( p ); return max( a.x, a.y ) - r; }
float nz( vec2 p ) { return texture( uGrain, vec3( p, 0.0 ) ).r; }
void main() {
  float k = floor( vK.x + 0.5 ), a = vK.w, r = length( vQ ); vec2 q = vQ; aa = fwidth( r ) * 1.4 + 0.002; vec4 o = vec4( 0.0 );
  float n1 = nz( q * vec2( 0.31, 0.11 ) - vec2( 0.0, uT * 0.42 ) + vK.z ), n2 = nz( q * vec2( 0.83, 0.17 ) - vec2( 0.3, uT * 0.78 ) ), n3 = nz( vec2( q.x * 0.09 + uT * 0.013 + vK.z, 0.31 ) ), n4 = nz( vec2( q.x * 0.27 - uT * 0.021, 0.77 ) ), n5 = nz( q * 0.21 + vK.z );
  if ( k < 0.5 ) {
    float s = uT * vK.y, t = atan( q.y, q.x ), e = 0.0, id = floor( ( t + s * 0.6 ) * 2.8648 ), u = fract( ( t + s * 0.6 ) * 2.8648 ), h = fract( sin( mod( id, 18.0 ) * 91.7 + vK.z * 17.0 ) * 437.5 );
    e += ln( r - 0.965, 0.011 ) + ln( r - 0.885, 0.004 ) + 0.8 * ln( r - 0.66, 0.006 ) + 0.7 * ln( r - 0.27, 0.007 );
    e += 0.7 * ln( sin( ( t - s ) * 18.0 ) * r / 18.0, 0.004 ) * step( 0.885, r ) * step( r, 0.965 );
    e += ln( sq( rot( q, s ), 0.466 ), 0.006 ) + 0.8 * ln( sq( rot( q, - s * 1.4 ), 0.3 ), 0.005 );
    for ( int i = 0; i < 4; i ++ ) e += ln( length( rot( q, s ) - 0.66 * vec2( i == 0 ? 0.7071 : i == 1 ? - 0.7071 : i == 2 ? 0.7071 : - 0.7071, i < 2 ? 0.7071 : - 0.7071 ) ) - 0.065, 0.006 );
    float w = r - 0.775, m = step( abs( u - 0.5 ), 0.3 ); e += 0.75 * m * step( abs( w ), 0.062 ) * ( step( abs( w - ( h - 0.5 ) * 0.07 ), 0.009 ) + step( abs( u - 0.32 - 0.36 * h ), 0.045 ) * step( - 0.03, w * ( h - 0.4 ) ) );
    e = min( e, 1.2 ) * ( 0.8 + 0.2 * sin( uT * 1.7 + r * 7.0 ) ) + 0.13 * ( 1.0 - smoothstep( 0.2, 1.0, r ) );
    o = vec4( mix( vC, vD, clamp( e * 0.5, 0.0, 1.0 ) ) * e, 0.0 ) * step( r, 0.985 );
  } else if ( k < 1.5 ) {
    float s = uT * vK.y, t = atan( q.y, q.x ) + s, p = 0.44 + 0.17 * cos( t * 8.0 ), e = ln( r - 0.95, 0.018 ) + ln( r - 0.88, 0.005 ) + ln( r - p, 0.011 ) + 0.8 * ln( r - p * 0.6, 0.008 ) + ln( r - 0.13, 0.016 ) + 0.6 * ln( r - 0.72 - 0.05 * cos( t * 16.0 ), 0.006 );
    o = vec4( mix( vC, vD, 0.3 ) * ( min( e, 1.1 ) * ( 0.86 + 0.14 * sin( uT * 1.3 - r * 5.0 ) ) + 0.09 * ( 1.0 - r ) ), 0.0 ) * step( r, 0.975 );
  } else if ( k < 2.5 ) {
    float e = ln( r - 0.93, 0.02 ) * 0.9 + 0.35 * smoothstep( 0.3, 0.93, r ) * step( r, 0.93 ); o = vec4( vC * e * ( 0.78 + 0.22 * sin( uT * 2.0 ) ), 0.0 );
  } else if ( k < 3.5 ) {
    float e = smoothstep( 0.0, 0.35, q.x + ( n2 - 0.5 ) * 0.5 ) * smoothstep( 0.0, 0.35, vK.y - q.x + ( n1 - 0.5 ) * 0.5 ), m = smoothstep( 0.36, 0.72, n1 * 0.55 + n2 * 0.45 ), t = a * e * ( 0.62 + 0.38 * m ); o = vec4( mix( vC, vD, m ) * t, t ); a = 1.0;
  } else if ( k < 4.5 ) {
    float e = pow( smoothstep( 0.2, 0.95, n3 * 0.55 + n4 * 0.45 ), 1.6 ) * smoothstep( 0.0, 0.16, q.y + ( n4 - 0.5 ) * 0.2 ) * pow( max( 0.0, 1.0 - q.y ), 1.4 ) * smoothstep( 0.0, vK.y * 0.2, q.x ) * smoothstep( 0.0, vK.y * 0.2, vK.y - q.x ); o = vec4( mix( vC, vD, q.y ) * e * 2.2, 0.0 );
  } else if ( k < 5.5 ) {
    float d = 1.0 - smoothstep( 0.985, 1.0, r ), b = 0.86 + 0.26 * ( n5 - 0.5 ) - 0.16 * smoothstep( 0.55, 1.0, r ); o = vec4( vC * b, 1.0 ) * d + vec4( vD * exp( - max( 0.0, r - 1.0 ) * 3.4 ) * 0.5 * ( 1.0 - smoothstep( 1.3, 1.75, r ) ), 0.0 ) * ( 1.0 - d );
  } else {
    float w = abs( q.x ), e = exp( - w * 3.4 ) * 0.5 + ( 1.0 - smoothstep( 0.1, 0.24, w ) ); o = vec4( mix( vC, vD, 1.0 - smoothstep( 0.0, 0.2, w ) ) * e * ( 0.8 + 0.2 * sin( uT * 1.6 + q.y * 2.2 ) ) * ( 1.0 - smoothstep( 0.8, 1.0, w ) ), 0.0 );
  }
  if ( k < 4.5 || k > 5.5 ) o *= 1.0 - smoothstep( uFogR.x, uFogR.y, vF );
  if ( max( max( o.r, o.g ), max( o.b, o.a ) ) * a < 0.004 ) discard; gl_FragColor = o * a;
}
`);

let X = null; // 새 땅의 재질. 처음 짓는 땅에서 한 번만 만들어 모두 함께 써요
function mats(G) {
  if (X) return X;
  const lam = (o) => new THREE.MeshLambertMaterial(o);
  X = {
    ground: patch(lam({ vertexColors: true }), { ground: 1, deep: 1 }), fluid: patch(lam({ vertexColors: true }), { fluid: 1 }),
    gem: patch(lam({ vertexColors: true }), { hole: 1, gem: 1 }), gems: patch(lam({ vertexColors: true }), { hole: 1, gem: 1 }), // 앞은 하나로 합친 것, 뒤는 여러 번 찍는 것
    iced: patch(lam({ vertexColors: true, emissive: '#123a5c' }), { hole: 1, deep: 1 }), hot: patch(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), { hole: 1 }),
    flag: patch(lam({ map: flagTex(), alphaTest: 0.5, vertexColors: true, side: THREE.DoubleSide }), { hole: 1, wave: 1, mark: 1 }), beam: Object.assign(beamMat(G), { side: THREE.DoubleSide, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }),
  };
  return X;
}
function probe({ M, G }) { // 새 땅의 재질을 하나씩 걸친 작은 세모들. 앱이 켜질 때 땅 밑에 잠깐 그려 두면 첫 새 땅에서 멈칫하지 않고, 셰이더 오류도 제목 화면에서 드러나요
  const X = { ...mats(G), lamps: M.lamp, flames: M.flame }, many = { gems: 1, lamps: 1, flames: 1 }, g = new THREE.Group(), zero = (n) => [new Array(n * 3).fill(0), n], geo = geoOf({ position: [[0, 0, 0, 0.01, 0, 0, 0, 0, 0.01], 3], normal: [[0, 1, 0, 0, 1, 0, 0, 1, 0], 3], color: zero(3), uv: zero(2), aW: zero(1), aB: zero(3), aG: zero(3), aE: zero(4), aQ: zero(2), aK: zero(4), aC: zero(3), aD: zero(3) });
  for (const k in X) { const m = many[k] ? new THREE.InstancedMesh(geo, X[k], 1) : new THREE.Mesh(geo, X[k]); if (m.isInstancedMesh) { m.setMatrixAt(0, _m.identity()); m.setColorAt(0, col('#ffffff')); } m.position.y = -30; m.frustumCulled = false; g.add(m); } return g;
}

// ───────── 새 땅에서 여러 번 찍는 모양. 하얗게 지어 두고 찍을 때 물들여요 ─────────
function cragGeo(id) { // 모난 바위기둥. 반지름 1, 키 1
  const b = new Bag({ ao: 0 }), n = 7, H = [0, 0.3, 0.56, 0.82, 1], P = H.map((y, j) => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU + j * 0.17, r = lerp(1.05, 0.6, y) * (0.78 + 0.42 * hash(i + id * 17, j + id * 5)); return [Math.sin(a) * r, y === 1 ? 1 - 0.18 * hash(i, id + 9) : y + (j ? 0.09 * (hash(i + 3, j + id) - 0.5) : 0), Math.cos(a) * r]; }));
  for (let j = 0; j < 4; j++) for (let i = 0; i < n; i++) { const k = (i + 1) % n, q = 0.66 + 0.34 * H[j] + 0.2 * hash(i + j * 7, id); b.tri(P[j][i], P[j][k], P[j + 1][k], '#ffffff', null, q).tri(P[j][i], P[j + 1][k], P[j + 1][i], '#ffffff', null, q * 0.92); }
  for (let i = 0; i < n; i++) b.tri([0, 0.96, 0], P[4][i], P[4][(i + 1) % n], '#ffffff', UP, 1.18);
  return b.bake();
}
function slabGeo() { // 납작돌. 반지름 1, 두께 1
  const b = new Bag({ ao: 0 }), n = 7, T = [], L = []; for (let i = 0; i < n; i++) { const a = 0.3 + (i / n) * TAU, q = 0.86 + 0.26 * hash(i, 21), u = Math.sin(a) * q, v = Math.cos(a) * q * 0.84; L.push([u, 0, v]); T.push([u * 0.92, 1, v * 0.92]); }
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; b.tri([0, 1, 0], T[i], T[j], '#ffffff', UP, 1.18).quad(L[i], L[j], T[j], T[i], '#ffffff', null, 0.74); } return b.bake();
}
function firGeo() { // 뾰족한 전나무. 키 5
  const b = new Bag({ ao: 0.14 }); b.cyl(0.17, 0.11, 1.1, 0, -0.05, 0, '#6a5646', 6, 0, 0, 0, 1, false);
  for (let j = 0; j < 5; j++) for (let i = 0, y = 0.75 + j * 0.8, r = 1.3 - j * 0.235, n = 9; i < n; i++) {
    const p = (k, q, u) => { const a = j * 0.7 + (k / n) * TAU; return [Math.sin(a) * q, u, Math.cos(a) * q]; }, top = [0, y + 1.25 - j * 0.03, 0], A = p(i, r * 0.72, y + 0.14), T = p(i + 0.5, r * (0.98 + 0.16 * hash(i, j)), y - 0.12), B = p(i + 1, r * 0.72, y + 0.14);
    b.tri(top, A, T, '#466b50', null, 0.9 + 0.1 * hash(i, j + 5)).tri(top, T, B, '#52795a', null, 1.05);
  }
  return b.bake();
}
function deadGeo(id) { // 잎이 다 진 나무. 키 4.8
  const b = new Bag({ ao: 0.24 });
  const limb = (p, d, r, n, lv) => {
    const P = [[p[0], p[1], p[2], 1]]; let [x, y, z] = p, [u, v, w] = d; for (let i = 1; i <= n; i++) { u += rr(-0.15, 0.15); w += rr(-0.15, 0.15); v += lv ? 0.06 : 0; x += u; y += v; z += w; P.push([x, y, z, 1 - (0.7 * i) / n]); }
    b.beam(P, r, r, '#ffffff', lv ? 1.1 : 0.94);
    if (lv < 2) for (let i = lv ? n : 2; i <= n; i++) for (let k = 0, a = rr(0, TAU), l = lv ? 0.34 : 0.44; k < (lv ? 1 : 2); k++) limb(P[i], [Math.sin(a + k * 2.9) * l, 0.24, Math.cos(a + k * 2.9) * l], r * P[i][3] * 0.74, lv ? 2 : 3, lv + 1);
  };
  limb([0, -0.1, 0], [id ? 0.12 : -0.1, 0.9, 0.05], 0.19, 4, 0); for (let i = 0; i < 4; i++) { const a = i * 1.6 + id; b.beam([[0, 0.34, 0, 1], [Math.sin(a) * 0.3, 0.12, Math.cos(a) * 0.3, 0.8], [Math.sin(a) * 0.62, -0.08, Math.cos(a) * 0.62, 0.4]], 0.09, 0.09, '#ffffff', 0.9); }
  return b.bake();
}
const blades = (list) => { const P = [], N = [], C = []; for (const [a, b, c, k0, k1] of list) { P.push(...a, ...b, ...c); N.push(0, 1, 0, 0, 1, 0, 0, 1, 0); C.push(...k0, ...k0, ...k1); } return geoOf({ position: [P, 3], normal: [N, 3], color: [C, 3] }); };
function reedGeo() { // 갈대 한 포기. 키 1.7. 잎 다섯과 솜털 이삭 셋
  const L = [], g = (k) => [k, k, k];
  for (let i = 0; i < 5; i++) { const a = i * 1.27 + 0.3, u = Math.sin(a), v = Math.cos(a), h = 0.86 + 0.42 * hash(i, 61), l = 0.26 + 0.26 * hash(i, 62), w = 0.036, p = (r, y, s) => [u * r + v * s, y, v * r - u * s]; L.push([p(0.04, 0, -w), p(0.04, 0, w), p(0.04 + l * 0.34, h * 0.62, w * 0.8), g(0.46), g(0.86)], [p(0.04 + l * 0.34, h * 0.62, w * 0.8), p(0.04, 0, -w), p(0.04 + l * 0.34, h * 0.62, -w * 0.8), g(0.66), g(0.86)], [p(0.04 + l * 0.34, h * 0.62, -w * 0.8), p(0.04 + l * 0.34, h * 0.62, w * 0.8), p(0.04 + l, h, 0), g(0.86), g(1.12)]); }
  for (let i = 0; i < 3; i++) { const a = i * 2.2 + 1, u = Math.sin(a), v = Math.cos(a), h = 1.22 + 0.2 * i, l = 0.16 + 0.05 * i, p = (r, y, s) => [u * r + v * s, y, v * r - u * s], q = [1.75, 1.66, 1.46], q2 = [1.25, 1.16, 1]; L.push([p(0, 0, -0.012), p(0, 0, 0.012), p(l, h, 0), g(0.5), g(0.9)], [p(l * 0.9, h * 0.93, 0), p(l + 0.05, h + 0.12, 0.075), p(l + 0.19, h + 0.33, 0), q2, q], [p(l + 0.05, h + 0.12, -0.075), p(l * 0.9, h * 0.93, 0), p(l + 0.19, h + 0.33, 0), q2, q]); }
  return blades(L);
}
function flowerGeo() { // 들꽃 한 송이. 키 0.36
  const L = [[[-0.012, 0, 0], [0.012, 0, 0], [0, 0.34, 0], [0.24, 0.36, 0.16], [0.3, 0.42, 0.2]]]; for (let i = 0; i < 5; i++) { const a = i * 1.257, p = (t, r, y) => [Math.sin(a + t) * r, y, Math.cos(a + t) * r]; L.push([[0, 0.335, 0], p(-0.42, 0.075, 0.35), p(0.42, 0.075, 0.35), [0.86, 0.86, 0.86], [1.2, 1.2, 1.2]], [p(-0.42, 0.075, 0.35), p(0.42, 0.075, 0.35), p(0, 0.115, 0.36), [1, 1, 1], [1.25, 1.25, 1.25]]); } return blades(L);
}
function mushGeo() { // 버섯. 키 0.72, 갓 너비 0.72
  const b = new Bag({ ao: 0 }); b.cyl(0.1, 0.07, 0.5, 0, 0, 0, '#d8d2c4', 6, 0.05, -0.06, 0, 0.62, false); lathe(b, [[0.07, 0.47, '#5e5e5e'], [0.35, 0.42, '#8c8c8c'], [0.36, 0.47, '#ffffff'], [0.25, 0.62, '#dedede'], [0.1, 0.71, '#f6f6f6'], [0, 0.72, '#ffffff']], 8);
  for (let i = 0; i < 4; i++) { const a = i * 1.7 + 0.4; b.blob(Math.sin(a) * 0.23, 0.6, Math.cos(a) * 0.23, 0.045, 0.03, 0.045, '#ffffff', 5, 0); } return b.bake();
}
function swordGeo(id) { // 땅에 꽂힌 칼. 0 곧은 칼 1 넓은 칼 2 부러진 날. 키 1.1, 0.9, 0.55
  const b = new Bag({ ao: 0.3 }), blade = (P, c) => { for (let i = 0; i + 1 < P.length; i++) { const [x0, y0, w0] = P[i], [x1, y1, w1] = P[i + 1], t = 0.014; for (const s of [1, -1]) b.quad([x0 - w0, y0, 0], [x0, y0, s * t], [x1, y1, s * t], [x1 - w1, y1, 0], c, [-0.4, 0, s], 0.86).quad([x0, y0, s * t], [x0 + w0, y0, 0], [x1 + w1, y1, 0], [x1, y1, s * t], c, [0.4, 0, s], 1.12); } };
  if (id === 2) { blade([[0, -0.1, 0.045], [0, 0.34, 0.043], [0.02, 0.55, 0.006]], '#a9b2bf'); return b.bake(); }
  if (id === 1) blade([[0.1, -0.1, 0.05], [0.05, 0.14, 0.085], [0.015, 0.4, 0.07], [0, 0.62, 0.045]], '#a4adb9'); else blade([[0, -0.1, 0.036], [0, 0.78, 0.036]], '#b6bfcb');
  const y = id ? 0.63 : 0.79; b.box(id ? 0.17 : 0.22, 0.036, 0.055, 0, y, 0, '#8a7040').cyl(0.02, 0.018, 0.21, 0, y + 0.02, 0, '#4a3428', 5).box(0.055, 0.045, 0.045, 0, y + 0.25, 0, '#8a7040'); return b.bake();
}
const WHITE = new THREE.Color(1, 1, 1);
// 이름: [짓는 함수, 재질, 그림자(1 드리움 + 2 받음)]
const SHAPE = {
  rock: [() => new Bag({ ao: 0.36 }).blob(0, 0, 0, 1, 1, 1, '#ffffff', 3, 1, 0, 0.36).bake(), 'many', 3], pebble: [() => new Bag({ ao: 0 }).blob(0, 0, 0, 1, 0.62, 0.9, '#ffffff', 8, 0, 0, 0.3).bake(), 'many', 2],
  crag0: [() => cragGeo(1), 'many', 3], crag1: [() => cragGeo(2), 'many', 3], slab: [slabGeo, 'many', 2], mound: [() => new Bag({ ao: 0 }).blob(0, 0, 0, 1, 1, 1, '#ffffff', 31, 1, 0, 0.16).bake(), 'many', 2],
  bit: [() => new Bag({ ao: 0 }).quad([0, 0.1, -1], [0.36, 0, 0], [0, 0.16, 1], [-0.36, 0, 0], '#ffffff', UP).bake(), 'many', 2],
  pine: [pineGeo, 'many', 3], fir: [firGeo, 'many', 3], maple: [mapleGeo, 'many', 3], dead0: [() => deadGeo(0), 'many', 3], dead1: [() => deadGeo(1), 'many', 3],
  bush: [() => new Bag({ ao: 0.3 }).blob(0, 0.32, 0, 0.6, 0.46, 0.55, '#ffffff', 51, 1).bake(), 'many', 3], stalk: [stalkGeo, 'stalk', 3], leaf: [leafGeo, 'leaf', 1], tuft: [tuftGeo, 'tuft', 2], reed: [reedGeo, 'tuft', 2], flower: [flowerGeo, 'tuft', 2],
  mush: [mushGeo, 'gems', 3], crystal: [shardGeo, 'gems', 3], spike: [shardGeo, 'ice', 3], icicle: [() => new Bag({ ao: 0 }).cyl(0, 0.12, 1, 0, -1, 0, '#ffffff', 5).bake(), 'ice', 0],
  sword0: [() => swordGeo(0), 'many', 3], sword1: [() => swordGeo(1), 'many', 3], sword2: [() => swordGeo(2), 'many', 3], candle: [() => new Bag({ ao: 0 }).cyl(0.045, 0.04, 0.2, 0, 0, 0, '#ffffff', 6).bake(), 'many', 2],
  flame: [flameGeo, 'flame', 0], flameW: [() => ringGeo([[0.05, 0, '#9a9a9a'], [0.15, 0.08, '#dcdcdc'], [0.19, 0.24, '#ffffff'], [0.13, 0.46, '#e2e2e2'], [0.055, 0.7, '#b4b4b4'], [0, 0.95, '#8a8a8a']], 6, 0.08), 'flame', 0],
  lantern: [lanternGeo, 'lamp', 0], lanternW: [() => ringGeo([[0, -0.8, '#8c8c8c'], [0.035, -0.6, '#8c8c8c'], [0.08, -0.57, '#2c2622'], [0.14, -0.52, '#b4b4b4'], [0.205, -0.43, '#e2e2e2'], [0.228, -0.335, '#ffffff'], [0.205, -0.24, '#e2e2e2'], [0.14, -0.155, '#b4b4b4'], [0.085, -0.115, '#2c2622'], [0.012, -0.09, '#2c2622'], [0.012, 0, '#2c2622']], 8, 0.06), 'lamp', 0],
};
const DARK = { stalk: 'stalkDark', leaf: 'leafDark' }; // 그림자 재질. 없으면 manyDark
const FLUID = { water: [0, '#2f5560', '#a6cfca', 0], lava: [1, '#2c1713', '#ff6a1c', 1], ice: [2, '#4f86a8', '#2a8fd4', 0.5], poison: [3, '#14302a', '#3fe08c', 1] }; // 종류: [번호, 어두운 빛깔, 밝은 빛깔, 스스로 빛나는 세기]

// ═════════ 땅 하나를 짓는 K ═════════
// 걷는 땅은 원(rooms), 꺾은선(roads), 네모(rects)의 모음이에요. 안쪽이 음수인 거리로 바꿔 써요
function area(o) {
  const C = [], Q = [], B = [1e9, 1e9, -1e9, -1e9], hold = (x, z, r) => { B[0] = Math.min(B[0], x - r); B[1] = Math.min(B[1], z - r); B[2] = Math.max(B[2], x + r); B[3] = Math.max(B[3], z + r); };
  const seg = (ax, az, bx, bz, r) => { const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz; C.push([ax, az, dx, dz, r, l > 0 ? 1 / l : 0]); hold(ax, az, r); hold(bx, bz, r); };
  for (const [x, z, r] of o.rooms || []) seg(x, z, x, z, r);
  for (const [w, ...p] of o.roads || []) for (let i = 0; i + 3 < p.length; i += 2) seg(p[i], p[i + 1], p[i + 2], p[i + 3], w / 2);
  for (const [x, z, w, d, ry = 0] of o.rects || []) { Q.push([x, z, w / 2, d / 2, Math.cos(ry), Math.sin(ry)]); hold(x, z, Math.hypot(w, d) / 2); }
  const f = (x, z) => {
    let d = 99; for (let i = 0; i < C.length; i++) { const s = C[i], px = x - s[0], pz = z - s[1], t = clamp((px * s[2] + pz * s[3]) * s[5], 0, 1), u = px - s[2] * t, v = pz - s[3] * t, q = Math.sqrt(u * u + v * v) - s[4]; if (q < d) d = q; }
    for (let i = 0; i < Q.length; i++) { const s = Q[i], px = x - s[0], pz = z - s[1], a = Math.abs(px * s[4] - pz * s[5]) - s[2], b = Math.abs(pz * s[4] + px * s[5]) - s[3], q = a > 0 && b > 0 ? Math.sqrt(a * a + b * b) : Math.max(a, b); if (q < d) d = q; }
    return d;
  };
  f.box = B; return f;
}

function makeKit({ M, G }, id) {
  if (!U.uGrain.value) U.uGrain.value = grainTex(); const X = mats(G), low = view.low, MAT = { ...M, ...X }, t0 = performance.now(), root = new THREE.Group(); reseed(90001 + id * 7919); // 같은 스테이지는 늘 같은 모습이에요
  const own = [], stamps = [], insts = new Map(), glow = [], sources = [], chunks = [], decks = [], pools = [], cuts = [], fluids = [], cells = new Map(), floors = [], beams = [], later = []; let tris = 0, draws = 0;
  const still = [new Bag(), new Bag(), new Bag()], bags = { iced: new Bag({ ao: 0.18 }), gem: new Bag({ ao: 0 }), hot: new Bag({ ao: 0 }), pane: new Bag({ uv: 1, ao: 0 }), flag: new Bag({ uv: 1, wave: 1, mark: 1, ao: 0 }) };

  // ───────── 걷는 땅과 높이 ─────────
  let way = null, level = () => 0, edge = () => 0, flat = null, wild = null, cliffs = null, layers = [], snap = true;
  const pick = (a) => a[Math.min(a.length - 1, Math.floor(R() * a.length))], deg = (a) => (a * Math.PI) / 180;
  const sdl = (x, z) => { let d = way(x, z); for (let i = 0; i < cuts.length; i++) { const c = -cuts[i](x, z); if (c > d) d = c; } return d; }; // 맨땅의 끝까지(다리와 단은 빼고). 안쪽이면 음수
  const sd = (x, z) => { let d = sdl(x, z); for (let i = 0; i < decks.length; i++) { const c = decks[i].sd(x, z); if (c < d) d = c; } return d; }; // 걷는 데의 끝까지
  const south = (x, z) => { for (let s = 0.8; s < 20; s += s < 8 ? 0.9 : 1.8) if (sd(x, z - s) < 0.2) return s; return 0; }; // 북쪽으로 몇 미터 가면 걷는 데인지. 없으면 0
  function land(x, z) { // 맨땅의 높이. 걷는 데는 level 그대로, 밖은 edge만큼 오르내리고, 남쪽은 카메라를 안 가리게 눌러요
    const y0 = level(x, z); for (const p of pools) { const q = p.sd(x, z); if (q < 0.5) return y0 - p.deep * smooth(0.5, -0.7, q); }
    const d = sdl(x, z); if (d <= 0.35) return y0; let y = y0 + edge(x, z, d - 0.35) * (flat ? smooth(0, 2, flat(x, z)) : 1);
    if (y > y0 + 0.3) { const s = south(x, z); if (s) y = Math.min(y, Math.max(y0, level(x, z - s)) + 0.3 + s * 0.6); } return y;
  }
  const y = (x, z) => { let v = land(x, z); for (let i = 0; i < decks.length; i++) { const k = decks[i]; if (k.sd(x, z) < 0.25) { const q = k.y(x, z); if (q > v) v = q; } } return v; }; // 발 딛는 높이(다리와 단까지)
  const lie = (x, z) => { const e = 0.3, a = (y(x + e, z) - y(x - e, z)) / (2 * e), b = (y(x, z + e) - y(x, z - e)) / (2 * e); return Math.abs(a) + Math.abs(b) < 0.02 ? null : [-a, 1, -b]; }; // 비탈에 눕힐 때의 위쪽
  const walk = (o) => { way = area(o); if (o.cut) cuts.push(area(o.cut)); };
  const skinOf = (a, d = {}) => { const o = { c: '#8c7a58', g: 'dirt', k: 0.32, rim: 0, wob: 0.8, grow: 0, ...d, ...a }, made = MADE.has(o.g); return { c: col(o.c), c2: col(o.c2 || o.c), g: GRAIN[o.g] || 0, k: GRAIN[o.g] === undefined ? 0 : o.k, rim: o.rim, wob: a && a.wob === undefined && made ? 0 : o.wob, grow: o.grow, tilt: made ? 0 : 0.1, made, n: layers.length + 1 }; };
  function ground(o) { // 바닥의 높이와 빛깔. walk 다음에, 다른 것보다 먼저 불러요
    level = o.level || level; edge = o.edge || edge; snap = o.snap !== false; layers = []; flat = o.flat ? area(o.flat) : null; // flat: 걷는 땅 밖이지만 집이나 천막이 서게 평평하게 두는 자리
    wild = skinOf(o.wild || {}, { g: 'grass' }); cliffs = skinOf(o.rock || {}, { c: '#7f7768', c2: '#5f594e', g: 'rock', k: 0.42 });
    if (o.path !== null) layers.push({ sd: sdl, ...skinOf(o.path || {}, { grow: 0.3, rim: 0.22 }) });
    for (const a of o.over || []) layers.push({ sd: area(a), ...skinOf(a) });
  }
  // 걷는 땅 밖이 어떤 꼴인지. 높이 함수를 만들어요(x, z, 밖으로 나간 거리)
  const up = (h = 5, w = 2.2, rough = 0.35) => (x, z, d) => h * smooth(0, w, d) * (1 - rough + 2 * rough * vn(x * 0.21 + 5, z * 0.21)) + Math.max(0, d - w) * 0.22;
  const bank = (h = 1, w = 6) => (x, z, d) => h * smooth(0, w, d) * (0.3 + 1.4 * vn(x * 0.17 + 2, z * 0.17));
  const down = (h = 9, w = 1.1) => (x, z, d) => -h * smooth(0, w, d) * (0.9 + 0.2 * vn(x * 0.3, z * 0.3));
  const ramp = (v, list) => { const n = list.length; if (v >= list[0][0]) return list[0][1]; for (let i = 1; i < n; i++) if (v >= list[i][0]) return lerp(list[i][1], list[i - 1][1], smooth(list[i][0], list[i - 1][0], v)); return list[n - 1][1]; }; // 남에서 북으로 [z, 높이]를 적으면 사이를 부드럽게 이어요
  const deck = (shape, at, step) => decks.push({ sd: area(shape), y: typeof at === 'function' ? at : () => at, step }); // 땅 위에 뜬 걷는 데(모양은 따로 지어요)
  const cut = (shape) => cuts.push(area(shape));

  // ───────── 막힌 것(사람 반지름 0.35를 더해서 4미터 칸에 적어요) ─────────
  const lay = (o, x0, z0, x1, z1) => { for (let i = Math.floor((x0 - 0.6) / 4); i <= Math.floor((x1 + 0.6) / 4); i++) for (let j = Math.floor((z0 - 0.6) / 4); j <= Math.floor((z1 + 0.6) / 4); j++) { const k = i * 512 + j, a = cells.get(k); if (a) a.push(o); else cells.set(k, [o]); } };
  const bar = (x0, z0, x1, z1, r = 0.1) => { const q = r + 0.35, dx = x1 - x0, dz = z1 - z0, l = dx * dx + dz * dz; lay({ q, x: x0, z: z0, dx, dz, k: l > 0 ? 1 / l : 0 }, Math.min(x0, x1) - q, Math.min(z0, z1) - q, Math.max(x0, x1) + q, Math.max(z0, z1) + q); };
  const round = (x, z, r) => bar(x, z, x, z, r);
  const solid = (x, z, w, d, ry = 0) => { // 돌려 놓은 네모. 굵은 막대 여럿으로 채워요
    const c = Math.cos(ry), s = Math.sin(ry), long = w >= d, a = Math.max(w, d) / 2, b = Math.min(w, d) / 2, n = Math.max(1, Math.ceil(b / 0.9)), r = b / n; for (let i = 0; i < n; i++) { const t = -b + r * (2 * i + 1), h = Math.max(0, a - r * 0.6), p = long ? [-h, t, h, t] : [t, -h, t, h]; bar(x + p[0] * c + p[1] * s, z + p[1] * c - p[0] * s, x + p[2] * c + p[3] * s, z + p[3] * c - p[2] * s, r); }
  };
  function hit(x, z, pad = 0) {
    const a = cells.get(Math.floor(x / 4) * 512 + Math.floor(z / 4)); if (!a) return false;
    for (let i = 0; i < a.length; i++) { const o = a[i], px = x - o.x, pz = z - o.z, t = o.k ? clamp((px * o.dx + pz * o.dz) * o.k, 0, 1) : 0, u = px - o.dx * t, v = pz - o.dz * t, q = o.q + pad; if (q > 0 && u * u + v * v < q * q) return true; }
    return false;
  }
  const blocked = (x, z) => !(sd(x, z) <= 0.1) || hit(x, z);

  // ───────── 놓기 ─────────
  const tall = (x, z) => { const s = south(x, z); return s ? Math.max(0.4, y(x, z - s) - y(x, z) + 0.6 + s * 0.74) : 99; }; // 카메라가 길을 볼 수 있게, 그 자리에 설 수 있는 가장 큰 키. 길 바로 남쪽이면 1.2
  const fit = (x, z, h, least = 0.45) => { const k = Math.min(1, tall(x, z) / h); return k < least ? 0 : k; }; // 키 h짜리를 몇 배로 줄여야 하는지. 너무 작아지면 0(놓지 않아요)
  const band = (z) => (z > -24 ? 0 : z > -42 ? 1 : 2);
  const at = (x, z, ry = 0, s = 1, dy = 0) => still[band(z)].at(x, y(x, z) + dy, z, ry, s); // 합칠 덩어리를 그 자리에 놓고 돌려줘요. b.box, b.cyl, b.beam, b.blob을 이어 써요
  const side = (name) => (x, z, ry = 0, s = 1, dy = 0) => bags[name].at(x, y(x, z) + dy, z, ry, s);
  const iceAt = side('iced'), gemAt = side('gem'), hotAt = side('hot');
  const loc = (x, z, ry, u, v) => [x + u * Math.cos(ry) + v * Math.sin(ry), z + v * Math.cos(ry) - u * Math.sin(ry)]; // 돌려 놓은 물건의 (동쪽 u, 남쪽 v)가 세상의 어디인지
  const inst = (name, t) => { const a = insts.get(name); if (a) a.push(t); else insts.set(name, [t]); return true; };
  function stamp(name, build, x, z, o = {}) { // 내가 지은 모양을 여러 번 찍어요. build(b)는 처음 한 번만 불려요. 이름은 온 땅에서 하나뿐이어야 해요
    const { s = 1, sx = 1, sy = 1, sz = 1, ry = rr(0, TAU), rx = 0, rz = 0, dy = 0, c = '#ffffff', mat = 'many', cast = 1 } = o; if (!SHAPE[name]) SHAPE[name] = [() => { const b = new Bag(); build(b); return b.bake(); }, mat, cast ? 3 : 2];
    return inst(name, { x, y: y(x, z) + dy, z, rx, ry, rz, sx: s * sx, sy: s * sy, sz: s * sz, c: col(c) });
  }
  function sow(n, make, o = {}) { // 걷는 데의 끝에서 from~to미터 되는 데에 n번쯤 뿌려요. from이 음수면 길 안쪽부터예요. 약한 기기에서는 0.6배
    const { from = 0.3, to = 6, x: [xa, xb] = [-26, 26], z: [za, zb] = [-63, -3], apart = 0, clear = -0.2, all = false, when = null } = o, want = all ? n : Math.round(n * (low ? 0.6 : 1)), near = new Map(); let got = 0;
    for (let t = want * 18; t > 0 && got < want; t--) {
      const x = rr(xa, xb), z = rr(za, zb), d = sd(x, z); if (d < from || d > to || hit(x, z, clear) || (when && !when(x, z, d))) continue;
      if (apart) { const i = Math.floor(x / apart), j = Math.floor(z / apart); let bad = false; for (let a = -1; a < 2 && !bad; a++) for (let b = -1; b < 2 && !bad; b++) for (const p of near.get((i + a) * 4096 + j + b) || []) if ((p[0] - x) ** 2 + (p[1] - z) ** 2 < apart * apart) { bad = true; break; } if (bad) continue; const k = i * 4096 + j, q = near.get(k); if (q) q.push([x, z]); else near.set(k, [[x, z]]); }
      if (make(x, z, d, got) !== false) got++;
    }
    return got;
  }
  function rim(gap, step, make, o = {}) { // 걷는 데의 테두리에서 gap미터 밖을 따라 step미터마다. make(x, z, ry): ry는 걷는 데를 바라보는 각
    const { x: [xa, xb] = [-31, 31], z: [za, zb] = [-68, 2], when = null } = o, near = [], g = step * 0.5;
    for (let gz = za; gz < zb; gz += g) for (let gx = xa; gx < xb; gx += g) {
      let px = gx, pz = gz, d = sd(px, pz), nx = 0, nz = 0; if (Math.abs(d - gap) > g) continue;
      for (let k = 0; k < 3; k++) { nx = sd(px + 0.2, pz) - sd(px - 0.2, pz); nz = sd(px, pz + 0.2) - sd(px, pz - 0.2); const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l; px -= nx * (d - gap); pz -= nz * (d - gap); d = sd(px, pz); }
      if (Math.abs(d - gap) > 0.25 || near.some((p) => (p[0] - px) ** 2 + (p[1] - pz) ** 2 < step * step * 0.8) || (when && !when(px, pz))) continue; near.push([px, pz]); make(px, pz, Math.atan2(-nx, -nz));
    }
    return near.length;
  }
  function along(pts, step, make) { // 꺾은선 [x, z, x, z, ...]을 따라 step미터마다. make(x, z, ry, t): 물건의 동서가 선을 따라 누워요
    let L = 0; const S = []; for (let i = 0; i + 3 < pts.length; i += 2) { const l = Math.hypot(pts[i + 2] - pts[i], pts[i + 3] - pts[i + 1]); S.push([L, l, i]); L += l; } const n = Math.max(1, Math.round(L / step));
    for (let k = 0; k <= n; k++) { const v = (L * k) / n, q = S.find((s) => v <= s[0] + s[1] + 1e-6) || S[S.length - 1], t = q[1] ? (v - q[0]) / q[1] : 0, i = q[2]; make(lerp(pts[i], pts[i + 2], t), lerp(pts[i + 1], pts[i + 3], t), Math.atan2(pts[i + 1] - pts[i + 3], pts[i + 2] - pts[i]), k / n); }
  }
  const blots = (n, r0 = 0.5, r1 = 1.3, o = {}) => { const { from = -9, to = 0.4, x: [xa, xb] = [-23, 23], z: [za, zb] = [-60, -7] } = o, P = []; for (let t = n * 14; t > 0 && P.length < n; t--) { const x = rr(xa, xb), z = rr(za, zb), d = sdl(x, z); if (d >= from && d <= to) P.push([x, z, rr(r0, r1)]); } return P; }; // 바닥 얼룩으로 쓸 둥근 자리들. ground의 over에 rooms로 넣어요

  // ───────── 빛과 번짐 ─────────
  const puff = (k, x, h, z, s, c, a) => { glow.push({ k, x, y: h, z, s, c: sr(c), a, id: R() }); }; // k: 0 등불 번짐 1 바닥 빛 2 불 번짐 3 불티 4 반딧불이 5 안개 6 연기 7 바닥 불빛
  const lamp = (x, h, z, p = 1, fire = false, c = null) => { sources.push({ x, y: h, z, p, fire, c, d: 0, want: false, used: false }); }; // 주인공이 가까이 오면 진짜 빛이 옮겨 가는 자리. 한 번에 셋만 켜져요
  const halo = (x, h, z, s = 1, c = '#ffb35c', a = 0.5) => puff(0, x, h, z, s, c, a);
  const shine = (x, z, s = 2.4, c = '#ffa04e', a = 0.22) => puff(1, x, y(x, z) + 0.06, z, s, c, a);
  const mist = (x, z, s = 5, a = 0.16, h = rr(0.3, 1)) => puff(5, x, y(x, z) + h, z, s, '#ffffff', a); // 빛깔은 look의 mist예요
  const smoke = (x, h, z, n = 4, s = 1.2, a = 0.17) => { for (let i = 0; i < n; i++) puff(6, x, h, z, s, '#ffffff', a); };
  const sparks = (x, h, z, n = 6, c = '#ffb45a', w = 0.5) => { for (let i = 0; i < n; i++) puff(3, x + rr(-w, w), h, z + rr(-w, w), rr(0.035, 0.07), c, 1); };
  const fly = (n, c = '#d9f08a', o = {}) => sow(n, (x, z) => puff(4, x, y(x, z) + rr(0.6, 1.9), z, rr(0.08, 0.14), c, 0.95), { from: -9, to: 5, clear: -9, ...o }); // 반딧불이와 떠다니는 빛. look의 night가 0보다 커야 보여요
  const haze = (n, s = 5, a = 0.15, o = {}) => sow(n, (x, z) => mist(x, z, s * rr(0.8, 1.25), a * rr(0.7, 1.2)), { from: -1, to: 7, clear: -9, apart: s * 0.9, ...o }); // 바닥에 깔린 안개를 고루
  function flame(x, h, z, s = 1, o = {}) { // 불꽃 한 줄기. c 다른 빛깔의 불, big 큰불(2.8미터까지 번져요), bare 번짐과 빛 없이 불꽃만
    const { c = null, big = false, bare = false, power = 1 } = o, f = c || '#ff8a3a'; inst(c ? 'flameW' : 'flame', { x, y: h, z, ry: rr(0, TAU), sx: s, sy: s, sz: s, c: c ? new THREE.Color(c).multiplyScalar(1.25) : WHITE }); if (bare) return;
    puff(2, x, h + 0.35 * s, z, 1.6 * s, f, 0.47); puff(7, x, y(x, z) + 0.07, z, big ? 3.4 * s : 3, c || '#ff7a30', big ? 0.4 : 0.24); sparks(x, h + 0.3 * s, z, big ? 12 : 3, c || '#ffb45a', 0.3 * s); lamp(x, h + 0.7 * s, z + 0.2, (big ? 2.4 : 1.1) * power, true, c);
  }
  function lantern(x, h, z, o = {}) { // 등롱. (x, h, z)는 고리 자리, 아래로 0.8 늘어져요. light 1이면 진짜 빛도
    const { s = 1, c = null, light = 0 } = o, f = c || '#ff9c4c'; inst(c ? 'lanternW' : 'lantern', { x, y: h, z, ry: rr(0, TAU), sx: s, sy: s, sz: s, c: c ? new THREE.Color(c).multiplyScalar(1.15) : WHITE }); puff(0, x, h - 0.33 * s, z, 1.05 * s, f, 0.5); if (light) { shine(x, z, 2.5, f, 0.2); lamp(x, h - 0.4, z + 0.15, 1, false, c); }
  }
  function beam(P, q, kind, p, c, c2, a) { beams.push({ P, q, k: [kind, p, R(), a], c: sr(c), d: sr(c2 || c) }); }
  function rune(x, z, o = {}) { // 바닥에 빛나는 문양. kind: 'array' 진법, 'bloom' 꽃 문양, 'ring' 둥근 테
    const { r = 3, c = '#ff9a4a', c2 = '#fff0c8', kind = 'array', spin = 0.1, a = 0.8, dy = 0.035 } = o, h = y(x, z) + dy, k = { array: 0, bloom: 1, ring: 2 }[kind] || 0; beam([[x - r, h, z + r], [x + r, h, z + r], [x + r, h, z - r], [x - r, h, z - r]], [[-1, -1], [1, -1], [1, 1], [-1, 1]], k, spin, c, c2, a); shine(x, z, r * 1.25, c, 0.16);
  }
  function vein(pts, o = {}) { // 바닥을 따라 빛나는 금. [x, z, x, z, ...]
    const { w = 0.36, c = '#ff6a2a', c2 = '#ffe0a0', a = 0.9, dy = 0.03 } = o; let len = 0;
    for (let i = 0; i + 3 < pts.length; i += 2) { const [x0, z0, x1, z1] = pts.slice(i, i + 4), l = Math.hypot(x1 - x0, z1 - z0) || 1, nx = (-(z1 - z0) / l) * w, nz = ((x1 - x0) / l) * w, n = Math.max(1, Math.round(l / 1.5)); for (let k = 0; k < n; k++) { const f = (t, s) => { const px = lerp(x0, x1, t) + nx * s, pz = lerp(z0, z1, t) + nz * s; return [px, y(px, pz) + dy, pz]; }, t = k / n, u = (k + 1) / n; beam([f(t, -1), f(t, 1), f(u, 1), f(u, -1)], [[-1, len + l * t], [1, len + l * t], [1, len + l * u], [-1, len + l * u]], 6, 0, c, c2, a); } len += l; }
  }
  function moon(o = {}) { // 북쪽 벼랑 너머에 걸린 큰 달. 북쪽이 뚝 떨어지는 땅에서만 보여요. flat이면 (x, z)의 물에 비친 달
    const { x = 0, z = 0, r = 6, c = '#ffe9c4', c2 = '#ffb877', flat = false, a = 1, north = 25, down: dn = 7.4 } = o;
    later.push((L) => { const q = 1.75, w = r * q, cx = flat ? x : L.master.x + x, cz = flat ? z : L.master.z - north, cy = flat ? y(x, z) + (o.dy || 0.72) : y(L.master.x, L.master.z) - dn, u = flat ? [0, -1] : [Math.cos(deg(40)), -Math.sin(deg(40))], f = (s, t) => [cx + w * s, cy + w * t * u[0], cz + w * t * u[1]]; beam([f(-1, -1), f(1, -1), f(1, 1), f(-1, 1)], [[-q, -q], [q, -q], [q, q], [-q, q]], 5, 0, c, c2, a); });
  }
  const veil = (x0, z0, x1, z1, o = {}) => { const { h = 6, y: b = y((x0 + x1) / 2, (z0 + z1) / 2), c = '#4affb0', c2 = '#7ab8ff', a = 0.6 } = o, l = Math.hypot(x1 - x0, z1 - z0); beam([[x0, b, z0], [x1, b, z1], [x1, b + h, z1], [x0, b + h, z0]], [[0, 0], [l, 0], [l, 1], [0, 1]], 4, l, c, c2, a); }; // 하늘거리는 빛의 장막
  const fall = (x, z, o = {}) => { // 폭포. (x, z)는 물이 떨어지는 줄의 가운데, top에서 foot까지
    const { w = 3, top = y(x, z - 1), foot = y(x, z + 1), ry = 0, c = '#7fb2be', c2 = '#f2fbff', a = 0.92, lean = 0.5 } = o, [ax, az] = loc(x, z, ry, -w / 2, 0), [bx, bz] = loc(x, z, ry, w / 2, 0), fx = Math.sin(ry) * lean, fz = Math.cos(ry) * lean, H = top - foot;
    for (const [t, u] of [[0, 0.12], [0.12, 1]]) { const g = (s) => Math.sqrt(s); beam([[ax + fx * g(u), top - H * u, az + fz * g(u)], [bx + fx * g(u), top - H * u, bz + fz * g(u)], [bx + fx * g(t), top - H * t, bz + fz * g(t)], [ax + fx * g(t), top - H * t, az + fz * g(t)]], [[0, H * u], [w, H * u], [w, H * t], [0, H * t]], 3, w, c, c2, a); }
    for (let i = 0; i < Math.ceil(w); i++) { const [px, pz] = loc(x, z, ry, (i + 0.5 - w / 2), lean + 0.5); puff(5, px, foot + 0.35, pz, 1.7, '#ffffff', 0.32); puff(6, px, foot + 0.1, pz, 0.8, '#ffffff', 0.2); }
  };

  // ───────── 돌 ─────────
  function rock(x, z, o = {}) { // 둥근 바위. s 반지름, sy 납작한 정도
    const { s = 0.6, sy = 0.8, c = '#969082', c2 = '#777a68', solid: wall = true, dy = 0 } = o, k = fit(x, z, s * sy * 1.2, 0.35); if (!k) return false; const q = s * k;
    inst('rock', { x, y: y(x, z) + dy + q * sy * 0.26, z, rx: rr(-0.16, 0.16), ry: rr(0, TAU), rz: rr(-0.16, 0.16), sx: q * rr(0.92, 1.22), sy: q * sy, sz: q * rr(0.85, 1.08), c: tint(c, c2, R()) }); if (wall) round(x, z, q * 0.95); return true;
  }
  function crag(x, z, o = {}) { // 모난 바위기둥. r 반지름, h 키. 남쪽에서는 저절로 낮아져요. 놓은 키를 돌려줘요
    const { r = 1.6, h = 3, c = '#8a8472', c2 = '#6c675b', ry = rr(0, TAU), solid: wall = true, sink = 0.5, least = 0.2 } = o, k = fit(x, z, h, least); if (!k) return 0;
    inst(R() < 0.5 ? 'crag0' : 'crag1', { x, y: y(x, z) - sink, z, rx: rr(-0.07, 0.07), ry, rz: rr(-0.07, 0.07), sx: r * rr(0.9, 1.15), sy: h * k + sink, sz: r * rr(0.8, 1.05), c: tint(c, c2, R()) }); if (wall) round(x, z, r * 0.9); return h * k;
  }
  function cliff(o = {}) { // 걷는 땅을 빙 두른 바위벽 두 겹. 북쪽과 옆은 높고 남쪽은 낮아요. when(x, z)으로 두를 데를 골라요
    const { h = 4, r = 1.5, gap = 1.1, step = 2, c, c2, when, rows = 2 } = o; for (let i = 0; i < rows; i++) rim(gap + r * (0.75 + 1.5 * i), step * (1 + 0.4 * i), (x, z) => (!flat || flat(x, z) > r * 0.8) && crag(x + rr(-0.2, 0.2), z + rr(-0.2, 0.2), { r: r * rr(0.8, 1.2) * (1 + 0.35 * i), h: h * rr(0.7, 1.15) * (1 + 0.45 * i), c, c2 }), { when });
  }
  function cairn(x, z, o = {}) { // 돌탑. 키 1.3
    const { s = 1, c = STONE, c2 = STONE2, n = 6 } = o, b = at(x, z, rr(0, 3), s); let h = 0; for (let i = 0; i < n; i++) { const r = 0.46 - (i * 0.4) / n; b.blob(rr(-0.04, 0.04), h + r * 0.34, rr(-0.04, 0.04), r, r * 0.42, r * 0.9, i % 2 ? c2 : c, 41 + i, i < 2 ? 1 : 0, i); h += r * 0.62; } round(x, z, 0.42 * s);
  }
  function stele(x, z, o = {}) { // 비석. 키 2.2. 글자는 읽히지 않는 새김이에요
    const { s = 1, ry = rr(-0.2, 0.2), c = '#8f8c82', c2 = '#55534c', lean = rr(-0.05, 0.05) } = o, b = at(x, z, ry, s); b.box(1.2, 0.26, 0.76, 0, 0.13, 0, c2).box(0.96, 0.16, 0.56, 0, 0.33, 0, c).box(0.8, 1.5, 0.22, 0, 1.12, 0, c, 0, lean, 0).box(0.98, 0.14, 0.36, 0, 1.93, lean * 0.8, c2, 0, lean, 0).box(0.62, 0.16, 0.3, 0, 2.07, lean * 0.9, c, 0, lean, 0);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) if (R() < 0.85) b.box(rr(0.07, 0.12), rr(0.14, 0.24), 0.012, -0.2 + i * 0.2, 1.62 - j * 0.31, 0.114 + lean * (0.5 - j * 0.31), c2, 0, lean, 0); round(x, z, 0.5 * s);
  }
  const sword = (x, z, o = {}) => { const { s = 1, kind = R() < 0.55 ? 0 : R() < 0.5 ? 1 : 2, c = '#ffffff', c2 = '#b9a99a', tilt = 0.22 } = o; return inst('sword' + kind, { x, y: y(x, z), z, rx: rr(-tilt, tilt), ry: o.ry === undefined ? rr(0, TAU) : o.ry, rz: rr(-tilt, tilt), sx: s, sy: s, sz: s, c: tint(c, c2, R()) }); }; // 땅에 꽂힌 칼. 막히지 않아요
  function lion(x, z, o = {}) { // 앉은 돌사자. 받침까지 키 2.1. ry 0이면 남쪽을 봐요
    const { s = 1, ry = 0, c = '#9a978c', c2 = '#7b786e', eye = null } = o, b = at(x, z, ry, s); b.box(1.16, 0.44, 1.4, 0, 0.22, 0, c2).box(1.28, 0.1, 1.52, 0, 0.46, 0, c);
    b.blob(0, 1, -0.16, 0.4, 0.46, 0.54, c, 81, 1, 0, 0.16).blob(0, 1.16, 0.22, 0.35, 0.44, 0.3, c, 82, 1, 0, 0.14).blob(0, 1.68, 0.34, 0.3, 0.29, 0.3, c, 83, 1, 0, 0.12); for (const d of [-1, 1]) b.cyl(0.13, 0.11, 0.62, d * 0.21, 0.5, 0.44, c, 6).box(0.2, 0.1, 0.24, d * 0.21, 0.56, 0.54, c2).blob(d * 0.33, 0.74, -0.24, 0.17, 0.25, 0.32, c, 84, 0).blob(d * 0.24, 1.96, 0.26, 0.09, 0.12, 0.07, c2, 85, 0);
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; b.blob(Math.sin(a) * 0.33, 1.68 + Math.cos(a) * 0.33, 0.16, 0.13, 0.13, 0.13, i % 2 ? c2 : c, 86 + i, 0); } b.box(0.3, 0.17, 0.2, 0, 1.62, 0.6, c).box(0.24, 0.08, 0.16, 0, 1.5, 0.58, c2).blob(0, 1.26, -0.62, 0.13, 0.32, 0.12, c2, 97, 0); for (const d of [-1, 1]) b.box(0.07, 0.06, 0.04, d * 0.13, 1.78, 0.61, '#2a2622'); round(x, z, 0.72 * s);
    if (eye) { const e = hotAt(x, z, ry, s); for (const d of [-1, 1]) e.box(0.075, 0.05, 0.03, d * 0.13, 1.78, 0.635, eye); }
  }
  function statue(x, z, o = {}) { // 무기를 든 큰 석상. 받침까지 키 5. arm: 'sword' 땅을 짚은 큰 칼, 'spear' 곁에 세운 창, 'mace' 어깨에 멘 철퇴, 'none' 두 손을 모음
    const { s = 1, ry = 0, c = '#8d8a80', c2 = '#6a675f', arm = 'sword', eye = null } = o, b = at(x, z, ry, s); b.box(2.3, 0.6, 2, 0, 0.3, 0, c2).box(2.5, 0.14, 2.2, 0, 0.64, 0, c).box(1.9, 0.2, 1.6, 0, 0.8, 0, c2);
    b.cyl(0.86, 0.5, 1.5, 0, 0.88, 0, c, 8).cyl(0.54, 0.52, 0.16, 0, 2.32, 0, c2, 8).cyl(0.48, 0.66, 0.95, 0, 2.44, 0, c, 8).box(0.34, 1.2, 0.08, 0, 1.68, 0.68, c2, 0, -0.24); for (const d of [-1, 1]) b.blob(d * 0.74, 3.28, 0, 0.36, 0.26, 0.38, c2, 71, 0, 0, 0.1);
    b.cyl(0.2, 0.18, 0.24, 0, 3.36, 0, c, 6).blob(0, 3.82, 0.02, 0.3, 0.36, 0.32, c, 72, 1, 0, 0.08).cyl(0.4, 0.12, 0.4, 0, 3.94, 0, c2, 8).cyl(0.06, 0.02, 0.34, 0, 4.32, 0, c, 5).box(0.36, 0.06, 0.06, 0, 3.86, 0.3, c2); for (const d of [-1, 1]) b.box(0.08, 0.05, 0.03, d * 0.11, 3.79, 0.32, '#26231f');
    const limb = (d, ex, ey, ez, hx, hy, hz) => b.beam([[d * 0.78, 3.2, 0], [ex, ey, ez], [hx, hy, hz]], 0.17, 0.17, c);
    if (arm === 'sword') { limb(1, 0.92, 2.56, 0.34, 0.1, 2.44, 0.86); limb(-1, -0.92, 2.56, 0.34, -0.1, 2.52, 0.86); b.box(0.24, 1.7, 0.07, 0, 1.5, 0.9, '#a7a498').box(0.8, 0.12, 0.16, 0, 2.36, 0.9, c2).cyl(0.06, 0.06, 0.5, 0, 2.38, 0.9, c2, 6); }
    else if (arm === 'spear') { limb(1, 1.06, 2.6, 0.2, 1.12, 2.7, 0.62); limb(-1, -0.96, 2.5, 0.2, -0.62, 2.3, 0.56); b.cyl(0.055, 0.05, 4.5, 1.12, 0.7, 0.66, c2, 6).cyl(0.17, 0, 0.7, 1.12, 5.1, 0.66, '#a7a498', 4).cyl(0.02, 0.17, 0.2, 1.12, 4.9, 0.66, '#a7a498', 4); }
    else if (arm === 'mace') { limb(1, 1.16, 2.8, 0.3, 0.98, 3.3, 0.52); limb(-1, -0.96, 2.5, 0.2, -0.62, 2.3, 0.56); b.beam([[0.98, 3.1, 0.6], [1.16, 4.4, -0.3]], 0.06, 0.06, c2).blob(1.2, 4.66, -0.46, 0.36, 0.36, 0.36, '#a7a498', 73, 1, 0, 0.3); } else { limb(1, 0.9, 2.6, 0.36, 0.12, 2.8, 0.72); limb(-1, -0.9, 2.6, 0.36, -0.12, 2.8, 0.72); }
    solid(x, z, 2.3 * s, 2 * s, ry); if (eye) { const e = hotAt(x, z, ry, s); for (const d of [-1, 1]) e.box(0.1, 0.055, 0.03, d * 0.11, 3.79, 0.335, eye); const [u, v] = loc(x, z, ry, 0, 0.5 * s); halo(u, y(x, z) + 3.8 * s, v, 0.9 * s, eye, 0.4); }
  }

  // ───────── 나무와 풀 ─────────
  const tree = (name, h, foot, a, b) => (x, z, o = {}) => { const { s = 1, c = a, c2 = b, solid: wall = true } = o, k = fit(x, z, h * s); if (!k) return false; const q = s * k, w = q * rr(0.94, 1.1); inst(typeof name === 'function' ? name() : name, { x, y: y(x, z) - 0.06, z, ry: o.ry === undefined ? rr(0, TAU) : o.ry, sx: w, sy: q, sz: w, c: tint(c, c2, R()) }); if (wall) round(x, z, foot * q); return true; };
  const pine = tree('pine', 4.9, 0.24, '#ffffff', '#cfd8a4'), fir = tree('fir', 5, 0.26, '#ffffff', '#c4d8d0'), maple = tree('maple', 4.5, 0.26, '#ffffff', '#ffb070'), dead = tree(() => (R() < 0.5 ? 'dead0' : 'dead1'), 4.8, 0.26, '#6f5f52', '#8c7b6a'), bush = tree('bush', 0.8, 0.4, '#5d7a45', '#7f9152');
  function bamboo(x, z, o = {}) { // 대나무 한 그루. h 키, r 굵기(0.07 가는 것, 0.2 굵은 것), leaf 잎 다발 수
    const { h = rr(6, 9.5), r = rr(0.075, 0.12), c = '#5f8a4c', c2 = '#93b365', leaf = 5, solid: wall = true } = o, H = Math.min(h, tall(x, z)); if (H < 1.4) return false;
    const t = { x, y: y(x, z) - 0.06, z, rx: rr(-0.05, 0.05), ry: rr(0, TAU), rz: rr(-0.05, 0.05), sx: r * (0.5 + 0.5 * Math.min(1, H / 8)), sy: H, sz: 1, c: tint(c, c2, R()) }; t.sz = t.sx; inst('stalk', t); if (wall && sd(x, z) < 3) round(x, z, Math.max(0.1, r));
    _q.setFromEuler(_e.set(t.rx, t.ry, t.rz)); _m.compose(_v.set(t.x, t.y, t.z), _q, _s.set(t.sx, t.sy, t.sz)); const n = low ? Math.ceil(leaf * 0.7) : leaf, big = clamp(H / 8, 0.5, 1.1), warm = R();
    for (let i = 0; i < n; i++) { const f = lerp(0.46, 1, (i + rr(0, 0.6)) / n), a = rr(0, TAU), k = big * rr(0.86, 1.28); _w.set(BEND * f * f, f, 0).applyMatrix4(_m); inst('leaf', { x: _w.x + Math.sin(a) * 0.2, y: _w.y, z: _w.z + Math.cos(a) * 0.2, rx: rr(-0.2, 0.2), ry: a, rz: rr(-0.2, 0.2), sx: k, sy: k, sz: k, c: new THREE.Color(rr(0.78, 1.08) + warm * 0.12, rr(0.84, 1.06), rr(0.66, 0.92)) }); } return true;
  }
  const bambooWall = (pts, o = {}) => { const { step = 0.46, rows = 2 } = o; for (let i = 0; i < rows; i++) along(pts, step, (x, z, ry) => { const [u, v] = loc(x, z, ry, rr(-0.14, 0.14), (i - (rows - 1) / 2) * 0.42 + rr(-0.1, 0.1)); bamboo(u, v, { solid: false, ...o }); }); for (let i = 0; i + 3 < pts.length; i += 2) bar(pts[i], pts[i + 1], pts[i + 2], pts[i + 3], 0.21 * rows); }; // 담처럼 빽빽한 대나무 줄
  function grass(n = 260, o = {}) { // 풀포기를 고루. a, b 두 빛깔 사이. 길 안쪽(from이 음수)에도 드문드문 나요
    const { a = '#6f8148', b = '#9aa75a', s = 1, high = 1, from = -0.8, to = 6 } = o; return sow(n, (x, z, d) => { if (d < 0 && R() < 0.6) return false; const q = s * rr(0.8, 1.35) * (d < 0 ? 0.7 : 1 + 0.4 * smooth(1, 4, d)); inst('tuft', { x, y: y(x, z) - 0.02, z, ry: rr(0, TAU), sx: q, sy: q * high * rr(0.85, 1.25), sz: q, c: tint(a, b, R()) }); }, { ...o, from, to, when: o.when || ((x, z) => vn(x * 0.5 + 40, z * 0.5) > 0.3 + 0.25 * R()) });
  }
  const reed = (x, z, o = {}) => { const { s = 1, a = '#a8843f', b = '#d2ae62' } = o, k = fit(x, z, 1.85 * s, 0.35); if (!k) return false; const q = s * k * rr(0.85, 1.2); return inst('reed', { x, y: y(x, z) - 0.04, z, ry: rr(0, TAU), sx: q * rr(1, 1.35), sy: q, sz: q * rr(1, 1.35), c: tint(a, b, R()) }); }; // 갈대 한 포기. 키 1.7. 막히지 않아요
  const reeds = (n = 400, o = {}) => sow(n, (x, z) => reed(x, z, o), { from: 0.25, to: 8, clear: -0.25, ...o });
  const flowers = (n = 60, o = {}) => { const { colors = ['#f2e8cc', '#ecc25a', '#d98a6a', '#c9b3d6'], s = 1 } = o; return sow(n, (x, z) => inst('flower', { x, y: y(x, z), z, ry: rr(0, TAU), sx: s * rr(0.8, 1.3), sy: s * rr(0.7, 1.2), sz: s * rr(0.8, 1.3), c: col(pick(colors)) }), { from: -0.4, to: 5, ...o }); };
  const mushroom = (x, z, o = {}) => { const { s = 1, c = '#5affc8', glow: g = 0.4 } = o, k = fit(x, z, 0.72 * s, 0.3); if (!k) return false; const q = s * k; inst('mush', { x, y: y(x, z) - 0.03, z, rx: rr(-0.1, 0.1), ry: rr(0, TAU), rz: rr(-0.1, 0.1), sx: q * rr(0.9, 1.15), sy: q, sz: q * rr(0.9, 1.15), c: col(c) }); if (s > 1.2) round(x, z, 0.12 * q); if (g) { halo(x, y(x, z) + 0.55 * q, z, 0.9 * q, c, g); if (s > 1.2) shine(x, z, 1.4 * q, c, 0.2); } return true; }; // 빛나는 버섯. 키 0.72. s 1.2부터는 줄기가 막혀요
  function oldTree(x, z, o = {}) { // 뒤틀린 아주 큰 나무. 키 8쯤. 북쪽이나 옆에만. leaf가 null이면 잎이 없어요
    const { s = 1, c = '#4c3a32', c2 = '#6b5246', leaf = '#8c2c26', leaf2 = '#c04a34' } = o, b = at(x, z, rr(0, TAU), s); b.ao = 0.2; const tip = [];
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU, P = []; for (let j = 0; j <= 6; j++) { const t = j / 6, q = a + t * 2.4, r = lerp(0.62, 0.2, Math.min(1, t * 1.6)) * (1 + 0.2 * Math.sin(j + i)); P.push([Math.sin(q) * r + t * t * 0.6, t * 4.4 - 0.2, Math.cos(q) * r, 1.15 - t * 0.55]); } b.beam(P, 0.36, 0.36, i % 2 ? c : c2); }
    for (let i = 0; i < 7; i++) { const a = i * 0.9 + 0.3, l = rr(1.6, 2.7); b.beam([[0, 0.7, 0, 1], [Math.sin(a) * l * 0.45, 0.42, Math.cos(a) * l * 0.45, 0.8], [Math.sin(a + 0.2) * l * 0.8, 0.1, Math.cos(a + 0.2) * l * 0.8, 0.5], [Math.sin(a + 0.3) * l, -0.15, Math.cos(a + 0.3) * l, 0.2]], 0.26, 0.24, i % 2 ? c2 : c); }
    for (let i = 0; i < 8; i++) { const a = i * 0.785 + rr(-0.2, 0.2), l = rr(1.5, 2.9), h = rr(3.4, 4.6), P = [[0.4, h - 0.5, 0, 1]]; for (let j = 1; j <= 4; j++) P.push([0.4 + Math.sin(a + j * 0.16) * l * j * 0.28, h - 0.5 + j * rr(0.35, 0.62), Math.cos(a + j * 0.16) * l * j * 0.28, 1 - j * 0.2]); b.beam(P, 0.17, 0.17, i % 2 ? c : c2); tip.push(P[4], P[2]); }
    if (leaf) tip.forEach((p, i) => { const q = rr(0.9, 1.5); b.blob(p[0], p[1] + 0.2, p[2], q, q * 0.5, q * 0.9, i % 2 ? leaf : leaf2, 60 + i, 1); }); b.ao = 0.28; round(x, z, 1.15 * s);
  }
  const bitsOf = (name, dy) => (n, o = {}) => { const { colors = ['#a8683a', '#c48a44', '#8a5a34'], s = 0.11, sy = 1 } = o; return sow(n, (x, z) => { const q = s * rr(0.7, 1.35); inst(name, { x, y: y(x, z) + dy, z, ry: rr(0, TAU), n: lie(x, z), sx: q, sy: q * sy, sz: q, c: col(pick(colors)) }); }, { from: -9, to: 1.6, ...o }); };
  const leaves = bitsOf('bit', 0.012), pebbles = (n = 90, o = {}) => bitsOf('pebble', 0)(n, { colors: ['#8d8878', '#a39d8c', '#726e62'], s: 0.09, sy: 0.8, ...o }); // 떨어진 잎, 자갈
  function slabs(pts, o = {}) { // 납작돌 길. pts를 따라 놓아요
    const { gap = 0.92, s = 0.4, off = 0.5, c = STONE2, c2 = STONE, skip = 0.2, h = 0.022 } = o; along(pts, gap, (x, z, ry) => { if (R() < skip) return; const [u, v] = loc(x, z, ry, rr(-0.1, 0.1), rr(-off, off)), q = s * rr(0.72, 1.12); inst('slab', { x: u, y: y(u, v), z: v, ry: rr(0, TAU), n: lie(u, v), sx: q, sy: h, sz: q, c: tint(c, c2, R()) }); });
  }

  // ───────── 불과 등 ─────────
  function torch(x, z, o = {}) { // 횃불. h 장대 키
    const { h = 1.75, c = null, wood = WOOD } = o, g = y(x, z); at(x, z).cyl(0.06, 0.05, h, 0, 0, 0, wood, 6).cyl(0.06, 0.14, 0.2, 0, h - 0.04, 0, IRON, 7).cyl(0.12, 0.1, 0.06, 0, h + 0.14, 0, c || '#d8662c', 6); flame(x, g + h + 0.14, z, 0.62, { c }); round(x, z, 0.12);
  }
  function brazier(x, z, o = {}) { // 세 발 화로. s 1이면 키 1, 둘레 0.9
    const { s = 1, c = null, iron = '#4a4648' } = o, b = at(x, z, rr(0, 1), s), g = y(x, z); for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; b.beam([[Math.sin(a) * 0.4, 0, Math.cos(a) * 0.4], [Math.sin(a) * 0.16, 0.74, Math.cos(a) * 0.16]], 0.035, 0.035, IRON); } b.cyl(0.26, 0.44, 0.28, 0, 0.7, 0, iron, 9).cyl(0.36, 0.3, 0.06, 0, 0.95, 0, c || '#e0682c', 8);
    flame(x, g + 0.96 * s, z, 1.05 * s, { c }); flame(x + 0.14 * s, g + 0.96 * s, z + 0.08, 0.7 * s, { c, bare: true }); round(x, z, 0.42 * s);
  }
  function bonfire(x, z, o = {}) { // 큰 모닥불. s 1이면 돌 테두리 반지름 1.1, 불길 1.7
    const { s = 1, c = null, seats = 3 } = o, b = at(x, z, 0, s), g = y(x, z); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; b.blob(Math.sin(a) * 0.98, 0.1, Math.cos(a) * 0.98, 0.25, 0.2, 0.22, i % 2 ? STONE : '#6f6a5e', 60 + i, 0, a); }
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.2; b.beam([[Math.sin(a) * 0.72, 0.04, Math.cos(a) * 0.72], [Math.sin(a + 0.4) * -0.12, 0.86, Math.cos(a + 0.4) * -0.12]], 0.075, 0.075, i % 2 ? '#4a3326' : WOOD); } b.cyl(0.62, 0.5, 0.06, 0, 0, 0, c || '#c4562a', 9); for (let i = 0; i < seats; i++) { const a = (i / seats) * TAU + 0.9; b.cyl(0.2, 0.2, 1.3, Math.sin(a) * 2.1 - Math.cos(a) * 0.65, 0.2, Math.cos(a) * 2.1 + Math.sin(a) * 0.65, '#84603f', 7, 0, -Math.PI / 2, a); const [u, v] = loc(x, z, 0, Math.sin(a) * 2.1 * s, Math.cos(a) * 2.1 * s); solid(u, v, 1.3 * s, 0.4 * s, a); }
    flame(x, g + 0.12, z, 1.75 * s, { c, big: true }); for (const [u, v, k] of [[-0.3, 0.12, 1.15], [0.32, 0.05, 1.2], [0.05, -0.32, 1.1], [0.02, 0.34, 0.95]]) flame(x + u * s, g + 0.1, z + v * s, k * s, { c, bare: true }); smoke(x, g + 1.9 * s, z, 4, 1.3 * s, 0.16); round(x, z, 1.2 * s);
  }
  function candles(x, z, o = {}) { // 촛불 무더기. 바닥이나 단 위에
    const { n = 5, r = 0.35, c = null, wax = '#e8dcc0', dy = 0, s = 1 } = o, g = y(x, z) + dy; for (let i = 0; i < n; i++) { const a = i * 2.4, q = r * Math.sqrt(i / n), u = x + Math.sin(a) * q, v = z + Math.cos(a) * q, h = s * rr(0.6, 1.5); inst('candle', { x: u, y: g, z: v, ry: 0, sx: s, sy: h, sz: s, c: col(wax) }); inst(c ? 'flameW' : 'flame', { x: u, y: g + 0.2 * h, z: v, ry: a, sx: 0.2 * s, sy: 0.2 * s, sz: 0.2 * s, c: c ? col(c) : WHITE }); } halo(x, g + 0.35 * s, z, 0.8 * s, c || '#ffb35c', 0.5); shine(x, z, 1.8 * s, c || '#ffa04e', 0.2); lamp(x, g + 0.7, z + 0.2, 0.7, true, c);
  }
  function stoneLamp(x, z, o = {}) { // 석등. 키 1.65
    const { s = 1, c = STONE, c2 = STONE2, light = '#ffb35c', ry = rr(-0.3, 0.3) } = o, b = at(x, z, ry, s), g = y(x, z); b.cyl(0.36, 0.3, 0.14, 0, 0, 0, c, 8).cyl(0.14, 0.12, 0.62, 0, 0.14, 0, c2, 8).cyl(0.2, 0.32, 0.14, 0, 0.74, 0, c, 8).box(0.4, 0.36, 0.4, 0, 1.06, 0, c2).cyl(0.47, 0.12, 0.23, 0, 1.24, 0, c, 8).cyl(0.07, 0.02, 0.18, 0, 1.46, 0, c, 6);
    const e = hotAt(x, z, ry, s); for (let i = 0; i < 4; i++) { const d = SIDE[i]; e.box(i < 2 ? 0.24 : 0.02, 0.24, i < 2 ? 0.02 : 0.24, d[0] * 0.2, 1.06, d[2] * 0.2, light); } halo(x, g + 1.08 * s, z, 0.95 * s, light, 0.5); shine(x, z, 2.2, light, 0.2); lamp(x, g + 1.15 * s, z + 0.3, 0.75, false, o.light ? light : null); round(x, z, 0.34 * s);
  }
  function postLamp(x, z, o = {}) { // 등롱을 매단 장대. 키 2.6. d 1이면 동쪽, -1이면 서쪽에 걸려요
    const { d = 1, c = null, wood = WOOD, h = 2.44 } = o, g = y(x, z); at(x, z).cyl(0.17, 0.14, 0.2, 0, 0, 0, STONE, 7).cyl(0.075, 0.055, h + 0.16, 0, 0, 0, wood, 6, 0, rr(-0.03, 0.03)).beam([[0, h - 0.08, 0], [d * 0.64, h + 0.04, 0]], 0.035, 0.035, wood).beam([[0, h - 0.46, 0], [d * 0.36, h - 0.04, 0]], 0.024, 0.024, WOOD2); lantern(x + d * 0.56, g + h, z, { c, light: 1 }); round(x, z, 0.1);
  }
  const rope = (a, b, o = {}) => { const { sag = 0.4, n = 10, w = 0.014, c = '#4a3826' } = o, P = []; for (let i = 0; i <= n; i++) { const t = i / n; P.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t) - sag * 4 * t * (1 - t), lerp(a[2], b[2], t)]); } still[band((a[2] + b[2]) / 2)].at(0, 0, 0).beam(P, w, w, c); return P; }; // 두 점 [x, 높이, z] 사이에 늘어진 줄
  const garland = (a, b, o = {}) => { const { sag = 0.5, n = 4, c = null, s = 0.85 } = o; rope(a, b, { sag }); for (let i = 1; i <= n; i++) { const t = i / (n + 1); lantern(lerp(a[0], b[0], t), lerp(a[1], b[1], t) - sag * 4 * t * (1 - t), lerp(a[2], b[2], t), { s: s * rr(0.92, 1.08), c, light: i % 3 === 2 || n < 3 ? 1 : 0 }); } }; // 등롱 줄
  const bunting = (a, b, o = {}) => { const { sag = 0.5, n = 14, s = 0.34, colors = ['#c8452f', '#e0a83a', '#4f7f5a', '#3f6fa0', '#e8dcc0'] } = o; rope(a, b, { sag }); const f = bags.flag, ry = Math.atan2(a[2] - b[2], b[0] - a[0]); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, c = colors[i % colors.length]; f.at(lerp(a[0], b[0], t), lerp(a[1], b[1], t) - sag * 4 * t * (1 - t), lerp(a[2], b[2], t), ry).mark(c).tri([-s / 2, 0, 0, 0.05, 0.9, 0], [0, -s * 1.25, 0, 0.12, 0.7, 1], [s / 2, 0, 0, 0.2, 0.9, 0], c, SIDE[0]); } }; // 오색 삼각 깃발 줄
  function chain(a, b, o = {}) { // 쇠사슬. 두 점 [x, 높이, z] 사이. s 고리 크기
    const { sag = 0.4, s = 1, c = '#4c4a50', c2 = '#6a676e' } = o, L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) + sag, n = Math.max(3, Math.round(L / (0.17 * s))), ry = Math.atan2(a[2] - b[2], b[0] - a[0]), k = still[band((a[2] + b[2]) / 2)], f = (t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t) - sag * 4 * t * (1 - t), lerp(a[2], b[2], t)], flat = Math.hypot(b[0] - a[0], b[2] - a[2]);
    for (let i = 0; i < n; i++) { const p = f((i + 0.5) / n), q = f(i / n), r = f((i + 1) / n), rz = Math.atan2(r[1] - q[1], Math.max(1e-4, flat / n)); k.at(p[0], p[1], p[2], ry).box(0.23 * s, i % 2 ? 0.05 * s : 0.13 * s, i % 2 ? 0.13 * s : 0.05 * s, 0, 0, 0, i % 2 ? c : c2, 0, 0, rz); }
  }

  // ───────── 깃발 ─────────
  function cloth(x, h, z, o = {}) { // 늘어진 천. (x, h, z)는 위쪽 가운데. mark: plain fire claw snow moon eye ring bars
    const { w = 1, l = 1.6, ry = 0, c = '#8a2f24', c2 = '#e8c070', mark = 'plain', ny = 6, nx = 2, free = 1 } = o, m = MARK[mark] || 0, u0 = (m % 4) / 4, v0 = 1 - Math.floor(m / 4) / 2, P = [], f = bags.flag.at(x, h, z, ry).mark(c2);
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const u = i / nx, v = j / ny; P.push([(u - 0.5) * w, -v * l, 0, u0 + 0.004 + u * 0.242, v0 - 0.004 - v * 0.492, free * Math.pow(v, 1.3)]); }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; f.quad(P[a], P[a + nx + 1], P[a + nx + 2], P[a + 1], c, SIDE[0]); }
  }
  function flag(x, z, o = {}) { // 깃대에 건 깃발. h 깃대 키, w와 l 천의 폭과 길이
    const { h = 4, w = 1.05, l = 1.7, ry = rr(-0.15, 0.15), wood = WOOD, tip = '#d9a94e' } = o, k = fit(x, z, h, 0.6); if (!k) return false; const H = h * k, g = y(x, z), q = w * k; at(x, z, ry).cyl(0.17, 0.14, 0.22, 0, 0, 0, STONE, 7).cyl(0.06, 0.045, H, 0, 0, 0, wood, 6).beam([[-q * 0.58, H - 0.24, 0], [q * 0.58, H - 0.24, 0]], 0.03, 0.03, wood).cyl(0.08, 0, 0.3, 0, H, 0, tip, 6);
    cloth(x + Math.sin(ry) * 0.06, g + H - 0.26, z + Math.cos(ry) * 0.06, { ...o, w: q, l: l * k, ry }); round(x, z, 0.12); return true;
  }

  // ───────── 야영지 ─────────
  function tent(x, z, o = {}) { // 세모 천막. w 너비, l 길이, h 키. ry 0이면 입구가 남쪽
    const { w = 3.2, l = 3.6, h = 2.5, ry = 0, c = '#8a4a36', c2 = '#b59a6e', wood = WOOD } = o, k = fit(x, z, h, 0.6); if (!k) return false; const b = at(x, z, ry, k), cutAt = (t) => { const v = (t - 0.5) * l, p = h - 0.16 * Math.sin(Math.PI * t); return [[-w / 2, 0, v], [-w * 0.22, p * 0.52, v], [0, p, v], [w * 0.22, p * 0.52, v], [w / 2, 0, v]]; };
    for (let i = 0; i < 4; i++) { const A = cutAt(i / 4), C = cutAt((i + 1) / 4); for (let j = 0; j < 4; j++) b.quad(A[j], C[j], C[j + 1], A[j + 1], i % 2 ? c : c2, [j < 2 ? -1 : 1, 0.5, 0], j === 1 || j === 2 ? 1.06 : 0.95); }
    for (const s of [0, 1]) { const A = cutAt(s), f = [0, 0, s ? 1 : -1], m = [0, 0, A[0][2]]; for (let j = 0; j < 4; j++) b.tri(m, A[j], A[j + 1], c, f, 0.78); const v = A[0][2] + (s ? 0.02 : -0.02); if (s) b.tri([-w * 0.17, 0, v], [w * 0.17, 0, v], [0, h * 0.62, v], '#241812', f); for (const d of [-1, 1]) b.beam([[d * (w / 2 + 0.08), 0, v], [-d * 0.2, h + 0.34, v]], 0.04, 0.04, wood); } solid(x, z, w * k, l * k, ry); return true;
  }
  function bigTent(x, z, o = {}) { // 우두머리의 둥근 천막. r 반지름, h 키. 입구 위에 휘장과 뾰족 기둥
    const { r = 3.2, h = 4.2, ry = 0, c = '#7c2f26', c2 = '#c9a468', trim = '#d9a94e', mark = null, wood = WOOD, n = 12, glow: warm = '#ffa24c' } = o; if (tall(x, z) < h) return false; const b = at(x, z, ry), H = h * 0.46, p = (i, q, t) => { const a = ((i + 0.5) / n) * TAU; return [Math.sin(a) * q, t, Math.cos(a) * q]; };
    for (let i = 0; i < n; i++) { const j = i + 1, m = i % 2 ? c : c2, door = i === n - 1; if (!door) b.quad(p(i, r, 0), p(j, r, 0), p(j, r * 0.97, H), p(i, r * 0.97, H), m, null, 0.92); b.quad(p(i, r * 1.12, H - 0.16), p(j, r * 1.12, H - 0.16), p(j, r * 0.5, h * 0.8), p(i, r * 0.5, h * 0.8), m, null, 1).quad(p(i, r * 0.5, h * 0.8), p(j, r * 0.5, h * 0.8), p(j, 0.12, h), p(i, 0.12, h), m, null, 1.08).tri(p(i, r * 1.12, H - 0.14), p(i + 0.5, r * 1.13, H - 0.5), p(j, r * 1.12, H - 0.14), trim, null, 0.9); }
    const e = hotAt(x, z, ry), D = p(n - 1, r * 0.96, 0), E = p(n, r * 0.96, 0); e.quad(D, E, [E[0], H, E[2]], [D[0], H, D[2]], '#7a3a18', SIDE[0]); for (const d of [-1, 1]) b.quad([d * r * 0.27, 0, r * 0.99], [d * r * 0.12, 0, r * 1.08], [d * r * 0.03, H, r * 1.0], [d * r * 0.27, H, r * 0.98], c, SIDE[0], 0.8).cyl(0.09, 0.07, H + 0.7, d * r * 0.31, 0, r * 1.06, wood, 6).cyl(0.07, 0, 0.36, d * r * 0.31, H + 0.7, r * 1.06, trim, 5);
    b.beam([[-r * 0.4, H + 0.28, r * 1.06], [r * 0.4, H + 0.28, r * 1.06]], 0.07, 0.07, wood).cyl(0.07, 0.05, 1, 0, h - 0.1, 0, wood, 6).cyl(0.13, 0, 0.4, 0, h + 0.86, 0, trim, 6); for (let i = 0; i < n; i += 2) { const q = p(i, r * 1.12, H - 0.2), s = p(i, r * 1.5, 0); b.beam([q, s], 0.015, 0.015, ROPE); }
    if (mark) { const [u, v] = loc(x, z, ry, 0, r * 1.1); cloth(u, y(x, z) + H + 0.24, v, { w: r * 0.5, l: 0.8, ry, c, c2: trim, mark, ny: 3 }); } const [u, v] = loc(x, z, ry, 0, r * 1.3); shine(u, v, 2.6, warm, 0.34); lamp(u, y(u, v) + 1.4, v, 1, false, null); round(x, z, r * 1.02); return true;
  }
  function crate(x, z, o = {}) { // 궤짝. s 한 변, n 쌓은 수(1~4)
    const { s = 0.8, n = 1, ry = rr(-0.4, 0.4), c = '#8d6642', c2 = WOOD } = o, b = at(x, z, ry), one = (u, h, v, q, a) => b.box(q, q, q, u, h + q / 2, v, c, a).box(q + 0.04, 0.08, q + 0.04, u, h + q * 0.16, v, c2, a).box(q + 0.04, 0.08, q + 0.04, u, h + q * 0.86, v, c2, a); one(0, 0, 0, s, 0); if (n > 1) one(s * 1.06, 0, s * 0.12, s * 0.86, 0.2); if (n > 2) one(s * 0.42, n > 2 ? s : 0, 0, s * 0.8, -0.3); if (n > 3) one(s * 0.4, 0, s * 0.98, s * 0.66, 0.5);
    if (n > 1) { const [u, v] = loc(x, z, ry, s * 0.5, n > 3 ? s * 0.3 : 0); solid(u, v, s * 2, n > 3 ? s * 1.8 : s * 1.1, ry); } else round(x, z, s * 0.6);
  }
  const barrel = (x, z, o = {}) => { const { s = 1, c = '#8d6642', c2 = '#84603f' } = o; at(x, z, 0, s).cyl(0.3, 0.36, 0.42, 0, 0, 0, c2, 9, 0, 0, 0, 1, false).cyl(0.36, 0.3, 0.42, 0, 0.42, 0, c, 9).cyl(0.375, 0.375, 0.06, 0, 0.36, 0, IRON, 9); round(x, z, 0.36 * s); }; // 나무통. 키 0.84
  const jugs = (x, z, o = {}) => { const { n = 3, s = 1.3 } = o; for (let i = 0; i < n; i++) { const a = i * 2.2 + 0.4, q = i ? 0.42 * s * (0.8 + i * 0.12) : 0, k = s * rr(0.75, 1.1), u = x + Math.sin(a) * q, v = z + Math.cos(a) * q; lathe(at(u, v, a, k), JAR, 8); round(u, v, 0.28 * k); } }; // 술독 무더기(안 깨져요)
  const sacks = (x, z, o = {}) => { const { n = 4, s = 1, c = '#c2ac7a', c2 = '#a8925e', ry = rr(0, 3) } = o, b = at(x, z, ry, s); for (let i = 0; i < n; i++) b.blob((i % 3) * 0.5 - 0.5 + (i > 2 ? 0.25 : 0), i > 2 ? 0.5 : 0.2, rr(-0.1, 0.1), 0.34, 0.25, 0.3, i % 2 ? c : c2, 21 + i, i ? 0 : 1); solid(x, z, 1.5 * s, 0.6 * s, ry); }; // 곡식 자루
  function rack(x, z, o = {}) { // 무기 거치대. 너비 2. kind: 'spear' 'sword'
    const { ry = 0, kind = 'spear', wood = WOOD, steel = '#8d949a', n = 5, s = 1 } = o, b = at(x, z, ry, s); for (const d of [-1, 1]) b.box(0.1, 1.2, 0.1, d * 0.9, 0.6, 0, wood).box(0.12, 0.08, 0.6, d * 0.9, 0.05, 0, wood); b.box(1.9, 0.08, 0.08, 0, 1.1, 0, WOOD2).box(1.9, 0.08, 0.08, 0, 0.45, 0, WOOD2);
    for (let i = 0; i < n; i++) { const u = -0.66 + (i * 1.32) / Math.max(1, n - 1); if (kind === 'sword') b.box(0.075, 0.86, 0.03, u, 0.66, 0.1, steel, 0, -0.12, rr(-0.05, 0.05)).box(0.2, 0.04, 0.06, u, 1.1, 0.04, '#8a7040').cyl(0.022, 0.02, 0.22, u, 1.1, 0.04, '#4a3428', 5); else b.cyl(0.025, 0.02, 2.2, u, 0, 0.16, STRAW, 5, -0.12, rr(-0.05, 0.05)).cyl(0.055, 0, 0.3, u, 2.16, -0.1, steel, 4); } solid(x, z, 1.9 * s, 0.4 * s, ry);
  }
  function dummy(x, z, o = {}) { // 허수아비. 키 1.95
    const { ry = 0, s = 1, c = STRAW, hat = '#8f7446', mark: m = '#b23f2c' } = o, b = at(x, z, ry, s); b.cyl(0.06, 0.05, 1.7, 0, 0, 0, WOOD, 6).beam([[-0.64, 1.24, 0], [0.64, 1.24, 0]], 0.045, 0.045, WOOD2).cyl(0.2, 0.27, 0.66, 0, 0.7, 0, c, 8).cyl(0.28, 0.28, 0.05, 0, 0.86, 0, ROPE, 8).cyl(0.275, 0.275, 0.05, 0, 1.12, 0, ROPE, 8).blob(0, 1.56, 0, 0.18, 0.2, 0.18, '#c2a66e', 71, 1, 0, 0.12).cyl(0.4, 0.03, 0.22, 0, 1.68, 0, hat, 9);
    for (const d of [-1, 1]) b.cyl(0.09, 0.05, 0.34, d * 0.34, 1.24, 0, c, 6, 0, -d * Math.PI / 2); b.cyl(0.15, 0.15, 0.02, 0, 1.0, 0.24, m, 10, Math.PI / 2).cyl(0.085, 0.085, 0.024, 0, 1.0, 0.242, '#efe4c8', 10, Math.PI / 2).cyl(0.035, 0.035, 0.028, 0, 1.0, 0.244, m, 8, Math.PI / 2); round(x, z, 0.24 * s);
  }
  function drum(x, z, o = {}) { // 받침에 세운 큰북. 키 2.2, 너비 1.9
    const { ry = 0, s = 1, c = RED, skin: hide = '#e2cda0', ring = '#7c2f22' } = o, b = at(x, z, ry, s); for (const d of [-1, 1]) b.beam([[d * 0.95, 0, 0.34], [d * 0.62, 1.05, 0]], 0.06, 0.06, WOOD).beam([[d * 0.95, 0, -0.34], [d * 0.62, 1.05, 0]], 0.06, 0.06, WOOD); b.box(1.7, 0.1, 0.1, 0, 0.62, 0, WOOD).cyl(0.72, 0.82, 0.36, 0, 1.45, -0.36, c, 14, Math.PI / 2).cyl(0.82, 0.72, 0.36, 0, 1.45, 0, c, 14, Math.PI / 2);
    b.cyl(0.74, 0.74, 0.03, 0, 1.45, 0.36, ring, 14, Math.PI / 2).cyl(0.66, 0.66, 0.03, 0, 1.45, 0.37, hide, 14, Math.PI / 2).cyl(0.2, 0.2, 0.03, 0, 1.45, 0.38, ring, 10, Math.PI / 2); for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; b.box(0.05, 0.05, 0.05, Math.sin(a) * 0.79, 1.45 + Math.cos(a) * 0.79, 0.2, '#c99a45'); } round(x, z, 0.95 * s);
  }
  function cart(x, z, o = {}) { // 짐수레. 너비 1.9, 길이 3.6(끌채까지). load: 'sacks' 'crates' 'hay' ''
    const { ry = 0, s = 1, load = 'crates', c = WOOD2 } = o, b = at(x, z, ry, s); b.box(1.3, 0.1, 2.3, 0, 0.74, 0, c); for (const d of [-1, 1]) { b.box(0.06, 0.32, 2.3, d * 0.64, 0.94, 0, WOOD).box(0.07, 0.07, 1.7, d * 0.5, 0.7, 1.8, WOOD, 0, 0.14).cyl(0.56, 0.56, 0.1, d > 0 ? 0.84 : -0.74, 0.56, -0.1, WOOD, 11, 0, Math.PI / 2).cyl(0.13, 0.13, 0.16, d > 0 ? 0.88 : -0.72, 0.56, -0.1, STRAW, 7, 0, Math.PI / 2); for (let i = 0; i < 3; i++) b.box(0.02, 0.98, 0.07, d * 0.85, 0.56, -0.1, STRAW, 0, (i * Math.PI) / 3); }
    if (load === 'sacks') b.blob(-0.22, 1.08, -0.62, 0.42, 0.3, 0.36, '#c2ac7a', 21).blob(0.32, 1.06, -0.2, 0.36, 0.28, 0.4, '#b39c6a', 22).blob(-0.18, 1.42, -0.4, 0.36, 0.24, 0.32, '#cbb685', 23).cyl(0.26, 0.24, 0.6, -0.22, 0.79, 0.55, WOOD2, 8);
    else if (load === 'crates') b.box(0.62, 0.58, 0.7, -0.28, 1.08, -0.6, '#8d6642', 0.08).box(0.66, 0.07, 0.74, -0.28, 1.3, -0.6, WOOD, 0.08).box(0.5, 0.5, 0.6, 0.34, 1.04, -0.35, '#a0743f', -0.1).box(0.72, 0.46, 0.6, 0.02, 1.02, 0.5, '#7a5236', 0.12).box(0.76, 0.07, 0.64, 0.02, 1.2, 0.5, IRON, 0.12).box(0.44, 0.4, 0.44, -0.2, 1.57, -0.55, '#9a6b45', 0.4); else if (load === 'hay') b.blob(0, 1.15, -0.1, 0.7, 0.5, 1.05, '#c9a856', 24, 1, 0, 0.2);
    const [u, v] = loc(x, z, ry, 0, 0.35 * s); solid(u, v, 1.8 * s, 3.1 * s, ry);
  }
  function stall(x, z, o = {}) { // 장터 좌판. 너비 2.5, 차양 키 2.3. goods: 'fruit' 'cloth' 'pot' 'blade'
    const { ry = 0, c = '#b8432f', c2 = '#eadfc4', goods = 'fruit' } = o, b = at(x, z, ry), roofed = tall(x, z) > 2.2; b.box(2.4, 0.08, 1.05, 0, 0.8, 0, WOOD2).box(2.3, 0.62, 0.05, 0, 0.45, 0.46, '#8d6240'); for (const d of [-1, 1]) b.box(0.08, 0.78, 0.08, d * 1.1, 0.39, -0.44, WOOD).box(0.08, 0.78, 0.08, d * 1.1, 0.39, 0.44, WOOD); for (let i = 0; i < 6; i++) b.box(0.4, 0.2, 0.03, -1 + i * 0.4, 0.7, 0.5, i % 2 ? c : c2);
    if (roofed) { for (const d of [-1, 1]) b.cyl(0.045, 0.04, 2.3, d * 1.2, 0, -0.55, WOOD, 5).cyl(0.045, 0.04, 1.95, d * 1.2, 0, 0.75, WOOD, 5); for (let i = 0; i < 6; i++) { const u = -1.32 + i * 0.44, m = i % 2 ? c : c2, w = 0.44; b.quad([u, 2.34, -0.7], [u + w, 2.34, -0.7], [u + w, 1.98, 0.95], [u, 1.98, 0.95], m, UP).tri([u, 1.98, 0.95], [u + w, 1.98, 0.95], [u + w / 2, 1.74, 0.99], m, SIDE[0], 0.9); } }
    if (goods === 'cloth') for (let i = 0; i < 6; i++) b.cyl(0.09, 0.09, 0.8, -0.95 + i * 0.36, 0.93, 0.35, ['#3f6fa0', '#c0674e', '#e6d8bd', '#6f8f5a', '#a34a7a', '#d9a94e'][i], 7, -Math.PI / 2); else if (goods === 'pot') for (let i = 0; i < 6; i++) b.cyl(0.1, 0.14, 0.18 + 0.08 * (i % 3), -0.92 + i * 0.36, 0.84, i % 2 ? 0.2 : -0.16, ['#7d9a9c', '#9a6040', '#dfe4dc'][i % 3], 8); else if (goods === 'blade') for (let i = 0; i < 7; i++) b.box(0.07, 0.025, 0.72, -0.9 + i * 0.3, 0.86, -0.02, '#aab2bc', 0.06).box(0.08, 0.04, 0.2, -0.9 + i * 0.3, 0.86, 0.38, '#5a3426', 0.06);
    else for (let i = 0; i < 4; i++) { const u = -0.84 + i * 0.56, m = ['#d8562c', '#e0b03a', '#8a3a5a', '#7fa04a'][i]; b.box(0.5, 0.1, 0.7, u, 0.89, 0, '#a07a52'); for (let j = 0; j < 5; j++) b.blob(u + ((j % 3) - 1) * 0.14, 0.99, (j > 2 ? 0.14 : -0.12), 0.09, 0.09, 0.09, m, j, 0); } solid(x, z, 2.5, 1.1, ry);
  }
  function cauldron(x, z, o = {}) { // 돌 아궁이에 건 가마솥. 키 1.1, 너비 1.5
    const { s = 1, c = '#37353a', soup = '#c98f4a', fire = true } = o, b = at(x, z, 0, s), g = y(x, z); for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + 0.35; b.box(0.42, 0.5, 0.24, Math.sin(a) * 0.66, 0.25, Math.cos(a) * 0.66, i % 2 ? '#7c766a' : '#8f8878', a); } lathe(b, [[0.3, 0.42, c], [0.6, 0.6, c], [0.7, 0.84, c], [0.76, 0.98, '#4a484e'], [0.7, 1, '#4a484e'], [0.66, 0.92, soup], [0, 0.93, soup]], 12);
    if (fire) { hotAt(x, z, 0, s).box(0.4, 0.22, 0.05, 0, 0.16, 0.74, '#ff8a30'); shine(x, z + 0.9 * s, 1.8 * s, '#ff8a3a', 0.4); lamp(x, g + 0.5, z + 1.1 * s, 0.8, true); } smoke(x, g + 1.05 * s, z, 5, 0.8 * s, 0.24); round(x, z, 0.82 * s);
  }
  const hay = (x, z, o = {}) => { const { s = 1, c = '#c9a856' } = o; at(x, z, rr(0, 3), s).cyl(0.72, 0.6, 0.7, 0, 0, 0, c, 9).cyl(0.62, 0.05, 0.75, 0, 0.7, 0, '#b8974a', 9).cyl(0.74, 0.74, 0.07, 0, 0.4, 0, ROPE, 9); round(x, z, 0.7 * s); }; // 볏가리. 키 1.45
  const logs = (x, z, o = {}) => { const { ry = 0, s = 1, n = 3, l = 1.8, c = '#84603f' } = o, b = at(x, z, ry, s); for (let j = 0; j < n; j++) for (let i = 0; i < n - j; i++) b.cyl(0.17, 0.17, l, -l / 2, 0.17 + j * 0.3, (i - (n - j - 1) / 2) * 0.35, (i + j) % 2 ? c : '#926c48', 7, 0, -Math.PI / 2); solid(x, z, l * s, n * 0.36 * s, ry); }; // 쌓은 통나무

  // ───────── 벽과 집 ─────────
  function tower(x, z, o = {}) { // 망루. 키 6.2, 바닥 너비 2. 북쪽이나 옆에
    const { ry = 0, c = '#8d7547', c2 = '#a88d5a', wood = WOOD, light = 1 } = o; if (tall(x, z) < 4.6) return false; const b = at(x, z, ry), g = y(x, z); for (const u of [-1, 1]) for (const v of [-1, 1]) b.beam([[u * 0.95, 0, v * 0.95], [u * 0.72, 3.35, v * 0.72]], 0.085, 0.085, wood);
    for (const h of [0.9, 2.1]) { const r = 0.95 - h * 0.068; for (const s of [-1, 1]) b.box(r * 2, 0.07, 0.06, 0, h, s * r, WOOD2).box(0.06, 0.07, r * 2, s * r, h, 0, WOOD2); } b.beam([[-0.9, 0.9, 0.9], [0.8, 2.1, 0.82]], 0.03, 0.035, WOOD2).beam([[0.9, 0.9, 0.9], [-0.8, 2.1, 0.82]], 0.03, 0.035, WOOD2).box(2.1, 0.12, 2.1, 0, 3.4, 0, WOOD2);
    for (const s of [-1, 1]) { b.box(2.1, 0.07, 0.07, 0, 4.12, s, wood).box(0.07, 0.07, 2.1, s, 4.12, 0, wood).box(2.06, 0.42, 0.04, 0, 3.72, s, '#a08256').box(0.04, 0.42, 2.06, s, 3.72, 0, '#a08256'); for (const u of [-1, 1]) b.box(0.1, 1.75, 0.1, s * 0.98, 4.3, u * 0.98, wood); }
    roof(b, { y: 5.1, ex: 1.5, ez: 1.5, rx: 0, rise: 1.05, lift: 0.12, c, c2, c3: '#7a6440', step: 0.3, nv: 3 }); for (let i = 0; i < 8; i++) b.box(0.5, 0.05, 0.05, 0, 0.35 + i * 0.4, 1.06 - i * 0.032, STRAW); if (light) { const [u, v] = loc(x, z, ry, 0, 0.7); lantern(u, g + 5, v, { light: 1, c: o.lamp || null }); } round(x, z, 1.15); return true;
  }
  function palisade(pts, o = {}) { // 끝을 깎은 통나무 목책. pts [x, z, x, z, ...]. h 키(남쪽에서는 저절로 낮아져요)
    const { h = 2.5, c = ['#84603f', '#75553a', '#926c48'], tip = '#b08a5c' } = o; along(pts, 0.4, (x, z) => { const k = Math.max(0.8, Math.min(h * rr(0.9, 1.1), tall(x, z) * 0.95)), r = rr(0.165, 0.2), u = rr(-0.03, 0.03), v = rr(-0.03, 0.03), b = at(x + rr(-0.03, 0.03), z + rr(-0.03, 0.03)); b.cyl(r, r * 0.94, k, 0, 0, 0, pick(c), 5, u, v, 0, 1, false).cyl(r * 0.94, 0, 0.42, -v * k, k - 0.01, u * k, tip, 5, 0, 0, 0, 1, false); });
    for (let i = 0; i + 3 < pts.length; i += 2) { const [x0, z0, x1, z1] = pts.slice(i, i + 4), L = Math.hypot(x1 - x0, z1 - z0), nx = (-(z1 - z0) / L) * 0.2, nz = ((x1 - x0) / L) * 0.2, s = nz > 0 || (nz === 0 && nx * x0 < 0) ? 1 : -1, k = still[band((z0 + z1) / 2)].at(0, 0, 0); for (const t of [0.34, 0.74]) k.beam([0, 0.5, 1].map((q) => { const px = lerp(x0, x1, q), pz = lerp(z0, z1, q); return [px + nx * s, y(px, pz) + Math.min(h, tall(px, pz) * 0.95) * t, pz + nz * s]; }), 0.035, 0.045, ROPE); bar(x0, z0, x1, z1, 0.2); }
  }
  function fence(pts, o = {}) { // 나무 울타리. 키 1쯤
    const { h = 1, c = WOOD, c2 = WOOD2, gap = 1.5, rails = 2 } = o; let old = null; along(pts, gap, (x, z) => { const g = y(x, z); at(x, z).cyl(0.075, 0.055, h * rr(1, 1.15), 0, 0, 0, c, 6, rr(-0.05, 0.05), rr(-0.05, 0.05)); if (old) for (let j = 0; j < rails; j++) { const t = (h * (j + 0.8)) / rails - 0.1; still[band(z)].at(0, 0, 0).beam([[old[0], old[1] + t, old[2]], [(old[0] + x) / 2, (old[1] + g) / 2 + t + rr(-0.03, 0.03), (old[2] + z) / 2], [x, g + t, z]], 0.028, 0.035, c2); } old = [x, g, z]; }); for (let i = 0; i + 3 < pts.length; i += 2) bar(pts[i], pts[i + 1], pts[i + 2], pts[i + 3], 0.08);
  }
  function rail(pts, o = {}) { // 난간. 기둥과 가로대. 키 0.9
    const { h = 0.9, c = RED, c2 = null, cap = '#c99a45', gap = 1.3, w = 0.055, solid: wall = true } = o; let old = null; along(pts, gap, (x, z) => { const g = y(x, z); at(x, z).box(w * 2, h, w * 2, 0, h / 2, 0, c).box(w * 2.8, 0.07, w * 2.8, 0, h + 0.03, 0, cap); if (old) { const k = still[band(z)].at(0, 0, 0); k.beam([[old[0], old[1] + h * 0.9, old[2]], [x, g + h * 0.9, z]], w, w * 0.8, c2 || c, 1.05).beam([[old[0], old[1] + h * 0.45, old[2]], [x, g + h * 0.45, z]], w * 0.55, w * 0.55, c2 || c); } old = [x, g, z]; }); if (wall) for (let i = 0; i + 3 < pts.length; i += 2) bar(pts[i], pts[i + 1], pts[i + 2], pts[i + 3], 0.08);
  }
  function wall(pts, o = {}) { // 담과 벽. kind: 'tile' 기와 얹은 담, 'stone' 돌벽, 'hall' 기둥 선 전각 벽, 'ice' 얼음벽. h 키(남쪽에서는 낮은 턱이 돼요)
    const { kind = 'tile', h = kind === 'tile' ? 1.5 : 3.4, t = kind === 'tile' ? 0.4 : 0.5, c = { tile: '#a39a85', stone: '#847d70', hall: '#4a3630', ice: '#8fc4e0' }[kind], c2 = { tile: '#978e79', stone: '#6e685d', hall: '#2c2220', ice: '#c4e6f6' }[kind], trim = { tile: TILE2, stone: '#9a9282', hall: '#a8803c', ice: '#eaf8ff' }[kind], cap = TILE } = o;
    for (let i = 0; i + 3 < pts.length; i += 2) {
      const [x0, z0, x1, z1] = pts.slice(i, i + 4), L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 1.7)), w = L / n, ry = Math.atan2(z0 - z1, x1 - x0); bar(x0, z0, x1, z1, t / 2);
      for (let k = 0; k < n; k++) {
        const q = (k + 0.5) / n, x = lerp(x0, x1, q), z = lerp(z0, z1, q), room = tall(x, z) * 0.95, low_ = room < h, H = low_ ? Math.max(0.55, Math.min(h, room)) : h, b = (kind === 'ice' ? iceAt : at)(x, z, ry, 1, -0.05);
        if (kind === 'ice') { const e = H * rr(0.88, 1.1); b.box(w + 0.04, e, t, 0, e / 2, 0, k % 2 ? c : c2, 0, 0, 0, rr(0.85, 1.05)).box(w * rr(0.3, 0.6), e * rr(0.3, 0.6), t + 0.16, rr(-0.4, 0.4), e * rr(0.2, 0.4), 0, trim, 0, 0, rr(-0.05, 0.05), 0.9); if (!low_ && R() < 0.7) b.cyl(0.26, 0, rr(0.5, 1.1), rr(-0.4, 0.4), e - 0.05, 0, trim, 5, 0, rr(-0.15, 0.15)); continue; }
        b.box(w + 0.02, H, t, 0, H / 2, 0, k % 2 ? c : c2);
        if (kind === 'hall') { b.box(w + 0.02, 0.3, t + 0.12, 0, 0.15, 0, c2); if (!low_) b.box(0.3, H, t + 0.2, -w / 2, H / 2, 0, c2).box(0.36, 0.16, t + 0.28, -w / 2, H - 0.4, 0, trim).box(w + 0.02, 0.2, t + 0.16, 0, H - 0.1, 0, c2).box(w - 0.6, 0.05, t + 0.06, 0, H * 0.32, 0, trim).box(w - 0.6, 0.05, t + 0.06, 0, H * 0.78, 0, trim); else b.box(w + 0.02, 0.1, t + 0.14, 0, H + 0.03, 0, trim); continue; }
        for (let j = 0; j < (H > 2 ? 6 : 3); j++) b.box(rr(0.28, 0.55), rr(0.16, 0.26), t + 0.06, rr(-0.55, 0.55), 0.18 + (j * (H - 0.3)) / (H > 2 ? 6 : 3), 0, j % 2 ? STONE : kind === 'tile' ? STONE2 : trim);
        if (kind === 'tile') { for (const s of [-1, 1]) { b.quad([-w / 2 - 0.01, H + 0.24, 0], [w / 2 + 0.01, H + 0.24, 0], [w / 2 + 0.01, H, s * 0.36], [-w / 2 - 0.01, H, s * 0.36], cap, UP); for (const u of [-0.56, 0, 0.56]) b.beam([[u, H + 0.26, 0], [u, H + 0.025, s * 0.37]], 0.04, 0.03, trim); } b.box(w + 0.02, 0.09, 0.12, 0, H + 0.28, 0, TILE3); } else b.box(w + 0.02, 0.14, t + 0.14, 0, H + 0.05, 0, trim);
      }
    }
  }
  function hall(x, z, o = {}) { // 기와집 한 채. 걷는 땅 밖 북쪽이나 옆에. w 너비, d 깊이, h 벽 키. ry 0이면 문이 남쪽
    const { w = 7, d = 4.4, h = 2.7, ry = 0, c = TILE, c2 = TILE2, c3 = TILE3, plaster = WALL, wood = WOOD, post = RED, rise = 1.3, base = STONE, light = true } = o; if (tall(x, z) < h + 1) return false; const b = at(x, z, ry), g = y(x, z), n = Math.max(2, Math.round(w / 1.75)), q = w / n;
    b.box(w + 1.2, 0.5, d + 1.7, 0, 0.1, 0.25, base).box(w + 1.34, 0.08, d + 1.84, 0, 0.34, 0.25, STONE2).box(1.8, 0.2, 0.5, 0, 0.1, d / 2 + 1.35, base).box(w, h, d, 0, 0.38 + h / 2, 0, plaster).box(w + 0.05, 0.6, d + 0.05, 0, 0.68, 0, WOOD2).box(w + 0.08, 0.16, d + 0.08, 0, 0.3 + h, 0, wood);
    for (let i = 0; i <= n; i++) { b.box(0.16, h, 0.08, -w / 2 + i * q, 0.38 + h / 2, d / 2 + 0.03, wood); if (i === 0 || i === n || n < 4 || i % 2) b.cyl(0.13, 0.11, h - 0.05, -w / 2 - 0.1 + (i * (w + 0.2)) / n, 0.38, d / 2 + 0.85, post, 7); } for (const s of [-1, 1]) for (const v of [-0.5, 0, 0.5]) b.box(0.08, h, 0.16, s * (w / 2 + 0.03), 0.38 + h / 2, v * d, wood); b.box(w + 0.6, 0.16, 0.15, 0, 0.36 + h, d / 2 + 0.85, wood);
    roof(b, { y: 0.45 + h, z: 0.3, ex: w / 2 + 0.95, ez: d / 2 + 1.25, rx: Math.max(0.6, w / 2 - 1), rise, lift: 0.42, step: 0.5, nv: 3, c, c2, c3 }); const e = bags.pane.at(x, g, z, ry), door = Math.floor(n / 2);
    for (let i = 0; i < n; i++) { const u = -w / 2 + (i + 0.5) * q, dr = i === door, ww = dr ? q * 0.84 : q * 0.72, y0 = dr ? 0.42 : 1.15, y1 = dr ? 2.35 : 2.25, uv = dr ? DOOR : i % 3 === 1 ? GUEST : PANE, v = d / 2 + 0.05, k = light ? '#ffffff' : '#4a4038'; e.quad([u - ww / 2, y0, v, uv[0], 0], [u + ww / 2, y0, v, uv[1], 0], [u + ww / 2, y1, v, uv[1], 1], [u - ww / 2, y1, v, uv[0], 1], k, SIDE[0]); if (light && i % 2 === 0) { const [a, f] = loc(x, z, ry, u, d / 2 + 0.3); halo(a, g + 1.7, f, 1.4, '#ffb35c', 0.24); } }
    if (light) { const [a, f] = loc(x, z, ry, 0, d / 2 + 2); shine(a, f, 2.8, '#ffa850', 0.26); lamp(a, g + 1.7, f, 0.9, false); } solid(x, z, w + 1.2, d + 1.7, ry); return true;
  }
  function gate(x, z, o = {}) { // 두 기둥과 가로대의 문. w 사이 너비, h 키. 기둥만 막혀요. roofed면 작은 기와지붕
    const { w = 5.4, h = 3.6, ry = 0, c = WOOD, c2 = WOOD2, foot = STONE, trim = '#c99a45', roofed = false, tile = TILE } = o, b = at(x, z, ry); for (const d of [-1, 1]) { b.cyl(0.38, 0.3, 0.84, (d * w) / 2, -0.5, 0, foot, 8).cyl(0.21, 0.18, h, (d * w) / 2, 0.1, 0, c, 8).box(0.7, 0.14, 0.26, (d * w) / 2, h - 0.34, 0, c2).box(0.46, 0.08, 0.46, (d * w) / 2, h * 0.62, 0, trim); const [u, v] = loc(x, z, ry, (d * w) / 2, 0); round(u, v, 0.26); }
    b.box(w + 1.1, 0.26, 0.28, 0, h - 0.1, 0, c).box(w + 0.3, 0.14, 0.18, 0, h - 0.55, 0, c2); if (roofed) roof(b, { y: h + 0.05, ex: w / 2 + 0.95, ez: 0.95, rx: w / 2 + 0.3, rise: 0.62, lift: 0.3, step: 0.4, nv: 3, c: tile });
  }
  function pavilion(x, z, o = {}) { // 사방이 트인 정자. 네 기둥에 끝이 들린 지붕. w 한 변, h 기둥 키. 걷는 땅 밖 북쪽이나 옆에. ry 0이면 계단이 남쪽
    const { w = 4, h = 2.6, ry = 0, c = RED, c2 = TILE, c3 = TILE2, c4 = TILE3, base = STONE, light = 1, lamp: glowC = null } = o; if (tall(x, z) < h + 1.4) return false; const b = at(x, z, ry), g = y(x, z), q = w / 2;
    b.box(w + 1, 0.5, w + 1, 0, 0.1, 0, base).box(w + 1.12, 0.08, w + 1.12, 0, 0.35, 0, STONE2).box(1.6, 0.22, 0.5, 0, 0.11, q + 0.72, STONE2).cyl(0.42, 0.42, 0.07, 0, 0.98, 0, WOOD2, 10).cyl(0.1, 0.14, 0.6, 0, 0.39, 0, WOOD, 7); // 바닥과 계단, 가운데 작은 상
    for (const u of [-1, 1]) for (const v of [-1, 1]) b.cyl(0.24, 0.2, 0.16, u * q, 0.39, v * q, base, 8).cyl(0.14, 0.125, h, u * q, 0.39, v * q, c, 8); for (const s of [-1, 1]) { b.box(w + 0.5, 0.17, 0.15, 0, 0.36 + h, s * q, c).box(0.15, 0.17, w + 0.5, s * q, 0.36 + h, 0, c).box(w, 0.1, 0.08, 0, h - 0.06, s * q, WOOD2).box(0.08, 0.1, w, s * q, h - 0.06, 0, WOOD2).box(0.07, 0.07, w, s * q, 1.06, 0, c).box(0.05, 0.05, w, s * q, 0.72, 0, c); for (let i = -1; i < 2; i++) b.box(0.05, 0.64, 0.05, s * q, 0.72, (i * w) / 4, c); }
    b.box(w, 0.07, 0.07, 0, 1.06, -q, c).box(w, 0.05, 0.05, 0, 0.72, -q, c); roof(b, { y: 0.44 + h, ex: q + 1.05, ez: q + 1.05, rx: 0, rise: 1.6, lift: 0.55, step: 0.42, nv: 4, c: c2, c2: c3, c3: c4 });
    for (let i = 0; i < 2; i++) { const [u, v] = loc(x, z, ry, i ? q + 0.7 : -q - 0.7, q + 0.7); lantern(u, g + h + 0.5, v, { c: glowC, light: i < light ? 1 : 0 }); } solid(x, z, w + 1, w + 1, ry); return true;
  }
  function column(x, z, o = {}) { // 큰 기둥. r 굵기, h 키. band 띠 빛깔, wrap 나선으로 감은 띠, mat 'ice'면 얼음, square면 네모
    const { r = 0.42, h = 4.4, c = RED, c2 = '#6e2a20', base = STONE, band: ring = '#c99a45', wrap = null, mat = '', square = false, n = 10, solid: wallOn = true } = o, b = (mat === 'ice' ? iceAt : at)(x, z, square ? (o.ry || 0) : R()), m = square ? 4 : n, q = square ? 1.3 : 1, a = square ? Math.PI / 4 : 0;
    b.cyl(r * 1.7 * q, r * 1.6 * q, 0.24, 0, 0, 0, base, m, 0, 0, a).cyl(r * 1.4 * q, r * 1.1 * q, 0.26, 0, 0.24, 0, base, m, 0, 0, a, 1.08).cyl(r * q, r * 0.94 * q, h - 0.9, 0, 0.5, 0, c, m, 0, 0, a, 1, false).cyl(r * 0.94 * q, r * 1.45 * q, 0.3, 0, h - 0.4, 0, c2, m, 0, 0, a).cyl(r * 1.5 * q, r * 1.5 * q, 0.14, 0, h - 0.1, 0, c2, m, 0, 0, a, 1.1);
    if (ring) for (const t of [0.72, h - 0.55]) b.cyl(r * 1.08 * q, r * 1.08 * q, 0.1, 0, t, 0, ring, m, 0, 0, a, 1, true); if (wrap) { const P = [], k = Math.max(8, Math.round(h * 5)); for (let i = 0; i <= k; i++) { const t = i / k, s = t * h * 1.7; P.push([Math.sin(s) * r * 1.12, 0.6 + t * (h - 1.2), Math.cos(s) * r * 1.12, 1 - 0.4 * Math.abs(t - 0.5)]); } b.beam(P, r * 0.24, r * 0.2, wrap); } if (wallOn) round(x, z, r * (square ? 1.15 : 1.05));
  }

  // ───────── 단, 계단, 다리 ─────────
  const tile = (P, s, up_ = UP) => { floors.push({ P, s, n: up_ }); }; // 바닥 재질로 까는 여러모꼴(꼭짓점은 위에서 볼 때 한 방향으로)
  function plate(x, z, o = {}) { // 올라서는 넓적한 돌 하나. r 반지름, h 땅에서의 높이. 징검돌, 둥근 단, 벼랑 끝 자리
    const { r = 2.6, h = 0.3, top = {}, c = '#8a8472', c2 = '#6c675b', n = 14, deep = 1.6, rough = 0.1, step = 'stepStone', lip = 0.1 } = o, s = skinOf({ g: 'slab', c: '#a09a8b', c2: '#8d8778', k: 0.3, ...top }), g = level(x, z) + h, a0 = rr(0, 1), P = [], Q = []; for (let i = 0; i < n; i++) { const a = a0 + (i / n) * TAU, k = r * (1 + rough * (R() * 2 - 1)); P.push([x + Math.sin(a) * k, g, z + Math.cos(a) * k]); Q.push([Math.sin(a) * k, Math.cos(a) * k]); } tile(P, s);
    const b = still[band(z)].at(x, g, z); b.ao = 0; for (let i = 0; i < n; i++) { const [u0, v0] = Q[i], [u1, v1] = Q[(i + 1) % n], m = i % 2 ? c : c2, k = 1 + lip; b.quad([u0 * k, -0.16, v0 * k], [u1 * k, -0.16, v1 * k], [u1, 0, v1], [u0, 0, v0], m, null, 1.1).quad([u0 * 0.86, -deep, v0 * 0.86], [u1 * 0.86, -deep, v1 * 0.86], [u1 * k, -0.16, v1 * k], [u0 * k, -0.16, v0 * k], m, null, 0.72); } b.ao = 0.28; decks.push({ sd: area({ rooms: [[x, z, r * (1 - rough * 0.6)]] }), y: () => g, step });
  }
  function rug(x, z, o = {}) { // 깔개와 비단길. 바닥에 납작하게 깔려요. w 동서, d 남북, trim 테두리 빛깔(null이면 없음), rim 테두리 폭
    const { w = 3, d = 4.4, ry = 0, c = '#7e3326', c2 = '#8c3d2c', trim = '#c79a54', rim: e = 0.2, g = 'cloth', k = 0.3, dy = 0.02 } = o, n = Math.max(1, Math.round(d / 1.6));
    const spread = (q, h, s) => { const a = w / 2 - q, b = d / 2 - q; for (let i = 0; i < n; i++) { const v0 = lerp(-b, b, i / n), v1 = lerp(-b, b, (i + 1) / n); tile([[-a, v0], [a, v0], [a, v1], [-a, v1]].map(([u, v]) => { const [px, pz] = loc(x, z, ry, u, v); return [px, y(px, pz) + h, pz]; }), s); } }; if (trim) spread(0, dy, skinOf({ c: trim, g, k })); spread(trim ? e : 0, dy + 0.012, skinOf({ c, c2, g, k }));
  }
  function dais(x, z, o = {}) { // 계단으로 둘러싸인 단. r이 있으면 둥글고, 없으면 w × d 네모(맨 아래 층의 크기). h 높이, n 층 수
    const { r = 0, w = 10, d = 8, h = 0.5, n = 3, tread = 0.42, ry = 0, top = {}, low: lower = null, c = '#8d8778', step = 'stepStone', m = 28 } = o, s0 = skinOf({ g: 'tile', c: '#a59f8d', c2: '#938d7c', k: 0.26, ...top }), s1 = lower ? skinOf({ g: 'tile', k: 0.2, ...lower }) : s0, g = level(x, z), b = still[band(z)], sdf = r ? area({ rooms: [[x, z, r]] }) : area({ rects: [[x, z, w, d, ry]] });
    for (let i = 0; i < n; i++) { const e = tread * i, t = (h * (i + 1)) / n, k = h / n + (i ? 0 : 0.5), P = []; if (r) { for (let j = 0; j < m; j++) { const a = (j / m) * TAU; P.push([x + Math.sin(a) * (r - e), g + t, z + Math.cos(a) * (r - e)]); } b.at(x, g, z).cyl(r - e, r - e, k, 0, t - k, 0, c, m, 0, 0, 0, 1, false); } else { const u = w / 2 - e, v = d / 2 - e; for (const [p, q] of [[-u, v], [u, v], [u, -v], [-u, -v]]) { const [px, pz] = loc(x, z, ry, p, q); P.push([px, g + t, pz]); } b.at(x, g, z, ry).box(u * 2, k, v * 2, 0, t - k / 2 - 0.004, 0, c); } tile(P, i === n - 1 ? s0 : s1); }
    decks.push({ sd: sdf, y: (u, v) => g + h * clamp((-sdf(u, v) + 0.1) / Math.max(0.05, tread * (n - 1) + 0.1), 0, 1), step });
  }
  function stairs(x0, z0, x1, z1, o = {}) { // 낮은 데 (x0, z0)에서 높은 데 (x1, z1)로 오르는 곧은 계단. w 너비
    const { w = 4, y0 = y(x0, z0), y1 = y(x1, z1), rise = 0.16, c = '#8d8778', top = {}, step = 'stepStone', curb = true } = o, L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(2, Math.round(Math.abs(y1 - y0) / rise)), dx = (x1 - x0) / L, dz = (z1 - z0) / L, ry = Math.atan2(dx, dz), s = skinOf({ g: 'tile', c: '#a59f8d', c2: '#938d7c', k: 0.24, ...top }), q = L / n, b = still[band((z0 + z1) / 2)], foot = Math.min(y0, y1) - 0.6;
    for (let i = 0; i < n; i++) { const t = y0 + ((y1 - y0) * (i + 1)) / n, m = (i + 0.5) * q, cx = x0 + dx * m, cz = z0 + dz * m, P = []; b.at(cx, foot, cz, ry).box(w, t - foot, q + 0.02, 0, (t - foot) / 2 - 0.004, 0, c); for (const [u, v] of [[-w / 2, q / 2], [w / 2, q / 2], [w / 2, -q / 2], [-w / 2, -q / 2]]) { const [px, pz] = loc(cx, cz, ry, u, v); P.push([px, t, pz]); } tile(P, s); }
    if (curb) for (const d of [-1, 1]) { const u = d * (w / 2 + 0.14), f = (m, h) => { const [px, pz] = loc(x0, z0, ry, u, m); return [px, h, pz]; }; b.at(0, 0, 0).beam([f(-0.1, y0 + 0.06), f(L + 0.1, y1 + 0.1)], 0.15, 0.24, c, 1.08); const [ax, az] = loc(x0, z0, ry, u, 0), [bx, bz] = loc(x0, z0, ry, u, L); bar(ax, az, bx, bz, 0.12); }
    decks.push({ sd: area({ rects: [[(x0 + x1) / 2, (z0 + z1) / 2, w, L + 0.3, ry]] }), y: (u, v) => lerp(y0, y1, clamp(((u - x0) * dx + (v - z0) * dz) / L, 0, 1)), step });
  }
  function bridge(x0, z0, x1, z1, o = {}) { // 다리. w 너비, arch 가운데가 볼록한 만큼. kind: 'wood' 널다리, 'stone' 돌다리. 두 끝은 걷는 땅 위에
    const { w = 5, arch = 0.3, y0 = level(x0, z0), y1 = level(x1, z1), kind = 'wood', c = kind === 'wood' ? '#9a7048' : '#8d8778', c2 = kind === 'wood' ? '#876040' : '#7b766a', post = kind === 'wood' ? RED : '#a39d8c', railed = true, legs = 3, step = kind === 'wood' ? 'stepWood' : 'stepStone', top = {}, dy = 0.05 } = o, L = Math.hypot(x1 - x0, z1 - z0), dx = (x1 - x0) / L, dz = (z1 - z0) / L, ry = Math.atan2(dx, dz);
    const Y = (t) => lerp(y0, y1, t) + arch * Math.sin(Math.PI * clamp(t, 0, 1)) + dy, pos = (t, u, h = 0) => { const [px, pz] = loc(x0 + dx * L * t, z0 + dz * L * t, ry, u, 0); return [px, Y(t) + h, pz]; }, g = (z) => still[band(z)];
    if (kind === 'wood') { const n = Math.round(L / 0.3); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, p = pos(t, rr(-0.03, 0.03)), sl = (Y(t + 0.01) - Y(t - 0.01)) / (0.02 * L); g(p[2]).at(p[0], p[1] - 0.04, p[2], ry + rr(-0.012, 0.012)).box(w * rr(0.985, 1.01), 0.08, 0.275, 0, 0, 0, R() < 0.35 ? c2 : c, 0, -Math.atan(sl), 0, 1.22); } }
    else { const s = skinOf({ g: 'tile', c: '#a59f8d', c2: '#938d7c', k: 0.26, ...top }), n = Math.max(3, Math.round(L / 1.2)); for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, A = pos(a, -w / 2), B = pos(a, w / 2), C = pos(b, w / 2), D = pos(b, -w / 2); tile([A, B, C, D], s); const k = g(A[2]).at(0, 0, 0), dn = (p) => [p[0], p[1] - 0.5, p[2]]; k.quad(A, D, dn(D), dn(A), c, [A[0] - B[0], 0, A[2] - B[2]], 0.85).quad(B, C, dn(C), dn(B), c2, [B[0] - A[0], 0, B[2] - A[2]], 0.85); } }
    for (const d of [-1, 1]) { const u = d * (w / 2 - 0.06), m = Math.max(2, Math.round(L / 1.35)), line = (h, a, b, col_) => { const P = []; for (let i = 0; i <= m; i++) P.push(pos(i / m, u, h)); g((z0 + z1) / 2).at(0, 0, 0).beam(P, a, b, col_, 1.05); }; line(-0.16, 0.1, 0.12, kind === 'wood' ? WOOD : c2); if (railed) { line(0.86, 0.06, 0.05, post); line(0.46, 0.035, 0.035, post); for (let i = 0; i <= m; i++) { const p = pos(i / m, u); g(p[2]).at(p[0], p[1], p[2], ry).box(0.12, 0.98, 0.12, 0, 0.44, 0, post, 0, 0, 0, 1.12); } } const [ax, az] = loc(x0, z0, ry, u, 0), [bx, bz] = loc(x1, z1, ry, u, 0); bar(ax, az, bx, bz, 0.06); }
    for (let i = 1; i <= legs; i++) for (const d of [-1, 1]) { const t = i / (legs + 1), p = pos(t, d * (w / 2 - 0.35)), f = land(p[0], p[2]); if (p[1] - f > 0.6) g(p[2]).at(p[0], 0, p[2]).beam([[0, Math.max(f - 0.3, p[1] - 9), 0], [0, p[1] - 0.12, 0]], kind === 'wood' ? 0.13 : 0.3, kind === 'wood' ? 0.13 : 0.3, kind === 'wood' ? WOOD : c2); }
    decks.push({ sd: area({ rects: [[(x0 + x1) / 2, (z0 + z1) / 2, w - 0.3, L + 0.5, ry]] }), y: (u, v) => Y(clamp(((u - x0) * dx + (v - z0) * dz) / L, 0, 1)), step });
  }

  // ───────── 전각 안의 것 ─────────
  function throne(x, z, o = {}) { // 옥좌. 키 3.6(뿔까지 4.6). kind: 'wood' 'horn' 뿔 두 개, 'ice' 얼음 가시 부채. ry 0이면 남쪽을 봐요
    const { s = 1, ry = 0, kind = 'wood', c = kind === 'ice' ? '#a8dcf4' : '#3a2a30', c2 = kind === 'ice' ? '#e8f8ff' : '#8a2a2a', trim = '#d9a94e', gem: jewel = null } = o, ice = kind === 'ice', b = (ice ? iceAt : at)(x, z, ry, s); b.box(3, 0.24, 2.2, 0, 0.12, 0.1, c).box(2.3, 0.24, 1.7, 0, 0.34, 0, c, 0, 0, 0, 1.12).box(1.5, 0.5, 1.1, 0, 0.7, 0, c).box(1.36, 0.14, 1, 0, 1, 0.05, c2).box(1.5, 2.1, 0.26, 0, 1.9, -0.5, c).box(1.1, 1.5, 0.06, 0, 1.95, -0.35, c2).box(1.7, 0.18, 0.34, 0, 2.98, -0.5, trim);
    for (const d of [-1, 1]) { b.box(0.24, 0.5, 1.1, d * 0.8, 1.2, 0, c).box(0.3, 0.12, 1.2, d * 0.8, 1.5, 0.02, trim).blob(d * 0.8, 1.56, 0.6, 0.17, 0.17, 0.17, trim, 5, 0).cyl(0.13, 0.1, 2.9, d * 0.82, 0.44, -0.5, c, 6).cyl(0.14, 0, 0.42, d * 0.82, 3.3, -0.5, trim, 6); if (kind === 'horn') b.beam([[d * 0.62, 2.9, -0.55, 1], [d * 1.35, 3.3, -0.5, 0.9], [d * 1.75, 3.9, -0.4, 0.66], [d * 1.6, 4.5, -0.25, 0.36], [d * 1.3, 4.8, -0.15, 0.08]], 0.2, 0.2, '#d8cdb4'); }
    if (ice) for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 2, h = 2.4 - Math.abs(a) * 0.9; b.cyl(0.2, 0, h, a * 0.9, 1.7, -0.68, i % 2 ? c2 : c, 5, -0.08, -a * 0.72); } if (jewel) { gemAt(x, z, ry, s).blob(0, 3.24, -0.4, 0.2, 0.26, 0.16, jewel, 8, 0); const [u, v] = loc(x, z, ry, 0, -0.2 * s); halo(u, y(x, z) + 3.24 * s, v, 1.3 * s, jewel, 0.5); } solid(x, z, 2.6 * s, 2 * s, ry);
  }
  function altar(x, z, o = {}) { // 제단 상. 너비 2.6, 키 1.1. 덮은 천과 그릇
    const { s = 1, ry = 0, c = '#7a7468', c2 = '#5a554c', drape = '#8a2f24', trim = '#d9a94e' } = o, b = at(x, z, ry, s); b.box(2.7, 0.2, 1.3, 0, 0.1, 0, c2).box(2.2, 0.62, 0.86, 0, 0.5, 0, c).box(2.6, 0.18, 1.2, 0, 0.9, 0, c2, 0, 0, 0, 1.15).box(1, 0.03, 1.24, 0, 1.005, 0, drape).box(1, 0.6, 0.03, 0, 0.72, 0.62, drape).box(1, 0.06, 0.036, 0, 0.45, 0.622, trim); for (const u of [-0.95, 0.95]) lathe(b.at(...posOf(x, z, ry, u * s, 0.1 * s, 0.99 * s), ry, s), [[0.1, 0, trim], [0.05, 0.1, trim], [0.2, 0.22, trim], [0.16, 0.22, '#3a2a20'], [0, 0.18, '#3a2a20']], 8); solid(x, z, 2.7 * s, 1.3 * s, ry);
  }
  const posOf = (x, z, ry, u, v, h) => { const [a, b] = loc(x, z, ry, u, v); return [a, y(x, z) + h, b]; }; // 돌려 놓은 물건 위의 한 점 [x, 높이, z]
  function censer(x, z, o = {}) { // 향로. 세 발에 뚜껑. 키 1.5. 연기가 올라와요
    const { s = 1, c = '#6b5a3c', c2 = '#a8863e', ember = '#ff7a3a', puffs = 5 } = o, b = at(x, z, rr(0, 1), s), g = y(x, z); for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; b.beam([[Math.sin(a) * 0.46, 0, Math.cos(a) * 0.46, 0.8], [Math.sin(a) * 0.5, 0.26, Math.cos(a) * 0.5, 1.1], [Math.sin(a) * 0.3, 0.5, Math.cos(a) * 0.3, 1]], 0.08, 0.08, c2); }
    lathe(b, [[0.14, 0.4, c], [0.46, 0.54, c], [0.54, 0.78, c], [0.5, 0.94, c2], [0.58, 0.98, c2], [0.5, 1.0, ember], [0.46, 1.02, c], [0.34, 1.26, c], [0.12, 1.36, c2], [0.09, 1.44, c2], [0.12, 1.5, c2], [0, 1.54, c2]], 10); for (const d of [-1, 1]) b.beam([[d * 0.5, 0.8, 0], [d * 0.74, 0.96, 0], [d * 0.72, 1.16, 0]], 0.045, 0.06, c2); halo(x, g + s, z, 1.1 * s, ember, 0.3); smoke(x, g + 1.45 * s, z, puffs, 0.75 * s, 0.3); lamp(x, g + 1.3 * s, z + 0.6, 0.6, true, null); round(x, z, 0.56 * s);
  }
  function furnace(x, z, o = {}) { // 용광로. 벽돌 배에 벌건 아가리, 굴뚝. 키 3.6. 입은 ry 0이면 남쪽
    const { s = 1, ry = 0, c = '#7d4a38', c2 = '#5e3a30', hot: heat = '#ff8a2a' } = o, b = at(x, z, ry, s), g = y(x, z); lathe(b, [[1.35, 0, c2], [1.45, 0.5, c], [1.4, 1.2, c], [1.1, 1.9, c2], [0.6, 2.3, c]], 10); b.cyl(0.5, 0.42, 1.4, 0, 2.2, 0, c2, 8).cyl(0.54, 0.54, 0.16, 0, 3.5, 0, '#4a4648', 8).cyl(1.5, 1.5, 0.14, 0, 0.6, 0, IRON, 10).cyl(1.38, 1.36, 0.12, 0, 1.4, 0, IRON, 10).box(1.2, 1.2, 0.5, 0, 0.6, 1.25, c2).box(1.5, 0.2, 0.62, 0, 1.28, 1.28, '#8a8378');
    hotAt(x, z, ry, s).box(0.76, 0.76, 0.05, 0, 0.62, 1.5, heat).box(0.5, 0.5, 0.03, 0, 0.56, 1.54, '#ffd884'); const [u, v] = loc(x, z, ry, 0, 2.3 * s), [p, q] = loc(x, z, ry, 0, 1.7 * s); halo(p, g + 0.7 * s, q, 2.2 * s, heat, 0.55); shine(u, v, 3 * s, heat, 0.42); sparks(p, g + 0.7 * s, q, 8, '#ffc060', 0.4); lamp(u, g + 1.2, v, 2, true, heat); smoke(x, g + 3.6 * s, z, 5, 1.1 * s, 0.22); round(x, z, 1.5 * s); const [a, f] = loc(x, z, ry, 0, 1.2 * s); solid(a, f, 1.3 * s, 0.7 * s, ry);
  }
  const anvil = (x, z, o = {}) => { const { s = 1, ry = 0 } = o; at(x, z, ry, s).cyl(0.34, 0.3, 0.5, 0, 0, 0, WOOD2, 8).box(0.3, 0.14, 0.24, 0, 0.56, 0, IRON).box(0.62, 0.16, 0.26, 0, 0.7, 0, '#55535a').cyl(0.1, 0.01, 0.3, 0.3, 0.7, 0, '#55535a', 5, 0, -Math.PI / 2); round(x, z, 0.36 * s); }; // 모루. 키 0.8
  function track(pts, o = {}) { // 수레 선로. 침목과 두 줄 쇠. 막히지 않아요
    const { w = 0.9, c = '#5a4636', c2 = '#7c7a80' } = o; along(pts, 0.62, (x, z, ry) => at(x, z, ry).box(0.2, 0.06, w + 0.5, 0, 0.02, 0, c)); const P = [[], []]; along(pts, 1.1, (x, z, ry) => { for (const d of [0, 1]) { const [u, v] = loc(x, z, ry, 0, (d - 0.5) * w); P[d].push([u, y(u, v) + 0.09, v]); } }); for (const p of P) still[band(p[0][2])].at(0, 0, 0).beam(p, 0.035, 0.04, c2, 1.1);
  }
  function bigLantern(x, z, o = {}) { // 사람보다 큰 등롱. 키 3.2. mat 'ice'면 얼음 틀
    const { s = 1, c = '#8fdcff', frame = '#d8f2ff', mat = 'ice', power = 1.4 } = o, b = (mat === 'ice' ? iceAt : at)(x, z, rr(0, 0.6), s), g = y(x, z), n = 6; b.cyl(0.9, 0.7, 0.3, 0, 0, 0, frame, n).cyl(0.4, 0.3, 0.5, 0, 0.3, 0, frame, n).cyl(0.75, 0.75, 0.14, 0, 0.8, 0, frame, n).cyl(0.95, 0.2, 0.5, 0, 2.3, 0, frame, n).cyl(0.16, 0, 0.5, 0, 2.75, 0, frame, n); for (let i = 0; i < n; i++) { const a = (i / n) * TAU; b.cyl(0.07, 0.07, 1.4, Math.sin(a) * 0.68, 0.92, Math.cos(a) * 0.68, frame, 4, 0, 0, 0, 1, false); }
    hotAt(x, z, 0, s).cyl(0.5, 0.56, 1.24, 0, 1, 0, c, 8); halo(x, g + 1.6 * s, z, 2.4 * s, c, 0.55); shine(x, z, 4 * s, c, 0.3); lamp(x, g + 1.9 * s, z + 0.9, power, false, c); round(x, z, 0.86 * s);
  }

  // ───────── 얼음, 눈, 수정 ─────────
  const spikeOf = (name, a, b, h, foot) => (x, z, o = {}) => { const { s = 1, c = a, c2 = b, solid: wallOn = true, dy = -0.06 } = o, k = fit(x, z, h * s, 0.3); if (!k) return false; const q = s * k; inst(name, { x, y: y(x, z) + dy, z, ry: rr(0, TAU), sx: q * rr(0.88, 1.15), sy: q, sz: q * rr(0.88, 1.15), c: tint(c, c2, R()) }); if (wallOn) round(x, z, foot * q); return q; };
  const iceSpike = spikeOf('spike', '#8fd0f2', '#d8f2ff', 2.3, 0.52), gemSpike = spikeOf('crystal', '#7a5cff', '#c8a8ff', 2.3, 0.52); // 얼음 기둥, 스스로 빛나는 수정. 키 2.3
  const crystal = (x, z, o = {}) => { const q = gemSpike(x, z, o); if (q) { const f = o.c || '#7a5cff'; halo(x, y(x, z) + 1.1 * q, z, 1.8 * q, f, 0.34); shine(x, z, 2 * q, f, 0.22); } return !!q; };
  const icicles = (a, b, o = {}) => { const { n = 8, s = 0.7, c = '#d8f2ff' } = o; for (let i = 0; i < n; i++) { const t = (i + rr(0.1, 0.9)) / n, l = s * rr(0.5, 1.4); inst('icicle', { x: lerp(a[0], b[0], t), y: lerp(a[1], b[1], t), z: lerp(a[2], b[2], t), ry: rr(0, TAU), sx: 0.5 + l * 0.6, sy: l, sz: 0.5 + l * 0.6, c: col(c) }); } }; // 두 점 [x, 높이, z] 사이에 매달린 고드름
  const mound = (x, z, o = {}) => { const { s = 1, h = 0.26, c = '#e6eef6' } = o; return inst('mound', { x, y: y(x, z) - 0.04, z, ry: rr(0, TAU), sx: s, sy: s * h, sz: s * rr(0.6, 0.9), c: col(c) }); }; // 쌓인 눈이나 모래 더미. 막히지 않아요

  // ───────── 물 ─────────
  function pool(shape, o = {}) { // 못, 개울, 용암 도랑, 얼음판. kind: 'water' 'lava' 'ice' 'poison'. walk면 그 위를 걸어요(얼어붙은 못)
    const { kind = 'water', walk: on = false, deep = 0.7, up: dy = on ? 0.015 : -0.14, flow = [0, 0] } = o, F = FLUID[kind] || FLUID.water, f = area(shape); if (!on) { cuts.push(f); pools.push({ sd: f, deep }); } fluids.push({ sd: f, y: o.y, dy, kind: F[0], c: o.c || F[1], c2: o.c2 || F[2], glow: o.glow === undefined ? F[3] : o.glow, flow, wave: on ? 0 : 1 });
  }
  const sea = (h, o = {}) => { const { kind = 'water', x = [-52, 52], z = [-92, 16], flow = [0, 0] } = o, F = FLUID[kind] || FLUID.water; fluids.push({ all: [x[0], z[0], x[1], z[1]], y: h, dy: 0, kind: F[0], c: o.c || F[1], c2: o.c2 || F[2], glow: o.glow === undefined ? F[3] : o.glow, flow }); }; // 벼랑 밑에 끝없이 깔린 물이나 용암. h 물 높이
  const raft = (x, z, o = {}) => { const { ry = 0, w = 3, d = 4, s = 1, c = '#8a6a48' } = o, b = at(x, z, ry, s, o.dy || 0), n = Math.round(w / 0.34); for (let i = 0; i < n; i++) b.cyl(0.16, 0.15, d * rr(0.94, 1.04), (i - (n - 1) / 2) * 0.34, 0.1, d / 2, i % 2 ? c : '#a07a52', 6, -Math.PI / 2); for (const v of [-0.34, 0.34]) b.box(w + 0.1, 0.07, 0.12, 0, 0.29, v * d, WOOD); }; // 통나무 뗏목. 막히지 않아요

  // ───────── 장면에 넣기 ─────────
  function put(geo, mat, o = {}) { const m = new THREE.Mesh(geo, mat); m.castShadow = !!o.cast; m.receiveShadow = !!o.recv; m.renderOrder = o.order || 0; m.frustumCulled = !o.always; m.matrixAutoUpdate = false; root.add(m); own.push(geo); tris += (geo.index ? geo.index.count : geo.attributes.position.count) / 3; draws++; return m; }
  function terrain() { // 바닥: 1미터 칸의 그물. 걷는 땅의 끝에 걸친 점은 끝선으로 옮겨서 벼랑이 매끈해요
    const g = low ? 1.35 : 1, xs = [], zs = []; for (let x = -46; x < 46.1; x += x > -26.1 && x < 25.9 ? g : 4) xs.push(x); for (let z = 10; z > -84.1; z -= z < -1.9 && z > -64 ? g : 3.4) zs.push(z);
    const near = (x, z) => Math.abs(x) < 26.8 && z < -1.5 && z > -65.5, P = xs.map((x0) => zs.map((z0) => { // 점: [x, 높이, z, 바닥마다의 거리...]
      let x = x0, z = z0; if (near(x, z)) { let d = sdl(x, z); if (snap && Math.abs(d - 0.35) < g * 0.46) for (let k = 0; k < 2; k++) { const nx = sdl(x + 0.15, z) - sdl(x - 0.15, z), nz = sdl(x, z + 0.15) - sdl(x, z - 0.15), l = Math.hypot(nx, nz) || 1; x -= (nx / l) * (d - 0.35); z -= (nz / l) * (d - 0.35); d = sdl(x, z); } else if (d > g * 1.5) { x += rr(-0.24, 0.24) * g; z += rr(-0.24, 0.24) * g; } }
      const p = [x, land(x, z), z]; if (Math.abs(x) < 31.5 && z < 3.5 && z > -70.5) for (const L of layers) p.push(L.sd(x, z) - L.grow); return p;
    }));
    let n = (xs.length - 1) * (zs.length - 1) * 2, t = 0; for (const f of floors) n += f.P.length - 2; const pos = new Float32Array(n * 9), nor = new Float32Array(n * 9), ca = new Float32Array(n * 9), cb = new Float32Array(n * 9), ag = new Float32Array(n * 9), ae = new Float32Array(n * 12);
    const tone = (s, x, z, k, out, o) => { const v = vn(x * 0.35 + s.n * 7.3, z * 0.35 + 2); out[o] = lerp(s.c.r, s.c2.r, v) * k; out[o + 1] = lerp(s.c.g, s.c2.g, v) * k; out[o + 2] = lerp(s.c.b, s.c2.b, v) * k; };
    const emit = (V, A, B, D, nx, ny, nz) => {
      const ka = A.made ? 1 : 0.95 + 0.1 * R(), kb = B.made ? 1 : 0.95 + 0.1 * R(); if (A.tilt) { nx += (R() - 0.5) * A.tilt; nz += (R() - 0.5) * A.tilt; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l; }
      for (let i = 0; i < 3; i++) { const p = V[i], o = (t * 3 + i) * 3, q = (t * 3 + i) * 4; pos[o] = p[0]; pos[o + 1] = p[1]; pos[o + 2] = p[2]; nor[o] = nx; nor[o + 1] = ny; nor[o + 2] = nz; tone(A, p[0], p[2], ka, ca, o); tone(B, p[0], p[2], kb, cb, o); ag[o] = D ? D[i] : -9; ag[o + 1] = A.g; ag[o + 2] = B.g; ae[q] = D ? A.wob : 0; ae[q + 1] = D ? A.rim : 0; ae[q + 2] = A.k; ae[q + 3] = B.k; } t++;
    };
    const face = (a, b, c) => { // 맨 위에 보이는 바닥과 그 밑의 바닥을 골라요
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; const V = ny < 0 ? [a, c, b] : [a, b, c]; if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
      const x = (a[0] + b[0] + c[0]) / 3, z = (a[2] + b[2] + c[2]) / 3; if (ny < 0.68) return emit(V, cliffs, cliffs, null, nx, ny, nz); if (!near(x, z)) return emit(V, wild, wild, null, nx, ny, nz);
      for (let i = layers.length - 1; i >= 0; i--) {
        const L = layers[i], k = 3 + i, D = [V[0][k], V[1][k], V[2][k]], m = L.wob * 0.5 + 0.06; if (Math.min(D[0], D[1], D[2]) > m) continue;
        let B = wild; if (Math.max(D[0], D[1], D[2]) > -m) for (let j = i - 1; j >= 0; j--) if (V[0][3 + j] + V[1][3 + j] + V[2][3 + j] < 0) { B = layers[j]; break; } return emit(V, L, B, D, nx, ny, nz);
      } return emit(V, wild, wild, null, nx, ny, nz);
    };
    for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < zs.length; j++) { const a = P[i][j], b = P[i + 1][j], c = P[i + 1][j + 1], d = P[i][j + 1]; if ((i + j) % 2) { face(a, b, c); face(a, c, d); } else { face(a, b, d); face(b, c, d); } }
    for (const f of floors) for (let i = 1; i + 1 < f.P.length; i++) { const a = f.P[0], b = f.P[i], c = f.P[i + 1], up_ = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) >= 0; const uy = b[1] - a[1], vy = c[1] - a[1], ux = b[0] - a[0], uz = b[2] - a[2], vx = c[0] - a[0], vz = c[2] - a[2], s = up_ ? 1 : -1; let nx = (uy * vz - uz * vy) * s, ny = (uz * vx - ux * vz) * s, nz = (ux * vy - uy * vx) * s; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; emit(up_ ? [a, b, c] : [a, c, b], { ...f.s, tilt: 0, made: true }, f.s, null, nx, ny, nz); }
    const G0 = new THREE.BufferGeometry(), set = (name, a, k) => G0.setAttribute(name, new THREE.BufferAttribute(a, k)); set('position', pos, 3); set('normal', nor, 3); set('color', ca, 3); set('aB', cb, 3); set('aG', ag, 3); set('aE', ae, 4); G0.computeBoundingSphere(); put(G0, X.ground, { recv: true, order: 5, always: true });
  }
  function waters() {
    if (!fluids.length) return; const P = [], N = [], C = [], B = [], D = [], E = [];
    for (const f of fluids) {
      const a = col(f.c), b = col(f.c2), box = f.all || f.sd.box, s = f.all ? 8 : low ? 1.3 : 0.9, nx = Math.ceil((box[2] - box[0] + 1) / s), nz = Math.ceil((box[3] - box[1] + 1) / s), at_ = (i, j) => { const x = box[0] - 0.5 + i * s, z = box[1] - 0.5 + j * s; return [x, f.y === undefined ? level(x, z) + f.dy : f.y, z, f.all ? -9 : f.sd(x, z)]; };
      const grid = Array.from({ length: nx + 1 }, (_, i) => Array.from({ length: nz + 1 }, (_, j) => at_(i, j)));
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const p = grid[i][j], q = grid[i + 1][j], r = grid[i + 1][j + 1], u = grid[i][j + 1]; if (Math.min(p[3], q[3], r[3], u[3]) > 0.2) continue; for (const v of [u, r, q, u, q, p]) { P.push(v[0], v[1], v[2]); N.push(0, 1, 0); C.push(a.r, a.g, a.b); B.push(b.r, b.g, b.b); D.push(v[3], f.kind, f.glow); E.push(f.flow[0], f.flow[1], 0, 0); } }
    }
    if (P.length) put(geoOf({ position: [P, 3], normal: [N, 3], color: [C, 3], aB: [B, 3], aG: [D, 3], aE: [E, 4] }), X.fluid, { recv: true, order: 6 });
  }
  function lights() {
    if (glow.length) put(glowGeo(glow), MAT.glow, { order: 3, always: true }); if (!beams.length) return;
    const P = [], Q = [], K_ = [], C = [], D = [], I = []; beams.forEach((o, i) => { for (let k = 0; k < 4; k++) { P.push(...o.P[k]); Q.push(...o.q[k]); K_.push(...o.k); C.push(...o.c); D.push(...o.d); } const n = i * 4; I.push(n, n + 1, n + 2, n, n + 2, n + 3); }); put(geoOf({ position: [P, 3], aQ: [Q, 2], aK: [K_, 4], aC: [C, 3], aD: [D, 3] }, I), X.beam, { order: 2, always: true });
  }
  function solids() {
    for (const b of still) { if (!b.p.length) continue; let z0 = 1e9, z1 = -1e9; for (let i = 2; i < b.p.length; i += 3) { const v = b.p[i]; if (v < z0) z0 = v; if (v > z1) z1 = v; } chunks.push({ m: put(b.bake(), MAT.still, { cast: true, recv: true }), z0, z1 }); }
    for (const k in bags) if (bags[k].p.length) put(bags[k].bake(), MAT[k], { cast: k === 'iced', recv: k === 'iced' || k === 'gem' || k === 'flag' });
    const turn = new THREE.Quaternion(), top = new THREE.Vector3(0, 1, 0);
    for (const [name, list] of insts) {
      const [make, mat, sh] = SHAPE[name], geo = once(name, make), one = (geo.index ? geo.index.count : geo.attributes.position.count) / 3;
      for (const a of list.length < 36 ? [list] : [0, 1, 2].map((b) => list.filter((t) => band(t.z) === b))) {
        if (!a.length) continue; const m = new THREE.InstancedMesh(geo, MAT[mat], a.length), tinted = a.some((t) => t.c && t.c !== WHITE); let z0 = 1e9, z1 = -1e9;
        for (let i = 0; i < a.length; i++) { const t = a[i]; _q.setFromEuler(_e.set(t.rx || 0, t.ry || 0, t.rz || 0)); if (t.n) _q.premultiply(turn.setFromUnitVectors(top, _v.set(t.n[0], t.n[1], t.n[2]).normalize())); m.setMatrixAt(i, _m.compose(_v.set(t.x, t.y, t.z), _q, _s.set(t.sx, t.sy, t.sz))); if (tinted) m.setColorAt(i, t.c || WHITE); z0 = Math.min(z0, t.z); z1 = Math.max(z1, t.z); }
        m.castShadow = !!(sh & 1); m.receiveShadow = !!(sh & 2); m.matrixAutoUpdate = false; if (sh & 1) m.customDepthMaterial = MAT[DARK[mat] || 'manyDark']; m.computeBoundingSphere(); root.add(m); stamps.push(m); chunks.push({ m, z0, z1 }); tris += one * a.length; draws++;
      }
    }
  }

  // ───────── 닿는 자리 살피기 ─────────
  // field.js의 길 찾기 표와 똑같은 0.8미터 칸으로, 포탈에서 번져 가며 닿는 칸을 모아요
  function reach(px, pz) {
    const S = 0.8, W = 60, H = 140, cx = (i) => -24 + S * i + S / 2, cz = (j) => -98 + S * j + S / 2, seen = new Uint8Array(W * H), list = []; let from = -1, bd = 1e9;
    for (let j = 40; j < 120; j++) for (let i = 0; i < W; i++) { const d = (cx(i) - px) ** 2 + (cz(j) - pz) ** 2; if (d < bd && !blocked(cx(i), cz(j))) { bd = d; from = j * W + i; } } if (from < 0) return { list, has: () => false };
    seen[from] = 1; const Q = [from]; for (let h = 0; h < Q.length; h++) { const i = Q[h] % W, j = (Q[h] - i) / W, x = cx(i), z = cz(j); list.push([x, z]); for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + u, b = j + v, k = b * W + a; if (a < 0 || b < 0 || a >= W || b >= H || seen[k] || blocked(cx(a), cz(b)) || blocked(x + u * 0.4, z + v * 0.4)) continue; seen[k] = 1; Q.push(k); } }
    return { list, has: (x, z) => { const i = Math.floor((x + 24) / S), j = Math.floor((z + 98) / S); return i >= 0 && j >= 0 && i < W && j < H && !!seen[j * W + i]; } };
  }
  const far = (p, q) => Math.hypot(p.x - q.x, p.z - q.z), pt = (a) => (Array.isArray(a) ? { x: a[0], z: a[1], ry: a[2] } : { x: a.x, z: a.z, ry: a.ry });
  function done(def, out) { // 자리를 살펴 고치고, 모은 것을 메시로 굽고, 바깥에서 쓸 땅을 돌려줘요
    const moved = [], first = pt(out.pad || [0, -9]), R0 = reach(first.x, first.z), roomy = (x, z, r) => { for (let k = 0; k < 8; k++) if (blocked(x + Math.sin(k * 0.7854) * r, z + Math.cos(k * 0.7854) * r)) return false; return true; }; if (!R0.list.length) throw new Error('걷는 땅이 없어요');
    const near = (p, r) => { let best = null, bd = 1e9; for (const [x, z] of R0.list) { const d = (x - p.x) ** 2 + (z - p.z) ** 2; if (d < bd && roomy(x, z, r)) { bd = d; best = { x, z }; } } return best || { x: R0.list[0][0], z: R0.list[0][1] }; };
    const fix = (p, r, name) => { if (R0.has(p.x, p.z) && !blocked(p.x, p.z) && roomy(p.x, p.z, r)) return { x: p.x, z: p.z }; const q = near(p, r); moved.push(`${name} ${p.x.toFixed(1)},${p.z.toFixed(1)} > ${q.x.toFixed(1)},${q.z.toFixed(1)}`); return q; };
    const pad = fix(first, 1.1, '포탈'), master = fix(pt(out.master || [0, -52]), 1.8, '보스'), spots = [], fits = (p, a) => far(p, master) >= 6 && far(p, pad) >= 4.6 && spots.every((q) => far(p, q) >= a);
    (out.spots || []).slice(0, 12).forEach((q, i) => { const p = fix(pt(q), 0.8, `자리${i + 1}`); if (fits(p, 4.4)) spots.push(p); });
    if (spots.length < 12) { // 모자란 자리는 서로 가장 멀리 떨어지게 골라 채워요
      const wide = R0.list.filter(([x, z]) => sd(x, z) < -1.3 && roomy(x, z, 1.2)).map(([x, z]) => ({ x, z })), any = R0.list.map(([x, z]) => ({ x, z }));
      for (const [pool_, a] of [[wide, 4.5], [any, 4.5], [any, 3.4], [any, 0]]) while (spots.length < 12) { let best = null, bd = -1; for (const p of pool_) { if (!fits(p, a)) continue; let d = Math.min(far(p, master) - 1.5, far(p, pad) - 0.5); for (const q of spots) d = Math.min(d, far(p, q)); if (d > bd) { bd = d; best = p; } } if (!best) break; spots.push(best); }
      while (spots.length < 12) spots.push({ x: master.x, z: master.z + 6 });
    }
    const handy = (p, name) => { for (let k = 0; k < 9; k++) { const x = p.x + (k ? Math.sin(k * 0.7854) * 0.8 : 0), z = p.z + (k ? Math.cos(k * 0.7854) * 0.8 : 0); if (R0.has(x, z)) return p; } const q = near(p, 0.4); moved.push(name); return { ...q, ry: p.ry }; }, things = []; // 항아리와 상자는 손이 닿는 데에
    (out.jars || []).forEach((q, i) => { const p = handy(pt(q), `항아리${i + 1}`); things.push({ kind: 'jar', x: p.x, z: p.z, y: y(p.x, p.z), ry: rr(0, TAU), s: rr(1.12, 1.45) }); }); (out.chests || []).forEach((q, i) => { const p = handy(pt(q), `상자${i + 1}`); things.push({ kind: 'chest', x: p.x, z: p.z, y: y(p.x, p.z), ry: p.ry || 0, s: 1.15 }); });
    for (const f of later) f({ pad, master }); terrain(); waters(); solids(); lights(); const set = propSet(root, MAT, things); draws += 2;
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of R0.list) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } const wide = Math.max(x1 - x0, z1 - z0) + 3;
    const s0 = def.step || 'step', step = (u, v) => { for (let i = decks.length - 1; i >= 0; i--) { const k = decks[i]; if (k.step && k.sd(u, v) < 0.1) return k.step; } return typeof s0 === 'function' ? s0(u, v) : s0; }, rgb = Array.isArray(def.floor) ? def.floor : sr(def.floor || '#968674').map((v) => Math.round(v * 255));
    if (DEV) console.info(`땅 ${id + 1}: ${Math.round(performance.now() - t0)}ms, 삼각형 ${Math.round(tris)}, 묶음 ${draws}, 걷는 칸 ${R0.list.length}, 불빛 ${sources.length}`, moved.length ? '옮긴 자리: ' + moved.join(' | ') : '');
    return { i: id, root, look: def.look || {}, mood: def.mood === undefined ? 0.4 : def.mood, air: def.air || 'wind', fall: def.fall || '', floor: rgb, step, box: [(x0 + x1 - wide) / 2, (z0 + z1 - wide) / 2, wide], pad, master, spots, set, chunks, sources, blocked, groundY: y, dispose() { set.dispose(); scrap(); } };
  }
  function scrap() { for (const g of own) g.dispose(); for (const m of stamps) m.dispose(); own.length = stamps.length = 0; root.clear(); root.removeFromParent(); }

  return {
    id, low, R, rr, pick, vn, col, tint, deg, UP, DOWN, SIDE, root,
    walk, ground, up, bank, down, ramp, deck, cut, area, sd, y, level: (x, z) => level(x, z), tall, fit, hit, round, block: (x0, x1, z0, z1) => solid((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0), bar, solid,
    at, iceAt, gemAt, hotAt, raw: (z) => still[band(z)].at(0, 0, 0), roof, lathe, loc, posOf, inst, stamp, sow, rim, along, blots, lie,
    halo, shine, mist, haze, smoke, sparks, fly, lamp, flame, lantern, rune, vein, moon, veil, waterfall: fall,
    rock, crag, cliff, cairn, stele, sword, lion, statue, pine, fir, maple, dead, bush, bamboo, bambooWall, grass, reed, reeds, flowers, mushroom, oldTree, leaves, pebbles, slabs,
    torch, brazier, bonfire, candles, stoneLamp, postLamp, rope, garland, bunting, chain, cloth, flag, tent, bigTent, crate, barrel, jugs, sacks, rack, dummy, drum, cart, stall, cauldron, hay, logs,
    tower, palisade, fence, rail, wall, hall, gate, pavilion, column, tile: (P, s) => tile(P, skinOf({ g: 'tile', ...s })), rug, plate, dais, stairs, bridge, throne, altar, censer, furnace, anvil, track, bigLantern, iceSpike, crystal, icicles, mound, pool, sea, raft,
    done, scrap,
  };
}

export { makeKit, grainStep, probe };
