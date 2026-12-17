// 화면 위 글자와 창: HUD, 자막, 말풍선, 폰, 사내 PC, 안내 데스크, 가격표, 선택지, 첫 화면, 하루 정산
import { G, N, R, W, U, PRODUCTS, GOODS, DAYS, CFG, bus, OPT, setOpt } from './core.js';
import { productFrontCanvas, itemCanvas, RAR_NAME, ITEM_KIND, DEFECT_NAME, MON_NAMES, RAR_RANK, bookCount, monThumb, itemThumb, dupKeys, stashValue, stashValueY, diffText } from './goods.js';
import { sfx, isMuted } from './audio.js';
import * as PR from './price.js';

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
<div id="hud"><div id="hClock"><b id="hDay"></b><span id="hTime"></span><span id="hMoney"></span></div><div id="hTasks"></div><div id="hCctv">CCTV 녹화 중</div><div id="hHeld"></div></div>
<div id="cross"><i></i></div><div id="prompt"></div><div id="power"><b></b><i><u></u></i></div>
<div id="bubbles"></div><div id="subs"></div><div id="toasts"></div>
<div id="banner"><div class="b1"></div><div class="b2"></div></div>
<div id="phone" class="ov"><div class="ph"><div class="phTop"><span id="phTime"></span><span>인턴폰</span><button class="x" data-act="phoneClose">닫기</button></div><div id="phBody"></div>
<div class="phTabs"><button data-tab="talk">톡<i id="phBadge"></i></button><button data-tab="todo">할 일</button><button data-tab="wallet">지갑</button><button data-tab="book">대장</button><button data-tab="market">장터</button></div></div></div>
<div id="pc" class="ov"><div class="win"><div class="winTop"><b>사내 PC</b><span id="pcTabs"></span><button class="x" data-act="pcClose">닫기</button></div><div id="pcBody"></div></div></div>
<div id="desk" class="ov"><div class="dk"><div class="dkTop"><b id="dkTitle">안내 데스크</b><button class="x" data-act="deskClose">나가기</button></div><div id="dkBody"></div></div></div>
<div id="price" class="ov"><div class="card mid"><div id="prBody"></div></div></div>
<div id="choice" class="ov"><div class="card mid"><div class="cTitle"></div><div class="cText"></div><div class="cOpts"></div></div></div>
<div id="reveal" class="ov"><div id="rvTop"></div><div id="rvInfo"></div><div id="rvBtns"></div></div>
<div id="stream" class="ov"><div class="live"><b>LIVE</b> <span id="stViewers">0</span>명 시청 중</div><div id="stChat"></div></div>
<div id="title" class="ov show"><div class="tcard"><div class="tLogo">오피스 인턴</div><div class="tSub">방송인 출신 사장님 회사에서 일주일 버텨 봐요</div><div class="tVer">v5</div><div class="tNew">일주일이 끝나도 계속 출근해요. 직급이 오르면 맡는 일이 바뀌고, 내 책상도 꾸밀 수 있어요</div><div id="tLoad"><i></i></div><div id="tBtns"></div><div class="tHelp" id="tHelp"></div></div></div>
<div id="result" class="ov"><div class="card big" id="rsBody"></div></div>
<div id="pause" class="ov"><div class="card mid"><div class="cTitle">잠깐 멈춤</div><div class="cOpts"><button class="btn main" data-act="resume">이어 하기</button><button class="btn" data-act="mute">소리 끄기</button><label class="sens"><span>시선 감도<b id="sensV"></b></span><input id="sens" type="range" min="0.5" max="2" step="0.1"></label><button class="btn" data-act="toTitle">처음 화면으로</button></div></div></div>
<div id="arm" class="ov"><div class="armCard"><div class="cTitle">팔씨름 생방송</div><div class="armBar"><span>나</span><i><u></u><s></s></i><span>김 대리</span></div><div class="armTxt"></div><button class="btn main armBtn">힘!</button></div></div>
<div id="fade"></div>
<div id="mob"><div id="joyZone"></div><div id="joy"><div id="joyK"></div></div><button id="bA" class="mb">집기</button><button id="bB" class="mb">놓기</button><button id="bE" class="mb sm">열기</button><button id="bF" class="mb sm">치기</button><button id="bG" class="mb sm">던지기</button><button id="bPh" class="mb sm">폰</button><button id="bRun" class="mb sm">달리기</button><button id="bPause" class="mb" aria-label="멈춤"><i></i><i></i></button></div>`;
  root.addEventListener('click', onClick);
  root.addEventListener('pointerdown', (e) => { const b = e.target.closest('button'); if (b && !b.classList.contains('mb')) { b.classList.add('press'); setTimeout(() => b.classList.remove('press'), 140); } });
  // 팔씨름: 화면 아무 데나 연타
  $('arm').addEventListener('pointerdown', (e) => { e.preventDefault(); bus.emit('armTap'); const b = document.querySelector('.armBtn'); if (b) { b.classList.add('press'); setTimeout(() => b.classList.remove('press'), 80); } });
  $('tHelp').innerHTML = (R.mobile ? '왼쪽 아래를 끌어 걷고, 오른쪽을 끌어 둘러봐요. 집기와 놓기 버튼은 상황 따라 글자가 바뀌어요.<br>던지기와 치기는 꾹 눌렀다 떼요. 오래 누를수록 세게. 쓰러진 사람은 들 수도 있어요.<br>멈춤, 소리, 시선 감도는 오른쪽 위 버튼에 있어요.' : 'WASD 걷기, Shift 달리기, 마우스 둘러보기<br>왼쪽 클릭 집기와 쓰기, 오른쪽 클릭 놓기, E 열기, Tab 폰, Esc 멈춤(소리, 시선 감도)<br>G(또는 마우스 가운데) 꾹 눌렀다 떼기 던지기, F 치기(꾹 누르면 크게 한 방), 쓰러진 사람은 E로 들기');
  // 멈춤 창 시선 감도: 끌면 바로 기기에 남김
  const sl = $('sens');
  sl.value = OPT.sens; sensLabel();
  sl.addEventListener('input', () => { setOpt('sens', U.clamp(parseFloat(sl.value) || 1, 0.5, 2)); sensLabel(); });
  sl.addEventListener('change', () => sl.blur()); // 손 떼면 놓아 줘야 Esc가 바로 먹음
}
function sensLabel() { const v = $('sensV'); if (v) v.textContent = OPT.sens.toFixed(1) + '배'; }
function onClick(e) {
  const b = e.target.closest('[data-act],[data-tab],[data-app]'); if (!b) return;
  sfx.ui();
  if (b.dataset.tab) { UIS.tab = b.dataset.tab; if (b.dataset.room) phRoom = b.dataset.room; renderPhone(); return; }
  if (b.dataset.app) { UIS.app = b.dataset.app; renderPC(); return; }
  const a = b.dataset.act, v = b.dataset.v;
  bus.emit('ui', a, v, b);
}

// ---------- HUD ----------
let hudLast = '', moneyLast = null;
export function hud() {
  if (!G.s) return;
  $('hDay').textContent = DAYS[G.day] || '';
  $('hTime').textContent = U.hm(G.t);
  // 내 돈: 바뀌면 숫자가 잠깐 튐 (오르면 초록, 내리면 빨강)
  const mv = Math.round(G.money || 0);
  if (mv !== moneyLast) {
    const me = $('hMoney'); me.textContent = U.won(mv);
    if (moneyLast !== null) { me.classList.remove('up', 'dn'); void me.offsetWidth; me.classList.add(mv > moneyLast ? 'up' : 'dn'); }
    moneyLast = mv;
  }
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
  // 폰은 오른쪽 위에 멈춤 버튼이 있어 짧게
  $('hCctv').textContent = live ? (R.mobile ? 'CCTV 보는 중' : '사장님이 CCTV 보는 중') : (R.mobile ? 'CCTV' : 'CCTV 녹화 중');
}
export function setHeld(text) { $('hHeld').textContent = text || ''; $('hHeld').style.display = text ? 'block' : 'none'; }
// 매 프레임 불림. 바뀐 것만 DOM에 씀
let lastPrompt = '', lastBtn = '', lastCross = null, fShown = null;
export function prompt(a, b, e, x) {
  x = x || {};
  if (!R.mobile) {
    const parts = [];
    if (a) parts.push(`<span><kbd>클릭</kbd>${esc(a)}</span>`);
    if (b) parts.push(`<span><kbd>우클릭</kbd>${esc(b)}</span>`);
    if (e) parts.push(`<span><kbd>E</kbd>${esc(e)}</span>`);
    if (x.f) parts.push(`<span><kbd>F</kbd>${esc(x.f)}</span>`);
    if (x.g) parts.push(`<span><kbd>G</kbd>${esc(x.g)}</span>`);
    const html = parts.join('');
    if (html !== lastPrompt) { $('prompt').innerHTML = html; lastPrompt = html; }
  }
  if (!!a !== lastCross) { lastCross = !!a; $('cross').classList.toggle('on', lastCross); }
  // 폰 버튼: 글자와 보임 여부가 바뀔 때만
  const bk = (a || '') + '|' + (b || '') + '|' + (e || '') + '|' + (x.f || '') + '|' + (x.g ? 1 : 0);
  if (bk !== lastBtn) {
    lastBtn = bk;
    const bA = $('bA'), bB = $('bB'), bE = $('bE'), bF = $('bF'), bG = $('bG');
    bA.textContent = a || '집기'; bA.classList.toggle('off', !a);
    bB.textContent = b || '놓기'; bB.classList.toggle('off', !b);
    bE.textContent = e || '열기'; bE.style.display = e ? 'flex' : 'none';
    bF.textContent = x.f ? (x.f.length > 4 ? '치기' : x.f) : '치기';
    bG.style.display = x.g ? 'flex' : 'none';
  }
  // 치기는 사람이 가까울 때만. 누르고 있는 동안에는 사람이 멀어져도 남겨 둠(떼는 걸 받아야 해서)
  const bF = $('bF'); const fOn = !!x.f || bF.classList.contains('on');
  if (fOn !== fShown) { fShown = fOn; bF.style.display = fOn ? 'flex' : 'none'; }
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
export function openPhone(tab) { if (tab) UIS.tab = tab; UIS.phone = true; $('phone').classList.add('show'); phLast = ''; bookCss(); renderPhone(); }
export function closePhone() { UIS.phone = false; $('phone').classList.remove('show'); }
let phLast = '', phLastTab = ''; // 폰 화면에 마지막으로 그린 글 (같으면 다시 안 그림)
let phRoom = 'main'; // 사내톡 안의 방: main 개인톡, staff 진수네 직원방(story.js가 room:'staff'로 넣음)
export function renderPhone() {
  if (!UIS.phone) { badge(); return; }
  $('phTime').textContent = U.hm(G.t);
  document.querySelectorAll('.phTabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === UIS.tab));
  const body = $('phBody'); let h = '';
  if (UIS.tab === 'talk') {
    const pp = G.ppl || {}; const inStaff = phRoom === 'staff';
    if (inStaff) { G.unread = Math.max(0, (G.unread || 0) - (pp.ru || 0)); pp.ru = 0; } else G.unread = pp.ru || 0;
    const ru = pp.ru || 0, mu = Math.max(0, (G.unread || 0) - ru);
    const list = (G.msgs || []).filter((m) => (m.room === 'staff') === inStaff).slice(-40);
    h = `<div class="rooms"><button data-tab="talk" data-room="main" class="${inStaff ? '' : 'on'}">개인톡${mu ? `<i>${mu}</i>` : ''}</button><button data-tab="talk" data-room="staff" class="${inStaff ? 'on' : ''}">진수네 직원방${ru ? `<i>${ru}</i>` : ''}</button></div>`
      + '<div class="chat">' + (list.length ? list.map((m) => `<div class="msg ${m.me ? 'me' : ''}">${m.me ? '' : `<b>${esc(m.from)}</b>`}<p>${esc(m.text).replace(/\n/g, '<br>')}</p><em>${U.hm(m.t)}</em>${m.choices && !m.answered ? `<div class="rep">${m.choices.map((c, i) => `<button class="btn sm" data-act="reply" data-v="${m.id}:${i}">${esc(c)}</button>`).join('')}</div>` : ''}</div>`).join('') : '<div class="empty">아직 온 톡이 없어요</div>') + '</div>';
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
      <div class="lab">몰래 챙긴 것</div>${walletStash()}</div>`;
  } else if (UIS.tab === 'market') {
    h = marketHtml();
  } else if (UIS.tab === 'book') {
    h = bookHtml();
  }
  // 폰이 열려 있으면 0.5초마다 다시 그리므로, 같은 글이면 건드리지 않아 스크롤과 그림이 그대로 있게 함
  if (h !== phLast || UIS.tab !== phLastTab) {
    const keep = UIS.tab === phLastTab ? body.scrollTop : 0;
    body.innerHTML = h; body.scrollTop = keep;
    if (UIS.tab === 'talk') body.scrollTop = 1e6;
    phLast = h; phLastTab = UIS.tab;
  }
  badge();
}
// 지갑의 몰래 챙긴 것: 오늘 시세로 값을 보이고, 많으면 열두 줄까지만
function walletStash() {
  bookCss();
  const S0 = G.stash || []; if (!S0.length) return '<div class="empty">아직 깨끗해요</div>';
  const row = (s2) => { const v = stashValue(s2), y = stashValueY(s2), df = s2.mon != null ? diffText(v, y) : ''; return `<div class="st"><span>${esc(s2.name)}${df ? `<em class="${v >= y ? 'up' : 'dn'}">${df}</em>` : ''}</span><b>${U.won(v)}</b>${EXT.walletRow ? EXT.walletRow(s2) : ''}</div>`; };
  const tot = S0.reduce((a, s2) => a + stashValue(s2), 0);
  return S0.slice(-12).reverse().map(row).join('') + (S0.length > 12 ? `<div class="note">그 밖에 ${S0.length - 12}개는 중고장터에 있어요</div>` : '') + `<div class="st sum"><span>오늘 시세로 다 합치면</span><b>${U.won(tot)}</b></div>`;
}
// ---------- 중고장터: 같은 괴짜몬 같은 종류는 붙여 보여 주고 '중복' 표시. 값은 오늘 시세의 80% ----------
function marketHtml() {
  bookCss();
  const S0 = G.stash || []; const { dup, extra } = dupKeys(S0);
  const items = S0.map((s2, i) => ({ s2, i })).filter((o) => o.s2 && o.s2.sell !== false);
  // 괴짜몬 굿즈는 괴짜몬, 종류, 좋은 등급 순으로 모아 둠 (중복이 붙어 보이게). 나머지는 뒤에 그대로
  items.sort((a, b) => {
    const x = a.s2, y = b.s2, xm = x.mon != null, ym = y.mon != null;
    if (xm !== ym) return xm ? -1 : 1;
    if (!xm) return a.i - b.i;
    return x.mon - y.mon || String(x.kind).localeCompare(String(y.kind)) || (RAR_RANK[y.rar] || 0) - (RAR_RANK[x.rar] || 0) || a.i - b.i;
  });
  let h = `<div class="mkt"><div class="lab">중고장터 <small>올리면 바로 팔려요. 오늘 시세의 80%</small></div>`;
  if (extra.length) {
    const sum = extra.reduce((a, i) => a + Math.round(stashValue(S0[i]) * 0.8), 0);
    h += `<button class="btn main mkDup" data-act="sellDup">중복 한 번에 팔기<small>${extra.length}개, ${U.won(sum)} (제일 좋은 건 남겨요)</small></button>`;
  }
  if (!items.length) return h + '<div class="empty">팔 게 없어요</div></div>';
  h += items.map((o) => {
    const s2 = o.s2, v = stashValue(s2), img = s2.mon != null ? itemThumb(s2) : s2.icon || '';
    const df = s2.mon != null ? diffText(v, stashValueY(s2)) : '';
    const tags = (s2.rar ? `<i class="r${s2.rar}">${RAR_NAME[s2.rar]}${s2.defect ? ', 불량' : ''}</i>` : '') + (dup.has(o.i) ? '<i class="dp">중복</i>' : '') + (df ? `<em class="${v >= stashValueY(s2) ? 'up' : 'dn'}">${df}</em>` : '');
    return `<div class="st mk${dup.has(o.i) ? ' dup' : ''}">${img ? `<img src="${img}" alt="">` : ''}<span>${esc(s2.name)}${tags ? `<small>${tags}</small>` : ''}</span><button class="btn sm" data-act="sell" data-v="${o.i}">${U.won(v * 0.8)}에 팔기</button></div>`;
  }).join('');
  return h + '</div>';
}
// ---------- 진수네 굿즈 대장 ----------
const KIND_SHORT = { card: '포카', acryl: '아크릴', badge: '뱃지', keyring: '키링', sticker: '스티커' };
function bookHtml() {
  bookCss();
  const B = G.book || {}; const n = bookCount(), all = MON_NAMES.length;
  let h = `<div class="bkH"><div><b>진수네 굿즈 대장</b><small>괴짜몬 공식 굿즈 관리 인턴</small></div><strong>${n}<i>/${all}</i></strong></div><div class="bkBar"><u style="width:${Math.round(n / all * 100)}%"></u></div>`;
  h += '<div class="bkL">';
  for (let i = 0; i < all; i++) {
    const e = B[i]; const has = !!(e && e.n > 0); const ks = (e && e.kinds) || {};
    let best = ''; for (const k in ks) if (!best || RAR_RANK[ks[k]] > RAR_RANK[best]) best = ks[k];
    // 시세: 숫자 대신 작은 색 화살표 (어제보다 8% 넘게 움직였을 때만), 오늘 뜬 괴짜몬엔 한마디
    const mv = (G.monMkt && G.monMkt[i] || 1) - (G.monMktY && G.monMktY[i] || 1);
    const ar = (G.day >= 1 || G.week_n > 1) && Math.abs(mv) >= 0.08 ? `<b class="ar ${mv > 0 ? 'up' : 'dn'}"></b>` : '';
    const hot = (G.day >= 1 || G.week_n > 1) && G.monHot === i ? '<i class="hot">찾는 사람 많아요</i>' : '';
    const chips = (has ? Object.keys(KIND_SHORT).map((k) => `<i class="${ks[k] ? 'on r' + ks[k] : ''}">${KIND_SHORT[k]}</i>`).join('') : '<i class="q">아직 못 받았어요</i>') + hot;
    const img = monThumb(i, !has);
    h += `<div class="bk${has ? '' : ' no'}"><em>${String(i + 1).padStart(2, '0')}</em>${img ? `<img src="${img}" alt="">` : '<s></s>'}<span><b>${has ? esc(MON_NAMES[i]) : '???'}${ar}</b><small>${chips}</small></span><u>${has ? `${e.n}개<small class="r${best}">${RAR_NAME[best] || ''}</small>` : ''}</u></div>`;
  }
  return h + '</div>';
}
let bookCssOn = false;
function bookCss() {
  if (bookCssOn) return; bookCssOn = true;
  const s = document.createElement('style'); s.id = 'oiBook';
  s.textContent = `
.phTabs{grid-template-columns:repeat(5,minmax(0,1fr))}
.phTabs button{font-size:13px;padding-left:0;padding-right:0;white-space:nowrap;overflow:hidden}
.phTabs #phBadge{top:4px;right:auto;left:calc(50% + 7px)}
.bkH{display:flex;align-items:flex-end;justify-content:space-between;background:#fff;border:1px solid #d6dbe3;border-radius:10px 10px 0 0;padding:10px 12px 8px}
.bkH b{display:block;font-size:16px;font-weight:900}
.bkH small{display:block;font-size:11px;color:#8a93a3;font-weight:700;margin-top:2px}
.bkH strong{font-size:24px;font-weight:900;color:var(--ink)}.bkH strong i{font-style:normal;font-size:14px;color:#8a93a3}
.bkBar{height:5px;background:#e3e7ed;border:1px solid #d6dbe3;border-top:0;border-radius:0 0 10px 10px;overflow:hidden;margin-bottom:8px}
.bkBar u{display:block;height:100%;background:var(--yel)}
.bkL{background:#fff;border:1px solid #d6dbe3;border-radius:10px;overflow:hidden}
.bk{display:flex;align-items:center;gap:8px;padding:6px 9px;border-bottom:1px dashed #e3e7ed;font-size:13px;font-weight:700}
.bk:last-child{border-bottom:0}
.bk>em{font-style:normal;font:800 11px/1 ui-monospace,Consolas,monospace;color:#9aa3b2;width:18px;flex:none}
.bk img,.bk s{width:40px;height:40px;flex:none;object-fit:contain}
.bk span{flex:1;min-width:0}
.bk span b{display:block;font-size:13.5px}
.bk span small{display:flex;flex-wrap:wrap;gap:3px;margin-top:3px}
.bk span small i{font-style:normal;font-size:10.5px;font-weight:800;padding:1px 5px;border-radius:6px;background:#f2f4f7;color:#c0c6d0}
.bk span small i.on{background:#e9edf3;color:#4a5363}
.bk span small i.on.rR{background:#dff1ff;color:#1864ab}
.bk span small i.on.rS{background:#fff1c2;color:#8a5a00}
.bk span small i.q{background:none;color:#a5adba;padding:0}
.bk u{text-decoration:none;text-align:right;font-size:13px;font-weight:900;flex:none}
.bk u small{display:block;font-size:10.5px;font-weight:800;color:#8a93a3}
.bk u small.rR{color:#1c7ed6}.bk u small.rS{color:#b7791f}
.bk.no b{color:#9aa3b2;letter-spacing:2px}
.bk b.ar{display:inline-block;width:0;height:0;margin-left:6px;vertical-align:2px;border:5px solid transparent}
.bk b.ar.up{border-bottom:7px solid #e8590c;border-top:0}.bk b.ar.dn{border-top:7px solid #1c7ed6;border-bottom:0}
.bk span small i.hot{background:#fff0e6;color:#d9480f}
.wal .st span em{display:block;margin-top:2px}
.wal .st.sum{background:#1b1e24;color:#fff}.wal .st.sum b{color:var(--yel)}
.ri em small{display:block;font-size:12px;font-weight:800;opacity:.85}
.mkDup{width:100%;margin:0 0 8px;background:var(--ink);color:#fff}
.mkDup small{font-size:11.5px;font-weight:700;opacity:.8}
.st.mk span{min-width:0}
.st.mk span small{display:flex;flex-wrap:wrap;gap:3px;margin-top:3px}
.st.mk span small i{font-style:normal;font-size:10.5px;font-weight:800;padding:1px 5px;border-radius:6px;background:#eef1f5;color:#4a5363}
.st.mk span small i.rR{background:#dff1ff;color:#1864ab}.st.mk span small i.rS{background:#fff1c2;color:#8a5a00}
.st.mk span small i.dp{background:#ffe3e3;color:#c92a2a}
.st.mk span small em,.wal .st em{font-style:normal;font-size:11px;font-weight:800;width:100%}
.st em.up{color:#d9480f}.st em.dn{color:#1c7ed6}
.st.mk.dup{box-shadow:inset 3px 0 0 #ff8787}
.st.mk .btn.sm{flex:none}
.bxr .nw{font-style:normal;display:inline-block;margin-left:6px;padding:1px 6px;border-radius:6px;background:var(--yel);color:#3b2f00;font-size:11px;font-weight:900;vertical-align:1px}
`;
  document.head.appendChild(s);
}
export function badge() { const n = G.unread || 0; const b = $('phBadge'); if (b) { b.textContent = n ? n : ''; b.style.display = n ? 'inline-flex' : 'none'; } const p = $('bPh'); if (p) p.classList.toggle('new', n > 0); }

