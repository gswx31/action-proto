// 커피 바 (사무실판 C): 주문 받기, 머신 한 번 꾹 눌러 내리기, 자리까지 배달, 사람마다 반응, '늘 먹던 걸로' 기억, 몰래 장난.
// 커피 바(옛 안내 데스크 자리)와 탕비실 머신 둘 다 쓴다. 만들기는 메뉴 하나 고르고 머신 버튼을 꾹 누르면 끝이다.
// 재료는 stock(p)로만 읽는다. p는 L(라운지)의 core.js PRODUCTS zone 'bar' 키: beans(원두), milk(우유), cups(종이컵), coffee(커피믹스).
// 지금은 늘 있음. 통합 뒤에는 linkLounge(LG) 한 줄로 LG.barStock(p), LG.barUse(p, n)를 쓰고, 옆 팀 사원 줄 손님도 LG.HOOK.go로 받는다.
// 다른 곳에 알리는 것: bus 'coffee.order' { who, spec, via }, 'coffee.serve' { who, ok, score, prank, ... }, 'coffee.prank', 'coffee.doze'
// 받는 것: bus 'coffee.ask' { task } (story.js addTask가 커피 할 일을 만들 때 보냄)
import { THREE, R, W, P, G, N, U, CFG, bus } from './core.js';
import { GLTFLoader } from './assets/vendor/loaders/GLTFLoader.js';
import * as WO from './world.js';
import * as PE from './people.js';
import * as UI from './ui.js';
import * as ST from './story.js';
import * as CH from './chaos.js';
import * as FX from './fx.js';
import { sfx } from './audio.js';

const V3 = THREE.Vector3;
const H = {};
let ready = false;

// ---------- 메뉴와 사람 ----------
const MENU = {
  // need: 한 잔에 쓰는 재료 (L의 bar 재료 키). 시럽은 커피 바 위 병 소품이라 세지 않는다
  //   아아, 뜨아 = beans + cups / 라떼, 바닐라 라떼 = beans + milk + cups / 믹스 = coffee + cups
  iceA: { short: '아아', name: '아이스 아메리카노', ice: true, lid: 0x1f130b, need: ['beans', 'cups'] },
  hotA: { short: '뜨아', name: '따뜻한 아메리카노', lid: 0x3b2314, need: ['beans', 'cups'] },
  latte: { short: '라떼', name: '카페라떼', lid: 0xc39a6b, need: ['beans', 'milk', 'cups'] },
  vanilla: { short: '바닐라 라떼', name: '바닐라 라떼', lid: 0xe2c58c, need: ['beans', 'milk', 'cups'] },
  mix: { short: '믹스', name: '믹스 커피', lid: 0xa8794d, need: ['coffee', 'cups'] },
};
const KEYS = ['iceA', 'hotA', 'latte', 'vanilla', 'mix'];
const STR_WORD = ['연하게', '', '진하게'];
const NO_STOCK = { beans: '원두 없네', milk: '우유 없네', cups: '종이컵 없네', coffee: '믹스 없네' };
// 늘 마시는 것. kim은 아무거나, newbie는 아무거나가 잦음
const PREF = { boss: { menu: 'iceA', str: 2 }, park: { menu: 'hotA', str: 0 }, kim: { menu: 'iceA', str: 1 }, chaerin: { menu: 'vanilla', str: 1 }, choi: { menu: 'iceA', str: 2 }, newbie: { menu: 'latte', str: 1 }, client: { menu: 'hotA', str: 1 } };
const NOTE_NAME = { boss: '사장님', park: '박 과장', kim: '김 대리', chaerin: '채린 선배', choi: '최 PD', newbie: '도윤', client: '오 부장' };
const GUEST_NAMES = ['옆 사무실 대리', '위층 디자이너', '아래층 과장', '옆 사무실 막내', '위층 인턴'];
const GUEST_MODELS = ['dress', 'hoodie', 'woman', 'punk', 'casual', 'worker'];
const BOSS = '마 사장';

const label = (m, s) => (MENU[m] ? MENU[m].short : '커피') + (STR_WORD[s] ? ' ' + STR_WORD[s] : '');
const L = (a) => U.pick(a);

