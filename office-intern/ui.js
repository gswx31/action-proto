// 화면 위 글자와 창: HUD, 자막, 말풍선, 폰, 사내 PC, 안내 데스크, 가격표, 선택지, 첫 화면, 하루 정산
import { G, N, R, W, U, PRODUCTS, GOODS, DAYS, CFG, bus } from './core.js';
import { productFrontCanvas, itemCanvas, RAR_NAME, ITEM_KIND, DEFECT_NAME } from './goods.js';
import { sfx } from './audio.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const UIS = { phone: false, pc: false, desk: false, price: false, choice: false, reveal: false, title: true, result: false, pause: false, excel: false, stream: false, arm: false, tab: 'talk', app: 'mall' };
const iconCache = {};
function icon(pid) { if (iconCache[pid]) return iconCache[pid]; try { iconCache[pid] = productFrontCanvas(pid).toDataURL('image/png'); } catch (e) { iconCache[pid] = ''; } return iconCache[pid]; }
export function itemIcon(it) { try { return itemCanvas(it).toDataURL('image/png'); } catch (e) { return ''; } }

export function initUI() {
  const root = $('ui');
  root.innerHTML = `
<div id="hud"><div id="hClock"><b id="hDay"></b><span id="hTime"></span></div><div id="hTasks"></div><div id="hCctv">CCTV 녹화 중</div><div id="hHeld"></div></div>
<div id="cross"><i></i></div><div id="prompt"></div><div id="power"><b></b><i><u></u></i></div>
<div id="bubbles"></div><div id="subs"></div><div id="toasts"></div>
<div id="banner"><div class="b1"></div><div class="b2"></div></div>
<div id="phone" class="ov"><div class="ph"><div class="phTop"><span id="phTime"></span><span>인턴폰</span><button class="x" data-act="phoneClose">닫기</button></div><div id="phBody"></div>
<div class="phTabs"><button data-tab="talk">사내톡<i id="phBadge"></i></button><button data-tab="todo">할 일</button><button data-tab="wallet">지갑</button><button data-tab="market">중고장터</button></div></div></div>
<div id="pc" class="ov"><div class="win"><div class="winTop"><b>사내 PC</b><span id="pcTabs"></span><button class="x" data-act="pcClose">닫기</button></div><div id="pcBody"></div></div></div>
<div id="desk" class="ov"><div class="dk"><div class="dkTop"><b id="dkTitle">안내 데스크</b><button class="x" data-act="deskClose">나가기</button></div><div id="dkBody"></div></div></div>
<div id="price" class="ov"><div class="card mid"><div id="prBody"></div></div></div>
<div id="choice" class="ov"><div class="card mid"><div class="cTitle"></div><div class="cText"></div><div class="cOpts"></div></div></div>
<div id="reveal" class="ov"><div id="rvTop"></div><div id="rvInfo"></div><div id="rvBtns"></div></div>
<div id="stream" class="ov"><div class="live"><b>LIVE</b> <span id="stViewers">0</span>명 시청 중</div><div id="stChat"></div></div>
<div id="title" class="ov show"><div class="tcard"><div class="tLogo">오피스 인턴</div><div class="tSub">방송인 출신 사장님 회사에서 일주일 버텨 봐요</div><div id="tLoad"><i></i></div><div id="tBtns"></div><div class="tHelp" id="tHelp"></div></div></div>
<div id="result" class="ov"><div class="card big" id="rsBody"></div></div>
<div id="pause" class="ov"><div class="card mid"><div class="cTitle">잠깐 멈춤</div><div class="cOpts"><button class="btn main" data-act="resume">계속하기</button><button class="btn" data-act="mute">소리 끄기</button><button class="btn" data-act="toTitle">첫 화면으로</button></div></div></div>
<div id="arm" class="ov"><div class="armCard"><div class="cTitle">팔씨름 생방송</div><div class="armBar"><span>나</span><i><u></u><s></s></i><span>김 대리</span></div><div class="armTxt"></div><button class="btn main armBtn">힘!</button></div></div>
<div id="fade"></div>
<div id="mob"><div id="joyZone"></div><div id="joy"><div id="joyK"></div></div><button id="bA" class="mb">집기</button><button id="bB" class="mb">놓기</button><button id="bE" class="mb sm">열기</button><button id="bF" class="mb sm">치기</button><button id="bG" class="mb sm">던지기</button><button id="bPh" class="mb sm">폰</button><button id="bRun" class="mb sm">달리기</button></div>`;
  root.addEventListener('click', onClick);
  root.addEventListener('pointerdown', (e) => { const b = e.target.closest('button'); if (b && !b.classList.contains('mb')) { b.classList.add('press'); setTimeout(() => b.classList.remove('press'), 140); } });
  // 팔씨름: 화면 아무 데나 연타
  $('arm').addEventListener('pointerdown', (e) => { e.preventDefault(); bus.emit('armTap'); const b = document.querySelector('.armBtn'); if (b) { b.classList.add('press'); setTimeout(() => b.classList.remove('press'), 80); } });
  $('tHelp').innerHTML = (R.mobile ? '왼쪽 아래를 끌어 걷고, 오른쪽을 끌어 둘러봐요. 집기와 놓기 버튼은 상황 따라 글자가 바뀌어요.<br>던지기와 치기는 꾹 눌렀다 떼요. 오래 누를수록 세게. 쓰러진 사람은 들 수도 있어요.' : 'WASD 걷기, Shift 달리기, 마우스 둘러보기<br>왼쪽 클릭 집기와 쓰기, 오른쪽 클릭 놓기, E 열기, Tab 폰, Esc 멈춤<br>G(또는 마우스 가운데) 꾹 눌렀다 떼기 던지기, F 치기(꾹 누르면 크게 한 방), 쓰러진 사람은 E로 들기');
}
function onClick(e) {
  const b = e.target.closest('[data-act],[data-tab],[data-app]'); if (!b) return;
  sfx.ui();
  if (b.dataset.tab) { UIS.tab = b.dataset.tab; renderPhone(); return; }
  if (b.dataset.app) { UIS.app = b.dataset.app; renderPC(); return; }
  const a = b.dataset.act, v = b.dataset.v;
  bus.emit('ui', a, v, b);
}

