// 이상한 손님: 문 종이 울리고 한 명씩 들어온다. 저마다 생김새, 걸음, 요구, 해결법이 있다.
// 말로 응대, 무시, 쫓아내기, 던지기와 몸싸움 중 고를 수 있고 결과는 수치와 다음 날 사건으로 이어진다.
import { THREE, R, W, P, G, N, U, PRODUCTS, bus, PT } from './core.js';
import * as WO from './world.js';
import * as PE from './people.js';
import * as UI from './ui.js';
import * as ST from './story.js';
import * as DR from './director.js';
import * as CH from './chaos.js';
import * as BR from './brawl.js';
import * as PR from './price.js';
import { LINES } from './lines.js';
import { sfx } from './audio.js';

const BOSS = '마 사장';
const T = (h, m) => h * 60 + (m || 0);
const say = (a, arr, d) => { if (a && !a.gone) a.say(Array.isArray(arr) ? U.pick(arr) : arr, d || 2.8, true); };
const won = U.won;
let CUR = null;          // 지금 와 있는 손님
let PARROT = null;

// ---------- 소품 ----------
const M = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.6 }, o || {}));
const box = (w, h, d, mat) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
const cyl = (r1, r2, h, mat, n) => new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, n || 10), mat);
function headSpan(a) {
  a.root.updateMatrixWorld(true);
  const h = a.root.getObjectByName('Head'), e = a.root.getObjectByName('Head_end');
  if (!h || !e) return 0.2;
  return Math.max(0.12, e.getWorldPosition(new THREE.Vector3()).y - h.getWorldPosition(new THREE.Vector3()).y);
}
const PROP = {
  // 모자, 수면 모자, 셀카봉, 장갑은 무료 모델(assets/kit). 모델이 없을 때만 예전 도형
  cap(a, col, back) {
    const k = CH.kitMesh('cap', { w: 0.215, rot: [0, back ? Math.PI / 2 : -Math.PI / 2, 0], at: 'bottom', keep: true, tint: col, dark: ['gray_tone2'] });
    if (k) { CH.attach(a, 'Head', k, [0, headSpan(a) * 0.7, 0.0]); return; }
    const g = new THREE.Group(); const top = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), M(col)); g.add(top); const brim = box(0.13, 0.012, 0.1, M(col)); brim.position.set(0, 0, back ? -0.1 : 0.1); g.add(brim); CH.attach(a, 'Head', g, [0, headSpan(a) * 0.72, 0.01]); },
  sleepCap(a) {
    const k = CH.kitMesh('nightcap', { w: 0.2, rot: [0, Math.PI, 0], at: 'bottom', off: [0, 0, -0.027], recolor: { mat8: 0x7fa7d9 } });
    if (k) { CH.attach(a, 'Head', k, [0, headSpan(a) * 0.66, 0]); return; }
    const g = new THREE.Group(); const c = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.26, 12), M(0x7fa7d9)); c.position.y = 0.11; c.rotation.z = 0.5; g.add(c); const pom = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), M(0xffffff)); pom.position.set(-0.11, 0.2, 0); g.add(pom); CH.attach(a, 'Head', g, [0, headSpan(a) * 0.7, 0]); },
  shades(a) { const g = new THREE.Group(); const m = M(0x0b0b0b, { roughness: 0.15, metalness: 0.5 }); const l = box(0.06, 0.035, 0.01, m); l.position.x = -0.04; const r = l.clone(); r.position.x = 0.04; g.add(l, r, box(0.03, 0.008, 0.008, m)); CH.attach(a, 'Head', g, [0, headSpan(a) * 0.42, 0.1]); },
  stick(a) { const g = new THREE.Group(); g.add(cyl(0.012, 0.012, 0.22, M(0xffffff))); const ball = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 8), M(0xff4fa3, { emissive: 0xff4fa3, emissiveIntensity: 1.2 })); ball.position.y = 0.13; g.add(ball); CH.attach(a, 'WristR', g, [0, 0.05, 0.05]); },
  camera(a) { const g = new THREE.Group(); g.add(box(0.13, 0.08, 0.06, M(0x1b1d22, { metalness: 0.4 }))); const lens = cyl(0.028, 0.03, 0.06, M(0x333333, { metalness: 0.6 })); lens.rotation.x = Math.PI / 2; lens.position.z = 0.05; g.add(lens); CH.attach(a, 'WristR', g, [0, 0.03, 0.08]); },
  selfie(a) {
    const k = CH.kitMesh('selfie', { h: 0.75, rot: [0, Math.PI / 2, 0], at: 'bottom', off: [0, -0.096, 0.135] });
    if (k) { const led = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 4), new THREE.MeshBasicMaterial({ color: 0xff2222 })); led.position.set(0.03, 0.62, 0.24); k.add(led); CH.attach(a, 'WristR', k, [0, 0.02, 0.04], [0.15, 0, 0]); return; }
    const g = new THREE.Group(); const s = cyl(0.008, 0.008, 0.6, M(0x222222)); s.position.y = 0.3; g.add(s); const ph = CH.phoneMesh(); ph.position.y = 0.62; g.add(ph); const led = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 4), new THREE.MeshBasicMaterial({ color: 0xff2222 })); led.position.set(0.02, 0.68, 0.01); g.add(led); CH.attach(a, 'WristR', g, [0, 0.02, 0.04], [0.5, 0, 0]); },
  bottle(a) { const g = new THREE.Group(); const m = M(0x2f9e44, { transparent: true, opacity: 0.8, roughness: 0.2 }); g.add(cyl(0.032, 0.032, 0.16, m)); const n2 = cyl(0.012, 0.03, 0.08, m); n2.position.y = 0.11; g.add(n2); CH.attach(a, 'WristR', g, [0, 0.0, 0.05]); },
  backpack(a, col) { const g = box(0.3, 0.38, 0.16, M(col || 0x2b6cb0)); CH.attach(a, 'Chest', g, [0, -0.05, -0.2]); },
  bag(a, col) { const g = new THREE.Group(); g.add(box(0.24, 0.18, 0.08, M(col || 0xb02525))); const h = box(0.16, 0.012, 0.012, M(0x222222)); h.position.y = 0.12; g.add(h); CH.attach(a, 'WristL', g, [0, -0.12, 0]); },
  chain(a) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.012, 6, 16), M(0xe8c547, { metalness: 0.9, roughness: 0.25 })); t.rotation.x = Math.PI / 2; CH.attach(a, 'Neck', t, [0, -0.03, 0.03], [Math.PI / 2 - 0.4, 0, 0]); },
  gloves(a) {
    for (const w of ['WristL', 'WristR']) {
      const k = CH.kitMesh('glove', { h: 0.17, basis: [[0, 0, 1], [-1, 0, 0], [0, -1, 0]], at: 'top', tint: 0xf4f4f0, mirror: w === 'WristL' });
      CH.attach(a, w, k || new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), M(0xffffff)), k ? [0, 0.02, 0.01] : [0, 0, 0.03]);
    } const l = cyl(0.03, 0.03, 0.03, M(0x111111, { metalness: 0.5 })); l.rotation.x = Math.PI / 2; CH.attach(a, 'WristR', l, [0, 0.05, 0.07]); },
  rboxHand(a) { a.data.handBox = CH.attach(a, 'WristR', box(0.12, 0.12, 0.12, M(0x1b1b2f)), [0, 0, 0.07]); },
  map(a) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.22), M(0xf3e6c4, { side: THREE.DoubleSide })); CH.attach(a, 'WristL', p, [0.05, 0.05, 0.08], [-0.6, 0, 0]); },
  plush(a) { CH.attach(a, 'WristR', box(0.17, 0.22, 0.12, M(0x2ec4b6)), [0, -0.05, 0.08]); },
  hat(a) { const g = new THREE.Group(); const b2 = cyl(0.2, 0.2, 0.012, M(0xe9d29b), 16); const t2 = cyl(0.1, 0.11, 0.09, M(0xe9d29b), 14); t2.position.y = 0.05; g.add(b2, t2); CH.attach(a, 'Head', g, [0, headSpan(a) * 0.75, 0]); },
};
function makeParrot() {
  // 앵무새 모델(초록 몸, 빨간 머리). 날개가 따로 없어서 날 때는 몸을 앞으로 숙이고 좌우로 흔든다
  const k = CH.kitMesh('parrot', { h: 0.3, rot: [0, -Math.PI / 2, 0], at: 'center' });
  if (k) { const g = new THREE.Group(); g.add(k); return { g, body: k, wl: new THREE.Object3D(), wr: new THREE.Object3D() }; }
  const g = new THREE.Group(); const green = M(0x2fbf4a);
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), green); body.scale.set(1, 1.35, 1); g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), M(0xe03131)); head.position.set(0, 0.1, 0.03); g.add(head);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.045, 6), M(0xf2c14e)); beak.rotation.x = Math.PI / 2; beak.position.set(0, 0.095, 0.085); g.add(beak);
  const wl = box(0.015, 0.09, 0.12, M(0x1c7ed6)); wl.position.set(0.06, 0.02, -0.01); const wr = wl.clone(); wr.position.x = -0.06; g.add(wl, wr);
  const tail = box(0.035, 0.14, 0.02, M(0x1c7ed6)); tail.position.set(0, -0.11, -0.05); tail.rotation.x = -0.4; g.add(tail);
  g.traverse((q) => { if (q.isMesh) q.castShadow = true; });
  return { g, wl, wr };
}

// ---------- 공통 진행 ----------
function showSlots(p) { return W.slots.filter((s) => s.zone === 'show' && s.n > 0 && (!p || s.p === p)); }
function takeShow(p) { const s = showSlots(p)[0] || (p ? null : showSlots()[0]); if (!s) return null; WO.slotSet(s, s.p, s.n - 1); return s.p; }
// 오늘 가격표 값(J). 시세보다 한참 싸게 팔리면 손님 판매처럼 그날 손해로 적음(people.js cheapSold)
function price(p) { return PR.tag(p); }
function charge(p, k) { const pr = price(p), mk = PR.mkt(p); if (mk && pr / mk - 1 < -0.15) PE.cheapSold(p, pr, mk, k); return pr * k; }
function sell(list) { let sum = 0; for (const p of list) { const got = takeShow(p) || p; sum += charge(got, 1); } G.today.sales += sum; G.week.sales += sum; G.today.served++; G.week.served++; ST.addXp(Math.round(sum / 1000)); sfx.till(); UI.toast('판매 ' + won(sum), 'good'); return sum; }
function next(id, kind) { G.flags.wNext = G.flags.wNext || []; G.flags.wNext.push({ id, kind }); }
function spawn(id) {
  const d = C[id];
  const st = W.spots.street[d.right ? 1 : 0];
  const a = new PE.Agent(U.uid('wd'), d.model, { kind: 'fan', name: d.name, colors: d.colors, x: st[0], z: st[1] + U.rand(-0.2, 0.2), speed: d.speed || 1.3 });
  if (d.scale) a.root.scale.setScalar(d.scale);
  a.data.weird = id; a.data.cart = []; a.state = 'weird'; a.gait = d.gait || null;
  a.data.lines = Object.assign({}, LINES.fan, d.lines || {});
  a.data.pers = d.pers || { size: 1, guts: 0.4, style: 'flee' };
  if (d.jinsang) a.data.type = 'jinsang';
  a.data.until = (G.t || 0) + (d.patience || 40); a.data.chatT = 4;
  a.data.onKicked = (x) => { if (d.kicked) d.kicked(x); finish(x, '쫓겨남'); };
  a.data.onHit = (x, info, ko) => { x.data.wasHit = true; return d.hit ? d.hit(x, info, ko) : null; };
  a.data.onRecover = (x) => { if (x.data.done) return walkAway(x); if (d.recover) d.recover(x); else if (x.data.wasHit) { say(x, ['아 진짜 어이없네', '여기 다시는 안 와요', '두고 봐요'], 2.4); finish(x, '맞고 감'); } else idle(x); };
  try { for (const p of d.props || []) { const f = PROP[p[0]]; if (f) f(a, p[1], p[2]); } } catch (e) { console.warn('prop', e); }
  CUR = a;
  PE.walkIn(a, d.spot[0], d.spot[1], () => { if (a.gone || a.data.done) return; say(a, d.enter, 3.2); if (d.arrive) d.arrive(a); else idle(a); });
  PT('event', { type: 'weird', id });
  return a;
}
function idle(a) { const d = C[a.data.weird]; if (a.gone) return; a.data.busy = false; if (d && d.spot) a.goto(d.spot[0], d.spot[1], () => a.face(P.x, P.z)); }
// 손님 일 끝: 결과 반영하고 나감
function finish(a, how) {
  if (!a || a.data.done) return;
  a.data.done = true; a.data.how = how;
  const d = C[a.data.weird];
  if (PARROT && PARROT.owner === a) (PARROT.mode = 'home', PARROT.t = 0);
  if (d && d.after) d.after(a, how);
  walkAway(a);
}
function walkAway(a) {
  if (a.gone) { endEvent(a); return; }
  if (a.bs && a.bs.mode !== 'stand') return; // 일어나면 onRecover가 다시 부름
  a.data.busy = true; a.data.hostile = null;
  const st = U.pick(W.spots.street);
  if (a.pos.z < 0) a.goto(st[0], st[1], () => { a.remove(); endEvent(a); });
  else PE.walkOut(a, () => endEvent(a));
}
function endEvent(a) {
  if (a.data.ended) return; a.data.ended = true;
  if (CUR === a) CUR = null;
  if (PARROT && PARROT.owner === a) { PARROT.g.parent && PARROT.g.parent.remove(PARROT.g); PARROT = null; }
  DR.done('weird');
}
function choice(a, title, text, opts) {
  const d = C[a.data.weird];
  const all = opts.slice();
  all.push({ t: '무시한다', fn: () => { if (d.ignoreLine) say(a, d.ignoreLine, 2.4); } });
  if (!d.noKick) all.push({ t: '"나가 주세요"', bad: true, fn: () => { if (d.kick) d.kick(a); else { say(a, d.kickLine || ['아 진짜 기분 나쁘네', '두 번 다시 안 와요'], 2.6); ST.stat('hype', -1); finish(a, '말로 내보냄'); } } });
  UI.choice(title, text, all);
}

