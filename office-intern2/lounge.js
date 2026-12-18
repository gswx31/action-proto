// L(oi2): 라운지 스낵바. 옛 쇼룸 선반과 탕비실 선반, 음료 냉장고, 커피 바 재료 칸을 채우는 일
// 상태 G.pantry = { budget 이번 주 법카 예산, spent 이번 주 쓴 돈, empty { 물건: 다 떨어진 시각 }, wk 몇째 주, pen { 물건: 벌점 단계와 dayKey }, said { 물건: 직원방에 올린 dayKey }, talk { 말: 주차 } }
// 하루 기록 G.today/G.week: took 꺼내 간 것, emptyMin 빈 칸 시간(물건 하나가 1분 비면 1), spent 법카로 쓴 돈, missed 못 꺼내 간 사람
// 내보내는 신호(story.js가 받음): lounge.take { who, p, left }, lounge.empty { p, who }, lounge.long { p, min, lv }, lounge.refill { p, min },
//   lounge.gift { who, items }, lounge.hoard { who, p, n }, lounge.caught { who, n }, lounge.budget { kind, spent, budget, day }
import { G, W, P, N, U, PRODUCTS, SNACKS, DRINKS, BAR, bus } from './core.js';
import * as WO from './world.js';
import * as PE from './people.js';
import * as DR from './director.js';
import * as UI from './ui.js';

export const LOUNGE = SNACKS.concat(DRINKS);
const ALL = LOUNGE.concat(BAR);
export const BUDGET = 250000;
// 우리 회사 사람마다 좋아하는 것 (다른 담당이 대사에 쓸 수 있게 내보냄)
export const LIKES = { kim: 'ramen', chaerin: 'cola', choi: 'energy', park: 'water', newbie: 'choco' };
// C(커피 바)가 쓰는 갈고리: 옆 팀 사원이 들어오면 먼저 물어봄. go(a)가 true면 그 사람은 C가 데려감(끝나면 PE.guestNext(a)나 PE.fanLeave(a))
export const HOOK = { go: null };

const dk = () => G.day + 7 * ((G.week_n || 1) - 1);
const H = (h, m) => h * 60 + (m || 0);

// ---------- 상태 ----------
export function freshPantry() { return { budget: BUDGET, spent: 0, empty: {}, wk: G.week_n || 1, pen: {}, said: {}, talk: {} }; }
export function ensure() {
  let s = G.pantry;
  if (!s || typeof s !== 'object') s = G.pantry = freshPantry();
  for (const k of ['empty', 'pen', 'said', 'talk']) if (!s[k] || typeof s[k] !== 'object') s[k] = {};
  if (!(s.budget > 0)) s.budget = BUDGET;
  if (typeof s.spent !== 'number') s.spent = 0;
  // 주가 바뀌면 예산을 새로 채움
  if (s.wk !== (G.week_n || 1)) { s.wk = G.week_n || 1; s.budget = BUDGET; s.spent = 0; s.empty = {}; s.pen = {}; s.talk = {}; }
  return s;
}
function bump(k, n) { for (const o of [G.today, G.week]) if (o) o[k] = (o[k] || 0) + n; }

