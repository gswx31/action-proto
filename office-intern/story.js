// 일주일 이야기: 할 일, 사장님 톡, 사건, 대사, 평가, 결말
import { G, W, N, P, R, U, CFG, PRODUCTS, GOODS, DAYS, bus, PT } from './core.js';
import * as PE from './people.js';
import * as WO from './world.js';
import * as UI from './ui.js';
import { sfx, setRinging } from './audio.js';
import * as DR from './director.js';

const BOSS = '마 사장';
const ME = '나';

export function freshState() {
  const z = () => ({ sales: 0, shipped: 0, shipBad: 0, served: 0, lost: 0, tasksDone: 0, tasksFail: 0, inspected: 0, opened: 0, stolen: 0, card: 0, envelope: 0, slackMin: 0, streams: 0, mistakes: 0, angry: 0, damage: 0, settle: 0, riot: 0, hits: 0, kos: 0, gotHit: 0 });
  return {
    v: 2, day: 0, t: CFG.DAY_START, phase: 'pre', ended: false, clockIn: null, clockOut: false,
    s: { trust: 50, team: 40, crush: 0, sus: 0, hype: 0, slack: 0, mistakes: 0, riot: 0 },
    money: 0, stash: [], xp: 0, lv: 1, lvSeen: 1, unlocked: { meeting: false, studio: false, desk2: false, rack3: false },
    stock: null, prices: { acryl: 12000, keyring: 9000, plush: 25000, rbox: 9900 },
    boxes: [], orders: [], orderSeq: 1021, deliveries: [],
    copier: { paper: 40 },
    week: z(), today: z(), tasks: [], msgs: [], unread: 0, msgSeq: 1,
    flags: {}, rec: [], history: [], cctvLive: false, morning: null,
  };
}
export function replaceState(src) { for (const k of Object.keys(G)) delete G[k]; Object.assign(G, src); }

// ---------- 수치 ----------
const STAT_NAME = { trust: '사장님 신뢰', team: '동료 호감', crush: '채린 썸', sus: '의심', hype: '방송 화제성', riot: '난동' };
export function stat(k, d, why) {
  if (!d) return;
  if (k === 'mistakes') { G.s.mistakes += d; G.today.mistakes += d; G.week.mistakes += d; UI.toast('실수 +' + d + (why ? ' (' + why + ')' : ''), 'bad'); return; }
  G.s[k] = U.clamp((G.s[k] || 0) + d, 0, 100);
  const good = k === 'sus' || k === 'riot' ? d < 0 : d > 0;
  UI.toast(`${STAT_NAME[k] || k} ${d > 0 ? '+' : ''}${d}${why ? ' (' + why + ')' : ''}`, good ? 'good' : 'bad');
}
export function addXp(n) {
  G.xp += n;
  let lv = 1; for (let i = 0; i < CFG.LV.length; i++) if (G.xp >= CFG.LV[i]) lv = i + 1;
  if (lv > G.lv) { G.lv = lv; UI.toast('회사가 커졌어요. 레벨 ' + lv, 'good'); PT('event', { type: 'levelup', lv }); }
}

// ---------- 톡 ----------
const replyFns = {};
let msgToastAt = 0;
export function msg(from, text, choices, fn) {
  const m = { id: G.msgSeq++, from, text, t: G.t };
  if (choices) { m.choices = choices; replyFns[m.id] = fn; }
  G.msgs.push(m); if (G.msgs.length > 80) G.msgs.splice(0, G.msgs.length - 80);
  G.unread = (G.unread || 0) + 1;
  // 톡 알림은 한 번에 하나만 크게. 몰리면 폰 안에만 쌓임
  const nowMs = performance.now();
  if (nowMs - msgToastAt > 6500 || choices) { msgToastAt = nowMs; sfx.ping(); UI.toast(from + ': ' + text.split('\n')[0], 'msg'); }
  UI.renderPhone();
  return m;
}
export function reply(id, idx) {
  const m = G.msgs.find((x) => x.id === id); if (!m || m.answered) return;
  m.answered = true; G.msgs.push({ id: G.msgSeq++, from: ME, me: true, text: m.choices[idx], t: G.t });
  const fn = replyFns[id]; delete replyFns[id]; if (fn) fn(idx);
  UI.renderPhone();
}

// ---------- 할 일 ----------
export function addTask(kind, text, o) {
  o = o || {};
  const t = { id: U.uid('t'), kind, text, who: o.who || null, due: o.due || null, hint: o.hint || '', data: o.data || {}, done: false, failed: false, trust: o.trust === undefined ? 3 : o.trust, team: o.team || 0, crush: o.crush || 0, need: o.need || 1, got: 0, urgent: !!o.urgent };
  G.tasks.push(t);
  if (!o.quiet) { UI.toast('할 일: ' + text, 'task'); }
  return t;
}
const open = (kind, who) => G.tasks.filter((t) => !t.done && !t.failed && t.kind === kind && (!who || !t.who || t.who === who));
export function hasTask(kind, who) { return open(kind, who).length > 0; }
export function progress(kind, who, n) {
  const t = open(kind, who)[0]; if (!t) return null;
  t.got += n || 1;
  if (t.got >= t.need) finish(t);
  return t;
}
function finish(t) {
  if (t.done) return;
  t.done = true; G.today.tasksDone++; G.week.tasksDone++;
  sfx.good(); UI.toast('완료: ' + t.text, 'good');
  if (t.trust) stat('trust', t.trust);
  if (t.team) stat('team', t.team);
  if (t.crush) stat('crush', t.crush);
  addXp(8);
  afterTask(t);
}
function failTask(t, why) {
  if (t.done || t.failed) return;
  t.failed = true; G.today.tasksFail++; G.week.tasksFail++;
  sfx.bad(); UI.toast('놓침: ' + t.text, 'bad');
  stat('trust', -Math.max(2, t.trust + 1));
  if (t.who && t.who !== 'boss') stat('team', -2);
  if (why) msg(t.who === 'boss' || !t.who ? BOSS : PE.STAFF[t.who] ? PE.STAFF[t.who].name : BOSS, why);
  if (t.kind === 'stream') { G.flags.streamWait = false; const b = N.byId.boss; if (b) { b.data.script = false; } DR.done('stream'); }
  if (t.kind === 'greet') { const a = N.byId.client; if (a && !a.gone) { a.say('사람을 세워 두고 뭐 하는 거야. 갑니다', 3); a.data.script = false; G.flags.clientWait = false; PE.walkOut(a, () => DR.done('client')); } }
}
function afterTask(t) {
  if (t.kind === 'coffee' && t.who === 'boss' && G.day === 0) setTimeout(() => say(BOSS, '음 물 맛이네. 됐어 내일부터 잘해'), 600);
}
// 조건으로 끝나는 일들
export function checkConds() {
  for (const t of G.tasks) {
    if (t.done || t.failed) continue;
    const d = t.data;
    if (t.kind === 'unbox') { const left = W.boxes.filter((b) => d.ids.indexOf(b.id) >= 0 && b.n > 0 && !b.parcel); if (!left.length) finish(t); }
    else if (t.kind === 'showStock') { let n = 0; for (const s of W.slots) if (s.zone === 'show' && (!d.p || s.p === d.p)) n += s.n; if (n >= d.n) finish(t); }
    else if (t.kind === 'pantry') { let n = 0; for (const s of W.slots) if (s.zone === 'pan' && s.p === d.p) n += s.n; if (n >= d.n) finish(t); }
    else if (t.kind === 'supply') { let n = 0; for (const s of W.slots) if (s.zone === 'sup' && s.p === d.p) n += s.n; if (n >= d.n) finish(t); }
    else if (t.kind === 'price') { if (G.prices[d.p] === d.v) finish(t); }
    else if (t.kind === 'meeting') { let n = 0; for (const s of W.slots) if (s.zone === 'meet') n += s.n; if (n >= 4 && G.flags.tvOn) finish(t); }
    else if (t.kind === 'tripod') { if (G.flags.tripodOn) finish(t); }
    else if (t.kind === 'paper') { if (G.copier.paper >= 300) finish(t); }
  }
}
function checkDue() {
  for (const t of G.tasks) if (!t.done && !t.failed && t.due && G.t > t.due) failTask(t, t.failMsg);
}

// ---------- 말 ----------
export function say(name, text, dur) { UI.say(name, text, dur); }
function bossSay(text, dur) { const b = N.byId.boss; if (b && b.root.visible && U.dist2(b.pos.x, b.pos.z, P.x, P.z) < 120) { b.say(text, dur); UI.say(BOSS, text, dur); } else msg(BOSS, text); }
function think(text) { UI.say(ME, text, 2.8); }

