// 몸싸움과 맞은 사람 반응: 휘청, 주저앉기, 넘어졌다 일어나기, 머리 위 별, 날것 대사, 맞던지기, 쫓아오기, 이르기, 폰 들고 찍기, 울컥과 웃음.
// 구경하고 말리는 사람들, 쓰러진 사람 들어 옮기고 던지기, 난동 수치. 그 뒤따름(CCTV, 방송 화제, 친구 데려오기, 장난 전쟁, 경비)은 디렉터 큐로.
import { THREE, W, P, G, N, U, CFG, bus, PT } from './core.js';
import * as WO from './world.js';
import * as PE from './people.js';
import * as UI from './ui.js';
import * as ST from './story.js';
import * as DR from './director.js';
import * as CH from './chaos.js';
import { productMesh } from './goods.js';
import { LINES, RIOT_CHAT, line } from './lines.js';
import { sfx } from './audio.js';

const V3 = THREE.Vector3;
const BOSS = '마 사장';
const H = {}; // main.js 손잡이: clearHeld, removeLoose
export function init(h) {
  Object.assign(H, h);
  PE.Agent.hook = { pre, post };
  CH.setHandlers({ agent: hitAgent, player: playerHit, riot, broke });
}

// ---------- 사람마다 덩치와 성격 ----------
const PERS = {
  boss: { size: 1.15, guts: 0.5, style: 'film' }, kim: { size: 1.0, guts: 0.9, style: 'back' }, park: { size: 1.05, guts: 0.45, style: 'report' },
  chaerin: { size: 0.85, guts: 0.25, style: 'mood' }, choi: { size: 1.0, guts: 0.6, style: 'pd' }, newbie: { size: 0.9, guts: 0.15, style: 'cry' },
  client: { size: 1.1, guts: 0.35, style: 'flee' }, guard: { size: 1.2, guts: 1.0, style: 'tackle' }, courier: { size: 1.1, guts: 0.6, style: 'back' },
  jinsang: { size: 1.1, guts: 0.95, style: 'hq' },
};
export function pers(a) {
  if (a.data.pers) return a.data.pers;
  if (PERS[a.id]) return PERS[a.id];
  if (a.kind === 'courier') return PERS.courier;
  if (a.kind === 'guard') return PERS.guard;
  if (a.data.type === 'jinsang') return PERS.jinsang;
  if (!a.data._pg) a.data._pg = { size: U.rand(0.9, 1.15), guts: U.rand(0.15, 0.65), style: 'flee' };
  return a.data._pg;
}
const isKid = (a) => (a.root.scale.y || 1) < 0.8;
// 내가 한 짓인가 (다른 사람 물건에 맞은 건 그냥 넘어감)
const mineHit = (info) => info.by === 'me' || info.owner === 'me' || info.owner === 'rack' || info.src === 'person' || info.src === 'punch' || info.src === 'shove';
const isCustomer = (a) => a.kind === 'fan' || a.kind === 'visitor' || a.kind === 'courier';
const nameOf = (a) => a.name || '손님';

// ---------- 게임 시간으로 미루기 ----------
const LATER = [];
function later(s, fn) { LATER.push({ t: s, fn }); }
function runLater(dt) {
  for (let i = LATER.length - 1; i >= 0; i--) { const L = LATER[i]; L.t -= dt; if (L.t <= 0) { LATER.splice(i, 1); try { L.fn(); } catch (e) { console.error(e); } } }
}

// ---------- 몸 상태 ----------
export function bs(a) { if (!a.bs) a.bs = { mode: 'stand', t: 0, dur: 0, tilt: 0, tv: 0, side: 0, sv: 0, drop: 0, lift: 0, kx: 0, kz: 0, daze: 0 }; return a.bs; }
function setMode(a, mode, dur) { const b = bs(a); b.mode = mode; b.t = 0; b.dur = dur || 0; a.stun = mode === 'stand' ? 0 : 99; }
export function isDown(a) { return !!(a && a.bs && (a.bs.mode === 'down' || a.bs.mode === 'butt')); }
export function canCarry(a) { return !!(a && a.bs && a.bs.mode === 'down' && !a.carried && !isKid(a) && !a.gone); }
function spring(b, dt) { b.tv += (-b.tilt * 90 - b.tv * 11) * dt; b.tilt += b.tv * dt; b.sv += (-b.side * 90 - b.sv * 11) * dt; b.side += b.sv * dt; }
function bones(a) {
  if (a._bn) return a._bn; a._bn = {};
  const c = PE.calibrate(a.model);
  for (const L of c.legs.concat(c.arms)) a._bn[L.n] = a.root.getObjectByName(L.n);
  return a._bn;
}
// 걸음새 (이상한 손님)
function gait(a) {
  const k = a.gait, t = a.t, mv = !!a.path;
  if (k === 'sway') { a.root.rotation.z = Math.sin(t * 2.2) * 0.12; a.root.rotation.x = Math.sin(t * 1.3) * 0.06; a.root.position.x += Math.sin(t * 1.1) * 0.1; }
  else if (k === 'bouncy' && mv) a.root.position.y += Math.abs(Math.sin(t * 9)) * 0.06;
  else if (k === 'sneaky') { a.root.position.y -= 0.1; a.root.rotation.x = 0.2; }
  else if (k === 'shuffle') a.root.rotation.z = Math.sin(t * 4) * 0.035;
  else if (k === 'swagger' && mv) a.root.rotation.z = Math.sin(t * 5) * 0.08;
  else if (k === 'brisk') a.root.rotation.x = 0.1;
  else if (k === 'gawk' && !mv) a.root.rotation.y += Math.sin(t * 1.6) * 0.5;
}
function pre(a, dt) {
  const b = a.bs;
  if (a.gait && (!b || b.mode === 'stand')) gait(a);
  if (!b) return;
  if (b.kx || b.kz) {
    const c = WO.collide(a.pos.x + b.kx * dt, a.pos.z + b.kz * dt, 0.28); a.pos.x = c[0]; a.pos.z = c[1];
    const f = Math.max(0, 1 - dt * 6); b.kx *= f; b.kz *= f; if (Math.abs(b.kx) + Math.abs(b.kz) < 0.05) b.kx = b.kz = 0;
  }
  b.t += dt;
  switch (b.mode) {
    case 'stand': spring(b, dt); break;
    case 'stagger': spring(b, dt); if (b.t > b.dur) toStand(a); break;
    case 'butt': { const c = PE.calibrate(a.model); const tg = c.drop + 0.36; b.drop += (tg - b.drop) * Math.min(1, dt * 12); b.tilt += (-0.22 - b.tilt) * Math.min(1, dt * 10); b.side *= 0.9; if (!b.sleep && b.t > b.dur) setMode(a, 'getup', 0.6); break; }
    case 'down':
      if (b.tilt > -1.5) { b.tv -= (5 + 11 * Math.abs(Math.sin(b.tilt))) * dt; b.tilt += b.tv * dt; if (b.tilt <= -1.5) { b.tilt = -1.5; if (b.tv < -2.2) { sfx.fall(); b.tv = -b.tv * 0.16; } else b.tv = 0; } }
      b.lift += ((b.liftT !== undefined ? b.liftT : 0.12) - b.lift) * Math.min(1, dt * 6); b.side *= 0.9; b.drop *= 0.9;
      if (!b.sleep && b.t > b.dur) { setMode(a, 'getup', 0.75); a.say(line(a, 'up'), 2.2, true); }
      break;
    case 'getup': { const f = Math.min(1, dt * 6); b.tilt *= 1 - f; b.drop *= 1 - f; b.lift *= 1 - f; b.side *= 1 - f; if (b.t >= b.dur) toStand(a); break; }
    case 'windup': b.tilt += (-0.14 - b.tilt) * Math.min(1, dt * 8); break;
    case 'strike': b.tilt += (0.2 - b.tilt) * Math.min(1, dt * 12); break;
    case 'carried': {
      const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), rx = Math.cos(P.yaw), rz = -Math.sin(P.yaw);
      const cx = P.x + fx * 0.8, cz = P.z + fz * 0.8; a.pos.set(cx - rx * 0.85, 0, cz - rz * 0.85);
      a.ry = a.tRy = P.yaw - Math.PI / 2; a.root.position.set(a.pos.x, 1.0, a.pos.z); a.root.rotation.set(-Math.PI / 2, a.ry, 0);
      return;
    }
    case 'fly': a.root.position.copy(b.fp); a.root.rotation.set(b.tilt, a.ry, 0); return;
  }
  a.root.position.y += b.lift - b.drop;
  a.root.rotation.x += b.tilt; a.root.rotation.z += b.side;
}
const TQ = new THREE.Quaternion(), QI = new THREE.Quaternion();
function post(a) {
  const b = a.bs, d = a.data;
  if (b && b.mode === 'butt') { const c = PE.calibrate(a.model); const bn = bones(a); for (const L of c.legs) { const o = bn[L.n]; if (o) o.quaternion.multiply(L.q); } }
  // 오른팔 들기: 폰으로 찍기, 전화 받기, 코 막기
  if (d.filming > 0 || d.call > 0 || d.nose > 0) { const c = PE.calibrate(a.model); const bn = bones(a); for (const L of c.arms) if (L.n.endsWith('R')) { const o = bn[L.n]; if (o) o.quaternion.multiply(L.q); } }
  // 전화 중엔 손에 폰
  if (d.call > 0) { if (!a._phone) { CH.phone(a, true); a._callPh = true; } }
  else if (a._callPh) { a._callPh = false; if (!(d.filming > 0)) CH.phone(a, false); }
  // 자리에서 타자: 아래팔을 번갈아 살짝 까딱
  if (d.typing && a.sitting && a.sitting.typing) {
    const c = PE.calibrate(a.model); const bn = bones(a);
    for (const L of c.arms) if (L.n.startsWith('LowerArm')) { const o = bn[L.n]; if (!o) continue; const k = 0.1 * Math.abs(Math.sin(a.t * 16 + (L.n.endsWith('R') ? 1.4 : 0))); o.quaternion.multiply(TQ.copy(QI).slerp(L.q, k)); }
  }
}
function toStandRaw(a) { const b = bs(a); b.mode = 'stand'; b.t = 0; a.stun = 0; b.tilt *= 0.3; b.drop = 0; b.lift = 0; if (!a.gone) a.play(a.path ? 'Walk' : 'Idle', 0.2); }
function toStand(a) {
  toStandRaw(a);
  const b = a.bs; const f = b.after; b.after = null;
  if (a.gone) return;
  if (f) f(); else resume(a);
}
// 원래 하던 일로 돌아가기
export function resume(a) {
  if (!a || a.gone || a.carried) return;
  const b = a.bs; a.data.busy = false;
  if (a.data.hostile) return;
  if (a.data.onRecover) { a.data.onRecover(a); return; }
  if (a.data.hitFan && a.state !== 'leave') { if (b) b.resume = null; if (a.state === 'atCounter' || a.state === 'queue') bus.emit('counterClear', a); PE.fanLeave(a, true); return; }
  if (b && b.resume) { const r = b.resume; b.resume = null; b.seat = null; a.goto(r.x, r.z, r.cb); return; }
  if (b && b.seat) { const s = b.seat, ty = b.typing; b.seat = null; a.goto(s.x, s.z, () => { if (!a.data.hostile) a.sit(s, ty); }); return; }
  if (a.kind === 'staff' && a.id !== 'boss') { if (G.phase === 'work' && !a.data.away && !a.data.outside) { const s = PE.seatOf(a.id); if (s) a.goto(s.x, s.z, () => a.sit(s, true)); } return; }
  if (a.id === 'boss') { if (G.flags.bossIn && !a.data.script) a.goto(W.spots.bossSeat.x, W.spots.bossSeat.z, () => a.sit(W.spots.bossSeat, true)); return; }
  if (a.kind === 'fan' && a.state !== 'leave') { if (a.state === 'atCounter' || a.state === 'queue') bus.emit('counterClear', a); PE.fanLeave(a, true); }
}

