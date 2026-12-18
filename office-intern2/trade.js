// v6 M: 사장님 친필 사인 (L oi2: 매입 팬과 거래 창은 걷어냄. 가품 표시는 옛 저장의 가품 때문에 남김)
// 사인: 사장님 책상 5m 안에서 폰 지갑의 '사인 받기'. 하루 두 개. 책상 위 상자에 담겨 있다가,
//   사장님이 자리에 있었던 다음 날 아침 톡과 함께 등급이 매겨져 돌아옴. 값은 goods.js stashValue가 등급만큼 곱함.
// 저장: G.signs(맡긴 것 { it, d, t, tr, seen }), stash 칸 sign/signSeed/fake/fakeSeen/paid,
//   G.flags.signDay { d, n }, signBack(dayKey), signIntro. 이어 하기 때 사인 결과가 두 번 오지 않음
import { THREE, R, W, P, G, N, U, bus, PT } from './core.js';
import * as WO from './world.js';
import * as UI from './ui.js';
import * as ST from './story.js';
import * as DR from './director.js';
import * as GD from './goods.js';
import { sfx } from './audio.js';

const BOSS = '마 사장';
const T = (h, m) => h * 60 + (m || 0);
const dk = () => ST.dayKey(); // 통합: story.js dayKey 하나로 씀 (셈은 같았음)
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const H = {};

let poll = 0;

// ---------- 가품 (main.js sell, sellDup이 부름) ----------
// 가품이면 true를 돌려주고 가품인 걸 알게 함. quiet면 말 없이 표시만
export function fakeCaught(s, quiet) {
  if (!s || !s.fake) return false;
  const first = !s.fakeSeen; s.fakeSeen = true;
  if (!quiet) { sfx.bad(); UI.toast('가품이라 안 팔려요', 'bad'); if (first) UI.say('나', '가품이었어? 그 팬한테 당했다', 2.6); UI.renderPhone(); }
  return true;
}
export function fakeNote(n) {
  if (!n) return;
  sfx.bad(); UI.toast(n > 1 ? `가품 ${n}개는 안 팔려요` : '가품 하나는 안 팔려요', 'bad');
  UI.say('나', '가품이 섞여 있었네', 2.4);
}
function toss(i) {
  const s = (G.stash || [])[i]; if (!s || !s.fakeSeen) return;
  G.stash.splice(i, 1); sfx.pick(); UI.toast('가품을 버렸어요');
  UI.renderPhone();
}

