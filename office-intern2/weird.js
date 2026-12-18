// 이상한 방문객(사무실판): 문 종이 울리고 한 명씩 들어온다. 저마다 생김새, 걸음, 요구, 해결법이 있다.
// 말로 응대, 무시, 쫓아내기, 던지기와 몸싸움 중 고를 수 있고 결과는 수치와 다음 날 사건으로 이어진다. 파는 일은 없다.
import { THREE, R, W, P, G, N, U, bus, PT, callAs } from './core.js';
import * as WO from './world.js';
import * as PE from './people.js';
import * as UI from './ui.js';
import * as ST from './story.js';
import * as DR from './director.js';
import * as CH from './chaos.js';
import * as BR from './brawl.js';
import { LINES } from './lines.js';
import { sfx } from './audio.js';
import { GLTFLoader } from './assets/vendor/loaders/GLTFLoader.js';

const BOSS = '마 사장';
const T = (h, m) => h * 60 + (m || 0);
const say = (a, arr, d) => { if (a && !a.gone) a.say(Array.isArray(arr) ? U.pick(arr) : arr, d || 2.8, true); };
const won = U.won;
let CUR = null;          // 지금 와 있는 손님
let PARROT = null;

// ---------- v6 무료 모델 (assets/kit, CREDITS 12번): 초록 김, 치킨, 섬유탈취제 ----------
// 받는 데 시간이 걸리므로 손님이 오기 전에 미리 받아 둔다. 아직이면 kit6이 null을 돌려주고 쓰는 쪽은 그냥 건너뛴다
const KIT6 = {};
{
  const gl = new GLTFLoader();
  for (const n of ['smoke', 'chicken', 'spray']) gl.load('assets/kit/' + n + '.glb', (g) => { KIT6[n] = g.scene; }, undefined, (e) => console.warn('kit ' + n, e));
}
const _kb6 = new THREE.Box3(), _kv6 = new THREE.Vector3();
// 모델 하나를 높이 h에 맞추고 밑은 0, 가로 가운데는 원점에. tint면 색을 바꾸고 op면 반투명
export function kit6(n, o) {
  const src = KIT6[n]; if (!src) return null;
  o = o || {};
  const inner = src.clone(true);
  if (o.tint !== undefined || o.op !== undefined) {
    inner.traverse((q) => {
      if (!q.isMesh) return;
      q.material = q.material.clone();
      if (o.tint !== undefined) q.material.color.setHex(o.tint);
      if (o.op !== undefined) { q.material.transparent = true; q.material.opacity = o.op; q.material.depthWrite = false; }
    });
  }
  const wrap = new THREE.Group(); wrap.add(inner);
  inner.updateMatrixWorld(true); _kb6.setFromObject(inner); _kb6.getSize(_kv6);
  inner.scale.multiplyScalar((o.h || 0.2) / (_kv6.y || 1));
  inner.updateMatrixWorld(true); _kb6.setFromObject(inner); _kb6.getCenter(_kv6);
  inner.position.set(-_kv6.x, -_kb6.min.y, -_kv6.z);
  wrap.traverse((q) => { if (q.isMesh) q.castShadow = o.op === undefined; });
  return wrap;
}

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
  // v6: 몰카 가방(가방 앞에 깜빡이는 빨간 불), 치킨 통, 밤샌 팬 머리 위 초록 김
  camBag(a, col) { PROP.bag(a, col); const led = new THREE.Mesh(new THREE.SphereGeometry(0.01, 6, 4), new THREE.MeshBasicMaterial({ color: 0xff2222 })); a.data.led = CH.attach(a, 'WristL', led, [0.06, -0.1, 0.045]); },
  chicken(a) { const k = kit6('chicken', { h: 0.26 }); if (k) CH.attach(a, 'WristR', k, [0, -0.17, 0.06]); else PROP.bag(a, 0xf08c00); },
  smoke(a) {
    const g = new THREE.Group();
    for (let i = 0; i < 2; i++) { const k = kit6('smoke', { h: 0.36 - i * 0.12, tint: 0x8fd14f, op: 0.55 }); if (!k) continue; k.position.set(i ? 0.11 : -0.07, i * 0.06, i ? -0.04 : 0.03); k.rotation.y = i * 2.1; g.add(k); }
    if (!g.children.length) return;
    a.data.smoke = CH.attach(a, 'Head', g, [0, headSpan(a) + 0.06, 0]);
    g.traverse((q) => { if (q.isMesh) q.castShadow = false; });
  },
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
// 회사 물건(굿즈) 하나 꺼내기: 굿즈는 창고 선반에만 있다. 꺼낸 물건 id를 돌려준다
function takeGoods(p) {
  const s = W.slots.find((x) => x.zone === 'goods' && x.n > 0 && (!p || x.p === p));
  if (!s) return null;
  WO.slotSet(s, s.p, s.n - 1); return s.p;
}
// 라운지 간식 하나 꺼내기 (옛 쇼룸 칸 'show'가 라운지 간식과 음료 칸)
function takeSnack() {
  const s = W.slots.find((x) => (x.zone === 'show' || x.zone === 'lounge') && x.n > 0);
  if (!s) return null;
  WO.slotSet(s, s.p, s.n - 1); return s.p;
}
function next(id, kind) { G.flags.wNext = G.flags.wNext || []; G.flags.wNext.push({ id, kind }); }
// o(v6): line {x, z, ry}면 문밖 줄에 세워 둔다(release가 들임). dr은 이 손님이 끝날 때 닫을 디렉터 사건 이름
function spawn(id, o) {
  const d = C[id];
  o = o || {};
  const st = o.line ? [o.line.x, o.line.z] : W.spots.street[d.right ? 1 : 0];
  const a = new PE.Agent(U.uid('wd'), d.model, { kind: 'fan', name: d.name, colors: d.colors, x: st[0], z: st[1] + (o.line ? 0 : U.rand(-0.2, 0.2)), speed: d.speed || 1.3 });
  if (d.scale) a.root.scale.setScalar(d.scale);
  a.data.weird = id; a.data.cart = []; a.state = 'weird'; a.gait = d.gait || null;
  a.data.lines = Object.assign({}, LINES.fan, d.lines || {});
  a.data.pers = d.pers || { size: 1, guts: 0.4, style: 'flee' };
  if (d.jinsang) a.data.type = 'jinsang';
  a.data.until = (G.t || 0) + (d.patience || 40); a.data.chatT = 4;
  a.data.onKicked = (x) => { if (d.kicked) d.kicked(x); finish(x, '쫓겨남'); };
  a.data.onHit = (x, info, ko) => { x.data.wasHit = true; return d.hit ? d.hit(x, info, ko) : null; };
  a.data.onRecover = (x) => { if (x.data.done) return walkAway(x); if (d.recover) d.recover(x); else if (x.data.wasHit) { say(x, ['아 진짜 어이없네', '여기 다시는 안 와요', '두고 봐요'], 2.4); finish(x, '맞고 감'); } else idle(x); };
  a.data.dr = o.dr || 'weird';
  if (o.line) { a.teleport(o.line.x, o.line.z, o.line.ry || 0); a.data.mode = 'line'; a.data.until = Infinity; a.data.thQ = true; a.data.home = { x: o.line.x, z: o.line.z, ry: o.line.ry || 0 }; }
  try { for (const p of d.props || []) { const f = PROP[p[0]]; if (f) f(a, p[1], p[2]); } } catch (e) { console.warn('prop', e); }
  CUR = a;
  if (!o.line) walkInTo(a);
  PT('event', { type: 'weird', id });
  return a;
}
function walkInTo(a) {
  const d = C[a.data.weird];
  PE.walkIn(a, d.spot[0], d.spot[1], () => { if (a.gone || a.data.done) return; say(a, d.enter, 3.2); if (d.arrive) d.arrive(a); else idle(a); });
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
  DR.done(a.data.dr || 'weird');
}
function choice(a, title, text, opts) {
  const d = C[a.data.weird];
  const all = opts.slice();
  all.push({ t: '무시한다', fn: () => { if (d.ignoreLine) say(a, d.ignoreLine, 2.4); } });
  if (!d.noKick) all.push({ t: '"나가 주세요"', bad: true, fn: () => { if (d.kick) d.kick(a); else { say(a, d.kickLine || ['아 진짜 기분 나쁘네', '두 번 다시 안 와요'], 2.6); ST.stat('hype', -1); finish(a, '말로 내보냄'); } } });
  UI.choice(title, text, all);
}

