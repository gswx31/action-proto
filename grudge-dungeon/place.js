/* 마왕성 정복기: 층의 자리. 세 층마다 바뀌는 이름, 바닥, 기둥, 방 모양과 함정의 표와 그림을 모아 둔 파일.
 * 함정이 도는 일과 다치는 일은 field.js 가 한다. */
'use strict';
// 방 모양: w, h 크기, nx, ny 무리를 놓는 칸. hall 넓은 방, lane 긴 길, court 둥근 마당, grove 기둥 숲
const SHAPES = { hall: { w: 900, h: 1260, nx: 3, ny: 4 }, lane: { w: 620, h: 1760, nx: 2, ny: 6 }, court: { w: 1060, h: 1080, nx: 4, ny: 3 }, grove: { w: 900, h: 1260, nx: 3, ny: 4 } };
// 자리: n 이름, m 방 모양(층마다 번갈아), t 바닥 무늬, p 기둥 모양, x 함정, r 길에 깔린 천, c 빛깔 [바탕, 밝은 쪽, 어두운 쪽, 벽, 기둥 머리]
const PLACES = [
  [
    { n: '성문 앞뜰', m: ['court', 'hall'], t: 'dirt', p: 'tree', x: '', c: ['#39311f', '#443b27', '#2a2418', '#3c352c', '#584d3f'] },
    { n: '무너진 성벽', m: ['grove', 'hall'], t: 'brick', p: 'rubble', x: 'spike', c: ['#35302f', '#403a39', '#262221', '#4b4442', '#6a605c'] },
    { n: '병기고', m: ['grove', 'lane'], t: 'plank', p: 'crate', x: 'spike', c: ['#4a3523', '#563e2a', '#342417', '#4f3829', '#7c5b3c'] },
  ], [
    { n: '순례자의 길', m: ['hall', 'lane'], t: 'slab', p: 'tomb', x: 'flame', r: '#5c1f20', c: ['#3c2b2d', '#483436', '#2a1e20', '#5a3032', '#8a5a58'] },
    { n: '지하 묘실', m: ['grove', 'hall'], t: 'brick', p: 'coffin', x: 'flame', c: ['#26342d', '#2f4038', '#1a241f', '#364a41', '#5b7868'] },
    { n: '고해의 회랑', m: ['court', 'lane'], t: 'check', p: 'brazier', x: 'flame', c: ['#47191c', '#2b1113', '#1f0c0e', '#632826', '#94443c'] },
  ], [
    { n: '근위병의 회랑', m: ['hall', 'lane'], t: 'check', p: 'statue', x: 'saw', r: '#6a1d18', c: ['#3e2f1c', '#281e14', '#1c150e', '#574220', '#9c7733'] },
    { n: '처형장', m: ['court', 'grove'], t: 'dirt', p: 'stake', x: 'saw', c: ['#402520', '#4d2d27', '#2c1915', '#573129', '#85483a'] },
    { n: '왕의 보물고', m: ['hall', 'grove'], t: 'slab', p: 'gold', x: 'saw', c: ['#3f3520', '#4d4127', '#2c2515', '#5f4c23', '#b89040'] },
  ], [
    { n: '갈라진 틈', m: ['hall', 'grove'], t: 'rock', p: 'crystal', x: 'vortex', c: ['#22203c', '#2c294d', '#15142c', '#373464', '#7168c4'] },
    { n: '별 무덤', m: ['court', 'lane'], t: 'slab', p: 'tomb', x: 'vortex', r: '#20264e', c: ['#1b2d3d', '#24394c', '#121f2a', '#2d4d66', '#5790b4'] },
    { n: '해 없는 바다', m: ['grove', 'hall'], t: 'wave', p: 'bone', x: 'vortex', c: ['#12313a', '#1a3f49', '#0b2229', '#204d58', '#45949e'] },
  ],
];
// 갈림길의 특별한 방
const ROOMS = {
  arena: { n: '투기장', m: ['court'], t: 'dirt', p: 'stone', x: '', c: ['#4b3a24', '#57452c', '#372a19', '#4d3d2e', '#77614a'] },
  tomb: { n: '타락의 방', m: ['grove'], t: 'slab', p: 'tomb', x: '', c: ['#1d3b34', '#264a41', '#132822', '#2c5a4e', '#4f9a84'] },
  vault: { n: '금고', m: ['hall'], t: 'check', p: 'gold', x: '', c: ['#46391c', '#2f2614', '#221b0e', '#614d22', '#c49a44'] },
  horde: { n: '악마 소굴', m: ['hall'], t: 'rock', p: 'bone', x: '', c: ['#3c1f18', '#48271e', '#28130f', '#522a20', '#86493a'] },
  gild: { n: '황금의 방', m: ['lane'], t: 'slab', p: 'gold', x: '', r: '#6a1d18', c: ['#5e4a1c', '#705a26', '#3d2f10', '#806630', '#e6c060'] },
  dark: { n: '칠흑의 방', m: ['grove'], t: 'brick', p: 'statue', x: '', c: ['#20222e', '#282b39', '#14151d', '#31354a', '#5a6184'] },
  rest: { n: '쉼터', m: ['hall'], t: 'plank', p: 'crate', x: '', mark: 'rest', r: '#6b2f1c', c: ['#5a3f28', '#684a30', '#40291a', '#5f4430', '#8f6a45'] },
  curse: { n: '저주의 방', m: ['hall'], t: 'slab', p: 'crystal', x: '', c: ['#33204a', '#3e2859', '#211432', '#4a2f6a', '#9a62d8'] },
  rage: { n: '광란의 방', m: ['court'], t: 'rock', p: 'bone', x: '', c: ['#4c1512', '#5a1b17', '#2c0a09', '#682420', '#b8483a'] },
};
// 보스 방. mark: 바닥과 안쪽 벽에 그리는 것
const DENS = [
  { n: '성문', t: 'brick', p: 'stone', mark: 'gate', c: ['#322d2c', '#3c3635', '#231f1f', '#463f3d', '#635955'] },
  { n: '대예배당', t: 'slab', p: 'brazier', mark: 'star', c: ['#391f22', '#45272a', '#281517', '#562b2d', '#84403e'] },
  { n: '옥좌', t: 'check', p: 'statue', mark: 'throne', r: '#6a1d18', c: ['#35281a', '#241b13', '#1a130d', '#553f20', '#9c7733'] },
  { n: '해의 무덤', t: 'rock', p: 'crystal', mark: 'sun', c: ['#1d1b34', '#262444', '#121126', '#312e5a', '#675eb4'] },
];
const placeOf = (f, kind) => { const z = Math.floor((f - 1) / 10) % PLACES.length, k = (f - 1) % 10; return k === 9 ? DENS[z] : ROOMS[kind] || PLACES[z][Math.floor(k / 3)]; };

