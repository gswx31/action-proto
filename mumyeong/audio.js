// 무명검객 소리. 실제 녹음 조각(snd/*.mp3)을 겹쳐서 내고, 녹음에 없는 것(바람 가르는 소리, 쇠의 긴 울림, 낮은 쿵)만 셈으로 구워서 채워요.
//
// 같은 칸 안에도 성격이 아주 다른 조각이 섞여 있어요. metal_tap에서 맑은 챙은 0, 1, 2번이고 3, 4, 6번은 100 Hz짜리 둔한 쿵이에요.
// wood_break 0번은 2.5초인데 부러지는 소리는 0.13초, 0.36초, 0.62초 자리에만 있고 나머지는 낮게 웅웅대요.
// 그래서 아무거나 뽑지 않고, 조각마다 높이와 길이와 때리는 자리를 재어 보고 고른 것만 SETS에 적어 두었어요.
import { S, view, TAU, clamp, smooth, rnd, chance, pick, report } from './core.js';

const VOL = 0.9; // 전체 크기
const LOUD = 0.25; // 조각마다 가장 크게 들리는 20ms를 이 크기로 맞춰요. 아래 조리법에서 크기 1이 이만큼이에요

// 받아서 푸는 차례. 첫 화면과 싸움에 쓰는 것부터예요
const CELLS = [
  'wood_tap', 'fx_stamp', 'metal_tap', 'metal_break', 'metal_bite', 'paper_cut', 'wood_cut', 'step_dirt', 'soft_tap',
  'coin_tap', 'wood_break', 'crispy_break', 'step_leaves', 'step_wood', 'ceramic_break', 'ceramic_tap', 'coin_break', 'wood_squeeze',
];

// 재료 이름: [칸, 조각들, 이 아래를 걷어요(Hz), 이 위를 걷어요(Hz)]
// 조각은 번호이거나(첫 타격부터 끝까지) [번호, 시작(초), 길이(초)]예요
const SETS = {
  // 나무
  tok: ['wood_tap', [0, 1, 2]], // 또렷한 딱(1~1.7 kHz)
  thud: ['wood_tap', [3, 4, 5]], // 낮은 툭. 폰에서는 거의 안 들리고 이어폰에서 무게가 돼요
  chop: ['wood_cut', [3, 4, 5, 7]], // 칼 맞은 나무의 탁
  thock: ['wood_cut', [0, 1, 2]], // 칼이 나무에 박히는 턱(0.1~0.4 kHz)
  rip: ['wood_break', [[0, 0.619, 0.235]], 420], // 우지끈. 가장 크게 부러지는 데
  tear: ['wood_break', [[0, 0.13, 0.16], [0, 0.363, 0.19]], 420], // 우드득
  twig: ['wood_break', [[3, 0.018, 0.11], [3, 0.075, 0.12], [3, 0.12, 0.12]]], // 찌직
  pop: ['wood_break', [[3, 0.221, 0.03], [3, 0.078, 0.03], [3, 0.122, 0.03]]], // 똑 끊어지는 한순간(8 kHz)
  crisp: ['crispy_break', [[1, 0.033, 0.13], [2, 0.203, 0.22], [3, 0.243, 0.2], [7, 0.093, 0.25]], 300], // 바삭
  creak: ['wood_squeeze', [0, 3, 4, 5]], // 삐걱
  // 쇠
  chaeng: ['metal_tap', [0]], // 맑고 길게 우는 챙(2.5, 3.2, 4.5 kHz)
  ting: ['metal_tap', [1, 2]], // 같은 쇠의 짧은 팅
  cup: ['metal_tap', [5, 7]], // 묵직한 데(280 Hz)와 반짝이는 데(9 kHz)가 같이 있는 땡
  click: ['metal_break', [[6, 0, 0.05], [3, 0.003, 0.05], [5, 0.075, 0.05]]], // 날과 날이 부딪는 첫 순간
  clonk: ['metal_break', [1, [2, 0.013, 0.24], [2, 0.498, 0.25], [0, 0.157, 0.17]], 0, 2600], // 둔한 컹
  bowl: ['metal_bite', [0]], // 치자마자 길게 우는 쇠. 늘이면 징이 돼요
  spring: ['metal_bite', [1, 2]], // 조금 뒤에 피어나는 쇠 울림
  scrape: ['metal_bite', [5, [7, 0.1, 0.9]], 500], // 쇠가 쇠를 스치는 스릉
  coin: ['coin_tap', [0, 1, 2, 3]],
  pile: ['coin_break', [[2, 0.26, 0.21], 4, 5, 6]], // 엽전 위에 엽전이 떨어져요
  shuffle: ['coin_break', [[0, 0.1, 0.6], [1, 0.08, 0.6], [3, 0, 0.6], [7, 0, 0.6]]], // 한 줌이 짤그락
  // 그 밖
  stamp: ['fx_stamp', [1]], // 앞이 또렷한 낮은 쿵(100 Hz)
  clack: ['fx_stamp', [[0, 0.105, 0.13], [2, 0, 0.17]]], // 딸깍
  soft: ['soft_tap', [0, 2, 3, 4]], // 말랑한 툭
  jarA: ['ceramic_break', [3, 5, 6]], // 와장창
  jarB: ['ceramic_break', [0, 1, 2, 4, 7]], // 쨍그랑
  ping: ['ceramic_tap', [0, 1, 2, 4, 6]], // 사기 조각이 틱
  paper: ['paper_cut', [1, 4, 6, [3, 0.09, 0.4]]],
  dirt: ['step_dirt', [0, 2, 3, 4, 5, 6, 8, 9]], // 1, 7번은 두 번에 나눠 디뎌서 발과 안 맞아요
  leaf: ['step_leaves', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]],
  plank: ['step_wood', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]],
};

// 지역마다 쓰는 배경음은 main.js의 AIR가 골라요. 같은 녹음을 다르게 걸러서 여섯 지역이 저마다 다르게 들려요: birds 산길, wind 대숲, night 산채, snow 설산, maple 혈림, demon 마교
// 배경음: [크기, 이 아래를 걷어요(Hz), 이 위를 걷어요(Hz)]
// birds는 녹음의 94%가 낮은 웅웅거림이라 걷어 내고 나면 새소리만 작게 남아요. 그만큼 키운 숫자라 들리는 크기는 나머지와 비슷해요
// 네 번째부터: 녹음 이름(없으면 제 이름), 빠르기. 느리게 틀면 낮고 넓은 바람이 돼요
const AMB = {
  night: [0.18, 900, 7000], wind: [0.3, 90, 0], birds: [0.7, 700, 0],
  snow: [0.34, 260, 5200, 'wind', 1.12], // 높고 메마른 눈바람
  maple: [0.26, 90, 2600, 'wind', 0.86], // 낮게 스치는 숲바람
  demon: [0.24, 300, 3000, 'night', 0.62], // 느려진 풀벌레가 낮게 울어요
};

// 5음계(솔 라 도 레 미 솔)와 거기서 고른 세 음
const SCALE = [1, 9 / 8, 4 / 3, 3 / 2, 27 / 16, 2];
const TRIOS = [[0, 2, 4], [1, 3, 5], [0, 3, 5], [2, 3, 5]];

const TOP = 1; // 붐벼도 꼭 내는 소리
const STILL = 2; // 빠르기를 흔들지 않는 소리
const NONE = {};