// ---------- 몰래 한 짓 ----------
function zoneOf(x, z) { if (z < 0) return 'out'; if (z < 10) return 'hall'; if (x < -4) return 'boss'; if (x < 1) return 'ware'; if (x < 5) return 'meet'; return 'studio'; }
export function watched() {
  const b = N.byId.boss;
  if (b && b.root.visible && !b.data.outside && zoneOf(b.pos.x, b.pos.z) === zoneOf(P.x, P.z) && Math.hypot(b.pos.x - P.x, b.pos.z - P.z) < 8) return 'boss';
  if (WO.cctvSees(P.x, P.z)) return G.cctvLive ? 'cctv' : 'rec';
  return null;
}
// kind: 'open' 몰래 개봉, 'pocket' 레어 챙김, 'skim' 돈통, 'envelope' 봉투, 'slack' 땡땡이, 'phone' 폰
export function sneaky(kind, desc) {
  const w = watched();
  if (w === 'boss') {
    const b = N.byId.boss; if (b) { b.face(P.x, P.z); b.gesture('HitRecieve'); }
    const line = { open: '야 너 지금 그거 까냐? 그거 팔 건데?', pocket: '방금 주머니에 뭐 넣었어? 꺼내 봐', skim: '돈통에 손 왜 넣냐', envelope: '내 방에서 뭐 하냐', slack: '팔자 좋다 아주', phone: '폰 그만 봐라' }[kind] || '야 뭐 하냐';
    bossSay(line, 3.4);
    stat('trust', kind === 'slack' || kind === 'phone' ? -5 : -12, '사장님한테 걸림'); if (kind !== 'slack' && kind !== 'phone') stat('sus', 25);
    PT('event', { type: 'caught', kind: 'boss:' + kind });
    return 'boss';
  }
  if (w === 'cctv') {
    setTimeout(() => {
      msg(BOSS, { open: '방금 CCTV로 봤다. 랜덤박스 왜 뜯냐? 그거 니 거야?', pocket: '너 방금 뭐 챙겼냐? 카메라에 다 나온다', skim: '돈통에서 손 빼라. 카메라 돌아가는 거 안 보여?', slack: '일 안 하냐? 다 보인다', phone: '월급 받고 폰 보냐. 다 보인다' }[kind] || '방금 그거 뭐냐?');
    }, 1500);
    stat('trust', kind === 'slack' || kind === 'phone' ? -3 : -8); if (kind !== 'slack' && kind !== 'phone') stat('sus', 18);
    PT('event', { type: 'caught', kind: 'cctv:' + kind });
    return 'cctv';
  }
  if (w === 'rec' && kind !== 'slack' && kind !== 'phone') G.rec.push({ kind, day: G.day, desc: desc || '' });
  return null;
}
export function pocket(item) {
  G.stash.push({ name: item.name, value: item.value, co: true, icon: UI.itemIcon(item) });
  G.week.stolen += item.value;
}

// ---------- 기본 일 두 가지 (하루 내내 조금씩) ----------
// 1) 문 앞 택배 상자 뜯어서 선반 채우기  2) 데스크 계산과 출고 포장
export function baseCounts() {
  const held = P.held && P.held.box;
  const boxes = W.boxes.filter((b) => !b.parcel && !b.onPile && b.n > 0 && b !== held).length;
  const queue = (N.queue || []).filter((q) => !q.gone).length;
  const orders = (G.orders || []).filter((o) => !o.shipped && !o.packed).length;
  let empty = 0; for (const s of W.slots) if (s.zone === 'show' && s.n === 0) empty++;
  const cur = DR.curTask();
  const special = cur || (G.tasks || []).find((t) => !t.done && !t.failed) || null;
  return { boxes, queue, orders, empty, special };
}
export function baseDone(kind) {
  const b = G.today.base || (G.today.base = {}); b[kind] = (b[kind] || 0) + 1;
  if (kind === 'serve' && b[kind] % 3 === 0) stat('trust', 1, '계산 척척');
  if (kind === 'unbox') { addXp(3); if (b[kind] % 2 === 0) stat('trust', 1, '상자 정리'); }
}
const DAYK = [1.2, 1.05, 1.0, 0.95, 0.85, 0.9, 1.1];
// 모자란 물건 위주로 택배 주문이 들어온다
function pickRestock() {
  const sum = (zone, p) => { let n = 0; for (const s of W.slots) if ((zone === 'goods' ? (s.zone === 'goods' || s.zone === 'show') : s.zone === zone) && s.p === p) n += s.n; return n; };
  const r = Math.random();
  const list = r < 0.68 ? ['acryl', 'keyring', 'plush', 'rbox'] : r < 0.9 ? ['coffee', 'ramen', 'snack', 'water'] : ['a4', 'pen', 'postit', 'toner'];
  const zone = r < 0.68 ? 'goods' : r < 0.9 ? 'pan' : 'sup';
  return list.map((p) => [p, sum(zone, p) + Math.random() * 4]).sort((a, b) => a[1] - b[1])[0][0];
}
// 일이 밀리면 사장님 재촉
function nag() {
  if (G.phase !== 'work' || G.t - (G.flags.lastNag || 0) < 40) return;
  const bc = baseCounts(); const L = [];
  if (bc.boxes >= 4) L.push('문 앞에 박스 산 됐다. 안 풀고 뭐 하냐');
  if (bc.queue >= 3) L.push('데스크에 손님 줄 선 거 안 보이냐? 계산부터 해');
  if (bc.orders >= 4) L.push('출고 밀렸다. 기사님 오기 전에 포장해 놔');
  if (bc.empty >= 5) L.push('쇼룸 선반이 텅텅이다. 채워라');
  if ((W.mess || 0) >= 8) L.push('사무실 꼴이 이게 뭐냐. 당장 치워');
  if (!L.length) return;
  G.flags.lastNag = G.t;
  bossSay(U.pick(L), 3); stat('trust', -2, '일 밀림');
}
bus.on('extraOrders', (n) => { for (let i = 0; i < (n || 1); i++) newOrder(1); });

// ---------- 하루 계획 ----------
let EV = [];
const at = (t, fn) => EV.push({ t, fn, done: false });
const H = (h, m) => h * 60 + (m || 0);
const NAMES = ['김*현', '이*진', '박*우', '최*아', '정*호', '강*은', '윤*서', '장*민', '한*율', '조*희'];
function newOrder(n) {
  const items = {}; const k = n || U.ri(1, 3);
  for (let i = 0; i < k; i++) { const p = U.pick(['acryl', 'keyring', 'plush', 'rbox', 'acryl', 'keyring']); items[p] = (items[p] || 0) + U.ri(1, 2); }
  const o = { id: G.orderSeq++, who: U.pick(NAMES), items, day: G.day, packed: false, shipped: false };
  G.orders.push(o); return o;
}
function delivery(p, boxes, delay) { G.deliveries.push({ p, boxes, at: G.t + (delay || 60) }); }
function morningBoxes(list) {
  const ids = []; let k = 0;
  for (const it of list) { const b = WO.makeBox({ p: it[0], n: PRODUCTS[it[0]].perBox, x: 1.0 + (k % 3) * 0.55, z: -0.95 - Math.floor(k / 3) * 0.55, ry: U.rand(-0.3, 0.3) }); WO.boxCollider(b, true); ids.push(b.id); k++; }
  return ids;
}

export function startDay() {
  EV = []; DR.reset();
  G.phase = 'pre'; G.t = CFG.DAY_START; G.clockIn = null; G.clockOut = false; G.cctvLive = false;
  G.tasks = G.tasks.filter((t) => !t.done && !t.failed && t.carry);
  G.flags.tvOn = false; G.flags.tripodOn = false; G.flags.lunch = false;
  G.flags.ringing = null; G.flags.streamWait = false; G.flags.clientWait = false; G.flags.confessWait = false; G.flags.gossipOn = false; G.flags.remote = false; G.flags.courierOnWay = false; G.flags.popup = false; G.flags.earlyText = '';
  setRinging(false);
  const today = { sales: 0, shipped: 0, shipBad: 0, served: 0, lost: 0, tasksDone: 0, tasksFail: 0, inspected: 0, opened: 0, stolen: 0, card: 0, envelope: 0, slackMin: 0, streams: 0, mistakes: 0, angry: 0 };
  G.today = today;
  G.morning = JSON.parse(JSON.stringify(G.s));
  G.flags.bossIn = false; G.flags.nextFan = 25; G.flags.nextBox = U.rand(35, 50); G.flags.nextOrd = U.rand(40, 60); G.flags.cctvT = U.rand(40, 90); G.flags.pickups = {}; G.flags.lastNag = 0;
  G.flags.ordersOn = G.day > 0;
  // 회사가 커진 것 반영 (전날 밤 레벨업)
  const unl = [];
  if (G.lv >= 2 && !G.unlocked.meeting) { G.unlocked.meeting = true; unl.push('meeting'); }
  if (G.lv >= 3 && !G.unlocked.studio) { G.unlocked.studio = true; unl.push('studio'); }
  if (G.lv >= 4 && !G.unlocked.desk2) { G.unlocked.desk2 = true; unl.push('desk2'); }
  if (G.lv >= 5 && !G.unlocked.rack3) { G.unlocked.rack3 = true; unl.push('rack3'); }
  if (G.day === 3 && !G.unlocked.meeting) { G.unlocked.meeting = true; unl.push('meeting'); }
  for (const u of unl) WO.unlockFeature(u);
  // 동료
  for (const id of ['park', 'kim', 'chaerin', 'choi']) PE.spawnStaff(id, true);
  if (G.unlocked.desk2) PE.spawnStaff('newbie', true);
  // 항의 처리 (어제 잘못 보낸 택배)
  if (G.flags.badShipPending) { const n = G.flags.badShipPending; G.flags.badShipPending = 0; at(H(9, 20), () => { msg(BOSS, `어제 나간 택배 ${n}건 주문이랑 다르게 갔다고 항의 왔다. 송장 붙이기 전에 수량 좀 봐라`); stat('trust', -3 * n, '출고 실수'); stat('mistakes', n); }); }
  // 법카 내역 (다음 날 아침 반반 확률)
  if (G.flags.cardPending) { const v = G.flags.cardPending; G.flags.cardPending = 0; if (Math.random() < 0.55) at(H(9, 40), () => { msg(BOSS, `법카 내역에 ${U.won(v)}짜리 이상한 게 있던데. 이거 뭐냐?`, ['제가 실수로...', '모르는 일인데요'], (i) => { if (i === 0) { stat('trust', -10); stat('sus', 10); msg(BOSS, '실수? 월급에서 깐다'); G.money = Math.max(0, G.money - v); } else { stat('sus', 28, '거짓말'); msg(BOSS, '모른다고? 알았다. 나중에 보자'); } }); }); else G.flags.cardHidden = (G.flags.cardHidden || 0) + v; }
  PLAN[G.day]();
  DR.at(CFG.LUNCH, 'lunch', () => { lunch(); return 'quick'; }, { cue: 'msg', rest: 15 });
  // 새 레벨로 열린 곳 알림
  if (unl.length) at(H(9, 2), () => { const t = { meeting: '회의실 공사 끝났다. 오늘부터 써', studio: '스튜디오 열었다. 방송은 이제 거기서 한다', desk2: '오늘 신입 하나 들어온다. 도윤이. 니 옆자리다', rack3: '쇼룸 선반 하나 더 들였다. 채워 놔' }; unl.forEach((u) => msg(BOSS, t[u])); });
  for (const o of G.orders) o.shipped = o.shipped || false;
}

