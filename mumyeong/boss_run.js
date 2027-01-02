// 보스전의 움직임: 바닥에 그리는 큰 기술 열한 가지, 무력화 게이지, 마지막 발악, 그리고 자동 사냥이 피하는 길.
// 들판(field.js)이 보스와 싸우는 동안 매 프레임 불러요. 몸을 움직이는 도구(B)는 들판의 것을 그대로 써요. 누가 무엇을 쓰는지와 숫자는 모두 boss_kit.js에 있어요
import { THREE, S, V, view, TAU, KIT, clamp, rnd, chance, angDiff } from './core.js';
import { BRAWL as N, SHAPE, FAST, kitOf } from './boss_kit.js';
import { DEPTH } from './depth.js';

const SEG = 48, LAY = 5, NV = (SEG + 1) * (LAY + 1), POOL = 20;   // 자리 하나의 그물: 긴 쪽과 넓은 쪽의 칸, 한꺼번에 깔 수 있는 수
const CELL = 0.8, SIDE = 46, FINE = 0.4, MANY = 92;                // 바닥 높이와 막힌 곳을 적어 두는 표. 보스 자리에서 18 m까지예요
const RED = '#ff3b1f', GLOW = 0.24;                                // 붉은 자리의 색, 터진 뒤 번쩍이는 시간(초)

// ───────── 바닥에 눕는 붉은 자리. 땅의 높낮이를 따라 휘어요 ─────────
const VERT = `
attribute vec4 aE;
attribute float aF;
varying vec4 vE;
varying float vF;
void main() {
  vE = aE; vF = aF;
  vec4 p = modelViewMatrix * vec4(position, 1.0), n = projectionMatrix * vec4(p.xy, p.z + 0.2, 1.0);
  gl_Position = projectionMatrix * p;
  gl_Position.z = n.z / n.w * gl_Position.w;
}`; // 깊이만 20 cm 앞으로 당겨서, 땅에 조금 묻힌 데도 보여요
const FRAG = `
uniform vec3 uC, uH;
uniform float uK, uL, uD, uA;
varying vec4 vE;
varying float vF;
void main() {
  float e = min(min(vE.x, vE.y), min(vE.z, vE.w)), rim = 1.0 - smoothstep(0.05, 0.11, e);
  float full = step(vF, uK), front = full * smoothstep(uK - 0.09, uK, vF);
  float a = mix(0.2 + 0.25 * full + 0.22 * front, 0.09, uD);
  a = mix(max(a, rim * mix(0.9, 0.5, uD)) * uA, 0.8 * uL, step(0.001, uL));
  gl_FragColor = vec4(mix(uC, uH, step(0.001, uL)), a);
  #include <colorspace_fragment>
}`; // uK 찬 몫, uD 아직 차례가 아니면 1, uL 터지는 빛, uA 막 나타날 때 옅게

function makeZones(scene, high, many = POOL, hue = RED) { // high(x, z): 그 자리의 바닥 높이
  const ix = new Uint16Array(SEG * LAY * 6), list = []; let c = 0;
  for (let i = 0; i < SEG; i++) for (let j = 0; j < LAY; j++) { const a = i * (LAY + 1) + j, b = a + LAY + 1; for (const v of [a, b, a + 1, a + 1, b, b + 1]) ix[c++] = v; }
  const index = new THREE.BufferAttribute(ix, 1), attr = (n) => { const a = new THREE.BufferAttribute(new Float32Array(NV * n), n); a.setUsage(THREE.DynamicDrawUsage); return a; };
  for (let i = 0; i < many; i++) {
    const g = new THREE.BufferGeometry(), u = { uC: { value: new THREE.Color(hue) }, uH: { value: new THREE.Color('#fff') }, uK: { value: 0 }, uL: { value: 0 }, uD: { value: 0 }, uA: { value: 0 } };
    g.setIndex(index); g.setAttribute('position', attr(3)); g.setAttribute('aE', attr(4)); g.setAttribute('aF', attr(1));
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, toneMapped: false, fog: false }));
    m.frustumCulled = false; m.renderOrder = 2; m.visible = false; scene.add(m); list.push({ m, g, u, on: false, glow: 0, p: null });
  }
  function lay(p) { // 그물을 자리 모양대로 펴요
    const z = p.net, P = z.g.attributes.position.array, E = z.g.attributes.aE.array, F = z.g.attributes.aF.array, y = high(p.x, p.z); let k = 0;
    for (let i = 0; i <= SEG; i++) {
      const u = i / SEG, sn = p.long ? p.s : Math.sin(u * TAU), cs = p.long ? p.c : Math.cos(u * TAU);
      for (let j = 0; j <= LAY; j++, k++) {
        const w = j / LAY, al = p.long ? p.long * u : p.r0 + (p.r - p.r0) * w, si = p.long ? p.wide * (2 * w - 1) : 0, x = sn * al + cs * si, d = cs * al - sn * si, e = k * 4; // al: 길이를 따라(둥근 것은 가운데에서), si: 옆으로
        P[k * 3] = x; P[k * 3 + 1] = high(p.x + x, p.z + d) - y + 0.07; P[k * 3 + 2] = d;
        if (p.long) { E[e] = p.wide - si; E[e + 1] = p.wide + si; E[e + 2] = al; E[e + 3] = p.long - al; F[k] = p.fill ? 1 - w : u; } else { E[e] = p.r - al; E[e + 1] = p.r0 ? al - p.r0 : 9; E[e + 2] = E[e + 3] = 9; F[k] = p.fill < 0 ? 1 - w : w; }
      }
    }
    z.m.position.set(p.x, y, p.z); for (const n of ['position', 'aE', 'aF']) z.g.attributes[n].needsUpdate = true;
  }
  const mine = (p) => (p.net && p.net.p === p ? p.net : null), drop = (z) => { z.on = false; z.glow = 0; z.p = null; z.m.visible = false; };
  return {
    show(p) { const z = list.find((q) => !q.on) || list.find((q) => q.glow > 0) || list[0]; z.on = true; z.glow = 0; z.p = p; p.net = z; z.u.uK.value = z.u.uL.value = z.u.uD.value = z.u.uA.value = 0; lay(p); z.m.visible = true; },
    lay(p) { if (mine(p)) lay(p); },
    fill(p, k, dim) { const z = mine(p); if (z) { z.u.uK.value = k; z.u.uD.value = dim ? 1 : 0; } },
    pop(p, color) { const z = mine(p); if (z) { z.glow = GLOW; z.u.uH.value.set(color); z.u.uL.value = 1; } p.net = null; }, // 터졌어요. 속성 빛깔로 번쩍이고 사라져요
    clear() { for (const z of list) drop(z); },
    step(dt) { for (const z of list) { if (!z.on) continue; if (z.u.uA.value < 1) z.u.uA.value = Math.min(1, z.u.uA.value + dt * 9); if (z.glow > 0) { z.glow -= dt; z.u.uL.value = Math.max(0.002, z.glow / GLOW); if (z.glow <= 0) drop(z); } } },
  };
}

