// 내 책상 꾸미기 (v5 D). 회사가 아니라 내 자리만 꾸민다.
// PC '내 자리'에서 내 돈(G.money)으로 소품을 사면 책상 옆 상자에 들어온다. 들고 내 책상을 보면 '책상에 두기', 놓인 것은 다시 들거나 돌린다.
// 가진 괴짜몬 굿즈(G.stash)는 폰 지갑이나 '내 자리'에서 책상에 세운다. stash에서 빼지 않고 표시만 하고, 팔면 책상에서도 내려간다.
// 내 칸은 G.deco 하나: items [{ id, slot, r }] (slot -1은 상자 안), goods [{ mon, kind, rar, base, defect, slot, r }] (r은 45도씩 돌린 횟수), said { 한 번만 한 말 }.
// 놓을 때 bus 'decoPlace' { id, kind: 'item'|'goods', slot }를 보내고, 혼잣말과 사장님과 직원방 반응은 story.js가 받는다. 지나가며 하는 한마디는 여기서.
// 주 넘김(C)은 G.deco를 그대로 두고, 이어 하기는 G를 통째로 담는다. G.deco가 바뀐 것을 보면 update가 책상을 다시 놓는다.
import { THREE, R, W, P, G, N, U, bus } from './core.js';
import { GLTFLoader } from './assets/vendor/loaders/GLTFLoader.js';
import * as WO from './world.js';
import * as UI from './ui.js';
import * as GD from './goods.js';
import { DESK_SAY } from './lines.js';
import { sfx, fanHum } from './audio.js';

const V3 = THREE.Vector3;
const ME = '나';
const STEP = Math.PI / 4;
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// 소품: 모델(assets/deco, 출처는 CREDITS.txt 10번), 크기(h 높이 또는 w 가장 긴 가로), rx 눕히기, ry 모델 앞을 나 쪽으로, snd 놓는 소리
export const ITEMS = [
  { id: 'plant', name: '작은 화분', price: 12000, file: 'plant', h: 0.19, snd: 'placeSoft' },
  { id: 'lamp', name: '탁상 스탠드', price: 24000, file: 'lamp', h: 0.3 },
  { id: 'fan', name: '미니 선풍기', price: 19000, file: 'fan', h: 0.22 },
  { id: 'mug', name: '펜꽂이 머그', price: 8000, file: 'mug', h: 0.15, snd: 'placeClink' },
  { id: 'cushion', name: '낮잠 쿠션', price: 15000, file: 'cushion', w: 0.25, rx: -Math.PI / 2, snd: 'placeSoft' },
  { id: 'bear', name: '곰인형', price: 21000, file: 'bear', h: 0.17, snd: 'placeSoft' },
  { id: 'clock', name: '탁상시계', price: 11000, file: 'clock', h: 0.12 },
  { id: 'trophy', name: '트로피', price: 33000, file: 'trophy', h: 0.2, snd: 'placeClink' },
  { id: 'frame', name: '액자', price: 9000, file: 'frame', h: 0.15, ry: -Math.PI / 2 },
  { id: 'headphones', name: '헤드폰', price: 49000, file: 'headphones', h: 0.1 },
];
const DEF = {}; for (const d of ITEMS) DEF[d.id] = d;

// 내 책상 위 여덟 자리. 책상 가운데에서 dx, dz, 높이 y, 놓을 수 있는 가로 cap. 6, 7은 칸막이 위
const SLOTS = [
  { dx: -0.6, dz: -0.25, y: 0.75, cap: 0.17 },
  { dx: -0.41, dz: -0.25, y: 0.75, cap: 0.17 },
  { dx: 0.41, dz: -0.25, y: 0.75, cap: 0.17 },
  { dx: 0.6, dz: -0.25, y: 0.75, cap: 0.17 },
  { dx: -0.5, dz: 0.19, y: 0.75, cap: 0.26 },
  { dx: 0.58, dz: 0.2, y: 0.75, cap: 0.2 },
  { dx: -0.46, dz: -0.42, y: 1.15, cap: 0.15 },
  { dx: 0.46, dz: -0.42, y: 1.15, cap: 0.15 },
];
const GOODS_FIRST = [6, 7, 1, 2, 0, 3, 5, 4]; // 굿즈는 칸막이 위부터

// ---------- 모델 ----------
// 파일마다 따로 받아 둔다. 게임 중에 늦게 오면 그때 다시 놓는다
const SRC = {};
let dirty = false;
{
  const gl = new GLTFLoader();
  for (const f of ['plant', 'lamp', 'fan', 'mug', 'cushion', 'bear', 'clock', 'trophy', 'frame', 'headphones']) {
    gl.load('assets/deco/' + f + '.glb', (g) => { SRC[f] = g.scene; dirty = true; }, undefined, (e) => console.warn('deco ' + f, e));
  }
}

const H = {};
let ready = false, T = 0, lastDeco = null;
let rig = null;
const built = new Map(); // G.deco 항목 -> { grp, hit, holo, fan, ry0 }
let box = null, boxHit = null, boxShow = null, boxEntry = null;
const slotHits = [];
let hand = null; // 손에 든 것 { e, goods, r, mesh }
let sayT = 0, sayNext = 0, sayDone = {}, syncT = 0, humT = 0, boughtNow = false;
let lampMat = null;
let clCache = null, clT = 0;

