// 화면 위 글자와 창: HUD, 자막, 말풍선, 폰, 사내 PC, 커피 판(옛 안내 데스크 창), 선택지, 첫 화면, 하루 정산
import { G, N, R, W, U, PRODUCTS, GOODS, DAYS, DAYS1, RANKS, CFG, bus, OPT, setOpt, callAs } from './core.js';
import { productFrontCanvas, itemCanvas, RAR_NAME, ITEM_KIND, DEFECT_NAME, MON_NAMES, RAR_RANK, bookCount, monThumb, itemThumb, dupKeys, stashValue, stashValueY, diffText } from './goods.js';
import { sfx, isMuted } from './audio.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const UIS = { phone: false, pc: false, desk: false, choice: false, reveal: false, title: true, result: false, pause: false, excel: false, stream: false, arm: false, tab: 'talk', app: 'mall' };
const iconCache = {};
function icon(pid) { if (iconCache[pid]) return iconCache[pid]; try { iconCache[pid] = productFrontCanvas(pid).toDataURL('image/png'); } catch (e) { iconCache[pid] = ''; } return iconCache[pid]; }
export function itemIcon(it) { try { return itemCanvas(it).toDataURL('image/png'); } catch (e) { return ''; } }

// R(v6): 날짜 칸 옆 직급 표와 이번 주 테마. 폰은 한 줄 안에서 테마부터 잘림
function hudCss() {
  if ($('oiHud')) return;
  const s = document.createElement('style'); s.id = 'oiHud';
  s.textContent = `
#hClock{white-space:nowrap;max-width:100%}
#hClock>*{flex:none}
#hRank{font-style:normal;font-size:11px;font-weight:900;color:#1d2433;background:var(--yel);border-radius:6px;padding:1px 5px;align-self:center;line-height:1.35}
#hTheme{font-style:normal;font-size:12px;font-weight:800;color:#bfe3ff;flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;max-width:12em}
body.touch #hClock{gap:6px;padding:5px 10px;font-size:15px;max-width:calc(100% - 132px);overflow:hidden}
body.touch #hClock b{font-size:13px}
body.touch #hMoney{font-size:12px;padding-left:6px}
body.touch #hTheme{font-size:11px;max-width:5em}
`;
  document.head.appendChild(s);
}
export function initUI() {
  hudCss();
  const root = $('ui');
  root.innerHTML = `
<div id="hud"><div id="hClock"><b id="hDay"></b><i id="hRank"></i><em id="hTheme"></em><span id="hTime"></span><span id="hMoney"></span></div><div id="hTasks"></div><div id="hCctv">CCTV 녹화 중</div><div id="hHeld"></div></div>
<div id="cross"><i></i></div><div id="prompt"></div><div id="power"><b></b><i><u></u></i></div>
<div id="bubbles"></div><div id="subs"></div><div id="toasts"></div>
<div id="banner"><div class="b1"></div><div class="b2"></div></div>
<div id="phone" class="ov"><div class="ph"><div class="phTop"><span id="phTime"></span><span>인턴폰</span><button class="x" data-act="phoneClose">닫기</button></div><div id="phBody"></div>
<div class="phTabs"><button data-tab="talk">톡<i id="phBadge"></i></button><button data-tab="todo">할 일</button><button data-tab="wallet">지갑</button><button data-tab="book">대장</button><button data-tab="market">장터</button></div></div></div>
<div id="pc" class="ov"><div class="win"><div class="winTop"><b>사내 PC</b><span id="pcTabs"></span><button class="x" data-act="pcClose">닫기</button></div><div id="pcBody"></div></div></div>
<div id="desk" class="ov"><div class="dk"><div class="dkTop"><b id="dkTitle">커피 바</b><button class="x" data-act="deskClose">나가기</button></div><div id="dkBody"></div></div></div>
<div id="choice" class="ov"><div class="card mid"><div class="cTitle"></div><div class="cText"></div><div class="cOpts"></div></div></div>
<div id="reveal" class="ov"><div id="rvTop"></div><div id="rvInfo"></div><div id="rvBtns"></div></div>
<div id="stream" class="ov"><div class="live"><b>LIVE</b> <span id="stViewers">0</span>명 시청 중</div><div id="stChat"></div></div>
<div id="title" class="ov show"><div class="tcard"><div class="tLogo">오피스 인턴 2</div><div class="tSub">방송인 출신 사장님 회사 막내가 되어 탕비실 채우고 커피 타며 버텨 봐요</div><div class="tVer">사무실판</div><div class="tNew">이번엔 계산대 없이 사무실이에요. 탕비실 채우고 커피 타다 보면 상사들이 이상한 걸 시켜요</div><div id="tLoad"><i></i></div><div id="tBtns"></div><div class="tHelp" id="tHelp"></div></div></div>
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
let dayLast = '';
// R(v6): 날짜 칸. 2주차부터 '2주차 화요일', 사원이나 팀장이면 작은 표, 이번 주 테마(G.theme.label)가 있으면 짧게
// 폰은 한 줄을 넘지 않게 줄여 씀 ('2주 화', 돈은 만 원 단위, 테마는 잘림)
function hudDay() {
  const n = G.week_n || 1, mob = R.mobile;
  const day = n > 1 ? (mob ? `${n}주 ${DAYS1[G.day] || ''}` : `${n}주차 ${DAYS[G.day] || ''}`) : (DAYS[G.day] || '');
  const rk = G.rank === 'lead' ? '팀장' : G.rank === 'staff' ? (n <= 1 ? '수습' : '사원') : '';
  let th = G.theme && typeof G.theme.label === 'string' ? G.theme.label : '';
  if (mob && th) th = th.replace(/\s*주간$/, '');
  const key = day + '|' + rk + '|' + th;
  if (key === dayLast) return;
  dayLast = key;
  $('hDay').textContent = day;
  const r = $('hRank'); r.textContent = rk; r.style.display = rk ? '' : 'none';
  const t = $('hTheme'); t.textContent = th; t.title = th; t.style.display = th ? '' : 'none';
}
const moneyShort = (v) => (R.mobile && v >= 100000 ? (Math.floor(v / 1000) / 10).toFixed(1).replace(/\.0$/, '') + '만원' : U.won(v));
export function hud() {
  if (!G.s) return;
  hudDay();
  $('hTime').textContent = U.hm(G.t);
  // 내 돈: 바뀌면 숫자가 잠깐 튐 (오르면 초록, 내리면 빨강)
  const mv = Math.round(G.money || 0);
  if (mv !== moneyLast) {
    const me = $('hMoney'); me.textContent = moneyShort(mv);
    if (moneyLast !== null) { me.classList.remove('up', 'dn'); void me.offsetWidth; me.classList.add(mv > moneyLast ? 'up' : 'dn'); }
    moneyLast = mv;
  }
  // 기본 일 둘(쌓인 양) + 지금 들어온 특수 일 하나만
  const b = G.base || {};
  // 사무실판: 첫 줄 라운지(L이 G.base.boxes, empty를 채움), 둘째 줄 커피(coffee.js가 G.base.cups, cupsUrg를 채움)
  let h = `<div class="tk base${(b.boxes || 0) >= 4 || (b.empty || 0) >= 5 ? ' urg' : ''}"><i></i>라운지 채우기<em>상자 ${b.boxes || 0} · 빈 칸 ${b.empty || 0}</em></div>`;
  h += `<div class="tk base${b.cupsUrg ? ' urg' : ''}"><i></i>커피 주문<em>주문 ${b.cups || 0}</em></div>`;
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
export function say(name, text, dur) { text = callAs(text); subQ.push({ name, text, dur: dur || Math.max(2.4, text.length * 0.11) }); if (subQ.length === 1) showSub(); }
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
// html(v6 M): 본문을 글 대신 그대로 넣음 (trade.js 거래 창의 그림과 값 표)
export function choice(title, text, opts, html) {
  if (UIS.choice) { choiceQ.push([title, text, opts, html]); return; }
  // 선택지 배열은 상수일 수 있어 바꾼 글은 사본에만 (v6 R 호칭. html은 부르는 쪽이 callAs로 감쌈)
  text = callAs(text); opts = opts.map((o) => Object.assign({}, o, { t: callAs(o.t), sub: o.sub ? callAs(o.sub) : o.sub }));
  choiceOpts = opts;
  const c = $('choice'); c.querySelector('.cTitle').textContent = title || ''; c.querySelector('.cText').innerHTML = html != null ? html : esc(text || '').replace(/\n/g, '<br>');
  c.querySelector('.cOpts').innerHTML = opts.map((o, i) => `<button class="btn ${o.main ? 'main' : ''} ${o.bad ? 'bad' : ''}" data-act="choice" data-v="${i}">${esc(o.t)}${o.sub ? `<small>${esc(o.sub)}</small>` : ''}</button>`).join('');
  c.classList.add('show'); UIS.choice = true;
  bus.emit('modal', true);
}
export function choicePick(i) {
  const o = choiceOpts[i]; $('choice').classList.remove('show'); UIS.choice = false; choiceOpts = [];
  bus.emit('modal', false);
  if (o && o.fn) o.fn();
  if (!UIS.choice && choiceQ.length) { const n = choiceQ.shift(); choice(n[0], n[1], n[2], n[3]); }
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
      + `<div class="td"><b>늘</b><span>라운지 채우기<small>문 앞 상자를 들고 E로 열어요. 라운지 선반, 음료 냉장고, 커피 바 재료 칸을 보며 누르면 하나씩 들어가요. 빈 상자는 종이 분리수거함에</small></span><em>상자 ${b.boxes || 0} · 빈 칸 ${b.empty || 0}</em></div>`
      + `<div class="td"><b>늘</b><span>커피 주문<small>톡이나 말로 주문이 오면 커피 바나 탕비실 머신에서 타서 갖다줘요. 자리에 없으면 책상에 두면 돼요</small></span><em>주문 ${b.cups || 0}</em></div>`
      + (sp ? `<div class="td"><b>지금</b><span>${esc(sp.text)}${sp.hint ? `<small>${esc(sp.hint)}</small>` : ''}</span>${sp.due ? `<em>${U.hm(sp.due)}까지</em>` : ''}</div>` : '<div class="empty">지금 따로 시킨 일은 없어요</div>')
      + `<div class="note">오늘 끝낸 심부름 ${done}개${fail ? `, 놓친 것 ${fail}개` : ''}</div></div>`;
  } else if (UIS.tab === 'wallet') {
    const s = G.s; const bar = (k, n, c) => `<div class="bar"><span>${n}</span><i><u style="width:${U.clamp(s[k] || 0, 0, 100)}%;background:${c}"></u></i></div>`;
    h = `<div class="wal"><div class="money"><small>내 돈</small><b>${U.won(G.money)}</b></div>${EXT.walletCard ? EXT.walletCard() : ''}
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
  const S0 = G.stash || []; const top = EXT.walletTop ? EXT.walletTop() : ''; // v6 M: 사인 기다리는 것
  if (!S0.length) return top || '<div class="empty">아직 깨끗해요</div>';
  const row = (s2) => { const v = stashValue(s2), y = stashValueY(s2), df = s2.mon != null ? diffText(v, y) : ''; return `<div class="st"><span>${esc(s2.name)}${EXT.stashTag ? EXT.stashTag(s2) : ''}${df ? `<em class="${v >= y ? 'up' : 'dn'}">${df}</em>` : ''}</span><b>${U.won(v)}</b>${(EXT.walletSign && EXT.walletSign(s2)) || (EXT.walletRow ? EXT.walletRow(s2) : '')}</div>`; };
  const tot = S0.reduce((a, s2) => a + stashValue(s2), 0);
  return top + S0.slice(-12).reverse().map(row).join('') + (S0.length > 12 ? `<div class="note">그 밖에 ${S0.length - 12}개는 중고장터에 있어요</div>` : '') + `<div class="st sum"><span>오늘 시세로 다 합치면</span><b>${U.won(tot)}</b></div>`;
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
    const tags = (s2.rar ? `<i class="r${s2.rar}">${RAR_NAME[s2.rar]}${s2.defect ? ', 불량' : ''}</i>` : '') + (EXT.stashTag ? EXT.stashTag(s2) : '') + (dup.has(o.i) ? '<i class="dp">중복</i>' : '') + (df ? `<em class="${v >= stashValueY(s2) ? 'up' : 'dn'}">${df}</em>` : '');
    return `<div class="st mk${dup.has(o.i) ? ' dup' : ''}">${img ? `<img src="${img}" alt="">` : ''}<span>${esc(s2.name)}${tags ? `<small>${tags}</small>` : ''}</span>${(EXT.marketBtn && EXT.marketBtn(s2, o.i)) || `<button class="btn sm" data-act="sell" data-v="${o.i}">${U.won(v * 0.8)}에 팔기</button>`}</div>`;
  }).join('');
  return h + '</div>';
}
// ---------- 진수네 굿즈 대장 ----------
const RANK_SHORT = { intern: '인턴', staff: '사원', lead: '팀장' };
const KIND_SHORT = { card: '포카', acryl: '아크릴', badge: '뱃지', keyring: '키링', sticker: '스티커' };
function bookHtml() {
  bookCss();
  const B = G.book || {}; const n = bookCount(), all = MON_NAMES.length;
  let h = `<div class="bkH"><div><b>진수네 굿즈 대장</b><small>괴짜몬 공식 굿즈 관리 ${RANK_SHORT[G.rank] || '인턴'}</small></div><strong>${n}<i>/${all}</i></strong></div><div class="bkBar"><u style="width:${Math.round(n / all * 100)}%"></u></div>`;
  h += '<div class="bkL">';
  for (let i = 0; i < all; i++) {
    const e = B[i]; const has = !!(e && e.n > 0); const ks = (e && e.kinds) || {};
    let best = ''; for (const k in ks) if (!best || RAR_RANK[ks[k]] > RAR_RANK[best]) best = ks[k];
    // 시세: 숫자 대신 작은 색 화살표 (어제보다 8% 넘게 움직였을 때만), 오늘 뜬 괴짜몬엔 한마디
    const mv = (G.monMkt && G.monMkt[i] || 1) - (G.monMktY && G.monMktY[i] || 1);
    const ar = (G.day >= 1 || G.week_n > 1) && Math.abs(mv) >= 0.08 ? `<b class="ar ${mv > 0 ? 'up' : 'dn'}"></b>` : '';
    const hot = (G.day >= 1 || G.week_n > 1) && G.monHot === i ? '<i class="hot">찾는 사람 많아요</i>' : '';
    const chips = (has ? Object.keys(KIND_SHORT).map((k) => `<i class="${ks[k] ? 'on r' + ks[k] : ''}">${KIND_SHORT[k]}</i>`).join('') + (EXT.bookTag ? EXT.bookTag(i, e) : '') : '<i class="q">아직 못 받았어요</i>') + hot;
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
`;
  document.head.appendChild(s);
}
export function badge() { const n = G.unread || 0; const b = $('phBadge'); if (b) { b.textContent = n ? n : ''; b.style.display = n ? 'inline-flex' : 'none'; } const p = $('bPh'); if (p) p.classList.toggle('new', n > 0); }

// ---------- 사내 PC ----------
const APPS = [['mall', '오피스몰'], ['excel', '엑셀'], ['tv', '마사장TV'], ['deco', '내 자리']];
// 다른 모듈이 붙이는 화면: pc[앱 이름]() PC 앱 화면, walletRow(stash 항목) 지갑 줄 끝 단추 (v5 deco.js)
// v6 R(deco.js): walletCard() 지갑 위 내 명함
// v6 M(trade.js): stashTag(항목) 사인, 가품 표시 / walletTop() 사인 기다리는 줄 / walletSign(항목) 사장님 책상 가까이면 walletRow 대신 '사인 받기'
//   marketBtn(항목, 번호) 중고장터 단추 바꾸기('버리기') / bookTag(번호, 대장 칸) 대장 사인 표시
// L(oi2, lounge.js): mallTop(장바구니 합계) 오피스몰 맨 위 이번 주 법카 예산 줄
export const EXT = { pc: {}, walletRow: null, walletCard: null, stashTag: null, walletTop: null, walletSign: null, marketBtn: null, bookTag: null, mallTop: null };
export const MALL = {
  sup: [['a4', 'A4 용지'], ['toner', '토너'], ['pen', '볼펜'], ['postit', '포스트잇']],
  lounge: [['ramen', '컵라면'], ['snack', '과자'], ['choco', '초코바'], ['cola', '제로콜라'], ['energy', '에너지드링크'], ['water', '생수']], // L(oi2)
  bar: [['beans', '원두'], ['milk', '우유'], ['cups', '종이컵'], ['coffee', '커피믹스']],
  goods: [['acryl', '아크릴 스탠드'], ['keyring', '키링'], ['plush', '인형'], ['rbox', '랜덤박스']],
  me: [['mouse', '게이밍 마우스', 89000], ['airpods', '무선 이어폰', 159000], ['chair', '안마 방석', 69000], ['snackbox', '야식 세트', 32000]],
};
export const cart = {};
let mallCat = 'lounge';
export function openPC(app) { if (app) UIS.app = app; UIS.pc = true; $('pc').classList.add('show'); renderPC(); }
export function closePC() { UIS.pc = false; $('pc').classList.remove('show'); bus.emit('pcClosed'); }
export function setMallCat(c) { mallCat = c; renderPC(); }
export function renderPC() {
  if (!UIS.pc) return;
  $('pcTabs').innerHTML = APPS.map((a) => `<button class="${UIS.app === a[0] ? 'on' : ''}" data-app="${a[0]}">${a[1]}</button>`).join('');
  const b = $('pcBody'); let h = '';
  if (UIS.app === 'mall') {
    const cats = [['lounge', '간식 음료'], ['bar', '커피 재료'], ['sup', '사무용품'], ['goods', '굿즈'], ['me', '개인 쇼핑']];
    const list = MALL[mallCat];
    let tot = 0; for (const k in cart) tot += cartPrice(k) * cart[k];
    h = `<div class="mall">${EXT.mallTop ? EXT.mallTop(tot) : ''}<div class="cats">${cats.map((c) => `<button class="${mallCat === c[0] ? 'on' : ''}" data-act="mallCat" data-v="${c[0]}">${c[1]}</button>`).join('')}</div>
    ${mallCat === 'me' ? '<div class="warn">법인카드로 개인 물건을 사면 횡령이에요. 사장님이 카드 내역을 봐요.</div>' : ''}
    <div class="grid">${list.map((it) => { const pid = it[0]; const p = PRODUCTS[pid]; const unit = cartPrice(pid); const per = p ? p.perBox : 1; return `<div class="pi">${p ? `<img src="${icon(pid)}">` : `<div class="noimg">${esc(it[1])}</div>`}<b>${esc(it[1])}</b><small>${p ? `${per}개 한 상자` : '1개'} ${U.won(unit)}</small><div class="qty"><button class="btn sm" data-act="cartDec" data-v="${pid}">-</button><span>${cart[pid] || 0}</span><button class="btn sm" data-act="cartInc" data-v="${pid}">+</button></div></div>`; }).join('')}</div>
    <div class="cartBar"><span>장바구니 ${Object.values(cart).reduce((a, c) => a + c, 0)}상자 <b>${U.won(tot)}</b></span><button class="btn main" data-act="orderGo">법인카드로 주문</button></div>
    <div class="note">주문하면 한 시간쯤 뒤 택배 기사가 회사 문 앞에 두고 가요.</div></div>`;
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

// ---------- 커피 판 (옛 안내 데스크 창을 그대로 씀. 안은 coffee.js가 그림) ----------
export function openCoffee(title) { UIS.desk = true; $('dkTitle').textContent = title || '커피 바'; $('desk').classList.add('show'); }
export function closeCoffee() { UIS.desk = false; $('desk').classList.remove('show'); const b = $('dkBody'); if (b) b.innerHTML = ''; }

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

// ---------- 방송 채팅 ----------
export function streamUI(on) { UIS.stream = !!on; $('stream').classList.toggle('show', !!on); if (on) $('stChat').innerHTML = ''; }
export function streamChat(name, text, cls) {
  const c = $('stChat'); const d = el('div', 'sc ' + (cls || ''), `<b>${esc(name)}</b>${esc(callAs(text))}`); c.appendChild(d);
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
  // R(v6): 부제도 이어 하기 상황에 맞게 (첫 판과 첫 주는 그대로)
  const rk = (cont && mid && mid.g ? mid.g.rank : save && save.rank) || 'intern';
  let sub = '방송인 출신 사장님 회사 막내가 되어 탕비실 채우고 커피 타며 버텨 봐요';
  if (goOn) sub = `${wn}주차를 버텼어요. 다음 주도 출근해 봐요`;
  else if (cont && wn > 1) sub = rk === 'lead' ? `${wn}주차 팀장이에요. 도윤이 데리고 이번 주도 버텨 봐요` : rk === 'staff' ? `${wn}주차 정규직 사원이에요. 이번 주도 버텨 봐요` : `${wn}주차인데 아직 인턴이에요. 이번 주엔 정규직 돼 봐요`;
  else if (cont && rk === 'staff') sub = '수습 사원이 됐어요. 일요일까지 버텨 봐요';
  const ts = document.querySelector('#title .tSub'); if (ts) ts.textContent = sub;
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

export function anyModal() { return UIS.phone || UIS.pc || UIS.desk || UIS.choice || UIS.reveal || UIS.title || UIS.result || UIS.pause || UIS.arm; }
export function blocksLook() { return UIS.pc || UIS.desk || UIS.choice || UIS.reveal || UIS.title || UIS.result || UIS.pause || UIS.arm; }
export function tvProgress(k) { const u = $('tvBar'); if (u) u.style.width = Math.round(k * 100) + '%'; }

// ---------- 검수 화면, 정산 보고서 모양 (index.html은 그대로 두고 여기서 한 번 붙임) ----------
let cssOn = false;
function css() {
  if (cssOn) return; cssOn = true;
  const s = document.createElement('style'); s.id = 'oiDesk';
  s.textContent = `
body.port #desk .dk{height:54vh}
body.rvOn #choice.show{position:absolute;inset:0;z-index:4}
.ri{background:var(--paper);color:var(--ink);border-radius:6px;padding:9px 16px 10px;box-shadow:0 6px 18px rgba(0,0,0,.4);border-top:5px solid #b8c0cc}
.ri b{font-size:17px}
.ri span{display:flex;gap:6px;justify-content:center;color:#4a5363}
.ri .rr{font-style:normal;font-size:12px;font-weight:900;padding:1px 7px;border-radius:5px;background:#e6e9ee;color:#4a5363}
.ri .rr.rR{background:#d6efff;color:#0b5c8a}.ri .rr.rS{background:#fff0c2;color:#8a5a00}
.ri .rd{font-style:normal;font-size:12px;font-weight:900;color:#c92a2a}
.ri em{font:900 15px "Courier New",monospace;font-style:normal;color:#c92a2a}
.ri.holo{border-top-color:#74c0fc}.ri.sec{border-top-color:#fcc419}
@media (orientation:landscape) and (max-height:560px){
  #rvInfo{left:auto;right:max(14px,env(safe-area-inset-right));top:50%;bottom:auto;transform:translateY(-50%);width:min(260px,34vw)}
}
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
.tl.wait{opacity:0;transform:translateY(6px)}
.stamp{position:absolute;right:14px;top:10px;font:900 18px var(--f);letter-spacing:2px;color:#c92a2a;border:3px solid #c92a2a;border-radius:10px;padding:4px 10px;background:rgba(255,253,246,.94);transform:rotate(-10deg) scale(1.8);opacity:0;pointer-events:none;transition:transform .16s cubic-bezier(.3,1.6,.5,1),opacity .1s}
.stamp.on{opacity:1;transform:rotate(-10deg) scale(1)}
.boss.stamped{position:relative;padding-right:96px}
.boss .stamp{top:50%;margin-top:-21px;color:#1c5fd6;border-color:#1c5fd6}
.boss .stamp.red{color:#c92a2a;border-color:#c92a2a}
`;
  document.head.appendChild(s);
}
