// 동료: 난입 고수(rival.js)를 이기면 내 편이 되어 곁에서 같이 싸워요. 한 번에 한 명만 데리고 다녀요.
// 적은 동료를 노리지 않고, 동료는 쓰러지지 않아요. 누구를 데리고 다니는지는 core.js의 S.mate, 별과 세기는 data.js의 MATE, 고르는 창은 mate_ui.js예요.
// field.js가 매 프레임 step을, 땅을 떠날 때 leave를 불러요. 몸을 움직이는 도구(H)는 field.js의 것을 그대로 써요. 숫자는 어림이에요.
import { THREE, S, V, view, rnd, clamp, damp, angDiff } from './core.js';
import { RIVALS } from './rival.js';
import { mateHit } from './data.js';
import { makeFigure } from './figure.js';
import { makeDuo } from './duo_run.js';

const RUN = 5.9, SEE = 7.5, LOST = 11; // 달리는 빠르기(m/s), 주인공에게서 이 안에 있는 적을 쳐요, 이보다 멀어지면 경공으로 따라붙어요
const EVERY = 1.05, BIG = 4, BIG_K = 2.3; // 치는 간격(초), 몇 번째마다 큰 공격인지, 큰 공격이 몇 배인지
const ARM = { spear: 2.9, maul: 2, none: 1.5 }; // 치기 시작하는 거리(m). 없으면 1.8
const SET = { sword: ['slashR', 'slashL', 'thrust'], twin: ['slashR', 'slashL'], spear: ['thrust'], none: ['slashR', 'slashL'], dao: ['slashL', 'slashR'], sickle: ['slashR', 'slashL'], maul: ['slashR', 'overhead'] };
const BLUNT = new Set(['none', 'maul']);
const SPOTS = [2.5, -2.5, 1.9, -1.9, 3.1, 1.2, -1.2]; // 곁에 설 자리를 찾는 차례(주인공이 보는 쪽에서 잰 각)

