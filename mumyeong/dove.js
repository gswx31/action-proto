// 전서구: 들판에서 몇 분에 한 번 화면 위쪽을 가로질러 가는 흰 비둘기. 누르면 다리에 묶인 편지를 받아요: 은자, 심득, 영약 가운데 하나. 놓쳐도 잃는 것은 없고 또 와요.
// 보스전과 탑과 절전 모드에서는 안 오고, 창을 열어 둔 동안에는 제자리에서 기다려요. main.js가 카메라를 움직인 다음에 step을, 들판을 눌렀을 때 tap을 먼저 불러요.
// 숫자는 어림이에요. 시험할 때는 주소에 ?dove를 붙이면 바로 와요.
import { THREE, S, V, view, time, save, clamp, lerp, rnd, pick, chance, toScreen, arena, fmtNum, Q } from './core.js';
import { stageHome, ilvOf, gainCoin } from './data.js';
import { BREW, BREW_IDS, gainXin, giveBrew } from './grow.js';
import { EVENT } from './voice.js';

const FIRST = Q.has('dove') ? 2 : 45, REST = Q.has('dove') ? [6, 8] : [150, 240]; // 처음 올 때까지, 그다음부터 쉬는 시간(초)
const SECS = 10, FAR = 9; // 가로지르는 데 걸리는 시간, 카메라에서 떨어진 거리
const ODDS = { coin: 0.55, brew: 0.25 }, BREW_SECS = 180, MIND_N = 4; // 나머지는 심득(지역 번호를 곱해요)

const flat = (pts) => { // (x, z) 점들을 이은 납작한 판. 깃털에 써요
  const g = new THREE.BufferGeometry(), p = []; for (let i = 1; i < pts.length - 1; i++) for (const k of [0, i, i + 1]) p.push(pts[k][0], 0, pts[k][1]);
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g;
};
function haloTex() {
  const c = document.createElement('canvas'), n = 64; c.width = c.height = n; const g = c.getContext('2d'), q = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  for (const [k, a] of [[0, 0.95], [0.25, 0.5], [0.6, 0.14], [1, 0]]) q.addColorStop(k, `rgba(255,214,120,${a})`); g.fillStyle = q; g.fillRect(0, 0, n, n); return new THREE.CanvasTexture(c);
}
function makeBird() {
  const mat = (color, glow = 0.3) => new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: glow, side: THREE.DoubleSide, fog: false });
  const white = mat('#f4f1e8'), grey = mat('#aeb9c9'), dark = mat('#3a3f4c', 0.1), beak = mat('#f0a24a'), red = mat('#d23a2a', 0.5), paper = mat('#ffeec2', 0.5), root = new THREE.Group(), lean = new THREE.Group(); root.add(lean);
  const add = (geo, m, x, y, z, to = lean) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); to.add(o); return o; };
  add(new THREE.SphereGeometry(1, 14, 10), white, 0, 0, 0).scale.set(0.125, 0.12, 0.25); // 머리는 +z 쪽이에요
  add(new THREE.SphereGeometry(0.085, 12, 9), white, 0, 0.1, 0.235); add(new THREE.SphereGeometry(1, 10, 8), grey, 0, 0.045, 0.19).scale.set(0.09, 0.075, 0.085);
  add(new THREE.ConeGeometry(0.024, 0.08, 6), beak, 0, 0.09, 0.345).rotation.x = Math.PI / 2; for (const k of [-1, 1]) add(new THREE.SphereGeometry(0.015, 6, 5), dark, 0.07 * k, 0.125, 0.275);
  add(flat([[-0.05, 0], [-0.15, -0.24], [-0.05, -0.28], [0.05, -0.28], [0.15, -0.24], [0.05, 0]]), white, 0, 0.03, -0.19).rotation.x = -0.12; add(flat([[-0.13, -0.19], [-0.15, -0.24], [-0.05, -0.28], [0.05, -0.28], [0.15, -0.24], [0.13, -0.19]]), grey, 0, 0.034, -0.19).rotation.x = -0.12;
  const wings = [-1, 1].map((k) => { // 안쪽과 바깥쪽 두 마디. 바깥쪽이 한 박자 늦게 따라와요
    const a = new THREE.Group(), b = new THREE.Group(); a.position.set(0.085 * k, 0.05, 0.04); a.scale.x = k; b.position.x = 0.25; a.add(b); lean.add(a);
    add(flat([[0, 0.13], [0.25, 0.16], [0.25, -0.13], [0, -0.17]]), white, 0, 0, 0, a); add(flat([[0, 0.16], [0.2, 0.08], [0.36, -0.1], [0.2, -0.14], [0, -0.13]]), white, 0, 0, 0, b); add(flat([[0.13, 0.11], [0.2, 0.08], [0.36, -0.1], [0.2, -0.14]]), grey, 0, 0.004, 0, b); return { a, b };
  });
  const note = new THREE.Group(); note.position.set(0, -0.17, -0.02); lean.add(note); const roll = add(new THREE.CylinderGeometry(0.045, 0.045, 0.24, 10), paper, 0, 0, 0, note); roll.rotation.x = Math.PI / 2; const band = add(new THREE.CylinderGeometry(0.05, 0.05, 0.06, 10), red, 0, 0, 0, note); band.rotation.x = Math.PI / 2; // 다리에 묶은 편지. 옆에서 길게 보이게 몸과 나란히 둬요
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false })); halo.scale.setScalar(1.7); halo.renderOrder = 7; root.add(halo);
  root.traverse((o) => { o.frustumCulled = false; }); return { root, lean, wings, note, halo };
}

