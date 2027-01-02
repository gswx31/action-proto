// 무명검객 세상: 해 질 녘에서 밤 사이의 산골 한 곳. 남에서 북으로 객잔 마당, 객잔 앞길, 깊은 대숲, 산채가 이어져요.
// 길(꺾은선)과 빈 터(원)의 목록을 먼저 정해 두고, 땅 색과 둔덕, 대나무, 바위, 집은 모두 그 목록을 비켜서 놓아요.
// 여기 있는 것은 옛 땅(1-1, 2-1, 3-5)이에요. 나머지 스테이지는 lands.js가 저마다의 땅을 지어 줘요. 새 땅을 못 지으면 이 땅의 띠 셋 가운데 하나를 대신 써요.
import { THREE, TAU, clamp, lerp, smooth, ease, view, report, canvasTex, dotTex } from './core.js';
import { reseed, R, rr, vn, col, tint, sr, lathe, roof, patch, Bag, U, BEND, DEG, MOON, JAR, STONE, STONE2, WOOD, WOOD2, RED, WALL, TILE, TILE2, TILE3, ROPE, STRAW, IRON, BARK, UP, SIDE } from './landkit.js';
import { leafTex, paneTex, paintArt, brush, PANE, GUEST, DOOR, PAPER, ART, SKY_V, SKY_F, RIDGE_V, RIDGE_F, ridgeGeo, stalkGeo, leafGeo, tuftGeo, lanternGeo, flameGeo, pineGeo, mapleGeo, shardGeo, glowGeo, glowMat, propSet, grainStep, probe } from './landkit.js';
import { makeLands } from './lands.js';

