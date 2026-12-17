// 던지기와 난장판: 던진 물건 물리(포물선, 튕김, 구름), 깨지는 것, 선반 연쇄, 흩어진 종이, 빗자루,
// 집어 던질 수 있는 가구, 1인칭 손, 힘 막대와 궤적, 맞는 순간 멈칫과 카메라 살짝 밀림, 몸에만 하얀 번쩍임
import { THREE, R, W, P, G, N, U, PRODUCTS, bus, PT } from './core.js';
import * as WO from './world.js';
import * as UI from './ui.js';
import * as ST from './story.js';
import { productMesh } from './goods.js';
import { LINES } from './lines.js';
import { sfx } from './audio.js';
import { GLTFLoader } from './assets/vendor/loaders/GLTFLoader.js';

const V3 = THREE.Vector3, Q4 = THREE.Quaternion;
const GRAV = 9.8;
const HIDE = new THREE.MeshBasicMaterial({ visible: false });
const H = {};            // main.js가 넘겨주는 손잡이: spawnLoose, placeBox, clearHeld, holdMesh, setHeld, throwPerson
let HN = {};             // brawl.js가 넘겨주는 손잡이: agent(a, info), player(info), riot(n, why, x, z), broke(kind, owner)
export function init(h) { Object.assign(H, h); }
export function setHandlers(o) { HN = o || {}; }

// 무게와 크기
const KIND = {
  box: { m: 3.0, r: 0.24, rest: 0.18, fric: 7 }, item: { m: 0.3, r: 0.08, rest: 0.32, fric: 4 }, cup: { m: 0.3, r: 0.06, rest: 0.3, fric: 3 },
  copies: { m: 1.0, r: 0.15, rest: 0.1, fric: 8 }, trash: { m: 0.1, r: 0.07, rest: 0.35, fric: 3 }, mop: { m: 1.6, r: 0.14, rest: 0.22, fric: 6 },
  broom: { m: 0.9, r: 0.14, rest: 0.22, fric: 6 }, ball: { m: 0.06, r: 0.06, rest: 0.4, fric: 3 },
  chair: { m: 7, r: 0.34, rest: 0.16, fric: 7 }, stool: { m: 3, r: 0.24, rest: 0.18, fric: 7 }, keyboard: { m: 0.8, r: 0.13, rest: 0.2, fric: 6 },
  stapler: { m: 0.4, r: 0.06, rest: 0.3, fric: 5 }, papers: { m: 0.9, r: 0.12, rest: 0.1, fric: 8 }, plant: { m: 1.2, r: 0.1, rest: 0.15, fric: 6 }, mug: { m: 0.35, r: 0.06, rest: 0.3, fric: 3 },
};
const PMASS = { a4: 2.4, toner: 1.2, pen: 0.2, postit: 0.12, coffee: 0.6, ramen: 0.15, snack: 0.1, water: 0.55, acryl: 0.25, keyring: 0.08, plush: 0.3, rbox: 0.25 };
const ROLL = { water: 1, ramen: 1, cup: 1, ball: 1, mug: 1 };
const GRAB_NAME = { chair: '의자', stool: '스툴', keyboard: '키보드', stapler: '스테이플러', papers: '서류 더미', plant: '화분', mug: '머그컵' };
const COST = { cup: 3000, mug: 8000, acryl: 12000, plant: 15000, rbox: 9900, keyboard: 30000, monitor: 250000, tv: 400000, window: 300000, coffee: 50000, cctv: 120000 };
export function grabName(k) { return GRAB_NAME[k] || '물건'; }
export function speedFor(m, pw) { return U.lerp(3.2, 13.5, pw) * U.clamp(1.3 / (0.7 + m * 0.6), 0.28, 1.15); }

// ---------- 손 (1인칭 두 팔) ----------
// hands.glb(100Avatars Eugenia의 두 팔, CC0)를 카메라에 붙임. 손목 자리, 손가락 방향(f), 손바닥 방향(n), 쥔 정도(c)만 정하면
// 두 뼈 IK가 어깨와 팔꿈치를 풀어요. 모든 자리는 카메라 기준(x 오른쪽, y 위, -z 앞). 빈손이면 화면 아래로 내려 안 그림
const ARM_S = 1.5;                         // 모델 배율 (어깨에서 손목까지 약 0.59m)
const SH_MID = new V3(0, -0.25, 0);        // 두 어깨 가운데
const HAND = { gltf: null, want: false, rig: null, arms: [], anim: null, wdt: 0, rq: new Q4() };
new GLTFLoader().load('assets/hands.glb', (g) => { HAND.gltf = g; if (HAND.want) makeHand(); }, undefined, (e) => console.warn('hands.glb', e));
const pose0 = () => ({ p: new V3(), f: new V3(0, 0, -1), n: new V3(-1, 0, 0), c: 0 });
const mkPose = (p, f, n, c) => ({ p: new V3(p[0], p[1], p[2]), f: new V3(f[0], f[1], f[2]).normalize(), n: new V3(n[0], n[1], n[2]).normalize(), c });
// 오른손 기준. 왼손은 x를 뒤집어 씀
const POSE = {
  rest: mkPose([0.22, -0.66, -0.02], [0.1, -0.5, -1], [-1, 0, 0], 0.25),
  ready: mkPose([0.2, -0.3, -0.27], [-0.25, 0.4, -1], [-1, 0, 0.2], 1),
  jab: mkPose([0.06, -0.14, -0.6], [0, 0.05, -1], [0, -1, 0], 1),
  big: mkPose([0.0, -0.1, -0.68], [0.1, 0.1, -1], [-0.4, -0.9, 0], 1),
  throwA: mkPose([0.32, -0.04, -0.12], [0, 1, -0.3], [0, 0, -1], 0.6),
  throwB: mkPose([0.1, -0.12, -0.64], [0, -0.25, -1], [0, -1, 0], 0.1),
  grab: mkPose([0.13, -0.24, -0.5], [0, -0.35, -1], [0, -1, 0], 0.35),
  block: mkPose([0.1, -0.1, -0.3], [0, 1, -0.15], [-1, 0, 0.4], 1),
};
function copyPose(o, s, sx) { o.p.copy(s.p); o.f.copy(s.f); o.n.copy(s.n); o.c = s.c; if (sx < 0) { o.p.x = -o.p.x; o.f.x = -o.f.x; o.n.x = -o.n.x; } return o; }
function lerpPose(o, a, b, t, sx) { o.p.lerpVectors(a.p, b.p, t); o.f.lerpVectors(a.f, b.f, t); o.n.lerpVectors(a.n, b.n, t); o.c = U.lerp(a.c, b.c, t); if (sx < 0) { o.p.x = -o.p.x; o.f.x = -o.f.x; o.n.x = -o.n.x; } return o; }
function grip(o, x, y, z, fx, fy, fz, nx, ny, nz, c) { o.p.set(x, y, z); o.f.set(fx, fy, fz); o.n.set(nx, ny, nz); o.c = c; }
function mirrorAbout(o, s, cx) { o.p.set(2 * cx - s.p.x, s.p.y, s.p.z); o.f.set(-s.f.x, s.f.y, s.f.z); o.n.set(-s.n.x, s.n.y, s.n.z); o.c = s.c; }
function damp(st, tg, k) {
  st.p.lerp(tg.p, k); st.c += (tg.c - st.c) * k;
  st.f.lerp(tg.f, k); if (st.f.lengthSq() < 1e-4) st.f.copy(tg.f); st.f.normalize();
  st.n.lerp(tg.n, k); if (st.n.lengthSq() < 1e-4) st.n.copy(tg.n); st.n.normalize();
}
function makeHand() {
  HAND.want = true;
  if (HAND.rig || !HAND.gltf || !R.camera) return;
  const sc = HAND.gltf.scene; sc.scale.setScalar(ARM_S); sc.updateMatrixWorld(true);
  const la = sc.getObjectByName('LeftArm'), ra = sc.getObjectByName('RightArm'); if (!la || !ra) return;
  const mid = la.getWorldPosition(new V3()).add(ra.getWorldPosition(new V3())).multiplyScalar(0.5);
  sc.position.copy(SH_MID).sub(mid);
  sc.traverse((m) => { if (m.isMesh) { m.castShadow = false; m.receiveShadow = false; m.frustumCulled = false; m.renderOrder = 5; } });
  const arms = [];
  for (const side of ['Right', 'Left']) {
    const sx = side === 'Right' ? 1 : -1, bn = (n) => sc.getObjectByName(side + n);
    const A = { up: bn('Arm'), lo: bn('ForeArm'), hand: bn('Hand'), sx, fingers: [], pole: new V3(0.55 * sx, -1, 0.35).normalize(), st: pose0(), tg: pose0() };
    if (!A.up || !A.lo || !A.hand) return;
    A.q0 = [A.up.quaternion.clone(), A.lo.quaternion.clone(), A.hand.quaternion.clone()];
    // 쉬는 자세(T자)에서 손가락은 바깥(±x), 손바닥은 아래(-y)
    const fR = new V3(sx, 0, 0), nR = new V3(0, -1, 0);
    A.rest = new THREE.Matrix4().makeBasis(fR, nR, new V3().crossVectors(fR, nR)).transpose();
    for (const f of ['Index', 'Middle', 'Ring', 'Pinky', 'Thumb']) for (let k = 1; k <= 3; k++) {
      const b = bn('Hand' + f + k); if (!b || !b.children[0]) continue;
      const dir = b.children[0].position.clone().normalize();
      A.fingers.push({ b, q0: b.quaternion.clone(), ax: new V3().crossVectors(dir, nR).normalize(), w: f === 'Thumb' ? [0.2, 0.4, 0.45][k - 1] : [0.8, 1.05, 0.75][k - 1] });
    }
    copyPose(A.st, POSE.rest, sx); copyPose(A.tg, POSE.rest, sx);
    arms.push(A);
  }
  const rig = new THREE.Group(); rig.add(sc); rig.visible = false; R.camera.add(rig);
  HAND.rig = rig; HAND.arms = arms;
}
// name: jab, big, throw, air, grab, hurt, place(진열할 때 앞으로 짧게 뻗기)
export function handAnim(name, k) { HAND.anim = { name, t: 0, k: k || 0 }; }