// 날짜별 계획: 기본 일 둘은 늘 돌고, 특수한 일은 디렉터가 하나씩 (DR.at)
const PLAN = [
  // 월: 첫 출근. 기본 일 손에 익히기
  () => {
    morningBoxes([['ramen'], ['a4'], ['acryl']]);
    at(CFG.DAY_START + 1, () => { msg(BOSS, '인턴 출근 첫날이지? 문 앞에 출퇴근 단말기 있다. 거기 찍고 들어와'); });
    at(CFG.DAY_START + 3, () => { PE.spawnStaff('boss', false); const b = N.byId.boss; b.teleport(-2.2, 3.0, 0); G.flags.bossIn = true; });
    G.flags.onClock = () => {
      const b = N.byId.boss;
      if (b) { b.goto(-1.2, 1.6, () => { b.face(P.x, P.z); b.gesture('Wave'); }); }
      say(BOSS, '왔냐? 니가 그 인턴이구나. 마진수다. 방송에서 봤지? 못 봤어? 홈쇼핑 15년 했다', 4.5);
      say(BOSS, '니 일은 딱 두 개다. 문 앞에 박스 오면 뜯어서 선반 채우는 거', 3.6);
      say(BOSS, '그리고 손님 오면 데스크에서 계산, 온라인 주문 오면 포장해서 내보내기. 이걸 하루 종일 한다', 4.6);
      say(BOSS, '중간중간 내가 따로 시키는 거 있으면 그거 하고. CCTV로 다 본다?', 3.4);
      DR.big('coffee:boss', () => addTask('coffee', '사장님 아메리카노', { who: 'boss', due: G.t + 50, hint: '탕비실 컵을 집어 커피 기계에 대고 내려요. 뛰면 흘려요', trust: 4, failMsg: '커피 하나 시켰는데 아직이냐? 첫날부터 대단하다' }), { now: true, rest: 15 });
    };
    DR.at(H(9, 55), 'price', () => { msg(BOSS, '쇼룸 키링 가격표 7천 원으로 고쳐 놔'); return addTask('price', '쇼룸 키링 가격표 7,000원으로 고치기', { data: { p: 'keyring', v: 7000 }, hint: '쇼룸 선반 앞 빨간 가격표를 눌러요', trust: 2 }); }, { cue: 'msg' });
    at(H(10, 50), () => { const b = N.byId.boss; if (!b) return; bossSay('나 방송국 미팅 간다. 딴짓하면 죽는다. 카메라 돈다?', 3.5); bossOut(); });
    at(H(11, 10), () => { const o = newOrder(1); G.flags.ordersOn = true; msg(BOSS, `온라인 주문 들어왔다. 데스크 뒤 빈 상자 들고 선반에서 담아서 데스크에 올려. 포장하면 기사님이 1시에 가져간다\n#${o.id}`); });
    DR.at(H(14, 20), 'copy', () => reqCopy('park', 20), { cue: 'msg' });
    at(H(15, 40), () => { bossIn(); bossSay('나 왔다. 별일 없었지? 있었으면 말하지 마. 기분 좋거든', 3.4); });
    at(H(16, 50), () => chaerinMeet());
    at(H(17, 40), () => bossSay('첫날 어땠냐. 힘들지? 원래 그래. 퇴근 찍고 가라', 3));
  },
  // 화: 발주, 진상 전화, 뒷담화
  () => {
    morningBoxes([['keyring'], ['water']]);
    at(CFG.DAY_START + 2, () => msg(BOSS, '오늘도 박스 풀고 손님 받고 출고 내보내라. 나 하루 종일 밖이다. CCTV는 본다'));
    G.flags.onClock = () => { for (let i = 0; i < 2; i++) newOrder(); };
    DR.at(H(9, 30), 'order', () => { msg(BOSS, '오피스몰에서 A4 두 상자, 생수 한 상자 시켜 놔'); return addTask('order', '오피스몰 주문: A4 2상자, 생수 1상자', { data: { need: { a4: 2, water: 1 } }, hint: '내 자리 컴퓨터를 눌러 오피스몰에서 주문해요', trust: 4 }); }, { cue: 'msg' });
    DR.at(H(10, 10), 'phone', () => phoneCall('client'), { cue: 'phone' });
    DR.at(H(14, 0), 'gossip', () => { gossip(); return null; }, { max: 30 });
    DR.at(H(16, 40), 'excel', () => reqExcel('choi'), { cue: 'msg' });
  },
  // 수: 검수, 방송
  () => {
    morningBoxes([['rbox'], ['rbox'], ['snack']]);
    at(CFG.DAY_START + 2, () => msg(BOSS, '새 랜덤박스 들어왔다. 오늘 3시 방송 있다. 평소처럼 일하다가 내가 부르면 와'));
    G.flags.onClock = () => { for (let i = 0; i < 2; i++) newOrder(); };
    DR.at(H(9, 30), 'inspect', () => { msg(BOSS, '창고 검수 테이블에서 랜덤박스 두 개 뜯어서 불량 봐라. 함부로 더 뜯지 말고'); return addTask('inspect', '창고 검수 테이블에서 랜덤박스 2개 검수', { need: 2, hint: '창고 선반의 랜덤박스를 집어 검수 테이블을 보고 눌러요', trust: 5 }); }, { cue: 'msg' });
    DR.at(H(13, 30), 'tripod', () => { msg('최 PD', `인턴, 세 시 방송이다. ${G.unlocked.studio ? '스튜디오' : '사장실'} 카메라 2시 50분까지 켜 놔`); bossIn(); return addTask('tripod', '방송 카메라 켜 두기', { due: H(14, 52), trust: 3, hint: G.unlocked.studio ? '스튜디오 삼각대 카메라를 눌러요' : '사장실 카메라를 눌러요', failMsg: '카메라 안 켜져 있잖아. 방송 망하면 니 탓이다' }); }, { cue: 'msg' });
    DR.at(H(14, 50), 'stream', () => { streamCall(); return null; }, { cue: 'boss', max: 45 });
    DR.at(H(16, 0), 'help', () => chaerinHelp(), { cue: 'msg' });
  },
  // 목: 거래처 미팅, 꼬마
  () => {
    morningBoxes([['coffee'], ['plush']]);
    at(CFG.DAY_START + 2, () => msg(BOSS, '11시에 거래처 오 부장 온다. 깐깐한 양반이다'));
    G.flags.onClock = () => { for (let i = 0; i < 3; i++) newOrder(); bossIn(); };
    DR.at(H(9, 15), 'meeting', () => { msg(BOSS, '회의실에 물 네 병 깔고 TV 켜 놔. 10시 50분까지 해 놔야 한다'); return addTask('meeting', '회의실 세팅: 생수 4병, TV 켜기', { due: H(10, 52), trust: 5, hint: '생수 상자나 탕비실 생수를 들고 회의 테이블 자리에 놓아요', failMsg: '회의실 꼴이 그게 뭐냐. 손님 앞에서 쪽팔리게' }); }, { cue: 'msg' });
    DR.at(H(10, 55), 'client', () => { clientVisit(); return null; }, { cue: 'door', max: 80 });
    DR.at(H(14, 20), 'kid', () => { kidChaos(); return null; }, { cue: 'door', max: 30 });
    DR.at(H(16, 0), 'coffee', () => reqCoffee('chaerin'), { cue: 'msg' });
  },
  // 금: 출고 폭주, 회식
  () => {
    morningBoxes([['acryl'], ['keyring'], ['rbox'], ['a4']]);
    at(CFG.DAY_START + 2, () => msg(BOSS, '불금이다. 오늘 출고 많다. 다 나가야 회식한다'));
    G.flags.onClock = () => { for (let i = 0; i < 4; i++) newOrder(); bossIn(); };
    DR.at(H(9, 30), 'pantry', () => { msg(BOSS, '탕비실 컵라면 채워 놔라. 김 대리가 다 먹었다'); return addTask('pantry', '탕비실 컵라면 6개 이상 채우기', { data: { p: 'ramen', n: 6 }, trust: 2, hint: '창고에 컵라면이 없으면 오피스몰에서 주문해요' }); }, { cue: 'msg' });
    DR.at(H(10, 30), 'phone', () => phoneCall(U.pick(['mom', 'spam'])), { cue: 'phone' });
    at(H(12, 30), () => { bossOut(); });
    DR.at(H(14, 0), 'excel', () => reqExcel('park'), { cue: 'msg' });
    at(H(15, 40), () => { bossIn(); });
    DR.at(H(17, 55), 'hoesik', () => { hoesik(); return null; }, { now: true });
  },
  // 토: 팝업 행사, 사장님 원격 방송, 봉투
  () => {
    morningBoxes([['acryl'], ['plush'], ['keyring']]);
    at(CFG.DAY_START + 2, () => msg(BOSS, '오늘 쇼룸 팝업 행사다. 손님 많이 온다. 진열 빵빵하게 해 놔. 나는 방송국 녹화라 하루 종일 없다. 저녁 7시에 영상통화로 방송 붙는다'));
    G.flags.onClock = () => { newOrder(); G.flags.popup = true; };
    at(H(11, 0), () => msg('김 대리', '사장실 책상 옆에 돈봉투 있는 거 봤냐 ㅋㅋ 월세래. 저렇게 두고 다니네'));
    DR.at(H(14, 0), 'phone', () => phoneCall('fan'), { cue: 'phone' });
    DR.at(H(18, 10), 'confess', () => { if (G.s.crush < 55) return false; confession(); return null; }, { max: 45 });
    DR.at(H(18, 50), 'remote', () => { remoteStream(); return null; }, { now: true, cue: 'msg', max: 40 });
  },
  // 일: 재고 실사, 평가
  () => {
    at(CFG.DAY_START + 2, () => msg(BOSS, '오늘은 3시까지만 한다. 2시 반에 재고 실사하고 그다음에 면담한다'));
    G.flags.onClock = () => { bossIn(); };
    DR.at(H(9, 40), 'recycle', () => { for (let i = 0; i < 4; i++) WO.spawnLitter(U.pick(['cup', 'paper', 'can', 'wrap', 'box']), U.rand(-6.5, 6.5), 0, U.rand(4.8, 9.4)); return addTask('recycle', '사무실 쓰레기 정리', { need: 4, trust: 3, hint: '컵은 플라스틱, 종이는 종이, 캔은 캔, 과자 봉지는 일반' }); }, { cue: 'msg' });
    DR.at(H(14, 30), 'audit', () => { audit(); return null; }, { now: true });
  },
];

