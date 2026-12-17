// 사람들: Quaternius 인물 모델(CC0) + 공용 동작(걷기, 서 있기, 손 흔들기...). 앉는 자세는 뼈를 돌려 만든다.
import { THREE, R, W, G, P, N, U, CFG, PRODUCTS, GOODS, bus } from './core.js';
import { clone as skClone } from './assets/vendor/utils/SkeletonUtils.js';
import { findPath, slotSet } from './world.js';
import { line, lineMaybe, CHATS, PRICE_SAY } from './lines.js';
import * as PR from './price.js';
import { sfx } from './audio.js';

const V3 = THREE.Vector3;
const CAL = {};
const SKIP_COLOR = /Skin|Eye|Hair|Brow|Moustache|Beard/i;

function recolor(root, spec) {
  root.traverse((m) => {
    if (!m.isMesh) return;
    const arr = Array.isArray(m.material) ? m.material : [m.material];
    const out = arr.map((mm) => {
      const n = mm.name || '';
      if (spec === 'random') {
        if (SKIP_COLOR.test(n)) return mm;
        const c = mm.clone(); const hsl = {}; c.color.getHSL(hsl);
        c.color.setHSL((hsl.h + Math.random()) % 1, U.clamp(hsl.s * 0.7 + Math.random() * 0.35, 0, 1), U.clamp(hsl.l * (0.8 + Math.random() * 0.4), 0.05, 0.9));
        return c;
      }
      if (spec[n]) { const c = mm.clone(); c.color = new THREE.Color(spec[n]); return c; }
      return mm;
    });
    m.material = Array.isArray(m.material) ? out : out[0];
  });
}

// 앉는 자세 맞추기: 뼈마다 x,y,z축 +-로 돌려 보고 무릎이 앞으로, 발이 아래로 가는 쪽을 고른다
export function calibrate(model) {
  if (CAL[model]) return CAL[model];
  const out = { drop: 0.42, legs: [], arms: [] };
  try {
    const root = skClone(R.chars[model]);
    const mixer = new THREE.AnimationMixer(root);
    if (R.clips.Idle) { mixer.clipAction(R.clips.Idle).play(); mixer.update(0); }
    root.updateMatrixWorld(true);
    const B = (n) => root.getObjectByName(n);
    const hips = B('Hips');
    if (hips) out.drop = U.clamp(hips.getWorldPosition(new V3()).y - 0.56, 0.2, 0.7);
    const axes = [new V3(1, 0, 0), new V3(0, 1, 0), new V3(0, 0, 1)];
    const tryBone = (bn, en, want, ang, list) => {
      const b = B(bn), e = B(en); if (!b || !e) return;
      const q0 = b.quaternion.clone(); root.updateMatrixWorld(true);
      const p0 = e.getWorldPosition(new V3());
      let best = null, bs = -1e9;
      for (const ax of axes) for (const sg of [1, -1]) {
        b.quaternion.copy(q0).multiply(new THREE.Quaternion().setFromAxisAngle(ax, sg * ang));
        root.updateMatrixWorld(true);
        const d = e.getWorldPosition(new V3()).sub(p0);
        const sc = d.dot(want) - Math.abs(d.x) * 0.9;
        if (sc > bs) { bs = sc; best = new THREE.Quaternion().setFromAxisAngle(ax, sg * ang); }
      }
      b.quaternion.copy(q0).multiply(best); root.updateMatrixWorld(true);
      list.push({ n: bn, q: best });
    };
    for (const s of ['L', 'R']) { tryBone('UpperLeg' + s, 'LowerLeg' + s, new V3(0, 0.45, 1).normalize(), 1.45, out.legs); tryBone('LowerLeg' + s, 'Foot' + s, new V3(0, -1, -0.35).normalize(), 1.45, out.legs); }
    for (const s of ['L', 'R']) { tryBone('UpperArm' + s, 'Wrist' + s, new V3(0, 0.3, 1).normalize(), 0.7, out.arms); tryBone('LowerArm' + s, 'Wrist' + s, new V3(0, 0.7, 1).normalize(), 0.85, out.arms); }
  } catch (e) { console.warn('calibrate', e); }
  CAL[model] = out;
  return out;
}

