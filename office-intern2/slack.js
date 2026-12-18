// 사무실 딴짓: 자판기, 탕비실 냉장고와 전자레인지, 사장님 의자, 화장실, 엎드려 자기, 의자 타기.
// 수치는 여기서 바꾸지 않는다. 시작, 끝, 들킴을 bus 'slack'으로 알리고 반응과 수치는 받는 쪽이 맡는다.
import { THREE, R, W, P, G, N, U, CFG, bus } from './core.js';
import * as WO from './world.js';
import * as UI from './ui.js';
import * as ST from './story.js';
import * as CH from './chaos.js';
import * as BR from './brawl.js';
import { sfx } from './audio.js';

const V3 = THREE.Vector3;
const FONT = '"Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",system-ui,sans-serif';
const PRICE = 1500, ROLL = 1.6, ME = '나';
const FOOD = { owner: 'park', food: '고등어 반찬' };
const H = {};
let ready = false, T = 0;

const vend = { x: 0, z: 0, busy: 0, pend: '', out: 0, cd: 0, aim: -9 };
const fr = { grp: null, x: 0, z: 0, doors: [], open: false, k: 0 };
const boss = { grp: null, ry0: 0 };
const mic = { x: 0, z: 0, t: 0, has: '', mats: [] };
const loo = { x: -0.6, z: 9.5 };
const items = []; // 바닥이나 책상에 내려놓은 캔, 반찬
const boost = { t: 0 };
let seat = null, nap = null, wc = null, eat = null, sip = null;
const gate = { block: false, last: 0 }; // 자다 깨면 A를 한 번 떼야 다시 잠
let rig = null, dimEl = null, dimV = 0;

// ---------- 공용 ----------
// 내 칸은 G.fun 하나. 날이 바뀌면 하루치를 새로
function fun() {
  const f = G.fun = G.fun || {};
  if (f.day !== G.day) { f.day = G.day; f.toilet = 0; f.fish = true; f.stuck = 0; delete f.smell; }
  return f;
}
// by는 본 사람(받힌 사람) id, CCTV면 null. 사람 객체는 agent로 같이 보냄
function emit(kind, phase, by, x, z, more) {
  const ag = by && typeof by === 'object' ? by : null;
  bus.emit('slack', Object.assign({ kind, phase, by: ag ? ag.id : (by || null), agent: ag, x: x === undefined ? P.x : x, z: z === undefined ? P.z : z }, more || {}));
}
// 누가 보나: 사장님(story.watched), 같은 구역의 가까운 사람, 켜진 CCTV
function zoneOf(x, z) { if (z < 0) return 'out'; if (z < 10) return 'hall'; if (x < -4) return 'boss'; if (x < 1) return 'ware'; if (x < 5) return 'meet'; return 'studio'; }
function seer(o) {
  const w = ST.watched();
  if (w === 'boss') return { by: N.byId.boss || null, via: 'boss' };
  if (o.r) {
    const zn = zoneOf(P.x, P.z); let best = null, bd = o.r * o.r;
    for (const a of N.list) {
      if (a.gone || a.carried || !a.root.visible || a.data.outside) continue;
      if (a.bs && (a.bs.mode === 'down' || a.bs.mode === 'butt' || a.bs.mode === 'fly')) continue;
      if (o.standing && a.sitting) continue;
      if (zoneOf(a.pos.x, a.pos.z) !== zn) continue;
      const dx = P.x - a.pos.x, dz = P.z - a.pos.z, d2 = dx * dx + dz * dz; if (d2 > bd) continue;
      // 등 돌리고 있으면 못 봄 (아주 가까우면 봄)
      if (o.look && d2 > (o.near || 0) * (o.near || 0)) { const d = Math.sqrt(d2) || 1; if ((Math.sin(a.ry) * dx + Math.cos(a.ry) * dz) / d < 0.3) continue; }
      best = a; bd = d2;
    }
    if (best) return { by: best, via: 'near' };
  }
  if (o.cctv && w === 'cctv') return { by: null, via: 'cctv' };
  return null;
}
function caught(kind, w, x, z, more) { emit(kind, 'caught', w.by, x, z, Object.assign({ via: w.via }, more || {})); }
// 게임 시간만 앞으로 (실시간 타이머는 그대로 둠)
function addGameSec(sec) { if (sec > 0) ST.tick(1e-4, sec / 1e-4); }
function findProp(name, x, z) {
  let best = null, bd = 1;
  for (const o of R.scene.children) {
    const c = o.children && o.children[0]; if (!c || c.name !== name) continue;
    const d = U.dist2(o.position.x, o.position.z, x, z); if (d < bd) { best = o; bd = d; }
  }
  return best;
}
function canvasPlane(w, h, pw, ph, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 }));
}
function css() {
  if (document.getElementById('slStyle')) return;
  const st = document.createElement('style'); st.id = 'slStyle';
  st.textContent = '#slDim{position:fixed;inset:0;background:#05070c;opacity:0;pointer-events:none;z-index:1}';
  document.head.appendChild(st);
  dimEl = document.createElement('div'); dimEl.id = 'slDim'; document.body.appendChild(dimEl);
}

