// 지닌 보물(relic.js)이 들판에서 하는 일. 보물마다 규칙을 하나씩 바꿔요. 지역 보물이 나오는 순간의 빛기둥도 여기서 세워요.
// field.js가 매 프레임 step을, 맞힐 때 hit, 쓰러뜨릴 때 kill, 스킬을 쓸 때 pre와 cast, 쓰러질 때 save, 땅을 떠날 때 leave를 불러요.
// 보물이 낸 피해(hurt)는 zap이라 전설 효과나 다른 보물을 또 터뜨리지 않아요. 보물이 잡은 적으로는 등불도 단풍도 늘지 않아요(own).
import { THREE, S, V, view, arena, clamp, damp, rnd, TAU, canvasTex, dotTex, angDiff, report } from './core.js';
import { RELIC, TREASURE, TEST_Z, lvK, relicHunt, burnOn, BURN } from './relic.js';
import { relicUrl } from './relic_art.js';
import { dropMore, rollDrop } from './data.js';
import { makeFigure } from './figure.js';
import { EVENT } from './voice.js';

const live = (f) => f && f.alive && !(f.drop > 0), plain = (f) => !f.boss && !f.big && !f.rich; // plain: 우두머리도 정예도 아닌 보통 졸개
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z); // 놋방울이 넓힌 거리(F.gapOf)와 섞이지 않게 여기서는 곧은 거리를 재요
const CLAY = { robe: '#c07a4a', robe2: '#8a4c2a', sash: '#6e3a20', hat: 'topknot', mask: 'clay', weapon: 'spear', size: 0.96, short: true, light: true };