// 든 것에 맞춰 손 자리 잡기. 두 손으로 드는 것이면 true
const _hp = new V3();
function sideGrip(o, p, hw, y) { grip(o, p.x + hw + 0.03, p.y + y, p.z + 0.06, -0.3, 0.2, -1, -1, 0, 0.3, 0.6); }
function holdPose(h, m, tR, tL) {
  const k = h.k;
  if (k === 'person') { const pk = CHG.on ? CHG.k : 0; grip(tR, 0.24, -0.42 + pk * 0.06, -0.5 + pk * 0.14, 0, 0.15, -1, 0, 1, 0, 0.45); mirrorAbout(tL, tR, 0); return true; }
  if (!m) return false;
  const p = m.position;
  if (k === 'box') {   // 상자 양옆, 가까운 쪽 절반을 잡음
    const sc = h.box.parcel ? 0.78 : 1, hw = 0.235 * sc * m.scale.x;
    grip(tR, p.x + hw + 0.035, p.y + 0.17 * sc * m.scale.y, p.z + 0.2 * sc, -0.15, 0.1, -1, -1, 0.15, 0, 0.35);
    mirrorAbout(tL, tR, p.x); return true;
  }
  if (k === 'grab') {
    const g = h.rec.kind;
    if (g === 'chair' || g === 'stool') { grip(tR, p.x + 0.22, -0.3, -0.58, 0, 0.3, -1, -1, 0, 0, 0.9); mirrorAbout(tL, tR, p.x); return true; }
    if (g === 'keyboard') { grip(tR, p.x + 0.25, p.y + 0.01, p.z + 0.05, -0.2, 0, -1, -1, 0.4, 0, 0.6); mirrorAbout(tL, tR, p.x); return true; }
    sideGrip(tR, p, { stapler: 0.06, mug: 0.06, plant: 0.09, papers: 0.12 }[g] || 0.07, 0.05); return false;
  }
  if (k === 'mop' || k === 'broom') { _hp.set(0, 0.75, 0).applyEuler(m.rotation).add(p); grip(tR, _hp.x + 0.04, _hp.y - 0.05, _hp.z + 0.05, -0.15, 0, -1, -1, 0, 0, 1); return false; }
  if (k === 'item' && PRODUCTS[h.p]) { const d = PRODUCTS[h.p].dims; sideGrip(tR, p, d[0] * 0.5, d[1] * 0.4); return false; }
  if (k === 'cup') { sideGrip(tR, p, 0.042, 0.055); tR.c = 0.75; return false; }
  sideGrip(tR, p, k === 'copies' ? 0.12 : 0.055, 0.04); return false;   // 쓰레기, 복사물, 캔 같은 것
}
function animPose(A, tR, tL) {
  const u = A.t, nm = A.name;
  if (nm === 'jab' || nm === 'air') { if (u < 0.07) lerpPose(tR, POSE.ready, POSE.jab, u / 0.07, 1); else if (u < 0.2) lerpPose(tR, POSE.jab, POSE.ready, (u - 0.07) / 0.13, 1); else HAND.anim = null; }
  else if (nm === 'big') { if (u < 0.1) lerpPose(tR, POSE.ready, POSE.big, u / 0.1, 1); else if (u < 0.26) lerpPose(tR, POSE.big, POSE.ready, (u - 0.1) / 0.16, 1); else HAND.anim = null; }
  else if (nm === 'throw') { if (u < 0.09) lerpPose(tR, POSE.throwA, POSE.throwB, u / 0.09, 1); else if (u < 0.3) copyPose(tR, POSE.throwB, 1); else HAND.anim = null; }
  else if (nm === 'grab') { if (P.held) HAND.anim = null; else if (u < 0.08) lerpPose(tR, POSE.rest, POSE.grab, u / 0.08, 1); else if (u < 0.25) lerpPose(tR, POSE.grab, POSE.rest, (u - 0.08) / 0.17, 1); else HAND.anim = null; }
  else if (nm === 'hurt') { if (u < 0.25) { lerpPose(tR, POSE.block, POSE.rest, u / 0.25, 1); lerpPose(tL, POSE.block, POSE.rest, u / 0.25, -1); } else HAND.anim = null; }
  else if (nm === 'place') {   // 0.12초: 오른손이 앞으로 짧게 뻗었다 돌아옴
    if (u < 0.12) { const k = Math.sin(Math.PI * u / 0.12); if (P.held) { tR.p.x -= 0.07 * k; tR.p.y += 0.1 * k; tR.p.z -= 0.2 * k; tR.c = U.lerp(tR.c, 0.15, k); } else lerpPose(tR, POSE.rest, POSE.grab, k, 1); }
    else HAND.anim = null;
  }
  else HAND.anim = null;
}
function handTargets() {
  const AR = HAND.arms[0], AL = HAND.arms[1], tR = AR.tg, tL = AL.tg;
  const h = P.held; const m = h ? (h.k === 'box' ? h.box.mesh : h.k === 'grab' ? h.rec.mesh : h.mesh) : null;
  copyPose(tR, POSE.rest, 1); copyPose(tL, POSE.rest, -1);
  if (h) holdPose(h, m, tR, tL);
  if (CHG.on && CHG.kind === 'punch') { copyPose(tR, POSE.ready, 1); tR.p.z += CHG.k * 0.1; tR.p.y -= CHG.k * 0.03; }
  else if (CHG.on && CHG.kind === 'throw' && !h) lerpPose(tR, POSE.ready, POSE.throwA, CHG.k, 1);
  if (P.block > 0) { copyPose(tR, POSE.block, 1); copyPose(tL, POSE.block, -1); }
  else if (HAND.anim) animPose(HAND.anim, tR, tL);
  // 걸을 때 살짝 흔들림 (든 게 있으면 그 물건이 이미 흔들려서 따라감)
  if (!h) {
    const v = Math.min(1, Math.hypot(P.vx, P.vz) / 3), bx = Math.sin(P.bob * 0.5) * 0.01 * v, by = Math.abs(Math.sin(P.bob)) * 0.015 * v;
    tR.p.x += bx; tR.p.y += by; tL.p.x += bx; tL.p.y += by;
  }
}
// 두 뼈 IK. 모두 세계 좌표로 풀고 뼈에는 부모 기준 회전으로 넣음
const ikS = new V3(), ikE = new V3(), ikH = new V3(), ikT = new V3(), ikD = new V3(), ikP = new V3(), ikU = new V3(), ikV = new V3(), ikF = new V3(), ikN = new V3(), ikX = new V3(), ikC = new V3();
const ikQ1 = new Q4(), ikQ2 = new Q4(), ikQ3 = new Q4(), ikM = new THREE.Matrix4();
function aimBone(bone, from, to) {   // 세계 방향 from이 to를 보게 뼈를 돌림
  ikQ1.setFromUnitVectors(from.normalize(), to.normalize());
  bone.getWorldQuaternion(ikQ2).premultiply(ikQ1);
  bone.parent.getWorldQuaternion(ikQ3).invert();
  bone.quaternion.copy(ikQ3.multiply(ikQ2)); bone.updateMatrixWorld(true);
}
function solveArm(A) {
  const st = A.st;
  A.up.quaternion.copy(A.q0[0]); A.lo.quaternion.copy(A.q0[1]); A.hand.quaternion.copy(A.q0[2]);
  for (const F of A.fingers) { F.b.quaternion.copy(F.q0); ikQ1.setFromAxisAngle(F.ax, 0.12 + st.c * F.w); F.b.quaternion.multiply(ikQ1); }
  A.up.updateMatrixWorld(true);
  A.up.getWorldPosition(ikS); A.lo.getWorldPosition(ikE); A.hand.getWorldPosition(ikH);
  const a = ikS.distanceTo(ikE), b = ikE.distanceTo(ikH);
  HAND.rig.localToWorld(ikT.copy(st.p));
  ikD.subVectors(ikT, ikS); let d = ikD.length(); if (d < 1e-5) return; ikD.divideScalar(d);
  d = U.clamp(d, Math.abs(a - b) + 0.01, (a + b) * 0.995);
  const cosA = U.clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1), sinA = Math.sqrt(1 - cosA * cosA);
  // 팔꿈치는 바깥 아래 뒤로
  ikP.copy(A.pole).applyQuaternion(HAND.rq); ikP.addScaledVector(ikD, -ikP.dot(ikD)); if (ikP.lengthSq() < 1e-6) ikP.set(0, -1, 0); ikP.normalize();
  ikV.copy(ikS).addScaledVector(ikD, a * cosA).addScaledVector(ikP, a * sinA);
  aimBone(A.up, ikU.subVectors(ikE, ikS), ikV.sub(ikS));
  A.lo.getWorldPosition(ikE); A.hand.getWorldPosition(ikH);
  ikT.copy(ikS).addScaledVector(ikD, d);
  aimBone(A.lo, ikU.subVectors(ikH, ikE), ikV.subVectors(ikT, ikE));
  // 손 방향 (카메라 기준 → 세계)
  ikF.copy(st.f).applyQuaternion(HAND.rq).normalize();
  ikN.copy(st.n).applyQuaternion(HAND.rq); ikN.addScaledVector(ikF, -ikN.dot(ikF)); if (ikN.lengthSq() < 1e-6) return; ikN.normalize();
  // 아래팔을 손바닥 쪽으로 반쯤 비틀어 손목이 꼬이지 않게
  ikX.subVectors(ikT, ikE).normalize();
  A.lo.getWorldQuaternion(ikQ2); ikU.set(0, -1, 0).applyQuaternion(ikQ2); ikU.addScaledVector(ikX, -ikU.dot(ikX));
  ikV.copy(ikN).addScaledVector(ikX, -ikN.dot(ikX));
  if (ikU.lengthSq() > 1e-6 && ikV.lengthSq() > 1e-6) {
    const ang = Math.atan2(ikX.dot(ikC.crossVectors(ikU, ikV)), ikU.dot(ikV));
    ikQ1.setFromAxisAngle(ikX, ang * 0.5); ikQ2.premultiply(ikQ1);
    A.lo.parent.getWorldQuaternion(ikQ3).invert(); A.lo.quaternion.copy(ikQ3.multiply(ikQ2)); A.lo.updateMatrixWorld(true);
  }
  // 쉬는 자세의 (손가락, 손바닥)을 원하는 (f, n)으로 보내는 회전
  ikM.makeBasis(ikF, ikN, ikC.crossVectors(ikF, ikN)).multiply(A.rest);
  ikQ1.setFromRotationMatrix(ikM);
  A.lo.getWorldQuaternion(ikQ3).invert(); A.hand.quaternion.copy(ikQ3.multiply(ikQ1));
}
// main.js가 든 물건 자리를 잡은 뒤 매 프레임 부름 (그래야 손이 물건에 붙어 따라감)
export function handsUpdate() {
  if (!HAND.rig || HAND.arms.length < 2) return;
  const dt = HAND.wdt;
  if (HAND.anim) HAND.anim.t += dt;
  handTargets();
  const fast = !!HAND.anim || CHG.on || P.block > 0;
  const k = 1 - Math.exp(-dt * (fast ? 40 : 16));
  let hide = !fast && !P.held;
  for (const A of HAND.arms) { damp(A.st, A.tg, k); if (A.st.p.y > -0.56) hide = false; }
  HAND.rig.visible = !hide;
  if (hide) return;
  HAND.rig.updateWorldMatrix(true, true); HAND.rig.getWorldQuaternion(HAND.rq);
  for (const A of HAND.arms) solveArm(A);
}

