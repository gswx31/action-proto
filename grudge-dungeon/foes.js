/* 마왕성 정복기: 지역마다 다른 악마의 생김새. 여기 없는 것(성문의 병졸 넷, 보스, 타락자, 보물 임프)은 field.js 의 beast 가 그린다.
 * 움직임은 걸음(e.ph)이 4π 지날 때마다 처음으로 돌아와야 한다. 졸개는 그 사이를 나눠 그려 둔 그림을 찍기 때문이다(field.js 의 beast).
 * 같은 특성(data.js 의 TR)이라도 지역이 다르면 모습이 다르다. 사람 모양은 fig 에 넘길 옷차림만 적는다. */
'use strict';
const GARB = [
  { eva: { body: '#8e2f1e', skin: '#c24a2c', horn: '#e6d6b0', belt: '#56180f', w: '', eye: '#ffe25a', on: 'tail' } }, // 성문
  { // 피의 예배당
    '': { body: '#5b4038', pad: '#7a5a48', skin: '#b59282', hood: '#4a2a28', belt: '#2b1a18', w: 'spear', wc: '#a9a29a' },
    reg: { body: '#6e1722', skin: '#c9a9a0', hood: '#94202d', belt: '#c9a24a', w: 'staff', wc: '#ff6a5a' },
    boom: { body: '#5e2c18', skin: '#3a201a', hood: '#83391a', eye: '#ffce5a', w: '', on: 'burn' },
    ref: { body: '#3c2c26', pad: '#6e4d36', skin: '#9a7864', hood: '#1e1718', w: 'mace', wc: '#8f867c', on: 'hook' },
    def: { body: '#22242c', pad: '#3c3f4a', skin: '#1a1a20', helm: '#343741', cape: '#5a121c', w: 'sword', wc: '#a8aab4', shield: true, eye: '#ff5a4a' },
    vam: { body: '#2a1e32', skin: '#dccaca', cape: '#8a1424', hair: '#17111a', w: '', eye: '#e2231a', on: 'claw' },
    big: { body: '#8d7d6c', pad: '#b0765f', skin: '#bd806d', belt: '#5a1a14', w: 'axe', wc: '#bdb7ad', on: 'stain' },
  }, { // 마왕의 옥좌
    '': { body: '#651813', pad: '#b88f38', skin: '#76301f', helm: '#cf9f3e', cape: '#841d16', w: 'spear', wc: '#e6c678' },
    def: { body: '#1d1d23', pad: '#383842', skin: '#141418', helm: '#2d2d36', w: 'mace', wc: '#686874', shield: true, eye: '#ffb02a' },
    psn: { body: '#4e1c11', skin: '#b03f20', hood: '#742614', w: 'staff', wc: '#ff8a3a', on: 'fire' },
    big: { body: '#251818', pad: '#472626', skin: '#861e17', hood: '#1f1315', horn: '#cdbd9c', w: 'axe', wc: '#b0aaa2' },
    eva: { body: '#1c1528', skin: '#1c1528', hood: '#130e1c', cape: '#33224a', w: 'dagger', wc: '#b890ff', eye: '#cf7aff', on: 'shade' },
    ref: { body: '#4c4c55', pad: '#82828d', skin: '#933026', horn: '#cdc7bd', w: '', on: 'blade' },
    reg: { body: '#301e44', skin: '#87a372', hood: '#43285f', w: 'staff', wc: '#b874ff', on: 'rune' },
  }, { // 심연
    '': { body: '#3e475a', pad: '#5c6780', skin: '#949eb2', w: 'sword', wc: '#a4b0ca', on: 'blind' },
    ref: { body: '#8f8573', skin: '#ddd4bf', belt: '#5f5748', w: '', on: 'bone' },
    reg: { body: '#171a42', skin: '#6464a6', hood: '#23275e', w: 'staff', wc: '#ffe28a', on: 'star' },
  },
];
// 사람 모양이 아닌 것
const BODY = [{ vam: 'hound', boom: 'slime', psn: 'leech' }, { eva: 'bat', psn: 'cloud' }, { boom: 'lava' }, { eva: 'wraith', big: 'golem', def: 'golem', vam: 'maw', boom: 'bloat', psn: 'arm' }];
// 어둠 속에서 눈이 보이는 자리 [앞쪽, 높이, 사이]. 심연에서만 쓴다
const EYES = { eva: [2, 25, 3], vam: [13, 7, 2], psn: [5, 37, 2.4], boom: [1, 27, 2.2], big: [1, 31, 3], def: [1, 31, 3] };
const SPIT = ['#a5d64a', '#a5d64a', '#ff9a3a', '#a48aff']; // 멀리서 쏘는 것의 빛깔

