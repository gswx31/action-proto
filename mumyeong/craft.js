// 캐릭터마다 다르게 싸우는 법: 기본 공격이 쌓고, 스킬이 터뜨려요. 쌓인 것은 숫자나 막대가 아니라 들판과 몸에 그대로 보여요.
// field.js가 맞힐 때 hit, 쓰러뜨릴 때 kill, 스킬을 쓴 바로 뒤에 skill, 매 프레임 step, 자리를 뜨거나 쓰러질 때 off를 불러요.
// 높은 레벨에서는 스킬이 무리를 쓸어 버려 기본 공격이 드물어요. 그래서 주인공이 쓰러뜨린 적도 한 번 친 것으로 쳐요. 동료가 잡은 것은 쌓이지 않아요.
// 여기서 낸 피해는 모두 zap이라 전설 효과와 금빛 줄과 보물과 고유 무기를 또 터뜨리지 않고, 다시 쌓이지도 않아요.
import { THREE, S, V, view, clamp, damp, rnd, TAU, ease, angDiff, canvasTex, report } from './core.js';

// ═════════ 숫자 모음. on을 false로 두면 모두 꺼지고 적의 체력도 예전으로 돌아가요. 여섯 칸짜리는 전직 단계마다예요 ═════════
export const CRAFT = {
  on: true,
  foe: 1.12,                                   // 이만큼 세진 몫으로 졸개와 보스의 체력에 곱하는 값(data.js)
  force: [1, 1.1, 1.25, 1.45, 1.7, 1.95],      // 터질 때의 피해에 곱해요. 검의 자루마다와 중독마다의 피해는 수가 스스로 늘어서 곱하지 않아요
  size: [1, 1.05, 1.1, 1.32, 1.4, 1.65],       // 그림과 닿는 거리에 곱해요. 3차와 5차에 크게 커져요
  end: { size: 2, reach: 1.5, k: 1.5 },        // 연계를 넷 다 이은 스킬: 그림, 닿는 거리, 피해
  hitch: [0.3, 0.06],                          // 터지는 순간 느려지기 [배, 초]
  sword: { every: 3, max: [6, 6, 6, 8, 8, 8], gap: 0.06, fly: 0.15, stay: 0.6, k: 0.9, r: 9, least: 4, chip: 0.2, near: 1.6 },  // 몇 번 맞힐 때마다 한 자루, 가장 많은 수, 나가는 간격(초), 날아가는 초, 박혀 있는 초, 한 자루의 피해, 노리는 거리(m), 연계 끝에서 적어도 나가는 수, 부서질 때 곁의 적이 받는 피해, 그 거리(m)
  poison: { r: 7, k: 0.16, left: 1 / 3, burst: [0.2, 0.012], near: 2.6, deep: 3, most: 6 },               // 한꺼번에 터지는 거리, 중독 하나의 피해, 남는 몫, 쓰러진 자리에서 터지는 피해 [바탕, 중독마다], 그 반지름, 몇 번까지 번지는지, 0.3초에 터지는 수
  dart: { each: 5, all: 24, secs: 6, r: 14, k: 0.7, more: 0.2, wide: 0.8, cuts: 4 },                      // 한 적에게 박히는 수, 모두, 땅에 남는 초, 불러들이는 거리, 첫 비도의 피해, 그다음 비도의 피해, 스치는 폭, 한 적이 베이는 수
  spear: { max: 5, secs: 5, long: [4.6, 5, 5.6, 6.6, 7.1, 8.2], tips: [5, 5, 6, 7, 7, 8], k: 0.6, more: 0.22, wide: 0.85, gap: 0.07 }, // 줄의 수, 남는 초, 길이, 한 줄에 솟는 창날, 첫 줄의 피해, 그다음 줄의 피해, 폭, 간격
  twin: { gap: 0.3, secs: 6, freeze: 1, r: 8, k: [0, 0.4, 0.8, 1.25], shard: 0.15, near: 2.2, most: 12 },  // 한 적에게 다시 쌓이기까지, 녹기까지, 어는 초, 터지는 거리, 겹마다의 피해, 파편의 피해(겹마다), 파편이 닿는 거리, 얼음이 낄 수 있는 적의 수
  fist: { need: [2, 5, 8], near: 2.6, secs: 3, wide: 0.06, long: 6, half: [0, 0.9, 1.15, 1.45], k: [0, 0.6, 1, 1.6], push: [0, 1.4, 2, 2.8] }, // 이어 친 수마다 한 단계, 곁의 적으로 보는 거리, 식기까지, 단계마다 넓어지는 몫, 장풍이 가는 거리, 폭의 절반, 피해, 밀어내는 거리
  dao: { main: 0.2, side: 0.04, secs: 3, long: 0.6, wide: 0.2, reach: [3, 4.5], half: [0.7, 0.5], k: [0.4, 1.1] }, // 맞힐 때마다 달아오르는 몫(노린 적, 곁의 적), 식기 시작하는 초, 칼이 길어지는 몫, 닿는 거리가 느는 몫, 가르는 길이와 폭의 절반과 피해 [바탕, 다 달았을 때 더]
  bow: { need: 3, max: [4, 4, 4, 5, 5, 6], r: 14, fall: 0.2, k: 1.3, burst: 0.4, wide: 2.2 },             // 몇 번 맞히면 표적인지, 표적의 수, 쏘는 거리, 떨어지는 초, 피해, 둘레의 피해, 터지는 반지름
  fan: { max: 6, secs: 6, heavy: 3, r: 9, run: 0.25, blow: 1.5, ticks: 5, k: [0.17, 0.035], wide: [1.3, 0.16], pull: 3.2 }, // 회오리의 수, 남는 초, 센 적은 몇 번 칠 때마다 하나인지, 모이는 거리, 모이는 초, 부는 초, 때리는 수, 한 번의 피해 [바탕, 하나마다], 반지름 [바탕, 하나마다], 끌어당기는 빠르기
  beast: { need: 3, r: 10, most: [6, 6, 6, 8, 8, 9], fly: 0.2, k: 0.42, kinds: [['wolf'], ['wolf', 'tiger'], ['wolf', 'tiger', 'bird'], ['tiger', 'bird', 'wolf', 'turtle'], ['dragon', 'tiger', 'bird', 'wolf'], ['dragon', 'bird', 'tiger', 'wolf']] }, // 발톱 자국의 수, 달려드는 거리, 한꺼번에 노리는 수, 뛰어드는 초, 자국 하나의 피해, 단계마다의 영물
};
const KIN = { tiger: '#ffe9a8', bird: '#ff6a3c', turtle: '#3fd6b8', dragon: '#5aa8ff', wolf: '#b27cff' };
const live = (f) => f && f.alive && !(f.drop > 0), heavy = (f) => f.boss || f.big || f.rich, far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// ───────── 그림을 짜는 조각. 빛깔은 꼭짓점에 담아서 재질 하나로 그려요 ─────────
const poly = (p) => { const v = p.map(([x, y]) => new THREE.Vector2(x, y)), out = []; for (const t of THREE.ShapeUtils.triangulateShape(v, [])) for (const i of t) out.push([v[i].x, v[i].y, 0]); return out; };
const sym = (half) => [...half, ...half.slice().reverse().filter(([x]) => x !== 0).map(([x, y]) => [-x, y])]; // 오른쪽 절반을 왼쪽으로 뒤집어 이어요
function grow(p, w) { // 바깥으로 w만큼 부풀려요. 밝은 땅에서도 보이게 두르는 어두운 테두리예요
  const n = p.length; let a = 0; for (let i = 0; i < n; i++) { const q = p[(i + 1) % n]; a += p[i][0] * q[1] - q[0] * p[i][1]; } const s = a > 0 ? 1 : -1;
  return p.map(([x, y], i) => { const b = p[(i + n - 1) % n], c = p[(i + 1) % n], ux = x - b[0], uy = y - b[1], vx = c[0] - x, vy = c[1] - y, u = Math.hypot(ux, uy) || 1, v = Math.hypot(vx, vy) || 1, nx = uy / u + vy / v, ny = -ux / u - vx / v, l = Math.hypot(nx, ny) || 1; return [x + (s * nx * w) / l, y + (s * ny * w) / l]; });
}
function band(r0, r1, a0 = 0, a1 = TAU, n = 36) { const out = [], at = (r, a) => [Math.sin(a) * r, Math.cos(a) * r, 0]; for (let i = 0; i < n; i++) { const a = a0 + ((a1 - a0) * i) / n, b = a0 + ((a1 - a0) * (i + 1)) / n; out.push(at(r0, a), at(r1, a), at(r1, b), at(r0, a), at(r1, b), at(r0, b)); } return out; }
const pill = (x0, y0, x1, y1, w) => { const a = Math.atan2(x1 - x0, y1 - y0), p = []; for (let i = 0; i <= 6; i++) { const b = a + Math.PI / 2 - (i / 6) * Math.PI; p.push([x1 + Math.sin(b) * w, y1 + Math.cos(b) * w]); } for (let i = 0; i <= 6; i++) { const b = a - Math.PI / 2 - (i / 6) * Math.PI; p.push([x0 + Math.sin(b) * w, y0 + Math.cos(b) * w]); } return p; };
function spike(x, z, r, h, lean, C, H, alpha = 0.9) { // 비스듬히 선 얼음 결정 하나. 면마다 밝기가 달라요
  const out = [], a = Math.atan2(x, z), N = 5, top = [x + Math.sin(a) * lean * h, h, z + Math.cos(a) * lean * h], c = new THREE.Color(C), w = new THREE.Color(H), at = (i, y, k) => { const b = (i / N) * TAU + a; return [x + Math.sin(b) * r * k + Math.sin(a) * lean * y, y, z + Math.cos(b) * r * k + Math.cos(a) * lean * y]; };
  for (let i = 0; i < N; i++) { const col = c.clone().lerp(w, [0.1, 0.75, 0.35, 1, 0.5][i]), p0 = at(i, 0, 0.8), p1 = at(i + 1, 0, 0.8), q0 = at(i, h * 0.68, 1), q1 = at(i + 1, h * 0.68, 1); out.push([[p0, p1, q1, p0, q1, q0], col, alpha], [[q0, q1, top], col.clone().lerp(w, 0.5), alpha]); } return out;
}
function helix(turns, r0, r1, w, a0, n = 40) { const out = [], at = (u, d) => { const a = a0 + u * turns * TAU, r = r0 + (r1 - r0) * u; return [Math.sin(a) * r, u + d * w * Math.min(1, 6 * u, 6 * (1 - u)), Math.cos(a) * r]; }; for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n; out.push(at(a, -0.5), at(b, -0.5), at(b, 0.5), at(a, -0.5), at(b, 0.5), at(a, 0.5)); } return out; }
function geo(list) { // [세모들, 빛깔, 짙기]를 모아 한 덩어리로
  const p = [], c = []; for (const [tris, color, alpha = 1] of list) { const k = new THREE.Color(color); for (const v of tris) { p.push(v[0], v[1], v[2]); c.push(k.r, k.g, k.b, alpha); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 4)); return g;
}
const mixed = (a, b, k) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString(), DARK = '#1a1420';