// ---------- 열세 손님 ----------
const C = {
  // 1. 사장님 방송 얘기를 끝도 없이 하는 찐팬
  superfan: {
    name: '찐팬', model: 'woman', colors: { White: '#ffd1e8', Orange: '#ff4fa3', Hair_Brown: '#3a1f12' }, gait: 'bouncy', speed: 1.6, gentle: true, spot: [-1.5, 1.7], patience: 45,
    props: [['stick'], ['bag', 0xff8fc7]],
    enter: ['꺄 여기가 그 마사장TV 회사 맞죠?!', '안녕하세요!! 저 구독 3년 차예요!'],
    chat: ['사장님 지난주 방송에서 랜덤박스 백 개 깐 거 보셨어요? 저 그거 다섯 번 봤어요', '사장님 실물 보면 저 기절할 것 같아요', '홈쇼핑 시절 프라이팬 방송도 다 찾아봤거든요', '사장님 목소리 진짜 좋지 않아요? 그 "자 여러분"', '저 사장님 짤로 카톡 프사 해 놨어요', '키링 하나만 살 건데요 근데 있잖아요', '인턴님도 방송 나왔었죠? 저 봤어요!', '사장님 오늘 계세요? 딱 일 분만 보면 안 돼요?'],
    lines: { hit: ['악! 인턴님 왜요!', '이것도 방송 나가요?'], down: ['꺄악!', '사장님 보고 있어요?!'], up: ['이거 팬카페에 올릴 거예요'], out: ['안티다! 다 올릴 거야!'] },
    arrive(a) { sell(['keyring']); idle(a); },
    talk(a) {
      choice(a, '찐팬이 말을 안 끊는다', '"그래서 사장님이 그때 뭐라고 했냐면요..." 키링 하나 사 놓고 벌써 이십 분째다.', [
        { t: '"네 네 그렇죠" 끝까지 들어 준다', sub: '시간이 훅 가요', fn: () => { G.t += 20; UI.toast('이십 분이 지났어요'); ST.stat('hype', 5, '팬카페 칭찬 글'); say(a, '인턴님 최고! 팬카페에 칭찬 글 쓸게요'); next('superfan', 'club'); finish(a, '들어 줌'); } },
        { t: '"사장님 사인 받아 드릴게요"', fn: () => { say(a, '꺄 진짜요?! 내일 또 올게요!!'); next('superfan', 'sign'); finish(a, '사인 약속'); } },
        { t: '"죄송한데 저 일하는 중이라서요"', fn: () => { say(a, '아 네... 바쁘시구나'); ST.stat('hype', -2, '"인턴 차갑다" 후기'); finish(a, '말 끊음'); } },
      ]);
    },
    hit(a) { next('superfan', 'war'); return null; },
    ignored(a) { say(a, '다음에 또 올게요!! 내일도!'); ST.stat('hype', 1); finish(a, '무시'); },
  },
  // 2. 사장님 친구라며 공짜를 요구하는 아저씨
  bossfriend: {
    name: '사장님 친구라는 아저씨', model: 'boss', colors: { Suit: '#7a4b22', Tie: '#e8c547', White: '#f2e7c9' }, gait: 'swagger', speed: 1.1, spot: [0.9, 1.6], patience: 35, right: true,
    props: [['shades'], ['chain'], ['plush']],
    enter: ['어이 진수 있나? 내가 진수 친구야', '여기가 진수 회사구나. 쪼끄맣네'],
    chat: ['이 인형 이쁘네. 우리 손녀 갖다 줘야겠다', '진수랑 나랑 고등학교 때 같이 땡땡이 친 사이야', '돈? 친구 사이에 무슨 돈이야', '진수한테 내가 왔다고만 해', '야 너 인턴이지? 커피 한 잔 줘 봐', '이거 하나 가져간다. 진수가 그래도 돼'],
    lines: { hit: ['어어 이놈 봐라', '내가 진수 친구라니까!'], down: ['아이고 진수야!!'], up: ['진수한테 다 이른다'], out: ['진수한테 다 일러 버린다!'] },
    pers: { size: 1.1, guts: 0.3, style: 'flee' },
    arrive(a) { a.data.real = Math.random() < 0.4; a.data.item = takeShow('plush') ? 'plush' : 'plush'; idle(a); },
    talk(a) {
      choice(a, '사장님 친구라는 아저씨', '"진수 친구야. 이 인형 그냥 가져간다?" 손에 괴짜몬 인형이 들려 있다.', [
        { t: '사장님께 전화로 확인한다', fn: () => { sfx.ringOnce(); setTimeout(() => {
          if (a.data.real) { ST.msg(BOSS, '어 걔 내 친구 맞아. 근데 공짜는 무슨. 돈 받아. 친구일수록 받아'); say(a, '쳇 진수 이놈 짠돌이는 여전하네'); G.today.sales += 25000; G.week.sales += 25000; sfx.till(); ST.stat('trust', 2); finish(a, '돈 받음'); }
          else { ST.msg(BOSS, '그런 친구 없다. 잡아!!'); say(a, '아 그 진수가 그 진수가 아닌가?'); a.data.thief = true; a.data.busy = true; const st = W.spots.street[1]; a.goto(st[0], st[1], () => { if (a.data.done) return; ST.stat('trust', -2, '인형 들고 튐'); UI.toast('가짜 친구가 인형을 들고 튀었어요', 'bad'); a.remove(); finish(a, '도망'); endEvent(a); }, { run: true }); }
        }, 900); } },
        { t: '그냥 보내 드린다', fn: () => { next('bossfriend', a.data.real ? 'realfree' : 'fakefree'); say(a, '역시 진수 회사 사람이라 다르네'); finish(a, '공짜로 줌'); } },
        { t: '"계산은 하셔야죠"', fn: () => { if (Math.random() < 0.5) { say(a, '진수한테 다 이를 거야. 자 여기'); G.today.sales += 25000; G.week.sales += 25000; sfx.till(); finish(a, '계산함'); } else { say(a, '에이 더러워서 안 가져간다'); bus.emit('dropItem', 'plush', a.pos.x, a.pos.z + 0.4); finish(a, '내려놓고 감'); } } },
      ]);
    },
    hit(a, info, ko) { if (a.data.thief && ko) { a.data.caught = true; UI.toast('가짜 친구를 잡았어요. 인형을 되찾았어요', 'good'); bus.emit('dropItem', 'plush', a.pos.x, a.pos.z); ST.stat('trust', 5, '도둑 잡음'); } return null; },
    recover(a) { if (a.data.caught) { say(a, '아 알았어 알았어 갈게'); finish(a, '잡힘'); } else if (a.data.thief) { const st = W.spots.street[1]; a.goto(st[0], st[1], () => { a.remove(); finish(a, '도망'); endEvent(a); }, { run: true }); } else idle(a); },
    kick(a) { say(a, '진수한테 다 일러 버린다!'); next('bossfriend', a.data.real ? 'realkick' : 'fakefree'); finish(a, '쫓아냄'); },
    ignored(a) { say(a, '그럼 가져간다~'); next('bossfriend', a.data.real ? 'realfree' : 'fakefree'); finish(a, '무시'); },
  },
  // 3. 다 뜯은 랜덤박스 환불 손님
  refund: {
    name: '환불 손님', model: 'casual', colors: { White: '#8d939b', Red_Dark: '#2b2f36', LightBlue: '#3b3f46' }, gait: 'brisk', speed: 1.5, spot: [-1.7, 1.7], patience: 30,
    props: [['cap', 0x2b2f36], ['rboxHand']],
    enter: ['저기요 환불 좀 해 주세요', '이거 여기서 산 거 맞거든요?'],
    chat: ['다 뜯긴 했는데요 일반만 나왔잖아요', '영수증은 버렸는데 기억은 나요', '이거 확률 조작이죠? 솔직히', '시크릿 안 나오면 환불이 맞지', '빨리요 저 주차해 놨어요', '사장 나오라고 할까요?'],
    lines: { hit: ['아 씨 지금 손님을 쳐?', '이거 신고감이에요'], down: ['아악 사람 친다!'], up: ['환불에 치료비까지 받아야겠네'], warn: ['한번 해 보자는 거죠?'], back: ['참다 참다 진짜'], out: ['별점 테러 각오해요'] },
    pers: { size: 1.0, guts: 0.7, style: 'back' },
    talk(a) {
      choice(a, '다 뜯은 랜덤박스 환불', '"다 뜯었는데 일반만 나왔어요. 환불해 주세요." 영수증은 없다.', [
        { t: '"개봉한 건 환불이 안 돼요"', fn: () => { say(a, '아 그럼 사장 불러요. 너 몇 살이야?'); setTimeout(() => UI.choice('환불 손님이 언성을 높인다', '"내가 이 동네에서 굿즈를 몇 개를 샀는데!"', [
          { t: '"죄송합니다. 규정이라서요"', fn: () => { say(a, '별점 하나 박고 간다'); ST.stat('hype', -2, '별점 테러'); ST.stat('trust', 2, '규정 지킴'); finish(a, '버팀'); } },
          { t: '"손님 그만 가 주세요"', bad: true, fn: () => { say(a, '뭐? 가 주세요? 너 이리 와 봐'); BR.attack(a, 2); a.data.onHostileEnd = (x) => { say(x, '두고 봐 진짜'); finish(x, '싸움'); }; } },
        ]), 900); } },
        { t: '환불해 준다 (' + won(price('rbox')) + ')', fn: () => { const pr = price('rbox'); G.today.sales -= pr; G.week.sales -= pr; sfx.cash(); ST.stat('trust', -3, '뜯은 걸 환불'); say(a, '거봐 되잖아요'); finish(a, '환불'); } },
        { t: '"반값에 하나 더 까 보실래요?"', fn: () => { const half = Math.round(price('rbox') / 200) * 100; G.today.sales += half; G.week.sales += half; sfx.rip(); if (Math.random() < 0.25) { say(a, '헐 홀로!! 인턴님 사랑해요!!'); ST.stat('hype', 4, '단골 생김'); sfx.sparkle(1); } else { say(a, '역시 조작이네 ㅋ'); ST.stat('hype', -1); } finish(a, '반값'); } },
      ]);
    },
    ignored(a) { say(a, '아 됐어요 소보원에 넣을게요'); ST.stat('trust', -1); finish(a, '무시'); },
  },
  // 4. 레어만 몰래 뜯어 주머니에 넣는 손님
  pocketer: {
    name: '수상한 손님', model: 'punk', colors: { Pink: '#1f2933', Grey: '#2b2f36' }, gait: 'sneaky', speed: 1.1, spot: [2.9, 2.0], patience: 26,
    props: [['cap', 0x111111, true], ['backpack', 0x3b3b3b]],
    enter: ['구경만 할게요', '...'],
    chat: ['(바스락)', '(찌익)', '오 이건...', '흠흠', '(주머니가 불룩하다)', '아무것도 안 했는데요'],
    lines: { hit: ['아 왜 때려요!', '저 아무것도 안 했다고요!'], down: ['으악!'], up: ['아 진짜...'], flee: ['나 간다!'] },
    pers: { size: 0.95, guts: 0.2, style: 'flee' },
    arrive(a) { const s = W.slots.filter((x) => x.zone === 'show' && x.p === 'rbox' && x.n > 0)[0]; if (s) { WO.slotSet(s, 'rbox', Math.max(0, s.n - 2)); a.data.stole = 2; } a.data.ripT = 3; idle(a); },
    tick(a, dt) {
      if (a.data.done || a.data.run) return;
      a.data.ripT -= dt; if (a.data.ripT <= 0) { a.data.ripT = U.rand(5, 8); if (Math.hypot(P.x - a.pos.x, P.z - a.pos.z) < 9) { sfx.rip(); a.gesture('Interact'); } }
      if (!a.data.hinted && (Math.hypot(P.x - a.pos.x, P.z - a.pos.z) < 7 || G.t > a.data.until - 18)) { a.data.hinted = true; UI.say('나', '저 손님 아까부터 랜덤박스를 뜯는 것 같은데?', 2.6); }
    },
    talk(a) {
      choice(a, '수상한 손님', '선반 앞에 뜯긴 랜덤박스 껍데기가 떨어져 있다. 손님 주머니가 불룩하다.', [
        { t: '"주머니 좀 보여 주세요"', fn: () => { if (Math.random() < 0.55) run(a); else caught(a, '아... 죄송해요. 돌려드릴게요'); } },
        { t: '"CCTV 돌려 볼게요"', fn: () => { if (WO.cctvSees(a.pos.x, a.pos.z)) caught(a, '아 씨... 알았어요 돌려줄게요'); else { say(a, '증거 있어요? 없죠?'); a.data.smug = true; finish(a, '증거 없음'); } } },
      ]);
    },
    hit(a, info, ko) { if (ko || a.data.run) { a.data.caught = true; CH.scatterPaper(a.pos.x, 0.6, a.pos.z, 6, null, true); UI.toast('주머니에서 포토카드가 우수수 쏟아졌어요', 'good'); ST.stat('trust', 6, '도둑 잡음'); a.data.stole = 0; } return null; },
    recover(a) { if (a.data.caught) { say(a, '죄송해요 다시는 안 올게요'); finish(a, '잡힘'); } else if (a.data.run) run(a); else idle(a); },
    after(a) { if (a.data.stole && !a.data.caught) { G.week.opened += a.data.stole; G.today.opened += a.data.stole; next('pocketer', 'loss'); } },
    ignored(a) { run(a); },
  },
  // 5. 경쟁 회사 염탐꾼
  spy: {
    name: '사진 찍는 손님', model: 'worker', colors: { Worker_Yellow: '#c8b58a', Worker_Vest: '#8a7350', Brown: '#4a3b2a' }, gait: 'brisk', speed: 1.7, spot: [2.9, 2.0], patience: 32,
    props: [['shades'], ['camera']],
    enter: ['아 그냥 구경 좀 할게요', '여기 신상 많네요?'],
    chat: ['(찰칵)', '이 아크릴 두께가 몇 미리지', '단가 얼마나 나오려나', '(찰칵 찰칵)', '포장 박스는 어디서 떼요?', '사장님 요즘 바쁘시죠? 아 아니에요'],
    lines: { hit: ['아 카메라!', '왜 이래요 그냥 손님인데!'], down: ['아이고 렌즈 깨졌다'], up: ['이거 손해배상 청구할 거요'] },
    pers: { size: 1.0, guts: 0.25, style: 'flee' },
    arrive(a) { a.data.shot = 0; a.data.snapT = 2; tour(a); },
    tick(a, dt) { if (a.data.done) return; a.data.snapT -= dt; if (a.data.snapT <= 0 && !a.path) { a.data.snapT = U.rand(4, 7); sfx.shutter(); a.data.shot++; a.gesture('Interact'); if (a.data.shot % 2 === 0) tour(a); } },
    talk(a) {
      choice(a, '진열대마다 사진 찍는 손님', '진열대마다 카메라를 들이댄다. 목에 건 출입증 끈에 "굿즈팩토리"라는 글자가 살짝 보인다.', [
        { t: '"진열대 사진은 안 돼요"', fn: () => { say(a, '예쁜 거 찍는 것도 안 돼요?'); setTimeout(() => UI.choice('사진 찍는 손님', '"그냥 예뻐서 찍는 건데요?"', [
          { t: '"출입증 좀 볼게요. 굿즈팩토리시죠?"', fn: () => { say(a, '...들켰네. 그쪽 사장님한테 안부나 전해요'); ST.msg(BOSS, '굿즈팩토리 놈 잡았다며? 잘했다. 그놈들 맨날 베낀다'); ST.stat('trust', 4, '염탐꾼 잡음'); finish(a, '들킴'); } },
          { t: '"그럼 조금만 찍으세요"', fn: () => { next('spy', 'copy'); finish(a, '봐줌'); } },
        ]), 800); } },
        { t: '사장님께 알린다', fn: () => { const b = N.byId.boss; if (b && b.root.visible && !b.data.outside && G.flags.bossIn) { b.say('야!! 너 굿즈팩토리지! 나가!', 3, true); b.standUp(); b.goto(a.pos.x + 0.8, a.pos.z, () => b.face(a.pos.x, a.pos.z)); say(a, '아 큰일 났다'); ST.stat('trust', 3); a.data.busy = true; const st = W.spots.street[0]; a.goto(st[0], st[1], () => { a.remove(); finish(a, '쫓겨남'); endEvent(a); if (!b.gone) BR.resume(b); }, { run: true }); } else { ST.msg(BOSS, '잡아!!! 그놈 길 건너 굿즈팩토리다'); ST.stat('trust', 2); say(a, '아 전화하시네... 갈게요'); finish(a, '알림'); } } },
      ]);
    },
    hit(a, info, ko) { if (!a.data.camGone) { a.data.camGone = true; UI.toast('카메라가 떨어졌어요. 메모리 카드를 빼 버렸어요', 'good'); ST.stat('trust', 3); } return null; },
    recover(a) { say(a, '이거 다 손해배상이에요!'); finish(a, '맞고 감'); },
    ignored(a) { say(a, '네 잘 봤습니다~'); next('spy', 'copy'); finish(a, '무시'); },
  },
  // 6. 몰래카메라 찍는 유튜버
  prankster: {
    name: '수상하게 친절한 손님', model: 'hoodie', colors: { Purple: '#39ff6a', LightBlue: '#1b1b1b', White: '#f2f2f2' }, speed: 1.4, spot: [-0.6, 2.6], patience: 30,
    props: [['cap', 0x39ff6a, true], ['selfie']],
    enter: ['안녕하세요~ 저 그냥 손님이에요 진짜로'],
    chat: ['(셀카봉 쪽을 슬쩍 본다)', '흠흠 여러분 아니 아니에요', '구독... 아 아무것도 아니에요', '반응 좋다 반응 좋아', '이거 진짜 몰카 아니에요'],
    lines: { hit: ['어어 이건 대본에 없는데!', '아 씨 카메라 돌아가요!'], down: ['구독자 여러분 저 맞았어요!'], up: ['이거 조회수 백만 간다...'] },
    pers: { size: 1.0, guts: 0.2, style: 'flee' },
    arrive(a) { a.data.sc = U.ri(0, 2); a.goto(P.x + 0.7, P.z + 0.7, () => { a.face(P.x, P.z); say(a, ['저기요 이 아크릴 저희 할머니 유품인데 새 굿즈랑 바꿔 주실 수 있어요?', '저 방금 여기서 미끄러져서 다쳤어요. 보상해 주세요 (멀쩡히 서 있다)', '이 키링 사실 제가 디자인한 거거든요. 저작권료 주세요'][a.data.sc], 4); }); },
    talk(a) {
      const sc = ['"이 아크릴 할머니 유품인데 새 굿즈랑 바꿔 주세요." 아크릴은 오늘 산 새것이다.', '"여기서 미끄러져서 다쳤어요. 보상해 주세요." 멀쩡히 서 있다.', '"이 키링 제가 디자인한 거예요. 저작권료 주세요."'][a.data.sc || 0];
      choice(a, '수상하게 친절한 손님', sc + '\n손에 든 셀카봉 끝에서 빨간 불이 깜빡인다.', [
        { t: '진지하게 들어 준다', fn: () => { say(a, '몰카였습니다~!! 인턴님 너무 착하세요!'); ST.stat('hype', 12, '"착한 인턴" 영상'); ST.stat('trust', 2); finish(a, '착함'); } },
        { t: '"장난치지 마세요"', fn: () => { say(a, '몰카였습니다~ 극대노 인턴 ㅋㅋ'); ST.stat('hype', 7, '"극대노 인턴" 영상'); ST.stat('trust', -1); finish(a, '화냄'); } },
        { t: '셀카봉 보고 손 흔든다', fn: () => { say(a, '아 들켰다 ㅋㅋ 같이 찍어요!'); ST.stat('hype', 14, '인턴이 같이 놀아 줌'); finish(a, '같이 놂'); } },
      ]);
    },
    hit(a) { if (!a.data.vid) { a.data.vid = true; next('prankster', 'assault'); } return null; },
    recover(a) { say(a, '이거 그대로 올립니다'); finish(a, '맞음'); },
    ignored(a) { say(a, '아 반응이 없네... 편집해야겠다'); finish(a, '무시'); },
  },
  // 7. 잠옷 바람으로 택배 찾으러 온 옆 건물 사람
  pajama: {
    name: '잠옷 입은 이웃', model: 'casual', colors: { White: '#cfe3ff', Red_Dark: '#7fa7d9', LightBlue: '#9db8e0' }, gait: 'shuffle', speed: 0.85, gentle: true, spot: [1.3, 1.2], patience: 35,
    props: [['sleepCap']],
    enter: ['저기... 옆 건물 사는데요', '하아암... 안녕하세요'],
    chat: ['제 택배가 이리 잘못 왔다는데요', '송장에 302호라고 돼 있을 거예요', '어제 밤새 게임했거든요 하아암', '슬리퍼라 발 시려', '박스 색깔은 기억 안 나요', '그냥 아무거나 비슷한 거 주셔도...'],
    lines: { hit: ['아이고 잠 깨네!', '저 그냥 택배 찾으러 왔는데...'], down: ['아 바닥 차가워...'], up: ['꿈인가...'] },
    pers: { size: 0.9, guts: 0.1, style: 'flee' },
    talk(a) {
      choice(a, '잠옷 입은 이웃', '"제 택배가 여기로 잘못 왔대요. 302호요." 잠옷 바지에 슬리퍼 차림이다.', [
        { t: '문 앞 상자를 같이 뒤져 본다', sub: '잠깐 걸려요', fn: () => { P.busy = 2; P.busyLabel = '상자 뒤지는 중...'; sfx.tape(); setTimeout(() => { say(a, '아 이거다! 감사해요!! 내일 떡 돌릴게요'); next('pajama', 'tteok'); finish(a, '찾아 줌'); }, 2000); } },
        { t: '"여기 없는데요"', fn: () => { say(a, '아 그래요... 경비실 가 볼게요'); finish(a, '없음'); } },
        { t: '"아무 상자나 가져가세요"', bad: true, fn: () => { const b = W.boxes.find((x) => !x.parcel && !x.onPile && x.mesh.position.z < 2 && x.p); if (b) { WO.removeBox(b); next('pajama', 'lost'); } say(a, '오 감사합니다~ 이거 비슷하네'); finish(a, '아무거나 줌'); } },
      ]);
    },
    ignored(a) { say(a, '다들 바쁘시구나... 하아암'); finish(a, '무시'); },
  },
  // 8. 술 취해 들어와 소파에서 자려는 아저씨
  drunk: {
    name: '술 취한 아저씨', model: 'boss', colors: { Suit: '#5c636e', Tie: '#c92a2a', White: '#e8e2d0' }, gait: 'sway', speed: 0.95, spot: [-1.0, 9.2], patience: 50,
    props: [['bottle']],
    enter: ['어이~ 여기 노래방 아니야?', '끅... 문 열렸네?'],
    chat: ['나 안 취했어 끅', '여기 소파 있지? 소파...', '우리 부장 놈이 말이야...', '한 잔만 더 하고 갈게', '물... 물 좀...'],
    lines: { hit: ['어어? 누구야!', '끅 아파...'], down: ['드르렁...'], up: ['여기 어디야...'], carry: ['어어 나 날아간다~'], out: ['아 시원하다... 여기서 잘게'] },
    pers: { size: 1.1, guts: 0.3, style: 'flee' },
    arrive(a) {
      a.goto(-0.5, 10.6, () => { a.ry = a.tRy = Math.PI / 2; a.pos.set(-0.5, 0, 10.55); BR.setLying(a, true, 0.45); a.data.sleep = true; say(a, '아 푹신하다... 드르렁', 3); });
    },
    tick(a, dt) {
      if (!a.data.sleep || a.data.done) return;
      a.data.zz = (a.data.zz || 0) - dt; if (a.data.zz <= 0) { a.data.zz = U.rand(4, 7); a.say(U.pick(['드르렁...', 'Zzz...', '음냐 부장님...', '끄응']), 2.4); if (Math.hypot(P.x - a.pos.x, P.z - a.pos.z) < 8) sfx.snore(); }
      const b = N.byId.boss;
      if (!a.data.bossSaw && b && b.root.visible && G.flags.bossIn && Math.hypot(b.pos.x - a.pos.x, b.pos.z - a.pos.z) < 6) { a.data.bossSaw = true; b.say('창고에 웬 아저씨가 자고 있냐!!', 3, true); ST.stat('trust', -4, '취객 방치'); }
    },
    talk(a) {
      choice(a, '창고 소파에서 자는 아저씨', '술 냄새가 진동한다. 코를 골며 소파를 다 차지하고 있다. 누워 있으면 E로 들어서 옮길 수도 있어요.', [
        { t: '흔들어 깨운다', fn: () => { a.data.sleep = false; BR.wakeUp(a); say(a, '아 왜애... 알았어 간다 가'); a.data.done = true; } },
        { t: '물 한 잔 갖다 드린다', fn: () => { a.data.sleep = false; BR.wakeUp(a); say(a, '아이고 내가 왜 여기... 미안합니다. 우리 딸 인형 하나 살게요'); sell(['plush']); ST.stat('trust', 2); a.data.done = true; } },
      ]);
    },
    recover(a) { if (a.data.thrownOut) { BR.setLying(a, true, 0.12); a.say('여기도 좋네... 드르렁', 3); finish(a, '길바닥'); return; } finish(a, a.data.how || '깸'); },
    kicked(a) { a.data.thrownOut = true; ST.stat('trust', 1, '취객 처리'); },
    kick(a) { a.data.sleep = false; BR.wakeUp(a); say(a, '알았어 알았어... 끅'); a.data.done = true; },
    ignored(a) { a.data.sleep = false; BR.wakeUp(a); say(a, ['어... 여기 어디야', '아이고 한숨 잘 잤다'], 2.6); a.data.done = true; },
  },
  // 9. 앵무새를 데려와 진열대를 쑥대밭 만드는 손님
  parrot: {
    name: '앵무새 손님', model: 'dress', colors: { Red: '#ff9f1c', LimeGreen: '#2ec4b6', Gold: '#ffbf69' }, speed: 1.2, spot: [4.6, 1.4], patience: 30,
    props: [['hat']],
    enter: ['우리 초코도 같이 들어가도 되죠? 얘 착해요', '초코야 인사해야지'],
    chat: ['초코야 그거 아니야~', '얘가 원래 이런 애가 아닌데', '어머 어머 초코야!', '사람은 안 물어요 물건만 물어요', '초코가 괴짜몬 좋아하거든요', '초코야 내려와 엄마한테 와'],
    lines: { hit: ['어머 지금 뭐 하는 거예요!', '초코 놀라잖아요!'], down: ['초코야 엄마 쓰러졌어!'], up: ['동물 학대로 신고할 거예요'] },
    pers: { size: 0.95, guts: 0.3, style: 'flee' },
    arrive(a) { PARROT = makeParrotFor(a); idle(a); },
    talk(a) {
      choice(a, '앵무새가 진열대를 쑥대밭으로', '초록 앵무새가 진열대를 날아다니며 굿즈를 떨어뜨린다. 주인은 "애가 원래 안 그래요"만 반복한다.', [
        { t: '탕비실 과자로 꾄다', fn: () => { const s = W.slots.find((x) => x.zone === 'pan' && x.p === 'snack' && x.n > 0); if (!s) { UI.toast('탕비실에 과자가 없어요', 'bad'); return; } WO.slotSet(s, 'snack', s.n - 1); if (PARROT) (PARROT.mode = 'home', PARROT.t = 0); say(a, '어머 초코가 과자를 좋아하는 걸 어떻게 아셨어요?'); sell(['keyring']); ST.stat('trust', 2); finish(a, '과자로 꾐'); } },
        { t: '"새 데리고 나가 주세요"', fn: () => { if (Math.random() < 0.5) { if (PARROT) (PARROT.mode = 'home', PARROT.t = 0); say(a, '흥 초코야 가자. 여기 별로다'); finish(a, '데리고 나감'); } else say(a, '애가 원하면 가는 거예요~'); } },
      ]);
    },
    ignored(a) { if (PARROT) (PARROT.mode = 'home', PARROT.t = 0); say(a, '초코야 가자~ 오늘 재밌었지?'); finish(a, '무시'); },
  },
  // 10. 한국어 못하는 관광객
  tourist: {
    name: '관광객', model: 'woman', colors: { White: '#fff3a0', Orange: '#2ec4b6', Hair_Brown: '#c98a3b' }, gait: 'gawk', speed: 1.2, gentle: true, spot: [-1.4, 1.8], patience: 30,
    props: [['backpack', 0xe8590c], ['map']],
    enter: ['Hello~! 아뇽하세요!', 'Wow, Gekko-mon shop!'],
    chat: ['This one... how much?', 'Kawaii~! 이거 이거!', 'Is this the famous YouTube boss?', 'Photo okay? 사진 OK?', 'Ummm... card? 카드 되나요?', 'So cute! I buy for my sister'],
    lines: { hit: ['Ouch! What?!', 'Why?! 왜요?!'], down: ['Help! 헬프!'], up: ['Police! 폴리스!'], flee: ['No no no!'] },
    pers: { size: 0.95, guts: 0.15, style: 'flee' },
    arrive(a) { a.goto(2.9, 2.0, () => { a.face(2.35, 2.6); setTimeout(() => { if (!a.gone && !a.data.done) idle(a); }, 4000); }); },
    talk(a) {
      choice(a, '말이 안 통하는 관광객', '"This one, how much? 이거 얼마?" 지도를 펄럭이며 손짓을 한다.', [
        { t: '손가락으로 가격을 보여 준다', fn: () => { sell(['acryl', 'keyring', 'plush']); say(a, 'Thank you! 감사합니다!'); ST.stat('hype', 2); finish(a, '손짓'); } },
        { t: '번역기 앱을 켠다', sub: '조금 걸려요', fn: () => { G.t += 8; say(a, '"사장님 유명해요?" Oh, really?'); sell(['acryl', 'rbox']); next('tourist', 'review'); finish(a, '번역기'); } },
        { t: '크게 천천히 한국어로 말한다', fn: () => { UI.say('나', '이.거.는. 만.이.천.원. 이.에.요.', 2.4); say(a, 'Sorry... bye bye~'); finish(a, '실패'); } },
        { t: '같이 셀카 찍는다', fn: () => { sfx.shutter(); ST.stat('hype', 6, '해외 SNS'); sell(['keyring']); next('tourist', 'review'); say(a, 'Yay! Thank you!!'); finish(a, '셀카'); } },
      ]);
    },
    hit(a) { if (!a.data.hurt) { a.data.hurt = true; next('tourist', 'assault'); } return null; },
    ignored(a) { say(a, 'Okay... bye'); finish(a, '무시'); },
  },
  // 11. 굿즈 진품 감정을 요구하는 덕후
  appraiser: {
    name: '감정 덕후', model: 'hoodie', colors: { Purple: '#1f1f2e', LightBlue: '#1b1b1b', White: '#d9d9d9' }, gait: 'brisk', speed: 1.2, spot: [-1.6, 1.8], patience: 32,
    props: [['gloves']],
    enter: ['실례합니다. 감정 좀 받으러 왔는데요', '여기 공식 쇼룸 맞죠? 정품 인증 되죠?'],
    chat: ['이 홀로 각도 보세요. 이상하지 않아요?', '중고로 18만 원 주고 샀거든요', '모서리 재단이 0.3미리 틀어졌어요', '루페로 봐야 보여요 이건', '공식에서 인증해 주셔야 돼요', '가품이면 판매자 신고할 거예요'],
    lines: { hit: ['카드! 카드 구겨져요!', '이거 보험 안 돼요!'], down: ['내 포카!!'], up: ['커뮤에 다 올립니다'] },
    pers: { size: 0.95, guts: 0.2, style: 'flee' },
    arrive(a) { a.data.real = Math.random() < 0.5; idle(a); },
    talk(a) {
      const clue = a.data.real ? '홀로가 각도마다 무지개색으로 번지고, 뒷면 로고가 또렷하다.' : '홀로가 은색으로만 번쩍이고, 뒷면 로고 글씨가 살짝 뭉개져 있다.';
      const right = (said) => said === a.data.real;
      choice(a, '포토카드 진품 감정', '"이 시크릿 포카 진품 맞아요?" 흰 장갑을 낀 손으로 루페를 내민다.\n' + clue, [
        { t: '"진품 맞아요"', fn: () => { if (right(true)) { say(a, '역시! 공식은 다르네요. 랜박 세 개 주세요'); sell(['rbox', 'rbox', 'rbox']); ST.stat('hype', 3); } else { say(a, '진품이요? 알겠습니다...'); next('appraiser', 'wrong'); } finish(a, '진품'); } },
        { t: '"가품이에요"', fn: () => { if (right(false)) { say(a, 'ㅠㅠ 역시... 감사합니다. 정품 사 갈게요'); sell(['rbox', 'rbox']); ST.stat('trust', 2); } else { say(a, '이게 가품이라고요? 공식이 이것도 몰라요?'); ST.stat('hype', -3, '감정 실수'); } finish(a, '가품'); } },
        { t: '사장님께 넘긴다', fn: () => { ST.msg(BOSS, '내가 그걸 어떻게 아냐. 니가 봐라'); ST.stat('trust', -1); say(a, '사장님도 모르시는구나...'); } },
      ]);
    },
    ignored(a) { say(a, '공식인데 감정도 안 해 주네'); ST.stat('hype', -1); finish(a, '무시'); },
  },
  // 12. 사장님 옛날 방송 동료 (사장님 숨어 버림)
  excolleague: {
    name: '사장님 옛 동료', model: 'dress', colors: { Red: '#a4161a', LimeGreen: '#111111', Gold: '#e8c547' }, gait: 'swagger', speed: 1.3, spot: [-1.2, 2.7], patience: 35,
    props: [['shades'], ['bag', 0x111111]],
    enter: ['진수 오빠 여기 있죠? 다 알고 왔어', '어머 간판 촌스러운 거 봐. 진수 오빠 회사 맞네'],
    chat: ['홈쇼핑 때 오빠가 나한테 빌려 간 돈 있거든', '진수 오빠 아직도 그 반짝이 정장 입고 다녀?', '방송 잘되더라? 나만 몰랐네', '오빠 나오라고 해. 나 여기서 안 가', '그 프라이팬 사건 알아? 모르지?', '인턴이죠? 고생이 많다 진짜'],
    lines: { hit: ['어머 이게 뭐야!', '진수 오빠 회사 수준 알 만하네'], down: ['어머머머!'], up: ['오빠한테 치료비 받을 거야'] },
    pers: { size: 0.95, guts: 0.5, style: 'flee' },
    arrive(a) {
      const b = N.byId.boss;
      if (b && b.root.visible && !b.data.outside) { b.data.script = true; b.say('헉... 저 누나가 왜 여기...', 2.4, true); b.standUp(); b.goto(-3.1, 13.4, () => b.faceAngle(0), { run: true }); }
      ST.msg(BOSS, '인턴!!! 나 없다고 해!!! 제발!!!');
      idle(a);
    },
    talk(a) {
      choice(a, '사장님 옛 방송 동료', '"진수 오빠 어디 있어? 15년 전에 빌려 간 돈 받으러 왔어." 사장님은 어디론가 숨어 버렸다.', [
        { t: '"사장님 지금 안 계세요"', fn: () => { say(a, '그럼 이거 전해 줘. 또 올게'); ST.msg(BOSS, '살았다... 인턴 고맙다 진짜'); ST.stat('trust', 5, '사장님 지킴'); next('excolleague', 'comment'); finish(a, '없다고 함'); } },
        { t: '사장님 계신 곳을 알려 준다', bad: true, fn: () => { const b = N.byId.boss; say(a, '찾았다 오빠!'); if (b && !b.gone) { a.goto(b.pos.x + 0.6, b.pos.z - 0.6, () => { a.face(b.pos.x, b.pos.z); b.face(a.pos.x, a.pos.z); b.say('아 누나 그게 아니라...', 2.6, true); }); } ST.stat('trust', -6, '사장님 팔아넘김'); ST.stat('hype', 10, '옛 동료 재회'); a.data.until = G.t + 6; a.data.how = '알려 줌'; } },
        { t: '같이 수다 떤다', sub: '시간이 좀 가요', fn: () => { G.t += 10; say(a, '오빠 프라이팬 방송 때 생방에서 계란 터뜨리고 울었잖아 ㅋㅋ'); G.flags.bossSecret = true; UI.toast('사장님 흑역사를 알았어요. 방송 때 쓸 수 있을지도', 'good'); finish(a, '수다'); } },
      ]);
    },
    after() { const b = N.byId.boss; if (b && b.data.script) { b.data.script = false; setTimeout(() => { if (!b.gone) BR.resume(b); }, 4000); } },
    ignored(a) { say(a, '오빠한테 전해. 도망쳐도 소용없다고'); finish(a, a.data.how || '무시'); },
  },
  // 13. 진상 손님 (말싸움이 몸싸움으로 번질 수 있음)
  yeller: {
    name: '진상 손님', model: 'casual', colors: { White: '#b02525', Red_Dark: '#111111', LightBlue: '#1f1f1f' }, gait: 'brisk', speed: 1.5, spot: [-1.8, 1.6], patience: 25, jinsang: true,
    props: [['cap', 0xb02525]],
    enter: ['야 여기 책임자 누구야!', '어이 거기 알바!'],
    chat: LINES.jinsang.argue,
    lines: LINES.jinsang,
    pers: { size: 1.1, guts: 0.95, style: 'hq' },
    talk(a) {
      const esc = () => { say(a, '너 지금 나 무시하냐?'); setTimeout(() => { if (Math.random() < 0.3) { say(a, '에이 더러워서 간다. 본사에 전화할 거야'); G.flags.hqCalls = (G.flags.hqCalls || 0) + 1; finish(a, '욕하고 감'); } else { say(a, '오늘 너 임자 만났다'); BR.attack(a, 3); a.data.onHostileEnd = (x) => { say(x, '두고 봐 내일 다시 온다'); finish(x, '싸움'); }; } }, 900); };
      choice(a, '진상 손님', '"어제 산 키링 고리가 빠졌잖아. 새 걸로 두 개 줘. 영수증? 그딴 거 없어"', [
        { t: '"새 걸로 하나 바꿔 드릴게요"', fn: () => { say(a, '두 개라고 했지! 귀 먹었어?'); setTimeout(() => UI.choice('진상 손님', '"두 개! 두 개 달라고!"', [
          { t: '두 개 준다', fn: () => { takeShow('keyring'); takeShow('keyring'); ST.stat('trust', -2, '진상한테 퍼 줌'); say(a, '진작 그럴 것이지'); finish(a, '두 개 줌'); } },
          { t: '"하나만 돼요"', bad: true, fn: esc },
        ]), 800); } },
        { t: '"영수증 없으면 안 돼요"', bad: true, fn: esc },
        { t: '사장님을 부른다', fn: () => { const b = N.byId.boss; if (b && b.root.visible && G.flags.bossIn && !b.data.outside) { b.say('고객님~ 제가 마진수입니다~', 3, true); say(a, '어? 방송 그 사람? ...아 네 그럼 됐어요'); ST.stat('trust', -1, '사장님 귀찮게 함'); finish(a, '사장님'); } else { ST.msg(BOSS, '나 없다. 니가 알아서 해'); say(a, '책임자도 없네 이 집'); } } },
      ]);
    },
    kick(a) { say(a, '뭐? 나가? 너 이리 와 봐'); BR.attack(a, 3); a.data.onHostileEnd = (x) => { say(x, '두고 봐'); finish(x, '싸움'); }; },
    ignored(a) { say(a, '이 집 장사 접어라'); G.flags.hqCalls = (G.flags.hqCalls || 0) + 1; finish(a, '무시'); },
  },
  // 14. 되팔이: 쇼룸 랜덤박스를 통째로 쓸어 담는다. 몸으로 막거나, 쓰러뜨려 들어 내보내거나, "두 개까지"라고 말한다
  scalper: {
    name: '되팔이', model: 'worker', colors: { Worker_Yellow: '#2b2f36', Worker_Vest: '#14171b', Brown: '#1f1a14' }, gait: 'brisk', speed: 1.6, spot: [0.4, 2.2], patience: 55,
    props: [['cap', 0x14171b], ['backpack', 0x1b1b1b]],
    enter: ['랜박 여기 있는 거 전부 얼마예요?', '사장님 랜박 박스째로 돼요? 현금 있어요'],
    lines: { hit: ['아 왜 밀어요! 돈 낸다니까', '손님 치는 데예요 여기?'], down: ['아 씨 내 박스!'], up: ['이거 다 찍혔어요 아시죠?'], carry: ['어어 내려 놔요! 이거 폭행이에요!'], out: ['중고장터에 여기 후기 쓴다 진짜'], back: ['아 진짜 해 보자는 거예요?'] },
    pers: { size: 1.0, guts: 0.35, style: 'flee' },
    can: () => rboxSlots(true).length > 0,
    arrive(a) { a.data.took = 0; a.data.blk = 0; a.data.from = []; scalpGo(a); },
    tick(a, dt) { scalpTick(a, dt); },
    ctx(a) { if (a.data.mode === 'pay' || a.data.mode === 'deal') return null; return { a: '"랜박은 한 사람당 두 개까지예요"', doA: () => scalpLimit(a) }; },
    talk(a) { say(a, ['아 바빠요 나중에요', '얼마 할인돼요? 열 개 넘게 사면?']); },
    hit(a, info, ko) { if (a.data.took > 0 && (ko || Math.random() < 0.4)) scalpDrop(a, ko); return null; },
    recover(a) { if (a.data.dropped) { say(a, ['아 진짜 더러워서 안 사요', '이 집 다시는 안 와']); finish(a, '쏟고 감'); } else if (a.data.mode === 'pay') { a.data.mode = ''; scalpPay(a, true); } else scalpGo(a); },
    kicked(a) { if (a.data.took > 0) scalpDrop(a, true); next('scalper', 'out'); },
    after(a, how) { if (how === '싹쓸이') next('scalper', 'sweep'); },
    ignored(a) { if (a.data.mode === 'deal' || a.data.mode === 'pay') return; if (a.data.took > 0) scalpPay(a); else { say(a, '아 랜박도 없는 집이네'); finish(a, '허탕'); } },
  },
  // 15. 방송 보고 온 열혈 팬: 사장님 사인 받겠다고 사무실 안쪽으로 들어간다. 막거나, 사장님을 모셔 오거나, 그냥 두면 사장님 의자에 앉는다
  streamFan: {
    name: '방송 보고 온 팬', model: 'punk', colors: { Pink: '#ff6fb5', Grey: '#ffe3f1' }, gait: 'bouncy', speed: 1.7, spot: [-0.8, 2.3], patience: 55,
    props: [['stick'], ['backpack', 0xff8fc7]],
    enter: ['마사장님 계세요?! 어제 방송 보고 바로 왔어요!!', '여기 맞죠? 사장님 사인 받으러 왔어요!!'],
    lines: { hit: ['악 왜 밀어요! 저 팬이에요!', '사장님 회사에서 이래도 돼요?'], down: ['꺄악 내 응원봉!'], up: ['이거 팬카페에 다 쓸 거예요'], carry: ['어어 사장님!! 살려 주세요!!'], out: ['인턴 진짜 너무해!! 다 올릴 거야!'] },
    pers: { size: 0.95, guts: 0.25, style: 'flee' },
    arrive(a) { a.data.mode = 'look'; a.data.t = 4; a.data.blk = 0; idle(a); },
    tick(a, dt) { fanTick(a, dt); },
    ctx(a) { return fanCtx(a); },
    talk(a) { say(a, FAN_CHAT); },
    hit(a) { if (!a.data.hurt) { a.data.hurt = true; next('streamFan', 'hit'); } return null; },
    recover(a) { if (a.data.hurt) { say(a, '사장님 팬을 이렇게 대해요? 다 올릴 거예요'); finish(a, '맞고 감'); } else fanGoIn(a); },
    ignored(a) {
      if (a.data.mode === 'chair') { CH.phone(a, false); say(a, '사장님 안 오시네... 그래도 인증샷은 건졌다!'); next('streamFan', 'chair'); finish(a, '의자 인증'); }
      else if (a.data.mode !== 'meet') { say(a, '다음 방송 때 또 올게요... 사장님한테 꼭 전해 주세요'); finish(a, '기다리다 감'); }
    },
  },
  // 16. 환불 아저씨: 이미 깐 랜덤박스를 들고 와 데스크에서 점점 크게 우긴다. 환불해 주거나, 버티면 결국 던지고 간다
  refundDad: {
    name: '환불 아저씨', model: 'boss', colors: { Suit: '#c8501a', Tie: '#2b2f36', White: '#e8e2d0' }, gait: 'swagger', speed: 1.25, spot: [-2.9, 1.25], patience: 55,
    props: [['cap', 0x2b2f36], ['rboxHand']],
    enter: ['어이 학생! 이거 환불해 줘', '여기 책임자 누구야? 이거 환불 좀 하자고'],
    lines: { hit: ['어어 이 자식 봐라? 손님을 쳐?', '아이고 사람 잡네!'], down: ['아이고 나 죽네!!'], up: ['이거 다 찍혔어 너 이제 끝났어'], carry: ['야 이거 안 놔?! 경찰 불러!'], out: ['이 집 다 신고한다!!'], back: ['오냐 해 보자 이거지!'], warn: ['너 몇 살이야?'] },
    pers: { size: 1.15, guts: 0.8, style: 'back' },
    arrive(a) { a.data.vol = 0; a.data.t = 1.2; a.data.mode = 'yell'; },
    tick(a, dt) { dadTick(a, dt); },
    ctx(a) { if (a.data.mode !== 'yell') return null; const pr = price('rbox'); return { a: '환불해 주기 (' + won(pr) + ')', doA: () => dadRefund(a), e: '"개봉한 건 환불 안 돼요"', doE: () => dadHold(a) }; },
    talk(a) { dadHold(a); },
    hit(a) { if (!a.data.wasHitV) { a.data.wasHitV = true; if (a.data.gawk) next('refundDad', 'hit'); } return null; },
    recover(a) { if (a.data.wasHit) { say(a, ['아이고 사람 잡네! 너 이거 다 찍혔어!', '소비자원 말고 경찰서 간다 이제']); finish(a, '맞고 감'); } else idle(a); },
    ignored(a) { if (a.data.mode === 'yell') dadThrow(a); },
  },
};

