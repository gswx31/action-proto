/* 타락한 영웅: 내가 들고 있던 무기로 나를 벤다.
 * 층을 만들 때마다 STYLES(K)를 한 번 부른다(field.js 의 build). 무기 여덟은 저마다 { far: [가까운 끝, 먼 끝], set: 쓰는 차례, 기술…, ult } 이고,
 * 기술은 [닿는 거리, (e) => 걸리는 시간(초)] 이다. 0을 돌려주면 field.js 의 곧게 덤비기(lineUp)가 이어받는다.
 * 그 아래의 on, may, meet, step, body 같은 것은 field.js 가 부른다. 한 명의 형편은 e.gs 에, 든 무기는 e.sy 에 있다.
 * 경고는 어디서나 같다: 첫 박자는 0.7초 + 걸어 나갈 거리 / 165, 뒤따르는 박자는 0.4초 + 거리 / 165보다 짧지 않다. */
'use strict';
const STYLES = (K) => {
  const { TAU, rnd, pick, clamp, at, turnTo, later, hole, wedge, calm } = K, PI = Math.PI, GR = '#5fe0b0', LT = '#d6fff0', DK = '#1d5646';
  const gone = (o) => o.gone || o.hp <= 0, me = (e) => e.k === 'mine', gr = (e) => (me(e) ? Math.max(0, ...e.items.map((q) => q.gr || 0)) : 0), gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const quick = (e) => (me(e) ? (gr(e) > 0 ? 0.86 : 0.95) : 1.08); // 뒤따르는 박자의 빠르기. 마기가 깃든 나는 더 몰아친다
  const next = (e, t, dist) => Math.max(0.4 + dist / 165, t * quick(e)); // 뒤따르는 박자를 보여 주는 시간. dist: 걸어 나갈 거리
  const stay = (e, x, y) => { const o = { x, y, r: e.r, spd: 1, in: true }; K.fit(o); K.fit(o); return o; }; // 그 자리에 설 수 있게 벽, 기둥, 불길에서 떼어 놓은 자리
  const room = () => K.W.bolts.length < 120;
  const put = (e, f, o) => { const z = Object.assign({ t: 0, dmg: e.atk * f, by: e, own: true }, o); K.W.zones.push(z); return z; };
  let who = null, held = 0; const trail = []; let trT = 0; // who: 지금 덤빌 차례인 타락자, trail: 내가 지나온 자리

  /* ---------- 보이는 것 ---------- */
  const vis = (T, draw) => { if (room()) K.W.bolts.push({ k: 'own', t: 0, T, col: GR, draw }); }; // 번쩍하고 사라지는 그림. draw(p: 0에서 1)
  // 내 것과 같은 초승달. a0 꼬리에서 a1 날 끝까지
  function moon(a0, a1, r, thick) {
    const c = K.c, d = a1 - a0, u = Math.min(0.998, Math.abs(d) / TAU), g = c.createConicGradient ? c.createConicGradient(Math.min(a0, a1), 0, 0) : GR; if (g.addColorStop) [[0, 'rgba(95,224,176,0)'], [0.66, GR], [1, '#fff']].forEach(([q, v]) => g.addColorStop((d > 0 ? q : 1 - q) * u, v));
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, a0, a1, d < 0); for (let i = 24; i >= 0; i--) { const q = a0 + d * i / 24, l = r * (1 - thick * Math.sin(PI * Math.pow(i / 24, 1.9))); c.lineTo(Math.cos(q) * l, Math.sin(q) * l); } c.fill();
  }
  const scar = (x, y, r, b, col, lw) => { const c = K.c; c.lineCap = 'round'; c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(b) * r, y + Math.sin(b) * r); c.stroke(); };
  function swipe(e, x, y, a, half, r, big) { // 휘두른 자국과 몸짓
    const s = e.gs; s.side = -s.side; s.sw = 1; s.swA = a; const k = s.side; vis(big ? 0.36 : 0.28, (p) => { const c = K.c, go = Math.min(1, 0.35 + p * 2.4); c.save(); c.translate(x, y - 4); c.rotate(a); c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.min(1, (1 - p) * 1.7) * (r > 130 ? 0.62 : 0.95); moon(-half * k, (-half + 2 * half * go) * k, r, big ? 0.46 : 0.4); if (big) moon(-half * k, (-half + 1.8 * half * go) * k, r * 1.12, 0.1); c.restore(); });
    K.snd('atk', { w: e.sy, n: 0, fin: big });
  }
  const stabV = (x, y, a, l, z) => vis(0.26, (p) => { const c = K.c, x0 = 10 + l * 0.4 * p, g = c.createLinearGradient(x0, 0, l, 0); g.addColorStop(0, 'rgba(95,224,176,0)'); g.addColorStop(0.6, GR); g.addColorStop(1, '#fff'); c.save(); c.translate(x, y - 5); c.rotate(a); c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.min(1, (1 - p) * 1.8); c.fillStyle = g; c.beginPath(); c.moveTo(x0, 0); c.lineTo(l * 0.7, -z); c.lineTo(l, 0); c.lineTo(l * 0.7, z); c.fill(); c.restore(); });
  const cutV = (x, y, x2, y2, T) => { if (room()) K.W.bolts.push({ k: 'cut', x, y: y - 6, x2, y2: y2 - 6, t: 0, T: T || 0.32, col: GR }); };
  const ring = (x, y, r, T, col) => { if (room()) K.W.bolts.push({ k: 'ring', x, y, r, t: 0, T: T || 0.35, col: col || GR }); };
  const fly = (kind, x, y, a, l, T) => vis(T, (p) => { const c = K.c; c.save(); c.translate(x + Math.cos(a) * l * p, y - 5 + Math.sin(a) * l * p); c.rotate(a); c.globalAlpha = Math.min(1, (1 - p) * 4); const g = c.createLinearGradient(-70, 0, 8, 0); g.addColorStop(0, 'rgba(95,224,176,0)'); g.addColorStop(1, 'rgba(160,255,222,.8)'); c.fillStyle = g; c.beginPath(); c.moveTo(-70, 0); c.lineTo(6, -5); c.lineTo(6, 5); c.fill(); if (kind === 'arrow') { scar(-20, 0, 24, 0, LT, 3); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(16, 0); c.lineTo(3, -6); c.lineTo(3, 6); c.fill(); } else K.blade(kind, LT); c.restore(); }); // 날아가는 화살, 단검, 창
  const crack = (x, y, a, l) => { const L = []; for (let i = 0; i <= 9; i++) L.push([l * i / 9, i % 9 ? rnd(-7, 7) : 0]); vis(0.6, (p) => { const c = K.c; c.save(); c.translate(x, y + 4); c.rotate(a); c.globalAlpha = Math.min(1, (1 - p) * 2); c.lineJoin = c.lineCap = 'round'; [[9, '#08110e'], [3.4, p < 0.45 ? LT : '#2c6b57']].forEach(([w, col]) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); L.forEach(([u, v]) => c.lineTo(u, v)); c.stroke(); }); c.restore(); }); }; // 갈라진 땅
  const quakeV = (x, y, r) => { ring(x, y, r, 0.35); const n = 6, b = rnd(0, 1); for (let i = 0; i < n; i++) crack(x, y, b + i * TAU / n, r * rnd(0.8, 1)); K.burst(x, y, '#8fa89c', 12, 230); };
  const smoke = (x, y) => { K.burst(x, y - 8, '#2f7a62', 10, 170); vis(0.34, (p) => { const c = K.c; c.globalAlpha = (1 - p) * 0.6; for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + x, r = 8 + p * 24; K.el(x + Math.cos(a) * r, y - 8 + Math.sin(a) * r * 0.8, 12 * (1 - p * 0.5), 11 * (1 - p * 0.5), i % 2 ? '#3a8f74' : DK); } }); };
  const over = (z, draw) => vis(z.T * 2, (p) => { if (K.W.zones.includes(z)) { K.c.globalAlpha = 1; draw(clamp(z.t / z.T, 0, 1)); } }); // 그 자리가 살아 있는 동안 위에 그린다
  const planted = (x, y, sz, col, t) => { const c = K.c; K.el(x, y + 3, 9, 3.5, 'rgba(0,0,0,.45)'); c.save(); c.translate(x, y - 33 * sz); c.rotate(PI / 2 + 0.16); c.scale(sz, sz); K.blade(t, col); c.restore(); }; // 바닥에 꽂힌 무기

  /* ---------- 몸놀림 ---------- */
  const go = (e, x, y, T, z) => { e.gs.go = { x: e.x, y: e.y, x2: x, y2: y, t: 0, T, z: z || 0 }; };
  const blink = (e, x, y) => { smoke(e.x, e.y); const q = stay(e, x, y); e.x = q.x; e.y = q.y; e.a = at(e, K.P.x, K.P.y); smoke(e.x, e.y); K.snd('dash'); };
  const track = (e, z, rate, lock, step) => { e.gs.tz.push({ z, rate, lock: Math.max(0.25, lock || 0), step: step || 0 }); return z; }; // 힘을 모으는 동안만 나를 따라 돈다. 터지기 0.25초 전에는 멈춘다
  const pose = (e, s) => { e.gs.pose = s; };
  // 부채꼴 베기. step: 이만큼 내디디며 벤다
  function cut(e, T, o) {
    const a = at(e, K.P.x, K.P.y) + (o.off || 0), st = o.step || 0; e.a = a; pose(e, 'back');
    const z = wedge(e, e.x + Math.cos(a) * st, e.y + Math.sin(a) * st, a, o.half, o.r, 0, T, o.f, { fx: (q) => { swipe(e, q.x, q.y, q.a, q.half, q.r, o.big); flash(q); K.quake(o.big ? 9 : 5); } });
    if (o.rate !== 0) track(e, z, o.rate || 0.7, 0.3, st); if (st) later(e, T - 0.1, () => go(e, z.x, z.y, 0.1)); return z;
  }
  const flash = (z) => { if (room()) K.W.bolts.push({ k: 'shape', z, t: 0, T: 0.2, col: GR }); };
  // 곧은 길. end: 떨어질 때 할 일
  const line = (e, a, T, f, o) => put(e, f, Object.assign({ k: 'l', x: e.x, y: e.y, a, len: 300, wd: 14, T }, o));
  function thrust(e, T, o) { // 좁고 긴 찌르기
    const a = at(e, K.P.x, K.P.y); e.a = a; pose(e, 'aim'); const z = line(e, a, T, o.f, { len: o.len, wd: o.wd, end: () => { const s = e.gs; s.sw = 1; s.swA = z.a; s.side = 1; stabV(z.x, z.y, z.a, z.len, z.wd); go(e, ...Object.values(stay(e, e.x + Math.cos(z.a) * 16, e.y + Math.sin(z.a) * 16)).slice(0, 2), 0.08); K.snd('atk', { w: e.sy, n: 0 }); } }); return track(e, z, o.rate || 0.6, 0.28);
  }
  function run(e, x, y, T, f, wd) { // 그 길로 단숨에 가르며 지나간다
    const p = stay(e, x, y), a = at(e, p.x, p.y), x0 = e.x, y0 = e.y, l = Math.hypot(p.x - x0, p.y - y0); e.a = a; pose(e, 'back'); return line(e, a, T, f, { len: l + 14, wd: wd || 21, end: () => { cutV(x0, y0, p.x, p.y, 0.36); go(e, p.x, p.y, 0.11); e.gs.sw = 1; e.gs.swA = a; K.snd('dash'); K.quake(6); } });
  }
  const beyond = (e, p, more, lo, hi) => { const a = at(e, p.x, p.y), l = clamp(gap(e, p) + more, lo, hi); return [e.x + Math.cos(a) * l, e.y + Math.sin(a) * l]; };
  const soul = (x, y, p) => { const c = K.c, h = 6 + p * 26, s = Math.sin(p * 14 + x) * 3; c.globalAlpha = 0.35 + p * 0.6; K.el(x, y - h, 13 + p * 5, 15 + p * 5, 'rgba(95,224,176,.3)'); c.fillStyle = '#bff5e0'; c.beginPath(); c.moveTo(x - 7, y - h); c.quadraticCurveTo(x - 7, y - h - 10, x, y - h - 10); c.quadraticCurveTo(x + 7, y - h - 10, x + 7, y - h); c.quadraticCurveTo(x + 4, y - h + 10, x + s, y - h + 17); c.quadraticCurveTo(x - 4, y - h + 10, x - 7, y - h); c.fill(); K.el(x - 2.6, y - h - 2, 1.5, 2.2, '#04130e'); K.el(x + 2.6, y - h - 2, 1.5, 2.2, '#04130e'); };
  const drop = (kind, x, y, p) => { if (p < 0.62) return; const c = K.c, q = (p - 0.62) / 0.38, h = (1 - q) * 260; c.globalAlpha = Math.min(1, q * 4); const g = c.createLinearGradient(0, y - h - 110, 0, y - h); g.addColorStop(0, 'rgba(95,224,176,0)'); g.addColorStop(1, 'rgba(150,255,218,.75)'); c.fillStyle = g; c.fillRect(x - 4, y - h - 110, 8, 110); c.save(); c.translate(x, y - h - 34); c.rotate(PI / 2); if (kind === 'spear') K.blade('spear', LT); else scar(0, 0, 30, 0, LT, 3); c.restore(); }; // 위에서 떨어지는 창과 화살

  /* ---------- 무기 여덟 ---------- */
  const S = {
    sword: { // 바짝 붙어 세 번 베고, 떨어지면 가르고 지나갔다가 되돌아온다
      far: [36, 62], set: ['three', 'dash', 'three', 'wave'],
      three: [92, (e) => { const b = next(e, 0.74, 45), d = next(e, 0.94, 66); cut(e, 1, { r: 92, half: 0.85, f: 0.9, step: 10 }); later(e, 1.02, () => cut(e, b, { r: 96, half: 0.85, f: 0.9, step: 12 })); later(e, 1.04 + b, () => cut(e, d, { r: 130, half: 1.2, f: 1.2, step: 32, big: true })); return 1.3 + b + d; }],
      dash: [250, (e) => { const b = next(e, 0.7, 26); run(e, ...beyond(e, K.P, 95, 170, 270), 0.95, 1.1); later(e, 1.12, () => run(e, ...beyond(e, K.ahead(0.3), 95, 170, 270), b, 1.1)); return 1.4 + b; }],
      wave: [330, (e) => { const b = next(e, 0.74, 36), one = (p, T) => { const a = at(e, p.x, p.y); e.a = a; pose(e, 'back'); const z = line(e, a, T, 1, { len: 330, wd: 30, end: () => { swipe(e, e.x, e.y, a, 1.1, 60); vis(0.3, (p2) => K.crescent(z.x + Math.cos(a) * 320 * p2, z.y - 4 + Math.sin(a) * 320 * p2, a, 27, GR, Math.min(1, (1 - p2) * 2.5))); } }); }; one(K.P, 1); later(e, 1.05, () => one(K.ahead(0.35), b)); return 1.3 + b; }],
      ult: (e, big) => { // 난무: 내 둘레를 옮겨 다니며 벤다
        const n = big ? 6 : 3, b = next(e, 0.72, 46), a0 = at(K.P, e.x, e.y), sd = e.gs.side; let t = 0.12;
        for (let i = 0; i < n; i++) { const T = i ? b : 1, a = a0 + sd * i * 2.25; later(e, t, () => { blink(e, K.P.x + Math.cos(a) * 58, K.P.y + Math.sin(a) * 58); cut(e, T, { r: 104, half: 0.75, f: 0.85, rate: 0.5 }); }); t += T + 0.02; }
        later(e, t, () => { const r = big ? 124 : 104, z = track(e, put(e, 1.35, { k: 'c', x: e.x, y: e.y, r, T: big ? 1.22 : 1.1, end: () => { swipe(e, e.x, e.y, e.a, PI, r, true); ring(e.x, e.y, r + 20, 0.4, LT); K.quake(12); K.snd('kill'); } }), 0); pose(e, 'back'); return z; }); return t + (big ? 1.5 : 1.35);
      },
    },
    dagger: { // 연기 속에서 등 뒤로
      far: [60, 105], set: ['behind', 'knives', 'hop', 'knives'],
      behind: [260, (e) => { // 내가 섰던 자리를 엑스로 긋는다
        const n = me(e) ? 3 : 2, b = next(e, 0.66, 26); let t = 0; for (let i = 0; i < n; i++) { const T = i ? b : 1; later(e, t, () => {
          const P = K.P, x = P.x, y = P.y, a = P.a + PI + (i ? rnd(-0.5, 0.5) : 0); blink(e, x + Math.cos(a) * 42, y + Math.sin(a) * 42); pose(e, 'back');
          [1, -1].forEach((k) => { const q = e.a + k * PI / 4, L = 84; put(e, 0.95, { k: 'l', x: x - Math.cos(q) * L, y: y - Math.sin(q) * L, a: q, len: L * 2, wd: 12, T, end: () => { cutV(x - Math.cos(q) * L, y - Math.sin(q) * L, x + Math.cos(q) * L, y + Math.sin(q) * L, 0.3); if (k > 0) { e.gs.sw = 1; e.gs.swA = e.a; K.snd('crit'); } } }); });
        }); t += T + 0.1; } return t + 0.15; }],
      knives: [340, (e) => { const b = next(e, 0.6, 36), one = (p, T) => { const a = at(e, p.x, p.y); e.a = a; pose(e, 'aim'); [-0.2, 0, 0.2].forEach((k) => { const z = line(e, a + k, T, 0.8, { len: 400, wd: 9, end: () => { fly('dagger', z.x, z.y, z.a, 380, 0.22); if (!k) { e.gs.sw = 1; e.gs.swA = a; K.snd('crit'); } } }); }); }; one(K.P, 0.95); later(e, 1.03, () => one(K.ahead(0.4), b)); return 1.25 + b; }],
      hop: [300, (e) => { const g = 0.52; [0, 1, 2].forEach((i) => later(e, i * g, () => { const p = i === 1 ? K.ahead(0.6) : K.P, x = p.x, y = p.y; put(e, 1, { k: 'c', x, y, r: 44, T: i ? 0.92 : 1.04, end: () => { blink(e, x, y); e.gs.sw = 1; e.gs.swA = e.a; swipe(e, e.x, e.y, e.a, PI, 46); } }); })); return 2 * g + 1.15; }],
      ult: (e, big) => { // 칼날 폭풍: 금이 하나씩 쌓이다가 한꺼번에 베인다
        const L = big ? 600 : 250; let t = 0.15; (big ? [6, 9] : [5]).forEach((n, r) => { const g = (r ? 0.23 : 0.27) * quick(e), S0 = n * g + 0.74; let a = rnd(0, TAU), last = null; later(e, t, () => smoke(e.x, e.y));
          for (let i = 0; i < n; i++) later(e, t + i * g, () => { const p = i % 2 ? K.ahead(0.5) : K.P, x = p.x, y = p.y; a += rnd(0.7, 1.3); const b = a, z = put(e, 1.1, { k: 'l', x: x - Math.cos(b) * L, y: y - Math.sin(b) * L, a: b, len: L * 2, wd: 12, T: S0 - i * g, end: () => { if (i === n - 1) { blink(e, x + Math.cos(b) * 130, y + Math.sin(b) * 130); e.gs.sw = 1; e.gs.swA = e.a; K.quake(10); K.snd('kill'); } if (!z.slit) cutV(x - Math.cos(b) * L, y - Math.sin(b) * L, x + Math.cos(b) * L, y + Math.sin(b) * L); } }); if (K.W.pen) z.slit = i + 1; pose(e, 'hide'); last = z; K.snd('slit'); }); t += S0 + 0.3; }); return t + 0.1;
      },
    },
    axe: { // 느리고 크다
      far: [42, 70], set: ['chop', 'spin', 'jump'],
      chop: [135, (e) => { // 내려찍은 금이 나를 쫓아 한 번 더 꺾인다
        const a = at(e, K.P.x, K.P.y), x = e.x + Math.cos(a) * 34, y = e.y + Math.sin(a) * 34, l = 215, p = { x: x + Math.cos(a) * l, y: y + Math.sin(a) * l }, b = next(e, 0.72, 24); e.a = a; pose(e, 'up');
        put(e, 1.2, { k: 'c', x, y, r: 44, T: 1.05, end: () => { e.gs.sw = 1; e.gs.swA = a; quakeV(x, y, 44); K.quake(9); K.snd('crash'); } });
        put(e, 1, { k: 'l', x, y, a, len: l, wd: 17, T: 1.34, end: () => { crack(x, y, a, l); K.snd('atk', { w: 'mace', n: 0 }); } });
        later(e, 1.36, () => { const q = at(p, K.P.x, K.P.y), m = clamp(gap(p, K.P) + 90, 150, 300); put(e, 1, { k: 'l', x: p.x, y: p.y, a: q, len: m, wd: 17, T: b, end: () => { crack(p.x, p.y, q, m); K.quake(6); K.snd('crash', { gain: 0.5 }); } }); }); return 1.55 + b; }],
      spin: [100, (e) => { const b = next(e, 0.9, 74), one = (T) => { pose(e, 'back'); put(e, 1.1, { k: 'c', x: e.x, y: e.y, r: 96, T, fol: true, end: () => { swipe(e, e.x, e.y, e.a, PI, 100, true); ring(e.x, e.y, 104, 0.3); K.quake(7); } }); }; one(1.2); later(e, 1.24, () => { const q = stay(e, ...beyond(e, K.P, -34, 0, 70)); go(e, q.x, q.y, 0.2); one(b + 0.2); }); return 1.68 + b; }],
      jump: [300, (e) => { // 뛰어내린 둘레로 한 겹이 더 퍼진다. 파고들면 산다
        const b = next(e, 0.74, 48), z = put(e, 1.25, { k: 'c', x: K.P.x, y: K.P.y, r: 70, T: 1.2, hom: 0.52, end: () => { const s = e.gs; s.fly = null; e.z = 0; e.x = z.x; e.y = z.y; K.fit(e); s.sw = 1; s.swA = e.a; quakeV(z.x, z.y, 70); K.quake(11); K.snd('crash'); put(e, 1, { k: 'r', x: z.x, y: z.y, r1: 66, r2: 156, T: b }); } }); pose(e, 'up'); e.gs.fly = { z, x: e.x, y: e.y }; K.snd('leap'); return 1.35 + b; }],
      ult: (e, big) => { // 피바람: 왼쪽, 오른쪽, 왼쪽을 반달로 휩쓸며 다가온다
        const r = big ? 205 : 155, b = next(e, 1.06, 70); let t = 0.1, sd = e.gs.side;
        for (let i = 0; i < 3; i++) { const T = i ? b : 1.35, k = i % 2 ? -sd : sd; later(e, t, () => { const a = at(e, K.P.x, K.P.y); e.a = a; if (i) { const q = stay(e, ...beyond(e, K.P, -30, 0, 46)); go(e, q.x, q.y, 0.16); } const q = e.gs.go ? { x: e.gs.go.x2, y: e.gs.go.y2 } : e; pose(e, 'back'); wedge(e, q.x, q.y, a + k * PI / 2, PI / 2, r, 0, T, 1.3, { fx: (z) => { e.gs.side = -k; swipe(e, z.x, z.y, z.a, PI / 2, r, true); flash(z); K.quake(11); K.snd('crash', { gain: 0.5 }); } }); }); t += T + 0.02; }
        if (big) { later(e, t, () => S.axe.jump[1](e)); t += 2.15; } return t + 0.2;
      },
    },
    mace: { // 땅을 친다
      far: [34, 60], set: ['blows', 'charge', 'quake'],
      blows: [95, (e) => { const b = next(e, 0.96, 88), d = next(e, 1.12, 116), one = (r, T, f) => { const q = stay(e, ...beyond(e, K.P, 0, 0, 46)), x = q.x, y = q.y; e.a = at(e, K.P.x, K.P.y); pose(e, 'up'); put(e, f, { k: 'c', x, y, r, T, end: () => { e.gs.sw = 1; e.gs.swA = e.a; quakeV(x, y, r); K.quake(4 + r / 14); K.snd('atk', { w: 'mace', n: 0, fin: r > 90 }); K.snd('crash', { gain: r / 130 }); } }); }; one(46, 1.05, 0.9); later(e, 1.07, () => one(76, b, 1)); later(e, 1.09 + b, () => one(108, d, 1.25)); return 1.35 + b + d; }],
      charge: [320, (e) => { const P = K.P; e.again = me(e) ? 1 : 0; K.lineUp(e, P.x - e.x, P.y - e.y, 0.92, { len: 330, v: 560, dm: 1.2, rush: true, ram: true, gap: 0.62 }); return 0; }], // 기둥으로 꾀면 뻗는다
      quake: [160, (e) => { const x = e.x, y = e.y, b = next(e, 0.72, 48); pose(e, 'up'); put(e, 1.2, { k: 'c', x, y, r: 92, T: 1.16, end: () => { e.gs.sw = 1; e.gs.swA = e.a; quakeV(x, y, 92); K.quake(10); K.snd('crash'); } }); put(e, 1, { k: 'r', x, y, r1: 92, r2: 184, t: -0.5, T: 0.66 + b, end: () => { for (let i = 0; i < 9; i++) crack(x + Math.cos(i * TAU / 9) * 95, y + Math.sin(i * TAU / 9) * 95, i * TAU / 9, 84); } }); return 1.45 + b; }],
      ult: (e, big) => { // 대지 붕괴: 여섯 갈래, 다음은 그 사이
        const n = big ? 4 : 2, b = next(e, 0.98, 30), a0 = at(e, K.P.x, K.P.y), l = big ? 470 : 240; let t = 0.1;
        for (let j = 0; j < n; j++) { const T = j ? b : 1.25; later(e, t, () => { pose(e, 'up'); for (let i = 0; i < 6; i++) { const a = a0 + i * TAU / 6 + (j % 2) * TAU / 12, z = line(e, a, T, 1.15, { len: l, wd: 20, end: () => { crack(z.x, z.y, a, l * 0.8); if (!i) { e.gs.sw = 1; e.gs.swA = e.a; K.quake(10); K.snd('crash'); } } }); } }); t += T + 0.04; }
        if (big) { later(e, t, () => { const x = e.x, y = e.y; pose(e, 'up'); put(e, 1.35, { k: 'c', x, y, r: 122, T: 1.2, end: () => { e.gs.sw = 1; e.gs.swA = e.a; quakeV(x, y, 122); K.quake(13); K.snd('crash'); } }); }); t += 1.25; } return t + 0.15;
      },
    },
    spear: { // 창끝 거리를 지킨다. 안쪽이 비어 있다
      far: [92, 126], set: ['thrust', 'sweep', 'throw'],
      thrust: [176, (e) => { const b = next(e, 0.62, 21), d = next(e, 0.56, 21), o = { len: 190, wd: 15, f: 0.9 }; thrust(e, 0.96, o); later(e, 1, () => thrust(e, b, o)); later(e, 1.04 + b, () => thrust(e, d, Object.assign({}, o, { len: 220, f: 1.1 }))); return 1.25 + b + d; }],
      sweep: [135, (e) => { const b = next(e, 0.8, 58), a = at(e, K.P.x, K.P.y); e.a = a; pose(e, 'back'); track(e, wedge(e, e.x, e.y, a, 1.35, 140, 0, 1.08, 1.1, { r0: 56, fx: (z) => { swipe(e, z.x, z.y, z.a, z.half, 140, true); flash(z); K.quake(7); } }), 0.6, 0.35); later(e, 1.12, () => { pose(e, 'up'); put(e, 1, { k: 'c', x: e.x, y: e.y, r: 53, T: b, end: () => { swipe(e, e.x, e.y, e.a, PI, 54); } }); }); return 1.35 + b; }], // 멀리 쓸고, 파고든 것은 자루로 친다
      throw: [330, (e) => { // 물러서며 던지고, 꽂힌 창으로 날아간다
        const a = at(K.P, e.x, e.y), q = stay(e, e.x + Math.cos(a) * 80, e.y + Math.sin(a) * 80), b = next(e, 0.78, 26); go(e, q.x, q.y, 0.24, 24); K.snd('leap');
        later(e, 0.28, () => { const t = stay(e, ...Object.values(K.ahead(0.7))), c0 = at(e, t.x, t.y), l = gap(e, t); e.a = c0; pose(e, 'aim'); line(e, c0, 1, 0.9, { len: l, wd: 9, end: () => { fly('spear', e.x, e.y, c0, l, 0.1); e.gs.bare = true; e.gs.sw = 1; e.gs.swA = c0; } });
          put(e, 1.1, { k: 'c', x: t.x, y: t.y, r: 42, T: 1, end: () => { K.quake(6); K.snd('crit'); vis(b * 2, () => { if (e.gs.bare && !gone(e)) { K.c.globalAlpha = 1; planted(t.x, t.y, 1.3, LT, 'spear'); } }); } });
          later(e, 1.06, () => { const z = run(e, t.x, t.y, b, 1.1, 20), end = z.end; z.end = () => { end(); e.gs.bare = false; quakeV(t.x, t.y, 34); }; }); }); return 1.6 + b; }],
      ult: (e, big) => { // 천벌: 내가 걸은 길에 창이 꽂히고, 창과 창 사이가 이어진다
        let t = 0.1; (big ? [6, 5] : [4]).forEach((n, r) => { const g = (r ? 0.32 : 0.36), T = r ? 0.8 : 0.96, l = []; later(e, t, () => pose(e, 'up'));
          for (let i = 0; i < n; i++) later(e, t + i * g, () => { const p = { x: K.P.x, y: K.P.y }, z = put(e, 0.95, { k: 'c', x: p.x, y: p.y, r: 34, T, end: () => { l.push(p); K.quake(4); K.snd('atk', { w: 'spear', n: 0 }); const end = (n - i) * g + 1.1; vis(end, (k) => { K.c.globalAlpha = Math.min(1, (1 - k) * 8); planted(p.x, p.y, 1.15, LT, 'spear'); }); } }); over(z, (k) => drop('spear', p.x, p.y, k)); });
          later(e, t + (n - 1) * g + T + 0.05, () => { for (let i = 1; i < l.length; i++) { const A = l[i - 1], B = l[i], m = gap(A, B); if (m < 20) continue; put(e, 1.1, { k: 'l', x: A.x, y: A.y, a: at(A, B.x, B.y), len: m, wd: 13, T: 0.92, end: () => { cutV(A.x, A.y, B.x, B.y, 0.4); K.snd('kill'); } }); } });
          t += (n - 1) * g + T + 1.05; }); return t;
      },
    },
    scythe: { // 앞을 쓸고 뒤를 쓸고, 지나온 자리에서 영혼을 일으킨다
      far: [48, 76], set: ['moon', 'souls', 'reap'],
      moon: [112, (e) => { const b = next(e, 0.86, 62), one = (a, T) => { e.a = a; pose(e, 'back'); wedge(e, e.x, e.y, a, PI / 2, 120, 0, T, 1.1, { fx: (z) => { swipe(e, z.x, z.y, z.a, PI / 2, 120, true); flash(z); K.quake(7); } }); }, a0 = at(e, K.P.x, K.P.y); one(a0, 1.2); later(e, 1.23, () => one(a0 + PI, b)); return 1.45 + b; }],
      souls: [340, (e) => { const b = next(e, 0.9, 48), one = (T) => { pose(e, 'up'); const l = [{ x: K.P.x, y: K.P.y }]; for (let i = trail.length - 1; i >= 0 && l.length < 4; i--) if (l.every((q) => gap(q, trail[i]) > 54)) l.push(trail[i]); l.forEach((p, i) => { const z = put(e, 1, { k: 'c', x: p.x, y: p.y, r: 41, T, end: () => { ring(p.x, p.y, 48, 0.35, LT); K.burst(p.x, p.y - 10, '#bff5e0', 9, 220); if (!i) { e.gs.sw = 1; e.gs.swA = e.a; K.snd('crit'); } } }); over(z, (k) => soul(p.x, p.y, k)); }); }; one(1.06); later(e, 1.1, () => one(b)); return 1.3 + b; }],
      reap: [300, (e) => { const b = next(e, 0.8, 60), one = (k, T) => { const P = K.P, a = at(P, e.x, e.y) + k * 1.5; blink(e, P.x + Math.cos(a) * 64, P.y + Math.sin(a) * 64); cut(e, T, { r: 114, half: 0.95, f: 1, rate: 0.5 }); }, k = e.gs.side; one(k, 1.06); later(e, 1.14, () => one(k, b)); return 1.35 + b; }],
      ult: (e, big) => { // 사신 강림: 내가 선 쪽을 통째로 거둔다
        const n = big ? 3 : 2, L = big ? 560 : 230, H = big ? 300 : 105, g = next(e, 0.98, 60); let t = 0.1;
        for (let i = 0; i < n; i++) { later(e, t, () => { const P = K.P, A = K.W.pen || { x: K.W.w / 2, y: K.W.h / 2 }, a = (gap(P, A) < 40 ? rnd(0, TAU) : at(A, P.x, P.y)) + rnd(-0.7, 0.7), u = a + PI / 2, ca = Math.cos(a), sa = Math.sin(a), x = P.x - ca * 52, y = P.y - sa * 52, s = Math.min(L, 300); pose(e, 'up');
          put(e, 1.3, { k: 'l', x: x + ca * H - Math.cos(u) * L, y: y + sa * H - Math.sin(u) * L, a: u, len: L * 2, wd: H, T: i ? g : 1.18, cut: [x - Math.cos(u) * s, y - Math.sin(u) * s, x + Math.cos(u) * s, y + Math.sin(u) * s], end: () => { blink(e, x + ca * 46, y + sa * 46); e.a = a; swipe(e, x, y, a, PI / 2, Math.min(H, 190), true); K.quake(10); } }); K.snd('dusk'); }); t += (i ? g : 1.18) + 0.03; }
        t += 0.2; if (big) { later(e, t, () => S.scythe.souls[1](e)); t += 1.3 + next(e, 0.9, 48); } return t + 0.1;
      },
    },
    bow: { // 거리를 두고 겨눈다
      far: [150, 215], set: ['aim', 'fan', 'quick'],
      aim: [420, (e) => { const n = me(e) ? 2 : 1, b = Math.max(1, 1.02 * quick(e)), one = (T) => { const a = at(e, K.P.x, K.P.y); e.a = a; pose(e, 'aim'); const z = line(e, a, T, 1.3, { len: 560, wd: 12, aim: true, end: () => { e.gs.sw = 1; e.gs.swA = z.a; stabV(z.x, z.y, z.a, 540, 11); fly('arrow', z.x, z.y, z.a, 520, 0.16); K.quake(7); K.snd('atk', { w: 'bow', n: 0 }); K.snd('crit'); } }); track(e, z, 2.8, 0.5); }; one(1.5); if (n > 1) later(e, 1.56, () => one(b)); return n > 1 ? 1.8 + b : 1.7; }],
      fan: [340, (e) => { const b = next(e, 0.8, 16), a = at(e, K.P.x, K.P.y), one = (off, n, T) => { e.a = a; pose(e, 'aim'); for (let i = 0; i < n; i++) { const z = line(e, a + (i - (n - 1) / 2) * 0.32 + off, T, 0.9, { len: 420, wd: 11, end: () => { fly('arrow', z.x, z.y, z.a, 400, 0.2); if (!i) { e.gs.sw = 1; e.gs.swA = a; K.snd('atk', { w: 'bow', n: 0 }); K.snd('crit'); } } }); } }; one(0, 5, 0.98); later(e, 1.02, () => one(0, 4, b)); return 1.2 + b; }], // 다섯 줄, 다음은 그 사이 네 줄
      quick: [340, (e) => { const b = next(e, 0.6, 18), one = (p, T) => { const a = at(e, p.x, p.y); e.a = a; pose(e, 'aim'); const z = line(e, a, T, 0.85, { len: 430, wd: 11, end: () => { e.gs.sw = 1; e.gs.swA = a; fly('arrow', z.x, z.y, a, 410, 0.18); K.snd('atk', { w: 'bow', n: 0 }); } }); }; one(K.P, 0.9); later(e, 0.94, () => one(K.ahead(0.45), b)); later(e, 0.98 + b, () => one(K.ahead(0.45), b)); return 1.15 + b * 2; }],
      ult: (e, big) => { // 화살 폭우: 내가 갈 자리로 비가 옮겨 온다. 그동안 그는 둘레를 달린다
        const n = big ? 10 : 5, g = 0.52; e.gs.free = true; pose(e, 'sky'); for (let i = 0; i < n; i++) later(e, 0.1 + i * g, () => { const p = i % 2 ? K.ahead(0.85) : K.P, x = p.x, y = p.y, z = put(e, 1, { k: 'c', x, y, r: 58, T: i ? 1.02 : 1.1, end: () => { K.snd('atk', { w: 'bow', n: 0 }); K.quake(4); const l = Array.from({ length: 6 }, (q, j) => [x + Math.cos(j * 2.4) * (12 + j * 7), y + Math.sin(j * 2.4) * (12 + j * 7)]); vis(0.7, (k) => { K.c.globalAlpha = Math.min(1, (1 - k) * 2); l.forEach(([u, v]) => { scar(u, v, 20, -PI / 2 + 0.18, LT, 2.4); scar(u + 2, v - 15, 7, -PI / 2 + 0.18, GR, 5); }); }); } }); over(z, (k) => { for (let j = 0; j < 6; j++) drop('arrow', x + Math.cos(j * 2.4) * (12 + j * 7), y + Math.sin(j * 2.4) * (12 + j * 7), k - (j % 3) * 0.04); }); }); return 0.1 + n * g + 0.75;
      },
    },
    staff: { // 멀리서 태우고, 다가서면 사라진다
      far: [135, 195], set: ['fire', 'row', 'fire', 'blink'],
      fire: [360, (e) => { const b = next(e, 0.96, 62); pose(e, 'up'); hole(e, K.P.x, K.P.y, 56, 0, 1.12, 1.15, { own: true, met: true, hom: 0.55, burn: 3 }); later(e, 0.66, () => { const p = K.ahead(0.7); hole(e, p.x, p.y, 56, 0, b + 0.1, 1.05, { own: true, met: true, burn: 3, end: () => { e.gs.sw = 1; e.gs.swA = e.a; } }); }); K.snd('flame', { gain: 0.5 }); return 1 + b; }],
      row: [330, (e) => { const b = next(e, 0.8, 36), one = (p, T) => { const a = at(e, p.x, p.y); e.a = a; pose(e, 'aim'); for (let i = 0; i < 8; i++) { const x = e.x + Math.cos(a) * (48 + i * 41), y = e.y + Math.sin(a) * (48 + i * 41); put(e, 1, { k: 'c', x, y, r: 29, t: -i * 0.085, T, end: () => { if (room()) K.W.bolts.push({ k: 'flare', x, y, r: 30, t: 0, T: 0.42, a: 0, col: '#ff7a2a' }); if (!i) { e.gs.sw = 1; e.gs.swA = a; K.snd('flame'); } } }); } }; one(K.P, 0.96); later(e, 1.05, () => one(K.ahead(0.5), b)); return 1.7 + b; }], // 불기둥이 줄지어 달려온다
      blink: [90, (e) => { const b = next(e, 0.84, 62), x = e.x, y = e.y, a = at(K.P, x, y), P = K.P; let best = null, top = -1; for (let i = 0; i < 12; i++) { const q = stay(e, P.x + Math.cos(a + i * TAU / 12) * 172, P.y + Math.sin(a + i * TAU / 12) * 172), v = gap(q, P) - Math.abs(i > 6 ? 12 - i : i) * 4; if (v > top) { top = v; best = q; } } blink(e, best.x, best.y); pose(e, 'up'); hole(e, x, y, 62, 0, 1.12, 1.1, { own: true, burn: 3 }); later(e, 0.75, () => hole(e, K.P.x, K.P.y, 52, 0, b, 1, { own: true, met: true })); return 0.9 + b; }], // 섰던 자리를 태우고 사라진다
      ult: (e, big) => { // 종말의 불: 바닥을 반씩 번갈아 태운다
        const n = big ? 5 : 3, s = 56, A = K.W.pen || { x: K.P.x, y: K.P.y, r: 165 }, m = Math.ceil(A.r / s / 2), ox = Math.round((K.P.x - A.x) / (2 * s)), oy = Math.round((K.P.y - A.y) / (2 * s)), g = next(e, 0.98, 62); let t = 0.1;
        for (let k = 0; k < n; k++) { later(e, t, () => { pose(e, 'up'); K.snd('flame', { gain: 0.6 }); for (let i = -m; i <= m; i++) for (let j = -m; j <= m; j++) { const x = A.x + i * 2 * s, y = A.y + j * 2 * s; if (Math.abs(i + j + ox + oy + k) % 2 || Math.hypot(x - A.x, y - A.y) > A.r + 30) continue; put(e, 1.1, { k: 'q', x, y, s: s - 1, T: k ? g : 1.12 }); } }); t += (k ? g : 1.12) + 0.02; later(e, t - 0.03, () => { e.gs.sw = 1; e.gs.swA = e.a; K.snd('crash', { gain: 0.4 }); }); }
        t += 0.15; if (big) { later(e, t, () => hole(e, K.P.x, K.P.y, 74, 0, 1.22, 1.35, { own: true, met: true, hom: 0.62, burn: 3 })); t += 1.25; } return t + 0.15;
      },
    },
  };
  for (const k in S) S[k].back = S[k].set.slice().reverse(); // 필살기를 쓴 뒤에는 거꾸로 돈다

  /* ---------- 사람처럼 ---------- */
  const crew = () => K.W.en.filter((o) => o.k === 'ghost' && o.aw && !gone(o));
  // 여럿이면 한 번에 한 명만 덤빈다. 나선 이가 쓰러지면 다음 이가 불빛을 그으며 나선다
  function myTurn(e) {
    if (me(e)) return true; const l = crew(); if (l.length < 2) { who = e; return true; } if (who && !gone(who) && l.includes(who) && !(who.daze > 1 && !who.act)) return who === e;
    const was = who; who = l.filter((o) => o !== was && !(o.stun > 0)).sort((a, b) => gap(a, K.P) - gap(b, K.P))[0] || e; held = 0; if (was && gone(was)) { const o = who; cutV(o.x, o.y + 8, K.P.x, K.P.y + 8, 0.6); ring(o.x, o.y, 70, 0.5, LT); K.snd('ready'); } return who === e;
  }
  const swap = (e) => { if (me(e) || who !== e || ++held < 2) return; held = 0; const l = crew(), i = l.indexOf(e); if (l.length > 1) { who = l[(i + 1) % l.length]; who.gs.p = Math.max(who.gs.p, 0.5); ring(who.x, who.y, 46, 0.4); } };
  // 여기 서면 다치는가. 붉은 자리, 불씨, 함정, 기둥, 벽
  function bad(e, x, y) {
    const W = K.W, q = { x, y, r: e.r }; let n = 0;
    for (const z of W.zones) if (z.dmg && z.t > -0.3 && !z.fol && K.covers(z, x, y, e.r)) { n += 1; break; }
    for (const p of W.pools) if (!p.fire && Math.hypot(p.x - x, p.y - y) < p.r + 8) { n += 0.9; break; }
    for (const t of W.traps) if (trapGap(t, q, t.k === 'saw') < (t.k === 'saw' ? 34 : t.s ? 14 : 2)) { n += t.k === 'saw' || t.s ? 1 : 0.25; break; }
    for (const p of W.pil) if (Math.hypot(p.x - x, p.y - y) < p.r + e.r + 4) { n += 0.8; break; }
    for (const o of W.en) if (o !== e && o.gs && o.aw && Math.hypot(o.x - x, o.y - y) < 46) { n += 0.6; break; }
    if (W.pen ? Math.hypot(x - W.pen.x, y - W.pen.y) > W.pen.r - 40 : x < 58 || y < 78 || x > W.w - 58 || y > W.h - 58) n += 0.75; return n;
  }
  // 걷기: 무기마다의 거리를 지키며 옆으로 돈다. 가끔 멈춰 서서 본다
  function walk(e, dt, lo, hi, run) {
    const s = e.gs, P = K.P, d = gap(e, P) || 1, ux = (P.x - e.x) / d, uy = (P.y - e.y) / d, top = (me(e) ? 165 : 146) * (K.W.rage ? 1.2 : 1);
    if ((s.oT -= dt) <= 0) { s.oT = rnd(0.9, 2.1); if (Math.random() < 0.5) s.os = -s.os; if (!run && Math.random() < 0.24) s.still = rnd(0.35, 0.65); } if (s.still > 0) s.still -= dt;
    if ((s.vT -= dt) <= 0) {
      s.vT = 0.09; const rad = d > hi ? 1 : d < lo ? -1 : 0; let wx = 0, wy = 0; if (rad > 0) [wx, wy] = K.go(P, hi, e); else if (rad < 0) { wx = -ux; wy = -uy; } const tan = run && rad ? 0.15 : s.still > 0 && !rad ? 0 : 0.8; wx -= uy * tan * s.os; wy += ux * tan * s.os;
      const here = bad(e, e.x, e.y); let best = Math.hypot(wx, wy) > 0.1 ? -0.1 : 0.2, bx = 0, by = 0; best -= here * 3; for (let i = 0; i < 16; i++) { const a = i * TAU / 16, x = Math.cos(a), y = Math.sin(a), v = x * wx + y * wy - bad(e, e.x + x * 26, e.y + y * 26) * 2.6 - bad(e, e.x + x * 62, e.y + y * 62) * 1.1; if (v > best) { best = v; bx = x; by = y; } }
      if ((bx || by) && (-bx * uy + by * ux) * s.os < -0.3) s.os = -s.os; const v = here >= 0.9 || run || rad > 0 ? 1 : rad < 0 ? 0.86 : 0.6; s.tx = bx * top * v; s.ty = by * top * v;
    }
    const k = Math.min(1, 11 * dt); s.vx += (s.tx - s.vx) * k; s.vy += (s.ty - s.vy) * k; e.x += s.vx * dt; e.y += s.vy * dt; stride(e, Math.hypot(s.vx, s.vy), dt); K.fit(e); face(e, dt, d > 115 ? 9 : 2.6);
  }
  const stride = (e, v, dt) => { e.gs.mv = v > 26; e.ph += dt * (v > 26 ? 4 + v * 0.055 : 3); };
  const face = (e, dt, rate) => { e.a += clamp(turnTo(e.a, at(e, K.P.x, K.P.y)), -rate * dt, rate * dt); };
  const ready = (e) => e.aw && e.gs && !e.act && !e.rl && e.gs.rc <= 0 && !(e.stun > 0) && !gone(e) && (!K.W.pen || e.in);
  // 나처럼 구른다. 구르고 나면 잠깐 빈틈이 난다
  function roll(e) {
    const s = e.gs, a0 = at(K.P, e.x, e.y); let best = a0, low = 9; [0, 0.9, -0.9, 1.6, -1.6, 2.4, -2.4].forEach((q, i) => { const a = a0 + q * s.os, v = bad(e, e.x + Math.cos(a) * 70, e.y + Math.sin(a) * 70) + bad(e, e.x + Math.cos(a) * 125, e.y + Math.sin(a) * 125) + i * 0.08; if (v < low) { low = v; best = a; } });
    e.rl = { t: ROLL.t, a: best }; s.rc = me(e) ? 4 : 8; s.p = Math.min(s.p, 0.2); K.snd('roll'); K.burst(e.x, e.y + 4, '#3a8f74', 6, 120);
  }
  const open = (e, t, n) => { e.stun = e.daze = t; e.op = K.W.t + t; e.opS = n; e.gs.seen = false; };
  function still(e) { const s = e.gs; s.go = s.fly = null; s.tz = []; s.free = s.bare = s.ulting = false; s.pose = ''; e.z = 0; }
  // 움직이던 것을 마저 옮긴다
  function carry(e, dt) {
    const s = e.gs; if (s.fly) { const o = s.fly, u = clamp(o.z.t / o.z.T, 0, 1), k = u * u * (3 - 2 * u); e.x = o.x + (o.z.x - o.x) * k; e.y = o.y + (o.z.y - o.y) * k; e.z = Math.sin(u * PI) * 95; return true; }
    const q = s.go; if (!q) return false; q.t += dt; const u = Math.min(1, q.t / q.T); e.x = q.x + (q.x2 - q.x) * u; e.y = q.y + (q.y2 - q.y) * u; e.z = Math.sin(u * PI) * q.z; if (u >= 1) { s.go = null; e.z = 0; K.fit(e); } return true;
  }
  function begin(e, k) { // 기술 하나를 시작한다
    const s = e.gs, q = S[e.sy][k]; still(e); s.nx = ''; s.w = 0; s.n++; s.mv = false; s.on = true; e.a = at(e, K.P.x, K.P.y); K.snd('warn'); const T = q[1](e); if (T) { e.act = 'art'; e.wind = T; } else s.p = rest(e);
  }
  const rest = (e) => (me(e) ? (gr(e) > 0 ? 0.45 : 0.65) : 1.15);
  function burstOut(e) { // 필살기. 나는 화면을 가르는 띠와 함께, 남은 짧게
    const s = e.gs, W = K.W, big = me(e), n = ULT[e.sy][0]; W.zones = W.zones.filter((z) => z.by !== e); W.later = W.later.filter((q) => q.e !== e); W.shots = W.shots.filter((q) => q.by !== e); still(e); s.on = s.ulting = true; s.nx = ''; s.mv = false; e.act = 'art'; e.again = 0;
    for (let i = 0; i < 2; i++) ring(e.x, e.y, 110 + i * 70, 0.6, i ? LT : GR); K.snd('ult'); K.buzz([30, 40, 90]); if (big) { W.cut = { t: 0, T: calm ? 0.2 : 0.6, n, e }; K.freeze(W.cut.T); if (calm) K.title(n, '', GR); } else K.txt(e.x, e.y - 88, n, LT, 22); e.wind = S[e.sy].ult(e, big);
  }
  const due = (e) => { const s = e.gs, h = e.hp / e.max; return s.ulting ? false : s.u === 0 ? h <= 0.5 : s.u === 1 && gr(e) >= 3 && h <= 0.25; };
  function finish(e) {
    const s = e.gs, u = s.ulting; still(e); s.on = false; e.act = ''; e.wind = 0;
    if (u) { s.u++; s.i = -1; s.p = 0.5; const t = me(e) ? 2.5 : 1.5; K.daze(e, t, '탈진'); open(e, t, '탈진'); return; }
    s.p = rest(e); s.bk = S[e.sy].far[0] < 90 ? 0.42 : 0.2; swap(e);
  }
  // 가까운 것부터: 구르기, 으쓱, 필살기, 차례 기다리기, 다음 기술
  function step(e, dt, d) {
    const s = e.gs, P = K.P, W = K.W, Y = S[e.sy]; s.rc -= dt; s.sw = Math.max(0, s.sw - dt * 4.2);
    if (e.sy === 'scythe' && (trT -= dt) <= 0) { trT = 0.16; trail.push({ x: P.x, y: P.y }); if (trail.length > 22) trail.shift(); }
    if (P.dead) { still(e); e.act = ''; e.wind = 0; e.rl = null; s.gl = 1; stride(e, 0, dt); face(e, dt, 4); return; }
    if (s.on && !e.act) { s.on = false; if (s.ulting) s.u++; still(e); s.p = rest(e); } // 기절해서 끊겼다
    if (e.fm.length) { K.aura(e, dt); if (P.dead || gone(e)) return; }
    if (e.rl) { const q = e.rl, v = ROLL.v * (0.55 + 0.9 * q.t / ROLL.t); e.x += Math.cos(q.a) * v * dt; e.y += Math.sin(q.a) * v * dt; K.fit(e); if ((q.t -= dt) <= 0) { e.rl = null; s.vx = s.vy = 0; open(e, 0.5, '빈틈'); } return; }
    if (me(e) && due(e)) return burstOut(e);
    if (e.act === 'art') {
      e.kx = e.ky = 0; const moved = carry(e, dt); s.tz = s.tz.filter((q) => { const z = q.z; if (z.t >= z.T - q.lock || !W.zones.includes(z)) return false; if (q.rate) { const o = { x: z.x - Math.cos(z.a) * q.step, y: z.y - Math.sin(z.a) * q.step }; z.a += clamp(turnTo(z.a, at(o, P.x, P.y)), -q.rate * dt, q.rate * dt); z.x = o.x + Math.cos(z.a) * q.step; z.y = o.y + Math.sin(z.a) * q.step; e.a = z.a; } return true; });
      if (s.free) walk(e, dt, 165, 205, true); else if (!moved) stride(e, 0, dt); if ((e.wind -= dt) <= 0) finish(e); return;
    }
    if (e.act) { if ((e.wind -= dt) <= 0) { e.act = ''; e.wind = 0; } return; }
    // 내 세 번째 공격이 들어올 것 같으면 먼저 구른다
    if (ready(e) && P.n % FIN.n === FIN.n - 1 && P.cd < 0.1 && !P.roll && !P.dash && d < K.reach() + e.r) return roll(e);
    if (s.gl > 0) { s.gl -= dt; if (s.gl > 0.25) { e.x -= Math.cos(e.a) * 62 * dt; e.y -= Math.sin(e.a) * 62 * dt; K.fit(e); } stride(e, s.gl > 0.25 ? 60 : 0, dt); return; } // 나를 맞히고 나면 한 발 물러서서 내려다본다
    if (s.bk > 0) { s.bk -= dt; return walk(e, dt, Y.far[1] + 30, Y.far[1] + 60, true); }
    const mine = myTurn(e); if (mine && due(e)) return burstOut(e);
    if (!mine) return walk(e, dt, 128, 172, false);
    if ((s.p -= dt) > 0) return walk(e, dt, ...Y.far, false);
    if (e.sy === 'staff' && d < 66 && W.t - (s.bT || -9) > 4.5) { s.bT = W.t; return begin(e, 'blink'); } // 곁에 서면 사라진다
    if (e.sy === 'bow' && d < 62 && ready(e)) return roll(e);
    if (d > 330) return walk(e, dt, ...Y.far, true);
    if (!s.nx && s.n % 3 === 2 && !s.sp) { const l = e.fm.filter((k) => K.forms[k]); s.sp = true; if (l.length) { still(e); s.on = true; s.gi = (s.gi || 0) + 1; e.a = at(e, P.x, P.y); K.snd('warn'); s.pose = 'up'; const T = K.forms[l[s.gi % l.length]](e, e.a); if (T) { e.act = 'art'; e.wind = T; } else s.p = rest(e); return; } } // 조합의 공격 방식은 세 번에 한 번만 섞는다
    if (!s.nx) { const l = s.u ? Y.back : Y.set; s.i = (s.i + 1) % l.length; s.nx = l[s.i]; s.w = 0; s.sp = false; }
    if (d <= Y[s.nx][0]) { const k = s.nx; if (k === 'blink') s.bT = W.t; return begin(e, k); }
    if ((s.w += dt) > 1.1) { s.w = 0; s.nx = Y.set.filter((k) => Y[k][0] >= d && k !== 'blink').sort((a, b) => Y[a][0] - Y[b][0])[0] || s.nx; return; } // 못 따라잡으면 먼 데까지 닿는 것으로 바꾼다
    walk(e, dt, 30, Math.min(Y[s.nx][0] - 12, Y.far[1] + 10), true);
  }

  /* ---------- 그리기 ---------- */
  const look = (e) => { const it = e.items.find((q) => q.s === 'w' && q.t === e.sy); return { body: '#2f7a62', pad: '#4fae8c', skin: '#a8f0d6', cape: DK, helm: '#3f9a7c', belt: DK, eye: '#04130e', hand: '#c9fff0', w: e.sy, wc: it ? ['#c9c4bb', '#9fe08a', '#8fbaff', '#d3a2ff', '#ffc060'][it.r] : LT }; };
  function body(e, white) {
    const s = e.gs, c = K.c, W = K.W, f = Math.cos(e.a) >= 0 ? 1 : -1, z = me(e) ? 1.3 : 1.16, L = look(e), act = e.act === 'art', limp = e.stun > 0 && e.daze > 0, wait = act && s.sw <= 0, o = Object.assign(L, { s: z, a: s.sw > 0 ? s.swA : e.a, sw: s.sw, side: s.side, ph: s.mv ? e.ph : W.t * 4, mv: s.mv, white });
    let y = e.y; if (!e.aw) y += Math.sin(W.t * 2.4 + e.ph) * 2 - 3; // 잠든 동안에는 떠 있다
    if (wait) { o.glow = 'rgba(95,224,176,.2)'; o.rest = { back: e.a - 2.1 * s.side, aim: e.a, up: -PI / 2 + f * 0.1, sky: -PI / 2 + f * 0.45 }[s.pose]; if (o.rest == null) delete o.rest; } else if (e.act === 'line' || e.act === 'dash') o.rest = e.a; else if (s.gl > 0) { o.rest = f > 0 ? -2.2 : -0.94; y -= 2; } else if (limp) o.rest = PI / 2 - f * 0.5;
    if (act && s.bare) o.w = '';
    const draw = (x, y2, al) => { c.globalAlpha = al; K.fig(c, x, y2, o); };
    if (e.rl) { const q = e.rl, pr = 1 - q.t / ROLL.t, k = Math.cos(q.a) >= 0 ? 1 : -1; o.sw = 0; o.mv = false; for (let i = 2; i >= 0; i--) { c.save(); c.globalAlpha = [0.95, 0.36, 0.18][i]; c.translate(e.x - Math.cos(q.a) * i * 18, e.y - 11 - Math.sin(q.a) * i * 18); c.rotate(k * (pr - i * 0.1) * TAU); c.scale(0.9, 0.9); c.translate(0, 12); K.fig(c, 0, 0, o); c.restore(); } c.globalAlpha = 1; return; }
    c.globalAlpha = 0.9; K.el(e.x, y - 10, 27 * z * 0.88, 32 * z * 0.88, 'rgba(95,224,176,.13)');
    if (s.go && !s.go.z) { const q = s.go, a = Math.atan2(q.y2 - q.y, q.x2 - q.x), l = Math.hypot(q.x2 - q.x, q.y2 - q.y); if (l > 40) for (let i = 2; i > 0; i--) draw(e.x - Math.cos(a) * i * 20, y - Math.sin(a) * i * 20, i > 1 ? 0.16 : 0.34); }
    if (limp) { c.save(); c.translate(e.x, y + 7); c.rotate(f * (e.stun > 0.55 ? 0.34 : 0.16)); c.scale(1, e.stun > 0.55 ? 0.86 : 0.95); c.translate(-e.x, -y - 7); draw(e.x, y, 0.92); c.restore(); } else draw(e.x, y, act && s.pose === 'hide' ? 0.42 : 0.93); // 지치면 기울어 주저앉는다
    c.globalAlpha = 1;
  }

  /* ---------- field.js 가 부르는 것 ---------- */
  return Object.assign(S, {
    // 무기를 쥐인다. w: 죽을 때 쥐고 있던 무기
    on(e, w) {
      const l = e.items.filter((q) => q.s === 'w' && S[q.t]); e.sy = ((l.find((q) => q.t === w) || l[0] || {}).t) || (S[w] && w) || (me(e) ? 'sword' : pick(Object.keys(WTYPE))); e.pats = e.sy === 'mace' ? ['rush'] : []; e.hp = e.max = e.max * (me(e) ? 3.4 : 2); // 필살기까지 보여 주고 쓰러지게
      e.gs = { i: -1, n: 0, p: 0.7, w: 0, nx: '', os: Math.random() < 0.5 ? 1 : -1, oT: 1, vT: 0, vx: 0, vy: 0, tx: 0, ty: 0, still: 0, rc: 1.5, sw: 0, swA: 0, side: 1, pose: '', u: 0, ulting: false, go: null, fly: null, tz: [], gl: 0, bk: 0, mv: false };
    },
    // 지금 깨어나도 되는가. 다른 일대일이 벌어지는 동안과 보스가 깨어 있는 동안에는 자고 있다
    may: (e) => !me(e) || (!K.W.pen && !K.W.cine && !K.W.en.some((o) => o.k === 'boss' && o.aw && !gone(o))),
    meet(e) {
      const W = K.W; if (!me(e)) { ring(e.x, e.y, 60, 0.5); K.snd('dusk'); W.bolts.push({ k: 'bang', x: e.x, y: e.y - 66, t: 0, T: 0.6, col: GR }); if (W.tomb) W.en.forEach((o) => { if (o.k === 'ghost' && !o.aw) K.wake(o); }); return; } // 타락의 방에서는 셋이 함께 일어난다
      e.in = true; e.gs.p = 1.15; K.penUp(e, GR); const q = W.pen; q.me = true; if (W.en.some((o) => o.k === 'boss' && !gone(o))) { q.x = W.w / 2; q.y = W.h - q.r - 24; K.fit(K.P); K.fit(e); } // 보스가 자는 방에서는 아래쪽에 둘레를 친다
      W.en.forEach((o) => { if (o.k === 'seal' && o.hx != null) { o.hx = o.x; o.hy = o.y; } }); document.body.classList.add('bs'); e.a = at(e, K.P.x, K.P.y);
    },
    step, body, look, roll,
    near: (e) => me(e) && !!K.W.pen,
    // 체력이 내려갈 수 있는 끝: 필살기를 다 보기 전에는 쓰러지지 않는다
    low: (e) => { const s = e.gs, m = e.max, two = gr(e) >= 3; return !me(e) || !e.aw ? -1e12 : s.u === 0 ? m * (s.ulting ? (two ? 0.3 : 0.15) : 0.45) : two && s.u === 1 ? m * (s.ulting ? 0.08 : 0.22) : -1e12; },
    slip: (e) => { if (!e.rl.ok) { e.rl.ok = true; K.txt(e.x, e.y - 50, '회피', '#8ff0cc', 19); ring(e.x, e.y - 6, 44, 0.35); K.snd('dodge', { gain: 0.6 }); } return false; },
    // 맞는 피해에 곱할 몫. 빈틈을 치면 소리와 별로 알린다
    hit: (e) => { const s = e.gs; if (e.daze > 0 && !s.seen) { s.seen = true; if (e.opS !== '탈진' || e.op < K.W.t) K.txt(e.x, e.y - 52, '빈틈', '#ffd84a', 22); K.W.bolts.push({ k: 'star', x: e.x, y: e.y - 14, r: 58, a: rnd(0, TAU), t: 0, T: 0.22, col: '#ffe9a8' }); K.snd('crack'); K.freeze(0.05); } return s.ulting ? 0.55 : 1; },
    wary: (r) => K.W.en.forEach((e) => { if (ready(e) && gap(e, K.P) < r + e.r) roll(e); }), // 내가 스킬이나 필살기를 쓰는 순간
    got: (e) => { e.gs.gl = 0.55; }, // 나를 맞혔다
    // 쓰러졌다: 무기가 먼저 떨어져 바닥에 꽂힌다. 불길은 걷힌다
    fall(e) {
      const W = K.W, x = e.x + Math.cos(e.a) * 14, y = e.y + 6, L = look(e); vis(1.25, (p) => { const t = p * 1.25, c = K.c, k = Math.min(1, t / 0.24), al = Math.min(1, (1 - p) * 5); c.globalAlpha = al; if (k < 1) { c.save(); c.translate(x, y - 33 - Math.sin(k * PI) * 46 - (1 - k) * 12); c.rotate(PI / 2 - (1 - k) * 7); c.scale(1.4, 1.4); K.blade(e.sy, L.wc); c.restore(); } else { const j = Math.sin(t * 60) * Math.max(0, 0.5 - t) * 0.5; c.save(); c.translate(x, y); c.rotate(j); planted(0, 0, 1.4, L.wc, e.sy); c.restore(); } });
      W.later.push({ e: { gone: false, stun: 0 }, t: 0.24, f: () => { K.burst(x, y, '#8fa89c', 9, 130); K.snd('forge', { gain: 0.5 }); } });
      if (!me(e) || !W.pen || !W.pen.me) return; W.pen = null; W.zones = W.zones.filter((z) => z.by !== e); W.shots = W.shots.filter((q) => q.by !== e); W.later = W.later.filter((q) => q.e !== e); W.en.forEach((o) => { if (o !== e) o.cd = Math.max(o.cd, rnd(0.6, 1.4)); });
    },
  });
};
