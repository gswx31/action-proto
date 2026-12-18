// 사무실 이벤트 (오피스 인턴 2, E): 상사가 시키는 이상한 일과 사무실 사건
// 월 사장님 세탁물, 화 결재 서류 몰래 고치기와 사장님 도장, 수 방송 세팅 돕기, 목 회의 준비(김 대리 낙서),
// 금 김 대리 출근 카드 대신 찍기, 토 박 과장 개인 택배 숨기기와 회식 뒷얘기, 아무 날 커피 장난 복수, 첫날 딴짓 귀띔.
// theme.js가 init, initWorld, onDayStart, update, context를 불러 준다(main.js는 그대로).
// 사건은 디렉터로 하나씩 들이고, 이어 하기로 같은 날이 다시 돌아도 두 번 나지 않게 G.flags.evOnce에 그날(dayKey)을 남긴다.
// 시작과 끝은 bus 'ev.start' { id }, 'ev.end' { id, result }.
import { THREE, R, W, P, G, N, U, CFG, bus } from './core.js';
import * as WO from './world.js';
import * as PE from './people.js';
import * as UI from './ui.js';
import * as ST from './story.js';
import * as DR from './director.js';
import * as CH from './chaos.js';
import { sfx } from './audio.js';

const BOSS = '마 사장';
const H = (h, m) => h * 60 + (m || 0);
const dk = () => ST.dayKey();
const wk = () => G.week_n || 1;
const HK = {}; // theme.js가 넘겨준 main의 손 도구 { setHeld, holdMesh, clearHeld, unlockPointer }
const V3 = THREE.Vector3;
const here = (a) => !!(a && !a.gone && a.root.visible && !a.data.outside && !a.data.away);
const won = U.won;

export function init(h) { Object.assign(HK, h || {}); }

// 그날 한 번만
function once(id) { const f = G.flags.evOnce || (G.flags.evOnce = {}); if (f[id] === dk()) return false; f[id] = dk(); return true; }
function evStart(id) { bus.emit('ev.start', { id }); }
function evEnd(id, result) { bus.emit('ev.end', { id, result }); }
// 시간이 지나 흐지부지된 부탁: 사장님 신뢰는 안 깎고 할 일 목록에서만 뺌
function dropTask(kind) { const t = openTask(kind); if (t) { const i = G.tasks.indexOf(t); if (i >= 0) G.tasks.splice(i, 1); } }
function openTask(kind) { return (G.tasks || []).find((t) => t.kind === kind && !t.done && !t.failed) || null; }
// 할 일 진행을 k까지 올림 (내려가지는 않음)
function bump(kind, k) { const t = openTask(kind); if (!t) return; const to = Math.min(k, t.need); for (let i = t.got; i < to && !t.done; i++) ST.progress(kind); }
const near2 = (x0, z0, x1, z1, r) => (x0 - x1) * (x0 - x1) + (z0 - z1) * (z0 - z1) < r * r;
function tgNear(tg, x, z, r) { return !!(tg && tg.point && tg.dist < CFG.REACH + 0.6 && near2(tg.point.x, tg.point.z, x, z, r)); }

// ---------- 손에 든 것 ----------
// { k: 'evItem', what, mesh }. main은 모르는 물건이라 던지지 못하고, 내려놓으면(b) 사라진다. 사라지면 update가 제자리로 돌려놓음
let HELD = null;
function hold(what, mesh, label, pos) {
  const h = { k: 'evItem', what, mesh };
  HK.holdMesh(mesh, pos || 'copies'); HK.setHeld(h); UI.setHeld(label);
  HELD = h; sfx.pick();
  return h;
}
function release() {
  const h = HELD; HELD = null;
  if (h && h.mesh && h.mesh.parent) h.mesh.parent.remove(h.mesh);
  if (P.held === h) HK.clearHeld();
}
const holding = (what) => !!(HELD && P.held === HELD && HELD.what === what);
function paperMesh() { const g = new THREE.Group(); WO.prop('paperL', { h: 0.12, col: false, parent: g }); return g; }

// ---------- 캔버스 종이 면 ----------
const FONT = '"Pretendard","Apple SD Gothic Neo","Malgun Gothic",sans-serif';
function face(w, h, px) {
  const c = document.createElement('canvas'); c.width = Math.round(w * (px || 512)); c.height = Math.round(h * (px || 512));
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, transparent: true }));
  m.userData.cv = c; m.userData.tex = tex;
  return m;
}
function paint(m, fn) { const c = m.userData.cv, g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); fn(g, c.width, c.height); m.userData.tex.needsUpdate = true; }
function addHit(obj, ia, pad) { obj.updateMatrixWorld(true); return WO.hitBox(new THREE.Box3().setFromObject(obj), ia, pad || 0.04); }
function dropHit(hb) { if (!hb) return; R.scene.remove(hb); const i = W.ia.indexOf(hb); if (i >= 0) W.ia.splice(i, 1); }

// ---------- CSS (PC 결재 서류 앱) ----------
if (typeof document !== 'undefined') {
  const css = document.createElement('style');
  css.textContent = '.evDoc{display:flex;flex-wrap:wrap;gap:12px;align-items:flex-start}'
    + '.evPaper{flex:1 1 300px;background:#fffdf7;border:1px solid #e4dccb;border-radius:6px;padding:14px;color:#222;box-shadow:0 2px 0 #eee6d4}'
    + '.evHd{display:flex;justify-content:space-between;align-items:flex-start;gap:8px;margin-bottom:10px}.evHd b{font:900 19px var(--f);letter-spacing:2px}'
    + '.evSign{border-collapse:collapse;font:700 11px var(--f)}.evSign th,.evSign td{border:1px solid #bbb;width:40px;text-align:center;padding:2px}.evSign td{height:34px;position:relative}'
    + '.evSeal{position:absolute;inset:3px;border:2px solid #d6336c;border-radius:50%;color:#d6336c;font:900 9px var(--f);display:flex;align-items:center;justify-content:center;transform:rotate(-12deg)}'
    + '.evRow{display:flex;justify-content:space-between;width:100%;border:0;border-bottom:1px dashed #ddd;background:none;padding:10px 4px;font:700 14px var(--f);color:#222;cursor:pointer;text-align:left}'
    + '.evRow:active{background:#fff3bf}.evRow s{color:#999;margin-right:6px}.evRow.fix b{color:#d6336c}.evRow.bad{animation:evShake .3s}'
    + '@keyframes evShake{25%{transform:translateX(-4px)}75%{transform:translateX(4px)}}'
    + '.evSum{display:flex;justify-content:space-between;padding:10px 4px 0;font:900 15px var(--f)}'
    + '.evRcpt{flex:0 1 190px;background:#f8f9fa;border-radius:6px;padding:10px;font:600 12.5px var(--f);color:#555}.evRcpt p{display:flex;justify-content:space-between;margin:6px 0;border-bottom:1px dotted #ccc}'
    + '.evPad{display:flex;gap:6px;padding:6px 4px 10px;border-bottom:1px dashed #ddd}'
    + '.evBar{flex:1 1 100%;display:flex;gap:8px;justify-content:flex-end}';
  document.head.appendChild(css);
}