// ---------- 칸 ----------
const isLoungeSlot = (s) => s.zone === 'show' || s.zone === 'pan' || s.zone === 'fridge';
// 라운지(간식, 음료) 칸에 든 수. bar면 커피 바 재료 칸만
export function stockOf(p) { let n = 0; for (const s of W.slots) if (s.p === p && (PRODUCTS[p].zone === 'bar' ? s.zone === 'bar' : isLoungeSlot(s))) n += s.n; return n; }
// 이름표가 붙은 물건 (칸이 비어도 이름이 남은 것까지)
export function labeled(p) { return W.slots.some((s) => s.p === p && WO.isLounge(s)); }
// C용: 커피 바 재료 칸에 남은 수, 쓰기(모자라면 있는 만큼만 쓰고 쓴 수를 돌려줌)
export function barStock(p) { let n = 0; for (const s of W.slots) if (s.zone === 'bar' && s.p === p) n += s.n; return n; }
export function barUse(p, n) {
  n = n === undefined ? 1 : n | 0; let used = 0;
  const L = W.slots.filter((s) => s.zone === 'bar' && s.p === p && s.n > 0).sort((a, b) => a.n - b.n);
  for (const s of L) { if (used >= n) break; const k = Math.min(s.n, n - used); WO.slotSet(s, p, s.n - k); used += k; }
  if (used && barStock(p) <= 0) bus.emit('lounge.empty', { p, who: null });
  return used;
}
// 사람이 갈 칸: 물건이 든 칸 중 가까운 곳, 없으면 이름표만 남은 칸. 냉장고 음료를 먼저 봄
export function pickSlot(p, x, z) {
  let best = null, bd = 1e9;
  for (const s of W.slots) {
    if (s.p !== p || !isLoungeSlot(s)) continue;
    const d = U.dist2(s.origin.x, s.origin.z, x, z) * (s.n > 0 ? 1 : 30) * (s.zone === 'fridge' ? 0.6 : 1);
    if (d < bd) { bd = d; best = s; }
  }
  return best;
}
export function standAt(s, out) { const v = s.origin.clone().addScaledVector(s.fwd, s.d / 2 + 0.5); v.y = 0; return out ? out.copy(v) : v; }
// 하나 꺼냄. 고른 칸이 비었으면 같은 물건 다른 칸에서
export function take(p, who, s) {
  if (!s || s.p !== p || s.n <= 0) s = W.slots.find((x) => x.p === p && x.n > 0 && isLoungeSlot(x));
  if (!s) return null;
  WO.slotSet(s, p, s.n - 1);
  bump('took', 1);
  bus.emit('lounge.take', { who: who || null, p, left: stockOf(p) });
  return s;
}
// 찾는 게 없을 때 (people.js). 정산의 '못 꺼내 간 사람'
export function noStock(a, p) { bump('missed', 1); bus.emit('lounge.empty', { p, who: a || null }); }
// 뭘 먹을지. 우리 직원은 좋아하는 것 위주, 옆 팀은 이름표 붙은 것 중에서
export function wantOf(a, not) {
  const like = a && LIKES[a.id];
  if (like && like !== not && Math.random() < 0.7) return like;
  const L = LOUNGE.filter((p) => p !== not && labeled(p));
  const full = L.filter((p) => stockOf(p) > 0);
  if (not) return full.length ? U.pick(full) : null; // 못 찾고 다른 걸 고를 때는 있는 것만
  return L.length ? U.pick(full.length && Math.random() < 0.75 ? full : L) : U.pick(LOUNGE);
}
// 아무거나 있는 것 (못 찾고 다른 걸 고를 때)
export function anyStocked(not) { const L = LOUNGE.filter((p) => p !== not && stockOf(p) > 0); return L.length ? U.pick(L) : null; }

