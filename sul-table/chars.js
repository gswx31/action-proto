/*
 술상 캐릭터 모듈: 무료 3D 재료(100Avatars, CC0, assets/CREDITS.txt)를 뼈로 움직여요.

 쓰는 법
   import { loadChars, makeChar, makeHands, CHARS } from './chars.js';
   try { await loadChars(); } catch (e) { 지금의 도형 캐릭터로 }   // 하나라도 못 받으면 예외
   const c = makeChar('너구리');        // 게임의 animal 키('너구리','고양이','곰','수탉','여우') 또는 번호 0~4
   scene.add(c.object3D);               // object3D = 지금의 R.root 자리: 원점은 의자 가운데 바닥, +z가 탁자 쪽
   c.play('clap', { n: 2 });             // 누르는 순간 바로 시작. { dur, n, target, targets, angry, hold }
   c.lookAt(target);                     // Vector3(월드) | Object3D | () => Vector3 | null(두리번)
   c.setDrunk(0.6); c.talk(0.5); c.laugh(1);
   c.update(dt);                         // 매 프레임, 자리(object3D 위치와 방향)를 정한 다음에
   c.headW, c.topW, c.chestW             // 말풍선과 머리 위 표시용 월드 위치(update가 채워요)
   c.onHit = (kind, k) => {}             // 'clap' 'slam' 'shot' 'gulp' 순간(소리 맞추기용)
   const me = makeHands('나');           // 1인칭 두 팔. 온라인이면 makeHands('여우')처럼 내 동물 키
   me.object3D를 내 R.root처럼 두고 me.setEye(CAM.eyeL); me.play(...); me.update(dt)
 몸짓: idle, turnTo, fingers(n), clap(n), point, gun, duck, drink, flip, laughSlam, headClutch,
       faceDown, armsUp, slump, hit(target: 손바닥으로 탁, onHit 'hit'), flinch(멈칫)
 게임 이름도 그대로 받아요: count, slap, slapAngry, holdHead, arms, cheer, out, shoot, aim, tease,
       toast, think, tense, smirk, glasses, oops, watch, chant, chant369, clapSmall
*/
import * as THREE from 'three';
import { GLTFLoader } from './assets/vendor/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from './assets/vendor/utils/SkeletonUtils.js';

// ---------------------------------------------------------------------
// 캐릭터 목록: key = 지금 게임의 animal 키, species = 새 모습의 동물 이름(화면 글자를 바꿀 때)
// ---------------------------------------------------------------------
export const CHARS = [
  { key: '너구리', who: '김 부장', species: '돼지', file: 'pig.glb', model: 'Lord Piggington', tag: '#3d5f8c', size: 1.06, props: { tie: 0xb8282a } },
  { key: '고양이', who: '민지', species: '고양이', file: 'cat.glb', model: 'Two-Tails', tag: '#d8607e', size: 1.0, props: {} },
  { key: '곰', who: '수학과 형', species: '곰', file: 'bear.glb', model: 'Teddy', tag: '#8a5a2e', size: 1.12, props: { glasses: 0x141414 } },
  { key: '수탉', who: '왕 씨', species: '개', file: 'dog.glb', model: 'Kiba', tag: '#2a2622', size: 1.0, props: { chain: 0xe8b838 } },
  { key: '여우', who: '친구', species: '여우', file: 'fox.glb', model: 'Megan The Fox', tag: '#3e8c84', size: 1.0, props: {} },
];
export const HANDS = { key: '나', file: 'hands.glb', model: 'Eugenia (팔만)' };

// 게임 자리 숫자 (index.html과 같게)
const SEAT_Y = 0.42;       // 의자 윗면
const EYE_Y = 1.28;        // 앉았을 때 눈 높이
const TABLE_Y = 0.72;      // 탁자 윗면
const BOT_TABLE_Z = 0.38;  // 봇 자리에서 탁자 가장자리까지 (자리 반지름 1.0 - 탁자 0.62)
const ME_TABLE_Z = 0.58;   // 내 자리(반지름 1.2)에서 탁자 가장자리까지
const PI = Math.PI;

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
const easeOut = (t) => 1 - (1 - t) * (1 - t) * (1 - t);
const easeBack = (t) => { const c = 1.9; const u = t - 1; return 1 + (c + 1) * u * u * u + c * u * u; };
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const rnd = (a, b) => a + Math.random() * (b - a);
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const norm = (n) => String(n || '').replace(/^mixamorig:?/i, '');
const ASSET = (f) => new URL('./assets/' + f, import.meta.url).href;

// 손가락 굽힘 [검지, 중지, 약지, 새끼, 엄지] (게임의 POSE와 같은 뜻)
const POSE = {
  rest: [0.28, 0.32, 0.36, 0.42, 0.25], open: [0, 0, 0, 0, 0], fist: [1, 1, 1, 1, 0.9],
  point: [0, 1, 1, 1, 0.9], gun: [0, 1, 1, 1, -1], hold: [0.62, 0.62, 0.62, 0.62, 0.55],
};
function countPose(n) { const c = [1, 1, 1, 1, 0.9]; for (let i = 0; i < Math.min(5, n); i++) c[i] = i === 4 ? -0.3 : 0; return c; }
const hs = (p, f, n, pose) => ({ p, f, n, pose });

// ---------------------------------------------------------------------
// 불러오기
// ---------------------------------------------------------------------
const MODELS = new Map();
let loading = null;

export function loadChars() {
  if (loading) return loading;
  const loader = new GLTFLoader();
  const files = [...new Set(CHARS.map((c) => c.file).concat([HANDS.file]))];
  loading = Promise.all(files.map(async (f) => {
    const g = await loader.loadAsync(ASSET(f));
    MODELS.set(f, analyse(g, f));
  })).then(() => true, (e) => {
    loading = null; MODELS.clear();
    throw new Error('chars.js: 3D 재료를 못 불러왔어요 (' + ((e && e.message) || e) + ')');
  });
  return loading;
}
export function charsReady() { return MODELS.size > 0 && CHARS.every((c) => MODELS.has(c.file)); }
function modelOf(file) { const m = MODELS.get(file); if (!m) throw new Error('chars.js: loadChars()를 먼저 기다려 주세요'); return m; }
function charIndex(i) {
  if (typeof i === 'number') return clamp(i | 0, 0, CHARS.length - 1);
  const k = CHARS.findIndex((c) => c.key === i || c.species === i || c.who === i);
  return k < 0 ? 0 : k;
}

// 모델 한 번 살펴 두기: 뼈 위치, 얼굴 무게, 눈 입 머리 둘레, 팔 삼각형
function analyse(gltf, file) {
  const scene = gltf.scene, sul = scene.userData && scene.userData.sul;
  if (!sul || !sul.bones) throw new Error(file + ': 표시 자료가 없어요');
  let mesh = null;
  scene.traverse((o) => { if (o.isSkinnedMesh && !mesh) mesh = o; });
  if (!mesh) throw new Error(file + ': 뼈 붙은 몸이 없어요');
  const bp = {};
  for (const k in sul.bones) bp[norm(k)] = V3(...sul.bones[k]);
  if (!bp.Hips || !bp.Head || !bp.LeftArm || !bp.LeftForeArm || !bp.LeftHand) throw new Error(file + ': 사람 뼈 이름을 못 찾았어요');
  const geo = mesh.geometry, P = geo.attributes.position, SI = geo.attributes.skinIndex, SW = geo.attributes.skinWeight;
  const bones = mesh.skeleton.bones;
  const headBone = bones.find((b) => norm(b.name) === 'Head');
  const headSet = new Set();
  if (headBone) headBone.traverse((o) => { if (o.isBone) headSet.add(o); });
  const isHead = bones.map((b) => (headSet.has(b) ? 1 : norm(b.name) === 'Neck' ? 0.35 : 0));
  const armRe = /^(Left|Right)(Arm|ForeArm|Hand)/;
  const isArm = bones.map((b) => armRe.test(norm(b.name)));
  const handIdx = [bones.findIndex((b) => norm(b.name) === 'LeftHand'), bones.findIndex((b) => norm(b.name) === 'RightHand')];
  const handKids = handIdx.map((hi) => { const s = new Set(); if (hi >= 0) bones[hi].traverse((o) => { if (o.isBone) s.add(bones.indexOf(o)); }); return s; });
  const n = P.count, faceW = new Float32Array(n), armDom = new Uint8Array(n), handExt = [0, 0];
  const hp = [bp.LeftHand, bp.RightHand || V3(-bp.LeftHand.x, bp.LeftHand.y, bp.LeftHand.z)];
  for (let v = 0; v < n; v++) {
    let fw = 0, best = -1, bw = -1;
    for (let c = 0; c < 4; c++) { const w = SW.getComponent(v, c), j = SI.getComponent(v, c); fw += w * (isHead[j] || 0); if (w > bw) { bw = w; best = j; } }
    faceW[v] = fw; armDom[v] = best >= 0 && isArm[best] ? 1 : 0;
    for (let s = 0; s < 2; s++) if (handKids[s].has(best)) { const d = Math.hypot(P.getX(v) - hp[s].x, P.getY(v) - hp[s].y, P.getZ(v) - hp[s].z); if (d > handExt[s]) handExt[s] = d; }
  }
  geo.setAttribute('faceW', new THREE.BufferAttribute(faceW, 1));
  // 머리 둘레 재기 (모델 공간, 모델은 -Z를 봐요)
  const hv = []; for (let v = 0; v < n; v++) if (faceW[v] > 0.6) hv.push(v);
  const slab = (y, h, list, xr) => {
    let x0 = 9, x1 = -9, z0 = 9, z1 = -9, k = 0;
    for (const v of list) { const py = P.getY(v), px = P.getX(v); if (Math.abs(py - y) > h || (xr && Math.abs(px) > xr)) continue; const pz = P.getZ(v); k++; if (px < x0) x0 = px; if (px > x1) x1 = px; if (pz < z0) z0 = pz; if (pz > z1) z1 = pz; }
    return k ? { y, cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, rx: (x1 - x0) / 2, rz: (z1 - z0) / 2, z0, x0, x1 } : null;
  };
  const front = (x, y, r, list) => { let z = 9; for (const v of list) { if (Math.abs(P.getX(v) - x) < r && Math.abs(P.getY(v) - y) < r) z = Math.min(z, P.getZ(v)); } return z < 9 ? z : null; };
  const top = bp.HeadTop_End || V3(bp.Head.x, bp.Head.y + 0.3, bp.Head.z);
  let eyeL = sul.eyeL ? V3(...sul.eyeL) : null, eyeR = sul.eyeR ? V3(...sul.eyeR) : null;
  if (!eyeL || !eyeR) { const y = lerp(bp.Head.y, top.y, 0.4), z = front(0, y, 0.05, hv) || bp.Head.z - 0.1; eyeL = V3(-0.06, y, z); eyeR = V3(0.06, y, z); }
  const eyes = eyeL.clone().add(eyeR).multiplyScalar(0.5);
  const mouth = sul.mouth ? V3(...sul.mouth) : V3(0, eyes.y - 0.1, (front(0, eyes.y - 0.1, 0.04, hv) || eyes.z) + 0.01);
  const eyeSlab = slab(eyes.y, 0.035, hv) || { rx: 0.12, cx: 0, cz: bp.Head.z, z0: eyes.z };
  const band = slab(eyes.y + 0.42 * (top.y - eyes.y), 0.018, hv);
  const neckY = bp.Neck ? bp.Neck.y : bp.Head.y - 0.04;
  const all = []; for (let v = 0; v < n; v++) all.push(v);
  const neck = slab(neckY - 0.01, 0.02, all, Math.max(0.05, eyeSlab.rx * 0.85));
  const s2 = bp.Spine2 || bp.Spine1 || bp.Spine || bp.Hips;
  const chestZ = front(0, s2.y, 0.07, all);
  const fz = (e) => { const z = front(e.x, e.y, 0.025, hv); return z == null ? e.z - 0.02 : Math.min(z, e.z); };
  const cheekY = lerp(eyes.y, mouth.y, 0.5);
  const cheek = [V3(eyeL.x * 1.3, cheekY, 0), V3(eyeR.x * 1.3, cheekY, 0)];
  for (const c of cheek) c.z = fz(c) - 0.004;
  const hand = [0, 1].map((s) => {
    const sd = s ? 'Right' : 'Left', hb = bp[sd + 'Hand'] || hp[s], fb = bp[sd + 'ForeArm'] || V3(-bp.LeftForeArm.x * (s ? 1 : -1), bp.LeftForeArm.y, bp.LeftForeArm.z);
    const m1 = bp[sd + 'HandMiddle1'] || bp[sd + 'HandIndex1'];
    const palm = m1 ? hb.distanceTo(m1) * 1.35 : Math.max(0.05, handExt[s] * 0.6);
    const th = bp[sd + 'HandThumb1'];
    return { dL: hb.clone().sub(fb).normalize(), palm, tL: th ? th.clone().sub(hb) : null };
  });
  const dict = mesh.morphTargetDictionary || {};
  return {
    file, gltf, sul, bp, faceW, armDom, dict, hand,
    A: { eyeL, eyeR, eyes, mouth, top, eyeFrontL: fz(eyeL), eyeFrontR: fz(eyeR), headHalfW: eyeSlab.rx, headCZ: eyeSlab.cz, band, neck, chestZ, cheek },
  };
}