// ---------- HUD ----------
let hudLast = '';
export function hud() {
  if (!G.s) return;
  $('hDay').textContent = DAYS[G.day] || '';
  $('hTime').textContent = U.hm(G.t);
  // 기본 일 둘(쌓인 양) + 지금 들어온 특수 일 하나만
  const b = G.base || {};
  let h = `<div class="tk base${(b.boxes || 0) >= 4 ? ' urg' : ''}"><i></i>상자 뜯어 선반 채우기<em>상자 ${b.boxes || 0}개</em></div>`;
  h += `<div class="tk base${(b.queue || 0) >= 3 || (b.orders || 0) >= 4 ? ' urg' : ''}"><i></i>데스크 계산과 포장<em>손님 ${b.queue || 0} / 포장 ${b.orders || 0}</em></div>`;
  const sp = b.special;
  if (sp) h += `<div class="tk sp${sp.urgent ? ' urg' : ''}"><i></i>${esc(sp.text)}${sp.due ? `<em>${U.hm(sp.due)}</em>` : ''}</div>`;
  const m = W.messInfo;
  if (m && m.shards + m.sheets + m.spills > 0) h += `<div class="tk mess"><i></i>치울 것<em>${[m.shards ? '조각 ' + m.shards : '', m.sheets ? '종이 ' + m.sheets : '', m.spills ? '얼룩 ' + m.spills : ''].filter(Boolean).join(', ')}</em></div>`;
  if (h !== hudLast) { $('hTasks').innerHTML = h; hudLast = h; }
  const live = !!(G.cctvLive);
  $('hCctv').className = live ? 'live' : '';
  $('hCctv').textContent = live ? '사장님이 CCTV 보는 중' : 'CCTV 녹화 중';
}
export function setHeld(text) { $('hHeld').textContent = text || ''; $('hHeld').style.display = text ? 'block' : 'none'; }
let lastPrompt = '';
export function prompt(a, b, e, x) {
  const desk = !R.mobile;
  const parts = [];
  x = x || {};
  if (a) parts.push(desk ? `<span><kbd>클릭</kbd>${esc(a)}</span>` : `<span>${esc(a)}</span>`);
  if (b) parts.push(desk ? `<span><kbd>우클릭</kbd>${esc(b)}</span>` : '');
  if (e) parts.push(desk ? `<span><kbd>E</kbd>${esc(e)}</span>` : '');
  if (x.f) parts.push(desk ? `<span><kbd>F</kbd>${esc(x.f)}</span>` : '');
  if (x.g) parts.push(desk ? `<span><kbd>G</kbd>${esc(x.g)}</span>` : '');
  const bF = $('bF'), bG = $('bG');
  if (bF) { const t = x.f ? (x.f.length > 4 ? '치기' : x.f) : '치기'; if (bF.textContent !== t) bF.textContent = t; }
  if (bG) { bG.style.display = x.g ? 'flex' : 'none'; }
  const html = parts.filter(Boolean).join('');
  if (html !== lastPrompt) { $('prompt').innerHTML = html; lastPrompt = html; }
  $('cross').className = a ? 'on' : '';
  const bA = $('bA'), bB = $('bB'), bE = $('bE');
  bA.textContent = a || '집기'; bA.classList.toggle('off', !a);
  bB.textContent = b || '놓기'; bB.classList.toggle('off', !b);
  bE.textContent = e || '열기'; bE.style.display = e ? 'flex' : 'none';
}
// 힘 막대 (던지기, 때리기). k < 0이면 숨김
export function power(k, label) {
  const p = $('power'); if (!p) return;
  if (k < 0) { p.classList.remove('show'); return; }
  p.classList.add('show'); p.classList.toggle('max', k >= 1);
  p.querySelector('b').textContent = label || '';
  p.querySelector('u').style.width = Math.round(k * 100) + '%';
}
export function armShow(on) { UIS.arm = !!on; const a = $('arm'); if (a) a.classList.toggle('show', !!on); }
export function armSet(k, text) { const a = $('arm'); if (!a) return; a.querySelector('.armBar u').style.width = Math.round(U.clamp(k, 0, 1) * 100) + '%'; a.querySelector('.armBar s').style.left = Math.round(U.clamp(k, 0, 1) * 100) + '%'; a.querySelector('.armTxt').textContent = text || ''; }
export function crossPulse() { const c = $('cross'); c.classList.remove('pulse'); void c.offsetWidth; c.classList.add('pulse'); }

