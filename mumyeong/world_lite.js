// 무명검객 가벼운 배경. 약한 기기와 오류 때 world.js 대신 써요. 자리와 길과 문은 약속대로 두고, 나무와 집은 단순한 모양으로만 세워요.
// 스테이지 서른이 옛 땅의 띠 셋을 돌려 쓰고, 빛깔과 안개와 때는 지역마다 달라요. 바깥에 보이는 것은 world.js와 같아요(world.land, setTheme, props).
import { THREE, V, view, TAU, clamp, lerp, rnd, dotTex, canvasTex, report } from './core.js';

const col = (h) => new THREE.Color(h);
const SIZE = { x0: -24, x1: 24, z0: -98, z1: 14 };
const MASTERS = [{ x: 0, z: -3.5 }, { x: 0, z: -33 }, { x: 6, z: -62 }, { x: 0, z: -90 }];
// 걸을 수 있는 땅: 둥근 빈 터 [x, z, 반지름]와 길 [x1, z1, x2, z2, 폭의 반]
const ROOMS = [
  [0, 5, 7], [-4, 9, 4.5], [5, 9, 4.5], [0, -3.5, 4.6],
  [0, -10, 5], [-10, -14, 5.2], [10, -13, 5.2], [0, -20, 5.6], [-12, -24, 5], [11, -25, 5.4], [0, -30.5, 5.4],
  [0, -40, 5], [-11, -42, 5.2], [11, -45, 5.2], [-3, -50, 5.2], [-13, -54, 4.8], [6, -57, 5.4],
  [6, -73, 5], [-9, -74, 5.4], [0, -80, 6], [13, -82, 5], [-13, -84, 4.8], [0, -88, 6],
];
const ROADS = [
  [0, 5, 0, -10, 2.2], [0, -10, 0, -20, 2.4], [0, -20, 0, -40, 2.2], [0, -10, -10, -14, 1.9], [0, -10, 10, -13, 1.9], [-10, -14, -12, -24, 1.9], [10, -13, 11, -25, 1.9], [-12, -24, 0, -20, 1.9], [11, -25, 0, -30.5, 1.9],
  [0, -40, -11, -42, 1.9], [0, -40, 11, -45, 1.9], [0, -40, -3, -50, 2], [-3, -50, -13, -54, 1.9], [-3, -50, 6, -57, 2], [11, -45, 6, -57, 1.9], [6, -57, 6, -73, 1.5],
  [6, -73, 0, -80, 2], [-9, -74, 0, -80, 2], [0, -80, 13, -82, 1.9], [0, -80, -13, -84, 1.9], [0, -80, 0, -88, 2.4],
];
const GATES = [{ x: 0, z: -6, w: 2, half: 0.55 }, { x: 0, z: -35, w: 2.5, half: 0.6 }, { x: 6, z: -67.4, w: 1.7, half: 0.6 }];
const RIVER = [-67, -64];
// 띠 셋: 걷는 z의 끝, 미니맵이 보여 줄 네모(서쪽 끝 x, 북쪽 끝 z, 한 변), 포탈. TURN은 스테이지마다 몇째 띠를 쓰는지예요(잇단 두 스테이지는 늘 다른 띠)
const STRIP = [{ z0: -34.2, z1: -6.8, box: [-24.5, -35, 49], pad: [0, -8.4] }, { z0: -66.6, z1: -35.8, box: [-18.5, -70, 37], pad: [0, -38.2] }, { z0: -98, z1: -68.2, box: [-18.5, -101.5, 37], pad: [6, -71.6] }], TURN = '012021021012012012012012012012';
const FLOOR = [[176, 138, 88], [104, 148, 74], [150, 134, 116], [214, 226, 238], [150, 70, 62], [130, 94, 172]], MOODS = [0.1, 0.55, 0.95, 0.15, 0.6, 0.95], AIR = ['birds', 'wind', 'night', 'snow', 'maple', 'demon'], FALL = ['leaf', 'leaf', 'leaf', 'snow', 'maple', 'ember']; // 지역마다의 미니맵 바닥색, 때, 소리, 흩날리는 것
const stepOf = (x, z) => (Math.abs(x - 6) < 2.2 && z < -62.5 && z > -68 ? 'stepWood' : z < -35 && z > -68 ? 'stepLeaf' : 'step'), stepCold = (x, z) => (stepOf(x, z) === 'stepWood' ? 'stepWood' : 'stepSnow');