// ---------- 말 ----------
const TAKE = {
  kim: { ramen: ['역시 오후엔 컵라면이지', '이거 하나 먹고 일한다 진짜로', '물 끓이러 간다'] },
  chaerin: { cola: ['제로콜라 있다! 살았다', '이거 없으면 시안 못 고쳐요', '아 시원해'] },
  choi: { energy: ['이거 없으면 편집 못 해', '오늘 세 캔째다. 세지 마라', '심장아 버텨라'] },
  park: { water: ['물은 하루 두 병이다. 건강이 재산이야', '생수 제자리에 잘 있네', '이런 건 꼬박꼬박 채워 놔야지'] },
  newbie: { choco: ['초코바 하나만 먹을게요', '단 거 먹으면 일이 잘돼요 진짜로', '저 이거 두 번째 아니에요'] },
};
const TAKE_ANY = ['오 이거 있네', '하나만 가져갈게요', '잠깐 당 충전', '이거 맛있는 거잖아'];
const GUEST_TAKE = ['저희 팀 라운지는 맨날 비어 있어서요', '하나만 가져갈게요', '여기 라운지 좋다', '옆 팀인데 하나만요', '오 {p} 있네', '{p} 여기 있었구나'];
const EMPTY = {
  kim: { ramen: ['컵라면 또 없어? 누가 다 먹었냐', '라면 없으면 나 오후 못 버틴다'] },
  chaerin: { cola: ['아 제로콜라 없네...', '제로콜라 다 떨어졌어요?'] },
  choi: { energy: ['에너지드링크 없으면 오늘 편집 끝이다', '캔 하나도 없네. 큰일이다'] },
  park: { water: ['생수가 없네. 이건 좀 채워 놔야지', '물이 떨어지면 안 되지'] },
  newbie: { choco: ['초코바 다 떨어졌네요...', '어 초코바 없어요?'] },
};
const EMPTY_ANY = ['{p} 없네', '{p} 다 떨어졌어?', '여기 {p} 칸 비었는데'];
const GUEST_EMPTY = ['{p} 없네요. 다음에 올게요', '여기도 {p} 없구나', '{p} 다 떨어졌네', '헛걸음했다'];
const ALT = ['그럼 이거라도', '이거라도 먹어야지', '아쉬운 대로 이거'];
const nm = (p) => (PRODUCTS[p] ? PRODUCTS[p].name : '간식');
const fill = (s, p) => s.replace(/\{p\}/g, nm(p));
export function sayTake(a, p) {
  if (a.data.alt) { a.data.alt = false; return U.pick(ALT); }
  const T = TAKE[a.id] && TAKE[a.id][p];
  if (T) return U.pick(T);
  if (a.kind === 'fan') return Math.random() < 0.45 ? fill(U.pick(GUEST_TAKE), p) : '';
  return Math.random() < 0.4 ? U.pick(TAKE_ANY) : '';
}
export function sayEmpty(a, p) {
  const T = EMPTY[a.id] && EMPTY[a.id][p];
  if (T) return U.pick(T);
  return fill(U.pick(a.kind === 'fan' ? GUEST_EMPTY : EMPTY_ANY), p);
}
// 직원방에 올리는 빈 칸 투덜 (story.js가 씀)
const ROOM_EMPTY = {
  kim: ['라운지 컵라면 누가 다 먹음? ㅋㅋ', '컵라면 칸 비었다. 이거 회사 복지 아니었냐'],
  chaerin: ['제로콜라 떨어졌어요 ㅠㅠ 누가 좀 채워 주세요', '냉장고에 제로콜라 하나도 없어요...'],
  choi: ['에너지드링크 없음. 오늘 편집 늦어지면 그거 때문이다', '냉장고 에너지드링크 누가 다 털어 감?'],
  park: ['라운지 생수가 없습니다. 담당자는 확인 바랍니다', '생수 같은 건 떨어지기 전에 채워 둡시다'],
  newbie: ['초코바 다 떨어졌어요... 제가 주문해도 되나요?', '라운지 초코바 칸 비었어요!'],
};
export function roomEmpty(id, p) {
  const L = ROOM_EMPTY[id];
  if (L && LIKES[id] === p) return U.pick(L);
  return U.pick([`라운지 ${U.josa(nm(p), '이', '가')} 없네요`, `${nm(p)} 다 떨어졌어요`, `${nm(p)} 칸 비었어요. 누가 좀 채워 줘요`]);
}

// ---------- 매 게임 분 (story.js onMinute, 근무 중에만) ----------
export function minute(t, endT) {
  const s = ensure();
  // 빈 칸 시간: 이름표 붙은 물건이 다 떨어져 있으면 1분씩
  for (const p of ALL) {
    const was = s.empty[p];
    if (!labeled(p)) { if (was != null) delete s.empty[p]; continue; }
    if (stockOf(p) > 0) { if (was != null) { delete s.empty[p]; delete s.pen[p]; bus.emit('lounge.refill', { p, min: t - was }); } continue; }
    if (was == null) { s.empty[p] = t; continue; }
    bump('emptyMin', 1);
    const min = t - was, pen = s.pen[p];
    const lv = min >= 90 ? 2 : min >= 40 ? 1 : 0;
    if (lv && !(pen && pen.d === dk() && pen.lv >= lv)) { s.pen[p] = { d: dk(), lv }; bus.emit('lounge.long', { p, min, lv }); }
  }
  // 옆 팀 사원
  const F = G.flags;
  if (typeof F.nextGuest !== 'number') F.nextGuest = U.rand(15, 25);
  F.nextGuest -= 1;
  if (F.nextGuest > 0 || t >= endT - 15) return;
  const inside = N.list.filter((a) => a.kind === 'fan' && !a.gone && !a.data.weird).length;
  if (inside >= (F.popup ? 6 : 3)) return;
  const busyT = (t >= 720 && t < 780) || (t >= 900 && t < 960);
  F.nextGuest = [16, 14, 14, 13, 13, 22, 25][G.day] * (busyT ? 0.75 : 1) * (DR.busy() ? 1.4 : 1) * (F.thRate || 1) * U.rand(0.7, 1.3);
  PE.spawnGuest();
}