// ---------- 사장님 들고 나기 ----------
function bossIn() {
  if (G.flags.bossIn) return; G.flags.bossIn = true;
  let b = N.byId.boss;
  if (!b) { b = PE.spawnStaff('boss', false); b.root.visible = false; }
  b.data.outside = false; b.root.visible = true;
  const st = W.spots.street[1]; b.teleport(st[0], st[1]);
  PE.walkIn(b, -2.2, 3.4, () => { b.goto(W.spots.bossSeat.x, W.spots.bossSeat.z, () => b.sit(W.spots.bossSeat, true)); });
}
function bossOut() {
  const b = N.byId.boss; if (!b || !G.flags.bossIn) return; G.flags.bossIn = false;
  b.standUp();
  b.goto(W.spots.doorIn.x, W.spots.doorIn.z, () => b.goto(W.spots.doorOut.x, W.spots.doorOut.z, () => { const st = W.spots.street[1]; b.goto(st[0], st[1], () => { b.root.visible = false; b.data.outside = true; }); }));
}
// 사장님이 사무실 안을 돌아다니며 참견
function bossWander() {
  const b = N.byId.boss; if (!b || !G.flags.bossIn || b.data.outside || b.data.script || b.path) return;
  const spots = [[-3.0, 3.4, '데스크 정리 좀 해라'], [4.6, 3.6, '쇼룸 비면 매출도 빈다'], [5.4, 6.8, '탕비실 꼴 좀 봐라'], [-4.0, 7.3, '다들 일하냐?'], [-1.5, 12.0, '창고 정리 상태 봐라']];
  const s = U.pick(spots);
  b.standUp();
  b.goto(s[0], s[1], () => {
    if (Math.random() < 0.6) b.say(s[2], 2.6);
    setTimeout(() => { if (!b.gone && G.flags.bossIn && !b.data.script) b.goto(W.spots.bossSeat.x, W.spots.bossSeat.z, () => b.sit(W.spots.bossSeat, true)); }, 6000);
  });
}

// ---------- 요청들 ----------
function reqCoffee(id) {
  const a = N.byId[id]; if (!a || a.data.outside || hasTask('coffee', id)) return false;
  const lines = { kim: '인턴아 아아 하나만 타 줘. 나 오늘 진짜 죽을 것 같다', park: '인턴, 커피 한 잔 줘. 설탕은 빼고', chaerin: '인턴님 혹시 탕비실 가면 커피 하나만 부탁해도 돼요?', choi: '커피 콸콸 부탁한다', newbie: '저 커피 좀 얻어 마셔도 될까요', boss: '아아 하나 타 와' };
  a.say(lines[id] || '커피 좀', 3.2); msg(PE.STAFF[id].name, lines[id] || '커피 좀');
  return addTask('coffee', PE.STAFF[id].name + ' 커피', { who: id, due: G.t + 45, trust: 1, team: 2, crush: id === 'chaerin' ? 4 : 0, failMsg: '커피는 포기했다' });
}
function reqCopy(id, n) {
  const a = N.byId[id]; if (!a || hasTask('copy')) return false;
  const line = id === 'park' ? `인턴, 회의 자료 ${n}부만 뽑아서 내 자리에 둬. 양면 말고 단면` : `이거 ${n}장 복사 좀`;
  a.say(line, 3.4); msg(PE.STAFF[id].name, line);
  return addTask('copy', `${PE.STAFF[id].name} 복사 ${n}장`, { who: id, due: G.t + 55, data: { n }, trust: 2, team: 2, hint: '복사기를 누르고, 나온 종이를 집어 그 사람 책상에 놓아요. 종이가 없으면 비품 선반의 A4를 넣어요', failMsg: '복사 하나 시켰는데 그게 그렇게 어렵냐' });
}
function reqExcel(id) {
  if (hasTask('excel')) return false;
  const rows = [['아크릴 스탠드 납품', U.ri(12, 48) * 1000], ['키링 샘플비', U.ri(3, 9) * 1000], ['인형 금형비', U.ri(120, 380) * 1000], ['택배비', U.ri(30, 90) * 100], ['촬영 소품', U.ri(15, 60) * 1000]];
  const line = id === 'park' ? '견적서 숫자 엑셀로 쳐서 보내. 틀리면 거래처랑 싸운다' : '정산 엑셀 좀 쳐 줘. 종이에 적어 놨어';
  const a = N.byId[id]; if (a) a.say(line, 3.2); msg(PE.STAFF[id] ? PE.STAFF[id].name : BOSS, line);
  return addTask('excel', '엑셀 입력 (' + (id === 'park' ? '견적서' : '정산') + ')', { who: id, due: G.t + 70, data: { title: id === 'park' ? '거래처 견적 메모' : '방송 정산 메모', rows, vals: [] }, trust: 3, team: 2, hint: '내 자리 컴퓨터의 엑셀 앱' });
}
export function submitExcel(vals) {
  const t = open('excel')[0]; if (!t) return;
  let wrong = 0; t.data.rows.forEach((r, i) => { if (String(r[1]) !== String(vals[i] || '')) wrong++; });
  t.data.vals = vals.slice();
  if (wrong === 0) { finish(t); say(ME, '오타 없이 다 쳤다. 이 맛에 엑셀 하지'); }
  else if (wrong <= 1) { finish(t); stat('mistakes', 1, '엑셀 오타'); msg(t.who ? PE.STAFF[t.who].name : BOSS, '숫자 하나 틀렸던데 내가 고쳤다. 다음엔 두 번 봐'); }
  else { failTask(t); stat('mistakes', wrong, '엑셀 오타'); msg(t.who ? PE.STAFF[t.who].name : BOSS, '이거 숫자가 다 틀렸잖아. 다시는 안 맡긴다'); }
}

// ---------- 전화 ----------
const CALLS = {
  client: { who: '거래처 (모르는 번호)', lines: '아 거기 진수네죠? 저번 아크릴 납품 언제 돼요? 저번에도 늦었잖아요. 이번에 또 늦으면 계약 다시 생각할 거예요', opts: [['죄송합니다. 바로 확인하고 연락드릴게요', () => { stat('trust', 2); msg(BOSS, '거래처 전화 잘 받았다며. 오 그래'); }], ['제가 인턴이라 잘 몰라서요...', () => { stat('trust', -2); }], ['저희 잘못 아닌 것 같은데요?', () => { stat('trust', -4); msg(BOSS, '거래처한테 말대꾸했냐? 미쳤냐?'); }]] },
  mom: { who: '사장님 어머니', lines: '진수 있어요? 걔가 전화를 안 받아. 밥은 먹고 다니나 몰라', opts: [['사장님 지금 미팅 중이세요. 전해 드릴게요', () => { stat('trust', 1); msg(BOSS, '엄마 전화 받았다며. 고맙다. 근데 내 번호 알려 주지 마'); }], ['사장님 요즘 방송만 하세요', () => { stat('team', 2, '사무실 폭소'); stat('trust', -2); }]] },
  spam: { who: '모르는 번호', lines: '고객님 안녕하세요. 이번에 저금리 대출 한도가 새로 나와서요', opts: [['바로 끊는다', () => {}], ['끝까지 들어 본다 (5분 땡땡이)', () => { G.t += 5; G.s.slack += 5; G.today.slackMin += 5; }]] },
  fan: { who: '괴짜몬 팬', lines: '거기 랜덤박스 시크릿 확률 진짜 1%예요? 저 서른 개 깠는데 하나도 안 나왔거든요?', opts: [['확률은 공정하게 나와요. 다음엔 꼭 나올 거예요', () => { stat('trust', 1); }], ['솔직히 저도 잘 몰라요', () => { stat('hype', 4, '팬 커뮤에 퍼짐'); stat('trust', -2); }]] },
};
function phoneCall(kind) {
  if (G.flags.ringing) return false;
  G.flags.ringing = kind; G.flags.ringT = 0; setRinging(true);
  UI.toast('데스크 전화가 울려요', 'task');
  return addTask('phone', '데스크 전화 받기', { due: G.t + 30, trust: 1, quiet: true, failMsg: '데스크 전화 왜 안 받냐. 거래처가 나한테 전화했다' });
}
export function answerPhone() {
  const kind = G.flags.ringing; if (!kind) return false;
  G.flags.ringing = null; setRinging(false); progress('phone');
  const c = CALLS[kind];
  UI.choice('전화: ' + c.who, c.lines, c.opts.map((o) => ({ t: o[0], fn: o[1] })));
  return true;
}

