/* 마왕성 정복기 시안: 큰 귀환. 세 층 넘게 쓸고 돌아가려 하면 성이 그냥 보내 주지 않는다.
 * 부르면 귀환문이 바닥에서 솟고, 종이 세 번 울릴 때마다 떼가 몰려온다. 문이 열리면 들어가거나, 닫힐 때까지 버티며 배율을 더 챙긴다.
 * 상태는 W.xg 하나에 다 있어서 층을 떠나거나 다시 켜면 저절로 사라진다. 저장에는 S.run.xf(버틴 몫을 이미 받은 층), xd(이 층의 떼가 떨어뜨린 장비 수), xs(간발로 나간 층)만 남는다.
 */
'use strict';
const EXIT = {
  on: true, from: 3, // 이만큼 토벌한 뒤부터. on 이 false면 늘 2초 귀환이다
  far: [176, 206, 234], tight: [122, 130, 142], // 영웅에게서 문까지. tight: 화면이 작아 그 거리로는 문이 위아래 단추에 가릴 때
  rise: 9, at: [0.5, 3.5, 6.5], kill: 0.12, cut: 3, // 열리기까지(초), 종이 울리는 때, 한 마리 잡을 때마다 당겨지는 시간과 그 끝
  wave: [8, 10, 12], top: 26, more: 4, cap: 60, hp: 0.7, near: 260, late: 0.7, rush: 2.6, // 떼의 크기(+토벌 수)와 한 떼의 끝, 다시 부를 때마다 느는 수, 깨어 있는 적의 끝, 체력의 몫, 이보다 가까이서는 안 나온다, 종이 울리고 나오기까지, 들이치는 시간
  elite: [5, 10], // 셋째 종에 정예가 하나, 둘 끼는 토벌 수
  open: 12, step: 3, up: 0.1, pour: [[0.5, 10], [3.2, 13], [6, 16], [9, 19]], lead: 2, // 열려 있는 시간, 이만큼 버틸 때마다 오르는 배율, 그사이 몰려오는 떼 [언제, 몇 마리(+토벌 수)], lead: 정예가 끼는 차례
  slip: 1.5, again: 15, items: 6, pay: 0.5, hit: [46, 21], w: 92, push: 260, // 간발로 치는 시간, 다시 부를 때까지, 한 층의 떼가 떨어뜨리는 장비의 끝, 떼가 주는 골드와 경험치의 몫, 빛에 닿는 자리, 문틈, 닫히며 밀어내는 거리
};
const EXITRUN = (K) => {
  const { TAU, calm, G, rnd, pick, clamp, foe, fit, burst, label, el, box, go } = K;
  const jolt = (v) => { if (!calm) K.quake(v); }, ring = (x, y, r, T, col, t) => K.W.bolts.push({ k: 'ring', x, y, r, t: t || 0, T, col }), gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const live = (q) => !!q && q.ph !== 'off', left = (q) => EXIT.open - q.o, wide = (q) => (q.ph === 'rise' ? 0 : EXIT.w * clamp(left(q) / EXIT.open, 0, 1)); // wide: 남은 틈이 곧 남은 시간이다
  const down = (P) => P.home > 0 && P.way >= 0; // 다음 층으로 가려고 버티는 동안에는 저절로 문에 들어가지 않는다
  // 지금 누르면 어떻게 되는지. 0 늘 하던 2초 귀환, 1 큰 귀환, 2 잠김(파수꾼이나 보스와 싸우는 동안)
  function kind() {
    const W = K.W, R = K.R; if (!EXIT.on || !R || (R.streak || 0) < EXIT.from || W.rest || (W.f - 1) % 10 === 0) return 0;
    if (W.boss) return W.en.some((e) => e.k === 'boss' && e.aw && e.hp > 0) ? 2 : 0; return W.pen || W.lord === 1 ? 2 : 1;
  }
  function view() { const W = K.W, P = K.P; return [W.w > K.VW ? clamp(P.x - K.VW / 2, -30, W.w - K.VW + 30) : (W.w - K.VW) / 2, clamp(P.y - K.vh * 0.47, -90, W.h - K.vh + 190)]; }
  // 문이 설 자리: 방 가운데 쪽, 화면 안, 기둥과 함정과 놓인 것에서 떨어진 곳. 오른쪽 아래는 기술 단추 자리라 피한다
  function spot() {
    const W = K.W, P = K.P, [cx, cy] = view(), mx = W.w / 2 - P.x, my = W.h / 2 - P.y, md = Math.hypot(mx, my) || 1, pull = Math.min(1, md / 220); let best = null, top = -1e9;
    const room = (x, y) => {
      const o = { x, y }; let m = 30; W.pil.forEach((p) => { m = Math.min(m, gap(p, o) - p.r - 60); }); W.traps.forEach((t) => { m = Math.min(m, trapGap(t, o) - 62); }); W.objs.forEach((q) => { if (q.k !== 'urn') m = Math.min(m, gap(q, o) - 104); }); W.stairs.forEach((q) => { m = Math.min(m, gap(q, o) - 122); });
      W.en.forEach((e) => { if (e.k === 'seal') m = Math.min(m, gap(e, o) - 110); }); if (W.gate) m = Math.min(m, gap(W.gate, o) - 170); if (W.hold) m = Math.min(m, (gap(W.hold, o) - W.hold.r - 74) * 0.5); if (W.land) W.land.forEach((l) => { if (l.props) l.props().forEach((q) => { m = Math.min(m, gap(q, { x, y: y - 24 }) - 104); }); }); return m; // 빛샘이 문에 가리지 않게 한다
    };
    for (const r of EXIT.far.concat(EXIT.tight)) { if (r < EXIT.far[0] && best && best.s) break; for (let i = 0; i < 32; i++) {
      const a = i * TAU / 32, x = P.x + Math.cos(a) * r, y = P.y + Math.sin(a) * r; if (x < 92 || x > W.w - 92 || y < 196 || y > W.h - 96 || (W.run && W.run.on && y > W.run.y - 130)) continue;
      const sx = x - cx, sy = y - cy, seen = sx > 74 && sx < K.VW - 74 && sy > K.topY + 186 && sy < K.botY - 44, v = Math.min(0, room(x, y)) * 5 + (Math.cos(a) * mx + Math.sin(a) * my) / md * 60 * pull + (seen ? 110 : 0) - (sx > K.VW - 150 && sy > K.botY - 115 ? 60 : 0) + rnd(0, 10); if (v > top && (seen || r >= EXIT.far[0])) { top = v; best = { x, y, s: seen && v > 40 }; }
    } }
    return best || { x: clamp(P.x, 92, W.w - 92), y: clamp(P.y - 180, 196, W.h - 96) };
  }
  // 좁은 방이라 자리가 모자라면 솟아오르며 부순다
  function clear(q) {
    const W = K.W; W.pil = W.pil.filter((p) => { if (p.s === 'head' || gap(p, q) > p.r + 52) return true; burst(p.x, p.y - 10, '#a89a84', 18, 240); return false; });
    W.traps = W.traps.filter((t) => { if (trapGap(t, q) > 46) return true; if (t.head) W.pil.splice(W.pil.indexOf(t.head), 1); return false; }); W.objs.forEach((o) => { if (o.k === 'urn' && !o.used && gap(o, q) < 64) { o.used = true; burst(o.x, o.y - 6, '#8a6a4a', 6, 150); } });
  }
  function toll(i) { K.snd('bless', { rate: 0.66 + i * 0.09 }); K.snd('anvil', { rate: 0.5 + i * 0.08 }); }

  /* ---------- 몰려오는 떼 ---------- */
  // 어둠 속 두 쪽. 화면 밖이고 서로 떨어진 곳을 고른다
  function sides() {
    const W = K.W, P = K.P, [cx, cy] = view(), l = [], a0 = rnd(0, TAU), low = W.run && W.run.on ? W.run.y - 70 : W.h - 60;
    for (let i = 0; i < 24; i++) for (const r of [330, 420, 520]) {
      const a = a0 + i * TAU / 24, x = clamp(P.x + Math.cos(a) * r, 46, W.w - 46), y = clamp(P.y + Math.sin(a) * r, 84, Math.max(90, low)), d = Math.hypot(x - P.x, y - P.y); if (d < EXIT.near + 35) continue;
      const out = x < cx - 15 || x > cx + K.VW + 15 || y < cy - 10 || y > cy + K.vh + 10 || y > cy + K.botY + 30; l.push({ x, y, a: Math.atan2(y - P.y, x - P.x), v: (out ? 200 : 0) - Math.abs(d - 350) * 0.6 + rnd(0, 70) });
    }
    if (!l.length) return []; l.sort((a, b) => b.v - a.v); const b = l.find((q) => Math.abs(K.turnTo(l[0].a, q.a)) > 1.7) || l.find((q) => gap(q, l[0]) > 200) || l[0]; return [l[0], b];
  }
  // 무리의 i번째 자리. 벽에 밀려 코앞에 나오게 되면 돌아가며 다시 찾고, 그래도 없으면 나오지 않는다
  function put(e, s, i) {
    const W = K.W, P = K.P, r = 13 * Math.sqrt(i + 0.4), x = s.x + Math.cos(i * 2.4) * r, y = s.y + Math.sin(i * 2.4) * r, a = Math.atan2(y - P.y, x - P.x), d = Math.max(EXIT.near + 12, Math.hypot(x - P.x, y - P.y)), low = W.run && W.run.on ? W.run.y - 30 : 1e9;
    for (let j = 0; j < 13; j++) { const q = a + (j % 2 ? 1 : -1) * Math.ceil(j / 2) * 0.13; e.x = P.x + Math.cos(q) * d; e.y = P.y + Math.sin(q) * d; fit(e); if (e.y < low && gap(e, P) >= EXIT.near) { e.aw = e.xw = true; e.xr = EXIT.rush; if (e.k === 'mob') e.cd = Math.max(e.cd, 0.5); else e.cd = 1.2; W.en.push(e); return true; } }
    return false;
  }
  function wave(w) {
    const W = K.W, P = K.P; let s = w.s; if (s.length < 2 || s.some((q) => gap(q, P) < EXIT.near + 30)) s = W.xg.sd = sides(); if (!s.length) return;
    const z = ZONES[W.zi], by = (t) => (z.m.find((v) => v[1] === t) || [])[0], l = SQUAD.filter((v) => v.from <= W.f && v.l.every(([t]) => by(t))), sq = pick(l).l, sum = sq.reduce((m, v) => m + v[1] + v[2], 0), n = Math.min(w.n, EXIT.cap - W.en.filter((e) => e.aw && !e.gone && e.k !== 'seal').length);
    for (let i = 0; i < n; i++) { let u = ((i * 0.618) % 1) * sum, tr = sq[0][0]; for (const v of sq) { tr = v[0]; if ((u -= v[1] + v[2]) < 0) break; } const e = foe('mob', by(tr), tr ? [tr] : [], W.f, 0, 0, 0); e.hp = e.max = e.max * EXIT.hp; put(e, s[i % 2], i >> 1); }
    for (let i = 0; i < w.e; i++) { const t = pick(sq)[0], tr = t === 'reg' || t === 'boom' ? '' : t; let e, j = 0; do { e = foe('elite', by(tr) || z.m[0][0], tr ? [tr] : [], W.f, 0, 0, 0); K.empower(e, W.f > 20 ? 2 : 1); } while (e.mod && e.mod.includes('split') && ++j < 12); put(e, s[i % 2], 14); } // 갈라지는 것은 토벌 수를 흐리니 뺀다
    K.snd(w.i ? 'warn' : 'horn'); jolt(4);
  }
  const size = (q, n) => Math.min(EXIT.top, n + K.R.streak) + q.n * EXIT.more;
  const call = (q, i, n, e) => { const s = sides(); q.sd = s; q.sT = 1.5; q.due.push({ t: EXIT.late, n: size(q, n), e, s, i }); };

  /* ---------- 차례 ---------- */
  function start(W, P) {
    const old = W.xg, s = spot(), q = { x: s.x, y: s.y, g: { x: s.x, y: s.y - 3 }, ph: 'rise', n: old ? old.n + 1 : 0, t: 0, o: 0, cut: 0, s: 0, h: 0, e: 0, cool: 0, k0: W.kills, p: 0, w: 0, bl: 0, fl: 0, pop: 0, wh: 0, up: 0.75, sd: [], sT: 0, due: [], mo: [], walk: false, pay: K.R.xf !== W.f, draw };
    W.xg = q; P.home = 0; clear(q); ring(P.x, P.y - 20, 120, 0.6, '#9fd4ff'); ring(q.x, q.y, 110, 0.8, '#9fd4ff', -0.2); burst(q.x, q.y, '#8d8f9c', 20, 190); jolt(6); K.snd('gate'); toll(0); K.buzz([40, 50, 90]);
  }
  function stroke(q, i) {
    const R = K.R, W = K.W; if (i) toll(i); for (let j = 0; j < 2; j++) ring(q.x, q.y - 50, 120 + j * 90, 0.7, j ? '#dff1ff' : '#7fb8ff', -j * 0.1); burst(q.x - 54, q.y, '#8d8f9c', 9, 150); burst(q.x + 54, q.y, '#8d8f9c', 9, 150); jolt(5 + i * 2); K.buzz(40);
    call(q, i, EXIT.wave[i], i < 2 ? 0 : EXIT.elite.filter((n) => R.streak >= n).length); if (i === 1 && R.chase && !W.en.some((e) => e.hunt)) { W.hT = 0; K.hound(); } // 뒤쫓던 사냥개도 종소리를 듣는다
  }
  function opened(q) {
    q.ph = 'open'; q.o = 0; q.fl = 1; q.pop = 1; q.h = 1; if (!calm) K.freeze(0.12); jolt(11); K.snd('gate', { rate: 0.8 }); K.snd('win', { rate: 0.72 }); K.buzz([60, 40, 140]);
    for (let i = 0; i < 4; i++) ring(q.x, q.y - 30, 110 + i * 85, 0.85, i % 2 ? '#fff' : i ? '#ffe28a' : '#9fd4ff', -i * 0.08); burst(q.x, q.y - 40, '#dff1ff', 36, 380);
  }
  function paid(q) { // 버틴 몫. 한 층에 한 번만 준다
    K.R.xf = K.W.f; G.exitUp(EXIT.up); q.pop = 1; q.fl = 0.8; ring(q.x, q.y - 50, 150, 0.5, '#ffce5a'); ring(q.x, q.y - 50, 90, 0.4, '#fff2c0'); burst(q.x, q.y - 110, '#ffce5a', 18, 260); jolt(5); K.snd('crit'); K.snd('good', { rate: 1 + q.p * 0.12 }); K.buzz(30);
  }
  function enter(q) { q.ph = 'in'; K.P.out = true; K.P.home = 0; K.freeze(calm ? 0.1 : 0.25); K.snd('home'); K.buzz(60); }
  function touch(q) {
    const P = K.P; if (left(q) >= EXIT.slip) { K.R.xs = 0; return enter(q); } q.ph = 'slip'; q.e = 0; P.out = true; P.home = 0; if (K.R.xs !== K.W.f) { K.R.xs = K.W.f; G.exitUp(EXIT.up); } q.pop = 1; K.slowly(0.5); // 닫히는 틈으로 빠져나간다
    K.txt(P.x, P.y - 54, '간발', '#ffe28a', 26); for (let i = 0; i < 2; i++) ring(P.x, P.y - 6, 48 + i * 40, 0.5, '#ffe28a', -i * 0.05); K.snd('dodge');
  }
  function slam(q) {
    const W = K.W; q.ph = 'shut'; q.e = 0; q.cool = EXIT.again; q.due = []; q.sT = 0; if (!calm) K.freeze(0.1); jolt(14); K.snd('crash'); K.snd('kill'); K.buzz([90, 40, 60]);
    for (let i = 0; i < 3; i++) ring(q.x, q.y - 20, 120 + i * 80, 0.6, i % 2 ? '#fff' : '#9fd4ff', -i * 0.06); burst(q.x, q.y - 40, '#dff1ff', 26, 420); burst(q.x, q.y, '#8d8f9c', 20, 260);
    W.en.forEach((e) => { const d = gap(e, q); if (!e.aw || e.gone || e.box || e.k === 'seal' || e.k === 'boss' || d > EXIT.push) return; const a = Math.atan2(e.y - q.y, e.x - q.x), v = 760 * (1 - d / EXIT.push * 0.5) * 12 / Math.max(12, e.r); e.kx += Math.cos(a) * v; e.ky += Math.sin(a) * v; K.stun(e, 0.8); });
  }
  const code = () => { const q = K.W.xg; return live(q) && q.ph !== 'shut' ? (q.ph === 'rise' ? 'r' : 'o' + G.loot()) : !kind() ? '' : kind() === 2 ? 'l' : q && q.cool > 0 ? 'c' : ''; };

  /* ---------- 그림 ---------- */
  const RUNE = [[[-3, -5, 3, -1], [3, -1, -3, 5]], [[0, -5, 0, 5], [0, -5, 4, -1], [0, 1, -4, 5]], [[-4, -4, 4, -4], [0, -4, 0, 5], [-3, 1, 3, 1]], [[-3, 5, 0, -5], [0, -5, 3, 5]]];
  const SPOT = [-26, -58].map((y) => [-54, y, 0]).concat([0.1, 0.3, 0.5, 0.7, 0.9].map((u) => { const v = 1 - u; return [(u * u - v * v) * 54, v * v * -84 + 2 * u * v * -146 + u * u * -84, (u - 0.5) * 1.7]; }), [-58, -26].map((y) => [54, y, 0])); // 기둥과 아치에 새긴 글자 아홉
  const lit = (q, i) => (q.ph === 'rise' ? clamp(q.t / EXIT.rise * SPOT.length - i, 0, 1) : q.ph === 'shut' ? clamp(1 - q.e * 4, 0, 1) : 1), gold = (q) => q.ph !== 'rise' && q.ph !== 'shut';
  const sway = (q) => (q.ph === 'open' && left(q) < 3 && !calm ? Math.sin(K.W.t * 71) * 2.2 : 0);
  function hole(c, x, y) { c.beginPath(); c.moveTo(x - 46, y + 8); c.lineTo(x - 46, y - 78); c.quadraticCurveTo(x, y - 134, x + 46, y - 78); c.lineTo(x + 46, y + 8); c.closePath(); }
  function draw(q) { // 돌기둥 둘과 글자 새긴 아치. 그 안에서 두 쪽 문이 빛을 좁혀 온다
    const W = K.W, c = K.c, y = q.y, x = q.x + sway(q), g = wide(q); if (q.h <= 0.01) return;
    el(q.x, y + 7, 78 * Math.min(1, q.h * 1.6), 17, 'rgba(0,0,0,.5)'); c.save(); c.beginPath(); c.rect(x - 95, y - 170, 190, 181); c.clip(); c.translate(0, (1 - q.h) * 136);
    c.save(); hole(c, x, y); c.clip(); const open = gold(q), a = open ? 1 : 0.16 + 0.34 * clamp(q.t / EXIT.rise, 0, 1) + Math.sin(W.t * 5) * 0.04, f = c.createLinearGradient(0, y - 110, 0, y + 8);
    if (open) { f.addColorStop(0, '#f4fbff'); f.addColorStop(0.5, 'rgba(205,232,255,.86)'); f.addColorStop(1, 'rgba(150,200,255,.55)'); } else { f.addColorStop(0, `rgba(120,180,255,${a})`); f.addColorStop(1, `rgba(60,110,200,${a * 0.45})`); } c.fillStyle = f; c.fillRect(x - 46, y - 112, 92, 122);
    if (q.ph !== 'rise') [-1, 1].forEach((s) => { const e = x + s * g / 2; c.fillStyle = '#343a4c'; c.fillRect(s < 0 ? x - 48 : e, y - 114, 48 - g / 2, 124); c.fillStyle = '#4a5268'; c.fillRect(s < 0 ? e - 15 : e + 4, y - 114, 11, 124); c.fillStyle = '#232838'; for (let i = 0; i < 4; i++) c.fillRect(s < 0 ? e - 48 : e + 4, y - 96 + i * 27, 44, 2.5); c.fillStyle = q.ph === 'shut' ? '#8fa4cc' : '#ffe9b0'; c.fillRect(s < 0 ? e - 3 : e, y - 114, 3, 124); });
    c.restore();
    const arch = (w, col) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'butt'; c.beginPath(); c.moveTo(x - 54, y - 80); c.quadraticCurveTo(x, y - 146, x + 54, y - 80); c.stroke(); }; arch(25, '#12151f'); arch(20, '#4b5369'); c.save(); c.translate(0, -5); arch(5, '#76819f'); c.restore();
    [-54, 54].forEach((s) => { box(x + s - 12, y - 86, 24, 96, 3, '#12151f'); box(x + s - 10, y - 86, 20, 94, 2, '#4b5369'); box(x + s - 10, y - 84, 4, 90, 1, '#76819f'); box(x + s - 15, y - 92, 30, 11, 3, '#5d667e'); box(x + s - 15, y - 92, 30, 3.5, 2, '#8b97b6'); box(x + s - 16, y - 3, 32, 13, 3, '#5d667e'); box(x + s - 16, y - 3, 32, 3.5, 2, '#8b97b6'); });
    SPOT.forEach(([rx, ry, r], i) => { const v = lit(q, i); c.save(); c.translate(x + rx, y + ry); c.rotate(r); c.lineCap = 'round'; c.beginPath(); RUNE[i % 4].forEach((l) => { c.moveTo(l[0], l[1]); c.lineTo(l[2], l[3]); }); c.strokeStyle = '#1a1e2b'; c.lineWidth = 2.6; c.stroke(); if (v > 0) { c.globalAlpha = v; c.strokeStyle = open ? '#fff0b8' : '#d4ecff'; c.stroke(); c.globalAlpha = 1; } c.restore(); });
    c.restore(); const z = W.zones.some((o) => o.t >= 0 && Math.abs(o.x - q.x) < 340 && Math.abs(o.y - q.y) < 340); if (z) { c.save(); c.beginPath(); c.rect(x - 72, y - 140 * q.h, 144, 140 * q.h + 4); c.clip(); K.drawZones(); c.restore(); } // 문 뒤의 붉은 자리는 비쳐 보인다
  }
  return {
    call() { // 귀환 단추를 눌렀다. 늘 하던 귀환이면 false
      const W = K.W, P = K.P, q = W.xg; if (live(q)) { if (q.ph === 'open' && !q.walk) { q.walk = true; P.home = 0; K.snd('home'); } return true; }
      const k = kind(); if (!k) return false; if (k === 1 && !(q && q.cool > 0)) start(W, P); return true;
    },
    on: () => live(K.W.xg),
    hold() { const on = live(K.W.xg); K.W.due = on ? 0.6 : 0; return on; }, // 문이 닫히고 나서야 파수꾼이 나온다
    take(e, l) { // 문으로 몰려온 떼는 한 층에 정해진 수까지만 장비를 내놓는다
      if (!e.xw || !l.length) return l; const R = K.R, n = R.xd && R.xd[0] === R.f ? R.xd[1] : 0, out = l.slice(0, Math.max(0, EXIT.items - n)); R.xd = [R.f, n + out.length]; return out;
    },
    ui: () => { const k = code(); return !k ? null : { s: k === 'r' ? 'rise' : k[0] === 'o' ? 'open' : 'shut' }; },
    light: (i) => { const q = K.W.xg; return !q ? 1 : q.ph === 'rise' ? clamp(q.t / EXIT.rise * 3 - i, 0, 1) : q.cool > 0 ? 1 - q.cool / EXIT.again : 1; }, // 단추의 빛 셋이 찬 만큼, 잠긴 동안에는 풀리기까지 찬 만큼
    mood: () => { const q = K.W.xg; return live(q) && q.ph !== 'shut' ? ['boss', q.ph === 'rise' ? 1.02 : 1.1] : null; },
    pose: () => { const q = K.W.xg; return q && q.up > 0 && q.ph === 'rise' ? { rest: -Math.PI / 2, glow: 'rgba(150,205,255,.26)' } : null; }, // 손을 들어 부른다
    // 한 걸음. 집으로 갔으면 true
    step(dt) {
      const W = K.W, P = K.P; if (P.dead) return false; if (G.exitNow()) { this.call(); const o = W.xg; if (o) { o.t = EXIT.rise; o.s = 3; o.h = 1; } } const q = W.xg; if (q && q.ph === 'in') { G.onHome(); return true; }
      if (P.home > 0 && P.way < 0 && kind() === 2) P.home = 0; // 세는 사이에 보스가 깨어나면 단추와 함께 멈춘다
      if (q) this.run(q, dt); const k = code(); if (k !== (W.xk || '')) { W.xk = k; G.onNear(); } return false;
    },
    run(q, dt) {
      const W = K.W, P = K.P; if (q.up > 0) q.up -= dt; if (q.sT > 0) q.sT -= dt; if (q.cool > 0) q.cool -= dt; W.en.forEach((e) => { if (!(e.xr > 0)) return; e.xr -= dt; if (e.gone || e.stun > 0 || e.act) return; const d = gap(e, P); if (d > 165) { e.x += (P.x - e.x) / d * 150 * dt; e.y += (P.y - e.y) / d * 150 * dt; fit(e); } }); // 들이치는 기세
      if (q.ph === 'off') return; if (q.due.length) q.due = q.due.filter((w) => { if ((w.t -= dt) > 0) return true; wave(w); return false; });
      if (q.ph === 'slip') { const k = Math.min(1, 12 * dt); P.x += (q.g.x - P.x) * k; P.y += (q.g.y - P.y) * k; if ((q.e += dt) > 0.14) enter(q); return; }
      if (q.ph === 'shut') { q.e += dt; q.h = clamp(1 - (q.e - 0.5) / 1.1, 0, 1); if (q.e > 0.5 && q.h > 0 && W.parts.length < 150) burst(q.x + rnd(-60, 60), q.y + 4, '#8d8f9c', 1, 90); if (q.e > 1.6) q.ph = 'off'; return; }
      if (q.ph === 'rise') {
        q.t += dt; const n = W.kills - q.k0; q.k0 = W.kills; if (n > 0) { const v = Math.min(n * EXIT.kill, EXIT.cut - q.cut); q.cut += v; q.t += v; for (let i = 1; i <= Math.min(n, 3) && q.mo.length < 24 && v > 0; i++) { const o = W.dead[W.dead.length - i]; if (o) q.mo.push({ x: o.e.x, y: o.e.y - 8, t: 0 }); } } // 잡은 만큼 빨라진다. 그 빛이 문으로 날아간다
        q.h += ((0.5 + 0.5 * clamp(q.t / EXIT.rise, 0, 1)) - q.h) * Math.min(1, 2.6 * dt); if (q.h < 0.98 && W.parts.length < 150 && Math.random() < 0.3) burst(q.x + (Math.random() < 0.5 ? -54 : 54) + rnd(-12, 12), q.y + 6, '#8d8f9c', 1, 80);
        while (q.s < 3 && q.t >= EXIT.at[q.s]) stroke(q, q.s++); if (q.t >= EXIT.rise) opened(q); return;
      }
      q.o += dt; const l = left(q); if (W.parts.length < 160 && Math.random() < 0.35) W.parts.push({ x: q.x + rnd(-1, 1) * wide(q) / 2, y: q.y + rnd(-8, 8), vx: 0, vy: -rnd(70, 190), t: 0, T: rnd(0.5, 0.9), col: Math.random() < 0.5 ? '#ffe9b0' : '#dff1ff', z: rnd(2, 4) });
      if (q.pay && q.o >= EXIT.step * (q.p + 1) && l > 0.05) { q.p++; paid(q); } if (q.w < EXIT.pour.length && q.o >= EXIT.pour[q.w][0]) { const i = q.w++; call(q, 1, EXIT.pour[i][1], i === EXIT.lead ? 1 : 0); }
      if (l < 3 && l > 0) { jolt(2.2); if (W.parts.length < 170) burst(q.x + (Math.random() < 0.5 ? -1 : 1) * wide(q) / 2, q.y - rnd(0, 90), '#ffd88a', 1, 220); if ((q.bl -= dt) <= 0) { q.bl = 0.2 + l * 0.14; K.snd('anvil', { rate: 1.05 - l * 0.08 }); K.buzz(12); } }
      if (q.o > 0.6 && !(P.ult && P.ult.w === 'sword') && !(down(P) && K.inp.idle > 0.7) && Math.abs(P.x - q.x) < Math.max(18, EXIT.hit[0] * clamp(l / EXIT.open + 0.25, 0, 1)) && Math.abs(P.y - q.g.y) < EXIT.hit[1]) return touch(q); if (l <= 0) slam(q);
    },
    fx(dt) { const q = K.W.xg; if (!q) return; q.fl = Math.max(0, q.fl - dt * 2.6); q.pop = Math.max(0, q.pop - dt * 2.4); if (q.ph === 'in') q.wh = Math.min(1, q.wh + dt * 5); if (q.mo.length) q.mo = q.mo.filter((o) => (o.t += dt * 2.2) < 1); },
    // 발이 가는 쪽: 단추를 다시 눌렀거나 손을 떼고 있으면 열린 문으로 간다. 끌면 바로 내 마음대로다
    lead() {
      const q = K.W.xg, m = K.inp, h = m.keys; if (!q || K.P.dead) return null; if (q.ph === 'slip') return go(q.g, 2); if (q.ph !== 'open') return null; if (down(K.P)) { q.walk = false; return null; }
      if ((m.on && Math.hypot(m.x - m.sx, m.y - m.sy) > 7) || h.l || h.r || h.u || h.d) { q.walk = false; q.av = 0; return null; } if (!q.walk && m.idle <= 0.7) return null; if (q.walk) m.idle = Math.max(m.idle, 1.6); // 문으로 가는 길에 상인이나 모루가 말을 걸어 멈추지 않게
      if (!q.av) q.av = K.W.t; if (K.W.t - q.av < 0.8 && left(q) > 3) { const v = K.flee(); if (v) return v; } return go(q.g, 2);
    },
    auto(best) { // 손을 떼고 있으면 문 곁에서 싸우다가 열릴 때쯤 바싹 붙는다
      const q = K.W.xg, P = K.P; if (!q || q.ph !== 'rise') return null; const d = gap(q, P), r = EXIT.rise - q.t < 1.8 ? 50 : 165; if (d > r) return go(q, r * 0.6); const t = best(K.foes().filter((e) => e.aw && gap(e, q) < 210)); if (!t) return d > 70 ? go(q, 60) : [0, 0];
      const v = go(t, Math.min(K.reach() * 0.75, 162) + t.r); return Math.hypot(P.x + v[0] * 22 - q.x, P.y + v[1] * 22 - q.y) > r ? go(q, r * 0.6) : v;
    },
    floor() { // 바닥에 번지는 빛. 붉은 경고보다 먼저 깐다
      const q = K.W.xg; if (!q || q.h <= 0.01 || q.ph === 'off') return; const c = K.c, on = gold(q), r = on ? 240 : 60 + 70 * clamp(q.t / EXIT.rise, 0, 1), a = (on ? 0.5 : 0.34) * q.h; c.save(); c.translate(q.x, q.y); c.scale(1, 0.62); const f = c.createRadialGradient(0, 0, 8, 0, 0, r); f.addColorStop(0, `rgba(${on ? '214,236,255' : '120,180,255'},${a})`); f.addColorStop(0.45, `rgba(130,185,255,${a * 0.45})`); f.addColorStop(1, 'rgba(110,160,255,0)'); c.fillStyle = f; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill();
      c.strokeStyle = on ? 'rgba(255,233,176,.55)' : `rgba(150,205,255,${0.25 + 0.3 * q.h})`; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, 84, 0, TAU); c.stroke(); c.restore();
    },
    glow() { // 어둠 위로 비치는 것: 멀리서도 보이는 빛기둥, 켜진 글자, 잡은 것의 빛
      const q = K.W.xg, W = K.W; if (!q || q.ph === 'off') return; const c = K.c, on = gold(q), g = wide(q), b = 0.9 + Math.sin(W.t * 4) * 0.1, x = q.x + sway(q), foot = q.y - 8; c.globalCompositeOperation = 'lighter';
      if (q.ph === 'rise') { [64, 48, 34].forEach((v) => K.shine(x, foot, v, 430, '90,150,255', (0.09 + 0.1 * q.t / EXIT.rise) * b)); K.shine(x, foot, 16, 400, '190,222,255', 0.3 * b); } else if (q.ph !== 'shut') { [30, 16, 4].forEach((v) => K.shine(x, foot, g * 0.85 + v, 520, '120,180,255', 0.17 * b)); K.shine(x, foot, g * 0.5 + 6, 480, '255,233,176', 0.5 * b); c.fillStyle = `rgba(190,220,255,${0.13 * b})`; c.beginPath(); c.moveTo(x - g / 2, q.y); c.lineTo(x - g * 1.3 - 12, q.y + 170); c.lineTo(x + g * 1.3 + 12, q.y + 170); c.lineTo(x + g / 2, q.y); c.fill(); }
      if (q.h > 0.3) SPOT.forEach(([rx, ry], i) => { const v = lit(q, i), y = q.y + ry + (1 - q.h) * 136; if (v > 0 && y < q.y + 4) { el(x + rx, y, 10, 10, on ? `rgba(255,214,120,${0.24 * v})` : `rgba(110,175,255,${0.34 * v})`); el(x + rx, y, 4, 4, on ? `rgba(255,236,170,${0.4 * v})` : `rgba(190,225,255,${0.5 * v})`); } });
      q.mo.forEach((o) => { const u = o.t * o.t, mx = o.x + (q.x - o.x) * u, my = o.y + (q.y - 90 - o.y) * u - Math.sin(o.t * Math.PI) * 30; el(mx, my, 7, 7, 'rgba(110,175,255,.4)'); el(mx, my, 3, 3, 'rgba(225,242,255,.9)'); }); c.globalCompositeOperation = 'source-over';
    },
    top() { const q = K.W.xg; if (!q || !gold(q) || q.ph === 'off') return; const [cx, cy] = K.cam, sx = q.x - cx, sy = q.y - 142 - cy; if (sx < 34 || sx > K.VW - 34) return; const y = K.under(sx, sy) || K.under(sx, sy - 24) || K.under(sx, sy + 16) || (sx > K.VW - 120 && sy < K.topY + 140) ? q.y + 40 : q.y - 142; label(q.x, y, G.loot(), '#ffe28a', 27 * (1 + q.pop * 0.7)); }, // 지금 들어가면 받는 배율. 단추나 연속 처치 숫자와 겹칠 자리면 문 아래에, 문이 반쯤 나갔으면 화살표에 맡긴다
    pins(mark) { const q = K.W.xg; if (!q || q.ph === 'off' || q.ph === 'shut') return; mark(q, gold(q) ? '#ffe28a' : '#9fd4ff', gold(q) ? G.loot() : ''); if (q.sT > 0) q.sd.forEach((s) => mark(s, '#ff4a2a', '')); },
    hud() { // 화면 가장자리: 솟는 동안은 차가운 푸른빛, 열리면 금빛
      const q = K.W.xg, W = K.W; if (!q || q.ph === 'off') return; const c = K.c, w = K.VW, h = K.vh, on = gold(q), a = q.ph === 'shut' ? 0.3 * clamp(1 - q.e * 2, 0, 1) : on ? 0.3 + Math.sin(W.t * (left(q) < 3 ? 12 : 4)) * 0.07 : 0.36 * Math.min(1, q.t * 2);
      if (!K.P.dead && a > 0) { const f = c.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, h * 0.66); f.addColorStop(0, 'rgba(0,0,0,0)'); f.addColorStop(1, on ? `rgba(255,190,70,${a})` : `rgba(70,140,255,${a})`); c.fillStyle = f; c.fillRect(0, 0, w, h); }
      const v = calm ? 0 : Math.max(q.fl * 0.3, q.wh); if (v > 0) { c.fillStyle = `rgba(${q.wh ? '255,255,255' : on ? '255,240,200' : '200,225,255'},${v})`; c.fillRect(0, 0, w, h); }
    },
  };
};
