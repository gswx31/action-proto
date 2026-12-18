// 주마다 다른 주 (v6 T, 사무실판 E): 2주차부터 월요일마다 이번 주 일 하나를 골라 9:30~9:50에 사장님 톡 한 줄로 알린다.
// 컬래버, 사장님 출장, 건강검진, 신입 공채 면접, 본사 감사. 일의 양은 거의 늘리지 않고 사건은 디렉터로 하나씩 들인다.
// 저장: 고른 일은 G.theme { id, label, used, wk, mon, who, hi }, 그날 정한 시각과 보냄 여부는 G.flags.th { d: dayKey, ..., w: 한 주 기록 }.
// 이어 하기 때 main.resumeAt이 G.flags를 저장본으로 바꾸므로, 나중에 도는 함수는 G.flags.th를 늘 다시 읽는다(F()).
// 섬유탈취제도 여기서 맡는다: 탕비실 조리대 위 병을 들고 고기 굽고 온 옆 사무실 양 대리에게 세 번 뿌리면 상쾌해진다(weird.js spray).
// 사무실 이벤트(결재 서류, 회의 준비, 심부름, 방송 세팅, 커피 장난 복수)는 office.js가 맡는다. main이 부르는 이 파일의 init, initWorld, onDayStart, update, context에서 같이 부른다.
import { THREE, R, W, P, G, N, U, CFG, bus } from './core.js';
import * as WO from './world.js';
import * as PE from './people.js';
import * as UI from './ui.js';
import * as ST from './story.js';
import * as DR from './director.js';
import * as WD from './weird.js';
import * as BR from './brawl.js';
import * as OF from './office.js';
import { sfx } from './audio.js';

const BOSS = '마 사장';
const H = (h, m) => h * 60 + (m || 0);
const wk = () => G.week_n || 1;
const dk = () => ST.dayKey(); // 통합: story.js dayKey 하나로 씀 (셈은 같았음)
const HK = {}; // main이 준 손에 들기 도구 { setHeld, holdMesh, clearHeld }
const X = WD.WX;
let ready = false;

// 그날 기록. 날이 바뀌면 새로 만들고 한 주 기록(w)만 넘겨 받는다. 주가 바뀌면 story nextWeek가 통째로 지운다(WEEK_FLAGS 'th')
function F() {
  let f = G.flags.th;
  if (!f || f.d !== dk()) f = G.flags.th = { d: dk(), w: (f && f.w) || {} };
  return f;
}
// 이번 주 일이 알려져서 돌고 있나
const live = () => { const t = G.theme; return !!(t && t.id && t.wk === wk() && t.label); };
const is = (id) => live() && G.theme.id === id;
const NAME = { park: '박 과장', kim: '김 대리', chaerin: '오채린', choi: '최 PD', newbie: '도윤', boss: BOSS };
// 대본 속 사람이 지금 움직여도 되나 (다른 사건에 붙잡혀 있지 않고 사무실 안에 있음)
const free = (a) => !!(a && !a.gone && a.root.visible && !a.data.script && !a.data.outside && !a.data.away && !a.data.hostile && !a.carried);

// ---------- 다섯 가지 일 ----------
// label은 HUD 날짜 옆에 붙는다(R). 폰에서는 끝 ' 주간'을 떼므로 모두 '~ 주간'으로 끝낸다
const STREAMERS = [['먹방 하는', '쩝쩝이'], ['게임 방송 하는', '도토리'], ['노래 방송 하는', '달빛소녀'], ['여행 유튜버', '길냥이'], ['그림 방송 하는', '연필깎이']];
const THEMES = {
  collab: {
    label: '컬래버 주간', rate: 1 / 1.1, front: 'streamFan',
    hi: (t) => `주말에 방송국에서 ${t.who} 만났다. 이번 주에 재밌는 거 한다. 이따 말해 줄게`,
    say: (t) => `이번 주는 ${U.josa(t.who, '이랑', '랑')} 컬래버 주간이다. 수요일에 ${t.who}가 우리 사무실에 직접 온다. 사무실 브이로그 찍는단다. 책상 좀 치워 놔라`,
  },
  trip: {
    label: '출장 주간', front: 'bossfriend',
    hi: () => '오늘 캐리어 끌고 왔다. 왜 끌고 왔는지는 이따 말한다',
    say: () => '나 내일부터 목요일까지 부산 출장이다. 금요일에 온다. CCTV는 폰으로 다 본다',
  },
  checkup: {
    label: '건강검진 주간', front: 'insurance',
    hi: () => '이번 주에 회사 건강검진 있다. 나는 벌써 배고프다',
    say: () => '이번 주는 건강검진 주간이다. 화요일 박 과장, 수요일 김 대리, 목요일 나다. 오후 2시 반에 1층 의원 간다. 그날은 아침부터 굶으니까 그 사람 앞에서 뭐 먹지 마라. 예민하다',
  },
  interview: {
    label: '면접 주간',
    hi: () => '이번 주에 신입 뽑는다. 인턴 너도 이제 선배 될 수도 있다',
    say: () => '이번 주는 신입 공채 면접 주간이다. 수요일 목요일에 지원자 온다. 오면 회의실로 안내해라. 면접은 내가 본다. 회사 욕은 하지 마라',
  },
  audit: {
    label: '감사 주간', front: 'yeller',
    hi: () => '이번 주에 본사에서 누가 온다. 넥타이 매고 올 걸 그랬다',
    say: () => '이번 주에 본사 감사 나온다. 언제 올지는 모른다. 정장 입은 사람 보이면 일하는 척이라도 해라',
  },
};
const IDS = Object.keys(THEMES);

// 월요일 아침(story weekHello보다 먼저): used에 없는 것에서 고르고, 지난주 것은 바로 다시 안 나오게. 다 쓰면 비움
function pick() {
  const th = G.theme || (G.theme = { id: '', label: '', used: [] });
  if (!Array.isArray(th.used)) th.used = [];
  // 옛 저장본의 세일, 오픈런은 사무실판에 없으니 고를 것에서 빠진다
  th.used = th.used.filter((k) => THEMES[k]);
  let pool = IDS.filter((k) => th.used.indexOf(k) < 0 && k !== th.id);
  if (!pool.length) { th.used = []; pool = IDS.filter((k) => k !== th.id); }
  const id = U.pick(pool), T = THEMES[id];
  th.used.push(id); th.id = id; th.label = ''; th.wk = wk(); th.mon = -1; th.who = '';
  if (id === 'collab') { const s = U.pick(STREAMERS); th.who = s[0] + ' ' + s[1]; }
  th.hi = T.hi(th);
  // 되풀이 줄이기: 이번 주 일에 맞는 방문객을 이번 주 앞쪽에
  if (T.front) WD.front(T.front);
}
function announce() {
  const f = F(), th = G.theme;
  if (f.anSent || !th || !th.id || th.label || !THEMES[th.id]) return false;
  f.anSent = true;
  th.label = THEMES[th.id].label;
  ST.msg(BOSS, THEMES[th.id].say(th));
  bus.emit('themeStart', { id: th.id, label: th.label });
  effects();
  return 'quick';
}
// 알린 뒤부터 도는 것 (이어 하기로 다시 불려도 같은 결과)
function effects() {
  const T = THEMES[G.theme.id];
  G.flags.thRate = (T && T.rate) || 1;
}