// ---------- 시작 ----------
export function init(h) {
  Object.assign(H, h);
  // 자판기를 보고 F를 떼면 주먹 대신 발로 찬다. brawl보다 먼저 받아 주먹은 취소
  window.addEventListener('keyup', (e) => { if ((e.key || '').toLowerCase() === 'f') kickRelease(); }, true);
  document.addEventListener('pointerup', (e) => { if (e.target && e.target.closest && e.target.closest('#bF')) kickRelease(); }, true);
}
export function initWorld() {
  css();
  rig = new THREE.Group(); rig.name = 'slRig'; R.scene.add(rig);
  // 자판기
  if (W.vending) { const wb = W.vending.userData.wb; const c = wb.getCenter(new V3()); vend.x = c.x; vend.z = c.z; WO.hitBox(wb, { t: 'slVend' }, 0.03); }
  // 탕비실 냉장고: 문 둘, 왼쪽 문에 박 과장 쪽지
  fr.grp = findProp('fridge', 6.3, 9.55);
  if (fr.grp) {
    const wb = fr.grp.userData.wb; const c = wb.getCenter(new V3()); fr.x = c.x; fr.z = c.z;
    WO.hitBox(wb, { t: 'slFridge' }, 0.03);
    for (const [nm, dir] of [['doorLeft', -1], ['doorRight', 1]]) { const d = fr.grp.getObjectByName(nm); if (d) fr.doors.push({ o: d, dir, ry0: d.rotation.y }); }
    const dl = fr.grp.getObjectByName('doorLeft');
    if (dl) {
      const note = canvasPlane(128, 128, 0.066, 0.066, (g, w, h) => {
        g.fillStyle = '#ffe066'; g.fillRect(0, 0, w, h); g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillStyle = '#343a40'; g.font = '800 24px ' + FONT; g.fillText('박 과장 거', w / 2, h * 0.36);
        g.fillStyle = '#e03131'; g.font = '900 24px ' + FONT; g.fillText('손대지 마', w / 2, h * 0.68);
      });
      note.position.set(0.1, 0.16, 0.047); note.rotation.z = 0.07; dl.add(note);
    }
  }
  // 사장님 의자
  boss.grp = findProp('execChair', -6.0, 13.3);
  if (boss.grp) { boss.ry0 = boss.grp.rotation.y; WO.hitBox(boss.grp.userData.wb, { t: 'slBossChair' }, 0.02); }
  // 전자레인지: 유리만 따로 빛나게
  const mw = findProp('microwave', 7.62, 8.6);
  if (mw) {
    const wb = mw.userData.wb; const c = wb.getCenter(new V3()); mic.x = c.x; mic.z = c.z;
    WO.hitBox(wb, { t: 'slMicro' }, 0.04);
    mw.traverse((m) => {
      if (!m.isMesh) return;
      const arr = Array.isArray(m.material) ? m.material : [m.material];
      const out = arr.map((mm) => { if (!/glass/i.test(mm.name || '') || !mm.emissive) return mm; const n = mm.clone(); n.emissive = new THREE.Color(0xffc96b); n.emissiveIntensity = 0; mic.mats.push(n); return n; });
      m.material = Array.isArray(m.material) ? out : out[0];
    });
  }
  // 화장실 문: 복도 뒤 벽(z=10), 창고 문과 화분 사이. 문에 WC 글자
  const dw = WO.prop('doorway', { x: loo.x, z: 9.8, ry: Math.PI, h: 2.1, col: false });
  if (dw) {
    const sz = dw.userData.size;
    dw.position.z = 9.92 - sz.z / 2; dw.updateMatrixWorld(true);
    WO.hitBox(new THREE.Box3().setFromObject(dw), { t: 'slToilet' }, 0.04);
    const sign = canvasPlane(128, 64, 0.26, 0.13, (g, w, h) => {
      g.fillStyle = '#f1f3f5'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#1c7ed6'; g.font = '900 40px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('WC', w / 2, h * 0.54);
    });
    sign.position.set(0, sz.y * 0.74, sz.z / 2 + 0.006); dw.add(sign);
  }
  fun();
  ready = true;
}
export function onDayStart() {
  if (!ready) return;
  if (seat) { const s = seat; seat = null; if (s.rec) { s.rec.held = false; CH.grabHome(s.rec); } }
  if (boss.grp) boss.grp.rotation.y = boss.ry0;
  nap = null; eat = null; sip = null; boost.t = 0; gate.block = false;
  if (wc) { wc = null; UI.fade(false); }
  mic.t = 0; mic.has = ''; glow(false);
  vend.busy = 0; vend.pend = ''; vend.out = 0; vend.cd = 0;
  fr.open = false; fr.k = 0; doorsAt(0);
  while (items.length) liftItem(items[0]);
  if (rig) { rig.position.y = 0; if (R.camera.parent === rig) R.scene.add(R.camera); }
  dimV = 0; if (dimEl) { dimEl._v = 0; dimEl.style.opacity = 0; }
  fun();
}

