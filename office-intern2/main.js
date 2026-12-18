// 오피스 인턴: 시작, 매 프레임, 조작, 집고 놓기, 안내 데스크, 랜덤박스 검수, 하루 정산
import { THREE, R, W, P, G, N, U, CFG, PRODUCTS, GOODS, DAYS, bus, store, PT, Q, OPT, setOpt, migrate, RANKS } from './core.js';
import { GLTFLoader } from './assets/vendor/loaders/GLTFLoader.js';
import * as WO from './world.js';
import * as PE from './people.js';
import * as GD from './goods.js';
import * as UI from './ui.js';
import * as ST from './story.js';
import { sfx, resume, ambience, tick as audioTick, setMuted, isMuted, setRinging } from './audio.js';
import * as CH from './chaos.js';
import * as BR from './brawl.js';
import * as WD from './weird.js';
import * as FX from './fx.js';
import * as SL from './slack.js';
import * as DC from './deco.js';
import * as TR from './trade.js'; // v6 M: 매입과 사장님 사인
import * as LG from './lounge.js'; // L(oi2): 라운지 스낵바
import * as DR from './director.js';
import * as TH from './theme.js'; // T(v6): 주마다 다른 주, 섬유탈취제
import * as CF from './coffee.js'; // 사무실판 C: 커피 바

const V3 = THREE.Vector3;
const DAY_TITLE = ['첫 출근', '결재 서류 고치는 날', '검수하고 생방송', '거래처 오는 날', '불금 회식', '층 간담회', '평가의 날']; // E(사무실판)
const S = { mode: 'title', built: false, loaded: false, locked: false, intentUnlock: false, keys: {}, joy: { x: 0, y: 0, on: false, id: -1, cx: 0, cy: 0 }, look: { id: -1, x: 0, y: 0 }, runToggle: false, aHeld: false, aRepeat: 0, target: null, ctx: null, reveal: null, dayStart: 0, phoneT: 0, slackAcc: 0, tvT: 0, hudT: 0, condDirty: false, lastT: 0, camLerp: 0 };
const save0 = (() => { const raw = store.load(); try { return migrate(raw, ST.freshState()); } catch (e) { console.error(e); return migrate(raw); } })(), mid0 = store.mid();
// C(v5): v4에서 좋은 결말로 끝낸 저장도 다음 주로 이어 갈 수 있게
if (save0 && save0.ended && !save0.goOn && ST.canGoOn(save0.endingId)) save0.goOn = true;
// 검수용 주소: ?day=3이면 수요일 아침부터 새 판(앞 날은 기본값), ?fresh=1이면 저장 무시하고 새 판
const QDAY = U.clamp(parseInt(Q.get('day'), 10) || 0, 0, 7), QFRESH = Q.get('fresh') === '1';

// ---------- 렌더러 ----------
function setupRenderer() {
  R.mobile = (window.matchMedia && matchMedia('(pointer: coarse)').matches) || ('ontouchstart' in window && navigator.maxTouchPoints > 0);
  document.body.classList.toggle('touch', R.mobile);
  const canvas = document.getElementById('gl');
  const r = new THREE.WebGLRenderer({ canvas, antialias: !R.mobile, powerPreference: 'high-performance' });
  r.setPixelRatio(Math.min(window.devicePixelRatio || 1, R.mobile ? 1.5 : 2));
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.0;
  r.outputColorSpace = THREE.SRGBColorSpace;
  R.renderer = r;
  R.scene = new THREE.Scene(); R.scene.background = new THREE.Color(0xbcd4ea);
  R.camera = new THREE.PerspectiveCamera(70, 1, 0.05, 90); R.camera.rotation.order = 'YXZ';
  R.scene.add(R.camera);
  R.clock = { last: performance.now(), getDelta() { const n = performance.now(); const d = (n - this.last) / 1000; this.last = n; return d; } };
  // 반사용 환경맵: 형광등 줄과 창이 있는 회색 방
  try {
    const pm = new THREE.PMREMGenerator(r); const es = new THREE.Scene();
    es.add(new THREE.Mesh(new THREE.BoxGeometry(12, 4, 12), new THREE.MeshBasicMaterial({ color: 0x7d838c, side: THREE.BackSide })));
    for (let k = -1; k <= 1; k++) { const l = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.3), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 3, 3) })); l.position.set(k * 3, 1.95, 0); l.rotation.x = Math.PI / 2; es.add(l); }
    const win = new THREE.Mesh(new THREE.PlaneGeometry(8, 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.9, 2.3) })); win.position.set(0, 0.6, -5.9); es.add(win);
    R.scene.environment = pm.fromScene(es, 0.04).texture; R.scene.environmentIntensity = 0.45;
  } catch (e) { /* 환경맵 없이 */ }
  resize();
}
function resize() {
  const w = window.innerWidth, h = window.innerHeight; R.w = w; R.h = h;
  R.renderer.setSize(w, h, false); R.camera.aspect = w / h; R.camera.fov = w < h ? 78 : 70; R.camera.updateProjectionMatrix();
  document.body.classList.toggle('port', h > w);
}

// ---------- 불러오기 ----------
function load() {
  const mgr = new THREE.LoadingManager();
  mgr.onProgress = (url, n, total) => UI.loadProgress(n / Math.max(1, total));
  const gl = new GLTFLoader(mgr);
  const jobs = [];
  jobs.push(new Promise((res, rej) => gl.load('assets/props.glb', (g) => { for (const c of g.scene.children) R.protos[c.name] = c; res(); }, undefined, rej)));
  jobs.push(GD.loadProductModels(gl)); // 상품 겉모양(인형, 키링). 못 받아도 그림 상자로 감
  jobs.push(new Promise((res) => gl.load('assets/lounge/canfridge.glb', (g) => { R.protos.canFridge = g.scene; res(); }, undefined, () => res()))); // L(oi2): 라운지 음료 냉장고. 못 받으면 냉장고 없이
  for (const n of ['boss', 'worker', 'punk', 'hoodie', 'casual', 'woman', 'dress']) {
    jobs.push(new Promise((res, rej) => gl.load('assets/chars/' + n + '.glb', (g) => { R.chars[n] = g.scene; if (g.animations && g.animations.length) for (const a of g.animations) R.clips[a.name] = a; res(); }, undefined, rej)));
  }
  jobs.push(new Promise((res) => { const img = new Image(); img.onload = () => { R.atlas = img; res(); }; img.onerror = () => res(); img.src = 'assets/monsters.png'; }));
  Promise.all(jobs).then(() => {
    S.loaded = true; GD.revealInit(); UI.loadProgress(1);
    let auto = null; try { auto = sessionStorage.getItem('office-intern2:auto'); sessionStorage.removeItem('office-intern2:auto'); } catch (e) { /* no storage */ }
    // 검수용 주소는 한 번만 먹고 지움. 새로고침하면 평소처럼 첫 화면
    if (!auto && (QDAY || QFRESH)) { auto = 'new'; try { const u = new URL(location.href); u.searchParams.delete('day'); u.searchParams.delete('fresh'); history.replaceState(null, '', u.pathname + u.search + u.hash); } catch (e) { /* ignore */ } }
    if (auto) startGame(auto); else UI.titleShow(true, save0, true, midFor(save0));
  }).catch((e) => { console.error(e); document.getElementById('tBtns').innerHTML = '<div class="loadTxt">짐을 못 옮겼어요. 새로고침해 주세요</div>'; });
}

// ---------- 중간 저장 ----------
// 게임 1시간마다(정각), 창을 내리거나 처음 화면으로 갈 때도 저장한다.
// v4: 그때의 G를 통째로(g) 담고, 이어 하기는 저장한 시각에서 이어 간다(resumeAt). v3 저장(g 없음)은 예전처럼 그날 아침부터
function midFor(save) {
  const m = mid0; if (!m || typeof m.day !== 'number' || !(m.stock || m.g)) return null;
  // C(v5): 같은 주의 저장이어야 (지난주 같은 요일 중간 저장을 잡지 않게)
  if (save) return !save.ended && save.day === m.day && (!m.g || (m.g.week_n || 1) === (save.week_n || 1)) ? m : null;
  return m;
}
function canCont() { const m = midFor(save0); return !!((save0 && !save0.ended && (save0.day > 0 || (save0.week_n || 1) > 1 || m)) || (!save0 && m)); }
function applyMid(m) {
  G.money = m.money || 0; if (m.stash) G.stash = m.stash;
  G.stock = m.stock; G.boxes = m.boxes || [];
  if (m.orders) G.orders = m.orders; if (m.orderSeq) G.orderSeq = Math.max(G.orderSeq || 0, m.orderSeq);
  if (m.deliveries) G.deliveries = m.deliveries;
}
// 저장할 수 있는 때면 쓰고 true. 개봉 중이나 정산 화면에서는 미룸
function midSave() {
  if (S.mode !== 'play' || !G.s || G.ended || G.phase === 'end' || UI.UIS.reveal || UI.UIS.result) return false;
  const stock = {}; for (const s of W.slots) if (s.zone !== 'meet') stock[s.id] = { p: s.p, n: s.n };
  const hb = P.held && P.held.k === 'box' ? P.held.box : null;
  // 들고 있던 상자는 내 발밑에 놓은 것으로
  const boxes = W.boxes.map((b) => { const h = b === hb, p = b.mesh.position; return { id: b.id, p: b.p, n: b.n, open: b.open, parcel: b.parcel, items: b.items, label: b.label, sealed: b.sealed, order: b.order, onPile: !!b.onPile && !h, correct: !!b.correct, x: h ? P.x : p.x, y: h ? 0 : p.y, z: h ? P.z : p.z, ry: h ? P.yaw : b.mesh.rotation.y }; });
  // 들고 있던 낱개(쇼룸 랜덤박스 등)는 원래 칸에 되돌린 것으로. 칸이 다 찼으면 내 발밑 상자에
  const hi = P.held && P.held.k === 'item' ? P.held : null;
  if (hi) {
    const s = homeSlot(hi.p, hi.from, (x) => stock[x.id]);
    if (s) stock[s.id] = { p: hi.p, n: stock[s.id].n + 1 };
    else boxes.push({ id: U.uid('b'), p: hi.p, n: 1, open: true, parcel: false, items: {}, label: false, sealed: false, order: null, onPile: false, correct: false, x: P.x, y: 0, z: P.z, ry: P.yaw });
  }
  // G 통째로(대장, 시세, 할 일, 깃발, 톡까지). 진열과 상자만 세상에서 다시 읽어 넣음
  let g; try { g = JSON.parse(JSON.stringify(G)); } catch (e) { console.error(e); return false; }
  g.stock = stock; g.boxes = boxes;
  return store.saveMid({ v: 1, day: G.day, t: G.t, g, dir: DR.snap() });
}
// 든 낱개가 돌아갈 칸: 집어 온 칸, 같은 물건이 놓인 칸, 빈 칸 차례. 다 찼으면 null. get(slot)은 { p, n }
function homeSlot(p, from, get) {
  const ok = (s) => { const v = get(s); return !!v && s.zone !== 'meet' && WO.slotAccepts(s, p) && (!v.n || v.p === p) && v.n < WO.slotCap(s, p); };
  return W.slots.find((s) => s.id === from && ok(s)) || W.slots.find((s) => ok(s) && get(s).n > 0) || W.slots.find(ok) || null;
}
// 하루가 끝날 때 손에 든 낱개를 칸으로(없으면 발밑 상자로). 바닥에 떨군 건 다음 날 아침 치워져서
function heldItemHome() {
  const h = P.held; if (!h || h.k !== 'item') return;
  R.camera.remove(h.mesh); P.held = null; UI.setHeld('');
  const s = homeSlot(h.p, h.from, (x) => x);
  if (s) { WO.slotSet(s, h.p, s.n + 1); return; }
  const b = WO.makeBox({ p: h.p, n: 1, open: true, x: P.x - Math.sin(P.yaw) * 0.7, z: P.z - Math.cos(P.yaw) * 0.7, ry: P.yaw }); WO.boxCollider(b, true);
}
// 이어 할 때 남기는 할 일. 사람이나 바닥 물건(쓰레기, 쏟은 커피, 굴러다니는 굿즈)에 묶인 일과 진행 중이던 장면의 일은 조용히 지움
const T_KEEP = ['coffee', 'copy', 'excel', 'inspect', 'meeting', 'order', 'pantry', 'paper', 'tripod', 'supply', 'showStock', 'unbox', 'buy', 'streamPick'];
// 진행 중이던 장면 깃발은 '없던 일'로
const F_OFF = { ringing: null, ringT: 0, streamWait: false, clientWait: false, confessWait: false, gossipOn: false, remote: false, armWait: false, courierOnWay: false, lunchOut: false, guardHold: false };
// 저장한 상자, 할 일 번호와 새로 생길 번호가 겹치지 않게 번호 세는 것을 앞으로 돌려 둠
function burnUid(g) {
  let mx = 0; const scan = (id) => { const n = parseInt(String(id || '').replace(/^\D+/, ''), 10); if (n > mx) mx = n; };
  for (const b of g.boxes || []) scan(b.id); for (const t of g.tasks || []) scan(t.id);
  for (let i = 0; i < mx; i++) U.uid('');
}
// startDayFlow가 그날 계획을 다시 짠 뒤에 부름. 저장한 그때 상태를 덮고, 지난 사건은 건너뛰고, 사람을 제자리에
function resumeAt(snap, dir) {
  const s = JSON.parse(JSON.stringify(snap)); const t = s.t;
  const fresh = { flags: G.flags || {}, ppl: G.ppl || {} };
  for (const k of Object.keys(s)) if (k !== 'flags' && k !== 'ppl' && k !== 'tasks') G[k] = s[k];
  G.t = t; G.cctvLive = false; if (W.cctv) W.cctv.live = false;
  // 깃발: 저장한 것 + 끝난 장면 정리. 출근 전이면 오늘 출근 때 할 일(함수라 저장에 없음)은 새로 짠 것으로
  G.flags = Object.assign({}, s.flags || {}, F_OFF);
  G.flags.onClock = G.clockIn === null && typeof fresh.flags.onClock === 'function' ? fresh.flags.onClock : null;
  // 사람 쪽 기록: 저장한 것을 쓰되, 걸어 둔 사건(냉장고 범인 찾기, 화장실 잔소리, 직원방 줄)은 새로
  G.ppl = Object.assign({}, s.ppl || {}, { rlog: [], rnext: 0, tlPend: false, fridge: null });
  G.tasks = (s.tasks || []).filter((k) => k.done || k.failed || k.carry || T_KEEP.indexOf(k.kind) >= 0);
  // 답을 못 하게 된 톡 선택지는 닫음
  for (const m of G.msgs || []) if (m.choices && !m.answered) m.answered = true;
  // 사건: 지난 것은 한 것으로, 저장 때 줄 서 있던 것은 다시 줄에, 붙잡고 있던 할 일은 다시 붙잡음
  for (const e of ST.evs()) if (e.t <= t) e.done = true;
  DR.skipBefore(t, dir && dir.q);
  if (dir && dir.task) { const tk = G.tasks.find((x) => x.id === dir.task && !x.done && !x.failed); if (tk) DR.hold(dir.cur, tk); }
  // 사장님 자리
  const b = N.byId.boss;
  if (G.flags.bossIn) {
    const bb = b || PE.spawnStaff('boss', false);
    if (bb) {
      bb.data.outside = false; bb.data.script = false; bb.data.away = false; bb.root.visible = true;
      if (G.day === 0 && G.clockIn === null) bb.teleport(-2.2, 3.0, 0); // 첫날 출근 전엔 문 앞에서 기다림
      else { const st = W.spots.bossSeat; bb.teleport(st.x, st.z); bb.sit(st, true); }
    }
  } else if (b) { b.root.visible = false; b.data.outside = true; }
  // 퇴근 시간 지났으면 동료는 나감 (토요일에 채린 썸이 높으면 남음)
  if (G.flags.workEnded) {
    for (const id of ['park', 'kim', 'choi', 'newbie']) if (N.byId[id]) PE.sendStaffOut(id);
    if (!(G.day === 5 && G.s.crush >= 55 && !G.flags.confessDone) && N.byId.chaerin) PE.sendStaffOut('chaerin');
  }
  // TV 화면
  if (G.flags.tvOn && W.tvScreen) { const m = W.tvScreen.material; W.tvScreen.visible = true; if (!m.emissiveMap) { m.emissiveMap = m.map; m.emissive.set(0xffffff); m.needsUpdate = true; } m.emissiveIntensity = 0.9; }
  // 출근한 뒤면 사무실 안에서
  if (G.clockIn !== null) { P.x = -2.0; P.z = 7.6; P.yaw = Math.PI; }
  WO.refreshAllTags(); S.condDirty = true;
  UI.hud(); UI.renderPhone(); WO.setTimeOfDay(G.t);
  UI.toast(`${DAYS[G.day]} ${U.hm(t)}부터 이어 해요`, 'good');
}
let saveDay = -1, saveHour = -1;
function autosaveTick() {
  const h = Math.floor(G.t / 60);
  if (G.day !== saveDay) { saveDay = G.day; saveHour = h; return; }
  if (h !== saveHour && midSave()) saveHour = h;
}