export class Agent {
  constructor(id, model, o) {
    o = o || {};
    this.id = id; this.model = model; this.name = o.name || ''; this.kind = o.kind || 'visitor';
    this.root = skClone(R.chars[model]);
    this.root.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.frustumCulled = false; } if (m.isBone) m.userData.rest = m.quaternion.clone(); });
    if (o.colors) recolor(this.root, o.colors);
    this.mixer = new THREE.AnimationMixer(this.root);
    this.acts = {};
    for (const k in R.clips) this.acts[k] = this.mixer.clipAction(R.clips[k]);
    this.cur = ''; this.onceT = 0;
    this.pos = new V3(o.x || 0, 0, o.z || 0); this.ry = o.ry || 0; this.tRy = this.ry;
    this.path = null; this.onArrive = null; this.speed = o.speed || 1.35; this.waitT = 0;
    this.sitting = null; this.pose = []; this.sitK = 0;
    this.bubble = ''; this.bubbleT = 0; this.state = 'idle'; this.t = 0; this.data = {};
    this.root.position.copy(this.pos); this.root.rotation.order = 'YXZ'; this.root.rotation.y = this.ry;
    // brawl.js가 쓰는 몸 상태: stun 동안은 길 따라 걷기와 머리(brain)를 멈춤, carried면 들려 있음
    this.stun = 0; this.carried = false; this.bubbleImp = false;
    R.scene.add(this.root);
    N.list.push(this); N.byId[id] = this;
    this.play('Idle', 0);
  }
  play(name, fade, once) {
    const a = this.acts[name] || this.acts.Idle; if (!a) return;
    if (this.cur === name && !once) return;
    const prev = this.acts[this.cur];
    a.reset(); a.enabled = true; a.setEffectiveTimeScale(1); a.setEffectiveWeight(1);
    if (once) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; this.onceT = a.getClip().duration * 0.92; }
    else { a.setLoop(THREE.LoopRepeat, Infinity); this.onceT = 0; }
    a.play();
    if (prev && prev !== a) prev.crossFadeTo(a, fade === undefined ? 0.25 : fade, false);
    this.cur = name;
  }
  gesture(name) { if (this.sitting) return; this.play(name, 0.15, true); }
  say(text, dur, imp) { this.bubble = text; this.bubbleT = dur || Math.max(2.6, text.length * 0.12); this.bubbleImp = !!imp; }
  face(x, z) { this.tRy = Math.atan2(x - this.pos.x, z - this.pos.z); }
  faceAngle(a) { this.tRy = a; }
  goto(x, z, cb, opt) {
    this.standUp();
    const p = findPath(this.pos.x, this.pos.z, x, z);
    this.path = p && p.length ? p : [[x, z]];
    this.onArrive = cb || null; this.run = !!(opt && opt.run);
  }
  stop() { this.path = null; this.onArrive = null; if (!this.sitting) this.play('Idle'); }
  teleport(x, z, ry) { this.pos.set(x, 0, z); if (ry !== undefined) { this.ry = this.tRy = ry; } this.root.position.copy(this.pos); this.root.rotation.y = this.ry; }
  sit(seat, typing) {
    const c = calibrate(this.model);
    this.path = null; this.sitting = { x: seat.x, z: seat.z, ry: seat.ry !== undefined ? seat.ry : this.ry, drop: c.drop, typing: !!typing, seat };
    this.pos.set(seat.x, 0, seat.z); this.tRy = this.sitting.ry; this.ry = this.tRy;
    this.pose = [];
    const list = typing ? c.legs.concat(c.arms) : c.legs;
    for (const L of list) { const b = this.root.getObjectByName(L.n); if (b) this.pose.push({ b, q: L.q }); }
    this.play('Idle', 0.2);
  }
  standUp() {
    if (!this.sitting) return;
    for (const p of this.pose) if (p.b.userData.rest) p.b.quaternion.copy(p.b.userData.rest);
    this.sitting = null; this.pose = []; this.sitK = 0;
  }
  remove() {
    R.scene.remove(this.root); this.mixer.stopAllAction();
    const i = N.list.indexOf(this); if (i >= 0) N.list.splice(i, 1); delete N.byId[this.id];
    this.gone = true;
  }
  headPos(out) { return (out || new V3()).set(this.pos.x, (this.sitting ? 1.55 : 2.05), this.pos.z); }
  update(dt) {
    this.t += dt;
    const held = this.stun > 0 || this.carried;
    if (this.path && !this.sitting && !held) {
      if (this.waitT > 0) { this.waitT -= dt; this.play('Idle'); }
      else {
        const tg = this.path[0]; const dx = tg[0] - this.pos.x, dz = tg[1] - this.pos.z; const d = Math.hypot(dx, dz);
        const sp = this.run ? this.speed * 1.8 : this.speed;
        // 플레이어와 부딪히면 잠깐 멈춤
        const pd = Math.hypot(P.x - this.pos.x, P.z - this.pos.z);
        if (pd < 0.55 && ((P.x - this.pos.x) * dx + (P.z - this.pos.z) * dz) > 0 && (this.blockT = (this.blockT || 0) + dt) < 1.6) { this.play('Idle'); }
        else if (d < 0.1) {
          this.path.shift(); this.blockT = 0;
          if (!this.path.length) { this.path = null; this.play('Idle'); const cb = this.onArrive; this.onArrive = null; if (cb) cb(this); }
        } else {
          const mv = Math.min(d, sp * dt);
          this.pos.x += (dx / d) * mv; this.pos.z += (dz / d) * mv;
          this.tRy = Math.atan2(dx, dz);
          this.play(this.run ? 'Run' : 'Walk', 0.2);
          const a = this.acts[this.cur]; if (a) a.setEffectiveTimeScale(this.run ? 1 : sp / 1.25);
          if (pd > 0.7) this.blockT = 0;
        }
      }
    }
    this.ry += U.angWrap(this.tRy - this.ry) * Math.min(1, dt * 9);
    this.sitK += ((this.sitting ? 1 : 0) - this.sitK) * Math.min(1, dt * 8);
    const drop = this.sitting ? this.sitting.drop * this.sitK : 0;
    this.root.position.set(this.pos.x, this.pos.y - drop, this.pos.z);
    this.root.rotation.set(0, this.ry, 0);
    const H = Agent.hook;
    if (H && H.pre) H.pre(this, dt);
    if (this.onceT > 0) { this.onceT -= dt; if (this.onceT <= 0 && !held) this.play(this.path ? 'Walk' : 'Idle', 0.25); }
    if (this.pose.length) for (const p of this.pose) if (p.b.userData.rest) p.b.quaternion.copy(p.b.userData.rest);
    this.mixer.update(dt);
    if (this.pose.length) for (const p of this.pose) p.b.quaternion.multiply(p.q);
    if (H && H.post) H.post(this, dt);
    if (this.bubbleT > 0) { this.bubbleT -= dt; if (this.bubbleT <= 0) { this.bubble = ''; this.bubbleImp = false; } }
    if (this.brain && !held) this.brain(dt);
  }
}
Agent.hook = null; // brawl.js가 채움: { pre(a, dt), post(a, dt) }

