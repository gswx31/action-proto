// 무명검객 들판: 가만히 두면 주인공이 알아서 걷고, 졸개를 만나 가면을 쪼개고, 또 걸어가요.
// 손으로 거드는 베기, 항아리와 상자, 떠돌이 고수, 고수 앞까지 걸어가기도 여기서 해요.
import {
  THREE, S, V, view, time, toScreen, TAU, clamp, damp, rnd, rint, pick, chance, angDiff, fmtYears, buzz, report,
} from './core.js';
import {
  FOES, FOE_SAY, FOE_CRY, ZONES, MASTERS, zoneNow, nextRival, masterTitle, heroStats, foeStats, gainYears, gainCoin, giveGear, rollDrop,
} from './data.js';
import { MU, cur, simPow, powOf, opt, addPages, pagePick, pageDrop, huntZone } from './mu.js';
import { makeFigure } from './figure.js';

// ═════════ 숫자 모음. 느낌을 바꾸고 싶으면 여기만 고치면 돼요 ═════════
const HERO = {
  walk: 2.9,        // 다니는 빠르기(m/s). 성큼성큼 가볍게 뛰는 걸음이에요
  run: 4.2,         // 먼 길을 갈 때 서두르는 빠르기
  runFrom: 12,      // 남은 길이 이보다 길면 서둘러요(m)
  runTo: 7,         // 이만큼 남으면 다시 늦춰요(m)
  acc: 9,           // 출발할 때 빨라지는 정도
  dec: 13,          // 멈출 때 느려지는 정도
  turn: 8,          // 걸으면서 몸을 돌리는 빠르기(1초에 몇 라디안)
  turnFight: 13,    // 싸울 때 몸을 돌리는 빠르기
  dmg: 0.72,        // 베기 한 번의 세기(공격에 곱해요). 1이면 두 번, 0.72면 세 번 안팎에 끝나요
  from: 2.3,        // 이만큼 가까우면 파고들면서 첫 베기를 해요(m)
  gap: 1.25,        // 싸울 때 마주 서는 거리(m)
  every: 0.55,      // 베는 간격(초)
  wind: 0.14,       // 칼이 닿기까지(초)
  windLast: 0.2,    // 마지막 한 방은 조금 더 크게 휘둘러요
  windSpin: 0.32,   // 한 바퀴 돌며 베는 마지막 한 방. 더 짧으면 도는 게 눈에 안 보여요
  beat: 0.42,       // 이긴 뒤 숨 고르는 시간(초)
  regen: 0.04,      // 싸우지 않을 때 1초에 차는 체력(전체에 곱해요)
  sitAt: 0.25,      // 체력이 이 아래면 싸움 뒤에 앉아서 쉬어요
  sitSecs: 2.5,     // 앉아서 다 채우는 시간(초)
  step: 1.02,       // 한 걸음(m). 인형이 발 닿는 때를 알려 주지 않을 때만 써요
};
const HAND = {      // 손으로 거드는 베기
  gap: 0.1,         // 아무리 빨리 눌러도 이 간격까지(초)
  wind: 0.07, windLast: 0.11, windSpin: 0.2,
  dmg: 0.6,         // 저절로 하는 베기에 견준 피해
  mash: 0.45,       // 이보다 빠르게 이어 누르면 톡톡 누르는 중으로 봐요(초)
};
const FOE = {
  max: 7,           // 한꺼번에 나와 있는 수
  from: 8,          // 주인공에게서 이만큼은 떨어져서 나타나요(m)
  best: 10.5,       // 이쯤 떨어진 자리를 좋아해요. 줄이면 싸움이 더 잦아져요
  pair: 0.45,       // 혼자 선 졸개 곁에 하나 더 붙을 확률
  see: 4.5,         // 알아채는 거리(m)
  seeBusy: 2.6,     // 주인공이 고수에게 가는 길이면 이만큼 가까워야 알아채요
  gasp: 0.3,        // 깜짝 놀라는 시간(초)
  say: 1 / 3,       // 소리칠 확률
  stroll: 0.85,     // 어슬렁거리는 빠르기
  run: 3.5,         // 달려오는 빠르기
  turn: 9,
  ring: 2.7,        // 이 안에 들면 주인공을 둘러서요(m)
  wait: 2.05,       // 차례를 기다리며 서는 거리(m)
  hit: 2.3,         // 이 안이면 칠 수 있어요. 한 걸음 들어오면서 쳐요
  every: 1.4,       // 한 졸개가 치는 간격(초)
  turnGap: 0.75,    // 여럿이어도 이 간격으로 한 명씩만 쳐요(초)
  wind: 0.26,       // 졸개 무기가 닿기까지(초)
  push: 0.25,       // 맞으면 밀리는 거리(m)
  stun: 0.2,        // 맞고 움찔하는 시간(초)
  flee: 1.2,        // 달아나다 사라지기까지(초)
  fleeRun: 5,
  lose: 10,         // 이만큼 멀어지면 그만 쫓아요(m)
  drop: 0.42,       // 눈에 보이는 곳에 나타날 때 대나무 위에서 뛰어내리는 시간(초)
};
// 끼운 무공이 들판에서 하는 일. 심법은 늘, 절기는 몇 번 벨 때마다 저절로 나와요
const PERK = { artEvery: 11, artFast: 7, yeon: 0.55, bal: 2.6, jang: 1.5, jangR: 3.1, crit: 0.25, critK: 2.2, parry: 0.5, back: 0.9, iron: 0.5, regen: 1.7, psn: 0.13, psnMax: 8, psnTick: 0.5 };
const PAGE_P = 0.2;                      // 졸개가 비급 낱장을 떨굴 확률. 네 번 넘게 안 나오면 조금씩 올라가요
const RICH = { p: 0.07, hp: 2, first: 12, pages: [3, 5], coin: 3 }; // 비급을 지닌 졸개
const RIVAL = { first: 30, every: [40, 70], near: 7, far: 12, away: 7, stay: 100, talk: 3.5 }; // 떠돌이 고수(초, m)
const MEET = { gap: 3.4, wait: 0.35 };   // 고수 앞에 서는 거리(m)와 마주 보고 뜸 들이는 시간(초)
const TOLL = { stand: 3.6, shout: 4 };   // 통행세 졸개 앞에 멈추는 거리, 소리치는 거리(m)
const REPATH = 0.4;                      // 길을 다시 찾는 간격(초)
const STUCK = 4;                         // 이만큼 제자리면 다른 목표를 골라요(초)
const HOLD = 4, HOLD_PROP = 2.5;         // 손으로 보낸 뒤 다시 알아서 다니기까지(초)
const BACK_COST = 10;                    // 지난 구역 졸개는 이만큼 더 멀다고 쳐요(m). 그래서 앞 구역으로 나아가요
const HIDE = 28;                         // 이보다 먼 인형은 그리지 않아요(m)
const TAP_PX = 46;                       // 손가락에서 이만큼 안이면 그걸 누른 거예요
const DROP_P = 0.15;                     // 장비가 나올 확률. 다섯 번 넘게 안 나오면 조금씩 올라가요
const ZONE_AGAIN = 20;                   // 같은 구역 이름을 다시 띄우기까지(초)
const EDGE = [-6, -35, -68];             // 구역이 시작하는 z
const YARD = '객잔 마당';
const TOLL_SAY = '통행세!';
const TAP_SAY = '화면을 톡톡 누르면 더 빨리 베어요', JAR_SAY = '항아리도 깰 수 있어요'; // 처음 한 번만 띄우는 도움말
const RIVAL_SAY = ['겨뤄 보겠나?', '거기, 칼 좀 쓰나?', '가면 쪼개고 다니는 게 너지?', '그냥 지나가려고?', '한판 하고 가라.'];
const GOLD = '#ffe08a';
const CHIP = { wood: '#a8814f', pale: '#e2d8c0', red: '#b4473a', ox: '#7a5236', ghost: '#d5d0c6', fox: '#d98a4a', tiger: '#d9a64a' }; // 가면 부스러기 색
const CLIPS = { club: ['overhead', 'slashR'], sickle: ['slashR', 'slashL'], sickles: ['slashR', 'slashL'], spear: ['thrust'], dao: ['slashL', 'overhead'], maul: ['overhead'], sword: ['slashR', 'thrust'], none: ['slashR'] };

// ───────── 작은 도우미 ─────────
const EMPTY = {};
const once = (fn) => { let done = false; return () => { if (!done) { done = true; fn(); } }; };
const zoneAt = (z) => (z > EDGE[0] ? -1 : z > EDGE[1] ? 0 : z > EDGE[2] ? 1 : 2); // -1은 객잔 마당
const stepName = (x, z) => (Math.abs(x - 6) < 2.2 && z < -62.5 && z > -68 ? 'stepWood' : z < -35 && z > -68 ? 'stepLeaf' : 'step');
const newBox = () => ({ last: -1 });
const line = (list, box) => { let i = rint(0, list.length - 1); if (i === box.last) i = (i + 1) % list.length; box.last = i; return list[i]; }; // 같은 말을 이어서 하지 않아요

// ───────── 길 찾기 ─────────
// world.blocked를 0.4 m 간격으로 물어 적어 두고, 0.8 m 칸으로 A*를 돌린 뒤 곧게 펴요.
// 한꺼번에 훑으면 문이 열릴 때 폰이 뚝 끊겨서, 처음 지나가는 자리만 그때그때 물어보고 적어요.
const CELL = 0.8, HALF = CELL / 2, POINTS = 96, SIDE = 0.24; // SIDE: 모서리를 스치지 않게 옆으로 띄우는 폭
const STEP_X = [1, -1, 0, 0, 1, 1, -1, -1], STEP_Z = [0, 0, 1, -1, 1, -1, 1, -1];
const octile = (a, b) => { a = Math.abs(a); b = Math.abs(b); return a > b ? a + 0.4142 * b : b + 0.4142 * a; };
const newPath = () => ({ x: new Float32Array(POINTS), z: new Float32Array(POINTS), n: 0, i: 0, len: 0, ok: false, tx: 0, tz: 0 });