// ---------- 몸 반응 ----------
export function stagger(a, dur, pw) { const b = bs(a); if (b.mode === 'down' || b.mode === 'butt' || b.mode === 'getup') return; setMode(a, 'stagger', dur); b.tv -= 2.5 + (pw || 0.5) * 4; b.sv += U.rand(-2.5, 2.5); a.play('HitRecieve', 0.06, true); }
export function buttFall(a, dur) { const b = bs(a); if (a.sitting) { b.seat = a.sitting.seat; b.typing = a.sitting.typing; a.standUp(); } setMode(a, 'butt', dur || 1.6); b.tv = 0; a.play('Idle', 0.1); sfx.fall(); }
export function knockDown(a, dur, sleep) { const b = bs(a); b.liftT = undefined; if (a.sitting) { b.seat = a.sitting.seat; b.typing = a.sitting.typing; a.standUp(); } setMode(a, 'down', dur || 2.5); b.sleep = !!sleep; b.tv = Math.min(b.tv, -1.3); a.play('HitRecieve', 0.06, true); }
export function wakeUp(a) { const b = bs(a); b.sleep = false; if (b.mode === 'down' || b.mode === 'butt') { setMode(a, 'getup', 0.8); } }
// 숨 붙은 주정뱅이처럼 그냥 눕히기 (weird.js)
export function setLying(a, sleep, liftT) { const b = bs(a); setMode(a, 'down', 9999); b.sleep = !!sleep; b.tilt = -1.5; b.liftT = liftT; b.lift = liftT !== undefined ? liftT : 0.12; b.tv = 0; a.play('Idle', 0.2); }

// ---------- 맞음 ----------
const FIGHT = { x: 0, z: 0, last: -99, active: false, start: 0, stopUsed: false, watchers: [] };
let clock = 0;
export function hitAgent(a, info) {
  if (!a || a.gone || a.carried) return;
  if (isKid(a)) { a.say('메롱!', 1.2, true); return; }
  const p = pers(a); const b = bs(a);
  const src = info.src;
  let pw = info.power !== undefined ? info.power : U.clamp((info.impact || 1) / 8, 0.12, 3);
  pw *= (info.part === 'head' ? 1.5 : info.part === 'legs' ? 0.85 : 1) / p.size;
  if (a.sitting) { b.seat = a.sitting.seat; b.typing = a.sitting.typing; a.standUp(); }
  if (a.path && a.path.length && !b.resume && !a.data.hostile) { const last = a.path[a.path.length - 1]; b.resume = { x: last[0], z: last[1], cb: a.onArrive }; }
  a.path = null; a.onArrive = null;
  if (a.kind === 'fan' && !a.data.weird && mineHit(info)) a.data.hitFan = true;
  if (a.data.watch) { a.data.watch = false; const wi = FIGHT.watchers.indexOf(a); if (wi >= 0) FIGHT.watchers.splice(wi, 1); }
  if (a.data.filming) { a.data.filming = 0; CH.phone(a, false); }
  a.data.call = 0; a.data.nose = 0; a.data.peek = 0; a._lastHitAt = clock;
  CH.mark(a, false);
  const fx = info.fromX !== undefined ? info.fromX : a.pos.x - info.dir.x, fz = info.fromZ !== undefined ? info.fromZ : a.pos.z - info.dir.z;
  a.face(fx, fz); a.ry = a.tRy;
  b.daze += pw;
  const kb = U.clamp(pw * 2.2, 0.6, 4.5); b.kx = info.dir.x * kb; b.kz = info.dir.z * kb;
  // 손맛: 몸에만 번쩍, 짧은 멈칫, 카메라 아주 살짝
  CH.flash(a, 0.085);
  if (pw > 0.3) CH.hitstop(src === 'punch' ? (pw > 1.1 ? 90 : 65) : src === 'shove' ? 50 : 60);
  if (info.by === 'me' || src === 'throw') CH.camKick(a.pos.x, 1.3, a.pos.z, src === 'punch' ? 0.024 : 0.014);
  if (info.part === 'head') sfx.bonk();
  if (src === 'throw' || src === 'person') sfx.punch(pw > 1);
  const wasDown = b.mode === 'down';
  const ko = wasDown || b.daze >= 3 || pw >= 2.1;
  if (ko) knockDown(a, 2.4 + Math.min(2, pw * 0.6));
  else if (pw >= 1.2 || (info.part === 'legs' && pw >= 0.8)) buttFall(a, 1.5 + pw * 0.3);
  else stagger(a, 0.35 + pw * 0.35, pw);
  if (info.part === 'head' || ko) CH.stars(a, ko ? 3.2 : 1.8);
  a.say(line(a, ko ? 'down' : info.part === 'head' ? 'head' : src === 'shove' ? 'shove' : src === 'punch' ? 'punch' : 'hit'), 2.4, true);
  const key = a.id && !/\d/.test(a.id) ? a.id : (a.kind || 'fan');
  G.flags.hitCount = G.flags.hitCount || {}; G.flags.hitCount[key] = (G.flags.hitCount[key] || 0) + 1;
  G.today.hits = (G.today.hits || 0) + 1; if (ko) G.today.kos = (G.today.kos || 0) + 1;
  if (!b.after) b.after = decideAfter(a, info, pw, ko);
  consequence(a, info, pw, ko);
  noteFight(a.pos.x, a.pos.z, ko || src === 'punch' || src === 'person');
  if (mineHit(info)) bystand(a, ko);
  bus.emit('agentHit', a, info, ko);
  PT('event', { type: 'hit', who: key, src, ko });
}
function decideAfter(a, info, pw, ko) {
  if (a.data.onHit) { const r = a.data.onHit(a, info, ko); if (r) return typeof r === 'function' ? r : null; }
  if (!mineHit(info)) return null;
  const p = pers(a);
  switch (p.style) {
    case 'film': return () => film(a, 4, ko);
    case 'back': return () => retaliate(a, info);
    case 'report': return () => { a.say(line(a, 'report'), 2.8, true); if (Math.random() < 0.45) callAlly(a); queueOnce('report', reportEvent, { cue: 'msg' }); resume(a); };
    case 'mood': return () => { const lol = G.s.crush >= 40 && !ko; a.say(line(a, lol ? 'laugh' : 'cry'), 2.8, true); if (lol) { ST.stat('crush', 1); resume(a); } else { ST.stat('crush', -3, '울컥'); flee(a, 4.5); } };
    case 'pd': return () => (Math.random() < 0.6 ? film(a, 4, ko) : retaliate(a, info));
    case 'cry': return () => { a.say(line(a, 'cry'), 3, true); if (Math.random() < 0.5) queueOnce('report', reportEvent, { cue: 'msg' }); flee(a, 5); };
    case 'hq': return () => { a.say(line(a, 'hq'), 3, true); CH.phone(a, true); a.data.filming = 2.5; G.flags.hqCalls = (G.flags.hqCalls || 0) + 1; later(2.6, () => { a.data.filming = 0; CH.phone(a, false); if (!a.gone) (Math.random() < 0.6 ? attack(a, 2) : resume(a)); }); };
    case 'tackle': return () => grabPlayer(a);
    default: return () => { if (!ko && Math.random() < p.guts * 0.5) retaliate(a, info); else { a.say(line(a, 'flee'), 2.4, true); if (isCustomer(a)) resume(a); else flee(a, 5); } };
  }
}
// 맞은 사람에 따라 수치
function consequence(a, info, pw, ko) {
  if (!mineHit(info)) return;
  const base = info.src === 'shove' ? 1 : info.src === 'punch' ? 3 : info.src === 'person' ? 4 : 2;
  let n = base + (ko ? 3 : 0);
  const id = a.id;
  if (id === 'kim' && G.flags.rival) { n = 1; G.flags.prank = G.flags.prank || { kim: 0, me: 0 }; G.flags.prank.me++; later(1.6, () => { if (!a.gone) a.say(U.pick(LINES.kim.pranked), 2.2, true); }); checkTruce(); }
  else if (a.kind === 'staff' && id !== 'boss') { ST.stat('team', ko ? -4 : -2); if (id === 'kim' && (G.flags.hitCount.kim || 0) >= 2 && !G.flags.rival) { G.flags.rival = true; queueOnce('kimWar', kimWarStart, { cue: 'kim' }); } }
  if (id === 'boss') { if (UI.UIS.stream) { ST.stat('hype', 12, '생방송 사장님 폭행 드립'); ST.stat('trust', -3); } else ST.stat('trust', ko ? -10 : -5, '사장님을 침'); }
  if (id === 'client') { ST.stat('trust', ko ? -14 : -8, '거래처를 침'); G.flags.clientHit = true; }
  if (a.kind === 'courier') G.flags.courierAngry = true;
  if (a.kind === 'guard') n += 3;
  if (isCustomer(a) && (ko || pw > 1.4) && !a.data.settleQ && a.kind !== 'courier') { a.data.settleQ = true; queueSettle(a, ko); }
  riot(n, ko ? nameOf(a) + ' 쓰러뜨림' : nameOf(a) + ' 침', a.pos.x, a.pos.z);
}

