// 사냥터의 터지는 물건(prop.js)을 세우고, 그리고, 터뜨리는 곳. field.js가 매 프레임 step을, 맞힐 때 hit, 기본 공격에 swing, 스킬에 cast, 둘레를 쓸 때 sweep, 땅을 떠날 때 leave를 불러요.
// 부르는 쪽은 표시만 해요. 터지는 일은 모두 step 안에서 일어나서, 물건이 낸 피해(own)로는 스킬도 연계도 금빛 줄도 다시 터지지 않아요.
import { THREE, V, view, arena, clamp, lerp, smooth, rnd, rint, pick, chance, TAU, canvasTex, angDiff, report } from './core.js';
import { PROPS, PROP, PROP_TEST, PROP_KIND, placeOf } from './prop.js';
import { Bag, lathe, patch, aside } from './landkit.js';

const live = (f) => f && f.alive && !(f.drop > 0), heavy = (f) => f.boss || f.big || f.rich;
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const CAP = 10, MARK = 32, FIRE = 60, FROST = 24, ROCK = 18; // 한꺼번에 그리는 끝
const still = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion:reduce)') : null; // 움직임 줄이기를 켠 기기에서는 화면을 흔들지 않아요
const off1 = (x, z, a, b) => { const dx = b.x - a.x, dz = b.z - a.z, k = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1); return Math.hypot(a.x + dx * k - x, a.z + dz * k - z); }; // 점에서 선분까지