// ---------- 힘 모으기 (던지기, 치기 공용 화면) ----------
const CHG = { on: false, kind: '', t: 0, k: 0, tick: 0 };
export function charging() { return CHG.on ? CHG.kind : ''; }
export function chargeK() { return CHG.on ? CHG.k : 0; }
export function chargeStart(kind) { CHG.on = true; CHG.kind = kind; CHG.t = 0; CHG.k = 0; CHG.tick = 0; UI.power(0, kind === 'throw' ? '던지기' : '때리기'); }
export function chargeStop() { CHG.on = false; UI.power(-1); traj.vis(false); }
function updateCharge(dt) {
  if (!CHG.on) return;
  CHG.t += dt; CHG.k = Math.min(1, CHG.t / (CHG.kind === 'throw' ? 0.95 : 0.8));
  CHG.tick -= dt; if (CHG.tick <= 0 && CHG.k < 1) { CHG.tick = 0.13; sfx.charge(CHG.k); }
  UI.power(CHG.k, CHG.kind === 'throw' ? (CHG.k >= 1 ? '던지기 최대' : '던지기') : (CHG.k >= 1 ? '크게 한 방' : '때리기'));
  if (CHG.kind === 'throw') traj.update(); else traj.vis(false);
}
// 들고 있는 물건을 뒤로 당기는 정도 (main.js updateHeld가 씀)
export function heldPull() { return CHG.on && CHG.kind === 'throw' ? CHG.k : 0; }

// ---------- 궤적 점선 ----------
const TN = 44;
const traj = {
  pts: null, ring: null,
  make() {
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TN * 3), 3));
    this.pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.05, sizeAttenuation: true, depthTest: false, transparent: true, opacity: 0.9 }));
    this.pts.renderOrder = 998; this.pts.frustumCulled = false; this.pts.visible = false; R.scene.add(this.pts);
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.13, 0.18, 24), new THREE.MeshBasicMaterial({ color: 0xffd23f, depthTest: false, transparent: true, opacity: 0.85, side: THREE.DoubleSide }));
    this.ring.rotation.x = -Math.PI / 2; this.ring.renderOrder = 998; this.ring.visible = false; R.scene.add(this.ring);
  },
  vis(on) { if (this.pts) { this.pts.visible = on; this.ring.visible = on; } },
  update() {
    if (!this.pts || !P.held) { this.vis(false); return; }
    const inf = heldInfo(P.held); if (!inf) { this.vis(false); return; }
    const L = P.held.k === 'person' ? personLaunch(Math.max(0.15, CHG.k), P.held.agent.root.position) : launchVec(inf.m, Math.max(0.15, CHG.k));
    const p = L.pos.clone(), v = L.vel.clone(); const arr = this.pts.geometry.attributes.position.array;
    let n = 0, hit = false; const r = inf.r;
    for (let i = 0; i < TN * 2 && n < TN; i++) {
      const dt = 0.03; v.y -= GRAV * dt; p.addScaledVector(v, dt);
      if (i % 2 === 0) { arr[n * 3] = p.x; arr[n * 3 + 1] = p.y; arr[n * 3 + 2] = p.z; n++; }
      if (p.y - r <= 0) { p.y = 0.01; hit = true; break; }
      if (hitsCollider(p, r)) { hit = true; break; }
    }
    for (let i = n; i < TN; i++) { arr[i * 3] = p.x; arr[i * 3 + 1] = p.y; arr[i * 3 + 2] = p.z; }
    this.pts.geometry.attributes.position.needsUpdate = true; this.pts.visible = true;
    this.ring.visible = hit; if (hit) this.ring.position.set(p.x, Math.max(0.02, p.y - r + 0.02), p.z);
  },
};
function hitsCollider(p, r) {
  for (const c of W.colliders) {
    if (c.tag === 'door' && !c.door.locked) continue;
    if (p.y - r >= c.y1 || p.y + r <= c.y0) continue;
    const cx = U.clamp(p.x, c.minX, c.maxX), cz = U.clamp(p.z, c.minZ, c.maxZ);
    if ((p.x - cx) * (p.x - cx) + (p.z - cz) * (p.z - cz) < r * r) return true;
  }
  return false;
}

// ---------- 손에 든 것 정보 ----------
function heldInfo(h) {
  if (!h) return null;
  if (h.k === 'box') { const K = KIND.box; const m = h.box.parcel ? 1.2 + Object.values(h.box.items || {}).reduce((a, c) => a + c, 0) * 0.2 : (h.box.p ? 0.6 + (PMASS[h.box.p] || 0.3) * h.box.n * 0.6 : 0.6); return { kind: 'box', mesh: h.box.mesh, m: U.clamp(m, 0.6, 6), r: K.r }; }
  if (h.k === 'item') return { kind: 'item', mesh: h.mesh, m: PMASS[h.p] || 0.3, r: U.clamp(Math.max.apply(null, PRODUCTS[h.p].dims) * 0.5, 0.04, 0.2), p: h.p };
  if (h.k === 'cup') return { kind: 'cup', mesh: h.mesh, m: 0.3, r: 0.06 };
  if (h.k === 'copies') return { kind: 'copies', mesh: h.mesh, m: 1.0, r: 0.15 };
  if (h.k === 'trash') return { kind: 'trash', mesh: h.mesh, m: 0.1, r: 0.07 };
  if (h.k === 'mop') return { kind: 'mop', mesh: h.mesh, m: 1.6, r: 0.14 };
  if (h.k === 'broom') return { kind: 'broom', mesh: h.mesh, m: 0.9, r: 0.14 };
  if (h.k === 'grab') { const K = KIND[h.rec.kind] || KIND.keyboard; return { kind: 'grab', mesh: h.rec.mesh, m: K.m, r: K.r }; }
  if (h.k === 'person') return { kind: 'person', m: 60, r: 0.35 };
  return null;
}
const _f = new V3(), _r = new V3();
function launchVec(m, pw) {
  const cam = R.camera; cam.getWorldDirection(_f);
  _r.set(Math.cos(P.yaw), 0, -Math.sin(P.yaw));
  const pos = cam.getWorldPosition(new V3()).addScaledVector(_f, 0.45).addScaledVector(_r, 0.1); pos.y -= 0.12;
  const dir = _f.clone(); dir.y += 0.17; dir.normalize();
  const vel = dir.multiplyScalar(speedFor(m, pw));
  vel.x += P.vx * 0.6; vel.z += P.vz * 0.6;
  return { pos, vel };
}

// 들고 있던 사람 던질 때 (brawl.js와 궤적 점선이 같은 식을 씀)
export function personLaunch(pw, from) {
  const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw);
  const sp = speedFor(60, pw) * 1.25;
  return { pos: new V3(from.x + fx * 0.3, 1.1, from.z + fz * 0.3), vel: new V3(fx * sp + P.vx * 0.5, 2.2 + pw * 1.6, fz * sp + P.vz * 0.5) };
}

// ---------- 던진 몸통들 ----------
const bodies = [];
export function bodyCount() { return bodies.length; }
// 메시를 무게중심이 가운데 오는 껍데기로 감싼다
function wrap(mesh) {
  mesh.updateMatrixWorld(true);
  const wp = mesh.getWorldPosition(new V3()), wq = mesh.getWorldQuaternion(new Q4());
  if (mesh.parent) mesh.parent.remove(mesh);
  mesh.position.set(0, 0, 0); mesh.quaternion.identity(); mesh.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(mesh); const c = bb.getCenter(new V3()); const sz = bb.getSize(new V3());
  const g = new THREE.Group(); g.add(mesh); mesh.position.copy(c).negate();
  g.position.copy(wp).add(c.clone().applyQuaternion(wq)); g.quaternion.copy(wq);
  mesh.traverse((q) => { if (q.isMesh && q.material && q.material.visible !== false) q.castShadow = true; });
  R.scene.add(g);
  return { g, size: sz };
}
// o: { mesh, kind, m, r, pos, vel, owner, data, wrap: true|false }
export function launch(o) {
  const K = KIND[o.kind] || KIND.item;
  let g = o.mesh, size = null;
  if (o.wrap !== false) { const w = wrap(o.mesh); g = w.g; size = w.size; }
  else { if (!g.parent) R.scene.add(g); }
  const r = o.r || (size ? U.clamp(Math.max(size.x, size.y, size.z) * 0.42, 0.04, 0.4) : K.r);
  const b = { g, mesh: o.mesh, kind: o.kind, m: o.m || K.m, r, rest: o.rest !== undefined ? o.rest : K.rest, fric: K.fric, pos: (o.pos || g.position).clone(), vel: o.vel.clone(), spin: new V3(U.rand(-1, 1), U.rand(-1, 1), U.rand(-1, 1)).normalize().multiplyScalar(U.rand(3, 11) * (o.m > 3 ? 0.4 : 1)), age: 0, owner: o.owner || 'me', hits: new Set(), still: 0, data: o.data || {}, ground: false, broke: false, bounces: 0, floaty: !!o.floaty };
  if (o.pos) g.position.copy(o.pos);
  b.pos.copy(g.position);
  bodies.push(b);
  return b;
}
function removeBody(b) { const i = bodies.indexOf(b); if (i >= 0) bodies.splice(i, 1); }