// 주문하는 말
const ASK = {
  boss: { menu: (x) => L([`${x} 하나 타 와. 샷 아끼지 말고`, `자 지금 사장실로 ${x} 한 잔 들어갑니다`, `${x}. 빨리`]), terse: '커피.', usual: '늘 먹던 걸로. 알지?' },
  park: { menu: (x) => L([`인턴, ${x} 한 잔. 설탕은 빼고`, `${x}로 하나 부탁해. 저번처럼 하지 말고`]), usual: '늘 먹던 걸로 부탁해' },
  kim: { menu: (x) => L([`인턴아 ${x} 하나만. 나 오늘 진짜 죽을 것 같다`, `${x} 부탁해. 살려 줘`]), any: () => L(['커피 아무거나 하나만. 진짜 아무거나', '인턴아 아무거나 타 줘. 눈이 안 떠진다']), usual: '늘 먹던 거 알지? 그거' },
  chaerin: { menu: (x) => L([`인턴님 혹시 ${x} 하나 부탁해도 돼요?`, `${x} 하나만요! 바쁘면 천천히요`]), usual: '인턴님 저 늘 먹던 걸로요' },
  choi: { menu: (x) => L([`${x}. 편집하다 졸려 죽겠다`, `커피 콸콸. ${x}로`]), terse: '커피 콸콸', usual: '늘 먹던 거' },
  newbie: { menu: (x) => L([`선배님 저 ${x} 하나만... 괜찮으세요?`, `혹시 ${x} 부탁드려도 될까요?`]), any: () => '저는 아무거나 괜찮아요...', usual: '저... 늘 먹던 걸로요' },
  client: { menu: (x) => `여기 ${x} 하나 줘요` },
  guest: { menu: (x) => L([`${x} 하나요`, `${x} 주세요`, `${x} 하나 타 주실 수 있어요?`]) },
};
// 받았을 때 반응
const RE = {
  boss: {
    good: ['자 이 맛입니다 여러분! 진하고 시원하고! 오늘 이 가격에 못 구합니다', '오 인턴 커피 좀 탄다? 내일 방송에서 자랑해야겠다', '그래 이거지. 이 맛에 출근한다'],
    weak: ['이거 보리차냐? 커피 맛이 하나도 안 난다', '연하다 연해. 샷을 아꼈냐?'],
    strong: ['와 쓰다. 사약이냐? 그래도 잠은 깬다'],
    menu: ['내가 이거 시켰냐? 내 거 아니잖아', '이거 뭐냐? 주문 다시 들어 봐라'],
    terse: ['내가 커피 하면 아아 진하게다. 외워 둬'],
    cold: ['이거 왜 미지근하냐? 오다가 어디 들렀냐'],
    melt: ['얼음 다 녹았잖아. 아아가 아니라 물이다 물'],
    usualGood: ['그래 이거지. 내 입맛 아는 사람 너밖에 없다'],
    usualWrong: ['늘 먹던 거 모르냐? 몇 번을 시켰는데'],
    empty: ['빈 컵을 왜 주냐? 나랑 장난하냐'],
    free: ['안 시켰는데 웬일이냐. 잘 마실게', '오 센스 있네. 시키기 전에 갖다주고'],
    salt: ['퉤! 야! 이거 뭐 넣었어! 바닷물이냐!', '퉤퉤! 짜! 누가 커피에 소금을 타!'],
    hot: ['으아아 매워! 물! 물 가져와!', '컥! 이거 핫소스냐! 사람 잡네!'],
    late: ['커피 됐다. 내가 타 먹었다', '커피 시킨 지가 언젠데. 됐다'],
  },
  park: {
    good: ['음 딱 좋네. 인턴 때 나도 이렇게 탔어', '그래 이 정도면 됐다'],
    weak: ['연하게 했어? 이건 그냥 물인데', '너무 연하다. 커피 맛이 안 나'],
    strong: ['연하게 했어? 진하게 했네. 속 쓰리겠다', '진하잖아. 내가 연하게라고 했지'],
    menu: ['내가 이거 마시는 거 본 적 있어?', '이거 내가 시킨 거 아닌데. 메모 좀 해 둬'],
    cold: ['식었네. 커피는 온도가 생명이야'],
    melt: ['얼음 다 녹았네. 이럴 거면 물을 줘'],
    usualGood: ['그래 이거야. 말 안 해도 아네'],
    usualWrong: ['늘 먹던 거라고 했잖아. 수첩 좀 들고 다녀'],
    empty: ['빈 컵? 분리수거나 하라는 거야?'],
    free: ['안 시켰는데... 그래 고맙다'],
    salt: ['퉤! 이게 뭐야! 소금? 누가 이랬어!', '퉤퉤! 짜! 이거 누구 짓이야!'],
    hot: ['으악 매워! 누구야! 끝까지 찾는다!'],
    late: ['커피는 됐다. 내가 타 마셨어', '그거 기다리다 회의 들어간다'],
  },
  kim: {
    good: ['오 살았다. 너밖에 없다', '고마워 진짜. 이걸로 퇴근까지 버틴다'],
    weak: ['좀 연한데 괜찮아. 고마워'],
    strong: ['진하다! 눈 번쩍 뜨였어'],
    menu: ['이거 내가 시킨 건 아닌데 뭐 어때. 고마워'],
    cold: ['식었네 ㅋㅋ 괜찮아 나 식은 거 잘 마셔'],
    melt: ['얼음 다 녹았네 ㅋㅋ 그래도 고마워'],
    usualGood: ['오 기억했네? 감동이다'],
    usualWrong: ['어 이거 아닌데... 아냐 아냐 고마워'],
    empty: ['이거 빈 컵인데? 마음만 받을게'],
    free: ['어 나 주는 거야? 천사냐'],
    salt: ['퉤 퉤! 야 너 이거... 아 웃기네 진짜', '퉤! 짜! 야 이거 소금이지! ㅋㅋㅋ'],
    hot: ['아 매워! 너 이거 일부러 그랬지! 복수한다 진짜'],
    late: ['커피는 포기했다. 그냥 버틸게'],
  },
  chaerin: {
    good: ['와 딱 제 입맛이에요. 고마워요!', '맛있다! 인턴님 커피 잘 타네요'],
    weak: ['음 조금 밍밍하네요. 그래도 고마워요'],
    strong: ['앗 좀 쓰다. 괜찮아요 잠은 깨겠네요'],
    menu: ['어 이거 제가 시킨 거 아닌데... 괜찮아요'],
    cold: ['조금 식었네요. 오느라 고생했어요'],
    melt: ['얼음이 다 녹았네요'],
    usualGood: ['제 거 기억해 줬어요? 감동이다'],
    usualWrong: ['어... 늘 먹던 거 이거 아닌데. 좀 서운하다'],
    empty: ['빈 컵...? 이거 무슨 뜻이에요?'],
    free: ['저 주는 거예요? 고마워요!'],
    salt: ['퉤! 인턴님!! 이거 뭐예요! 진짜 실망이에요'],
    hot: ['아 매워! 인턴님 너무해요 진짜'],
    late: ['커피는 됐어요. 바쁜가 보네요'],
  },
  choi: {
    good: ['이거지. 오늘 편집 다 끝낸다'],
    weak: ['연하다. 이걸로는 눈이 안 떠진다'],
    strong: ['오 진하다. 좋아 좋아'],
    menu: ['이거 내가 시킨 거 아닌데. NG'],
    terse: ['커피 콸콸이 뭐겠냐. 아아 진하게지'],
    cold: ['식었잖아. 늦었어'],
    melt: ['얼음 다 녹았잖아. 늦었어'],
    usualGood: ['말 안 해도 아네. 너 방송국 와라'],
    usualWrong: ['늘 먹던 거 아니잖아. NG'],
    empty: ['빈 컵? 이거 몰카야?'],
    free: ['오 땡큐'],
    salt: ['퉤! 야 이거 찍었어야 됐는데!', '퉤퉤! 짜! 카메라 어디 있어!'],
    hot: ['으아 매워! 이거 카메라 돌리고 다시 해!'],
    late: ['커피 됐다. 편의점 간다'],
  },
  newbie: {
    good: ['와 선배님 커피 맛있어요!'],
    weak: ['조금 연한 것 같아요... 아 아니에요 맛있어요'],
    strong: ['쓰다... 아니 맛있어요!'],
    menu: ['어 이거... 네 그냥 마실게요'],
    cold: ['조금 식었는데 괜찮아요!'],
    melt: ['얼음 녹았는데 괜찮아요!'],
    usualGood: ['제 거 기억하셨어요? 와'],
    usualWrong: ['어... 네 감사합니다...'],
    empty: ['빈 컵이네요... 제가 타 올까요?'],
    free: ['저 주시는 거예요? 감사합니다!'],
    salt: ['퉤... 선배님 이거... 신입 신고식이에요?'],
    hot: ['으 매워... 선배님 저 뭐 잘못했어요?'],
    late: ['아 괜찮아요... 그냥 물 마실게요'],
  },
  client: {
    good: ['오 커피 괜찮네'], weak: ['이거 물 탄 거 아니에요?'], strong: ['쓰네. 회사 커피가 다 그렇지'], menu: ['따뜻한 거 달라고 했는데'],
    cold: ['식었네. 손님 대접이 이래요?'], melt: ['얼음이 다 녹았네요'], empty: ['빈 컵을 왜 줘요?'], free: ['아 고마워요'],
    salt: ['퉤! 이 회사 뭐예요!'], hot: ['컥! 매워! 이 회사 뭐야!'], late: ['커피는 됐어요'],
  },
  guest: {
    good: ['감사합니다~', '오 맛있다. 또 올게요', '여기 커피 맛집이네'], weak: ['좀 연하네요. 감사합니다'], strong: ['진하네요. 감사합니다'],
    menu: ['어 이거 제가 시킨 거 아닌데... 그냥 마실게요'], cold: ['좀 식었네요'], melt: ['얼음이 다 녹았네요'], empty: ['빈 컵인데요?'],
    free: ['저 주시는 거예요? 감사해요'], salt: ['퉤! 뭐예요 이거!'], hot: ['컥! 매워! 뭐 넣은 거예요!'], late: ['그냥 갈게요', '바쁘신가 보네요. 다음에 올게요'],
    usualGood: ['감사합니다~'], usualWrong: ['음... 감사합니다'],
  },
};
// 장난을 옆에서 본 사람, 장난 맞은 사람 옆에서 웃는 사람
const SEE = { kim: '오 뭐야 ㅋㅋ 누구 줄 거야?', choi: '잠깐 그거 찍어도 돼?', park: '너 지금 커피에 뭐 넣냐?', chaerin: '인턴님... 그거 장난이죠?', newbie: '선배님 그거 뭐예요...?' };
const LAUGH = { kim: ['푸하하 표정 봐', 'ㅋㅋㅋㅋ 아 배 아파'], choi: ['아 이거 찍었어야 됐는데!', '방금 그 표정 한 번만 더!'], chaerin: ['헉 괜찮아요?'], newbie: ['헉...'], park: ['누가 이런 장난을 쳐!'], boss: ['푸하하! 이거 방송각이다!'] };

// ---------- 재료 ----------
// 재료 읽는 곳은 여기 하나. src가 없으면 늘 있음. src는 barStock(p)(남은 수)와 barUse(p, n)(쓴 수)를 가진 것, 곧 L의 lounge.js(LG)
const STOCK = { src: null };
export function setStock(src) { STOCK.src = src || null; }
export function stock(p) { const o = STOCK.src; if (!o || typeof o.barStock !== 'function') return true; try { return (o.barStock(p) || 0) > 0; } catch (e) { return true; } }
function useStock(p) { const o = STOCK.src; if (o && typeof o.barUse === 'function') { try { o.barUse(p, 1); } catch (e) { /* ignore */ } } bus.emit('coffee.use', { kind: p }); }
function missing(m, haveCup) { for (const k of MENU[m].need) { if (k === 'cups' && haveCup) continue; if (!stock(k)) return k; } return null; }

// ---------- 상태 ----------
function C() {
  const c = G.coffee || (G.coffee = { orders: [], likes: {}, made: 0, good: 0 });
  if (!Array.isArray(c.orders)) c.orders = [];
  if (!c.likes) c.likes = {};
  return c;
}
function TD() {
  const c = C(), dk = ST.dayKey();
  if (!c.td || c.td.d !== dk) c.td = { d: dk, made: 0, served: 0, good: 0, prank: 0, late: 0, streak: 0, free: {} };
  return c.td;
}
const nameOf = (who) => NOTE_NAME[who] || (N.byId[who] && N.byId[who].name) || '손님';
const talkName = (who) => (PE.STAFF[who] ? PE.STAFF[who].name : (N.byId[who] && N.byId[who].name) || '손님');
const isGuest = (who) => { const a = N.byId[who]; return !!(a && a.data && a.data.cfGuest); };
const lines = (who) => (isGuest(who) ? RE.guest : RE[who] || RE.guest);
const near = (a, r) => a && U.dist2(a.pos.x, a.pos.z, P.x, P.z) < r * r;
function present(id) {
  const a = N.byId[id];
  if (!a || a.gone || !a.root.visible || a.data.outside || a.data.away || a.data.script || a.carried || a.stun > 0) return null;
  if (id === 'boss' && (!G.flags.bossIn || dozing())) return null;
  return a.sitting ? a : null;
}
export function pending() { return C().orders.length; }
export function urgent() { const os = C().orders; return os.length >= 4 || os.some((o) => o.due - G.t <= 10); }
const ordersOf = (who) => C().orders.filter((o) => o.who === who).sort((a, b) => a.due - b.due);
function removeOrder(o) { const os = C().orders; const i = os.indexOf(o); if (i >= 0) os.splice(i, 1); }
function taskOf(o) { return o && o.task ? (G.tasks || []).find((t) => t.id === o.task) : null; }