// 함정. 적도 똑같이 다친다. rest 쉬는 시간, warn 알리는 시간, on 도는 시간(초), me 사람이 잃는 체력의 몫, mob, elite 적이 잃는 몫, gap 같은 것에 다시 다치기까지(초)
const TRAP = {
  spike: { n: '가시 바닥', rest: 2.1, warn: 0.7, on: 0.7, me: 0.1, mob: 0.6, elite: 0.12, gap: 0.8 },
  flame: { n: '불 뿜는 석상', rest: 2.3, warn: 0.8, on: 1.3, me: 0.06, mob: 0.4, elite: 0.06, gap: 0.35 },
  saw: { n: '톱날', rest: 0, warn: 0, on: 0, me: 0.1, mob: 0.6, elite: 0.1, gap: 0.7 },
  vortex: { n: '소용돌이', rest: 3.4, warn: 1.9, on: 0.3, me: 0.14, mob: 0.7, elite: 0.14, gap: 0.6 },
};
// 41층부터는 한 층에 두 가지가 섞여 나온다
const trapKinds = (f, pl) => (f > 40 && pl.x !== '' && f % 10 ? Object.keys(TRAP).sort(() => Math.random() - 0.5).slice(0, 2) : pl.x ? [pl.x] : []);
// 함정이 닿는 자리에서 얼마나 떨어져 있는지(점). 안에 있으면 0. live: 톱날이 지금 있는 곳만 볼 때
function trapGap(q, o, live) {
  const dx = o.x - q.x, dy = o.y - q.y;
  if (q.k === 'spike') return Math.max(Math.abs(dx) - q.w / 2, Math.abs(dy) - q.w / 2, 0);
  if (q.k === 'flame') { const a = dx * q.f; return Math.max(-a, a - q.len, Math.abs(dy) - q.w / 2, 0); }
  if (q.k === 'vortex') return Math.max(0, Math.hypot(dx, dy) - q.r);
  if (live) return Math.max(0, Math.hypot(o.x - q.cx, o.y - q.cy) - q.r);
  const a = q.up ? dy : dx, b = q.up ? dx : dy; return Math.max(0, Math.hypot(Math.max(0, Math.abs(a) - q.len / 2), b) - q.r);
}