// 그렸으면 true
function drawFoe(c, e, zi, t, fig, hnd) {
  const tr = e.look != null ? e.look : e.tr[0] || '', cast = e.act === 'cast' && e.wind > 0, kind = e.hunt ? 'hound' : BODY[zi][tr], // 마왕의 사냥개는 어느 지역에서나 사냥개
     g = GARB[zi][tr]; if (!kind && !g) return false;
  const C = (v) => (e.flash > 0 ? '#fff' : v), s = e.r / 12, f = Math.cos(e.a) >= 0 ? 1 : -1, ph = e.ph, TAU = Math.PI * 2;
  const oval = (x, y, a, b, col) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, a, b, 0, 0, TAU); c.fill(); }, box = (x, y, w, h, r, col) => { c.fillStyle = col; c.beginPath(); if (c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h); c.fill(); };
  const poly = (col, ...p) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.fill(); }, line = (col, lw, ...p) => { c.strokeStyle = col; c.lineWidth = lw; c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
  if (kind === 'hound') { hnd(c, e.x, e.y, { s: s * 1.02, f, ph, mv: e.aw && e.stun <= 0 && !e.wind, bite: e.act === 'hit' && e.wind > 0 ? 0.9 : 0, lv: 0, wild: true, t, white: e.flash > 0 }); return true; }
  if (kind) {
    c.save(); c.translate(e.x, e.y); c.scale(s, s);
    if (kind === 'bat') {
      const w = Math.sin(ph * 1.5), y = -19 - Math.abs(w) * 4; oval(0, 9, 11, 4, 'rgba(0,0,0,.34)');
      [-1, 1].forEach((k) => { c.fillStyle = C(k * f > 0 ? '#54203a' : '#43182e'); c.beginPath(); c.moveTo(k * 3, y - 4); c.quadraticCurveTo(k * 16, y - 15 - w * 9, k * 32, y - 5 - w * 14); c.quadraticCurveTo(k * 26, y + 1 - w * 6, k * 24, y + 8 - w * 7); c.quadraticCurveTo(k * 18, y + 1, k * 14, y + 10 - w * 3); c.quadraticCurveTo(k * 9, y + 4, k * 3, y + 7); c.fill(); });
      oval(0, y + 2, 7.5, 9.5, C('#6b2640')); oval(f * 2, y - 8, 7, 6.4, C('#86334f')); poly(C('#86334f'), f * 2 - 6, y - 10, f * 2 - 7, y - 21, f * 2 - 1, y - 13); poly(C('#86334f'), f * 2 + 6, y - 10, f * 2 + 7, y - 21, f * 2 + 1, y - 13); oval(f * 5, y - 9, 1.7, 1.9, '#ffd84a'); oval(f, y - 9, 1.5, 1.8, '#ffd84a'); poly('#f4ece0', f * 2, y - 4, f * 3, y, f * 4, y - 4);
    } else if (kind === 'cloud') {
      oval(0, 9, 14, 5, 'rgba(0,0,0,.34)'); for (let i = 0; i < 7; i++) { const a = i * 0.9 + ph * 0.5; oval(Math.cos(a) * 11, -13 + Math.sin(a) * 8, 10.5, 9, C(i % 2 ? 'rgba(104,138,62,.72)' : 'rgba(78,108,48,.72)')); } oval(0, -13, 12, 10.5, C('#8cab52')); oval(f * 5, -15, 2.6, 3.6, '#15190c'); oval(f * -2, -15, 2.4, 3.4, '#15190c'); oval(f * 1.6, -7.5, 4, 2.2, '#15190c');
    } else if (kind === 'slime') { // 유황이 끓는 덩어리
      const on = e.act === 'boom', q = on ? 1.25 + Math.sin(t * 40) * 0.1 : 1 + Math.sin(ph * 1.5) * 0.06; oval(0, 8, 15, 5, 'rgba(0,0,0,.4)'); c.scale(q, on ? q : 2 - q); c.fillStyle = C(on ? '#ffb03a' : '#c98a22'); c.beginPath(); c.moveTo(-15, 6); c.quadraticCurveTo(-16, -16, 0, -18); c.quadraticCurveTo(16, -16, 15, 6); c.quadraticCurveTo(8, 11, 0, 8); c.quadraticCurveTo(-8, 11, -15, 6); c.fill(); oval(-5, -10, 5.4, 4, C('#f0c258')); for (let i = 0; i < 3; i++) { const u = (i * 0.37 + ph / TAU) % 1; oval(-7 + i * 7, 2 - u * 17, 2.6 * (1 - u * 0.4), 2.6 * (1 - u * 0.4), `rgba(255,236,150,${0.75 * (1 - u)})`); } oval(f * 3, -4, 2.3, 3, '#2a1608'); oval(f * 9, -4, 2, 2.8, '#2a1608'); line('#2a1608', 2, f * 3, 2, f * 6, 3.4, f * 9, 2);
    } else if (kind === 'leech') { // 이빨 난 입을 든 거머리
      const up = e.act === 'spit' ? 1 : 0.55 + Math.sin(t * 2.4 + ph) * 0.12; oval(0, 8, 17, 5, 'rgba(0,0,0,.4)'); for (let i = 7; i >= 0; i--) { const u = i / 7, x = (u * 26 - 14) * -f, y = 2 - (1 - u) * (1 - u) * 24 * up + Math.sin(ph * 1.5 + i) * 1.3; oval(x, y, 8.6 - u * 3.6, 7.8 - u * 3.4, C(i % 2 ? '#5f8a2c' : '#4b7024')); if (i && i < 6) oval(x, y - 3.5, 3.6 - u * 2, 1.5, C('#8fbb4c')); }
      const hx = 14 * f, hy = 2 - 24 * up; oval(hx + f * 3, hy, 8.4, 8.2, C('#6b9a33')); oval(hx + f * 5, hy, 5.6, 6, '#2a0f14'); for (let i = 0; i < 8; i++) { const a = i * TAU / 8; poly('#efe6c8', hx + f * 5 + Math.cos(a - 0.3) * 5.4, hy + Math.sin(a - 0.3) * 5.8, hx + f * 5 + Math.cos(a) * 2.2, hy + Math.sin(a) * 2.4, hx + f * 5 + Math.cos(a + 0.3) * 5.4, hy + Math.sin(a + 0.3) * 5.8); }
    } else if (kind === 'lava') {
      const on = e.act === 'boom', q = on ? 1.26 + Math.sin(t * 40) * 0.1 : 1 + Math.sin(ph * 1.5) * 0.05, hot = on ? '#ffe28a' : '#ff8a32'; oval(0, 8, 15, 5, 'rgba(0,0,0,.4)'); oval(0, -7, 24, 20, 'rgba(255,110,40,.16)'); c.scale(q, q); oval(0, -6, 14, 13, C('#3a2420')); oval(-4, -11, 6, 4.4, C('#553630'));
      line(C(hot), 2.2, -12, -5, -6, -3, -4, 3, 2, 5); line(C(hot), 2, 3, -18, 1, -12, 6, -8, 12, -9); line(C(hot), 1.7, -4, 3, -8, 5); oval(f * 4, -8, 2.3, 2.7, '#ffe28a'); oval(f * 9.5, -8, 2, 2.6, '#ffe28a');
    } else if (kind === 'wraith') {
      const y = Math.sin(t * 3.2 + ph) * 2.4 - 4, k = Math.sin(t * 6 + ph); oval(0, 9, 10, 3.6, 'rgba(0,0,0,.3)'); oval(0, y - 16, 20, 25, 'rgba(120,110,255,.13)'); c.globalAlpha *= 0.88; c.fillStyle = C('#5a55b4'); c.beginPath(); c.moveTo(-11, y - 12); c.quadraticCurveTo(-13, y - 37, 0, y - 39); c.quadraticCurveTo(13, y - 37, 11, y - 12); c.quadraticCurveTo(14, y - 2, 10 - f * 4, y + 8 + k * 2); c.quadraticCurveTo(6, y, 2 - f * 5, y + 13 - k * 2); c.quadraticCurveTo(-3, y, -9 - f * 4, y + 8 + k * 2); c.quadraticCurveTo(-14, y - 2, -11, y - 12); c.fill();
      c.fillStyle = C('#16143a'); c.beginPath(); c.ellipse(f * 2, y - 26, 7, 8.4, 0, 0, TAU); c.fill(); oval(f * 5, y - 27, 1.8, 2.4, '#e8e4ff'); oval(f * -0.6, y - 27, 1.7, 2.3, '#e8e4ff'); line(C('#726cd0'), 4.4, f * 7, y - 14, f * 17, y - 13 + k * 2, f * 22, y - 9 + k * 3); line(C('#4a459c'), 4, f * -4, y - 13, f * 9, y - 7 + k * 2);
    } else if (kind === 'golem') {
      const b = e.aw ? Math.sin(ph) * 3.4 : 0, big = tr === 'big', a = C(big ? '#4b4678' : '#5a6072'), d = C(big ? '#37335c' : '#434858'), l = C(big ? '#6f68ac' : '#7b8398'), hit = e.act === 'slam' || e.act === 'hit' || cast ? -15 : 0; oval(0, 9, 15, 5.5, 'rgba(0,0,0,.42)'); box(-9, -4 + Math.max(0, b) * 0.4, 8, 13 - Math.max(0, b), 2, d); box(2, -4 + Math.max(0, -b) * 0.4, 8, 13 - Math.max(0, -b), 2, d);
      box(-12.5, -27, 25, 25, 5, a); box(-12.5, -27, 25, 8, 4, l); box(f * 2 - 6, -37, 12, 12, 3, a); c.fillStyle = C('#9fe0ff'); c.fillRect(f * 2 - 4 + f, -32.5, 7, 2.6); box(-19, -25 - b + hit, 8, 21, 4, l); box(11, -25 + b + hit, 8, 21, 4, l);
      if (big) { poly(C('#a99cff'), -14, -25, -18, -38, -9, -27); poly(C('#8a7df0'), 14, -25, 19, -41, 8, -27); poly(C('#a99cff'), 7, -27, 9, -36, 3, -27); } else { box(f * 15 - 8, -24, 16, 25, 3, C('#39404f')); box(f * 15 - 5.5, -21, 11, 19, 2, C('#6a7288')); }
    } else if (kind === 'maw') {
      const y = -Math.abs(Math.sin(ph)) * 3, j = 2.4 + Math.abs(Math.sin(t * 5 + ph)) * 2.6; oval(0, 7, 14, 5, 'rgba(0,0,0,.4)'); line(C('#1b1730'), 3.4, -10 * f, y, -19 * f, y - 8, -25 * f, y - 2 + Math.sin(ph) * 5); [-8, -3, 5, 9].forEach((x, i) => line(C('#1b1730'), 3, x, y + 2, x + Math.sin(ph + i * 1.6) * 4, 8)); oval(0, y - 1, 14, 9, C('#262044')); oval(-3 * f, y - 5, 9, 4, C('#3a3264')); oval(12 * f, y - 5, 9, 8.4, C('#262044'));
      c.fillStyle = C('#0a0816'); c.beginPath(); c.ellipse(15 * f, y - 2, 6, j, 0, 0, TAU); c.fill(); for (let i = 0; i < 4; i++) { const x = (11 + i * 2.6) * f; poly('#efe9ff', x - 1.2, y - 2 - j * 0.8, x, y - 1, x + 1.2, y - 2 - j * 0.8); } oval(13 * f, y - 9, 1.9, 1.9, '#d9b0ff');
    } else if (kind === 'bloat') {
      const on = e.act === 'boom', q = on ? 1.24 + Math.sin(t * 40) * 0.1 : 1 + Math.sin(t * 2.6 + ph) * 0.045; oval(0, 9, 15, 5, 'rgba(0,0,0,.4)'); line(C('#5d7088'), 5, -12, -12, -18, -4 + Math.sin(ph) * 3); line(C('#5d7088'), 5, 12, -12, 18, -4 - Math.sin(ph) * 3); oval(0, -6, 14.5 * q, 14.5 * q, C(on ? '#c8a8c0' : '#8ba0b6')); oval(-4, -12, 6, 4, C('#a9bccf')); line(C('#4b5b70'), 1.8, 0, -17, 1, 4); [-13, -8, -3, 2].forEach((y) => line(C('#4b5b70'), 1.5, -3, y, 4, y + 1)); oval(f, -24 * q, 6.4, 6, C('#9db1c5')); oval(f * 3.6, -25 * q, 1.5, 1.7, '#131826'); oval(f * -1, -25 * q, 1.4, 1.7, '#131826'); oval(f * 1.5, -21 * q, 2.4, 1.2, '#131826');
    } else { // 바닥에서 솟은 촉수
      oval(0, 8, 17, 6.5, '#0a0818'); oval(0, 7, 12, 4.4, C('#2a2352')); const aim = e.act === 'spit' ? 11 : 0; let px = 0, py = 6; for (let i = 0; i < 11; i++) { const u = i / 10, x = Math.sin(ph * 0.5 + u * 3.1) * 8 * u + f * u * (4 + aim), y = 7 - u * 43; line(C(i % 2 ? '#3d3378' : '#352c69'), 17 * (1 - u * 0.66), px, py, x, y); if (i > 1 && i < 9) oval(x + f * (6 - u * 4), y, 2.5 - u, 2.1 - u, C('#8f80e6')); px = x; py = y; } oval(px + f, py, 5.5, 5, C('#4d4296')); oval(px + f * 2, py, 2.7, 3, '#ffd84a'); oval(px + f * 2.4, py, 1.1, 2.4, '#0a0818');
    }
    c.restore(); return true;
  }
  const on = g.on, y = e.y, x = e.x, mv = e.aw && e.stun <= 0 && !e.wind;
  const ring = (n, r0, r1, col, lw, spin) => { c.save(); c.translate(x, y - 8 * s); c.rotate(spin); for (let i = 0; i < n; i++) { c.rotate(TAU / n); if (on === 'blade') poly(C(col), r0 * s, -3 * s, r1 * s, 0, r0 * s, 3 * s); else line(C(col), lw, r0 * s, 0, r1 * s, 0); } c.restore(); };
  if (on === 'blade') ring(6, 9, 23, '#c4c4ce', 0, ph * 0.5); if (on === 'bone') ring(10, 8, 20, '#e6ddc8', 3, 0.3); if (on === 'hook') ring(7, 9, 17, '#a59c90', 2.4, 0.2);
  if (on === 'star') { c.save(); c.translate(x - 1.5 * f * s, y - 24 * s); c.rotate(ph * 0.25); for (let i = 0; i < 8; i++) { c.rotate(TAU / 8); line(i % 2 ? 'rgba(255,226,138,.5)' : 'rgba(255,226,138,.9)', 1.8, 12 * s, 0, (i % 2 ? 16 : 20) * s, 0); } c.restore(); }
  if (on === 'burn') oval(x, y - 16 * s, 21 * s, 24 * s, 'rgba(255,120,40,.17)');
  if (on === 'tail') { const k = Math.sin(ph + t * 2) * 4; line(C('#8e2f1e'), 2.8 * s, x - 4 * f * s, y - 1 * s, x - 14 * f * s, y + (1 + k * 0.4) * s, x - 21 * f * s, y + (-9 + k) * s); poly(C('#56180f'), x - 21 * f * s - 4.4 * s, y + (-8 + k) * s, x - 22 * f * s, y + (-16 + k) * s, x - 21 * f * s + 4.4 * s, y + (-8 + k) * s); }
  if (on === 'shade') { c.globalAlpha *= 0.3; fig(c, x - Math.cos(e.a) * 11 * s, y - Math.sin(e.a) * 7 * s, Object.assign({}, g, { s: s * 0.95, a: e.a, sw: 0, side: 1, ph, mv })); c.globalAlpha /= 0.3; }
  fig(c, x, y, Object.assign({ wc: '#8f887f', eye: '#ffb02a' }, g, { s: s * (tr === 'eva' ? 1.14 : 0.97), a: e.a, sw: cast || (e.act === 'hit' && e.wind > 0) ? 0.95 : 0, side: 1, ph, mv, white: e.flash > 0 }));
  const top = y - (mv ? Math.abs(Math.sin(ph)) * 2.4 : 0) * s;
  if (g.hair) { c.save(); c.translate(x, top); c.scale(s, s); c.fillStyle = C(g.hair); c.beginPath(); c.moveTo(-8, -17); c.quadraticCurveTo(-9, -31, 0, -30.5); c.quadraticCurveTo(9, -31, 8, -17); c.quadraticCurveTo(6, -24, f * 1.5, -25.5); c.quadraticCurveTo(-6, -24, -8, -17); c.fill(); c.restore(); }
  if (on === 'claw') [-1, 1].forEach((k) => { const a = e.act === 'hit' ? -9 : Math.sin(ph + k) * 2; line(C('#dccaca'), 2.6 * s, x + k * 8 * s, top - 11 * s, x + (k * 11 + f * 5) * s, top + (-4 + a) * s); });
  if (on === 'burn') for (let i = 0; i < 4; i++) { const k = Math.sin(i * 2 + ph * 2); oval(x + (-6 + i * 4) * s, top + (-30 - (i % 2) * 5 - k * 2) * s, 3.6 * s, (7.5 + k * 2) * s, i % 2 ? '#ffbe4a' : '#ff6a24'); }
  if (on === 'blind') { c.fillStyle = C('#e4e6ee'); c.fillRect(x - 7.4 * s, top - 23.4 * s, 14.8 * s, 4.6 * s); line(C('#e4e6ee'), 2.2 * s, x - f * 7 * s, top - 21 * s, x - f * 13 * s, top - 17 * s); }
  if (on === 'stain') { oval(x - 2 * s, top - 7 * s, 4 * s, 5 * s, 'rgba(120,16,12,.8)'); oval(x + 4 * s, top - 2 * s, 2.6 * s, 3 * s, 'rgba(120,16,12,.8)'); }
  if (on === 'bone') { oval(x - 2.6 * s, top - 21 * s, 2 * s, 2.4 * s, '#191410'); oval(x + 2.6 * s, top - 21 * s, 2 * s, 2.4 * s, '#191410'); }
  if (on === 'fire') for (let i = 0; i < 2; i++) { const a = ph * 0.5 + i * Math.PI, X = x + Math.cos(a) * 18 * s, Y = y + (-16 + Math.sin(a) * 6) * s; oval(X, Y, 6 * s, 6 * s, 'rgba(255,120,40,.35)'); oval(X, Y, 3.4 * s, 3.6 * s, '#ffb44a'); }
  if (on === 'rune') for (let i = 0; i < 3; i++) { const a = ph * 0.5 + i * TAU / 3, X = x + Math.cos(a) * 20 * s, Y = y + (-8 + Math.sin(a) * 4) * s; c.strokeStyle = '#c08aff'; c.lineWidth = 1.8; c.strokeRect(X - 2.6 * s, Y - 2.6 * s, 5.2 * s, 5.2 * s); }
  return true;
}