function D() {
  let d = G.deco;
  if (!d || typeof d !== 'object') d = G.deco = { items: [], goods: [] };
  if (!Array.isArray(d.items)) d.items = [];
  if (!Array.isArray(d.goods)) d.goods = [];
  return d;
}
const isGoods = (e) => e && e.mon != null;
function deskRef() { return W.desks ? W.desks.find((d) => d.owner === 'me') : null; }
function slotWorld(i, out) { const d = deskRef(), s = SLOTS[i]; return out.set(d.x + s.dx, s.y, d.z + s.dz); }
// 의자 쪽을 보게
function faceRy(i) { const d = deskRef(), s = SLOTS[i]; return Math.atan2(d.seat.x - (d.x + s.dx), d.seat.z - (d.z + s.dz)); }
function taken(i) { const d = D(); return d.items.some((e) => e.slot === i) || d.goods.some((e) => e.slot === i); }
function freeSlot(order) { for (const i of order) if (!taken(i)) return i; return -1; }
function nameOf(e) { if (isGoods(e)) { const m = GD.MONSTERS[e.mon]; return (m ? m.name + ' ' : '') + (GD.ITEM_KIND[e.kind] || '굿즈'); } return DEF[e.id] ? DEF[e.id].name : '소품'; }
const baseOf = (s) => s.base || s.value || 0;

const _bb = new THREE.Box3(), _sz = new V3(), _c = new V3(), _p = new V3();
function modelMesh(def, cap) {
  const src = def && SRC[def.file]; if (!src) return null;
  const inner = src.clone(true);
  inner.position.set(0, 0, 0); inner.rotation.set(def.rx || 0, def.ry || 0, 0); inner.scale.set(1, 1, 1);
  inner.updateMatrixWorld(true);
  _bb.setFromObject(inner); _bb.getSize(_sz); _bb.getCenter(_c);
  let s = def.h ? def.h / Math.max(1e-4, _sz.y) : (def.w || 0.15) / Math.max(1e-4, _sz.x, _sz.z);
  const foot = Math.max(_sz.x, _sz.z) * s; if (cap && foot > cap) s *= cap / foot;
  inner.scale.setScalar(s);
  inner.position.set(-_c.x * s, -_bb.min.y * s, -_c.z * s);
  inner.traverse((m) => {
    if (!m.isMesh) return;
    m.castShadow = false; m.receiveShadow = true;
    if (def.id !== 'lamp') return;
    // 스탠드 갓은 늘 켜 둔 듯 은은하게
    const arr = Array.isArray(m.material) ? m.material : [m.material];
    const out = arr.map((mm) => { if (!mm || mm.name !== 'lamp' || !mm.emissive) return mm; if (!lampMat) { lampMat = mm.clone(); lampMat.emissive = new THREE.Color(0xffd98a); lampMat.emissiveIntensity = 0.75; } return lampMat; });
    m.material = Array.isArray(m.material) ? out : out[0];
  });
  const grp = new THREE.Group(); grp.add(inner);
  return grp;
}
// 굿즈: goods.js itemCanvas 그림을 얇은 판에 붙여 투명 받침에 세움
const PLANE = new THREE.PlaneGeometry(1, 1);
const BASE = new THREE.BoxGeometry(1, 0.006, 0.034);
const BASE_MAT = new THREE.MeshStandardMaterial({ color: 0xe3edf7, transparent: true, opacity: 0.55, roughness: 0.15 });
function goodsMesh(e) {
  if (!R.atlas || !GD.MONSTERS[e.mon]) return null;
  const tex = new THREE.CanvasTexture(GD.itemCanvas(e)); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const hi = e.kind === 'badge' ? 0.08 : e.kind === 'keyring' ? 0.09 : 0.12, wd = hi * 256 / 356;
  const holo = e.rar === 'R' || e.rar === 'S';
  const mat = holo ? GD.holoMat(tex, e.rar) : new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.06, side: THREE.DoubleSide, roughness: 0.4 });
  const card = new THREE.Mesh(PLANE, mat); card.scale.set(wd, hi, 1); card.position.set(0, hi / 2 + 0.005, 0); card.rotation.x = -0.1;
  const base = new THREE.Mesh(BASE, BASE_MAT); base.scale.x = wd * 0.95; base.position.y = 0.003;
  const grp = new THREE.Group(); grp.add(base, card);
  grp.userData.holo = holo ? mat : null;
  grp.userData.dispose = () => { tex.dispose(); mat.dispose(); };
  return grp;
}
function meshFor(e, cap) { return isGoods(e) ? goodsMesh(e) : modelMesh(DEF[e.id], cap); }