// ---------- 맞은 뒤 행동 ----------
function film(a, dur, ko) {
  if (a.gone) return;
  a.data.busy = true; a.face(FIGHT.x || P.x, FIGHT.z || P.z);
  CH.phone(a, true); a.data.filming = dur; sfx.shutter();
  a.say(line(a, 'film'), 2.4, true);
  if (a.id === 'boss') { G.flags.bossClips = (G.flags.bossClips || 0) + 1; queueOnce('clip', clipEvent, { cue: 'msg' }); }
  else if (a.id === 'choi') { G.flags.bossClips = (G.flags.bossClips || 0) + 1; queueOnce('clip', clipEvent, { cue: 'msg' }); }
  later(dur, () => { a.data.filming = 0; CH.phone(a, false); if (!a.gone && a.bs && a.bs.mode === 'stand') resume(a); });
  void ko;
}
function flee(a, d) {
  if (a.gone) return;
  const dx = a.pos.x - P.x, dz = a.pos.z - P.z, l = Math.hypot(dx, dz) || 1;
  const tx = a.pos.x + (dx / l) * d, tz = a.pos.z + (dz / l) * d;
  a.data.busy = true;
  a.goto(tx, tz, () => later(3, () => resume(a)), { run: true });
}
function retaliate(a, info) {
  if (a.gone) return;
  const throwy = info.src === 'throw' && (a.id === 'kim' || Math.random() < 0.35);
  if (throwy) {
    let best = null, bd = 9;
    for (const it of W.loose) { const d = U.dist2(it.mesh.position.x, it.mesh.position.z, a.pos.x, a.pos.z); if (d < bd) { bd = d; best = { it, loose: true }; } }
    for (const it of W.litter) { const d = U.dist2(it.mesh.position.x, it.mesh.position.z, a.pos.x, a.pos.z); if (d < bd) { bd = d; best = { it, loose: false }; } }
    a.data.busy = true;
    const go = () => {
      if (a.gone) return; a.face(P.x, P.z); a.gesture('Interact');
      later(0.45, () => {
        if (a.gone) return;
        let mesh, kind = 'ball', data = {}, m = 0.06;
        if (best && best.loose) { mesh = productMesh(best.it.p); kind = 'item'; data = { p: best.it.p }; m = 0.3; } else mesh = CH.paperBall();
        a.say(line(a, 'back'), 2, true); sfx.swing(true);
        CH.npcThrow(a, mesh, kind, P.x, 1.35, P.z, { data, m });
        later(1.2, () => resume(a));
      });
    };
    if (best) {
      const it = best.it;
      a.goto(it.mesh.position.x, it.mesh.position.z, () => { if (best.loose) { if (W.loose.indexOf(it) >= 0 && H.removeLoose) H.removeLoose(it); else best = null; } else { if (W.litter.indexOf(it) >= 0) WO.removeLitter(it); else best = null; } a.gesture('Interact'); later(0.4, go); });
    } else go();
    return;
  }
  attack(a, 1 + (pers(a).guts > 0.8 ? 1 : 0));
}
function callAlly(a) {
  const ally = ['kim', 'choi'].map((id) => N.byId[id]).find((x) => x && x !== a && x.root.visible && !x.data.outside && !x.data.script && !x.data.hostile && Math.hypot(x.pos.x - P.x, x.pos.z - P.z) < 12);
  if (!ally) return;
  const L = LINES[a.id] && LINES[a.id].ally; if (L) a.say(U.pick(L), 2.4, true);
  later(1.2, () => { if (ally.gone) return; ally.say(line(ally, 'back'), 2, true); attack(ally, 1); });
}
// ---------- 덤비기 (반응이거나 예정된 사건일 때만) ----------
export function attack(a, n) {
  if (!a || a.gone) return;
  if (a.sitting) { const b = bs(a); b.seat = a.sitting.seat; b.typing = a.sitting.typing; a.standUp(); }
  a.data.hostile = { left: n || 1, t: 0, cd: 0.4, phase: 'chase', rep: 0 };
  a.data.busy = true;
}
export function calmAll() { for (const a of N.list) if (a.data.hostile) endHostile(a); }
function endHostile(a) {
  delete a.data.hostile; CH.mark(a, false);
  if (a.data.onHostileEnd) { const f = a.data.onHostileEnd; a.data.onHostileEnd = null; f(a); return; }
  if (a.bs && a.bs.mode === 'stand') resume(a);
}
function updateHostile(a, dt) {
  const h = a.data.hostile; h.t += dt;
  if (a.gone || a.carried || h.t > 24) { endHostile(a); return; }
  const b = bs(a);
  if (b.mode !== 'stand') return;
  if (P.busy > 0 && G.flags.guardHold) return;
  const d = Math.hypot(P.x - a.pos.x, P.z - a.pos.z);
  if (d > 13) { endHostile(a); return; }
  if (h.phase !== 'chase') return;
  h.cd -= dt;
  if (d < 1.2) { a.path = null; a.face(P.x, P.z); if (a.cur !== 'Idle') a.play('Idle', 0.15); if (h.cd <= 0) windup(a); }
  else { h.rep -= dt; if (h.rep <= 0 || !a.path) { h.rep = 0.6; a.goto(P.x, P.z, null, { run: d > 2.5 }); } }
}
function windup(a) {
  const h = a.data.hostile; h.phase = 'windup'; setMode(a, 'windup'); a.path = null;
  CH.mark(a, true); a.say(line(a, 'warn'), 1.4, true);
  a.play('Punch_Right', 0.1, true); const act = a.acts.Punch_Right; if (act) act.setEffectiveTimeScale(0.22);
  later(0.7, () => strike(a));
}
function strike(a) {
  const h = a.data.hostile; CH.mark(a, false);
  if (!h || a.gone) return;
  if (!a.bs || a.bs.mode !== 'windup') { h.phase = 'chase'; h.cd = 0.8; return; }
  setMode(a, 'strike'); const act = a.acts.Punch_Right; if (act) act.setEffectiveTimeScale(1.8);
  sfx.swing(true);
  later(0.12, () => {
    if (a.gone) return;
    if (!a.bs || a.bs.mode !== 'strike') { if (a.data.hostile) { h.phase = 'chase'; h.cd = 0.8; } return; }
    const d = Math.hypot(P.x - a.pos.x, P.z - a.pos.z);
    const fx = Math.sin(a.ry), fz = Math.cos(a.ry); const dot = ((P.x - a.pos.x) * fx + (P.z - a.pos.z) * fz) / Math.max(0.01, d);
    if (d < 1.45 && dot > 0.5) playerHit({ from: a.id, a, src: 'punch', power: pers(a).size });
    else { a.say(line(a, 'miss'), 1.2, true); a.bs.tv += 3; }
    later(0.4, () => { if (a.gone) return; if (a.bs.mode === 'strike') toStandRaw(a); if (!a.data.hostile) return; h.left--; h.phase = 'chase'; h.cd = 1.1; if (h.left <= 0) endHostile(a); });
  });
}
// 누가 나를 때릴 참인가 (막기 안내)
export function threat() {
  for (const a of N.list) if (a.data.hostile && a.bs && a.bs.mode === 'windup' && Math.hypot(a.pos.x - P.x, a.pos.z - P.z) < 2.6) return a;
  return null;
}
export function block() { P.block = 0.55; sfx.block(); }