export function makeDove(ctx) {
  const B = makeBird(), ray = V(), side = V(), look = V(), at = V(), px = { x: 0, y: 0, behind: false }; B.root.visible = false; ctx.scene.add(B.root);
  let wait = FIRST, fly = null, beat = 0; // fly: { u: 지나온 몫(0~1), dir, y, got: 받은 뒤로 흐른 시간(-1이면 아직) }
  const quiet = () => ctx.mode !== 'field' || arena.on || view.rest || ctx.field.fighting; // 올 수 없는 때
  EVENT.watch('dove', () => !!fly && !view.rest); // 절전 모드에서는 step이 안 불려서, 날던 채로 남아 다른 큰일을 막지 않게
  const gone = () => { fly = null; B.root.visible = false; wait = rnd(...REST); };

  function step(raw) {
    if (!fly) { if (quiet() || ctx.ui.anyOpen || !S.way || (wait -= raw) > 0 || !EVENT.ask('dove')) return; fly = { u: 0, dir: chance(0.5) ? 1 : -1, y: view.portrait ? rnd(0.2, 0.4) : rnd(0.54, 0.7), got: -1 }; beat = 0; B.note.visible = B.halo.visible = true; B.root.visible = true; if (ctx.snd) ctx.snd.play('page', { gain: 0.5, rate: 1.25 }); }
    if (ctx.mode !== 'field' || arena.on || view.rest) { gone(); return; }
    const hurry = fly.got >= 0 ? 1.5 + fly.got * 5 : ctx.field.fighting ? 3 : ctx.ui.anyOpen ? 0 : 1; if (fly.got >= 0) fly.got += raw; fly.u += (raw / SECS) * hurry; if (fly.u >= 1 || fly.got > 1.6) { gone(); return; }
    const cam = ctx.cam, e = cam.matrixWorld.elements, x = fly.dir * lerp(-1.25, 1.25, fly.u), lift = fly.got > 0 ? fly.got * fly.got * 0.5 : 0, y = fly.y + Math.sin(fly.u * 9) * 0.035 + lift;
    ray.set(x, y, 0.5).unproject(cam).sub(cam.position); const ahead = -(ray.x * e[8] + ray.y * e[9] + ray.z * e[10]); B.root.position.copy(cam.position).addScaledVector(ray, FAR / Math.max(0.01, ahead)); // 화면의 이 자리를 지나는 선 위, 카메라 앞 FAR만큼
    const unit = view.h / (2 * FAR * Math.tan((cam.fov * Math.PI) / 360)); B.root.scale.setScalar(clamp(view.h * 0.14, 78, 112) / (1.4 * unit)); // 어느 화면에서나 비슷한 크기로 보여요
    side.set(e[0], e[1], e[2]).multiplyScalar(fly.dir); look.copy(B.root.position).add(side); look.y += 0.1 + lift; B.root.lookAt(look);
    beat += raw * (fly.got >= 0 ? 24 : 11 + 3 * Math.sin(fly.u * 14)); const f = Math.sin(beat); for (const w of B.wings) { w.a.rotation.z = 0.2 + f * 0.75; w.b.rotation.z = Math.sin(beat - 1) * 0.6; }
    B.lean.position.y = -f * 0.045; B.lean.rotation.z = Math.sin(fly.u * 9 + 1) * 0.12; B.note.rotation.x = Math.sin(beat * 0.5) * 0.3; B.halo.material.opacity = 0.55 + 0.25 * Math.sin(time.t * 5);
  }
  function tap(x, y) { // 누른 자리가 비둘기면 참
    if (!fly || fly.got >= 0 || !B.root.visible) return false; toScreen(B.root.position, ctx.cam, px); if (px.behind || Math.hypot(px.x - x, px.y - y) > 62) return false;
    fly.got = 0; B.note.visible = B.halo.visible = false; at.copy(B.root.position); const fx = ctx.fx, z = stageHome().zone, r = Math.random(); let name = '', tail = '', color = '#ffe08a';
    if (r < ODDS.coin) { name = '은자'; tail = `+${fmtNum(gainCoin(15 * (z ? 6 + 3 * ilvOf(stageHome()) : 3 + 2 * ilvOf(stageHome()))))}`; } else if (r < ODDS.coin + ODDS.brew) { const id = pick(BREW_IDS); giveBrew(id, BREW_SECS); name = BREW[id].name; color = BREW[id].color; tail = `${BREW_SECS / 60}분`; } else { name = '심득'; tail = `+${fmtNum(gainXin(MIND_N, z))}`; color = '#8fdcf2'; }
    if (fx) { fx.spark(at, { n: 14, color: '#ffe9b0', power: 1.1 }); fx.ring(at, { color: '#ffd873', size: 1.2, secs: 0.4 }); fx.word(`${name} ${tail}`, { p: at, color, secs: 1.3 }); }
    if (ctx.snd) { ctx.snd.play('page', { gain: 0.7 }); ctx.snd.play('coin', { gain: 0.8 }); ctx.snd.play('skill', { gain: 0.25, rate: 1.3 }); }
    ctx.ui.log('전서구', name, color, tail); ctx.ui.refresh(); save(); return true;
  }
  return { step, tap };
}