export function makeMate(F, H) {
  const { ctx, foes, fx, snd, later, ok, gapOf, toward, strike, roll, taint, shove, freeDir } = F, { setLoop, gait, put, turnTo, speedTo } = H;
  const foot = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 36), new THREE.MeshBasicMaterial({ color: '#7fd0ff', transparent: true, opacity: 0.75, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, toneMapped: false, fog: false })); // 내 편이라는 표시
  foot.rotation.x = -Math.PI / 2; foot.renderOrder = 2; foot.scale.setScalar(0.56); foot.visible = false; ctx.scene.add(foot);
  let m = null, who = -1, met = -1, from = null, foe = null, cd = 0, busy = 0, look = 0, n = 0, stuck = 0, going = false; // met: 마지막으로 인사한 동료, from: 방금 겨루던 자리
  const duo = makeDuo(F, H, () => m); // 합격과 구원과 뒤를 지키는 눈(duo.js)

  function spot(r) { const me = F.me; for (const a of SPOTS) { const x = me.x + Math.sin(me.yaw + a) * r, z = me.z + Math.cos(me.yaw + a) * r; if (!F.blocked(x, z) && F.clearTo(x, z)) return { x, z }; } return { x: me.x, z: me.z }; }
  function come(i) { // 위에서 뛰어내려요. 방금 겨뤘으면 그 자리에서 가면을 벗고 일어서요
    const D = RIVALS[i], me = F.me, near = from && Math.hypot(from.x - me.x, from.z - me.z) < 9, p = near ? from : spot(1.8), y = F.ground(p.x, p.z), at = V(p.x, y + 0.07, p.z);
    m = H.newActor(makeFigure({ ...D.fig, mask: null, light: view.low })); Object.assign(m, { D, c: D.mate.c, x: p.x, z: p.z, y: y + (near ? 0 : 3.4), yaw: Math.atan2(me.x - p.x, me.z - p.z) });
    who = i; foe = null; cd = 0.8; busy = 0; n = 0; stuck = 0; going = false; ctx.scene.add(m.fig.root); setLoop(m, 'idle'); put(m); foot.material.color.set(m.c);
    later(near ? 0.03 : 0.2, () => { fx('ring', at, { color: D.mate.c, size: 3.2, secs: 0.5, flat: true }); fx('dust', at, { n: 12, size: 1.1 }); snd('hitBig', { gain: 0.3, rate: 0.95 }); });
    if (met !== i && !near) later(0.4, () => { if (m && m.D === D) F.ui('bubble', m.fig.head, D.mate.hail, 2.2); }); met = i; from = null;
  }
  function gone(smoke = true) {
    duo.stop();
    if (!m) return; if (smoke) fx('smoke', V(m.x, m.y + 0.8, m.z), { n: 12 }); ctx.scene.remove(m.fig.root); m.fig.dispose(); m = foe = null; who = -1; foot.visible = false;
  }
  function aim() { // 주인공에게 덤비는 적 가운데 나와 가까운 적. 치던 적을 조금 더 좋아해요
    let best = null, bd = 99; const aimed = H.aimed();
    const big = (n + 1) % BIG === 0; for (const f of foes) { if (!f.alive || f.drop > 0 || f.d > SEE + duo.reach(f) || (f.mode === 'idle' && f !== aimed)) continue; const d = gapOf(f, m) - (f === foe ? 1 : 0) - duo.eye(f, big); if (d < bd) { bd = d; best = f; } }
    return best;
  }

  function hit(f, d) {
    const D = m.D, big = ++n % BIG === 0, list = SET[D.fig.weapon] || SET.sword, clip = big ? [].concat(D.sign.clip)[0] : list[n % list.length], wind = big ? 0.42 : 0.22, was = m, go = clamp(d - 1.3, 0, 0.9);
    cd = EVERY * clamp(D.every || 1, 0.85, 1.25) * rnd(0.92, 1.1); busy = wind + 0.14; m.fig.play(clip, { wind }); if (go > 0.05) shove(m, Math.sin(m.yaw) * go, Math.cos(m.yaw) * go);
    snd(big ? 'swingBig' : 'swing', { gain: big ? 0.32 : 0.2, rate: rnd(0.9, 1.05), pan: H.panOf(m) }); later(wind, () => { if (m === was && ok()) land(f, clip, big); });
  }
  function land(f, clip, big) {
    const o = f.alive ? f : aim(); if (!o || gapOf(o, m) > 4.4) return;
    const D = m.D, C = m.c, k = mateHit(who) * (big ? BIG_K : 1), a = toward(m, o), at = V(o.x, o.y + 0.07, o.z), by = m, side = (e) => angDiff(a, toward(m, e)), near = (p, r) => foes.filter((e) => e !== o && e.alive && e.drop <= 0 && gapOf(e, p) < r); let more;
    if (clip === 'thrust') { const L = big ? 5.2 : 3.4; fx('crescent', V(m.x, m.y + 0.8, m.z), a, { long: L, secs: 0.24, color: C, size: big ? 2.3 : 1.3 }); more = near(m, L).filter((e) => Math.cos(side(e)) > 0 && Math.abs(Math.sin(side(e))) * gapOf(e, m) < 0.95); }
    else if (clip === 'spin') { fx('ring', V(m.x, m.y + 0.75, m.z), { color: C, size: 5, secs: 0.34, flat: true }); more = near(m, 2.7); }
    else if (clip === 'overhead') { const r = big ? 2.3 : 1.4; fx('ring', at, { color: C, size: r * 2.1, secs: 0.4, flat: true }); if (big) { fx('dust', at, { n: 12, size: 1.2 }); fx('splash', at, { color: C, size: r, secs: 0.45 }); } more = near(o, r); }
    else more = near(m, 2.3).filter((e) => Math.abs(side(e)) < 1.1);
    const all = [o, ...more], opt = { by, zap: true, quiet: true, big, clip, color: C, blunt: BLUNT.has(D.fig.weapon) }; snd(big ? 'hitBig' : 'hit', { gain: big ? 0.36 : 0.22, rate: rnd(0.92, 1.06), pan: H.panOf(m) });
    if (big) all.forEach(duo.foil); // 치려던 졸개를 끊어요
    for (const e of all) { strike(e, roll(k * (e === o ? 1 : 0.7)), { ...opt, main: e === o }); if (e.alive) touch(D.el, e, big); }
    if (D.el === 'bolt' && big) { // 벼락은 곁으로 튀어요
      let c = 0; const x = o.x, y = o.y + 1, z = o.z; for (const e of foes) if (c < 3 && !all.includes(e) && e.alive && e.drop <= 0 && Math.hypot(e.x - x, e.z - z) < 5) { c++; later(0.06 * c, () => { if (!ok() || !e.alive) return; fx('bolt', V(x, y, z), V(e.x, e.y + 1, e.z), { color: C, secs: 0.2 }); strike(e, roll(k * 0.6), { ...opt, big: false }); }); } if (c) snd('zap', { gain: 0.25 });
    }
  }
  function touch(el, e, big) { // 동료의 속성: 얼리면 느려지고, 불과 독은 몇 초 동안 깎아요
    if (el === 'ice') e.cold = 1.6; else if (el === 'venom') taint(e, big ? 3 : 1); else if (el === 'fire') { e.burn = 3; e.burnQ = Math.max(e.burnQ || 0, F.stat.atk * 0.12 * mateHit(who)); }
  }

  function act(dt) {
    const me = F.me, D = m.D; cd -= dt; busy -= dt; look -= dt;
    if (gapOf(m, me) > LOST || stuck > 1.8) { const p = spot(1.8); fx('smoke', V(m.x, m.y + 0.8, m.z), { n: 8 }); Object.assign(m, { x: p.x, z: p.z, y: F.ground(p.x, p.z) + 2.4, v: 0, ix: 0, iz: 0 }); stuck = 0; foe = null; }
    if (busy <= 0 && (look <= 0 || !foe || !foe.alive)) { look = 0.3; foe = aim(); }
    H.drift(m, dt); const f = foe && foe.alive ? foe : null; let to = 0, still = 'guard';
    if (f) {
      const d = gapOf(m, f), arm = (ARM[D.fig.weapon] || 1.8) + (f.boss ? 0.6 : f.big ? 0.3 : 0), ang = toward(m, f), off = turnTo(m, busy <= 0 && d > arm + 0.6 ? freeDir(m, ang, 0.6) : ang, 12, dt);
      to = busy > 0 || d < arm ? 0 : Math.min(RUN, (d - arm + 0.6) * 5) * clamp(1.2 - off * 0.7, 0.1, 1);
      if (busy <= 0 && cd <= 0 && d < arm + 0.35 && Math.abs(angDiff(m.yaw, ang)) < 0.7) hit(f, d);
    } else { // 칠 적이 없으면 주인공의 비스듬한 뒤를 따라와요. 앉아 쉬면 같이 앉아요
      const a = me.yaw + Math.PI - 0.8, x = me.x + Math.sin(a) * 1.7, z = me.z + Math.cos(a) * 1.7, d = Math.hypot(x - m.x, z - m.z); going = going ? d > 0.3 : d > 1.1; still = H.resting() && !going ? 'sit' : 'idle';
      if (going) { const ang = Math.atan2(x - m.x, z - m.z), off = turnTo(m, d > 1.2 ? freeDir(m, ang, 0.6) : ang, 12, dt); to = Math.min(RUN, d * 3 + 0.8) * clamp(1.2 - off * 0.7, 0.1, 1); } else turnTo(m, me.yaw, 5, dt);
    }
    speedTo(m, to, 18, 22, dt); const x0 = m.x, z0 = m.z; H.glide(m, dt); stuck = to > 1.5 && Math.hypot(m.x - x0, m.z - z0) < to * dt * 0.25 ? stuck + dt : Math.max(0, stuck - dt * 2);
    H.keepOff(m); H.shoo(m, me.x, me.z, 0.8); gait(m, still, 0.5); m.y = damp(m.y, F.ground(m.x, m.z), 16, dt); put(m); m.fig.speed = Math.abs(m.v); m.fig.update(dt);
    foot.visible = true; foot.position.set(m.x, m.y + 0.05, m.z);
  }

  return {
    step(dt, live) {
      const want = live && F.me ? S.mate : -1, b = H.boss(); if (want < 0) { gone(live); return; }
      if (b && (b.D.rival || b.D.trial) && b.D.name === RIVALS[want].name) { from = { x: b.x, z: b.z }; gone(); return; } // 지금 겨루는 상대가 바로 그 동료예요
      if (who !== want) { gone(); come(want); } if (!duo.step(dt)) act(dt); duo.ring(foot, dt);
    },
    leave() { gone(false); from = null; },
    get at() { return m; },
    join: duo.join, save: duo.save, get ward() { return duo.ward; }, // field.js가 연계 마무리와 쓰러질 한 방에서 불러요. ward: 구원 뒤 잠깐 다치지 않아요
  };
}