// ───────── 모양. 물건마다 그리기는 많아야 둘이에요 ─────────
const gold = '#f4bd3c', spike = (b, x, z, r, h, tx, tz, c, c2) => b.cyl(r, r * 0.8, h * 0.62, x, 0, z, c, 6, tx, tz, 0, 1, false).cyl(r * 0.8, 0, h * 0.38, x + Math.sin(-tz) * h * 0.62, Math.cos(tx) * Math.cos(tz) * h * 0.62, z + Math.sin(tx) * h * 0.62, c2, 6, tx, tz);
const SHAPE = {
  keg: () => { // 붉은 통에 금테, 노란 마름모, 심지. 곁에 작은 통 하나
    const b = new Bag({ ao: 0.16 }), R1 = '#c8402b', R2 = '#d9512f', tub = (k) => lathe(b, [[0.33 * k, 0, '#8c2c20'], [0.37 * k, 0.1 * k, gold], [0.385 * k, 0.17 * k, R1], [0.43 * k, 0.42 * k, R2], [0.385 * k, 0.68 * k, gold], [0.37 * k, 0.75 * k, R1], [0.33 * k, 0.84 * k, '#8a5a34'], [0.28 * k, 0.81 * k, '#a06c40'], [0, 0.81 * k, '#a06c40']], 10);
    b.at(0, 0, 0); tub(1.12);
    for (const a of [0, 2.1, -2.1]) { b.at(Math.sin(a) * 0.475, 0.46, Math.cos(a) * 0.475, a); b.quad([0, -0.2, 0], [0.2, 0, 0], [0, 0.2, 0], [-0.2, 0, 0], '#ffdc4e', [0, 0, 1]).quad([0, -0.1, 0.012], [0.085, -0.02, 0.012], [0, 0.13, 0.012], [-0.085, -0.02, 0.012], '#c02c18', [0, 0, 1]); }
    b.at(0, 0, 0).beam([[0, 0.88, 0], [0.05, 1.06, 0.02], [0.17, 1.16, 0.05]], 0.03, 0.03, '#efe2bd').blob(0.19, 1.18, 0.05, 0.075, 0.075, 0.075, '#fff0a0', 3, 0);
    b.at(0.52, 0, 0.18, 0.5); tub(0.66); return [b.bake()];
  },
  oil: () => { // 배가 부른 검푸른 항아리에 호박빛 띠, 흘러내린 기름
    const b = new Bag({ ao: 0.14 }), D = '#2c6468', D2 = '#3b8083', A = '#ffb22e';
    lathe(b, [[0.2, 0, '#214b4f'], [0.3, 0.12, D], [0.44, 0.38, D2], [0.455, 0.52, A], [0.44, 0.64, A], [0.34, 0.8, D2], [0.19, 0.9, D], [0.17, 0.97, D], [0.26, 1.06, A], [0.22, 1.07, '#ff8a1c'], [0, 1.03, '#ffcf52']], 10);
    for (const s of [-1, 1]) b.beam([[0.2 * s, 0.94, 0], [0.42 * s, 0.94, 0], [0.43 * s, 0.72, 0]], 0.035, 0.035, '#e0a43a');
    for (const [a, h] of [[0.3, 0.42], [-0.5, 0.56], [2.4, 0.5]]) { b.at(0, 0, 0, a); b.beam([[0, 1.03, 0.25], [0, 0.82, 0.36], [0, 0.6, 0.475], [0, h, 0.46]], 0.045, 0.02, '#ff9a1f'); }
    b.at(0, 0, 0).cyl(0.56, 0.5, 0.03, 0.06, 0.005, 0.1, '#e08418', 9); return [b.bake()];
  },
  ice: () => { const b = new Bag({ ao: 0 }); for (const [x, z, r, h, tx, tz, c, c2] of [[0, 0, 0.27, 1.75, 0.03, 0.04, '#7fdcff', '#eafcff'], [0.3, 0.1, 0.19, 1.15, 0.16, -0.3, '#5cc4f4', '#d2f6ff'], [-0.3, 0.06, 0.2, 1.3, 0.1, 0.26, '#8fe4ff', '#f2feff'], [0.08, 0.3, 0.16, 0.85, 0.42, -0.08, '#6ad0fa', '#e2faff'], [-0.1, -0.28, 0.18, 1.05, -0.34, 0.1, '#58bcee', '#c8f2ff'], [-0.42, 0.3, 0.1, 0.5, 0.36, 0.4, '#9feaff', '#ffffff'], [0.46, -0.2, 0.11, 0.6, -0.2, -0.42, '#9feaff', '#ffffff']]) spike(b, x, z, r, h, tx, tz, c, c2); return [b.bake()]; },
  bell: () => { // 붉은 틀, 그리고 매달려 흔들리는 금빛 종(축이 0)
    const b = new Bag({ ao: 0.12 }), R1 = '#c43c2a';
    for (const s of [-1, 1]) b.cyl(0.14, 0.12, 2.1, 0.86 * s, 0, 0, R1, 7).box(0.44, 0.14, 0.62, 0.86 * s, 0.07, 0, '#b7ad98').box(0.3, 0.1, 0.16, 0.86 * s, 1.72, 0, gold);
    b.box(2.3, 0.18, 0.2, 0, 2.1, 0, R1).box(1.9, 0.1, 0.12, 0, 1.78, 0, '#9c2f22');
    b.quad([-1.3, 2.2, 0.42], [1.3, 2.2, 0.42], [1.02, 2.55, 0], [-1.02, 2.55, 0], '#4b6470', [0, 1, 1]).quad([-1.3, 2.2, -0.42], [1.3, 2.2, -0.42], [1.02, 2.55, 0], [-1.02, 2.55, 0], '#3e535e', [0, 1, -1]).box(2.2, 0.1, 0.12, 0, 2.56, 0, gold);
    const c = new Bag({ ao: 0 }); lathe(c, [[0.02, 0, '#8a6420'], [0.07, -0.1, '#c8922c'], [0.26, -0.14, '#e2aa38'], [0.38, -0.27, '#ffd25a'], [0.43, -0.55, '#f0b840'], [0.45, -0.66, '#ffe38a'], [0.46, -0.76, '#dca02e'], [0.5, -0.98, '#ffcf52'], [0.56, -1.12, '#ffe9a0'], [0.46, -1.1, '#7a5418'], [0.36, -0.3, '#5c3e12']], 12);
    for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU; c.at(Math.sin(a) * 0.445, -0.42, Math.cos(a) * 0.445, a).box(0.16, 0.16, 0.05, 0, 0, 0, '#fff0b4'); }
    return [b.bake(), c.bake()];
  },
  tree: (look) => { // 밑동, 그리고 쓰러지는 위쪽(축이 0). 금줄과 흰 종이를 둘러서 여느 나무와 달라요
    const b = new Bag({ ao: 0.14 }), t = new Bag({ ao: 0 }), bam = look === 'bamboo', wood = bam ? '#9cc24a' : look === 'dead' ? '#a08c78' : look === 'peach' ? '#8a5a4a' : '#8a5c3c', cut = '#f0d49a';
    const post = bam ? [[0, 0, 0.12], [0.24, 0.12, 0.1], [-0.22, 0.14, 0.1], [0.06, -0.24, 0.1]] : [[0, 0, 0.23]];
    for (const [x, z, r] of post) { b.cyl(r * 1.15, r, 0.5, x, 0, z, wood, 8).cyl(r * 0.8, r * 0.78, 0.02, x, 0.5, z, cut, 8); t.cyl(r, r * 0.55, bam ? 3.9 : 2.7, x, 0, z, wood, 8); if (bam) for (let i = 1; i < 7; i++) t.cyl(r * 1.12 - i * 0.006, r * 1.12 - i * 0.006, 0.05, x, i * 0.55, z, '#dff08c', 8); }
    const rr = bam ? 0.42 : 0.29; t.cyl(rr, rr, 0.1, 0, 0.62, 0, '#fff0c0', 10, 0, 0, 0, 1, false).cyl(rr + 0.03, rr + 0.03, 0.05, 0, 0.645, 0, '#d8b46a', 10, 0, 0, 0, 1, false);
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + 0.2; t.at(Math.sin(a) * (rr + 0.04), 0.6, Math.cos(a) * (rr + 0.04), a).quad([-0.06, 0, 0], [0.06, 0, 0], [0.1, -0.14, 0], [-0.02, -0.14, 0], '#ffffff', [0, 0, 1]).quad([-0.06, -0.14, 0.01], [0.06, -0.14, 0.01], [0.02, -0.3, 0.01], [-0.1, -0.3, 0.01], '#f4f0e6', [0, 0, 1]); }
    t.at(0, 0, 0); if (!bam) b.quad([-0.14, 0.34, 0.235], [0.14, 0.34, 0.235], [0.1, 0.5, 0.235], [-0.1, 0.5, 0.235], cut, [0, 0, 1]);
    if (look === 'pine') for (const [y, r, h, c] of [[1.15, 1.05, 1.15, '#3f8a4c'], [1.95, 0.85, 1.1, '#4c9d55'], [2.75, 0.6, 1.25, '#63b463']]) t.cyl(r, 0.02, h, 0, y, 0, c, 8);
    else if (bam) for (let i = 0; i < 12; i++) { const a = i * 2.4, y = 1.5 + i * 0.21, r = 0.5 + (i % 3) * 0.12; t.blob(Math.sin(a) * r, y, Math.cos(a) * r, 0.42, 0.13, 0.3, i % 2 ? '#8ccf4a' : '#a9de62', i + 2, 0, a); }
    else if (look === 'dead') for (const [a, y, l] of [[0.4, 1.3, 1.1], [2.5, 1.7, 1], [4.4, 2, 0.95], [1.4, 2.3, 0.8], [3.4, 2.6, 0.7]]) t.beam([[0, y, 0, 1.3], [Math.sin(a) * l * 0.5, y + 0.3, Math.cos(a) * l * 0.5, 1], [Math.sin(a) * l, y + 1, Math.cos(a) * l, 0.35]], 0.075, 0.075, '#b19c86');
    else { const C = look === 'maple' ? ['#e0452e', '#f06a34', '#c93426'] : ['#ffb0cf', '#ffd0e0', '#ff95bd']; for (const [x, y, z, s, i] of [[0, 2.9, 0, 1, 0], [0.6, 2.3, 0.2, 0.75, 1], [-0.6, 2.4, 0.1, 0.78, 2], [0.1, 2.2, 0.6, 0.7, 1], [0, 2.3, -0.6, 0.72, 2], [0.1, 3.5, 0, 0.62, 1]]) t.blob(x, y, z, s, s * 0.72, s, C[i], i * 7 + 3, 1, x * 3); }
    return [b.bake(), t.bake()];
  },
  rod: () => { // 돌 받침에 꽂힌 쇠 깃대. 세 갈래 끝, 푸른 띠, 빛나는 구슬
    const b = new Bag({ ao: 0.1 }); b.cyl(0.48, 0.38, 0.2, 0, 0, 0, '#a8adb8', 8).cyl(0.32, 0.26, 0.16, 0, 0.2, 0, '#c4c9d4', 8).cyl(0.075, 0.055, 2.7, 0, 0.3, 0, '#7c8ba6', 7);
    for (const y of [0.7, 1.3, 1.9]) b.cyl(0.13, 0.13, 0.08, 0, y, 0, gold, 8);
    b.blob(0, 2.62, 0, 0.2, 0.2, 0.2, '#a8dcff', 5, 1, 0, 0.05).cyl(0.07, 0, 0.62, 0, 2.95, 0, '#dfe9ff', 6);
    for (const s of [-1, 1]) b.beam([[0, 2.9, 0], [0.24 * s, 2.96, 0], [0.26 * s, 3.36, 0, 0.3]], 0.04, 0.04, '#dfe9ff').beam([[0.05 * s, 2.35, 0], [0.34 * s, 2.24, 0.06], [0.42 * s, 1.9, 0.1], [0.56 * s, 1.6, 0.06]], 0.02, 0.1, s > 0 ? '#3f8dff' : '#5fa6ff');
    return [b.bake()];
  },
  tower: (look) => {
    const b = new Bag({ ao: 0.16 }), P1 = '#efe2bf', P2 = '#d8c79c';
    if (look === 'lamp') b.box(0.95, 0.2, 0.95, 0, 0.1, 0, P2).box(0.66, 0.16, 0.66, 0, 0.28, 0, P1).cyl(0.2, 0.17, 0.62, 0, 0.36, 0, P2, 8).box(0.72, 0.14, 0.72, 0, 1.04, 0, P1).box(0.5, 0.42, 0.5, 0, 1.32, 0, P2).box(0.3, 0.28, 0.54, 0, 1.32, 0, '#ffc640').box(0.54, 0.28, 0.3, 0, 1.32, 0, '#ffc640').cyl(0.72, 0.16, 0.34, 0, 1.53, 0, P1, 4, 0, 0, Math.PI / 4).blob(0, 1.96, 0, 0.13, 0.16, 0.13, P2, 4, 1, 0, 0.1);
    else { [[0.62, 0.2], [0.52, 0.19], [0.44, 0.18], [0.34, 0.16], [0.24, 0.14], [0.14, 0.12]].reduce((y, [r, h], i) => { b.blob(Math.sin(i * 2.1) * 0.05, y + h * 0.85, Math.cos(i * 1.7) * 0.05, r, h * 1.15, r * 0.92, i % 2 ? P1 : P2, i * 9 + 4, 1, i, 0.14); return y + h * 1.7; }, 0); b.cyl(0.47, 0.49, 0.09, 0, 0.66, 0, '#d8402c', 10, 0, 0, 0, 1, false).beam([[0.3, 0.7, 0.36], [0.38, 0.5, 0.46], [0.36, 0.24, 0.5]], 0.07, 0.015, '#e8553a'); }
    return [b.bake()];
  },
  bloom: (look) => { // 잎 무더기 위에 핀 큰 꽃 아홉
    const b = new Bag({ ao: 0.1 }), c = new THREE.Color(look || PROP.bloom.c), deep = '#' + c.clone().multiplyScalar(0.72).getHexString(), pale = '#' + c.clone().lerp(new THREE.Color('#ffffff'), 0.35).getHexString();
    for (let i = 0; i < 7; i++) { const a = i * 0.9; b.blob(Math.sin(a) * 0.36, 0.13, Math.cos(a) * 0.36, 0.32, 0.2, 0.26, i % 2 ? '#4f9a4c' : '#66b457', i + 3, 0, a); }
    [[0, 0.72, 0, 0.36], [0.42, 0.5, 0.12, 0.28], [-0.4, 0.54, 0.14, 0.29], [0.12, 0.44, 0.46, 0.29], [-0.18, 0.5, -0.4, 0.27], [0.34, 0.5, -0.34, 0.25], [-0.52, 0.34, -0.2, 0.22], [0.56, 0.3, 0.38, 0.22], [-0.32, 0.32, 0.5, 0.23]].forEach(([x, y, z, r], i) => {
      b.at(0, 0, 0).beam([[x * 0.4, 0.05, z * 0.4], [x, y, z]], 0.02, 0.02, '#4f9a4c').at(x, y, z, i * 1.3); const C = [look || PROP.bloom.c, pale, deep][i % 3];
      for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU, p = (t, s, h) => [Math.sin(a + t) * r * s, h * r, Math.cos(a + t) * r * s]; b.tri(p(0, 0.12, 0), p(-0.42, 0.72, 0.3), p(0.42, 0.72, 0.3), C, [0, 1, 0], 0.9).tri(p(-0.42, 0.72, 0.3), p(0, 1.08, 0.42), p(0.42, 0.72, 0.3), C, [0, 1, 0], 1.08); }
      b.blob(0, r * 0.16, 0, r * 0.24, r * 0.2, r * 0.24, '#ffe46a', i + 1, 0);
    }); return [b.bake()];
  },
};
function flameGeo() { // 불길 한 떨기: 높이가 다른 혀 다섯. 밑은 노랗고 끝은 붉게 옅어져요
  const P = [], K = [], rows = [[0, 0.11, 1, 0.66, 0.1, 0.9], [0.22, 0.15, 1, 0.42, 0.03, 0.95], [0.58, 0.085, 1, 0.16, 0.01, 0.85], [1, 0, 0.8, 0.04, 0.01, 0.1]];
  for (const [x, z, h, w, l] of [[0, 0, 1.15, 1.2, 0.14], [0.17, 0.05, 0.6, 0.8, 0.02], [-0.18, 0.04, 0.72, 0.85, 0.03], [0.05, 0.19, 0.42, 0.8, 0.08], [-0.08, -0.17, 0.82, 0.9, 0.12]]) for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) {
    const v = (r, k) => { const q = rows[r], a = (k / 6) * TAU; return [[x + Math.sin(a) * q[1] * w + l * q[0] * q[0], q[0] * h, z + Math.cos(a) * q[1] * w], q.slice(2)]; }, put = (...L) => { for (const [p, c] of L) { P.push(...p); K.push(...c); } }, a = v(j, i), b = v(j, i + 1), c = v(j + 1, i + 1), d = v(j + 1, i); put(a, b, c); if (j < 2) put(a, c, d);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 4)); return g;
}
const LOOKS = { tree: 'pine', tower: 'cairn', bloom: '' };
// 깨질 때 날아가는 조각 [가로, 높이, 세로, 빛깔]. 한 번 만들어 두고 계속 써요
const BITS = {
  keg: [[0.16, 0.7, 0.05, '#c8402b'], [0.16, 0.6, 0.05, '#d9512f'], [0.5, 0.06, 0.06, gold], [0.3, 0.05, 0.28, '#a06c40']], oil: [[0.34, 0.28, 0.06, '#3b8083'], [0.26, 0.3, 0.06, '#2c6468'], [0.3, 0.14, 0.06, '#ffb22e']], ice: [[0.2, 0.55, 0.18, '#a6ecff'], [0.16, 0.4, 0.14, '#ffffff'], [0.14, 0.34, 0.12, '#62c8f6']],
  tree: [[0.16, 0.3, 0.1, '#f0d49a'], [0.1, 0.34, 0.08, '#8a5c3c'], [0.12, 0.2, 0.08, '#d8b46a']], tower: [[0.26, 0.22, 0.24, '#efe2bf'], [0.2, 0.18, 0.2, '#d8c79c'], [0.3, 0.06, 0.1, '#d8402c']],
};
const bitGeo = new Map(); let bitMat = null;
function bits(kind) { let g = bitGeo.get(kind); if (!g) { g = BITS[kind].map(([w, h, d, c]) => aside(7, () => new Bag({ ao: 0 }).box(w, h, d, 0, 0.5, 0, c).bake())); bitGeo.set(kind, g); } return g; }