// ---------- 사장님 사인 ----------
const DESK = { x: -6.0, z: 12.35 };
const BK = { grp: null, cards: [], sig: '', h: 0.2 };
let CARD_GEO = null;
function nearDesk() { return P.z > 10 && P.x < -3.6 && Math.hypot(P.x - DESK.x, P.z - DESK.z) <= 5; }
function canSign(s) { return !!s && s.mon != null && !!s.kind && s.sign == null && !s.fakeSeen && s.sell !== false; }
function signLeft() { const f = G.flags.signDay; return f && f.d === dk() ? Math.max(0, 2 - (f.n || 0)) : 2; }
function dropSign(i) {
  const s = (G.stash || [])[i];
  if (!canSign(s)) return;
  if (!nearDesk()) { sfx.bad(); UI.toast('사장님 책상 가까이에서 맡겨요', 'bad'); return; }
  if (signLeft() <= 0) { sfx.bad(); UI.toast('사인은 하루 두 개까지예요', 'bad'); return; }
  G.stash.splice(i, 1);
  if (!Array.isArray(G.signs)) G.signs = [];
  // 운은 맡길 때 미리 굴려 둠(r). 이어 하기로 같은 아침을 다시 맞아도 등급이 그대로
  G.signs.push({ it: s, d: dk(), t: G.t, tr: Math.round(G.s.trust), seen: !!G.flags.bossIn, r: { k: U.rand(-1.5, 3), luck: Math.random() < 0.04, rej: Math.random(), seed: U.ri(1, 99999) } });
  const F = G.flags; if (!F.signDay || F.signDay.d !== dk()) F.signDay = { d: dk(), n: 0 };
  F.signDay.n++;
  sfx.pick();
  UI.toast(G.flags.bossIn ? '사장님 책상 상자에 넣었어요. 내일 아침에 돌아와요' : '사장님 책상 상자에 넣었어요. 사장님이 오시면 해 줘요', 'good');
  const b = N.byId.boss;
  if (b && G.flags.bossIn && b.root.visible && !b.data.outside && !b.data.script && Math.hypot(b.pos.x - P.x, b.pos.z - P.z) < 6) {
    b.say(G.s.trust < 25 ? '요즘 하는 거 봐서 해 줄지 말지 정한다' : U.pick(['거기 둬라. 이따 해 준다', '또 사인이냐? 알았다 둬', '내 사인 비싸다. 둬 봐']), 2.8, true);
  }
  basketSync(); UI.renderPhone();
}
// 맡길 때와 지금 신뢰로 1~10등급. 아주 낮으면 반려(0). 가품은 꼭 반려
function rollGrade(e) {
  const it = e.it;
  if (it.fake) return { g: 0, why: 'fake' };
  const rr0 = e.r && typeof e.r.k === 'number' ? e.r : { k: U.rand(-1.5, 3), luck: Math.random() < 0.04, rej: Math.random() };
  const now = G.s ? G.s.trust : 50, at = typeof e.tr === 'number' ? e.tr : now, low = Math.min(at, now);
  if (low < 15 || (low < 25 && rr0.rej < 0.7)) return { g: 0, why: 'trust' };
  let g = Math.round(1 + (at + now) / 200 * 6 + rr0.k);
  if (rr0.luck) g += 3;
  return { g: U.clamp(g, 1, 10), why: '' };
}
function backText(res) {
  const ok = res.filter((r) => r.g > 0), best = ok.reduce((m, r) => Math.max(m, r.g), 0);
  const L = [];
  if (ok.length) L.push(best >= 10 ? '사인 해 놨다. 오늘은 하트까지 그렸다. 어디 가서 자랑해라' : best >= 8 ? '사인 해 놨다. 정성 들였으니까 헐값에 팔지 마라' : best >= 4 ? U.pick(['상자에 있던 거 사인했다. 가져가라', '사인 해 놨다. 팔 거면 제값 받아라']) : '바빠서 대충 했다. 일이나 해라');
  const fk = res.find((r) => r.why === 'fake');
  if (fk) L.push(`${fk.it.name} 그거 짝퉁이다. 이름부터 틀렸더라. 거기엔 내 이름 못 쓴다`);
  if (res.some((r) => r.why === 'trust')) L.push(ok.length ? '하나는 반려했다. 요즘 일하는 거 보면 알 거다' : '사인 안 해 줬다. 요즘 일하는 거 보면 알 거다. 도장만 찍어 놨다');
  return L.join(' ');
}
function signTick() {
  const S = G.signs; if (!Array.isArray(S) || !S.length) return;
  if (G.flags.bossIn) for (const e of S) if (e && !e.seen) e.seen = true; // 사장님이 자리에 있었으면 그날 밤 사인함
  const d = dk();
  if (G.flags.signBack === d || G.t < T(9, 5) || G.t > T(12, 0) || G.phase === 'end' || DR.has('signBack')) return;
  if (!S.some((e) => e && e.seen && e.d < d)) return;
  DR.big('signBack', signReturn, { cue: 'msg' });
}
function signReturn() {
  const d = dk(), S = Array.isArray(G.signs) ? G.signs : [];
  if (G.flags.signBack === d) return false;
  const due = S.filter((e) => e && e.it && e.seen && e.d < d);
  if (!due.length) return false;
  G.flags.signBack = d; // 하루 한 번 아침에만. 저장에 같이 들어가서 이어 하기 때 다시 안 옴
  G.signs = S.filter((e) => due.indexOf(e) < 0);
  const res = [];
  for (const e of due) {
    const it = e.it, r = rollGrade(e);
    it.sign = r.g; it.signSeed = (e.r && e.r.seed) || U.ri(1, 99999);
    if (it.fake) it.fakeSeen = true;
    G.stash.push(it);
    const bk = G.book && G.book[it.mon];
    if (r.g > 0 && bk && bk.n > 0) bk.sign = Math.max(bk.sign || 0, r.g);
    res.push({ it, g: r.g, why: r.why });
  }
  let txt = backText(res);
  // 회사에서 챙긴 굿즈는 사장님이 알아보기도 함
  if (res.some((r) => r.it.co && r.why !== 'fake') && Math.random() < 0.25) { txt += ' 근데 그거 우리 창고 물건 같던데. 어디서 났냐?'; ST.stat('sus', 6, '사인 맡긴 굿즈'); }
  ST.msg(BOSS, txt);
  UI.toast(res.length > 1 ? `사인 맡긴 굿즈 ${res.length}개가 지갑에 돌아왔어요` : '사인 맡긴 굿즈가 지갑에 돌아왔어요', 'good');
  const best = res.reduce((m, r) => Math.max(m, r.g), 0);
  bus.emit('signBack', { grade: best, grades: res.map((r) => r.g), fake: res.some((r) => r.why === 'fake') });
  PT('event', { type: 'signBack', grades: res.map((r) => r.g).join(',') });
  basketSync(); UI.renderPhone();
  return 'quick';
}
// 첫 주 수요일 아침 사장님이 톡으로 한 번 알려 줌
function introTick() {
  if (G.flags.signIntro || G.phase !== 'work' || (G.day < 2 && (G.week_n || 1) <= 1) || G.t < T(10, 10) || DR.has('signIntro')) return;
  DR.big('signIntro', () => {
    if (G.flags.signIntro) return false;
    G.flags.signIntro = true;
    ST.msg(BOSS, '내 책상 위에 상자 하나 뒀다. 사인 받고 싶은 굿즈 있으면 거기 넣어 둬라. 다음 날 아침에 돌려준다. 하루 두 개까지만');
    return 'quick';
  }, { cue: 'msg' });
}