// ---------- 하루 ----------
export function init(h) { Object.assign(HK, h); OF.init(h); }
export function initWorld() {
  ready = true;
  SPR.mesh = null; SPR.hit = null; SPR.state = 'none'; SPR.h = null;
  placeHome();
  OF.initWorld();
}
const DAY = {
  collab(f) { if (G.day === 2) collabDay(f); },
  trip(f) { tripDay(f); },
  checkup(f) { checkupDay(f); },
  interview(f) { ivDay(f); },
  audit(f) { auditReview(f); if (AU_WIN[G.day]) auditDay(f); },
};
// main startDayFlow: ST.startDay() 다음, WD.onDayStart() 다음
export function onDayStart() {
  if (!ready) return;
  OF.onDayStart();
  SLK.kind = ''; coT = 20; hgT = 8; tick1 = 0; lastMin = -1;
  if (SPR.state !== 'none') placeHome();
  const th = G.theme;
  // 옛 저장본에서 이번 주 일이 세일이나 오픈런이면 이번 주는 일 없이 지나감
  if (th && th.id && !THEMES[th.id]) { th.id = ''; th.label = ''; }
  if (wk() > 1 && G.day === 0 && (!th || th.wk !== wk())) pick();
  if (!G.theme || !G.theme.id || G.theme.wk !== wk()) { G.flags.bossTrip = false; return; }
  const f = F();
  // 알림: 월요일 9:30~9:50 (월요일에 못 했으면 다음 날 같은 때)
  if (!G.theme.label) {
    if (f.anAt === undefined) f.anAt = H(9, U.ri(30, 50));
    if (!f.anSent) DR.at(f.anAt, 'theme', announce, { cue: 'msg', rest: 4 });
    G.flags.bossTrip = false;
    return;
  }
  effects();
  const fn = DAY[G.theme.id]; if (fn) fn(f);
}
let tick1 = 0, lastMin = -1;
export function update(dt) {
  if (!ready) return;
  OF.update(dt);
  // 탈취제: 모델이 늦게 오면 그때 놓고, 손에서 사라졌으면(하루 끝, 다른 데서 비움) 탕비실로
  if (SPR.state === 'held' && P.held !== SPR.h) placeHome();
  tick1 += dt; if (tick1 < 1) return; tick1 = 0;
  if (SPR.state === 'none') placeHome();
  if (!live()) return;
  perSec();
  const m = Math.floor(G.t || 0); if (m !== lastMin) { lastMin = m; perMin(); }
}
function perSec() {
  const id = G.theme.id;
  if (id === 'collab') collabSec();
  else if (id === 'checkup') checkupSec();
  else if (id === 'audit') auditSec();
}
function perMin() {
  const id = G.theme.id;
  if (id === 'trip') tripMin();
  else if (id === 'checkup') checkupMin();
}

// ---------- 컬래버 ----------
// 월~수 낮에 직원들이 지나가며 수군거리고, 수요일 11시쯤 방송인이 사무실 브이로그를 찍으러 온다
const CO_TALK = ['수요일에 {w} 진짜 와요? 사인 받아야지', '{w} 구독 눌렀어요. 사장님 몰래', '{w} 오면 저 뒤에 슬쩍 나와도 돼요?', '사무실 브이로그면 내 책상도 나오나? 치워야겠다', '{w} 실물 보면 나 말 못 할 것 같아'];
let coT = 20;
function collabSec() {
  if (G.phase !== 'work' || G.day > 2 || --coT > 0) return;
  coT = U.ri(40, 70);
  const f = F(), said = f.coSaid || (f.coSaid = []);
  const a = N.list.find((o) => o.kind === 'staff' && o.id !== 'boss' && said.indexOf(o.id) < 0 && free(o) && U.dist2(o.pos.x, o.pos.z, P.x, P.z) < 12);
  if (!a) return;
  said.push(a.id);
  a.say(U.pick(CO_TALK).replace('{w}', G.theme.who.split(' ').pop()), 2.8, true);
}
// 수요일 11시쯤 상대 방송인이 사무실에 온다 (weird SLOTS 10:40을 피함)
function collabDay(f) {
  if (f.coAt === undefined) f.coAt = H(11, U.ri(5, 35));
  if (f.coSent) return;
  DR.at(f.coAt, 'weird:collab', () => {
    if (G.phase !== 'work' || F().coSent) return false;
    const d = CO_DEF; d.name = G.theme.who.split(' ').pop();
    d.enter = [`안녕하세요~ 컬래버 왔습니다! ${G.theme.who}예요`, `여기가 마진수 사장님 사무실이구나! ${d.name}예요 반가워요~`];
    if (!WD.spawnGuest('collab')) return false;
    F().coSent = true; return null;
  }, { cue: 'door', max: 40, when: WD.free });
}
const CO_DEF = {
  name: '방송인', model: 'dress', colors: 'random', speed: 1.45, gait: 'bouncy', spot: [0.6, 2.2], patience: 30,
  props: [['selfie']],
  enter: ['안녕하세요~ 컬래버 왔습니다!'],
  chat: ['구독자분들 여기 보이세요?', '여기가 방송에서 보던 그 사무실이에요', '(셀카봉을 이리저리 돌린다)', '탕비실 구경해도 돼요?', '와 사장님 책상 진짜 크다'],
  lines: { hit: ['어머 지금 방송 중이에요!', '이거 다 찍히고 있어요!'], down: ['꺅! 내 셀카봉!'], up: ['이거 그대로 나가요...'], out: ['컬래버 끝이에요 이제!'] },
  pers: { size: 0.95, guts: 0.3, style: 'flee' },
  talk(a) { coTalk(a); },
  hit(a) { if (!a.data.hurt) { a.data.hurt = true; ST.stat('hype', 6, '컬래버 방송 사고'); ST.stat('trust', -6); } return null; },
  recover(a) { if (a.data.hurt) { X.say(a, '컬래버는 없던 걸로 할게요...'); X.finish(a, '맞고 감'); } else X.idle(a); },
  ignored(a) { X.say(a, '바쁘신가 보다~ 사무실만 찍고 갈게요!'); ST.stat('hype', 2); X.finish(a, '혼자 찍음'); },
};
WD.register('collab', CO_DEF);
function coTalk(a) {
  X.choice(a, G.theme.who || '방송인', '"사무실 브이로그 찍으러 왔어요! 인턴님 하루 일과 좀 따라다녀도 돼요?"', [
    { t: '같이 영상 찍는다', fn: () => { X.say(a, '자 여러분 여기가 그 사무실이에요! 인턴님 손 한번 흔들어 주세요~', 3.4); sfx.shutter(); ST.stat('hype', 8, '컬래버 영상'); X.finish(a, '같이 찍음'); } },
    { t: '사장님께 안내한다', fn: () => coBoss(a) },
    { t: '라운지 간식을 하나 챙겨 드린다', fn: () => {
      const p = X.takeSnack();
      X.say(a, p ? '어머 저 주시는 거예요? 방송에서 자랑할게요!' : '라운지가 텅 비었네요 ㅋㅋ 마음만 받을게요!', 3);
      ST.stat('hype', p ? 5 : 1, '컬래버 선물'); X.finish(a, '선물');
    } },
  ]);
}
function coBoss(a) {
  const b = X.bossHere();
  if (!b) { ST.msg(BOSS, '나 밖이다. 사진 많이 찍어 두라고 해라. 다음 방송에 같이 나오자고 하고'); X.say(a, '사장님 안 계시구나~ 그럼 다음 방송에서 봬요!'); ST.stat('hype', 3); X.finish(a, '사장님 없음'); return; }
  a.data.busy = true; a.stop();
  b.data.script = true; b.standUp(); b.say('어이구 우리 컬래버 파트너님! 제가 바로 그 마진수입니다~', 3.2, true);
  b.goto(a.pos.x + 0.8, a.pos.z + 0.3, () => { b.face(a.pos.x, a.pos.z); a.face(b.pos.x, b.pos.z); X.say(a, '사장님 실물 처음 봬요! 같이 한 장만요!', 3); sfx.shutter(); });
  setTimeout(() => {
    if (!a.gone && !a.data.done) { ST.stat('hype', 6, '사장님과 컬래버 사진'); ST.stat('trust', 3, '손님 안내'); X.finish(a, '사장님'); }
    setTimeout(() => { if (!b.gone) { b.data.script = false; BR.resume(b); } }, 2500);
  }, 7000);
}