// ───────── 자리 ─────────
const SIZE = { x0: -24, x1: 24, z0: -98, z1: 14 };
const START = { x: 0, z: 4 }, INN = { x: -6.2, z: 7.6 };
const MASTER = [[0, -3.5], [0, -33], [6, -62], [0, -90]];
// 졸개가 서는 곳(구역마다 12곳, 서로 3미터 이상, 고수 자리에서 6미터 이상)
const SPOTS = [
  [-6, -35, [-8.6, -11.2], [-6.2, -14.4], [-9.4, -14.6], [9.6, -14.2], [6.6, -17.6], [10.4, -17.8], [-9.6, -20.8], [-6, -23.4], [-9.8, -24.4], [6.4, -23.8], [9.4, -26.6], [1, -15.4]],
  [-35, -68, [-9.6, -45.2], [-6.6, -48], [-10, -48.6], [7, -44], [10.4, -44.6], [8.8, -47.8], [-11.2, -55.6], [-8, -58.6], [-11.6, -59], [16, -52.2], [17.2, -55.4], [-3, -51.6]],
  [-68, -98, [4.4, -74.4], [7.8, -75], [5.8, -78.6], [-5, -74.2], [-8.2, -74.4], [-6.6, -78], [-11.2, -83.8], [-8, -86.2], [-11.2, -87.2], [8.4, -83.4], [11.4, -84.2], [10.2, -87.4]],
];
// 빈 터 [x, z, 반지름]
const CLEAR = [
  [0.7, 2.5, 3.9], [0, -2, 3.3], [-6.6, 8.4, 3.2], [6.2, 7.4, 2.8], // 마당
  [-7.4, -12.4, 4.3], [8, -15.8, 4.5], [-8, -22.2, 4.5], [7.6, -25.4, 4.2], [0, -30.4, 4.5], [15.6, -21.2, 1.5], // 앞길
  [-8.2, -46.6, 4], [8.6, -45.6, 4.4], [-9.6, -57, 4.4], [6, -59, 4.5], [16.2, -53.6, 3.7], [-17.6, -51.8, 1.5], // 대숲
  [6, -76, 4.4], [-6.4, -75.6, 4.4], [-9.6, -85.2, 4.2], [9.6, -85, 4.2], [0, -87.6, 5], [16.8, -91.4, 1.4], // 산채
];
// 길 [너비, x, z, x, z, ...]
const PATHS = [
  [3.4, 0, 9.5, 0, -9], [3, 0, 5, -3.2, 7.4, -6.6, 8.4], [2.8, 1.5, 5, 6.2, 7.4], [2.7, -1, -3.9, -10, -4],
  [3.2, 0, -6, 0, -9, -1.6, -12, 2.2, -17.5, -1.8, -23, 0, -28, 0, -35],
  [2.8, -1.6, -12, -7.4, -12.4], [2.8, 2.2, -17.5, 8, -15.8], [2.8, -1.8, -23, -8, -22.2], [2.8, 0, -27.5, 7.6, -25.4], [2.7, 8, -15.8, 12.6, -18.6, 15.4, -21],
  [3, 0, -35, 0, -41, -3.6, -45, -5.4, -49.4, -1.6, -53, 3.4, -55.2, 6, -58.4, 6, -72],
  [2.8, 0, -41, 4.4, -42.8, 8.6, -45.6], [2.8, -5.4, -47.6, -8.2, -46.6], [2.8, -1.6, -53, -5.6, -55.2, -9.6, -57], [2.8, 8.6, -45.6, 13.4, -48.6, 16.2, -53.6],
  [2.8, 16.2, -53.6, 11.5, -58, 6, -59], [2.7, -8.2, -46.6, -14, -50.2, -17.4, -51.6],
  [3, 6, -76, -6.4, -75.6], [3, 6, -76, 4, -82, 0, -87.6], [3, -6.4, -75.6, -6, -81, -9.6, -85.2], [3, -9.6, -85.2, 0, -87.6], [3, 9.6, -85, 0, -87.6], [2.7, 9.6, -85, 14.2, -89.2, 16.6, -91.2],
];
const JARS = [
  [-2.9, 3.3], [-9.2, 7.6], [7.9, 6.2], [8.4, 7.3], [3.6, 0.4], [-10.9, -12.2], [-4.9, -9.4], [11.9, -15.4], [-11.6, -22.6], [10.9, -24.2],
  [-11.4, -46], [12.1, -46.6], [-12.9, -56.6], [18.9, -53.2], [2.6, -58], [9.3, -78.2], [-9.9, -77.4], [-13, -85.6], [12.9, -85.9],
];
const CHESTS = [[-9.6, -4.1, 0.4], [16.2, -21.8, -0.5], [-18.1, -52.3, 0.6], [17.2, -91.9, -0.6]]; // 객잔 뒤, 바위 뒤, 대나무 뒤, 큰 집 옆 바위 뒤
const DUEL = { back: 9, side: 2.5 }; // 대결 때 비우는 카메라 쪽 자리: 길이와 반 너비
// 옛 땅의 띠 셋(1지역, 2지역, 3지역). 그 띠 밖은 문이 열려 있어도 막혀요. 마당은 1-1에서만 이어져요
const STRIP = [{ z0: -34.3, z1: -6.7, box: [-24.5, -35, 49], pad: [0, -8.4] }, { z0: -67, z1: -35.9, box: [-18.5, -70, 37], pad: [0, -38.2] }, { z0: -99, z1: -68.4, box: [-18.5, -101.5, 37], pad: [6, -71.6] }];
const FLOOR = [[176, 138, 88], [104, 148, 74], [150, 134, 116], [214, 226, 238], [150, 70, 62], [130, 94, 172]], MOODS = [0.1, 0.55, 0.95, 0.15, 0.6, 0.95], AIR = ['birds', 'wind', 'night', 'snow', 'maple', 'demon'], FALL = ['leaf', 'leaf', 'leaf', 'snow', 'maple', 'ember']; // 옛 띠를 쓸 때의 미니맵 바닥색, 때, 소리, 흩날리는 것
const stepOf = (x, z) => (Math.abs(x - 6) < 2.2 && z < -62.5 && z > -68 ? 'stepWood' : z < -35 && z > -68 ? 'stepLeaf' : 'step'), stepCold = (x, z) => (stepOf(x, z) === 'stepWood' ? 'stepWood' : 'stepSnow'); // 뒤엣것은 눈 덮인 빛깔일 때
const _m = new THREE.Matrix4(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _q = new THREE.Quaternion(), _c = new THREE.Color(), _s = new THREE.Vector3(), _v = new THREE.Vector3(), _w = new THREE.Vector3();

// ───────── 길까지의 거리와 땅 높이 ─────────
const SEG = [];
const seg = (ax, az, bx, bz, r) => { const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz; SEG.push({ ax, az, dx, dz, r, k: l > 0 ? 1 / l : 0, z0: Math.min(az, bz) - r - 7, z1: Math.max(az, bz) + r + 7 }); };
for (const [x, z, r] of CLEAR) seg(x, z, x, z, r);
for (const [w, ...p] of PATHS) for (let i = 0; i + 3 < p.length; i += 2) seg(p[i], p[i + 1], p[i + 2], p[i + 3], w / 2);
const ROWS = Array.from({ length: 32 }, (_, i) => SEG.filter((s) => s.z0 < -134 + i * 6 && s.z1 > -140 + i * 6)); // 남북 6미터씩 나눠 가까운 것만 재요
function sd(x, z) { // 길과 빈 터까지의 거리. 안쪽이면 음수, 멀면 7
  const a = ROWS[clamp(Math.floor((z + 140) / 6), 0, 31)]; let d = 7;
  for (let i = 0; i < a.length; i++) {
    const s = a[i], px = x - s.ax, pz = z - s.az, t = clamp((px * s.dx + pz * s.dz) * s.k, 0, 1), ux = px - s.dx * t, uz = pz - s.dz * t;
    const q = Math.sqrt(ux * ux + uz * uz) - s.r; if (q < d) d = q;
  }
  return d;
}
const away = (x, z) => (z > 9 ? Math.min(sd(x, z), Math.abs(x) - 1.9) : sd(x, z)); // 마당 남쪽으로 이어진 큰길(걷지는 못해요)까지 넣은 거리
const zoneAt = (z) => (z > -6 ? 0 : z > -35 ? 1 : z > -68 ? 2 : 3);
const offBox = (x, z, x0, x1, z0, z1) => Math.max(x0 - x, x - x1, z0 - z, z - z1); // 네모 밖으로 나간 거리(안이면 음수)
const creekZ = (x) => -65.5 + 0.35 * Math.sin(x * 0.4 + 1);
function landY(x, z) {
  const ax = Math.abs(x), d = away(x, z), wild = smooth(0, 2.5, Math.min(offBox(x, z, -15.4, 15.4, -6, 12.8), offBox(x, z, -19.7, 19.7, -101, -69.4))); // 마당과 산채 안은 평평해요
  let y = wild * smooth(2.4, 6.4, d) * (0.2 + 0.8 * vn(x * 0.23 + 9, z * 0.23)) * 0.9;
  const ex = ax - 20 + (vn(z * 0.17, x > 0 ? 3.5 : 8.5) - 0.5) * 3; if (ex > 0) y += Math.min(8, ex * 0.55 + ex * ex * 0.05) * smooth(0.8, 3.2, d); // 동서 끝 비탈
  if (z < -101) y += Math.min(10, (-101 - z) * 0.6) * (0.25 + 0.75 * smooth(10, 24, ax)); // 큰 집 뒤는 산과 달이 보이게 낮게
  const c = Math.abs(z - creekZ(x)); if (c < 2.3) y = lerp(-0.95, y, smooth(1.1, 2.2, c)); // 개울
  return y;
}
const deckY = (z) => 0.06 + 0.42 * Math.sin(Math.PI * clamp((-63.1 - z) / 4.9, 0, 1)); // 다리 위
const groundY = (x, z) => (Math.abs(x - 6) < 1.9 && z < -63.1 && z > -68 ? deckY(z) : landY(x, z));
// 남쪽 위에서 42도로 내려다보는 카메라가 길을 볼 수 있게, 그 자리에 설 수 있는 가장 큰 키
function tallest(x, z) {
  if (z > 11) return 1.2 + Math.max(0, z - 12) * 0.32;
  for (let s = 0.8; s < 11; s += 0.9) if (sd(x, z - s) < 0.25) return 0.9 + s * 0.74;
  return 99;
}

// ═════════ 세상 만들기 ═════════
export function makeWorld(ctx) {
  reseed(20261229);
  const { scene } = ctx, low = view.low;
  const B = [new Bag(), new Bag(), new Bag(), new Bag()]; // 구역마다 한 덩어리로 합칠 것: 마당, 앞길, 대숲, 산채
  const lit = new Bag({ uv: 1, ao: 0 }), art = new Bag({ uv: 1, wave: 1, ao: 0 }); // 불 켜진 창, 깃발과 간판
  const lamps = [], fires = [], glow = [], sources = [], chunks = [];
  const root = new THREE.Group(), dome = new THREE.Group(); scene.add(root, dome); // 옛 땅에 붙은 것, 하늘과 산등성이. 새 땅에서는 둘 다 숨겨요
  const words = new Bag({ uv: 1, wave: 1, ao: 0 }), WORDY = new Set([ART.inn, ART.toll, ART.wood, ART.ghost, ART.wine, ART.way]); // 글씨 있는 간판. 뒤의 세 지역이 이 땅을 빌려 쓰면 숨겨요

  // ───────── 재질 ─────────
  const lam = (o) => new THREE.MeshLambertMaterial(o), basic = (o) => new THREE.MeshBasicMaterial(o);
  const fine = low ? 1 : 2, tex = { leaf: leafTex(), pane: paneTex(fine), art: canvasTex(1024 * fine, 512 * fine, (g) => paintArt(g, fine)) };
  const M = {
    earth: patch(lam({ vertexColors: true }), { dye: 1 }),
    paint: patch(lam({ vertexColors: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -2 }), { dye: 1 }), // 땅에 칠한 길. 겹쳐 칠한 차례대로 보여요
    still: patch(lam({ vertexColors: true }), { hole: 1, dye: 1 }), many: patch(lam({ vertexColors: true }), { hole: 1, dye: 1 }), // 하나로 합친 것과 여러 번 찍는 것은 재질을 나눠 둬야 매 프레임 갈아 끼우지 않아요
    stalk: patch(lam({}), { hole: 1, sway: 1, band: 1, dye: 1 }),
    leaf: patch(lam({ map: tex.leaf, alphaTest: 0.36, side: THREE.DoubleSide }), { hole: 1, sway: 1, soft: 1, dye: 1 }),
    tuft: patch(lam({ vertexColors: true, side: THREE.DoubleSide }), { sway: 2, soft: 1, dye: 1 }),
    water: patch(lam({ vertexColors: true }), { water: 1, dye: 1 }),
    ice: patch(lam({ vertexColors: true, emissive: '#123a5c' }), { hole: 1 }), coal: patch(lam({ vertexColors: true, emissive: '#7a1408' }), { hole: 1 }),
    art: patch(lam({ map: tex.art, vertexColors: true, side: THREE.DoubleSide }), { hole: 1, wave: 1 }),
    pane: patch(basic({ map: tex.pane, vertexColors: true, toneMapped: false }), { hole: 1 }),
    lamp: patch(basic({ vertexColors: true, toneMapped: false }), { hole: 1, swing: 1 }),
    flame: patch(basic({ vertexColors: true, toneMapped: false }), { flame: 1 }),
    jar: patch(lam({ vertexColors: true }), { dye: 1 }), piece: lam({ vertexColors: true, side: THREE.DoubleSide }),
    // 그림자에는 구멍을 내지 않고 흔들림만 똑같이 넣어요
    stalkDark: patch(new THREE.MeshDepthMaterial(), { sway: 1 }), leafDark: patch(new THREE.MeshDepthMaterial({ map: tex.leaf, alphaTest: 0.36, side: THREE.DoubleSide }), { sway: 1 }), manyDark: new THREE.MeshDepthMaterial(),
  };
  let asked = 0;
  const write = () => document.fonts.load('60px ' + brush(), '객잔통행세깊은대숲귀면방술가는길').then((got) => { // 붓글씨 글꼴이 늦게 오면 간판을 다시 써요
    if (got.length) { paintArt(tex.art.image.getContext('2d'), fine); tex.art.needsUpdate = true; } else if (asked++ < 8) setTimeout(write, 500 * asked);
  }).catch(() => { /* 바탕 글꼴 그대로 */ });
  try { if (document.fonts && document.fonts.load) write(); } catch (e) { report(e, '간판 글꼴'); }

  const put = (geo, mat, o = {}) => { const m = new THREE.Mesh(geo, mat); m.castShadow = !!o.cast; m.receiveShadow = !!o.recv; m.renderOrder = o.order || 0; m.frustumCulled = !o.always; m.matrixAutoUpdate = false; (o.sky ? dome : root).add(m); return m; };
  // 같은 모양을 남북 20미터씩 잘라 한꺼번에 그려요. hide는 대결 때 상대 둘레 몇 미터까지 숨길지(없으면 늘 그려요)
  function spread(geo, mat, list, o = {}) {
    const bins = new Map();
    for (const t of list) { const k = Math.floor((t.z + 200) / 20), a = bins.get(k); if (a) a.push(t); else bins.set(k, [t]); }
    for (const a of bins.values()) {
      const n = a.length, m = new THREE.InstancedMesh(geo, mat, n), x = new Float32Array(n), z = new Float32Array(n); let z0 = 1e9, z1 = -1e9;
      for (let i = 0; i < n; i++) {
        const t = a[i]; _q.setFromEuler(_e.set(t.rx || 0, t.ry || 0, t.rz || 0)); m.setMatrixAt(i, _m.compose(_v.set(t.x, t.y, t.z), _q, _s.set(t.sx, t.sy, t.sz))); if (t.c) m.setColorAt(i, t.c);
        x[i] = t.ox === undefined ? t.x : t.ox; z[i] = t.oz === undefined ? t.z : t.oz; z0 = Math.min(z0, t.z); z1 = Math.max(z1, t.z);
      }
      m.castShadow = !!o.cast; m.receiveShadow = !!o.recv; m.renderOrder = o.order || 0; m.matrixAutoUpdate = false; if (o.dark) m.customDepthMaterial = o.dark;
      m.computeBoundingSphere(); root.add(m); chunks.push({ only: o.only || 0, m, n, x, z, z0, z1, near: o.hide || 0, keep: o.hide ? m.instanceMatrix.array.slice() : null, cut: false });
    }
  }

  // ───────── 막힌 것 적어 두기(4미터 칸, 사람 반지름 0.35를 더해서) ─────────
  const cells = new Map();
  const lay = (o, x0, z0, x1, z1) => { for (let i = Math.floor((x0 - 0.6) / 4); i <= Math.floor((x1 + 0.6) / 4); i++) for (let j = Math.floor((z0 - 0.6) / 4); j <= Math.floor((z1 + 0.6) / 4); j++) { const k = i * 512 + j, a = cells.get(k); if (a) a.push(o); else cells.set(k, [o]); } };
  const round = (x, z, r) => { const q = r + 0.35; lay({ q, x, z }, x - q, z - q, x + q, z + q); };
  const block = (x0, x1, z0, z1) => lay({ q: 0, x0: x0 - 0.35, x1: x1 + 0.35, z0: z0 - 0.35, z1: z1 + 0.35 }, x0 - 0.35, z0 - 0.35, x1 + 0.35, z1 + 0.35);
  function hit(x, z, pad = 0) {
    const a = cells.get(Math.floor(x / 4) * 512 + Math.floor(z / 4)); if (!a) return false;
    for (let i = 0; i < a.length; i++) { const o = a[i]; if (o.q > 0 ? (x - o.x) * (x - o.x) + (z - o.z) * (z - o.z) < (o.q + pad) * (o.q + pad) : x > o.x0 - pad && x < o.x1 + pad && z > o.z0 - pad && z < o.z1 + pad) return true; }
    return false;
  }
  const nearProp = (x, z, r) => { for (const p of JARS) if (Math.hypot(p[0] - x, p[1] - z) < r) return true; for (const p of CHESTS) if (Math.hypot(p[0] - x, p[1] - z) < r) return true; return false; };

  // ───────── 불빛, 천, 간판 놓기 ─────────
  const puff = (k, x, y, z, s, color, a) => glow.push({ k, x, y, z, s, c: sr(color), a, id: R() }); // k: 0 등불 번짐 1 바닥 빛 2 불 번짐 3 불티 4 반딧불이 5 안개 6 연기 7 바닥 불빛
  const source = (x, y, z, p, fire) => sources.push({ x, y, z, p, fire, d: 0, want: false, used: false }); // 주인공이 가까이 오면 진짜 빛이 옮겨 가는 자리
  const hang = (x, y, z, s = 1, light = 0) => { // 등롱. (x, y, z)는 고리 자리
    lamps.push({ x, y, z, sx: s, sy: s, sz: s, ry: rr(0, TAU) }); puff(0, x, y - 0.33 * s, z, 1.05 * s, '#ff9c4c', 0.5);
    if (light) { puff(1, x, landY(x, z) + 0.06, z, 2.5, '#ff9a4a', 0.2); source(x, y - 0.4, z + 0.15, 1, false); }
  };
  const flame = (x, y, z, s, big = 0) => { // 불꽃 한 줄기. big이면 큰불의 한가운데
    fires.push({ x, y, z, sx: s, sy: s, sz: s, ry: rr(0, TAU) }); if (big < 0) return;
    puff(2, x, y + 0.35 * s, z, big ? 2.8 : 1.6 * s, '#ff8a3a', big ? 0.46 : 0.48); puff(7, x, landY(x, z) + 0.06, z, big ? 6 : 3, '#ff7a30', big ? 0.4 : 0.24);
    for (let i = 0; i < (big ? 12 : 3); i++) puff(3, x + rr(-0.3, 0.3) * s, y + 0.3 * s, z + rr(-0.3, 0.3) * s, rr(0.035, 0.07), '#ffb45a', 1);
    source(x, y + 0.7 * s, z + 0.2, big ? 2.4 : 1.1, true);
  };
  const cloth = (r, x, y, z, w, h, ry = 0, o = {}) => { // (x, y, z)는 위쪽 가운데. hang 1 위가 매인 깃발, 0 판때기
    const { nx = 2, ny = 6, hang: free = 1, c = '#ffffff' } = o, P = [];
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const u = i / nx, v = j / ny; P.push([(u - 0.5) * w, -v * h, 0, (r[0] + u * r[2]) / 1024, 1 - (r[1] + v * r[3]) / 512, free ? Math.pow(v, 1.3) : 0]); }
    const to = WORDY.has(r) ? words : art; to.at(x, y, z, ry); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; to.quad(P[a], P[a + nx + 1], P[a + nx + 2], P[a + 1], c, SIDE[0]); }
  };
  const sign = (r, x, y, z, w, h, ry = 0) => cloth(r, x, y + h / 2, z, w, h, ry, { nx: 1, ny: 1, hang: 0 }); // (x, y, z)는 한가운데
  const pane = (x, y, z, w, h, s, cell) => { const ex = s < 2 ? w / 2 : 0, ez = s < 2 ? 0 : w / 2; lit.at(0, 0, 0).quad([x - ex, y - h / 2, z - ez, cell[0], 0], [x + ex, y - h / 2, z + ez, cell[1], 0], [x + ex, y + h / 2, z + ez, cell[1], 1], [x - ex, y + h / 2, z - ez, cell[0], 1], '#ffffff', SIDE[s]); };
  const stoneLamp = (b, x, z, s = 1) => { // 석등
    const y = landY(x, z), ry = rr(-0.3, 0.3); b.at(x, y, z, ry, s).cyl(0.36, 0.3, 0.14, 0, 0, 0, STONE, 8).cyl(0.14, 0.12, 0.62, 0, 0.14, 0, STONE2, 8).cyl(0.2, 0.32, 0.14, 0, 0.74, 0, STONE, 8);
    b.box(0.4, 0.36, 0.4, 0, 1.06, 0, STONE2).cyl(0.47, 0.12, 0.23, 0, 1.24, 0, '#7f7b6e', 8).cyl(0.07, 0.02, 0.18, 0, 1.46, 0, STONE, 6); lit.at(x, y, z, ry, s);
    for (let i = 0; i < 4; i++) { const d = SIDE[i], ex = i < 2 ? 0.12 : 0, ez = i < 2 ? 0 : 0.12, cx = d[0] * 0.207, cz = d[2] * 0.207; lit.quad([cx - ex, 0.94, cz - ez, PAPER[0], 0.2], [cx + ex, 0.94, cz + ez, PAPER[1], 0.2], [cx + ex, 1.18, cz + ez, PAPER[1], 0.8], [cx - ex, 1.18, cz - ez, PAPER[0], 0.8], '#ffffff', d); }
    puff(0, x, y + 1.08 * s, z, 0.95, '#ffb35c', 0.5); puff(1, x, y + 0.06, z, 2.2, '#ffa04e', 0.2); source(x, y + 1.15, z + 0.3, 0.75, false); round(x, z, 0.34 * s);
  };
  const postLamp = (b, x, z, d = 1) => { // 등롱을 매단 장대. d: 등롱이 걸린 쪽(1 동쪽, -1 서쪽)
    const y = landY(x, z); b.at(x, y, z).cyl(0.17, 0.14, 0.2, 0, 0, 0, STONE, 7).cyl(0.075, 0.055, 2.6, 0, 0, 0, WOOD, 6, 0, rr(-0.03, 0.03)).beam([[0, 2.36, 0], [d * 0.64, 2.48, 0]], 0.035, 0.035, WOOD).beam([[0, 1.98, 0], [d * 0.36, 2.4, 0]], 0.024, 0.024, WOOD2);
    hang(x + d * 0.56, y + 2.44, z, 1, 1); round(x, z, 0.1);
  };
  const rope = (b, a, c, sag, n = 10, w = 0.014, color = '#4a3826') => { const p = []; for (let i = 0; i <= n; i++) { const t = i / n; p.push([lerp(a[0], c[0], t), lerp(a[1], c[1], t) - sag * 4 * t * (1 - t), lerp(a[2], c[2], t)]); } b.at(0, 0, 0).beam(p, w, w, color); };
  const garland = (b, a, c, sag, n) => { rope(b, a, c, sag, 12); for (let i = 1; i <= n; i++) { const t = i / (n + 1); hang(lerp(a[0], c[0], t), lerp(a[1], c[1], t) - sag * 4 * t * (1 - t), lerp(a[2], c[2], t), rr(0.78, 0.92), i % 3 === 2 ? 1 : 0); } };
  const TOP = 0.0125, slab = (b, x, z, r, color) => { // 납작돌. 인물의 발밑 그늘이 가려지지 않게 아주 얇아요
    const n = R() < 0.5 ? 6 : 7, a0 = rr(0, 1), T = [], L = []; for (let i = 0; i < n; i++) { const a = a0 + (i / n) * TAU, q = r * rr(0.84, 1.1), u = Math.sin(a) * q, v = Math.cos(a) * q * 0.82; L.push([x + u, 0, z + v]); T.push([x + u * 0.92, TOP, z + v * 0.92]); }
    const k = rr(1.12, 1.36); b.at(0, 0, 0); for (let i = 0; i < n; i++) { const j = (i + 1) % n; b.tri([x, TOP, z], T[i], T[j], color, UP, k).quad(L[i], L[j], T[j], T[i], color, UP, k * 0.72); }
  };

  // ───────── 객잔 마당 ─────────
  {
    const b = B[0], X = -8.4, Z = 0.8;
    // 객잔 1층: 기단, 벽, 나무 뼈대, 붉은 툇기둥, 아래 지붕
    b.at(X, 0, Z).box(8.7, 0.34, 6.9, 0, 0.17, 0.65, STONE).box(8.95, 0.1, 7.15, 0, 0.3, 0.65, STONE2).box(2.6, 0.18, 0.5, 0, 0.09, 4.35, STONE2);
    b.box(8, 2.6, 5, 0, 1.64, 0, WALL).box(8.06, 0.5, 5.06, 0, 0.6, 0, WOOD2).box(8.1, 0.16, 5.12, 0, 2.62, 0, WOOD);
    for (const s of [-1, 1]) { for (const x of [-4, -2.45, -1.08, 1.08, 2.45, 4]) b.box(0.17, 2.6, 0.1, x, 1.64, s * 2.53, WOOD); for (const z of [-2.5, -0.85, 0.85, 2.5]) b.box(0.1, 2.6, 0.17, s * 4.03, 1.64, z, WOOD); }
    for (const x of [-4.15, -1.5, 1.5, 4.15]) b.cyl(0.14, 0.12, 2.45, x, 0.35, 3.62, RED, 8).box(0.52, 0.13, 0.2, x, 2.7, 3.62, WOOD2);
    b.box(8.7, 0.18, 0.16, 0, 2.86, 3.62, WOOD);
    roof(b, { y: 2.95, z: 0.45, ex: 4.95, ez: 4, rx: 3.55, rz: 2.05, iz: -0.45, rise: 0.95, lift: 0.42 });
    // 2층: 벽, 난간, 위 지붕, 굴뚝
    b.box(7, 2.75, 4, 0, 4.6, 0, WALL).box(7.08, 0.14, 4.08, 0, 3.98, 0, WOOD).box(7.08, 0.16, 4.08, 0, 5.3, 0, WOOD);
    for (const s of [-1, 1]) { for (const x of [-3.5, -1.12, 1.12, 3.5]) b.box(0.14, 2.7, 0.08, x, 4.6, s * 2.03, WOOD); for (const z of [-2, -0.95, 0.95, 2]) b.box(0.08, 2.7, 0.14, s * 3.53, 4.6, z, WOOD); }
    b.box(7.3, 0.06, 0.06, 0, 4.24, 2.46, RED).box(7.3, 0.05, 0.05, 0, 3.98, 2.46, RED); for (let x = -3.6; x < 3.7; x += 0.72) b.box(0.05, 0.62, 0.05, x, 3.95, 2.46, RED);
    roof(b, { y: 5.85, ex: 4.6, ez: 3, rx: 2.4, rise: 1.75, lift: 0.55 });
    b.box(0.56, 4.5, 0.56, -4.45, 2.25, -1.7, '#8a6f5c').box(0.72, 0.14, 0.72, -4.45, 4.5, -1.7, STONE);
    for (let i = 0; i < 5; i++) puff(6, X - 4.45, 4.7, Z - 1.7, 1, '#ffffff', 0.2);
    // 불 켜진 창과 문
    pane(X - 0.5, 1.38, Z + 2.56, 1, 2, 0, DOOR); pane(X + 0.5, 1.38, Z + 2.56, 1, 2, 0, DOOR); pane(X - 3.22, 1.72, Z + 2.56, 1.3, 1.2, 0, PANE); pane(X - 1.76, 1.72, Z + 2.56, 1.1, 1.2, 0, GUEST); pane(X + 1.76, 1.72, Z + 2.56, 1.1, 1.2, 0, PANE); pane(X + 3.22, 1.72, Z + 2.56, 1.3, 1.2, 0, GUEST);
    pane(X + 4.05, 1.72, Z, 1.45, 1.2, 2, PANE); pane(X + 4.05, 1.72, Z + 1.68, 1.4, 1.2, 2, GUEST); pane(X - 2.3, 4.62, Z + 2.03, 1.7, 1.08, 0, PANE); pane(X, 4.62, Z + 2.03, 1.7, 1.08, 0, PANE); pane(X + 2.3, 4.62, Z + 2.03, 1.7, 1.08, 0, GUEST); pane(X + 3.53, 4.62, Z, 1.6, 1.08, 2, PANE);
    for (const x of [-2.3, 0, 2.3]) puff(0, X + x, 4.5, Z + 2.4, 1.5, '#ffb35c', 0.26); puff(0, X + 3.9, 4.5, Z, 1.4, '#ffb35c', 0.24); puff(1, X, 0.42, Z + 4.4, 2.6, '#ffb35c', 0.3); puff(1, X, 0.07, Z + 6, 3.4, '#ffa850', 0.26); puff(1, X + 5.2, 0.07, Z + 0.8, 2.6, '#ffa850', 0.2);
    // 처마 등롱, 지붕 귀 등롱, 툇마루 찻독
    for (const x of [-3, -1, 1, 3]) hang(X + x, 2.83, Z + 4.42, 1, x === -1 || x === 3 ? 1 : 0); hang(X + 4.55, 6.24, Z + 2.96, 1.15); hang(X - 4.55, 6.24, Z + 2.96, 1.15);
    for (const [x, s] of [[-3.75, 1.5], [-3.05, 1.2], [3.1, 1.35]]) { lathe(b.at(X + x, 0.35, Z + 3.05, 0, s), JAR, 9); sign(ART.wine, X + x, 0.35 + 0.31 * s, Z + 3.05 + 0.315 * s, 0.32 * s, 0.32 * s); }
    block(-13.2, -4.05, -2, 4.9);
    // 객잔 깃발: 제목 화면 왼쪽에 크게 보여요
    b.at(-3.05, 0, 4.75, 0.3).cyl(0.21, 0.17, 0.3, 0, 0, 0, STONE, 7).cyl(0.06, 0.045, 5.5, 0, 0, 0, WOOD, 6).beam([[-0.16, 5.22, 0], [1.32, 5.28, 0]], 0.03, 0.03, WOOD).cyl(0.08, 0.01, 0.22, 0, 5.48, 0, '#d9a94e', 6); cloth(ART.inn, -2.42, 5.2, 4.555, 1.12, 3.1, 0.3, { ny: 8 }); round(-3.05, 4.75, 0.1);
    // 우물
    b.at(7.6, 0, 2, 0.35); for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; b.box(0.55, 0.62 + 0.05 * (i % 3), 0.26, Math.sin(a) * 0.74, 0.31, Math.cos(a) * 0.74, i % 2 ? STONE : STONE2, a); }
    b.cyl(0.64, 0.64, 0.02, 0, 0.36, 0, '#26404a', 9).box(0.1, 2, 0.1, -0.86, 1, 0, WOOD).box(0.1, 2, 0.1, 0.86, 1, 0, WOOD).box(1.9, 0.1, 0.1, 0, 1.72, 0, WOOD2).box(2.2, 0.07, 0.92, 0, 2.12, 0.34, STRAW, 0, 0.6).box(2.2, 0.07, 0.92, 0, 2.12, -0.34, STRAW, 0, -0.6, 0, 0.9).box(2.3, 0.1, 0.14, 0, 2.4, 0, '#8a7145').box(0.02, 0.8, 0.02, 0.3, 1.3, 0, ROPE).cyl(0.11, 0.14, 0.22, 0.3, 0.76, 0, WOOD2, 7); round(7.6, 2, 0.88);
    // 짐수레와 짐
    b.at(10.9, 0, 9, 0.4).box(1.3, 0.1, 2.3, 0, 0.74, 0, WOOD2); for (const s of [-1, 1]) { b.box(0.06, 0.32, 2.3, s * 0.64, 0.94, 0, WOOD).box(0.07, 0.07, 1.7, s * 0.5, 0.7, 1.8, WOOD, 0, 0.14).cyl(0.56, 0.56, 0.1, s > 0 ? 0.84 : -0.74, 0.56, -0.1, WOOD, 11, 0, Math.PI / 2).cyl(0.13, 0.13, 0.16, s > 0 ? 0.88 : -0.72, 0.56, -0.1, STRAW, 7, 0, Math.PI / 2); for (let i = 0; i < 3; i++) b.box(0.02, 0.98, 0.07, s * 0.85, 0.56, -0.1, STRAW, 0, (i * Math.PI) / 3); }
    b.blob(-0.22, 1.08, -0.62, 0.42, 0.3, 0.36, '#c2ac7a', 21).blob(0.32, 1.06, -0.2, 0.36, 0.28, 0.4, '#b39c6a', 22).blob(-0.18, 1.42, -0.4, 0.36, 0.24, 0.32, '#cbb685', 23).cyl(0.26, 0.24, 0.6, -0.22, 0.79, 0.55, WOOD2, 8).cyl(0.24, 0.22, 0.54, 0.36, 0.79, 0.7, '#8d6240', 8); round(10.9, 9, 1.3);
    // 장작 헛간
    b.at(13.2, 0, 3.4); for (const x of [-1.05, 1.05]) for (const z of [-1.3, 1.3]) b.box(0.12, x < 0 ? 2.4 : 2.05, 0.12, x, x < 0 ? 1.2 : 1.02, z, WOOD); b.box(2.8, 0.1, 3.4, 0, 2.28, 0, STRAW, 0, 0, -0.17).box(2.86, 0.04, 0.12, 0, 2.36, 1.1, '#8a7145', 0, 0, -0.17).box(2.86, 0.04, 0.12, 0, 2.36, -1.1, '#8a7145', 0, 0, -0.17);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 7 - (j % 2); i++) b.cyl(0.115, 0.115, rr(0.95, 1.1), -0.78 + i * 0.25 + (j % 2) * 0.12, 0.12 + j * 0.2, -0.7, i % 3 ? '#a07a52' : '#8a6644', 6, Math.PI / 2); block(11.9, 14.5, 1.7, 5.1);
    // 감나무
    b.at(12, 0, -3.3).cyl(0.27, 0.18, 1.5, 0, 0, 0, BARK, 7, 0, 0.06).cyl(0.17, 0.08, 1.6, -0.09, 1.45, 0, BARK, 6, 0.5, -0.35).cyl(0.15, 0.07, 1.6, -0.09, 1.45, 0, BARK, 6, -0.42, 0.5);
    [[0.65, 2.95, 0.75, 1], [-0.95, 2.95, -0.55, 1.02], [0, 3.55, 0.05, 1.05], [0.35, 2.7, -0.95, 0.85], [-0.55, 2.75, 0.95, 0.85]].forEach(([x, y, z, s], i) => b.blob(x, y, z, s, s * 0.62, s, ['#94703a', '#a87c38', '#7f7440', '#8b6b36', '#9c7a3e'][i], 31 + i));
    for (let i = 0; i < 13; i++) { const a = i * 2.4, r = 0.7 + 0.75 * ((i * 5) % 7) / 7; b.blob(Math.sin(a) * r, 2.55 + ((i * 3) % 5) * 0.24, Math.cos(a) * r + 0.25, 0.1, 0.09, 0.1, '#ea7f2e', i, 0); } round(12, -3.3, 0.35);
    // 빨랫줄
    b.at(0, 0, 0).cyl(0.05, 0.04, 2, 6.5, 0, -4.7, WOOD, 6, 0, 0.05).cyl(0.05, 0.04, 2, 9.5, 0, -4.7, WOOD, 6, 0, -0.05); rope(b, [6.42, 1.95, -4.7], [9.58, 1.95, -4.7], 0.1, 6, 0.012, ROPE); cloth(ART.cloth, 7.1, 1.86, -4.7, 0.62, 0.92, 0, { ny: 3, c: '#9fb2c4' }); cloth(ART.cloth, 7.95, 1.83, -4.7, 0.7, 1.05, 0, { ny: 3, c: '#e6d8bd' }); cloth(ART.cloth, 8.8, 1.86, -4.7, 0.56, 0.8, 0, { ny: 3, c: '#c0674e' }); round(6.5, -4.7, 0.08); round(9.5, -4.7, 0.08);
    // 평상 둘: 상과 찻주전자, 찻잔
    for (const [x, z, ry] of [[-10.9, 6.6, 0.15], [-2.6, 10.9, -0.2]]) {
      b.at(x, 0, z, ry).box(2, 0.09, 1.5, 0, 0.42, 0, WOOD2); for (const u of [-0.88, 0.88]) for (const v of [-0.64, 0.64]) b.box(0.12, 0.4, 0.12, u, 0.2, v, WOOD); for (let i = 0; i < 5; i++) b.box(0.38, 0.02, 1.46, -0.8 + i * 0.4, 0.472, 0, i % 2 ? '#8f6544' : '#9a6f4b');
      b.box(0.72, 0.05, 0.5, 0.1, 0.76, 0, WOOD).box(0.06, 0.26, 0.4, -0.18, 0.62, 0, WOOD).box(0.06, 0.26, 0.4, 0.38, 0.62, 0, WOOD).cyl(0.075, 0.09, 0.07, -0.04, 0.785, 0.06, '#dfe4dc', 8).cyl(0.09, 0.05, 0.05, -0.04, 0.855, 0.06, '#dfe4dc', 8).cyl(0.02, 0.02, 0.03, -0.04, 0.9, 0.06, '#a34a34', 5).beam([[0.03, 0.82, 0.06, 1], [0.1, 0.86, 0.06, 0.7], [0.13, 0.91, 0.06, 0.4]], 0.018, 0.018, '#dfe4dc').cyl(0.03, 0.045, 0.05, 0.16, 0.785, 0.1, '#e8e2d0', 6).cyl(0.03, 0.045, 0.05, 0.24, 0.785, -0.1, '#e8e2d0', 6).cyl(0.13, 0.15, 0.05, 0.02, 0.785, -0.12, '#a34a34', 8).box(0.5, 0.06, 0.42, -0.6, 0.51, 0.1, '#8f3a2c', 0.2).box(0.5, 0.06, 0.42, 0.72, 0.51, -0.16, '#48627a', -0.3); round(x, z, 1);
    }
    // 등롱 줄: 객잔 지붕에서 마당을 가로질러 문까지
    b.at(6.4, 0, -1.2).cyl(0.18, 0.15, 0.22, 0, 0, 0, STONE, 7).cyl(0.07, 0.05, 3.95, 0, 0, 0, WOOD, 6); round(6.4, -1.2, 0.1);
    garland(b, [-3.82, 6.2, 3.76], [6.4, 3.86, -1.2], 0.85, 6); garland(b, [6.4, 3.8, -1.2], [2.6, 3.36, -6.1], 0.42, 3); garland(b, [-3.5, 3.3, -2.74], [-2.6, 3.36, -6.1], 0.28, 2);
    // 문 0: 통행세 간판과 기둥
    b.at(0, 0, 0); for (const x of [-2.15, 2.15]) b.cyl(0.28, 0.23, 0.3, x, 0, -6.15, STONE, 7).box(0.28, 3.4, 0.28, x, 1.7, -6.15, WOOD).box(0.5, 0.1, 0.42, x, 3.12, -6.15, WOOD2);
    b.box(5.7, 0.22, 0.26, 0, 3.32, -6.15, WOOD).box(5.9, 0.08, 0.5, 0, 3.47, -6.15, TILE).box(2.54, 0.98, 0.07, 0, 2.48, -6.12, '#7c5630').box(0.03, 0.3, 0.03, -0.9, 3.1, -6.12, ROPE).box(0.03, 0.3, 0.03, 0.9, 3.1, -6.12, ROPE); sign(ART.toll, 0, 2.48, -6.075, 2.4, 0.88); hang(-2.62, 3.2, -6.05, 1, 1); hang(2.62, 3.2, -6.05, 1, 1);
    b.box(0.2, 1.25, 0.2, -2.15, 0.62, -5.86, WOOD2).box(0.09, 1.02, 0.12, 2.06, 0.51, -5.8, WOOD2).box(0.09, 1.16, 0.12, 2.24, 0.58, -5.8, WOOD2);
    b.at(3.5, 0, -4.6, -0.3).box(1, 0.07, 0.56, 0, 0.74, 0, WOOD2).box(0.9, 0.66, 0.05, 0, 0.36, 0.2, '#8d6240').box(0.05, 0.7, 0.5, -0.44, 0.36, 0, WOOD).box(0.05, 0.7, 0.5, 0.44, 0.36, 0, WOOD).box(0.34, 0.2, 0.24, -0.2, 0.87, 0, '#a34a34').box(0.14, 0.02, 0.03, -0.2, 0.975, 0, '#3a2418').box(0.36, 0.03, 0.22, 0.24, 0.79, 0.04, '#f0e4c6', 0.2); round(3.5, -4.6, 0.5);
    // 울타리
    for (const s of [-1, 1]) {
      const x0 = s * 2.5, x1 = s * 15.2; b.at(0, 0, 0); for (let i = 0; i <= 9; i++) b.cyl(0.08, 0.06, rr(1.25, 1.5), lerp(x0, x1, i / 9), 0, -6, WOOD, 6, rr(-0.04, 0.04), rr(-0.04, 0.04));
      for (const y of [0.42, 0.98]) b.beam([[x0, y, -5.92], [(x0 + x1) / 2, y + rr(-0.04, 0.04), -5.92], [x1, y, -5.92]], 0.03, 0.035, WOOD2);
      for (let x = 2.65; x < 15.1; x += 0.22) b.box(0.06, rr(0.95, 1.18), 0.025, s * x, 0.56, -6, R() < 0.5 ? '#a89a66' : '#94895a', 0, 0, rr(-0.03, 0.03)); block(Math.min(x0, x1), Math.max(x0, x1), -6.1, -5.9);
    }
    // 돌담
    const wall = (x0, z0, x1, z1) => {
      const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 1.6), w = Math.hypot(x1 - x0, z1 - z0) / n, ry = Math.atan2(z0 - z1, x1 - x0);
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n, h = 1.02 + rr(-0.05, 0.05), x = lerp(x0, x1, t), z = lerp(z0, z1, t); b.at(x, 0, z, ry).box(w + 0.02, h, 0.4, 0, h / 2, 0, i % 2 ? '#a39a85' : '#978e79');
        for (let k = 0; k < 3; k++) b.box(rr(0.24, 0.42), rr(0.16, 0.24), 0.45, rr(-0.55, 0.55), 0.2 + k * 0.28, 0, k % 2 ? STONE : STONE2);
        for (const s of [-1, 1]) { b.quad([-w / 2 - 0.01, h + 0.24, 0], [w / 2 + 0.01, h + 0.24, 0], [w / 2 + 0.01, h, s * 0.36], [-w / 2 - 0.01, h, s * 0.36], TILE, UP); for (const u of [-0.5, 0, 0.5]) b.beam([[u, h + 0.26, 0], [u, h + 0.025, s * 0.37]], 0.04, 0.03, TILE2); } b.box(w + 0.02, 0.09, 0.12, 0, h + 0.28, 0, TILE3);
      }
    };
    wall(15.2, 12.6, 15.2, -5.8); wall(-15.2, 12.6, -15.2, -5.8); wall(2.1, 12.6, 15.2, 12.6); wall(-15.2, 12.6, -2.1, 12.6); block(-15.4, 15.4, 12.4, 12.8); block(15, 15.4, -6, 12.8); block(-15.4, -15, -6, 12.8);
    b.at(0, 0, 12.6); for (const x of [-1.95, 1.95]) b.box(0.36, 1.7, 0.42, x, 0.85, 0, '#978e79').box(0.56, 0.1, 0.62, x, 1.74, 0, TILE).box(0.3, 0.14, 0.34, x, 1.84, 0, TILE3); b.cyl(0.07, 0.06, 3.6, -1.8, 0.82, 0, WOOD2, 7, 0, -Math.PI / 2).cyl(0.06, 0.05, 3.6, -1.8, 0.45, 0, WOOD, 7, 0, -Math.PI / 2); // 남쪽 문은 늘 잠겨 있어요
  }

  // ───────── 객잔 앞길 ─────────
  const rocks = [], rock = (x, z, s, sy = 0.8, solid = true, y = landY(x, z)) => { rocks.push({ x, y: y + s * sy * 0.26, z, rx: rr(-0.16, 0.16), ry: rr(0, TAU), rz: rr(-0.16, 0.16), sx: s * rr(0.92, 1.22), sy: s * sy, sz: s * rr(0.85, 1.08), c: tint('#969082', '#777a68', R()) }); if (solid) round(x, z, s * 0.95); };
  {
    const b = B[1];
    for (const [x, z, s] of [[-3.3, -8.8, 1], [3.1, -20.6, 0.85], [-4.2, -26.8, 0.9], [13.1, -13, 1.1], [-12.6, -17.6, 1.05], [2.9, -10.6, 0.7]]) { // 돌탑
      b.at(x, landY(x, z), z, rr(0, 3), s); let y = 0; for (let i = 0; i < 6; i++) { const r = 0.46 - i * 0.068; b.blob(rr(-0.04, 0.04), y + r * 0.34, rr(-0.04, 0.04), r, r * 0.42, r * 0.9, i % 2 ? STONE2 : STONE, 41 + i, i < 3 ? 1 : 0, i); y += r * 0.62; } round(x, z, 0.42 * s);
    }
    b.at(2.5, 0, -8.3).cyl(0.085, 0.07, 1.75, 0, 0, 0, WOOD, 6, 0, 0.04).box(1.36, 0.46, 0.06, 0.04, 1.36, 0.05, '#8a6238', 0, 0, 0.03).cyl(0.2, 0.17, 0.14, 0, 0, 0, STONE, 7); sign(ART.way, 2.54, 1.36, -8.215, 1.28, 0.41); round(2.5, -8.3, 0.12); // 길 알림판
    postLamp(b, 2.9, -13.6, -1); postLamp(b, -3.9, -18.3, 1); postLamp(b, 5.3, -31.2, -1); postLamp(b, -5.3, -31, 1); postLamp(b, 3.4, -23.6, -1);
    for (const [x, z, s, h] of [[17, -18.6, 1.25, 1.5], [17.4, -88.6, 0.95, 1.7], [-12.9, -9.4, 0.8, 0.9], [13.9, -15.4, 0.75, 0.8], [-13.4, -24.6, 0.9, 1], [3.6, -12, 0.5, 0.7], [12.6, -26.4, 0.7, 0.9], [-5.6, -27.6, 0.55, 0.8], [-2.9, -15.6, 0.42, 0.7], [18, -22.6, 0.8, 1.1], [-14.6, -60.2, 0.8, 0.9], [2.3, -50.2, 0.6, 0.8], [-14.6, -47.4, 0.75, 0.9], [14.6, -44.4, 0.7, 0.9], [11.2, -55, 0.7, 0.8], [0.4, -47.8, 0.55, 0.8], [20.4, -55.6, 0.9, 1], [11.4, -79.6, 0.5, 0.7], [-13.6, -90, 0.7, 0.8], [-3.6, -82.8, 0.4, 0.6]]) rock(x, z, s, h);
    // 문 1: 대나무 벽 사이의 나무문. 작은 기와지붕을 얹었어요
    b.at(0, 0, -35); for (const x of [-2.68, 2.68]) b.cyl(0.32, 0.27, 0.3, x, 0, 0, STONE, 8).cyl(0.18, 0.16, 3.2, x, 0.2, 0, RED, 8).box(0.7, 0.14, 0.24, x, 2.95, 0, WOOD2);
    b.box(6, 0.24, 0.26, 0, 3.05, 0, WOOD).box(5.4, 0.14, 0.18, 0, 2.7, 0, WOOD2); roof(b, { y: 3.2, ex: 3.6, ez: 0.95, rx: 3, rise: 0.62, lift: 0.3, step: 0.34, nv: 3 });
    b.box(2.06, 0.7, 0.07, 0, 2.66, 1.02, '#241a12').box(0.03, 0.2, 0.03, -0.8, 3.08, 1, ROPE).box(0.03, 0.2, 0.03, 0.8, 3.08, 1, ROPE); sign(ART.wood, 0, 2.66, -33.93, 1.96, 0.6); hang(-1.75, 3.02, -34.3, 1, 1); hang(1.75, 3.02, -34.3, 1, 1);
  }

  // ───────── 깊은 대숲 ─────────
  {
    const b = B[2];
    for (const [x, z, s] of [[-2.15, -39.5, 1], [2, -44, 1], [-12.7, -44.2, 0.95], [12.9, -42.6, 1], [-4.9, -59.6, 1], [1.1, -61.3, 1.05], [10.95, -61.2, 1.05], [19.9, -50.9, 0.9], [-1.1, -49.4, 0.95], [-13.9, -52.8, 0.9]]) stoneLamp(b, x, z, s);
    postLamp(b, 2.05, -37.6, -1); postLamp(b, -1.1, -45.8, -1); postLamp(b, 0.9, -57.3, 1); postLamp(b, 14.7, -58.7, -1); postLamp(b, 12.2, -51.3, 1);
    // 길가의 나무 장승
    b.at(-2.4, 0, -37.3, 0.18).cyl(0.23, 0.2, 2.15, 0, 0, 0, '#86623f', 8).cyl(0.31, 0.24, 0.26, 0, 2.12, 0, WOOD, 8).cyl(0.2, 0.15, 0.24, 0, 2.38, 0, WOOD, 8).blob(0, 1.46, 0.22, 0.075, 0.13, 0.1, '#a07850', 3, 0);
    for (const s of [-1, 1]) b.blob(s * 0.1, 1.66, 0.17, 0.068, 0.068, 0.06, '#efe4c8', 5, 0).box(0.045, 0.045, 0.03, s * 0.1, 1.66, 0.235, '#1c120e').box(0.15, 0.035, 0.05, s * 0.1, 1.78, 0.19, '#3a2418', 0, 0, s * -0.35); b.box(0.24, 0.05, 0.05, 0, 1.2, 0.2, RED).box(0.05, 0.7, 0.03, 0, 0.66, 0.215, '#3a2418'); round(-2.4, -37.3, 0.24);
    // 다리: 무지개처럼 살짝 굽은 널다리
    for (let i = 0; i < 18; i++) { const z = -63.24 - i * 0.272, s = (deckY(z - 0.05) - deckY(z + 0.05)) / 0.1; b.at(0, 0, 0).box(rr(3.36, 3.5), 0.07, 0.25, 6 + rr(-0.03, 0.03), deckY(z) - 0.03, z, i % 3 ? '#9a7048' : '#876040', rr(-0.012, 0.012), Math.atan(s), 0, 1.25); }
    for (const x of [4.28, 7.72]) {
      const P = [], Q = [], H = []; for (let i = 0; i <= 8; i++) { const z = -63.1 - (i / 8) * 4.9, y = deckY(z); P.push([x, y - 0.14, z]); Q.push([x, y + 0.86, z]); H.push([x, y + 0.48, z]); if (i % 2 === 0) b.box(0.11, 0.98, 0.11, x, y + 0.42, z, RED, 0, 0, 0, 1.15); }
      b.beam(P, 0.09, 0.1, WOOD).beam(Q, 0.055, 0.045, RED, 1.1).beam(H, 0.03, 0.03, RED, 1.05); b.cyl(0.16, 0.12, 0.2, x, -0.95, -65.5, STONE, 6).box(0.18, 1.2, 0.18, x, -0.4, -64.7, WOOD).box(0.18, 1.2, 0.18, x, -0.4, -66.4, WOOD);
    }
    for (const x of [4.05, 7.95]) { b.at(x, 0, -62.9).cyl(0.08, 0.06, 2.3, 0, 0, 0, WOOD, 6).beam([[0, 2.12, 0], [x < 6 ? 0.4 : -0.4, 2.2, 0]], 0.03, 0.03, WOOD); hang(x + (x < 6 ? 0.34 : -0.34), 2.17, -62.9, 0.9, 1); round(x, -62.9, 0.1); }
    b.at(0, 0, 0); for (const x of [4.3, 7.7]) b.box(0.2, 1.55, 0.2, x, 0.74, -67.72, WOOD).box(0.3, 0.08, 0.3, x, 1.55, -67.72, TILE); // 문 2의 밧줄 기둥
    for (let i = 0; i < 26; i++) { const x = rr(-21, 21), z = creekZ(x) + rr(-1.1, 1.1); if (Math.abs(x - 6) > 2) rock(x, z, rr(0.22, 0.5), 0.7, false, -0.62); }
  }

  // ───────── 산채 ─────────
  {
    const b = B[3], tent = '#8a4a36', tent2 = '#7a5a3c';
    const logs = (x0, z0, x1, z1) => { // 끝을 뾰족하게 깎은 통나무 울짱
      const L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / 0.4); b.at(0, 0, 0);
      for (let i = 0; i <= n; i++) { const x = lerp(x0, x1, i / n) + rr(-0.03, 0.03), z = lerp(z0, z1, i / n) + rr(-0.03, 0.03), h = rr(2.25, 2.75), r = rr(0.165, 0.2), c = i % 3 ? (i % 2 ? '#84603f' : '#75553a') : '#926c48', u = rr(-0.03, 0.03), v = rr(-0.03, 0.03); b.cyl(r, r * 0.94, h, x, 0, z, c, 5, u, v, 0, 1, false).cyl(r * 0.94, 0, 0.42, x - v * h, h - 0.01, z + u * h, '#b08a5c', 5, 0, 0, 0, 1, false); }
      const ox = z1 === z0 ? 0 : x0 > 0 ? -0.19 : 0.19, oz = z1 === z0 ? 0.19 : 0; for (const y of [0.85, 1.85]) b.beam([[x0 + ox, y, z0 + oz], [(x0 + x1) / 2 + ox, y + 0.05, (z0 + z1) / 2 + oz], [x1 + ox, y, z1 + oz]], 0.035, 0.045, ROPE);
    };
    logs(3.75, -69.6, -19.5, -69.6); logs(8.25, -69.6, 19.5, -69.6); logs(-19.5, -70, -19.5, -99.5); logs(19.5, -70, 19.5, -99.5); block(-19.8, 3.9, -69.8, -69.4); block(8.1, 19.8, -69.8, -69.4); block(-19.8, -19.2, -100, -69.4); block(19.2, 19.8, -100, -69.4);
    // 산채 문기둥과 가면 간판
    b.at(6, 0, -69.6); for (const x of [-1.95, 1.95]) b.cyl(0.22, 0.18, 3.7, x, 0, 0, '#6b4a33', 8).box(0.46, 0.1, 0.46, x, 3.7, 0, TILE); b.box(5, 0.24, 0.24, 0, 3.3, 0, WOOD).box(4.5, 0.12, 0.16, 0, 2.95, 0, WOOD2).box(1.12, 1.12, 0.08, 0, 3.2, 0.17, '#241812', 0, 0, Math.PI / 4); sign(ART.plaque, 6, 3.2, -69.37, 0.78, 0.78);
    cloth(ART.cloth, 4.95, 2.89, -69.5, 0.5, 0.8, 0, { ny: 3, c: '#c2442f' }); cloth(ART.cloth, 7.05, 2.89, -69.5, 0.5, 0.8, 0, { ny: 3, c: '#c2442f' }); round(4.05, -69.6, 0.2); round(7.95, -69.6, 0.2);
    // 망루 둘
    for (const [x, z] of [[1.7, -71.6], [10.4, -71.6]]) {
      b.at(x, 0, z); for (const u of [-1, 1]) for (const v of [-1, 1]) b.beam([[u * 0.95, 0, v * 0.95], [u * 0.72, 3.35, v * 0.72]], 0.085, 0.085, WOOD);
      for (const y of [0.9, 2.1]) { const r = 0.95 - y * 0.068; for (const s of [-1, 1]) b.box(r * 2, 0.07, 0.06, 0, y, s * r, WOOD2).box(0.06, 0.07, r * 2, s * r, y, 0, WOOD2); } b.beam([[-0.9, 0.9, 0.9], [0.8, 2.1, 0.82]], 0.03, 0.035, WOOD2).beam([[0.9, 0.9, 0.9], [-0.8, 2.1, 0.82]], 0.03, 0.035, WOOD2);
      b.box(2.1, 0.12, 2.1, 0, 3.4, 0, WOOD2); for (const s of [-1, 1]) { b.box(2.1, 0.07, 0.07, 0, 4.12, s * 1, WOOD).box(0.07, 0.07, 2.1, s * 1, 4.12, 0, WOOD).box(2.06, 0.42, 0.04, 0, 3.72, s * 1, '#a08256').box(0.04, 0.42, 2.06, s * 1, 3.72, 0, '#a08256'); for (const u of [-1, 1]) b.box(0.1, 1.75, 0.1, s * 0.98, 4.3, u * 0.98, WOOD); }
      roof(b, { y: 5.1, ex: 1.5, ez: 1.5, rx: 0, rise: 1.05, lift: 0.12, c: '#8d7547', c2: '#a88d5a', c3: '#7a6440', step: 0.3, nv: 3 }); for (let i = 0; i < 8; i++) b.box(0.5, 0.05, 0.05, 0, 0.35 + i * 0.4, 1.06 - i * 0.032, STRAW);
      sign(ART.plaque, x, 3.74, z + 1.035, 0.5, 0.5); hang(x, 5, z + 0.7, 1, 1); round(x, z, 1.15);
    }
    // 천막 셋
    for (const [x, z, ry, w, l, h, c] of [[-14.6, -74.8, 0.9, 3.2, 3.6, 2.5, tent], [-15.6, -80.6, 1.35, 3, 3.4, 2.4, tent2], [14.9, -76.6, -0.95, 3.2, 3.6, 2.5, tent]]) {
      b.at(x, 0, z, ry); const cut = (t) => { const v = (t - 0.5) * l, y = h - 0.16 * Math.sin(Math.PI * t); return [[-w / 2, 0, v], [-w * 0.22, y * 0.52, v], [0, y, v], [w * 0.22, y * 0.52, v], [w / 2, 0, v]]; };
      for (let i = 0; i < 4; i++) { const A = cut(i / 4), C = cut((i + 1) / 4); for (let j = 0; j < 4; j++) b.quad(A[j], C[j], C[j + 1], A[j + 1], i % 2 ? c : '#b59a6e', [j < 2 ? -1 : 1, 0.5, 0], j === 1 || j === 2 ? 1.06 : 0.95); }
      for (const s of [0, 1]) { const A = cut(s), f = [0, 0, s ? 1 : -1], m = [0, 0, A[0][2]]; for (let j = 0; j < 4; j++) b.tri(m, A[j], A[j + 1], c, f, 0.78); const v = A[0][2] + (s ? 0.02 : -0.02); if (s) b.tri([-w * 0.17, 0, v], [w * 0.17, 0, v], [0, h * 0.62, v], '#241812', f); for (const d of [-1, 1]) b.beam([[d * (w / 2 + 0.08), 0, v], [-d * 0.2, h + 0.34, v]], 0.04, 0.04, WOOD); }
      round(x, z, w * 0.55);
    }
    // 큰 모닥불과 둘러앉는 통나무
    b.at(-1.4, 0, -80.2); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; b.blob(Math.sin(a) * 0.98, 0.1, Math.cos(a) * 0.98, 0.25, 0.2, 0.22, i % 2 ? STONE : '#6f6a5e', 60 + i, 0, a); } for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.2; b.beam([[Math.sin(a) * 0.72, 0.04, Math.cos(a) * 0.72], [Math.sin(a + 0.4) * -0.12, 0.86, Math.cos(a + 0.4) * -0.12]], 0.075, 0.075, i % 2 ? '#4a3326' : '#5c3d2b'); }
    b.cyl(0.62, 0.5, 0.06, 0, 0, 0, '#c4562a', 9); for (const [x, z, a] of [[2, 0.9, 0.5], [-1.8, 1.1, -0.5], [0.3, -2, 1.5]]) b.cyl(0.2, 0.2, 1.3, x - Math.sin(a) * 0.65, 0.2, z - Math.cos(a) * 0.65, '#84603f', 7, Math.PI / 2, 0, a);
    flame(-1.4, 0.12, -80.2, 1.75, 1); for (const [x, z, s] of [[-0.3, 0.12, 1.15], [0.32, 0.05, 1.2], [0.05, -0.32, 1.1], [0.02, 0.34, 0.95]]) flame(-1.4 + x, 0.1, -80.2 + z, s, -1); for (let i = 0; i < 4; i++) puff(6, -1.4, 1.9, -80.2, 1.3, '#ffffff', 0.16); round(-1.4, -80.2, 1.25);
    // 횃불, 화로
    const torch = (x, z, h = 1.75) => { b.at(x, 0, z).cyl(0.06, 0.05, h, 0, 0, 0, WOOD, 6).cyl(0.06, 0.14, 0.2, 0, h - 0.04, 0, IRON, 7).cyl(0.12, 0.1, 0.06, 0, h + 0.14, 0, '#d8662c', 6); flame(x, h + 0.14, z, 0.62); round(x, z, 0.12); };
    for (const [x, z] of [[3.55, -70.9], [8.45, -70.9], [-14.1, -82.9], [14.1, -82.3], [-5.2, -92.9], [4.9, -92.9], [-1.4, -73.4]]) torch(x, z);
    for (const x of [-2.5, 2.5]) { b.at(x, 0, -93); for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; b.beam([[Math.sin(a) * 0.4, 0, Math.cos(a) * 0.4], [Math.sin(a) * 0.16, 0.74, Math.cos(a) * 0.16]], 0.035, 0.035, IRON); } b.cyl(0.26, 0.44, 0.28, 0, 0.7, 0, '#4a4648', 9).cyl(0.36, 0.3, 0.06, 0, 0.95, 0, '#e0682c', 8); flame(x, 0.96, -93, 1.05); flame(x + 0.14, 0.96, -92.92, 0.7, -1); round(x, -93, 0.42); }
    // 큰북
    b.at(6.9, 0, -92.7, -0.35); for (const s of [-1, 1]) b.beam([[s * 0.95, 0, 0.3], [s * 0.62, 1.05, 0]], 0.06, 0.06, WOOD).beam([[s * 0.95, 0, -0.3], [s * 0.62, 1.05, 0]], 0.06, 0.06, WOOD); b.box(1.7, 0.1, 0.1, 0, 0.62, 0, WOOD).cyl(0.72, 0.8, 0.36, 0, 1.45, -0.36, RED, 14, Math.PI / 2).cyl(0.8, 0.72, 0.36, 0, 1.45, 0, RED, 14, Math.PI / 2);
    { const n = 14, r = ART.drum, f = (i) => { const u = Math.sin((i / n) * TAU), v = Math.cos((i / n) * TAU); return [u * 0.72, 1.45 + v * 0.72, 0.366, (r[0] + (0.5 + u * 0.49) * r[2]) / 1024, 1 - (r[1] + (0.5 - v * 0.49) * r[3]) / 512, 0]; }, m = [0, 1.45, 0.366, (r[0] + r[2] / 2) / 1024, 1 - (r[1] + r[3] / 2) / 512, 0]; art.at(6.9, 0, -92.7, -0.35); for (let i = 0; i < n; i++) art.tri(m, f(i + 1), f(i), '#ffffff', SIDE[0]); } round(6.9, -92.7, 0.9);
    // 가면 깃발
    for (const [x, z, h, ry, s] of [[-1.7, -72.1, 4.3, 0.1, 1], [12.7, -72.6, 4.1, -0.12, 1], [-12.7, -78, 4, 0.25, 0.95], [13.7, -80.4, 4, -0.2, 0.95], [-6.6, -93.4, 5, 0.08, 1.25], [9.3, -93.2, 5, -0.1, 1.25]]) {
      b.at(x, 0, z, ry).cyl(0.17, 0.14, 0.22, 0, 0, 0, STONE, 7).cyl(0.06, 0.045, h, 0, 0, 0, WOOD, 6).beam([[-0.62 * s, h - 0.24, 0], [0.62 * s, h - 0.24, 0]], 0.03, 0.03, WOOD).cyl(0.09, 0.0, 0.3, 0, h, 0, '#d9a94e', 6); cloth(ART.mask, x + Math.sin(ry) * 0.06, h - 0.26, z + Math.cos(ry) * 0.06, 1.08 * s, 1.58 * s, ry, { ny: 7 }); round(x, z, 0.12);
    }
    // 큰 집(귀면방)
    b.at(0, 0, -97).box(14.4, 0.5, 6.2, 0, 0.25, 0.3, '#7d776a').box(14.7, 0.1, 6.5, 0, 0.46, 0.3, STONE).box(3.6, 0.26, 0.6, 0, 0.13, 3.7, STONE); b.box(13, 3, 4.6, 0, 2, -0.4, '#6f4a35').box(13.06, 0.5, 4.66, 0, 0.75, -0.4, '#54362a').box(13.1, 0.2, 4.7, 0, 3.3, -0.4, WOOD);
    for (const x of [-6.2, -3.8, -1.55, 1.55, 3.8, 6.2]) b.cyl(0.26, 0.22, 0.16, x, 0.5, 2.75, STONE, 8).cyl(0.19, 0.165, 2.95, x, 0.5, 2.75, RED, 8).box(0.66, 0.15, 0.24, x, 3.3, 2.75, WOOD2).box(0.18, 2.9, 0.1, x, 2, 1.93, WOOD);
    b.box(13.2, 0.24, 0.24, 0, 3.46, 2.75, WOOD); roof(b, { y: 3.55, z: 0.3, ex: 7.7, ez: 3.9, rx: 4.6, rise: 1.85, lift: 0.7, step: 0.42 });
    pane(-0.72, 1.72, -95.06, 1.42, 2.3, 0, DOOR); pane(0.72, 1.72, -95.06, 1.42, 2.3, 0, DOOR); pane(-2.68, 1.9, -95.06, 1.7, 1.3, 0, PANE); pane(2.68, 1.9, -95.06, 1.7, 1.3, 0, GUEST); pane(-5, 1.9, -95.06, 1.7, 1.3, 0, PANE); pane(5, 1.9, -95.06, 1.7, 1.3, 0, PANE);
    b.box(2.86, 1.02, 0.09, 0, 2.92, 4.3, '#1c130e').box(0.04, 0.2, 0.04, -1.1, 3.48, 4.26, ROPE).box(0.04, 0.2, 0.04, 1.1, 3.48, 4.26, ROPE); sign(ART.ghost, 0, 2.92, -92.64, 2.64, 0.88); for (const x of [-5, -2.7, 2.7, 5]) hang(x, 3.46, -92.9, 1.25, Math.abs(x) < 3 ? 1 : 0); for (const x of [-5, -2.68, 0, 2.68, 5]) puff(0, x, 1.9, -94.8, 1.7, '#ffb35c', 0.24); puff(1, 0, 0.58, -94, 3, '#ffa850', 0.26); block(-7.4, 7.4, -100.2, -93.35);
    // 궤짝, 나무통, 창을 꽂은 틀
    for (const [x, z, s, ry] of [[-11.9, -71.4, 0.8, 0.2], [-12.7, -71.7, 0.62, -0.3], [16.6, -72.2, 0.85, 0.4], [16.8, -80.2, 0.75, 0.1], [-17.4, -77.6, 0.8, 0.5], [-10.6, -91.4, 0.8, -0.2]]) { b.at(x, 0, z, ry).box(s, s, s, 0, s / 2, 0, '#8d6642').box(s + 0.04, 0.08, s + 0.04, 0, s * 0.16, 0, WOOD).box(s + 0.04, 0.08, s + 0.04, 0, s * 0.86, 0, WOOD); round(x, z, s * 0.62); }
    for (const [x, z] of [[-13.6, -71.5], [17.6, -73.4], [-17.8, -83.6], [-11.7, -91.9], [16.9, -85]]) { b.at(x, 0, z).cyl(0.3, 0.36, 0.42, 0, 0, 0, '#84603f', 9, 0, 0, 0, 1, false).cyl(0.36, 0.3, 0.42, 0, 0.42, 0, '#8d6642', 9).cyl(0.375, 0.375, 0.06, 0, 0.36, 0, IRON, 9); round(x, z, 0.36); }
    b.at(-15.9, 0, -88.2, 1.2); for (const s of [-1, 1]) b.box(0.1, 1.2, 0.1, s * 0.9, 0.6, 0, WOOD); b.box(1.9, 0.08, 0.08, 0, 1.1, 0, WOOD2).box(1.9, 0.08, 0.08, 0, 0.45, 0, WOOD2); for (let i = 0; i < 5; i++) b.cyl(0.025, 0.02, 2.2, -0.66 + i * 0.33, 0, 0.16, STRAW, 5, -0.12, rr(-0.05, 0.05)).cyl(0.055, 0, 0.3, -0.66 + i * 0.33, 2.16, -0.1, '#8d949a', 4); round(-15.9, -88.2, 0.8);
  }

  // ───────── 움직이는 문 셋 ─────────
  const part = (b, x, y, z) => { const m = new THREE.Mesh(b.bake(), M.still); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; root.add(m); return m; };
  const gates = [[-2.6, 2.6, -6.7, -5.3], [-3.2, 3.2, -35.9, -34.3], [4, 8, -68.4, -67]].map(([x0, x1, z0, z1]) => ({ x0, x1, z0, z1, open: false, t: 0, move: null }));
  { // 문 0: 붉은 띠 차단봉. 돌추가 달려 번쩍 들려요
    const b = new Bag({ ao: 0 }); for (let i = 0; i < 11; i++) b.cyl(0.075, 0.075, 0.4, i * 0.4, 0, 0, i % 2 ? '#e9dcbc' : '#b23f2c', 8, 0, -Math.PI / 2, 0, 1, i === 10);
    b.cyl(0.06, 0.06, 0.7, 0, 0, 0, WOOD, 6, 0, Math.PI / 2).box(0.42, 0.44, 0.4, -0.52, -0.16, 0, STONE2).box(0.06, 0.5, 0.44, -0.52, -0.14, 0, ROPE).box(0.16, 0.16, 0.3, 0, 0, 0, IRON);
    const m = part(b, -2.15, 1.08, -5.8); gates[0].move = (t) => { m.rotation.z = 1.25 * ease.back(t); };
  }
  { // 문 1: 두 짝 나무문이 북쪽으로 활짝 열려요
    const leaf = (d) => { const b = new Bag({ ao: 0.2 }); for (let i = 0; i < 5; i++) b.box(0.465, 2.5, 0.08, d * (0.24 + i * 0.478), 1.33, 0, i % 2 ? '#8a6040' : '#7a5338'); for (const y of [0.42, 2.2]) { b.box(2.36, 0.17, 0.13, d * 1.2, y, 0, WOOD); for (let i = 0; i < 5; i++) b.box(0.07, 0.07, 0.17, d * (0.24 + i * 0.478), y, 0, IRON); } b.box(0.09, 0.26, 0.18, d * 2.2, 1.3, 0, '#c99a45'); return part(b, -d * 2.4, 0, -35); };
    const a = leaf(1), c = leaf(-1); gates[1].move = (t) => { const k = 1.75 * ease.inOut2(t); a.rotation.y = k; c.rotation.y = -k; };
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) B[1].at(0, 0, 0).cyl(0.085, 0.075, rr(2.2, 2.6), s * (2.98 + i * 0.17), 0, -35 + rr(-0.03, 0.03), i % 2 ? '#8b9a58' : '#7c8c50', 6, 0, rr(-0.02, 0.02)); // 문 옆 대울타리
  }
  { // 문 2: 다리 끝을 막은 밧줄이 두 가닥으로 풀려 떨어져요
    const half = (d) => { const b = new Bag({ ao: 0 }); b.beam([[0, 0, 0], [d * 0.6, -0.13, 0], [d * 1.2, -0.19, 0], [d * 1.66, -0.2, 0, 1.5]], 0.034, 0.034, ROPE); for (let i = 0; i < 4; i++) b.box(0.08, 0.3 - 0.03 * (i % 2), 0.015, d * (0.34 + i * 0.4), -0.24 - 0.03 * i, 0.02, i % 2 ? '#e9dcbc' : '#c2442f'); return part(b, 6 - d * 1.68, 1.36, -67.72); };
    const a = half(1), c = half(-1); gates[2].move = (t) => { const k = 1.45 * (1 - Math.cos(t * Math.PI * 1.5) * Math.exp(-3 * t)); a.rotation.z = -k; c.rotation.z = k; };
  }

  // ───────── 풀, 들꽃, 소나무 ─────────
  const tufts = [], tuft = (x, z, s, tall, a, b) => tufts.push({ x, y: landY(x, z) - 0.02, z, ry: rr(0, TAU), sx: s, sy: s * tall, sz: s, c: tint(a, b, R()) });
  for (let gz = 12.3; gz > -69; gz -= 1.02) for (let gx = -21.4; gx < 21.5; gx += 1.02) {
    const x = gx + rr(-0.5, 0.5), z = gz + rr(-0.5, 0.5), d = sd(x, z), k = zoneAt(z), n = vn(x * 0.5 + 40, z * 0.5);
    let p = k === 0 ? (d > 0.4 ? 0.08 + 0.5 * smooth(0.55, 0.8, n) + (Math.abs(x) > 13.6 || z > 11 || z < -5.1 ? 0.42 : 0) : 0) : k === 1 ? (d > 0.1 ? 0.3 + 0.62 * n : d > -0.6 ? 0.14 : 0.012) : d > 0.2 ? 0.14 + 0.36 * n : 0.01;
    if (low) p *= 0.6; if (R() > p || Math.abs(z - creekZ(x)) < 1.9 || hit(x, z, -0.2)) continue;
    for (let i = k === 1 && d > 0 ? (R() < 0.55 ? 3 : 2) : 1; i > 0; i--) tuft(x + (i > 1 ? rr(-0.4, 0.4) : 0), z + (i > 1 ? rr(-0.4, 0.4) : 0), rr(0.8, 1.3) * (d < 0 ? 0.62 : 1 + 0.45 * smooth(1.5, 4, d)), rr(0.85, 1.25), k === 2 ? '#5d7a45' : '#7d9150', k === 2 ? '#7f9152' : R() < 0.3 ? '#c0ad68' : '#96a55a');
  }
  for (let i = 0; i < 110; i++) { const x = rr(-20, 20), z = creekZ(x) + (R() < 0.5 ? -1 : 1) * rr(1.5, 2.3); if (Math.abs(x - 6) > 2.5) tuft(x, z, rr(1, 1.4), rr(1.5, 2.3), '#8d9c5a', '#b9b173'); } // 개울가 갈대
  for (let i = 0; i < 170; i++) { const x = rr(-19, 19), z = rr(-70.2, -93), d = sd(x, z); if (d > 0.5 && (Math.abs(x) > 15.8 || z > -71.4 || R() < 0.3) && !hit(x, z, -0.2)) tuft(x, z, rr(0.7, 1.15), 1, '#8b8a52', '#a89c60'); }
  for (let i = 0; i < 150; i++) { // 들꽃
    const x = rr(-19, 19), z = rr(-7, -33.5), d = sd(x, z); if (d < 0.15 || d > 5 || hit(x, z)) continue;
    const y = landY(x, z) + rr(0.2, 0.36), s = rr(0.06, 0.09), a = rr(0, TAU), c = ['#f2e8cc', '#ecc25a', '#d98a6a', '#c9b3d6'][Math.floor(R() * 4)], f = (k) => [Math.sin(a + k) * s, 0, Math.cos(a + k) * s];
    B[1].at(x, y, z); B[1].ao = 0; B[1].tri(f(0), f(2.1), f(4.2), c, UP).tri(f(1.05), f(3.15), f(5.25), c, UP, 0.9); B[1].ao = 0.28;
  }
  const pines = [];
  for (const [x, z, s] of [[-13.9, -14.6, 1.15], [14.4, -11, 1.05], [13.4, -29, 1.05], [-13.8, -27.8, 1.1], [4.3, -10.2, 0.9], [-5.4, -8, 0.8], [17.9, 2.6, 1.1], [-17.8, 6.4, 1.15], [18.4, 10.4, 0.9], [-17.6, -3.4, 1.05], [-21.8, -74.6, 1.2], [22, -81, 1.25], [-21.9, -90, 1.2], [21.6, -96, 1.2], [-11.4, -101.8, 1.05], [12.2, -102, 1], [-16.4, -103, 1.2], [17, -103.5, 1.25], [-8.4, 19.5, 0.5], [9.4, 22, 0.6]]) {
    const k = Math.min(s, tallest(x, z) / 5); if (k < 0.4) continue; const w = k * rr(0.95, 1.12); pines.push({ x, y: landY(x, z) - 0.05, z, ry: rr(0, TAU), sx: w, sy: k, sz: w, c: tint('#ffffff', '#cfd8a4', R()) }); round(x, z, 0.24 * k);
  }

  // ───────── 대나무 ─────────
  const stalks = [], leaves = [];
  const bamboo = (x, z, h0, h1, gap = 0.55) => {
    if ((low && R() < 0.35) || away(x, z) < gap || Math.abs(z - creekZ(x)) < 1.9 || hit(x, z, -0.12) || nearProp(x, z, 0.8)) return;
    const h = Math.min(rr(h0, h1), tallest(x, z)); if (h < 1.4) return;
    const r = rr(0.075, 0.125) * (0.5 + 0.5 * Math.min(1, h / 8)), c = tint('#5f8a4c', '#93b365', R()); if (R() < 0.12) c.lerp(col('#bfae62'), 0.55);
    stalks.push({ x, y: landY(x, z) - 0.06, z, rx: rr(-0.055, 0.055), ry: rr(0, TAU), rz: rr(-0.055, 0.055), sx: r, sy: h, sz: r, c });
  };
  for (let gz = -37.2; gz > -63.4; gz -= 1.22) for (let gx = -23.4; gx < 23.5; gx += 1.22) { const x = gx + rr(-0.5, 0.5), z = gz + rr(-0.5, 0.5); if (sd(x, z) < 3.4 || R() > 0.32) bamboo(x, z, 6.4, 10.4); }
  for (const z of [-35.35, -36, -36.65]) for (let x = z > -36.1 ? 4 : 3.1; x < 24; x += 0.68) for (const s of [-1, 1]) bamboo(s * (x + rr(-0.16, 0.16)), z + rr(-0.16, 0.16), 6, 9.4, 0.4); // 문 1 옆의 빽빽한 벽
  for (const [x, z, n] of [[-15, -9.8, 7], [16.4, -8.8, 7], [-15.8, -20.4, 8], [-15.2, -30.4, 8], [15, -31.2, 8], [18, -14, 7], [-18.6, -14.6, 6], [19, -27, 7], [10.6, -32, 6], [-9.6, -32.4, 7], [-17.6, -49.1, 9], [12.2, -12, 4]]) for (let i = 0; i < n; i++) { const a = rr(0, TAU), r = Math.sqrt(R()) * 1.6; bamboo(x + Math.sin(a) * r, z + Math.cos(a) * r * 0.8, 5.2, 8.8, 0.65); }
  for (let z = 11; z > -101; z -= 2.1) for (const s of [-1, 1]) for (let i = 0; i < 2; i++) bamboo(s * rr(z > -6 ? 16.8 : 20.6, 27), z + rr(-1, 1), 6, 10, 1); // 동서 끝
  for (let i = 0; i < 44; i++) bamboo((R() < 0.5 ? -1 : 1) * rr(13.5, 27), rr(-101.5, -110), 7, 10.5, 1);
  for (let i = 0; i < 46; i++) bamboo((R() < 0.5 ? -1 : 1) * rr(3.4, 21), rr(15, 32), 3, 6.5, 1);
  for (const s of stalks) {
    if (sd(s.x, s.z) < 3) round(s.x, s.z, 0.1);
    _q.setFromEuler(_e.set(s.rx, s.ry, s.rz)); _m.compose(_v.set(s.x, s.y, s.z), _q, _s.set(s.sx, s.sy, s.sz));
    const young = s.sy < 3.2, n = young ? 3 : low ? 4 : R() < 0.4 ? 6 : 5, big = clamp(s.sy / 8, 0.5, 1.08), warm = R();
    for (let i = 0; i < n; i++) {
      const f = lerp(young ? 0.36 : 0.46, 1, (i + rr(0, 0.6)) / n), a = rr(0, TAU), k = big * rr(0.86, 1.28); _w.set(BEND * f * f, f, 0).applyMatrix4(_m);
      leaves.push({ x: _w.x + Math.sin(a) * 0.2, y: _w.y, z: _w.z + Math.cos(a) * 0.2, rx: rr(-0.2, 0.2), ry: a, rz: rr(-0.2, 0.2), sx: k, sy: k, sz: k, c: new THREE.Color(rr(0.78, 1.08) + warm * 0.12, rr(0.84, 1.06), rr(0.66, 0.92)), ox: s.x, oz: s.z });
    }
  }
  block(-24, -3.35, -35.85, -34.75); block(3.35, 24, -35.85, -34.75);

  // ───────── 땅 ─────────
  const earth = new Bag({ ao: 0 }), paint = new Bag({ ao: 0 });
  const soil = (x, z, d, y) => { // 그 자리의 흙과 풀 색
    const n = vn(x * 0.35 + 3, z * 0.35), k = zoneAt(z), green = smooth(0.1, 3, d + (n - 0.5) * 2.2);
    if (k === 0 && offBox(x, z, -15.2, 15.2, -6, 12.6) < 0) _c.copy(col('#93865f')).lerp(col('#7f7351'), n).lerp(col('#7b7c4b'), 0.55 * smooth(1.2, 4, d) * (0.4 + 0.6 * vn(x * 0.6, z * 0.6 + 9)));
    else if (k < 2) _c.copy(col('#857b54')).lerp(col('#71804a'), green).lerp(col('#8f9455'), n * green * 0.6);
    else if (k === 2 || Math.abs(x) > 19.8 || z < -100) _c.copy(col('#73694a')).lerp(col('#566842'), green).lerp(col('#7d6f48'), n * 0.42);
    else _c.copy(col('#8f8260')).lerp(col('#76694c'), n).lerp(col('#6f6a48'), 0.4 * smooth(2, 5, d));
    if (y > 2) _c.lerp(col('#7c7868'), 0.6 * smooth(2, 5, y)); if (y < -0.15) _c.copy(col('#565c4e')).lerp(col('#767a6b'), n);
    return _c;
  };
  {
    const xs = [], zs = []; for (let x = -56; x < 57; x += x > -28 && x < 26.5 ? 1.65 : 3.4) xs.push(x); for (let z = 46; z > -136; z -= z > 16 || z < -103 ? 3.4 : z < -62 && z > -69 ? 0.8 : 1.65) zs.push(z);
    const P = xs.map((x) => zs.map((z) => { const f = Math.abs(x) < 50 ? 0.46 : 0, u = x + rr(-f, f), v = z + rr(-f, f) * (z < -61 && z > -70 ? 0.25 : 1); return [u, landY(u, v), v]; }));
    for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < zs.length; j++) {
      const a = P[i][j], b = P[i + 1][j], c = P[i + 1][j + 1], d = P[i][j + 1];
      for (const [p, q, r] of R() < 0.5 ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]]) { const x = (p[0] + q[0] + r[0]) / 3, z = (p[2] + q[2] + r[2]) / 3; earth.tri(p, q, r, soil(x, z, away(x, z), (p[1] + q[1] + r[1]) / 3), UP, 0.94 + 0.12 * R(), 0.14); }
    }
  }
  { // 길과 빈 터 칠하기: 어두운 가장자리, 밝은 흙, 많이 밟혀 더 밝은 가운데 차례로 겹쳐요
    const DY = 0.004, TONE = [['#7d7350', '#736c49', '#5f5a3e', '#7a6c4d'], ['#a39267', '#9c8b62', '#857854', '#9b8961'], ['#b5a376', '#ad9b70', '#968861', '#ab996e']];
    const trace = (p) => { // 꺾은선을 부드럽게 이어요
      const n = p.length / 2, at = (i) => { const k = clamp(i, 0, n - 1) * 2; return [p[k], p[k + 1]]; }, out = [];
      for (let i = 0; i < n - 1; i++) { const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), m = Math.max(2, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / 0.95)); for (let j = 0; j < m; j++) { const t = j / m, f = (k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t); out.push([f(0), f(1)]); } }
      out.push(at(n - 1)); return out;
    };
    const strip = (pts, half, wob, layer, id) => {
      let old = null; for (let i = 0; i < pts.length; i++) {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], p = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l;
        const h0 = half + wob * (vn(i * 0.7 + id * 9, 3) * 2 - 1), h1 = half + wob * (vn(i * 0.7 + id * 9, 40) * 2 - 1), now = [[p[0] - tz * h0, DY, p[1] + tx * h0], [p[0] + tz * h1, DY, p[1] - tx * h1]];
        if (old && Math.abs(p[1] - creekZ(p[0])) > 2.7) paint.quad(old[0], now[0], now[1], old[1], TONE[layer][zoneAt(p[1])], UP, 0.96 + 0.08 * R()); old = now;
      }
    };
    const blot = (x, z, r, wob, color, id, k = 1) => { const n = Math.max(8, Math.round(r * 4.4)), P = []; for (let i = 0; i < n; i++) { const a = (i / n) * TAU, q = r * (1 + wob * (vn(i * 0.9 + id * 7.3, id + 0.5) * 2 - 1)); P.push([x + Math.sin(a) * q, DY, z + Math.cos(a) * q]); } for (let i = 0; i < n; i++) paint.tri([x, DY, z], P[i], P[(i + 1) % n], color, UP, k * (0.97 + 0.06 * R())); };
    const lines = PATHS.map(([w, ...p]) => [w, trace(p)]); lines.push([3.4, trace([0, 9, 0, 15, 0.4, 23, -0.4, 33, 0, 45])]);
    for (let l = 0; l < 3; l++) {
      lines.forEach(([w, pts], i) => { strip(pts, [w / 2 + 0.5, w / 2 + 0.06, w * 0.24][l], [0.34, 0.2, 0.3][l], l, i); if (l < 2) for (const p of [pts[0], pts[pts.length - 1]]) if (p[1] < 12) blot(p[0], p[1], w / 2 + (l ? 0.04 : 0.46), 0.08, TONE[l][zoneAt(p[1])], i); });
      CLEAR.forEach(([x, z, r], i) => blot(x, z, [r + 0.44, r, r * 0.6][l], [0.1, 0.06, 0.2][l], TONE[l][zoneAt(z)], i + 30));
    }
    for (let i = 0; i < 90; i++) { const x = rr(-19, 19), z = rr(9, -92), r = rr(0.3, 0.85); if (sd(x, z) < -r * 0.7 && Math.abs(z - creekZ(x)) > 3.4) blot(x, z, r, 0.24, TONE[R() < 0.5 ? 1 : 2][zoneAt(z)], i, R() < 0.5 ? 0.9 : 1.05); } // 얼룩
    for (let i = 0; i < (low ? 260 : 460); i++) { // 떨어진 댓잎과 단풍잎
      const x = rr(-20, 20), z = rr(11, -92), k = zoneAt(z); if (sd(x, z) > 0.7 || (k !== 2 && R() < 0.62) || Math.abs(z - creekZ(x)) < 3) continue;
      const a = rr(0, TAU), l = rr(0.08, 0.15), w = l * 0.3, u = Math.sin(a), v = Math.cos(a), y = DY + 0.004; paint.quad([x - u * l, y, z - v * l], [x + v * w, y, z - u * w], [x + u * l, y, z + v * l], [x - v * w, y, z + u * w], ['#b3a75a', '#8b9850', '#b98a48', '#6f8246'][Math.floor(R() * 4)], UP, 1);
    }
  }
  // 납작돌: 마당 돌길, 객잔 앞, 앞길, 대숲 드문드문
  for (let z = 9.2; z > -5.2; z -= 0.86) { slab(B[0], -0.44 + rr(-0.1, 0.1), z + rr(-0.1, 0.1), rr(0.36, 0.45), STONE2); slab(B[0], 0.46 + rr(-0.1, 0.1), z - 0.4 + rr(-0.1, 0.1), rr(0.36, 0.45), STONE); }
  for (let i = 0; i < 9; i++) slab(B[0], lerp(-1.3, -8.2, i / 8) + rr(-0.1, 0.1), lerp(5.8, 6.1, i / 8) + Math.sin(i * 0.8) * 0.3 + 0.5, rr(0.32, 0.42), i % 2 ? STONE : STONE2);
  { const p = PATHS[4]; for (let i = 1; i + 3 < p.length; i += 2) { const L = Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]); for (let s = 0; s < L; s += 0.92) if (R() < 0.8) slab(B[1], lerp(p[i], p[i + 2], s / L) + rr(-0.55, 0.55), lerp(p[i + 1], p[i + 3], s / L), rr(0.26, 0.42), R() < 0.5 ? STONE : STONE2); } }
  { const p = PATHS[10]; for (let i = 1; i + 3 < p.length; i += 2) { const L = Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]); for (let s = 0.4; s < L; s += 1.25) { const z = lerp(p[i + 1], p[i + 3], s / L); if (R() < 0.62 && z > -62.6) slab(B[2], lerp(p[i], p[i + 2], s / L) + rr(-0.5, 0.5), z, rr(0.24, 0.38), '#8a8873'); } } }
  // 동서 끝 비탈의 바위 절벽
  for (let z = 9; z > -106; z -= rr(3.6, 5.4)) for (const s of [-1, 1]) { const x = s * rr(22, 27), h = rr(2, 4.4); if (Math.abs(z - creekZ(x)) < 4) continue; const b = B[zoneAt(z)]; b.at(x, landY(x, z) - 0.6, z, rr(0, 3)); b.ao = 0; b.blob(0, h * 0.35, 0, rr(1.9, 3), h, rr(1.9, 2.8), R() < 0.5 ? '#7d796a' : '#8a8472', Math.round(z * -3) + (s > 0 ? 500 : 0), 1, 0, 0.42); b.ao = 0.28; }
  for (let i = 0; i < 90; i++) { const x = rr(-20.5, 20.5), z = rr(-7.5, -99), s = rr(0.22, 0.6); if (sd(x, z) > s + 0.55 && !hit(x, z, 0.4) && !nearProp(x, z, 1.2) && Math.abs(z - creekZ(x)) > 2.4) rock(x, z, s, rr(0.6, 0.95)); }
  // 개울물
  const pond = new Bag({ ao: 0 }); for (let x = -52; x < 52; x += 1.6) { const a = creekZ(x), b = creekZ(x + 1.6), y = -0.38; for (let i = 0; i < 4; i++) pond.quad([x, y, a - 2.3 + i * 1.15], [x + 1.6, y, b - 2.3 + i * 1.15], [x + 1.6, y, b - 1.15 + i * 1.15], [x, y, a - 1.15 + i * 1.15], i === 1 || i === 2 ? '#3f6066' : '#56777a', UP, 0.93 + 0.14 * R()); }

  // ───────── 장면에 넣기 ─────────
  put(pond.bake(), M.water, { recv: true, order: 4 }); put(earth.bake(), M.earth, { recv: true, order: 5 }); put(paint.bake(), M.paint, { recv: true, order: 6 }); // 땅은 나중에 그려야 가려진 곳을 덜 칠해요
  for (const b of B) put(b.bake(), M.still, { cast: true, recv: true });
  put(art.bake(), M.art); const boards = put(words.bake(), M.art); boards.name = 'words'; put(lit.bake(), M.pane);
  spread(new Bag({ ao: 0.36 }).blob(0, 0, 0, 1, 1, 1, '#ffffff', 3, 1, 0, 0.36).bake(), M.many, rocks, { cast: true, recv: true, hide: 2.6, dark: M.manyDark });
  spread(pineGeo(), M.many, pines, { cast: true, recv: true, hide: 5.6, dark: M.manyDark });
  spread(stalkGeo(), M.stalk, stalks, { cast: true, recv: true, hide: 5, dark: M.stalkDark });
  spread(leafGeo(), M.leaf, leaves, { cast: true, hide: 5, dark: M.leafDark });
  spread(tuftGeo(), M.tuft, tufts, { recv: true });
  spread(lanternGeo(), M.lamp, lamps); spread(flameGeo(), M.flame, fires);

  // ───────── 부술 수 있는 항아리와 숨은 상자 ─────────
  const things = []; JARS.forEach(([x, z]) => things.push({ kind: 'jar', x, z, y: groundY(x, z), ry: rr(0, TAU), s: rr(1.12, 1.45) })); CHESTS.forEach(([x, z, ry]) => things.push({ kind: 'chest', x, z, y: groundY(x, z), ry, s: 1.15 }));
  const pots = propSet(root, M, things, (name, make) => make()); // 모양을 여기서 지어야 난수의 차례가 그대로예요

  // ───────── 번짐, 불티, 반딧불이, 안개, 연기(한 번에 그려요) ─────────
  for (const [x, z, s] of [[-13, -40, 8], [6, -40.5, 7], [14, -40, 8], [-4, -44, 6], [2.5, -48.6, 8], [-15, -55, 8], [10, -51.5, 7], [-4.4, -57, 6], [14.6, -60, 8], [-13, -62.4, 8], [0, -63.6, 7], [-6, -65.5, 7], [-14, -65.4, 8], [11, -65.6, 7], [17.6, -65.4, 8], [3, -65.8, 6], [-17, -46, 7], [19, -47, 7]]) puff(5, x, rr(0.35, 1.2), z, s * 0.62, '#ffffff', rr(0.13, 0.22));
  for (const [x, z, s] of [[-13, -20, 8], [12, -30, 8], [-6, -29, 7], [14, -10, 7], [-13, -90, 7], [13, -72, 7]]) puff(5, x, rr(0.3, 0.8), z, s * 0.6, '#ffffff', rr(0.07, 0.12));
  for (let i = 0; i < 30; i++) { const near = i < 14, x = rr(-15, 15), z = near ? rr(-60, -68) : rr(-9, -58); puff(4, x, rr(0.7, 1.9), z, rr(0.09, 0.14), '#d9f08a', 0.95); }
  const G = { uWarm: { value: new THREE.Vector4(1, 1, 1, 1) }, uMap: { value: dotTex() }, uT: U.uT, uLamp: { value: 1 }, uNight: { value: 0 }, uMist: { value: new THREE.Vector3(1, 1, 1) }, uFogR: { value: new THREE.Vector2(20, 60) } };
  M.glow = glowMat(G); put(glowGeo(glow), M.glow, { order: 3, always: true }); // 새 땅도 이 재질을 함께 써요

  // ───────── 하늘, 안개, 빛 ─────────
  const MOOD = {}; // [해 질 녘, 밤]. 화면에 보이는 색 그대로 섞어요
  for (const [k, a, b] of [['fog', '#aebfb8', '#22303c'], ['low', '#e8b27c', '#2c3d50'], ['mid', '#cfa58a', '#1d2b3e'], ['top', '#6f87a8', '#141d2b'], ['glow', '#ff9a5a', '#33475f'], ['moon', '#fbeacb', '#fff3d6'], ['far', '#b79f98', '#34465d'], ['near', '#4d6468', '#141e29'], ['mist', '#d2dad0', '#52687a'], ['sun', '#ffdfb8', '#b4c8ee'], ['sky', '#c3cce0', '#8096c4'], ['soil', '#9a8a6a', '#4a5160']]) MOOD[k] = [sr(a), sr(b)];
  const vec = () => ({ value: new THREE.Vector3() });
  const SU = { uT: U.uT, uNight: G.uNight, uFog: vec(), uLow: vec(), uMid: vec(), uTop: vec(), uGlow: vec(), uMoon: vec(), uFar: vec(), uNear: vec(), uMoonDir: vec() };
  let moonAt = -1;
  function moon(i) { if (i === moonAt) return; moonAt = i; const a = MOON[i][0] * DEG, e = MOON[i][1] * DEG; SU.uMoonDir.value.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); }
  moon(0);
  put(new THREE.BoxGeometry(100, 100, 100), new THREE.ShaderMaterial({ uniforms: SU, vertexShader: SKY_V, fragmentShader: SKY_F, side: THREE.BackSide, depthWrite: false }), { order: 50, always: true, sky: 1 });
  put(ridgeGeo(), new THREE.ShaderMaterial({ uniforms: SU, vertexShader: RIDGE_V, fragmentShader: RIDGE_F, side: THREE.DoubleSide, depthWrite: false }), { order: 51, always: true, sky: 1 });
  scene.fog = new THREE.Fog('#aebfb8', 24, 62); scene.background = new THREE.Color('#aebfb8');
  const hemi = new THREE.HemisphereLight('#c3cce0', '#9a8a6a', 2), sun = new THREE.DirectionalLight('#ffdfb8', 3.1), REACH = 17; scene.add(hemi, sun, sun.target);
  const sunX = new THREE.Vector3(), sunY = new THREE.Vector3(), sunZ = new THREE.Vector3(), DUSK = [-0.43, 0.743, 0.513]; // 남서쪽 하늘에서 비춰요. 객잔 그늘이 첫 대결 자리까지 닿지 않고, 남쪽을 보는 고수의 가면이 밝아요
  const aim = (d) => { sunZ.fromArray(d).normalize(); sunX.set(0, 1, 0).cross(sunZ).normalize(); sunY.crossVectors(sunZ, sunX); }; aim(DUSK); // 해가 있는 쪽. 새 땅은 look의 dir로 바꿔요
  sun.castShadow = !low; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.026; sun.shadow.radius = 1.6;
  { const c = sun.shadow.camera; c.left = c.bottom = -REACH; c.right = c.top = REACH; c.near = 1; c.far = 76; c.updateProjectionMatrix(); }
  // 진짜 점 빛은 셋뿐이에요. 주인공에게 가까운 등불 자리로 스르르 옮겨 다녀요
  const slots = []; for (let i = 0; i < (low ? 2 : 3); i++) { const l = new THREE.PointLight('#ffb066', 0, 13, 1.8); l.position.set(0, -50, 0); scene.add(l); slots.push({ l, s: null, a: 0 }); }
  let lampK = 1, pickT = 0, bulb = '#ffb066', near = sources; // near: 지금 땅의 불빛 자리
  function dark() { for (const s of near) s.want = s.used = false; for (const o of slots) { o.s = null; o.a = 0; o.l.intensity = 0; } pickT = 0; } // 땅을 갈아 끼울 때 모두 꺼요
  function lightStep(dt, hx, hz) {
    pickT -= dt;
    if (pickT <= 0) {
      pickT = 0.3; for (let i = 0; i < near.length; i++) { const s = near[i], dx = s.x - hx, dz = s.z - hz + 1.5; s.d = dx * dx + dz * dz - s.p * 8; s.want = false; }
      for (let k = 0; k < slots.length; k++) { let best = null; for (let i = 0; i < near.length; i++) { const s = near[i]; if (!s.want && s.d < 330 && (!best || s.d < best.d)) best = s; } if (best) best.want = true; }
    }
    for (let i = 0; i < slots.length; i++) {
      const o = slots[i], keep = !!o.s && o.s.want; o.a = clamp(o.a + (keep ? dt : -dt) * 2.8, 0, 1);
      if (!keep && o.a <= 0) {
        if (o.s) { o.s.used = false; o.s = null; }
        for (let j = 0; j < near.length; j++) { const s = near[j]; if (s.want && !s.used) { s.used = true; o.s = s; o.l.position.set(s.x, s.y, s.z); o.l.distance = s.fire ? 17 : 12; o.l.color.set(s.c || bulb); break; } }
      }
      const s = o.s, t = U.uT.value; o.l.intensity = s ? o.a * lampK * s.p * (s.fire ? 24 * (0.9 + 0.07 * Math.sin(t * 9 + s.x) + 0.05 * Math.sin(t * 14.3 + s.z)) : 20) : 0;
    }
  }
  // ───────── 옛 땅의 빛깔: 0~2는 제 빛깔. 3 눈 덮인 고개, 4 붉은 숲, 5 마교 총단은 새 땅을 못 지어 이 땅을 빌려 쓸 때만 나와요 ─────────
  // 하늘과 빛. 앞의 세 지역은 때(setMood)에 따라 섞고, 뒤의 세 지역은 늘 이 빛깔이에요. air: 안개가 닿는 거리의 몫. 새 땅은 저마다의 look이 이 꼴이에요(KIT.md)
  const LOOK = {
    3: { fog: '#cddfec', low: '#e9f1f6', mid: '#a6cbe8', top: '#4585c6', glow: '#fff1d2', moon: '#fffdf2', far: '#a6bdd4', near: '#6485a2', mist: '#eef6fb', sun: '#fff0d6', sky: '#a4c4f4', soil: '#c6d8ec', sunK: 3.05, skyK: 1.95, lamp: 0.62, night: 0, air: 1, bulb: '#ffb870', warm: [1, 0.96, 0.9] },
    4: { fog: '#c98468', low: '#ffb26c', mid: '#e06c50', top: '#6b3c68', glow: '#ffd070', moon: '#ffe2b4', far: '#ad5852', near: '#592c36', mist: '#efbd9a', sun: '#ffc083', sky: '#d6a6b4', soil: '#a05c40', sunK: 3.3, skyK: 2, lamp: 0.85, night: 0.12, air: 0.95, bulb: '#ffae60', warm: [1.05, 0.88, 0.78] },
    5: { fog: '#381923', low: '#73282a', mid: '#301524', top: '#130a19', glow: '#e8522a', moon: '#ff8d68', far: '#4e2430', near: '#1c0d17', mist: '#7c4048', sun: '#f0b0a4', sky: '#a283a6', soil: '#74403a', sunK: 2.75, skyK: 2.6, lamp: 1.3, night: 1, air: 0.92, bulb: '#ff8448', warm: [1.2, 0.8, 0.62] },
  };
  for (const k in LOOK) for (const n in LOOK[k]) if (typeof LOOK[k][n] === 'string' && n !== 'bulb') LOOK[k][n] = sr(LOOK[k][n]);
  // 새 땅의 look에서 빠진 칸은 이 값이에요. low, mid, top, far, near는 카메라에 하늘이 안 보여서 안 적어도 돼요(안개 빛깔을 따라가요)
  const PLAIN = { fog: '#aebfb8', mist: '#d2dad0', sun: '#ffdfb8', sky: '#c3cce0', soil: '#9a8a6a', glow: '#ff9a5a', moon: '#fbeacb', sunK: 3, skyK: 2, lamp: 0.8, night: 0, air: 1, bulb: '#ffb066', warm: [1, 1, 1] };
  const lookOf = (o) => { const q = { ...PLAIN, ...o }; for (const n of ['low', 'mid', 'top', 'far', 'near']) q[n] = q[n] || q.fog; for (const n in q) if (typeof q[n] === 'string' && n !== 'bulb') q[n] = sr(q[n]); return q; };
  // 스테이지의 성격: 사냥터, 소굴(어둑하고 안개 짙게), 사냥터, 정예(횃불이 도드라지게), 보스 앞마당(극적으로). hot: 지평선과 해가 물드는 몫
  const ACT = [{ sun: 1, sky: 1, lamp: 1, dim: 1, air: 1, hot: 0 }, { sun: 0.82, sky: 0.88, lamp: 1.25, dim: 0.84, air: 0.56, hot: 0 }, { sun: 1, sky: 1, lamp: 1, dim: 1, air: 1, hot: 0 }, { sun: 0.88, sky: 0.9, lamp: 1.6, dim: 0.92, air: 0.85, hot: 0.05 }, { sun: 1.14, sky: 0.8, lamp: 1.35, dim: 0.86, air: 0.74, hot: 0.24 }];
  const HOT = ['#ff9f5c', '#ffc46a', '#ff7440', '#86c4ff', '#ff4c28', '#ff3418'].map(sr);
  // 재질마다의 물감 [빛깔, 세기, 밝은 데의 빛깔, 밝은 데로 넘어가는 빠르기, 밝기, 푸른 것만 고르기]와 윗면 덮개 [빛깔, 세기]
  const DYE = {
    3: { earth: [['#dfeaf6', 0.95, '#ffffff', 3, 2.5, 0]], paint: [['#a9b9cc', 0.8, '#dfe6ee', 2.4, 1.02, 0]], still: [['#a9bccb', 0.16, '#dfe9f2', 2, 1, 0], ['#dfeaf6', 0.92]], many: [['#8fb0bd', 0.75, '#c8dde2', 3, 1.2, 1], ['#e6eff8', 0.95]], stalk: [['#8fa3b2', 0.8, '#d2dde4', 3, 1.25, 0]], leaf: [['#c9dcec', 0.93, '#ffffff', 3, 2.7, 0]], tuft: [['#b4c9d8', 0.88, '#f2f7fb', 2.6, 2.2, 0]], water: [['#86c2e2', 0.95, '#d6f0fa', 5, 3.6, 0]], jar: [['#ffffff', 0, '#ffffff', 1, 1, 0], ['#dfeaf6', 0.8]] },
    4: { earth: [['#7a2f1c', 0.8, '#c26a30', 3.6, 1.05, 0]], paint: [['#9a6242', 0.6, '#d29a62', 2.6, 1.02, 0]], still: [['#b8502a', 0.6, '#d8783a', 3, 1, 1], ['#a83a1c', 0.3]], many: [['#c02a18', 0.95, '#f07a2a', 4, 1.15, 1], ['#b03c1c', 0.24]], stalk: [['#5a3426', 0.9, '#8c5638', 3.4, 0.62, 0]], leaf: [['#c41f14', 0.96, '#ff7a28', 3, 0.92, 0]], tuft: [['#a83418', 0.88, '#e89038', 3, 1, 0]], water: [['#8a5430', 0.75, '#e09a58', 5, 1.2, 0]], jar: [['#ffffff', 0, '#ffffff', 1, 1, 0], ['#a83a1c', 0.15]] },
    5: { earth: [['#5c2f3c', 0.85, '#8c5550', 3.4, 0.98, 0]], paint: [['#7c5454', 0.75, '#b48474', 2.4, 1, 0]], still: [['#7a3a3c', 0.34, '#b06a58', 2, 0.95, 0], ['#40202c', 0.35]], many: [['#5e2430', 0.8, '#94443a', 3, 0.9, 0], ['#40202c', 0.25]], stalk: [['#45303c', 0.92, '#7a5058', 3, 0.6, 0]], leaf: [['#6e1420', 0.95, '#d03c24', 2.6, 0.8, 0]], tuft: [['#5c2430', 0.9, '#a04c3c', 2.6, 0.95, 0]], water: [['#d8330e', 0.96, '#ff9a34', 6, 3.4, 0]], jar: [['#ffffff', 0, '#ffffff', 1, 1, 0]] },
  };
  const lum = (c) => c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722;
  const pour = (v, hex, a, k) => { const c = col(hex), m = k / Math.max(0.02, lum(c)); v.set(c.r * m, c.g * m, c.b * m, a); }; // 밝기를 1로 맞춘 물감. 재질의 밝고 어두운 결에 곱해요
  function dye(t) { // 재질을 물들여요. 앞의 세 지역이면 세기를 0으로 돌려 제 빛깔이 나와요
    for (const name in DYE[3]) {
      const u = M[name].userData.dye; if (!u) continue; const d = DYE[t] && DYE[t][name]; if (!d) { u.uDye.value.w = u.uCap.value.w = 0; continue; }
      const [a, k, b, rise, bright, pick] = d[0]; pour(u.uDye.value, a, k, bright); pour(u.uDye2.value, b, rise, bright); u.uPick.value = pick;
      if (d[1]) { const c = col(d[1][0]); u.uCap.value.set(c.r, c.g, c.b, d[1][1]); } else u.uCap.value.w = 0;
    }
  }
  let theme = 0, act = 0, moodAt = 0, thick = -1; // 지역, 지역 안의 스테이지(새 땅에서는 늘 0), 마지막으로 받은 때, 우리가 당겨 둔 안개 끝
  let cur = null, look = null, strip = 0, yard = true, mine = []; // 지금의 새 땅(옛 땅이면 null), 지금의 빛깔(때에 따라 섞는 땅이면 null), 옛 땅의 몇째 띠, 마당이 이어졌는지, 이 띠에 있는 항아리와 상자의 번호
  const mix = [0, 0, 0], DIM = { fog: 1, low: 1, mid: 1, top: 1, far: 1, near: 1, mist: 1 }, WARM = { fog: 0.6, low: 1.5, mid: 1.1, glow: 2, far: 0.7, sun: 0.7, moon: 1 };
  const blend = (name, k) => {
    const q = look, a = q ? q[name] : MOOD[name][0], b = q ? a : MOOD[name][1], A = ACT[act], d = DIM[name] ? A.dim : 1, h = A.hot * (WARM[name] || 0), H = HOT[theme];
    for (let i = 0; i < 3; i++) mix[i] = lerp(lerp(a[i], b[i], k) * d, H[i], h); return mix;
  };
  const toVec = (u, name, k) => u.value.fromArray(blend(name, k)), toCol = (c, name, k) => { blend(name, k); c.setRGB(mix[0], mix[1], mix[2], THREE.SRGBColorSpace); };
  function setMood(v) { // 0 해 질 녘, 1 밤. 제 빛깔이 있는 땅에서는 아무리 불러도 그 빛깔이에요
    const k = moodAt = clamp(+v || 0, 0, 1), q = look, A = ACT[act];
    toVec(SU.uFog, 'fog', k); toVec(SU.uLow, 'low', k); toVec(SU.uMid, 'mid', k); toVec(SU.uTop, 'top', k); toVec(SU.uGlow, 'glow', k); toVec(SU.uMoon, 'moon', k); toVec(SU.uFar, 'far', k); toVec(SU.uNear, 'near', k); toVec(G.uMist, 'mist', k);
    toCol(scene.fog.color, 'fog', k); scene.background.copy(scene.fog.color); toCol(sun.color, 'sun', k); toCol(hemi.color, 'sky', k); toCol(hemi.groundColor, 'soil', k);
    sun.intensity = (q ? q.sunK : lerp(3.1, 2.6, k)) * A.sun; hemi.intensity = (q ? q.skyK : lerp(2, 2.4, k)) * A.sky; lampK = (q ? q.lamp : lerp(0.6, 1, k)) * A.lamp; G.uLamp.value = Math.min(1.5, (q ? lerp(0.5, 1, q.lamp) : lerp(0.55, 1, k)) * lerp(1, A.lamp, 0.6)); G.uNight.value = q ? q.night : smooth(0.35, 1, k);
    const w = q ? clamp(q.lamp, 0, 1) : k; M.pane.color.setScalar(lerp(0.84, 1, w)); M.lamp.color.setScalar(lerp(0.88, 1, w));
    const g = q ? q.warm : null; G.uWarm.value.set(g ? g[0] : 1, g ? g[1] : 1, g ? g[2] : 1, cur ? 1 / Math.max(0.05, q.night) : g ? 0 : 1); // 넷째 값은 반딧불이의 세기
    bulb = q ? q.bulb : '#ffb066'; for (const o of slots) o.l.color.set((o.s && o.s.c) || bulb);
  }
  function haze(sky, sun2, k) { // 탑의 빛깔을 제 빛 위에 섞어요. k가 0이면 제 빛 그대로예요
    setMood(moodAt); if (!(k > 0)) return; const q = [0, 0, 0], c = sky.clone().convertLinearToSRGB(), mixIn = (u, m, d) => { const a = u.value, t = [c.r * d, c.g * d, c.b * d]; a.toArray(q); for (let i = 0; i < 3; i++) q[i] = lerp(q[i], t[i], m); a.fromArray(q); };
    mixIn(SU.uFog, k, 1); mixIn(SU.uLow, k, 1); mixIn(SU.uMid, k, 0.8); mixIn(SU.uTop, k, 0.5); mixIn(G.uMist, k, 1); scene.fog.color.lerp(sky, k); scene.background.copy(scene.fog.color); sun.color.lerp(sun2, Math.min(1, k * 1.7)); hemi.color.lerp(sky, k * 0.8);
  }
  // ───────── 땅 갈아 끼우기 ─────────
  const lands = makeLands({ M, G, scene }), gone = new Map(); // gone: 스테이지마다 부순 항아리와 상자의 번호. 앱이 켜져 있는 동안 기억해서, 다시 가도 되살아나지 않아요
  function enter(t, a) {
    const i = t * 5 + a, next = lands.open(i), S = STRIP[t % 3], at = (p) => ({ x: p[0], z: p[1] }), all = next ? next.set : pots; dark();
    cur = next; near = next ? next.sources : sources; theme = t; act = next ? 0 : a; strip = t % 3; yard = i === 0; thick = -1;
    root.visible = dome.visible = !next; boards.visible = t < 3; dye(next ? 0 : t); look = next ? lookOf(next.look) : LOOK[t] || null;
    if (next && next.look.cap) { const [hex, k] = next.look.cap, c = col(hex); for (const name of ['still', 'many', 'jar']) M[name].userData.dye.uCap.value.set(c.r, c.g, c.b, k); } // 하늘을 보는 면에 쌓인 눈이나 재
    aim((next && next.look.dir) || DUSK); U.uDeep.value.fromArray((next && next.look.deep) || [-1000, 0]); if (!next) U.uHoleY.value = 1;
    if (!gone.has(i)) gone.set(i, new Set()); const lost = gone.get(i); all.props.forEach((p, j) => { if (p.broken !== lost.has(j)) all.set(j, lost.has(j)); });
    mine = []; all.props.forEach((p, j) => { if (next || (p.z > S.z0 && (yard || p.z < S.z1))) mine.push(j); }); world.props.length = 0; for (const j of mine) world.props.push(all.props[j]);
    world.land = next ? { i, yard: false, box: next.box, floor: next.floor, pad: next.pad, master: next.master, spots: next.spots, step: next.step, mood: next.mood, air: next.air, fall: next.fall }
      : { i, yard, box: S.box, floor: FLOOR[t], pad: at(S.pad), master: at(MASTER[strip + 1]), spots: SPOTS[strip].slice(2).map(at), step: t === 3 ? stepCold : stepOf, mood: MOODS[t], air: AIR[t], fall: FALL[t] };
    setMood(moodAt); world.gateRev++;
  }
  function setTheme(zone, n) { // zone 지역 0~5, n 지역 안의 몇째 스테이지 0~4. 그 스테이지의 땅으로 갈아 끼워요. 몇 번을 불러도 같은 모습이에요
    const t = clamp(Math.round(+zone || 0), 0, 5), a = clamp(Math.round(+n || 0), 0, 4); if (world.land && world.land.i === t * 5 + a) return;
    try { enter(t, a); } catch (e) { report(e, '땅 갈아 끼우기'); }
  }
  { // 뒤의 세 지역에만 서는 것: 얼음 기둥, 붉은 단풍나무, 달아오른 흑석. 걸을 수 없는 자리에만 놓아서 길은 그대로예요
    const sow = (n, z0, z1, gap, make) => { const out = []; for (let i = 0; i < n * 14 && out.length < n; i++) { const x = rr(-20, 20), z = rr(z0, z1), d = sd(x, z); if (d < gap || d > gap + 3.4 || hit(x, z, 0.5) || nearProp(x, z, 1.4) || Math.abs(z - creekZ(x)) < 2.6 || out.some((o) => Math.hypot(o.x - x, o.z - z) < 1.8)) continue; const o = make(x, z); if (o) out.push(o); } return out; };
    const spire = (a, b, h) => (x, z) => { const s = Math.min(rr(0.6, h), tallest(x, z) / 2.4); return s < 0.35 ? null : { x, y: landY(x, z) - 0.06, z, ry: rr(0, TAU), sx: s * rr(0.85, 1.15), sy: s, sz: s, c: tint(a, b, R()) }; };
    const maple = (x, z) => { const s = Math.min(rr(0.85, 1.35), tallest(x, z) / 4.5); return s < 0.4 ? null : { x, y: landY(x, z) - 0.05, z, ry: rr(0, TAU), sx: s, sy: s, sz: s, c: tint('#ffffff', '#ffb070', R()) }; };
    const many = low ? 0.6 : 1, spike = shardGeo();
    spread(spike, M.ice, sow(34 * many, -8, -33, 2.5, spire('#8fd0f2', '#d8f2ff', 1.25)), { cast: true, recv: true, hide: 3, dark: M.manyDark, only: 3 });
    spread(new Bag({ ao: 0 }).blob(0, 0, 0, 1, 1, 1, '#c3d2e0', 31, 1, 0, 0.16).bake(), M.many, sow(46 * many, -7, -34, 1.1, (x, z) => { const s = rr(0.7, 1.5); return { x, y: landY(x, z) - 0.04, z, ry: rr(0, TAU), sx: s, sy: s * rr(0.2, 0.32), sz: s * rr(0.6, 0.9), c: col('#ffffff') }; }), { recv: true, only: 3 }); // 쌓인 눈
    spread(mapleGeo(), M.many, sow(40 * many, -37, -62, 0.8, maple), { cast: true, recv: true, hide: 5, dark: M.manyDark, only: 4 });
    spread(spike, M.coal, sow(30 * many, -70, -95, 1.5, spire('#4a2c34', '#a03a26', 1.2)), { cast: true, recv: true, hide: 3, dark: M.manyDark, only: 5 });
  }

  // ───────── 바깥에서 부르는 것 ─────────
  function blocked(x, z) { // 새 땅은 그 땅이 답해요. 옛 땅은 지금 띠의 바깥, 문, 길과 빈 터, 그 바깥 물건 차례로 봐요
    if (cur) return cur.blocked(x, z); const S = STRIP[strip]; if (!(x > SIZE.x0 + 0.4 && x < SIZE.x1 - 0.4 && z > S.z0 && z < (yard ? SIZE.z1 - 0.4 : S.z1))) return true;
    for (let i = 0; i < 3; i++) { const g = gates[i]; if (!g.open && x > g.x0 && x < g.x1 && z > g.z0 && z < g.z1) return true; }
    const d = sd(x, z); if (d <= 0) return false;
    if (d > (z > -6 ? 1.6 : z > -35 ? 2.4 : z > -68 ? 0.45 : 1.4) || Math.abs(z - creekZ(x)) < 2.1) return true;
    return hit(x, z);
  }
  function openGate(i) { const g = gates[i]; if (!g || g.open) return; g.open = true; g.t = 0; world.gateRev++; }
  function breakProp(k) { // world.props의 k번째를 부수고, 날아갈 조각을 돌려줘요
    const j = mine[k], bits = j === undefined ? [] : (cur ? cur.set : pots).smash(j); if (bits.length) gone.get(world.land.i).add(j); return bits;
  }
  function duelMode(on, p0, dir) { // p0: 상대가 선 자리. dir: 상대에게서 카메라 쪽 {x, z}. 대결 카메라는 늘 남쪽이라 거꾸로 주어도 남쪽을 비워요. 옛 땅에서만 써요
    const p = cur ? null : p0; let dx = 0, dz = 1; const l = dir ? Math.hypot(dir.x || 0, dir.z || 0) : 0; if (l > 1e-4) { const k = ((dir.z || 0) < -1e-4 ? -1 : 1) / l; dx = (dir.x || 0) * k; dz = (dir.z || 0) * k; }
    for (const c of chunks) {
      if (!c.keep) continue;
      const a = c.m.instanceMatrix.array; let cut = false; if (c.cut) a.set(c.keep);
      if (on && p) for (let i = 0; i < c.n; i++) {
        const x = c.x[i] - p.x, z = c.z[i] - p.z, back = x * dx + z * dz; if (x * x + z * z >= c.near * c.near && !(back > 0 && back < DUEL.back && Math.abs(x * dz - z * dx) < DUEL.side)) continue;
        for (let j = i * 16, e = j + 11; j < e; j++) if (j % 4 !== 3) a[j] = 0; cut = true;
      }
      if (cut || c.cut) c.m.instanceMatrix.needsUpdate = true; c.cut = cut;
    }
  }
  const buf = new THREE.Vector2(), at = new THREE.Vector3(), TEXEL = (REACH * 2) / 1024; let clock = 0;
  const sip = probe({ M, G }); let sips = 8, warmT = 1.5; scene.add(sip); // 새 땅의 재질을 한 번씩 땅 밑에 그려 봐요(sips: 남은 그림 수). 바닥 결은 제목 화면에서 조금씩 그려 둬요
  function update(dt, heroPos) {
    dt = clamp(+dt || 0, 0, 0.1); clock += dt; U.uT.value = clock;
    const cam = ctx.cam, h = heroPos || START, hx = h.x || 0, hy = h.y || 0, hz = h.z || 0, fog = scene.fog;
    if (ctx.mode === 'title') moon(1); else if (cam && cam.matrixWorld.elements[9] > 0.5) moon(0); // 하늘이 안 보일 만큼 내려다볼 때 달을 옮겨요
    if (fog.far !== thick) { const k = ctx.mode === 'title' || ctx.mode === 'pick' ? 1 : (look ? look.air : 1) * ACT[act].air; fog.far = thick = fog.near + (fog.far - fog.near) * k; } // 카메라가 정한 안개를 땅에 맞게 당겨요
    if (sips && !--sips) { scene.remove(sip); for (const m of sip.children) { m.geometry.dispose(); if (m.dispose) m.dispose(); } }
    if (warmT > 0 && ctx.mode === 'title' && (warmT -= dt) <= 0) warmT = grainStep() ? 0.25 : 0;
    if (cur) U.uHoleY.value = hy + 0.95; // 비탈에서는 주인공 가슴 높이부터 뚫어요
    if (cam) { // 주인공 둘레 구멍: 가슴이 화면 어디에, 얼마나 멀리 있는지
      cam.updateMatrixWorld(); if (ctx.renderer) ctx.renderer.getDrawingBufferSize(buf); else buf.set(view.w * view.dpr, view.h * view.dpr);
      at.set(hx, hy + 1, hz).applyMatrix4(cam.matrixWorldInverse); const far = -at.z; at.applyMatrix4(cam.projectionMatrix);
      U.uHero.value.set((at.x * 0.5 + 0.5) * buf.x, (at.y * 0.5 + 0.5) * buf.y); U.uHeroDepth.value = far; U.uHoleR.value = far > 0.2 ? Math.max(1, (1.9 * cam.projectionMatrix.elements[5] * buf.y * 0.5) / far) : 1; U.uDot.value = Math.max(1, Math.round(buf.y / Math.max(1, view.h)));
      const parts = cur ? cur.chunks : chunks; for (let i = 0; i < parts.length; i++) { const c = parts[i], z = cam.position.z; c.m.visible = (!c.only || c.only === theme) && (z > c.z1 ? z - c.z1 : z < c.z0 ? c.z0 - z : 0) < fog.far + 6; } // 안개에 다 묻힌 것은 안 그려요
    }
    G.uFogR.value.set(fog.near, fog.far);
    // 그림자 빛은 주인공을 따라가요. 그림자 점 크기만큼씩 옮겨야 가장자리가 떨리지 않아요
    const shade = !view.low && !(ctx.renderer && ctx.renderer.shadowMap && !ctx.renderer.shadowMap.enabled); if (sun.castShadow !== shade) sun.castShadow = shade; // main이 그림자를 끄면 같이 꺼요
    const a = Math.round((hx * sunX.x + hy * sunX.y + (hz - 3) * sunX.z) / TEXEL) * TEXEL, b = Math.round((hx * sunY.x + hy * sunY.y + (hz - 3) * sunY.z) / TEXEL) * TEXEL, c = hx * sunZ.x + hy * sunZ.y + (hz - 3) * sunZ.z;
    sun.target.position.set(0, 0, 0).addScaledVector(sunX, a).addScaledVector(sunY, b).addScaledVector(sunZ, c); sun.position.copy(sun.target.position).addScaledVector(sunZ, 38);
    for (let i = 0; i < 3; i++) { const g = gates[i]; if (g.open && g.t < 1) { g.t = Math.min(1, g.t + dt / 0.8); g.move(g.t); } }
    lightStep(dt, hx, hz);
  }

  const world = {
    size: SIZE, start: START, inn: { ...INN }, flip: 1, setTheme, land: null, props: [], // land와 props는 setTheme가 지금 땅의 것으로 채워요. props는 늘 같은 배열이에요
    zones: SPOTS.map(([z1, z0, ...p]) => ({ z0, z1, spots: p.map(([x, z]) => ({ x, z })) })), // 옛 땅의 띠 셋. z0이 북쪽 끝, z1이 남쪽 끝
    masters: MASTER.map(([x, z]) => ({ x, z })), blocked, groundY: (x, z) => (cur ? cur.groundY(x, z) : groundY(x, z)), openGate, gateRev: 0, breakProp, setMood, haze, duelMode, update,
  };
  setTheme(0, 0); update(0, START);
  return world;
}