// ---------- 말하기 ----------
function sayBy(a, who, text, o) {
  o = o || {};
  if (a && !a.gone) a.say(text, o.dur || 3, !!o.imp);
  if (a && near(a, o.r || 7)) UI.say(talkName(who), text, o.dur || 3);
  else if (o.talk) ST.msg(talkName(who), text);
}

// ---------- 주문 만들기 ----------
let oSeq = 1;
function mkOrder(who, o) {
  o = o || {};
  const c = C(), pref = PREF[who] || null, like = c.likes[who];
  let kind = o.kind || 'menu', menu = o.menu || null, str = o.str == null ? 1 : o.str;
  if (!o.kind) {
    if (like && !isGuest(who) && who !== 'client' && Math.random() < 0.4) kind = 'usual';
    else if (ASK[who] && ASK[who].terse && Math.random() < 0.2) kind = 'terse';
    else if (who === 'kim' && Math.random() < 0.6) kind = 'any';
    else if (who === 'newbie' && Math.random() < 0.35) kind = 'any';
  }
  if (kind === 'menu' && !menu) {
    if (pref && Math.random() < 0.7) { menu = pref.menu; str = pref.str; }
    else { menu = U.pick(KEYS); str = U.pick([0, 1, 1, 2]); }
  }
  const ask = isGuest(who) ? ASK.guest : ASK[who] || ASK.guest;
  const text = o.text || (kind === 'usual' ? ask.usual : kind === 'terse' ? ask.terse : kind === 'any' ? (ask.any ? ask.any() : ask.menu('아무거나')) : ask.menu(label(menu, str)));
  const ord = { id: 'c' + (oSeq++) + '_' + Math.floor(G.t), who, kind, menu, str, text, at: G.t, due: o.due || G.t + U.ri(40, 55), via: o.via || 'talk', task: o.task || null, easy: !!o.easy, lab: o.lab || '' };
  c.orders.push(ord);
  bus.emit('coffee.order', { who, spec: { kind, menu, str, label: noteLabel(ord) }, via: ord.via, task: !!ord.task });
  return ord;
}
function announce(ord, a) {
  const who = ord.who;
  if (ord.via === 'line') { sayBy(a, who, ord.text, { dur: 3.2 }); if (!near(a, 7)) UI.toast('커피 바에 줄 섰어요', 'task'); return; }
  if (a && near(a, 4.5)) { ord.via = ord.via === 'task' ? 'task' : 'say'; sayBy(a, who, ord.text, { dur: 3.2 }); }
  else ST.msg(talkName(who), ord.text);
}
// 사무실 여기저기서 오는 주문 (기본 일)
function baseOrder() {
  const ids = ['park', 'kim', 'chaerin', 'choi'].concat(G.unlocked && G.unlocked.desk2 ? ['newbie'] : []);
  const pool = [];
  for (const id of ids) if (present(id) && !ordersOf(id).length) pool.push(id);
  if (present('boss') && !ordersOf('boss').length) { pool.push('boss'); pool.push('boss'); }
  if (!pool.length) return false;
  const who = U.pick(pool), a = N.byId[who];
  const ord = mkOrder(who, {});
  announce(ord, a);
  return true;
}
// story.js가 만든 커피 할 일을 주문으로 (첫날 사장님 아메리카노, 회의실 손님 커피, 심부름 커피)
bus.on('coffee.ask', (q) => {
  const t = q && q.task; if (!t || t.done || t.failed) return;
  const who = t.who || 'boss';
  t.hint = '커피 바나 탕비실 머신에서 타서 갖다줘요';
  if (who === 'client') {
    const a = N.byId.client, b = N.byId.boss;
    mkOrder('client', { kind: 'menu', menu: 'hotA', str: 1, via: 'task', task: t.id, due: t.due });
    if (t.need >= 2) { if (b && !b.gone) mkOrder('boss', { kind: 'menu', menu: 'iceA', str: 2, via: 'task', task: t.id, due: t.due }); else mkOrder('client', { kind: 'menu', menu: 'hotA', str: 1, via: 'task', task: t.id, due: t.due }); }
    const line = t.need >= 2 && b ? '여기 커피 두 잔 부탁해요. 나는 뜨아, 마 대표는 아아 진하게' : '여기 따뜻한 커피 하나 줘요';
    sayBy(a, 'client', line, { dur: 3.6, talk: !near(a, 7) });
    return;
  }
  let ord = ordersOf(who).find((o) => !o.task);
  if (ord) { ord.task = t.id; ord.due = Math.max(ord.due, t.due || 0); }
  else {
    const first = who === 'boss' && G.day === 0 && ST.wk() <= 1 && !TD().made;
    ord = first ? mkOrder('boss', { kind: 'menu', menu: 'iceA', str: 1, easy: true, lab: '아메리카노', via: 'task', task: t.id, due: t.due, text: '인턴, 첫 일이다. 아메리카노 한 잔 타 와. 커피 바에 머신 있다' }) : mkOrder(who, { via: 'task', task: t.id, due: t.due });
    announce(ord, N.byId[who]);
  }
  t.text = nameOf(who) + ' ' + noteLabel(ord);
});

// ---------- 컵 ----------
function coolOf(cf) {
  const age = G.t - (cf.made || G.t);
  return MENU[cf.menu] && MENU[cf.menu].ice ? U.clamp((age - 16) / 22, 0, 1) : U.clamp((age - 12) / 20, 0, 1);
}
// main.js setHeld가 손에 든 컵 이름으로 씀
export function cupName(h) {
  if (!h || !h.full) return '빈 컵';
  const cf = h.cf; if (!cf) return '커피 한 잔';
  let s = label(cf.menu, cf.str);
  const add = (cf.prank || []).map((k) => (k === 'salt' ? '소금' : '핫소스'));
  if (cf.decaf) add.push('디카페인');
  if (add.length) s += ' + ' + add.join(', ');
  const c = coolOf(cf), ice = MENU[cf.menu] && MENU[cf.menu].ice;
  if (c >= 0.85) s += ice ? ' (얼음 다 녹음)' : ' (다 식음)';
  else if (c > 0.15) s += ice ? ' (얼음 녹는 중)' : ' (식는 중)';
  return s;
}
function newCup(menu, str) {
  const m = H.cupMesh(true);
  const lid = m.getObjectByName('coffee');
  if (lid) { lid.material = lid.material.clone(); lid.material.color.setHex(MENU[menu].lid); }
  return m;
}