// ---------- 방문객 (사무실판) ----------
// 파는 일은 없다. 결과는 신뢰, 팀 분위기, 화제, 의심 수치와 다음 날 톡으로 돌아온다
const C = {
  // 1. 사장님 친구라며 창고 굿즈를 공짜로 가져가려는 아저씨
  bossfriend: {
    name: '사장님 친구라는 아저씨', model: 'boss', colors: { Suit: '#7a4b22', Tie: '#e8c547', White: '#f2e7c9' }, gait: 'swagger', speed: 1.1, spot: [0.9, 1.6], patience: 35, right: true,
    props: [['shades'], ['chain'], ['plush']],
    enter: ['어이 진수 있나? 내가 진수 친구야', '여기가 진수 회사구나. 쪼끄맣네'],
    chat: ['이 인형 이쁘네. 우리 손녀 갖다 줘야겠다', '진수랑 나랑 고등학교 때 같이 땡땡이 친 사이야', '돈? 친구 사이에 무슨 돈이야', '진수한테 내가 왔다고만 해', '야 너 막내지? 커피 한 잔 타 와 봐', '창고에 인형 많더만. 하나 가져간다'],
    lines: { hit: ['어어 이놈 봐라', '내가 진수 친구라니까!'], down: ['아이고 진수야!!'], up: ['진수한테 다 이른다'], out: ['진수한테 다 일러 버린다!'] },
    pers: { size: 1.1, guts: 0.3, style: 'flee' },
    arrive(a) { a.data.real = Math.random() < 0.4; takeGoods('plush'); idle(a); },
    talk(a) {
      choice(a, '사장님 친구라는 아저씨', '"진수 친구야. 창고에 있던 이 인형 그냥 가져간다?" 손에 사장님 방송 굿즈 인형이 들려 있어요.', [
        { t: '사장님께 전화로 확인한다', fn: () => { sfx.ringOnce(); setTimeout(() => {
          if (a.data.real) { ST.msg(BOSS, '어 걔 내 친구 맞아. 인형 하나 줘라. 대신 다음에 밥 한번 사라고 해'); say(a, '거봐 진수가 주라잖아'); ST.stat('trust', 2, '사장님께 확인'); finish(a, '확인함'); }
          else { ST.msg(BOSS, '그런 친구 없다. 잡아!!'); say(a, '아 그 진수가 그 진수가 아닌가?'); a.data.thief = true; a.data.busy = true; const st = W.spots.street[1]; a.goto(st[0], st[1], () => { if (a.data.done) return; ST.stat('trust', -2, '인형 들고 튐'); UI.toast('가짜 친구가 인형을 들고 튀었어요', 'bad'); a.remove(); finish(a, '도망'); endEvent(a); }, { run: true }); }
        }, 900); } },
        { t: '그냥 보내 드린다', fn: () => { next('bossfriend', a.data.real ? 'realfree' : 'fakefree'); say(a, '역시 진수 회사 사람이라 다르네'); finish(a, '공짜로 줌'); } },
        { t: '"회사 물건이라 안 돼요"', fn: () => { say(a, a.data.real ? '쩨쩨하긴. 진수한테 다 이를 거야' : '에이 그럼 됐다. 안 가져가'); bus.emit('dropItem', 'plush', a.pos.x, a.pos.z + 0.4); if (a.data.real) next('bossfriend', 'realno'); else ST.stat('trust', 1); finish(a, '내려놓고 감'); } },
      ]);
    },
    hit(a, info, ko) { if (a.data.thief && ko) { a.data.caught = true; UI.toast('가짜 친구를 잡았어요. 인형을 되찾았어요', 'good'); bus.emit('dropItem', 'plush', a.pos.x, a.pos.z); ST.stat('trust', 5, '도둑 잡음'); } return null; },
    recover(a) { if (a.data.caught) { say(a, '아 알았어 알았어 갈게'); finish(a, '잡힘'); } else if (a.data.thief) { const st = W.spots.street[1]; a.goto(st[0], st[1], () => { a.remove(); finish(a, '도망'); endEvent(a); }, { run: true }); } else idle(a); },
    kick(a) { say(a, '진수한테 다 일러 버린다!'); next('bossfriend', a.data.real ? 'realkick' : 'fakefree'); finish(a, '쫓아냄'); },
    ignored(a) { say(a, '그럼 가져간다~'); next('bossfriend', a.data.real ? 'realfree' : 'fakefree'); finish(a, '무시'); },
  },
  // 2. 견적 상담 왔다는 경쟁 회사 사람. 창고 선반과 화이트보드를 몰래 찍는다
  spy: {
    name: '견적 상담 온 사람', model: 'worker', colors: { Worker_Yellow: '#c8b58a', Worker_Vest: '#8a7350', Brown: '#4a3b2a' }, gait: 'brisk', speed: 1.7, spot: [-1.2, 2.4], patience: 32,
    props: [['shades'], ['camera']],
    enter: ['안녕하세요. 굿즈 제작 견적 좀 보러 왔어요', '잠깐 둘러봐도 되죠? 견적 내려면 봐야 해서요'],
    chat: ['(찰칵)', '이 아크릴 두께가 몇 미리지', '단가 얼마나 나오려나', '(찰칵 찰칵)', '저 화이트보드에 적힌 게 다음 신상이에요?', '굿즈 공장은 어디 써요?', '사장님 요즘 바쁘시죠? 아 아니에요'],
    lines: { hit: ['아 카메라!', '왜 이래요 견적 보러 왔는데!'], down: ['아이고 렌즈 깨졌다'], up: ['이거 손해배상 청구할 거요'] },
    pers: { size: 1.0, guts: 0.25, style: 'flee' },
    arrive(a) { a.data.shot = 0; a.data.snapT = 2; tour(a); },
    tick(a, dt) { if (a.data.done) return; a.data.snapT -= dt; if (a.data.snapT <= 0 && !a.path) { a.data.snapT = U.rand(4, 7); sfx.shutter(); a.data.shot++; a.gesture('Interact'); if (a.data.shot % 2 === 0) tour(a); } },
    talk(a) {
      choice(a, '여기저기 사진 찍는 사람', '견적 상담 왔다더니 창고 선반이랑 모니터마다 카메라를 들이대요. 목에 건 출입증 끈에 "굿즈팩토리"라는 글자가 살짝 보여요.', [
        { t: '"사무실 안은 촬영 안 돼요"', fn: () => { say(a, '견적 내려면 봐야죠. 참고용이에요'); setTimeout(() => UI.choice('견적 상담 온 사람', '"참고용으로 몇 장만 찍는 건데요?"', [
          { t: '"출입증 좀 볼게요. 굿즈팩토리시죠?"', fn: () => { say(a, '...들켰네. 그쪽 사장님한테 안부나 전해요'); ST.msg(BOSS, '굿즈팩토리 놈 잡았다며? 잘했다. 그놈들 맨날 베낀다'); ST.stat('trust', 4, '염탐꾼 잡음'); finish(a, '들킴'); } },
          { t: '"그럼 조금만 찍으세요"', fn: () => { next('spy', 'copy'); finish(a, '봐줌'); } },
        ]), 800); } },
        { t: '사장님께 알린다', fn: () => { const b = N.byId.boss; if (b && b.root.visible && !b.data.outside && G.flags.bossIn) { b.say('야!! 너 굿즈팩토리지! 나가!', 3, true); b.standUp(); b.goto(a.pos.x + 0.8, a.pos.z, () => b.face(a.pos.x, a.pos.z)); say(a, '아 큰일 났다'); ST.stat('trust', 3); a.data.busy = true; const st = W.spots.street[0]; a.goto(st[0], st[1], () => { a.remove(); finish(a, '쫓겨남'); endEvent(a); if (!b.gone) BR.resume(b); }, { run: true }); } else { ST.msg(BOSS, '잡아!!! 그놈 길 건너 굿즈팩토리다'); ST.stat('trust', 2); say(a, '아 전화하시네... 갈게요'); finish(a, '알림'); } } },
      ]);
    },
    hit(a, info, ko) { if (!a.data.camGone) { a.data.camGone = true; UI.toast('카메라가 떨어졌어요. 메모리 카드를 빼 버렸어요', 'good'); ST.stat('trust', 3); } return null; },
    recover(a) { say(a, '이거 다 손해배상이에요!'); finish(a, '맞고 감'); },
    ignored(a) { say(a, '네 잘 봤습니다~ 견적은 메일로 주세요'); next('spy', 'copy'); finish(a, '무시'); },
  },
  // 3. 잠옷 바람으로 택배 찾으러 온 옆 건물 사람
  pajama: {
    name: '잠옷 입은 이웃', model: 'casual', colors: { White: '#cfe3ff', Red_Dark: '#7fa7d9', LightBlue: '#9db8e0' }, gait: 'shuffle', speed: 0.85, gentle: true, spot: [1.3, 1.2], patience: 35,
    props: [['sleepCap']],
    enter: ['저기... 옆 건물 사는데요', '하아암... 안녕하세요'],
    chat: ['제 택배가 이리 잘못 왔다는데요', '송장에 302호라고 돼 있을 거예요', '어제 밤새 게임했거든요 하아암', '슬리퍼라 발 시려', '박스 색깔은 기억 안 나요', '그냥 아무거나 비슷한 거 주셔도...'],
    lines: { hit: ['아이고 잠 깨네!', '저 그냥 택배 찾으러 왔는데...'], down: ['아 바닥 차가워...'], up: ['꿈인가...'] },
    pers: { size: 0.9, guts: 0.1, style: 'flee' },
    talk(a) {
      choice(a, '잠옷 입은 이웃', '"제 택배가 여기로 잘못 왔대요. 302호요." 잠옷 바지에 슬리퍼 차림이에요.', [
        { t: '문 앞 상자를 같이 뒤져 본다', sub: '잠깐 걸려요', fn: () => { P.busy = 2; P.busyLabel = '상자 뒤지는 중...'; sfx.tape(); setTimeout(() => { say(a, '아 이거다! 감사해요!! 내일 떡 돌릴게요'); next('pajama', 'tteok'); finish(a, '찾아 줌'); }, 2000); } },
        { t: '"여기 없는데요"', fn: () => { say(a, '아 그래요... 경비실 가 볼게요'); finish(a, '없음'); } },
        { t: '"아무 상자나 가져가세요"', bad: true, fn: () => { const b = W.boxes.find((x) => !x.parcel && !x.onPile && x.mesh.position.z < 2 && x.p); if (b) { WO.removeBox(b); next('pajama', 'lost'); } say(a, '오 감사합니다~ 이거 비슷하네'); finish(a, '아무거나 줌'); } },
      ]);
    },
    ignored(a) { say(a, '다들 바쁘시구나... 하아암'); finish(a, '무시'); },
  },
  // 4. 술 취해 들어와 창고 소파에서 자려는 아저씨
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
      choice(a, '창고 소파에서 자는 아저씨', '술 냄새가 진동해요. 코를 골며 소파를 다 차지하고 있어요. 누워 있으면 들어서 옮길 수도 있어요.', [
        { t: '흔들어 깨운다', fn: () => { a.data.sleep = false; BR.wakeUp(a); say(a, '아 왜애... 알았어 간다 가'); a.data.done = true; } },
        { t: '물 한 잔 갖다 드린다', fn: () => { a.data.sleep = false; BR.wakeUp(a); say(a, '아이고 내가 왜 여기... 미안합니다. 나중에 음료수라도 한 박스 보낼게요'); ST.stat('trust', 2); next('drunk', 'thanks'); a.data.done = true; } },
      ]);
    },
    recover(a) { if (a.data.thrownOut) { BR.setLying(a, true, 0.12); a.say('여기도 좋네... 드르렁', 3); finish(a, '길바닥'); return; } finish(a, a.data.how || '깸'); },
    kicked(a) { a.data.thrownOut = true; ST.stat('trust', 1, '취객 처리'); },
    kick(a) { a.data.sleep = false; BR.wakeUp(a); say(a, '알았어 알았어... 끅'); a.data.done = true; },
    ignored(a) { a.data.sleep = false; BR.wakeUp(a); say(a, ['어... 여기 어디야', '아이고 한숨 잘 잤다'], 2.6); a.data.done = true; },
  },
  // 5. 앵무새를 데려와 라운지와 탕비실 선반을 쑥대밭 만드는 옆 사무실 사람
  parrot: {
    name: '앵무새 데려온 이웃', model: 'dress', colors: { Red: '#ff9f1c', LimeGreen: '#2ec4b6', Gold: '#ffbf69' }, speed: 1.2, spot: [3.2, 2.2], patience: 30,
    props: [['hat']],
    enter: ['옆 사무실인데요, 우리 초코도 같이 들어가도 되죠? 얘 착해요', '초코야 인사해야지'],
    chat: ['초코야 그거 아니야~', '얘가 원래 이런 애가 아닌데', '어머 어머 초코야!', '사람은 안 물어요 물건만 물어요', '초코가 과자 봉지 소리를 좋아하거든요', '초코야 내려와 엄마한테 와'],
    lines: { hit: ['어머 지금 뭐 하는 거예요!', '초코 놀라잖아요!'], down: ['초코야 엄마 쓰러졌어!'], up: ['동물 학대로 신고할 거예요'] },
    pers: { size: 0.95, guts: 0.3, style: 'flee' },
    arrive(a) { PARROT = makeParrotFor(a); idle(a); },
    talk(a) {
      choice(a, '앵무새가 선반을 쑥대밭으로', '초록 앵무새가 선반 위를 날아다니며 물건을 떨어뜨려요. 주인은 "애가 원래 안 그래요"만 되풀이해요.', [
        { t: '탕비실 과자로 꾄다', fn: () => { const s = W.slots.find((x) => x.zone === 'pan' && x.p === 'snack' && x.n > 0) || W.slots.find((x) => x.zone === 'pan' && x.n > 0); if (!s) { UI.toast('탕비실에 과자가 없어요', 'bad'); return; } WO.slotSet(s, s.p, s.n - 1); if (PARROT) (PARROT.mode = 'home', PARROT.t = 0); say(a, '어머 초코가 과자 좋아하는 걸 어떻게 아셨어요?'); ST.stat('trust', 2); ST.stat('team', 1); finish(a, '과자로 꾐'); } },
        { t: '"새 데리고 나가 주세요"', fn: () => { if (Math.random() < 0.5) { if (PARROT) (PARROT.mode = 'home', PARROT.t = 0); say(a, '흥 초코야 가자. 여기 별로다'); finish(a, '데리고 나감'); } else say(a, '애가 원하면 가는 거예요~'); } },
      ]);
    },
    ignored(a) { if (PARROT) (PARROT.mode = 'home', PARROT.t = 0); say(a, '초코야 가자~ 오늘 재밌었지?'); finish(a, '무시'); },
  },
  // 6. 사장님 옛날 방송 동료 (사장님 숨어 버림)
  excolleague: {
    name: '사장님 옛 동료', model: 'dress', colors: { Red: '#a4161a', LimeGreen: '#111111', Gold: '#e8c547' }, gait: 'swagger', speed: 1.3, spot: [-1.2, 2.7], patience: 35,
    props: [['shades'], ['bag', 0x111111]],
    enter: ['진수 오빠 여기 있죠? 다 알고 왔어', '어머 간판 촌스러운 거 봐. 진수 오빠 회사 맞네'],
    chat: ['홈쇼핑 때 오빠가 나한테 빌려 간 돈 있거든', '진수 오빠 아직도 그 반짝이 정장 입고 다녀?', '방송 잘되더라? 나만 몰랐네', '오빠 나오라고 해. 나 여기서 안 가', '그 프라이팬 사건 알아? 모르지?', '막내죠? 고생이 많다 진짜'],
    lines: { hit: ['어머 이게 뭐야!', '진수 오빠 회사 수준 알 만하네'], down: ['어머머머!'], up: ['오빠한테 치료비 받을 거야'] },
    pers: { size: 0.95, guts: 0.5, style: 'flee' },
    arrive(a) {
      const b = N.byId.boss;
      if (b && b.root.visible && !b.data.outside) { b.data.script = true; b.say('헉... 저 누나가 왜 여기...', 2.4, true); b.standUp(); b.goto(-3.1, 13.4, () => b.faceAngle(0), { run: true }); }
      ST.msg(BOSS, '인턴!!! 나 없다고 해!!! 제발!!!');
      idle(a);
    },
    talk(a) {
      choice(a, '사장님 옛 방송 동료', '"진수 오빠 어디 있어? 15년 전에 빌려 간 돈 받으러 왔어." 사장님은 어디론가 숨어 버렸어요.', [
        { t: '"사장님 지금 안 계세요"', fn: () => { say(a, '그럼 이거 전해 줘. 또 올게'); ST.msg(BOSS, '살았다... 인턴 고맙다 진짜'); ST.stat('trust', 5, '사장님 지킴'); next('excolleague', 'comment'); finish(a, '없다고 함'); } },
        { t: '사장님 계신 곳을 알려 준다', bad: true, fn: () => { const b = N.byId.boss; say(a, '찾았다 오빠!'); if (b && !b.gone) { a.goto(b.pos.x + 0.6, b.pos.z - 0.6, () => { a.face(b.pos.x, b.pos.z); b.face(a.pos.x, a.pos.z); b.say('아 누나 그게 아니라...', 2.6, true); }); } ST.stat('trust', -6, '사장님 팔아넘김'); ST.stat('hype', 10, '옛 동료 재회'); a.data.until = G.t + 6; a.data.how = '알려 줌'; } },
        { t: '같이 수다 떤다', sub: '시간이 좀 가요', fn: () => { G.t += 10; say(a, '오빠 프라이팬 방송 때 생방에서 계란 터뜨리고 울었잖아 ㅋㅋ'); G.flags.bossSecret = true; UI.toast('사장님 흑역사를 알았어요. 방송 때 쓸 수 있을지도', 'good'); finish(a, '수다'); } },
      ]);
    },
    after() { const b = N.byId.boss; if (b && b.data.script) { b.data.script = false; setTimeout(() => { if (!b.gone) BR.resume(b); }, 4000); } },
    ignored(a) { say(a, '오빠한테 전해. 도망쳐도 소용없다고'); finish(a, a.data.how || '무시'); },
  },
  // 7. 온라인으로 산 굿즈 고리가 빠졌다며 사무실까지 쳐들어온 고객 (말싸움이 몸싸움으로 번질 수 있음)
  yeller: {
    name: '항의하러 온 고객', model: 'casual', colors: { White: '#b02525', Red_Dark: '#111111', LightBlue: '#1f1f1f' }, gait: 'brisk', speed: 1.5, spot: [-1.8, 1.6], patience: 25, jinsang: true,
    props: [['cap', 0xb02525]],
    enter: ['야 여기 책임자 누구야!', '어이 거기 막내! 사장 나오라 그래'],
    chat: LINES.jinsang.argue,
    lines: LINES.jinsang,
    pers: { size: 1.1, guts: 0.95, style: 'hq' },
    talk(a) {
      const esc = () => { say(a, '너 지금 나 무시하냐?'); setTimeout(() => { if (Math.random() < 0.3) { say(a, '에이 더러워서 간다. 본사에 전화할 거야'); G.flags.hqCalls = (G.flags.hqCalls || 0) + 1; finish(a, '욕하고 감'); } else { say(a, '오늘 너 임자 만났다'); BR.attack(a, 3); a.data.onHostileEnd = (x) => { say(x, '두고 봐 내일 다시 온다'); finish(x, '싸움'); }; } }, 900); };
      choice(a, '항의하러 온 고객', '"인터넷으로 산 키링 고리가 빠졌잖아. 새 걸로 두 개 줘. 주문 번호? 그딴 거 몰라"', [
        { t: '"새 걸로 하나 바꿔 드릴게요"', fn: () => { say(a, '두 개라고 했지! 귀 먹었어?'); setTimeout(() => UI.choice('항의하러 온 고객', '"두 개! 두 개 달라고!"', [
          { t: '창고에서 두 개 꺼내 준다', fn: () => { takeGoods('keyring'); takeGoods('keyring'); ST.stat('trust', -2, '진상한테 퍼 줌'); say(a, '진작 그럴 것이지'); finish(a, '두 개 줌'); } },
          { t: '"하나만 돼요"', bad: true, fn: esc },
        ]), 800); } },
        { t: '"주문 번호 없으면 안 돼요"', bad: true, fn: esc },
        { t: '사장님을 부른다', fn: () => { const b = N.byId.boss; if (b && b.root.visible && G.flags.bossIn && !b.data.outside) { b.say('고객님~ 제가 마진수입니다~', 3, true); say(a, '어? 방송 그 사람? ...아 네 그럼 됐어요'); ST.stat('trust', -1, '사장님 귀찮게 함'); finish(a, '사장님'); } else { ST.msg(BOSS, '나 없다. 니가 알아서 해'); say(a, '책임자도 없네 이 회사'); } } },
      ]);
    },
    kick(a) { say(a, '뭐? 나가? 너 이리 와 봐'); BR.attack(a, 3); a.data.onHostileEnd = (x) => { say(x, '두고 봐'); finish(x, '싸움'); }; },
    ignored(a) { say(a, '이 회사 장사 접어라'); G.flags.hqCalls = (G.flags.hqCalls || 0) + 1; finish(a, '무시'); },
  },
  // 8. 방송 보고 온 열혈 팬: 사장님 사인 받겠다고 사무실 안쪽으로 들어간다. 막거나, 사장님을 모셔 오거나, 그냥 두면 사장님 의자에 앉는다
  streamFan: {
    name: '방송 보고 온 팬', model: 'punk', colors: { Pink: '#ff6fb5', Grey: '#ffe3f1' }, gait: 'bouncy', speed: 1.7, spot: [-0.8, 2.3], patience: 55,
    props: [['stick'], ['backpack', 0xff8fc7]],
    enter: ['마사장님 계세요?! 어제 방송 보고 바로 왔어요!!', '여기 맞죠? 사장님 사인 받으러 왔어요!!'],
    lines: { hit: ['악 왜 밀어요! 저 팬이에요!', '사장님 회사에서 이래도 돼요?'], down: ['꺄악 내 응원봉!'], up: ['이거 팬카페에 다 쓸 거예요'], carry: ['어어 사장님!! 살려 주세요!!'], out: ['막내 진짜 너무해!! 다 올릴 거야!'] },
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
  // 9. 점심에 고기 굽고 온 옆 사무실 양 대리: 복사기를 빌리러 왔는데 삼겹살 냄새가 진동한다. 머리 위로 초록 김이 오르고 둘레 직원이 코를 막는다.
  // 탕비실 섬유탈취제를 들고 세 번 뿌리면 상쾌해진다(spray, theme.js). 점심 뒤에만 온다
  bbq: {
    name: '옆 사무실 양 대리', model: 'boss', colors: { Suit: '#4a5568', Tie: '#2b6cb0', White: '#eef1f4' }, speed: 1.15, spot: [-6.3, 3.95], patience: 40,
    props: [['smoke']],
    enter: ['저 옆 사무실인데요, 복사기 좀 잠깐 쓸게요. 우리 거 고장 났어요', '안녕하세요~ 프린터 좀 빌릴게요. 금방 뽑고 갈게요'],
    chat: ['(꺼억) 아 실례', '점심에 삼겹살 먹었는데 거기 환기가 안 되더라고요', '(킁킁) 무슨 냄새 나요? 저는 모르겠는데', '오십 장만 뽑으면 돼요', '우리 팀장님이 세 시까지 달래서요'],
    lines: { hit: ['악 왜 때려요! 복사만 하러 왔는데!', '옆 사무실끼리 이러기예요?'], down: ['아이고 허리야'], up: ['우리 팀장님한테 다 말할 거예요'], out: ['복사 한 장 하러 왔다가 별꼴이네'] },
    pers: { size: 1.0, guts: 0.3, style: 'flee' },
    can: () => G.t >= T(13, 0),
    arrive(a) { bbqStart(a); },
    tick(a, dt) { bbqTick(a, dt); },
    ctx(a) { return bbqCtx(a); },
    talk(a) { say(a, C.bbq.chat); },
    hit(a) { if (!a.data.hurt) { a.data.hurt = true; next('bbq', 'hit'); } return null; },
    recover(a) {
      if (a.data.hurt) { say(a, '복사하러 온 사람을 이렇게 대해요?'); finish(a, '맞고 감'); return; }
      if (a.data.mode === 'out') a.goto(1.7, -1.6, () => a.face(0, 0)); else idle(a);
    },
    ignored(a) { bbqIgnored(a); },
  },
  // 10. 다음 주 방송 대본을 몰래 보여 달라는 사람. 사실 가방에 카메라를 숨긴 몰카 유튜버다. 가방을 보면 들킨다
  hiddenCam: {
    name: '부탁하는 사람', model: 'casual', colors: { White: '#e9e4d8', Red_Dark: '#3b4a5a', LightBlue: '#2b3440' }, speed: 1.3, spot: [-1.2, 2.1], patience: 35,
    props: [['cap', 0x3b4a5a], ['camBag', 0x2b2f36]],
    enter: ['저기요... 잠깐 얘기 좀 돼요?', '안녕하세요. 혹시 지금 사장님 안 계세요?'],
    chat: ['(가방을 계속 고쳐 멘다)', '(두리번두리번)', '진짜 딱 한 번만요...', '(가방 쪽을 보며 작게) 반응 좋다'],
    lines: { hit: ['어어 왜 이러세요!', '아 씨 이건 대본에 없는데!'], down: ['아악 가방! 가방 조심!'], up: ['이거 다 찍혔어요...'] },
    pers: { size: 1.0, guts: 0.25, style: 'flee' },
    arrive(a) { a.data.busy = true; a.goto(P.x + 0.7, P.z + 0.6, () => { a.data.busy = false; a.face(P.x, P.z); say(a, '마사장TV 다음 주 방송 대본 살짝만 보여 주시면 안 돼요? 저 진짜 찐팬이라서요', 4); }); },
    tick(a) { const l = a.data.led; if (l) l.visible = Math.floor(a.t * 2.2) % 2 === 0; },
    ctx(a) { return { a: '"무슨 일이세요?"', doA: () => hcTalk(a), e: '가방 보기', doE: () => hcBag(a) }; },
    talk(a) { hcTalk(a); },
    hit(a) { if (!a.data.vid) { a.data.vid = true; next('hiddenCam', 'assault'); } return null; },
    recover(a) { say(a, '이거 그대로 올립니다...'); finish(a, '맞음'); },
    ignored(a) { say(a, '반응이 없네... 편집할 게 없다'); finish(a, '무시'); },
  },
  // 11. 잘못 온 배달 기사: '마 사장님' 앞 치킨 두 마리. 사실 옆 건물 마 사장 것이다
  wrongChicken: {
    name: '배달 기사', model: 'worker', colors: { Worker_Yellow: '#f08c00', Worker_Vest: '#c92a2a', Brown: '#2b1d12' }, gait: 'brisk', speed: 1.7, spot: [-2.2, 1.5], patience: 25, right: true,
    props: [['cap', 0xc92a2a], ['chicken']],
    enter: ['배달이요~ 마 사장님 앞으로 치킨 두 마리요!', '치킨 왔습니다~ 마 사장님 계세요?'],
    chat: ['결제는 돼 있어요. 받기만 하시면 돼요', '빨리 좀요 콜 밀렸어요', '(영수증을 본다) 마 사장님 맞는데...', '식기 전에 드세요~'],
    lines: { hit: ['아 왜 때려요! 배달 왔는데!', '이거 앱에 신고할 거예요'], down: ['내 치킨!!'], up: ['별점 테러 각오하세요'] },
    pers: { size: 1.0, guts: 0.4, style: 'flee' },
    ctx(a) { return { a: '치킨 받기', doA: () => wcTalk(a), e: '"여기 아닌 거 같아요"', doE: () => wcBack(a) }; },
    talk(a) { wcTalk(a); },
    hit(a) { if (!a.data.hurt) { a.data.hurt = true; next('wrongChicken', 'hit'); } return null; },
    recover(a) { say(a, '치킨 들고 그냥 갑니다!'); finish(a, '맞고 감'); },
    ignored(a) { say(a, '콜 밀려서 그냥 갈게요. 가게로 전화 주세요'); finish(a, '그냥 감'); },
  },
  // 12. 보험 아주머니: 이 건물 담당이라며 막내를 붙잡고 사회 초년생 보험 얘기를 시작한다
  insurance: {
    name: '보험 아주머니', model: 'dress', colors: { Red: '#8a5a9e', LimeGreen: '#f3e6c4', Gold: '#e8c547' }, gait: 'brisk', speed: 1.3, gentle: true, spot: [-1.4, 2.0], patience: 35,
    props: [['bag', 0x8a5a9e], ['map']],
    enter: ['안녕하세요~ 이 건물 담당이에요. 사탕 하나 드세요', '어머 새로 온 막내구나? 얼굴 보러 왔어요~'],
    chat: ['사회 초년생 때 들어 놔야 나중에 안 울어요', '한 달에 커피 두 잔 값이에요', '사장님도 우리 고객이에요~ 아 이건 비밀', '실비는 있어요? 없죠? 딱 보면 알아', '이 건물 다른 회사 막내들은 다 들었어', '종이 하나만 읽어 봐요. 그냥 읽기만'],
    lines: { hit: ['어머 어머 이게 뭐야!', '보험 들어야겠네 아주!'], down: ['아이고 허리야!'], up: ['이거 다 진단서 끊을 거야'] },
    pers: { size: 0.95, guts: 0.4, style: 'flee' },
    arrive(a) { a.data.busy = true; a.goto(P.x + 0.7, P.z + 0.6, () => { a.data.busy = false; a.face(P.x, P.z); say(a, '막내님 실비 있어요? 딱 오 분만 들어 봐요', 3.4); }); },
    talk(a) {
      choice(a, '보험 아주머니', '"사회 초년생은 지금 들어야 제일 싸요. 오 분만 들어 봐요." 손에 알록달록한 안내지가 한 뭉치예요.', [
        { t: '끝까지 들어 드린다', sub: '시간이 훅 가요', fn: () => { G.t += 15; UI.toast('십오 분이 지났어요'); say(a, '어머 이렇게 잘 들어 주는 막내는 처음이야. 사탕 두 개 줄게'); ST.stat('team', 1); next('insurance', 'again'); finish(a, '들어 줌'); } },
        { t: '"사장님이 보험 좋아하세요"', fn: () => { say(a, '어머 그래요? 사장실이 어디야?'); const b = bossHere(); if (b) setTimeout(() => { if (!b.gone) b.say('어... 어머님 또 오셨어요? 인턴! 이분 들이지 말라니까!', 3, true); }, 1500); next('insurance', 'boss'); finish(a, '사장님께 넘김'); } },
        { t: '"저 인턴이라 월급이 쥐꼬리예요"', fn: () => { say(a, '에이 그럼 정규직 되면 꼭 연락해요. 명함 두고 갈게'); finish(a, '거절'); } },
      ]);
    },
    ignored(a) { say(a, '바쁘구나~ 안내지만 책상에 두고 갈게요'); finish(a, '무시'); },
  },
  // 치킨을 나눠 먹은 다음 날 찾아오는 옆 건물 마 사장 (FOLLOW로만 오고 한 주 순서에는 안 들어감)
  nextMa: {
    extra: true, name: '옆 건물 마 사장', model: 'boss', colors: { Suit: '#2f4a6b', Tie: '#c92a2a', White: '#eef1f4' }, gait: 'swagger', speed: 1.2, spot: [-1.4, 2.0], patience: 25, right: true,
    props: [['chain']],
    enter: ['실례합니다. 옆 건물 마동팔인데요. 어제 우리 치킨이 여기로 왔다던데', '어제 여기로 치킨 두 마리 잘못 오지 않았어요? 내 거거든'],
    chat: ['배달 앱에는 배달 완료라고 떴단 말이야', '양념 반 후라이드 반이었는데', '우리 직원들 어제 저녁 굶었어', '여기도 마 사장이라며? 별일이 다 있네'],
    lines: { hit: ['어어 이 사람 봐라?', '치킨 먹고 사람까지 쳐?'], down: ['아이고!!'], up: ['마진수한테 다 말한다'], out: ['이 건물 사람들 정말...'] },
    pers: { size: 1.1, guts: 0.6, style: 'back' },
    talk(a) { maTalk(a); },
    ignored(a) { say(a, '사과 한마디가 없네 이 집은'); ST.stat('trust', -1); finish(a, '무시'); },
  },
};