// ---------- 새 손님 셋에 쓰는 것 ----------
const standing = (a) => !a.bs || a.bs.mode === 'stand';
const near = (a, d) => Math.hypot(P.x - a.pos.x, P.z - a.pos.z) < d;
// 내가 이 사람 가는 쪽 바로 앞에 서 있나. to가 있으면 그쪽(집으러 가는 칸 등)을 앞으로 봄
function ahead(a, d, to) {
  const dx = P.x - a.pos.x, dz = P.z - a.pos.z, l = Math.hypot(dx, dz);
  if (l > d) return false; if (l < 0.4) return true;
  let fx = Math.sin(a.ry), fz = Math.cos(a.ry);
  if (to) { const tx = to.x - a.pos.x, tz = to.z - a.pos.z, tl = Math.hypot(tx, tz); if (tl > 0.01) { fx = tx / tl; fz = tz / tl; } }
  return (dx * fx + dz * fz) / l > 0.25;
}
function rboxSlots(full) { return W.slots.filter((s) => s.zone === 'show' && s.p === 'rbox' && (!full || s.n > 0)); }
function payFor(p, n, label) {
  if (n <= 0) return 0;
  const sum = charge(p, n);
  G.today.sales += sum; G.week.sales += sum; G.today.served++; G.week.served++; ST.addXp(Math.round(sum / 1000)); sfx.till();
  UI.toast(label + ' ' + won(sum), 'good');
  return sum;
}
// 구경꾼: 근처 손님과 직원이 돌아보고 한마디, 몇은 폰을 든다
function gawk(x, z, n, L) {
  const list = N.list.filter((o) => o.root.visible && !o.gone && !o.carried && !o.data.weird && !o.data.hostile && !o.data.script && !o.data.outside && (o.kind === 'fan' || o.kind === 'staff' || o.kind === 'visitor' || o.kind === 'courier') && (o.pos.z < 10) === (z < 10) && U.dist2(o.pos.x, o.pos.z, x, z) < 110)
    .sort((p, q) => U.dist2(p.pos.x, p.pos.z, x, z) - U.dist2(q.pos.x, q.pos.z, x, z)).slice(0, n);
  list.forEach((o, i) => setTimeout(() => {
    if (o.gone || o.data.hostile || o.carried) return;
    if (i < 2) bus.emit('pplFilm', o, 3.5);
    if (!o.path && !o.sitting) o.face(x, z);
    o.say(U.pick(L), 2.6, U.dist2(o.pos.x, o.pos.z, P.x, P.z) < 110);
    if (i === 0 && typeof sfx.gasp === 'function') sfx.gasp();
  }, 400 + i * 700));
  return list.length;
}
function bossHere() {
  const b = N.byId.boss;
  if (!b || b.gone || !b.root.visible || !G.flags.bossIn || b.data.outside || b.data.hostile || b.carried || b.data.script || !standing(b)) return null;
  return b;
}