// ---------- 자막, 말풍선, 알림 ----------
const subQ = []; let subT = 0;
export function say(name, text, dur) { subQ.push({ name, text, dur: dur || Math.max(2.4, text.length * 0.11) }); if (subQ.length === 1) showSub(); }
function showSub() { const s = subQ[0]; if (!s) { $('subs').classList.remove('show'); return; } $('subs').innerHTML = (s.name ? `<b>${esc(s.name)}</b>` : '') + esc(s.text); $('subs').classList.add('show'); subT = s.dur; }
export function clearSubs() { subQ.length = 0; $('subs').classList.remove('show'); }
const bubEls = {};
const tv = { x: 0, y: 0, z: 0 };
export function tickUI(dt) {
  if (subQ.length) { subT -= dt; if (subT <= 0) { subQ.shift(); showSub(); } }
  // 말풍선: 머리 위 3D 위치를 화면에 찍음
  const cam = R.camera; if (!cam) return;
  const seen = {};
  const V = R.tmpV || (R.tmpV = new cam.position.constructor());
  // 잡담 말풍선은 가까이 있을 때 하나씩. 중요한 말(반응, 사건)은 조금 멀어도 셋까지
  const cand = [];
  for (const a of N.list) { if (!a.bubble || !a.root.visible) continue; const d = Math.hypot(a.pos.x - cam.position.x, a.pos.z - cam.position.z); if (a.bubbleImp ? d < 14 : d < 7) cand.push([a, d]); }
  cand.sort((x, y) => x[1] - y[1]);
  let nImp = 0, nChat = 0; const show = new Set();
  for (const c of cand) { if (c[0].bubbleImp) { if (nImp < 3) { nImp++; show.add(c[0]); } } else if (nChat < 1) { nChat++; show.add(c[0]); } }
  for (const a of N.list) {
    if (!a.bubble || !a.root.visible || !show.has(a)) continue;
    a.headPos(V); V.project(cam);
    let e = bubEls[a.id];
    if (!e) { e = el('div', 'bub'); $('bubbles').appendChild(e); bubEls[a.id] = e; }
    seen[a.id] = 1;
    if (V.z > 1 || V.z < -1) { e.style.display = 'none'; continue; }
    const d = Math.hypot(a.pos.x - cam.position.x, a.pos.z - cam.position.z);
    if (d > 14) { e.style.display = 'none'; continue; }
    e.style.display = 'block';
    const txt = (a.name ? `<b>${esc(a.name)}</b>` : '') + esc(a.bubble);
    if (e._t !== txt) { e.innerHTML = txt; e._t = txt; }
    e.style.transform = `translate(${((V.x + 1) / 2) * R.w}px, ${((1 - V.y) / 2) * R.h}px) translate(-50%, -100%)`;
    e.style.opacity = d > 9 ? 0.6 : 1;
  }
  for (const k in bubEls) if (!seen[k]) { bubEls[k].remove(); delete bubEls[k]; }
}
export function toast(text, cls) {
  const t = el('div', 'toast ' + (cls || ''), esc(text)); $('toasts').appendChild(t);
  setTimeout(() => t.classList.add('out'), 2600); setTimeout(() => t.remove(), 3200);
  while ($('toasts').children.length > 5) $('toasts').firstChild.remove();
}
let banT = 0;
export function banner(a, b, dur) { const n = $('banner'); n.querySelector('.b1').textContent = a || ''; n.querySelector('.b2').textContent = b || ''; n.classList.add('show'); clearTimeout(banT); banT = setTimeout(() => n.classList.remove('show'), (dur || 3) * 1000); }
export function fade(on) { $('fade').classList.toggle('show', !!on); }