// ---------- 책상 위에 놓기와 치우기 ----------
function dropHit(h) { if (!h) return; R.scene.remove(h); const i = W.ia.indexOf(h); if (i >= 0) W.ia.splice(i, 1); if (h.geometry) h.geometry.dispose(); }
function build(e) {
  unbuild(e);
  if (!(e.slot >= 0) || (hand && hand.e === e) || !rig || !deskRef()) return;
  const grp = meshFor(e, SLOTS[e.slot].cap); if (!grp) return;
  slotWorld(e.slot, grp.position);
  const ry0 = faceRy(e.slot) + (e.r || 0) * STEP;
  grp.rotation.y = ry0;
  rig.add(grp); grp.updateMatrixWorld(true);
  const hit = WO.hitBox(new THREE.Box3().setFromObject(grp), { t: 'dcThing', ref: e }, 0.025);
  built.set(e, { grp, hit, holo: grp.userData.holo || null, fan: !isGoods(e) && e.id === 'fan', ry0 });
}
function unbuild(e) {
  const b = built.get(e); if (!b) return; built.delete(e);
  if (b.grp.parent) b.grp.parent.remove(b.grp);
  if (b.grp.userData.dispose) b.grp.userData.dispose();
  dropHit(b.hit);
}
function removeGoods(e) { unbuild(e); const L = D().goods; const i = L.indexOf(e); if (i >= 0) L.splice(i, 1); clCache = null; }

// 책상 옆 바닥 상자: 산 뒤 아직 안 올린 소품이 있을 때만 보임. 맨 위에 다음 것이 삐죽
function nextInBox() { return D().items.find((e) => e.slot < 0 && DEF[e.id] && !(hand && hand.e === e)) || null; }
function makeBox() {
  const d = deskRef(); if (!d || box) return;
  box = WO.prop('boxOpen', { x: d.x + 0.98, z: d.z + 0.1, ry: 0.3, h: 0.22, col: false, cast: false, parent: rig });
  if (!box) return;
  boxHit = WO.hitBox(box.userData.wb, { t: 'dcBox' }, 0.05);
}
function refreshBox() {
  if (!box) return;
  const e = nextInBox();
  box.visible = !!e;
  const i = W.ia.indexOf(boxHit);
  if (e && i < 0) W.ia.push(boxHit); else if (!e && i >= 0) W.ia.splice(i, 1);
  if (boxShow && boxEntry !== e) { box.remove(boxShow); boxShow = null; boxEntry = null; }
  if (e && !boxShow) {
    const m = modelMesh(DEF[e.id], 0.2);
    if (m) { m.position.set(0, box.userData.size.y * 0.4, 0); m.rotation.set(0.12, 0.4, -0.1); box.add(m); boxShow = m; boxEntry = e; }
  }
}

// 들고 있을 때만 빈 자리마다 작은 상자를 깔아 칸막이 위도 겨눌 수 있게
function slotHitsOn(on) {
  for (const h of slotHits) dropHit(h);
  slotHits.length = 0;
  if (!on || !deskRef()) return;
  for (let i = 0; i < SLOTS.length; i++) {
    if (taken(i)) continue;
    slotWorld(i, _p);
    slotHits.push(WO.hitBox(new THREE.Box3(new V3(_p.x - 0.07, _p.y, _p.z - 0.07), new V3(_p.x + 0.07, _p.y + 0.1, _p.z + 0.07)), { t: 'dcSlot', ref: i }, 0.01));
  }
}
// 겨눈 곳에서 가장 가까운 빈 자리. 내 책상이 아니면 -1, 꽉 찼으면 -2
function aimSlot(tg) {
  if (!tg || tg.t === 'npc') return -1;
  const d = deskRef(); if (!d) return -1;
  if (Math.hypot(P.x - d.x, P.z - d.z) > 2.3) return -1;
  if (tg.t === 'dcSlot') return taken(tg.ref) ? -2 : tg.ref;
  const p = tg.point; if (!p) return -1;
  const lx = p.x - d.x, lz = p.z - d.z;
  if (Math.abs(lx) > 0.85 || lz < -0.6 || lz > 0.5 || p.y < 0.55 || p.y > 1.4) return -1;
  let best = -2, bd = 1e9;
  for (let i = 0; i < SLOTS.length; i++) {
    if (taken(i)) continue;
    const s = SLOTS[i]; const dd = (s.dx - lx) * (s.dx - lx) + (s.dz - lz) * (s.dz - lz) + (s.y - p.y) * (s.y - p.y) * 2.2;
    if (dd < bd) { bd = dd; best = i; }
  }
  return best;
}

