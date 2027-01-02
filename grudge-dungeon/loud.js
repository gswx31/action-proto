/* 한 번에 하나씩 알린다: 무엇을 언제, 어디에, 얼마나 크게 띄울지 여기서 정한다. 새로 생기는 것은 없고 순서와 자리만 바꾼다.
 * 숫자는 data.js 의 LOUD 와 FIRST. field.js 의 title, say, txt, shout, hitNum, 화살표와 game.js 의 toast 가 모두 이곳을 거친다.
 * 모르는 글은 작은 한 줄로 보낸다. LOUD.on 을 끄면 전부 35판처럼 움직인다.
 * K 는 field.js 가 넘겨 주는 것. W, P, st, R, c 는 쓸 때마다 읽는다
 */
'use strict';
const LOUDRUN = (K) => {
  const { TAU, VW, calm, clamp, label } = K, X = LOUD, ALL = X.kind;
  let lines = [], line = null, run = null, word = null, top = 0, topT = 9, let1 = false, cam = [0, 0], heavy = false, foe = false, told = null, busy = 0, pins = [], last = [], near = [], A = null, B = null;
  const me = () => { const { W } = K; return W.lo || (W.lo = { q: [], in: [], cur: null }); }; // 큰 이름의 차례는 층마다 새로 센다
  const live = (b) => !!b && b.t < b.T, lvl = (b) => ALL[b.kind][2];

  /* ---------- 무슨 글인가 ---------- */
  const BOSS = ZONES.map((z) => z.b[0]), UP = Object.values(UNI).map((q) => q.p), WR = WRATH.map((q) => q[1]), RUN = COMBO.map((q) => q[1]);
  function kindOf(q) {
    const s = q.s, u = q.sub; if (q.duo) return 'find'; if (q.at0) return q.it ? 'arms' : 'floor'; if (UP.includes(u)) return 'legend';
    if (/^(지옥 )?파수꾼/.test(u)) return 'guard'; if (/^개방/.test(u)) return 'open'; if (s === '복수') return 'back'; if (s === '최후의 발악') return 'last'; if (/^타락한 /.test(s) && u !== '처치') return 'mine';
    if (u === '처치' || /^완벽한 승리/.test(u)) return BOSS.includes(s) ? 'won' : 'fell';
    return s === '완벽한 승리' ? 'neat' : s === '구출' ? 'free' : s === '길들이기 성공' ? 'dog' : /^상자 /.test(s) ? 'box' : WR.includes(s) ? 'wrath' : 'etc';
  }
  const SMALL = [[/사냥개/, 'dog'], [/임프/, 'imp'], [/^의뢰/, 'job'], [/^전투력/, 'power'], [/^조합/, 'known'], [/전설/, 'codex'], [/^전리품/, 'loot'], [/^화면을|^빠르게/, 'tip'], [/막았/, 'shut']];

  /* ---------- 큰 이름: 한 번에 하나 ---------- */
  // 부른 쪽이 W.ban 을 바로 고쳐 쓰므로(덧붙인 말, 아이콘, 시간) 일단 그대로 두었다가 다음 박자에 자리를 정한다
  function title(q) {
    const { W } = K, o = me(), b = W.ban; if (b) { if (b.raw) o.in.push(b); else o.cur = b; } q.raw = true; q.at0 = W.t === 0; const s = W.say; if (s && s.hold && !s.w && !s.by) s.by = q; // 말이 이름보다 먼저 불렸어도 짝이 된다
  }
  function route(q) {
    const o = me(); q.raw = false; q.kind = kindOf(q); if (q.kind === 'floor') return floor(q); const L = ALL[q.kind];
    if (L[0] !== 'top') return put(q.kind, q.s + (q.sub ? '  ' + q.sub : ''), q.col);
    q.T = q.duo && q.T < L[3] ? q.T : L[3]; q.z = L[1]; q.w = 0; if (q.duo && !free(q)) return; o.q.push(q); // 조합은 찾기(findStep)가 제 차례를 다시 잡는다
  }
  // 보통 층은 왼쪽 위의 이름이 튀어 오를 뿐이다. 큰 이름은 새 지역, 보스, 특별한 방에만
  function floor(q) {
    const { W, R } = K, f = W.f, rec = /^최고 기록/.test(q.sub), done = R.done === f && !W.rest, job = W.task && W.task !== 'sweep' && !done ? TASK[W.task].n : ''; K.pop();
    const k = done ? '' : W.boss ? 'lair' : R.kind ? 'room' : f > 1 && f % 10 === 1 ? 'open' : '';
    if (!k) { const s = [rec && '최고 기록', job].filter(Boolean).join('  '); if (s) put('task', s, rec ? '#ffce5a' : '#e9e4dc'); return; }
    if (k === 'room' && !W.hell) { const l = KINDS[R.kind]; q.s = l[0]; q.sub = l.slice(1).join('  '); } if (k === 'open') { q.s = ZONES[W.zi].n; q.sub = [W.pl.n, job].filter(Boolean).join('  '); } if (rec && !/^최고 기록/.test(q.sub)) q.sub = '최고 기록  ' + q.sub;
    q.kind = k === 'open' ? 'land' : k; const L = ALL[q.kind]; q.T = L[3]; q.z = L[1]; q.w = 0; me().q.push(q);
  }
  const hot = () => { const { W, P } = K; return W.zones.some((z) => z.t >= 0 && K.covers(z, P.x, P.y, P.r)); }; // 붉은 자리에 서 있다
  // 큰 이름이 설 자리. 빈 높이의 27%보다 아래로 내려오지 않는다. 의뢰 목록에 걸리면 그 오른쪽에 선다. 조합은 재료가 위에 그려져 조금 더 내려선다
  function spot(q) {
    const { topY, botY, jobY, jobR, vh, W } = K, duo = !!(q && q.duo), up = duo ? 42 : 0, lim = duo ? Math.min(vh / 3, topY + (botY - topY) * 0.33) : topY + (botY - topY) * 0.27, base = topY + (W.boss && !duo ? 98 : W.boss || W.pen ? 84 : 72) + up, z = (q && q.z) || 30, y = Math.max(base, jobY ? jobY + 6 + z + up : 0);
    const far = K.n >= 5, l = Math.min(jobR, 170) + 8, r = far ? VW - 84 : VW - 6; // 연속 처치의 수도 비켜 선다
    return y <= lim ? { x: VW / 2, y, w: far && y - z < 236 ? 2 * (r - VW / 2) : 350, z } : { x: (l + r) / 2, y: Math.max(Math.min(lim, base + 24), topY + 66), w: r - l, z };
  }
  const over = (q) => { const { P, W } = K, p = spot(q), y = P.y - cam[1]; return !!W && y + 18 > p.y - p.z - (q && q.duo ? 42 : 0) && y - 52 < p.y + (q && q.it ? 92 : 30); }; // 사람을 덮는가
  const clear = () => { const { W, P } = K; return !W.cine && !W.cut && !W.boxJ && !P.dead; };
  const free = (q) => { const { W } = K, b = W.ban; return clear() && !hot() && !over(q) && !(W.shout && lvl(q) < 6) && (!live(b) || (lvl(q) > lvl(b) && b.t > 0.6)); };
  function banStep(dt) {
    const { W, P } = K, o = me();
    if (W.ban && W.ban.raw) { const l = o.in.concat(W.ban); o.in = []; W.ban = live(o.cur) ? o.cur : null; o.cur = null; l.forEach(route); } else { o.in = []; o.cur = null; } // 장면이 바뀌며 지워진 이름이 나중에 되살아나지 않는다
    if (P.dead) { o.q = []; W.ban = null; return; } if (!o.q.length) return;
    o.q.sort((a, b) => lvl(b) - lvl(a)); const q = o.q[0]; if (free(q)) { o.q.shift(); W.ban = q; q.t = Math.min(q.t, 0); if (lvl(q) > 5) W.shout = null; }
    o.q = o.q.filter((v) => { if (v.duo) return false; v.w += dt; if (v.w < ALL[v.kind][4]) return true; put('late', v.s + (v.sub && v.sub.length < 15 ? '  ' + v.sub : ''), v.col); return false; }); // 조합은 findStep 이 다시 부르므로 남겨 두면 두 번 뜬다. 너무 기다린 것은 작은 한 줄이 된다
  }

  function find(q, dt) { // 처음 찾은 조합은 붉은 자리에서 벗어날 때까지 기다린다. 끝내 틈이 없으면 작은 한 줄로 적는다
    if (free({ kind: 'find', duo: 1, z: ALL.find[1] })) return true; if ((q.w = (q.w || 0) + dt) > ALL.find[4]) { q.on = 3; q.b = {}; put('known', `조합  ${DUO[q.k][0]}  ${q.n}/${Object.keys(DUO).length}`); K.snd('duo'); } return false;
  }

  /* ---------- 작은 한 줄 ---------- */
  function put(k, s, col) {
    const L = ALL[k] || ALL.etc, q = { k, s, col: L[5] || col || '#e9e4dc', t: 0, T: L[3], w: 0, W: L[4] }; if (L[0] === 'no') return;
    if (line && line.s === s) { line.t = Math.min(line.t, 0.12); return; } if (k === 'fell' && (lines.some((v) => v.k === 'done') || (line && line.k === 'done'))) return; // 토벌 완료가 이미 그 말을 한다
    const i = lines.findIndex((v) => v.s === s || (v.k === k && k === 'power')); if (i >= 0) { lines[i].s = s; return; }
    if (k === 'shut') lines.unshift(q); else lines.push(q); if (lines.length > 3) lines.splice(k === 'shut' ? 3 : lines.findIndex((v) => v.k !== 'tip'), 1); // 누른 단추의 답이 먼저다. 한 번뿐인 안내는 밀려나지 않는다
  }
  function lineStep(dt) {
    const { W, P } = K; if (W.cine || W.cut) return; if (line && (line.t += dt) > line.T) line = null; lines = lines.filter((q) => (q.w += dt) < q.W); // 장면이 지나가는 동안에는 가려지므로 멈춰 둔다
    if (!line && lines.length && !P.dead && !live(W.ban)) line = lines.shift();
  }
  const lineY = () => { const { W, topY } = K; return topY + (W.boss ? 86 : W.twin && W.pen ? 72 : 56); }, lineAt = () => (line && !live(K.W.ban) ? lineY() : -99); // 보스는 막대 밑에 잔이나 불이 한 줄 더 있다
  function toast(m) {
    if (/^가방/.test(m)) { K.full(m); return true; } const k = (SMALL.find(([r]) => r.test(m)) || [0, 'etc'])[1]; put(k, m); return true;
  }

  /* ---------- 말 ---------- */
  // 제 이름과 함께 뜨거나, 조용할 때만 뜬다. 붉은 자리 위에는 겹치지 않는다
  const sayTop = () => { const { jobY } = K; return Math.max(spot(null).y + 50, jobY ? jobY + 26 : 0); }, sayAt = () => (K.W.say && K.W.say.y) || sayTop();
  const bare = (y) => { const { W, P, botY } = K, py = P.y - cam[1], wy = cam[1] + y - 5; return y < botY - 14 && !(py + 20 > y - 20 && py - 50 < y + 6) && !W.zones.some((z) => z.t >= 0 && [0.2, 0.35, 0.5, 0.65, 0.8].some((u) => K.covers(z, cam[0] + VW * u, wy, 12))); }; // 그 높이가 비어 있는가: 사람도 붉은 자리도 없다
  function say(q) { const { W } = K; q.hold = true; q.w = 0; q.by = W.ban && W.ban.raw ? W.ban : null; }
  function sayStep(dt) {
    const { W, P } = K, s = W.say; if (!s) return; if (P.dead) { W.say = null; return; }
    const mate = s.by && (W.ban === s.by || me().q.includes(s.by));
    if (!s.hold) { if (!bare(s.y) || (live(W.ban) && !mate)) s.T = Math.min(s.T, s.t + 0.25); return; }
    s.w += dt; s.t = -dt; const y = [sayTop(), P.y - cam[1] + 64].find(bare); if (clear() && y && (mate ? W.ban === s.by && s.by.t > 0.12 : !live(W.ban) && !W.shout)) { s.hold = false; s.y = y; } else if (s.w > X.say) W.say = null; // 때를 놓친 말은 하지 않는다
  }

  /* ---------- 숫자와 그 자리의 글 ---------- */
  const won = (v) => (v >= 1e8 ? (v / 1e8).toFixed(1) + '억' : v >= 1e4 ? (v / 1e4).toFixed(1) + '만' : K.num(v));
  const size = (z) => (z >= 20 ? z : z * X.num.small);
  function num(v, z) { // 이 피해를 적을 것인가. 조금 전의 가장 큰 것에 견주어 보잘것없으면 적지 않는다
    const { W } = K, N = X.num; if (v >= top) { top = v; topT = 0; } else if (v < top * N.least) return false;
    let n = 0, old = -1; W.nums.forEach((q, i) => { if (q.d !== 1) return; n++; if (old < 0 || (W.nums[old].z >= 20 && q.z < 20)) old = i; }); if (n >= N.max) { if (z < 20 && W.nums[old].z >= 20) return false; W.nums.splice(old, 1)[0].t = 9; } // 지운 숫자는 끝난 것으로 적어 둔다. 그러지 않으면 그 적의 다음 피해가 안 보이는 숫자에 계속 더해진다
    return let1 = true;
  }
  function txt(x, y, s, z) { // 띄울 크기(z)와 피해 숫자인지(d). null 이면 띄우지 않는다
    const { W } = K, ok = let1; let1 = false; if (ok) return { z, d: 1 }; s = String(s);
    if (/^[\d,.]+[만억]?$/.test(s)) { if (z >= 25) return { z, d: 2 }; z = size(z); const v = +s.replace(/,/g, ''); if (!num(v, z)) return null; let1 = false; return { z, d: 1 }; }
    if (/^[+-]|^\d+\/\d+$/.test(s)) return { z, d: 0 }; const n = W.nums.find((q) => q.s === s && q.t < 0.4 && Math.hypot(q.x - x, q.y - y) < 70); if (n) { n.t = Math.min(n.t, 0.1); return null; }
    return { z: Math.min(z, X.word), d: 0 };
  }
  const sum = () => { const { W } = K; W.nums = W.nums.filter((q) => { if (q.d !== 1 || q.t > 0.12) return true; q.t = 9; return false; }); }; // 떼로 맞으면 합친 숫자 하나만 남긴다
  function shout(s) { if (RUN.includes(s)) { word = { t: 0 }; return true; } return /^연쇄/.test(s) && live(K.W.ban); } // 연속 처치의 말은 오른쪽 끝의 수에 붙는다
  const pop = () => (word && !calm ? Math.max(0, 1 - word.t / 0.7) : 0);
  function level(lv, up) { // 몸 둘레가 잠깐 밝아질 뿐이다. 열 레벨마다는 글자도 뜬다
    if (lv % 10 < up) return false; const { W } = K; W.bolts.push({ k: 'own', t: 0, T: calm ? 0.5 : 0.8, col: '#ffe9a8', draw: (p) => { const { c, P } = K, a = (1 - p) * 0.85; for (let i = 0; i < 2; i++) { c.globalAlpha = a * (i ? 1 : 0.35); c.strokeStyle = '#ffe9a8'; c.lineWidth = i ? 2 : 7; c.beginPath(); c.ellipse(P.x, P.y + 8 - p * 46, 22 - p * 5, 9 - p * 2, 0, 0, TAU); c.stroke(); } } }); return true;
  }

  /* ---------- 빛과 고리 ---------- */
  function rings() { // 내 둘레의 고리는 새것 여섯까지만
    const { W, P } = K; let n = 0; for (let i = W.bolts.length - 1; i >= 0; i--) { const b = W.bolts[i]; if (b.k !== 'ring' || b.draw) continue; if (b.own == null) b.own = Math.hypot(b.x - P.x, b.y - P.y) < 46; b.hid = b.own && b.t >= 0 && ++n > X.ring[0]; }
  }
  const dim = (b) => (b.own === true && b.t > X.ring[1] ? 0.5 : 1);
  // 적의 붉은 자리는 내 빛 위에 둘레를 한 번 더 긋는다. 빛이 닿지 않는 곳의 것은 어둠에 묻힌 채로 둔다
  function red() {
    const { W, P, c } = K, l = W.zones.filter((z) => z.t >= 0 && z.k !== 'd'); if (!l.length || P.dead) return; c.save();
    if (W.pen) { c.beginPath(); c.arc(W.pen.x, W.pen.y, W.pen.r, 0, TAU); c.clip(); } else if (!W.boss) { c.beginPath(); c.arc(P.x, P.y, W.dark ? ODD.see * 0.9 : W.zi === 3 && !W.hell ? 250 : 320, 0, TAU); c.clip(); }
    c.lineJoin = 'round'; l.forEach((z) => {
      const p = clamp(z.t / z.T, 0, 1); if (z.k === 'f') { c.save(); c.globalAlpha = 0.55; z.draw(p, z); c.restore(); return; }
      if (z.k === 'l' && !z.len) return; c.save(); if (z.k === 'p' || z.k === 'w') K.trace(z, 1); else if (z.k === 'q') { c.beginPath(); c.rect(z.x - z.s, z.y - z.s, z.s * 2, z.s * 2); } else if (z.k === 'c') { c.beginPath(); c.arc(z.x, z.y, z.r, 0, TAU); } else if (z.k === 'r') { c.beginPath(); c.arc(z.x, z.y, z.r2, 0, TAU); if (z.r1) { c.moveTo(z.x + z.r1, z.y); c.arc(z.x, z.y, z.r1, 0, TAU); } } else { c.translate(z.x, z.y); c.rotate(z.a); c.beginPath(); c.rect(0, -z.wd, z.len, z.wd * 2); }
      c.globalAlpha = 1; c.strokeStyle = 'rgba(40,0,0,.45)'; c.lineWidth = 4.5; c.stroke(); c.strokeStyle = z.ice ? '#8ad4ff' : p > 0.7 ? '#ff7a52' : '#ff5238'; c.lineWidth = 2; c.stroke(); c.restore();
    }); c.restore(); c.globalAlpha = 1;
  }
  // 늘 켜져 있는 조합의 그림은 센 적과 싸우는 동안 옅어진다. 그리는 쪽이 투명도를 제 마음대로 바꾸므로 그 값을 통째로 낮춘다
  const GA = window.CanvasRenderingContext2D && Object.getOwnPropertyDescriptor(window.CanvasRenderingContext2D.prototype, 'globalAlpha');
  function faint(f) {
    const { c } = K; if (!heavy || !GA || !GA.set) return f(); const k = X.faint; Object.defineProperty(c, 'globalAlpha', { configurable: true, get: () => GA.get.call(c) / k, set: (v) => GA.set.call(c, v * k) });
    try { c.globalAlpha = 1; f(); } finally { delete c.globalAlpha; c.globalAlpha = 1; }
  }
  // 사람 둘레의 얇은 밝은 테. 같은 몸을 작은 그림판에 그려 빛깔만 남기고 여덟 쪽으로 번지게 한다
  function rim(o) {
    const { P, c } = K, k = (o.s || 1) > 1.2 ? 1.6 : 2, n = 240, h = n / k; if (!A) { A = document.createElement('canvas'); B = document.createElement('canvas'); A.width = A.height = B.width = B.height = n; }
    const a = A.getContext('2d'), b = B.getContext('2d'), r = 1.3 * k; a.setTransform(1, 0, 0, 1, 0, 0); a.clearRect(0, 0, n, n); a.setTransform(k, 0, 0, k, n / 2, n * 0.6); K.fig(a, 0, 0, Object.assign({}, o, { air: true, glow: '' })); // 그림자와 빛무리까지 번지면 발밑과 무기에 허연 덩어리가 생긴다
    b.globalCompositeOperation = 'source-over'; b.clearRect(0, 0, n, n); for (let i = 0; i < 8; i++) b.drawImage(A, Math.cos(i * TAU / 8) * r, Math.sin(i * TAU / 8) * r); b.globalCompositeOperation = 'source-in'; b.fillStyle = X.rim; b.fillRect(0, 0, n, n);
    const g = c.globalAlpha; c.globalAlpha = g * 0.8; c.drawImage(B, P.x - h / 2, P.y - h * 0.6, h, h); c.globalAlpha = g; return o;
  }

  /* ---------- 화살표와 이름표 ---------- */
  const pin = (o, col, s) => { pins.push([o, col, s, /타락한 나|약탈대|사냥개|탈출|문$/.test(s) ? 1 : 2]); }, goal = (o, col, s) => { pins.push([o, col, s, s === '약탈대' ? 1 : 0]); };
  const low = () => Math.max(0, lineAt() - K.topY - 30); // 작은 한 줄이 떠 있는 동안 위쪽 화살표는 그 밑으로 내려선다
  function flush(draw, cx, cy) { // 셋까지만: 층의 할 일, 지금 급한 것, 가장 가까운 것
    const { P, topY, botY } = K, d = (o) => Math.hypot(o.x - P.x, o.y - P.y) - (last.includes(o) ? 60 : 0); // 가리키던 것을 조금 더 붙들어 깜박이지 않는다
    const ban = live(K.W.ban); const l = pins.filter(([o]) => { const x = o.x - cx, y = o.y - cy; return !(x > 10 && x < VW - 10 && y > topY && y < botY) && !(ban && y < topY + 60); }).sort((a, b) => a[3] - b[3] || d(a[0]) - d(b[0])).slice(0, X.pins); pins = []; last = l.map((q) => q[0]); l.forEach(([o, col, s]) => draw(o, col, s));
  }
  const good = (q) => { const { st } = K; if (q.gs !== st) { q.gs = st; q.gd = q.it.r >= 3 || K.worth(q.it); } return q.gd; }; // 갈아입을 때만 다시 센다
  let feet = []; // 발밑에 여럿이 쏟아졌을 때 이름을 보일 것. 좋은 것이 먼저다
  function tags() {
    const { W, P } = K, d = (q) => Math.hypot(q.x - P.x, q.y - P.y), l = W.drops.filter((q) => q.t > 0.35 && d(q) < X.tag[2]); near = l.filter((q) => !good(q) && d(q) < X.tag[0]).sort((a, b) => d(a) - d(b)).slice(0, X.tag[1]);
    feet = l.filter((q) => good(q)).concat(near).sort((a, b) => good(b) - good(a) || b.it.r - a.it.r || d(a) - d(b)).slice(0, X.tag[3]); feet.far = l;
  }
  const tag = (q) => (feet.far.includes(q) ? feet.includes(q) : good(q)); // 평범한 것은 가까이 간 것만 이름을 보인다

  /* ---------- 한 번에 한 가지 일 ---------- */
  // 덮쳐 오는 것(약탈대, 사냥개, 떼, 일대일)은 서로 이만큼은 떨어져 시작한다
  const quiet = () => { const { W } = K; return W.ev == null || W.t - W.ev >= X.gap; };
  function turn(k) { const { W } = K; if (!quiet() || (k === 'hound' && W.pen)) return false; W.ev = W.t; return true; }
  const began = () => { K.W.ev = K.W.t; };
  // 첫 탐험의 얕은 층에는 특별한 것을 하나만 둔다(FIRST). 그 차례에 없는 것은 놓지 않는다
  const first = () => { const { W } = K; return !K.force() && K.save().best < FIRST.below && FIRST.floor[W.f]; };
  function enter(small) {
    const { W, R } = K; if (run !== R) { run = R; lines = []; line = null; } else { const gone = (q) => ['task', 'done', 'neat', 'fell', 'free', 'imp', 'late', 'shut'].includes(q.k); lines = lines.filter((q) => !gone(q)); if (line && gone(line)) line = null; } word = null; // 떠나온 층의 일은 새 층에서 말하지 않는다
    W.one = ''; const l = !small && first(); if (!l) return; if (K.due(W.f)) W.one = 'anvil'; else if (R.chase && l.includes('hound')) W.one = 'hound';
  }
  function may(k) {
    const { W, R } = K, l = first(); if (!l) return true; if (R.kind) { if ({ vault: 'chest', tomb: 'ghost', gild: 'imp' }[R.kind] === k) return true; if (!W.one) W.one = 'room'; } // 특별한 방은 그 방이 곧 특별한 것이다
    if (W.one) return W.one === k && k === 'anvil'; if (!l.includes(k)) return false; W.one = k; return true;
  }
  const power = () => { const { R } = K; return !first() || !!R.kind || K.want().length > 0 || FIRST.floor[K.W.f].includes('power'); }; // 정예가 힘을 지니는가

  /* ---------- 돌리기 ---------- */
  const chased = () => { const { W, P } = K; return (W.run && !W.run.out) || W.en.some((e) => e.aw && !e.gone && !e.box && e.k !== 'seal' && e.hp > 0 && Math.hypot(e.x - P.x, e.y - P.y) < 270); }; // field.js 의 chased 와 같다
  function step(dt) {
    const { W, P, R } = K; if ((topT += dt) > 1) top = 0; if (word && (word.t += dt) > 1.2) word = null;
    heavy = W.en.some((e) => e.aw && !e.gone && e.hp > 0 && (e.k === 'boss' || e.lord || e.k === 'mine' || e.k === 'ghost'));
    const on = !P.dead && R.done !== W.f && chased(); busy = on ? 2.5 : Math.max(0, busy - dt); if (R.done === W.f) busy = 0; // 잠깐 멀어졌다고 단추가 들썩이지 않는다
    const was = foe; foe = W.en.some((e) => e.hp > 0 && (e.k === 'boss' || e.lord || e.k === 'mine' || e.k === 'ghost')); if (was && !foe && W.say && W.say === told) { if (W.say.hold) W.say = null; else W.say.T = Math.min(W.say.T, W.say.t + 0.25); } told = W.say; // 쓰러진 자의 말은 남지 않는다
    banStep(dt); lineStep(dt); sayStep(dt);
  }
  const see = (x, y) => { cam = [x, y]; };
  function draw(findDraw) {
    const { W, c, topY } = K, b = W.ban; if (W.cine) return;
    if (line && !live(b)) { const q = line, y = lineY(), a = clamp(Math.min(q.t * 9, (q.T - q.t) * 5), 0, 1); c.font = '700 14.5px system-ui,"Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",sans-serif'; const w = c.measureText(q.s).width / 2, l = K.jobY && y > topY + 34 ? Math.min(K.jobR, 170) + 8 : 6, k = Math.min(1, (VW - 6 - l) / (w * 2 || 1)); c.globalAlpha = a; label(Math.max(VW / 2, l + w * k), y - (calm ? 0 : (1 - Math.min(1, q.t * 9)) * 5), q.s, q.col, 14.5 * k); c.globalAlpha = 1; }
    if (!b || b.raw) return; const p = spot(b), z = Math.min(p.z, p.w / b.s.length) * (1 + (calm ? 0 : Math.max(0, 0.16 - Math.max(0, b.t)) * 2)), a = clamp(Math.min((b.duo ? b.t + 0.36 : b.t) * 8, (b.T - b.t) * 3.2), 0, 1) * (over(b) ? 0.3 : 1); // 걸어 올라가 겹치게 되면 비쳐 보인다
    c.save(); c.globalAlpha = a; const g = c.createLinearGradient(p.x - 190, 0, p.x + 190, 0); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, 'rgba(0,0,0,.5)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(p.x - 190, p.y - p.z - 2, 380, p.z + (b.sub ? 32 : 12)); c.translate(p.x - VW / 2, 0); if (b.duo) findDraw(b, p.y);
    if (b.it) { K.el(VW / 2, p.y + 66, 36, 32, b.col + '33'); K.drawIcon(c, b.it, VW / 2, p.y + 66, 46, b.it.r ? K.RC[b.it.r] : '#d8cdbd'); }
    c.globalAlpha = a; c.textAlign = 'center'; c.lineJoin = 'round'; c.font = `800 ${z}px "Nanum Myeongjo","Noto Serif KR","Noto Serif CJK KR",AppleMyungjo,Batang,serif`; c.lineWidth = 5; c.strokeStyle = 'rgba(0,0,0,.85)'; c.strokeText(b.s, VW / 2, p.y); c.fillStyle = b.col; c.fillText(b.s, VW / 2, p.y); if (b.sub) label(VW / 2, p.y + 22, b.sub, '#e9e4dc', Math.min(13.5, p.w * 1.15 / b.sub.length)); c.restore(); c.globalAlpha = 1;
  }
  return { title, say, txt, shout, toast, num, size, sum, won, pop, level, put, step, see, draw, rings, dim, red, faint, rim, pin, goal, low, flush, tags, tag, turn, began, quiet, enter, may, power, sayAt, lineAt, y: () => spot(K.W && K.W.ban).y, find, busy: () => busy > 0 };
};