// ---------- 선택지 ----------
let choiceOpts = [];
const choiceQ = [];
export function choice(title, text, opts) {
  if (UIS.choice) { choiceQ.push([title, text, opts]); return; }
  choiceOpts = opts;
  const c = $('choice'); c.querySelector('.cTitle').textContent = title || ''; c.querySelector('.cText').innerHTML = esc(text || '').replace(/\n/g, '<br>');
  c.querySelector('.cOpts').innerHTML = opts.map((o, i) => `<button class="btn ${o.main ? 'main' : ''} ${o.bad ? 'bad' : ''}" data-act="choice" data-v="${i}">${esc(o.t)}${o.sub ? `<small>${esc(o.sub)}</small>` : ''}</button>`).join('');
  c.classList.add('show'); UIS.choice = true;
  bus.emit('modal', true);
}
export function choicePick(i) {
  const o = choiceOpts[i]; $('choice').classList.remove('show'); UIS.choice = false; choiceOpts = [];
  bus.emit('modal', false);
  if (o && o.fn) o.fn();
  if (!UIS.choice && choiceQ.length) { const n = choiceQ.shift(); choice(n[0], n[1], n[2]); }
}
export function choiceClearQueue() { choiceQ.length = 0; }

// ---------- 폰 ----------
export function openPhone(tab) { if (tab) UIS.tab = tab; UIS.phone = true; $('phone').classList.add('show'); renderPhone(); }
export function closePhone() { UIS.phone = false; $('phone').classList.remove('show'); }
export function renderPhone() {
  if (!UIS.phone) { badge(); return; }
  $('phTime').textContent = U.hm(G.t);
  document.querySelectorAll('.phTabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === UIS.tab));
  const body = $('phBody'); let h = '';
  if (UIS.tab === 'talk') {
    G.unread = 0;
    const list = (G.msgs || []).slice(-40);
    h = '<div class="chat">' + (list.length ? list.map((m) => `<div class="msg ${m.me ? 'me' : ''}">${m.me ? '' : `<b>${esc(m.from)}</b>`}<p>${esc(m.text).replace(/\n/g, '<br>')}</p><em>${U.hm(m.t)}</em>${m.choices && !m.answered ? `<div class="rep">${m.choices.map((c, i) => `<button class="btn sm" data-act="reply" data-v="${m.id}:${i}">${esc(c)}</button>`).join('')}</div>` : ''}</div>`).join('') : '<div class="empty">아직 온 톡이 없어요</div>') + '</div>';
  } else if (UIS.tab === 'todo') {
    const b = G.base || {}; const sp = b.special;
    const done = (G.tasks || []).filter((t) => t.done).length, fail = (G.tasks || []).filter((t) => t.failed).length;
    h = '<div class="todo">'
      + `<div class="td"><b>늘</b><span>상자 뜯어 선반 채우기<small>문 앞 상자를 들고 E로 열어요. 맞는 선반을 보며 누르면 하나씩 들어가요. 빈 상자는 종이 분리수거함에</small></span><em>${b.boxes || 0}개</em></div>`
      + `<div class="td"><b>늘</b><span>데스크 계산과 출고 포장<small>손님이 줄 서면 데스크 컴퓨터로 계산해요. 출고는 데스크 뒤 빈 상자에 선반 물건을 담아 데스크에 올리고 바코드, 송장, 테이프</small></span><em>손님 ${b.queue || 0}<br>포장 ${b.orders || 0}</em></div>`
      + (sp ? `<div class="td"><b>지금</b><span>${esc(sp.text)}${sp.hint ? `<small>${esc(sp.hint)}</small>` : ''}</span>${sp.due ? `<em>${U.hm(sp.due)}까지</em>` : ''}</div>` : '<div class="empty">지금 따로 시킨 일은 없어요</div>')
      + `<div class="note">오늘 끝낸 심부름 ${done}개${fail ? `, 놓친 것 ${fail}개` : ''}</div></div>`;
  } else if (UIS.tab === 'wallet') {
    const s = G.s; const bar = (k, n, c) => `<div class="bar"><span>${n}</span><i><u style="width:${U.clamp(s[k] || 0, 0, 100)}%;background:${c}"></u></i></div>`;
    h = `<div class="wal"><div class="money"><small>내 돈</small><b>${U.won(G.money)}</b></div>
      <div class="lab">인사 평가 (사장님 머릿속)</div>${bar('trust', '사장님 신뢰', '#2f9e44')}${bar('team', '동료 호감', '#1c7ed6')}${bar('crush', '채린 썸', '#e64980')}${bar('hype', '방송 화제성', '#f08c00')}${bar('sus', '의심', '#c92a2a')}${bar('riot', '난동', '#7048e8')}
      <div class="lab">회사 레벨 ${G.lv} <small>(경험치 ${G.xp})</small></div>
      <div class="lab">몰래 챙긴 것</div>${(G.stash || []).length ? G.stash.map((s2) => `<div class="st"><span>${esc(s2.name)}</span><b>${U.won(s2.value)}</b></div>`).join('') : '<div class="empty">아직 깨끗해요</div>'}</div>`;
  } else if (UIS.tab === 'market') {
    const items = (G.stash || []).map((s2, i) => ({ s2, i })).filter((o) => o.s2.sell !== false);
    h = `<div class="mkt"><div class="lab">중고장터 <small>올리면 바로 팔려요. 시세의 80%</small></div>${items.length ? items.map((o) => `<div class="st">${o.s2.icon ? `<img src="${o.s2.icon}">` : ''}<span>${esc(o.s2.name)}</span><button class="btn sm" data-act="sell" data-v="${o.i}">${U.won(o.s2.value * 0.8)}에 팔기</button></div>`).join('') : '<div class="empty">팔 게 없어요</div>'}</div>`;
  }
  body.innerHTML = h;
  if (UIS.tab === 'talk') body.scrollTop = 1e6;
  badge();
}
export function badge() { const n = G.unread || 0; const b = $('phBadge'); if (b) { b.textContent = n ? n : ''; b.style.display = n ? 'inline-flex' : 'none'; } const p = $('bPh'); if (p) p.classList.toggle('new', n > 0); }

// ---------- 사내 PC ----------
const APPS = [['mall', '오피스몰'], ['ship', '출고 요청'], ['excel', '엑셀'], ['tv', '마사장TV']];
export const MALL = {
  sup: [['a4', 'A4 용지'], ['toner', '토너'], ['pen', '볼펜'], ['postit', '포스트잇']],
  pan: [['coffee', '커피믹스'], ['ramen', '컵라면'], ['snack', '과자'], ['water', '생수']],
  goods: [['acryl', '아크릴 스탠드'], ['keyring', '키링'], ['plush', '인형'], ['rbox', '랜덤박스']],
  me: [['mouse', '게이밍 마우스', 89000], ['airpods', '무선 이어폰', 159000], ['chair', '안마 방석', 69000], ['snackbox', '야식 세트', 32000]],
};
export const cart = {};
let mallCat = 'sup';
export function openPC(app) { if (app) UIS.app = app; UIS.pc = true; $('pc').classList.add('show'); renderPC(); }
export function closePC() { UIS.pc = false; $('pc').classList.remove('show'); bus.emit('pcClosed'); }
export function setMallCat(c) { mallCat = c; renderPC(); }
export function renderPC() {
  if (!UIS.pc) return;
  $('pcTabs').innerHTML = APPS.map((a) => `<button class="${UIS.app === a[0] ? 'on' : ''}" data-app="${a[0]}">${a[1]}</button>`).join('');
  const b = $('pcBody'); let h = '';
  if (UIS.app === 'mall') {
    const cats = [['sup', '사무용품'], ['pan', '탕비실'], ['goods', '굿즈 재고'], ['me', '개인 쇼핑']];
    const list = MALL[mallCat];
    let tot = 0; for (const k in cart) tot += cartPrice(k) * cart[k];
    h = `<div class="mall"><div class="cats">${cats.map((c) => `<button class="${mallCat === c[0] ? 'on' : ''}" data-act="mallCat" data-v="${c[0]}">${c[1]}</button>`).join('')}</div>
    ${mallCat === 'me' ? '<div class="warn">법인카드로 개인 물건을 사면 횡령이에요. 사장님이 카드 내역을 봐요.</div>' : ''}
    <div class="grid">${list.map((it) => { const pid = it[0]; const p = PRODUCTS[pid]; const unit = cartPrice(pid); const per = p ? p.perBox : 1; return `<div class="pi">${p ? `<img src="${icon(pid)}">` : `<div class="noimg">${esc(it[1])}</div>`}<b>${esc(it[1])}</b><small>${p ? `${per}개 한 상자` : '1개'} ${U.won(unit)}</small><div class="qty"><button class="btn sm" data-act="cartDec" data-v="${pid}">-</button><span>${cart[pid] || 0}</span><button class="btn sm" data-act="cartInc" data-v="${pid}">+</button></div></div>`; }).join('')}</div>
    <div class="cartBar"><span>장바구니 ${Object.values(cart).reduce((a, c) => a + c, 0)}상자 <b>${U.won(tot)}</b></span><button class="btn main" data-act="orderGo">법인카드로 주문</button></div>
    <div class="note">주문하면 한 시간쯤 뒤 택배 기사가 회사 문 앞에 두고 가요.</div></div>`;
  } else if (UIS.app === 'ship') {
    const os = (G.orders || []).filter((o) => !o.shipped);
    h = `<div class="ship"><div class="lab">출고 요청 <small>창고나 쇼룸에서 담아 안내 데스크에서 포장해요. 택배 기사는 13시와 17시에 와요.</small></div>${os.length ? os.map((o) => `<div class="od"><b>#${o.id}</b><span>${esc(o.who)}</span><div>${Object.keys(o.items).map((k) => `<em>${esc(PRODUCTS[k].name)} ${o.items[k]}개</em>`).join('')}</div>${o.packed ? '<i>포장 끝, 기사님 대기</i>' : ''}</div>`).join('') : '<div class="empty">출고할 주문이 없어요</div>'}</div>`;
  } else if (UIS.app === 'excel') {
    const t = (G.tasks || []).find((x) => x.kind === 'excel' && !x.done && !x.failed);
    if (!t) h = '<div class="empty">엑셀로 칠 게 없어요. 그래도 켜 놓으면 일하는 것처럼 보여요.</div>';
    else {
      const d = t.data;
      h = `<div class="xl"><div class="paper"><b>${esc(d.title)}</b>${d.rows.map((r) => `<div><span>${esc(r[0])}</span><i>${U.num(r[1])}</i></div>`).join('')}</div>
      <div class="sheet"><div class="hdr"><span>항목</span><span>금액</span></div>${d.rows.map((r, i) => `<div class="row"><span>${esc(r[0])}</span><input id="xl${i}" inputmode="numeric" autocomplete="off" value="${esc(d.vals[i] || '')}"></div>`).join('')}
      <button class="btn main" data-act="excelGo">저장하고 보내기</button></div></div>`;
    }
  } else if (UIS.app === 'tv') {
    h = `<div class="tvApp"><div class="screen" id="tvScreen"><div class="lv">마사장TV 지난 방송</div><div class="ttl">랜덤박스 100개 까다가 사장님 오열한 썰</div><div class="bar"><u id="tvBar"></u></div></div><div class="note">보는 동안 시간이 빨리 가요. 땡땡이로 쳐요. CCTV 화면에 모니터가 보이면 들켜요.</div></div>`;
  }
  b.innerHTML = h;
}
export function cartPrice(pid) { const p = PRODUCTS[pid]; if (p) return p.cost * p.perBox; const m = MALL.me.find((x) => x[0] === pid); return m ? m[2] : 0; }
export function excelVals() { const t = (G.tasks || []).find((x) => x.kind === 'excel' && !x.done && !x.failed); if (!t) return null; return t.data.rows.map((r, i) => { const e = $('xl' + i); return e ? e.value.replace(/[^0-9]/g, '') : ''; }); }

// ---------- 안내 데스크 ----------
export function openDesk() { UIS.desk = true; $('desk').classList.add('show'); }
export function closeDesk() { UIS.desk = false; $('desk').classList.remove('show'); }
// st: main.js가 넘겨주는 상태
export function renderDesk(st) {
  if (!UIS.desk) return;
  const b = $('dkBody'); let h = '';
  $('dkTitle').textContent = st.mode === 'ship' ? '출고 포장' : st.mode === 'pay' ? '손님 계산' : '안내 데스크';
  if (st.mode === 'pay') {
    const c = st.cust;
    h = `<div class="pos"><div class="who">${esc(c.name || '손님')} <small>${st.items.length}개</small></div><div class="lines">${st.items.map((it) => `<div class="${it.scanned ? 'ok' : ''}"><span>${esc(PRODUCTS[it.p].name)}</span><b>${it.scanned ? U.won(it.price) : '찍기 전'}</b></div>`).join('')}</div>
    <div class="tot"><span>합계</span><b>${U.won(st.total)}</b></div>`;
    if (st.step === 'scan') h += `<div class="hint">계산대 위 물건을 하나씩 눌러 바코드를 찍어요</div>`;
    if (st.step === 'haggle') h += `<div class="hint">${esc(st.note || '')}</div>`;
    if (st.step === 'card') h += `<div class="pay"><div class="lab">카드 결제 금액 입력</div><div class="disp">${U.won(st.typed || 0)}</div><div class="keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '00', 0, '<'].map((k) => `<button class="btn" data-act="key" data-v="${k}">${k === '<' ? '지움' : k}</button>`).join('')}</div><button class="btn main" data-act="cardGo">결제 요청</button></div>`;
    if (st.step === 'cash') h += `<div class="pay"><div class="row2"><div><small>받은 돈</small><b>${U.won(st.given)}</b></div><div><small>거스름돈</small><b class="due">${U.won(st.given - st.total)}</b></div></div><div class="lab">거슬러 줄 돈 <b>${U.won(st.change)}</b></div><div class="keys cash">${[50000, 10000, 5000, 1000, 500, 100].map((k) => `<button class="btn ${k >= 1000 ? 'bill' : 'coin'}" data-act="cash" data-v="${k}">${U.num(k)}</button>`).join('')}</div><div class="row2"><button class="btn" data-act="cashUndo">되돌리기</button><button class="btn main" data-act="cashGo">거스름돈 주기</button></div><button class="btn sneak" data-act="skim">돈통에서 만원 슬쩍</button></div>`;
  } else if (st.mode === 'ship') {
    const o = st.order;
    h = `<div class="pos">${o ? `<div class="who">주문 #${o.id} <small>${esc(o.who)}</small></div>` : '<div class="who">어느 주문인지 골라요</div>'}`;
    if (!o) h += `<div class="olist">${(G.orders || []).filter((x) => !x.shipped && !x.packed).map((x) => `<button class="btn" data-act="pickOrder" data-v="${x.id}">#${x.id} ${Object.keys(x.items).map((k) => PRODUCTS[k].name + ' ' + x.items[k]).join(', ')}</button>`).join('') || '<div class="empty">포장할 주문이 없어요</div>'}</div>`;
    else {
      h += `<div class="lines">${Object.keys(Object.assign({}, o.items, st.scanned)).map((k) => { const need = o.items[k] || 0, got = st.scanned[k] || 0; return `<div class="${got === need ? 'ok' : got > need ? 'bad' : ''}"><span>${esc(PRODUCTS[k].name)}</span><b>${got} / ${need}</b></div>`; }).join('')}</div>`;
      if (st.step === 'scan') h += `<div class="hint">상자 옆에 꺼내 둔 물건을 눌러 찍어요. ${st.left ? `남은 물건 ${st.left}개` : ''}</div><button class="btn main" data-act="printLabel">송장 출력</button>`;
      if (st.step === 'label') h += `<div class="hint">송장이 나왔어요. 상자를 눌러 붙여요</div>`;
      if (st.step === 'tape') h += `<div class="hint">상자를 눌러 테이프로 봉해요</div>`;
    }
    h += '</div>';
  } else {
    h = `<div class="pos"><div class="hint">${esc(st.note || '지금은 계산할 손님도, 포장할 상자도 없어요.')}</div><div class="tip">출고 포장은 빈 택배 상자(데스크 뒤 더미)를 들고 창고나 쇼룸 선반에서 물건을 담아 와서 데스크 위에 내려놓으면 시작돼요.</div></div>`;
  }
  b.innerHTML = h;
}

// ---------- 가격표 ----------
export function openPrice(pid) {
  UIS.price = true; $('price').classList.add('show'); renderPrice(pid);
}
export function renderPrice(pid) {
  const p = PRODUCTS[pid]; const cur = G.prices[pid] || p.market;
  $('prBody').innerHTML = `<div class="cTitle">${esc(p.name)} 가격표</div><img class="prImg" src="${icon(pid)}"><div class="row2"><div><small>온라인 시세</small><b>${U.won(p.market)}</b></div><div><small>원가</small><b>${U.won(p.cost)}</b></div></div>
  <div class="disp big">${U.won(cur)}</div><div class="keys pr">${[-1000, -100, 100, 1000].map((k) => `<button class="btn" data-act="priceAdd" data-v="${pid}:${k}">${k > 0 ? '+' : ''}${U.num(k)}</button>`).join('')}</div>
  <div class="row2"><button class="btn" data-act="priceMarket" data-v="${pid}">시세대로</button><button class="btn main" data-act="priceClose">붙이기</button></div><div class="note">너무 비싸게 붙이면 손님이 그냥 내려놓고 가요.</div>`;
}
export function closePrice() { UIS.price = false; $('price').classList.remove('show'); }

// ---------- 검수 화면 ----------
export function revealUI(show) { UIS.reveal = !!show; $('reveal').classList.toggle('show', !!show); if (!show) { $('rvTop').innerHTML = ''; $('rvInfo').innerHTML = ''; $('rvBtns').innerHTML = ''; } }
export function revealText(top, info, btns) {
  $('rvTop').innerHTML = top || '';
  $('rvInfo').innerHTML = info || '';
  $('rvBtns').innerHTML = (btns || []).map((b) => `<button class="btn ${b.cls || ''}" data-act="${b.act}" data-v="${b.v || ''}">${esc(b.t)}</button>`).join('');
}
export function itemInfo(it, judged) {
  const rc = it.rar === 'S' ? 'sec' : it.rar === 'R' ? 'holo' : '';
  return `<div class="ri ${rc}"><b>${esc(it.name)}</b><span>${RAR_NAME[it.rar]}${judged && it.defect ? ` / 불량: ${DEFECT_NAME[it.defect]}` : ''}</span><em>${it.rar === 'N' ? '' : '중고 시세 ' + U.won(it.value)}</em></div>`;
}

// ---------- 방송 채팅 ----------
export function streamUI(on) { UIS.stream = !!on; $('stream').classList.toggle('show', !!on); if (on) $('stChat').innerHTML = ''; }
export function streamChat(name, text, cls) {
  const c = $('stChat'); const d = el('div', 'sc ' + (cls || ''), `<b>${esc(name)}</b>${esc(text)}`); c.appendChild(d);
  while (c.children.length > 9) c.firstChild.remove();
}
export function streamViewers(n) { $('stViewers').textContent = U.num(n); }

// ---------- 첫 화면, 정산, 결말, 멈춤 ----------
export function titleShow(on, save, loaded) {
  UIS.title = !!on; $('title').classList.toggle('show', !!on);
  if (!on) return;
  const btns = [];
  if (!loaded) { $('tBtns').innerHTML = '<div class="loadTxt">사무실 짐 옮기는 중...</div>'; return; }
  if (save && save.day > 0 && !save.ended) btns.push(`<button class="btn main" data-act="start" data-v="cont">이어 하기 (${DAYS[save.day]})</button>`);
  btns.push(`<button class="btn ${save && save.day > 0 && !save.ended ? '' : 'main'}" data-act="start" data-v="new">${save && save.day > 0 ? '처음부터 (월요일)' : '첫 출근하기'}</button>`);
  // CC BY models need their makers named where players can find them
  btns.push('<a href="assets/CREDITS.txt" target="_blank" rel="noopener" style="display:block;margin-top:10px;font-size:12px;opacity:.6;color:inherit">그림과 모델 출처</a>');
  $('tBtns').innerHTML = btns.join('');
}
export function loadProgress(k) { const b = document.querySelector('#tLoad i'); if (b) b.style.width = Math.round(k * 100) + '%'; }
export function resultShow(html) { UIS.result = true; $('rsBody').innerHTML = html; $('result').classList.add('show'); }
export function resultHide() { UIS.result = false; $('result').classList.remove('show'); }
export function pauseShow(on) { UIS.pause = !!on; $('pause').classList.toggle('show', !!on); }
export function muteLabel(m) { const b = document.querySelector('#pause [data-act="mute"]'); if (b) b.textContent = m ? '소리 켜기' : '소리 끄기'; }

export function anyModal() { return UIS.phone || UIS.pc || UIS.desk || UIS.price || UIS.choice || UIS.reveal || UIS.title || UIS.result || UIS.pause || UIS.arm; }
export function blocksLook() { return UIS.pc || UIS.desk || UIS.price || UIS.choice || UIS.reveal || UIS.title || UIS.result || UIS.pause || UIS.arm; }
export function tvProgress(k) { const u = $('tvBar'); if (u) u.style.width = Math.round(k * 100) + '%'; }