// ---------- 손 ----------
function heldRot() { return -0.35 + (hand ? hand.r : 0) * STEP; }
function pick(e) {
  if (P.held || !ready) return;
  const goods = isGoods(e);
  const m = meshFor(e, 0.2); if (!m) return;
  unbuild(e); e.slot = -1;
  hand = { e, goods, r: e.r || 0, mesh: m };
  H.holdMesh(m, 'item'); m.rotation.y = heldRot();
  H.setHeld({ k: 'deco', dc: e, goods, mesh: m }); UI.setHeld(nameOf(e));
  if (!goods) refreshBox();
  slotHitsOn(true); clCache = null;
  sfx.pick();
}
function dropHand() {
  const h = hand; if (!h) return;
  if (h.mesh.parent) h.mesh.parent.remove(h.mesh);
  if (h.mesh.userData.dispose) h.mesh.userData.dispose();
  if (P.held && P.held.dc === h.e) H.clearHeld();
  hand = null; slotHitsOn(false);
}
function place(slot) {
  const h = hand; if (!h || taken(slot)) { sfx.bad(); return; }
  dropHand();
  h.e.slot = slot; h.e.r = h.r;
  build(h.e); clCache = null;
  const snd = h.goods ? 'placeHard' : (DEF[h.e.id].snd || 'placeHard');
  sfx[snd](0);
  bus.emit('decoPlace', { id: h.goods ? 'goods' : h.e.id, kind: h.goods ? 'goods' : 'item', slot, rar: h.goods ? h.e.rar : '', mon: h.goods ? h.e.mon : -1 });
}
// 소품은 상자로, 굿즈는 책상에서 내림(지갑에는 그대로)
function stow() {
  const h = hand; if (!h) return;
  dropHand();
  if (h.goods) { removeGoods(h.e); sfx.placeSoft(0); }
  else { h.e.slot = -1; refreshBox(); sfx.boxFold(); }
}
function turnHeld() { if (!hand) return; hand.r = (hand.r + 1) & 7; hand.mesh.rotation.y = heldRot(); sfx.key(); }
function turn(e) {
  e.r = ((e.r || 0) + 1) & 7;
  const b = built.get(e); if (b) { b.ry0 = faceRy(e.slot) + e.r * STEP; b.grp.rotation.y = b.ry0; }
  sfx.key();
}
// 던져도 안 날아가고(chaos가 모르는 물건), 하루가 끝나거나 맞아서 손에서 빠지면 여기로
function lostHand() {
  const h = hand; hand = null; slotHitsOn(false);
  if (h.mesh.parent) h.mesh.parent.remove(h.mesh);
  if (h.mesh.userData.dispose) h.mesh.userData.dispose();
  if (h.goods) removeGoods(h.e); else { h.e.slot = -1; refreshBox(); }
}

// ---------- main context0 고리 ----------
// 빈손일 때 (SL.context 다음)
export function context(tg) {
  if (!ready || !tg) return null;
  if (tg.t === 'dcCard') { if (!cardWant() || cAnim) return null; return { a: '명함 상자 열기', doA: openCard, e: '명함 상자 열기', doE: openCard }; }
  if (tg.t === 'dcBox') { const e = nextInBox(); if (!e) return null; return { a: nameOf(e) + ' 꺼내기', doA: () => pick(e) }; }
  if (tg.t === 'dcThing') {
    const e = tg.ref; if (!e || !built.has(e)) return null;
    return { a: nameOf(e) + ' 들기', doA: () => pick(e), e: '돌리기', doE: () => turn(e) };
  }
  return null;
}
// 꾸밀 것을 들고 있을 때 (SL.contextHeld 다음). 내 물건이 아니면 null
export function contextHeld(tg, h) {
  if (!ready || !h || h.k !== 'deco' || !hand || h.dc !== hand.e) return null;
  const goods = hand.goods;
  const c = { b: goods ? '치우기' : '상자에 넣기', doB: stow, e: '돌리기', doE: turnHeld };
  const s = aimSlot(tg);
  if (s >= 0) { c.a = goods ? '책상에 세우기' : '책상에 두기'; c.doA = () => place(s); }
  else if (s === -2) { c.a = '책상이 꽉 찼어요'; c.doA = () => sfx.bad(); }
  else if (!goods && tg && tg.t === 'dcBox') { c.a = '상자에 넣기'; c.doA = stow; }
  return c;
}

// ---------- 굿즈 세우기 (폰 지갑, PC 내 자리) ----------
// 책상에 선 굿즈마다 지갑의 몇 번째 것인지 짝지음. 짝이 없으면 판 것
function claim() {
  const S = G.stash || [], used = new Set(), map = new Map(), lost = [];
  for (const e of D().goods) {
    let hit = -1;
    for (let i = 0; i < S.length; i++) {
      if (used.has(i)) continue; const s = S[i];
      // v6 M: 사인 등급과 가품도 같아야 같은 굿즈 (옛 저장의 e에는 둘 다 없음)
      if (s && s.mon === e.mon && s.kind === e.kind && (s.rar || 'N') === e.rar && (s.defect || '') === e.defect && baseOf(s) === e.base && (s.sign == null ? e.sign == null : s.sign === e.sign) && !!s.fake === !!e.fake) { hit = i; break; }
    }
    if (hit < 0) lost.push(e); else { used.add(hit); map.set(hit, e); }
  }
  return { map, lost };
}
function claimNow() { const t = performance.now(); if (!clCache || t - clT > 250) { clCache = claim(); clT = t; } return clCache; }
function syncGoods() {
  const { lost } = claim();
  for (const e of lost) { if (hand && hand.e === e) dropHand(); removeGoods(e); }
  clCache = null;
}
function toggleGoods(i) {
  if (!ready) return;
  const s = (G.stash || [])[i]; if (!s || s.mon == null || !s.kind) return;
  const on = claim().map.get(i);
  if (on) {
    if (hand && hand.e === on) dropHand();
    removeGoods(on); sfx.placeSoft(0); UI.toast('책상에서 내렸어요');
  } else {
    const slot = freeSlot(GOODS_FIRST);
    if (slot < 0) { sfx.bad(); UI.toast('책상에 자리가 없어요', 'bad'); return; }
    const e = { mon: s.mon, kind: s.kind, rar: s.rar || 'N', base: baseOf(s), defect: s.defect || '', slot, r: 0 };
    if (s.sign != null) { e.sign = s.sign; e.signSeed = s.signSeed || 0; } // v6 M: 사인 그림도 같이 (goods.js itemCanvas)
    if (s.fake) e.fake = true;
    D().goods.push(e); build(e); sfx.placeHard(0);
    UI.toast('책상에 세워 뒀어요', 'good');
    bus.emit('decoPlace', { id: 'goods', kind: 'goods', slot, rar: e.rar, mon: e.mon });
  }
  clCache = null;
  if (hand) slotHitsOn(true);
  UI.renderPhone(); UI.renderPC();
}
// 지갑 줄 끝 단추 (ui.js walletStash가 부름)
function walletRow(s2) {
  if (!ready || !s2 || s2.mon == null || !s2.kind) return '';
  const i = (G.stash || []).indexOf(s2); if (i < 0) return '';
  const on = claimNow().map.has(i);
  return `<button class="btn sm dcB${on ? ' on' : ''}" data-act="decoGoods" data-v="${i}">${on ? '내리기' : '책상에 세우기'}</button>`;
}