// ---------- 게임 시작 ----------
function startGame(kind) {
  if (S.built) { try { sessionStorage.setItem('office-intern2:auto', kind); } catch (e) { /* ignore */ } if (kind === 'new') store.clear(); location.reload(); return; }
  const mid = kind === 'cont' ? midFor(save0) : null;
  // v4 중간 저장이면 저장한 그때의 G (옛 칸은 migrate가 채움). 깨졌으면 예전처럼 아침부터
  let snap = null;
  if (mid && mid.g && typeof mid.g === 'object' && typeof mid.g.t === 'number') { try { snap = migrate(JSON.parse(JSON.stringify(mid.g)), ST.freshState()); } catch (e) { console.error(e); snap = null; } }
  if (kind === 'cont' && canCont()) {
    if (snap) ST.replaceState(JSON.parse(JSON.stringify(snap)));
    else { ST.replaceState(save0 && !save0.ended ? save0 : migrate(Object.assign(ST.freshState(), { day: mid.day }))); if (mid) applyMid(mid); }
    burnUid(G);
  }
  // C(v5): 결말 화면에서 창을 닫았어도 첫 화면에서 다음 주로
  else if (kind === 'week' && save0 && save0.ended && save0.goOn && ST.canGoOn(save0.endingId)) {
    ST.replaceState(JSON.parse(JSON.stringify(save0))); ST.nextWeek(G.endingId); burnUid(G);
    store.save(JSON.parse(JSON.stringify(G)));
  }
  else {
    store.clear(); ST.replaceState(migrate(ST.freshState()));
    if (QDAY) G.day = QDAY - 1;
    DK().money0 = G.money; // 새 판 시작 돈(만 원)은 첫날 '오늘 번 내 돈'에 넣지 않음
    store.save(JSON.parse(JSON.stringify(G))); // 첫날 아침도 남겨 둬야 중간 저장에서 이어 갈 수 있음
  }
  WO.buildWorld(); S.built = true;
  // 앞날에 열린 곳(새 선반 등)은 지을 때 바로. 이미 열린 건 그날 아침에 다시 안 열려서
  for (const u of ['meeting', 'studio', 'desk2', 'rack3']) if (G.unlocked && G.unlocked[u]) WO.unlockFeature(u);
  CH.initWorld(); SL.initWorld(); DC.initWorld(); TR.initWorld(); TH.initWorld(); CF.initWorld();
  applyStock();
  for (const b of G.boxes || []) { const nb = WO.makeBox(b); nb.onPile = b.onPile; nb.correct = b.correct; if (b.onPile) nb.mesh.position.copy(pilePos(W.boxes.indexOf(nb))); WO.boxCollider(nb, !b.onPile); }
  WO.refreshAllTags();
  UI.titleShow(false);
  resume(); ambience(true); setMuted(OPT.mute);
  const had = W.boxes.slice();
  startDayFlow();
  // 중간 저장에서 이어 가면 아침 택배는 이미 받은 셈이라, 하루 시작에 새로 생긴 상자를 치움
  if (mid) { for (const b of W.boxes.slice()) if (had.indexOf(b) < 0) WO.removeBox(b); if (snap) resumeAt(snap, mid.dir); else UI.toast(`진열과 돈은 ${U.hm(mid.t)} 그대로예요`, 'good'); }
}
function applyStock() {
  if (G.stock) { for (const s of W.slots) { const v = G.stock[s.id]; if (v) WO.slotSet(s, v.p, v.n); } return; }
  const by = (name) => W.slots.filter((s) => s.name === name);
  const fill = (name, list) => { const sl = by(name); list.forEach((v, i) => { if (sl[i] && v) WO.slotSet(sl[i], v[0], v[1]); }); };
  // L(oi2): 라운지. 처음엔 채운 칸에만 이름표, 나머지는 빈 칸
  fill('S1', [['ramen', 8], ['snack', 6], ['choco', 10]]);
  fill('S2', [['water', 8], ['ramen', 4]]);
  fill('FRIDGE', [['cola', 8], ['cola', 5], ['energy', 8], ['water', 6]]);
  fill('BAR', [['beans', 3], ['milk', 4], ['cups', 4], ['coffee', 3]]);
  fill('W1', [['acryl', 10], ['keyring', 16], ['rbox', 8], ['rbox', 6]]);
  fill('W2', [['plush', 6], ['keyring', 8]]);
  fill('SUP', [['a4', 2], ['toner', 2], ['pen', 6], ['postit', 8]]);
  fill('P1', [['ramen', 4], ['snack', 3]]);
}
function pilePos(i) { const k = W.boxes.filter((b) => b.onPile).length; const o = W.spots.outPile; return new V3(o.x - 0.3 + (k % 2) * 0.42, o.y + Math.floor(k / 4) * 0.36, o.z - 0.2 + (Math.floor(k / 2) % 2) * 0.42); }

function startDayFlow() {
  // 전날 흔적 정리
  if (P.held) dropHeld(true);
  for (const a of N.list.slice()) a.remove(); N.queue = [];
  CH.dayReset();
  for (const l of W.litter.slice()) WO.removeLitter(l);
  for (const s of W.spills.slice()) WO.removeSpill(s);
  for (const l of W.loose.slice()) removeLoose(l);
  for (const s of W.slots) if (s.zone === 'meet') WO.slotSet(s, null, 0);
  if (W.tvScreen) W.tvScreen.visible = false;
  if (P.held) dropHeld(true);
  P.sit = null;
  P.x = 0; P.z = -2.4; P.yaw = Math.PI; P.pitch = -0.05; P.vx = P.vz = 0;
  ST.startDay();
  BR.onDayStart(); WD.onDayStart(); TH.onDayStart(); SL.onDayStart(); DC.onDayStart(); TR.onDayStart(); CF.onDayStart(); CH.refreshTargets();
  S.mode = 'play'; S.dayStart = performance.now(); G.phase = 'pre';
  UI.clearSubs(); UI.resultHide();
  UI.banner((ST.wk() > 1 ? ST.wk() + '주차 ' : '') + DAYS[G.day], dayTitle(), 3.5);
  UI.hud(); UI.renderPhone();
  WO.setTimeOfDay(G.t);
  PT('setIdle', false); PT('fightStart');
}