const _q = new Q4(), _ax = new V3();
function stepBody(b, dt) {
  const prevY = b.pos.y;
  b.vel.y -= GRAV * (b.floaty ? 0.3 : 1) * dt;
  b.pos.addScaledVector(b.vel, dt);
  if (b.pos.y > 2.85 - b.r) { b.pos.y = 2.85 - b.r; if (b.vel.y > 0) b.vel.y *= -0.3; }
  const fy = b.pos.z < -3.65 ? -0.1 : 0;
  b.ground = false;
  if (b.pos.y - b.r <= fy) {
    const sp = -b.vel.y; b.pos.y = fy + b.r;
    if (sp > 0.5) impact(b, null, sp + Math.hypot(b.vel.x, b.vel.z) * 0.3);
    if (b.broke) return;
    b.vel.y = sp * b.rest; if (b.vel.y < 0.7) b.vel.y = 0;
    b.ground = true;
  }
  for (const c of W.colliders) {
    if (c.tag === 'door' && !c.door.locked) continue;
    if (b.data.box && c.box === b.data.box) continue;
    if (b.pos.y - b.r >= c.y1 || b.pos.y + b.r <= c.y0) continue;
    const cx = U.clamp(b.pos.x, c.minX, c.maxX), cz = U.clamp(b.pos.z, c.minZ, c.maxZ);
    const dx = b.pos.x - cx, dz = b.pos.z - cz; const d2 = dx * dx + dz * dz;
    if (d2 >= b.r * b.r) continue;
    // 위에서 떨어지면 올라앉음
    if (prevY - b.r >= c.y1 - 0.05 && b.vel.y <= 0 && c.y1 < 2.7) {
      const sp = -b.vel.y; b.pos.y = c.y1 + b.r;
      if (sp > 0.6) impact(b, c, sp);
      if (b.broke) return;
      b.vel.y = sp * b.rest; if (b.vel.y < 0.7) b.vel.y = 0; b.ground = true; continue;
    }
    let nx, nz;
    if (d2 > 1e-8) { const d = Math.sqrt(d2); nx = dx / d; nz = dz / d; b.pos.x = cx + nx * b.r; b.pos.z = cz + nz * b.r; }
    else {
      const l = b.pos.x - c.minX, rr = c.maxX - b.pos.x, f = b.pos.z - c.minZ, bk = c.maxZ - b.pos.z; const m = Math.min(l, rr, f, bk);
      nx = 0; nz = 0; if (m === l) { nx = -1; b.pos.x = c.minX - b.r; } else if (m === rr) { nx = 1; b.pos.x = c.maxX + b.r; } else if (m === f) { nz = -1; b.pos.z = c.minZ - b.r; } else { nz = 1; b.pos.z = c.maxZ + b.r; }
    }
    const vn = b.vel.x * nx + b.vel.z * nz;
    if (vn < 0) {
      impact(b, c, -vn, nx, nz);
      if (b.broke) return;
      b.vel.x -= (1 + b.rest) * vn * nx; b.vel.z -= (1 + b.rest) * vn * nz; b.vel.x *= 0.75; b.vel.z *= 0.75;
    }
  }
  b.pos.x = U.clamp(b.pos.x, -8.6, 8.6); b.pos.z = U.clamp(b.pos.z, -11, 13.85);
  if (b.ground) { const f = Math.max(0, 1 - b.fric * dt); b.vel.x *= f; b.vel.z *= f; }
}
// 뭔가에 세게 부딪힘
function impact(b, c, sp, nx, nz) {
  b.bounces++;
  const mom = sp * b.m;
  if (sp > 1.2) {
    if (b.kind === 'grab' || b.kind === 'mop' || b.kind === 'broom') sfx.clang(); else if (b.m > 1.5) sfx.thud(); else if (sp > 2.5) sfx.place();
  }
  // 깨지는 것들
  if (!b.broke && sp > 3.2) {
    const k = b.kind === 'item' ? b.data.p : b.kind === 'grab' ? b.data.rec.kind : b.kind;
    if (k === 'cup' || k === 'mug' || k === 'acryl' || k === 'plant' || k === 'keyboard') { breakBody(b, k); return; }
    if (k === 'rbox' || k === 'copies' || k === 'papers') { breakBody(b, k); return; }
  }
  // 상자가 터지면 안에 든 게 쏟아짐
  if (b.kind === 'box' && sp > 5 && !b.data.burst) burstBox(b);
  if (!c) return;
  if (c.rack && mom > 1.1) knockRack(c, U.clamp(mom / 6, 0.3, 2.5), b.pos.y, b.vel);
  if (c.tag === 'glass' && mom > 2.6) crackWindow(b.pos.x, b.pos.y);
  if (c.door && c.door.locked && mom > 2) sfx.thud();
}

// 하나씩 굴리기
const _tv = new V3();
function updateBodies(dt) {
  for (let i = bodies.length - 1; i >= 0; i--) {
    const b = bodies[i];
    b.age += dt;
    const sp0 = b.vel.length();
    const steps = Math.max(1, Math.min(8, Math.ceil(sp0 * dt / 0.07)));
    const h = dt / steps;
    for (let s = 0; s < steps && !b.broke; s++) { stepBody(b, h); if (!b.broke) contacts(b); }
    if (b.broke) { removeBody(b); continue; }
    // 돌기
    const sp = Math.hypot(b.vel.x, b.vel.z);
    if (b.ground && ROLL[b.kind === 'item' ? b.data.p : b.kind]) { _ax.set(b.vel.z, 0, -b.vel.x); if (_ax.lengthSq() > 1e-6) { _ax.normalize(); b.spin.copy(_ax).multiplyScalar(sp / Math.max(0.03, b.r)); } }
    else if (b.ground) b.spin.multiplyScalar(Math.max(0, 1 - dt * 9));
    const w = b.spin.length();
    if (w > 0.02) { _q.setFromAxisAngle(_tv.copy(b.spin).divideScalar(w), w * dt); b.g.quaternion.premultiply(_q); }
    b.g.position.copy(b.pos);
    if (b.ground && sp < 0.25 && Math.abs(b.vel.y) < 0.3) b.still += dt; else b.still = 0;
    if (b.still > 0.3 || b.age > 9) { settle(b); removeBody(b); }
  }
}
// 사람, 플레이어와 부딪힘
function contacts(b) {
  const sp = b.vel.length(); if (sp < 1.6) return;
  for (const a of N.list) {
    if (!a.root.visible || a.gone || a.carried || b.hits.has(a) || (a.bs && a.bs.mode === 'fly')) continue;
    if (b.owner === a.id && b.age < 0.5) continue;
    const sc = a.root.scale.y || 1;
    if (sc < 0.8) continue; // 꼬마는 쏙 피한다
    const lying = a.bs && a.bs.mode === 'down';
    const ax = lying ? a.pos.x - Math.sin(a.ry) * 0.8 : a.pos.x, az = lying ? a.pos.z - Math.cos(a.ry) * 0.8 : a.pos.z;
    const dx = b.pos.x - ax, dz = b.pos.z - az; const rr = (lying ? 0.55 : 0.3) + b.r;
    if (dx * dx + dz * dz > rr * rr) continue;
    const top = (lying ? 0.45 : a.sitting ? 1.4 : 1.85) * sc;
    if (b.pos.y < 0.05 || b.pos.y > top + b.r) continue;
    b.hits.add(a);
    const part = b.pos.y > top - 0.38 * sc ? 'head' : b.pos.y > 0.85 * sc ? 'body' : 'legs';
    const dir = new V3(b.vel.x, 0, b.vel.z); if (dir.lengthSq() < 1e-6) dir.set(-dx, 0, -dz); dir.normalize();
    if (HN.agent) HN.agent(a, { src: b.kind === 'person' ? 'person' : 'throw', body: b, speed: sp, impact: sp * b.m, part, dir, point: b.pos.clone(), owner: b.owner });
    if (b.kind === 'cup' && b.data.full) { a.say('앗 뜨거!!', 2, true); b.data.full = false; }
    b.vel.x *= -0.25; b.vel.z *= -0.25; b.vel.y *= 0.4;
    if (sp > 3.2 && (b.kind === 'cup' || (b.kind === 'item' && b.data.p === 'acryl') || (b.kind === 'grab' && b.data.rec.kind === 'mug'))) { breakBody(b, b.kind === 'item' ? 'acryl' : b.kind === 'grab' ? 'mug' : 'cup'); return; }
  }
  if (b.owner !== 'me' && !b.hitMe) {
    const dx = b.pos.x - P.x, dz = b.pos.z - P.z; const rr = 0.32 + b.r;
    if (dx * dx + dz * dz < rr * rr && b.pos.y < 1.85 && b.pos.y > 0.1) { b.hitMe = true; if (HN.player) HN.player({ src: 'throw', from: b.owner, impact: sp * b.m, body: b }); b.vel.x *= -0.2; b.vel.z *= -0.2; }
  }
  if (sp > 2.2) for (const t of W.targets) { if (t.cool > 0) continue; if (t.box.distanceToPoint(b.pos) < b.r) hitTarget(t, b, sp); }
}

// 멈춘 자리에 내려놓기
function settle(b) {
  const x = b.pos.x, z = b.pos.z; const y = Math.max(0, b.pos.y - b.r);
  const yy = y < 0.08 ? 0 : y;
  const kill = () => { if (b.g !== b.mesh) { b.g.remove(b.mesh); R.scene.remove(b.g); } else R.scene.remove(b.g); };
  if (b.kind === 'item') { kill(); if (H.spawnLoose) H.spawnLoose(b.data.p, x, yy, z); return; }
  if (b.kind === 'box') { const bx = b.data.box; b.g.remove(bx.mesh); R.scene.remove(b.g); if (H.placeBox) H.placeBox(bx, new V3(x, yy, z), Math.random() * 6); return; }
  if (b.kind === 'cup') { kill(); WO.spawnLitter('cup', x, yy, z); if (b.data.full) { WO.spawnSpill(x, z); } return; }
  if (b.kind === 'trash' || b.kind === 'ball') { kill(); WO.spawnLitter(b.kind === 'ball' ? 'paper' : b.data.litter, x, yy, z); return; }
  if (b.kind === 'copies') { kill(); scatterPaper(x, yy + 0.1, z, 12, null); return; }
  if (b.kind === 'mop' || b.kind === 'broom') { const tool = b.kind === 'mop' ? toolMop() : TOOL.broom; b.g.remove(b.mesh); R.scene.remove(b.g); layTool(tool, x, z); return; }
  if (b.kind === 'grab') { const rec = b.data.rec; b.g.remove(rec.mesh); R.scene.remove(b.g); R.scene.add(rec.mesh); layGrab(rec, x, yy, z, b.g.quaternion); return; }
  kill();
}