// ---------- 사내 PC ----------
const APPS = [['mall', '오피스몰'], ['ship', '출고 요청'], ['excel', '엑셀'], ['tv', '마사장TV'], ['deco', '내 자리']];
// 다른 모듈이 붙이는 화면: pc[앱 이름]() PC 앱 화면, walletRow(stash 항목) 지갑 줄 끝 단추 (v5 deco.js)
export const EXT = { pc: {}, walletRow: null };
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
  } else if (EXT.pc[UIS.app]) {
    h = EXT.pc[UIS.app]();
  }
  b.innerHTML = h;
}
export function cartPrice(pid) { const p = PRODUCTS[pid]; if (p) return p.cost * p.perBox; const m = MALL.me.find((x) => x[0] === pid); return m ? m[2] : 0; }
export function excelVals() { const t = (G.tasks || []).find((x) => x.kind === 'excel' && !x.done && !x.failed); if (!t) return null; return t.data.rows.map((r, i) => { const e = $('xl' + i); return e ? e.value.replace(/[^0-9]/g, '') : ''; }); }

// ---------- 안내 데스크 ----------
// 돈 단추와 키패드는 누르는 순간 바로 반응하도록 pointerdown으로 받음 (data-dk). 우클릭은 거스름 칸에서 한 장 빼기
const MONEY = [50000, 10000, 5000, 1000, 500, 100];
const MN = { 50000: '5만', 10000: '1만', 5000: '5천', 1000: '1천', 500: '500', 100: '100' };
const mon = (v, cls, attr) => `<${attr ? 'button' : 'i'} class="mn m${v} ${v >= 1000 ? 'bil' : 'cn'} ${cls || ''}" ${attr || ''}>${MN[v] || U.num(v)}</${attr ? 'button' : 'i'}>`;
function bills(n) { const out = []; for (const v of MONEY) while (n >= v && out.length < 9) { out.push(v); n -= v; } return out; }
const DSK = { cust: null, raf: 0, mode: '', step: '', total: 0, log: 0, scan: null, bound: false };
export function openDesk() {
  css(); UIS.desk = true; $('desk').classList.add('show'); document.body.classList.add('dkOn');
  if (!DSK.bound) {
    DSK.bound = true;
    const d = $('desk');
    d.insertAdjacentHTML('afterbegin', '<div id="dkLaser"></div><div id="dkTape" class="off"></div>');
    d.addEventListener('pointerdown', dkDown);
    d.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  DSK.mode = DSK.step = ''; DSK.scan = null;
  if (!DSK.raf) DSK.raf = requestAnimationFrame(deskTick);
}
export function closeDesk() { UIS.desk = false; $('desk').classList.remove('show'); document.body.classList.remove('dkOn'); DSK.cust = null; deskLaser(null); deskTape(null); }
function dkDown(e) {
  const b = e.target.closest('[data-dk]');
  if (e.button === 2) {
    // 우클릭: 금고 돈이면 그 돈 한 장, 거스름 칸이면 누른 장(빈 곳이면 마지막 장)을 되돌림
    e.preventDefault();
    if (b && b.dataset.dk === 'cash') bus.emit('ui', 'cashUndo', 'd' + b.dataset.v, b);
    else if (b && b.dataset.dk === 'cashUndo') bus.emit('ui', 'cashUndo', b.dataset.v, b);
    else if (e.target.closest('.ctray')) bus.emit('ui', 'cashUndo', '', b);
    return;
  }
  if (!b || e.button > 0) return;
  e.preventDefault();
  const a = b.dataset.dk, r0 = a === 'cash' ? b.getBoundingClientRect() : null;
  bus.emit('ui', a, b.dataset.v, b);
  // 금고에서 누른 돈이 거스름 칸으로 날아감
  if (r0) { const to = document.querySelector('#dkBody .ctray .land'); if (to) ghost(r0, to.getBoundingClientRect(), `<i class="mn m${b.dataset.v} ${Number(b.dataset.v) >= 1000 ? 'bil' : 'cn'}">${MN[b.dataset.v]}</i>`, 0.16); }
}
// 화면 위를 날아가는 그림자 (돈, 송장)
function ghost(from, to, html, dur, done, rot) {
  const g = el('div', 'dkGhost', html); document.body.appendChild(g);
  g.style.cssText = `left:${from.left}px;top:${from.top}px;width:${from.width}px;height:${from.height}px;transition:transform ${dur}s ease-in`;
  const sx = to.width / from.width, sy = to.height / from.height;
  requestAnimationFrame(() => requestAnimationFrame(() => { g.style.transform = `translate(${to.left - from.left}px,${to.top - from.top}px) scale(${sx},${sy}) rotate(${rot || 0}deg)`; }));
  setTimeout(() => { g.remove(); if (done) done(); }, dur * 1000 + 40);
}
// 손님 말은 머리 위 말풍선이 화면 밖일 때가 많아서 데스크 창 위쪽에도 띄움
function deskTick() {
  if (!UIS.desk) { DSK.raf = 0; return; }
  const s = $('dkSay');
  if (s) { const t = (DSK.cust && DSK.cust.bubble) || ''; if (s.dataset.t !== t) { s.dataset.t = t; s.textContent = t; s.classList.toggle('on', !!t); } }
  DSK.raf = requestAnimationFrame(deskTick);
}
// 바코드 빨간 줄. x,y가 null이면 숨김
export function deskLaser(x, y) {
  const l = $('dkLaser'); if (!l) return;
  if (x === null || x === undefined) { l.classList.remove('on'); return; }
  l.classList.add('on'); l.style.transform = `translate(${x - 55}px,${y - 2}px)`;
}
export function deskBeep() { const l = $('dkLaser'); if (!l) return; l.classList.remove('hit'); void l.offsetWidth; l.classList.add('hit'); }
// 테이프 띠: 누른 곳에서 손가락까지 쭉. null이면 사라짐
export function deskTape(x0, y0, x1, y1) {
  const t = $('dkTape'); if (!t) return;
  if (x0 === null || x0 === undefined) { t.classList.add('off'); return; }
  const L = Math.max(24, Math.hypot(x1 - x0, y1 - y0)), a = Math.atan2(y1 - y0, x1 - x0);
  t.classList.remove('off'); t.style.width = L + 'px'; t.style.transform = `translate(${x0}px,${y0}px) rotate(${a}rad) translate(0,-50%)`;
}
// 프린터에서 나온 송장이 화면의 상자 자리(x,y)로 날아가 붙음
export function deskLabelFly(x, y, done) {
  const l = $('dkLbl');
  if (!l) { if (done) done(); return; }
  const r = l.getBoundingClientRect(), w = Math.min(120, r.width * 0.5), h = w * r.height / r.width;
  ghost(r, { left: x - w / 2, top: y - h / 2, width: w, height: h }, l.outerHTML.replace('id="dkLbl"', ''), 0.42, done, -8);
  l.classList.add('gone');
}
const STEP_CARD = { cardWait: '카드를 대 주세요', cardAuth: '승인 중', receipt: '승인됐어요' };
// st: main.js가 넘겨주는 상태
export function renderDesk(st) {
  if (!UIS.desk) return;
  const b = $('dkBody'); let h = '';
  const fresh = st.mode !== DSK.mode || st.step !== DSK.step;
  $('dkTitle').textContent = st.mode === 'ship' ? '출고 포장' : st.mode === 'pay' ? '손님 계산' : '안내 데스크';
  DSK.cust = st.mode === 'pay' ? st.cust : null;
  if (st.mode === 'pay') {
    const c = st.cust, n = st.items.length, scanning = st.step === 'scan' || st.step === 'scanned' || st.step === 'haggle';
    const bump = st.total !== DSK.total && scanning ? ' bump' : '';
    h = `<div class="pos"><div class="who">${esc(c.name || '손님')} <small>${n}개</small></div><div class="dkSay${c.bubble ? ' on' : ''}" id="dkSay" data-t="${esc(c.bubble || '')}">${esc(c.bubble || '')}</div>`;
    if (scanning) h += `<div class="lines">${st.items.map((it) => `<div class="${it.scanned ? 'ok' : ''}${it === st.lastScan && st.lastScan !== DSK.scan ? ' new' : ''}"><span>${esc(PRODUCTS[it.p].name)}</span><b>${it.scanned ? U.won(it.price) : '찍기 전'}</b></div>`).join('')}</div>`;
    h += `<div class="tot"><span>합계${scanning ? '' : `<small>물건 ${n}개</small>`}</span><b id="dkTot" class="${bump}">${U.won(st.total)}</b></div>`;
    if (st.step === 'scan') h += `<div class="hint">물건 위를 꾹 누른 채 훑으면 삑 하고 찍혀요. 하나씩 눌러도 돼요</div>`;
    if (st.step === 'scanned') h += `<div class="hint">다 찍었어요</div>`;
    if (st.step === 'haggle') h += `<div class="hint">${esc(st.note || '')}</div>`;
    if (st.step === 'card' || STEP_CARD[st.step]) h += cardHtml(st);
    if (st.step === 'cash') h += cashHtml(st, fresh);
    h += '</div>';
  } else if (st.mode === 'ship') {
    const o = st.order;
    h = `<div class="pos">${o ? `<div class="who">주문 #${o.id} <small>${esc(o.who)}</small></div>` : '<div class="who">어느 주문인지 골라요</div>'}`;
    if (!o) h += `<div class="olist">${(G.orders || []).filter((x) => !x.shipped && !x.packed).map((x) => `<button class="btn" data-act="pickOrder" data-v="${x.id}">#${x.id} ${Object.keys(x.items).map((k) => PRODUCTS[k].name + ' ' + x.items[k]).join(', ')}</button>`).join('') || '<div class="empty">포장할 주문이 없어요</div>'}</div>`;
    else {
      h += `<div class="lines">${Object.keys(Object.assign({}, o.items, st.scanned)).map((k) => { const need = o.items[k] || 0, got = st.scanned[k] || 0; return `<div class="${got === need ? 'ok' : got > need ? 'bad' : ''}"><span>${esc(PRODUCTS[k].name)}</span><b>${got} / ${need}</b></div>`; }).join('')}</div>`;
      if (st.step === 'scan') h += `<div class="hint">${st.left ? `꺼낸 물건을 눌러 상자에 넣어요 (남은 ${st.left}개)` : '다 넣었어요. 송장을 뽑아요'}</div><button class="btn${st.left ? '' : ' main'}" data-dk="printLabel">송장 출력</button>`;
      if (st.step === 'print') h += `<div class="prn"><div class="pTop"><i></i><small>송장 프린터</small></div><div class="slot"><div id="dkLbl" class="lbl"><b>주문 #${o.id}</b><span>${esc(o.who)}</span><small>${Object.keys(o.items).map((k) => esc(PRODUCTS[k].name) + ' ' + o.items[k]).join(', ')}</small><u></u></div></div></div>`;
      if (st.step === 'tape') h += `<div class="hint">상자 위를 꾹 누른 채 쭉 끌면 테이프가 붙어요. 상자를 한 번 눌러도 돼요</div>`;
    }
    h += '</div>';
  } else {
    h = `<div class="pos"><div class="hint">${esc(st.note || '지금은 계산할 손님도, 포장할 상자도 없어요')}</div><div class="tip">빈 택배 상자에 물건을 담아 데스크 위에 내려놓으면 출고 포장이 시작돼요.</div></div>`;
  }
  const top = fresh ? 0 : b.scrollTop;
  b.innerHTML = h; b.scrollTop = top;
  DSK.mode = st.mode; DSK.step = st.step; DSK.total = st.total; DSK.log = (st.changeLog || []).length; DSK.scan = st.lastScan || null;
}
// 카드 단말기: 금액을 원 단위로 치고 결제 요청 → 카드 대기 → 승인 → 영수증
function cardHtml(st) {
  const busy = st.step !== 'card';
  const msg = busy ? STEP_CARD[st.step] : st.typed ? '결제 요청을 눌러요' : '금액을 쳐요';
  let h = `<div class="term${busy ? ' busy' : ''}${st.step === 'receipt' ? ' ok' : ''}"><div class="tScr"><small class="${st.step === 'cardWait' ? 'blink' : ''}">${msg}</small><b>${U.won(st.typed || 0)}</b>${st.step === 'cardAuth' ? '<i class="tCard"></i>' : ''}</div>`;
  h += `<div class="tKeys">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '000', 0, '00'].map((k) => `<button class="btn" data-dk="key" data-v="${k}">${k}</button>`).join('')}<button class="btn" data-dk="key" data-v="<">지움</button><button class="btn main span2" data-dk="cardGo">결제 요청</button></div>`;
  if (st.step === 'receipt') h += `<div class="rcpt"><b>영수증</b><div><span>물건 ${st.items.length}개</span><span>${U.won(st.total)}</span></div><div><span>카드 승인</span><span>${U.won(st.typed)}</span></div><small>감사합니다</small></div>`;
  return h + '</div>';
}
// 현금: 손님이 낸 돈은 쟁반에, 금고 돈을 한 장씩 눌러 거스름 칸으로
function cashHtml(st, fresh) {
  const need = st.given - st.total, diff = st.change - need, log = st.changeLog || [];
  const grew = log.length > DSK.log;
  let h = `<div class="cash"><div class="given"><small>손님이 낸 돈</small><span>${bills(st.given).map((v) => mon(v)).join('')}</span><b>${U.won(st.given)}</b></div>`;
  h += `<div class="chg ${diff < 0 ? 'short' : diff > 0 ? 'over' : 'ok'}"><div><small>거스름</small><b>${U.won(need)}</b></div><div><small>지금</small><b>${U.won(st.change)}</b></div></div>`;
  h += `<div class="ctray">${log.length ? log.map((v, i) => mon(v, grew && i === log.length - 1 ? 'land' : '', `data-dk="cashUndo" data-v="${i}"`)).join('') : '<em>금고 돈을 눌러 여기로 옮겨요</em>'}</div>`;
  if (log.length) h += `<div class="cNote">잘못 넣은 돈은 눌러서 빼요${R.mobile ? '' : ' (우클릭도 돼요)'}</div>`;
  h += `<div class="drw${fresh ? ' fresh' : ''}">${MONEY.map((v) => mon(v, 'btn', `data-dk="cash" data-v="${v}"`)).join('')}</div>`;
  h += `<button class="btn give ${diff === 0 ? 'main' : diff > 0 ? 'over' : 'short'}" data-dk="cashGo">건네기</button>`;
  h += `<button class="btn sneak" data-act="skim">돈통에서 만원 슬쩍</button></div>`;
  return h;
}

// ---------- 가격표 ----------
export function openPrice(pid) {
  UIS.price = true; $('price').classList.add('show'); renderPrice(pid);
}
// 가격표 창 꾸밈(J). index.html은 E 몫이라 여기서 한 번 붙임
let prCssOn = false;
function priceCss() {
  if (prCssOn) return; prCssOn = true;
  const s = document.createElement('style');
  s.textContent = '#price .prY{display:block;font-size:12px;font-style:normal;font-weight:700;opacity:.7;margin-top:2px}#price .prY.up{color:#e03131;opacity:1}#price .prY.dn{color:#1971c2;opacity:1}'
    + '#price .disp.big.off{box-shadow:inset 0 0 0 3px #e63946;color:#ff8787}#price .prGap{text-align:center;font-size:13px;font-weight:800;margin:-2px 0 6px;opacity:.8}#price .prGap.off{color:#e03131;opacity:1}';
  document.head.appendChild(s);
}
export function renderPrice(pid) {
  priceCss();
  const p = PRODUCTS[pid]; const cur = PR.tag(pid), m = PR.mkt(pid), y = PR.mktY(pid);
  // 어제 시세는 바뀐 날만 한 줄로. 오르면 빨강, 내리면 파랑
  const yTxt = !y ? '' : y === m ? '어제와 같아요' : `어제 ${U.won(y)}`;
  const yCls = !y || y === m ? '' : m > y ? ' up' : ' dn';
  const off = PR.isOff(pid), d = Math.abs(cur - m);
  const gTxt = d < 100 ? '시세랑 똑같아요' : Math.abs(PR.gap(pid)) <= 0.05 ? '시세랑 비슷해요' : `시세보다 ${U.won(d)} ${cur > m ? '비싸요' : '싸요'}`;
  $('prBody').innerHTML = `<div class="cTitle">${esc(p.name)} 가격표</div><img class="prImg" src="${icon(pid)}"><div class="row2"><div><small>오늘 시세</small><b>${U.won(m)}</b>${yTxt ? `<i class="prY${yCls}">${yTxt}</i>` : ''}</div><div><small>원가</small><b>${U.won(p.cost)}</b></div></div>
  <div class="disp big${off ? ' off' : ''}">${U.won(cur)}</div><div class="prGap${off ? ' off' : ''}">${gTxt}</div><div class="keys pr">${[-1000, -100, 100, 1000].map((k) => `<button class="btn" data-act="priceAdd" data-v="${pid}:${k}">${k > 0 ? '+' : ''}${U.num(k)}</button>`).join('')}</div>
  <div class="row2"><button class="btn" data-act="priceMarket" data-v="${pid}">시세대로</button><button class="btn main" data-act="priceClose">붙이기</button></div><div class="note">너무 비싸게 붙이면 손님이 그냥 내려놓고 가요.</div>`;
}
export function closePrice() { UIS.price = false; $('price').classList.remove('show'); }

// ---------- 검수 화면 ----------
export function revealUI(show) {
  css(); UIS.reveal = !!show; $('reveal').classList.toggle('show', !!show); document.body.classList.toggle('rvOn', !!show);
  if (!show) { tallyStop(); $('rvTop').innerHTML = ''; $('rvInfo').innerHTML = ''; $('rvBtns').innerHTML = ''; const s = $('rvSheet'); if (s) s.remove(); }
}
// null을 넘긴 칸은 그대로 둠
export function revealText(top, info, btns) {
  if (top !== null) $('rvTop').innerHTML = top || '';
  if (info !== null) $('rvInfo').innerHTML = info || '';
  if (btns !== null) $('rvBtns').innerHTML = (btns || []).map((b) => `<button class="btn ${b.cls || ''}" data-act="${b.act}" data-v="${b.v || ''}">${esc(b.t)}</button>`).join('');
}
// judged: 불량을 보여 줄지, val: 시세를 보여 줄지 (검수는 판정 전엔 시세를 숨김)
export function itemInfo(it, judged, val) {
  const rc = it.rar === 'S' ? 'sec' : it.rar === 'R' ? 'holo' : '';
  // 시세는 오늘 괴짜몬 시세 (rollBox가 곱해 둠). 어제와 많이 다르면 한 줄 더
  const df = val && it.mon != null && it.base ? diffText(stashValue(it), stashValueY(it)) : '';
  bookCss();
  return `<div class="ri ${rc}"><b>${esc(it.name)}</b><span><i class="rr r${it.rar}">${RAR_NAME[it.rar]}</i>${judged && it.defect ? `<i class="rd">불량: ${DEFECT_NAME[it.defect]}</i>` : ''}</span>${val ? `<em>오늘 시세 ${U.won(it.value)}${df ? `<small>${df}</small>` : ''}</em>` : ''}</div>`;
}
// 다섯 장을 다 보면 검수표에 한 줄씩 적고 합계를 올림. o: { mode, best, jackpot }
export function revealSheet(items, total, o, done) {
  css(); $('rvInfo').innerHTML = '';
  const old = $('rvSheet'); if (old) old.remove();
  const who = o.mode === 'inspect' ? '검수자 인턴' : o.mode === 'stream' ? '생방송 중 개봉' : '몰래 깐 것';
  let h = `<div class="bxH"><b>굿즈 입고 검수표</b><small>${who}</small></div>`;
  if (o.jackpot) h += `<div class="bxJ">대박 박스예요. 다섯 장이 전부 레어 이상이에요</div>`;
  bookCss();
  h += items.map((it, k) => `<div class="bxr wait${k === o.best ? ' best' : ''}${it.defect ? ' bad' : ''}"><i>${k + 1}</i><span>${esc(it.name)}${o.fresh && o.fresh.includes(k) ? '<em class="nw">대장 첫 칸</em>' : ''}<small class="r${it.rar}">${RAR_NAME[it.rar]}${it.defect ? ', 불량' : ''}</small></span><b data-n="${it.value}" data-f="won">${U.won(0)}</b></div>`).join('');
  h += `<div class="bxT wait"><span>이 박스 시세 합계</span><b data-n="${total}" data-f="won">${U.won(0)}</b></div>`;
  if (o.mode === 'inspect') h += '<i class="stamp">검수 완료</i>';
  const s = el('div', 'bxs' + (o.jackpot ? ' jp' : ''), h); s.id = 'rvSheet';
  $('reveal').appendChild(s);
  tallyRun(s, () => setTimeout(() => { if (UIS.reveal && done) done(); }, 380));
}

// ---------- 방송 채팅 ----------
export function streamUI(on) { UIS.stream = !!on; $('stream').classList.toggle('show', !!on); if (on) $('stChat').innerHTML = ''; }
export function streamChat(name, text, cls) {
  const c = $('stChat'); const d = el('div', 'sc ' + (cls || ''), `<b>${esc(name)}</b>${esc(text)}`); c.appendChild(d);
  while (c.children.length > 9) c.firstChild.remove();
}
export function streamViewers(n) { $('stViewers').textContent = U.num(n); }

// ---------- 첫 화면, 정산, 결말, 멈춤 ----------
// mid: 하루 중간 저장(그날 아침부터 다시 하되 진열과 돈은 그 시각 그대로). 이어 할 수 없으면 null
export function titleShow(on, save, loaded, mid) {
  UIS.title = !!on; $('title').classList.toggle('show', !!on);
  if (!on) return;
  const btns = [];
  if (!loaded) { $('tBtns').innerHTML = '<div class="loadTxt">사무실 짐 옮기는 중...</div>'; return; }
  const cont = (save && !save.ended && (save.day > 0 || (save.week_n || 1) > 1 || mid)) || (!save && mid);
  const day = mid ? mid.day : save ? save.day : 0;
  // C(v5): 2주차부터 주차를 붙임. 결말을 보고 창을 닫았으면 다음 주 출근
  const wn = mid && mid.g ? (mid.g.week_n || 1) : save ? (save.week_n || 1) : 1, wl = wn > 1 ? wn + '주차 ' : '';
  const goOn = !cont && save && save.ended && save.goOn;
  if (goOn) btns.push(`<button class="btn main" data-act="start" data-v="week">다음 주 출근하기 (${wn + 1}주차 월요일)</button>`);
  // v4 중간 저장(g)은 저장한 시각부터, v3 중간 저장은 그날 아침부터
  if (cont) btns.push(mid && mid.g ? `<button class="btn main" data-act="start" data-v="cont">이어 하기 (${wl}${DAYS[day]} ${U.hm(mid.t)}부터)</button>`
    : `<button class="btn main" data-act="start" data-v="cont">이어 하기 (${wl}${DAYS[day]}${mid ? ' 아침부터' : ''})${mid ? `<small>진열과 돈은 ${U.hm(mid.t)} 그대로예요</small>` : ''}</button>`);
  btns.push(`<button class="btn ${cont || goOn ? '' : 'main'}" data-act="start" data-v="new">${cont || goOn || (save && save.day > 0) ? (wn > 1 || goOn ? '처음부터 (첫 주 월요일)' : '처음부터 (월요일)') : '첫 출근하기'}</button>`);
  // CC BY models need their makers named where players can find them
  btns.push('<a href="assets/CREDITS.txt" target="_blank" rel="noopener" style="display:block;margin-top:10px;font-size:12px;opacity:.6;color:inherit">그림과 모델 출처</a>');
  $('tBtns').innerHTML = btns.join('');
}
export function loadProgress(k) { const b = document.querySelector('#tLoad i'); if (b) b.style.width = Math.round(k * 100) + '%'; }
// 정산: 보고서 줄이 0부터 하나씩 올라가고 마지막에 사장님 도장. 화면을 누르면 바로 다 보여 줌
export function resultShow(html) {
  css(); UIS.result = true; $('rsBody').innerHTML = html; $('result').classList.add('show');
  if (!resultShow.bound) { resultShow.bound = true; $('result').addEventListener('pointerdown', (e) => { if (!e.target.closest('button')) tallySkip(); }); }
  tallyRun($('rsBody'));
}
export function resultHide() { tallyStop(); UIS.result = false; $('result').classList.remove('show'); }

// ---------- 숫자 올리기 (정산, 검수표) ----------
// root 안의 .wait 줄을 차례로 보이며 b[data-n]을 0에서 올림. data-f: won이면 원, 아니면 숫자 뒤에 붙는 말
const TL = { on: false, rows: [], i: 0, b: null, n: 0, t0: 0, dur: 0, raf: 0, done: null, stamp: null, snd: 0, timers: [] };
const tlFmt = (b, x) => (b.dataset.f === 'won' ? U.won(x) : U.num(x) + (b.dataset.f || ''));
export function tallyRun(root, done) {
  tallyStop();
  TL.on = true; TL.rows = Array.from(root.querySelectorAll('.wait')); TL.i = -1; TL.done = done || null; TL.stamp = root.querySelector('.stamp');
  TL.timers.push(setTimeout(tlNext, 250));
}
function tlNext() {
  if (!TL.on) return;
  const r = TL.rows[++TL.i];
  if (!r) { tlStamp(); return; }
  r.classList.remove('wait');
  TL.b = r.querySelector('b[data-n]'); TL.n = TL.b ? Number(TL.b.dataset.n) || 0 : 0;
  TL.dur = TL.n ? Math.min(0.8, 0.3 + Math.log10(Math.abs(TL.n) + 1) * 0.08) : 0.12;
  TL.t0 = performance.now(); TL.raf = requestAnimationFrame(tlStep);
}
function tlStep(now) {
  if (!TL.on) return;
  const k = Math.min(1, (now - TL.t0) / (TL.dur * 1000));
  if (TL.b) TL.b.textContent = tlFmt(TL.b, k < 1 ? TL.n * (1 - (1 - k) * (1 - k)) : TL.n);
  if (TL.n && k < 1 && now - TL.snd > 70) { TL.snd = now; sfx.tally(); }
  if (k < 1) TL.raf = requestAnimationFrame(tlStep);
  else TL.timers.push(setTimeout(tlNext, 110));
}
function tlStamp() {
  const s = TL.stamp; if (!s) { tlEnd(); return; }
  TL.timers.push(setTimeout(() => { if (!TL.on) return; s.classList.add('on'); TL.timers.push(setTimeout(() => sfx.stamp(), 110)); TL.timers.push(setTimeout(tlEnd, 650)); }, 200));
}
function tlEnd() { if (!TL.on) return; TL.on = false; const d = TL.done; TL.done = null; if (d) d(); }
export function tallySkip() {
  if (!TL.on) return;
  cancelAnimationFrame(TL.raf); TL.timers.forEach(clearTimeout); TL.timers = [];
  for (const r of TL.rows) { r.classList.remove('wait'); const b = r.querySelector('b[data-n]'); if (b) b.textContent = tlFmt(b, Number(b.dataset.n) || 0); }
  TL.i = TL.rows.length;
  if (TL.stamp && !TL.stamp.classList.contains('on')) { TL.stamp.classList.add('on'); sfx.stamp(); }
  TL.timers.push(setTimeout(tlEnd, 300));
}
// 멈추기만 하고 끝 알림(done)은 부르지 않음
export function tallyStop() { TL.on = false; cancelAnimationFrame(TL.raf); TL.timers.forEach(clearTimeout); TL.timers = []; TL.done = null; }
export function pauseShow(on) {
  UIS.pause = !!on; $('pause').classList.toggle('show', !!on);
  if (on) { muteLabel(isMuted()); $('sens').value = OPT.sens; sensLabel(); }
}
export function muteLabel(m) { const b = document.querySelector('#pause [data-act="mute"]'); if (b) b.textContent = m ? '소리 켜기' : '소리 끄기'; }

export function anyModal() { return UIS.phone || UIS.pc || UIS.desk || UIS.price || UIS.choice || UIS.reveal || UIS.title || UIS.result || UIS.pause || UIS.arm; }
export function blocksLook() { return UIS.pc || UIS.desk || UIS.price || UIS.choice || UIS.reveal || UIS.title || UIS.result || UIS.pause || UIS.arm; }
export function tvProgress(k) { const u = $('tvBar'); if (u) u.style.width = Math.round(k * 100) + '%'; }

// ---------- 데스크, 검수표, 정산 보고서 모양 (index.html은 그대로 두고 여기서 한 번 붙임) ----------
let cssOn = false;
function css() {
  if (cssOn) return; cssOn = true;
  const s = document.createElement('style'); s.id = 'oiDesk';
  s.textContent = `
body.port #desk .dk{height:54vh}
body.dkOn #gl{cursor:crosshair}
body.rvOn #choice.show{position:absolute;inset:0;z-index:4}
#dkLaser{position:fixed;left:0;top:0;width:110px;height:4px;border-radius:2px;background:linear-gradient(90deg,transparent,#ff3b3b 20%,#ff9a9a 50%,#ff3b3b 80%,transparent);box-shadow:0 0 10px #ff2a2a;opacity:0;pointer-events:none;transition:opacity .12s}
#dkLaser.on{opacity:1}
#dkLaser.hit{animation:lzHit .24s}
@keyframes lzHit{0%{filter:hue-rotate(110deg) brightness(1.7);height:7px}100%{filter:none}}
#dkTape{position:fixed;left:0;top:0;width:24px;height:30px;transform-origin:0 0;background:repeating-linear-gradient(90deg,rgba(214,170,105,.93) 0 14px,rgba(198,150,86,.93) 14px 16px);box-shadow:0 2px 5px rgba(0,0,0,.28);border-radius:2px;pointer-events:none;transition:opacity .25s}
#dkTape.off{opacity:0}
.dkGhost{position:fixed;z-index:30;pointer-events:none;transform-origin:0 0}
.dkGhost>*{width:100%!important;height:100%!important;margin:0;box-sizing:border-box}
#desk .tot b{font-size:34px}
.tot small{display:block;font-size:12px;color:#8f9bb0;font-weight:700}
#dkTot{display:inline-block;transform-origin:100% 50%}
#dkTot.bump{animation:bump .22s}
@keyframes bump{0%{transform:scale(1.16);color:#fff}100%{transform:none}}
.lines div.new{animation:lnNew .55s}
@keyframes lnNew{0%{background:rgba(124,255,178,.28)}100%{background:transparent}}
.dkSay{display:none;position:relative;background:#fff;color:var(--ink);font-weight:800;font-size:14px;line-height:1.35;border-radius:12px;padding:7px 11px;margin:0 0 8px}
.dkSay.on{display:block;animation:sayIn .18s}
.dkSay::before{content:'';position:absolute;left:18px;top:-6px;border:6px solid transparent;border-top:0;border-bottom-color:#fff}
@keyframes sayIn{from{opacity:0;transform:translateY(-4px)}}
.mn{display:inline-flex;align-items:center;justify-content:center;flex:none;box-sizing:border-box;font:900 13px/1 var(--f);font-style:normal;color:#24282f}
.mn.bil{width:46px;height:26px;border-radius:4px;border:1px solid rgba(0,0,0,.2)}
.mn.cn{width:30px;height:30px;border-radius:50%;border:2px solid rgba(0,0,0,.14);font-size:11px}
.m50000{background:#f1c76a}.m10000{background:#a8d8a8}.m5000{background:#f0b088}.m1000{background:#a9c6ee}.m500{background:#e4e7eb}.m100{background:#cfd4da}
.given{display:flex;align-items:center;gap:8px;background:rgba(127,140,160,.15);border-radius:10px;padding:7px 10px}
.given small{font-size:12px;font-weight:700;opacity:.7;flex:none}
.given span{display:flex;gap:3px;flex-wrap:wrap;flex:1}
.given b{font-size:16px;flex:none}
.given .mn.bil{width:36px;height:21px;font-size:11px}.given .mn.cn{width:23px;height:23px;font-size:9px}
.chg{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:8px 0}
.chg div{background:#0f1522;border-radius:12px;padding:7px 10px}
.chg small{display:block;font-size:12px;font-weight:800;color:#8f9bb0}
.chg b{font:900 24px "Courier New",monospace;color:#fff}
.chg div:first-child b{color:var(--yel)}
.chg.ok div:last-child b{color:#7CFFB2}.chg.over div:last-child b{color:#ff8a8a}
.ctray{display:flex;flex-wrap:wrap;gap:4px;align-items:center;min-height:42px;box-sizing:border-box;background:repeating-linear-gradient(45deg,#26314a 0 8px,#222c43 8px 16px);border:2px dashed #3d4a68;border-radius:12px;padding:6px;margin:6px 0 4px}
.ctray em{font-style:normal;color:#8f9bb0;font-size:13px;font-weight:700;margin:auto}
.ctray .mn{cursor:pointer;padding:0}
.ctray .land{animation:land .2s .14s both}
@keyframes land{from{opacity:0;transform:scale(.6)}to{opacity:1;transform:none}}
.cNote{font-size:12px;color:#8f9bb0;font-weight:700;margin:0 2px 4px}
.drw{display:grid;grid-template-columns:repeat(6,1fr);gap:5px;background:#0f1522;border-radius:12px;padding:7px;margin:8px 0}
.drw.fresh{animation:drwIn .28s ease-out}
@keyframes drwIn{from{transform:translateY(16px);opacity:.2}}
.drw .mn.btn{width:auto;height:50px;min-height:0;padding:0;border-radius:8px;font-size:15px;color:#1d2433;box-shadow:0 3px 0 rgba(0,0,0,.4)}
.drw .mn.btn.m50000{background:#f1c76a}.drw .mn.btn.m10000{background:#a8d8a8}.drw .mn.btn.m5000{background:#f0b088}.drw .mn.btn.m1000{background:#a9c6ee}
.drw .mn.btn.cn{border-radius:50%;width:46px;height:46px;justify-self:center;align-self:center;font-size:13px}
.drw .mn.btn.m500{background:#e4e7eb}.drw .mn.btn.m100{background:#cfd4da}
.btn.give{width:100%;min-height:52px;font-size:18px}
.btn.give.short{background:#3a4560;color:#8f9bb0;box-shadow:none}
.btn.give.over{background:#ffe3e3;color:#a61e1e}
.term{position:relative;background:#2a2f3a;border-radius:16px;padding:10px;margin-top:6px;overflow:hidden}
.tScr{position:relative;background:#c8d8b0;color:#1f2a14;border-radius:8px;padding:6px 10px;margin-bottom:8px;min-height:54px;overflow:hidden}
.tScr small{display:block;font-size:12px;font-weight:800;opacity:.8}
.tScr b{display:block;text-align:right;font:900 26px "Courier New",monospace}
.term.ok .tScr{background:#b8e6c2}
.blink{animation:blink .8s steps(2) infinite}
@keyframes blink{50%{opacity:.25}}
.tCard{position:absolute;left:10px;bottom:7px;width:40px;height:26px;border-radius:4px;background:linear-gradient(135deg,#3b5bdb,#748ffc);animation:tCard .35s ease-out both}
@keyframes tCard{from{transform:translateY(34px);opacity:0}}
.tKeys{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}
.tKeys .btn{min-height:46px;background:#e9ecf1;font-size:19px}
.tKeys .btn.main{background:var(--yel);font-size:17px}
.tKeys .span2{grid-column:span 2}
.term.busy .tKeys{opacity:.35;pointer-events:none}
.rcpt{position:absolute;left:14%;right:14%;top:70px;background:#fff;color:#222;font:700 13px/1.3 "Courier New",monospace;padding:10px 12px 12px;box-shadow:0 6px 16px rgba(0,0,0,.35);animation:rcpt .9s steps(6) both}
.rcpt b{display:block;text-align:center;font:900 15px var(--f);margin-bottom:6px}
.rcpt div{display:flex;justify-content:space-between;border-top:1px dashed #bbb;padding:4px 0}
.rcpt small{display:block;text-align:center;margin-top:6px;color:#666;font:700 12px var(--f)}
@keyframes rcpt{from{clip-path:inset(0 0 100% 0)}to{clip-path:inset(0 0 0 0)}}
.prn{margin:10px 0;background:#d9dde3;border-radius:14px;padding:10px 12px 0;color:#2b2f38}
.pTop{display:flex;align-items:center;gap:8px;font-weight:800;font-size:13px}
.pTop i{width:8px;height:8px;border-radius:50%;background:#2f9e44;box-shadow:0 0 6px #2f9e44;animation:blink .5s steps(2) infinite}
.slot{margin-top:8px;height:112px;overflow:hidden;border-top:6px solid #2b2f38;padding:0 10px}
.lbl{display:block;background:#fff;color:#222;border-radius:3px;padding:8px 10px;box-shadow:0 2px 6px rgba(0,0,0,.2);font-weight:800;font-size:13px;line-height:1.35;box-sizing:border-box;overflow:hidden}
.lbl b{display:block;font-size:15px}.lbl span{display:block}.lbl small{display:block;color:#555;font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.lbl u{display:block;height:20px;margin-top:5px;background:repeating-linear-gradient(90deg,#222 0 2px,transparent 2px 4px,#222 4px 5px,transparent 5px 8px)}
.prn .lbl{animation:lblOut .7s steps(5) both}
.lbl.gone{visibility:hidden}
@keyframes lblOut{from{transform:translateY(-100%)}to{transform:none}}
#rvTop em{display:block;font:900 16px "Courier New",monospace;font-style:normal;color:var(--yel);margin-top:3px}
.ri{background:var(--paper);color:var(--ink);border-radius:6px;padding:9px 16px 10px;box-shadow:0 6px 18px rgba(0,0,0,.4);border-top:5px solid #b8c0cc}
.ri b{font-size:17px}
.ri span{display:flex;gap:6px;justify-content:center;color:#4a5363}
.ri .rr{font-style:normal;font-size:12px;font-weight:900;padding:1px 7px;border-radius:5px;background:#e6e9ee;color:#4a5363}
.ri .rr.rR{background:#d6efff;color:#0b5c8a}.ri .rr.rS{background:#fff0c2;color:#8a5a00}
.ri .rd{font-style:normal;font-size:12px;font-weight:900;color:#c92a2a}
.ri em{font:900 15px "Courier New",monospace;font-style:normal;color:#c92a2a}
.ri.holo{border-top-color:#74c0fc}.ri.sec{border-top-color:#fcc419}
.bxs{position:absolute;left:50%;transform:translateX(-50%);bottom:calc(max(16px,env(safe-area-inset-bottom)) + 70px);width:min(400px,calc(100vw - 28px));max-height:48vh;overflow:hidden;box-sizing:border-box;background:var(--paper);color:var(--ink);border-radius:6px;padding:10px 14px 12px;box-shadow:0 10px 30px rgba(0,0,0,.5);pointer-events:none;animation:bxIn .3s ease-out}
@keyframes bxIn{from{transform:translate(-50%,24px);opacity:0}}
.bxs.jp{box-shadow:0 0 0 3px #fcc419,0 10px 30px rgba(0,0,0,.5)}
.bxH{display:flex;justify-content:space-between;align-items:baseline;border-bottom:2px solid var(--ink);padding-bottom:5px;margin-bottom:3px}
.bxH b{font-size:16px;font-weight:900}.bxH small{font-size:12px;font-weight:800;color:#6b7383}
.bxJ{background:#fff3bf;color:#8a5a00;font-weight:900;font-size:13px;border-radius:6px;padding:5px 8px;margin:4px 0}
.bxr{display:flex;align-items:center;gap:8px;padding:4px;border-bottom:1px dashed #cfd4dc;transition:opacity .15s,transform .15s}
.bxr i{font-style:normal;font-weight:900;font-size:12px;color:#8a93a3;width:14px;flex:none}
.bxr span{flex:1;min-width:0;font-weight:800;font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.bxr small{margin-left:6px;font-size:11px;font-weight:900;color:#8a93a3}
.bxr small.rR{color:#1c7ed6}.bxr small.rS{color:#b07800}.bxr.bad small{color:#c92a2a}
.bxr b{font:900 15px "Courier New",monospace;flex:none}
.bxr.best{background:linear-gradient(90deg,#fff3bf,rgba(255,243,191,0));border-radius:4px}
.bxr.best b{color:#b07800}
.bxT{display:flex;justify-content:space-between;align-items:baseline;margin-top:6px;padding-top:6px;border-top:2px solid var(--ink);transition:opacity .15s,transform .15s}
.bxT span{font-weight:900;font-size:14px}
.bxT b{font:900 28px "Courier New",monospace;color:#c92a2a}
.bxs .stamp{top:auto;bottom:52px;right:16px;background:transparent}
@media (orientation:landscape) and (max-height:560px){
  #rvInfo{left:auto;right:max(14px,env(safe-area-inset-right));top:50%;bottom:auto;transform:translateY(-50%);width:min(260px,34vw)}
  .bxs{left:auto;right:max(12px,env(safe-area-inset-right));top:50%;bottom:auto;transform:translateY(-50%);width:min(330px,44vw);max-height:calc(100vh - 110px);animation-name:bxInS}
}
@keyframes bxInS{from{transform:translate(20px,-50%);opacity:0}}
@media (max-height:480px){.tKeys .btn{min-height:38px;font-size:16px}.drw .mn.btn{height:40px}.drw .mn.btn.cn{width:38px;height:38px}#desk .tot b{font-size:26px}}
.rpt{background:#fff;border:1px solid #dde1e7;border-radius:10px;padding:10px 14px 4px;margin-bottom:12px}
.rptH{display:flex;justify-content:space-between;align-items:baseline;border-bottom:2px solid var(--ink);padding-bottom:6px}
.rptH b{font-size:15px;font-weight:900}.rptH small{font-size:12px;font-weight:800;color:#7a8394}
.tl{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:7px 0;border-bottom:1px dashed #dde1e7;transition:opacity .18s,transform .18s}
.tl:last-child{border-bottom:0}
.tl span{font-weight:800;font-size:15px}
.tl span small{display:block;font-size:12px;font-weight:700;color:#7a8394;margin-top:1px}
.tl b{font:900 19px "Courier New",monospace;white-space:nowrap}
.tl.bad b{color:var(--red)}
.tl.big{border-top:2px solid var(--ink);margin-top:2px;padding-top:9px}
.tl.big b{font-size:26px;color:#2f9e44}
.tl.big.neg b{color:var(--red)}
.tl.wait,.bxr.wait,.bxT.wait{opacity:0;transform:translateY(6px)}
.stamp{position:absolute;right:14px;top:10px;font:900 18px var(--f);letter-spacing:2px;color:#c92a2a;border:3px solid #c92a2a;border-radius:10px;padding:4px 10px;background:rgba(255,253,246,.94);transform:rotate(-10deg) scale(1.8);opacity:0;pointer-events:none;transition:transform .16s cubic-bezier(.3,1.6,.5,1),opacity .1s}
.stamp.on{opacity:1;transform:rotate(-10deg) scale(1)}
.boss.stamped{position:relative;padding-right:96px}
.boss .stamp{top:50%;margin-top:-21px;color:#1c5fd6;border-color:#1c5fd6}
.boss .stamp.red{color:#c92a2a;border-color:#c92a2a}
`;
  document.head.appendChild(s);
}