export function makeProps(F, H) {
  const { foes, fx, snd, strike } = F, scene = F.ctx.scene, things = [], acts = [], later = [], lifts = [], frosts = [], burns = [], DO = {};
  let here = null, path = [], set = null, art = null, own = 0, show = 1, t = 0, lookT = 0, faults = 0, dead = false, tested = false;
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), A = V(), B = V(), C = new THREE.Color();
  const at = (o, up = 0.06) => V(o.x, (o.y || 0) + up, o.z), ground = (x, z) => F.ground(x, z), ring = (p, c, size, secs = 0.4) => fx('ring', p, { color: c, size, secs, flat: true });
  const nudge = (k) => { if (!still || !still.matches) F.shake(k); }, few = (n) => (view.low || view.few ? Math.ceil(n / 2) : n);
  const wait = (secs, fn) => later.push({ t: secs, fn }); // 물건만의 타이머. 들판의 later와 달리 스킬에서 나온 표시를 물려받지 않아요
  const ALL = PROP_KIND === 'all';
  const up = (o) => o.state === 'up' && show > 0.9;

  // ───────── 때리기: 전체 체력의 몫으로 깎고, 센 적은 물건 하나에 정해진 만큼까지만 ─────────
  const event = (o) => ({ x: o.x, y: o.y, z: o.z, t: 0, took: new Map(), n: 0, dead: 0, slow: false });
  function share(f, k, e) {
    if (!heavy(f) && !f.thief) return k; /* 황금 도적도 센 적처럼 물건 하나에 정해진 만큼까지만 */ const was = e.took.get(f) || 0, got = Math.min(k, (f.boss ? PROPS.boss : PROPS.rich) - was); if (got < 1e-4) return 0; e.took.set(f, was + got);
    return got / ((f.open > 0 ? 1 + f.openK : 1) * (f.boss || f.big ? 1 + F.stat.boss : 1));
  }
  const fell = (e) => { e.dead++; if (e.dead >= PROPS.many && !e.slow) { e.slow = true; H.slow(); } };
  function hurt(f, k, e, o) {
    if (!live(f)) return; const s = share(f, k, e); if (s <= 0) return; own++;
    try { strike(f, { dmg: s * f.max, crit: false }, { via: { x: e.x, z: e.z }, zap: true, quiet: true, blunt: true, main: e.n++ < 3, flung: 1, ...o }); } finally { own--; } if (!f.alive) fell(e);
  }
  function sear(f, k, e) { // 불에 타는 피해. 움찔하지 않고 체력만 줄어요
    const s = share(f, k, e); if (s <= 0) return; if (!f.boss && f.mode !== 'come') H.rouse(f); const q = s * f.max * (f.open > 0 ? 1 + f.openK : 1); f.hp -= q;
    f.scald = (f.scald || 0) + q; if ((f.scaldN = (f.scaldN || 0) + 1) % 2 === 0 || f.hp <= 0) { fx('num', V(f.x + 0.3, f.y + f.fig.height * 0.8, f.z), '', { key: f, val: Math.max(1, f.scald), ink: '#ffb05a' }); f.scald = 0; } f.crack = clamp(1 - f.hp / f.max, 0, 1); f.fig.crack(f.crack);
    if (f.hp <= 0) { own++; try { H.finish(f); } finally { own--; } fell(e); }
  }
  const inR = (p, r) => foes.filter((f) => live(f) && far(f, p) < r);
  const wake = (f) => { if (!f.boss && f.mode !== 'come') H.rouse(f); };
  function stun(f, secs) { if (f.boss || (f.dae && H.firm(f))) return false; f.stunT = Math.max(f.stunT || 0, secs * (heavy(f) ? 0.5 : 1)); H.dropSlam(f); return true; } // 대두목은 여느 기절처럼 큰 공격을 하는 동안에는 안 먹혀요
  function toss(f, p, far1, high) { if (!live(f) || heavy(f)) return; const a = Math.atan2(f.x - p.x, f.z - p.z); F.shove(f, Math.sin(a) * far1, Math.cos(a) * far1); f.hurt = Math.max(f.hurt, 0.45); if (!lifts.some((l) => l.f === f)) lifts.push({ f, t: 0, secs: 0.45, high }); } // 살아남은 졸개도 붕 떠서 바깥으로 밀려요
  function pieces(o, n, power, c = o.kind) {
    if (view.rest) return; if (!bitMat) bitMat = new THREE.MeshLambertMaterial({ vertexColors: true }); const G = bits(c), list = []; n = Math.max(3, few(n));
    for (let i = 0; i < n; i++) { const m = new THREE.Mesh(G[i % G.length], bitMat); m.userData.shared = true; m.position.set(o.x + rnd(-0.3, 0.3), o.y + rnd(-0.2, 0.5), o.z + rnd(-0.3, 0.3)); m.rotation.set(rnd(TAU), rnd(TAU), rnd(TAU)); m.scale.setScalar(rnd(0.8, 1.2)); list.push(m); }
    fx('shards', list, { p: V(o.x, o.y + 0.25, o.z), power });
  }
  function kick(x, z, r, from, skip, kegR = 0) { // 터지는 자리에 든 다른 물건이 뒤따라 터져요. 화약통끼리는 튄 불씨가 조금 더 멀리 가요
    for (const o of things) {
      if (o === skip || !up(o)) continue; const d = Math.hypot(o.x - x, o.z - z), T = PROP[o.kind]; if (d > r + T.size * 0.6 && !(o.kind === 'keg' && d < kegR)) continue;
      if (d > r) for (let i = 0; i < few(4); i++) fx('dart', V(x, from.y + 0.5, z), V(o.x + rnd(-0.2, 0.2), o.y + 0.6, o.z + rnd(-0.2, 0.2)), { secs: PROPS.chain, color: '#ffb04a', size: 1.1 });
      mark(o, from, PROPS.chain);
    }
  }
  function mark(o, from, secs = 0) { if (!up(o)) return false; o.state = 'set'; o.t = secs; o.hot = secs > 0; o.way = Math.atan2(o.x - from.x, o.z - from.z); return true; } // 다음 순간에 터져요
  function spent(o) { o.state = 'wait'; o.s = 0; o.t = PROP_TEST ? 5 : rnd(PROPS.again[0], PROPS.again[1]); }

  // ───────── 여덟 가지 일 ─────────
  DO.keg = (o) => { // 심지가 타고 터져요. 다른 물건이 터뜨렸으면(hot) 심지 없이 바로 터져요
    const T = PROP.keg; o.state = 'lit'; snd('poison', { gain: 0.5, rate: 1.9 }); ring(at(o), '#ffb04a', T.r * 2, T.fuse); let next = 0; const e = event(o); if (o.hot) e.t = T.fuse;
    acts.push({ step(dt) {
      e.t += dt; o.glow = 1 + e.t * 3 + Math.sin(e.t * 60) * 0.35; if ((next -= dt) <= 0) { next = 0.05; fx('spark', V(o.x + 0.2, o.y + 1.2, o.z), { n: 4, color: '#fff0a0', power: 0.7 }); } if (e.t < T.fuse) return false;
      const p = at(o); snd('boom', { gain: 1, rate: 0.95 }); nudge(0.035); fx('burst', p, { color: T.c, size: T.r * 1.9, secs: 0.5 }); ring(p, '#fff0c0', T.r * 2, 0.35); ring(p, T.c, T.r * 2.3, 0.5); fx('impact', V(o.x, o.y + 0.9, o.z), { color: '#ffe9a8', size: 3.4, secs: 0.2 });
      fx('spark', V(o.x, o.y + 0.7, o.z), { n: few(26), color: '#ffc04a', power: 2.1 }); fx('smoke', V(o.x, o.y + 0.9, o.z), { n: few(16), color: '#6e5a4c' }); fx('dust', p, { n: few(12), size: 1.5 }); pieces({ x: o.x, y: o.y + 0.4, z: o.z, kind: 'keg' }, 9, 2.2); scar(o.x, o.z, 2.5, 'burn');
      for (const f of inR(o, T.r)) { hurt(f, T.k, e, { color: T.c }); toss(f, o, T.push, T.lift); } kick(o.x, o.z, T.r, o, o, T.link); spent(o); return true;
    } });
  };
  DO.oil = (o) => { // 깨진 자리가 타올라요
    const T = PROP.oil, p = at(o), e = event(o), lit = new Set(), n = few(16), list = []; let next = 0; spent(o); snd('jar', { gain: 0.9, rate: 0.8 }); snd('boom', { gain: 0.4, rate: 1.6 }); nudge(0.012); pieces({ x: o.x, y: o.y + 0.4, z: o.z, kind: 'oil' }, 7, 1.3);
    fx('splash', p, { color: '#ffb22e', size: T.r * 1.2, secs: 0.45 }); ring(p, T.c, T.r * 2, 0.4); scar(o.x, o.z, T.r, 'oil', T.secs + 0.6); scar(o.x, o.z, T.r * 0.85, 'glow', T.secs);
    for (let i = 0; i < n; i++) { const a = i * 2.4, r = T.r * 0.92 * Math.sqrt((i + 0.6) / n); list.push({ x: o.x + Math.sin(a) * r, z: o.z + Math.cos(a) * r, y: ground(o.x + Math.sin(a) * r, o.z + Math.cos(a) * r), s: rnd(0.62, 1.05), a: rnd(9) }); }
    const fire = (f) => { if (lit.has(f) || !live(f)) return; lit.add(f); burns.push({ f, e, lit, left: T.keep, passed: false, tick: T.tick }); wake(f); };
    acts.push({ fire: list, get k() { return smooth(0, 0.18, e.t) * (1 - smooth(T.secs - 0.5, T.secs, e.t)); }, step(dt) {
      e.t += dt; if ((next -= dt) <= 0) { next = T.tick; for (const f of inR(e, T.r)) { fire(f); sear(f, T.k * T.tick, e); } if (e.t < T.secs - 0.6 && !view.rest) fx('spark', V(e.x + rnd(-1.4, 1.4), e.y + 0.5, e.z + rnd(-1.4, 1.4)), { n: 3, color: '#ffb04a', power: 0.5 }); }
      for (const b of burns) if (b.e === e && live(b.f) && far(b.f, e) < T.r) { b.left = T.keep; b.tick = T.tick; } return e.t >= T.secs;
    }, end() { for (const b of burns) if (b.e === e) b.left = Math.min(b.left, 0.4); } }); // 불이 꺼지면 몸에 붙은 불도 곧 꺼져요
  };
  function burnStep(dt) { // 불붙은 채 나온 적. 처음 닿은 적 하나에게 옮겨요
    const T = PROP.oil; for (let i = burns.length - 1; i >= 0; i--) {
      const b = burns[i], f = b.f; if (!live(f) || (b.left -= dt) <= 0) { burns.splice(i, 1); continue; }
      if (b.left > T.keep - dt * 1.5) continue; if ((b.tick -= dt) <= 0) { b.tick = T.tick; sear(f, T.k * T.tick, b.e); } if (b.passed || !f.alive) continue;
      const to = foes.find((o) => live(o) && !b.lit.has(o) && far(o, f) < T.touch); if (!to) continue; b.passed = true; b.lit.add(to); burns.push({ f: to, e: b.e, lit: b.lit, left: T.keep, passed: false, tick: T.tick }); wake(to); fx('spark', V(to.x, to.y + 0.8, to.z), { n: 6, color: '#ffb04a', power: 0.8 });
    }
  }
  DO.ice = (o) => { // 둘레가 얼어붙어요
    const T = PROP.ice, p = at(o), e = event(o); spent(o); snd('split', { gain: 1, rate: 1.5 }); snd('crack', { gain: 0.6, rate: 1.7 }); nudge(0.014); pieces({ x: o.x, y: o.y + 0.7, z: o.z, kind: 'ice' }, 9, 1.7); fx('splash', p, { color: '#dff8ff', size: T.r * 1.5, secs: 0.45 }); ring(p, '#f2fdff', T.r * 2, 0.35); ring(p, T.c, T.r * 2, 0.6); fx('spark', V(o.x, o.y + 1, o.z), { n: few(20), color: '#dff6ff', power: 1.7 }); fx('smoke', V(o.x, o.y + 0.6, o.z), { n: few(10), color: '#dff4ff' }); scar(o.x, o.z, T.r, 'frost', 3);
    for (const f of inR(o, T.r)) { wake(f); if (f.thief) { f.stunT = T.secs; f.cold = Math.max(f.cold || 0, T.secs); continue; } /* 도적은 잠깐 어질하고 느려지기만 해요 */ if (!stun(f, T.secs)) continue; f.iced = H.clock() + f.stunT; f.fig.flash('#9fe2ff', f.stunT); const old = frosts.findIndex((q) => q.f === f); if (old >= 0) frosts.splice(old, 1); frosts.push({ f, e, t: f.stunT, all: f.stunT, a: rnd(TAU) }); }
  };
  function frostStep(dt) { // 언 채로 쓰러지면 파편이 곁의 적에게 튀어요
    const T = PROP.ice; for (let i = frosts.length - 1; i >= 0; i--) {
      const q = frosts[i], f = q.f; if (f.alive && (q.t -= dt) > 0) continue; frosts.splice(i, 1); if (f.alive || f.mode !== 'flee') continue;
      const p = { x: f.x, y: f.y, z: f.z, took: q.e.took, n: 0, dead: q.e.dead, slow: q.e.slow }; snd('crack', { gain: 0.6, rate: 1.6 }); fx('splash', at(p), { color: T.c, size: T.burst * 1.3, secs: 0.35 }); ring(at(p), '#e6f9ff', T.burst * 2, 0.3); fx('spark', V(p.x, p.y + 0.8, p.z), { n: few(10), color: '#dff6ff', power: 1.3 });
      for (const o of inR(p, T.burst)) { fx('dart', V(p.x, p.y + 0.8, p.z), V(o.x, o.y + 0.8, o.z), { secs: 0.1, color: '#c8f2ff', size: 1.1 }); hurt(o, T.k, p, { color: T.c, flung: 0 }); } q.e.dead = p.dead; q.e.slow = p.slow;
    }
  }
  function foeStep() { // 꽃 표시가 떠 있는 동안에는 다른 기술이 약하게 덮어써도 그대로예요. 서 있는 졸개는 물건과 겹치지 않게 비켜요
    const now = H.clock(), K = PROP.bloom.open; for (const f of foes) {
      if (!live(f)) continue; if (f.bloom > now && !(f.open > 0 && f.openK >= K)) { f.open = f.bloom - now; f.openK = K; }
      if (f.mode === 'idle' && !(f.v > 0.2) && show > 0.5) for (const o of things) { if (!(o.s > 0.5) || o.fall > 0) continue; const d = far(f, o), m = PROP[o.kind].size + 0.12 - d; if (m > 0 && d > 1e-3) F.slide(f, ((f.x - o.x) / d) * m, ((f.z - o.z) / d) * m); }
    }
  }
  DO.bell = (o) => { // 울림이 물결로 퍼져요. 지나간 적은 멎고, 다음 한 방이 치명타예요
    const T = PROP.bell, e = event(o), met = new Set(); o.state = 'busy'; o.ring = 0; snd('gong', { gain: 1, rate: 0.62 }); wait(0.18, () => snd('gong', { gain: 0.45, rate: 0.5 })); nudge(0.012); fx('spark', V(o.x, o.y + 1.3, o.z), { n: few(12), color: T.c, power: 1.1 });
    acts.push({ wave: e, step(dt) {
      e.t += dt; o.ring = e.t; const r = T.r * Math.min(1, e.t / T.wave); e.r = r; e.k = 1 - smooth(T.wave * 0.8, T.wave + 0.3, e.t);
      if (e.t < T.wave + 0.1) for (const f of foes) if (live(f) && !met.has(f) && far(f, o) < r) { met.add(f); wake(f); if (f.boss) continue; stun(f, T.secs); f.rung = H.clock() + T.keep; if (met.size < 9) fx('impact', V(f.x, f.y + f.fig.height * 0.6, f.z), { color: T.c, size: 1.1, secs: 0.18 }); }
      if (e.t > 2.2) o.s = Math.max(0, 1 - (e.t - 2.2) / 0.45); if (e.t < 2.65) return false; if (H.seen(o.x, o.z)) fx('dust', at(o), { n: 6, size: 1 }); spent(o); return true;
    } });
  };
  DO.tree = (o) => { // 친 사람의 반대쪽으로 쓰러져요
    const T = PROP.tree, e = event(o), sx = Math.sin(o.way), sz = Math.cos(o.way), C1 = { pine: '#5aa860', bamboo: '#a9de62', maple: '#f06a34', dead: '#c8b49c', peach: '#ffb8d4' }[o.look] || '#8ccf4a'; let down = false; o.state = 'busy'; o.fall = 0;
    snd('split', { gain: 0.9, rate: 0.75 }); pieces({ x: o.x, y: o.y + 0.5, z: o.z, kind: 'tree' }, 5, 1); fx('slash', V(o.x, o.y + 0.55, o.z), { angle: 0.1, size: 2.2, color: '#fff6dd', secs: 0.2, width: 1.2 });
    acts.push({ step(dt) {
      e.t += dt; const k = Math.min(1, e.t / T.fall); o.fall = k * k * k;
      if (k >= 1 && !down) {
        down = true; snd('quake', { gain: 0.7, rate: 1.2 }); nudge(0.03); for (let i = 1; i < 6; i++) { const r = (T.r * i) / 5, x = o.x + sx * r, z = o.z + sz * r, y = ground(x, z); if (i % 2 || !view.low) fx('dust', V(x, y + 0.05, z), { n: few(8), size: 1.3 }); if (i > 2) fx('petals', V(x, y + 0.5, z), { n: few(9), r: 1.5, secs: 0.8, color: C1 }); } scar(o.x + sx * T.r * 0.5, o.z + sz * T.r * 0.5, T.r * 0.5, 'line', 3, o.way);
        for (const f of foes.slice()) { if (!live(f)) continue; const dx = f.x - o.x, dz = f.z - o.z, l = dx * sx + dz * sz, w = Math.abs(dx * sz - dz * sx); if (l < -0.3 || l > T.r + 0.3 || w > T.wide + 0.35) continue; e.x = o.x + sx * l * 0.9; e.z = o.z + sz * l * 0.9; hurt(f, T.k, e, { color: '#fff0c0' }); toss(f, e, 0.5, 0.5); }
        for (let r = 1.5; r < T.r; r += 1.5) kick(o.x + sx * r, o.z + sz * r, T.wide + 0.3, o, o);
      }
      if (e.t > 1.5) o.s = Math.max(0, 1 - (e.t - 1.5) / 0.5); if (e.t < 2) return false; spent(o); o.fall = 0; return true;
    } });
  };
  DO.rod = (o) => { // 벼락이 여러 번 떨어져 가까운 적에게 튀어요
    const T = PROP.rod, e = event(o), gap = T.secs / T.hits; let n = 0, next = 0; o.state = 'busy'; ring(at(o), T.c, T.r * 2, 0.6);
    acts.push({ step(dt) {
      e.t += dt; o.glow = 1.25 + Math.max(0, 1 - (next ? gap - (next - e.t) : 0) * 5) * 1.5;
      if (n < T.hits && e.t >= next) {
        n++; next += gap; const top = V(o.x, o.y + 2.7, o.z); fx('bolt', V(o.x + rnd(-1.2, 1.2), o.y + 10, o.z + rnd(-0.6, 0.6)), top, { color: '#dfeaff', secs: 0.26, width: 2.6 }); fx('impact', top, { color: '#eaf2ff', size: 2, secs: 0.16 }); ring(at(o), '#dfeaff', 2.2, 0.3); snd('zap', { gain: n % 2 ? 0.7 : 0.5, rate: rnd(0.8, 0.95) }); if (n === 1) nudge(0.016);
        for (const f of inR(o, T.r).sort((a, b) => far(a, o) - far(b, o)).slice(0, T.to)) { fx('bolt', top, V(f.x, f.y + f.fig.height * 0.6, f.z), { color: T.c, secs: 0.22, width: 1.5 }); hurt(f, T.k, e, { color: T.c, main: true }); }
      }
      if (e.t > T.secs) { o.glow = 1; o.s = Math.max(0, 1 - (e.t - T.secs) / 0.4); } if (e.t < T.secs + 0.4) return false; fx('smoke', at(o, 0.5), { n: 5, color: '#9aa4b8' }); scar(o.x, o.z, 0.9, 'burn'); spent(o); return true;
    } });
  };
  DO.tower = (o) => { // 돌 여섯이 둘레로 굴러가요. 가까운 적이 있는 쪽부터
    const T = PROP.tower, e = event(o), ways = [], met = new Set(), list = []; snd('crack', { gain: 0.9, rate: 0.7 }); snd('quake', { gain: 0.45, rate: 1.5 }); nudge(0.02); spent(o); pieces({ x: o.x, y: o.y + 0.6, z: o.z, kind: 'tower' }, 6, 1.1); fx('dust', at(o), { n: few(14), size: 1.5 }); scar(o.x, o.z, 1.3, 'burn', 2.5);
    for (const f of inR(o, T.r + 0.6).sort((a, b) => far(a, o) - far(b, o))) { const a = Math.atan2(f.x - o.x, f.z - o.z); if (ways.length < T.lines && ways.every((b) => Math.abs(angDiff(a, b)) > 0.5)) ways.push(a); }
    for (let i = 0, a0 = rnd(TAU); ways.length < T.lines && i < 24; i++) { const a = a0 + i * 2.4; if (i > 16 || ways.every((b) => Math.abs(angDiff(a, b)) > 0.7)) ways.push(a); }
    for (const a of ways) list.push({ a, r: 0.3, x: o.x, z: o.z, y: o.y, stop: false, s: rnd(0.9, 1.15) });
    acts.push({ rocks: list, get k() { return 1 - smooth(T.roll + 0.45, T.roll + 0.8, e.t); }, step(dt) {
      const was = e.t; e.t += dt; const k = Math.min(1, e.t / T.roll), r = 0.3 + (T.r - 0.3) * (1 - (1 - k) * (1 - k));
      for (const s of list) {
        if (was >= T.roll || s.stop) continue; const x = o.x + Math.sin(s.a) * r, z = o.z + Math.cos(s.a) * r; if (F.blocked(x, z)) { s.stop = true; continue; } s.r = r; s.x = x; s.z = z; s.y = ground(x, z);
        for (const f of foes.slice()) if (live(f) && !met.has(f) && Math.hypot(f.x - x, f.z - z) < T.wide + 0.3) { met.add(f); e.x = x - Math.sin(s.a); e.z = z - Math.cos(s.a); hurt(f, T.k, e, { color: T.c }); } kick(x, z, 0.5, o, o);
      }
      if (was < T.roll && e.t >= T.roll) for (const s of list) fx('dust', V(s.x, s.y + 0.05, s.z), { n: 3, size: 0.8 }); return e.t > T.roll + 0.8;
    } });
  };
  DO.bloom = (o) => { // 꽃잎이 흩날리고, 맞은 적에게 꽃 표시가 떠요
    const T = PROP.bloom, p = at(o), c = o.look || T.c; spent(o); snd('palm', { gain: 0.6, rate: 1.3 }); snd('cue', { gain: 0.5, rate: 1.5 }); fx('petals', V(o.x, o.y + 0.6, o.z), { n: few(30), r: T.r, secs: 1.1, color: c }); fx('petals', V(o.x, o.y + 0.9, o.z), { n: few(18), r: T.r * 0.6, secs: 0.9, color: '#ffffff' }); fx('splash', p, { color: c, size: T.r * 0.9, secs: 0.45 }); ring(p, '#ffffff', T.r * 1.5, 0.35); ring(p, c, T.r * 2, 0.55); scar(o.x, o.z, T.r * 0.9, 'petal', 4, 0, c);
    for (const f of inR(o, T.r)) { wake(f); if (f.boss) continue; f.openK = Math.max(f.open > 0 ? f.openK : 0, T.open); f.open = T.secs; f.bloom = H.clock() + T.secs; f.tint = c; fx('spark', V(f.x, f.y + f.fig.height * 0.7, f.z), { n: 5, color: c, power: 0.7 }); }
  };

  // ───────── 세우기 ─────────
  const spotsOf = () => (here && here.spots) || [];
  function free(x, z, s) { // 설 수 있는 자리인지. 값싼 것부터 물어봐요
    const K = PROPS.clear, me = F.me; if (F.blocked(x, z) || Math.hypot(x - me.x, z - me.z) < K.hero || (here.step && here.step(x, z) === 'stepWater')) return false;
    for (const o of things) if (o.s > 0 || o.state === 'rise') { if (Math.hypot(o.x - x, o.z - z) < (PROP_TEST ? 3.2 : PROPS.apart)) return false; }
    for (let i = 0; i < 8; i++) if (F.blocked(x + Math.sin((i * TAU) / 8), z + Math.cos((i * TAU) / 8))) return false;
    for (const f of foes) if (f.alive && Math.hypot(f.x - x, f.z - z) < 1.1) return false; const near = (p, r) => p && Math.hypot(p.x - x, p.z - z) < r; if (PROP_TEST) return !near(here.pad, 1.6);
    if (near(here.pad, K.pad) || near(here.master, K.master) || (F.world.props || []).some((p) => near(p, K.jar))) return false;
    for (let i = 1; i < path.length; i++) if (off1(x, z, path[i - 1], path[i]) < K.path) return false; return !s || H.clear(s.x, s.z, x, z);
  }
  const packs = () => spotsOf().filter((s) => foes.some((f) => f.alive && f.mode === 'idle' && far(f, s) < 3.2)), around = (s, not) => things.reduce((n, o) => n + (o !== not && (o.s > 0 || o.state === 'rise') && far(o, s) < PROPS.near ? 1 : 0), 0);
  function place() { // 물건이 모자란 터 곁부터. 지금 무리가 서 있는 터를 먼저 봐요
    const me = F.me, L = spotsOf(); if (!L.length) return null; const now = new Set(packs()), lack = L.map((s) => Math.max(0, PROPS.want - around(s)) * (now.has(s) ? 3 : 1)); let best = null, bs = -1e9;
    for (let i = 0; i < 64; i++) {
      const s = PROP_TEST ? me : pick(L), a = rnd(TAU), r = PROP_TEST ? rnd(3.1, ALL ? 9 : 5.2) : rnd(PROPS.ring[0], PROPS.ring[1]), x = s.x + Math.sin(a) * r, z = s.z + Math.cos(a) * r; if (!free(x, z, s)) continue;
      let v = rnd(1); for (let j = 0; j < L.length; j++) if (lack[j] && Math.hypot(L[j].x - x, L[j].z - z) < PROPS.near) v += lack[j]; v -= Math.abs(Math.hypot(x - me.x, z - me.z) - 8) * 0.1; if (v > bs) { bs = v; best = { x, z }; }
    } return best;
  }
  function put(o, soft) { const p = place(); if (!p) { o.state = 'wait'; o.s = 0; o.t = 2.5; return false; } o.x = p.x; o.z = p.z; o.y = ground(p.x, p.z); o.yaw = o.kind === 'bell' ? rnd(-0.25, 0.25) : rnd(-0.5, 0.5); o.state = soft ? 'rise' : 'up'; o.t = 0; o.s = soft ? 0.01 : 1; o.glow = 1; o.fall = 0; o.ring = -1; o.roll = rnd(TAU); if (soft && H.seen(o.x, o.z)) fx('dust', at(o), { n: 7, size: 1 }); return true; }
  function kindOf(i, back) { if (ALL) return Object.keys(PROP)[i]; if (PROP_KIND) return PROP_KIND; const [a, b] = set; if (!b) return a; if (PROP_TEST) return i % 2 ? b : a; return back ? (things.filter((o) => o.kind === b && o.state !== 'wait').length < 2 && chance(PROPS.rare) ? b : a) : i % 3 === 1 ? b : a; }
  const lookOf = (k) => (set[2] && set[2][k]) || LOOKS[k] || '';
  function fill() {
    const st = H.stage().kind, n = ALL ? 8 : PROP_TEST ? 3 : Math.max(2, rint(PROPS.n[0], PROPS.n[1]) + (st === 'horde' ? PROPS.horde : st === 'elite' ? PROPS.elite : 0));
    if (here.pad && here.master) path = H.path(here.pad, here.master);
    for (let i = 0; i < n; i++) { const kind = kindOf(i), o = { kind, look: lookOf(kind), x: 0, y: 0, z: 0, yaw: 0, s: 0, state: 'wait', t: 0, way: 0, glow: 1, fall: 0, ring: -1, roll: 0, at: rnd(TAU) }; put(o, false); things.push(o); }
    if (PROP_TEST && !tested) { tested = true; for (const o of things.slice(0, 2)) if (o.s > 0) { const a = Math.atan2(o.x - F.me.x, o.z - F.me.z); for (const r of [2, 1.5, -1.6]) { const x = o.x + Math.sin(a) * r, z = o.z + Math.cos(a) * r; if (!F.blocked(x, z)) { H.pack(x, z); break; } } } }
  }
  function moveOne() { // 무리는 섰는데 곁에 물건이 모자라면, 안 보이는 먼 것을 그리로 옮겨요
    const s = packs().find((p) => around(p) < PROPS.want); if (!s) return; let best = null, bd = 12; for (const o of things) { const d = far(o, F.me); if (up(o) && d > bd && !H.seen(o.x, o.z) && !packs().some((p) => far(o, p) < PROPS.near)) { bd = d; best = o; } } if (best) put(best, true);
  }

  // ───────── 그리기 ─────────
  function build() { // 이 땅에 서는 것만 만들어요. 떠날 때 모두 치워요
    const mat = patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { hole: 1 }), box = new THREE.Group(); scene.add(box); art = { box, mat, kinds: {}, junk: [mat], scars: [] };
    const many = (geo, m, n, order = 0) => { const q = new THREE.InstancedMesh(geo, m, n); q.count = 0; q.frustumCulled = false; q.renderOrder = order; q.raycast = () => {}; box.add(q); art.junk.push(geo, m, q); return q; };
    const list = new Set(ALL ? Object.keys(PROP) : PROP_KIND ? [PROP_KIND] : [set[0], set[1]].filter(Boolean));
    for (const k of list) art.kinds[k] = aside(k.length * 97 + 11, () => SHAPE[k](lookOf(k))).map((g) => { const q = many(g, mat, CAP); q.receiveShadow = true; q.setColorAt(0, C.set('#fff')); return q; });
    const flat = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), foot = canvasTex(128, 128, (g) => { // 발치의 그림자와 금빛 테
      const s = g.createRadialGradient(64, 64, 4, 64, 64, 44); s.addColorStop(0, 'rgba(30,18,8,.55)'); s.addColorStop(0.7, 'rgba(30,18,8,.35)'); s.addColorStop(1, 'rgba(30,18,8,0)'); g.fillStyle = s; g.fillRect(0, 0, 128, 128);
      const r = g.createRadialGradient(64, 64, 34, 64, 64, 63); r.addColorStop(0, 'rgba(255,190,70,0)'); r.addColorStop(0.45, 'rgba(255,196,80,.55)'); r.addColorStop(0.62, 'rgba(255,226,140,1)'); r.addColorStop(0.72, 'rgba(255,190,70,.75)'); r.addColorStop(1, 'rgba(255,160,40,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128);
    }), basic = (map, o) => new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false, ...o });
    art.junk.push(foot); art.foot = many(flat, basic(foot, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), CAP, 1);
    art.fire = many(flameGeo(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide }), FIRE, 4);
    const ic = new Bag({ ao: 0 }); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; spike(ic, Math.sin(a) * 0.34, Math.cos(a) * 0.34, 0.17, 0.62 + (i % 3) * 0.16, Math.cos(a) * 0.16, -Math.sin(a) * 0.16, '#8adfff', '#f0fdff'); }
    art.frost = many(ic.bake(), new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.66, emissive: '#2a5a70', depthWrite: false }), FROST, 3);
    art.rock = many(aside(31, () => new Bag({ ao: 0 }).blob(0, 0, 0, 0.3, 0.28, 0.3, '#efe2bf', 5, 1, 0, 0.3).bake()), new THREE.MeshLambertMaterial({ vertexColors: true }), ROCK);
    const sign = (draw) => { const m = canvasTex(64, 64, draw); art.junk.push(m); return many(new THREE.PlaneGeometry(0.44, 0.44), basic(m, { depthTest: false, fog: false }), MARK, 8); };
    const petal = (g, c, r, d) => { g.fillStyle = c; for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU - Math.PI / 2; g.beginPath(); g.arc(32 + Math.cos(a) * d, 32 + Math.sin(a) * d, r, 0, TAU); g.fill(); } };
    art.flower = sign((g) => { petal(g, '#3a1424', 13.5, 15); petal(g, '#ff8fbd', 10.5, 14.5); petal(g, '#ffd2e4', 5, 17); g.fillStyle = '#ffe46a'; g.beginPath(); g.arc(32, 32, 7.5, 0, TAU); g.fill(); });
    art.star = sign((g) => { const star = (R0, c) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU - Math.PI / 2, r = i % 2 ? R0 * 0.38 : R0; g.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); } g.closePath(); g.fill(); }; star(31, '#3a240a'); star(25, '#ffc83a'); star(14, '#fff6cc'); });
    const pos = [], col = [], idx = [], N = 56, rows = [[0.8, 0.03, 0], [0.97, 0.04, 0.75], [1, 0.05, 1], [1, 0.62, 0]]; // 종소리 물결: 바닥의 테와 낮은 빛의 벽
    for (let j = 0; j < 4; j++) for (let i = 0; i <= N; i++) { const a = (i / N) * TAU; pos.push(Math.sin(a) * rows[j][0], rows[j][1], Math.cos(a) * rows[j][0]); col.push(1, 0.86, 0.48, rows[j][2]); if (j < 3 && i < N) { const q = j * (N + 1) + i; idx.push(q, q + 1, q + N + 1, q + 1, q + N + 2, q + N + 1); } }
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); wg.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); wg.setIndex(idx); art.wave = [0, 1].map(() => { const m = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, fog: false }), q = new THREE.Mesh(wg, m); q.visible = false; q.frustumCulled = false; q.renderOrder = 4; box.add(q); art.junk.push(wg, m); return q; });
    const blot = canvasTex(128, 128, (g) => aside(5, () => { for (let i = 0; i < 26; i++) { const a = i * 2.4, d = 6 + (i % 7) * 5, r = 24 - d * 0.28, x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d, s = g.createRadialGradient(x, y, 0, x, y, r); s.addColorStop(0, 'rgba(255,255,255,.34)'); s.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = s; g.fillRect(0, 0, 128, 128); } })); art.junk.push(blot);
    for (let i = 0; i < 6; i++) { const m = basic(blot, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), q = new THREE.Mesh(flat, m); q.visible = false; q.renderOrder = 1; q.raycast = () => {}; box.add(q); art.junk.push(m); art.scars.push({ q, on: false, t: 0, life: 1, a: 1 }); }
  }
  const INK = { burn: ['#1d120c', 0.5], oil: ['#3a1c08', 0.7], glow: ['#ff8a24', 0.75], frost: ['#d8f6ff', 0.7], line: ['#2a1a10', 0.4], petal: ['#ffffff', 0.45] };
  function scar(x, z, r, kind, secs = 4.5, yaw = rnd(TAU), c = '') { // 바닥에 옅게 남았다가 사라지는 자국
    if (!art) return null; const e = art.scars.find((s) => !s.on) || art.scars.reduce((a, b) => (a.life - a.t < b.life - b.t ? a : b)), [ink, a] = INK[kind]; e.on = true; e.t = 0; e.life = secs; e.a = a; e.q.material.color.set(c || ink); e.q.position.set(x, ground(x, z) + 0.035, z); e.q.rotation.y = yaw; e.q.scale.set(kind === 'line' ? 0.7 : r * 1.15, 1, r * 1.15); return e;
  }
  const lay = (m, n, x, y, z, q, sx, sy = sx, sz = sx) => m.setMatrixAt(n, M.compose(A.set(x, y, z), q, B.set(sx, sy, sz)));
  const done = (m, n) => { m.count = n; m.visible = n > 0; if (n) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } };
  function draw(dt) {
    const used = {}; let nf = 0; for (const k in art.kinds) used[k] = 0; const beat = 0.5 + 0.5 * Math.sin(t * 2.6);
    for (const o of things) {
      const G = art.kinds[o.kind]; if (!G || o.state === 'wait' || o.s <= 0 || show <= 0.01) continue; const n = used[o.kind]; if (n >= CAP) continue; used[o.kind]++;
      let s = smooth(0, 1, o.s) * show, x = o.x, y = o.y, z = o.z; const sw = 0.5 + 0.5 * Math.sin(t * 2.6 + o.at), bright = o.glow > 1 ? o.glow : o.state === 'up' ? 1.1 + sw * 0.28 : 1.1; E.set(0, o.yaw, 0);
      if (o.state === 'rise') { if (o.kind === 'keg') { const r = (1 - smooth(0, 1, o.s)) * 1.6; x += Math.sin(o.roll) * r; z += Math.cos(o.roll) * r; E.set(0, o.roll, 0); E.x = -r * 2.4; y += Math.min(0.3, r * 0.4); s = Math.min(1, o.s * 4) * show; } } Q.setFromEuler(E);
      if (o.state === 'lit') s *= 1 + (o.glow - 1) * 0.06; C.setScalar(bright);
      if (o.kind === 'tree') { lay(G[0], n, x, y, z, Q, s); Q.setFromAxisAngle(A.set(0, 1, 0), o.way); Q2.setFromAxisAngle(A.set(1, 0, 0), o.fall * (Math.PI / 2 - 0.04)); Q.multiply(Q2); Q2.setFromAxisAngle(A.set(0, 1, 0), o.yaw - o.way); Q.multiply(Q2); const g = o.fall > 0 ? lerp(1, 1.75, smooth(0, 1, o.fall)) : 1; lay(G[1], n, x, y + lerp(0.5, 0.25, o.fall) * s, z, Q, s, s * g, s); }
      else { lay(G[0], n, x, y, z, Q, s); if (G[1]) { const w = o.ring >= 0 ? Math.sin(o.ring * 8) * 0.55 * Math.exp(-o.ring * 0.9) : Math.sin(t * 1.3 + o.at) * 0.035; Q2.setFromAxisAngle(A.set(1, 0, 0), w); lay(G[1], n, x, y + 1.76 * s, z, Q.multiply(Q2), s); } }
      for (const m of G) m.setColorAt(n, C); if (o.state === 'up' || o.state === 'set' || o.state === 'rise') { Q.identity(); const w = (PROP[o.kind].size + 0.34) * (0.95 + sw * 0.12) * s; lay(art.foot, nf++, o.x, o.y + 0.05, o.z, Q, w, 1, w); }
    }
    for (const k in art.kinds) for (const m of art.kinds[k]) done(m, used[k]); done(art.foot, nf);
    let fire = 0, rock = 0, wave = 0; Q.identity();
    for (const a of acts) {
      if (a.fire) { for (const p of a.fire) if (fire < FIRE - 16) { const k = a.k * smooth(0.55, 1.35, far(p, F.me)), w = 0.85 + 0.3 * Math.sin(t * 11 + p.a * 5); lay(art.fire, fire++, p.x, p.y + 0.02, p.z, Q, p.s * k * 1.05, p.s * k * w, p.s * k * 1.05); } }
      if (a.rocks) for (const p of a.rocks) if (rock < ROCK) { Q2.setFromAxisAngle(A.set(Math.cos(p.a), 0, -Math.sin(p.a)), p.r * 3.6); lay(art.rock, rock++, p.x, p.y + 0.24, p.z, Q2, p.s * a.k); }
      if (a.wave && wave < 2 && a.wave.r > 0) { const m = art.wave[wave++]; m.visible = true; m.position.set(a.wave.x, a.wave.y + 0.02, a.wave.z); m.scale.set(a.wave.r, 1 + 0.5 * (1 - a.wave.r / PROP.bell.r), a.wave.r); m.material.opacity = a.wave.k; }
    }
    while (wave < 2) art.wave[wave++].visible = false;
    for (const b of burns) if (fire < FIRE && live(b.f)) { const r = b.f.fig.root.position, w = 0.9 + 0.3 * Math.sin(t * 13 + b.f.id); lay(art.fire, fire++, r.x, r.y + 0.55, r.z + 0.1, Q, 0.8, w * 1.1, 0.8); } done(art.fire, fire); done(art.rock, rock);
    let n = 0; for (const q of frosts) if (n < FROST) { const r = q.f.fig.root.position, s = Math.min(1, (q.all - q.t) * 9, q.t * 6) * (q.f.fig.height / 1.7); Q2.setFromAxisAngle(A.set(0, 1, 0), q.a); lay(art.frost, n++, r.x, q.f.y, r.z, Q2, s * 1.15, s * 1.25, s * 1.15); } done(art.frost, n);
    const now = H.clock(), cam = F.ctx.cam.quaternion; let fl = 0, st = 0; for (const f of foes) { if (!live(f)) continue; const y = f.fig.root.position.y + f.fig.height + 0.5 + Math.sin(t * 5 + f.id) * 0.04; let side = 0; if (f.bloom > now && f.open > 0 && fl < MARK) { side = f.rung > now ? 0.22 : 0; lay(art.flower, fl++, f.x - side, y, f.z, cam, 1); } if (f.rung > now && st < MARK) lay(art.star, st++, f.x + side, y, f.z, cam, 1 + 0.12 * Math.sin(t * 9 + f.id)); } done(art.flower, fl); done(art.star, st);
    for (const e of art.scars) { if (!e.on) continue; e.t += dt; if (e.t >= e.life) { e.on = e.q.visible = false; continue; } e.q.visible = true; e.q.material.opacity = e.a * smooth(0, 0.12, e.t) * (1 - smooth(e.life * 0.55, e.life, e.t)); }
  }

  // ───────── 드나들기와 매 프레임 ─────────
  function clear() {
    things.length = acts.length = later.length = frosts.length = burns.length = 0; for (const l of lifts.splice(0)) if (l.f.alive) l.f.hop = 0; here = null; path = []; set = null; tested = false;
    if (!art) return; scene.remove(art.box); for (const x of new Set(art.junk)) x.dispose(); art = null;
  }
  function tick(dt, on) {
    const land = F.world && F.world.land, no = !land || !!arena.on; if (no || (here && here !== land)) { if (here || art) clear(); if (no) return; }
    t += dt; if (!here) { if (!on || !land.spots || !land.spots.length || H.busy()) return; here = land; set = placeOf(H.stage().zone); show = 1; build(); fill(); if (PROP_TEST) globalThis.props = { things, foes, me: () => F.me, cam: F.ctx.cam, pack: H.pack, hit: (o) => mark(o, pos()) }; }
    const quiet = H.busy(); show = clamp(show + (quiet ? -dt : dt) / 0.5, 0, 1); // 보스와 겨룰 때는 스르르 들어갔다가 끝나면 다시 나와요
    if (on) {
      for (let i = later.length - 1; i >= 0; i--) if ((later[i].t -= dt) <= 0) later.splice(i, 1)[0].fn();
      for (const o of things) {
        if (o.state === 'rise') { if ((o.s = Math.min(1, o.s + dt / PROPS.rise)) >= 1) o.state = 'up'; }
        else if (o.state === 'wait') { if (!quiet && (o.t -= dt) <= 0) { o.kind = kindOf(things.indexOf(o), true); o.look = lookOf(o.kind); put(o, true); } }
        else if (o.state === 'set' && (o.t -= dt) <= 0) { const p = o.state; o.state = 'busy'; if (p) DO[o.kind](o); }
      }
      for (const a of acts.slice()) if (a.step(dt)) { const i = acts.indexOf(a); if (i >= 0) acts.splice(i, 1); if (a.end) a.end(); }
      burnStep(dt); frostStep(dt); foeStep();
      for (let i = lifts.length - 1; i >= 0; i--) { const l = lifts[i]; l.t += dt; if (!l.f.alive) { lifts.splice(i, 1); continue; } const k = l.t / l.secs; if (k >= 1) { l.f.hop = 0; lifts.splice(i, 1); } else l.f.hop = Math.sin(k * Math.PI) * l.high; }
      if (!quiet && (lookT -= dt) <= 0) { lookT = 1.5; if (!PROP_TEST) moveOne(); }
    }
    if (art && !view.rest) draw(dt);
  }
  const touch = (x, z, r, from) => { for (const o of things) if (up(o) && Math.hypot(o.x - x, o.z - z) < r + PROP[o.kind].size * 0.4) mark(o, from); };
  const line = (a, b, r, from) => { for (const o of things) if (up(o) && off1(o.x, o.z, a, b) < r + PROP[o.kind].size * 0.4) mark(o, from); };
  const pos = () => ({ x: F.me.x, z: F.me.z });
  return {
    get own() { return own > 0; }, // 지금 물건이 때리는 중인지
    step(dt, on) { if (!PROPS.on || dead) return; try { tick(dt, on); } catch (e) { report(e, '물건'); if (++faults > 3) { dead = true; clear(); } } }, // 잘못돼도 사냥은 이어져요
    leave() { clear(); show = 1; },
    hit(f, q, o) { // 무엇이든 맞을 때마다. 종소리에 멎은 적이면 치명타로 바꿔 줘요
      if (own || !things.length) return q; touch(f.x, f.z, PROPS.touch, o.via || o.by || F.me); if (!(f.rung > H.clock())) return q; f.rung = 0; fx('impact', V(f.x, f.y + f.fig.height * 0.6, f.z), { color: PROP.bell.c, size: 1.9 });
      return q.crit ? q : { ...q, crit: true, dmg: q.dmg * H.crit() };
    },
    swing(T, f) { // 기본 공격이 지나간 자리. 가까이서 치는 쪽은 앞을 쓸고, 멀리서 치는 쪽은 적까지의 줄
      if (!things.length) return; const w = F.wide; F.later(0.16, () => { if (!F.ok()) return; const p = pos(), me = F.me; if (T.gap > 2) { line(p, f.alive ? f : { x: p.x + Math.sin(me.yaw) * T.from, z: p.z + Math.cos(me.yaw) * T.from }, 0.5, p); return; }
        const r = (1.9 + 0.25 * F.job) * w; for (const o of things) if (up(o) && far(o, p) < r + PROP[o.kind].size * 0.4 && Math.abs(angDiff(me.yaw, Math.atan2(o.x - p.x, o.z - p.z))) < 1.45) mark(o, p); });
    },
    cast(n, f) { if (!things.length) return; const r = clamp(n.wide || 1.6, 1.6, 4.5); F.later(0.25, () => { if (!F.ok()) return; const p = pos(); touch(p.x, p.z, r, p); if (f) { line(p, f, 0.6, p); touch(f.x, f.z, 1, p); } }); },
    sweep(p, r) { if (!own && things.length) touch(p.x, p.z, r, F.me); }, // 둘레를 한꺼번에 치는 것
    fly(f) { if (things.length && f.hurl) touch(f.x, f.z, 0.7, { x: f.x - f.fx, z: f.z - f.fz }); }, // 날아가는 적이 들이받는 것
    strike(o) { return mark(o, pos()); }, ready: up, reach: (o) => PROP[o.kind].size,
    near(r) { let best = null, bd = r; for (const o of things) if (up(o)) { const d = far(o, F.me); if (d < bd) { bd = d; best = o; } } return best; },
    inside(o, from) { // 지금 치면 몇이나 걸리는지. 센 적은 셋으로 쳐요
      const T = PROP[o.kind], a = Math.atan2(o.x - from.x, o.z - from.z), sx = Math.sin(a), sz = Math.cos(a); let n = 0;
      for (const f of foes) { if (!live(f) || f.mode === 'idle' || (o.kind === 'bloom' && f.open > 1)) continue; const dx = f.x - o.x, dz = f.z - o.z; if (o.kind === 'tree' ? dx * sx + dz * sz > -0.2 && dx * sx + dz * sz < T.r && Math.abs(dx * sz - dz * sx) < T.wide + 0.3 : Math.hypot(dx, dz) < T.r * 0.92) n += heavy(f) ? 3 : 1; } return n;
    },
    off(a, shoo) { for (const o of things) if (o.s > 0.5 && show > 0.5 && !(o.fall > 0)) shoo(a, o.x, o.z, PROP[o.kind].size + 0.12); }, // 뚫고 지나가지 않아요
    at(px, bd) { let best = null; for (const o of things) if (up(o)) { const h = PROP[o.kind].high, d = Math.min(px(o, h), px(o, h * 0.3), h > 1 ? px(o, h * 1.7) : 1e9); if (d < bd) { bd = d; best = o; } } return best; }, // 손가락에서 가장 가까운 물건
  };
}