// ---------------------------------------------------------------------
// 뼈 다루는 도구
// ---------------------------------------------------------------------
const _a = V3(), _b = V3(), _c = V3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _pq = new THREE.Quaternion();
const _m = new THREE.Matrix4(), _x = V3(), _y = V3(), _z = V3(), _e = new THREE.Euler();
function setWorldQuat(bone, q) {
  bone.parent.getWorldQuaternion(_pq);
  bone.quaternion.copy(_pq.invert().multiply(q));
  bone.updateWorldMatrix(false, true);
}
// 뼈를 돌려서 자식 뼈 쪽이 dir(월드)을 보게 해요 (가장 작은 회전)
function aimBone(bone, child, dir) {
  bone.getWorldPosition(_a); child.getWorldPosition(_b);
  _b.sub(_a); if (_b.lengthSq() < 1e-10) return;
  _q.setFromUnitVectors(_b.normalize(), _c.copy(dir).normalize());
  bone.getWorldQuaternion(_q2); _q2.premultiply(_q);
  setWorldQuat(bone, _q2);
}
function basisQ(f, n, out) {
  _x.copy(f).normalize();
  _y.copy(n).addScaledVector(_x, -_y.dot(_x));
  if (_y.lengthSq() < 1e-8) { _y.set(0, 1, 0).addScaledVector(_x, -_x.y); if (_y.lengthSq() < 1e-8) _y.set(1, 0, 0); }
  _y.normalize(); _z.crossVectors(_x, _y);
  _m.makeBasis(_x, _y, _z); return out.setFromRotationMatrix(_m);
}
// 모델 축 기준 회전(모델은 자리 기준으로 180도 돌아 앉아 있어서 x, z 부호가 반대예요)
function seatEuler(pitch, yaw, roll) { _e.set(-pitch, yaw, -roll, 'YXZ'); return _q.setFromEuler(_e); }

function glassMesh() {
  const g = new THREE.Group();
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(1, 0.78, 1, 10, 1, true), new THREE.MeshLambertMaterial({ color: 0xe8f4f8, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide }));
  cup.position.y = 0.032; cup.scale.set(0.027, 0.062, 0.027); g.add(cup);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 10), new THREE.MeshLambertMaterial({ color: 0xd8e8ec, transparent: true, opacity: 0.7 }));
  base.position.y = 0.005; base.scale.set(0.022, 0.01, 0.022); g.add(base);
  const liq = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 10), new THREE.MeshBasicMaterial({ color: 0xcfe8f0, transparent: true, opacity: 0.55, depthWrite: false }));
  liq.position.y = 0.028; liq.scale.set(0.023, 0.04, 0.023); g.add(liq);
  return { g, liq };
}
const lamb = (color, o) => new THREE.MeshLambertMaterial(Object.assign({ color, flatShading: true }, o || {}));

// 재질: 장면 불빛을 받는 램버트 + 취기에 따라 얼굴(머리 뼈에 붙은 부분)만 붉어지게
function bodyMaterial(src, red) {
  const m = new THREE.MeshLambertMaterial({ map: src && src.map ? src.map : null, color: 0xffffff });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uRed = red;
    sh.vertexShader = 'attribute float faceW;\nvarying float vFaceW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvFaceW = faceW;');
    sh.fragmentShader = 'uniform float uRed;\nvarying float vFaceW;\n' + sh.fragmentShader.replace('#include <map_fragment>',
      '#include <map_fragment>\n\t{ float rr = clamp(uRed * vFaceW, 0.0, 1.0); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.34, 0.6, 0.55) + vec3(0.07, 0.0, 0.0), rr); }');
  };
  m.customProgramCacheKey = () => 'sul-face-red';
  return m;
}

// ---------------------------------------------------------------------
// 뼈대 만들기 (봇과 1인칭 손이 같이 써요)
// ---------------------------------------------------------------------
function buildRig(M, s, T, opts) {
  const root = new THREE.Group(); root.name = 'sulChar';
  const body = new THREE.Group(); root.add(body);
  const inst = cloneSkinned(M.gltf.scene); body.add(inst);
  body.rotation.y = PI; body.scale.setScalar(s); body.position.copy(T);
  const red = { value: 0 };
  let mesh = null;
  inst.traverse((o) => { if (o.isSkinnedMesh && !mesh) mesh = o; });
  const mat = bodyMaterial(mesh.material, red);
  mesh.material = mat; mesh.frustumCulled = false;
  mesh.castShadow = opts.shadow !== false; mesh.receiveShadow = true;
  const bones = {};
  inst.traverse((o) => { if (o.isBone) bones[norm(o.name)] = o; });
  const find = (re) => { for (const k in bones) if (re.test(k)) return bones[k]; return null; };
  const restQ = [], restP = [];
  const all = Object.values(bones);
  for (const b of all) { restQ.push(b.quaternion.clone()); restP.push(b.position.clone()); }
  const arms = [0, 1].map((i) => {
    const sd = i ? 'Right' : 'Left';
    const up = bones[sd + 'Arm'], lo = bones[sd + 'ForeArm'], hand = bones[sd + 'Hand'];
    const chain = (f) => { const out = []; for (let k = 1; k <= 4; k++) { const b = bones[sd + 'Hand' + f + k]; if (b) out.push(b); } return out; };
    const fingers = [chain('Index'), chain('Middle'), chain('Ring'), chain('Pinky').length ? chain('Pinky') : chain('Little'), chain('Thumb')];
    const bp = M.bp, pu = bp[sd + 'Arm'], pl = bp[sd + 'ForeArm'], ph = bp[sd + 'Hand'];
    const len1 = pu && pl ? pu.distanceTo(pl) * s : 0.25 * s, len2 = pl && ph ? pl.distanceTo(ph) * s : 0.25 * s;
    const hi = M.hand[i];
    // 손 뼈 안에서 손가락 방향(dL), 손바닥 방향(nL: T자세에서 손바닥은 아래), 엄지 쪽(tL)
    const dL = hi.dL.clone(), nL = V3(0, -1, 0);
    const tL = hi.tL ? hi.tL.clone().addScaledVector(dL, -hi.tL.dot(dL)).addScaledVector(nL, -hi.tL.dot(nL)) : V3(0, 0, -1);
    if (tL.lengthSq() < 1e-6) tL.set(0, 0, -1);
    tL.normalize();
    const B1inv = basisQ(dL, nL, new THREE.Quaternion()).invert();
    return { i, sx: i ? -1 : 1, sh: bones[sd + 'Shoulder'], up, lo, hand, fingers, len1, len2, palm: hi.palm * s, dL, nL, tL, B1inv, curl: [0.3, 0.3, 0.3, 0.3, 0.25], hasFingers: fingers.some((f) => f.length) };
  });
  const legs = [0, 1].map((i) => {
    const sd = i ? 'Right' : 'Left';
    return { up: bones[sd + 'UpLeg'], lo: bones[sd + 'Leg'], foot: bones[sd + 'Foot'] || find(new RegExp('^' + sd + 'Foot')), toe: bones[sd + 'ToeBase'] || find(new RegExp('^' + sd + 'Toe')) };
  });
  const spine = ['Spine', 'Spine1', 'Spine2'].map((k) => bones[k]).filter(Boolean);
  const tails = [];
  { const roots = all.filter((b) => /tail/i.test(b.name) && !(b.parent && /tail/i.test(b.parent.name)));
    for (const r of roots) { const ch = []; let b = r; while (b && /tail/i.test(b.name)) { if (!/end/i.test(b.name)) ch.push(b); b = b.children.find((c) => c.isBone && /tail/i.test(c.name)); } if (ch.length) tails.push(ch); } }
  return { root, body, inst, mesh, mat, red, bones, all, restQ, restP, arms, legs, spine, neck: bones.Neck, head: bones.Head, tails, s };
}
function resetPose(R) { R.all.forEach((b, k) => { b.quaternion.copy(R.restQ[k]); b.position.copy(R.restP[k]); }); }