// ---------- 내가 맞음 ----------
export function playerHit(o) {
  const a = o.a || N.byId[o.from];
  const ax = a ? a.pos.x : P.x, az = a ? a.pos.z : P.z;
  if (o.src === 'throw' && o.from === 'kim' && G.flags.rival) { G.flags.prank = G.flags.prank || { kim: 0, me: 0 }; G.flags.prank.kim++; UI.say('나', U.pick(['아 씨 김 대리님!', '아 진짜 유치하게!', '두고 봐요 김 대리님']), 1.8); sfx.bonk(); checkTruce(); return; }
  const facing = (() => { const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw); const dx = ax - P.x, dz = az - P.z; const l = Math.hypot(dx, dz) || 1; return (dx * fx + dz * fz) / l; })();
  if (P.block > 0 && facing > 0.2 && o.src !== 'throw') {
    sfx.block(); UI.say('나', U.pick(LINES.me.block), 1.2); CH.hitstop(50);
    const dx = P.x - ax, dz = P.z - az, l = Math.hypot(dx, dz) || 1; P.vx += dx / l * 1.5; P.vz += dz / l * 1.5;
    if (a) { a.bs.tv -= 2; a.say(U.pick(['어 막았어?', '이게 막네?', '아 손목이야']), 1.4, true); }
    return 'blocked';
  }
  sfx.punch(true); CH.hitstop(70); CH.handAnim('hurt');
  const dx = P.x - ax, dz = P.z - az, l = Math.hypot(dx, dz) || 1;
  P.vx += dx / l * 3 * (o.power || 1); P.vz += dz / l * 3 * (o.power || 1);
  CH.camKick(P.x + dx / l, 1.6, P.z + dz / l, 0.03);
  UI.say('나', U.pick(LINES.me.gotHit), 1.4);
  G.today.gotHit = (G.today.gotHit || 0) + 1;
  P.busy = Math.max(P.busy, 0.22); P.busyLabel = '아야...';
  return 'hit';
}

// ---------- 내가 때림 ----------
const MEL = { down: false };
export function punchPress() {
  if (ARM.on) { armPress(); return; }
  if (P.busy > 0 && G.flags.guardHold) { UI.toast('경비 아저씨가 꽉 붙잡고 있어요'); return; }
  if (MEL.down) return;
  MEL.down = true; CH.chargeStart('punch'); sfx.swing(false); UI.crossPulse();
}
export function punchRelease() {
  if (!MEL.down) return; MEL.down = false;
  const k = CH.chargeK(); CH.chargeStop();
  doPunch(k >= 0.3, k);
}
export function punchCancel() { if (MEL.down) { MEL.down = false; CH.chargeStop(); } }
function meleeTarget() {
  const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw);
  let best = null, bs2 = 1e9;
  for (const a of N.list) {
    if (!a.root.visible || a.gone || a.carried || (a.bs && a.bs.mode === 'fly')) continue;
    const lying = a.bs && a.bs.mode === 'down';
    const dx = (lying ? a.pos.x - Math.sin(a.ry) * 0.8 : a.pos.x) - P.x, dz = (lying ? a.pos.z - Math.cos(a.ry) * 0.8 : a.pos.z) - P.z; const d = Math.hypot(dx, dz);
    if (d > (lying ? 2.0 : 1.75) || d < 0.05) continue;
    const cos = (dx * fx + dz * fz) / d; if (cos < 0.75) continue;
    const sc = d + (1 - cos) * 3; if (sc < bs2) { bs2 = sc; best = { a, d }; }
  }
  return best;
}
function doPunch(big, k) {
  const tg = meleeTarget();
  const tool = P.held && (P.held.k === 'mop' || P.held.k === 'broom' || (P.held.k === 'grab' && P.held.rec.kind !== 'papers'));
  CH.handAnim(big ? 'big' : 'jab'); sfx.swing(big);
  if (!tg) { if (Math.random() < 0.4) UI.say('나', U.pick(LINES.me.air), 1.2); return; }
  const a = tg.a;
  if (isKid(a)) { UI.say('나', '애는 건드리면 안 되지', 1.6); return; }
  const dir = new V3(a.pos.x - P.x, 0, a.pos.z - P.z).normalize();
  const sc = a.root.scale.y || 1;
  const hitY = CFG.EYE + Math.tan(P.pitch) * tg.d;
  const part = a.bs && a.bs.mode === 'down' ? 'body' : hitY > 1.5 * sc ? 'head' : hitY < 0.85 * sc ? 'legs' : 'body';
  const power = (big ? 0.85 + k * 1.5 : 0.38) * (tool ? 1.45 : 1);
  if (tool) sfx.clang(); else if (big) sfx.punch(true); else sfx.slap();
  hitAgent(a, { src: big ? 'punch' : 'shove', power, part, dir, by: 'me', fromX: P.x, fromZ: P.z });
  if (Math.random() < 0.3) UI.say('나', U.pick(big ? LINES.me.punch : LINES.me.shove), 1.2);
}

// ---------- 사람 들기, 던지기 ----------
export function carryStart(a) {
  if (!canCarry(a)) return false;
  const b = bs(a); b.mode = 'carried'; b.t = 0; a.carried = true; a.stun = 99; b.sleepWas = b.sleep; b.liftT = undefined;
  CH.mark(a, false);
  P.held = { k: 'person', agent: a };
  UI.setHeld(nameOf(a) + ' 들었어요');
  a.say(line(a, 'carry'), 2.2, true); UI.say('나', U.pick(LINES.me.carry), 1.2); sfx.pick();
  riot(2, '사람 들어 올림', a.pos.x, a.pos.z);
  noteFight(a.pos.x, a.pos.z, true);
  return true;
}
export function carryDrop() {
  const h = P.held; if (!h || h.k !== 'person') return;
  const a = h.agent; a.carried = false;
  const c = WO.collide(P.x - Math.sin(P.yaw) * 0.9, P.z - Math.cos(P.yaw) * 0.9, 0.3); a.pos.set(c[0], 0, c[1]);
  const b = bs(a); setMode(a, 'down', b.sleepWas ? 9999 : 1.4); b.sleep = !!b.sleepWas; b.tilt = -1.2; b.tv = -1; sfx.fall();
  P.held = null; UI.setHeld('');
}
export function carryThrow(pw) {
  const h = P.held; if (!h || h.k !== 'person') return;
  const a = h.agent; a.carried = false;
  const b = bs(a); setMode(a, 'fly');
  const L = CH.personLaunch(pw, a.root.position);
  b.fp = L.pos; b.fv = L.vel;
  b.tilt = -1.2; b.hitList = new Set([a]);
  P.held = null; UI.setHeld('');
  UI.say('나', U.pick(LINES.me.throwPerson), 1.4); sfx.swing(true);
  riot(5, nameOf(a) + ' 집어 던짐', a.pos.x, a.pos.z);
  PT('event', { type: 'throwPerson', who: a.id });
}
function updateFly(a, dt) {
  const b = a.bs; b.fv.y -= 9.8 * dt;
  b.fp.addScaledVector(b.fv, dt);
  const c = WO.collide(b.fp.x, b.fp.z, 0.3);
  if (Math.abs(c[0] - b.fp.x) + Math.abs(c[1] - b.fp.z) > 0.001) { b.fv.x *= -0.3; b.fv.z *= -0.3; sfx.thud(); }
  b.fp.x = c[0]; b.fp.z = c[1];
  b.tilt -= dt * 2.5; if (b.tilt < -1.55) b.tilt = -1.55;
  a.pos.set(b.fp.x, 0, b.fp.z);
  // 볼링
  for (const o of N.list) {
    if (o === a || b.hitList.has(o) || !o.root.visible || o.gone || o.carried || isKid(o)) continue;
    if (Math.hypot(o.pos.x - b.fp.x, o.pos.z - b.fp.z) < 0.55 && b.fp.y < 1.6) { b.hitList.add(o); hitAgent(o, { src: 'person', power: 2.3, part: 'body', dir: new V3(b.fv.x, 0, b.fv.z).normalize(), by: 'me' }); }
  }
  const fy = b.fp.z < -3.65 ? -0.1 : 0;
  if (b.fp.y <= fy + 0.1 && b.fv.y < 0) {
    b.fp.y = fy; a.pos.set(b.fp.x, 0, b.fp.z);
    setMode(a, 'down', 2.6); b.sleep = false; b.liftT = undefined; b.tilt = -1.5; b.tv = 0; b.lift = 0.12; sfx.fall(); CH.hitstop(80); CH.stars(a, 3);
    a.say(line(a, 'down'), 2.4, true); noteFight(a.pos.x, a.pos.z, true);
    if (b.fp.z < -0.3 && a.kind !== 'staff') { a.data.thrownOut = true; b.after = () => kickedOut(a); }
    if (a.id === 'boss' && UI.UIS.stream) onAir('사장님 집어 던짐');
  }
}
function kickedOut(a) {
  if (a.gone) return;
  a.say(line(a, 'out'), 3, true);
  bus.emit('thrownOut', a);
  if (a.data.onKicked) { a.data.onKicked(a); return; }
  if (a.kind === 'staff') { resume(a); return; }
  a.data.hostile = null; a.data.busy = true;
  const qi = (N.queue || []).indexOf(a); if (qi >= 0) { N.queue.splice(qi, 1); PE.queueMove(); }
  if (a.kind === 'fan') { bus.emit('counterClear', a); a.state = 'leave'; }
  const st = U.pick(W.spots.street); a.goto(st[0], st[1], () => a.remove(), { run: false });
}