// ---------- 바라볼 때 할 수 있는 일 ----------
// 빈손일 때 (main context0의 if (!h) 첫 줄에서 부름)
export function context(tg) {
  if (!ready) return null;
  if (seat || nap) return seatCtx();
  const t = tg ? tg.t : null; if (!t) return null;
  const c = {};
  if (t === 'slVend') {
    if (tg.dist < 1.8) { vend.aim = T; c.f = '차기'; }
    if (vend.out > 0) { c.a = '캔 꺼내기'; c.doA = () => holdItem('can'); }
    else if (vend.busy > 0) { c.a = '덜컹...'; c.doA = () => {}; }
    else { c.a = '음료 뽑기 ' + U.num(PRICE) + '원'; c.doA = buy; }
    return c;
  }
  if (t === 'slFridge') return fridgeCtx(c);
  if (t === 'slBossChair') { if (taken(boss.grp.position)) return null; c.a = '앉기'; c.doA = () => sit('boss', boss.grp, null); return c; }
  if (t === 'slItem') { c.a = tg.ref.sl === 'fish' ? '고등어 집기' : '캔 집기'; c.doA = () => pickItem(tg.ref); return c; }
  if (t === 'slMicro') {
    if (mic.t > 0) { c.a = '돌아가는 중'; c.doA = () => {}; return c; }
    if (mic.has === 'hot') { c.a = '꺼내 먹기'; c.doA = eatHot; return c; }
    return null;
  }
  if (t === 'slToilet') { c.a = '화장실 가기'; c.doA = goToilet; return c; }
  // 바퀴 의자: 누가 앉아 있으면 원래대로(의자 빼기 장난)
  if (t === 'grab' && tg.ref && tg.ref.kind === 'chair' && rideable(tg.ref)) {
    c.a = '앉기'; c.doA = () => sit('ride', tg.ref.mesh, tg.ref);
    c.e = '의자 들기'; c.doE = () => pickChair(tg.ref);
    return c;
  }
  if (t === 'surface' && tg.point && atMyDesk(tg.point)) { c.a = '엎드려 자기'; c.doA = napKeep; c.repeat = true; return c; }
  return null;
}
// 뭘 들고 있을 때 (main context0의 if (!h) 앞에서 부름). 내 물건이 아니면 null
export function contextHeld(tg, h) {
  if (!ready || !h) return null;
  if (seat || nap) return seatCtx();
  if (!h.sl) return null;
  const t = tg ? tg.t : null;
  if (t === 'bin') return null; // 버리기는 원래대로
  const c = { b: '내려놓기', doB: () => putItem(tg) };
  if (h.sl === 'can') {
    c.a = '마시기'; c.doA = drink;
    if (t === 'slVend' && tg.dist < 1.8) { vend.aim = T; c.f = '차기'; }
    return c;
  }
  if (h.sl === 'fish') {
    if (t === 'slFridge' && fr.open) { c.a = '도로 넣기'; c.doA = fishBack; }
    else if (t === 'slMicro') { if (mic.t > 0 || mic.has) { c.a = '돌아가는 중'; c.doA = () => {}; } else { c.a = '데우기'; c.doA = heat; } }
    return c;
  }
  return null;
}
function taken(p) { return N.list.some((a) => a.sitting && !a.gone && Math.hypot(a.sitting.x - p.x, a.sitting.z - p.z) < 0.6); }
function rideable(rec) { return !rec.held && !rec.gone && !rec.tipped && !taken(rec.mesh.position); }
function myDesk() { return W.desks.find((d) => d.owner === 'me'); }
function atMyDesk(pt) { const d = myDesk(); return !!d && Math.abs(pt.x - d.x) < 0.8 && Math.abs(pt.z - d.z) < 0.5 && pt.y > 0.6 && pt.y < 0.95 && Math.hypot(P.x - d.seat.x, P.z - d.seat.z) < 1.4; }
// main의 pickGrab과 같은 순서 (앉은 사람이 있으면 엉덩방아는 brawl이)
function pickChair(rec) { BR.chairPulled(rec); if (!CH.grabPick(rec)) return; H.setHeld({ k: 'grab', rec }); sfx.pick(); }