// ---------- 깨짐 ----------
const SH = { geo: null, mats: {} };
function shardMat(k) {
  if (SH.mats[k]) return SH.mats[k];
  const col = { cup: 0xf4f1ea, mug: 0xd9534f, acryl: 0xd8ccff, plant: 0xb5651d, keyboard: 0x2b2f36, glass: 0xbfe3ff, monitor: 0x1a1d22 }[k] || 0xeeeeee;
  SH.mats[k] = new THREE.MeshStandardMaterial({ color: col, roughness: 0.25, metalness: 0.1, transparent: k === 'acryl' || k === 'glass', opacity: k === 'acryl' || k === 'glass' ? 0.7 : 1 });
  return SH.mats[k];
}
function breakBody(b, k) {
  b.broke = true;
  const x = b.pos.x, z = b.pos.z, y = Math.max(0.05, b.pos.y);
  if (b.g !== b.mesh) b.g.remove(b.mesh); R.scene.remove(b.g);
  if (k === 'copies' || k === 'papers') {
    scatterPaper(x, y, z, k === 'papers' ? 16 : 14, b.vel);
    if (k === 'copies') { const t = (G.tasks || []).find((q) => q.kind === 'copy' && !q.done && !q.failed); if (t) { t.data.printed = false; UI.toast('복사물이 날아갔어요. 다시 뽑아야 해요', 'bad'); } }
    if (k === 'papers' && b.data.rec) recGone(b.data.rec);
    sfx.flutter(); return;
  }
  if (k === 'rbox') {
    scatterPaper(x, y, z, 8, b.vel, true); sfx.rip(); G.week.opened++; G.today.opened++;
    owe(COST.rbox, '랜덤박스가 터졌어요'); if (HN.riot) HN.riot(1, '랜덤박스 터뜨림', x, z); return;
  }
  sfx.smash();
  shards(k, x, Math.max(0, y - b.r), z, k === 'keyboard' ? 14 : 9);
  if (k === 'plant') { const s = WO.spawnSpill(x, z); s.mesh.material = s.mesh.material.clone(); s.mesh.material.color.setHex(0x3b2a1a); }
  if ((k === 'cup' || k === 'mug') && b.data.full) WO.spawnSpill(x, z);
  if (b.data.rec) recGone(b.data.rec);
  owe(COST[k] || 3000, { cup: '컵이 깨졌어요', mug: '머그컵이 깨졌어요', acryl: '아크릴 스탠드가 깨졌어요', plant: '화분이 깨졌어요', keyboard: '키보드 키캡이 다 튀었어요' }[k] || '깨졌어요');
  if (HN.riot) HN.riot(k === 'keyboard' || k === 'plant' ? 2 : 1, '물건 깨뜨림', x, z);
}
function owe(n, why) { if (!n) return; G.today.damage = (G.today.damage || 0) + n; G.week.damage = (G.week.damage || 0) + n; UI.toast(why + '. 물어낼 돈 ' + U.won(n), 'bad'); }
// 조각 더미 (빗자루로 쓸어야 함)
const flyers = [];
export function shards(k, x, y, z, n) {
  if (!SH.geo) SH.geo = new THREE.TetrahedronGeometry(0.028);
  const pile = { id: U.uid('sh'), kind: 'shard', x, z, meshes: [], left: 1 };
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(SH.geo, shardMat(k)); m.scale.setScalar(U.rand(0.5, 1.4)); m.position.set(x, y + 0.05, z); m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6); m.castShadow = true; R.scene.add(m);
    flyers.push({ m, v: new V3(U.rand(-2.2, 2.2), U.rand(0.8, 2.6), U.rand(-2.2, 2.2)), w: U.rand(5, 15), g: 9.8, floor: 0.012, flat: false, drag: 0.6 });
    pile.meshes.push(m);
  }
  const hb = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.14, 1.1), HIDE); hb.position.set(x, 0.07, z); hb.userData.ia = { t: 'shard', ref: pile }; R.scene.add(hb); W.ia.push(hb); pile.hit = hb;
  W.shards.push(pile);
  return pile;
}
const sheetGeo = new THREE.PlaneGeometry(0.21, 0.297);
const sheetMat = new THREE.MeshStandardMaterial({ color: 0xfbfbf6, roughness: 0.9, side: THREE.DoubleSide });
const cardMat = new THREE.MeshStandardMaterial({ color: 0xffd23f, roughness: 0.5, side: THREE.DoubleSide });
// 흩날리는 종이 (빗자루로 쓸어야 함)
export function scatterPaper(x, y, z, n, vel, cards) {
  const pile = { id: U.uid('pp'), kind: 'sheets', x, z, meshes: [], left: 1 };
  const bx = vel ? vel.x * 0.3 : 0, bz = vel ? vel.z * 0.3 : 0;
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(sheetGeo, cards ? cardMat : sheetMat); if (cards) m.scale.setScalar(0.4); m.position.set(x, y, z); m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6); m.castShadow = true; R.scene.add(m);
    flyers.push({ m, v: new V3(bx + U.rand(-1.6, 1.6), U.rand(0.6, 2.4), bz + U.rand(-1.6, 1.6)), w: U.rand(2, 6), g: 2.6, floor: 0.004 + Math.random() * 0.006, flat: true, drag: 2.2 });
    pile.meshes.push(m);
  }
  const hb = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.14, 1.8), HIDE); hb.position.set(x + bx * 0.5, 0.07, z + bz * 0.5); hb.userData.ia = { t: 'sheets', ref: pile }; R.scene.add(hb); W.ia.push(hb); pile.hit = hb;
  W.sheets.push(pile);
  return pile;
}
function updateFlyers(dt) {
  for (let i = flyers.length - 1; i >= 0; i--) {
    const f = flyers[i];
    f.v.y -= f.g * dt; f.v.multiplyScalar(Math.max(0, 1 - f.drag * dt));
    f.m.position.addScaledVector(f.v, dt);
    f.m.rotation.x += f.w * dt; f.m.rotation.z += f.w * 0.6 * dt;
    if (f.m.position.y <= f.floor) {
      f.m.position.y = f.floor;
      if (f.flat) { f.m.rotation.set(-Math.PI / 2, 0, Math.random() * 6); }
      flyers.splice(i, 1);
    }
  }
}
export function sweep(pile) {
  pile.left -= 0.34; sfx.mop();
  for (const m of pile.meshes) m.position.y = Math.max(0, m.position.y);
  const keep = Math.ceil(pile.meshes.length * Math.max(0, pile.left));
  while (pile.meshes.length > keep) { const m = pile.meshes.pop(); R.scene.remove(m); }
  if (pile.left <= 0) { removePile(pile); UI.toast('깨끗하게 쓸었어요'); ST.addXp(2); return true; }
  return false;
}
function removePile(pile) {
  for (const m of pile.meshes) R.scene.remove(m); pile.meshes = [];
  R.scene.remove(pile.hit); const i = W.ia.indexOf(pile.hit); if (i >= 0) W.ia.splice(i, 1);
  for (const L of [W.shards, W.sheets]) { const j = L.indexOf(pile); if (j >= 0) L.splice(j, 1); }
}

// ---------- 선반 와르르 ----------
const wobbling = [];
export function knockRack(c, pw, hy, vel) {
  const rk = c.rack; if (!rk) return 0;
  rk.wob = Math.min(0.07, (rk.wob || 0) + 0.025 * pw); rk.wt = 0; if (wobbling.indexOf(rk) < 0) wobbling.push(rk);
  if (rk.cool && rk.cool > performance.now()) return 0;
  rk.cool = performance.now() + 500;
  let n = Math.round(U.clamp(pw * 3.2, 1, 9)); let fell = 0;
  const list = rk.slots.filter((s) => s.n > 0 && s.p && s.zone !== 'meet').sort((a, b) => Math.abs(a.origin.y - hy) - Math.abs(b.origin.y - hy));
  for (const s of list) {
    if (n <= 0) break;
    const k = Math.min(s.n, U.ri(1, Math.min(4, n)));
    WO.slotSet(s, s.p, s.n - k); n -= k;
    for (let i = 0; i < k; i++) dropFromSlot(s, i, vel);
    fell += k;
  }
  sfx.clang(); if (fell) { setTimeout(() => sfx.thud(), 180); if (HN.riot) HN.riot(fell >= 4 ? 2 : 1, '선반이 와르르', c.minX, c.minZ); }
  return fell;
}
// 앵무새 같은 게 진열대에서 하나 떨어뜨릴 때
export function dropSlotItem(s, vel) { if (!s || s.n <= 0 || !s.p) return false; WO.slotSet(s, s.p, s.n - 1); dropFromSlot(s, 0, vel || null, 'bird'); return true; }
function dropFromSlot(s, i, vel, owner) {
  const m = productMesh(s.p);
  const pos = s.origin.clone().addScaledVector(s.right, U.rand(-s.w / 2.4, s.w / 2.4)).addScaledVector(s.fwd, s.d * 0.3); pos.y += 0.08 + i * 0.03;
  m.position.copy(pos); R.scene.add(m);
  const v = s.fwd.clone().multiplyScalar(U.rand(0.7, 2.0)).addScaledVector(s.right, U.rand(-0.8, 0.8)); v.y = U.rand(0.2, 1.4);
  if (vel) { v.x += vel.x * 0.15; v.z += vel.z * 0.15; }
  launch({ mesh: m, kind: 'item', m: PMASS[s.p] || 0.3, pos: m.position.clone(), vel: v, owner: owner || 'rack', data: { p: s.p } });
}
function updateWobble(dt) {
  for (let i = wobbling.length - 1; i >= 0; i--) {
    const rk = wobbling[i]; rk.wt += dt; rk.wob *= Math.max(0, 1 - dt * 3);
    rk.group.rotation.z = Math.sin(rk.wt * 19) * rk.wob;
    if (rk.wob < 0.001) { rk.group.rotation.z = 0; wobbling.splice(i, 1); }
  }
}
// 상자가 터짐
function burstBox(b) {
  const bx = b.data.box; b.data.burst = true;
  if (bx.parcel) {
    const keys = Object.keys(bx.items || {}).filter((k) => bx.items[k] > 0); let k = 0;
    for (const p of keys) while (bx.items[p] > 0 && k < 4) { bx.items[p]--; k++; spitItem(p, b); }
    for (const p of keys) if (!bx.items[p]) delete bx.items[p];
    if (k) { WO.buildBoxMesh(bx); sfx.rip(); }
    return;
  }
  if (!bx.p || bx.n <= 0) return;
  const k = Math.min(bx.n, U.ri(2, 4)); bx.n -= k; bx.open = true; WO.buildBoxMesh(bx);
  for (let i = 0; i < k; i++) spitItem(bx.p, b);
  sfx.rip(); UI.toast('상자가 터져서 안에 든 게 쏟아졌어요');
}
function spitItem(p, b) {
  const m = productMesh(p); m.position.copy(b.pos); m.position.y += 0.15; R.scene.add(m);
  const v = new V3(b.vel.x * 0.5 + U.rand(-1.5, 1.5), U.rand(1.2, 2.8), b.vel.z * 0.5 + U.rand(-1.5, 1.5));
  launch({ mesh: m, kind: 'item', m: PMASS[p] || 0.3, pos: m.position.clone(), vel: v, owner: b.owner, data: { p } });
}

