// 손맛 연출: 떠오르는 숫자와 짧은 글(pop), 포물선으로 날아가는 물건(flyTo), 짧게 눌렸다 펴짐(squash, tween), 칸 채운 수(peek)
// 다른 담당도 이 이름 그대로 씀. main.js frame이 매 프레임 update(dt)를 불러요
import { THREE, R } from './core.js';

const V3 = THREE.Vector3;
const _v = new V3();
let layer = null, peekEl = null, peekTxt = '';
const pops = [], spare = [], flights = [], tweens = [];

// 화면 글 자리: 캔버스 위, 창(#ui)보다 위. 누를 수 없음
// 폰, PC, 가격표, 선택지, 정산, 멈춤, 첫 화면이 열려 있으면 그 창 아래로 내려감(데스크와 개봉 화면에선 그대로 위)
function ensure() {
  if (layer) return true;
  if (typeof document === 'undefined' || !document.body) return false;
  const st = document.createElement('style');
  st.textContent = `#fxLayer{position:fixed;inset:0;pointer-events:none;z-index:3;overflow:hidden}
.fxPop{position:absolute;left:0;top:0;white-space:nowrap;font:900 17px/1 var(--f,system-ui,sans-serif);color:#fff;text-shadow:0 2px 0 rgba(0,0,0,.5),0 0 6px rgba(0,0,0,.45);will-change:transform,opacity}
.fxPop.good{color:#b9f6a6}.fxPop.bad{color:#ff8f8f}.fxPop.money{color:#ffd23f}.fxPop.info{color:#fff}
.fxPop.big{font-size:30px}
#fxPeek{position:absolute;left:50%;top:calc(50% - 34px);transform:translateX(-50%);font:800 13px/1 var(--f,system-ui,sans-serif);color:#fff;background:rgba(14,20,34,.6);padding:4px 8px;border-radius:8px;display:none}
body.busy #fxPeek{display:none!important}
body:has(#phone.show,#pc.show,#price.show,#choice.show,#result.show,#pause.show,#title.show) #fxLayer{z-index:1}
@media (max-width:600px){.fxPop{font-size:15px}.fxPop.big{font-size:25px}}`;
  document.head.appendChild(st);
  layer = document.createElement('div'); layer.id = 'fxLayer'; document.body.appendChild(layer);
  peekEl = document.createElement('div'); peekEl.id = 'fxPeek'; layer.appendChild(peekEl);
  return true;
}

// ---------- 떠오르는 숫자, 짧은 글 ----------
// opts: { at: Vector3 | null(화면 가운데 조금 위), kind: 'good'|'bad'|'money'|'info', big: false }
export function pop(text, opts) {
  if (!ensure()) return;
  const o = opts || {};
  const el = spare.pop() || document.createElement('div');
  el.className = 'fxPop ' + (o.kind || 'info') + (o.big ? ' big' : '');
  el.textContent = String(text);
  layer.appendChild(el);
  const p = { el, at: o.at ? o.at.clone() : null, t: 0, life: o.big ? 1.2 : 0.8, x: 0, y: 0, lift: 0 };
  where(p);
  // 같은 자리에 막 뜬 게 있으면 그 위로 쌓음
  for (const q of pops) if (q.t < 0.22 && Math.abs(q.x - p.x) < 80 && Math.abs(q.y - p.y) < 30) p.lift = Math.max(p.lift, q.lift + (o.big || q.el.classList.contains('big') ? 36 : 22));
  pops.push(p);
  while (pops.length > 20) kill(0);
  draw(p); kick();
}
// 화면 좌표. 카메라 뒤면 false
function where(p) {
  const w = window.innerWidth, h = window.innerHeight;
  if (!p.at) { p.x = w / 2; p.y = h * 0.4; return true; }
  if (!R.camera) return false;
  _v.copy(p.at).project(R.camera);
  if (_v.z > 1 || _v.z < -1) return false;
  p.x = (_v.x * 0.5 + 0.5) * w; p.y = (-_v.y * 0.5 + 0.5) * h;
  return true;
}
function draw(p) {
  if (!where(p)) { p.el.style.opacity = '0'; return; }
  // 처음 0.15초에 쑥 오르고 그다음 천천히. 끝 35%에서 사라짐
  const rise = 26 * Math.min(1, p.t / 0.15) + 22 * Math.max(0, (p.t - 0.15) / (p.life - 0.15));
  const sc = p.t < 0.1 ? 0.6 + 5 * p.t : p.t < 0.18 ? 1.1 - 1.25 * (p.t - 0.1) : 1;
  const k = p.t / p.life, a = k < 0.65 ? 1 : Math.max(0, 1 - (k - 0.65) / 0.35);
  p.el.style.transform = `translate(${p.x.toFixed(1)}px,${(p.y - rise - p.lift).toFixed(1)}px) translate(-50%,-50%) scale(${sc.toFixed(3)})`;
  p.el.style.opacity = a.toFixed(3);
}
function kill(i) { const p = pops[i]; pops.splice(i, 1); p.el.remove(); spare.push(p.el); }
// 글은 멈춤이나 정산 화면에서도 사라져야 해서 자기 시계로 돌아요
let raf = 0, lastT = 0;
function kick() { if (!raf) raf = requestAnimationFrame(popLoop); }
function popLoop(now) {
  raf = 0;
  const dt = lastT ? Math.min(0.05, (now - lastT) / 1000) : 0.016; lastT = now;
  for (let i = pops.length - 1; i >= 0; i--) { const p = pops[i]; p.t += dt; if (p.t >= p.life) kill(i); else draw(p); }
  if (pops.length) raf = requestAnimationFrame(popLoop); else lastT = 0;
}