// ---------- 손에 드는 캔, 반찬 ----------
// 던지기와 쓰레기통은 원래 쓰레기(trash)처럼. sl이 붙어 있는 동안만 내 물건
function fishMesh() {
  const g = new THREE.Group();
  const b = WO.prop('cup', { h: 0.06, col: false, cast: false, parent: g, tint: { '*': '#f3f1ea' } });
  if (b) b.scale.set(2.2, 1, 2.2);
  return g;
}
function held(h, name) { H.setHeld(h, name); UI.setHeld(name); }
function holdItem(sl, mesh) {
  if (P.held) return;
  if (sl === 'can' && !mesh) vend.out = Math.max(0, vend.out - 1);
  const m = mesh || (sl === 'fish' ? fishMesh() : WO.makeLitterMesh('can'));
  const h = { k: 'trash', kind: sl === 'fish' ? 'cup' : 'can', mesh: m, sl };
  H.holdMesh(m, 'trash'); held(h, sl === 'fish' ? '고등어 반찬' : '캔 음료'); sfx.pick();
}
function putItem(tg) {
  const h = P.held; if (!h || !h.sl) return;
  let x = P.x - Math.sin(P.yaw) * 0.6, y = 0, z = P.z - Math.cos(P.yaw) * 0.6;
  if (tg && tg.point && (tg.t === 'surface' || tg.t === 'floor') && tg.dist < CFG.REACH + 0.5 && tg.point.y < 1.4) { x = tg.point.x; y = tg.point.y; z = tg.point.z; }
  const m = h.mesh; if (m.parent) m.parent.remove(m);
  m.position.set(x, y, z); m.rotation.set(0, Math.random() * 6, 0); m.traverse((q) => { if (q.isMesh) q.castShadow = true; });
  R.scene.add(m); m.updateMatrixWorld(true);
  const it = { mesh: m, sl: h.sl };
  it.hit = WO.hitBox(new THREE.Box3().setFromObject(m), { t: 'slItem', ref: it }, 0.06);
  items.push(it); H.clearHeld(); sfx.place();
}
function liftItem(it) {
  if (it.mesh.parent) it.mesh.parent.remove(it.mesh); R.scene.remove(it.hit);
  const i = W.ia.indexOf(it.hit); if (i >= 0) W.ia.splice(i, 1);
  const j = items.indexOf(it); if (j >= 0) items.splice(j, 1);
}
function pickItem(it) { if (P.held) return; liftItem(it); holdItem(it.sl, it.mesh); }