// ---------- 맞으면 반응하는 물건들 ----------
function crackTex(dark) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  if (dark) { g.fillStyle = '#07080a'; g.fillRect(0, 0, 256, 256); }
  g.strokeStyle = dark ? 'rgba(200,210,230,0.75)' : 'rgba(255,255,255,0.85)'; g.lineWidth = 2;
  const cx = 128 + U.rand(-30, 30), cy = 128 + U.rand(-30, 30);
  for (let i = 0; i < 13; i++) { let x = cx, y = cy; const a0 = i / 13 * Math.PI * 2 + U.rand(-0.2, 0.2); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) { const a = a0 + U.rand(-0.35, 0.35); x += Math.cos(a) * U.rand(14, 32); y += Math.sin(a) * U.rand(14, 32); g.lineTo(x, y); } g.stroke(); }
  for (let r = 18; r < 90; r += U.rand(16, 30)) { g.beginPath(); for (let a = 0; a < 6.3; a += 0.5) { const rr = r + U.rand(-5, 5); const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr; if (a === 0) g.moveTo(px, py); else g.lineTo(px, py); } g.closePath(); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const decals = [];
function decal(w, h, x, y, z, ry, dark) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: crackTex(dark), transparent: !dark, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.position.set(x, y, z); m.rotation.y = ry || 0; R.scene.add(m); decals.push(m); return m;
}
function crackWindow(x, y) {
  if (decals.filter((d) => d.userData.win).length >= 4) return;
  if (decals.some((d) => d.userData.win && Math.abs(d.position.x - x) < 0.7)) return;
  const d = decal(0.9, 0.9, x, U.clamp(y, 1.0, 2.2), 0.09, 0, false); d.userData.win = true;
  sfx.smash(); owe(COST.window, '유리창에 금이 갔어요');
  if (HN.riot) HN.riot(5, '유리창 깨짐', x, 0.5);
  if (HN.broke) HN.broke('window', null, x, 0.5);
}
function addTarget(kind, obj, o) {
  if (!obj) return;
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj).expandByScalar(0.02);
  W.targets.push(Object.assign({ kind, obj, box, broken: false, cool: 0 }, o || {}));
}
function hitTarget(t, b, sp) {
  const mom = sp * b.m; t.cool = 1.2;
  if (mom < 0.5) return;
  const c = t.box.getCenter(new V3()), s = t.box.getSize(new V3());
  if (t.kind === 'monitor' && !t.broken) {
    t.broken = true; sfx.crack(); setTimeout(() => sfx.smash(), 60);
    t.decal = decal(s.x * 0.86, s.y * 0.5, c.x, t.box.min.y + s.y * 0.66, t.box.max.z + 0.004, 0, true);
    owe(COST.monitor, (t.owner === 'me' ? '내 모니터' : '모니터') + ' 화면이 나갔어요');
    if (HN.riot) HN.riot(4, '모니터 박살', c.x, c.z); if (HN.broke) HN.broke('monitor', t.owner, c.x, c.z);
  } else if (t.kind === 'tv' && !t.broken) {
    t.broken = true; sfx.smash(); t.decal = decal(1.3, 0.78, 3.0, 1.38, 13.69, Math.PI, true); owe(COST.tv, '회의실 TV가 깨졌어요');
    if (HN.riot) HN.riot(5, 'TV 박살', c.x, c.z); if (HN.broke) HN.broke('tv', null, c.x, c.z);
  } else if (t.kind === 'copier') {
    sfx.clang(); sfx.copier();
    const tr = W.spots.copyTray || c; scatterPaper(tr.x + 0.3, (tr.y || 1.1) + 0.1, tr.z, 18, new V3(4, 0, 0));
    G.copier.paper = Math.max(0, G.copier.paper - 60); UI.toast('복사기가 종이를 와르르 토했어요');
    if (HN.riot) HN.riot(2, '복사기 폭주', c.x, c.z); if (HN.broke) HN.broke('copier', null, c.x, c.z);
  } else if (t.kind === 'vending') {
    sfx.clang(); t.shake = 0.5; setTimeout(() => { sfx.thud(); WO.spawnLitter('can', 6.9, 0, 5.0 + U.rand(-0.3, 0.3)); UI.toast('자판기가 캔을 하나 뱉었어요. 공짜다'); }, 300);
    if (HN.riot) HN.riot(1, '자판기 침', c.x, c.z);
  } else if (t.kind === 'cooler') {
    sfx.clang(); const sp2 = WO.spawnSpill(c.x + 0.6, c.z); sp2.mesh.material = sp2.mesh.material.clone(); sp2.mesh.material.color.setHex(0x9fd0ff); sp2.mesh.material.opacity = 0.5;
    UI.toast('정수기 물이 쏟아졌어요. 대걸레로 닦아야 해요');
    if (HN.riot) HN.riot(1, '정수기 엎음', c.x, c.z);
  } else if (t.kind === 'coffee' && !t.broken) {
    t.broken = true; sfx.clang(); const sp2 = WO.spawnSpill(c.x - 0.5, c.z); if (sp2) sp2.mesh.position.y = 0.006;
    owe(COST.coffee, '커피 기계가 찌그러졌어요');
    if (HN.riot) HN.riot(2, '커피 기계 망가짐', c.x, c.z);
  } else if (t.kind === 'cctv' && !t.broken) {
    t.broken = true; sfx.smash(); if (W.cctv) { W.cctv.dead = true; W.cctv.live = false; if (W.cctv.led) W.cctv.led.material.color.setHex(0x111111); }
    G.flags.cctvDead = true; owe(COST.cctv, 'CCTV가 꺼졌어요');
    if (HN.riot) HN.riot(4, 'CCTV 박살', c.x, c.z); if (HN.broke) HN.broke('cctv', null, c.x, c.z);
  }
}
function updateTargets(dt) {
  for (const t of W.targets) {
    if (t.cool > 0) t.cool -= dt;
    if (t.shake > 0) { t.shake -= dt; t.obj.rotation.z = Math.sin(t.shake * 60) * 0.03 * t.shake; if (t.shake <= 0) t.obj.rotation.z = 0; }
  }
}

// ---------- 무료 모델 소품 (assets/kit/*.glb, 출처는 CREDITS.txt 8번) ----------
// 파일마다 따로 받아 둔다. 아직 안 왔으면 코드 도형을 먼저 쓰고, 오면 kitSkin이 모델로 바꾼다
const KIT = {}, KIT_WAIT = {};
{
  const gl = new GLTFLoader();
  for (const n of ['broom', 'stapler', 'phone', 'cap', 'nightcap', 'glove', 'parrot', 'selfie']) {
    gl.load('assets/kit/' + n + '.glb', (g) => {
      KIT[n] = g.scene;
      const w = KIT_WAIT[n]; delete KIT_WAIT[n];
      for (const f of w || []) { try { f(); } catch (e) { console.warn('kit', n, e); } }
    }, undefined, (e) => console.warn('kit ' + n, e));
  }
}
export function kitReady(n) { return !!KIT[n]; }
// 모델 하나를 크기, 방향, 색을 맞춰 새 그룹으로 돌려준다(없으면 null)
// o: { h | w | d | len: 높이, x폭, z깊이, 가장 긴 변 중 하나로 크기 맞춤, rot: [x, y, z] 또는 basis: [모델 x, y, z 축이 갈 방향],
//      at: 'bottom'(밑이 0) | 'top'(위가 0) | 'center', keep: true(가로 가운데 맞춤 없이 모델 원점 그대로),
//      tint: 모든 재질 색, recolor: { 재질 이름: 색 }, dark: [재질 이름] (tint를 조금 어둡게), mirror: true(x 뒤집기), off: [x, y, z] }
const _kb = new THREE.Box3(), _kv = new V3();
export function kitMesh(n, o) {
  const src = KIT[n]; if (!src) return null;
  o = o || {};
  const inner = src.clone(true);
  if (o.rot) inner.rotation.set(o.rot[0] || 0, o.rot[1] || 0, o.rot[2] || 0);
  if (o.basis) inner.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new V3().fromArray(o.basis[0]), new V3().fromArray(o.basis[1]), new V3().fromArray(o.basis[2])));
  if (o.tint !== undefined || o.recolor) {
    inner.traverse((q) => {
      if (!q.isMesh) return;
      q.material = q.material.clone();
      const nm = q.material.name || '';
      let col = o.recolor && o.recolor[nm] !== undefined ? o.recolor[nm] : o.tint;
      if (col === undefined || col === null) return;
      q.material.color.setHex(col);
      if (o.dark && o.dark.indexOf(nm) >= 0) q.material.color.multiplyScalar(0.72);
    });
  }
  const wrap = new THREE.Group(); wrap.add(inner);
  inner.updateMatrixWorld(true); _kb.setFromObject(inner); _kb.getSize(_kv);
  const k = o.h ? o.h / _kv.y : o.w ? o.w / _kv.x : o.d ? o.d / _kv.z : o.len ? o.len / Math.max(_kv.x, _kv.y, _kv.z) : 1;
  inner.scale.multiplyScalar(k); if (o.mirror) inner.scale.x *= -1;
  inner.updateMatrixWorld(true); _kb.setFromObject(inner); _kb.getCenter(_kv);
  inner.position.set(o.keep ? 0 : -_kv.x, o.at === 'top' ? -_kb.max.y : o.at === 'center' ? -_kv.y : -_kb.min.y, o.keep ? 0 : -_kv.z);
  if (o.off) inner.position.add(new V3(o.off[0] || 0, o.off[1] || 0, o.off[2] || 0));
  wrap.traverse((q) => { if (q.isMesh) { q.castShadow = true; if (o.mirror) q.material.side = THREE.DoubleSide; } });
  return wrap;
}
// grp 안의 코드 도형(userData.code)을 모델로 바꾼다. 모델이 아직이면 받은 뒤에 바꾼다
export function kitSkin(grp, n, o, after) {
  const put = () => {
    if (!grp) return; const m = kitMesh(n, o); if (!m) return;
    for (const c of grp.children.slice()) if (c.userData.code) grp.remove(c);
    m.userData.kit = n; grp.add(m);
    if (after) after(m);
  };
  if (KIT[n]) put(); else (KIT_WAIT[n] = KIT_WAIT[n] || []).push(put);
}
const codeTag = (...ms) => { for (const m of ms) m.userData.code = true; };