// ---------- 사장님 출장 ----------
// 화~목은 G.flags.bossTrip이 켜져 story bossIn()이 사장님을 들이지 않는다. 그래서 그동안 G.flags.bossIn은 false로 남고 CCTV가 돈다
const TRIP_AM = { 2: '아 나 부산이지. 오늘 방송은 영상통화로 붙는다. 3시 전에 카메라 켜 놔라', 3: '나 없으니까 오 부장은 니가 받아라. 커피는 진하게 타라' };
const CC_SLACK = {
  chairRide: '지금 의자 타는 거 다 보인다', nap: '자냐? 휴게소 화면에 다 보인다', bossChair: '내 의자에서 내려와라. 폰으로 다 보인다',
  fridge: '냉장고 앞에서 뭐 하냐. 그거 박 과장 거다', vend: '자판기 앞에 그만 서 있어라', kickVend: '자판기 차지 마라. 그거 빌린 거다',
  fishMicrowave: '전자레인지에 생선 돌렸냐? 화면 너머로도 냄새 난다', sneakBox: '창고에서 뭐 뜯냐? 다 보인다',
};
const CC_IDLE = ['사무실 잘 돌아가냐. 휴게소에서 CCTV 보고 있다', '화면이 끊겨서 잘 안 보인다. 그래도 보고 있다', '방금 라운지에서 누가 과자 세 봉지 들고 가는 거 같은데? 아니면 됐고', '거래처 미팅 중인데 CCTV 켜 놨다. 다들 손 한번 흔들어 봐라', '부산은 비 온다. 거기는 일 잘하고 있냐'];
const CC_SOFA = '창고 소파에 누가 누워 있는 거 같은데? 거기 CCTV 안 보인다고 누가 그러더냐';
const SLK = { kind: '' }; // 지금 하고 있는 딴짓 (bus 'slack' start~end)
function tripDay(f) {
  const away = G.day >= 1 && G.day <= 3;
  G.flags.bossTrip = away;
  if (away) {
    if (!f.cc) { const n = U.ri(2, 3), win = [[H(10, 0), H(11, 50)], [H(13, 10), H(14, 40)], [H(15, 10), H(16, 50)]]; f.cc = []; for (let i = 0; i < n; i++) f.cc.push(U.ri(win[i][0], win[i][1])); f.ci = 0; }
    // 수요일 3시 방송은 영상통화로 (story PLAN 수요일의 사장님 방송은 bossTrip이면 안 넣음)
    if (G.day === 2 && !f.stDone) DR.at(H(14, 52), 'stream:trip', tripStream, { now: true, cue: 'phone', max: 45 });
  }
  if (G.day === 4 && !f.gift) DR.at(H(9, 20), 'theme', tripGift, { cue: 'msg' });
}
function tripMin() {
  if (!G.flags.bossTrip) return;
  const f = F(), t = G.t || 0;
  if (!f.am && TRIP_AM[G.day] && t >= CFG.DAY_START + 4) { f.am = true; ST.msg(BOSS, TRIP_AM[G.day]); }
  if (G.phase !== 'work' || !f.cc || f.ci >= f.cc.length || t < f.cc[f.ci]) return;
  if (DR.busy()) { f.cc[f.ci] = t + 3; return; } // 사건 중이면 조금 미룸
  f.ci++;
  // 딴짓이 걸리는 건 CCTV가 켜져 있을 때뿐. 아니면 그냥 떠보는 톡
  if (SLK.kind && CC_SLACK[SLK.kind] && G.cctvLive) { ST.msg(BOSS, CC_SLACK[SLK.kind]); ST.stat('trust', -1, '출장 중 CCTV'); }
  else if (P.sit === 'sofa') ST.msg(BOSS, CC_SOFA);
  else ST.msg(BOSS, U.pick(CC_IDLE));
}
function tripStream() {
  const f = F(); if (f.stDone) return false; f.stDone = true;
  UI.choice('사장님 영상통화', '사장님: 부산에서 방송 붙는다! 인턴, 랜덤박스 하나 들고 카메라 앞에 서라', [
    { t: '랜덤박스 깐다 (회사 재고)', fn: () => { G.flags.streamWait = true; bus.emit('remoteStream'); } },
    { t: '"지금 커피 내리는 중이에요"', fn: () => { ST.stat('hype', -2); ST.msg(BOSS, '...알았다. 오늘은 나 혼자 휴게소에서 떠든다'); DR.done('stream'); } },
  ]);
  return null;
}
function tripGift() {
  const f = F(); if (f.gift) return false; f.gift = true;
  ST.msg(BOSS, '부산 어묵 사 왔다. 탕비실에 뒀다. 한 사람에 두 개씩이다. 세어 놨다');
  ST.stat('team', 2, '사장님 선물');
  setTimeout(() => ST.msg('김 대리', '사장님 어묵 진짜 세어 놓으셨음 ㅋㅋ 봉지에 이름까지 써 있다'), 12000);
  return 'quick';
}
bus.on('slack', (e) => {
  if (!e || !e.kind) return;
  if (e.phase === 'start') SLK.kind = e.kind; else if ((e.phase === 'end' || e.phase === 'caught') && SLK.kind === e.kind) SLK.kind = '';
  if (e.phase === 'start' && is('audit')) auditSlack(e);
});