/* ---------- 바닥 ---------- */
function paintPlace(g, W, L, pl, mk) {
  const R = (a, b) => a + Math.random() * (b - a), w = W.w, h = W.h, oval = (x, y, a, b, col) => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, a, b, 0, 0, Math.PI * 2); g.fill(); };
  const line = (pts, col, lw) => { g.strokeStyle = col; g.lineWidth = lw; g.lineJoin = g.lineCap = 'round'; g.beginPath(); pts.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.stroke(); };
  g.fillStyle = L.g; g.fillRect(0, 0, w, h);
  const tone = () => { const v = Math.random(); return v < 0.18 ? L.d : v < 0.42 ? L.s : L.g; };
  if (pl.t === 'brick') for (let y = 0; y < h; y += 46) for (let x = (y / 46 % 2) * -30; x < w; x += 60) {
    g.fillStyle = L.d; g.fillRect(x, y, 60, 46); g.fillStyle = tone(); g.fillRect(x + 1, y + 1, 58, 44);
    if (Math.random() > 0.9) line([[x + 10, y + 8], [x + 28, y + 24], [x + 22, y + 40]], L.d, 2);
  }
  if (pl.t === 'slab') for (let y = 0; y < h; y += 92) for (let x = 0; x < w; x += 92) {
    g.fillStyle = L.d; g.fillRect(x, y, 92, 92); g.fillStyle = tone(); g.fillRect(x + 2, y + 2, 88, 88); g.fillStyle = 'rgba(255,255,255,.028)'; g.fillRect(x + 2, y + 2, 88, 3);
    const v = Math.random(); if (v < 0.16) { g.save(); g.translate(x + 46, y + 46); g.rotate(Math.PI / 4); g.strokeStyle = L.d; g.lineWidth = 3; g.strokeRect(-20, -20, 40, 40); g.fillStyle = L.d; g.fillRect(-7, -7, 14, 14); g.restore(); } else if (v > 0.86) line([[x + 8, y + R(10, 40)], [x + 34, y + 44], [x + R(50, 80), y + 84]], L.d, 2.2);
  }
  if (pl.t === 'check') for (let y = 0, j = 0; y < h; y += 66, j++) for (let x = 0, i = 0; x < w; x += 66, i++) { g.fillStyle = (i + j) % 2 ? L.g : L.s; g.fillRect(x, y, 66, 66); if (Math.random() < 0.14) { g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(x, y, 66, 66); } if (Math.random() > 0.92) line([[x + 6, y + 12], [x + 30, y + 34], [x + 58, y + R(30, 60)]], L.d, 2); }
  if (pl.t === 'plank') for (let y = 0; y < h; y += 31) for (let x = -R(0, 150); x < w;) { const n = R(130, 230); g.fillStyle = L.d; g.fillRect(x, y, n, 31); g.fillStyle = tone(); g.fillRect(x + 1, y + 1, n - 2, 29); g.fillStyle = 'rgba(0,0,0,.13)'; g.fillRect(x + 8, y + R(7, 12), n - 30, 1.5); g.fillRect(x + 20, y + R(17, 24), n - 50, 1.5); oval(x + 6, y + 8, 1.6, 1.6, L.d); oval(x + 6, y + 23, 1.6, 1.6, L.d); x += n; }
  if (pl.t === 'dirt') {
    for (let i = 0; i < w * h / 5200; i++) oval(R(0, w), R(0, h), R(18, 74), R(10, 34), [L.s, L.d, L.g][i % 3]);
    for (let i = 0; i < w * h / 9000; i++) { const x = R(20, w - 20), y = R(40, h - 20), s = R(2, 5.5); oval(x, y + 1.5, s * 1.1, s * 0.7, 'rgba(0,0,0,.28)'); oval(x, y, s, s * 0.7, L.p); }
    if (pl.p === 'tree') for (let i = 0; i < 90; i++) { const x = R(24, w - 24), y = R(50, h - 24), col = ['#59602f', '#4a5228', '#6b6b36'][i % 3]; for (let j = -2; j < 3; j++) line([[x + j * 2, y], [x + j * 4.4 + R(-1, 1), y - R(7, 14)]], col, 1.8); }
  }
  if (pl.t === 'rock') {
    for (let i = 0; i < w * h / 7000; i++) { const x = R(0, w), y = R(0, h), n = 5 + i % 3, a0 = R(0, 6), r = R(26, 70); g.fillStyle = [L.s, L.d, L.g][i % 3]; g.beginPath(); for (let j = 0; j < n; j++) { const a = a0 + j * Math.PI * 2 / n, q = r * R(0.65, 1); g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q * 0.72); } g.fill(); }
    for (let i = 0; i < w * h / 26000; i++) { let x = R(20, w - 20), y = R(30, h - 30); const pts = [[x, y]]; for (let j = 0; j < 4; j++) { x += R(-40, 40); y += R(8, 34); pts.push([x, y]); } line(pts, L.d, R(2, 4)); }
  }
  if (pl.t === 'wave') { for (let i = 0; i < w * h / 9000; i++) oval(R(0, w), R(0, h), R(40, 120), R(9, 22), [L.s, L.d][i % 2]); for (let y = 30; y < h; y += 27) for (let x = R(-30, 40); x < w; x += R(74, 150)) { g.strokeStyle = 'rgba(150,226,230,.13)'; g.lineWidth = 2; g.beginPath(); g.arc(x, y + R(-5, 5), R(12, 22), Math.PI * 0.18, Math.PI * 0.82); g.stroke(); } }
  const X = w / 2, gold = '#a5803a';
  if (pl.r && (mk === 'lane' || pl.mark)) { g.fillStyle = pl.r; g.fillRect(X - 62, 26, 124, h); g.fillStyle = gold; g.globalAlpha = 0.5; g.fillRect(X - 55, 26, 3, h); g.fillRect(X + 52, 26, 3, h); g.globalAlpha = 1; for (let y = 90; y < h; y += 130) { g.save(); g.translate(X, y); g.rotate(Math.PI / 4); g.globalAlpha = 0.35; g.strokeStyle = gold; g.lineWidth = 3; g.strokeRect(-15, -15, 30, 30); g.restore(); } for (let i = 0; i < 16; i++) oval(X + R(-60, 60), R(40, h), R(5, 18), R(3, 8), 'rgba(0,0,0,.2)'); }
  if (mk === 'court') { const y = h * 0.46; g.globalAlpha = 0.5; [[232, 9], [214, 3], [96, 5]].forEach(([r, lw]) => { g.strokeStyle = L.p; g.lineWidth = lw; g.beginPath(); g.arc(X, y, r, 0, Math.PI * 2); g.stroke(); }); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; line([[X + Math.cos(a) * 100, y + Math.sin(a) * 100], [X + Math.cos(a) * 210, y + Math.sin(a) * 210]], L.p, 2.5); } g.globalAlpha = 1; }
  if (pl.mark === 'gate') { g.fillStyle = L.s; g.fillRect(X - 70, 150, 140, h - 150); for (let y = 150; y < h; y += 46) { g.fillStyle = L.d; g.fillRect(X - 70, y, 140, 2); } g.fillStyle = '#171312'; g.fillRect(X - 128, 10, 256, 150); [-1, 1].forEach((k) => { const x = k < 0 ? X - 118 : X + 3; g.fillStyle = '#4b3424'; g.fillRect(x, 18, 115, 134); for (let i = 1; i < 5; i++) { g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(x + i * 23, 18, 2, 134); } g.fillStyle = '#77706c'; g.fillRect(x, 42, 115, 11); g.fillRect(x, 112, 115, 11); for (let i = 0; i < 5; i++) { oval(x + 12 + i * 23, 47.5, 3, 3, '#2a2726'); oval(x + 12 + i * 23, 117.5, 3, 3, '#2a2726'); } }); oval(X - 13, 86, 8, 10, '#8a8179'); oval(X + 13, 86, 8, 10, '#8a8179'); }
  if (pl.mark === 'star') { const y = 400; g.globalAlpha = 0.62; [[196, 7], [180, 2.5]].forEach(([r, lw]) => { g.strokeStyle = '#a3201c'; g.lineWidth = lw; g.beginPath(); g.arc(X, y, r, 0, Math.PI * 2); g.stroke(); }); const at = (i) => { const a = -Math.PI / 2 + i * Math.PI * 4 / 5; return [X + Math.cos(a) * 180, y + Math.sin(a) * 180]; }; line([0, 1, 2, 3, 4, 5].map(at), '#a3201c', 5); g.globalAlpha = 1; [X - 150, X, X + 150].forEach((x, i) => { g.fillStyle = '#150b0d'; g.beginPath(); g.moveTo(x - 27, 24); g.lineTo(x - 27, 96); g.arc(x, 96, 27, Math.PI, 0, true); g.lineTo(x + 27, 24); g.fill(); ['#8a2432', '#c2803a', '#5a3a86', '#a3303a'].forEach((col, j) => { g.fillStyle = col; g.globalAlpha = 0.8; g.fillRect(x - 22 + (j % 2) * 23, 30 + Math.floor(j / 2) * 34 + i % 2 * 3, 20, 30); }); g.globalAlpha = 1; }); }
  if (pl.mark === 'throne') { g.fillStyle = '#2b2014'; g.fillRect(X - 150, 26, 300, 128); [0, 1, 2].forEach((i) => { g.fillStyle = ['#4a3820', '#584427', '#67502e'][i]; g.fillRect(X - 140 + i * 16, 34, 280 - i * 32, 112 - i * 16); }); g.fillStyle = pl.r; g.fillRect(X - 62, 60, 124, 94); g.fillStyle = '#b48a34'; g.beginPath(); g.moveTo(X - 42, 112); g.lineTo(X - 42, 40); g.lineTo(X - 24, 56); g.lineTo(X, 28); g.lineTo(X + 24, 56); g.lineTo(X + 42, 40); g.lineTo(X + 42, 112); g.fill(); g.fillStyle = '#7c1c18'; g.fillRect(X - 28, 62, 56, 46); g.fillStyle = '#d9ad4e'; g.fillRect(X - 52, 84, 14, 34); g.fillRect(X + 38, 84, 14, 34); oval(X, 50, 6, 6, '#e2453c'); }
  if (pl.mark === 'sun') { const y = 400; for (let i = 0; i < 20; i++) { const a = i * Math.PI / 10, r = i % 2 ? 236 : 270; g.globalAlpha = 0.5; line([[X + Math.cos(a) * 176, y + Math.sin(a) * 176], [X + Math.cos(a) * r, y + Math.sin(a) * r]], '#c8963e', i % 2 ? 4 : 8); } g.globalAlpha = 1; oval(X, y, 168, 168, 'rgba(200,150,62,.5)'); oval(X, y, 156, 156, '#0a0918'); }
}