// ---------- 동료들 ----------
export const STAFF = {
  boss: { model: 'boss', name: '마 사장', colors: null },
  park: { model: 'casual', name: '박 과장', colors: { White: '#c9d6e8', Red_Dark: '#2d3a4a', LightBrown: '#3b3f46' } },
  kim: { model: 'hoodie', name: '김 대리', colors: { Purple: '#2f5d50', LightBlue: '#22252a' } },
  chaerin: { model: 'woman', name: '오채린', colors: { White: '#f4efe6', Orange: '#5b6c8f' } },
  choi: { model: 'punk', name: '최 PD', colors: null },
  newbie: { model: 'casual', name: '도윤', colors: { White: '#ffffff', Red_Dark: '#1f2933', LightBlue: '#7a8aa0' } },
};
export function deskOf(id) { return W.desks.find((d) => d.owner === id); }
export function seatOf(id) { const d = deskOf(id); return d ? { x: d.seat.x, z: d.seat.z, ry: Math.PI } : null; }

export function spawnStaff(id, atDesk) {
  if (N.byId[id]) return N.byId[id];
  const s = STAFF[id];
  const a = new Agent(id, s.model, { name: s.name, colors: s.colors, kind: 'staff', x: 0, z: -2 });
  if (atDesk) { const seat = seatOf(id); if (seat) a.sit(seat, true); }
  a.brain = (dt) => staffBrain(a, dt);
  a.data.next = U.rand(20, 60);
  return a;
}
// 동료 평소 행동: 자리에서 타자 치다 가끔 커피, 간식, 정수기, 복사기, 전화, 옆자리 수다
// 손님이나 사건(script, busy)이 부르면 그쪽이 먼저다
const snd = (n) => { const f = sfx[n]; if (typeof f === 'function') f(); };
const nearMe = (a, r) => U.dist2(a.pos.x, a.pos.z, P.x, P.z) < r * r;
function staffBrain(a, dt) {
  if (a.id === 'boss' || a.data.script || a.data.busy || G.phase !== 'work') return;
  if (a.data.away || a.data.chat) return;
  const d = a.data;
  // 자리에서 타자: 치다 쉬다. 소리는 가까울 때만
  if (a.sitting && a.sitting.typing) {
    d.typT = (d.typT || 0) - dt;
    if (d.typT <= 0) { d.typing = !d.typing; d.typT = d.typing ? U.rand(2, 6) : U.rand(1, 3.5); }
    if (d.typing && (d.keyT = (d.keyT || 0) - dt) <= 0) { d.keyT = U.rand(0.6, 0.9); if (nearMe(a, 3)) snd('typing'); }
  } else d.typing = false;
  d.next -= dt;
  if (d.next > 0 || a.path || d.call > 0) return;
  d.next = U.rand(35, 80);
  const seat = seatOf(a.id); if (!seat) return;
  const back = () => a.goto(seat.x, seat.z, () => a.sit(seat, true));
  const r = Math.random();
  if (r < 0.2) {
    // 커피 타기
    const sp = W.spots.pantry.coffee;
    a.goto(sp.x, sp.z + U.rand(-0.25, 0.25), () => {
      a.faceAngle(sp.ry); a.gesture('Interact');
      if (nearMe(a, 6)) sfx.coffee();
      setTimeout(() => { if (a.gone || a.data.script) return; const s = lineMaybe(a, 'coffee'); if (s && Math.random() < 0.5) a.say(s, 2.4); back(); }, 2600);
    });
  } else if (r < 0.38) {
    // 탕비실 간식
    const sp = W.spots.pantry.snack;
    a.goto(sp.x + U.rand(-0.4, 0.4), sp.z, () => {
      a.faceAngle(0); a.gesture('Interact');
      const slot = W.slots.find((s) => s.zone === 'pan' && s.n > 0 && (s.p === 'snack' || s.p === 'ramen' || s.p === 'coffee' || s.p === 'water'));
      setTimeout(() => {
        if (a.gone) return;
        if (slot) { slotSet(slot, slot.p, slot.n - 1); bus.emit('staffTook', a, slot.p); if (Math.random() < 0.35) { const tb = W.spots.pantry.table[0]; bus.emit('litter', U.pick(['wrap', 'can', 'cup']), tb.x + U.rand(0.2, 0.9), 0.76, tb.z + U.rand(-0.3, 0.3)); } }
        else bus.emit('pantryEmpty', a);
        back();
      }, 1400);
    });
  } else if (r < 0.48) {
    const sp = W.spots.pantry.cooler; a.goto(sp.x, sp.z, () => { a.faceAngle(sp.ry); a.gesture('Interact'); setTimeout(() => { if (!a.gone) back(); }, 1500); });
  } else if (r < 0.58) {
    const sp = W.spots.copierStand; a.goto(sp.x, sp.z + U.rand(-0.3, 0.3), () => { a.faceAngle(sp.ry); a.gesture('Interact'); bus.emit('copierUse', a); setTimeout(() => { if (!a.gone) back(); }, 2200); });
  } else if (r < 0.76) {
    startCall(a, seat);
  } else if (r < 0.92 && startChat(a)) {
    // 수다는 tickChat이 끌고 감
  } else {
    // 그냥 기지개
    if (a.sitting) { a.standUp(); a.gesture('Wave'); setTimeout(() => { if (!a.gone && !a.path && !a.data.script) a.sit(seat, true); }, 1800); }
  }
}
// 타자 치던 손을 잠깐 뗌 (전화, 코 막기). 끝나면 다시 키보드로
function freeHands(a) { if (a.sitting && a.sitting.typing) { a.sit(a.sitting.seat, false); a.data.retype = true; } a.data.typing = false; }
function backToKeys(a) {
  if (a.data.call > 0 || a.data.nose > 0) return;
  if (a.data.retype && a.sitting && !a.sitting.typing && !(a.data.filming > 0)) { const ry = a.sitting.ry; a.sit(a.sitting.seat, true); a.faceAngle(ry); }
  a.data.retype = false;
}
// 전화 받는 척: 자리에서 받거나 일어나서 서성이며. 손에 폰은 brawl.js가 들려 줌
function startCall(a, seat) {
  a.data.call = U.rand(6, 10);
  if (nearMe(a, 4)) snd('phoneVibe');
  if (a.sitting && Math.random() < 0.65) freeHands(a);
  else { a.data.callWalk = true; a.goto(seat.x + U.rand(-1.1, 1.1), seat.z + U.rand(0.5, 1.1)); }
  const s = lineMaybe(a, 'call');
  if (s) setTimeout(() => { if (!a.gone && a.data.call > 0) a.say(s, 3.2); }, 700);
}
function endCall(a) {
  a.data.call = 0;
  if (a.data.callWalk) { a.data.callWalk = false; if (!a.data.script && !a.data.busy && !a.data.hostile && !(a.stun > 0) && G.phase === 'work' && !a.data.away) { const s = seatOf(a.id); if (s) a.goto(s.x, s.z, () => a.sit(s, true)); } return; }
  backToKeys(a);
}