// F: 스킬 파일이 쓰는 도구 묶음, H: { tint: 지금 직업의 빛깔, way: 지금 캐릭터, tox: 중독의 숫자(TOX), hitch: 맞는 순간 느려지기, drop: 졸개가 치려던 것 걷기 }
export function makeCraft(F, H) {
  const { foes, fx, snd, strike, roll } = F, scene = F.ctx.scene, cam = F.ctx.cam, _a = V(), _b = V(), _c = V(), _d = V(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), FRONT = V(0, 0, 1);
  let E = null, key = '', era = 0, J = 0, C = '#fff', P = '#fff', Z = 1, clock = 0, mine = null; // E: 지금 캐릭터가 하는 일, era: 치운 횟수, J: 전직 단계, C와 P: 빛깔과 그 밝은 빛, Z: 크기, mine: 동료가 쓰러뜨린 적(쌓이지 않게)

  // ───────── 도구 ─────────
  const me = () => F.me, at = (o, up = 0) => V(o.x, (o.y || 0) + up, o.z), mid = (f, k = 0.55) => V(f.x, f.y + f.fig.height * k, f.z);
  const go = (secs, fn) => { const n = era; F.later(secs, () => { if (n === era && F.ok()) fn(); }); }; // 그사이 자리를 떴거나 캐릭터가 바뀌었으면 하지 않아요
  const awake = (f, r) => live(f) && f.d < r && (f.boss || f.mode !== 'idle' || f.d < 4); // 아직 모르고 서 있는 먼 졸개는 건드리지 않아요
  const near = (r) => foes.filter((f) => awake(f, r)), first = (r) => near(r).sort((a, b) => a.d - b.d)[0];
  function hurt(f, k, o) { if (live(f)) strike(f, roll(k * CRAFT.force[J]), { zap: true, quiet: true, color: C, ...o }); }
  function again(seen, f, k, more, most) { const n = seen.get(f) || 0; if (n >= most) return; seen.set(f, n + 1); hurt(f, k * (n ? more : 1), { main: !n && seen.size < 6, big: !n }); } // 같은 적에게 거듭 닿으면 두 번째부터는 적게 들어가요
  function lane(p, yaw, long, half) { const sx = Math.sin(yaw), cz = Math.cos(yaw); return foes.filter((f) => { if (!live(f)) return false; const dx = f.x - p.x, dz = f.z - p.z, u = dx * sx + dz * cz; return u > -0.4 && u < long + 0.3 && Math.abs(dx * cz - dz * sx) < half + (heavy(f) ? 0.25 : 0); }); }
  function thick(r, wide) { let best = null, bn = 0; for (const f of foes) { if (!awake(f, r)) continue; let n = f.boss ? 9 : 1; for (const o of foes) if (o !== f && live(o) && far(o, f) < wide) n++; if (n > bn) { bn = n; best = f; } } return best; }
  const stop = () => H.hitch(CRAFT.hitch[0], CRAFT.hitch[1]), ringAt = (p, color, size, secs = 0.35) => fx('ring', V(p.x, (p.y || 0) + 0.08, p.z), { color, size, secs, flat: true });
  const trash = []; // 캐릭터가 바뀌면 기기에서 지울 것
  const paint = (o) => { const m = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false, ...o }); trash.push(m); return m; };
  const keep = (g) => { trash.push(g); return g; };
  function pool(n, g, o = {}, own = false) { const mat = paint(o); return Array.from({ length: n }, () => { const m = new THREE.Mesh(g, own ? paint(o) : mat); m.visible = false; m.renderOrder = o.depthTest === false ? 7 : 5; m.frustumCulled = false; scene.add(m); trash.push(m); return { on: false, t: 0, m }; }); }
  const free = (list) => list.find((e) => !e.on), hide = (list) => { for (const e of list) { e.on = false; e.m.visible = false; e.foe = null; } };
  const face = (m, turn = 0) => { m.quaternion.copy(cam.quaternion); if (turn) m.quaternion.multiply(_q.setFromAxisAngle(FRONT, turn)); }; // 늘 화면을 보게
  function stick(m, dir) { // dir 쪽으로 뻗고, 넓은 면은 화면을 보게
    _a.copy(dir).normalize(); _b.copy(cam.position).sub(m.position); _b.addScaledVector(_a, -_b.dot(_a)); if (_b.lengthSq() < 1e-6) _b.set(0, 0, 1); _b.normalize(); _c.crossVectors(_a, _b); _m.makeBasis(_c, _a, _b); m.quaternion.setFromRotationMatrix(_m);
  }
  const pop = (t, secs = 0.2) => ease.back(clamp(t / secs, 0, 1)), shown = () => me().fig.root.visible;
  const tidy = (map, lose) => { for (const [f, e] of map) if (!live(f) || foes.indexOf(f) < 0) { map.delete(f); if (lose) lose(e, f); } }; // 쓰러졌거나 치운 적의 것은 잊어요

  const next = (f, skip, r = 9) => { let best = null, bd = r; for (const o of foes) if (o !== f && live(o) && !skip(o)) { const d = far(o, f); if (d < bd) { bd = d; best = o; } } return best; }; // 쓰러진 적의 표시가 옮겨 붙을 곁의 적. 졸개는 한두 번에 쓰러져서, 쌓인 것이 사라지지 않게 해요
  const leap = (e, x, y, z) => { if (e.hop > 0) e.m.position.set(x, y, z).lerp(e.from, ease.in2(e.hop / 0.24)); else e.m.position.set(x, y, z); }; // 옮겨 붙는 동안 날아가요

  const MAKE = {
    // ───────── 검: 등 뒤에 빛나는 검이 부채처럼 늘어서요. 스킬을 쓰면 차례로 날아가 꽂혔다가 부서져요 ─────────
    sword(T) {
      const max = T.max[J], edge = sym([[0, 0.6], [0.085, 0.44], [0.07, -0.2], [0.19, -0.21], [0.19, -0.29], [0.045, -0.3], [0.045, -0.52]]), g = keep(geo([[poly(grow(edge, 0.035)), mixed(C, DARK, 0.72), 0.75], [poly(edge), C], [poly(sym([[0, 0.53], [0.045, 0.42], [0.032, -0.19]])), '#ffffff']]));
      const list = pool(max + 8, g); let hits = 0, serial = 0; const held = () => list.filter((e) => e.on && e.mode === 0);
      const add = () => { const e = free(list); if (!e) return null; e.on = true; e.mode = 0; e.t = 0; e.a = 0; e.fresh = true; e.grow = 1; e.id = ++serial; return e; };
      const more = (n) => { hits += n; if (hits < T.every) return; hits = 0; if (held().length < max && add()) snd('draw', { gain: 0.16, rate: 1.5 + held().length * 0.06 }); };
      const crash = (e) => { if (!e.on) return; const p = e.m.position.clone(); e.on = false; e.m.visible = false; fx('spark', p, { n: 7, color: P, power: 1 }); fx('splash', p, { color: C, size: 0.9 * Z * e.grow, secs: 0.28 }); return p; };
      return {
        get full() { return held().length >= max; },
        hit(f, q, o, dead) { more(dead && o.main ? T.every - 1 : 1); }, kill: (f, tox, by) => { if (!by) more(1); }, // 기본 공격으로 쓰러뜨리면 바로 한 자루예요
        skill(k, f, big) {
          const aims = near(T.r).sort((a, b) => (b.boss ? 1 : 0) - (a.boss ? 1 : 0) || b.max - a.max || b.hp - a.hp); if (!aims.length && live(f)) aims.push(f); if (!aims.length) return; const out = held(); while (big && out.length < T.least) { const e = add(); if (!e) break; out.push(e); } if (!out.length) return;
          out.forEach((e, i) => { const o = aims[i % aims.length]; e.mode = 1; e.grow = big ? CRAFT.end.size * 0.8 : 1; const id = e.id;
            go(i * T.gap, () => { e.mode = 2; e.t = 0; e.from = e.m.position.clone(); e.foe = live(o) ? o : first(T.r) || o; e.h = rnd(0.45, 0.8); e.side = rnd(-0.18, 0.18); snd('throw', { gain: 0.3, rate: 1.25 + i * 0.07 }); });
            go(i * T.gap + T.fly, () => { e.mode = 3; e.t = 0; const q = e.foe; if (!live(q)) { crash(e); return; } fx('impact', mid(q, e.h), { color: P, size: 1.3 * Z * (big ? 1.4 : 1) }); hurt(q, (T.k * (big ? CRAFT.end.k : 1)) / CRAFT.force[J], { main: true, big: true }); if (i === out.length - 1) stop(); });
            go(i * T.gap + T.fly + T.stay, () => { if (e.id === id && e.on) { const q = e.foe, p = crash(e); for (const b of foes.slice()) if (b !== q && live(b) && far(b, p) < T.near * Z ** 0.5) hurt(b, T.chip); } if (i === out.length - 1) snd('crisp', { gain: 0.5, rate: 1.1 }); }); });
        },
        step(dt) {
          const m = me(), n = held().length, open = Math.min(0.46, 3 / Math.max(1, n)), L = 1 * Z ** 0.8; let i = 0; cam.getWorldDirection(_d); _d.y = 0; _d.normalize(); const ox = m.x + _d.x * 0.34, oz = m.z + _d.z * 0.34, oy = m.y + 1.05 + Math.sin(clock * 2.4) * 0.03;
          for (const e of list) {
            if (!e.on) continue; e.t += dt; const M = e.m; M.visible = true;
            if (e.mode < 2) { const a = (i++ - (n - 1) / 2) * open; e.a = e.fresh || e.mode ? (e.fresh = false, e.mode ? e.a : a) : damp(e.a, a, 12, dt); face(M, -e.a); const r = 0.72 + L * 0.42; M.position.set(ox, oy, oz).addScaledVector(_a.set(Math.sin(e.a), Math.cos(e.a), 0).applyQuaternion(cam.quaternion), r); M.scale.setScalar(L * pop(e.t) * (1 + 0.04 * Math.sin(clock * 6 + i))); M.visible = shown(); continue; }
            const f = e.foe, x = f.x, y = f.y + f.fig.height * e.h, z = f.z; if (e.mode === 2) { const u = clamp(e.t / T.fly, 0, 1); _d.set(x, y, z); M.position.lerpVectors(e.from, _d, u * 0.92); _d.sub(e.from); stick(M, _d.lengthSq() > 1e-4 ? _d : FRONT); e.dir = _d.clone().normalize(); M.scale.setScalar(L * 1.25 * e.grow); }
            else { if (!live(f)) { crash(e); continue; } const s = e.dir || FRONT; M.position.set(x - s.x * 0.42 * L + e.side, y - s.y * 0.42 * L, z - s.z * 0.42 * L); stick(M, s); M.scale.setScalar(L * 1.25 * e.grow * (1 + 0.06 * Math.sin(e.t * 60) * Math.exp(-e.t * 9))); }
          }
        }, off() { hide(list); hits = 0; },
      };
    },

    // ───────── 독: 중독된 적마다 독안개가 피어오르고, 쌓일수록 짙어져요. 쓰러지면 터져 곁으로 번지고, 스킬을 쓰면 한꺼번에 터져요 ─────────
    poison(T) {
      const N = view.low ? 8 : 14, tex = canvasTex(128, 128, (g) => { for (const [x, y, r] of [[64, 74, 46], [40, 62, 30], [88, 58, 32], [62, 38, 28]]) { const q = g.createRadialGradient(x, y, 1, x, y, r); q.addColorStop(0, 'rgba(255,255,255,.85)'); q.addColorStop(0.55, 'rgba(235,255,225,.5)'); q.addColorStop(1, 'rgba(190,230,170,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); } }); trash.push(tex);
      const g = keep(new THREE.PlaneGeometry(1, 1)), ink = mixed(C, '#3fae1e', 0.55), back = pool(N, g, { map: tex, color: mixed(ink, '#0d3a10', 0.4), vertexColors: false }, true), front = pool(N, g, { map: tex, color: ink, vertexColors: false }, true), booms = pool(10, g, { map: tex, color: mixed(C, '#d8ff7a', 0.5), vertexColors: false }, true);
      const seat = new WeakMap(); let gen = 0, n = 0, nt = 0; const fill = (f) => Math.sqrt(clamp(f.psn / H.tox.max[J], 0, 1));
      const puff = (p, size) => { const e = free(booms); if (!e) return; e.on = true; e.t = 0; e.size = size; e.m.position.copy(p); };
      return {
        get full() { return foes.some((f) => f.psn >= H.tox.max[J] * 0.9 && awake(f, T.r)); },
        kill(f, tox) { // 번지는 독은 field.js의 spill이 옮기고, 여기서는 그 구름이 터지며 곁을 쳐요. T.deep번까지 이어져요
          if (!(tox > 0) || gen >= T.deep || n >= T.most) return; n++; const was = gen + 1, p = at(f), R = T.near * Z; p.y += 0.7;
          go(0.1, () => { puff(p, R * 1.5); snd('poison', { gain: 0.25, rate: 1.3 - was * 0.1 }); gen = was; try { let i = 0; for (const o of foes.slice()) if (live(o) && far(o, p) < R) { if (i++ < 4) fx('flow', p, mid(o), { n: 5, color: '#8fd05a', secs: 0.3 }); hurt(o, T.burst[0] + T.burst[1] * tox); } } finally { gen = 0; } });
        },
        skill(k, f, big) {
          const list = foes.filter((o) => live(o) && o.psn > 0 && o.d < T.r * (big ? CRAFT.end.reach : 1)).sort((a, b) => b.psn - a.psn); if (!list.length) return;
          snd('poison', { gain: 0.6, rate: 0.8 }); snd('boom', { gain: 0.3, rate: 1.4 }); ringAt(me(), C, Math.min(T.r, 4 + list.length * 0.4) * 2, 0.4);
          list.forEach((o, i) => go(0.05 + Math.min(0.2, i * 0.02), () => { if (!live(o) || !(o.psn > 0)) return; const s = o.psn, w = fill(o), p = mid(o); o.psn = Math.ceil(s * T.left); if (i < 10) puff(p, (1.9 + 1.9 * w) * Z * (big ? 1.5 : 1)); if (i < 6) { fx('splash', at(o, 0.08), { color: '#a8f04a', size: (0.8 + w) * Z, secs: 0.35 }); fx('spark', p, { n: 6, color: '#d8ff7a', power: 1 }); } hurt(o, T.k * s * (big ? CRAFT.end.k : 1) / CRAFT.force[J], { main: i < 5, big: w > 0.5, blunt: true }); if (!i) stop(); }));
        },
        step(dt) {
          if ((nt -= dt) <= 0) { nt = 0.3; n = 0; } let i = 0;
          for (const f of foes) { if (i >= N) break; if (!live(f) || !(f.psn > 0) || f.d > 14) continue; let s = seat.get(f); if (!s) seat.set(f, s = { a: rnd(6), w: 0 }); s.w = damp(s.w, 0.25 + 0.75 * fill(f), 7, dt); const h = f.fig.height, w = s.w, b = back[i].m, c = front[i].m, q = Math.sin(clock * 2.2 + s.a), u = (clock * 0.55 + s.a) % 1; i++;
            face(b, q * 0.12); b.position.set(f.x, f.y + h * 0.5, f.z); b.scale.set((0.9 + 1.35 * w) * Z ** 0.5, (1 + 1.1 * w) * Z ** 0.5, 1); b.material.opacity = 0.25 + 0.6 * w; b.visible = true; // 몸을 감싼 짙은 안개
            face(c, -q * 0.3); c.position.set(f.x + q * 0.16, f.y + h * (0.55 + 0.75 * u), f.z).addScaledVector(_d.copy(cam.position).sub(c.position).normalize(), 0.35); const k = (0.5 + 0.9 * w) * (0.6 + 0.7 * u); c.scale.set(k, k, 1); c.material.opacity = (0.25 + 0.7 * w) * Math.sin(u * Math.PI); c.visible = true; } // 피어오르는 김
          for (; i < N; i++) back[i].m.visible = front[i].m.visible = false;
          for (const e of booms) if (e.on) { e.t += dt; const u = e.t / 0.38; if (u >= 1) { e.on = false; e.m.visible = false; continue; } face(e.m, e.size); const k = e.size * (0.35 + 0.75 * ease.out3(u)); e.m.scale.set(k, k, 1); e.m.material.opacity = 1 - u * u; e.m.visible = true; }
        }, off() { hide(back); hide(front); hide(booms); gen = n = 0; },
      };
    },

    // ───────── 비도: 던진 비도가 적의 몸에 꽂혀 남고, 쓰러지면 땅에 떨어져요. 스킬을 쓰면 모두 손으로 돌아오며 길목을 베어요 ─────────
    dart(T) {
      const half = [[0, 0.56], [0.125, 0.12], [0.04, 0.04], [0.04, -0.26], [0.1, -0.32], [0.1, -0.46]], g = keep(geo([[poly(grow(sym(half), 0.04)), mixed(C, DARK, 0.78), 0.9], [poly(sym(half)), C], [poly(sym([[0, 0.48], [0.055, 0.14], [0.02, 0.06]])), '#ffffff'], [band(0.03, 0.06, 0, TAU, 10).map(([x, y, z]) => [x, y - 0.39, z]), '#fff6d0']]));
      const all = view.low ? 14 : T.all, list = pool(all, g); const on = (f) => { let n = 0; for (const e of list) if (e.on && e.mode === 0 && e.foe === f) n++; return n; };
      const down = (e) => { const p = e.m.position; e.mode = 1; e.t = 0; e.y0 = p.y; e.x = p.x + rnd(-0.45, 0.45); e.z = p.z + rnd(-0.45, 0.45); e.y = F.ground(e.x, e.z); e.foe = null; e.tilt = rnd(-0.45, 0.45); };
      return {
        get full() { let n = 0, h = 0; for (const e of list) if (e.on && e.mode < 2) { n++; if (e.foe && heavy(e.foe)) h++; } return n >= all * 0.6 || h >= T.each; },
        hit(f) { if (on(f) >= T.each) return; let e = free(list); if (!e) { for (const b of list) if (b.mode === 1 && (!e || b.t > e.t)) e = b; if (!e) return; } const a = F.toward(f, me()) + rnd(-1.1, 1.1); e.on = true; e.mode = 0; e.t = 0; e.foe = f; e.a = a; e.h = rnd(0.36, 0.86); e.up = rnd(-0.1, 0.55); e.m.position.set(f.x + Math.sin(a) * 0.3, f.y + f.fig.height * e.h, f.z + Math.cos(a) * 0.3); },
        kill(f) { for (const e of list) if (e.on && e.mode === 0 && e.foe === f) down(e); },
        skill(k, f, big) {
          const m = me(), out = list.filter((e) => e.on && e.mode < 2 && far(e.m.position, m) < T.r), seen = new Map(), W = T.wide * (0.7 + 0.3 * Z) * (big ? CRAFT.end.reach : 1); if (!out.length) return; snd('throw', { gain: 0.6, rate: 0.8 }); snd('whirl', { gain: 0.35, rate: 1.5 });
          out.sort((a, b) => far(b.m.position, m) - far(a.m.position, m)).forEach((e, i) => {
            const p = e.m.position.clone(), d = far(p, m), secs = clamp(d / 20, 0.16, 0.36), wait = i * 0.012; e.mode = 2; e.t = -wait; e.secs = secs; e.from = p; e.foe = null; e.grow = big ? CRAFT.end.size * 0.8 : 1; e.bend = (i % 2 ? 1 : -1) * Math.min(0.9, d * 0.12);
            go(wait, () => { if (i < 12) fx('trail', p, mid(me(), 0.6), { color: i % 2 ? C : P, size: 0.5 * Z * e.grow, secs: 0.34 }); });
            const dx = m.x - p.x, dz = m.z - p.z, L = d * d || 1; for (const o of foes) { if (!live(o)) continue; const u = clamp(((o.x - p.x) * dx + (o.z - p.z) * dz) / L, 0, 1); if (Math.hypot(o.x - p.x - dx * u, o.z - p.z - dz * u) < W) go(wait + secs * u, () => again(seen, o, T.k * (big ? CRAFT.end.k : 1), T.more / T.k, T.cuts + 1)); }
          });
          go(0.12, stop); go(0.34, () => { fx('glint', me().fig.palm, { secs: 0.3, size: 1, color: P }); snd('draw', { gain: 0.4, rate: 1.4 }); });
        },
        step(dt) {
          const m = me(); for (const e of list) {
            if (!e.on) continue; e.t += dt; const M = e.m, L = 0.62 * Z ** 0.7; M.visible = true;
            if (e.mode === 0) { const f = e.foe; if (!live(f) || foes.indexOf(f) < 0) { if (f && !f.alive && f.hop > 0) down(e); else { e.on = false; M.visible = false; } continue; } const s = Math.sin(e.a), c = Math.cos(e.a), w = f.fig.height * 0.17; M.position.set(f.x + s * (w + L * 0.3), f.y + f.fig.height * e.h + e.up * 0.12, f.z + c * (w + L * 0.3)); stick(M, _d.set(-s, -e.up * 0.5, -c)); M.scale.setScalar(L * (1 + 0.3 * Math.exp(-e.t * 9))); }
            else if (e.mode === 1) { if (e.t > T.secs) { e.on = false; M.visible = false; continue; } const u = clamp(e.t / 0.3, 0, 1); M.position.set(e.x, e.y + L * 0.42 + (e.y0 - e.y) * (1 - u * u), e.z); stick(M, _d.set(e.tilt, -1, e.tilt * 0.6)); M.scale.setScalar(L * 1.1 * clamp((T.secs - e.t) * 3, 0, 1) * (1 + 0.06 * Math.sin(clock * 7 + e.x))); }
            else { const u = clamp(e.t / e.secs, 0, 1); if (u >= 1) { e.on = false; M.visible = false; continue; } _d.set(m.x, m.y + 1, m.z).sub(e.from); const b = Math.sin(u * Math.PI) * e.bend, n = Math.hypot(_d.x, _d.z) || 1; M.position.copy(e.from).addScaledVector(_d, u); M.position.x += (_d.z / n) * b; M.position.z -= (_d.x / n) * b; stick(M, _d.lengthSq() > 1e-4 ? _d : FRONT); M.scale.setScalar(L * 1.35 * e.grow); }
          }
        }, off() { hide(list); },
      };
    },

    // ───────── 창: 여럿을 꿰뚫거나 센 적을 찌르면 땅에 빛줄기가 남아요. 스킬을 쓰면 그 줄을 따라 창날이 솟아요 ─────────
    spear(T) {
      const R = [], L = []; for (let i = 0; i <= 8; i++) { const y = (i / 8) * 0.84, c = i % 2 ? 0.13 : -0.13, w = 0.3 * (0.5 + 0.5 * Math.min(1, i / 2)); R.push([c + w, y]); L.unshift([c - w, y]); } const bolt = [...R, [0.5, 0.85], [0, 1], [-0.5, 0.85], ...L], thin = (k) => bolt.map(([x, y]) => [x * k, 0.02 + y * 0.96]);
      const g = keep(geo([[poly(bolt.map(([x, y]) => [x * 1.5, y * 1.01])), mixed(C, DARK, 0.6), 0.45], [poly(bolt), C, 0.95], [poly(thin(0.42)), '#ffffff']]).rotateX(Math.PI / 2)), lines = pool(T.max, g, {}, true);
      const leaf = sym([[0, 1], [0.15, 0.62], [0.08, 0.42], [0.2, 0.34], [0.07, 0.28], [0.05, 0]]), g2 = keep(geo([[poly(grow(leaf, 0.03)), mixed(C, DARK, 0.65), 0.8], [poly(leaf), C], [poly(sym([[0, 0.92], [0.07, 0.6], [0.02, 0.1]])), '#ffffff']])), tips = pool(view.low ? 20 : 40, g2);
      let group = null; const long = T.long[J];
      const SPLAY = [0, 0.17, -0.17, 0.32, -0.32];
      function lay(x, z, a) { // 같은 쪽으로 거듭 찌르면 부챗살처럼 조금씩 벌려 놓아서, 몇 줄인지 보여요
        const taken = (b) => lines.some((o) => o.on && Math.abs(angDiff(o.yaw, b)) < 0.14 && Math.hypot(o.x - x, o.z - z) < 1.5), s = SPLAY.find((b) => !taken(a + b)), yaw = a + (s || 0); let e = free(lines); if (!e) for (const o of lines) if (!o.hold && (!e || o.t > e.t)) e = o; if (!e) return null; e.on = true; e.hold = false; e.t = 0; e.x = x; e.z = z; e.yaw = yaw; e.y = F.ground(x + Math.sin(yaw) * long * 0.5, z + Math.cos(yaw) * long * 0.5); return e; }
      const met = (e, w = T.wide) => lane(e, e.yaw, long, w);
      return {
        get full() { let n = 0; for (const e of lines) if (e.on && met(e).length) n++; return n >= T.max - 1; },
        hit(f, q, o) { if (o.main) { const m = me(); group = o.big ? null : { yaw: F.toward(m, f), x: m.x, z: m.z, n: heavy(f) ? 2 : 1 }; } else if (group) group.n++; }, // 셋째의 돌려 베기(big)는 줄을 안 남겨요
        skill(k, f, big) {
          if (big) { const aims = near(long).sort((a, b) => a.d - b.d); let n = lines.filter((e) => e.on && met(e).length).length; for (const o of aims) { if (n >= 3) break; n++; lay(me().x, me().z, F.toward(me(), o)); } }
          const seen = new Map(), out = lines.filter((e) => e.on && !e.hold && met(e, T.wide * 1.3).length).sort((a, b) => a.t - b.t), N = T.tips[J], G = (big ? CRAFT.end.size * 0.85 : 1) * Z; if (!out.length) return; snd('quake', { gain: 0.3, rate: 1.5 }); go(0.06, stop);
          out.forEach((e, i) => { const sx = Math.sin(e.yaw), cz = Math.cos(e.yaw), x = e.x, z = e.z, w = T.wide * (big ? CRAFT.end.reach : 1), box = { x, z, y: e.y }; e.hold = true; go(i * T.gap, () => { e.on = e.hold = e.m.visible = false; snd('zap', { gain: 0.25, rate: 1.2 + i * 0.1 }); });
            for (let j = 0; j < N; j++) { const u = ((j + 0.8) / N) * long, late = i * T.gap + j * 0.028; go(late, () => { const q = free(tips), X = x + sx * u, zz = z + cz * u; if (q) { q.on = true; q.t = 0; q.x = X; q.z = zz; q.y = F.ground(X, zz); q.h = (1.25 + 0.5 * (j / N)) * G; q.lean = rnd(-0.16, 0.16); } if (j % 2) fx('spark', V(X, box.y + 0.4, zz), { n: 4, color: P, power: 0.9 }); if (j === N - 1) fx('splash', V(X, box.y + 0.08, zz), { color: C, size: 1.1 * G, secs: 0.3 }); }); }
            for (const o of lane(box, e.yaw, long, w)) go(i * T.gap + 0.03 + 0.028 * N * clamp(far(o, box) / long, 0, 1), () => again(seen, o, T.k * (big ? CRAFT.end.k : 1), T.more / T.k, T.max)); });
        },
        step(dt) {
          if (group) { if (group.n > 1) lay(group.x, group.z, group.yaw); group = null; }
          for (const e of lines) { if (!e.on) continue; if ((e.t += dt) > T.secs && !e.hold) { e.on = false; e.m.visible = false; continue; } const u = clamp(e.t / 0.12, 0, 1); e.m.visible = true; e.m.position.set(e.x, e.y + 0.07, e.z); e.m.rotation.set(0, e.yaw, 0); e.m.scale.set(0.5 * Z * (1 + 0.14 * Math.sin(clock * 9 + e.yaw * 3) + 0.8 * (1 - u)), 1, long * u); e.m.material.opacity = clamp((T.secs - e.t) * 1.5, 0, 1); }
          for (const e of tips) { if (!e.on) continue; e.t += dt; const u = e.t / 0.44; if (u >= 1) { e.on = false; e.m.visible = false; continue; } const h = e.h * (u < 0.25 ? ease.back(u / 0.25) : 1 - ease.in2((u - 0.25) / 0.75)); e.m.visible = true; e.m.position.set(e.x, e.y, e.z); stick(e.m, _d.set(e.lean, 1, 0)); e.m.scale.set(e.h * 0.95, Math.max(0.01, h), 1); }
        }, off() { hide(lines); hide(tips); for (const e of lines) e.hold = false; group = null; },
      };
    },

    // ───────── 쌍검: 벨 때마다 적의 몸에 얼음이 자라요. 세 겹이면 꽁꽁 얼고, 스킬을 쓰면 산산조각 나며 곁을 쳐요 ─────────
    twin(T) {
      const deep = mixed(C, '#1f6ad0', 0.5), ring = (n, r, rad, h, lean, turn) => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU + turn, k = 0.8 + 0.4 * ((i * 7) % 3) / 2; return spike(Math.sin(a) * r, Math.cos(a) * r, rad, h * k, lean, deep, '#ffffff', 0.92); }).flat();
      const L = [null, ring(4, 0.36, 0.12, 0.42, 0.35, 0.4), [...ring(6, 0.38, 0.15, 0.72, 0.28, 0.1), ...ring(3, 0.2, 0.12, 0.5, 0.2, 0.9)], [...ring(7, 0.42, 0.19, 1.15, 0.22, 0.2), ...spike(0.01, 0, 0.5, 2.05, 0, deep, '#dff6ff', 0.42), ...ring(4, 0.2, 0.13, 1.5, 0.12, 0.6)]].map((q) => q && keep(geo(q)));
      const list = pool(T.most, L[1]), on = new Map(), left = pool(8, L[1]), lose = (e) => { e.on = false; e.m.visible = false; e.burst = 0; }; let sndT = 0;
      function ice(f) { let e = on.get(f); if (!e) { e = free(list); if (!e) return; e.on = true; e.n = 0; e.w = 0; e.last = -9; on.set(f, e); } if (clock - e.last < T.gap) return; e.last = clock; if (e.n > 2) return; e.n++; e.w = 0; e.m.geometry = L[e.n];
        if (e.n < 3) return; const held = !f.boss && !(f.dae && H.firm(f)); if (held) { f.stunT = Math.max(f.stunT || 0, T.freeze * (heavy(f) ? 0.5 : 1)); H.drop(f); } go(0.1, () => { if (live(f)) f.fig.flash('#9fe2ff', held ? T.freeze : 0.4); }); ringAt(f, P, 1.8 * Z, 0.3); if (clock - sndT > 0.15) { sndT = clock; snd('crisp', { gain: 0.3, rate: 0.85 }); } } // 보스는 얼음만 끼고 멈추지 않아요. 대두목은 기절과 같은 규칙(hunt_run.js의 firm)으로만 멈춰요. 얼면 깔아 둔 붉은 자리도 기절처럼 걷혀요. 푸른빛은 맞는 순간의 번쩍임이 지난 뒤에 켜요
      return {
        get full() { let n = 0; for (const [f, e] of on) if (e.n > 2 && live(f) && f.d < T.r) n += heavy(f) ? 3 : 1; return n > 2; },
        hit(f, q, o, dead) { if (!dead) ice(f); },
        kill(f, tox, by) { // 쓰러진 자리에 얼음 기둥이 남아요. 이것도 스킬에 깨져요
          if (by) return; const was = on.get(f), n = Math.min(3, (was ? was.n : 0) + 1); let e = free(left); if (!e) for (const o of left) if (!o.hold && (!e || o.w > e.w)) e = o; if (!e) return; e.on = true; e.hold = false; e.n = n; e.w = 0; e.x = f.x; e.y = F.ground(f.x, f.z); e.z = f.z; e.m.geometry = L[n]; e.m.rotation.y = rnd(6);
        },
        skill(k, f, big) {
          if (big && on.size < 2) for (const o of near(5).slice(0, 3)) { ice(o); const e = on.get(o); if (e) e.n = Math.max(e.n, 2); }
          const out = [...on].filter(([o, e]) => live(o) && !e.burst && o.d < T.r * (big ? CRAFT.end.reach : 1)).sort((a, b) => b[1].n - a[1].n), hit = new Map(), G = Z * (big ? 1.6 : 1), posts = left.filter((e) => e.on && !e.hold && far(e, me()) < T.r); if (!out.length && !posts.length) return; snd('crisp', { gain: 0.7, rate: 0.9 }); snd('crack', { gain: 0.5, rate: 1.2 }); go(0.05, stop);
          posts.forEach((e, i) => { const n = e.n, p = V(e.x, e.y + 0.08, e.z); e.hold = true; go(0.05 + i * 0.03, () => { e.on = e.hold = e.m.visible = false; if (i < 3) fx('crystal', p, { r: (0.5 + 0.3 * n) * G, h: (0.6 + 0.45 * n) * G, n: 4 + n * 2, secs: 0.06, color: C }); fx('splash', p, { color: P, size: (0.8 + 0.35 * n) * G, secs: 0.35 }); fx('spark', V(p.x, p.y + 0.9, p.z), { n: 6 + n * 2, color: '#ffffff', power: 1.1 }); for (const b of foes.slice()) if (live(b) && far(b, p) < T.near * G ** 0.7) { const c = hit.get(b) || 0; if (c > 2) continue; hit.set(b, c + 1); hurt(b, T.shard * (n + 1), { main: !c, blunt: true }); } }); });
          out.forEach(([o, e], i) => { const n = e.n; e.burst = 0.1; e.grow = 1 + 0.35 * G; go(Math.min(0.24, i * 0.03) + 0.05, () => { const p = at(o, 0.08); if (on.get(o) === e) { lose(e); on.delete(o); } hurt(o, T.k[n] * (big ? CRAFT.end.k : 1), { main: i < 6, big: n > 2, blunt: true });
            if (i < 3) fx('crystal', p, { r: (0.5 + 0.3 * n) * G, h: (0.6 + 0.45 * n) * G, n: 4 + n * 2, secs: 0.06, color: C }); if (i < 7) { fx('splash', p, { color: P, size: (0.7 + 0.35 * n) * G, secs: 0.35 }); fx('spark', V(p.x, p.y + 0.9, p.z), { n: 5 + n * 3, color: '#ffffff', power: 1.1 }); }
            for (const b of foes.slice()) if (b !== o && live(b) && far(b, p) < T.near * G ** 0.7) { const c = hit.get(b) || 0; if (c > 2) continue; hit.set(b, c + 1); hurt(b, T.shard * n); } }); });
        },
        step(dt) {
          tidy(on, lose); for (const [f, e] of on) { if (clock - e.last > T.secs) { lose(e); on.delete(f); continue; } e.w += dt; const k = (f.fig.height / 1.66) * (0.55 + 0.45 * pop(e.w, 0.18)) * (1 + 0.1 * (Z - 1)) * (e.burst ? e.grow : 1); e.m.visible = true; e.m.position.set(f.x, f.y + 0.02, f.z); e.m.rotation.y = f.yaw; e.m.scale.setScalar(k); }
          for (const e of left) { if (!e.on) continue; if ((e.w += dt) > T.secs && !e.hold) { e.on = false; e.m.visible = false; continue; } e.m.visible = true; e.m.position.set(e.x, e.y, e.z); e.m.scale.setScalar(0.95 * (1 + 0.1 * (Z - 1)) * pop(e.w, 0.18) * clamp((T.secs - e.w) * 3, e.hold ? 1 : 0, 1) * (e.hold ? 1.25 : 1)); }
        }, off() { hide(list); hide(left); on.clear(); for (const e of list) e.burst = 0; for (const e of left) e.hold = false; },
      };
    },

    // ───────── 권: 붙어서 이어 칠수록 두 주먹이 타올라요. 스킬을 쓰면 커다란 빛의 손바닥이 앞으로 나가요 ─────────
    fist(T) {
      const flame = [[0, 0.95], [0.1, 0.62], [0.24, 0.72], [0.26, 0.3], [0.38, 0.36], [0.36, -0.02], [0.24, -0.26], [0, -0.36], [-0.24, -0.26], [-0.36, 0], [-0.34, 0.42], [-0.22, 0.32], [-0.16, 0.66]], small = (k, y) => flame.map(([a, b]) => [a * k, b * k + y]);
      const F3 = [['#ff5a1e', '#ffb04a'], ['#ff7a1e', '#ffe27a'], ['#ffc02e', '#ffffff']].map(([a, b], i) => keep(geo([[poly(grow(flame, 0.06)), '#a81e10', 0.55], [poly(flame), a, 0.95], [poly(small(0.62, -0.05)), b], ...(i > 1 ? [[poly(small(0.34, -0.1)), '#fff6ff']] : [])])));
      const fires = pool(2, F3[0], { depthTest: false }), parts = [[-0.34, 0.3, -0.42, 0.74, 0.085], [-0.12, 0.36, -0.14, 0.92, 0.09], [0.1, 0.36, 0.13, 0.9, 0.088], [0.3, 0.28, 0.38, 0.72, 0.08], [0.36, -0.1, 0.66, 0.24, 0.09]], hand = [[-0.42, 0.34], [0.38, 0.34], [0.46, -0.05], [0.3, -0.46], [-0.28, -0.46], [-0.44, -0.1]], put = (w) => [poly(grow(hand, w)), ...parts.map(([a, b, c, d, r]) => poly(pill(a, b, c, d, r + w)))].flat();
      const palm = pool(2, keep(geo([[put(0.07), mixed(C, '#8a1408', 0.5), 0.8], [put(0), C], [put(-0.05), mixed(C, '#fff3c0', 0.75)], [band(0.1, 0.16, 0, TAU, 20).map(([x, y, z]) => [x, y - 0.06, z]), C]])), {}, true);
      let n = 0, t = 0, last = null, lit = 0; const tier = () => (n >= T.need[2] ? 3 : n >= T.need[1] ? 2 : n >= T.need[0] ? 1 : 0), spots = [() => me().fig.hand, () => me().fig.palm];
      return {
        get full() { return tier() > 2; }, wide: () => 1 + T.wide * tier(),
        hit(f, q, o) { if (!o.main) return; const was = tier(); n = last && far(last, f) > T.near ? 1 : n + 1; last = { x: f.x, z: f.z }; t = T.secs; const now = tier(); if (now > was) { lit = 1; snd('cue', { gain: 0.14 + now * 0.06, rate: 0.9 + now * 0.25 }); for (const s of spots) fx('glint', s(), { secs: 0.3, size: 0.5 + now * 0.2, color: '#ffd35a' }); } },
        kill(f, tox, by) { if (by) return; n++; t = Math.max(t, T.secs); },
        skill(k, f, big) {
          const g = Math.max(tier(), big ? 2 : 0), m = me(), e = free(palm); if (!g || !e) return; const yaw = live(f) ? F.toward(m, f) : m.yaw, L = T.long * (0.8 + 0.2 * Z) * (big ? 1.25 : 1), p = at(m), half = T.half[g] * (0.6 + 0.4 * Z) * (big ? CRAFT.end.reach : 1); n = 0; last = null;
          e.on = true; e.t = 0; e.p = p; e.yaw = yaw; e.long = L; e.size = (1.15 + 0.5 * g) * Z * (big ? 1.5 : 1); snd('palm', { gain: 0.8, rate: 1 - g * 0.06 }); snd('boom', { gain: 0.2 + g * 0.12, rate: 1.3 }); go(0.07, stop); ringAt(p, P, 2 + g, 0.3); fx('gale', V(p.x, p.y + 0.5, p.z), yaw, { long: L, wide: half * 2.2, secs: 0.36, color: C });
          for (const o of lane(p, yaw, L, half)) { const d = far(o, p); go(0.03 + 0.2 * clamp(d / L, 0, 1), () => { hurt(o, T.k[g] * (big ? CRAFT.end.k : 1), { main: true, big: g > 1, blunt: true }); if (live(o) && !o.boss) { const w = T.push[g] * (heavy(o) ? 0.35 : 1); F.shove(o, Math.sin(yaw) * w, Math.cos(yaw) * w); } }); }
        },
        step(dt) {
          if (t > 0 && (t -= dt) <= 0) { n = 0; last = null; } const g = tier(), see = g > 0 && shown(); lit = Math.max(0, lit - dt * 4);
          fires.forEach((e, i) => { e.m.visible = see; if (!see) return; spots[i]().getWorldPosition(e.m.position); e.m.geometry = F3[g - 1]; face(e.m, Math.sin(clock * 11 + i * 2) * 0.14); _d.copy(cam.position).sub(e.m.position).normalize(); e.m.position.addScaledVector(_d, 0.22); const s = [0, 0.5, 0.74, 1][g] * (0.9 + 0.1 * Z) * (1 + lit * 0.5); e.m.scale.set(s * (1 + 0.1 * Math.sin(clock * 17 + i)), s * (1.05 + 0.2 * Math.sin(clock * 23 + i * 3)), 1); });
          for (const e of palm) { if (!e.on) continue; e.t += dt; const u = clamp(e.t / 0.24, 0, 1), rest = (e.t - 0.24) / 0.2; if (rest >= 1) { e.on = false; e.m.visible = false; continue; } const r = 0.5 + (e.long - 0.5) * ease.out2(u), s = e.size * (0.55 + 0.45 * u) * (rest > 0 ? 1 + 0.25 * rest : 1); e.m.visible = true; e.m.position.set(e.p.x + Math.sin(e.yaw) * r, e.p.y + s * 0.55, e.p.z + Math.cos(e.yaw) * r); face(e.m); e.m.scale.set(s, s, 1); e.m.material.opacity = rest > 0 ? 1 - rest : 1; }
        }, off() { hide(fires); hide(palm); n = t = lit = 0; last = null; },
      };
    },

    // ───────── 도: 벨수록 칼이 달아오르며 길어져요. 스킬을 쓰면 그 길이를 한 번에 내리쳐 땅을 갈라요 ─────────
    dao(T) {
      const blade = [[-0.1, 0], [0.13, 0], [0.16, 0.45], [0.28, 0.78], [0.2, 0.9], [-0.06, 1], [-0.13, 0.7], [-0.12, 0.3]], slim = (k) => blade.map(([x, y]) => [0.03 + (x - 0.03) * k, 0.03 + y * 0.94]), B = [['#ff4a1e', '#ffa04a'], ['#ff6a1e', '#ffd86a'], ['#ff9a2e', '#ffffff']].map(([a, b]) => keep(geo([[poly(grow(blade, 0.045)), '#8a1408', 0.5], [poly(blade), a, 0.9], [poly(slim(0.5)), b, 0.95]])));
      const hot = pool(1, B[0], { depthTest: false }), great = pool(2, B[2], {}, true), R = [], L = []; for (let i = 0; i <= 9; i++) { const y = (i / 9) * 0.9, c = [0, 0.16, -0.1, 0.2, -0.18, 0.06, -0.2, 0.14, -0.08, 0.05][i], w = 0.34 * (1 - 0.5 * (i / 9)); R.push([c + w, y]); L.unshift([c - w, y]); } const rift = [...R, [0, 1], ...L];
      const seams = pool(2, keep(geo([[poly(rift.map(([x, y]) => [x * 1.5, y])), '#3a140c', 0.75], [poly(rift), '#ff5a1e'], [poly(rift.map(([x, y]) => [x * 0.45, 0.01 + y * 0.96])), '#fff0b0']]).rotateX(Math.PI / 2)), {}, true);
      let h = 0, w = 0, t = 0, tick = 0; const tone = () => (w > 0.75 ? 2 : w > 0.38 ? 1 : 0);
      return {
        get full() { return h > 0.95; }, wide: () => 1 + T.wide * h,
        hit(f, q, o) { h = Math.min(1, h + (o.main ? T.main : T.side)); t = T.secs; }, kill(f, tox, by) { if (by) return; h = Math.min(1, h + T.side * 2); t = T.secs; },
        skill(k, f, big) {
          const a = Math.max(h, big ? 0.6 : 0), m = me(), e = free(great), s = free(seams); if (a < 0.1 || !e || !s) return; const yaw = live(f) ? F.toward(m, f) : m.yaw, long = (T.reach[0] + T.reach[1] * a) * (0.75 + 0.25 * Z) * (big ? 1.25 : 1), half = (T.half[0] + T.half[1] * a) * (0.7 + 0.3 * Z) * (big ? CRAFT.end.reach : 1), p = at(m); h = 0;
          e.on = true; e.t = 0; e.p = p; e.yaw = yaw; e.long = long; e.fat = (1.5 + 1.3 * a) * (big ? 1.5 : 1); snd('swingBig', { gain: 0.8, rate: 0.7 });
          go(0.13, () => { s.on = true; s.t = 0; s.p = p; s.yaw = yaw; s.long = long; s.fat = half * 1.15; s.y = F.ground(p.x + Math.sin(yaw) * long * 0.5, p.z + Math.cos(yaw) * long * 0.5); stop(); F.shake(0.018 + 0.012 * a); snd('boom', { gain: 0.35 + 0.35 * a, rate: 1.05 }); snd('quake', { gain: 0.3 * a, rate: 1.3 });
            for (let r = 1.4, i = 0; r < long && i < 6; r += 1.5, i++) { const q = V(p.x + Math.sin(yaw) * r, 0, p.z + Math.cos(yaw) * r); q.y = F.ground(q.x, q.z) + 0.1; go(i * 0.02, () => { fx('splash', q, { color: i % 2 ? '#ffb04a' : C, size: half * 1.1, secs: 0.32 }); fx('spark', q, { n: 6, color: '#ffd86a', power: 1.2 }); }); }
            let i = 0; for (const o of lane(p, yaw, long, half)) { hurt(o, (T.k[0] + T.k[1] * a) * (big ? CRAFT.end.k : 1), { main: i++ < 6, big: true }); if (live(o) && !heavy(o)) F.shove(o, Math.sin(yaw) * 0.5, Math.cos(yaw) * 0.5); } });
        },
        step(dt) {
          if (t > 0) t -= dt; else h = Math.max(0, h - dt); w = damp(w, h, h > w ? 10 : 7, dt); const M = hot[0].m, m = me(), see = w > 0.06 && shown(); M.visible = see;
          if (see) { m.fig.hand.getWorldPosition(M.position); m.fig.tip.getWorldPosition(_d); _d.sub(M.position); const len = _d.length() * (1 + T.long * w) || 1; _d.normalize(); const low = F.ground(m.x, m.z) + 0.06; if (M.position.y + _d.y * len < low) { _d.y = (low - M.position.y) / len; const n = Math.hypot(_d.x, _d.z) || 1, s = Math.sqrt(Math.max(0, 1 - _d.y * _d.y)) / n; _d.x *= s; _d.z *= s; } stick(M, _d); M.geometry = B[tone()]; M.scale.set((0.85 + 0.8 * w) * (0.85 + 0.15 * Z) * (1 + 0.06 * Math.sin(clock * 19)), len, 1);
            if (w > 0.35 && !view.rest && (tick -= dt) <= 0) { tick = 0.16; fx('spark', V(M.position.x + _d.x * len * 0.85, M.position.y + _d.y * len * 0.85, M.position.z + _d.z * len * 0.85), { n: 2 + Math.round(2 * w), color: w > 0.75 ? '#ffe08a' : '#ff8a3a', power: 0.5 }); } } // 칼끝에서 튀는 불티
          for (const e of great) { if (!e.on) continue; e.t += dt; const u = clamp(e.t / 0.13, 0, 1), rest = (e.t - 0.2) / 0.16; if (rest >= 1) { e.on = false; e.m.visible = false; continue; } const a = (1 - ease.in2(u)) * 1.9 + 0.03; e.m.visible = true; e.m.position.set(e.p.x, e.p.y + 0.75 - 0.5 * u, e.p.z); stick(e.m, _d.set(Math.sin(e.yaw) * Math.cos(a), Math.sin(a), Math.cos(e.yaw) * Math.cos(a))); e.m.scale.set(e.fat, e.long * (0.55 + 0.45 * u), 1); e.m.material.opacity = rest > 0 ? 1 - rest : 1; }
          for (const e of seams) { if (!e.on) continue; e.t += dt; const u = e.t / 0.6; if (u >= 1) { e.on = false; e.m.visible = false; continue; } e.m.visible = true; e.m.position.set(e.p.x, e.y + 0.06, e.p.z); e.m.rotation.set(0, e.yaw, 0); e.m.scale.set(e.fat, 1, e.long); e.m.material.opacity = 1 - u * u; }
        }, off() { hide(hot); hide(great); hide(seams); h = w = t = 0; },
      };
    },

    // ───────── 활: 같은 적을 세 번 맞히면 표적이 붙어요. 스킬을 쓰면 표적마다 큰 화살이 하늘에서 한꺼번에 떨어져요 ─────────
    bow(T) {
      const ink = J === 5 ? '#2fe08a' : C, cross = [0, 1, 2, 3].map((i) => { const a = (i / 4) * TAU, s = Math.sin(a), c = Math.cos(a), p = (x, y) => [x * c + y * s, -x * s + y * c]; return poly([p(-0.07, 0.3), p(0.07, 0.3), p(0.035, 0.62), p(-0.035, 0.62)]); }).flat();
      const g = keep(geo([[band(0.35, 0.545), DARK, 0.5], [band(0.385, 0.51), ink], [band(0.425, 0.465), '#ffffff'], [cross, '#fff07a'], [band(0, 0.06, 0, TAU, 12), '#ff5a3c']])), max = T.max[J], rings = pool(max, g, { depthTest: false }), on = new Map(), n = new Map(), lose = (e) => { e.on = false; e.m.visible = false; e.shut = 0; }; let extra = 0;
      const aim = (f) => { if (on.has(f)) return true; const e = free(rings); if (!e) return false; e.on = true; e.t = 0; e.hop = 0; e.spent = false; on.set(f, e); n.delete(f); snd('cue', { gain: 0.16, rate: 1.7 }); return true; };
      return {
        get full() { let c = 0; for (const [f] of on) if (live(f) && f.d < T.r) c += heavy(f) ? max : 1; return c >= max; },
        hit(f, q, o, dead) { if (on.has(f)) return; const c = (n.get(f) || 0) + 1 + extra; extra = 0; n.set(f, c); if (c >= T.need && !dead) aim(f); },
        kill(f, tox, by) { // 표적이 쓰러지면 표적은 가까운 적에게 옮겨 가요. 세던 수도 같이 가요
          const e = on.get(f), c = n.has(f) ? n.get(f) : by ? 0 : 1; on.delete(f); n.delete(f); if (e && e.spent) { lose(e); return; } if (!e && !c) return; const o = next(f, (b) => on.has(b));
          if (!o) { if (e) lose(e); extra = Math.min(T.need - 1, extra + (e ? T.need : c)); } else if (e) { e.from = e.m.position.clone(); e.hop = 0.24; e.t = 0.2; on.set(o, e); n.delete(o); } else { const s = (n.get(o) || 0) + c; n.set(o, s); if (s >= T.need) aim(o); }
        },
        skill(k, f, big) {
          if (big) for (const o of near(T.r).sort((a, b) => a.d - b.d)) if (on.size < 3) aim(o);
          const out = [...on].filter(([o]) => live(o) && o.d < T.r), G = Z * (big ? 1.6 : 1), R = T.wide * (0.6 + 0.4 * Z) * (big ? CRAFT.end.reach : 1), hit = new Map(); if (!out.length) return; snd('throw', { gain: 0.6, rate: 0.7 });
          out.forEach(([o, e], i) => { e.shut = T.fall; e.spent = true; const q = at(o); fx('arrow', V(q.x + rnd(-1.2, 1.2), q.y + 9, q.z - 2.4), V(q.x, q.y + 0.25, q.z), { secs: T.fall, color: ink, size: 2.1 * G, stick: 0.3 });
            go(T.fall, () => { if (on.get(o) === e) { lose(e); on.delete(o); } const p = live(o) ? at(o) : q; if (!i) { stop(); F.shake(0.02); snd('boom', { gain: 0.6, rate: 1.1 }); } fx('splash', V(p.x, p.y + 0.08, p.z), { color: ink, size: R * 0.85, secs: 0.4 }); ringAt(p, '#fffbe0', R * 2, 0.34); if (i < 3) fx('burst', V(p.x, p.y + 0.05, p.z), { color: ink, size: R * 1.1, secs: 0.45 });
              hurt(o, T.k * (big ? CRAFT.end.k : 1), { main: true, big: true, blunt: true }); for (const b of foes.slice()) if (b !== o && live(b) && far(b, p) < R) { const c = hit.get(b) || 0; if (c > 1) continue; hit.set(b, c + 1); hurt(b, T.burst); } }); });
        },
        step(dt) {
          tidy(on, lose); tidy(n); for (const [f, e] of on) { e.t += dt; const k = 1.5 * (0.85 + 0.15 * Z) * clamp(f.fig.height / 1.66, 0.9, 1.5), u = clamp(e.t / 0.2, 0, 1); if (e.shut > 0) e.shut -= dt; if (e.hop > 0) e.hop -= dt; e.m.visible = true; leap(e, f.x, f.y + f.fig.height * 0.52, f.z); face(e.m, clock * 1.3); e.m.scale.setScalar(k * (2.4 - 1.4 * ease.out3(u)) * (e.shut > 0 ? 0.55 + 2 * e.shut : 1 + 0.06 * Math.sin(clock * 8))); }
        }, off() { hide(rings); for (const e of rings) e.shut = 0; on.clear(); n.clear(); extra = 0; },
      };
    },

    // ───────── 부채: 적이 쓰러진 자리에 작은 회오리가 남아요. 스킬을 쓰면 모두 달려가 큰 회오리 하나가 돼요 ─────────
    fan(T) {
      const deep = mixed(C, '#c0307a', 0.35), make = (w) => keep(geo([[helix(2.2, 0.2, 0.52, w * 1.5, 0.1), mixed(C, DARK, 0.5), 0.35], [helix(2.2, 0.2, 0.5, w, 0), deep, 0.95], [helix(2, 0.12, 0.4, w * 0.8, 2.1), '#ffffff', 0.95], [helix(1.6, 0.26, 0.56, w * 0.6, 4.2), C, 0.95]])), list = pool(T.max, make(0.17)), storms = pool(4, keep(geo([...[0, 1, 2, 3].map((i) => [helix(3.2, 0.16, 0.5, 0.11, i * 1.57), mixed(C, DARK, 0.45), 0.4]), ...[0, 1, 2, 3].map((i) => [helix(3.2, 0.16, 0.49, 0.075, i * 1.57 + 0.05), [deep, '#ffffff', C, P][i], 0.95]), [helix(2.4, 0.06, 0.3, 0.06, 0.8), '#ffffff', 0.9]])), {}, true);
      let turn = 0, hits = 0; function add(x, z) { let e = free(list); if (!e) for (const o of list) if (!o.to && (!e || o.t > e.t)) e = o; if (!e) return null; e.on = true; e.t = 0; e.x = x; e.z = z; e.y = F.ground(x, z); e.a = rnd(6); e.to = null; return e; }
      return {
        get full() { return list.every((e) => e.on); },
        hit(f, q, o) { if (o.main && heavy(f) && ++hits >= T.heavy) { hits = 0; const a = rnd(TAU); add(f.x + Math.sin(a) * 1.1, f.z + Math.cos(a) * 1.1); } }, // 센 적은 쉬이 쓰러지지 않아서, 칠 때마다 발치에 모여요
        kill(f, tox, by) { if (!by) add(f.x, f.z); },
        skill(k, f, big) {
          const t = thick(T.r, 3), m = me(), e = free(storms); if (!t || !e) return; while (big && list.filter((o) => o.on && !o.to).length < 3) if (!add(m.x + rnd(-1.5, 1.5), m.z + rnd(-1.5, 1.5))) break;
          const out = list.filter((o) => o.on && !o.to && far(o, m) < 16), n = out.length, p = at(t); if (!n) return; const R = (T.wide[0] + T.wide[1] * n) * (0.65 + 0.35 * Z) * (big ? CRAFT.end.reach : 1), hitK = (T.k[0] + T.k[1] * n) * (big ? CRAFT.end.k : 1); snd('whirl', { gain: 0.6, rate: 0.9 });
          for (const o of out) { o.to = p; o.from = { x: o.x, z: o.z }; o.t = 0; } go(T.run, () => { for (const o of out) { o.on = false; o.to = null; o.m.visible = false; } e.on = true; e.t = 0; e.x = p.x; e.y = p.y; e.z = p.z; e.r = R; e.h = (2.3 + 0.3 * n) * (0.7 + 0.3 * Z) * (big ? 1.4 : 1); stop(); ringAt(p, P, R * 2.2, 0.4); fx('petals', V(p.x, p.y + 0.8, p.z), { n: 10 + n * 2, r: R * 1.2, secs: 1, color: C }); fx('dust', at(p, 0.05), { n: 10, size: 1.2 }); snd('whirl', { gain: 0.7, rate: 0.7 }); });
          for (let i = 0; i < T.ticks; i++) go(T.run + 0.06 + (i * (T.blow - 0.15)) / T.ticks, () => { let c = 0; for (const o of foes.slice()) if (live(o) && far(o, p) < R + (heavy(o) ? 0.4 : 0.15)) hurt(o, hitK, { main: c++ < 2, big: !i, blunt: true }); });
        },
        step(dt) {
          turn += dt; for (const e of list) { if (!e.on) continue; e.t += dt; if (!e.to && e.t > T.secs) { e.on = false; e.m.visible = false; continue; } if (e.to) { const u = ease.in2(clamp(e.t / T.run, 0, 1)); e.x = e.from.x + (e.to.x - e.from.x) * u; e.z = e.from.z + (e.to.z - e.from.z) * u; } const k = (e.to ? 1 : pop(e.t, 0.25) * clamp((T.secs - e.t) * 2, 0, 1)) * Z ** 0.7; e.m.visible = true; e.m.position.set(e.x, e.y + 0.04, e.z); e.m.rotation.y = e.a - turn * 9; e.m.scale.set(1.05 * k, 1.1 * k * (1 + 0.06 * Math.sin(turn * 5 + e.a)), 1.05 * k); }
          for (const e of storms) { if (!e.on) continue; e.t += dt; const end = clamp((T.blow - e.t) * 4, 0, 1); if (e.t >= T.blow) { e.on = false; e.m.visible = false; continue; } const k = pop(e.t, 0.22); e.m.visible = true; e.m.position.set(e.x, e.y + 0.03, e.z); e.m.rotation.y = -turn * 13; e.m.scale.set(e.r * 1.9 * k, e.h * k, e.r * 1.9 * k); e.m.material.opacity = end;
            for (const f of foes) if (live(f) && !f.boss && !f.dae && !f.blow && f.mode !== 'idle') { const d = far(f, e); if (d > 0.5 && d < e.r + 2) { const s = (T.pull * dt * (heavy(f) ? 0.3 : 1)) / d; F.slide(f, (e.x - f.x) * s, (e.z - f.z) * s); } } } // 적만 끌려가요. 대두목과 큰 공격을 하는 적은 제자리예요
        }, off() { hide(list); hide(storms); for (const e of list) e.to = null; hits = 0; },
      };
    },

    // ───────── 소환: 영물과 함께 문 적에게 발톱 자국이 새겨져요. 스킬을 쓰면 무리가 한꺼번에 달려들어요 ─────────
    beast(T) {
      const claw = (x, k) => { const a = [], b = []; for (let i = 0; i <= 8; i++) { const u = i / 8, w = 0.075 * Math.sin(Math.PI * (0.08 + 0.84 * u)), c = x + 0.16 * Math.sin(u * Math.PI) - u * 0.3, y = (0.55 - u * 1.1) * k; a.push([c + w, y]); b.unshift([c - w, y]); } return [...a, ...b]; }, rows = [claw(0.12, 1), claw(0.42, 0.85), claw(-0.18, 0.85)];
      const L = [null, 1, 2, 3].map((n) => n && keep(geo([...rows.slice(0, n).map((r) => [poly(grow(r, 0.045)), DARK, 0.7]), ...rows.slice(0, n).map((r) => [poly(r), n > 2 ? '#ffb82e' : C]), ...rows.slice(0, n).map((r) => [poly(r.map(([x, y], i) => [x + (i < 9 ? -0.035 : 0.035) * 0.9, y * 0.86])), '#ffffff'])])));
      const list = pool(view.low ? 10 : 16, L[1], { depthTest: false }), on = new Map(), lose = (e) => { e.on = false; e.m.visible = false; }, mark = (f, n = 1) => { let e = on.get(f); if (!e) { e = free(list); if (!e) return; e.on = true; e.n = 0; e.hop = 0; e.spent = false; on.set(f, e); } if (e.n >= T.need) return; e.n = Math.min(T.need, e.n + n); e.t = 0; e.m.geometry = L[e.n]; }; let extra = 0;
      return {
        get full() { let n = 0; for (const [f, e] of on) if (e.n >= T.need && live(f) && f.d < T.r) n += heavy(f) ? 3 : 1; return n > 2; },
        hit(f) { mark(f, 1 + extra); extra = 0; },
        kill(f, tox, by) { // 자국은 가까운 적에게 옮겨 가요
          const e = on.get(f); if (!e) { const o = !by && next(f, (b) => on.has(b) && on.get(b).n >= T.need); if (o) mark(o); return; } on.delete(f); if (e.spent) { lose(e); return; } const o = next(f, (b) => on.has(b) && on.get(b).n >= T.need); if (!o) { extra = Math.min(T.need - 1, extra + e.n); lose(e); return; }
          if (on.has(o)) { mark(o, e.n); lose(e); } else { e.from = e.m.position.clone(); e.hop = 0.24; e.t = 0.16; on.set(o, e); }
        },
        skill(k, f, big) {
          if (big && on.size < 3) for (const o of near(T.r).slice(0, 3)) mark(o, 2);
          const m = me(), out = [...on].filter(([o]) => live(o) && o.d < T.r).sort((a, b) => b[1].n - a[1].n || a[0].d - b[0].d).slice(0, T.most[J]), set = T.kinds[J], G = (0.62 + 0.3 * Z) * (big ? 1.5 : 1); if (!out.length) return; snd('roar', { gain: 0.5, rate: 1.25 });
          out.forEach(([o, e], i) => { e.spent = true; const n = e.n, kind = set[i % set.length], a = F.toward(o, m) + (i % 2 ? 1 : -1) * rnd(0.3, 1.1), r = rnd(2.4, 3.2), high = kind === 'bird' || kind === 'dragon' ? 2 : 0; fx('beast', V(o.x + Math.sin(a) * r, o.y + high, o.z + Math.cos(a) * r), V(o.x, o.y + (high ? 0.7 : 0), o.z), { kind, secs: T.fly, size: G * (0.75 + 0.12 * n), color: KIN[kind], stay: 0.12 });
            go(T.fly + (i % 3) * 0.02, () => { if (on.get(o) === e) { lose(e); on.delete(o); } if (!i) { stop(); snd('hitBig', { gain: 0.6, rate: 0.9 }); } if (!live(o)) return; const p = mid(o), s = (1.1 + 0.4 * n) * G; for (let j = -1; j < 2; j++) if (i < 5) fx('slash', V(p.x + j * 0.24, p.y, p.z), { angle: -1.15, size: s, color: n > 2 ? '#ffc93a' : C, secs: 0.24, width: 0.9 }); fx('impact', p, { color: KIN[kind], size: 1 + 0.25 * n }); hurt(o, T.k * n * (big ? CRAFT.end.k : 1), { main: true, big: n > 2, blunt: true }); }); });
        },
        step(dt) {
          tidy(on, lose); for (const [f, e] of on) { e.t += dt; const k = 0.8 * (0.85 + 0.15 * Z) * clamp(f.fig.height / 1.66, 0.9, 1.5) * (e.n > 2 ? 1.12 + 0.07 * Math.sin(clock * 10) : 1); if (e.hop > 0) e.hop -= dt; e.m.visible = f.d < 14; leap(e, f.x, f.y + f.fig.height * 0.55, f.z); face(e.m, -0.2); e.m.scale.setScalar(k * (1.7 - 0.7 * ease.out3(clamp(e.t / 0.16, 0, 1)))); }
        }, off() { hide(list); on.clear(); extra = 0; },
      };
    },
  };

  // ───────── 바꿔 끼우기 ─────────
  const safe = (fn) => { try { fn(); } catch (e) { report(e, '기술의 결'); } }; // 여기서 잘못돼도 싸움은 이어져요
  function wipe() { era++; mine = null; if (E) E.off(); }
  function scrap() { wipe(); E = null; for (const o of trash.splice(0)) { if (o.isMesh) scene.remove(o); else o.dispose(); } }
  function fit() { // 캐릭터나 직업이 바뀌면 그 캐릭터의 것으로 새로 만들어요
    const k = H.way() + S.job; if (k === key) return; scrap(); key = k; J = clamp(S.job, 0, 5); C = H.tint(); P = mixed(C, '#ffffff', 0.55); Z = CRAFT.size[J]; const w = H.way(); if (MAKE[w]) E = MAKE[w](CRAFT[w]);
  }
  let duel = false; // 보스와 싸우는 중인지. 보스가 들어서거나 나가면 쌓인 것을 비워요
  return {
    hit(f, q, o, src, dead) { if (!CRAFT.on || !E) return; if (o.by) { mine = dead ? f : null; return; } if (src === 1 && !o.zap && q.of !== false && E.hit) safe(() => E.hit(f, q, o, dead)); },
    kill(f, tox) { if (!CRAFT.on || !E) return; const by = mine === f; mine = null; if (E.kill) safe(() => E.kill(f, tox, by)); },
    skill(k, f, nth) { if (CRAFT.on && E) safe(() => E.skill(k, f, nth > 3)); },
    step(dt, on) { if (!CRAFT.on) return; clock += dt; if (!on) { if (key) { scrap(); key = ''; } return; } safe(() => { fit(); const now = foes.some((f) => f.boss && f.alive); if (now !== duel) { duel = now; wipe(); } if (E) E.step(dt); }); },
    off: wipe, wide: () => (CRAFT.on && E && E.wide ? E.wide() : 1), get full() { return !!(CRAFT.on && E && E.full); },
  };
}
