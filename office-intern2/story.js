// 일주일 이야기: 할 일, 사장님 톡, 사건, 대사, 평가, 결말
import { G, W, N, P, R, U, CFG, PRODUCTS, GOODS, DAYS, bus, PT, RANKS, callAs } from './core.js';
import * as PE from './people.js';
import * as WO from './world.js';
import * as UI from './ui.js';
import { sfx, setRinging } from './audio.js';
import * as DR from './director.js';
import * as GD from './goods.js';
import * as LG from './lounge.js'; // L(oi2): 라운지 스낵바
import { ROOM, ROOM_HELLO, ROOM_OOPS, OOPS_SAY, FRIDGE, BOSS_ROAST, line, lineMaybe } from './lines.js';

const BOSS = '마 사장';
const ME = '나';

export function freshState() {
  const z = () => ({ sales: 0, shipped: 0, shipBad: 0, served: 0, lost: 0, tasksDone: 0, tasksFail: 0, inspected: 0, opened: 0, stolen: 0, card: 0, envelope: 0, slackMin: 0, streams: 0, mistakes: 0, angry: 0, damage: 0, settle: 0, riot: 0, hits: 0, kos: 0, gotHit: 0, took: 0, emptyMin: 0, spent: 0, missed: 0 }); // L(oi2): took~missed 라운지
  return {
    v: 1, day: 0, t: CFG.DAY_START, phase: 'pre', ended: false, clockIn: null, clockOut: false,
    s: { trust: 50, team: 40, crush: 0, sus: 0, hype: 0, slack: 0, mistakes: 0, riot: 0 },
    money: 10000, stash: [], xp: 0, lv: 1, lvSeen: 1, unlocked: { meeting: false, studio: false, desk2: false, rack3: false },
    stock: null,
    boxes: [], orders: [], orderSeq: 1021, deliveries: [],
    copier: { paper: 40 },
    week: z(), today: z(), tasks: [], msgs: [], unread: 0, msgSeq: 1,
    flags: {}, rec: [], history: [], cctvLive: false, morning: null,
    desk: {}, fun: {}, ppl: {},
    coffee: { orders: [], likes: {}, made: 0, good: 0 }, // 사무실판 C: 커피 주문, 사람마다 알아낸 취향 (coffee.js)
    book: {}, monMkt: [], monMktY: [], monHot: -1, // K: 굿즈 대장, 괴짜몬 시세(배율), 어제 시세, 오늘 뜬 괴짜몬
    pantry: LG.freshPantry(), // L(oi2): 이번 주 법카 예산, 쓴 돈, 빈 칸 시각 (lounge.js)
    week_n: 1, rank: 'intern', career: [], goOn: false, // C: 몇째 주, 직급, 지난 주 결말들, 결말 뒤 다음 주 출근 가능
    deco: { items: [], goods: [] }, // D(v5): 내 책상 소품 { id, slot, r }, 세운 굿즈 { mon, kind, rar, base, defect, slot, r }
    signs: [], // M(v6): 사장님 사인 맡긴 굿즈 { it 지갑 항목, d 맡긴 dayKey, t 시각, tr 그때 신뢰, seen 사장님이 봄 } (trade.js)
    theme: { id: '', label: '', used: [] }, // T(v6): 이번 주 일. label은 HUD에 붙일 짧은 이름 (theme.js가 채움)
  };
}
// C(v5): 몇째 주, 지금 직급
export const wk = () => G.week_n || 1;
export const rank = () => (RANKS[G.rank] ? G.rank : 'intern');
const onceMark = (k, v) => { const o = G.flags.once || (G.flags.once = {}); o[k] = v === undefined ? true : v; };
const onceGet = (k) => (G.flags.once ? G.flags.once[k] : undefined);
// 사장님이 나를 부르는 말
const callMe = () => ({ intern: '인턴', staff: '막내', lead: '팀장' })[rank()];
const PP = () => G.ppl || (G.ppl = {});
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
  text = callAs(text); if (choices) choices = choices.map(callAs);
  const m = { id: G.msgSeq++, from, text, t: G.t };
  if (choices) { m.choices = choices; replyFns[m.id] = fn; }
  G.msgs.push(m); if (G.msgs.length > 120) G.msgs.splice(0, G.msgs.length - 120);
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
  const t = { id: U.uid('t'), kind, text, who: o.who || null, due: o.due || null, hint: o.hint || '', data: o.data || {}, done: false, failed: false, trust: o.trust === undefined ? 3 : o.trust, team: o.team || 0, crush: o.crush || 0, need: o.need || 1, got: 0, urgent: !!o.urgent, failMsg: o.failMsg || '' };
  G.tasks.push(t);
  if (kind === 'coffee') bus.emit('coffee.ask', { task: t }); // coffee.js가 주문으로 바꾸고 할 일 글자를 메뉴로 고침
  if (!o.quiet) { UI.toast('할 일: ' + t.text, 'task'); }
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
  if (t.kind === 'phone' && G.flags.ringing) { G.flags.ringing = null; setRinging(false); }
  if (t.kind === 'stream') { G.flags.streamWait = false; const b = N.byId.boss; if (b) { b.data.script = false; } DR.done('stream'); }
  if (t.kind === 'greet') { const a = N.byId.client; if (a && !a.gone) { a.say('사람을 세워 두고 뭐 하는 거야. 갑니다', 3); a.data.script = false; G.flags.clientWait = false; PE.walkOut(a, () => DR.done('client')); } }
}
function afterTask(t) {
  // 첫날 사장님 커피 한마디는 coffee.js가 받는 순간에 함
}
// 조건으로 끝나는 일들
export function checkConds() {
  for (const t of G.tasks) {
    if (t.done || t.failed) continue;
    const d = t.data;
    if (t.kind === 'unbox') { const left = W.boxes.filter((b) => d.ids.indexOf(b.id) >= 0 && b.n > 0 && !b.parcel); if (!left.length) finish(t); }
    else if (t.kind === 'showStock') { let n = 0; for (const s of W.slots) if (WO.isLounge(s) && (!d.p || s.p === d.p)) n += s.n; if (n >= d.n) finish(t); }
    else if (t.kind === 'pantry') { if (LG.stockOf(d.p) >= d.n) finish(t); } // L(oi2): 라운지 칸 어디든
    else if (t.kind === 'supply') { let n = 0; for (const s of W.slots) if (s.zone === 'sup' && s.p === d.p) n += s.n; if (n >= d.n) finish(t); }
    else if (t.kind === 'meeting') { let n = 0; for (const s of W.slots) if (s.zone === 'meet') n += s.n; if (n >= 4 && G.flags.tvOn) finish(t); }
    else if (t.kind === 'tripod') { if (G.flags.tripodOn) finish(t); }
    else if (t.kind === 'paper') { if (G.copier.paper >= 300) finish(t); }
    else if (t.kind === 'streamPick') { const b = pickedBox(); if (b) { G.flags.streamPick = b.p; finish(t); soon(1.5, () => think(b.p === 'rbox' ? '랜박이 무난하지. 아마도' : PRODUCTS[b.p].name + '. 이거 먹히면 내 덕이다')); } }
  }
}
function checkDue() {
  for (const t of G.tasks) {
    if (t.done || t.failed || !t.due) continue;
    if (G.t > t.due) failTask(t, t.failMsg);
    else if (!t.urgent && G.t >= t.due - 10) t.urgent = true;
  }
}

// ---------- 말 ----------
export function say(name, text, dur) { UI.say(name, text, dur); }
function bossSay(text, dur) { const b = N.byId.boss; if (b && b.root.visible && U.dist2(b.pos.x, b.pos.z, P.x, P.z) < 120) { b.say(text, dur); UI.say(BOSS, text, dur); } else msg(BOSS, text); }
function think(text) { UI.say(ME, text, 2.8); }

// ---------- 몰래 한 짓 ----------
function zoneOf(x, z) { if (z < 0) return 'out'; if (z < 10) return 'hall'; if (x < -4) return 'boss'; if (x < 1) return 'ware'; if (x < 5) return 'meet'; return 'studio'; }
export function watched() {
  const b = N.byId.boss;
  const doze = G.flags.cfDoze > G.t && (G.flags.cfDozeAt || 0) <= G.t && b && b.sitting; // 디카페인 먹고 조는 사장님은 못 봄 (coffee.js)
  if (b && b.root.visible && !b.data.outside && !doze && zoneOf(b.pos.x, b.pos.z) === zoneOf(P.x, P.z) && Math.hypot(b.pos.x - P.x, b.pos.z - P.z) < 8) return 'boss';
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
  // 괴짜몬 굿즈는 시세를 타도록 mon, kind, base를 같이 둠. 그림은 폰이 그때그때 그림
  G.stash.push({ name: item.name, value: item.value, base: item.base || item.value, mon: item.mon, kind: item.kind, rar: item.rar, defect: item.defect || '', co: true });
  G.week.stolen += item.value;
}

// ---------- 기본 일 두 가지 (하루 내내 조금씩) ----------
// 1) 문 앞 택배 상자 뜯어서 라운지 채우기  2) 커피 주문(coffee.js). 계산 줄과 출고는 사무실판에서 뺌
export function baseCounts() {
  const held = P.held && P.held.box;
  const boxes = W.boxes.filter((b) => !b.parcel && !b.onPile && b.n > 0 && b !== held).length;
  const queue = (N.queue || []).filter((q) => !q.gone).length;
  const orders = (G.orders || []).filter((o) => !o.shipped && !o.packed).length;
  let empty = 0; for (const s of W.slots) if (WO.isLounge(s) && s.p && s.n === 0) empty++; // L(oi2): 이름표 붙은 라운지 빈 칸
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
  // L(oi2): 라운지 간식과 커피 재료는 주로 내가 오피스몰에서 시킴. 저절로 오는 건 굿즈 재고와 비품이 많음
  const sum = (zone, p) => { if (zone === 'lounge') return LG.stockOf(p); let n = 0; for (const s of W.slots) if (s.zone === zone && s.p === p) n += s.n; return n; };
  const r = Math.random();
  const list = r < 0.4 ? GOODS : r < 0.72 ? ['a4', 'pen', 'postit', 'toner'] : LG.LOUNGE;
  const zone = r < 0.4 ? 'goods' : r < 0.72 ? 'sup' : 'lounge';
  return list.map((p) => [p, sum(zone, p) + Math.random() * 4]).sort((a, b) => a[1] - b[1])[0][0];
}
// 일이 밀리면 사장님 재촉
function nag() {
  if (G.phase !== 'work' || G.t - (G.flags.lastNag || 0) < 40) return;
  const bc = baseCounts(); const L = [];
  if (bc.boxes >= 4) L.push(U.pick(['문 앞 박스 산 됐다. 너 거기 박스로 집 짓냐?', '문 앞에 박스 쌓인 거 안 보여? 손님이 박스 넘어서 들어온다', '박스 언제 풀 거야. 택배 기사님이 우리 창고인 줄 알겠다']));
  if (bc.empty >= 5) L.push(U.pick(['라운지 선반 텅텅이다. 우리 회사 망했냐고 옆 팀이 묻더라', '라운지 비었다. 직원들 굶기냐?']));
  if ((W.mess || 0) >= 8) L.push(U.pick(['사무실 꼴이 이게 뭐냐. 전쟁 났냐? 당장 치워', '바닥에 굴러다니는 거 다 돈이다. 치워']));
  if (!L.length) return;
  G.flags.lastNag = G.t;
  bossSay(U.pick(L), 3); stat('trust', -2, '일 밀림');
}

// ---------- 하루 계획 ----------
let EV = [];
const at = (t, fn) => EV.push({ t, fn, done: false });
// 그날을 가리키는 값(주가 넘어가도 겹치지 않게)
export const dayKey = () => G.day + 7 * ((G.week_n || 1) - 1);
// 2주차부터 월요일: 9:12에 weekStart나 rankUp 직원방 대본이 꼭 하나 있음. 그날은 아침 공지를 쉬고 괴짜몬 시세 한마디는 11시 넘어
const weekMon = () => G.day === 0 && wk() > 1;
// 그날 한 번만: 처음 돌 때 pick()으로 시각을 골라 G.flags[key]에 남김(-1이면 오늘은 없음). pick이 null이면 이미 남긴 것만 씀
function atOnce(key, pick, fn) {
  const dk = dayKey(); let f = G.flags[key];
  if (!f || f.d !== dk) { if (!pick) return; f = G.flags[key] = { d: dk, at: pick(), sent: false }; }
  if (f.at < 0 || f.sent) return;
  at(f.at, () => { const g = G.flags[key]; if (g && g.d === dayKey()) { if (g.sent) return; g.sent = true; } fn(); });
}
const H = (h, m) => h * 60 + (m || 0);
const NAMES = ['김*현', '이*진', '박*우', '최*아', '정*호', '강*은', '윤*서', '장*민', '한*율', '조*희'];
function delivery(p, boxes, delay) { G.deliveries.push({ p, boxes, at: G.t + (delay || 60) }); }
function morningBoxes(list) {
  const ids = []; let k = 0;
  for (const it of list) { const b = WO.makeBox({ p: it[0], n: PRODUCTS[it[0]].perBox, x: 1.0 + (k % 3) * 0.55, z: -0.95 - Math.floor(k / 3) * 0.55, ry: U.rand(-0.3, 0.3) }); WO.boxCollider(b, true); ids.push(b.id); k++; }
  return ids;
}

export function startDay() {
  EV = []; DR.reset(); RQ.length = 0; SOON.length = 0; PE.lifeReset();
  if (HUNT.on && N.byId.park) N.byId.park.data.script = false; HUNT.on = false;
  const pp = PP(); pp.rlog = []; pp.rnext = 0; pp.sl = {}; pp.toilet = 0; pp.tlT = -99; pp.tlPend = false; pp.fridge = null; pp.fish = -99; pp.kick = -99; pp.stockT = -99;
  G.phase = 'pre'; G.t = CFG.DAY_START; G.clockIn = null; G.clockOut = false; G.cctvLive = false;
  G.tasks = G.tasks.filter((t) => !t.done && !t.failed && t.carry);
  G.flags.tvOn = false; G.flags.tripodOn = false; G.flags.lunch = false; G.flags.lunchOut = false; G.flags.lunchBackAt = 0; G.flags.workEnded = false; G.flags.confessDone = G.flags.confessDone || false;
  G.flags.ringing = null; G.flags.streamWait = false; G.flags.clientWait = false; G.flags.confessWait = false; G.flags.gossipOn = false; G.flags.remote = false; G.flags.courierOnWay = false; G.flags.popup = false; G.flags.earlyText = '';
  setRinging(false);
  const today = { sales: 0, shipped: 0, shipBad: 0, served: 0, lost: 0, tasksDone: 0, tasksFail: 0, inspected: 0, opened: 0, stolen: 0, card: 0, envelope: 0, slackMin: 0, streams: 0, mistakes: 0, angry: 0 };
  G.today = today;
  G.morning = JSON.parse(JSON.stringify(G.s));
  G.flags.bossIn = false; G.flags.nextFan = 25; G.flags.nextBox = U.rand(35, 50); G.flags.nextOrd = U.rand(40, 60); G.flags.cctvT = U.rand(40, 90); G.flags.pickups = {}; G.flags.lastNag = 0;
  G.flags.ordersOn = false; // E(사무실판): 출고 주문 없음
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
  // 법카 내역 (다음 날 아침 반반 확률)
  if (G.flags.cardPending) { const v = G.flags.cardPending; G.flags.cardPending = 0; if (Math.random() < 0.55) at(H(9, 40), () => { msg(BOSS, `법카 내역에 ${U.won(v)}짜리 이상한 게 있던데. 이거 뭐냐?`, ['제가 실수로...', '모르는 일인데요'], (i) => { if (i === 0) { stat('trust', -10); stat('sus', 10); msg(BOSS, '실수? 월급에서 깐다'); G.money = Math.max(0, G.money - v); } else { stat('sus', 28, '거짓말'); msg(BOSS, '모른다고? 알았다. 나중에 보자'); } }); }); else G.flags.cardHidden = (G.flags.cardHidden || 0) + v; }
  rankDayResume(); midThursday(); // R(v6): 첫 주 목요일, 수요일 면담 결과로 수습 전환 (아래 가격표와 careerDay가 바뀐 직급을 보게 먼저)
  monMorning(); // K: 괴짜몬 시세 굴리고 아침 직원방 한마디 (J의 상품 시세보다 먼저)
  LG.dayStart(); WO.refreshAllTags(); // L(oi2): 라운지 하루 시작(옆 팀 사원 간격, 사람 사건 시각, 예산 주 바뀜). PLAN 앞
  PLAN[G.day]();
  // 진수네 직원방: 첫날 인사, 아침 공지, 퇴근 전, 일주일에 한 번 잘못 올린 톡
  // 시각을 무작위로 고르는 것은 G.flags에 그날 고른 시각과 보냄 여부를 남겨, 이어 하기로 같은 날 또 돌아도 두 번 나지 않게 (monTalk와 같은 꼴)
  // 첫 주 월요일만 인사 대본 (C). 2주차부터 월요일은 9:12 주 시작 대본이 있으니 아침 공지를 쉼(weekMon). 키는 dayKey라 주가 바뀌어도 안 겹침 (P)
  if (G.day === 0 && wk() <= 1) at(H(9, 25), () => roomScript(ROOM_HELLO));
  else atOnce('rmAm', () => (!weekMon() && Math.random() < 0.6 ? H(9, U.ri(5, 20)) : -1), () => room('morning'));
  if (G.day < 6) atOnce('rmPm', () => (Math.random() < 0.6 ? CFG.WORK_END - U.ri(4, 9) : -1), () => room('offwork'));
  // 잘못 올린 톡은 한 주에 한 번 (pp.oops는 nextWeek가 내림)
  if (!pp.oops && (G.day === 3 || (G.day === 2 && Math.random() < 0.5))) { pp.oops = true; G.flags.rmOops = { d: dayKey(), at: H(U.ri(13, 15), U.ri(0, 50)), sent: false }; }
  atOnce('rmOops', null, oopsScript);
  DR.at(CFG.LUNCH, 'lunch', () => { lunch(); return 'quick'; }, { cue: 'msg', rest: 15 });
  // 사무실판: 가격표가 없어져 아침 가격표 톡(priceMorning, priceNag)은 걸지 않는다. 사원부터의 아침 발주는 라운지 발주(careerDay)
  careerDay();
  if (G.day === 2 && midOpen()) DR.at(H(17, 20), 'midReview', midCall, { cue: 'msg', max: 45, rest: 6 });
  // C(v5): 주가 바뀐 월요일에 한 번 (이어 하기로 다시 돌아도 한 번)
  if (G.day === 0 && G.flags.weekSent !== wk()) {
    G.flags.weekSent = wk();
    bus.emit('weekStart', { n: wk(), rank: rank() });
    const ru = G.flags.rankUp; if (ru && ru.to === rank()) { G.flags.cardBox = { to: ru.to, d: dayKey() }; bus.emit('rankUp', { from: ru.from, to: ru.to }); }
  }
  // 새 레벨로 열린 곳 알림
  if (unl.length) at(H(9, 2), () => { const t = { meeting: '회의실 공사 끝났다. 오늘부터 써', studio: '스튜디오 열었다. 방송은 이제 거기서 한다', desk2: '오늘 신입 하나 들어온다. 도윤이. 니 옆자리다', rack3: '라운지 선반 하나 더 들였다. 채워 놔' }; unl.forEach((u) => msg(BOSS, t[u])); });
  for (const o of G.orders) o.shipped = o.shipped || false;
}

