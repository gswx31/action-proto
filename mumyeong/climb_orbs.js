// 무한의 탑에서 얹은 혼들이 주인공 둘레를 도는 작은 빛이에요. 얹을 때마다 하나씩 늘고, 별이 붙으면 커지고, 합일이 터지면 그 둘이 번쩍여요. 쓰러지거나 나가면 하나씩 흩어져요.
// trial_run.js가 만들고 매 순간 step을 불러요. 셈은 climb.js에 있어요.
import { THREE, canvasTex, TAU } from './core.js';
import { ELEM, FUSE, elemOf } from './soul.js';
import { CLIMB, rise } from './climb.js';
import { lamp } from './voice.js';

const ORB = { r: 0.95, y: 1.05, turn: 1.25, size: 0.4, star: 0.05, pop: 1.5, gap: 0.2 }; // 도는 반지름과 높이(m), 빠르기, 크기, 별 하나마다 커지는 몫, 새로 앉을 때 부푸는 몫, 흩어질 때 하나와 다음 하나 사이(초)
const tex = [];
const texOf = (e) => tex[e] || (tex[e] = canvasTex(64, 64, (g) => {
  const q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, '#ffffff'); q.addColorStop(0.16, '#ffffff'); q.addColorStop(0.32, ELEM[e].c); q.addColorStop(0.5, `${ELEM[e].c}55`); q.addColorStop(1, `${ELEM[e].c}00`); g.fillStyle = q; g.fillRect(0, 0, 64, 64);
}));

export function makeOrbs(ctx) {
  const list = []; let t = 0, off = -1; // off: 흩어지기 시작한 뒤의 초. 안 흩어지면 -1
  const fx = (f, ...a) => (ctx.fx && ctx.fx[f] ? ctx.fx[f](...a) : undefined);
  function add(n, e) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: texOf(e), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false })); s.renderOrder = 8; ctx.scene.add(s); list[n] = { s, e, pop: 1, hit: 0 };
  }
  function drop(n) { const o = list[n]; if (!o) return; ctx.scene.remove(o.s); o.s.material.dispose(); list[n] = null; }
  function clear() { for (let n = 0; n < list.length; n++) drop(n); list.length = 0; off = -1; }
  function born(n) { const h = rise.held[n]; if (!h) return; if (!list[n]) add(n, elemOf(h.i)); list[n].pop = 1; } // n째 자리에 앉았거나 별이 올랐어요
  function fused(p) { const q = FUSE[p]; for (const o of list) if (o && (o.e === q.a || o.e === q.b)) o.hit = 1; }
  function fall() { if (off < 0) off = 0; }
  function step(dt, up) {
    if (!list.length) return; if (!up) fall(); t += dt; if (off >= 0) off += dt; const r = ctx.hero.root.position;
    for (let n = 0; n < list.length; n++) {
      const o = list[n]; if (!o) continue; const gone = off - n * ORB.gap, a = t * ORB.turn + (n / CLIMB.slots) * TAU; o.pop = Math.max(0, o.pop - dt * 1.9); o.hit = Math.max(0, o.hit - dt * 3);
      const R = ORB.r * (1 + 0.5 * o.pop * o.pop), lift = off >= 0 && gone > 0 ? gone * gone * 5 : 0; o.s.position.set(r.x + Math.sin(a) * R, r.y + ORB.y + Math.sin(t * 2.1 + n * 1.7) * 0.16 + lift, r.z + Math.cos(a) * R);
      const h = rise.held[n], k = ORB.size * (1 + ORB.star * 2 * (h ? h.star : 0)) * (1 + ORB.pop * o.pop + 0.9 * o.hit); o.s.scale.setScalar(off >= 0 && gone > 0 ? k * (1 + gone * 2) : k); o.s.material.opacity = off >= 0 && gone > 0 ? Math.max(0, 1 - gone * 2.4) : lamp.dim; // 붉은 자리 곁에서는 다른 빛과 같이 옅어져요
      if (off >= 0 && gone > 0.4) { fx('spark', o.s.position, { n: 12, color: ELEM[o.e].c, power: 0.8 }); drop(n); }
    }
  }
  return { clear, born, fused, fall, step };
}