// 되팔이
function scalpGo(a) {
  if (a.gone || a.data.done) return;
  const s = rboxSlots(true)[0];
  if (!s) { if (a.data.took > 0) scalpPay(a); else { say(a, '아 뭐야 랜박 다 빠졌네'); finish(a, '허탕'); } return; }
  a.data.slot = s; a.data.mode = 'go'; a.data.busy = true;
  if (a.data.from.indexOf(s) < 0) a.data.from.push(s);
  const st = s.origin.clone().addScaledVector(s.fwd, s.d / 2 + 0.55);
  a.goto(st.x, st.z, () => { if (a.data.done) return; a.face(s.origin.x, s.origin.z); a.data.mode = 'take'; a.data.t = 0.8; });
}
const SC_SHAKE = ['(상자를 흔들어 본다) 이건 가볍네', '(귀에 대 본다) 딸깍 소리 나면 아크릴이거든요', '(흔들흔들) 이거다 이거', '이 줄은 아까 누가 뒤졌네', '(무게를 잰다) 시크릿은 쪼끔 더 무겁거든요'];
const SC_BLOCK = ['아 좀 비켜 봐요', '거기 서 있으면 어떡해요?', '아 씨 손님이 물건 좀 보겠다는데', '인턴이에요? 비켜 봐요 좀'];
function scalpTick(a, dt) {
  if (a.data.done || !standing(a) || a.data.mode !== 'take') return;
  const s = a.data.slot;
  // 몸으로 막기: 내가 되팔이와 집으러 가는 칸 사이(칸 앞쪽)에 바짝 서 있으면 못 집는다. 뒤나 옆에 붙어 있기만 해선 안 막힘
  if (ahead(a, 1.0, s && s.origin)) {
    a.data.bt = (a.data.bt || 0) - dt; a.data.t = Math.max(a.data.t, 1.2);
    if (a.data.bt > 0) return;
    a.data.bt = 2.4; a.data.blk++; a.face(P.x, P.z); sfx.grumble();
    if (a.data.blk >= 3) { say(a, a.data.took ? '아 진짜 치사하게... 이거나 계산해 줘요' : '아 됐어요 딴 데 가서 사지', 2.8); ST.stat('trust', 2, '되팔이 막음'); if (a.data.took) scalpPay(a, true); else finish(a, '막힘'); return; }
    say(a, SC_BLOCK, 2.2); return;
  }
  a.data.t -= dt; if (a.data.t > 0) return;
  if (!s || s.n <= 0 || s.p !== 'rbox') { scalpGo(a); return; }
  a.face(s.origin.x, s.origin.z);
  if (!a.data.shook || Math.random() < 0.3) { a.data.shook = true; a.gesture('Interact'); sfx.placeHard(); if (near(a, 9)) say(a, SC_SHAKE, 2.2); a.data.t = 1.5; return; }
  a.data.shook = false;
  WO.slotSet(s, 'rbox', s.n - 1); a.data.took++; sfx.pick(); a.gesture('Interact');
  if (a.data.took === 2 && near(a, 14)) UI.say('나', U.pick(['저 사람 랜박을 통째로 쓸어 담는데?', '저거 되팔이 아냐? 다 가져가겠는데']), 2.6);
  if (a.data.took >= 18) { scalpPay(a); return; }
  a.data.t = U.rand(0.9, 1.4);
}
function scalpPay(a, quiet) {
  if (a.data.done || a.data.mode === 'pay') return;
  a.data.mode = 'pay'; a.data.busy = true;
  const n = a.data.took;
  if (!quiet) say(a, n >= 4 ? '계산이요. 현금이요. 영수증은 됐고' : '이거나 계산해 줘요');
  a.goto(-2.2, 1.35, () => {
    if (a.data.done) return;
    a.face(-3.6, 2.2); a.gesture('Interact');
    payFor('rbox', n, '랜덤박스 ' + n + '개');
    a.data.took = 0;
    finish(a, n >= 4 ? '싹쓸이' : '조금 삼');
  });
}
// 집은 것 되돌려 놓기 (칸이 꽉 차면 바닥에)
function scalpPut(a, n) {
  let left = n;
  for (const s of a.data.from.concat(rboxSlots())) {
    if (left <= 0) break;
    const room = WO.slotCap(s, 'rbox') - s.n; if (room <= 0) continue;
    const k = Math.min(room, left); WO.slotSet(s, 'rbox', s.n + k); left -= k;
  }
  for (let i = 0; i < left; i++) bus.emit('dropItem', 'rbox', a.pos.x + U.rand(-0.4, 0.4), a.pos.z + U.rand(-0.3, 0.3));
}
function scalpLimit(a) {
  if (a.data.limitSaid || a.data.done) return;
  a.data.limitSaid = true; a.data.mode = 'deal'; a.stop(); a.face(P.x, P.z);
  UI.say('나', '랜박은 한 사람당 두 개까지예요', 1.8);
  say(a, ['아 왜요? 돈 낸다니까요', '두 개요? 장난해요? 나 차 끌고 왔는데', '그런 게 어딨어요 아까는 말 안 했잖아요'], 2.6);
  setTimeout(() => {
    if (a.gone || a.data.done || !standing(a)) return;
    if (a.data.took > 2) { scalpPut(a, a.data.took - 2); a.data.took = 2; }
    while (a.data.took < 2 && takeShow('rbox') === 'rbox') a.data.took++;
    if (!a.data.took) { say(a, '랜박도 없는 집이 뭘 두 개까지래'); finish(a, '허탕'); return; }
    say(a, Math.random() < 0.35 ? '알았어요. 내일 친구들이랑 두 개씩 사면 되지 ㅋ' : '아 두 개 갖고 뭘 하라고... 이거나 줘요', 2.8);
    if (Math.random() < 0.35) next('scalper', 'friends');
    ST.stat('trust', 3, '되팔이 막음');
    scalpPay(a, true);
  }, 1700);
}
// 쓰러지거나 들려 나가면 가방에서 랜박이 쏟아진다
function scalpDrop(a, all) {
  const n = all ? a.data.took : Math.min(a.data.took, U.ri(1, 2)); if (n <= 0) return;
  a.data.took -= n; a.data.dropped = true;
  for (let i = 0; i < Math.min(n, 8); i++) bus.emit('dropItem', 'rbox', a.pos.x + U.rand(-0.5, 0.5), a.pos.z + U.rand(-0.4, 0.4));
  if (n > 8) scalpPut(a, n - 8);
  sfx.thud(); UI.toast(n > 2 ? '가방에서 랜덤박스가 우르르 쏟아졌어요' : '랜덤박스가 떨어졌어요', 'good');
  if (all) ST.stat('trust', 2, '되팔이 쫓아냄');
}