/* ---------- 기둥 ---------- */
function drawPil(c, o, L, t) {
  const x = o.x, y = o.y, r = o.r, v = o.v || 0, oval = (a, b, rx, ry, col) => { c.fillStyle = col; c.beginPath(); c.ellipse(x + a, y + b, rx, ry, 0, 0, Math.PI * 2); c.fill(); }, box = (a, b, w, h, q, col) => { c.fillStyle = col; c.beginPath(); if (c.roundRect) c.roundRect(x + a, y + b, w, h, q); else c.rect(x + a, y + b, w, h); c.fill(); };
  const poly = (col, ...p) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(x + p[i], y + p[i + 1]); c.fill(); }, line = (col, lw, ...p) => { c.strokeStyle = col; c.lineWidth = lw; c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(x + p[i], y + p[i + 1]); c.stroke(); };
  oval(0, 4, r * 1.18, r * 0.62, 'rgba(0,0,0,.42)'); const s = o.s || 'stone';
  if (s === 'stone') { box(-r, -44, r * 2, 48, 6, L.w); box(-r - 3, -52, r * 2 + 6, 13, 4, L.p); c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(x + r * 0.3, y - 38, r * 0.7, 40); return; }
  if (s === 'tree') {
    const k = v > 0.5 ? 1 : -1, h = 62 + v * 26; line('#2b2119', r * 0.62, 0, 4, k * 3, -h * 0.5, -k * 2, -h * 0.72); line('#4b3a2c', r * 0.4, -r * 0.1, 3, k * 2, -h * 0.5, -k * 3, -h * 0.72);
    line('#2f251c', 5, k * 2, -h * 0.46, k * 22, -h * 0.74, k * 24, -h); line('#2f251c', 4.4, -k * 2, -h * 0.66, -k * 20, -h * 0.9, -k * 19, -h * 1.12); line('#2f251c', 3.2, k * 21, -h * 0.72, k * 36, -h * 0.8); line('#2f251c', 3.4, -k * 2, -h * 0.72, k * 5, -h * 1.1); line('#2f251c', 2.6, -k * 18, -h * 0.88, -k * 32, -h * 0.9); line('#2b2119', 5, -4, 2, -r * 0.9, 7); line('#2b2119', 5, 4, 2, r * 0.9, 6); return;
  }
  if (s === 'rubble') { const k = v > 0.5 ? 1 : -1; box(k > 0 ? -r : 0, -40 - v * 12, r, 45 + v * 12, 3, L.w); box(k > 0 ? -r - 2 : -2, -46 - v * 12, r + 4, 9, 2, L.p); box(k > 0 ? -1 : -r, -22, r, 27, 3, L.d); box(k > 0 ? -2 : -r - 1, -27, r + 3, 8, 2, L.w); oval(k * r * 0.8, 6, 7, 5, L.w); oval(k * r * 1.1, 1, 5, 4, L.p); c.fillStyle = 'rgba(0,0,0,.22)'; c.fillRect(x + (k > 0 ? -r * 0.35 : r * 0.55), y - 36, 2, 30); return; }
  if (s === 'crate') {
    const crate = (a, b, w) => { box(a, b - w, w, w, 2, '#3d2917'); box(a + 2, b - w + 2, w - 4, w - 4, 1, '#7a5632'); c.fillStyle = 'rgba(0,0,0,.22)'; c.fillRect(x + a + w / 3, y + b - w + 3, 1.6, w - 6); c.fillRect(x + a + w * 2 / 3, y + b - w + 3, 1.6, w - 6); line('#4c341d', 3.4, a + 4, b - 4, a + w - 4, b - w + 4); c.strokeStyle = '#553a20'; c.lineWidth = 3; c.strokeRect(x + a + 2, y + b - w + 2, w - 4, w - 4); };
    crate(-r, 6, r * 2); if (v > 0.35) crate(-r * 0.72 + v * 6, 6 - r * 2, r * 1.35); return;
  }
  if (s === 'tomb') { const w = r * 0.84, h = 38 + v * 16; box(-r, -6, r * 2, 11, 3, L.w); c.fillStyle = L.p; c.beginPath(); c.moveTo(x - w, y - 4); c.lineTo(x - w, y - h); c.arc(x, y - h, w, Math.PI, 0); c.lineTo(x + w, y - 4); c.fill(); c.fillStyle = 'rgba(0,0,0,.2)'; c.beginPath(); c.moveTo(x + w * 0.35, y - 4); c.lineTo(x + w * 0.35, y - h - w * 0.9); c.arc(x, y - h, w, -1.2, 0); c.lineTo(x + w, y - 4); c.fill(); line(L.d, 3.4, -w * 0.14, -h + 1, -w * 0.14, -h + 24); line(L.d, 3.4, -w * 0.5, -h + 8, w * 0.22, -h + 8); return; }
  if (s === 'coffin') { const w = r * 0.86, h = 62; poly('#1c2521', -w * 0.72, 5, -w, -h * 0.66, -w * 0.52, -h, w * 0.52, -h, w, -h * 0.66, w * 0.72, 5); poly(L.p, -w * 0.58, 1, -w * 0.84, -h * 0.65, -w * 0.44, -h + 4, w * 0.44, -h + 4, w * 0.84, -h * 0.65, w * 0.58, 1); line('#1c2521', 3.4, 0, -h + 12, 0, -14); line('#1c2521', 3.4, -w * 0.4, -h * 0.66, w * 0.4, -h * 0.66); return; }
  if (s === 'brazier' || s === 'bowl') {
    const k = Math.sin(t * 9 + v * 9), z = r * 0.95; oval(0, -46, 46 + k * 2, 42, 'rgba(255,130,40,.14)'); line('#3c3330', 7, 0, 3, 0, -26); line('#3c3330', 4, -z * 0.8, 6, 0, -8); line('#3c3330', 4, z * 0.8, 6, 0, -8); poly('#57494a', -z, -36, z, -36, z * 0.55, -22, -z * 0.55, -22); oval(0, -36, z, 5, '#241514');
    oval(-5, -44 - k * 1.5, 6.5, 12 + k * 2, '#d8501e'); oval(6, -43 + k, 5.6, 10 - k * 2, '#e0641f'); oval(0, -47 - k, 6, 14 + k, '#ffa23a'); oval(0, -43, 3, 7, '#ffe9a8'); return;
  }
  if (s === 'statue') { const k = v > 0.5 ? 1 : -1; box(-r, -14, r * 2, 20, 3, L.w); box(-r - 2, -18, r * 2 + 4, 7, 2, L.p); const a = '#8b8271', b = '#645c50'; box(-10, -52, 20, 36, 5, a); box(0, -52, 10, 36, 4, b); oval(-11, -49, 6.5, 6, a); oval(11, -49, 6.5, 6, b); box(-6.5, -68, 13, 17, 5, a); box(-4.5, -62, 9, 3, 1, '#2a2620'); poly(a, -3, -68, 0, -77, 3, -68); line('#a79d88', 4.4, k * 15, -18, k * 15, -62); line('#6b5a34', 4, k * 9, -42, k * 21, -42); return; }
  if (s === 'stake') { const k = v > 0.5 ? 1 : -1; line('#33221a', 11, 0, 4, 0, -74); line('#5d3f2c', 6.5, -1, 3, -1, -73); line('#33221a', 8, -k * 9, -66, k * 30, -66); line('#5d3f2c', 4, -k * 8, -67, k * 29, -67); line('#33221a', 4, 0, -48, k * 18, -64); line('#8a8179', 2, k * 27, -62, k * 27, -44); c.strokeStyle = '#8a8179'; c.lineWidth = 2.6; c.beginPath(); c.arc(x + k * 27, y - 37, 7, 0, Math.PI * 2); c.stroke(); oval(-6, 7, 9, 4, 'rgba(96,12,10,.6)'); return; }
  if (s === 'gold') { const z = r * 1.05; oval(0, -2, z, z * 0.55, '#7d5a18'); oval(0, -7, z * 0.86, z * 0.5, '#b4862a'); oval(-2, -13, z * 0.6, z * 0.4, '#d9a93c'); oval(-3, -18, z * 0.34, z * 0.25, '#f2cd62'); for (let i = 0; i < 7; i++) { const a = i * 2.4 + v * 6, q = z * (0.35 + (i % 3) * 0.24); oval(Math.cos(a) * q, -8 + Math.sin(a) * q * 0.45, 3.6, 2.4, i % 2 ? '#ffe28a' : '#8a6420'); } if (v > 0.45) { box(z * 0.05, -30, z * 0.9, 20, 3, '#5d3a1c'); box(z * 0.02, -37, z * 0.96, 11, 4, '#7c4f26'); box(z * 0.4, -28, 7, 8, 2, '#ffd666'); } else { line('#d6dbe2', 3.4, -z * 0.3, -14, z * 0.35, -44); line('#a5803a', 4, -z * 0.28, -28, z * 0.14, -20); } const q = (t * 0.7 + v) % 1; if (q < 0.25) { const a = 1 - Math.abs(q - 0.125) * 8; line(`rgba(255,255,230,${a})`, 1.8, -8, -22, -2, -22); line(`rgba(255,255,230,${a})`, 1.8, -5, -25, -5, -19); } return; }
  if (s === 'crystal') { const k = 0.5 + Math.sin(t * 1.8 + v * 9) * 0.5; oval(0, -24, r * 1.7, 38, `rgba(130,110,255,${0.08 + k * 0.08})`); const tri = (a, w, h, l) => { poly('#4a42a0', a - w, 3, a + l - w * 0.3, -h, a + l + w * 0.3, -h, a + w, 3); poly('#8f84ec', a - w, 3, a + l - w * 0.3, -h, a + l, -h + 4, a - w * 0.1, 4); }; tri(-r * 0.55, r * 0.34, 32 + v * 10, -7); tri(r * 0.56, r * 0.32, 27 + v * 9, 8); tri(0, r * 0.46, 54 + v * 18, v > 0.5 ? 4 : -4); return; }
  if (s === 'bone') { const k = v > 0.5 ? 1 : -1; for (let i = 0; i < 4; i++) { c.strokeStyle = i % 2 ? '#a89d88' : '#cfc4ad'; c.lineWidth = 6 - i * 0.6; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - k * (r - i * r * 0.5), y + 5); c.quadraticCurveTo(x - k * (r * 1.3 - i * r * 0.5), y - 46 + i * 4, x + k * (r * 0.1 + i * 4), y - 56 + i * 7); c.stroke(); } oval(k * r * 0.5, -1, 9, 7.5, '#cfc4ad'); oval(k * r * 0.5 - 3, -2, 2.2, 2.6, '#1b1614'); oval(k * r * 0.5 + 3.4, -2, 2.2, 2.6, '#1b1614'); return; }
  if (s === 'head') { const f = o.f; box(-r, -48, r * 2, 54, 5, '#3c3634'); box(-r - 2, -54, r * 2 + 4, 10, 3, '#5b524e'); oval(f * 7, -25, 14, 15, '#6d625c'); poly('#6d625c', f * 2, -37, f * 1, -50, f * 9, -39); oval(f * 11, -30, 3, 2.6, o.hot ? '#ffce5a' : '#1a1210'); oval(f * 17, -19, 7, 6.5, o.hot ? '#ff8a2a' : '#1a1210'); if (o.hot) oval(f * 17, -19, 4, 3.6, '#ffe9a8'); }
}