// ---------- 1. 자판기 ----------
function buy() {
  if ((G.money || 0) < PRICE) { sfx.bad(); UI.toast('돈이 없어요'); return; }
  G.money -= PRICE; sfx.coin();
  const stuck = Math.random() < 0.1;
  vend.busy = 0.55; vend.pend = stuck ? 'stuck' : 'buy';
  emit('vend', 'start', null, vend.x, vend.z, { stuck });
}
function vendDrop() {
  const why = vend.pend; vend.pend = '';
  sfx.vend();
  if (why === 'stuck') { fun().stuck++; UI.say(ME, '아 걸렸네', 1.6); return; }
  vend.out++;
  if (why === 'free') UI.say(ME, '오 하나 나왔다', 1.4);
  else if (why === 'loose') UI.say(ME, '빠졌다', 1.2);
  if (!P.held && !seat && !nap && Math.hypot(P.x - vend.x, P.z - vend.z) < 2.8) holdItem('can');
}
function kickRelease() {
  if (!ready || CH.charging() !== 'punch' || T - vend.aim > 0.2 || UI.blocksLook() || vend.cd > 0 || seat || nap) return;
  const k = CH.chargeK(); BR.punchCancel(); kick(k >= 0.3);
}
function kick(big) {
  const f = fun();
  vend.cd = 0.6;
  const tg = (W.targets || []).find((q) => q.kind === 'vending'); if (tg) tg.shake = big ? 0.6 : 0.4;
  sfx.clang(); sfx.thud();
  // 소리가 커서 근처 사람이 돌아봄
  const w = seer({ r: 6, cctv: true });
  if (w && w.by && w.by.face) w.by.face(P.x, P.z);
  emit('kickVend', 'start', null, vend.x, vend.z, { big });
  if (w) caught('kickVend', w, vend.x, vend.z);
  if (vend.busy > 0) return;
  if (f.stuck > 0 && Math.random() < (big ? 0.6 : 0.45)) { f.stuck--; vend.busy = 0.35; vend.pend = 'loose'; }
  else if (Math.random() < 0.25) { vend.busy = 0.35; vend.pend = 'free'; }
  else if (Math.random() < 0.3) UI.say(ME, U.pick(['아 발 아파', '꿈쩍도 안 하네']), 1.4);
}
function drink() {
  const h = P.held; if (!h || h.sl !== 'can' || sip) return;
  sip = { t: 0, h, n: 0 }; P.busy = 0.8; P.busyLabel = '꿀꺽...';
  sfx.canOpen();
}
function updateSip(dt) {
  if (!sip) return;
  if (P.held !== sip.h) { sip = null; return; }
  sip.t += dt;
  if (sip.n === 0 && sip.t >= 0.3) { sip.n = 1; sfx.gulp(); }
  if (sip.t < 0.8) return;
  const h = sip.h; sip = null; h.sl = null; held(h, '빈 캔');
  boost.t = 60;
  const w = seer({});
  if (w) caught('vend', w, P.x, P.z);
  emit('vend', 'end', w ? w.by : null, P.x, P.z, { caught: !!w });
  UI.say(ME, U.pick(['캬', '살 것 같다']), 1.2);
}
// 마시고 60초는 걸음이 조금 빠름: main이 옮긴 만큼 4분의 1을 더 옮김
function updateBoost(dt) {
  if (boost.t <= 0) return;
  boost.t -= dt;
  if (seat || nap || P.sit || P.busy > 0 || UI.blocksLook()) return;
  const c = WO.collide(P.x + P.vx * dt * 0.25, P.z + P.vz * dt * 0.25, 0.3); P.x = c[0]; P.z = c[1];
}

// ---------- 2. 탕비실 냉장고 ----------
function fridgeCtx(c) {
  const f = fun();
  if (!fr.open) { c.a = '냉장고 열기'; c.doA = () => fridgeOpen(true); return c; }
  c.e = '닫기'; c.doE = () => fridgeOpen(false);
  if (f.fish) { c.a = '몰래 먹기'; c.doA = eatCold; c.b = '고등어 꺼내기'; c.doB = takeFish; }
  else { c.a = '닫기'; c.doA = c.doE; }
  return c;
}
function fridgeOpen(on) { if (fr.open === on) return; fr.open = on; if (on) sfx.doorCreak(); else sfx.place(); }
function doorsAt(k) { const e = 1 - (1 - k) * (1 - k); for (const d of fr.doors) d.o.rotation.y = d.ry0 + d.dir * 1.75 * e; }
function updateFridge(dt) {
  if (fr.open && Math.hypot(P.x - fr.x, P.z - fr.z) > 3.2) fridgeOpen(false);
  const want = fr.open ? 1 : 0; if (fr.k === want) return;
  fr.k = want > fr.k ? Math.min(1, fr.k + dt / 0.35) : Math.max(0, fr.k - dt / 0.35);
  doorsAt(fr.k);
}
function takeFish() { const f = fun(); if (!f.fish || P.held) return; f.fish = false; holdItem('fish'); }
function fishBack() { const h = P.held; if (!h || h.sl !== 'fish') return; if (h.mesh.parent) h.mesh.parent.remove(h.mesh); H.clearHeld(); fun().fish = true; sfx.place(); }
function eatCold() { const f = fun(); if (!f.fish || eat) return; f.fish = false; eatStart(false, fr.x, fr.z); }
function eatStart(hot, x, z) {
  P.busy = 1.9; P.busyLabel = '냠냠...';
  const w = seer({ r: 5, look: true, near: 2, cctv: true });
  eat = { t: 0, n: 0, w, hot, x, z };
  emit('fridge', 'start', null, x, z, FOOD);
  if (w) caught('fridge', w, x, z, FOOD);
}
function updateEat(dt) {
  if (!eat) return;
  eat.t += dt;
  while (eat.n < 3 && eat.t >= eat.n * 0.6) { eat.n++; sfx.munch(); }
  if (eat.t < 1.9) return;
  const e = eat; eat = null;
  emit('fridge', 'end', e.w ? e.w.by : null, e.x, e.z, Object.assign({ hot: e.hot, caught: !!e.w }, FOOD));
  UI.say(ME, U.pick(['와 맛있다', '간이 딱 맞네']), 1.6);
}