// =========================================================
// 1. 결재 서류 몰래 고치기와 사장님 도장 (화)
// =========================================================
// 사장님 책상 위 결재판. 서류를 빼서 내 컴퓨터로 고치고 복사기로 다시 뽑아 꽂는다. 사장님 눈을 피하면(밖에 있거나 디카페인에 졸 때) 서랍 도장까지 찍을 수 있다
const DOC_LIST = ['지출 결의서 (회식비)', '비품 구매 요청서', '출장비 정산서', '방송 장비 렌탈 계약서', '휴가 신청서 (김 대리)'];
const DOC_ROWS = {
  '지출 결의서 (회식비)': [['회식비 (삼겹살)', 380000], ['2차 노래방', 120000], ['택시비', 24000], ['음료', 12000]],
  '출장비 정산서': [['KTX 왕복', 119600], ['숙박비', 89000], ['식대', 36000], ['주차비', 15000]],
};
const BOARD = { x: -6.3, y: 0.79, z: 12.15 };
const DOC = { board: null, face: null, hit: null, st: null, rows: null };
function docState() { const f = G.flags.evDoc; return f && f.d === dk() ? f : null; }
function drawBoard() {
  if (!DOC.face) return;
  const f = docState();
  paint(DOC.face, (g, w, h) => {
    g.fillStyle = '#fbf8f0'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#5c4630'; g.fillRect(0, 0, w, h * 0.12);
    g.fillStyle = '#fff'; g.font = '900 ' + Math.round(h * 0.08) + 'px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('결 재', w / 2, h * 0.06);
    g.fillStyle = '#333'; g.font = '700 ' + Math.round(h * 0.055) + 'px ' + FONT; g.textAlign = 'left';
    for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? '#e9ecef' : '#dee2e6'; g.fillRect(w * 0.06, h * (0.2 + i * 0.07), w * 0.88, h * 0.055); }
    // 결재 칸
    const bx = w * 0.52, by = h * 0.62, cw = w * 0.14, ch = h * 0.24;
    g.strokeStyle = '#666'; g.lineWidth = 2;
    ['담당', '과장', '사장'].forEach((s, i) => { g.strokeRect(bx + i * cw, by, cw, ch); g.fillStyle = '#333'; g.textAlign = 'center'; g.fillText(s, bx + i * cw + cw / 2, by + ch * 0.18); });
    if (f && f.stamped) { g.strokeStyle = '#d6336c'; g.lineWidth = 5; g.beginPath(); g.arc(bx + 2.5 * cw, by + ch * 0.62, cw * 0.36, 0, Math.PI * 2); g.stroke(); g.fillStyle = '#d6336c'; g.font = '900 ' + Math.round(cw * 0.22) + 'px ' + FONT; g.fillText('마진수', bx + 2.5 * cw, by + ch * 0.62); }
  });
}
function initDoc() {
  const g = new THREE.Group(); g.position.set(BOARD.x, BOARD.y, BOARD.z); g.rotation.y = 0.15;
  const p = WO.prop('paperS', { w: 0.3, col: false, parent: g });
  const top = p && p.userData.size ? p.userData.size.y : 0.01;
  const fc = face(0.27, 0.36, 700); fc.rotation.x = -Math.PI / 2; fc.position.y = top + 0.004; g.add(fc);
  R.scene.add(g);
  DOC.board = g; DOC.face = fc;
  DOC.hit = addHit(g, { t: 'evBoard' }, 0.06);
  drawBoard();
}
function docVariant() { const w = wk(); return w === 1 ? 'typo' : w === 2 ? 'pad' : U.pick(['typo', 'pad']); }
function docStart() {
  if (G.phase !== 'work' || !once('doc')) return false;
  const v = docVariant();
  const target = v === 'pad' ? DOC_LIST[0] : U.pick([DOC_LIST[0], DOC_LIST[2]]);
  const f = G.flags.evDoc = { d: dk(), v, target, step: 'take', fixed: false, padded: false, stamped: false, caught: false, back: false, bad: U.ri(0, 3) };
  evStart('doc');
  const nm = target.replace(/ \(.*\)/, '');
  const text = v === 'pad'
    ? `인턴. 사장님 책상 결재판에 ${nm} 올려 두었는데, 회식비를 45만 원으로 올려 주십시오. 지난번 제 돈 나간 걸 메꾸는 겁니다. 이건 우리끼리만 압니다`
    : `인턴. 아까 사장님 책상 결재판에 올린 ${nm}에 금액 하나를 잘못 적었습니다. 0이 하나 빠졌습니다. 사장님이 보시기 전에 빼서 고쳐 주십시오. 조용히 부탁합니다`;
  ST.msg('박 과장', text);
  setTimeout(() => { if (docState() && !docState().back) ST.msg('박 과장', '사장님 서랍에 도장도 있습니다. 찍어 두시면 사장님이 그냥 넘기십니다. 물론 들키면 저는 모르는 일입니다'); }, 9000);
  drawBoard();
  return ST.addTask('evDoc', '박 과장 결재 서류 몰래 고치기', { who: 'park', due: G.t + 95, trust: 0, team: 4, hint: '사장님 책상 결재판에서 서류를 빼서 내 컴퓨터로 고치고, 복사기로 다시 뽑아 꽂아요', failMsg: '서류는 그냥 두십시오. 제가 사장님께 말씀드리겠습니다' });
}
// 몰래 한 짓: 사장님이 보면 바로 걸리고, CCTV면 조금 뒤 톡, 녹화면 기록만
function docSneak(what) {
  const w = ST.watched();
  if (w === 'boss') {
    const b = N.byId.boss; if (b) { b.face(P.x, P.z); b.gesture('HitRecieve'); b.say(what === 'stamp' ? '야!! 그거 내 도장이다. 내려놔!' : '내 결재판에서 뭐 하냐?', 3, true); }
    UI.say(BOSS, what === 'stamp' ? '야!! 그거 내 도장이다. 내려놔!' : '내 결재판에서 뭐 하냐?', 3);
    ST.stat('trust', what === 'stamp' ? -12 : -6, '사장님한테 걸림'); ST.stat('sus', what === 'stamp' ? 22 : 12);
    return 'boss';
  }
  if (w === 'cctv') {
    setTimeout(() => ST.msg(BOSS, what === 'stamp' ? '방금 내 서랍 열었냐? 카메라에 다 나온다' : '내 책상에서 뭐 찾냐? 카메라에 다 나온다'), 1500);
    ST.stat('sus', what === 'stamp' ? 14 : 8);
    return 'cctv';
  }
  if (w === 'rec') G.rec.push({ kind: 'doc', day: G.day, desc: what === 'stamp' ? '사장님 도장' : '사장님 결재판' });
  return null;
}
function docTake() {
  const f = docState(); if (!f || f.step !== 'take' || P.held) return;
  sfx.pick();
  UI.choice('사장님 결재판', '서류가 다섯 장 꽂혀 있어요.', U.shuffle(DOC_LIST.slice()).map((t) => ({ t, fn: () => {
    if (t !== f.target) { UI.say('나', U.pick(['이건 아닌데', '이거 말고...', '휴가 신청서는 왜 여기 있지']), 1.6); return; }
    if (docSneak('take') === 'boss') { f.caught = true; return; }
    f.step = 'edit';
    hold('doc', paperMesh(), f.target);
    drawBoard();
  } })));
}
function docRows() {
  const f = docState(); if (!f) return [];
  if (!DOC.rows || DOC.rows.t !== f.target + f.v) {
    const src = DOC_ROWS[f.target] || DOC_ROWS[DOC_LIST[0]];
    DOC.rows = src.map((r, i) => ({ name: r[0], v: r[1], shown: f.v === 'typo' && i === f.bad ? r[1] / 10 : r[1], fixed: false, nope: false }));
    DOC.rows.t = f.target + f.v;
  }
  return DOC.rows;
}
// 내 컴퓨터 결재 서류 앱
UI.EXT.pc.evdoc = () => {
  const f = docState(); if (!f) return '<div class="empty">고칠 서류가 없어요</div>';
  const rows = docRows();
  const sum = rows.reduce((a, r) => a + (r.fixed ? (f.padded && r === rows[0] ? 450000 : r.v) : r.shown), 0);
  const seal = f.stamped ? '<i class="evSeal">마진수</i>' : '';
  let body = '';
  if (f.v === 'pad') {
    body = rows.map((r, i) => `<div class="evRow${i === 0 && f.padded ? ' fix' : ''}"><span>${r.name}</span><b>${i === 0 && f.padded ? `<s>${won(r.v)}</s> ${won(450000)}` : won(r.v)}</b></div>${i === 0 && !f.fixed ? '<div class="evPad"><button class="btn bad sm" data-act="evPad">45만 원으로 고치기</button><button class="btn sm" data-act="evKeep">그대로 두기</button></div>' : ''}`).join('');
  } else {
    body = rows.map((r, i) => `<button class="evRow${r.fixed ? ' fix' : ''}${r.nope ? ' bad' : ''}" data-act="evFix" data-v="${i}"><span>${r.name}</span><b>${r.fixed ? `<s>${won(r.shown)}</s> ${won(r.v)}` : won(r.shown)}</b></button>`).join('');
  }
  const total = f.v === 'pad' ? rows.reduce((a, r, i) => a + (i === 0 && f.padded ? 450000 : r.v), 0) : sum;
  const ready = f.fixed;
  return `<div class="evDoc"><div class="evPaper"><div class="evHd"><b>${f.target.replace(/ \(.*\)/, '')}</b><table class="evSign"><tr><th>담당</th><th>과장</th><th>사장</th></tr><tr><td>인턴</td><td>박</td><td>${seal}</td></tr></table></div>${body}<div class="evSum"><span>합계</span><b>${won(total)}</b></div></div>`
    + `<div class="evRcpt"><small>붙어 있는 영수증</small>${rows.map((r) => `<p><span>${r.name}</span><b>${won(r.v)}</b></p>`).join('')}</div>`
    + `<div class="evBar">${ready ? `<button class="btn main" data-act="evPrint">${f.padded || f.v === 'typo' ? '복사기로 다시 뽑기' : '서류 덮기'}</button>` : ''}</div></div>`;
};
bus.on('ui', (a, v) => {
  const f = docState(); if (!f || f.step !== 'edit') return;
  if (a === 'evFix' && f.v === 'typo') {
    const rows = docRows(), r = rows[+v]; if (!r || r.fixed) return;
    if (+v === f.bad) { r.fixed = true; f.fixed = true; sfx.typing ? sfx.typing() : sfx.key(); UI.toast('0 하나 붙였어요', 'good'); }
    else { r.nope = true; sfx.bad(); setTimeout(() => { r.nope = false; }, 400); UI.toast('영수증이랑 같아요'); }
    UI.renderPC();
  } else if (a === 'evPad' && f.v === 'pad') {
    f.padded = true; f.fixed = true; sfx.typing ? sfx.typing() : sfx.key(); UI.renderPC();
  } else if (a === 'evKeep' && f.v === 'pad') {
    f.fixed = true; f.padded = false; UI.renderPC();
  } else if (a === 'evPrint' && f.fixed) {
    UI.closePC();
    if (f.v === 'pad' && !f.padded) { f.step = 'back'; ST.msg('박 과장', '...알겠습니다. 없던 일로 하겠습니다. 서류는 제자리에 꽂아 주십시오'); ST.stat('team', -2, '박 과장 부탁 거절'); return; }
    f.step = 'print'; sfx.copier(); UI.toast('복사기로 보냈어요');
  }
});
function docPrintTake() {
  const f = docState(); if (!f || f.step !== 'print' || !holding('doc')) return;
  if (G.copier && G.copier.paper <= 0) { UI.toast('복사기에 종이가 없어요', 'bad'); sfx.bad(); return; }
  if (G.copier) G.copier.paper -= 1;
  release();
  f.step = 'put'; sfx.copier();
  hold('doc', paperMesh(), '고친 ' + f.target.replace(/ \(.*\)/, ''));
  UI.toast('헌 서류는 파쇄함에 넣었어요');
}
function docStamp() {
  const f = docState(); if (!f || f.step !== 'put' || f.stamped) return;
  sfx.drawerOpen();
  setTimeout(() => {
    if (docSneak('stamp') === 'boss') { f.caught = true; return; }
    f.stamped = true; sfx.stamp(); drawBoard();
    UI.say('나', U.pick(['쾅. 손이 떨린다', '마진수. 반듯하게 찍혔다', '도장 냄새가 난다']), 1.8);
  }, 500);
}
function docPut() {
  const f = docState(); if (!f || (f.step !== 'put' && f.step !== 'back') || !holding('doc')) return;
  release(); sfx.place();
  const ok = f.step === 'put';
  f.step = 'done'; f.back = true;
  drawBoard();
  if (ok) { if (f.padded) G.flags.evPad = wk(); bump('evDoc', 1); }
  else { const t = openTask('evDoc'); if (t) { t.team = 0; bump('evDoc', 1); } }
  evEnd('doc', f.padded ? 'padded' : ok ? 'fixed' : 'kept');
}
// 다음 날 아침 결과
function docNext() {
  const f = G.flags.evDoc; if (!f || f.d !== dk() - 1 || f.told) return false;
  f.told = true;
  if (!f.back) { ST.msg(BOSS, '내 결재판에서 ' + f.target.replace(/ \(.*\)/, '') + '가 없어졌다. 누가 가져갔냐'); ST.stat('trust', -3); ST.stat('team', -2); return 'quick'; }
  if (f.v === 'pad' && f.padded) {
    if (f.stamped || Math.random() < 0.4) { ST.msg('박 과장', '어제 일 고맙습니다. 사장님은 그냥 넘기셨습니다. 이건 우리끼리 비밀입니다'); ST.stat('team', 3); return 'quick'; }
    ST.msg(BOSS, '어제 회식비 결의서 왜 이렇게 많이 나왔냐? 박 과장이 소고기 먹였냐?', ['과장님이 쓰신 대로예요', '제가 잘못 친 것 같아요'], (i) => {
      if (i === 0) { ST.stat('team', -5, '박 과장을 팖'); setTimeout(() => ST.msg('박 과장', '...인턴. 다음부터 부탁 안 하겠습니다'), 9000); }
      else { ST.stat('trust', -3); ST.stat('mistakes', 1, '결의서'); ST.stat('team', 4, '박 과장을 감쌈'); setTimeout(() => ST.msg('박 과장', '어제 일은 잊지 않겠습니다'), 9000); }
    });
    return 'quick';
  }
  if (f.v === 'pad') { ST.msg('박 과장', '어제 일은 없던 걸로 하겠습니다. 제가 잠깐 이상했습니다'); return 'quick'; }
  if (f.stamped) ST.msg(BOSS, '어제 서류 내가 도장 찍었나? 기억이 안 난다. 요즘 내가 정신이 없다');
  else ST.msg('박 과장', '어제 일 고맙습니다. 사장님이 아무것도 모르고 결재하셨습니다');
  ST.stat('team', 2);
  return 'quick';
}