// ---------- 하루 시작 (story.js startDay) ----------
export function dayStart() {
  ensure();
  const T = G.today; T.took = T.took || 0; T.emptyMin = T.emptyMin || 0; T.spent = T.spent || 0; T.missed = T.missed || 0;
  G.flags.nextGuest = U.rand(15, 25);
  for (const p in G.pantry.empty) G.pantry.empty[p] = G.t; // 밤사이는 빈 칸 시간에 안 셈
  // 사람 사건: 하루에 하나쯤. 고른 시각을 G.flags에 남겨 이어 하기로 같은 날 또 돌아도 한 번만
  let f = G.flags.lgEv;
  if (!f || f.d !== dk()) {
    const r = Math.random(), sun = G.day === 6;
    f = G.flags.lgEv = { d: dk(), give: !sun && r < 0.3 ? H(U.ri(10, 15), U.ri(0, 50)) : -1, hoard: !sun && r >= 0.3 && r < 0.6 ? H(U.ri(10, 16), U.ri(0, 50)) : -1, done: {} };
  }
  if (f.give > 0 && !f.done.give) DR.at(f.give, 'lgGive', giverEv, { cue: 'door', max: 25, when: () => G.phase === 'work' && !UI.UIS.stream });
  if (f.hoard > 0 && !f.done.hoard) DR.at(f.hoard, 'lgHoard', hoardEv, { cue: 'door', max: 25, when: () => G.phase === 'work' && !UI.UIS.stream });
  // 일요일 오전: 이번 주 아끼면서 안 비웠으면 칭찬, 너무 썼으면 한 소리
  if (G.day === 6 && G.pantry.talk.week !== (G.week_n || 1)) DR.at(H(10, U.ri(0, 30)), 'lgWeek', weekTalk, { cue: 'msg', rest: 6 });
}
function weekTalk() {
  const s = ensure(); if (s.talk.week === (G.week_n || 1)) return false;
  s.talk.week = G.week_n || 1;
  const em = (G.week && G.week.emptyMin) || 0;
  bus.emit('lounge.budget', { kind: s.spent <= s.budget * 0.85 && em < 150 ? 'good' : s.spent > s.budget ? 'weekOver' : 'week', spent: s.spent, budget: s.budget, emptyMin: em });
  return 'quick';
}