// 방송 보고 온 팬
const FAN_CHAT = ['방송에서 보던 선반이다!! 실물이다!!', '어제 사장님이 시크릿 뜰 때 소리 지른 거 열 번 돌려 봤어요', '사장님 사인 딱 한 장만요 진짜로', '저 응원봉도 만들어 왔어요 보세요', '사장님 오늘 출근하셨죠? 방송 의상 입고 계세요?', '인턴님도 방송에 손만 나왔잖아요! 그 손이다!'];
const FAN_BLOCK = ['아 좀만 비켜 주세요 딱 일 분이면 돼요', '저 사장님 얼굴만 보고 나올게요!', '에이 인턴님 한 번만요 네?', '왜 막아요? 저 진짜 팬인데!'];
const FAN_CHAIR = ['(찰칵) 사장님 의자 인증 완료', '여기 앉아서 방송 보시는구나...', '사장님 오실 때까지 안 일어날 거예요', '(찰칵 찰칵) 각도 좋다', '이 쿠션 방송에서 본 거다!!'];
const HS_HI = ['자 고객님~ 직접 찾아와 주신 우리 VIP 고객님! 네 제가 바로 그 마진수입니다~', '어머 고객님! 실물이 더 낫죠? 지금 이 얼굴 마지막 구성입니다~', '자 여러분 아니 고객님! 오늘 방송에 없던 특별 구성, 사장 실물 들어갑니다~'];
const HS_SIGN = ['자 지금 이 사인 딱 한 장! 다시는 없는 구성이에요! 콜 수 터집니다~', '사인 들어갑니다~ 받으신 고객님 평생 소장 각입니다!', '이 사인 중고장터에 올리시면 안 됩니다 고객님~ 아시죠?'];
function bossSpot() { const s = W.spots.bossSeat; return { x: s.x + 0.9, z: s.z - 0.2 }; }
function fanGoIn(a) {
  if (a.gone || a.data.done) return;
  a.data.mode = 'in'; a.data.busy = true;
  const b = bossHere();
  const seatB = b && b.sitting && b.sitting.seat === W.spots.bossSeat;
  const t = b && !seatB ? { x: b.pos.x + 0.7, z: b.pos.z - 0.5 } : bossSpot();
  a.goto(t.x, t.z, () => fanArrive(a));
}
function fanArrive(a) {
  if (a.gone || a.data.done) return;
  const b = bossHere();
  if (b && Math.hypot(b.pos.x - a.pos.x, b.pos.z - a.pos.z) < 3) { fanMeet(a, 'reached'); return; }
  const seat = W.spots.bossSeat, bb = N.byId.boss;
  if (bb && !bb.gone && bb.root.visible && bb.sitting && bb.sitting.seat === seat) { fanWait(a, '사장님 바쁘신가 보다... 저 앞에서 기다릴게요'); return; }
  a.sit(seat, false); a.data.mode = 'chair'; a.data.t = 3; CH.phone(a, true);
  say(a, '꺄 사장님 의자다!! 인증샷 찍어야지', 3); sfx.shutter();
  if (near(a, 12)) UI.say('나', '저 사람 사장님 의자에 앉았는데?', 2.2);
}
function fanTick(a, dt) {
  const m = a.data.mode;
  if (a.data.done || !standing(a) || m === 'meet') return;
  a.data.t -= dt;
  if (m === 'look' || m === 'wait') {
    if (a.data.t > 0) return;
    if (m === 'look') { say(a, '사장님 안쪽에 계시죠? 잠깐 들어갈게요~', 2.6); fanGoIn(a); return; }
    a.data.t = U.rand(6, 9); if (near(a, 8)) say(a, FAN_CHAT, 2.6);
    return;
  }
  if (m === 'chair') {
    if (a.data.t <= 0) { a.data.t = U.rand(5, 8); sfx.shutter(); if (near(a, 10)) say(a, FAN_CHAIR, 2.4); }
    const b = bossHere();
    if (b && Math.hypot(b.pos.x - a.pos.x, b.pos.z - a.pos.z) < 3.5) fanMeet(a, 'chair');
    return;
  }
  if (m === 'blocked') {
    if (a.data.t > 0) return;
    if (a.data.blk >= 3) { fanWait(a, '알았어요 알았어요... 그럼 여기서 기다릴게요. 사장님 나오시면 꼭 불러 주세요'); return; }
    fanGoIn(a); return;
  }
  if (m === 'in') {
    // 가는 길 앞을 몸으로 막으면 멈춘다
    if (a.path && ahead(a, 1.1)) {
      a.stop(); a.face(P.x, P.z); a.data.blk++; a.data.mode = 'blocked'; a.data.t = 1.8; sfx.grumble();
      say(a, FAN_BLOCK, 2.2);
      return;
    }
    if (a.data.t <= 0) { a.data.t = U.rand(5, 8); if (near(a, 8)) say(a, ['사장님~ 저 왔어요~', '어디 계세요 사장님?', '여기가 사무실이구나!! 방송 그 벽이다!'], 2.2); }
    const b = bossHere();
    if (b && Math.hypot(b.pos.x - a.pos.x, b.pos.z - a.pos.z) < 2.2) fanMeet(a, 'reached');
  }
}
function fanWait(a, ln) {
  a.data.mode = 'wait'; a.data.t = U.rand(6, 9); a.data.busy = true;
  if (ln) say(a, ln, 3);
  a.goto(-1.6, 2.6, () => { a.data.busy = false; a.face(P.x, P.z); });
}
function fanCtx(a) {
  const m = a.data.mode;
  if (m === 'meet' || m === 'call') return null;
  const call = { a: '"사장님 모셔 올게요"', doA: () => fanCall(a) };
  if (m === 'chair') return { a: '"거기 사장님 자리예요"', doA: () => { CH.phone(a, false); say(a, '아 한 장만 더... 알았어요 알았어'); a.standUp(); next('streamFan', 'chair'); finish(a, '일으킴'); }, e: call.a, doE: call.doA };
  if (m === 'wait') return call;
  return { a: call.a, doA: call.doA, e: '"여기부터는 직원만 들어가요"', doE: () => fanStop(a) };
}
function fanStop(a) {
  UI.say('나', '여기부터는 직원만 들어갈 수 있어요', 1.8);
  a.stop(); a.face(P.x, P.z);
  if (a.data.blk >= 2 || Math.random() < 0.5) fanWait(a, '아 네... 죄송해요. 그럼 여기서 기다릴게요');
  else { a.data.blk++; a.data.mode = 'blocked'; a.data.t = 2.2; say(a, '에이 일 분이면 되는데~ 금방 나올게요!', 2.4); }
}
function fanCall(a) {
  const b = bossHere();
  UI.say('나', '사장님 모셔 올게요. 여기 계세요', 1.6);
  if (!b) {
    ST.msg(BOSS, '나 밖이다. 사인은 다음 방송 때 해 준다고 해라. 그리고 키링 하나 팔아');
    CH.phone(a, false); if (a.sitting) a.standUp();
    say(a, '아 사장님 안 계세요? ㅠㅠ 그럼 키링이라도 살게요', 2.8); sell(['keyring']); next('streamFan', 'miss'); finish(a, '사장님 없음');
    return;
  }
  a.data.mode = 'call'; a.stop();
  b.data.script = true; b.standUp(); b.say(U.pick(['뭐? 팬? 지금 나간다!', '팬이 왔다고? 머리 괜찮냐 나?']), 2.4, true);
  b.goto(a.pos.x + 0.8, a.pos.z + 0.3, () => fanMeet(a, 'called'), { run: true });
  setTimeout(() => { if (!a.gone && !a.data.done && a.data.mode === 'call') fanMeet(a, 'called'); }, 14000);
}
function fanMeet(a, how) {
  if (a.data.done || a.data.mode === 'meet') return;
  const b = N.byId.boss; if (!b || b.gone) { fanWait(a); return; }
  a.data.mode = 'meet'; a.data.busy = true; a.stop(); CH.phone(a, false);
  b.data.script = true; b.stop(); b.standUp();
  b.face(a.pos.x, a.pos.z); a.face(b.pos.x, b.pos.z);
  if (how === 'chair') b.say('어? 누구세요? 내 의자에... 아 팬이세요? 고객님 그 의자 착석감 어떠십니까~ 제가 직접 고른 쿠션입니다!', 3.6, true);
  else b.say(U.pick(HS_HI), 3.4, true);
  setTimeout(() => { if (!a.gone) { if (a.sitting) a.standUp(); a.face(b.pos.x, b.pos.z); say(a, ['꺄아악 사장님 실물!!! 방송이랑 똑같아요!!', '사장님 목소리 진짜 그대로다 미쳤다', '저 사장님 짤로 폰 배경 해 놨어요!!'], 3); sfx.ooh(); } }, 1600);
  setTimeout(() => { if (b.gone) return; b.gesture('Interact'); b.say(U.pick(HS_SIGN), 3.2, true); sfx.label(); }, 4200);
  setTimeout(() => {
    if (!a.gone && !a.data.done) {
      say(a, '평생 간직할게요!! 랜박도 두 개 살게요!!', 3);
      sell(['rbox', 'rbox', 'keyring']);
      ST.stat('hype', 5, '팬 사인회');
      if (how === 'called') { ST.stat('trust', 3, '팬을 사장님께 안내'); next('streamFan', 'sign'); }
      else { ST.stat('trust', -2, '팬이 사장님 방까지 들어감'); if (!b.gone) setTimeout(() => { if (!b.gone) b.say(how === 'chair' ? '인턴! 내 의자에 아무나 앉히지 마라. 쿠션 꺼진다' : '인턴! 손님을 안쪽까지 들이면 어떡하냐', 3, true); }, 2600); next('streamFan', how === 'chair' ? 'chair' : 'reached'); }
      finish(a, '사인');
    }
    setTimeout(() => { if (!b.gone) { b.data.script = false; BR.resume(b); } }, 3000);
  }, 7400);
}