// =========================================================
// 2. 회의 준비 (목): 생수 네 병, TV, 화이트보드의 김 대리 낙서
// =========================================================
const WB = { face: null, hit: null, erased: false };
function findProp(x, z, r, hMin, hMax) {
  for (const c of R.scene.children) {
    const s = c.userData && c.userData.size, wb = c.userData && c.userData.wb; if (!s || !wb) continue;
    const cx = (wb.min.x + wb.max.x) / 2, cz = (wb.min.z + wb.max.z) / 2;
    if (near2(cx, cz, x, z, r) && s.y >= hMin && s.y <= hMax) return c;
  }
  return null;
}
function initBoard() {
  const g = findProp(4.86, 12.2, 0.5, 0.9, 1.8); if (!g) return;
  const wb = g.userData.wb, sx = wb.max.x - wb.min.x, sz = wb.max.z - wb.min.z;
  const thinX = sx < sz, cx = (wb.min.x + wb.max.x) / 2, cz = (wb.min.z + wb.max.z) / 2, cy = (wb.min.y + wb.max.y) / 2 + 0.12;
  const wide = (thinX ? sz : sx) * 0.82;
  const m = face(wide, 0.62, 520);
  if (thinX) { const side = 3.0 < cx ? -1 : 1; m.position.set(cx + side * (sx / 2 + 0.012), cy, cz); m.rotation.y = side < 0 ? -Math.PI / 2 : Math.PI / 2; }
  else { const side = 12.2 < cz ? -1 : 1; m.position.set(cx, cy, cz + side * (sz / 2 + 0.012)); m.rotation.y = side < 0 ? Math.PI : 0; }
  R.scene.add(m); WB.face = m;
  WB.hit = addHit(m, { t: 'evWB' }, 0.05);
  drawWB(false);
}
function drawWB(doodle) {
  if (!WB.face) return;
  paint(WB.face, (g, w, h) => {
    if (!doodle) return;
    g.lineCap = 'round'; g.lineJoin = 'round';
    // 사장님 얼굴 낙서 (반짝이 정장, 큰 입)
    const x = w * 0.3, y = h * 0.48, r = h * 0.26;
    g.strokeStyle = '#1c7ed6'; g.lineWidth = 6; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(x - r * 0.35, y - r * 0.15, r * 0.12, 0, Math.PI * 2); g.arc(x + r * 0.35, y - r * 0.15, r * 0.12, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.ellipse(x, y + r * 0.4, r * 0.4, r * 0.22, 0, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = '#f08c00'; g.lineWidth = 5; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(x - r * 0.9 + i * r * 0.45, y + r * 1.05); g.lineTo(x - r * 0.7 + i * r * 0.45, y + r * 1.4); g.stroke(); }
    g.fillStyle = '#e03131'; g.font = '900 ' + Math.round(h * 0.13) + 'px ' + FONT; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillText('자 여러분~!', x + r * 1.25, y - r * 0.6);
    g.fillStyle = '#1c7ed6'; g.font = '800 ' + Math.round(h * 0.09) + 'px ' + FONT;
    g.fillText('콜 수 1등 마사장', x + r * 1.25, y + r * 0.15);
    g.fillStyle = '#495057'; g.font = '700 ' + Math.round(h * 0.07) + 'px ' + FONT;
    g.fillText('그림: 김 대리', x + r * 1.25, y + r * 0.8);
  });
}
function meetParts() {
  let w = 0; for (const s of W.slots) if (s.zone === 'meet') w += s.n;
  return (w >= 4 ? 1 : 0) + (G.flags.tvOn ? 1 : 0) + (WB.face && WB.erased ? 1 : 0);
}
function meetStart() {
  if (G.phase !== 'work' || !once('meet')) return false;
  evStart('meet');
  const wbOn = !!WB.face;
  ST.msg('박 과장', wbOn ? '인턴. 11시에 거래처 오 부장님 오십니다. 10시 50분까지 회의실에 생수 네 병, TV 켜기, 그리고 화이트보드 좀 지워 주십시오. 누가 또 낙서를 해 놨습니다' : '인턴. 11시에 거래처 오 부장님 오십니다. 10시 50분까지 회의실에 생수 네 병 깔고 TV 켜 주십시오');
  return ST.addTask('evMeet', wbOn ? '회의 준비: 생수 4병, TV, 화이트보드' : '회의 준비: 생수 4병, TV', { who: 'park', need: wbOn ? 3 : 2, due: H(10, 52), trust: 5, hint: '생수는 탕비실이나 생수 상자에서 들고 와 회의 테이블 자리에 놓아요', failMsg: '회의실 준비가 덜 됐습니다. 오 부장님 앞에서 제가 민망했습니다' });
}
function wbErase() {
  if (!WB.face || WB.erased) return;
  P.busy = 1.4; P.busyLabel = '쓱싹쓱싹...';
  sfx.mop ? sfx.mop() : sfx.woosh();
  setTimeout(() => {
    WB.erased = true; drawWB(false);
    UI.say('나', U.pick(['김 대리님 그림 실력 아깝다', '사장님 얼굴이 사라졌다']), 1.8);
    setTimeout(() => ST.roomLines([['kim', '회의실 내 걸작 누가 지웠냐 ㅠㅠ'], ['chaerin', '그거 걸작 아니었어요'], ['park', '지운 사람 잘했습니다']]), 9000);
  }, 1400);
}
// 오 부장이 회의실에 앉았을 때 (story.js clientTalk가 보냄)
bus.on('ev.clientSat', () => {
  if (!WB.face || WB.erased || G.day !== 3) return;
  const a = N.byId.client, b = N.byId.boss;
  setTimeout(() => { if (a && !a.gone) a.say('저 그림은 마 대표님이에요? 많이 닮았네', 3); }, 2600);
  setTimeout(() => { if (b && !b.gone) b.say('...김 대리!!!', 2.6, true); ST.stat('trust', -3, '회의실 낙서'); }, 5600);
  setTimeout(() => { ST.roomLines([['kim', '오 부장님이 내 그림 칭찬함 ㅋㅋㅋ'], ['park', '사장님은 칭찬 안 하셨습니다'], ['chaerin', '인턴님 그거 왜 안 지웠어요 ㅋㅋ']]); ST.stat('team', 1); }, 12000);
});

// =========================================================
// 3. 상사 심부름
// =========================================================
// 3-1 월: 세탁소 아저씨가 가져온 사장님 양복을 받아 사장님 의자에 걸기
const LAUNDRY = { a: null, hang: null };
function laundryMesh(h) { const g = new THREE.Group(); WO.prop('trashBag', { h: h || 0.55, col: false, tint: { '*': '#dfe9f5' }, parent: g }); return g; }
function laundryStart() {
  if (G.phase !== 'work' || !once('laundry')) return false;
  evStart('laundry');
  G.flags.evErr = { d: dk(), k: 'laundry', st: 'wait' };
  ST.msg(BOSS, '세탁소 아저씨가 내 양복 갖고 온다. 받아서 내 의자에 걸어 놔. 구기지 말고. 그거 방송용이다');
  const a = PE.spawnVisitor('laundry', 'worker', '세탁소 아저씨', { Worker_Yellow: '#e9ecef', Worker_Vest: '#4dabf7', Brown: '#5c4630' });
  LAUNDRY.a = a; a.data.script = true;
  try { CH.attach(a, 'WristR', laundryMesh(0.55), [0, -0.3, 0.08]); } catch (e) { /* 모델이 없으면 빈손 */ }
  PE.walkIn(a, -0.6, 1.5, () => { if (a.gone) return; a.faceAngle(0); a.say('세탁소입니다~ 마 사장님 양복이요', 3); sfx.door(); });
  a.data.waitUntil = G.t + 30;
  return ST.addTask('evLaundry', '사장님 양복 받아서 사장님 의자에 걸기', { due: G.t + 60, trust: 3, hint: '입구의 세탁소 아저씨에게 받아 사장실 사장님 의자로 가져가요', failMsg: '내 양복 어디 있냐? 방송 때 입어야 된다고 했지' });
}
function laundryTake() {
  const a = LAUNDRY.a; if (!a || a.gone || P.held) return;
  hideHandBag(a); // 손에 든 비닐 양복을 떼어 냄
  a.say(U.pick(['계산은 사장님이 달아 놓으셨어요~', '구기지 마세요. 방송용이라고 신신당부하셨어요']), 3);
  hold('laundry', laundryMesh(0.32), '사장님 양복 (세탁물)', 'item');
  G.flags.evErr.st = 'carry';
  setTimeout(() => { if (!a.gone) { a.data.script = false; PE.walkOut(a); } LAUNDRY.a = null; }, 2500);
}
// CH.attach로 붙인 것은 손 뼈 밑에 있으니 이름 대신 크기로 찾아 지움
function hideHandBag(a) {
  const bone = a.root.getObjectByName('WristR'); if (!bone) return;
  for (const c of bone.children.slice()) if (c.isGroup) bone.remove(c);
}
function laundryHang() {
  if (!holding('laundry')) return;
  release(); sfx.place();
  const m = laundryMesh(0.6); m.position.set(W.spots.bossSeat.x, 0.5, W.spots.bossSeat.z + 0.22); m.rotation.y = Math.PI; R.scene.add(m);
  LAUNDRY.hang = m;
  G.flags.evErr.st = 'done';
  bump('evLaundry', 1);
  UI.say('나', '구김 하나 없다. 완벽해', 1.6);
  evEnd('laundry', 'hung');
}
// 사장님이 돌아와서 한마디 (오후 4시쯤)
function laundryBack() {
  const e = G.flags.evErr; if (!e || e.d !== dk() || e.k !== 'laundry' || e.told) return;
  e.told = true;
  if (e.st === 'done') ST.msg(BOSS, U.pick(['양복 잘 걸어 놨더라. 근데 이거 내 거 맞냐? 허리가 왜 이렇게 크냐. 아 내 거네', '양복 고맙다. 비닐 안 벗긴 거 잘했다. 그거 벗기면 먼지 붙는다']));
  else if (e.st === 'lost') { ST.msg(BOSS, '내 양복 어디 갔냐? 세탁소는 줬다는데. 방송용이라고 했지!'); ST.stat('trust', -4, '양복 분실'); }
}

// 3-2 금: 지하철에 갇힌 김 대리 대신 출근 카드 찍기 (9시 전)
const CARD = { hid: false };
function cardPrep() {
  // 김 대리는 지하철에 있다. 9시 12분쯤 뛰어 들어온다
  const k = N.byId.kim; if (!k) return;
  k.data.script = true; k.data.outside = true; k.root.visible = false; CARD.hid = true;
}
function cardAsk() {
  const e = G.flags.evErr = { d: dk(), k: 'card', st: 'ask' };
  evStart('card');
  ST.msg('김 대리', '야 인턴 살려 줘. 지하철 멈췄다. 출퇴근 단말기에서 내 것도 좀 찍어 줘. 9시 넘으면 이번 달 지각 세 번째다', ['찍어 드릴게요', '그건 좀...'], (i) => {
    if (i === 0) { e.st = 'yes'; ST.addTask('evCard', '김 대리 출근 대신 찍기 (9시 전)', { who: 'kim', trust: 0, team: 5, hint: '내 출근을 찍은 다음 단말기에서 한 번 더 찍어요' }); }
    else { e.st = 'no'; ST.stat('team', -2); setTimeout(() => ST.msg('김 대리', '알았다... 지각 찍히지 뭐'), 4000); }
  });
}
function cardPunch() {
  const e = G.flags.evErr; if (!e || e.k !== 'card' || e.st !== 'yes') return;
  P.busy = 0.9; P.busyLabel = '삑...';
  sfx.cardTap ? sfx.cardTap() : sfx.beep();
  setTimeout(() => {
    sfx.clock ? sfx.clock() : sfx.beep();
    const w = ST.watched();
    if (w === 'boss') {
      const b = N.byId.boss; const L = '방금 두 번 찍었냐? 김 대리 거냐? 둘 다 이따 내 자리로 와';
      if (b) { b.face(P.x, P.z); b.say(L, 3.4, true); } UI.say(BOSS, L, 3.4);
      ST.stat('trust', -6, '대리 출근'); ST.stat('sus', 10); e.st = 'caught';
      const t = openTask('evCard'); if (t) { t.team = 2; bump('evCard', 1); }
      evEnd('card', 'caught'); return;
    }
    if (w === 'cctv') { setTimeout(() => ST.msg(BOSS, '단말기를 왜 두 번 찍냐? 카메라에 다 보인다'), 1500); ST.stat('sus', 6); }
    else if (w === 'rec') G.rec.push({ kind: 'card', day: G.day, desc: '출근 단말기 두 번' });
    e.st = 'done'; bump('evCard', 1);
    UI.toast('김 대리 출근 9:00', 'good');
    setTimeout(() => ST.msg('김 대리', '살았다 ㅠㅠ 점심 내가 쏜다 진짜'), 2500);
    evEnd('card', 'done');
  }, 900);
}
function cardKimIn() {
  const k = N.byId.kim; if (!k || !CARD.hid) return;
  CARD.hid = false;
  const e = G.flags.evErr;
  k.data.outside = false; k.root.visible = true;
  const st = W.spots.street[0]; k.teleport(st[0], st[1]);
  PE.walkIn(k, -2.4, 3.2, () => {
    if (k.gone) return;
    const ok = e && e.k === 'card' && (e.st === 'done' || e.st === 'caught');
    k.say(ok ? (e.st === 'caught' ? '...나 때문에 미안하다 인턴' : '인턴 고맙다 진짜. 너 아니었으면 나 죽었다') : U.pick(['헉헉... 지하철이 멈췄어요!! 진짜예요!!', '지각 아니에요 지하철이 늦은 거예요']), 3.2, true);
    if (!ok) { const b = N.byId.boss; if (here(b) && G.flags.bossIn) setTimeout(() => { if (!b.gone) b.say('김 대리 또 지각이냐! 이번 달 세 번째다', 3, true); }, 2400); }
    if (e && e.k === 'card' && e.st === 'ask') { e.st = 'none'; evEnd('card', 'none'); }
    const s = PE.seatOf('kim');
    setTimeout(() => { if (k.gone) return; k.data.script = false; if (s) k.goto(s.x, s.z, () => k.sit(s, true)); }, 2600);
  });
}

// 3-3 토: 박 과장 개인 택배를 상자째 박 과장 책상 밑에 숨기기 (김 대리가 먼저 보면 뜯어 본다)
const PKG = { mesh: null, hit: null, at: null };
function pkgMesh() {
  const g = new THREE.Group(); WO.prop('boxClosed', { h: 0.38, col: false, parent: g });
  const l = face(0.26, 0.16, 520); l.position.set(0, 0.25, 0.2); g.add(l);
  paint(l, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = '#222'; c.font = '800 ' + Math.round(h * 0.2) + 'px ' + FONT; c.textAlign = 'left'; c.textBaseline = 'top'; c.fillText('받는 분: 박○○', w * 0.06, h * 0.12); c.font = '700 ' + Math.round(h * 0.16) + 'px ' + FONT; c.fillText('품명: 로봇 청소기', w * 0.06, h * 0.45); c.fillStyle = '#e03131'; c.fillText('개인 물품', w * 0.06, h * 0.72); });
  return g;
}
function pkgPlace(x, y, z, ry) {
  if (!PKG.mesh) PKG.mesh = pkgMesh();
  const m = PKG.mesh; if (m.parent) m.parent.remove(m);
  m.position.set(x, y, z); m.rotation.set(0, ry || 0, 0); R.scene.add(m);
  dropHit(PKG.hit); PKG.hit = addHit(m, { t: 'evPkg' }, 0.04);
  PKG.at = { x, z };
}
function pkgStart() {
  if (G.phase !== 'work' || !once('pkg')) return false;
  evStart('pkg');
  G.flags.evErr = { d: dk(), k: 'pkg', st: 'door' };
  ST.msg('박 과장', '인턴. 오늘 제 개인 택배가 회사로 옵니다. 오면 상자째 제 책상 밑에 넣어 주십시오. 회사 주소로 개인 택배 받는 거 사장님이 싫어하십니다. 김 대리는 모르게 부탁합니다');
  setTimeout(() => { pkgPlace(1.6, 0, -0.95, 0.3); sfx.thud(); UI.toast('문 앞에 택배가 왔어요'); }, 6000);
  return ST.addTask('evPkg', '박 과장 택배 책상 밑에 숨기기 (1시 반 전)', { who: 'park', trust: 0, team: 4, hint: '문 앞 택배 상자를 들어 박 과장 책상 앞에서 내려놓아요' });
}
function pkgTake() {
  if (P.held || !PKG.mesh) return;
  dropHit(PKG.hit); PKG.hit = null;
  if (PKG.mesh.parent) PKG.mesh.parent.remove(PKG.mesh);
  hold('pkg', pkgMesh(), '박 과장 택배', 'box');
  G.flags.evErr.st = 'carry';
}
function parkDesk() { const s = PE.seatOf('park'); return s ? { x: s.x, z: s.z - 0.72 } : null; }
function pkgHide() {
  const d = parkDesk(); if (!d || !holding('pkg')) return;
  release(); sfx.place();
  pkgPlace(d.x + 0.25, 0, d.z + 0.1, 0.2);
  dropHit(PKG.hit); PKG.hit = null;
  G.flags.evErr.st = 'done';
  bump('evPkg', 1);
  const p = N.byId.park; if (here(p)) p.say('...감사합니다. 못 본 걸로 해 주십시오', 2.8, true);
  evEnd('pkg', 'hidden');
}
// 오후까지 문 앞에 그대로면 김 대리가 먼저 본다
function pkgKim() {
  const e = G.flags.evErr; if (!e || e.d !== dk() || e.k !== 'pkg' || e.st !== 'door' || !PKG.mesh || !PKG.mesh.parent) return;
  e.st = 'kim';
  ST.roomLines([['kim', '과장님 회사로 로봇 청소기 시키셨어요? ㅋㅋㅋ 박스에 개인 물품이라고 쓰여 있음'], ['park', '...인턴'], ['chaerin', '과장님 집에 청소기 없으세요? ㅋㅋ'], ['park', '있습니다. 하나 더 있으면 좋습니다']]);
  ST.stat('team', -2);
  dropTask('evPkg');
  evEnd('pkg', 'kim');
}