// ---------- 법카 (main.js placeOrder가 부름) ----------
// list: [[물건 또는 개인 쇼핑 이름, 상자 수]]. 굿즈 재고는 회사 물건이라 라운지 예산에 안 넣음
export function ordered(list) {
  const s = ensure(); let won = 0, snack = 0;
  for (const [k, n] of list) {
    const p = PRODUCTS[k];
    if (p && p.zone === 'goods') continue;
    const v = UI.cartPrice(k) * n; won += v;
    if (p && p.zone === 'lounge') snack += v;
  }
  if (!won) return 0;
  const before = s.spent; s.spent += won; bump('spent', won);
  const day = (G.today.spent || 0), b = s.budget;
  // 하루에 간식으로만 10만 원 넘게 시키면, 예산의 80%를 넘으면, 다 쓰면 한 번씩
  if (snack && G.today.spent >= 100000 && s.talk.big !== dk()) { s.talk.big = dk(); bus.emit('lounge.budget', { kind: 'big', spent: s.spent, budget: b, day }); }
  else if (before <= b && s.spent > b && s.talk.over !== s.wk) { s.talk.over = s.wk; bus.emit('lounge.budget', { kind: 'over', spent: s.spent, budget: b, day }); }
  else if (before <= b * 0.8 && s.spent > b * 0.8 && s.spent <= b && s.talk.warn !== s.wk) { s.talk.warn = s.wk; bus.emit('lounge.budget', { kind: 'warn', spent: s.spent, budget: b, day }); }
  if (s.spent > b) UI.toast('이번 주 법카 예산을 넘었어요', 'bad');
  return won;
}
// 오피스몰 맨 위 예산 줄 (ui.js EXT.mallTop). tot는 장바구니 합계
function mallTop(tot) {
  const s = ensure(); css();
  const left = s.budget - s.spent, after = left - (tot || 0), pct = U.clamp(s.spent / s.budget, 0, 1) * 100;
  return `<div class="lgBud${left < 0 ? ' over' : ''}"><div class="t"><b>이번 주 법카 예산</b><span>${U.won(s.spent)} 썼어요 <small>/ ${U.won(s.budget)}</small></span></div>`
    + `<i><u style="width:${pct.toFixed(1)}%"></u></i>`
    + `<div class="t2">${left >= 0 ? `남은 돈 <b>${U.won(left)}</b>` : `<b class="bad">${U.won(-left)} 넘게 썼어요</b>`}${tot ? ` <em class="${after < 0 ? 'bad' : ''}">이대로 주문하면 ${after >= 0 ? U.won(after) + ' 남아요' : U.won(-after) + ' 넘어요'}</em>` : ''}</div></div>`;
}
let cssOn = false;
function css() {
  if (cssOn) return; cssOn = true;
  const st = document.createElement('style'); st.id = 'oiLounge';
  st.textContent = `
.lgBud{background:#f3f7f2;border:1px solid #cfe3cc;border-radius:10px;padding:8px 10px;margin:0 0 8px;font-size:13px;color:#2b2d42}
.lgBud .t{display:flex;justify-content:space-between;align-items:baseline;gap:8px}
.lgBud .t span{font-weight:700}.lgBud .t small{color:#7a7f87;font-weight:400}
.lgBud i{display:block;height:6px;border-radius:3px;background:#dde5db;margin:6px 0 5px;overflow:hidden}
.lgBud i u{display:block;height:100%;background:#2f9e44;border-radius:3px}
.lgBud.over{background:#fff4f2;border-color:#f1c4bd}.lgBud.over i u{background:#e03131}
.lgBud .t2{display:flex;flex-wrap:wrap;gap:4px 10px;color:#495057}.lgBud .t2 em{font-style:normal;color:#2f9e44}
.lgBud .bad{color:#e03131!important}
body.port .lgBud{font-size:12px}`;
  document.head.appendChild(st);
}