// ---------- 하루 끝 ----------
function endDay(reason) {
  if (S.mode !== 'play') return;
  if (UI.UIS.desk) CF.close();
  if (UI.UIS.reveal) { revealPocket(); closeReveal(); }
  UI.closePhone(); UI.closePC(); UI.choiceClearQueue();
  if (UI.UIS.choice) UI.choicePick(-1);
  CH.throwCancel(); BR.punchCancel(); BR.dayEnd();
  heldItemHome();
  if (P.held) dropHeld(true);
  S.mode = 'result'; G.phase = 'end'; setRinging(false);
  unlockPointer();
  const pay = G.clockIn !== null ? (RANKS[ST.rank()] || RANKS.intern).pay : 0; // C(v5): 직급별 일당
  const owe = (G.today.damage || 0) + (G.today.settle || 0);
  G.money += pay - owe;
  // 오늘 번 내 돈: 어제 정산 끝난 때의 돈과 비교 (예전 저장이라 기준이 없으면 일당에서 뺄 것만 셈)
  const k = DK(), base = k.money0 != null ? k.money0 : G.day === 0 ? 0 : null;
  const earned = base != null ? G.money - base : pay - owe, other = earned - (pay - owe);
  k.money0 = G.money;
  const caughtNight = ST.nightReview();
  const lvUp = G.lv > G.lvSeen; G.lvSeen = G.lv;
  const fin = G.day === 6 || reason === 'audit';
  const end = ST.computeEnding(fin);
  const m = G.morning || G.s; const d = (k) => (G.s[k] || 0) - (m[k] || 0);
  const sign = (v) => (v > 0 ? '+' + v : String(v));
  const t = G.today;
  const summary = { '요일': DAYS[G.day], '할 일 완료': t.tasksDone, '할 일 놓침': t.tasksFail, '커피 배달': CF.today().served, '커피 놓침': CF.today().late, '라운지 꺼냄': t.took || 0, '라운지 빈 칸 분': Math.round(t.emptyMin || 0), '법카': t.spent || 0, '실수': t.mistakes, '땡땡이 분': Math.round(t.slackMin), '신뢰': G.s.trust, '동료': G.s.team, '썸': G.s.crush, '의심': G.s.sus, '화제성': G.s.hype, '난동': G.s.riot || 0, '물어내기': t.damage || 0, '합의금': t.settle || 0, '커피 장난': CF.today().prank, '내 돈': G.money, '회사 레벨': G.lv };
  const secs = Math.round((performance.now() - S.dayStart) / 1000);
  G.history.push({ day: G.day, trust: G.s.trust, done: t.tasksDone, took: t.took || 0 }); // 사무실판: 매출 대신 라운지에서 꺼내 간 수
  const bar = (k, n, c) => `<div class="bar"><span>${n}</span><i><u style="width:${U.clamp(G.s[k] || 0, 0, 100)}%;background:${c}"></u></i><em class="${(k === 'sus' || k === 'riot' ? -d(k) : d(k)) >= 0 ? 'up' : 'dn'}">${sign(d(k))}</em></div>`;
  let html = `<div class="rsHead"><small>${ST.wk() > 1 ? ST.wk() + '주차 ' : ''}${DAYS[G.day]} 정산</small><b>${dayTitle()}</b></div>`;
  if (G.flags.earlyText) { html += `<div class="early">${G.flags.earlyText}</div>`; G.flags.earlyText = ''; }
  // 업무 보고: 줄마다 0에서 하나씩 올라감 (data-n 숫자, data-f 단위). 다 오르면 사장님 도장이 쾅
  const row = (n, v, f, sub, cls) => `<div class="tl wait${cls ? ' ' + cls : ''}"><span>${n}${sub ? `<small>${sub}</small>` : ''}</span><b data-n="${Math.round(v)}" data-f="${f}">${f === 'won' ? U.won(0) : '0' + f}</b></div>`;
  const cut = [`일당 ${U.won(pay)}`, t.damage ? `물어내기 -${U.won(t.damage)}` : '', t.settle ? `합의금 -${U.won(t.settle)}` : '', other ? `그 밖에 ${other > 0 ? '+' : ''}${U.won(other)}` : ''].filter(Boolean).join(', ');
  html += `<div class="rpt"><div class="rptH"><b>일일 업무 보고</b><small>${RANKS[ST.rank()].name} ${DAYS[G.day]}</small></div>`
    + LG.reportRows(row) // L(oi2): 라운지에서 꺼내 간 것, 빈 칸 시간, 법카로 쓴 돈
    + CF.reportRow(row) // 사무실판 C: 커피 배달 (옛 계산, 출고 줄 자리)
    + row('실수', t.mistakes, '번', t.opened ? `랜덤박스 빔 ${t.opened}개` : '', t.mistakes || t.opened ? 'bad' : '') // 사무실판: 계산 손해, 싸게 판 손해 뺌. 라운지 빈 칸과 헷갈리지 않게 '랜덤박스'로
    + TH.reportRow(row) // T(v6): 세일 주간 '세일', 감사 주간 '본사 감사' 줄
    + row('오늘 번 내 돈', earned, 'won', cut, 'big' + (earned < 0 ? ' neg' : ''))
    + `</div>`;
  html += `<div class="nums"><div><small>할 일</small><b>${t.tasksDone}<i>/${t.tasksDone + t.tasksFail}</i></b></div><div><small>땡땡이</small><b>${Math.round(t.slackMin)}분</b></div>${k.boxes ? `<div><small>랜덤박스 개봉</small><b>${k.boxes}상자</b></div>` : ''}${t.riot ? `<div><small>오늘 난동</small><b>${t.riot}</b><i> (사람 ${t.hits || 0}번 침)</i></div>` : ''}</div>`;
  html += `<div class="bars">${bar('trust', '사장님 신뢰', '#2f9e44')}${bar('team', '동료 호감', '#1c7ed6')}${bar('crush', '채린 썸', '#e64980')}${bar('hype', '방송 화제성', '#f08c00')}${bar('sus', '의심', '#c92a2a')}${bar('riot', '난동', '#7048e8')}</div>`;
  const dt = d('trust'), grade = (t.riot || 0) >= 12 ? '경고' : t.mistakes >= 5 || dt <= -8 ? '재교육' : dt >= 6 && t.mistakes <= 1 ? '우수' : dt >= 0 ? '양호' : '미흡';
  html += `<div class="boss stamped"><b>마 사장 한마디</b>${ST.bossComment()}<i class="stamp${grade === '우수' || grade === '양호' ? '' : ' red'}">${grade}</i></div>`;
  if (lvUp) html += `<div class="lvup">회사 레벨 ${G.lv}. 내일 아침 사무실이 조금 바뀌어 있어요</div>`;
  if (caughtNight) html += `<div class="warn">밤에 사장님이 CCTV를 돌려 봤어요</div>`;
  if (end) {
    const e = ST.endingInfo(end);
    html += `<button class="btn main" data-act="showEnding" data-v="${end}">결말 보기</button>`;
    PT('fightEnd', { result: e.bad ? 'lose' : 'win', seconds: secs, cause: e.t, summary });
    G.ended = true; G.endingId = end; G.goOn = !!e.goOn;
  } else {
    html += `<button class="btn main" data-act="nextDay">${DAYS[G.day + 1]} 출근</button>`;
    PT('fightEnd', { result: 'day', seconds: secs, cause: reason === 'clock' ? '퇴근' : reason === 'hoesik' ? '회식' : reason === 'late' ? '야근 끝' : '하루 끝', summary });
  }
  PT('setIdle', true);
  // 저장
  syncWorld();
  if (!end) G.day += 1;
  G.phase = 'pre'; G.t = CFG.DAY_START;
  store.save(JSON.parse(JSON.stringify(G)));
  ambience(false);
  UI.resultShow(html);
}
function syncWorld() {
  G.stock = {}; for (const s of W.slots) if (s.zone !== 'meet') G.stock[s.id] = { p: s.p, n: s.n };
  G.boxes = W.boxes.filter((b) => b !== (P.held && P.held.box)).map((b) => ({ id: b.id, p: b.p, n: b.n, open: b.open, parcel: b.parcel, items: b.items, label: b.label, sealed: b.sealed, order: b.order, onPile: !!b.onPile, correct: !!b.correct, x: b.mesh.position.x, y: b.mesh.position.y, z: b.mesh.position.z, ry: b.mesh.rotation.y }));
}
function showEnding(id) {
  const e = ST.endingInfo(id);
  PT('event', { type: 'ending', kind: id });
  const s = G.s, n = ST.wk();
  UI.resultShow(`<div class="rsHead end ${e.bad ? 'bad' : ''}"><small>${n > 1 ? n + '주차 ' : ''}결말</small><b>${e.t}</b></div><div class="early">${e.x}</div>${e.line ? `<div class="lvup">${e.line}</div>` : ''}
  <div class="nums"><div><small>사장님 신뢰</small><b>${s.trust}</b></div><div><small>동료 호감</small><b>${s.team}</b></div><div><small>채린 썸</small><b>${s.crush}</b></div><div><small>의심</small><b>${s.sus}</b></div><div><small>화제성</small><b>${s.hype}</b></div><div><small>난동</small><b>${s.riot || 0}</b></div><div><small>내 돈</small><b>${U.won(G.money)}</b></div></div>
  <div class="boss"><b>${n > 1 ? '이번 주' : '일주일'} 동안</b>라운지에서 꺼내 간 것 ${G.week.took || 0}개, 커피 배달 ${CF.weekServed()}잔, 실수 ${G.week.mistakes}번, 땡땡이 ${Math.round(G.s.slack)}분, 몰래 챙긴 것 ${U.won(G.week.stolen + G.week.envelope)}, 물어낸 돈 ${U.won((G.week.damage || 0) + (G.week.settle || 0))}</div>
  <div class="endList">다른 결말: 정규직 전환, 팀장 승진, 잘림, 횡령 들킴, 내 굿즈 회사 차리기, 방송 고정 출연, 사내 연애, 월급 루팡, 인턴 연장, 전설의 난동 인턴, 폭행으로 잘림, 김 대리와 앙숙에서 절친, 사장님과 같이 쫓겨남</div>
  ${e.goOn ? '<button class="btn main" data-act="nextWeek">다음 주도 출근하기</button>' : ''}<button class="btn${e.goOn ? '' : ' main'}" data-act="restart">처음부터 다시</button>`);
}
// C(v5): 월요일 제목은 2주차부터 '2주차 시작'이나 '정규직 사원 첫 출근'
function dayTitle() { return G.day === 0 && ST.wk() > 1 ? ST.mondayTitle() : DAY_TITLE[G.day]; }
// C(v5): 결말 화면의 '다음 주도 출근하기'
function goNextWeek() {
  if (!G.ended || !ST.nextWeek(G.endingId)) return;
  store.save(JSON.parse(JSON.stringify(G)));
  UI.resultHide(); ambience(true); startDayFlow();
}

// ---------- 포인터 잠금 ----------
function lockPointer() { if (R.mobile || S.mode !== 'play') return; const c = R.renderer.domElement; try { const p = c.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* ignore */ } }
function unlockPointer() { if (document.pointerLockElement) { S.intentUnlock = true; try { document.exitPointerLock(); } catch (e) { /* ignore */ } } }
document.addEventListener('pointerlockchange', () => {
  S.locked = document.pointerLockElement === R.renderer.domElement;
  if (!S.locked && S.mode === 'play' && !S.intentUnlock && !UI.anyModal()) pause(true);
  S.intentUnlock = false;
});
function pause(on) { if (on && S.mode !== 'play') return; UI.pauseShow(on); if (on) { unlockPointer(); S.aHeld = false; CH.throwCancel(); BR.punchCancel(); } }

