/* 마왕 아스카론: 일어나지 않는 왕. 도끼가 떨어지기 직전에 비켜서면 도끼가 바닥에 박혀 뽑히지 않는다.
 * 앉아서는 도끼를 던지고 홀을 반으로 가르고 석상에게 긋게 한다. 절반이 깎이면 일어서서 직접 쫓아온다.
 * 그가 벤 자리는 바닥에 금으로 남는다. 41층부터는 그 금이 다시 벌어진다
 */
'use strict';
RITES[2] = (K) => {
  const { TAU, calm, rnd, ri, pick, chance, clamp, at, turnTo, ahead, later, box, el } = K, PI = Math.PI, X = 310, TY = 196, KY = 259; // X, TY: 왕좌, KY: 앉은 왕
  const GOLD = '#ffce7a', OPEN = 0.36, REST = 12; // OPEN: 떨어지기 몇 초 전까지 버티다 비켜야 박히는지, REST: 다시 박힐 수 있을 때까지(초)
  let me = null, hall = null, posts = [], scars = [], arcs = [], ax = null, fly = null, mv = null, crown = null, gone = null; // ax: 바닥에 꽂힌 도끼, fly: 날아가는 도끼, mv: 뛰어 옮겨 가는 중, gone: 쓰러진 왕
  let split0 = null, rise = -1, step = 0, seat = 1, opened = -99, close = 0, swung = 0, st = { k: '', till: 0 }, aim = PI / 2, told = 0, eyes = null;
  const p = { rx: 40, ry: -30, lx: -19, ly: -64, an: -PI / 2, low: 0, hx: -4, hy: 2 }; // 지금의 자세. 목표 자세로 부드럽게 옮겨 간다
  const be = (k, t, a) => { st = { k, till: K.W.t + t, t0: K.W.t, T: t }; if (a != null) aim = a; }, now = () => (K.W.t < st.till ? st.k : '');
  const quake = (v) => { if (!calm) K.quake(v); };
  const need = (first, d) => (first ? 0.72 : 0.42) + d / 165; // 알려 주는 시간의 바닥: 걸어 나갈 거리로 정한다
  const ease = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, free = (e) => e.end !== 1 && K.W.t - opened > REST;
  const edge = (x, y, a) => { const W = K.W, u = Math.cos(a), v = Math.sin(a), t = Math.min(u > 0 ? (W.w - 20 - x) / u : u < 0 ? (20 - x) / u : 1e4, v > 0 ? (W.h - 20 - y) / v : v < 0 ? (40 - y) / v : 1e4); return [x + u * Math.max(0, t), y + v * Math.max(0, t)]; }; // 그쪽으로 곧게 가면 닿는 벽
  const exit = (bad) => { const W = K.W, P = K.P; if (!bad(P.x, P.y)) return 0; for (let r = 3; r < 540; r += 3) for (let i = 0; i < 32; i++) { const x = P.x + Math.cos(i * TAU / 32) * r, y = P.y + Math.sin(i * TAU / 32) * r; if (x > 28 && x < W.w - 28 && y > 46 && y < W.h - 28 && !bad(x, y) && W.pil.every((p) => Math.hypot(p.x - x, p.y - y) > p.r + 10)) return r; } return 540; }; // 내가 걸어서 벗어날 가장 가까운 거리. 벽과 구석과 석상 곁에서는 길어진다
  const under = (l) => (x, y) => l.some(([x1, y1, x2, y2, wd]) => { const L = Math.hypot(x2 - x1, y2 - y1) || 1, u = (x2 - x1) / L, v = (y2 - y1) / L, al = (x - x1) * u + (y - y1) * v; return al > -4 && al < L + 4 && Math.abs((y - y1) * u - (x - x1) * v) < wd + 5; }); // 그어진 금들(l)에 걸리는가
  const away = (x, y, r) => { const q = inRoom({ x, y }, r * 0.4); return exit((a, b) => Math.hypot(a - q.x, b - q.y) < r + 5); }; // 도끼가 떨어질 자리에서 나갈 거리
  // 금을 하나 더 긋되 나갈 틈이 far 안에 남는 것으로 고른다. mk: 그을 금을 새로 만든다
  const lay = (l, far, mk) => { let best = null, low = 1e9; for (let i = 0; i < 9 && low > far; i++) { const q = mk(i), d = exit(under(l.concat([q.l]))); if (d < low) { low = d; best = q; } } l.push(best.l); return best; };
  const inRoom = (q, m) => { q.x = clamp(q.x, 16 + m, K.W.w - 16 - m); q.y = clamp(q.y, 40 + m, K.W.h - 16 - m); return q; };

  /* ---------- 베는 자리 ---------- */
  function scar(s) { s.t = K.W.t; scars.push(s); if (scars.length > 14) scars.shift(); }
  // 곧은 금 하나. wd: 반너비, o.solo: 소리를 낼지, o.keep: 금을 남기지 않는다
  function slash(e, x1, y1, x2, y2, wd, delay, T, k, o) {
    const L = Math.hypot(x2 - x1, y2 - y1) || 1, v = (y2 - y1) / L, u = (x2 - x1) / L || (v ? 0 : 1), a = Math.atan2(v, u); // 길이가 0이어도 방향은 있어야 한다. 없으면 온 방이 맞는다
    const z = Object.assign({ k: 'f', x: (x1 + x2) / 2, y: (y1 + y2) / 2, t: -delay, T, dmg: e.atk * k, by: e, own: true, l: [x1, y1, x2, y2],
      in: (x, y, m) => { const al = (x - x1) * u + (y - y1) * v; return al > -m * 0.3 && al < L + m * 0.3 && Math.abs((y - y1) * u - (x - x1) * v) < wd + m * 0.35; },
      draw: (q) => {
        const c = K.c, left = (1 - q) * T, hot = left < 0.16; c.save(); c.translate(x1, y1); c.rotate(a); c.fillStyle = `rgba(255,60,40,${0.15 + 0.1 * q})`; c.fillRect(0, -wd, L, wd * 2); c.fillStyle = 'rgba(255,60,40,.26)'; c.fillRect(0, -wd * q, L, wd * 2 * q);
        c.fillStyle = 'rgba(255,110,76,.75)'; c.fillRect(0, -wd, L, 1.6); c.fillRect(0, wd - 1.6, L, 1.6); const g = Math.min(1, (q * T) / 0.16), h = hot ? 3.2 : 1.3; c.fillStyle = hot ? '#fff6dc' : 'rgba(255,214,140,.95)'; c.fillRect(0, -h / 2, L * g, h); if (g < 1) el(L * g, 0, 7, 4, '#fff2c8'); c.restore(); // 금이 먼저 그어지고 둘레가 차오른다
      },
      fx: () => {
        const W = K.W; W.bolts.push({ k: 'cut', x: x1, y: y1 - 4, x2, y2: y2 - 4, t: 0, T: 0.36, col: z.col || GOLD }); if (!z.keep) scar({ l: [x1, y1, x2, y2], a: u, b: v, L });
        for (let i = 1; i < 7; i++) burst1(x1 + u * L * i / 7, y1 + v * L * i / 7); quake(6); if (z.solo !== false) K.snd('kill');
      } }, o);
    K.W.zones.push(z); return z;
  }
  const burst1 = (x, y) => K.burst(x, y, '#ffb45a', 2, 170);
  // 도끼가 떨어질 자리. 금빛 테가 번쩍이는 동안 비켜서면 박힌다
  function drop(e, x, y, r, T, k, o) {
    const q = inRoom({ x, y }, r * 0.4), z = Object.assign({ k: 'f', x: q.x, y: q.y, r, t: 0, T, dmg: e.atk * k, by: e, own: true, axe: true, a: at(e, q.x, q.y),
      in: (x1, y1, m) => Math.hypot(x1 - z.x, y1 - z.y) < r + m * 0.35,
      draw: (u) => {
        const c = K.c, hot = (1 - u) * T < OPEN && free(e); el(z.x, z.y, r, r, 'rgba(255,60,40,.17)'); el(z.x, z.y, r * u, r * u, 'rgba(255,60,40,.27)');
        c.save(); c.translate(z.x, z.y); c.rotate(z.a); c.scale(r / 62, r / 62); c.translate(-52, 0); c.globalAlpha = 0.3 + 0.4 * u; head(c, 'rgba(70,6,4,.9)', 'rgba(255,120,80,.9)', null); c.fillStyle = 'rgba(70,6,4,.9)'; c.fillRect(-6, -3, 48, 6); c.restore(); c.globalAlpha = 1;
        c.strokeStyle = 'rgba(255,90,60,.9)'; c.lineWidth = 2.4; c.beginPath(); c.arc(z.x, z.y, r, 0, TAU); c.stroke();
        if (hot) { c.strokeStyle = '#ffe28a'; c.lineWidth = 6; c.beginPath(); c.arc(z.x, z.y, r, 0, TAU); c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.arc(z.x, z.y, r, 0, TAU); c.stroke(); }
      },
      end: () => {
        ax = { x: z.x, y: z.y, a: at(z, e.x, e.y), t: K.W.t }; fly = null; const out = z.late && !K.P.dead && (K.P.roll || !z.in(K.P.x, K.P.y, K.P.r)); if (out && free(e)) stuck(e, z); else if (z.then) z.then(z);
      },
      fx: () => {
        const W = K.W; W.bolts.push({ k: 'ring', x: z.x, y: z.y, r: r + 16, t: 0, T: 0.34, col: '#ffb27a' }, { k: 'star', x: z.x, y: z.y - 6, r: r * 0.95, a: rnd(0, TAU), t: 0, T: 0.2, col: '#ffe2b0' }); K.burst(z.x, z.y - 4, '#a89a84', 16, 300); K.burst(z.x, z.y - 4, GOLD, 8, 260); scar({ x: z.x, y: z.y, r, s: rnd(0, TAU) }); quake(9); K.snd('crash');
      } }, o);
    K.W.zones.push(z); return z;
  }
  // 도끼가 깊이 박혔다. 왕은 빈손이고, 한동안 크게 다친다
  function stuck(e, z) {
    opened = K.W.t; ax.deep = true; mv = null; K.daze(e, e.rg ? 3.1 : 3.4, e.rg ? '박혔다' : ' '); if (!e.rg) K.txt(z.x, z.y - 84, '박혔다', '#ffe28a', 26); be(e.rg ? 'pull' : 'reach', 3.4, at(e, z.x, z.y)); for (let i = 0; i < 3; i++) K.W.bolts.push({ k: 'ring', x: z.x, y: z.y, r: 60 + i * 40, t: -i * 0.07, T: 0.5, col: '#ffe28a' });
    K.burst(z.x, z.y - 6, '#ffe28a', 18, 300); K.snd('crack'); K.slowly(0.25); K.buzz([30, 30, 60]); if (!told) told = 1;
  }
  // 꽂힌 도끼가 손으로 돌아온다. 돌아오는 길도 벤다
  function recall(e, T = 0.64) { if (!ax) return; const q = ax; q.back = true; be('reach', T + 0.11, at(e, q.x, q.y)); K.snd('slit'); slash(e, q.x, q.y, e.x, e.y - 4, 21, 0, T, 0.95, { keep: true, end: () => { fly = { x0: q.x, y0: q.y, x1: e.x + 32, y1: e.y - 52, t: 0, T: 0.16, h: 0 }; ax = null; } }); }
  // 왕을 지나는 금 한쪽이 통째로 잘린다. sg: 어느 쪽인지
  function halfOf(kx, ky, a, sg, off) {
    const W = K.W, u = Math.cos(a), v = Math.sin(a), f = (q) => sg * ((q[1] - ky) * u - (q[0] - kx) * v) - off, l = [[14, 35], [W.w - 14, 35], [W.w - 14, W.h - 14], [14, W.h - 14]], r = [];
    l.forEach((q, i) => { const n = l[(i + 1) % 4], d = f(q), d2 = f(n); if (d >= 0) r.push(q); if (d * d2 < 0) { const k = d / (d - d2); r.push([q[0] + (n[0] - q[0]) * k, q[1] + (n[1] - q[1]) * k]); } }); return r;
  }
  const shape = (pts) => { const c = K.c; c.beginPath(); pts.forEach((q) => c.lineTo(q[0], q[1])); c.closePath(); };
  function split(e, a, sg, T, o) {
    const kx = e.x, ky = e.y - 4, u = Math.cos(a), v = Math.sin(a), A = edge(kx, ky, a), B = edge(kx, ky, a + PI), pts = halfOf(kx, ky, a, sg, 0), side = (x, y) => sg * ((y - ky) * u - (x - kx) * v);
    K.W.zones.push(Object.assign({ k: 'f', x: kx, y: ky, t: 0, T, dmg: e.atk * 1.3, by: e, own: true, seam: [A, B], in: (x, y, m) => side(x, y) > (m > 14 ? -10 : 0), // 저절로 피할 때는 금에서 조금 더 떨어진다
      draw: (q) => {
        const c = K.c; c.fillStyle = `rgba(255,56,36,${0.21 + 0.1 * q})`; shape(pts); c.fill(); const deep = halfOf(kx, ky, a, sg, (1 - q) * 330); if (deep.length > 2) { shape(deep); c.fillStyle = 'rgba(255,56,36,.17)'; c.fill(); } // 먼 데서부터 금까지 차오른다
        c.lineCap = 'round'; [[11, 'rgba(255,190,90,.28)'], [3.4 + 2 * q, GOLD], [1.6, '#fffbe8']].forEach(([w, col]) => { c.lineWidth = w; c.strokeStyle = col; c.beginPath(); c.moveTo(A[0], A[1]); c.lineTo(B[0], B[1]); c.stroke(); });
      },
      fx: (z) => {
        const W = K.W; W.bolts.push({ k: 'shape', z: { k: 'p', pts, x: z.x, y: z.y }, t: 0, T: 0.18, col: '#ffb27a' }, { k: 'cut', x: B[0], y: B[1], x2: A[0], y2: A[1], t: 0, T: 0.4, col: GOLD }); scar({ l: [B[0], B[1], A[0], A[1]], a: u, b: v, L: Math.hypot(A[0] - B[0], A[1] - B[1]) });
        for (let i = 0; i < 9; i++) { const q = pick(pts), k = rnd(0.2, 0.7); K.burst(kx + (q[0] - kx) * k, ky + (q[1] - ky) * k, '#ff8a4a', 3, 200); } quake(11); K.snd('kill');
      } }, o));
    return side;
  }

  /* ---------- 기술 ---------- */
  const hot = (e) => Math.hypot(K.P.x - e.x, K.P.y - e.y);
  // 앉은 채로 도끼를 던진다. 꽂힌 도끼는 곧게 돌아오고, 그사이에 다음 자리가 벌써 보인다
  function axe(e, q) {
    swung = 0;
    const r = 66, n = 2, T1 = Math.max(need(true, away(K.P.x, K.P.y, r)), 1.28 * q), g = T1 + 0.3;
    for (let i = 0; i < n; i++) later(e, i * g, () => { const T = i ? 1.42 : T1, P = i ? ahead(0.25) : K.P, z = drop(e, P.x, P.y, r, T, 1.25, { then: () => later(e, 0.1, () => recall(e)) }); be('toss', T + 0.1, z.a); z.sent = T * 0.46; K.snd('slit'); });
    return g + 1.42 + 0.1 + 0.68;
  }
  // 홀을 반으로 가른다. 앉아서는 같은 금을 두고 이쪽저쪽, 일어서면 금이 그때마다 돈다
  function halves(e, q, hard) {
    const n = hard ? (e.end ? 3 : 4) : 3; let a = 0, sg = 1; swung = 0;
    const beat = (i) => {
      const P = K.P, d = hot(e), cut = () => exit((x, y) => sg * ((y - e.y + 4) * Math.cos(a) - (x - e.x) * Math.sin(a)) > 0); let dist;
      if (!i || hard) { const w = Math.asin(Math.min(0.96, 46 / Math.max(d, 47))), h = at({ x: e.x, y: e.y - 4 }, P.x, P.y); sg = chance(50) ? 1 : -1; a = h - sg * w; dist = cut(); if (dist > 75) { const d0 = dist; sg = -sg; a = h - sg * w; dist = cut(); if (dist > d0) { sg = -sg; a = h - sg * w; dist = d0; } } } else { sg = -sg; dist = cut(); } // 벽에 막혀 멀리 돌아야 하는 쪽은 고르지 않는다
      const T = i ? Math.max(0.24 + need(false, dist + 14), 0.98 * q) : Math.max(need(true, dist + 8), 1.2 * q);
      split(e, a, sg, T); be('raise', T, a); K.snd(i ? 'slit' : 'dusk'); if (i + 1 < n) later(e, T - 0.2, () => beat(i + 1)); else later(e, T, () => { e.wind = 0.15; });
    };
    beat(0); return 30;
  }
  // 석상 넷이 차례로 칼끝을 겨누고, 다 겨누면 한꺼번에 내려친다
  function guard(e, q) {
    const n = 6, g = 0.33 * q, S = (n - 1) * g + 0.82 * q, laid = [], far = (0.82 * q - 0.44) * 165; let was = -1; swung = 0; be('point', S, e.a);
    for (let i = 0; i < n; i++) later(e, i * g, () => {
      const t = i % 3 === 2 ? ahead(0.45) : K.P, l = posts.filter((s) => s.i !== was && Math.hypot(s.x - t.x, s.y - t.y) > 64), { s, a, l: z } = lay(laid, far, () => { const s = pick(l.length ? l : posts), a = at(s, t.x, t.y); return { s, a, l: [s.x, s.y, ...edge(s.x, s.y, a), 15] }; }); was = s.i; s.to = 1; s.a = a; aim = at(e, t.x, t.y); K.snd('slit');
      slash(e, s.x, s.y, z[2], z[3], 15, 0, S - i * g, 1.15, { solo: i === 0, end: () => { s.to = 0; s.hit = K.W.t; } });
    });
    return S + 0.15;
  }
  // 오래 붙어 있으면 앉은 채로 크게 휘두른다. 무릎 앞까지 파고들면 산다
  function sweep(e) {
    const P = K.P, d = hot(e), a = at(e, P.x, P.y), r0 = 58, r = 156, T = Math.max(need(true, Math.min(Math.max(0, d - r0), Math.max(0, r - d)) + 10), 0.95); close = 0; swung = 1; e.act = 'cast'; e.wind = T + 0.25; be('wide', T + 0.25, a); K.snd('warn');
    K.wedge(e, e.x, e.y, a, 1.25, r, 0, T, 1.1, { r0, fx: () => { arcs.push({ x: e.x, y: e.y, a, r0, r, t: 0 }); st.cut = K.W.t; quake(8); K.snd('kill'); } });
  }
  // 도끼를 들고 뛰어와 선 자리를 찍고, 비켜선 쪽을 벤다
  function chop(e, q) {
    const r = 72, n = 3, S = 0.8, out = (P) => away(P.x, P.y, r);
    const one = (i) => {
      const P = i ? ahead(0.2) : K.P, T = i ? Math.max(S - 0.3 + need(false, out(P)), 1.34 * q) : Math.max(need(true, out(P)), 1.22 * q), z = drop(e, P.x, P.y, r, T, 1.35, { leap: true, then: () => { ax = null; } }); be('lift', T, z.a); K.snd(i ? 'slit' : 'warn');
      later(e, T - 0.2, () => { const P2 = K.P, o = Math.hypot(P2.x - z.x, P2.y - z.y) < 12 ? { x: z.x + Math.cos(z.a), y: z.y + Math.sin(z.a) } : P2, a = at(z, o.x, o.y), w = edge(z.x, z.y, a); slash(e, z.x, z.y, w[0], w[1], 22, 0, S, 1.15, { from: z, end: () => { aim = a; be('swing', 0.3, a); } }); later(e, i + 1 < n ? 0.3 : S, () => { if (i + 1 < n) one(i + 1); else e.wind = 0.12; }); });
    };
    one(0); return 30;
  }
  // 지나갈 길을 먼저 다 긋고 단숨에 지나간다
  function path(e, q) {
    const P = K.P, n = e.end ? 4 : 5, T = Math.max(need(true, 40), 1.1 * q); let l = null, low = 1e9; be('crouch', 1.05 * q + n * 0.14, at(e, P.x, P.y)); K.snd('slit');
    const wall = (x, y, a) => inRoom({ x: edge(x, y, a)[0], y: edge(x, y, a)[1] }, 40);
    for (let j = 0; j < 7 && low > 72; j++) { const sd = chance(50) ? 1 : -1, l2 = [[e.x, e.y]]; for (let i = 0; i < n; i++) { const t = i ? ahead(0.22 * i) : P, o = { x: l2[i][0], y: l2[i][1] }, a = at(o, t.x, t.y), w = i ? rnd(66, 116) * sd : 0, b = at(o, t.x - Math.sin(a) * w, t.y + Math.cos(a) * w), z = wall(o.x, o.y, b); l2[i].push(...edge(o.x, o.y, b)); l2.push([z.x, z.y]); } const d = exit(under(l2.slice(0, n).map((w) => [...w, 23]))); if (d < low) { low = d; l = l2; } } // 둘째 길부터는 곁을 스쳐 꺾인다. 되돌아올 때마다 반대쪽 곁을 지난다. 다 그어 놓고도 가까이에 설 자리가 남는 길로 고른다
    for (let i = 0; i < n; i++) { const [x, y, wx, wy] = l[i], [x2, y2] = l[i + 1], t0 = i * 0.13 * q; slash(e, x, y, wx, wy, 23, t0, T + i * 0.13 - t0, 1.2, { end: () => { arcs.push({ g: true, x, y, x2, y2, t: 0 }); e.x = x2; e.y = y2; aim = e.a = Math.atan2(y2 - y, x2 - x); K.fit(e); K.snd('dash'); be('swing', 0.3, aim); } }); }
    return T + n * 0.13 + 0.15;
  }
  // 칼길이 쌓이다가 한꺼번에 베인다. 베이는 순간에는 벌써 도끼가 날아올라 있다
  function lines(e, q) {
    const end = e.end === 1 && !e.last.length, n = e.end && !end ? 6 : 7, g = (e.end ? 0.19 : 0.24) * q, S = (n - 1) * g + 0.86 * q, laid = [], far = (0.86 * q - 0.44) * 165; let a = rnd(0, TAU); be('draw', S, at(e, K.P.x, K.P.y));
    for (let i = 0; i < n; i++) later(e, i * g, () => { const t = i % 3 === 2 ? ahead(0.45) : K.P; const { b, l } = lay(laid, far, (j) => { const b = a + (j ? rnd(0.3, 2.8) : rnd(0.75, 1.25)); return { b, l: [...edge(t.x, t.y, b + PI), ...edge(t.x, t.y, b), 14] }; }); a = b; K.snd('slit'); slash(e, l[0], l[1], l[2], l[3], 14, 0, S - i * g, 1.15, { solo: i === 0 }); });
    if (e.end && !end) return S + 0.1;
    const r = end ? 92 : 72; later(e, S - 0.32, () => { const T = 0.32 + need(false, away(K.P.x, K.P.y, r)), z = drop(e, K.P.x, K.P.y, r, T, 1.35, { leap: true, then: () => { if (!end) ax = null; else ax.keep = true; } }); be('lift', T, z.a); K.snd('warn'); later(e, T, () => { e.wind = 0.2; }); }); return 30;
  }
  // 그동안 벤 자리가 다시 벌어진다(41층부터)
  function again(e, q, hard) {
    const l = scars.filter((s) => s.l).slice(-5), T = Math.max(need(true, exit(under(l.map((s) => [...s.l, 20])))), 1.2 * q); if (l.length < 2) return hard ? lines(e, q) : guard(e, q); be('raise', T, PI / 2); K.snd('dusk'); l.forEach((s, i) => { s.t = K.W.t; slash(e, s.l[0], s.l[1], s.l[2], s.l[3], 20, 0, T, 1.15, { keep: true, solo: !i, col: '#ff8a4a' }); }); return T + 0.2;
  }

  /* ---------- 몸짓 ---------- */
  function pose(e) {
    const k = e.end === 2 && e.stun > 0 && !(ax && ax.deep) ? 'kneel' : e.stun > 0 ? (ax && ax.deep ? (e.rg ? 'pull' : 'reach') : 'slump') : now(), u = Math.cos(aim), v = Math.sin(aim), f = Math.cos(e.a) >= 0 ? 1 : -1, t = K.W.t, q = t - (st.t0 || 0), sit = seat > 0.5;
    const o = sit ? { rx: 41, ry: -32, lx: -18, ly: -63, an: -PI / 2 + 0.04, low: 0, hx: -5, hy: 3 } : { rx: f * 19, ry: -47, lx: -f * 23, ly: -30, an: -PI / 2 - f * 0.72, low: 0, hx: f * 3, hy: 0 };
    const S = (x) => Object.assign(o, x);
    if (k === 'toss') return q < st.T * 0.44 ? S({ rx: 24 - u * 16, ry: -92, lx: -32, ly: -30, an: -PI / 2 - u * 0.9, hx: 0, hy: -2 }) : S({ rx: u * 44, ry: -52 + v * 26, lx: -33, ly: -30, an: aim, hx: u * 4, hy: 0 });
    if (k === 'reach') return S({ rx: u * 46, ry: -44 + v * 26 + (ax && ax.deep ? Math.sin(t * 31) * 2 : 0), lx: -33, ly: -28, hx: u * 7, hy: ax && ax.deep ? 9 : 2, low: ax && ax.deep ? 9 : 0 });
    if (k === 'raise') return S({ rx: sit ? 24 : f * 16, ry: -96, lx: -32, ly: -32, an: -PI / 2 + Math.sin(t * 9) * 0.04 + u * 0.16, hx: 0, hy: -3 });
    if (k === 'point') return S({ lx: u * 42, ly: -54 + v * 24, hx: u * 4, hy: 0 });
    if (k === 'wide') { const w = st.cut ? clamp((t - st.cut) / 0.12, 0, 1) : 0, a = aim - 1.7 + w * 3.3; return S({ rx: Math.cos(a) * 34, ry: -42 + Math.sin(a) * 16, lx: -30, ly: -30, an: a, hx: u * 5, hy: 0, low: 3 }); }
    if (k === 'lift') return S({ rx: -f * 4, ry: -98, lx: f * 9, ly: -92, an: -PI / 2 - f * 0.85, hx: f * 4, hy: -3 });
    if (k === 'swing') return S({ rx: u * 36, ry: -42 + v * 20, lx: u * 24, ly: -40 + v * 14, an: aim, hx: u * 7, hy: 3, low: 7 });
    if (k === 'crouch') return S({ rx: -u * 24, ry: -38 - v * 8, lx: u * 22, ly: -40 + v * 8, an: aim + PI, hx: u * 10, hy: 5, low: 12 });
    if (k === 'draw') return S({ rx: -20, ry: -56, lx: 24, ly: -54, an: 0.02, hx: 0, hy: 5, low: 5 });
    if (k === 'pull') { const w = Math.max(0, Math.sin(t * 7)) * 5 + Math.sin(t * 37) * 1.2; return S({ rx: u * 20 - u * w, ry: -40 + w * 0.5, lx: u * 20 + 7 - u * w, ly: -33 + w * 0.5, hx: u * 2 - u * w, hy: 7, low: 9 }); }
    if (k === 'kneel') return S({ rx: 27, ry: -30, lx: -17, ly: -12, hx: 4, hy: 11 + Math.sin(t * 4) * 1.5, low: 25 });
    if (k === 'slump') return S({ lx: -f * 22, ly: -20, hx: f * 4, hy: 9, low: 12 });
    if (k === 'rise') return q < 0.55 ? S({ rx: 42, ry: -30, lx: -42, ly: -30, hx: 0, hy: 5, low: 6 }) : q < 1.15 ? S({ rx: 20, ry: -48, lx: -24, ly: -30, an: -PI / 2, hx: 0, hy: -3 }) : q < 1.42 ? S({ rx: -38, ry: -46, lx: -14, ly: -44, an: PI, hx: -4, hy: 2, low: 5 }) : S({ rx: 42, ry: -44, lx: 18, ly: -42, an: 0, hx: 4, hy: 2, low: 5 });
    return o;
  }

  /* ---------- 그림 ---------- */
  // 쌍날 도끼의 머리. 자루 끝(52, 0)이 한가운데
  function head(c, col, rim, gold) { [-1, 1].forEach((s) => { c.fillStyle = col; c.beginPath(); c.moveTo(43, s * 3); c.quadraticCurveTo(42, s * 16, 29, s * 30); c.quadraticCurveTo(54, s * 47, 79, s * 29); c.quadraticCurveTo(63, s * 16, 62, s * 3); c.fill(); if (rim) { c.strokeStyle = rim; c.lineWidth = 2.6; c.beginPath(); c.moveTo(29, s * 30); c.quadraticCurveTo(54, s * 47, 79, s * 29); c.stroke(); } }); if (gold) { c.fillStyle = gold; c.beginPath(); c.moveTo(40, 0); c.lineTo(52, -9); c.lineTo(64, 0); c.lineTo(52, 9); c.fill(); c.beginPath(); c.moveTo(62, -3.4); c.lineTo(77, 0); c.lineTo(62, 3.4); c.fill(); } }
  function weapon(x, y, an, white, fire, s = 1) {
    const c = K.c, C = (v) => (white ? '#fff' : v); c.save(); c.translate(x, y); c.rotate(an); c.scale(s, s); box(-32, -2.8, 80, 5.6, 2.5, C('#3a2517')); box(-32, -2.8, 80, 2, 1, C('#7a5534')); [-26, -18, 8, 16].forEach((q) => { c.fillStyle = C('#b48a34'); c.fillRect(q, -3.2, 3, 6.4); }); el(-33, 0, 4.4, 4.4, C('#d9ad4e'));
    head(c, C(fire ? '#a8584a' : '#8f8a86'), C(fire ? '#ffd08a' : '#f4ead6'), C('#e0aa3c')); el(52, 0, 3.4, 3.4, C('#e2453c')); c.restore();
  }
  // 바닥에 꽂힌 도끼. a: 자루가 기운 쪽
  function planted(o) {
    const c = K.c, deep = o.deep, sh = deep ? Math.sin(K.W.t * 41) * 1.6 : 0, k = Math.cos(o.a), top = -PI / 2 + k * 0.42; el(o.x, o.y + 3, 34, 11, 'rgba(0,0,0,.45)'); c.save(); c.beginPath(); c.rect(o.x - 90, o.y - 150, 180, 153); c.clip(); weapon(o.x + Math.cos(top) * 47 + sh, o.y + Math.sin(top) * 47 + 2, top + PI, false, false); c.restore(); // 날의 아래쪽 절반은 땅속이다
    c.fillStyle = '#17100b'; c.beginPath(); for (let i = 0; i < 10; i++) { const q = i * TAU / 10, r = i % 2 ? 22 : 38; c.lineTo(o.x + Math.cos(q) * r, o.y + 4 + Math.sin(q) * r * 0.26); } c.fill(); [-24, -9, 12, 26].forEach((q, i) => { c.fillStyle = i % 2 ? '#7a6a50' : '#5f5240'; c.beginPath(); c.moveTo(o.x + q - 7, o.y + 7); c.lineTo(o.x + q + 1, o.y - 7 - i % 3 * 3); c.lineTo(o.x + q + 7, o.y + 7); c.fill(); });
    if (deep) { c.strokeStyle = `rgba(255,226,138,${0.55 + Math.sin(K.W.t * 12) * 0.3})`; c.lineWidth = 3; c.beginPath(); c.ellipse(o.x, o.y + 4, 46, 17, 0, 0, TAU); c.stroke(); }
  }
  function coronet(c, x, y, r, C) { c.save(); c.translate(x, y); c.rotate(r || 0); c.fillStyle = C('#b9852a'); c.beginPath(); c.moveTo(-14, 4); [[-16, -11], [-9, -3], [-7, -15], [-2.5, -5], [0, -19], [2.5, -5], [7, -15], [9, -3], [16, -11], [14, 4]].forEach((q) => c.lineTo(q[0], q[1])); c.fill(); c.fillStyle = C('#ffd666'); c.fillRect(-14, -1, 28, 3); [-16, -7, 0, 7, 16].forEach((q, i) => el(q, [-11, -15, -19, -15, -11][i], 1.9, 1.9, C('#fff0b8'))); el(0, -2, 2.6, 3, C('#e2453c')); c.restore(); }
  function king(x, y0, o) {
    const c = K.c, C = (v) => (o.white ? '#fff' : v), s = o.sit, f = o.f, t = K.W.t, br = Math.sin(t * 2.1) * 0.9, lg = o.mv ? Math.sin(o.ph) * 7 : 0, y = y0 - (o.mv ? Math.abs(Math.sin(o.ph)) * 3 : 0), sh = y - 62 + s * 6 + p.low * 0.8 + br, hx = x + p.hx, hy = sh - 15 + p.hy, hip = y - 24 + s * 5 + p.low * 0.55, fur = C('#8b8175'), fur2 = C('#b3a898');
    el(x, y0 + 10, 42, 14, 'rgba(0,0,0,.45)');
    if (o.fire) el(x, sh + 8, 62, 66, `rgba(255,70,24,${0.1 + Math.sin(t * 9) * 0.03})`);
    c.fillStyle = C('#4a100f'); c.beginPath(); c.moveTo(x - 24, sh - 2); c.quadraticCurveTo(x - 46 - lg * f, hip, x - 39 - lg * 1.2 * f, y + 9 + s * 6); if (o.torn) { for (let i = 1; i < 9; i++) c.lineTo(x - 39 + i * 9.7 - lg * f, y + (i % 2 ? 0 : 11)); } else c.quadraticCurveTo(x, y + 18 + s * 5, x + 39, y + 9 + s * 6); c.quadraticCurveTo(x + 46 - lg * f, hip, x + 24, sh - 2); c.fill(); // 망토
    const arm = (sx, px, py, mail) => { const ax0 = x + sx, ay0 = sh + 4, bx = x + px, by = y + py, mx = (ax0 + bx) / 2 + Math.sign(sx) * 7, my = (ay0 + by) / 2 + 7; c.lineCap = c.lineJoin = 'round'; c.strokeStyle = C('#1a1012'); c.lineWidth = 14; c.beginPath(); c.moveTo(ax0, ay0); c.lineTo(mx, my); c.lineTo(bx, by); c.stroke(); c.strokeStyle = C('#4a2a26'); c.lineWidth = 10; c.stroke(); c.strokeStyle = C(mail ? '#c9973a' : '#a5803a'); c.lineWidth = 11; c.beginPath(); c.moveTo(mx + (bx - mx) * 0.38, my + (by - my) * 0.38); c.lineTo(mx + (bx - mx) * 0.68, my + (by - my) * 0.68); c.stroke(); el(bx, by, 7, 6.6, C('#1a1012')); el(bx, by, 5.4, 5, C('#a02a1e')); };
    const hold = () => { if (o.armed) weapon(x + p.rx, y + p.ry, p.an, o.white, o.fire); arm(f > 0 || s > 0.5 ? 23 : -23, p.rx, p.ry, true); }, back = o.armed && !s && Math.sin(p.an) < -0.3 && Math.abs(p.rx) < 30 && p.ry > -80; if (back) { weapon(x + p.rx, y + p.ry, p.an, o.white, o.fire); }
    if (s > 0.5) { [-1, 1].forEach((k) => { box(x + k * 17 - 9, y - 18, 18, 28, 5, C('#1a1012')); box(x + k * 17 - 7, y - 16, 14, 22, 4, C('#3a2224')); c.fillStyle = C('#a5803a'); c.fillRect(x + k * 17 - 7, y - 4, 14, 3); el(x + k * 17, y - 18, 11, 8.5, C('#1a1012')); el(x + k * 17, y - 19, 9, 6.6, C('#b9852a')); el(x + k * 18, y + 11, 11, 6, C('#1a1012')); }); c.fillStyle = C('#7c1c18'); c.beginPath(); c.moveTo(x - 9, y - 27); c.lineTo(x + 9, y - 27); c.lineTo(x + 12, y + 10); c.lineTo(x, y + 16); c.lineTo(x - 12, y + 10); c.fill(); c.strokeStyle = C('#d9ad4e'); c.lineWidth = 2; c.beginPath(); c.moveTo(x - 12, y + 10); c.lineTo(x, y + 16); c.lineTo(x + 12, y + 10); c.stroke(); } else {
      const kn = p.low > 18; [-1, 1].forEach((k) => { const l = lg * k, w = 12 + p.low * 0.35, fx = x + k * w + l * 0.5, fy = y + 9 - Math.max(0, l) * 0.7; c.lineCap = c.lineJoin = 'round'; c.strokeStyle = C('#1a1012'); c.lineWidth = 15; c.beginPath(); c.moveTo(x + k * 8, hip); c.lineTo(x + k * (w + 4), (hip + fy) / 2 + (kn ? 4 : 0)); c.lineTo(fx, fy - 3); c.stroke(); c.strokeStyle = C('#3a2224'); c.lineWidth = 11; c.stroke(); el(x + k * (w + 4), (hip + fy) / 2, 6.6, 6, C('#b9852a')); el(fx + f * 2, fy, 10, 5.6, C('#1a1012')); });
      c.fillStyle = C('#7c1c18'); c.beginPath(); c.moveTo(x - 9, hip - 3); c.lineTo(x + 9, hip - 3); c.lineTo(x + 8 - lg * 0.5, y + 1); c.lineTo(x - 1 - lg * 0.5, y - 5); c.lineTo(x - 9 - lg * 0.5, y + 3); c.fill();
    }
    c.fillStyle = C('#1a1012'); c.beginPath(); c.moveTo(x - 25, sh - 1); c.lineTo(x + 25, sh - 1); c.lineTo(x + 17, hip + 3); c.lineTo(x - 17, hip + 3); c.fill(); c.fillStyle = C('#33201f'); c.beginPath(); c.moveTo(x - 20, sh); c.lineTo(x + 20, sh); c.lineTo(x + 13, hip); c.lineTo(x - 13, hip); c.fill(); c.strokeStyle = C('#b9852a'); c.lineWidth = 2.4; c.lineJoin = 'round'; c.beginPath(); c.moveTo(x - 15, sh + 5); c.lineTo(x, sh + 24); c.lineTo(x + 15, sh + 5); c.stroke(); box(x - 16, hip - 4, 32, 6, 2, C('#b9852a')); el(x, hip - 1, 5, 4.4, C('#e2453c')); // 갑옷
    if (!(now() === 'point')) arm(f > 0 || s > 0.5 ? -23 : 23, p.lx, p.ly); [-1, 1].forEach((k) => { el(x + k * 25, sh + 3, 13.5, 11, C('#1a1012')); el(x + k * 25, sh + 2, 11.5, 9, C('#4a1a14')); c.strokeStyle = C('#d9ad4e'); c.lineWidth = 2; c.beginPath(); c.ellipse(x + k * 25, sh + 2, 11.5, 9, 0, k > 0 ? -1.4 : PI - 1.3, k > 0 ? 1.3 : PI + 1.4); c.stroke(); c.fillStyle = C('#d9ad4e'); c.beginPath(); c.moveTo(x + k * 29, sh - 5); c.lineTo(x + k * 40, sh - 14); c.lineTo(x + k * 35, sh + 1); c.fill(); });
    for (let i = -3; i < 4; i++) { el(x + i * 7, sh - 2 + Math.abs(i) * 0.6, 6, 5.4, i % 2 ? fur : fur2); }
    if (now() === 'point') arm(-23, p.lx, p.ly);
    // 머리: 뿔, 얼굴, 흰 수염, 왕관
    [-1, 1].forEach((k) => { c.fillStyle = C('#d8c6a2'); c.beginPath(); c.moveTo(hx + k * 8, hy - 9); c.quadraticCurveTo(hx + k * 31, hy - 7, hx + k * 32, hy - 33); c.quadraticCurveTo(hx + k * 24, hy - 19, hx + k * 9, hy - 1); c.fill(); c.strokeStyle = C('#8c7a58'); c.lineWidth = 1.6; [0.3, 0.55, 0.78].forEach((u) => { const qx = hx + k * (10 + u * 20), qy = hy - 5 - u * u * 18; c.beginPath(); c.moveTo(qx - k * 2, qy - 5); c.lineTo(qx + k * 2, qy + 2); c.stroke(); }); });
    el(hx, hy, 13.4, 14.4, C('#1a1012')); el(hx, hy, 12, 13, C('#8a1d15')); if (!o.crown) { c.fillStyle = C('#9f9588'); c.beginPath(); c.moveTo(hx - 13, hy + 3); c.quadraticCurveTo(hx - 15, hy - 15, hx, hy - 15.5); c.quadraticCurveTo(hx + 15, hy - 15, hx + 13, hy + 3); c.lineTo(hx + 8, hy - 6); c.lineTo(hx + 2, hy - 9); c.lineTo(hx - 3, hy - 6); c.lineTo(hx - 8, hy - 7); c.fill(); }
    c.fillStyle = C('#b9afa2'); c.beginPath(); c.moveTo(hx - 12, hy + 1); c.quadraticCurveTo(hx - 12, hy + 15, hx - 5 + f, hy + 21); c.lineTo(hx + f, hy + 29); c.lineTo(hx + 5 + f, hy + 21); c.quadraticCurveTo(hx + 12, hy + 15, hx + 12, hy + 1); c.quadraticCurveTo(hx + 6, hy + 8, hx, hy + 5); c.quadraticCurveTo(hx - 6, hy + 8, hx - 12, hy + 1); c.fill(); c.strokeStyle = C('#8f8578'); c.lineWidth = 1.2; [-4, 0, 4].forEach((q) => { c.beginPath(); c.moveTo(hx + q + f, hy + 10); c.lineTo(hx + q * 0.5 + f, hy + 22); c.stroke(); });
    const shut = o.shut || Math.sin(t * 0.9) > 0.985; c.strokeStyle = C('#1a0c0a'); c.lineWidth = 2.6; [-1, 1].forEach((k) => { const ex = hx + k * 5 + f * 1.4; c.beginPath(); c.moveTo(ex - 4, hy - 4.5 - (k < 0 ? 1.2 : -0.8) * (s > 0.5 ? -1 : 1)); c.lineTo(ex + 4, hy - 4.5 + (k < 0 ? 0.8 : -1.2) * (s > 0.5 ? -1 : 1)); c.stroke(); if (shut) { c.lineWidth = 1.6; c.beginPath(); c.moveTo(ex - 2.6, hy - 0.5); c.lineTo(ex + 2.6, hy - 0.5); c.stroke(); c.lineWidth = 2.6; } else el(ex, hy - 1, 2.7, s > 0.5 ? 1.5 : 2.2, o.fire ? '#ffef9a' : '#ffc83a'); }); eyes = shut ? null : [hx + f * 1.4, hy - 1];
    if (o.crown) coronet(c, hx, hy - 12, 0, C);
    if (back) arm(f > 0 ? 23 : -23, p.rx, p.ry, true); else hold();
  }
  function throne(o) {
    const c = K.c, x = o.x, y = 244, b = broken(), P = K.P, hid = P && P.y < 232 && P.y > 96 && Math.abs(P.x - x) < 62; c.save(); if (hid) c.globalAlpha = 0.5;
    const half = (k) => { // 왼쪽과 오른쪽. 금이 가면 벌어진다
      c.save(); if (b) { c.translate(x + k * 50, y); c.rotate(k * 0.07); c.translate(-x - k * 50 + k * 5, -y); } const q = (l, col) => { c.fillStyle = col; c.beginPath(); l.forEach((v) => c.lineTo(x + v[0] * k, y + v[1])); c.fill(); };
      q([[0, 6], [62, 6], [62, -10], [0, -10]], '#1a110a'); q([[0, -8], [52, -8], [56, -96], [47, -126], [38, -104], [27, -116], [18, -150], [9, -128], [0, -168]], '#2a1c10'); q([[0, -10], [47, -10], [51, -94], [46, -114], [38, -97], [26, -107], [18, -138], [8, -118], [0, -154]], '#a87a2c'); q([[0, -12], [40, -12], [43, -92], [26, -99], [17, -118], [8, -108], [0, -128]], '#5f4119'); q([[0, -14], [34, -14], [36, -84], [18, -98], [0, -104]], '#5a1412'); q([[0, -14], [28, -14], [30, -80], [14, -91], [0, -96]], '#7c1c18');
      [[14, -74], [24, -54], [12, -40]].forEach((v) => el(x + v[0] * k, y + v[1], 2.2, 2.2, '#d9ad4e')); q([[0, -4], [46, -4], [46, 10], [0, 10]], '#8a6224'); q([[0, -8], [42, -8], [44, 0], [0, 0]], '#8f241c');
      q([[40, 12], [64, 12], [66, -38], [60, -48], [42, -48], [40, -38]], '#2a1c10'); q([[43, 9], [61, 9], [62, -36], [58, -44], [45, -44], [43, -36]], '#a87a2c'); q([[47, 6], [57, 6], [57, -24], [47, -24]], '#5f4119'); el(x + 52 * k, y - 42, 12, 9, '#2a1c10'); el(x + 52 * k, y - 43, 10, 7, '#d9ad4e'); el(x + 49 * k, y - 41, 1.9, 2.2, '#1a110a'); el(x + 55 * k, y - 41, 1.9, 2.2, '#1a110a'); c.restore();
    };
    if (b) { c.fillStyle = '#0c0605'; c.fillRect(x - 12, y - 130, 24, 138); const g = 0.5 + Math.sin(K.W.t * 3) * 0.16; el(x, y - 62, 11, 66, `rgba(255,80,30,${g})`); el(x, y - 58, 5, 54, `rgba(255,190,90,${g})`); } half(-1); half(1);
    if (!b) { el(x, y - 128, 9, 9, '#2a1c10'); el(x, y - 128, 6.6, 6.6, '#e2453c'); el(x - 2, y - 130, 2, 2, '#ffb0a0'); } else { c.fillStyle = '#17100b'; c.beginPath(); [[-7, -152], [3, -128], [-5, -104], [5, -80], [-4, -56], [4, -30], [0, -6], [8, -6], [12, -32], [4, -54], [13, -80], [4, -104], [11, -130], [4, -150]].forEach((v) => c.lineTo(x + v[0], y + v[1])); c.fill(); }
    c.restore();
  }
  // 석상 하나. up: 칼을 든 만큼, 베이면 윗몸이 미끄러져 떨어진다
  function sentry(o) {
    const c = K.c, x = o.x, y = o.y, cut = o.cut ? (K.W.t - o.cut) / 0.75 : -1, a = '#8f8674', b = '#665e51', d = '#3d382f', u = o.up, f = Math.cos(o.a) >= 0 ? 1 : -1, slam = K.W.t - (o.hit || -9), sl = slam < 0.3; if (cut >= 1) return;
    box(x - 29, y - 10, 58, 20, 3, '#2a2016'); box(x - 27, y - 14, 54, 20, 3, '#5f4d2c'); box(x - 27, y - 14, 54, 5, 2, '#9c7733'); c.fillStyle = b; c.beginPath(); c.moveTo(x - 15, y - 12); c.lineTo(x - 17, y - 44); c.lineTo(x + 17, y - 44); c.lineTo(x + 15, y - 12); c.fill(); c.fillStyle = a; c.fillRect(x - 15, y - 43, 9, 31); c.fillStyle = d; c.fillRect(x - 1.5, y - 40, 3, 28);
    c.save(); if (cut >= 0) { c.beginPath(); c.globalAlpha = clamp((1 - cut) * 4, 0, 1); c.translate(x + cut * 34, y - 44 + cut * cut * 46); c.rotate(cut * 1.1); c.translate(-x, -y + 44); }
    c.fillStyle = b; c.beginPath(); c.moveTo(x - 17, y - 42); c.lineTo(x - 21, y - 74); c.lineTo(x + 21, y - 74); c.lineTo(x + 17, y - 42); c.fill(); c.fillStyle = a; c.beginPath(); c.moveTo(x - 17, y - 42); c.lineTo(x - 21, y - 74); c.lineTo(x - 3, y - 74); c.lineTo(x - 5, y - 42); c.fill(); el(x - 20, y - 71, 9, 8, a); el(x + 20, y - 71, 9, 8, b); box(x - 9, y - 94, 18, 21, 7, a); box(x, y - 94, 9, 21, 5, b); c.fillStyle = a; c.beginPath(); c.moveTo(x - 4, y - 92); c.lineTo(x, y - 107); c.lineTo(x + 4, y - 92); c.fill(); box(x - 6.5, y - 86, 13, 3.6, 1, '#17130f'); if (u > 0.05) { c.globalAlpha *= clamp(u, 0, 1); el(x - 3.2, y - 84.2, 2, 1.7, '#ff5a3a'); el(x + 3.2, y - 84.2, 2, 1.7, '#ff5a3a'); c.globalAlpha = cut >= 0 ? c.globalAlpha : 1; }
    const an = sl ? o.a : PI / 2 + (turnTo(PI / 2, -PI / 2 - f * 0.5)) * u, hx = x + Math.cos(an) * 10, hy = y - 56 - u * 16 + (sl ? 14 : 0); c.save(); c.translate(hx, hy); c.rotate(an); c.fillStyle = '#4b463d'; c.fillRect(-14, -2, 16, 4); c.fillStyle = '#9c7733'; c.fillRect(0, -11, 5, 22); c.fillStyle = '#a79d88'; c.beginPath(); c.moveTo(5, -5.4); c.lineTo(50, -4.4); c.lineTo(60, 0); c.lineTo(50, 4.4); c.lineTo(5, 5.4); c.fill(); c.fillStyle = u > 0.4 || sl ? '#ffd9a0' : '#cfc6b2'; c.fillRect(5, -1, 50, 2); c.restore(); el(hx - 4, hy, 5, 5, a); el(hx + 4, hy + 2, 5, 5, b); c.restore();
  }
  // 바닥에 미리 그려 두는 것: 단, 깎여 나간 해, 깃발. wreck: 왕이 일어선 뒤
  function paint(wreck) {
    const W = K.W, v = document.createElement('canvas'), g = v.getContext('2d'); v.width = W.w; v.height = W.h; const R = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); }, O = (x, y, a, b, col) => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, a, b, 0, 0, TAU); g.fill(); };
    g.globalAlpha = 0.5; g.strokeStyle = '#8a662a'; [[132, 5], [120, 2], [64, 3]].forEach(([r, w]) => { g.lineWidth = w; g.beginPath(); g.arc(X, 470, r, 0, TAU); g.stroke(); }); for (let i = 0; i < 16; i++) { const a = i * TAU / 16; g.fillStyle = '#8a662a'; g.beginPath(); g.moveTo(X + Math.cos(a - 0.1) * 68, 470 + Math.sin(a - 0.1) * 68); g.lineTo(X + Math.cos(a) * (i % 2 ? 98 : 116), 470 + Math.sin(a) * (i % 2 ? 98 : 116)); g.lineTo(X + Math.cos(a + 0.1) * 68, 470 + Math.sin(a + 0.1) * 68); g.fill(); } O(X, 470, 56, 56, '#120c08'); g.globalAlpha = 1; // 해가 있던 자리는 검게 파여 있다
    [[86, 0], [534, 1], [176, 1], [444, 0]].forEach(([x, k]) => { R(x - 25, 26, 50, 5, '#9c7733'); g.fillStyle = k ? '#4f1512' : '#6a1d18'; g.beginPath(); g.moveTo(x - 21, 30); g.lineTo(x + 21, 30); g.lineTo(x + 21, 92); g.lineTo(x, 78); g.lineTo(x - 21, 92); g.fill(); g.strokeStyle = '#a5803a'; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 17, 32); g.lineTo(x - 17, 82); g.moveTo(x + 17, 32); g.lineTo(x + 17, 82); g.stroke(); O(x, 54, 8, 8, '#a5803a'); O(x, 54, 5, 5, '#2a0c0a'); });
    [[150, 142, 320, 176, '#1b130b', '#3a2a17'], [172, 142, 276, 156, '#241910', '#4c381d'], [194, 142, 232, 136, '#2b1e12', '#5d4624']].forEach(([x, y, w, h, lo, hi]) => { R(x, y, w, h, lo); R(x, y, w, h - 11, hi); R(x, y + h - 13, w, 2.5, '#a07a34'); for (let i = x + 30; i < x + w - 8; i += 42) R(i, y, 1.5, h - 13, 'rgba(0,0,0,.2)'); }); R(X - 50, 142, 100, 178, '#38213d'); R(X - 45, 142, 2.5, 178, '#a5803a'); R(X + 42.5, 142, 2.5, 178, '#a5803a'); [265, 285, 305].forEach((y) => R(X - 50, y, 100, 7, 'rgba(0,0,0,.32)'));
    [[40, 190], [580, 190], [40, 430], [580, 430], [40, 660], [580, 660]].forEach(([x, y]) => { const q = g.createRadialGradient(x, y, 4, x, y, 92); q.addColorStop(0, 'rgba(255,150,60,.34)'); q.addColorStop(1, 'rgba(255,120,40,0)'); g.fillStyle = q; g.fillRect(x - 92, y - 92, 184, 184); O(x, y + 9, 15, 6, 'rgba(0,0,0,.5)'); R(x - 3, y - 12, 6, 22, '#3a2c1c'); R(x - 12, y - 18, 24, 8, '#6b512a'); O(x, y - 18, 12, 4, '#1b120b'); });
    if (wreck) {
      const l = [[X, 250]]; for (let y = 290; y < 800; y += 34) l.push([X + (l.length % 2 ? 1 : -1) * rnd(8, 26), y]); const cr = (w, col) => { g.strokeStyle = col; g.lineWidth = w; g.lineJoin = 'miter'; g.beginPath(); l.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.stroke(); }; cr(40, 'rgba(10,4,3,.35)'); cr(17, 'rgba(255,70,20,.08)'); cr(11, '#120806'); cr(3.6, '#5e1f10'); cr(1.2, '#96431f'); split0 = l; // 왕좌에서 문까지 갈라진 바닥
      l.forEach((q, i) => { if (i % 2) return; const k = i % 4 ? 1 : -1, a = [q, [q[0] + k * rnd(26, 50), q[1] + rnd(6, 22)], [q[0] + k * rnd(60, 110), q[1] + rnd(-6, 30)]]; [[6, '#120806'], [1.6, '#5e1f10']].forEach(([w, col]) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); a.forEach((z) => g.lineTo(z[0], z[1])); g.stroke(); }); });
      posts.forEach((s) => { O(s.x, s.y + 4, 40, 16, 'rgba(0,0,0,.4)'); R(s.x - 27, s.y - 8, 54, 14, '#4a3b22'); R(s.x - 25, s.y - 10, 50, 9, '#6b5630'); [[-26, 12, 12], [20, 16, 14], [40, 2, 9], [-44, 4, 8], [2, 20, 9], [-6, -6, 11], [12, -3, 8]].forEach(([a, b, r], i) => { g.fillStyle = i % 2 ? '#665e51' : '#857c6b'; g.beginPath(); for (let j = 0; j < 5; j++) { const q = j * TAU / 5 + i; g.lineTo(s.x + a + Math.cos(q) * r, s.y + b + Math.sin(q) * r * 0.7); } g.fill(); }); g.save(); g.translate(s.x + 42, s.y + 25); g.rotate(0.7 + s.i); O(0, 0, 9, 11, '#8f8674'); O(3, 1, 6, 9, '#6f6759'); g.fillStyle = '#8f8674'; g.beginPath(); g.moveTo(-5, -9); g.lineTo(0, -19); g.lineTo(5, -9); g.fill(); R(-6, -2.5, 12, 2, '#17130f'); g.restore(); });
    }
    return v;
  }
  const broken = () => step >= 1;
  // 왕이 일어서는 동안 차례로 벌어지는 일
  function rising(e, dt) {
    const W = K.W, u = W.t - rise; seat = 1 - ease((u - 0.3) / 0.35); if (u > 0.3 && u < 1.1) e.y = KY + 46 * ease((u - 0.3) / 0.7);
    if (step === 0 && u > 0.5) { step = 1; crown = { x: e.x, y: e.y + 6, h: 96, vh: 60, vx: 74, vy: 34, r: 0 }; K.burst(X, 180, '#d9ad4e', 26, 320); K.burst(X, 160, '#ff6a2a', 20, 260); W.bolts.push({ k: 'star', x: X, y: 165, r: 120, a: 0.3, t: 0, T: 0.3, col: '#ffb27a' }); quake(13); K.freeze(0.12); K.snd('crash'); K.buzz([50, 30, 80]); }
    if (step === 1 && u > 1.42) { step = 2; posts.forEach((s, i) => { s.cut = W.t; s.to = 0; W.bolts.push({ k: 'cut', x: s.x - 80, y: s.y - 34, x2: s.x + 80, y2: s.y - 52, t: 0, T: 0.5, col: GOLD }); K.burst(s.x, s.y - 44, '#a89a84', 12, 260); }); [300, 560].forEach((y) => W.bolts.push({ k: 'cut', x: 20, y: y - 44, x2: W.w - 20, y2: y - 44, t: 0, T: 0.55, col: '#ffe2b0' })); W.pil = W.pil.filter((q) => q.seat); quake(14); K.freeze(0.14); K.snd('kill'); K.buzz(90); } // 이제 지킬 것이 없다
    if (step === 2 && u > 2.1) wreck();
  }
  function wreck() { step = 3; seat = 0; K.W.pil = K.W.pil.filter((q) => q.seat); posts.forEach((s) => { s.cut = s.cut || K.W.t - 9; }); hall = paint(true); if (!crown) crown = { x: 392, y: 352, h: 0, vh: 0, vx: 0, vy: 0, r: 2.5 }; K.snd('gate'); quake(9); }
  function clear(e) { if (told) told = 2; ax = null; fly = null; mv = null; e.z = 0; arcs = []; posts.forEach((s) => { s.to = 0; }); st = { k: '', till: 0 }; }

  return {
    sets: [['axe', 'guard', 'halves'], ['chop', 'path', 'lines', 'halves'], ['again']], every: [1.7, 1.05], last: ['lines', 'path', 'halves', 'path', 'lines'],
    pats: { axe, halves, guard, chop, path, lines, again },
    says: { in: '또 하나 왔군. 무기는 거기 두어라.', axe: '일어날 일은 아니군.', halves: '왕 앞이다.', guard: '아직 거기 서 있느냐.', chop: '고개를 들어라.', path: '어디로 갈 셈이냐.', lines: '발소리가 다 들린다.', again: '상처는 아물지 않는다.', rage: '일어서 본 것이 얼마 만인가.', last: '비워 줄 자리는 없다.', out: '해는… 내가 가져간 것이 아니다.' },
    see: () => 372,
    room(b) {
      const W = K.W; me = b; W.pl = Object.assign({}, W.pl, { mark: 'king', r: '#2f1c33' }); W.pil = [{ x: X, y: TY, r: 28, s: 'none', seat: true }]; // mark: 단과 왕좌는 여기서 그린다
      posts = [[134, 320], [486, 320], [134, 580], [486, 580]].map(([x, y], i) => ({ x, y, i, up: 0, to: 0, a: x < X ? 0 : PI }));
      if (b) { posts.forEach((s) => W.pil.push({ x: s.x, y: s.y, r: 24, s: 'none' })); b.hp = b.max *= 1.4; b.x = X; b.y = KY; b.a = PI / 2; hall = paint(false); } else { posts.forEach((s) => { s.cut = -9; }); step = 3; seat = 0; crown = { x: 392, y: 352, h: 0, vh: 0, vx: 0, vy: 0, r: 2.5 }; ax = { x: 250, y: 400, a: 0.6, t: -9 }; hall = paint(true); }
    },
    tick(e, dt) {
      const W = K.W, P = K.P; if (rise >= 0 && step < 3) rising(e, dt);
      W.zones.forEach((z) => {
        if (!z.axe || z.by !== e) return; const left = z.T - z.t; if (left < OPEN && z.in(P.x, P.y, P.r)) z.late = true;
        if (z.sent && !z.gone && z.t > z.sent) { z.gone = true; fly = { z, x0: e.x + 30, y0: e.y - 84, x1: z.x, y1: z.y, t: 0, T: z.T - z.t, h: 120 }; K.snd('dash'); }
        if (z.leap && !z.gone && left < 0.44) { z.gone = true; const a = at(z, e.x, e.y), d = Math.min(44, Math.hypot(z.x - e.x, z.y - e.y)); mv = { x0: e.x, y0: e.y, x1: z.x + Math.cos(a) * d, y1: z.y + Math.sin(a) * d, t: 0, T: left, h: 74 }; e.a = a + PI; K.snd('leap'); }
      });
      if (fly && (fly.t += dt) >= fly.T) fly = null;
      if (mv) { mv.t += dt; const u = clamp(mv.t / mv.T, 0, 1), k = ease(u); e.x = mv.x0 + (mv.x1 - mv.x0) * k; e.y = mv.y0 + (mv.y1 - mv.y0) * k; e.z = Math.sin(u * PI) * mv.h; if (u >= 1) { mv = null; e.z = 0; K.fit(e); } }
      if (told === 1 && e.stun <= 0) { told = 2; K.say('도끼도… 늙는군.', 2.4); } // 박힌 동안에는 왕 위에 뜬 글과 겹치니 뽑으면서 말한다
      if (ax && e.stun > 0) ax.back = false; // 돌아오던 길이 끊기면 다시 부른다
      if (ax && !ax.back && !ax.keep && e.stun <= 0 && !e.act) { if (e.rg) { K.burst(ax.x, ax.y - 4, '#a89a84', 14, 240); K.snd('block'); ax = null; } else { recall(e, 0.9); e.act = 'cast'; e.wind = 1.06; } } // 겨우 뽑았다
      if (ax && ax.keep && e.end === 2 && e.stun <= 0) ax = null;
      if (!e.rg && e.stun <= 0) close = hot(e) < 150 ? close + dt : Math.max(0, close - dt);
      if (e.act === 'cast' && now() !== 'swing' && now() !== 'wide' && !mv && e.rg && rise >= 0 && step > 2) e.a = at(e, P.x, P.y);
      posts.forEach((s) => { s.up += (s.to - s.up) * Math.min(1, (s.to ? 9 : 26) * dt); });
      if (crown && (crown.h > 0 || crown.vh > 0)) { const q = crown; q.vh -= 620 * dt; q.h += q.vh * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.r += dt * 7; if (q.h <= 0) { q.h = 0; if (Math.abs(q.vh) > 90) { q.vh = -q.vh * 0.5; q.vx *= 0.6; q.vy *= 0.6; K.snd('coin'); } else { q.vh = 0; q.r = 2.5; } } }
      arcs = arcs.filter((q) => (q.t += dt) < 0.36);
      const o = pose(e), k = 1 - Math.exp(-(now() === 'swing' || now() === 'wide' ? 34 : 15) * dt); ['rx', 'ry', 'lx', 'ly', 'low', 'hx', 'hy'].forEach((n) => { p[n] += (o[n] - p[n]) * k; }); p.an += turnTo(p.an, o.an) * k;
    },
    walk(e, dt) { if (e.rg) return false; e.a = PI / 2; if (swung === 1) { swung = 2; e.cd = Math.min(e.cd, 0.6); } if (!swung && close > 2.1 && hot(e) < 156 && e.cd > 0.3) sweep(e); return true; }, // 앉은 왕은 걷지 않는다
    hit(e) { if (!e.end) return e.daze > 0 ? 0.85 : e.rg ? 0.5 : 0.6; }, // 도끼를 쥐고 있는 왕은 덜 다친다. 박혔을 때가 칠 때다
    rage(e) { clear(e); rise = K.W.t; step = 0; e.act = 'cast'; e.wind = 2.5; e.spd = 84; scars = []; be('rise', 2.3, PI / 2); opened = Math.max(opened, K.W.t - REST + 3); },
    end(e) { clear(e); if (step < 3) wreck(); opened = -99; },
    dead(o) { if (o !== me) return; if (step < 3) wreck(); gone = { x: o.x, y: o.y, t: K.W.t, f: Math.cos(o.a) >= 0 ? 1 : -1 }; ax = { x: o.x + 34, y: o.y + 6, a: 2.2, t: K.W.t }; fly = mv = null; arcs = []; me = null; },
    floor() {
      const c = K.c, t = K.W.t; c.drawImage(hall, 0, 0); const q0 = rise < 0 || !split0 ? 9 : t - rise - 2.1; if (q0 < 1.5) { c.globalAlpha = clamp(1.5 - q0, 0, 1); [[9, '#ff5a20'], [3.4, '#ffd08a']].forEach(([w, col]) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); split0.forEach((q) => { if (q[1] < 250 + q0 * 1800) c.lineTo(q[0], q[1]); }); c.stroke(); }); c.globalAlpha = 1; } // 바닥이 갈라지는 순간에만 밝다
      [[40, 190], [580, 190], [40, 430], [580, 430], [40, 660], [580, 660]].forEach(([x, y], i) => { const k = Math.sin(t * 9 + i * 2); el(x - 3, y - 26 - k * 2, 6, 11 + k * 2, '#d8501e'); el(x + 4, y - 24 + k, 5, 9 - k, '#e8701f'); el(x, y - 25 - k, 3.4, 7, '#ffd88a'); });
      c.lineCap = 'round'; scars.forEach((s) => { // 벤 자리. 금방은 달아 있다가 식는다
        const q = t - s.t, h = clamp(1 - q / 1.6, 0, 1), old = clamp((26 - q) / 6, 0, 1); if (old <= 0) return; c.globalAlpha = old * 0.85;
        if (s.l) { const n = Math.min(3.4, 1.4 + s.L / 260); c.fillStyle = '#120a07'; c.beginPath(); c.moveTo(s.l[0], s.l[1]); c.lineTo((s.l[0] + s.l[2]) / 2 - s.b * n, (s.l[1] + s.l[3]) / 2 + s.a * n); c.lineTo(s.l[2], s.l[3]); c.lineTo((s.l[0] + s.l[2]) / 2 + s.b * n, (s.l[1] + s.l[3]) / 2 - s.a * n); c.fill(); if (h > 0) { c.globalAlpha = h; c.strokeStyle = '#ff8a3a'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(s.l[0], s.l[1]); c.lineTo(s.l[2], s.l[3]); c.stroke(); } } else { c.strokeStyle = h > 0.1 ? '#b8481c' : '#120a07'; c.lineWidth = 3; for (let i = 0; i < 7; i++) { const a = s.s + i * TAU / 7, r = s.r * (i % 2 ? 0.95 : 0.66); c.beginPath(); c.moveTo(s.x + Math.cos(a) * 10, s.y + Math.sin(a) * 10); c.lineTo(s.x + Math.cos(a + 0.16) * r * 0.55, s.y + Math.sin(a + 0.16) * r * 0.55); c.lineTo(s.x + Math.cos(a) * r, s.y + Math.sin(a) * r); c.stroke(); } }
      }); c.globalAlpha = 1;
    },
    props() {
      const l = [{ x: X, y: 236, draw: throne }]; posts.forEach((s) => { if (!s.cut || K.W.t - s.cut < 0.75) l.push({ x: s.x, y: s.y, draw: () => sentry(s) }); });
      if (crown) l.push({ x: crown.x, y: crown.y, draw: () => { el(crown.x, crown.y + 3, 15, 5, 'rgba(0,0,0,.4)'); coronet(K.c, crown.x, crown.y - crown.h, crown.r, (v) => v); } }); if (ax) l.push({ x: ax.x, y: ax.y, draw: () => planted(ax) });
      if (gone && K.W.t - gone.t < 2.6) l.push({ x: gone.x, y: gone.y, draw: () => { const u = (K.W.t - gone.t) / 2.6; K.c.globalAlpha = clamp((1 - u) * 1.6, 0, 1); Object.assign(p, { rx: 27, ry: -28, lx: -17, ly: -12, low: 25 + u * 5, hx: 4, hy: 13 }); king(gone.x, gone.y, { sit: 0, f: 1, ph: 0, torn: true, shut: true }); K.c.globalAlpha = 1; } });
      return l;
    },
    body(e) {
      const f = Math.cos(e.a) >= 0 ? 1 : -1, n = now(), up = e.stun > 0; king(e.x, e.y, { sit: seat, f: seat > 0.5 ? 1 : f, ph: e.ph, mv: e.rg && e.aw && !up && !(e.wind > 0) && !e.act, white: e.flash > 0, crown: step < 1, torn: step > 0, fire: e.end === 1 || (e.rg && n === 'rise'), shut: up || !e.aw, armed: !ax && !(fly && !(fly.z == null && fly.t >= fly.T)) }); return true;
    },
    over() {
      const c = K.c; if (fly) { const u = clamp(fly.t / fly.T, 0, 1), x = fly.x0 + (fly.x1 - fly.x0) * u, y = fly.y0 + (fly.y1 - fly.y0) * u, h = Math.sin(u * PI) * fly.h, s = 1 + Math.sin(u * PI) * (fly.h ? 0.45 : 0); el(x, y + 4, 26, 10, 'rgba(0,0,0,.35)'); c.save(); c.translate(x, y - h); c.rotate(K.W.t * 24); weapon(-52 * s + 20, 0, 0, false, false, s); c.restore(); }
      arcs.forEach((q) => { const u = q.t / 0.36; if (q.g) { c.globalAlpha = (1 - u) * 0.4; for (let i = 1; i < 5; i++) { const x = q.x + (q.x2 - q.x) * i / 5, y = q.y + (q.y2 - q.y) * i / 5; el(x, y - 30, 20, 34, '#ff7a3a'); } c.globalAlpha = 1; return; } c.globalAlpha = 1 - u; const a1 = q.a - 1.25, a2 = q.a + 1.25; [[q.r0, q.r, 'rgba(255,190,110,.5)'], [q.r - 26, q.r, '#fff2d0']].forEach(([r0, r, col]) => { c.fillStyle = col; c.beginPath(); c.arc(q.x, q.y, r, a1, a1 + (a2 - a1) * Math.min(1, u * 5)); c.arc(q.x, q.y, r0, a1 + (a2 - a1) * Math.min(1, u * 5), a1, true); c.fill(); }); c.globalAlpha = 1; });
    },
    glow() {
      const c = K.c, t = K.W.t; c.globalCompositeOperation = 'lighter'; if (broken()) { c.fillStyle = `rgba(255,80,24,${0.12 + Math.sin(t * 3) * 0.04})`; c.beginPath(); c.ellipse(X, 180, 34, 84, 0, 0, TAU); c.fill(); }
      if (me && eyes && me.hp > 0) [-5, 5].forEach((k) => { el(eyes[0] + k, eyes[1] - (me.z || 0), 5, 3.6, 'rgba(255,170,50,.4)'); }); posts.forEach((s) => { if (s.up > 0.1 && !s.cut) el(s.x, s.y - 84, 13, 6, `rgba(255,70,30,${0.5 * s.up})`); }); c.globalCompositeOperation = 'source-over';
    },
  };
};
