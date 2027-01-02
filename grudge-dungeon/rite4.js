/* 벨가르, 해를 삼킨 것: 어두운 방에 불 여섯이 떠 있고 그것을 하나씩 먹는다. 물어뜯을 때 불이 입안에 있으면 삼켰다가 배가 갈라져 안의 해가 드러난다.
 * 불은 앞을 밝히고, 어둠이 덮칠 때 숨을 자리이고, 배를 가르는 무기다. 어느 불을 먼저 쓸지는 사람이 고른다.
 * 꺼진 불이 많을수록 방이 어두워지고 벨가르의 기술이 커진다(ate). 다 꺼지면 배 속의 해만 남고, 견디지 못해 불을 토해 낸다(gorge).
 */
'use strict';
RITES[3] = (K) => {
  const { TAU, calm, rnd, clamp, at, turnTo, ahead, later, hole, lane, wedge, fit, burst, el, blade, snd, buzz } = K;
  const MX = 310, MY = 400, GOLD = '#ffd27a', FIRE = '#ff9a3a', PALE = '#fff2c0';
  const L = [[310, 172], [474, 302], [474, 500], [310, 590], [146, 500], [146, 302]].map(([x, y], i) => ({ x, y, i, on: true, g: 1, dim: -9, hot: -9, out: -9, lit: -9, v: i * 1.7 })); // on: 타고 있다, g: 보이는 밝기, dim: 이때까지 사그라든다, hot: 이때까지 입안에 들어 있다, out/lit: 꺼지고 켜진 때
  const S = { mode: '', mw: 0.05, slide: null, dive: null, up: -9, gulp: null, open: -9, full: -9, black: -9, burn: -9, final: -9, won: -9, fx: [], deco: null, crack: [] }; // mw: 배가 벌어진 만큼, up: 땅에서 솟은 때, open: 이때까지 배가 갈라져 있다, black: 온 방이 캄캄해진 때, burn: 바닥의 해에 금이 간 때
  const need = (d, first) => (first ? 0.72 : 0.42) + d / 165; // 걸어 나갈 거리에 맞는 가장 짧은 경고
  // 지금 선 데서 그 자리(on) 밖까지 걸을 거리. 벽과 구석에 막히면 더 멀다
  const out = (on) => { const p = K.P; if (!on(p.x, p.y)) return 0; for (let r = 6; r < 420; r += 6) for (let i = 0; i < 32; i++) { const x = p.x + Math.cos(i * TAU / 32) * r, y = p.y + Math.sin(i * TAU / 32) * r; if (x > 28 && x < 592 && y > 46 && y < 792 && !on(x, y)) return r; } return 420; };
  const disc = (x, y, r) => out((u, v) => Math.hypot(u - x, v - y) < r + 6);
  const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), now = () => K.W.t, lit = () => L.filter((o) => o.on), ate = () => 6 - lit().length, near = (l, p) => l.slice().sort((a, b) => gap(a, p) - gap(b, p))[0], quake = (v) => { if (!calm) K.quake(v); };
  const fx = (k, T, o) => { if (S.fx.length > 26) S.fx.shift(); S.fx.push(Object.assign({ k, t0: now(), T }, o)); };
  // 불티가 한 점에서 다른 점으로 날아간다
  const flow = (a, b, n) => { const l = K.W.parts; for (let i = 0; i < n && l.length < 205; i++) { const T = rnd(0.3, 0.6), k = 4 / (1 - Math.exp(-4 * T)), x = a.x + rnd(-12, 12), y = a.y + rnd(-12, 12); l.push({ x, y, vx: (b.x - x) * k, vy: (b.y - y) * k, t: 0, T, col: i % 3 ? '#ffb04a' : PALE, z: rnd(3, 6) }); } };
  const gut = (e) => ({ x: e.x, y: e.y - 36 }); // 배의 한가운데
  const hold = (e) => { e.act = 'cast'; e.wind = 12; }, done = (e, t) => { e.wind = t; }; // 걸리는 시간을 미리 모르는 기술은 스스로 끝낸다
  const snuff = (e, o) => { o.on = false; o.out = now(); S.full = now(); flow({ x: o.x, y: o.y - 24 }, gut(e), 16); burst(o.x, o.y - 24, FIRE, 12, 190); fx('ring', 0.4, { x: o.x, y: o.y - 20, r: 60 }); snd('flame'); };
  const light = (o, from) => { o.on = true; o.lit = now(); o.dim = o.hot = -9; if (from) flow(from, { x: o.x, y: o.y - 24 }, 9); fx('ring', 0.6, { x: o.x, y: o.y - 20, r: 74, wait: 0.35 }); };
  // 배가 갈라져 해가 드러난다. 그동안 두 배로 다친다
  const split = (e, t) => { S.open = now() + t; S.slide = S.dive = S.gulp = null; S.mode = ''; K.daze(e, t, '빈틈'); K.freeze(0.16); quake(13); const g = gut(e); burst(g.x, g.y, '#ffd27a', 34, 340); fx('ring', 0.55, { x: g.x, y: g.y, r: 190 }); fx('flash', 0.3, { x: g.x, y: g.y, r: 230 }); snd('howl'); snd('bless'); };

  /* ---------- 물어뜯기 ---------- */
  const maw = () => ({ r: 225 + 13 * ate(), h: 0.46 + 0.018 * ate() }), side = (r, h) => r / (1 + Math.sin(h)) * Math.sin(h) + 6; // side: 입안 어디에 서 있어도 이만큼 걸으면 나간다
  const inMaw = (o, x, y, a, r, h) => { const d = Math.hypot(o.x - x, o.y - y); return d < 36 || (d < r + 8 && Math.abs(turnTo(a, Math.atan2(o.y - y, o.x - x))) < h + 0.05); };
  const gape = (x, y, a, r, h) => out((u, v) => { const l = Math.hypot(u - x, v - y), g = Math.abs(turnTo(a, Math.atan2(v - y, u - x))) - h; return l < r + 6 && (g < 0 || l * Math.sin(Math.min(Math.PI / 2, g)) < 6); }); // 벌린 입에서 걸어 나갈 거리
  function jaw(e, x, y, a, r, h, T) {
    const food = near(lit().filter((o) => inMaw(o, x, y, a, r, h)), { x, y }); if (food) food.hot = now() + T; S.mode = 'bite'; e.a = a; snd('pull');
    wedge(e, x, y, a, h, r, 0, T, 1.3, { bite: true, end: () => {
      fx('snap', 0.42, { x, y, a, half: h, r }); quake(9); snd('bite'); snd('crack'); buzz(25); if (food && food.on && !e.gone) { snuff(e, food); e.x = x; e.y = y; fit(e); split(e, 3.2); }
    }, fx: () => {} });
  }
  const LAP = 0.12; // 다음 입은 앞의 입이 닫히기 조금 전에 보인다
  function step(e, far, t) { const p = K.P, a = at(e, p.x, p.y), l = clamp(gap(e, p) - 78, 0, far), x = clamp(e.x + Math.cos(a) * l, 60, 560), y = clamp(e.y + Math.sin(a) * l, 90, 765); S.slide = { x0: e.x, y0: e.y, x, y, t: now() + t, T: 0.17 }; return [x, y]; } // 다가서며 문다. 입은 다가설 자리에서부터 그린다
  function chew(e, q, n, far) {
    const { r, h } = maw(), w = side(r, h); let i = 0; hold(e);
    const one = (t) => { const [x, y] = t == null ? [e.x, e.y] : step(e, far, t), p = i % 2 ? ahead(0.32) : K.P, a = at({ x, y }, p.x, p.y), d = Math.max(w, gape(x, y, a, r, h)), T = i ? need(d > w ? d + 20 : d) + LAP : Math.max(1.3 * q, need(d, 1)); jaw(e, x, y, a, r, h, T); if (++i < n) later(e, T - LAP, () => one(LAP)); else done(e, T + 0.3); };
    one(gap(e, K.P) > r - 30 ? 0 : null); return 0;
  }

  /* ---------- 땅에서 솟기 ---------- */
  function rise(e, x, y, r, T, k, fn) {
    S.dive = { x, y, t: now() + T }; snd('vortex');
    hole(e, x, y, r, 0, T, k, { own: true, rift: true, end: () => { burst(e.x, e.y - 10, '#6a5ad8', 10, 200); e.x = x; e.y = y; fit(e); S.dive = null; S.up = now(); burst(x, y - 10, '#b4a2ff', 24, 300); fx('burst', 0.34, { x, y, r }); quake(8); snd('crash'); if (fn) fn(); } });
  }
  const sunk = () => { const t = now(); return S.dive && t > S.dive.t - 0.28 ? clamp(1 - (S.dive.t - t) / 0.28, 0, 1) : t - S.up < 0.2 ? 1 - (t - S.up) / 0.2 : 0; }; // 땅속에 잠긴 만큼

  /* ---------- 별 ---------- */
  function star(e, x, y, T, i, hard, cold) { // cold: 불씨가 안 남는다
    hole(e, x, y, 42, 0, T, 1, { own: true, star: 1 + i, end: () => {
      const len = 150 + 12 * ate(), a0 = i % 2 ? Math.PI / 4 : 0; snd('blow'); fx('flash', 0.22, { x, y, r: 90 });
      for (let j = 0; j < 4; j++) lane(e, a0 + j * TAU / 4, 0, 0.6, 0.95, { x, y, len, wd: 13, end: j ? undefined : () => {
        fx('cross', 0.3, { x, y, a: a0, len }); snd('flame');
        if (!cold) for (let n = 0; n < (hard ? 4 : 8); n++) { const a = a0 + (n % 4) * TAU / 4, l = hard ? 78 : n < 4 ? 56 : 112, px = x + Math.cos(a) * l, py = y + Math.sin(a) * l; if (px > 30 && py > 50 && px < 590 && py < 790 && K.W.pools.length < 44) K.W.pools.push({ x: px, y: py, r: 17, t: 0, T: hard ? 2.5 : 1.9, c: 0.35, dmg: e.atk * 0.22, by: e, ember: true }); }
      } });
    } });
  }

  /* ---------- 어둠 ---------- */
  const dusk = (e, T, safe, end) => { S.mode = 'night'; snd('dusk'); K.W.zones.push({ k: 'd', x: MX, y: 420, r: 700, safe, t: 0, T, dmg: e.atk * 1.5, by: e, own: true, end }); };
  const away = (safe) => Math.max(0, Math.min(...safe.map((s) => gap(s, K.P) - s.r)) + 14); // 가장 가까운 빛 안까지

  const pats = {
    bite: (e, q) => gorge(e) ?? chew(e, q, 2, 80),
    gnaw: (e, q) => gorge(e) ?? chew(e, q, 4, 105), // 배가 터질 듯해도 멈추지 않는다
    stars: (e, q, hard) => { // 내 발밑에 별이 떨어지고, 떨어진 자리에서 십자로 타오른다
      const g0 = gorge(e); if (g0 != null) return g0; const n = Math.min(5, 3 + Math.floor(ate() / 2)), g = Math.max(0.86 * q, 0.82), T = Math.max(1.02 * q, need(48, 1)); S.mode = 'stars';
      for (let i = 0; i < n; i++) later(e, i * g, () => { const p = i % 3 === 2 ? ahead(0.45) : K.P, o = ahead(0.9), x = p.x, y = p.y; star(e, x, y, T, i, hard); if (!hard || !i || (Math.min(x, 620 - x) < 130 && Math.min(y, 820 - y) < 150)) return; let a = gap(o, { x, y }) > 60 ? at({ x, y }, o.x, o.y) : rnd(0, TAU); const px = () => x + Math.cos(a) * 128, py = () => y + Math.sin(a) * 128; for (let j = 0; j < 7 && (px() < 50 || px() > 570 || py() < 70 || py() > 770); j++) a += TAU / 8; star(e, px(), py(), T, i + 1, hard, true); }); // 곁의 별은 벽에 막히면 옆으로 돌리고, 구석에서는 떨어뜨리지 않는다(나갈 길이 없어진다)
      return (n - 1) * g + T + 0.65;
    },
    night: (e, q, hard) => { // 불 곁에서만 산다. 기댔던 불은 다음 어둠에는 꺼져 있어서 옮겨 다녀야 한다
      const g0 = gorge(e); if (g0 != null) return g0; hold(e); const n = hard ? 3 : 2; let i = 0, last = null;
      const one = () => {
        const l = lit().filter((o) => o !== last), safe = l.length ? l.map((o) => ({ x: o.x, y: o.y, r: 62, o })) : [{ x: e.x, y: e.y, r: 104 }], T = Math.max((i ? 1.2 : 1.7) * q, need(away(safe), !i)), p = K.P;
        if (last) { last.dim = now() + T; if (hard) hole(e, p.x, p.y, 48, 0, Math.min(T - 0.1, 0.95), 1, { own: true }); } // 머뭇거리면 선 자리가 터진다
        dusk(e, T, safe, () => { last = near(lit(), K.P) || null; if (++i < n) one(); else { S.mode = ''; done(e, 0.3); } });
      }; one(); return 0;
    },
    feast: (e, q, hard) => { // 나와 가까운 불로 솟아올라 삼키고, 뜨거운 빛줄기를 뱉는다
      const g0 = gorge(e); if (g0 != null) return g0; const o = near(lit(), K.P); if (!o) return pats.dive(e, q, hard); hold(e); S.mode = 'feast'; e.a = at(e, o.x, o.y);
      rise(e, o.x, o.y - 12, 90, Math.max(1.35 * q, need(96, 1)), 1.2, () => {
        S.gulp = { o, t: now() };
        later(e, 0.5, () => { S.gulp = null; if (o.on) snuff(e, o); S.mode = 'spew'; spew(e, q, hard ? 3 : 2); });
      }); return 0;
    },
    dive: (e, q, hard) => { // 잇달아 내 곁에서 솟다가 마지막에 물어뜯는다
      const g0 = gorge(e); if (g0 != null) return g0; hold(e); S.mode = 'dive'; const r = 70 + 3 * ate(), n = hard ? 3 : 2; let i = 0;
      const one = () => { const p = ahead(0.3), x = clamp(p.x, 56, 564), y = clamp(p.y, 90, 770), d = Math.max(r + 6, disc(x, y, r)); rise(e, x, y, r, i ? need(d) : Math.max(1.25 * q, need(d, 1)), 1.2, () => { if (++i < n) one(); else { const m = maw(), a = at(e, K.P.x, K.P.y), T = need(Math.max(side(m.r, m.h), gape(e.x, e.y, a, m.r, m.h))) + 0.05; jaw(e, e.x, e.y, a, m.r, m.h, T); done(e, T + 0.3); } }); };
      one(); return 0;
    },
    hexa: (e, q) => { // 깊은 층: 불자리 여섯을 잇는 세모 둘이 번갈아 타고, 끝에는 함께 탄다
      const g0 = gorge(e); if (g0 != null) return g0; S.mode = 'stars'; const g = Math.max(0.78 * q, need(60)), T = Math.max(1.1 * q, need(26, 1));
      for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) { const k = j < 3 ? j % 2 : i % 2; if (i % 2 !== k) continue; const a = L[i], b = L[(i + 2) % 6], an = at(a, b.x, b.y), len = gap(a, b); lane(e, an, j ? T + j * g - g - LAP : 0, j ? g + LAP : T, 1.1, { x: a.x, y: a.y, len, wd: 20, end: () => { fx('beam', 0.3, { x: a.x, y: a.y, a: an, len, wd: 20 }); if (i < 2) snd('blow'); } }); }
      for (let j = 1; j < 4; j++) later(e, T + j * g - Math.max(g, 0.72), () => hole(e, K.P.x, K.P.y, 46, 0, Math.max(g, 0.72), 1, { own: true })); return 3 * g + T + 0.2;
    },

    /* 마지막 발악: 삼킨 해를 더는 담지 못한다 */
    core: (e) => { hold(e); S.mode = 'dive'; rise(e, MX, MY, 112, need(118, 1), 1.3, () => { S.mode = 'last'; done(e, 0.1); }); return 0; },
    rays: (e) => rays(e, 4, 8, 0.115, 0.76), flare: (e) => rays(e, 4, 10, 0.092, 0.7),
    pools: (e) => shade(e, 2), pool: (e) => shade(e, 1),
    nova: (e) => { S.mode = 'nova'; const T = Math.max(1.65, need(disc(e.x, e.y, 235), 1)); snd('pull'); hole(e, e.x, e.y, 235, 0, T, 1.5, { own: true, nova: true, end: () => { fx('nova', 0.6, { x: e.x, y: e.y - 20, r: 300 }); quake(16); snd('kill'); snd('blow'); buzz([60, 30, 90]); S.mode = ''; } }); return T + 0.15; },
  };
  // 빛줄기: 나를 겨눈 굵은 한 줄이 잇달아 나간다. 먹은 불이 많을수록 굵다
  function spew(e, q, n) {
    const wd = 30 + 5 * ate(); let i = 0;
    const one = () => { const p = i % 2 ? ahead(0.42) : K.P, x = e.x, y = e.y, a = at(e, p.x, p.y), d = Math.max(wd + 5, out((u, v) => (u - x) * Math.cos(a) + (v - y) * Math.sin(a) > 0 && Math.abs((v - y) * Math.cos(a) - (u - x) * Math.sin(a)) < wd + 6)), T = i ? need(d) + LAP : Math.max(0.95 * q, need(d, 1)); e.a = a; snd('warn'); lane(e, a, 0, T, 1.25, { x, y, len: 900, wd, end: () => { fx('beam', 0.34, { x, y, a, len: 900, wd }); quake(8); snd('bolt'); snd('flame'); } }); if (++i < n) later(e, T - LAP, one); else done(e, T + 0.25); };
    one();
  }
  // 몸에서 터져 나오는 빛살. 한 바퀴씩 나를 다시 겨눈다
  function rays(e, n, m, half, g) {
    S.mode = 'last'; const T = need(58, 1);
    for (let i = 0; i < n; i++) later(e, i * g, () => { const p = i % 2 ? ahead(0.3) : K.P, a = at(e, p.x, p.y), x = e.x, y = e.y; for (let j = 0; j < m; j++) wedge(e, x, y, a + j * TAU / m, half, 680, 0, T, 1.1, { ray: true, fx: j ? () => {} : () => { fx('rays', 0.34, { x, y, a, m, half }); quake(8); snd('blow'); snd('flame'); } }); });
    return (n - 1) * g + T + 0.05;
  }
  // 해의 조각이 바닥에 떨어진다. 그 빛 안에서만 산다
  function shade(e, n) {
    const p = K.P, safe = [], a0 = rnd(0, TAU); for (let k = 0; k < 24 && safe.length < n; k++) { const a = a0 + k * 0.9, s = { x: p.x + Math.cos(a) * 135, y: p.y + Math.sin(a) * 135, r: 60, drop: true }; if (s.x > 75 && s.x < 545 && s.y > 110 && s.y < 745 && gap(s, e) > 120 && !(Math.abs(s.x - e.x) < 85 && s.y < e.y && s.y > e.y - 190) && safe.every((o) => gap(o, s) > 150)) safe.push(s); }
    if (!safe.length) safe.push({ x: clamp(p.x, 75, 545), y: clamp(p.y + (p.y > MY ? -110 : 110), 110, 745), r: 60, drop: true }); safe.forEach((s) => flow(gut(e), s, 10));
    const T = Math.max(1.2, need(away(safe))); dusk(e, T, safe, () => { S.mode = 'last'; }); return T + 0.05;
  }
  // 불이 다 꺼졌다: 배 속의 해만 남는다. 그 빛에 붙어 있다가, 달아오르면 물러난다. 견디지 못하고 불을 토해 내며 쓰러진다
  function gorge(e) {
    if (lit().length || e.end === 1 || now() - S.open < 5) return null; hold(e); const s = [{ x: e.x, y: e.y, r: 104 }]; K.say('…뜨겁구나, 해는.');
    dusk(e, Math.max(1.9, need(away(s), 1)), s, () => { S.mode = 'nova'; snd('pull'); hole(e, e.x, e.y, 122, 0, Math.max(1.25, need(disc(e.x, e.y, 122))), 1.3, { own: true, nova: true, end: () => {
      fx('nova', 0.5, { x: e.x, y: e.y - 20, r: 150 }); const g = gut(e); L.forEach((o, i) => { if (!e.rg || i % 3) light(o, g); }); split(e, 3.2);
      const s = K.W.rite.sets, l = s[e.rg ? 1 : 0].concat(K.W.f > 40 ? s[2] : []); if (['bite', 'gnaw', 'dive'].includes(l[(e.rs + 1) % l.length])) e.rs++; } }); }); // 막 쓰러졌다 일어나 바로 또 불을 물지는 않는다
    return 0;
  }

  /* ---------- 그림 ---------- */
  const glow = (() => { const q = document.createElement('canvas'); q.width = q.height = 128; const g = q.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); [[0, 1], [0.3, 0.72], [0.65, 0.26], [1, 0]].forEach(([k, a]) => r.addColorStop(k, `rgba(255,186,96,${a})`)); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return q; })();
  const shine = (x, y, r, a) => { const c = K.c; if (a <= 0.01) return; c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.min(1, a); c.drawImage(glow, x - r, y - r, r * 2, r * 2); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; };
  const night = document.createElement('canvas'); night.width = 150; night.height = 234; const ng = night.getContext('2d'); // 바닥을 덮는 어둠. 작게 그려 늘린다
  const path = (c, l) => { c.beginPath(); l.forEach((q, i) => (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]))); };
  const ease = (u) => u * u * (3 - 2 * u), flame = (x, y, z, t, a) => { const k = Math.sin(t * 9 + x), j = Math.sin(t * 13 + y), c = K.c; c.globalAlpha = a; el(x, y - 2 * z, 11 * z, 15 * z + k * 1.4, '#d8501e'); el(x + j * 1.3, y - 6 * z, 8.4 * z, 14 * z + j * 1.5, FIRE); el(x - k, y - 2 * z, 6 * z, 10 * z, GOLD); el(x, y, 3.4 * z, 6 * z, '#fffbe6'); c.globalAlpha = 1; };
  // 방: 거대한 것의 갈비뼈 안. 바닥의 해는 이빨 난 입이 되어 있다
  function paint() {
    const q = document.createElement('canvas'); q.width = 620; q.height = 820; const g = q.getContext('2d'), ln = (l, col, w) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; path(g, l); g.stroke(); };
    L.forEach((o) => { const a = at({ x: MX, y: MY }, o.x, o.y), d = gap(o, { x: MX, y: MY }); ln([[MX + Math.cos(a) * 172, MY + Math.sin(a) * 172], [o.x - Math.cos(a) * (d > 200 ? 27 : 20), o.y - Math.sin(a) * 27]], '#7d6230', 3); [[30, 2], [25, 5]].forEach(([r, w]) => { g.strokeStyle = '#7d6230'; g.lineWidth = w; g.beginPath(); g.ellipse(o.x, o.y, r, r * 0.72, 0, 0, TAU); g.stroke(); }); for (let i = 0; i < 12; i++) { const b = i * TAU / 12; ln([[o.x + Math.cos(b) * 34, o.y + Math.sin(b) * 24.5], [o.x + Math.cos(b) * 39, o.y + Math.sin(b) * 28]], '#7d6230', 2); } });
    for (let i = 0; i < 26; i++) { const a = i * TAU / 26, r = i % 2 ? 126 : 112; g.fillStyle = i % 2 ? '#5d5590' : '#77704f'; path(g, [[MX + Math.cos(a - 0.105) * 155, MY + Math.sin(a - 0.105) * 155], [MX + Math.cos(a) * r, MY + Math.sin(a) * r], [MX + Math.cos(a + 0.105) * 155, MY + Math.sin(a + 0.105) * 155]]); g.fill(); }
    for (let i = 0; i < 3; i++) { g.strokeStyle = 'rgba(93,85,150,.3)'; g.lineWidth = 2; g.beginPath(); g.arc(MX, MY, 30 + i * 26, i * 1.9, i * 1.9 + 4.2); g.stroke(); }
    [-1, 1].forEach((k) => { for (let i = 0; i < 6; i++) { const x0 = k < 0 ? 4 : 616, y = 96 + i * 122, w = 62 + (i % 2) * 10; [['rgba(0,0,0,.5)', 21, 7], ['#3b3560', 16, 0], ['#6c649c', 9, -2], ['#9a92c4', 3, -5]].forEach(([col, lw, dy]) => { g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0, y + dy); g.quadraticCurveTo(x0 - k * w, y + dy - 6, x0 - k * w * 1.05, y + 62 + dy); g.stroke(); }); } });
    for (let i = 0; i < 6; i++) { const x = rnd(110, 510), y = [170, 330, 520, 690, 740, 200][i], a0 = rnd(0, TAU), r = rnd(26, 38); g.fillStyle = '#0c0b1b'; for (let j = 0; j < 7; j++) { const a = a0 + j * 0.3; path(g, [[x + Math.cos(a - 0.12) * r, y + Math.sin(a - 0.12) * r * 0.8], [x + Math.cos(a) * (r + 15), y + Math.sin(a) * (r + 15) * 0.8], [x + Math.cos(a + 0.12) * r, y + Math.sin(a + 0.12) * r * 0.8]]); g.fill(); } } // 바닥을 베어 문 자국
    g.fillStyle = '#0a0918'; g.beginPath(); g.arc(MX, 30, 66, 0, Math.PI); g.fill(); for (let i = 0; i < 9; i++) { const a = (i + 0.5) * Math.PI / 9; ln([[MX + Math.cos(a) * 74, 32 + Math.sin(a) * 74], [MX + Math.cos(a) * (i % 2 ? 92 : 104), 32 + Math.sin(a) * (i % 2 ? 92 : 104)]], '#8a6a30', 5); } g.strokeStyle = '#a07a38'; g.lineWidth = 6; g.beginPath(); g.arc(MX, 30, 64, 0, Math.PI); g.stroke(); // 안쪽 벽의 해. 가운데가 먹혀 있다
    S.deco = q;
    for (let i = 0; i < 9; i++) { let a = i * TAU / 9 + rnd(-0.2, 0.2), r = 34; const l = []; for (let j = 0; j < 7; j++) { l.push([MX + Math.cos(a) * r, MY + Math.sin(a) * r]); r += rnd(26, 42); a += rnd(-0.17, 0.17); } S.crack.push(l); }
  }
  // 불 하나. 꺼지면 그을린 자리에 연기만 남는다
  function drawLight(o) {
    const c = K.c, t = now(), g = o.g, bob = Math.sin(t * 2.2 + o.v) * 2.5; el(o.x, o.y + 2, 17, 10, '#0b0a16'); el(o.x, o.y, 14, 8, g > 0.1 ? '#5c3a1c' : '#1b1930'); if (g > 0.1) el(o.x, o.y, 9 * g, 5 * g, GOLD);
    if (g < 0.1) { for (let i = 0; i < 3; i++) { const u = (t * 0.35 + i * 0.33 + o.v) % 1; c.globalAlpha = (1 - u) * 0.4; el(o.x + Math.sin(u * 5 + o.v) * 5, o.y - u * 34, 3 + u * 5, 3 + u * 4, '#6f6a92'); } c.globalAlpha = 1; return; }
    const e = S.e, hot = o.hot > t && e, a = hot ? at(o, e.x, e.y) : 0, z = (0.7 + 0.3 * g) * (hot ? 1.15 + Math.sin(t * 30) * 0.08 : 1), x = o.x + (hot ? Math.cos(a) * 7 : 0), y = o.y - 24 + bob + (hot ? Math.sin(a) * 7 : 0);
    flame(x, y, z * (0.4 + 0.6 * g), t, 1); for (let i = 0; i < 4; i++) { const q = t * 1.6 + o.v + i * TAU / 4, r = 20 * (0.5 + 0.5 * g), px = x + Math.cos(q) * r, py = y + 4 + Math.sin(q) * r * 0.4; c.fillStyle = i % 2 ? GOLD : FIRE; path(c, [[px, py - 5], [px + 3.2, py], [px, py + 5], [px - 3.2, py]]); c.fill(); }
    if (hot) { const u = clamp((o.hot - t) / 1.2, 0, 1); c.strokeStyle = PALE; c.lineWidth = 3; c.beginPath(); c.arc(x, y, 24 + 22 * u, 0, TAU); c.stroke(); }
  }
  // 바닥의 어둠: 사람과 불과 벨가르의 배 둘레만 걷힌다
  function shroud() {
    const t = now(), e = S.e, n = lit().length, won = t - S.won, bl = t - S.black, A = clamp(0.6 + 0.055 * (6 - n) + (e && e.rg ? 0.05 : 0) + (bl < 1.6 ? 0.3 : 0), 0, 0.95) * (S.won > -9 ? clamp(1 - won / 1.6, 0, 1) : 1); if (A < 0.02) return;
    const spot = (x, y, r, a) => { ng.globalAlpha = a; ng.drawImage(glow, (x + 60 - r) / 5, (y + 120 - r) / 5, r * 0.4, r * 0.4); };
    ng.globalCompositeOperation = 'source-over'; ng.globalAlpha = 1; ng.clearRect(0, 0, 150, 234); ng.fillStyle = `rgba(3,2,12,${A})`; ng.fillRect(0, 0, 150, 234); ng.globalCompositeOperation = 'destination-out';
    spot(K.P.x, K.P.y, 150 + 14 * n, 0.9); L.forEach((o) => { if (o.g > 0.05) { spot(o.x, o.y, 185 * o.g, 1); spot(o.x, o.y, 120 * o.g, 0.8); } }); if (e) spot(e.x, e.y, 110 + 16 * (6 - n) + S.mw * 130, 0.9); K.W.pools.forEach((q) => spot(q.x, q.y, 54, 0.5)); K.W.zones.forEach((z) => { if (z.k === 'd') z.safe.forEach((s) => spot(s.x, s.y, 120, 1)); });
    K.c.drawImage(night, -60, -120, 750, 1170);
  }
  function floor() {
    const c = K.c, t = now(), e = S.e, k = clamp((t - S.burn) / 1.4, 0, 1) * (S.won > -9 ? clamp(1 - (t - S.won) / 2, 0, 1) : 1); if (S.deco) c.drawImage(S.deco, 0, 0);
    shroud();
    if (S.burn > -9 && k > 0) { const p = 0.75 + Math.sin(t * 3) * 0.2; shine(MX, MY, 210, 0.3 * k * p); c.lineCap = c.lineJoin = 'round'; c.globalAlpha = 0.68; [['rgba(255,80,20,.3)', 13], ['rgba(255,120,40,.75)', 5], [PALE, 1.8]].forEach(([col, lw]) => { c.strokeStyle = col; c.lineWidth = lw * (0.8 + 0.2 * p); S.crack.forEach((l) => { path(c, l.slice(0, 1 + Math.ceil(k * 6))); c.stroke(); }); }); c.strokeStyle = `rgba(255,150,60,${0.7 * k})`; c.lineWidth = 6; c.beginPath(); c.arc(MX, MY, 162, -Math.PI / 2, -Math.PI / 2 + TAU * k); c.stroke(); c.globalAlpha = 1; } // 격노하면 바닥의 해에 금이 가고 그 틈이 탄다
    L.forEach((o) => shine(o.x, o.y, 120, 0.34 * o.g * (1 + Math.sin(t * 8 + o.v) * 0.06))); if (e) shine(e.x, e.y, 90 + S.mw * 90, 0.18 + 0.4 * S.mw);
    K.W.zones.forEach((z) => { if (!z.rift || z.t < 0) return; const p = clamp(z.t / z.T, 0, 1); for (let i = 0; i < 4; i++) { const r = z.r * (1 - i * 0.22) * (0.35 + 0.65 * p); el(z.x, z.y, r, r * 0.9, ['#2c2366', '#1b1546', '#0d0a26', '#05040f'][i]); } c.strokeStyle = '#8a7af0'; c.lineWidth = 2.5; for (let i = 0; i < 5; i++) { const a = t * 3.2 + i * TAU / 5; c.beginPath(); c.arc(z.x, z.y, z.r * (0.3 + 0.13 * i) * (0.4 + 0.6 * p), a, a + 1.1); c.stroke(); } });
  }

  /* 벨가르의 몸. 배가 곧 입이고, 등 뒤의 고리에는 삼킨 불이 하나씩 박힌다 */
  function body(e, sw, C) {
    const c = K.c, t = now(), f = Math.cos(e.a) >= 0 ? 1 : -1, n = ate(), rg = !!e.rg, down = e.daze > 0, d = sunk(), m = S.mode, cast = e.wind > 0, u = S.mw, s = (rg ? 1.14 : 1) * (1 + 0.012 * n), walk = !cast && !down && !(S.black > t - 1.6), br = Math.sin(t * 2.3) * 1.4, hop = walk ? Math.abs(Math.sin(e.ph * 0.6)) * 3 : 0, shk = down || m === 'last' || m === 'nova' ? Math.sin(t * 46) * 1.5 : 0;
    const heat = clamp(0.25 + n * 0.13 + (rg ? 0.2 : 0) + u * 0.5, 0, 1), skin = '#62589f', dk = '#433b78', lt = '#857ac4', ln = (col, w, ...p) => { c.strokeStyle = C(col); c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); }, pg = (col, ...p) => { c.fillStyle = C(col); c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.fill(); };
    el(e.x, e.y + 9, 44 * s * (1 - d * 0.2), 15 * s, d > 0 ? '#05040f' : 'rgba(0,0,0,.5)'); if (d >= 1) { el(e.x - 8, e.y + 7, 4, 2, GOLD); el(e.x + 8, e.y + 7, 4, 2, GOLD); return true; }
    c.save(); c.translate(e.x + shk, e.y); c.scale(s, s); if (d > 0) { c.beginPath(); c.rect(-140, -240, 280, 250); c.clip(); c.translate(0, d * 150); }
    // 등 뒤의 고리: 여섯 마디 가운데 삼킨 만큼 탄다
    const hy = -86 - hop + (down ? 12 : 0), hr = 45; c.lineCap = 'butt'; c.strokeStyle = C('#1a1638'); c.lineWidth = 12; c.beginPath(); c.arc(0, hy, hr, 0, TAU); c.stroke(); el(0, hy, hr - 5, hr - 5, '#06050f');
    for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + i * TAU / 6 + t * (down ? 0 : 0.15), on = i < n; c.strokeStyle = C(on ? (i === n - 1 && t - S.full < 0.5 ? '#fff' : '#ffb24a') : '#3a3363'); c.lineWidth = on ? 7 : 5; c.beginPath(); c.arc(0, hy, hr, a + 0.09, a + TAU / 6 - 0.09); c.stroke(); if (on) { const b = a + TAU / 12, l = 15 + Math.sin(t * 6 + i) * 3; pg('#ffcf70', Math.cos(b - 0.14) * (hr + 4), hy + Math.sin(b - 0.14) * (hr + 4), Math.cos(b) * (hr + l), hy + Math.sin(b) * (hr + l), Math.cos(b + 0.14) * (hr + 4), hy + Math.sin(b + 0.14) * (hr + 4)); } }
    // 해진 망토
    c.fillStyle = C('#14112b'); c.beginPath(); c.moveTo(-24, -74 - hop); for (let i = 0; i <= 8; i++) c.lineTo(-48 + i * 12 + Math.sin(t * 2.6 + i) * 2.5, (i % 2 ? -3 : 9) - (i === 0 || i === 8 ? 6 : 0)); c.lineTo(24, -74 - hop); c.fill(); pg('#231e48', -22, -70 - hop, -42, 0, -30, -6, -14, -60 - hop); pg('#231e48', 22, -70 - hop, 42, 0, 30, -6, 14, -60 - hop);
    // 발
    const lg = walk ? Math.sin(e.ph * 0.6) * 5 : 0; [[-1, lg], [1, -lg]].forEach(([k, q]) => { el(k * 17, 3 - Math.max(0, q), 12, 8, C(dk)); for (let i = -1; i < 2; i++) pg('#d8d0ec', k * 17 + i * 7 - 2.5, 5 - Math.max(0, q), k * 17 + i * 7 + 2.5, 5 - Math.max(0, q), k * 17 + i * 8, 13 - Math.max(0, q)); });
    c.translate(0, -hop); if (down) c.translate(0, 9);
    // 팔과 낫
    const up = m === 'stars' && cast, wide = (m === 'night' || m === 'last' || m === 'nova') && cast, back = m === 'bite' && cast;
    const hx = (up ? 30 : wide ? 52 : back ? 46 : down ? 40 : 38) * f, hY = up ? -104 : wide ? -78 : back ? -74 : down ? -12 : -44 + br, sx = 25 * f;
    c.save(); c.translate(hx, hY); c.rotate(up ? (f > 0 ? -1.35 : Math.PI + 1.35) : down ? (f > 0 ? 0.25 : Math.PI - 0.25) : f > 0 ? -0.95 : Math.PI + 0.95); c.scale(2.35, 2.35); c.translate(-7, 0); blade('scythe', C(rg ? '#ffb24a' : '#ffd27a')); c.restore();
    ln(dk, 13, sx, -66, (sx + hx) / 2 + 9 * f, (hY - 66) / 2 + 10, hx, hY); ln(skin, 8, sx, -67, (sx + hx) / 2 + 8 * f, (hY - 66) / 2 + 8, hx, hY); el(hx, hY, 7, 7, C(lt));
    const ox = (wide || back ? -54 : down ? -34 : up ? -40 : -36) * f, oY = wide ? -80 : back ? -70 : down ? 2 : up ? -30 : -34 - br, ex = (-25 * f + ox) / 2 - 10 * f, eY = (oY - 66) / 2 + 8; ln(dk, 13, -25 * f, -66, ex, eY + 2, ox, oY); ln(skin, 8, -25 * f, -67, ex, eY, ox, oY); el(ox, oY, 7, 7, C(lt)); for (let i = -1; i < 2; i++) { const a = at({ x: ex, y: eY }, ox, oY) + i * 0.5; ln('#e6dff5', 3, ox + Math.cos(a) * 6, oY + Math.sin(a) * 6, ox + Math.cos(a + 0.15) * 17, oY + Math.sin(a + 0.15) * 17); }
    // 몸통과 배
    const B = 31 + n * 0.9 + u * 3; el(0, -60, 29, 20, C(dk)); el(0, -61, 26, 17, C(skin)); el(0, -33, B + 3, 33 + br * 0.5, C(dk)); el(0, -35, B, 31 + br * 0.5, C(skin)); el(-9 * f, -46, B * 0.5, 13, C(lt)); el(-7 * f, -44, B * 0.5, 13, C(skin));
    if (!e.flash || e.flash <= 0) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = heat * (0.5 + Math.sin(t * 4) * 0.08); c.drawImage(glow, -40, -76, 80, 84); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; } // 살 밑으로 해가 비친다
    if (rg) [[-22, -56, -28, -40, -20, -28, -27, -14], [22, -58, 29, -44, 21, -30, 28, -18], [-10, -68, -17, -60, -12, -52]].forEach((p) => { ln('#ff7a2a', 4, ...p); ln(PALE, 1.5, ...p); });
    const w = 3 + 23 * u, h = 24 + 5 * u, lips = (a, b) => { c.beginPath(); c.moveTo(0, -35 - b); c.quadraticCurveTo(a * 1.9, -35, 0, -35 + b); c.quadraticCurveTo(-a * 1.9, -35, 0, -35 - b); }; c.fillStyle = C('#231d47'); lips(w + 5, h + 5); c.fill(); c.fillStyle = C('#0a0716'); lips(w, h); c.fill();
    c.save(); lips(w, h); c.clip(); el(0, -33, 26, 26, `rgba(226,84,24,${heat})`); el(0, -33, 20 * (0.7 + 0.3 * u), 20, `rgba(255,154,58,${heat})`); el(0, -33, 14, 15, `rgba(255,214,122,${heat})`); el(0, -33, 7.5 + Math.sin(t * 11), 8.5, `rgba(255,250,226,${heat})`); c.restore();
    for (let i = 0; i < 5; i++) { const v = -0.72 + i * 0.36, y = -35 + v * h, x = w * 0.95 * (1 - v * v), z = 5 + 5 * u; [-1, 1].forEach((k) => pg('#efe6d0', k * (x + 2), y - 3.4, k * (x + 2), y + 3.4, k * (x + 2 - z), y)); }
    // 머리
    c.save(); c.translate(6 * f, -80 + (down ? 7 : 0)); c.rotate((down ? -0.5 : back ? 0.22 : up ? -0.3 : 0) * f); c.scale(f, 1); const open = back || down || m === 'feast' || m === 'last' ? 1 : 0;
    [[-1, '#6e65a8'], [1, '#a79ddb']].forEach(([k, col]) => { c.fillStyle = C(col); c.beginPath(); c.moveTo(k * 6, -9); c.quadraticCurveTo(k * 25, -12, k * 22, -37); c.quadraticCurveTo(k * 35, -14, k * 11, 1); c.fill(); if (rg) { c.fillStyle = C('#ffb24a'); c.beginPath(); c.moveTo(k * 23.5, -24); c.lineTo(k * 22, -38); c.lineTo(k * 28, -23); c.fill(); } });
    el(1, 6 + open * 5, 10, 7, C(dk)); el(3, 4 + open * 3, 9, 3 + open * 5, '#0a0716'); el(0, -4, 14.5, 12, C(skin)); el(-4, -8, 7, 5, C(lt)); for (let i = 0; i < 4; i++) { pg('#efe6d0', -4 + i * 4.4, 4, -0.8 + i * 4.4, 4, -2.4 + i * 4.4, 9); if (open) pg('#efe6d0', -3 + i * 4, 13, 0.2 + i * 4, 13, -1.4 + i * 4, 9); }
    const ey = down ? 1.3 : 3.6; el(-3, -3, 5, 4.6, '#0a0716'); el(8, -3, 5, 4.6, '#0a0716'); el(-2.4, -3, 3.3, ey * 0.8, rg ? '#ff8a2a' : '#ffd84a'); el(8.4, -3, 3.3, ey * 0.8, rg ? '#ff8a2a' : '#ffd84a'); el(-1.6, -3, 1.2, ey * 0.5, '#fff'); el(9.2, -3, 1.2, ey * 0.5, '#fff'); c.restore();
    c.restore(); return true;
  }

  // 어둠 위에 그리는 것: 붉은 자리의 둘레, 이빨, 떨어지는 별, 터지는 빛
  function edge(z) {
    const c = K.c, p = clamp(z.t / z.T, 0, 1); if (z.t < 0) return; c.strokeStyle = `rgba(255,112,72,${0.3 + 0.45 * p})`; c.lineWidth = 2;
    if (z.k === 'c') { c.beginPath(); c.arc(z.x, z.y, z.r, 0, TAU); c.stroke(); }
    if (z.k === 'w') { c.beginPath(); c.moveTo(z.x, z.y); c.arc(z.x, z.y, z.r, z.a - z.half, z.a + z.half); c.closePath(); c.stroke(); if (z.ray) { c.globalCompositeOperation = 'lighter'; c.fillStyle = `rgba(255,130,40,${0.05 + 0.2 * p * p})`; c.fill(); c.globalCompositeOperation = 'source-over'; } }
    if (z.k === 'l') { c.save(); c.translate(z.x, z.y); c.rotate(z.a); c.strokeRect(0, -z.wd, z.len, z.wd * 2); c.restore(); }
    if (z.bite) fangs(z.x, z.y, z.a, z.half, z.r, 0.35 + 0.65 * p, 9 + 9 * p);
    if (z.nova) { shine(z.x, z.y, z.r, 0.2 + 0.6 * p); c.strokeStyle = GOLD; c.lineWidth = 3; c.beginPath(); c.arc(z.x, z.y, z.r * p, 0, TAU); c.stroke(); }
    if (z.star) { const h = (1 - p) * 300, x = z.x + h * 0.32, y = z.y - h, g = c.createLinearGradient(x, y, x + 46, y - 144); g.addColorStop(0, 'rgba(255,214,122,.75)'); g.addColorStop(1, 'rgba(255,150,60,0)'); c.fillStyle = g; path(c, [[x - 11, y - 4], [x + 46, y - 144], [x + 11, y + 4]]); c.fill(); shine(x, y, 44, 0.8); five(x, y, 19, z.t * 5, FIRE); five(x, y, 12, z.t * 5, PALE); }
  }
  const five = (x, y, r, a, col) => { const c = K.c; c.fillStyle = col; c.beginPath(); for (let i = 0; i < 10; i++) { const q = a + i * TAU / 10, l = i % 2 ? r * 0.44 : r; c.lineTo(x + Math.cos(q) * l, y + Math.sin(q) * l); } c.fill(); };
  const fangs = (x, y, a, half, r, al, z) => { const c = K.c; c.globalAlpha = al; c.fillStyle = '#efe6d0'; c.strokeStyle = 'rgba(20,10,30,.7)'; c.lineWidth = 1; [-1, 1].forEach((k) => { const q = a + k * half, u = Math.cos(q), v = Math.sin(q), nx = v * k, ny = -u * k; for (let d = 46; d < r - 10; d += 27) { const s = z * (0.7 + 0.6 * d / r), px = x + u * d, py = y + v * d; path(c, [[px - u * 9, py - v * 9], [px + nx * s * 1.7, py + ny * s * 1.7], [px + u * 9, py + v * 9]]); c.fill(); c.stroke(); } }); c.globalAlpha = 1; };
  function spark(q) {
    const c = K.c, t = now() - q.t0 - (q.wait || 0), p = t / q.T; if (p < 0) return; const a = 1 - p;
    if (q.k === 'ring') { c.globalAlpha = a; c.strokeStyle = GOLD; c.lineWidth = 7 * a + 1; c.beginPath(); c.arc(q.x, q.y, q.r * (0.25 + 0.75 * Math.sqrt(p)), 0, TAU); c.stroke(); c.globalAlpha = 1; }
    if (q.k === 'flash') shine(q.x, q.y, q.r * (0.6 + 0.4 * p), a);
    if (q.k === 'burst') { c.globalAlpha = a; c.strokeStyle = '#b4a2ff'; c.lineWidth = 5 * a + 1; c.lineCap = 'round'; for (let i = 0; i < 12; i++) { const b = i * TAU / 12 + 0.2, r = q.r * (0.5 + 0.6 * p); c.beginPath(); c.moveTo(q.x + Math.cos(b) * r, q.y + Math.sin(b) * r); c.lineTo(q.x + Math.cos(b) * (r + 20 * a), q.y + Math.sin(b) * (r + 20 * a)); c.stroke(); } c.globalAlpha = 1; }
    if (q.k === 'snap') { const u = clamp(t / 0.09, 0, 1), h = q.half * (1 - u * 0.94); c.globalAlpha = a; [-1, 1].forEach((k) => { c.fillStyle = k < 0 ? '#3a2f78' : '#2a2260'; c.beginPath(); c.moveTo(q.x, q.y); c.arc(q.x, q.y, q.r, q.a + k * h, q.a + k * (h + 0.34), k < 0); c.closePath(); c.fill(); }); fangs(q.x, q.y, q.a, Math.max(0.03, h), q.r, a, 18); c.globalAlpha = a * a; c.strokeStyle = '#fff'; c.lineWidth = 5 * a; c.lineCap = 'round'; c.beginPath(); c.moveTo(q.x + Math.cos(q.a) * 40, q.y + Math.sin(q.a) * 40); c.lineTo(q.x + Math.cos(q.a) * q.r, q.y + Math.sin(q.a) * q.r); c.stroke(); c.globalAlpha = 1; }
    if (q.k === 'beam' || q.k === 'cross') { c.save(); c.translate(q.x, q.y); c.rotate(q.a); c.globalCompositeOperation = 'lighter'; const wd = q.k === 'beam' ? q.wd : 13; for (let i = 0; i < (q.k === 'beam' ? 1 : 4); i++) { [['rgba(255,110,30,.5)', 1], ['rgba(255,180,80,.7)', 0.66], ['rgba(255,250,220,.9)', 0.3]].forEach(([col, z]) => { c.globalAlpha = a; c.fillStyle = col; c.fillRect(0, -wd * z * (0.4 + 0.6 * a), q.len, wd * 2 * z * (0.4 + 0.6 * a)); }); c.rotate(TAU / 4); } c.restore(); c.globalAlpha = 1; }
    if (q.k === 'rays') { c.globalCompositeOperation = 'lighter'; for (let i = 0; i < q.m; i++) { const b = q.a + i * TAU / q.m; [['rgba(255,120,40,.55)', 1], ['rgba(255,236,180,.8)', 0.5]].forEach(([col, z]) => { c.globalAlpha = a; c.fillStyle = col; c.beginPath(); c.moveTo(q.x, q.y); c.arc(q.x, q.y, 680, b - q.half * z * a, b + q.half * z * a); c.fill(); }); } c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; shine(q.x, q.y - 20, 150, a); }
    if (q.k === 'nova') { shine(q.x, q.y, q.r * (0.7 + 0.5 * p), a * 1.4); shine(q.x, q.y, q.r * 0.6, a); c.globalAlpha = a; c.strokeStyle = PALE; c.lineWidth = 12 * a; c.beginPath(); c.arc(q.x, q.y, q.r * (0.5 + 0.5 * p), 0, TAU); c.stroke(); c.globalAlpha = 1; }
    if (q.k === 'sun') { const u = ease(clamp(p * 1.25, 0, 1)), y = q.y - 150 * u, r = 20 + 30 * u, al = clamp((1 - p) * 3, 0, 1); shine(q.x, y, r * 5, al * 0.8); c.globalAlpha = al; c.strokeStyle = GOLD; c.lineCap = 'round'; for (let i = 0; i < 16; i++) { const b = i * TAU / 16 + t * 0.4, l = r * (i % 2 ? 1.5 : 1.85); c.lineWidth = i % 2 ? 3 : 5; c.beginPath(); c.moveTo(q.x + Math.cos(b) * r * 1.2, y + Math.sin(b) * r * 1.2); c.lineTo(q.x + Math.cos(b) * l, y + Math.sin(b) * l); c.stroke(); } el(q.x, y, r, r, '#ffc45a'); el(q.x, y, r * 0.78, r * 0.78, PALE); c.globalAlpha = 1; } // 삼켜졌던 해가 떠오른다
  }
  function lightUp() {
    const c = K.c, t = now(), e = S.e, P = K.P, bl = t - S.black;
    if (e && bl < 1.7) { const a = clamp(Math.min(bl * 5, (1.7 - bl) * 3), 0, 1); const v = c.createRadialGradient(P.x, P.y - 8, 20, P.x, P.y - 8, 120); v.addColorStop(0, `rgba(2,1,8,${0.25 * a})`); v.addColorStop(1, `rgba(2,1,8,${0.93 * a})`); c.fillStyle = v; c.fillRect(-200, -300, 1040, 1400); c.globalAlpha = a; const g = gut(e), z = 1 + clamp(bl / 1.1, 0, 1); [-6, 9].forEach((x) => { el(e.x + x, e.y - 91, 4, 3.4, '#ff8a2a'); el(e.x + x, e.y - 91, 1.8, 1.6, '#fff'); }); c.globalAlpha = 1; shine(g.x, g.y, 46 * z, a); el(g.x, g.y, 3 * z, 15 * z, `rgba(255,214,122,${a})`); el(g.x, g.y, 1.4 * z, 11 * z, `rgba(255,255,240,${a})`); } // 격노: 온 방이 꺼지고 눈과 배의 금만 남는다
    L.forEach((o) => shine(o.x, o.y - 26, 46 + Math.sin(t * 9 + o.v) * 3, 0.42 * o.g * (bl < 1.7 ? 0.3 : 1))); if (!K.W.zones.some((z) => z.k === 'd')) K.W.zones.forEach(edge); else K.W.zones.forEach((z) => z.k === 'd' ? halo(z) : edge(z));
    if (e && sunk() < 0.5) { const g = gut(e), u = S.mw; shine(g.x, g.y, 42 + 34 * u, 0.22 + 0.26 * u); if (u > 0.5) { c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 9; i++) { const a = i * TAU / 9 + t * 0.5, l = (70 + Math.sin(t * 5 + i * 2) * 22) * u * (e.end ? 1.35 : 1); c.globalAlpha = (u - 0.5) * 0.8; c.fillStyle = '#ffb45a'; path(c, [[g.x + Math.cos(a - 0.13) * 20, g.y + Math.sin(a - 0.13) * 20], [g.x + Math.cos(a) * l * 1.3, g.y + Math.sin(a) * l * 1.3], [g.x + Math.cos(a + 0.13) * 20, g.y + Math.sin(a + 0.13) * 20]]); c.fill(); } c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; } }
    if (e && !P.dead && sunk() < 0.5 && P.y < e.y - 6 && P.y > e.y - 150 && Math.abs(P.x - e.x) < 56) { c.globalAlpha = 0.6; K.fig(c, P.x, P.y, { body: '#8fc6ff', pad: '#8fc6ff', belt: '#8fc6ff', skin: '#dff0ff', helm: '#b9dcff', eye: '#16324a', w: '', a: P.a, sw: 0, side: 1, ph: P.ph, mv: P.mv }); c.globalAlpha = 1; } // 큰 몸 뒤에 서도 내가 어디 있는지 비친다
    S.fx = S.fx.filter((q) => t - q.t0 - (q.wait || 0) < q.T); S.fx.forEach(spark);
    const d = K.W.zones.find((z) => z.k === 'd' && z.t >= 0); if (d && !P.dead) { const s = near(d.safe, P); if (gap(s, P) > s.r) { const a = at(P, s.x, s.y), k = 34 + Math.sin(t * 12) * 4, x = P.x + Math.cos(a) * k, y = P.y - 8 + Math.sin(a) * k; c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = '#ffe28a'; c.strokeStyle = 'rgba(0,0,0,.75)'; c.lineWidth = 3; path(c, [[13, 0], [-6, -9], [-2, 0], [-6, 9]]); c.closePath(); c.stroke(); c.fill(); c.restore(); } } // 화면 밖의 빛도 찾아갈 수 있게 가리킨다
  }
  function halo(z) { const c = K.c, p = clamp(z.t / z.T, 0, 1); z.safe.forEach((s) => { shine(s.x, s.y, s.r * 1.5, 0.45); c.strokeStyle = '#ffe28a'; c.lineWidth = 3; c.beginPath(); c.arc(s.x, s.y, s.r, 0, TAU); c.stroke(); if (s.drop) { five(s.x, s.y, 20, z.t * 1.5, FIRE); five(s.x, s.y, 12, z.t * 1.5, PALE); } c.globalAlpha = 0.5 + 0.5 * p; c.lineWidth = 5; c.beginPath(); c.arc(s.x, s.y, s.r, -Math.PI / 2, -Math.PI / 2 + TAU * p); c.stroke(); c.globalAlpha = 1; }); }

  return {
    sets: [['bite', 'stars', 'night', 'bite', 'feast'], ['feast', 'gnaw', 'stars', 'dive', 'night'], ['hexa']],
    every: [1.5, 1.05],
    last: ['core', 'rays', 'pools', 'flare', 'pool', 'nova'],
    pats,
    says: { in: '작은 불빛이 제 발로 왔구나.', bite: '한입이면 된다.', stars: '별도 한입이었다.', night: '이리 온. 따뜻하다.', feast: '이 불은 내 것이다.', gnaw: '더. 더 다오.', dive: '어둠이 먼저 맛을 보겠단다.', hexa: '다 먹은 줄 알았느냐.', rage: '아직… 배가 고프다.', last: '뜨거워. 그래도 못 뱉는다.', out: '뜨거워… 해가…' },
    room(b) { K.W.pil = []; S.e = b; if (b) b.y = 300; else S.won = -8; paint(); },
    props: () => L.map((o) => ({ x: o.x, y: o.y, draw: () => drawLight(o) })),
    tick(e, dt) {
      const t = now(), down = e.stun > 0; if (down) { S.slide = S.dive = S.gulp = null; }
      const z = K.W.zones.find((q) => q.bite && q.by === e), want = t < S.open || (e.end === 2 && down) ? 1 : z ? 0.15 + 0.75 * clamp(z.t / z.T, 0, 1) : S.gulp ? 0.95 : e.wind > 0 && S.mode === 'spew' ? 0.8 : e.wind > 0 && (S.mode === 'last' || S.mode === 'nova') ? 0.85 : t - S.full < 0.35 ? 0.5 : e.rg ? 0.26 : 0.06;
      S.mw += (want - S.mw) * Math.min(1, 11 * dt); if (!(e.wind > 0) && !z) S.mode = '';
      if (S.slide) { const q = S.slide, u = clamp((t - q.t) / q.T, 0, 1); if (u > 0) { e.x = q.x0 + (q.x - q.x0) * ease(u); e.y = q.y0 + (q.y - q.y0) * ease(u); fit(e); } if (u >= 1) S.slide = null; }
      if (S.mw > 0.6 && Math.random() < dt * 26 && K.W.parts.length < 180) K.W.parts.push({ x: e.x + rnd(-16, 16), y: e.y - 36 + rnd(-16, 16), vx: rnd(-90, 90), vy: -rnd(40, 170), t: 0, T: rnd(0.4, 0.7), col: Math.random() < 0.5 ? GOLD : FIRE, z: rnd(2, 5) });
    },
    walk: () => now() - S.black < 1.7 || !!S.slide,
    hit: () => (now() < S.open ? 1.35 : sunk() > 0.5 ? 0.2 : S.gulp ? 1.3 : undefined), // 갈라진 배는 두 배(뻗은 1.5배에 1.35배), 땅에 잠긴 동안에는 거의 안 들어간다
    rage(e) { // 온 방이 캄캄해지고, 남은 불 둘을 빨아들인 뒤 배가 갈라진다. 바닥의 해에도 금이 간다
      const t = now(); S.slide = S.dive = S.gulp = null; S.open = Math.min(S.open, t); S.mode = ''; S.black = t; e.cd = 2.1; e.sIm = t + 3; L.forEach((o) => { o.dim = o.hot = -9; }); const l = lit().sort((a, b) => gap(b, K.P) - gap(a, K.P)).slice(0, Math.min(2, Math.max(0, lit().length - 1))); l.forEach((o, i) => later(e, 0.3 + i * 0.3, () => snuff(e, o)));
      snd('dusk'); later(e, 1.15, () => { const g = gut(e); S.burn = now(); S.full = now(); K.freeze(0.12); quake(15); burst(g.x, g.y, '#ffb24a', 44, 400); fx('nova', 0.7, { x: g.x, y: g.y, r: 240 }); fx('ring', 0.8, { x: MX, y: MY, r: 300 }); snd('howl'); snd('crash'); buzz([60, 40, 120]); });
    },
    end(e) { S.open = Math.min(S.open, now()); S.black = Math.min(S.black, now() - 1.4); S.slide = S.dive = S.gulp = null; S.mode = 'last'; if (S.burn < 0) S.burn = now(); lit().forEach((o) => { snuff(e, o); }); },
    dead(o) { if (o !== S.e) return; const g = gut(o); S.e = null; S.won = now(); S.fx = []; fx('sun', 4.2, { x: g.x, y: g.y }); fx('flash', 0.5, { x: g.x, y: g.y, r: 170 }); L.forEach((q) => light(q, g)); },
    floor, body, glow: lightUp,
    over() { const dt = clamp(now() - (S.last || now()), 0, 0.1); S.last = now(); L.forEach((o) => { const g = !o.on || now() - o.lit < 0.35 ? 0 : o.dim > now() ? 0.28 : S.gulp && S.gulp.o === o ? 0.6 : 1; o.g += (g - o.g) * Math.min(1, 9 * dt); }); },
    hud(w, y) { // 남은 불 여섯. 체력 막대 바로 아래
      if (!S.e || S.e.hp <= 0) return; const c = K.c; L.forEach((o, i) => { const x = w / 2 + (i - 2.5) * 19, v = y + 33; el(x, v, 8, 8, 'rgba(6,5,15,.75)'); if (o.g > 0.5) { el(x, v, 4.6, 6, FIRE); el(x, v + 1, 2.6, 3.8, PALE); } else { c.strokeStyle = '#6a62a0'; c.lineWidth = 1.6; c.beginPath(); c.arc(x, v, 4.4, 0, TAU); c.stroke(); } });
    },
    see: () => 540,
  };
};