// ---------- 택배 기사 ----------
function courier(pickup) {
  const due = G.deliveries.filter((d) => d.at <= G.t + 5);
  G.deliveries = G.deliveries.filter((d) => due.indexOf(d) < 0);
  G.flags.courierOnWay = true;
  setTimeout(() => { G.flags.courierOnWay = false; }, 30000);
  const a = PE.spawnCourier(() => {
    let k = 0; const k0 = W.boxes.filter((b) => !b.parcel && !b.onPile && b.mesh.position.x > 0.6 && b.mesh.position.z > 0.3 && b.mesh.position.z < 3.2).length;
    for (const d of due) for (let i = 0; i < d.boxes; i++) { const j = (k0 + k) % 12; const b = WO.makeBox({ p: d.p, n: PRODUCTS[d.p].perBox, x: 1.0 + (j % 3) * 0.55, z: 0.75 + Math.floor(j / 3) * 0.55, ry: U.rand(-0.3, 0.3) }); WO.boxCollider(b, true); k++; }
    a.say(k ? '택배요! 문 앞에 두고 갈게요' : '출고할 거 있어요?', 3);
    if (k) sfx.thud();
    if (pickup) {
      a.goto(-5.6, 2.0, () => {
        const parcels = W.boxes.filter((b) => b.parcel && b.sealed && b.onPile);
        if (parcels.length) { a.gesture('Interact'); a.say(parcels.length + '개 가져갑니다~', 2.5); setTimeout(() => { pickupParcels(parcels); PE.walkOut(a); }, 1200); }
        else { a.say('출고할 거 없네? 갑니다', 2.5); PE.walkOut(a); }
      });
    } else setTimeout(() => { if (!a.gone) PE.walkOut(a); }, 2500);
  });
}
function pickupParcels(list) {
  let ok = 0, bad = 0;
  for (const b of list) {
    const o = G.orders.find((x) => x.id === b.order);
    if (o) { o.shipped = true; }
    if (b.correct) ok++; else bad++;
    WO.removeBox(b);
  }
  G.today.shipped += ok + bad; G.week.shipped += ok + bad; G.week.shipBad += bad; G.today.shipBad += bad;
  if (bad) G.flags.badShipPending = (G.flags.badShipPending || 0) + bad;
  for (let i = 0; i < ok + bad; i++) progress('ship');
  if (ok) stat('trust', Math.min(4, ok), '출고');
  addXp(15 * (ok + bad));
  if (ok + bad) { UI.toast(`택배 ${ok + bad}건 나갔어요`, 'good'); PT('event', { type: 'ship', n: ok + bad }); }
}

// ---------- 뒷담화 ----------
function gossip() {
  const k = N.byId.kim, c = N.byId.choi; if (!k || !c) { DR.done('gossip'); return; }
  k.data.script = c.data.script = true; k.standUp(); c.standUp();
  const sp = W.spots.pantry.chat;
  k.goto(sp[0].x, sp[0].z, () => k.faceAngle(sp[0].ry)); c.goto(sp[1].x, sp[1].z, () => c.faceAngle(sp[1].ry));
  const lines = [[k, '과장님 오늘 또 분리수거로 난리 친 거 봤냐'], [c, '그 양반 회의 자료는 맨날 단면이래. 종이 아깝게'], [k, '사장님은 방송 조회수 안 나오면 우리한테 화풀이하고'], [c, '야 인턴 듣는다']];
  lines.forEach((l, i) => setTimeout(() => l[0].say(l[1], 3.2), 2500 + i * 3500));
  G.flags.gossipOn = true;
  setTimeout(() => { G.flags.gossipOn = false; DR.done('gossip'); for (const a of [k, c]) { if (a.gone) continue; a.data.script = false; const s = PE.seatOf(a.id); if (s) a.goto(s.x, s.z, () => a.sit(s, true)); } }, 26000);
}
function gossipTalk() {
  G.flags.gossipOn = false;
  UI.choice('탕비실 뒷담화', '김 대리: 인턴아 너도 그렇지? 과장님 너무하지 않냐?', [
    { t: '맞장구친다: 아 진짜 장난 아니시던데요', fn: () => { stat('team', 6, '같은 편'); G.flags.gossipJoin = true; if (Math.random() < 0.4) setTimeout(() => { msg('박 과장', '인턴. 탕비실 목소리 다 들린다'); stat('team', -3); }, 8000); } },
    { t: '조용히 커피만 타서 나간다', fn: () => { think('여기 끼면 끝이다'); } },
    { t: '사장님께 슬쩍 이른다', bad: true, fn: () => { stat('trust', 5, '보고 잘함'); stat('team', -10, '고자질'); G.flags.snitch = true; msg(BOSS, '알려 줘서 고맙다. 니가 말한 건 비밀로 할게'); setTimeout(() => msg('김 대리', '...사장님이 우리 뒷담화한 거 어떻게 알았지?'), 20000); } },
  ]);
}

// ---------- 방송 ----------
function streamCall() {
  bossIn();
  const where = G.unlocked.studio ? W.spots.stream : W.spots.streamBossRoom;
  const b = N.byId.boss; if (!b) { DR.done('stream'); return; }
  b.data.script = true; b.standUp();
  b.goto(where.boss.x, where.boss.z, () => { b.faceAngle(where.boss.ry); });
  msg(BOSS, `인턴 당장 ${G.unlocked.studio ? '스튜디오' : '사장실'}로 와. 방송 들어간다`);
  addTask('stream', '사장님 방송 들어가기', { due: G.t + 15, trust: 4, failMsg: '방송 시작했는데 어디 갔냐? 혼자 떠들었다' });
  G.flags.streamWait = true;
}
export function streamTalk(startReveal) {
  if (!G.flags.streamWait) return false;
  G.flags.streamWait = false; progress('stream');
  const b = N.byId.boss;
  UI.streamUI(true);
  let viewers = 300 + Math.round(G.s.hype * 20);
  UI.streamViewers(viewers);
  const chatT = setInterval(() => { viewers += U.ri(-5, 25); UI.streamViewers(viewers); UI.streamChat(U.pick(VIEWERS), U.pick(CHAT_IDLE)); }, 1300);
  const lines = ['자 여러분 마사장TV입니다! 오늘 귀한 손님 모셨어요. 우리 인턴!', '인턴 인사해. 카메라 보고. 웃어 웃어', '오늘 랜덤박스 새 로트 들어왔거든요? 인턴이 까 봐!'];
  lines.forEach((l, i) => setTimeout(() => { say(BOSS, l, 3.2); if (b) b.gesture(i === 2 ? 'Wave' : 'Interact'); }, i * 3400));
  setTimeout(() => {
    startReveal('stream', (items) => {
      clearInterval(chatT);
      const best = items.reduce((m, it) => Math.max(m, it.rar === 'S' ? 2 : it.rar === 'R' ? 1 : 0), 0);
      G.week.streams++; G.today.streams++;
      if (best === 2) { stat('hype', 25, '시크릿 생방 뽑기'); stat('trust', 6); say(BOSS, '시크릿!!! 우리 인턴 금손이다 금손! 여러분 이거 클립 따세요!', 4); PT('event', { type: 'stream', best: 'secret' }); }
      else if (best === 1) { stat('hype', 12, '홀로 레어'); stat('trust', 3); say(BOSS, '홀로 떴다! 나쁘지 않아 나쁘지 않아', 3); }
      else { stat('hype', 4); say(BOSS, '...일반만 다섯 개 나왔네. 인턴 손이 왜 이래. 아 이것도 방송이다 웃어', 4); }
      setTimeout(() => {
        const last = [
          { t: '"구독 좋아요 누르시면 사장님이 다음엔 100개 깝니다"', fn: () => { stat('hype', 8, '드립 성공'); say(BOSS, '야 내가 언제! ...아 좋아요 많이 눌러 주세요', 3); DR.done(); } },
          { t: '"저 아직 수습이라 말 아낄게요"', fn: () => { stat('hype', 2); DR.done(); } },
          { t: '"사장님 이 박스 원가 4천 원이에요"', bad: true, fn: () => { stat('hype', 14, '폭로 드립'); stat('trust', -8, '원가 폭로'); say(BOSS, '야!!! 방송 꺼! 꺼!', 2.5); DR.done(); } },
        ];
        if (G.flags.bossSecret) last.push({ t: '"사장님 홈쇼핑 때 생방에서 계란 터뜨리고 우셨다면서요?"', bad: true, fn: () => { stat('hype', 18, '흑역사 폭로'); stat('trust', -6); say(BOSS, '그걸 누가... 아 그 누나!!!', 3); G.flags.bossSecret = false; DR.done(); } });
        UI.choice('방송 끝나기 직전', '사장님: 인턴, 마지막으로 시청자분들한테 한마디 해', last);
        UI.streamUI(false);
        if (b) { b.data.script = false; }
        if (b && b.root.visible && !b.data.outside) bossOut2After();
      }, 3500);
    });
  }, 10500);
  return true;
}
function bossOut2After() {
  // 방송 끝나고 사장님 화장실 간 사이: 테이블 위 시크릿 포토카드
  if (Math.random() < 0.55) setTimeout(() => {
    UI.choice('사장님 화장실 감', '방송 테이블에 사장님이 예전에 뽑은 시크릿 포토카드가 그냥 굴러다닌다. 중고장터에 올리면 18만 원은 받는다.', [
      { t: '그냥 둔다', fn: () => { G.flags.leftCard = true; } },
      { t: '주머니에 넣는다', bad: true, fn: () => { const w = sneaky('pocket', '방송 테이블 카드'); if (w !== 'boss') { pocket({ name: '사장님 시크릿 포토카드', value: 180000, mon: 28, kind: 'card', rar: 'S', defect: '' }); G.flags.tookCard = true; think('없어진 거 모르겠지. 모를 거야'); } } },
    ]);
  }, 2500);
}
function remoteStream() {
  msg(BOSS, '7시에 영상통화로 방송 붙인다! 랜덤박스 하나 들고 있어라. 아무 데서나 받아도 돼', ['네 대기할게요'], () => {});
  G.flags.remote = true;
  at(H(19, 0), () => {
    if (!G.flags.remote) { DR.done(); return; } G.flags.remote = false;
    UI.choice('사장님 영상통화', '사장님: 여러분 우리 인턴 연결됐어요! 인턴, 그거 까 봐!', [
      { t: '랜덤박스 깐다 (회사 재고)', fn: () => { G.flags.streamWait = true; streamTalkRemote(); } },
      { t: '"지금 퇴근했는데요"', fn: () => { stat('trust', -4); stat('hype', 6, '칼퇴 인턴 밈'); DR.done(); } },
    ]);
  });
}
function streamTalkRemote() { bus.emit('remoteStream'); }
export const VIEWERS = ['괴짜몬덕후', '랜박중독', '월급루팡', '마사장팬', '지나가던고양이', '시크릿언제나와', '현질요정', '퇴근하고싶다', '사장님힘내', '굿즈부자'];
export const CHAT_IDLE = ['인턴 얼굴 공개 ㄱㄱ', '사장님 오늘 머리 왜 그럼', '시크릿 가즈아', '빨리 까요', '인턴 긴장한 거 봐 ㅋㅋ', '조작 아님?', '또 일반 나올 듯', '사장님 목소리 쉬었다', '배경 바뀌었네', '인턴 월급 얼마예요'];
export const CHAT_N = ['일반 ㅋㅋㅋ', '역시 마사장 손', '아 또 일반', '이게 랜박이지', '노잼'];
export const CHAT_R = ['홀로 떴다!!', '오 반짝이 미쳤다', '인턴 손 괜찮은데?', '홀로 ㄷㄷ'];
export const CHAT_S = ['시크릿!!!!!!!', '와 미친 실화냐', '클립 따라 빨리', '인턴 금손 인정', '사장님 운다 ㅋㅋㅋ'];