// ---------- 구경꾼 ----------
// 구경꾼은 진짜 싸움일 때만 모인다 (세게 쳤거나 잇달아 쳤을 때)
function noteFight(x, z, strong) {
  if (clock - FIGHT.last > 7) FIGHT.n = 0;
  FIGHT.n = (FIGHT.n || 0) + 1;
  FIGHT.x = x; FIGHT.z = z; FIGHT.last = clock;
  if (!FIGHT.active && (strong || FIGHT.n >= 2)) startCrowd();
}
function startCrowd() {
  FIGHT.active = true; FIGHT.start = clock; FIGHT.stopUsed = false; FIGHT.watchers = []; FIGHT.talkT = 1.5;
  const zone = FIGHT.z < 10;
  const cands = N.list.filter((a) => a.root.visible && !a.gone && !a.carried && !a.data.hostile && !a.data.script && !a.data.away && !a.data.outside && !a.data.weird && !isKid(a) && (!a.bs || a.bs.mode === 'stand') && (a.kind === 'staff' || (a.kind === 'fan' && a.state === 'browse' && a.path)) && ((a.pos.z < 10) === zone) && Math.hypot(a.pos.x - FIGHT.x, a.pos.z - FIGHT.z) < 10 && Math.hypot(a.pos.x - FIGHT.x, a.pos.z - FIGHT.z) > 1.2);
  U.shuffle(cands);
  const pick = cands.slice(0, 4); let k = 0;
  for (const a of pick) {
    const b = bs(a);
    if (a.sitting) { b.seat = a.sitting.seat; b.typing = a.sitting.typing; a.standUp(); }
    if (a.path && a.path.length) { const last = a.path[a.path.length - 1]; b.resume = { x: last[0], z: last[1], cb: a.onArrive }; }
    a.data.busy = true; a.data.watch = true;
    const st = pers(a).style;
    const role = (st === 'film' || st === 'pd' || Math.random() < 0.35) ? 'film' : 'cheer';
    a.data.wrole = role;
    const ang = (k / Math.max(1, pick.length)) * Math.PI * 2 + U.rand(-0.3, 0.3); k++;
    const tx = FIGHT.x + Math.cos(ang) * 2.4, tz = FIGHT.z + Math.sin(ang) * 2.4;
    a.goto(tx, tz, () => { if (a.gone || !a.data.watch) return; a.face(FIGHT.x, FIGHT.z); if (role === 'film') { CH.phone(a, true); a.data.filming = 99; sfx.shutter(); } }, { run: true });
    FIGHT.watchers.push(a);
  }
  if (pick.length >= 2) sfx.ooh();
}
function updateCrowd(dt) {
  if (!FIGHT.active) return;
  FIGHT.talkT -= dt;
  if (FIGHT.talkT <= 0 && FIGHT.watchers.length) {
    FIGHT.talkT = U.rand(1.6, 2.6);
    const a = U.pick(FIGHT.watchers);
    if (a && !a.gone && a.data.watch) a.say(line(a, a.data.wrole === 'film' ? 'film' : 'watch'), 2.2);
  }
  // 말리는 사람: 싸움이 이어지면 한 번
  if (!FIGHT.stopUsed && clock - FIGHT.start > 5 && clock - FIGHT.last < 1.5) {
    const s = FIGHT.watchers.find((a) => !a.gone && a.data.watch && a.id !== 'boss' && pers(a).guts >= 0.4) || FIGHT.watchers.find((a) => !a.gone && a.data.watch);
    if (s) {
      FIGHT.stopUsed = true; s.data.wrole = 'stop'; s.data.filming = 0; CH.phone(s, false);
      s.goto(P.x, P.z, () => {
        if (s.gone) return; s.face(P.x, P.z); s.gesture('Interact'); s.say(line(s, 'stop'), 2.4, true); sfx.block();
        const dx = P.x - s.pos.x, dz = P.z - s.pos.z, l = Math.hypot(dx, dz) || 1; P.vx += dx / l * 2.6; P.vz += dz / l * 2.6;
        calmAll();
      }, { run: true });
    }
  }
  if (clock - FIGHT.last > 7) endCrowd();
}
function endCrowd() {
  FIGHT.active = false;
  for (const a of FIGHT.watchers) { if (a.gone) continue; a.data.watch = false; a.data.filming = 0; CH.phone(a, false); if (a.bs && a.bs.mode === 'stand' && !a.data.hostile) resume(a); }
  FIGHT.watchers = [];
}

// 근처 사람이 돌아보고 한마디 (내가 던지거나 쳤을 때). 사람마다 다른 말, 찍는 사람은 폰부터
let bystT = -9, throwT = -9;
function peekStart(o, dur, film) {
  const t0 = clock + Math.random(); o.data.peek = t0;
  const sat = o.sitting, typed = !!(sat && sat.typing);
  if (typed) o.sit(sat.seat, false);
  if (film && !(o.data.filming > 0)) { CH.phone(o, true); o.data.filming = dur; sfx.shutter(); }
  later(dur, () => {
    if (o.gone || o.data.peek !== t0) return; o.data.peek = 0;
    if (film && !o.data.watch && o.data.filming === dur) { o.data.filming = 0; CH.phone(o, false); }
    if (o.sitting && !o.data.watch) { o.faceAngle(o.sitting.ry); if (typed && !o.sitting.typing) o.sit(o.sitting.seat, true); }
  });
}
const canLook = (o) => o.root.visible && !o.gone && !o.carried && !o.data.hostile && !o.data.watch && !o.data.script && !o.data.weird && !o.data.outside && !isKid(o) && (!o.bs || o.bs.mode === 'stand') && (o.kind === 'staff' || o.kind === 'fan' || o.kind === 'visitor' || o.kind === 'courier');
function bystand(v, ko) {
  if (clock - bystT < 1.2) return; bystT = clock;
  const zone = v.pos.z < 10, vx = v.pos.x, vz = v.pos.z;
  const L = N.list.filter((o) => o !== v && canLook(o) && ((o.pos.z < 10) === zone) && U.dist2(o.pos.x, o.pos.z, vx, vz) < 81)
    .sort((p, q) => U.dist2(p.pos.x, p.pos.z, vx, vz) - U.dist2(q.pos.x, q.pos.z, vx, vz));
  const n = Math.min(L.length, Math.random() < 0.3 ? 3 : 2);
  const key = v.id === 'boss' ? 'seeBoss' : ko ? 'seeKO' : 'see';
  for (let i = 0; i < n; i++) {
    const o = L[i];
    later(0.35 + i * 0.8, () => {
      if (!canLook(o)) return;
      const st = pers(o).style;
      peekStart(o, 2.6, !o.path && (st === 'film' || st === 'pd' || (o.id === 'kim' && Math.random() < 0.5)));
      if (!o.path) o.face(vx, vz);
      if (i === 0 && U.dist2(o.pos.x, o.pos.z, P.x, P.z) < 100 && typeof sfx.gasp === 'function') sfx.gasp();
      o.say(line(o, key), 2.4, true);
    });
  }
}
// 던졌는데 아무도 안 맞으면 근처 사람이 가끔 한마디
bus.on('playerThrew', () => {
  if (clock - throwT < 6) return; const t0 = throwT = clock;
  later(1.1, () => {
    if (bystT >= t0 || Math.random() > 0.45) return;
    let best = null, bd = 36;
    for (const o of N.list) { if (!canLook(o)) continue; const dd = U.dist2(o.pos.x, o.pos.z, P.x, P.z); if (dd < bd) { bd = dd; best = o; } }
    if (!best) return;
    if (!best.path && !best.sitting) best.face(P.x, P.z);
    best.say(line(best, 'seeThrow'), 2.2, true);
  });
});
// 딴짓을 보고 폰으로 잠깐 찍기 (story.js가 부름)
bus.on('pplFilm', (a, dur) => { if (!a || a.gone || a.data.filming > 0 || !canLook(a)) return; peekStart(a, dur || 2.5, true); if (!a.path) a.face(P.x, P.z); });
// 의자 타고 달리다 사람을 받음 (slack.js가 caught와 by로 알려 줌)
bus.on('slack', (e) => {
  if (!e || e.kind !== 'chairRide' || e.phase !== 'caught' || !e.by) return;
  const a = e.by; if (a.gone || a.carried || isKid(a)) return;
  const say = () => { if (!a.gone) a.say(line(a, 'chairHit'), 2.4, true); };
  if (clock - (a._lastHitAt || -9) < 0.4) { later(0.05, say); return; }
  const dx = a.pos.x - P.x, dz = a.pos.z - P.z, l = Math.hypot(dx, dz) || 1;
  hitAgent(a, { src: 'shove', power: 0.5, part: 'legs', dir: new V3(dx / l, 0, dz / l), by: 'me', fromX: P.x, fromZ: P.z, chair: true });
  later(0.05, say);
});