// =========================================================
// 4. 방송 세팅 돕기 (수): 조명 둘(스튜디오), 카메라, 방송 소품 상자
// =========================================================
const SET = { lamps: [], prop: null, propHit: null };
function initLamps() {
  for (const p of [[5.5, 12.1], [7.5, 12.1]]) {
    const g = findProp(p[0], p[1], 0.45, 1.3, 2.1); if (!g) continue;
    const mats = []; g.traverse((q) => { if (!q.isMesh) return; const arr = Array.isArray(q.material) ? q.material : [q.material]; for (const m of arr) if (m.emissive && m.emissiveIntensity > 0.5) mats.push(m); });
    if (!mats.length) continue;
    SET.lamps.push({ g, mats, on: true, hit: null });
  }
}
function lampSet(L, on) { L.on = on; for (const m of L.mats) m.emissiveIntensity = on ? 1.6 : 0.04; }
function setupStart() {
  if (G.phase !== 'work' || !once('setup')) return false;
  evStart('setup');
  ST.bossIn();
  const studio = !!G.unlocked.studio, lead = ST.rank() === 'lead';
  const lamps = studio && SET.lamps.length === 2;
  if (lamps) for (const L of SET.lamps) { lampSet(L, false); dropHit(L.hit); L.hit = addHit(L.g, { t: 'evLamp', ref: L }, 0.05); }
  const parts = ['카메라'];
  if (lamps) parts.unshift('조명 둘');
  if (!lead) {
    SET.prop = new THREE.Group(); WO.prop('boxOpen', { h: 0.26, col: false, parent: SET.prop });
    const l = face(0.24, 0.1, 520); l.position.set(0, 0.2, 0.2); SET.prop.add(l);
    paint(l, (c, w, h) => { c.fillStyle = '#ffd43b'; c.fillRect(0, 0, w, h); c.fillStyle = '#222'; c.font = '900 ' + Math.round(h * 0.55) + 'px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('방송 소품', w / 2, h / 2); });
    SET.prop.position.set(0.25, 0.79, 11.9); SET.prop.rotation.y = 0.4; R.scene.add(SET.prop);
    SET.propHit = addHit(SET.prop, { t: 'evProp' }, 0.04);
    parts.push('소품 상자');
  }
  G.flags.evSet = { d: dk(), lamps, prop: !lead, propOk: false };
  const where = studio ? '스튜디오' : '사장실';
  ST.msg('최 PD', `인턴, 세 시 방송이다. 2시 50분까지 ${where} 세팅 좀. ${lamps ? '조명 두 개 켜고, ' : ''}카메라 켜고${lead ? '' : ', 창고 검수 테이블에 있는 소품 상자 방송 탁자에 올려 놔'}. 사장님 오늘 반짝이 정장이다. 조명 세게`);
  return ST.addTask('evSetup', '방송 세팅: ' + parts.join(', '), { who: 'choi', need: parts.length, due: H(14, 52), trust: 3, team: 1, hint: studio ? '스튜디오 조명과 삼각대 카메라를 눌러요' : '사장실 카메라를 눌러요', failMsg: '세팅이 덜 됐잖아. 방송 망하면 니 탓이다' });
}
function setupParts() {
  const f = G.flags.evSet; if (!f || f.d !== dk()) return 0;
  let n = G.flags.tripodOn ? 1 : 0;
  if (f.lamps) for (const L of SET.lamps) if (L.on) n++;
  if (f.prop && f.propOk) n++;
  return n;
}
function propTarget() { return G.unlocked.studio ? { x: 6.5, z: 13.0 } : { x: -5.6, z: 12.3 }; }
function propTake() {
  if (P.held || !SET.prop) return;
  dropHit(SET.propHit); SET.propHit = null;
  if (SET.prop.parent) SET.prop.parent.remove(SET.prop);
  hold('prop', SET.prop, '방송 소품 상자', 'box');
}
function propPut(tg) {
  if (!holding('prop')) return;
  const m = SET.prop; release();
  const pt = tg.point; m.position.set(pt.x, tg.t === 'surface' ? pt.y : 0, pt.z); m.rotation.set(0, P.yaw, 0); R.scene.add(m); sfx.place();
  const f = G.flags.evSet; if (f) f.propOk = true;
  UI.say('나', '소품 오케이', 1.2);
}

// =========================================================
// 5. 커피 장난 복수 (C의 커피 바가 'coffee.serve'를 보냄. 실린 값은 있으면 씀)
// =========================================================
const PRANK = { salt: '소금', hot: '핫소스', hotsauce: '핫소스', spicy: '핫소스', decaf: '디카페인' };
// C의 커피 바: coffee.serve { who, ok, score, prank(['salt', 'hot'] 배열), decaf, ... }. who는 사람 id 그대로(도윤은 'newbie'). 'doyun'이 와도 newbie로 읽음
function whoOf(e) {
  if (!e) return null;
  const w = e.who || e.to || e.target || e.agent || e.id;
  const id = typeof w === 'string' ? w : w && w.id ? w.id : null;
  return id === 'doyun' ? 'newbie' : id;
}
// 통합: C는 prank를 넣은 것들의 배열로 보낸다(장난이 없으면 빈 배열). 핫소스가 있으면 핫소스, 아니면 소금. 디카페인은 아래 coffee.doze가 따로 받음
function prankOf(e) {
  const p = e && e.prank;
  if (typeof p === 'string') return p;
  if (Array.isArray(p) && p.length) return p.indexOf('hot') >= 0 ? 'hot' : p[0];
  return null;
}
bus.on('coffee.serve', (e) => {
  const kind = prankOf(e); if (!kind) return;
  const who = whoOf(e); if (!who) return;
  if (who === 'park' || who === 'kim' || who === 'boss') { G.flags.evRev = { d: dk(), who, kind }; return; }
  // 그 밖의 사람은 직원방에서 한마디
  const nm = PRANK[kind] || '이상한 거';
  const L = { chaerin: [['chaerin', `방금 커피에 ${nm} 들어간 거 같아요...`], ['kim', 'ㅋㅋㅋㅋ 인턴 짓이다 100%']], choi: [['choi', `커피에서 ${nm} 맛 남. 방송 각이다`], ['kim', '최 PD님 그걸 다 마심? ㅋㅋ']], newbie: [['newbie', '커피가 원래 이런 맛이에요...?'], ['kim', '도윤아 그거 장난이다 ㅋㅋㅋ']] }[who];
  if (L) setTimeout(() => ST.roomLines(L), 6000);
});
// 디카페인 먹은 사장님이 조는 동안(C의 coffee.doze, 그동안 watched()에서 빠짐): 직원방이 먼저 알아챈다. 결재 서류를 고치는 중이면 박 과장이 재촉
bus.on('coffee.doze', (e) => {
  if (e && (e.phase === 'end' || e.on === false || e.end || e.wake)) return;
  if (G.phase !== 'work' || !once('doze')) return;
  const f = docState();
  setTimeout(() => {
    if (f && f.step !== 'done' && !f.ended && openTask('evDoc')) ST.msg('박 과장', '사장님 주무십니다. 지금입니다. 도장은 둘째 서랍입니다');
    else ST.roomLines([['kim', '사장님 주무신다 ㅋㅋㅋ 고개 꾸벅꾸벅'], ['chaerin', '쉿 깨시면 어떡해요'], ['choi', '찍었음. 다음 방송 오프닝각'], ['park', '저는 아무것도 못 봤습니다']]);
  }, 5000);
});
function revStart() {
  const r = G.flags.evRev; if (!r || r.d !== dk() - 1 || r.done || G.phase !== 'work') return false;
  if (!once('rev')) return false;
  r.done = true;
  const nm = PRANK[r.kind] || '이상한 거';
  evStart('rev');
  if (r.who === 'kim') { G.flags.evBubble = dk(); ST.msg('김 대리', `어제 커피 잘 마셨다 ㅋㅋ ${nm} 맛 아직도 남. 오늘 조심해라`); return 'quick'; }
  const a = N.byId[r.who];
  if (r.who === 'boss') {
    if (!here(a) || !G.flags.bossIn) { ST.msg(BOSS, '어제 니가 탄 커피 맛 잊지 않았다. 사장 커피에 장난치는 인턴은 처음 본다'); ST.stat('trust', -1); evEnd('rev', 'msg'); return 'quick'; }
    const L = '인턴 이리 와 봐. 내가 신메뉴 커피를 개발했다. 마사장 블렌드. 마셔 봐';
    a.say(L, 3.4, true); ST.msg(BOSS, L);
    setTimeout(() => UI.choice('사장님 신메뉴', '사장님이 웃으면서 종이컵을 내밀어요. 컵에서 빨간 기름이 살짝 떠 있어요.', [
      { t: '원샷한다', fn: () => { sfx.gulp(); UI.say('나', '...이거 핫소스 들어갔죠?', 2); setTimeout(() => { a.say('니가 어제 나한테 준 거 그대로다 ㅋㅋㅋ 이거 방송 각이다', 3.4, true); ST.stat('trust', 3); ST.stat('hype', 3, '복수 커피'); evEnd('rev', 'drank'); }, 1600); } },
      { t: '"저 커피 끊었어요"', fn: () => { a.say('어제 나한텐 잘만 주더니', 2.8, true); ST.stat('trust', -2); evEnd('rev', 'refused'); } },
    ]), 2500);
    return 'quick';
  }
  // 박 과장: 내 자리까지 와서 커피를 내민다
  if (!here(a)) return false;
  const me = W.spots.myDesk || { x: -2.0, z: 8.5 };
  a.data.script = true; a.standUp();
  a.goto(me.x + 0.6, me.z - 0.9, () => {
    if (a.gone) return;
    a.face(P.x, P.z); a.say('어제 커피 잘 마셨습니다. 답례입니다. 제가 직접 탔습니다', 3.4, true);
    setTimeout(() => UI.choice('박 과장의 커피', '박 과장이 표정 없이 종이컵을 내밀어요.', [
      { t: '마신다', fn: () => { sfx.gulp(); if (Math.random() < 0.5) { UI.say('나', '...짜다!', 1.6); a.say('비긴 걸로 하겠습니다', 2.6, true); ST.stat('team', 4, '비김'); } else { UI.say('나', '...멀쩡한데요?', 1.6); a.say('아무것도 안 넣었습니다. 넣었을까 봐 무서우셨죠? 그게 답례입니다', 3.4, true); ST.stat('team', 3); } evEnd('rev', 'drank'); parkBack(a); } },
      { t: '"정중히 사양할게요"', fn: () => { a.say('의심이 많으시네요. 회사 생활에 좋은 버릇입니다', 3, true); ST.stat('team', -1); evEnd('rev', 'refused'); parkBack(a); } },
      { t: '받아서 몰래 화분에 붓는다', bad: true, fn: () => { if (Math.random() < 0.5) { a.say('화분이 뭘 잘못했습니까', 2.8, true); ST.stat('team', -3); } else UI.say('나', '화분아 미안', 1.4); evEnd('rev', 'plant'); parkBack(a); } },
    ]), 2200);
  });
  return 'quick';
}
function parkBack(a) { setTimeout(() => { if (a.gone) return; a.data.script = false; const s = PE.seatOf('park'); if (s) a.goto(s.x, s.z, () => a.sit(s, true)); }, 2500); }
// 김 대리 복수: 내 의자 뽁뽁이 (그날 처음 컴퓨터를 켤 때)
function bubblePop() {
  G.flags.evBubble = 0;
  sfx.crack ? sfx.crack() : sfx.thud();
  setTimeout(() => sfx.crack && sfx.crack(), 120);
  UI.say('나', '으악! 뭐야 이거!', 1.6);
  const k = N.byId.kim; if (here(k)) setTimeout(() => { k.say('ㅋㅋㅋㅋㅋ 뽁뽁이다! 어제 커피 복수다', 3, true); sfx.laughLow && sfx.laughLow(); }, 700);
  setTimeout(() => ST.roomLines([['kim', '인턴 방금 의자 앉다가 뽁뽁이 터짐 ㅋㅋㅋㅋ'], ['chaerin', '저 소리 듣고 총 쏜 줄 알았어요'], ['park', '두 분 다 일하십시오']]), 5000);
  ST.stat('team', 2, '장난 주고받기');
  evEnd('rev', 'bubble');
}

// =========================================================
// 6. 회식 뒷얘기 (토 아침, story.js hoesik이 G.flags.evHoe를 남김)
// =========================================================
const HOE_ROOM = {
  boss: [['kim', '어제 인턴 사장님 옆에서 프라이팬 얘기 세 번 들음 ㅋㅋ'], ['chaerin', '저는 두 번째부터 자리 옮겼어요'], ['park', '네 번째는 제가 들었습니다']],
  chaerin: [['kim', '어제 채린 씨 인턴 고기만 챙겨 주더라?'], ['chaerin', '아니에요!! 다 똑같이 줬어요'], ['choi', '영상 있음']],
  kim: [['kim', '어제 인턴이랑 나 고기 다 구웠다. 우리가 진짜 일했다'], ['park', '탄 고기는 두 분 담당이었습니다'], ['chaerin', '그래도 맛있었어요 ㅋㅋ']],
  run: [['kim', '인턴 어제 화장실 간다더니 집에 감 ㅋㅋㅋ'], ['park', '가방도 같이 없어졌습니다. 계획적입니다'], ['chaerin', '인턴님 다음엔 저도 데려가요']],
  caught: [['choi', '어제 인턴 노래방에서 사장님이랑 듀엣함. 영상 있음'], ['kim', '그거 방송에 내자 ㅋㅋㅋ'], ['chaerin', '음정은 사장님이 더 나갔어요']],
  skip: [['kim', '어제 인턴 약속 있다더니 집에서 라면 먹는 사진 올림 ㅋㅋ'], ['chaerin', '...그 라면 맛있어 보이던데요'], ['park', '회식은 업무의 연장입니다']],
};
function hoeNext() {
  const h = G.flags.evHoe; if (!h || h.d !== dk() - 1 || h.told) return;
  h.told = true;
  const L = HOE_ROOM[h.pick]; if (L) ST.roomLines(L);
}

// =========================================================
// 7. 첫날 딴짓 귀띔 (첫 주 월요일): 김 대리와 채린이 톡으로 슬쩍
// =========================================================
const HINTS = [
  [H(10, 56), '김 대리', '사장님 나갔다 ㅋㅋ 사장님 의자 한번 앉아 봐. 바퀴 의자라 타고 복도 끝까지 간다'],
  [H(12, 40), '김 대리', '점심 먹고 졸리면 책상에 엎드려 자. 과장님 등 돌릴 때만'],
  [H(13, 50), '김 대리', '자판기 옆구리 세게 차면 하나 더 나온다. 진짜임 ㅋㅋ 사장님한테는 비밀'],
  [H(14, 50), '김 대리', '전자레인지에 생선 데우면 과장님 기절함 ㅋㅋ 하지 마라 진짜로'],
  [H(15, 20), '오채린', '탕비실 냉장고에 이름 안 쓴 건 먹어도 돼요. 박 과장님 요거트만 빼고요'],
  [H(16, 30), '김 대리', '화장실 맨 끝 칸은 오래 있어도 아무도 모름. 내가 해 봐서 앎'],
];
function hintTick() {
  if (G.day !== 0 || wk() > 1 || G.phase !== 'work') return;
  const f = G.flags.evHint && G.flags.evHint.d === dk() ? G.flags.evHint : (G.flags.evHint = { d: dk(), n: 0 });
  if (f.n >= HINTS.length || G.t < HINTS[f.n][0]) return;
  if (UI.UIS && UI.UIS.choice) return;
  const h = HINTS[f.n++];
  ST.msg(h[1], h[2]);
}

// =========================================================
// 하루, 매 프레임, 바라볼 때
// =========================================================
export function initWorld() {
  try { initDoc(); } catch (e) { console.warn('evDoc', e); }
  try { initBoard(); } catch (e) { console.warn('evWB', e); }
  try { initLamps(); } catch (e) { console.warn('evLamp', e); }
}
export function onDayStart() {
  if (HELD) release();
  HELD = null; DOC.rows = null;
  if (LAUNDRY.hang && LAUNDRY.hang.parent) LAUNDRY.hang.parent.remove(LAUNDRY.hang); LAUNDRY.hang = null; LAUNDRY.a = null;
  if (PKG.mesh && PKG.mesh.parent) PKG.mesh.parent.remove(PKG.mesh); dropHit(PKG.hit); PKG.hit = null;
  if (SET.prop && SET.prop.parent) SET.prop.parent.remove(SET.prop); dropHit(SET.propHit); SET.propHit = null; SET.prop = null;
  for (const L of SET.lamps) { lampSet(L, true); dropHit(L.hit); L.hit = null; }
  CARD.hid = false;
  drawBoard();
  // 목요일 아침엔 회의실 화이트보드에 김 대리 낙서가 있다
  WB.erased = false; drawWB(G.day === 3);
  const d = G.day;
  if (d === 0) DR.at(wk() <= 1 ? H(11, 15) : H(11, 5), 'evLaundry', laundryStart, { cue: 'msg', max: 60 });
  if (d === 0) DR.at(H(15, 55), 'evLaundryBack', () => { laundryBack(); return 'quick'; }, { cue: 'msg', max: 120 });
  if (d === 1) DR.at(H(11, 20), 'evDoc', docStart, { cue: 'msg', max: 60 });
  if (d === 2) DR.at(H(9, 35), 'evDocNext', docNext, { cue: 'msg', max: 90 });
  if (d === 2) DR.at(H(13, 30), 'evSetup', setupStart, { cue: 'msg', max: 30 });
  if (d === 3) DR.at(H(9, 15), 'evMeet', meetStart, { cue: 'msg', max: 25 });
  if (d === 4 && N.byId.kim && G.flags.evOnce?.card !== dk()) { once('card'); cardPrep(); }
  if (d === 5) DR.at(H(10, 20), 'evPkg', pkgStart, { cue: 'msg', max: 60 });
  // 어제 커피 장난 복수 (아무 날)
  const r = G.flags.evRev; if (r && r.d === dk() - 1 && !r.done) DR.at(H(9, 50), 'evRev', revStart, { cue: 'msg', max: 120 });
}
let acc = 0, cardAsked = false;
export function update(dt) {
  acc += dt; if (acc < 0.25) return; acc = 0;
  if (G.phase === 'end') return;
  // 들고 있던 게 사라졌으면(내려놓기) 제자리로
  if (HELD && P.held !== HELD) lostHeld();
  // 결재 서류: 할 일이 끝났는데(시간 초과) 서류를 아직 들고 있으면
  const f = docState();
  if (f && f.step !== 'done' && !openTask('evDoc') && !f.ended) { f.ended = true; if (holding('doc')) release(); evEnd('doc', 'late'); }
  // 회의 준비, 방송 세팅
  if (openTask('evMeet')) bump('evMeet', meetParts());
  if (openTask('evSetup')) bump('evSetup', setupParts());
  // 세탁소 아저씨: 오래 기다리면 입구 옷걸이에 걸고 감
  const la = LAUNDRY.a;
  if (la && !la.gone && G.t > la.data.waitUntil && G.flags.evErr && G.flags.evErr.st === 'wait') {
    G.flags.evErr.st = 'lost'; hideHandBag(la); la.say('바쁘신가 보네... 입구 옷걸이에 걸어 둘게요', 3); la.data.script = false; PE.walkOut(la); LAUNDRY.a = null;
    const t = openTask('evLaundry'); if (t) t.due = G.t - 1;
    evEnd('laundry', 'left');
  }
  // 금요일: 김 대리 톡은 8시 51분, 들어오는 건 9시 12분
  if (G.day === 4 && G.t < H(9, 0) && !cardAsked && CARD.hid && G.t >= CFG.DAY_START + 1) { cardAsked = true; cardAsk(); }
  if (G.day === 4 && G.t > H(9, 1) && openTask('evCard')) { dropTask('evCard'); G.flags.evErr.st = 'late'; ST.msg('김 대리', '...9시 넘었네. 괜찮다 내가 늦은 거지'); ST.stat('team', -1); evEnd('card', 'late'); }
  if (G.day === 4 && CARD.hid && G.t >= H(9, 12)) cardKimIn();
  if (G.day !== 4) cardAsked = false;
  // 토요일: 박 과장 택배가 1시 반까지 문 앞이면 김 대리가 뜯음, 회식 뒷얘기
  if (G.day === 5 && G.t >= H(13, 30)) pkgKim();
  if (G.day === 5 && G.t >= H(9, 30) && G.phase === 'work') hoeNext();
  hintTick();
}
function lostHeld() {
  const h = HELD; HELD = null;
  if (h.mesh && h.mesh.parent) h.mesh.parent.remove(h.mesh);
  const f = docState();
  if (h.what === 'doc' && f) { f.step = 'take'; f.fixed = false; f.padded = false; DOC.rows = null; drawBoard(); UI.toast('서류는 결재판에 도로 꽂아 뒀어요'); }
  else if (h.what === 'laundry' && G.flags.evErr) { G.flags.evErr.st = 'lost'; UI.toast('양복을 어디 뒀더라...', 'bad'); }
  else if (h.what === 'pkg') { pkgPlace(1.6, 0, -0.95, 0.3); if (G.flags.evErr) G.flags.evErr.st = 'door'; UI.toast('택배는 문 앞에 다시 뒀어요'); }
  else if (h.what === 'prop') { SET.prop.position.set(0.25, 0.79, 11.9); R.scene.add(SET.prop); SET.propHit = addHit(SET.prop, { t: 'evProp' }, 0.04); UI.toast('소품 상자는 검수 테이블에 다시 뒀어요'); }
}
export function context(tg, h) {
  const t = tg ? tg.t : null;
  // 손에 든 내 물건
  if (h && h === HELD) {
    const c = {};
    if (h.what === 'doc') {
      const f = docState(); if (!f) return null;
      if (f.step === 'edit' && t === 'pc') { c.a = '서류 고치기'; c.doA = () => { if (HK.unlockPointer) HK.unlockPointer(); UI.openPC('evdoc'); }; }
      else if (f.step === 'print' && t === 'copier') { c.a = '고친 서류 꺼내기'; c.doA = docPrintTake; }
      else if ((f.step === 'put' || f.step === 'back') && t === 'evBoard') { c.a = '결재판에 꽂기'; c.doA = docPut; if (f.step === 'put' && !f.stamped) { c.e = '서랍 도장 꺼내 찍기'; c.doE = docStamp; } }
      else c.a = f.step === 'edit' ? '내 컴퓨터로 가져가기' : f.step === 'print' ? '복사기에서 뽑기' : '결재판에 도로 꽂기';
      return c;
    }
    if (h.what === 'laundry') { if (tgNear(tg, W.spots.bossSeat.x, W.spots.bossSeat.z - 0.3, 1.3)) { c.a = '사장님 의자에 걸어 두기'; c.doA = laundryHang; } else c.a = '사장님 의자로 가져가기'; return c; }
    if (h.what === 'pkg') { const d = parkDesk(); if (d && tgNear(tg, d.x, d.z + 0.3, 1.2)) { c.a = '책상 밑에 밀어 넣기'; c.doA = pkgHide; } else c.a = '박 과장 책상으로 가져가기'; return c; }
    if (h.what === 'prop') { const p = propTarget(); if (tgNear(tg, p.x, p.z, 1.4)) { c.a = '방송 탁자에 올려 두기'; c.doA = () => propPut(tg); } else c.a = '방송 탁자로 가져가기'; return c; }
    return null;
  }
  if (h) return null;
  if (!tg || tg.dist > CFG.REACH + 0.4) return null;
  if (t === 'evBoard') { const f = docState(); if (f && f.step === 'take' && openTask('evDoc')) return { a: '결재판 뒤적이기', doA: docTake }; return null; }
  if (t === 'evWB' && WB.face && !WB.erased && G.day === 3) return { a: '화이트보드 지우기', doA: wbErase };
  if (t === 'evPkg' && PKG.mesh) return { a: '박 과장 택배 들기', doA: pkgTake };
  if (t === 'evProp' && SET.prop) return { a: '방송 소품 상자 들기', doA: propTake };
  if (t === 'evLamp' && tg.ref && !tg.ref.on) return { a: '조명 켜기', doA: () => { lampSet(tg.ref, true); sfx.ui(); } };
  if (t === 'npc' && tg.ref && tg.ref === LAUNDRY.a && G.flags.evErr && G.flags.evErr.st === 'wait') return { a: '세탁물 받기', doA: laundryTake };
  if (t === 'clock' && G.clockIn != null && G.flags.evErr && G.flags.evErr.k === 'card' && G.flags.evErr.st === 'yes' && G.t <= H(9, 1)) return { a: '김 대리 출근도 찍기', doA: cardPunch };
  if (t === 'pc' && G.flags.evBubble === dk()) return { a: '내 컴퓨터 쓰기', doA: () => { bubblePop(); setTimeout(() => { if (HK.unlockPointer) HK.unlockPointer(); UI.openPC(); }, 900); } };
  return null;
}