// ---------- 둘이 모여 수다 ----------
const CHAT = { on: null };
let usedChats = [];
const freeOne = (o) => !!(o && !o.gone && o.kind === 'staff' && o.id !== 'boss' && o.root.visible && !o.data.script && !o.data.busy && !o.data.away && !o.data.outside && !o.data.hostile && !o.data.chat && !(o.data.call > 0) && !(o.data.nose > 0) && !o.carried && !(o.stun > 0));
function startChat(a) {
  if (CHAT.on) return false;
  const others = N.list.filter((o) => o !== a && freeOne(o) && o.sitting && !o.path);
  if (!others.length) return false;
  const b = U.pick(others);
  const ok = CHATS.filter((c) => !c.no || (c.no.indexOf(a.id) < 0 && c.no.indexOf(b.id) < 0));
  const fresh = ok.filter((c) => usedChats.indexOf(c) < 0);
  const conv = U.pick(fresh.length ? fresh : ok); if (!conv) return false;
  usedChats.push(conv);
  const st = b.sitting;
  CHAT.on = { a, b, conv, i: 0, t: 0, wait: 0, go: false, bRy: st.ry };
  a.data.chat = b.data.chat = true; a.data.typing = b.data.typing = false;
  a.goto(st.x + (Math.random() < 0.5 ? -0.75 : 0.75), st.z + 0.45, () => { const c = CHAT.on; if (!c || c.a !== a) return; c.go = true; c.wait = 0.4; a.face(b.pos.x, b.pos.z); b.face(a.pos.x, a.pos.z); });
  return true;
}
function endChat() {
  const c = CHAT.on; if (!c) return; CHAT.on = null;
  for (const o of [c.a, c.b]) { if (o.gone) continue; o.data.chat = false; }
  if (!c.b.gone && c.b.sitting) c.b.faceAngle(c.bRy);
  const a = c.a;
  if (!a.gone && !a.data.script && !a.data.busy && !a.data.hostile && !(a.stun > 0) && !a.data.away && G.phase === 'work') { const s = seatOf(a.id); if (s) a.goto(s.x, s.z, () => a.sit(s, true)); }
}
function tickChat(dt) {
  const c = CHAT.on; if (!c) return;
  c.t += dt;
  const alive = (o) => !o.gone && !o.data.script && !o.data.busy && !o.data.hostile && !o.data.away && !o.data.outside && !o.carried && !(o.stun > 0);
  if (!alive(c.a) || !alive(c.b) || G.phase !== 'work' || c.t > 40 || (!c.go && c.t > 15)) { endChat(); return; }
  if (!c.go) return;
  c.wait -= dt; if (c.wait > 0) return;
  if (c.i >= c.conv.l.length) { endChat(); return; }
  const who = c.i % 2 === 0 ? c.a : c.b;
  who.say(c.conv.l[c.i], 3.2);
  if (who === c.a) a2b(c.a, c.b); else a2b(c.b, c.a);
  c.i++; c.wait = c.i >= c.conv.l.length ? 2 : U.rand(2.8, 3.6);
}
function a2b(x, y) { if (!x.path) x.face(y.pos.x, y.pos.z); }