function makeNav(world) {
  const box = world.size, x0 = box.x0, z0 = box.z0;
  const W = Math.max(2, Math.round((box.x1 - x0) / CELL)), H = Math.max(2, Math.round((box.z1 - z0) / CELL)), N = W * H;
  const NX = W * 2 + 1, NZ = H * 2 + 1;
  const node = new Uint8Array(NX * NZ);  // 0 아직 안 물어봄, 1 빈 곳, 2 막힌 곳
  const edge = new Uint8Array(N);        // 0 아직 모름, 1 넉넉한 칸, 2 벽에 붙은 칸
  const g = new Float32Array(N), from = new Int32Array(N), seen = new Uint32Array(N), done = new Uint32Array(N), back = new Int32Array(N);
  const hi = new Int32Array(N * 8), hf = new Float32Array(N * 8); // 바이너리 힙(칸 번호, 어림 길이)
  let hn = 0, run = 0;

  const wipe = () => { node.fill(0); edge.fill(0); };
  const open = (i, j) => {
    if (i < 0 || j < 0 || i >= NX || j >= NZ) return false;
    const k = j * NX + i;
    if (node[k] === 0) node[k] = world.blocked(x0 + i * HALF, z0 + j * HALF) ? 2 : 1;
    return node[k] === 1;
  };
  const at = (x, z) => open(Math.round((x - x0) / HALF), Math.round((z - z0) / HALF));
  const cx = (c) => x0 + (c % W) * CELL + HALF, cz = (c) => z0 + ((c / W) | 0) * CELL + HALF;
  const tight = (c) => {
    if (edge[c] === 0) {
      const i = (c % W) * 2 + 1, j = ((c / W) | 0) * 2 + 1;
      edge[c] = open(i - 2, j) && open(i + 2, j) && open(i, j - 2) && open(i, j + 2) ? 1 : 2;
    }
    return edge[c] === 2;
  };

  const push = (id, f) => {
    if (hn >= hi.length) return;
    let k = hn++;
    while (k > 0) { const p = (k - 1) >> 1; if (hf[p] <= f) break; hi[k] = hi[p]; hf[k] = hf[p]; k = p; }
    hi[k] = id; hf[k] = f;
  };
  const pop = () => {
    const top = hi[0]; hn--;
    if (hn > 0) {
      const id = hi[hn], f = hf[hn]; let k = 0;
      for (;;) {
        let c = k * 2 + 1; if (c >= hn) break;
        if (c + 1 < hn && hf[c + 1] < hf[c]) c++;
        if (hf[c] >= f) break;
        hi[k] = hi[c]; hf[k] = hf[c]; k = c;
      }
      hi[k] = id; hf[k] = f;
    }
    return top;
  };

  // 두 점 사이가 트였는지. side가 있으면 양옆도 물어봐요
  function clear(ax, az, bx, bz, side) {
    const dx = bx - ax, dz = bz - az, d = Math.hypot(dx, dz);
    if (d < 0.3) return true;
    const n = Math.ceil(d / 0.3), ox = (-dz / d) * side, oz = (dx / d) * side;
    for (let k = 1; k < n; k++) {
      const x = ax + (dx * k) / n, z = az + (dz * k) / n;
      if (!at(x, z)) return false;
      if (side > 0 && (!at(x + ox, z + oz) || !at(x - ox, z - oz))) return false;
    }
    return true;
  }

  // 가장 가까운 빈 칸. 벽 너머 칸은 되도록 고르지 않아요
  function near(x, z) {
    const bx = clamp(Math.floor((x - x0) / CELL), 0, W - 1), bz = clamp(Math.floor((z - z0) / CELL), 0, H - 1);
    for (let r = 0; r <= 16; r++) {
      let best = -1, bd = 1e9;
      for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
        if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
        const a = bx + i, b = bz + j; if (a < 0 || b < 0 || a >= W || b >= H || !open(a * 2 + 1, b * 2 + 1)) continue;
        const c = b * W + a, d = (cx(c) - x) ** 2 + (cz(c) - z) ** 2 + (r && !clear(x, z, cx(c), cz(c), 0) ? 4 : 0);
        if (d < bd) { bd = d; best = c; }
      }
      if (best >= 0) return best;
    }
    return -1;
  }

  const add = (out, x, z) => { if (out.n < POINTS) { out.x[out.n] = x; out.z[out.n] = z; out.n++; } };
  function measure(out, x, z) {
    let len = 0;
    for (let i = 0; i < out.n; i++) { len += Math.hypot(out.x[i] - x, out.z[i] - z); x = out.x[i]; z = out.z[i]; }
    out.len = len;
    return out;
  }

  // (sx,sz)에서 (tx,tz)까지. 길이 없으면 가장 가까이 가는 데까지만 담고 ok는 거짓
  function find(sx, sz, tx, tz, out) {
    out.n = 0; out.i = 0; out.len = 0; out.ok = false; out.tx = tx; out.tz = tz;
    const free = !world.blocked(tx, tz);
    if (free && clear(sx, sz, tx, tz, SIDE)) { out.ok = true; add(out, tx, tz); return measure(out, sx, sz); }
    const s = near(sx, sz), e = near(tx, tz);
    if (s < 0 || e < 0) return out;
    const ex = e % W, ez = (e / W) | 0;
    run++; hn = 0; g[s] = 0; from[s] = -1; seen[s] = run;
    let best = s, bestH = octile((s % W) - ex, ((s / W) | 0) - ez);
    push(s, bestH);
    while (hn > 0) {
      const c = pop(); if (done[c] === run) continue; done[c] = run;
      const x = c % W, z = (c / W) | 0, h = octile(x - ex, z - ez);
      if (h < bestH) { bestH = h; best = c; }
      if (c === e) { best = c; break; }
      const i = x * 2 + 1, j = z * 2 + 1;
      for (let k = 0; k < 8; k++) {
        const a = STEP_X[k], b = STEP_Z[k], nx = x + a, nz = z + b;
        if (nx < 0 || nz < 0 || nx >= W || nz >= H) continue;
        const n = nz * W + nx; if (done[n] === run) continue;
        if (!open(i + a * 2, j + b * 2) || !open(i + a, j + b)) continue;            // 칸 가운데와 건너가는 중간
        if (k > 3 && (!open(i + a * 2, j) || !open(i, j + b * 2))) continue;          // 비스듬히 갈 때 모서리를 깎지 않아요
        const cost = g[c] + (k > 3 ? 1.4142 : 1) * (tight(n) ? 1.5 : 1);
        if (seen[n] === run && g[n] <= cost) continue;
        seen[n] = run; g[n] = cost; from[n] = c; push(n, cost + octile(nx - ex, nz - ez));
      }
    }
    out.ok = best === e;
    // 곧게 펴기: 지금 자리에서 바로 보이는 가장 먼 칸으로 건너뛰어요
    let m = 0; for (let c = best; c >= 0; c = from[c]) back[m++] = c;
    let ax = sx, az = sz, k = m - 1;
    if (m > 1 && (cx(s) - sx) ** 2 + (cz(s) - sz) ** 2 < 0.4) k--;                    // 지금 선 칸은 건너뛰어요
    while (k >= 0 && out.n < POINTS - 1) {
      let far = k, miss = 0;
      for (let q = k; q >= 0 && miss < 3; q--) { if (clear(ax, az, cx(back[q]), cz(back[q]), SIDE)) { far = q; miss = 0; } else miss++; }
      ax = cx(back[far]); az = cz(back[far]); add(out, ax, az); k = far - 1;
    }
    if (out.ok && free) {                                                            // 끝은 칸 가운데가 아니라 바로 그 자리로
      const p = out.n - 2, bx = p < 0 ? sx : out.x[p], bz = p < 0 ? sz : out.z[p];
      if (out.n && clear(bx, bz, tx, tz, SIDE)) out.n--;
      add(out, tx, tz);
    }
    return measure(out, sx, sz);
  }
  return { wipe, clear, find };
}