// 환불 아저씨
const DAD_YELL = [
  ['이거 봐. 다 깠는데 일반만 세 개야. 이게 말이 돼?', '시크릿 나온다며. 방송에서 그랬잖아'],
  ['아니 환불이 왜 안 돼? 내가 돈을 냈는데!', '학생 말고 사장 나오라 그래. 사장!'],
  ['아 씨 사람 말을 안 듣네? 장사를 이렇게 해?', '여러분! 이 집 깐 거 환불 안 해 줍니다! 다 들으세요!'],
  ['내가 이 동네 삼십 년 살았어! 소비자원에 싹 다 넣는다!', '미친 거 아냐? 구천구백 원이 장난이야?!'],
];
const DAD_LOOK = ['뭐야 저 아저씨 왜 저래', '와 목소리 봐 미쳤다', '찍어 찍어 이거 각이다', '깐 걸 환불해 달래 ㅋㅋㅋ', '아 씨 깜짝이야', '인턴 불쌍하다 진짜', '저 아저씨 어제 딴 가게에서도 저랬대'];
function dadTick(a, dt) {
  if (a.data.done || !standing(a) || a.data.mode !== 'yell') return;
  a.data.t -= dt; if (a.data.t > 0) return;
  dadUp(a);
}
// 한 단계 더 크게
function dadUp(a) {
  const v = a.data.vol;
  if (v >= DAD_YELL.length) { dadThrow(a); return; }
  a.data.vol = v + 1; a.data.t = U.rand(5, 6.5);
  if (!a.path) a.face(P.x, P.z);
  a.say(U.pick(DAD_YELL[v]), 3, true);
  if (v >= 1) sfx.grumble();
  if (v >= 2) a.gesture(v === 3 ? 'Interact' : 'Wave');
  if (v === 3) sfx.thud();
  if (v === 2) {
    a.data.gawk = gawk(a.pos.x, a.pos.z, 3, DAD_LOOK);
    ST.stat('hype', -2, '데스크 고성');
    if (!near(a, 9)) UI.say('', '데스크 쪽에서 고함 소리가 들린다', 2.2);
  }
  if (v === 3) {
    const b = bossHere();
    if (b && Math.hypot(b.pos.x - a.pos.x, b.pos.z - a.pos.z) < 12) b.say('밖에 왜 이렇게 시끄러워! 인턴 뭐 하냐!', 2.8, true);
    else ST.msg(BOSS, '데스크 무슨 일이냐? CCTV에 웬 아저씨가 소리 지르는 게 보인다. 알아서 정리해');
  }
}
function dadHold(a) {
  if (a.data.mode !== 'yell') return;
  UI.say('나', U.pick(['개봉하신 건 환불이 안 돼요', '규정이라서요. 죄송합니다', '다 뜯으신 건 저희도 어쩔 수가 없어요']), 1.8);
  a.data.held = true; a.data.t = 0.7;
}
function dadRefund(a) {
  if (a.data.mode !== 'yell') return;
  a.data.mode = 'done';
  const pr = price('rbox');
  G.today.sales -= pr; G.week.sales -= pr; sfx.drawerOpen(); sfx.bill();
  UI.toast('환불 -' + won(pr), 'bad');
  say(a, a.data.vol >= 3 ? '거 봐 되잖아! 처음부터 해 줬으면 내가 소리를 왜 질러' : '그래 진작 그럴 것이지', 2.8);
  if (a.data.gawk) setTimeout(() => gawk(a.pos.x, a.pos.z, 1, ['어? 깐 것도 환불돼요? 저도 해 줘요', '헐 해 주네 ㅋㅋ 나도 까 보고 올까']), 1200);
  if (ST.watched() === 'boss') { const b = N.byId.boss; if (b) b.say('인턴 너 지금 깐 걸 환불해 줬냐? 그럼 다들 까 보고 환불하러 온다!', 3.2, true); ST.stat('trust', -4, '깐 박스 환불'); }
  else next('refundDad', 'paid');
  finish(a, '환불');
}
// 버티면 결국 빈 상자를 던지고 간다
function dadThrow(a) {
  if (a.data.done || a.data.mode === 'throw') return;
  a.data.mode = 'throw'; a.face(P.x, P.z);
  say(a, ['에라이 이딴 거 너나 가져!', '아 씨 더러워서 안 산다! 옜다!'], 2.6);
  setTimeout(() => {
    if (a.gone || !standing(a)) { if (!a.gone) finish(a, '버팀'); return; }
    a.gesture('Punch_Right'); sfx.swing(true);
    if (a.data.handBox && a.data.handBox.parent) a.data.handBox.parent.remove(a.data.handBox);
    CH.npcThrow(a, WO.makeLitterMesh('box'), 'trash', P.x, 1.35, P.z, { data: { litter: 'box' }, m: 0.3 });
    if (a.data.gawk) gawk(a.pos.x, a.pos.z, 2, ['헐 던졌어', '와 미쳤다 진짜 던지네', '찍었어? 찍었지?']);
    next('refundDad', 'held');
    setTimeout(() => { if (!a.gone) say(a, '별점 하나도 아까워 이 집은!', 2.4); finish(a, '던지고 감'); }, 700);
  }, 900);
}
// 염탐꾼 진열대 돌기
function tour(a) { const ss = W.slots.filter((s) => s.zone === 'show'); const s = U.pick(ss); if (!s) return; const st = s.origin.clone().addScaledVector(s.fwd, s.d / 2 + 0.55); a.goto(st.x, st.z, () => a.face(s.origin.x, s.origin.z)); }
// 도망
function run(a) { a.data.run = true; a.data.busy = true; say(a, '나 간다!', 1.6); const st = U.pick(W.spots.street); a.goto(st[0], st[1], () => { if (a.data.caught) return; UI.toast('손님이 도망쳤어요', 'bad'); a.remove(); finish(a, '도망'); endEvent(a); }, { run: true }); }
function caught(a, ln) { a.data.caught = true; a.data.stole = 0; say(a, ln); ST.stat('trust', 4, '도둑 잡음'); UI.toast('훔친 포토카드를 돌려받았어요', 'good'); finish(a, '잡힘'); }