// ---------- 방문객에 쓰는 것 ----------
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


// 방송 보고 온 팬
const FAN_CHAT = ['방송에서 보던 그 벽이다!! 실물이다!!', '어제 사장님이 시크릿 뜰 때 소리 지른 거 열 번 돌려 봤어요', '사장님 사인 딱 한 장만요 진짜로', '저 응원봉도 만들어 왔어요 보세요', '사장님 오늘 출근하셨죠? 방송 의상 입고 계세요?', '막내님도 방송에 손만 나왔잖아요! 그 손이다!'];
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
    ST.msg(BOSS, '나 밖이다. 사인은 다음 방송 때 해 준다고 해라. 편지는 받아 둬');
    CH.phone(a, false); if (a.sitting) a.standUp();
    say(a, '아 사장님 안 계세요? ㅠㅠ 그럼 편지만 사장님 책상에 두고 갈게요', 2.8); next('streamFan', 'miss'); finish(a, '사장님 없음');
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
      say(a, '평생 간직할게요!! 다음 방송 때 제 이름 꼭 불러 주세요!!', 3);
      ST.stat('hype', 5, '팬 사인회');
      if (how === 'called') { ST.stat('trust', 3, '팬을 사장님께 안내'); next('streamFan', 'sign'); }
      else { ST.stat('trust', -2, '팬이 사장님 방까지 들어감'); if (!b.gone) setTimeout(() => { if (!b.gone) b.say(how === 'chair' ? '인턴! 내 의자에 아무나 앉히지 마라. 쿠션 꺼진다' : '인턴! 손님을 안쪽까지 들이면 어떡하냐', 3, true); }, 2600); next('streamFan', how === 'chair' ? 'chair' : 'reached'); }
      finish(a, '사인');
    }
    setTimeout(() => { if (!b.gone) { b.data.script = false; BR.resume(b); } }, 3000);
  }, 7400);
}