// 두 마디 팔: 어깨(up)에서 손목 W까지, 팔꿈치는 pole 쪽
function solveArm(R, a, Tw, fW, nW, poleW) {
  a.up.getWorldPosition(_a);
  const d = Tw.clone().sub(_a), A = _a.clone();
  const L1 = a.len1, L2 = a.len2, len = clamp(d.length(), Math.abs(L1 - L2) + 0.02, L1 + L2 - 0.002);
  if (d.lengthSq() < 1e-8) d.set(0, -1, 0);
  d.normalize();
  const cosA = clamp((L1 * L1 + len * len - L2 * L2) / (2 * L1 * len), -1, 1), sinA = Math.sqrt(1 - cosA * cosA);
  const pole = poleW.clone().addScaledVector(d, -poleW.dot(d));
  if (pole.lengthSq() < 1e-6) pole.set(0, -1, 0).addScaledVector(d, -d.y);
  pole.normalize();
  const E = A.clone().addScaledVector(d, L1 * cosA).addScaledVector(pole, L1 * sinA);
  const W = A.clone().addScaledVector(d, len);
  aimBone(a.up, a.lo, E.clone().sub(A));
  aimBone(a.lo, a.hand, W.sub(E));
  // 손 방향
  const Q = basisQ(fW, nW, new THREE.Quaternion()).multiply(a.B1inv);
  setWorldQuat(a.hand, Q);
}
// 손가락 굽히기: 굽힘 축 = 손가락 방향 x 손바닥 방향, 엄지는 엄지쪽 x 손바닥 방향
function curlFingers(a, dt, pose) {
  for (let k = 0; k < 5; k++) a.curl[k] = damp(a.curl[k], pose[k], 24, dt);
  if (!a.hasFingers) return;
  a.hand.getWorldQuaternion(_q2);
  const f = a.dL.clone().applyQuaternion(_q2), n = a.nL.clone().applyQuaternion(_q2), t = a.tL.clone().applyQuaternion(_q2);
  const ax = f.clone().cross(n).normalize(), axT = t.clone().cross(n).normalize();
  const segA = [1.15, 1.35, 0.95, 0.6];
  for (let k = 0; k < 4; k++) {
    const ch = a.fingers[k]; if (!ch.length) continue;
    const c = a.curl[k];
    ch.forEach((b, j) => { b.getWorldQuaternion(_q2); _q.setFromAxisAngle(ax, c * segA[Math.min(j, 3)]); _q2.premultiply(_q); setWorldQuat(b, _q2); });
  }
  const th = a.fingers[4];
  if (th.length) {
    const c = a.curl[4];
    th.forEach((b, j) => {
      b.getWorldQuaternion(_q2);
      if (j === 0) _q.setFromAxisAngle(axT, c >= 0 ? c * 0.85 : c * 0.7);
      else _q.setFromAxisAngle(ax, Math.max(0, c) * 0.55);
      _q2.premultiply(_q); setWorldQuat(b, _q2);
    });
  }
}