// ---------- 3. 사장님 의자, 6. 바퀴 의자 타기 ----------
function sit(kind, grp, rec) {
  if (seat || P.held || !grp) return;
  seat = { kind, grp, rec, x: grp.position.x, z: grp.position.z, fx: P.x, fz: P.z, lx: P.x, lz: P.z, k: 0, y0: P.yaw, yaw: grp.rotation.y - Math.PI, vx: 0, vz: 0, spin: null, seeT: 0.5, rollT: 0, bumpT: 0, t: 0, caught: false };
  if (rec) rec.held = true;
  sfx.sit();
  emit(kind === 'boss' ? 'bossChair' : 'chairRide', 'start', null, seat.x, seat.z);
}
function standUp(quiet) {
  const s = seat; if (!s) return; seat = null;
  if (nap) endNap(null);
  if (s.rec) s.rec.held = false;
  if (!quiet) sfx.sit();
  emit(s.kind === 'boss' ? 'bossChair' : 'chairRide', 'end', null, s.x, s.z, { caught: s.caught, sec: Math.round(s.t) });
}
function seatCtx() {
  const c = {};
  if (seat) { c.b = '일어나기'; c.doB = () => standUp(); }
  if (nap) { c.a = '자는 중'; c.doA = napKeep; c.repeat = true; return c; }
  const d = myDesk();
  if (seat.kind === 'ride' && d && Math.hypot(seat.x - d.seat.x, seat.z - d.seat.z) < 0.6) { c.a = '엎드려 자기'; c.doA = napKeep; c.repeat = true; c.e = '빙글 돌기'; c.doE = spin; }
  else { c.a = '빙글 돌기'; c.doA = spin; }
  return c;
}
function spin() { if (!seat || seat.spin || seat.k < 1) return; seat.spin = { t: 0, dur: 1.4, y0: P.yaw }; sfx.chairSpin(); }
function updateSeat(dt) {
  const s = seat; if (!s) return;
  s.t += dt;
  // 하루 시작, 건너뛰기 같은 순간이동이면 그냥 내림
  if (Math.hypot(P.x - s.lx, P.z - s.lz) > 1.2 || (s.rec && s.rec.gone)) { standUp(true); return; }
  // 입력: main이 이번 프레임에 넣은 속도로 거꾸로 셈. 앉아 있는 동안은 매 프레임 0으로 되돌린다
  const acc = Math.min(1, dt * 12);
  let ux = 0, uz = 0;
  if (acc > 0 && s.k >= 1) { ux = P.vx / acc / CFG.WALK; uz = P.vz / acc / CFG.WALK; const m = Math.hypot(ux, uz); if (m > 1) { ux /= m; uz /= m; } }
  P.vx = P.vz = 0; P.stepT = 0; P.bob = 0;
  const mag = Math.hypot(ux, uz);
  if (s.kind === 'boss' && mag > 0.5) { standUp(); return; }
  if (nap && mag > 0.3) endNap(null);
  if (s.kind === 'ride' && s.k >= 1) {
    // 굴러가기: 천천히 붙고 천천히 멈춤. 벽에 닿으면 튕김
    const a = nap ? 0 : mag > 0.05 ? Math.min(1, dt * 2.6) : Math.min(1, dt * 1.6);
    s.vx += (ux * ROLL - s.vx) * a; s.vz += (uz * ROLL - s.vz) * a;
    if (nap) s.vx = s.vz = 0;
    const nx = s.x + s.vx * dt, nz = s.z + s.vz * dt;
    const c = WO.collide(nx, nz, 0.36);
    const hx = Math.abs(c[0] - nx) > 1e-4, hz = Math.abs(c[1] - nz) > 1e-4;
    if (hx || hz) {
      const sp0 = Math.hypot(s.vx, s.vz);
      if (hx) s.vx *= -0.6; if (hz) s.vz *= -0.6;
      if (sp0 > 0.5 && T - s.bumpT > 0.25) { s.bumpT = T; sfx.thud(); }
    }
    s.x = c[0]; s.z = c[1];
    s.grp.position.x = s.x; s.grp.position.z = s.z;
    const sp = Math.hypot(s.vx, s.vz);
    if (sp > 0.35) { s.rollT -= dt; if (s.rollT <= 0) { s.rollT = 0.55; sfx.chairRoll(); } } else s.rollT = 0;
    if (sp > 0.7) bumpPeople(s);
  }
  if (s.spin) {
    s.spin.t += dt; const k = Math.min(1, s.spin.t / s.spin.dur);
    const e = k < 0.5 ? 2 * k * k : 1 - 2 * (1 - k) * (1 - k);
    P.yaw = s.spin.y0 + e * Math.PI * 2;
    if (k >= 1) { P.yaw = U.angWrap(P.yaw); s.spin = null; }
  }
  if (s.k < 1) {
    s.k = Math.min(1, s.k + dt / 0.3);
    const e = 1 - (1 - s.k) * (1 - s.k);
    P.x = U.lerp(s.fx, s.x, e); P.z = U.lerp(s.fz, s.z, e);
    P.yaw = s.y0 + U.angWrap(s.yaw - s.y0) * e;
  } else { P.x = s.x; P.z = s.z; s.grp.rotation.y = P.yaw + Math.PI; }
  s.lx = P.x; s.lz = P.z;
  // 누가 보나
  s.seeT -= dt;
  if (s.seeT <= 0 && !s.caught) {
    s.seeT = 0.35;
    const w = s.kind === 'boss' ? seer({ r: 7, look: true, near: 2.5, cctv: true }) : seer({});
    if (w) {
      s.caught = true; caught(s.kind === 'boss' ? 'bossChair' : 'chairRide', w, s.x, s.z);
      if (s.kind === 'boss') { UI.say(ME, '헉', 1); standUp(); }
    }
  }
}
// 달리던 의자가 사람을 들이받음. 휘청하는 건 받는 쪽(D)이 by를 보고 hitAgent로
function bumpPeople(s) {
  for (const a of N.list) {
    if (a.gone || a.carried || !a.root.visible || a.sitting || a.stun > 0 || a.data.outside || a.data.script) continue;
    if ((a._slBump || 0) > T) continue;
    const dx = a.pos.x - s.x, dz = a.pos.z - s.z, d = Math.hypot(dx, dz);
    if (d > 0.62 || d < 1e-3) continue;
    const vn = (s.vx * dx + s.vz * dz) / d; if (vn < 0.6) continue;
    a._slBump = T + 1.5;
    s.vx -= 1.6 * vn * dx / d; s.vz -= 1.6 * vn * dz / d;
    sfx.thud(); s.caught = true;
    emit('chairRide', 'caught', a, s.x, s.z, { via: 'bump', power: Math.min(1, vn / ROLL) });
    return;
  }
}