// ---------- 난동 수치, 누가 봤나 ----------
let riotAcc = 0, riotWhy = '', riotT = 0, seenT = 0;
export function riot(n, why, x, z) {
  if (!n || !G.s) return;
  G.s.riot = U.clamp((G.s.riot || 0) + n, 0, 100);
  G.today.riot = (G.today.riot || 0) + n; G.week.riot = (G.week.riot || 0) + n;
  riotAcc += n; riotWhy = why || riotWhy; riotT = 1.1;
  if (clock - seenT > 4) {
    seenT = clock;
    const w = ST.watched();
    if (w === 'boss') {
      const b = N.byId.boss;
      if (b && !b.data.hostile && !b.carried && (!b.bs || b.bs.mode === 'stand') && !b.data.filming) film(b, 4, false);
    } else if (w === 'cctv') { G.flags.cctvLiveSaw = why; queueOnce('cctvLive', cctvLiveEvent, { cue: 'msg' }); }
    else if (w === 'rec') { G.rec = G.rec || []; if (!G.rec.some((r) => r.kind === 'riot' && r.desc === why)) G.rec.push({ kind: 'riot', day: G.day, desc: why }); }
  }
  if (UI.UIS.stream) onAir(why);
  if ((G.today.riot || 0) >= 16 && !G.flags.guardToday && G.phase !== 'end') { G.flags.guardToday = true; queueOnce('guard', guardEvent, { cue: 'door', max: 75 }); }
  void x; void z;
}
function onAir(why) {
  G.flags.airRiot = (G.flags.airRiot || 0) + 1;
  if (G.flags.airRiot <= 3) ST.stat('hype', 10, '생방송 난동');
  for (let i = 0; i < 6; i++) setTimeout(() => UI.streamChat(U.pick(ST.VIEWERS), U.pick(RIOT_CHAT), 'hot'), i * 220);
  sfx.crowd();
  G.flags.bossClips = (G.flags.bossClips || 0) + 1;
  queueOnce('clip', clipEvent, { cue: 'msg' });
  void why;
}
// chaos.js가 알려 주는 부서진 것
function broke(kind, owner, x, z) {
  if (kind === 'monitor' && owner && N.byId[owner] && owner !== 'me') { const a = N.byId[owner]; if (a.root.visible && !a.data.outside) { a.say(U.pick(['내 모니터!!', '아 씨 저장 안 했는데!', '모니터 누가 깼어!']), 2.6, true); if (a.sitting) stagger(a, 0.4, 0.4); } }
  if (kind === 'cctv') queueOnce('cctvDead', cctvDeadEvent, { cue: 'msg' });
  if (kind === 'window') { const near = N.list.filter((a) => a.root.visible && Math.hypot(a.pos.x - x, a.pos.z - z) < 6); for (const a of near.slice(0, 2)) a.say(U.pick(['헐 유리!', '미쳤다 유리창 나갔어', '저거 얼마짜리야']), 2.2, true); }
}

// ---------- 의자 빼기, 의자 없어짐 ----------
export function chairPulled(rec) {
  const a = N.list.find((x) => x.sitting && Math.hypot(x.sitting.x - rec.mesh.position.x, x.sitting.z - rec.mesh.position.z) < 0.75);
  if (!a) return false;
  buttFall(a, 1.7); CH.stars(a, 1.5); a.say(line(a, 'chair'), 2.6, true);
  if (a.id === 'kim' && G.flags.rival) { G.flags.prank = G.flags.prank || { kim: 0, me: 0 }; G.flags.prank.me++; checkTruce(); }
  else if (a.kind === 'staff' && a.id !== 'boss') ST.stat('team', -2);
  else if (a.id === 'boss') ST.stat('trust', -4, '사장님 의자 뺌');
  bs(a).after = () => { if (a.gone) return; a.say(U.pick(['누가 그랬어!', '아 진짜 유치하게', '의자 내놔']), 2.2, true); fetchChair(a, rec); };
  riot(2, '의자 빼기', a.pos.x, a.pos.z); noteFight(a.pos.x, a.pos.z);
  return true;
}
function fetchChair(a, rec) {
  if (a.gone) return;
  if (rec.held || rec.gone) { a.data.noChair = rec; a.data.busy = false; return; }
  a.data.busy = true;
  a.goto(rec.mesh.position.x, rec.mesh.position.z, () => { a.gesture('Interact'); later(0.6, () => { CH.grabHome(rec); a.data.noChair = null; a.data.busy = false; resume(a); }); });
}
let chairT = 0;
function checkChairs(dt) {
  chairT -= dt; if (chairT > 0) return; chairT = 1;
  for (const a of N.list) {
    if (!a.sitting || a.gone || !a.root.visible || a.carried) continue;
    const rec = W.grabs.find((g) => (g.kind === 'chair') && g.home && Math.hypot(g.home.p.x - a.sitting.x, g.home.p.z - a.sitting.z) < 0.6);
    if (!rec || !CH.grabAway(rec)) continue;
    if (a.data.chairFellFor === rec.mesh.position.x + rec.mesh.position.z + (rec.held ? 1 : 0)) continue;
    a.data.chairFellFor = rec.mesh.position.x + rec.mesh.position.z + (rec.held ? 1 : 0);
    buttFall(a, 1.5); a.say(line(a, 'chair'), 2.6, true);
    bs(a).after = () => fetchChair(a, rec);
  }
}

// ---------- 경비 아저씨에게 붙잡힘 ----------
function grabPlayer(g) {
  if (g.gone) return;
  g.data.busy = true; g.say(U.pick(LINES.guard.grab), 2, true);
  g.goto(P.x, P.z, () => {
    if (g.gone) return; g.face(P.x, P.z); g.gesture('Interact');
    P.busy = 2.4; P.busyLabel = '경비 아저씨한테 잡혀 있어요'; P.vx = P.vz = 0; G.flags.guardHold = true; later(2.4, () => { G.flags.guardHold = false; });
    if (P.held && P.held.k === 'person') carryDrop();
    sfx.block(); CH.camKick(g.pos.x, 1.6, g.pos.z, 0.03); UI.toast('경비 아저씨한테 붙잡혔어요', 'bad');
    ST.stat('trust', -2); riot(2, '경비한테 잡힘', P.x, P.z);
    later(2.6, () => { if (!g.gone) { g.say(U.pick(LINES.guard.threat), 2.4, true); g.data.busy = false; guardPost(g); } });
  }, { run: true });
}
function guardPost(g) { if (!g.gone) g.goto(1.2, 1.6, () => g.faceAngle(Math.PI)); }