// ---------- 커피 판 ----------
const FILL_SEC = 2.3, MIN = 0.25, OVER = 1.1, TOP = 1.15;
const UIP = { open: false, src: '', sel: '', note: '', fill: 0, hold: false, notesKey: '', btn: null, gauge: null, fillEl: null };
function canOpen(h) { return !h || (h.k === 'cup' && !h.full); }
function openPanel(src) {
  const h = P.held;
  if (!canOpen(h)) { UI.toast('손에 든 걸 먼저 내려놔요'); return; }
  UIP.open = true; UIP.src = src; UIP.fill = 0; UIP.hold = false; UIP.note = '';
  if (UIP.sel && missing(UIP.sel, !!h)) UIP.sel = '';
  H.unlockPointer();
  try { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); } catch (e) { /* ignore */ }
  UI.openCoffee(src === 'bar' ? '커피 바' : '탕비실 커피 머신');
  render(); sfx.ui();
}
export function close() {
  if (!UIP.open) return;
  UIP.open = false; UIP.hold = false;
  UI.closeCoffee();
  H.lockPointer();
}
export function isOpen() { return UIP.open; }
function noteLabel(o) { return o.lab || (o.kind === 'any' ? '아무거나' : o.kind === 'usual' ? '늘 먹던 거' : o.kind === 'terse' ? o.text : label(o.menu, o.str)); }
const VIA = { talk: '톡', say: '말', line: '줄', task: '부탁' };
function notesHtml() {
  const os = C().orders.slice().sort((a, b) => a.due - b.due).slice(0, 6);
  if (!os.length) return '<div class="cfNone">들어온 주문이 없어요</div>';
  return os.map((o) => {
    const left = Math.max(0, Math.ceil(o.due - G.t));
    return `<button class="cfNote${left <= 10 ? ' urg' : ''}${UIP.note === o.id ? ' sel' : ''}" data-act="cfNote" data-v="${o.id}"><b>${nameOf(o.who)}<em>${VIA[o.via] || ''}</em></b><span>${noteLabel(o)}</span><i>${left}분 남음</i></button>`;
  }).join('');
}
function holdText() {
  if (!UIP.sel) return '메뉴를 골라요';
  if (UIP.hold) return '내리는 중';
  if (UIP.fill > 0) return '조금 더 꾹';
  return '꾹 눌러 내리기';
}
function render() {
  const b = document.getElementById('dkBody'); if (!b) return;
  const h = P.held;
  const pc = !R.mobile;
  const zw = (a, z) => ((z - a) / TOP * 100).toFixed(1) + '%';
  b.innerHTML = `<div class="cfNotes" id="cfNotes">${notesHtml()}</div>
<div class="cfMenus">${KEYS.map((k, i) => { const miss = missing(k, !!h); return `<button class="cfM${UIP.sel === k ? ' on' : ''}${miss ? ' off' : ''}" data-act="cfMenu" data-v="${k}">${pc ? `<i>${i + 1}</i>` : ''}<b>${MENU[k].short}</b><small>${miss ? NO_STOCK[miss] : MENU[k].name}</small></button>`; }).join('')}</div>
<div class="cfG" id="cfG"><u id="cfFill"></u>${[MIN, 0.5, 0.8, OVER].map((v) => `<i style="left:${(v / TOP * 100).toFixed(1)}%"></i>`).join('')}</div>
<div class="cfZ"><span style="width:${zw(0, MIN)}">조금 더</span><span style="width:${zw(MIN, 0.5)}">연하게</span><span style="width:${zw(0.5, 0.8)}">보통</span><span style="width:${zw(0.8, OVER)}">진하게</span><span class="ov" style="width:${zw(OVER, TOP)}">넘침</span></div>
<button class="cfHold" id="cfHold"${UIP.sel ? '' : ' disabled'}>${holdText()}${pc ? '<small>Space</small>' : ''}</button>`;
  UIP.notesKey = notesKey();
  UIP.fillEl = document.getElementById('cfFill'); UIP.gauge = document.getElementById('cfG');
  const btn = UIP.btn = document.getElementById('cfHold');
  btn.addEventListener('pointerdown', (e) => { e.preventDefault(); try { btn.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ } holdStart(); });
  const up = () => holdEnd();
  btn.addEventListener('pointerup', up); btn.addEventListener('pointercancel', up); btn.addEventListener('lostpointercapture', up);
  btn.addEventListener('contextmenu', (e) => e.preventDefault());
  drawFill();
}
const notesKey = () => C().orders.map((o) => o.id + ':' + Math.max(0, Math.ceil(o.due - G.t))).join(',') + '|' + UIP.note;
function drawFill() {
  if (UIP.fillEl) UIP.fillEl.style.width = (Math.min(UIP.fill, TOP) / TOP * 100).toFixed(1) + '%';
  if (UIP.gauge) UIP.gauge.classList.toggle('hot', UIP.fill >= OVER - 0.06);
  if (UIP.btn) { UIP.btn.classList.toggle('on', UIP.hold); const t = holdText(); if (UIP.btn.firstChild && UIP.btn.firstChild.nodeType === 3 && UIP.btn.firstChild.nodeValue !== t) UIP.btn.firstChild.nodeValue = t; }
}
function pickMenu(k) {
  if (!UIP.open || UIP.hold || !MENU[k]) return;
  const miss = missing(k, !!P.held);
  if (miss) { UI.toast(NO_STOCK[miss]); sfx.bad(); return; }
  if (UIP.sel !== k) UIP.fill = 0;
  UIP.sel = k; render();
}
function noteTap(id) {
  const o = C().orders.find((x) => x.id === id); if (!o) return;
  UIP.note = o.id;
  if (o.kind === 'menu' && o.menu && !UIP.hold && !missing(o.menu, !!P.held)) { if (UIP.sel !== o.menu) UIP.fill = 0; UIP.sel = o.menu; }
  render();
}
function holdStart() {
  if (!UIP.open || !UIP.sel || UIP.hold) return;
  const miss = missing(UIP.sel, !!P.held);
  if (miss) { UI.toast(NO_STOCK[miss]); sfx.bad(); return; }
  UIP.hold = true; sfx.coffee(); CH.handAnim('grab'); drawFill();
}
function holdEnd() {
  if (!UIP.hold) return;
  UIP.hold = false;
  if (UIP.fill < MIN) { drawFill(); return; }
  pour(UIP.fill);
}
function overflow() {
  UIP.hold = false; UIP.fill = 0;
  sfx.bad(); UI.say('나', '앗 넘쳤다', 1.6);
  if (!P.held) useStock('cups');
  const x = P.x - Math.sin(P.yaw) * 0.5, z = P.z - Math.cos(P.yaw) * 0.5;
  WO.spawnSpill(x, z);
  if (!ST.hasTask('mop')) ST.addTask('mop', '흘린 커피 대걸레로 닦기', { trust: 1, hint: '대걸레는 창고에 있어요' });
  drawFill();
}
function pour(fill) {
  const menu = UIP.sel, str = fill < 0.5 ? 0 : fill < 0.8 ? 1 : 2;
  const had = P.held;
  for (const k of MENU[menu].need) if (!(k === 'cups' && had)) useStock(k);
  if (had && had.mesh) R.camera.remove(had.mesh);
  const mesh = newCup(menu, str);
  H.holdMesh(mesh, 'cup');
  H.setHeld({ k: 'cup', full: true, mesh, cf: { menu, str, made: G.t, prank: [], decaf: false, seen: null } });
  C().made++; TD().made++;
  UIP.fill = 0;
  sfx.good(); FX.pop(label(menu, str), { kind: 'good' });
  close();
}