// ---------- 냄새 (전자레인지 생선) ----------
// 가까운 사람부터 하나씩 코를 막고 투덜댄다. 게임 15분 동안 네 명까지
const SMELL = { t: 0, x: 0, z: 0, next: 0, done: [] };
export function smell(x, z) { SMELL.x = x; SMELL.z = z; SMELL.t = 15 * CFG.SEC_PER_MIN; SMELL.next = 1.2; SMELL.done = []; }
function tickSmell(dt) {
  if (SMELL.t <= 0) return;
  SMELL.t -= dt; SMELL.next -= dt;
  if (SMELL.next > 0 || SMELL.done.length >= 4) return;
  SMELL.next = U.rand(2.6, 3.6);
  let best = null, bd = 13 * 13;
  for (const o of N.list) {
    if (SMELL.done.indexOf(o) >= 0 || !o.root.visible || o.gone || o.carried || o.stun > 0 || o.data.hostile || o.data.weird || o.data.script || o.data.outside || (o.kind !== 'staff' && o.kind !== 'fan')) continue;
    const dd = U.dist2(o.pos.x, o.pos.z, SMELL.x, SMELL.z); if (dd < bd) { bd = dd; best = o; }
  }
  if (!best) { SMELL.done.push(null); return; }
  SMELL.done.push(best);
  freeHands(best); best.data.nose = 3.5;
  if (!best.path) best.face(SMELL.x, SMELL.z);
  best.say(line(best, 'nose'), 3, true);
  if (nearMe(best, 8)) snd('grumble');
}
function tickLife(dt) {
  for (const a of N.list) {
    const d = a.data;
    if (d.call > 0) { d.call -= dt; if (d.call <= 0 || a.stun > 0 || a.carried) endCall(a); }
    if (d.nose > 0) { d.nose -= dt; if (d.nose <= 0) { d.nose = 0; backToKeys(a); } }
  }
  tickChat(dt); tickSmell(dt);
}
// 하루 시작에 생활 상태 비우기
export function lifeReset() {
  CHAT.on = null; usedChats = []; SMELL.t = 0;
  for (const a of N.list) { const d = a.data; d.chat = false; d.call = 0; d.nose = 0; d.typing = false; d.retype = false; d.callWalk = false; }
}
export function sendStaffOut(id, cb) {
  const a = N.byId[id]; if (!a) return;
  a.data.away = true;
  a.goto(W.spots.doorIn.x, W.spots.doorIn.z, () => a.goto(W.spots.doorOut.x, W.spots.doorOut.z, () => { const st = U.pick(W.spots.street); a.goto(st[0], st[1], () => { a.root.visible = false; a.data.outside = true; if (cb) cb(a); }); }));
}
export function bringStaffBack(id, cb) {
  const a = N.byId[id]; if (!a) return;
  a.root.visible = true; a.data.outside = false;
  const st = U.pick(W.spots.street); a.teleport(st[0], st[1]);
  a.goto(W.spots.doorIn.x, W.spots.doorIn.z, () => { const seat = seatOf(id); if (seat) a.goto(seat.x, seat.z, () => { a.sit(seat, true); a.data.away = false; if (cb) cb(a); }); else { a.data.away = false; if (cb) cb(a); } });
}