// ---------- PC '내 자리' ----------
// 오피스몰(회사 법인카드)과 헷갈리지 않게 돈은 늘 '내 돈'으로 적음
function buy(id) {
  const def = DEF[id]; if (!def || !ready) return;
  const d = D(); if (d.items.some((x) => x.id === id)) return;
  if ((G.money || 0) < def.price) { sfx.bad(); UI.toast('내 돈이 모자라요', 'bad'); return; }
  G.money -= def.price; d.items.push({ id, slot: -1, r: 0 });
  sfx.coin(); refreshBox(); UI.hud(); UI.renderPC();
  boughtNow = true;
}
function pcHtml() {
  const d = D(), cl = claimNow();
  let h = `<div class="dcApp"><div class="dcM"><span>내 돈</span><b>${U.won(G.money)}</b></div><div class="lab">내 돈으로 내 책상 꾸미기</div><div class="dcL">`;
  for (const def of ITEMS) {
    const e = d.items.find((x) => x.id === def.id);
    const right = !e ? `<button class="btn sm main" data-act="decoBuy" data-v="${def.id}">내 돈으로 사기</button>`
      : `<em>${e.slot >= 0 ? '책상 위' : hand && hand.e === e ? '손에 있어요' : '책상 옆 상자'}</em>`;
    h += `<div class="dcI${e ? ' own' : ''}"><span><b>${esc(def.name)}</b>${e ? '' : `<small>${U.won(def.price)}</small>`}</span>${right}</div>`;
  }
  h += '</div>';
  const S = G.stash || []; const list = [];
  S.forEach((s, i) => { if (s && s.mon != null && s.kind) list.push(i); });
  h += `<div class="lab">내 굿즈 세우기${freeSlot(GOODS_FIRST) < 0 ? ' <small>책상이 꽉 찼어요</small>' : ''}</div>`;
  if (!list.length) return h + '<div class="empty">아직 가진 괴짜몬 굿즈가 없어요</div></div>';
  const rk = (i) => GD.RAR_RANK[S[i].rar] || 0;
  list.sort((a, b) => (cl.map.has(b) - cl.map.has(a)) || (rk(b) - rk(a)) || a - b);
  h += '<div class="dcG">' + list.slice(0, 40).map((i) => {
    const s = S[i], on = cl.map.has(i), img = GD.itemThumb(s);
    return `<div class="dcR${on ? ' on' : ''}">${img ? `<img src="${img}" alt="">` : ''}<span>${esc(s.name)}<small>${GD.RAR_NAME[s.rar] || ''}${s.defect ? ', 불량' : ''}</small></span><button class="btn sm${on ? '' : ' main'}" data-act="decoGoods" data-v="${i}">${on ? '내리기' : '세우기'}</button></div>`;
  }).join('') + '</div>';
  return h + '</div>';
}
function onUi(a, v) {
  if (a === 'decoBuy') buy(v);
  else if (a === 'decoGoods') toggleGoods(Number(v));
  else if (a === 'decoCard') { const L = D().cards; if (Array.isArray(L) && L.length) showCard(L[L.length - 1]); }
}
// PC를 닫을 때, 처음 산 날 한 번만 혼잣말 (어디로 갔는지 알려 줌)
function onPcClosed() {
  if (!boughtNow) return; boughtNow = false;
  const d = D(); const sd = d.said || (d.said = {});
  if (sd.buy || !nextInBox()) return;
  sd.buy = true;
  setTimeout(() => UI.say(ME, '책상 옆 상자에 들어왔네. 꺼내서 올려 놔야지', 2.6), 300);
}