// ---------- 건네기 ----------
function canServe(a) { return a && !a.gone && (a.kind === 'staff' || a.id === 'client' || (a.data && a.data.cfGuest)); }
// cup: { full, cf } / via: 'hand' | 'desk'
function serve(a, cup, via) {
  const who = a.id, td = TD();
  const os = ordersOf(who);
  const cf = cup.cf;
  const o = os.find((x) => cf && x.kind === 'menu' && x.menu === cf.menu) || os[0] || null;
  const R0 = lines(who);
  const prank = cup.full && cf ? (cf.prank || []).slice() : [];
  const decaf = !!(cup.full && cf && cf.decaf);
  let score = 0, kind = 'empty', cool = 0;
  if (cup.full && cf) {
    score = 100; kind = o ? 'good' : 'free'; cool = coolOf(cf);
    const exp = !o ? null : o.kind === 'usual' ? (C().likes[who] || PREF[who]) : o.kind === 'terse' ? PREF[who] : o.kind === 'any' ? null : { menu: o.menu, str: o.str };
    if (exp) {
      const ame = (m) => m === 'iceA' || m === 'hotA';
      if (cf.menu !== exp.menu && !(o.easy && ame(cf.menu))) { score -= 50; kind = 'menu'; }
      else if (!o.easy && cf.str !== exp.str) { const d = cf.str - exp.str; score -= Math.abs(d) === 1 ? 20 : 40; kind = d < 0 ? 'weak' : 'strong'; }
    }
    if (cool > 0) { score -= Math.round(cool * 30); if ((kind === 'good' || kind === 'free') && cool > 0.35) kind = MENU[cf.menu].ice ? 'melt' : 'cold'; }
    if (o && o.kind === 'usual') kind = score >= 80 ? 'usualGood' : 'usualWrong';
    else if (o && o.kind === 'terse' && kind === 'menu' && R0.terse) kind = 'terse';
    score = U.clamp(score, 0, 100);
  }
  const ok = !!(cup.full && score >= 60 && !prank.length);
  // 받는 몸짓
  if (via === 'hand') { if (!a.sitting && !a.stun) a.face(P.x, P.z); a.gesture && a.gesture('Interact'); }
  if (cup.full) setTimeout(() => { if (!a.gone && near(a, 9)) sfx.gulp(); }, 500);
  // 할 일과 엮인 주문
  const tk = taskOf(o);
  if (o) removeOrder(o);
  if (tk && !tk.done && !tk.failed) { if (cup.full) ST.progress('coffee', tk.who); }
  td.served++; WK().served++;
  // 반응
  const far = via === 'desk' && !near(a, 8);
  if (prank.length) {
    prankHit(a, who, prank, via, cf);
  } else {
    let line;
    if (o && o.easy) line = score >= 100 ? '오 첫날부터 제법인데?' : '아 이거 커피야 보리차야? 됐어 첫날이니까 봐준다';
    else line = L(R0[kind] || R0.good || ['고마워']);
    if (far) { if (kind !== 'good' && kind !== 'free') ST.msg(talkName(who), line); else ST.msg(talkName(who), via === 'desk' ? L(['책상에 커피 고마워', '커피 잘 마실게']) : line); a.say(line, 3); }
    else sayBy(a, who, line, { dur: 3 });
    effect(who, o, kind, score, !!tk);
  }
  // 취향 기억 (분명히 시킨 것을 맞게 타 줬을 때만)
  if (o && score >= 80 && !prank.length && (o.kind === 'menu' || o.kind === 'terse') && !o.easy && PE.STAFF[who]) {
    const exp = o.kind === 'terse' ? PREF[who] : { menu: o.menu, str: o.str };
    C().likes[who] = { menu: exp.menu, str: exp.str };
  }
  if (o && score >= 80 && !prank.length) { C().good++; td.good++; ST.addXp(2); }
  if (decaf && who === 'boss' && !G.flags.cfDoze) { G.flags.cfDozeAt = G.t + 5; G.flags.cfDoze = G.t + 45; }
  bus.emit('coffee.serve', { who, ok, score, prank, decaf, menu: cf ? cf.menu : null, str: cf ? cf.str : null, cold: cool > 0.35, usual: !!(o && o.kind === 'usual'), ordered: !!o, via, seen: cf ? cf.seen : null, task: !!tk });
}
// 수치: 사장님과 손님은 신뢰, 채린은 썸, 나머지는 세 잔마다 한 번
function effect(who, o, kind, score, task) {
  const td = TD();
  if (kind === 'empty') { if (who === 'boss') ST.stat('trust', -2, '빈 컵'); return; }
  if (!o) {
    if (td.free[who]) return; td.free[who] = 1;
    if (who === 'boss') ST.stat('trust', 1); else if (who === 'chaerin') ST.stat('crush', 1); else if (PE.STAFF[who]) ST.stat('team', 1);
    return;
  }
  if (score >= 80) {
    if (kind === 'usualGood') { if (who === 'boss') ST.stat('trust', 2, '늘 먹던 거 기억함'); else if (who === 'chaerin') ST.stat('crush', 3, '늘 먹던 거 기억함'); else if (PE.STAFF[who]) ST.stat('team', 2, '늘 먹던 거 기억함'); return; }
    if (task) return; // 할 일 끝낼 때 수치가 붙음
    if (who === 'boss') ST.stat('trust', 2, '커피 입맛 맞춤');
    else if (who === 'chaerin') ST.stat('crush', 2);
    else { td.streak++; if (td.streak % 3 === 0) ST.stat('trust', 1, '커피 척척'); }
  } else if (score < 60) {
    if (who === 'boss' || who === 'client') ST.stat('trust', who === 'client' ? -3 : -2, '커피');
    else if (PE.STAFF[who] && who !== 'kim') ST.stat('team', -1, '커피');
  }
}
// 장난 맞은 사람: 뿜고, 매우면 정수기로 뛰고, 둘레는 웃음
function prankHit(a, who, prank, via, cf) {
  const R0 = lines(who);
  const hot = prank.indexOf('hot') >= 0;
  const line = L(R0[hot ? 'hot' : 'salt'] || RE.guest[hot ? 'hot' : 'salt']);
  if (!a.sitting) a.gesture('HitRecieve');
  sfx.gasp();
  sayBy(a, who, line, { dur: 3.2, imp: true, r: 9 });
  WO.spawnSpill(a.pos.x + Math.sin(a.ry) * 0.55, a.pos.z + Math.cos(a.ry) * 0.55);
  if (!ST.hasTask('mop')) setTimeout(() => ST.addTask('mop', '뿜은 커피 닦기', { trust: 1, hint: '대걸레는 창고에 있어요' }), 1800);
  // 수치: 직접 건넸으면 내 탓, 책상에 몰래 뒀으면 분위기만
  if (via === 'hand') {
    if (who === 'boss') { ST.stat('trust', -6, '커피 장난'); ST.stat('sus', 5); }
    else if (who === 'client') ST.stat('trust', -8, '거래처 커피 장난');
    else if (who === 'chaerin') ST.stat('crush', -6, '커피 장난');
    else if (who === 'choi') ST.stat('hype', 4, '몰카 각');
    else if (who === 'park') ST.stat('team', -3, '커피 장난');
    else if (PE.STAFF[who]) ST.stat('team', who === 'kim' ? -1 : -2, '커피 장난');
    else ST.stat('trust', -2, '손님 커피 장난');
  } else ST.stat('team', -1, '누가 커피에 장난침');
  // 본 사람이 박 과장이면 나중에 사장님 귀에 들어감
  if (cf && cf.seen === 'park' && who !== 'park') setTimeout(() => { ST.msg(BOSS, '박 과장이 그러던데 너 커피에 이상한 거 탄다며? 조심해라'); ST.stat('sus', 6); }, 20000);
  // 둘레 웃음
  let choiSaw = false;
  for (const b of N.list) {
    if (b === a || b.gone || !b.root.visible || b.data.outside || (b.kind !== 'staff') || !LAUGH[b.id]) continue;
    if (U.dist2(b.pos.x, b.pos.z, a.pos.x, a.pos.z) > 49) continue;
    if (b.id === 'choi') choiSaw = true;
    if (Math.random() < 0.65) setTimeout(() => { if (!b.gone) { b.say(L(LAUGH[b.id]), 2.4); if (near(b, 8)) sfx.laughLow(); } }, U.rand(700, 1500));
  }
  if (choiSaw && who !== 'choi') ST.stat('hype', 3, '최 PD가 봄');
  // 매우면 정수기로 뛰어갔다가 자리로
  if (hot && (PE.STAFF[who]) && !a.data.script) {
    setTimeout(() => {
      if (a.gone || a.data.script) return;
      const sp = W.spots.pantry.cooler; a.data.script = true; a.data.cfRun = true;
      a.say('물! 물!', 2, true);
      a.goto(sp.x, sp.z, () => {
        a.faceAngle(sp.ry); a.gesture('Interact'); if (near(a, 8)) sfx.gulp();
        setTimeout(() => {
          if (a.gone) return; a.say('하... 살았다', 2);
          a.data.script = false; a.data.cfRun = false;
          const seat = who === 'boss' ? W.spots.bossSeat : PE.seatOf(who);
          if (seat && (who !== 'boss' || G.flags.bossIn)) a.goto(seat.x, seat.z, () => a.sit(seat, true));
        }, 2200);
      }, { run: true });
    }, 1300);
  }
  bus.emit('coffee.hit', { who, prank, via });
}

// ---------- 책상 배달 ----------
const DESK = []; // { owner, mesh, cup, t }
function deskDrop(owner, tg) {
  const h = P.held; if (!h || h.k !== 'cup') return;
  R.camera.remove(h.mesh);
  const m = h.mesh; m.position.copy(tg.point); m.rotation.set(0, U.rand(0, 6), 0); R.scene.add(m);
  DESK.push({ owner, mesh: m, cup: { full: h.full, cf: h.cf }, drink: 0 });
  H.clearHeld(); sfx.placeClink(0);
}
function deskTick(now) {
  for (let i = DESK.length - 1; i >= 0; i--) {
    const d = DESK[i], a = N.byId[d.owner];
    const seat = PE.seatOf(d.owner);
    const here = a && !a.gone && a.root.visible && !a.data.script && !a.data.outside && a.sitting && seat && U.dist2(a.pos.x, a.pos.z, seat.x, seat.z) < 0.5;
    if (!here) { d.drink = 0; continue; }
    if (!d.drink) { d.drink = now + 1.6; continue; }
    if (now < d.drink) continue;
    DESK.splice(i, 1);
    R.scene.remove(d.mesh);
    if (Math.random() < 0.4) WO.spawnLitter('cup', d.mesh.position.x, d.mesh.position.y, d.mesh.position.z);
    serve(a, d.cup, 'desk');
  }
}