export function makeWorld(ctx) {
  const scene = ctx.scene, open = [false, false, false], inHouse = (x, z) => x > -13.5 && x < -4.6 && z > -3 && z < 4.2;
  let rev = 0, theme = 0, act = 0, moodAt = 0, thick = -1, strip = 0, yard = true, land = null, mine = []; // strip: 지금 쓰는 띠, yard: 마당이 이어졌는지, land: 지금 땅(world.land), mine: 이 띠에 있는 항아리와 상자의 번호
  const root = new THREE.Group(); scene.add(root); // 땅에 붙은 것
  const segD = (x, z, a) => { const dx = a[2] - a[0], dz = a[3] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
  // 0보다 크면 길 안쪽으로 그만큼 들어와 있어요
  function inside(x, z) {
    let v = -9; for (const r of ROOMS) v = Math.max(v, r[2] - Math.hypot(x - r[0], z - r[1])); for (const s of ROADS) v = Math.max(v, s[4] - segD(x, z, s)); return v;
  }
  function blocked(x, z) { // 지금 띠의 바깥은 문이 열려 있어도 막혀요
    const S = STRIP[strip]; if (x < SIZE.x0 || x > SIZE.x1 || z < S.z0 || z > (yard ? SIZE.z1 : S.z1) || inHouse(x, z)) return true;
    for (let i = 0; i < 3; i++) if (!open[i] && Math.abs(z - GATES[i].z) < 0.8) return true;
    if (Math.abs(z + 6) < 0.8 && Math.abs(x) > 1.7) return true;
    if (Math.abs(z + 35) < 0.9 && Math.abs(x) > 2.1) return true;
    if (z > RIVER[0] - 0.3 && z < RIVER[1] + 0.3) return Math.abs(x - 6) > 1.3; // 개울은 다리로만
    return inside(x, z) < 0.35;
  }
  const groundY = () => 0;

  // ───────── 하늘과 빛 ─────────
  const DAY = { sky0: col('#6f87a8'), sky1: col('#e8b27c'), fog: col('#aebfb8'), hemi: col('#dfe6ee'), low: col('#7a6a4a'), sun: col('#ffdba8') };
  const NIGHT = { sky0: col('#0f1622'), sky1: col('#2c3d54'), fog: col('#22303c'), hemi: col('#7f9cc8'), low: col('#2a2a30'), sun: col('#a9c4f2') };
  scene.fog = new THREE.Fog(0xaebfb8, 20, 65);
  const skyU = { a: { value: col('#6f87a8') }, b: { value: col('#e8b27c') } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(150, 24, 12), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform vec3 a, b; varying vec3 d; void main(){ float h = normalize(d).y; gl_FragColor = vec4(mix(b, a, smoothstep(-.02, .42, h)), 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
  })); sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky);
  const moon = new THREE.Mesh(new THREE.CircleGeometry(6.5, 40), new THREE.MeshBasicMaterial({ color: '#fff3d2', fog: false, transparent: true, depthWrite: false })); moon.renderOrder = -9;
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(46, 46), new THREE.MeshBasicMaterial({ map: dotTex(), color: '#ffe6b0', fog: false, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending })); halo.renderOrder = -9.5; scene.add(halo, moon);
  const hemi = new THREE.HemisphereLight(0xdfe6ee, 0x7a6a4a, 1.5), sun = new THREE.DirectionalLight(0xffdba8, 2.3); sun.castShadow = !view.low;
  sun.shadow.mapSize.set(1024, 1024); const sc = sun.shadow.camera; sc.left = sc.bottom = -13; sc.right = sc.top = 13; sc.near = 1; sc.far = 60; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
  scene.add(hemi, sun, sun.target);
  // 먼 산 세 겹
  const hills = []; for (let k = 0; k < 3; k++) {
    const s = new THREE.Shape(), w = 190, n = 26; s.moveTo(-w / 2, -8); for (let i = 0; i <= n; i++) { const x = -w / 2 + (w * i) / n; s.lineTo(x, 5 + k * 5 + Math.sin(i * 0.9 + k * 2.1) * 3 + Math.sin(i * 2.3 + k) * 1.8 + Math.abs(x) * 0.05); } s.lineTo(w / 2, -8);
    const m = new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({ color: '#8fa0a6', fog: false })); hills.push(m); scene.add(m);
  }

  // ───────── 땅: 길과 풀빛을 한 장에 그려요 ─────────
  const W = SIZE.x1 - SIZE.x0 + 24, H = SIZE.z1 - SIZE.z0 + 24, X0 = SIZE.x0 - 12, Z0 = SIZE.z0 - 12, tw = view.low ? 512 : 1024, th = Math.round((tw * H) / W);
  const soil = canvasTex(tw, th, (g) => {
    const px = (x) => ((x - X0) / W) * tw, pz = (z) => ((z - Z0) / H) * th, k = tw / W;
    g.fillStyle = '#5d6641'; g.fillRect(0, 0, tw, th);
    const band = (z0, z1, c) => { g.fillStyle = c; g.fillRect(0, pz(z0), tw, pz(z1) - pz(z0)); }; band(-6, 26, '#77704d'); band(-35, -6, '#6c7547'); band(-68, -35, '#56653f'); band(-110, -68, '#6d6246');
    for (let i = 0; i < 2600; i++) { g.fillStyle = ['rgba(40,48,24,.16)', 'rgba(150,150,90,.13)', 'rgba(90,80,50,.14)'][i % 3]; const r = (rnd(1, 7) * tw) / 512; g.beginPath(); g.ellipse(rnd(tw), rnd(th), r, r * rnd(0.5, 1), rnd(3), 0, TAU); g.fill(); }
    for (const [grow, c] of [[1.1, 'rgba(120,106,70,.55)'], [0.5, '#8a7a55'], [0, '#9a8a63']]) {
      g.fillStyle = g.strokeStyle = c; g.lineCap = 'round';
      for (const r of ROOMS) { g.beginPath(); g.arc(px(r[0]), pz(r[1]), (r[2] - 0.7 + grow) * k, 0, TAU); g.fill(); }
      for (const s of ROADS) { g.lineWidth = (s[4] - 0.3 + grow) * 2 * k; g.beginPath(); g.moveTo(px(s[0]), pz(s[1])); g.lineTo(px(s[2]), pz(s[3])); g.stroke(); }
    }
    for (let i = 0; i < 2200; i++) { const x = rnd(SIZE.x0, SIZE.x1), z = rnd(SIZE.z0, SIZE.z1); if (inside(x, z) < 0.4) continue; g.fillStyle = i % 2 ? 'rgba(70,58,34,.2)' : 'rgba(210,196,150,.16)'; g.fillRect(px(x), pz(z), rnd(1, 4), rnd(1, 3)); }
    g.fillStyle = '#3f6470'; g.fillRect(0, pz(RIVER[0]), tw, pz(RIVER[1]) - pz(RIVER[0])); g.fillStyle = 'rgba(220,240,240,.35)'; for (let i = 0; i < 90; i++) g.fillRect(rnd(tw), rnd(pz(RIVER[0]), pz(RIVER[1])), rnd(6, 26), 1);
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(W, H).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: soil })); ground.position.set(X0 + W / 2, 0, Z0 + H / 2); ground.receiveShadow = true; root.add(ground);

  // ───────── 주인공을 가리는 나무에 구멍 ─────────
  const hole = { uHero: { value: new THREE.Vector2(-999, -999) }, uHoleR: { value: 80 }, uHeroZ: { value: 0 } };
  function see(m) {
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, hole);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec2 uHero; uniform float uHoleR, uHeroZ;')
        .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n{ float hd = distance(gl_FragCoord.xy, uHero) / uHoleR; if (hd < 1. && 1. / gl_FragCoord.w < uHeroZ - .6 && (hd < .72 || mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.) < .5)) discard; }');
    }; return m;
  }

  // ───────── 대나무, 풀, 돌 ─────────
  const M4 = new THREE.Matrix4(), Q4 = new THREE.Quaternion(), E = new THREE.Euler(), SC = V(), PO = V(), C = new THREE.Color();
  const stalks = [];
  for (let i = 0; i < 9000 && stalks.length < 620; i++) {
    const x = rnd(SIZE.x0 - 6, SIZE.x1 + 6), z = rnd(SIZE.z0 - 8, SIZE.z1 + 2), v = inside(x, z), deep = z < -35 && z > -64;
    if (v > -0.5 || inHouse(x, z) || (x > -15 && x < -3.4 && z > -4.5 && z < 6) || (z > RIVER[0] - 0.5 && z < RIVER[1] + 0.5) || Math.abs(z + 6) < 0.7) continue;
    if (!deep && Math.random() < (z < -68 ? 0.62 : z > -6 ? 0.72 : 0.45)) continue;
    stalks.push({ x, z, h: rnd(5.5, 9) * (deep ? 1.15 : 0.9), r: rnd(0.055, 0.1), a: rnd(TAU), tilt: rnd(0.02, 0.1), c: rnd() });
  }
  const pole = new THREE.CylinderGeometry(0.75, 1, 1, 6, 1).translate(0, 0.5, 0), poleM = see(new THREE.MeshLambertMaterial({ color: '#ffffff' }));
  const bamboo = new THREE.InstancedMesh(pole, poleM, stalks.length);
  const leafT = canvasTex(128, 128, (g) => { g.clearRect(0, 0, 128, 128); for (let i = 0; i < 34; i++) { g.save(); g.translate(64 + rnd(-34, 34), 58 + rnd(-34, 30)); g.rotate(rnd(-0.9, 0.9) + (Math.random() < 0.5 ? 0 : Math.PI)); g.fillStyle = ['#7fa552', '#688f45', '#95b866', '#527838'][i % 4]; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(15, -6, 34, 0); g.quadraticCurveTo(15, 6, 0, 0); g.fill(); g.restore(); } });
  const tuft = new THREE.PlaneGeometry(1, 1), leafM = see(new THREE.MeshLambertMaterial({ map: leafT, alphaTest: 0.45, side: THREE.DoubleSide, color: '#ffffff' }));
  const leaves = new THREE.InstancedMesh(tuft, leafM, stalks.length * 4); let n = 0;
  stalks.forEach((s, i) => {
    E.set(Math.cos(s.a) * s.tilt, s.a, Math.sin(s.a) * s.tilt); Q4.setFromEuler(E); M4.compose(PO.set(s.x, -0.05, s.z), Q4, SC.set(s.r, s.h, s.r)); bamboo.setMatrixAt(i, M4); bamboo.setColorAt(i, C.set('#5f8a4c').lerp(col('#a3b765'), s.c * 0.7));
    const top = V(0, 1, 0).applyQuaternion(Q4);
    for (let k = 0; k < 4; k++) { const h = s.h * (0.58 + k * 0.14), q = rnd(1.5, 2.4); PO.set(s.x + top.x * h + rnd(-0.4, 0.4), h, s.z + top.z * h + rnd(-0.4, 0.4)); E.set(rnd(-0.5, 0.5), rnd(TAU), rnd(-0.4, 0.4)); Q4.setFromEuler(E); M4.compose(PO, Q4, SC.set(q, q * 0.8, q)); leaves.setMatrixAt(n, M4); leaves.setColorAt(n++, C.set('#8fb35f').lerp(col('#5d8a45'), rnd())); }
  });
  bamboo.castShadow = !view.low; root.add(bamboo, leaves);
  const bladeT = canvasTex(64, 64, (g) => { g.clearRect(0, 0, 64, 64); g.lineCap = 'round'; for (let i = 0; i < 15; i++) { g.strokeStyle = ['#8a9a55', '#6f8344', '#a3ab68'][i % 3]; g.lineWidth = rnd(1.6, 3); const x = rnd(16, 48); g.beginPath(); g.moveTo(x, 64); g.quadraticCurveTo(x + rnd(-4, 4), 40, x + rnd(-16, 16), rnd(6, 30)); g.stroke(); } });
  const grass = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), new THREE.MeshLambertMaterial({ map: bladeT, alphaTest: 0.4, side: THREE.DoubleSide }), 1300); n = 0;
  for (let i = 0; i < 20000 && n < 1300; i++) { const x = rnd(SIZE.x0 - 2, SIZE.x1 + 2), z = rnd(SIZE.z0, SIZE.z1), v = inside(x, z); if (v > 0.9 || (v > 0 && Math.random() < 0.8) || v < -3.4 || inHouse(x, z) || (z > RIVER[0] && z < RIVER[1])) continue; const q = rnd(0.35, 0.75); E.set(0, rnd(TAU), 0); Q4.setFromEuler(E); M4.compose(PO.set(x, -0.02, z), Q4, SC.set(q * 1.3, q, q)); grass.setMatrixAt(n, M4); grass.setColorAt(n++, C.set('#ffffff').lerp(col('#c8b878'), rnd(0.7))); }
  grass.count = n; root.add(grass);
  const rocks = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color: '#ffffff', flatShading: true }), 120); n = 0;
  for (let i = 0; i < 6000 && n < 120; i++) { const x = rnd(SIZE.x0, SIZE.x1), z = rnd(SIZE.z0, SIZE.z1), v = inside(x, z); if (v > -0.6 || v < -3.5 || inHouse(x, z)) continue; const q = rnd(0.25, 0.8); E.set(rnd(TAU), rnd(TAU), 0); Q4.setFromEuler(E); M4.compose(PO.set(x, q * 0.2, z), Q4, SC.set(q * 1.2, q * 0.8, q)); rocks.setMatrixAt(n, M4); rocks.setColorAt(n++, C.set('#8b8778').lerp(col('#5f6156'), rnd())); }
  rocks.count = n; rocks.castShadow = !view.low; root.add(rocks);

  // ───────── 집, 담, 문, 등불 ─────────
  const mat = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o }), wood = mat('#6d4a2d'), wood2 = mat('#8a6440'), dark = mat('#3a2a1d'), tile = mat('#3d4550'), plaster = mat('#d9cba8'), lit = new THREE.MeshBasicMaterial({ color: '#ffc874' }), cloth = mat('#a8372b', { side: THREE.DoubleSide });
  const unit = new THREE.BoxGeometry(1, 1, 1), piles = new Map(); // 가만히 서 있는 상자는 재질마다 한 묶음으로 그려요
  const box = (w, h, d, m, x, y, z, p = null) => {
    if (!p) { if (!piles.has(m)) piles.set(m, []); piles.get(m).push(new THREE.Matrix4().makeScale(w, h, d).setPosition(x, y, z)); return null; }
    const b = new THREE.Mesh(unit, m); b.scale.set(w, h, d); b.position.set(x, y, z); b.castShadow = !view.low; b.receiveShadow = true; p.add(b); return b;
  };
  function roof(w, d, h, x, y, z) { const g = new THREE.CylinderGeometry(0.62, 1, 1, 4, 1).rotateY(Math.PI / 4), m = new THREE.Mesh(g, tile); m.scale.set(w / 1.414, h, d / 1.414); m.position.set(x, y + h / 2, z); m.castShadow = !view.low; root.add(m); box(w * 0.64, 0.22, 0.3, dark, x, y + h + 0.06, z); }
  // 객잔
  box(7.4, 2.7, 5.4, plaster, -9, 1.35, 0.4); for (const x of [-12.6, -10.2, -7.8, -5.4]) box(0.26, 2.8, 0.26, wood, x, 1.4, 3.15); roof(9.4, 7.4, 1.2, -9, 2.7, 0.4); box(5.2, 1.9, 3.6, plaster, -9, 4.7, 0); roof(7, 5.4, 1.4, -9, 5.6, 0);
  for (const x of [-11.4, -9, -6.6]) box(1.3, 1.1, 0.06, lit, x, 1.65, 3.14); for (const x of [-10.4, -7.8]) box(1.1, 0.8, 0.06, lit, x, 4.75, 1.84); for (const z of [-0.8, 1.4]) box(0.06, 1.1, 1.3, lit, -5.27, 1.65, z); box(0.06, 0.8, 1.2, lit, -6.37, 4.75, 0);
  // 산채의 큰 집과 망루
  box(12, 3.4, 5, wood, 0, 1.7, -96.4); roof(15, 7.6, 2, 0, 3.4, -96.4); for (const x of [-3.6, 3.6]) box(1.7, 1.6, 0.08, lit, x, 1.8, -93.86); box(2.4, 2.6, 0.1, dark, 0, 1.3, -93.85);
  for (const x of [-9.5, 9.5]) { for (const a of [-0.8, 0.8]) for (const b of [-0.8, 0.8]) box(0.2, 5.4, 0.2, wood, x + a, 2.7, -93 + b); box(2.4, 0.2, 2.4, wood2, x, 4.4, -93); roof(3, 3, 0.9, x, 5.6, -93); }
  // 등롱: 빛나는 알과 번짐
  const glowM = new THREE.PointsMaterial({ map: dotTex(), color: '#ffab4e', size: 2.6, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), lampAt = [], lampG = new THREE.SphereGeometry(0.2, 10, 8).scale(1, 1.2, 1), lampM = new THREE.MeshBasicMaterial({ color: '#ff9a4a' });
  const lamp = (x, y, z) => lampAt.push(x, y, z);
  const post = (x, z) => { box(0.12, 2.3, 0.12, dark, x, 1.15, z); box(0.6, 0.08, 0.08, dark, x + 0.24, 2.24, z); lamp(x + 0.46, 1.95, z); };
  for (const x of [-12.2, -9, -5.8]) lamp(x, 2.5, 3.6); for (const [x, z] of [[-3.1, -5.3], [3.1, -5.3], [-3.2, -15.5], [3.3, -25.5], [-3.4, -34], [3.4, -34], [-3.2, -44.5], [2.4, -52.5], [4, -63.3], [8.2, -63.3], [3.4, -69.4], [-4.6, -84.5], [4.6, -84.5], [-5.6, -92], [5.6, -92]]) post(x, z);
  const lights = [new THREE.PointLight('#ffab5e', 14, 13, 1.7), new THREE.PointLight('#ffab5e', 14, 13, 1.7)]; lights[0].position.set(-6, 2.6, 5); lights[1].position.set(0, 3, -88); scene.add(...lights);
  // 가로 담
  const fence = (x0, x1, z, h, m) => { for (let x = x0; x <= x1; x += 0.42) box(0.3, h * rnd(0.92, 1.08), 0.2, m, x, h / 2, z); box(x1 - x0, 0.14, 0.12, dark, (x0 + x1) / 2, h * 0.7, z + 0.14); };
  fence(-24, -2.4, -6, 1.3, wood2); fence(2.4, 24, -6, 1.3, wood2); fence(-24, -2.9, -35, 2.7, wood); fence(2.9, 24, -35, 2.7, wood); fence(-24, 3.9, -68.2, 2.9, wood); fence(8.1, 24, -68.2, 2.9, wood);
  for (const [x, z, h] of [[-2.2, -6, 2.4], [2.2, -6, 2.4], [-2.7, -35, 3.6], [2.7, -35, 3.6], [4.1, -68.2, 3.4], [7.9, -68.2, 3.4]]) box(0.34, h, 0.34, dark, x, h / 2, z);
  for (const [x, z, w, h] of [[0, -35, 6.2, 3.7], [6, -68.2, 4.6, 3.5]]) { box(w, 0.26, 0.4, dark, x, h, z); const f = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.5), cloth); f.position.set(x, h - 0.9, z + 0.24); root.add(f); }
  // 다리
  for (let z = -67.6; z <= -63.4; z += 0.34) box(3.3, 0.12, 0.3, wood2, 6, 0.02, z); for (const x of [4.3, 7.7]) box(0.12, 0.12, 4.6, dark, x, 0.75, -65.5), box(0.14, 0.9, 0.14, dark, x, 0.4, -63.5), box(0.14, 0.9, 0.14, dark, x, 0.4, -67.4);
  for (const [m, list] of piles) { const im = new THREE.InstancedMesh(unit, m, list.length); list.forEach((q, i) => im.setMatrixAt(i, q)); im.castShadow = !view.low && m !== lit; im.receiveShadow = m !== lit; root.add(im); }
  { const im = new THREE.InstancedMesh(lampG, lampM, lampAt.length / 3); for (let i = 0; i < lampAt.length; i += 3) im.setMatrixAt(i / 3, M4.makeTranslation(lampAt[i], lampAt[i + 1], lampAt[i + 2])); root.add(im); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(lampAt, 3)); root.add(new THREE.Points(g, glowM)); }
  // 문: 차단봉, 두 짝 나무문
  const doors = [];
  { const g = new THREE.Group(); g.position.set(-2.1, 1.05, -6); box(4.4, 0.16, 0.16, cloth, 2.2, 0, 0, g); root.add(g); doors.push([[g, 'z', 1.35]]); }
  { const L = new THREE.Group(), R = new THREE.Group(); L.position.set(-2.5, 0, -35); R.position.set(2.5, 0, -35); box(2.45, 2.6, 0.16, wood2, 1.23, 1.35, 0, L); box(2.45, 2.6, 0.16, wood2, -1.23, 1.35, 0, R); root.add(L, R); doors.push([[L, 'y', 1.75], [R, 'y', -1.75]]); }
  { const L = new THREE.Group(), R = new THREE.Group(); L.position.set(4.3, 0, -68.2); R.position.set(7.7, 0, -68.2); box(1.66, 2.5, 0.16, wood2, 0.84, 1.3, 0, L); box(1.66, 2.5, 0.16, wood2, -0.84, 1.3, 0, R); root.add(L, R); doors.push([[L, 'y', 1.75], [R, 'y', -1.75]]); }
  const swing = [0, 0, 0];
  function openGate(i) { if (i > 2 || open[i]) return; open[i] = true; rev++; }

  // ───────── 항아리와 상자 ─────────
  const jarG = new THREE.LatheGeometry([[0, 0], [0.17, 0], [0.27, 0.18], [0.29, 0.34], [0.2, 0.52], [0.15, 0.56], [0.18, 0.62]].map((p) => new THREE.Vector2(...p)), 12), jarM = mat('#7b4a30', { side: THREE.DoubleSide }), bit = new THREE.TetrahedronGeometry(0.13, 0), all = [], pm = [], props = [], gone = new Map(); // all: 세 띠의 것 모두, props: 지금 띠의 것(늘 같은 배열), gone: 스테이지마다 부순 것의 번호. 앱이 켜져 있는 동안 기억해요
  const addProp = (x, z, kind) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rnd(TAU);
    if (kind === 'jar') { const j = new THREE.Mesh(jarG, jarM); j.castShadow = !view.low; g.add(j); } else { g.rotation.y = 0; box(0.72, 0.4, 0.46, wood2, 0, 0.2, 0, g); const lid = box(0.76, 0.16, 0.5, wood, 0, 0.47, 0, g); g.userData.lid = lid; box(0.14, 0.16, 0.04, lit, 0, 0.38, 0.25, g); }
    root.add(g); all.push({ x, z, kind, broken: false, y: 0 }); pm.push(g);
  };
  for (const [x, z] of [[-3.7, 4.4], [-3.3, 5.3], [5.2, 6.6], [4.2, 11.4], [-13.4, -12.2], [-13.6, -16], [13.4, -10.6], [3.9, -17], [-14.6, -26.4], [14.6, -27], [-3.6, -31.4], [-14.2, -44], [14.4, -47], [-6.4, -52.6], [9.6, -59], [-12.8, -76], [4.3, -76.4], [16, -84]]) addProp(x, z, 'jar');
  for (const [x, z] of [[-14.8, -23], [-16.2, -55.6], [16.4, -80]]) addProp(x, z, 'chest');
  function show(j, broken) { // 부서진 모습과 멀쩡한 모습
    const g = pm[j], l = g.userData.lid; all[j].broken = broken; if (!l) { g.visible = !broken; return; } l.rotation.x = broken ? -1.9 : 0; l.position.set(0, broken ? 0.62 : 0.47, broken ? -0.32 : 0);
  }
  function breakProp(k) { // props의 k번째를 부수고, 날아갈 조각을 돌려줘요
    const j = mine[k], p = all[j]; if (!p || p.broken) return []; show(j, true); gone.get(land.i).add(j); if (p.kind === 'chest') return [];
    const out = []; for (let n = 0; n < 8; n++) { const m = new THREE.Mesh(bit, jarM); m.position.set(p.x + rnd(-0.2, 0.2), rnd(0.1, 0.5), p.z + rnd(-0.2, 0.2)); m.rotation.set(rnd(TAU), rnd(TAU), 0); m.scale.setScalar(rnd(0.7, 1.3)); m.userData = { shared: true }; out.push(m); } return out;
  }

  // ───────── 졸개 자리 ─────────
  const zones = [[-6, -35], [-35, -64], [-68, -98]].map(([a, b]) => {
    const spots = []; for (let k = 0; k < 3; k++) for (const r of ROOMS) { if (spots.length > 17 || r[1] > a - 1.5 || r[1] < b + 1.5) continue; const t = k * 1.9 + r[0], q = k ? r[2] * 0.58 : 0, x = r[0] + Math.sin(t) * q, z = r[1] + Math.cos(t) * q; if (z > a - 1.2 || z < b + 1.2 || inside(x, z) < 0.9 || MASTERS.some((m) => Math.hypot(m.x - x, m.z - z) < 6) || spots.some((s) => Math.hypot(s.x - x, s.z - z) < 2.8)) continue; spots.push({ x, z }); } // 터마다 한가운데부터 골라요
    return { z0: a, z1: b, spots };
  });

  // ───────── 때와 대결 ─────────
  // 뒤의 세 지역: 3 눈 덮인 고개, 4 붉은 숲, 5 마교 총단. dye는 재질의 색에 곱해서 푸른 빛을 희거나 붉게 돌려요
  const LOOK = {
    3: { sky0: '#4585c6', sky1: '#e9f1f6', fog: '#cddfec', hemi: '#d6e6fa', low: '#aebfd2', sun: '#fff0d6', hill: '#8ba6c0', moon: 0.6, hemiK: 1.7, sunK: 2.4, glow: 0.4, lamp: 8, land: [2.4, 2.6, 6.6], pole: [3, 1.9, 5], leaf: [2.4, 1.6, 5], grass: [2.6, 2.2, 5.4], rock: [2, 2.3, 3.2], tile: [5, 4.6, 4] },
    4: { sky0: '#6b3c68', sky1: '#ffb26c', fog: '#c98468', hemi: '#e6c0b6', low: '#86452e', sun: '#ffc083', hill: '#8a4448', moon: 0.7, hemiK: 1.6, sunK: 2.6, glow: 0.55, lamp: 14, land: [2.1, 0.66, 0.6], pole: [0.9, 0.24, 0.5], leaf: [4.2, 0.36, 0.5], grass: [2.6, 0.7, 0.5], rock: [1.3, 0.8, 0.7], tile: [1.5, 0.8, 0.7] },
    5: { sky0: '#130a19', sky1: '#73282a', fog: '#381923', hemi: '#b48ea8', low: '#5a2c30', sun: '#f0a898', hill: '#2c1420', moon: 1, hemiK: 1.5, sunK: 1.9, glow: 0.85, lamp: 26, land: [1.25, 0.55, 1.25], pole: [0.7, 0.22, 0.6], leaf: [1.7, 0.16, 0.4], grass: [1.4, 0.4, 0.7], rock: [0.8, 0.5, 0.6], tile: [1.2, 0.6, 0.6] },
  };
  for (const k in LOOK) for (const n in LOOK[k]) if (typeof LOOK[k][n] === 'string') LOOK[k][n] = col(LOOK[k][n]);
  const TINT = { 0: { land: [1.2, 1.04, 0.78], pole: [1.2, 1.05, 0.7], leaf: [1.35, 1.1, 0.6], grass: [1.3, 1.1, 0.7], rock: [1.1, 1, 0.86], tile: [1, 1, 1] }, 1: { land: [0.74, 1.02, 0.74], pole: [0.8, 1.05, 0.9], leaf: [0.72, 1, 0.8], grass: [0.76, 1.06, 0.76], rock: [0.8, 0.95, 0.88], tile: [0.9, 1, 1] }, 2: { land: [0.92, 0.84, 0.86], pole: [0.8, 0.72, 0.7], leaf: [0.95, 0.72, 0.6], grass: [0.95, 0.8, 0.66], rock: [0.9, 0.9, 1], tile: [0.9, 0.9, 1.05] } }; // 앞의 세 지역이 제 띠가 아닌 띠를 빌려 쓸 때 그 지역의 빛깔로 물들여요
  const ACT = [{ sun: 1, sky: 1, lamp: 1, dim: 1, air: 1 }, { sun: 0.82, sky: 0.88, lamp: 1.25, dim: 0.84, air: 0.56 }, { sun: 1, sky: 1, lamp: 1, dim: 1, air: 1 }, { sun: 0.88, sky: 0.9, lamp: 1.6, dim: 0.92, air: 0.85 }, { sun: 1.14, sky: 0.8, lamp: 1.35, dim: 0.82, air: 0.74 }]; // 스테이지의 성격: 사냥터, 소굴, 사냥터, 정예, 보스 앞마당
  const DYED = { land: ground.material, pole: poleM, leaf: leafM, grass: grass.material, rock: rocks.material, tile }, OWN = {}; for (const n in DYED) OWN[n] = DYED[n].color.clone();
  const tmp = new THREE.Color(), masters = MASTERS.map((m) => ({ ...m })), inn = { x: -3, z: 5.5 };
  function setMood(k) {
    moodAt = k; const q = LOOK[theme], A = ACT[act], set = (c, n, a, b) => (q ? c.copy(q[n]) : c.copy(a).lerp(b, k));
    set(skyU.a.value, 'sky0', DAY.sky0, NIGHT.sky0).multiplyScalar(A.dim); set(skyU.b.value, 'sky1', DAY.sky1, NIGHT.sky1).multiplyScalar(A.dim); set(scene.fog.color, 'fog', DAY.fog, NIGHT.fog).multiplyScalar(A.dim);
    set(hemi.color, 'hemi', DAY.hemi, NIGHT.hemi); set(hemi.groundColor, 'low', DAY.low, NIGHT.low); hemi.intensity = (q ? q.hemiK : lerp(1.7, 1.15, k)) * A.sky; set(sun.color, 'sun', DAY.sun, NIGHT.sun); sun.intensity = (q ? q.sunK : lerp(2.5, 1.7, k)) * A.sun;
    glowM.opacity = Math.min(1, (q ? q.glow : lerp(0.36, 0.75, k)) * A.lamp); lampM.color.set('#ffb468'); for (const l of lights) l.intensity = (q ? q.lamp : lerp(6, 22, k)) * A.lamp; moon.material.opacity = q ? q.moon : lerp(0.55, 1, k); halo.material.opacity = lerp(0.22, 0.5, q ? q.glow : k);
    hills.forEach((h, i) => { if (q) h.material.color.copy(q.hill).lerp(q.sky1, 0.1 + i * 0.2); else h.material.color.copy(tmp.set('#7d9096').lerp(DAY.sky1, 0.12 + i * 0.2)).lerp(col('#1d2937').lerp(NIGHT.sky1, i * 0.22), k); });
  }
  function setTheme(zone, n) { // zone 지역 0~5, n 지역 안의 몇째 스테이지 0~4. 그 스테이지의 띠와 빛깔로 바꿔요. 몇 번을 불러도 같은 모습이에요
    const t = clamp(Math.round(+zone || 0), 0, 5), a = clamp(Math.round(+n || 0), 0, 4), i = t * 5 + a; if (land && land.i === i) return;
    try {
      theme = t; act = a; thick = -1; strip = +TURN[i]; yard = i === 0; const S = STRIP[strip], q = LOOK[t] || (strip === t ? null : TINT[t]), far = (p) => Math.hypot(p.x - S.pad[0], p.z - S.pad[1]) > 4.6;
      if (!gone.has(i)) gone.set(i, new Set()); const lost = gone.get(i); mine = []; props.length = 0;
      all.forEach((p, j) => { if (p.broken !== lost.has(j)) show(j, lost.has(j)); if (p.z > S.z0 && (yard || p.z < S.z1)) { mine.push(j); props.push(p); } });
      land = { i, yard, box: S.box, floor: FLOOR[t], pad: { x: S.pad[0], z: S.pad[1] }, master: { ...MASTERS[strip + 1] }, spots: zones[strip].spots.filter(far).slice(0, 12), step: t === 3 ? stepCold : stepOf, mood: MOODS[t], air: AIR[t], fall: FALL[t] };
      for (const m in DYED) { const c = DYED[m].color.copy(OWN[m]); if (q) { c.r *= q[m][0]; c.g *= q[m][1]; c.b *= q[m][2]; } }
      setMood(moodAt); rev++;
    } catch (e) { report(e, '땅 갈아 끼우기'); }
  }
  const ZERO = new THREE.Matrix4().makeScale(0, 0, 0); let hidden = null;
  function duelMode(on, p) { // 대결 카메라를 가리는 대나무만 잠깐 치워요
    if (hidden) { for (const [i, a, L] of hidden) { bamboo.setMatrixAt(i, a); L.forEach((m, k) => leaves.setMatrixAt(i * 4 + k, m)); } hidden = null; }
    if (on && p) { hidden = []; stalks.forEach((s, i) => { const dx = Math.abs(s.x - p.x), dz = s.z - p.z; if (!(dx < 4.2 && dz > -4 && dz < 9.5)) return; const a = new THREE.Matrix4(), L = []; bamboo.getMatrixAt(i, a); bamboo.setMatrixAt(i, ZERO); for (let k = 0; k < 4; k++) { const m = new THREE.Matrix4(); leaves.getMatrixAt(i * 4 + k, m); L.push(m); leaves.setMatrixAt(i * 4 + k, ZERO); } hidden.push([i, a, L]); }); }
    bamboo.instanceMatrix.needsUpdate = leaves.instanceMatrix.needsUpdate = true;
  }
  const h3 = V();
  function update(dt, hero) {
    const c = ctx.cam, fog = scene.fog; sky.position.copy(c.position);
    if (fog.far !== thick) { const k = ctx.mode === 'title' || ctx.mode === 'pick' ? 1 : ACT[act].air; fog.far = thick = fog.near + (fog.far - fog.near) * k; }
    const mz = c.position.z - 128; moon.position.set(c.position.x + 17, c.position.y + 34, mz); moon.lookAt(c.position); halo.position.copy(moon.position); halo.position.z -= 1; halo.lookAt(c.position); hills.forEach((h, i) => h.position.set(c.position.x * 0.9, -3, c.position.z - 112 - i * 6));
    if (hero) {
      sun.position.set(hero.x + 9, 17, hero.z + 8); sun.target.position.set(hero.x, 0, hero.z - 1);
      h3.set(hero.x, 0.95, hero.z); const d = h3.distanceTo(c.position); h3.project(c); const px = ctx.renderer.getPixelRatio(); hole.uHero.value.set((h3.x * 0.5 + 0.5) * view.w * px, (h3.y * 0.5 + 0.5) * view.h * px); hole.uHeroZ.value = d; hole.uHoleR.value = clamp((view.h * px * 1.9) / d, 30, 420) * (ctx.mode === 'duel' ? 0 : 1) + 0.001;
      lights[1].position.set(hero.x + 2.5, 3, hero.z - 5);
    }
    for (let i = 0; i < 3; i++) if (open[i] && swing[i] < 1) { swing[i] = Math.min(1, swing[i] + dt / 0.8); const e = 1 - (1 - swing[i]) ** 3; for (const [g, ax, a] of doors[i]) g.rotation[ax] = a * e; }
  }
  setTheme(0, 0);
  return { size: SIZE, zones, start: { x: 0, z: 4 }, inn, masters, flip: 1, setTheme, get land() { return land; }, blocked, groundY, openGate, get gateRev() { return rev; }, props, breakProp, setMood, duelMode, update };
}