// ---------- 지나가다 한마디 ----------
const WHO = ['kim', 'park', 'chaerin', 'choi', 'newbie', 'boss'];
function topics() {
  const d = D(), out = [];
  for (const e of d.items) if (e.slot >= 0) out.push(e.id);
  let g = 0, r = '';
  for (const e of d.goods) if (e.slot >= 0) { g++; if (e.rar === 'S') r = 'S'; else if (e.rar === 'R' && r !== 'S') r = 'R'; }
  if (g) out.push('goods');
  if (r) out.push('goods' + r);
  if (d.items.filter((e) => e.slot >= 0).length + g >= 6) out.push('many');
  return out;
}
function pickLine(id, tops) {
  // 시크릿이 서 있으면 반은 그 말부터
  const order = tops.indexOf('goodsS') >= 0 && Math.random() < 0.5 ? ['goodsS'] : U.shuffle(tops.slice());
  for (const k of order) {
    const L = DESK_SAY[k]; if (!L) continue;
    const own = L[id], any = id === 'boss' ? null : L.any;
    const pool = own && (!any || Math.random() < 0.6) ? own : any;
    if (pool && pool.length) return U.pick(pool);
  }
  return '';
}
function passBy() {
  if (G.phase === 'end' || (G.t || 0) < sayNext) return;
  const d = deskRef(); if (!d || Math.hypot(P.x - d.x, P.z - d.z) > 7) return;
  const tops = topics(); if (!tops.length) return;
  for (const id of WHO) {
    const a = N.byId[id]; if (!a || sayDone[id]) continue;
    if (a.gone || !a.root.visible || a.carried || a.sitting || a.stun > 0 || !a.path) continue;
    if (a.data && (a.data.outside || a.data.away || a.data.script)) continue;
    if (a.bs && (a.bs.mode === 'down' || a.bs.mode === 'butt' || a.bs.mode === 'fly')) continue;
    if (U.dist2(a.pos.x, a.pos.z, d.x, d.z) > 1.7 * 1.7) continue;
    const text = pickLine(id, tops); if (!text) continue;
    sayDone[id] = true; sayNext = (G.t || 0) + U.rand(60, 120);
    a.say(text, 3, false); UI.say(a.name || id, text, 3);
    return;
  }
}

// 미니 선풍기: 고개를 천천히 돌리고, 가까이 가면 바람 소리
function hum() {
  let v = 0;
  for (const b of built.values()) {
    if (!b.fan) continue;
    const p = b.grp.position, dd = Math.hypot(P.x - p.x, P.z - p.z);
    if (dd < 3.2) { const k = 1 - dd / 3.2; v = Math.max(v, 0.045 * k * k); }
  }
  fanHum(v);
}