// ---------- 사장님 책상 위 사인 상자 (props.glb boxOpen, Kenney CC0) ----------
function buildBasket() {
  if (BK.grp || !R.protos || !R.protos.boxOpen) return;
  let top = 0.78, cx = DESK.x, cz = DESK.z, w = 1.6, d = 0.8;
  const sf = W.ia.find((m) => m.userData && m.userData.surface && Math.abs(m.position.x - DESK.x) < 0.5 && Math.abs(m.position.z - DESK.z) < 0.5);
  if (sf && sf.geometry && sf.geometry.parameters) { top = sf.position.y + 0.01; cx = sf.position.x; cz = sf.position.z; w = sf.geometry.parameters.width || w; d = sf.geometry.parameters.depth || d; }
  // 손님 쪽(-z) 오른 모서리
  BK.grp = WO.prop('boxOpen', { x: cx + w / 2 - 0.26, y: top, z: cz - d / 2 + 0.22, ry: 0.25, w: 0.34, col: false, cast: false, ia: { t: 'trSign' }, hitPad: 0.04 });
  if (BK.grp && BK.grp.userData.size) BK.h = BK.grp.userData.size.y;
}
// 맡긴 굿즈 그림을 상자에 꽂아 보임 (바뀔 때만 다시 만듦, 셋까지)
function basketSync() {
  if (!BK.grp) return;
  const S = Array.isArray(G.signs) ? G.signs.slice(0, 3) : [];
  const sig = S.map((e) => (e && e.it ? e.it.mon + e.it.kind + e.it.rar + (e.it.defect || '') + (e.it.fake ? 'f' : '') : '')).join('|');
  if (sig === BK.sig) return;
  BK.sig = sig;
  for (const m of BK.cards) { BK.grp.remove(m); if (m.material.map) m.material.map.dispose(); m.material.dispose(); }
  BK.cards = [];
  if (!R.atlas) return;
  if (!CARD_GEO) CARD_GEO = new THREE.PlaneGeometry(0.075, 0.104);
  S.forEach((e, k) => {
    if (!e || !e.it || e.it.mon == null) return;
    const tex = new THREE.CanvasTexture(GD.itemCanvas(e.it)); tex.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(CARD_GEO, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.65, side: THREE.DoubleSide, transparent: true, alphaTest: 0.05 }));
    m.position.set((k - 1) * 0.07, BK.h * 0.78 + 0.02 - k * 0.006, k % 2 ? 0.02 : -0.02); // 윗부분이 상자 위로 보이게
    m.rotation.set(-0.18, Math.PI + (k - 1) * 0.25, (k - 1) * 0.12);
    BK.grp.add(m); BK.cards.push(m);
  });
}

// ---------- 폰 지갑, 중고장터, 대장에 붙는 것 (ui.js EXT) ----------
function stashTag(s) {
  let h = '';
  if (s && s.sign != null) h += s.sign > 0 ? `<i class="trSg">사장님 사인 ${s.sign}등급</i>` : '<i class="trSg no">반려</i>';
  if (s && s.fakeSeen) h += '<i class="trFk">가품</i>';
  return h;
}
function walletTop() {
  const S = Array.isArray(G.signs) ? G.signs : []; if (!S.length) return '';
  return S.map((e) => { if (!e || !e.it) return ''; const img = e.it.mon != null ? GD.itemThumb(e.it) : ''; return `<div class="st trWait">${img ? `<img src="${img}" alt="">` : ''}<span>${esc(e.it.name)}<small>사인 기다리는 중</small></span></div>`; }).join('');
}
// 사장님 책상 가까이에서만 '사인 받기'. 그 밖에서는 빈 글이라 D(v5)의 '책상에 세우기'가 그대로 나옴
function walletSign(s2) {
  if (!nearDesk() || !canSign(s2)) return '';
  const i = (G.stash || []).indexOf(s2); if (i < 0) return '';
  return signLeft() > 0 ? `<button class="btn sm trB" data-act="trSign" data-v="${i}">사인 받기</button>` : '<button class="btn sm trB" disabled>사인은 내일</button>';
}
function marketBtn(s2, i) { return s2 && s2.fakeSeen ? `<button class="btn sm" data-act="trToss" data-v="${i}">버리기</button>` : ''; }
function bookTag(i, e) { return e && e.sign > 0 ? `<i class="on trSg">사인 ${e.sign}</i>` : ''; }