// ---------------------------------------------------------------------
// 소품: 넥타이 머리띠, 안경, 금목걸이, 볼 홍조 (머리 뼈에 붙어요, 모델 단위)
// ---------------------------------------------------------------------
function addProps(R, M, def, opts) {
  const A = M.A, hb = M.bp.Head, head = R.head, props = def.props || {};
  const at = (bone, base, p) => { const o = new THREE.Group(); o.position.set(p.x - base.x, p.y - base.y, p.z - base.z); bone.add(o); return o; };
  if (props.tie && A.band && head) {
    const b = A.band, g = at(head, hb, V3(b.cx, b.y, b.cz)), m = lamb(props.tie), m2 = lamb(new THREE.Color(props.tie).multiplyScalar(0.8).getHex());
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.075, 5, 22), m);
    ring.rotation.x = PI / 2 - 0.16; ring.rotation.y = 0.06; ring.scale.set(b.rx * 1.06, b.rz * 1.08, b.rx * 0.5); g.add(ring);
    const knot = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), m); knot.position.set(-b.rx * 1.04, 0.0, b.rz * 0.35); knot.scale.set(0.05, 0.055, 0.045); knot.rotation.z = 0.3; g.add(knot);
    for (const [dx, dz, rz, len] of [[-0.01, 0.03, 0.35, 0.17], [0.01, 0.07, 0.55, 0.15]]) {
      const tl = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), dx < 0 ? m2 : m);
      tl.geometry.translate(0, -0.5, 0); tl.position.set(-b.rx * 1.06 + dx, 0, b.rz * 0.35 + dz); tl.scale.set(0.036, len, 0.012); tl.rotation.set(0.15, 0, rz); g.add(tl);
    }
    R.tie = g;
  }
  if (props.glasses && head) {
    const m = lamb(props.glasses), g = new THREE.Group(); head.add(g);
    const eL = A.eyeL, eR = A.eyeR, ed = Math.abs(eL.x - eR.x), r = ed * 0.36;
    const zL = A.eyeFrontL - 0.012, zR = A.eyeFrontR - 0.012;
    const lens = new THREE.MeshBasicMaterial({ color: 0xbfe0ff, transparent: true, opacity: 0.16, depthWrite: false });
    for (const [e, z] of [[eL, zL], [eR, zR]]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.13, 5, 16), m); ring.position.set(e.x - hb.x, e.y - hb.y, z - hb.z); ring.scale.setScalar(r); g.add(ring);
      const gl = new THREE.Mesh(new THREE.CircleGeometry(1, 14), lens); gl.position.copy(ring.position); gl.position.z -= 0.002; gl.rotation.y = PI; gl.scale.setScalar(r * 0.95); g.add(gl);
      const side = Math.sign(e.x) || 1, tx = e.x + side * r;
      const tm = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), m); const tlen = Math.max(0.08, (A.headCZ - z) + 0.04);
      tm.position.set(tx - hb.x + side * 0.004, e.y - hb.y + r * 0.2, z - hb.z + tlen / 2); tm.scale.set(r * 0.16, r * 0.16, tlen); g.add(tm);
    }
    const br = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), m); br.position.set((eL.x + eR.x) / 2 - hb.x, eL.y - hb.y + r * 0.25, Math.min(zL, zR) - hb.z - 0.004); br.scale.set(ed - 2 * r, r * 0.16, r * 0.16); g.add(br);
    R.glassesProp = g;
  }
  if (props.chain && A.neck) {
    const nb = R.bones.Neck || R.bones.Spine2 || R.spine[R.spine.length - 1], base = M.bp[nb ? norm(nb.name) : 'Spine2'] || M.bp.Hips;
    const n = A.neck, g = at(nb, base, V3(n.cx, n.y - 0.035, n.cz - 0.01));
    const gold = lamb(props.chain, { emissive: 0x3a2a08 });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.06, 5, 26), gold); ring.rotation.x = PI / 2 - 0.55; ring.scale.set(n.rx * 1.25, n.rz * 1.35, n.rx); g.add(ring);
    const tag = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.25, 10), gold); tag.rotation.x = PI / 2; tag.scale.setScalar(Math.max(0.022, n.rx * 0.32)); tag.position.set(0, -n.rz * 1.35 * Math.sin(0.55) - 0.02, -n.rz * 1.35 * Math.cos(0.55) - 0.006); g.add(tag);
    R.chainProp = g;
  }
  if (opts.blush !== false && head) {
    R.blushMat = new THREE.MeshBasicMaterial({ color: 0xff3a3a, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    const w = Math.abs(A.eyeL.x - A.eyeR.x) * 0.24;
    for (const c of A.cheek) { const d = new THREE.Mesh(new THREE.CircleGeometry(1, 12), R.blushMat); d.position.set(c.x - hb.x, c.y - hb.y, c.z - hb.z); d.rotation.y = PI; d.scale.set(w, w * 0.62, 1); d.renderOrder = 2; head.add(d); }
  }
}

// ---------------------------------------------------------------------
// 봇 캐릭터
// ---------------------------------------------------------------------
const ALIAS = {
  count: ['fingers'], slap: ['laughSlam'], slapAngry: ['laughSlam', { angry: true }], holdHead: ['headClutch'],
  arms: ['armsUp', { wide: true }], cheer: ['armsUp'], out: ['slump'], shoot: ['gun', { shot: true }], watch: ['turnTo', { still: true }],
  tease: ['point', { tease: true }],
};
const HOLD = { slump: true, aim: true, tense: true };
// onHit 종류: 박수, 탁자 치기, 손가락 총, 손바닥 탁(종), 꿀꺽
function hitKind(name) { return name === 'clap' || name.startsWith('chant') ? 'clap' : name === 'laughSlam' ? 'slam' : name === 'gun' ? 'shot' : name === 'hit' ? 'hit' : 'gulp'; }

export function makeChar(i, opts = {}) {
  const idx = charIndex(i), def = CHARS[idx], M = modelOf(def.file), bp = M.bp, A0 = M.A;
  const tableY = opts.tableY != null ? opts.tableY : TABLE_Y, tableZ = opts.tableZ != null ? opts.tableZ : BOT_TABLE_Z;
  const upY = (bp.LeftUpLeg || bp.Hips).y;
  const s = (EYE_Y - SEAT_Y - 0.075) / Math.max(0.3, A0.eyes.y - upY) * (def.size || 1) * (opts.size || 1);
  const seatFwd = 0.05;
  const hipY = SEAT_Y + 0.075 + (bp.Hips.y - upY) * s;
  const T = V3(s * bp.Hips.x, hipY - s * bp.Hips.y, seatFwd + s * bp.Hips.z);
  const R = buildRig(M, s, T, opts);
  addProps(R, M, def, opts);
  const toSeat = (p) => V3(-s * p.x + T.x, s * p.y + T.y, -s * p.z + T.z);
  const pivot = toSeat(bp.Hips);
  const SH0 = [toSeat(bp.LeftArm), toSeat(bp.RightArm || V3(-bp.LeftArm.x, bp.LeftArm.y, bp.LeftArm.z))];
  const reach = R.arms[0].len1 + R.arms[0].len2;
  const TY = tableY + 0.03, TZ = tableZ;
  // 손이 탁자에 닿게 몸을 얼마나 숙일지
  let baseLean = 0.06;
  { const tgt = V3(Math.max(0.1, Math.abs(SH0[0].x) * 0.8), TY, TZ + 0.03);
    for (let th = 0.06; th <= 0.42; th += 0.02) { const v = SH0[0].clone().sub(pivot); const y = v.y * Math.cos(th) - v.z * Math.sin(th), z = v.y * Math.sin(th) + v.z * Math.cos(th); const sh = V3(v.x + pivot.x, y + pivot.y, z + pivot.z); baseLean = th; if (sh.distanceTo(tgt) <= reach * 0.95) break; } }
  const glass = opts.glass === false ? null : glassMesh();
  if (glass) R.root.add(glass.g);
  const GS = V3(-0.085, tableY, TZ + 0.14);   // 잔 놓는 자리
  const C = {
    def, idx, R, s, M, wob: rnd(0, 6.28), turn: rnd(0.8, 1.2), t: 0, T: 0,
    g: null, snap: null, endAt: -9, lastP: null, look: null, gaze: V3(0, 1.1, 1.2), gazeAt: 0,
    yaw: 0, pitch: 0, drunk: 0, drunkT: 0, talkUntil: 0, laughUntil: 0, blinkAt: rnd(1, 3), blinkT: -9, fid: 0, aim: V3(0, 0, 1),
    face: { blink: 0, a: 0, joy: 0, angry: 0, sorrow: 0 }, shRaise: [0, 0],
  };
  const resolve = (t) => {
    if (!t) return null;
    if (typeof t === 'function') { const v = t(); return v ? v.clone() : null; }
    if (t.isVector3) return t.clone();
    if (t.isObject3D) return t.getWorldPosition(V3());
    if (t.headW && t.headW.isVector3) return t.headW.clone();
    return null;
  };
  const seatOf = (w) => R.root.worldToLocal(w.clone());
  const worldOf = (p) => R.root.localToWorld(p.clone());
  const dirWorld = (d) => d.clone().applyQuaternion(R.root.getWorldQuaternion(_q2)).normalize();
  const dirSeat = (d) => d.clone().applyQuaternion(R.root.getWorldQuaternion(_q2).invert()).normalize();

  // 머리에 붙은 점을 지금 자세에서 자리 좌표로
  const headPt = (p) => { if (!R.head) return toSeat(p); _a.set(p.x - bp.Head.x, p.y - bp.Head.y, p.z - bp.Head.z); return seatOf(R.head.localToWorld(_a.clone())); };
  function anchors() {
    const a = {};
    a.eyes = headPt(A0.eyes); a.mouth = headPt(A0.mouth); a.top = headPt(A0.top);
    a.headC = headPt(V3(bp.Head.x, (A0.eyes.y + bp.Head.y) / 2, A0.headCZ));
    a.up = a.top.clone().sub(a.headC).normalize();
    a.fwd = a.mouth.clone().sub(a.headC); a.fwd.addScaledVector(a.up, -a.fwd.dot(a.up)).normalize();
    const hw = A0.headHalfW * s;
    const left = a.up.clone().cross(a.fwd).normalize();   // 캐릭터의 왼쪽(+x, 왼손 0번 쪽)
    a.side = [a.headC.clone().addScaledVector(left, hw * 1.05), a.headC.clone().addScaledVector(left, -hw * 1.05)];
    a.sh = R.arms.map((am) => seatOf(am.up.getWorldPosition(V3())));
    const sp = R.spine.length ? R.spine[R.spine.length - 1] : R.bones.Hips;
    a.chest = seatOf(sp.getWorldPosition(V3())); a.chest.z += 0.12 * s;
    return a;
  }

  function basePose() {
    const t = C.T, dr = C.drunk, w = C.wob;
    return {
      lean: baseLean + Math.sin(t * 0.5 + w) * 0.02, side: Math.sin(t * 0.7 + w) * dr * 0.09, twist: 0, pAdd: 0, yAdd: 0,
      roll: Math.sin(t * 0.6 + w) * dr * 0.16, drop: 0, look: null, lookK: 1, shRaise: [0, 0],
      H: [null, null], glass: { mode: 'table' }, face: { blink: 0, a: -1, joy: 0, angry: 0, sorrow: 0 }, breathe: Math.sin(t * 1.7 + w) * 0.012,
    };
  }
  function restHands(P) {
    const t = C.T, dr = C.drunk, w = C.wob, sway = Math.sin(t * 0.9 + w) * dr * 0.02;
    const hx = Math.max(0.1, Math.abs(SH0[0].x) * 0.8);
    P.H[0] = hs(V3(hx + sway, TY + Math.sin(t * 2.3 + w) * 0.004, TZ + 0.04), V3(-0.35, 0, 1), V3(0, -1, 0), POSE.rest);
    const fid = clamp(Math.sin(t * 0.37 + w * 2) * 2 + 0.6, 0, 1);
    C.fid = damp(C.fid, fid, 3, C.dt || 0.016);
    const f = V3(lerp(0.3, 0.9, C.fid), 0, 1).normalize(), n = V3(lerp(0, 0.8, C.fid), -1, 0).normalize();
    const hold = holdAt(GS.clone().add(V3(0, 0.035, 0)), f, n, 1);
    const rest = V3(-hx + sway, TY, TZ + 0.05);
    P.H[1] = hs(rest.lerp(hold, C.fid * 0.85), f, n, C.fid > 0.5 ? POSE.hold : POSE.rest);
  }
  // 잔 가운데 g를 쥐려면 손목이 어디 있어야 하나
  const holdAt = (g, f, n, i) => g.clone().addScaledVector(f.clone().normalize(), -R.arms[i].palm * 0.55).addScaledVector(n.clone().normalize(), -0.035);
  const toastC = () => V3(0, tableY + 0.3, TZ + 0.62);

  const GEST = {
    idle: { dur: () => 0.01 },
    turnTo: {
      dur: () => 1.2,
      body(P, t, o) { const tg = resolve(o.target); if (tg) { P.look = tg; P.lookK = 2; if (!o.still) { const l = seatOf(tg).sub(V3(0, 1.1, 0)); P.twist = clamp(Math.atan2(l.x, l.z) * 0.45, -0.5, 0.5) * easeOut(clamp(t / 0.25, 0, 1)); } } P.lean += 0.04; },
    },
    fingers: {
      dur: (o) => ((o.n || 0) > 5 ? 0.7 : 0.55),
      body(P) { P.face.joy = 0.15; P.pAdd -= 0.05; },
      hands(P, t, o, A) {
        const d = clamp(o.n == null ? 1 : o.n | 0, 0, 10);
        const bounce = R.arms[1].hasFingers ? 0 : 0.03 * Math.abs(Math.sin(t * 16)) * (t < 0.45 ? 1 : 0);
        const y = A.eyes.y - 0.16, z = A.sh[1].z + Math.min(0.3, reach * 0.62);
        P.H[1] = hs(V3(-Math.max(0.12, Math.abs(A.sh[1].x) * 0.8), y + bounce, z), V3(0, 1, 0.12), V3(0, 0, 1), d === 0 ? POSE.fist : countPose(Math.min(5, d)));
        if (d > 5) P.H[0] = hs(V3(Math.max(0.12, Math.abs(A.sh[0].x) * 0.8), y + bounce, z), V3(0, 1, 0.12), V3(0, 0, 1), countPose(d - 5));
      },
    },
    clap: {
      dur: (o) => 0.12 + Math.max(1, o.n || 1) * 0.13 + 0.12, blend: 0.05,
      hits: (o) => { const h = []; for (let k = 0; k < Math.max(1, o.n || 1); k++) h.push(0.05 + k * 0.13); return h; },
      body(P, t) { P.lean += 0.03; P.face.joy = 0.35; },
      hands(P, t, o, A) {
        const n = Math.max(1, o.n || 1), last = 0.05 + (n - 1) * 0.13;
        const amp = o.small ? 0.05 : 0.1, o2 = t <= last + 0.065 ? 0.012 + amp * Math.abs(Math.sin(PI * (t - 0.05) / 0.13)) : 0.012 + amp * 0.8;
        clapHands(P, A, o2, o.small ? -0.08 : 0);
      },
    },
    clapSmall: { dur: () => 0.8, hands(P, t, o, A) { clapHands(P, A, 0.012 + 0.05 * Math.abs(Math.sin(t * 26)), -0.08); }, body(P) { P.face.blink = 0.35; P.face.joy = 0.6; } },
    chant: { dur: () => 1.3, hits: () => [0, 0.17, 0.5, 0.67, 1.0, 1.17], hands(P, t, o, A) { clapHands(P, A, hitOpen(t, [0, 0.17, 0.5, 0.67, 1.0, 1.17]), 0); }, body(P, t) { P.pAdd = -0.1 + Math.sin(t * 9) * 0.06; P.lean += 0.05; P.face.joy = 0.6; P.face.a = 0.5 + 0.4 * Math.abs(Math.sin(t * 9)); } },
    chant369: { dur: () => 1.8, hits: () => [0.35, 0.7, 1.3, 1.65], hands(P, t, o, A) { clapHands(P, A, hitOpen(t, [0.35, 0.7, 1.3, 1.65]), 0); }, body(P, t) { P.pAdd = -0.1 + Math.sin(t * 9) * 0.06; P.lean += 0.05; P.face.joy = 0.6; P.face.a = 0.5 + 0.4 * Math.abs(Math.sin(t * 9)); } },
    point: {
      dur: () => 0.9, back: true,
      body(P, t, o) { const tg = resolve(o.target); if (tg) { P.look = tg; P.lookK = 2.2; } P.face.angry = o.tease ? 0 : 0.2; if (o.tease) { P.lean += Math.sin(t * 9) * 0.05; P.face.joy = 0.8; P.face.blink = 0.4; P.pAdd -= 0.12; } },
      hands(P, t, o, A) { const tg = resolve(o.target); if (tg) armTo(P, A, seatOf(tg), POSE.point, 0); },
    },
    gun: {
      dur: (o) => (o.shot ? 0.5 : 0.7), back: true,
      hits: (o) => (o.shot ? [0] : []),
      body(P, t, o) { const tg = resolve(o.target); if (tg) { P.look = tg; P.lookK = 2.4; } P.face.angry = 0.75; P.face.a = o.shot && t < 0.2 ? 0.6 : -1; if (o.shot && t < 0.12) P.lean -= 0.05 * (1 - t / 0.12); },
      hands(P, t, o, A) {
        const tg = resolve(o.target);
        if (tg) { armTo(P, A, seatOf(tg), POSE.gun, o.shot && t < 0.14 ? 0.5 * (1 - t / 0.14) : 0); return; }
        const b = Math.sin(t * 9) * 0.03, z = A.sh[0].z + Math.min(0.32, reach * 0.7);
        P.H[0] = hs(V3(0.17, A.sh[0].y + 0.04 + b, z), V3(0.15, 0.6, 0.8), V3(0, -0.6, 0.4), POSE.gun);
        P.H[1] = hs(V3(-0.17, A.sh[1].y + 0.04 - b, z), V3(-0.15, 0.6, 0.8), V3(0, -0.6, 0.4), POSE.gun);
      },
    },
    aim: {
      dur: () => 0,
      body(P, t, o) { const L = (o.targets || []).map(resolve).filter(Boolean); if (L.length) { P.look = L[Math.floor(t * 2.1 + C.wob) % L.length]; P.lookK = 1.6; } P.lean += 0.08; P.face.angry = 0.6; P.face.blink = 0.15; },
      hands(P, t, o, A) {
        const L = (o.targets || []).map(resolve).filter(Boolean);
        if (!L.length) return;
        const tg = seatOf(L[Math.floor(t * 2.1 + C.wob) % L.length]), d = tg.sub(A.sh[1]).normalize();
        C.aim.lerp(d, 1 - Math.exp(-7 * (C.dt || 0.016))).normalize();
        P.H[1] = hs(A.sh[1].clone().addScaledVector(C.aim, reach * 0.88), C.aim.clone(), V3(0, -1, 0), POSE.gun);
      },
    },
    duck: {
      dur: () => 0.7, blend: 0.05,
      body(P) { P.lean = 0.78; P.drop = 0.04; P.pAdd = 0.1; P.face.blink = 0.85; P.face.a = 0.7; P.face.sorrow = 0.6; },
      hands(P, t, o, A) {
        for (let i = 0; i < 2; i++) { const sx = i ? -1 : 1; const p = A.top.clone().lerp(A.headC, 0.35).add(V3(sx * 0.09 * s, 0, 0)).addScaledVector(A.up, 0.03); P.H[i] = hs(p, V3(-sx, 0.4, 0.2), A.up.clone().negate(), POSE.open); }
      },
    },
    drink: {
      dur: () => 1.0,
      hits: () => [0.5],
      body(P, t) { P.pAdd = -0.55 * ease(clamp((t - 0.2) / 0.3, 0, 1)); P.face.blink = 0.55; P.face.a = t > 0.3 && t < 0.75 ? 0.35 : -1; },
      hands(P, t, o, A) {
        const k1 = ease(clamp(t / 0.3, 0, 1)), f = V3(0, 0.25, 1).normalize(), n = V3(1, 0, 0);
        const g = A.mouth.clone().addScaledVector(A.fwd, 0.035).add(V3(0, -0.01, 0));
        const from = holdAt(GS.clone().add(V3(0, 0.035, 0)), f, n, 1);
        P.H[1] = hs(from.lerp(holdAt(g, f, n, 1), k1), f, n, POSE.hold);
        const a = 1.5 * ease(clamp((t - 0.25) / 0.35, 0, 1));
        P.glass = { mode: 'hand', i: 1, up: V3(0, Math.cos(a), -Math.sin(a)), full: t < 0.55 };
      },
    },
    flip: {
      dur: () => 1.2,
      body(P) { P.face.joy = 0.4; P.face.a = 0.5; P.face.blink = 0.3; },
      hands(P, t, o, A) {
        const sh = Math.sin(t * 9) * 0.02;
        P.H[1] = hs(V3(-0.12 + sh, Math.max(A.top.y, A.sh[1].y + reach * 0.75) + 0.02, A.sh[1].z + Math.min(0.26, reach * 0.5)), V3(0, 1, 0.2), V3(1, 0, 0), POSE.hold);
        P.glass = { mode: 'hand', i: 1, up: V3(Math.sin(t * 9) * 0.15, -1, 0), full: false };
      },
    },
    toast: {
      dur: () => 1.2,
      body(P) { P.look = worldOf(toastC()); P.lean += 0.1; P.face.joy = 0.7; },
      hands(P, t, o, A) { const tg = toastC(), d = tg.clone().sub(A.sh[1]); const p = A.sh[1].clone().addScaledVector(d.normalize(), Math.min(reach * 0.9, A.sh[1].distanceTo(tg))); P.H[1] = hs(p, V3(0, 0.3, 1), V3(1, 0, 0), POSE.hold); P.glass = { mode: 'hand', i: 1, up: V3(0, 1, 0.25), full: true }; },
    },
    laughSlam: {
      dur: (o) => (o.angry ? 0.8 : 1.0), blend: 0.05,
      hits: (o) => (o.angry ? [0.12, 0.45] : [0.14, 0.42, 0.7]),
      body(P, t, o) {
        if (o.angry) { P.lean += 0.12; P.face.angry = 1; P.face.a = 0.6; }
        else { P.lean += 0.08 + Math.sin(t * 9) * 0.07; P.pAdd = -0.25; P.face.joy = 1; P.face.blink = 0.5; P.face.a = 0.45 + 0.55 * Math.abs(Math.sin(t * 21)); }
      },
      hands(P, t, o) {
        const h0 = o.angry ? 0.12 : 0.14, per = o.angry ? 0.33 : 0.28, last = o.angry ? 0.45 : 0.7;
        let h = t < h0 ? Math.sin(PI * t / h0) : t <= last ? Math.sin(PI * (((t - h0) / per) % 1)) : 0;
        h = 0.22 * Math.pow(Math.max(0, h), 0.7);
        P.H[1] = hs(V3(-0.15, TY + h, TZ + 0.05), V3(0.2, 0, 1), V3(0, -1, 0), o.angry ? POSE.fist : POSE.open);
        if (o.angry) P.H[0] = hs(V3(0.15, TY + h, TZ + 0.05), V3(-0.2, 0, 1), V3(0, -1, 0), POSE.fist);
      },
    },
    headClutch: {
      dur: () => 1.4,
      body(P, t) { P.lean += 0.18; P.pAdd = 0.35; P.yAdd = Math.sin(t * 5) * 0.28; P.face.sorrow = 1; P.face.blink = 0.55; P.face.a = 0.3; },
      hands(P, t, o, A) { for (let i = 0; i < 2; i++) { const p = A.side[i].clone().addScaledVector(A.up, 0.03); P.H[i] = hs(p, A.up.clone().add(V3(0, 0, 0.25)), A.headC.clone().sub(p).normalize(), POSE.open); } },
    },
    faceDown: {
      dur: () => 1.6,
      body(P) { P.lean = Math.max(P.lean, 0.55); P.pAdd = 0.6; P.face.blink = 1; P.face.sorrow = 0.6; },
      hands(P) { P.H[0] = hs(V3(0.02, TY, TZ + 0.05), V3(-1, 0, 0.2), V3(0, -1, 0), POSE.rest); P.H[1] = hs(V3(-0.03, TY + 0.02, TZ + 0.08), V3(1, 0, 0.2), V3(0, -1, 0), POSE.rest); },
    },
    armsUp: {
      dur: () => 1.2, blend: 0.07,
      body(P, t) { P.pAdd = -0.3; P.lean = baseLean * 0.4 - 0.05 + Math.sin(t * 8) * 0.04; P.face.joy = 1; P.face.a = 0.65; P.face.blink = 0.3; P.shRaise = [0.35, 0.35]; },
      hands(P, t, o, A) {
        const w = Math.max(Math.abs(A.sh[0].x) * (o.wide ? 1.5 : 1.25), 0.22);
        for (let i = 0; i < 2; i++) { const sx = i ? -1 : 1, wig = (i ? Math.cos(C.T * 11) : Math.sin(C.T * 11)) * 0.04; P.H[i] = hs(V3(sx * w, A.sh[i].y + reach * 0.92 + wig, A.sh[i].z + 0.04), V3(sx * 0.3, 1, 0), V3(0, 0, 1), POSE.open); }
      },
    },
    slump: {
      dur: () => 0,
      body(P) { P.lean = 0.92; P.yAdd = 0.45; P.roll = 0.4; P.face.blink = 1; P.face.a = 0.15; P.face.sorrow = 0.3; },
      hands(P) { P.H[0] = hs(V3(0.26, TY, TZ), V3(-0.3, 0, 1), V3(0, -1, 0), POSE.open); P.H[1] = hs(V3(-0.26, TY, TZ), V3(0.3, 0, 1), V3(0, -1, 0), POSE.open); P.glass = { mode: 'lying' }; },
    },
    think: {
      dur: () => 1.2,
      body(P) { P.lean += 0.06; P.roll += 0.22; P.face.blink = 0.25; P.yAdd = 0.25; P.pAdd = -0.15; P.face.sorrow = 0.25; },
      hands(P, t, o, A) { const p = A.mouth.clone().addScaledVector(A.up, -0.07 * s).addScaledVector(A.fwd, 0.02); P.H[1] = hs(p, A.up.clone(), A.fwd.clone().negate(), POSE.fist); },
    },
    tense: { dur: () => 0, body(P) { P.lean += 0.1; P.face.angry = 0.3; }, hands(P) { P.H[0].p.z = TZ + 0.02; P.H[0].p.x *= 0.8; P.H[1] = hs(V3(-0.12, TY + 0.01, TZ + 0.04), V3(0.3, 0, 1), V3(0, -1, 0), POSE.rest); } },
    smirk: {
      dur: () => 0.9,
      body(P) { P.roll += 0.2; P.face.joy = 0.7; P.face.blink = 0.2; },
      hands(P, t, o, A) { P.H[1] = hs(V3(-0.16, A.sh[1].y - 0.04 + 0.05 * Math.abs(Math.sin(t * 10)), A.sh[1].z + Math.min(0.28, reach * 0.6)), V3(0, 1, 0.2), V3(0, 0, 1), POSE.fist); },
    },
    glasses: {
      dur: () => 0.8,
      body(P, t) { P.pAdd = Math.sin(t * 6) * 0.06 - 0.08; P.face.joy = 0.45; },
      hands(P, t, o, A) { const p = A.eyes.clone().addScaledVector(A.fwd, 0.05 * s + 0.02).addScaledVector(A.up, -0.03); P.H[1] = hs(p, A.up.clone().add(A.fwd.clone().multiplyScalar(-0.25)), A.fwd.clone().negate(), POSE.point); },
    },
    // 손바닥으로 탁 치기 (할리갈리 종, 카드 넘기기). target = 칠 곳(월드), hand = 0 왼손 / 1 오른손
    hit: {
      dur: () => 0.5, blend: 0.04, hits: () => [0.1],
      body(P, t, o) { const tg = resolve(o.target); if (tg) { P.look = tg; P.lookK = 2.5; } P.lean += 0.14 * Math.sin(PI * clamp(t / 0.5, 0, 1)); P.face.angry = 0.4; P.face.a = t < 0.2 ? 0.5 : -1; },
      hands(P, t, o, A) {
        const tg = resolve(o.target); if (!tg) return;
        const i = o.hand != null ? o.hand : 1, Sh = A.sh[i], d = seatOf(tg).sub(Sh), dist = Math.min(d.length(), reach * 0.97);
        d.normalize();
        const k = t < 0.1 ? easeOut(t / 0.1) : 1;
        const p = Sh.clone().addScaledVector(d, dist * (0.45 + 0.55 * k)); p.y += 0.05 * (1 - k) + 0.02;
        P.H[i] = hs(p, V3(i ? 0.2 : -0.2, 0, 1), V3(0, -1, 0), POSE.open);
      },
    },
    flinch: { dur: () => 0.4, blend: 0.03, body(P, t) { const k = Math.sin(PI * clamp(t / 0.4, 0, 1)); P.lean -= 0.1 * k; P.face.sorrow = 0.4; P.face.blink = 0.3; } },
    oops: {
      dur: () => 1.0,
      body(P) { P.face.sorrow = 0.5; P.face.a = 0.6; P.lean = baseLean * 0.5; },
      hands(P, t, o, A) { for (let i = 0; i < 2; i++) { const sx = i ? -1 : 1, w = i ? Math.cos(t * 6) : Math.sin(t * 6); P.H[i] = hs(V3(sx * 0.24, A.sh[i].y - 0.05 + w * 0.02, A.sh[i].z + Math.min(0.34, reach * 0.7)), V3(sx * 0.5, 0.3, 1), V3(0, 1, 0), POSE.open); } },
    },
  };
  function hitOpen(t, hits) { let m = 9; for (const h of hits) m = Math.min(m, Math.abs(t - h)); return 0.015 + 0.13 * Math.min(1, m / 0.11); }
  function clapHands(P, A, o, dy) {
    const y = A.sh[0].y - 0.1 + (dy || 0), z = A.sh[0].z + Math.min(0.28, reach * 0.6);
    P.H[0] = hs(V3(o + 0.012, y, z), V3(0, 0.5, 1), V3(-1, 0, 0), POSE.open);
    P.H[1] = hs(V3(-o - 0.012, y, z), V3(0, 0.5, 1), V3(1, 0, 0), POSE.open);
  }
  function armTo(P, A, tl, pose, recoil) {
    const i = tl.x > 0 ? 0 : 1, Sh = A.sh[i], d = tl.clone().sub(Sh).normalize();
    if (recoil) { d.y += recoil; d.normalize(); }
    P.H[i] = hs(Sh.clone().addScaledVector(d, reach * 0.9), d, V3(0, -1, 0), pose);
  }

  // ---- 자세를 뼈에 ----
  function applyBody(P, dt) {
    resetPose(R);
    R.body.position.set(T.x, T.y - P.drop, T.z);
    R.root.updateMatrixWorld(true);
    const sw = R.spine.length ? [0.4, 0.32, 0.28].slice(0, R.spine.length) : [];
    const tot = sw.reduce((a, b) => a + b, 0) || 1;
    R.spine.forEach((b, k) => { const w = sw[k] / tot; b.quaternion.multiply(seatEuler(P.lean * w - (k === R.spine.length - 1 ? P.breathe * 1.5 : 0), (P.twist + C.yaw * 0.3) * w, P.side * w)); });
    const hp = -C.pitch * 0.85 + P.pAdd + Math.sin(C.T * 1.1 + C.wob) * C.drunk * 0.08;
    const hy = C.yaw * 0.7 + P.yAdd, hr = P.roll;
    if (R.neck) R.neck.quaternion.multiply(seatEuler(hp * 0.35, hy * 0.35, hr * 0.35));
    if (R.head) R.head.quaternion.multiply(seatEuler(hp * (R.neck ? 0.65 : 1), hy * (R.neck ? 0.65 : 1), hr * (R.neck ? 0.65 : 1)));
    for (let i = 0; i < 2; i++) { C.shRaise[i] = damp(C.shRaise[i], P.shRaise[i], 14, dt); const sb = R.arms[i].sh; if (sb) sb.quaternion.multiply(seatEuler(0, 0, (i ? -1 : 1) * C.shRaise[i])); }
    R.tails.forEach((ch, k) => ch.forEach((b, j) => { b.quaternion.multiply(seatEuler(j ? -0.08 : -0.5, Math.sin(C.T * 1.3 + j * 0.6 + k) * 0.09, 0)); }));
    R.root.updateMatrixWorld(true);
    // 다리: 허벅지는 앞으로, 정강이는 바닥까지, 발은 앞으로
    const rq = R.root.getWorldQuaternion(new THREE.Quaternion());
    R.legs.forEach((L, i) => {
      if (!L.up || !L.lo || !L.foot) return;
      const sx = i ? -1 : 1;
      aimBone(L.up, L.lo, V3(sx * 0.12, -0.1, 1).applyQuaternion(rq));
      const knee = seatOf(L.lo.getWorldPosition(V3())), shin = L.lo.getWorldPosition(V3()).distanceTo(L.foot.getWorldPosition(V3()));
      const ankle = Math.max(0.05, (bp.LeftFoot ? bp.LeftFoot.y : 0.08) * s), drop = knee.y - ankle;
      const d = shin > drop && drop > 0 ? V3(sx * 0.03, -drop, Math.sqrt(shin * shin - drop * drop)) : V3(sx * 0.03, -1, 0.12);
      aimBone(L.lo, L.foot, d.applyQuaternion(rq));
      if (L.toe) aimBone(L.foot, L.toe, V3(0, -0.25, 1).applyQuaternion(rq));
    });
  }
  function applyArms(P, dt) {
    const poleBase = [V3(0.8, -1, -0.25), V3(-0.8, -1, -0.25)];
    for (let i = 0; i < 2; i++) {
      const h = P.H[i], a = R.arms[i];
      if (!a.up || !a.lo || !a.hand || !h) continue;
      solveArm(R, a, worldOf(h.p), dirWorld(h.f), dirWorld(h.n), dirWorld(poleBase[i]));
      curlFingers(a, dt, h.pose);
    }
  }
  function placeGlass(P) {
    if (!glass) return;
    const gs = P.glass;
    glass.liq.visible = gs.full !== false;
    if (gs.mode === 'hand' && R.arms[gs.i].hand) {
      const a = R.arms[gs.i], hq = a.hand.getWorldQuaternion(new THREE.Quaternion());
      const f = dirSeat(a.dL.clone().applyQuaternion(hq)), n = dirSeat(a.nL.clone().applyQuaternion(hq));
      const w = seatOf(a.hand.getWorldPosition(V3()));
      const up = gs.up.clone().normalize();
      glass.g.position.copy(w).addScaledVector(f, a.palm * 0.55).addScaledVector(n, 0.035).addScaledVector(up, -0.028);
      glass.g.quaternion.setFromUnitVectors(V3(0, 1, 0), up);
    } else if (gs.mode === 'lying') {
      glass.g.position.copy(GS).add(V3(0.02, 0.026, 0)); glass.g.quaternion.setFromUnitVectors(V3(0, 1, 0), V3(1, 0, 0.3).normalize());
    } else {
      glass.g.position.copy(GS); glass.g.quaternion.setFromAxisAngle(V3(0, 1, 0), C.T * (C.fid > 0.5 ? 1.6 : 0));
    }
  }
  function applyFace(P, dt) {
    const F = C.face, dr = C.drunk;
    if (C.T > C.blinkAt) { C.blinkAt = C.T + rnd(2.2, 5.5); C.blinkT = C.T; }
    let blink = clamp(dr * 0.45 + P.face.blink, 0, 1);
    if (C.T - C.blinkT < 0.13) blink = 1;
    let a = P.face.a >= 0 ? P.face.a : 0;
    if (C.T < C.talkUntil) a = Math.max(a, 0.35 + 0.65 * Math.abs(Math.sin(C.T * 17 + C.wob)));
    let joy = P.face.joy;
    if (C.T < C.laughUntil) { a = Math.max(a, 0.45 + 0.55 * Math.abs(Math.sin(C.T * 21))); joy = Math.max(joy, 0.9); }
    if (a === 0) a = dr * 0.12;
    F.blink = blink >= F.blink ? blink : damp(F.blink, blink, 30, dt);
    F.a = damp(F.a, a, 32, dt); F.joy = damp(F.joy, joy, 16, dt); F.angry = damp(F.angry, P.face.angry, 16, dt); F.sorrow = damp(F.sorrow, P.face.sorrow, 16, dt);
    const inf = R.mesh.morphTargetInfluences, dict = R.mesh.morphTargetDictionary;
    if (inf && dict) for (const k of ['blink', 'a', 'joy', 'angry', 'sorrow']) if (dict[k] != null) inf[dict[k]] = clamp(F[k], 0, 1);
    R.red.value = clamp(dr * 1.1 - 0.15, 0, 0.85);
    if (R.blushMat) R.blushMat.opacity = clamp(dr * 0.6 - 0.05, 0, 0.45);
  }

  // ---- 섞기: 새 몸짓은 바로 시작하되 직전 자세에서 짧게 이어 붙여요 ----
  const snapOf = (P) => P && { lean: P.lean, side: P.side, twist: P.twist, pAdd: P.pAdd, yAdd: P.yAdd, roll: P.roll, drop: P.drop, H: P.H.map((h) => h && hs(h.p.clone(), h.f.clone(), h.n.clone(), h.pose)) };
  function blendBody(P, S, k) { if (!S) return; for (const key of ['lean', 'side', 'twist', 'pAdd', 'yAdd', 'roll', 'drop']) P[key] = lerp(S[key], P[key], k); }
  function blendHands(P, S, k) {
    if (!S) return;
    for (let i = 0; i < 2; i++) { const a = S.H[i], b = P.H[i]; if (!a || !b) continue; b.p = a.p.clone().lerp(b.p, k); b.f = a.f.clone().lerp(b.f, clamp(k, 0, 1)); b.n = a.n.clone().lerp(b.n, clamp(k, 0, 1)); if (b.f.lengthSq() < 1e-6) b.f.copy(a.f); if (b.n.lengthSq() < 1e-6) b.n.copy(a.n); }
  }

  const handle = {
    key: def.key, def, object3D: R.root, glass: glass && glass.g, scale: s,
    headW: V3(), topW: V3(), chestW: V3(), onHit: null,
    get anim() { return C.g ? C.g.name : 'idle'; },
    play(name, o = {}) {
      let nm = name, extra = null;
      if (ALIAS[nm]) { extra = ALIAS[nm][1]; nm = ALIAS[nm][0]; }
      const G = GEST[nm] || GEST.idle;
      if (!GEST[nm]) nm = 'idle';
      const op = Object.assign({}, extra || {}, o);
      C.snap = snapOf(C.lastP);
      if (nm === 'idle') { C.g = null; C.endAt = C.T; return 0; }
      const dur = op.dur != null ? op.dur : G.dur(op);
      C.g = { name: nm, G, o: op, t: 0, dur, hold: op.hold || dur === 0 || (op.dur == null && HOLD[nm]), hits: G.hits ? G.hits(op) : [], hitN: 0 };
      if (op.target && (nm === 'point' || nm === 'gun')) { const tg = resolve(op.target); if (tg) C.lookSnap = true; }
      return dur;
    },
    stop() { return handle.play('idle'); },
    lookAt(t) { C.look = t || null; },
    setDrunk(v) { C.drunkT = clamp(+v || 0, 0, 1.2); },
    talk(sec) { C.talkUntil = C.T + (sec == null ? 0.5 : sec); },
    laugh(sec) { C.laughUntil = C.T + (sec == null ? 1 : sec); },
    handW(i, out) { const a = R.arms[i ? 1 : 0]; return a.hand ? a.hand.getWorldPosition(out || V3()) : (out || V3()); },
    setVisible(v) { R.root.visible = !!v; },
    update(dt) {
      dt = clamp(+dt || 0, 0, 0.1); C.dt = dt; C.T += dt;
      C.drunk = damp(C.drunk, C.drunkT, 2, dt);
      let bk = 1;
      if (C.g) {
        C.g.t += dt;
        const g = C.g;
        while (g.hitN < g.hits.length && g.t >= g.hits[g.hitN]) { const kind = hitKind(g.name); if (handle.onHit) { try { handle.onHit(kind, g.hitN); } catch (e) { /* 소리 실패는 무시 */ } } g.hitN++; }
        if (!g.hold && g.t > g.dur) { C.snap = snapOf(C.lastP); C.g = null; C.endAt = C.T; }
        else { const bt = g.G.blend || 0.08; bk = g.t >= bt ? 1 : (g.G.back ? easeBack : easeOut)(clamp(g.t / bt, 0, 1)); }
      }
      if (!C.g) bk = easeOut(clamp((C.T - C.endAt) / 0.16, 0, 1));
      const P = basePose();
      const g = C.g;
      if (g && g.G.body) g.G.body(P, g.t, g.o);
      // 어디를 볼지
      R.root.updateMatrixWorld(true);
      let lw = P.look ? (P.look.isVector3 ? P.look : resolve(P.look)) : resolve(C.look);
      if (!lw) {
        if (C.T > C.gazeAt) { C.gazeAt = C.T + rnd(1.1, 3.4); C.gaze.set(rnd(-0.6, 0.6), rnd(0.85, 1.25), rnd(0.9, 1.6)); }
        lw = worldOf(C.gaze);
      }
      const hc = toSeat(A0.eyes), tl = seatOf(lw).sub(hc);
      const ty = clamp(Math.atan2(tl.x, tl.z), -1.3, 1.3), tp = clamp(Math.atan2(tl.y, Math.hypot(tl.x, tl.z)), -0.6, 0.6);
      const kk = 7 * C.turn * (P.lookK || 1) * (C.lookSnap ? 2 : 1); C.lookSnap = false;
      if (g && g.name === 'slump') { C.yaw = damp(C.yaw, 0, 3, dt); C.pitch = damp(C.pitch, 0, 3, dt); }
      else { C.yaw = damp(C.yaw, ty, kk, dt); C.pitch = damp(C.pitch, tp, kk, dt); }
      blendBody(P, C.snap, bk);
      applyBody(P, dt);
      const A = anchors();
      restHands(P);
      if (g && g.G.hands) g.G.hands(P, g.t, g.o, A);
      blendHands(P, C.snap, bk);
      applyArms(P, dt);
      placeGlass(P);
      applyFace(P, dt);
      C.lastP = P;
      R.root.updateMatrixWorld(true);
      if (R.head) { R.head.localToWorld(handle.headW.set((A0.eyes.x - bp.Head.x), (A0.eyes.y - bp.Head.y) * 0.6, (A0.headCZ - bp.Head.z))); R.head.localToWorld(handle.topW.set(0, (A0.top.y - bp.Head.y) + 0.05, (A0.headCZ - bp.Head.z))); }
      handle.chestW.copy(worldOf(A.chest));
    },
    dispose() { R.root.removeFromParent(); R.mat.dispose(); if (R.blushMat) R.blushMat.dispose(); },
  };
  R.root.userData.char = handle;
  handle.update(0);
  return handle;
}

// ---------------------------------------------------------------------
// 1인칭 두 팔: 혼자면 사람 팔(hands.glb), 온라인이면 내 동물 모델의 팔만 잘라 써요
// ---------------------------------------------------------------------
export function makeHands(key, opts = {}) {
  const useHuman = key == null || key === '나' || key === '' || !CHARS.some((c) => c.key === key || c.species === key);
  const M = modelOf(useHuman ? HANDS.file : CHARS[charIndex(key)].file), bp = M.bp;
  const SH = [V3(0.19, 0.98, 0.12), V3(-0.19, 0.98, 0.12)];   // 게임의 내 어깨 자리
  const armLen = bp.LeftArm.distanceTo(bp.LeftForeArm) + bp.LeftForeArm.distanceTo(bp.LeftHand);
  const s = (opts.reach || 0.62) / Math.max(0.1, armLen);
  const mid = bp.LeftArm.clone().add(bp.RightArm || V3(-bp.LeftArm.x, bp.LeftArm.y, bp.LeftArm.z)).multiplyScalar(0.5);
  const T = V3(s * mid.x, 0.98 - s * mid.y, 0.12 + s * mid.z);
  const R = buildRig(M, s, T, { shadow: false });
  R.mesh.castShadow = false;
  if (!useHuman) {   // 팔 삼각형만 남기기 (몸, 머리는 안 그려요)
    const src = R.mesh.geometry, idx = src.index, keep = [];
    for (let k = 0; k < idx.count; k += 3) { const a = idx.getX(k), b = idx.getX(k + 1), c = idx.getX(k + 2); if (M.armDom[a] && M.armDom[b] && M.armDom[c]) keep.push(a, b, c); }
    const g = new THREE.BufferGeometry();
    for (const n in src.attributes) g.setAttribute(n, src.attributes[n]);
    g.setIndex(keep);
    R.mesh.geometry = g;
  }
  const tableY = opts.tableY != null ? opts.tableY : TABLE_Y, tableZ = opts.tableZ != null ? opts.tableZ : ME_TABLE_Z;
  const TY = tableY + 0.048, GS = V3(-0.075, tableY, tableZ + 0.17);
  const glass = opts.glass === false ? null : glassMesh();
  if (glass) R.root.add(glass.g);
  const C = { t: 0, T: 0, g: null, snap: null, endAt: -9, lastP: null, drunk: 0, drunkT: 0, fid: 0, eye: V3(0, 1.24, -0.06) };
  const seatOf = (w) => R.root.worldToLocal(w.clone());
  const worldOf = (p) => R.root.localToWorld(p.clone());
  const dirWorld = (d) => d.clone().applyQuaternion(R.root.getWorldQuaternion(_q2)).normalize();
  const dirSeat = (d) => d.clone().applyQuaternion(R.root.getWorldQuaternion(_q2).invert()).normalize();
  const resolve = (t) => { if (!t) return null; if (typeof t === 'function') { const v = t(); return v ? v.clone() : null; } if (t.isVector3) return t.clone(); if (t.isObject3D) return t.getWorldPosition(V3()); if (t.headW && t.headW.isVector3) return t.headW.clone(); return null; };
  const holdAt = (g, f, n) => g.clone().addScaledVector(f.clone().normalize(), -R.arms[1].palm * 0.55).addScaledVector(n.clone().normalize(), -0.035);
  const toward = (i, tg, pose, recoil) => { const d = seatOf(tg).sub(SH[i]).normalize(); if (recoil) { d.y += recoil; d.normalize(); } return hs(SH[i].clone().addScaledVector(d, 0.58), d, V3(0, -1, 0), pose); };
  const hitOpen = (t, hits) => { let m = 9; for (const h of hits) m = Math.min(m, Math.abs(t - h)); return 0.015 + 0.12 * Math.min(1, m / 0.11); };
  const clapH = (P, o, y) => { P.H[0] = hs(V3(o + 0.012, y, 0.5), V3(0, 0.55, 1), V3(-1, 0, 0), POSE.open); P.H[1] = hs(V3(-o - 0.012, y, 0.5), V3(0, 0.55, 1), V3(1, 0, 0), POSE.open); };
  const G = {
    fingers: { dur: () => 0.55, f(P, t, o) { const d = clamp(o.n == null ? 1 : o.n | 0, 0, 10); P.H[1] = hs(V3(-0.1, 1.06, 0.5), V3(0, 1, 0.15), V3(0, 0, 1), d === 0 ? POSE.fist : countPose(Math.min(5, d))); if (d > 5) P.H[0] = hs(V3(0.1, 1.06, 0.5), V3(0, 1, 0.15), V3(0, 0, 1), countPose(d - 5)); } },
    clap: { dur: (o) => 0.24 + Math.max(1, o.n || 1) * 0.13, blend: 0.05, hits: (o) => { const h = []; for (let k = 0; k < Math.max(1, o.n || 1); k++) h.push(0.05 + k * 0.13); return h; }, f(P, t, o) { const n = Math.max(1, o.n || 1), last = 0.05 + (n - 1) * 0.13; clapH(P, t <= last + 0.065 ? 0.012 + 0.1 * Math.abs(Math.sin(PI * (t - 0.05) / 0.13)) : 0.09, 0.98); } },
    clapSmall: { dur: () => 0.8, f(P, t) { clapH(P, 0.012 + 0.05 * Math.abs(Math.sin(t * 26)), 0.96); } },
    chant: { dur: () => 1.3, hits: () => [0, 0.17, 0.5, 0.67, 1.0, 1.17], f(P, t) { clapH(P, hitOpen(t, [0, 0.17, 0.5, 0.67, 1.0, 1.17]), 0.98); } },
    chant369: { dur: () => 1.8, hits: () => [0.35, 0.7, 1.3, 1.65], f(P, t) { clapH(P, hitOpen(t, [0.35, 0.7, 1.3, 1.65]), 0.98); } },
    armsUp: { dur: () => 1.2, f(P) { const t = C.T; P.H[0] = hs(V3(0.22, 1.25 + Math.sin(t * 11) * 0.03, 0.5), V3(0.2, 1, 0.2), V3(0, 0, 1), POSE.open); P.H[1] = hs(V3(-0.22, 1.25 + Math.cos(t * 11) * 0.03, 0.5), V3(-0.2, 1, 0.2), V3(0, 0, 1), POSE.open); } },
    gun: {
      dur: (o) => (o.shot ? 0.5 : 0.7), back: true, hits: (o) => (o.shot ? [0] : []),
      f(P, t, o) { const tg = resolve(o.target); if (tg) { const tl = seatOf(tg), i = tl.x > 0 ? 0 : 1; P.H[i] = toward(i, tg, POSE.gun, o.shot && t < 0.14 ? 0.5 * (1 - t / 0.14) : 0); return; } P.H[0] = hs(V3(0.15, 0.98, 0.52), V3(0.15, 0.5, 0.85), V3(0, -0.8, 0.3), POSE.gun); P.H[1] = hs(V3(-0.15, 0.98, 0.52), V3(-0.15, 0.5, 0.85), V3(0, -0.8, 0.3), POSE.gun); },
    },
    aim: { dur: () => 0, f(P, t, o) { const d = V3(Math.sin(C.T * 1.7) * 0.35 - (o.yaw || 0) * 1.2, 0.12, 1).normalize(); P.H[1] = hs(SH[1].clone().add(V3(0.08, 0, 0)).addScaledVector(d, 0.58), d, V3(0, -1, 0), POSE.gun); } },
    point: { dur: () => 0.9, back: true, f(P, t, o) { const tg = resolve(o.target); if (tg) { const i = seatOf(tg).x > 0 ? 0 : 1; P.H[i] = toward(i, tg, POSE.point, 0); } } },
    duck: { dur: () => 0.7, blend: 0.05, f(P) { const e = C.eye; P.H[0] = hs(V3(0.08, e.y - 0.27, e.z + 0.34), V3(-0.7, 0.5, 0.5), V3(0, -0.3, -1), POSE.open); P.H[1] = hs(V3(-0.08, e.y - 0.25, e.z + 0.36), V3(0.7, 0.5, 0.5), V3(0, -0.3, -1), POSE.open); } },
    oops: { dur: () => 1.0, f(P, t) { P.H[0] = hs(V3(0.26, 0.9 + Math.sin(t * 6) * 0.02, 0.56), V3(0.5, 0.2, 1), V3(0, 1, 0), POSE.open); P.H[1] = hs(V3(-0.26, 0.9 + Math.cos(t * 6) * 0.02, 0.56), V3(-0.5, 0.2, 1), V3(0, 1, 0), POSE.open); } },
    drink: {
      dur: () => 1.0, hits: () => [0.5],
      f(P, t) { const e = C.eye, k1 = ease(clamp(t / 0.35, 0, 1)), f = V3(0.3, 0.3, 1).normalize(), n = V3(1, 0, 0); const g = V3(e.x, e.y - 0.075, e.z + 0.13); P.H[1] = hs(holdAt(GS.clone().add(V3(0, 0.035, 0)), f, n).lerp(holdAt(g, f, n), k1), f, n, POSE.hold); const a = 1.6 * ease(clamp((t - 0.3) / 0.35, 0, 1)); P.glass = { mode: 'hand', i: 1, up: V3(0, Math.cos(a), -Math.sin(a)), full: t < 0.6 }; },
    },
    flip: { dur: () => 1.2, f(P, t) { const e = C.eye; P.H[1] = hs(V3(-0.06 + Math.sin(t * 9) * 0.015, e.y - 0.02, e.z + 0.42), V3(0, 1, 0.2), V3(1, 0, 0), POSE.hold); P.glass = { mode: 'hand', i: 1, up: V3(Math.sin(t * 9) * 0.15, -1, 0), full: false }; } },
    toast: { dur: () => 1.2, f(P) { P.H[1] = hs(V3(-0.04, 0.98, 0.92), V3(0, 0.3, 1), V3(1, 0, 0), POSE.hold); P.glass = { mode: 'hand', i: 1, up: V3(0, 1, 0.25), full: true }; } },
    laughSlam: {
      dur: (o) => (o.angry ? 0.8 : 1.0), blend: 0.05, hits: (o) => (o.angry ? [0.12, 0.45] : [0.14, 0.42, 0.7]),
      f(P, t, o) { const h0 = o.angry ? 0.12 : 0.14, per = o.angry ? 0.33 : 0.28, last = o.angry ? 0.45 : 0.7; let h = t < h0 ? Math.sin(PI * t / h0) : t <= last ? Math.sin(PI * (((t - h0) / per) % 1)) : 0; h = 0.2 * Math.pow(Math.max(0, h), 0.7); P.H[1] = hs(V3(-0.16, TY + h, tableZ + 0.1), V3(0.2, 0, 1), V3(0, -1, 0), o.angry ? POSE.fist : POSE.open); if (o.angry) P.H[0] = hs(V3(0.16, TY + h, tableZ + 0.1), V3(-0.2, 0, 1), V3(0, -1, 0), POSE.fist); },
    },
    headClutch: { dur: () => 1.4, f(P, t) { const e = C.eye; for (let i = 0; i < 2; i++) { const sx = i ? -1 : 1; P.H[i] = hs(V3(sx * 0.16, e.y + 0.02, e.z + 0.06), V3(0, 1, 0.3), V3(-sx, 0, 0), POSE.open); } } },
    faceDown: { dur: () => 1.6, f(P) { P.H[0] = hs(V3(0.04, TY, tableZ + 0.06), V3(-1, 0, 0.2), V3(0, -1, 0), POSE.rest); P.H[1] = hs(V3(-0.05, TY + 0.02, tableZ + 0.1), V3(1, 0, 0.2), V3(0, -1, 0), POSE.rest); } },
    slump: { dur: () => 0, f(P) { P.H[0] = hs(V3(0.2, TY - 0.02, tableZ + 0.04), V3(-0.3, 0, 1), V3(0, -1, 0), POSE.open); P.H[1] = hs(V3(-0.2, TY - 0.02, tableZ + 0.04), V3(0.3, 0, 1), V3(0, -1, 0), POSE.open); P.glass = { mode: 'lying' }; } },
    think: { dur: () => 1.2, f(P) { const e = C.eye; P.H[1] = hs(V3(-0.05, e.y - 0.2, e.z + 0.3), V3(0, 1, 0.1), V3(0, 0, -1), POSE.fist); } },
    smirk: { dur: () => 0.9, f(P, t) { P.H[1] = hs(V3(-0.14, 0.95 + 0.05 * Math.abs(Math.sin(t * 10)), 0.5), V3(0, 1, 0.2), V3(0, 0, 1), POSE.fist); } },
    tense: { dur: () => 0, f(P) { P.H[0].p.z -= 0.04; P.H[1] = hs(V3(-0.13, TY, tableZ + 0.06), V3(0.3, 0, 1), V3(0, -1, 0), POSE.rest); } },
    turnTo: { dur: () => 1.2, f() {} },
    glasses: { dur: () => 0.8, f() {} },
    hit: {
      dur: () => 0.45, blend: 0.03, hits: () => [0.09],
      f(P, t, o) {
        const tg = resolve(o.target); if (!tg) return;
        const i = o.hand != null ? o.hand : 1, Sh = SH[i], d = seatOf(tg).sub(Sh), dist = Math.min(d.length(), 0.6);
        d.normalize();
        const k = t < 0.09 ? easeOut(t / 0.09) : 1;
        const p = Sh.clone().addScaledVector(d, dist * (0.45 + 0.55 * k)); p.y += 0.04 * (1 - k) + 0.015;
        P.H[i] = hs(p, V3(i ? 0.25 : -0.25, -0.1, 1), V3(0, -1, 0), POSE.open);
      },
    },
    flinch: { dur: () => 0.4, blend: 0.03, f(P, t) { const k = Math.sin(PI * clamp(t / 0.4, 0, 1)); for (const h of P.H) { if (!h) continue; h.p = h.p.clone(); h.p.z -= 0.12 * k; h.p.y += 0.05 * k; } } },
  };
  const handle = {
    key: useHuman ? '나' : key, object3D: R.root, glass: glass && glass.g, onHit: null,
    get anim() { return C.g ? C.g.name : 'idle'; },
    setEye(v) { if (v) C.eye.copy(v); },
    setDrunk(v) { C.drunkT = clamp(+v || 0, 0, 1.2); },
    lookAt() {}, talk() {}, laugh() {},
    handW(i, out) { const a = R.arms[i ? 1 : 0]; return a.hand.getWorldPosition(out || V3()); },
    setVisible(v) { R.root.visible = !!v; },
    play(name, o = {}) {
      let nm = name, extra = null;
      if (ALIAS[nm]) { extra = ALIAS[nm][1]; nm = ALIAS[nm][0]; }
      const g = G[nm];
      C.snap = C.lastP && { H: C.lastP.H.map((h) => h && hs(h.p.clone(), h.f.clone(), h.n.clone(), h.pose)) };
      if (!g) { C.g = null; C.endAt = C.T; return 0; }
      const op = Object.assign({}, extra || {}, o), dur = op.dur != null ? op.dur : g.dur(op);
      C.g = { name: nm, G: g, o: op, t: 0, dur, hold: op.hold || dur === 0 || (op.dur == null && HOLD[nm]), hits: g.hits ? g.hits(op) : [], hitN: 0 };
      return dur;
    },
    stop() { return handle.play('idle'); },
    update(dt) {
      dt = clamp(+dt || 0, 0, 0.1); C.T += dt; C.drunk = damp(C.drunk, C.drunkT, 2, dt);
      let bk = 1;
      if (C.g) {
        const g = C.g; g.t += dt;
        while (g.hitN < g.hits.length && g.t >= g.hits[g.hitN]) { const kind = hitKind(g.name); if (handle.onHit) { try { handle.onHit(kind, g.hitN); } catch (e) { /* 무시 */ } } g.hitN++; }
        if (!g.hold && g.t > g.dur) { C.snap = C.lastP && { H: C.lastP.H.map((h) => h && hs(h.p.clone(), h.f.clone(), h.n.clone(), h.pose)) }; C.g = null; C.endAt = C.T; }
        else { const bt = g.G.blend || 0.08; bk = g.t >= bt ? 1 : (g.G.back ? easeBack : easeOut)(clamp(g.t / bt, 0, 1)); }
      }
      if (!C.g) bk = easeOut(clamp((C.T - C.endAt) / 0.16, 0, 1));
      const t = C.T, dr = C.drunk, sw = Math.sin(t * 0.8) * dr * 0.025, sw2 = Math.cos(t * 0.63) * dr * 0.02;
      C.fid = damp(C.fid, clamp(Math.sin(t * 0.29 + 1) * 2 + 0.3, 0, 1), 3, dt);
      const P = { H: [null, null], glass: { mode: 'table' } };
      P.H[0] = hs(V3(0.17 + sw, TY, tableZ + 0.08), V3(-0.35, 0, 1), V3(0, -1, 0), POSE.rest);
      const f1 = V3(lerp(0.3, 0.9, C.fid), 0, 1).normalize(), n1 = V3(lerp(0, 0.8, C.fid), -1, 0).normalize();
      P.H[1] = hs(V3(-0.18 + sw2, TY, tableZ + 0.08).lerp(holdAt(GS.clone().add(V3(0, 0.035, 0)), f1, n1), C.fid * 0.85), f1, n1, C.fid > 0.5 ? POSE.hold : POSE.rest);
      if (C.g) C.g.G.f(P, C.g.t, C.g.o);
      if (C.snap) for (let i = 0; i < 2; i++) { const a = C.snap.H[i], b = P.H[i]; if (a && b) { b.p = a.p.clone().lerp(b.p, bk); b.f = a.f.clone().lerp(b.f, clamp(bk, 0, 1)); b.n = a.n.clone().lerp(b.n, clamp(bk, 0, 1)); if (b.f.lengthSq() < 1e-6) b.f.copy(a.f); if (b.n.lengthSq() < 1e-6) b.n.copy(a.n); } }
      resetPose(R);
      R.root.updateMatrixWorld(true);
      // 어깨를 게임의 내 어깨 자리로 옮기고 팔을 풀어요
      for (let i = 0; i < 2; i++) { const a = R.arms[i]; if (!a.up || !a.up.parent) continue; a.up.position.copy(a.up.parent.worldToLocal(worldOf(SH[i]))); }
      R.root.updateMatrixWorld(true);
      const poleBase = [V3(0.8, -1, -0.25), V3(-0.8, -1, -0.25)];
      for (let i = 0; i < 2; i++) { const h = P.H[i], a = R.arms[i]; if (!h || !a.up || !a.lo || !a.hand) continue; solveArm(R, a, worldOf(h.p), dirWorld(h.f), dirWorld(h.n), dirWorld(poleBase[i])); curlFingers(a, dt, h.pose); }
      if (glass) {
        const gs = P.glass; glass.liq.visible = gs.full !== false;
        if (gs.mode === 'hand') { const a = R.arms[gs.i], hq = a.hand.getWorldQuaternion(new THREE.Quaternion()); const f = dirSeat(a.dL.clone().applyQuaternion(hq)), n = dirSeat(a.nL.clone().applyQuaternion(hq)); const up = gs.up.clone().normalize(); glass.g.position.copy(seatOf(a.hand.getWorldPosition(V3()))).addScaledVector(f, a.palm * 0.55).addScaledVector(n, 0.035).addScaledVector(up, -0.028); glass.g.quaternion.setFromUnitVectors(V3(0, 1, 0), up); }
        else if (gs.mode === 'lying') { glass.g.position.copy(GS).add(V3(0.02, 0.026, 0)); glass.g.quaternion.setFromUnitVectors(V3(0, 1, 0), V3(1, 0, 0.3).normalize()); }
        else { glass.g.position.copy(GS); glass.g.quaternion.setFromAxisAngle(V3(0, 1, 0), t * (C.fid > 0.5 ? 1.6 : 0)); }
      }
      R.red.value = 0;
      C.lastP = P;
      R.root.updateMatrixWorld(true);
    },
    dispose() { R.root.removeFromParent(); R.mat.dispose(); },
  };
  R.root.userData.hands = handle;
  handle.update(0);
  return handle;
}