// ---------- 명함 상자 (R, v6) ----------
// 직급이 바뀐 날 아침 내 키보드 위에 명함 상자. story.js가 G.flags.cardBox { to, d, mid }를 놓고, 여기서는 그게 있으면 상자를 보인다
// 상자는 props.glb boxClosed/boxOpen(Kenney, CC0)을 흰 종이 상자로 칠하고 납작하게. 뚜껑의 글은 캔버스 종이
// 들어서 열면 명함 그림이 잠깐 뜨고 G.deco.cards에 한 장 남아 폰 지갑에 보인다(파는 곳 없음). 다 열면 bus 'cardOpen' { to, mid }
const CARD_TITLE = { staff: '사원', mid: '수습 사원', lead: '팀쟝' };
const CARD_FONT = '"Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",system-ui,sans-serif';
const CARD_Y = 0.772;
let cBox = null, cHit = null, cKey = null, cAnim = null, cTimer = 0;
const cardTitle = (c) => CARD_TITLE[c && c.mid ? 'mid' : c && c.to] || '사원';
function cardWant() { const c = G.flags && G.flags.cardBox; return c && (c.to === 'staff' || c.to === 'lead') ? c : null; }
const cardKeyOf = (c) => (c ? c.to + (c.mid ? 'm' : '') + c.d : '');
function dropCardBox() {
  if (cBox) { if (cBox.parent) cBox.parent.remove(cBox); cBox.traverse((m) => { if (m.userData && m.userData.dcTex) { m.userData.dcTex.dispose(); m.material.dispose(); } }); }
  cBox = null; dropHit(cHit); cHit = null;
}
// 뚜껑에 붙은 종이: 회사 이름과 '명함 100매'
function lidCanvas() {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 160;
  const g = cv.getContext('2d');
  g.fillStyle = '#fbfaf6'; g.fillRect(0, 0, 256, 160);
  g.fillStyle = '#ffd23f'; g.fillRect(0, 0, 256, 18);
  g.fillStyle = '#25304a'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '900 30px ' + CARD_FONT; g.fillText('진수네 스튜디오', 128, 70);
  g.font = '700 24px ' + CARD_FONT; g.fillStyle = '#6b7383'; g.fillText('명함 100매', 128, 116);
  return cv;
}
function makeCardBox(open, lift) {
  const d = deskRef(); if (!d || !rig) return;
  const g = WO.prop(open ? 'boxOpen' : 'boxClosed', { x: d.x, z: d.z + 0.12, y: CARD_Y + (lift || 0), ry: 0.18, len: 0.12, col: false, cast: false, tint: { wood: '#f4f1ea', woodDark: '#25304a' }, parent: rig });
  if (!g) return;
  g.scale.y = 0.42;
  if (!open) {
    const tex = new THREE.CanvasTexture(lidCanvas()); tex.colorSpace = THREE.SRGBColorSpace;
    const lid = new THREE.Mesh(PLANE, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }));
    const sz = g.userData.size;
    lid.scale.set(sz.x * 0.82, sz.z * 0.6, 1); lid.rotation.x = -Math.PI / 2; lid.position.y = sz.y + 0.004;
    lid.userData.dcTex = tex; g.add(lid);
  }
  g.updateMatrixWorld(true);
  cBox = g;
  if (!open && !lift) cHit = WO.hitBox(new THREE.Box3().setFromObject(g), { t: 'dcCard' }, 0.04);
}
function openCard() {
  const c = cardWant(); if (!c || !cBox || cAnim) return;
  dropHit(cHit); cHit = null;
  cAnim = { t: 0, c, open: false };
  sfx.pick();
}
// 매 프레임: 상자가 있어야 하는지 보고, 들어 올려 여는 짧은 움직임
function cardTick(dt) {
  if (cAnim) {
    const a = cAnim; a.t += dt;
    if (!a.open) {
      const k = Math.min(1, a.t / 0.38), e = 1 - (1 - k) * (1 - k);
      if (cBox) { cBox.position.y = CARD_Y + 0.16 * e; cBox.rotation.x = 0.45 * e; }
      if (k >= 1) { a.open = true; dropCardBox(); makeCardBox(true, 0.16); if (cBox) cBox.rotation.x = 0.45; sfx.boxOpen(); showCard(a.c); cardTaken(a.c); }
    } else if (a.t > 1.5) { dropCardBox(); cAnim = null; cKey = ''; }
    return;
  }
  const c = cardWant(), key = cardKeyOf(c);
  if (key !== cKey) { dropCardBox(); cKey = key; if (c) { makeCardBox(false); if (!cBox) cKey = null; } } // 책상이나 모델이 아직이면 다음 프레임에 다시
}
function cardTaken(c) {
  const d = D(); if (!Array.isArray(d.cards)) d.cards = [];
  d.cards.push({ to: c.to, mid: !!c.mid, w: G.week_n || 1 });
  G.flags.cardBox = null;
  bus.emit('cardOpen', { to: c.to, mid: !!c.mid });
  UI.renderPhone();
}
// 명함 그림 (90x50 비율). 지갑 작은 그림도 같은 것
function cardCanvas(c, W0) {
  const w = W0 || 720, h = Math.round(w * 5 / 9), k = w / 720;
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d'); g.scale(k, k);
  g.fillStyle = '#fbfaf6'; g.fillRect(0, 0, 720, 400);
  g.fillStyle = '#ffd23f'; g.fillRect(0, 0, 22, 400);
  g.fillStyle = '#25304a'; g.beginPath(); g.arc(86, 78, 30, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#fff'; g.font = '900 32px ' + CARD_FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('진', 86, 80);
  g.textAlign = 'left'; g.fillStyle = '#25304a'; g.font = '800 30px ' + CARD_FONT; g.fillText('진수네 스튜디오', 132, 80);
  g.font = '900 76px ' + CARD_FONT; g.fillText(cardTitle(c), 64, 220);
  g.fillStyle = '#6b7383'; g.font = '700 28px ' + CARD_FONT; g.fillText('굿즈팀', 66, 286);
  g.fillStyle = '#9aa1ad'; g.font = '700 22px ' + CARD_FONT; g.fillText('마사장TV 공식 굿즈샵', 66, 352);
  return cv;
}
function showCard(c) {
  css();
  let el = document.getElementById('dcCardOv');
  if (!el) { el = document.createElement('div'); el.id = 'dcCardOv'; (document.getElementById('ui') || document.body).appendChild(el); }
  el.innerHTML = ''; el.appendChild(cardCanvas(c, R.mobile ? 540 : 720));
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  clearTimeout(cTimer); cTimer = setTimeout(() => el.classList.remove('show'), 2800);
}
const thumbs = {};
function walletCard() {
  const L = Array.isArray(D().cards) ? D().cards : []; const c = L[L.length - 1]; if (!c) return '';
  const k = cardKeyOf(Object.assign({ d: '' }, c));
  if (!thumbs[k]) { try { thumbs[k] = cardCanvas(c, 180).toDataURL(); } catch (e) { thumbs[k] = ''; } }
  return `<div class="lab">내 명함</div><div class="dcCardRow">${thumbs[k] ? `<img src="${thumbs[k]}" alt="">` : ''}<span>진수네 스튜디오<small>${esc(cardTitle(c))}</small></span><button class="btn sm" data-act="decoCard">보기</button></div>`;
}

// ---------- 다시 놓기 ----------
// 시작, 이어 하기, 주 넘김, 모델이 늦게 온 때. G.deco가 통째로 바뀌어도(이어 하기) 여기서 다시 읽음
function rebuildAll() {
  lastDeco = G.deco; const d = D(); lastDeco = d;
  for (const e of Array.from(built.keys())) unbuild(e);
  if (hand) dropHand();
  const seen = new Set(), used = new Set();
  d.items = d.items.filter((e) => e && DEF[e.id] && !seen.has(e.id) && seen.add(e.id));
  for (const e of d.items) { if (!(e.slot >= 0 && e.slot < SLOTS.length) || used.has(e.slot)) e.slot = -1; else used.add(e.slot); e.r = (e.r | 0) & 7; }
  d.goods = d.goods.filter((e) => e && e.mon != null && e.slot >= 0 && e.slot < SLOTS.length && !used.has(e.slot) && used.add(e.slot));
  for (const e of d.goods) e.r = (e.r | 0) & 7;
  for (const e of claim().lost) { const i = d.goods.indexOf(e); if (i >= 0) d.goods.splice(i, 1); }
  for (const e of d.items) build(e);
  for (const e of d.goods) build(e);
  clCache = null;
  if (boxShow) { box.remove(boxShow); boxShow = null; boxEntry = null; }
  refreshBox();
}

function css() {
  if (document.getElementById('dcStyle')) return;
  const s = document.createElement('style'); s.id = 'dcStyle';
  s.textContent = `
.dcApp .dcM{display:flex;justify-content:space-between;align-items:center;background:#1b1e24;color:#fff;border-radius:12px;padding:10px 14px;font-weight:800}
.dcApp .dcM b{color:var(--yel);font-size:18px}
.dcL{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:8px}
.dcI{display:flex;align-items:center;justify-content:space-between;gap:8px;background:#fff;border-radius:12px;padding:8px 10px;min-height:46px;box-shadow:0 1px 3px rgba(0,0,0,.08)}
.dcI span{min-width:0}
.dcI b{display:block;font-size:14px}
.dcI small{display:block;font-size:12px;color:#6b7383;font-weight:700}
.dcI em{font-style:normal;font-size:12px;font-weight:800;color:#2f9e44;white-space:nowrap}
.dcI .btn{flex:none}
.dcG{display:flex;flex-direction:column;gap:6px}
.dcR{display:flex;align-items:center;gap:10px;background:#fff;border-radius:12px;padding:6px 10px;box-shadow:0 1px 3px rgba(0,0,0,.08)}
.dcR.on{box-shadow:inset 0 0 0 2px var(--yel)}
.dcR img{width:34px;height:47px;object-fit:contain;flex:none}
.dcR span{flex:1;min-width:0;font-weight:800;font-size:14px}
.dcR span small{display:block;font-size:11px;color:#8a93a3;font-weight:700}
.dcR .btn{flex:none}
.wal .st .dcB{flex:none;min-height:28px;padding:3px 8px;font-size:12px}
.wal .st .dcB.on{background:#1b1e24;color:#fff}
#dcCardOv{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none;z-index:6;opacity:0;transition:opacity .25s}
#dcCardOv.show{opacity:1}
#dcCardOv canvas{width:min(78vw,420px);height:auto;border-radius:10px;box-shadow:0 18px 40px rgba(0,0,0,.45);transform:translateY(24px) rotate(-4deg) scale(.9);transition:transform .45s cubic-bezier(.2,1.4,.4,1)}
#dcCardOv.show canvas{transform:translateY(0) rotate(-2deg) scale(1)}
.dcCardRow{display:flex;align-items:center;gap:10px;background:#fff;border-radius:12px;padding:6px 10px;box-shadow:0 1px 3px rgba(0,0,0,.08)}
.dcCardRow img{width:72px;height:40px;border-radius:4px;box-shadow:0 1px 3px rgba(0,0,0,.2);flex:none}
.dcCardRow span{flex:1;min-width:0;font-weight:800;font-size:14px}
.dcCardRow span small{display:block;font-size:12px;color:#6b7383;font-weight:700}
.dcCardRow .btn{flex:none}`;
  document.head.appendChild(s);
}

// ---------- 시작 ----------
// main.js 맨 아래 SL.init 옆. 손잡이는 slack.js와 같은 꼴
export function init(h) {
  Object.assign(H, h);
  if (typeof document !== 'undefined') css();
  UI.EXT.pc.deco = pcHtml;
  UI.EXT.walletRow = walletRow;
  UI.EXT.walletCard = walletCard;
  bus.on('ui', onUi);
  bus.on('pcClosed', onPcClosed);
}
// startGame의 SL.initWorld 다음 (새 판, 이어 하기, 다음 주 출근 모두 이 줄을 지남)
export function initWorld() {
  if (!rig) { rig = new THREE.Group(); rig.name = 'dcRig'; R.scene.add(rig); }
  makeBox();
  ready = true;
  rebuildAll();
}
// startDayFlow의 SL.onDayStart 다음
export function onDayStart() {
  if (!ready) return;
  sayDone = {}; sayNext = (G.t || 0) + U.rand(40, 90);
  rebuildAll();
  fanHum(0);
}
// frame의 SL.update 옆
export function update(dt) {
  if (!ready) return;
  T += dt;
  if (dirty || G.deco !== lastDeco) { dirty = false; rebuildAll(); }
  if (hand && (!P.held || P.held.dc !== hand.e)) lostHand();
  for (const b of built.values()) {
    if (b.holo) b.holo.uniforms.time.value = T;
    if (b.fan) b.grp.rotation.y = b.ry0 + Math.sin(T * 0.7) * 0.5;
  }
  cardTick(dt);
  syncT -= dt; if (syncT <= 0) { syncT = 1; syncGoods(); }
  humT -= dt; if (humT <= 0) { humT = 0.2; hum(); }
  sayT -= dt; if (sayT <= 0) { sayT = 0.7; passBy(); }
}