// ---------- 앵무새 ----------
function makeParrotFor(a) {
  const p = makeParrot(); p.owner = a; p.mode = 'perch'; p.t = 0; p.next = 3; p.from = new THREE.Vector3(); p.to = new THREE.Vector3(); p.slot = null; p.knocks = 0;
  p.g.position.copy(a.root.position); p.g.position.y = 1.55; R.scene.add(p.g); return p;
}
// 던진 게 앵무새 쪽으로 가면 놀라서 주인한테 돌아감 (절대 안 맞음)
bus.on('playerThrew', (pos, vel) => {
  const p = PARROT; if (!p || p.mode === 'perch' || p.mode === 'scared') return;
  const dx = p.g.position.x - P.x, dz = p.g.position.z - P.z; const d = Math.hypot(dx, dz); if (d > 8) return;
  const vl = Math.hypot(vel.x, vel.z) || 1; if ((dx * vel.x + dz * vel.z) / (d * vl) < 0.6) return;
  p.mode = 'scared'; p.t = 0; p.from.copy(p.g.position); p.dur = 0.9; sfx.squawk(); UI.say('초코', '살려 줘! 살려 줘!', 1.6);
  const a = p.owner; if (a && !a.data.done) { say(a, '우리 초코한테 뭘 던져요!!', 2.6); BR.riot(1, '앵무새 놀라게 함'); finish(a, '새한테 던짐'); }
});
const PSQ = ['인턴 바보!', '사장님 노잼!', '계산해! 계산해!', '월급 루팡!', '초코 예뻐!', '퇴근! 퇴근!'];
function updateParrot(dt) {
  const p = PARROT; if (!p) return;
  const a = p.owner; p.t += dt;
  const flap = Math.sin(performance.now() / 45) * (p.mode === 'perch' ? 0.1 : 0.9);
  p.wl.rotation.z = flap; p.wr.rotation.z = -flap;
  if (p.body) { const fly = p.mode !== 'perch' && p.mode !== 'sit'; p.body.rotation.z = flap * 0.2; p.body.rotation.x += ((fly ? 0.45 : 0) - p.body.rotation.x) * Math.min(1, dt * 8); }
  const shoulder = () => new THREE.Vector3(a.root.position.x + Math.cos(a.ry) * 0.18, 1.5 * (a.root.scale.y || 1), a.root.position.z - Math.sin(a.ry) * 0.18);
  if (p.mode === 'perch') {
    p.g.position.copy(shoulder()); p.g.rotation.y = a.ry;
    if (a.data.done || a.gone) return;
    p.next -= dt;
    if (p.next <= 0) { const ss = W.slots.filter((s) => s.zone === 'show' && s.n > 0); if (ss.length) { p.slot = U.pick(ss); p.from.copy(p.g.position); p.to.copy(p.slot.origin); p.to.y += 0.25; p.mode = 'fly'; p.t = 0; p.dur = Math.max(0.8, p.from.distanceTo(p.to) / 3.5); sfx.squawk(); } p.next = U.rand(4, 7); }
  } else if (p.mode === 'fly' || p.mode === 'home' || p.mode === 'scared') {
    const home = p.mode !== 'fly';
    if (home) { p.to.copy(shoulder()); if (!p.dur || p.t < dt * 1.5) p.from.copy(p.g.position); }
    const k = Math.min(1, p.t / (p.dur || 1));
    p.g.position.lerpVectors(p.from, p.to, k); p.g.position.y += Math.sin(k * Math.PI) * 0.8;
    p.g.rotation.y = Math.atan2(p.to.x - p.from.x, p.to.z - p.from.z);
    if (k >= 1) {
      if (!home && p.slot) {
        if (CH.dropSlotItem(p.slot, new THREE.Vector3(U.rand(-1, 1), 0, U.rand(-1, 1)))) { p.knocks++; sfx.squawk(); if (Math.hypot(P.x - p.g.position.x, P.z - p.g.position.z) < 9) UI.say('초코', U.pick(PSQ), 1.8); if (p.knocks % 2 === 0 && !a.data.done) say(a, C.parrot.chat, 2.4); }
        p.mode = 'sit'; p.t = 0; p.sitT = U.rand(1.5, 3);
      } else { p.mode = 'perch'; p.t = 0; }
    }
  } else if (p.mode === 'sit') {
    p.sitT -= dt; if (p.sitT <= 0) { p.mode = 'home'; p.t = 0; p.dur = 1.1; }
  }
}

