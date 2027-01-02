// 황금 도적이 움직이는 곳: 나타나고, 금자루를 메고 달아나고, 맞을 때마다 흘리고, 잡히면 터지고, 황금 시간을 열어요. 숫자는 모두 thief.js에 있어요.
// field.js가 makeThief(F, H)로 만들어서 한 프레임에 한 번 step을 부르고, 도적의 몸은 body가 움직여요. 몸과 길은 field.js의 것을 빌려 써요.
// 자동 사냥에 끼어드는 데는 넷이에요: calls(지금 쫓을지), prefer(누구를 칠지), lead(치면서 어디로 달릴지), skill(숨 고를 때 쓸 스킬). 손으로 누른 도적도 같은 길로 쫓아요.
import { THREE, S, V, Q, view, arena, TAU, clamp, damp, lerp, rnd, pick, chance, angDiff, dotTex, fmtNum, buzz } from './core.js';
import { stageNow, foeLv, starGain, gainCoin, rollDrop, thiefPay, thiefGear, thiefPrize, inkOf } from './data.js';
import { BREW, BREW_IDS, giveBrew, gainXin } from './grow.js';
import { makeFigure } from './figure.js';
import { HUNT } from './hunt.js';
import { THIEF } from './thief.js';
import { EVENT, lamp } from './voice.js'; // 큰일의 차례, 붉은 자리 곁에서 옅어지는 빛
import { firstGround } from './first.js';

const TEST = Q.has('thief'), NAME = '황금 도적', TIME = '황금 시간', GOLD = '#ffd24a';
const PROBE = [0.5, 1, 1.6, 2.4, 3.4], FAN = [0, 0.35, -0.35, 0.7, -0.7, 1.1, -1.1, 1.6, -1.6, 2.3, -2.3, 3.1]; // 앞을 짚어 보는 거리(m), 물어보는 각
const SHUT = { carry: 0, lie: 1 }, DROP_G = 13; // DROP_G: 엽전이 떨어지는 빠르기