// ---------- 손님(쇼룸에 굿즈 사러 온 팬) ----------
const VISIT_MODELS = ['dress', 'hoodie', 'woman', 'punk', 'casual', 'worker'];
N.queue = [];
export function queueSpot(i) { const q = W.spots.queue; const s = q[Math.min(i, q.length - 1)]; return { x: s[0], z: s[1] }; }
export function spawnFan(o) {
  o = o || {};
  const st = U.pick(W.spots.street);
  const a = new Agent(U.uid('fan'), o.model || U.pick(VISIT_MODELS), { kind: 'fan', colors: o.colors || 'random', x: st[0], z: st[1] + U.rand(-0.3, 0.3), speed: U.rand(1.15, 1.45) });
  a.name = o.name || '손님';
  a.data.cart = []; a.data.want = o.want || U.ri(1, 3); a.data.type = o.type || 'normal'; a.data.patience = o.patience || U.rand(55, 85);
  a.data.lines = o.lines || null;
  a.state = 'enter';
  a.goto(W.spots.doorOut.x, W.spots.doorOut.z, () => a.goto(W.spots.doorIn.x + U.rand(-0.2, 0.2), W.spots.doorIn.z, () => fanNext(a)));
  a.brain = (dt) => fanBrain(a, dt);
  return a;
}
function showSlots() { return W.slots.filter((s) => s.zone === 'show'); }
function fanNext(a) {
  if (a.gone || a.data.weird || a.data.hostile) return;
  if ((W.mess || 0) >= 9 && !a.data.messSaid && Math.random() < 0.5) { a.data.messSaid = true; a.say(U.pick(['뭐야 여기 털렸어?', '난장판이네 그냥 갈래', '여기 싸움 났었어요?']), 2.6); bus.emit('fanMess', a); return fanLeave(a, true); }
  if (a.data.cart.length >= a.data.want || (a.data.tries || 0) >= 4) return fanToQueue(a);
  a.data.tries = (a.data.tries || 0) + 1;
  const stocked = showSlots().filter((s) => s.n > 0);
  if (!stocked.length) {
    if (!a.data.cart.length) { a.say(U.pick(['진열대가 텅텅이네', '살 게 하나도 없네', '여기 굿즈 다 품절이에요?']), 3); bus.emit('fanNoStock', a); return fanLeave(a, true); }
    return fanToQueue(a);
  }
  const s = U.pick(stocked);
  const stand = s.origin.clone().addScaledVector(s.fwd, s.d / 2 + 0.55);
  a.state = 'browse';
  a.goto(stand.x, stand.z, () => {
    a.face(s.origin.x, s.origin.z);
    a.gesture('Interact');
    setTimeout(() => {
      if (a.gone) return;
      if (s.n <= 0) { a.say('아 방금 있었는데', 2); return fanNext(a); }
      // 오늘 시세(J)와 가격표를 견줘 산다
      const price = PR.tag(s.p), mk = PR.mkt(s.p);
      const ratio = price / mk, gap = ratio - 1;
      // 난장판이면 덜 산다
      const mf = U.clamp(1 - (W.mess || 0) * 0.05, 0.3, 1);
      const buyP = PR.buyChance(gap) * mf;
      if (Math.random() < buyP) {
        // 시세보다 훨씬 싸면 두 개 집는 손님이 있다
        const k = gap <= -PR.OFF && s.n >= 2 && Math.random() < 0.55 ? 2 : 1;
        for (let i = 0; i < k; i++) a.data.cart.push({ p: s.p, price });
        slotSet(s, s.p, s.n - k);
        if (gap < -0.15) cheapSold(s.p, price, mk, k);
        if (k > 1 || (gap < -0.15 && Math.random() < 0.5)) a.say(priceSay(a, 'cheap', s.p, price, mk), 2.6);
      } else if (mf < 0.75 && Math.random() < 0.6) { a.say(U.pick(['바닥에 이게 다 뭐야', '여기 무슨 일 있었어요?', '유리 조각 밟을 뻔했네', '여기 청소 안 해요?']), 2.6); }
      else if (gap > 0.15) {
        a.say(priceSay(a, gap > 0.3 ? 'high' : 'little', s.p, price, mk), 2.8);
        bus.emit('priceOff', { pid: s.p, price, market: mk }); bus.emit('fanPrice', a, ratio);
      } else { a.say(U.pick(['음 다음에 살까', '고민되네']), 2.6); bus.emit('fanPrice', a, ratio); }
      fanNext(a);
    }, 1300);
  });
}
// 손님 말버릇(J): 처음 가격을 볼 때 하나 정해 두고 계속 그 말투
function priceSay(a, kind, p, w, m) {
  const V = PRICE_SAY[kind]; if (!V || !V.length) return '';
  if (a.data.pv === undefined) a.data.pv = U.ri(0, V.length - 1);
  return U.pick(V[a.data.pv % V.length]).replace(/\{p\}/g, PRODUCTS[p].name).replace(/\{w\}/g, PR.spoken(w)).replace(/\{m\}/g, PR.spoken(m));
}
// 시세보다 한참 싸게 집어 간 만큼 그날 손해로 적어 둠. 정산 표와 사장님 한마디가 씀
export function cheapSold(p, price, mk, k) {
  const t = G.today; if (!t) return;
  t.cheap = (t.cheap || 0) + Math.max(0, mk - price) * k;
  if (!t.cheapP || price / mk < t.cheapP.r) t.cheapP = { p, price, m: mk, r: price / mk };
}
function fanToQueue(a) {
  if (!a.data.cart.length) return fanLeave(a, false);
  a.state = 'queue';
  if (N.queue.indexOf(a) < 0) N.queue.push(a);
  queueMove();
}
export function queueMove() {
  N.queue = N.queue.filter((q) => !q.gone);
  N.queue.forEach((q, i) => {
    const sp = queueSpot(i);
    if (q.data.qi === i && (q.path || q.state === 'atCounter')) return;
    q.data.qi = i;
    q.goto(sp.x, sp.z, () => {
      if (i === 0) { q.faceAngle(0); q.state = 'atCounter'; q.data.waitT = 0; bus.emit('fanAtCounter', q); }
      else { const f = queueSpot(i - 1); q.face(f.x, f.z); }
    });
  });
}
function fanBrain(a, dt) {
  if (a.data.hostile || a.data.weird) return;
  if (a.state === 'atCounter' || a.state === 'queue') {
    a.data.waitT = (a.data.waitT || 0) + dt;
    if (a.data.waitT > a.data.patience * 0.6 && !a.data.warned) { a.data.warned = true; a.say(U.pick(['저기요 계산 좀요', '여기 아무도 없어요?', '계산해 주실 분!']), 3); bus.emit('fanImpatient', a); }
    if (a.data.waitT > a.data.patience && !a.data.serving) { a.say(U.pick(['아 됐어요 안 사요', '시간 없어서 그냥 갈게요']), 3); bus.emit('fanAngry', a); fanDropCart(a); fanLeave(a, true); }
  }
}
// 화나서 그냥 가면 물건은 계산대 앞에 두고 감 -> 다시 진열해야 함
function fanDropCart(a) { for (const c of a.data.cart) bus.emit('dropItem', c.p, a.pos.x + U.rand(-0.3, 0.3), a.pos.z + U.rand(-0.2, 0.2)); a.data.cart = []; bus.emit('counterClear', a); }
export function fanLeave(a, angry) {
  const qi = N.queue.indexOf(a); if (qi >= 0) { N.queue.splice(qi, 1); queueMove(); }
  a.state = 'leave'; a.data.angry = !!angry;
  a.goto(W.spots.doorIn.x, W.spots.doorIn.z, () => a.goto(W.spots.doorOut.x, W.spots.doorOut.z, () => { const st = U.pick(W.spots.street); a.goto(st[0], st[1], () => a.remove()); }));
}