// ───────── 자리의 모양 ─────────
// 둥근 것: r0이 있으면 가운데가 빈 고리. fill이 1이면 안에서 밖으로, -1이면 밖에서 안으로 차요
const disc = (x, z, r, r0 = 0, fill = 1) => ({ x, z, r, r0, yaw: 0, s: 0, c: 1, long: 0, wide: 0, fill, net: null, off: false });
// 곧은 것: wide는 반폭. fill이 0이면 길이를 따라, 1이면 옆에서 차요
const strip = (x, z, yaw, long, wide, fill = 0) => ({ x, z, r: 0, r0: 0, yaw, s: Math.sin(yaw), c: Math.cos(yaw), long, wide, fill, net: null, off: false });
function inside(p, x, z, m) { // 그 자리 안인지. m만큼 넓혀서 봐요
  if (p.off) return false; const dx = x - p.x, dz = z - p.z;
  if (p.long) { const u = dx * p.s + dz * p.c, v = dx * p.c - dz * p.s; return u > -m && u < p.long + m && v > -p.wide - m && v < p.wide + m; }
  const d = Math.hypot(dx, dz); return d < p.r + m && (!p.r0 || d > p.r0 - m);
}
const within = (ps, x, z, m = 0) => { for (let i = 0; i < ps.length; i++) if (inside(ps[i], x, z, m)) return true; return false; };

const ORDER = (() => { const a = []; for (let j = 0; j < SIDE; j++) for (let i = 0; i < SIDE; i++) { const d = Math.hypot(i - SIDE / 2, j - SIDE / 2) * CELL; if (d < 10.5) a.push([d, i, j]); } return a.sort((p, q) => p[0] - q[0]); })(); // 바닥 높이를 미리 재 두는 차례. 가운데부터