/* ---------- 함정 ---------- */
// q.s: 0 쉼, 1 알림, 2 돎. q.t 남은 시간, q.p 들어선 뒤 지난 몫(0~1)
function drawTrap(c, q, t) {
  const TAU = Math.PI * 2, oval = (x, y, a, b, col) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, a, b, 0, 0, TAU); c.fill(); }, box = (x, y, w, h, r, col) => { c.fillStyle = col; c.beginPath(); if (c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h); c.fill(); };
  if (q.k === 'spike') {
    const s = q.w / 2, up = q.s === 2 ? Math.min(1, q.p * 9) * Math.min(1, (1 - q.p) * 6) : q.s === 1 ? 0.2 : 0; box(q.x - s - 3, q.y - s - 3, q.w + 6, q.w + 6, 4, '#141011'); box(q.x - s, q.y - s, q.w, q.w, 3, q.s === 1 ? (Math.sin(t * 26) > 0 ? '#6a2c24' : '#4a2320') : '#3a3435'); c.strokeStyle = q.s ? '#a8432f' : '#544b4b'; c.lineWidth = 2; c.strokeRect(q.x - s + 4, q.y - s + 4, q.w - 8, q.w - 8);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const x = q.x - s + 17 + i * (q.w - 34) / 3, y = q.y - s + 20 + j * (q.w - 34) / 3; oval(x, y, 6, 3.6, '#0b0808'); if (!up) continue; const h = 27 * up; c.fillStyle = '#8d8780'; c.beginPath(); c.moveTo(x - 4.6, y + 1); c.lineTo(x, y - h); c.lineTo(x + 4.6, y + 1); c.fill(); c.fillStyle = '#e4dfd6'; c.beginPath(); c.moveTo(x - 4.6, y + 1); c.lineTo(x, y - h); c.lineTo(x - 0.6, y + 1); c.fill(); }
    return;
  }
  if (q.k === 'flame') {
    const x0 = q.x + q.f * 22; if (q.s === 0) return; if (q.s === 1) { const p = q.p; c.fillStyle = `rgba(255,90,40,${0.1 + p * 0.12})`; c.fillRect(Math.min(x0, x0 + q.f * (q.len - 22)), q.y - q.w / 2, q.len - 22, q.w); c.fillStyle = 'rgba(255,120,50,.28)'; c.fillRect(Math.min(x0, x0 + q.f * (q.len - 22) * p), q.y - q.w / 2, (q.len - 22) * p, q.w); return; }
    const reach = (q.len - 22) * Math.min(1, q.p * 5), fade = Math.min(1, (1 - q.p) * 6); c.globalAlpha = fade;
    for (let i = 0; i < 15; i++) { const u = ((i / 15 + t * 1.9) % 1), d = u * reach, w = q.w * (0.34 + u * 0.3), k = Math.sin(t * 21 + i * 2.1); oval(x0 + q.f * d, q.y - 4 + k * 4, 18 + u * 13, w, `rgba(${230 + u * 25 | 0},${64 + u * 50 | 0},24,.42)`); }
    for (let i = 0; i < 11; i++) { const u = ((i / 11 + t * 2.3) % 1), d = u * reach * 0.94, k = Math.sin(t * 25 + i * 3.3); oval(x0 + q.f * d, q.y - 5 + k * 4, 12 + u * 8, q.w * (0.2 + u * 0.17), `rgba(255,${190 - u * 70 | 0},${90 - u * 60 | 0},.72)`); } c.globalAlpha = 1; return;
  }
  if (q.k === 'saw') {
    const h = q.len / 2; c.lineCap = 'round'; const a = q.up ? [q.x, q.y - h, q.x, q.y + h] : [q.x - h, q.y, q.x + h, q.y]; [[13, '#151011'], [7, '#4b4243'], [3, '#0b0808']].forEach(([w, col]) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(a[2], a[3]); c.stroke(); });
    c.save(); c.translate(q.cx, q.cy - 5); oval(0, 9, q.r * 1.02, q.r * 0.5, 'rgba(0,0,0,.42)'); c.rotate(t * 13); c.fillStyle = '#9a938c'; c.beginPath(); for (let i = 0; i < 12; i++) { const z = i * TAU / 12; c.lineTo(Math.cos(z) * q.r * 0.8, Math.sin(z) * q.r * 0.8); c.lineTo(Math.cos(z + 0.34) * q.r * 1.14, Math.sin(z + 0.34) * q.r * 1.14); } c.fill(); oval(0, 0, q.r * 0.74, q.r * 0.74, '#c9c3ba'); oval(0, 0, q.r * 0.6, q.r * 0.6, '#837c76'); c.fillStyle = '#5a1512'; c.globalAlpha = 0.5; c.beginPath(); c.arc(0, 0, q.r * 0.96, 0.3, 1.5); c.arc(0, 0, q.r * 0.6, 1.5, 0.3, true); c.fill(); c.globalAlpha = 1; oval(0, 0, 5, 5, '#2b2625'); c.restore(); return;
  }
  // 소용돌이: 끌어당기는 동안 커지고 빨라진다
  const on = q.s === 1, k = on ? 0.4 + q.p * 0.6 : 0.26, a0 = t * (on ? 3 + q.p * 5 : 1.1); oval(q.x, q.y, q.r * (on ? 1 : 0.62), q.r * (on ? 0.9 : 0.56), `rgba(70,50,190,${0.16 * k + 0.05})`);
  for (let j = 0; j < 3; j++) { c.strokeStyle = j ? `rgba(150,130,255,${0.75 * k})` : `rgba(255,210,120,${0.6 * k})`; c.lineWidth = 3.6 - j * 0.7; c.lineCap = 'round'; c.beginPath(); for (let i = 0; i <= 22; i++) { const u = i / 22, a = a0 + j * TAU / 3 + u * 4.4, r = (1 - u) * q.r * (on ? 1 : 0.6); c.lineTo(q.x + Math.cos(a) * r, q.y + Math.sin(a) * r * 0.9); } c.stroke(); }
  oval(q.x, q.y, 11 + k * 9, 10 + k * 8, '#08061a'); if (on) { c.strokeStyle = `rgba(190,170,255,${0.3 + q.p * 0.5})`; c.lineWidth = 2; c.beginPath(); c.ellipse(q.x, q.y, q.r, q.r * 0.9, 0, 0, TAU); c.stroke(); }
}