// ---------- 매 프레임, 하루 ----------
export function talk(a) {
  if (!a || !a.data.weird) return false;
  const d = C[a.data.weird];
  if (a.data.done) { say(a, ['이제 갈게요', '볼일 다 봤어요'], 1.8); return true; }
  if (!d || !d.talk) { say(a, '...', 1.2); return true; }
  if (!a.bs || a.bs.mode === 'stand') a.face(P.x, P.z);
  d.talk(a);
  return true;
}
bus.on('weirdTalk', (a) => talk(a));
export function update(dt) {
  updateParrot(dt);
  const a = CUR; if (!a) return;
  if (a.gone) { endEvent(a); return; }
  const d = C[a.data.weird];
  if (d && d.tick) d.tick(a, dt);
  if (a.data.done) { if (a.data.how === '알려 줌') return; if (!a.path && (!a.bs || a.bs.mode === 'stand') && !a.data.leaving) { a.data.leaving = true; walkAway(a); } return; }
  // 혼잣말 (가까이 있을 때만 보임)
  a.data.chatT -= dt;
  if (a.data.chatT <= 0 && d && d.chat && !a.data.sleep) { a.data.chatT = U.rand(5.5, 8.5); a.say(U.pick(d.chat), 2.8, Math.hypot(P.x - a.pos.x, P.z - a.pos.z) < 7); }
  if ((G.t || 0) > a.data.until && !a.data.done && (!a.bs || a.bs.mode === 'stand' || a.data.sleep)) { if (d && d.ignored) d.ignored(a); else finish(a, '무시'); }
}
// 일주일 순서: 월요일엔 순한 손님, 겹치지 않게
// v4 새 손님 셋은 한 주 안에 꼭 오게 앞쪽(화~금 자리)에 끼운다. 옛 저장의 순서에도 아직 안 온 것만 끼운다
const NEW4 = ['scalper', 'streamFan', 'refundDad'];
function order() {
  let q = G.flags.weirdOrder;
  if (!q || !q.length) {
    const ids = Object.keys(C).filter((k) => NEW4.indexOf(k) < 0); const gentle = ids.filter((k) => C[k].gentle), rest = U.shuffle(ids.filter((k) => !C[k].gentle));
    const first = U.pick(gentle);
    q = G.flags.weirdOrder = [first].concat(U.shuffle(rest.concat(gentle.filter((k) => k !== first))));
  }
  const seen = (G.ppl && G.ppl.wSeen) || [];
  for (const id of U.shuffle(NEW4.slice())) if (q.indexOf(id) < 0 && seen.indexOf(id) < 0) q.splice(Math.min(q.length, U.ri(1, 7)), 0, id);
  // 깐 랜박 환불은 환불 아저씨 하나로 (같은 주에 비슷한 손님 둘이 오지 않게)
  const ri = q.indexOf('refund'); if (ri >= 0 && q.indexOf('refundDad') >= 0) q.splice(ri, 1);
  return q;
}
// C(v5): 주가 바뀌면 순서를 새로 짠다. 지난주에 안 온 손님부터, 지난주 손님은 뒤로(늦게 온 손님일수록 더 뒤).
// 한 주 자리가 12개라 손님이 모자라면 지난주 손님도 오지만, 지난주 끝에 온 손님이 이번 주 앞에 오지는 않는다
function newWeek() {
  const last = (G.flags.wWeek || []).filter((k, i, a) => C[k] && a.indexOf(k) === i);
  const fresh = U.shuffle(Object.keys(C).filter((k) => last.indexOf(k) < 0));
  const gentle = fresh.filter((k) => C[k].gentle), first = gentle.length ? U.pick(gentle) : null;
  const q = (first ? [first] : []).concat(fresh.filter((k) => k !== first), last);
  // 한 번도 안 온 v4 새 손님은 이번 주 앞쪽에
  const seen = (G.ppl && G.ppl.wSeen) || [];
  for (const id of NEW4) { const i = q.indexOf(id); if (i > 6 && seen.indexOf(id) < 0) { q.splice(i, 1); q.splice(U.ri(1, 6), 0, id); } }
  G.flags.weirdOrder = q; G.flags.wWeek = [];
}
bus.on('weekStart', (e) => { if (e && e.n > 1) newWeek(); });
const SLOTS = [[T(13, 30)], [T(11, 0), T(15, 30)], [T(10, 40), T(16, 20)], [T(13, 40), T(16, 40)], [T(11, 20), T(15, 30)], [T(11, 30), T(15, 40)], [T(10, 40)]];
export function onDayStart() {
  CUR = null; if (PARROT && PARROT.g.parent) PARROT.g.parent.remove(PARROT.g); PARROT = null;
  const q = order();
  for (const t of SLOTS[G.day] || []) {
    DR.at(t, 'weird', () => {
      const ids = G.flags.weirdOrder || [];
      if (G.phase !== 'work') return false;
      // 지금 올 수 없는 손님(랜박이 없을 때 되팔이 등)은 다음 손님과 자리를 바꾼다
      let i = 0; while (i < ids.length && C[ids[i]] && C[ids[i]].can && !C[ids[i]].can()) i++;
      if (i >= ids.length) return false;
      const id = ids.splice(i, 1)[0];
      if (!C[id]) return false;
      const pp = G.ppl || (G.ppl = {}); pp.wSeen = pp.wSeen || []; if (pp.wSeen.indexOf(id) < 0) pp.wSeen.push(id);
      (G.flags.wWeek || (G.flags.wWeek = [])).push(id); // C(v5): 이번 주에 온 손님 (다음 주 순서 짤 때)
      spawn(id); return null;
    }, { cue: 'door', max: 60 });
  }
  void q;
  // 어제 손님 일의 뒤따름 (하나씩 디렉터로)
  const list = (G.flags.wNext || []).splice(0);
  let k = 0;
  for (const n of list) { const fn = FOLLOW[n.id + ':' + n.kind]; if (fn) DR.at(T(9, 20) + (k++) * 15, 'wnext', () => { fn(); return 'quick'; }, { cue: 'msg' }); }
}
const FOLLOW = {
  'superfan:club': () => { ST.msg('오채린', '인턴님 팬카페에 인턴님 칭찬 글 올라왔어요 ㅋㅋ "말 끝까지 들어 주는 천사 인턴"'); ST.stat('hype', 3); },
  'superfan:sign': () => { ST.msg(BOSS, '누가 내 사인 오십 장 약속했냐? 팬카페에 공지 떴다... 해 준다 해 줘'); ST.stat('trust', -1); ST.stat('hype', 4); },
  'superfan:war': () => { ST.msg(BOSS, '팬카페 난리 났다. 인턴이 팬을 때렸다고. 너 진짜 왜 그래'); ST.stat('trust', -6); ST.stat('hype', 6, '논란도 화제'); },
  'bossfriend:fakefree': () => { ST.msg(BOSS, '쇼룸 인형 하나 빈다? 내 친구한테 줬다고? 나 그런 친구 없다'); ST.stat('trust', -5, '가짜 친구에 속음'); },
  'bossfriend:realfree': () => { ST.msg(BOSS, '내 친구한테 인형 공짜로 줬다며. ...잘했다. 걔 무섭다'); ST.stat('trust', 1); },
  'bossfriend:realkick': () => { ST.msg(BOSS, '내 친구를 쫓아냈다며? 걔가 나한테 삼십 분 동안 전화했다'); ST.stat('trust', -2); },
  'pocketer:loss': () => { ST.msg(BOSS, '쇼룸 랜덤박스가 장부보다 비는데? 어제 누가 뜯었냐'); ST.stat('sus', 6); },
  'spy:copy': () => { ST.msg(BOSS, '길 건너 굿즈팩토리가 우리 아크릴 그대로 베꼈다. 누가 사진 찍게 뒀냐'); ST.stat('trust', -5, '디자인 유출'); },
  'prankster:assault': () => { ST.msg(BOSS, '"굿즈 가게 인턴 손님 폭행" 영상 조회수 오십만이다. 웃어야 될지 울어야 될지 모르겠다'); ST.stat('hype', 18, '폭행 영상 떡상'); ST.stat('trust', -5); G.flags.hqCalls = (G.flags.hqCalls || 0) + 1; },
  'pajama:tteok': () => { ST.msg('오채린', '옆 건물 분이 떡 두 상자 갖고 오셨어요! 인턴님 덕분이래요'); ST.stat('team', 4, '떡 돌림'); },
  'pajama:lost': () => { ST.msg(BOSS, '문 앞 굿즈 상자 하나 어디 갔냐? 잠옷 입은 놈이 들고 가는 게 CCTV에 찍혔던데'); ST.stat('trust', -4); },
  'tourist:review': () => { ST.msg(BOSS, '해외 여행 앱에 우리 쇼룸 후기가 올라왔다? 인턴 사진이랑. 해외 주문도 두 건 들어왔다'); ST.stat('hype', 4); bus.emit('extraOrders', 2); },
  'tourist:assault': () => { ST.msg(BOSS, '관광객 폭행 영상이 해외에서 돈다. 대사관에서 전화 올 뻔했다'); ST.stat('trust', -6); ST.stat('hype', 5); },
  'appraiser:wrong': () => { ST.msg(BOSS, '커뮤에 "공식 쇼룸이 가품을 진품이라고 했다"는 글이 떴다. 너냐?'); ST.stat('hype', -4); ST.stat('trust', -2); },
  'excolleague:comment': () => { ST.msg(BOSS, '그 누나가 내 방송 댓글에 옛날 얘기를 다 썼다... 근데 조회수는 올랐다'); ST.stat('hype', 6); },
  'scalper:sweep': () => { ST.msg(BOSS, '중고장터에 우리 랜박이 두 배 값에 쫙 깔렸다. 쇼룸 거 한 사람한테 싹 다 팔았냐? 팬카페에서 품절이라고 난리다'); ST.stat('hype', -5, '랜박 싹쓸이'); ST.stat('trust', -3); },
  'scalper:friends': () => { ST.msg('오채린', '아침부터 랜박 두 개씩만 사 가는 사람들이 계속 와요 ㅋㅋ 다들 똑같은 검은 가방이에요. 어제 그 사람 친구들인가 봐요'); ST.stat('hype', 1); },
  'scalper:out': () => { ST.msg('김 대리', '야 너 어제 되팔이 들어서 내보냈다며 ㅋㅋㅋ 중고장터에 "진수네 인턴 조심" 글 올라왔다 개웃겨'); ST.stat('hype', 3); ST.stat('team', 2); },
  'streamFan:sign': () => { ST.msg(BOSS, '어제 그 팬 사인 인증 글이 팬카페 1등이다. 구독자 늘었다. 오늘 기분 좋다'); ST.stat('hype', 5); ST.stat('trust', 2); },
  'streamFan:chair': () => { ST.msg(BOSS, '팬카페에 내 의자 인증샷이 올라왔다. 내 방까지 들어가는 동안 인턴은 뭐 했냐?'); ST.stat('trust', -4, '사장님 의자 인증샷'); ST.stat('hype', 3); },
  'streamFan:reached': () => { ST.msg(BOSS, '어제 그 팬 귀엽긴 하더라. 근데 다음부턴 안쪽까지 들이지 마라. 내가 사인 연습 좀 해 놓을게'); ST.stat('hype', 2); },
  'streamFan:miss': () => { ST.msg('최 PD', '어제 사장님 보러 왔다가 그냥 간 팬 글 봤냐? 다음 방송 때 그 팬 이름 불러 주자. 각 나온다'); ST.stat('hype', 2); },
  'streamFan:hit': () => { ST.msg(BOSS, '팬카페에 "인턴이 팬 밀쳤다" 글 떴다. 사진까지 있다. 너 진짜 왜 그래'); ST.stat('trust', -5, '팬 밀침'); ST.stat('hype', 3); },
  'refundDad:paid': () => { ST.msg(BOSS, '어제 깐 랜박 환불해 줬다며? 그 소문 나면 동네 사람 다 까 보고 환불하러 온다. 다음부턴 절대 안 돼'); ST.stat('trust', -4, '깐 박스 환불'); },
  'refundDad:held': () => { ST.msg(BOSS, '어제 그 환불 아저씨 별점 하나 박고 갔더라. 근데 잘 버텼다. 깐 걸 왜 환불해'); ST.stat('trust', 3, '환불 버팀'); ST.stat('hype', -2); },
  'refundDad:hit': () => { ST.msg(BOSS, '"굿즈 가게 인턴 아저씨랑 몸싸움" 영상 돈다. 아저씨가 먼저 소리 지른 건 다 나오더라. 그래도 하지 마라'); ST.stat('trust', -3); ST.stat('hype', 5, '몸싸움 영상'); },
};
export function current() { return CUR; }
// 새 손님 셋은 말 걸기 대신 그 손님에 맞는 버튼 한두 개 (main.js context0이 부름)
export function context(tg, h) {
  if (h || !tg || tg.t !== 'npc' || tg.dist > 2.4) return null;
  const a = tg.ref; if (!a || !a.data || !a.data.weird || a.data.done || a.gone || a.data.hostile || !standing(a)) return null;
  const d = C[a.data.weird]; if (!d || !d.ctx) return null;
  const c = d.ctx(a); if (!c) return null;
  const doA = c.doA, doE = c.doE;
  if (doA) c.doA = () => { if (!a.sitting && !a.path) a.face(P.x, P.z); doA(); };
  if (doE) c.doE = () => { if (!a.sitting && !a.path) a.face(P.x, P.z); doE(); };
  return c;
}