export function makeBrawl(B) {
  const { fx, ui, snd, shake, toward, gapOf, panOf, turnTo, speedTo, glide, setLoop } = B;
  let zones = null, st = null, cur = null, fly = null, plan = null, warmAt = 0, tail = null, fires = null; const burns = []; // tail: 지옥에서 큰 기술 끝에 이어지는 빠른 기술, fires와 burns: 불씨의 그림과 지금 타는 불씨.
  // st: 지금 싸움, cur: 지금 쓰는 큰 기술, fly: 보스가 뛰어오른 길, plan: 자동 사냥이 뛰어갈 자리
  const vel = { x: 0, z: 0, px: 0, pz: 0 }, home = { x: 0, z: 0, y: 0, wild: false }, tall = new Float32Array(SIDE * SIDE), walls = new Uint8Array(MANY * MANY);

  // ───────── 땅 ─────────
  function survey(b, wild) { home.x = b.hx; home.z = b.hz; home.y = B.world.groundY(b.hx, b.hz); home.wild = wild; tall.fill(NaN); walls.fill(0); warmAt = 0; }
  function cell(i, j) { // 걷는 땅은 낮은 단이든 비탈이든 제 높이 그대로, 방 밖의 벼랑과 벽은 보스 쪽 옆 칸의 높이에 맞춰요
    i = clamp(i, 0, SIDE - 1); j = clamp(j, 0, SIDE - 1); const k = j * SIDE + i, v = tall[k]; if (v === v) return v;
    const x = home.x + (i - SIDE / 2) * CELL, z = home.z + (j - SIDE / 2) * CELL, y = B.world.groundY(x, z), p = Math.sign(SIDE / 2 - i), q = Math.sign(SIDE / 2 - j), out = !home.wild && (p || q) && B.world.blocked(x, z), at = out ? cell(i + p, j + q) : home.y;
    return (tall[k] = Number.isFinite(y) ? clamp(y, at - (out ? 0.2 : 3), at + (out ? 0.3 : 3)) : at);
  }
  function high(x, z) { const u = (x - home.x) / CELL + SIDE / 2, w = (z - home.z) / CELL + SIDE / 2, i = Math.floor(u), j = Math.floor(w), a = u - i, c = w - j; return (cell(i, j) * (1 - a) + cell(i + 1, j) * a) * (1 - c) + (cell(i, j + 1) * (1 - a) + cell(i + 1, j + 1) * a) * c; }
  function shut(x, z) { // 막힌 곳인지. 한 번 물어본 자리는 적어 둬요
    const i = Math.round((x - home.x) / FINE) + MANY / 2, j = Math.round((z - home.z) / FINE) + MANY / 2; if (i < 0 || j < 0 || i >= MANY || j >= MANY) return B.world.blocked(x, z);
    const k = j * MANY + i; if (!walls[k]) walls[k] = B.world.blocked(home.x + (i - MANY / 2) * FINE, home.z + (j - MANY / 2) * FINE) ? 2 : 1; return walls[k] === 2;
  }
  const on = (x, z, up = 0.08) => V(x, high(x, z) + up, z);

  // ───────── 차례와 예고 ─────────
  function deck(half) { // 큰 기술 하나, 잔 공격 하나. 체력이 절반 아래면 새 기술과 그의 비기가 맨 앞에 끼어요
    const D = st.D, k = st.kit, L = [], main = half && k.more ? [k.more, ...k.base] : k.base;
    main.forEach((id, i) => { const n = main.length > k.base.length ? i - 1 : i, m = n < 0 && D.sign ? D.sign : D.moves[(n + D.moves.length) % D.moves.length]; L.push(id); if (m) L.push(m); });
    if (k.light) { const m = half && D.sign ? D.sign : D.moves[1]; if (m) L.push(m); } return L;
  }
  function exit(ps, m = 0.12, far = 6) { // 이 자리들에서 벗어나는 가장 짧은 길(m)
    const me = B.me; if (burns.length) ps = ps.concat(burns); if (!within(ps, me.x, me.z, m)) return 0; let best = far; // 타는 불씨도 함께 피할 길이에요
    for (let k = 0; k < 24; k++) { const s = Math.sin((k / 24) * TAU), c = Math.cos((k / 24) * TAU); for (let r = 0.2; r < best; r += 0.2) { const x = me.x + s * r, z = me.z + c * r; if (shut(x, z)) break; if (!within(ps, x, z, m)) { best = r; break; } } }
    return best;
  }
  const lead = (ps, base, first = false) => Math.min(N.most, Math.max(base * (st.half ? 0.92 : 1), (first ? N.lead : N.next) + exit(ps) / N.run, behind(ps))); // 예고의 길이. 빠져나갈 틈은 늘 있어요
  const behind = (ps) => { let t = 0; if (tail && tail.pre.t > 0) t = tail.pre.t + N.next + Math.max(exit(ps), exit(ps.concat(tail.pre.parts)) < 6 ? 0 : 1) / N.run; return t; }; // 앞선 큰 기술이 터진 뒤에도 빠져나갈 틈이 남게 늦춰요
  const when = (h, t, fn) => { h.todo.push({ t, fn }); if (t > h.end) h.end = t; };
  // 타격 하나. secs초 뒤에 parts가 한꺼번에 터져요. boom은 터지는 그림과 이어지는 타격, o.from은 이만큼 남았을 때부터 차오르는 시간
  function beat(h, parts, secs, k, boom, o = {}) {
    const q = { parts, own: h, t: secs, secs, from: o.from || secs, k, boom, dodge: o.dodge === undefined ? chance(N.dodge) : o.dodge, react: o.react === undefined ? rnd(N.react[0], N.react[1]) : o.react, spare: rnd(N.spare[0], N.spare[1]), on: false, was: false, follow: null };
    for (const p of parts) if (!p.off) zones.show(p); h.beats.push(q); return q;
  }
  const act = (clip, wind, hold) => { st.b.fig.play(clip, hold === undefined ? { wind } : { wind, hold }); };
  function hop(x, z, secs, up) { const b = st.b; fly = { x0: b.x, z0: b.z, x, z, t: 0, secs, up }; b.v = b.ix = b.iz = 0; if (b.fig.squash) b.fig.squash(0.8); fx('dust', on(b.x, b.z), { n: 10, size: 1.1 }); snd('swing', { gain: 0.5, rate: 0.75, pan: panOf(b) }); }

  // ───────── 자리 고르기 ─────────
  function aim(t) { // 주인공이 t초 뒤에 있을 자리. 벽 너머로는 가지 않아요
    const me = B.me, d = Math.hypot(vel.x, vel.z) * t, k = t * (d > 3.4 ? 3.4 / d : 1);
    for (let q = 1; q > 0; q -= 0.25) { const x = me.x + vel.x * k * q, z = me.z + vel.z * k * q; if (!shut(x, z)) return { x, z }; } return { x: me.x, z: me.z };
  }
  function near(r) { const me = B.me; for (let k = 0, a = rnd(TAU); k < 8; k++, a += 0.785) { const x = me.x + Math.sin(a) * r, z = me.z + Math.cos(a) * r; if (!shut(x, z)) return { x, z }; } return { x: me.x, z: me.z }; }
  function room(x, z, r, a) { // (x, z)에서 r만큼 떨어진 터. a 쪽부터 찾고, 방 밖으로는 안 나가요
    for (const q of [r, r * 0.8]) for (const t of [0, 0.45, -0.45, 0.9, -0.9, 1.4, -1.4, 2, -2, 2.7, -2.7]) { const u = x + Math.sin(a + t) * q, v = z + Math.cos(a + t) * q; if (!shut(u, v) && Math.hypot(u - home.x, v - home.z) < (st.kit.light ? 12 : 8.2) && B.clear(st.b.x, st.b.z, u, v)) return { x: u, z: v }; } return null;
  }
  function across(prev) { // 땅을 가를 방향. 돌려주는 각은 선에서 주인공 쪽을 봐요. 건너편에 설 자리가 있어야 하고, 되도록 그쪽에서도 보스를 칠 수 있어야 해요
    const me = B.me, b = st.b, a0 = rnd(TAU); let best = a0, bs = 1e9;
    for (let k = 0; k < 14; k++) {
      const a = a0 + (k / 14) * TAU, s = Math.sin(a), c = Math.cos(a); let v = rnd(0.6);
      for (const r of [0.6, 1.2, 1.7, 2.3]) if (shut(me.x - s * r, me.z - c * r)) v += 5;
      if (prev !== null) v += Math.max(0, 1.9 - Math.abs(angDiff(prev, a))) * 3; // 방금 건너온 쪽으로 되돌려 보내요
      if ((b.x - me.x) * s + (b.z - me.z) * c > -SHAPE.half.side) v += 0.5;
      if (v < bs) { bs = v; best = a; }
    }
    return best;
  }
  function web(n) { // 주인공을 지나는 금 하나와 그 곁의 금들. 가까이에 서 있을 틈이 꼭 있어요
    const me = B.me, M = SHAPE.slits; let best = null, bs = 1e9;
    for (let k = 0; k < 10 && bs > 0.5; k++) {
      const a0 = rnd(TAU), ps = Array.from({ length: n }, (_, i) => { const a = a0 + (i * Math.PI) / n + rnd(-0.16, 0.16), o = i ? rnd(0.7, 2.3) * (i % 2 ? 1 : -1) : 0, s = Math.sin(a), c = Math.cos(a); return strip(me.x + c * o - (s * M.long) / 2, me.z - s * o - (c * M.long) / 2, a, M.long, M.wide); });
      const out = exit(ps, 0.28), v = out > 1.7 ? 9 + out : Math.abs(out - 1); if (v < bs) { bs = v; best = ps; }
    }
    return best;
  }
  function trail(n) { // 보스가 지나갈 꺾은선. 첫 줄은 주인공을 지나고, 나머지는 그 곁을 스치며 얽혀요
    const me = B.me, b = st.b; let best = null, bs = 1e9;
    for (let k = 0; k < 10 && bs > 0.6; k++) {
      const pts = [{ x: b.x, z: b.z }], ps = [];
      for (let i = 0; i < n; i++) {
        const p = pts[i], dx = me.x - p.x, dz = me.z - p.z, d = Math.hypot(dx, dz), yaw = d < 0.5 ? rnd(TAU) : Math.atan2(dx, dz) + (i ? Math.atan2(rnd(0.5, 1.5) * (chance(0.5) ? 1 : -1), Math.max(1, d)) : 0), most = d + (i === n - 1 ? 1.5 : rnd(2.4, 3.4)), s = Math.sin(yaw), c = Math.cos(yaw); let long = 0.4;
        while (long < most && !shut(p.x + s * (long + 0.3), p.z + c * (long + 0.3))) long += 0.3;
        ps.push(strip(p.x, p.z, yaw, long, SHAPE.zigzag.wide)); pts.push({ x: p.x + s * long, z: p.z + c * long });
      }
      const out = exit(ps), v = Math.abs(out - 1.2) + (ps.some((p) => p.long < 1.6) ? 3 : 0) + (out > 2.3 ? 6 : 0); if (v < bs) { bs = v; best = { pts, ps }; }
    }
    return best;
  }

  // ───────── 터지는 그림 ─────────
  const say = (name, gain, rate = 1) => snd(name, { gain, rate, pan: panOf(st.b) });
  function thump(x, z, r, n = 8) { const p = on(x, z), C = st.hot; fx('ring', p, { color: C, size: r * 2.1, secs: 0.4, flat: true }); fx('dust', p, { n, size: 1.2 }); if (st.D.el === 'bolt') { fx('bolt', V(x + rnd(-1, 1), p.y + 8, z - 1), p, { color: C, secs: 0.2 }); } else fx('splash', p, { color: C, size: r * 1.25, secs: 0.45 }); }
  function ember(x, z, r0, r1, n) { const m = view.low ? Math.ceil(n / 2) : n; for (let i = 0, a = rnd(TAU); i < m; i++, a += TAU / m) { const r = rnd(r0, r1), u = x + Math.sin(a) * r, v = z + Math.cos(a) * r; if (i % 2) fx('dust', on(u, v), { n: 5, size: 1.3 }); else fx('splash', on(u, v), { color: st.hot, size: 2, secs: 0.45 }); } } // 고리를 따라 치솟는 것
  function ray(p, size) { // 곧은 자리를 훑는 것. 벼락이면 번개, 긴 무기면 창, 나머지는 칼바람
    const A = on(p.x + p.s * 0.7, p.z + p.c * 0.7, 0.55), E = on(p.x + p.s * p.long * 0.92, p.z + p.c * p.long * 0.92, 0.4), w = st.D.fig.weapon, C = st.hot;
    if (st.D.el === 'bolt') fx('bolt', A, E, { color: C, secs: 0.24 }); else if (w === 'spear' || w === 'glaive') fx('lance', A, E, { color: C, secs: 0.12, size: size * 0.8, kind: 'pike' }); else fx('crescent', A, p.yaw, { long: p.long * 0.92, secs: 0.26, color: C, size });
  }

  // ───────── 큰 기술 열한 가지. h: 지금 쓰는 것, M: 숫자(SHAPE), b: 보스 ─────────
  const MOVES = {
    donut(h, M, b) {
      const me = B.me, close = gapOf(b, me) < 3, to = close ? room(me.x, me.z, M.back, toward(me, b)) : null; if (close && !to) { h.n = SHAPE.outin.n; MOVES.outin(h, SHAPE.outin, b); return; } // 물러날 터가 없으면 안팎으로 터뜨려요
      if (to) hop(to.x, to.z, 0.34, 1.1);
      when(h, to ? 0.36 : 0, () => {
        const p = disc(b.x, b.z, M.r, M.hole, -1), t = lead([p], M.secs, true); act('spin', t);
        beat(h, [p], t, M.k, () => { fx('ring', on(b.x, b.z), { color: st.hot, size: 15, secs: 0.55, flat: true }); fx('vortex', on(b.x, b.z), { r: 5.4, secs: 0.55, color: st.hot, turns: 1.3 }); ember(b.x, b.z, 3, 6.5, 10); shake(0.03); say('boom', 0.6, 0.85); say('swingBig', 0.6, 0.8); });
      });
    },
    outin(h, M, b) {
      const a = disc(b.x, b.z, M.r), z = disc(b.x, b.z, M.far, M.hole, -1), t = lead([a], M.secs, true), g = lead([z], M.gap); act('overhead', t);
      beat(h, [a], t, M.k, () => { thump(b.x, b.z, M.r, 14); shake(0.028); say('hitBig', 0.6, 0.75); act('spin', g); });
      beat(h, [z], t + g, M.k, () => { fx('ring', on(b.x, b.z), { color: st.hot, size: 13, secs: 0.5, flat: true }); ember(b.x, b.z, 3.2, 6.4, 10); shake(0.026); say('boom', 0.5, 0.95); }, { from: g });
    },
    quake(h, M, b) {
      const ps = [0, 1, 2].map((i) => disc(b.x, b.z, M.r[i + 1], M.r[i])), t = lead([ps[0]], M.secs, true); act('overhead', t);
      ps.forEach((p, i) => when(h, i * M.show, () => beat(h, [p], t + i * (M.gap - M.show), M.k, () => {
        fx('ring', on(b.x, b.z), { color: st.hot, size: p.r * 2.05, secs: 0.35, flat: true }); ember(b.x, b.z, p.r0 + 0.5, p.r - 0.3, 6 + i * 2); shake(0.032 - i * 0.006); say('quake', 0.55, 0.9 + i * 0.14); if (i < 2) act('stomp', M.gap);
      }, { from: i ? M.gap : 0 })));
    },
    half(h, M, b) {
      const all = M.n + (st.half ? M.more : 0) + (st.kit.last ? M.more : 0); h.n = all;
      const cut = (i, prev) => {
        const me = B.me, a = across(prev), s = Math.sin(a), c = Math.cos(a), o = M.deep / 2 - M.side, yaw = Math.atan2(-c, s), u = Math.sin(yaw), v = Math.cos(yaw), p = strip(me.x + s * o - (u * M.long) / 2, me.z + c * o - (v * M.long) / 2, yaw, M.long, M.deep / 2, 1), t = lead([p], i ? M.gap : M.secs, !i), lx = me.x - s * M.side, lz = me.z - c * M.side;
        act(i % 2 ? 'slashL' : 'slashR', t);
        beat(h, [p], t, M.k, () => {
          fx('crescent', on(lx - u * 6, lz - v * 6, 0.7), yaw, { long: 12, secs: 0.24, color: st.hot, size: 2.8 }); fx('crescent', on(lx - u * 6 + s * 2.4, lz - v * 6 + c * 2.4, 0.7), yaw, { long: 12, secs: 0.3, color: st.hot, size: 2.2 });
          for (let k = -1; k < 2; k++) fx('dust', on(lx + u * k * 2.6 + s * 1.2, lz + v * k * 2.6 + c * 1.2), { n: 6, size: 1.3 }); fx('slash', V(b.x, b.y + 1, b.z), { angle: i % 2 ? 0.6 : 2.5, size: 4, color: st.hot, secs: 0.24, width: 1.4 }); shake(0.024); say('swingBig', 0.8, 0.9 + i * 0.07);
          if (i + 1 < all) cut(i + 1, a);
        });
      };
      cut(0, null);
    },
    rows(h, M, b) {
      const me = B.me, yaw = toward(b, me) + rnd(-0.5, 0.5), s = Math.sin(yaw), c = Math.cos(yaw), al = (((b.x - me.x) * s + (b.z - me.z) * c) - M.long) / 2; // 주인공은 늘 먼저 터지는 줄에 서 있어요
      const row = (i) => strip(me.x + c * (i - 3) * M.wide + s * al, me.z - s * (i - 3) * M.wide + c * al, yaw, M.long, M.wide / 2), A = [1, 3, 5].map(row), Z = [0, 2, 4, 6].map(row), t = lead(A, M.secs, true), g = lead(Z, M.gap), boom = (ps, rate) => () => { for (const p of ps) { ray(p, 1.7); fx('dust', on(p.x + s * M.long * rnd(0.3, 0.7), p.z + c * M.long * rnd(0.3, 0.7)), { n: 6, size: 1.2 }); } shake(0.024); say('swingBig', 0.7, rate); say('boom', 0.35, rate + 0.2); };
      act('overhead', t); beat(h, A, t, M.k, () => { boom(A, 0.85)(); act('overhead', g); }); beat(h, Z, t + g, M.k, boom(Z, 1), { from: g });
    },
    seek(h, M, b) {
      const n = M.n + (st.half ? M.more : 0) - (st.kit.light ? 1 : 0); h.n = n; act('cheer', 0.25, (n - 1) * M.every + 0.2);
      for (let i = 0; i < n; i++) when(h, i * M.every, () => { const q = aim(i % 3 === 2 ? M.ahead : 0), p = disc(q.x, q.z, M.r); beat(h, [p], lead([p], M.secs, !i), M.k, () => { thump(p.x, p.z, M.r); shake(0.011); say(st.D.el === 'bolt' ? 'zap' : 'hitBig', 0.42, 0.9 + i * 0.04); }); });
    },
    twin(h, M, b) {
      for (let i = 0; i < M.n; i++) when(h, i * M.every, () => {
        const p = aim(0), q = Math.hypot(vel.x, vel.z) > 1.2 ? aim(M.ahead) : near(M.side), ps = [disc(p.x, p.z, M.r), disc(q.x, q.z, M.r)], t = lead(ps, i ? M.again : M.secs, !i); act(i % 2 ? 'slashL' : 'slashR', t);
        beat(h, ps, t, M.k, () => { for (const d of ps) thump(d.x, d.z, M.r); shake(0.015); say('hitBig', 0.5, 0.82 + i * 0.05); });
      });
    },
    slits(h, M, b) {
      const ps = web(M.lines + (st.half ? M.more : 0) + (st.kit.last ? M.more : 0) - (st.kit.light ? 1 : 0)), late = (ps.length - 1) * M.every, t = late + lead(ps, M.secs, true); act('draw', t);
      ps.forEach((p, i) => { p.off = i > 0; if (i) when(h, i * M.every, () => { p.off = false; zones.show(p); say('swing', 0.22, 1.5 + i * 0.08); }); });
      beat(h, ps, t, M.k, () => { for (const p of ps) fx('lance', on(p.x + p.s * 2, p.z + p.c * 2, 0.6), on(p.x + p.s * 12, p.z + p.c * 12, 0.6), { secs: 0.07, color: st.hot, size: 0.9 }); shake(0.024); say('swingBig', 0.8, 1.25); say('crack', 0.4, 0.9); }, { react: late + rnd(N.react[0], N.react[1]) });
    },
    zigzag(h, M, b) { // 줄을 다 긋고 나서, 보스가 그 위를 pace초에 하나씩 지나가요
      const { pts, ps } = trail(M.n + (st.half ? M.more : 0) + (st.kit.last ? M.more : 0) - (st.kit.light ? 1 : 0)), n = ps.length, t = (n - 1) * M.every + lead(ps, M.secs, true), dodge = chance(N.dodge), late = rnd(N.react[0], N.react[1]); h.n = n; h.end = t + (n - 1) * M.pace + 0.12; act('draw', t - M.pace);
      ps.forEach((p, i) => when(h, i * M.every, () => {
        say('swing', 0.25, 1.3 + i * 0.1); beat(h, [p], t + i * (M.pace - M.every), M.k, () => {
          for (const k of [0.1, 0.55]) fx('shade', on(p.x + p.s * p.long * k, p.z + p.c * p.long * k, 0), p.yaw, { secs: 0.4, color: st.hot, size: b.fig.height / 1.7 });
          fx('crescent', on(p.x, p.z, 0.7), p.yaw, { long: p.long, secs: 0.18, color: st.hot, size: 1.9 }); shake(0.014); say('swingBig', 0.55, 1.1 + i * 0.1); act(i % 2 ? 'slashL' : 'slashR', 0.05);
        }, { dodge, react: (n - 1 - i) * M.every + late });
      }));
      h.body = (dt) => { const u = (h.t - t) / M.pace + 1; if (u <= 0) { turnTo(b, ps[0].yaw, 9, dt); setLoop(b, 'guard'); return; } const i = Math.min(n - 1, Math.floor(u)), f = Math.min(1, u - i); b.x = pts[i].x + (pts[i + 1].x - pts[i].x) * f; b.z = pts[i].z + (pts[i + 1].z - pts[i].z) * f; b.yaw = ps[i].yaw; b.v = b.ix = b.iz = 0; };
    },
    leap(h, M, b) {
      const me = B.me, p = disc(me.x, me.z, M.r), all = M.track + M.lock; let set = false; setLoop(b, 'charge');
      const q = beat(h, [p], all, M.k, () => {
        thump(p.x, p.z, M.r, 18); fx('burst', on(p.x, p.z), { color: st.hot, size: 2.4, secs: 0.6 }); shake(0.034); say('quake', 0.6, 0.95); say('hitBig', 0.6, 0.7);
        const r = disc(p.x, p.z, M.far, M.r), t = lead([r], M.gap); beat(h, [r], t, M.k2, () => { fx('ring', on(p.x, p.z), { color: st.hot, size: M.far * 2, secs: 0.4, flat: true }); ember(p.x, p.z, M.r + 0.5, M.far - 0.4, 8); shake(0.02); say('boom', 0.45, 1); });
      }, { react: M.track + rnd(N.quick[0], N.quick[1]) });
      q.follow = (dt) => { // 따라다니다가 멈추고, 그 자리로 뛰어올라요
        if (q.t <= M.lock) { if (!set) { set = true; act('overhead', M.lock); hop(p.x, p.z, M.lock - 0.03, M.up); say('cue', 0.55, 1.5); } return; }
        const at = B.me, dx = at.x - p.x, dz = at.z - p.z, d = Math.hypot(dx, dz), m = Math.min(1, (M.run * dt) / (d || 1)); if (d > 0.01 && !shut(p.x + dx * m, p.z + dz * m)) { p.x += dx * m; p.z += dz * m; zones.lay(p); }
      };
    },
    cross(h, M, b) {
      const g = gapOf(b, B.me), n = g > M.wideAt && !st.kit.light ? 8 : 6, a0 = toward(b, B.me), fan = (k) => Array.from({ length: n }, (_, i) => strip(b.x, b.z, a0 + ((i + k) * TAU) / n, M.long, M.wide)), A = fan(0), t = lead(A, M.secs, true); act('overhead', t);
      const boom = (ps, rate) => { for (const p of ps) ray(p, 1.3); fx('ring', on(b.x, b.z), { color: st.hot, size: 4.4, secs: 0.35, flat: true }); fx('dust', on(b.x, b.z), { n: 12, size: 1.3 }); shake(0.026); say('swingBig', 0.7, rate); say('hitBig', 0.45, rate - 0.1); };
      beat(h, A, t, M.k, () => { boom(A, 0.9); const Z = fan(0.5), w = lead(Z, M.gap); act('spin', w); beat(h, Z, w, M.k, () => boom(Z, 1.05)); });
    },
  };

  // ───────── 싸움의 흐름 ─────────
  function begin(b) { // 체력과 피해를 정하고 차례를 짜요
    off(); if (!N.on) return; const D = b.D, kit = kitOf(D, KIT), far = 1 + N.zone * kit.zone; if (!kit.base.length) return;
    b.max = b.hp = Math.round(D.hp * (D.trial ? N.hpTower : kit.light ? N.hpLight : kit.first ? N.hpFirst : (kit.last ? (kit.deep && !D.big ? N.hpDeep : N.hpLast) : N.hp) / far)); b.soak = 1; b.floor = kit.last ? b.max * N.lastAt : 0; b.lift = 0; b.rest = N.first;
    st = { b, D, kit, hot: B.color(D), half: false, deck: [], i: 0, wait: 0, g: 0, need: 1, unit: kit.light ? N.fillLight : N.fill, hp: b.hp, big: 0, dmg: kit.light ? N.dmgLight : (kit.first ? N.dmgFirst : N.dmg) * far, small: kit.light ? N.smallLight : kit.first ? N.smallFirst : N.small * far, mode: '', t: 0, full: 1, last: !kit.last, turn: 0, turn2: 0, chase: 0, lick: 0, sear: 0, pause: 0, nick: 0, aura: null, pool: 0, star: 0 }; // g: 게이지, need: 다 차는 양, pool: 깎은 만큼 모아 두었다가 차츰 붓는 것
    st.deck = deck(false); survey(b, kit.light); vel.x = vel.z = 0; vel.px = B.me.x; vel.pz = B.me.z;
  }
  function drop() { if (zones) zones.clear(); cur = fly = plan = tail = null; } // 쓰던 기술을 거둬요
  function glow(on) { if (st.aura && st.aura.stop) st.aura.stop(); st.aura = on ? fx('aura', st.b.fig.root, { color: '#ffd84a', r: 1.05 }) || null : null; } // 더 아프게 맞는 동안에는 몸에 노란 기운이 일어요
  function off() { drop(); douse(); if (st) { glow(false); st.b.soak = 1; st.b.floor = 0; st = null; } } // 떠 있던 몸은 들판이 내려놓아요
  function open(id) { const b = st.b, M = SHAPE[id]; tail = null; st.big++; cur = { done: 0, id, M, t: 0, end: 0.1, n: M.n, todo: [], beats: [], hits: 0, seen: 0, body: null }; b.hit = b.busy = b.dash = 0; b.mv = null; say('cue', 0.5, 0.9); MOVES[id](cur, M, b); }
  const gain = (k) => { if (st && (!st.mode || st.mode === 'gasp')) st.g += k; };
  function land(h, q) { // 다 찼어요
    const b = st.b, me = B.me, hit = B.up() && within(q.parts, me.x, me.z, N.skin); h.beats.splice(h.beats.indexOf(q), 1); for (const p of q.parts) zones.pop(p, st.hot); q.own.done++;
    if (q.boom) q.boom(); if (h.M.big && q.own === h && !h.todo.length && !h.beats.some((e) => e.own === h)) scatter(b, q.parts); if (hit) { h.hits++; B.hurt(b, b.D.atk * q.k * st.dmg); } else if (q.was) gain(N.save / q.own.n);
  }
  function play(b, dt) {
    const h = cur, me = B.me; h.t += dt; b.stunT = 0;
    for (let i = 0; i < h.todo.length; i++) if (h.todo[i].t <= h.t) { h.todo.splice(i--, 1)[0].fn(); if (cur !== h) return; }
    if (tail) { tail.t += dt; for (let i = 0; i < tail.todo.length; i++) if (tail.todo[i].t <= tail.t) tail.todo.splice(i--, 1)[0].fn(); } else if (st.kit.deep >= DEPTH.chase.from) chase(h, b);
    for (const q of h.beats.slice()) {
      q.t -= dt; if (q.follow) q.follow(dt); const now = within(q.parts, me.x, me.z); if (now && !q.was) { q.was = true; h.seen++; }
      if (q.on && !now && q.t > 0 && q.t <= N.close && B.byHand()) nick(); q.on = now; if (q.t <= 0) { land(h, q); if (cur !== h) return; }
    }
    if (tail && tail.body) tail.body(dt); else if (h.body) h.body(dt); else { if (!fly) { turnTo(b, toward(b, me), 5, dt); part(b); } speedTo(b, 0, 10, 20, dt); glide(b, dt); if (b.loop !== 'charge' || fly) setLoop(b, 'guard'); }
    if (h.todo.length || h.beats.length || h.t < h.end || (tail && (tail.todo.length || tail.t < tail.end)) || cur !== h) return;
    cur = plan = tail = null; b.cd = Math.max(b.cd, 0.25); if (st.mode === 'last') { st.pause = 0.12; return; }
    b.rest = calm(N.rest); if (h.M.big && h.seen && !h.hits) { st.mode = 'gasp'; st.t = st.full = N.gasp; tell(b, '빈틈'); fx('smoke', V(b.x, b.y + b.fig.height * 0.8, b.z), { n: 3 }); } // 가장 큰 기술이 다 빗나갔어요
  }
  // ───────── 지옥 ─────────
  function chase(h, b) { // 두 번에 한 번은 마지막 타격이 터지기 바로 앞에 그의 빠른 기술이 이어져요. 바닥에 나갈 길이 없으면 잇지 않아요
    if (st.big % DEPTH.chase.every || h.done + 1 < h.n || h.todo.length || h.beats.length !== 1 || h.body || fly) return; const q = h.beats[0]; if (q.t > DEPTH.chase.left || q.t < 0.05) return;
    if (exit(q.parts) >= 6) return; const list = [...st.kit.base, st.kit.more].filter((id) => FAST.includes(id) && id !== h.id); if (!list.length) return;
    const id = list[st.chase++ % list.length], M = SHAPE[id]; tail = { id, M, pre: q, done: 0, t: 0, end: 0.1, n: M.n, todo: [], beats: h.beats, hits: 0, seen: 0, body: null }; say('cue', 0.5, 1.15); MOVES[id](tail, M, b);
  }
  const hot = (x, z, m) => { for (const p of burns) if (p.t > 0 && p.t < DEPTH.ember.secs && Math.hypot(x - p.x, z - p.z) < p.r + m) return p; return null; };
  function scatter(b, parts) { // 큰 타격이 지나간 자리에 불씨가 남아요. 주인공 위에는 안 켜지고, 나갈 길과 보스에게 가는 길을 막지 않아요
    const E = DEPTH.ember, me = B.me; if (!st || st.kit.deep < E.from || !fires) return; let n = E.n[0] + (chance(0.5) ? E.n[1] - E.n[0] : 0);
    const gx = b.x - me.x, gz = b.z - me.z, gl = gx * gx + gz * gz || 1, wide = (x, z) => { const u = clamp(((x - me.x) * gx + (z - me.z) * gz) / gl, 0, 1); return Math.hypot(x - me.x - gx * u, z - me.z - gz * u); }; // 주인공과 보스를 잇는 길에서 떨어진 거리
    for (let k = 0; k < 40 && n > 0 && burns.length < E.most; k++) {
      const a = rnd(TAU), d = rnd(E.away, E.far), x = me.x + Math.sin(a) * d, z = me.z + Math.cos(a) * d;
      if (shut(x, z) || !within(parts, x, z, 0.3) || wide(x, z) < E.r + 0.75 || burns.some((p) => Math.hypot(p.x - x, p.z - z) < E.gap) || Math.hypot(x - b.x, z - b.z) < E.r + 0.8) continue;
      const p = disc(x, z, E.r); p.t = -E.warn; burns.push(p); if (!loose() || (cur && cur.beats.length && exit(cur.beats.flatMap((e) => e.parts)) >= 6)) { burns.pop(); continue; }
      n--; fires.show(p); fx('splash', on(x, z), { color: '#ff8a3a', size: 1.6, secs: 0.4 });
    }
  }
  function loose() { // 주인공 둘레가 충분히 트여 있는지
    const me = B.me; let n = 0; for (let k = 0; k < 20; k++) { const s = Math.sin((k / 20) * TAU), c = Math.cos((k / 20) * TAU); let ok = true; for (let r = 0.5; r < 3.1 && ok; r += 0.5) ok = !shut(me.x + s * r, me.z + c * r) && !within(burns, me.x + s * r, me.z + c * r, 0.15); if (ok) n++; } return n >= 20 * DEPTH.ember.free;
  }
  function douse() { burns.length = 0; if (fires) fires.clear(); }
  function smoulder(b, raw) { // 불씨의 한 프레임. 안에 서 있으면 tick초마다 조금씩 아파요
    const E = DEPTH.ember, me = B.me; for (let i = burns.length - 1; i >= 0; i--) { const p = burns[i]; p.t += raw; if (p.t >= E.secs) { fires.pop(p, '#ff7a2a'); burns.splice(i, 1); } }
    if (!burns.length) return; if ((st.lick -= raw) <= 0) { st.lick = view.low ? 0.16 : 0.09; const p = burns[st.turn2++ % burns.length], a = rnd(TAU), r = rnd(0, p.r * 0.8); if (p.t > -0.2) fx('flow', on(p.x + Math.sin(a) * r, p.z + Math.cos(a) * r), on(p.x + Math.sin(a) * r * 0.5, p.z + Math.cos(a) * r * 0.5, rnd(0.8, 1.3)), { n: 3, color: chance(0.5) ? '#ffb14a' : '#ff5a22', secs: 0.45 }); }
    if ((st.sear -= raw) <= 0 && B.up() && hot(me.x, me.z, 0)) { st.sear = E.tick; B.hurt(b, b.D.atk * E.k * st.dmg); }
  }
  function part(b) { const me = B.me, dx = b.x - me.x, dz = b.z - me.z, d = Math.hypot(dx, dz) || 0.01, m = (0.97 - d) / d; if (m > 0 && !shut(b.x + dx * m, b.z + dz * m)) { b.x += dx * m; b.z += dz * m; } } // 뛰어내리거나 지나간 자리가 주인공과 겹치면 보스가 비켜요. 주인공은 밀리지 않아요
  const calm = (secs) => (st.kit.light ? rnd(N.restLight[0], N.restLight[1]) : secs) * (st.half ? N.fast : 1) * DEPTH.rest[st.kit.deep || 0];
  const tell = (b, text) => fx('num', V(b.x, b.y + b.fig.height + 0.5, b.z), text, { cls: 'gold big' });
  function nick() { if (!st || B.clock() < st.nick) return; st.nick = B.clock() + 0.6; gain(N.nick); B.nick(); } // 손으로 아슬아슬하게 빠져나왔어요
  function breakDown(b) { // 무력화: 비틀거리는 동안 더 아프고, 스킬이 모두 찬 채로 몰아쳐요
    drop(); B.cut(b); const secs = st.kit.light ? N.downLight : N.down; st.mode = 'down'; st.t = st.full = secs; st.g = 0; st.need *= N.grow; b.soak = N.soft; b.busy = 0; b.v = 0; glow(true); B.refill();
    const at = on(b.x, b.z); b.fig.play('hit', { wind: 0.05 }); fx('word', '무력화', { p: V(b.x, b.y + b.fig.height + 0.5, b.z), cls: 'gold', secs: 1.2 }); fx('burst', at, { color: '#ffd84a', size: 3.4 }); fx('ring', at, { color: '#ffd84a', size: 6, secs: 0.5, flat: true }); fx('spark', V(b.x, b.y + 1, b.z), { n: 22, color: '#ffe08a', power: 1.3 });
    snd('crack', { gain: 0.9, rate: 0.8 }); snd('gong', { gain: 0.6, rate: 1.1 }); shake(0.034); B.slow(0.3, 0.3);
  }
  function lastStand(b) { // 마지막 발악: 쉬지 않고 몰아쳐요
    drop(); glow(false); B.cut(b); st.last = true; st.mode = 'last'; st.t = N.last + N.roar; st.pause = N.roar; st.turn = 0; st.g = 0; b.soak = N.hard; b.floor = 0; b.busy = 0;
    if (b.rage && b.rage.stop) b.rage.stop(); b.rage = fx('aura', b.fig.root, { color: '#ff2a1a', r: 1.15 }) || null; b.fig.play('cheer', { wind: 0.2, hold: 0.5 }); if (st.kit.last.trim()) ui('voice', b.D, st.kit.last, 3); snd('roar', { gain: 0.9, rate: 0.85 }); snd('bossIn', { gain: 0.6 });
    const at = on(b.x, b.z); fx('burst', at, { color: '#ff3b2a', size: 4 }); fx('ring', at, { color: '#ff3b2a', size: 9, secs: 0.7, flat: true }); shake(0.034);
  }
  function kneel(b) { st.mode = 'kneel'; st.t = st.full = N.kneel; b.soak = N.soft; tell(b, '탈진'); if (b.rage && b.rage.stop) b.rage.stop(); b.rage = null; glow(true); fx('dust', on(b.x, b.z), { n: 14, size: 1.2 }); fx('smoke', V(b.x, b.y + 1, b.z), { n: 8 }); snd('thud', { gain: 0.8, rate: 0.8 }); }
  function step(b, dt, raw) { // 보스의 한 프레임. 여기서 몸을 맡았으면 참이에요. raw는 냉기에 느려지지 않은 시간
    if (!st || st.b !== b) return false; const me = B.me, beatT = Math.max(dt, raw * N.cold);
    if (raw > 1e-4) { const vx = (me.x - vel.px) / raw, vz = (me.z - vel.pz) / raw, k = 1 - Math.exp(-14 * raw); if (Math.hypot(vx, vz) < 20) { vel.x += (vx - vel.x) * k; vel.z += (vz - vel.z) * k; } vel.px = me.x; vel.pz = me.z; }
    for (let n = 0; n < 26 && warmAt < ORDER.length; n++) { const q = ORDER[warmAt++]; cell(q[1], q[2]); } // 첫 기술이 나올 때 한꺼번에 재느라 멈칫하지 않게
    const lost = st.hp - b.hp; st.hp = b.hp; if (st.mode && st.mode !== 'gasp') st.pool = 0; else { if (lost > 0) st.pool += lost / (b.max * st.unit); const k = Math.min(st.pool, raw / N.pour); st.pool -= k; st.g += k; } // 누가 어떻게 깎았든 줄어든 만큼 차요. 한꺼번에 몰아쳐도 차츰 올라요
    if (b.half && !st.half) { st.half = true; st.deck = deck(true); st.i = st.wait = 0; }
    if (!st.last && b.hp <= b.max * N.lastAt + 1e-6) lastStand(b); else if (st.g >= st.need && (!st.mode || st.mode === 'gasp')) breakDown(b);
    if (fly) { fly.t += beatT; const u = clamp(fly.t / fly.secs, 0, 1); b.x = fly.x0 + (fly.x - fly.x0) * u; b.z = fly.z0 + (fly.z - fly.z0) * u; b.lift = fly.up * 4 * u * (1 - u); if (u >= 1) { fly = null; b.lift = 0; if (b.fig.squash) b.fig.squash(1); } } else if (b.lift > 0) b.lift = Math.max(0, b.lift - 9 * dt);
    if (burns.length) { smoulder(b, raw); if (!st) return true; }
    if (st.mode) st.t -= raw;
    if (cur) { play(b, beatT); return true; }
    if (!st.mode) return false;
    speedTo(b, 0, 10, 20, dt); glide(b, dt); b.stunT = 0;
    if (st.mode === 'last') { turnTo(b, toward(b, me), 8, dt); setLoop(b, 'guard'); if ((st.pause -= dt) > 0) return true; if (st.t > 0) { const L = [...st.kit.base, st.kit.more].filter(Boolean); open(L[st.turn++ % L.length]); } else kneel(b); return true; }
    setLoop(b, st.mode === 'kneel' ? 'kneel' : 'stagger');
    if (st.mode !== 'gasp' && (st.star -= raw) <= 0) { st.star = 0.1; const a = st.t * 7; fx('glint', V(b.x + Math.sin(a) * 0.45, b.y + b.fig.height * (st.mode === 'kneel' ? 0.85 : 1.05) + 0.1, b.z + Math.cos(a) * 0.45), { secs: 0.36, size: 0.55, color: '#ffe98a' }); } // 머리 위를 도는 별
    if (st.t > 0) return true;
    const was = st.mode; st.mode = ''; glow(false); b.soak = 1; b.cd = 0.3; b.rest = was === 'gasp' ? 0.25 * (st.half ? N.fast : 1) : 0.45; return true;
  }
  function next(b, d, dt) { // 차례에 맞는 다음 공격. 큰 기술이면 여기서 시작하고, 잔 공격이면 그 동작을 돌려줘요
    const it = st.deck[st.i % st.deck.length], big = typeof it === 'string', far = big ? SHAPE[it].near : it.from || B.near; if (d > far && (st.wait += dt) < N.wait) return null;
    st.wait = 0; st.i++; if (big) { open(it); return null; } return d <= far ? it : null;
  }

  // ───────── 자동 사냥: 덜 다치고 가까운 자리를 골라 뛰어가요 ─────────
  function search(q, old) { // 그때그때 어디까지 갔을지 셈해서, 터지는 순간에 밖에 있을 길만 좋아해요
    const me = B.me, b = st.b, v = B.pace(), list = cur.beats.filter((e) => e.t > 0.02), arm = B.from() + 0.1; let best = null, bs = 1e9;
    for (const pad of [0.22, 0.09]) {
      for (let k = 0; k < 20; k++) {
        const s = Math.sin((k / 20) * TAU), c = Math.cos((k / 20) * TAU);
        for (let r = 0.3; r < 6.7; r += 0.3) {
          const x = me.x + s * r, z = me.z + c * r; if (shut(x, z)) break; let cost = r + rnd(0.1);
          for (const e of list) { const go = r * Math.min(1, (v * Math.max(0, e.t - 0.03)) / r); if (within(e.parts, me.x + s * go, me.z + c * go, pad)) cost += e.t <= q.t + 0.01 ? 100 : e.t - q.t < 0.5 ? 40 : 1.2; }
          if (burns.length && within(burns, x, z, 0.12)) cost += 30; const d = Math.hypot(x - b.x, z - b.z); if (d > arm) cost += (d - arm) * 0.5; else if (d < 1) cost += 1.5; if (old && Math.hypot(x - old.x, z - old.z) < 0.5) cost -= 0.35; // 가던 쪽을 조금 더 좋아해요
          if (cost < bs) { bs = cost; best = { x, z, r }; }
        }
      }
      if (bs < 95) return best;
    }
    return list.some((e) => e.t < q.t - 0.05) ? null : best; // 먼저 터질 자리가 길을 막고 있으면 기다려요
  }
  function flee(dt) { // 불씨를 밟고 서 있으면 보스를 칠 수 있는 가까운 데로 비켜서요. 다른 붉은 자리로는 안 들어가요
    const me = B.me, b = st.b; if (!S.auto || !B.up()) { plan = null; return false; } if (plan && plan.fire) { if (Math.hypot(plan.x - me.x, plan.z - me.z) > 0.15 && (plan.till -= dt) > 0) { B.dash(plan.x, plan.z, dt); return true; } plan = null; }
    if (!within(burns, me.x, me.z, 0.05)) { plan = null; return false; } const arm = B.from(); let best = null, bs = 1e9;
    for (let k = 0; k < 20; k++) { const s = Math.sin((k / 20) * TAU), c = Math.cos((k / 20) * TAU); for (let r = 0.3; r < 3.4; r += 0.3) { const x = me.x + s * r, z = me.z + c * r; if (shut(x, z)) break; if (within(burns, x, z, 0.25) || each((e) => within(e.parts, x, z, 0.2))) continue; const d = Math.hypot(x - b.x, z - b.z), v = r + Math.max(0, d - arm) * 1.5 + (d < 1 ? 1.5 : 0); if (v < bs) { bs = v; best = { x, z, r }; } break; } }
    if (!best) return false; plan = { ...best, fire: true, go: false, q: null, n: 0, till: 0.7 }; B.dash(best.x, best.z, dt); return true;
  }
  function evade(dt) { // 들어 있는 자리 가운데 가장 먼저 터지는 것을 피해요. 늦기 전까지는 계속 쳐요
    const h = cur, me = B.me; let q = null; if (h && S.auto && B.up()) for (const e of h.beats) if (e.dodge && !(q && q.t <= e.t) && within(e.parts, me.x, me.z, 0.14)) q = e;
    if (!q && burns.length) return flee(dt);
    if (!q || q.secs - q.t < q.react) { plan = null; return false; }
    if (!plan || plan.q !== q || plan.n !== h.beats.length || (plan.till -= dt) <= 0) { const p = search(q, plan); if (!p) { plan = null; return false; } plan = { ...p, q, n: h.beats.length, till: 0.16, go: !!plan && plan.q === q && plan.go }; }
    if (!plan.go && q.t > plan.r / B.pace() + q.spare) return false;
    plan.go = true; B.dash(plan.x, plan.z, dt); return true;
  }
  const each = (fn) => { if (cur) for (const q of cur.beats) if (fn(q)) return true; return false; };
  const wary = (x, z, nx, nz) => each((q) => q.t < 1.7 && !within(q.parts, x, z, N.skin) && within(q.parts, x + nx * 0.5, z + nz * 0.5, 0.14)); // 밖에 서 있는데 한 발 앞이 붉은 자리인지
  const bad = (x, z) => { const me = B.me; return (burns.length > 0 && !within(burns, me.x, me.z, 0) && within(burns, x, z, 0.08)) || each((q) => q.t < 1 && !within(q.parts, me.x, me.z, 0) && within(q.parts, x, z, 0.08)); }; // 내디디면 붉은 자리로 들어가는지

  return {
    ready() { if (!zones && N.on) zones = makeZones(B.scene, high); if (!fires && N.on && DEPTH.on) fires = makeZones(B.scene, high, DEPTH.ember.most + 2, '#ff7a1c'); }, begin, off, step, next, evade, wary, bad, nick,
    get on() { return !!st; }, get live() { return !!cur; },
    halt(secs) { if (!st) return; douse(); if (!cur) return; drop(); st.b.busy = 0; st.b.rest = Math.max(st.b.rest || 0, secs); st.b.cd = Math.max(st.b.cd || 0, secs); st.pause = Math.max(st.pause, secs); }, // 동료가 막아섰을 때. 쓰던 큰 기술을 거두고 secs초를 쉬어요
    get small() { return st ? st.small : 1; }, tail: () => calm(N.tail),        // 잔 공격의 피해와 그 뒤에 쉬는 시간
    edge(h, now) { if (h.on && !now && h.t > 0 && h.t <= N.close && B.byHand()) nick(); h.on = now; if (now) h.was = true; }, // 잔 공격의 붉은 자리를 드나든 것
    saved(k) { gain(N.save * k); },                                             // 잔 공격의 붉은 자리를 피했어요
    stun() { if (!st || !(cur || st.mode)) return false; gain(N.stun); return true; }, // 큰 기술을 쓰는 동안에는 기절하지 않고 게이지만 차요
    get weak() { return !!st && !!st.mode && st.mode !== 'last'; },             // 빈틈, 무력화, 탈진: 연계가 더 아프게 들어가는 때
    peril: () => !!plan && plan.go, hoard: () => !!st && st.mode === 'last',     // hoard: 필살기를 아껴 둘 때인지
    bar: () => (st ? { k: st.mode === 'down' ? clamp(st.t / st.full, 0, 1) : clamp(st.g / st.need, 0, 1), on: st.mode === 'down' } : null),
    draw(dt) { // 차오르는 붉은 바닥
      if (!zones) return; if (cur) for (const q of cur.beats) { const k = q.t > q.from ? 0 : clamp(1 - q.t / q.from, 0.01, 1); for (const p of q.parts) zones.fill(p, k, q.t > q.from + 1e-4); } zones.step(dt); if (fires) { for (const p of burns) fires.fill(p, p.t < 0 ? 0.15 : 0.86 + 0.14 * Math.sin(p.t * 11 + p.x), false); fires.step(dt); }
    },
  };
}