// ---------- 채린 ----------
function chaerinMeet() {
  const c = N.byId.chaerin; if (!c || c.data.outside) return;
  c.say('아 새로 온 인턴님이죠? 디자인 하는 오채린이에요. 모르는 거 있으면 물어봐요', 4);
  G.flags.metChaerin = true; stat('crush', 3);
}
function chaerinHelp() {
  const c = N.byId.chaerin; if (!c || c.data.outside) return false;
  const b = WO.makeBox({ p: 'acryl', n: 4, x: 0.2, z: 12.2, y: 0.78 }); b.special = 'sample';
  c.say('인턴님 창고 검수 테이블에 샘플 상자 하나 있는데 제 자리로 좀 갖다 줄 수 있어요?', 4);
  msg('오채린', '창고 검수 테이블에 아크릴 샘플 상자 있어요. 제 책상에 놔 주시면 커피 살게요');
  return addTask('help', '채린 샘플 상자 책상으로 옮기기', { who: 'chaerin', due: G.t + 60, trust: 1, team: 2, crush: 8, data: { box: b.id } });
}
function hoesik() {
  UI.choice('금요일 회식', '사장님: 오늘 고생했다! 삼겹살 간다. 인턴도 와', [
    { t: '간다. 채린 선배 옆자리로', sub: '썸 +', fn: () => { stat('crush', 10, '옆자리'); stat('team', 4); G.flags.hoesik = 'chaerin'; endEarly('회식 자리에서 채린 선배가 고기를 계속 내 앞에 놔 줬다. 사장님은 노래방 가자고 했고, 다들 못 들은 척했다.'); } },
    { t: '간다. 사장님 옆에서 잔 채우기', sub: '신뢰 +', fn: () => { stat('trust', 6); stat('team', 2); G.flags.hoesik = 'boss'; endEarly('사장님 옆에서 소주를 따랐다. 홈쇼핑 시절 얘기를 세 번 들었다. 세 번째엔 나도 따라 할 수 있었다.'); } },
    { t: '"저 약속이 있어서요"', fn: () => { stat('team', -4, '회식 빠짐'); G.flags.hoesik = 'skip'; think('회식 빠졌다. 이제 사무실엔 나 혼자 남았다'); } },
  ]);
}
function endEarly(text) { G.flags.earlyText = text; bus.emit('endDay', 'hoesik'); }
function confession() {
  const c = N.byId.chaerin; if (!c) return;
  c.data.script = true; c.standUp();
  c.goto(0.8, 1.3, () => { c.faceAngle(0); c.say('인턴님 잠깐 얘기 좀 해요', 3); });
  msg('오채린', '퇴근하기 전에 입구 쪽으로 잠깐 올래요?');
  G.flags.confessWait = true;
}
function confessTalk() {
  G.flags.confessWait = false; DR.done('confess');
  UI.choice('오채린', '"일주일밖에 안 됐는데 인턴님 오면 괜히 기분이 좋아요. 다음 주에도 계속 와요?"', [
    { t: '"선배 보러라도 올게요"', fn: () => { stat('crush', 25, '고백 받음'); G.flags.couple = true; PT('event', { type: 'romance' }); } },
    { t: '"정규직 되면 올게요"', fn: () => { stat('crush', 8); } },
    { t: '"저 그냥 일하러 온 건데요"', bad: true, fn: () => { stat('crush', -30); stat('team', -3); } },
  ]);
}

// ---------- 거래처 ----------
function clientVisit() {
  const a = PE.spawnVisitor('client', 'boss', '오 부장', { Suit: '#39424e', Tie: '#a61e4d', Hair: '#777777' });
  a.data.script = true;
  PE.walkIn(a, -2.0, 1.4, () => { a.faceAngle(0); a.say('진수네 스튜디오 맞죠? 마 대표 뵈러 왔는데', 3.4); G.flags.clientWait = true; addTask('greet', '오 부장 회의실로 안내', { due: G.t + 15, trust: 3, failMsg: '손님을 데스크에 세워 두면 어떡하냐' }); });
}
function clientTalk() {
  G.flags.clientWait = false; progress('greet');
  const a = N.byId.client; const b = N.byId.boss;
  say('오 부장', '회의실이 어디예요? 앞장서요', 2.4);
  const seats = W.meetSeats;
  a.goto(seats[2].x, seats[2].z, () => {
    a.sit(seats[2], false);
    let w = 0; for (const s of W.slots) if (s.zone === 'meet') w += s.n;
    if (w < 4 || !G.flags.tvOn) { a.say('물도 없네? 요즘 회사는 손님한테 물도 안 주나', 3.4); stat('trust', -4, '회의실 세팅 미흡'); }
    else { a.say('오 준비 잘 돼 있네', 2.6); stat('trust', 3); }
    addTask('coffee', '회의실 커피 2잔', { who: 'client', need: 2, due: G.t + 25, trust: 3, failMsg: '손님 커피는? 내가 타 왔다' });
  });
  if (b) { b.data.script = true; b.standUp(); b.goto(seats[0].x, seats[0].z, () => b.sit(seats[0], false)); }
  at(G.t + 40, () => {
    a.standUp(); if (b) { b.standUp(); b.data.script = false; b.goto(W.spots.bossSeat.x, W.spots.bossSeat.z, () => b.sit(W.spots.bossSeat, true)); }
    for (const s of W.slots) if (s.zone === 'meet' && s.n) { WO.spawnLitter('cup', s.origin.x, 0.77, s.origin.z); }
    for (const s of W.slots) if (s.zone === 'meet') WO.slotSet(s, null, 0);
    addTask('recycle', '회의실 뒷정리 (컵, 병)', { need: 3, trust: 2 });
    a.goto(-2.0, 1.4, () => {
      a.faceAngle(0); a.say('인턴님, 대표한테 잘 좀 말해 줘요', 2.6);
      G.flags.clientHaggle = true;
      setTimeout(() => {
        UI.choice('진상 거래처', '오 부장: 단가 20프로만 빼 주면 다음 달 물량 두 배로 할게요. 인턴님이 그렇게 하기로 했다고 대표한테 전해 줘요. 내가 인턴님 칭찬 많이 할게', [
          { t: '"제가 정할 수 있는 게 아니에요"', fn: () => { stat('trust', 3, '선 지킴'); a.say('융통성 없네...', 2.4); } },
          { t: '"네 그렇게 전할게요"', bad: true, fn: () => { stat('trust', -9, '마음대로 약속'); msg(BOSS, '니가 무슨 권한으로 20프로를 빼 준다 그래? 오 부장이 니가 약속했다던데'); } },
          { t: '"대표님께 바로 전화 연결해 드릴게요"', fn: () => { stat('trust', 5, '센스'); msg(BOSS, '오 부장 전화 잘 넘겼다. 그 양반 원래 저래'); } },
        ]);
        a.data.script = false; PE.walkOut(a, () => DR.done('client'));
      }, 2200);
    });
  });
}

// ---------- 꼬마 ----------
function kidChaos() {
  const mom = PE.spawnFan({ model: 'dress', name: '손님', want: 1, patience: 120 });
  const kid = new PE.Agent(U.uid('kid'), 'hoodie', { kind: 'fan', name: '꼬마', colors: 'random', x: W.spots.street[0][0], z: -2.6, speed: 2.2 });
  kid.root.scale.setScalar(0.62);
  kid.headPos = function (out) { return out.set(this.pos.x, 1.3, this.pos.z); };
  kid.goto(0, -1.2, () => kid.goto(0, 1.0, () => {
    const shelves = W.slots.filter((s) => s.zone === 'show');
    let n = 0;
    const run = () => {
      if (kid.gone || n >= 4) { kid.say('엄마 나 이거 사 줘!!!', 2.5); kid.goto(-2.6, 1.0, () => {}); return; }
      const s = U.pick(shelves); const st = s.origin.clone().addScaledVector(s.fwd, s.d / 2 + 0.5);
      kid.goto(st.x, st.z, () => {
        kid.gesture('Punch_Right'); n++;
        if (s.n > 0) { const k = Math.min(s.n, U.ri(2, 4)); WO.slotSet(s, s.p, s.n - k); for (let i = 0; i < k; i++) bus.emit('dropItem', s.p, st.x + U.rand(-0.5, 0.5), st.z + U.rand(-0.4, 0.4)); sfx.thud(); }
        kid.say(U.pick(['우와아아', '이거 봐!', '빵!']), 1.4);
        setTimeout(run, 900);
      }, { run: true });
    };
    kid.run = true; run();
  }), { run: true });
  setTimeout(() => {
    mom.say('애가 그럴 수도 있죠 뭐', 3);
    UI.choice('꼬마가 쇼룸을 뒤집었다', '바닥에 굿즈가 굴러다닌다. 엄마는 폰만 보고 있다.', [
      { t: '"괜찮아요. 제가 치울게요"', fn: () => { stat('team', 1); addTask('reshelf', '바닥 굿즈 주워서 다시 진열', { need: 4, trust: 2 }); } },
      { t: '"떨어져서 흠집 난 건 사 주셔야 해요"', fn: () => { stat('trust', 3, '손실 막음'); G.today.sales += 12000; G.week.sales += 12000; mom.say('아니 무슨... 알았어요 하나 살게요', 3); addTask('reshelf', '바닥 굿즈 주워서 다시 진열', { need: 4, trust: 2 }); } },
    ]);
    setTimeout(() => { if (!kid.gone) { PE.walkOut(kid); } if (!mom.gone) PE.fanLeave(mom, false); DR.done('kid'); }, 6000);
  }, 16000);
}