// ───────── 조각 다듬기 ─────────
// 무음(0.003 이하가 0.12초 넘게)으로 나눈 [처음, 끝] 목록
function gaps(d, sr) {
  const gap = 0.12 * sr, least = 0.03 * sr, out = [];
  let a = -1, last = -1;
  for (let i = 0; i < d.length; i++) {
    if (d[i] > 0.003 || d[i] < -0.003) { if (a < 0) a = i; last = i; }
    else if (a >= 0 && i - last > gap) { if (last - a > least) out.push([a, last]); a = -1; }
  }
  if (a >= 0 && last - a > least) out.push([a, last]);
  return out;
}
// 조각 안에서 귀에 또렷이 들리는 첫 타격 자리. 녹음마다 앞에 붙은 부스럭거림의 길이가 달라서, 여기부터 틀어야 때리는 순간에 소리가 붙어요.
// 400 Hz 위만 남겨 2.5ms씩 재고, 가장 큰 덩어리의 35%를 처음 넘는 데를 골라요
function lead(d, a, b, sr) {
  const n = Math.max(16, Math.round(0.0025 * sr)), e = new Float32Array(Math.ceil((b - a) / n) + 1), k = 1 - Math.exp(-TAU * 400 / sr);
  let lo = 0, top = 0, j = 0;
  for (let i = a; i < b; i++) { lo += k * (d[i] - lo); const h = d[i] - lo; e[((i - a) / n) | 0] += h * h; }
  for (let i = 0; i < e.length; i++) if (e[i] > top) top = e[i];
  while (j < e.length - 1 && e[j] < top * 0.1225) j++;
  return a + j * n;
}
// 낮은 쪽(high)이나 높은 쪽을 걷는 거르개. x를 그 자리에서 고쳐요
function sieve(x, sr, f, high) {
  const w = TAU * Math.min(f, sr * 0.45) / sr, c = Math.cos(w), al = Math.sin(w) / 1.414, a0 = 1 + al;
  const b1 = (high ? -1 - c : 1 - c) / a0, b0 = Math.abs(b1) / 2, a1 = -2 * c / a0, a2 = (1 - al) / a0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = x[i], y = b0 * (v + x2) + b1 * x1 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = v; y2 = y1; y1 = y; x[i] = y;
  }
}
// 앞 1.5ms와 끝 10ms를 부드럽게 하고, 가장 크게 들리는 20ms를 재서 크기를 맞춰요
function finish(x, sr) {
  const n = x.length, a = Math.min(n >> 1, Math.round(0.0015 * sr)), z = Math.min(n >> 1, Math.round(0.01 * sr)), w = Math.max(1, Math.min(n, Math.round(0.02 * sr)));
  for (let i = 0; i < a; i++) x[i] *= i / a;
  for (let i = 0; i < z; i++) x[n - 1 - i] *= i / z;
  let sum = 0, top = 1e-9, peak = 1e-6;
  for (let i = 0; i < n; i++) {
    const v = x[i]; sum += v * v; if (i >= w) sum -= x[i - w] * x[i - w];
    if (sum > top) top = sum;
    if (v > peak) peak = v; else if (-v > peak) peak = -v;
  }
  const g = Math.min(LOUD / Math.sqrt(top / w), 1.1 / peak, 8);
  for (let i = 0; i < n; i++) x[i] *= g;
}
// 배경음의 끝 1초를 처음 1초에 겹쳐 녹여요. 돌려준 자리(초)까지만 돌리면 끝에서 처음으로 이음매 없이 넘어가요
function knit(buf) {
  const f = Math.min(Math.round(buf.sampleRate), buf.length >> 2), end = buf.length - f;
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < f; i++) { const k = (i / f) * Math.PI / 2; d[i] = d[i] * Math.sin(k) + d[end + i] * Math.cos(k); }
  }
  return end / buf.sampleRate;
}
// 0에서 1로 올랐다가 0으로 내려오는 언덕. 꼭대기는 top 자리
const hump = (u, top) => smooth(0, 1, u < top ? u / top : (1 - u) / (1 - top));

