// 무명검객 들판: 고른 스테이지에서 졸개를 잡고, 그 끝에 선 보스와 그 자리에서 싸워요. 자동이면 알아서 걷고, 스킬도 알아서 써요.
// 손으로는 땅을 눌러 걷고(싸우는 중에도 피할 수 있어요), 적을 눌러 치고, 단추나 글쇠로 스킬을 써요. 포탈과 항아리와 상자, 바닥에 떨어진 장비도 여기서 해요.
import {
  THREE, S, V, view, time, toScreen, canvasTex, TAU, JOB_LV, clamp, damp, rnd, rint, pick, chance, angDiff, fmtNum, level, capped, buzz, report, EDGE, land, zoneAt, arena, PALS,
} from './core.js';
import {
  FOES, FOE_SAY, FOE_CRY, ZONES, STAGES, GRADE, inkOf, crownG, LEGEND, legendOn, legK, uniqOf, stageNow, foeLv, lvShow, rivalOf, TALLY, EL as ELM, DEF, masterTitle, heroStats, foeStats, expGap, gainExp, gainCoin, rollDrop, giveGear, giveGilt, power, hunted, starGain, starSum, starK, STAR_N, STAR_GET, mateStar,
} from './data.js';
import { bossOf, deepAt, autoNeed, firstWin } from './data.js';
import { DEPTH } from './depth.js';
import { skillOf, powOf, numOf, endPow, styleOf, line, tint } from './mu.js';
import { makeFigure } from './figure.js';
import { makeActsA } from './acts_a.js';
import { makeActsB } from './acts_b.js';
import { makeActsC } from './acts_c.js';
import { UNIQ } from './uniq.js';
import { makeUniq } from './uniq_run.js';
import { makeGilt } from './gear_run.js';
import { RIVALS } from './rival.js';
import { makeMate } from './mate.js';
import { makeHunt } from './hunt_run.js';
import { makeThief } from './thief_run.js';
import { makeBrawl } from './boss_run.js';
import { BRAWL, ZIP } from './boss_kit.js';
import { WORD } from './names.js';
import { BREW, brewStep, autoBoss, qiV, XIN, gainXin } from './grow.js';
import { WAYS, WAY_LIST, WAY_KIN, wayMap } from './ways.js';
import { CHAIN, FLING, HERD, LURE, LINK_LOOK, LINK_NOTE, GILT, makeCombo } from './combo.js'; // 연계, 날아가는 적, 몰이
import { BURN, burnOn } from './relic.js';
import { makeRelic } from './relic_run.js';
import { makeSoul, askTag } from './soul_run.js';
import { makeCraft } from './craft.js'; // 캐릭터마다 쌓고 터뜨리는 것
import { PROPS } from './prop.js';
import { makeProps } from './prop_run.js';
import { EVENT, leave as hushAll } from './voice.js'; // 알림과 큰일의 차례
import { firstGround, makeFirst } from './first.js'; // 처음 10분
import { rising } from './climb.js';

// ═════════ 숫자 모음. 느낌을 바꾸고 싶으면 여기만 고치면 돼요 ═════════
const HERO = {
  walk: 3.6,        // 다니는 빠르기(m/s). 성큼성큼 가볍게 뛰는 걸음이에요
  run: 5.4,         // 먼 길을 가거나 손으로 보낼 때 서두르는 빠르기
  runFrom: 5,       // 남은 길이 이보다 길면 서둘러요(m)
  runTo: 2.5,       // 이만큼 남으면 다시 늦춰요(m)
  acc: 12,          // 출발할 때 빨라지는 정도
  dec: 14,          // 멈출 때 느려지는 정도
  turn: 10,         // 걸으면서 몸을 돌리는 빠르기(1초에 몇 라디안)
  turnFight: 14,    // 싸울 때 몸을 돌리는 빠르기
  wind: 0.14,       // 칼이 닿기까지(초)
  windLast: 0.2,    // 마지막 한 방은 조금 더 크게 휘둘러요
  windSpin: 0.32,   // 한 바퀴 돌며 베는 마지막 한 방. 더 짧으면 도는 게 눈에 안 보여요
  beat: 0.15,       // 이긴 뒤 숨 고르는 시간(초)
  regen: 0.05,      // 싸우지 않을 때 1초에 차는 체력(전체에 곱해요)
  calm: 0.008,      // 싸우는 동안 1초에 차는 체력
  sitAt: 0.35,      // 체력이 이 아래면 싸움 뒤에 앉아서 쉬어요
  sitSecs: 2,       // 앉아서 다 채우는 시간(초)
  step: 1.02,       // 한 걸음(m). 인형이 발 닿는 때를 알려 주지 않을 때만 써요
};
// 기본 공격. from: 치기 시작하는 거리, gap: 마주 서는 거리(m), every: 간격(초), dmg: 공격력에 곱하는 값
const STYLE = {
  sword: { from: 2.3, gap: 1.25, every: 0.55, dmg: 0.72 },
  poison: { from: 2.2, gap: 1.25, every: 0.58, dmg: 0.62 },
  dart: { from: 5.8, gap: 4.2, every: 0.46, dmg: 0.6 },
  ...wayMap('style'),
};
const kinOf = (k) => { const a = skillOf(k).act; return WAY_KIN[a] || a; }; // 내공 상점 캐릭터의 기술을 자동 사냥이 무엇처럼 다룰지
const JOB_HIT = { wide: [2.2, 2.3, 3, 3.3, 3.6, 4], mist: [1.7, 2.1, 2.7, 3, 3.3, 3.6], darts: [3, 4, 4, 5, 6, 7], dartK: [0.75, 0.7, 0.7, 0.65, 0.7, 0.65], again: 0.3, more: 0.6 }; // 기본 공격도 여럿을 쳐요. 전직하면 더 넓어져요: 검은 앞을 베고, 독은 둘레로 번지고, 암기는 여러 개씩 던져요. 적이 모자라면 남은 것은 같은 적에게 again만큼 약하게
const CRIT = { odds: 0.05, k: 1.6 };
const TOX = { k: 0.06, max: [10, 15, 20, 26, 32, 40], secs: 6, tick: 0.5 }; // 중독 하나가 1초에 깎는 피해(공격력에 곱해요), 쌓이는 끝, 이어지는 시간(초)
const FOE = { // 한꺼번에 나오는 수, 무리의 크기, 알아채는 거리, 치는 간격은 스테이지의 종류(data.js의 KIND)를 따라요
  from: 6,          // 주인공에게서 이만큼은 떨어져서 나타나요(m)
  best: 8,          // 이쯤 떨어진 자리를 좋아해요. 줄이면 싸움이 더 잦아져요
  gasp: 0.3,        // 깜짝 놀라는 시간(초)
  rush: 0.08,       // 소굴에서는 놀라지도 않고 달려와요
  say: 1 / 4,       // 소리칠 확률
  stroll: 0.85,     // 어슬렁거리는 빠르기
  run: 3.5,         // 달려오는 빠르기
  turn: 9,
  ring: 2.7,        // 이 안에 들면 주인공을 둘러서요(m)
  wait: 2.05,       // 차례를 기다리며 서는 거리(m)
  front: 8,         // 맨 앞줄에 서는 수. 넘치면 한 줄 뒤에서 기다려요
  back: 3.15,       // 뒷줄이 서는 거리(m)
  hit: 2.3,         // 이 안이면 칠 수 있어요. 한 걸음 들어오면서 쳐요
  every: 1.4,       // 한 졸개가 치는 간격(초)
  wind: 0.26,       // 졸개 무기가 닿기까지(초)
  push: 0.25,       // 맞으면 밀리는 거리(m)
  stun: 0.2,        // 맞고 움찔하는 시간(초)
  flee: 0.95,       // 날아가 구르다 사라지기까지(초)
  fly: [3, 5.2],    // 날아가는 빠르기(m/s)
  up: [3.4, 5],     // 튀어 오르는 빠르기(m/s)
  fall: 15,         // 떨어지는 정도
  chase: 7,         // 알아챈 거리보다 이만큼 더 멀어지면 그만 쫓아요(m)
  drop: 0.42,       // 눈에 보이는 곳에 나타날 때 대나무 위에서 뛰어내리는 시간(초)
};
const FLOW = { secs: 4, at: [20, 50, 100], k: 0.1, ink: ['#ffe08a', '#ffb04a', '#ff6a3a'] }; // 연속 처치 '기세': 끊기기까지(초), 단계가 오르는 수, 단계마다 느는 피해, 빛깔
const RICH = { p: 0.022, hp: 6, first: 10, coin: 10, exp: 6, min: 2 }; // 우두머리. 오래 사냥하다 보면 드물게 섞여 나오고, 희귀(2) 이상 장비를 꼭 줘요
// 우두머리와 정예의 재주. 이름 앞말과 몸에 두른 빛으로 알아보고, 바닥의 붉은 자리가 다 차면 맞아요
// n 이름 앞말, c 빛깔, give 쓰러뜨리면 나오는 장비에 꼭 붙는 효과, wind 예고(초), dmg 공격력에 곱하는 값, from 거는 거리(m), every 간격(초)
const TRAIT = {
  fire: { n: '불타는', c: '#ff7a3a', give: 'fire', wind: 1, dmg: 1.6, from: 4.2, every: [4, 5.5] },         // 네 갈래로 뻗는 불길
  ice: { n: '서리 두른', c: '#8fe0ff', give: 'ice', wind: 1.15, dmg: 1.8, from: 3, every: [4.5, 6] },        // 제 둘레를 넓게 얼려요
  bolt: { n: '벼락 두른', c: '#ffe45a', give: 'bolt', wind: 0.9, dmg: 1.1, from: 7, every: [5, 6.5] },       // 벼락 셋이 차례로 따라와요
  venom: { n: '독 품은', c: '#b6f06a', give: 'venom', wind: 0.95, dmg: 1, from: 6.5, every: [5.5, 7], stay: 3.6 }, // 떨어진 자리에 독이 고여요
  rush: { n: '날뛰는', c: '#ff5a5a', give: 'haste', wind: 0.95, dmg: 1.8, from: 6.5, every: [4, 5.5] },      // 길게 들이받아요
  shade: { n: '신출귀몰한', c: '#b89cff', give: 'dodge', wind: 0.8, dmg: 1.7, from: 7, every: [4.5, 6] },    // 등 뒤로 돌아 내려쳐요
  blast: { n: '화약 두른', c: '#ffb04a', give: 'critK', wind: 1, dmg: 1.9, from: 3.2, every: [4, 6], r: 1.65, boom: 2.4 }, // 내려치고, 쓰러지면 그 자리가 터져요
};
for (const id in TRAIT) TRAIT[id].id = id;
const TRAITS = Object.keys(TRAIT);
const BOSS = {
  meet: 3, wait: 0.7,            // 마주 서는 거리(m), 말을 건넨 뒤 싸움이 시작되기까지(초). 말하는 동안 이미 싸워요
  run: 3.3, near: 1.5, from: 3.4, // 다가오는 빠르기, 멈추는 거리, 큰 공격을 시작하는 거리(m)
  every: 1.25, arm: 2.3, jab: 0.4, wind: 0.28, // 보통 공격: 간격(초), 닿는 거리(m), 공격력에 곱하는 값, 닿기까지(초). 큰 공격 사이에도 쉬지 않고 쳐요
  rest: [1.5, 2.4], fast: 0.7,   // 큰 공격 사이의 시간(초). 체력이 절반 아래면 fast를 곱해요
  big: 1.18,                     // 몸집. 졸개보다 한눈에 커요
  dodge: 0.78,                   // 자동일 때 큰 공격을 피하는 몫. 나머지는 맞으면서 쳐요
  leash: 17,                     // 제자리에서 이만큼 멀어지면 싸움이 풀려요(m)
  lost: 3.5,                     // 이만큼 못 닿으면 경공으로 따라붙어요(초)
  again: 60,                     // 이긴 뒤 다시 나오기까지(초)
  slam: 1.55, spin: 2.6, dash: 4.4, wide: 0.75, reach: 2.6, // 내려치기와 돌며 베기의 반지름, 찌르기의 길이와 반폭, 베기가 닿는 거리(m)
  stun: 0.5,                     // 기절은 절반만 먹혀요
};
const RIVAL = { top: 3, first: [45, 75], every: [120, 190], r: 5.5, key: -9 }; // 난입 고수: 보스를 몇 이긴 뒤부터 나오는지, 처음과 그다음 나오기까지(사냥한 초), 내려서는 거리(m)
const PADS = { yard: [2.5, 2.2], r: 1.1 }; // 객잔 마당의 포탈 자리와 포탈의 반지름. 땅마다의 포탈은 world.land.pad예요
const LOOT = { wait: 1.2, fly: 0.35 };   // 떨어진 장비가 바닥에 머무는 시간과 날아오는 시간(초)
const REPATH = 0.4;                      // 길을 다시 찾는 간격(초)
const STUCK = 4;                         // 이만큼 제자리면 다른 목표를 골라요(초)
const HOLD = 1.5, HOLD_PROP = 1.5;       // 손으로 보낸 뒤 다시 알아서 다니기까지(초)
const HIDE = 28;                         // 이보다 먼 인형은 그리지 않아요(m)
const TAP_PX = 46;                       // 손가락에서 이만큼 안이면 그걸 누른 거예요
const ZONE_AGAIN = 20;                   // 같은 지역 이름을 다시 띄우기까지(초)
const YARD = '객잔 마당';
const GOLD = '#ffe08a', TOXIC = '#9ad05f';
const CHIP = { wood: '#a8814f', pale: '#e2d8c0', red: '#b4473a', ox: '#7a5236', ghost: '#d5d0c6', fox: '#d98a4a', tiger: '#d9a64a', ice: '#bfe6ff', blood: '#c2303a', demon: '#5a4560', sand: '#d9bd8a', gold: '#f2c34c', clay: '#b77a55', sea: '#2f86b8', skull: '#f3eee0', jade: '#6fd8ae' }; // 가면 부스러기 색
const CLIPS = { club: ['overhead', 'slashR'], sickle: ['slashR', 'slashL'], sickles: ['slashR', 'slashL'], spear: ['thrust'], dao: ['slashL', 'overhead'], maul: ['overhead'], sword: ['slashR', 'thrust'], glaive: ['slashR', 'slashL', 'overhead'], twin: ['slashR', 'slashL'], none: ['slashR'] };
const EL = { ice: '#9fe0ff', blood: '#ff5a5a', fire: '#ff9a4a', venom: '#b6f06a', dark: '#b89cff', bolt: '#ffe45a' }; // 보스의 속성마다 큰 공격의 빛깔

// ───────── 작은 도우미 ─────────
const EMPTY = {};
const once = (fn) => { let done = false; return () => { if (!done) { done = true; fn(); } }; };
const newBox = () => ({ last: -1 });
const talk = (list, box) => { let i = rint(0, list.length - 1); if (i === box.last) i = (i + 1) % list.length; box.last = i; return list[i]; }; // 같은 말을 이어서 하지 않아요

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

  // 던지거나 찌르는 것이 닿는지. 나무, 기둥, 낮은 담은 넘어가고 두꺼운 벽만 가려요. 두 사람의 발밑은 보지 않아요
  function sight(ax, az, bx, bz) {
    const dx = bx - ax, dz = bz - az, d = Math.hypot(dx, dz); if (d < 2.4) return true;
    const n = Math.ceil(d / 0.3); let wall = 0;
    for (let k = 3; k < n - 1; k++) {
      const x = ax + (dx * k) / n, z = az + (dz * k) / n;
      if (at(x, z) || !world.blocked(x, z)) wall = 0; else if (++wall > 6) return false;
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
  return { wipe, clear, sight, find };
}

// ───────── 포탈: 여덟 괘를 두른 둥근 진과 빛기둥 ─────────
const BITS = [7, 3, 5, 1, 0, 4, 2, 6]; // 괘마다 이어진 줄(1)과 끊어진 줄(0)
const padTex = () => canvasTex(256, 256, (g) => {
  g.translate(128, 128);
  const r = g.createRadialGradient(0, 0, 10, 0, 0, 122); r.addColorStop(0, 'rgba(255,255,255,.5)'); r.addColorStop(0.6, 'rgba(255,255,255,.14)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.beginPath(); g.arc(0, 0, 122, 0, TAU); g.fill(); g.strokeStyle = '#fff'; g.fillStyle = '#fff';
  for (const [rad, w] of [[118, 5], [78, 3], [34, 3]]) { g.lineWidth = w; g.beginPath(); g.arc(0, 0, rad, 0, TAU); g.stroke(); }
  for (let i = 0; i < 8; i++) { g.save(); g.rotate((i * TAU) / 8); for (let k = 0; k < 3; k++) { const y = -108 + k * 10; if ((BITS[i] >> k) & 1) g.fillRect(-19, y, 38, 5.5); else { g.fillRect(-19, y, 16, 5.5); g.fillRect(3, y, 16, 5.5); } } g.restore(); }
  g.lineWidth = 3; g.beginPath(); g.arc(0, -17, 17, -Math.PI / 2, Math.PI / 2); g.arc(0, 17, 17, -Math.PI / 2, Math.PI / 2, true); g.stroke();
  for (const y of [-17, 17]) { g.beginPath(); g.arc(0, y, 4.5, 0, TAU); g.fill(); }
});
const beamTex = () => canvasTex(4, 64, (g) => { const r = g.createLinearGradient(0, 0, 0, 64); r.addColorStop(0, '#000'); r.addColorStop(0.55, '#3a3a3a'); r.addColorStop(1, '#fff'); g.fillStyle = r; g.fillRect(0, 0, 4, 64); });
const glowMat = (map, color, opacity) => new THREE.MeshBasicMaterial({ map, color, opacity, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, toneMapped: false, fog: false });
function makeGlow(scene) { // 포탈 둘, 빛기둥 하나(레벨 업과 전직), 떨어진 장비 열넷
  const tex = padTex(), beam = beamTex(), disc = new THREE.PlaneGeometry(2.7, 2.7), tube = new THREE.CylinderGeometry(1, 1.08, 1, 28, 1, true); tube.translate(0, 0.5, 0);
  const pads = [0, 1].map(() => {
    const g = new THREE.Group(), ring = new THREE.Mesh(disc, glowMat(tex, '#8fdcff', 0.95)), light = new THREE.Mesh(tube, glowMat(beam, '#58b4ff', 0.4));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06; ring.renderOrder = 2; light.scale.set(1, 2.5, 1); light.renderOrder = 3; g.add(ring, light); g.visible = false; scene.add(g);
    return { g, ring, light, x: 0, z: 0, on: false, plate: { p: V(), title: '포탈', sub: '지역 이동', ok: true, tap: null } };
  });
  const pillar = new THREE.Mesh(tube, glowMat(beam, GOLD, 0)); pillar.visible = false; pillar.renderOrder = 3; scene.add(pillar);
  const gem = new THREE.OctahedronGeometry(0.17), loot = Array.from({ length: 14 }, () => {
    const g = new THREE.Group(), core = new THREE.Mesh(gem, new THREE.MeshBasicMaterial({ color: '#fff', toneMapped: false })), light = new THREE.Mesh(tube, glowMat(beam, '#fff', 0.7));
    const c = document.createElement('canvas'); c.width = 512; c.height = 80; const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
    const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false })); tag.center.set(0.5, 0); tag.position.y = 0.72; tag.renderOrder = 9;
    core.position.y = 0.32; light.renderOrder = 3; g.add(core, light, tag); g.visible = false; scene.add(g); return { g, core, light, tag, on: false, t: 0, x: 0, y: 0, z: 0, done: null };
  });
  return { pads, pillar, loot };
}
function paintTag(t, text, color, k, gilt) { // 바닥에 떨어진 장비의 이름. 등급 색으로 써요
  const map = t.material.map, c = map.image, g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height);
  g.font = '700 46px "Song Myung","Nanum Myeongjo","Batang",serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 10;
  g.strokeStyle = 'rgba(14,9,6,.9)'; const at = gilt ? 274 : 256, wide = gilt ? 440 : 492; g.strokeText(text, at, 41, wide); g.fillStyle = color; g.fillText(text, at, 41, wide); if (gilt) { const x = at - Math.min(wide, g.measureText(text).width) / 2 - 28; g.save(); g.translate(x, 41); g.rotate(Math.PI / 4); g.lineWidth = 7; g.strokeRect(-9, -9, 18, 18); g.fillStyle = '#ffdf80'; g.fillRect(-9, -9, 18, 18); g.restore(); } /* 금빛 줄이 붙은 것은 이름 앞에 마름모 */ map.needsUpdate = true; t.scale.set(3.6 * k, 0.5625 * k, 1);
}

// ───────── 보스가 치려는 자리. 붉은 바닥이 다 차면 맞아요 ─────────
function makeMarks(scene, ground) { // ground(x, z): 그 자리의 바닥 높이
  const mat = (o) => new THREE.MeshBasicMaterial({ color: '#ff3b1f', opacity: o, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, toneMapped: false, fog: false });
  const disc = new THREE.CircleGeometry(1, 48), edge = new THREE.RingGeometry(0.955, 1, 64), strip = new THREE.PlaneGeometry(1, 1), list = [];
  for (let i = 0; i < 20; i++) {
    const g = new THREE.Group(), mk = (geo, o) => { const m = new THREE.Mesh(geo, mat(o)); m.rotation.x = -Math.PI / 2; m.renderOrder = 2; g.add(m); return m; };
    list.push({ g, base: mk(disc, 0.2), fill: mk(disc, 0.34), rim: mk(edge, 0.85), bar: mk(strip, 0.22), run: mk(strip, 0.36), on: false, t: 0, secs: 1, a: 1, b: 1, round: true }); g.visible = false; scene.add(g);
  }
  function show(round, x, y, z, yaw, a, b, secs) { // 둥근 것은 a가 반지름, 곧은 것은 a가 길이고 b가 폭
    const m = list.find((q) => !q.on) || list[0]; m.on = true; m.t = 0; m.secs = Math.max(0.05, secs); m.a = a; m.b = b; m.round = round;
    m.base.visible = m.fill.visible = m.rim.visible = round; m.bar.visible = m.run.visible = !round;
    if (round) { m.base.scale.set(a, a, 1); m.rim.scale.set(a, a, 1); m.fill.scale.set(0.01, 0.01, 1); } else { m.bar.scale.set(b, a, 1); m.bar.position.z = a / 2; m.run.scale.set(b, 0.01, 1); }
    // 비탈에서는 바닥에 맞게 눕혀요. 앞뒤와 양옆의 높이를 재서 기울기를 정해요
    const sn = Math.sin(yaw), cs = Math.cos(yaw), h = (side, fore) => { const v = ground(x + cs * side + sn * fore, z - sn * side + cs * fore); return Number.isFinite(v) ? v : y; };
    const n = round ? a * 0.72 : a * 0.92, w = round ? n : b / 2, back = h(0, round ? -n : 0), fore = h(0, n), mid = round ? 0 : n / 2, left = h(-w, mid), right = h(w, mid), long = round ? n * 2 : n;
    m.g.rotation.set(-Math.atan2(fore - back, long), yaw, Math.atan2(right - left, w * 2 || 1), 'YXZ');
    m.g.position.set(x, 0.07 + (round ? Math.max(y, (back + fore + left + right) / 4) : back), z); m.g.visible = true; return m;
  }
  return {
    disc: (x, y, z, r, secs) => show(true, x, y, z, 0, r, r, secs), strip: (x, y, z, yaw, long, wide, secs) => show(false, x, y, z, yaw, long, wide, secs),
    hide(m) { if (m) { m.on = false; m.g.visible = false; } }, clear() { for (const m of list) { m.on = false; m.g.visible = false; } },
    update(dt) { for (const m of list) { if (!m.on) continue; m.t += dt; const k = clamp(m.t / m.secs, 0.01, 1); if (m.round) m.fill.scale.set(m.a * k, m.a * k, 1); else { m.run.scale.set(m.b, m.a * k, 1); m.run.position.z = (m.a * k) / 2; } if (m.t > m.secs + 0.08) { m.on = false; m.g.visible = false; } } },
  };
}

// ───────── 발밑의 원: 영웅은 초록, 노린 적은 붉은색 ─────────
function makeRings(scene) {
  const mk = (color) => { const m = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.75, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, toneMapped: false, fog: false })); m.rotation.x = -Math.PI / 2; m.renderOrder = 2; m.visible = false; scene.add(m); return m; };
  const mine = mk('#5dff6e'), aim = mk('#ff4a36');
  const set = (m, a, r) => { m.visible = !!a; if (a) { m.position.set(a.x, a.y + 0.05, a.z); m.scale.set(r, r, 1); } };
  return { show(me, foe, r) { set(mine, me, 0.62); set(aim, foe, r); } };
}

// ───────── 머리 위 체력 줄 ─────────
function makeBars(scene) {
  const MAX = 90, mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false }), MAX);
  const M = new THREE.Matrix4(), size = V(), at = V(), right = V(), tint = new THREE.Color(); let n = 0;
  mesh.setColorAt(0, tint); mesh.frustumCulled = false; mesh.renderOrder = 8; mesh.count = 0; scene.add(mesh);
  const quad = (x, y, z, w, h, color, q) => { if (n >= MAX) return; mesh.setMatrixAt(n, M.compose(at.set(x, y, z), q, size.set(w, h, 1))); mesh.setColorAt(n, tint.set(color)); n++; };
  return {
    begin(cam) { n = 0; right.set(1, 0, 0).applyQuaternion(cam.quaternion); },
    add(x, y, z, w, k, color, cam) { k = clamp(k, 0.001, 1); quad(x, y, z, w + 0.05, 0.12, '#140d08', cam.quaternion); const d = (w * (k - 1)) / 2; quad(x + right.x * d, y + right.y * d, z + right.z * d, w * k, 0.07, color, cam.quaternion); }, // k: 남은 몫
    end() { mesh.count = n; mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; },
  };
}