// 날짜별 계획: 기본 일 둘은 늘 돌고, 특수한 일은 디렉터가 하나씩 (DR.at)
const PLAN = [
  // 월: 첫 출근. 기본 일 손에 익히기 (2주차부터는 monAgain)
  () => {
    if (wk() > 1) { monAgain(); return; }
    morningBoxes([['ramen'], ['a4'], ['acryl']]);
    at(CFG.DAY_START + 1, () => { msg(BOSS, '인턴 첫날이지? 문 앞에 출퇴근 단말기 있다. 거기 찍고 들어와. 9시 1분부터 지각이다 알지?'); });
    at(CFG.DAY_START + 3, () => { PE.spawnStaff('boss', false); const b = N.byId.boss; b.teleport(-2.2, 3.0, 0); G.flags.bossIn = true; });
    G.flags.onClock = () => {
      const b = N.byId.boss;
      if (b) { b.goto(-1.2, 1.6, () => { b.face(P.x, P.z); b.gesture('Wave'); }); }
      say(BOSS, '왔냐? 니가 그 인턴이구나. 마진수다. 방송에서 봤지? 못 봤어? 홈쇼핑 15년에 콜 수로 상 받은 사람이다', 4.5);
      say(BOSS, '니 일은 사무실 막내 일이다. 문 앞에 박스 오면 뜯어서 라운지랑 탕비실 채우는 거', 3.8);
      say(BOSS, '그리고 누가 커피 타 달라면 커피 바에서 타 주는 거. 직원들 커피 끊기면 회사가 멈춘다', 4.2);
      say(BOSS, '중간중간 내가 시키는 심부름 있으면 그거 하고. 결재판 들고 뛰는 것도 막내 일이다. CCTV로 다 본다?', 4.2);
      DR.big('coffee:boss', () => addTask('coffee', '사장님 아메리카노', { who: 'boss', due: G.t + 50, hint: '탕비실 컵을 집어 커피 기계에 대고 내려요. 뛰면 흘려요', trust: 4, failMsg: '커피 하나 시켰는데 아직이냐? 첫날부터 대단하다' }), { now: true, rest: 15 });
    };
    at(H(10, 50), () => { const b = N.byId.boss; if (!b) return; bossSay('나 방송국 미팅 간다. 딴짓하면 죽는다. 카메라 돈다?', 3.5); bossOut(); });
    DR.at(H(14, 20), 'copy', () => reqCopy('park', 20), { cue: 'msg' });
    at(H(15, 40), () => { bossIn(); bossSay('나 왔다. 별일 없었지? 있었으면 말하지 마. 기분 좋거든', 3.4); });
    at(H(16, 50), () => chaerinMeet());
    at(H(17, 40), () => bossSay('첫날 어땠냐. 힘들지? 원래 그래. 퇴근 찍고 가라', 3));
  },
  // 화: 발주, 진상 전화, 뒷담화
  () => {
    morningBoxes([['keyring'], ['water']]);
    at(CFG.DAY_START + 2, () => msg(BOSS, '나 오늘 하루 종일 밖이다. 박스 풀고 라운지 채우고 커피 끊기지 않게 해라. 결재는 박 과장이 들고 올 거다. CCTV는 본다'));
    // C(v5): 사원부터는 아침 발주를 통째로 맡으니 비품 심부름은 인턴만
    if (rank() === 'intern') DR.at(H(9, 30), 'order', () => { msg(BOSS, '오피스몰에서 A4 두 상자, 생수 한 상자 시켜 놔'); return addTask('order', '오피스몰 주문: A4 2상자, 생수 1상자', { data: { need: { a4: 2, water: 1 } }, hint: '내 자리 컴퓨터를 눌러 오피스몰에서 주문해요', trust: 4 }); }, { cue: 'msg' });
    DR.at(H(10, 10), 'phone', () => phoneCall('client'), { cue: 'phone' });
    DR.at(H(14, 0), 'gossip', () => { gossip(); return null; }, { max: 30 });
    DR.at(H(16, 40), 'excel', () => reqExcel('choi'), { cue: 'msg' });
  },
  // 수: 검수, 방송
  () => {
    morningBoxes([['rbox'], ['rbox'], ['snack']]);
    at(CFG.DAY_START + 2, () => msg(BOSS, '새 랜덤박스 들어왔다. 오늘 3시 방송 있다. 1시 반에 최 PD가 세팅 도와 달랄 거다. 평소처럼 일하다가 내가 부르면 와'));
    DR.at(H(9, 30), 'inspect', () => { msg(BOSS, '창고 검수 테이블에서 랜덤박스 두 개 뜯어서 불량 봐라. 함부로 더 뜯지 말고'); return addTask('inspect', '창고 검수 테이블에서 랜덤박스 2개 검수', { need: 2, hint: '창고 선반의 랜덤박스를 집어 검수 테이블을 보고 눌러요', trust: 5 }); }, { cue: 'msg' });
    // E(사무실판): 1시 반 방송 카메라는 office.js 방송 세팅(조명, 카메라, 소품 상자)이 맡음
    // T(v6): 사장님 출장 주간엔 theme.js가 영상통화 방송으로 바꿔 넣음
    // 통합: 월요일 알림이 화요일로 밀리면 출장 표시가 수요일 아침 이 줄 뒤에 켜짐. 그때 방송이 둘 되지 않게 when으로 한 번 더 봄
    if (!G.flags.bossTrip) DR.at(H(14, 50), 'stream', () => { streamCall(); return null; }, { cue: 'boss', max: 45, when: () => !G.flags.bossTrip });
    DR.at(H(16, 0), 'help', () => chaerinHelp(), { cue: 'msg' });
  },
  // 목: 거래처 미팅, 꼬마
  () => {
    morningBoxes([['coffee'], ['plush']]);
    at(CFG.DAY_START + 2, () => msg(BOSS, '11시에 거래처 오 부장 온다. 깐깐한 양반이다'));
    G.flags.onClock = () => { bossIn(); };
    // E(사무실판): 9시 15분 회의실 세팅은 office.js 회의 준비(생수, TV, 화이트보드 낙서 지우기)가 맡음
    DR.at(H(10, 55), 'client', () => { clientVisit(); return null; }, { cue: 'door', max: 80 });
    DR.at(H(14, 20), 'kid', () => { kidChaos(); return null; }, { cue: 'door', max: 30 });
    DR.at(H(16, 0), 'coffee', () => reqCoffee('chaerin'), { cue: 'msg' });
  },
  // 금: 불금, 회식
  () => {
    morningBoxes([['acryl'], ['keyring'], ['rbox'], ['a4']]);
    at(CFG.DAY_START + 2, () => msg(BOSS, '불금이다. 오늘 일 다 끝내야 회식한다. 삼겹살이다'));
    G.flags.onClock = () => { bossIn(); };
    DR.at(H(9, 30), 'pantry', () => { msg(BOSS, '탕비실 컵라면 채워 놔라. 김 대리가 다 먹었다'); return addTask('pantry', '탕비실 컵라면 6개 이상 채우기', { data: { p: 'ramen', n: 6 }, trust: 2, hint: '창고에 컵라면이 없으면 오피스몰에서 주문해요' }); }, { cue: 'msg' });
    DR.at(H(10, 30), 'phone', () => phoneCall(U.pick(['mom', 'spam'])), { cue: 'phone' });
    at(H(12, 30), () => { bossOut(); });
    DR.at(H(14, 0), 'excel', () => reqExcel('park'), { cue: 'msg' });
    at(H(15, 40), () => { bossIn(); });
    DR.at(H(17, 55), 'hoesik', () => { hoesik(); return null; }, { now: true });
  },
  // 토: 층 간담회, 사장님 원격 방송, 봉투
  () => {
    morningBoxes([['acryl'], ['plush'], ['keyring']]);
    at(CFG.DAY_START + 2, () => msg(BOSS, '오늘 우리 층 간담회다. 옆 사무실 사람들 라운지로 다 온다. 간식 빵빵하게 채워 놔. 나는 방송국 녹화라 하루 종일 없다. 저녁 7시에 영상통화로 방송 붙는다'));
    G.flags.onClock = () => { G.flags.popup = true; };
    at(H(11, 0), () => { if (!onceGet('envelope')) { onceMark('envelope'); msg('김 대리', '사장실 책상 옆에 돈봉투 있는 거 봤냐 ㅋㅋ 월세래. 저렇게 두고 다니네'); } else msg('김 대리', U.pick(['사장님 봉투 이번 주도 거기 있더라 ㅋㅋ 진짜 안 배우신다', '사장실 봉투 또 나와 있음. 저건 함정이다 함정'])); });
    DR.at(H(14, 0), 'phone', () => phoneCall('fan'), { cue: 'phone' });
    DR.at(H(18, 10), 'confess', () => { if (G.flags.confessDone || G.s.crush < 55 || !confession()) { chaerinHome(); return false; } return null; }, { max: 45 });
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

// ---------- 2주차부터 월요일 (C, v5) ----------
// 첫 출근 소개, 키링 가격표 연습, 채린 첫인사는 첫 주만. 사장님 첫 톡은 주차와 직급, 지난주 결말에 따라
const LAST_TALK = {
  extend: '연장된 인턴이 제일 무섭다. 지난주처럼만 하지 마라',
  rupang: '지난주에 창고 소파가 왜 그렇게 꺼져 있었는지 생각해 봤다. 답은 아직 안 나왔다',
  streamer: '이번 주 수요일 방송도 너 나온다. 머리 좀 감고 와라',
  romance: '채린이랑 같이 퇴근하는 거 CCTV에 다 나온다. 회사에선 티 내지 마라',
  frenemy: '김 대리랑 둘이 또 뭐 꾸미면 둘 다 자른다. 농담 아니다',
  legend: '이번 주엔 의자 던지지 마라. 의자값이 니 일당보다 비싸다',
  hired: '정규직 됐다고 커피 안 타면 그때부터 다시 인턴이다',
  manager: '팀장 회의 같은 거 하지 마라. 우리 회사에 그런 거 없다',
};
function weekHello() {
  const ru = G.flags.rankUp, n = wk();
  if (ru && ru.to === rank()) return rank() === 'lead' ? '팀장 명함 나왔다. 니 책상에 올려놨다. 오타는 신경 쓰지 마라. 도윤이 이제 니 밑이다. 걔가 사고 치면 니 탓이다' : '정규직 첫 주다. 니 책상에 명함 올려놨다. 이제 인턴 아니니까 실수하면 진짜 월급에서 깐다';
  // T(v6): 이번 주 일이 있으면 그 얘기로 (theme.js가 월요일 아침에 정해 둠)
  const th = G.theme; if (th && th.hi && th.wk === n) return th.hi;
  if (n === 2) return '2주차다. 첫 주는 봐줬는데 이번 주는 안 봐준다. 단말기 찍고 들어와';
  if (n === 3) return '벌써 3주차네. 3주차 되면 다들 슬슬 꾀부리더라. 너 지금 소파 쪽 보고 있지?';
  if (n === 4) return '한 달 됐다. 한 달 기념으로 뭐 해 줄까? 없다. 박스나 까라';
  return U.pick(['또 월요일이다. 주말에 방송 댓글 봤냐? 니 얘기가 반이더라', '월요일부터 얼굴이 왜 그래. 주말에 뭐 했냐. 아니 말하지 마', '주말 사이에 시세 또 바뀌었다. 정신 차리고 들어와', `${n}주째 보는데 아직도 니 출근 시간이 불안하다`]);
}
function monAgain() {
  morningBoxes(U.pick([[['acryl'], ['keyring'], ['ramen']], [['plush'], ['rbox'], ['a4']], [['keyring'], ['coffee'], ['rbox']]]));
  at(CFG.DAY_START + 1, () => msg(BOSS, weekHello()));
  const last = (G.career || [])[(G.career || []).length - 1];
  if (LAST_TALK[last] && !(last === 'extend' && rank() !== 'intern') && Math.random() < 0.7) at(CFG.DAY_START + 6, () => msg(BOSS, LAST_TALK[last]));
  G.flags.onClock = () => { bossIn(); };
  at(H(10, 50), () => { if (!G.flags.bossIn) return; bossSay(U.pick(['나 방송국 미팅 간다. CCTV 돈다', '나 은행 간다. 내가 없다고 놀면 다 보인다', '나 거래처 간다. 다녀와서 라운지 비어 있으면 알지?']), 3.2); bossOut(); });
  DR.at(H(14, 20), 'copy', () => reqCopy(U.pick(['park', 'choi']), U.ri(15, 30)), { cue: 'msg' });
  at(H(15, 40), () => { bossIn(); });
  at(H(16, 50), () => chaerinMon());
  at(H(17, 40), () => bossSay(U.pick(['월요일 끝. 내일은 더 바쁘다. 퇴근 찍고 가라', '오늘 그럭저럭 했다. 퇴근 찍어라', '월요일부터 진 빼지 마라. 퇴근해']), 3));
}
function chaerinMon() {
  const c = N.byId.chaerin; if (!here(c)) return;
  if (G.flags.couple) { c.say(U.pick(['오늘 퇴근하고 떡볶이 어때요? 사장님한테는 비밀', '주말에 보낸 사진 왜 답 안 했어요? 읽은 거 다 봤어요']), 3.4); stat('crush', 2); }
  else if (G.s.crush > 40) c.say(U.pick(['월요일 너무 길어요. 이따 탕비실에서 쉬어요', '주말 잘 보냈어요? 저는 시안 꿈 꿨어요']), 3.2);
  else c.say(U.pick(['이번 주도 시안 수정 지옥이에요', '월요일엔 말 걸지 마세요. 농담이에요 반만']), 3);
}
// 주가 바뀐 월요일, 직원방 한마디 (직급이 바뀌면 그 얘기)
const RANKUP_ROOM = {
  staff: [
    [['kim', '야 정규직 됐다며? 축하는 하는데 이제 야근도 정규직이다 ㅋㅋ'], ['chaerin', '축하해요!! 이제 진짜 동료네요'], ['park', '정규직이면 분리수거 당번 들어갑니다. 월요일 담당']],
    [['chaerin', '정규직 축하해요 진짜로!! 오늘 커피 제가 살게요'], ['kim', '채린 씨 나 정규직 될 땐 커피 안 사 줬잖아'], ['chaerin', '그땐 제가 입사 전이었잖아요']],
  ],
  lead: [
    [['kim', '팀장님~ 결재 좀 해 주세요 ㅋㅋㅋ 아 진짜 웃기다'], ['newbie', '팀장님 저 오늘 뭐 하면 돼요?'], ['park', '일주일 만에 팀장이면 저는 뭡니까']],
    [['choi', '팀장 됐다며? 방송 자막에 직함 바꿔 넣는다'], ['kim', '최 PD님 그거 오타 내 주세요 제발'], ['newbie', '팀장님 잘 부탁드립니다!!']],
  ],
};
const WEEK_ROOM = [
  [['kim', '월요일이다... 주말 왜 이렇게 짧냐'], ['chaerin', '저 주말 내내 잤는데 왜 더 피곤하죠']],
  [['choi', '이번 주 수요일 방송 대본 아직 없음. 사장님 머릿속에만 있음'], ['kim', '그럼 없는 거네 ㅋㅋ']],
  [['park', '주말 동안 탕비실 냉장고 정리했습니다. 이름 안 쓴 건 다 버렸습니다'], ['kim', '과장님 제 요거트...']],
];
// R(v6): 직급이 바뀐 날 직원방 대본은 명함 상자를 연 다음에 (deco.js가 cardOpen). 안 열면 10:15에 사장님 톡, 10:50에 그냥 나옴
// 그날 한 번만(G.flags.rmRank). 이어 하기로 rankUp이 다시 와도 두 번 나지 않음
function rankRoom(to) {
  const dk = dayKey(), f = G.flags.rmRank;
  if (f && f.d === dk && f.sent) return;
  G.flags.rmRank = { d: dk, at: f && f.d === dk ? f.at : -1, sent: true };
  const L = RANKUP_ROOM[to]; if (L) roomScript(U.pick(L));
}
function cardNag() {
  if (!G.flags.cardBox || G.flags.cardNag === dayKey()) return;
  G.flags.cardNag = dayKey();
  msg(BOSS, U.pick(['니 책상에 둔 상자 아직 안 뜯었냐? 명함이다. 돈 들인 거다', '명함 상자 그대로더라. 뜯어 봐라. 오타 있으면 말하고']));
}
function rankDay(to) {
  atOnce('rmRank', () => H(10, 50), () => { const L = RANKUP_ROOM[to]; if (L) roomScript(U.pick(L)); });
  if (G.flags.rmRank) G.flags.rmRank.to = to;
  at(H(10, 15), cardNag);
}
bus.on('rankUp', (e) => { if (e && RANKUP_ROOM[e.to]) rankDay(e.to); });
// 이어 하기: rankUp은 다시 오지 않으니 그날 아직 안 나온 직원방과 잔소리를 다시 걺
function rankDayResume() { const f = G.flags.rmRank; if (f && f.d === dayKey() && !f.sent && RANKUP_ROOM[f.to]) rankDay(f.to); }
// 명함 상자를 열면 사장님이 홈쇼핑처럼 한마디, 조금 뒤 직원방
const CARD_HYPE = {
  staff: ['자 여러분 보이십니까! 진수네 스튜디오 정규직 사원 명함! 종이 두께 보세요. 딱 한 장 찍었습니다', '이 명함 들고 다니면 어디 가서 기 안 죽습니다! 지금 받으시면 내일 발주까지 덤으로 드려요'],
  mid: ['자 여러분 수습 명함 나왔습니다! 수습 두 글자 크게 박았어요. 잘하면 다음엔 이 두 글자 빼 드립니다', '수습 명함 실물 보세요! 이런 혜택 다시 없습니다. 일당 11만 원 구성입니다'],
  lead: ['자 여러분 팀장 명함 나왔습니다! 오타 하나 서비스로 넣어 드렸어요', '팀장 명함 실물 보세요! 직함 글자 크기 보이시죠? 이 구성 이번 한 번뿐입니다'],
};
bus.on('cardOpen', (e) => {
  if (!e) return;
  const L = CARD_HYPE[e.mid ? 'mid' : e.to]; if (!L) return;
  soon(1.4, () => bossSay(U.pick(L), 4));
  soon(7, () => rankRoom(e.to));
});
bus.on('weekStart', (e) => {
  if (!e || e.n < 2 || G.flags.rankUp) return;
  if (rank() === 'intern' && Math.random() < 0.6) at(H(9, 12), () => roomScript([['kim', '인턴 연장이라며 ㅋㅋ 한 달 더 같이 버티자'], ['choi', '또 보네. 이번 주도 방송 각 나오면 가져와']]));
  else at(H(9, 12), () => roomScript(U.pick(WEEK_ROOM)));
});

// ---------- 첫 주 수요일 중간 면담 (R, v6) ----------
// 첫 주 인턴만. 수요일 17:20쯤 사장님이 톡으로 부르고, 사장님 자리 앞에 가거나 말을 걸면 면담
// 좋으면 목요일 아침부터 정규직 수습(G.rank='staff', 일당 11만 원, 아침 발주). 아니면 '금요일까지 지켜본다' 한마디
// 결과는 G.flags.midReview = { ok, d, why, applied }. 안 오면 퇴근 때 톡으로, 그날 못 불렀으면 목요일 아침 톡으로
const MID_OK = { trust: 62, tasks: 5, sus: 45, riot: 40 }; // E(사무실판): 계산 수(served) 기준은 뺌
const MID_WHY = { sus: '창고 숫자가 자꾸 안 맞더라', riot: '사무실에서 물건 그만 던져라', trust: '아직은 니가 뭘 잘하는지 모르겠다', tasks: '시킨 일이 자꾸 중간에 사라진다', served: '쇼룸 계산이 너무 적다. 손님 좀 받아라' };
function midJudge() {
  const s = G.s, w = G.week, why = [];
  if ((s.sus || 0) >= MID_OK.sus) why.push('sus');
  if ((s.riot || 0) >= MID_OK.riot) why.push('riot');
  if ((s.trust || 0) < MID_OK.trust) why.push('trust');
  if ((w.tasksDone || 0) < MID_OK.tasks) why.push('tasks');
  return why;
}
const midOpen = () => wk() <= 1 && rank() === 'intern' && !G.flags.midReview;
function midCall() {
  if (!midOpen() || G.day !== 2 || G.phase === 'end' || G.flags.workEnded || G.flags.midWait === dayKey()) return false;
  bossIn();
  G.flags.midWait = dayKey();
  msg(BOSS, U.pick(['퇴근 전에 내 자리로 잠깐 와라. 오래 안 걸린다', '잠깐 내 자리로 와 봐라. 혼내려는 거 아니다']));
  return addTask('midTalk', '사장님 자리로 가기', { trust: 0, quiet: true, hint: '사장실 사장님 자리 앞으로 가요' });
}
function midSet(how) {
  const why = midJudge(), ok = !why.length;
  G.flags.midReview = { ok, d: dayKey(), why, how };
  G.flags.midWait = 0;
  PT('event', { type: 'midReview', ok, how });
  return ok;
}
function midTalk() {
  if (!midOpen() || G.flags.midWait !== dayKey()) return;
  const tk = open('midTalk')[0]; if (tk) finish(tk);
  const ok = midSet('talk'), why = G.flags.midReview.why;
  const b = N.byId.boss; if (b && !b.sitting) b.face(P.x, P.z);
  if (!ok) { bossSay('금요일까지 지켜본다. ' + MID_WHY[why[0]], 4); return; }
  bossSay('사흘 봤는데 쓸 만하더라. 커피도 안 밀리고', 3);
  soon(3.2, () => UI.choice('수요일 면담', '"목요일부터 정규직 수습이다. 일당 11만 원. 대신 아침 발주는 내일부터 니가 해라"', [
    { t: '"열심히 하겠습니다"', main: true, fn: () => { bossSay('말은 됐고 발주로 보여 줘라', 2.6); stat('trust', 2); } },
    { t: '"수습은 언제 끝나요?"', fn: () => bossSay('그건 내 마음이다. 내일 발주부터 해 봐라', 3) },
  ]));
}
// 사장님 자리 앞에 오면 면담 (tick에서)
function midNear() {
  if (G.flags.midWait !== dayKey() || UI.UIS.choice || P.sit) return;
  if (!hasTask('midTalk')) addTask('midTalk', '사장님 자리로 가기', { trust: 0, quiet: true, hint: '사장실 사장님 자리 앞으로 가요' }); // 이어 하기로 할 일이 지워졌으면
  const b = N.byId.boss; if (!here(b) || b.data.script || !G.flags.bossIn) return;
  if (near(b, P.x, P.z, 2.3)) midTalk();
}
// 퇴근 때까지 안 왔으면 톡으로
function midLate() {
  if (!midOpen() || G.flags.midWait !== dayKey()) return;
  const tk = open('midTalk')[0]; if (tk) failTask(tk);
  const ok = midSet('late');
  msg(BOSS, ok ? '안 오길래 톡으로 한다. 내일부터 정규직 수습이다. 일당 11만 원. 아침 발주는 니가 해라' : '안 오길래 톡으로 한다. 금요일까지 지켜본다. ' + MID_WHY[G.flags.midReview.why[0]]);
}
// 목요일 아침: 면담 결과가 좋으면 오늘부터 수습. 수요일에 못 불렀으면 여기서 정함
function midThursday() {
  if (wk() > 1 || G.day !== 3) return;
  if (rank() === 'intern' && !G.flags.midReview) {
    const ok = midSet('thu');
    if (!ok) { at(CFG.DAY_START + 1, () => msg(BOSS, '어제 면담을 못 했다. 금요일까지 지켜본다')); return; }
    at(CFG.DAY_START + 1, () => msg(BOSS, '어제 바빠서 못 불렀다. 오늘부터 정규직 수습이다. 일당 11만 원'));
  }
  const mr = G.flags.midReview;
  if (!mr || !mr.ok || mr.applied || rank() !== 'intern') return;
  mr.applied = dayKey();
  G.rank = 'staff';
  G.flags.cardBox = { to: 'staff', d: dayKey(), mid: true };
  if (mr.how !== 'thu') at(CFG.DAY_START + 1, () => msg(BOSS, '오늘부터 수습이다. 니 책상에 명함 올려놨다. 확인해라'));
  bus.emit('rankUp', { from: 'intern', to: 'staff', mid: true });
}

// ---------- 직급마다 바뀌는 일 (C, v5) ----------
// 기본 일 둘(진열, 계산과 출고)은 그대로. 사원부터 아침 라운지 발주가 내 몫, 팀장은 방송에 깔 굿즈 고르기와 도윤이 실수 바로잡기
function careerDay() {
  const r = rank(); if (r === 'intern') return;
  if (G.day < 6) {
    if (G.flags.buyAm !== dayKey()) DR.at(H(9, U.ri(33, 42)), 'buy', staffBuy, { cue: 'msg', rest: 4 });
    at(H(14, 40), buyJudge);
  }
  if (r !== 'lead') return;
  // 통합(v6): 사장님 출장 주(T)는 3시 방송이 영상통화 랜박이라 굿즈 고르기를 건너뜀. 출장 표시가 늦게 켜져도 when이 막음
  if (G.day === 2 && !G.flags.streamPick && !G.flags.bossTrip) DR.at(H(13, 15), 'pick', leadPick, { cue: 'msg', rest: 4, when: () => !G.flags.bossTrip });
  if (G.day >= 1 && G.day <= 5 && G.flags.doyunD !== dayKey() && Math.random() < 0.75) DR.at(H(U.ri(10, 15), U.ri(0, 50)), 'doyun', doyunOops, { cue: 'msg', max: 20 });
}
// L(oi2): 라운지 칸, 바닥 상자, 오는 중인 택배까지 합친 수
function loungeLeft(p) {
  let n = LG.stockOf(p);
  for (const b of W.boxes) if (b.p === p && !b.parcel) n += b.n || 0;
  for (const d of G.deliveries || []) if (d.p === p) n += (d.boxes || 1) * PRODUCTS[p].perBox;
  return n;
}
const ORDER_P = () => LG.LOUNGE.concat(['beans', 'milk', 'cups']).filter((p) => LG.labeled(p));
function staffBuy() {
  if (G.flags.buyAm === dayKey() || G.phase === 'end') return false;
  G.flags.buyAm = dayKey();
  let text;
  if (!onceGet('buy')) { onceMark('buy'); text = '오늘부터 라운지 발주 네가 넣어. 간식이랑 커피 재료 보고 모자란 거 오피스몰에서 시켜. 법카 예산 안에서'; }
  else text = U.pick(['오늘 라운지 발주 네가 넣어', '발주 아직이지? 라운지 한번 둘러보고 넣어', '오늘 것도 니가 알아서 넣어. 비면 니 탓이다', rank() === 'lead' ? '팀장이라고 발주 손 놓지 마라. 오늘 것도 넣어' : '발주 넣어. 어제처럼 대충 넣지 말고']);
  msg(BOSS, text);
  addTask('buy', '오늘 라운지 발주 넣기', { due: G.t + 110, trust: 2, hint: '라운지와 커피 바 재료 칸을 보고 모자란 것을 내 자리 컴퓨터 오피스몰에서 시켜요', failMsg: '발주 안 넣었냐? 오후에 라운지 비면 그거 다 니 책임이다' });
  return 'quick';
}
// main.js placeOrder가 라운지 간식이나 커피 재료를 시키면 부름
export function boughtLounge() {
  if (!hasTask('buy')) return;
  progress('buy');
  soon(4, overOrder);
}
function overOrder() {
  const big = ORDER_P().filter((p) => loungeLeft(p) > PRODUCTS[p].perBox * 4);
  if (!big.length) return;
  const nm = PRODUCTS[big[0]].name;
  msg(BOSS, U.pick([`${U.josa(nm, '을', '를')} 그렇게 많이 시키면 어디에 둬? 니 자리에 쌓을래?`, `${nm} 발주 수량 보고 기절할 뻔했다. 그거 다 누가 먹냐?`]));
  stat('trust', -2, '발주 너무 많음');
}
// 오후에 모자란 게 있으면 직원이 투덜, 사장님 톡
function buyJudge() {
  if (G.phase !== 'work') return;
  const out = ORDER_P().filter((p) => loungeLeft(p) < Math.ceil(PRODUCTS[p].perBox * 0.3));
  if (!out.length) {
    if (G.tasks.some((t) => t.kind === 'buy' && t.done) && Math.random() < 0.5) { msg(BOSS, U.pick(['발주 딱 맞게 넣었네. 계속 그렇게 해', '오늘 라운지 안 비더라. 발주 좀 볼 줄 아네'])); stat('trust', 2, '발주 잘함'); }
    return;
  }
  const nm = PRODUCTS[out[0]].name;
  const f = N.list.find((a) => a.kind === 'staff' && a.id !== 'boss' && here(a) && near(a, P.x, P.z, 9));
  if (f) f.say(U.pick([`${U.josa(nm, '은', '는')} 없어요? 그거 먹으려고 왔는데`, `라운지 ${nm} 다 떨어졌어요?`, `${nm} 없으면 오후 못 버티는데`]), 3);
  soon(f ? 4 : 0.5, () => msg(BOSS, U.pick([`${nm} 다 떨어졌다며? 발주 니가 넣었잖아`, `애들이 ${nm} 찾다가 나한테 왔다. 발주를 어떻게 넣은 거냐`])));
  stat('trust', -3, '발주 모자람');
}
// 팀장: 수요일 방송에 깔 굿즈를 창고에서 골라 방송 탁자에 올려 둠
function leadPick() {
  if (G.flags.streamPick || hasTask('streamPick')) return false;
  const st = G.unlocked.studio ? '스튜디오' : '사장실';
  msg(BOSS, `팀장, 오늘 방송에 깔 거 니가 골라. 창고에서 상자 하나 들고 와서 ${st} 탁자에 올려 놔`);
  addTask('streamPick', '방송에 깔 굿즈 상자 고르기', { due: H(14, 48), trust: 3, hint: `굿즈 상자를 들고 ${st} 탁자에 내려놓아요`, failMsg: '방송에 깔 거 아직도 안 골랐냐? 됐다. 내가 아무거나 깐다' });
  return 'quick';
}
function pickedBox() {
  const sp = G.unlocked.studio ? { x: 6.5, z: 13.0, r: 0.9 } : { x: W.spots.streamBossRoom.boss.x, z: W.spots.streamBossRoom.boss.z, r: 1.5 };
  const hb = P.held && P.held.box;
  return W.boxes.find((b) => b !== hb && b.mesh && b.mesh.parent === R.scene && GOODS.indexOf(b.p) >= 0 && (b.n || 0) > 0 && !b.parcel
    && b.mesh.position.y > 0.3 && U.dist2(b.mesh.position.x, b.mesh.position.z, sp.x, sp.z) < sp.r * sp.r) || null;
}
// 방송이 끝나고 고른 게 먹혔는지 (시세가 어제보다 올랐거나, 랜박인데 괴짜몬 하나가 뜬 날)
function pickResult(p, up) {
  if (!p || !PRODUCTS[p]) return;
  const nm = PRODUCTS[p].name;
  if (up || (p === 'rbox' && G.monHot >= 0)) {
    stat('hype', 8, '고른 굿즈가 먹힘'); stat('trust', 3);
    soon(5, () => msg(BOSS, U.pick([`${nm} 깐 거 잘했다. 채팅창 봤냐? 그런 눈이 팀장 눈이다`, `오늘 ${nm} 고른 거 누구 생각이냐? 니 생각이면 칭찬한다`])));
  } else {
    stat('hype', -2);
    soon(5, () => msg(BOSS, U.pick([`${nm} 요즘 안 나가는 거 몰랐냐? 시세 좀 보고 골라라`, `방송에 ${U.josa(nm, '을', '를')} 왜 깔았냐. 채팅창 조용한 거 들었지?`])));
  }
}
// 팀장: 도윤이가 가끔 사고를 침. 고치는 건 내가
function doyunOops() {
  const d = N.byId.newbie;
  if (!d || !here(d) || d.data.script || G.phase !== 'work' || G.flags.doyunD === dayKey()) return false;
  G.flags.doyunD = dayKey();
  const k = G.flags.doyunK = (G.flags.doyunK || 0) + 1;
  const ok = doyunDrop(d); // 사무실판: 가격표 0 빼먹기(doyunTag)는 가격표와 함께 뺌. 라운지 간식 쏟기만
  return ok ? 'quick' : false;
}
// 진열 다시 한다고 하다가 라운지 간식을 바닥에 쏟음 (L oi2)
function doyunDrop(d) {
  const sh = W.slots.filter((s) => (s.zone === 'show' || s.zone === 'pan') && s.p && s.n >= 3); if (!sh.length) return false;
  const s = U.pick(sh); const st = s.origin.clone().addScaledVector(s.fwd, s.d / 2 + 0.5);
  d.data.script = true; d.standUp();
  walkThen(d, st.x, st.z, 12, () => {
    if (d.gone) return;
    const p = s.p; if (!p || s.n < 1) { d.data.script = false; return; }
    const k = Math.min(s.n, U.ri(3, 5));
    WO.slotSet(s, p, s.n - k);
    for (let i = 0; i < k; i++) bus.emit('dropItem', p, st.x + U.rand(-0.5, 0.5), st.z + U.rand(-0.4, 0.4));
    if (sfx.thud) sfx.thud();
    d.say(U.pick(['아 죄송해요!! 진열 다시 하려다가...', '팀장님 이거 제가 치울... 아 손님 오셨다', '어어어 왜 다 쏟아지지']), 3, true);
    addTask('reshelf', `도윤이 쏟은 ${PRODUCTS[p].name} 다시 채우기`, { need: k, trust: 2, due: G.t + 50, failMsg: '라운지 바닥에 간식 굴러다니는 거 CCTV에 다 나온다. 팀장이 뭐 하냐' });
    soon(4, () => { if (d.gone) return; d.data.script = false; const se = PE.seatOf('newbie'); if (se) d.goto(se.x, se.z, () => d.sit(se, true)); });
  });
  return true;
}

// ---------- 사장님 들고 나기 ----------
// E: office.js(방송 세팅)와 theme.js(건강검진)도 부름
export function bossIn() {
  if (G.flags.bossTrip) return; // T(v6): 사장님 출장(화~목)이면 안 들어옴
  if (G.flags.bossIn) return; G.flags.bossIn = true;
  let b = N.byId.boss;
  if (!b) { b = PE.spawnStaff('boss', false); b.root.visible = false; }
  b.data.outside = false; b.root.visible = true;
  const st = W.spots.street[1]; b.teleport(st[0], st[1]);
  PE.walkIn(b, -2.2, 3.4, () => { b.goto(W.spots.bossSeat.x, W.spots.bossSeat.z, () => b.sit(W.spots.bossSeat, true)); });
}
export function bossOut() {
  const b = N.byId.boss; if (!b || !G.flags.bossIn) return; G.flags.bossIn = false;
  b.standUp();
  b.goto(W.spots.doorIn.x, W.spots.doorIn.z, () => b.goto(W.spots.doorOut.x, W.spots.doorOut.z, () => { const st = W.spots.street[1]; b.goto(st[0], st[1], () => { b.root.visible = false; b.data.outside = true; }); }));
}
// 사장님이 사무실 안을 돌아다니며 참견
function bossWander() {
  const b = N.byId.boss; if (!b || !G.flags.bossIn || b.data.outside || b.data.script || b.path || G.flags.cfDoze > G.t) return;
  const spots = [[-3.0, 3.4, '커피 바 정리 좀 해라'], [4.6, 3.6, '라운지 비면 다들 나한테 와서 따진다'], [5.4, 6.8, '탕비실 꼴 좀 봐라'], [-4.0, 7.3, '다들 일하냐?'], [-1.5, 12.0, '창고 정리 상태 봐라']];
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
  // 주문 말과 메뉴는 coffee.js가 정함 (addTask가 'coffee.ask'를 보냄)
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
  if (wrong === 0) { finish(t); say(ME, '오타 하나 없다. 나 엑셀 좀 치네'); }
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
function courier() { // 사무실판: 들어오는 택배만 (출고 수거는 뺌)
  const due = G.deliveries.filter((d) => d.at <= G.t + 5);
  G.deliveries = G.deliveries.filter((d) => due.indexOf(d) < 0);
  G.flags.courierOnWay = true;
  setTimeout(() => { G.flags.courierOnWay = false; }, 30000);
  const a = PE.spawnCourier(() => {
    let k = 0; const k0 = W.boxes.filter((b) => !b.parcel && !b.onPile && b.mesh.position.x > 0.6 && b.mesh.position.z > 0.3 && b.mesh.position.z < 3.2).length;
    for (const d of due) for (let i = 0; i < d.boxes; i++) { const j = (k0 + k) % 12; const b = WO.makeBox({ p: d.p, n: PRODUCTS[d.p].perBox, x: 1.0 + (j % 3) * 0.55, z: 0.75 + Math.floor(j / 3) * 0.55, ry: U.rand(-0.3, 0.3) }); WO.boxCollider(b, true); k++; }
    a.say('택배요! 문 앞에 두고 갈게요', 3);
    if (k) sfx.thud();
    setTimeout(() => { if (!a.gone) PE.walkOut(a); }, 2500);
  });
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
  const lines = streamOpen();
  lines.forEach((l, i) => setTimeout(() => { say(BOSS, l, 3.2); if (b) b.gesture(i === 2 ? 'Wave' : 'Interact'); }, i * 3400));
  // R(v6): 팀장이 랜덤박스가 아닌 굿즈를 골랐으면 개봉 화면 없이 그 굿즈 소개 방송
  const pk = G.flags.streamPick;
  if (pk && pk !== 'rbox' && PRODUCTS[pk]) { setTimeout(() => streamShow(pk, b, chatT), 10500); return true; }
  setTimeout(() => {
    startReveal('stream', (items) => {
      clearInterval(chatT);
      const best = items.reduce((m, it) => Math.max(m, it.rar === 'S' ? 2 : it.rar === 'R' ? 1 : 0), 0);
      G.week.streams++; G.today.streams++;
      if (best === 2) { stat('hype', 25, '시크릿 생방 뽑기'); stat('trust', 6); say(BOSS, '시크릿!!! 우리 인턴 금손이다 금손! 여러분 이거 클립 따세요!', 4); PT('event', { type: 'stream', best: 'secret' }); }
      else if (best === 1) { stat('hype', 12, '홀로 레어'); stat('trust', 3); say(BOSS, '홀로 떴다! 나쁘지 않아 나쁘지 않아', 3); }
      else { stat('hype', 4); say(BOSS, `...일반만 다섯 개 나왔네. ${callMe()} 손이 왜 이래. 아 이것도 방송이다 웃어`, 4); }
      if (G.flags.streamPick) { pickResult(G.flags.streamPick); G.flags.streamPick = null; }
      streamEnd(b, 'rbox');
    });
  }, 10500);
  return true;
}
// 방송 끝나기 직전 한마디 (랜박 개봉과 팀장 픽 소개가 같이 씀)
const costSay = (p) => { const c = (PRODUCTS[p] || PRODUCTS.rbox).cost; return c % 1000 ? U.won(c) : c / 1000 + '천 원'; };
function streamEnd(b, p) {
  setTimeout(() => {
    const what = p && p !== 'rbox' && PRODUCTS[p] ? PRODUCTS[p].name : '박스';
    const last = [
      { t: '"구독 좋아요 누르시면 사장님이 다음엔 100개 깝니다"', fn: () => { stat('hype', 8, '드립 성공'); say(BOSS, '야 내가 언제! ...아 좋아요 많이 눌러 주세요', 3); DR.done(); } },
      { t: '"저 아직 수습이라 말 아낄게요"', fn: () => { stat('hype', 2); DR.done(); } },
      { t: `"사장님 이 ${what} 원가 ${costSay(p)}이에요"`, bad: true, fn: () => { stat('hype', 14, '폭로 드립'); stat('trust', -8, '원가 폭로'); say(BOSS, '야!!! 방송 꺼! 꺼!', 2.5); DR.done(); } },
    ];
    if (G.flags.bossSecret) last.push({ t: '"사장님 홈쇼핑 때 생방에서 계란 터뜨리고 우셨다면서요?"', bad: true, fn: () => { stat('hype', 18, '흑역사 폭로'); stat('trust', -6); say(BOSS, '그걸 누가... 아 그 누나!!!', 3); G.flags.bossSecret = false; DR.done(); } });
    UI.choice('방송 끝나기 직전', '사장님: 인턴, 마지막으로 시청자분들한테 한마디 해', last);
    UI.streamUI(false);
    if (b) { b.data.script = false; }
    if (b && b.root.visible && !b.data.outside) bossOut2After();
  }, 3500);
}
// R(v6): 팀장 픽 소개 방송. 채팅은 그 굿즈 얘기, 끝나면 고른 게 먹혔는지 봄
const SHOW_PITCH = {
  acryl: '조명 받으면 반짝반짝합니다. 책상에 하나 세워 두면 출근할 맛 납니다',
  keyring: '가방에 달아 보세요. 지하철에서 다들 어디서 샀냐고 물어봅니다',
  plush: '이 촉감 보세요 여러분. 아 화면으로는 못 만지지. 그러니까 매장으로 오세요',
};
const CHAT_PROD = {
  acryl: ['아크릴 실물 예쁘다', '저거 몇 센티예요?', '받침 튼튼해요?', '책상용으로 딱이네', '아크릴 하나 사러 간다'],
  keyring: ['키링 가방에 달고 싶다', '고리 튼튼함?', '키링 색 잘 뽑았네', '두 개 사면 깎아 줘요?', '키링 사러 간다'],
  plush: ['인형 크기 실화냐', '꾸물곰 인형 있어요?', '촉감 궁금하다', '인형 안아 보고 싶다', '인형 사러 간다 진짜로'],
  any: ['팀장 눈 좋네', '이거 매장 가면 있어요?', '오늘 랜박은 안 까요?', '사장님 오늘 홈쇼핑 모드다', '팀장 고른 거 믿는다'],
};
function streamShow(p, b, chatT) {
  clearInterval(chatT);
  const nm = PRODUCTS[p].name, CH = (CHAT_PROD[p] || []).concat(CHAT_PROD.any);
  const t2 = setInterval(() => UI.streamChat(U.pick(VIEWERS), U.pick(CH)), 1100);
  const L = [`자 보이시죠? 오늘의 주인공 ${nm}! 실물이 화면보다 낫습니다`, SHOW_PITCH[p] || `${nm} 이 가격에 이 퀄리티 없습니다`, `방송 보고 스토어 들어가시면 ${nm} 바로 주문돼요. 서두르세요`];
  L.forEach((l, i) => setTimeout(() => { say(BOSS, l, 3.2); if (b) b.gesture(i === 1 ? 'Wave' : 'Interact'); }, i * 3400));
  setTimeout(() => {
    clearInterval(t2);
    G.week.streams++; G.today.streams++;
    stat('hype', 5, '팀장 픽 소개');
    const up = Math.random() < 0.5; // L(oi2): 상품 시세(price.js)를 걷어서 반반
    pickResult(p, up); G.flags.streamPick = null;
    PT('event', { type: 'stream', best: 'pick', p });
    streamEnd(b, p);
  }, L.length * 3400 + 600);
}
// C(v5): 방송 첫마디 세 줄
function streamOpen() {
  const r = rank(), me = callMe();
  let L;
  if (!onceGet('stream') && wk() <= 1 && !(G.week.streams > 0)) { onceMark('stream'); L = ['자 여러분 마사장TV입니다! 오늘 귀한 손님 모셨어요. 우리 인턴!', '인턴 인사해. 카메라 보고. 웃어 웃어']; }
  else if (r !== 'intern' && onceGet('streamRank') !== r) { onceMark('stream'); onceMark('streamRank', r); L = r === 'lead' ? ['자 여러분 마사장TV! 기억하시죠? 일주일 만에 팀장 된 그 친구요', '팀장 인사해. 팀장답게 좀'] : ['자 여러분 마사장TV! 우리 인턴이 정규직이 됐어요. 박수 박수', '인사해. 이제 도망 못 간다']; }
  else { onceMark('stream'); L = U.pick([['자 여러분 마사장TV! 오늘도 그 친구 나왔어요', '채팅창 벌써 난리네. 손 좀 흔들어 줘'], [`마사장TV입니다! 오늘도 우리 ${me} 나왔어요`, '오늘도 잘 까야 된다. 부담 주는 거 아니다']]); }
  const pk = r === 'lead' ? G.flags.streamPick : null;
  if (pk && pk !== 'rbox' && PRODUCTS[pk]) L.push(`오늘은 우리 팀장이 고른 ${PRODUCTS[pk].name} 소개합니다. 랜박은 다음에 깝니다`);
  else if (pk) L.push('오늘 랜덤박스는 우리 팀장이 직접 골라 왔어요. 팀장 까 봐!');
  else L.push(`오늘 랜덤박스 새 로트 들어왔거든요? ${U.josa(me, '이', '가')} 까 봐!`);
  return L;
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
// 금요일 회식: 고른 자리는 G.flags.evHoe { d, pick }로 남아 토요일 아침 직원방 뒷얘기가 된다(office.js)
function hoePick(pick) { G.flags.hoesik = pick; G.flags.evHoe = { d: dayKey(), pick }; }
function hoesik() {
  UI.choice('금요일 회식', '사장님: 오늘 고생했다! 삼겹살 간다. 인턴도 와. 2차는 노래방이다', [
    { t: '간다. 채린 선배 옆자리로', sub: '썸 +', fn: () => { stat('crush', 10, '옆자리'); stat('team', 4); hoePick('chaerin'); endEarly('회식 자리에서 채린 선배가 고기를 계속 내 앞에 놔 줬다. 사장님은 노래방 가자고 했고, 다들 못 들은 척했다.'); } },
    { t: '간다. 사장님 옆에서 잔 채우기', sub: '신뢰 +', fn: () => { stat('trust', 6); stat('team', 2); hoePick('boss'); endEarly('사장님 옆에서 소주를 따랐다. 홈쇼핑 시절 프라이팬 팔던 얘기만 세 번 들었다. 막차 끊겨서 택시비로 일당 반이 나갔다.'); } },
    { t: '간다. 김 대리랑 고기 굽기', sub: '분위기 +', fn: () => { stat('team', 6, '고기 담당'); hoePick('kim'); endEarly('김 대리랑 집게를 하나씩 들고 고기만 구웠다. 둘 다 한 점도 못 먹었다. 김 대리가 2차는 자기가 쏜다더니 지갑을 두고 왔다.'); } },
    { t: '간다. 화장실 간다 하고 몰래 빠지기', fn: () => {
      if (Math.random() < 0.5) { stat('team', -1); hoePick('run'); endEarly('화장실 간다고 하고 가방을 들고 나왔다. 엘리베이터 문이 닫히기 직전에 사장님 목소리가 들렸다. "인턴 어디 갔냐!"'); }
      else { stat('trust', 2); stat('team', 3, '노래방 끌려감'); hoePick('caught'); endEarly('신발 신다가 사장님한테 걸렸다. "노래방 예약은 인턴이 한다!" 새벽 두 시까지 탬버린을 쳤다.'); }
    } },
    { t: '"저 약속이 있어서요"', fn: () => { stat('team', -4, '회식 빠짐'); hoePick('skip'); think('회식 빠졌다. 이제 사무실엔 나 혼자 남았다'); } },
  ]);
}
function endEarly(text) { G.flags.earlyText = text; bus.emit('endDay', 'hoesik'); }
function confession() {
  const c = N.byId.chaerin; if (!c || c.data.outside || !c.root.visible) return false;
  c.data.script = true; c.data.away = false; c.standUp();
  c.goto(0.8, 1.3, () => { c.faceAngle(0); c.say('인턴님 잠깐 얘기 좀 해요', 3); });
  msg('오채린', '퇴근하기 전에 입구 쪽으로 잠깐 올래요?');
  G.flags.confessWait = true;
  return true;
}
// 토요일 저녁 채린을 남겨 뒀다가 일이 끝나면 퇴근시킴
function chaerinHome() {
  G.flags.confessWait = false;
  const c = N.byId.chaerin; if (!c || c.data.outside) return;
  c.data.script = false;
  if (G.phase !== 'work' && !c.data.away) PE.sendStaffOut('chaerin');
}
bus.on('dirDone', (name) => { if (name === 'confess' && G.flags.confessWait) chaerinHome(); });
function confessTalk() {
  G.flags.confessWait = false; G.flags.confessDone = true; DR.done('confess');
  soon(4, chaerinHome);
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
  const again = !!onceGet('client'); onceMark('client');
  PE.walkIn(a, -2.0, 1.4, () => { a.faceAngle(0); a.say(again ? U.pick(['또 왔어요. 마 대표 안에 있죠?', '지난번 그 직원이네. 회의실 그대로죠?']) : '진수네 스튜디오 맞죠? 마 대표 뵈러 왔는데', 3.4); G.flags.clientWait = true; addTask('greet', '오 부장 회의실로 안내', { due: G.t + 15, trust: 3, failMsg: '손님을 데스크에 세워 두면 어떡하냐' }); });
}
function clientTalk() {
  G.flags.clientWait = false; progress('greet');
  const a = N.byId.client; const b = N.byId.boss;
  say('오 부장', '회의실이 어디예요? 앞장서요', 2.4);
  const seats = W.meetSeats;
  a.goto(seats[2].x, seats[2].z, () => {
    a.sit(seats[2], false);
    bus.emit('ev.clientSat', { a }); // E: office.js 회의 준비(화이트보드 낙서)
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
  const mom = PE.spawnFan({ model: 'dress', name: '손님', want: 1, patience: 120, colors: 'random' });
  mom.data.hooked = true; // 통합: 꼬마 엄마는 커피 줄(LG.HOOK.go)로 데려가지 않음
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
    UI.choice('꼬마가 라운지를 뒤집었다', '바닥에 간식이 굴러다닌다. 엄마는 폰만 보고 있다.', [
      { t: '"괜찮아요. 제가 치울게요"', fn: () => { stat('team', 1); addTask('reshelf', '바닥 간식 주워서 다시 채우기', { need: 4, trust: 2 }); } },
      { t: '"뜯은 건 가져가 주세요"', fn: () => { stat('trust', 2, '라운지 지킴'); mom.say('아니 무슨... 알았어요 가져갈게요', 3); addTask('reshelf', '바닥 간식 주워서 다시 채우기', { need: 4, trust: 2 }); } },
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
    if (G.flags.evPad === wk()) { sus += 12; notes.push('회식비 결의서가 영수증보다 칠만 원 많던데'); } // E: office.js 결재 서류
    if (G.flags.tookCard) { sus += 20; notes.push('내 시크릿 포토카드 어디 갔냐'); }
    if (G.week.stolen > 100000 && Math.random() < 0.5) { sus += 15; notes.push('중고장터에 우리 시크릿이 자꾸 올라오던데'); }
    if (notes.length) { say(BOSS, notes.join('. ') + '. 할 말 있냐?', 5); stat('sus', sus, '재고 실사'); }
    else { say(BOSS, '숫자 딱 맞네. 인턴 들어오고 처음이다 이런 거', 3.5); stat('trust', 5, '재고 정확'); }
    setTimeout(() => { if (b) b.data.script = false; bus.emit('endDay', 'audit'); }, 6000);
  }, 3500);
}

// ---------- 게임 시간으로 미루기 (선택 창이 떠 있으면 같이 멈춤) ----------
const SOON = [];
function soon(s, fn) { SOON.push({ t: s, fn }); }
function tickSoon(dt) {
  for (let i = SOON.length - 1; i >= 0; i--) { const o = SOON[i]; o.t -= dt; if (o.t <= 0) { SOON.splice(i, 1); try { o.fn(); } catch (err) { console.error(err); } } }
}
// 새 소리는 이름만 부른다. 없으면 조용히 넘어감
const snd = (n) => { const f = sfx[n]; if (typeof f !== 'function') return false; f(); return true; };
const here = (a) => !!(a && !a.gone && a.root.visible && !a.data.outside && !a.data.away);
const calm = (a) => here(a) && !a.data.hostile && !a.carried && (!a.bs || a.bs.mode === 'stand');
const near = (a, x, z, r) => U.dist2(a.pos.x, a.pos.z, x, z) < r * r;
// 그 자리 근처에서 말할 수 있는 사람들 (가까운 순)
function folks(x, z, r) {
  return N.list.filter((a) => calm(a) && !a.data.weird && !a.data.script && (a.kind === 'staff' || a.kind === 'fan') && near(a, x, z, r) && ((a.pos.z < 10) === (z < 10)))
    .sort((p, q) => U.dist2(p.pos.x, p.pos.z, x, z) - U.dist2(q.pos.x, q.pos.z, x, z));
}
function walkThen(a, x, z, maxS, fn) {
  let fired = false; const go = () => { if (fired) return; fired = true; fn(); };
  a.goto(x, z, go); soon(maxS, () => { if (!fired && !a.gone) { if (a.path) a.stop(); go(); } });
}

// ---------- 진수네 직원방 (단톡) ----------
// 직원들끼리 내 얘기를 하는 방. 내가 한 짓에 몇 마디씩 주고받는다. 30분에 네 줄까지, 한 번에 한 판씩.
if (typeof document !== 'undefined') {
  const css = document.createElement('style');
  css.textContent = '#phBody .rooms{position:sticky;top:-10px;z-index:2;display:flex;gap:6px;margin:-10px -10px 10px;padding:8px 10px;background:#f2f4f7;border-bottom:1px solid #dde1e7}'
    + '#phBody .rooms button{flex:1;border:0;border-radius:12px;padding:8px 4px;background:#e3e7ed;font:800 12.5px var(--f);color:#6b7383;cursor:pointer}'
    + '#phBody .rooms button.on{background:#1b1e24;color:#fff}'
    + '#phBody .rooms i{display:inline-flex;align-items:center;justify-content:center;min-width:17px;height:17px;margin-left:5px;padding:0 4px;border-radius:9px;background:#e03131;color:#fff;font:800 11px var(--f);font-style:normal;vertical-align:1px}';
  document.head.appendChild(css);
}
const CALLN = { boss: '사장님', park: '박 과장님', kim: '김 대리님', chaerin: '채린 씨', choi: '최 PD님', newbie: '도윤 씨' };
const CALLX = { boss: { park: '박 과장', kim: '김 대리', chaerin: '채린이', choi: '최 PD', newbie: '도윤이' }, park: { kim: '김 대리', choi: '최 PD' }, choi: { kim: '김 대리', newbie: '도윤이' } };
function callName(v, by) {
  if (!v) return '누구';
  if (CALLX[by] && CALLX[by][v.id]) return CALLX[by][v.id];
  if (CALLN[v.id]) return CALLN[v.id];
  if (v.kind === 'courier') return '택배 기사님';
  if (v.kind === 'guard') return '경비 아저씨';
  if (v.id === 'client') return '오 부장님';
  return v.data && v.data.weird && v.name ? v.name : '손님';
}
const NTH = ['', '한 번', '두 번', '세 번', '네 번', '다섯 번', '여섯 번', '일곱 번'];
const canTalk = (id) => id === 'boss' || !!N.byId[id];
const RQ = []; let rqT = 0;
function roomPick(pool, not) {
  const ids = Object.keys(pool || {}).filter((id) => canTalk(id) && not.indexOf(id) < 0 && pool[id].length);
  if (!ids.length) return null; const id = U.pick(ids); return [id, U.pick(pool[id])];
}
// kind: lines.js ROOM 이름. ctx: { v 맞은 사람, f 음식, m 금액, k 횟수 }
export function room(kind, ctx) {
  ctx = ctx || {};
  const R0 = ROOM[kind]; if (!R0 || G.phase === 'end') return false;
  const pp = PP();
  pp.rlog = (pp.rlog || []).filter((t) => G.t - t < 30 && G.t >= t);
  const left = 4 - pp.rlog.length;
  if (RQ.length || G.t < (pp.rnext || 0) || left < 2) return false;
  const v = ctx.v || null, vid = v ? v.id : null;
  const first = roomPick(R0.a, vid ? [vid] : []); if (!first) return false;
  const L = [first]; const used = [first[0]];
  if (R0.self && vid && R0.self[vid] && canTalk(vid) && Math.random() < 0.7) { L.push([vid, U.pick(R0.self[vid])]); used.push(vid); }
  const nb = Math.random() < 0.45 ? 2 : 1;
  for (let i = 0; i < nb; i++) { const r = roomPick(R0.b, used); if (!r) break; L.push(r); used.push(r[0]); }
  const fill = (s, by) => s.replace(/\{n\}/g, callName(v, by)).replace(/\{f\}/g, ctx.f || '반찬').replace(/\{m\}/g, ctx.m ? U.won(ctx.m) : '큰돈').replace(/\{k\}/g, NTH[ctx.k] || '몇 번');
  roomPush(L.slice(0, left).map((x) => [x[0], fill(x[1], x[0])]));
  pp.rnext = G.t + 20;
  return true;
}
function roomPush(list) {
  const pp = PP(); const was = RQ.length;
  for (const x of list) { RQ.push(x); (pp.rlog = pp.rlog || []).push(G.t); }
  if (!was) rqT = U.rand(1.2, 2.2);
}
function roomScript(list) { const L = list.filter((x) => canTalk(x[0])).map((x) => [x[0], x[1]]); if (L.length >= 2 && L[0][0] === list[0][0]) roomPush(L); }
// E: office.js, theme.js가 직원방 대본을 올릴 때 ([[id, 글], ...], 첫 사람이 없으면 안 올림)
export const roomLines = (list) => roomScript(list);
// 누가 뒷담을 직원방에 잘못 올림
function oopsScript() {
  const list = ROOM_OOPS.filter((s) => s.every((x) => canTalk(x[0]))); if (!list.length) return;
  const s = U.pick(list); const who = s[0][0];
  const L = s.map((x) => [x[0], x[1]]);
  L[1].push(() => { const a = N.byId[who]; if (OOPS_SAY[who] && here(a) && near(a, P.x, P.z, 14)) a.say(OOPS_SAY[who], 2.6, true); });
  roomPush(L);
}
function roomMsg(id, text) {
  text = callAs(text);
  const pp = PP(); const from = PE.STAFF[id] ? PE.STAFF[id].name : id;
  G.msgs.push({ id: G.msgSeq++, from, text, t: G.t, room: 'staff' }); if (G.msgs.length > 120) G.msgs.splice(0, G.msgs.length - 120);
  G.unread = (G.unread || 0) + 1; pp.ru = (pp.ru || 0) + 1;
  const nowMs = performance.now();
  if (nowMs - msgToastAt > 6500) { msgToastAt = nowMs; if (!snd('phoneVibe')) sfx.ping(); UI.toast('직원방 ' + from + ': ' + text, 'msg'); }
  UI.renderPhone();
}
function tickRoom(dt) {
  if (!RQ.length) return;
  rqT -= dt; if (rqT > 0) return;
  const x = RQ.shift(); roomMsg(x[0], x[1]); if (x[2]) x[2]();
  rqT = U.rand(1.6, 3.4);
}

// ---------- 사장님이 직접 봤을 때 (홈쇼핑 말투로 몰아세움) ----------
function roast(kind, own) {
  const set = own || (BOSS_ROAST[kind] && BOSS_ROAST[kind].length ? BOSS_ROAST[kind] : BOSS_ROAST.any);
  const L = U.pick(set); const b = N.byId.boss;
  if (b && here(b) && near(b, P.x, P.z, 12)) {
    if (!b.sitting) { b.face(P.x, P.z); b.gesture('Interact'); }
    L.forEach((s, i) => soon(i * 3.1, () => { if (!b.gone) b.say(s, 3, true); }));
    L.forEach((s) => UI.say(BOSS, s, 3.1));
  } else msg(BOSS, L.join(' '));
}
const CCTV_SLACK = { nap: '자냐? CCTV에 침 흘리는 거 다 나온다', bossChair: '내 의자에 앉았냐? CCTV로 다 봤다. 쿠션 꺼지면 니가 산다', chairRide: '사무실에서 의자 타고 노냐? CCTV로 보고 있다', fridge: '냉장고에서 뭐 꺼내 먹었냐? CCTV에 다 나온다', kickVend: '자판기 왜 차냐. CCTV로 다 보인다' };
function cctvSlack(k) { const s = CCTV_SLACK[k]; if (!s) return; soon(2, () => msg(BOSS, s)); stat('trust', -3, 'CCTV에 찍힘'); }

// ---------- 다른 담당이 보내는 소식 받기 ----------
bus.on('agentHit', (a, info, ko) => {
  if (!a || !info || info.chair || G.phase === 'end') return;
  const mine = info.by === 'me' || info.owner === 'me' || info.src === 'punch' || info.src === 'shove' || info.src === 'person';
  if (!mine || Math.random() > 0.55) return;
  if (a.kind !== 'staff' && !N.list.some((o) => o.kind === 'staff' && here(o) && near(o, a.pos.x, a.pos.z, 12))) return;
  const k = a.id === 'boss' ? 'hitBoss' : a.kind === 'staff' ? 'hit' : 'hitCustomer';
  soon(U.rand(1.6, 3), () => room(k, { v: a }));
  void ko;
});
bus.on('sale', (e) => {
  if (!e || G.phase === 'end') return;
  if (e.ok === false) { if (Math.random() < 0.6) soon(2, () => room('saleBad')); }
  else if ((e.total || 0) >= 45000 && Math.random() < 0.5) soon(2, () => room('saleBig', { m: e.total }));
});
bus.on('packed', (e) => { if (e && e.ok === false && Math.random() < 0.55) soon(2, () => room('packBad')); });
bus.on('boxTotal', (e) => {
  if (!e || G.phase === 'end') return;
  // desk(B)가 보냄: best는 최고 카드 시세(숫자), rare는 레어 이상 장수, bestRar는 최고 카드 등급, jackpot은 대박 박스
  const big = !!e.jackpot || e.bestRar === 'S' || e.rare === true || (typeof e.rare === 'number' && e.rare >= 3) || (e.total || 0) >= 30000;
  if (!big || Math.random() > 0.7) return;
  if (UI.UIS.stream) soon(3, () => room('boxStream'));
  else if (N.list.some((o) => o.kind === 'staff' && here(o) && near(o, P.x, P.z, 7))) soon(2.5, () => room('boxSeen'));
});
// 칸을 꽉 채우면 가끔 칭찬
bus.on('stocked', (e) => {
  if (!e || !e.full || G.phase !== 'work') return;
  const pp = PP(); if (G.t - (pp.stockT || -99) < 35 || Math.random() > 0.4) return;
  const pk = N.byId.park;
  let a = pk && calm(pk) && !pk.data.script && near(pk, P.x, P.z, 10) ? pk : null;
  if (!a) a = folks(P.x, P.z, 8).find((o) => o.kind === 'staff') || null;
  const s = a ? lineMaybe(a, 'stock') : ''; if (!s) return;
  pp.stockT = G.t;
  a.say(s, 2.8, true); if (!a.sitting && !a.path) a.face(P.x, P.z);
});

// ---------- L(oi2): 라운지 신호 (lounge.js, people.js가 보냄) ----------
// 빈 칸을 찾은 사람. 처음엔 사장님이 오피스몰 주문을 알려 줌. 우리 직원이면 할 일 하나, 직원방에는 물건마다 하루 한 번
bus.on('lounge.empty', (e) => {
  if (!e || G.phase !== 'work' || !PRODUCTS[e.p]) return;
  const a = e.who, p = e.p, pt = LG.ensure(), nm = PRODUCTS[p].name;
  if (!onceGet('lgOrder')) { onceMark('lgOrder'); soon(5, () => msg(BOSS, `라운지에 ${U.josa(nm, '이', '가')} 떨어졌다더라. 창고에 없으면 니 자리 컴퓨터 오피스몰에서 법카로 시켜. 이번 주 예산 ${U.won(pt.budget)}이다`)); }
  if (!a || a.kind !== 'staff' || a.id === 'boss') return;
  if (!hasTask('pantry')) addTask('pantry', `라운지 ${nm} 채우기`, { data: { p, n: 4 }, trust: 2, team: 2, hint: '창고에 없으면 내 자리 컴퓨터 오피스몰에서 시켜요' });
  if (pt.said[p] === dayKey() || !canTalk(a.id)) return;
  pt.said[p] = dayKey();
  soon(U.rand(3, 6), () => roomPush([[a.id, LG.roomEmpty(a.id, p)]]));
});
// 오래 빈 칸: 40분이면 동료 호감, 90분이면 사장님 신뢰까지 (물건마다 하루 한 번씩)
bus.on('lounge.long', (e) => {
  if (!e || G.phase !== 'work' || !PRODUCTS[e.p]) return;
  const nm = PRODUCTS[e.p].name;
  if (e.lv === 1) { stat('team', -2, '라운지 빈 칸'); if (Math.random() < 0.5) soon(2, () => think(`라운지 ${U.josa(nm, '이', '가')} 빈 지 꽤 됐는데`)); }
  else { stat('trust', -2, '라운지 빈 칸'); soon(2, () => msg(BOSS, U.pick([`라운지 ${nm} 언제부터 비어 있었냐? 애들이 나한테 와서 묻는다`, `${nm} 칸 빈 지 한 시간 넘었다. 라운지 담당 누구냐`]))); }
});
// 오래 비었던 걸 채우면 그걸 좋아하는 사람이 가끔 직원방에
bus.on('lounge.refill', (e) => {
  if (!e || G.phase !== 'work' || !PRODUCTS[e.p] || e.min < 20 || Math.random() > 0.45) return;
  const id = Object.keys(LG.LIKES).find((k) => LG.LIKES[k] === e.p); if (!id || !here(N.byId[id])) return;
  const nm = PRODUCTS[e.p].name;
  stat('team', 1);
  soon(U.rand(4, 8), () => roomPush([[id, U.pick([`오 ${nm} 채워졌다! 누구예요 고마워요`, `${nm} 다시 생겼네 ㅎㅎ`, `라운지 ${nm} 채운 사람 복 받으세요`])]]));
});
// 간식을 쌓아 두고 간 옆 팀
bus.on('lounge.gift', (e) => {
  if (!e || G.phase === 'end') return;
  const ks = Object.keys(e.items || {}); if (!ks.length) return;
  const nm = PRODUCTS[ks[0]].name;
  const L = [['kim', `라운지에 ${nm} 잔뜩 생겼는데 누가 사 옴?`], ['chaerin', '옆 팀에서 두고 갔대요 ㅋㅋ 워크숍 하고 남은 거래요'], ['park', '받은 만큼 나중에 우리도 챙겨 줍시다']].filter((x) => canTalk(x[0]));
  if (L.length >= 2) soon(5, () => roomPush(L));
});
// 몰래 여러 개 챙겨 간 옆 팀 (못 잡았을 때)
bus.on('lounge.hoard', (e) => {
  if (!e || G.phase === 'end' || !PRODUCTS[e.p]) return;
  const nm = PRODUCTS[e.p].name;
  const L = [['kim', `라운지 ${nm} 누가 한 번에 ${e.n}개 들고 감 ㅋㅋ`], ['choi', '옆 팀 그분 아니에요? 아까 봉지 들고 가던데'], ['park', '라운지는 우리 팀 복지입니다. 다음엔 말씀 좀 하고 가져가세요']].filter((x) => canTalk(x[0]));
  if (L.length >= 2) soon(4, () => roomPush(L));
});
// 말 걸어서 도로 내려놓게 함
bus.on('lounge.caught', () => {
  if (G.phase === 'end') return;
  stat('team', 1, '라운지 지킴');
  soon(2.5, () => think(U.pick(['하나씩만 가져가시라고 했다', '라운지를 지켰다. 별걸 다 지킨다'])));
  const c = N.byId.chaerin;
  if (c && calm(c) && near(c, P.x, P.z, 9) && Math.random() < 0.6) soon(4, () => roomPush([['chaerin', '아까 라운지 털이범 잡는 거 봤어요 ㅋㅋㅋ']]));
});
// 법카 예산 (lounge.js: 주문할 때 big/warn/over, 일요일 오전 good/weekOver/week)
bus.on('lounge.budget', (e) => {
  if (!e) return;
  const left = U.won(Math.max(0, e.budget - e.spent));
  if (e.kind === 'big') { soon(6, () => msg(BOSS, U.pick(['과자에 누가 십만 원 썼냐? 법카 내역 보고 놀랐다', '오늘 법카로 간식만 십만 원 넘게 긁었더라. 회사가 편의점이냐']))); stat('trust', -2, '간식에 돈 많이 씀'); }
  else if (e.kind === 'warn') soon(6, () => msg(BOSS, `이번 주 법카 벌써 ${U.won(e.spent)} 썼더라. 남은 건 ${left}이다. 아껴 써라`));
  else if (e.kind === 'over') { soon(6, () => msg(BOSS, U.pick(['이번 주 법카 예산 넘었다. 나머지는 니 돈으로 사라', `예산 ${U.won(e.budget)} 다 썼냐? 다음 주까지 라운지는 있는 걸로 버텨`]))); stat('trust', -3, '법카 예산 넘김'); }
  else if (e.kind === 'good') { msg(BOSS, U.pick(['이번 주 라운지 안 비고 돈도 아꼈더라. 그렇게 하는 거다', '법카 내역 봤다. 아껴 쓰면서 라운지도 안 비웠네. 잘했다'])); stat('trust', 3, '라운지 살림 잘함'); }
  else if (e.kind === 'weekOver') msg(BOSS, `이번 주 법카 ${U.won(e.spent)} 썼다. 예산 넘긴 거 다음 주엔 없다`);
  else msg(BOSS, (e.emptyMin || 0) >= 150 ? `이번 주 라운지 빈 칸이 너무 많았다. 애들이 굶었다더라` : `이번 주 법카 ${U.won(e.spent)} 썼더라. 다음 주엔 조금 더 아껴 봐라`);
});

// ---------- 딴짓 (slack.js가 보냄) ----------
const SLACK_MIN = { toilet: 10, nap: 12, bossChair: 3, chairRide: 2, sneakBox: 3 };
bus.on('slack', (e) => {
  if (!e || !e.kind || G.phase === 'end') return;
  const pp = PP(); pp.sl = pp.sl || {}; pp.slEnd = pp.slEnd || {};
  const k = e.kind, ph = e.phase, by = e.by || null;
  const x = e.x !== undefined ? e.x : P.x, z = e.z !== undefined ? e.z : P.z;
  if (ph === 'start') pp.sl[k] = G.t;
  // 땡땡이 시간 (시작부터 끝까지, 모르면 기본값)
  if ((ph === 'end' || ph === 'caught') && SLACK_MIN[k] && !(pp.sl[k] === -1 && G.t - (pp.slEnd[k] || -99) <= 3)) {
    // slack.js가 보낸 분(nap end min, toilet end min:10)이 있으면 그걸 씀
    const st = pp.sl[k]; const m = typeof e.min === 'number' ? U.clamp(e.min, 0, 60) : st > 0 ? U.clamp(G.t - st, 1, 60) : SLACK_MIN[k];
    G.s.slack += m; G.today.slackMin += m; G.week.slackMin = (G.week.slackMin || 0) + m;
    pp.sl[k] = -1; pp.slEnd[k] = G.t;
  }
  switch (k) {
    case 'kickVend': if (G.t - (pp.kick || -99) >= 1) { pp.kick = G.t; kickVend(x, z, by); } break;
    case 'fishMicrowave': if (G.t - (pp.fish || -99) >= 10) { pp.fish = G.t; fishSmell(x, z); } break;
    case 'fridge': if (ph === 'end' || ph === 'caught') fridgeAte(e, by); break;
    case 'toilet': toilet(ph); break;
    case 'nap': if (ph === 'caught') caughtNap(by); break;
    case 'bossChair': if (ph === 'caught') caughtChair(by); break;
    case 'chairRide':
      if (ph !== 'caught') break;
      if (by && by.id === 'boss') { roast('chairRide'); stat('trust', -2, '의자 타고 놂'); }
      if (by) soon(2.5, () => room('chairRide', { v: by })); else if (G.cctvLive) cctvSlack('chairRide');
      break;
    case 'vend':
      if (ph === 'end' && Math.random() < 0.12) { const a = folks(x, z, 6)[0]; const s = a ? lineMaybe(a, 'vend') : ''; if (s) a.say(s, 2.4); }
      if (ph === 'caught' && by && by.id === 'boss') by.say('음료수 뽑을 시간에 박스나 하나 더 까라', 2.6, true);
      break;
    case 'sneakBox': sneakBox(e); break;
  }
});

// ---------- 랜덤박스 몰래 까기 (main.js가 slack sneakBox로 보냄) ----------
const SNEAK_ROAST = [
  ['자 지금 이 화면 보이십니까 여러분! 회사 랜덤박스를 인턴이 직접 뜯고 계십니다!', '이거 팔 물건이야. 하나에 {p}! 니가 뜯으면 그게 다 손해야', '당장 선반에 갖다 놔. 지금 놓으면 오늘은 봐준다'],
  ['야 너 그거 뜯으려고 했지?', '시크릿 나오면 니 거고 꽝 나오면 회사 거냐? 그런 구성 없습니다', '내려놔. 두 번 말 안 한다'],
  ['어머 고객님 그 상자 결재도 안 받고 가져가시는 거예요?', '아 우리 인턴이구나. 더 나쁘네', '손 떼. 그거 오늘 방송에서 깔 거다'],
];
const SNEAK_PEER = {
  kim: ['오 몰래 까냐? 나도 하나 까 줘', '야 시크릿 나오면 반띵이다 ㅋㅋ'],
  park: ['그거 재고 장부에서 빠지는 거 알지? 난 못 본 걸로 한다', '인턴 씨 그거 숫자 안 맞으면 나까지 깨져요'],
  chaerin: ['헐 그거 까도 돼요? 뭐 나왔는지 저도 보여 줘요', '저 꾸물곰 나오면 주세요 진짜로'],
  choi: ['그걸 왜 카메라 없는 데서 까. 아깝게', '뭐 나왔냐? 레어면 내일 방송 소품으로 쓰자'],
  newbie: ['저도 하나만 까 봐도 돼요?', '와 그거 까도 되는 거였어요?'],
};
const SNEAK_CCTV = ['CCTV 봤다. 랜덤박스 왜 뜯냐? 그거 니 거야?', '방금 박스 뜯은 거 다 찍혔다. 나온 거 그대로 갖다 놔라', '랜박 뜯었냐? 카메라 돌아가는 거 몰랐어?'];
function sneakBox(e) {
  const a = e.agent || (e.by ? N.byId[e.by] : null);
  if (e.phase === 'caught') {
    // L(oi2): 가격표를 걷어서 랜덤박스 기본값으로 말함
    if (e.via === 'boss') { const pw = U.won(PRODUCTS.rbox.market); roast('sneakBox', SNEAK_ROAST.map((L) => L.map((x) => x.replace('{p}', pw)))); stat('trust', -8, '랜덤박스 뜯다 걸림'); stat('sus', 10); PT('event', { type: 'caught', kind: 'boss:sneakBox' }); return; }
    if (e.via === 'cctv') { soon(2, () => msg(BOSS, U.pick(SNEAK_CCTV))); stat('trust', -6, 'CCTV에 찍힘'); stat('sus', 15); PT('event', { type: 'caught', kind: 'cctv:sneakBox' }); return; }
    if (a && calm(a)) {
      if (!a.sitting && !a.path) a.face(P.x, P.z);
      a.say(U.pick(SNEAK_PEER[a.id] || SNEAK_PEER.kim), 2.8, true);
      stat('sus', 4);
      // 본 사람이 직원방에 흘리기도 함
      if (Math.random() < 0.45 && canTalk(a.id)) soon(U.rand(12, 25), () => roomPush([[a.id, U.pick(['인턴 방금 창고에서 랜박 뜯음 ㅋㅋㅋ', '방금 인턴이 랜덤박스 몰래 까는 거 봤어요', '인턴 손 빠르더라 랜박 순삭'])], ['boss', U.pick(['누가? 몇 개? 재고 세 본다', '그거 다 장부에 남는다 알지?'])]]));
    }
    return;
  }
  if (e.phase === 'end' && !e.via && Math.random() < 0.6) {
    const t = e.total || 0;
    soon(1.2, () => think(t >= 80000 ? '이거 팔면 오늘 일당 넘는다' : t >= 40000 ? '나쁘지 않은데? 아무도 못 봤겠지' : '꽝이다. 괜히 뜯었다'));
  }
}
// 굿즈 대장 (goods.js bookAdd가 보냄). 30마리 다 채우면 직원방이 한 번 떠듦
bus.on('bookNew', (e) => {
  if (!e || G.phase === 'end') return;
  if (e.count === 10 || e.count === 20) soon(2, () => think(e.count === 10 ? '대장 열 칸 찼다. 은근 모으는 맛 있네' : '스무 칸. 이제 없는 애들이 더 궁금하다'));
  if (e.count < 30 || G.flags.bookFull) return;
  G.flags.bookFull = true;
  const L = [['kim', '인턴 굿즈 대장 30마리 다 채웠다며? 그거 다 어디서 났냐 ㅋㅋ'], ['chaerin', '헐 다요? 저 아직 꾸물곰도 없는데'], ['park', '회사 재고 장부도 그렇게 꼼꼼하게 채워 주세요'], ['boss', '대장 다 채웠으면 이제 매출 대장도 채워 봐라']].filter((x) => canTalk(x[0]));
  if (L.length >= 2) soon(3, () => roomPush(L));
});
// 내 책상 꾸미기 (v5 deco.js가 보냄). 처음 둘 때 혼잣말, 많아지면 사장님이 딱 한 번, 시크릿을 세우면 직원방이 가끔 떠듦.
// 한 번만 한 말은 내 칸 G.deco.said에 적음(주가 넘어가도 그대로)
bus.on('decoPlace', (e) => {
  if (!e || G.phase === 'end' || !G.deco) return;
  const d = G.deco, sd = d.said || (d.said = {});
  const n = (d.items || []).filter((x) => x.slot >= 0).length + (d.goods || []).filter((x) => x.slot >= 0).length;
  if (!sd.first) { sd.first = true; soon(1, () => think(e.kind === 'goods' ? '모니터 옆에 하나 세워 두니까 좀 내 자리 같다' : '이제 좀 사람 사는 자리 같네')); return; }
  if (n >= 6 && !sd.boss) {
    sd.boss = true;
    soon(3, () => {
      const b = N.byId.boss;
      if (b && here(b) && near(b, P.x, P.z, 10)) { const L = '책상이 굿즈 창고냐? 굿즈는 창고에 둬라 창고에'; if (!b.sitting) b.face(P.x, P.z); b.say(L, 3.2, true); UI.say(BOSS, L, 3.2); }
      else msg(BOSS, `${callMe()} 자리 지나가다 봤는데 책상이 굿즈 창고냐? 굿즈는 창고에 둬라`);
    });
    return;
  }
  if (e.kind === 'goods' && e.rar === 'S' && !sd.secret) { sd.secret = true; soon(4, () => room('deskSecret')); return; }
  // R(v6): 직원방 책상 한마디는 하루 한 번까지 (G.ppl.deskRm에 그날 dayKey)
  if (n >= 3 && PP().deskRm !== dayKey() && Math.random() < 0.2) { PP().deskRm = dayKey(); soon(6, () => room('desk')); }
});
// M(v6): 사장님 사인이 돌아옴 (trade.js가 보냄). grade는 가장 좋은 등급, 0이면 반려
bus.on('signBack', (e) => {
  if (!e || G.phase === 'end') return;
  const g = e.grade | 0;
  if (g >= 10) {
    const L = [['chaerin', '인턴님 사장님 사인에 하트 있는 거 봤어요? 처음 봐요 ㅋㅋ'], ['kim', '사장님 하트 그릴 줄 아셨어요?'], ['boss', '기분 좋은 날만 그린다']].filter((x) => canTalk(x[0]));
    if (L.length >= 2) soon(3, () => roomPush(L));
  } else if (g > 0 && g <= 2 && Math.random() < 0.6) {
    const L = [['kim', '인턴 사인 굿즈에 일해라 써 있는 거 실화냐 ㅋㅋㅋ'], ['boss', '틀린 말 썼냐']].filter((x) => canTalk(x[0]));
    if (L.length >= 2) soon(3, () => roomPush(L));
  } else if (g === 0) soon(2, () => think(e.fake ? '가품이었구나. 그 팬한테 당했다' : '반려 도장이라니. 요즘 내가 그렇게 못했나'));
});
// 괴짜몬 시세 (goods.js rollMonMarket). 방송에서 뜬 괴짜몬은 꼭, 그냥 많이 오른 날은 가끔 아침 직원방에서 한마디
const MON_TALK_STREAM = [
  [['chaerin', '어제 방송 보고 {m} 찾는 사람 많대요. 디엠 계속 와요'], ['kim', '{m} 그거 창고에 몇 박스 있지 않음?'], ['boss', '있는 거 다 쇼룸에 깔아. 오늘 랜덤박스 잘 나간다']],
  [['choi', '어제 클립에 나온 {m} 조회수 터졌어요'], ['kim', '중고장터에 {m} 굿즈 벌써 두 배 붙었던데 ㅋㅋ'], ['park', '회사 재고 빼돌리는 사람 없길 바랍니다']],
  [['kim', '야 {m} 시세 미쳤다 어제 방송 효과 ㄷㄷ'], ['chaerin', '저 어제 하나 사 둘걸 그랬어요'], ['boss', '봤지? 내가 방송 괜히 하는 줄 알았냐. 오늘 박스 잘 팔아라']],
];
const MON_TALK = [
  [['kim', '중고장터 {m} 시세 왜 오름? 누가 사재기하나'], ['chaerin', '틱톡에 {m} 영상 돌던데요 ㅋㅋ']],
  [['chaerin', '{m} 아크릴 요즘 구하기 힘들대요'], ['park', '재고 문의 오면 데스크로 넘겨 주세요']],
  [['kim', '{m} 굿즈 어제보다 꽤 뛰었네'], ['choi', '다음 방송 때 {m} 나오면 대박이겠다']],
];
function monMorning() {
  GD.rollMonMarket();
  // 첫 주 월요일은 시세가 안 움직여 없음. 2주차부터 월요일은 시세가 움직이니 있되, 9:12 주 시작 대본과 10:50 사장님 외출 뒤로(weekMon)
  const hot = G.monHot; if ((G.day < 1 && wk() <= 1) || hot < 0 || !GD.MON_NAMES[hot]) return;
  const stream = G.flags.monWhy === 'stream';
  // 이어 하기로 startDay가 같은 날 또 돌면 그날 정해 둔 대로만 (시세는 rollMonMarket이 그날 것으로 되살림, 한마디는 다시 고르거나 두 번 보내지 않음)
  let mt = G.flags.monTalk;
  if (!mt || mt.d !== dayKey()) {
    const say = stream || (GD.monRate(hot) - GD.monRateY(hot) >= 0.3 && Math.random() <= 0.6);
    mt = G.flags.monTalk = { d: dayKey(), at: say ? (weekMon() ? H(11, U.ri(5, 25)) : H(9, U.ri(12, 35))) : -1, sent: false };
  }
  if (mt.at < 0 || mt.sent) return;
  const name = GD.MON_NAMES[hot], pick = U.pick(stream ? MON_TALK_STREAM : MON_TALK);
  at(mt.at, () => {
    const m2 = G.flags.monTalk; if (m2 && m2.d === dayKey()) { if (m2.sent) return; m2.sent = true; }
    const L = pick.filter((x) => canTalk(x[0])).map((x) => [x[0], x[1].replace(/\{m\}/g, name)]);
    if (L.length >= 2) roomPush(L); else msg(BOSS, `${name} 굿즈 시세 올랐다더라. 오늘 랜덤박스 잘 팔릴 거다`);
  });
}
function kickVend(x, z, by) {
  const b = N.byId.boss;
  const bossSaw = (by && by.id === 'boss') || (b && calm(b) && near(b, x, z, 10) && ((b.pos.z < 10) === (z < 10)));
  const L = folks(x, z, 10).filter((a) => !(bossSaw && a.id === 'boss')).slice(0, 2);
  L.forEach((a, i) => soon(0.3 + i * 0.9, () => { if (!calm(a)) return; if (!a.sitting && !a.path) a.face(x, z); a.say(line(a, 'kickVend'), 2.4, true); }));
  if (bossSaw) { soon(1.2, () => roast('kickVend')); stat('trust', -2, '자판기 걷어참'); }
  else if (!by && G.cctvLive) cctvSlack('kickVend');
  if (L.length && Math.random() < 0.35) soon(3, () => room('kickVend'));
}
function fishSmell(x, z) {
  PE.smell(x, z);
  const L = folks(P.x, P.z, 7).filter((a) => a.kind === 'staff');
  if (L.some((a) => a.id === 'boss')) { soon(2.5, () => roast('fish')); stat('trust', -2, '사무실 생선 냄새'); }
  if (L.some((a) => a.id !== 'boss')) { stat('team', -3, '생선 냄새'); if (Math.random() < 0.6) soon(7, () => room('fishMe')); }
  else if (Math.random() < 0.5) soon(9, () => room('fish'));
}
function toilet(ph) {
  if (ph === 'caught') return;
  const pp = PP();
  if (G.t - (pp.tlT || -99) > 12) {
    pp.tlT = G.t; pp.toilet = (pp.toilet || 0) + 1;
    if (pp.toilet >= 3 && (pp.toilet === 3 || Math.random() < 0.6)) { pp.tlPend = true; soon(8, toiletNag); }
  }
  if (ph === 'end' && pp.tlPend) soon(1.5, toiletNag);
}
function toiletNag() {
  const pp = PP(); if (!pp.tlPend) return; pp.tlPend = false;
  const pk = N.byId.park; if (!pk || pk.data.outside) return;
  const s = line(pk, 'toilet').replace(/\{k\}/g, NTH[pp.toilet] || '몇 번');
  if (calm(pk) && near(pk, P.x, P.z, 12)) { if (!pk.sitting) pk.face(P.x, P.z); pk.say(s, 3.2, true); }
  else msg('박 과장', s);
  stat('trust', -1, '화장실 너무 자주 감');
  if (Math.random() < 0.4) soon(4, () => room('toilet', { k: pp.toilet }));
}
function caughtNap(by) {
  if (by && by.id === 'boss') { roast('nap'); stat('trust', -6, '근무 중 꿀잠'); soon(5, () => room('nap')); return; }
  if (by) {
    if (!by.sitting && !by.path) by.face(P.x, P.z);
    by.say(line(by, 'nap'), 2.8, true);
    if (by.id === 'kim' || by.id === 'choi') bus.emit('pplFilm', by, 2.6);
    if (by.id === 'park') stat('trust', -2, '박 과장한테 걸림');
    if (Math.random() < 0.6) soon(3.5, () => room('nap'));
    return;
  }
  if (G.cctvLive) cctvSlack('nap');
}
function caughtChair(by) {
  if (by && by.id === 'boss') { roast('bossChair'); stat('trust', -5, '사장님 의자에 앉음'); soon(6, () => room('bossChairBoss')); return; }
  if (by) {
    if (!by.sitting && !by.path) by.face(P.x, P.z);
    by.say(line(by, 'bossChair'), 2.8, true);
    if (by.id === 'kim' || by.id === 'choi') bus.emit('pplFilm', by, 2.6);
    if (Math.random() < 0.6) soon(3.5, () => room('bossChairStaff'));
    return;
  }
  if (G.cctvLive) cctvSlack('bossChair');
}

// ---------- 냉장고 반찬 도둑 찾기 (박 과장) ----------
const HUNT = { on: false };
const fillF = (s, fr) => s.replace(/\{f\}/g, fr.f);
function fridgeAte(e, by) {
  const pp = PP();
  if (pp.fridge && !pp.fridge.done && G.t - pp.fridge.t < 5) { if (by && !pp.fridge.wit) pp.fridge.wit = by.id; return; }
  const fr = pp.fridge = { t: G.t, f: e.food || '반찬', wit: null, done: false };
  const pk = N.byId.park;
  // 주인이 바로 옆에서 봄
  if ((by && by.id === 'park') || (pk && calm(pk) && near(pk, P.x, P.z, 4))) { fr.done = true; soon(0.8, () => fridgeBusted(fr)); return; }
  if (by && by.id === 'boss') { fr.wit = 'boss'; roast('fridge'); stat('trust', -3, '냉장고 털다 걸림'); }
  else if (by) fr.wit = by.id;
  else { const w = folks(P.x, P.z, 5).find((a) => a.kind === 'staff' && a.id !== 'boss'); if (w) fr.wit = w.id; }
  if (fr.wit && fr.wit !== 'boss') { const w = N.byId[fr.wit]; soon(0.8, () => { if (!calm(w)) return; if (!w.sitting && !w.path) w.face(P.x, P.z); w.say(line(w, 'fridgeSee'), 2.8, true); }); }
  if (!fr.wit && G.cctvLive) cctvSlack('fridge');
  DR.at(G.t + U.ri(60, 130), 'fridgeHunt', () => fridgeHunt(fr), { cue: '탕비실에서 냉장고 문 쾅 닫는 소리가 난다', max: 80 });
}
function fridgeBusted(fr) {
  fr.done = true;
  const pk = N.byId.park; const s = fillF(U.pick(FRIDGE.busted), fr);
  if (pk && here(pk) && near(pk, P.x, P.z, 14)) { if (!pk.sitting) pk.face(P.x, P.z); pk.say(s, 3.2, true); }
  else msg('박 과장', s);
  stat('team', -5, '박 과장 반찬 먹음');
  soon(3, () => room('fridgeBusted', { f: fr.f }));
}
function fridgeHunt(fr) {
  const pk = N.byId.park;
  if (fr.done || G.phase !== 'work') return false;
  if (!pk || !calm(pk) || pk.data.script || pk.data.busy || pk.data.chat) { fr.tries = (fr.tries || 0) + 1; if (fr.tries < 3) DR.at(G.t + 30, 'fridgeHunt', () => fridgeHunt(fr), { max: 80 }); return false; }
  HUNT.on = true; pk.data.script = true; pk.standUp();
  const say = (a, s, d) => { if (a && !a.gone) a.say(s, d || 3, true); };
  const end = () => {
    if (!HUNT.on) return; HUNT.on = false; fr.done = true;
    if (!pk.gone) { pk.data.script = false; if (calm(pk)) { if (G.phase !== 'work') PE.sendStaffOut('park'); else { const s = PE.seatOf('park'); if (s) pk.goto(s.x, s.z, () => pk.sit(s, true)); } } }
    DR.done('fridgeHunt');
  };
  const step = (fn) => () => { if (!HUNT.on || !calm(pk) || G.phase !== 'work') { end(); return; } fn(); };
  const sus = U.shuffle(['kim', 'chaerin', 'choi', 'newbie'].map((id) => N.byId[id]).filter((a) => a && calm(a) && !a.data.script)).slice(0, 2);
  const outcome = () => {
    if (fr.wit || fr.ratted) { fridgeBusted(fr); soon(3.5, end); return; }
    if (Math.random() < 0.45) { say(pk, U.pick(FRIDGE.sus), 3); stat('team', -2, '냉장고 용의자'); soon(3.4, end); return; }
    say(pk, U.pick(FRIDGE.blameKim), 3);
    const k = N.byId.kim; soon(2.4, () => { if (here(k)) say(k, U.pick(FRIDGE.kimReply), 2.8); });
    soon(5.2, step(() => { say(pk, U.pick(FRIDGE.giveUp), 3.2); soon(3.4, end); }));
  };
  const toMe = () => walkThen(pk, P.x, P.z, 10, step(() => {
    pk.face(P.x, P.z);
    if (near(pk, P.x, P.z, 14)) say(pk, U.pick(FRIDGE.toMe), 2.8); else msg('박 과장', '인턴. 너 아까 탕비실 있었지');
    soon(2.8, step(outcome));
  }));
  const ask = (i) => {
    const s = sus[i]; if (!s || !calm(s)) { toMe(); return; }
    walkThen(pk, s.pos.x + 0.7, s.pos.z + 0.5, 9, step(() => {
      pk.face(s.pos.x, s.pos.z); say(pk, U.pick(FRIDGE.ask), 2.6);
      soon(1.6, step(() => {
        if (!calm(s)) { ask(i + 1); return; }
        if (!s.sitting && !s.path) s.face(pk.pos.x, pk.pos.z);
        if (fr.wit === s.id) { say(s, lineMaybe(s, 'rat') || line(s, 'see'), 2.8); fr.ratted = true; soon(2.2, step(toMe)); return; }
        say(s, lineMaybe(s, 'deny') || '저 아니에요', 2.6);
        soon(2.4, step(() => ask(i + 1)));
      }));
    }));
  };
  // 냉장고 문 앞에 서서 냉장고(6.3, 9.55)를 봄
  walkThen(pk, 6.3, 8.8, 9, step(() => {
    pk.face(6.3, 9.55); say(pk, fillF(U.pick(FRIDGE.start), fr), 3.2);
    room('fridgeHunt', { f: fr.f });
    soon(3.4, step(() => ask(0)));
  }));
  return null;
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
  // CCTV (부서진 카메라는 다시 켜지 않는다)
  const camDead = !!(W.cctv && W.cctv.dead);
  if (camDead) { if (G.cctvLive) { G.cctvLive = false; W.cctv.live = false; } }
  else if (!G.flags.bossIn && G.phase === 'work') {
    G.flags.cctvT -= dt;
    if (G.flags.cctvT <= 0) {
      G.cctvLive = !G.cctvLive;
      G.flags.cctvT = G.cctvLive ? U.rand(18, 32) : U.rand(G.s.sus > 40 ? 30 : 55, G.s.sus > 40 ? 70 : 120);
      if (W.cctv) W.cctv.live = G.cctvLive;
    }
  } else if (G.cctvLive) { G.cctvLive = false; if (W.cctv) W.cctv.live = false; }
  // 대화 거리 사건
  if (G.flags.gossipOn && Math.hypot(P.x - 4.8, P.z - 6.4) < 2.2) gossipTalk();
  if (G.flags.midWait) midNear();
  tickSoon(dt); tickRoom(dt);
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
      G.flags.nextBox = U.rand(90, 130) * DAYK[G.day]; // L(oi2): 라운지는 내가 시켜서 저절로 오는 상자는 드물게
      const n = Math.random() < 0.35 + G.day * 0.04 ? 2 : 1;
      for (let i = 0; i < n; i++) G.deliveries.push({ p: pickRestock(), boxes: 1, at: t });
    }
    // 기본 일 2: 라운지 이용객(L oi2, lounge.js). 출고 주문은 없앰(사무실판 C). 기본 일 둘째 줄은 coffee.js 커피 주문
    LG.minute(t, endT);
    // 택배 기사
    // 사무실판: 출고가 없어 1시, 5시 택배 수거는 오지 않는다. 시킨 택배만 들어옴
    if (G.deliveries.some((d) => d.at <= t) && !G.flags.courierOnWay && t % 10 === 0) { courier(); }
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
    if (G.flags.lunchOut && t >= (G.flags.lunchBackAt || CFG.LUNCH + 60) && t < endT) { G.flags.lunchOut = false; for (const id of ['park', 'kim', 'chaerin', 'choi', 'newbie']) { const a = N.byId[id]; if (a && a.data.outside) PE.bringStaffBack(id); } }
    // 퇴근 시간 (시간이 건너뛰어도 한 번)
    if (t >= endT && !G.flags.workEnded) {
      G.flags.workEnded = true; G.phase = 'late';
      midLate();
      msg(BOSS, G.day === 6 ? '오늘은 여기까지. 면담하자' : '퇴근 시간이다. 칼퇴할 사람은 퇴근 찍고 가라');
      for (const id of ['park', 'kim', 'choi', 'newbie']) if (N.byId[id] && !N.byId[id].data.script) PE.sendStaffOut(id);
      // 토요일엔 채린 썸이 높으면 고백하러 남는다
      const stay = G.day === 5 && (G.flags.confessWait || (G.s.crush >= 55 && !G.flags.confessDone));
      if (!stay) { if (N.byId.chaerin && !N.byId.chaerin.data.script) PE.sendStaffOut('chaerin'); }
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
    else { think('다들 나갔다. 사무실에 나 혼자다'); G.flags.lunchOut = true; G.flags.lunchBackAt = Math.max(G.t + 40, CFG.LUNCH + 60); for (const id of ['park', 'kim', 'chaerin', 'choi', 'newbie']) if (N.byId[id] && !N.byId[id].data.script) PE.sendStaffOut(id); }
  });
}

// ---------- 플레이어가 사람한테 말 걸 때 ----------
export function talk(a) {
  if (!a) return;
  if (a.data.weird) { bus.emit('weirdTalk', a); return; }
  if (G.flags.armWait && a.id === 'boss') { bus.emit('armTalk'); return; }
  if (a.id === 'boss' && G.flags.midWait && G.flags.midWait === dayKey()) return midTalk();
  if (a.kind === 'guard') { a.say(U.pick(['조용히 좀 합시다', '학생 일이나 해요', '나 여기 계속 있을 거요']), 2.4, true); return; }
  if (a.id === 'client' && G.flags.clientWait) return clientTalk();
  if (G.flags.streamWait && a.id === 'boss') return bus.emit('streamStart');
  if (a.id === 'chaerin' && G.flags.confessWait) return confessTalk();
  if ((a.id === 'kim' || a.id === 'choi') && G.flags.gossipOn) return gossipTalk();
  if (a.kind === 'courier') { a.say('서명은 사진으로 대신했어요~', 2); return; }
  if (a.kind === 'fan') { if (!LG.talkGuest(a)) a.say(U.pick(['잠깐 들렀어요', '여기 라운지 좋네요', '하나만 가져갈게요']), 2.4); return; } // L(oi2)
  const L = {
    boss: G.s.trust > 70 ? ['요즘 잘하더라. 방송 고정 한번 해 볼래?', '자 여러분 이 인턴 보이시죠? 제가 키웠습니다', '니 덕에 콜 수 올랐다. 월급은 그대로다'] : G.s.trust < 35 ? ['할 말 있으면 일로 보여 줘라', '나 지금 바쁘다. 니 얼굴 보면 더 바빠진다', '말 걸 시간에 박스 하나 더 까라'] : ['뭐. 할 일 없냐? 내가 만들어 줘?', '인턴, 커피는 아직이지?', '구독 눌렀냐? 알림 설정까지 해라', '방송 댓글 좀 달아 줘라. 칭찬으로'],
    park: ['분리수거는 습관이야. 몸에 배야 돼', '복사기 종이 다 쓰면 채워 놔. 빈 채로 두는 사람 내가 다 안다', '인턴 때 나는 주말에도 나왔어', '김 대리 따라 하지 마라. 걔는 이미 늦었어', '말 걸지 말고 메일로 보내'],
    kim: ['야 인턴, 몰래 알려 주는 건데 창고 소파는 CCTV 사각이다', '나 지금 일하는 척 중이다 말 걸지 마', '사장님 방송 조회수 떨어지면 다 우리 탓이다', '과장님 냉장고 반찬 건드리지 마라. 그 사람 진짜 끝까지 찾는다', '퇴근까지 몇 시간 남았냐 세지 마. 더 길어진다'],
    chaerin: G.s.crush > 40 ? ['인턴님 오늘 셔츠 잘 어울려요', '이따 탕비실에서 쉬어요 같이', '인턴님 오면 시안 수정도 좀 덜 짜증 나요'] : ['네? 아 무슨 일이에요?', '시안 수정만 일곱 번째예요. 사장님이 처음 거가 낫대요', '지금 폰트 고르는 중이라 예민해요 미안'],
    choi: ['방송 각 나오는 얘기 있으면 가져와', '사장님 리액션 좀 받아 줘라. 니가 웃어야 시청자가 웃어', '편집하다 사장님 얼굴만 여덟 시간 봤다. 꿈에 나온다', '너 카메라 마사지 좀 받아야겠다. 화면에서 너무 굳어 있어'],
    newbie: rank() === 'lead' ? ['팀장님 이건 어디 둬요?', '팀장님 저 오늘 잘하고 있어요?', '팀장님 점심 뭐 드세요? 따라가도 돼요?', '팀장님 회의는 언제 해요? 저 회의 한번 해 보고 싶어요'] : ['선배님 이건 어디 둬요?', '인턴이랑 신입이랑 뭐가 달라요? 월급이요?', '저 어제 사장님 방송 봤는데요... 아니에요', '선배님 여기 원래 이렇게 시끄러워요?'],
  }[a.id];
  if (L) { a.say(U.pick(L), 3); if (!a.sitting) a.face(P.x, P.z); }
}

// 동료에게 물건 건네기: 커피, 복사물
export function give(a, what) {
  // 커피는 coffee.js serve가 받음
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
  caught: { t: '횡령 들킴', bad: true, x: '일요일 오후, 사장님이 노트북을 돌려 보여 줬다. 중고장터 캡처, 법카 내역, 그리고 창고 앞을 서성이는 내 얼굴까지 있었다. "방송 15년 하면서 별사람 다 봤는데 너 같은 애는 처음이다." 그다음 주에 집으로 내용증명이 왔다. 엄마가 먼저 뜯어 봤다.' },
  fired: { t: '잘림', bad: true, x: '사장님이 "우리랑은 결이 안 맞는 것 같다"고 했다. 사실 나도 그렇게 생각하고 있었다. 사원증을 반납하고 나오는데 김 대리가 몰래 컵라면 두 개를 쥐여 줬다.' },
  myshop: { t: '내 굿즈 회사 차리기', x: '중고장터로 모은 돈에 동료들이 붙었다. 길 건너 2층에 작은 사무실을 얻었다. 사장님은 방송에서 나를 배신자라고 30분 동안 떠들었고, 그 영상이 채널 역대 조회수를 찍었다.' },
  manager: { t: '팀장 승진', x: '일주일 만에 인턴이 팀장이 됐다. 팀원은 도윤이 하나다. 사장님이 명함을 새로 파 줬는데 직함에 오타가 나 있었다.' },
  streamer: { t: '방송 고정 출연', x: '"인턴이 까 봐" 클립이 터졌다. 사장님은 다음 주부터 나를 공동 진행자로 쓰겠다고 했다. 출연료를 물어보니까 "일단 얼굴 팔리는 게 돈이다"라고 했다.' },
  romance: { t: '사내 연애', x: '토요일 밤, 채린 선배랑 같이 퇴근했다. 월요일부터 사장님이 우리 둘을 같은 프로젝트에 넣었다. 아는 건지 모르는 건지 아직도 모르겠다.' },
  hired: { t: '정규직 전환', x: '사장님이 근로계약서를 내밀었다. 연봉 칸은 사장님 엄지손가락에 가려 있었다. 그래도 서명했다. 월요일부터 진짜 막내가 된다.' },
  rupang: { t: '월급 루팡', x: '일주일 동안 창고 소파에서 보낸 시간을 합치면 반나절이 넘는다. 아무도 몰랐다. 사장님은 조용히 일하는 스타일이 마음에 든다며 인턴을 한 달 더 하자고 했다.' },
  extend: { t: '인턴 연장', x: '"한 달만 더 보자." 사장님 말에 고개를 끄덕였다. 다음 달에도 똑같은 말을 들을 것 같은 예감이 든다.' },
  legend: { t: '전설의 난동 인턴', x: '인턴이 의자를 던지는 영상이 사장님 채널 역대 조회수를 갈아 치웠다. 댓글창은 "이 회사 인턴 뭐냐"로 도배됐다. 사장님은 내 얼굴로 썸네일을 만들고 키링까지 찍었다. 월요일에 출연 계약서를 받았는데 출연료 칸이 비어 있었다.' },
  assault: { t: '폭행으로 잘림', bad: true, x: '사장님이 진단서 두 장이랑 CCTV 캡처를 책상에 올려놨다. "인턴아. 나도 방송은 좋은데 이건 아니다." 사원증을 반납하고 나오는데 경비 아저씨가 건물 밖까지 따라 나왔다.' },
  frenemy: { t: '김 대리와 앙숙에서 절친', x: '일주일 내내 서로 종이 뭉치를 던졌다. 일요일 밤 치킨집에서 김 대리가 맥주를 따르며 말했다. "너 들어오고 회사 다닐 맛 난다." 다음 주부터 둘이 같이 사장님 의자에 뽁뽁이를 깔 계획이다.' },
  evicted: { t: '사장님과 같이 쫓겨남', bad: true, x: '본사에서 라이선스를 끊는다는 메일이 왔고, 같은 날 건물주가 민원 서류를 들고 올라왔다. 해 질 무렵 사장님이랑 나는 굿즈 상자를 끌어안고 길가 연석에 나란히 앉아 있었다. 사장님이 폰을 켜더니 말했다. "인턴아 폰 좀 들어 봐. 라이브 켜자."' },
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
  // C(v5): 돈은 주를 넘어 쌓이니 몇째 주인지만큼 더 모아야 (안 그러면 2주차에 저절로 떠남)
  if (G.money >= 900000 * wk() && s.team >= 55 && s.sus < 50) return 'myshop';
  if (s.trust >= 85 && G.lv >= 4 && G.week.mistakes <= 8) return 'manager';
  if (s.hype >= 60 && s.trust >= 45) return 'streamer';
  if (G.flags.couple && s.crush >= 70) return 'romance';
  if (s.trust >= 60) return 'hired';
  if (s.slack >= 100 && s.trust >= 40 && s.sus < 40) return 'rupang';
  return 'extend';
}
// ---------- 결말 뒤에도 출근 (C, v5) ----------
// 나쁜 결말과 떠나는 결말(내 회사 차리기)은 끝. 나머지는 '다음 주도 출근하기'
const STOP = { caught: 1, fired: 1, assault: 1, evicted: 1, myshop: 1 };
export function canGoOn(id) { return !!ENDINGS[id] && !STOP[id]; }
// 결말로 정해지는 직급. 내려가지는 않는다
const RANK_OF = { hired: 'staff', streamer: 'staff', romance: 'staff', frenemy: 'staff', legend: 'staff', manager: 'lead' };
const R_ORDER = ['intern', 'staff', 'lead'];
export function rankAfter(id, cur) {
  cur = RANKS[cur] ? cur : 'intern';
  const w = RANK_OF[id] || 'intern';
  return R_ORDER.indexOf(w) > R_ORDER.indexOf(cur) ? w : cur;
}
// 2주차부터, 직급이 그대로인 결말은 다른 글 (직급별로 따로 있으면 그것, 없으면 any)
const ENDINGS_AGAIN = {
  extend: {
    intern: { t: '인턴 또 연장', x: '"한 달만 더 보자." 지난주에 들은 말을 토씨 하나 안 틀리고 또 들었다. 사장님은 내가 몇 주차인지 모르는 눈치다. 솔직히 나도 헷갈린다.' },
    staff: { t: '정규직인데 아직 막내', x: '정규직이 됐는데 사장님은 아직도 가끔 나를 인턴이라고 부른다. 면담은 "다음 주에 보자" 한마디로 끝났다. 월급은 제대로 들어왔다. 그거면 됐다.' },
    lead: { t: '팀장 자리 간신히 지킴', x: '"팀장 이름값 좀 해라." 면담은 그 말로 시작해서 그 말로 끝났다. 나오는데 도윤이가 커피를 내밀었다. 위로인지 아부인지는 모르겠다.' },
  },
  rupang: {
    staff: { t: '정규직 월급 루팡', x: '정규직이 되니까 창고 소파가 더 편해졌다. 일주일 동안 거기서 보낸 시간을 합치면 반나절이 넘는다. 사장님은 요즘 조용해서 좋다고 했다. 아직 모른다.' },
    lead: { t: '팀장 월급 루팡', x: '도윤이한테 일을 맡기고 반나절을 창고 소파에서 보냈다. 도윤이는 팀장님이 늘 회의 중인 줄 안다. 우리 회사에 회의 같은 건 없다.' },
    any: { t: '월급 루팡 계속', x: '이번 주도 창고 소파에서 보낸 시간이 반나절을 넘었다. 김 대리가 소파에 내 이름표를 붙여 놨다. 사장님은 아직 모른다. 아마도.' } },
  hired: {
    staff: { t: '정규직 자리 지킴', x: '면담은 오 분 만에 끝났다. 사장님이 "요즘 사람 구하기 힘들다"고 했다. 칭찬인지 협박인지 한참 생각하다가 그냥 칭찬으로 들었다.' },
    lead: { t: '팀장 자리 지킴', x: '사장님이 "팀장이 사원처럼 일하네"라고 했다. 칭찬인 줄 알고 웃었는데 사장님은 안 웃었다.' },
  },
  manager: { lead: { t: '팀장 연임', x: '명함을 새로 파 줬다. 지난번 오타는 고쳤는데 이번엔 전화번호가 틀렸다. 도윤이는 그 명함을 지갑에 넣고 다닌다.' } },
  streamer: { any: { t: '방송 고정 출연 계속', x: '이번 주 클립도 조회수가 터졌다. 사장님이 출연료 대신 방송 의자를 새로 사 줬다. 사장님 의자보다 한참 낮다.' } },
  romance: { any: { t: '사내 연애 계속', x: '채린 선배랑 점심 메뉴로 싸웠다. 오후에 사장님이 "둘이 무슨 일 있냐"고 물었다. 둘 다 동시에 아니라고 했다. 너무 동시에 했다.' } },
  frenemy: { any: { t: '김 대리와 앙숙 겸 절친', x: '이번 주에도 종이 뭉치가 날아다녔다. 김 대리는 내 의자에 뽁뽁이를 깔았고 나는 김 대리 마우스 밑에 테이프를 붙였다. 박 과장이 둘 다 경위서를 쓰라고 했다.' } },
  legend: { any: { t: '전설의 난동 계속', x: '사장님은 아예 "이번 주 난동" 코너를 만들었다. 썸네일은 또 내 얼굴이다. 출연료 칸은 이번에도 비어 있었다.' } },
};
// 결말 화면에 보일 것: 제목, 글, 나쁜 결말인지, 다음 주 출근 되는지, 직급 한 줄
export function endingInfo(id) {
  const e = ENDINGS[id]; if (!e) return e;
  const cur = rank(), to = rankAfter(id, cur);
  const out = Object.assign({}, e);
  const v = ENDINGS_AGAIN[id];
  // R(v6): '계속' 글(any)은 전에 같은 결말을 본 적 있을 때만. 첫 주 수습(수요일 면담)도 직급 글을 씀
  const seen = (G.career || []).indexOf(id) >= 0;
  if (v && to === cur && (wk() > 1 || cur !== 'intern')) { const a = (seen && v.any) || v[cur]; if (a) { out.t = a.t; out.x = a.x; } }
  out.goOn = canGoOn(id);
  if (out.goOn) { const r = RANKS[to]; out.line = `${to === cur ? '다음 주도' : '다음 주부터'} ${U.josa(r.name, '이에요', '예요')}. 일당 ${r.pay / 10000}만 원${to === cur ? ' 그대로' : ''}`; }
  return out;
}
// '다음 주도 출근하기'. 돈, 굿즈, 대장, 시세, 회사 레벨, 진열과 재고, 사람 사이, 책상(G.deco)은 그대로 두고
// 한 주 기록, 할 일, 결말 판정에 쓰는 표시만 새로. 신뢰는 가운데로 반쯤, 의심과 난동은 반으로, 땡땡이는 0
const WEEK_FLAGS = ['hqTotal', 'hqCalls', 'bossPushed', 'cardHidden', 'tookCard', 'riotSeen', 'armPlanned', 'armDone', 'armDay', 'monDay', 'monSnap', 'monTalk', 'ordered', 'buyAm', 'buyLow', 'doyunD', 'streamPick', 'earlyText', 'rmAm', 'rmPm', 'rmOops', 'midWait', 'rmRank', 'cardNag', 'th', 'thRate', 'bossTrip'];
export function nextWeek(id) {
  if (!canGoOn(id)) return false;
  const from = rank(), to = rankAfter(id, from), f0 = freshState();
  G.career = (Array.isArray(G.career) ? G.career : []).concat([id]);
  G.week_n = wk() + 1; G.rank = to;
  G.week = f0.week; G.today = f0.today; G.tasks = []; G.rec = []; G.history = [];
  G.orders = (G.orders || []).filter((o) => !o.shipped);
  const s = G.s;
  s.trust = Math.round(50 + (s.trust - 50) * 0.5);
  s.sus = Math.round((s.sus || 0) * 0.5); s.riot = Math.round((s.riot || 0) * 0.5);
  s.slack = 0; s.mistakes = 0;
  const F = G.flags || (G.flags = {});
  for (const k of WEEK_FLAGS) delete F[k];
  F.rankUp = from !== to ? { from, to } : null;
  if (G.ppl) G.ppl.oops = false;
  G.day = 0; G.t = CFG.DAY_START; G.phase = 'pre'; G.ended = false; G.goOn = false; G.clockIn = null; G.clockOut = false; G.morning = null;
  delete G.endingId;
  return true;
}
// 2주차부터 월요일 제목
export function mondayTitle() { const ru = G.flags.rankUp; return ru && ru.to === rank() ? RANKS[rank()].name + ' 첫 출근' : wk() + '주차 시작'; }
export function bossComment() {
  const d = G.s.trust - (G.morning ? G.morning.trust : G.s.trust);
  if ((G.today.riot || 0) >= 12) return G.s.hype >= 40 ? '오늘 사무실이 격투장이더라. 솔직히 영상은 잘 나왔다.' : '오늘 사무실이 격투장이었다며? 내일은 일만 해라.';
  // L(oi2): 라운지가 오래 비었던 날
  if ((G.today.emptyMin || 0) >= 120) return '라운지가 하루 종일 비어 있었다며? 애들이 나한테 와서 묻더라.';
  if (G.today.mistakes >= 4) return '오늘 실수 몇 개 했는지 세어 봤냐? 난 셌다.';
  if (d >= 10) return '오늘 좀 하더라? 내일도 이렇게만 해라.';
  if (d >= 3) return callAs('그럭저럭. 인턴치고는 나쁘지 않다.');
  if (d <= -10) return '오늘 너 때문에 머리 아팠다. 내일은 좀 다르겠지?';
  if (d < 0) return '할 말은 많은데 참는다. 내일 보자.';
  return '오늘 뭐 했냐? 진짜 궁금해서 묻는 거다.';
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