function css() {
  if (document.getElementById('oiTrade')) return;
  const s = document.createElement('style'); s.id = 'oiTrade';
  s.textContent = `
.trW{display:flex;gap:12px;align-items:center;text-align:left;margin:2px 0 4px}
.trW img{width:112px;height:auto;flex:none;border-radius:10px;background:#eef1f5;box-shadow:0 2px 8px rgba(0,0,0,.12)}
.trW.big{flex-direction:column;align-items:stretch}
.trW.big img{width:min(232px,60vw);align-self:center}
.trT{flex:1;min-width:0}
.trT b{display:block;font-size:16px;font-weight:900;line-height:1.25;color:#1d2433}
.trT small{display:block;font-size:12px;color:#8a93a3;font-weight:700;margin:2px 0 6px}
.trT p{display:flex;justify-content:space-between;gap:8px;margin:3px 0;font-size:13.5px;font-weight:700}
.trT p em{font-style:normal;font-weight:900;color:#1d2433}
.trT p.ask em{color:#d9480f;font-size:16px}
.trQ{margin:8px 0 0;padding:8px 10px;border-radius:10px;background:#f1f3f6;font-size:14px;font-weight:700;text-align:left;color:#2b3240}
.trM{margin:6px 2px 0;font-size:13px;font-weight:700;color:#6b7383;text-align:left}
.trSg{font-style:normal;display:inline-block;margin-left:5px;padding:1px 6px;border-radius:6px;background:#ffe8f0;color:#c2255c;font-size:10.5px;font-weight:900;vertical-align:1px}
.trSg.no{background:#ffe3e3;color:#c92a2a}
.trFk{font-style:normal;display:inline-block;margin-left:5px;padding:1px 6px;border-radius:6px;background:#343a40;color:#fff;font-size:10.5px;font-weight:900;vertical-align:1px}
.st.mk span small i.trSg,.st.mk span small i.trFk{margin-left:0}
.st.mk span small i.trSg{background:#ffe8f0;color:#c2255c}.st.mk span small i.trSg.no{background:#ffe3e3;color:#c92a2a}
.st.mk span small i.trFk{background:#343a40;color:#fff}
.bk span small i.on.trSg{background:#ffe8f0;color:#c2255c}
.st.trWait{box-shadow:inset 0 0 0 1.5px #f3c4d6;background:#fff8fb}
.st.trWait span small{display:block;font-size:11px;font-weight:800;color:#c2255c;margin-top:2px}
.btn.trB{flex:none;min-height:28px;padding:3px 8px;font-size:12px;background:#c2255c;color:#fff}
.btn.trB[disabled]{background:#dee2e6;color:#868e96}
`;
  document.head.appendChild(s);
}

// ---------- main.js가 부르는 것 ----------
export function init(h) {
  Object.assign(H, h || {});
  if (typeof document === 'undefined') return;
  css();
  // 사인 한마디 손글씨 (assets/sign/pen.woff, OFL, CREDITS.txt 11번). 못 받으면 기본 글꼴로 그림
  try { if (typeof FontFace !== 'undefined' && document.fonts) new FontFace('OiSignPen', 'url(assets/sign/pen.woff)').load().then((f) => { document.fonts.add(f); GD.setSignFont('OiSignPen'); }).catch(() => {}); } catch (e) { /* ignore */ }
  Object.assign(UI.EXT, { stashTag, walletTop, walletSign, marketBtn, bookTag });
  bus.on('ui', (act, v) => { if (act === 'trSign') dropSign(Number(v)); else if (act === 'trToss') toss(Number(v)); });
}
// startGame의 DC.initWorld 다음 (월드는 한 번만 지음)
export function initWorld() { buildBasket(); BK.sig = ''; basketSync(); }
// startDayFlow의 DC.onDayStart 다음 (사람은 startDayFlow가 다 치운 뒤)
export function onDayStart() { poll = 0; BK.sig = ''; }
export function update(dt) {
  poll -= dt; if (poll > 0) return; poll = 0.5;
  if (!G.s || G.ended) return;
  signTick(); introTick(); basketSync();
}
// context0: 사인 상자. 손에 든 게 있으면 안 띄움
export function context(tg, h) {
  if (h || !tg) return null;
  if (tg.t === 'trSign') {
    const n = Array.isArray(G.signs) ? G.signs.length : 0;
    return { a: n ? `사인 맡길 굿즈 고르기 (${n}개 기다리는 중)` : '사인 맡길 굿즈 고르기', doA: () => { if (H.unlockPointer) H.unlockPointer(); UI.openPhone('wallet'); sfx.ui(); } };
  }
  return null;
}