// ---------- 택배 기사 ----------
export function spawnCourier(onArrive) {
  const st = W.spots.street[0];
  const a = new Agent(U.uid('courier'), 'worker', { kind: 'courier', name: '택배 기사', x: st[0], z: st[1], speed: 1.7, colors: { Worker_Yellow: '#2b8a3e', Worker_Vest: '#f2f2f2' } });
  a.state = 'enter';
  a.goto(W.spots.doorOut.x, W.spots.doorOut.z, () => a.goto(0.9, 1.3, () => { a.faceAngle(0); a.gesture('Interact'); a.state = 'drop'; if (onArrive) onArrive(a); }));
  return a;
}
export function walkOut(a, cb) {
  a.state = 'leave';
  a.goto(W.spots.doorIn.x, W.spots.doorIn.z, () => a.goto(W.spots.doorOut.x, W.spots.doorOut.z, () => { const st = U.pick(W.spots.street); a.goto(st[0], st[1], () => { a.remove(); if (cb) cb(); }); }));
}
export function walkIn(a, x, z, cb) {
  a.goto(W.spots.doorOut.x, W.spots.doorOut.z, () => a.goto(W.spots.doorIn.x, W.spots.doorIn.z, () => a.goto(x, z, cb)));
}

// ---------- 손님(거래처) ----------
export function spawnVisitor(id, model, name, colors) {
  const st = U.pick(W.spots.street);
  const a = new Agent(id, model, { kind: 'visitor', name, x: st[0], z: st[1], colors: colors || 'random' });
  return a;
}

export function updatePeople(dt) {
  for (let i = N.list.length - 1; i >= 0; i--) { const a = N.list[i]; if (a.root.visible || a.path) a.update(dt); }
  tickLife(dt);
}
export function clearVisitors() {
  for (const a of N.list.slice()) if (a.kind !== 'staff') a.remove();
  N.queue = [];
}