// ---------- 재고 실사, 평가 ----------
function audit() {
  const b = N.byId.boss; if (b) { b.data.script = true; b.standUp(); b.goto(-1.2, 12.2, () => b.faceAngle(Math.PI)); }
  say(BOSS, '자 재고 실사한다. 창고 숫자랑 장부 맞춰 볼게', 3);
  setTimeout(() => {
    let sus = 0; const notes = [];
    if (G.week.opened > 0) { sus += G.week.opened * 8; notes.push(`랜덤박스가 장부보다 ${G.week.opened}개 비어`); }
    if (G.week.envelope > 0) { sus += 30; notes.push('사장실 봉투 돈이 안 맞아'); }
    if (G.flags.cardHidden) { sus += 25; notes.push('법카 내역에 이상한 게 있어'); }
    if (G.flags.tookCard) { sus += 20; notes.push('내 시크릿 포토카드 어디 갔냐'); }
    if (G.week.stolen > 100000 && Math.random() < 0.5) { sus += 15; notes.push('중고장터에 우리 시크릿이 자꾸 올라오던데'); }
    if (notes.length) { say(BOSS, notes.join('. ') + '. 할 말 있냐?', 5); stat('sus', sus, '재고 실사'); }
    else { say(BOSS, '숫자 딱 맞네. 인턴 들어오고 처음이다 이런 거', 3.5); stat('trust', 5, '재고 정확'); }
    setTimeout(() => { if (b) b.data.script = false; bus.emit('endDay', 'audit'); }, 6000);
  }, 3500);
}

// ---------- 매 프레임 ----------
let minuteAcc = 0;
export function tick(dt, scale) {
  if (G.phase === 'end') return;
  DR.update(dt);
  minuteAcc += dt * scale / CFG.SEC_PER_MIN;
  while (minuteAcc >= 1) { minuteAcc -= 1; G.t += 1; onMinute(); }
  // 전화벨 시간
  if (G.flags.ringing) { G.flags.ringT += dt; }
  // CCTV
  if (!G.flags.bossIn && G.phase === 'work') {
    G.flags.cctvT -= dt;
    if (G.flags.cctvT <= 0) {
      G.cctvLive = !G.cctvLive;
      G.flags.cctvT = G.cctvLive ? U.rand(18, 32) : U.rand(G.s.sus > 40 ? 30 : 55, G.s.sus > 40 ? 70 : 120);
      if (W.cctv) W.cctv.live = G.cctvLive;
    }
  } else if (G.cctvLive) { G.cctvLive = false; if (W.cctv) W.cctv.live = false; }
  // 대화 거리 사건
  if (G.flags.gossipOn && Math.hypot(P.x - 4.8, P.z - 6.4) < 2.2) gossipTalk();
}
function onMinute() {
  const t = G.t;
  for (const e of EV) if (!e.done && t >= e.t) { e.done = true; try { e.fn(); } catch (err) { console.error(err); } }
  if (G.phase === 'pre' && t >= CFG.WORK_START) G.phase = 'work';
  checkDue(); checkConds();
  const endT = G.day === 6 ? CFG.SUN_END : CFG.WORK_END;
  DR.minute();
  if (G.phase === 'work') {
    // 기본 일 1: 문 앞 택배 상자가 조금씩 계속 들어옴
    G.flags.nextBox -= 1;
    if (G.flags.nextBox <= 0 && t < endT - 30) {
      G.flags.nextBox = U.rand(32, 50) * DAYK[G.day];
      const n = Math.random() < 0.35 + G.day * 0.04 ? 2 : 1;
      for (let i = 0; i < n; i++) G.deliveries.push({ p: pickRestock(), boxes: 1, at: t });
    }
    // 기본 일 2: 쇼룸 손님과 온라인 주문
    G.flags.nextFan -= 1;
    const inside = N.list.filter((a) => a.kind === 'fan' && !a.gone && !a.data.weird).length;
    const busyT = (t >= 720 && t < 840) || (t >= 1020 && t < 1080);
    const rate = [12, 10, 10, 9, 9, 4.5, 12][G.day] * (busyT ? 0.75 : 1) * (DR.busy() ? 1.5 : 1);
    if (G.flags.nextFan <= 0 && t < endT - 15 && inside < (G.flags.popup ? 7 : 4)) { G.flags.nextFan = rate * U.rand(0.7, 1.3); const f = PE.spawnFan(Math.random() < 0.12 ? { type: 'haggle' } : null); if (f.data.type === 'haggle') f.name = '손님'; }
    G.flags.nextOrd -= 1;
    if (G.flags.ordersOn && G.flags.nextOrd <= 0 && t < endT - 60) { G.flags.nextOrd = U.rand(40, 65) * DAYK[G.day]; const o = newOrder(); UI.toast('출고 주문 #' + o.id + ' 들어왔어요', 'task'); }
    // 택배 기사
    for (const pt of [780, 1020]) if (t === pt && !G.flags.pickups[pt]) { G.flags.pickups[pt] = 1; courier(true); }
    if (G.deliveries.some((d) => d.at <= t) && !G.flags.courierOnWay && t % 10 === 0) { courier(false); }
    // 일이 밀리면 재촉
    if (t % 10 === 0) nag();
    // 특수한 일이 한동안 없으면 작은 심부름 하나
    if (DR.idleFor() >= 70 && !DR.queueLen() && t > H(10, 0) && t < endT - 50) {
      const who = U.pick(['park', 'kim', 'chaerin', 'choi'].concat(G.unlocked.desk2 ? ['newbie'] : [])); const r = Math.random();
      if (r < 0.4) DR.big('coffee', () => reqCoffee(who), { cue: 'msg' });
      else if (r < 0.7) DR.big('copy', () => reqCopy(who, U.ri(10, 30)), { cue: 'msg' });
      else DR.big('recycle', () => { for (let i = 0; i < 2; i++) WO.spawnLitter(U.pick(['cup', 'paper', 'can', 'wrap']), U.rand(-6.5, 6.5), 0, U.rand(4.8, 9.4)); return hasTask('recycle') ? false : addTask('recycle', '사무실 쓰레기 치우기', { need: 2, trust: 1, hint: '컵은 플라스틱, 종이는 종이, 캔은 캔, 과자 봉지는 일반' }); }, { cue: 'msg' });
    }
    // 사장님 참견
    if (G.flags.bossIn && t % 25 === 0 && Math.random() < 0.6 && !DR.busy()) bossWander();
    // 점심 끝나면 동료 복귀
    if (t === CFG.LUNCH + 60) for (const id of ['park', 'kim', 'chaerin', 'choi', 'newbie']) { const a = N.byId[id]; if (a && a.data.outside) PE.bringStaffBack(id); }
    // 퇴근 시간
    if (t === endT) {
      G.phase = 'late';
      msg(BOSS, G.day === 6 ? '오늘은 여기까지. 면담하자' : '퇴근 시간이다. 칼퇴할 사람은 퇴근 찍고 가라');
      for (const id of ['park', 'kim', 'choi', 'newbie']) if (N.byId[id] && !N.byId[id].data.script) PE.sendStaffOut(id);
      if (!(G.day === 5 && G.flags.confessWait)) { if (N.byId.chaerin && !N.byId.chaerin.data.script) PE.sendStaffOut('chaerin'); }
      if (G.flags.bossIn && G.day !== 6) bossOut();
    }
  }
  if (G.phase === 'late' && t >= CFG.HARD_END) { msg('경비 시스템', '20시가 되어 사무실이 잠겨요'); if (!G.clockOut) { stat('trust', -2, '퇴근 체크 안 함'); } bus.emit('endDay', 'late'); }
  // 땡땡이 시간 누적은 main.js에서
}
function lunch() {
  G.flags.lunch = true;
  msg('김 대리', '점심 뭐 먹냐?', ['채린 선배랑 김밥', '팀 점심 따라간다', '혼자 탕비실 컵라면'], (i) => {
    if (i === 0) { stat('crush', 6, '둘이 점심'); stat('team', 1); bus.emit('skipTo', CFG.LUNCH + 55, '채린 선배가 김밥 꼬다리를 나한테 줬다. 이게 무슨 뜻인지 하루 종일 생각했다.'); }
    else if (i === 1) { stat('team', 4, '팀 점심'); bus.emit('skipTo', CFG.LUNCH + 55, '박 과장이 돈가스를 쐈다. 대신 분리수거 얘기를 사십 분 들었다.'); }
    else { think('다들 나갔다. 사무실에 나 혼자다'); for (const id of ['park', 'kim', 'chaerin', 'choi', 'newbie']) if (N.byId[id] && !N.byId[id].data.script) PE.sendStaffOut(id); }
  });
}