// 견적 상담 온 사람이 창고 선반과 라운지를 돌며 사진 찍기
function tour(a) { const ss = W.slots.filter((s) => s.zone === 'goods' || s.zone === 'show' || s.zone === 'lounge'); const s = U.pick(ss); if (!s) return; const st = s.origin.clone().addScaledVector(s.fwd, s.d / 2 + 0.55); a.goto(st.x, st.z, () => a.face(s.origin.x, s.origin.z)); }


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
const PSQ = ['인턴 바보!', '사장님 노잼!', '커피 타! 커피 타!', '월급 루팡!', '초코 예뻐!', '퇴근! 퇴근!'];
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
    if (p.next <= 0) { const ss = W.slots.filter((s) => (s.zone === 'show' || s.zone === 'lounge' || s.zone === 'pan') && s.n > 0); if (ss.length) { p.slot = U.pick(ss); p.from.copy(p.g.position); p.to.copy(p.slot.origin); p.to.y += 0.25; p.mode = 'fly'; p.t = 0; p.dur = Math.max(0.8, p.from.distanceTo(p.to) / 3.5); sfx.squawk(); } p.next = U.rand(4, 7); }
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

// ---------- 고기 냄새 나는 옆 사무실 양 대리 ----------
const BQ_NOSE = ['(코를 막는다) 이거 무슨 냄새야', '누가 점심에 고기 구웠어?', '어우 삼겹살 냄새', '창문 좀 열어도 돼요?'];
const BQ_SPRAY = ['앗 차가워! 이게 뭐예요?', '오 향 좋다... 섬유탈취제예요?'];
const BQ_STAFF = { kim: '야 이거 삼겹살 냄새 아니냐 ㅋㅋ 배고프게', park: '어디서 고깃집 냄새가 납니다', chaerin: '헐 누가 고기 먹고 왔어요?', choi: '와 냄새 좋다. 오늘 저녁은 고기다', newbie: '(킁킁) 고기다...' };
const COPIER = { x: -7.35, z: 3.7 };
function bbqStart(a) {
  a.data.mode = 'copy'; a.data.t = 3; a.data.sm = 2; a.data.nosed = 0;
  a.face(COPIER.x, COPIER.z); a.gesture('Interact');
}
function bbqTick(a, dt) {
  const k = a.data.smoke;
  if (k) k.rotation.y += dt * 0.7;
  if (a.data.done || a.data.fresh || !standing(a) || a.data.mode !== 'copy') return;
  a.data.t -= dt; a.data.sm -= dt;
  // 냄새: 가까운 사람이 코를 막는다(people.js에 smell이 있을 때만)
  if (a.data.sm <= 0) { a.data.sm = 11; if (typeof PE.smell === 'function') PE.smell(a.pos.x, a.pos.z); }
  if (a.data.t > 0) return;
  a.data.t = U.rand(5, 8);
  if (!a.path && Math.random() < 0.5) { a.face(COPIER.x, COPIER.z); a.gesture('Interact'); }
  if (a.data.nosed >= 4) return;
  // 둘레 직원 하나가 한마디
  let pick = null;
  for (const id in BQ_STAFF) { const s = N.byId[id]; if (!s || s.gone || !s.root.visible || s.data.outside || s.data.script || s.data.hostile || U.dist2(s.pos.x, s.pos.z, a.pos.x, a.pos.z) > 80) continue; if (!pick || Math.random() < 0.5) pick = id; }
  if (!pick) return;
  const s = N.byId[pick];
  s.say(a.data.nosed ? U.pick(BQ_NOSE) : BQ_STAFF[pick], 2.6, near(s, 10));
  a.data.nosed++;
  if (a.data.nosed === 1 && near(a, 12)) UI.say('나', '복사기 쪽에서 고깃집 냄새가 나는데?', 2);
}
function bbqCtx(a) {
  if (a.data.fresh || a.data.busy) return null;
  if (a.data.mode === 'out') return { a: '"다 뽑았어요. 여기요"', doA: () => bbqHand(a) };
  return { a: '"냄새가 좀..."', doA: () => bbqHint(a), e: '"뽑아서 갖다 드릴게요"', doE: () => bbqOut(a) };
}
function bbqHint(a) {
  if (a.data.hinted) { say(a, ['네? 아직도 나요? 저는 코가 마비돼서...', '(소매 냄새를 맡아 본다) 음... 좀 나네']); return; }
  a.data.hinted = true;
  say(a, '네? 저요? ...아 점심에 삼겹살 먹고 왔거든요. 죄송해요', 3);
  setTimeout(() => UI.say('나', '탕비실에 섬유탈취제 있었던 거 같은데', 2.4), 1800);
}
function bbqOut(a) {
  a.data.mode = 'out'; a.data.busy = true;
  say(a, '아... 네. 그럼 문밖에 있을게요. 오십 장이요', 3);
  // PE.walkOut은 길 끝에서 사람을 지우므로 쓰지 않고 문밖에서 멈춘다
  a.goto(W.spots.doorIn.x, W.spots.doorIn.z, () => a.goto(W.spots.doorOut.x, W.spots.doorOut.z, () => a.goto(1.7, -1.6, () => { a.data.busy = false; a.face(0, 0); })));
}
function bbqHand(a) {
  if (a.data.done) return;
  P.busy = 1.6; P.busyLabel = '종이 건네는 중...'; sfx.pick();
  setTimeout(() => { if (a.gone || a.data.done) return; say(a, '고마워요! 냄새 때문이죠? 다음엔 환기 잘되는 데 갈게요 ㅋㅋ', 3); ST.stat('team', 1); finish(a, '밖에서 받음'); }, 1600);
}
// 섬유탈취제 한 번 (theme.js가 부름). 세 번째에 상쾌해짐
export function spray(a) {
  if (!a || a.gone || a.data.weird !== 'bbq' || a.data.done || a.data.fresh) return false;
  a.data.spr = (a.data.spr || 0) + 1;
  if (!a.path && standing(a)) a.face(P.x, P.z);
  const k = a.data.smoke; if (k) k.scale.setScalar(Math.max(0.3, 1 - a.data.spr * 0.3));
  if (a.data.spr < 3) { say(a, BQ_SPRAY[a.data.spr - 1], 2.2); return true; }
  a.data.fresh = true;
  if (k && k.parent) k.parent.remove(k); a.data.smoke = null;
  sfx.sparkle(1);
  a.data.busy = true;
  say(a, a.data.mode === 'out' ? '아 상쾌하다! 이제 들어가서 뽑아도 되죠?' : '아 상쾌하다... 이제 좀 사람 같네요', 3);
  setTimeout(() => bbqThanks(a), 2600);
  return true;
}
function bbqThanks(a) {
  if (a.gone || a.data.done) return;
  say(a, '고마워요. 우리 팀 간식 좀 보낼게요. 오늘 일은 비밀로 해 줘요', 3);
  ST.stat('team', 3, '옆 사무실이랑 친해짐');
  next('bbq', 'fresh'); finish(a, '상쾌');
}
function bbqIgnored(a) {
  if (a.data.mode === 'out') { say(a, '밖에서 기다리다 지쳤어요... 편의점 가서 뽑을게요', 3); next('bbq', 'out'); finish(a, '밖에서 감'); return; }
  say(a, '다 뽑았다! 감사합니다~', 3);
  next('bbq', 'smell'); finish(a, '냄새');
}
// 이름은 v6 그대로(theme.js가 부름). 사무실판에선 고기 냄새 나는 양 대리
export const isNightFan = (a) => !!(a && !a.gone && a.data && a.data.weird === 'bbq' && !a.data.done && !a.data.fresh);