// ---------- 건강검진 (화 박 과장, 수 김 대리, 목 사장님) ----------
// 그날 검진 받는 사람은 아침부터 굶어서 예민하다. 가까이 가면 배고프다고 투덜대고, 먹을 걸 들고 다가가면 한 소리 한다.
// 11시쯤 탕비실 컵라면 냄새 사건(톡), 2시 반에 1층 의원 갔다가 3시 반에 돌아온다. 금요일 아침 직원방에 검진 결과.
// 기록: F().ck { st: 'fast'|'out'|'done', am, sent, ramen: { st, until }, food, cof }
const CK_WHO = { 1: 'park', 2: 'kim', 3: 'boss' };
const CK_OUT = H(14, 30), CK_BACK = H(15, 30);
const CK_AM = {
  park: '오늘 검진이라 금식 중입니다. 제 앞에서 뭐 드시지 마세요. 진심입니다',
  kim: '나 오늘 검진이라 어제 저녁 9시부터 굶었다. 내 앞에서 과자 봉지 뜯으면 운다',
  boss: '나 오늘 검진이다. 아침도 점심도 없다. 오늘은 말 시키지 마라',
};
const HANGRY = {
  park: ['...말 걸지 마세요. 지금 혈당이 없습니다', '어제 저녁부터 물만 마셨습니다', '배에서 소리 난 거 못 들은 걸로 해 주세요', '검진 끝나면 국밥 두 그릇 먹을 겁니다', '모니터 글씨가 다 밥알로 보입니다'],
  kim: ['배고파서 모니터가 돈가스로 보여', '인턴아 나 대신 검진 받아 줄래? 피만 뽑으면 돼', '아 순대국 생각난다', '물도 조금만 마시래. 이게 사람이 할 짓이냐', '누가 탕비실에서 뭐 데우냐? 냄새 다 난다'],
  boss: ['배고프니까 오늘은 말 시키지 마라', '먹방 하던 시절 생각난다. 그때가 좋았다', '누가 커피 냄새 풍기냐. 나 지금 커피도 못 마신다', '검진 끝나면 고기 먹으러 간다. 니가 집게 잡아라', '아 배고파서 목소리가 안 나온다. 이건 방송 사고다'],
};
const FOOD_SAY = { park: '그거 들고 제 앞에 오지 마세요', kim: '야 그거 치워. 나 진짜 운다', boss: '그거 들고 내 앞에서 알짱대지 마라. 일부러 그러냐' };
const CK_BACK_SAY = { park: '검진 끝났습니다. 수면 내시경 했더니 아직 좀 몽롱합니다', kim: '살았다! 끝났다! 인턴아 나 지금 뭐든 먹을 수 있어', boss: '검진 끝났다. 수면 내시경 했는데 안 잤다. 의사가 신기하단다' };
// 라운지 간식과 음료 (L이 정한 이름을 모두 알 수는 없어서 넉넉히. 생수는 뺌)
const FOODS = ['ramen', 'snack', 'coffee', 'choco', 'chocobar', 'cola', 'zerocola', 'energy', 'cookie', 'chips', 'bread', 'juice', 'donut', 'cupnoodle'];
let hgT = 8;
function ck() { const f = F(); return f.ck || (f.ck = { st: 'fast' }); }
function ckAgent(who) { return N.byId[who] || null; }
function checkupDay(f) {
  const who = CK_WHO[G.day];
  if (who && !f.rmSent) {
    if (f.rmAt === undefined) f.rmAt = H(11, U.ri(5, 35));
    DR.at(f.rmAt, 'theme:ramen', ramenStart, { cue: 'msg' });
  }
  if (G.day === 4 && !f.ckRes) DR.at(H(9, 40), 'theme', ckResult, { cue: 'msg' });
}
function checkupSec() {
  const who = CK_WHO[G.day]; if (!who || G.phase !== 'work') return;
  const c = ck(); if (c.st !== 'fast') return;
  const a = ckAgent(who); if (!a || a.gone || !a.root.visible || a.data.outside || a.data.hostile) return;
  if (U.dist2(a.pos.x, a.pos.z, P.x, P.z) > 9) return;
  // 먹을 걸 들고 다가가면 한 번 한 소리
  const h = P.held;
  if (!c.food && h && (h.k === 'cup' || (h.k === 'item' && FOODS.indexOf(h.p) >= 0))) {
    c.food = true; a.say(FOOD_SAY[who], 2.8, true);
    if (who === 'boss') ST.stat('trust', -1, '금식 중에 음식'); else ST.stat('team', -1, '금식 중에 음식');
    return;
  }
  if (--hgT > 0) return;
  hgT = U.ri(40, 70);
  a.say(U.pick(HANGRY[who]), 2.8, true);
}
function checkupMin() {
  const who = CK_WHO[G.day]; if (!who) return;
  const c = ck(), t = G.t || 0;
  if (!c.am && t >= CFG.DAY_START + 4) { c.am = true; ST.msg(NAME[who], CK_AM[who]); }
  if (c.ramen && c.ramen.st === 'wait' && t > c.ramen.until) {
    c.ramen.st = 'late';
    ST.msg(NAME[who], who === 'boss' ? '아직도 라면 냄새 난다. 됐다 내가 참는다' : '...아직 냄새 나요. 그냥 참을게요');
    if (who === 'boss') ST.stat('trust', -1); else ST.stat('team', -1);
  }
  if (G.phase !== 'work') return;
  if (c.st === 'fast' && t >= CK_OUT && t < CK_BACK) ckGo(c, who);
  else if (c.st === 'out' && t >= CK_BACK) ckBack(c, who);
}
function ckGo(c, who) {
  if (who === 'boss') {
    const b = N.byId.boss;
    if (G.flags.bossIn && free(b) && ST.bossOut) { b.say('검진 간다. 1층이다. 금방 온다', 2.8, true); ST.bossOut(); c.sent = true; }
    c.st = 'out'; return;
  }
  const a = ckAgent(who);
  if (!free(a)) return; // 다른 일 하는 중이면 다음 분에 다시
  a.standUp(); a.say('검진 다녀올게요. 1층이에요', 2.4, true);
  PE.sendStaffOut(who); c.sent = true; c.st = 'out';
}
function ckBack(c, who) {
  c.st = 'done';
  if (who === 'boss') {
    if (c.sent && ST.bossIn) ST.bossIn();
    ST.msg(BOSS, CK_BACK_SAY.boss);
    return;
  }
  const a = ckAgent(who);
  if (c.sent && a && a.data.outside) PE.bringStaffBack(who, (x) => { if (!x.gone) x.say(CK_BACK_SAY[who], 3, true); });
  else ST.msg(NAME[who], CK_BACK_SAY[who]);
}
// 11시쯤: 탕비실에서 누가 컵라면을 먹는다. 굶는 사람이 톡으로 살려 달란다. 탈취제를 들고 탕비실에서 뿌리면 해결
const RAMEN_EATER = { park: '김 대리', kim: '최 PD', boss: '김 대리' };
function ramenStart() {
  const f = F(), who = CK_WHO[G.day]; if (!who || f.rmSent) return false;
  f.rmSent = true;
  const c = ck(); if (c.st !== 'fast') return false;
  const eater = RAMEN_EATER[who];
  const text = who === 'boss'
    ? `${eater}가 탕비실에서 컵라면 먹는다. 냄새가 내 자리까지 온다. 나 오늘 굶는 거 알면서. 탕비실에 탈취제 있지? 그거 좀 뿌려라`
    : `${eater}가 탕비실에서 컵라면 먹어요. 냄새 때문에 죽겠어요. 조리대에 탈취제 있잖아요. 그거 좀 뿌려 주세요`;
  ST.msg(NAME[who], text, ['뿌리고 올게요', '"조금만 참으세요"'], (i) => {
    const r = c.ramen = { st: 'no', until: 0 };
    if (i === 0) { r.st = 'wait'; r.until = (G.t || 0) + 15; return; }
    setTimeout(() => ST.msg(NAME[who], who === 'boss' ? '니도 굶어 봐라. 그런 소리 나오나' : '인턴님은 안 굶어 봐서 몰라요'), 2500);
    if (who === 'boss') ST.stat('trust', -1); else ST.stat('team', -1);
  });
  return 'quick';
}
// 탕비실(조리대 근처)에서 탈취제를 뿌렸나
function ramenSpray() {
  if (!is('checkup')) return false;
  const who = CK_WHO[G.day], c = who ? F().ck : null;
  if (!c || !c.ramen || c.ramen.st !== 'wait' || U.dist2(P.x, P.z, SPR_HOME.x, SPR_HOME.z) > 12) return false;
  c.ramen.st = 'done';
  UI.say('나', '칙칙. 라면 냄새 위에 라벤더 향을 덮었다', 2.2);
  setTimeout(() => ST.msg(NAME[who], who === 'boss' ? '좀 낫다. 근데 이제 라벤더 라면 냄새가 난다' : '살았어요. 근데 이제 라벤더 라면 냄새가 나요 ㅋㅋ'), 3000);
  if (who === 'boss') ST.stat('trust', 2, '라면 냄새 잡음'); else ST.stat('team', 2, '라면 냄새 잡음');
  return true;
}
// 금요일 아침: 직원방에 검진 결과
function ckResult() {
  const f = F(); if (f.ckRes) return false; f.ckRes = true;
  if (ST.roomLines) ST.roomLines([
    ['kim', '검진 결과 나왔다. 나 키가 1센티 줄었대'],
    ['park', '저는 간 수치가 좀 높답니다. 회식 때문입니다'],
    ['boss', '나는 다 정상이다. 의사가 목청이 아주 좋단다'],
    ['kim', '사장님 그건 검진 항목이 아니에요 ㅋㅋ'],
  ]);
  return 'quick';
}
// 굶는 사람에게 커피: C의 커피 바가 보내는 'coffee.serve'에 실린 받는 사람만 본다
function whoOf(e) {
  if (!e) return null;
  const w = e.who || e.to || e.target || e.agent || e.id;
  return typeof w === 'string' ? w : w && w.id ? w.id : null;
}
bus.on('coffee.serve', (e) => {
  if (!is('checkup')) return;
  const who = CK_WHO[G.day]; if (!who || whoOf(e) !== who) return;
  const c = ck(), a = ckAgent(who);
  const sayIt = (s) => { if (a && !a.gone && a.root.visible) a.say(s, 2.8, true); else ST.msg(NAME[who], s); };
  if (c.st === 'fast' || c.st === 'out') {
    if (c.cof) return; c.cof = 1;
    setTimeout(() => sayIt(who === 'boss' ? '나 금식이다. 이거 나 약 올리는 거냐' : '저 금식이라니까요... 냄새만 맡을게요'), 1500);
    if (who === 'boss') ST.stat('trust', -1, '금식 중에 커피'); else ST.stat('team', -1, '금식 중에 커피');
  } else if (c.cof !== 2) {
    c.cof = 2;
    setTimeout(() => sayIt(who === 'boss' ? '이거다. 하루 종일 이것만 기다렸다' : '이거지! 하루 종일 이것만 기다렸어요'), 1500);
    if (who === 'boss') ST.stat('trust', 1); else ST.stat('team', 2, '검진 끝 커피');
  }
});