// ---------- 칸 채운 수 (조준점 위에 작게). null이면 숨김 ----------
export function peek(text) {
  if (!ensure()) return;
  const t = text || '';
  if (t === peekTxt) return;
  peekTxt = t; peekEl.textContent = t; peekEl.style.display = t ? 'block' : 'none';
}

// ---------- 포물선으로 날리기 ----------
// obj3d는 장면에 붙은 물건(카메라에 붙어 있으면 자리 그대로 장면으로 옮김). opts: { arc: 높이, q: 도착 회전 }
export function flyTo(obj3d, toV3, dur, onDone, opts) {
  if (!obj3d || !toV3) { if (onDone) onDone(); return null; }
  const o = opts || {};
  if (R.scene) { if (obj3d.parent && obj3d.parent !== R.scene) R.scene.attach(obj3d); else if (!obj3d.parent) R.scene.add(obj3d); }
  const from = obj3d.position.clone(), to = toV3.clone(), dist = from.distanceTo(to);
  const f = { obj: obj3d, from, to, t: 0, dur: Math.max(0.02, dur || 0.2), h: o.arc != null ? o.arc : Math.min(0.45, 0.05 + dist * 0.22), q0: o.q ? obj3d.quaternion.clone() : null, q1: o.q ? o.q.clone() : null, done: onDone || null };
  flights.push(f);
  return f;
}

// ---------- 짧은 움직임 ----------
// fn(k)를 dur초 동안 k 0→1로 부름
export function tween(dur, fn, onDone) { const t = { t: 0, dur: Math.max(0.01, dur || 0.1), fn, done: onDone || null }; tweens.push(t); return t; }
// 바닥을 붙인 채 살짝 눌렸다 펴짐 (물건 바닥이 y=0인 메시 기준)
export function squash(obj, dur, amt, onDone) {
  const s0 = obj.scale.clone(), a = amt == null ? 0.2 : amt;
  return tween(dur || 0.1, (k) => { const w = Math.sin(Math.PI * k); obj.scale.set(s0.x * (1 + a * 0.45 * w), s0.y * (1 - a * w), s0.z * (1 + a * 0.45 * w)); }, () => { obj.scale.copy(s0); if (onDone) onDone(); });
}

function done(fn) { if (!fn) return; try { fn(); } catch (e) { console.error('fx', e); } }
export function update(dt) {
  for (let i = flights.length - 1; i >= 0; i--) {
    const f = flights[i];
    // 날던 물건이 장면에서 빠졌거나(손님이 떠남, 데스크를 나감) 다른 데 붙었으면 더 움직이지 않고 끝냄. 뒷정리(onDone)만 불러 줌
    if (R.scene && f.obj.parent !== R.scene) { flights.splice(i, 1); done(f.done); continue; }
    f.t += dt; const k = Math.min(1, f.t / f.dur);
    f.obj.position.lerpVectors(f.from, f.to, k); f.obj.position.y += 4 * f.h * k * (1 - k);
    if (f.q1) f.obj.quaternion.slerpQuaternions(f.q0, f.q1, 1 - (1 - k) * (1 - k));
    if (k >= 1) { flights.splice(i, 1); done(f.done); }
  }
  for (let i = tweens.length - 1; i >= 0; i--) {
    const t = tweens[i]; t.t += dt; const k = Math.min(1, t.t / t.dur);
    try { t.fn(k); } catch (e) { console.error('fx', e); }
    if (k >= 1) { tweens.splice(i, 1); done(t.done); }
  }
}