export function makeThief(F, H) {
  const { ctx, foes, fx, snd } = F, scene = ctx.scene, { gold: TIDE, prize: PRIZE } = THIEF;
  const up = (x, z, h = 0.07) => V(x, F.ground(x, z) + h, z);
  let T = null, mine = false, back = null, soon = 0, lull = 99, tide = null, owe = 0, gaveUp = 0; // T: 나와 있는 도적, mine: 손으로 누른 도적인지, back: 놓친 도적 { k: 남은 체력, cut, again }, soon: 소리가 나고 뛰어내리기까지, tide: 황금 시간 { left }, owe: 황금 시간이 열리기까지

  // ───────── 엽전: 자루에서 새고, 맞으면 튀고, 잡히면 솟구쳐요. 떨어진 것은 2초쯤 반짝이다 사라져요 ─────────
  const MANY = view.low ? 120 : 240, pool = [], spare = [], _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = V(), _s = V(); let coinMesh = null, shineMesh = null, haloMesh = null;
  const swarm = (geo, mat, n, order) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.count = 0; m.visible = false; m.renderOrder = order; scene.add(m); return m; };
  const glowing = (color, opacity) => new THREE.MeshBasicMaterial({ color, map: dotTex(), opacity, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
  function shapes() {
    if (coinMesh) return; const disc = new THREE.CylinderGeometry(0.085, 0.085, 0.028, 10);
    coinMesh = swarm(disc, new THREE.MeshLambertMaterial({ color: '#ffd24a', emissive: '#c98412', fog: false }), MANY, 0); shineMesh = swarm(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), glowing('#ffae2a', 0.8), MANY, 1); haloMesh = swarm(new THREE.PlaneGeometry(1, 1), glowing(TIDE.c, 0.62), 64, 4);
  }
  function toss(x, y, z, vx, vy, vz, lie = 1) { // 엽전 하나. lie는 바닥에 누워 있는 시간
    if (view.rest) return; shapes(); const c = pool.length < MANY ? spare.pop() || {} : pool.shift(); // 자리가 없으면 가장 오래된 것부터
    c.x = x; c.y = y; c.z = z; c.vx = vx; c.vy = vy; c.vz = vz; c.t = 0; c.lie = lie; c.down = false; c.hop = 0; c.a = rnd(TAU); c.b = rnd(TAU); c.w = rnd(9, 20); c.s = rnd(0.85, 1.2); c.fl = F.ground(x, z); pool.push(c);
  }
  function spray(p, n, v = 1, lie = 1) { for (let i = 0; i < n; i++) { const a = rnd(TAU), r = rnd(0.8, 2.4) * v; toss(p.x, p.y, p.z, Math.sin(a) * r, rnd(2.4, 4.6) * v, Math.cos(a) * r, lie); } }
  function coinStep(dt) {
    if (!coinMesh) return; let n = 0, k = 0; shineMesh.material.opacity = 0.8 * lamp.dim;
    for (let i = 0; i < pool.length;) {
      const c = pool[i]; c.t += dt;
      if (!c.down) {
        c.vy -= DROP_G * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.a += c.w * dt; if (c.vy < 0 && c.y < c.fl + 0.4) c.fl = F.ground(c.x, c.z);
        if (c.y <= c.fl + 0.05 && c.vy < 0) { c.y = c.fl + 0.05; if (c.hop++ < 1 && c.vy < -1.5) { c.vy *= -0.34; c.vx *= 0.5; c.vz *= 0.5; } else { c.down = true; c.t = 0; } }
      }
      if (c.t > (c.down ? c.lie : 6)) { pool.splice(i, 1); spare.push(c); continue; }
      const s = c.s * (c.down ? Math.min(1, (c.lie - c.t) * 2.5) : Math.min(1, 0.4 + c.t * 8)); if (c.down) _e.set(0, c.a, 0); else _e.set(c.a, c.b, 0);
      coinMesh.setMatrixAt(n++, _m.compose(_p.set(c.x, c.y, c.z), _q.setFromEuler(_e), _s.setScalar(s)));
      const g = s * (c.down ? 0.5 + 0.16 * Math.sin(c.b + c.t * 9) : 0.34); shineMesh.setMatrixAt(k++, _m.compose(_p.set(c.x, c.y + 0.02, c.z), _q.identity(), _s.set(g, 1, g))); i++;
    }
    for (const [m, q] of [[coinMesh, n], [shineMesh, k]]) { m.count = q; m.visible = q > 0; if (q) m.instanceMatrix.needsUpdate = true; }
  }
  // 자루에서 튀어나와 둥글게 날아가는 장비. 닿으면 그 자리에 놓여요
  const stars = []; let starGeo = null;
  function lob(from, x, z, got, hush, wait = 0) {
    const secs = 0.55, to = V(x, F.ground(x, z), z); F.later(wait + secs, () => H.dropGear(x, F.ground(x, z), z, got, true, 0.5, hush), true); if (view.rest) return;
    if (!starGeo) starGeo = new THREE.OctahedronGeometry(0.2, 0); const m = new THREE.Mesh(starGeo, new THREE.MeshBasicMaterial({ color: inkOf(got), toneMapped: false, fog: false })); m.visible = false; m.frustumCulled = false; scene.add(m); stars.push({ m, from: from.clone(), to, t: -wait, secs, c: inkOf(got), last: null });
  }
  function starStep(dt) {
    for (let i = stars.length - 1; i >= 0; i--) {
      const o = stars[i], k = (o.t += dt) / o.secs; if (k < 0) continue; if (k >= 1) { dropStar(i); continue; }
      o.m.visible = true; o.m.position.set(lerp(o.from.x, o.to.x, k), lerp(o.from.y, o.to.y + 0.2, k) + 4 * 1.9 * k * (1 - k), lerp(o.from.z, o.to.z, k)); o.m.rotation.set(o.t * 9, o.t * 12, 0); const p = o.m.position.clone(); if (o.last) fx('trail', o.last, p, { color: o.c, size: 0.24, secs: 0.4 }); o.last = p;
    }
  }
  function dropStar(i) { const o = stars[i]; scene.remove(o.m); o.m.material.dispose(); stars.splice(i, 1); }

  // ───────── 금자루 ─────────
  let bag = null;
  function makeBag() { // 가운데가 바닥에 오게 만들어요. 등에 멜 때는 그만큼 내려서 달아요
    const g = new THREE.Group(), body = new THREE.Group(), lam = (color, emissive) => new THREE.MeshLambertMaterial({ color, emissive, side: THREE.DoubleSide }), cloth = lam('#f2b233', '#a85f08'), dark = lam('#d08a1c', '#7a4206'), cord = lam('#c0342a', '#5a120e'), coin = lam('#ffe27a', '#d99414'), add = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); body.add(o); return o; };
    add(new THREE.LatheGeometry([[0, 0], [0.3, 0.01], [0.47, 0.12], [0.52, 0.32], [0.46, 0.54], [0.3, 0.72], [0.13, 0.8]].map(([x, y]) => new THREE.Vector2(x, y)), 18), cloth); add(new THREE.LatheGeometry([[0.11, 0.8], [0.14, 0.87], [0.25, 0.98], [0.23, 1]].map(([x, y]) => new THREE.Vector2(x, y)), 14), dark);
    add(new THREE.TorusGeometry(0.125, 0.04, 6, 16), cord, 0, 0.81).rotation.x = Math.PI / 2; for (const k of [-1, 1]) { const t = add(new THREE.ConeGeometry(0.045, 0.24, 5), cord, 0.13 * k, 0.7, 0.14); t.rotation.set(0.2, 0, 0.35 * k); }
    const disc = new THREE.CylinderGeometry(0.1, 0.1, 0.03, 10); for (const [x, y, z, a, b] of [[0.06, 0.99, 0.05, 1.1, 0.4], [-0.08, 1, -0.02, 1.4, 1.7], [0.02, 1.04, -0.08, 0.5, 2.6], [0, 1.02, 0.1, 1.5, 0]]) add(disc, coin, x, y, z).rotation.set(a, b, 0);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex(), color: '#ffb030', opacity: 0.55, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false })); halo.position.y = 0.45; halo.scale.setScalar(2.5); halo.renderOrder = 3; g.add(body, halo);
    g.traverse((o) => { o.frustumCulled = false; }); return { g, body, halo, k: 1, pop: 0, down: -1 };
  }
  function carry(f, how) { // 등에 메거나 곁에 내려놓아요
    const s = f.fig.opts.size || 1; if (bag.down === how) return; bag.down = how; bag.g.removeFromParent();
    if (how === SHUT.carry) { f.fig.chest.add(bag.g); bag.g.position.set(0.02, -0.52, -0.6); bag.g.rotation.set(-0.16, 0, 0.1); bag.g.scale.setScalar(1); } else { f.fig.root.add(bag.g); bag.g.position.set(0.62 * s, 0.01, 0.1); bag.g.rotation.set(0, 0.4, -0.06); bag.g.scale.setScalar(s); }
    if (how === SHUT.lie) { bag.pop = 0.3; snd('coins', { gain: 0.35, rate: 0.9, pan: H.panOf(f) }); spray(mouth(), 4, 0.5, 1.6); }
  }
  const mouth = () => { bag.g.updateWorldMatrix(true, false); return bag.g.localToWorld(V(0, 0.9 * bag.k, 0)); };
  function bagStep(f, dt) { const to = THIEF.sack[f.thief.cut]; bag.k = damp(bag.k, to, 14, dt); bag.pop = Math.max(0, bag.pop - dt); const w = bag.pop * Math.sin(bag.pop * 42) * 0.9, r = f.v > 1 ? 0.05 * Math.sin(f.thief.age * 17) : 0; bag.body.scale.set(bag.k * (1 + w), bag.k * (1 - w + r), bag.k * (1 + w)); bag.halo.material.opacity = 0.5 + 0.14 * Math.sin(f.thief.age * 6); bag.halo.scale.setScalar(1.5 + 1.1 * bag.k); }

  // ───────── 나타나기 ─────────
  const calm = () => H.free() && !arena.on && !(ctx.ui && ctx.ui.anyOpen) && !H.busy() && !H.swollen() && H.waveNo() < HUNT.wave.top && !(view.rest && !S.auto) && ctx.heroHp > F.stat.hp * 0.35; // 폭풍, 대두목, 소굴의 마지막 물결, 몰려오는 동안, 창을 열어 둔 동안에는 기다려요
  EVENT.watch('thief', () => soon > 0 || !!T || owe > 0 || golden()); // 황금 시간이 끝날 때까지가 한 가지 큰일이에요
  function clockStep(dt) {
    if (T || tide || owe > 0) return; lull = H.clashing() ? 0 : lull + dt; if (!H.free()) { soon = 0; return; }
    if (soon > 0) { if (!calm()) { soon = 0; S.thf = 2; } else if ((soon -= dt) <= 0) arrive(); return; }
    if (S.thf > 0 && (lull < THIEF.lull || TEST)) S.thf = Math.max(0, S.thf - dt); if (S.thf > 0 || !calm() || !EVENT.ask('thief')) return; // ask는 참이면 벌써 시작한 것이라 맨 뒤예요
    soon = THIEF.hear; for (let i = 0; i < 6; i++) F.later(i * 0.13, () => snd('coin', { gain: 0.42 + i * 0.05, rate: 1.25 - i * 0.05 })); // 멀리서 엽전이 짤랑거려요
  }
  function place() { // 주인공에게서 far만큼 떨어진 트인 자리. 화면에 보이는 위쪽부터 물어봐요
    const me = F.me, [a, b] = THIEF.far; let best = null, bs = 1e9, pad = F.world.land && F.world.land.pad;
    for (let i = 0; i < 26 && bs > 3; i++) { const k = Math.PI + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.24, r = rnd(a, b), x = me.x + Math.sin(k) * r, z = me.z + Math.cos(k) * r; if (F.blocked(x, z) || !F.clearTo(x, z) || (pad && Math.hypot(pad.x - x, pad.z - z) < 2.5)) continue; const s = (H.onScreen(x, z) ? 0 : 20) + i * 0.2; if (s < bs) { bs = s; best = { x, z }; } }
    return best || H.beside();
  }
  function arrive() {
    const at = place(); if (!at) { S.thf = 3; return; } const st = stageNow(), P = thiefPay(st, THIEF.hp, THIEF.secs), me = F.me, { x, z } = at, old = back, lv = foeLv(st); back = null; S.thf = THIEF.off; if (!bag) bag = makeBag(); shapes();
    const fig = makeFigure({ robe: '#262231', robe2: '#3d3650', sash: '#c9962f', skin: '#d9a87c', hat: 'dugeon', hatColor: '#1a1724', mask: null, weapon: 'none', size: THIEF.size, bulk: 0.95, short: true, light: view.low }), f = H.newActor(fig), hp = P.hp;
    const veil = new THREE.Mesh(new THREE.SphereGeometry(0.188, 18, 7, 0, TAU, Math.PI * 0.53, Math.PI * 0.38), new THREE.MeshLambertMaterial({ color: '#14121c', side: THREE.DoubleSide })); veil.position.set(0, 0.015, 0.012); fig.head.add(veil); // 눈만 내놓은 두건
    Object.assign(f, {
      stage: st, kind: st.foes[0], key: '', role: '', big: false, rich: false, boss: false, alive: true, trait: null, aura: null, plate: null, pace: 1, wake: 0, lag: 0, id: H.id(), rank: 0, blow: null, broke: false, slamT: 1e9, lv, L: st.ilv, spot: null,
      st: { hp, atk: 0, exp: 0, coin: 0 }, hp: hp * (old ? old.k : 1), max: hp, due: 0, crack: 0, psn: 0, psnT: 0, psnL: 0, stunT: 0, open: 0, openK: 0, weak: 0, weakK: 0, chip: GOLD, clips: [],
      mode: 'come', t: 0, hurt: 0, busy: 0, cd: 1, hit: 0, blind: 0, late: 0, gasped: false, ran: false, hop: 0, x, z, y: F.ground(x, z), yaw: Math.atan2(me.x - x, me.z - z), look: 0, hx: x, hz: z, gx: x, gz: z, going: false, wait: 0, mate: null, sits: false, d: Math.hypot(x - me.x, z - me.z), drop: THIEF.jump,
      shield: 0, gasp: 0, cast: 0, rt: 0, thief: { mode: 'look', t: THIEF.look, left: THIEF.stay, age: 0, side: chance(0.5) ? 1 : -1, home: { x: me.x, z: me.z }, cut: old ? old.cut : 0, again: !!old && old.again, was: hp * (old ? old.k : 1), coin: P.coin, purse: 0, spray: 0, pant: 0, drip: 0, tail: null, tailT: 0, trip: 0, gap: 0, firm: 0, turn: 0, bend: 0, want: 0, ask: 0, stuck: 0, gone: false, said: false, tip: V(), lip: V() }, // tip: 화살표가 가리킬 몸 가운데, lip: 말풍선 자리(이름표 위)
    });
    f.plate = { p: V(), title: NAME, sub: '', gold: true, ok: true, tap: () => { H.chase(f); grab(f); H.dash(); } };
    bag.k = THIEF.sack[f.thief.cut]; bag.pop = 0; bag.down = -1; carry(f, SHUT.carry); bag.g.visible = true; fig.root.visible = true; scene.add(fig.root); H.setLoop(f, 'run'); foes.push(f); T = f; mine = false; gaveUp = 0; jump(f, 0);
    F.ui('log', `${NAME} 출현`, '', GOLD); snd('swing', { gain: 0.5, rate: 0.8 });
  }
  function jump(f, dt) { // 숲 뒤에서 껑충 뛰어내려요
    f.drop -= dt; f.thief.age += dt; const k = 1 - clamp(f.drop / THIEF.jump, 0, 1); show(f, dt); const p = f.fig.root.position, o = 3.2 * (1 - k); p.x -= Math.sin(f.yaw) * o; p.z -= Math.cos(f.yaw) * o; p.y += 3.4 * (1 - k * k) + 0.6 * Math.sin(Math.PI * k);
    if (f.drop > 0) return; f.drop = 0; H.setLoop(f, 'guard'); f.fig.squash(1.5); bag.pop = 0.4; const at = up(f.x, f.z); fx('dust', at, { n: 14, size: 1.3 }); fx('ring', at, { color: GOLD, size: 4.4, secs: 0.6, flat: true }); fx('glint', f.fig.chest, { secs: 0.5, size: 1.4, color: '#ffe9a0' }); spray(mouth(), 16, 1, 1.8); snd('hitBig', { gain: 0.35, rate: 1.1, pan: H.panOf(f) }); snd('coins', { gain: 0.7, pan: H.panOf(f) }); buzz(20);
  }

  // ───────── 달아나기 ─────────
  function set(f, mode, secs) {
    const q = f.thief; q.mode = mode; q.t = secs; if (mode === 'run') { carry(f, SHUT.carry); q.ask = 0; q.tail = null; if (chance(0.35)) q.side = -q.side; H.setLoop(f, 'run'); return; }
    carry(f, SHUT.lie); q.bend = q.turn = 0; if (mode === 'rest') { H.setLoop(f, 'stagger'); return; }
    if (mode === 'flat') { f.fig.play('fall', { wind: 0.16 }); f.loop = ''; fx('dust', up(f.x, f.z), { n: 9, size: 1 }); snd('down', { gain: 0.35, rate: 1.3, pan: H.panOf(f) }); } else H.setLoop(f, 'stagger');
  }
  function course(f) { // 어느 쪽으로 달릴지: 주인공이 있던 자리를 둥글게 돌면서, 가까이 붙으면 벌려요. 막힌 데와 포탈은 비켜 가요
    const q = f.thief, me = F.me, [r0, r1] = THIEF.ring, hx = f.x - q.home.x, hz = f.z - q.home.z, r = Math.hypot(hx, hz) || 0.01, ux = hx / r, uz = hz / r, d = Math.hypot(f.x - me.x, f.z - me.z) || 0.01, pull = clamp(((r0 + r1) / 2 - r) / 2.4, -1.4, 1.4), off = clamp((5.5 - d) / 3, 0, 1.3), pad = F.world.land && F.world.land.pad;
    const base = Math.atan2(uz * q.side + ux * pull + ((f.x - me.x) / d) * off, -ux * q.side + uz * pull + ((f.z - me.z) / d) * off); let best = base, bs = -1e9, room = 0;
    for (const a of FAN) {
      const t = base + a * q.side, sx = Math.sin(t), cz = Math.cos(t); let free = 0; for (const p of PROBE) { if (F.blocked(f.x + sx * p, f.z + cz * p)) break; free = p; }
      const s = free - Math.abs(a) * 1.05 - Math.abs(angDiff(f.yaw, t)) * 0.3 - (pad && Math.hypot(pad.x - f.x - sx * 2, pad.z - f.z - cz * 2) < 2.2 ? 4 : 0); if (s > bs) { bs = s; best = t; room = free; }
    }
    if (room < 1) q.side = -q.side; return best;
  }
  function runStep(f, dt) {
    const q = f.thief, x0 = f.x, z0 = f.z, yaw0 = f.yaw; if ((q.ask -= dt) <= 0) { q.ask = 0.12; q.want = course(f); } const spin = THIEF.burst - q.t < THIEF.spin[1], off = H.turnTo(f, q.want, spin ? THIEF.spin[0] : THIEF.turn, dt);
    const slow = (f.cold > 0 ? THIEF.cold : 1) * (q.trip > 0 ? THIEF.tripK : 1) * (spin ? clamp(Math.cos(off), 0.1, 1) : 1); H.speedTo(f, THIEF.v * slow, 26, 40, dt); const way = F.freeDir(f, f.yaw, 0.5); F.slide(f, Math.sin(way) * f.v * dt, Math.cos(way) * f.v * dt);
    if (dt > 0 && !spin) { q.turn = damp(q.turn, clamp(angDiff(yaw0, f.yaw) / dt, -3, 3), 9, dt); q.bend = damp(q.bend, clamp(-q.turn * 0.2, -THIEF.lean, THIEF.lean) * (f.v / THIEF.v), 9, dt); } H.setLoop(f, 'run');
    if (Math.hypot(f.x - x0, f.z - z0) < f.v * dt * 0.3) { if ((q.stuck += dt) > 0.25) { q.stuck = 0; q.side = -q.side; q.ask = 0; } } else q.stuck = 0;
    if ((q.drip -= dt) <= 0) { q.drip = 0.1; const p = mouth(); toss(p.x, p.y, p.z, rnd(-0.5, 0.5), rnd(0.6, 1.6), rnd(-0.5, 0.5), 2); } // 지나간 자리에 엽전이 점점이 남아요
    if ((q.tailT -= dt) <= 0) { q.tailT = 0.07; const p = V(f.x - Math.sin(f.yaw) * 0.5, f.y + 0.5, f.z - Math.cos(f.yaw) * 0.5); if (q.tail) fx('trail', q.tail, p, { color: '#ffb52e', size: 0.34, secs: 0.75 }); q.tail = p; }
  }
  function body(f, dt) { // 도적의 한 프레임. field.js의 foeStep이 불러요. 참을 돌려주면 치워요
    const q = f.thief; f.mode = 'come'; f.fig.root.visible = true; if (f.drop > 0) { jump(f, dt); return false; }
    H.tox(f, dt); if (!f.alive) return false; bleed(f); q.age += dt; f.open -= dt; f.weak -= dt; f.cold = Math.max(0, (f.cold || 0) - dt); q.trip -= dt; q.gap -= dt; q.firm -= dt; H.drift(f, dt);
    const thrown = f.hurt > 0.2, dizzy = f.stunT > 0 ? Math.min(f.stunT, THIEF.stun) : 0; f.hurt = 0; f.stunT = 0;
    if (H.truce()) { q.bend = 0; H.speedTo(f, 0, 12, 24, dt); if (q.mode === 'run') H.setLoop(f, 'guard'); show(f, dt); return false; } // 창이 열려 있으면 같이 기다려요
    if ((thrown || dizzy > 0.1) && q.firm <= 0 && q.mode !== 'puff') { q.firm = THIEF.firm + THIEF.flat; f.v = 0; set(f, thrown ? 'flat' : 'dizzy', thrown ? THIEF.flat : dizzy); }
    if (q.mode !== 'look') q.left -= dt; q.t -= dt;
    if (q.mode === 'look') { H.turnTo(f, F.toward(f, F.me), 9, dt); if (!q.said && q.t < THIEF.look * 0.5) { q.said = true; F.ui('bubble', q.lip, pick(THIEF.say.see), 1.1); f.fig.play('hit', { wind: 0.05 }); f.fig.squash(1.4); snd('cue', { gain: 0.5, rate: 1.7, pan: H.panOf(f) }); } if (q.t <= 0) set(f, 'run', THIEF.burst); }
    else if (q.mode === 'puff') { H.speedTo(f, 0, 12, 24, dt); if (q.t <= 0) { slip(f); return true; } }
    else if (q.left <= 0 && q.mode !== 'flat' && q.mode !== 'dizzy') { set(f, 'puff', 0.34); H.setLoop(f, 'guard'); f.fig.play('throw', { wind: 0.2 }); F.ui('bubble', q.lip, pick(THIEF.say.out), 0.9); snd('throw', { gain: 0.6, pan: H.panOf(f) }); }
    else if (q.mode === 'run') { runStep(f, dt); if (q.t <= 0) { f.v *= 0.4; set(f, 'rest', THIEF.rest); } }
    else { H.speedTo(f, 0, 12, 26, dt); H.glide(f, dt); if (q.mode === 'rest') { H.turnTo(f, F.toward(f, F.me), 4, dt); if ((q.pant -= dt) <= 0) { q.pant = 0.32; fx('smoke', V(f.x + Math.sin(f.yaw) * 0.4, f.y + 1, f.z + Math.cos(f.yaw) * 0.4), { n: 2, color: '#eef3f6' }); } } if (q.t <= 0) { f.fig.squash(0.8); set(f, 'run', THIEF.burst); } }
    H.keepOff(f); f.y = damp(f.y, F.ground(f.x, f.z), 16, dt); show(f, dt); return false;
  }
  function show(f, dt) { const r = f.fig.root, q = f.thief; H.put(f); r.rotation.z = q.bend; r.rotation.x = damp(r.rotation.x, q.mode === 'rest' && f.drop <= 0 ? 0.26 : 0, 10, dt); if (bag.down === SHUT.lie) bag.g.rotation.x = -r.rotation.x; q.tip.set(f.x, f.y + 0.9, f.z); q.lip.set(f.x, f.y + f.fig.height + 0.72, f.z); bagStep(f, dt); f.fig.speed = Math.abs(f.v); f.fig.update(dt); }

  // ───────── 흘리기 ─────────
  const worth = (f, n) => f.thief.coin * n * (1 + F.stat.coin + starGain(f.stage.i));
  function bleed(f) { // 줄어든 체력만큼 은자를 흘려요. 독과 불에 탄 것도 세요. 눈금을 지날 때마다 장비가 하나 튀어나와요
    const q = f.thief, now = Math.max(0, f.hp), lost = (q.was - now) / f.max; if (lost <= 0) return; q.was = now; q.purse += worth(f, THIEF.coin * lost); const n = Math.floor(q.purse); if (n > 0) { q.purse -= n; gainCoin(n); fx('num', V(f.x, f.y + f.fig.height + 0.5, f.z), '', { cls: 'gold', key: 'gold', val: n, pre: '+' }); }
    bag.pop = Math.max(bag.pop, 0.22); if (H.clock() > q.spray + 0.1) { q.spray = H.clock(); const p = mouth(); spray(p, clamp(Math.round(lost * 70), 3, 12), 1, 0.9); fx('coins', p, F.me.fig.chest, { n: clamp(Math.round(lost * 50), 2, 8) }); snd('coins', { gain: 0.35, rate: rnd(1, 1.2), pan: H.panOf(f) }); }
    while (q.cut < THIEF.cut.length && now / f.max <= THIEF.cut[q.cut]) { q.cut++; bag.pop = 0.45; const p = mouth(), s = spotBy(f, rnd(TAU), rnd(1.3, 2)); lob(p, s.x, s.z, thiefGear(f.stage, THIEF.min), true, f.alive && f.hp > 0 ? 0 : q.cut * 0.1); fx('ring', p, { color: GOLD, size: 1.8, secs: 0.3 }); }
  }
  function spotBy(p, a, r) { for (const k of [1, 0.7, 0.4]) for (const b of [0, 0.6, -0.6]) { const x = p.x + Math.sin(a + b) * r * k, z = p.z + Math.cos(a + b) * r * k; if (!F.blocked(x, z)) return { x, z }; } return { x: p.x, z: p.z }; }
  function struck(f) { // 맞았어요. 1초에 한 번까지 휘청여요
    const q = f.thief; if (q.gap > 0 || q.mode !== 'run' || f.drop > 0) return; q.gap = THIEF.tripGap; q.trip = THIEF.trip; f.fig.play('hit', { wind: 0.05 }); fx('dust', up(f.x, f.z), { n: 4, size: 0.7 });
  }

  // ───────── 잡기와 놓치기 ─────────
  let geyser = null; // 솟구치는 은자 { x, y, z, t, n }
  function win(f) { // 잡았어요. 자루가 터지고 은자가 두 층 높이로 솟아요
    const q = f.thief, st = f.stage, { x, z } = f, h = f.fig.height; f.hp = 0; bleed(f); q.gone = true; if (q.purse >= 0.5) gainCoin(q.purse);
    Object.assign(f, { alive: false, mode: 'flee', t: 2.1, hop: 0, ran: true, v: 0, ix: 0, iz: 0, due: 0, psn: 0, stunT: 0, burn: 0, cold: 0, hit: 0, busy: 0 }); f.fig.root.rotation.x = f.fig.root.rotation.z = 0; if (f.plate) f.plate = null;
    const at = mouth(); carry(f, SHUT.lie); bag.g.visible = false; f.fig.crack(1); f.broke = true; f.fig.play('fall', { wind: 0.14 }); F.ui('bubble', f.fig.head, pick(THIEF.say.lose), 1.4);
    snd('split', { gain: 0.8 }); snd('chest', { gain: 1 }); snd('gong', { gain: 0.6, rate: 1.2 }); F.slow(0.25, 0.4); F.shake(0.03); buzz(50); fx('burst', up(x, z), { color: '#ffc83a', size: 4, secs: 1.1 }); fx('ring', up(x, z), { color: GOLD, size: 8, secs: 0.7, flat: true }); fx('spark', at, { n: 30, color: '#ffe08a', power: 1.6 }); fx('chips', at, { n: 18, color: '#e0a02a', power: 1.6 }); geyser = { x, y: f.y + 0.5, z, t: PRIZE.rise, n: 0 };
    for (let i = 0; i < 5; i++) F.later(0.15 + i * 0.2, () => { fx('coins', V(x, F.ground(x, z) + 1.2, z), F.me.fig.chest, { n: 12 }); snd('coins', { gain: 0.5, rate: 0.9 + i * 0.08 }); });
    let n = PRIZE.n; for (const p of PRIZE.more) if (chance(p)) n++; const gears = thiefPrize(st, n, THIEF.min, PRIZE.best, PRIZE.uniq), turn = chance(0.5) ? 1 : -1, from = V(x, f.y + 0.8, z); gears.forEach((got, i) => { const a = turn * (Math.PI / (2 * n) + ((i + 1) * TAU) / n), dx = Math.sin(a) * 1.9, dz = Math.cos(a) * 1.9, k = [1, 0.6, 0.25].find((q) => !F.blocked(x + dx * q, z + dz)), s = k ? { x: x + dx * k, z: z + dz } : spotBy(f, a, 1.9); /* 이름이 겹치지 않게 앞뒤로 어긋난 자리. 막혔으면 옆으로만 좁혀요. 가장 좋은 것이 맨 앞 */ lob(from, s.x, s.z, got, i < n - 1, 0.45 + i * 0.16); });
    const id = pick(BREW_IDS); giveBrew(id, PRIZE.brew); const xin = gainXin(PRIZE.xin, st.zone); F.ui('log', `${NAME} 처치`, '', GOLD); F.ui('log', '영약 획득', BREW[id].name, BREW[id].color, `${PRIZE.brew / 60}분`); F.ui('log', '심득 획득', '', '', `+${fmtNum(xin)}`);
    F.later(0.3, () => fx('num', V(x, F.ground(x, z) + h + 1, z), `심득 +${fmtNum(xin)}`, { cls: 'gold big' })); H.flowUp(1, f); H.linger(1.9); S.thf = rnd(THIEF.every[0], THIEF.every[1]); back = null; if (TIDE.secs > 0) owe = TIDE.wait;
  }
  function slip(f) { // 연막 속으로 사라져요. 처음 놓친 것이면 남은 자루를 메고 한 번 더 와요
    const q = f.thief; q.gone = true; puff(f); back = q.again ? null : { k: f.hp / f.max, cut: q.cut, again: true }; const R = back ? THIEF.again : THIEF.every; S.thf = rnd(R[0], R[1]); F.ui('log', `${NAME} 도주`, '', '#c9c2d6');
  }
  function puff(f) { fx('smoke', V(f.x, f.y + 0.7, f.z), { n: 26, color: '#cfc8dc' }); fx('smoke', V(f.x, f.y + 1.1, f.z), { n: 12, color: '#8d86a0' }); fx('ring', up(f.x, f.z), { color: '#d8d0ea', size: 3.6, secs: 0.4, flat: true }); snd('boom', { gain: 0.35, rate: 1.6, pan: H.panOf(f) }); }
  function lost(f) { // 인형을 치우기 바로 전. 잡지도 놓치지도 않았으면 떠나거나 보스와 싸우느라 사라진 거예요
    if (T === f) { T = null; mine = false; } if (bag) { bag.g.removeFromParent(); bag.down = -1; } if (!f.thief.gone && f.alive) { back = { k: f.hp / f.max, cut: f.thief.cut, again: f.thief.again }; S.thf = THIEF.off; }
  }
  function fall() { soon = 0; if (!T) return; const f = T; if (f.alive) puff(f); H.drop(f); } // 주인공이 쓰러졌어요

  // ───────── 황금 시간 ─────────
  const golden = () => !!tide && !arena.on;
  function open() { // 들판의 졸개가 모두 금빛이 되고, 떼로 몰려와요
    owe = 0; tide = { left: TIDE.secs, skin: 0 }; const me = F.me; F.ui('zone', TIME); F.ui('log', '', TIME, GOLD, `은자 ${TIDE.coin}배, 장비 ${TIDE.drop}배`); F.beam(GOLD, 1.4, 1.2); fx('burst', up(me.x, me.z), { color: '#ffc83a', size: 4, secs: 0.9 }); for (let i = 0; i < 3; i++) F.later(i * 0.14, () => fx('ring', up(F.me.x, F.me.z), { color: GOLD, size: 7 + i * 5, secs: 0.8, flat: true }));
    snd('ascend', { gain: 0.7 }); snd('coins', { gain: 0.8 }); buzz(50); H.wake();
  }
  function shut(quiet) { if (!tide) return; tide = null; if (!quiet) { F.ui('log', `${TIME} 종료`, '', GOLD); snd('coin', { gain: 0.5, rate: 0.7 }); } }
  function tideStep(dt) {
    if (owe > 0) { if (!H.truce() && (owe -= dt) <= 0) { if (H.free() && !H.swollen()) open(); else owe = 0.3; } } // 폭풍이나 대습격과 겹치면 그것이 끝난 뒤에 열려요
    if (tide && !H.truce() && (tide.left -= dt) <= 0) shut(); if (!haloMesh) return; let n = 0;
    if (golden() && !view.rest) {
      const skin = (tide.skin -= dt) <= 0, fade = clamp(tide.left * 2, 0, 1); if (skin) tide.skin = 0.16; _q.copy(ctx.cam.quaternion);
      for (const f of foes) { if (!f.alive || f.boss || f.dae || f.thief || f.d > 24) continue; if (skin && !(f.iced > H.clock())) f.fig.flash('#ffae1e', 0.5); if (n < 64) { const h = f.fig.height, p = f.fig.root.position, s = h * (1.45 + 0.1 * Math.sin(tide.left * 6 + f.id)) * fade; haloMesh.setMatrixAt(n++, _m.compose(_p.set(p.x, p.y + h * 0.55, p.z), _q, _s.set(s * 0.95, s * 1.15, 1))); } }
    }
    haloMesh.material.opacity = 0.62 * lamp.dim; haloMesh.count = n; haloMesh.visible = n > 0; if (n) haloMesh.instanceMatrix.needsUpdate = true;
  }
  let chinkAt = -9;
  function cash(f, got, st) { // 황금 시간에 쓰러진 졸개: 은자와 장비를 배수만큼 더 줘요. got은 벌써 받은 은자
    if (!golden()) return; const more = gainCoin(got * (TIDE.coin - 1)), p = V(f.x, f.y + f.fig.height * 0.6, f.z); fx('num', V(f.x, f.y + f.fig.height + 0.45, f.z), '', { cls: 'gold big', key: 'gold', val: more, pre: '+' }); spray(p, view.low ? 4 : 8, 1.15, 0.8); fx('coins', p, F.me.fig.chest, { n: 4 }); fx('spark', p, { n: 7, color: '#ffe08a', power: 0.9 });
    if (H.clock() > chinkAt) { chinkAt = H.clock() + 0.12; snd('coins', { gain: 0.4, rate: rnd(0.95, 1.2), pan: H.panOf(f) }); } for (let i = 1; i < TIDE.drop; i++) { if (firstGround() && !chance(firstGround().drop)) continue; const s = spotBy(f, rnd(TAU), rnd(0.5, 1)); H.dropGear(s.x, F.ground(s.x, s.z), s.z, rollDrop(st, false)); }
  }

  // ───────── 쫓기 ─────────
  const path = H.newPath(), aim = { x: 0, z: 0, stop: 0 }, at2 = { x: 0, z: 0 }; let pathAt = -9;
  const put2 = (x, z, stop) => { aim.x = x; aim.z = z; aim.stop = stop; return aim; };
  const keen = () => !!T && T.alive && T.drop <= 0 && (S.auto || mine) && H.clock() > gaveUp && H.able(); // 지금 도적을 쫓는 중인지
  function grab(f) { mine = !!f && f === T; if (mine) gaveUp = 0; }
  const still = () => !!T && T.thief.mode !== 'run' && T.thief.mode !== 'look';
  function meet() { // 도적과 만날 자리. 도는 쪽으로 미리 그려 보고, 숨 고를 자리보다 더 앞은 보지 않아요
    const f = T, q = f.thief, me = F.me, pace = H.pace(); let { x, z, yaw } = f; if (q.mode === 'run') for (let t = 0; t < q.t && Math.hypot(x - me.x, z - me.z) > pace * t + 0.7; t += 0.1) { yaw += clamp(q.turn, -1.2, 1.2) * 0.1; const nx = x + Math.sin(yaw) * THIEF.v * 0.1, nz = z + Math.cos(yaw) * THIEF.v * 0.1; if (F.blocked(nx, nz)) break; x = nx; z = nz; }
    at2.x = x; at2.z = z; return at2;
  }
  function steer(x, z, stop) { // 곧게 갈 수 있으면 곧장, 아니면 길의 다음 모퉁이로
    if (F.clearTo(x, z)) return put2(x, z, stop); const me = F.me, now = H.clock(); if (now > pathAt || Math.abs(path.tx - x) + Math.abs(path.tz - z) > 1.5) { pathAt = now + 0.4; H.find(x, z, path); }
    if (!path.ok || !path.n) return null; while (path.i < path.n - 1 && Math.hypot(path.x[path.i] - me.x, path.z[path.i] - me.z) < 0.5) path.i++; return put2(path.x[path.i], path.z[path.i], path.i === path.n - 1 ? stop : 0);
  }
  function prefer(cur, arms) { return cur !== T && T.d <= arms + 0.1 && H.eyes(T) ? T : null; } // 팔이 닿으면 누구보다 먼저
  function lead(arms) { // 발이 갈 데. 가는 길에 닿는 적은 그대로 쳐요
    if (!keen()) return null; const stop = Math.max(1, arms * 0.55); if (T.d <= stop && H.eyes(T)) return put2(T.x, T.z, stop); const p = meet(), to = steer(p.x, p.z, still() ? stop : 0.3) || steer(T.x, T.z, stop); if (!to) gaveUp = H.clock() + 1.5; return to; // 길이 없으면 잠깐 놓아두고 하던 사냥을 해요
  }
  function skill(f, d) { // 자동의 스킬. 숨 고르는 동안 모으거나 기절시키는 것부터 쓰고, 가는 길의 몇 안 되는 졸개에게는 아껴요. -2면 여느 때처럼 골라요
    if (!keen() || !S.auto) return -2; if (f !== T) return F.crowd(4) < 5 ? -1 : -2; if (!still()) return -2; const k = H.arts(d); return k === undefined ? -2 : k;
  }

  // ───────── 매 프레임 ─────────
  function step(dt, live) {
    coinStep(dt); starStep(dt); if (geyser) { geyser.n += (view.low ? 60 : 105) * Math.min(dt, geyser.t); for (; geyser.n >= 1; geyser.n--) { const a = rnd(TAU), r = rnd(0.3, 2); toss(geyser.x, geyser.y, geyser.z, Math.sin(a) * r, rnd(8, 12), Math.cos(a) * r, 1.1); } if ((geyser.t -= dt) <= 0) geyser = null; }
    if (!live || !THIEF.on) return; if (first) { first = false; owe = 0.1; shapes(); } tideStep(dt); clockStep(dt);
  }
  let first = Q.get('thief') === 'gold'; if (TEST) S.thf = 3; // first: 시험 주소로 켰을 때 들판에 서면 바로 황금 시간
  function leave() { soon = 0; mine = false; /* 열리기 바로 전에 떠났으면 황금 시간은 다음 들판에서 열려요 */ shut(true); geyser = null; pool.length = 0; coinStep(0); tideStep(0); for (let i = stars.length - 1; i >= 0; i--) dropStar(i); }

  return {
    step, body, struck, win, lost, fall, leave, cash, grab, keen, calls: () => keen() && !H.truce(), prefer, lead, skill, meet, foe: () => T,
    on: () => !!T || !!tide || owe > 0, golden, // on: 비석과 대두목과 난입 고수가 기다려야 하는지
    mark: () => (T && T.alive && T.drop <= 0 ? { tip: T.thief.tip, k: clamp(T.thief.left / THIEF.stay, 0, 1) } : null), share: () => (golden() ? clamp(tide.left / TIDE.secs, 0, 1) : 0), // 화살표가 가리킬 자리와 남은 몫, 황금 시간의 남은 몫
  };
}