// ---------- 4. 화장실 ----------
// 문을 열고 들어가면 화면이 어두워졌다 밝아지고 게임 10분이 흐름. CCTV는 안 봄
function goToilet() {
  if (wc) return;
  const f = fun(); f.toilet++;
  wc = { t: 0, step: 0, n: f.toilet };
  P.busy = 2.4; P.busyLabel = '화장실...';
  sfx.doorCreak(); UI.fade(true);
  emit('toilet', 'start', null, loo.x, loo.z, { n: f.toilet });
}
function updateWc(dt) {
  if (!wc) return;
  wc.t += dt;
  if (wc.step === 0 && wc.t >= 0.8) { wc.step = 1; sfx.flush(); addGameSec(10 * CFG.SEC_PER_MIN + 0.001); }
  if (wc.step === 1 && wc.t >= 1.6) { wc.step = 2; UI.fade(false); sfx.doorCreak(); }
  if (wc.step === 2 && wc.t >= 2.2) { const n = wc.n; wc = null; emit('toilet', 'end', null, loo.x, loo.z, { n, min: 10 }); }
}

// ---------- 5. 엎드려 자기 ----------
// A를 누르고 있는 동안만 잠. 떼거나 움직이면 깸. 시간은 4배
function napKeep() {
  if (gate.block) { if (T - gate.last < 0.3) { gate.last = T; return; } gate.block = false; }
  if (!nap) { nap = { t: 0, on: false, alive: 0.4, x: P.x, z: P.z, snore: 1.2, seeT: 0, min0: G.t }; return; }
  nap.alive = 0.4;
}
function updateNap(dt) {
  const n = nap; if (!n) return;
  n.t += dt; n.alive -= dt;
  const moved = !seat && Math.hypot(P.x - n.x, P.z - n.z) > 0.25;
  if (n.alive <= 0 || moved || UI.blocksLook() || UI.UIS.phone || (P.held && !seat)) { endNap(null); return; }
  P.pitch += (-0.72 - P.pitch) * Math.min(1, dt * 3);
  if (!n.on && n.t >= 0.6) { n.on = true; n.min0 = G.t; emit('nap', 'start', null, P.x, P.z); }
  if (!n.on) return;
  addGameSec(dt * 3);
  n.snore -= dt; if (n.snore <= 0) { n.snore = 2.6; sfx.snore(); }
  n.seeT -= dt;
  if (n.seeT <= 0) { n.seeT = 0.25; const w = seer({ r: 2.5, standing: true, cctv: true }); if (w) endNap(w); }
}
function endNap(w) {
  const n = nap; if (!n) return; nap = null;
  gate.block = true; gate.last = T;
  if (!n.on) return;
  if (w) { caught('nap', w, P.x, P.z); UI.say(ME, '헉', 1); }
  emit('nap', 'end', w ? w.by : null, P.x, P.z, { min: Math.max(0, G.t - n.min0), caught: !!w });
}