// ---------- 사람 사건 (디렉터가 하나씩) ----------
const done = (k) => { const f = G.flags.lgEv; if (f && f.done) f.done[k] = true; };
const meNear = (x, z, r) => U.dist2(P.x, P.z, x, z) < r * r;
// 간식을 한 아름 쌓아 두고 가는 옆 팀 사람
function giverEv() {
  const f = G.flags.lgEv; if (!f || f.done.give) return false;
  done('give');
  const a = PE.spawnGuest({ name: '옆 팀 직원', want: 0, stay: true });
  a.data.script = true;
  a.stop();
  const pick = U.shuffle(SNACKS.slice()).slice(0, 2);
  const s0 = W.slots.find((s) => (s.zone === 'show' || s.zone === 'pan') && pick.indexOf(s.p) >= 0) || W.slots.find((s) => s.zone === 'show');
  if (!s0) { PE.fanLeave(a); return false; }
  const st = standAt(s0);
  PE.walkIn(a, st.x, st.z, () => {
    if (a.gone) return;
    a.face(s0.origin.x, s0.origin.z); a.gesture('Interact');
    a.say(U.pick(['저희 팀 워크숍 하고 남은 간식이에요. 같이 드세요', '팀장님이 과하게 사 오셔서요. 여기 두고 갈게요', '지난번에 라면 얻어먹은 거 갚으러 왔어요']), 3.2);
    setTimeout(() => {
      if (a.gone) return;
      const items = {};
      for (const p of pick) {
        let n = U.ri(5, 9);
        const L = W.slots.filter((s) => (s.zone === 'show' || s.zone === 'pan') && (s.p === p || (!s.p && s.n === 0))).sort((x, y) => (y.p === p) - (x.p === p));
        for (const s of L) { if (n <= 0) break; const k = Math.min(n, WO.slotCap(s, p) - (s.p === p ? s.n : 0)); if (k <= 0) continue; WO.slotSet(s, p, (s.p === p ? s.n : 0) + k); n -= k; items[p] = (items[p] || 0) + k; }
      }
      bus.emit('lounge.gift', { who: a, items });
      DR.done('lgGive');
      a.data.script = false; PE.fanLeave(a, false);
    }, 2400);
  });
  return true;
}
// 몰래 여러 개 챙기는 옆 팀 사람. 옆에 가서 말을 걸면 멈추고 도로 내려놓음
function hoardEv() {
  const f = G.flags.lgEv; if (!f || f.done.hoard) return false;
  const L = W.slots.filter((s) => isLoungeSlot(s) && s.p && s.n >= 4).sort((a, b) => b.n - a.n);
  if (!L.length) return false;
  done('hoard');
  const s = L[0], p = s.p;
  const a = PE.spawnGuest({ name: '옆 팀 직원', want: 0, stay: true });
  a.data.script = true; a.data.hoard = { p, n: 0, s };
  a.stop();
  const st = standAt(s);
  PE.walkIn(a, st.x, st.z, () => {
    if (a.gone || !a.data.hoard) return;
    a.face(s.origin.x, s.origin.z);
    if (!meNear(st.x, st.z, 5)) UI.say('', '라운지 쪽에서 봉지 부스럭대는 소리가 난다', 2.4);
    a.data.hoardT = 0.8;
  });
  a.brain = (dt) => hoardTick(a, dt);
  return true;
}
function hoardTick(a, dt) {
  const h = a.data.hoard; if (!h || a.path || a.data.hostile || !(a.data.hoardT > 0)) return;
  a.data.hoardT -= dt; if (a.data.hoardT > 0) return;
  if (h.n >= 5 || !take(h.p, a, h.s)) { hoardEnd(a, false); return; }
  h.n++; a.gesture('Interact'); a.data.hoardT = U.rand(1.2, 1.7);
  if (h.n === 2) a.say(U.pick(['...', '팀원들 거예요', '이건 회의용이라서요']), 2);
}
function hoardEnd(a, caught) {
  const h = a.data.hoard; if (!h) return;
  a.data.hoard = null; a.brain = null; a.data.script = false;
  if (!caught && h.n >= 2) bus.emit('lounge.hoard', { who: a, p: h.p, n: h.n });
  DR.done('lgHoard');
  PE.fanLeave(a, false);
}
// 옆 팀 사원에게 말 걸기 (story.js talk). 몰래 챙기던 사람이면 도로 내려놓고 감
export function talkGuest(a) {
  const h = a.data.hoard;
  if (h) {
    let back = 0;
    if (h.n > 1) { const k = h.n - 1; for (let i = 0; i < k; i++) { const s = W.slots.find((x) => x.p === h.p && isLoungeSlot(x) && x.n < WO.slotCap(x, h.p)); if (!s) break; WO.slotSet(s, h.p, s.n + 1); back++; } }
    if (back) bump('took', -back);
    a.face(P.x, P.z);
    a.say(U.pick(['아 하나씩만 가져가는 거죠? 죄송해요', '헉 이거 다 저희 팀 거 아니었어요? 도로 둘게요', '들켰다... 하나만 가져갈게요']), 3, true);
    bus.emit('lounge.caught', { who: a, n: back });
    hoardEnd(a, true);
    return true;
  }
  if (a.data.lounge) { a.say(U.pick(['옆 팀이에요. 하나만 가져갈게요', '여기 라운지 관리 누가 해요? 잘해 놨네요', '저희 층 라운지는 맨날 비어 있어요', '저 원래 여기 자주 와요. 몰랐죠?']), 2.6); if (!a.path) a.face(P.x, P.z); return true; }
  return false;
}

// ---------- 하루 끝 정산 줄 (main.js endDay) ----------
export function reportRows(row) {
  const s = ensure(), t = G.today;
  let worst = '', wm = 0;
  for (const p in s.empty) { const m = G.t - s.empty[p]; if (m > wm) { wm = m; worst = p; } }
  return row('라운지에서 꺼내 간 것', t.took || 0, '개', t.missed ? `못 꺼내 간 사람 ${t.missed}명` : '')
    + row('빈 칸 시간', t.emptyMin || 0, '분', worst && PRODUCTS[worst] ? `지금도 ${U.josa(PRODUCTS[worst].name, '이', '가')} 비어 있어요` : '', (t.emptyMin || 0) >= 60 ? 'bad' : '')
    + row('법카로 쓴 돈', t.spent || 0, 'won', `이번 주 ${U.won(s.spent)}, 예산 ${U.won(s.budget)}`, s.spent > s.budget ? 'bad' : '');
}

// main.js가 처음 한 번 부름
export function init() { UI.EXT.mallTop = mallTop; }