// ═════════ 들판 ═════════
export function makeField(ctx) {
  // ───────── 들고 있는 것 ─────────
  let world = null, nav = null, gateRev = null, wipes = 0, wipeT = 0;
  let active = false;                      // 들판이 돌고 있는지. 대결 중에는 꺼져요
  let clock = 0, since = 0;                // 들판 시계, 들판에 나온 지 몇 초
  let me = null;                           // 주인공
  let stat = heroStats(), statT = 0;       // 주인공 능력. 0.25초마다 다시 셈해요
  let act = 'idle';                        // idle 서 있기, move 가기, fight 싸움, beat 숨 고르기, sit 쉬기, smash 부수기, meet 고수와 마주 서기
  let hold = 0;                            // 이만큼 기다렸다가 다시 알아서 다녀요
  const goal = { kind: '', x: 0, z: 0, stop: 0.2, auto: false, foe: null, who: null, prop: -1 }; // kind: foe spot prop who
  let path = newPath(), trial = newPath(), pathT = 0, running = false;
  let stuckX = 0, stuckZ = 0, stuckT = 0;
  const aim = { x: 0, z: 0 }; let aiming = false;
  // 싸움
  let foe = null, cd = 0, fightT = 0, beatT = 0, lastClip = 'slashL', combo = 0, comboT = 0, turnT = 0, dry = 0, dryP = 0, cuts = 0, flurry = 0;
  const swings = []; for (let i = 0; i < 8; i++) swings.push({ on: false, t: 0, foe: null, dmg: 0, last: false, hand: false, clip: '' });
  let handAt = -9, queued = false, tapAt = -9, mash = false;
  // 쉬기, 부수기, 마주 서기
  let sitT = 0, sitHp = 0, aura = null;
  let smashT = 0, smashAt = -1, smashed = false;
  let meetT = 0, faceT = 0, sent = false;
  // 졸개, 고수, 떠돌이
  const foes = [], spare = {}, shunned = new Map();
  let spawnT = 0, truce = false;           // truce면 졸개가 덤비지 않아요(쉴 때, 고수 앞에 설 때)
  const masters = MASTERS.map(() => null), gone = MASTERS.map(() => false);
  let rv = null, rvT = RIVAL.first, duelWho = null;
  // 그 밖
  const plates = [], timers = [], shown = [-99, -99, -99, -99];
  let here = null, foot = 1, walked = 0, steps = 0, uiT = 0, hintT = 0, faults = 0;
  const sayBox = newBox(), cryBox = newBox(), rivalBox = newBox();
  const P = V(), scr = { x: 0, y: 0, behind: false };
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), floor = new THREE.Plane(V(0, 1, 0), 0);

  // 있는 것만 불러요. 다른 파일이 아직 없어도 들판은 돌아가요
  const fx = (f, a, b, c) => { const m = ctx.fx; return m && m[f] ? m[f](a, b, c) : undefined; };
  const ui = (f, a, b, c) => { const m = ctx.ui; return m && m[f] ? m[f](a, b, c) : undefined; };
  const snd = (name, o) => { const m = ctx.snd; if (m && m.play) m.play(name, o || EMPTY); };
  const shake = (k) => { if (ctx.shake) ctx.shake(k); };
  const hint = (key, text) => { if (S.seen[key]) return; S.seen[key] = 1; ui('toast', text, 3); }; // 처음 한 번만

  // 들판 시계로 secs초 뒤에 부르기. must면 대결로 넘어갈 때도 빠뜨리지 않고 바로 불러요
  const later = (secs, fn, must = false) => { timers.push({ t: secs, fn, must }); };
  function runTimers(dt) {
    for (let i = timers.length - 1; i >= 0; i--) {
      const q = timers[i]; if (!q || (q.t -= dt) > 0) continue;
      timers.splice(i, 1); q.fn();
    }
  }
  function flushTimers() { for (const q of timers.splice(0, timers.length)) if (q.must) q.fn(); }

  // ───────── 몸 ─────────
  const newActor = (fig) => ({ fig, x: 0, y: 0, z: 0, yaw: 0, v: 0, ix: 0, iz: 0, side: chance(0.5) ? 1 : -1, loop: '' });
  const setLoop = (a, name) => { if (a.loop !== name) { a.loop = name; a.fig.loop(name); } };
  // 빠르기에 맞는 걸음새. 걷는 동작은 보폭이 짧아서 2 m/s가 넘으면 종종걸음이 돼요. 그때부터는 가볍게 뛰어요
  function gait(a, still, from = 0.25) {
    const v = Math.abs(a.v);
    setLoop(a, v > (a.loop === 'run' ? 1.5 : 2) ? 'run' : v > from ? 'walk' : still);
  }
  const put = (a) => { const r = a.fig.root; r.position.set(a.x, a.y, a.z); r.rotation.y = a.yaw; };
  const gapOf = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const toward = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
  const panOf = (a) => clamp((a.x - me.x) / 7, -0.4, 0.4);

  // 몸은 한 번에 휙 돌지 않아요. 다 돌아갈수록 느려지고, 아무리 빨라도 1초에 rate 라디안까지. 남은 각을 돌려줘요
  function turnTo(a, want, rate, dt) {
    const d = angDiff(a.yaw, want);
    a.yaw += clamp(d * Math.min(1, 15 * dt), -rate * dt, rate * dt);
    return Math.abs(d);
  }
  function speedTo(a, want, acc, dec, dt) {
    const by = (Math.abs(want) > Math.abs(a.v) ? acc : dec) * dt;
    a.v = want > a.v ? Math.min(want, a.v + by) : Math.max(want, a.v - by);
  }
  // 벽에 닿으면 벽을 따라 미끄러져요. 이미 막힌 곳에 서 있으면 빠져나오게 그냥 둬요
  function slide(a, mx, mz) {
    const nx = a.x + mx, nz = a.z + mz;
    if (!world.blocked(nx, nz) || world.blocked(a.x, a.z)) { a.x = nx; a.z = nz; return true; }
    if (Math.abs(mx) > 1e-5 && !world.blocked(nx, a.z)) { a.x = nx; return true; }
    if (Math.abs(mz) > 1e-5 && !world.blocked(a.x, nz)) { a.z = nz; return true; }
    return false;
  }
  const glide = (a, dt) => (Math.abs(a.v) < 1e-4 ? true : slide(a, Math.sin(a.yaw) * a.v * dt, Math.cos(a.yaw) * a.v * dt));
  // (dx, dz)미터만큼 휙 밀리기. 처음에 빠르고 금방 잦아들어요
  const PUSH = 12;
  function shove(a, dx, dz) { a.ix += dx * PUSH; a.iz += dz * PUSH; }
  function drift(a, dt) {
    if (a.ix === 0 && a.iz === 0) return;
    slide(a, a.ix * dt, a.iz * dt);
    const k = Math.exp(-PUSH * dt); a.ix *= k; a.iz *= k;
    if (Math.abs(a.ix) + Math.abs(a.iz) < 0.03) a.ix = a.iz = 0;
  }
  // 앞이 막혔으면 옆으로 비껴 갈 각. 한번 고른 쪽을 한동안 지켜서 떨지 않아요
  const TRY = [0, 0.55, -0.55, 1.1, -1.1, 1.7, -1.7, 2.4, -2.4];
  function freeDir(a, ang, reach) {
    for (let k = 0; k < TRY.length; k++) {
      const t = ang + TRY[k] * a.side;
      if (world.blocked(a.x + Math.sin(t) * reach, a.z + Math.cos(t) * reach)) continue;
      if (TRY[k] < 0) a.side = -a.side;
      return t;
    }
    return ang;
  }
  function onScreen(x, z) {
    P.set(x, 0.9, z); toScreen(P, ctx.cam, scr);
    return !scr.behind && scr.x > -40 && scr.x < view.w + 40 && scr.y > -40 && scr.y < view.h + 60;
  }

  // ───────── 준비 ─────────
  function ready() {
    if (!world) { if (!ctx.world) return false; world = ctx.world; nav = makeNav(world); gateRev = world.gateRev; }
    return true;
  }
  // 주인공 인형의 update는 본체가 불러요. 몇 프레임째 아무도 안 부르면 여기서 대신 불러서 굳어 있지 않게 해요
  let heroTick = null, heroQuiet = 0;
  function watchHero(h) {
    const raw = h.update; heroTick = null; heroQuiet = 0;
    if (typeof raw !== 'function') return;
    try { h.update = function (dt) { heroQuiet = 0; return raw.call(h, dt); }; heroTick = (dt) => raw.call(h, dt); } catch (e) { heroTick = null; }
  }
  // 본체가 주인공을 옮겼을 수 있어서 매번 인형 자리에서 읽어요
  function grab() {
    const h = ctx.hero; if (!h) return false;
    if (!me || me.fig !== h) { me = newActor(h); watchHero(h); }
    const p = h.root.position; me.x = p.x; me.y = p.y; me.z = p.z; me.yaw = h.root.rotation.y;
    return true;
  }
  // 문이 열리면 길 찾기 표를 비워요. 문이 다 열릴 때까지 조금 걸리니 몇 번 더 비워요
  function watchGates(dt) {
    if (world.gateRev !== gateRev) { gateRev = world.gateRev; nav.wipe(); shunned.clear(); wipes = 3; wipeT = 0.5; pathT = 0; }
    else if (wipes > 0 && (wipeT -= dt) <= 0) { wipes--; wipeT = 0.5; nav.wipe(); }
  }
  function openGates() { if (world.openGate) for (let i = 0; i < S.beaten; i++) world.openGate(i); }

  // ───────── 가는 곳 ─────────
  function clearGoal() { goal.kind = ''; goal.foe = null; goal.who = null; goal.prop = -1; goal.auto = false; aiming = false; }
  function rest(wait) { clearGoal(); act = 'idle'; hold = wait; }
  function setGoal(kind, x, z, stop, auto) {
    clearGoal(); goal.kind = kind; goal.x = x; goal.z = z; goal.stop = stop; goal.auto = auto;
    pathT = 0; running = false; stuckX = me.x; stuckZ = me.z; stuckT = 0;
    if (act === 'sit') standUp();
    if (act === 'idle' || act === 'beat') act = 'move'; // 싸우거나 부수는 중이면 그것부터 끝내고 가요
  }
  function route(tx, tz) {
    nav.find(me.x, me.z, tx, tz, path);
    pathT = path.ok ? REPATH : 2; // 못 가는 곳을 자꾸 찾으면 무거워요
    if (!path.ok && goal.kind === 'spot' && path.n) { goal.x = path.tx = path.x[path.n - 1]; goal.z = path.tz = path.z[path.n - 1]; } // 갈 수 있는 데까지만
    const who = goal.kind === 'who';
    if (path.len > (who ? 5 : HERO.runFrom)) running = true; else if (path.len < (who ? 2.2 : HERO.runTo)) running = false;
  }
  // 길을 따라 걸어요. 마지막 토막이면 남은 거리를, 아니면 99를 돌려줘요
  function follow(dt, top, stop) {
    if (!path.n) { speedTo(me, 0, HERO.acc, HERO.dec, dt); glide(me, dt); return 0; }
    while (path.i < path.n - 1 && (path.x[path.i] - me.x) ** 2 + (path.z[path.i] - me.z) ** 2 < 0.25) path.i++;
    const k = path.i, end = k === path.n - 1, dx = path.x[k] - me.x, dz = path.z[k] - me.z, d = Math.hypot(dx, dz);
    const want = d > 0.06 ? freeDir(me, Math.atan2(dx, dz), Math.min(0.45, d)) : me.yaw;
    const off = turnTo(me, want, HERO.turn, dt);
    let v = top * clamp(1.2 - off * 0.75, 0.08, 1);                                       // 몸이 덜 돌았으면 발을 늦춰요
    if (end) v = Math.min(v, Math.sqrt(2 * HERO.dec * Math.max(0, d - stop)) + 0.15);     // 설 자리가 가까우면 미리 늦춰요
    speedTo(me, v, HERO.acc, HERO.dec, dt);
    glide(me, dt);
    return end ? d : 99;
  }
  function brake(dt) { speedTo(me, 0, HERO.acc, HERO.dec, dt); glide(me, dt); }

  // 알아서 다니기: 다음에 갈 곳을 골라요
  const near3 = [null, null, null], score3 = [0, 0, 0];
  function seek() {
    if (S.beaten === 0) { // 아직 통행세 졸개가 길을 막고 있어요. 그 앞까지만 가서 기다려요
      const o = masters[0];
      if (o && Math.hypot(o.x - me.x, o.z + TOLL.stand - me.z) > 0.7) setGoal('spot', o.x, o.z + TOLL.stand, 0.15, true);
      return;
    }
    const top = huntZone(zoneNow()); let n = 0;
    for (let i = 0; i < foes.length; i++) {
      const f = foes[i]; if (!f.alive || f.drop > 0) continue;
      const s = f.d + (f.zone !== top ? (S.hunt >= 0 ? 40 : BACK_COST) : 0) - (f.mode === 'come' ? 5 : 0) - (f.rich ? 14 : 0);
      let k = Math.min(n, 3);
      while (k > 0 && score3[k - 1] > s) { if (k < 3) { near3[k] = near3[k - 1]; score3[k] = score3[k - 1]; } k--; }
      if (k < 3) { near3[k] = f; score3[k] = s; if (n < 3) n++; }
    }
    // 곧은 거리로 셋을 추린 뒤 진짜 길이로 견줘요. 담 너머 가까운 졸개에게 속지 않아요
    let best = null, bs = 1e9, lost = null, ls = 1e9;
    for (let k = 0; k < n; k++) {
      const f = near3[k]; near3[k] = null;
      nav.find(me.x, me.z, f.x, f.z, trial);
      if (!trial.ok) { if (!lost) { lost = f; ls = score3[k]; } continue; }
      const s = trial.len + score3[k] - f.d;
      if (s < bs) { bs = s; best = f; }
    }
    if (lost && (since < 5 || wipes > 0)) { // 방금 이긴 고수의 문이 아직 열리는 중이에요. 그 앞까지 먼저 걸어가요
      if (ls < bs) { setGoal('spot', lost.x, lost.z, 0.3, true); return; }
    } else if (lost) banish(lost); // 갈 수 없는 졸개는 치우고 다시 뿌려요
    if (best) { setGoal('foe', best.x, best.z, 1, true); goal.foe = best; }
  }

  // ───────── 주인공: 상태마다 ─────────
  function idle(dt) {
    brake(dt); gait(me, 'idle');
    const o = masters[0];
    if (S.beaten === 0 && o && gapOf(me, o) < 5.5) turnTo(me, toward(me, o), 5, dt);
    if ((hold -= dt) <= 0 && S.auto) { hold = 0.35; seek(); }
  }

  function move(dt) {
    let tx = goal.x, tz = goal.z;
    if (goal.kind === 'foe') { const f = goal.foe; if (!f || !f.alive) { rest(0); return; } tx = f.x; tz = f.z; }
    else if (goal.kind === 'prop') { const p = world.props[goal.prop]; if (!p || p.broken) { rest(HOLD_PROP); return; } }
    else if (goal.kind === 'who') { if (!oppOf(goal.who)) { rest(0); return; } }
    else if (goal.kind !== 'spot') { rest(0); return; }
    if (goal.auto && !S.auto) { rest(0); return; } // 알아서 다니기를 껐어요
    pathT -= dt;
    if (pathT <= 0 || Math.abs(tx - path.tx) + Math.abs(tz - path.tz) > 1.2) route(tx, tz);
    aiming = true; aim.x = tx; aim.z = tz;
    const left = follow(dt, running ? HERO.run : HERO.walk, goal.stop);
    const d = Math.hypot(tx - me.x, tz - me.z);
    gait(me, 'idle');
    if (d < goal.stop + 0.14 || left < 0.16) { arrive(d); return; }
    if ((me.x - stuckX) ** 2 + (me.z - stuckZ) ** 2 > 0.25) { stuckX = me.x; stuckZ = me.z; stuckT = 0; }
    else if ((stuckT += dt) > STUCK) { stuckT = 0; arrive(d); } // 오래 제자리면 다 온 걸로 치고 다른 일을 찾아요
  }

  function arrive(d) {
    if (goal.kind === 'foe') {
      const f = goal.foe;
      if (f && f.alive && d < 2.6) startFight(f); else { if (f) banish(f); rest(0.1); }
    } else if (goal.kind === 'prop') {
      if (d < 1.9) startSmash(); else rest(HOLD_PROP);
    } else if (goal.kind === 'who') {
      const o = oppOf(goal.who);
      if (o && gapOf(me, o) < MEET.gap + 1.4) { act = 'meet'; aiming = false; meetT = 0; faceT = 0; sent = false; }
      else { ui('toast', '아직 길이 막혀 있어요'); rest(HOLD); }
    } else rest(goal.auto ? 0 : HOLD);
  }

  // 고수와 마주 서기: 서로 몸을 돌리고 잠깐 뜸을 들인 뒤 대결로
  function meet(dt) {
    const o = oppOf(goal.who); if (!o) { rest(0); return; }
    brake(dt);
    const a = turnTo(me, toward(me, o), 9, dt), b = turnTo(o, toward(o, me), 8, dt);
    gait(me, 'guard'); setLoop(o, 'guard');
    meetT += dt;
    if (sent) { if (meetT > 5) rest(HOLD); return; } // 대결이 안 열렸으면 다시 다녀요
    if ((a < 0.2 && b < 0.2) || meetT > 0.8) faceT += dt;
    if (faceT >= MEET.wait) { sent = true; meetT = 0; duelWho = goal.who; if (ctx.toDuel) ctx.toDuel(goal.who); }
  }

  function sitDown() {
    act = 'sit'; sitT = 0; sitHp = ctx.heroHp; aiming = false;
    aura = fx('aura', me.fig.root, { color: '#9fd8ff', r: 0.5 }) || null;
  }
  function stopAura() { if (aura && aura.stop) aura.stop(); aura = null; }
  function standUp() { stopAura(); if (act === 'sit') act = 'idle'; }
  function sit(dt) {
    brake(dt); setLoop(me, 'sit'); sitT += dt;
    ctx.heroHp = Math.max(ctx.heroHp, sitHp + (stat.hp - sitHp) * clamp(sitT / HERO.sitSecs, 0, 1));
    if (sitT < HERO.sitSecs) return;
    fx('num', V(me.x, me.y + me.fig.height + 0.1, me.z), `+${Math.max(1, Math.round(stat.hp - sitHp))}`, { cls: 'heal' });
    standUp(); resume();
  }
  // 하던 일이 있으면 이어서, 없으면 다음 졸개를 찾아요
  function resume() {
    if (goal.kind && goal.kind !== 'foe') { act = 'move'; pathT = 0; stuckT = 0; stuckX = me.x; stuckZ = me.z; } else rest(0);
  }

  // ───────── 항아리와 상자 ─────────
  function startSmash() {
    act = 'smash'; smashT = 0; smashAt = goal.prop; smashed = false; aiming = false;
    me.fig.play('slashR', { wind: HERO.wind }); lastClip = 'slashR';
    snd('swing', { gain: 0.6, rate: rnd(0.95, 1.08) });
  }
  function smash(dt) {
    const p = world.props[smashAt];
    brake(dt); gait(me, 'idle'); if (p) turnTo(me, toward(me, p), HERO.turnFight, dt);
    smashT += dt;
    if (!smashed && smashT >= HERO.wind) { smashed = true; breakProp(smashAt, true); }
    if (smashT < 0.42) return;
    if (goal.kind && !(goal.kind === 'prop' && goal.prop === smashAt)) resume(); else rest(HOLD_PROP);
  }
  function breakProp(i, byHand) {
    const p = world.props && world.props[i]; if (!p || p.broken) return;
    const zi = Math.max(0, zoneAt(p.z)), at = V(p.x, (p.y || 0) + 0.35, p.z);
    const bits = world.breakProp(i); p.broken = true;
    if (bits && bits.length) fx('shards', bits, { p: at.clone(), power: 1 });
    fx('slash', at, { angle: slashAngle('slashR'), size: 1.4 });
    fx('dust', at, { n: 8, size: 0.8 });
    if (byHand) buzz(12);
    if (p.kind === 'chest') {
      snd('chest', { gain: 0.9 });
      fx('spark', at, { n: 18, color: GOLD, power: 1.1 });
      fx('ring', at, { color: GOLD, size: 1.5, secs: 0.4 });
      later(0.5, () => showGear(giveGear(...chestPrize(zi))), true);
      return;
    }
    const coin = rint(6, 14) * (1 + zi), pay = once(() => addCoin(coin, true));
    S.jars++;
    snd('jar', { gain: 0.85, rate: rnd(0.92, 1.1), pan: panOf(p) });
    fx('coins', at.clone(), me.fig.chest, { n: clamp(Math.round(coin / 3), 3, 8), onEnd: pay });
    later(1.5, pay, true);
  }
  // 상자에서는 그 구역에서 가장 좋은 것. 이미 가진 칸보다 모자란 칸부터 채워 줘요
  function chestPrize(zi) {
    const best = ZONES[zi].gear[1]; let slot = null, low = 99;
    for (const k of ['sword', 'robe', 'hat']) { const i = S.gear[k].i + rnd(0.5); if (S.gear[k].i < best && i < low) { low = i; slot = k; } }
    return [slot || pick(['sword', 'robe', 'hat']), best];
  }

  // ───────── 얻는 것 ─────────
  function addCoin(n, tell) {
    const got = gainCoin(n); ui('refresh');
    snd('coin', { gain: tell ? 0.8 : 0.5, rate: rnd(0.95, 1.1) });
    if (tell) fx('num', V(me.x, me.y + me.fig.height + 0.2, me.z), `은자 ${got}냥`, { cls: 'gold' });
  }
  function addYears(y) {
    const was = S.lv, up = gainYears(y), p = V(me.x + (up ? 0 : rnd(-0.15, 0.15)), me.y + me.fig.height + 0.25, me.z);
    if (up > 0) { // 내공 한 해가 찼어요
      snd('level', { gain: 0.8 });
      fx('ring', V(me.x, me.y + 0.06, me.z), { color: GOLD, size: 2.6, secs: 0.6, flat: true });
      fx('num', p, `내공 ${Math.floor(S.lv + 1e-9)}년`, { cls: 'gold' });
    } else fx('num', p, `내공 +${fmtYears(S.lv - was)}`, { cls: 'gold' });
    statT = 0; ui('refresh');
  }
  function showPage(r) { // 비급 낱장
    if (!r) return; const big = r.learned || r.up > 0;
    if (big) { snd('level', { gain: 0.8, rate: 0.9 }); fx('ring', V(me.x, me.y + 0.06, me.z), { color: '#a9dcff', size: 2.6, secs: 0.6, flat: true }); } else snd('page', { gain: 0.5 });
    ui('gear', r); ui('refresh');
  }
  function showGear(got) {
    if (!got) return;
    if (got.better && ctx.dressHero) ctx.dressHero();
    snd(got.better ? 'gear' : got.coin > 0 ? 'coin' : 'page', { gain: got.better ? 0.8 : 0.5 }); // 갈아입었는지, 팔았는지, 행낭에 넣었는지
    if (got.better) fx('glint', me.fig.chest, { secs: 0.45, size: 0.7 });
    statT = 0; ui('gear', got); ui('refresh');
  }

  // ───────── 베기 ─────────
  // 싸울 수 있는 졸개 가운데 r 안에서 가장 가까운 것
  function closest(r) {
    let best = null, bd = r;
    for (let i = 0; i < foes.length; i++) {
      const f = foes[i]; if (!f.alive || f.drop > 0 || f.d >= bd) continue;
      if (f.mode === 'idle' && !(f === goal.foe && nav.clear(me.x, me.z, f.x, f.z, 0))) continue;
      best = f; bd = f.d;
    }
    return best;
  }
  function crowd(r) { let n = 0; for (let i = 0; i < foes.length; i++) if (foes[i].alive && foes[i].d < r) n++; return n; }
  function chased(r) { for (let i = 0; i < foes.length; i++) { const f = foes[i]; if (f.alive && f.mode !== 'idle' && f.d < r) return true; } return false; }
  function swinging() { for (let i = 0; i < swings.length; i++) if (swings[i].on) return true; return false; }

  const doomed = (f) => f.due > 0 && f.hp <= f.due; // 이미 휘두른 칼이 닿으면 끝날 졸개
  function startFight(f) {
    hint('tap', TAP_SAY);
    act = 'fight'; foe = f; aiming = false; cd = 0; fightT = 0; lastClip = 'slashL';
    if (f.mode !== 'come') rouse(f);
  }
  function endFight() { act = 'beat'; beatT = HERO.beat; foe = null; queued = false; flurry = 0; }

  function fight(dt) {
    if (!foe || !foe.alive) { foe = closest(HERO.from + 0.5); if (foe) { fightT = 0; cd = Math.max(cd, 0.1); } }
    if (!foe) { endFight(); return; }
    const f = foe, dx = f.x - me.x, dz = f.z - me.z, d = Math.hypot(dx, dz) || 0.001;
    if (flurry > 0 && cd <= 0 && d < HERO.from + 0.4) { flurry--; swing(f, false, PERK.yeon); cd = 0.13; if (!flurry) cd = HERO.every; return; }
    if (d > 3.6 || (fightT += dt) > 12) { if (fightT > 12) calm(f, 3); endFight(); return; } // 떨어졌거나 결판이 안 나면 그만둬요
    const off = turnTo(me, Math.atan2(dx, dz), HERO.turnFight, dt);
    const want = d > HERO.gap + 0.15 ? Math.min(HERO.walk, (d - HERO.gap) * 5) : d < 0.85 ? -0.8 : 0;
    speedTo(me, want, 14, 18, dt);
    if (Math.abs(me.v) > 1e-3) slide(me, (dx / d) * me.v * dt, (dz / d) * me.v * dt);
    gait(me, 'guard', 0.7);
    if (queued && clock - handAt >= HAND.gap) assist();
    if (cd <= 0 && off < 0.8 && d < HERO.from + 0.1 && !doomed(f)) { if (cuts >= (simPow('sojucheon') ? PERK.artFast : PERK.artEvery)) art(f); else swing(f, false); }
  }

  function beat(dt) {
    brake(dt); gait(me, beatT > 0.2 ? 'guard' : 'idle');
    if ((beatT -= dt) > 0) return;
    if (ctx.heroHp < stat.hp * HERO.sitAt && !chased(9)) sitDown(); else resume();
  }

  // 한 번 베기. 칼이 닿는 때는 여기서 세고, 인형에는 같은 wind를 넘겨서 소리와 그림과 피해가 한순간에 맞아요
  // 절기: 몇 번 벨 때마다 저절로 나와요
  function art(f) {
    const id = cur().jeol, k = powOf(id) * stat.gi * opt('rush') * (1 + 0.2 * simPow('sojucheon')); cuts = 0; cd = HERO.every + 0.12;
    fx('num', V(me.x, me.y + me.fig.height + 0.42, me.z), MU[id].name, { cls: 'gold' }); fx('ring', V(me.x, me.y + 0.06, me.z), { color: MU[id].color, size: 2, secs: 0.35, flat: true });
    if (id === 'yeon') { flurry = 4; cd = 0; return; }
    if (id === 'bal') { me.fig.play('draw', { wind: 0.12, hold: 0.12 }); snd('draw', { gain: 0.6 }); shove(me, Math.sin(me.yaw) * 0.5, Math.cos(me.yaw) * 0.5); later(0.12, () => { snd('swingBig', { gain: 0.7 }); sweep(2.7, stat.atk * PERK.bal * HERO.dmg * k, 0.3, '#bfe4ff'); }); return; }
    me.fig.play('palm', { wind: 0.16, hold: 0.14 }); later(0.16, () => { snd('palm', { gain: 0.8 }); fx('ring', V(me.x, me.y + 0.5, me.z), { color: '#ffc27a', size: PERK.jangR * 2, secs: 0.4, flat: true }); fx('dust', V(me.x, me.y + 0.05, me.z), { n: 10, size: 1.2 }); sweep(PERK.jangR, stat.atk * PERK.jang * HERO.dmg * k, 1.1, ''); });
  }
  function sweep(r, dmg, push, color) { // 둘레의 졸개를 한꺼번에
    if (!active || !me) return; shake(0.02);
    for (let i = foes.length - 1; i >= 0; i--) { const o = foes[i]; if (!o || !o.alive || o.drop > 0 || gapOf(o, me) > r) continue; if (color) fx('slash', V(o.x, o.y + 0.9, o.z), { angle: rnd(-0.4, 0.4), size: 2.6, color, secs: 0.28 }); shove(o, ((o.x - me.x) / (o.d || 1)) * push, ((o.z - me.z) / (o.d || 1)) * push); strike(o, dmg * rnd(0.92, 1.1), true, false, 'spin', false); }
  }
  function swing(f, hand, k = 1) {
    let q = null; for (let i = 0; i < swings.length; i++) if (!swings[i].on) { q = swings[i]; break; }
    if (!q) return;
    const crit = simPow('siman') > 0 && chance(PERK.crit), dmg = stat.atk * HERO.dmg * rnd(0.9, 1.12) * (hand ? HAND.dmg : 1) * k * (crit ? PERK.critK * opt('crit') * simPow('siman') : 1), last = f.hp - f.due <= dmg;
    const spin = last && (crowd(2.2) > 1 || (!hand && lastClip === 'slashL')), clip = spin ? 'spin' : lastClip === 'slashR' ? 'slashL' : 'slashR';
    const K = hand ? HAND : HERO, wind = spin ? K.windSpin : last ? K.windLast : K.wind;
    lastClip = clip;
    me.fig.play(clip, { wind });
    q.on = true; q.t = wind; q.foe = f; q.dmg = dmg; q.last = last; q.hand = hand; q.clip = clip; q.crit = crit; cuts++;
    f.due += dmg; // 이미 날아가고 있는 베기까지 셈해야 마지막 한 방을 알아요
    // 거리가 남으면 베면서 파고들어요. 마주 달려오는 졸개면 그만큼 덜 들어가요
    const dx = f.x - me.x, dz = f.z - me.z, d = Math.hypot(dx, dz) || 1;
    const step = clamp(d - (f.v > 1 ? f.v * wind : 0) - 1.15, 0, hand ? 0.6 : 1);
    if (step > 0.02) shove(me, (dx / d) * step, (dz / d) * step);
    snd(last ? 'swingBig' : 'swing', { gain: last ? 0.8 : hand ? 0.45 : 0.6, rate: rnd(0.95, 1.1) });
    if (!hand) cd = HERO.every + (last ? 0.08 : 0);
  }
  function assist() { // 손으로 거드는 베기
    if (!foe || !foe.alive) return;
    if (doomed(foe) || clock - handAt < HAND.gap) { queued = true; return; } // 너무 빠른 건 하나만 기억했다가 이어서 베요
    queued = false; handAt = clock; swing(foe, true); buzz(6);
  }
  function runSwings(dt) { for (let i = 0; i < swings.length; i++) { const q = swings[i]; if (q.on && (q.t -= dt) <= 0) land(q); } }
  function land(q) {
    let f = q.foe; q.on = false; q.foe = null; f.due = Math.max(0, f.due - q.dmg);
    if (!f.alive || f.d > 2.7) f = closest(2.1);
    if (!f) return;
    strike(f, q.dmg, q.last, q.hand, q.clip, true, q.crit);
    if (q.clip !== 'spin') return;
    // 한 바퀴 도는 베기는 둘레까지 닿아요. 옆에 있던 항아리도 깨져요
    fx('ring', V(me.x, me.y + 0.75, me.z), { color: '#fff2cc', size: 2.2, secs: 0.3, flat: true });
    for (let i = 0; i < foes.length; i++) { const o = foes[i]; if (o !== f && o.alive && o.drop <= 0 && o.d < 2.2) strike(o, q.dmg * 0.55, false, q.hand, q.clip, false); }
    const list = world.props;
    if (list) for (let i = 0; i < list.length; i++) { const p = list[i]; if (!p.broken && p.kind === 'jar' && gapOf(me, p) < 1.5) breakProp(i, false); }
  }

  // 칼이 지나가는 쪽을 화면 각도로. slashR은 오른쪽 위에서 왼쪽 아래로, slashL은 그 반대로 그어요
  function slashAngle(clip) {
    let a = Math.atan2(Math.sin(me.yaw) * 0.67, Math.cos(me.yaw)); if (clip === 'slashL') a += Math.PI;
    return a + (Math.cos(a) < 0 ? 0.42 : -0.42) + rnd(-0.18, 0.18);
  }
  function strike(f, dmg, big, hand, clip, main, crit) {
    const dx = f.x - me.x, dz = f.z - me.z, d = Math.hypot(dx, dz) || 1, nx = dx / d, nz = dz / d, h = f.fig.height;
    if (f.mode !== 'come') rouse(f);
    f.hp -= dmg; combo++; comboT = 1.2; if (simPow('mandok')) f.psn = Math.min(PERK.psnMax, (f.psn || 0) + 1);
    const dead = f.hp <= 0, was = f.crack, pan = panOf(f);
    fx('chips', P.set(f.x - nx * 0.12, f.y + h * 0.84, f.z - nz * 0.12), { n: dead ? 14 : hand ? 5 : 7, color: f.chip, power: dead ? 1.5 : 0.9 });
    if (main) fx('slash', P.set(f.x - nx * 0.25, f.y + h * 0.62, f.z - nz * 0.25), { angle: slashAngle(clip), size: big ? 2.4 : hand ? 1.35 : 1.6, color: big ? '#ffe9b8' : '#fff6dd', secs: big ? 0.28 : 0.2, width: big ? 1.4 : 1 });
    fx('num', V(f.x + rnd(-0.18, 0.18), f.y + h + 0.18, f.z), (crit ? '급소 ' : '') + Math.max(1, Math.round(dmg)), { cls: crit ? 'gold' : dead ? 'big' : '' });
    snd(dead || big ? 'hitBig' : 'hit', { gain: (hand ? 0.6 : 0.72) * (main ? 1 : 0.5), rate: 1 + Math.min(combo, 8) * 0.02 + rnd(-0.03, 0.03), pan });
    if (dead) { defeat(f, nx, nz, hand); return; }
    f.crack = clamp(1 - f.hp / f.max, 0, 1); f.fig.crack(f.crack);
    if (was < 0.5 && f.crack >= 0.5) snd('crack', { gain: 0.45, rate: rnd(0.95, 1.08), pan });
    if (main && (big || crit)) { time.slow(0.3, 0.05); shake(0.014); } else if (hand && main) shake(0.007);
    f.fig.play('hit', { wind: 0.05 }); f.fig.flash('#ffe6bd', 0.09);
    shove(f, nx * FOE.push, nz * FOE.push);
    f.hurt = FOE.stun; f.hit = 0; f.busy = 0; f.cd = Math.max(f.cd, 0.02); // 치려던 것도 끊겨요
  }

  // 가면이 쪼개지고, 졸개는 달아나고, 내공과 엽전이 날아와요
  function defeat(f, nx, nz, hand) {
    const h = f.fig.height;
    f.alive = false; f.mode = 'flee'; f.t = FOE.flee; f.ran = false; f.hit = 0; f.busy = 0; f.v = 0; f.due = 0;
    if (foe === f) foe = null;
    f.fig.crack(1);
    const bits = f.fig.split();
    if (bits && bits.length) fx('shards', bits, { p: V(f.x, f.y + h * 0.84, f.z), power: 1 });
    f.fig.play('hit', { wind: 0.04 }); shove(f, nx * 0.42, nz * 0.42);
    snd('split', { gain: 0.9, rate: rnd(0.94, 1.08), pan: panOf(f) });
    time.slow(0.35, 0.08); shake(0.02); if (hand) buzz(16);
    ui('bubble', f.fig.head, line(FOE_CRY, cryBox), 1.15);
    S.masks++;
    const years = f.st.years, coin = f.st.coin * (f.rich ? RICH.coin : 1), grow = once(() => addYears(years)), pay = once(() => addCoin(coin, false));
    fx('flow', V(f.x, f.y + h * 0.7, f.z), me.fig.chest, { n: 10, color: GOLD, secs: 0.7, onEnd: grow });
    fx('coins', V(f.x, f.y + h * 0.5, f.z), me.fig.chest, { n: clamp(Math.round(coin / 2), 2, 7), onEnd: pay });
    later(1.1, grow, true); later(1.5, pay, true); // 알갱이가 어디서 끊겨도 보상은 꼭 들어와요
    const got = f.rich ? rollDrop(f.zone, 1) : rollDrop(f.zone, Math.min(0.9, DROP_P + Math.max(0, ++dry - 5) * 0.1));
    if (got) { dry = 0; later(0.55, () => showGear(got), true); }
    const page = f.rich ? addPages(pagePick(f.zone), rint(RICH.pages[0], RICH.pages[1])) : pageDrop(f.zone, Math.min(0.9, PAGE_P + Math.max(0, ++dryP - 4) * 0.08));
    if (page) { dryP = 0; later(got ? 0.95 : 0.55, () => showPage(page), true); }
    ui('refresh');
  }

  // ───────── 졸개 ─────────
  function take(kind) {
    const list = spare[kind], old = list && list.pop(), fig = old || makeFigure(FOES[kind].fig);
    if (old) fig.crack(0);
    fig.root.visible = true; ctx.scene.add(fig.root);
    return fig;
  }
  const settle = (fig) => { for (let k = 0; k < 4; k++) fig.update(0.05); }; // 휘두른 자국이 허공에 멈춰 남지 않게 마저 지워요
  // 멀쩡한 인형은 모아 두었다가 다시 쓰고, 가면이 쪼개진 인형은 버려요
  function removeFoe(i) {
    const f = foes[i], whole = f.alive; foes.splice(i, 1);
    f.alive = false; // 날아가던 베기나 떠들던 짝이 치운 인형을 찾지 않게
    if (foe === f) foe = null;
    if (goal.foe === f) goal.foe = null;
    ctx.scene.remove(f.fig.root);
    const list = spare[f.kind] || (spare[f.kind] = []);
    if (whole && list.length < 3) { settle(f.fig); list.push(f.fig); } else f.fig.dispose();
  }
  function banish(f) {
    const i = foes.indexOf(f); if (i < 0) return;
    if (f.spot) shunned.set(f.spot, clock + 20);
    if (f.d < HIDE && onScreen(f.x, f.z)) fx('smoke', P.set(f.x, f.y + 0.7, f.z), { n: 10 });
    removeFoe(i);
  }
  const standing = (spot) => { let n = 0; for (let i = 0; i < foes.length; i++) if (foes[i].spot === spot) n++; return n; };
  // 가장 먼 열린 구역에 셋 중 둘. 나머지는 주인공이 있는 앞쪽 구역에 먼저
  function spawnZone() {
    const top = zoneNow(); if (S.hunt >= 0) return Math.min(S.hunt, top); // 사냥터를 골랐으면 거기에만
    if (top === 0 || chance(2 / 3)) return top;
    const z = Math.max(0, zoneAt(me.z));
    return z < top && chance(0.7) ? z : rint(0, top - 1);
  }
  function freeSpot(zi) {
    const list = world.zones && world.zones[zi] && world.zones[zi].spots; if (!list) return null;
    const same = Math.max(0, zoneAt(me.z)) === zi; let best = null, bs = 1e9;
    for (let i = 0; i < list.length; i++) {
      const p = list[i], d = gapOf(p, me);
      if (d < FOE.from || (shunned.get(p) || 0) > clock || standing(p) || (rv && gapOf(p, rv) < 4)) continue;
      const s = rnd(7) + Math.abs(d - FOE.best) * (same ? 0.8 : 0.35) + (onScreen(p.x, p.z) ? 5 : 0); // 되도록 안 보이는 데서
      if (s < bs) { bs = s; best = p; }
    }
    return best;
  }
  function lonely(zi) {
    for (let i = 0; i < foes.length; i++) {
      const f = foes[i];
      if (f.alive && f.mode === 'idle' && f.zone === zi && f.drop <= 0 && !f.sits && f.d > FOE.from + 1 && standing(f.spot) < (zi > 0 ? 3 : 2)) return f;
    }
    return null;
  }
  function spawn() {
    const zi = spawnZone(), Z = ZONES[zi]; let x = 0, z = 0, spot = null, mate = null;
    if (chance(FOE.pair) && (mate = lonely(zi))) {
      spot = mate.spot; let ok = false;
      for (let k = 0, a = rnd(TAU); k < 8 && !ok; k++, a += TAU / 8) {
        x = mate.x + Math.sin(a) * 1.25; z = mate.z + Math.cos(a) * 1.25;
        ok = !world.blocked(x, z) && nav.clear(mate.x, mate.z, x, z, 0) && !tooClose(x, z);
      }
      if (!ok) mate = null;
    }
    if (!mate) {
      spot = freeSpot(zi); if (!spot) return false;
      x = spot.x + rnd(-0.5, 0.5); z = spot.z + rnd(-0.5, 0.5);
      if (world.blocked(x, z)) { x = spot.x; z = spot.z; }
    }
    const kind = pick(Z.foes), lv = clamp(Math.floor(S.lv) + rint(-1, 1), Z.lv[0], Z.lv[1]), look = FOES[kind].fig;
    const f = newActor(take(kind)), power = foeStats(kind, lv);
    f.rich = since > RICH.first && chance(RICH.p) && !foes.some((o) => o.rich); f.psn = 0; f.psnT = 0; if (f.rich) { power.hp *= RICH.hp; f.plate = { p: V(), title: '비급 지닌 졸개', sub: '잡으면 낱장을 여러 장 줘요', ok: true, tap: () => chase(f) }; }
    f.kind = kind; f.zone = zi; f.spot = spot; f.st = power; f.hp = f.max = power.hp; f.due = 0; f.crack = 0; f.alive = true;
    f.chip = CHIP[look.mask] || CHIP.wood; f.clips = CLIPS[look.weapon] || CLIPS.none;
    f.mode = 'idle'; f.t = 0; f.hurt = 0; f.busy = 0; f.cd = 0; f.hit = 0; f.blind = 0; f.late = 0; f.gasped = false; f.ran = false;
    f.x = x; f.z = z; f.y = world.groundY(x, z); f.yaw = rnd(-Math.PI, Math.PI); f.look = f.yaw; f.hx = x; f.hz = z; f.gx = x; f.gz = z;
    f.going = false; f.wait = rnd(0.4, 2.4); f.mate = mate; f.sits = !mate && chance(0.12); f.d = Math.hypot(x - me.x, z - me.z);
    if (mate) { mate.mate = f; f.yaw = f.look = toward(f, mate); mate.look = toward(mate, f); mate.going = false; }
    f.drop = f.d < HIDE && onScreen(x, z) ? FOE.drop : 0;
    setLoop(f, f.sits ? 'sit' : 'idle'); put(f); if (f.drop > 0) f.fig.root.position.y = f.y + 3.2;
    foes.push(f);
    return true;
  }
  function chase(f) { if (!f.alive || !active) return; setGoal('foe', f.x, f.z, 1, false); goal.foe = f; snd('tap', { gain: 0.4 }); }
  const tooClose = (x, z) => { for (let i = 0; i < foes.length; i++) if (Math.hypot(foes[i].x - x, foes[i].z - z) < 0.9) return true; return false; };

  // 알아챘어요. wait는 곁에 있던 졸개가 조금 늦게 놀라는 시간
  function startle(f, wait) {
    f.mode = 'notice'; f.t = FOE.gasp + wait; f.gasped = false; f.going = false; f.sits = false;
    if (wait > 0) return;
    hint('tap', TAP_SAY);
    if (chance(FOE.say)) ui('bubble', f.fig.head, line(FOE_SAY, sayBox), 1.3);
    for (let i = 0; i < foes.length; i++) { const o = foes[i]; if (o !== f && o.alive && o.mode === 'idle' && o.drop <= 0 && o.blind <= 0 && gapOf(o, f) < 3.8) startle(o, rnd(0.12, 0.42)); }
  }
  function rouse(f) { // 놀랄 틈도 없이 맞붙어요
    f.mode = 'come'; f.late = 0; f.going = false; f.sits = false; f.cd = rnd(0.1, 0.35);
    if (f.spot) f.spot = null; // 자리를 떠났으니 다른 졸개가 와도 돼요
  }
  function calm(f, blind) { f.mode = 'idle'; f.blind = blind; f.hx = f.x; f.hz = f.z; f.look = f.yaw; f.wait = rnd(0.6, 1.4); f.going = false; f.hit = 0; f.mate = null; }

  function foePlan(f) {
    const m = f.mate; f.wait = rnd(1.2, 3.2);
    if (m && m.alive && m.mode === 'idle' && gapOf(f, m) < 2.5) { // 둘이 마주 보고 떠들어요
      f.look = toward(f, m);
      if (chance(0.3)) f.fig.play(chance(0.5) ? 'taunt' : 'cheer', { wind: 0.2 });
      return;
    }
    if (chance(0.62)) { // 조금 걸어 봐요
      const a = rnd(TAU), r = rnd(0.7, 1.9), x = f.hx + Math.sin(a) * r, z = f.hz + Math.cos(a) * r;
      if (!world.blocked(x, z) && nav.clear(f.x, f.z, x, z, 0)) { f.going = true; f.gx = x; f.gz = z; f.wait = 4; return; }
    }
    f.look = f.yaw + rnd(-1.6, 1.6); // 두리번거려요
  }
  function idleFoe(f, dt) {
    const see = goal.kind === 'who' ? FOE.seeBusy : FOE.see;
    if (!truce && f.blind <= 0 && f.d < see && nav.clear(f.x, f.z, me.x, me.z, 0)) { startle(f, 0); return; }
    f.wait -= dt;
    if (f.going) {
      const dx = f.gx - f.x, dz = f.gz - f.z;
      if (dx * dx + dz * dz < 0.03 || f.wait <= 0) { f.going = false; f.look = f.yaw; f.wait = rnd(0.9, 2.6); }
      else { const off = turnTo(f, Math.atan2(dx, dz), 3.4, dt); speedTo(f, FOE.stroll * clamp(1.1 - off, 0, 1), 2.5, 3.5, dt); if (!glide(f, dt)) f.going = false; }
    } else {
      speedTo(f, 0, 2.5, 3.5, dt); glide(f, dt);
      if (!f.sits) { turnTo(f, f.look, 2.6, dt); if (f.wait <= 0) foePlan(f); }
    }
    setLoop(f, f.v > 0.15 ? 'walk' : f.sits ? 'sit' : 'idle');
  }
  function noticeFoe(f, dt) {
    speedTo(f, 0, 6, 10, dt); glide(f, dt); setLoop(f, 'idle');
    f.t -= dt;
    if (f.t <= FOE.gasp) { turnTo(f, toward(f, me), 12, dt); if (!f.gasped) { f.gasped = true; f.fig.play('taunt', { wind: 0.14 }); } }
    if (f.t <= 0) rouse(f);
  }

  function comeFoe(f, dt) {
    const dx = me.x - f.x, dz = me.z - f.z, d = Math.hypot(dx, dz) || 0.001, face = Math.atan2(dx, dz);
    if (truce) { f.hit = 0; turnTo(f, face, 6, dt); speedTo(f, 0, 10, 12, dt); glide(f, dt); setLoop(f, 'guard'); return; }
    f.late += dt;
    if (d > FOE.lose || (f.late > 7 && d > FOE.ring)) { calm(f, 2.5); return; }
    if (f.hit > 0 && (f.hit -= dt) <= 0) { f.hit = 0; if (d < FOE.hit) hurtHero(f); }
    if (f.hurt > 0 || f.busy > 0) { turnTo(f, face, FOE.turn, dt); speedTo(f, 0, 12, 20, dt); setLoop(f, 'guard'); return; }
    if (d > FOE.ring) { // 아직 멀어요. 곧장 달려오되 막히면 옆으로 비껴요
      const off = turnTo(f, freeDir(f, face, 0.5), FOE.turn, dt);
      speedTo(f, FOE.run * clamp(1.2 - off * 0.8, 0.15, 1), 10, 12, dt); glide(f, dt);
      gait(f, 'walk');
      return;
    }
    // 둘러서기: 지금 선 쪽을 지키면서 옆 졸개와 사이를 벌려요
    f.late = 0;
    let th = Math.atan2(-dx, -dz);
    for (let i = 0; i < foes.length; i++) {
      const o = foes[i]; if (o === f || o.mode !== 'come' || o.d > FOE.ring + 0.6) continue;
      const da = angDiff(Math.atan2(o.x - me.x, o.z - me.z), th), over = 1.05 - Math.abs(da);
      if (over > 0) th += (da === 0 ? f.side : Math.sign(da)) * over * 0.5;
    }
    const R = f === foe ? HERO.gap : FOE.wait, ex = me.x + Math.sin(th) * R - f.x, ez = me.z + Math.cos(th) * R - f.z, e = Math.hypot(ex, ez);
    turnTo(f, face, FOE.turn, dt);
    speedTo(f, e > 0.12 ? Math.min(FOE.run, e * 4.5) : 0, 12, 16, dt);
    if (e > 0.02 && f.v > 0.02) { const s = Math.min(f.v * dt, e) / e; slide(f, ex * s, ez * s); }
    gait(f, 'guard', 0.7);
    // 여럿이어도 한 명씩 차례로 쳐요
    if (f.cd <= 0 && turnT <= 0 && d < FOE.hit && (act === 'fight' || act === 'idle' || act === 'move')) {
      f.cd = FOE.every + rnd(-0.12, 0.2); turnT = FOE.turnGap; f.hit = FOE.wind; f.busy = FOE.wind + 0.24;
      f.fig.play(pick(f.clips), { wind: FOE.wind });
      const step = Math.max(0, d - 1.15); shove(f, (dx / d) * step, (dz / d) * step);
    }
  }
  function hurtHero(f) {
    if (simPow('myeong') && chance(PERK.parry)) { // 명경심법: 받아쳐서 돌려줘요
      me.fig.play('parry', { wind: 0.04 }); fx('spark', P.set((me.x + f.x) / 2, me.y + 1, (me.z + f.z) / 2), { n: 12, color: '#ffe3a8' }); snd('clang', { gain: 0.35, rate: rnd(1, 1.12) });
      strike(f, stat.atk * PERK.back * simPow('myeong') * opt('counter'), false, false, 'slashL', true); return;
    }
    const dmg = f.st.atk * rnd(0.85, 1.15) * (simPow('cheolpo') ? PERK.iron : 1);
    ctx.heroHp = Math.max(1, ctx.heroHp - dmg); // 들판에서는 지지 않아요
    fx('spark', P.set(me.x + (f.x - me.x) * 0.35, me.y + me.fig.height * 0.62, me.z + (f.z - me.z) * 0.35), { n: 5, power: 0.5 });
    fx('num', V(me.x + rnd(-0.15, 0.15), me.y + me.fig.height + 0.12, me.z), String(Math.max(1, Math.round(dmg))), { cls: 'hurt' });
    snd('block', { gain: 0.24, rate: rnd(0.95, 1.1), pan: panOf(f) });
    if (cd > 0.12 && !swinging()) me.fig.play('block', { wind: 0.04 });
  }
  function fleeFoe(f, dt) { // 움찔했다가 돌아서 후다닥
    f.t -= dt;
    if (f.t < FOE.flee - 0.2) {
      if (!f.ran) { f.ran = true; setLoop(f, 'run'); f.fig.play('flee', { wind: 0.1 }); snd('flee', { gain: 0.5, rate: rnd(0.95, 1.1), pan: panOf(f) }); }
      const off = turnTo(f, freeDir(f, toward(me, f), 0.6), 12, dt);
      speedTo(f, FOE.fleeRun * clamp(1.2 - off * 0.5, 0.2, 1), 18, 18, dt); glide(f, dt);
    }
    if (f.t > 0) return false;
    fx('smoke', P.set(f.x, f.y + 0.6, f.z), { n: 12 });
    return true;
  }

  // 서로 겹치지 않게 살짝 밀어내요
  function spread(dt) {
    const k = Math.min(1, 9 * dt);
    for (let i = 0; i < foes.length; i++) {
      const a = foes[i]; if (a.mode !== 'come') continue;
      for (let j = i + 1; j < foes.length; j++) {
        const b = foes[j]; if (b.mode !== 'come') continue;
        const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz); if (d > 0.8 || d < 1e-4) continue;
        const m = ((0.8 - d) * 0.5 * k) / d; slide(a, -dx * m, -dz * m); slide(b, dx * m, dz * m);
      }
      const dx = a.x - me.x, dz = a.z - me.z, d = Math.hypot(dx, dz);
      if (d < 0.85 && d > 1e-4) { const m = ((0.85 - d) * k) / d; slide(a, dx * m, dz * m); }
    }
  }
  function foeStep(f, dt) { // 참을 돌려주면 치워요
    const r = f.fig.root;
    if (f.alive && f.d > HIDE) { if (r.visible) r.visible = false; return false; }
    if (!r.visible) r.visible = true;
    let over = false;
    if (f.drop > 0) { // 대나무 위에서 뛰어내려요
      f.drop -= dt; const k = 1 - clamp(f.drop / FOE.drop, 0, 1); f.y = world.groundY(f.x, f.z) + 3.2 * (1 - k * k);
      if (f.drop <= 0) { f.y = world.groundY(f.x, f.z); if (f.fig.squash) f.fig.squash(1.2); fx('dust', P.set(f.x, f.y + 0.05, f.z), { n: 7, size: 0.8 }); }
    } else {
      if (f.psn > 0 && f.alive && (f.psnT -= dt) <= 0) { // 만독심법: 저절로 깎여요
        f.psnT = PERK.psnTick; const q = stat.atk * PERK.psn * f.psn * PERK.psnTick * simPow('mandok') * opt('poison'); f.hp -= q; fx('num', V(f.x + rnd(-0.2, 0.2), f.y + f.fig.height + 0.1, f.z), String(Math.max(1, Math.round(q))), { cls: 'heal' });
        f.crack = clamp(1 - f.hp / f.max, 0, 1); f.fig.crack(f.crack); if (f.hp <= 0) defeat(f, 0, 0, false);
      }
      f.hurt -= dt; f.busy -= dt; f.cd -= dt; f.blind -= dt;
      drift(f, dt);
      if (f.mode === 'idle') idleFoe(f, dt); else if (f.mode === 'notice') noticeFoe(f, dt); else if (f.mode === 'come') comeFoe(f, dt); else over = fleeFoe(f, dt);
      if (f.v > 0.2) keepOff(f);
      f.y = damp(f.y, world.groundY(f.x, f.z), 16, dt);
    }
    put(f); f.fig.speed = Math.abs(f.v); f.fig.update(dt);
    return over;
  }
  // 사냥터를 바꾸면 안 보이는 데 있던 졸개부터 새 사냥터로 옮겨 와요
  let huntWas = S.hunt;
  function watchHunt() {
    if (S.hunt === huntWas) return; huntWas = S.hunt; const z = huntZone(zoneNow());
    for (let i = foes.length - 1; i >= 0; i--) { const f = foes[i]; if (f.alive && f.mode === 'idle' && f.zone !== z && !onScreen(f.x, f.z)) removeFoe(i); }
    spawnT = 0; if (act === 'move' && goal.auto) rest(0);
  }
  function foesStep(dt, live) {
    if (live) watchHunt();
    spread(dt);
    for (let i = foes.length - 1; i >= 0; i--) if (foeStep(foes[i], dt)) removeFoe(i);
    if (!live || S.beaten < 1 || foes.length >= FOE.max || (spawnT -= dt) > 0) return;
    spawnT = spawn() && foes.length >= 5 ? rnd(1.2, 2.4) : 0.3;
  }
  function scatter() {
    for (let i = foes.length - 1; i >= 0; i--) removeFoe(i);
    spawnT = 0.3;
    if (S.beaten > 0) for (let i = 0; i < 4; i++) spawn(); // 나머지는 걸어가는 동안 하나씩
  }

  // ───────── 고수와 떠돌이 ─────────
  function stand(who, m, x, z) {
    const o = newActor(makeFigure(m.fig));
    o.who = who; o.lv = m.lv; o.d = 99; o.said = false; o.t = rnd(3, 5); o.life = 0; o.x = x; o.z = z; o.y = world.groundY(x, z);
    o.plate = { p: V(), title: masterTitle(m), sub: `내공 ${fmtYears(m.lv)}`, ok: false, tap: () => challenge(who) };
    ctx.scene.add(o.fig.root); setLoop(o, 'idle'); put(o);
    return o;
  }
  function unstand(o) { ctx.scene.remove(o.fig.root); o.fig.dispose(); }
  function dropMaster(i) { if (masters[i]) { unstand(masters[i]); masters[i] = null; } }
  function dropRival() { if (rv) { unstand(rv); rv = null; } }
  // 아직 안 이긴 고수만 제자리에 세워요
  function syncMasters() {
    for (let i = 0; i < MASTERS.length; i++) {
      const p = world.masters[i], need = p && i >= S.beaten && !gone[i];
      if (need && !masters[i]) masters[i] = stand(i, MASTERS[i], p.x, p.z);
      else if (!need && masters[i]) dropMaster(i);
    }
  }
  const oppOf = (who) => (typeof who === 'number' ? masters[who] || null : rv && rv.who === who ? rv : null);

  function standerStep(o, dt) {
    const r = o.fig.root, d = (o.d = gapOf(o, me)), near = d < HIDE;
    if (r.visible !== near) r.visible = near;
    if (!near) return;
    if (!(act === 'meet' && goal.who === o.who)) { // 마주 서는 동안은 meet가 돌려요
      turnTo(o, d < (rv === o ? 14 : 7) ? toward(o, me) : 0, 3, dt); setLoop(o, 'idle');
      if (o.who === 0 && S.beaten === 0 && !truce) {
        if (!o.said && d < TOLL.shout) { o.said = true; o.t = rnd(5, 8); ui('bubble', o.fig.head, TOLL_SAY, 1.8); o.fig.play('taunt', { wind: 0.2 }); }
        else if (o.said && d < 7 && (o.t -= dt) <= 0) { o.t = rnd(5, 8); o.fig.play('taunt', { wind: 0.2 }); } // 기다리다 지쳐서 또 으름장
      }
    }
    put(o); o.fig.speed = 0; o.fig.update(dt);
  }
  function standersStep(dt, live) {
    for (let i = 0; i < masters.length; i++) if (masters[i]) standerStep(masters[i], dt);
    if (rv) {
      standerStep(rv, dt);
      if (!live) return;
      if (!rv.said && rv.d < RIVAL.talk && act !== 'fight' && act !== 'meet') { rv.said = true; ui('bubble', rv.fig.head, line(RIVAL_SAY, rivalBox), 2); rv.fig.play('bow', { wind: 0.25 }); }
      if ((rv.life += dt) > RIVAL.stay && goal.who !== rv.who) { fx('smoke', P.set(rv.x, rv.y + 0.8, rv.z), { n: 14 }); dropRival(); rvT = rnd(RIVAL.every[0], RIVAL.every[1]); }
    } else if (live && S.beaten > 0 && (rvT -= dt) <= 0 && act !== 'fight' && act !== 'meet') { if (!showRival()) rvT = 2; }
  }
  // 떠돌이가 설 만한 곳: 남쪽이 트여 있고, 고수와 졸개에게서 떨어진 자리
  function roomy(x, z) {
    if (world.blocked(x, z) || world.blocked(x, z + 1.2) || world.blocked(x, z + 2.4) || world.blocked(x, z + MEET.gap)) return false;
    for (let i = 0; i < world.masters.length; i++) if (Math.hypot(world.masters[i].x - x, world.masters[i].z - z) < RIVAL.away) return false;
    for (let i = 0; i < foes.length; i++) if (Math.hypot(foes[i].x - x, foes[i].z - z) < 2.5) return false;
    return true;
  }
  function showRival() {
    let bx = 0, bz = 0, bs = 1e9;
    for (let z = 0; z <= zoneNow() && world.zones; z++) {
      const list = world.zones[z] && world.zones[z].spots; if (!list) continue;
      for (let i = 0; i < list.length; i++) {
        const p = list[i], d = gapOf(p, me), s = rnd(); if (d < RIVAL.near || d > RIVAL.far || s > bs || !roomy(p.x, p.z)) continue;
        bs = s; bx = p.x; bz = p.z;
      }
    }
    for (let k = 0; k < 16 && bs > 1; k++) { // 마땅한 빈 터가 없으면 둘레에서 아무 데나
      const a = rnd(TAU), r = rnd(RIVAL.near + 0.5, RIVAL.far), x = me.x + Math.sin(a) * r, z = me.z + Math.cos(a) * r;
      if (roomy(x, z)) { bs = 0; bx = x; bz = z; }
    }
    if (bs > 1) return false;
    nav.find(me.x, me.z, bx, bz, trial); if (!trial.ok || trial.len > 24) return false;
    const who = nextRival();
    rv = stand(who, who, bx, bz); rv.yaw = toward(rv, me); put(rv);
    fx('smoke', P.set(bx, rv.y + 0.8, bz), { n: 16 });
    ui('toast', '떠돌이 고수가 나타났어요'); snd('cue', { gain: 0.7 });
    return true;
  }
  function showPlates() {
    plates.length = 0;
    for (let i = 0; i <= masters.length; i++) {
      const o = i < masters.length ? masters[i] : rv; if (!o || o.d > HIDE) continue;
      o.plate.p.set(o.x, o.y + o.fig.height + 0.45, o.z); o.plate.ok = S.lv >= o.lv - 1e-6; plates.push(o.plate);
    }
    for (let i = 0; i < foes.length; i++) { const f = foes[i]; if (!f.rich || !f.alive || f.d > HIDE) continue; f.plate.p.set(f.x, f.y + f.fig.height + 0.4, f.z); plates.push(f.plate); }
    ui('plates', plates);
  }

  // ───────── 주인공 한 프레임 ─────────
  // 서 있는 사람과 항아리는 뚫고 지나가지 않고 옆으로 흘러 지나가요
  function shoo(a, x, z, r) {
    const dx = a.x - x, dz = a.z - z, d2 = dx * dx + dz * dz; if (d2 >= r * r || d2 < 1e-6) return;
    const d = Math.sqrt(d2), m = r - d; let tx = -dz / d, tz = dx / d;
    if (tx * Math.sin(a.yaw) + tz * Math.cos(a.yaw) < 0) { tx = -tx; tz = -tz; }
    slide(a, (dx / d + tx * 0.8) * m, (dz / d + tz * 0.8) * m);
  }
  function keepOff(a) {
    for (let i = 0; i < masters.length; i++) if (masters[i]) shoo(a, masters[i].x, masters[i].z, 0.95);
    if (rv) shoo(a, rv.x, rv.z, 0.95);
    const list = world.props; if (!list) return;
    for (let i = 0; i < list.length; i++) { const p = list[i]; if (!p.broken) shoo(a, p.x, p.z, 0.55); }
  }
  function footsteps(dt) {
    const v = Math.abs(me.v), n = me.fig.steps; let down = false;
    if (n !== undefined) { down = n !== steps; steps = n; } // 인형이 발 닿은 수를 세어 줘서 그림과 소리가 맞아요
    else if ((walked += v * dt) >= HERO.step) { walked = 0; down = true; }
    if (!down || v < 0.5) return;
    foot = -foot;
    snd(stepName(me.x, me.z), { gain: running ? 0.2 : 0.15, rate: rnd(0.93, 1.08), pan: foot * 0.08 });
    if (running) fx('dust', P.set(me.x, me.y + 0.04, me.z), { n: 2, size: 0.45 });
  }
  function heal(dt) {
    if (!(ctx.heroHp >= 0)) ctx.heroHp = stat.hp;
    if (act !== 'fight' && act !== 'sit' && ctx.heroHp < stat.hp) ctx.heroHp += stat.hp * HERO.regen * (simPow('tonap') ? PERK.regen : 1) * opt('heal') * dt;
    if (ctx.heroHp > stat.hp) ctx.heroHp = stat.hp; // 장비를 바꿔 최대치가 줄어도 넘지 않게
  }
  function heroStep(dt) {
    cd -= dt; turnT -= dt; if (combo && (comboT -= dt) <= 0) combo = 0;
    drift(me, dt);
    runSwings(dt);
    if (act === 'idle' || act === 'move' || act === 'beat') { const f = closest(HERO.from); if (f) startFight(f); }
    if (act === 'move') move(dt); else if (act === 'fight') fight(dt); else if (act === 'beat') beat(dt); else if (act === 'sit') sit(dt);
    else if (act === 'smash') smash(dt); else if (act === 'meet') meet(dt); else idle(dt);
    if (!active) return; // 방금 대결로 넘어갔어요
    if (act !== 'meet') keepOff(me);
    heal(dt); footsteps(dt);
    me.y = damp(me.y, world.groundY(me.x, me.z), 16, dt);
    put(me); me.fig.speed = Math.abs(me.v);
  }

  function trackZone() {
    const z = zoneAt(me.z); if (z === here) return;
    if (here === null) { here = z; return; } // 막 나왔을 때는 띄우지 않아요
    if (Math.abs(me.z - EDGE[Math.max(z, here)]) < 1) return; // 경계에 서 있을 때 깜박이지 않게 1 m는 넘어와야 해요
    here = z;
    if (clock - shown[z + 1] < ZONE_AGAIN) return;
    shown[z + 1] = clock; ui('zone', z < 0 ? YARD : ZONES[z].name);
  }
  function jarHint(dt) {
    if (S.seen.jar || act !== 'move' || since < 2 || (hintT -= dt) > 0) return;
    hintT = 0.3; const list = world.props; if (!list) return;
    for (let i = 0; i < list.length; i++) { const p = list[i]; if (p.kind === 'jar' && !p.broken && gapOf(p, me) < 2.6) { hint('jar', JAR_SAY); return; } }
  }

  // ───────── 손으로 시키기 ─────────
  // 고수 앞에 설 자리. 되도록 남쪽, 막혔으면 옆으로 돌아가며 찾아요
  const ROUND = [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, Math.PI];
  function challenge(who) {
    if (!active || !me || ctx.mode !== 'field' || act === 'meet') return;
    const o = oppOf(who); if (!o) return;
    let x = o.x, z = o.z + MEET.gap;
    for (let k = 0; k < ROUND.length; k++) {
      const ax = o.x + Math.sin(ROUND[k]) * MEET.gap, az = o.z + Math.cos(ROUND[k]) * MEET.gap;
      if (!world.blocked(ax, az) && nav.clear(o.x, o.z, ax, az, 0)) { x = ax; z = az; break; }
    }
    setGoal('who', x, z, 0.12, false); goal.who = who;
  }
  const pxTo = (x, y, wx, wy, wz) => { P.set(wx, wy, wz); toScreen(P, ctx.cam, scr); return scr.behind ? 1e9 : Math.hypot(scr.x - x, scr.y - y); };

  function tap(x, y) {
    if (!active || !me || !world || ctx.mode !== 'field') return;
    const now = performance.now() / 1000, quick = now - tapAt < HAND.mash; tapAt = now;
    if (act === 'fight' && foe) { mash = true; assist(); return; }
    if (mash && quick) return; // 싸움이 끝났는데 아직 톡톡 누르는 중이면 길 안내로 보지 않아요
    mash = false;
    if (act === 'meet') return;
    // 고수와 떠돌이가 먼저
    let best = null, bd = TAP_PX;
    for (let i = 0; i <= masters.length; i++) {
      const o = i < masters.length ? masters[i] : rv; if (!o || !o.fig.root.visible) continue;
      const d = pxTo(x, y, o.x, o.y + o.fig.height * 0.55, o.z); if (d < bd) { bd = d; best = o; }
    }
    if (best) { mark(best.x, best.y, best.z, 1.5); challenge(best.who); return; }
    // 그다음 졸개와 항아리, 상자
    let prop = -1; bd = TAP_PX;
    for (let i = 0; i < foes.length; i++) {
      const f = foes[i]; if (!f.alive || !f.fig.root.visible) continue;
      const d = pxTo(x, y, f.x, f.y + f.fig.height * 0.55, f.z); if (d < bd) { bd = d; best = f; }
    }
    const list = world.props;
    if (list) for (let i = 0; i < list.length; i++) {
      const p = list[i]; if (p.broken) continue;
      const d = pxTo(x, y, p.x, (p.y || 0) + 0.3, p.z); if (d < bd) { bd = d; prop = i; best = null; }
    }
    if (best) { setGoal('foe', best.x, best.z, 1, false); goal.foe = best; mark(best.x, best.y, best.z, 1.2); return; }
    if (prop >= 0) { const p = list[prop]; setGoal('prop', p.x, p.z, 0.95, false); goal.prop = prop; mark(p.x, p.y || 0, p.z, 1.1); return; }
    // 아무것도 아니면 땅
    ndc.set((x / view.w) * 2 - 1, 1 - (y / view.h) * 2); ray.setFromCamera(ndc, ctx.cam);
    if (!ray.ray.intersectPlane(floor, P)) return;
    const gx = clamp(P.x, world.size.x0 + 0.5, world.size.x1 - 0.5), gz = clamp(P.z, world.size.z0 + 0.5, world.size.z1 - 0.5);
    mark(gx, world.groundY(gx, gz), gz, 0.85);
    setGoal('spot', gx, gz, 0.15, false);
  }
  function mark(x, y, z, size) { fx('ring', V(x, y + 0.05, z), { color: '#fff2cc', size, secs: 0.45, flat: true }); snd('tap', { gain: 0.7 }); }

  // ───────── 들판 드나들기 ─────────
  function calmHero(wait) {
    stopAura(); act = 'idle'; hold = wait; foe = null; queued = false; mash = false; combo = 0; cd = 0; flurry = 0; running = false; sent = false;
    for (let i = 0; i < swings.length; i++) { swings[i].on = false; swings[i].foe = null; }
    clearGoal(); here = null; me.v = 0; me.ix = 0; me.iz = 0; me.loop = ''; me.fig.speed = 0;
  }
  function enter() {
    if (!ready() || !grab()) return;
    flushTimers(); active = true; since = 0; duelWho = null; gone.fill(false); shunned.clear();
    openGates(); nav.wipe();
    stat = heroStats(); if (!(ctx.heroHp > 0)) ctx.heroHp = stat.hp;
    calmHero(0.5); syncMasters(); dropRival(); rvT = RIVAL.first; scatter();
  }
  function leave() {
    if (!active) return;
    active = false; aiming = false;
    flushTimers(); // 날아오던 보상은 바로 챙겨요
    calmHero(0);
    for (let i = foes.length - 1; i >= 0; i--) { if (foes[i].alive) { settle(foes[i].fig); foes[i].fig.root.visible = false; } else removeFoe(i); }
    if (rv && rv.who !== duelWho) rv.fig.root.visible = false;
    plates.length = 0; ui('plates', plates);
  }
  function back(who, won) {
    if (!ready() || !grab()) return;
    flushTimers(); active = true; since = 0; duelWho = null;
    if (typeof who === 'number') { if (won) gone[who] = true; dropMaster(who); } // 졌으면 새 인형으로 다시 세워요. 넘어진 자세와 금 간 가면이 남지 않게
    else dropRival();
    stat = heroStats(); if (!(ctx.heroHp > 0)) ctx.heroHp = stat.hp;
    calmHero(won ? 0.9 : 0.6); syncMasters(); scatter();
    if (rv) { rv.fig.root.visible = true; rv.said = false; }
    rvT = Math.max(RIVAL.first, rnd(RIVAL.every[0], RIVAL.every[1]) - 10);
    later(2.5, openGates); // 본체가 문을 여는 걸 잊었을 때를 위한 것. 이미 열렸으면 아무 일도 없어요
  }
  function figOf(who) {
    if (!ready()) return null;
    let o = oppOf(who);
    if (!o && typeof who === 'number') { const p = world.masters[who]; if (MASTERS[who] && p) o = masters[who] = stand(who, MASTERS[who], p.x, p.z); }
    else if (!o && who && who.fig && grab()) { dropRival(); o = rv = stand(who, who, me.x, me.z - MEET.gap); }
    if (!o) return null;
    duelWho = who; o.fig.root.visible = true;
    return o.fig;
  }

  // ───────── 매 프레임 ─────────
  function step(dt) {
    if (!active || !world || ctx.mode === 'duel' || !(dt >= 0) || !grab()) return;
    dt = Math.min(dt, 0.1); clock += dt;
    const live = ctx.mode === 'field' || ctx.mode === 'end'; // 제목 화면에서는 서성이기만 해요
    if (live) since += dt;
    watchGates(dt); runTimers(dt);
    if (!active) return;
    if ((statT -= dt) <= 0) { statT = 0.25; stat = heroStats(); syncMasters(); }
    for (let i = 0; i < foes.length; i++) foes[i].d = gapOf(foes[i], me);
    truce = !live || act === 'meet' || act === 'sit';
    if (live) heroStep(dt);
    if (!active) return;
    if (heroTick && ++heroQuiet > 3) heroTick(dt);
    foesStep(dt, live); standersStep(dt, live);
    if (!live) { if (plates.length) { plates.length = 0; ui('plates', plates); } return; }
    trackZone(); jarHint(dt); showPlates();
    if ((uiT -= dt) <= 0) { uiT = 0.5; ui('refresh'); } // 차오르는 체력을 보여 줘요
  }
  function update(dt) { try { step(dt); } catch (e) { if (faults++ < 5) report(e, 'field'); } }

  return {
    get rival() { return rv ? rv.who : null; },
    get target() { return active && aiming ? aim : null; },
    challenge, figOf, enter, leave, back, tap, update,
    help() { if (active && act === 'fight' && foe) { mash = true; assist(); } }, // 스페이스: 손으로 거들기
    nudge(dx, dz) { // 화살표: 그쪽으로 조금씩
      if (!active || !me || !world || ctx.mode !== 'field' || act === 'fight' || act === 'meet') return;
      const n = Math.hypot(dx, dz) || 1; setGoal('spot', clamp(me.x + (dx / n) * 2.6, world.size.x0 + 0.5, world.size.x1 - 0.5), clamp(me.z + (dz / n) * 2.6, world.size.z0 + 0.5, world.size.z1 - 0.5), 0.15, false);
    },
  };
}