// ---------- 몰래 장난 (탕비실 양념 칸) ----------
const SPICE = { salt: { name: '소금통', act: '소금 몰래 넣기', me: '소금 톡톡. 아무도 못 봤겠지' }, hot: { name: '핫소스', act: '핫소스 몰래 넣기', me: '핫소스 세 방울이면 되겠지' }, decaf: { name: '디카페인 원두', act: '디카페인으로 바꿔치기', me: '오늘 이 커피는 디카페인이다' } };
const zoneOf = (x, z) => (z < 0 ? 'out' : z < 10 ? 'hall' : x < -4 ? 'boss' : x < 1 ? 'ware' : x < 5 ? 'meet' : 'studio');
function seer() {
  const w = ST.watched();
  if (w === 'boss') return { by: N.byId.boss || null, via: 'boss' };
  const zn = zoneOf(P.x, P.z); let best = null, bd = 4.5 * 4.5;
  for (const a of N.list) {
    if (a.kind !== 'staff' || a.id === 'boss' || a.gone || a.carried || !a.root.visible || a.data.outside || a.data.away) continue;
    if (a.bs && a.bs.mode && a.bs.mode !== 'stand') continue;
    if (zoneOf(a.pos.x, a.pos.z) !== zn) continue;
    const dx = P.x - a.pos.x, dz = P.z - a.pos.z, d2 = dx * dx + dz * dz; if (d2 > bd) continue;
    if (d2 > 2 * 2) { const d = Math.sqrt(d2) || 1; if ((Math.sin(a.ry) * dx + Math.cos(a.ry) * dz) / d < 0.25) continue; }
    best = a; bd = d2;
  }
  if (best) return { by: best, via: 'near' };
  if (w === 'cctv') return { by: null, via: 'cctv' };
  if (w === 'rec') return { by: null, via: 'rec' };
  return null;
}
function prank(kind) {
  const h = P.held; if (!h || h.k !== 'cup' || !h.full || !h.cf) return;
  const cf = h.cf;
  if (kind === 'decaf') { if (cf.decaf) { UI.toast('이미 바꿨어요'); return; } cf.decaf = true; sfx.rip(); }
  else { if (cf.prank.indexOf(kind) >= 0) { UI.toast('이미 넣었어요'); return; } cf.prank.push(kind); kind === 'salt' ? sfx.placeClink(2) : sfx.pick(); }
  CH.handAnim('place'); P.push = 0.8;
  TD().prank++;
  H.refreshHeldLabel();
  const w = seer();
  let seen = null;
  if (w && w.via === 'boss') {
    seen = 'boss'; const b = w.by;
    if (b) { b.face(P.x, P.z); if (!b.sitting) b.gesture('HitRecieve'); }
    sayBy(b, 'boss', '야 너 커피에 뭐 넣냐? 그거 누구 거야?', { dur: 3.2, imp: true, talk: !b });
    ST.stat('sus', 12, '커피 장난 들킴'); ST.stat('trust', -3);
  } else if (w && w.via === 'near') {
    seen = w.by.id; const a = w.by;
    a.face(P.x, P.z); a.say(SEE[a.id] || '어? 방금 뭐 넣었어요?', 2.8); UI.say(talkName(a.id), SEE[a.id] || '어? 방금 뭐 넣었어요?', 2.8);
    if (a.id === 'choi') ST.stat('hype', 2);
  } else if (w && w.via === 'cctv') {
    seen = 'cctv';
    setTimeout(() => ST.msg(BOSS, '방금 CCTV로 봤다. 커피에 뭘 넣은 거냐'), 1500);
    ST.stat('sus', 8); ST.stat('trust', -2);
  } else {
    if (w && w.via === 'rec') (G.rec || (G.rec = [])).push({ kind: 'prank', day: G.day, desc: '커피 장난' });
    UI.say('나', SPICE[kind].me, 2);
  }
  if (seen && !cf.seen) cf.seen = seen;
  bus.emit('coffee.prank', { kind, seen });
}

// ---------- 사장님 졸음 (디카페인) ----------
export function dozing() { const f = G.flags; return !!(f && f.cfDoze > G.t && (f.cfDozeAt || 0) <= G.t); }
const DZ = { on: false, zz: 0 };
function dozeTick(now) {
  const f = G.flags, b = N.byId.boss;
  if (!f.cfDoze) { if (DZ.on) DZ.on = false; return; }
  if (G.t >= f.cfDoze) { endDoze(true); return; }
  if (G.t < (f.cfDozeAt || 0)) return;
  if (!b || b.gone || !b.sitting || b.data.outside || !G.flags.bossIn) { endDoze(false); return; }
  if (!DZ.on) {
    DZ.on = true; DZ.zz = 0;
    bus.emit('coffee.doze', { on: true });
    const k = N.byId.kim; if (k && !k.data.outside) ST.msg('김 대리', '야 사장님 존다 ㅋㅋㅋ 지금이 기회다');
  }
  if (now > DZ.zz) { DZ.zz = now + 3.5; b.say(L(['드르렁...', '음냐...', '쿨...']), 2.2); if (near(b, 6)) sfx.snore(); }
}
function endDoze(natural) {
  const f = G.flags, b = N.byId.boss, was = DZ.on;
  f.cfDoze = 0; f.cfDozeAt = 0; DZ.on = false;
  if (was) { bus.emit('coffee.doze', { on: false }); if (natural && b && !b.gone && b.root.visible) b.say('흠... 어디까지 했더라', 2.4); }
}
function wakeBoss() {
  const b = N.byId.boss; endDoze(false);
  if (b) { b.say('어? 어! 안 잤다. 눈 감고 기획한 거다', 3); UI.say(BOSS, '어? 어! 안 잤다. 눈 감고 기획한 거다', 3); }
  sfx.gasp();
}

// ---------- 줄 서는 손님 (하루 몇 번) ----------
// 누가 오든 queueUp(a) 하나로 줄에 세운다. 혼자 돌 때는 spawnGuest가 바깥 손님을 만들고,
// 통합 뒤에는 L의 옆 팀 사원이 들어올 때 LG.HOOK.go(a) -> takeGuest(a)로 묻는다. 받으면 true.
// 받은 사람은 커피를 받거나 기다리다 지치면 PE.guestNext(a)(받았을 때)나 PE.fanLeave(a, true)(지쳤을 때)로 L 쪽에 돌려준다.
const GUESTS = [];
const LINE_MAX = 4; // 남의 손님(L)을 하루에 받는 최대 수. 줄 주문은 하루 몇 번만
export const OPT = { ownGuests: true }; // 혼자 만든 손님. linkLounge가 끈다
const qSpot = (i) => { const q = W.spots.cfQueue || [[-3.6, 1.5]]; const s = q[Math.min(i, q.length - 1)]; return { x: s[0], z: s[1] }; };
const peFn = (n) => { const f = PE[n]; return typeof f === 'function' ? f : null; }; // 통합 뒤에 생기는 함수(guestNext)도 경고 없이 찾기
function lineOpen() {
  if (!ready || G.phase !== 'work' || GUESTS.length >= 3) return false;
  const f = G.flags.cf; if (!f || f.d !== ST.dayKey()) return false;
  const endT = G.day === 6 ? CFG.SUN_END : CFG.WORK_END;
  return !(G.t >= CFG.LUNCH && G.t < CFG.LUNCH + 60) && !G.flags.lunchOut && G.t < endT - 30;
}
// 이 사람을 커피 손님으로 받기. LG.HOOK.go = (a) => CF.takeGuest(a)
export function takeGuest(a) {
  if (!a || a.gone || (a.data && a.data.cfGuest) || !lineOpen()) return false;
  const f = G.flags.cf;
  if ((f.lg || 0) >= LINE_MAX || G.t < (f.lgNext || 0)) return false;
  f.lg = (f.lg || 0) + 1; f.lgNext = G.t + U.ri(35, 60);
  queueUp(a, true);
  return true;
}
function queueUp(a, borrowed) {
  a.data.cfGuest = true;
  if (borrowed) { a.data.cfBorrow = { script: a.data.script, brain: a.brain, state: a.state }; a.brain = null; }
  a.data.script = true; a.state = 'cfIn';
  GUESTS.push(a);
  const q = qSpot(GUESTS.indexOf(a));
  const arrive = () => {
    if (a.gone || !a.data.cfGuest) return;
    a.faceAngle(0); a.state = 'cfWait';
    const o = mkOrder(a.id, { via: 'line', due: G.t + U.ri(32, 42) });
    announce(o, a);
  };
  if (borrowed) a.goto(q.x, q.z, arrive); else PE.walkIn(a, q.x, q.z, arrive);
}
function spawnGuest() {
  if (!lineOpen()) return;
  const st = U.pick(W.spots.street);
  const model = U.pick(GUEST_MODELS);
  if (!R.chars || !R.chars[model]) return;
  const a = new PE.Agent(U.uid('cfg'), model, { kind: 'visitor', name: U.pick(GUEST_NAMES), colors: 'random', x: st[0], z: st[1] + U.rand(-0.3, 0.3), speed: U.rand(1.2, 1.45) });
  queueUp(a, false);
}
// served: 커피를 받고 가면 true, 기다리다 지쳐 가면 false
function guestLeave(a, served) {
  const i = GUESTS.indexOf(a); if (i >= 0) GUESTS.splice(i, 1);
  for (const o of ordersOf(a.id)) removeOrder(o);
  const bw = a.data && a.data.cfBorrow;
  if (a.data) { a.data.cfGuest = false; a.data.cfBorrow = null; }
  if (!a.gone) {
    if (bw) {
      a.data.script = bw.script; a.brain = bw.brain; a.state = bw.state;
      const next = served ? peFn('guestNext') || PE.fanLeave : PE.fanLeave;
      if (next) next(a, !served); else PE.walkOut(a);
    } else { a.state = 'leave'; PE.walkOut(a); }
  }
  GUESTS.forEach((g, k) => { if (!g.gone && g.state === 'cfWait') { const q = qSpot(k); g.goto(q.x, q.z, () => { if (!g.gone) g.faceAngle(0); }); } });
}
// 통합 한 줄: CF.linkLounge(LG). 재료를 L 것으로 읽고, 옆 팀 사원을 줄 손님으로 받고, 혼자 만들던 손님은 끈다
export function linkLounge(LG) {
  if (!LG) return;
  setStock(LG);
  if (LG.HOOK) { LG.HOOK.go = (a) => takeGuest(a); OPT.ownGuests = false; }
}