// ---------- 신입 공채 면접 (수, 목) ----------
// 지원자가 문으로 들어와 기다린다. 회의실로 안내하면 사장님이 면접을 본다. 솔직하게 말해 주면 돌아갈 수도 있다.
// 다음 날 아침 사장님이 결과를 톡으로. 기록: F().w.iv { [day]: { r, calm, honest, rv } }
const IV_WIN = { 2: [H(11, 5), H(11, 35)], 3: [H(15, 20), H(15, 50)] };
const IV_WHO = {
  2: {
    name: '지원자 정다운', model: 'casual', colors: { White: '#f1f3f5', Red_Dark: '#2b3440', LightBlue: '#1f2328' }, gait: 'shuffle', speed: 1.1, stay: 0.45,
    enter: ['아, 안녕하세요! 면접 보러 온 정다운입니다!', '저 면접 보러 왔는데요... 여기 맞죠?'],
    chat: ['(이력서를 몇 번이나 다시 본다)', '(넥타이를 고쳐 맨다)', '괜찮아 괜찮아 할 수 있어', '(손바닥을 바지에 닦는다)'],
    ask: '"저 면접 보러 왔는데요... 사장님 무서우세요?"',
    calmT: '긴장 풀라고 말을 건다', calmSay: '아 진짜요? 사장님이 방송이랑 똑같으세요? 조금 덜 떨려요',
    honestSay: '사장님이 방송 켜면 갑자기 끌려 나가요. 커피는 하루에 열 잔 타요',
    stayLine: '...그래도 재밌을 것 같아요. 면접 볼게요!',
    meet: [['b', '긴장 풀어요. 우리 회사 오면 뭐 하고 싶어요?'], ['a', '시키시는 건 다 하겠습니다!'], ['b', '좋아요. 커피는 탈 줄 알아요?'], ['a', '...배우겠습니다!']],
  },
  3: {
    name: '지원자 한결', model: 'boss', colors: { Suit: '#1f2a44', Tie: '#e8c547', White: '#f8f9fa' }, gait: 'swagger', speed: 1.3, stay: 0.85,
    enter: ['안녕하십니까! 마진수 사장님 구독자 1호 한결입니다!', '면접 보러 왔습니다! 오늘 제가 제일 잘할 겁니다'],
    chat: ['(사장님 성대모사를 연습한다) 자 여러분~', '여기가 방송에 나오던 그 사무실이구나', '(사무실을 휴대폰으로 찍는다)', '인턴님 저 붙으면 제 선배님이시네요'],
    ask: '"선배님! 사장님 방송에서 보던 거랑 실제로 똑같아요?"',
    calmT: '"면접 때 성대모사는 하지 마세요"', calmSay: '에이 그게 제 무기인데요? 알겠어요 참아 볼게요',
    honestSay: '방송이랑 똑같아요. 아니 더 시끄러워요. 그리고 커피는 인턴이 다 타요',
    stayLine: '더 좋은데요? 저 여기 꼭 붙을 거예요!',
    meet: [['b', '자기소개 해 봐요'], ['a', '(사장님 목소리로) 자 여러분~ 한결입니다~'], ['b', '...그거 내 거다'], ['a', '죄송합니다! 근데 똑같죠?']],
  },
};
const IV_DEF = {
  name: '지원자', model: 'casual', colors: 'random', speed: 1.2, spot: [-1.0, 2.4], patience: 30,
  enter: ['면접 보러 왔습니다'], chat: ['(이력서를 다시 본다)'],
  lines: { hit: ['면접 보러 왔는데 왜 때려요!', '이것도 면접이에요?'], down: ['이력서가...!'], up: ['저 그냥 갈게요...'], out: ['다른 회사 붙을 거예요!'] },
  pers: { size: 0.95, guts: 0.3, style: 'flee' },
  talk(a) { ivTalk(a); },
  hit(a) { if (!a.data.hurt) { a.data.hurt = true; ST.stat('trust', -6, '지원자를 때림'); ST.stat('hype', 3, '면접 사고'); } return null; },
  recover(a) { if (a.data.hurt) { X.say(a, '여기 안 다닐래요...'); X.finish(a, '맞고 감'); } else X.idle(a); },
  ignored(a) { X.say(a, '저 혼자 회의실 찾아볼게요...', 2.6); X.finish(a, '혼자 감'); },
  kick(a) { X.say(a, '네...? 면접 보러 왔는데요...', 2.6); X.finish(a, '내보냄'); },
  after(a, how) {
    const r = ivRec(); if (r.r) return;
    r.r = how === '면접' ? 'guide' : how === '돌아감' ? 'left' : how === '혼자 감' ? 'alone' : how === '맞고 감' ? 'hit' : 'kick';
  },
};
WD.register('applicant', IV_DEF);
function ivRec() { const w = F().w, m = w.iv || (w.iv = {}); return m[G.day] || (m[G.day] = { r: '', calm: false, honest: false }); }
function ivDay(f) {
  ivReview(f);
  const win = IV_WIN[G.day]; if (!win) return;
  if (f.ivAt === undefined) f.ivAt = U.ri(win[0], win[1]);
  if (f.ivSent) return;
  DR.at(f.ivAt, 'weird:iv', () => {
    const ff = F(); if (G.phase !== 'work' || ff.ivSent) return false;
    const p = IV_WHO[G.day]; if (!p) return false;
    Object.assign(IV_DEF, { name: p.name, model: p.model, colors: p.colors, gait: p.gait, speed: p.speed, enter: p.enter, chat: p.chat });
    if (!WD.spawnGuest('applicant')) return false;
    ff.ivSent = true; return null;
  }, { cue: 'door', max: 45, when: WD.free });
}
function ivTalk(a) {
  const p = IV_WHO[G.day] || IV_WHO[2];
  if (a.data.ivIn) { X.say(a, '면접 중이에요...!', 1.8); return; }
  const opts = [{ t: '회의실로 안내한다', fn: () => ivGuide(a, p) }];
  if (!a.data.calm) opts.push({ t: p.calmT, fn: () => { a.data.calm = true; ivRec().calm = true; X.say(a, p.calmSay, 3); } });
  if (!a.data.honest) opts.push({ t: '솔직하게 말해 준다', fn: () => ivHonest(a, p) });
  X.choice(a, p.name, p.ask, opts);
}
function ivHonest(a, p) {
  a.data.honest = true; ivRec().honest = true;
  UI.say('나', p.honestSay, 3.2);
  setTimeout(() => {
    if (a.gone || a.data.done) return;
    if (Math.random() < p.stay) X.say(a, p.stayLine, 3);
    else { X.say(a, '...저 그냥 갈게요. 감사합니다', 2.8); X.finish(a, '돌아감'); }
  }, 2000);
}
function ivGuide(a, p) {
  a.data.ivIn = true; a.data.busy = true; a.data.until = Infinity; a.stop();
  const seats = W.meetSeats || [];
  const sa = seats[2], sb = seats[0];
  X.say(a, '감사합니다! 따라갈게요', 2.2);
  ST.stat('trust', 1, '지원자 안내');
  const b = X.bossHere();
  if (b && sb) { b.data.script = true; b.standUp(); b.say('어서 와요~ 제가 그 마진수입니다', 2.8, true); b.goto(sb.x, sb.z, () => { if (!b.gone) b.sit(sb, false); }); }
  else ST.msg('박 과장', '사장님이 안 계셔서 면접은 제가 대신 봅니다. 회의실로 가겠습니다');
  const end = () => {
    if (b && !b.gone) { b.standUp(); b.data.script = false; b.goto(W.spots.bossSeat.x, W.spots.bossSeat.z, () => b.sit(W.spots.bossSeat, true)); }
    if (a.gone || a.data.done) return;
    a.standUp(); X.say(a, '감사합니다! 좋은 소식 기다릴게요', 2.6); X.finish(a, '면접');
  };
  if (!sa) { setTimeout(end, 9000); return; }
  a.goto(sa.x, sa.z, () => {
    if (a.gone || a.data.done) return;
    a.sit(sa, false);
    // 면접 대사: 사장님이 없으면 지원자 쪽만
    p.meet.forEach((m, i) => setTimeout(() => {
      if (a.gone || a.data.done) return;
      const near = U.dist2(a.pos.x, a.pos.z, P.x, P.z) < 49;
      if (m[0] === 'a') a.say(m[1], 2.8, near);
      else if (b && !b.gone && b.root.visible) b.say(m[1], 2.8, near);
    }, 3500 + i * 3600));
    setTimeout(end, 3500 + p.meet.length * 3600 + 2500);
  });
}
// 다음 날 아침 사장님 톡 (수요일 지원자는 목요일, 목요일 지원자는 금요일)
const IV_SAY = {
  2: {
    guide: (r) => r.calm ? ['어제 그 정다운 씨 붙였다. 니가 긴장 풀어 줬다며? 다음 달부터 니 후배다', 3] : r.honest ? ['어제 그 지원자가 회사 얘기 솔직하게 들었다더라. 그래도 오겠단다. 붙였다', 2] : ['어제 지원자 붙였다. 손을 너무 떨어서 물을 반 쏟았다. 그래도 착하더라', 1],
    left: () => ['어제 지원자가 면접도 안 보고 갔다. 회의실 앞에서 누가 무슨 소리를 했냐', -3],
  },
  3: {
    guide: (r) => r.calm ? ['어제 구독자 1호는 떨어뜨렸다. 니가 성대모사 하지 말라고 했다며? 그래도 하더라', 1] : ['어제 구독자 1호는 떨어뜨렸다. 면접 내내 내 성대모사만 하더라. 근데 잘하긴 하더라', 1],
    left: () => ['어제 지원자 그냥 갔다며. 구독도 취소했단다. 구독자 하나 줄었다', -2],
  },
  alone: () => ['어제 지원자 문 앞에 30분 세워 뒀다며. 혼자 회의실 찾다가 화장실 들어갔단다', -2],
  kick: () => ['어제 지원자를 니가 내보냈다고? 면접 보러 온 사람을? 인사는 내가 한다', -4],
  hit: () => ['어제 지원자 일로 인터넷에 글 올라왔다. 회사 이름까지 나왔다', -4],
};
function ivReview(f) {
  const m = f.w.iv, r = m && m[G.day - 1];
  if (!r || !r.r || r.rv) return;
  DR.at(H(9, 22), 'theme', () => {
    const ff = F(), rr = ff.w.iv && ff.w.iv[G.day - 1]; if (!rr || rr.rv) return false;
    rr.rv = true;
    const S = IV_SAY[G.day - 1] || {};
    const fn = S[rr.r] || IV_SAY[rr.r]; if (!fn) return false;
    const [text, d] = fn(rr);
    ST.msg(BOSS, text); ST.stat('trust', d, d >= 0 ? '면접 안내' : '면접 사고');
    if (rr.r === 'hit') ST.stat('hype', 2);
    return 'quick';
  }, { cue: 'msg' });
}

