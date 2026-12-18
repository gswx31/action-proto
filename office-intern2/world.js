// 사무실 짓기: 바닥, 벽, 가구(무료 모델), 선반 칸, 문, 길찾기 격자, 빛
import { THREE, R, W, G, P, PRODUCTS, GOODS, U, bus } from './core.js';
import { productGeo, productMats, productMesh, boxLabelTex, monsterCanvas } from './goods.js';

const V3 = THREE.Vector3;
const FONT = '"Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",system-ui,sans-serif';
const HIDE = new THREE.MeshBasicMaterial({ visible: false });
const tmpV = new V3(), tmpV2 = new V3(), tmpBox = new THREE.Box3();

// ---------- 그림(캔버스) 재질 ----------
function cv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function tex(c, rx, ry) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx || 1, ry || 1); t.anisotropy = R.mobile ? 2 : 8; return t; }
function speckle(g, w, h, n, col, a, s) { g.fillStyle = col; for (let i = 0; i < n; i++) { g.globalAlpha = Math.random() * a; const r = Math.random() * s + 0.5; g.fillRect(Math.random() * w, Math.random() * h, r, r); } g.globalAlpha = 1; }
const T = {};
function makeTextures() {
  // 사무실 카펫 타일 (50cm)
  let c = cv(512, 512), g = c.getContext('2d');
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const v = 88 + ((i + j) % 2) * 8 + Math.random() * 4; g.fillStyle = `rgb(${v - 14},${v - 4},${v + 6})`; g.fillRect(i * 128, j * 128, 128, 128); g.strokeStyle = 'rgba(255,255,255,0.05)'; for (let k = 0; k < 30; k++) { g.beginPath(); const y = j * 128 + k * 4.3; if ((i + j) % 2) { g.moveTo(i * 128, y); g.lineTo(i * 128 + 128, y); } else { g.moveTo(i * 128 + k * 4.3, j * 128); g.lineTo(i * 128 + k * 4.3, j * 128 + 128); } g.stroke(); } }
  speckle(g, 512, 512, 9000, '#000', 0.25, 1.4); speckle(g, 512, 512, 4000, '#fff', 0.12, 1.2);
  g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 2; for (let k = 0; k <= 4; k++) { g.beginPath(); g.moveTo(k * 128, 0); g.lineTo(k * 128, 512); g.moveTo(0, k * 128); g.lineTo(512, k * 128); g.stroke(); }
  T.carpet = c;
  // 바닥 타일 (60cm, 밝은 회베이지)
  c = cv(512, 512); g = c.getContext('2d');
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const v = 214 + Math.random() * 8; g.fillStyle = `rgb(${v},${v - 4},${v - 12})`; g.fillRect(i * 256, j * 256, 256, 256); }
  speckle(g, 512, 512, 6000, '#7a6a55', 0.18, 2); speckle(g, 512, 512, 2500, '#fff', 0.2, 2);
  g.fillStyle = 'rgba(90,80,70,0.55)'; for (let k = 0; k <= 2; k++) { g.fillRect(k * 256 - 2, 0, 4, 512); g.fillRect(0, k * 256 - 2, 512, 4); }
  T.vinyl = c;
  // 창고 시멘트
  c = cv(512, 512); g = c.getContext('2d'); g.fillStyle = '#9c9a95'; g.fillRect(0, 0, 512, 512);
  for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '60,60,60' : '230,230,225'},0.05)`; g.beginPath(); g.arc(Math.random() * 512, Math.random() * 512, 20 + Math.random() * 90, 0, 7); g.fill(); }
  speckle(g, 512, 512, 12000, '#333', 0.25, 1.6); g.fillStyle = 'rgba(40,40,40,0.4)'; g.fillRect(0, 0, 512, 2); g.fillRect(0, 0, 2, 512);
  T.concrete = c;
  // 벽 (흰 페인트)
  c = cv(256, 256); g = c.getContext('2d'); g.fillStyle = '#ecebe6'; g.fillRect(0, 0, 256, 256); speckle(g, 256, 256, 5000, '#b8b4aa', 0.12, 1.5); T.wall = c;
  // 천장 텍스 (60cm)
  c = cv(256, 256); g = c.getContext('2d'); g.fillStyle = '#f3f2ee'; g.fillRect(0, 0, 256, 256); speckle(g, 256, 256, 3000, '#9a968c', 0.35, 1.3);
  g.fillStyle = '#c9c6bd'; g.fillRect(0, 0, 256, 5); g.fillRect(0, 0, 5, 256); T.ceil = c;
  // 칸막이 천
  c = cv(128, 128); g = c.getContext('2d'); g.fillStyle = '#6f7f91'; g.fillRect(0, 0, 128, 128); speckle(g, 128, 128, 3000, '#2b3440', 0.3, 1); speckle(g, 128, 128, 1500, '#c8d4e2', 0.15, 1); T.fabric = c;
  // 보도블록
  c = cv(256, 256); g = c.getContext('2d'); g.fillStyle = '#b9b2a6'; g.fillRect(0, 0, 256, 256);
  for (let j = 0; j < 4; j++) for (let i = 0; i < 2; i++) { const off = (j % 2) * 64; g.fillStyle = `rgb(${180 + Math.random() * 18},${172 + Math.random() * 14},${160 + Math.random() * 12})`; g.fillRect(i * 128 + off + 2, j * 64 + 2, 124, 60); g.fillRect(i * 128 + off - 256 + 2, j * 64 + 2, 124, 60); }
  speckle(g, 256, 256, 3000, '#555', 0.2, 1.4); T.paver = c;
  // 아스팔트
  c = cv(256, 256); g = c.getContext('2d'); g.fillStyle = '#3d3f43'; g.fillRect(0, 0, 256, 256); speckle(g, 256, 256, 9000, '#888', 0.25, 1.4); T.asphalt = c;
  // 길 건너 건물
  c = cv(1024, 512); g = c.getContext('2d');
  const shops = [['#2d6a4f', '편의점'], ['#9d0208', '분식 떡볶이'], ['#3a0ca3', 'PC방 24시'], ['#e85d04', '치킨'], ['#1d3557', '부동산'], ['#6c584c', '세탁소']];
  for (let k = 0; k < 6; k++) {
    const x = k * 171; g.fillStyle = ['#d8cfc4', '#c9b8a6', '#b7c4cf', '#d6d0c4', '#c4b7a6', '#cfd6d0'][k]; g.fillRect(x, 0, 171, 512);
    for (let f = 0; f < 3; f++) for (let w = 0; w < 3; w++) { g.fillStyle = '#5d7085'; g.fillRect(x + 16 + w * 52, 40 + f * 92, 38, 58); g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(x + 18 + w * 52, 42 + f * 92, 14, 54); }
    g.fillStyle = shops[k][0]; g.fillRect(x + 8, 318, 155, 50); g.fillStyle = '#fff'; g.font = '900 26px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(shops[k][1], x + 85, 344);
    g.fillStyle = '#3a4048'; g.fillRect(x + 14, 380, 143, 132); g.fillStyle = 'rgba(180,210,240,0.5)'; g.fillRect(x + 20, 386, 131, 120);
  }
  T.facade = c;
}
function mat(name, rx, ry, opts) {
  const t = tex(T[name], rx, ry);
  return new THREE.MeshStandardMaterial(Object.assign({ map: t, roughness: 0.9, metalness: 0 }, opts || {}));
}

// 글자 판(포스터, 표지판)
function signTex(w, h, draw) { const c = cv(w, h); draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
function plane(w, h, map, x, y, z, ry, opts) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial(Object.assign({ map, roughness: 0.7 }, opts || {})));
  m.position.set(x, y, z); m.rotation.y = ry || 0; m.receiveShadow = true; R.scene.add(m); return m;
}

// ---------- 기본 도형 ----------
// y0, y1: 높이 범위(던진 물건이 위로 넘어가거나 위에 올라앉게). air: 사람 길은 안 막는 높은 벽(문 위 상인방)
function addCollider(minX, maxX, minZ, maxZ, o) { o = o || {}; const c = { minX, maxX, minZ, maxZ, nav: o.nav !== false && !o.air, occ: !!o.occ, tag: o.tag, y0: o.y0 === undefined ? 0 : o.y0, y1: o.y1 === undefined ? 3 : o.y1, air: !!o.air }; W.colliders.push(c); return c; }
function boxMesh(w, h, d, material, x, y, z, o) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y + h / 2, z); m.castShadow = !(o && o.cast === false); m.receiveShadow = true;
  R.scene.add(m);
  if (!(o && o.col === false)) addCollider(x - w / 2, x + w / 2, z - d / 2, z + d / 2, Object.assign({}, o, { y0: y, y1: y + h }));
  if (o && o.block !== false) W.blockers.push(m);
  return m;
}
// 벽 한 토막 (축에 나란한 상자)
function wallBox(x0, x1, z0, z1, y0, y1, material) {
  const w = Math.abs(x1 - x0), d = Math.abs(z1 - z0), h = y1 - y0;
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); m.castShadow = true; m.receiveShadow = true; R.scene.add(m);
  W.blockers.push(m);
  if (y0 < 1.5) addCollider(Math.min(x0, x1), Math.max(x0, x1), Math.min(z0, z1), Math.max(z0, z1), { occ: y1 > 1.6, y0, y1 });
  else addCollider(Math.min(x0, x1), Math.max(x0, x1), Math.min(z0, z1), Math.max(z0, z1), { air: true, y0, y1 });
  return m;
}

// 모델 하나 놓기. o: {x,z,y,ry,h|w|d|len|s, tint:{matName:color}, col, ia, surf, pad}
function prop(name, o) {
  const src = R.protos[name];
  if (!src) return null;
  const inner = src.clone(true);
  inner.position.set(0, 0, 0); inner.rotation.set(0, 0, 0); inner.scale.set(1, 1, 1);
  inner.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(inner);
  const size = bb.getSize(new V3()), c = bb.getCenter(new V3());
  let s = o.s || 1;
  if (o.h) s = o.h / size.y; else if (o.w) s = o.w / size.x; else if (o.d) s = o.d / size.z; else if (o.len) s = o.len / Math.max(size.x, size.z);
  const sx = o.sx || s, sy = o.sy || s, sz = o.sz || s;
  inner.scale.set(sx, sy, sz);
  inner.position.set(-c.x * sx, -bb.min.y * sy, -c.z * sz);
  const grp = new THREE.Group(); grp.add(inner);
  grp.position.set(o.x || 0, o.y || 0, o.z || 0); grp.rotation.y = o.ry || 0;
  grp.userData.size = new V3(size.x * sx, size.y * sy, size.z * sz);
  inner.traverse((m) => {
    if (!m.isMesh) return;
    m.castShadow = o.cast !== false; m.receiveShadow = true;
    if (o.tint) {
      const arr = Array.isArray(m.material) ? m.material : [m.material];
      const out = arr.map((mm) => { const key = Object.keys(o.tint).find((k) => k === '*' || mm.name === k); if (!key) return mm; const n = mm.clone(); n.color = new THREE.Color(o.tint[key]); return n; });
      m.material = Array.isArray(m.material) ? out : out[0];
    }
    if (o.glow) {
      const arr = Array.isArray(m.material) ? m.material : [m.material];
      const out = arr.map((mm) => { const col = mm.color || new THREE.Color(1, 1, 1); if (col.r + col.g + col.b > 2.2) { const n = mm.clone(); n.emissive = new THREE.Color(0xfffaf0); n.emissiveIntensity = 1.6; return n; } return mm; });
      m.material = Array.isArray(m.material) ? out : out[0];
    }
  });
  (o.parent || R.scene).add(grp);
  grp.updateMatrixWorld(true);
  const wb = new THREE.Box3().setFromObject(grp);
  grp.userData.wb = wb;
  if (o.col !== false) { const p = o.pad || 0; grp.userData.col = addCollider(wb.min.x + p, wb.max.x - p, wb.min.z + p, wb.max.z - p, { occ: o.occ, nav: o.nav, y0: wb.min.y, y1: wb.max.y }); }
  if (o.ia) hitBox(wb, o.ia, o.hitPad);
  if (o.surf) surface(wb, o.surf === true ? wb.max.y : o.surf);
  return grp;
}
function hitBox(wb, ia, pad) {
  const p = pad || 0.02;
  const s = wb.getSize(new V3()); const c = wb.getCenter(new V3());
  const m = new THREE.Mesh(new THREE.BoxGeometry(s.x + p * 2, s.y + p * 2, s.z + p * 2), HIDE);
  m.position.copy(c); m.userData.ia = ia; R.scene.add(m); W.ia.push(m);
  return m;
}
function surface(wb, y) {
  const s = wb.getSize(new V3()); const c = wb.getCenter(new V3());
  const m = new THREE.Mesh(new THREE.BoxGeometry(s.x, 0.02, s.z), HIDE);
  m.position.set(c.x, y - 0.01, c.z); m.userData.ia = { t: 'surface' }; m.userData.surface = true; R.scene.add(m); W.ia.push(m);
  return m;
}
export { prop, hitBox };

// ---------- 선반 칸 ----------
// rack 프레임: origin(칸 중심, 판 윗면), right(판 길이 방향), fwd(통로 방향)
function makeSlot(zone, origin, right, fwd, w, d, maxH, name) {
  const slot = { id: 's' + W.slots.length, zone, name: name || '', origin: origin.clone(), right: right.clone().normalize(), fwd: fwd.clone().normalize(), w, d, maxH, p: null, n: 0, tag: null };
  slot.up = new V3(0, 1, 0);
  const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), HIDE);
  m.position.copy(origin).addScaledVector(slot.up, maxH / 2);
  m.rotation.y = Math.atan2(slot.fwd.x, slot.fwd.z);
  m.scale.set(w, maxH, d);
  m.userData.ia = { t: 'slot', ref: slot }; R.scene.add(m); W.ia.push(m);
  slot.hit = m;
  W.slots.push(slot);
  return slot;
}
// 물건별 칸 배치: 몇 줄, 몇 열, 몇 층
function layout(slot, pid) {
  const p = PRODUCTS[pid]; const dm = p.dims; const gap = 0.012;
  const cols = Math.max(1, Math.floor((slot.w - 0.03) / (dm[0] + gap)));
  const rows = Math.max(1, Math.floor((slot.d - 0.03) / (dm[2] + gap)));
  const layers = p.shape === 'flat' ? Math.max(1, Math.min(3, Math.floor((slot.maxH - 0.03) / dm[1]))) : 1;
  return { cols, rows, layers, cap: slot.zone === 'meet' ? 1 : Math.min(24, cols * rows * layers), gap };
}
export function slotCap(slot, pid) { return layout(slot, pid).cap; }
// L(oi2): 라운지 칸. show = 옛 쇼룸 선반(S1~S3), pan = 탕비실 선반(P1), fridge = 음료 냉장고, bar = 커피 바 재료 칸
// 넷 다 비어도 이름표에 물건 이름을 남김. 칸 이름(zone)은 다른 모듈이 쓰던 그대로 둠
export const LOUNGE_Z = { show: 1, pan: 1, fridge: 1, bar: 1 };
export const isLounge = (slot) => !!(slot && LOUNGE_Z[slot.zone]);
export function slotAccepts(slot, pid) {
  if (!pid || !PRODUCTS[pid]) return false;
  const p = PRODUCTS[pid], z = p.zone;
  if (slot.zone === 'meet') return pid === 'water';
  if (slot.zone === 'show' || slot.zone === 'pan') return z === 'lounge';
  if (slot.zone === 'fridge') return !!p.cold;
  return slot.zone === z;
}
// 상품마다 InstancedMesh 하나. 칸마다 그 상품 인스턴스 자리 한 토막(칸 정원만큼)을 잡아 두고,
// 칸이 바뀌면 그 토막만 다시 씀. 모자라면 두 배로 늘림
const INST0 = 96;
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
function ensureInst(pid) {
  if (W.insts[pid]) return W.insts[pid];
  const im = new THREE.InstancedMesh(productGeo(pid), productMats(pid), INST0);
  im.castShadow = true; im.receiveShadow = true; im.count = 0; im.frustumCulled = false;
  im.userData.blocks = new Map(); im.userData.free = []; im.userData.top = 0;
  R.scene.add(im); W.insts[pid] = im; return im;
}
function growInst(pid, need) {
  const old = W.insts[pid]; let cap = old.instanceMatrix.count; while (cap < need) cap *= 2;
  const im = new THREE.InstancedMesh(old.geometry, old.material, cap);
  im.instanceMatrix.array.set(old.instanceMatrix.array);
  im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; im.count = old.count; im.userData = old.userData;
  R.scene.remove(old); old.dispose(); R.scene.add(im); W.insts[pid] = im;
  return im;
}
function blockOf(s, pid) {
  let im = ensureInst(pid); const ud = im.userData;
  let b = ud.blocks.get(s); if (b) return b;
  const size = layout(s, pid).cap;
  const fi = ud.free.findIndex((f) => f.size >= size);
  if (fi >= 0) b = ud.free.splice(fi, 1)[0];
  else { if (ud.top + size > im.instanceMatrix.count) im = growInst(pid, ud.top + size); b = { start: ud.top, size }; ud.top += size; im.count = ud.top; }
  ud.blocks.set(s, b);
  return b;
}
function dropBlock(s, pid) {
  const im = W.insts[pid]; if (!im) return; const ud = im.userData; const b = ud.blocks.get(s); if (!b) return;
  for (let i = 0; i < b.size; i++) im.setMatrixAt(b.start + i, ZERO);
  im.instanceMatrix.addUpdateRange(b.start * 16, b.size * 16); im.instanceMatrix.needsUpdate = true;
  ud.blocks.delete(s); ud.free.push(b);
}
const mtx = new THREE.Matrix4(), qtmp = new THREE.Quaternion(), stmp = new V3(1, 1, 1), ptmp = new V3();
// 칸 안 i번째 물건 자리와 회전 (진열 연출이 그 자리로 날려 보낼 때도 씀)
export function slotItemAt(s, pid, i, pos, quat) {
  const L = layout(s, pid); const dm = PRODUCTS[pid].dims;
  const per = L.cols * L.rows; const layer = Math.floor(i / per), rem = i % per; const row = Math.floor(rem / L.cols), col = rem % L.cols;
  const lx = (col - (L.cols - 1) / 2) * (dm[0] + L.gap);
  const lz = s.d / 2 - 0.015 - dm[2] / 2 - row * (dm[2] + L.gap);
  pos.copy(s.origin).addScaledVector(s.right, lx).addScaledVector(s.fwd, lz); pos.y += layer * dm[1] + 0.002;
  // 줄은 반듯하게, 손으로 놓은 느낌만 아주 살짝(1도 안쪽)
  const jit = (((i * 7919 + s.id.length * 31) % 9) - 4) * 0.004;
  if (quat) quat.setFromAxisAngle(s.up, Math.atan2(s.fwd.x, s.fwd.z) + jit);
  return pos;
}
// 칸 하나만 다시 그림. 날아가는 중인 것(s.fly)은 아직 안 보임
function writeSlot(s, pid) {
  const b = blockOf(s, pid); const im = W.insts[pid];
  const show = s.p === pid ? Math.max(0, Math.min(b.size, s.n - (s.fly || 0))) : 0;
  for (let i = 0; i < b.size; i++) {
    if (i < show) { slotItemAt(s, pid, i, ptmp, qtmp); mtx.compose(ptmp, qtmp, stmp); im.setMatrixAt(b.start + i, mtx); }
    else im.setMatrixAt(b.start + i, ZERO);
  }
  im.instanceMatrix.addUpdateRange(b.start * 16, b.size * 16); im.instanceMatrix.needsUpdate = true;
}
export function refreshSlot(s) { if (s && s.p) writeSlot(s, s.p); }
export function refreshInst(pid) { if (!pid) return; for (const s of W.slots) if (s.p === pid) writeSlot(s, pid); }
export function slotSet(slot, pid, n) {
  const old = slot.p;
  slot.n = Math.max(0, n | 0);
  if (slot.fly && slot.fly > slot.n) slot.fly = slot.n;
  // 라운지 칸은 비어도 이름표에 물건 이름을 남김
  if (slot.n > 0) slot.p = pid; else if (!LOUNGE_Z[slot.zone]) slot.p = null; else slot.p = pid || old;
  if (old && old !== slot.p) dropBlock(slot, old);
  if (slot.p) writeSlot(slot, slot.p);
  tagRefresh(slot);
  bus.emit('slot', slot);
}
// 라운지 칸 이름표: 값 없이 물건 이름만. 비면 이름이 흐려지고 '비었어요'
const TAG_BAND = { show: '#2f9e44', pan: '#2f9e44', fridge: '#1c7ed6', bar: '#8b5e3c' };
export function tagRefresh(slot) {
  if (!LOUNGE_Z[slot.zone]) return;
  if (!slot.tag) {
    const c = cv(256, 96); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.049), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, emissive: 0x1a1a1a }));
    m.position.copy(slot.origin).addScaledVector(slot.fwd, slot.d / 2 + 0.012); m.position.y -= 0.03;
    m.rotation.y = Math.atan2(slot.fwd.x, slot.fwd.z);
    R.scene.add(m);
    slot.tag = { mesh: m, c, t };
  }
  const key = slot.p ? slot.p + ':' + (slot.n > 0 ? 1 : 0) : '-';
  if (slot.tag.key === key) return;
  slot.tag.key = key;
  const g = slot.tag.c.getContext('2d');
  g.fillStyle = '#fffdf6'; g.fillRect(0, 0, 256, 96);
  g.fillStyle = TAG_BAND[slot.zone] || '#2b2d42'; g.fillRect(0, 0, 256, 14);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  if (slot.p) {
    const out = slot.n <= 0;
    g.fillStyle = out ? '#a5a9ad' : '#222'; g.font = '800 ' + (PRODUCTS[slot.p].name.length > 4 ? 30 : 36) + 'px ' + FONT; g.fillText(PRODUCTS[slot.p].name, 128, out ? 44 : 56);
    if (out) { g.fillStyle = '#e8590c'; g.font = '800 22px ' + FONT; g.fillText('비었어요', 128, 78); }
  } else { g.font = '700 26px ' + FONT; g.fillStyle = '#b0b4b8'; g.fillText('빈 칸', 128, 56); }
  slot.tag.t.needsUpdate = true;
}
export function refreshAllTags() { for (const s of W.slots) if (LOUNGE_Z[s.zone]) tagRefresh(s); }

// rack 모델(금속 선반) 하나에 칸 6개 (3단 x 2)
function rackWithSlots(zone, x, z, ry, name, o) {
  const h = (o && o.h) || 2.0;
  const g = prop('rack', { x, z, ry, h, occ: true, pad: 0.02 });
  if (!g) return;
  const s = h / 2.444;
  const boards = [0.34, 0.98, 1.71].map((y) => y * s);
  const len = 2.127 * s, dep = 0.873 * s;
  const fwd = new V3(Math.cos(ry), 0, -Math.sin(ry));    // 모델 +x 쪽이 앞
  const right = new V3(Math.sin(ry), 0, Math.cos(ry));   // 모델 +z 쪽이 길이
  const levels = (o && o.levels) || boards.length;
  const list = [];
  for (let L = 0; L < levels; L++) for (let k = 0; k < 2; k++) {
    const off = (k - 0.5) * (len / 2);
    const org = new V3(x, boards[L] + 0.012, z).addScaledVector(right, off);
    list.push(makeSlot(zone, org, right, fwd, len / 2 - 0.05, dep - 0.08, (L < 2 ? boards[L + 1] - boards[L] : 0.45) - 0.06, name));
  }
  if (g.userData.col) g.userData.col.rack = { group: g, slots: list, base: g.rotation.y };
}

// ---------- 문 ----------
function door(x0, x1, z, name, o) {
  const w = Math.abs(x1 - x0), h = (o && o.h) || 2.1;
  const pivot = new THREE.Group(); pivot.position.set(Math.min(x0, x1), 0, z); R.scene.add(pivot);
  const glass = o && o.glass;
  const leafMat = glass ? new THREE.MeshStandardMaterial({ color: 0x9fc6e0, transparent: true, opacity: 0.32, roughness: 0.05, metalness: 0.3 }) : new THREE.MeshStandardMaterial({ color: (o && o.color) || 0xb58a5a, roughness: 0.6 });
  const leaf = new THREE.Mesh(new THREE.BoxGeometry(w - 0.04, h - 0.02, 0.045), leafMat); leaf.position.set(w / 2, h / 2, 0); leaf.castShadow = !glass; pivot.add(leaf);
  const frameMat = new THREE.MeshStandardMaterial({ color: glass ? 0x2b2f36 : 0x6b4a2b, roughness: 0.5, metalness: glass ? 0.6 : 0 });
  if (glass) { const fr = [[w - 0.02, 0.06, 0, h - 0.03], [w - 0.02, 0.1, 0, 0.05], [0.06, h, -w / 2 + 0.03, h / 2], [0.06, h, w / 2 - 0.03, h / 2]]; fr.forEach((f) => { const m = new THREE.Mesh(new THREE.BoxGeometry(f[0], f[1], 0.06), frameMat); m.position.set(w / 2 + f[2], f[3], 0); pivot.add(m); }); }
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.3, 0.12), new THREE.MeshStandardMaterial({ color: 0xc0c4c8, metalness: 0.8, roughness: 0.3 })); handle.position.set(w - 0.12, 1.0, 0); pivot.add(handle);
  // 잠긴 문 표지
  let lockSign = null;
  if (o && o.locked) {
    const t = signTex(256, 128, (g2) => { g2.fillStyle = '#ffd23f'; g2.fillRect(0, 0, 256, 128); g2.fillStyle = '#111'; for (let k = -2; k < 8; k++) { g2.save(); g2.translate(k * 40, 0); g2.rotate(0.6); g2.fillRect(0, -10, 14, 200); g2.restore(); } g2.fillStyle = '#fff'; g2.fillRect(18, 28, 220, 72); g2.fillStyle = '#c0392b'; g2.font = '900 34px ' + FONT; g2.textAlign = 'center'; g2.textBaseline = 'middle'; g2.fillText(o.lockText || '공사 중', 128, 64); });
    lockSign = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.31), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }));
    lockSign.position.set(w / 2, 1.45, -0.04); lockSign.rotation.y = Math.PI; pivot.add(lockSign);
    const s2 = lockSign.clone(); s2.position.z = 0.04; s2.rotation.y = 0; pivot.add(s2); lockSign.userData.twin = s2;
  }
  const dd = { name, x: (x0 + x1) / 2, z, w, pivot, open: 0, target: 0, locked: !!(o && o.locked), lockSign, dir: (o && o.dir) || 1, chime: !!(o && o.chime), wasOpen: false };
  dd.col = addCollider(Math.min(x0, x1), Math.max(x0, x1), z - 0.06, z + 0.06, { tag: 'door', y0: 0, y1: h });
  dd.col.nav = dd.locked; dd.col.door = dd;
  const hb = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.2), HIDE); hb.position.set(dd.x, h / 2, z); hb.userData.ia = { t: 'door', ref: dd }; R.scene.add(hb); W.ia.push(hb);
  W.doors.push(dd);
  return dd;
}
export function unlockDoor(name) {
  const d = W.doors.find((q) => q.name === name); if (!d || !d.locked) return;
  d.locked = false; d.col.nav = false;
  if (d.lockSign) { d.pivot.remove(d.lockSign); if (d.lockSign.userData.twin) d.pivot.remove(d.lockSign.userData.twin); d.lockSign = null; }
  navRebuild();
}

// ---------- 길찾기 격자 ----------
const NAV = { x0: -8.6, z0: -3.8, cs: 0.25, nx: 0, nz: 0, block: null };
function navRebuild() {
  NAV.nx = Math.ceil((8.6 - NAV.x0) / NAV.cs); NAV.nz = Math.ceil((14.2 - NAV.z0) / NAV.cs);
  const b = new Uint8Array(NAV.nx * NAV.nz); const inf = 0.24;
  for (const c of W.colliders) {
    if (!c.nav || c.dyn) continue;
    const i0 = Math.max(0, Math.floor((c.minX - inf - NAV.x0) / NAV.cs)), i1 = Math.min(NAV.nx - 1, Math.floor((c.maxX + inf - NAV.x0) / NAV.cs));
    const j0 = Math.max(0, Math.floor((c.minZ - inf - NAV.z0) / NAV.cs)), j1 = Math.min(NAV.nz - 1, Math.floor((c.maxZ + inf - NAV.z0) / NAV.cs));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) b[j * NAV.nx + i] = 1;
  }
  // 차도는 막음
  for (let j = 0; j < NAV.nz; j++) { const z = NAV.z0 + (j + 0.5) * NAV.cs; if (z < -3.4) for (let i = 0; i < NAV.nx; i++) b[j * NAV.nx + i] = 1; }
  NAV.block = b;
}
const cellOf = (x, z) => [Math.floor((x - NAV.x0) / NAV.cs), Math.floor((z - NAV.z0) / NAV.cs)];
const blocked = (i, j) => i < 0 || j < 0 || i >= NAV.nx || j >= NAV.nz || NAV.block[j * NAV.nx + i] === 1;
function nearestFree(i, j) {
  if (!blocked(i, j)) return [i, j];
  for (let r = 1; r < 12; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) { if (Math.abs(di) !== r && Math.abs(dj) !== r) continue; if (!blocked(i + di, j + dj)) return [i + di, j + dj]; }
  return null;
}
function los(ax, az, bx, bz) {
  const d = Math.hypot(bx - ax, bz - az); const n = Math.ceil(d / (NAV.cs * 0.5));
  for (let k = 1; k < n; k++) { const t = k / n; const c = cellOf(ax + (bx - ax) * t, az + (bz - az) * t); if (blocked(c[0], c[1])) return false; }
  return true;
}
export function findPath(x0, z0, x1, z1) {
  if (!NAV.block) return null;
  let s = cellOf(x0, z0), e = cellOf(x1, z1);
  s = nearestFree(s[0], s[1]); e = nearestFree(e[0], e[1]);
  if (!s || !e) return null;
  const nx = NAV.nx, N = nx * NAV.nz; const si = s[1] * nx + s[0], ei = e[1] * nx + e[0];
  const gS = new Float32Array(N).fill(1e9), from = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
  const heap = []; const push = (i, f) => { heap.push([f, i]); let k = heap.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; const t = heap[p]; heap[p] = heap[k]; heap[k] = t; k = p; } };
  const pop = () => { const top = heap[0]; const last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = k * 2 + 1, r = l + 1; let m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; const t = heap[m]; heap[m] = heap[k]; heap[k] = t; k = m; } } return top; };
  const hh = (i) => { const x = i % nx, y = (i / nx) | 0; const dx = Math.abs(x - e[0]), dy = Math.abs(y - e[1]); return Math.max(dx, dy) + 0.414 * Math.min(dx, dy); };
  gS[si] = 0; push(si, hh(si)); let found = false, iter = 0;
  while (heap.length && iter++ < 20000) {
    const cur = pop()[1]; if (closed[cur]) continue; closed[cur] = 1;
    if (cur === ei) { found = true; break; }
    const cx = cur % nx, cy = (cur / nx) | 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue; const x = cx + dx, y = cy + dy; if (blocked(x, y)) continue;
      if (dx && dy && (blocked(cx + dx, cy) || blocked(cx, cy + dy))) continue;
      const ni = y * nx + x; if (closed[ni]) continue;
      const ng = gS[cur] + (dx && dy ? 1.414 : 1);
      if (ng < gS[ni]) { gS[ni] = ng; from[ni] = cur; push(ni, ng + hh(ni)); }
    }
  }
  if (!found) return null;
  const cells = []; for (let i = ei; i !== -1; i = from[i]) cells.push(i); cells.reverse();
  const pts = cells.map((i) => [NAV.x0 + ((i % nx) + 0.5) * NAV.cs, NAV.z0 + (((i / nx) | 0) + 0.5) * NAV.cs]);
  pts[pts.length - 1] = [x1, z1];
  // 줄 당기기
  const out = [[x0, z0]]; let a = 0;
  while (a < pts.length - 1) { let b = pts.length - 1; while (b > a + 1 && !los(out[out.length - 1][0], out[out.length - 1][1], pts[b][0], pts[b][1])) b--; out.push(pts[b]); a = b; }
  out.shift();
  return out;
}

// ---------- 충돌 (플레이어) ----------
export function collide(x, z, r) {
  for (let it = 0; it < 2; it++) {
    for (const c of W.colliders) {
      if (c.air || (c.tag === 'door' && !c.door.locked)) continue;
      const cx = U.clamp(x, c.minX, c.maxX), cz = U.clamp(z, c.minZ, c.maxZ);
      const dx = x - cx, dz = z - cz; const d2 = dx * dx + dz * dz;
      if (d2 < r * r) {
        if (d2 > 1e-8) { const d = Math.sqrt(d2); x = cx + (dx / d) * r; z = cz + (dz / d) * r; }
        else { const l = x - c.minX, rr = c.maxX - x, f = z - c.minZ, b = c.maxZ - z; const m = Math.min(l, rr, f, b); if (m === l) x = c.minX - r; else if (m === rr) x = c.maxX + r; else if (m === f) z = c.minZ - r; else z = c.maxZ + r; }
      }
    }
  }
  return [U.clamp(x, -8.7, 8.7), U.clamp(z, -3.3, 13.85)];
}

// ---------- 빛 ----------
function lights() {
  const hemi = new THREE.HemisphereLight(0xe8efff, 0x8a7d6c, 1.05); R.scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff2dc, 2.4);
  sun.position.set(-5, 9, -10); sun.target.position.set(0, 0, 5); R.scene.add(sun); R.scene.add(sun.target);
  sun.castShadow = true; const sm = R.mobile ? 1024 : 2048; sun.shadow.mapSize.set(sm, sm);
  const sc = sun.shadow.camera; sc.left = -15; sc.right = 15; sc.top = 15; sc.bottom = -15; sc.near = 1; sc.far = 45;
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.radius = 3;
  W.lights = { hemi, sun, pts: [] };
  const P2 = [[-3.2, 2.6, 2.4, 16], [4.4, 2.6, 2.6, 16], [-4.2, 2.6, 7.2, 18], [5.4, 2.6, 7.4, 16], [-6, 2.6, 12, 12], [-1.5, 2.5, 12, 11], [3, 2.6, 12, 12], [6.5, 2.6, 12, 12]];
  const use = R.mobile ? [0, 2, 3, 5, 6] : [0, 1, 2, 3, 4, 5, 6, 7];
  for (const k of use) { const p = P2[k]; const l = new THREE.PointLight(0xfff6ea, p[3], 9.5, 1.6); l.position.set(p[0], p[1], p[2]); R.scene.add(l); W.lights.pts.push(l); }
  // 천장 형광등 모델
  const F = [[-5.5, 2.2], [-2.5, 2.2], [1.8, 2.2], [5.2, 2.2], [-5.5, 6.2], [-2.5, 6.2], [-5.5, 8.4], [-2.5, 8.4], [4, 6.6], [6.4, 8.6], [-6, 12], [-1.5, 12], [3, 12], [6.5, 12]];
  for (const f of F) prop('fluo', { x: f[0], z: f[1], y: 2.66, len: 1.2, col: false, cast: false, glow: true });
}
export function setTimeOfDay(t) {
  const L = W.lights; if (!L.sun) return;
  const h = t / 60;
  // 해: 9시 낮게 왼쪽, 정오 높게, 18시 이후 노을, 19시 반 이후 밤
  const day = U.clamp((19.5 - h) / 1.5, 0, 1) * U.clamp((h - 6) / 2, 0, 1);
  const eve = U.clamp((h - 16.5) / 2, 0, 1);
  L.sun.intensity = 2.6 * day * (1 - eve * 0.45);
  L.sun.color.setRGB(1, 0.95 - eve * 0.3, 0.86 - eve * 0.45);
  const ang = U.clamp((h - 8) / 11, 0, 1);
  L.sun.position.set(-9 + ang * 16, 6 + Math.sin(ang * Math.PI) * 6, -10);
  const sky = new THREE.Color().setRGB(0.68, 0.82, 0.95).lerp(new THREE.Color(0.95, 0.62, 0.42), eve * 0.8).lerp(new THREE.Color(0.06, 0.08, 0.16), 1 - day);
  R.scene.background = sky;
  if (W.facadeMat) W.facadeMat.color.setRGB(0.4 + day * 0.6, 0.4 + day * 0.58, 0.45 + day * 0.55);
  L.hemi.intensity = 0.65 + day * 0.45;
}

// ---------- 짓기 ----------
export function buildWorld() {
  makeTextures();
  W.blockers = [];
  const S = R.scene;
  lights();
  // 바닥
  const floors = [
    ['vinyl', -8, 8, 0, 4.6], ['carpet', -8, 3, 4.6, 10], ['vinyl', 3, 8, 4.6, 10],
    ['carpet', -8, -4, 10, 14], ['concrete', -4, 1, 10, 14], ['carpet', 1, 5, 10, 14], ['vinyl', 5, 8, 10, 14],
  ];
  for (const f of floors) {
    const w = f[2] - f[1], d = f[4] - f[3]; const rep = f[0] === 'carpet' ? 2 : f[0] === 'vinyl' ? 1.2 : 3;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat(f[0], w / rep, d / rep, { roughness: f[0] === 'vinyl' ? 0.55 : 0.95 }));
    m.rotation.x = -Math.PI / 2; m.position.set((f[1] + f[2]) / 2, 0, (f[3] + f[4]) / 2); m.receiveShadow = true; S.add(m);
    m.userData.ia = { t: 'floor' }; m.userData.surface = true; W.ia.push(m);
  }
  // 바깥: 보도, 차도, 길 건너 건물
  const side = new THREE.Mesh(new THREE.PlaneGeometry(40, 3.6), mat('paver', 20, 1.8)); side.rotation.x = -Math.PI / 2; side.position.set(0, -0.005, -1.8); side.receiveShadow = true; S.add(side);
  side.userData.ia = { t: 'floor' }; side.userData.surface = true; W.ia.push(side);
  const curb = new THREE.Mesh(new THREE.BoxGeometry(40, 0.15, 0.25), new THREE.MeshStandardMaterial({ color: 0x9a968e, roughness: 0.9 })); curb.position.set(0, 0.0, -3.65); curb.receiveShadow = true; S.add(curb);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(40, 9), mat('asphalt', 10, 2.25)); road.rotation.x = -Math.PI / 2; road.position.set(0, -0.1, -8.2); road.receiveShadow = true; S.add(road);
  const lane = new THREE.Mesh(new THREE.PlaneGeometry(40, 0.12), new THREE.MeshBasicMaterial({ color: 0xe8d36a })); lane.rotation.x = -Math.PI / 2; lane.position.set(0, -0.09, -8.2); S.add(lane);
  const fac = new THREE.Mesh(new THREE.PlaneGeometry(36, 12), new THREE.MeshStandardMaterial({ map: tex(T.facade, 2, 1), roughness: 0.9 })); fac.position.set(0, 5.5, -12.8); S.add(fac); W.facadeMat = fac.material;
  // 옆 건물 벽
  const nb = new THREE.MeshStandardMaterial({ color: 0xc8c0b4, roughness: 0.95 });
  boxMesh(6, 8, 15, nb, -11.2, 0, 7, { col: false }); boxMesh(6, 8, 15, nb, 11.2, 0, 7, { col: false });
  addCollider(-9.5, -8.6, -4, 15); addCollider(8.6, 9.5, -4, 15);
  // 벽
  const wm = mat('wall', 2, 1.2, { roughness: 0.95 });
  const H = 2.9, t = 0.15;
  // 앞벽 (창과 문)
  wallBox(-8, -0.6, -t / 2, t / 2, 0, 0.8, wm); wallBox(0.6, 8, -t / 2, t / 2, 0, 0.8, wm);
  wallBox(-8, 8, -t / 2, t / 2, 2.5, H, wm); wallBox(-0.6, 0.6, -t / 2, t / 2, 2.2, 2.5, wm);
  wallBox(-8, -7.4, -t / 2, t / 2, 0.8, 2.5, wm); wallBox(-1.1, -0.6, -t / 2, t / 2, 0.8, 2.5, wm); wallBox(0.6, 1.1, -t / 2, t / 2, 0.8, 2.5, wm); wallBox(7.4, 8, -t / 2, t / 2, 0.8, 2.5, wm);
  const gl = new THREE.MeshStandardMaterial({ color: 0xa9cbe0, transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0.4, depthWrite: false });
  for (const g2 of [[-7.4, -1.1], [1.1, 7.4]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(g2[1] - g2[0], 1.7), gl); m.position.set((g2[0] + g2[1]) / 2, 1.65, 0); S.add(m); W.blockers.push(m);
    addCollider(g2[0], g2[1], -0.08, 0.08, { y0: 0.8, y1: 2.5, tag: 'glass' });
    const mullMat = new THREE.MeshStandardMaterial({ color: 0x30343a, metalness: 0.6, roughness: 0.4 });
    const n = 3; for (let k = 1; k < n; k++) { const x = g2[0] + (g2[1] - g2[0]) * k / n; const mm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.7, 0.08), mullMat); mm.position.set(x, 1.65, 0); mm.castShadow = true; S.add(mm); }
    const sill = new THREE.Mesh(new THREE.BoxGeometry(g2[1] - g2[0], 0.05, 0.25), mullMat); sill.position.set((g2[0] + g2[1]) / 2, 0.82, 0.05); S.add(sill);
  }
  // 옆벽, 뒷벽
  wallBox(-8 - t, -8, 0, 14, 0, H, wm); wallBox(8, 8 + t, 0, 14, 0, H, wm); wallBox(-8, 8, 14, 14 + t, 0, H, wm);
  // 뒤쪽 방들 칸막이 z=10
  const gaps = [[-5.4, -4.5], [-3.6, -2.7], [1.4, 2.3], [5.4, 6.3]];
  let x = -8;
  for (const g2 of gaps) { wallBox(x, g2[0], 10 - t / 2, 10 + t / 2, 0, H, wm); wallBox(g2[0], g2[1], 10 - t / 2, 10 + t / 2, 2.1, H, wm); x = g2[1]; }
  wallBox(x, 8, 10 - t / 2, 10 + t / 2, 0, H, wm);
  for (const xx of [-4, 1, 5]) wallBox(xx - t / 2, xx + t / 2, 10, 14, 0, H, wm);
  // 걸레받이
  const base = new THREE.MeshStandardMaterial({ color: 0x5b5f66, roughness: 0.7 });
  for (const b of [[-8, -0.6, 0.09], [0.6, 8, 0.09]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(b[1] - b[0], 0.1, 0.02), base); m.position.set((b[0] + b[1]) / 2, 0.05, b[2]); S.add(m); }
  // 천장
  const ceil = new THREE.Mesh(new THREE.BoxGeometry(16, 0.1, 14), mat('ceil', 16 / 0.6, 14 / 0.6)); ceil.position.set(0, H + 0.05, 7); ceil.castShadow = true; S.add(ceil);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(16.6, 0.3, 1.2), new THREE.MeshStandardMaterial({ color: 0x2b2f36, roughness: 0.6 })); roof.position.set(0, 3.05, -0.5); roof.castShadow = true; S.add(roof);

  // 문
  door(-0.6, 0.6, 0, 'front', { glass: true, h: 2.2, chime: true, dir: -1 });
  door(-5.4, -4.5, 10, 'boss', { color: 0x7a5232 });
  door(-3.6, -2.7, 10, 'ware', { color: 0x8a8f96 });
  door(1.4, 2.3, 10, 'meeting', { color: 0xb58a5a, locked: !(G.unlocked && G.unlocked.meeting), lockText: '회의실 공사 중' });
  door(5.4, 6.3, 10, 'studio', { color: 0x3a3a46, locked: !(G.unlocked && G.unlocked.studio), lockText: '스튜디오 공사 중' });

  furnish();
  navRebuild();
}

function furnish() {
  const S = R.scene;
  const sign = (w, h, x, y, z, ry, draw, o) => plane(w, h, signTex(Math.round(w * 400), Math.round(h * 400), draw), x, y, z, ry, o);
  // 간판 (바깥)
  sign(4.2, 0.55, 0, 2.72, -0.32, Math.PI, (g, w, h) => { g.fillStyle = '#16213e'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffd23f'; g.font = '900 ' + Math.round(h * 0.55) + 'px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('진수네 스튜디오', w / 2, h * 0.42); g.fillStyle = '#fff'; g.font = '700 ' + Math.round(h * 0.2) + 'px ' + FONT; g.fillText('괴짜몬 굿즈 / 마사장TV', w / 2, h * 0.84); }, { emissive: 0x332a10 });
  // 창문 시트지
  sign(2.4, 0.9, 4.25, 1.35, -0.03, Math.PI, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,0.9)'; g.font = '900 ' + Math.round(h * 0.28) + 'px ' + FONT; g.textAlign = 'center'; g.fillText('괴짜몬 공식 굿즈', w / 2, h * 0.38); g.font = '700 ' + Math.round(h * 0.17) + 'px ' + FONT; g.fillText('굿즈는 온라인으로만 팔아요', w / 2, h * 0.72); }, { transparent: true });
  prop('sign', { x: -1.7, z: -0.9, ry: 0.3, h: 1.0 });
  prop('plant', { x: 1.6, z: -0.5, h: 1.1, pad: 0.05 });
  prop('doormat', { x: 0, z: 0.65, w: 1.3, col: false, cast: false });
  prop('doormat', { x: 0, z: -0.6, w: 1.3, col: false, cast: false, tint: { '*': '#3b3b3b' } });

  // ---- 커피 바 (옛 안내 데스크 자리) ----
  const wood = { wood: '#e8e4dc', woodDark: '#5c6370', metal: '#c9ccd1' };
  for (const bx of [-4.0, -2.98, -1.96]) prop('bar', { x: bx, z: 2.2, ry: Math.PI, h: 1.0, tint: wood });
  surface(new THREE.Box3(new V3(-4.52, 0, 1.95), new V3(-1.44, 1.0, 2.45)), 1.0);
  W.spots.counterY = 1.0;
  // 커피 머신은 바 안쪽(바리스타 쪽)을 본다. 양념, 우유팩, 시럽은 coffee.js가 올린다
  W.barCoffee = prop('coffeeMachine', { x: -2.55, z: 2.28, y: 1.0, h: 0.42, col: false, ia: { t: 'cfBar' }, tint: { metalMedium: '#2b2f36' } });
  for (let k = 0; k < 4; k++) prop('cup', { x: -3.12, z: 2.3, y: 1.0 + k * 0.03, h: 0.14, col: false });
  W.phone = prop('phone', { x: -1.6, z: 2.36, y: 1.0, w: 0.24, ry: Math.PI, col: false, ia: { t: 'phone' } });
  // 바 앞 간판
  sign(3.0, 0.5, -2.98, 0.55, 1.93, Math.PI, (g, w, h) => { g.fillStyle = '#3b2a20'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffd9a0'; g.font = '900 ' + Math.round(h * 0.5) + 'px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('커피 바', w / 2, h / 2); });
  W.spots.outPile = new V3(-6.3, 0.12, 2.6); // 옛 출고 대기 자리 (저장된 상자 복원용으로만 남김)
  // 출퇴근 단말기 (문 옆 벽)
  const clk = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.3, 0.06), new THREE.MeshStandardMaterial({ color: 0x23262b, roughness: 0.4, metalness: 0.4 })); clk.position.set(-0.88, 1.35, 0.11); S.add(clk);
  sign(0.16, 0.12, -0.88, 1.4, 0.145, 0, (g, w, h) => { g.fillStyle = '#0b3d2e'; g.fillRect(0, 0, w, h); g.fillStyle = '#7CFFB2'; g.font = '900 ' + Math.round(h * 0.34) + 'px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('출퇴근', w / 2, h / 2); }, { emissive: 0x0b3d2e });
  hitBox(new THREE.Box3(new V3(-1.02, 1.18, 0.07), new V3(-0.74, 1.52, 0.2)), { t: 'clock' });
  prop('coatRack', { x: -1.5, z: 0.5, h: 1.75 });
  // 회사 로고 (왼벽)
  sign(2.4, 0.9, -7.92, 1.9, 2.0, Math.PI / 2, (g, w, h) => { g.fillStyle = '#16213e'; g.fillRect(0, 0, w, h); g.drawImage(monsterCanvas(0), 10, 10, h - 20, h - 20); g.fillStyle = '#ffd23f'; g.font = '900 ' + Math.round(h * 0.26) + 'px ' + FONT; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('진수네 스튜디오', h + 6, h * 0.38); g.fillStyle = '#fff'; g.font = '700 ' + Math.round(h * 0.13) + 'px ' + FONT; g.fillText('게임 굿즈 / 영상 제작', h + 8, h * 0.68); });

  // ---- 라운지 (옛 쇼룸, L oi2). 냉장고와 커피 바 재료 칸은 lounge()에서 ----
  rackWithSlots('show', 2.35, 2.6, 0, 'S1');
  rackWithSlots('show', 6.85, 2.6, Math.PI, 'S2');
  prop('plantSmall', { x: 7.6, z: 0.6, h: 0.5 });
  sign(1.6, 0.5, 4.6, 2.35, 0.09, 0, (g, w, h) => { g.fillStyle = '#ffd23f'; g.fillRect(0, 0, w, h); g.fillStyle = '#16213e'; g.font = '900 ' + Math.round(h * 0.45) + 'px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('라운지', w / 2, h / 2); });
  W.spots.rack3 = { x: 4.6, z: 4.5 };

  // ---- 복사기, 비품 캐비닛 ----
  W.copier = prop('copier', { x: -7.35, z: 3.7, ry: Math.PI / 2, h: 1.15, ia: { t: 'copier' } });
  W.spots.copyTray = new V3(-7.1, 1.17, 3.7);
  const sh = prop('shelfTall', { x: -7.62, z: 5.45, ry: Math.PI / 2, h: 2.0, tint: { Main: '#f4f4f2', Accent: '#9aa1aa' }, occ: true });
  if (sh) {
    const s = 2.0 / 3.107; const ys = [0.43, 1.04, 1.65, 2.26].map((y) => y * s);
    const right = new V3(0, 0, 1), fwd = new V3(1, 0, 0); const len = 2.057 * s; const dep = 0.811 * s;
    const list = [];
    for (let L = 0; L < 4; L++) for (let k = 0; k < 2; k++) list.push(makeSlot('sup', new V3(-7.62, ys[L] + 0.01, 5.45 + (k - 0.5) * (len / 2)), right, fwd, len / 2 - 0.06, dep - 0.08, (L < 3 ? ys[L + 1] - ys[L] : 0.4) - 0.06, 'SUP'));
    if (sh.userData.col) sh.userData.col.rack = { group: sh, slots: list, base: sh.rotation.y };
  }
  sign(1.2, 0.3, -7.92, 2.35, 5.45, Math.PI / 2, (g, w, h) => { g.fillStyle = '#2b6cb0'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = '900 ' + Math.round(h * 0.55) + 'px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('비품', w / 2, h / 2); });
  prop('fileCabinet', { x: -7.6, z: 6.7, h: 1.3 });
  prop('trashcan', { x: -7.6, z: 4.45, h: 0.55, ia: { t: 'bin', kind: 'general' } });
  // 공지 포스터
  sign(0.7, 0.95, -7.92, 1.6, 7.6, Math.PI / 2, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#c0392b'; g.font = '900 ' + Math.round(w * 0.13) + 'px ' + FONT; g.textAlign = 'center'; g.fillText('분리수거', w / 2, h * 0.16); g.fillText('똑바로 합시다', w / 2, h * 0.28); g.fillStyle = '#333'; g.font = '700 ' + Math.round(w * 0.075) + 'px ' + FONT; ['종이는 종이끼리', '컵은 헹궈서 플라스틱', '캔은 캔', '모르겠으면 물어봐라'].forEach((s2, i) => g.fillText(s2, w / 2, h * (0.45 + i * 0.11))); g.font = '900 ' + Math.round(w * 0.08) + 'px ' + FONT; g.fillText('박 과장', w * 0.75, h * 0.94); });

  // ---- 책상들 ----
  W.desks = [];
  deskAt(-6.0, 6.2, 'park'); deskAt(-4.0, 6.2, 'kim'); deskAt(-2.0, 6.2, 'chaerin');
  deskAt(-6.0, 8.5, 'choi'); W.spots.newDesk = { x: -4.0, z: 8.5 }; deskAt(-2.0, 8.5, 'me');
  if (G.unlocked && G.unlocked.desk2) deskAt(-4.0, 8.5, 'newbie');
  const fab = mat('fabric', 2, 1, { roughness: 1 });
  for (const zz of [6.2 - 0.42, 8.5 - 0.42]) { const m = boxMesh(5.6, 1.15, 0.05, fab, -4.0, 0, zz, { occ: false }); m.castShadow = true; }
  boxMesh(0.05, 1.15, 0.8, fab, -6.85, 0, 6.2); boxMesh(0.05, 1.15, 0.8, fab, -6.85, 0, 8.5);
  // 책상 위 소품
  const gp = (kind, g, owner) => { if (g) W.grabProps.push({ kind, grp: g, owner: owner || null }); };
  gp('plant', prop('plantSmall', { x: -5.55, z: 6.05, y: 0.75, h: 0.22, col: false }), 'park');
  gp('papers', prop('paperL', { x: -3.6, z: 6.1, y: 0.75, h: 0.14, col: false }), 'kim');
  gp('mug', prop('cup', { x: -1.65, z: 6.05, y: 0.75, h: 0.13, col: false }), 'chaerin');
  gp('papers', prop('paperS', { x: -6.3, z: 8.45, y: 0.75, w: 0.3, col: false }), 'choi');
  prop('trashcan', { x: -1.05, z: 7.4, h: 0.5, ia: { t: 'bin', kind: 'general' } });
  prop('plant', { x: -7.5, z: 9.5, h: 1.2 });
  prop('plant', { x: 0.6, z: 9.5, h: 1.1 });

  // ---- 탕비실 ----
  const kt = { wood: '#f1f1ef', woodDark: '#d3d6db', metal: '#aab0b8' };
  for (const kz of [6.0, 6.86, 8.58]) prop('kCabinet', { x: 7.48, z: kz, ry: -Math.PI / 2, h: 0.92, tint: kt });
  prop('kSink', { x: 7.48, z: 7.72, ry: -Math.PI / 2, h: 0.98, tint: kt });
  surface(new THREE.Box3(new V3(7.0, 0, 5.55), new V3(7.95, 0.92, 9.0)), 0.92);
  W.coffee = prop('coffeeMachine', { x: 7.6, z: 6.05, y: 0.92, ry: -Math.PI / 2, h: 0.4, col: false, ia: { t: 'coffee' }, tint: { metalMedium: '#2b2f36' } });
  for (let k = 0; k < 3; k++) prop('cup', { x: 7.62, z: 6.55, y: 0.92 + k * 0.03, h: 0.14, col: false });
  hitBox(new THREE.Box3(new V3(7.45, 0.9, 6.42), new V3(7.8, 1.12, 6.7)), { t: 'cups' });
  prop('microwave', { x: 7.62, z: 8.6, y: 0.92, ry: -Math.PI / 2, h: 0.32, col: false });
  prop('fridge', { x: 6.3, z: 9.55, ry: Math.PI, h: 1.85, tint: { metalLight: '#e9ecef' } });
  rackWithSlots('pan', 4.3, 9.6, Math.PI / 2, 'P1', { h: 1.8 });
  W.cooler = prop('waterCooler', { x: 3.35, z: 8.3, h: 1.3, ia: { t: 'cooler' } });
  W.vending = prop('vending', { x: 7.5, z: 5.0, ry: -Math.PI / 2, h: 1.85 });
  prop('tableRound', { x: 5.3, z: 7.4, h: 0.75, tint: { wood: '#efe8dc' }, surf: true });
  gp('stool', prop('stool', { x: 4.6, z: 7.4, ry: Math.PI / 2, h: 0.7, col: false }));
  gp('stool', prop('stool', { x: 6.0, z: 7.4, ry: -Math.PI / 2, h: 0.7, col: false }));
  // 분리수거함 (왼쪽부터 종이, 플라스틱, 캔) + 일반 쓰레기
  const bins = prop('bins', { x: 3.75, z: 5.25, h: 0.95 });
  if (bins) {
    const wb = bins.userData.wb; const w3 = (wb.max.x - wb.min.x) / 3;
    ['paper', 'plastic', 'can'].forEach((k, i) => hitBox(new THREE.Box3(new V3(wb.min.x + i * w3, 0, wb.min.z), new V3(wb.min.x + (i + 1) * w3, wb.max.y, wb.max.z)), { t: 'bin', kind: k }));
    sign(wb.max.x - wb.min.x, 0.2, (wb.min.x + wb.max.x) / 2, wb.max.y * 0.78, wb.max.z + 0.012, 0, (g, w, h) => { const cols = ['#2b6cb0', '#2f9e44', '#e8590c']; ['종이', '플라스틱', '캔'].forEach((s2, i) => { g.fillStyle = cols[i]; g.fillRect(i * w / 3 + 2, 0, w / 3 - 4, h); g.fillStyle = '#fff'; g.font = '900 ' + Math.round(h * 0.55) + 'px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s2, i * w / 3 + w / 6, h / 2); }); });
  }
  prop('trashcan', { x: 5.0, z: 5.25, h: 0.6, ia: { t: 'bin', kind: 'general' } });
  sign(0.3, 0.12, 5.0, 0.4, 5.43, 0, (g, w, h) => { g.fillStyle = '#495057'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = '900 ' + Math.round(h * 0.6) + 'px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('일반', w / 2, h / 2); });
  sign(1.4, 0.4, 5.6, 2.3, 9.92, Math.PI, (g, w, h) => { g.fillStyle = '#2f9e44'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = '900 ' + Math.round(h * 0.55) + 'px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('탕비실', w / 2, h / 2); });

  // ---- 사장실 ----
  prop('rug', { x: -6.0, z: 12.4, w: 2.6, col: false, cast: false, tint: { '*': '#7b2d26' } });
  prop('execDesk', { x: -6.0, z: 12.35, h: 0.78, surf: true });
  prop('execChair', { x: -6.0, z: 13.3, ry: Math.PI, h: 1.2, col: false });
  prop('bookcase', { x: -7.72, z: 11.6, ry: Math.PI / 2, h: 1.9, tint: { wood: '#6b4a2b' } });
  prop('sideTable', { x: -4.55, z: 13.55, ry: Math.PI, w: 0.8, tint: { wood: '#6b4a2b' }, surf: true });
  W.envelope = prop('cash', { x: -4.55, z: 13.55, y: 0.6, w: 0.22, col: false, ia: { t: 'envelope' } });
  prop('plant', { x: -4.45, z: 10.5, h: 1.1 });
  sign(1.3, 0.75, -6.0, 1.9, 13.92, Math.PI, (g, w, h) => { g.fillStyle = '#111'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffd23f'; g.font = '900 ' + Math.round(h * 0.2) + 'px ' + FONT; g.textAlign = 'center'; g.fillText('구독자 10만', w / 2, h * 0.3); g.fillStyle = '#ddd'; g.font = '700 ' + Math.round(h * 0.12) + 'px ' + FONT; g.fillText('마사장TV 실버 기념', w / 2, h * 0.55); g.strokeStyle = '#c9ced6'; g.lineWidth = 8; g.strokeRect(6, 6, w - 12, h - 12); });
  W.spots.bossSeat = { x: -6.0, z: 13.3, ry: Math.PI };

  // ---- 굿즈 창고 ----
  rackWithSlots('goods', -2.6, 13.6, Math.PI / 2, 'W1');
  rackWithSlots('goods', -0.65, 13.6, Math.PI / 2, 'W2');
  const ss = prop('storeShelf', { x: -3.65, z: 11.9, ry: Math.PI / 2, h: 1.9, occ: true });
  if (ss) {
    const s = 1.9 / 1.96; const ys = [0.133, 0.693, 1.253].map((y) => y * s); const len = 1.435 * s, dep = 0.56 * s;
    const list = [];
    for (let L = 0; L < 3; L++) for (let k = 0; k < 2; k++) list.push(makeSlot('goods', new V3(-3.65, ys[L] + 0.03, 11.9 + (k - 0.5) * (len / 2)), new V3(0, 0, 1), new V3(1, 0, 0), len / 2 - 0.06, dep - 0.06, (L < 2 ? ys[L + 1] - ys[L] : 0.5) - 0.07, 'W3'));
    if (ss.userData.col) ss.userData.col.rack = { group: ss, slots: list, base: ss.rotation.y };
  }
  W.inspect = prop('table', { x: 0.25, z: 11.9, ry: Math.PI / 2, h: 0.78, tint: { wood: '#c8b89a' }, surf: true, ia: { t: 'inspectTable' } });
  W.sofa = prop('sofa', { x: -1.35, z: 10.48, h: 0.82, tint: { carpet: '#3d5a80' }, ia: { t: 'sofa' } });
  W.mop = prop('mop', { x: 0.6, z: 13.4, h: 1.25, ia: { t: 'mopTool' } });
  prop('trashBag', { x: 0.55, z: 10.45, h: 0.6 });
  prop('trashBag', { x: 0.25, z: 10.4, h: 0.5, ry: 1 });
  sign(1.2, 0.35, -1.5, 2.3, 10.09, 0, (g, w, h) => { g.fillStyle = '#495057'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = '900 ' + Math.round(h * 0.55) + 'px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('굿즈 창고', w / 2, h / 2); });

  // ---- 회의실 ----
  prop('table', { x: 3.0, z: 12.2, h: 0.76, tint: { wood: '#5e4630' }, surf: true });
  W.meetSeats = [[2.45, 11.35, 0], [3.55, 11.35, 0], [2.45, 13.05, Math.PI], [3.55, 13.05, Math.PI]].map((s) => { gp('chair', prop('officeChair', { x: s[0], z: s[1], ry: s[2], h: 1.0, col: false }), 'meet'); return { x: s[0], z: s[1] + (s[2] ? 0.08 : -0.08), ry: s[2] }; });
  for (const sp of [[2.45, 11.82], [3.55, 11.82], [2.45, 12.58], [3.55, 12.58]]) makeSlot('meet', new V3(sp[0], 0.765, sp[1]), new V3(1, 0, 0), new V3(0, 0, sp[1] < 12.2 ? -1 : 1), 0.3, 0.25, 0.3, 'MEET');
  W.tv = prop('tv', { x: 3.0, z: 13.86, y: 0.9, ry: Math.PI, w: 1.4, col: false, ia: { t: 'tv' } });
  W.tvScreen = plane(1.3, 0.78, signTex(512, 300, (g, w, h) => { g.fillStyle = '#0d1b2a'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffd23f'; g.font = '900 34px ' + FONT; g.textAlign = 'center'; g.fillText('괴짜몬 3분기 굿즈 기획안', w / 2, 70); g.fillStyle = '#fff'; g.font = '700 24px ' + FONT; ['아크릴 스탠드 2종 추가', '랜덤박스 시크릿 확률 조정', '팝업스토어 일정'].forEach((s2, i) => g.fillText(s2, w / 2, 130 + i * 44)); g.drawImage(monsterCanvas(3), w - 110, h - 110, 100, 100); }), 3.0, 1.38, 13.71, Math.PI, { emissive: 0xffffff, emissiveIntensity: 0.0 });
  W.tvScreen.visible = false;
  prop('whiteboard', { x: 4.86, z: 12.2, h: 1.25, y: 0.75, col: false });
  prop('plant', { x: 1.5, z: 13.5, h: 1.1 });

  // ---- 스튜디오 ----
  sign(2.8, 2.0, 6.5, 1.35, 13.9, Math.PI, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#7b2cbf'); gr.addColorStop(1, '#f72585'); g.fillStyle = gr; g.fillRect(0, 0, w, h); for (let k = 0; k < 5; k++) g.drawImage(monsterCanvas(k * 5 + 1), 20 + k * (w - 40) / 5, h * 0.55, (w - 40) / 5, (w - 40) / 5); g.fillStyle = '#fff'; g.font = '900 ' + Math.round(h * 0.16) + 'px ' + FONT; g.textAlign = 'center'; g.fillText('마사장TV', w / 2, h * 0.3); g.font = '700 ' + Math.round(h * 0.07) + 'px ' + FONT; g.fillText('오늘도 까 봅니다', w / 2, h * 0.42); });
  W.tripod = prop('tripod', { x: 6.5, z: 11.4, h: 1.55, ry: Math.PI, ia: { t: 'tripod' } });
  prop('sideTable', { x: 6.5, z: 13.0, w: 1.1, tint: { wood: '#2b2b2b' }, surf: true });
  prop('floorLamp', { x: 5.5, z: 12.1, h: 1.7, glow: true });
  prop('floorLamp', { x: 7.5, z: 12.1, h: 1.7, glow: true });
  prop('speaker', { x: 7.6, z: 13.5, h: 1.0 });
  W.spots.stream = { boss: { x: 6.75, z: 13.45, ry: Math.PI }, me: { x: 6.1, z: 13.45 }, cam: new V3(6.5, 1.5, 11.6) };
  W.spots.streamBossRoom = { boss: { x: -6.0, z: 13.3, ry: Math.PI }, me: { x: -6.8, z: 13.1 }, cam: new V3(-6.0, 1.5, 11.2) };

  // ---- CCTV ----
  const cam = prop('cctv', { x: 7.55, z: 0.45, y: 2.45, len: 0.42, col: false });
  if (cam) {
    cam.rotation.order = 'YXZ';
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), new THREE.MeshBasicMaterial({ color: 0x22cc55 })); led.position.set(-0.05, 0.12, 0); cam.add(led);
    W.cctv = { mesh: cam, led, base: Math.atan2(7.5 - 0.45, -(-4 - 7.55)), pan: 0, live: false, t: 0 };
    cam.rotation.y = W.cctv.base; cam.rotation.z = 0.35;
  }
  sign(0.5, 0.2, 7.92, 2.2, 1.2, -Math.PI / 2, (g, w, h) => { g.fillStyle = '#ffd23f'; g.fillRect(0, 0, w, h); g.fillStyle = '#111'; g.font = '900 ' + Math.round(h * 0.42) + 'px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('CCTV 녹화 중', w / 2, h / 2); });

  // 손님 줄 서는 자리, 사람들 자리
  W.spots.queue = [[-2.55, 1.45], [-3.35, 1.05], [-4.15, 0.85], [-4.95, 0.85], [-5.75, 0.85], [-6.5, 0.85]];
  W.spots.staffStand = { x: -2.55, z: 2.95 };
  W.spots.cfQueue = [[-3.6, 1.5], [-4.4, 1.2], [-5.2, 1.0], [-6.0, 1.0]]; // 커피 바 줄 (바 왼쪽 앞)
  W.spots.counterItems = (k) => new V3(-3.95 + (k % 5) * 0.23, 1.0, 2.08 - Math.floor(k / 5) * 0.15);
  W.spots.deskParcel = new V3(-4.15, 1.0, 2.3);
  W.spots.doorOut = { x: 0, z: -1.3 }; W.spots.doorIn = { x: 0, z: 1.0 };
  W.spots.street = [[-8.2, -2.3], [8.2, -2.3]];
  W.spots.entrance = new V3(0.9, 0, 1.2); // 택배 내려놓는 곳
  W.spots.pantry = { coffee: { x: 6.85, z: 6.05, ry: Math.PI / 2 }, snack: { x: 4.3, z: 8.75, ry: 0 }, table: [{ x: 4.6, z: 7.4, ry: Math.PI / 2 }, { x: 6.0, z: 7.4, ry: -Math.PI / 2 }], cooler: { x: 4.0, z: 8.3, ry: -Math.PI / 2 }, chat: [{ x: 4.4, z: 6.4, ry: Math.PI / 2 }, { x: 5.2, z: 6.4, ry: -Math.PI / 2 }] };
  W.spots.copierStand = { x: -6.55, z: 3.7, ry: -Math.PI / 2 };
  W.spots.reception = { x: -2.55, z: 1.45, ry: 0 };
  W.spots.meetStand = { x: 2.0, z: 10.8 };
  lounge();
}
// L(oi2): 라운지 음료 냉장고(assets/lounge/canfridge.glb, CREDITS 13번)와 커피 바 뒤 재료 칸
// 칸 번호(slot.id)가 만든 차례라서, 앞에 있던 칸 번호가 안 바뀌게 맨 끝에 지음
function lounge() {
  // 음료 냉장고: 라운지 오른벽, 문이 -x(선반 S2 쪽). 칸은 선반 넷 x 둘
  const FX = 7.62, FZ = 3.85;
  const fr = prop('canFridge', { x: FX, z: FZ, ry: -Math.PI / 2, h: 1.85, occ: true, cast: false });
  if (fr) {
    const s = 1.85 / 4.39; const ys = [1.22, 1.93, 2.65, 3.36].map((y) => y * s);
    const right = new V3(0, 0, 1), fwd = new V3(-1, 0, 0), wIn = 0.872;
    // 유리문이 있어서 던진 물건에 맞아도 칸이 쏟아지지 않음(col.rack을 안 붙임)
    for (let L = 0; L < 4; L++) for (let k = 0; k < 2; k++) makeSlot('fridge', new V3(FX - 0.011, ys[L] + 0.006, FZ + (k - 0.5) * (wIn / 2)), right, fwd, wIn / 2 - 0.035, 0.25, (L < 3 ? ys[L + 1] - ys[L] : 0.3) - 0.03, 'FRIDGE');
  }
  W.spots.fridge = { x: FX - 0.95, z: FZ, ry: Math.PI / 2 };
  // 커피 바 재료 칸: 데스크(커피 바) 뒤 하부장 둘, 앞이 -z(바 쪽). 윗면에 칸 넷
  const bt = { wood: '#e8e4dc', woodDark: '#5c6370', metal: '#c9ccd1' };
  for (const cx of [-3.3, -2.42]) {
    prop('kCabinet', { x: cx, z: 3.75, ry: Math.PI, h: 0.92, tint: bt, cast: false });
    for (let k = 0; k < 2; k++) makeSlot('bar', new V3(cx + (k - 0.5) * 0.44, 0.925, 3.73), new V3(1, 0, 0), new V3(0, 0, -1), 0.4, 0.88, 0.4, 'BAR');
  }
  W.spots.barShelf = { x: -2.86, z: 2.95, ry: 0 };
}

const deskTint = { wood: '#d8c9ae', metal: '#9aa1aa' };
function deskAt(x, z, owner) {
  prop('desk', { x, z, h: 0.75, tint: deskTint, surf: true });
  const chair = prop('chairDesk', { x, z: z + 0.72, ry: Math.PI, h: 1.0, col: false, tint: { carpet: '#2f3438', metalMedium: '#50565e' } });
  const scr = prop('screen', { x, z: z - 0.18, y: 0.75, w: 0.6, col: false, ia: owner === 'me' ? { t: 'pc' } : null });
  const kb = prop('keyboard', { x, z: z + 0.12, y: 0.75, w: 0.45, col: false });
  if (chair) W.grabProps.push({ kind: 'chair', grp: chair, owner });
  if (kb) W.grabProps.push({ kind: 'keyboard', grp: kb, owner });
  prop('mouse', { x: x + 0.34, z: z + 0.12, y: 0.75, h: 0.035, col: false });
  const d = { x, z, owner, seat: new V3(x, 0, z + 0.72), top: new V3(x, 0.75, z), screen: scr };
  W.desks.push(d);
  return d;
}
// 회사가 커질 때: 회의실, 스튜디오, 새 책상, 라운지 선반
export function unlockFeature(name) {
  if (name === 'meeting' || name === 'studio') unlockDoor(name);
  else if (name === 'desk2') { if (!W.desks.find((d) => d.owner === 'newbie')) { deskAt(W.spots.newDesk.x, W.spots.newDesk.z, 'newbie'); navRebuild(); } }
  else if (name === 'rack3') { if (!W.slots.find((s) => s.name === 'S3')) { rackWithSlots('show', W.spots.rack3.x, W.spots.rack3.z, Math.PI / 2, 'S3'); refreshAllTags(); navRebuild(); } }
}

// ---------- 택배 상자 ----------
export function makeBox(o) {
  const b = { id: o.id || U.uid('b'), p: o.p || null, n: o.n || 0, open: !!o.open, parcel: !!o.parcel, items: o.items || {}, label: !!o.label, sealed: !!o.sealed, order: o.order || null, mesh: null, col: null };
  b.mesh = new THREE.Group();
  buildBoxMesh(b);
  b.mesh.position.set(o.x || 0, o.y || 0, o.z || 0); b.mesh.rotation.y = o.ry || 0;
  R.scene.add(b.mesh);
  const hb = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.48, 0.5), HIDE); hb.position.y = 0.24; hb.userData.ia = { t: 'box', ref: b }; b.mesh.add(hb); W.ia.push(hb); b.hit = hb;
  W.boxes.push(b);
  return b;
}
export function buildBoxMesh(b) {
  const g = b.mesh; while (g.children.length) { const c = g.children[0]; g.remove(c); }
  const name = b.open ? 'boxOpen' : 'boxClosed';
  const src = R.protos[name];
  const sc = b.parcel ? 0.78 : 1;
  if (src) {
    const inner = src.clone(true); inner.position.set(0, 0, 0); inner.scale.set(1, 1, 1); inner.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(inner); const s = bb.getSize(new V3()); const c = bb.getCenter(new V3());
    const sx = (b.open ? 0.82 : 0.47) * sc / s.x, sy = 0.44 * sc / s.y, sz = 0.47 * sc / s.z;
    inner.scale.set(sx, sy, sz); inner.position.set(-c.x * sx, -bb.min.y * sy, -c.z * sz);
    inner.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    g.add(inner);
  }
  if (!b.open || b.parcel) {
    const lt = b.parcel ? (b.label ? boxLabelTex(b.order ? '#' + b.order : '', 0, true) : null) : boxLabelTex(b.p, b.n, false);
    if (lt) { const l = new THREE.Mesh(new THREE.PlaneGeometry(0.3 * sc, 0.19 * sc), new THREE.MeshStandardMaterial({ map: lt, roughness: 0.8 })); l.position.set(0, 0.3 * sc, 0.236 * sc + 0.002); g.add(l); }
    if (!b.open) { const tape = new THREE.Mesh(new THREE.BoxGeometry(0.08 * sc, 0.004, 0.48 * sc), new THREE.MeshStandardMaterial({ color: b.sealed || !b.parcel ? 0xd9c59a : 0xc49a6c, roughness: 0.4, transparent: true, opacity: 0.85 })); tape.position.y = 0.441 * sc; g.add(tape); }
  }
  // 열린 상자 안 물건 몇 개
  if (b.open) {
    const list = [];
    if (b.parcel) { for (const k in b.items) for (let i = 0; i < b.items[k]; i++) list.push(k); }
    else if (b.p) for (let i = 0; i < Math.min(b.n, 6); i++) list.push(b.p);
    list.slice(0, 6).forEach((pid, i) => { const m = productMesh(pid); const dm = PRODUCTS[pid].dims; m.position.set(((i % 3) - 1) * 0.12 * sc, 0.06 + Math.floor(i / 3) * 0.02, ((Math.floor(i / 3) % 2) - 0.5) * 0.12 * sc); m.rotation.y = (i * 0.7) % 1 - 0.5; if (dm[1] > 0.15) m.rotation.x = -1.2; g.add(m); });
  }
  if (b.hit) g.add(b.hit);
}
export function removeBox(b) {
  R.scene.remove(b.mesh); const i = W.boxes.indexOf(b); if (i >= 0) W.boxes.splice(i, 1);
  const j = W.ia.indexOf(b.hit); if (j >= 0) W.ia.splice(j, 1);
  if (b.col) { const k = W.colliders.indexOf(b.col); if (k >= 0) W.colliders.splice(k, 1); b.col = null; }
}
export function boxCollider(b, on) {
  if (b.col) { const k = W.colliders.indexOf(b.col); if (k >= 0) W.colliders.splice(k, 1); b.col = null; }
  if (on && b.mesh.position.y < 0.2) { const p = b.mesh.position; b.col = { minX: p.x - 0.2, maxX: p.x + 0.2, minZ: p.z - 0.2, maxZ: p.z + 0.2, nav: false, dyn: true, y0: 0, y1: 0.45, box: b }; W.colliders.push(b.col); }
}

// 바닥에 떨어진 것들 (쓰레기, 엎지른 커피)
const LITTER = { cup: ['cup', 'plastic', '빈 컵'], paper: ['paperS', 'paper', '구겨진 종이'], can: [null, 'can', '빈 캔'], wrap: [null, 'general', '과자 봉지'], box: ['boxOpen', 'paper', '빈 상자'] };
export function litterInfo(kind) { const l = LITTER[kind] || LITTER.paper; return { bin: l[1], name: l[2] }; }
export function makeLitterMesh(kind) {
  const l = LITTER[kind] || LITTER.paper; let m;
  if (l[0] && R.protos[l[0]]) { m = prop(l[0], { h: kind === 'cup' ? 0.13 : kind === 'box' ? 0.12 : undefined, w: kind === 'paper' ? 0.22 : undefined, col: false, parent: new THREE.Group() }); m = m.parent || m; }
  else if (kind === 'can') { m = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.033, 0.12, 12), new THREE.MeshStandardMaterial({ color: 0xd62828, metalness: 0.7, roughness: 0.3 })); m.geometry.translate(0, 0.06, 0); }
  else { m = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.02, 0.1), new THREE.MeshStandardMaterial({ color: 0xf77f00, roughness: 0.5 })); m.geometry.translate(0, 0.01, 0); }
  m.traverse((q) => { if (q.isMesh) q.castShadow = true; });
  return m;
}
export function spawnLitter(kind, x, y, z) {
  const m = makeLitterMesh(kind); m.position.set(x, y || 0, z); m.rotation.y = Math.random() * 6; if (kind === 'can' && !y) { m.rotation.z = Math.PI / 2; m.position.y = 0.033; }
  R.scene.add(m);
  const it = { id: U.uid('l'), kind, mesh: m };
  const hb = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.3), HIDE); hb.position.set(x, (y || 0) + 0.1, z); hb.userData.ia = { t: 'litter', ref: it }; R.scene.add(hb); W.ia.push(hb); it.hit = hb;
  W.litter.push(it);
  return it;
}
export function removeLitter(it) { R.scene.remove(it.mesh); R.scene.remove(it.hit); const i = W.ia.indexOf(it.hit); if (i >= 0) W.ia.splice(i, 1); const j = W.litter.indexOf(it); if (j >= 0) W.litter.splice(j, 1); }
const spillMat = new THREE.MeshStandardMaterial({ color: 0x4a2c14, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.85 });
export function spawnSpill(x, z) {
  const m = new THREE.Mesh(new THREE.CircleGeometry(0.32, 20), spillMat); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.006, z); m.scale.set(1, 0.7 + Math.random() * 0.5, 1); R.scene.add(m);
  const it = { id: U.uid('sp'), mesh: m, left: 1 };
  const hb = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.1, 0.7), HIDE); hb.position.set(x, 0.05, z); hb.userData.ia = { t: 'spill', ref: it }; R.scene.add(hb); W.ia.push(hb); it.hit = hb;
  W.spills.push(it);
  return it;
}
export function removeSpill(it) { R.scene.remove(it.mesh); R.scene.remove(it.hit); const i = W.ia.indexOf(it.hit); if (i >= 0) W.ia.splice(i, 1); const j = W.spills.indexOf(it); if (j >= 0) W.spills.splice(j, 1); }

// 화면 가운데에서 쏘는 광선: 가장 가까운 상호작용 대상
const ray = new THREE.Raycaster();
const rayList = [];
export function raycastIA(origin, dir, far, exclude) {
  ray.set(origin, dir); ray.far = far || 3;
  rayList.length = 0;
  for (const m of W.ia) if (!exclude || !exclude(m)) rayList.push(m);
  for (const m of W.blockers) rayList.push(m);
  const hits = ray.intersectObjects(rayList, false);
  for (const h of hits) {
    const ia = h.object.userData.ia;
    if (ia && ia.t === 'door' && !ia.ref.locked) continue; // 열린 문은 뚫고 봄
    if (ia) return { obj: h.object, ia: h.object.userData.ia, point: h.point, dist: h.distance, normal: h.face ? h.face.normal : null };
    return { obj: h.object, ia: null, point: h.point, dist: h.distance };
  }
  return null;
}
// 화면 좌표(정규화)에서 쏘는 광선 (계산대 모드에서 손가락으로 누를 때)
export function raycastScreen(nx, ny, list) {
  ray.setFromCamera(new THREE.Vector2(nx, ny), R.camera); ray.far = 6;
  const hits = ray.intersectObjects(list, true);
  return hits.length ? hits[0] : null;
}

// CCTV에 보이는가 (본관 홀만)
export function cctvSees(x, z) {
  const c = W.cctv; if (!c || c.dead) return false;
  if (z < 0.1 || z > 10 || x < -8 || x > 8) return false;
  const cx = 7.55, cz = 0.45; const dx = x - cx, dz = z - cz;
  const ang = Math.atan2(dz, -dx); const look = c.mesh.rotation.y;
  if (Math.abs(U.angWrap(ang - look)) > 1.05) return false;
  // 선반 같은 높은 것에 가리나
  for (const col of W.colliders) {
    if (!col.occ) continue;
    if (segBox(cx, cz, x, z, col)) return false;
  }
  return true;
}
function segBox(ax, az, bx, bz, c) {
  let t0 = 0, t1 = 1; const dx = bx - ax, dz = bz - az;
  const clip = (p, q) => { if (Math.abs(p) < 1e-9) return q >= 0; const r = q / p; if (p < 0) { if (r > t1) return false; if (r > t0) t0 = r; } else { if (r < t0) return false; if (r < t1) t1 = r; } return true; };
  return clip(-dx, ax - c.minX) && clip(dx, c.maxX - ax) && clip(-dz, az - c.minZ) && clip(dz, c.maxZ - az) && t0 < t1 && t1 > 0.02 && t0 < 0.98;
}

// 매 프레임: 문, CCTV
export function updateWorld(dt, agents) {
  for (const d of W.doors) {
    let near = false;
    if (!d.locked) {
      if (U.dist2(P.x, P.z, d.x, d.z) < 1.6 * 1.6) near = true;
      for (const a of agents) if (a.root.visible && U.dist2(a.pos.x, a.pos.z, d.x, d.z) < 1.5 * 1.5) { near = true; break; }
    }
    d.target = near ? 1 : 0;
    d.open += (d.target - d.open) * Math.min(1, dt * 6);
    d.pivot.rotation.y = d.open * 1.45 * d.dir;
    if (d.target && !d.wasOpen) bus.emit('doorOpen', d);
    d.wasOpen = !!d.target;
  }
  const c = W.cctv;
  if (c) {
    c.t += dt;
    const tgt = c.live && !c.dead ? Math.sin(c.t * 0.45) * 0.55 : 0;
    c.pan += (tgt - c.pan) * Math.min(1, dt * 2);
    c.mesh.rotation.y = c.base + c.pan;
    // 깨진 CCTV는 불이 꺼진 채로 둠
    c.led.material.color.setHex(c.dead ? 0x111111 : c.live ? (Math.sin(c.t * 8) > 0 ? 0xff2222 : 0x550000) : 0x22cc55);
  }
}