// ---------- 하루 흐름 ----------
export function init(h) {
  Object.assign(H, h);
  bus.on('ui', (a, v) => { if (a === 'cfMenu') pickMenu(v); else if (a === 'cfNote') noteTap(v); });
  window.addEventListener('keydown', (e) => {
    if (!UIP.open || e.ctrlKey || e.metaKey) return;
    if (e.key === ' ') { e.preventDefault(); if (!e.repeat) holdStart(); return; }
    if (!e.repeat && /^[1-5]$/.test(e.key)) pickMenu(KEYS[Number(e.key) - 1]);
  });
  window.addEventListener('keyup', (e) => { if (e.key === ' ' && UIP.open) { e.preventDefault(); holdEnd(); } });
  window.addEventListener('blur', () => holdEnd());
}
// 무료 모델 (assets/cafe, CREDITS.txt 14번): 바 위 우유팩과 시럽, 탕비실 양념 칸
const MODELS = {};
function fit(src, h) {
  const inner = src.clone(true);
  const g = new THREE.Group(); g.add(inner);
  inner.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(inner), sz = bb.getSize(new V3()), c = bb.getCenter(new V3());
  const k = h / (sz.y || 1);
  inner.scale.setScalar(k); inner.position.set(-c.x * k, -bb.min.y * k, -c.z * k);
  g.traverse((q) => { if (q.isMesh) { q.castShadow = true; q.receiveShadow = true; } });
  return g;
}
const PLACE = [
  ['milk', -3.62, 2.3, 1.0, 0.24, 0.3],
  ['syrup', -3.9, 2.32, 1.0, 0.2, 0],
  ['salt', 7.74, 6.86, 0.92, 0.12, 0],
  ['hotsauce', 7.74, 7.04, 0.92, 0.19, 0.4],
  ['decaf', 7.72, 7.24, 0.92, 0.2, -Math.PI / 2],
];
function placeModels() {
  const gl = new GLTFLoader();
  for (const p of PLACE) {
    gl.load('assets/cafe/' + p[0] + '.glb', (g) => {
      MODELS[p[0]] = g.scene;
      const m = fit(g.scene, p[4]); m.position.set(p[1], p[3], p[2]); m.rotation.y = p[5]; R.scene.add(m);
    }, undefined, (e) => console.warn('cafe ' + p[0], e));
  }
  // 집을 곳은 모델이 늦게 와도 바로 쓰게 미리 둠
  const hb = (kind, x, z, h) => WO.hitBox(new THREE.Box3(new V3(x - 0.07, 0.92, z - 0.08), new V3(x + 0.07, 0.92 + h, z + 0.08)), { t: 'cfSpice', kind }, 0.03);
  hb('salt', 7.74, 6.86, 0.13); hb('hot', 7.74, 7.04, 0.2); hb('decaf', 7.72, 7.24, 0.2);
}
function css() {
  if (document.getElementById('cfStyle')) return;
  const s = document.createElement('style'); s.id = 'cfStyle';
  s.textContent = `
#desk .dkTop b{color:#ffd9a0}
.cfNotes{display:flex;gap:8px;overflow-x:auto;padding:4px 2px 10px;min-height:84px;box-sizing:border-box}
.cfNote{flex:none;width:100px;min-height:76px;border:0;border-radius:3px;background:#ffe066;color:#2b2b2b;padding:6px 7px;text-align:left;font:800 13px/1.25 var(--f);box-shadow:0 3px 8px rgba(0,0,0,.35);transform:rotate(-2deg);cursor:pointer}
.cfNote:nth-child(2n){transform:rotate(1.6deg);background:#ffd8a8}
.cfNote:nth-child(3n){background:#c3fae8}
.cfNote b{display:flex;justify-content:space-between;font-size:12px;color:#5c4a00}
.cfNote b em{font-style:normal;font-size:10px;background:rgba(0,0,0,.12);border-radius:5px;padding:0 4px}
.cfNote span{display:block;font-size:15px;font-weight:900;margin-top:2px;word-break:keep-all}
.cfNote i{display:block;font-style:normal;font-size:11px;color:#6b5f3a;margin-top:3px}
.cfNote.urg{box-shadow:0 0 0 3px #ff6b6b,0 3px 8px rgba(0,0,0,.35)}
.cfNote.sel{outline:3px solid #fff;outline-offset:1px}
.cfNone{color:#8f9bb0;font-weight:700;font-size:13px;padding:10px 2px}
.cfMenus{display:grid;grid-template-columns:repeat(3,1fr);gap:7px;margin:2px 0 10px}
.cfM{position:relative;min-height:58px;border:0;border-radius:12px;background:#2a3348;color:#e9edf3;font:900 17px var(--f);box-shadow:0 3px 0 rgba(0,0,0,.4);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;cursor:pointer;padding:4px}
.cfM small{font-size:11px;font-weight:700;color:#8f9bb0}
.cfM i{position:absolute;left:7px;top:5px;font-style:normal;font-size:10px;color:#6c7a93}
.cfM.on{background:#ffd9a0;color:#3b2a20}.cfM.on small,.cfM.on i{color:#6b4f3a}
.cfM.off{opacity:.42}
.cfG{position:relative;height:30px;border-radius:15px;background:#0f1522;overflow:hidden;margin:4px 0 3px}
.cfG u{position:absolute;left:0;top:0;bottom:0;width:0;background:linear-gradient(90deg,#d9b48a,#6b3f1f)}
.cfG.hot u{background:linear-gradient(90deg,#d9b48a,#6b3f1f 70%,#e03131)}
.cfG i{position:absolute;top:0;bottom:0;border-left:2px dashed rgba(255,255,255,.35)}
.cfZ{display:flex;font-size:11px;font-weight:800;color:#8f9bb0;margin-bottom:10px;white-space:nowrap}
.cfZ span{text-align:center;overflow:hidden}.cfZ .ov{color:#ff8a8a}
.cfHold{width:100%;min-height:64px;border:0;border-radius:16px;background:#ffd9a0;color:#3b2a20;font:900 19px var(--f);box-shadow:0 4px 0 rgba(0,0,0,.45);touch-action:none;user-select:none;-webkit-user-select:none;cursor:pointer}
.cfHold small{display:block;font-size:11px;font-weight:700;opacity:.6}
.cfHold.on{transform:translateY(3px);box-shadow:0 1px 0 rgba(0,0,0,.45);background:#ffc46b}
.cfHold:disabled{opacity:.45;cursor:default}
@media (max-height:480px){.cfNotes{min-height:70px}.cfNote{min-height:62px}.cfM{min-height:46px}.cfHold{min-height:50px}}
`;
  document.head.appendChild(s);
}
export function initWorld() {
  css();
  placeModels();
  ready = true;
}
export function onDayStart() {
  close();
  const c = C(), dk = ST.dayKey();
  let f = G.flags.cf;
  if (!f || f.d !== dk) {
    c.orders = [];
    const first = G.day === 0 && ST.wk() <= 1;
    const g = first ? [U.ri(840, 900)] : [U.ri(600, 690), U.ri(830, 900)].concat(Math.random() < 0.6 ? [U.ri(950, 1010)] : []);
    f = G.flags.cf = { d: dk, next: first ? U.ri(620, 650) : U.ri(560, 580), g, gi: 0 };
  }
  for (const d of DESK) R.scene.remove(d.mesh);
  DESK.length = 0;
  // 어제 줄에 남은 사람: 내가 만든 손님은 지우고, L에게 빌린 사람은 원래대로 돌려 둔다
  for (const a of GUESTS) {
    if (a.gone) continue;
    const bw = a.data.cfBorrow; a.data.cfGuest = false; a.data.cfBorrow = null;
    if (bw) { a.data.script = bw.script; a.brain = bw.brain; a.state = bw.state; } else a.remove();
  }
  GUESTS.length = 0;
  DZ.on = false;
  if (G.flags.cfDoze && G.flags.cfDoze < G.t) { G.flags.cfDoze = 0; G.flags.cfDozeAt = 0; }
  TD();
}
let acc = 0, lblT = 0, lastLbl = '';
export function update(dt) {
  if (!ready) return;
  // 머신 꾹 누르는 중
  if (UIP.open && UIP.hold) {
    UIP.fill += dt / FILL_SEC;
    if (UIP.fill >= OVER) overflow();
    drawFill();
  }
  acc += dt; if (acc < 0.25) return;
  const step = acc; acc = 0;
  const now = performance.now() / 1000;
  const c = C(), f = G.flags.cf;
  // 이어 하기 뒤에도 맞게: 사라진 손님, 끝난 할 일과 엮인 주문은 지움
  for (let i = c.orders.length - 1; i >= 0; i--) {
    const o = c.orders[i];
    if (o.via === 'line') { const a = N.byId[o.who]; if (!a || a.gone) { c.orders.splice(i, 1); continue; } }
    if (o.task) { const t = taskOf(o); if (!t || t.done || t.failed) { c.orders.splice(i, 1); continue; } }
  }
  for (let i = GUESTS.length - 1; i >= 0; i--) if (GUESTS[i].gone) GUESTS.splice(i, 1);
  const working = G.phase === 'work' && G.clockIn != null && !G.flags.workEnded;
  if (working && f && f.d === ST.dayKey()) {
    const endT = G.day === 6 ? CFG.SUN_END : CFG.WORK_END;
    const lunch = G.t >= CFG.LUNCH && G.t < CFG.LUNCH + 60;
    // 기본 주문
    if (G.t >= f.next) {
      let gap = U.ri(30, 50) * (G.day === 0 && ST.wk() <= 1 ? 1.25 : 1);
      if (lunch || G.flags.lunchOut || G.t > endT - 25 || c.orders.length >= 3 || !baseOrder()) gap = U.ri(6, 10);
      f.next = G.t + gap;
    }
    // 줄 서는 손님
    if (OPT.ownGuests && f.g && f.gi < f.g.length && G.t >= f.g[f.gi]) {
      f.gi++;
      if (!lunch && G.t < endT - 30) { spawnGuest(); if (Math.random() < 0.5) setTimeout(spawnGuest, 2200); }
    }
    // 늦은 주문
    for (let i = c.orders.length - 1; i >= 0; i--) {
      const o = c.orders[i]; if (o.task || G.t <= o.due) continue;
      c.orders.splice(i, 1); TD().late++;
      const a = N.byId[o.who];
      const line = L(lines(o.who).late || RE.guest.late);
      if (o.via === 'line') { if (a && !a.gone) { a.say(line, 2.6); guestLeave(a, false); } ST.stat('trust', -1, '커피 바 줄'); continue; }
      if (a && near(a, 7)) sayBy(a, o.who, line, { dur: 2.6 }); else ST.msg(talkName(o.who), line);
      if (o.who === 'boss') ST.stat('trust', -2, '커피 안 옴'); else if (PE.STAFF[o.who] && o.who !== 'kim') ST.stat('team', -1, '커피 안 옴');
    }
  }
  deskTick(now);
  dozeTick(now);
  // 손에 든 컵 이름 (식는 중)
  lblT += step;
  if (lblT > 1) { lblT = 0; const h = P.held; if (h && h.k === 'cup' && h.cf) { const n = cupName(h); if (n !== lastLbl) { lastLbl = n; H.refreshHeldLabel(); } } }
  // 판이 열려 있으면 쪽지 새로
  if (UIP.open && !UIP.hold) { const k = notesKey(); if (k !== UIP.notesKey) { UIP.notesKey = k; const el = document.getElementById('cfNotes'); if (el) el.innerHTML = notesHtml(); } }
}