// ---------- 디렉터로 가는 뒤따름 ----------
function queueOnce(name, fn, o) { if (DR.has(name)) return; DR.big(name, fn, o || {}); }
function clipEvent() {
  const n = G.flags.bossClips || 0; if (!n) return false;
  G.flags.bossClips = 0; G.flags.bossPushed = (G.flags.bossPushed || 0) + 1;
  const big = G.s.hype >= 40;
  ST.msg(BOSS, big ? U.pick(['아까 찍은 거 올렸더니 조회수 미쳤다. 댓글이 전부 인턴 얘기다', '클립 터졌다. "이번 인턴 미쳤다"가 실검 비슷한 데 올라갔다']) : U.pick(['아까 그거 편집해서 올렸다. 반응 나쁘지 않네', '쇼츠로 올렸다. 아직 조회수는 그냥 그렇다']));
  ST.stat('hype', big ? 10 : 6, '난동 클립');
  if (G.flags.bossPushed >= 2 && !G.flags.armDone && !G.flags.armPlanned && G.day <= 5) { G.flags.armPlanned = true; G.flags.armDay = G.day + 1; }
  return 'quick';
}
function cctvLiveEvent() {
  const why = G.flags.cctvLiveSaw || '난리';
  if (G.s.hype >= 30) { ST.msg(BOSS, `아까 CCTV로 다 봤다. ${why}. 너 진짜... 근데 그림은 좋더라. 원본 따로 보내 놔`); ST.stat('hype', 3); G.flags.bossPushed = (G.flags.bossPushed || 0) + 1; ST.stat('trust', -2); }
  else { ST.msg(BOSS, `아까 CCTV로 다 봤다. ${why}. 회사에서 뭐 하는 짓이냐`); ST.stat('trust', -5, 'CCTV에 찍힘'); }
  return 'quick';
}
function cctvReviewEvent() {
  const list = (G.flags.riotSeen || []).slice(0, 3); G.flags.riotSeen = [];
  if (!list.length) return false;
  const b = N.byId.boss; if (b && b.root.visible && !b.data.outside) { b.say('인턴 잠깐 와 봐', 2.4, true); }
  const what = list.join(', ');
  UI.choice('어젯밤 CCTV', `사장님: "어제 CCTV 돌려 봤다. ${what}. 이거 뭐냐?"`, [
    { t: '"죄송합니다. 다시는 안 그럴게요"', fn: () => { ST.stat('trust', -3); ST.msg(BOSS, '다음엔 진짜 없다'); DR.done('cctvReview'); } },
    { t: '"그거 콘텐츠 각 아니에요?"', fn: () => { if (G.s.hype >= 25) { ST.stat('hype', 6, '사장님도 웃음'); ST.stat('trust', -2); G.flags.bossPushed = (G.flags.bossPushed || 0) + 1; ST.msg(BOSS, '...솔직히 웃기긴 하더라. 편집해서 올린다'); } else { ST.stat('trust', -7, '말대꾸'); ST.msg(BOSS, '콘텐츠? 너 지금 장난하냐'); } DR.done('cctvReview'); } },
    { t: '"저 아닌데요"', bad: true, fn: () => { ST.stat('sus', 12, '거짓말'); ST.stat('trust', -4); ST.msg(BOSS, '화면에 니 얼굴 다 나와 있다'); DR.done('cctvReview'); } },
  ]);
  return null;
}
function cctvDeadEvent() { ST.msg(BOSS, 'CCTV 왜 꺼져 있냐? 누가 건드렸어? 기사님 불렀다. 수리비 누가 낼지 생각 중이다'); ST.stat('sus', 8, 'CCTV 꺼짐'); return 'quick'; }
function reportEvent() {
  const who = U.pick(['박 과장', '도윤']);
  ST.msg(BOSS, `${who}이 그러던데 너 사무실에서 사람 쳤다며? 이따 얘기 좀 하자`); ST.stat('trust', -4, '고자질당함');
  return 'quick';
}
function hqEvent() {
  const n = G.flags.hqPending || 0; G.flags.hqPending = 0; if (!n) return false;
  ST.msg(BOSS, n >= 2 ? '본사에서 또 전화 왔다. 손님 폭행 민원이 쌓였대. 라이선스 날아갈 수도 있다고. 너 때문에 나까지 죽게 생겼다' : '본사에서 전화 왔다. 손님이 맞았다고 민원 넣었대. 너 미쳤냐?');
  ST.stat('trust', n >= 2 ? -8 : -5, '본사 민원');
  return 'quick';
}
// 합의금
function queueSettle(a, ko) {
  const amount = Math.round((ko ? U.ri(8, 20) : U.ri(3, 8)) * 10000);
  const who = nameOf(a); const ln = line(a, 'settle');
  const kind = a.data.type === 'jinsang' ? 'jinsang' : a.id === 'client' ? 'client' : 'fan';
  DR.big('settle', () => {
    UI.choice('합의금', `${who}: "${ln}"\n${U.won(amount)} 달래요. 일당에서 빠져요.`, [
      { t: U.won(amount) + ' 준다', fn: () => { G.today.settle = (G.today.settle || 0) + amount; G.week.settle = (G.week.settle || 0) + amount; UI.toast('합의금 ' + U.won(amount) + ' (일당에서 빠져요)', 'bad'); DR.done('settle'); } },
      { t: '못 준다', bad: true, fn: () => { G.flags.hqCalls = (G.flags.hqCalls || 0) + 1; if (kind !== 'client') G.flags.revenge = { name: who, kind }; riot(2, '합의 거절'); UI.toast(who + '이(가) 이를 갈며 나갔어요', 'bad'); DR.done('settle'); } },
    ]);
    return null;
  }, { now: true, rest: 10 });
}
// 김 대리 장난 전쟁
function kimWarStart() { ST.msg('김 대리', '야 인턴. 너 오늘부터 나랑 전쟁이다 ㅋㅋ 등 조심해라'); G.flags.prank = G.flags.prank || { kim: 0, me: 0 }; kimAt((G.t || 0) + U.ri(45, 70)); return 'quick'; }
// R(v6): 그날 김 대리 장난 시각을 G.flags.kimPr { d: dayKey, at: [], sent: [] }에 남김. 이어 하기로 같은 날 다시 돌아도 이미 한 장난은 다시 걸지 않음
function kimAt(t) { const dk = ST.dayKey(); let f = G.flags.kimPr; if (!f || f.d !== dk) f = G.flags.kimPr = { d: dk, at: [], sent: [] }; f.at.push(t); f.sent.push(false); kimSched(f.at.length - 1); }
function kimSched(i) { const f = G.flags.kimPr; DR.at(f.at[i], 'kimPrank', () => { const g = G.flags.kimPr; if (!g || g.d !== ST.dayKey() || g.sent[i]) return false; const r = kimPrankEvent(); if (r !== false) g.sent[i] = true; return r; }, { cue: 'kim', max: 6 }); }
function kimPrankEvent() {
  const k = N.byId.kim;
  if (!k || !k.root.visible || k.data.outside || k.data.away || k.data.script || k.data.hostile || (k.bs && k.bs.mode !== 'stand') || P.z > 10 || G.phase !== 'work') return false;
  k.data.script = true; k.data.busy = true;
  if (k.sitting) { const b = bs(k); b.seat = k.sitting.seat; b.typing = k.sitting.typing; k.standUp(); }
  const throwNow = () => {
    if (k.gone) return; k.face(P.x, P.z); k.say(U.pick(LINES.kim.prank), 2, true);
    later(0.5, () => { if (k.gone) return; k.gesture('Punch_Right'); CH.npcThrow(k, CH.paperBall(), 'ball', P.x, 1.45, P.z, { m: 0.06 }); later(2.5, () => { k.data.script = false; resume(k); DR.done('kimPrank'); }); });
  };
  const d = Math.hypot(P.x - k.pos.x, P.z - k.pos.z);
  if (d > 7) { const l = d || 1; k.goto(P.x - (P.x - k.pos.x) / l * 5, P.z - (P.z - k.pos.z) / l * 5, throwNow); } else throwNow();
  return null;
}
function checkTruce() {
  const pr = G.flags.prank || { kim: 0, me: 0 };
  if (pr.kim + pr.me >= 4 && G.day >= 2 && !G.flags.frenemy && !G.flags.truceAsked) { G.flags.truceAsked = true; queueOnce('kimTruce', kimTruceEvent, { cue: 'msg' }); }
}
function kimTruceEvent() {
  ST.msg('김 대리', '야 인턴. 휴전하자. 이 정도면 니가 이긴 걸로 해 줄게. 오늘 퇴근하고 치맥 내가 쏜다', ['콜. 대신 김 대리님이 쏘는 거예요', '아직 안 끝났어요'], (i) => { if (i === 0) { G.flags.frenemy = true; ST.stat('team', 8, '김 대리랑 화해'); } else { G.flags.truceAsked = false; ST.stat('team', 1); } });
  return 'quick';
}
// 맞은 손님이 친구 데려옴
function revengeEvent() {
  const rv = G.flags.revenge; if (!rv) return false; G.flags.revenge = null;
  const lead = new PE.Agent(U.uid('rv'), 'casual', { kind: 'fan', name: rv.name === '손님' ? '어제 그 손님' : rv.name, colors: { White: '#1f1f1f', Red_Dark: '#b02525', LightBlue: '#222' }, x: W.spots.street[0][0], z: -2.3, speed: 1.5 });
  const pal = new PE.Agent(U.uid('rv'), 'punk', { kind: 'fan', name: '덩치 친구', colors: { Pink: '#2b2b2b', Grey: '#3a3a3a' }, x: W.spots.street[0][0] - 0.6, z: -2.1, speed: 1.4 });
  pal.root.scale.setScalar(1.08);
  for (const a of [lead, pal]) { a.data.type = 'jinsang'; a.data.pers = { size: a === pal ? 1.35 : 1.05, guts: 1, style: 'back' }; a.data.cart = []; a.state = 'weird'; a.data.weird = 'revenge'; }
  let left = 2;
  const gone = () => { left--; if (left <= 0) DR.done('revenge'); };
  for (const a of [lead, pal]) a.data.onKicked = (x) => { const st = U.pick(W.spots.street); x.goto(st[0], st[1], () => { x.remove(); gone(); }); };
  const leave = (a, line2) => { if (a.gone) return; if (line2) a.say(line2, 2.6, true); a.data.hostile = null; PE.walkOut(a, gone); };
  PE.walkIn(lead, P.x + 0.8, P.z + 0.6, () => {
    lead.face(P.x, P.z); lead.say('어제 나 친 게 너지? 우리 형님 모시고 왔다', 3, true);
    later(1.2, () => UI.choice('복수하러 온 손님', `${nameOf(lead)}: "어제 일 어떻게 할 건데? 우리 형님 화 많이 나셨거든"`, [
      { t: '사과하고 5만 원 쥐여 준다', fn: () => { G.today.settle = (G.today.settle || 0) + 50000; lead.say('진작 그럴 것이지', 2.4, true); later(0.5, () => { leave(lead); leave(pal, '다음엔 국물도 없다'); }); } },
      { t: '"어제 먼저 시비 건 건 그쪽이에요"', bad: true, fn: () => { lead.say('이게 아직 정신 못 차렸네', 2.4, true); attack(lead, 3); attack(pal, 3); for (const a of [lead, pal]) a.data.onHostileEnd = (x) => leave(x, U.pick(['오늘은 여기까지 한다', '두고 보자'])); } },
      { t: '"경비 아저씨! 여기요!"', fn: () => { sfx.whistle(); later(1.5, () => { lead.say('아 경비는 반칙이지', 2.4, true); leave(lead); leave(pal); }); ST.stat('trust', 1); } },
    ]));
  });
  PE.walkIn(pal, P.x - 0.6, P.z + 0.9, () => { pal.face(P.x, P.z); pal.say('네가 걔냐?', 2, true); });
  return null;
}
// 경비 아저씨
function guardEvent() {
  const g = new PE.Agent('guard', 'worker', { kind: 'guard', name: '경비 아저씨', colors: { Worker_Yellow: '#1f2a44', Worker_Vest: '#2b3a5c', Brown: '#1f2a44' }, x: W.spots.street[1][0], z: -2.3, speed: 1.5 });
  g.root.scale.setScalar(1.05);
  sfx.whistle();
  PE.walkIn(g, FIGHT.active ? FIGHT.x : P.x + 1, FIGHT.active ? FIGHT.z : P.z + 1, () => {
    g.face(P.x, P.z); g.say(U.pick(LINES.guard.enter), 3, true); calmAll();
    later(3, () => { g.say(U.pick(LINES.guard.threat), 2.6, true); guardPost(g); });
  });
  const until = (G.t || 0) + 50;
  g.data.onRecover = (x) => guardPost(x);
  g.brain = () => {
    if ((G.t || 0) > until && !g.data.leaving && !g.data.busy) { g.data.leaving = true; g.say(U.pick(LINES.guard.leave), 2.6, true); PE.walkOut(g, () => DR.done('guard')); }
  };
  const onHit = (a, info) => { if (g.gone || g.data.leaving || a === g || g.data.busy) return; if (info && (info.by === 'me' || info.owner === 'me')) grabPlayer(g); };
  bus.on('agentHit', onHit);
  return null;
}
// 인턴 vs 대리 팔씨름 생방
const ARM = { on: false, k: 0.5, t: 0, foe: 0.25, surge: 0, done: null };
function armEvent() {
  const k = N.byId.kim, b = N.byId.boss;
  if (!k || !b || G.flags.armDone) return false;
  G.flags.armDone = true;
  ST.msg(BOSS, `야 니가 난리 친 영상 조회수 터졌다. 지금 바로 ${G.unlocked.studio ? '스튜디오' : '사장실'}로 와. 인턴 대 김 대리 팔씨름 생방 간다`);
  const t = ST.addTask('arm', '팔씨름 생방 (사장님한테 가서 말 걸기)', { due: (G.t || 0) + 25, trust: 2, failMsg: '팔씨름 생방 펑크 냈다. 시청자들이 너 찾는다' });
  G.flags.armWait = true;
  const where = G.unlocked.studio ? W.spots.stream : W.spots.streamBossRoom;
  b.data.script = true; b.standUp(); b.goto(where.boss.x, where.boss.z, () => b.faceAngle(where.boss.ry));
  k.data.script = true; k.standUp(); k.goto(where.me.x + 0.5, where.me.z - 0.4, () => k.face(where.boss.x, where.boss.z));
  return t;
}
export function armTalk() {
  if (!G.flags.armWait) return false;
  G.flags.armWait = false;
  UI.streamUI(true); UI.streamViewers(800 + Math.round(G.s.hype * 30));
  ST.say(BOSS, '자 여러분! 오늘은 특별 매치! 우리 인턴 대 김 대리! 팔씨름 갑니다!', 3);
  N.byId.kim && N.byId.kim.say('인턴 오늘 팔 부러진다', 2.4, true);
  later(3.2, () => armStart((win) => {
    UI.streamUI(false);
    ST.progress('arm');
    if (win) { ST.stat('hype', 16, '팔씨름 승리'); ST.say(BOSS, '인턴이 이겼다!!! 김 대리 은퇴해라!', 3); N.byId.kim && N.byId.kim.say('다시 해 다시!', 2.4, true); G.flags.prank = G.flags.prank || { kim: 0, me: 0 }; G.flags.prank.me++; }
    else { ST.stat('hype', 10, '팔씨름 패배도 웃김'); ST.say(BOSS, '자 김 대리 승! 근데 여러분 오늘 콜 수는 인턴이 다 가져갔습니다!', 3); N.byId.kim && N.byId.kim.say('어딜 감히 ㅋㅋ', 2.4, true); }
    G.flags.bossPushed = (G.flags.bossPushed || 0) + 1;
    for (const id of ['boss', 'kim']) { const a = N.byId[id]; if (a) { a.data.script = false; resume(a); } }
  }));
  return true;
}
function armStart(cb) {
  ARM.on = true; ARM.k = 0.5; ARM.t = 0; ARM.foe = 0.16 + Math.min(0.12, G.day * 0.015); ARM.surge = 0; ARM.done = cb;
  UI.armShow(true); UI.armSet(0.5, 'F 연타! (폰은 화면 연타)'); sfx.ui();
}
function armPress() { if (!ARM.on) return; ARM.k += 0.042; sfx.key(); }
bus.on('armTap', () => armPress());
bus.on('armTalk', () => armTalk());
// 팔씨름 생방에 안 오면 두 사람 풀어 줌
bus.on('dirDone', (name) => {
  if (name !== 'arm' || !G.flags.armWait) return;
  G.flags.armWait = false;
  for (const id of ['boss', 'kim']) { const a = N.byId[id]; if (a) { a.data.script = false; resume(a); } }
});
function updateArm(dt) {
  if (!ARM.on) return;
  ARM.t += dt; ARM.surge -= dt;
  if (ARM.surge <= 0) { ARM.surge = U.rand(1.2, 2.2); ARM.k -= U.rand(0.03, 0.08); N.byId.kim && N.byId.kim.say(U.pick(['으아아아', '이 정도로?', '흐읍!']), 1, true); }
  ARM.k -= ARM.foe * dt;
  if (Math.random() < dt * 3) UI.streamChat(U.pick(ST.VIEWERS), U.pick(['인턴 힘내', '김 대리 팔 떨림 ㅋㅋ', '이게 회사냐', '인턴 이겨라', '대리 지면 퇴사각']), '');
  UI.armSet(ARM.k, ARM.k > 0.5 ? '밀고 있어요! 계속!' : '밀린다! 더 빨리!');
  if (ARM.k >= 1 || ARM.k <= 0 || ARM.t > 9) {
    const win = ARM.k >= 0.5; ARM.on = false; UI.armShow(false);
    sfx[win ? 'good' : 'bad'](); const cb = ARM.done; ARM.done = null; if (cb) cb(win);
  }
}
export function armActive() { return ARM.on; }