// ═════════ 들판 ═════════
export function makeField(ctx) {
  // ───────── 들고 있는 것 ─────────
  let world = null, nav = null, gateRev = null, wipes = 0, wipeT = 0, glow = null, marks = null, bars = null, rings = null;
  let active = false;                      // 들판이 돌고 있는지
  let clock = 0, since = 0;                // 들판 시계, 들판에 나온 지 몇 초
  let me = null;                           // 주인공
  let stat = heroStats(), statT = 0;       // 주인공 능력. 0.25초마다 다시 셈해요
  let act = 'idle';                        // idle 서 있기, move 가기, fight 싸움, beat 숨 고르기, sit 쉬기, smash 부수기, meet 보스와 마주 서기, down 쓰러짐
  let hold = 0;                            // 이만큼 기다렸다가 다시 알아서 다녀요
  const goal = { kind: '', x: 0, z: 0, stop: 0.2, auto: false, foe: null, prop: -1 }; // kind: foe spot prop pad boss
  let path = newPath(), trial = newPath(), pathT = 0, running = false;
  let stuckX = 0, stuckZ = 0, stuckT = 0;
  // 싸움
  let foe = null, cd = 0, fightT = 0, beatT = 0, lastClip = 'slashL', combo = 0, comboT = 0, turnT = 0;
  const swings = []; for (let i = 0; i < 8; i++) swings.push({ on: false, t: 0, foe: null, q: null, last: false, clip: '' });
  let rage = null, boltAt = 0; // 켜져 있는 강화 스킬, 번개가 다시 튈 수 있는 때
  const cool = [0, 0, 0, 0]; let castT = 0, order = -1, orderT = 0, ripe = 0, hopT = 0, blowT = 0; // ripe: 필살기가 다 찬 채 싸운 시간, hopT: 다시 물러나기까지, blowT: 기본 공격 동작이 남은 시간(맞아도 움찔하지 않아요)
  const zip = { t: 0, cool: 0, ask: false }; let handT = 0; // 경공: 날고 있는 남은 시간, 다시 날기까지, 방금 땅을 눌렀는지. handT: 손으로 보내서 가고 있는지(멈춘 뒤로도 잠깐)
  let fled = false, shotT = 0, shotAt = null, nickAt = 0; // fled: 방금까지 붉은 자리에서 뛰어나왔는지, shotT와 shotAt: 뛰면서 쏠 때 몸을 돌려 두는 시간과 그 적
  let born = '';                           // 마지막으로 들판에 나온 캐릭터와 전직 단계
  let brood = null;                        // 지금 세우고 있는 무리
  // 스킬마다 남은 재사용 시간, 스킬을 쓰는 동안, 손으로 누른 스킬
  // 쉬기, 부수기, 마주 서기
  let sitT = 0, sitHp = 0, aura = null;
  let smashT = 0, smashAt = -1, smashed = false;
  let faceT = 0;
  // 졸개와 보스
  const foes = [], spare = {}, shunned = new Map(), gone = new Map(); // gone: 보스가 다시 나오는 때(스테이지 번호, 첫 상대는 -1)
  let spawnT = 0, truce = false, boss = null, bossT = 0; // truce면 졸개가 덤비지 않아요
  let owed = false;                        // 이긴 보스의 상을 아직 못 받았는지(이긴 뒤 2초쯤)
  let downs = 0, downLv = 0;               // 같은 레벨에서 잇달아 쓰러진 수
  // 그 밖
  const plates = [], timers = [], shown = [-99, -99]; let yardPad = null;
  let here = null, foot = 1, walked = 0, steps = 0, uiT = 0, glintT = 0, faults = 0, beamT = 0, beamS = 1;
  const sayBox = newBox(), cryBox = newBox(), rivalBox = newBox(); let rivalT = PALS ? 9 : rnd(RIVAL.first[0], RIVAL.first[1]); // 다음 난입까지 남은 초
  let flow = 0, flowT = 0, flowN = 0;      // 연속 처치 수, 끊기기까지, 단계
  let hits = 0, frame = 0, seq = 0, linger = 0; // 이번 프레임에 맞은 수(많으면 작은 그림부터 줄여요), 프레임 수, 졸개 번호, 칠 적이 없으면 그 자리에 머무를 때까지(clock)
  let slowAt = -9, coinAt = -9, streamAt = -9, boomAt = -9, expAt = -9, expSum = 0, expK = 1, bagT = 0, bag = 0; // 몰려서 한꺼번에 일어나는 것들을 고르게. bag: 아직 안 더한 경험치, expK: 다음에 띄울 경험치 글의 크기
  let sweepN = 0, sweepT = 0, sweepAt = -9, eliteAt = -99, forged = false; // 한 번에 쓸어 낸 수, 세는 시간, 마지막으로 띄운 때, 정예 알림, 강화한 빛
  const runs = [];                         // 몇 초 동안 이어지는 스킬
  const tie = makeCombo();                 // 스킬 연계(combo.js)
  let deep = 0;                            // 지금 하는 일이 어디서 나왔는지(뒤늦게 닿는 타격까지). 1 스킬, 2 네 번째로 이은 스킬과 마무리, 3 그때 보스가 틈을 보이고 있었어요
  const pile = []; let mowAt = -9, pourOn = false; // 한꺼번에 쓰러진 자리, 마지막으로 느려진 때, 은자를 모아 들일지
  let trek = 0, trekA = 0, herdT = 0, lure = null, lureT = 0, lureCd = 6; // 몰이: 걸은 시간, 걷는 쪽, 뭉쳐 있는 남은 시간, 자동이 데리러 가는 무리, 남은 시간, 다시 하기까지
  const P = V(), scr = { x: 0, y: 0, behind: false };
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), floor = new THREE.Plane(V(0, 1, 0), 0);

  // 있는 것만 불러요. 다른 파일이 아직 없어도 들판은 돌아가요
  const fx = (f, a, b, c) => { const m = ctx.fx; return m && m[f] ? m[f](a, b, c) : undefined; };
  const ui = (f, a, b, c, d) => { const m = ctx.ui; return m && m[f] ? m[f](a, b, c, d) : undefined; };
  const snd = (name, o) => { const m = ctx.snd; if (m && m.play) m.play(name, o || EMPTY); };
  const shake = (k) => { if (ctx.shake) ctx.shake(k); };
  const bossOn = () => !!boss && boss.state === 'fight';

  let src = 0; // 지금 내는 타격이 어디서 왔는지: 1 기본 공격, 2 스킬, 0 그 밖. 나중에 닿는 것(later, run)도 처음 것을 물려받아요. 지역 보물(relic_run.js)이 봐요
  // 들판 시계로 secs초 뒤에 부르기. must면 다른 데로 넘어갈 때도 빠뜨리지 않고 바로 불러요
  const later = (secs, fn, must = false) => { timers.push({ t: secs > 0 ? secs : 0, fn, must, deep, src }); }; // 시간이 숫자가 아니면 바로 불러요. 그대로 두면 영영 안 불려서 피해가 사라져요
  function runTimers(dt) {
    const due = [];
    for (let i = timers.length - 1; i >= 0; i--) { const q = timers[i]; if ((q.t -= dt) <= 0) { timers.splice(i, 1); due.push(q); } }
    for (let i = due.length - 1; i >= 0; i--) { deep = due[i].deep || 0; { src = due[i].src; guard(due[i].fn); } deep = 0; } src = 0; // 먼저 건 것부터
  }
  function guard(fn, a, b, c) { try { return fn(a, b, c); } catch (e) { report(e, '스킬'); return undefined; } } // 스킬 하나가 잘못돼도 싸움은 이어져요
  // secs초 동안 매 프레임 step(흐른 시간, dt)을 불러요. 돌려주는 함수를 부르면 바로 끝나요
  function run(secs, step, end) { const r = { t: 0, secs, step, end, on: true, deep, src }; runs.push(r); return () => stopRun(r); }
  function stopRun(r) { if (!r.on) return; r.on = false; const i = runs.indexOf(r); if (i >= 0) runs.splice(i, 1); if (r.end) guard(r.end); }
  function stepRuns(dt) { if (runs.length) for (const r of runs.slice()) { if (!r.on) continue; deep = r.deep || 0; r.t += dt; src = r.src; try { r.step(r.t, dt); } catch (e) { report(e, '스킬'); r.t = r.secs; } if (r.on && r.t >= r.secs) stopRun(r); src = 0; } deep = 0; }
  function clearRuns() { for (const r of runs.slice()) stopRun(r); }
  const hitch = (k, secs) => { if (clock - slowAt > 0.3) { slowAt = clock; time.slow(k, secs); } }; // 맞는 순간 잠깐 느려져요. 떼로 잡을 때 자꾸 끊기지 않게 드문드문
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
  const gapOf = (a, b) => (src === 1 ? Math.hypot(a.x - b.x, a.z - b.z) / (relic.wide() * craft.wide()) : Math.hypot(a.x - b.x, a.z - b.z)); // 기본 공격은 놋방울이 넓힌 만큼 가깝게 쳐요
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
  function shove(a, dx, dz) { if (a.dae) return; a.ix += dx * PUSH; a.iz += dz * PUSH; } // 대두목은 밀리지 않아요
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
    P.set(x, world.groundY(x, z) + 0.9, z); toScreen(P, ctx.cam, scr);
    return !scr.behind && scr.x > -40 && scr.x < view.w + 40 && scr.y > -40 && scr.y < view.h + 60;
  }

  // ───────── 준비 ─────────
  function ready() {
    if (!world) {
      if (!ctx.world) return false;
      world = ctx.world; nav = makeNav(world); gateRev = world.gateRev; glow = makeGlow(ctx.scene); marks = makeMarks(ctx.scene, (x, z) => world.groundY(x, z)); bars = makeBars(ctx.scene); rings = makeRings(ctx.scene);
      brawl.ready(); const wipe = marks.clear; marks.clear = () => { wipe(); brawl.off(); }; // 붉은 자리를 다 치울 때는 보스의 큰 기술도 거둬요
    }
    return true;
  }
  const inYard = () => zoneAt(me.z) < 0, atHome = () => land.i === stageNow().i; // 객잔 마당에 있는지, 고른 스테이지의 땅에 와 있는지
  // 던전과 탑에서 서는 한가운데: 포탈과 보스 자리의 가운데에서 가장 가까운 터예요. 땅마다 한 번만 찾아요. 터는 졸개가 서는 자리라 막혀 있지 않아요
  let midAt = null, midOf = null;
  function arenaMid() {
    const L = world.land; if (midOf === L && midAt) return midAt;
    const cx = (L.pad.x + L.master.x) / 2, cz = (L.pad.z + L.master.z) / 2; let best = null, bd = 1e9;
    for (const p of L.spots || []) { const d = Math.hypot(p.x - cx, p.z - cz); if (d < bd) { bd = d; best = p; } }
    midOf = L; return (midAt = best ? { x: best.x, z: best.z } : { x: L.pad.x, z: L.pad.z });
  }
  // 포탈 자리. 땅마다 들머리에 하나씩 있고, 첫 땅에는 마당에도 하나 있어요. 땅을 바꾸는 것은 main.js의 settle이에요
  function padOf(yard = false) {
    if (!yard) return world.land.pad; if (yardPad) return yardPad;
    const [x0, z0] = PADS.yard, free = (x, y) => !world.blocked(x, y) && !world.blocked(x + 0.8, y) && !world.blocked(x - 0.8, y) && !world.blocked(x, y + 0.8) && !world.blocked(x, y - 0.8);
    for (let r = 0; r < 7; r += 0.6) for (let k = 0; k < 12; k++) { const a = (k * TAU) / 12, x = x0 + Math.sin(a) * r, y = z0 + Math.cos(a) * r; if (zoneAt(y) < 0 && free(x, y)) return (yardPad = { x, z: y }); }
    return (yardPad = { x: x0, z: z0 });
  }
  function showPads(dt) { // 마당에 하나, 지금 땅에 하나
    const on = !arena.on;
    for (let i = 0; i < 2; i++) {
      const p = glow.pads[i], at = i ? padOf() : land.yard ? padOf(true) : null, far = !at || Math.hypot(at.x - me.x, at.z - me.z) > HIDE;
      p.on = on && !far; p.g.visible = p.on; if (!p.on) continue;
      p.x = at.x; p.z = at.z; const y = world.groundY(at.x, at.z); p.g.position.set(at.x, y, at.z); p.ring.rotation.z += dt * 0.35; p.light.material.opacity = 0.34 + 0.1 * Math.sin(clock * 2.2 + i);
      p.plate.p.set(at.x, y + 1.35, at.z); p.plate.tap = openMap;
    }
  }
  function openMap() { if (ctx.ui && ctx.ui.anyOpen) return; snd('tap', { gain: 0.5 }); ui('open', 'map'); }
  let padIn = true; // 포탈 위에 서 있는지. 막 내렸을 때는 이미 서 있는 걸로 쳐요
  function stepPad() { // 걸어서 포탈에 들어서면 이동 창이 열려요. 자동 사냥으로 지나갈 때는 안 열려요
    let on = false; for (const p of glow.pads) if (p.on && Math.hypot(p.x - me.x, p.z - me.z) < PADS.r * 0.8) on = true;
    if (on && !padIn && act === 'move' && !goal.auto && goal.kind === 'spot' && !bossOn()) { rest(1); openMap(); }
    padIn = on;
  }
  function warp() { // 포탈을 타는 순간: 푸른 빛기둥과 둥근 물결
    if (!me && !(ready() && grab())) return; const at = V(me.x, me.y + 0.06, me.z), color = '#8fdcff';
    beam(color, 1, 0.9); fx('ring', at, { color, size: 3.4, secs: 0.55, flat: true }); fx('spark', V(me.x, me.y + 0.9, me.z), { n: 16, color, power: 0.9 }); fx('burst', at, { color, size: 2.4 });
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
  function openGates() { if (world.openGate) world.openGate(0); } // 객잔 앞문만 열려요. 다른 지역에는 포탈로 가요

  // ───────── 가는 곳 ─────────
  function clearGoal() { goal.kind = ''; goal.foe = null; goal.prop = -1; goal.auto = false; }
  function rest(wait) { if (zip.t > 0) { zip.t = 0; me.v = 0; } clearGoal(); act = 'idle'; hold = wait; order = -1; }
  function setGoal(kind, x, z, stop, auto) {
    clearGoal(); goal.kind = kind; goal.x = x; goal.z = z; goal.stop = stop; goal.auto = auto;
    pathT = 0; running = false; stuckX = me.x; stuckZ = me.z; stuckT = 0;
    if (act === 'sit') standUp();
    if (act === 'idle' || act === 'beat' || (act === 'fight' && !auto)) { act = 'move'; foe = null; } // 손으로 보내면 싸우다가도 바로 움직여요. 눌러 둔 스킬은 닿는 대로 써요
  }
  function route(tx, tz) {
    nav.find(me.x, me.z, tx, tz, path);
    pathT = path.ok ? REPATH : 2; // 못 가는 곳을 자꾸 찾으면 무거워요
    if (!path.ok && goal.kind === 'spot' && path.n) { goal.x = path.tx = path.x[path.n - 1]; goal.z = path.tz = path.z[path.n - 1]; } // 갈 수 있는 데까지만
    if (!goal.auto || path.len > HERO.runFrom) running = true; else if (path.len < HERO.runTo) running = false;
  }
  // 길을 따라 걸어요. 마지막 토막이면 남은 거리를, 아니면 99를 돌려줘요
  function follow(dt, top, stop) { // 손으로 보낸 길은 몸이 다 돌기를 기다리지 않고 바로 그쪽으로 뛰어요
    if (!path.n) { speedTo(me, 0, HERO.acc, HERO.dec, dt); glide(me, dt); return 0; }
    while (path.i < path.n - 1 && (path.x[path.i] - me.x) ** 2 + (path.z[path.i] - me.z) ** 2 < 0.25) path.i++;
    const k = path.i, end = k === path.n - 1, dx = path.x[k] - me.x, dz = path.z[k] - me.z, d = Math.hypot(dx, dz);
    const want = d > 0.06 ? freeDir(me, Math.atan2(dx, dz), Math.min(0.45, d)) : me.yaw;
    const own = !goal.auto, dec = zip.t > 0 ? ZIP.dec : HERO.dec, way = own ? want : skirt(want, path.tx, path.tz), off = turnTo(me, own && shotT > 0 ? toward(me, shotAt) : way === null ? want : way, own ? 22 : HERO.turn, dt);
    if (way === null) { speedTo(me, 0, HERO.acc, 40, dt); glide(me, dt); return end ? d : 99; } // 갈 데가 붉은 자리나 고인 독 안이면 걷힐 때까지 기다려요
    let v = own ? top : top * clamp(1.2 - off * 0.75, 0.08, 1);                           // 몸이 덜 돌았으면 발을 늦춰요
    if (end) v = Math.min(v, Math.sqrt(2 * dec * Math.max(0, d - stop)) + 0.15);          // 설 자리가 가까우면 미리 늦춰요
    speedTo(me, v, own ? 40 : HERO.acc, dec, dt);
    if (own) for (let n = Math.ceil((me.v * dt) / 0.25), i = 0; i < n; i++) slide(me, (Math.sin(want) * me.v * dt) / n, (Math.cos(want) * me.v * dt) / n); else glide(me, dt); // 빨라도 벽을 건너뛰지 않게 잘게 나눠요
    return end ? d : 99;
  }
  function brake(dt) { speedTo(me, 0, HERO.acc, HERO.dec, dt); glide(me, dt); }
  function skim() { // 땅을 누르면 경공으로 날아가요. 잔상과 먼지를 남기고, 다 날면 달려요
    zip.ask = false; if (!ZIP.on || zip.cool > 0 || !path.n || path.len < ZIP.from) return; const C = tint(), puff = (secs) => fx('shade', V(me.x, me.y, me.z), me.yaw, { secs, color: C });
    me.yaw = Math.atan2(path.x[path.i] - me.x, path.z[path.i] - me.z); me.v = ZIP.v; zip.t = Math.min(ZIP.far, path.len) / ZIP.v; zip.cool = zip.t + ZIP.cool;
    puff(0.36); for (const k of [0.35, 0.7]) later(zip.t * k, () => { if (zip.t > 0) puff(0.3); }); fx('dust', V(me.x, me.y + 0.05, me.z), { n: 8, size: 1 }); snd('swing', { gain: 0.32, rate: 1.55 }); if (me.fig.squash) me.fig.squash(0.6);
  }

  // 알아서 다니기: 고른 스테이지로 가서 가장 가까운 졸개를 찾아요
  const near3 = [null, null, null], score3 = [0, 0, 0];
  function seek() {
    const yard = inYard();
    if (yard || !atHome()) { // 첫 사냥터는 마당에서 걸어서, 다른 땅은 포탈로 가요
      if (yard && atHome()) { setGoal('spot', 0, EDGE[0] - 4, 0.4, true); return; }
      const p = padOf(yard); setGoal('pad', p.x, p.z, 0.3, true); return;
    }
    const rg = bossOn() ? null : relic.goal(); if (rg) { setGoal('spot', rg.x, rg.z, 0.3, true); return; } // 나침반이 띄운 상자부터 들러요
    const g = hunt.goal(); if (g) { setGoal('spot', g.x, g.z, 0.4, true); return; } // 놓여 있는 구슬과 오래 기다린 비석부터
    let n = 0;
    for (let i = 0; i < foes.length; i++) {
      const f = foes[i]; if (!f.alive || f.drop > 0) continue;
      const s = f.d - (f.mode === 'come' ? 5 : 0) - (f.rich ? 14 : 0) - (f.dae ? 30 : 0) - (f.thief ? 40 : 0);
      let k = Math.min(n, 3);
      while (k > 0 && score3[k - 1] > s) { if (k < 3) { near3[k] = near3[k - 1]; score3[k] = score3[k - 1]; } k--; }
      if (k < 3) { near3[k] = f; score3[k] = s; if (n < 3) n++; }
    }
    // 곧은 거리로 셋을 추린 뒤 진짜 길이로 견줘요. 담 너머 가까운 졸개에게 속지 않아요
    let best = null, bs = 1e9, lost = null;
    for (let k = 0; k < n; k++) {
      const f = near3[k]; near3[k] = null;
      nav.find(me.x, me.z, f.x, f.z, trial);
      if (!trial.ok) { lost = lost || f; continue; }
      const s = trial.len + score3[k] - f.d;
      if (s < bs) { bs = s; best = f; }
    }
    if (lost && since > 5 && wipes <= 0) banish(lost); // 갈 수 없는 졸개는 치우고 다시 뿌려요
    if (best) { setGoal('foe', best.x, best.z, 1, true); goal.foe = best; }
    else if (arena.on && world.land) { const c = arenaMid(); if (Math.hypot(me.x - c.x, me.z - c.z) > 3.5) setGoal('spot', c.x, c.z, 1, true); } // 던전과 탑에서는 적이 없으면 가운데로 돌아가요
  }

  // ───────── 주인공: 상태마다 ─────────
  const kitO = {}, kit = () => { const T = STYLE[styleOf()], w = relic.wide(); return w > 1 ? Object.assign(kitO, T, { from: Math.max(T.from, Math.min(T.from * w, 7.5)) }) : T; }; // 놋방울이 넓힌 만큼 먼 데서부터 쳐요. 화면 밖까지 나가지 않게 7.5미터에서 멈춰요
  function idle(dt) {
    brake(dt); gait(me, bossOn() ? 'guard' : 'idle'); hold -= dt;
    if (bossOn()) { if (hold <= 0) startFight(boss); return; }
    if (hold <= 0 && S.auto && !(ctx.ui && ctx.ui.blocking)) { hold = 0.35; seek(); } // 창이 열려 있으면 기다려요
  }

  function move(dt) {
    if (wish && wishStep()) return;
    let tx = goal.x, tz = goal.z; if (!goal.auto) handT = 0.12;
    if (goal.kind === 'foe') {
      const f = goal.foe; if (!f || !f.alive) { rest(0); return; } tx = f.x; tz = f.z;
      const d = Math.hypot(tx - me.x, tz - me.z); if (f.drop <= 0 && d < reach() - 0.1 && eyes(f, d)) { startFight(f); return; } // 칠 수 있는 거리면 바로 쳐요
    } else if (goal.kind === 'prop') { const p = world.props[goal.prop]; if (!p || p.broken) { rest(HOLD_PROP); return; } }
    else if (goal.kind === 'boss') { if (!boss || boss.state !== 'stand') { rest(0); return; } }
    else if (goal.kind !== 'spot' && goal.kind !== 'pad') { rest(0); return; }
    if (goal.kind === 'foe' && goal.foe.thief && goal.foe.drop <= 0) { const p = thief.meet(); tx = p.x; tz = p.z; } // 황금 도적은 달려가는 앞쪽으로 질러가요
    if (goal.auto && !S.auto) { rest(0); return; } // 자동 사냥을 껐어요
    pathT -= dt;
    if (pathT <= 0 || Math.abs(tx - path.tx) + Math.abs(tz - path.tz) > 1.2) route(tx, tz); if (zip.ask) skim();
    const left = follow(dt, zip.t > 0 ? ZIP.v : (running || bossOn() ? HERO.run : HERO.walk) * stat.move * gilt.pace(), goal.stop); if (!goal.auto && goal.kind === 'spot') poke(); // 보스전에서는 늘 뛰어요. 그래야 붉은 자리를 피해요
    const d = Math.hypot(tx - me.x, tz - me.z);
    gait(me, 'idle');
    if (d < goal.stop + 0.14 || left < 0.16) { arrive(d); return; }
    if ((me.x - stuckX) ** 2 + (me.z - stuckZ) ** 2 > 0.25) { stuckX = me.x; stuckZ = me.z; stuckT = 0; }
    else if ((stuckT += dt) > STUCK) { stuckT = 0; arrive(d); } // 오래 제자리면 다 온 걸로 치고 다른 일을 찾아요
  }

  function arrive(d) {
    if (goal.kind === 'foe') { const f = goal.foe; if (f && f.alive && (d < 2.4 || (d < 2.6 && nav.clear(me.x, me.z, f.x, f.z, 0)))) startFight(f); else { if (f) banish(f); rest(0.1); } }
    else if (goal.kind === 'prop') { if (d < 1.9) startSmash(); else rest(HOLD_PROP); }
    else if (goal.kind === 'boss') { if (boss && gapOf(me, boss) < BOSS.meet + 1.6) { act = 'meet'; faceT = 0; boss.said = false; } else rest(HOLD); }
    else if (goal.kind === 'pad') { const auto = goal.auto; rest(1); if (auto && d < 2 && ctx.travel && !(ctx.ui && ctx.ui.blocking)) ctx.travel(S.stage); else if (!auto) openMap(); }
    else { // 손으로 보낸 자리에 닿으면 바로 쳐요. 닿는 적이 없으면 잠깐 서 있어요
      const own = !goal.auto, f = !own ? null : bossOn() ? boss : quarry(); if (own) me.v = 0; if (f) { clearGoal(); startFight(f, cd); } else rest(own ? HOLD : 0);
    }
  }

  // 보스와 마주 서기: 서로 몸을 돌리고 한마디 들은 뒤 그 자리에서 싸움이 시작돼요
  function meet(dt) {
    const o = boss; if (!o || o.state !== 'stand') { rest(0); return; }
    brake(dt); turnTo(me, toward(me, o), 9, dt); turnTo(o, toward(o, me), 8, dt); gait(me, 'guard'); setLoop(o, 'guard');
    if (!o.said) { o.said = true; ui('voice', o.D, o.D.intro, 3); snd('cue', { gain: 0.8 }); o.fig.play('taunt', { wind: 0.2 }); }
    if ((faceT += dt) >= BOSS.wait) engage();
  }

  function sitDown() {
    act = 'sit'; sitT = 0; sitHp = ctx.heroHp;
    aura = fx('aura', me.fig.root, { color: '#9fd8ff', r: 0.5 }) || null;
  }
  function stopAura() { if (aura && aura.stop) aura.stop(); aura = null; }
  function standUp() { stopAura(); if (act === 'sit') act = 'idle'; }
  function sit(dt) {
    brake(dt); setLoop(me, 'sit'); sitT += dt;
    ctx.heroHp = Math.max(ctx.heroHp, sitHp + (stat.hp - sitHp) * clamp(sitT / HERO.sitSecs, 0, 1));
    if (sitT < HERO.sitSecs) return;
    fx('num', overHead(0, 0.1), `+${fmtNum(Math.max(1, stat.hp - sitHp))}`, { cls: 'heal' });
    standUp(); resume();
  }
  // 하던 일이 있으면 이어서, 없으면 다음 졸개를 찾아요
  function resume() {
    if (goal.kind && goal.kind !== 'foe') { act = 'move'; pathT = 0; stuckT = 0; stuckX = me.x; stuckZ = me.z; } else rest(0);
  }

  // ───────── 항아리와 상자 ─────────
  function startSmash() {
    act = 'smash'; smashT = 0; smashAt = goal.prop; smashed = false;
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
    const st = stageNow(), at = V(p.x, (p.y || 0) + 0.35, p.z);
    const bits = world.breakProp(i); p.broken = true;
    if (bits && bits.length) fx('shards', bits, { p: at.clone(), power: 1 });
    fx('slash', at, { angle: slashAngle('slashR'), size: 1.4 });
    fx('dust', at, { n: 8, size: 0.8 });
    if (byHand) { buzz(12); S.seen.jar = 1; }
    if (p.kind === 'chest') { // 상자에서는 그 스테이지에서 가장 높은 레벨의 장비가 나와요. 고급(1) 이상
      snd('chest', { gain: 0.9 });
      fx('spark', at, { n: 18, color: GOLD, power: 1.1 });
      fx('ring', at, { color: GOLD, size: 1.5, secs: 0.4 });
      dropGear(p.x, p.y || 0, p.z, rollDrop(st, true, 1));
      return;
    }
    const coin = Math.round(foeStats(pick(st.foes), foeLv(st), st.zone, st.K).coin * rnd(2, 4)), pay = once(() => addCoin(coin, true));
    S.jars++;
    snd('jar', { gain: 0.85, rate: rnd(0.92, 1.1), pan: panOf(p) });
    fx('coins', at.clone(), me.fig.chest, { n: clamp(Math.round(coin / 3), 3, 8), onEnd: pay });
    later(1.5, pay, true);
  }

  // ───────── 얻는 것 ─────────
  const overHead = (dx = 0, dy = 0.2) => V(me.x + dx, me.y + me.fig.height + dy, me.z);
  function addCoin(n, tell) {
    const got = gainCoin(n); ui('refresh');
    snd('coin', { gain: tell ? 0.8 : 0.5, rate: rnd(0.95, 1.1) });
    if (tell) fx('num', overHead(), `+${fmtNum(got)}`, { cls: 'gold' });
  }
  function beam(color, secs, wide) { glow.pillar.material.color.set(color); beamT = beamS = secs; glow.pillar.scale.set(wide, 4.6, wide); glow.pillar.visible = true; } // 주인공을 감싸는 빛기둥
  function addExp(y) {
    const was = capped(), r = gainExp(y);
    if (r.up > 0) { // 레벨이 오르면 체력도 다 차요
      snd('level', { gain: 0.8 }); buzz(24); stat = heroStats(); ctx.heroHp = stat.hp; beam(GOLD, 0.9, 0.62);
      fx('ring', V(me.x, me.y + 0.06, me.z), { color: GOLD, size: 2.6, secs: 0.6, flat: true });
      fx('burst', V(me.x, me.y + 0.05, me.z), { color: GOLD, size: 2.6 }); for (const f of foes) if (f.alive && !f.boss && f.drop <= 0 && f.d < 3.2) { const a = toward(me, f), k = f.big ? 0.4 : 0.9; shove(f, Math.sin(a) * k, Math.cos(a) * k); } // 둘레의 졸개가 밀려나요
      fx('word', capped() && !was ? '전직 가능!' : '레벨 업!', { p: overHead(0, 0.3), cls: 'gold', secs: 1.1 });
      expSum = 0; expK = 1;
    } else if (r.exp) { expSum += r.exp; if (clock - expAt > 0.8) { fx('num', overHead(rnd(-0.15, 0.15), 0.25), `EXP +${fmtNum(expSum)}`, { cls: 'exp', k: expK }); expSum = 0; expK = 1; expAt = clock; } } // 여럿을 잡으면 모아서 띄워요
    statT = 0; ui('refresh');
  }
  function bank(dt) { if (!bag || (bagT -= dt) > 0) return; const y = bag; bag = 0; bagT = 0.15; addExp(y); } // 모아 둔 경험치를 더해요
  function flowUp(k, f) { // 연속 처치. 쌓일수록 세져요. f는 마지막에 쓰러뜨린 적
    const was = flow; flow += k; flowT = FLOW.secs;
    if (flowN < 3 && flow >= FLOW.at[flowN]) {
      const C = FLOW.ink[flowN++]; fx('word', `${FLOW.at[flowN - 1]} 연속 처치`, { p: overHead(0, 0.5), cls: 'gold', secs: 1 }); beam(C, 0.7, 0.9); fx('ring', V(me.x, me.y + 0.07, me.z), { color: C, size: 4, secs: 0.6, flat: true }); snd('cue', { gain: 0.7, rate: 1 + flowN * 0.12 });
    }
    ui('streak', flow, flowN, hunt.flow(was, flow, f));
  }
  function sweepStep(dt) { // 0.3초 안에 다섯 넘게 쓸었으면 짧게 알려요
    if (sweepT <= 0 || (sweepT -= dt) > 0 || sweepN < 6 || hunt.sweep(sweepN) || clock - sweepAt < 2.5) return; sweepAt = clock; // 사냥터에서는 hunt_run.js가 몫을 얹어 줘요. 탑에서는 글만이에요
    fx('num', overHead(0, 0.8), `${sweepN}명 일망타진`, { cls: 'gold big' }); fx('ring', V(me.x, me.y + 0.07, me.z), { color: GOLD, size: 4.4, secs: 0.45, flat: true }); snd('cue', { gain: 0.5, rate: 1.3 });
  }
  function shine() { // 강화하고 창을 닫으면 몸에서 빛이 나요
    forged = false; beam(GOLD, 0.9, 0.6); fx('glint', me.fig.chest, { secs: 0.5, size: 0.8 }); fx('ring', V(me.x, me.y + 0.06, me.z), { color: GOLD, size: 2.4, secs: 0.5, flat: true }); gilt.tell();
  }
  function flowOff() { if (flow) { flow = 0; flowN = 0; ui('streak', 0, 0); } }
  // 장비는 바닥에 떨어져요. 등급 색 빛기둥이 서고, 잠깐 뒤에 주인공에게 날아와요. 좋은 것일수록 기둥이 높고 소리가 커요
  function dropGear(x, y, z, got, full = false, lie = 0, hush = false) { // full이면 등급이 낮아도 효과까지 붙은 온 이름을 띄워요. lie는 바닥에 더 놓여 있는 시간(초), hush면 등급을 큰 글로 알리지 않아요
    if (!got) return; const l = glow.loot.find((q) => !q.on), g = got.g, color = inkOf(got), hot = g > 3 || (g > 2 && !!got.better); // hot: 전설부터, 또는 지금 것보다 센 영웅. 이때만 크게 알려요
    snd(hot ? 'legend' : g > 1 ? 'rare' : 'drop', { gain: hot ? 0.9 : g > 1 ? 0.7 : 0.4, pan: panOf({ x }) }); if (g > 1) { fx('ring', V(x, y + 0.06, z), { color, size: 1.6 + g * 0.4, secs: 0.5, flat: true }); fx('spark', V(x, y + 0.5, z), { n: 6 + g * 5, color, power: 1 }); }
    if (hot) { if (!hush) fx('word', got.u >= 0 ? `${got.name}${got.ask ? ' ?' : ''}` : `${GRADE[g].name} 장비!`, { p: V(x, y + 1.5, z), color, secs: g > 3 ? 2 : 1.2, ask: got.ask, say: got.u >= 0 ? 'uniq' : '' }); fx('burst', V(x, y + 0.05, z), { color, size: g > 3 ? 3.2 : 2, secs: 1.1 }); buzz(g > 3 ? 60 : 30); if (g > 3) shake(0.03); }
    if (!l) { later(0.6, () => showGear(got), true); return; }
    l.on = true; l.t = 0; l.x = x; l.y = y; l.z = z; l.wait = LOOT.wait + g * 0.14 + (hot ? 0.5 : 0) + lie; l.done = once(() => showGear(got));
    l.core.material.color.set(color); l.light.material.color.set(color); l.light.material.opacity = Math.min(1, 0.5 + g * 0.1); l.light.scale.set(0.09 + g * 0.03, 0.9 + g * 0.75 + (hot ? 3 : 0), 0.09 + g * 0.03); l.g.position.set(x, y, z); l.g.visible = true;
    paintTag(l.tag, `${got.better ? '▲ ' : ''}${full || g > 2 ? got.name : got.tag}`, color, (got.better ? 1 : 0.82) * (1 + g * 0.07), got.gilt); l.tag.material.opacity = got.better || got.gilt ? 1 : 0.8; if (!got.better) l.light.material.opacity *= 0.6; // ▲는 지금 것보다 센 장비예요
    if (got.ask) askTag(l.tag, `▲ ${got.name}`);
  }
  function lootStep(dt) {
    for (const l of glow.loot) {
      if (!l.on) continue; l.t += dt; l.core.rotation.y += dt * 4; l.core.position.y = 0.32 + Math.abs(Math.sin(l.t * 5)) * 0.1;
      if (l.t < l.wait) continue;
      const k = clamp((l.t - l.wait) / LOOT.fly, 0, 1); l.light.material.opacity *= 0.8; l.tag.material.opacity *= 0.8; l.g.position.set(l.x + (me.x - l.x) * k, l.y + (me.y + 0.6 - l.y) * k, l.z + (me.z - l.z) * k);
      if (k >= 1) { l.on = false; l.g.visible = false; l.done(); }
    }
    if (beamT > 0) { beamT -= dt; const p = glow.pillar; p.position.set(me.x, me.y, me.z); p.material.opacity = 0.75 * clamp(beamT / beamS, 0, 1) * clamp((beamS - beamT) * 8, 0, 1); if (beamT <= 0) p.visible = false; }
  }
  function flushLoot() { for (const l of glow.loot) if (l.on) { l.on = false; l.g.visible = false; l.done(); } beamT = 0; glow.pillar.visible = false; } // 빛기둥이 켜진 채 남지 않게 같이 꺼요
  function showGear(got) { // 인벤토리에 들어갔거나, 자동 판매로 벌써 은자가 됐어요
    if (!got) return;
    if (!got.coin) {
      snd('gear', { gain: got.better ? 0.8 : 0.4 }); if (got.better) fx('glint', me.fig.chest, { secs: 0.45, size: 0.7 }); ui('gear', got);
      if (got.g > 3 || (got.g > 2 && got.better)) beam(inkOf(got), 1.1, 0.7); // 전설부터, 또는 지금 것보다 센 영웅은 주울 때 등급 색 빛기둥이 서요
    } else { snd('coin', { gain: 0.5 }); fx('num', overHead(), `+${fmtNum(got.coin)}`, { cls: 'gold' }); if (got.fresh) ui('log', '장비 수집', got.name, inkOf(got)); }
    soul.got(got); // 거듭 얻은 고유 무기
    if (got.first) ui('log', '고유 무기 도감 등록', got.name, inkOf(got));
    if (got.done) { ui('log', '도감 완성', got.book, GOLD); beam(GOLD, 1.2, 0.8); snd('level', { gain: 0.6 }); statT = 0; } // 그 스테이지의 여섯 칸을 다 모았어요
    ui('refresh');
  }

  // ───────── 고르고 치기 ─────────
  // 싸울 수 있는 적 가운데 r 안에서 가장 가까운 것
  function closest(r) {
    let best = null, bd = r;
    for (let i = 0; i < foes.length; i++) {
      const f = foes[i]; if (!f.alive || f.drop > 0 || f.d >= bd) continue;
      if (f.mode === 'idle' && !(f === goal.foe && nav.clear(me.x, me.z, f.x, f.z, 0))) continue;
      best = f; bd = f.d;
    }
    return best;
  }
  // 지금 선 자리에서 칠 수 있는 적인지. 기본 공격이 닿는 거리에서는 나무나 낮은 담 너머로도 쳐요
  const eyes = (f, d = f.d) => d < 2.4 || nav.clear(me.x, me.z, f.x, f.z, 0) || (d < kit().from + 0.1 && nav.sight(me.x, me.z, f.x, f.z));
  // r 안에서 지금 칠 수 있는 가장 가까운 적. 벽에 가린 적은 건너뛰어요. fresh면 곧 쓰러질 적도 건너뛰어요
  function prey(r, fresh = false) {
    let best = null, bd = r;
    for (let i = 0; i < foes.length; i++) {
      const f = foes[i]; if (!f.alive || f.drop > 0 || f.d >= bd || (f.mode === 'idle' && f !== goal.foe) || (fresh && doomed(f)) || !eyes(f)) continue;
      best = f; bd = f.d;
    }
    return best;
  }
  // r 안의 적을 가까운 차례로 n까지. first가 있으면 맨 앞에 둬요. 아직 모르고 서 있는 졸개는 바로 곁에 있을 때만 끼워요
  function around(r, n = 99, first = null) {
    const list = foes.filter((f) => f.alive && f.drop <= 0 && f !== first && gapOf(f, me) < r && (f.mode !== 'idle' || f.d < 4)).sort((a, b) => a.d - b.d);
    if (first && first.alive) list.unshift(first); return list.slice(0, n);
  }
  function crowd(r) { let n = 0; for (let i = 0; i < foes.length; i++) if (foes[i].alive && foes[i].d < r) n++; return n; }
  function chased(r) { for (let i = 0; i < foes.length; i++) { const f = foes[i]; if (f.alive && f.mode !== 'idle' && f.d < r) return true; } return false; }
  function swinging() { for (let i = 0; i < swings.length; i++) if (swings[i].on) return true; return false; }
  function quarry() { // 여기서 바로 칠 적. 아직 모르고 서 있는 졸개도 닿으면 쳐요
    const f = prey(reach()); if (f) return f; let best = null, bd = kit().from + 0.3; for (const o of foes) if (o.alive && o.drop <= 0 && o.d < bd && eyes(o)) { best = o; bd = o.d; } return best;
  }
  function poke() { // 뛰면서 쏘기. 손으로 보냈거나 붉은 자리에서 뛰어나오는 동안에도 멀리 닿는 기본 공격은 멈추지 않아요
    if (cd > 0 || castT > 0 || STYLE[styleOf()].from < 3) return; const f = prey(kit().from, true); if (f) { shotAt = f; shotT = 0.24; src = 1; basic(f); gilt.done(); src = 0; } // 놋방울이 넓혀도 검은 검이라, 본디 닿는 거리로 가려요
  }
  const doomed = (f) => f.due > 0 && f.hp <= f.due; // 이미 날아가는 공격이 닿으면 끝날 졸개
  const ok = () => active && me && act !== 'down';  // 이어지는 타격을 계속해도 되는지
  const ahead = (r, not) => foes.filter((e) => e !== not && e.alive && e.drop <= 0 && gapOf(e, me) < r && Math.abs(angDiff(me.yaw, toward(me, e))) < 1.45); // 앞에 선 적들
  const keep = (f, r) => (f && f.alive && gapOf(f, me) < r ? f : closest(r)); // 치던 적이 쓰러졌으면 곁의 다른 적으로

  function startFight(f, left = Math.min(cd, 0.12)) { // left: 첫 공격까지. 손으로 누를 때는 하던 간격을 지켜서, 눌러 댄다고 더 빨리 치지 않아요
    act = 'fight'; foe = f; cd = left; fightT = 0; lastClip = 'slashL'; if (zip.t > 0) { zip.t = 0; me.v = 0; }
    if (goal.kind === 'foe') clearGoal();
    if (!f.boss && f.mode !== 'come') rouse(f);
  }
  function endFight() { act = 'beat'; beatT = Math.max(HERO.beat, linger - clock); foe = null; order = -1; }

  function fight(dt) {
    const T = kit();
    if (!foe || !foe.alive) { const r = Math.max(T.from + 0.6, reach()); foe = prey(r) || closest(r); if (foe) { fightT = 0; cd = Math.max(cd, 0.08); } }
    else if (!foe.boss && order < 0 && castT <= 0 && foe.d > T.from + 0.1) { const o = prey(T.from); if (o) { foe = o; fightT = Math.min(fightT, 2); } } // 치던 적이 멀어졌으면 닿는 적부터 쳐요
    if (thief.keen() && order < 0 && castT <= 0 && !bossOn()) { const o = foe ? thief.prefer(foe, T.from) : thief.foe(); if (o) { foe = o; fightT = Math.min(fightT, 2); } } // 황금 도적을 쫓는 동안에는 팔이 닿는 대로 그부터
    if (S.auto && order < 0 && castT <= 0 && foe && !foe.boss && !thief.keen()) { const o = hunt.prefer(foe, T.from, reach()); if (o) { foe = o; fightT = Math.min(fightT, 2); } } // 대두목, 주술사, 궁수부터
    if (!foe) { if (castT > 0.2 && !crowd(7)) castT = 0.2; if (castT <= 0) endFight(); else brake(dt); return; } // 칠 적이 없으면 남은 동작은 접어요
    const f = foe, dx = f.x - me.x, dz = f.z - me.z, d = Math.hypot(dx, dz) || 0.001;
    fightT += dt; if (!f.boss && !f.dae && !(f.thief && thief.keen()) && ((order < 0 && d > Math.max(T.from, 6) + 3.2) || fightT > (f.big ? 60 : 15))) { if (fightT > 15) calm(f, 3); endFight(); return; } // 떨어졌거나 결판이 안 나면 그만둬요
    if (fleeFloor(dt)) { fled = true; return; } if (fled) { fled = false; me.v = 0; } // 보스와 우두머리와 정예의 큰 공격. 뛰어나온 기세로 도로 들어가지 않아요
    const L = order < 0 && !f.boss ? thief.lead(T.from) || (S.auto ? hunt.lead(f, T.from) : null) : null, away = !!L && d > reach() + 0.1; // L: 구슬, 주술사와 궁수, 비석으로 다가가거나 화살 자리에서 비켜설 데. 가는 동안에도 닿는 적은 쳐요. away면 지금은 기본 공격도 스킬도 안 닿아요
    if (!L && gatherUp(dt)) return; // 가까운 다른 무리까지 데리고 와요. 구슬이나 비석으로 가거나 화살 자리에서 비켜설 때는 그게 먼저예요
    if (!L && baitUp(dt)) return; // 곁의 물건을 무리와 함께 쳐요
    const off = turnTo(me, away ? Math.atan2(L.x - me.x, L.z - me.z) : Math.atan2(dx, dz), HERO.turnFight, dt), open = d < 2.4 || nav.clear(me.x, me.z, f.x, f.z, 0), sees = open || eyes(f, d); // open: 곧장 걸어갈 수 있는지, sees: 여기서 칠 수 있는지
    if (cool[3] <= 0) ripe += dt; else ripe = 0; // 필살기가 찬 뒤로 흐른 시간
    if (T.gap > 2 && S.auto && !f.boss && castT <= 0 && hopT <= 0 && crowd(2.1) > 0) hop();
    const near = open ? T.gap + (f.dae ? 0.4 : 0) : sees ? T.from : 1.4, want = d > near + 0.15 ? Math.min((d > near + 2.5 ? HERO.run : HERO.walk) * stat.move * gilt.pace(), (d - near) * 5) : d < (T.gap > 2 ? 1.5 : 0.85) && !brawl.bad(me.x - (dx / d) * 0.3, me.z - (dz / d) * 0.3) && !(S.auto && risky(-dx / d, -dz / d)) ? -1.1 : 0;
    if (L) {
      const lx = L.x - me.x, lz = L.z - me.z, far = Math.hypot(lx, lz) || 0.001, a0 = Math.atan2(lx, lz), way = skirt(a0, L.x, L.z), a = way === null ? a0 : way, go = far > L.stop ? Math.min(HERO.run * stat.move * gilt.pace(), (far - L.stop) * 5 + 0.6) : 0;
      speedTo(me, way === null ? 0 : castT > 0 ? go * 0.35 : go, 24, 24, dt); if (me.v > 1e-3) slide(me, Math.sin(a) * me.v * dt, Math.cos(a) * me.v * dt);
    } else {
      const a0 = Math.atan2(dx, dz), way = want <= 0 ? a0 : S.auto && !f.boss ? skirt(a0, f.x, f.z) : wary(f, dx / d, dz / d) ? null : a0, a = way === null ? a0 : way;
      speedTo(me, way === null ? 0 : castT > 0 ? want * 0.35 : want, 14, 18, dt);
      if (Math.abs(me.v) > 1e-3) slide(me, Math.sin(a) * me.v * dt, Math.cos(a) * me.v * dt);
    }
    gait(me, 'guard', 0.7);
    if (castT > 0 || off > 0.8 || away) return;
    if (f.thief && L && !sees) return; // 담에 가렸어도 쫓던 길로 계속 달려요
    if (!sees && !f.boss && order < 0) { const o = prey(Math.max(T.from + 0.6, reach())); if (o) { foe = o; fightT = Math.min(fightT, 2); return; } } // 보이는 다른 적이 있으면 그쪽부터
    if (!sees) { const k0 = order; foe = null; act = 'idle'; setGoal('foe', f.x, f.z, 1, S.auto); goal.foe = f; order = k0; return; } // 담에 가렸으면 길을 따라 돌아가요
    const k = order >= 0 ? order : S.auto && !peril() ? plan(f, d) : -1; // 손으로 누른 스킬이 먼저예요. 자동은 피해야 할 큰 공격이 오는 동안 스킬을 새로 시작하지 않아요
    if (k >= 0 && d < skillOf(k).n.r + 0.2) { cast(k, f); return; }
    if (cd > 0 || d > T.from + 0.1) return;
    if (!doomed(f)) { { src = 1; basic(f); gilt.done(); } src = 0; } else if (!f.boss) { const o = prey(T.from, true); if (o) foe = o; } // 곧 쓰러질 적이면 다음 적으로 넘어가요
  }
  // 자동 사냥이 쓸 스킬. 닿는 것 가운데 특별한 것(강화나 끌기), 필살기, 넓은 것, 빠른 것 차례로 채워지는 대로 써요. 어느 칸에 끼웠는지는 상관없어요
  const HOP = [0, 0.6, -0.6, 1.2, -1.2]; // 물러날 쪽. 뒤부터 차례로 물어봐요
  const TURNS = [2, 3, 1, 0]; // 쓰는 차례: 특별한 것, 필살기, 넓은 것, 빠른 것
  const GATHER = new Set(['storm', 'bloom', 'mist', 'burst', 'rain', 'nova', 'orbit', 'ground', 'giant', 'blast', 'pull', 'drain', 'curse', 'rage']); // 둘레를 쓸어 담는 스킬. 무리가 다 몰려올 때까지 잠깐 기다려요
  const LONG = new Set(['orbit', 'ground']); // 몇 초 동안 이어지는 스킬. 둘 이상일 때 켜요
  const openR = (k) => (cool[k] <= 0 && k !== 3 && !GATHER.has(kinOf(k)) ? Math.min(6, skillOf(k).n.r) : 0);
  const reach = () => (S.auto ? Math.max(kit().from, openR(0), openR(1), openR(2), openR(3)) : kit().from); // 싸움을 거는 거리. 멀리 닿는 스킬이 차 있으면 그것부터 날리며 다가가요
  function plan(f, d) { // 하나만 찼을 때는 곧 찰 것을 기다렸다가 이어서 써요. 그동안 기본 공격은 쉬지 않아요
    const own = thief.skill(f, d); if (own > -2) return own; // 황금 도적이 숨 고를 때 쓸 스킬
    const k = think(f, d); return k >= 0 && !craft.full && tie.wait(k, cool, coolOf(k), f.boss || f.rich || f.big) ? -1 : k;
  }
  function think(f, d) {
    const heavy = f.boss || f.rich || f.big, thick = heavy || f.hp - f.due > stat.atk * 0.3, far = Math.max(4.6, kit().gap + 2), many = crowd(far), all = crowd(far + 1.4); // 멀리서 싸우는 쪽은 더 멀리까지 세요
    for (const k of tie.order(kinOf(2), TURNS)) {
      const n = skillOf(k).n, a = kinOf(k); if (cool[k] > 0 || d > n.r + 0.2 || (k === 3 && brawl.hoard())) continue; // 보스의 마지막 발악에는 잘 안 먹혀서, 필살기는 무릎 꿇을 때까지 아껴요
      if (!heavy && tie.skip(k, cool)) continue; if (tie.n && !tie.used(k) && (k === 3 ? heavy || many > 1 : thick || many > 1) && !(rage && a === 'rage')) return k; // 잇는 중이면 바로 이어요
      if (k === 2) { // 특별한 스킬은 저마다 쓰는 때가 달라요
        const go = a === 'rage' ? !rage && (heavy || many > 2) : a === 'pull' ? (f.boss || many > 2) && fightT > 0.4 : a === 'drain' ? ctx.heroHp < stat.hp * 0.7 || heavy : a === 'curse' ? heavy || many > 2 : a === 'mind' || a === 'stab' ? heavy || (thick && many > 1) : thick || many > 1;
        if (go) return k; continue;
      }
      if (GATHER.has(a) && !f.boss && fightT < 1.6 && crowd(n.wide) < Math.min(3, all)) continue;
      if (LONG.has(a) ? heavy || many > 1 : k === 3 ? heavy || many > 2 || (thick && (many > 1 || ripe > 5)) : (thick || many > 1) && !(n.cut && f.weak > 1.5) && !(n.stun && f.open > 1.5)) return k;
    }
    return -1;
  }
  function hop() { // 멀리서 싸우는 쪽은 붙은 적에게서 훌쩍 물러나며 쳐요. 뒤가 막혔으면 비켜서고, 다 막혔으면 그 자리에서 싸워요
    let x = 0, z = 0; for (const o of foes) if (o.alive && o.d < 3.5) { const w = 1 / Math.max(0.5, o.d); x += (me.x - o.x) * w; z += (me.z - o.z) * w; }
    const a0 = Math.atan2(x, z), a = HOP.map((t) => a0 + t).find((b) => safe(me.x + Math.sin(b) * 2.3, me.z + Math.cos(b) * 2.3) && [0.8, 1.6, 2.4, 3.1].every((r) => !world.blocked(me.x + Math.sin(b) * r, me.z + Math.cos(b) * r)));
    if (a === undefined) { hopT = 0.8; return; }
    hopT = 2.4; cd = Math.min(cd, 0.06); shove(me, Math.sin(a) * 2.3, Math.cos(a) * 2.3);
    fx('dust', V(me.x, me.y + 0.05, me.z), { n: 8, size: 0.9 }); snd('swing', { gain: 0.25, rate: 1.5 }); if (me.fig.squash) me.fig.squash(0.6);
  }
  function beat(dt) {
    brake(dt); gait(me, beatT > 0.2 ? 'guard' : 'idle');
    if ((beatT -= dt) > 0 || castT > 0) return;
    if (!bossOn() && ctx.heroHp < stat.hp * HERO.sitAt && !chased(9)) sitDown(); else resume();
  }

  // 피해 하나: 공격력에 k를 곱하고, 강화와 치명타를 얹어요
  function roll(k) {
    const crit = chance(CRIT.odds + stat.crit);
    return gilt.own({ crit, dmg: stat.atk * k * rnd(0.92, 1.1) * (1 + (rage ? rage.atk : 0) + gilt.atk()) * (1 + FLOW.k * (1 + stat.flow) * flowN) * relic.might() * (crit ? CRIT.k + stat.critK : 1) });
  }

  // ───────── 기본 공격: 검은 베고, 독은 손바닥으로 치고, 암기는 던져요. 전직하면 저마다 넓어져요 ─────────
  function basic(f) {
    keg.swing(kit(), f);
    const way = styleOf(), T = gilt.style(STYLE[way]), j = S.job, C = tint(); cd = T.every / (stat.haste + (rage ? rage.haste : 0) + gilt.haste()); gilt.swing(f); if (chance(LEGEND.glove.odds * legendOn('glove'))) cd = 0.1; // 장갑 전설: 바로 한 번 더
    if (way !== 'sword') blowT = 0.34;
    if (WAYS[way]) { guard(WAYS[way].basic, F, f, T); return; }
    if (way === 'sword') swing(f, T);
    else if (way === 'poison') {
      const q = roll(T.dmg); f.due += q.dmg; me.fig.play('palm', { wind: 0.16 }); snd('swing', { gain: 0.45, rate: rnd(0.85, 0.95) });
      const step = clamp(gapOf(f, me) - 1.15, 0, 1); if (step > 0.02) lunge(Math.sin(me.yaw) * step, Math.cos(me.yaw) * step);
      later(0.16, () => {
        f.due = Math.max(0, f.due - q.dmg); const o = ok() && keep(f, 2.9); if (!o) return;
        strike(o, q, { main: true, tox: 1, color: C }); const at = V(o.x, o.y + 0.07, o.z), R = JOB_HIT.mist[j];
        fx('smoke', V(o.x, o.y + 0.9, o.z), { n: 4 + j * 2, color: C }); fx('ring', at, { color: C, size: R * 1.7, secs: 0.32, flat: true }); if (j > 1) fx('splash', at, { color: C, size: 0.9 + j * 0.3, secs: 0.4 });
        for (const e of foes.slice()) if (e !== o && e.alive && e.drop <= 0 && gapOf(e, o) < R) strike(e, { dmg: q.dmg * JOB_HIT.more, crit: false }, { tox: 1, quiet: true });
      });
    } else {
      me.fig.play('throw', { wind: 0.12 }); snd('throw', { gain: 0.5, rate: rnd(0.95, 1.1) });
      const n = JOB_HIT.darts[j] + (rage ? rage.darts : 0), own = gilt.span(0.32 + n * 0.05); for (let i = 0; i < n; i++) later(0.1 + i * 0.05, () => { // 저마다 다른 적에게. 적이 모자라면 남은 것은 같은 적에게 던져요
        const list = ok() ? around(T.from + 0.8, n, f) : []; if (!list.length) return; const again = i >= list.length;
        knife(list[i % list.length], gilt.own(roll(T.dmg * JOB_HIT.dartK[j] * (again ? JOB_HIT.again : 1)), own), { main: !again, quiet: again, color: C, size: 1.55 + j * 0.14 });
      });
    }
  }
  // 날아가서 박히는 것 하나. 닿을 때 피해가 들어가요
  function knife(o, q, opt = EMPTY) {
    o.due += q.dmg; const at = V(o.x, o.y + o.fig.height * 0.62, o.z);
    const p = opt.from || me.fig.palm, s = p.x === undefined ? me : p, secs = opt.blade ? 0.17 : clamp(Math.hypot(at.x - s.x, at.z - s.z) / 26, 0.1, 0.22), color = opt.color || line().color; fx(opt.blade ? 'sword' : 'dart', p, at, { secs, color, size: opt.size || 1 });
    later(secs, () => { o.due = Math.max(0, o.due - q.dmg); if (o.alive && ok()) strike(o, q, opt); });
  }
  // 한 번 베기. 칼이 닿는 때는 여기서 세고, 인형에는 같은 wind를 넘겨서 소리와 그림과 피해가 한순간에 맞아요
  function swing(f, T) {
    const s = swings.find((e) => !e.on); if (!s) return;
    const q = roll(T.dmg), last = f.hp - f.due <= q.dmg;
    const spin = last && (crowd(2.2) > 1 || lastClip === 'slashL'), clip = spin ? 'spin' : lastClip === 'slashR' ? 'slashL' : 'slashR';
    const wind = spin ? HERO.windSpin : last ? HERO.windLast : HERO.wind;
    lastClip = clip; me.fig.play(clip, { wind });
    s.on = true; s.t = wind; s.foe = f; s.q = q; s.last = last; s.clip = clip; f.due += q.dmg; // 이미 날아가고 있는 베기까지 셈해야 마지막 한 방을 알아요
    const dx = f.x - me.x, dz = f.z - me.z, d = Math.hypot(dx, dz) || 1, step = clamp(d - (f.v > 1 ? f.v * wind : 0) - 1.15, 0, 1); // 거리가 남으면 베면서 파고들어요
    if (step > 0.02) lunge((dx / d) * step, (dz / d) * step);
    snd(last ? 'swingBig' : 'swing', { gain: last ? 0.8 : 0.6, rate: rnd(0.95, 1.1) }); if (last) cd += 0.08;
  }
  function runSwings(dt) { src = 1; for (let i = 0; i < swings.length; i++) { const s = swings[i]; if (s.on && (s.t -= dt) <= 0) landHit(s); } src = 0; }
  function landHit(s) {
    let f = s.foe; const q = s.q, spin = s.clip === 'spin'; s.on = false; s.foe = null; f.due = Math.max(0, f.due - q.dmg);
    if (!f.alive || f.d > 2.8 * relic.wide()) f = closest(2.2 * relic.wide());
    if (!f) return;
    const C = tint(), a = me.yaw; strike(f, q, { main: true, big: s.last, clip: s.clip, color: C });
    if (!spin) { fx('slash', V(me.x + Math.sin(a) * 1.05, me.y + 0.85, me.z + Math.cos(a) * 1.05), { angle: slashAngle(s.clip), size: 2 + S.job * 0.45, color: C, secs: 0.2, width: 1.1 + S.job * 0.1 }); if (S.job > 1) fx('crescent', V(me.x, me.y + 0.8, me.z), a, { long: 1.4 + S.job * 0.5, secs: 0.22, color: C, size: 1.4 + S.job * 0.25 }); } // 전직하면 칼바람이 앞으로 뻗어요
    if (spin) fx('ring', V(me.x, me.y + 0.75, me.z), { color: '#fff2cc', size: 2.2, secs: 0.3, flat: true });
    const r = Math.max(spin ? 2.4 : 0, JOB_HIT.wide[S.job]); // 앞에 선 적을 한꺼번에 베어요
    for (const o of foes.slice()) if (o !== f && o.alive && o.drop <= 0 && gapOf(o, me) < r && (spin || Math.abs(angDiff(me.yaw, toward(me, o))) < 1.5)) strike(o, { dmg: q.dmg * JOB_HIT.more, crit: false }, { clip: s.clip, quiet: true });
    if (!spin) return;
    const list = world.props; // 한 바퀴 돌면 옆에 있던 항아리도 깨져요
    if (list) for (let i = 0; i < list.length; i++) { const p = list[i]; if (!p.broken && p.kind === 'jar' && gapOf(me, p) < 1.5) breakProp(i, false); }
  }

  // ───────── 스킬 ─────────
  const point = (k, r) => V(me.x + Math.sin(k) * r, me.y, me.z + Math.cos(k) * r);
  const label = (text, big) => fx('num', overHead(0, 0.45), text, { cls: big ? 'gold big' : 'gold' });
  // n번을 gap초 간격으로. i번째마다 동작을 하고 wind초 뒤에 hit가 불려요
  function chain(n, gap, wind, clip, hit, voice = 'swing') {
    for (let i = 0; i < n; i++) {
      later(i * gap, () => { if (!ok() || (i > 0 && !crowd(7))) return; if (clip) me.fig.play(clip(i), { wind }); snd(voice, { gain: 0.45, rate: rnd(1, 1.2) }); });
      later(i * gap + wind, () => { if (ok()) hit(i); });
    }
    return n * gap + wind;
  }
  function area(r, k, o = EMPTY) { // 둘레의 적을 한꺼번에
    keg.sweep(o.at || me, r);
    let n = 0; for (const f of foes.slice()) if (f.alive && f.drop <= 0 && gapOf(f, o.at || me) < r) { strike(f, roll(k), { ...o, main: n === 0, quiet: n > 1 }); n++; } return n;
  }
  const flip = (i) => (i % 2 ? 'slashL' : 'slashR');
  const lunge = (dx, dz) => { if (act !== 'move' && !peril() && !brawl.bad(me.x + dx, me.z + dz)) shove(me, dx, dz); }; // 치면서 파고들기. 뛰어가거나 붉은 자리에서 나오는 동안에는 안 끌려가고, 보스가 곧 터뜨릴 자리로는 안 들어가요
  const wound = (f, n) => { f.hp -= n; if (f.floor > 0 && f.hp < f.floor) f.hp = f.floor; }; // 피해를 입혀요. floor는 마지막 발악을 앞둔 보스의 체력이 한 번 멈추는 자리예요
  // 스킬 파일(acts_a.js, acts_b.js)이 쓰는 도구 묶음
  const F = {
    ctx, foes, get me() { return me; }, get stat() { return stat; }, get world() { return world; }, get job() { return S.job; },
    ok, later, run, fx, snd, ui, shake, beam, slow: (k, secs) => time.slow(k, secs),
    get wide() { return src === 1 ? relic.wide() * craft.wide() : 1; }, // 놋방울이 넓힌 배수. 줄로 꿰뚫는 기본 공격이 길이와 폭에 곱해요
    gapOf, toward, point, around, closest, keep, crowd, strike, roll, area, knife, taint, chain, flip, shove: (a, dx, dz) => (a === me ? lunge(dx, dz) : shove(a, dx, dz)), slide, freeDir, buff, mend,
    clearTo: (x, z) => nav.clear(me.x, me.z, x, z, 0), blocked: (x, z) => world.blocked(x, z), ground: (x, z) => world.groundY(x, z),
    ahead, angle: slashAngle, get rage() { return rage; }, addCoin: (n) => { const st = stageNow(); addCoin(n * 0.4 * foeStats(st.foes[0], foeLv(st), st.zone, st.K).coin, true); }, // addCoin: 지금 스테이지의 졸개가 주는 은자를 1로 쳐요
  };
  const pal = makeMate(F, { newActor, setLoop, gait, put, turnTo, speedTo, glide, drift, keepOff, shoo, panOf, boss: () => boss, aimed: () => foe, resting: () => act === 'sit', clock: () => clock, owed: () => owed, dropBlow, dropSlam, dropTraps, halt: (secs) => brawl.halt(secs) }); // 데리고 다니는 동료
  // 사냥의 박자: 대두목, 연속 처치 구슬, 일망타진의 몫, 비석과 폭풍, 소굴의 물결, 재주를 부리는 졸개. 움직임은 hunt_run.js에, 숫자는 hunt.js에 있어요
  const hunt = makeHunt(F, {
    newActor, setLoop, gait, put, turnTo, speedTo, glide, panOf, beside, front, dropSlam, hurtHero, dropGear, onScreen, flowUp, newPath, inBlow, banish, eyes,
    disc: (...a) => discAt(...a), strip: (...a) => stripAt(...a), blowOf: (...a) => blowOf(...a), find: (x, z, out) => nav.find(me.x, me.z, x, z, out),
    safe, brush, most: (n, low) => relic.most(n, low), pack: (n) => relic.pack(n), // most와 pack: 벌집 향낭이 늘리는 수
    free: () => hunting() && !arena.on && !inYard() && !bossOn() && !(boss && boss.state !== 'stand') && !truce && since > 4 && act !== 'down' && goal.kind !== 'pad', // 마음 놓고 사냥하는 동안인지. 새 일은 이때만 벌어져요
    truce: () => truce, clock: () => clock, linger(secs) { linger = clock + secs; }, rouse: (f) => rouse(f), able: () => act !== 'down', id: () => seq++, chip: (m) => CHIP[m] || CHIP.wood, clips: (w) => CLIPS[w] || CLIPS.none,
    hold: () => thief.on(), gold: () => thief.golden(), // 황금 도적이 나와 있거나 황금 시간인지
    exp(y, big) { bag += y; if (big) { bagT = 0; expAt = -9; expK = big; } }, // big이면 얻은 만큼을 그 크기로 바로 띄워요
    unspot(x, z) { if (!goal.auto || goal.kind !== 'spot' || Math.hypot(goal.x - x, goal.z - z) > 1.6) return; if (act === 'move') rest(0); else clearGoal(); }, // 가던 데에 더는 볼일이 없어요
  });
  // 황금 도적과 황금 시간. 움직임은 thief_run.js에, 숫자는 thief.js에 있어요
  const thief = makeThief(F, {
    newActor, setLoop, put, turnTo, speedTo, glide, drift, keepOff, panOf, beside, dropGear, onScreen, flowUp, newPath, eyes, find: (x, z, out) => nav.find(me.x, me.z, x, z, out), tox: (f, dt) => toxStep(f, dt),
    free: () => hunt.free(), busy: () => hunt.busy(), swollen: () => hunt.swollen(), waveNo: () => hunt.waveNo(), wake: () => hunt.wake(), clashing: () => act === 'fight',
    truce: () => truce, clock: () => clock, linger(secs) { linger = clock + secs; }, able: () => act !== 'down', id: () => seq++, pace: () => HERO.run * stat.move, chase: (f) => chase(f), dash() { const f = thief.foe(); zip.ask = !!f && gapOf(f, me) >= reach(); },
    drop(f) { const i = foes.indexOf(f); if (i >= 0) removeFoe(i); }, arts: (d) => TURNS.find((k) => cool[k] <= 0 && d < skillOf(k).n.r + 0.2 && (skillOf(k).n.stun || GATHER.has(kinOf(k)))), // arts: 모으거나 기절시키는 스킬 가운데 지금 닿는 것
  });
  const brawl = makeBrawl({ // 보스의 큰 기술과 무력화와 마지막 발악(boss_run.js). 무엇을 쓰는지는 boss_kit.js에 있어요
    get me() { return me; }, get world() { return world; }, get scene() { return ctx.scene; }, fx, ui, snd, shake, toward, gapOf, panOf, turnTo, speedTo, glide, setLoop, near: BOSS.from, clock: () => clock, up: () => act !== 'down', byHand: () => handT > 0,
    clear: (ax, az, bx, bz) => nav.clear(ax, az, bx, bz, 0), color: (D) => EL[D.el] || '#ffb48a', pace: () => HERO.run * stat.move, from: () => kit().from, hurt: (b, atk) => hurtHero(b, atk, true), refill: () => cool.fill(0), cut: (b) => dropBlow(b), slow: (k, secs) => time.slow(k, secs), dash: (x, z, dt) => sidestep(x, z, dt),
    nick: closeCall,
  });
  function closeCall() { me.fig.flash('#dff1ff', 0.22); fx('glint', me.fig.chest, { secs: 0.34, size: 1, color: '#dff1ff' }); snd('cue', { gain: 0.45, rate: 1.9 }); time.slow(BRAWL.slow[0], BRAWL.slow[1]); } // 다 차기 바로 앞에 손으로 빠져나왔어요
  function brush(h) { const now = inBlow(h); if (h.on && !now && h.t > 0 && h.t <= BRAWL.close && handT > 0 && clock > nickAt) { nickAt = clock + 0.6; closeCall(); } h.on = now; } // 우두머리와 정예의 붉은 자리에서도 같아요
  // 고유 무기(무기 칸의 전설부터). 터질 때를 여기서 세고, 그림과 피해는 uniq_run.js가 내요
  const uniq = makeUniq(F);
  const relic = makeRelic(F, { newActor, setLoop, gait, put, turnTo, speedTo, glide, drift, keepOff, uniq, cool, dropGear, clock: () => clock, stage: stageNow, base: () => STYLE[styleOf()].from }); // 지닌 지역 보물이 하는 일
  const soul = makeSoul(F, { stage: stageNow, clock: () => clock, fighting: () => act === 'fight', foe: () => foe }); // 무기 혼과 합일
  const craft = makeCraft(F, { tint, way: styleOf, tox: TOX, hitch, drop: dropSlam, firm: (f) => hunt.firm(f) }); // 기본 공격이 쌓고 스킬이 터뜨리는 것(craft.js)
  const calmNow = () => hunting() && !arena.on && !inYard() && !bossOn() && !owed && !(boss && boss.state !== 'stand') && !truce && act !== 'down' && goal.kind !== 'pad'; // 첫 걸음을 불러와도 되는 때
  const lay = (got) => { const p = front(me, 1.5); dropGear(p.x, world.groundY(p.x, p.z), p.z, got, true, 0.4); return true; }; // 주인공 앞에 떨궈요
  const first = makeFirst({ // 처음 10분(first.js)이 들판에서 하는 일
    now: stageNow, strong: () => power() >= STAGES[0].need, rival: () => { rivalT = 0; return true; },
    blade: (k) => lay(giveGear('sword', stageNow(), 2, k, (S.gear.sword.o || []).some((q) => q[0] === 'fire') ? 'ice' : 'fire')),
    help: () => lay(giveGear(['robe', 'glove', 'hat', 'shoe', 'charm'].filter((k) => !S.bag.some((it) => it.k === k && it.n)).sort((a, b) => S.gear[a].p - S.gear[b].p)[0] || 'robe', stageNow(), 2, 1.15)),
    uniq: (i) => lay(giveGear('sword', STAGES[i], 4, 1.05)),
    fling(n, r) { later(0.26, () => { let k = 0; for (const f of foes.slice().sort((a, b) => a.d - b.d)) { if (k >= n || !f.alive || f.drop > 0 || f.boss || f.big || f.rich || gapOf(f, me) > r) continue; k++; strike(f, { dmg: f.max * 3, crit: false }, { main: k < 3, big: true, blunt: true, quiet: k > 2 }); } }); }, // 가까운 몇이 한꺼번에 날아가요
  });
  const wideN = (n) => { const w = relic.wide(); if (w <= 1) return n; const o = { ...n }; for (const k of ['r', 'wide', 'long']) if (o[k] > 0) o[k] *= w; return o; }; // 놋방울이 넓힌 스킬의 숫자
  let uq = null, uqT = 0, uqAt = 0, uqN = 0; // 낀 무기 { u, k: 등급의 배수 }, 몇 초마다 터지는 것의 남은 초, 다시 터질 수 있는 때, 여태 친 수
  function uqSet() { const g = S.gear.sword, i = uniqOf('sword', g), u = i < 0 ? null : UNIQ[i]; if (!u) uq = null; else if (uq && uq.u === u) uq.k = legK(g.g); else { uq = { u, k: legK(g.g) }; uqT = 1.2; uqAt = 0; uqN = 0; } }
  function proc(on, f) { // on에 맞는 때가 됐는지 보고, 됐으면 다음 순간에 터뜨려요
    if (!uq || uq.u.on !== on) return; const { u, k } = uq;
    if (on === 'every') { if (++uqN < u.v) return; uqN = 0; } else if (clock < uqAt || ((on === 'hit' || on === 'kill') && !chance(u.v))) return; else uqAt = clock + (on === 'crit' || on === 'skill' ? u.v : 0.2);
    later(0.03, () => { if (ok()) soul.worn(u, f, k); });
  }
  function uqStep(dt) { if (!uq || uq.u.on !== 'time' || act !== 'fight' || !foe || !foe.alive || (uqT -= dt) > 0) return; uqT = soul.worn(uq.u, foe, uq.k) === false ? 0.5 : uq.u.v; }
  const coolOf = (k) => skillOf(k).cool * (1 - Math.min(0.5, stat.cool + LEGEND.hat.v * legendOn('hat'))) * gilt.cool(k); // 줄어든 재사용 시간. 많아야 절반
  // 장비의 금빛 줄과 강화의 마디(gear_run.js)
  const gilt = makeGilt(F, { cool, casting: () => castT > 0, calm: (k) => kinOf(k) === 'rage', again: (k, f, m) => guard(DO[skillOf(k).act] || DO.cuts, f, gilt.num(k, numOf(k)), powOf(k) * m), label, over: () => overHead(0, 0.5) });
  const keg = makeProps(F, { // 사냥터의 터지는 물건(prop.js). 표시는 여기저기서 하고, 터지는 것은 keg.step 안에서만 해요
    clock: () => clock, stage: stageNow, rouse, dropSlam, firm: (f) => hunt.firm(f), seen: onScreen, busy: () => bossOn() || act === 'meet' || owed, crit: () => CRIT.k + stat.critK, finish: (f) => { hits++; finish(f, 0, 0); }, clear: (ax, az, bx, bz) => nav.clear(ax, az, bx, bz, 0),
    slow: () => { if (FLING.on && !owed && clock - mowAt > FLING.again) { mowAt = slowAt = clock; time.slow(FLING.slow[0], FLING.slow[1]); } }, // 한꺼번에 많이 잡았을 때의 느려짐을 같이 써요
    path: (a, b) => { const p = newPath(); nav.find(a.x, a.z, b.x, b.z, p); const list = [{ x: a.x, z: a.z }]; for (let i = 0; i < p.n; i++) list.push({ x: p.x[i], z: p.z[i] }); return list; },
    pack: (x, z) => { const keep = brood; brood = { st: stageNow(), spot: { x, z }, n: 5, i: 0, a: rnd(TAU), lead: null }; while (brood) spawn(); brood = keep; }, // 시험 주소에서만
  });
  const DO = {
    cuts: (f, n, p) => chain(n.hits, 0.14, 0.09, flip, (i) => { const o = keep(f, n.r + 0.8); if (!o) return; strike(o, roll(n.k * p), { main: true, big: i === n.hits - 1, clip: flip(i), color: '#bfe4ff' }); for (const e of ahead(n.r + 0.5, o)) strike(e, roll(n.k * p), { quiet: true }); fx('slash', V(me.x + Math.sin(me.yaw), me.y + 0.85, me.z + Math.cos(me.yaw)), { angle: slashAngle(flip(i)), size: 2.8, color: '#bfe4ff', secs: 0.22, width: 1.3 }); }),
    bloom: (f, n, p) => { // 꽃잎처럼 번지는 베기
      const C = '#ffc4d4'; fx('petals', V(me.x, me.y + 0.9, me.z), { n: 8 + n.hits * 2, r: n.wide, secs: 0.6 + n.hits * 0.08, color: C }); fx('ring', V(me.x, me.y + 0.08, me.z), { color: C, size: n.wide * 1.6, secs: 0.6, flat: true });
      return chain(n.hits, 0.1, 0.08, (i) => (i === n.hits - 1 ? 'spin' : flip(i)), (i) => {
        const a = (i / n.hits) * TAU, at = point(a, n.wide * 0.55); fx('slash', at.setY(me.y + 0.9), { angle: a, size: 2.4, color: C, secs: 0.3 }); fx('spark', at, { n: 5, color: C, power: 0.7 });
        area(n.wide, n.k * p, { clip: flip(i), color: C, big: i === n.hits - 1 }); if (i === n.hits - 1) { shake(0.02); snd('swingBig', { gain: 0.7 }); }
      });
    },
    wave: (f, n, p) => { // 앞으로 날아가는 초승달
      me.fig.play('slashR', { wind: 0.14, hold: 0.12 }); snd('swingBig', { gain: 0.75 }); const cut = new Set();
      later(0.14, () => {
        if (!ok()) return; const yaw = me.yaw, x = me.x, z = me.z, y = me.y + 0.8; shake(0.012); fx('crescent', V(x, y, z), yaw, { long: n.long, secs: 0.34, color: '#bfe4ff', size: 2.6 });
        for (let s = 0; s < 7; s++) later(s * 0.045, () => {
          if (!ok()) return; const r = 0.8 + (n.long * s) / 6, at = V(x + Math.sin(yaw) * r, y, z + Math.cos(yaw) * r);
          for (const o of foes.slice()) if (o.alive && o.drop <= 0 && !cut.has(o) && Math.hypot(o.x - at.x, o.z - at.z) < n.wide + 0.4) { cut.add(o); strike(o, roll(n.k * p), { main: true, big: true, clip: 'slashR', color: '#bfe4ff' }); }
        });
      });
      return 0.42;
    },
    fly: (f, n, p) => { // 머리 위에 뜬 검이 차례로 날아가요
      me.fig.play('cheer', { wind: 0.2, hold: 0.3 }); snd('draw', { gain: 0.7 });
      for (let i = 0; i < n.hits; i++) later(0.16 + i * 0.07, () => {
        if (!ok()) return; const list = around(n.r + 0.6, 6, f), o = list[i % Math.max(1, list.length)]; if (!o) return;
        const side = (i % 2 ? 1 : -1) * (0.35 + 0.2 * Math.floor(i / 2)); snd('swing', { gain: 0.4, rate: 1.4 });
        knife(o, roll(n.k * p), { main: true, big: i === n.hits - 1, color: '#d8efff', size: 1 + S.job * 0.15, blade: true, from: V(me.x + Math.cos(me.yaw) * side, me.y + 2.5, me.z - Math.sin(me.yaw) * side) });
      });
      return 0.3 + n.hits * 0.07;
    },
    needles: (f, n, p) => chain(n.hits, 0.11, 0.08, () => 'throw', () => { const o = keep(f, n.r + 0.8); if (o) knife(o, roll(n.k * p), { main: true, tox: n.tox, color: TOXIC }); }, 'throw'),
    palm: (f, n, p) => {
      me.fig.play('palm', { wind: 0.2, hold: 0.16 }); snd('palm', { gain: 0.9 }); const d = clamp(gapOf(f, me) - 1.2, 0, 1.2); lunge(Math.sin(me.yaw) * d, Math.cos(me.yaw) * d);
      later(0.2, () => { const o = ok() && keep(f, n.r + 1.2); if (!o) return; const at = V(o.x, o.y + 0.08, o.z); fx('ring', at, { color: TOXIC, size: n.wide * 2, secs: 0.45, flat: true }); fx('splash', at, { color: TOXIC, size: n.wide, secs: 0.5 }); fx('smoke', V(o.x, o.y + 0.8, o.z), { n: 16, color: '#8fd05a' }); shake(0.024); area(n.wide, n.k * p, { at: { x: o.x, z: o.z }, tox: n.tox, big: true, color: TOXIC }); });
      return 0.46;
    },
    knives: (f, n, p) => chain(n.hits, 0.09, 0.07, () => 'throw', (i) => { const list = around(n.r + 0.6, 3, f), o = list[i % Math.max(1, list.length)]; if (o) knife(o, roll(n.k * p), { main: true, big: i === n.hits - 1, color: GOLD }); }, 'throw'),
    flurry: (f, n, p) => chain(n.hits, 0.08, 0.06, (i) => (i === n.hits - 1 ? 'spin' : flip(i)), (i) => { const o = keep(f, 3.3); if (o) { strike(o, roll(n.k * p), { main: true, big: i === n.hits - 1, clip: flip(i), color: '#bfe4ff' }); fx('impact', V(o.x, o.y + o.fig.height * rnd(0.4, 0.75), o.z), { color: '#e8f6ff', size: 1.3 }); for (const e of ahead(n.r + 0.6, o)) strike(e, roll(n.k * p), { quiet: true }); if (i % 4 === 3) shake(0.014); } }),
    burst: (f, n, p) => { // 칼을 뽑아 둘레를 쓸어요
      me.fig.play('draw', { wind: 0.14, hold: 0.3 }); snd('draw', { gain: 0.9 }); time.slow(0.45, 0.12);
      later(0.14, () => { if (!ok()) return; snd('swingBig', { gain: 0.9 }); shake(0.035); fx('ring', V(me.x, me.y + 0.7, me.z), { color: '#dff1ff', size: n.wide * 2.1, secs: 0.45, flat: true }); fx('vortex', V(me.x, me.y + 0.05, me.z), { r: n.wide, secs: 0.2 + n.hits * 0.055, color: '#dff1ff', turns: 1 + S.job * 0.5 }); });
      for (let i = 0; i < n.hits; i++) later(0.16 + i * 0.055, () => { if (!ok()) return; const a = i * 2.4; fx('slash', point(a, n.wide * rnd(0.3, 0.75)).setY(me.y + rnd(0.6, 1.2)), { angle: a, size: 3.2, color: '#dff1ff', secs: 0.2, width: 1.2 }); area(n.wide, n.k * p, { color: '#dff1ff', big: i === n.hits - 1 }); });
      return 0.3 + n.hits * 0.055;
    },
    storm: (f, n, p) => { // 회오리 하나가 적을 따라다니며 베어요
      const C = n.c || tint(), at = V(me.x + Math.sin(me.yaw) * 1.2, me.y + 0.07, me.z + Math.cos(me.yaw) * 1.2), gap = n.secs / n.hits; me.fig.play('spin', { wind: 0.16, hold: 0.1 }); snd('whirl', { gain: 0.9 }); let i = 0, next = 0.16;
      run(n.secs + 0.2, (t, dt) => {
        if (!ok()) return; let to = null, bd = 9; for (const o of foes) if (o.alive && o.drop <= 0 && o.mode !== 'idle') { const d = Math.hypot(o.x - at.x, o.z - at.z); if (d < bd) { bd = d; to = o; } }
        if (to && bd > 0.2) { const s = Math.min(1, (4.2 * dt) / bd); at.x += (to.x - at.x) * s; at.z += (to.z - at.z) * s; at.y = world.groundY(at.x, at.z) + 0.07; }
        if (t < next || i >= n.hits) return; next += gap; const last = ++i === n.hits; fx('vortex', at.clone(), { r: n.wide, secs: gap * 1.7, color: C, turns: 1.8 }); fx('ring', at.clone(), { color: C, size: n.wide * 1.9, secs: 0.3, flat: true }); if (i % 2) { fx('dust', at.clone(), { n: 7, size: 1.2 }); snd('swing', { gain: 0.35, rate: 1.3 }); }
        area(n.wide, n.k * p, { at: { x: at.x, z: at.z }, color: C, big: last, tox: n.tox }); for (const o of foes) if (o.alive && !o.boss && !o.big && o.drop <= 0) { const d = Math.hypot(o.x - at.x, o.z - at.z); if (d > 0.5 && d < n.wide + 1.4) shove(o, ((at.x - o.x) / d) * 0.35, ((at.z - o.z) / d) * 0.35); } // 가운데로 빨려 들어가요
      });
      return 0.45;
    },
    ...makeActsA(F), ...makeActsB(F), ...makeActsC(F), ...Object.assign({}, ...WAY_LIST.map((w) => w.acts(F))),
  };
  // 강화 스킬: 몇 초 동안 atk 공격력, haste 공격 속도, darts 더 던지는 단검, cut 덜 받는 피해, tox 곁의 적에게 퍼지는 중독
  function buff(b) { rageOff(); rage = { ...b, t: b.secs, tick: 0, aura: fx('aura', me.fig.root, { color: b.color, r: 1 }) }; }
  function rageOff() { if (rage && rage.aura && rage.aura.stop) rage.aura.stop(); rage = null; }
  function rageStep(dt) {
    if (!rage) return; if ((rage.t -= dt) <= 0) { rageOff(); return; } if ((rage.tick -= dt) > 0) return; rage.tick = 0.5;
    fx('ring', V(me.x, me.y + 0.06, me.z), { color: rage.color, size: rage.tox ? 6.4 : 1.9, secs: 0.45, flat: true }); if (rage.tox) for (const o of foes) if (o.alive && gapOf(o, me) < 3.4) taint(o, rage.tox);
  }
  function mend(k, color) { const n = stat.hp * k; ctx.heroHp = Math.min(stat.hp, ctx.heroHp + n); fx('num', overHead(), `+${fmtNum(n)}`, { cls: 'heal big' }); fx('burst', V(me.x, me.y + 0.05, me.z), { color, size: 2, secs: 0.6 }); snd('level', { gain: 0.35, rate: 1.2 }); }
  function cast(k, f) {
    src = 2; relic.pre(k, f); const m = skillOf(k), big = k === 3, C = m.n.c || tint(); order = -1; cool[k] = coolOf(k); label(m.name, big); first.cast();
    keg.cast(wideN(numOf(k)), f);
    fx('ring', V(me.x, me.y + 0.06, me.z), { color: C, size: big ? 3.2 : 1.8, secs: big ? 0.6 : 0.35, flat: true });
    if (big) { beam(C, 0.8, 0.8); fx('burst', V(me.x, me.y + 0.05, me.z), { color: C, size: 2.6 + S.job * 0.5 }); snd('ult', { gain: 0.9 }); buzz(22); } else snd('skill', { gain: 0.5 });
    const nth = tie.use(k), up = gilt.up(k) * linked(nth); deep = nth < 4 ? 1 : bossOn() && loose(boss) ? 3 : 2;
    const t = guard(DO[m.act] || DO.cuts, f, gilt.num(k, wideN(numOf(k))), powOf(k) * up) || 0.4, ends = m.fins; if (uq) later(0.25, () => proc('skill', f)); soul.cast(f);
    if (ends) ends.forEach((e, i) => later(t + 0.02 + i * 0.5, () => { const o = ok() && (keep(f, 8) || f); if (!o) return; fx('ring', V(me.x, me.y + 0.06, me.z), { color: i ? e.n.c : GOLD, size: 3 + i, secs: 0.4, flat: true }); snd('cue', { gain: 0.5, rate: 1.4 + i * 0.15 }); guard(DO[e.act] || DO.cuts, o, wideN(e.n), endPow(k) * up); })); // 진화한 스킬의 마무리. 진화할 때마다 하나씩 더 이어져요
    castT = t + (ends ? 0.3 : 0.05) + gilt.cast(k, f, t, up); cd = Math.max(cd, castT); src = 0; relic.cast(k, f);
    craft.skill(k, f, nth); // 쌓인 것을 터뜨려요
    if (nth > 3) later(t + CHAIN.end.wait, () => { if (!pal.join(C, (name) => finale(C, name))) finale(C); }); deep = 0; // 동료와 같이 치면 그 순간에 터져요
  }
  // ───────── 연계(숫자는 combo.js) ─────────
  function linked(nth) { // nth번째로 이었어요. 그만큼 곱할 값을 돌려줘요
    if (nth < 2) return 1; const L = LINK_LOOK[nth - 1]; snd('link', { gain: 0.5 + nth * 0.1, rate: LINK_NOTE[nth - 1] });
    if (L) fx('num', overHead(0, 0.95), `연계 ${nth}`, { cls: 'gold big', ...L }); return 1 + CHAIN.add[nth - 1];
  }
  const loose = (b) => b.stunT > 0 || b.open > 0 || brawl.weak; // 보스가 기절했거나 틈을 보였는지. 빈틈, 무력화, 탈진도 그래요
  function finale(C, duet = '') { // 넷을 다 이은 마무리: 둘레가 한꺼번에 터지고 졸개는 바깥으로 날아가요
    if (!ok()) return; const E = CHAIN.end, at = V(me.x, me.y + 0.06, me.z), N = view.low ? 4 : 8, p = E.k * endPow(); let n = 0; slowAt = clock; if (!owed) time.slow(E.slow[0], E.slow[1]); // 먼저 느려져요. 이 한 방에 보스가 쓰러지면 승리의 느려짐이 이겨요
    keg.sweep(me, E.r);
    fx('burst', at, { color: C, size: 5.5, secs: 0.7 }); fx('ring', at, { color: C, size: E.r * 2, secs: 0.45, flat: true }); fx('ring', V(me.x, me.y + 0.8, me.z), { color: '#fff6dd', size: E.r * 1.3, secs: 0.3, flat: true });
    for (let i = 0, a = me.yaw; i < N; i++, a += TAU / N) fx('crescent', V(me.x, me.y + 0.7, me.z), a, { long: E.r, secs: 0.3, color: C, size: 1.9 });
    fx('word', duet || '연계 4', { p: overHead(0, 1.9), cls: 'gold big', secs: 0.55 }); snd('boom', { gain: 0.8, rate: 1.15 }); snd('link', { gain: 1, rate: 2 }); shake(0.03); buzz(30);
    for (const f of foes.slice()) {
      if (!f.alive || f.drop > 0 || gapOf(f, me) > E.r) continue; strike(f, roll(p), { main: n < 6, big: true, blunt: true, quiet: n > 2, color: C }); n++;
      if (!f.alive || f.boss) continue; const a = toward(me, f), k = f.big || f.rich ? 0.4 : 1; shove(f, Math.sin(a) * E.push * k, Math.cos(a) * E.push * k); if (k === 1) f.hurt = Math.max(f.hurt, E.stun);
    }
  }
  function press(k) { // 단추나 글쇠로 스킬 쓰기. 멀면 다가가서 써요
    if (!active || !me || ctx.mode !== 'field' || act === 'down' || act === 'meet' || !(cool[k] <= 0)) return false;
    let f = act === 'fight' && foe && foe.alive ? foe : bossOn() ? boss : null;
    if (!f) { let bd = 9; for (const o of foes) if (o.alive && o.drop <= 0 && o.d < bd && eyes(o)) { bd = o.d; f = o; } }
    if (!f) { ui('toast', '가까운 적이 없습니다'); return false; }
    if (act === 'sit') standUp(); if (act !== 'fight') { clearGoal(); startFight(f); }
    order = k; orderT = 3; return true;
  }

  // 칼이 지나가는 쪽을 화면 각도로. slashR은 오른쪽 위에서 왼쪽 아래로, slashL은 그 반대로 그어요
  function slashAngle(clip) {
    let a = Math.atan2(Math.sin(me.yaw) * 0.67, Math.cos(me.yaw)); if (clip === 'slashL') a += Math.PI;
    return a + (Math.cos(a) < 0 ? 0.42 : -0.42) + rnd(-0.18, 0.18);
  }
  // 맞히기. o: by 동료가 때린 것(mate.js), main 큰 그림을 그릴지, big 큰 한 방, clip 벤 쪽, color 색, tox 중독, stun 기절 초, open·openK 받는 피해가 느는 초와 몫, quiet 소리 없이, zap 전설 효과가 때린 것(또 번지지 않게)
  function strike(f, q, o = EMPTY) {
    if (!f.alive || f.drop > 0) return;
    q = keg.hit(f, q, o);
    const at = o.via || o.by || me, dx = f.x - at.x, dz = f.z - at.z, d = Math.hypot(dx, dz) || 1, nx = dx / d, nz = dz / d, h = f.fig.height; // via: 날아온 적이 친 쪽
    const rich = f.boss && !o.by && !o.zap && (deep > 2 || (deep > 1 && loose(f))); if (rich) q = { ...q, dmg: q.dmg * (1 + CHAIN.weak) };
    if (!f.boss && f.mode !== 'come') rouse(f);
    const wall = f.shield > 0 ? hunt.block(f, at) : 1, dmg = q.dmg * wall * (f.open > 0 ? 1 + f.openK : 1) * (f.boss || f.big ? 1 + stat.boss : 1) * gilt.hunt(f, q, o) * (f.soak || 1); wound(f, dmg); if (stat.el && !o.zap && clock > (f.elAt || 0)) { f.elAt = clock + 0.25; wound(f, charge(f)); } if (!o.by) { combo++; comboT = 1.2; }
    const tox = (o.tox || 0) + (rage && rage.tox && !o.zap ? 1 : 0); if (tox) { f.psn = Math.min(TOX.max[S.job], (f.psn || 0) + tox); f.psnL = TOX.secs; }
    if (relic.hit(f, q, o, src)) f.hp = 0; // 지닌 보물이 하는 일. 참이면 그대로 쓰러져요
    soul.hit(f, q, o); // 얹은 혼이 때릴 때 하는 일
    const dead = f.hp <= 0, was = f.crack, pan = panOf(f), nth = ++hits;
    if (nth < 7 || dead) fx('chips', P.set(f.x - nx * 0.12, f.y + h * 0.84, f.z - nz * 0.12), { n: dead ? (nth < 5 ? 14 : 6) : o.main ? 6 : 3, color: f.chip, power: dead ? 1.5 : 0.9 });
    if (o.main && o.blunt) fx('impact', P.set(f.x - nx * 0.25, f.y + h * 0.62, f.z - nz * 0.25), { color: o.color || '#fff6dd', size: o.big ? 1.3 : 0.9, secs: 0.16 }); // 주먹은 벤 자국이 남지 않아요
    else if (o.main) fx('slash', P.set(f.x - nx * 0.25, f.y + h * 0.62, f.z - nz * 0.25), { angle: slashAngle(o.clip), size: o.big ? 2.4 : 1.6, color: o.color || (o.big ? '#ffe9b8' : '#fff6dd'), secs: o.big ? 0.28 : 0.2, width: o.big ? 1.4 : 1 });
    fx('num', V(f.x - (o.by ? 0.45 : 0), f.y + h + 0.16, f.z), '', { cls: o.by ? (o.big ? 'mate big' : 'mate') : q.crit ? 'crit' : dead || o.big ? 'big' : '', key: f, val: Math.max(1, dmg), soft: nth > 10 && !dead && !q.crit, ...(rich ? GILT : EMPTY) });
    if (!o.quiet || (dead && nth < 4)) snd(dead || o.big ? 'hitBig' : 'hit', { gain: o.main ? 0.68 : 0.36, rate: 1 + Math.min(combo, 8) * 0.02 + rnd(-0.03, 0.03), pan });
    gilt.hit(f, q, o);
    craft.hit(f, q, o, src, dead); // 기본 공격이 쌓는 것
    if (uq && o.main && !o.zap) proc(q.crit && uq.u.on === 'crit' ? 'crit' : uq.u.on === 'every' ? 'every' : 'hit', f);
    if (dead) { const was = deep, fly = o.flung || (was || dmg > f.max * FLING.over ? 1 : 0); deep = 0; finish(f, nx, nz, fly); deep = was; return; } // fly: 세게 맞아 쓰러져서 날아가요. 2면 날아온 적에게 맞은 거예요
    f.crack = clamp(1 - f.hp / f.max, 0, 1); f.fig.crack(f.crack);
    if (was < 0.5 && f.crack >= 0.5) snd('crack', { gain: 0.45, rate: rnd(0.95, 1.08), pan });
    if (o.main && o.big && !o.zap) { hitch(0.3, 0.05); shake(0.014); } else if (o.main && q.crit) shake(0.008);
    if (!(f.iced > clock)) f.fig.flash('#ffe6bd', 0.09); // 얼음 구슬에 언 적은 푸른빛 그대로
    if (o.open) { f.open = o.open; f.openK = o.openK; }
    if (o.star) fx('impact', V(f.x, f.y + h * 0.6, f.z), { color: '#fff0a8', size: 1.6 });
    if (o.stun && !(f.dae && hunt.firm(f)) && !(f.boss && brawl.stun())) { f.stunT = Math.max(f.stunT || 0, o.stun * (f.boss || f.dae ? BOSS.stun : f.big ? 0.6 : 1)); dropSlam(f); fx('num', V(f.x, f.y + h + 0.5, f.z), '기절', { cls: 'gold' }); if (f.boss) dropBlow(f); }
    if (f.thief) { thief.struck(f); return; } // 황금 도적은 잠깐 휘청이고 다시 달아나요
    if (f.boss || f.dae || wall < 1) return; // 보스와 대두목은 밀리거나 움찔하지 않고, 방패로 막은 것도 그래요
    if (f.big || f.rich) { if (o.big && !f.blow) { f.fig.play('hit', { wind: 0.05 }); shove(f, nx * FOE.push * 0.5, nz * FOE.push * 0.5); f.hurt = 0.08; } return; } // 정예와 우두머리는 큰 한 방에만 움찔해요
    f.fig.play('hit', { wind: 0.05 }); shove(f, nx * FOE.push, nz * FOE.push);
    f.hurt = FOE.stun; f.hit = 0; f.busy = 0; f.cd = Math.max(f.cd, 0.02); f.cast = 0; if (f.blow && f.blow.light) dropSlam(f); // 치려던 것도 끊겨요. 쏘거나 들이받거나 낫게 하려던 것도요
  }
  // 장비의 속성: 맞힐 때 속성 피해가 더 들어가요. 화염은 불태우고, 냉기는 느리게 하고, 번개는 곁의 둘에게 튀고, 맹독은 중독시켜요
  function charge(f) {
    let sum = 0; const h = f.fig.height, show = hits < 9;
    for (const [id, v] of stat.els) {
      const q = stat.atk * v * rnd(0.9, 1.1) * (f.soak || 1), C = ELM[id].color; sum += q; fx('num', V(f.x + 0.5, f.y + h * 0.55, f.z), '', { cls: id, key: f, val: Math.max(1, q), soft: !show });
      if (id === 'fire') { f.burn = 3; f.burnQ = q * 0.25; if (show) fx('spark', V(f.x, f.y + h * 0.6, f.z), { n: 5, color: C, power: 0.7 }); }
      else if (id === 'ice') { f.cold = 1.6; if (show) fx('impact', V(f.x, f.y + h * 0.5, f.z), { color: C, size: 1.2 }); }
      else if (id === 'venom') { taint(f, 1); if (show) fx('smoke', V(f.x, f.y + h * 0.6, f.z), { n: 3, color: C }); }
      else if (clock > boltAt) {
        boltAt = clock + 0.12; let n = 0; const x = f.x, y = f.y + 1, z = f.z;
        for (const o of foes) if (n < 2 && o !== f && o.alive && o.drop <= 0 && gapOf(o, f) < 3.6) { n++; later(0.05 * n, () => { if (!ok() || !o.alive) return; fx('bolt', V(x, y, z), V(o.x, o.y + 1, o.z), { color: C, secs: 0.18 }); strike(o, { dmg: q * 0.6, crit: false }, { zap: true, quiet: true, color: C }); }); }
        if (n) snd('zap', { gain: 0.25 });
      }
    }
    return sum;
  }
  function pop(x, y, z, pow) { // 옷 전설: 처치한 적이 터져요
    if (!ok()) return; const R = LEGEND.robe.r, at = V(x, y + 0.07, z), C = '#ff9a4a'; fx('ring', at, { color: C, size: R * 2, secs: 0.35, flat: true }); fx('splash', at, { color: C, size: R, secs: 0.4 }); snd('boom', { gain: 0.35, rate: 1.4 });
    area(R, LEGEND.robe.k * Math.max(1, legendOn('robe')), { at: { x, z }, color: C, zap: true, pow });
  }
  function taint(f, n) { if (!f.alive || f.drop > 0) return; f.psn = Math.min(TOX.max[S.job], (f.psn || 0) + n); f.psnL = TOX.secs; if (!f.boss && f.mode === 'idle') rouse(f); }
  function spill(f, n) { // 중독된 적이 쓰러지면 독이 터져 곁으로 옮겨붙어요
    const r = 2.4 + S.job * 0.4; fx('splash', V(f.x, f.y + 0.08, f.z), { color: TOXIC, size: r * 0.8, secs: 0.45 }); fx('smoke', V(f.x, f.y + 0.6, f.z), { n: 9, color: '#8fd05a' });
    for (const o of foes) if (o !== f && o.alive && gapOf(o, f) < r) taint(o, Math.max(2, Math.ceil(n / 2)));
  }
  function toxStep(f, dt) { // 중독과 불은 저절로 깎여요
    if (f.burn > 0 && f.alive) { f.burn -= dt; if ((f.burnT = (f.burnT || 0) - dt) <= 0) { f.burnT = 0.5; wound(f, f.burnQ); fx('spark', V(f.x, f.y + f.fig.height * 0.7, f.z), { n: 4, color: ELM.fire.color, power: 0.6 }); if (f.hp <= 0) { hits++; finish(f, 0, 0); return; } } }
    if (!(f.psn > 0) || !f.alive) return; if ((f.psnL -= dt) <= 0) { f.psn = 0; return; }
    if ((f.psnT = (f.psnT || 0) - dt) > 0) return; f.psnT = TOX.tick; f.psnN = (f.psnN || 0) + 1;
    const q = stat.atk * TOX.k * f.psn * TOX.tick * (1 + (rage ? rage.atk : 0)) * (f.soak || 1); wound(f, q);
    if (f.psnN % 2 === 0) { fx('num', V(f.x - 0.4, f.y + f.fig.height * 0.6, f.z), '', { cls: 'heal', key: f, val: Math.max(1, q * 2) }); fx('smoke', V(f.x, f.y + 0.8, f.z), { n: 2, color: '#8fd05a' }); }
    f.crack = clamp(1 - f.hp / f.max, 0, 1); f.fig.crack(f.crack); if (f.hp <= 0) { hits++; finish(f, 0, 0); }
  }
  const finish = (f, nx, nz, fly) => (f.boss ? winBoss(f) : f.dae ? winDae(f) : f.thief ? thief.win(f) : defeat(f, nx, nz, fly));
  function winDae(f) { // 대두목. 상은 hunt_run.js가 주고, 여기서는 한 명으로 세고 처치할 때의 효과를 내요
    const st = f.stage, sip = stat.leech + LEGEND.shoe.v * legendOn('shoe'); slowAt = clock; hunt.win(f); S.masks++; downs = 0; if (sip && act !== 'down') ctx.heroHp = Math.min(stat.hp, ctx.heroHp + stat.hp * sip);
    if (!keg.own) gilt.kill(); if (uq && soul.mine() && !keg.own) proc('kill', { x: f.x, y: f.y, z: f.z, fig: f.fig, alive: false }); soul.kill(f, keg.own); relic.kill(f, st, keg.own); if (S.masks % TALLY === 0) tally(st, f.x + 0.5, f.y, f.z); const n = hunted(st.i); if (n) starUp(n);
  }

  // 가면이 쪼개지고, 졸개는 튕겨 날아가고, 은자와 경험치가 들어와요. 장비는 그 자리에 떨어져요
  function defeat(f, nx, nz, fly = 0) {
    const h = f.fig.height, tox = f.psn || 0, st = f.stage, heavy = f.rich || f.big, horde = st.kind === 'horde'; if (f.aura) { f.aura.stop(); f.aura = null; }
    dropSlam(f); f.alive = false; f.mode = 'flee'; f.t = FOE.flee + rnd(0.25); f.ran = false; f.hit = 0; f.busy = 0; f.v = 0; f.due = 0; f.psn = 0; f.stunT = 0; f.burn = 0; f.cold = 0;
    if (foe === f) foe = null;
    f.fig.crack(1); const bits = hits < 5 || heavy ? f.fig.split() : null; f.broke = !!bits; // 한꺼번에 많이 쓰러지면 몇만 쪼개요. 멀쩡한 인형은 다시 써요
    if (bits && bits.length) fx('shards', bits, { p: V(f.x, f.y + h * 0.84, f.z), power: 1 });
    const a = (nx || nz ? Math.atan2(nx, nz) : toward(me, f)) + rnd(-0.4, 0.4), far = rnd(FOE.fly[0], FOE.fly[1]) * (heavy ? 0.6 : 1); f.fx = Math.sin(a) * far; f.fz = Math.cos(a) * far; f.vy = rnd(FOE.up[0], FOE.up[1]) * (heavy ? 0.7 : 1); f.hop = 0.01; f.yaw = a + Math.PI; f.ix = f.iz = 0;
    if (FLING.on && fly > 0 && fly <= FLING.deep && !heavy) hurl(f, nx || nz ? Math.atan2(nx, nz) : a, fly);
    f.fig.play('blown', { wind: 0.04 }); snd('split', { gain: horde ? 0.6 : 0.9, rate: rnd(0.94, 1.08), pan: panOf(f) });
    if (heavy || (!horde && !chased(6))) hitch(0.35, 0.08); shake(heavy ? 0.03 : 0.01); if (tox > 0 && styleOf() === 'poison') spill(f, tox);
    if (chance(horde ? 0.06 : 0.35)) ui('bubble', f.fig.head, talk(ZONES[st.zone].cry || FOE_CRY, cryBox), 0.9);
    S.masks++; downs = 0; flowUp(heavy ? 5 : 1, f); if (sweepT <= 0) { sweepN = 0; sweepT = 0.3; } sweepN++;
    if (fly > 1) sweepT = Math.max(sweepT, FLING.more); mow(f);
    const hot = !arena.on && burnOn(st.i), more = hot ? BURN.gain : 1; // 불타는 사냥터
    const gold = gainCoin(more * f.st.coin * (f.rich ? RICH.coin : 1) * (1 + stat.coin + (arena.on ? 0 : starGain(st.i)))); bag += more * f.st.exp * (f.rich ? RICH.exp : 1) * expGap(f.L, hot ? BURN.gap : undefined) * (1 + stat.exp) * hunt.rich();
    fx('num', V(f.x, f.y + h + 0.45, f.z), '', { cls: 'gold', key: 'gold', val: gold, pre: '+' }); // 잡은 자리에 은자가 떠요. 잇달아 잡으면 한 숫자로 모여요
    if (heavy || clock - coinAt > 0.1) { coinAt = clock; snd('coin', { gain: 0.32, rate: rnd(0.95, 1.12) }); fx('coins', V(f.x, f.y + h * 0.5, f.z), me.fig.chest, { n: heavy ? 8 : 3 }); }
    if (heavy || clock - streamAt > 0.2) { streamAt = clock; fx('flow', V(f.x, f.y + h * 0.7, f.z), me.fig.chest, { n: heavy ? 12 : 6, color: GOLD, secs: 0.7 }); }
    const sip = stat.leech + LEGEND.shoe.v * legendOn('shoe'); if (sip && act !== 'down') ctx.heroHp = Math.min(stat.hp, ctx.heroHp + stat.hp * sip);
    craft.kill(f, tox);
    if (!keg.own) gilt.kill(); if (uq && soul.mine() && !keg.own) proc('kill', { x: f.x, y: f.y, z: f.z, fig: f.fig, alive: false });
    soul.kill(f, keg.own);
    if (legendOn('robe') && clock > boomAt) { boomAt = clock + 0.1; const x = f.x, y = f.y, z = f.z, w = f.pow; later(0.07, () => pop(x, y, z, w)); }
    const T = f.trait, give = T ? T.give : '', bare = arena.on && !st.K.drop; if (!bare) dropGear(f.x, f.y, f.z, f.rich ? (f.first && first.gold() ? giveGilt(st) : rollDrop(st, true, RICH.min, give)) : f.first && first.gold() ? giveGilt(st) : firstGround() && !chance(firstGround().drop) ? null : rollDrop(st, false, 0, give), !!T); if (!bare && f.rich) for (let i = gilt.loot(); i > 0; i--) dropGear(f.x + rnd(-0.9, 0.9), f.y, f.z + rnd(-0.9, 0.9), rollDrop(st, true, RICH.min)); // 던전과 탑의 적은 장비를 안 떨궈요. 상은 끝나고 줘요
    thief.cash(f, gold, st); // 황금 시간이면 은자와 장비를 더 줘요
    relic.kill(f, st, keg.own); // 지역 보물이 나오는 것과, 지닌 보물이 쓰러뜨릴 때 하는 일
    if (!arena.on && heavy && (f.rich || chance(XIN.elite))) { hunt.chief(f); fx('word', `심득 +${fmtNum(gainXin(XIN.rich, st.zone))}`, { p: V(f.x, f.y + h + 0.7, f.z), cls: 'gold', secs: 1.1 }); snd('chest', { gain: 0.5 }); } // 경지를 돌파하는 데 쓰는 심득
    if (T && T.boom) trap(f, T, [discAt(f.x, f.z, T.boom, T.wind)], T.wind, true); // 화약은 쓰러진 자리에서 터져요
    if (S.masks % TALLY === 0 && !arena.on) tally(st, f.x + 0.5, f.y, f.z);
    if (!arena.on) { const n = hunted(st.i); if (n) starUp(n); }
  }
  // ───────── 날아가는 적(숫자는 combo.js) ─────────
  function hurl(f, a, fly) { // a 쪽으로 세게 날려요. 그쪽에 선 적이 있으면 그 적에게 날아가요
    const G = FLING; let to = null, bs = 1e9, n = 0;
    for (const o of foes) {
      if (o.hurl && o.hop > 0) n++; if (o === f || !o.alive || o.drop > 0) continue; const d = gapOf(o, f), off = Math.abs(angDiff(a, toward(f, o)));
      if (d < G.see && off < G.aim && off * 3 + d * 0.3 < bs) { bs = off * 3 + d * 0.3; to = o; }
    }
    a = to ? toward(f, to) : a + rnd(-0.2, 0.2); const v = rnd(G.speed[0], G.speed[1]);
    f.fx = Math.sin(a) * v; f.fz = Math.cos(a) * v; f.vy = rnd(G.up[0], G.up[1]); f.yaw = a + Math.PI; f.hurl = n < G.max ? fly : 0; f.left = G.hits; f.met = []; f.ink = G.ink; f.tail = V(f.x, f.y + 0.9, f.z); f.tailT = 0;
  }
  function flyStep(f, dt) { // 빛줄기를 끌고 날아가며 닿는 적을 쳐요. 땅에 닿으면 끝나요
    const G = FLING; if ((f.tailT -= dt) <= 0) { f.tailT = 0.03; const p = V(f.x, f.y + f.hop + 0.7, f.z); fx('trail', f.tail, p, { color: f.ink, size: G.tail, secs: 0.42 }); f.tail = p; }
    if (!f.hurl || f.left <= 0 || !ok()) return; const v = Math.hypot(f.fx, f.fz) || 1, x = f.fx / v, z = f.fz / v;
    keg.fly(f);
    for (const o of foes.slice()) {
      if (f.left <= 0) break; if (!o.alive || o.drop > 0 || f.met.includes(o) || gapOf(o, f) > G.r + (o.boss || o.big || o.rich ? 0.3 : 0)) continue;
      f.met.push(o); f.left--; f.fx *= 0.85; f.fz *= 0.85; strike(o, roll(G.k), { via: { x: o.x - x, z: o.z - z }, flung: f.hurl + 1, main: true, blunt: true, zap: true, color: f.ink, pow: f.pow });
      if (o.alive && !o.boss && !o.big && !o.rich) o.hurt = Math.max(o.hurt, G.stun);
    }
  }
  function mow(f) { // 한꺼번에 쓰러진 자리를 적어 두고, 열이 되는 순간 잠깐 느려지며 넓은 고리가 퍼져요
    if (!FLING.on) return; if (sweepN <= 1) { pile.length = 0; pourOn = false; } if (pile.length < 16) pile.push(V(f.x, f.y + 0.7, f.z)); if (sweepN !== FLING.many) return; pourOn = true;
    fx('ring', V(me.x, me.y + 0.08, me.z), { color: GOLD, size: 11, secs: 0.6, flat: true }); if (!owed && clock - mowAt > FLING.again) { mowAt = slowAt = clock; time.slow(FLING.slow[0], FLING.slow[1]); }
  }
  function pourStep(dt) { // 다 쓰러지면 그 은자가 가까운 데부터 한 줄기로 흘러들어요. 소리는 하나마다 높아져요
    if (!pourOn || sweepT - dt > 0) return; pourOn = false; const far = (p) => Math.hypot(p.x - me.x, p.z - me.z);
    pile.splice(0).sort((a, b) => far(a) - far(b)).forEach((p, i) => later(i * 0.065, () => { if (!ok()) return; fx('coins', p, me.fig.chest, { n: 3 }); fx('flow', p, me.fig.chest, { n: 6, color: GOLD, secs: 0.6 }); snd('coin', { gain: 0.4, rate: 0.85 + i * 0.07 }); }));
  }
  // ───────── 몰이(숫자는 combo.js) ─────────
  function herdStep(dt) { // 주인공이 얼마나 걸었는지 세어요. 멈추면 잠깐 동안 달려들어 뭉쳐요
    lureCd -= dt; if (lure && act !== 'fight') lure = null; if (!lure) trekA = me.yaw; const on = HERD.on && Math.abs(me.v) > HERD.from && (act === 'move' || !!lure);
    if (!on) { trek = 0; herdT -= dt; } else if ((trek += dt) > HERD.after) herdT = trek < HERD.long ? HERD.stay : 0;
  }
  const herded = (f) => herdT > 0 && !f.big && !f.rich;
  function herdRun(f, d) { // 쫓아오는 빠르기에 곱할 값. 걷는 동안에는 조금 뒤에 붙고, 멈추면 단숨에 달려와요
    if (!herded(f)) return 1; if (trek <= 0) return HERD.rush; return clamp(Math.abs(me.v) + clamp(d - HERD.gap, -0.6, 1.6), FOE.run, HERD.top) / (FOE.run * f.pace);
  }
  const herdWay = (f, face) => (trek > 0 && herded(f) ? Math.atan2(me.x - Math.sin(trekA) * HERD.tail - f.x, me.z - Math.cos(trekA) * HERD.tail - f.z) : face); // 걷는 동안에는 등 뒤로 모여요
  function nextPack() { // 아직 모르고 서 있는, 곧장 걸어갈 수 있는 가까운 무리
    let best = null, bd = Math.max(LURE.r, stageNow().K.see + LURE.past); const still = foes.filter((o) => o.alive && o.drop <= 0 && o.mode === 'idle' && !o.boss && !o.big && !o.rich);
    for (const o of still) if (o.d < bd && o.d > LURE.near && still.filter((e) => gapOf(e, o) < 3).length >= LURE.pack && nav.clear(me.x, me.z, o.x, o.z, SIDE)) { bd = o.d; best = o; }
    return best && { x: best.x, z: best.z };
  }
  function gatherUp(dt) { // 자동: 쫓아오는 무리를 끌고 다음 무리까지 지나가요. 닿는 적은 걸으면서 쳐요. 참이면 이번 프레임은 걷는 중이에요
    const L = LURE; if (!L.on || !S.auto || arena.on || foes.some((o) => o.alive && (o.boss || ((o.rich || o.big) && o.mode !== 'idle')))) { lure = null; return false; }
    if (!lure) {
      if (lureCd > 0 || castT > 0 || order >= 0 || tie.n || ctx.heroHp < stat.hp * L.hp || stageNow().kind === 'elite') return false;
      if (cool.filter((c) => c <= 0).length < L.ready || foes.filter((o) => o.alive && o.mode === 'come' && o.d < 6).length < L.with) return false; lureCd = 0.5; // 갈 데가 없으면 조금 뒤에 다시 봐요
      if (!(lure = nextPack())) return false; lureT = L.secs; lureCd = L.every;
    }
    const gap = Math.hypot(lure.x - me.x, lure.z - me.z);
    if ((lureT -= dt) <= 0 || gap < 1.4 || order >= 0 || ctx.heroHp < stat.hp * L.hp) { lure = null; fightT = 0; return false; }
    const T = kit(), a = freeDir(me, Math.atan2(lure.x - me.x, lure.z - me.z), 0.45), o = prey(T.from, true), off = turnTo(me, o ? toward(me, o) : a, HERO.turnFight, dt); trekA = a;
    if (traps.some((t) => nears(t.blow, Math.sin(a), Math.cos(a)))) { lure = null; fightT = 0; return false; } // 길에 붉은 자리나 고인 독이 있으면 그만 끌어요
    speedTo(me, HERO.run * stat.move * (o ? L.walk : 1), HERO.acc, HERO.dec, dt); slide(me, Math.sin(a) * me.v * dt, Math.cos(a) * me.v * dt); gait(me, 'guard', 0.7);
    if (o) { foe = o; if (cd <= 0 && castT <= 0 && off < 0.8) { src = 1; basic(o); gilt.done(); src = 0; } } return true;
  }
  // ───────── 터지는 물건 쓰기(숫자는 prop.js) ─────────
  let bait = null, baitT = 0, baitCd = 2, wish = null; // 자동이 쓰려는 물건, 더 걸을 수 있는 시간, 다시 하기까지, 손으로 누른 물건
  const kegAt = () => (kit().gap > 2 ? Math.min(kit().from, 4.2) : 1.85), kegNear = (o, d = gapOf(o, me)) => d < kegAt() + keg.reach(o) * 0.4 && (d < 2.2 || nav.clear(me.x, me.z, o.x, o.z, 0) || nav.sight(me.x, me.z, o.x, o.z)); // 물건을 치는 거리
  function hitKeg(o) { // 그 물건을 쳐요. 같은 쪽에 적이 있으면 여느 공격으로 같이 쳐요
    const T = kit(), a = toward(me, o), f = foes.find((e) => e.alive && e.drop <= 0 && e.d < T.from && e.mode !== 'idle' && Math.abs(angDiff(a, toward(me, e))) < 0.7), C = tint(); run(0.14, (t, dt) => turnTo(me, f ? toward(me, f) : a, 24, dt)); const near = T.gap > 2 ? 0 : clamp(gapOf(o, me) - 1.4, 0, 0.7); if (near > 0.05) shove(me, Math.sin(a) * near, Math.cos(a) * near);
    if (f) { src = 1; basic(f); gilt.done(); src = 0; } else {
      cd = T.every / stat.haste; if (T.gap > 2) { me.fig.play('throw', { wind: 0.12 }); snd('throw', { gain: 0.5 }); later(0.08, () => fx('dart', me.fig.palm, V(o.x, o.y + 0.7, o.z), { secs: 0.09, color: C, size: 1.6 })); }
      else { me.fig.play('slashR', { wind: HERO.wind }); snd('swing', { gain: 0.6 }); later(HERO.wind, () => { const k = toward(me, o); fx('slash', V(me.x + Math.sin(k) * 1.05, me.y + 0.85, me.z + Math.cos(k) * 1.05), { angle: slashAngle('slashR'), size: 2.2, color: C, secs: 0.2, width: 1.1 }); }); }
    }
    later(0.17, () => { if (ok()) keg.strike(o); });
  }
  function baitUp(dt) { // 자동: 쫓아오는 무리와 나 사이에 물건이 오게 두세 걸음 옮겨서 함께 쳐요. 참이면 이번 프레임은 걷는 중이에요
    const A = PROPS.auto; baitCd -= dt; if (!PROPS.on || !S.auto || lure || castT > 0 || order >= 0 || foe.boss) { bait = null; return false; }
    if (!bait) {
      if (baitCd > 0) return false; const o = keg.near(A.from); if (!o) return false;
      if (cd <= 0 && kegNear(o) && keg.inside(o, me) >= A.with) { hitKeg(o); baitCd = 0.8; return false; } // 지금 쳐도 되면 그 자리에서 쳐요
      if (arena.on || tie.n || traps.length || ctx.heroHp < stat.hp * A.hp || foes.some((e) => e.alive && (e.boss || ((e.rich || e.big) && e.mode !== 'idle'))) || !baitSpot(o)) return false; bait = o; baitT = A.secs;
    }
    const o = bait, w = baitSpot(o), T = kit(); if (!w || !keg.ready(o) || (baitT -= dt) <= 0) { bait = null; baitCd = keg.ready(o) ? A.every : A.next; return false; } // 걸으며 친 공격에 먼저 터졌으면 곧 다음 것을 봐요
    if (cd <= 0.05 && kegNear(o) && keg.inside(o, me) >= A.with) { hitKeg(o); bait = null; baitCd = A.next; return false; }
    const a = freeDir(me, Math.atan2(w.x - me.x, w.z - me.z), 0.45), there = Math.hypot(w.x - me.x, w.z - me.z) < 0.3, e = prey(T.from, true), off = turnTo(me, e ? toward(me, e) : there ? toward(me, o) : a, HERO.turnFight, dt); trek = there ? 0 : Math.max(trek, 0.01); trekA = a; herdT = HERD.stay; // 걷는 동안에는 등 뒤로 모이고, 서면 물건 쪽으로 달려들어요
    speedTo(me, there ? 0 : HERO.run * stat.move * (e ? LURE.walk : 1), HERO.acc, HERO.dec, dt); slide(me, Math.sin(a) * me.v * dt, Math.cos(a) * me.v * dt); gait(me, 'guard', 0.7);
    if (e) { foe = e; if (cd <= 0 && off < 0.8) { src = 1; basic(e); gilt.done(); src = 0; } } return true;
  }
  function baitSpot(o) { // 무리의 가운데와 물건을 잇는 줄에서 물건 너머. 막혔거나 멀면 없어요
    let n = 0, x = 0, z = 0; for (const e of foes) if (e.alive && e.drop <= 0 && e.mode === 'come' && e.d < 7) { n++; x += e.x; z += e.z; } if (n < PROPS.auto.with) return null;
    const a = Math.atan2(o.x - x / n, o.z - z / n), r = Math.min(2.6, kegAt() - 0.25);
    for (const k of [0, 0.5, -0.5, 1, -1]) { const px = o.x + Math.sin(a + k) * r, pz = o.z + Math.cos(a + k) * r; if (Math.hypot(px - me.x, pz - me.z) < PROPS.auto.step && !world.blocked(px, pz) && nav.clear(me.x, me.z, px, pz, 0)) return { x: px, z: pz }; } return null;
  }
  function tapKeg(x, y, bd) { // 손으로 누른 물건. 닿으면 바로 치고, 멀면 가서 쳐요
    const o = keg.at((p, h) => pxTo(x, y, p.x, p.y + h, p.z), bd); if (!o) return false; mark(o.x, o.y, o.z, 1.5, '#ffb03a');
    if (kegNear(o)) { if (act === 'sit') standUp(); hitKeg(o); if (act === 'move') rest(0.35); } else { setGoal('spot', o.x, o.z, 1.2, false); wish = o; } return true;
  }
  function wishStep() { // 누른 물건에 닿았으면 쳐요
    const o = wish; if (goal.kind !== 'spot' || goal.auto || goal.x !== o.x || goal.z !== o.z) { wish = null; return false; } if (!keg.ready(o)) { wish = null; rest(0.1); return true; } if (!kegNear(o)) return false; wish = null; hitKeg(o); rest(0.35); return true;
  }
  function starUp(n) { // 이 사냥터에서 오래 잡아서 별이 하나 붙었어요
    const all = starSum(); fx('word', `숙련 ${'★'.repeat(n)}`, { p: overHead(0, 0.5), cls: 'gold', secs: 1.8 }); beam(GOLD, 0.9, 1.1); fx('ring', V(me.x, me.y + 0.07, me.z), { color: GOLD, size: 4.5, secs: 0.8, flat: true }); snd('gong', { gain: 0.5 }); buzz(40);
    ctx.ui.log('숙련 별 획득', '', '', `은자, 장비 드롭 +${Math.round(n * STAR_GET * 100)}%`); if (all % STAR_N === 0) ctx.ui.log(`숙련 별 ${all}개`, '', '', `공격력, 체력 +${Math.round(starK() * 100)}%`); stat = heroStats();
  }
  function tally(st, x, y, z) { // TALLY만큼 잡을 때마다 희귀 이상 장비를 하나 줘요
    ui('log', `${fmtNum(S.masks)}명 처치 보상`, '', GOLD); snd('chest', { gain: 0.7 }); fx('ring', V(x, y + 0.06, z), { color: GOLD, size: 2.4, secs: 0.6, flat: true }); dropGear(x, y, z, rollDrop(st, true, RICH.min));
  }

  // ───────── 졸개 ─────────
  const keyOf = (kind, role) => (role ? `${kind}|${role}` : kind); // 재주꾼은 차림이 달라서 따로 모아 둬요
  function take(kind, role = '') {
    const list = spare[keyOf(kind, role)], old = list && list.pop(), fig = old || makeFigure({ ...FOES[kind].fig, ...(role ? hunt.look(role) : null), light: true });
    if (old) { fig.crack(0); fig.root.scale.setScalar(1); if (fig.base) { fig.height = fig.base; fig.base = 0; } }
    if (role) hunt.arm(fig, role); fig.root.visible = true; ctx.scene.add(fig.root);
    return fig;
  }
  const settle = (fig) => { for (let k = 0, left = 4; left > 0 && k < 40; k++) { if (!fig.busy) left--; fig.update(0.05); } }; // 휘두른 자국이 허공에 멈춰 남지 않게 마저 지워요
  // 멀쩡한 인형은 모아 두었다가 다시 쓰고, 가면이 쪼개진 인형은 버려요
  function removeFoe(i) {
    const f = foes[i]; foes.splice(i, 1);
    if (f.boss) return; // 보스 인형은 dropBoss가 치워요
    if (f.dae) hunt.lost(f); if (f.first && f.alive) first.lost();
    if (f.thief) thief.lost(f);
    if (f.aura) { f.aura.stop(); f.aura = null; } dropSlam(f);
    f.alive = false; // 날아가던 베기나 떠들던 짝이 치운 인형을 찾지 않게
    if (foe === f) foe = null;
    if (goal.foe === f) goal.foe = null;
    ctx.scene.remove(f.fig.root);
    if (f.dae || f.thief) { f.fig.dispose(); return; } const key = keyOf(f.kind, f.role), list = spare[key] || (spare[key] = []);
    if (list.length < (hunt.waves() ? 26 : 16) && (!f.broke || (f.fig.mend && f.fig.mend()))) { settle(f.fig); list.push(f.fig); } else f.fig.dispose();
  }
  function banish(f) {
    const i = foes.indexOf(f); if (i < 0 || f.boss || f.dae || f.thief) return;
    if (f.spot) shunned.set(f.spot, clock + 20);
    if (f.d < HIDE && onScreen(f.x, f.z)) fx('smoke', P.set(f.x, f.y + 0.7, f.z), { n: 10 });
    if (arena.on && f.alive) { arena.left++; if (f.rich) arena.rich++; else if (f.big) arena.big++; } // 던전과 탑의 적은 정해진 수라서, 치운 만큼 다시 나와요
    removeFoe(i);
  }
  const camped = (spot) => { for (let i = 0; i < foes.length; i++) { const f = foes[i]; if (f.alive && f.mode === 'idle' && gapOf(f, spot) < 5) return true; } return false; }; // 한 터에는 한 무리만
  function freeSpot() {
    const list = world.land && world.land.spots; if (!list) return null; let best = null, bs = 1e9;
    for (let i = 0; i < list.length; i++) {
      const p = list[i], d = gapOf(p, me);
      if (d < FOE.from || (shunned.get(p) || 0) > clock || camped(p) || (boss && gapOf(p, boss) < 4.5)) continue;
      const s = rnd(7) + Math.abs(d - (stageNow().kind === 'horde' ? 10 : FOE.best)) * 0.8 + (onScreen(p.x, p.z) ? 5 : 0); // 되도록 안 보이는 데서
      if (s < bs) { bs = s; best = p; }
    }
    return best;
  }
  function nearSpot(G) { // 첫 생의 1-1: 둘레가 비어 가면 주인공 가까이에 한 무리를 세워요. 화면에 보이는 자리예요
    let n = 0; for (const f of foes) if (f.alive && !f.boss && f.d < 7) n++; if (n >= G.room) return null;
    for (let i = 0, a = rnd(TAU); i < 14; i++, a += 2.4) { const r = rnd(G.near[0], G.near[1]), x = me.x + Math.sin(a) * r * 0.8, z = me.z + Math.cos(a) * r; if (!world.blocked(x, z) && nav.clear(me.x, me.z, x, z, 0) && !foes.some((f) => f.alive && Math.hypot(f.x - x, f.z - z) < 2.4) && !(boss && gapOf({ x, z }, boss) < 4.5)) return { x, z }; } return null;
  }
  const cap = () => { const K = firstGround() || stageNow().K, few = view.low || view.few; return relic.most(Math.max(2, Math.round((few ? K.low : K.max) * hunt.crowd())), few); }; // 한꺼번에 나와 있는 수. few는 돌아가는 동안 버거웠던 기기예요(main.js의 pace)
  function muster() { // 고른 스테이지의 졸개 한 무리가 설 터를 골라요
    const st = stageNow(), G = firstGround(), B = (G || st.K).pack, n = Math.min(relic.pack(rint(B[0], B[1])) * hunt.more(), cap() - foes.length, arena.on ? arena.left : 99), spot = n > 0 ? (G && nearSpot(G)) || freeSpot() : null; if (!spot) return false;
    brood = { st, spot, n, i: 0, a: rnd(TAU), lead: null }; return true;
  }
  function spawn() { // 그 무리에서 다음 하나를 세워요. 첫째는 가운데, 여섯은 둘레에, 나머지는 그 바깥에. 소굴의 물결은 저마다 다른 데서 달려와요
    if (brood.wave && !(brood.spot = hunt.from(brood))) { if (++brood.miss > 40) brood = null; return false; }
    const b = brood, st = b.st, zi = st.zone, spot = b.spot, i = b.i++, mate = b.lead; let x = spot.x, z = spot.z; if (b.i >= b.n) brood = null;
    if (i > 0 && !b.wave) {
      const near = Math.min(6, b.n - 1), out = i > near, a = b.a + ((out ? i - near + 0.5 : i) * TAU) / Math.max(1, out ? b.n - 1 - near : near), r = out ? rnd(2.3, 2.8) : rnd(1.2, 1.55); x += Math.sin(a) * r; z += Math.cos(a) * r;
      if (world.blocked(x, z) || !nav.clear(spot.x, spot.z, x, z, 0) || tooClose(x, z)) return false;
    }
    const kind = pick(st.foes), lv = foeLv(st), look = FOES[kind].fig, horde = st.kind === 'horde', big = st.kind === 'elite' || (arena.on && arena.big > 0 && (i === 0 || arena.left <= arena.big) && arena.big-- > 0); // 탑의 정예는 무리마다 하나씩 앞에 서요
    const rich = first.rich() && !big ? true : arena.on ? !big && arena.rich > 0 && arena.rich-- > 0 : b.rich > 0 && i % 9 === 8 ? b.rich-- > 0 : !big && since > RICH.first && chance(RICH.p * (horde ? 0.4 : 1) * (relic.rich() * (1 + qiV('rich')) - (b.wave ? 1 : 0))) && !foes.some((o) => o.rich); // 물결의 우두머리는 다섯째에 몰려 있어요
    const role = rich ? '' : hunt.role(st, kind), f = newActor(take(kind, role)), power = foeStats(kind, lv, zi, st.K);
    const G1 = firstGround(); if (G1) { power.hp *= G1.hp; power.atk *= G1.atk; power.exp *= G1.exp; power.coin *= G1.coin; } f.first = false; if ((rich || big) && first.rich()) first.made(f); // 정예 스테이지에서는 정예가 첫 우두머리를 대신해요
    f.stage = st; f.big = big; f.rich = rich; f.role = role; if (f.rich) power.hp *= RICH.hp; else if (b.tough) power.hp *= b.tough;
    if (big && st.K.big) { power.hp *= st.K.big.hp; power.atk *= st.K.big.atk; } // 탑에 섞여 나오는 정예
    const lz = arena.on ? Math.max(0, Math.ceil((zi * JOB_LV + lv) / JOB_LV) - 1) : zi; // 탑의 레벨은 고른 스테이지의 지역과 상관없이 층을 따라요
    const T = f.trait = f.rich || f.big ? TRAIT[talk(TRAITS, traitBox)] : null, called = T ? `${T.n} ${FOES[kind].name}` : ''; if (T) f.plate = { p: V(), title: called, sub: f.rich && arena.on ? `우두머리 Lv.${lvShow(lz, lv + (zi - lz) * JOB_LV)}` : f.rich ? `우두머리 | ${WORD[T.give][1]} 장비` : `정예 Lv.${lvShow(lz, lv + (zi - lz) * JOB_LV)}`, ok: true, tap: () => chase(f) };
    const g = f.fig, k = (f.rich ? 1.22 : f.big && st.K.big ? st.K.big.size : 1) * (st.K.size || 1); if (k !== 1) { g.base = g.height; g.height *= k; g.root.scale.setScalar(k); } // 정예와 우두머리는 커요
    if (T) f.aura = fx('aura', g.root, { color: T.c, r: 0.8 }) || null;
    f.pace = horde ? rnd(1.05, 1.35) : 1; f.wake = horde ? FOE.rush : FOE.gasp; f.hop = 0; f.lag = 0; f.id = seq++; f.rank = 0; f.blow = null; f.broke = false; f.slamT = rnd(0.5, f.rich ? 0.9 : 1.8);
    f.kind = kind; f.lv = lv; f.L = zi * JOB_LV + lv; f.spot = spot; f.st = power; f.hp = f.max = power.hp; f.due = 0; f.crack = 0; f.alive = true; f.boss = false;
    f.psn = 0; f.psnT = 0; f.psnL = 0; f.stunT = 0; f.open = 0; f.openK = 0; f.weak = 0; f.weakK = 0;
    f.chip = CHIP[look.mask] || CHIP.wood; f.clips = CLIPS[look.weapon] || CLIPS.none;
    f.mode = 'idle'; f.t = 0; f.hurt = 0; f.busy = 0; f.cd = 0; f.hit = 0; f.blind = 0; f.late = 0; f.gasped = false; f.ran = false;
    f.x = x; f.z = z; f.y = world.groundY(x, z); f.yaw = rnd(-Math.PI, Math.PI); f.look = f.yaw; f.hx = x; f.hz = z; f.gx = x; f.gz = z;
    f.going = false; f.wait = rnd(0.4, 2.4); f.mate = mate; f.sits = !mate && chance(0.12); f.d = Math.hypot(x - me.x, z - me.z);
    if (mate) { mate.mate = f; f.yaw = f.look = toward(f, mate); mate.look = toward(mate, f); mate.going = false; }
    f.drop = f.d < HIDE && onScreen(x, z) ? FOE.drop : 0; hunt.suit(f); if (b.wave || hunt.rush() || rising()) { f.mode = 'come'; f.spot = null; f.sits = false; f.cd = rnd(0.1, 0.6); } // 물결과 대습격의 졸개는 바로 달려들어요
    setLoop(f, f.sits ? 'sit' : 'idle'); put(f); if (f.drop > 0) f.fig.root.position.y = f.y + 3.2;
    foes.push(f); if (!b.lead && !b.wave) b.lead = f; if (arena.on) arena.left--;
    if (!i && f.drop > 0) { const c = T ? T.c : '#cdbfff'; fx('ring', V(x, f.y + 0.06, z), { color: c, size: 3.2, secs: 0.55, flat: true }); fx('smoke', V(x, f.y + 0.4, z), { n: 9 }); } // 무리가 나타나는 자리에 빛과 연기
    if (ctx.mode === 'field' && f.rich) { ui('log', '우두머리 출현', called, T.c); snd('cue', { gain: 0.7, rate: 0.8 }); } else if (ctx.mode === 'field' && f.big && clock - eliteAt > 15) { eliteAt = clock; ui('log', '정예 출현', called, T.c); }
    return true;
  }
  function chase(f) { if (!f.alive || !active || act === 'down' || act === 'meet') return; setGoal('foe', f.x, f.z, 1, false); goal.foe = f; snd('tap', { gain: 0.4 }); }
  const tooClose = (x, z) => { for (let i = 0; i < foes.length; i++) if (Math.hypot(foes[i].x - x, foes[i].z - z) < 0.9) return true; return false; };

  // 알아챘어요. wait는 곁에 있던 졸개가 조금 늦게 놀라는 시간
  function startle(f, wait) {
    f.mode = 'notice'; f.t = f.wake + wait; f.gasped = false; f.going = false; f.sits = false;
    if (wait > 0) return;
    const horde = f.stage.kind === 'horde'; if (chance(horde ? 0.1 : FOE.say)) ui('bubble', f.fig.head, talk(ZONES[f.stage.zone].say || FOE_SAY, sayBox), 1.3);
    for (let i = 0; i < foes.length; i++) { const o = foes[i]; if (o !== f && o.alive && o.mode === 'idle' && o.drop <= 0 && o.blind <= 0 && gapOf(o, f) < (horde ? 6 : 3.8)) startle(o, rnd(0.05, horde ? 0.3 : 0.42)); }
  }
  function rouse(f) { // 놀랄 틈도 없이 맞붙어요
    f.mode = 'come'; f.late = 0; f.going = false; f.sits = false; f.cd = rnd(0.1, 0.35);
    f.spot = null; // 자리를 떠났으니 다른 졸개가 와도 돼요
    for (let i = 0; i < foes.length; i++) { const o = foes[i]; if (o !== f && o.alive && o.mode === 'idle' && o.drop <= 0 && o.blind <= 0 && gapOf(o, f) < 3.6) startle(o, rnd(0.05, 0.25)); } // 하나를 건드리면 무리가 다 덤벼요
  }
  function calm(f, blind) { dropSlam(f); f.mode = 'idle'; f.blind = blind; f.hx = f.x; f.hz = f.z; f.look = f.yaw; f.wait = rnd(0.6, 1.4); f.going = false; f.hit = 0; f.mate = null; }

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
    if (!truce && f.blind <= 0 && f.d < f.stage.K.see && nav.clear(f.x, f.z, me.x, me.z, 0)) { startle(f, 0); return; }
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
    if (f.t <= f.wake) { turnTo(f, toward(f, me), 12, dt); if (!f.gasped) { f.gasped = true; if (f.wake > 0.2) f.fig.play('taunt', { wind: 0.14 }); } }
    if (f.t <= 0) rouse(f);
  }

  function comeFoe(f, dt) {
    const dx = me.x - f.x, dz = me.z - f.z, d = Math.hypot(dx, dz) || 0.001, face = Math.atan2(dx, dz);
    if (truce) { f.hit = 0; dropSlam(f); turnTo(f, face, 6, dt); speedTo(f, 0, 10, 12, dt); glide(f, dt); setLoop(f, 'guard'); return; }
    f.late += dt;
    if (d > f.stage.K.see + FOE.chase || (f.late > 7 && d > FOE.back + 1)) { calm(f, 2.5); return; }
    if (f.blow) { if (f.blow.light) hunt.shot(f, dt); else slamStep(f, dt); return; }
    if (f.trait && (f.slamT -= dt) <= 0 && f.hurt <= 0 && f.busy <= 0 && d < f.trait.from && act !== 'down' && act !== 'smash' && busyFloor() < 3 && nav.clear(f.x, f.z, me.x, me.z, 0)) { startTrick(f); return; }
    const back = f.rank >= FOE.front, crush = foes.length > 14; // 앞줄이 차면 한 줄 뒤에서 기다려요
    if (f.hit > 0 && (f.hit -= dt) <= 0) { f.hit = 0; if (d < FOE.hit) hurtHero(f, f.st.atk); }
    if (f.hurt > 0 || f.busy > 0) { turnTo(f, face, FOE.turn, dt); speedTo(f, 0, 12, 20, dt); setLoop(f, 'guard'); return; }
    if (f.role && hunt.act(f, dt, d, face)) return; // 궁수와 주술사는 떨어져 서고, 돌격은 들이받아요
    if (d > (back ? FOE.back + 0.6 : FOE.ring)) { // 아직 멀어요. 곧장 달려오되 막히면 옆으로 비껴요
      const off = turnTo(f, freeDir(f, herdWay(f, face), 0.5), FOE.turn, dt);
      speedTo(f, FOE.run * f.pace * herdRun(f, d) * clamp(1.2 - off * 0.8, 0.15, 1), 10, 12, dt); glide(f, dt);
      gait(f, 'walk');
      return;
    }
    // 둘러서기: 지금 선 쪽을 지키면서 옆 졸개와 사이를 벌려요
    f.late = 0;
    let th = Math.atan2(-dx, -dz);
    for (let i = 0; i < foes.length; i++) {
      const o = foes[i]; if (o === f || o.mode !== 'come' || o.d > FOE.back + 0.6 || o.rank >= FOE.front !== back) continue;
      const da = angDiff(Math.atan2(o.x - me.x, o.z - me.z), th), over = (herded(f) ? HERD.tight : crush ? 0.72 : 1.05) - Math.abs(da);
      if (over > 0) th += (da === 0 ? f.side : Math.sign(da)) * over * 0.5;
    }
    const R = f === foe ? 1.25 : back ? FOE.back : FOE.wait, ex = me.x + Math.sin(th) * R - f.x, ez = me.z + Math.cos(th) * R - f.z, e = Math.hypot(ex, ez);
    turnTo(f, face, FOE.turn, dt);
    speedTo(f, e > 0.12 ? Math.min(FOE.run, e * 4.5) : 0, 12, 16, dt);
    if (e > 0.02 && f.v > 0.02) { const s = Math.min(f.v * dt, e) / e; slide(f, ex * s, ez * s); }
    gait(f, 'guard', 0.7);
    // 여럿이어도 한 명씩 차례로 쳐요
    if (f.cd <= 0 && turnT <= 0 && d < FOE.hit && act !== 'smash') {
      f.cd = FOE.every + rnd(-0.12, 0.2); turnT = f.stage.K.gap; f.hit = FOE.wind; f.busy = FOE.wind + 0.24;
      f.fig.play(pick(f.clips), { wind: FOE.wind });
      const step = Math.max(0, d - 1.15); shove(f, (dx / d) * step, (dz / d) * step);
    }
  }
  // ───────── 우두머리와 정예의 재주 ─────────
  const traps = [], traitBox = newBox(); // traps: 몸과 따로 흐르는 자리. 뒤따라 떨어지는 벼락, 고인 독, 쓰러진 자리의 화약
  const busyFloor = () => { let n = traps.length; for (let i = 0; i < foes.length; i++) if (foes[i].blow && !foes[i].blow.light) n++; return n; }; // 붉은 자리가 한꺼번에 너무 많이 깔리지 않게
  const discAt = (x, z, r, secs) => ({ round: true, x, z, r, yaw: 0, long: 0, wide: 0, mark: marks.disc(x, world.groundY(x, z), z, r, secs) });
  const stripAt = (x, z, yaw, long, wide, secs) => ({ round: false, x, z, r: 0, yaw, long, wide, mark: marks.strip(x, world.groundY(x, z), z, yaw, long, wide * 2, secs) });
  const blowOf = (parts, wind, yaw = 0) => ({ t: wind, parts, yaw, gone: false, dodge: chance(BOSS.dodge), late: wind - rnd(0.15, 0.4), out: undefined });
  function trap(by, T, parts, wind, keep = false) { traps.push({ by, T, atk: by.st.atk, blow: blowOf(parts, wind), keep, stay: 0, tick: 0, pool: null }); } // keep면 건 졸개가 쓰러져도 남아요
  function dropTraps(by = null) { for (let i = traps.length - 1; i >= 0; i--) { const t = traps[i]; if (by && (t.by !== by || t.keep)) continue; traps.splice(i, 1); for (const q of t.blow.parts) marks.hide(q.mark); if (t.pool && t.pool.stop) t.pool.stop(); } }
  function trapStep(dt) {
    for (const t of traps.slice()) {
      const h = t.blow; if (!traps.includes(t)) continue; // 방금 맞고 쓰러져서 다 치웠어요
      if (t.stay > 0) { // 고인 독. 밟고 있으면 조금씩 깎여요
        t.stay -= dt; if ((t.tick -= dt) <= 0 && act !== 'down' && inBlow(h)) { t.tick = 0.5; hurtHero(t.by, t.atk * 0.28); }
        if (t.stay <= 0) { const i = traps.indexOf(t); if (i >= 0) traps.splice(i, 1); } continue;
      }
      if ((h.t -= dt) > 0) { brush(h); continue; }
      const T = t.T; trickHit(T, h.parts, t.by); for (const q of h.parts) q.mark = null;
      if (T.stay) { const q = h.parts[0]; t.stay = T.stay; t.tick = 0.5; t.keep = true; h.dodge = true; h.t = 0; h.late = 9; h.out = undefined; t.pool = fx('pool', V(q.x, world.groundY(q.x, q.z) + 0.05, q.z), { kind: 'venom', r: q.r, secs: T.stay, color: T.c }) || null; }
      else traps.splice(traps.indexOf(t), 1);
      if (act !== 'down' && inBlow(h)) hurtHero(t.by, t.atk * T.dmg, true);
    }
  }
  function blink(f) { // 연기를 남기고 주인공의 등 뒤로
    for (const da of [0, 0.7, -0.7, 1.4, -1.4]) {
      const a = me.yaw + Math.PI + da, x = me.x + Math.sin(a) * 1.5, z = me.z + Math.cos(a) * 1.5; if (world.blocked(x, z) || !nav.clear(me.x, me.z, x, z, 0)) continue;
      fx('smoke', V(f.x, f.y + 0.8, f.z), { n: 12, color: '#6a5a8a' }); fx('shade', V(f.x, f.y, f.z), f.yaw, { secs: 0.35, color: f.trait.c });
      f.x = x; f.z = z; f.y = world.groundY(x, z); f.yaw = toward(f, me); f.v = f.ix = f.iz = 0; fx('smoke', V(x, f.y + 0.8, z), { n: 8, color: '#6a5a8a' }); snd('swing', { gain: 0.4, rate: 1.5, pan: panOf(f) }); return;
    }
  }
  function startTrick(f) {
    const T = f.trait, id = T.id, w = T.wind, x = me.x, z = me.z; f.slamT = rnd(T.every[0], T.every[1]); f.hit = 0; setLoop(f, 'guard'); snd('cue', { gain: 0.32, rate: 1.15, pan: panOf(f) });
    if (id === 'bolt') { // 벼락은 저마다 떨어질 때의 자리를 노려요
      for (let i = 0; i < 3; i++) later(i * 0.4, () => { if (ok() && f.alive && !bossOn() && !truce) trap(f, T, [discAt(me.x, me.z, 1.15, w)], w); });
      f.busy = w; f.fig.play('cheer', { wind: 0.2 }); return;
    }
    if (id === 'venom') { trap(f, T, [discAt(x, z, 1.55, w)], w); f.busy = 0.7; f.fig.play('overhead', { wind: 0.5 }); return; }
    if (id === 'shade') blink(f);
    const yaw = toward(f, me), parts = id === 'fire' ? [0, 1, 2, 3].map((i) => stripAt(f.x, f.z, yaw + (i * TAU) / 4, 4.4, 0.6, w)) : id === 'ice' ? [discAt(f.x, f.z, 2.9, w)] : id === 'rush' ? [stripAt(f.x, f.z, yaw, 6.4, 0.85, w)] : [discAt(x, z, T.r || 1.5, w)];
    f.blow = blowOf(parts, w, yaw); f.fig.play(id === 'fire' || id === 'ice' ? 'spin' : id === 'rush' ? 'thrust' : 'overhead', { wind: w });
  }
  function dropSlam(f) { if (f.boss) return; if (f.blow) { for (const q of f.blow.parts) marks.hide(q.mark); f.blow = null; } if (f.trait) dropTraps(f); }
  function slamStep(f, dt) { // 다 찰 때까지 제자리에서 힘을 모아요. 날뛰는 놈은 차기 바로 앞에 몸을 던져요
    const h = f.blow, T = f.trait, q = h.parts[0]; turnTo(f, h.yaw, 10, dt); speedTo(f, 0, 10, 20, dt); setLoop(f, 'guard'); h.t -= dt; brush(h);
    if (T.id === 'rush' && !h.gone && h.t < 0.16) { h.gone = true; shove(f, Math.sin(h.yaw) * (q.long - 1.2), Math.cos(h.yaw) * (q.long - 1.2)); snd('swingBig', { gain: 0.6, rate: 0.8, pan: panOf(f) }); }
    if (h.t > 0) return; f.blow = null; f.cd = Math.max(f.cd, 0.6); trickHit(T, h.parts, f); if (act !== 'down' && inBlow(h)) hurtHero(f, f.st.atk * T.dmg, true);
  }
  function trickHit(T, parts, f) { // 다 찬 자리에 터지는 그림과 소리
    const C = T.c, id = T.id;
    for (const q of parts) {
      const y = world.groundY(q.x, q.z), at = V(q.x, y + 0.08, q.z);
      if (!q.round) {
        fx('crescent', V(q.x, y + 0.6, q.z), q.yaw, { long: q.long, secs: 0.26, color: C, size: 1.5 });
        if (id === 'fire') for (let k = 1; k < 4; k++) { const d = q.long * k * 0.29; fx('splash', V(q.x + Math.sin(q.yaw) * d, y + 0.08, q.z + Math.cos(q.yaw) * d), { color: C, size: 1.1, secs: 0.4 }); }
        continue;
      }
      fx('ring', at, { color: C, size: q.r * 2.2, secs: 0.4, flat: true });
      if (id === 'bolt') { fx('bolt', V(q.x + rnd(-1.2, 1.2), y + 8, q.z - 1), at, { color: C, secs: 0.22 }); fx('impact', V(q.x, y + 0.3, q.z), { color: C, size: 2 }); }
      else { fx('splash', at, { color: C, size: q.r * 1.15, secs: 0.45 }); fx('dust', at, { n: 9, size: 1.2 }); if (id === 'blast') fx('burst', at, { color: C, size: q.r * 1.4, secs: 0.6 }); }
    }
    shake(id === 'bolt' ? 0.012 : 0.024); const at = parts[0]; snd(id === 'bolt' ? 'zap' : id === 'blast' || id === 'fire' ? 'boom' : 'hitBig', { gain: 0.45, rate: id === 'blast' ? 1 : 0.85, pan: panOf(at) });
  }
  function hurtHero(f, atk, big) { // 체력이 다하면 쓰러져요
    if (act === 'down' || relic.ghost) return;
    if (pal.ward) return; // 동료가 막아선 뒤 잠깐
    if (stat.dodge && chance(stat.dodge)) { fx('num', overHead(), '회피', { cls: 'gold' }); fx('shade', V(me.x, me.y, me.z), me.yaw, { secs: 0.3, color: '#dff1ff' }); return; }
    const dmg = ((atk * rnd(0.88, 1.12)) / (1 + stat.def / DEF)) * (f.weak > 0 ? 1 - f.weakK : 1) * (rage ? 1 - rage.cut : 1) * (1 - gilt.shield()); ctx.heroHp -= dmg;
    fx('spark', P.set(me.x + (f.x - me.x) * 0.35, me.y + me.fig.height * 0.62, me.z + (f.z - me.z) * 0.35), { n: big ? 14 : 5, power: big ? 1 : 0.5 });
    fx('num', V(me.x, me.y + me.fig.height + 0.12, me.z), '', { cls: 'hurt', key: me, val: Math.max(1, dmg) });
    snd(big ? 'hurt' : 'hit', { gain: big ? 0.6 : 0.24, rate: big ? rnd(0.95, 1.1) : rnd(0.72, 0.84), pan: panOf(f) }); // 막는 동작과 소리는 없어요
    if (big) { shake(0.03); buzz(18); }
    if (ctx.heroHp <= 0 && relic.save()) return; // 혼불 초롱
    if (ctx.heroHp <= 0 && pal.save(f)) return; // 동료의 구원
    if (ctx.heroHp <= 0) { ctx.heroHp = 0; fall(f); return; }
    if (castT <= 0 && cd > 0.12 && blowT <= 0 && !swinging()) me.fig.play('hit', { wind: 0.04 });
  }
  function fall(by) { // 쓰러졌어요. 잃는 것은 없고, 잠깐 뒤 같은 지역에서 다시 시작해요
    const D = bossOn() ? boss.D : null; if (D && !D.rival && !D.trial) bossWait = 120; const left = D ? clamp(boss.hp / boss.max, 0, 1) : 0, secs = bossT;
    tie.off(); lure = null; clearGoal(); act = 'down'; foe = null; order = -1; castT = 0; stopAura(); rageOff(); dropTraps(); marks.clear(); clearRuns(); flowOff(); for (const s of swings) s.on = false; for (const f of foes) if (!f.boss) f.blow = null;
    craft.off();
    thief.fall();
    me.fig.play('fall', { wind: 0.1 }); snd('down', { gain: 0.9 }); time.slow(0.3, 0.5); shake(0.03); buzz(40);
    fx('word', '패배', { p: overHead(0, 0.2), cls: 'big', secs: 1.5 }); if (D) ui('voice', D, D.lose, 2.8);
    if (level() + S.job * JOB_LV !== downLv) { downLv = level() + S.job * JOB_LV; downs = 0; }
    if (!hunt.fall() && !arena.on) downs++; const drop = !D && downs > 1 && S.stage > 0 && !arena.on; if (drop) { if (autoBoss() && (S.stage === peak() || S.fell)) S.fell = power(); let i = S.stage - 1; while (i > 0 && STAGES[i].kind === 'elite') i--; S.stage = i; downs = 0; } // 같은 레벨에서 거듭 쓰러지면 앞 스테이지로 물러나요. 정예 스테이지는 건너뛰어요
    later(1.6, () => { if (act === 'down' && ctx.heroDown) ctx.heroDown(D, left, secs, drop); }, true);
  }
  function fleeFoe(f, dt) { // 튕겨 날아가 한 번 구르고, 연기처럼 사라져요
    f.t -= dt;
    if (f.hop > 0) {
      slide(f, f.fx * dt, f.fz * dt); f.vy -= FOE.fall * dt; f.hop += f.vy * dt; if (f.tail && !f.ran) flyStep(f, dt);
      if (f.hop <= 0) { f.hop = 0; fx('dust', P.set(f.x, f.y + 0.05, f.z), { n: 5, size: 0.8 }); if (!f.ran) { f.ran = true; f.vy *= -0.34; f.hop = 0.01; f.fx *= 0.45; f.fz *= 0.45; } }
    }
    if (f.t > 0) return false;
    fx('smoke', P.set(f.x, f.y + 0.5, f.z), { n: 8 });
    return true;
  }

  // 서로 겹치지 않게 살짝 밀어내요
  function spread(dt) {
    const k = Math.min(1, 9 * dt);
    for (let i = 0; i < foes.length; i++) {
      const a = foes[i]; if (a.mode !== 'come') continue;
      for (let j = i + 1; j < foes.length; j++) {
        const b = foes[j]; if (b.mode !== 'come') continue;
        const r = a.dae || b.dae ? 1.3 : 0.8, dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz); if (d > r || d < 1e-4) continue;
        const m = ((r - d) * 0.5 * k) / d; if (!a.dae) slide(a, -dx * m, -dz * m); if (!b.dae) slide(b, dx * m, dz * m);
      }
      const R = a.dae ? 1.15 : 0.85, dx = a.x - me.x, dz = a.z - me.z, d = Math.hypot(dx, dz);
      if (d < R && d > 1e-4) { const m = ((R - d) * k) / d; slide(a, dx * m, dz * m); }
    }
  }
  function foeStep(f, dt) { // 참을 돌려주면 치워요
    if (f.thief && f.alive) return thief.body(f, dt); // 황금 도적은 제 걸음으로 움직여요
    const raw = dt; if (f.boss) bossT += dt; // 걸린 시간은 냉기와 상관없이 세요
    if (f.cold > 0) { f.cold -= dt; if (f.boss || !f.blow) dt *= 0.55; } // 냉기에 맞으면 느려져요. 바닥의 자리는 제때 차니까 그동안은 그대로예요
    if (f.boss) { bossStep(f, dt, raw); return false; }
    const r = f.fig.root;
    if (f.alive && f.d > HIDE) { if (r.visible) r.visible = false; return false; }
    if (!r.visible) r.visible = true;
    let over = false;
    if (f.drop > 0) { // 대나무 위에서 뛰어내려요
      f.drop -= dt; const k = 1 - clamp(f.drop / FOE.drop, 0, 1); f.y = world.groundY(f.x, f.z) + 3.2 * (1 - k * k);
      if (f.drop <= 0) { f.y = world.groundY(f.x, f.z); if (f.fig.squash) f.fig.squash(1.2); fx('dust', P.set(f.x, f.y + 0.05, f.z), { n: 7, size: 0.8 }); }
    } else {
      toxStep(f, dt);
      f.hurt -= dt; f.busy -= dt; f.cd -= dt; f.blind -= dt; f.open -= dt; f.weak -= dt; f.stunT -= dt;
      drift(f, dt);
      if (f.alive && f.stunT > 0) { speedTo(f, 0, 12, 20, dt); glide(f, dt); f.hit = 0; setLoop(f, 'stagger'); } // 기절
      else if (f.dae && f.alive) hunt.walk(f, dt); else if (f.mode === 'idle') idleFoe(f, dt); else if (f.mode === 'notice') noticeFoe(f, dt); else if (f.mode === 'come') comeFoe(f, dt); else over = fleeFoe(f, dt);
      if (f.v > 0.2) keepOff(f);
      f.y = damp(f.y, world.groundY(f.x, f.z), 16, dt);
    }
    put(f); if (f.hop > 0) r.position.y = f.y + f.hop; f.lag += dt;
    if (f.d < 13 || ((frame + f.id) & 1)) { f.fig.speed = Math.abs(f.v); f.fig.update(f.lag); f.lag = 0; } // 먼 졸개는 한 프레임 걸러 움직여요
    return over;
  }
  const hunting = () => atHome(); // 고른 스테이지의 땅에 와 있는지
  function foesStep(dt, live) {
    spread(dt);
    for (const f of foes.slice()) { const i = foes.indexOf(f); if (i >= 0 && foeStep(f, dt)) { const k = foes.indexOf(f); if (k >= 0) removeFoe(k); } }
    if (!live || bossOn() || act === 'meet' || act === 'down' || !hunting() || (spawnT -= dt) > 0) return;
    if (arena.on && arena.left <= 0) { brood = null; return; }
    if (brood && brood.wave && !hunt.room()) { spawnT = 0.2; return; }
    if (brood) { spawn(); spawnT = brood && brood.wave ? 0.02 : 0.05; return; } // 한 프레임에 하나씩 만들어서 끊기지 않게
    if (hunt.waves()) { brood = hunt.wave(); spawnT = brood ? 0 : 0.2; return; } // 소굴은 물결로 몰려와요
    if (foes.length > cap() - (arena.on ? 1 : stageNow().K.pack[0])) return;
    spawnT = muster() ? (foes.length > cap() * 0.4 ? rnd(0.4, 0.9) : 0.05) : 0.4;
  }
  function scatter() {
    dropTraps();    for (let i = foes.length - 1; i >= 0; i--) removeFoe(i);
    spawnT = 0.3; brood = null; const kinds = stageNow().foes; for (const k in spare) if (!kinds.includes(k.split('|')[0])) { for (const g of spare[k]) g.dispose(); delete spare[k]; } // 이 스테이지에 안 나오는 인형은 버려요
    if (hunting() && !(ctx.mode === 'field' && hunt.waves())) for (let k = stageNow().kind === 'horde' ? (view.low ? 1 : 2) : view.low ? 2 : 3; k > 0 && muster(); k--) while (brood) spawn();
  }

  // ───────── 보스: 스테이지마다 하나. 그 자리에서 바로 싸워요 ─────────
  function stand(D, key, x, z) {
    const o = newActor(makeFigure({ ...D.fig, size: (D.fig.size || 1) * BOSS.big }));
    Object.assign(o, { D, key, state: 'stand', boss: true, kind: '', alive: false, d: 99, said: false, t: rnd(3, 5), x, z, y: world.groundY(x, z), hx: x, hz: z, mode: 'boss', drop: 0, due: 0, crack: 0, chip: CHIP[D.fig.mask] || CHIP.wood, blow: null, bye: 0 });
    o.plate = { p: V(), title: masterTitle(D), sub: `보스 Lv.${D.lv}`, ok: false, tap: () => challenge() };
    ctx.scene.add(o.fig.root); setLoop(o, 'idle'); put(o); if (D.deep) darken(o); return o;
  }
  // 악몽과 지옥의 보스: 몸에서 불꽃이 일고 가면의 눈이 빛나요
  function darken(o) { const c = DEPTH.flame[o.D.deep]; o.plate.ink = DEPTH.ink[o.D.deep]; o.flame = [fx('aura', o.fig.root, { color: c, r: 0.62 }), fx('aura', o.fig.root, { color: c, r: 1 })]; o.fig.eyes(c); }
  function douse(o) { if (o.flame) for (const a of o.flame) if (a && a.stop) a.stop(); if (o.flame) o.fig.eyes(); o.flame = null; }
  let blazeT = 0;
  function blaze(dt) { // 발밑에서 머리 위로 불길이 혀를 내밀어요
    const o = boss; if (!o || !o.flame || !o.fig.root.visible || (blazeT -= dt) > 0) return; blazeT = view.low ? 0.16 : 0.08; const h = o.fig.height, y = o.y + (o.lift || 0), a = rnd(TAU), r = rnd(0.3, 0.55) * size(o);
    fx('flow', V(o.x + Math.sin(a) * r, y + 0.1, o.z + Math.cos(a) * r), V(o.x + Math.sin(a + 0.7) * r * 0.6, y + h * rnd(0.8, 1.25), o.z + Math.cos(a + 0.7) * r * 0.6), { n: view.low ? 3 : 5, color: chance(0.25) ? DEPTH.ink[o.D.deep] : DEPTH.flame[o.D.deep], secs: 0.5 });
  }
  function redress() { // 카드에서 단계를 바꿨어요. 서 있는 보스를 바로 갈아 세워요
    const was = boss; syncBoss(); if (!boss || boss === was) return; const p = V(boss.x, boss.y + 0.07, boss.z), c = boss.D.deep ? DEPTH.flame[boss.D.deep] : GOLD;
    if (boss.d < HIDE || gapOf(boss, me) < HIDE) { fx('smoke', V(boss.x, boss.y + 0.8, boss.z), { n: 12 }); fx('burst', p, { color: c, size: 2.8 }); fx('ring', p, { color: c, size: 3.6, secs: 0.5, flat: true }); }
  }
  function dropBoss() {
    if (!boss) return; const i = foes.indexOf(boss); if (i >= 0) foes.splice(i, 1);
    const live = bossOn(); if (foe === boss) foe = null; boss.alive = false; stopRage(boss); douse(boss); ctx.scene.remove(boss.fig.root); boss.fig.dispose(); boss = null; if (live) marks.clear(); // 이긴 보스가 사라질 때는 그사이 나온 졸개의 붉은 자리를 그대로 둬요
  }
  function syncBoss() { // 고른 스테이지의 보스를 세워요. 이긴 지 얼마 안 됐으면 비워 둬요
    if (boss && boss.state !== 'stand') return; if (arena.on) { if (boss) dropBoss(); return; } // 던전과 탑에는 서서 기다리는 보스가 없어요
    const st = stageNow(), key = st.i, p = atHome() ? world.land.master : null, need = p && !((gone.get(key) || 0) > clock); // 다른 땅의 보스는 그 땅에 가서 세워요
    if (boss && (boss.key !== key || !need || (boss.D.deep || 0) !== deepAt(key))) dropBoss();
    if (!boss && need) boss = stand(bossOf(st), key, p.x, p.z);
  }
  // 보스 앞에 설 자리. 되도록 남쪽, 막혔으면 옆으로 돌아가며 찾아요
  const ROUND = [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, Math.PI];
  function front(o, r) {
    for (const a of ROUND) { const x = o.x + Math.sin(a) * r, z = o.z + Math.cos(a) * r; if (!world.blocked(x, z) && nav.clear(o.x, o.z, x, z, 0)) return { x, z }; }
    return { x: o.x, z: o.z + r };
  }
  function challenge() {
    if (!active || !me || ctx.mode !== 'field' || act === 'meet' || act === 'down' || bossOn() || arena.on) return;
    if (ctx.travel && (inYard() || !atHome() || (boss && gapOf(me, boss) > 14))) { ctx.travel(S.stage, true); return; } // 멀면 바로 앞으로 옮겨 가요
    syncBoss(); if (!boss || boss.state !== 'stand') { ui('toast', '보스 재등장 대기 중'); return; }
    if (castT > 0) castT = 0; const p = front(boss, BOSS.meet); setGoal('boss', p.x, p.z, 0.12, false); if (act === 'smash') act = 'move';
  }
  function engage() {
    const b = boss, D = b.D; clearGoal(); brood = null; dropTraps();
    for (let i = foes.length - 1; i >= 0; i--) { const f = foes[i]; if (f.alive && f.d < HIDE) fx('smoke', V(f.x, f.y + 0.7, f.z), { n: 8 }); removeFoe(i); } // 졸개는 물러나고 둘만 남아요
    Object.assign(b, { alive: true, state: 'fight', hp: D.hp, max: D.hp, st: { atk: D.atk }, L: D.full, due: 0, psn: 0, psnT: 0, psnL: 0, stunT: 0, open: 0, openK: 0, weak: 0, weakK: 0, crack: 0, rest: 1, mv: null, step: 0, last: null, blow: null, half: false, sign: false, rage: null, v: 0, cd: 0.5, hit: 0, busy: 0, dash: 0, dashV: 0, far: 0, clips: CLIPS[D.fig.weapon] || CLIPS.none });
    brawl.begin(b); if (brawl.on && !D.rival && !D.trial) ctx.heroHp = stat.hp; // 이제는 한 대가 아파서, 보스전은 늘 체력을 다 채우고 시작해요
    b.d = gapOf(b, me); foes.push(b); bossT = 0; shown.fill(clock); startFight(b); cd = 0.2;
    snd('bossIn', { gain: 0.9 }); snd('gong', { gain: 0.6 }); shake(0.02); fx('ring', V(b.x, b.y + 0.07, b.z), { color: '#ff6a3a', size: 5, secs: 0.6, flat: true });
    fx('burst', V(b.x, b.y + 0.05, b.z), { color: '#ff3b2a', size: 3 }); fx('word', masterTitle(D), { cls: 'gold big', secs: 1.3, color: D.deep ? DEPTH.ink[D.deep] : '', say: 'boss' }); // 붉은 소환 원, 울음소리, 가운데에 이름
    later(0.18, () => fx('ring', V(b.hx, b.y + 0.07, b.hz), { color: '#ff3b2a', size: 3.4, secs: 0.8, flat: true })); later(0.4, () => snd('roar', { gain: 0.6, rate: 0.9 }));
    if (D.deep) { fx('burst', V(b.x, b.y + 0.05, b.z), { color: DEPTH.flame[D.deep], size: 5, secs: 1.1 }); fx('ring', V(b.x, b.y + 0.07, b.z), { color: DEPTH.flame[D.deep], size: 9, secs: 0.8, flat: true }); }
    if (ctx.bossBegin) ctx.bossBegin(D);
  }
  // 보스 자동 진행(내공 상점): 전투력이 권장을 넘으면 알아서 도전해요. 지면 두 분 동안은 사냥만 해요
  let bossWait = 0; // 다시 도전하기까지 남은 초
  const peak = () => Math.min(S.top, STAGES.length - 1); // 가장 앞 스테이지. 다 이겼으면 마지막 스테이지예요
  function autoStep(dt) {
    if (bossWait > 0) bossWait -= dt; if (!autoBoss() || bossWait > 0 || arena.on || !hunting() || bossOn() || goal.kind === 'boss' || (ctx.ui && ctx.ui.anyOpen) || since < 6 || hunt.busy()) return;
    bossWait = 2; const mine = power();
    if (S.stage !== peak()) { if (S.fell && mine >= S.fell * 1.1 && ctx.travel) ctx.travel(peak()); else deepStep(mine); return; } if (S.top >= STAGES.length) { deepStep(mine); return; } // 졸개에게 거듭 쓰러져 물러나 있었으면, 열에 하나만큼 세진 뒤에 돌아가요. 손으로 고른 곳이면 그대로 있어요
    if (mine < stageNow().need || ctx.heroHp < stat.hp * 0.8 || !boss || boss.state !== 'stand') return; challenge();
  }
  function deepStep(mine) { // 이긴 스테이지에 머무는 동안에는 카드에 올라 있는 악몽이나 지옥과 거듭 싸워요
    const d = deepAt(S.stage); if (!d || mine < autoNeed(S.stage, d) || ctx.heroHp < stat.hp * 0.8 || !boss || boss.state !== 'stand' || boss.D.deep !== d) return; challenge();
  }
  // 난입 고수: 사냥하는 동안에만 시간이 가요. 졸개를 흩어 놓고 뛰어내려 그 자리에서 바로 싸워요
  function rivalStep(dt) {
    if (arena.on || (S.top < RIVAL.top && !S.job && !first.due()) || hunt.busy() || !hunting() || bossOn() || (boss && boss.state !== 'stand') || (ctx.ui && ctx.ui.blocking) || !(act === 'fight' || act === 'beat' || act === 'idle' || (act === 'move' && goal.auto)) || (rivalT -= dt) > 0) return;
    if (ctx.heroHp < stat.hp * 0.6 || castT > 0 || since < 8) { rivalT = 1; return; } // 지쳤거나 스킬을 쓰는 중이면 잠깐 기다려 줘요
    const at = beside(); if (!at) { rivalT = 4; return; } if (!EVENT.ask('rival')) return; // 다른 큰일이 이어지면 기다려요
    rivalT = rnd(RIVAL.every[0], RIVAL.every[1]); const fresh = RIVALS.filter((R, i) => !mateStar(i)), R = fresh.length && (PALS || chance(0.6)) ? pick(fresh) : talk(RIVALS, rivalBox), old = mateStar(RIVALS.indexOf(R)) > 0, word = old ? '동료 대련' : '고수 난입'; // 아직 합류하지 않은 고수가 더 자주 와요
    const D = { ...first.soft(rivalOf(stageNow(), R)), ...(old ? { intro: R.mate.spar } : { win: R.mate.join }) }; ui('log', word, masterTitle(D), '#ff9a5a'); ui('zone', word); descend(D, at.x, at.z);
  }
  function beside() { // 곁에 내려설 자리. around는 적을 고르는 함수의 이름이라 여기에 쓰면 안 돼요
    for (let k = 0, a = rnd(TAU); k < 10; k++, a += 0.63) { const x = me.x + Math.sin(a) * RIVAL.r, z = me.z + Math.cos(a) * RIVAL.r; if (!world.blocked(x, z) && nav.clear(me.x, me.z, x, z, 0)) return { x, z }; } return null;
  }
  function descend(D, x, z) { // 하늘에서 떨어져 내려서 바로 싸워요
    dropBoss(); const b = boss = stand(D, RIVAL.key, x, z); b.yaw = toward(b, me); engage(); b.y += 5; put(b);
    later(0.2, () => { if (boss !== b) return; const p = V(b.x, world.groundY(b.x, b.z) + 0.07, b.z); fx('dust', p, { n: 20, size: 1.4 }); fx('ring', p, { color: EL[D.el] || '#ffb48a', size: 5.5, secs: 0.5, flat: true }); snd('hitBig', { gain: 0.6, rate: 0.7 }); shake(0.04); });
    later(0.7, () => { if (boss === b && b.alive) ui('voice', D, D.intro, 3); });
  }
  function summon(D) { // 던전과 탑의 보스
    if (!active || act === 'down' || bossOn()) return false; standUp(); const p = beside() || (world.land && world.land.master) || { x: me.x, z: me.z - 4 }; descend(D, p.x, p.z); return true; // 싸우던 자리 바로 곁에 내려서요
  }
  function quiet() { // 도전이 끝났어요. 남은 적을 다 치워요
    dropTraps(); brood = null; arena.left = arena.rich = arena.big = 0; for (let i = foes.length - 1; i >= 0; i--) { const f = foes[i]; if (f.boss) continue; if (f.alive && f.d < HIDE) fx('smoke', V(f.x, f.y + 0.7, f.z), { n: 8 }); removeFoe(i); }
    if (bossOn()) { fx('smoke', V(boss.x, boss.y + 0.8, boss.z), { n: 14 }); dropBoss(); } marks.clear(); ui('voice', null); if (act !== 'down') calmHero(0.5);
  }
  const size = (b) => b.D.fig.size || 1;
  function stopRage(b) { if (b.rage && b.rage.stop) b.rage.stop(); b.rage = null; }
  function dropBlow(b) { if (b.blow) { for (const q of b.blow.parts) marks.hide(q.mark); b.blow = null; } b.mv = null; b.hit = 0; b.dash = 0; b.rest = 0.6; } // 치려던 것이 끊겨요
  // 다음 큰 공격. 지금 거리에서 쓸 수 있는 것 가운데 방금 쓴 것 말고요
  function nextMove(b, d) {
    const D = b.D, reach = (m) => d < (m.from || BOSS.from); if (b.sign && reach(D.sign)) { b.sign = false; return D.sign; }
    let list = D.moves.filter(reach); if (b.half && D.sign && reach(D.sign)) list.push(D.sign); if (list.length > 1) list = list.filter((m) => m !== b.last);
    return list.length ? pick(list) : null;
  }
  function startBlow(b) { // 큰 공격 하나를 시작해요. 바닥의 붉은 자리가 다 차면 맞아요
    const m = b.mv, clip = [].concat(m.clip)[b.step], wind = m.winds[b.step], k = m.dmg[b.step], z = m.size || 1, s = size(b) * z, yaw = toward(b, me), g = world.groundY(b.x, b.z), parts = [];
    const disc = (x, y, r) => parts.push({ round: true, x, z: y, r, yaw: 0, long: 0, wide: 0, mark: marks.disc(x, g, y, r, wind) });
    const strip = (a, long, wide) => parts.push({ round: false, x: b.x, z: b.z, r: 0, yaw: a, long, wide, mark: marks.strip(b.x, g, b.z, a, long, wide * 2, wind) });
    if (clip === 'overhead') {
      const n = m.many || 1, d = Math.min(gapOf(b, me), n > 1 ? 7 : 3.6), r = BOSS.slam * s * (n > 1 ? 0.82 : 1), x = b.x + Math.sin(yaw) * d, y = b.z + Math.cos(yaw) * d; disc(x, y, r);
      for (let i = 1, a = rnd(TAU); i < n; i++, a += TAU / (n - 1)) { const q = r * 1.75 + rnd(0.7); disc(x + Math.sin(a) * q, y + Math.cos(a) * q, r); } // 둘레에도 쏟아져요
    } else if (clip === 'spin') disc(b.x, b.z, BOSS.spin * (0.55 + 0.45 * size(b)) * z);
    else if (clip === 'thrust') { const n = m.fan || 1; for (let i = 0; i < n; i++) strip(yaw + (i - (n - 1) / 2) * 0.52, BOSS.dash * z, BOSS.wide); }
    else strip(yaw, BOSS.reach * s, 1.15 * s);
    const heavy = clip === 'overhead' || clip === 'spin' || clip === 'thrust';
    b.blow = { clip, t: wind, k, yaw, parts, heavy, gone: false, dodge: heavy && chance(BOSS.dodge), late: wind - rnd(0.12, 0.34), out: undefined };
    b.hit = 0; b.fig.play(clip, { wind }); if (b.step === 0) snd('cue', { gain: 0.45, pan: panOf(b) });
  }
  function inBlow(h, x = me.x, z = me.z) { // 붉은 자리 안인지
    for (const q of h.parts) {
      const dx = x - q.x, dz = z - q.z; if (q.round) { const r = Math.hypot(dx, dz); if (r < q.r + 0.1 && !(q.hole && r < q.hole - 0.1)) return true; continue; } // hole: 안이 비어 있어요
      const along = dx * Math.sin(q.yaw) + dz * Math.cos(q.yaw), side = Math.abs(dx * Math.cos(q.yaw) - dz * Math.sin(q.yaw)); if (along > -0.5 && along < q.long + 0.15 && side < q.wide + 0.1) return true;
    }
    return false;
  }
  function wayOut(h) { // 붉은 자리에서 가장 빨리 나가는 쪽
    let best = null, bs = 1e9;
    for (let k = 0; k < 14; k++) for (let r = 0.5, a = (k / 14) * TAU; r < 4.6; r += 0.4) {
      const x = me.x + Math.sin(a) * r, z = me.z + Math.cos(a) * r; if (world.blocked(x, z)) break;
      if (!inBlow(h, x, z) && !traps.some((t) => t.blow !== h && inBlow(t.blow, x, z))) { const v = r + rnd(0.25); if (v < bs) { bs = v; best = a; } break; }
    }
    return best;
  }
  const peril = () => brawl.peril() || foes.some((o) => o.alive && o.blow && o.blow.dodge && inBlow(o.blow)) || traps.some((t) => t.blow.dodge && inBlow(t.blow)); // 피해야 할 붉은 자리 안에 서 있는지
  function fleeFloor(dt) { if (brawl.evade(dt)) return true; for (let i = 0; i < foes.length; i++) if (foes[i].blow && foes[i].alive && evade(foes[i], dt)) return true; for (let i = 0; i < traps.length; i++) if (evade(traps[i], dt)) return true; return false; }
  function sidestep(x, z, dt) { // (x, z)로 곧장 뛰어요. 스킬을 쓰거나 쏘는 중이면 적을 보며 비켜서요
    const dx = x - me.x, dz = z - me.z, d = Math.hypot(dx, dz) || 0.001, v = Math.min(HERO.run * stat.move, d / Math.max(dt, 1e-3)), at = shotT > 0 ? shotAt : castT > 0.1 ? boss : null;
    turnTo(me, at ? toward(me, at) : Math.atan2(dx, dz), 24, dt); me.v = v; slide(me, (dx / d) * v * dt, (dz / d) * v * dt); gait(me, 'guard', 0.7); poke();
  }
  function evade(b, dt) { // 자동 사냥은 보스와 정예의 큰 공격을 거의 다 걸어 나와 피해요. 졸개의 것은 스킬을 쓰는 중이면 그냥 맞아요
    const h = b.blow, own = !!b.boss && brawl.on; if (!S.auto || !h || !h.dodge || (castT > 0.1 && !own) || h.t > h.late) return false; if (!inBlow(h)) { if (h.out != null) me.v = 0; h.out = undefined; return false; }
    if (h.out === undefined) h.out = wayOut(h); if (h.out === null) return false; if (own) { sidestep(me.x + Math.sin(h.out) * 2, me.z + Math.cos(h.out) * 2, dt); return true; }
    turnTo(me, h.out, 24, dt); speedTo(me, HERO.run, 40, 24, dt); glide(me, dt); gait(me, 'guard', 0.7); return true;
  }
  const nears = (h, nx, nz) => !!h && !h.light && !inBlow(h) && inBlow(h, me.x + nx * 0.5, me.z + nz * 0.5), wary = (b, nx, nz) => nears(b.blow, nx, nz) || brawl.wary(me.x, me.z, nx, nz) || (S.auto && traps.some((t) => nears(t.blow, nx, nz))); // 다 찰 때까지 붉은 자리로 들어가지 않아요
  const risky = (nx, nz) => foes.some((o) => o.alive && nears(o.blow, nx, nz)) || traps.some((t) => nears(t.blow, nx, nz)); // 그쪽으로 한 걸음 가면 누구의 것이든 큰 공격이 떨어질 자리인지
  function safe(x, z) { return !traps.some((t) => inBlow(t.blow, x, z)) && !foes.some((o) => o.alive && o.blow && !o.blow.light && inBlow(o.blow, x, z)); } // 큰 공격이 떨어질 자리가 아닌지
  function skirt(a, x, z) { // 자동: a 쪽 한 걸음 앞이 붉은 자리나 고인 독이면 그 둘레로 비켜 갈 각. 갈 데(x, z)가 그 안이거나 다 막혔으면 null
    const hot = (b) => risky(Math.sin(b), Math.cos(b)); if (!hot(a)) return a; if (!safe(x, z)) return null;
    for (let k = 1; k < 7; k++) { const b = a + TRY[k] * me.side; if (hot(b) || world.blocked(me.x + Math.sin(b) * 0.5, me.z + Math.cos(b) * 0.5)) continue; if (TRY[k] < 0) me.side = -me.side; return b; } return null;
  }
  function landBlow(b) {
    const h = b.blow, hot = EL[b.D.el] || '#ffb48a'; b.blow = null; snd('swingBig', { gain: 0.75, rate: 0.85, pan: panOf(b) });
    h.parts.forEach((q, i) => {
      const at = V(q.x, b.y + 0.08, q.z);
      if (h.clip === 'overhead') { fx('ring', at, { color: hot, size: q.r * 2.2, secs: 0.4, flat: true }); fx('dust', at, { n: i ? 8 : 18, size: 1.3 }); if (b.D.el && i < 5) fx('splash', at, { color: hot, size: q.r * 1.3, secs: 0.5 }); }
      else if (h.clip === 'spin') fx('ring', at.setY(b.y + 0.8), { color: b.D.el ? hot : '#ffcfa8', size: q.r * 2, secs: 0.35, flat: true });
      else if (h.clip === 'thrust') fx('crescent', at.setY(b.y + 0.8), q.yaw, { long: q.long, secs: 0.24, color: hot, size: 1.7 });
      else fx('slash', V(b.x + Math.sin(h.yaw) * 1.4, b.y + 1, b.z + Math.cos(h.yaw) * 1.4), { angle: h.clip === 'slashL' ? 0.6 : 2.5, size: 3, color: hot, secs: 0.22, width: 1.3 });
    });
    if (h.clip === 'overhead') { shake(0.035); snd('hitBig', { gain: 0.5, rate: 0.7 }); } else if (h.heavy) shake(0.02);
    if (act !== 'down' && inBlow(h)) hurtHero(b, b.D.atk * h.k * brawl.small, h.heavy); else if (h.was) brawl.saved(1 / b.mv.winds.length);
    if (++b.step < b.mv.winds.length && act !== 'down') { startBlow(b); return; }
    b.mv = null; b.cd = Math.max(b.cd, 0.3); b.rest = brawl.on ? brawl.tail() : rnd(BOSS.rest[0], BOSS.rest[1]) * (b.half ? BOSS.fast : 1);
  }
  function jab(b, dt, d, off) { // 보통 공격. 큰 공격을 기다리는 동안에도 계속 쳐요
    const arm = b.D.arm || BOSS.arm; b.cd -= dt; b.busy -= dt;
    if (b.hit > 0 && (b.hit -= dt) <= 0) { b.hit = 0; if (d < arm + 0.45) hurtHero(b, b.D.atk * BOSS.jab); }
    if (b.hit > 0 || b.cd > 0 || d > arm || off > 0.7) return;
    b.cd = (b.D.every || BOSS.every) * rnd(0.88, 1.12) * (b.half ? 0.85 : 1); b.hit = BOSS.wind; b.busy = BOSS.wind + 0.16;
    b.fig.play(pick(b.clips), { wind: BOSS.wind }); snd('swing', { gain: 0.4, rate: 0.8, pan: panOf(b) });
    const step = clamp(d - 1.4, 0, 0.9); if (step > 0.05) shove(b, Math.sin(b.yaw) * step, Math.cos(b.yaw) * step);
  }
  function leap(b) { // 길이 막혀 못 닿으면 경공으로 곁에 내려서요
    const at = front(me, 2.2); b.far = 0; if (world.blocked(at.x, at.z)) return;
    fx('smoke', V(b.x, b.y + 0.8, b.z), { n: 14 }); b.x = at.x; b.z = at.z; b.y = world.groundY(b.x, b.z) + 2.4; b.yaw = toward(b, me); b.v = b.ix = b.iz = 0; b.rest = Math.max(b.rest, 0.5);
    fx('dust', V(b.x, b.y - 2.35, b.z), { n: 14, size: 1.1 }); snd('swingBig', { gain: 0.6, pan: panOf(b) });
  }
  function hover(b, dt) { if (!(b.lift > 0)) return; if (!brawl.on) b.lift = Math.max(0, b.lift - 9 * dt); b.fig.root.position.y += b.lift; } // 뛰어오른 보스. 싸움이 끝났으면 내려놓아요
  function bossStep(b, dt, raw) { // raw: 냉기에 느려지지 않은 시간
    const r = b.fig.root; if (!r.visible) r.visible = true;
    b.open -= dt; b.weak -= dt; b.stunT -= dt; if (act !== 'down') toxStep(b, dt); if (!b.alive) return;
    if (!b.half && b.hp < b.max / 2) { // 절반: 빨라지고, 자기 큰 기술을 바로 꺼내요
      b.half = true; b.sign = !!b.D.sign; b.rest = Math.min(b.rest, 0.35); b.rage = fx('aura', r, { color: '#ff5a2a', r: 0.75 }) || null;
      ui('voice', b.D, b.D.half, 2.6); snd('cue', { gain: 0.6, rate: 0.8 }); fx('ring', V(b.x, b.y + 0.07, b.z), { color: '#ff6a3a', size: 4, secs: 0.5, flat: true });
    }
    const held = act !== 'down' && brawl.step(b, dt, raw); // 큰 기술과 무력화와 마지막 발악 동안에는 boss_run.js가 몸을 맡아요
    const dx = me.x - b.x, dz = me.z - b.z, d = Math.hypot(dx, dz) || 0.001, face = Math.atan2(dx, dz), h = b.blow, top = (b.D.run || BOSS.run) * (b.half ? 1.12 : 1);
    drift(b, dt); if (b.dash > 0) { b.dash -= dt; slide(b, Math.sin(b.yaw) * b.dashV * dt, Math.cos(b.yaw) * b.dashV * dt); }
    if (act === 'down') { speedTo(b, 0, 10, 14, dt); glide(b, dt); setLoop(b, 'idle'); }
    else if (held) b.far = 0;
    else if (b.stunT > 0) { b.hit = 0; speedTo(b, 0, 10, 20, dt); glide(b, dt); setLoop(b, 'stagger'); }
    else if (h) { // 예고한 자리로 몸을 던져요
      turnTo(b, h.yaw, 10, dt); speedTo(b, 0, 10, 20, dt); setLoop(b, 'guard'); h.t -= dt; for (const q of h.parts) q.mark.t = q.mark.secs - h.t - raw; brawl.edge(h, inBlow(h)); // 냉기에 느려져도 다 찬 순간에 맞아요
      if (!h.gone && h.t < 0.18) {
        h.gone = true; const q = h.parts[0], go = h.clip === 'overhead' ? clamp(Math.hypot(q.x - b.x, q.z - b.z) - 1.1, 0, 2.6) : h.clip === 'thrust' ? (h.parts.length > 1 ? 1 : Math.max(2.4, q.long - 1.6)) : h.clip === 'spin' ? 0 : clamp(d - 1.4, 0, 0.8);
        if (go > 0.05) { b.dash = 0.2; b.dashV = go / 0.2; }
      }
      if (h.t <= 0) landBlow(b);
    } else { // 쫓아가며 계속 쳐요
      b.rest -= dt; const off = turnTo(b, d > 3 ? freeDir(b, face, 0.6) : face, 9, dt), want = d > BOSS.near ? Math.min(top, (d - BOSS.near) * 4) * clamp(1.2 - off * 0.7, 0.1, 1) : 0;
      speedTo(b, b.busy > 0 ? want * 0.35 : want, 12, 16, dt); glide(b, dt); gait(b, 'guard', 0.6);
      if (b.rest <= 0 && b.hit <= 0 && off < 0.8 && (b.mv = brawl.on ? brawl.next(b, d, dt) : nextMove(b, d))) { b.last = b.mv; b.step = 0; startBlow(b); } else if (!brawl.live) jab(b, dt, d, off);
      if (d > BOSS.from + 0.8 && !brawl.live) { if ((b.far += dt) > BOSS.lost) leap(b); } else b.far = 0;
    }
    b.y = damp(b.y, world.groundY(b.x, b.z), 16, dt); put(b); hover(b, dt); b.fig.speed = Math.abs(b.v); b.fig.update(dt);
    if (act !== 'down' && !b.D.trial && Math.hypot(me.x - b.hx, me.z - b.hz) > BOSS.leash) { ui('toast', b.D.rival ? '난입 고수가 떠났습니다' : '보스전 종료'); if (ctx.bossOff) ctx.bossOff(b.D); dropBoss(); rest(0.5); syncBoss(); } // 멀리 달아나면 싸움이 풀려요
  }
  function bossLoot(b) { // 보스가 떨군 것들이 바닥에 흩어졌다가 날아와요. 무엇을 얻었는지는 이긴 창이 보여 줘요
    const first = !b.D.rival && firstWin(b.D), deep = b.D.deep || 0, st = STAGES[b.D.stage], colors = deep ? first ? [GRADE[Math.max(deep + 3, b.D.big ? crownG(st) : 0)].color, GRADE[3].color, GOLD, GRADE[3].color, GOLD] : deep > 1 ? [GRADE[3].color, GOLD, GRADE[2].color, GOLD] : [GRADE[3].color, GOLD, GOLD] : b.D.rival ? [GRADE[3].color, GOLD, GRADE[2].color, GOLD] : first ? [GRADE[b.D.big ? crownG(st) : 3].color, GRADE[2].color, GOLD, GRADE[2].color, GOLD] : [GRADE[2].color, GOLD, GRADE[1].color], face = toward(b, me); snd(first ? 'legend' : 'rare', { gain: 0.8 });
    colors.forEach((color, i) => later(0.1 + i * 0.12, () => {
      const l = glow.loot.find((q) => !q.on); if (!l) return; const a = face + (i - (colors.length - 1) / 2) * 0.9, x = b.x + Math.sin(a) * 1.2, z = b.z + Math.cos(a) * 1.2, y = world.groundY(x, z);
      l.on = true; l.t = 0; l.x = x; l.y = y; l.z = z; l.wait = 0.6 + i * 0.1; l.done = () => {}; l.core.material.color.set(color); l.light.material.color.set(color); l.tag.material.opacity = 0; l.light.material.opacity = 0.8; l.light.scale.set(0.16, first && !i ? 5 : 2.6, 0.16); if (deep && color !== GOLD) { l.light.material.color.set(DEPTH.flame[deep]); paintTag(l.tag, DEPTH.name[deep], DEPTH.ink[deep], 0.8); l.tag.material.opacity = 1; }
      l.g.position.set(x, y, z); l.g.visible = true; fx('ring', V(x, y + 0.06, z), { color, size: 1.8, secs: 0.45, flat: true }); fx('spark', V(x, y + 0.4, z), { n: 10, color, power: 1 });
    }));
  }
  function winBoss(b) {
    const D = b.D, secs = bossT, h = b.fig.height; b.alive = false; b.state = 'done'; b.hp = 0; b.bye = 3.4; b.v = 0; marks.clear(); b.blow = null; stopRage(b); douse(b);
    const i = foes.indexOf(b); if (i >= 0) foes.splice(i, 1); foe = null; order = -1; castT = 0; downs = 0; if (!D.rival) gone.set(b.key, clock + (D.deep && !firstWin(D) ? DEPTH.again : BOSS.again));
    b.fig.crack(1); const bits = b.fig.split(); if (bits && bits.length) fx('shards', bits, { p: V(b.x, b.y + h * 0.84, b.z), power: 1.4 });
    b.fig.play('hit', { wind: 0.05 }); setLoop(b, 'kneel'); snd('split', { gain: 1 }); snd('gong', { gain: 0.9 }); slowAt = clock; time.slow(0.22, 0.6); shake(0.05); buzz(50);
    fx('word', '승리', { p: V(b.x, b.y + h + 0.5, b.z), cls: 'gold', secs: 1.6 }); fx('burst', V(b.x, b.y + 0.05, b.z), { color: GOLD, size: 3.4 }); fx('spark', V(b.x, b.y + 1, b.z), { n: 26, color: GOLD, power: 1.4 });
    fx('coins', V(b.x, b.y + 0.8, b.z), me.fig.chest, { n: 14 }); for (let k = 1; k < 4; k++) later(k * 0.16, () => { fx('coins', V(b.x, b.y + 0.9, b.z), me.fig.chest, { n: 10 }); snd('coin', { gain: 0.5, rate: 0.9 + k * 0.07 }); }); // 은자가 분수처럼 솟아요
    ui('log', D.trial ? '격파' : D.rival ? '난입 고수 격파' : '보스 처치', masterTitle(D), GOLD); if (!D.trial) bossLoot(b); S.masks++; if (S.masks % TALLY === 0 && !arena.on) tally(stageNow(), b.x + 0.7, b.y, b.z);
    const hold = !D.rival && (b.key >= S.top || (D.deep && firstWin(D))) ? 2.1 : 1.5; // 처음 이긴 보스는 마지막 말을 읽을 틈을 조금 더 둬요
    act = 'beat'; beatT = D.trial ? 0.8 : hold; clearGoal(); later(0.2, () => { if (boss === b) ui('voice', D, D.win, 2.8); });
    owed = true; later(D.trial ? 0.8 : hold, () => { owed = false; if (ctx.bossOver) ctx.bossOver(D, true, secs); }, true);
  }
  function standStep(dt, live) { // 싸우지 않을 때의 보스: 서 있거나, 진 뒤 무릎 꿇고 있다가 사라져요
    const o = boss; if (!o || o.state === 'fight') return;
    const r = o.fig.root, near = (o.d = gapOf(o, me)) < HIDE; if (r.visible !== near) r.visible = near;
    if (o.state === 'done') { drift(o, dt); if ((o.bye -= dt) <= 0) { if (near) fx('smoke', P.set(o.x, o.y + 0.8, o.z), { n: 16 }); dropBoss(); return; } }
    else if (act !== 'meet') {
      turnTo(o, o.d < 7 ? toward(o, me) : 0, 3, dt); setLoop(o, 'idle');
      if (live && o.key >= 0 && o.D.call && !o.said && o.d < 5.5) { o.said = true; ui('voice', o.D, o.D.call, 2.6); }
    }
    if (!near) return; put(o); hover(o, dt); o.fig.speed = 0; o.fig.update(dt);
  }
  function showPlates() {
    plates.length = 0;
    if (boss && boss.state === 'stand' && boss.d < HIDE) { const o = boss; o.plate.p.set(o.x, o.y + o.fig.height + 0.45, o.z); o.plate.ok = true; plates.push(o.plate); }
    if (!bossOn()) {
      for (const p of glow.pads) if (p.on) plates.push(p.plate);
      for (let i = 0; i < foes.length; i++) { const f = foes[i]; if (!f.plate || !f.alive || f.d > HIDE) continue; f.plate.p.set(f.x, f.y + f.fig.height + 0.4, f.z); if (f.thief) plates.splice(5, 0, f.plate); else plates.push(f.plate); }
    }
    ui('plates', plates);
  }
  function showBars() {
    bars.begin(ctx.cam);
    for (const f of foes) if (f.alive && !f.boss && !f.dae && f.drop <= 0 && f.d < HIDE && (f.hp < f.max || f.rich || f.big || (f.mode === 'come' && foes.length < 12))) bars.add(f.x, f.y + f.fig.height + 0.2, f.z, f.rich ? 1.1 : 0.78, f.hp / f.max, f.psn > 0 ? '#8fd05a' : '#e2503c', ctx.cam);
    if (act !== 'down' && ctx.heroHp < stat.hp * 0.995) bars.add(me.x, me.y + me.fig.height + 0.24, me.z, 0.95, ctx.heroHp / stat.hp, '#6fd36a', ctx.cam);
    bars.end(); const f = act === 'fight' && foe && foe.alive ? foe : goal.kind === 'foe' ? goal.foe : null; rings.show(act === 'down' ? null : me, f, f ? (f.boss ? 1.05 : 0.6) * (f.fig.height / 1.7) : 1);
  }

  // ───────── 주인공 한 프레임 ─────────
  // 서 있는 보스와 항아리는 뚫고 지나가지 않고 옆으로 흘러 지나가요
  function shoo(a, x, z, r) {
    const dx = a.x - x, dz = a.z - z, d2 = dx * dx + dz * dz; if (d2 >= r * r || d2 < 1e-6) return;
    const d = Math.sqrt(d2), m = r - d; let tx = -dz / d, tz = dx / d;
    if (tx * Math.sin(a.yaw) + tz * Math.cos(a.yaw) < 0) { tx = -tx; tz = -tz; }
    slide(a, (dx / d + tx * 0.8) * m, (dz / d + tz * 0.8) * m);
  }
  function keepOff(a) {
    if (boss && boss !== a && !(a === me && brawl.live)) shoo(a, boss.x, boss.z, 0.95); // 큰 기술을 쓰는 동안에는 보스가 비켜요
    keg.off(a, shoo);
    const list = world.props; if (!list) return;
    for (let i = 0; i < list.length; i++) { const p = list[i]; if (!p.broken) shoo(a, p.x, p.z, 0.55); }
  }
  function footsteps(dt) {
    const v = Math.abs(me.v), n = me.fig.steps; let down = false;
    if (n !== undefined) { down = n !== steps; steps = n; } // 인형이 발 닿은 수를 세어 줘서 그림과 소리가 맞아요
    else if ((walked += v * dt) >= HERO.step) { walked = 0; down = true; }
    if (!down || v < 0.5) return;
    foot = -foot;
    snd((world.land && world.land.step && world.land.step(me.x, me.z)) || 'step', { gain: running ? 0.2 : 0.15, rate: rnd(0.93, 1.08), pan: foot * 0.08 });
    if (running) fx('dust', P.set(me.x, me.y + 0.04, me.z), { n: 2, size: 0.45 });
  }
  function heal(dt) {
    if (!(ctx.heroHp >= 0)) ctx.heroHp = stat.hp;
    if (act !== 'sit' && ctx.heroHp < stat.hp) ctx.heroHp += stat.hp * (act === 'fight' || bossOn() || chased(5) ? HERO.calm : HERO.regen) * dt;
    if (ctx.heroHp > stat.hp) ctx.heroHp = stat.hp; // 장비를 바꿔 최대치가 줄어도 넘지 않게
  }
  function heroStep(dt) {
    src = 0; cd -= dt; turnT -= dt; castT -= dt; hopT -= dt; blowT -= dt; shotT -= dt; handT -= dt; zip.cool -= dt; if (zip.t > 0 && (zip.t -= dt) <= 0) me.v = Math.min(me.v, HERO.run * stat.move); for (let i = 0; i < 4; i++) if (cool[i] > 0) cool[i] -= dt; if (combo && (comboT -= dt) <= 0) combo = 0;
    if (order >= 0 && castT <= 0 && (orderT -= dt) <= 0) order = -1; // 눌러 둔 스킬은 서 있든 뛰든 3초가 지나면 잊어요
    drift(me, dt);
    if (act === 'down') { me.v = 0; put(me); me.fig.speed = 0; return; }
    runSwings(dt); stepRuns(dt); rageStep(dt); bank(dt); if (flow && !hunt.seen() && (flowT -= dt) <= 0) flowOff(); // 대두목과 싸우는 동안에는 연속 처치가 끊기지 않아요
    tie.step(dt, castT > 0 || order >= 0, cool); herdStep(dt);
    if (thief.calls() && !bossOn() && (act === 'idle' || act === 'beat' || (act === 'move' && goal.auto && goal.kind !== 'pad'))) { clearGoal(); startFight(thief.foe()); } // 황금 도적이 나타나면 하던 일을 두고 쫓아가요
    if (act === 'idle' || act === 'beat' || (act === 'move' && goal.auto)) { const f = bossOn() ? null : prey(reach()); if (f) startFight(f); } // 손으로 보낸 길에서는 싸움을 걸지 않아요
    const aside = (traps.length > 0 || brawl.live) && (act === 'beat' || act === 'idle' || (act === 'move' && goal.auto)) && fleeFloor(dt); // 싸움이 끝난 뒤에도 바닥에 남은 자리는 피해요
    if (aside) hold = Math.max(hold, 0.05); else if (act === 'move') move(dt); else if (act === 'fight') fight(dt); else if (act === 'beat') beat(dt); else if (act === 'sit') sit(dt);
    else if (act === 'smash') smash(dt); else if (act === 'meet') meet(dt); else idle(dt);
    uqStep(dt); soul.step(dt); gilt.step(dt);
    if (!active) return; // 방금 다른 데로 넘어갔어요
    if (act !== 'meet') keepOff(me);
    heal(dt); footsteps(dt);
    me.y = damp(me.y, world.groundY(me.x, me.z), 16, dt);
    put(me); me.fig.speed = zip.t > 0 ? 6 : Math.abs(me.v);
  }

  function trackZone() { // 마당과 첫 사냥터 사이를 걸어서 드나들 때 이름을 띄워요
    const z = inYard() ? 0 : 1; if (z === here) return;
    if (here === null) { here = z; return; } // 막 나왔을 때는 띄우지 않아요
    if (Math.abs(me.z - EDGE[0]) < 1) return; // 경계에 서 있을 때 깜박이지 않게 1 m는 넘어와야 해요
    here = z; if (z && !atHome()) { S.stage = land.i; syncBoss(); ui('refresh'); } // 걸어서 사냥터에 들어서면 거기서 사냥해요
    if (clock - shown[z] < ZONE_AGAIN) return;
    shown[z] = clock; ui('zone', z ? stageNow().name : YARD);
  }
  // 항아리는 글 없이 이따금 반짝여서 알려요
  function jarGlint(dt) {
    if (S.seen.jar || act !== 'move' || since < 2 || (glintT -= dt) > 0) return;
    glintT = 0.3; const list = world.props; if (!list) return; let best = null, bd = 5;
    for (let i = 0; i < list.length; i++) { const p = list[i]; if (p.kind !== 'jar' || p.broken) continue; const d = gapOf(p, me); if (d < bd) { bd = d; best = p; } }
    if (best) { glintT = 1.6; fx('glint', V(best.x, (best.y || 0) + 0.45, best.z), { secs: 0.5, size: 0.8 }); }
  }

  // ───────── 손으로 시키기 ─────────
  const pxTo = (x, y, wx, wy, wz) => { P.set(wx, wy, wz); toScreen(P, ctx.cam, scr); return scr.behind ? 1e9 : Math.hypot(scr.x - x, scr.y - y); };
  function tap(x, y) {
    if (!active || !me || !world || ctx.mode !== 'field' || act === 'meet' || act === 'down') return;
    if (boss && boss.state === 'stand' && boss.fig.root.visible && pxTo(x, y, boss.x, boss.y + boss.fig.height * 0.55, boss.z) < TAP_PX) { mark(boss.x, boss.y, boss.z, 1.5, '#ff4a36'); challenge(); return; } // 보스가 먼저
    // 그다음 적과 항아리, 상자, 포탈
    let best = null, prop = -1, pad = null, bd = TAP_PX;
    for (let i = 0; i < foes.length; i++) {
      const f = foes[i]; if (!f.alive || !f.fig.root.visible) continue;
      const d = pxTo(x, y, f.x, f.y + f.fig.height * 0.55, f.z) - (f.boss ? 14 : 0); if (d < bd) { bd = d; best = f; }
    }
    const list = world.props;
    if (list) for (let i = 0; i < list.length; i++) {
      const p = list[i]; if (p.broken) continue;
      const d = pxTo(x, y, p.x, (p.y || 0) + 0.3, p.z); if (d < bd) { bd = d; prop = i; best = null; }
    }
    if (!bossOn()) for (const p of glow.pads) if (p.on) { const d = pxTo(x, y, p.x, world.groundY(p.x, p.z) + 0.4, p.z); if (d < bd) { bd = d; pad = p; best = null; prop = -1; } }
    if (PROPS.on && tapKeg(x, y, bd)) return; // 터지는 물건
    thief.grab(best); if (best && best.thief) zip.ask = gapOf(best, me) >= reach(); // 도적을 누르면 경공으로 쫓고, 다른 데를 누르면 그만 쫓아요
    if (best) { mark(best.x, best.y, best.z, 1.2, '#ff4a36'); if (gapOf(best, me) < kit().from) { if (act === 'sit') standUp(); clearGoal(); startFight(best, cd); } else { setGoal('foe', best.x, best.z, 1, false); goal.foe = best; } return; }
    if (pad) { mark(pad.x, world.groundY(pad.x, pad.z), pad.z, 1.6); setGoal('pad', pad.x, pad.z, 0.3, false); return; }
    if (prop >= 0) { const p = list[prop]; setGoal('prop', p.x, p.z, 0.95, false); goal.prop = prop; mark(p.x, p.y || 0, p.z, 1.1); return; }
    // 아무것도 아니면 땅
    ndc.set((x / view.w) * 2 - 1, 1 - (y / view.h) * 2); ray.setFromCamera(ndc, ctx.cam);
    floor.constant = -me.y; if (!ray.ray.intersectPlane(floor, P)) return; // 비탈에서는 주인공 높이로 한 번, 닿은 자리의 높이로 한 번 더 재요
    floor.constant = -world.groundY(P.x, P.z); if (!ray.ray.intersectPlane(floor, P)) return;
    const gx = clamp(P.x, world.size.x0 + 0.5, world.size.x1 - 0.5), gz = clamp(P.z, world.size.z0 + 0.5, world.size.z1 - 0.5);
    mark(gx, world.groundY(gx, gz), gz, 0.85);
    setGoal('spot', gx, gz, 0.02, false); zip.ask = true;
  }
  function mark(x, y, z, r, color = '#5dff6e') { fx('ring', V(x, y + 0.05, z), { color, size: r, secs: 0.45, flat: true }); snd('tap', { gain: 0.7 }); }

  // ───────── 들판 드나들기 ─────────
  function calmHero(wait) {
    tie.off(); lure = null; trek = herdT = 0; pourOn = false; pile.length = 0; stopAura(); rageOff(); zip.t = 0; zip.ask = fled = false; shotT = handT = 0; shotAt = null; act = 'idle'; hold = wait; foe = null; combo = 0; cd = 0; castT = 0; order = -1; running = false;
    craft.off();
    for (let i = 0; i < swings.length; i++) { swings[i].on = false; swings[i].foe = null; }
    clearRuns(); flowOff(); clearGoal(); here = null; padIn = true; me.v = 0; me.ix = 0; me.iz = 0; me.loop = ''; me.fig.speed = 0; beamT = 0; glow.pillar.visible = false;
  }
  function enter() { // 본체가 주인공을 세운 자리에서 시작해요
    if (!ready() || !grab()) return;
    flushTimers(); flushLoot(); active = true; since = 0; shunned.clear(); openGates(); nav.wipe(); dropBoss();
    stat = hunt.boost(heroStats()); uqSet(); soul.sync(); if (!(ctx.heroHp > 0)) ctx.heroHp = stat.hp;
    if (born !== S.way + S.job) { born = S.way + S.job; cool.fill(0); } // 전직했으면 새 스킬은 처음부터 다 쓸 수 있어요
    calmHero(0.5); syncBoss(); hunt.enter(); scatter(); ui('refresh');
  }
  function leave() {
    if (!active) return; hushAll();
    active = false; if (act === 'down') act = 'idle'; else ui('voice', null); /* 쓰러뜨린 보스의 말은 다시 설 때까지 남겨요 */ flushTimers(); flushLoot(); bagT = 0; bank(0.01); // 날아오던 보상은 바로 챙겨요
    gilt.off(); calmHero(0); dropTraps(); marks.clear(); bars.begin(ctx.cam); bars.end(); rings.show(null, null, 1);
    for (let i = foes.length - 1; i >= 0; i--) removeFoe(i); dropBoss(); pal.leave(); relic.leave(); hunt.leave(); soul.leave();
    keg.leave(); bait = wish = null;
    thief.leave();
    plates.length = 0; ui('plates', plates);
  }

  // ───────── 매 프레임 ─────────
  function step(dt) {
    if (!active || !world || !(dt >= 0) || !grab()) return;
    dt = Math.min(dt, 0.1); clock += dt;
    const live = ctx.mode === 'field' || ctx.mode === 'end'; // 제목과 캐릭터 고르기 화면에서는 서성이기만 해요
    if (live) since += dt;
    hits = 0; frame++; watchGates(dt); if (live) runTimers(dt); // 타이머로 닿는 타격도 이 프레임의 수에 같이 세요
    if (!active) return;
    if ((statT -= dt) <= 0) { statT = 0.25; stat = hunt.boost(heroStats()); uqSet(); soul.sync(); syncBoss(); }
    for (let i = 0; i < foes.length; i++) foes[i].d = gapOf(foes[i], me);
    for (let i = 0; i < foes.length; i++) { const f = foes[i]; let k = 0; if (f.mode === 'come') for (let j = 0; j < foes.length; j++) { const o = foes[j]; if (o.mode === 'come' && (o.d < f.d || (o.d === f.d && j < i))) k++; } f.rank = k; } // 몇째로 가까운지. 앞줄과 뒷줄을 나눠요
    truce = !live || act === 'meet' || act === 'sit' || act === 'down' || goal.kind === 'boss' || !!(ctx.ui && ctx.ui.blocking);
    if (live) { heroStep(dt); const id = brewStep(dt); if (BREW[id]) ui('log', '영약 종료', BREW[id].name, BREW[id].color); }
    if (!active) return;
    if (heroTick && ++heroQuiet > 3) heroTick(dt);
    foesStep(dt, live); trapStep(dt); if (live) { rivalStep(dt); autoStep(dt); } standStep(dt, live); blaze(dt); pal.step(dt, live); relic.step(dt, live); hunt.step(dt, live); showPads(dt); marks.update(dt); brawl.draw(dt); lootStep(dt);
    craft.step(dt, live); first.step(live ? dt : 0, live && calmNow());
    keg.step(dt, live); // 터지는 물건
    thief.step(dt, live);
    if (!live) { if (plates.length) { plates.length = 0; ui('plates', plates); } return; }
    pourStep(dt); sweepStep(dt); if (forged && !(ctx.ui && ctx.ui.anyOpen)) shine();
    trackZone(); stepPad(); jarGlint(dt); showPlates(); showBars();
    if ((uiT -= dt) <= 0) { uiT = 0.25; ui('refresh'); } // 차오르는 체력을 보여 줘요
  }
  function update(dt) { try { step(dt); } catch (e) { if (faults++ < 5) report(e, 'field'); } }

  return {
    enter, leave, tap, update, challenge, press, warp, forged(list) { forged = true; if (list) gilt.note(list); },
    bless(c, big) { if (!ready()) return; soul.sync(); const p = V(me.x, me.y + 0.07, me.z); fx('ring', p, { color: c, size: big ? 7 : 4.5, secs: 0.6, flat: true }); fx('burst', p, { color: c, size: big ? 4 : 2.8, secs: 0.6 }); for (let i = 0; i < (big ? 5 : 3); i++) fx('flow', V(me.x + Math.sin(i * 2.1) * 1.8, me.y + 0.5 + i * 0.4, me.z + Math.cos(i * 2.1) * 1.8), me.fig.chest, { n: 9, color: c, secs: 0.45 }); me.fig.flash(c, 0.25); }, // 탑에서 혼을 얹었어요
    summon, quiet, clear: () => !brood && !foes.some((f) => f.alive), // 던전과 탑이 써요. clear: 살아 있는 적이 하나도 없는지
    mid: () => (ready() && world.land ? arenaMid() : { x: 0, z: -30 }), // 던전과 탑에서 설 한가운데
    left: () => arena.left + foes.reduce((n, f) => n + (f.alive && !f.boss ? 1 : 0), 0), // 이 층에 남은 졸개의 수(아직 안 나온 것까지)
    regroup() { if (!active || !arena.on) return; for (const f of foes.slice()) if (f.alive && !f.boss && (f.mode === 'idle' || (rising() && f.d > 6)) && !(rising() && f.hp < f.max && f.d < 12)) banish(f); }, // 한참 못 잡았을 때: 아직 알아채지 못한 적을 치워요. 치운 만큼 다른 터에 다시 나와요
    heal(k) { if (!ready() || !me || act === 'down') return; ctx.heroHp = Math.min(stat.hp, ctx.heroHp + stat.hp * k); fx('num', overHead(0, 0.1), '', { cls: 'heal', val: Math.max(1, stat.hp * k), pre: '+' }); },
    get fighting() { return bossOn(); },
    red() { // 붉은 자리가 주인공 곁에 있는지. 그동안 스킬 빛이 옅어지고 말풍선이 안 떠요
      if (!active || !me) return false; const at = (h) => !!h && h.parts.some((p) => { const k = p.round ? 0 : (p.long || 0) / 2; return Math.hypot(p.x + Math.sin(p.yaw || 0) * k - me.x, p.z + Math.cos(p.yaw || 0) * k - me.z) < (p.round ? p.r : k) + 1.6; });
      return brawl.live || traps.some((t) => at(t.blow)) || foes.some((f) => f.alive && at(f.blow));
    },
    get owed() { return owed; },
    get busy() { return act === 'meet' || act === 'down' || bossOn(); },
    padOf(yard) { return ready() ? padOf(yard) : { x: 0, z: 4 }; },
    remap() { if (!ready()) return; gateRev = world.gateRev; wipes = 0; nav.wipe(); shunned.clear(); pathT = 0; }, // 땅이 바뀌었어요. 길 찾기 표를 비워요
    bossSpot() { // 고른 스테이지의 보스 앞에 설 자리
      if (!ready()) return null; const p = world.land && world.land.master; return p ? front(p, 6) : null;
    },
    skills: () => cool.map((left, k) => ({ left: Math.max(0, left), all: coolOf(k), on: order === k || (!!rage && kinOf(k) === 'rage'), link: tie.show(k, left) })), // link: 누르면 연계가 이어지는 남은 몫
    bossInfo() { // 단추에 쓸 보스 소식
      const D = bossOf(stageNow()), wait = Math.max(0, (gone.get(S.stage) || 0) - clock);
      return { D, state: boss && boss.state === 'fight' ? 'fight' : act === 'meet' || goal.kind === 'boss' ? 'meet' : wait > 0 ? 'wait' : 'stand', wait };
    },
    rivalAt: () => (bossOn() ? boss : hunt.seen()), // 겨루고 있는 보스나 대두목. 카메라가 둘을 같이 담아요
    get deep() { return bossOn() && boss.D.deep ? boss.D.deep : 0; }, redress, // deep: 지금 악몽(1)이나 지옥(2)의 보스와 싸우는지
    bossBar: () => (bossOn() ? { ink: boss.D.deep ? DEPTH.ink[boss.D.deep] : '', name: masterTitle(boss.D), lv: boss.D.lv, k: clamp(boss.hp / boss.max, 0, 1), hp: Math.max(0, boss.hp), max: boss.max, gauge: brawl.bar() } : hunt.bar()), // gauge: 무력화 게이지(boss_run.js의 bar)
    wave: () => (bossOn() ? 0 : hunt.waveNo()), storm: () => hunt.storm(), stone: () => (bossOn() ? null : hunt.stone()), // 몇째 물결인지, 부는 폭풍과 남은 초, 솟아 있는 비석의 자리
    thief: () => thief.mark(), golden: () => thief.share(), // 도적의 자리와 남은 몫, 황금 시간의 남은 몫
    ascend(name, color = GOLD) { // 전직하는 순간
      if (!me && !(ready() && grab())) return; const at = V(me.x, me.y + 0.06, me.z); cool.fill(0); hold = Math.max(hold, 1.1); // 새 스킬은 처음부터 다 쓸 수 있어요. 빛 속에 잠깐 서 있다가 떠나요
      beam(color, 2.2, 1.1); snd('ascend', { gain: 1 }); shake(0.03); buzz(60); fx('burst', at, { color, size: 4, secs: 1.2 }); fx('spark', me.fig.chest, { n: 30, color, power: 1.5 });
      for (let i = 0; i < 3; i++) later(i * 0.22, () => fx('ring', at, { color, size: 3 + i * 1.6, secs: 0.7, flat: true }));
    },
    nudge(dx, dz) { // 화살표: 그쪽으로 조금씩. 싸우는 중에도 움직여요
      if (!active || !me || !world || ctx.mode !== 'field' || act === 'meet' || act === 'down') return;
      thief.grab(null);
      const n = Math.hypot(dx, dz) || 1; setGoal('spot', clamp(me.x + (dx / n) * 2.2, world.size.x0 + 0.5, world.size.x1 - 0.5), clamp(me.z + (dz / n) * 2.2, world.size.z0 + 0.5, world.size.z1 - 0.5), 0.15, false); if (act === 'smash') act = 'move';
    },
  };
}