// ---------- 본사 감사 ----------
// 화~금 하루 한 번 정장 감사관이 30분쯤 돌며 적는다. 보는 데서 딴짓하면 의심이 오른다. 라운지가 꽉 차 있으면 칭찬 톡, 다음 날 아침 사장님 한마디.
// 이번 주에 결재 서류 금액을 부풀렸으면(office.js G.flags.evPad) 서류철에서 그걸 찾아낸다
const AU_WIN = { 1: [H(14, 10), H(15, 5)], 2: [H(11, 10), H(11, 50)], 3: [H(15, 0), H(15, 50)], 4: [H(13, 10), H(13, 50)] };
const AU_PTS = [[4.6, 3.6], [-3.0, 3.4], [5.4, 6.8], [-4.0, 7.3], [-1.5, 12.0], [1.0, 2.2]];
const AU_SLACK = { kickVend: '자판기를 발로 참', fishMicrowave: '탕비실에서 생선을 데움', fridge: '남의 냉장고 음식을 먹음', toilet: '근무 중 화장실', nap: '근무 중 엎드려 잠', bossChair: '사장 의자에 앉음', chairRide: '바퀴 의자를 타고 놂', vend: '근무 중 자판기', sneakBox: '회사 물건을 몰래 뜯음' };
const AU_LOOK = ['(수첩에 뭔가 적는다)', '음...', '(라운지 선반을 손가락으로 훑어 본다)', '(시계를 본다)', '(사무실을 한 바퀴 둘러본다)'];
const AU_DEF = {
  name: '본사 감사관', model: 'boss', colors: { Suit: '#3a3f47', Tie: '#1f2328', White: '#e9ecef' }, speed: 1.05, spot: [2.2, 2.6], patience: 30,
  props: [['map']],
  enter: ['본사 감사팀입니다. 신경 쓰지 마시고 하던 일 하세요', '본사에서 나왔습니다. 저 없다고 생각하고 일하세요'],
  chat: AU_LOOK,
  lines: { hit: ['지금 감사관을 치신 겁니까?', '이것도 다 적습니다'], down: ['이건 보고서 첫 줄입니다...'], up: ['본사에 그대로 올립니다'], out: ['감사 거부로 적겠습니다'] },
  pers: { size: 1.0, guts: 0.5, style: 'flee' },
  arrive(a) { auStart(a); },
  tick(a, dt) { auTick(a, dt); },
  talk(a) { auTalk(a); },
  hit(a) { if (!a.data.hurt) { a.data.hurt = true; ST.stat('trust', -8, '감사관 폭행'); G.flags.hqCalls = (G.flags.hqCalls || 0) + 1; auNote(a, 'bad', 3); } return null; },
  recover(a) { if (a.data.hurt) { X.say(a, '오늘 감사는 여기까지입니다. 보고서에 다 적겠습니다'); X.finish(a, '맞고 감'); } else { a.data.busy = false; a.data.t = 1; } },
  kick(a) { X.say(a, '감사를 거부하시는 거죠? 그대로 적겠습니다', 3); auNote(a, 'bad', 2); G.flags.hqCalls = (G.flags.hqCalls || 0) + 1; X.finish(a, '내보냄'); },
  kicked(a) { auNote(a, 'bad', 2); G.flags.hqCalls = (G.flags.hqCalls || 0) + 1; },
  ignored(a) { X.say(a, '오늘은 여기까지 보겠습니다. 수고하세요', 3); X.finish(a, '감사 끝'); },
  after(a, how) { auEnd(a, how); },
};
WD.register('auditor', AU_DEF);
function auditDay(f) {
  const win = AU_WIN[G.day];
  if (f.auAt === undefined) f.auAt = U.ri(win[0], win[1]);
  if (f.auSent) return;
  DR.at(f.auAt, 'weird:audit', () => {
    if (G.phase !== 'work' || F().auSent) return false;
    if (!WD.spawnGuest('auditor')) return false;
    F().auSent = true; return null;
  }, { cue: 'door', max: 50, when: WD.free });
}
function auRec() { const w = F().w; if (!w.au || w.au.d !== dk()) w.au = { d: dk(), good: 0, bad: 0, rv: false }; return w.au; }
function auStart(a) {
  a.data.notes = { good: 0, bad: 0 }; a.data.pi = U.ri(0, AU_PTS.length - 1); a.data.t = 2; auRec();
  // 부풀린 결의서는 한 주에 한 번만 걸림
  const w = F().w;
  if (G.flags.evPad === wk() && !w.padSeen) {
    w.padSeen = true;
    setTimeout(() => { if (a.gone || a.data.done) return; X.say(a, '(서류철을 넘기다 멈춘다) 이 회식비 결의서, 영수증이랑 금액이 다르네요', 3.4); auNote(a, 'bad', 2); ST.stat('sus', 6, '감사관이 결의서를 봄'); }, 6000);
  }
}
function auNote(a, k, n) { if (a.data.notes) a.data.notes[k] += n; const r = auRec(); r[k] += n; }
// 라운지(옛 쇼룸 칸 'show') 선반이 얼마나 찼나. 칸 크기를 못 재면 가운데 값
function loungeFill() {
  let n = 0, c = 0;
  for (const s of W.slots || []) {
    if (s.zone !== 'show' && s.zone !== 'pan' && s.zone !== 'fridge' && s.zone !== 'lounge') continue; // 통합: 냉장고, 탕비실 칸도 라운지
    let cap = 0; try { cap = WO.slotCap(s, s.p || 'snack'); } catch (e) { cap = 0; }
    if (!cap) continue; n += s.n || 0; c += cap;
  }
  return c ? n / c : 0.5;
}
function auTick(a, dt) {
  if (a.data.done || a.data.busy || !X.standing(a) || a.path) return;
  a.data.t -= dt; if (a.data.t > 0) return;
  a.data.t = U.rand(8, 12);
  a.data.pi = (a.data.pi + 1 + U.ri(0, 1)) % AU_PTS.length;
  const p = AU_PTS[a.data.pi];
  a.goto(p[0], p[1], () => {
    if (a.gone || a.data.done) return;
    a.gesture('Interact');
    if (p[1] < 4.6 && !a.data.shelf) {
      const fl = loungeFill();
      if (fl >= 0.8) { a.data.shelf = 1; auNote(a, 'good', 1); X.say(a, '(적는다) 라운지 정리 상태 좋음', 2.4); }
      else if (fl < 0.35) { a.data.shelf = 1; auNote(a, 'bad', 1); X.say(a, '(적는다) 라운지 선반이 비어 있음', 2.4); }
    } else if (X.near(a, 7)) X.say(a, AU_LOOK, 2.2);
  });
}
function auditor() { const a = WD.current(); return a && !a.gone && a.data.weird === 'auditor' && !a.data.done && !a.data.hostile ? a : null; }
// 보는 데서 딴짓: 같은 구역, 8m 안, 등 뒤가 아니면 적힘 (한 번 적고 4분은 쉼)
function sees(a, x, z) {
  if ((a.pos.z >= 10) !== (z >= 10) || (a.pos.z < 0) !== (z < 0)) return false;
  const dx = x - a.pos.x, dz = z - a.pos.z, d = Math.hypot(dx, dz); if (d > 8) return false; if (d < 1.5) return true;
  return (Math.sin(a.ry) * dx + Math.cos(a.ry) * dz) / d > -0.2;
}
function auditSlack(e) {
  const a = auditor(); if (!a) return;
  const x = e.x !== undefined ? e.x : P.x, z = e.z !== undefined ? e.z : P.z;
  if (!sees(a, x, z) || (G.t || 0) - (a.data.slT || -99) < 4) return;
  a.data.slT = G.t || 0;
  auNote(a, 'bad', 1); ST.stat('sus', 3, '감사관이 봄');
  if (!a.path) a.face(x, z);
  X.say(a, '(적는다) ' + (AU_SLACK[e.kind] || '근무 중 딴짓'), 2.6);
}
function auditSec() {
  const a = auditor(); if (!a || a.data.sofa || P.sit !== 'sofa' || !sees(a, P.x, P.z)) return;
  a.data.sofa = true; auNote(a, 'bad', 1); ST.stat('sus', 3, '감사관이 봄');
  X.say(a, '(적는다) 근무 중 창고 소파에 누움', 2.6);
}
function auTalk(a) {
  X.choice(a, '본사 감사관', '수첩에 뭔가 계속 적고 있다. 표지에 "사무실 점검"이라고 써 있다.', [
    { t: '뭘 적으시는지 여쭤본다', fn: () => { const n = a.data.notes || { good: 0, bad: 0 }; X.say(a, n.bad > n.good ? '안 좋은 게 좀 더 많네요. 더는 말씀 못 드려요' : n.good ? '좋은 것도 적고 있어요. 더는 말씀 못 드려요' : '아직 적을 게 별로 없네요', 3); } },
    { t: '커피 한 잔 드린다', fn: () => { if (a.data.coffee) { X.say(a, '아까 주셨잖아요'); return; } a.data.coffee = true; X.say(a, '감사합니다. (적는다) 직원이 커피를 권함', 3); auNote(a, 'bad', 1); } },
    { t: '"수고 많으십니다" 인사만 한다', fn: () => { if (a.data.hi) { X.say(a, '네 아까 인사하셨어요'); return; } a.data.hi = true; X.say(a, '네 수고하세요. (적는다) 직원이 인사를 잘함', 2.8); auNote(a, 'good', 1); } },
  ]);
}
function auEnd(a, how) {
  const r = auRec(); r.done = true;
  if (how === '맞고 감' || how === '내보냄' || how === '쫓겨남') return;
  if (loungeFill() >= 0.8) { r.good++; ST.msg(BOSS, '본사에서 전화 왔다. 라운지 간식 꽉 차 있었다고 칭찬하더라. 웬일이냐'); ST.stat('trust', 3, '감사 라운지 칭찬'); }
}
// 다음 날 아침 사장님 한마디 (어제 감사관이 다녀갔으면)
function auditReview(f) {
  const r = f.w.au; if (!r || r.d !== dk() - 1 || r.rv) return;
  DR.at(H(9, 24), 'theme', () => {
    const y = F().w.au; if (!y || y.d !== dk() - 1 || y.rv) return false; y.rv = true;
    if (y.bad >= 3) { ST.msg(BOSS, `어제 감사 보고서 왔다. 지적이 ${y.bad}건이다. 이거 다 내 이름으로 올라간다`); ST.stat('trust', -3, '감사 지적'); }
    else if (y.bad > y.good) { ST.msg(BOSS, `어제 감사관이 뭘 그렇게 적어 갔냐. 지적 ${y.bad}건이다. 오늘은 좀 조심해라`); ST.stat('trust', -1); }
    else if (y.good > 0) { ST.msg(BOSS, `어제 감사 무사히 넘겼다. 보고서에 좋은 얘기도 ${y.good}건 있더라`); ST.stat('trust', 2, '감사 통과'); }
    else ST.msg(BOSS, '어제 감사관 왔다 갔다며. 별말 없었으면 됐다');
    return 'quick';
  }, { cue: 'msg' });
}