// ---------- 7. 전자레인지 고등어 ----------
function glow(on) { for (const m of mic.mats) m.emissiveIntensity = on ? 0.9 : 0; }
function heat() {
  const h = P.held; if (!h || h.sl !== 'fish' || mic.t > 0 || mic.has) return;
  if (h.mesh.parent) h.mesh.parent.remove(h.mesh); H.clearHeld();
  mic.has = 'fish'; mic.t = 3.2; glow(true); sfx.place(); sfx.key();
}
function micDone() {
  glow(false); mic.has = 'hot'; sfx.microwave();
  // 15분 동안 냄새. 반응은 받는 쪽이 G.fun.smell을 보고
  const f = fun(); f.smell = { until: G.t + 15, x: mic.x, z: mic.z };
  const w = seer({ r: 4.5 });
  emit('fishMicrowave', 'start', null, mic.x, mic.z, { until: f.smell.until });
  if (w) caught('fishMicrowave', w, mic.x, mic.z);
}
function eatHot() { if (mic.has !== 'hot' || eat) return; mic.has = ''; eatStart(true, mic.x, mic.z); }

// 앉거나 엎드리면 눈높이를 낮춤: 카메라를 받침에 넣고 받침만 내림
function updateRig(dt) {
  if (!rig) return;
  const want = seat ? (nap ? -0.62 : -0.42) : nap ? -0.5 : 0;
  rig.position.y += (want - rig.position.y) * Math.min(1, dt * 5);
  const cam = R.camera;
  if (Math.abs(rig.position.y) > 0.002) { if (cam.parent !== rig) rig.add(cam); }
  else { rig.position.y = 0; if (cam.parent === rig) R.scene.add(cam); }
}
function updateDim(dt) {
  if (!dimEl) return;
  // v5 D: 내 책상에 낮잠 쿠션이 있으면 덜 어두워짐 (숫자로 알리지 않음)
  const want = nap && nap.on ? Math.min(G.deco && G.deco.items && G.deco.items.some((d) => d.id === 'cushion' && d.slot >= 0) ? 0.55 : 0.78, (nap.t - 0.6) * 0.25) : 0;
  dimV += (want - dimV) * Math.min(1, dt * (want > dimV ? 1 : 6));
  const v = Math.round(dimV * 50) / 50;
  if (v !== dimEl._v) { dimEl._v = v; dimEl.style.opacity = v; }
}

// ---------- 매 프레임 ----------
export function update(dt) {
  if (!ready) return;
  T += dt;
  updateSeat(dt);
  updateNap(dt);
  updateWc(dt);
  updateEat(dt);
  updateSip(dt);
  if (vend.cd > 0) vend.cd -= dt;
  if (vend.busy > 0) { vend.busy -= dt; if (vend.busy <= 0) vendDrop(); }
  updateFridge(dt);
  if (mic.t > 0) { mic.t -= dt; if (mic.t <= 0) micDone(); }
  const f = fun();
  if (f.smell && G.t >= f.smell.until) { emit('fishMicrowave', 'end', null, f.smell.x, f.smell.z); delete f.smell; }
  updateBoost(dt);
  updateRig(dt); updateDim(dt);
}
