/* 피의 대주교 모르가: 미사를 올리는 보스. 촛불을 든 신도가 제단에 닿기 전에 모두 끊으면 미사가 깨지고 무릎을 꿇는다.
 * 닿은 신도는 잔에 담긴다: 조금 낫고, 다음 기술이 한 박자 길어진다.
 * 기술은 전부 예배당 바닥의 칸(가로 다섯, 세로 일곱)과 내가 지나온 길 위에서 나온다. 절반부터는 바닥에 남은 피가 한꺼번에 일어선다.
 */
'use strict';
// 촛불 든 신도. 졸개 그림을 그대로 쓰되 옷만 다르다(foes.js 의 drawFoe). 촛불은 여기서 따로 그린다
GARB[1].pil = { body: '#b9ab92', pad: '#cdbfa4', skin: '#4a3530', hood: '#ded2b8', belt: '#8a2432', w: '', eye: '#ffb04a' };
// 자리에 제 바닥(paint)이 있으면 그것을 깐다. 예배당 바닥의 칸이 곧 공격이 떨어지는 칸이라 눈금이 맞아야 한다
{ const slab = window.paintPlace; window.paintPlace = (g, W, L, pl, mk) => (pl.paint ? pl.paint(g) : slab(g, W, L, pl, mk)); }
RITES[1] = (K) => {
  const { rnd, TAU, clamp, at } = K, quake = (v) => { if (!K.calm) K.quake(v); };
  const X0 = 14, Y0 = 35, TW = 118.4, TH = 110.2, NX = 5, NY = 7, HX = 310, HY = 282, AY = 226, V = 165; // 바닥 칸의 왼쪽 위와 크기, 모르가가 선 자리, 제단의 앞선, 걷는 빠르기
  const BELL = [{ x: 146, y: 272, t0: -9 }, { x: 474, y: 272, t0: -9 }];
  const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), T1 = (d) => 0.7 + d / V, T2 = (d) => 0.4 + d / V; // 첫 박자와 뒤따르는 박자에 꼭 주는 시간
  const col = (x) => clamp(Math.floor((x - X0) / TW), 0, NX - 1), row = (y) => clamp(Math.floor((y - Y0) / TH), 0, NY - 1);
  let me = null, won = false, cur = '', M = null, cups = 0, pil = [], beads = [], drops = [], stains = [], cols = [], fxs = [], gore = null, gr = null, spill = -9, shut = -9, sipT = -9, cutT = -9, hat = null, fell = false, tolls = 0;
  const hand = { lx: -20, ly: -44, rx: 22, ry: -40, a: 1.1, b: 0 };

  /* ---------- 바닥 ---------- */
  const line = (g, c, w, ...p) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); };
  const oval = (g, x, y, a, b, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, 0, 0, TAU); g.fill(); };
  function paint(g) { // 붉은 경고가 또렷하게 보이도록 바닥은 차가운 보랏빛 돌이다
    gr = g; g.fillStyle = '#17141d'; g.fillRect(0, 0, 620, 820);
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const x = X0 + i * TW, y = Y0 + j * TH, v = rnd(-3, 3), a = (i + j) % 2 ? [50, 45, 62] : [37, 33, 47]; g.fillStyle = `rgb(${a.map((q) => q + v | 0)})`; g.fillRect(x + 2, y + 2, TW - 4, TH - 4); g.fillStyle = 'rgba(255,255,255,.035)'; g.fillRect(x + 2, y + 2, TW - 4, 3); g.strokeStyle = (i + j) % 2 ? 'rgba(190,160,96,.17)' : 'rgba(190,160,96,.1)'; g.lineWidth = 1.5; g.strokeRect(x + 11, y + 11, TW - 22, TH - 22); if (Math.random() < 0.3) { const x1 = x + rnd(14, 50), y1 = y + rnd(10, 30); line(g, 'rgba(12,9,16,.75)', 1.8, x1, y1, x1 + rnd(12, 30), y1 + rnd(14, 30), x1 + rnd(20, 50), y1 + rnd(40, 66)); } }
    // 가운데 통로의 융단
    g.fillStyle = '#2c1430'; g.fillRect(HX - 45, 340, 90, 466); g.fillStyle = '#3c1b40'; g.fillRect(HX - 39, 340, 78, 466); g.fillStyle = '#a5803a'; g.globalAlpha = 0.6; g.fillRect(HX - 34, 340, 2.5, 466); g.fillRect(HX + 31.5, 340, 2.5, 466); g.globalAlpha = 0.4; for (let y = 390; y < 800; y += 78) { g.save(); g.translate(HX, y); g.rotate(Math.PI / 4); g.strokeStyle = '#c9a24a'; g.lineWidth = 2.5; g.strokeRect(-12, -12, 24, 24); g.fillStyle = '#c9a24a'; g.fillRect(-4, -4, 8, 8); g.restore(); } g.globalAlpha = 1;
    // 칸마다 놓인 낮은 무릎판
    for (let j = 3; j < NY; j++) [[36, 232], [388, 584]].forEach(([a, b]) => { const y = Y0 + j * TH; g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(a, y + 2, b - a, 8); g.fillStyle = '#4b352b'; g.fillRect(a, y - 6, b - a, 9); g.fillStyle = '#6a4d3c'; g.fillRect(a, y - 6, b - a, 2.5); for (let x = a + 24; x < b - 10; x += 49) { g.fillStyle = '#4d4064'; g.fillRect(x - 13, y - 5, 26, 6); } });
    // 제단 둘레의 금빛 반원
    [[150, 5, 0.5], [140, 1.6, 0.5], [96, 2.5, 0.32]].forEach(([r, w, o]) => { g.globalAlpha = o; g.strokeStyle = '#b48a34'; g.lineWidth = w; g.beginPath(); g.ellipse(HX, AY - 20, r, r * 0.92, 0, 0.1, Math.PI - 0.1); g.stroke(); }); for (let i = 1; i < 8; i++) { const a = i * Math.PI / 8; line(g, '#b48a34', 2, HX + Math.cos(a) * 99, AY - 20 + Math.sin(a) * 91, HX + Math.cos(a) * 138, AY - 20 + Math.sin(a) * 127); } g.globalAlpha = 1;
    // 창으로 떨어지는 빛
    [[74, '#5a78c8'], [546, '#c87a4a']].forEach(([x, c]) => { const k = x < HX ? 1 : -1; for (let i = 0; i < 3; i++) { g.fillStyle = ['#7a4ab0', c, '#b04a6a'][i]; g.globalAlpha = 0.13; g.beginPath(); g.moveTo(x - 34 + i * 23, 30); g.lineTo(x - 13 + i * 23, 30); g.lineTo(x + 7 + i * 23 + k * 34, 168); g.lineTo(x - 14 + i * 23 + k * 34, 168); g.fill(); } g.globalAlpha = 1; });
    [420, 530, 640].forEach((y) => [14, 606].forEach((x) => { const k = x < HX ? 1 : -1; oval(g, x, y, 25, 37, '#8a6a34'); oval(g, x, y, 21, 33, '#0b070d'); const q = g.createRadialGradient(x, y, 4, x, y, 74); q.addColorStop(0, 'rgba(255,176,84,.3)'); q.addColorStop(1, 'rgba(255,150,60,0)'); g.fillStyle = q; g.fillRect(k > 0 ? x : x - 74, y - 74, 74, 148); })); // 신도가 들어오는 옆문
  }
  // 피가 제단에서부터 칸 사이의 홈을 타고 번진다. 바닥 그림에 바로 그려서 다시 그릴 일이 없다
  function flood() {
    const l = []; for (let i = 0; i <= NX; i++) for (let j = 0; j < NY * 2; j++) { const x = X0 + i * TW, y = Y0 + j * TH / 2; l.push([x, y, x, y + TH / 2]); } for (let j = 0; j <= NY; j++) for (let i = 0; i < NX * 2; i++) { const x = X0 + i * TW / 2, y = Y0 + j * TH; l.push([x, y, x + TW / 2, y]); }
    gore = { r: 0, l: l.map((q) => [Math.hypot((q[0] + q[2]) / 2 - HX, (q[1] + q[3]) / 2 - HY), q]).sort((a, b) => a[0] - b[0]) };
  }
  function seep(dt) {
    if (!gore || !gr) return; gore.r += 430 * dt; while (gore.l.length && gore.l[0][0] < gore.r) { const [, [a, b, x, y]] = gore.l.shift(), mx = (a + x) / 2 + rnd(-2, 2), my = (b + y) / 2 + rnd(-2, 2); line(gr, '#1c0409', 9, a, b, mx, my, x, y); line(gr, '#460914', 5, a, b, mx, my, x, y); line(gr, 'rgba(190,60,74,.3)', 1.2, a - 1, b - 1, mx - 1, my - 1, x - 1, y - 1); if (Math.random() < 0.3) oval(gr, mx + rnd(-9, 9), my + rnd(-9, 9), rnd(4, 11), rnd(3, 8), '#360710'); } if (!gore.l.length) gore = null;
  }

  /* ---------- 붉은 자리 ---------- */
  const tiles = (p) => { const l = []; for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) if ((i + j) % 2 === p) l.push([X0 + i * TW, Y0 + j * TH, TW, TH]); return l; };
  const rowsOf = (js) => js.filter((j, i) => j >= 0 && j < NY && js.indexOf(j) === i).map((j) => [X0, Y0 + j * TH, NX * TW, TH]);
  const AISLE = [[X0 + 2 * TW, Y0, TW, NY * TH]], SIDES = [[X0, Y0, 2 * TW, NY * TH], [X0 + 3 * TW, Y0, 2 * TW, NY * TH]];
  const lit = (l, x, y, m) => l.some((q) => x > q[0] - m && x < q[0] + q[2] + m && y > q[1] - m && y < q[1] + q[3] + m); // 네모들(l)에서 m만큼 밖까지의 안인가
  // 지금 선 자리에서 hit 밖으로 나가는 가장 짧은 길. 벽에 붙으면 나갈 쪽이 줄어 길이 멀어지므로, 그만큼 시간을 더 준다
  function way(hit) {
    const P = K.P, W = K.W; if (!hit(P.x, P.y)) return 0; let m = 1e9; for (let i = 0; i < 24; i++) { const a = i * TAU / 24, u = Math.cos(a), v = Math.sin(a); for (let d = 4; d < m; d += 4) { const x = P.x + u * d, y = P.y + v * d; if (x < 28 || x > 592 || y < 46 || y > 792 || W.pil.some((p) => far(p, { x, y }) < p.r + 11.5)) break; if (!hit(x, y)) { m = d; break; } } } return m < 1e9 ? m : 120; // 화로 밑에 끼어 곧게 나갈 길이 없으면 돌아 나갈 만큼
  }
  const wayOf = (l) => way((x, y) => lit(l, x, y, 3));
  // 네모 여럿을 한 자리로 친다. t초 뒤에 나타나 T초 동안 차오른다
  function slabs(e, l, t, T, k, fx) {
    const path = (u) => { const c = K.c; c.beginPath(); l.forEach(([x, y, w, h]) => c.rect(x + 1.5 + (w / 2 - 1.5) * (1 - u), y + 1.5 + (h / 2 - 1.5) * (1 - u), (w - 3) * u, (h - 3) * u)); };
    const z = { k: 'f', x: HX, y: HY, t: -t, T, dmg: e.atk * k, by: e, own: true, in: (x, y, m) => lit(l, x, y, m * 0.25), draw: (p) => { const c = K.c; path(1); c.fillStyle = 'rgba(255,52,36,.2)'; c.fill(); path(p); c.fillStyle = 'rgba(255,60,40,.3)'; c.fill(); path(1); c.strokeStyle = 'rgba(255,96,66,.85)'; c.lineWidth = 2.5; c.stroke(); }, fx: () => { fxs.push({ k: 'flash', l, t0: K.W.t, T: 0.18 }); quake(6); fx(); } };
    K.W.zones.push(z); return z;
  }
  function ring(rate) { const b = BELL[tolls++ % 2], W = K.W; b.t0 = W.t; for (let i = 0; i < 2; i++) W.bolts.push({ k: 'ring', x: b.x, y: b.y - 44, r: 90 + i * 70, t: -i * 0.07, T: 0.5, col: '#ffd98a' }); K.snd('bless', { gain: 0.8, rate: rate || 0.62 }); K.snd('vortex', { gain: 0.8, rate: 0.85 }); }
  // 묵주의 실: 두 알 사이를 벤다
  function thread(e, a, b, T, lead) {
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); if (d < 12) return;
    K.W.zones.push({ k: 'f', x: a.x, y: a.y, t: 0, T, dmg: e.atk * 1.25, by: e, own: true, in: (x, y, m) => { const u = clamp(((x - a.x) * dx + (y - a.y) * dy) / (d * d), 0, 1); return Math.hypot(x - a.x - dx * u, y - a.y - dy * u) < 13 + m * 0.35; }, draw: (p, z) => { const c = K.c, g = Math.min(1, z.t / 0.16), x = a.x + dx * g, y = a.y + dy * g; line(c, `rgba(255,60,40,${0.2 + 0.24 * p})`, 26, a.x, a.y, x, y); line(c, `rgba(255,${170 + 80 * p | 0},${140 + 90 * p | 0},${0.55 + 0.45 * p})`, 1.4 + 2 * p, a.x, a.y, x, y); for (let q = 16; q < d * g - 8; q += 16) oval(c, a.x + dx * q / d, a.y + dy * q / d, 3.2, 3.2, '#8a1a2a'); }, fx: () => { K.W.bolts.push({ k: 'cut', x: a.x, y: a.y, x2: b.x, y2: b.y, t: 0, T: 0.34, col: '#ff8a7a' }); K.burst((a.x + b.x) / 2, (a.y + b.y) / 2, '#ff6a5a', 5, 180); if (lead) { quake(8); K.snd('kill'); K.snd('slit'); } } });
  }
  const bead = (x, y) => { beads.push({ x, y, t0: K.W.t }); K.burst(x, y, '#c8324a', 6, 150); K.snd('trap'); };
  // 바닥에 남는 피. 밟아도 괜찮고, 나중에 한꺼번에 일어선다. 사이로 빠져나갈 틈이 남게 서로 떼어 놓는다
  const SR = 42;
  function stain(x, y) { x = clamp(x, 62, 558); y = clamp(y, 96, 770); if (stains.some((q) => far(q, { x, y }) < SR * 2 + 20)) return; if (stains.length > 7) stains.shift(); stains.push({ x, y, t0: K.W.t, v: rnd(0, 9) }); }
  const sip = () => { const n = Math.min(3, cups); cups -= n; if (n) sipT = K.W.t; return n; }; // 마신 만큼 다음 기술이 길어진다
  // 앞의 것이 떨어지기 조금 전에 다음 것을 내가 있는 자리에 맞춰 새로 잡는다
  const LEAD = 0.18, SOON = 0.04;
  function relay(e, n, f, lead = LEAD) { const go = (i) => { const z = f(i); if (i + 1 < n) K.later(e, z.T - lead, () => go(i + 1)); else K.later(e, z.T + 0.25, () => { if (e.act === 'cast') e.wind = 0.01; }); }; go(0); return n * 2.6; }

  /* ---------- 기술 ---------- */
  const pats = {
    mass: (e, q, hard) => { // 신도들이 옆문에서 촛불을 들고 걸어 나온다. 나는 이것을 끊고, 모르가는 그동안 다른 기술을 이어 간다
      if (live()) return pats.rosary(e, q, hard); cur = 'mass'; ring(0.5); const s = K.chance(50) ? 1 : -1, l = (hard ? [[1, 420, 8.5], [-1, 420, 9], [1, 530, 9.5], [-1, 530, 10], [1, 640, 10.5]] : [[1, 420, 9.5], [-1, 530, 10.5], [1, 640, 11.5]]), t0 = K.W.t + 0.55 * q;
      M = { n: l.length, left: l.length, drunk: 0, s: l.map(() => 0), end: 0, q: l.map(([k, y, T], no) => ({ t: t0 + no * (hard ? 0.9 : 1.3), k: k * s, y, T, no, hp: hard ? 2 : 2.4 })) };
      return 1.35 * q;
    },
    toll: (e, q, hard) => { // 종이 칠 때마다 바닥의 칸이 서로 바뀐다
      cur = 'toll'; const n = (hard ? 4 : 3) + sip(), T = Math.max(T1(63), 1.2 * q), g = Math.max(T2(63), 0.98 * q), p = (col(K.P.x) + row(K.P.y)) % 2; ring(0.8);
      return relay(e, n, (k) => { const l = tiles((p + k) % 2), d = wayOf(l); if (hard && k % 2) stain(K.P.x, K.P.y); return slabs(e, l, 0, k ? Math.max(g, T2(d + 4)) + SOON : Math.max(T, T1(d)), 1.1, () => ring(0.6 + k * 0.05)); }, SOON);
    },
    rows: (e, q, hard) => { // 내 줄이 먼저 일어서고, 앞뒤 줄이 차례로 일어섰다가 되돌아온다. 나갔다가 다시 들어온다
      cur = 'rows'; const n = 5 + sip(), T = Math.max(T1(59), 1.15 * q), g = Math.max(T2(59), 0.84 * q), r = row(K.P.y); K.snd('pray');
      return relay(e, n, (k) => { const o = [0, 1, 2, 1][k % 4], l = rowsOf(o ? [r - o, r + o] : [r]), d = wayOf(l); return slabs(e, l, 0, k ? Math.max(g, T2(d + 4)) + SOON : Math.max(T, T1(d)), 1.1, () => { fxs.push({ k: 'crowd', l, t0: K.W.t, T: 0.62, s: k }); K.snd('spike'); K.snd('hit'); }); }, SOON);
    },
    rosary: (e, q, hard) => { // 알이 내가 선 자리에 하나씩 떨어져 박히고, 알에서 알로 이은 길이 한꺼번에 베인다
      cur = 'rosary'; beads = []; const n = (hard ? 6 : 5) + sip(), g = 0.55 * q, T = Math.max(T1(36), 1 * q), S = (n - 1) * g + T + Math.max(T2(45), 0.9 * q);
      for (let i = 0; i < n; i++) K.later(e, i * g, () => { const x = K.P.x, y = K.P.y; drops.push({ x, y, t0: K.W.t, T }); K.hole(e, x, y, 30, 0, T, 1, { own: true, end: () => { const was = beads[beads.length - 1]; bead(x, y); const now = beads[beads.length - 1], left = S - i * g - T; if (was) thread(e, was, now, left, i === 1); if (i === n - 1) { thread(e, now, beads[0], left); K.later(e, left + 0.02, () => { if (hard) beads.forEach((b) => stain(b.x, b.y)); beads = []; }); } } }); });
      return S + 0.25;
    },
    vein: (e, q) => { // 그은 손을 내 쪽으로 뿌린다. 뿌린 자리에 피가 남는다
      cur = 'vein'; return relay(e, 3 + sip(), (i) => { const p = i ? K.ahead(0.3) : K.P, a = at(e, p.x, p.y), d = far(e, p), h = 0.44, r = clamp(d + 90, 300, 470), T = (i ? T2(d * Math.sin(h) + 9) + LEAD : T1(d * Math.sin(h) + 9)) + 0.06; e.a = a; cutT = K.W.t + T; K.snd('slit'); return K.wedge(e, e.x, e.y, a, h, r, 0, T, 1.15, { fx: () => { fxs.push({ k: 'spray', x: e.x, y: e.y - 40, a, h, r, t0: K.W.t, T: 0.34 }); quake(6); K.snd('kill'); K.splat(e.x + Math.cos(a) * d * 0.8, e.y + Math.sin(a) * d * 0.8, 14, 'rgba(106,14,28,.6)'); stain(e.x + Math.cos(a) * d, e.y + Math.sin(a) * d); stain(e.x + Math.cos(a + (i % 2 ? 0.3 : -0.3)) * (d + 105), e.y + Math.sin(a + (i % 2 ? 0.3 : -0.3)) * (d + 105)); } }); });
    },
    rise: (e, q) => { // 남은 피가 한꺼번에 일어서고, 가까운 기둥들이 나를 향해 쓰러진다
      cur = 'rise'; const P = K.P, T = Math.max(T1(SR + 6), 1.3 * q), U = Math.max(T2(62), 1 * q); stain(P.x, P.y); for (let i = 0, a = rnd(0, TAU); i < 9 && stains.length < 4; i++) stain(P.x + Math.cos(a + i * 2.3) * 125, P.y + Math.sin(a + i * 2.3) * 125);
      const l = stains.slice(); stains = []; K.snd('pray'); l.forEach((s, i) => K.hole(e, s.x, s.y, SR, 0, T, 1.2, { own: true, blood: s, end: () => { cols.push({ x: s.x, y: s.y, t0: K.W.t, T: 0.55, a: null }); K.burst(s.x, s.y, '#c8243a', 10, 230); if (!i) { quake(9); K.snd('blow'); K.snd('kill'); } } })); l.forEach((s) => drops.push({ x: s.x, y: s.y, t0: K.W.t, T, pool: true, v: s.v }));
      K.later(e, T + 0.03, () => {
        const near = cols.sort((a, b) => far(a, K.P) - far(b, K.P)).slice(0, 4).filter((o) => far(o, K.P) <= 430); near.forEach((o) => { const d = far(o, K.P); o.a = d < 8 ? rnd(0, TAU) : at(o, K.P.x, K.P.y); o.len = clamp(d + 80, 150, 340); });
        const U2 = Math.max(U, T2(way((x, y) => near.some((o) => { const u = Math.cos(o.a), v = Math.sin(o.a), l = (x - o.x) * u + (y - o.y) * v; return l > 0 && l < o.len && Math.abs((y - o.y) * u - (x - o.x) * v) < 22; })))); if (e.act === 'cast') e.wind = U2 + 0.32; // 구석에서는 길 여럿이 겹쳐 더 멀리 나가야 한다
        near.forEach((o, i) => { const a = o.a, len = o.len; o.T = U2; K.lane(e, a, 0, U2, 1.15, { x: o.x, y: o.y, len, wd: 17, end: () => { if (!i) { K.snd('crash'); quake(8); } K.splat(o.x + Math.cos(a) * len * 0.6, o.y + Math.sin(a) * len * 0.6, 8, 'rgba(106,14,28,.55)'); } }); }); });
      return T + U + 1.5;
    },
    aisle: (e, q) => { // 통로 밖이 전부 물들고, 다음에는 통로가 물든다 (41층부터)
      cur = 'aisle'; const o = Math.abs(K.P.x - HX) < TW / 2 ? 1 : 0; return relay(e, 3 + sip(), (i) => { const mid = (i + o) % 2, x = Math.abs(K.P.x - HX), d = Math.max(0, mid ? TW / 2 - x : x - TW / 2), D = d + (mid ? 10 : 24), T = i ? Math.max(T2(D), 1.15 * q - LEAD) + SOON : Math.max(T1(D), 1.15 * q); return slabs(e, mid ? AISLE : SIDES, 0, T, 1.25, () => { ring(0.55); fxs.push({ k: 'crowd', l: mid ? AISLE : SIDES, t0: K.W.t, T: 0.62, s: i }); }); }, SOON);
    },
    seven: (e) => { // 마지막 미사: 일곱 번 치는 종. 칠 때마다 내가 선 자리에 알이 하나씩 박힌다
      cur = 'seven'; beads = []; const g = [1.25, 1.1, 1.02, 0.95, 0.89, 0.83, 0.79], p = (col(K.P.x) + row(K.P.y)) % 2;
      return relay(e, g.length, (k) => { const l = tiles((p + k) % 2), d = wayOf(l), D = k ? Math.max(g[k], T2(d + 4)) + SOON : Math.max(g[k], T1(d)), x = K.P.x, y = K.P.y; drops.push({ x, y, t0: K.W.t, T: D }); K.later(e, D, () => bead(x, y)); return slabs(e, l, 0, D, 1.15, () => ring(0.5 + k * 0.07)); }, SOON);
    },
    chain: (e) => { // 박힌 알을 차례로 이어 한꺼번에 베고, 알이 터진다
      cur = 'chain'; const P = K.P; for (let i = 0, a = rnd(0, TAU); beads.length < 5; i++) bead(clamp(P.x + Math.cos(a + i * 2.5) * 80, 40, 580), clamp(P.y + Math.sin(a + i * 2.5) * 80, 60, 780));
      const l = beads.slice(), m = l.length, S = m * 0.15 + 0.95, U = 0.9; l.forEach((b, i) => K.later(e, i * 0.15, () => { thread(e, b, l[(i + 1) % m], S - i * 0.15, !i); K.snd('slit'); }));
      K.later(e, S + 0.03, () => { const U2 = Math.max(U, T2(way((x, y) => l.some((b) => far(b, { x, y }) < 42)))); if (e.act === 'cast') e.wind = U2 + 0.27; l.forEach((b, i) => K.hole(e, b.x, b.y, 36, 0, U2, 1.2, { own: true, end: () => { K.burst(b.x, b.y, '#ff5a6a', 8, 240); if (!i) { beads = []; K.snd('blow'); quake(9); } } })); }); return S + U + 1.5;
    },
  };

  /* ---------- 미사 ---------- */
  const live = () => !!M && !M.end; // 미사가 이어지는 중인가
  function enter(q) { // 옆문에서 한 명씩 들어온다
    const x = HX - q.k * 276, tx = HX - q.k * (q.no > 2 ? 22 : 46), o = K.foe('mob', '신도', ['pil'], K.W.f, x, q.y, 0); o.hp = o.max = o.max * q.hp; Object.assign(o, { aw: true, call: true, spd: 0, cd: 1e9, range: -99, pilg: true, no: q.no, row0: q.y, tx, ty: HY + 50, v: (Math.abs(x - tx) + q.y - HY - 50) / q.T, sip: 0, dir: q.k > 0 ? 0 : Math.PI, mv: true }); K.W.en.push(o); pil.push(o); K.burst(x, q.y - 10, '#ffce7a', 10, 120); K.snd('gate', { gain: 0.5 });
  }
  function drink(o) { // 신도를 잔에 담는다
    const W = K.W; o.gone = true; pil.splice(pil.indexOf(o), 1); cups = Math.min(5, cups + 1); sipT = W.t; if (M) { M.s[o.no] = 2; M.drunk++; M.left--; } fxs.push({ k: 'pour', x: o.x, y: o.y - 14, t0: W.t, T: 0.5 }); K.burst(o.x, o.y - 12, '#a81c30', 22, 200); K.splat(o.x, o.y, 12, 'rgba(106,14,28,.55)'); K.snd('altar', { gain: 0.8 });
    const v = Math.min(me.max * 0.02, Math.max(0, me.max * (me.rg ? 0.5 : 1) - me.hp)); if (v > 1) { me.hp += v; K.txt(me.x, me.y - 112, '+' + K.num(v), '#ff8a9a', 18); } if (me.rg) stain(o.x, o.y); over2();
  }
  function over2() { if (!M || M.left > 0 || M.end) return; M.end = K.W.t; if (M.drunk || !me || me.gone || me.hp <= 0 || me.end === 1) return; // 하나도 닿지 못했다
    shut = spill = K.W.t; clean(); K.daze(me, 3.3, '미사 중단'); K.slowly(0.35); K.W.say = null; K.W.sayT = K.W.t; BELL.forEach((b) => { b.t0 = K.W.t; }); K.burst(me.x, me.y - 60, '#c8243a', 26, 260); for (let i = 0; i < 3; i++) K.W.bolts.push({ k: 'ring', x: me.x, y: me.y - 20, r: 90 + i * 70, t: -i * 0.08, T: 0.6, col: i % 2 ? '#fff2c0' : '#ffd84a' }); K.snd('good'); }
  const clean = () => { beads = []; drops = []; cols = []; }; // 끊긴 기술의 그림을 치운다
  function dismiss(bleed) { pil.forEach((o) => { o.gone = true; K.burst(o.x, o.y - 10, '#a81c30', 14, 190); if (bleed) stain(o.x, o.y); }); pil = []; M = null; }

  /* ---------- 몸 ---------- */
  const tint = {}, pale = (v) => tint[v] || (tint[v] = '#' + [1, 3, 5].map((i) => Math.round(parseInt(v.slice(i, i + 2), 16) * 0.4 + 153).toString(16).padStart(2, '0')).join('')); // 큰 몸이 통째로 하얘지면 눈이 아파서, 맞는 동안 빛깔만 옅어진다
  // 팔의 자세: 왼손 잔, 오른손 칼, 칼의 각도, 묵주를 들었는지
  const POSE = { idle: [-21, -46, 23, -40, 1.15, 0], mass: [-9, -122, 24, -44, 1.2, 0], toll: [-36, -70, 36, -70, -1.1, 0], seven: [-38, -84, 38, -84, -1.3, 0], rows: [-22, -48, 26, -104, -1.57, 0], rosary: [-31, -66, 31, -66, 0, 1], chain: [-38, -76, 38, -76, 0, 1], vein: [8, -52, 21, -66, 2.7, 0], rise: [-27, -106, 27, -106, 0, 2], aisle: [-40, -62, 40, -62, 0.2, 0], down: [-24, -12, 24, -10, 0.3, 0] };
  function body(e) {
    const C = (v) => (e.flash > 0 ? pale(v) : v), c = K.c, W = K.W, t = W.t, down = e.daze > 0 && e.stun > 0, cast = e.act === 'cast' && e.wind > 0, two = !!e.rg, f = clamp(Math.cos(e.a) * 1.6, -1, 1), v = cast && cur === 'vein' && t > cutT - 0.1 ? [Math.cos(e.a) * 34, -50 + Math.sin(e.a) * 22, 24, -40, 1.1, 0] : POSE[down ? 'down' : cast && POSE[cur] ? cur : 'idle'], h = hand, k = 0.2; ['lx', 'ly', 'rx', 'ry', 'a'].forEach((n, i) => { h[n] += (v[i] - h[n]) * k; }); h.b = v[5];
    const lift = e.end === 1 ? 11 + Math.sin(t * 3) * 3 : down ? 0 : 3 + Math.sin(t * 1.9) * 1.6, sway = Math.sin(t * 1.5) * 2, oval2 = (x, y, a, b, q) => oval(c, x, y, a, b, q), box = K.box, poly = (q, ...p) => { c.fillStyle = q; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.fill(); };
    oval2(e.x, e.y + 8, 36 - lift * 0.5, 13 - lift * 0.2, 'rgba(0,0,0,.5)'); c.save(); c.translate(e.x, e.y - lift); if (down) { c.translate(0, 8); c.scale(1.08, 0.74); }
    // 머리 뒤의 빛: 잔에 담은 만큼 촛불이 켜진다
    if (!down) { const y = -88, r = 31 + (e.end === 1 ? 5 : 0); c.strokeStyle = C(two ? '#a8182c' : '#b48a34'); c.lineWidth = 3.5; c.beginPath(); c.arc(0, y, r, 0, TAU); c.stroke(); c.lineWidth = 1.5; c.beginPath(); c.arc(0, y, r - 6, 0, TAU); c.stroke(); for (let i = 0; i < 12; i++) { const a = i * TAU / 12 + (two ? t * 0.35 : 0), q = two ? (i % 2 ? 11 : 17) : 7; poly(C(two ? '#a8182c' : '#b48a34'), Math.cos(a - 0.1) * r, y + Math.sin(a - 0.1) * r, Math.cos(a) * (r + q), y + Math.sin(a) * (r + q), Math.cos(a + 0.1) * r, y + Math.sin(a + 0.1) * r); } for (let i = 0; i < cups; i++) { const a = -Math.PI / 2 + (i - (cups - 1) / 2) * 0.5, x = Math.cos(a) * (r + 9), q = y + Math.sin(a) * (r + 9), z = 1 + Math.sin(t * 13 + i * 2) * 0.16; oval2(x, q - 2, 8, 12 * z, 'rgba(255,60,70,.35)'); oval2(x, q - 2, 4, 8 * z, '#ff4a5a'); oval2(x, q, 2, 4, '#ffe0c8'); } }
    // 망토와 옷자락
    c.fillStyle = C(two ? '#1f0c22' : '#2c1434'); c.beginPath(); c.moveTo(-17, -68); c.quadraticCurveTo(-34, -36, -39 - sway, 5); c.quadraticCurveTo(-26, 12, -14, 6); c.lineTo(14, 6); c.quadraticCurveTo(28, 12, 39 - sway, 5); c.quadraticCurveTo(34, -36, 17, -68); c.fill();
    c.fillStyle = C('#5f1020'); c.beginPath(); c.moveTo(-15, -68); c.quadraticCurveTo(-13, -46, -12, -40); c.quadraticCurveTo(-20, -16, -29 + sway * 0.6, 4); c.quadraticCurveTo(-20, 11, -10, 6); c.quadraticCurveTo(0, 12, 10, 6); c.quadraticCurveTo(20, 11, 29 + sway * 0.6, 4); c.quadraticCurveTo(20, -16, 12, -40); c.quadraticCurveTo(13, -46, 15, -68); c.fill();
    c.fillStyle = C('#450a17'); c.beginPath(); c.moveTo(3, -40); c.quadraticCurveTo(20, -16, 29 + sway * 0.6, 4); c.quadraticCurveTo(20, 11, 10, 6); c.fill(); line(c, C('#c9a24a'), 2.2, -27 + sway * 0.6, 1, -19, 5, -10, 2.5, 0, 6.5, 10, 2.5, 19, 5, 27 + sway * 0.6, 1);
    poly(C('#d8c39a'), -7, -66, -2.2, -66, -4 + sway * 0.3, 0, -10 + sway * 0.3, -1); poly(C('#d8c39a'), 7, -66, 2.2, -66, 4 + sway * 0.3, 0, 10 + sway * 0.3, -1); [-50, -33, -16].forEach((y, i) => [-1, 1].forEach((q) => poly(C('#8a2432'), q * (5 + i * 0.7), y - 4, q * (7.4 + i * 0.7), y, q * (5 + i * 0.7), y + 4, q * (2.6 + i * 0.7), y))); box(-12.5, -43, 25, 4.5, 2, C('#c9a24a')); oval2(0, -41, 3.6, 3.6, C('#d8324a'));
    if (two) [[-6, -38, 20], [-3.6, -24, 15], [5, -30, 24], [7.6, -14, 11]].forEach(([x, y, l]) => { line(c, C('#a81c30'), 2.6, x, y, x + sway * 0.1, y + l); oval2(x + sway * 0.1, y + l, 2, 2.8, C('#a81c30')); }); // 제 피가 옷을 타고 흐른다
    // 어깨와 머리
    poly(C('#7d1c26'), -20, -63, -9, -72, 9, -72, 20, -63, 14, -56, -14, -56); line(c, C('#c9a24a'), 2, -19, -62, -13, -57, 13, -57, 19, -62);
    const hy = down ? -72 : -83, hx = down ? 4 : f * 2; c.fillStyle = C('#1a1018'); c.beginPath(); c.moveTo(hx - 12, hy - 3); c.quadraticCurveTo(hx - 17, hy + 13, hx - 13 + sway * 0.4, hy + (two ? 34 : 21)); c.lineTo(hx + 13 + sway * 0.4, hy + (two ? 34 : 21)); c.quadraticCurveTo(hx + 17, hy + 13, hx + 12, hy - 3); c.fill(); // 머리카락
    box(-4, -74, 8, 8, 2, C('#a88484')); oval2(hx, hy, 10.5, 12, C('#c6a09c')); oval2(hx, hy + 5, 7, 6, C('#cfaaa4'));
    c.fillStyle = C('#1a1018'); c.beginPath(); c.moveTo(hx - 11.5, hy - 1); c.quadraticCurveTo(hx - 10, hy - 14, hx, hy - 13.5); c.quadraticCurveTo(hx + 10, hy - 14, hx + 11.5, hy - 1); c.quadraticCurveTo(hx + 7, hy - 8, hx, hy - 8.5); c.quadraticCurveTo(hx - 7, hy - 8, hx - 11.5, hy - 1); c.fill();
    const ex = hx + f * 1.6; if (down) { line(c, '#3a1a20', 1.8, ex - 6, hy, ex - 2.4, hy + 1); line(c, '#3a1a20', 1.8, ex + 6, hy, ex + 2.4, hy + 1); } else { [-1, 1].forEach((q) => { oval2(ex + q * 4.2, hy - 0.4, 3, 2.2, '#2a0f18'); oval2(ex + q * 4.2, hy - 0.4, 1.9, 1.7, two ? '#ff4a3a' : '#ffd84a'); }); } line(c, '#7a1626', 2, ex - 2.8, hy + 7, ex, hy + (cast ? 8.6 : 7.8), ex + 2.8, hy + 7); if (two) line(c, '#a8182c', 1.6, ex + 1.5, hy + 8, ex + 2, hy + 13);
    [-1, 1].forEach((q) => { c.fillStyle = C('#e8d8b8'); c.beginPath(); c.moveTo(hx + q * 7, hy - 9); c.quadraticCurveTo(hx + q * 22, hy - 12, hx + q * 21, hy - 32); c.quadraticCurveTo(hx + q * 15, hy - 20, hx + q * 10, hy - 4); c.fill(); });
    if (!two) { poly(C('#7d1c26'), hx - 10.5, hy - 9, hx - 13, hy - 25, hx, hy - 42, hx + 13, hy - 25, hx + 10.5, hy - 9); poly(C('#5f1020'), hx + 1.5, hy - 9, hx + 1.5, hy - 39, hx + 13, hy - 25, hx + 10.5, hy - 9); box(hx - 11, hy - 13, 22, 5, 1.5, C('#c9a24a')); line(c, C('#c9a24a'), 2, hx - 12, hy - 25, hx, hy - 41, hx + 12, hy - 25); box(hx - 1.5, hy - 36, 3, 23, 1, C('#e6c678')); } else if (e.end !== 2 || !down) line(c, C('#c9a24a'), 2.4, hx - 9, hy - 9, hx, hy - 12, hx + 9, hy - 9);
    // 팔, 잔, 칼
    const arm = (s, x, y) => { const mx = (s * 15 + x) / 2 + s * 5, my = (-63 + y) / 2 + 3; c.lineCap = 'round'; c.strokeStyle = C('#7d1c26'); c.lineWidth = 9; c.beginPath(); c.moveTo(s * 15, -63); c.quadraticCurveTo(mx, my, x, y); c.stroke(); c.strokeStyle = C('#c9a24a'); c.lineWidth = 9.6; c.lineCap = 'butt'; const a = Math.atan2(y - my, x - mx); c.beginPath(); c.moveTo(x - Math.cos(a) * 6, y - Math.sin(a) * 6); c.lineTo(x - Math.cos(a) * 3.4, y - Math.sin(a) * 3.4); c.stroke(); oval2(x, y, 4, 4, C('#d8b4ae')); };
    if (!h.b) { c.save(); c.translate(h.rx, h.ry); c.rotate(h.a); c.scale(1.9, 1.9); K.blade('sword', C('#c78bff')); c.restore(); } arm(1, h.rx, h.ry); arm(-1, h.lx, h.ly);
    if (h.b === 1) for (let i = 0; i < 13; i++) { const u = i / 12, x = h.lx + (h.rx - h.lx) * u, y = h.ly + Math.sin(u * Math.PI) * (36 + Math.sin(t * 4) * 3) + 3, big = i % 3 === 0; oval2(x, y, big ? 4.6 : 3, big ? 4.6 : 3, C('#8a1a2a')); oval2(x - 1, y - 1, 1.3, 1.3, '#ff9aa0'); if (i === 6) { box(x - 1.6, y + 4, 3.2, 15, 1, C('#e6c678')); box(x - 5.5, y + 8, 11, 3.2, 1, C('#e6c678')); } } else if (h.b === 2 || cur === 'vein' && cast) [[h.lx, h.ly], ...(h.b === 2 ? [[h.rx, h.ry]] : [])].forEach(([x, y]) => { for (let i = 0; i < 3; i++) { const u = (t * 1.7 + i / 3) % 1; oval2(x + (i - 1) * 2.4, y + 5 + u * 34, 2, 3.6, `rgba(214,36,58,${1 - u})`); } }); else if (!down) { const x = h.lx, y = h.ly - 4, g = cups || cur === 'mass' && cast; if (g) oval2(x, y - 9, 15, 15, `rgba(255,60,80,${0.25 + Math.sin(t * 8) * 0.08})`); poly(C('#e6c678'), x - 7.5, y - 13, x + 7.5, y - 13, x + 4, y - 3, x - 4, y - 3); box(x - 1.4, y - 4, 2.8, 6, 1, C('#c9a24a')); box(x - 4.6, y + 1, 9.2, 2.4, 1, C('#e6c678')); oval2(x, y - 13, 7.5, 2.6, '#a81c30'); } else if (t - spill < 3.6) { oval2(-38, 1, 17, 5, '#6a0f1c'); c.save(); c.translate(-27, -2); c.rotate(-1.7); poly(C('#e6c678'), -6, -10, 6, -10, 3, 0, -3, 0); box(-1.2, 0, 2.4, 5, 1, C('#c9a24a')); c.restore(); }
    if (two && !h.b && !down) { const u = (t * 1.4) % 1; oval2(h.lx + 3, h.ly + 4 + u * 30, 1.8, 3.2, `rgba(214,36,58,${1 - u})`); }
    c.restore(); return true;
  }

  /* ---------- 방 안의 물건 ---------- */
  function bellAt(b) {
    const c = K.c, t = K.W.t, x = b.x, y = b.y, u = t - b.t0, a = u < 3 ? Math.sin(u * 8) * 0.55 * Math.exp(-u * 1.3) : 0, hot = u < 0.5 ? 1 - u * 2 : 0, box = K.box;
    box(x - 31, y - 88, 7, 94, 2, '#2c2026'); box(x + 24, y - 88, 7, 94, 2, '#231920'); box(x - 36, y - 94, 72, 9, 3, '#3f2f36'); box(x - 36, y + 1, 18, 6, 2, '#3f2f36'); box(x + 18, y + 1, 18, 6, 2, '#3f2f36');
    c.save(); if (fell) { c.translate(x + 2, y - 14); c.rotate(1.25); } else { c.translate(x, y - 84); c.rotate(a); c.translate(0, 8); } const top = fell ? -22 : 0;
    if (hot) oval(c, 0, top + 24, 40, 40, `rgba(255,214,130,${hot * 0.4})`); c.fillStyle = '#8c6426'; c.beginPath(); c.moveTo(-7, top); c.quadraticCurveTo(-15, top + 4, -15, top + 24); c.quadraticCurveTo(-16, top + 36, -23, top + 43); c.lineTo(23, top + 43); c.quadraticCurveTo(16, top + 36, 15, top + 24); c.quadraticCurveTo(15, top + 4, 7, top); c.fill(); c.fillStyle = hot ? '#ffe2a0' : '#c99a45'; c.beginPath(); c.moveTo(-5, top + 2); c.quadraticCurveTo(-12, top + 6, -12, top + 24); c.quadraticCurveTo(-13, top + 34, -18, top + 40); c.lineTo(-4, top + 40); c.quadraticCurveTo(-7, top + 20, -2, top + 2); c.fill(); K.box(-20, top + 33, 40, 3, 1, '#6a4a1a'); oval(c, 0, top + 43, 23, 5, '#4a3214'); oval(c, fell ? 0 : -Math.sin(a) * 14, top + 46, 5, 5, '#d8b46a'); if (fell) line(c, '#1a1210', 2, 6, top + 42, 2, top + 28, 9, top + 18, 5, top + 9); c.restore();
  }
  function altarAt() {
    const c = K.c, t = K.W.t, x = HX, y = AY, box = K.box, out = won || t - shut < 3.3, two = me && me.rg || won;
    oval(c, x, y + 4, 92, 20, 'rgba(0,0,0,.45)'); [-1, 1].forEach((k) => { box(x + k * 58 - 9, y - 96, 18, 72, 3, '#3a2f40'); box(x + k * 58 - 12, y - 102, 24, 9, 3, '#54465c'); }); // 제단 뒤의 세 폭 병풍
    [[-30, 20, 84, '#4a1a30'], [30, 20, 84, '#4a1a30'], [0, 24, 108, '#5f1a2c']].forEach(([dx, w, h, q]) => { c.fillStyle = '#a5803a'; c.beginPath(); c.moveTo(x + dx - w, y - 30); c.lineTo(x + dx - w, y - h + 14); c.quadraticCurveTo(x + dx - w, y - h - 4, x + dx, y - h - 14); c.quadraticCurveTo(x + dx + w, y - h - 4, x + dx + w, y - h + 14); c.lineTo(x + dx + w, y - 30); c.fill(); c.fillStyle = q; c.beginPath(); c.moveTo(x + dx - w + 4, y - 30); c.lineTo(x + dx - w + 4, y - h + 16); c.quadraticCurveTo(x + dx - w + 4, y - h, x + dx, y - h - 8); c.quadraticCurveTo(x + dx + w - 4, y - h, x + dx + w - 4, y - h + 16); c.lineTo(x + dx + w - 4, y - 30); c.fill(); });
    box(x - 80, y - 34, 160, 40, 4, '#2f2836'); box(x - 86, y - 42, 172, 12, 4, '#6a5c72'); c.fillStyle = '#d8c9a8'; c.fillRect(x - 52, y - 41, 104, 9); c.fillStyle = two ? '#7a1020' : '#c9b893'; c.beginPath(); c.moveTo(x - 52, y - 33); c.lineTo(x + 52, y - 33); c.lineTo(x + 52, y - 12); for (let i = 0; i < 8; i++) c.lineTo(x + 52 - (i + 0.5) * 13, y - (i % 2 ? 12 : 5)); c.lineTo(x - 52, y - 12); c.fill(); c.fillStyle = '#a5803a'; c.fillRect(x - 52, y - 33, 104, 2.5);
    for (let i = 0; i < 6; i++) { const X = x + [-76, -64, -38, 38, 64, 76][i], h = [22, 14, 18, 18, 14, 22][i]; box(X - 2.6, y - 42 - h, 5.2, h, 1.5, '#e8dcc0'); if (out) { const u = (t * 0.6 + i * 0.3) % 1; if (!won) oval(c, X + Math.sin(u * 6) * 3, y - 46 - h - u * 18, 3, 4, `rgba(190,180,190,${0.3 * (1 - u)})`); } else { const z = 1 + Math.sin(t * 11 + i * 2.1) * 0.2; oval(c, X, y - 47 - h, 3, 6.5 * z, two ? '#ff4a3a' : '#ffb04a'); oval(c, X, y - 45 - h, 1.5, 3.4, '#fff2c0'); } }
  }
  function column(o) { // 일어선 피의 기둥. 쓰러질 때는 끝이 나를 향해 기운다
    const c = K.c, u = K.W.t - o.t0, up = Math.min(1, u / 0.12), k = o.a == null ? 0 : clamp(u / o.T, 0, 1), s = Math.pow(k, 5), sink = o.a == null ? clamp((u - 0.3) / 0.25, 0, 1) : 0, H = 104 * up * (1 - sink), q = Math.sin(s * Math.PI / 2), tx = o.x + (o.a == null ? 0 : Math.cos(o.a) * o.len * q), ty = o.y - H * Math.cos(s * Math.PI / 2) + (o.a == null ? 0 : Math.sin(o.a) * o.len * q), a = Math.atan2(ty - o.y, tx - o.x), nx = -Math.sin(a), ny = Math.cos(a), sh = k > 0.35 && s < 0.5 ? Math.sin(K.W.t * 50) * 1.6 : 0;
    oval(c, o.x, o.y, 34, 17, '#3d0710'); oval(c, o.x, o.y - 1, 27, 12, '#8e1524'); [[25, 15, '#5c0c18'], [19, 10, '#a81c30'], [7, 4, '#e8556a']].forEach(([w, v, q], i) => { const g = i === 2 ? 6 : 0; c.fillStyle = q; c.beginPath(); c.moveTo(o.x + nx * (w - g) + sh, o.y + ny * (w - g) * 0.6); c.lineTo(tx + nx * (v - g) + sh, ty + ny * (v - g)); c.quadraticCurveTo(tx + Math.cos(a) * 16 + sh, ty + Math.sin(a) * 16, tx - nx * (v + g) + sh, ty - ny * (v + g)); c.lineTo(o.x - nx * (w + g) + sh, o.y - ny * (w + g) * 0.6); c.fill(); });
  }
  const camX = () => clamp(K.P.x - K.VW / 2, -30, K.W.w - K.VW + 30);
  const flame = (c, x, y, z, red) => { const k = 1 + Math.sin(K.W.t * 12 + x) * 0.17; oval(c, x, y - 3 * z, 3.2 * z, 6.6 * z * k, red ? '#ff4a3a' : '#ff9a3a'); oval(c, x, y - 1.6 * z, 1.7 * z, 3.6 * z, '#fff2c0'); };

  return {
    sets: [['mass', 'toll', 'rosary', 'rows'], ['vein', 'rise', 'mass', 'toll', 'rosary', 'rise'], ['aisle']], every: [1.7, 1.25], last: ['seven', 'chain'], pats,
    says: { in: '어서 오세요. 마침 잔이 비었습니다.', mass: '형제들이여, 식사 시간입니다.', toll: '고운 소리지요? 종지기를 녹여 넣었답니다.', rows: '줄을 서세요. 차례가 옵니다.', rosary: '기도하세요. 짧게.', vein: '받으세요. 귀한 피랍니다.', rise: '자, 모두 일어나세요.', aisle: '신부 입장입니다. 눈물이 나네요.', rage: '내 피를… 흘리게 했군요.', last: '왕이시여, 남은 피를 다 드립니다.', out: '왕께서… 들으셨습니다.' },
    room(b) {
      const W = K.W; me = b; won = !b; fell = won; W.pl = Object.assign({}, W.pl, { paint }); W.look = { g: '#25212f', s: '#322d3e', d: '#17141d', w: '#3a2f40', p: '#6a5c72' };
      W.pil = [[262, AY - 14, 26], [310, AY - 14, 26], [358, AY - 14, 26]].map(([x, y, r]) => ({ x, y, r, s: 'none', v: 0 })).concat(BELL.map((q) => ({ x: q.x, y: q.y, r: 26, s: 'none', v: 0 })), [[92, 716], [528, 716]].map(([x, y]) => ({ x, y, r: 22, s: 'brazier', v: Math.random() })));
      if (b) { b.x = HX; b.y = HY; b.a = Math.PI / 2; b.hp = b.max = b.max * 2.2; } // 제자리에 서서 늘 맞아 주는 보스라 체력이 길어야 미사가 두 번은 돈다
    },
    walk: (e, dt) => { const d = far(e, { x: HX, y: HY }); if (d > 2) { e.x += (HX - e.x) / d * 60 * dt; e.y += (HY - e.y) / d * 60 * dt; } return true; }, // 제단 앞을 떠나지 않는다
    tick(e, dt) {
      me = e; const t = K.W.t; seep(dt); if (e.act !== 'cast' || cur !== 'vein') e.a = at(e, K.P.x, K.P.y); e.ph += dt * 2; if (e.stun > 0 && (beads.length || drops.length || cols.length)) clean(); if (M && M.end && t - M.end > 1.3) M = null; while (live() && M.q.length && t >= M.q[0].t) enter(M.q.shift());
      pil.slice().forEach((o) => {
        if (o.gone) { pil.splice(pil.indexOf(o), 1); return; } o.mv = false; if (o.stun > 0) return; const dx = o.tx - o.x, turnd = Math.abs(dx) > 3 && !o.up, dy = o.ty - o.y;
        if (turnd) { o.x += Math.sign(dx) * o.v * dt; o.y += clamp(o.row0 - o.y, -20 * dt, 20 * dt); o.dir = dx > 0 ? 0 : Math.PI; } else if (dy < -2) { o.up = true; o.y -= o.v * dt; o.x += clamp(dx, -25 * dt, 25 * dt); o.dir = o.tx < HX ? 0 : Math.PI; } else { o.sip += dt; if (o.sip > 0.9) drink(o); return; } // 옆문에서 통로까지, 통로를 따라 제단까지
        o.mv = true; o.ph += dt * o.v / 7;
      });
      if (e.end === 2 && !fell) { fell = true; BELL.forEach((b) => { K.burst(b.x, b.y - 8, '#c99a45', 16, 240); b.t0 = -9; }); quake(10); K.snd('crack'); }
      if (e.end === 1 && K.W.parts.length < 150 && Math.random() < 0.5) K.W.parts.push({ x: e.x + rnd(-40, 40), y: e.y + rnd(-10, 8), vx: 0, vy: -rnd(60, 150), t: 0, T: 0.6, col: '#d8324a', z: 3 });
    },
    hit: (e) => { if (e.daze > 0 || e.end === 1) return; const k = e.rg && !e.end && (e.rs || 0) < 2 ? clamp((e.hp / e.max - 0.24) / 0.14, 0.1, 1) : 1; return k * (live() ? 0.45 : 1); }, // 미사가 이어지는 동안은 기도가 감싼다. 격노하면 바닥의 피가 한 번 일어서기 전에는 마지막까지 밀리지 않는다
    rage(e) { // 손을 긋는다. 모자가 날아가고 피가 바닥의 홈을 채운다
      dismiss(true); clean(); cur = 'vein'; cutT = -9; hat = { x: e.x, y: e.y, t0: K.W.t, k: K.P.x < HX ? 1 : -1 }; flood(); BELL.forEach((b) => { b.t0 = K.W.t; }); K.freeze(0.3); K.slowly(0.7); K.snd('hell'); e.cd = 1.3;
      for (let i = 0; i < 3; i++) { const a = at(e, K.P.x, K.P.y) + (i - 1) * 0.9; stain(e.x + Math.cos(a) * 130, e.y + Math.sin(a) * 130); } K.burst(e.x, e.y - 60, '#d8243a', 50, 380); K.splat(e.x, e.y, 40, 'rgba(106,14,28,.6)'); for (let i = 0; i < 4; i++) K.W.bolts.push({ k: 'ring', x: e.x, y: e.y, r: 160 + i * 110, t: -i * 0.12, T: 0.9, col: i % 2 ? '#ff8a8a' : '#d8243a' });
    },
    end() { dismiss(false); clean(); stains = []; cups = 0; tolls = 0; BELL.forEach((b) => { b.t0 = K.W.t; }); },
    dead(o) {
      if (o.pilg) { const i = pil.indexOf(o); if (i < 0) return; pil.splice(i, 1); if (M) { M.s[o.no] = 1; M.left--; } K.burst(o.x, o.y - 18, '#ffce7a', 10, 160); if (me && me.rg) stain(o.x, o.y); over2(); return; }
      if (o.k === 'boss') { won = fell = true; clean(); stains = []; pil = []; M = null; cups = 0; gore = null; }
    },
    auto() { // 손을 떼고 있으면 촛불부터 끄러 간다
      if (!pil.length) return; const w = K.R.eq.w, r = { sword: 45, dagger: 37, axe: 48, mace: 46, spear: 75, scythe: 55, bow: 155, staff: 140 }[(w && w.t) || 'sword'] || 45; return K.go(pil.reduce((a, o) => (far(o, K.P) < far(a, K.P) ? o : a)), r);
    },
    floor() {
      const c = K.c, t = K.W.t; fxs = fxs.filter((q) => t - q.t0 < q.T); cols = cols.filter((q) => t - q.t0 < q.T + 0.05);
      const pool = (s, k) => { const r = SR * (0.35 + 0.65 * k); oval(c, s.x, s.y, r, r * 0.94, '#1f0409'); oval(c, s.x, s.y, r * 0.88, r * 0.82, '#3c0812'); for (let i = 0; i < 4; i++) { const a = s.v + i * 1.7; oval(c, s.x + Math.cos(a) * r * 0.94, s.y + Math.sin(a) * r * 0.86, r * 0.2, r * 0.17, '#3c0812'); } oval(c, s.x - r * 0.28, s.y - r * 0.34, r * 0.34, r * 0.13, 'rgba(232,120,136,.26)'); const u = (t * 0.7 + s.v) % 1; oval(c, s.x + Math.cos(s.v * 3) * r * 0.4, s.y + Math.sin(s.v * 3) * r * 0.35, 6 * u, 5 * u, `rgba(170,40,58,${0.6 * (1 - u)})`); };
      stains.forEach((s) => pool(s, Math.min(1, (t - s.t0) * 4))); drops = drops.filter((q) => t - q.t0 < q.T); drops.forEach((q) => { if (q.pool) pool(q, 1); });
      fxs.forEach((q) => { if (q.k !== 'flash') return; const p = (t - q.t0) / q.T; c.fillStyle = `rgba(255,226,176,${0.6 * (1 - p)})`; c.beginPath(); q.l.forEach(([x, y, w, h]) => c.rect(x + 2, y + 2, w - 4, h - 4)); c.fill(); });
      if (hat) { const u = t - hat.t0, p = Math.min(1, u / 0.9), x = hat.x + hat.k * 74 * p, y = hat.y + 26 * p - Math.sin(p * Math.PI) * 90 - 84 * (1 - p); c.save(); c.translate(x, y); c.rotate(hat.k * (p * 7.4)); c.fillStyle = '#7d1c26'; c.beginPath(); c.moveTo(-10, 12); c.lineTo(-13, -4); c.lineTo(0, -20); c.lineTo(13, -4); c.lineTo(10, 12); c.fill(); K.box(-11, 8, 22, 5, 1.5, '#c9a24a'); line(c, '#c9a24a', 2, -12, -4, 0, -19, 12, -4); c.restore(); }
      beads.forEach((b) => { oval(c, b.x, b.y + 4, 11, 5, 'rgba(0,0,0,.5)'); oval(c, b.x, b.y, 9.5, 9.5, '#5c0c18'); oval(c, b.x, b.y - 1, 7.5, 7.5, '#a81c30'); oval(c, b.x - 2.5, b.y - 3.5, 2.6, 2.2, '#ffb0b4'); });
    },
    props() {
      pil.forEach((o) => { o.a = o.dir; }); // 졸개 그림은 나를 보게 되어 있어서, 그리기 바로 전에 걷는 쪽으로 돌려놓는다
      const l = [{ x: HX, y: AY, draw: altarAt }, ...BELL.map((b) => ({ x: b.x, y: b.y + 2, draw: () => bellAt(b) })), ...cols.map((o) => ({ x: o.x, y: o.y, draw: () => column(o) }))];
      pil.forEach((o) => l.push({ x: o.x, y: o.y + 0.1, draw: () => { const c = K.c, f = Math.cos(o.dir) >= 0 ? 1 : -1, x = o.x + f * 9, y = o.y - 9 - (o.mv ? Math.abs(Math.sin(o.ph)) * 2 : 0) - (o.sip ? 12 : 0); K.box(x - 2.4, y - 11, 4.8, 13, 1.5, '#f2e8d0'); oval(c, x, y + 1, 4.4, 2.6, '#c9a24a'); flame(c, x, y - 13, 1.15); } })); return l;
    },
    over() {
      const c = K.c, t = K.W.t; drops.forEach((q) => { if (q.pool) return; const p = (t - q.t0) / q.T, y = q.y - (1 - p * p) * 210; oval(c, q.x, y, 9, 9, '#5c0c18'); oval(c, q.x, y - 1, 7, 7, '#c8243a'); oval(c, q.x - 2, y - 3, 2.4, 2, '#ffc0c4'); });
      fxs.forEach((q) => {
        const p = (t - q.t0) / q.T; if (q.k === 'crowd') { // 그 줄의 신도들이 벌떡 일어선다
          const k = Math.sin(Math.min(1, p * 1.5) * Math.PI / 2), a = 1 - p * p, x0 = camX() - 20; q.l.forEach(([x, y, w, h]) => { for (let Y = y + (h > 200 ? 60 : h - 16); Y < y + h; Y += 82) for (let X = x + 24 + (q.s % 2) * 18, i = 0; X < x + w - 8; X += 37, i++) { if (X < x0 || X > x0 + K.VW + 40) continue; const H = (44 + (i * 7 + q.s * 5) % 13) * k; c.fillStyle = `rgba(214,44,54,${0.62 * a})`; c.beginPath(); c.moveTo(X - 13, Y + 6); c.quadraticCurveTo(X - 11, Y - H * 0.7, X, Y - H); c.quadraticCurveTo(X + 11, Y - H * 0.7, X + 13, Y + 6); c.fill(); c.fillStyle = `rgba(30,4,10,${0.8 * a})`; c.beginPath(); c.ellipse(X, Y - H * 0.7, 5, 7 * k, 0, 0, TAU); c.fill(); c.fillStyle = `rgba(255,222,150,${a})`; c.fillRect(X - 3.4, Y - H * 0.72, 2, 2); c.fillRect(X + 1.4, Y - H * 0.72, 2, 2); } });
        } else if (q.k === 'spray') { for (let i = 0; i < 13; i++) { const a = q.a + (i / 6 - 1) * q.h * 0.94, l = q.r * (0.62 + (i * 37 % 10) / 26), g = Math.min(1, p * 2.6), s = Math.max(0, p * 1.5 - 0.5); line(c, `rgba(${i % 3 ? '200,28,48' : '255,110,120'},${1 - p})`, (i % 3 ? 7 : 3) * (1 - p * 0.6), q.x + Math.cos(a) * l * s, q.y + Math.sin(a) * l * s + 40 * s, q.x + Math.cos(a) * l * g, q.y + Math.sin(a) * l * g + 40 * g); } } else if (q.k === 'pour' && me) { const g = Math.min(1, p * 2), s = Math.max(0, p * 2 - 1), X = me.x + hand.lx, Y = me.y + hand.ly - 16; c.strokeStyle = '#d8243a'; c.lineWidth = 6 * (1 - p * 0.5); c.lineCap = 'round'; c.beginPath(); for (let i = 0; i <= 10; i++) { const u = s + (g - s) * i / 10; c.lineTo(q.x + (X - q.x) * u, q.y + (Y - q.y) * u - Math.sin(u * Math.PI) * 46); } c.stroke(); }
      });
    },
    glow() {
      const c = K.c, t = K.W.t; if (won) return;
      if (me && live() && !(me.daze > 0)) { const hx = me.x + hand.lx, hy = me.y + hand.ly - 18, hit = me.flash > 0; // 신도의 촛불에서 잔으로 이어지는 기도
        pil.forEach((o, j) => { const x = o.x + (Math.cos(o.dir) >= 0 ? 9 : -9), y = o.y - 24; oval(c, x, y, 30 + Math.sin(t * 9 + j) * 2, 30, 'rgba(255,170,80,.13)'); oval(c, x, y, 15, 15, 'rgba(255,190,100,.2)'); line(c, 'rgba(255,206,122,.34)', 1.6, x, y, hx, hy); for (let i = 0; i < 4; i++) { const u = (t * 0.45 + i / 4 + j * 0.13) % 1; oval(c, x + (hx - x) * u, y + (hy - y) * u, 2.2, 2.2, 'rgba(255,232,170,.9)'); } });
        c.strokeStyle = hit ? '#fff2c0' : `rgba(255,206,122,${0.5 + Math.sin(t * 5) * 0.14})`; c.lineWidth = hit ? 4 : 2; c.beginPath(); c.ellipse(me.x, me.y - 46, 47, 68, 0, 0, TAU); c.stroke(); c.fillStyle = `rgba(255,206,122,${hit ? 0.2 : 0.07})`; c.fill(); }
      if (t - sipT < 0.8 && me) { const p = (t - sipT) / 0.8; c.strokeStyle = `rgba(255,80,96,${1 - p})`; c.lineWidth = 5 * (1 - p) + 1; c.beginPath(); c.arc(me.x, me.y - 60, 30 + 70 * p, 0, TAU); c.stroke(); }
      if (!(t - shut < 3.3)) [-76, 76].forEach((x) => oval(c, HX + x, AY - 58, 24, 24, me && me.rg ? 'rgba(255,60,50,.14)' : 'rgba(255,176,84,.14)'));
    },
    hud(w, y) {
      const c = K.c, t = K.W.t, n = M ? M.n : cups; if (!n || K.W.cine) return; for (let i = 0; i < n; i++) { const x = w / 2 + (i - (n - 1) / 2) * 24, s = M ? M.s[i] : 2, Y = y + 42; // 촛불: 남은 신도, 꺼진 초: 끊은 신도, 붉은 잔: 마신 신도
        if (s === 2) { oval(c, x, Y - 5, 11, 11, 'rgba(0,0,0,.55)'); c.fillStyle = '#e6c678'; c.beginPath(); c.moveTo(x - 6, Y - 11); c.lineTo(x + 6, Y - 11); c.lineTo(x + 2, Y - 3); c.lineTo(x - 2, Y - 3); c.fill(); c.fillRect(x - 1, Y - 4, 2, 5); c.fillRect(x - 4, Y, 8, 2); oval(c, x, Y - 11, 6, 2.2, '#ff3a4a'); } else { oval(c, x, Y - 5, 11, 11, 'rgba(0,0,0,.55)'); K.box(x - 2.8, Y - 7, 5.6, 10, 1.5, s ? '#77707a' : '#f2e8d0'); if (s) line(c, '#ff7a5a', 2.4, x - 6, Y + 1, x + 6, Y - 10); else flame(c, x, Y - 9, 0.95); } }
      const cx = camX(), dp = c.canvas.width / K.VW, vh = c.canvas.height / dp, cy = clamp(K.P.y - vh * 0.47, -90, K.W.h - vh + 190); pil.forEach((o) => { const x = o.x - cx; if (x > 4 && x < w - 4) return; const k = x < 0 ? 1 : -1, X = k > 0 ? 17 : w - 17, Y = clamp(o.y - cy - 12, y + 60, vh * 0.72); oval(c, X, Y, 13, 15, 'rgba(0,0,0,.6)'); K.box(X - 2.5, Y - 1, 5, 10, 1.5, '#f2e8d0'); flame(c, X, Y - 3, 1.1); line(c, '#ffce7a', 2.4, X - k * 10, Y - 4, X - k * 14, Y, X - k * 10, Y + 4); }); // 화면 밖의 신도
    },
    body, see: () => (me && me.rg ? 400 : 440),
  };
};