export function makeSnd() {
  const AC = window.AudioContext || window.webkitAudioContext;
  let ctx = null, mix = null, hall = null, master = null, blank = null, white = null;
  let muted = null; // setMute를 부르기 전에는 null이고, 그때는 저장된 S.mute를 따라요
  let touched = false, broken = !AC, armed = false, woke = -1e9, nap = 0;

  const amp = (v) => { const n = ctx.createGain(); n.gain.value = v; return n; };
  const filt = (type, f, q = 0.7) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; return n; };
  const osc = (type, f) => { const n = ctx.createOscillator(); n.type = type; n.frequency.value = f; return n; };
  const glide = (param, v, k = 0.05) => param.setTargetAtTime(v, ctx.currentTime, k); // 툭 끊기지 않게 옮겨요
  const quiet = (p) => { if (p && p.catch) p.catch(() => {}); };

  // ───────── 켜고 재우기 ─────────
  function boot() {
    try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { try { ctx = new AC(); } catch (e2) { broken = true; return false; } }
    // 모든 소리는 mix로 모이고, 잔향(hall)과 함께 압축기 하나와 전체 크기를 지나 스피커로 나가요
    const press = ctx.createDynamicsCompressor(), verb = ctx.createConvolver();
    press.threshold.value = -12; press.knee.value = 12; press.ratio.value = 3; press.attack.value = 0.003; press.release.value = 0.16;
    mix = amp(1); master = amp(VOL); hall = filt('highpass', 190); verb.normalize = false;
    mix.connect(press); hall.connect(verb); verb.connect(press); press.connect(master); master.connect(ctx.destination);
    blank = ctx.createBuffer(1, 1, 22050);
    ctx.onstatechange = () => { // 화면을 얼른 껐다 켜거나 전화가 왔다 가면 우리가 부르지 않아도 상태가 바뀌어요
      if (ctx.state === 'running') { disarm(); rest(); } else if (!muted && !document.hidden) { quiet(ctx.resume()); arm(); }
    };
    document.addEventListener('visibilitychange', apply);
    for (const set in BAKE) job(() => put(set, BAKE[set]()));
    job(() => { verb.buffer = valley(); });
    preload(); rouse(); ambGo();
    return true;
  }
  function wake() {
    touched = true;
    if (muted === null) muted = !!S.mute;
    if (muted || broken || (ctx && ctx.state === 'running')) return;
    woke = performance.now();
    if (!ctx && !boot()) return;
    quiet(ctx.resume());
    const s = ctx.createBufferSource(); s.buffer = blank; s.connect(ctx.destination); s.start(0); // 아이폰은 누름 안에서 무엇이든 한 번 틀어야 풀려요
    if (ctx.state !== 'running') arm();
  }
  // 폰 브라우저는 손가락을 댈 때가 아니라 뗄 때 소리를 풀어 줘요. 아직 안 켜졌으면 다음 손짓에 한 번 더 켜요
  const GESTURES = ['pointerup', 'touchend', 'click', 'keydown'];
  const poke = () => wake();
  function arm() { if (armed) return; armed = true; for (const e of GESTURES) window.addEventListener(e, poke, true); }
  function disarm() { if (!armed) return; armed = false; for (const e of GESTURES) window.removeEventListener(e, poke, true); }

  const rest = () => { if (muted || document.hidden) quiet(ctx.suspend()); };
  function apply() { // 소리 끔과 화면 숨김에 맞춰 재우거나 깨워요
    if (!ctx) return;
    clearTimeout(nap);
    if (muted || document.hidden) {
      glide(master.gain, 0, 0.012);
      if (document.hidden) rest(); else nap = setTimeout(rest, 90);
      return;
    }
    glide(master.gain, VOL, 0.03);
    if (ctx.state !== 'running') { woke = performance.now(); quiet(ctx.resume()); arm(); }
  }
  function setMute(m) {
    muted = !!m;
    if (!muted && touched && !ctx) { wake(); return; } // 끈 채로 시작했다가 처음 켰어요
    apply(); rouse();
  }

  // ───────── 받고, 풀고, 자르기 ─────────
  // 자르고 굽는 일은 한 번에 하나씩 나눠 해서 화면이 멈칫하지 않게 해요
  const jobs = [];
  let busy = false;
  function job(f) { jobs.push(f); if (!busy) { busy = true; setTimeout(pump, 0); } }
  function pump() {
    const f = jobs.shift();
    if (!f) { busy = false; return; }
    try { f(); } catch (e) { report(e, 'snd'); }
    setTimeout(pump, 0);
  }

  const pull = (file) => fetch('snd/' + file + '.mp3').then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null);
  const decode = (raw) => new Promise((ok, no) => { const p = ctx.decodeAudioData(raw, ok, no); if (p && p.then) p.then(ok, no); });
  const raws = {}; // 칸 → 받아 둔 파일(약속)
  let poured = false;
  function preload() {
    if (broken) return;
    for (const c of CELLS) if (!raws[c]) raws[c] = pull(c);
    if (!ctx || poured) return; // 푸는 것은 처음 손댄 뒤에 해요
    poured = true;
    for (const c of CELLS) raws[c].then((raw) => (raw ? decode(raw) : null)).catch(() => null).then((b) => job(() => cutCell(c, b)));
  }

  const bank = {}; // 재료 이름 → AudioBuffer 배열
  const used = {}; // 재료 이름 → 바로 앞에 쓴 번호
  const late = []; // 아직 안 풀린 재료를 기다리는 층(첫 손짓에 난 소리가 통째로 사라지지 않게)
  function put(set, arr) {
    bank[set] = arr; todo.delete(set);
    for (let i = late.length - 1; i >= 0; i--) {
      const L = late[i]; if (L[0] !== set) continue;
      late.splice(i, 1);
      if (ctx.currentTime - L[6] > 0.35) continue;
      vOut = L[5]; vT = Math.max(L[6], ctx.currentTime); vR = L[7]; vTop = 1;
      lay(L[0], L[1], L[2], L[3], L[4]);
    }
  }
  function cutCell(cell, buf) { // buf가 null이면(받기나 풀기 실패) 그 재료는 비워 두고 소리 없이 지나가요
    const d = buf ? buf.getChannelData(0) : null, sr = buf ? buf.sampleRate : 1, seg = d ? gaps(d, sr) : [];
    for (const set in SETS) {
      const [from, list, hp, lp] = SETS[set]; if (from !== cell) continue;
      const out = [];
      for (const p of list) {
        const whole = typeof p === 'number', g = seg[whole ? p : p[0]]; if (!g) continue;
        const a = Math.max(0, Math.round((whole ? lead(d, g[0], g[1], sr) : g[0] + p[1] * sr) - 0.002 * sr)); // 앞 2ms
        const b = Math.min(d.length, Math.round((whole ? g[1] : Math.min(g[1], g[0] + (p[1] + p[2]) * sr)) + 0.01 * sr)); // 끝 10ms
        if (b - a > 0.01 * sr) out.push(snip(d, a, b, sr, hp, lp));
      }
      put(set, out);
    }
    if (cell === 'crispy_break') rouse(); // 모닥불이 이 조각을 기다리고 있어요
  }
  function snip(d, a, b, sr, hp, lp) {
    const from = hp || lp ? Math.max(0, a - Math.round(0.05 * sr)) : a, y = d.slice(from, b); // 거르개가 자리를 잡도록 조금 앞에서부터 걸러요
    if (hp) { sieve(y, sr, hp, true); sieve(y, sr, hp, true); }
    if (lp) sieve(y, sr, lp, false);
    const x = y.subarray(a - from), out = ctx.createBuffer(1, x.length, sr);
    finish(x, sr); out.getChannelData(0).set(x);
    return out;
  }

  // ───────── 셈으로 굽기. 켤 때 한 번만 만들고 다음부터는 녹음 조각과 똑같이 틀어요 ─────────
  function made(secs, fill, sr = ctx.sampleRate, raw = false) {
    const b = ctx.createBuffer(1, Math.max(64, Math.round(secs * sr)), sr), x = b.getChannelData(0);
    fill(x, sr); if (!raw) finish(x, sr);
    return b;
  }
  const many = (n, f) => Array.from({ length: n }, () => f());
  // 바람: 하얀 잡음을 띠 하나로 거르고, 띠의 높이(freq)와 크기(loud)를 시간에 따라 움직여요. u는 0에서 1까지, air는 위에 얹는 쉭 소리
  function windy(secs, q, freq, loud, air) {
    return made(secs, (x, sr) => {
      const n = x.length, k = 1 / q;
      let p = 0, r = 0, lo = 0, g = 0, a1 = 0, a = 0;
      for (let i = 0; i < n; i++) {
        if (!(i & 15)) { const u = i / n; g = Math.tan(Math.PI * Math.min(freq(u), sr * 0.45) / sr); a1 = 1 / (1 + g * (g + k)); a = loud(u, i / sr); }
        const v = Math.random() * 2 - 1, b = a1 * (p + g * (v - r)), l = r + g * b;
        p = 2 * b - p; r = 2 * l - r; lo += 0.5 * (v - lo);
        x[i] = (b * k + (v - lo) * air * a) * a;
      }
    });
  }
  // from에서 high로 휙 올랐다가 to로 내려오는 바람
  const whoosh = (secs, from, high, to, q, air, top) => windy(secs, q,
    (u) => { const base = u < top ? from : to; return base * Math.pow(high / base, hump(u, top)); },
    (u) => Math.pow(hump(u, top), 1.2), air);
  // 저마다 잦아드는 사인 여러 개. [높이(Hz), 크기, 다 잦아드는 시간(초), 피어나는 시간(초)]
  function bell(secs, list, sr) {
    return made(secs, (x, rate) => {
      for (const [f, a, fade, up = 0.0008] of list) {
        const w = TAU * f / rate, c = 2 * Math.cos(w), fall = Math.pow(0.001, 1 / (fade * rate)), rise = 1 - Math.exp(-1 / (up * rate)), ph = rnd(TAU);
        let y1 = Math.sin(ph - w), y2 = Math.sin(ph - 2 * w), e = a, q = 0;
        for (let i = 0; i < x.length; i++) { const y = c * y1 - y2; y2 = y1; y1 = y; e *= fall; q += (1 - q) * rise; x[i] += y * e * q; }
      }
    }, sr);
  }
  // from에서 to로 떨어지는 쿵. drive가 크면 배음이 생겨서 작은 폰 스피커에서도 느껴져요
  function thump(secs, from, to, drop, drive) {
    return made(secs, (x, sr) => {
      const top = Math.tanh(drive); let ph = 0;
      for (let i = 0; i < x.length; i++) {
        const t = i / sr; ph += TAU * (to + (from - to) * Math.exp(-t / drop)) / sr;
        x[i] = Math.tanh(Math.sin(ph) * drive * Math.exp(-3.4 * t / secs)) / top;
      }
    });
  }
  const BAKE = {
    // 치기 직전: 짧고 맑은 두 음(2.0, 3.0 kHz)
    cue: () => [made(0.125, (x, sr) => {
      for (const [at, f] of [[0, 1976], [0.04, 2960]]) {
        const from = Math.round(at * sr);
        for (let i = from; i < x.length; i++) {
          const t = (i - from) / sr, w = TAU * f * t;
          x[i] += (Math.sin(w) + 0.16 * Math.sin(2 * w) + 0.05 * Math.sin(3.01 * w)) * Math.min(1, t / 0.002) * Math.exp(-t / 0.026);
        }
      }
    })],
    swish: () => many(5, () => whoosh(0.16, 650, 3300, 800, 2, 0.18, rnd(0.4, 0.5))),
    dum: () => [thump(0.1, 240, 118, 0.03, 1.6)], // 폰 스피커가 낼 수 있는 높이의 쿵
    // 칼날의 울림. metal_tap 0번의 배음 높이에 맞춰서 녹음과 한 덩어리로 들려요. 3158과 3169처럼 바짝 붙은 짝이 일렁임을 만들어요
    blade: () => [bell(1.15, [[1579, 0.35, 0.9], [2530, 0.4, 0.9], [3158, 1, 1.35], [3169, 0.6, 1.2], [4503, 0.5, 0.85], [4519, 0.3, 0.8], [5831, 0.3, 0.65], [6880, 0.2, 0.5], [8359, 0.1, 0.3]])],
    spark: () => many(2, () => made(0.16, (x, sr) => { // 불티가 튀는 치익
      let lo = 0; for (let i = 0; i < x.length; i++) { const v = Math.random() * 2 - 1; lo += 0.45 * (v - lo); x[i] = (v - lo) * Math.exp(-i / sr / 0.032); }
    })),
    lump: () => [thump(0.18, 80, 45, 0.06, 1.5)], // 아주 낮은 쿵. 때리는 소리의 바닥
    sweep: () => many(4, () => whoosh(0.28, 260, 1900, 320, 1.5, 0.1, rnd(0.42, 0.52))),
    skin: () => [made(0.95, (x, sr) => { // 큰북: 치는 순간 살짝 높았다가 내려앉는 바탕음, 가죽이 떠는 배음들, 채가 닿는 소리
      for (const [m, a, fade] of [[1, 1, 0.85], [1.59, 0.55, 0.42], [2.14, 0.4, 0.32], [2.65, 0.3, 0.26], [3.16, 0.2, 0.2], [4.06, 0.12, 0.14]]) {
        const fall = Math.pow(0.001, 1 / (fade * sr)), sink = Math.exp(-1 / (0.03 * sr)); let ph = 0, e = a, up = 0.55;
        for (let i = 0; i < x.length; i++) { ph += TAU * 72 * m * (1 + up) / sr; up *= sink; e *= fall; x[i] += Math.sin(ph) * e; }
      }
      const n = Math.round(0.05 * sr); let lo = 0;
      for (let i = 0; i < n; i++) { lo += 0.3 * (Math.random() * 2 - 1 - lo); x[i] += lo * 1.4 * (1 - i / n) ** 2; }
      for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * 1.3);
    }, 24000)],
    chime: () => [bell(1.1, [[1174.7, 1, 1], [1179.4, 0.45, 0.9], [3237, 0.4, 0.45], [6348, 0.16, 0.2]])], // 처마 끝 풍경
    unsheath: () => many(2, () => windy(0.36, 5, (u) => 2100 * Math.pow(3.1, Math.pow(u, 1.4)), // 칼집을 스치며 올라가는 스르르
      (u, t) => Math.pow(u, 1.2) * clamp((1 - u) / 0.12, 0, 1) * (0.72 + 0.28 * Math.sin(TAU * (75 + 55 * u) * t)), 0.06)),
    deep: () => [thump(0.45, 96, 38, 0.12, 2)],
    gust: () => many(3, () => whoosh(0.62, 180, 1200, 240, 0.9, 0.05, rnd(0.16, 0.24))),
    // 징: 0.35배로 늘인 metal_bite의 배음(123, 196 Hz)에 맞춘 낮은 사인들과, 조금 뒤에 피어나는 위쪽 배음
    gong: () => [bell(3.8, [[61.6, 0.5, 4.2, 0.01], [97.8, 0.8, 4, 0.01], [123.2, 0.6, 3.4, 0.01], [195.7, 1, 3.6, 0.004], [196.9, 0.6, 3.2, 0.004], [293, 0.45, 2.6, 0.05],
      [391.4, 0.5, 2.4, 0.1], [466, 0.3, 2, 0.2], [587, 0.3, 1.8, 0.3], [783, 0.22, 1.4, 0.35], [1108, 0.12, 1, 0.4]], 22050)],
    // 여기부터는 스킬과 장비와 포탈. 짧게 굽거나 낮은 표본으로 구워서 켤 때 오래 걸리지 않아요
    dart: () => many(3, () => whoosh(0.1, 1900, 6400, 2600, 2.6, 0.3, rnd(0.3, 0.42))), // 단검이 스치는 짧고 높은 바람
    fog: () => many(2, () => windy(0.7, 0.8, (u) => 700 + 1900 * hump(u, 0.3), (u) => Math.pow(hump(u, 0.18), 1.3), 0.22)), // 안개가 퍼지는 쉬익
    bubble: () => many(2, () => made(0.5, (x, sr) => { // 낮은 데서 톡톡 올라오는 거품
      for (let k = 0, at = 0.02; k < 6; k++, at += rnd(0.05, 0.085)) {
        const f = rnd(150, 270), g = rnd(0.5, 1), from = Math.round(at * sr), len = Math.min(x.length - from, Math.round(0.07 * sr)); let ph = 0;
        for (let i = 0; i < len; i++) { const u = i / len; ph += TAU * f * (1 + 1.1 * u * u) / sr; x[from + i] += Math.sin(ph) * g * Math.min(1, u * 12) * (1 - u) ** 1.6; }
      }
    }, 22050)),
    suck: () => [windy(0.74, 1.7, (u) => 230 * Math.pow(9, u), (u) => Math.pow(u, 1.7) * clamp((1 - u) / 0.05, 0, 1), 0.08)], // 점점 커지며 올라가다 뚝 끊겨서 빨려 드는 것처럼 들려요
    glass: () => [bell(0.42, [[2637, 1, 0.4], [2645, 0.4, 0.36], [5290, 0.35, 0.2], [7420, 0.18, 0.12]])], // 바닥에 떨어진 쇠의 쨍
    crystal: () => [bell(1.25, [[1566, 1, 1.4], [1571, 0.5, 1.2], [3132, 0.42, 0.8], [4715, 0.24, 0.5], [6290, 0.1, 0.3]], 24000)], // 좋은 장비에만 쓰는 맑은 종
    rise: () => [bell(1.5, [[293.7, 0.8, 1.9, 0.05], [391.6, 0.8, 1.9, 0.16], [495.6, 0.7, 1.8, 0.28], [587.4, 0.7, 1.8, 0.4], [783.1, 0.4, 1.6, 0.5]], 22050)], // 아래 음부터 차례로 피어나는 화음
    // 큰 스킬: 번개, 떨어지는 것, 용, 땅 울림, 도는 칼
    arc: () => many(3, () => made(0.26, (x, sr) => { // 지직: 아주 짧은 터짐이 촘촘하다가 드문드문해져요
      let e = 0, lo = 0, next = 0; for (let i = 0; i < x.length; i++) { const t = i / sr; if (i >= next) { e = rnd(0.35, 1) * Math.exp(-t / 0.1); next = i + rnd(0.002, 0.006 + t * 0.07) * sr; } e *= Math.exp(-1 / (0.0022 * sr)); const v = Math.random() * 2 - 1; lo += 0.55 * (v - lo); x[i] = (v - lo * 0.6) * e; }
    })),
    slam: () => [made(0.85, (x, sr) => { // 큰 것이 내리꽂히는 쿠웅. 배음이 있어서 폰에서도 묵직해요
      let ph = 0, lo = 0; for (let i = 0; i < x.length; i++) { const t = i / sr; ph += TAU * (42 + 128 * Math.exp(-t / 0.05)) / sr; lo += 0.09 * (Math.random() * 2 - 1 - lo); x[i] = Math.tanh(Math.sin(ph) * 2.4 * Math.exp(-t / 0.2)) + lo * 2.6 * Math.exp(-t / 0.16); }
    }, 24000)],
    rumble: () => many(2, () => made(1.1, (x, sr) => { // 땅이 우르르. 낮은 잡음이 불규칙하게 출렁여요
      let a = 0, b = 0, w = 1, to = 1; for (let i = 0; i < x.length; i++) { const u = i / x.length; if (!(i % 900)) to = rnd(0.35, 1); w += (to - w) * 0.004; a += 0.045 * (Math.random() * 2 - 1 - a); b += 0.045 * (a - b); x[i] = Math.tanh(b * 14) * w * Math.min(1, u * 14) * (1 - u) ** 1.5; }
    }, 22050)),
    growl: () => [made(1.15, (x, sr) => { // 용: 목 깊은 데서 떠는 소리. 톱니파 둘을 목청 두 군데(420, 1100 Hz)로 울려요
      let p1 = 0, p2 = 0; const band = (f, q) => { const w = TAU * f / sr, al = Math.sin(w) / (2 * q), a0 = 1 + al, c = Math.cos(w); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; return (v) => { const y = (al * (v - x2) + 2 * c * y1 - (1 - al) * y2) / a0; x2 = x1; x1 = v; y2 = y1; y1 = y; return y; }; };
      const f1 = band(420, 2.2), f2 = band(1100, 2.6), f0 = band(190, 1.6);
      for (let i = 0; i < x.length; i++) {
        const u = i / x.length, t = i / sr, f = 58 + 46 * hump(u, 0.28) + 5 * Math.sin(TAU * 27 * t); p1 = (p1 + f / sr) % 1; p2 = (p2 + (f * 1.013) / sr) % 1;
        const v = (p1 + p2 - 1) * (0.7 + 0.3 * Math.sin(TAU * 31 * t)) + (Math.random() * 2 - 1) * 0.35; x[i] = Math.tanh((f0(v) * 1.4 + f1(v) * 1.5 + f2(v) * 0.7) * 1.8) * Math.pow(hump(u, 0.22), 0.8);
      }
    }, 24000)],
    // 발밑: 돌은 또각, 눈은 뽀드득, 물은 찰박
    slab: () => many(4, () => bell(0.09, [[rnd(720, 860), 1, 0.045], [rnd(1500, 1750), 0.5, 0.03], [rnd(2900, 3300), 0.28, 0.018], [rnd(230, 270), 0.7, 0.05]])),
    squeak: () => many(4, () => made(0.17, (x, sr) => { // 눈이 눌리며 잘게 부서져요
      const low = rnd(0.2, 0.3); let e = 0, lo = 0, hi = 0, next = 0;
      for (let i = 0; i < x.length; i++) { const u = i / x.length; if (i >= next) { e = rnd(0.4, 1) * hump(u, 0.35); next = i + rnd(0.0015, 0.004) * sr; } e *= Math.exp(-1 / (0.0016 * sr)); lo += low * (Math.random() * 2 - 1 - lo); hi += 0.05 * (lo - hi); x[i] = (lo - hi) * (e + 0.16 * hump(u, 0.3)); }
    })),
    slosh: () => many(4, () => made(0.26, (x, sr) => { // 물이 튀고 방울이 떨어져요
      let lo = 0, hi = 0; for (let i = 0; i < x.length; i++) { const u = i / x.length; lo += (0.34 - 0.2 * u) * (Math.random() * 2 - 1 - lo); hi += 0.03 * (lo - hi); x[i] = (lo - hi) * Math.pow(hump(u, 0.12), 1.8); }
      for (let k = 0; k < 3; k++) { const f = rnd(620, 1250), from = Math.round(rnd(0.05, 0.17) * sr), len = Math.min(x.length - from, Math.round(0.045 * sr)); let ph = 0; for (let i = 0; i < len; i++) { const u = i / len; ph += TAU * f * (1 + 0.7 * u) / sr; x[from + i] += Math.sin(ph) * 0.22 * Math.min(1, u * 14) * (1 - u) ** 2; } }
    }, 24000)),
    spun: () => many(2, () => windy(0.62, 1.8, (u) => 900 + 900 * Math.abs(Math.sin(u * Math.PI * 4)), (u) => Math.pow(Math.abs(Math.sin(u * Math.PI * 4)), 1.6) * (1 - u * 0.55), 0.14)), // 도는 칼: 휙휙휙휙
  };
  const todo = new Set([...Object.keys(SETS), ...Object.keys(BAKE)]); // 아직 준비가 안 된 재료
  // 골짜기의 잔향: 가까운 나무에 부딪쳐 오는 메아리 몇 개와, 높은 소리부터 사그라드는 꼬리
  function valley() {
    const sr = ctx.sampleRate, secs = view.low ? 0.9 : 1.7, n = Math.round(secs * sr), b = ctx.createBuffer(2, n, sr), fall = Math.pow(0.001, 1 / n), dull = Math.exp(-3 / sr);
    for (let c = 0; c < 2; c++) {
      const x = b.getChannelData(c);
      let lo = 0, e = 1, k = 0.5, sum = 0;
      for (let i = Math.round(0.012 * sr); i < n; i++) { lo += (0.07 + k) * (Math.random() * 2 - 1 - lo); k *= dull; e *= fall; x[i] = lo * e; }
      for (let i = 0; i < 6; i++) x[Math.round(rnd(0.016, 0.09) * sr)] += (chance(0.5) ? 1 : -1) * rnd(2, 5) * (1 - i / 8);
      for (let i = 0; i < n; i++) sum += x[i] * x[i];
      const g = 0.3 / Math.sqrt(sum || 1);
      for (let i = 0; i < n; i++) x[i] *= g;
    }
    return b;
  }

  // ───────── 겹쳐 내기 ─────────
  let vOut = null, vT = 0, vR = 1, vTop = 0; // 지금 만들고 있는 소리의 출구, 시작 시각, 빠르기, 꼭 내야 하는지
  const ends = new Float64Array(44); // 나고 있는 층들이 끝나는 시각. 빈자리가 없으면 새 층을 내지 않아요
  function slot(end) {
    const t = ctx.currentTime, n = vTop ? 44 : 30;
    for (let i = 0; i < n; i++) if (ends[i] <= t) { ends[i] = end; return true; }
    return false;
  }
  function voice(gain, pan, wet) {
    const g = amp(gain); let out = g;
    if (ctx.createStereoPanner && Math.abs(pan) > 0.04) { const p = ctx.createStereoPanner(); p.pan.value = clamp(pan, -1, 1) * 0.8; g.gain.value = gain * 1.3; g.connect(p); out = p; }
    out.connect(mix);
    if (wet) { const w = amp(wet); out.connect(w); w.connect(hall); }
    return g;
  }
  // 한 층: 재료 하나를 g 크기, r 빠르기로 at초 뒤에. secs를 주면 그 길이로 줄여요
  function lay(set, g = 1, r = 1, at = 0, secs = 0) {
    const arr = bank[set];
    if (!arr) { if (todo.has(set) && late.length < 24) late.push([set, g, r, at, secs, vOut, vT, vR]); return; }
    if (!arr.length) return;
    let i = (Math.random() * arr.length) | 0;
    if (arr.length > 1 && i === used[set]) i = (i + 1) % arr.length; // 바로 앞에 쓴 조각은 피해요
    used[set] = i;
    const b = arr[i], rate = r * vR, t = vT + at, full = b.duration / rate, cut = secs > 0 && secs < full;
    if (!slot(t + (cut ? secs : full))) return;
    const s = ctx.createBufferSource(), k = amp(g);
    s.buffer = b; s.playbackRate.value = rate; s.connect(k); k.connect(vOut); s.start(t);
    if (cut) { k.gain.setValueAtTime(g, t); k.gain.setTargetAtTime(0, t + secs * 0.4, secs * 0.13); s.stop(t + secs); }
  }

  // 조리법: [잔향, 성질, 층들]
  let odd = false, chain = 0, chainAt = -9, felled = 0, fellAt = -9; // felled: 잇달아 쓰러뜨린 수
  const COOK = {
    tap: [0.05, TOP, () => { lay('tok', 0.3, 1.5); lay('thud', 0.2, 1.3); }],
    swing: [0.2, 0, () => lay('swish', 0.42, rnd(0.92, 1.1))],
    swingBig: [0.3, 0, () => { lay('sweep', 0.62); lay('swish', 0.18, 0.75, 0.06); }],
    hit: [0.25, 0, () => { // 나무 가면을 치는 딱. 두드린 나무와 칼 맞은 나무를 번갈아 써요
      odd = !odd;
      if (odd) { lay('tok', 0.95, rnd(0.94, 1.1)); lay('thud', 0.55); } else { lay('chop', 1.05, rnd(0.94, 1.1)); lay('tok', 0.42, rnd(1.15, 1.35)); }
    }],
    hitBig: [0.4, TOP, () => { lay('tok', 1, 0.8); lay('chop', 1, 0.82); lay('tear', 0.75, 1.1, 0.008, 0.15); lay('lump', 1.2, 1.2); lay('dum', 0.7); }],
    clang: [0.75, TOP | STILL, () => { // 완벽하게 받아친 챙. 첫 순간의 딱, 맑은 녹음, 0.8초 울림, 아래를 받치는 무게
      chain = vT - chainAt < 1.1 ? Math.min(chain + 1, 4) : 0; chainAt = vT; // 잇달아 받아치면 한 번에 조금씩 높아져요
      vR *= 1 + chain * 0.035 + rnd(-0.012, 0.012);
      lay('click', 0.75, 1.05); lay('ting', 0.85, rnd(0.97, 1.08)); lay('chaeng', 1.75); lay('blade', 0.62);
      lay('thock', 0.5, 1.1); lay('dum', 0.45, 1.15); lay('spark', 0.3);
    }],
    block: [0.15, TOP, () => { lay('clonk', 0.95, 0.82); lay('thock', 0.85, 0.95); lay('thud', 0.5); lay('dum', 0.4, 0.9); }], // 울림 없이 둔하게
    hurt: [0.12, TOP, () => { lay('soft', 0.9, 0.62); lay('stamp', 0.8, 1.05); lay('dum', 0.7, 0.8); }],
    cue: [0.15, TOP | STILL, () => lay('cue', 0.5)],
    link: [0.5, TOP | STILL, () => { lay('chime', 0.62); lay('chime', 0.22, 2, 0.01); lay('blade', 0.16, 1.4); }], // 스킬을 이을 때. field.js가 한 음씩 높여 불러요
    crack: [0.25, 0, () => { lay('twig', 1.1, 0.8); lay('tear', 0.55, 1.2, 0, 0.12); lay('tok', 0.4, 1.3); }],
    split: [0.55, 0, () => { // 가면이 쪼개지는 우지끈 쩍. 잇달아 쓰러뜨리면 다섯 음을 밟고 올라가고, 무거운 층은 덜어서 시원하게 들려요
      felled = vT - fellAt < 0.9 ? felled + 1 : 0; const rush = vT - fellAt < 0.13; fellAt = vT;
      const step = Math.min(felled, 9), up = SCALE[felled % 5] * (felled > 4 ? 2 : 1); vR *= 1 + step * 0.018;
      if (felled) lay('chime', (rush ? 0.1 : 0.16) + step * 0.008, (0.75 * up) / vR, 0.015, 0.4);
      if (rush) { lay('tok', 0.6, rnd(0.8, 0.95)); lay('pop', 0.7, 0.95); lay('crisp', 0.35, 1, 0.02); return; } // 한꺼번에 쓰러지면 짧은 조각만
      const a = chance(0.5); // 두 조각이 자리를 바꿔 가며 1.0배와 0.7배로 겹쳐요
      lay(a ? 'rip' : 'tear', 1.25, 1); lay(a ? 'tear' : 'rip', 1.2, 0.7, 0.012);
      lay('tok', 0.85, 0.72); lay('pop', 0.9, 0.9); lay('chop', 0.6, 0.8); lay('lump', 1.5); lay('dum', 0.6);
      lay('crisp', 0.4, 0.85, 0.05); lay('twig', 0.6, 0.9, 0.09);
      lay('tok', 0.3, rnd(1.25, 1.45), rnd(0.2, 0.24)); lay('tok', 0.2, rnd(1.45, 1.7), rnd(0.29, 0.34)); // 떨어져 나간 반쪽들이 달그락
    }],
    coin: [0.2, 0, () => { lay('coin', 0.5, 0.86); lay('coin', 0.34, rnd(1, 1.15), rnd(0.045, 0.07)); lay('pile', 0.24, 0.85, 0.01); }],
    coins: [0.25, 0, () => {
      lay('pile', 0.55, 0.85); lay('shuffle', 0.42, 0.85, 0.02, 0.5);
      for (let i = 0, t = 0.05; i < 4; i++) { lay('coin', rnd(0.26, 0.45), rnd(0.8, 1.1), t); t += rnd(0.045, 0.08); }
    }],
    gear: [0.6, TOP, () => { lay('scrape', 0.42, 1.75, 0, 0.26); lay('cup', 0.4, 1.1, 0.11); lay('ting', 0.55, 0.92, 0.115); lay('chime', 0.42, 1.5, 0.12); }],
    jar: [0.35, 0, () => {
      lay('jarA', 1, rnd(0.76, 0.86)); lay('jarB', 0.75, rnd(0.85, 0.95), 0.012); lay('dum', 0.8, 0.85); lay('thud', 0.5, 0.8);
      lay('ping', 0.3, rnd(0.7, 0.85), rnd(0.17, 0.23)); lay('ping', 0.2, rnd(0.85, 1), rnd(0.28, 0.38));
    }],
    chest: [0.25, 0, () => { lay('clack', 0.6, 0.95); lay('creak', 0.6, 0.82, 0.07); lay('thock', 0.85, 0.85, 0.36); lay('dum', 0.5, 0.8, 0.36); }], // 걸쇠, 삐걱, 뚜껑
    // 발소리는 field.js가 gain 0.15~0.2로 불러요. 그때 때리는 소리보다 13dB쯤 작고 배경음보다 9dB쯤 커요
    step: [0.08, 0, () => lay('dirt', 0.8)],
    stepWood: [0.12, 0, () => lay('plank', 1)],
    stepLeaf: [0.08, 0, () => lay('leaf', 0.9)],
    stepStone: [0.16, 0, () => { lay('slab', 0.42, rnd(0.9, 1.1)); lay('dirt', 0.34, 1.25); }],
    stepSnow: [0.05, 0, () => { lay('squeak', 0.8, rnd(0.88, 1.1)); lay('dirt', 0.16, 0.8); }],
    stepWater: [0.12, 0, () => lay('slosh', 0.8, rnd(0.88, 1.12))],
    palm: [0.6, TOP, () => { lay('deep', 1.7); lay('stamp', 0.9, 0.72); lay('dum', 0.8, 0.8); lay('gust', 1.1); lay('leaf', 0.35, 0.8, 0.09); lay('leaf', 0.28, 0.95, 0.2); }],
    draw: [0.5, TOP, () => { lay('scrape', 0.5, 1.9, 0, 0.4); lay('unsheath', 0.5); lay('ting', 0.3, 1.15, 0.27); lay('blade', 0.32, 1.2, 0.27); }],
    level: [1.2, TOP | STILL, () => { const p = pick(TRIOS); for (let i = 0; i < 3; i++) lay('chime', 0.6 - i * 0.07, SCALE[p[i]], i * 0.1); lay('ping', 0.16, 1.1); }],
    gong: [1.4, TOP, () => { lay('stamp', 0.9, 0.8); lay('bowl', 1.3, 0.35, 0, 2.7); lay('clonk', 0.8, 0.35, 0, 0.7); lay('gong', 1.6); lay('spring', 0.4, 0.7, 0.01, 1.3); }],
    drum: [0.8, TOP, () => { // 두둥
      lay('skin', 0.7, 1.12); lay('thud', 0.4);
      lay('skin', 1.9, 1, 0.11); lay('stamp', 1, 0.8, 0.11); lay('thock', 0.6, 0.7, 0.11); lay('dum', 0.6, 0.75, 0.11);
    }],
    down: [0.2, TOP, () => { // 무릎이 먼저, 몸이 나중에 털썩
      lay('stamp', 0.7, 0.9); lay('dirt', 0.5, 0.75);
      lay('stamp', 1, 0.68, 0.13); lay('dum', 0.6, 0.7, 0.13); lay('leaf', 0.55, 0.85, 0.14); lay('dirt', 0.5, 0.8, 0.2);
    }],
    flee: [0.15, 0, () => { for (let i = 0, t = 0; i < 7; i++) { lay(i % 2 ? 'leaf' : 'dirt', 0.62 * (1 - i / 9), rnd(1.2, 1.45), t); t += 0.088 - i * 0.005; } }], // 점점 빨라지며 멀어져요
    page: [0.1, 0, () => { lay('paper', 0.4, 1.18); lay('swish', 0.12, 0.7); }],
    // 스킬
    throw: [0.12, 0, () => { lay('dart', 0.42, rnd(0.94, 1.1)); lay('swish', 0.1, 1.5); }],
    poison: [0.35, 0, () => { lay('fog', 0.62, rnd(0.92, 1.08)); lay('bubble', 0.55, rnd(0.9, 1.1), 0.07); lay('gust', 0.25, 0.85); }],
    skill: [0.6, 0, () => { lay('ting', 0.38, 1.2); lay('blade', 0.3, 1.3, 0, 0.6); lay('swish', 0.2, 0.85); }],
    ult: [1, TOP, () => { // 낮게 깔리다 0.12초에 터져요
      lay('sweep', 0.55, 0.75); lay('gong', 0.7, 1.2, 0, 0.88); lay('blade', 0.28, 0.85, 0.04, 0.7);
      lay('deep', 1.5, 0.95, 0.12); lay('lump', 1.4, 0.9, 0.12); lay('skin', 1.1, 0.85, 0.12, 0.7); lay('spark', 0.35, 0.8, 0.12);
    }],
    // 전직한 뒤의 큰 스킬
    zap: [0.35, 0, () => { lay('arc', 0.7, rnd(0.92, 1.12)); lay('spark', 0.34, 1.15); lay('click', 0.3, 1.3); lay('swish', 0.2, 1.7); lay('dum', 0.32, 1.25); }],
    boom: [0.9, TOP, () => { // 큰 것이 떨어져요: 쿠웅, 땅이 우르르, 돌 조각이 후드득
      lay('slam', 1.7, rnd(0.94, 1.04)); lay('stamp', 0.9, 0.62); lay('lump', 1.2, 0.85); lay('tear', 0.5, 0.6, 0.01); lay('rumble', 0.8, 1, 0.05);
      lay('dirt', 0.45, 0.7, rnd(0.16, 0.2)); lay('ping', 0.16, 0.6, rnd(0.24, 0.3)); lay('dirt', 0.32, 0.85, rnd(0.33, 0.4));
    }],
    roar: [1.1, TOP, () => { lay('growl', 1.35, rnd(0.94, 1.04)); lay('growl', 0.5, 0.67, 0.03); lay('gust', 0.8, 0.75); lay('rumble', 0.45, 0.8, 0.1); }],
    quake: [0.5, 0, () => { lay('rumble', 1.1, rnd(0.9, 1.05)); lay('dum', 0.6, 0.7); lay('stamp', 0.6, 0.66); lay('dirt', 0.4, 0.75, 0.07); lay('dirt', 0.28, 0.9, 0.19); }],
    whirl: [0.35, 0, () => { lay('spun', 0.62, rnd(0.94, 1.08)); lay('sweep', 0.3, 0.9); lay('blade', 0.1, 1.5, 0.03, 0.45); }],
    // 포탈과 전직과 보스
    portal: [0.9, TOP | STILL, () => { lay('suck', 0.85); lay('deep', 0.55, 1.3, 0.02); lay('chime', 0.24, 0.75, 0.04, 0.72); }],
    ascend: [1.3, TOP | STILL, () => { lay('rise', 1.1); lay('gong', 0.4, 1, 0, 1.5); for (let i = 0; i < 5; i++) lay('chime', 0.3 + i * 0.05, SCALE[[0, 1, 3, 4, 5][i]], i * 0.14, 1); }],
    bossIn: [0.9, TOP, () => { // 둥, 두웅
      lay('skin', 1.6, 0.84); lay('stamp', 0.8, 0.72); lay('dum', 0.45, 0.75);
      lay('skin', 2.1, 0.74, 0.36); lay('stamp', 1, 0.62, 0.36); lay('lump', 1.1, 0.8, 0.36); lay('dum', 0.55, 0.66, 0.36);
    }],
    // 바닥에 떨어진 장비. crystal은 여기 둘에서만 써서, 들리면 좋은 것이 나온 거예요
    drop: [0.35, 0, () => { lay('glass', 0.42, rnd(0.94, 1.06)); lay('ting', 0.3, 1.3); lay('coin', 0.16, 0.8, 0.03); }],
    rare: [0.9, TOP | STILL, () => { lay('glass', 0.45); lay('cup', 0.35, 1.1); lay('crystal', 0.75, 0.75, 0, 0.7); lay('crystal', 0.95, 1, 0.14, 0.95); }],
    legend: [1.4, TOP | STILL, () => { // 도, 미, 솔 그리고 긴 울림
      lay('deep', 1.2, 0.9); lay('gong', 0.75, 1, 0, 1.4); lay('cup', 0.5, 1.05); lay('glass', 0.4, 1, 0.02);
      lay('crystal', 0.95, 1, 0.02, 1.1); lay('crystal', 1.05, 5 / 4, 0.17, 1.1); lay('crystal', 1.3, 3 / 2, 0.32, 1.05); lay('chime', 0.35, 8 / 3, 0.46, 0.9);
    }],
  };

  // 떼를 한 번에 치면 같은 소리가 줄줄이 와요. 자주 오는 것은 사이를 더 벌리고, 바로 앞 0.3초에 많이 났을수록 작게 내요
  const GAP = { hit: 0.05, hitBig: 0.085, split: 0.07, crack: 0.09, coin: 0.06, swing: 0.035, throw: 0.035, block: 0.07, flee: 0.12, zap: 0.06, whirl: 0.14, quake: 0.2, boom: 0.09, roar: 0.3, poison: 0.09, drop: 0.05 };
  const CROWD = new Set(['hit', 'hitBig', 'split', 'crack', 'coin', 'block', 'flee', 'throw', 'swing', 'zap', 'poison']);
  let press = 0, pressAt = 0; // press: 요즈음 얼마나 붐볐는지
  function thin(name, t) { // 붐빌 때 곱할 크기
    if (!CROWD.has(name)) return 1; press = press * Math.exp(-Math.max(0, t - pressAt) / 0.3) + 1; pressAt = Math.max(pressAt, t);
    return 1 / Math.sqrt(1 + Math.max(0, press - 3) * 0.22);
  }
  const near = new Float64Array(12).fill(-9), lastAt = {};
  let nearI = 0, told = false;
  function crowded(name, t, top) {
    if (lastAt[name] !== undefined && Math.abs(t - lastAt[name]) < (GAP[name] || 0.025)) return true; // 같은 소리가 한꺼번에 오면 하나만 내요
    let n = 0;
    for (let i = 0; i < near.length; i++) if (Math.abs(t - near[i]) < 0.04) n++;
    if (n >= 6 && !top) return true; // 0.08초에 6개까지
    near[nearI] = t; nearI = (nearI + 1) % near.length; lastAt[name] = t;
    return false;
  }
  function play(name, o) {
    const c = COOK[name];
    if (!c || !ctx || muted || document.hidden) return;
    if (ctx.state !== 'running' && performance.now() - woke > 600) return; // 잠든 동안 쌓였다가 한꺼번에 터지지 않게
    try {
      const { gain = 1, rate = 1, pan = 0, delay = 0 } = o || NONE, g = clamp(+gain || 0, 0, 2.5), t = ctx.currentTime + Math.max(0, +delay || 0);
      if (g < 0.01 || crowded(name, t, c[1] & TOP)) return;
      vT = t; vTop = c[1] & TOP;
      vR = clamp(+rate || 1, 0.3, 3) * (c[1] & STILL ? 1 : rnd(0.96, 1.04)); // 부를 때마다 빠르기를 4%쯤 흔들어요
      vOut = voice(g * thin(name, t), +pan || 0, c[0]);
      c[2]();
    } catch (e) { if (!told) { told = true; report(e, 'snd ' + name); } } // 소리 하나 때문에 게임이 멈추면 안 돼요
  }

  // ───────── 이어지는 소리 ─────────
  function hiss() { // 끝없는 하얀 잡음
    if (!white) white = made(2, (x) => { for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; }, ctx.sampleRate, true);
    const s = ctx.createBufferSource(); s.buffer = white; s.loop = true;
    return s;
  }
  function embers() { // 모닥불 여섯 초. 낮게 일렁이는 바탕에 바삭 튀는 조각을 드문드문. 끝을 넘는 조각은 처음으로 이어 붙여서 이음매가 없어요
    return made(6, (x, sr) => {
      const n = x.length, v = new Float32Array(n), pool = bank.crisp || [], kl = 1 - Math.exp(-TAU * 270 / sr), km = 1 - Math.exp(-TAU * 1300 / sr);
      let lo = 0, mid = 0, w = 0;
      for (let i = 0; i < n; i++) v[i] = Math.random() * 2 - 1;
      for (let turn = 0; turn < 2; turn++) for (let i = 0; i < n; i++) { // 두 바퀴를 돌려서 거르개의 끝과 처음을 맞춰요
        lo += kl * (v[i] - lo); mid += km * (v[i] - mid);
        if (!turn) continue;
        if (!(i & 127)) { const t = i / n * TAU; w = 0.65 + 0.22 * Math.sin(t * 5) + 0.13 * Math.sin(t * 11 + 1); }
        x[i] = (lo + mid * 0.12) * w;
      }
      for (let k = 0; k < 15 && pool.length; k++) {
        const b = pick(pool), d = b.getChannelData(0), r = rnd(0.7, 1.5) * b.sampleRate / sr, len = Math.min(d.length / r - 2, rnd(0.015, 0.07) * sr) | 0;
        const at = (Math.random() * n) | 0, g = 0.12 + 0.5 * Math.random() ** 2;
        for (let i = 0; i < len; i++) { const p = i * r, j = p | 0; x[(at + i) % n] += (d[j] + (d[j + 1] - d[j]) * (p - j)) * g * (1 - i / len); }
      }
    }, 24000, true);
  }
  const PACE = 1.6, BELLS = [1174.7, 1762, 2355]; // 빨아들이는 숨의 빠르기(1초에 몇 번)와 같이 우는 음
  const LOOP = {
    charge() { // 기 모으기: 낮은 톱니파 둘이 거르개 뒤에서 으르렁대다, 커질수록 밝아지고 떨림이 빨라져요
      const out = amp(0), lp = filt('lowpass', 260, 3), shake = amp(0.8), depth = amp(0.2), bp = filt('bandpass', 600, 0.8), breath = amp(0.35);
      const a = osc('sawtooth', 62), b = osc('sawtooth', 62.5), wob = osc('sine', 5), n = hiss(), src = [a, b, wob, n];
      a.connect(lp); b.connect(lp); lp.connect(shake); n.connect(bp); bp.connect(breath); breath.connect(shake); shake.connect(out);
      wob.connect(depth); depth.connect(shake.gain);
      for (const s of src) s.start();
      return { out, src, set(g, r) {
        glide(out.gain, g * 0.22); glide(lp.frequency, Math.min(9000, (260 + 1700 * g * g) * r)); glide(bp.frequency, (500 + 900 * g) * r);
        glide(a.frequency, 62 * r); glide(b.frequency, 62.5 * r); glide(wob.frequency, (5 + 8 * g) * r);
      } };
    },
    absorb() { // 기 빨아들이기: 바람과 종소리가 스르르 커지다 뚝 끊기기를 되풀이해서 안으로 빨려 드는 것처럼 들려요
      const t = ctx.currentTime, out = amp(0), wet = amp(0.6), src = [], tone = [];
      const swell = (at) => { const o = osc('sawtooth', PACE), soft = filt('lowpass', 24, 0); o.connect(soft); o.start(t + at); src.push(o); return soft; };
      const bend = (from, param, by) => { const d = amp(by); from.connect(d); d.connect(param); return d; };
      const s1 = swell(0), s2 = swell(0.5 / PACE), n = hiss(), bp = filt('bandpass', 1000, 1.3), gust = amp(0.3);
      n.connect(bp); bp.connect(gust); gust.connect(out); n.start(); src.push(n);
      const sweep = bend(s1, bp.frequency, 750); bend(s1, gust.gain, 0.3);
      BELLS.forEach((f, i) => {
        const o = osc('sine', f), v = 0.05 - i * 0.01, k = amp(v);
        bend(s2, k.gain, v); bend(s2, o.detune, 110); o.connect(k); k.connect(out); o.start(); src.push(o); tone.push(o);
      });
      out.connect(wet); wet.connect(hall);
      return { out, src, set(g, r) {
        glide(out.gain, g * 0.9); glide(bp.frequency, 1000 * r); glide(sweep.gain, 750 * r);
        glide(src[0].frequency, PACE * r); glide(src[1].frequency, PACE * r);
        for (let i = 0; i < tone.length; i++) glide(tone[i].frequency, BELLS[i] * r);
      } };
    },
    fire() {
      if (!bank.fire) bank.fire = [embers()];
      const out = amp(0), s = ctx.createBufferSource();
      s.buffer = bank.fire[0]; s.loop = true; s.connect(out); s.start(0, rnd(s.buffer.duration));
      return { out, src: [s], set(g, r) { glide(out.gain, g * 0.3); glide(s.playbackRate, r); } };
    },
  };
  const asleep = new Set(); // 아직 켤 수 없어서(손대기 전, 소리 끔, 조각 기다림) 기다리는 것들
  function rouse() {
    if (!ctx || muted) return;
    for (const go of Array.from(asleep)) { asleep.delete(go); go(); }
  }
  function loop(name) {
    const make = LOOP[name];
    let g = 1, r = 1, on = null, dead = !make || broken;
    const go = () => {
      if (dead || on) return;
      if (!ctx || muted || (name === 'fire' && !bank.crisp)) { asleep.add(go); return; }
      try { on = make(); on.out.connect(mix); on.set(g, r); } catch (e) { on = null; dead = true; report(e, 'snd loop ' + name); }
    };
    go();
    return {
      set(gain = 1, rate = 1) { // 매 프레임 불러도 돼요. 눈에 띄게 바뀔 때만 옮겨요
        const ng = clamp(+gain || 0, 0, 1.5), nr = clamp(+rate || 1, 0.3, 3);
        if (Math.abs(ng - g) < 0.012 && Math.abs(nr - r) < 0.012 && (ng > 0 || g === 0)) return;
        g = ng; r = nr; if (on) on.set(g, r);
      },
      stop() {
        if (dead) return;
        dead = true; asleep.delete(go);
        if (!on) return;
        glide(on.out.gain, 0, 0.05);
        const t = ctx.currentTime + 0.35; for (const s of on.src) s.stop(t);
        on = null;
      },
    };
  }

  // ───────── 배경음 ─────────
  let ambWant = null, ambOn = null; // 바라는 이름, 지금 나는 것 { name, src, g }
  const ambRaw = {}, ambGot = {}; // 받아 둔 파일(약속), 푼 것(약속). 40초짜리라 지금 쓰는 것만 남겨요
  const tapeOf = (name) => AMB[name][3] || name; // 어느 녹음을 쓰는지
  const ambLoad = (name) => ambGot[name] || (ambGot[name] = (ambRaw[name] || pull('amb_' + tapeOf(name)))
    .then((raw) => { delete ambRaw[name]; return raw ? decode(raw) : null; })
    .then((b) => (b ? { b, end: knit(b) } : null)).catch(() => null)
    .then((a) => { if (!a) delete ambGot[name]; return a; }));
  function amb(name) {
    const n = name && AMB[name] ? name : null;
    if (n === ambWant || broken) return;
    ambWant = n;
    if (ctx) ambGo(); else if (n && !ambRaw[n]) ambRaw[n] = pull('amb_' + tapeOf(n));
  }
  async function ambGo() {
    const name = ambWant;
    if (!ctx || (ambOn ? ambOn.name : null) === name) return;
    const a = name ? await ambLoad(name) : null;
    if (ambWant !== name || (ambOn && ambOn.name === name)) return; // 받는 사이에 마음이 바뀌었어요
    try {
      const t = ctx.currentTime;
      if (ambOn) { glide(ambOn.g.gain, 0, 0.5); ambOn.src.stop(t + 3); ambOn = null; } // 1.5초쯤에 걸쳐 엇갈려요
      for (const k in ambGot) if (k !== name) delete ambGot[k];
      if (!a) return;
      const [loud, hp, lp, , pace = 1] = AMB[name], src = ctx.createBufferSource(), g = amp(0);
      src.buffer = a.b; src.loop = true; src.loopStart = 0; src.loopEnd = a.end; src.playbackRate.value = pace;
      let tail = src;
      if (hp) { const f = filt('highpass', hp); tail.connect(f); tail = f; }
      if (lp) { const f = filt('lowpass', lp); tail.connect(f); tail = f; }
      tail.connect(g); g.connect(mix); src.start(t, rnd(a.end * 0.9)); // 들어올 때마다 다른 데서 시작해요
      glide(g.gain, loud, 0.5);
      ambOn = { name, src, g };
    } catch (e) { report(e, 'snd amb'); }
  }

  return { wake, preload, play, loop, amb, setMute };
}