// ---------- 정산 줄 (main endDay 업무 보고, '실수' 다음) ----------
export function reportRow(row) {
  if (!live()) return '';
  const id = G.theme.id;
  if (id === 'audit') { const r = F().w.au; if (r && r.d === dk()) return row('본사 감사', r.bad, '건', `지적 ${r.bad}건, 좋은 점 ${r.good}건`, r.bad ? 'bad' : ''); }
  return '';
}

// ---------- 섬유탈취제 (탕비실 조리대 위) ----------
// 손에 든 것은 { k: 'thSpray', mesh }. 던지지 않고(main 던지기 안내에서 뺌), 손에서 사라지면 탕비실로 돌아감
const SPR = { mesh: null, hit: null, state: 'none', h: null };
const SPR_HOME = { x: 7.55, y: 0.92, z: 7.25, ry: -1.2 };
function setHit(m) {
  if (SPR.hit) { R.scene.remove(SPR.hit); const i = W.ia.indexOf(SPR.hit); if (i >= 0) W.ia.splice(i, 1); SPR.hit = null; }
  if (m) { m.updateMatrixWorld(true); SPR.hit = WO.hitBox(new THREE.Box3().setFromObject(m), { t: 'thSpray' }, 0.06); }
}
function placeAt(x, y, z, ry) {
  if (!SPR.mesh) { SPR.mesh = WD.kit6('spray', { h: 0.24 }); if (!SPR.mesh) return false; }
  const m = SPR.mesh; if (m.parent) m.parent.remove(m);
  m.position.set(x, y, z); m.rotation.set(0, ry, 0); m.scale.setScalar(1);
  m.traverse((q) => { if (q.isMesh) q.castShadow = true; });
  R.scene.add(m); setHit(m);
  SPR.state = 'put'; SPR.h = null;
  return true;
}
function placeHome() { return placeAt(SPR_HOME.x, SPR_HOME.y, SPR_HOME.z, SPR_HOME.ry); }
function pickSpray() {
  if (P.held || SPR.state !== 'put' || !SPR.mesh) return;
  setHit(null);
  const m = SPR.mesh; if (m.parent) m.parent.remove(m);
  m.rotation.set(0, 0, 0);
  const h = { k: 'thSpray', mesh: m };
  HK.holdMesh(m, 'thSpray'); HK.setHeld(h); UI.setHeld('섬유탈취제');
  SPR.state = 'held'; SPR.h = h; sfx.pick();
}
function putSpray(tg) {
  const h = P.held; if (!h || h !== SPR.h) return;
  let x = P.x - Math.sin(P.yaw) * 0.6, y = 0, z = P.z - Math.cos(P.yaw) * 0.6;
  if (tg && tg.point && (tg.t === 'surface' || tg.t === 'floor') && tg.dist < CFG.REACH + 0.5 && tg.point.y < 1.4) { x = tg.point.x; y = tg.point.y; z = tg.point.z; }
  HK.clearHeld();
  placeAt(x, y, z, P.yaw);
  sfx.place();
}
const SPRAY_ME = ['향 좋다', '탕비실 냄새 좀 빠지겠다', '칙칙. 라벤더 향이다'];
const SPRAY_STAFF = ['아 뭐야 차가워!', '지금 나한테 뿌린 거예요?', '...향은 좋네', '나 냄새 나요? 진짜?'];
function sprayAt(a) {
  sfx.spray();
  if (!a) { if (!ramenSpray()) UI.say('나', U.pick(SPRAY_ME), 1.6); return; }
  if (WD.spray(a)) return;
  if (!a.path && !a.sitting && !a.data.hostile) a.face(P.x, P.z);
  if (a.id === 'boss') a.say('나한테 왜 뿌리냐. 나 냄새 나냐?', 2.6, true);
  else if (a.kind === 'staff') a.say(U.pick(SPRAY_STAFF), 2.4, true);
  else a.say(U.pick(['어머 뭐예요?', '아 차가워요!', '이거 서비스예요?']), 2.4, true);
}

// ---------- 바라볼 때 할 수 있는 일 (main context0: DC.contextHeld 다음, WD.context 앞) ----------
export function context(tg, h) {
  if (!ready) return null;
  // 사무실 이벤트(결재판, 화이트보드, 세탁물, 택배, 조명, 소품 상자...)가 먼저
  { const oc = OF.context(tg, h); if (oc) return oc; }
  if (!h) {
    if (tg && tg.t === 'thSpray' && SPR.state === 'put') return { a: '섬유탈취제 들기', doA: pickSpray };
    return null;
  }
  if (h !== SPR.h) return null;
  const c = { b: '내려놓기', doB: () => putSpray(tg) };
  const a = tg && tg.t === 'npc' && tg.dist < 2.4 ? tg.ref : null;
  if (a && WD.isNightFan(a)) { c.a = '칙칙 뿌리기 (' + ((a.data.spr || 0) + 1) + '/3)'; c.doA = () => sprayAt(a); }
  else { c.a = '칙칙 뿌리기'; c.doA = () => sprayAt(a); }
  return c;
}