// ---------- 무엇을 할 수 있나 (main.js context0이 먼저 물음) ----------
export function context(tg) {
  if (!ready || !tg) return null;
  const t = tg.t, ref = tg.ref;
  if (t === 'cfBar' || t === 'coffee') return { a: '커피 타기', doA: () => openPanel(t === 'cfBar' ? 'bar' : 'pantry') };
  if (t === 'cfSpice') return { a: SPICE[tg.kind] ? SPICE[tg.kind].name : '양념', doA: () => UI.toast('커피를 타 와야 넣죠') };
  if (t === 'npc' && ref && ref.id === 'boss' && dozing()) return { a: '사장님 깨우기', doA: wakeBoss };
  return null;
}
export function contextHeld(tg, h) {
  if (!ready || !h || h.k !== 'cup') return null;
  const t = tg ? tg.t : null, ref = tg ? tg.ref : null;
  const c = { b: '내려놓기', doB: () => H.putSmall(tg) };
  if (!h.full) {
    if (t === 'cfBar' || t === 'coffee') { c.a = '커피 내리기'; c.doA = () => openPanel(t === 'cfBar' ? 'bar' : 'pantry'); return c; }
    return null;
  }
  if (t === 'cfSpice' && SPICE[tg.kind]) {
    const done = tg.kind === 'decaf' ? h.cf && h.cf.decaf : h.cf && h.cf.prank.indexOf(tg.kind) >= 0;
    c.a = done ? '이미 넣었어요' : SPICE[tg.kind].act; c.doA = () => prank(tg.kind); return c;
  }
  if (t === 'npc' && canServe(ref)) {
    const o = ordersOf(ref.id)[0];
    c.a = o ? `${nameOf(ref.id)}에게 ${noteLabel(o)} 드리기` : `${nameOf(ref.id)}에게 커피 드리기`;
    c.doA = () => {
      const cup = { full: h.full, cf: h.cf };
      R.camera.remove(h.mesh); H.clearHeld(); sfx.place();
      if (ref.id === 'boss' && dozing()) wakeBoss();
      serve(ref, cup, 'hand');
      if (ref.data && ref.data.cfGuest) setTimeout(() => { if (!ref.gone && ref.data.cfGuest) guestLeave(ref, true); }, 1800);
    };
    return c;
  }
  const own = H.deskOwnerAt ? H.deskOwnerAt(tg) : null;
  if (own && own !== 'me' && PE.STAFF[own]) { c.a = `${nameOf(own)} 책상에 두기`; c.doA = () => deskDrop(own, tg); return c; }
  return null;
}

// ---------- 하루 정산 한 줄 (main.js endDay) ----------
// 이번 주 배달 수 (주 결과 화면). G.coffee.wk에 저장
function WK() { const c = C(), w = ST.wk(); if (!c.wk || c.wk.w !== w) c.wk = { w, served: 0 }; return c.wk; }
export function weekServed() { return WK().served; }
// 오늘 커피 숫자 (탄 잔, 배달, 입맛 맞힘, 놓친 주문, 몰래 장난)
export function today() { const d = TD(); return { made: d.made, served: d.served, good: d.good, late: d.late, prank: d.prank }; }
export function reportRow(row) {
  const d = TD();
  const sub = [d.made ? `탄 커피 ${d.made}잔` : '', d.good ? `입맛 맞힘 ${d.good}잔` : '', d.late ? `놓친 주문 ${d.late}` : '', d.prank ? `몰래 장난 ${d.prank}번` : ''].filter(Boolean).join(', ');
  return row('커피 배달', d.served, '잔', sub, d.late > d.good ? 'bad' : '');
}
