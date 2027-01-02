/* 성문지기 바르곤: 성문이 곧 무기다. 들이받을 때 기둥이나 제 문짝에 박게 꾀면 뻗는다.
 * 앞: 닫힌 성문 앞에서 몸무게로 싸운다. 뒤: 문짝 하나를 뜯어 방패로 들고, 내던지고, 넘어뜨린다. 끝: 남은 성문이 통째로 넘어온다. */
'use strict';
RITES[0] = (K) => {
  const { TAU, calm, rnd, pick, clamp, at, turnTo, ahead, later, hole, poly, wedge, lineUp, daze, fit, burst, splat, say, el, box, fig, snd, buzz, freeze, quake } = K;
  const X = 310, XL = 160, XR = 460, GY = 150, LOW = 806, DW = 116, DH = 168; // 성문의 가운데와 양쪽 끝, 성벽의 발치, 방의 아래 끝, 문짝의 너비와 길이
  const first = (d, v) => Math.max(0.7 + d / 165, v), next = (d, v) => Math.max(0.4 + d / 165, v); // 걸어 나갈 거리(d)에 견줘 너무 짧아지지 않게 한다
  // 벽에 막히는 것까지 쳐서, 지금 선 자리에서 그 도형(hit) 밖으로 걸어 나가는 가장 짧은 거리. 밖에 있으면 0. 구석에 몰렸을 때 더 기다려 준다
  const way = (hit) => { const P = K.P; if (!hit(P.x, P.y)) return 0; let m = 400; for (let i = 0; i < 24; i++) { const u = Math.cos(i * TAU / 24) * 3, v = Math.sin(i * TAU / 24) * 3; let x = P.x, y = P.y; for (let d = 3; d < m; d += 3) { x = clamp(x + u, 28, 592); y = clamp(y + v, GY + 12, 792); if (!hit(x, y)) m = d; } } return m; };
  const CHARGE = { len: 430, v: 600, dm: 1.25, rush: true, ram: true };
  let D = null, sc = null, wings = [1, 1], lit = 0, glow = 0, rush = 0, rest = 0, openT = -99, gk = 0, told = false, over = false, nth = 0; // D: 뜯어낸 문짝, sc: 뜯는 장면, rush: 남은 들이받기, gk: 성문에 간 금
  let hurt = -1, scars = [], rocks = [], falls = [], grates = [], sw = null, slide = null, rail = [0, 0], flash = -9, stuck = 0; // rail: 들이받기 시작한 자리
  const boss = () => K.W.en.find((e) => e.k === 'boss'), armed = () => !!D && D.s === 'hold', dist = (o, p) => Math.hypot(o.x - p.x, o.y - p.y);

  /* ---------- 미리 그려 두는 그림 ---------- */
  const art = (w, h, z, f) => { const q = document.createElement('canvas'); q.width = Math.ceil(w * z); q.height = Math.ceil(h * z); const g = q.getContext('2d'); g.scale(z, z); let s = 11; f(g, (a, b) => { s = s * 16807 % 2147483647; return a + s / 2147483647 * (b - a); }); return q; };
  const path = (g, l) => { g.beginPath(); l.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); };
  const wood = (g, r, w, h, n) => { // 널빤지와 쇠띠와 못
    const p = w / n; g.fillStyle = '#1d130c'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < n; i++) { g.fillStyle = ['#6a4a30', '#5b3f29', '#735236', '#553a25'][(i * 3 + (i >> 1)) % 4]; g.fillRect(i * p + 1, 0, p - 2, h); g.fillStyle = 'rgba(255,220,170,.1)'; g.fillRect(i * p + 1, 0, 2, h); for (let j = 0; j < h / 26; j++) { const y = r(0, h), l = r(14, 46); g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(i * p + r(4, p - 5), y, 1.4, l); } if (r(0, 1) > 0.45) { const y = r(h * 0.2, h * 0.8); g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(i * p + p / 2, y, 3, 5, 0, 0, TAU); g.fill(); } }
  };
  const iron = (g, y, w, n, t = 16) => { g.fillStyle = '#232327'; g.fillRect(0, y, w, t + 2); g.fillStyle = '#5d5e66'; g.fillRect(0, y, w, t); g.fillStyle = '#868892'; g.fillRect(0, y, w, 2.5); for (let i = 0; i < n; i++) { const x = (i + 0.5) * w / n; g.fillStyle = '#1b1b1f'; g.beginPath(); g.arc(x, y + t / 2 + 1, 3.8, 0, TAU); g.fill(); g.fillStyle = '#a7a9b2'; g.beginPath(); g.arc(x - 0.6, y + t / 2 - 0.6, 2.6, 0, TAU); g.fill(); } };
  const leaf = (n) => art(DW, DH, 2, (g, r) => {
    wood(g, r, DW, DH, 5); iron(g, 18, DW, 5); iron(g, 76, DW, 5); iron(g, 134, DW, 5); g.strokeStyle = '#3a3a40'; g.lineWidth = 7; g.strokeRect(3.5, 3.5, DW - 7, DH - 7); g.strokeStyle = '#75777f'; g.lineWidth = 1.5; g.strokeRect(1, 1, DW - 2, DH - 2);
    g.strokeStyle = '#151518'; g.lineWidth = 7; g.beginPath(); g.arc(DW / 2, 106, 13, 0, TAU); g.stroke(); g.strokeStyle = '#b08a44'; g.lineWidth = 4; g.beginPath(); g.arc(DW / 2, 106, 13, 0, TAU); g.stroke(); g.fillStyle = '#b08a44'; g.beginPath(); g.arc(DW / 2, 92, 5.5, 0, TAU); g.fill();
    const rip = (l) => { path(g, l.map(([x, y]) => [x + (x > 4 && x < DW - 4 ? 3 : 0), y + 3])); g.fillStyle = '#e0b884'; g.fill(); g.globalCompositeOperation = 'destination-out'; path(g, l); g.fill(); g.globalCompositeOperation = 'source-over'; }, split = (l) => { [['#120b07', 5], ['#d9b07a', 1.3]].forEach(([col, lw]) => { path(g, l); g.strokeStyle = col; g.lineWidth = lw; g.stroke(); }); };
    if (n > 0) { rip([[DW + 1, -1], [DW - 46, -1], [DW - 38, 17], [DW - 24, 15], [DW - 19, 38], [DW + 1, 52]]); split([[60, 20], [66, 50], [54, 74], [62, 98]]); }
    if (n > 1) { rip([[-1, DH + 1], [-1, 104], [15, 114], [19, 130], [36, 136], [34, 154], [50, DH + 1]]); rip([[-1, 34], [-1, 62], [14, 58], [22, 46], [9, 38]]); rip([[66, 124], [80, 116], [92, 128], [86, 146], [71, 142]]); split([[30, 18], [34, 52], [22, 80], [32, 102]]); split([[96, 60], [88, 88], [98, 112]]); }
  });
  const ink = (im) => { const q = document.createElement('canvas'); q.width = im.width; q.height = im.height; const g = q.getContext('2d'); g.drawImage(im, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#150d08'; g.fillRect(0, 0, q.width, q.height); return q; }; // 문짝의 두께로 쓰는 그림자
  const LEAF = [0, 1, 2].map(leaf), EDGE = LEAF.map(ink), GH = LOW - GY;
  const GATE = art(294, GH, 1, (g, r) => { wood(g, r, 294, GH, 8); for (let y = 26; y < GH; y += 118) iron(g, y, 294, 8, 24); g.strokeStyle = '#3a3a40'; g.lineWidth = 10; g.strokeRect(5, 5, 284, GH - 10); }); // 마지막에 넘어오는 성문
  const arch = (g) => { g.beginPath(); g.moveTo(XL, GY); g.lineTo(XL, 42); g.quadraticCurveTo(XL + 8, -22, X, -34); g.quadraticCurveTo(XR - 8, -22, XR, 42); g.lineTo(XR, GY); };
  const WALL = art(620, 250, 1.5, (g, r) => { // 성벽: 가운데는 아치로 뚫려 있다
    const L = K.look; g.translate(0, 100); g.fillStyle = L.d; g.fillRect(0, -100, 620, 250);
    for (let j = 0, y = -100; y < GY; y += 25, j++) for (let x = j % 2 ? -26 : 0; x < 620; x += 52) { const v = r(0, 1); g.fillStyle = v < 0.25 ? '#57504d' : v < 0.6 ? '#4d4644' : '#443d3b'; g.fillRect(x + 1, y + 1, 50, 23); g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(x + 1, y + 1, 50, 2.5); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x + 1, y + 20, 50, 4); }
    [XL - 34, XR].forEach((x) => { g.fillStyle = '#3a3432'; g.fillRect(x - 3, -100, 40, 250); g.fillStyle = '#6b625e'; g.fillRect(x, -100, 34, 250); g.fillStyle = 'rgba(0,0,0,.26)'; g.fillRect(x + 24, -100, 10, 250); for (let y = -88; y < GY; y += 30) { g.fillStyle = 'rgba(0,0,0,.32)'; g.fillRect(x, y, 34, 2); } g.fillStyle = '#7d736e'; g.fillRect(x - 5, 136, 44, 14); g.fillStyle = '#544c49'; g.fillRect(x - 5, 146, 44, 4); });
    arch(g); g.strokeStyle = '#2b2624'; g.lineWidth = 25; g.stroke(); g.strokeStyle = '#7a706b'; g.lineWidth = 19; g.stroke(); g.setLineDash([2, 21]); g.strokeStyle = '#2b2624'; g.lineWidth = 19; g.stroke(); g.setLineDash([]);
    g.fillStyle = '#8a7f79'; path(g, [[X - 20, -58], [X + 20, -58], [X + 14, -24], [X - 14, -24]]); g.fill(); g.fillStyle = '#c9a24a'; g.beginPath(); g.arc(X, -44, 6, 0, TAU); g.fill(); g.fillRect(X - 2.5, -42, 5, 15); // 종석의 열쇠 구멍
    [84, 536].forEach((x) => { g.fillStyle = '#5e1814'; path(g, [[x - 24, -64], [x + 24, -64], [x + 24, 58], [x, 44], [x - 24, 58]]); g.fill(); g.strokeStyle = '#a5803a'; g.lineWidth = 2.5; g.stroke(); g.fillStyle = '#c9a24a'; g.beginPath(); g.arc(x, -16, 9, 0, TAU); g.fill(); g.fillRect(x - 3, -10, 6, 30); g.fillRect(x + 3, 6, 8, 4.5); g.fillRect(x + 3, 14, 6, 4.5); g.fillStyle = '#5e1814'; g.beginPath(); g.arc(x, -16, 4, 0, TAU); g.fill(); }); // 열쇠 문장
    g.globalCompositeOperation = 'destination-out'; arch(g); g.fill(); g.globalCompositeOperation = 'source-over'; const q = g.createLinearGradient(0, -100, 0, 20); q.addColorStop(0, 'rgba(8,5,6,.85)'); q.addColorStop(1, 'rgba(8,5,6,0)'); g.globalCompositeOperation = 'source-atop'; g.fillStyle = q; g.fillRect(0, -100, 620, 120);
  });
  const ROAD = art(460, 560, 1, (g, r) => { // 성문 앞 돌길. 문짝이 쓸고 지나간 홈이 반원으로 남아 있다
    for (let y = 0; y < 540; y += 30) for (let i = 0; i < 5; i++) { g.globalAlpha = 0.55 * clamp((530 - y) / 190, 0, 1); g.fillStyle = ['#4a4341', '#413a38', '#514946'][Math.floor(r(0, 3))]; g.fillRect(150 + i * 32 + (y / 30 % 2) * 8 - 4, y + 1, 30, 28); }
    g.globalAlpha = 1; [[80, 0], [380, 1]].forEach(([x, k]) => { [150, 118, 74].forEach((d, i) => { g.strokeStyle = ['rgba(14,9,8,.6)', 'rgba(14,9,8,.34)', 'rgba(14,9,8,.24)'][i]; g.lineWidth = [7, 3, 2][i]; g.beginPath(); g.arc(x, -2, d, k ? Math.PI / 2 : 0, k ? Math.PI : Math.PI / 2); g.stroke(); }); });
    for (let i = 0; i < 26; i++) { g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.ellipse(r(150, 310), r(30, 400), r(3, 13), r(2, 6), 0, 0, TAU); g.fill(); }
  });

  /* ---------- 문짝 ---------- */
  // 바닥에 누운 문짝 M: [왼쪽 위, 오른쪽 위, 왼쪽 아래]의 세 귀. a는 길이 쪽 방향
  const lay = (x, y, a) => { const u = Math.cos(a) * DH / 2, v = Math.sin(a) * DH / 2, p = -Math.sin(a) * DW / 2, q = Math.cos(a) * DW / 2; return [[x + u + p, y + v + q], [x + u - p, y + v - q], [x - u + p, y - v + q]]; };
  const quad = (M) => [M[0], M[1], [M[1][0] + M[2][0] - M[0][0], M[1][1] + M[2][1] - M[0][1]], M[2]], mid = (M) => ({ x: (M[1][0] + M[2][0]) / 2, y: (M[1][1] + M[2][1]) / 2 });
  // n 쪽 모서리를 축으로 th만큼 넘긴다. 0은 누운 채, 반 바퀴면 옆자리에 눕는다
  const tip = (M, n, th) => { const h = Math.max(...quad(M).map((p) => p[0] * n[0] + p[1] * n[1])); return M.map((p) => { const s = h - p[0] * n[0] - p[1] * n[1], k = s * (1 - Math.cos(th)); return [p[0] + n[0] * k, p[1] + n[1] * k - s * Math.sin(th)]; }); };
  const slab = (M, n, tx = 0, ty = 7) => { const c = K.c, [A, B, C] = M; [[EDGE[n], tx, ty], [LEAF[n], 0, 0]].forEach(([im, x, y]) => { c.save(); c.transform((B[0] - A[0]) / DW, (B[1] - A[1]) / DW, (C[0] - A[0]) / DH, (C[1] - A[1]) / DH, A[0] + x, A[1] + y); c.drawImage(im, 0, 0, DW, DH); c.restore(); }); };
  const stand = (x, y, a, w, h, n, lean = 0) => { const p = -Math.sin(a) * w / 2, q = Math.cos(a) * w * 0.3; slab([[x - p + lean, y - q - h], [x + p + lean, y + q - h], [x - p, y - q]], n, Math.cos(a) * -6, 4); }; // a를 보고 서 있는 문짝
  const worn = () => (D ? clamp(Math.floor((1 - D.hp / D.max) * 3), 0, 2) : 0);
  const chips = (x, y, n, v) => { burst(x, y, '#8a6240', n, v); burst(x, y, '#c99a62', n >> 1, v * 1.2); };
  const chain = (x1, y1, x2, y2, sag) => { const c = K.c; c.lineCap = 'butt'; [['#17161a', 7, []], ['#9a9ca6', 4, [8, 5]], ['#5a5c66', 2, [5, 8]]].forEach(([col, w, l]) => { c.strokeStyle = col; c.lineWidth = w; c.setLineDash(l); c.beginPath(); c.moveTo(x1, y1); c.quadraticCurveTo((x1 + x2) / 2, (y1 + y2) / 2 + sag, x2, y2); c.stroke(); }); c.setLineDash([]); };
  function lose() { if (!D) return; if (D.pil) K.W.pil = K.W.pil.filter((p) => p !== D.pil); const q = D.s === 'flat' ? mid(D.M) : D.s === 'up' ? D : boss() || D; chips(q.x, q.y - 30, 30, 320); scar({ k: 'wood', x: q.x, y: q.y, a: rnd(0, 6), T: 14 }); D = null; }
  function dent(e, d) { // 문짝이 대신 맞는다. 세 번에 나눠 떨어져 나가고 다 떨어지면 무너진다
    const was = worn(), x = e.x + Math.cos(D.a) * 40, y = e.y - 26 + Math.sin(D.a) * 26; D.f = K.W.t; D.hp -= d; if (K.W.t - openT < 12 || K.W.t - D.t0 < 7) D.hp = Math.max(D.hp, D.max * 0.05); snd('block');
    if (D.hp <= 0) { lose(); openUp(e, 3.3, '박살'); return; } if (worn() > was) { chips(x, y, 22, 260); quake(6); snd('urn'); snd('crack'); }
  }
  function openUp(e, t, s) { openT = K.W.t; rush = 0; sw = slide = null; daze(e, t, s); }

  /* ---------- 자국과 파편 ---------- */
  function scar(o) { o.t0 = K.W.t; scars = scars.filter((q) => K.W.t - q.t0 < q.T); if (scars.length > 30) scars.shift(); scars.push(o); }
  const jag = (len) => { const l = [[0, 0]]; for (let x = 20; x < len; x += rnd(15, 26)) l.push([x, rnd(-9, 9)]); l.push([len, 0]); return l; };
  const spikes = (x, y, h) => { if (rocks.length > 70) rocks.splice(0, 12); rocks.push({ x, y, h, w: rnd(6, 10), k: rnd(-5, 5), t0: K.W.t, v: Math.random() }); };
  const rubble = (x, y) => scar({ k: 'rub', x, y, T: 1e9, l: Array.from({ length: 9 }, () => [rnd(-30, 30), rnd(-15, 17), rnd(5, 12), Math.random()]) });
  // 갈라지는 땅: 붉은 길 안에서 금이 달려 나가고, 끝까지 닿으면 돌이 솟는다
  function seam(e, x, y, a, len, w, t, T, k) {
    const C = Math.cos(a), S = Math.sin(a), l = jag(len);
    K.W.zones.push({ k: 'f', x: x + C * len / 2, y: y + S * len / 2, t: -t, T, dmg: e.atk * k, by: e, own: true, in: (px, py, m) => { const dx = px - x, dy = py - y, al = dx * C + dy * S; return al > -m * 0.35 && al < len + m * 0.35 && Math.abs(dy * C - dx * S) < w + m * 0.35; },
      draw: (p) => { const c = K.c; c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = 'rgba(255,60,40,.18)'; c.fillRect(0, -w, len, w * 2); c.fillStyle = 'rgba(255,60,40,.3)'; c.fillRect(0, -w, len * p, w * 2); c.strokeStyle = 'rgba(255,90,60,.8)'; c.lineWidth = 2; c.strokeRect(0, -w, len, w * 2); c.beginPath(); c.rect(0, -w, len * p, w * 2); c.clip(); path(c, l); c.lineJoin = 'round'; c.strokeStyle = '#140a07'; c.lineWidth = 9; c.stroke(); c.strokeStyle = '#ff9a4a'; c.lineWidth = 2.6; c.stroke(); c.restore(); },
      fx: () => { scar({ k: 'seam', x, y, a, l, T: 7 }); for (let d = 14; d < len; d += 24) { const o = rnd(-w, w) * 0.6; spikes(x + C * d - S * o, y + S * d + C * o, rnd(20, 36)); } for (let d = 30; d < len; d += 60) burst(x + C * d, y + S * d, '#a89a84', 3, 190); quake(6); snd('crack'); } });
  }

  /* ---------- 기술 ---------- */
  const raise = (T) => { sw = { t0: K.W.t, T }; };
  function crack(e, q, hard) { // 메이스로 찍으면 금이 내게 달려와 Y자로 갈라진다. 비켜섰다가 다시 들어와야 산다. 격노하면 가지 끝이 또 갈라진다
    const g = (hard ? 1.55 : 1.3) * q, n = 2, b0 = first(36, 1.02 * q) + next(26, 0.62 * q) + next(22, 0.56 * q); // b0: 첫 금의 마지막 가지가 솟는 때
    for (let i = 0; i < n; i++) later(e, i * g, () => {
      const P = K.P, p = i ? ahead(0.35) : P, a = at(e, p.x, p.y), L = clamp(dist(e, p), 130, 300), T = first(36, i && hard ? Math.max(1.02 * q, b0 + next(36, 0) - g) : 1.02 * q), b = T + next(26, 0.62 * q), x = e.x + Math.cos(a) * L, y = e.y + Math.sin(a) * L; e.a = a; if (armed()) D.a = a; raise(T); snd('warn');
      seam(e, e.x + Math.cos(a) * 26, e.y + Math.sin(a) * 26, a, L - 26, 25, 0, T, 1.2);
      [-0.62, 0.62].forEach((s) => { const A = a + s, M = hard ? 150 : 270; seam(e, x, y, A, M, 21, T - 0.35, b - T + 0.35, 1.1); if (hard) [-0.5, 0.5].forEach((v) => seam(e, x + Math.cos(A) * M, y + Math.sin(A) * M, A + v, 170, 17, b - 0.3, next(22, 0.56 * q) + 0.3, 1)); });
    });
    return n * g + (hard ? 1.35 : 0.5);
  }
  // 벽에 붙은 영웅을 노릴 때는 몸이 벽에 걸리지 않는 데까지만 겨눈다. 붉은 길과 실제로 지나는 길이 같아진다
  const line = (e) => { const P = K.P, x = clamp(P.x, 50, 570) - e.x, y = clamp(P.y, GY + 34, 770) - e.y; return Math.hypot(x, y) > 24 ? [x, y] : [P.x - e.x, P.y - e.y]; };
  const dash = (e) => { const [u, v] = line(e), a = Math.atan2(v, u), C = Math.cos(a), S = Math.sin(a); return way((x, y) => { const k = clamp((x - e.x) * C + (y - e.y) * S, 0, 464); return Math.hypot(x - e.x - C * k, y - e.y - S * k) < 52; }); };
  const charge = (e, T) => { rail = [e.x, e.y]; lineUp(e, ...line(e), T, CHARGE); if (armed()) D.a = e.da; snd('warn'); };
  function ram(e, q) { rush = 2; rest = 0; charge(e, first(Math.max(52, dash(e)), 1.06 * q)); return 0; } // 잇달아 세 번 들이받는다. 기둥이나 성문에 박으면 뻗는다
  function mace(e, q, hard) { // 한 걸음씩 다가서며 부채꼴로 내려찍는다. 등 뒤로 돌면 산다. 마지막 것을 아슬아슬하게 비키면 메이스가 바닥에 박힌다
    const n = hard ? 4 : 3, blow = (i) => {
      let a = at(e, K.P.x, K.P.y); const P = K.P, end = i === n - 1, s = clamp(dist(e, P) - 74, 0, 52), o = { x: e.x + Math.cos(a) * s, y: Math.max(GY + 34, e.y + Math.sin(a) * s), r: e.r }; fit(o); a = at(o, P.x, P.y); // 기둥 속으로 들어서지 않는다
      const { x, y } = o, R = end ? 188 : 152, h = end ? 1.2 : 0.84, w = Math.max(end ? 96 : 70, way((X, Y) => { const l = Math.hypot(X - x, Y - y), v = Math.abs(turnTo(a, at(o, X, Y))) - h; return l < R + 5 && (v < 0 || l * Math.sin(Math.min(Math.PI / 2, v)) < 4.2); })), T = i ? next(w, (end ? 1.05 : 0.9) * q) : first(w, 1.15 * q);
      slide = { x0: e.x, y0: e.y, x, y, t0: K.W.t, T: 0.24 }; e.a = a; if (armed()) D.a = a; raise(T);
      wedge(e, x, y, a, h, R, 0, T, end ? 1.4 : 1.2, { fx: (z) => { K.W.bolts.push({ k: 'shape', z, t: 0, T: 0.28, col: '#ffb27a' }); quake(end ? 11 : 7); snd(end ? 'crash' : 'kill'); for (let r = 50; r < R; r += 30) for (let j = -2; j < 3; j++) spikes(x + Math.cos(a + j * h * 0.42) * r, y + Math.sin(a + j * h * 0.42) * r, 12 + r * 0.12); scar({ k: 'fan', x, y, a, h, R, T: 6 }); if (end) stuck = K.W.t + 0.95; }, miss: end ? () => { if (K.W.t - openT > 12 && !e.end) { stuck = 0; openUp(e, 2.6, '빈틈'); } } : undefined });
      later(e, T + 0.01, () => { if (end) e.wind = 0.95; else blow(i + 1); });
    }; blow(0); return 9;
  }
  const jump = (n1, n2) => (e, q, hard) => { // 내 위로 떨어지고, 떨어진 둘레로 한 겹이 더 퍼진다. 파고들면 산다
    const n = hard ? n2 : n1, T = first(86, 1.32 * q), g = T + 0.42;
    for (let i = 0; i < n; i++) later(e, i * g, () => {
      const z = { k: 'c', x: K.P.x, y: K.P.y, r: 80, t: 0, T, dmg: e.atk * 1.4, by: e, own: true, hom: 0.72, end: () => {
        e.x = z.x; e.y = z.y; e.fly = null; e.z = 0; fit(e); quake(12); snd('crash'); buzz(30); burst(z.x, z.y, '#a89a84', 24, 320); scar({ k: 'disc', x: z.x, y: z.y, a: rnd(0, 6), T: 7 }); for (let j = 0; j < 10; j++) spikes(z.x + Math.cos(j * TAU / 10) * 58, z.y + Math.sin(j * TAU / 10) * 58, 24);
        K.W.zones.push({ k: 'r', x: z.x, y: z.y, r1: 78, r2: 176, t: 0, T: next(Math.max(53, way((x, y) => { const d = Math.hypot(x - z.x, y - z.y); return d > 74 && d < 180; })), 0.72 * q), dmg: e.atk * 1.1, by: e, own: true, end: () => { for (let j = 0; j < 16; j++) spikes(z.x + Math.cos(j * TAU / 16 + 0.2) * 128, z.y + Math.sin(j * TAU / 16 + 0.2) * 128, 30); } });
      } }; K.W.zones.push(z); e.fly = { z, x: e.x, y: e.y }; snd('leap');
    }); return (n - 1) * g + T + 0.3;
  };
  // 문짝이 넘어지고, 모서리를 축으로 거듭 뒤집히며 나를 쫓아온다. 방금 비워진 자리로 들어가면 산다. 그동안 바르곤은 맨몸이다
  function flip(e, q, hard) {
    const P = K.P, a = at(e, P.x, P.y), n = hard ? 4 : 3, u = [Math.cos(a), Math.sin(a)], pre = 0.28; e.a = D.a = a; D.s = 'flat'; D.fl = [];
    let M = lay(e.x + u[0] * (34 - DH / 2), e.y + u[1] * (34 - DH / 2), a); D.M = M;
    const out = (M1) => { const [A, B, C] = M1, o = mid(M1), lie = (p, q, x, y) => { const l = Math.hypot(p[0] - q[0], p[1] - q[1]); return Math.abs((x - o.x) * (p[0] - q[0]) + (y - o.y) * (p[1] - q[1])) / l < l / 2 + 4.2; }; return Math.max(DW / 2 + 6, way((x, y) => lie(A, C, x, y) && lie(A, B, x, y))); };
    const turn = (d, t, from) => { const M0 = M, M1 = M = tip(M, d, Math.PI), f = { M: M0, n: d, from, z: null }; f.z = poly(e, quad(M1), 0, t, 1.3, { fx: (z) => { if (D) { D.M = M1; D.fl.shift(); } K.W.bolts.push({ k: 'shape', z, t: 0, T: 0.26, col: '#ffb27a' }); quake(10); snd('crash'); buzz(25); const o = mid(M1); quad(M1).forEach((p) => burst(p[0], p[1], '#a89a84', 5, 210)); burst(o.x, o.y, '#8a6240', 8, 240); scar({ k: 'box', l: quad(M1), T: 6 }); } }); D.fl.push(f); snd('warn'); };
    const T = first(out(tip(M, u, Math.PI)), 1.15 * q); turn(u, T, Math.PI / 2);
    const roll = (i) => {
      if (!D) { e.wind = 0.1; return; } const p = ahead(0.15), [A, B, C] = M, l = Math.hypot(C[0] - A[0], C[1] - A[1]), w = Math.hypot(B[0] - A[0], B[1] - A[1]), U = [(A[0] - C[0]) / l, (A[1] - C[1]) / l], V = [(B[0] - A[0]) / w, (B[1] - A[1]) / w]; let best = null, low = 1e9;
      [U, V, [-U[0], -U[1]], [-V[0], -V[1]]].forEach((d) => { const o = mid(tip(M, d, Math.PI)), s = dist(o, p) + (o.x < 40 || o.x > 580 || o.y < GY + 30 || o.y > 780 ? 400 : 0); if (s < low) { low = s; best = d; } }); const g = next(out(tip(M, best, Math.PI)), 0.94 * q); turn(best, g + pre, 0);
      if (i + 1 < n) later(e, g, () => roll(i + 1)); else later(e, g + pre + 0.12, () => { back(e, 0.42); e.wind = 0.44; });
    };
    later(e, T - pre, () => roll(0)); return 20;
  }
  function back(e, T) { if (!D) return; const q = D.s === 'up' ? D : mid(D.M || lay(e.x, e.y, 0)); if (D.pil) { K.W.pil = K.W.pil.filter((p) => p !== D.pil); D.pil = null; } D.s = 'air'; D.fl = []; D.air = { x: q.x, y: q.y, t0: K.W.t, T, h: 60, home: true }; snd('dash'); } // 사슬로 끌어온다
  function hurl(e, q) { // 내가 선 자리에 문짝을 내리꽂고 잇달아 들이받는다. 제 문짝에 박으면 뻗고, 아니면 사슬로 뽑아 간다
    const P = K.P, x = clamp(P.x, 56, 564), y = clamp(P.y, GY + 50, 750), T = first(Math.max(70, way((u, v) => Math.hypot(u - x, v - y) < 70)), 1.18 * q); e.a = D.a = at(e, x, y); D.s = 'air'; D.air = { x: e.x, y: e.y - 20, tx: x, ty: y, t0: K.W.t, T, h: 210 }; snd('leap');
    hole(e, x, y, 64, 0, T, 1.3, { own: true, end: () => { if (!D) return; D.s = 'up'; D.x = x; D.y = y; D.a = at(e, x, y); D.t1 = K.W.t; D.pull = 0; K.W.pil.push(D.pil = { x, y, r: 30, s: 'door', v: 0 }); rush = 3; rest = 0.12; hurt = K.W.hits; quake(11); snd('crash'); buzz(30); burst(x, y, '#a89a84', 20, 260); scar({ k: 'disc', x, y, a: rnd(0, 6), T: 9 }); } }); return T + 0.05;
  }
  function yank(e) { // 문짝과 바르곤 사이를 쓸고 돌아온다
    const a = at(D, e.x, e.y), l = Math.max(60, dist(D, e)), w = 36, C = Math.cos(a), S = Math.sin(a), T = next(w + 6, 0.95), x = D.x, y = D.y; e.a = a + Math.PI; e.act = 'cast'; e.wind = T + 0.42; snd('warn'); D.pull = K.W.t;
    poly(e, [[x - S * w, y + C * w], [x + C * l - S * w, y + S * l + C * w], [x + C * l + S * w, y + S * l - C * w], [x + S * w, y - C * w]], 0, T, 1.2, { fx: (z) => { K.W.bolts.push({ k: 'shape', z, t: 0, T: 0.24, col: '#ffb27a' }); quake(7); snd('gate'); chips(x, y, 10, 220); back(e, 0.28); } });
  }
  function bars(e, q, hard) { // 41층부터: 쇠창살이 통째로 떨어진다. 살 사이에 서고, 다음에는 살이 있던 자리로 옮긴다
    const sp = 112, w = 26, n = hard ? 4 : 3, T = first(w + 8, 1.1 * q), g = next(sp / 2, 0.8 * q), pre = 0.25; let b = 0; raise(T);
    const beat = (i, t) => { const up = i < 2; b = i % 2 ? b + sp / 2 : up ? K.P.x : K.P.y; const o = ((b % sp) + sp) % sp, far = (v) => { const r = (((v - o) % sp) + sp) % sp; return Math.min(r, sp - r); }, each = (f) => { for (let v = o - sp; v < (up ? 640 : 860); v += sp) if (up ? v > -10 && v < 630 : v > GY - 20 && v < 830) f(v); }, rect = (v, d, k = 1) => (up ? K.c.fillRect(v - d, GY, d * 2, (LOW - GY) * k) : K.c.fillRect(16, v - d, 588 * k, d * 2));
      K.W.zones.push({ k: 'f', x: K.P.x, y: K.P.y, t: 0, T: t, dmg: e.atk * 1.2, by: e, own: true, in: (x, y, m) => far(up ? x : y) < w + m * 0.35, draw: (p) => { const c = K.c; each((v) => { c.fillStyle = 'rgba(255,60,40,.18)'; rect(v, w); c.fillStyle = 'rgba(255,60,40,.3)'; rect(v, w, p); c.fillStyle = 'rgba(255,90,60,.75)'; rect(v - w, 1); rect(v + w, 1); }); }, fx: () => { const l = []; each((v) => l.push(v)); grates = [{ up, l, t0: K.W.t }]; quake(9); snd('gate'); snd('crash'); } }); snd('warn'); };
    beat(0, T); for (let i = 1; i < n; i++) later(e, T + (i - 1) * g - pre, () => beat(i, g + pre)); return T + (n - 1) * g + 0.2;
  }
  // 마지막 발악: 남은 성문이 세로로 쪼개져 넘어온다. 반쪽씩, 가운데와 가장자리, 한 줄 건너 한 줄
  function slabs(e) {
    const v = nth++ % 3, L = 16, R = 604, Q = (R - L) / 4, left = K.P.x < X, odd = Math.floor((K.P.x - L) / Q) % 2, w = (k) => [[L + k * Q, L + (k + 1) * Q], [L + (k + 2) * Q, L + (k + 3) * Q]];
    const l = v === 0 ? (left ? [[[L, X]], [[X, R]]] : [[[X, R]], [[L, X]]]) : v === 1 ? [[[176, 444]], [[L, 176], [444, R]]] : [w(odd), w(1 - odd), w(odd)];
    const need = (s) => { const q = s.find(([a, b]) => K.P.x > a - 6 && K.P.x < b + 6); return q ? Math.min(q[0] > L ? K.P.x - q[0] : 1e9, q[1] < R ? q[1] - K.P.x : 1e9) + 8 : 8; }; raise(0.9);
    const run = (i) => { const pre = i ? 0.3 : 0, T = i ? pre + next(need(l[i]), 0.66) : first(need(l[i]), 1.05); l[i].forEach(([a, b]) => { const f = { a, b, z: null }; f.z = poly(e, [[a, GY], [b, GY], [b, LOW], [a, LOW]], 0, T, 1.35, { fx: () => { f.t0 = K.W.t; wings[a + b < X * 2 ? 0 : 1] = 0; if (b - a > 250 && v) wings = [0, 0]; lit = 1; quake(14); freeze(0.05); snd('crash'); snd('gate'); buzz(40); for (let j = 0; j < 7; j++) { burst(rnd(a, b), rnd(GY + 30, LOW - 40), j % 2 ? '#8a6240' : '#a89a84', 6, 260); scar({ k: 'wood', x: rnd(a + 20, b - 20), y: rnd(GY + 60, LOW - 60), a: rnd(0, 6), T: 9 }); } } }); falls = falls.filter((o) => !o.t0 || K.W.t - o.t0 < 0.7); falls.push(f); }); snd('warn');
      if (i + 1 < l.length) later(e, T - 0.3, () => run(i + 1)); else later(e, T + 0.02, () => { e.wind = 0.1; }); }; run(0); return 9;
  }

  /* ---------- 문을 뜯는다 ---------- */
  function rip(e, i) { const x = i ? X + 76 : X - 76; sc = { t: 0, i, z: { t: 0, T: 0.55, x, y: GY + 40 } }; e.fly = { z: sc.z, x: e.x, y: e.y }; snd('leap'); return 2.15; }
  function scene(e, dt) {
    const was = sc.t, hit = (v) => was < v && sc.t >= v; sc.t += dt; sc.z.t = Math.min(sc.z.T, sc.t); e.a = -Math.PI / 2;
    if (hit(0.55)) { e.fly = null; e.z = 0; quake(9); snd('crash'); burst(e.x, e.y, '#a89a84', 16, 240); } if (hit(0.8) || hit(1.05) || hit(1.3)) { quake(5); snd('gate'); buzz(20); chips(sc.z.x + rnd(-60, 60), rnd(20, 120), 8, 180); }
    if (hit(1.5)) { const i = sc.i, W = K.W; wings[i] = 0; lit = 1; flash = W.t; D = { s: 'hold', hp: e.max * 0.1, max: e.max * 0.1, a: Math.PI / 2, f: -9, t0: W.t, fl: [] }; freeze(0.24); quake(18); snd('crash'); snd('rage'); buzz([60, 30, 120]); chips(sc.z.x, 90, 46, 420); for (let j = 0; j < 3; j++) W.bolts.push({ k: 'ring', x: sc.z.x, y: 110, r: 130 + j * 110, t: -j * 0.08, T: 0.7, col: j % 2 ? '#dbe8ff' : '#fff' }); W.pil.forEach((p) => { burst(p.x, p.y - 20, '#a89a84', 20, 300); rubble(p.x, p.y); splat(p.x, p.y, 10, 'rgba(120,110,96,.4)'); }); W.pil = []; }
    if (hit(2.1)) sc = null;
  }
  const arms = (f, bare) => (e, q, hard) => (hard && !D && wings[1] && !e.end ? rip(e, 1) : (bare && !armed() ? bare : f)(e, q, hard)); // 문짝이 부서졌으면 남은 한 짝을 뜯으러 간다. 그것도 없으면 맨몸으로 싸운다
  function shut() { over = true; D = null; sc = null; wings = [0, 0]; rush = 0; falls = []; rocks = []; grates = []; scars = scars.filter((s) => s.T > 1e8); [28, 66, 104, 134].forEach((x) => { [x, 620 - x].forEach((v) => K.W.pil.push({ x: v, y: 122, r: 26, s: 'wall', v: 0 })); }); } // 다 끝났다. 성문은 열려 있고 양옆 벽만 막혀 있다

  /* ---------- 그리기 ---------- */
  function drawGate() {
    const c = K.c, W = K.W, t = W.t; if (!over) {
      c.save(); arch(c); c.clip();
      if (!wings[0] || !wings[1]) { const g = c.createLinearGradient(0, -34, 0, GY); g.addColorStop(0, '#8ea6cc'); g.addColorStop(0.55, '#d4e2f8'); g.addColorStop(1, '#f4f8ff'); c.fillStyle = g; c.fillRect(XL, -40, XR - XL, GY + 40); c.fillStyle = '#26262c'; for (let x = XL + 15; x < XR; x += 30) { c.fillRect(x - 4, -40, 8, GY + 28); c.beginPath(); c.moveTo(x - 6, GY - 14); c.lineTo(x, GY - 1); c.lineTo(x + 6, GY - 14); c.fill(); } [-8, 42, 92].forEach((y) => c.fillRect(XL, y, XR - XL, 7)); }
      wings.forEach((on, i) => { if (!on) return; const x = i ? X : XL, pull = sc && sc.i === i && sc.t > 0.6 ? sc.t - 0.6 : 0, k = pull ? Math.sin(t * 50) * 2.5 : 0; c.fillStyle = '#0c0807'; c.fillRect(x, -40, 150, GY + 40); c.save(); c.translate(x + k, pull * 6); c.transform(1, pull * (i ? -0.05 : 0.05), 0, 1, 0, 0); c.drawImage(LEAF[0], i ? 0 : 0, 0, DW * 2, DH * 2, 1, -36, 148, GY + 35); c.restore(); if (pull) { c.fillStyle = `rgba(226,238,255,${0.5 + Math.random() * 0.4})`; c.fillRect(i ? XR - 5 - pull * 9 : XL, -40, 5 + pull * 9, 190); } });
      if (wings[0] && wings[1]) { box(XL + 6, 92, 288, 17, 3, '#2a1c12'); box(XL + 6, 91, 288, 13, 3, '#7c5a3a'); [XL + 40, X - 12, XR - 64].forEach((x) => box(x, 86, 24, 25, 3, '#4d4e56')); } // 빗장
      c.lineJoin = 'round'; for (let i = 0; i < Math.min(gk, 4); i++) { const x = [226, 394, 272, 348][i], y = [30, 52, 104, 10][i]; if (!wings[x < X ? 0 : 1]) continue; const l = [[x, y - 26], [x + 9, y - 8], [x - 5, y + 8], [x + 7, y + 28]], k = [[x - 5, y + 8], [x - 22, y + 20]]; [['rgba(8,5,4,.9)', 8], ['#e6efff', 2.6]].forEach(([col, lw]) => { c.strokeStyle = col; c.lineWidth = lw; path(c, l); c.stroke(); path(c, k); c.stroke(); }); }
      c.restore();
    }
    c.drawImage(WALL, 0, -100, 620, 250); const g = c.createLinearGradient(0, GY, 0, GY + 26); g.addColorStop(0, 'rgba(0,0,0,.5)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(14, GY, XL - 14, 26); c.fillRect(XR, GY, 146, 26);
    [143, 477].forEach((x, i) => { const k = Math.sin(t * 11 + i * 3); box(x - 3, 74, 6, 26, 1, '#2a2422'); box(x - 8, 70, 16, 7, 2, '#57504f'); el(x - 2, 62 - k, 6, 11 + k * 2, '#d8501e'); el(x + 1, 62, 4.4, 9 - k, '#ffa23a'); el(x, 65, 2.4, 5, '#ffe9a8'); });
  }
  function carried(e) { const f = K.W.t - D.f < 0.07, a = D.a, n = worn(), x = e.x + Math.cos(a) * 42, y = e.y + 12 + Math.sin(a) * 20; stand(x, y, a, 92, 88, n); if (f) { K.c.globalAlpha = 0.5; K.c.globalCompositeOperation = 'lighter'; stand(x, y, a, 92, 88, n); K.c.globalCompositeOperation = 'source-over'; K.c.globalAlpha = 1; } }
  function body(e, _, C) {
    const c = K.c, W = K.W, t = W.t, low = e.stun > 0 || e.daze > 0, out = e.end === 2 && low, hold = armed() && !low, a = hold ? D.a : e.a, f = Math.cos(a) >= 0 ? 1 : -1, run = e.act === 'dash', aim = e.act === 'line', mv = !low && !e.act && !(e.wind > 0), pulling = !!sc && sc.t > 0.55 && sc.t < 1.5, leash = !!D && !hold && (D.s === 'flat' || D.s === 'up');
    const hot = e.end ? 1 : e.rg ? 0.6 : 0.22, s0 = sw ? t - sw.t0 : 0, s = low || !sw ? 0 : s0 < sw.T ? 0.98 : Math.max(0, 0.98 - (s0 - sw.T) / 0.34), dig = stuck > t && !low;
    if (!low) { const q = e.rg ? '255,120,60' : '255,190,120'; el(e.x, e.y - 34, 74, 78, `rgba(${q},.05)`); el(e.x, e.y - 34, 52, 60, `rgba(${q},.07)`); } // 어두운 방에서 몸이 바닥에 묻히지 않게 한다
    if (hold && Math.sin(a) < -0.2) carried(e);
    const one = (dx, dy, al) => {
      c.save(); c.globalAlpha = al; c.translate(e.x + dx, e.y + dy); if (low) { c.translate(0, 6); c.rotate(f * (out ? 0.62 : 0.34)); c.scale(1.03, out ? 0.74 : 0.84); } else if (run || aim) { c.translate(0, 4); c.rotate(f * (run ? 0.4 : 0.26)); c.scale(1, run ? 0.94 : 0.9); } else if (pulling) c.rotate(Math.sin(t * 34) * 0.05); else if (dig) { c.rotate(f * 0.22); c.scale(1, 0.94); }
      fig(c, 0, 0, { s: 2.7, body: '#54483f', pad: '#8b8078', skin: '#7e3020', helm: '#76706b', horn: '#e8d8b8', cape: e.rg ? '#4a1d18' : '#2d2622', belt: '#6e5126', w: low || leash || pulling ? '' : 'mace', wc: '#8a837a', a, sw: s, rest: aim || run ? (f > 0 ? 2.5 : 0.6) : undefined, side: 1, ph: e.ph, mv, white: e.flash > 0 });
      const b = mv ? Math.abs(Math.sin(e.ph)) * 2.4 : Math.sin(e.ph * 0.4) * 0.6; c.scale(2.7, 2.7); c.translate(0, -b);
      // 가슴의 쇠창살. 격노하면 안쪽이 달아오른다
      const q = hot * (0.8 + Math.sin(t * 6) * 0.2); box(-6, -14.5, 12, 11, 2, C('#15100f')); box(-5.2, -13.8, 10.4, 9.6, 1.4, e.flash > 0 ? '#fff' : `rgba(255,${120 + hot * 90 | 0},60,${0.25 + q * 0.75})`); c.fillStyle = C('#3c3a3c'); for (let i = 0; i < 4; i++) c.fillRect(-4.7 + i * 2.85, -14.5, 1.1, 11); c.fillRect(-6, -11.6, 12, 1); c.fillRect(-6, -7.8, 12, 1);
      box(-4.7, -21.8, 9.4, 7.6, 1, C('#170e0c')); [-1, 1].forEach((k) => el(1.3 * f + k * 2, -19.3, 1.35, low ? 0.4 : 1.15, low ? '#6a4a2a' : e.rg ? '#ff8a3a' : '#ffd84a')); c.fillStyle = C('#8f8882'); [-3.1, 0, 3.1].forEach((x) => c.fillRect(x - 0.45, -21.8, 0.9, 7.8)); c.fillRect(-4.9, -17.4, 9.8, 1.1); // 성문을 닮은 투구
      [-1, 1].forEach((k) => { c.fillStyle = C('#e0d2b4'); c.beginPath(); c.moveTo(k * 8, -17); c.lineTo(k * 13.5, -23); c.lineTo(k * 12, -16); c.fill(); box(k * 9.5 - 5.2, -18.2, 10.4, 7.6, 3.4, C('#2c292a')); box(k * 9.5 - 4.6, -17.7, 9.2, 6, 3, C('#958b83')); box(k * 9.5 - 4.6, -13.9, 9.2, 2.2, 1, C('#5c5550')); [-2.8, 0, 2.8].forEach((x) => el(k * 9.5 + x, -12.8, 0.6, 0.6, C('#c9bfb4'))); });
      const sy = Math.sin(e.ph * (mv ? 1 : 0.5)) * 1.2; c.strokeStyle = C('#c9a24a'); c.lineWidth = 0.9; c.beginPath(); c.arc(-4.5 * f + sy * 0.3, 1.4, 2.5, 0, TAU); c.stroke(); [-0.5, 0.2, 0.9].forEach((k) => { c.save(); c.translate(-4.5 * f + sy * 0.3, 3.6); c.rotate(k * 0.6 + sy * 0.12); c.fillStyle = C('#d9b45a'); c.fillRect(-0.5, 0, 1, 5); c.fillRect(0, 3, 1.8, 0.9); c.fillRect(0, 4.4, 1.5, 0.8); c.restore(); }); // 허리의 열쇠 꾸러미
      c.restore();
    };
    if (run && !calm) { one(-Math.cos(e.da) * 46, -Math.sin(e.da) * 46, 0.16); one(-Math.cos(e.da) * 23, -Math.sin(e.da) * 23, 0.32); } one(0, 0, 1); c.globalAlpha = 1;
    if (hold && Math.sin(a) >= -0.2) carried(e); return true;
  }

  const says = { in: '이 문은 삼 년 동안 한 번도 열리지 않았다.', crack: '땅이 먼저 안다.', rush: '비켜서지 마라.', mace: '무릎 꿇어라.', leap: '무거운 쪽이 옳다.', flip: '삼 년을 등에 지고 살았다.', hurl: '그렇게 탐나면 받아라.', bars: '녹슬어도 쇠는 쇠다.', rage: '열어 줄 바에는 뜯겠다.', last: '무너져도 문은 문이다.', out: '들어가라. 나올 문은 없다.' };
  return {
    sets: [['crack', 'rush', 'mace', 'leap'], ['flip', 'crack', 'hurl', 'leap'], ['bars']], every: [1.45, 1],
    last: ['slabs', 'drop', 'slabs', 'drop', 'slabs'],
    pats: { crack: arms(crack), rush: ram, mace, leap: arms(jump(2, 2)), drop: jump(1, 1), flip: arms(flip, mace), hurl: arms(hurl, crack), bars, slabs },
    says,
    room(b) { const W = K.W; W.pl = Object.assign({}, W.pl, { mark: 'wall' }); if (!b) { W.pil = []; [[150, 270], [470, 270], [150, 560], [470, 560]].forEach(([x, y]) => rubble(x, y)); shut(); } }, // 바닥에 그려진 성문 대신 여기서 세워 그린다
    tick(e, dt) {
      const P = K.P, W = K.W; P.y = Math.max(P.y, GY + 12); if (!e.fly) e.y = Math.max(e.y, GY + 34);
      if (sc) scene(e, dt); glow += (lit - glow) * Math.min(1, 5 * dt);
      if (slide) { const u = clamp((W.t - slide.t0) / slide.T, 0, 1); e.x = slide.x0 + (slide.x - slide.x0) * u; e.y = slide.y0 + (slide.y - slide.y0) * u; if (u >= 1) slide = null; }
      if (e.act === 'dash' && !e.rg && Math.sin(e.da) < -0.3 && e.y < GY + 38 && e.x > XL - 16 && e.x < XR + 16) { gk += 2; openUp(e, 3, '기절'); quake(13); burst(e.x, GY - 10, '#a89a84', 24, 300); chips(e.x, GY - 40, 16, 260); if (!told) { told = true; say('문에… 금이 갔다고?'); } return; } // 제 성문을 들이받았다
      if (e.act === 'dash') { // 붉은 길 위로만 달린다. 기둥에 비껴 밀려도 길로 되돌리고(그래야 길에 걸친 기둥에 박는다), 벽에 막히면 거기서 멈춘다
        const C = Math.cos(e.da), S = Math.sin(e.da), x = e.x - rail[0], y = e.y - rail[1], k = x * C + y * S, off = Math.abs(x * S - y * C);
        if (off > 4 && (e.x <= 50 || e.x >= 570 || e.y <= GY + 34 || e.y >= 770)) e.wind = 0; else if (off > 0.5) { e.x = rail[0] + C * k; e.y = rail[1] + S * k; }
      }
      if (armed() && e.stun <= 0) D.a += clamp(turnTo(D.a, at(e, P.x, P.y)), -1, 1) * Math.min(1, (e.act ? 0.3 : 1.05) * dt / Math.max(0.01, Math.min(1, Math.abs(turnTo(D.a, at(e, P.x, P.y)))))); // 문짝을 돌리는 것은 느리다. 옆으로 돌면 뚫린다
      if (D && D.s === 'air' && W.t - D.air.t0 > D.air.T + 0.05) { if (D.air.home) { D.s = 'hold'; D.a = at(e, P.x, P.y); quake(5); snd('block'); } else if (!e.act) back(e, 0.3); }
      if (e.stun > 0 && falls.length) falls = falls.filter((f) => f.t0);
      if (e.act || e.stun > 0 || P.dead || e.end === 1) return;
      if (D && D.s === 'flat') back(e, 0.3);
      if (hurt >= 0) { if (W.hits > hurt) rush = 0; hurt = -1; } // 내리꽂힌 문짝에 맞았으면 들이받지 않고 바로 뽑아 간다. 비켜섰을 때만 꾈 수 있다
      if (rush > 0) { e.cd = Math.max(e.cd, 0.3); if ((rest -= dt) <= 0) { rush--; rest = 0.04; charge(e, next(Math.max(54, dash(e)), e.rg ? 0.74 : 0.8)); } } else if (D && D.s === 'up') yank(e);
    },
    hit(e, kind, d) {
      if (sc) return 0.3; if (!e.rg) return e.hp - d < e.max * 0.45 ? clamp((e.hp - e.max * 0.45) / d, 0, 1) : undefined; // 한꺼번에 깎아서 문을 뜯는 장면을 건너뛰지 않게 한다
      if (e.daze > 0) return e.end ? undefined : 1.2; if (!armed() || e.stun > 0 || kind === 'bolt' || kind === 'dog') return undefined;
      if (Math.abs(turnTo(D.a, at(e, K.P.x, K.P.y))) < 1.2) { dent(e, d); return 0.3; } return undefined;
    },
    rage(e) { const W = K.W; rush = 0; sw = slide = null; stuck = 0; lose(); e.act = 'cast'; e.wind = rip(e, 0); says.in = says.rage; W.say = W.ban = null; W.cine = { e: { x: sc.z.x + 40, y: sc.z.y + 10, n: '격노' }, t: 0, T: 2.25 }; }, // 아무 공격도 없는 동안 화면이 성문으로 옮겨 가 뜯는 것을 보여 준다
    end(e) { rush = 0; sw = slide = sc = null; stuck = 0; e.fly = null; e.z = 0; if (D) lose(); wings[0] = 0; lit = 1; flash = K.W.t; quake(14); snd('gate'); },
    crash(e, p) { openT = K.W.t; rush = 0; if (D && p === D.pil) { D.s = 'up'; lose(); e.stun = e.daze = 3.5; snd('urn'); } else { gk++; rubble(p.x, p.y); e.stun = e.daze = 3; } },
    dead(o) { if (o.k === 'boss') { const W = K.W; if (wings[0] || wings[1]) chips(X, 90, 40, 360); burst(X, 80, '#dbe8ff', 30, 340); flash = W.t; W.pil = W.pil.filter((p) => p.s !== 'door'); shut(); } },
    auto() { // 손을 떼고 있을 때: 들이받으려 하면 기둥이나 문짝 뒤로, 문짝을 들고 있으면 등 뒤로 돈다
      const e = boss(), P = K.P; if (!e || !e.aw || e.stun > 0 || e.end || sc) return undefined;
      if (rush > 0 || e.act === 'line') { const p = K.W.pil.filter((q) => dist(q, P) < 150).sort((a, b) => dist(a, P) - dist(b, P))[0]; if (p) { const a = at(e, p.x, p.y); return K.go({ x: p.x + Math.cos(a) * (p.r + 30), y: p.y + Math.sin(a) * (p.r + 30) }, 10); } return undefined; }
      if (!armed() || (K.R.ult || 0) >= 100 || P.sk <= 0 || K.R.hp < K.st.hp * 0.5 || dist(e, P) > 190) return undefined;
      const a = at(e, P.x, P.y), g = turnTo(D.a, a); if (Math.abs(g) > 1.5) return undefined; const s = g >= 0 ? 1 : -1, r = clamp((dist(e, P) - 90) / 50, -1, 1); return [(-Math.sin(a) * s - Math.cos(a) * r * 0.5) / 1.12, (Math.cos(a) * s - Math.sin(a) * r * 0.5) / 1.12];
    },
    floor() {
      const c = K.c, W = K.W, t = W.t; c.drawImage(ROAD, X - 230, GY); if (over) { const g = c.createLinearGradient(0, -40, 0, 62); g.addColorStop(0, '#dfeaff'); g.addColorStop(0.5, '#a9bfe2'); g.addColorStop(1, 'rgba(150,176,220,0)'); c.fillStyle = g; c.fillRect(XL, -40, XR - XL, 102); }
      scars.forEach((s) => { const u = (t - s.t0) / s.T, al = clamp((1 - u) * 3, 0, 1); if (al <= 0) return; c.save(); c.globalAlpha = al;
        if (s.k === 'rub') { el(s.x, s.y + 4, 36, 19, 'rgba(0,0,0,.34)'); box(s.x - 23, s.y - 5, 46, 11, 3, '#332e2c'); s.l.forEach(([x, y, r, v]) => { el(s.x + x, s.y + y + r * 0.35, r, r * 0.62, '#26211f'); el(s.x + x, s.y + y, r, r * 0.62, v < 0.4 ? '#6d635e' : v < 0.75 ? '#585050' : '#7d736c'); }); }
        else if (s.k === 'seam') { c.translate(s.x, s.y); c.rotate(s.a); c.lineJoin = 'round'; path(c, s.l); c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 15; c.stroke(); c.strokeStyle = '#120b09'; c.lineWidth = 6.5; c.stroke(); }
        else if (s.k === 'disc') { c.translate(s.x, s.y); c.rotate(s.a); el(0, 0, 44, 44, 'rgba(0,0,0,.3)'); c.strokeStyle = '#150d0a'; c.lineWidth = 4; for (let i = 0; i < 7; i++) { const a = i * TAU / 7; path(c, [[Math.cos(a) * 12, Math.sin(a) * 12], [Math.cos(a + 0.16) * 40, Math.sin(a + 0.16) * 40], [Math.cos(a - 0.05) * (62 + i % 3 * 9), Math.sin(a - 0.05) * (62 + i % 3 * 9)]]); c.stroke(); } }
        else if (s.k === 'fan') { c.strokeStyle = 'rgba(16,10,8,.7)'; c.lineWidth = 3.5; for (let i = -2; i < 3; i++) { const a = s.a + i * s.h * 0.38; path(c, [[s.x + Math.cos(a) * 46, s.y + Math.sin(a) * 46], [s.x + Math.cos(a + 0.07) * s.R * 0.6, s.y + Math.sin(a + 0.07) * s.R * 0.6], [s.x + Math.cos(a - 0.03) * s.R * 0.92, s.y + Math.sin(a - 0.03) * s.R * 0.92]]); c.stroke(); } }
        else if (s.k === 'box') { path(c, s.l); c.closePath(); c.fillStyle = 'rgba(0,0,0,.2)'; c.fill(); c.strokeStyle = 'rgba(12,8,6,.55)'; c.lineWidth = 3; c.stroke(); }
        else { c.translate(s.x, s.y); c.rotate(s.a); [[-20, -8, 0.3], [4, 7, -0.5], [16, -12, 1.1]].forEach(([x, y, a]) => { c.save(); c.translate(x, y); c.rotate(a); box(-19, -3, 38, 9, 1, '#20150d'); box(-19, -5, 38, 9, 1, '#6a4a30'); box(-4, -5, 7, 9, 1, '#55575f'); c.restore(); }); } c.restore(); });
      falls.forEach((f) => { if (!f.t0) return; const u = (t - f.t0) / 0.65; if (u > 1) return; c.globalAlpha = clamp((1 - u) * 2, 0, 1); c.drawImage(GATE, 0, 0, Math.min(294, f.b - f.a), GH, f.a, GY, f.b - f.a, GH); c.globalAlpha = 1; });
      grates.forEach((q) => { const u = (t - q.t0) / 0.5; if (u > 1) return; c.globalAlpha = clamp((1 - u) * 2, 0, 1); q.l.forEach((v) => { ['#17171a', '#777983'].forEach((col, i) => { c.fillStyle = col; const d = i ? 7 : 11; if (q.up) c.fillRect(v - d, GY, d * 2, GH); else c.fillRect(16, v - d, 588, d * 2); }); }); c.globalAlpha = 1; });
      if (D && D.s === 'flat' && D.fl[0] && !(D.fl[0].from && !D.fl[0].z)) { const q = D.fl[0]; if (!q.from && q.z.t < q.z.T - 0.42) slab(D.M, worn()); } else if (D && D.s === 'flat' && !D.fl.length) slab(D.M, worn());
    },
    props() {
      const l = [{ x: X, y: GY, draw: drawGate }]; if (D && D.s === 'up') l.push({ x: D.x, y: D.y + 2, draw: () => { const u = clamp((K.W.t - D.t1) * 9, 0, 1), k = D.pull && K.W.t - D.pull < 1.2 ? Math.sin(K.W.t * 46) * 3 : 0; el(D.x, D.y + 8, 52, 17, 'rgba(0,0,0,.45)'); stand(D.x + k, D.y + 10, Math.PI / 2 + 0.16, 96, 126 - u * 14, worn(), 7); [-34, -12, 14, 36].forEach((x, i) => el(D.x + x, D.y + 11 + i % 2 * 3, 12, 6.5, i % 2 ? '#6d635e' : '#4c4543')); } }); return l;
    },
    body,
    over() {
      const c = K.c, W = K.W, t = W.t, e = boss(); rocks.forEach((r) => { const u = (t - r.t0) / 0.5; if (u < 0 || u > 1) return; const h = r.h * Math.min(1, u * 7) * Math.min(1, (1 - u) * 2.4); c.fillStyle = r.v < 0.5 ? '#57504d' : '#6d635e'; path(c, [[r.x - r.w, r.y + 3], [r.x + r.k, r.y - h], [r.x + r.w, r.y + 3]]); c.fill(); c.fillStyle = 'rgba(0,0,0,.28)'; path(c, [[r.x + r.w * 0.1, r.y + 3], [r.x + r.k, r.y - h], [r.x + r.w, r.y + 3]]); c.fill(); });
      if (!e) return; const hand = [e.x + Math.cos(e.a) * 22, e.y - 26 - (e.z || 0)];
      if (D && D.s === 'flat') { const q = D.fl[0], p = q ? clamp((q.z.t - q.z.T + 0.42) / 0.42, 0, 1) : 0, M = q && (q.from || p) ? tip(q.M, q.n, q.from + (Math.PI - q.from) * Math.pow(p, q.from ? 2.2 : 1.3)) : D.M, o = mid(M); chain(hand[0], hand[1], o.x, o.y, 26 * (1 - p)); if (q && (q.from || p)) slab(M, worn(), 0, 6); }
      if (D && D.s === 'up') chain(hand[0], hand[1], D.x, D.y - 52, D.pull ? 0 : 34);
      if (D && D.s === 'air') { const q = D.air, u = clamp((t - q.t0) / q.T, 0, 1), x1 = q.home ? e.x : q.tx, y1 = q.home ? e.y - 10 : q.ty, v = q.home ? u * u : u, x = q.x + (x1 - q.x) * v, y = q.y + (y1 - q.y) * v, h = Math.sin(u * Math.PI) * q.h + (q.home ? 0 : u * u > 0.5 ? (1 - u) * 120 : 0); el(x, y + 8, 40, 16, 'rgba(0,0,0,.3)'); chain(hand[0], hand[1], x, y - h - 30, 20); const a = (q.home ? 1 - u : u) * 5 * (q.home ? 0.5 : 1); if (u < 0.8 || q.home) slab(lay(x, y - h - 30, a + Math.PI / 2), worn(), 0, 6); else stand(x, y - h + 10, Math.PI / 2 + 0.16, 96, 126, worn(), 7); }
      falls.forEach((f) => { if (f.t0 || f.z.t < 0) return; const p = clamp((f.z.t - f.z.T + 0.55) / 0.55, 0, 1); if (!p) return; const a = Math.pow(p, 1.7) * Math.PI / 2, top = GH * (Math.sin(a) - Math.cos(a)); c.save(); c.transform(1, 0, 0, -top / GH, f.a, GY + top); c.drawImage(GATE, 0, 0, Math.min(294, f.b - f.a), GH, 0, 0, f.b - f.a, GH); c.fillStyle = `rgba(0,0,0,${0.45 * (1 - p)})`; c.fillRect(0, 0, f.b - f.a, GH); c.restore(); });
    },
    glow() {
      const c = K.c, t = K.W.t; c.globalCompositeOperation = 'lighter'; const halo = (x, y, r, a) => { const g = c.createRadialGradient(x, y, 2, x, y, r); g.addColorStop(0, `rgba(255,160,70,${a})`); g.addColorStop(1, 'rgba(255,120,40,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }; [143, 477].forEach((x, i) => halo(x, 66, 92, 0.34 + Math.sin(t * 9 + i * 2) * 0.05));
      if (over) [1.5, 1.66, 1.84].forEach((v) => { const g = c.createLinearGradient(0, 40, 0, 680); g.addColorStop(0, 'rgba(176,204,255,0)'); g.addColorStop(0.15, 'rgba(176,204,255,.12)'); g.addColorStop(0.5, 'rgba(150,184,246,.06)'); g.addColorStop(1, 'rgba(130,160,230,0)'); c.fillStyle = g; path(c, [[XL, 40], [XR, 40], [XR, GY], [X + 150 * v, 680], [X - 150 * v, 680], [XL, GY]]); c.fill(); }); // 열린 성문으로 드는 빛
      const k = over ? 0 : glow; if (k > 0.02) wings.forEach((on, i) => { if (on) return; const x0 = i ? X : XL; for (let j = 0; j < 5; j++) { const a = x0 + j * 30 + 5, b = x0 + j * 30 + 27, s = (x) => X + (x - X) * 1.75; const g = c.createLinearGradient(0, GY, 0, 660); g.addColorStop(0, `rgba(176,204,255,${0.34 * k})`); g.addColorStop(0.5, `rgba(150,184,246,${0.15 * k})`); g.addColorStop(1, 'rgba(130,160,230,0)'); c.fillStyle = g; path(c, [[a, GY], [b, GY], [s(b), 660], [s(a), 660]]); c.fill(); } }); // 뜯긴 자리로 새어 드는 빛
      const f = t - flash; if (f >= 0 && f < 0.5) { c.fillStyle = `rgba(214,230,255,${(calm ? 0.2 : 0.55) * (1 - f / 0.5)})`; c.fillRect(-60, -120, 740, 1100); } c.globalCompositeOperation = 'source-over';
    },
    see: () => 334 + glow * 96 + (falls.length ? 90 : 0),
    hud(w, y) { if (!D || over) return; const c = K.c, n = 3 - worn(); for (let i = 0; i < 3; i++) { box(w / 2 - 41 + i * 28, y + 23, 26, 7, 2, 'rgba(0,0,0,.75)'); if (i < n) { box(w / 2 - 40 + i * 28, y + 24, 24, 5, 1.5, '#a87a48'); c.fillStyle = '#dcb27a'; c.fillRect(w / 2 - 39 + i * 28, y + 24, 22, 1.5); } } }, // 문짝이 버티는 만큼
  };
};