// 부탁하는 사람 (몰카)
function hcLeak(a) {
  P.busy = 1.4; P.busyLabel = '대본 넘기는 중...';
  say(a, '헐 진짜요?! 막내님 천사다... (가방을 슬쩍 돌린다)', 3);
  ST.stat('sus', 3);
  next('hiddenCam', 'kind'); finish(a, '대본 보여 줌');
}
function hcNo(a) { say(a, '아 네... 역시 안 되는구나. (가방을 만지작거린다)', 3); next('hiddenCam', 'firm'); finish(a, '거절'); }
function hcBag(a) {
  if (a.data.done) return;
  UI.say('나', '가방에 렌즈가 달려 있는데요?', 1.8);
  setTimeout(() => {
    if (a.gone || a.data.done) return;
    say(a, '헉 들켰다!! 몰카였습니다~!! 막내님 눈썰미 미쳤다', 3.4); sfx.ooh();
    ST.stat('hype', 6, '몰카 잡음');
    next('hiddenCam', 'caught'); finish(a, '들킴');
  }, 900);
}
function hcTalk(a) {
  choice(a, '부탁하는 사람', '"사장님 몰래 다음 주 방송 대본만 살짝 보여 주세요. 사진은 안 찍을게요."\n멘 가방이 이상하게 계속 이쪽을 향해 있어요.', [
    { t: '대본을 몰래 보여 준다', bad: true, fn: () => hcLeak(a) },
    { t: '"그건 안 돼요"', fn: () => hcNo(a) },
    { t: '가방을 본다', fn: () => hcBag(a) },
  ]);
}