// ---------- 플레이어가 사람한테 말 걸 때 ----------
export function talk(a) {
  if (!a) return;
  if (a.data.weird) { bus.emit('weirdTalk', a); return; }
  if (G.flags.armWait && a.id === 'boss') { bus.emit('armTalk'); return; }
  if (a.kind === 'guard') { a.say(U.pick(['조용히 좀 합시다', '학생 일이나 해요', '나 여기 계속 있을 거요']), 2.4, true); return; }
  if (a.id === 'client' && G.flags.clientWait) return clientTalk();
  if (G.flags.streamWait && a.id === 'boss') return bus.emit('streamStart');
  if (a.id === 'chaerin' && G.flags.confessWait) return confessTalk();
  if ((a.id === 'kim' || a.id === 'choi') && G.flags.gossipOn) return gossipTalk();
  if (a.kind === 'courier') { a.say('서명은 사진으로 대신했어요~', 2); return; }
  if (a.kind === 'fan') { a.say(a.state === 'atCounter' ? '계산 안 해 줘요?' : U.pick(['구경만 할게요', '이거 실물 더 예쁘네요', '랜덤박스 시크릿 나온 적 있어요?']), 2.4); return; }
  const L = {
    boss: G.s.trust > 70 ? ['요즘 잘하더라. 방송 출연 생각 있냐?', '니가 있으니까 내가 방송에 집중이 된다'] : G.s.trust < 35 ? ['할 말 있으면 일로 보여 줘라', '나 지금 바쁘다'] : ['뭐. 할 일 없냐?', '인턴, 커피는 아직이지?', '구독 눌렀냐? 내 방송'],
    park: ['분리수거는 습관이야. 몸에 배야 돼', '복사기 종이 다 쓰면 채워 놔', '인턴 때 나는 더 했어'],
    kim: ['야 인턴, 몰래 알려 주는 건데 창고 소파 CCTV 안 보인다', '나 지금 일하는 척 중이다 말 걸지 마', '사장님 방송 조회수 떨어지면 다 우리 탓이다'],
    chaerin: G.s.crush > 40 ? ['인턴님 오늘 셔츠 잘 어울려요', '이따 탕비실에서 쉬어요 같이'] : ['네? 아 무슨 일이에요?', '시안 수정만 여섯 번째예요 하하'],
    choi: ['방송 각 나오는 얘기 있으면 가져와', '사장님 리액션 좀 받아 줘라. 니가 웃어야 시청자가 웃어'],
    newbie: ['선배님 이건 어디 둬요?', '인턴이랑 신입이랑 뭐가 달라요?'],
  }[a.id];
  if (L) { a.say(U.pick(L), 3); if (!a.sitting) a.face(P.x, P.z); }
}

// 동료에게 물건 건네기: 커피, 복사물
export function give(a, what) {
  if (what === 'coffee') {
    const tk = open('coffee', a.id)[0];
    if (tk) { progress('coffee', a.id); a.say(a.id === 'boss' ? '어 그래' : a.id === 'chaerin' ? '고마워요! 진짜 살 것 같다' : '오 고맙다', 2.4); return true; }
    if (a.kind === 'staff' || a.id === 'client') { a.say('안 시켰는데... 고마워', 2.2); stat('team', 1); if (a.id === 'chaerin') stat('crush', 2); return true; }
    return false;
  }
  if (what === 'copies') {
    const tk = open('copy', a.id)[0];
    if (tk) { progress('copy', a.id); a.say('어 거기 둬', 2); return true; }
    a.say('이거 내 거 아닌데?', 2); return false;
  }
  return false;
}
export function deskDelivery(owner, what) {
  if (what === 'copies') { const tk = open('copy', owner)[0]; if (tk) { progress('copy', owner); return true; } }
  if (what === 'sample') { const tk = open('help', owner)[0]; if (tk) { progress('help', owner); const c = N.byId.chaerin; if (c) c.say('와 고마워요! 커피는 내일 살게요 진짜로', 3); return true; } }
  return false;
}

// ---------- 하루 끝 ----------
const ENDINGS = {
  caught: { t: '횡령 들킴', bad: true, x: '일요일 오후, 사장님이 노트북을 돌려 보여 줬다. 중고장터 캡처, 법카 내역, 그리고 창고 앞을 서성이는 내 얼굴까지 있었다. "방송 15년 하면서 별사람 다 봤는데 너 같은 애는 처음이다." 수료증 대신 내용증명이 집으로 왔다.' },
  fired: { t: '잘림', bad: true, x: '사장님이 "우리랑은 결이 안 맞는 것 같다"고 했다. 사실 나도 그렇게 생각하고 있었다. 사원증을 반납하고 나오는데 김 대리가 몰래 컵라면 두 개를 쥐여 줬다.' },
  myshop: { t: '내 굿즈 회사 차리기', x: '중고장터로 모은 돈에 동료들이 붙었다. 길 건너 2층에 작은 사무실을 얻었다. 사장님은 방송에서 나를 배신자라고 30분 동안 떠들었고, 그 영상이 채널 역대 조회수를 찍었다.' },
  manager: { t: '팀장 승진', x: '인턴이 일주일 만에 팀장이 되는 회사가 어디 있냐고? 여기 있다. 사장님이 명함을 새로 파 줬는데 직함에 오타가 나 있었다.' },
  streamer: { t: '방송 고정 출연', x: '"인턴이 까 봐" 클립이 터졌다. 사장님은 다음 주부터 나를 공동 진행자로 쓰겠다고 했다. 출연료는 협의 중이라는데, 그 말을 벌써 세 번째 듣고 있다.' },
  romance: { t: '사내 연애', x: '토요일 밤, 채린 선배랑 같이 퇴근했다. 월요일부터 사장님이 우리 둘을 같은 프로젝트에 넣었다. 아는 건지 모르는 건지 아직도 모르겠다.' },
  hired: { t: '정규직 전환', x: '사장님이 근로계약서를 내밀었다. 연봉 칸은 사장님 엄지손가락에 가려 있었다. 그래도 서명했다. 월요일부터 진짜 막내가 된다.' },
  rupang: { t: '월급 루팡', x: '일주일 동안 창고 소파에서 보낸 시간을 합치면 반나절이 넘는다. 아무도 몰랐다. 사장님은 조용히 일하는 스타일이 마음에 든다며 인턴을 한 달 더 하자고 했다.' },
  extend: { t: '인턴 연장', x: '"한 달만 더 보자." 사장님 말에 고개를 끄덕였다. 다음 달에도 똑같은 말을 들을 것 같은 예감이 든다.' },
  legend: { t: '전설의 난동 인턴', x: '인턴이 의자를 던지는 영상이 사장님 채널 역대 조회수를 갈아 치웠다. 댓글창은 "이 회사 인턴 뭐냐"로 도배됐다. 사장님은 내 얼굴로 썸네일을 만들고 키링까지 찍었다. 수습 평가서 대신 출연 계약서가 날아왔다.' },
  assault: { t: '폭행으로 잘림', bad: true, x: '사장님이 진단서 두 장이랑 CCTV 캡처를 책상에 올려놨다. "인턴아. 나도 방송은 좋은데 이건 아니다." 사원증을 반납하고 나오는데 경비 아저씨가 건물 밖까지 따라 나왔다.' },
  frenemy: { t: '김 대리와 앙숙에서 절친', x: '일주일 내내 서로 종이 뭉치를 던졌다. 일요일 밤 치킨집에서 김 대리가 맥주를 따르며 말했다. "너 들어오고 회사 다닐 맛 난다." 다음 주부터 둘이 같이 사장님 의자에 뽁뽁이를 깔 계획이다.' },
  evicted: { t: '사장님과 같이 쫓겨남', bad: true, x: '본사에서 라이선스를 끊는다는 메일이 왔고, 같은 날 건물주가 민원 서류를 들고 올라왔다. 해 질 무렵 사장님이랑 나는 굿즈 상자를 끌어안고 길가 연석에 나란히 앉아 있었다. 사장님이 폰을 켜더니 말했다. "인턴아 이것도 찍자. 이게 진짜 방송이다."' },
};
export function computeEnding(final) {
  const s = G.s;
  const riot = s.riot || 0;
  if (s.sus >= 100 || (final && s.sus >= 55 && G.week.stolen + G.week.envelope + (G.flags.cardHidden || 0) >= 80000)) return 'caught';
  if (riot >= 100) return 'assault';
  if (s.trust <= 8) return 'fired';
  if (!final) return null;
  if ((G.flags.hqTotal || 0) >= 2 && (G.flags.bossPushed || 0) >= 2 && s.hype >= 40) return 'evicted';
  if (riot >= 40 && s.hype >= 55) return 'legend';
  if (riot >= 60) return 'assault';
  if (G.flags.frenemy && s.team >= 35 && s.trust >= 20) return 'frenemy';
  if (s.trust < 28) return 'fired';
  if (G.money >= 900000 && s.team >= 55 && s.sus < 50) return 'myshop';
  if (s.trust >= 85 && G.lv >= 4 && G.week.mistakes <= 8) return 'manager';
  if (s.hype >= 60 && s.trust >= 45) return 'streamer';
  if (G.flags.couple && s.crush >= 70) return 'romance';
  if (s.trust >= 60) return 'hired';
  if (s.slack >= 100 && s.trust >= 40 && s.sus < 40) return 'rupang';
  return 'extend';
}
export function endingInfo(id) { return ENDINGS[id]; }
export function bossComment() {
  const d = G.s.trust - (G.morning ? G.morning.trust : G.s.trust);
  if ((G.today.riot || 0) >= 12) return G.s.hype >= 40 ? '오늘 사무실이 격투장이더라. 솔직히 영상은 잘 나왔다.' : '오늘 사무실이 격투장이었다며? 내일은 일만 해라.';
  if (G.today.mistakes >= 4) return '오늘 실수 몇 개 했는지 세어 봤냐? 난 셌다.';
  if (d >= 10) return '오늘 좀 하더라? 내일도 이렇게만 해라.';
  if (d >= 3) return '그럭저럭. 인턴치고는 나쁘지 않다.';
  if (d <= -10) return '오늘 너 때문에 머리 아팠다. 내일은 좀 다르겠지?';
  if (d < 0) return '할 말은 많은데 참는다. 내일 보자.';
  return '오늘 뭐 했는지 기억도 안 난다. 그게 칭찬은 아니다.';
}
// 녹화된 장면 다시 보기 (밤에 30%)
export function nightReview() {
  const out = [];
  G.flags.riotSeen = G.flags.riotSeen || [];
  for (const r of G.rec.splice(0)) {
    if (r.kind === 'riot') { if (Math.random() < 0.7) G.flags.riotSeen.push(r.desc); continue; }
    if (Math.random() < 0.3) { stat('sus', 15); out.push(r.kind); }
  }
  if (out.length) msg(BOSS, '어제 CCTV 돌려 봤는데. 너 그때 뭐 했냐? 할 말 생각해 와라');
  G.flags.hqTotal = (G.flags.hqTotal || 0) + (G.flags.hqCalls || 0);
  return out.length + G.flags.riotSeen.length;
}
export function evs() { return EV; }