// ---------- 집을 수 있는 가구와 도구 ----------
const TOOL = { broom: null };
function toolMop() {
  if (!TOOL.mop && W.mop) { const hit = W.ia.find((m) => m.userData.ia && m.userData.ia.t === 'mopTool'); TOOL.mop = { mesh: W.mop, hit, home: W.mop.position.clone(), hy: hit ? hit.position.y : 0.6 }; }
  return TOOL.mop;
}
function layTool(tool, x, z) {
  if (!tool) return;
  const lie = tool === TOOL.broom;
  R.scene.add(tool.mesh); tool.mesh.position.set(x, lie ? 0.05 : 0, z); tool.mesh.rotation.set(0, Math.random() * 6, lie ? Math.PI / 2 - 0.05 : 0);
  tool.mesh.traverse((q) => { if (q.isMesh) q.castShadow = true; });
  if (tool.hit) tool.hit.position.set(x, 0.12, z);
  tool.away = true;
}
export function toolHome(which) {
  const tool = which === 'mop' ? toolMop() : TOOL.broom; if (!tool) return;
  if (tool.mesh.parent !== R.scene) { if (tool.mesh.parent) tool.mesh.parent.remove(tool.mesh); R.scene.add(tool.mesh); }
  tool.mesh.position.copy(tool.home); tool.mesh.rotation.set(0, 0, which === 'broom' ? 0.12 : 0);
  if (tool.hit) tool.hit.position.set(tool.home.x, tool.hy, tool.home.z);
  tool.away = false;
}
export function broomMesh() { return TOOL.broom ? TOOL.broom.mesh : null; }
function makeBroom() {
  const g = new THREE.Group();
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1.15, 8), new THREE.MeshStandardMaterial({ color: 0x8a5a2b, roughness: 0.7 })); stick.position.y = 0.72; g.add(stick);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.16, 0.07), new THREE.MeshStandardMaterial({ color: 0xd9b45a, roughness: 0.95 })); head.position.y = 0.08; g.add(head);
  const band = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.04, 0.075), new THREE.MeshStandardMaterial({ color: 0xc0392b, roughness: 0.6 })); band.position.y = 0.16; g.add(band);
  codeTag(stick, head, band); kitSkin(g, 'broom', { h: 1.3, at: 'bottom' });
  g.traverse((q) => { if (q.isMesh) q.castShadow = true; });
  g.position.set(1.0, 0, 13.55); g.rotation.z = 0.12; R.scene.add(g);
  const hb = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.3, 0.35), HIDE); hb.position.set(1.0, 0.65, 13.55); hb.userData.ia = { t: 'broomTool' }; R.scene.add(hb); W.ia.push(hb);
  TOOL.broom = { mesh: g, hit: hb, home: g.position.clone(), hy: 0.65 };
}
function makeStapler(x, y, z, ry) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.022, 0.045), new THREE.MeshStandardMaterial({ color: 0x2b2f36, roughness: 0.5, metalness: 0.3 })); base.position.y = 0.011; g.add(base);
  const top = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.026, 0.04), new THREE.MeshStandardMaterial({ color: 0xc92a2a, roughness: 0.4 })); top.position.set(0.004, 0.036, 0); top.rotation.z = 0.06; g.add(top);
  codeTag(base, top); kitSkin(g, 'stapler', { w: 0.15, rot: [0, Math.PI / 2, 0], at: 'bottom' });
  g.traverse((q) => { if (q.isMesh) q.castShadow = true; });
  g.position.set(x, y, z); g.rotation.y = ry || 0; R.scene.add(g);
  return g;
}
function registerGrab(kind, grp, owner) {
  const rec = { id: U.uid('g'), kind, mesh: grp, owner: owner || null, home: { p: grp.position.clone(), q: grp.quaternion.clone() }, tipped: false, held: false, gone: false, hit: null };
  const p0 = grp.position.clone(), q0 = grp.quaternion.clone();
  grp.position.set(0, 0, 0); grp.quaternion.identity(); grp.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(grp); grp.position.copy(p0); grp.quaternion.copy(q0); grp.updateMatrixWorld(true);
  const s = bb.getSize(new V3()), c = bb.getCenter(new V3());
  const hb = new THREE.Mesh(new THREE.BoxGeometry(s.x + 0.04, s.y + 0.04, s.z + 0.04), HIDE); hb.position.copy(c);
  hb.userData.ia = { t: 'grab', ref: rec }; grp.add(hb); W.ia.push(hb); rec.hit = hb; rec.size = s; rec.bottom = bb.min.y;
  W.grabs.push(rec);
  return rec;
}
const GRAB_HOLD = { chair: [0.05, -1.08, -0.95], stool: [0.05, -0.85, -0.85], keyboard: [0.1, -0.32, -0.55], stapler: [0.2, -0.28, -0.45], papers: [0.18, -0.32, -0.5], plant: [0.2, -0.38, -0.55], mug: [0.22, -0.28, -0.45] };
export function grabHoldPos(kind) { return GRAB_HOLD[kind] || GRAB_HOLD.keyboard; }
export function grabPick(rec) {
  if (rec.gone) return false;
  rec.held = true; rec.tipped = false;
  if (rec.mesh.parent) rec.mesh.parent.remove(rec.mesh);
  R.camera.add(rec.mesh); const p = grabHoldPos(rec.kind);
  rec.mesh.position.set(p[0], p[1], p[2]); rec.mesh.quaternion.identity(); rec.mesh.rotation.set(0, rec.kind === 'chair' || rec.kind === 'stool' ? Math.PI : -0.3, 0);
  rec.mesh.traverse((q) => { if (q.isMesh) q.castShadow = false; });
  handAnim('grab'); return true;
}
// 내려놓기: pt 자리에 똑바로
export function grabPut(rec, pt) {
  rec.held = false; if (rec.mesh.parent) rec.mesh.parent.remove(rec.mesh); R.scene.add(rec.mesh);
  rec.mesh.quaternion.identity(); rec.mesh.rotation.set(0, P.yaw + (rec.kind === 'chair' ? 0 : Math.PI), 0);
  rec.mesh.position.set(pt.x, pt.y, pt.z); rec.tipped = false;
  rec.mesh.traverse((q) => { if (q.isMesh && q.material && q.material.visible !== false) q.castShadow = true; });
}
function layGrab(rec, x, y, z, q) {
  rec.held = false; rec.mesh.quaternion.copy(q || new Q4());
  const big = rec.kind === 'chair' || rec.kind === 'stool';
  if (big) { rec.mesh.rotation.set(0, Math.random() * 6, Math.random() < 0.6 ? Math.PI / 2 : 0); rec.tipped = rec.mesh.rotation.z !== 0; }
  else rec.mesh.rotation.set(0, Math.random() * 6, 0);
  rec.mesh.position.set(x, y, z); rec.mesh.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(rec.mesh); rec.mesh.position.y += (y - bb.min.y);
  rec.mesh.traverse((qq) => { if (qq.isMesh && qq.material && qq.material.visible !== false) qq.castShadow = true; });
}
function recGone(rec) { rec.gone = true; const i = W.ia.indexOf(rec.hit); if (i >= 0) W.ia.splice(i, 1); }
function grabsHome() {
  for (const rec of W.grabs) {
    if (rec.held) continue;
    if (rec.hit && W.ia.indexOf(rec.hit) < 0) W.ia.push(rec.hit);
    if (rec.mesh.parent !== R.scene) { if (rec.mesh.parent) rec.mesh.parent.remove(rec.mesh); R.scene.add(rec.mesh); }
    rec.mesh.position.copy(rec.home.p); rec.mesh.quaternion.copy(rec.home.q); rec.tipped = false; rec.gone = false; rec.mesh.visible = true;
  }
}
export function grabHome(rec) {
  if (rec.held || rec.gone) return;
  if (rec.mesh.parent !== R.scene) { if (rec.mesh.parent) rec.mesh.parent.remove(rec.mesh); R.scene.add(rec.mesh); }
  rec.mesh.position.copy(rec.home.p); rec.mesh.quaternion.copy(rec.home.q); rec.tipped = false;
}
export function grabAway(rec) { return rec.mesh.position.distanceTo(rec.home.p) > 0.6 || rec.held || rec.gone; }

