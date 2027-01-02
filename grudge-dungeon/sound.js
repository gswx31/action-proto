/* 마왕성 정복기 소리. makeSound({ sfx, bgm }) 가 전부다.
 * 타격음: 실제 녹음 조각(snd/*.mp3, 모두 CC0. 목록은 snd/credits.json)을 겹쳐서 낸다(COOK). 녹음에 없는 것(바람, 낮은 쿵, 종, 으르렁)은 켤 때 셈으로 굽는다(BAKE).
 * 음악: 직접 쓴 악보(SONG)를 화면과 따로 도는 계산기(OfflineAudioContext)에서 한 번 굽고, 이음매 없이 돌린다. 남의 곡은 쓰지 않았다.
 * 소리가 안 나는 기기에서도 게임은 그대로 돈다. 무엇이 실패하든 여기서 삼킨다.
 */
'use strict';
window.makeSound = (() => {
  const TAU = Math.PI * 2, VOL = 0.78, MUS = 0.85; // 전체 크기, 음악 크기
  const LOUD = 0.25; // 조각마다 가장 크게 들리는 20ms를 이 크기로 맞춘다. 조리법의 1이 이만큼이다
  const rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // 받아 오는 차례. 첫 싸움에 쓰는 것부터
  const CELLS = ['soft_tap', 'wood_cut', 'wood_tap', 'crispy_break', 'fx_stamp', 'metal_tap', 'metal_break', 'coin_tap', 'wood_break', 'metal_bite', 'coin_break', 'step_dirt', 'ceramic_break', 'ceramic_tap', 'wood_squeeze'];
  // 재료 이름: [칸, 조각들, 이 아래를 걷는다(Hz), 이 위를 걷는다(Hz)]. 조각은 번호이거나 [번호, 시작(초), 길이(초)]
  const SETS = {
    tok: ['wood_tap', [0, 1, 2]], thud: ['wood_tap', [3, 4, 5]], chop: ['wood_cut', [3, 4, 5, 7]], thock: ['wood_cut', [0, 1, 2]],
    tear: ['wood_break', [[0, 0.13, 0.16], [0, 0.363, 0.19]], 420], twig: ['wood_break', [[3, 0.018, 0.11], [3, 0.075, 0.12], [3, 0.12, 0.12]]],
    crisp: ['crispy_break', [[1, 0.033, 0.13], [2, 0.203, 0.22], [3, 0.243, 0.2], [7, 0.093, 0.25]], 300], creak: ['wood_squeeze', [0, 3, 4, 5]],
    chaeng: ['metal_tap', [0]], ting: ['metal_tap', [1, 2]], cup: ['metal_tap', [5, 7]], click: ['metal_break', [[6, 0, 0.05], [3, 0.003, 0.05], [5, 0.075, 0.05]]],
    clonk: ['metal_break', [1, [2, 0.013, 0.24], [2, 0.498, 0.25], [0, 0.157, 0.17]], 0, 2600], bowl: ['metal_bite', [0]], scrape: ['metal_bite', [5, [7, 0.1, 0.9]], 500],
    coin: ['coin_tap', [0, 1, 2, 3]], pile: ['coin_break', [[2, 0.26, 0.21], 4, 5, 6]], shuffle: ['coin_break', [[0, 0.1, 0.6], [1, 0.08, 0.6], [3, 0, 0.6], [7, 0, 0.6]]],
    stamp: ['fx_stamp', [1]], clack: ['fx_stamp', [[0, 0.105, 0.13], [2, 0, 0.17]]], soft: ['soft_tap', [0, 2, 3, 4]],
    jarA: ['ceramic_break', [3, 5, 6]], jarB: ['ceramic_break', [0, 1, 2, 4, 7]], ping: ['ceramic_tap', [0, 1, 2, 4, 6]], dirt: ['step_dirt', [0, 2, 3, 4, 5, 6, 8, 9]],
  };

  /* ---------- 조각 다듬기 ---------- */
  function gaps(d, sr) { // 무음으로 나눈 [처음, 끝] 목록
    const gap = 0.12 * sr, least = 0.03 * sr, out = []; let a = -1, last = -1;
    for (let i = 0; i < d.length; i++) { if (d[i] > 0.003 || d[i] < -0.003) { if (a < 0) a = i; last = i; } else if (a >= 0 && i - last > gap) { if (last - a > least) out.push([a, last]); a = -1; } }
    if (a >= 0 && last - a > least) out.push([a, last]); return out;
  }
  function lead(d, a, b, sr) { // 귀에 또렷이 들리는 첫 타격 자리
    const n = Math.max(16, Math.round(0.0025 * sr)), e = new Float32Array(Math.ceil((b - a) / n) + 1), k = 1 - Math.exp(-TAU * 400 / sr); let lo = 0, top = 0, j = 0;
    for (let i = a; i < b; i++) { lo += k * (d[i] - lo); const h = d[i] - lo; e[((i - a) / n) | 0] += h * h; }
    for (let i = 0; i < e.length; i++) if (e[i] > top) top = e[i];
    while (j < e.length - 1 && e[j] < top * 0.1225) j++; return a + j * n;
  }
  function sieve(x, sr, f, high) { // 낮은 쪽이나 높은 쪽을 걷는다
    const w = TAU * Math.min(f, sr * 0.45) / sr, c = Math.cos(w), al = Math.sin(w) / 1.414, a0 = 1 + al, b1 = (high ? -1 - c : 1 - c) / a0, b0 = Math.abs(b1) / 2, a1 = -2 * c / a0, a2 = (1 - al) / a0; let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < x.length; i++) { const v = x[i], y = b0 * (v + x2) + b1 * x1 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; x[i] = y; }
  }
  function finish(x, sr) { // 앞뒤를 부드럽게 하고 크기를 맞춘다
    const n = x.length, a = Math.min(n >> 1, Math.round(0.0015 * sr)), z = Math.min(n >> 1, Math.round(0.01 * sr)), w = Math.max(1, Math.min(n, Math.round(0.02 * sr)));
    for (let i = 0; i < a; i++) x[i] *= i / a; for (let i = 0; i < z; i++) x[n - 1 - i] *= i / z;
    let sum = 0, top = 1e-9, peak = 1e-6;
    for (let i = 0; i < n; i++) { const v = x[i]; sum += v * v; if (i >= w) sum -= x[i - w] * x[i - w]; if (sum > top) top = sum; if (v > peak) peak = v; else if (-v > peak) peak = -v; }
    const g = Math.min(LOUD / Math.sqrt(top / w), 1.1 / peak, 8); for (let i = 0; i < n; i++) x[i] *= g;
  }
  const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, hump = (u, top) => smooth(u < top ? u / top : (1 - u) / (1 - top)); // 꼭대기가 top 자리인 언덕

  /* ---------- 셈으로 굽기 ---------- */
  function made(c, secs, fill, sr = c.sampleRate, raw = false) { const b = c.createBuffer(1, Math.max(64, Math.round(secs * sr)), sr), x = b.getChannelData(0); fill(x, sr); if (!raw) finish(x, sr); return b; }
  const many = (n, f) => Array.from({ length: n }, () => f());
  function windy(c, secs, q, freq, loud, air) { // 띠 하나로 거른 잡음. 띠의 높이와 크기가 시간에 따라 움직인다
    return made(c, secs, (x, sr) => {
      const n = x.length, k = 1 / q; let p = 0, r = 0, lo = 0, g = 0, a1 = 0, a = 0;
      for (let i = 0; i < n; i++) { if (!(i & 15)) { const u = i / n; g = Math.tan(Math.PI * Math.min(freq(u), sr * 0.45) / sr); a1 = 1 / (1 + g * (g + k)); a = loud(u, i / sr); } const v = Math.random() * 2 - 1, b = a1 * (p + g * (v - r)), l = r + g * b; p = 2 * b - p; r = 2 * l - r; lo += 0.5 * (v - lo); x[i] = (b * k + (v - lo) * air * a) * a; }
    });
  }
  const whoosh = (c, secs, from, high, to, q, air, top) => windy(c, secs, q, (u) => { const base = u < top ? from : to; return base * Math.pow(high / base, hump(u, top)); }, (u) => Math.pow(hump(u, top), 1.2), air);
  function bell(c, secs, list, sr) { // 저마다 잦아드는 사인 여러 개. [높이(Hz), 크기, 잦아드는 시간(초), 피어나는 시간(초)]
    return made(c, secs, (x, rate) => {
      for (const [f, a, fade, up = 0.0008] of list) { const w = TAU * f / rate, k = 2 * Math.cos(w), fall = Math.pow(0.001, 1 / (fade * rate)), rise = 1 - Math.exp(-1 / (up * rate)), ph = rnd(0, TAU); let y1 = Math.sin(ph - w), y2 = Math.sin(ph - 2 * w), e = a, q = 0; for (let i = 0; i < x.length; i++) { const y = k * y1 - y2; y2 = y1; y1 = y; e *= fall; q += (1 - q) * rise; x[i] += y * e * q; } }
    }, sr);
  }
  function thump(c, secs, from, to, drop, drive) { // 떨어지는 쿵. drive가 크면 배음이 생겨 작은 폰 스피커에서도 느껴진다
    return made(c, secs, (x, sr) => { const top = Math.tanh(drive); let ph = 0; for (let i = 0; i < x.length; i++) { const t = i / sr; ph += TAU * (to + (from - to) * Math.exp(-t / drop)) / sr; x[i] = Math.tanh(Math.sin(ph) * drive * Math.exp(-3.4 * t / secs)) / top; } });
  }
  function throat(c, secs, pitch, loud, grit) { // 목 깊은 데서 떠는 소리. 톱니파 둘을 목청 세 군데로 울린다
    return made(c, secs, (x, sr) => {
      const band = (f, q) => { const w = TAU * f / sr, al = Math.sin(w) / (2 * q), a0 = 1 + al, k = Math.cos(w); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; return (v) => { const y = (al * (v - x2) + 2 * k * y1 - (1 - al) * y2) / a0; x2 = x1; x1 = v; y2 = y1; y1 = y; return y; }; };
      const f0 = band(190, 1.6), f1 = band(420, 2.2), f2 = band(1100, 2.6); let p1 = 0, p2 = 0;
      for (let i = 0; i < x.length; i++) { const u = i / x.length, t = i / sr, f = pitch(u) + 5 * Math.sin(TAU * 27 * t) * grit; p1 = (p1 + f / sr) % 1; p2 = (p2 + (f * 1.013) / sr) % 1; const v = (p1 + p2 - 1) * (1 - grit * 0.3 + grit * 0.3 * Math.sin(TAU * 31 * t)) + (Math.random() * 2 - 1) * 0.35 * grit; x[i] = Math.tanh((f0(v) * 1.4 + f1(v) * 1.5 + f2(v) * 0.7) * 1.8) * loud(u); }
    }, 24000);
  }
  function skin(c) { // 큰북: 치는 순간 살짝 높았다가 내려앉는 바탕음, 가죽이 떠는 배음들, 채가 닿는 소리
    return made(c, 0.95, (x, sr) => {
      for (const [m, a, fade] of [[1, 1, 0.85], [1.59, 0.55, 0.42], [2.14, 0.4, 0.32], [2.65, 0.3, 0.26], [3.16, 0.2, 0.2], [4.06, 0.12, 0.14]]) { const fall = Math.pow(0.001, 1 / (fade * sr)), sink = Math.exp(-1 / (0.03 * sr)); let ph = 0, e = a, up = 0.55; for (let i = 0; i < x.length; i++) { ph += TAU * 72 * m * (1 + up) / sr; up *= sink; e *= fall; x[i] += Math.sin(ph) * e; } }
      const n = Math.round(0.05 * sr); let lo = 0; for (let i = 0; i < n; i++) { lo += 0.3 * (Math.random() * 2 - 1 - lo); x[i] += lo * 1.4 * (1 - i / n) ** 2; } for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * 1.3);
    }, 24000);
  }
  const BAKE = {
    swish: (c) => many(4, () => whoosh(c, 0.16, 650, 3300, 800, 2, 0.18, rnd(0.4, 0.5))), sweep: (c) => many(3, () => whoosh(c, 0.28, 260, 1900, 320, 1.5, 0.1, rnd(0.42, 0.52))), gust: (c) => many(2, () => whoosh(c, 0.62, 180, 1200, 240, 0.9, 0.05, rnd(0.16, 0.24))),
    dum: (c) => [thump(c, 0.1, 240, 118, 0.03, 1.6)], lump: (c) => [thump(c, 0.18, 80, 45, 0.06, 1.5)], deep: (c) => [thump(c, 0.45, 96, 38, 0.12, 2)], skin: (c) => [skin(c)],
    blade: (c) => [bell(c, 1.15, [[1579, 0.35, 0.9], [2530, 0.4, 0.9], [3158, 1, 1.35], [3169, 0.6, 1.2], [4503, 0.5, 0.85], [4519, 0.3, 0.8], [5831, 0.3, 0.65], [6880, 0.2, 0.5]])],
    spark: (c) => many(2, () => made(c, 0.16, (x, sr) => { let lo = 0; for (let i = 0; i < x.length; i++) { const v = Math.random() * 2 - 1; lo += 0.45 * (v - lo); x[i] = (v - lo) * Math.exp(-i / sr / 0.032); } })),
    chime: (c) => [bell(c, 1.1, [[1174.7, 1, 1], [1179.4, 0.45, 0.9], [3237, 0.4, 0.45], [6348, 0.16, 0.2]])], glass: (c) => [bell(c, 0.42, [[2637, 1, 0.4], [2645, 0.4, 0.36], [5290, 0.35, 0.2], [7420, 0.18, 0.12]])],
    crystal: (c) => [bell(c, 1.25, [[1566, 1, 1.4], [1571, 0.5, 1.2], [3132, 0.42, 0.8], [4715, 0.24, 0.5], [6290, 0.1, 0.3]], 24000)],
    gong: (c) => [bell(c, 3.8, [[61.6, 0.5, 4.2, 0.01], [97.8, 0.8, 4, 0.01], [123.2, 0.6, 3.4, 0.01], [195.7, 1, 3.6, 0.004], [196.9, 0.6, 3.2, 0.004], [293, 0.45, 2.6, 0.05], [391.4, 0.5, 2.4, 0.1], [466, 0.3, 2, 0.2], [587, 0.3, 1.8, 0.3], [783, 0.22, 1.4, 0.35], [1108, 0.12, 1, 0.4]], 22050)],
    rise: (c) => [bell(c, 1.5, [[293.7, 0.8, 1.9, 0.05], [391.6, 0.8, 1.9, 0.16], [495.6, 0.7, 1.8, 0.28], [587.4, 0.7, 1.8, 0.4], [783.1, 0.4, 1.6, 0.5]], 22050)],
    suck: (c) => [windy(c, 0.74, 1.7, (u) => 230 * Math.pow(9, u), (u) => Math.pow(u, 1.7) * clamp((1 - u) / 0.05, 0, 1), 0.08)],
    arc: (c) => many(3, () => made(c, 0.26, (x, sr) => { let e = 0, lo = 0, next = 0; for (let i = 0; i < x.length; i++) { const t = i / sr; if (i >= next) { e = rnd(0.35, 1) * Math.exp(-t / 0.1); next = i + rnd(0.002, 0.006 + t * 0.07) * sr; } e *= Math.exp(-1 / (0.0022 * sr)); const v = Math.random() * 2 - 1; lo += 0.25 * (v - lo); x[i] = (v - lo * 0.6) * e; } })),
    slam: (c) => [made(c, 0.85, (x, sr) => { let ph = 0, lo = 0; for (let i = 0; i < x.length; i++) { const t = i / sr; ph += TAU * (42 + 128 * Math.exp(-t / 0.05)) / sr; lo += 0.09 * (Math.random() * 2 - 1 - lo); x[i] = Math.tanh(Math.sin(ph) * 2.4 * Math.exp(-t / 0.2)) + lo * 2.6 * Math.exp(-t / 0.13); } }, 24000)],
    rumble: (c) => many(2, () => made(c, 1.1, (x) => { let a = 0, b = 0, w = 1, to = 1; for (let i = 0; i < x.length; i++) { const u = i / x.length; if (!(i % 900)) to = rnd(0.35, 1); w += (to - w) * 0.004; a += 0.045 * (Math.random() * 2 - 1 - a); b += 0.045 * (a - b); x[i] = Math.tanh(b * 14) * w * Math.min(1, u * 14) * (1 - u) ** 1.4; } }, 22050)),
    growl: (c) => [throat(c, 1.15, (u) => 58 + 46 * hump(u, 0.28), (u) => Math.pow(hump(u, 0.22), 0.8), 1)],
    howl: (c) => [throat(c, 1.5, (u) => 150 + 210 * hump(u, 0.45), (u) => Math.pow(hump(u, 0.4), 0.7), 0.18)], // 사냥개가 길게 우는 소리
    snarl: (c) => many(2, () => throat(c, 0.34, (u) => 92 + 50 * (1 - u), (u) => Math.pow(hump(u, 0.15), 0.8), 1)), // 작은 악마의 짧은 비명
    bark: (c) => many(2, () => throat(c, 0.17, (u) => 290 + 190 * hump(u, 0.24), (u) => Math.pow(hump(u, 0.13), 0.7), 0.45)), whine: (c) => [throat(c, 0.62, (u) => 660 - 230 * u + 40 * Math.sin(u * 9), (u) => Math.pow(hump(u, 0.35), 0.9), 0)], // 내 사냥개가 짖고 낑낑대는 소리
    blare: (c) => [throat(c, 1.3, (u) => (u < 0.2 ? 131 : 196) * (1 + 0.012 * Math.sin(u * 46)) + (u > 0.9 ? (0.9 - u) * 160 : 0), (u) => Math.pow(hump(u, 0.16), 0.5) * (u > 0.17 && u < 0.21 ? 0.35 : 1), 0.08)], // 나팔수의 쇠나팔. 낮게 한 번, 높게 길게
    giggle: (c) => [made(c, 0.5, (x, sr) => { for (let k = 0; k < 6; k++) { const from = Math.round(k * 0.075 * sr), len = Math.min(x.length - from, Math.round(0.06 * sr)), f = 820 + (k % 2) * 260 + k * 70; let ph = 0; for (let i = 0; i < len; i++) { const u = i / len; ph += TAU * f * (1 + 0.25 * Math.sin(u * Math.PI)) / sr; x[from + i] += (Math.sin(ph) + 0.4 * Math.sin(2 * ph) + 0.2 * Math.sin(3 * ph)) * Math.sin(u * Math.PI) * (1 - k * 0.1); } } })], // 임프가 낄낄
  };

  /* ---------- 악보 ---------- */
  // 높이는 반음 번호(69 = 440Hz). ch: 마디마다 [으뜸음에서 몇 반음, 화음 꼴]. 악기는 band()
  const HZ = (m) => 440 * Math.pow(2, (m - 69) / 12), m3 = [0, 3, 7], M3 = [0, 4, 7];
  const line = (I, name, S, from, key, bars, v, o) => bars.forEach((notes, k) => { let at = (from + k) * S.bar; for (const [n, beats] of notes) { if (n !== null) I[name](key + n, at, beats * S.beat * 0.97, v, o); at += beats * S.beat; } }); // 마디마다 [반음, 박] 을 이어 부른다
  const SONG = {
    // 마을: 느린 뜯는 소리와 옅은 현, 중간부터 피리 한 줄
    town: { bpm: 74, key: 50, loud: 0.05, ch: [[0, m3], [-4, M3], [3, M3], [-2, M3], [0, m3], [-4, M3], [5, m3], [-5, M3], [-4, M3], [-2, M3], [-5, m3], [0, m3], [5, m3], [0, m3], [-5, M3], [-5, M3]],
      write(I, S) {
        this.ch.forEach(([o, t], i) => {
          const r = this.key + o, T = [r, r + t[2], r + 12, r + 12 + t[1], r + 12 + t[2], r + 12 + t[1], r + 12, r + t[2]], at = i * S.bar;
          T.forEach((m, k) => I.pluck(m, at + k * S.beat / 2 + rnd(0, 0.012), (k === 0 ? 0.3 : k === 4 ? 0.24 : 0.17) * (i > 7 ? 0.85 : 1), k % 2 ? 0.25 : -0.25));
          [r, r + t[2], r + 12 + t[1]].forEach((m, k) => I.strings(m, at, S.bar * 1.08, 0.05, { cut: 1200, att: 0.7, rel: 0.9, pan: (k - 1) * 0.4 })); I.sub(r - 12, at, S.beat * 2.6, 0.12);
        });
        [0, 4, 8, 12].forEach((b) => I.chime(this.key + 24, b * S.bar, 0.07));
        line(I, 'flute', S, 4, this.key, [[[7, 2], [12, 2]], [[15, 3], [12, 1]], [[8, 2], [12, 2]], [[11, 4]], [[12, 2], [15, 2]], [[14, 2], [17, 2]], [[14, 3], [10, 1]], [[12, 4]], [[8, 1], [12, 1], [17, 2]], [[15, 3], [14, 1]], [[14, 2], [11, 2]], [[7, 4]]], 0.1);
      } },
    // 성문: 낮은 현이 몰아가고 북이 따라간다
    z0: { bpm: 100, key: 38, loud: 0.05, ch: [[0, m3], [0, m3], [-4, M3], [-2, M3], [0, m3], [0, m3], [5, m3], [-5, M3], [0, m3], [0, m3], [-4, M3], [-2, M3], [5, m3], [1, M3], [-5, M3], [-5, M3]],
      write(I, S) {
        this.ch.forEach(([o, t], i) => {
          const r = this.key + o, at = i * S.bar; [0, 0, 12, 0, 7, 0, 12, 7].forEach((n, k) => I.strings(r + n, at + k * S.beat / 2, S.beat * 0.42, k % 4 ? 0.15 : 0.21, { cut: 1300 + (i > 7 ? 600 : 0), att: 0.012, rel: 0.07, pan: -0.15 }));
          I.sub(r, at, S.bar * 0.9, 0.16); if (i > 3) [r + 24, r + 24 + t[1], r + 24 + t[2]].forEach((m, k) => I.choir(m, at, S.bar * 1.05, 0.05, { pan: (k - 1) * 0.5 }));
          [[0, 1], [1.5, 0.5], [2, 0.8], [3, 0.35], [3.5, 0.5]].forEach(([b, v]) => I.drum(at + b * S.beat, v * 0.5, b % 1 ? 1.25 : 1)); if (i % 4 === 3) [3, 3.25, 3.5, 3.75].forEach((b, k) => I.drum(at + b * S.beat, 0.2 + k * 0.08, 1.35));
          for (let k = 0; k < 8; k++) I.tick(at + (k + 0.5) * S.beat / 2, k % 2 ? 0.05 : 0.03);
        });
        line(I, 'brass', S, 8, this.key + 12, [[[0, 3], [3, 1]], [[2, 2], [-5, 2]], [[-4, 3], [0, 1]], [[-2, 2], [2, 2]], [[5, 2], [3, 2]], [[1, 2], [5, 2]], [[7, 2], [2, 2]], [[-1, 4]]], 0.14);
      } },
    // 피의 예배당: 세 박자 오르간과 종
    z1: { bpm: 88, beats: 3, key: 48, loud: 0.05, ch: [[0, m3], [0, m3], [-4, M3], [-5, M3], [0, m3], [5, m3], [1, M3], [-5, M3], [-4, M3], [3, M3], [5, m3], [0, m3], [1, M3], [-4, M3], [-5, M3], [-5, M3]],
      write(I, S) {
        this.ch.forEach(([o, t], i) => {
          const r = this.key + o, at = i * S.bar; I.organ(r - 12, at, S.bar * 0.98, 0.17); I.sub(r - 24, at, S.bar * 0.9, 0.14); [1, 2].forEach((b) => t.forEach((n, k) => I.organ(r + n, at + b * S.beat, S.beat * 0.62, 0.055, (k - 1) * 0.4)));
          I.drum(at, i % 2 ? 0.28 : 0.42, 0.85); I.drum(at + 2 * S.beat, 0.15, 1); if (i % 4 === 0) I.chime(this.key, at, 0.2);
        });
        line(I, 'choir', S, 0, 0, [67, 72, 72, 71, 75, 72, 73, 71, 72, 70, 68, 67, 65, 63, 62, 59].map((m) => [[m, 3]]), 0.1, {}); line(I, 'choir', S, 8, 0, [63, 67, 65, 63, 61, 60, 59, 55].map((m) => [[m, 3]]), 0.07, { pan: 0.4 });
      } },
    // 마왕의 옥좌: 행진하는 북과 금관
    z2: { bpm: 108, key: 40, loud: 0.055, ch: [[0, m3], [0, m3], [1, M3], [0, m3], [0, m3], [0, m3], [-4, M3], [-5, M3], [0, m3], [1, M3], [0, m3], [1, M3], [5, m3], [-4, M3], [-5, M3], [-5, M3]],
      write(I, S) {
        this.ch.forEach(([o, t], i) => {
          const r = this.key + o, at = i * S.bar, q = S.beat / 4; [[0, 0], [3, 0], [4, 7], [6, 0], [8, 0], [11, 0], [12, 7], [14, 12]].forEach(([k, n]) => I.strings(r + n - 2 * (n === 0 && k === 14 ? 1 : 0), at + k * q, q * 1.5, k % 8 ? 0.15 : 0.22, { cut: 1500, att: 0.01, rel: 0.06, pan: -0.2 }));
          I.sub(r - 12 < 28 ? r : r - 12, at, S.bar * 0.9, 0.15); [[0, 1], [1, 0.45], [2, 0.85], [3, 0.45]].forEach(([b, v]) => I.drum(at + b * S.beat, v * 0.52, b % 2 ? 1.2 : 0.95)); if (i % 4 === 3) for (let k = 0; k < 4; k++) I.drum(at + (12 + k) * q, 0.18 + k * 0.09, 1.3);
          t.forEach((n, k) => I.brass(r + 12 + n, at, S.beat * (i % 4 === 3 ? 3.4 : 1.2), 0.1, { pan: (k - 1) * 0.35 })); [r + 12, r + 19].forEach((m, k) => I.choir(m, at, S.bar * 1.05, 0.055, { pan: k ? 0.4 : -0.4 })); [1, 3].forEach((b) => I.tick(at + b * S.beat, 0.1));
        });
        line(I, 'brass', S, 8, this.key + 24, [[[0, 1.5], [3, 0.5], [2, 2]], [[1, 1.5], [5, 0.5], [8, 2]], [[7, 1.5], [3, 0.5], [0, 2]], [[1, 2], [-4, 2]], [[5, 1.5], [8, 0.5], [7, 2]], [[3, 2], [8, 2]], [[7, 2], [11, 2]], [[7, 4]]], 0.11);
      } },
    // 심연: 낮게 깔린 소리와 심장 박동, 멀리서 우는 종
    z3: { bpm: 64, key: 35, loud: 0.038, ch: [[0, m3], [0, m3], [1, M3], [0, m3], [0, m3], [-4, M3], [1, M3], [0, m3], [0, m3], [1, M3], [-4, M3], [-5, M3]],
      write(I, S) {
        this.ch.forEach(([o, t], i) => {
          const r = this.key + o, at = i * S.bar; [r, r + 7].forEach((m, k) => I.strings(m, at, S.bar * 1.1, 0.17, { cut: 620, att: 0.9, rel: 1, pan: k ? 0.3 : -0.3 })); I.sub(r, at, S.bar, 0.16);
          [[0, 0.5], [0.45, 0.32], [2, 0.42], [2.45, 0.26]].forEach(([b, v]) => I.drum(at + b * S.beat, v, 0.72)); if (i % 2) [r + 24, r + 25, r + 31].forEach((m, k) => I.choir(m, at, S.bar * 1.1, 0.045, { pan: (k - 1) * 0.6, att: 1.1 })); if (i % 2 === 0) I.air(at, S.bar * 1.6, 0.05);
          [[1.5, 36], [3.25, [42, 37, 43, 48][i % 4]]].forEach(([b, n]) => (i % 3 === 2 && b < 2 ? 0 : I.chime(this.key + n, at + b * S.beat, 0.075)));
        });
        [3, 7, 11].forEach((b) => I.brass(this.key + (b === 11 ? 7 : 12), b * S.bar, S.bar * 0.9, 0.12, { att: 0.5 }));
      } },
    // 보스: 빠른 현과 북, 금관이 받고 합창이 덮는다
    boss: { bpm: 148, key: 38, loud: 0.07, ch: [[0, m3], [0, m3], [0, m3], [1, M3], [0, m3], [0, m3], [-4, M3], [-5, M3], [0, m3], [0, m3], [0, m3], [1, M3], [-4, M3], [-2, M3], [-5, M3], [-5, M3], [5, m3], [5, m3], [0, m3], [0, m3], [1, M3], [1, M3], [-5, M3], [-5, M3]],
      write(I, S) {
        this.ch.forEach(([o, t], i) => {
          const r = this.key + o, at = i * S.bar, hi = i > 15, h = S.beat / 2; [0, 0, 12, 0, 0, 12, 0, 7].forEach((n, k) => I.strings(r + n, at + k * h, h * 0.8, k % 3 ? 0.16 : 0.24, { cut: hi ? 2200 : 1600, att: 0.008, rel: 0.05, pan: -0.2 })); I.sub(r, at, S.bar * 0.95, 0.16);
          [[0, 1], [0.75, 0.4], [1.5, 0.75], [2, 0.5], [2.75, 0.4], [3, 0.8], [3.5, 0.5]].forEach(([b, v]) => I.drum(at + b * S.beat, v * 0.5, b % 1 ? 1.2 : 1)); if (i % 4 === 3) for (let k = 0; k < 6; k++) I.drum(at + S.beat * 2.5 + k * h / 2, 0.18 + k * 0.05, 1.45);
          [1, 3].forEach((b) => I.tick(at + b * S.beat, 0.14)); for (let k = 0; k < 8; k++) I.tick(at + k * h, 0.035);
          if (i < 8 || i % 4 === 3) { t.forEach((n, k) => I.brass(r + 12 + n, at, S.beat * 0.8, 0.13, { pan: (k - 1) * 0.35 })); t.forEach((n, k) => I.brass(r + 12 + n, at + S.beat * 1.5, S.beat * (i % 4 === 3 ? 2.2 : 0.6), 0.11, { pan: (k - 1) * 0.35 })); }
          if (hi) { [r + 24, r + 24 + t[1], r + 24 + t[2]].forEach((m, k) => I.choir(m, at, S.bar * 1.03, 0.085, { pan: (k - 1) * 0.5 })); for (let k = 0; k < 8; k++) I.strings(r + 24 + t[[2, 1, 2, 0, 2, 1, 2, 0][k]], at + k * h, h * 0.7, 0.05, { cut: 2600, att: 0.008, rel: 0.05, pan: 0.35 }); }
        });
        line(I, 'brass', S, 8, this.key + 24, [[[0, 2], [3, 1], [2, 1]], [[0, 3], [-2, 1]], [[0, 2], [3, 1], [5, 1]], [[8, 2], [5, 2]], [[3, 2], [8, 2]], [[10, 2], [14, 2]], [[14, 2], [11, 2]], [[7, 4]]], 0.13);
      } },
  };

  function band(o, dry, wet, kit) { // 악기들. 굽는 동안에만 쓴다
    const noise = made(o, 1.2, (x) => { for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; }, o.sampleRate, true), vib = o.createOscillator(), deep = o.createGain(); vib.frequency.value = 5.1; deep.gain.value = 6; vib.connect(deep); vib.start();
    const amp = (v) => { const g = o.createGain(); g.gain.value = v; return g; }, filt = (type, f, q) => { const n = o.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; return n; };
    const send = (node, pan, k) => { let e = node; if (pan && o.createStereoPanner) { const p = o.createStereoPanner(); p.pan.value = pan; node.connect(p); e = p; } e.connect(dry); if (k) { const w = amp(k); e.connect(w); w.connect(wet); } };
    const shape = (g, t, d, v, a, r) => { a = Math.min(a, d * 0.5); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setValueAtTime(v, t + Math.max(a, d - r * 0.5)); g.gain.linearRampToValueAtTime(0, t + d + r); };
    const saws = (m, t, end, list, into, wob) => list.forEach(([cents, v]) => { const s = o.createOscillator(), g = amp(v); s.type = 'sawtooth'; s.frequency.value = HZ(m); s.detune.value = cents; if (wob) deep.connect(s.detune); s.connect(g); g.connect(into); s.start(t); s.stop(end); });
    const tape = (buf, t, rate, v, pan, k) => { const s = o.createBufferSource(), g = amp(v); s.buffer = buf; s.playbackRate.value = rate; s.connect(g); send(g, pan, k); s.start(t); };
    const string = {}, reed = (base) => string[base] || (string[base] = made(o, 2.2, (x, sr) => { // 뜯는 줄: 짧은 잡음이 줄 길이만큼 돌며 잦아든다
      const P = sr / HZ(base) - 0.5, n = Math.floor(P), fr = P - n, d = new Float32Array(n + 1); let lo = 0, mean = 0, k = 0, last = 0; for (let i = 0; i <= n; i++) { lo += 0.45 * (Math.random() * 2 - 1 - lo); d[i] = lo; mean += lo / (n + 1); } for (let i = 0; i <= n; i++) d[i] -= mean;
      for (let i = 0; i < x.length; i++) { const v = d[k] * fr + d[(k + 1) % (n + 1)] * (1 - fr); x[i] = d[k] = (v + last) * 0.5 * 0.9965; last = v; k = (k + 1) % (n + 1); }
    }, o.sampleRate));
    return {
      strings(m, t, d, v, { cut = 1000, att = 0.05, rel = 0.2, pan = 0 } = {}) { const g = amp(0), f = filt('lowpass', cut, 0.6), end = t + d + rel + 0.02; saws(m, t, end, [[-8, 0.4], [1, 0.4], [9, 0.4]], f); f.connect(g); shape(g, t, d, v, att, rel); send(g, pan, 0.3); },
      choir(m, t, d, v, { pan = 0, att = 0.35 } = {}) { const g = amp(0), end = t + d + 0.55, into = amp(1); saws(m, t, end, [[-9, 0.5], [9, 0.5]], into, true); [[520, 5, 1.5], [920, 7, 0.9], [2650, 9, 0.3]].forEach(([f, q, k]) => { const b = filt('bandpass', f, q), a = amp(k); into.connect(b); b.connect(a); a.connect(g); }); shape(g, t, d, v * 3.4, att, 0.5); send(g, pan, 0.6); },
      brass(m, t, d, v, { pan = 0, att = 0.05 } = {}) { const g = amp(0), f = filt('lowpass', 300, 0.9), end = t + d + 0.2; saws(m, t, end, [[-5, 0.5], [5, 0.5]], f); f.frequency.setValueAtTime(260, t); f.frequency.linearRampToValueAtTime(2100, t + att + 0.04); f.frequency.linearRampToValueAtTime(1050, t + Math.max(att + 0.1, d)); f.connect(g); shape(g, t, d, v * 1.7, att, 0.14); send(g, pan, 0.35); },
      organ(m, t, d, v, pan = 0) { const g = amp(0); [[1, 1], [2, 0.6], [3, 0.35], [4, 0.28], [6, 0.12], [8, 0.07]].forEach(([k, a]) => { const s = o.createOscillator(), e = amp(a * 0.5); s.frequency.value = HZ(m) * k; s.detune.value = (k % 2) * 3; s.connect(e); e.connect(g); s.start(t); s.stop(t + d + 0.25); }); shape(g, t, d, v * 1.5, 0.03, 0.18); send(g, pan, 0.55); },
      flute(m, t, d, v) { const g = amp(0), end = t + d + 0.3; [['triangle', 1, 0.8], ['sine', 2, 0.12]].forEach(([type, k, a]) => { const s = o.createOscillator(), e = amp(a); s.type = type; s.frequency.value = HZ(m) * k; deep.connect(s.detune); s.connect(e); e.connect(g); s.start(t); s.stop(end); }); const n = o.createBufferSource(), b = filt('bandpass', HZ(m) * 2, 3), e = amp(0.05); n.buffer = noise; n.loop = true; n.connect(b); b.connect(e); e.connect(g); n.start(t); n.stop(end); shape(g, t, d, v, 0.1, 0.25); send(g, 0.1, 0.55); },
      sub(m, t, d, v) { const g = amp(0), s = o.createOscillator(), h = o.createOscillator(), e = amp(0.6); s.frequency.value = HZ(m); h.type = 'triangle'; h.frequency.value = HZ(m) * 2; s.connect(g); h.connect(e); e.connect(g); [s, h].forEach((n) => { n.start(t); n.stop(t + d + 0.3); }); shape(g, t, d, v * 0.4, 0.02, 0.25); send(g, 0, 0); },
      pluck(m, t, v, pan) { const base = m < 51 ? 45 : m < 63 ? 57 : 69; tape(reed(base), t, Math.pow(2, (m - base) / 12), v * 2.4, pan, 0.4); },
      chime(m, t, v) { tape(kit.chime, t, HZ(m) / 1174.7, v * 2, 0, 0.9); },
      drum(t, v, rate) { tape(kit.skin, t, rate * 1.35, v * 0.95, 0, 0.25); const s = o.createBufferSource(), g = amp(0), f = filt('bandpass', 620 * rate, 0.9); s.buffer = noise; s.connect(f); f.connect(g); g.gain.setValueAtTime(v * 1.1, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.075); send(g, 0, 0.3); s.start(t, rnd(0, 1)); s.stop(t + 0.09); },
      tick(t, v) { const s = o.createBufferSource(), g = amp(0), f = filt('highpass', 5200, 0.7); s.buffer = noise; s.connect(f); f.connect(g); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05); send(g, 0.2, 0.15); s.start(t, rnd(0, 1)); s.stop(t + 0.06); },
      air(t, d, v) { const s = o.createBufferSource(), g = amp(0), f = filt('bandpass', 300, 1.4); s.buffer = noise; s.loop = true; s.connect(f); f.connect(g); f.frequency.setValueAtTime(220, t); f.frequency.linearRampToValueAtTime(620, t + d / 2); f.frequency.linearRampToValueAtTime(200, t + d); shape(g, t, d, v * 3, d * 0.45, 1); send(g, 0, 0.5); s.start(t); s.stop(t + d + 1.1); },
    };
  }
  function room(c, secs, lows) { // 성 안의 잔향. 높은 소리부터 사그라든다
    const sr = c.sampleRate, n = Math.round(secs * sr), b = c.createBuffer(2, n, sr), fall = Math.pow(0.001, 1 / n), dull = Math.exp(-lows / sr);
    for (let ch = 0; ch < 2; ch++) { const x = b.getChannelData(ch); let lo = 0, e = 1, k = 0.5, sum = 0; for (let i = Math.round(0.016 * sr); i < n; i++) { lo += (0.07 + k) * (Math.random() * 2 - 1 - lo); k *= dull; e *= fall; x[i] = lo * e; } for (let i = 0; i < 6; i++) x[Math.round(rnd(0.02, 0.1) * sr)] += (Math.random() < 0.5 ? 1 : -1) * rnd(1, 3) * (1 - i / 8); for (let i = 0; i < n; i++) sum += x[i] * x[i]; const g = 0.3 / Math.sqrt(sum || 1); for (let i = 0; i < n; i++) x[i] *= g; }
    return b;
  }
  const TAIL = 3.5, RATE = 24000, STEP = 4; // 마디 끝에 남는 울림(초), 음악의 표본 수, 한 번에 굽는 마디. 통째로 구우면 네 배 넘게 걸린다
  let kit = null; // 굽는 데 쓰는 북과 종과 잔향. 한 번만 만든다
  async function press(id) { // 한 곡을 굽는다. 네 마디씩 구워 이어 붙이고, 끝의 울림은 처음에 겹쳐서 이음매 없이 돈다
    const P = SONG[id], beat = 60 / P.bpm, S = { beat, bar: beat * (P.beats || 4) }, N = P.ch.length, len = Math.round(S.bar * N * RATE), OC = window.OfflineAudioContext || window.webkitOfflineAudioContext, mixd = [new Float32Array(len), new Float32Array(len)]; let o;
    for (let b = 0; b < N; b += STEP) {
      const from = b * S.bar, to = Math.min(N, b + STEP) * S.bar, at = Math.round(from * RATE); o = new OC(2, Math.round((to - from + TAIL) * RATE), RATE); if (!kit) kit = { chime: BAKE.chime(o)[0], skin: skin(o), room: room(o, 2.4, 2.2) };
      const dry = o.createGain(), wet = o.createGain(), verb = o.createConvolver(), low = o.createBiquadFilter(), shelf = o.createBiquadFilter(), floor = o.createBiquadFilter(); low.type = floor.type = 'highpass'; low.frequency.value = 220; floor.frequency.value = 42; shelf.type = 'lowshelf'; shelf.frequency.value = 130; shelf.gain.value = -5; verb.normalize = false; verb.buffer = kit.room;
      dry.connect(shelf); shelf.connect(floor); floor.connect(o.destination); wet.connect(low); low.connect(verb); verb.connect(o.destination);
      const I = band(o, dry, wet, kit); for (const k in I) { const f = I[k], i = k === 'drum' || k === 'tick' || k === 'air' ? 0 : 1; I[k] = (...a) => { if (a[i] < from - 1e-6 || a[i] >= to - 1e-6) return; a[i] = Math.max(0, a[i] - from); f(...a); }; } P.write(I, S); // 이 네 마디에서 시작하는 음만 받는다
      const r = await new Promise((ok, no) => { o.oncomplete = (e) => ok(e.renderedBuffer); const p = o.startRendering(); if (p && p.then) p.then(ok, no); });
      for (let c = 0; c < 2; c++) { const a = r.getChannelData(c), x = mixd[c]; for (let i = 0, j = at; i < a.length; i++, j++) { if (j >= len) j -= len; x[j] += a[i]; } } await new Promise((ok) => setTimeout(ok, 20)); // 화면이 숨 돌릴 틈
    }
    let sum = 0; const k = 1 - Math.exp(-TAU * 180 / RATE); for (const x of mixd) { let lo = 0; for (let i = 0; i < len; i++) { lo += k * (x[i] - lo); const h = x[i] - lo; sum += h * h; } }
    const out = o.createBuffer(2, len, RATE), g = P.loud / Math.sqrt(sum / (2 * len) || 1); for (let c = 0; c < 2; c++) { const x = out.getChannelData(c), m = mixd[c]; for (let i = 0; i < len; i++) x[i] = Math.tanh(m[i] * g * 1.05) / 1.05; } return out;
  }

  /* ---------- 내기 ---------- */
  return (opt) => {
    const AC = window.AudioContext || window.webkitAudioContext; let ctx = null, mix, hall, main, song, woke = -1e9, dead = !AC;
    const amp = (v) => { const g = ctx.createGain(); g.gain.value = v; return g; }, glide = (p, v, k = 0.05) => p.setTargetAtTime(v, ctx.currentTime, k), hush = (p) => { if (p && p.catch) p.catch(() => {}); };
    const raws = {}, bank = {}, used = {}, jobs = []; let busy = false;
    const job = (f) => { jobs.push(f); if (!busy) { busy = true; setTimeout(pump, 0); } }; // 굽는 일은 한 번에 하나씩 나눠서 화면이 멈칫하지 않게 한다
    function pump() { const f = jobs.shift(); if (!f) { busy = false; return; } try { f(); } catch (e) { /* 그 재료 없이 간다 */ } setTimeout(pump, 0); }
    const pull = (c) => raws[c] || (raws[c] = fetch('snd/' + c + '.mp3').then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null));
    const open = (raw) => new Promise((ok, no) => { const p = ctx.decodeAudioData(raw, ok, no); if (p && p.then) p.then(ok, no); });
    function wire() { // 모든 소리는 mix로 모여 잔향과 함께 압축기 하나를 지나 나간다
      const c = ctx.createDynamicsCompressor(), verb = ctx.createConvolver(), low = ctx.createBiquadFilter(); c.threshold.value = -12; c.knee.value = 12; c.ratio.value = 3; c.attack.value = 0.003; c.release.value = 0.16;
      mix = amp(opt.sfx() ? 1 : 0); hall = amp(1); main = amp(VOL); song = amp(opt.bgm() ? MUS : 0); low.type = 'highpass'; low.frequency.value = 190; verb.normalize = false; verb.buffer = room(ctx, 1.4, 3);
      mix.connect(c); hall.connect(low); low.connect(verb); verb.connect(c); song.connect(main); c.connect(main); main.connect(ctx.destination);
    }
    function cut(cell, buf) {
      const d = buf.getChannelData(0), sr = buf.sampleRate, seg = gaps(d, sr);
      for (const set in SETS) {
        const [from, list, hp, lp] = SETS[set]; if (from !== cell) continue; const out = [];
        for (const p of list) {
          const whole = typeof p === 'number', g = seg[whole ? p : p[0]]; if (!g) continue;
          const a = Math.max(0, Math.round((whole ? lead(d, g[0], g[1], sr) : g[0] + p[1] * sr) - 0.002 * sr)), b = Math.min(d.length, Math.round((whole ? g[1] : Math.min(g[1], g[0] + (p[1] + p[2]) * sr)) + 0.01 * sr)); if (b - a <= 0.01 * sr) continue;
          const pre = hp || lp ? Math.max(0, a - Math.round(0.05 * sr)) : a, y = d.slice(pre, b); if (hp) { sieve(y, sr, hp, true); sieve(y, sr, hp, true); } if (lp) sieve(y, sr, lp, false); const x = y.subarray(a - pre), o = ctx.createBuffer(1, x.length, sr); finish(x, sr); o.getChannelData(0).set(x); out.push(o);
        }
        bank[set] = out;
      }
    }
    function boot() {
      try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { try { ctx = new AC(); } catch (e2) { dead = true; return; } }
      wire(); for (const k in BAKE) job(() => { bank[k] = BAKE[k](ctx); }); CELLS.forEach((c) => pull(c).then((raw) => (raw ? open(raw) : null)).catch(() => null).then((b) => b && job(() => cut(c, b))));
    }
    function wake() { if (dead || (!opt.sfx() && !opt.bgm()) || (ctx && ctx.state === 'running')) return; woke = performance.now(); if (!ctx) boot(); if (!ctx) return; hush(ctx.resume()); const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(ctx.destination); s.start(0); tune(); } // 아이폰은 누름 안에서 무엇이든 한 번 틀어야 풀린다
    for (const e of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(e, wake, true);
    addEventListener('load', () => setTimeout(() => CELLS.forEach(pull), 900)); // 첫 손짓 전에 미리 받아 둔다
    document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) hush(ctx.suspend()); else if (opt.sfx() || opt.bgm()) hush(ctx.resume()); });

    let out = null, T = 0, R = 1, top = false; const ends = new Float64Array(40); // 지금 만드는 소리의 출구, 시각, 빠르기. ends: 나고 있는 층이 끝나는 시각
    function lay(set, g = 1, r = 1, at = 0, secs = 0) { // 한 층
      const arr = bank[set]; if (!arr || !arr.length) return; let i = Math.floor(Math.random() * arr.length); if (arr.length > 1 && i === used[set]) i = (i + 1) % arr.length; used[set] = i;
      const b = arr[i], rate = r * R, t = T + at, full = b.duration / rate, short = secs > 0 && secs < full, end = t + (short ? secs : full), n = top ? 40 : 26; let k = 0; while (k < n && ends[k] > ctx.currentTime) k++; if (k >= n) return; ends[k] = end;
      const s = ctx.createBufferSource(), v = amp(g); s.buffer = b; s.playbackRate.value = rate; s.connect(v); v.connect(out); s.start(t); if (short) { v.gain.setValueAtTime(g, t); v.gain.setTargetAtTime(0, t + secs * 0.4, secs * 0.13); s.stop(end); }
    }
    const SCALE = [1, 9 / 8, 4 / 3, 3 / 2, 27 / 16]; let felled = 0, fellAt = -9, picked = 0, pickAt = -9;
    // 조리법: [잔향, 꼭 내야 하는지, 층들(o)]. o.w 무기, o.n 맞은 수
    const SWING = {
      sword: (n) => { lay('swish', 0.3); if (n) { lay('chop', 0.62, rnd(0.9, 1.08)); lay('soft', 0.42, 0.85); lay('click', 0.12, 1.1); } }, dagger: (n) => { lay('swish', 0.2, 1.4); if (n) { lay('chop', 0.44, rnd(1.2, 1.4)); lay('click', 0.1, 1.3); } },
      axe: (n) => { lay('sweep', 0.34); if (n) { lay('chop', 0.72, 0.74); lay('thock', 0.5, 0.85); lay('dum', 0.36, 0.9); } }, mace: (n) => { lay('sweep', 0.2, 0.8); lay('stamp', 0.7, 0.86); lay('lump', 0.7); lay('dirt', 0.3, 0.8, 0.02); if (n) lay('tear', 0.3, 0.9, 0.008, 0.14); },
      spear: (n) => { lay('swish', 0.28, 1.2); if (n) { lay('chop', 0.56, 1.05); lay('soft', 0.34); } }, scythe: (n) => { lay('sweep', 0.4, 1.08); lay('blade', 0.05, 1.3, 0.02, 0.4); if (n) { lay('chop', 0.6, 0.84); lay('soft', 0.35, 0.8); } },
      bow: () => { lay('tok', 0.22, 1.75); lay('swish', 0.22, 1.75, 0.015); }, staff: () => { lay('gust', 0.26, 1.5); lay('spark', 0.16, 0.8); },
    };
    const COOK = {
      tap: [0.05, 1, () => { lay('tok', 0.28, 1.5); lay('thud', 0.18, 1.3); }], atk: [0.16, 0, (o) => { (SWING[o.w] || SWING.sword)(o.n); if (o.fin) { lay('sweep', 0.3, 0.8); if (o.n) { lay('dum', 0.5, 0.8); lay('thock', 0.4, 0.72); } } if (o.n > 3) lay('lump', 0.6, 0.95); if (o.n > 7) lay('slam', 0.34, 1.35, 0.006); }],
      hit: [0.14, 0, () => { lay('soft', 0.5, rnd(0.9, 1.1)); lay('chop', 0.34, rnd(1, 1.2)); }],
      crit: [0.3, 0, () => { lay('sweep', 0.42, 1.05); lay('ting', 0.16, 1.2); lay('dum', 0.42); lay('chop', 0.4, 0.9); }],
      slay: [0.3, 0, () => { // 악마가 터진다. 잇달아 잡으면 다섯 음을 밟고 올라간다
        felled = T - fellAt < 0.9 ? felled + 1 : 0; const rush = T - fellAt < 0.13; fellAt = T; const step = Math.min(felled, 14), up = SCALE[felled % 5] * (felled % 10 > 4 ? 2 : 1);
        if (felled > 1) lay('chime', (rush ? 0.05 : 0.09) + step * 0.004, (0.75 * up) / R, 0.01, 0.34); lay('crisp', rush ? 0.3 : 0.46, rnd(0.7, 0.9)); lay('soft', 0.6, 0.62); if (!rush) { lay('thud', 0.4); lay('dum', 0.28, 0.85); if (Math.random() < 0.22) lay('snarl', 0.24, rnd(1.1, 1.5)); }
      }],
      kill: [0.6, 1, () => { lay('slam', 1, rnd(0.94, 1.05)); lay('tear', 0.6, 0.75, 0.008); lay('crisp', 0.55, 0.7, 0.02); lay('snarl', 0.6, 0.72); lay('rumble', 0.35, 1, 0.04); lay('dirt', 0.3, 0.75, 0.18); }],
      hurt: [0.12, 1, () => { lay('soft', 0.8, 0.62); lay('stamp', 0.66, 1.05); lay('dum', 0.55, 0.8); }], bolt: [0.3, 0, () => { lay('arc', 0.5, rnd(0.92, 1.12)); lay('spark', 0.2, 1.15); lay('dum', 0.22, 1.25); }],
      good: [1, 1, () => { [0, 2, 4].forEach((k, i) => lay('chime', 0.5 - i * 0.06, SCALE[k], i * 0.09)); }], level: [1.2, 1, () => { lay('rise', 0.8); lay('deep', 0.6, 1.1); [0, 1, 3, 4].forEach((k, i) => lay('chime', 0.28 + i * 0.05, SCALE[k] * (i > 2 ? 2 : 1), 0.06 + i * 0.11, 0.9)); }],
      drop: [0.35, 0, () => { lay('glass', 0.34, rnd(0.94, 1.06)); lay('ting', 0.24, 1.3); }], rare: [0.9, 1, () => { lay('glass', 0.4); lay('cup', 0.3, 1.1); lay('crystal', 0.6, 0.75, 0, 0.7); lay('crystal', 0.8, 1, 0.14, 0.95); }],
      legend: [1.4, 1, () => { lay('deep', 1.1, 0.9); lay('gong', 0.7, 1, 0, 1.4); lay('cup', 0.5, 1.05); lay('glass', 0.4, 1, 0.02); lay('crystal', 0.9, 1, 0.02, 1.1); lay('crystal', 1, 5 / 4, 0.17, 1.1); lay('crystal', 1.2, 3 / 2, 0.32, 1.05); lay('chime', 0.35, 8 / 3, 0.46, 0.9); duck(0.35, 1.6); }],
      take: [0.25, 0, () => { lay('scrape', 0.26, 1.8, 0, 0.2); lay('cup', 0.26, 1.15, 0.05); lay('thud', 0.3); }], equip: [0.5, 1, () => { lay('scrape', 0.4, 1.7, 0, 0.26); lay('cup', 0.4, 1.05, 0.1); lay('ting', 0.5, 0.92, 0.105); lay('clonk', 0.4, 0.9, 0.1); }],
      draw: [0.45, 1, () => { lay('scrape', 0.5, 2, 0, 0.18); lay('blade', 0.4, 1.05, 0.03, 0.7); lay('chaeng', 0.6, 1.2, 0.07); lay('ting', 0.4, 1.05, 0.08); }], // 등에 멘 무기를 뽑는다
      duo: [1, 1, () => { lay('chaeng', 0.7, 1.12); lay('deep', 0.7, 1.15); lay('crystal', 0.7, 1, 0.03, 0.9); lay('crystal', 0.9, 5 / 4, 0.13, 0.95); lay('chime', 0.3, 2, 0.26, 0.9); duck(0.5, 0.9); }], anvil: [0.5, 1, () => { lay('clonk', 0.5, 0.9); lay('ting', 0.5, 0.86); }],
      forge: [0.7, 1, () => { lay('click', 0.6, 1); lay('ting', 0.7, rnd(0.97, 1.08)); lay('chaeng', 1.2); lay('blade', 0.4); lay('thock', 0.5, 1); lay('dum', 0.45); lay('spark', 0.3, 1, 0.02); }],
      coin: [0.15, 0, () => { picked = T - pickAt < 0.5 ? Math.min(picked + 1, 12) : 0; pickAt = T; lay('coin', 0.3, 0.9 + picked * 0.03); }], coins: [0.25, 1, () => { lay('pile', 0.5, 0.85); lay('shuffle', 0.4, 0.85, 0.02, 0.5); for (let i = 0, t = 0.05; i < 4; i++) { lay('coin', rnd(0.24, 0.4), rnd(0.8, 1.1), t); t += rnd(0.045, 0.08); } }],
      die: [1.4, 1, () => { lay('stamp', 1, 0.7); lay('deep', 1.2, 0.8); lay('gong', 1.4, 0.72, 0.1); lay('bowl', 0.8, 0.3, 0.1, 2.4); lay('growl', 0.5, 0.62, 0.3); duck(0.12, 3.2); }],
      bark: [0.4, 1, () => { lay('bark', 0.6, rnd(0.95, 1.05)); lay('bark', 0.75, rnd(1.03, 1.1), 0.2); }], bite: [0.1, 0, () => { lay('snarl', 0.2, rnd(1.5, 1.8)); lay('crisp', 0.24, rnd(1.1, 1.3), 0.01); }], whine: [0.9, 1, () => { lay('whine', 0.42); lay('whine', 0.3, 0.86, 0.5); }],
      giggle: [0.5, 1, () => { lay('giggle', 0.55, rnd(0.95, 1.08)); lay('coin', 0.3, 1, 0.1); }], ready: [1, 1, () => { lay('crystal', 0.5, 0.75, 0, 0.7); lay('chime', 0.4, 1.5, 0.1); lay('blade', 0.16, 0.8, 0.1, 0.7); }],
      ult: [1, 1, () => { lay('suck', 0.5, 1.6); lay('sweep', 0.5, 0.75); lay('gong', 0.7, 1.2, 0, 0.88); lay('blade', 0.26, 0.85, 0.04, 0.7); lay('deep', 1.3, 0.95, 0.12); lay('skin', 1, 0.85, 0.12, 0.7); lay('growl', 0.5, 0.9, 0.1); duck(0.4, 1.4); }],
      roll: [0.1, 0, () => { lay('sweep', 0.34, 1.35); lay('dirt', 0.36, 1.1, 0.06); lay('dirt', 0.24, 1.25, 0.18); }], dodge: [0.9, 1, () => { lay('ting', 0.45, 1.1); lay('blade', 0.4, 1.15, 0, 0.8); lay('gust', 0.5, 0.7); }],
      boss: [1, 1, () => { lay('skin', 1.3, 0.84); lay('stamp', 0.7, 0.72); lay('skin', 1.7, 0.74, 0.36); lay('stamp', 0.9, 0.62, 0.36); lay('lump', 1, 0.8, 0.36); lay('growl', 1, 0.8, 0.42); lay('rumble', 0.5, 0.8, 0.45); duck(0.45, 1.4); }],
      rage: [1, 1, () => { lay('growl', 1.3, 1.05); lay('growl', 0.6, 0.7, 0.04); lay('slam', 0.8, 0.9); lay('rumble', 0.6, 0.9, 0.1); }], howl: [1.3, 1, () => { lay('howl', 0.9, 0.9); lay('howl', 0.4, 1.34, 0.3); lay('growl', 0.5, 1.2, 0.02); lay('stamp', 0.7, 0.8); }],
      urn: [0.35, 0, () => { lay('jarA', 0.7, rnd(0.76, 0.86)); lay('jarB', 0.5, rnd(0.85, 0.95), 0.012); lay('ping', 0.2, rnd(0.7, 0.85), rnd(0.17, 0.23)); }], chest: [0.3, 1, () => { lay('clack', 0.6, 0.95); lay('creak', 0.55, 0.82, 0.07); lay('thock', 0.8, 0.85, 0.34); lay('dum', 0.5, 0.8, 0.34); lay('pile', 0.4, 0.9, 0.4); }],
      bless: [1.2, 1, () => { lay('gong', 0.4, 1, 0, 1.4); lay('rise', 0.9); lay('chime', 0.3, 1.5, 0.2, 0.9); }], altar: [1.1, 1, () => { lay('growl', 0.8, 0.7); lay('deep', 1.1, 0.8); lay('soft', 0.8, 0.5); lay('gong', 0.5, 0.75, 0.05, 1.5); }],
      gate: [0.9, 1, () => { lay('creak', 0.4, 0.6); lay('stamp', 0.6, 0.7, 0.16); lay('rumble', 0.5, 1, 0.05); lay('gust', 0.5, 0.8, 0.06); }], hell: [1.3, 1, () => { lay('growl', 1.1, 0.62); lay('rumble', 0.9, 0.7); lay('gong', 1, 0.8, 0.05); lay('slam', 0.9, 0.7, 0.3); duck(0.3, 1.6); }],
      trap: [0.15, 0, () => { lay('click', 0.3, 0.8); lay('thock', 0.3, 0.9, 0.02); }], spike: [0.25, 0, () => { lay('scrape', 0.3, 1.5, 0, 0.16); lay('clonk', 0.3, 1.25, 0.02); lay('dum', 0.3, 1.1); }], flame: [0.6, 0, () => { lay('gust', 0.55, 0.85); lay('rumble', 0.3, 1.3, 0, 0.6); lay('spark', 0.16, 0.6); }],
      saw: [0.3, 0, () => { lay('scrape', 0.2, 1.3, 0, 0.32); lay('ting', 0.1, 1.5); }], vortex: [0.5, 0, () => { lay('slam', 0.55, 1.15); lay('crystal', 0.24, 0.6, 0, 0.6); }],
      block: [0.14, 0, () => { lay('clonk', 0.5, rnd(0.95, 1.12)); lay('ting', 0.12, rnd(1.2, 1.4)); }], crack: [0.5, 1, () => { lay('clonk', 0.7, 0.8); lay('chaeng', 0.8, 0.86); lay('jarB', 0.5, 0.7, 0.01); lay('stamp', 0.5, 0.95); }],
      crash: [0.9, 1, () => { lay('slam', 1, 0.9); lay('stamp', 0.9, 0.7); lay('jarA', 0.7, 0.55, 0.02); lay('rumble', 0.6, 0.85, 0.03); lay('dirt', 0.5, 0.7, 0.16); }], leap: [0.2, 0, () => { lay('swish', 0.16, rnd(0.8, 0.95)); }], dash: [0.2, 0, () => { lay('sweep', 0.24, rnd(1.1, 1.3)); lay('dirt', 0.2, 1, 0.02); }],
      blow: [0.3, 0, () => { lay('slam', 0.5, rnd(1.1, 1.3)); lay('spark', 0.25, 0.6); lay('dum', 0.5, 0.7); lay('dirt', 0.3, 0.9, 0.08); }], pray: [0.8, 0, () => { lay('chime', 0.2, 0.6, 0, 0.9); lay('growl', 0.3, 1.5); }], slit: [0.3, 0, () => { lay('scrape', 0.2, rnd(1.7, 2), 0, 0.14); lay('ting', 0.12, rnd(1.3, 1.5)); }], dusk: [0.8, 1, () => { lay('gust', 0.8, 0.7); lay('rumble', 0.6, 0.9); lay('spark', 0.2, 0.5, 0.05); }],
      pull: [0.9, 1, () => { lay('suck', 0.9, 0.42); lay('rumble', 0.6, 0.7); lay('growl', 0.5, 0.6, 0.1); }], warn: [0.4, 1, () => { lay('skin', 0.5, 1.2); lay('scrape', 0.26, 0.85, 0, 0.35); }],
      horn: [1.3, 1, () => { lay('howl', 0.9, 0.52); lay('howl', 0.5, 0.78, 0.05); lay('growl', 0.4, 0.8, 0.02); lay('skin', 1, 0.9, 0.5); lay('skin', 0.8, 1, 0.72); }], shatter: [0.9, 1, () => { lay('slam', 0.7, 1.1); lay('jarA', 0.6, 0.7); lay('crystal', 0.7, 0.75, 0, 0.8); lay('glass', 0.5, 0.8, 0.03); lay('jarB', 0.5, 0.9, 0.08); }],
      bump: [0.14, 0, () => { lay('soft', 0.5, 0.72); lay('dum', 0.3, 1.1); }], thud: [0.5, 0, () => { lay('slam', 0.62, rnd(0.8, 0.9)); lay('stamp', 0.6, 0.72); lay('lump', 0.6, 0.9); lay('dirt', 0.34, 0.8, 0.05); }], hiss: [0.2, 0, () => { lay('spark', 0.34, 0.9); lay('scrape', 0.16, 2.1, 0, 0.4); lay('spark', 0.3, 1.1, 0.16); lay('spark', 0.34, 1.3, 0.31); }],
      keg: [1, 1, (o) => { lay('slam', 1, [0.88, 1, 1.1, 1.15][o.s]); lay('deep', 0.8, 1.05); if (o.s === 3) { lay('jarA', 0.5, 0.8); lay('crystal', 0.5, 0.9, 0, 0.8); lay('glass', 0.5, 0.85, 0.03); } else if (o.s === 2) { lay('chaeng', 0.7, 1.05); lay('clonk', 0.5, 0.9); lay('sweep', 0.5, 1.2, 0.03); } else if (o.s === 1) { lay('jarB', 0.5, 0.8); lay('gust', 0.8, 0.8, 0.02); lay('spark', 0.3, 0.6); } else { lay('stamp', 0.9, 0.66); lay('spark', 0.4, 0.5); lay('rumble', 0.7, 0.85, 0.05); lay('dirt', 0.5, 0.75, 0.14); } }],
      mass: [0.8, 1, (o) => { if (o.n > 15) { lay('deep', 0.9, 0.9); lay('gong', 0.4, 1.4, 0, 1.2); return; } lay('deep', 0.7, 1.1); for (let i = 0; i < 9; i++) lay(i % 2 ? 'chime' : 'glass', 0.16 + i * 0.022, SCALE[i % 5] * (i > 4 ? 2 : 1), 0.4 + i * 0.055, 0.6); }], // 동전이 떼로 빨려 오는 동안 올라가는 음
      inhale: [0.4, 1, () => { lay('suck', 0.34, 0.72); lay('clonk', 0.2, 1.3); }], bray: [1.3, 1, () => { lay('blare', 1.3); lay('blare', 0.6, 1.5, 0.02); lay('blare', 0.5, 0.5, 0.02); lay('skin', 0.9, 0.85, 0.24); duck(0.4, 1.3); }], // 숨을 들이켜고, 분다
      clang: [0.8, 1, () => { lay('chaeng', 0.8, 0.66); lay('clonk', 0.6, 0.8); lay('bowl', 0.5, 1.3, 0, 0.9); lay('ting', 0.4, 0.8, 0.5); lay('clonk', 0.4, 1, 0.5); lay('ting', 0.25, 0.95, 0.68); lay('pile', 0.4, 1, 0.1); }], // 나팔이 바닥에 나동그라진다
      crunch: [0.3, 0, (o) => { const n = o.n || 0, k = Math.min(n, 14); lay('twig', 0.6, rnd(0.95, 1.15)); lay('jarB', 0.34, rnd(1.3, 1.5)); lay('crisp', 0.36, rnd(1.15, 1.35), 0.01); lay('dirt', 0.3, 1.1); lay('chime', 0.13 + k * 0.006, (0.75 * SCALE[n % 5] * (n % 10 > 4 ? 2 : 1)) / R, 0.01, 0.4); }], rattle: [0.4, 0, () => { lay('twig', 0.4, 0.8); lay('twig', 0.34, 1, 0.07); lay('twig', 0.3, 1.2, 0.14); lay('snarl', 0.3, 0.62, 0.1); }], // 뼈가 부서진다. 잇달아 밟으면 잡을 때처럼 다섯 음을 밟고 올라간다
      topple: [0.9, 1, () => { lay('creak', 0.5, 0.9); lay('tear', 0.9, 0.7, 0.03); lay('stamp', 1, 0.7, 0.14); lay('slam', 0.7, 1, 0.14); lay('clonk', 0.5, 0.9, 0.2); lay('gong', 0.6, 1.25, 0.14, 1.3); }], // 깃대가 꺾인다
      gleam: [1.2, 1, () => { lay('deep', 0.7, 1.3); lay('gust', 0.6, 1.3); lay('glass', 0.5, 1.1); lay('crystal', 0.8, 1, 0.02, 1); lay('crystal', 0.8, 3 / 2, 0.08, 1); lay('rise', 0.6, 1.5, 0.03); }], // 갇힌 빛이 터진다
      home: [1, 1, () => { lay('suck', 0.5, 0.45); lay('chime', 0.2, 0.75, 0.1, 0.9); }], win: [1.4, 1, () => { lay('rise', 1); lay('deep', 0.8, 1.1); lay('gong', 0.35, 1.5, 0, 1.4); [0, 1, 3, 4].forEach((k, i) => lay('chime', 0.34 + i * 0.05, SCALE[k] * (i === 3 ? 2 : 1), i * 0.13, 1)); duck(0.3, 1.5); }],
    };
    Object.assign(COOK, { // 정예의 북소리와 힘을 모으는 숨소리
      drum: [0.5, 1, () => { lay('skin', 1.25, 0.96); lay('dum', 0.6, 0.72); lay('tok', 0.2, 0.7); }], growl: [0.5, 1, () => { lay('growl', 0.8, 1.15); }],
    });
    const GAP = { atk: 0.07, hit: 0.055, slay: 0.05, kill: 0.09, bolt: 0.08, coin: 0.045, crit: 0.08, hurt: 0.09, urn: 0.09, drop: 0.06, roll: 0.2, bite: 0.12, trap: 0.2, spike: 0.2, flame: 0.4, saw: 0.4, vortex: 0.4, block: 0.08, leap: 0.14, dash: 0.12, blow: 0.07, slit: 0.05, bump: 0.06, thud: 0.07, hiss: 0.12, keg: 0.06, crunch: 0.045, rattle: 0.12 }, THICK = new Set(['block', 'leap', 'dash', 'blow', 'bite', 'atk', 'hit', 'slay', 'bolt', 'coin', 'crit', 'bump', 'thud', 'crunch', 'rattle']), lastAt = {}; let crowd = 0, crowdAt = 0; // 떼로 죽을 때 뭉치지 않게 사이를 벌리고, 붐빌수록 작게 낸다
    function play(name, o = {}) {
      const c = COOK[name]; if (!c || !ctx || !opt.sfx() || document.hidden || (ctx.state !== 'running' && performance.now() - woke > 600)) return;
      try {
        const t = ctx.currentTime + (o.at || 0); if (t - (lastAt[name] === undefined ? -9 : lastAt[name]) < (GAP[name] || 0.03)) return; lastAt[name] = t; let g = o.gain === undefined ? 1 : o.gain;
        if (THICK.has(name)) { crowd = crowd * Math.exp(-Math.max(0, t - crowdAt) / 0.3) + 1; crowdAt = Math.max(crowdAt, t); g /= Math.sqrt(1 + Math.max(0, crowd - 3) * 0.22); }
        T = t; top = !!c[1]; R = (o.rate || 1) * rnd(0.97, 1.03); out = amp(g); out.connect(mix); const w = amp(c[0]); out.connect(w); w.connect(hall); c[2](o);
      } catch (e) { /* 소리 하나 때문에 게임이 멈추면 안 된다 */ }
    }

    /* 음악: 바라는 곡을 굽고, 다 구워지면 서로 엇갈려 넘긴다 */
    const disc = {}; let want = '', pace = 1, on = null;
    const fetchSong = (id) => disc[id] || (disc[id] = press(id).catch(() => null));
    async function tune() {
      if (!ctx || dead) return; const id = want; if (!opt.bgm() || !id) { if (on) { const g = on.g, s = on.s; glide(g.gain, 0, 0.35); s.stop(ctx.currentTime + 2); on = null; } return; }
      if (on && on.id === id) { on.s.playbackRate.setTargetAtTime(pace, ctx.currentTime, 0.4); return; }
      const b = await fetchSong(id); if (want !== id || !opt.bgm() || (on && on.id === id) || !b) return;
      const t = ctx.currentTime; if (on) { glide(on.g.gain, 0, 0.35); on.s.stop(t + 2); } const s = ctx.createBufferSource(), g = amp(0); s.buffer = b; s.loop = true; s.playbackRate.value = pace; s.connect(g); g.connect(song); s.start(t); glide(g.gain, 1, id === 'boss' ? 0.08 : 0.5); on = { id, s, g };
      if (id !== 'boss') for (const k in disc) if (k !== id && k !== 'boss' && k !== 'town') delete disc[k]; // 지난 지역의 곡은 놓아 준다
    }
    function music(id, rate = 1) { if (id === want && rate === pace) return; want = id; pace = rate; tune(); }
    function duck(v, secs) { if (!song || !opt.bgm()) return; const t = ctx.currentTime, p = song.gain; p.cancelScheduledValues(t); p.setTargetAtTime(MUS * v, t, 0.03); p.setTargetAtTime(MUS, t + secs, 0.5); } // 큰 소리가 날 때 음악이 잠깐 물러난다
    return {
      play, music, wake, soon: (id) => { if (ctx && opt.bgm() && SONG[id]) fetchSong(id); },
      sync() { if (!ctx) { wake(); return; } glide(mix.gain, opt.sfx() ? 1 : 0, 0.02); song.gain.cancelScheduledValues(ctx.currentTime); glide(song.gain, opt.bgm() ? MUS : 0, 0.1); if (opt.sfx() || opt.bgm()) hush(ctx.resume()); tune(); }, // 끄고 켠 것을 맞춘다
      lab: { press, songs: Object.keys(SONG), cooks: Object.keys(COOK), ready: () => [Object.keys(SETS).filter((k) => !bank[k]), Object.keys(BAKE).filter((k) => !bank[k])], ctx: () => ctx, main: () => main, now: () => (on ? [on.id, on.s.playbackRate.value] : null) }, // 크기와 높이를 재 볼 때만 쓴다
    };
  };
})();