// ---------- 입력 ----------
const typing = () => { const a = document.activeElement; return a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA'); };
window.addEventListener('keydown', (e) => {
  resume();
  if (typing()) { if (e.key === 'Escape') a_blur(); return; }
  const k = e.key.toLowerCase();
  if (e.key === 'Tab') { e.preventDefault(); if (S.mode === 'play' && !UI.UIS.pause) togglePhone(); return; }
  if (e.key === 'Escape') { e.preventDefault(); escape(); return; }
  S.keys[k] = true; if (e.key === 'Shift') S.keys.shift = true;
  if (S.mode !== 'play' || UI.UIS.pause) return;
  if (UI.UIS.reveal && (k === ' ' || k === 'e' || e.key === 'Enter')) { revealCanvasTap(); return; }
  // 팔씨름 연타
  if (UI.UIS.arm && (k === 'f' || k === ' ' || e.key === 'Enter')) { if (!e.repeat) BR.punchPress(); return; }
  // 던지기 G, 치기 F: 누르는 순간 손, 소리, 안내
  if (k === 'f' && !e.repeat) { if (!UI.blocksLook()) BR.punchPress(); return; }
  if (k === 'g' && !e.repeat) { if (!UI.blocksLook()) CH.throwPress(); return; }
  if (k === 'e' && !UI.blocksLook()) doE();
});
const EAT = { snack: ['먹기', '바삭하다. 회사 과자가 제일 맛있다', 4], ramen: ['먹기', '물도 안 붓고 생으로 씹었다', 4], choco: ['먹기', '초코바 하나쯤은 괜찮겠지', 3], cola: ['마시기', '제로라서 괜찮다', 3], energy: ['마시기', '심장이 빨리 뛴다. 일도 빨리 될까', 3], water: ['마시기', '물 마시는 건 땡땡이 아니지', 0] };
function a_blur() { try { document.activeElement.blur(); } catch (e) { /* ignore */ } }
window.addEventListener('keyup', (e) => { const k = e.key.toLowerCase(); S.keys[k] = false; if (e.key === 'Shift') S.keys.shift = false; if (k === 'f') BR.punchRelease(); if (k === 'g') CH.throwRelease(); });
function escape() {
  if (UI.UIS.choice) return;
  if (UI.UIS.pc) { UI.closePC(); return; }
  if (UI.UIS.phone) { togglePhone(); return; }
  if (UI.UIS.desk) { CF.close(); return; }
  if (UI.UIS.reveal) return;
  if (S.mode === 'play') pause(!UI.UIS.pause);
}
function togglePhone() {
  if (UI.UIS.phone) { UI.closePhone(); sfx.ui(); return; }
  if (UI.blocksLook()) return;
  UI.openPhone(); sfx.ui(); unlockPointer();
}
const canvas = () => R.renderer.domElement;
function ndc(e) { return [(e.clientX / R.w) * 2 - 1, -(e.clientY / R.h) * 2 + 1]; }
function bindInput() {
  const c = canvas();
  c.addEventListener('contextmenu', (e) => e.preventDefault());
  c.addEventListener('pointerdown', (e) => {
    resume();
    if (S.mode !== 'play' || UI.UIS.pause) return;
    if (UI.UIS.reveal) { const n = ndc(e); GD.revealPointer(n[0], n[1]); revealCanvasTap(); return; }
    if (e.pointerType === 'touch' || R.mobile) {
      if (S.look.id < 0 && !UI.blocksLook()) { S.look.id = e.pointerId; S.look.x = e.clientX; S.look.y = e.clientY; try { c.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ } }
      return;
    }
    if (UI.UIS.phone || UI.blocksLook()) return;
    if (!S.locked) { lockPointer(); return; }
    if (e.button === 0) { S.aHeld = true; S.aRepeat = 0.32; doA(); }
    else if (e.button === 2) doB();
    else if (e.button === 1) { e.preventDefault(); CH.throwPress(); }
  });
  c.addEventListener('mousedown', (e) => { if (e.button === 1) e.preventDefault(); });
  c.addEventListener('auxclick', (e) => { if (e.button === 1) e.preventDefault(); });
  c.addEventListener('pointermove', (e) => {
    if (UI.UIS.reveal) { const n = ndc(e); GD.revealPointer(n[0], n[1]); return; }
    if (e.pointerId === S.look.id) {
      const dx = e.clientX - S.look.x, dy = e.clientY - S.look.y; S.look.x = e.clientX; S.look.y = e.clientY;
      const k = 0.0062 * OPT.sens; look(dx * k, dy * k);
    }
  });
  const endLook = (e) => { if (e.pointerId === S.look.id) S.look.id = -1; };
  c.addEventListener('pointerup', (e) => { endLook(e); if (e.button === 0) S.aHeld = false; if (e.button === 1) CH.throwRelease(); });
  c.addEventListener('pointercancel', endLook);
  document.addEventListener('mousemove', (e) => { if (S.locked && S.mode === 'play' && !UI.blocksLook()) { const k = 0.0022 * OPT.sens; look(e.movementX * k, e.movementY * k); } });
  window.addEventListener('mouseup', (e) => { if (e.button === 0) S.aHeld = false; if (e.button === 1) CH.throwRelease(); });
  // 폰 조작: 조이스틱, 버튼
  const jz = document.getElementById('joyZone'), joy = document.getElementById('joy'), knob = document.getElementById('joyK');
  jz.addEventListener('pointerdown', (e) => { e.preventDefault(); resume(); S.joy.on = true; S.joy.id = e.pointerId; S.joy.cx = e.clientX; S.joy.cy = e.clientY; joy.style.left = e.clientX + 'px'; joy.style.top = e.clientY + 'px'; joy.classList.add('on'); knob.style.transform = 'translate(-50%,-50%)'; try { jz.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ } });
  jz.addEventListener('pointermove', (e) => { if (e.pointerId !== S.joy.id) return; let dx = e.clientX - S.joy.cx, dy = e.clientY - S.joy.cy; const r = 52; const d = Math.hypot(dx, dy); if (d > r) { dx *= r / d; dy *= r / d; } S.joy.x = dx / r; S.joy.y = dy / r; knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`; });
  const jEnd = (e) => { if (e.pointerId !== S.joy.id) return; S.joy.on = false; S.joy.id = -1; S.joy.x = S.joy.y = 0; joy.classList.remove('on'); knob.style.transform = 'translate(-50%,-50%)'; };
  jz.addEventListener('pointerup', jEnd); jz.addEventListener('pointercancel', jEnd);
  const btn = (id, down, up) => { const b = document.getElementById(id); b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); resume(); b.classList.add('on'); down(); }); const u = () => { b.classList.remove('on'); if (up) up(); }; b.addEventListener('pointerup', u); b.addEventListener('pointercancel', u); b.addEventListener('pointerleave', u); };
  btn('bA', () => { if (S.mode !== 'play' || UI.blocksLook()) return; S.aHeld = true; S.aRepeat = 0.32; doA(); }, () => { S.aHeld = false; });
  btn('bB', () => { if (S.mode !== 'play' || UI.blocksLook()) return; doB(); });
  btn('bE', () => { if (S.mode !== 'play' || UI.blocksLook()) return; doE(); });
  btn('bF', () => { if (S.mode !== 'play' || UI.UIS.pause) return; if (UI.blocksLook() && !UI.UIS.arm) return; BR.punchPress(); }, () => BR.punchRelease());
  btn('bG', () => { if (S.mode !== 'play' || UI.blocksLook()) return; CH.throwPress(); }, () => CH.throwRelease());
  btn('bPh', () => { if (S.mode !== 'play') return; togglePhone(); });
  btn('bRun', () => { S.runToggle = !S.runToggle; document.getElementById('bRun').classList.toggle('lit', S.runToggle); });
  btn('bPause', () => { document.getElementById('bPause').classList.remove('on'); if (S.mode === 'play') pause(true); });
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 200));
  // 창을 내리면 멈추고 진열과 돈을 바로 저장(폰은 뒤로 간 탭이 꺼지기 쉬움)
  document.addEventListener('visibilitychange', () => { if (document.hidden) { midSave(); if (S.mode === 'play' && !UI.UIS.pause) pause(true); S.aHeld = false; S.joy.on = false; S.joy.x = S.joy.y = 0; CH.throwCancel(); BR.punchCancel(); } });
  window.addEventListener('pagehide', () => { midSave(); });
}
function look(dx, dy) { if (P.sit === 'desk') return; P.yaw -= dx; P.pitch = U.clamp(P.pitch - dy, -1.35, 1.25); }

// ---------- 플레이어 ----------
const fwd = new V3(), tmp = new V3(), camDir = new V3();
function updatePlayer(dt) {
  let ix = 0, iz = 0;
  if (!typing() && !UI.blocksLook()) {
    if (S.keys.w || S.keys.arrowup) iz += 1; if (S.keys.s || S.keys.arrowdown) iz -= 1;
    if (S.keys.a || S.keys.arrowleft) ix -= 1; if (S.keys.d || S.keys.arrowright) ix += 1;
    if (S.joy.on) { ix += S.joy.x; iz -= S.joy.y; }
  }
  const mag = Math.min(1, Math.hypot(ix, iz));
  if (P.sit) { if (mag > 0.3) standUp(); else return; }
  if (P.busy > 0) { P.busy -= dt; ix = iz = 0; if (P.busy <= 0) P.busyLabel = null; }
  const run = S.keys.shift || S.runToggle || (S.joy.on && Math.hypot(S.joy.x, S.joy.y) > 0.95);
  const hk = P.held ? P.held.k : '';
  const sp = (run ? CFG.RUN : CFG.WALK) * (hk === 'box' ? 0.85 : hk === 'person' ? 0.6 : hk === 'grab' && P.held.rec.kind === 'chair' ? 0.8 : 1);
  P.run = run && mag > 0.1;
  let tx = 0, tz = 0;
  if (mag > 0.01) {
    const n = 1 / Math.max(1, Math.hypot(ix, iz));
    const sy = Math.sin(P.yaw), cy = Math.cos(P.yaw);
    tx = (ix * cy - iz * sy) * n * sp; tz = (-ix * sy - iz * cy) * n * sp;
  }
  const acc = Math.min(1, dt * 12);
  P.vx += (tx - P.vx) * acc; P.vz += (tz - P.vz) * acc;
  const nx = P.x + P.vx * dt, nz = P.z + P.vz * dt;
  const c = WO.collide(nx, nz, 0.3); P.x = c[0]; P.z = c[1];
  const v = Math.hypot(P.vx, P.vz);
  if (v > 0.4) {
    P.bob += dt * v * 2.6; P.stepT += v * dt;
    if (P.stepT > (P.run ? 0.85 : 0.68)) { P.stepT = 0; sfx.step(Math.random() < 0.5); }
    // 커피 들고 뛰면 쏟음
    if (P.held && P.held.k === 'cup' && P.held.full && P.run && Math.random() < dt * 0.7) {
      P.held.full = false; setCupFull(false); WO.spawnSpill(P.x + Math.sin(-P.yaw) * 0.4, P.z - Math.cos(P.yaw) * 0.4);
      sfx.bad(); UI.say('나', '앗 뜨거. 쏟았다', 2); if (!ST.hasTask('mop')) ST.addTask('mop', '쏟은 커피 대걸레로 닦기', { trust: 1, hint: '대걸레는 창고에 있어요' });
    }
  }
}
function updateCamera(dt) {
  const cam = R.camera;
  const sitY = P.sit === 'sofa' ? 1.05 : CFG.EYE;
  const bob = Math.sin(P.bob) * 0.035 * Math.min(1, Math.hypot(P.vx, P.vz) / 3);
  tmp.set(P.x, sitY + bob, P.z);
  if (S.camLerp > 0) { S.camLerp = Math.max(0, S.camLerp - dt * 3); cam.position.lerp(tmp, Math.min(1, dt * 8)); }
  else cam.position.copy(tmp);
  cam.rotation.set(P.pitch, P.yaw, Math.sin(P.bob * 0.5) * 0.004, 'YXZ');
  CH.applyCam(cam, dt);
}
function standUp() { if (P.sit === 'sofa') { P.sit = null; sfx.sit(); UI.say('나', '아 일하기 싫다', 1.6); } }

// ---------- 손에 든 것 ----------
const HELD_POS = { box: [0, -0.45, -0.78], item: [0.24, -0.3, -0.5], cup: [0.22, -0.28, -0.45], copies: [0.18, -0.32, -0.5], trash: [0.22, -0.3, -0.48], mop: [0.38, -1.05, -0.7], broom: [0.38, -1.05, -0.7] };
function holdMesh(m, k) {
  R.camera.add(m); const p = HELD_POS[k] || HELD_POS.item; m.position.set(p[0], p[1], p[2]); m.rotation.set(0, k === 'box' ? 0 : -0.35, 0);
  m.traverse((q) => { if (q.isMesh) { q.castShadow = false; } });
  if (k === 'mop' || k === 'broom') m.rotation.set(0.15, 0, -0.2);
  CH.handAnim('grab');
}
function setHeld(h) {
  P.held = h; P.push = 0.6;
  const names = { box: () => (h.box.parcel ? `택배 상자 (${Object.values(h.box.items).reduce((a, c) => a + c, 0)}개 담김)` : h.box.n === 0 ? '빈 상자' : `${PRODUCTS[h.box.p] ? PRODUCTS[h.box.p].name : '빈'} 상자 ${h.box.n}개${h.box.open ? '' : ' (닫힘)'}`), item: () => PRODUCTS[h.p].name, cup: () => CF.cupName(h), copies: () => `복사물 ${h.n}장`, trash: () => WO.litterInfo(h.kind).name, mop: () => '대걸레', broom: () => '빗자루', grab: () => CH.grabName(h.rec.kind), person: () => (h.agent.name || '사람') };
  UI.setHeld(h ? (names[h.k] ? names[h.k]() : '') : '');
}
function refreshHeldLabel() { if (P.held) setHeld(P.held); }
function updateHeld(dt) {
  P.push = Math.max(0, P.push - dt * 4);
  const h = P.held;
  const m = !h ? null : h.k === 'box' ? h.box.mesh : h.k === 'grab' ? h.rec.mesh : h.mesh;
  if (m) {
    const p = h.k === 'grab' ? CH.grabHoldPos(h.rec.kind) : (HELD_POS[h.k] || HELD_POS.item);
    const v = Math.min(1, Math.hypot(P.vx, P.vz) / 3);
    const pull = CH.heldPull();
    // 세로 화면은 옆이 좁아서 오른쪽에 든 것을 안쪽으로 당김
    const ax = U.clamp(R.camera.aspect / 1.3, 0.55, 1);
    m.position.set(p[0] * ax + Math.sin(P.bob * 0.5) * 0.012 * v + pull * 0.08, p[1] + Math.abs(Math.sin(P.bob)) * 0.02 * v - P.push * 0.04 + pull * 0.1, p[2] - P.push * 0.09 + pull * 0.2);
  }
  CH.handsUpdate();
  peekSlot();
}
// 칸을 보고 있으면 조준점 위에 채운 수(7/24)
function peekSlot() {
  const tg = S.target, h = P.held;
  if (tg && tg.t === 'slot' && tg.ref.zone !== 'meet') {
    const s = tg.ref;
    const p = s.p || (h && h.k === 'box' && !h.box.parcel ? h.box.p : h && h.k === 'item' ? h.p : null);
    if (p && WO.slotAccepts(s, p)) { FX.peek(s.n + '/' + WO.slotCap(s, p)); return; }
  }
  FX.peek(null);
}
function cupMesh(full) {
  const g = new THREE.Group();
  const src = R.protos.cup;
  if (src) { const inner = WO.prop('cup', { h: 0.14, col: false, parent: g }); }
  const lid = new THREE.Mesh(new THREE.CircleGeometry(0.038, 16), new THREE.MeshStandardMaterial({ color: 0x3b2314, roughness: 0.2 })); lid.rotation.x = -Math.PI / 2; lid.position.y = 0.125; lid.visible = !!full; lid.name = 'coffee'; g.add(lid);
  return g;
}
function setCupFull(full) { if (P.held && P.held.k === 'cup') { const c = P.held.mesh.getObjectByName('coffee'); if (c) c.visible = full; P.held.full = full; refreshHeldLabel(); } }
function dropHeld(silent) {
  const h = P.held; if (!h) return;
  const x = P.x - Math.sin(P.yaw) * 0.7, z = P.z - Math.cos(P.yaw) * 0.7;
  if (h.k === 'box') placeBox(h.box, new V3(x, 0, z));
  else if (h.k === 'item') { R.camera.remove(h.mesh); spawnLoose(h.p, x, 0, z); }
  else if (h.k === 'mop') { returnMop(); }
  else if (h.k === 'broom') { CH.toolHome('broom'); }
  else if (h.k === 'grab') { CH.grabPut(h.rec, new V3(x, 0, z)); }
  else if (h.k === 'person') { BR.carryDrop(); return; }
  else { R.camera.remove(h.mesh); if (h.k === 'cup') WO.spawnLitter('cup', x, 0, z); else if (h.k === 'copies') WO.spawnLitter('paper', x, 0, z); else if (h.k === 'trash') WO.spawnLitter(h.kind, x, 0, z); }
  P.held = null; UI.setHeld(''); if (!silent) sfx.place();
}

// ---------- 바닥에 놓인 물건 ----------
const HIDE = new THREE.MeshBasicMaterial({ visible: false });
function spawnLoose(p, x, y, z) {
  const m = GD.productMesh(p); m.position.set(x, y || 0, z); m.rotation.y = Math.random() * 6; if (!y && PRODUCTS[p].dims[1] > 0.14) { m.rotation.z = Math.PI / 2; m.position.y = PRODUCTS[p].dims[0] / 2 * 0.2; } R.scene.add(m);
  const it = { p, mesh: m };
  const hb = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.25, 0.3), HIDE); hb.position.set(x, (y || 0) + 0.12, z); hb.userData.ia = { t: 'loose', ref: it }; R.scene.add(hb); W.ia.push(hb); it.hit = hb;
  W.loose.push(it); return it;
}
function removeLoose(it) { R.scene.remove(it.mesh); R.scene.remove(it.hit); const i = W.ia.indexOf(it.hit); if (i >= 0) W.ia.splice(i, 1); const j = W.loose.indexOf(it); if (j >= 0) W.loose.splice(j, 1); }

// ---------- 바라보는 것 ----------
const ORIGIN = new V3(), DIR = new V3();
function agentHit(o, d, far) {
  let best = null;
  for (const a of N.list) {
    if (!a.root.visible || a.gone || a.carried || (a.bs && a.bs.mode === 'fly')) continue;
    // 누워 있으면 몸 가운데(머리 쪽으로 0.8m)를 겨눔
    const lying = a.bs && a.bs.mode === 'down';
    const cx = lying ? a.pos.x - Math.sin(a.ry) * 0.8 : a.pos.x, cz = lying ? a.pos.z - Math.cos(a.ry) * 0.8 : a.pos.z, rad = lying ? 0.55 : 0.34;
    const ox = o.x - cx, oz = o.z - cz; const A = d.x * d.x + d.z * d.z; if (A < 1e-6) continue;
    const B = 2 * (ox * d.x + oz * d.z), C = ox * ox + oz * oz - rad * rad; const disc = B * B - 4 * A * C; if (disc < 0) continue;
    const sq = Math.sqrt(disc); let t = (-B - sq) / (2 * A); if (t < 0) t = (-B + sq) / (2 * A); if (t < 0 || t > far) continue;
    const y = o.y + d.y * t; const top = (a.bs && (a.bs.mode === 'down' || a.bs.mode === 'butt') ? 0.9 : a.sitting ? 1.45 : 1.95) * (a.root.scale.y || 1); if (y < 0.02 || y > top) continue;
    if (!best || t < best.dist) best = { agent: a, dist: t };
  }
  return best;
}
function updateTarget() {
  if (UI.blocksLook() || P.sit) { S.target = null; S.ctx = null; UI.prompt(P.sit ? '' : '', P.sit === 'sofa' ? '일어나기' : '', '', { f: P.sit ? '' : '' }); if (P.sit === 'sofa') S.ctx = { b: '일어나기', doB: standUp }; return; }
  R.camera.getWorldPosition(ORIGIN); R.camera.getWorldDirection(DIR);
  const heldHit = P.held && P.held.k === 'box' ? P.held.box.hit : P.held && P.held.k === 'grab' ? P.held.rec.hit : null;
  const far = CFG.REACH + (P.held && (P.held.k === 'box' || P.held.k === 'item') ? 0.4 : 0);
  const hit = WO.raycastIA(ORIGIN, DIR, far, heldHit ? (m) => m === heldHit : null);
  const ah = agentHit(ORIGIN, DIR, far);
  let tg = null;
  if (ah && (!hit || ah.dist < hit.dist)) tg = { t: 'npc', ref: ah.agent, dist: ah.dist, point: ORIGIN.clone().addScaledVector(DIR, ah.dist) };
  else if (hit && hit.ia) tg = Object.assign({ dist: hit.dist, point: hit.point }, hit.ia);
  else if (hit) tg = { t: 'wall', dist: hit.dist, point: hit.point };
  S.target = tg;
  S.ctx = context(tg);
  UI.prompt(S.ctx.a || '', S.ctx.b || '', S.ctx.e || '', { f: S.ctx.f, g: S.ctx.g });
}

// 상황별 할 수 있는 일 + 던지기, 치기, 막기 안내
function context(tg) {
  const c = context0(tg);
  if (P.busy > 0) return c;
  const h = P.held;
  // 책상 꾸밀 것(deco)은 던지지 않음: 안내도 안 띄움 (chaos.js throwPress도 못 던지는 것은 힘을 모으지 않음)
  if (h && h.k !== 'deco' && h.k !== 'thSpray' && h.k !== 'evItem') c.g = h.k === 'person' ? '던지기 (꾹 누를수록 멀리)' : '던지기 (꾹 누를수록 세게)';
  if (tg && tg.t === 'npc' && tg.dist < 1.9) c.f = BR.isDown(tg.ref) ? '치기' : '밀치기, 꾹 누르면 한 방';
  const th = BR.threat();
  if (th && (!h || h.k !== 'person')) { c.b = '막기'; c.doB = BR.block; }
  return c;
}
function context0(tg) {
  const h = P.held, t = tg ? tg.t : null, ref = tg ? tg.ref : null;
  const c = {};
  if (P.busy > 0) { c.a = P.busyLabel || S.busyLabel || '하는 중...'; return c; }
  { const sh = SL.contextHeld(tg, h); if (sh) return sh; }
  { const dh = DC.contextHeld(tg, h); if (dh) return dh; }
  { const ch = CF.contextHeld(tg, h); if (ch) return ch; } // 커피 내리기, 건네기, 책상에 두기, 몰래 장난
  { const tc = TH.context(tg, h); if (tc) return tc; } // T(v6): 오픈런 문 열기, 섬유탈취제
  { const wc = WD.context(tg, h); if (wc) return wc; }
  { const tc = TR.context(tg, h); if (tc) return tc; }
  // 들고 있는 게 없을 때
  if (!h) {
    { const sc = SL.context(tg); if (sc) return sc; }
    { const dc = DC.context(tg); if (dc) return dc; }
    { const cc = CF.context(tg); if (cc) return cc; } // 커피 바, 탕비실 머신, 양념 칸, 조는 사장님
    if (t === 'box') { if (ref.onPile) { c.a = '출고 대기 중'; c.doA = () => UI.toast('기사님이 가져갈 상자예요'); return c; } c.a = !ref.parcel && ref.n === 0 ? '빈 상자 들기' : '상자 들기'; c.doA = () => pickBox(ref); if (!ref.parcel) { c.e = ref.open ? '상자 닫기' : '상자 열기'; c.doE = () => toggleBox(ref); } }
    else if (t === 'slot' && ref.n > 0 && ref.zone !== 'meet') { c.a = PRODUCTS[ref.p].name + ' 하나 집기'; c.doA = () => takeFromSlot(ref); }
    else if (t === 'slot' && ref.zone === 'meet' && ref.n > 0) { c.a = '생수 집기'; c.doA = () => takeFromSlot(ref); }
    else if (t === 'litter') { c.a = WO.litterInfo(ref.kind).name + ' 줍기'; c.doA = () => pickLitter(ref); }
    else if (t === 'loose') { c.a = PRODUCTS[ref.p].name + ' 줍기'; c.doA = () => pickLoose(ref); }
    else if (t === 'spill') { c.a = '대걸레가 필요해'; c.doA = () => UI.toast('창고에 대걸레가 있어요'); }
    else if (t === 'mopTool') { c.a = '대걸레 들기'; c.doA = pickMop; }
    else if (t === 'pc') { c.a = '내 컴퓨터 쓰기'; c.doA = () => { unlockPointer(); UI.openPC(); }; }
    else if (t === 'phone') { c.a = G.flags.ringing ? '전화 받기' : '전화기'; c.doA = () => { if (!ST.answerPhone()) UI.toast('울리면 받아요'); else { unlockPointer(); sfx.ui(); } }; }
    else if (t === 'copier') { c.a = ST.hasTask('copy') ? '복사하기' : '복사기'; c.doA = doCopy; }
    else if (t === 'copies') { c.a = '복사물 집기'; c.doA = () => pickCopies(ref); }
    else if (t === 'cups') { c.a = '컵 집기'; c.doA = () => { setHeld({ k: 'cup', full: false, mesh: cupMesh(false) }); holdMesh(P.held.mesh, 'cup'); sfx.pick(); }; }
    else if (t === 'cooler') { c.a = '물 마시기'; c.doA = () => { sfx.coffee(); UI.say('나', '정수기 물 미지근하다', 1.8); }; }
    else if (t === 'tv') { c.a = G.flags.tvOn ? 'TV 끄기' : 'TV 켜기'; c.doA = toggleTV; }
    else if (t === 'tripod') { c.a = G.flags.tripodOn ? '카메라 켜져 있음' : '방송 카메라 켜기'; c.doA = () => { if (!G.flags.tripodOn) { G.flags.tripodOn = true; sfx.good(); UI.toast('카메라 빨간 불 들어왔어요'); S.condDirty = true; } }; }
    else if (t === 'sofa') { c.a = '앉아서 쉬기'; c.doA = sitSofa; }
    else if (t === 'envelope') { c.a = '봉투 들여다보기'; c.doA = envelope; }
    else if (t === 'door' && ref.locked) { c.a = '잠겨 있음'; c.doA = () => { sfx.bad(); UI.toast(ref.name === 'meeting' ? '회의실은 회사가 좀 더 커지면 열려요' : '스튜디오는 회사가 좀 더 커지면 열려요'); }; }
    else if (t === 'clock') { c.a = !G.clockIn ? '출근 찍기' : (G.phase === 'late' || G.t >= (G.day === 6 ? CFG.SUN_END : CFG.WORK_END)) ? '퇴근 찍기' : '퇴근 찍기 (조퇴)'; c.doA = clockTap; }
    else if (t === 'inspectTable') { c.a = '랜덤박스를 들고 와요'; c.doA = () => UI.toast('창고 선반에서 랜덤박스를 하나 집어 와요'); }
    else if (t === 'npc') { c.a = (ref.name || '사람') + '에게 말 걸기'; c.doA = () => { ref.face && !ref.sitting && !ref.stun && ref.face(P.x, P.z); ST.talk(ref); }; if (BR.canCarry(ref)) { c.e = '들어 올리기'; c.doE = () => BR.carryStart(ref); } }
    else if (t === 'grab') { c.a = CH.grabName(ref.kind) + ' 들기'; c.doA = () => pickGrab(ref); }
    else if (t === 'broomTool') { c.a = '빗자루 들기'; c.doA = pickBroom; }
    else if (t === 'shard') { c.a = '맨손은 위험해요'; c.doA = () => UI.toast('빗자루는 창고 대걸레 옆에 있어요'); }
    else if (t === 'sheets') { c.a = '흩어진 종이 줍기'; c.doA = () => CH.sweep(ref); c.repeat = true; }
    return c;
  }
  if (h.k === 'box') {
    const b = h.box;
    c.b = '내려놓기'; c.doB = () => putBox(tg);
    if (!b.open) { c.a = '상자 열기'; c.doA = () => toggleBox(b); c.e = '상자 열기'; c.doE = c.doA; if (b.special === 'sample' && isDeskOf(tg, 'chaerin')) { c.a = '채린 책상에 두기'; c.doA = () => { putBox(tg); if (ST.deskDelivery('chaerin', 'sample')) setTimeout(() => WO.removeBox(b), 1500); }; } return c; }
    c.e = '상자 닫기'; c.doE = () => toggleBox(b);
    if (t === 'slot') {
      const ok = b.n > 0 && WO.slotAccepts(ref, b.p) && (ref.n === 0 || ref.p === b.p) && ref.n < WO.slotCap(ref, b.p);
      if (b.n > 0) { c.a = ok ? '진열하기' : (WO.slotAccepts(ref, b.p) ? (ref.n > 0 && ref.p !== b.p ? '여긴 다른 물건 칸이에요' : '꽉 찼어요') : '여기 둘 물건이 아니에요'); c.doA = () => stockOne(ref); c.repeat = ok; }
      if (ref.n > 0 && (ref.p === b.p || b.n === 0) && ref.zone !== 'meet' && b.n < PRODUCTS[ref.p].perBox) { c.b = '도로 담기'; c.doB = () => unstockOne(ref); }
    }
    if (b.n === 0 && t === 'bin') { c.a = '빈 상자 버리기 (' + ({ paper: '종이', plastic: '플라스틱', can: '캔', general: '일반' }[tg.kind]) + ')'; c.doA = () => trashBox(b, tg.kind); }
    if (b.special === 'sample' && isDeskOf(tg, 'chaerin')) { c.a = '채린 책상에 두기'; c.doA = () => { putBox(tg); if (ST.deskDelivery('chaerin', 'sample')) setTimeout(() => WO.removeBox(b), 1500); }; }
    return c;
  }
  if (h.k === 'item') {
    c.b = '내려놓기'; c.doB = () => putItem(tg);
    if (t === 'slot' && WO.slotAccepts(ref, h.p) && (ref.n === 0 || ref.p === h.p) && ref.n < WO.slotCap(ref, h.p)) { c.a = ref.zone === 'meet' ? '자리에 놓기' : '진열하기'; c.doA = () => itemToSlot(ref); }
    else if (t === 'slot') { c.a = '여기 둘 물건이 아니에요'; c.doA = () => sfx.bad(); }
    if (h.p === 'a4' && t === 'copier') { c.a = '복사기에 용지 넣기'; c.doA = () => { G.copier.paper += 500; useHeldItem(); UI.toast('복사기 용지 500장'); sfx.place(); S.condDirty = true; }; }
    if (h.p === 'toner' && t === 'copier') { c.a = '토너 갈기'; c.doA = () => { useHeldItem(); UI.toast('토너 새 걸로 갈았어요'); sfx.place(); }; }
    if (h.p === 'rbox') { if (t === 'inspectTable') { c.a = ST.hasTask('inspect') ? '검수하기' : '몰래 까기'; c.doA = () => openRbox(ST.hasTask('inspect') ? 'inspect' : 'sneak'); } c.e = '몰래 까기'; c.doE = () => openRbox('sneak'); }
    const eat = EAT[h.p]; // L(oi2): 라운지 간식과 음료
    if (eat) { c.e = eat[0]; c.doE = () => { useHeldItem(); sfx.rip(); G.s.slack += eat[2]; G.today.slackMin += eat[2]; UI.say('나', eat[1], 2.2); if (eat[2] && ST.watched()) ST.sneaky('slack'); }; }
    return c;
  }
  if (h.k === 'cup') {
    c.b = '내려놓기'; c.doB = () => putSmall(tg);
    if (t === 'bin') { c.a = '컵 버리기'; c.doA = () => trashHeld(tg.kind, 'cup'); }
    return c;
  }
  if (h.k === 'copies') {
    c.b = '내려놓기'; c.doB = () => putSmall(tg);
    if (t === 'npc') { c.a = (ref.name || '') + '에게 주기'; c.doA = () => { if (ST.give(ref, 'copies')) { R.camera.remove(h.mesh); P.held = null; UI.setHeld(''); sfx.place(); } }; }
    const own = deskOwnerAt(tg); if (own && own !== 'me') { c.a = '이 책상에 두기'; c.doA = () => { if (ST.deskDelivery(own, 'copies')) { R.camera.remove(h.mesh); h.mesh.position.copy(tg.point); R.scene.add(h.mesh); setTimeout(() => R.scene.remove(h.mesh), 20000); P.held = null; UI.setHeld(''); sfx.place(); } else UI.toast('이 사람 거 아니에요'); }; }
    return c;
  }
  if (h.k === 'trash') {
    c.b = '내려놓기'; c.doB = () => putSmall(tg);
    if (t === 'bin') { c.a = '버리기 (' + ({ paper: '종이', plastic: '플라스틱', can: '캔', general: '일반' }[tg.kind]) + ')'; c.doA = () => trashHeld(tg.kind, h.kind); }
    return c;
  }
  if (h.k === 'mop') {
    c.b = '대걸레 제자리에'; c.doB = returnMop;
    if (t === 'spill') { c.a = '닦기'; c.doA = () => mopSpill(ref); c.repeat = true; }
    if (t === 'shard' || t === 'sheets') { c.a = '이건 빗자루로 쓸어요'; c.doA = () => sfx.bad(); }
    return c;
  }
  if (h.k === 'broom') {
    c.b = '빗자루 제자리에'; c.doB = () => { CH.toolHome('broom'); P.held = null; UI.setHeld(''); sfx.place(); };
    if (t === 'shard' || t === 'sheets') { c.a = '쓸기'; c.doA = () => CH.sweep(ref); c.repeat = true; }
    if (t === 'spill') { c.a = '이건 대걸레로 닦아요'; c.doA = () => sfx.bad(); }
    return c;
  }
  if (h.k === 'grab') {
    c.b = '내려놓기'; c.doB = () => putGrab(tg);
    if (h.rec.kind === 'papers') { const own = deskOwnerAt(tg); if (own) { c.a = '책상에 두기'; c.doA = () => putGrab(tg); } }
    return c;
  }
  if (h.k === 'person') {
    c.b = '내려놓기'; c.doB = () => BR.carryDrop();
    return c;
  }
  return c;
}
function doA() { const c = S.ctx; UI.crossPulse(); if (c && c.doA) { c.doA(); P.push = 1; } else { P.push = 0.5; sfx.key(); } }
function doB() { const c = S.ctx; UI.crossPulse(); if (c && c.doB) { c.doB(); P.push = 0.8; } else { P.push = 0.4; sfx.key(); } }
function doE() { const c = S.ctx; UI.crossPulse(); if (c && c.doE) { c.doE(); P.push = 0.8; } else sfx.key(); }

// ---------- 상자 ----------
function pickBox(b) {
  WO.boxCollider(b, false);
  b.mesh.rotation.set(0, 0, 0);
  holdMesh(b.mesh, 'box');
  setHeld({ k: 'box', box: b }); sfx.pick();
}
function placeBox(b, pt, ry) {
  R.camera.remove(b.mesh); R.scene.add(b.mesh);
  b.mesh.position.copy(pt); b.mesh.rotation.set(0, ry === undefined ? P.yaw : ry, 0);
  b.mesh.traverse((q) => { if (q.isMesh && q.material && q.material.visible !== false) q.castShadow = true; });
  WO.boxCollider(b, true);
}
function putBox(tg) {
  const b = P.held.box;
  let pt;
  if (tg && tg.point && (tg.t === 'surface' || tg.t === 'floor') && tg.dist < CFG.REACH + 0.5) pt = tg.point.clone();
  else pt = new V3(P.x - Math.sin(P.yaw) * 0.8, 0, P.z - Math.cos(P.yaw) * 0.8);
  if (pt.y > 1.4) pt.y = 0;
  placeBox(b, pt);
  P.held = null; UI.setHeld(''); sfx.thud();
}
// 열기: 닫힌 상자를 살짝 눌렀다가(0.1초) 열린 모양으로 바뀌며 통 튐(0.2초). 닫기는 바로
const backOut = (v) => { const c1 = 1.70158, c3 = c1 + 1, w = v - 1; return 1 + c3 * w * w * w + c1 * w * w; };
function toggleBox(b) {
  if (b.anim) return;
  const m = b.mesh;
  if (b.open) { b.open = false; b.folded = false; m.scale.set(1, 1, 1); WO.buildBoxMesh(b); sfx.place(); refreshHeldLabel(); return; }
  b.anim = true; let swapped = false;
  const swap = () => { if (swapped) return; swapped = true; b.open = true; WO.buildBoxMesh(b); sfx.boxOpen(); refreshHeldLabel(); };
  FX.tween(0.3, (k) => {
    const t = k * 0.3;
    if (t < 0.1) { const u = t / 0.1; m.scale.set(1 + 0.05 * u, 1 - 0.12 * u, 1 + 0.05 * u); return; }
    swap();
    const v = (t - 0.1) / 0.2;
    m.scale.set(0.7 + 0.3 * backOut(v), 1 - 0.14 * (1 - v) * (1 - v) + 0.09 * Math.sin(Math.PI * v), 1);
  }, () => { swap(); m.scale.set(1, 1, 1); b.anim = false; });
}
// 빈 상자는 살짝 접힌 채로
function foldBox(b, on) {
  if (!!b.folded === on) return;
  b.folded = on; const m = b.mesh;
  if (on) sfx.boxFold();
  FX.tween(on ? 0.22 : 0.12, (k) => { const e = on ? backOut(k) : 1 - k; m.scale.set(1 - 0.08 * e, 1 - 0.2 * e, 1); });
}
// 진열 소리: 품목마다 다르고, 연달아 놓을수록 조금씩 높아짐(최대 8단)
const PLACE_SND = { plush: 'placeSoft', snack: 'placeSoft', ramen: 'placeSoft', keyring: 'placeClink', water: 'placeClink' };
const STK = { t: 0, k: 0 };
function stockCombo() { const t = performance.now(); STK.k = t - STK.t < 450 ? Math.min(8, STK.k + 1) : 0; STK.t = t; return STK.k; }
function slotTop(slot) { return slot.origin.clone().addScaledVector(slot.fwd, slot.d * 0.2).add(new V3(0, Math.min(slot.maxH, 0.3) * 0.6 + 0.08, 0)); }
// 물건 하나를 from(세계)에서 칸의 i번째 자리로 0.16초 포물선. 닿으면 살짝 눌렸다 펴지고 칸 인스턴스로 바뀜
function flyToSlot(p, from, slot, i, onLand) {
  const m = GD.productMesh(p); const q = new THREE.Quaternion(); const to = WO.slotItemAt(slot, p, i, new V3(), q);
  m.position.copy(from); m.quaternion.copy(q).multiply(new THREE.Quaternion().setFromAxisAngle(new V3(1, 0, 0), -0.6)); R.scene.add(m);
  slot.fly = (slot.fly || 0) + 1;
  FX.flyTo(m, to, 0.16, () => {
    if (onLand) onLand();
    FX.squash(m, 0.09, 0.22, () => { R.scene.remove(m); slot.fly = Math.max(0, (slot.fly || 0) - 1); WO.refreshSlot(slot); });
  }, { q });
}
// 칸의 i번째 물건이 상자 위로 쏙 (도로 담기, 출고 상자에 담기)
function flyToBox(p, slot, i, b) {
  const m = GD.productMesh(p); WO.slotItemAt(slot, p, i, m.position, m.quaternion); R.scene.add(m);
  FX.flyTo(m, b.mesh.localToWorld(new V3(0, 0.25, 0)), 0.14, () => R.scene.remove(m));
}
function stockOne(slot) {
  const b = P.held.box; if (b.n <= 0) return;
  const p = b.p, cap = WO.slotCap(slot, p);
  // 못 놓는 칸이면 왜 안 되는지 그 칸 위에 띄움
  if (!WO.slotAccepts(slot, p)) { sfx.bad(); UI.crossPulse(); FX.pop('여기 둘 물건이 아니에요', { at: slotTop(slot), kind: 'bad' }); return; }
  if (slot.n > 0 && slot.p !== p) { sfx.bad(); UI.crossPulse(); FX.pop('여긴 다른 물건 칸이에요', { at: slotTop(slot), kind: 'bad' }); return; }
  if (slot.n >= cap) { sfx.slotFull(); FX.pop('꽉 찼어요', { at: slotTop(slot), kind: 'info' }); return; }
  const i = slot.n, k = stockCombo(), full = i + 1 >= cap;
  flyToSlot(p, b.mesh.localToWorld(new V3(0, 0.32, 0)), slot, i, () => {
    sfx[PLACE_SND[p] || 'placeHard'](k);
    FX.pop('+1', { at: slotTop(slot), kind: 'good' });
    if (full) { sfx.slotFull(); FX.pop('꽉 찼어요', { at: slotTop(slot), kind: 'info' }); }
  });
  WO.slotSet(slot, p, slot.n + 1); b.n--;
  CH.handAnim('place');
  bus.emit('stocked', { p, slotId: slot.id, n: slot.n, full });
  if (b.n === 0) { ST.baseDone('unbox'); foldBox(b, true); }
  if (b.n === 0 || b.n % 2 === 0) WO.buildBoxMesh(b);
  refreshHeldLabel(); S.condDirty = true;
}
function unstockOne(slot) {
  const b = P.held.box; if (!b.p) b.p = slot.p;
  flyToBox(slot.p, slot, slot.n - 1, b);
  WO.slotSet(slot, slot.p, slot.n - 1); b.n++; sfx.pick(); foldBox(b, false); WO.buildBoxMesh(b); refreshHeldLabel(); S.condDirty = true;
}
function trashBox(b, kind) {
  R.camera.remove(b.mesh); WO.removeBox(b); P.held = null; UI.setHeld('');
  const ok = kind === 'paper';
  sfx.trash(ok);
  if (ok) { ST.progress('recycle'); UI.toast('상자는 종이로 버렸어요'); }
  else { ST.stat('mistakes', 1, '상자는 종이'); if (Math.random() < 0.5 && N.byId.park) N.byId.park.say('상자는 종이라고 몇 번을 말해', 2.6); }
  S.condDirty = true;
}
function deskOwnerAt(tg) {
  if (tg && tg.t === 'grab' && tg.ref && tg.ref.owner && W.desks.some((d) => d.owner === tg.ref.owner)) return tg.ref.owner;
  if (!tg || !tg.point || (tg.t !== 'surface' && tg.t !== 'pc')) return null;
  for (const d of W.desks) if (Math.abs(tg.point.x - d.x) < 0.8 && Math.abs(tg.point.z - d.z) < 0.5 && tg.point.y > 0.6 && tg.point.y < 0.95) return d.owner;
  return null;
}
function isDeskOf(tg, owner) { return deskOwnerAt(tg) === owner; }

// ---------- 낱개 ----------
function takeFromSlot(slot) {
  const p = slot.p; WO.slotSet(slot, p, slot.n - 1);
  const m = GD.productMesh(p); holdMesh(m, 'item'); setHeld({ k: 'item', p, mesh: m, from: slot.id }); sfx.pick(); S.condDirty = true;
}
// 손에 든 그 물건이 칸으로 날아가 착
function itemToSlot(slot) {
  const h = P.held, p = h.p, i = slot.n, k = stockCombo(), cap = WO.slotCap(slot, p);
  P.held = null; UI.setHeld('');
  slot.fly = (slot.fly || 0) + 1;
  WO.slotSet(slot, p, slot.n + 1);
  const full = slot.n >= cap, q = new THREE.Quaternion(), to = WO.slotItemAt(slot, p, i, new V3(), q);
  FX.flyTo(h.mesh, to, 0.16, () => {
    sfx[PLACE_SND[p] || 'placeHard'](k);
    if (slot.zone !== 'meet') { FX.pop('+1', { at: slotTop(slot), kind: 'good' }); if (full) { sfx.slotFull(); FX.pop('꽉 찼어요', { at: slotTop(slot), kind: 'info' }); } }
    FX.squash(h.mesh, 0.09, 0.22, () => { R.scene.remove(h.mesh); slot.fly = Math.max(0, (slot.fly || 0) - 1); WO.refreshSlot(slot); });
  }, { q });
  CH.handAnim('place');
  if (slot.zone !== 'meet') bus.emit('stocked', { p, slotId: slot.id, n: slot.n, full });
  if (h.loose) ST.progress('reshelf');
  S.condDirty = true;
}
function useHeldItem() { const h = P.held; R.camera.remove(h.mesh); P.held = null; UI.setHeld(''); }
function putItem(tg) {
  const h = P.held; R.camera.remove(h.mesh);
  const pt = tg && tg.point && (tg.t === 'surface' || tg.t === 'floor') && tg.dist < CFG.REACH + 0.5 ? tg.point : new V3(P.x - Math.sin(P.yaw) * 0.7, 0, P.z - Math.cos(P.yaw) * 0.7);
  const l = spawnLoose(h.p, pt.x, pt.y > 1.4 ? 0 : pt.y, pt.z); l.mesh.rotation.set(0, P.yaw, 0);
  P.held = null; UI.setHeld(''); sfx[PLACE_SND[h.p] || 'placeHard'](0);
}
function pickLoose(it) { removeLoose(it); const m = GD.productMesh(it.p); holdMesh(m, 'item'); setHeld({ k: 'item', p: it.p, mesh: m, loose: true }); sfx.pick(); }
function pickLitter(it) { WO.removeLitter(it); const m = WO.makeLitterMesh(it.kind); holdMesh(m, 'trash'); setHeld({ k: 'trash', kind: it.kind, mesh: m }); sfx.pick(); }
function putSmall(tg) {
  const h = P.held; R.camera.remove(h.mesh);
  const pt = tg && tg.point && (tg.t === 'surface' || tg.t === 'floor') && tg.dist < CFG.REACH + 0.5 ? tg.point : new V3(P.x - Math.sin(P.yaw) * 0.7, 0, P.z - Math.cos(P.yaw) * 0.7);
  const kind = h.k === 'cup' ? 'cup' : h.k === 'copies' ? 'paper' : h.kind;
  WO.spawnLitter(kind, pt.x, pt.y > 1.4 ? 0 : pt.y, pt.z);
  P.held = null; UI.setHeld(''); if (h.k === 'cup') sfx.placeClink(0); else sfx.place();
}
function trashHeld(bin, kind) {
  const h = P.held; R.camera.remove(h.mesh); P.held = null; UI.setHeld('');
  const want = WO.litterInfo(kind).bin;
  const ok = bin === want;
  sfx.trash(ok);
  if (ok) { ST.progress('recycle'); UI.toast('분리수거 잘했어요'); }
  else { ST.stat('mistakes', 1, '분리수거'); UI.toast(`${WO.litterInfo(kind).name}은(는) ${{ paper: '종이', plastic: '플라스틱', can: '캔', general: '일반' }[want]}에 버려야 해요`, 'bad'); if (N.byId.park && Math.random() < 0.6) N.byId.park.say('인턴! 그거 거기 아니야!', 2.4); }
}

// ---------- 대걸레 ----------
function pickMop() { const m = W.mop; if (!m) return; R.scene.remove(m); holdMesh(m, 'mop'); setHeld({ k: 'mop', mesh: m }); sfx.pick(); }
function returnMop() { const m = W.mop; if (!m) return; CH.toolHome('mop'); m.traverse((q) => { if (q.isMesh) q.castShadow = true; }); P.held = null; UI.setHeld(''); sfx.place(); }
function pickBroom() { const m = CH.broomMesh(); if (!m) return; holdMesh(m, 'broom'); setHeld({ k: 'broom', mesh: m }); sfx.pick(); }
// 가구, 소품 집기 (누가 앉아 있으면 의자 빼기)
function pickGrab(rec) {
  if (rec.kind === 'chair' || rec.kind === 'stool') BR.chairPulled(rec);
  if (!CH.grabPick(rec)) return;
  setHeld({ k: 'grab', rec }); sfx.pick();
}
function putGrab(tg) {
  const h = P.held; if (!h || h.k !== 'grab') return;
  let pt = tg && tg.point && (tg.t === 'surface' || tg.t === 'floor') && tg.dist < CFG.REACH + 0.5 ? tg.point.clone() : new V3(P.x - Math.sin(P.yaw) * 0.8, 0, P.z - Math.cos(P.yaw) * 0.8);
  if (pt.y > 1.4 || h.rec.kind === 'chair' || h.rec.kind === 'stool') pt.y = 0;
  CH.grabPut(h.rec, pt); P.held = null; UI.setHeld(''); sfx.place();
}
function mopSpill(sp) { sp.left -= 0.34; sp.mesh.material = sp.mesh.material.clone(); sp.mesh.material.opacity = Math.max(0, sp.left) * 0.85; sfx.mop(); P.push = 1; if (sp.left <= 0) { WO.removeSpill(sp); ST.progress('mop'); UI.toast('깨끗해졌어요'); } }

// ---------- 복사 (커피는 coffee.js) ----------
function doCopy() {
  const t = G.tasks.find((x) => x.kind === 'copy' && !x.done && !x.failed);
  if (!t) { UI.toast('복사할 게 없어요'); return; }
  if (t.data.printed) { UI.toast('이미 뽑았어요. 트레이에서 집어요'); return; }
  const n = t.data.n || 20;
  if (G.copier.paper < n) { sfx.bad(); UI.say('복사기', '용지가 없어요. A4를 넣어 주세요', 2.4); if (!ST.hasTask('paper')) ST.addTask('paper', '복사기에 A4 넣기', { trust: 1, hint: '비품 선반의 A4를 집어 복사기를 눌러요' }); return; }
  G.copier.paper -= n; t.data.printed = true;
  P.busy = 2.6; S.busyLabel = '복사 중...'; sfx.copier();
  setTimeout(() => {
    const g = new THREE.Group(); WO.prop('paperL', { h: 0.12, col: false, parent: g }); g.position.copy(W.spots.copyTray); R.scene.add(g);
    const hb = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.25, 0.4), HIDE); hb.position.copy(W.spots.copyTray); hb.position.y += 0.1;
    const ref = { mesh: g, hit: hb, who: t.who, n };
    hb.userData.ia = { t: 'copies', ref }; R.scene.add(hb); W.ia.push(hb);
    sfx.good(); UI.toast('복사 끝. 트레이에서 집어요');
  }, 2600);
}
function pickCopies(ref) {
  R.scene.remove(ref.mesh); R.scene.remove(ref.hit); const i = W.ia.indexOf(ref.hit); if (i >= 0) W.ia.splice(i, 1);
  const g = new THREE.Group(); WO.prop('paperL', { h: 0.12, col: false, parent: g }); holdMesh(g, 'copies');
  setHeld({ k: 'copies', n: ref.n, who: ref.who, mesh: g }); sfx.pick();
}
function toggleTV() {
  G.flags.tvOn = !G.flags.tvOn;
  if (W.tvScreen) { const m = W.tvScreen.material; W.tvScreen.visible = G.flags.tvOn; if (!m.emissiveMap) { m.emissiveMap = m.map; m.emissive.set(0xffffff); m.needsUpdate = true; } m.emissiveIntensity = 0.9; }
  sfx.ui(); S.condDirty = true;
}

// ---------- 땡땡이, 봉투, 출퇴근 ----------
function sitSofa() { P.sit = 'sofa'; P.x = -1.35; P.z = 10.75; P.vx = P.vz = 0; sfx.sit(); UI.say('나', '창고 소파는 CCTV에 안 보인다고 했지', 2.4); if (ST.watched() === 'boss') ST.sneaky('slack'); }
function envelope() {
  unlockPointer();
  if ((G.flags.envTaken || 0) >= 2) { UI.toast('봉투가 홀쭉해졌어요'); return; }
  UI.choice('사장실 돈봉투', '봉투에 "월세"라고 적혀 있다. 오만 원짜리가 두툼하다. 한두 장 빠져도 모를 것 같다.', [
    { t: '그냥 둔다', fn: () => { UI.say('나', '내가 미쳤지. 안 건드린다', 2); } },
    { t: '오만 원 한 장 뺀다', bad: true, fn: () => { const w = ST.sneaky('envelope'); if (w === 'boss') return; G.money += 50000; G.week.envelope += 50000; G.flags.envTaken = (G.flags.envTaken || 0) + 1; G.stash.push({ name: '월세 봉투에서 뺀 돈', value: 50000, sell: false }); sfx.cash(); UI.say('나', '손이 떨린다. 아무도 안 봤겠지', 2.4); } },
  ]);
}
function clockTap() {
  sfx.clock();
  if (!G.clockIn) {
    G.clockIn = G.t; const late = Math.max(0, G.t - CFG.WORK_START);
    UI.toast('출근 ' + U.hm(G.t) + (late ? ' (지각 ' + late + '분)' : ''), late ? 'bad' : 'good');
    if (late > 0) ST.stat('trust', -Math.min(10, Math.ceil(late / 5)), '지각');
    if (G.phase === 'pre' && G.t >= CFG.WORK_START) G.phase = 'work';
    const f = G.flags.onClock; G.flags.onClock = null; if (typeof f === 'function') f();
    return;
  }
  const endT = G.day === 6 ? CFG.SUN_END : CFG.WORK_END;
  if (G.t < endT && G.phase !== 'late') {
    unlockPointer();
    UI.choice('조퇴', '아직 ' + U.hm(endT) + '이 안 됐어요. 지금 찍으면 조퇴예요.', [
      { t: '조금 더 있는다', fn: () => {} },
      { t: '그냥 간다', bad: true, fn: () => { ST.stat('trust', -8, '조퇴'); G.clockOut = true; endDay('clock'); } },
    ]);
    return;
  }
  G.clockOut = true; UI.toast('퇴근 ' + U.hm(G.t), 'good'); endDay('clock');
}

// ---------- 하루 기록 ----------
// 그날치 기록: 하루 정산의 랜덤박스 개봉 수
function DK() {
  const k = G.desk = G.desk || {};
  if (k.day !== G.day) { k.day = G.day; k.boxes = 0; } // 사무실판: 계산, 출고 칸과 랜덤박스 합계는 뺌
  return k;
}

// ---------- 랜덤박스 개봉 ----------
function openRbox(mode) {
  let seen = null;
  if (mode === 'sneak') {
    sneakEmit('start', null);
    seen = sneakSeer();
    // 사장님 눈앞에선 못 뜯음. 상자는 손에 그대로
    if (seen && seen.via === 'boss') { sneakEmit('caught', seen, { min: 0 }); sfx.bad(); return; }
  }
  if (P.held && P.held.k === 'item' && P.held.p === 'rbox') { R.camera.remove(P.held.mesh); P.held = null; UI.setHeld(''); }
  if (mode === 'sneak') {
    G.week.opened++; G.today.opened++;
    if (seen) sneakEmit('caught', seen, { min: 3 });
    else if (ST.watched() === 'rec') G.rec.push({ kind: 'open', day: G.day, desc: '랜덤박스' });
  }
  startReveal(mode, null);
  if (S.reveal) S.reveal.seen = seen;
}
// 몰래 까기를 누가 보나: 사장님(story.watched), 같은 구역 가까이서 이쪽 보는 직원, 켜진 CCTV
const zoneK = (x, z) => (z < 0 ? 'out' : z < 10 ? 'hall' : x < -4 ? 'boss' : x < 1 ? 'ware' : x < 5 ? 'meet' : 'studio');
function sneakSeer() {
  const w = ST.watched();
  if (w === 'boss') return { by: N.byId.boss || null, via: 'boss' };
  const zn = zoneK(P.x, P.z); let best = null, bd = 5.5 * 5.5;
  for (const a of N.list) {
    if (a.kind !== 'staff' || a.id === 'boss' || a.gone || a.carried || !a.root.visible || a.data.outside || a.data.away) continue;
    if (a.bs && a.bs.mode !== 'stand') continue;
    if (zoneK(a.pos.x, a.pos.z) !== zn) continue;
    const dx = P.x - a.pos.x, dz = P.z - a.pos.z, d2 = dx * dx + dz * dz; if (d2 > bd) continue;
    // 등 돌리고 있으면 못 봄 (아주 가까우면 봄)
    if (d2 > 2.2 * 2.2) { const d = Math.sqrt(d2) || 1; if ((Math.sin(a.ry) * dx + Math.cos(a.ry) * dz) / d < 0.2) continue; }
    best = a; bd = d2;
  }
  if (best) return { by: best, via: 'near' };
  if (w === 'cctv') return { by: null, via: 'cctv' };
  return null;
}
function sneakEmit(phase, seen, more) {
  const a = seen && seen.by && typeof seen.by === 'object' ? seen.by : null;
  bus.emit('slack', Object.assign({ kind: 'sneakBox', phase, by: a ? a.id : null, agent: a, via: seen ? seen.via : undefined, x: P.x, z: P.z }, more || {}));
}
function startReveal(mode, onEnd) {
  unlockPointer();
  const items = GD.rollBox(mode === 'stream' ? 0.6 : 0);
  S.reveal = { mode, items, judged: 0, correct: 0, onEnd };
  UI.revealUI(true);
  if (mode === 'stream') UI.streamUI(true);
  UI.revealText(`<b>${mode === 'inspect' ? '랜덤박스 검수' : mode === 'stream' ? '생방송 중 랜덤박스' : '몰래 까는 랜덤박스'}</b><span>상자를 눌러 뜯어요</span>`, '', []);
  GD.revealStart(items, revealShow, revealEnd);
}
function revealCanvasTap() {
  const r = S.reveal; if (!r) return;
  const st = GD.revealState();
  if (st === 'box') { GD.revealTap(); sfx.rip(); setTimeout(() => sfx.tape(), 120); return; }
  if (st === 'show' && r.mode !== 'inspect') { GD.revealTap(); }
  if (st === 'sum') UI.tallySkip();
}
// 위 글: 몇 번째 장인지 (사무실판: 시세 합계는 안 셈)
function rvTop(r, i, hint) { return `<b>${i + 1} / ${r.items.length}</b><span>${hint}</span>`; }
function revealShow(i, it) {
  const r = S.reveal; if (!r) return;
  if (it.rar !== 'N') { sfx.sparkle(it.rar === 'S' ? 2 : 1); PT('event', { type: 'rare', rar: it.rar }); }
  else sfx.woosh();
  // 검수는 판정한 뒤에야 시세를 보여 줌 (불량은 시세가 확 떨어져서 답이 보임)
  if (r.mode === 'inspect') UI.revealText(rvTop(r, i, '불량인지 보고 판정해요'), UI.itemInfo(it, false, false), [{ t: '정상', act: 'judge', v: 'ok', cls: 'main' }, { t: '불량', act: 'judge', v: 'bad', cls: 'bad' }]);
  else { UI.revealText(rvTop(r, i, '눌러서 다음'), UI.itemInfo(it, true, true), [{ t: i + 1 < r.items.length ? '다음' : '끝', act: 'rvNext', cls: 'main' }]); }
  if (r.mode === 'stream') { const L = it.rar === 'S' ? ST.CHAT_S : it.rar === 'R' ? ST.CHAT_R : ST.CHAT_N; for (let k = 0; k < (it.rar === 'N' ? 2 : 5); k++) setTimeout(() => UI.streamChat(U.pick(ST.VIEWERS), U.pick(L), it.rar !== 'N' ? 'hot' : ''), k * 250); if (it.rar !== 'N') sfx.crowd(); }
}
function judge(v) {
  const r = S.reveal; const it = GD.revealItem(); if (!r || !it || r.judging) return;
  const ok = (v === 'bad') === !!it.defect;
  r.judged++; if (ok) r.correct++; r.judging = true;
  if (ok) { sfx.good(); UI.toast(it.defect ? '불량 잡았어요' : '정상 맞아요', 'good'); } else { sfx.bad(); UI.toast(it.defect ? '불량을 놓쳤어요' : '멀쩡한 걸 불량 처리했어요', 'bad'); ST.stat('mistakes', 1, '검수'); }
  UI.revealText(rvTop(r, GD.revealIndex(), ok ? '맞았어요' : '틀렸어요'), UI.itemInfo(it, true, true), []);
  setTimeout(() => { if (S.reveal !== r) return; r.judging = false; GD.revealNext(); }, 650);
}
// 다섯 장을 다 보면 끝 (사무실판: 검수표 합계 화면은 뺌)
function revealEnd() {
  const r = S.reveal; if (!r) return;
  const items = r.items, total = items.reduce((a, it) => a + it.value, 0);
  const bi = Math.max(0, GD.revealBest()), best = items[bi];
  const rares = items.filter((it) => it.rar !== 'N' && !it.defect);
  DK().boxes++;
  // 굿즈 대장: 검수(회사 물건)도 방송도 몰래 깐 것도 다 채움
  const fresh = GD.bookAdd(items); r.booked = true;
  // 방송에서 제일 좋게 나온 괴짜몬은 내일 시세가 뜀 (goods.js rollMonMarket이 씀)
  if (r.mode === 'stream') G.flags.monStream = best.mon;
  bus.emit('boxTotal', { total, best: best.value, rare: items.filter((it) => it.rar !== 'N').length, bestName: best.name, bestRar: best.rar, jackpot: !!items.jackpot, mode: r.mode });
  if (items.jackpot) { sfx.sparkle(2); PT('event', { type: 'jackpot', total }); }
  const done = () => {
    if (r.mode === 'inspect') { G.today.inspected++; G.week.inspected++; ST.progress('inspect'); ST.addXp(5); if (r.correct === r.items.length) ST.stat('trust', 2, '검수 정확'); }
    // 몰래 깐 다섯은 전부 내 주머니로 (중고장터에서 팖)
    if (r.mode === 'sneak' && !r.pocketed) { r.pocketed = true; for (const it of items) G.stash.push(GD.stashOf(it)); sfx.pick(); sneakEmit('end', r.seen, { total, min: 3 }); }
    const cb = r.onEnd; closeReveal(); if (cb) cb(r.items);
  };
  UI.revealText(`<b>${items.jackpot ? '대박 박스' : r.mode === 'inspect' ? '검수 끝' : r.mode === 'stream' ? '방송 개봉 끝' : '개봉 끝'}</b><span>${r.mode === 'inspect' ? `${items.length}개 중 ${r.correct}개 맞혔어요` : ''}</span>`, null, []);
  setTimeout(() => {
    if (S.reveal !== r) return;
    if (fresh.length) { FX.pop('대장 +' + fresh.length, { kind: 'good', big: true }); sfx.good(); }
    if (r.mode === 'inspect' && rares.length) {
      const top = rares.slice().sort((a, b) => b.value - a.value)[0];
      UI.choice(top.rar === 'S' ? '시크릿이 나왔다' : '홀로 레어가 나왔다', `${U.josa(top.name, '이', '가')} 나왔다. 중고장터에 올리면 ${U.won(top.value)}쯤 받는다. 검수 기록엔 아직 안 적었다.`, [
        { t: '재고로 돌려놓는다', fn: () => { ST.stat('trust', 1); done(); } },
        { t: '주머니에 넣는다', bad: true, fn: () => { const w = ST.sneaky('pocket', top.name); if (w !== 'boss') { ST.pocket(top); UI.say('나', '심장이 쿵쾅거린다', 2); } done(); } },
      ]);
    } else {
      UI.revealText(null, null, [{ t: r.mode === 'sneak' ? '주머니에 챙기기' : '닫기', act: 'rvClose', cls: 'main' }]);
      r.closeFn = done;
    }
  }, 450);
}
function closeReveal() { GD.revealClear(); UI.revealUI(false); UI.streamUI(false); S.reveal = null; }
// 몰래 까던 중에 하루가 끝나면: 아직 못 본 장까지 다 주머니로, 대장도 채움
function revealPocket() {
  const r = S.reveal; if (!r || r.mode !== 'sneak' || r.pocketed) return;
  r.pocketed = true;
  if (!r.booked) { r.booked = true; GD.bookAdd(r.items); }
  for (const it of r.items) G.stash.push(GD.stashOf(it));
}

// ---------- UI 버튼 ----------
bus.on('ui', (a, v) => {
  switch (a) {
    case 'start': if (S.loaded) startGame(v); break;
    case 'resume': UI.pauseShow(false); lockPointer(); break;
    case 'mute': setMuted(!isMuted()); UI.muteLabel(isMuted()); setOpt('mute', isMuted()); break;
    case 'toTitle': midSave(); location.reload(); break;
    case 'phoneClose': UI.closePhone(); break;
    case 'pcClose': UI.closePC(); break;
    case 'deskClose': CF.close(); break; // 커피 판 나가기 (옛 데스크 창 자리)
    case 'reply': { const p = String(v).split(':'); ST.reply(Number(p[0]), Number(p[1])); break; }
    case 'sell': sell(Number(v)); break;
    case 'sellDup': sellDup(); break;
    case 'mallCat': UI.setMallCat(v); break;
    case 'cartInc': UI.cart[v] = Math.min(9, (UI.cart[v] || 0) + 1); UI.renderPC(); break;
    case 'cartDec': UI.cart[v] = Math.max(0, (UI.cart[v] || 0) - 1); if (!UI.cart[v]) delete UI.cart[v]; UI.renderPC(); break;
    case 'orderGo': placeOrder(); break;
    case 'excelGo': { const vals = UI.excelVals(); if (vals) { ST.submitExcel(vals); UI.renderPC(); } break; }
    case 'choice': UI.choicePick(Number(v)); break;
    case 'judge': judge(v); break;
    case 'rvNext': GD.revealTap(); break;
    case 'rvClose': if (S.reveal && S.reveal.closeFn) S.reveal.closeFn(); else closeReveal(); break;
    case 'nextDay': UI.resultHide(); ambience(true); startDayFlow(); break;
    case 'showEnding': showEnding(v); break;
    case 'nextWeek': goNextWeek(); break;
    case 'restart': store.clear(); try { sessionStorage.setItem('office-intern2:auto', 'new'); } catch (e) { /* ignore */ } location.reload(); break;
  }
});
function placeOrder() {
  const keys = Object.keys(UI.cart).filter((k) => UI.cart[k] > 0); if (!keys.length) { UI.toast('장바구니가 비었어요'); return; }
  let personal = 0; G.flags.ordered = G.flags.ordered || {};
  for (const k of keys) {
    const n = UI.cart[k];
    if (PRODUCTS[k]) { G.deliveries.push({ p: k, boxes: n, at: G.t + U.ri(45, 70) }); G.flags.ordered[k] = (G.flags.ordered[k] || 0) + n; }
    else { const it = UI.MALL.me.find((x) => x[0] === k); for (let i = 0; i < n; i++) G.stash.push({ name: it[1] + ' (법카)', value: Math.round(it[2] * 0.7), sell: true }); personal += it[2] * n; }
  }
  if (personal) { G.week.card += personal; G.flags.cardPending = (G.flags.cardPending || 0) + personal; }
  LG.ordered(keys.map((k) => [k, UI.cart[k]])); // L(oi2): 이번 주 법카 예산
  for (const k of keys) delete UI.cart[k];
  sfx.good(); UI.toast('주문 완료. 한 시간쯤 뒤 문 앞에 와요', 'good');
  const t = G.tasks.find((x) => x.kind === 'order' && !x.done && !x.failed);
  if (t) { const need = t.data.need; if (Object.keys(need).every((k) => (G.flags.ordered[k] || 0) >= need[k])) ST.progress('order'); }
  if (keys.some((k) => PRODUCTS[k] && (PRODUCTS[k].zone === 'lounge' || PRODUCTS[k].zone === 'bar'))) ST.boughtLounge(); // C(v5): 사원부터 아침 발주 (L oi2: 라운지 발주)
  UI.renderPC();
}
function sell(i) {
  const s = G.stash[i]; if (!s || s.sell === false) return;
  if (TR.fakeCaught(s)) return; // v6 M: 가품은 안 팔림 (가품인 걸 이때 알게 됨)
  const got = Math.round(GD.stashValue(s) * 0.8); // 오늘 시세의 80%
  G.money += got; G.stash.splice(i, 1); sfx.cash(); UI.toast(s.name + ' 팔았어요 +' + U.won(got), 'good');
  if (s.co && Math.random() < (s.rar === 'N' ? 0.08 : 0.25)) setTimeout(() => { ST.msg('마 사장', '중고장터에 우리 굿즈가 올라왔던데. 출처가 어딜까?'); ST.stat('sus', 12); }, 15000);
  UI.renderPhone();
}
// 중복 한 번에 팔기: 같은 괴짜몬 같은 종류 중 제일 좋은 하나만 남김
function sellDup() {
  const { extra } = GD.dupKeys(G.stash); if (!extra.length) return;
  let got = 0, co = 0, n = 0, fk = 0;
  for (const i of extra.slice().sort((a, b) => b - a)) { const s = G.stash[i]; if (!s) continue; if (TR.fakeCaught(s, true)) { fk++; continue; } got += Math.round(GD.stashValue(s) * 0.8); if (s.co) co++; n++; G.stash.splice(i, 1); }
  if (fk) TR.fakeNote(fk); // v6 M: 가품은 남기고 표시만
  if (!n) { UI.renderPhone(); return; }
  G.money += got; sfx.cash(); FX.pop('+' + U.won(got), { kind: 'money', big: true });
  UI.toast(`중복 ${n}개 팔았어요 +${U.won(got)}`, 'good');
  if (co >= 4 && Math.random() < 0.35) setTimeout(() => { ST.msg('마 사장', '중고장터에 우리 굿즈가 한꺼번에 우르르 올라왔던데. 누가 도매로 푸냐?'); ST.stat('sus', 15); }, 18000);
  UI.renderPhone();
}

// ---------- 사람, 이야기 쪽 신호 ----------
bus.on('litter', (k, x, y, z) => WO.spawnLitter(k, x, y, z));
bus.on('dropItem', (p, x, z) => spawnLoose(p, x, 0, z));
bus.on('copierUse', (a) => { G.copier.paper = Math.max(0, G.copier.paper - 20); if (G.copier.paper <= 0 && !ST.hasTask('paper')) { a.say('복사기 종이 없다!', 2.4); ST.addTask('paper', '복사기에 A4 넣기', { trust: 2, hint: '비품 선반의 A4를 집어 복사기를 눌러요' }); } });
bus.on('doorOpen', (d) => { if (d.chime) sfx.door(); });
bus.on('slot', () => { S.condDirty = true; });
bus.on('endDay', (r) => endDay(r));
bus.on('streamStart', () => { ST.streamTalk((mode, cb) => startReveal(mode, cb)); });
bus.on('remoteStream', () => { ST.streamTalk((mode, cb) => startReveal(mode, cb)); });
bus.on('skipTo', (t, text) => {
  UI.fade(true);
  setTimeout(() => {
    G.t = t;
    for (const id of ['park', 'kim', 'chaerin', 'choi', 'newbie']) { const a = N.byId[id]; if (a && !a.data.script) { a.root.visible = true; a.data.outside = false; a.data.away = false; const s = PE.seatOf(id); if (s) { a.teleport(s.x, s.z); a.sit(s, true); } } }
    P.x = -2.0; P.z = 7.6; P.yaw = Math.PI; P.vx = P.vz = 0;
    if (text) UI.say('', text, 5);
    UI.fade(false);
  }, 700);
});
bus.on('modal', (on) => { if (on) unlockPointer(); });
bus.on('pcClosed', () => { S.tvT = 0; });

// ---------- 매 프레임 ----------
let hudAcc = 0, minuteMark = -1;
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, R.clock.getDelta());
  if (S.mode === 'play' && !UI.UIS.pause) {
    const tv = UI.UIS.pc && UI.UIS.app === 'tv';
    const scale = P.sit === 'sofa' ? 4 : tv ? 3 : 1;
    const freeze = UI.UIS.choice || UI.UIS.reveal || UI.UIS.result;
    if (!freeze) ST.tick(dt, scale);
    if (G.t !== minuteMark) {
      const dm = minuteMark < 0 ? 0 : G.t - minuteMark; minuteMark = G.t;
      if ((P.sit === 'sofa' || tv) && dm > 0) { G.s.slack += dm; G.today.slackMin += dm; G.week.slackMin += dm; }
      if (!G.clockIn && G.t >= 570 && G.phase !== 'end') { UI.toast('사장님: 출근 체크 안 했냐? 내가 찍어 놨다', 'bad'); clockTap(); }
    }
    if (tv) { S.tvT += dt; UI.tvProgress((S.tvT % 60) / 60); if (G.cctvLive && WO.cctvSees(P.x, P.z) && (S.slackWarn || 0) < performance.now()) { S.slackWarn = performance.now() + 20000; ST.sneaky('slack'); } }
    if (UI.UIS.phone) { S.phoneT += dt; if (S.phoneT > 14 && G.cctvLive && WO.cctvSees(P.x, P.z)) { S.phoneT = -30; ST.sneaky('phone'); } } else S.phoneT = Math.min(S.phoneT, 0) + dt * 0.2;
    if (P.sit === 'sofa' && N.byId.boss && N.byId.boss.root.visible && (S.slackWarn || 0) < performance.now() && ST.watched() === 'boss') { S.slackWarn = performance.now() + 20000; ST.sneaky('slack'); standUp(); }
    const wdt = CH.worldDt(dt); // 맞는 순간 짧게 멈칫
    updatePlayer(wdt);
    PE.updatePeople(wdt);
    WO.updateWorld(wdt, N.list);
    CH.update(wdt); BR.update(wdt); WD.update(wdt); TH.update(wdt); SL.update(wdt); DC.update(wdt); TR.update(wdt); CF.update(wdt);
    FX.update(wdt);
    updateCamera(dt);
    updateTarget();
    updateHeld(dt);
    // 누르고 있으면 계속 (진열, 담기, 닦기)
    if (S.aHeld && S.ctx && S.ctx.repeat) { S.aRepeat -= dt; if (S.aRepeat <= 0) { S.aRepeat = 0.16; doA(); } }
    if (S.condDirty) { S.condDirty = false; ST.checkConds(); }
    autosaveTick();
    hudAcc += dt;
    if (hudAcc > 0.5) { hudAcc = 0; G.base = ST.baseCounts(); G.base.cups = CF.pending(); G.base.cupsUrg = CF.urgent(); UI.hud(); WO.setTimeOfDay(G.t); if (UI.UIS.phone && UI.UIS.tab !== 'talk') UI.renderPhone(); else UI.badge(); }
  } else if (S.mode === 'title') {
    // 첫 화면 뒤 배경은 CSS
  }
  const busy = UI.blocksLook(), ph = !!UI.UIS.phone, playing = S.mode === 'play';
  if (busy !== S.wasBusy) { document.body.classList.toggle('busy', busy); S.wasBusy = busy; }
  if (ph !== S.wasPh) { document.body.classList.toggle('ph', ph); S.wasPh = ph; }
  if (playing !== S.wasPlaying) { document.body.classList.toggle('playing', playing); S.wasPlaying = playing; }
  UI.tickUI(dt); audioTick(dt);
  GD.revealUpdate(dt, R.w / Math.max(1, R.h));
  if (S.built) {
    R.renderer.render(R.scene, R.camera);
    if (GD.revealActive() && R.ov) { R.renderer.autoClear = false; R.renderer.clearDepth(); R.renderer.render(R.ov, R.ovCam); R.renderer.autoClear = true; }
  } else { R.renderer.setClearColor(0x0d1b2a, 1); R.renderer.clear(); }
}

// ---------- 시작 ----------
CH.init({ spawnLoose, placeBox: (b, pt, ry) => { placeBox(b, pt, ry); }, clearHeld: () => { P.held = null; UI.setHeld(''); }, throwPerson: (pw) => BR.carryThrow(pw) });
BR.init({ removeLoose });
SL.init({ setHeld, holdMesh, clearHeld: () => { P.held = null; UI.setHeld(''); }, lockPointer, unlockPointer });
DC.init({ setHeld, holdMesh, clearHeld: () => { P.held = null; UI.setHeld(''); } });
TR.init({ unlockPointer });
LG.init();
TH.init({ setHeld, holdMesh, clearHeld: () => { P.held = null; UI.setHeld(''); }, unlockPointer }); // E: office.js가 내 컴퓨터 서류 창을 열 때 씀
CF.init({ setHeld, holdMesh, clearHeld: () => { P.held = null; UI.setHeld(''); }, cupMesh, refreshHeldLabel, lockPointer, unlockPointer, putSmall, deskOwnerAt });
CF.linkLounge(LG); // 통합: 커피 재료는 라운지 BAR 칸에서(barStock, barUse), 옆 팀 사원은 C가 먼저 커피 줄로 데려감(LG.HOOK.go), C 혼자 만드는 손님은 끔
PT('init', { slug: 'office-intern2', title: '오피스 인턴 2' });
PT('setIdle', true);
setupRenderer();
UI.initUI();
UI.titleShow(true, save0, false);
bindInput();
load();
frame();