// ---------- 몸에만 하얀 번쩍임, 머리 위 별, 느낌표, 폰 ----------
const flashes = [];
function ownMats(a) {
  if (a._ownMats) return; a._ownMats = true;
  a.root.traverse((m) => { if (m.isMesh) m.material = Array.isArray(m.material) ? m.material.map((x) => x.clone()) : m.material.clone(); });
}
export function flash(a, dur) {
  ownMats(a);
  a.root.traverse((m) => { if (!m.isMesh) return; for (const mm of (Array.isArray(m.material) ? m.material : [m.material])) if (mm.emissive) { mm.emissive.setRGB(1, 1, 1); mm.emissiveIntensity = 0.9; } });
  const f = flashes.find((x) => x.a === a); if (f) f.t = dur || 0.09; else flashes.push({ a, t: dur || 0.09 });
}
function updateFlashes(dt) {
  for (let i = flashes.length - 1; i >= 0; i--) {
    const f = flashes[i]; f.t -= dt;
    if (f.t <= 0) { f.a.root.traverse((m) => { if (!m.isMesh) return; for (const mm of (Array.isArray(m.material) ? m.material : [m.material])) if (mm.emissive) { mm.emissive.setRGB(0, 0, 0); mm.emissiveIntensity = 1; } }); flashes.splice(i, 1); }
  }
}
let starTex = null, markTex = null;
function spriteTex(draw) { const c = document.createElement('canvas'); c.width = c.height = 64; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
function star(g) { g.fillStyle = '#ffd23f'; g.strokeStyle = '#7a5200'; g.lineWidth = 3; g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 12 : 28; const a = i / 10 * Math.PI * 2 - Math.PI / 2; g.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); } g.closePath(); g.fill(); g.stroke(); }
const deco = [];
export function stars(a, dur) {
  if (!starTex) starTex = spriteTex(star);
  let d = deco.find((x) => x.a === a && x.kind === 'stars');
  if (!d) {
    const g = new THREE.Group();
    for (let i = 0; i < 3; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTex, depthTest: false, transparent: true })); s.scale.setScalar(0.13); s.renderOrder = 997; g.add(s); }
    R.scene.add(g); d = { a, kind: 'stars', g, t: 0 }; deco.push(d);
  }
  d.t = dur || 2.2;
}
export function mark(a, on) {
  let d = deco.find((x) => x.a === a && x.kind === 'mark');
  if (!on) { if (d) d.t = 0; return; }
  if (!markTex) markTex = spriteTex((g) => { g.fillStyle = '#e03131'; g.beginPath(); g.arc(32, 32, 28, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = '900 46px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('!', 32, 35); });
  if (!d) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: markTex, depthTest: false, transparent: true })); s.scale.setScalar(0.28); s.renderOrder = 997; R.scene.add(s); d = { a, kind: 'mark', g: s, t: 0 }; deco.push(d); }
  d.t = 99;
}
function updateDeco(dt) {
  for (let i = deco.length - 1; i >= 0; i--) {
    const d = deco[i]; d.t -= dt;
    if (d.t <= 0 || d.a.gone || !d.a.root.visible) { R.scene.remove(d.g); deco.splice(i, 1); continue; }
    const a = d.a; const sc = a.root.scale.y || 1;
    const down = a.bs && (a.bs.mode === 'down' || a.bs.mode === 'butt');
    const hx = a.root.position.x, hz = a.root.position.z;
    let hy = a.bs && a.bs.mode === 'butt' ? 1.05 : down ? 0.55 : (a.sitting ? 1.45 : 1.98) * sc;
    if (a.bs && a.bs.mode === 'down') { const f = a.bs.fallDir || 0; d.g.position.set(hx - Math.sin(a.ry) * 1.2 * sc, hy, hz - Math.cos(a.ry) * 1.2 * sc); void f; }
    else d.g.position.set(hx, hy + (d.kind === 'mark' ? 0.2 : 0.05), hz);
    if (d.kind === 'stars') { const t = performance.now() / 1000; d.g.children.forEach((s, k) => { const ang = t * 5 + k * 2.09; s.position.set(Math.cos(ang) * 0.2, Math.sin(t * 7 + k) * 0.03, Math.sin(ang) * 0.2); }); }
    else d.g.scale.setScalar(0.28 + Math.sin(performance.now() / 90) * 0.03);
  }
}
// 뼈에 소품 붙이기: 지금 자세 기준으로 캐릭터 앞(off.z), 오른쪽(off.x), 위(off.y)
const _m1 = new THREE.Matrix4(), _m2 = new THREE.Matrix4();
export function attach(a, boneName, mesh, off, rot) {
  a.root.updateMatrixWorld(true);
  const bone = a.root.getObjectByName(boneName) || a.root;
  const bp = bone.getWorldPosition(new V3());
  const yq = new Q4().setFromAxisAngle(new V3(0, 1, 0), a.root.rotation.y);
  const o = new V3(off ? -(off[0] || 0) : 0, off ? off[1] || 0 : 0, off ? off[2] || 0 : 0).applyQuaternion(yq);
  const wq = yq.clone(); if (rot) wq.multiply(new Q4().setFromEuler(new THREE.Euler(rot[0] || 0, rot[1] || 0, rot[2] || 0)));
  _m1.compose(bp.add(o), wq, new V3(1, 1, 1));
  _m2.copy(bone.matrixWorld).invert().multiply(_m1);
  _m2.decompose(mesh.position, mesh.quaternion, mesh.scale);
  bone.add(mesh);
  mesh.traverse((q) => { if (q.isMesh) { q.castShadow = true; q.frustumCulled = false; } });
  return mesh;
}
export function phoneMesh() {
  const k = kitMesh('phone', { h: 0.15, at: 'center' }); if (k) return k;
  return new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.15, 0.012), new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.3, metalness: 0.5 }));
}
// 손에 폰 들기 (촬영)
export function phone(a, on) {
  if (on) { if (a._phone) return; a._phone = attach(a, 'WristR', phoneMesh(), [0.02, 0.0, 0.08], [0.2, 0, 0]); }
  else if (a._phone) { if (a._phone.parent) a._phone.parent.remove(a._phone); a._phone = null; }
}

// ---------- 맞는 순간 멈칫, 카메라 아주 살짝 ----------
let stopT = 0;
const kick = new V3();
export function hitstop(ms) { stopT = Math.max(stopT, ms / 1000); }
export function worldDt(dt) { if (stopT > 0) { stopT -= dt; return 0; } return dt; }
export function camKick(x, y, z, amt) {
  const c = R.camera.position; const d = new V3(x - c.x, y - c.y, z - c.z); if (d.lengthSq() < 1e-6) return;
  d.normalize().multiplyScalar(amt || 0.022); kick.add(d); if (kick.length() > 0.04) kick.setLength(0.04);
}
export function applyCam(cam, dt) { kick.multiplyScalar(Math.max(0, 1 - dt * 16)); if (kick.lengthSq() > 1e-8) cam.position.add(kick); }

// ---------- 던지기 입력 ----------
export function throwPress() {
  if (CHG.on) return;
  if (!P.held) {
    handAnim('air'); sfx.swing(false);
    UI.toast('손이 비었어요. 뭐든 집어서 던져 봐요'); UI.crossPulse();
    return;
  }
  if (P.held.k === 'person') { chargeStart('throw'); return; }
  if (!heldInfo(P.held)) return; // 못 던지는 것(책상 꾸밀 것 등)은 힘 막대도 안 띄움
  chargeStart('throw'); sfx.swing(false); UI.crossPulse();
}
export function throwRelease() {
  if (!CHG.on || CHG.kind !== 'throw') return;
  const pw = Math.max(0.15, CHG.k); chargeStop();
  doThrow(pw);
}
export function throwCancel() { if (CHG.on) chargeStop(); }
function doThrow(pw) {
  const h = P.held; if (!h) return;
  if (h.k === 'person') { if (H.throwPerson) H.throwPerson(pw); handAnim('throw'); return; }
  const inf = heldInfo(h); if (!inf) return;
  const L = launchVec(inf.m, pw);
  const data = {};
  if (h.k === 'box') { data.box = h.box; if (W.deskParcel === h.box) W.deskParcel = null; }
  if (h.k === 'item') data.p = h.p;
  if (h.k === 'cup') data.full = !!h.full;
  if (h.k === 'trash') data.litter = h.kind;
  if (h.k === 'grab') { data.rec = h.rec; h.rec.held = false; }
  launch({ mesh: inf.mesh, kind: inf.kind === 'grab' ? 'grab' : inf.kind, m: inf.m, r: inf.r, pos: L.pos, vel: L.vel, owner: 'me', data });
  bus.emit('playerThrew', L.pos, L.vel);
  if (H.clearHeld) H.clearHeld();
  handAnim('throw'); sfx.swing(pw > 0.6);
  if (pw > 0.75 && Math.random() < 0.5) UI.say('나', U.pick(LINES.me.throw), 1.4);
  PT('event', { type: 'throw', kind: inf.kind, power: Math.round(pw * 100) / 100 });
}
// 사람이 던질 때 (김 대리 장난, 맞던지기)
export function npcThrow(a, mesh, kind, tx, ty, tz, o) {
  o = o || {};
  const from = new V3(a.pos.x, 1.5 * (a.root.scale.y || 1), a.pos.z);
  const d = new V3(tx - from.x, 0, tz - from.z); const dist = Math.max(0.5, d.length()); d.normalize();
  const T = U.clamp(dist / (o.speed || 9), 0.25, 0.9);
  const vy = ((ty - from.y) + 0.5 * GRAV * T * T) / T;
  const vel = d.multiplyScalar(dist / T); vel.y = vy;
  from.addScaledVector(new V3(vel.x, 0, vel.z).normalize(), 0.45);
  mesh.position.copy(from); R.scene.add(mesh);
  return launch({ mesh, kind, m: o.m, pos: from, vel, owner: a.id, data: o.data || {} });
}
export function paperBall() { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.055, 0), new THREE.MeshStandardMaterial({ color: 0xf4f4ee, roughness: 0.95, flatShading: true })); m.castShadow = true; return m; }

// ---------- 시작, 하루 정리, 매 프레임 ----------
export function initWorld() {
  makeHand(); traj.make(); makeBroom(); toolMop();
  W.grabs.length = 0; W.targets.length = 0;
  for (const gp of W.grabProps) registerGrab(gp.kind, gp.grp, gp.owner);
  for (const d of W.desks) { if (d.owner === 'newbie') continue; registerGrab('stapler', makeStapler(d.x - 0.36, 0.75, d.z + 0.02, 0.3), d.owner); }
  registerGrab('stapler', makeStapler(-3.4, 1.0, 2.3, -0.4), 'desk');
  for (const d of W.desks) addTarget('monitor', d.screen, { owner: d.owner });
  addTarget('copier', W.copier); addTarget('tv', W.tv); addTarget('coffee', W.coffee); addTarget('vending', W.vending); addTarget('cooler', W.cooler);
  if (W.cctv) addTarget('cctv', W.cctv.mesh);
  bus.on('slot', () => {});
}
// 새로 생긴 책상(신입) 반영
export function refreshTargets() {
  for (const d of W.desks) if (d.screen && !W.targets.some((t) => t.obj === d.screen)) addTarget('monitor', d.screen, { owner: d.owner });
}
export function dayReset() {
  chargeStop(); HAND.anim = null;
  for (const b of bodies.slice()) { settle(b); removeBody(b); }
  for (const f of flyers.splice(0)) f.m.position.y = f.floor;
  for (const p of W.shards.slice()) removePile(p);
  for (const p of W.sheets.slice()) removePile(p);
  grabsHome(); toolHome('mop'); toolHome('broom');
  for (const d of decals.splice(0)) R.scene.remove(d);
  for (const t of W.targets) { t.broken = false; t.decal = null; }
  if (W.cctv) { W.cctv.dead = false; } G.flags.cctvDead = false;
  for (const d of deco.splice(0)) R.scene.remove(d.g);
  refreshTargets();
}
let messAcc = 0;
export function update(dt) {
  updateCharge(dt); HAND.wdt = dt;   // 손은 main.js가 든 물건 자리를 잡은 뒤 handsUpdate()로 움직임
  if (dt > 0) { updateBodies(dt); updateFlyers(dt); updateWobble(dt); updateTargets(dt); updateFlashes(dt); }
  updateDeco(dt);
  messAcc += dt;
  if (messAcc > 0.5) {
    messAcc = 0;
    const inHall = (o) => o.mesh && o.mesh.position.z < 10;
    const tipped = W.grabs.filter((g) => g.tipped).length;
    const lit = W.litter.filter(inHall).length, loose = W.loose.filter(inHall).length;
    W.messInfo = { shards: W.shards.length, sheets: W.sheets.length, spills: W.spills.length, tipped, litter: lit, loose };
    W.mess = W.shards.length * 2 + W.sheets.length * 1.5 + W.spills.length * 2 + tipped + lit * 0.5 + loose * 0.4;
  }
}