export function makeRelic(F, H) {
  const { foes, fx, snd, later, ok, strike, roll } = F, scene = F.ctx.scene;
  let Q = null, E = null, z = -1, k = 1, own = 0; // 지닌 보물의 숫자, 하는 일, 번호, 단계가 키우는 몫, 보물이 때리는 중인지
  const mem = RELIC.map(() => ({ n: 0, until: 0 })); // 보물마다 세던 수(n)와 다시 쓸 수 있는 때(until, 들판 시계). 땅을 떠나거나 보물을 바꿔도 이어져요

  // ───────── 도구 ─────────
  const at = (o, up = 0.07) => V(o.x, (o.y || 0) + up, o.z), me = () => F.me;
  const ring = (p, c, size, secs = 0.4) => fx('ring', p, { color: c, size, secs, flat: true });
  function hurt(f, v, o) { own++; try { strike(f, roll(v), { zap: true, quiet: true, color: Q && Q.c, ...o }); } finally { own--; } }
  const after = (s, fn) => { const was = Q; later(s, () => { if (Q === was) fn(); }); }; // 날아가는 사이 보물을 바꿔 지녔으면 그만둬요. 바뀐 보물에는 없는 숫자가 있어서 피해가 깨져요
  function sweep(p, r, v, o) { let n = 0; for (const f of foes.slice()) if (live(f) && far(f, p) < r) { hurt(f, v, { main: n === 0, ...o }); n++; } return n; }
  const near = (p, r) => { let best = null, bd = r; for (const f of foes) if (live(f)) { const d = far(f, p); if (d < bd) { bd = d; best = f; } } return best; };
  const awake = (f, r) => live(f) && f.d < r && (f.boss || f.mode !== 'idle' || f.d < 4); // 아직 모르고 서 있는 먼 졸개는 건드리지 않아요
  function thick(r, wide) { let best = null, bn = 0; for (const f of foes) { if (!awake(f, r)) continue; let n = f.boss ? 1.5 : 1; for (const o of foes) if (o !== f && live(o) && far(o, f) < wide) n++; if (n > bn) { bn = n; best = f; } } return best; } // 적이 가장 몰린 곳
  const flat = (map, color, add) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map, color, transparent: true, depthWrite: false, toneMapped: false, fog: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending })); m.renderOrder = 2; m.visible = false; scene.add(m); return m; };
  const sprite = (map, color = '#fff', add = true) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map, color, transparent: true, depthWrite: false, toneMapped: false, fog: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending })); m.visible = false; m.renderOrder = 6; scene.add(m); return m; };
  const many = (n, make) => Array.from({ length: n }, () => ({ on: false, t: 0, x: 0, y: 0, z: 0, m: make() }));
  const drop = (...list) => { for (const o of list) { scene.remove(o); o.traverse((e) => { if (e.geometry && !e.isSprite) e.geometry.dispose(); const t = e.material; if (!t) return; if (t.map && t.map !== dotTex()) t.map.dispose(); t.dispose(); }); } }; // 다 쓴 그림은 기기에서도 지워요. dotTex와 스프라이트의 판은 다 같이 쓰는 것이라 둬요
  const hide = (list) => { for (const o of list) { o.on = false; o.m.visible = false; } };
  let pic = null, picZ = -1, picT = 0, picSpin = 0; // 머리 위에 잠깐 뜨는 보물 그림
  function emblem(secs = 1, spin = 0) {
    if (view.rest) return; if (!pic) { pic = sprite(null, '#fff', false); pic.material.depthTest = false; pic.renderOrder = 9; }
    if (picZ !== z) { picZ = z; if (pic.material.map) pic.material.map.dispose(); pic.material.map = null; const c = z, im = new Image(); im.onload = () => { if (picZ !== c) return; pic.material.map = canvasTex(160, 160, (g) => g.drawImage(im, 0, 0, 160, 160)); pic.material.needsUpdate = true; }; im.src = relicUrl(z); }
    picT = secs; picSpin = spin;
  }
  function emblemStep(dt) { if (!pic) return; picT -= dt; const on = picT > 0 && !!pic.material.map && !!me(); pic.visible = on; if (!on) return; const m = me(); pic.position.set(m.x, m.y + m.fig.height + 0.75, m.z); pic.material.rotation = picSpin ? picT * picSpin : 0; const s = 0.75 * clamp(picT * 5, 0, 1); pic.scale.set(s, s, 1); }

  // ───────── 나오는 순간: 그 자리에 높은 금빛 기둥이 서고, 그림은 화면(relic_ui.js)이 그 자리에서 천천히 내려 보내요 ─────────
  let pillar = null, pilT = 0; const PIL = 3.2, late = []; // late: 얻었지만 아직 기둥을 못 세운 보물
  const fade = () => canvasTex(4, 128, (g) => { const q = g.createLinearGradient(0, 0, 0, 128); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(0.5, 'rgba(255,255,255,.55)'); q.addColorStop(1, 'rgba(255,255,255,1)'); g.fillStyle = q; g.fillRect(0, 0, 4, 128); }); // 위로 갈수록 옅어지는 빛
  function raise(p, i, n) {
    if (!pillar) { pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.62, 14, 24, 1, true).translate(0, 7, 0), new THREE.MeshBasicMaterial({ map: fade(), color: '#ffd35a', transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false, fog: false })); pillar.renderOrder = 4; scene.add(pillar); }
    pillar.position.set(p.x, p.y, p.z); pillar.visible = true; pilT = PIL; F.slow(0.3, 0.5);
    ring(at(p), '#ffe08a', 5, 0.9); later(0.25, () => ring(at(p), '#ffd35a', 7.5, 0.9)); fx('burst', at(p, 0.05), { color: '#ffd35a', size: 4, secs: 1.3 }); fx('spark', at(p, 0.7), { n: 26, color: '#ffe9a8', power: 1.4 });
    snd('gong', { gain: 0.7 }); snd('legend', { gain: 1, rate: 1.1 }); later(0.4, () => snd('ascend', { gain: 0.5, rate: 1.2 }), true); F.ui('relic', { z: i, n, p: V(p.x, p.y, p.z) });
  }
  function pillarStep(dt) { if (!(pilT > 0)) return; pilT -= dt; pillar.visible = pilT > 0; const on = clamp((PIL - pilT) * 6, 0, 1) * clamp(pilT / 1.2, 0, 1), w = 0.55 + 0.5 * on; pillar.scale.set(w, 1, w); pillar.material.opacity = 0.8 * on; }

  // ───────── 불길처럼 이어지는 그림 ─────────
  const leafTex = () => canvasTex(64, 64, (g) => { g.translate(32, 34); g.beginPath(); [[0, -28], [6, -15], [15, -20], [13, -8], [27, -8], [18, 2], [23, 10], [8, 10], [3, 15], [3, 28], [-3, 28], [-3, 15], [-8, 10], [-23, 10], [-18, 2], [-27, -8], [-13, -8], [-15, -20], [-6, -15]].forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fillStyle = '#ff4a2e'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#ffb08a'; g.stroke(); });
  const lampTex = () => canvasTex(64, 64, (g) => { const q = g.createRadialGradient(32, 32, 2, 32, 32, 31); q.addColorStop(0, '#fffbe0'); q.addColorStop(0.3, 'rgba(255,214,120,.95)'); q.addColorStop(0.55, 'rgba(255,140,90,.4)'); q.addColorStop(1, 'rgba(255,120,90,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); });

  // ───────── 스무 보물 ─────────
  // start를 부르면 { step(dt), kill(f), hit(f, q, o, src), pre(i, f), cast(i, f), stop() } 가운데 필요한 것만 돌려줘요. src: 기본 공격이면 1, 스킬이면 2
  const MAKE = [
    () => { // 놋방울: 잡을수록 넓어져요. 발밑의 가는 원이 지금 닿는 데예요
      let n = 0, t = 0, w = 0; const m = new THREE.Mesh(new THREE.RingGeometry(0.975, 1, 72).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: Q.c, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false })); m.renderOrder = 2; scene.add(m);
      return { wide: () => 1 + w, kill() { const was = n; n = Math.min(n + Q.step * k, Q.max); t = Q.secs; if (was < Q.max && n >= Q.max) { snd('cup', { gain: 0.5 }); emblem(0.9); } },
        step(dt) { if (t > 0 && (t -= dt) <= 0) n = 0; w = damp(w, n, n > w ? 9 : 4, dt); const r = H.base() * (1 + w); m.visible = w > 0.01; m.scale.set(r, 1, r); m.position.set(me().x, me().y + 0.06, me().z); m.material.opacity = Math.min(0.75, 0.25 + w); }, stop() { drop(m); } };
    },
    () => { // 대나무 피리: 스킬이 맞힌 그대로 조금 뒤에 한 번 더 울려요
      let left = 0;
      return { cast() { left = Q.most; const x = me().x, y = me().y, zz = me().z, yaw = me().yaw; later(Q.wait, () => { if (!ok()) return; fx('shade', V(x, y, zz), yaw, { secs: 0.5, color: Q.c, size: 1.15 }); ring(V(x, y + 0.06, zz), Q.c, 3.4, 0.5); snd('skill', { gain: 0.25, rate: 1.5 }); }); },
        hit(f, q, o, src) { if (src !== 2 || left <= 0) return; left--; const p = { x: f.x, z: f.z }, big = !!o.main, dmg = q.dmg * Q.k * k; later(Q.wait, () => { const e = live(f) ? f : near(p, 3.2); if (!ok() || !e) return; if (big) fx('impact', at(e, e.fig.height * 0.55), { color: Q.c, size: 1.7 }); own++; try { strike(e, { dmg, crit: false }, { zap: true, quiet: true, main: big, color: Q ? Q.c : '#a9f0b8', clip: o.clip, blunt: o.blunt }); } finally { own--; } }); } };
    },
    () => { // 도깨비 가면: 우두머리를 잡으면 푸른 불이 붙어요
      let t = 0, a = null; const off = () => { if (a) a.stop(); a = null; };
      return { rich: () => Q.rich, might: () => (t > 0 ? 1 + Q.atk * k : 1), kill(f) { if (!f.rich) return; t = Q.secs; off(); a = fx('aura', me().fig.root, { color: Q.c, r: 1 }) || null; F.beam(Q.c, 0.9, 0.9); fx('burst', at(me(), 0.05), { color: Q.c, size: 3, secs: 0.8 }); snd('roar', { gain: 0.5, rate: 1.3 }); emblem(1.4); }, step(dt) { if (t > 0 && (t -= dt) <= 0) off(); }, stop: off };
    },
    () => { // 얼음 구슬: 치명타에 얼고, 언 적이 깨지면 곁도 얼어요
      let n = 0, nt = 0; const ice = (f) => { if (!live(f) || !plain(f)) return; f.stunT = Math.max(f.stunT || 0, Q.secs); f.iced = H.clock() + Q.secs; f.fig.flash('#9fe2ff', Q.secs); fx('impact', at(f, f.fig.height * 0.5), { color: Q.c, size: 1.5 }); ring(at(f), Q.c, 1.3, 0.3); };
      return { hit(f, q) { if (q.crit) ice(f); }, step(dt) { if ((nt -= dt) <= 0) { nt = 0.3; n = 0; } },
        kill(f) { if (!(f.iced > H.clock()) || ++n > Q.most) return; const p = at(f); after(0.06, () => { if (!ok() || !Q) return; fx('splash', p, { color: Q.c, size: Q.r, secs: 0.45 }); ring(p, '#e6f9ff', Q.r * 2, 0.35); fx('spark', V(p.x, p.y + 0.8, p.z), { n: 10, color: '#dff6ff', power: 1.1 }); snd('crisp', { gain: 0.45, rate: rnd(1, 1.2) }); sweep(p, Q.r, Q.k * k); for (const e of foes) if (live(e) && far(e, p) < Q.r) ice(e); }); } };
    },
    () => { // 단풍 부적: 잡은 자리마다 단풍이 놓이고, 다음 스킬에 한꺼번에 터져요
      const list = many(Q.max, (() => { const t = leafTex(); return () => flat(t, '#fff', false); })()); let turn = 0;
      return { kill(f) { if (own) return; const o = list.find((e) => !e.on) || list[turn++ % list.length]; o.on = true; o.t = 0; o.x = f.x; o.y = f.y + 0.09; o.z = f.z; o.m.rotation.y = rnd(TAU); },
        cast() { let i = 0; for (const o of list) { if (!o.on) continue; o.on = false; o.m.visible = false; const p = V(o.x, o.y, o.z); after(0.18 + 0.045 * i++, () => { if (!ok() || !Q) return; ring(p, Q.c, Q.r * 1.9, 0.35); fx('petals', V(p.x, p.y + 0.5, p.z), { n: 8, r: Q.r, secs: 0.6, color: Q.c }); fx('splash', p, { color: Q.c, size: Q.r * 0.8, secs: 0.4 }); sweep(p, Q.r, Q.k * k); }); } if (i) snd('boom', { gain: 0.45, rate: 1.4 }); },
        step(dt) { for (const o of list) if (o.on) { o.t += dt; const s = 0.95 * clamp(o.t * 6, 0, 1) * (1 + 0.07 * Math.sin(o.t * 5)); o.m.visible = true; o.m.position.set(o.x, o.y + 0.5 * Math.max(0, 0.3 - o.t), o.z); o.m.scale.set(s, 1, s); } }, stop() { drop(...list.map((o) => o.m)); } };
    },
    () => { // 흑옥 인장: 필살기 뒤 몇 초 동안 스킬이 곱절로 빨리 차요
      let t = 0, a = null; const off = () => { if (a) a.stop(); a = null; };
      return { cast(i) { if (i !== 3) return; t = Q.secs * k; off(); a = fx('aura', me().fig.root, { color: Q.c, r: 1.05 }) || null; fx('vortex', at(me()), { r: 2.2, secs: 0.8, color: Q.c, turns: 1.6 }); emblem(1.2); }, step(dt) { if (!(t > 0)) return; for (let i = 0; i < 4; i++) if (H.cool[i] > 0) H.cool[i] -= dt * Q.fast; if ((t -= dt) <= 0) off(); }, stop: off };
    },
    () => { // 모래시계: 한꺼번에 여럿을 쓸면 스킬이 다 차요
      let n = 0, t = 0; const M = mem[z];
      return { kill() { if (t <= 0) { n = 0; t = Q.in; } if (++n < Q.n || M.until > H.clock()) return; M.until = H.clock() + Q.wait / k; n = 0; H.cool.fill(0); emblem(1.5, 8); ring(at(me()), Q.c, 4, 0.5); fx('vortex', at(me()), { r: 1.8, secs: 0.7, color: Q.c, turns: 2 }); snd('cue', { gain: 0.6, rate: 1.5 }); }, step(dt) { t -= dt; } };
    },
    () => { // 불씨 화로: 걸어간 자리가 타올라요
      const list = many(view.low ? 6 : 10, () => flat(dotTex(), '#ff7a2a', true)); let x = 1e9, zz = 0, tick = 0;
      return { step(dt) {
        const m = me(); if (Math.hypot(m.x - x, m.z - zz) > Q.gap) { x = m.x; zz = m.z; const o = list.find((e) => !e.on) || list.reduce((a, b) => (b.t > a.t ? b : a)); o.on = true; o.t = 0; o.x = x; o.y = m.y + 0.08; o.z = zz; }
        for (const o of list) { if (!o.on) continue; if ((o.t += dt) > Q.secs) { o.on = false; o.m.visible = false; continue; } const on = clamp(o.t * 5, 0, 1) * clamp((Q.secs - o.t) * 2, 0, 1), s = Q.r * 2.5 * (0.94 + 0.08 * Math.sin(o.t * 17 + o.x * 5)); o.m.visible = true; o.m.position.set(o.x, o.y, o.z); o.m.scale.set(s, 1, s); o.m.material.opacity = 0.9 * on; }
        if ((tick -= dt) > 0) return; tick = 0.5; for (const o of list) if (o.on) fx('spark', V(o.x + rnd(-0.5, 0.5), o.y + 0.25, o.z + rnd(-0.5, 0.5)), { n: 3, color: '#ffb04a', power: 0.55 }); if (ok()) for (const f of foes.slice()) if (live(f) && list.some((o) => o.on && far(o, f) < Q.r + 0.25)) hurt(f, Q.k * k);
      }, stop() { drop(...list.map((o) => o.m)); } };
    },
    () => ({ pack: () => 1 + Q.pack * k, more: (low) => 1 + (low ? Q.low : Q.more) }), // 벌집 향낭: 한 무리가 커지고, 한꺼번에 더 많이 나와 있어요
    () => { // 나침반: 이따금 상자가 솟아요. 자동이면 다음 무리로 가기 전에 들러요
      let box = null, tries = 0; const M = mem[z], every = () => Math.round(Q.every / k), g = new THREE.Group(), mat = (c, e = 0.25) => new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: e }), add = (geo, m, x, y, zz) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, zz); g.add(o); return o; };
      add(new THREE.BoxGeometry(0.72, 0.36, 0.48), mat('#8a4a24'), 0, 0.18, 0); add(new THREE.CylinderGeometry(0.24, 0.24, 0.72, 14, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), mat('#a85a2a'), 0, 0.36, 0).rotation.x = -Math.PI / 2; for (const x of [-0.26, 0, 0.26]) add(new THREE.BoxGeometry(0.07, 0.4, 0.51), mat('#ffd35a', 0.5), x, 0.19, 0); add(new THREE.BoxGeometry(0.14, 0.14, 0.05), mat('#ffe9a8', 0.8), 0, 0.32, 0.26);
      const light = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.4, 7, 18, 1, true).translate(0, 3.5, 0), new THREE.MeshBasicMaterial({ map: fade(), color: Q.c, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false, fog: false })); g.add(light); g.visible = false; scene.add(g);
      const shut = () => { box = null; g.visible = false; }, lose = () => { if (box) M.n += every(); shut(); }; // lose: 못 연 채 두고 온 상자는 다음 자리에서 다시 솟아요
      function rise() { for (let i = 0, a = rnd(TAU); i < 14; i++, a += 0.95) { const r = rnd(5, 8), x = me().x + Math.sin(a) * r, zz = me().z + Math.cos(a) * r; if (F.blocked(x, zz) || !F.clearTo(x, zz)) continue; box = { x, z: zz, y: F.ground(x, zz), t: 0 }; tries = 0; g.visible = true; g.rotation.y = rnd(-0.6, 0.6); ring(at(box), Q.c, 3, 0.7); fx('dust', at(box), { n: 10, size: 1 }); snd('chest', { gain: 0.5, rate: 1.2 }); emblem(1.4); return true; } return false; }
      function open() { const p = box; shut(); const st = H.stage(); snd('chest', { gain: 0.9 }); fx('spark', at(p, 0.5), { n: 20, color: '#ffe08a', power: 1.2 }); ring(at(p), '#ffe08a', 3, 0.5); H.dropGear(p.x, p.y, p.z, rollDrop(st, true, Q.min)); fx('coins', at(p, 0.5), me().fig.chest, { n: 10 }); F.addCoin(Q.coin / 0.4); }
      return { kill() { if (!arena.on) M.n++; }, goal: () => (box ? (++tries > 6 ? (open(), null) : box) : null), // 길이 막혀 몇 번을 가도 못 닿으면 그 자리에서 열려요
        step(dt) { if (!box) { if (M.n >= every() && !arena.on && rise()) M.n -= every(); return; } box.t += dt; const q = clamp(box.t * 3, 0, 1); g.position.set(box.x, box.y - 0.6 * (1 - q), box.z); light.material.opacity = 0.24 + 0.1 * Math.sin(box.t * 4); if (arena.on || far(box, me()) > 30) lose(); else if (box.t > 0.4 && far(box, me()) < 1.3) open(); }, stop() { lose(); drop(g); } };
    },
    () => { // 강물 등불: 잡을 때마다 하나씩 켜져 둘레를 돌다가, 적이 가까우면 날아가요
      const list = many(Q.max, (() => { const t = lampTex(); return () => sprite(t); })()); let turn = 0, wait = 0;
      return { kill() { if (own) return; const o = list.find((e) => !e.on); if (!o) return; o.on = true; o.t = 0; }, step(dt) {
        turn += dt * 1.9; wait -= dt; let i = 0, n = 0; for (const o of list) if (o.on) n++; const m = me();
        for (const o of list) { if (!o.on) { o.m.visible = false; continue; } o.t += dt; const a = turn + (i++ / Math.max(1, n)) * TAU, s = 0.85 * clamp(o.t * 4, 0, 1); o.x = m.x + Math.sin(a) * 1.35; o.z = m.z + Math.cos(a) * 1.35; o.y = m.y + 1.25 + Math.sin(turn * 2 + i) * 0.12; o.m.visible = true; o.m.position.set(o.x, o.y, o.z); o.m.scale.set(s, s, 1); }
        if (wait > 0) return; const o = list.find((e) => e.on && e.t > Q.hold); if (!o) return; let f = null, bd = Q.r; for (const e of foes) if (awake(e, bd) && !(e.due > 0 && e.hp <= e.due)) { f = e; bd = e.d; } if (!f) return;
        wait = Q.gap; o.on = false; o.m.visible = false; const e = f; fx('flow', V(o.x, o.y, o.z), at(e, 1), { n: 7, color: Q.c, secs: 0.24 }); fx('dart', V(o.x, o.y, o.z), at(e, 1), { secs: 0.24, color: Q.c, size: 1.5 }); after(0.24, () => { const q = live(e) ? e : near(e, 2.5); if (!ok() || !q || !Q) return; fx('burst', at(q), { color: Q.c, size: 1.2, secs: 0.4 }); hurt(q, Q.k * k, { main: true }); });
      }, stop() { drop(...list.map((o) => o.m)); } };
    },
    () => { // 토용 병사: 흙에서 일어나 함께 싸우다 부서져요
      const men = [], M = mem[z]; const gone = (m) => { fx('smoke', at(m, 0.7), { n: 8, color: '#c89a72' }); fx('dust', at(m), { n: 8, size: 1 }); scene.remove(m.fig.root); m.fig.dispose(); };
      function rise() {
        let x = me().x, zz = me().z; for (let i = 0, a = rnd(TAU); i < 8; i++, a += 0.8) { const X = me().x + Math.sin(a) * 1.9, Z = me().z + Math.cos(a) * 1.9; if (!F.blocked(X, Z) && F.clearTo(X, Z)) { x = X; zz = Z; break; } }
        const m = H.newActor(makeFigure({ ...CLAY })); Object.assign(m, { x, z: zz, y: F.ground(x, zz), yaw: me().yaw, t: 0, cd: 0.5, busy: 0, foe: null }); men.push(m); scene.add(m.fig.root); H.setLoop(m, 'guard'); H.put(m); ring(at(m), Q.c, 2.6, 0.6); fx('dust', at(m), { n: 14, size: 1.3 }); snd('quake', { gain: 0.35, rate: 1.4 }); emblem(1);
      }
      function act(m, dt) {
        m.t += dt; m.cd -= dt; m.busy -= dt; if (far(m, me()) > 12) { m.x = me().x; m.z = me().z; } H.drift(m, dt);
        if (!live(m.foe) || far(m.foe, me()) > 9) { m.foe = null; let bd = 9; for (const f of foes) if (awake(f, 8)) { const d = far(f, m) + (men.some((o) => o !== m && o.foe === f) ? 1.5 : 0); if (d < bd) { bd = d; m.foe = f; } } }
        const f = m.foe, p = f || me(), d = far(m, p), reach = f ? 2 + (f.boss ? 0.5 : 0) : 2.2, a = Math.atan2(p.x - m.x, p.z - m.z); H.turnTo(m, a, 12, dt); H.speedTo(m, m.busy > 0 || d < reach ? 0 : Math.min(5.6, (d - reach + 0.6) * 5), 18, 22, dt); H.glide(m, dt); H.keepOff(m);
        if (f && d < reach + 0.3 && m.cd <= 0 && Math.abs(angDiff(m.yaw, a)) < 0.7) { m.cd = 0.95 * rnd(0.9, 1.1); m.busy = 0.34; m.fig.play('thrust', { wind: 0.2 }); later(0.2, () => { if (!ok() || !Q || !men.includes(m) || !live(f)) return; snd('hit', { gain: 0.2, rate: 0.9 }); hurt(f, Q.k * k, { by: m, main: true, blunt: false }); }); }
        H.gait(m, 'guard', 0.5); m.y = damp(m.y, F.ground(m.x, m.z), 16, dt); H.put(m); const up = clamp(m.t * 2.2, 0, 1); if (up < 1) m.fig.root.position.y -= 1.4 * (1 - up); m.fig.speed = Math.abs(m.v); m.fig.update(dt);
      }
      return { kill() { if (++M.n >= Q.every && men.length < Q.max) { M.n = 0; rise(); } }, step(dt) { for (const m of men.slice()) { if (m.t > Q.secs) { men.splice(men.indexOf(m), 1); gone(m); } else act(m, dt); } }, stop() { for (const m of men.splice(0)) gone(m); } };
    },
    () => { // 부러진 현판: 스킬 넷을 돌아가며 다 쓰면 큰 검이 떨어져요
      const M = mem[z], used = M.used || (M.used = new Set()); return { cast(i) { used.add(i); if (used.size < 4) return; used.clear(); emblem(1.3); after(0.35, () => { const f = ok() && Q && (thick(10, Q.r) || near(me(), 12)); if (!f) return; own++; try { H.uniq.fire({ fx: 'sword', k: Q.k, r: Q.r, stun: Q.stun, c: Q.c }, f, k); } finally { own--; } }); } };
    },
    () => { // 매의 깃털: 머리 위를 맴돌다 가장 센 적을 내리꽂아요
      const g = new THREE.Group(), mat = (c) => new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: 0.25, side: THREE.DoubleSide }), br = mat('#7a4c26'), lt = mat('#e6c48e');
      const body = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.72, 7).rotateX(Math.PI / 2), br); g.add(body); const head = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), lt); head.position.set(0, 0.03, 0.34); g.add(head);
      const tri = (p) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.computeVertexNormals(); return q; }, wings = [-1, 1].map((s) => { const w = new THREE.Group(); w.add(new THREE.Mesh(tri([0, 0, 0.2, 0.55 * s, 0, 0.22, 0, 0, -0.18, 0.55 * s, 0, 0.22, 0.5 * s, 0, -0.18, 0, 0, -0.18]), br), new THREE.Mesh(tri([0.55 * s, 0, 0.22, 1.05 * s, 0, -0.12, 0.5 * s, 0, -0.18]), lt)); g.add(w); return w; }); g.add(new THREE.Mesh(tri([0, 0, -0.25, 0.22, 0, -0.62, -0.22, 0, -0.62]), lt)); g.scale.setScalar(1.15); scene.add(g);
      let a = 0, wait = Q.every, dive = 0, f = null; const home = V(), from = V(), to = V();
      return { step(dt) {
        a += dt * 1.7; const m = me(); home.set(m.x + Math.sin(a) * 2.3, m.y + 3.3 + Math.sin(a * 2.1) * 0.2, m.z + Math.cos(a) * 2.3); const fl = Math.sin(a * (dive > 0 ? 9 : 4)) * (dive > 0 ? 0.3 : 0.45); wings[0].rotation.z = -fl; wings[1].rotation.z = fl;
        if (!(dive > 0)) { g.position.copy(home); g.rotation.set(0, a + Math.PI / 2, 0.25); if ((wait -= dt) > 0) return; f = null; let top = 0; for (const e of foes) if (awake(e, Q.r)) { const v = (e.boss ? 1e12 : 0) + e.max + e.hp; if (v > top) { top = v; f = e; } } if (!f) { wait = 0.4; return; } wait = Q.every; dive = 0.62; from.copy(home); snd('swing', { gain: 0.35, rate: 1.7 }); return; }
        const was = dive; dive -= dt; const t = 1 - dive / 0.62; to.set(f.x, f.y + f.fig.height * 0.8, f.z); if (t < 0.45) { g.position.lerpVectors(from, to, t / 0.45); g.lookAt(to); } else g.position.lerpVectors(to, home, clamp((t - 0.45) / 0.55, 0, 1));
        if (was > 0.341 && dive <= 0.341 && live(f) && ok()) { fx('slash', to.clone(), { angle: 0.7, size: 2.6, color: Q.c, secs: 0.26, width: 1.5 }); fx('impact', to.clone(), { color: '#fff0c8', size: 1.9 }); snd('hitBig', { gain: 0.4, rate: 1.3 }); hurt(f, Q.k * k, { main: true, big: true, open: Q.secs, openK: Q.open }); if (live(f)) ring(at(f), Q.c, 1.8, 0.5); }
      }, stop() { drop(g); } };
    },
    () => { // 혼불 초롱: 쓰러질 때 혼불이 됐다가 돌아와요
      let t = 0, tick = 0; const M = mem[z], list = many(3, () => sprite(dotTex(), Q.c)); const back = () => { if (me()) me().fig.root.visible = true; hide(list); F.ctx.heroHp = Math.max(1, F.ctx.heroHp, F.stat.hp * Math.min(1, Q.hp * k)); }; // 그사이 더 찼으면(보스를 이기거나 레벨이 오르면) 그대로 둬요
      return { ghost: () => t > 0, save() { if (M.until > H.clock()) return false; M.until = H.clock() + Q.wait; t = Q.secs; tick = 0; F.ctx.heroHp = 1; emblem(1.6); F.slow(0.35, 0.4); fx('burst', at(me(), 0.05), { color: Q.c, size: 3.4, secs: 0.9 }); ring(at(me()), Q.c, 4.4, 0.6); snd('ascend', { gain: 0.5, rate: 0.8 }); return true; },
        step(dt) { if (!(t > 0)) return; t -= dt; const m = me(); m.fig.root.visible = false; list.forEach((o, i) => { const s = [1.9, 1.1, 0.7][i] * (1 + 0.1 * Math.sin(t * 13 + i)); o.m.visible = true; o.m.material.color.set(i ? '#ffffff' : Q.c); o.m.position.set(m.x + Math.sin(t * 5 + i) * 0.08 * i, m.y + 0.95 + 0.16 * i + Math.sin(t * 4) * 0.1, m.z); o.m.scale.set(s, s * 1.25, 1); });
          if ((tick -= dt) <= 0) { tick = 0.3; fx('spark', at(m, 0.9), { n: 6, color: Q.c, power: 0.8 }); ring(at(m), Q.c, Q.r * 2, 0.3); sweep(m, Q.r, Q.k * k); }
          if (t <= 0) { back(); F.beam(Q.c, 1, 1); fx('burst', at(m, 0.05), { color: Q.c, size: 3, secs: 0.8 }); snd('level', { gain: 0.5, rate: 0.9 }); } }, stop() { if (t > 0) { t = 0; back(); } drop(...list.map((o) => o.m)); } };
    },
    () => { // 용의 비늘: 스킬 열 번마다 용이 지나가요
      const M = mem[z]; return { cast(i, f) { if (++M.n < Q.every) return; M.n = 0; emblem(1.3); snd('roar', { gain: 0.8 }); after(0.25, () => { const e = ok() && Q && (thick(10, 2.5) || (live(f) ? f : near(me(), 12))); if (!e) return; own++; try { H.uniq.fire({ fx: 'dragon', k: Q.k, hits: Q.hits, r: Q.r, c: Q.c }, e, k); } finally { own--; } }); } };
    },
    () => ({ // 저승 명부: 얼마 안 남은 적은 그대로 쓰러져요
      hit(f) { if (f.hp <= 0 || f.hp > f.max * (f.boss || f.dae ? Q.boss : Q.low) * k) return false; const p = at(f, f.fig.height * 0.6); fx('slash', p, { angle: Math.PI / 2, size: 2.4, color: Q.c, secs: 0.3, width: 1.5 }); fx('smoke', p, { n: 7, color: '#3a2a4e' }); ring(at(f), Q.c, 1.6, 0.35); return true; },
    }),
    () => { // 선녀의 부채: 스킬이 나가기 바로 전에 앞으로 모아요. 주인공은 그대로 있어요. 스킬이 모인 자리를 겨누게 적은 바로 옮기고, 몸만 잠깐 뒤따라 미끄러져요
      const lag = new Map(), SECS = 0.16;
      return { pre() { const m = me(), x = m.x + Math.sin(m.yaw) * 1.9, zz = m.z + Math.cos(m.yaw) * 1.9, r = Math.min(Q.max, Q.r * k); let n = 0; for (const f of foes) { if (!live(f) || !plain(f) || f.d > r) continue; const dx = x - f.x, dz = zz - f.z, d = Math.hypot(dx, dz); if (d < 0.9) continue; const ox = f.x, oz = f.z, go = d - 0.7, q = Math.ceil(go / 0.4); for (let i = 0; i < q; i++) if (!F.slide(f, ((dx / d) * go) / q, ((dz / d) * go) / q)) break; f.ix = f.iz = 0; f.d = far(f, m); lag.set(f, { x: ox - f.x, z: oz - f.z, t: SECS }); if (n++ < 6) fx('flow', V(ox, f.y + 0.9, oz), V(x, m.y + 0.8, zz), { n: 5, color: Q.c, secs: 0.3 }); } if (n) { fx('vortex', V(x, m.y + 0.07, zz), { r: 2.1, secs: 0.5, color: Q.c, turns: 1.4 }); snd('whirl', { gain: 0.3, rate: 1.5 }); } },
        step(dt) { for (const [f, o] of lag) { o.t = live(f) ? Math.max(0, o.t - dt) : 0; const e = (o.t / SECS) ** 2, p = f.fig.root.position; p.x = f.x + o.x * e; p.z = f.z + o.z * e; if (!o.t) lag.delete(f); } } };
    },
    () => { // 벼락 북: 1초마다 적이 가장 많은 곳에 떨어져요
      let t = Q.every; return { step(dt) { if (!ok() || (t -= dt) > 0) return; const f = thick(9, Q.r); if (!f) { t = 0.25; return; } t = Q.every; const p = at(f); fx('bolt', V(f.x + rnd(-0.7, 0.7), f.y + 8, f.z), p, { color: Q.c, secs: 0.26, width: 2 }); fx('burst', p, { color: Q.c, size: 1.6, secs: 0.4 }); ring(p, Q.c, Q.r * 1.9, 0.3); snd('zap', { gain: 0.3, rate: rnd(0.85, 1) }); sweep(p, Q.r, Q.k * k); } };
    },
    () => ({ // 이름 없는 검자루: 기본 공격이 한 박자 뒤에 한 번 더
      hit(f, q, o, src) { if (src !== 1) return; const p = { x: f.x, z: f.z }, dmg = q.dmg * Q.k * k, big = !!o.main; later(Q.wait, () => { const e = live(f) ? f : near(p, 1.8); if (!ok() || !e || !Q) return; if (big) fx('slash', at(e, e.fig.height * 0.55), { angle: rnd(TAU), size: 2.1, color: Q.c, secs: 0.2, width: 1.1 }); own++; try { strike(e, { dmg, crit: false }, { zap: true, quiet: true, main: big, color: Q.c, blunt: true }); } finally { own--; } }); },
    }),
  ];

  // ───────── 켜고 끄기 ─────────
  function stop() { if (E && E.stop) E.stop(); E = null; Q = null; z = -1; picT = 0; if (pic) pic.visible = false; }
  function sync() { const n = TREASURE.on && S.tw >= 0 ? S.tz[S.tw] : 0, want = n > 0 ? S.tw : -1; if (want !== z) stop(); k = lvK(n); if (want === z || want < 0) return; z = want; Q = RELIC[z]; E = MAKE[z](); }
  if (TEST_Z >= 0 && !(S.tz[TEST_Z] > 0)) { S.tz[TEST_Z] = 1; S.tw = TEST_Z; } // 시험으로 지니고 시작하는 보물

  return {
    step(dt, on) { pillarStep(dt); if (!me()) return; if (on && late.length && EVENT.ask('relic')) { const [i, n] = late.shift(), m = me(); raise({ x: m.x + Math.sin(m.yaw) * 1.6, y: m.y, z: m.z + Math.cos(m.yaw) * 1.6 }, i, n); } if (!on) { if (E) stop(); return; } sync(); try { if (E && E.step) E.step(dt); } catch (e) { report(e, '지역 보물'); stop(); } emblemStep(dt); },
    hit(f, q, o, src) { return !!(E && E.hit && !o.zap && E.hit(f, q, o, src)); }, // 참이면 그 자리에서 쓰러져요
    kill(f, st, mute) { // 쓰러진 적마다 한 번. 지역 보물이 나오는 곳도 여기예요. mute: 터지는 물건이 쓰러뜨렸으면 지닌 보물은 쉬어요
      if (E && E.kill && !mute) E.kill(f); if (arena.on || f.boss) return;
      const i = st.zone, n = relicHunt(i, f.rich ? TREASURE.rich : st.K.w, Math.min(TREASURE.most, dropMore(st)) * (burnOn(st.i) ? BURN.relic : 1)); if (n && EVENT.ask('relic')) raise({ x: f.x, y: f.y, z: f.z }, i, n); else if (n) late.push([i, n]); // 다른 큰일이 끝나면 기둥이 서요
    },
    pre(i, f) { if (E && E.pre) E.pre(i, f); }, cast(i, f) { if (E && E.cast) E.cast(i, f); },
    wide: () => (E && E.wide ? E.wide() : 1), might: () => (E && E.might ? E.might() : 1), rich: () => (E && E.rich ? E.rich() : 1),
    pack: (n) => (E && E.pack && !arena.on ? Math.round(n * E.pack()) : n), most: (n, low) => (E && E.more && !arena.on ? Math.min(Q.max, Math.round(n * E.more(low))) : n),
    goal: () => (E && E.goal ? E.goal() : null), save: () => !!(E && E.save && E.save()), get ghost() { return !!(E && E.ghost && E.ghost()); },
    leave() { for (const [i, n] of late.splice(0)) F.ui('relic', { z: i, n, p: null }); stop(); pilT = 0; if (pillar) pillar.visible = false; },
  };
}