// ---------- 하루 시작, 끝, 매 프레임 ----------
export function onDayStart() {
  LATER.length = 0; FIGHT.active = false; FIGHT.watchers = []; ARM.on = false; UI.armShow(false);
  G.flags.guardToday = false; G.flags.airRiot = 0; G.flags.guardHold = false; P.block = 0;
  const T = (h, m) => h * 60 + (m || 0);
  if ((G.flags.riotSeen || []).length) DR.at(T(9, 5), 'cctvReview', cctvReviewEvent, { cue: 'boss', max: 20 });
  if (G.flags.hqCalls) { G.flags.hqPending = G.flags.hqCalls; G.flags.hqCalls = 0; DR.at(T(9, 15), 'hq', hqEvent, { cue: 'msg' }); }
  if (G.flags.revenge) DR.at(T(10, 20), 'revenge', revengeEvent, { cue: 'door', max: 40 });
  if (G.flags.armPlanned && !G.flags.armDone && G.flags.armDay <= G.day && G.day <= 5) DR.at(T(15, 0), 'arm', armEvent, { cue: 'msg', max: 35 });
  const kp = G.flags.kimPr;
  if (kp && kp.d === ST.dayKey() && Array.isArray(kp.at)) { kp.at.forEach((t, i) => { if (!kp.sent[i]) kimSched(i); }); }
  else if (G.flags.rival && !G.flags.frenemy && G.day <= 6) { kimAt(T(U.ri(10, 12), U.ri(0, 50))); kimAt(T(U.ri(14, 16), U.ri(0, 50))); }
  if (G.flags.courierAngry) { G.flags.courierAngry = false; G.flags.courierGrudge = true; }
}
export function dayEnd() {
  if (P.held && P.held.k === 'person') carryDrop();
  calmAll(); endCrowd(); punchCancel(); ARM.on = false; UI.armShow(false);
  for (const a of N.list) { a.data.filming = 0; a.data.peek = 0; a.data.call = 0; a._callPh = false; CH.phone(a, false); }
  // 오늘 CCTV에 녹화된 난동은 밤에 사장님이 볼 수도
}
export function update(dt) {
  clock += dt;
  runLater(dt);
  if (P.block > 0) P.block -= dt;
  for (const a of N.list.slice()) {
    if (a.data.hostile) updateHostile(a, dt);
    if (a.bs) { if (a.bs.daze > 0 && a.bs.mode === 'stand') a.bs.daze = Math.max(0, a.bs.daze - dt * 0.4); if (a.bs.mode === 'fly') updateFly(a, dt); }
  }
  updateCrowd(dt);
  checkChairs(dt);
  updateArm(dt);
  if (riotT > 0) { riotT -= dt; if (riotT <= 0 && riotAcc) { UI.toast('난동 +' + riotAcc + (riotWhy ? ' (' + riotWhy + ')' : ''), 'bad'); riotAcc = 0; } }
}