// 잘못 온 배달 기사
function wcTalk(a) {
  choice(a, '치킨 두 마리', '"마 사장님 앞으로 치킨 두 마리요. 결제는 됐어요."\n영수증 주소의 번지수가 조금 이상하다.', [
    { t: '사장님께 갖다 드린다', fn: () => wcBoss(a) },
    { t: '직원들이랑 나눠 먹는다', bad: true, fn: () => wcEat(a) },
    { t: '"여기 아닌 거 같아요"', fn: () => wcBack(a) },
  ]);
}
function wcBoss(a) {
  a.data.busy = true;
  const b = bossHere();
  if (b) { b.say('치킨? 난 안 시켰는데. ...아 이거 옆 건물 마 사장 거다. 걔도 마씨거든', 3.6, true); setTimeout(() => { if (a.gone || a.data.done) return; say(a, '아 옆 건물이요? 죄송합니다! 바로 갖다 드릴게요'); ST.stat('trust', 1, '확인 잘함'); finish(a, '사장님 확인'); }, 2600); return; }
  ST.msg(BOSS, '치킨? 난 안 시켰다. 옆 건물 마 사장 거 아니냐? 걔도 마씨다. 돌려보내');
  setTimeout(() => { if (a.gone || a.data.done) return; say(a, '아 옆 건물이요? 아이고 죄송합니다!'); finish(a, '사장님 확인'); }, 1800);
}
function wcEat(a) {
  say(a, '네 맛있게 드세요~ 별점 부탁드려요!', 2.6);
  sfx.rip(); ST.stat('team', 6, '치킨 나눠 먹음');
  UI.toast('직원들이랑 치킨을 나눠 먹었어요', 'good');
  const L = { kim: '치킨 누가 쐈어요? 인턴 최고 ㅋㅋ', chaerin: '오 양념 반 후라이드 반이다!', park: '이거 우리가 시킨 거 맞습니까?', choi: '닭다리는 내 거다', newbie: '저도 하나만요!' };
  let i = 0;
  for (const id in L) { const s = N.byId[id]; if (!s || s.gone || !s.root.visible || s.data.outside) continue; const k = i++; setTimeout(() => { if (!s.gone) s.say(L[id], 2.6, near(s, 12)); }, 900 + k * 1100); }
  next('wrongChicken', 'ate'); finish(a, '나눠 먹음');
}
function wcBack(a) { if (a.data.done) return; say(a, '어? 주소가 여기... 아 옆 건물이네요! 감사합니다', 2.8); ST.stat('trust', 1); finish(a, '돌려보냄'); }
function maTalk(a) {
  choice(a, '옆 건물 마 사장', '"어제 우리 치킨 두 마리 여기서 먹었죠? 영수증엔 마 사장이라고만 써 있었다네"', [
    { t: '치킨값 물어 드린다 (내 돈 ' + won(40000) + ')', fn: () => {
      if ((G.money || 0) < 40000) { sfx.bad(); UI.toast('내 돈이 모자라요'); say(a, '돈도 없으면서 먹기는 잘 먹었네'); ST.stat('sus', 3); finish(a, '돈 없음'); return; }
      G.money -= 40000; sfx.cash(); say(a, '아이고 학생이 낼 건 아닌데... 받을게요. 맛은 있었어요?'); ST.stat('trust', 2, '치킨값 냄'); finish(a, '물어 줌');
    } },
    { t: '"사장님이 드셨어요"', bad: true, fn: () => {
      say(a, '마진수가? 그 짠돌이가 남의 치킨을? 알았어요 걔한테 받을게');
      ST.stat('trust', -4, '사장님 탓'); finish(a, '사장님 탓');
      setTimeout(() => ST.msg(BOSS, '옆 건물 마동팔이 나한테 치킨값 사만 원 받아 갔다. 내가 언제 치킨을 먹었냐? 누가 먹었는지 다 안다'), 15000);
    } },
    { t: '"모르는 일인데요"', fn: () => { say(a, '모른다고? 배달 기사가 여기 직원한테 줬다던데. 알았어요'); ST.stat('sus', 4, '치킨 모른 척'); finish(a, '모른 척'); } },
  ]);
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
// 일주일 순서: 월요일엔 순한 방문객, 겹치지 않게
// 사무실판에서 꼭 보여 주고 싶은 방문객은 처음 한 주 앞쪽(화~금 자리)에 끼운다. extra(옆 건물 마 사장, theme.js가 넣은 손님)는 한 주 순서에 안 들어감
const NEWS = ['bbq', 'wrongChicken', 'streamFan'];
const inWeek = (k) => C[k] && !C[k].extra;
function order() {
  let q = G.flags.weirdOrder;
  if (!q || !q.length) {
    const ids = Object.keys(C).filter((k) => NEWS.indexOf(k) < 0 && inWeek(k)); const gentle = ids.filter((k) => C[k].gentle), rest = U.shuffle(ids.filter((k) => !C[k].gentle));
    const first = U.pick(gentle);
    q = G.flags.weirdOrder = [first].concat(U.shuffle(rest.concat(gentle.filter((k) => k !== first))));
  }
  const seen = (G.ppl && G.ppl.wSeen) || [];
  for (const id of U.shuffle(NEWS.slice())) if (q.indexOf(id) < 0 && seen.indexOf(id) < 0) q.splice(Math.min(q.length, U.ri(1, 6)), 0, id);
  // 이번 주에 뺀 방문객
  for (const id of G.flags.wDrop || []) { const i = q.indexOf(id); if (i >= 0) q.splice(i, 1); }
  return q;
}
// C(v5): 주가 바뀌면 순서를 새로 짠다. 지난주에 안 온 방문객부터, 지난주 방문객은 뒤로(늦게 온 사람일수록 더 뒤).
// 한 주 자리가 열 개라 방문객이 모자라면 지난주 사람도 오지만, 지난주 끝에 온 사람이 이번 주 앞에 오지는 않는다
function newWeek() {
  const last = (G.flags.wWeek || []).filter((k, i, a) => inWeek(k) && a.indexOf(k) === i);
  const fresh = U.shuffle(Object.keys(C).filter((k) => last.indexOf(k) < 0 && inWeek(k)));
  const gentle = fresh.filter((k) => C[k].gentle), first = gentle.length ? U.pick(gentle) : null;
  const q = (first ? [first] : []).concat(fresh.filter((k) => k !== first), last);
  // 한 번도 안 온 v4, v6 새 손님은 이번 주 앞쪽에
  const seen = (G.ppl && G.ppl.wSeen) || [];
  for (const id of NEWS) { const i = q.indexOf(id); if (i > 6 && seen.indexOf(id) < 0) { q.splice(i, 1); q.splice(U.ri(1, 6), 0, id); } }
  G.flags.weirdOrder = q; G.flags.wWeek = []; G.flags.wDrop = [];
}
bus.on('weekStart', (e) => { if (e && e.n > 1) newWeek(); });
// 사무실판: 상사 일(결재 서류, 회의 준비, 심부름)과 L의 라운지 사람 사건(하루 하나쯤, cue 'door')이 늘어난 만큼 방문객 자리는 한 주 여덟 자리
// 수요일은 방송, 목요일은 거래처와 꼬마가 있어 하나씩만
const SLOTS = [[T(13, 30)], [T(15, 30)], [T(10, 40)], [T(16, 20)], [T(11, 20), T(15, 30)], [T(11, 30)], [T(10, 40)]];
export function onDayStart() {
  CUR = null; if (PARROT && PARROT.g.parent) PARROT.g.parent.remove(PARROT.g); PARROT = null;
  const q = order();
  for (const t of SLOTS[G.day] || []) {
    DR.at(t, 'weird', () => {
      const ids = G.flags.weirdOrder || [];
      if (G.phase !== 'work') return false;
      // 지금 올 수 없는 방문객(점심 전의 양 대리 등)은 다음 사람과 자리를 바꾼다
      let i = 0; while (i < ids.length && C[ids[i]] && C[ids[i]].can && !C[ids[i]].can()) i++;
      if (i >= ids.length) return false;
      const id = ids.splice(i, 1)[0];
      if (!C[id]) return false;
      markSeen(id);
      spawn(id); return null;
    }, { cue: 'door', max: 60, when: free }); // v6: 오픈런 줄에서 들어온 손님이 아직 있으면 조금 뒤에
  }
  void q;
  // 어제 손님 일의 뒤따름 (하나씩 디렉터로). v6: fn이 null을 돌려주면(사람이 찾아옴) 그 사람이 갈 때까지 붙잡음
  const list = (G.flags.wNext || []).splice(0);
  let k = 0;
  for (const n of list) { const fn = FOLLOW[n.id + ':' + n.kind]; if (fn) DR.at(T(9, 20) + (k++) * 15, 'wnext', () => { const r = fn(); return r === undefined ? 'quick' : r; }, { cue: 'msg' }); }
}
function markSeen(id) {
  const pp = G.ppl || (G.ppl = {}); pp.wSeen = pp.wSeen || []; if (pp.wSeen.indexOf(id) < 0) pp.wSeen.push(id);
  (G.flags.wWeek || (G.flags.wWeek = [])).push(id); // C(v5): 이번 주에 온 손님 (다음 주 순서 짤 때)
}
const FOLLOW = {
  'bossfriend:fakefree': () => { ST.msg(BOSS, '창고 인형 하나 빈다? 내 친구한테 줬다고? 나 그런 친구 없다'); ST.stat('trust', -5, '가짜 친구에 속음'); },
  'bossfriend:realfree': () => { ST.msg(BOSS, '내 친구한테 인형 공짜로 줬다며. ...잘했다. 걔 무섭다'); ST.stat('trust', 1); },
  'bossfriend:realkick': () => { ST.msg(BOSS, '내 친구를 쫓아냈다며? 걔가 나한테 삼십 분 동안 전화했다'); ST.stat('trust', -2); },
  'bossfriend:realno': () => { ST.msg(BOSS, '내 친구가 우리 막내 깐깐하다고 전화 왔더라. 잘했다. 걔는 빌려 가면 안 갚는다'); ST.stat('trust', 2); },
  'spy:copy': () => { ST.msg(BOSS, '길 건너 굿즈팩토리가 우리 다음 신상을 그대로 베꼈다. 화이트보드 사진 누가 찍게 뒀냐'); ST.stat('trust', -5, '신상 유출'); },
  'pajama:tteok': () => { ST.msg('오채린', '옆 건물 분이 떡 두 상자 갖고 오셨어요! 인턴님 덕분이래요'); ST.stat('team', 4, '떡 돌림'); },
  'pajama:lost': () => { ST.msg(BOSS, '문 앞 상자 하나 어디 갔냐? 잠옷 입은 놈이 들고 가는 게 CCTV에 찍혔던데'); ST.stat('trust', -4); },
  'drunk:thanks': () => { ST.msg('오채린', '아침에 어제 그 아저씨가 음료수 한 박스 두고 갔어요. 물 갖다준 막내한테 고맙다고요 ㅋㅋ'); ST.stat('team', 2); },
  'excolleague:comment': () => { ST.msg(BOSS, '그 누나가 내 방송 댓글에 옛날 얘기를 다 썼다... 근데 조회수는 올랐다'); ST.stat('hype', 6); },
  'streamFan:sign': () => { ST.msg(BOSS, '어제 그 팬 사인 인증 글이 팬카페 1등이다. 구독자 늘었다. 오늘 기분 좋다'); ST.stat('hype', 5); ST.stat('trust', 2); },
  'streamFan:chair': () => { ST.msg(BOSS, '팬카페에 내 의자 인증샷이 올라왔다. 내 방까지 들어가는 동안 인턴은 뭐 했냐?'); ST.stat('trust', -4, '사장님 의자 인증샷'); ST.stat('hype', 3); },
  'streamFan:reached': () => { ST.msg(BOSS, '어제 그 팬 귀엽긴 하더라. 근데 다음부턴 안쪽까지 들이지 마라. 내가 사인 연습 좀 해 놓을게'); ST.stat('hype', 2); },
  'streamFan:miss': () => { ST.msg('최 PD', '어제 사장님 보러 왔다가 그냥 간 팬 글 봤냐? 다음 방송 때 그 팬 이름 불러 주자. 각 나온다'); ST.stat('hype', 2); },
  'streamFan:hit': () => { ST.msg(BOSS, '팬카페에 "인턴이 팬 밀쳤다" 글 떴다. 사진까지 있다. 너 진짜 왜 그래'); ST.stat('trust', -5, '팬 밀침'); ST.stat('hype', 3); },
  'bbq:fresh': () => { ST.msg('김 대리', '옆 사무실에서 간식 한 박스 왔다 ㅋㅋ 어제 고기 냄새 양 대리가 보냈대. 너 탈취제 뿌려 줬다며'); ST.stat('team', 2); },
  'bbq:smell': () => { ST.msg(BOSS, '어제 오후에 사무실에서 왜 고깃집 냄새가 났냐? 손님이 물어보더라. 환기 좀 시켜라'); ST.stat('trust', -2, '고기 냄새'); },
  'bbq:out': () => { ST.msg('김 대리', '어제 옆 사무실 양 대리 문밖에 세워 뒀다며 ㅋㅋ 그 사람 우리 층 단톡에 서운하다고 썼다'); ST.stat('team', -1); },
  'bbq:hit': () => { ST.msg(BOSS, '옆 사무실 사람을 쳤다고? 그쪽 팀장이 나한테 전화했다. 같은 층끼리 왜 그래'); ST.stat('trust', -5, '옆 사무실 폭행'); },
  'hiddenCam:kind': () => { ST.msg(BOSS, '"사장 몰래 대본 보여 준 막내" 영상 봤다. 다음 주 방송이 다 털렸다. 조회수는 터졌는데 나는 이제 뭐 하냐'); ST.stat('hype', 8, callAs('대본 유출 영상')); ST.stat('trust', -4, '대본 유출'); },
  'hiddenCam:firm': () => { ST.msg('최 PD', '어제 대본 보여 달라던 사람 몰카 유튜버였대. "칼같은 막내" 영상 올라왔는데 조회수는 그냥 그래'); ST.stat('hype', 2); ST.stat('trust', 1); },
  'hiddenCam:caught': () => { ST.msg('최 PD', '"몰카 잡는 막내" 영상 떡상했다. 우리 방송보다 잘 나왔다. 기분 묘하네'); ST.stat('hype', 8, callAs('몰카 잡는 막내')); },
  'hiddenCam:assault': () => { ST.msg(BOSS, '"마사장TV 막내가 유튜버 폭행" 영상 돈다. 몰카 찍은 쪽도 잘한 건 없는데 그래도 하지 마라'); ST.stat('hype', 12, '폭행 영상'); ST.stat('trust', -5); G.flags.hqCalls = (G.flags.hqCalls || 0) + 1; },
  'wrongChicken:hit': () => { ST.msg(BOSS, '배달 기사님을 쳤다고? 배달 앱 리뷰에 우리 회사 이름이 올라왔다'); ST.stat('trust', -4); },
  // 옆 건물 마 사장이 치킨을 찾으러 온다. 출근 전이거나 다른 손님이 있으면 박 과장 톡으로
  'wrongChicken:ate': () => {
    if (G.phase !== 'work' || !free()) { ST.msg('박 과장', '옆 건물 마 사장님이 어제 치킨 찾으러 오셨습니다. 인턴 오면 연락 달라고 하셨습니다'); ST.stat('sus', 3); return; }
    spawn('nextMa', { dr: 'wnext' }); return null;
  },
  'insurance:again': () => { ST.msg('오채린', '어제 그 보험 아주머니 오늘 또 오셨어요 ㅋㅋ 막내 찾던데요. 사탕만 두고 가셨어요'); ST.stat('team', 1); },
  'insurance:boss': () => { ST.msg(BOSS, '어제 보험 아주머니가 내 방에서 두 시간 있다 갔다. 누가 보냈냐. ...결국 하나 들었다'); ST.stat('trust', -2); ST.stat('team', 2, '사장님 보험 가입'); },
};
export function current() { return CUR; }
// ---------- v6: theme.js와 오픈런이 쓰는 것 ----------
// 지금 와 있는 이상한 손님이 없음
export function free() { return !CUR || CUR.gone || !!CUR.data.ended; }
// 이번 주 일에 맞는 손님을 이번 주 앞쪽으로 (월요일 다음 자리)
export function front(id) {
  const q = G.flags.weirdOrder; if (!q || !inWeek(id)) return;
  const i = q.indexOf(id); if (i >= 0) q.splice(i, 1);
  q.splice(Math.min(q.length, 1), 0, id);
}
// 이번 주 순서에서 빼기 (주가 바뀌면 newWeek가 비움)
export function drop(id) {
  const d = G.flags.wDrop || (G.flags.wDrop = []); if (d.indexOf(id) < 0) d.push(id);
  const q = G.flags.weirdOrder, i = q ? q.indexOf(id) : -1; if (i >= 0) q.splice(i, 1);
}
// theme.js의 손님(컬래버 방송인, 본사 감사관). extra라 한 주 순서에는 안 들어감
export function register(id, def) { def.extra = true; C[id] = def; }
export function spawnGuest(id, o) { if (!C[id] || !free()) return null; return spawn(id, o); }
// 문밖 줄에 세우기 (x, z에서 문 쪽을 봄). release로 들임
export function spawnQueued(id, x, z) {
  if (!C[id] || !free()) return null;
  markSeen(id);
  return spawn(id, { line: { x, z, ry: Math.atan2(-x, 0) }, dr: '-' });
}
export function release(a) {
  if (!a || a.gone || !a.data.thQ) return;
  a.data.thQ = false; if (a.data.done) return;
  a.data.mode = '';
  a.data.until = (G.t || 0) + ((C[a.data.weird] && C[a.data.weird].patience) || 40);
  walkInTo(a);
}
// theme.js가 손님 대사와 결과에 쓰는 도구 (takeShow는 옛 이름, 이제 라운지 간식)
export const WX = { say, finish, choice, next, idle, bossHere, near, standing, gawk, takeGoods, takeSnack, takeShow: takeSnack };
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
