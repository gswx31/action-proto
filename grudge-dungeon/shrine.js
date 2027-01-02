/* 성소: 닿으면 12초 동안 사람이 괴물이 된다. 자던 무리가 깨어나 달려오고 화면 밖에서 떼가 세 번 몰려온다.
 * 머리 위의 수는 그동안 잡은 수, 몸을 두른 고리는 남은 시간이다. 많이 잡을수록 끝날 때 좋은 것이 떨어진다.
 * 숫자는 전부 SHRINES 에, 벌어지는 일은 SHRINERUN 에 있다. K 는 field.js 가 넘겨 주는 것. W, P, st, R, c 는 쓸 때마다 읽는다
 */
'use strict';
// on 을 false 로 두면 34판의 성소(20초 동안 수치만 오른다)로 돌아간다
// odds 보통 층에 놓일 확률(%), time 힘이 이어지는 시간(초), hold 서 있어야 하는 시간(초), near 닿는 거리, wake 이 안의 무리가 깨어난다, call 깨우는 물결이 번지는 빠르기(초당), soft 그동안 받는 피해, fast 스킬과 필살기가 차는 빠르기, see 화살표로 가리키는 거리
const SHRINES = {
  on: true, odds: 60, time: 12, hold: 0.25, near: 30, wake: 520, call: 220, soft: 0.5, fast: 2, see: 900, hound: 200,
  // 몰려오는 떼. at 나오는 때(초), num 1층과 깊은 층의 수, up 한 층에 느는 수, hp 체력의 몫, cap 깨어 있는 적이 이보다 많으면 기다렸다가 나온다, far 이보다 가까이서는 안 나온다, rush 달려드는 기세(초당), rushT 그 시간(초)
  horde: { at: [0.4, 3.5, 7], num: [30, 45], up: 0.6, hp: 0.6, cap: 60, far: 260, rush: 140, rushT: 3.5 },
  // 끝날 때의 충격파. share 졸개 최대 체력의 이만큼은 꼭 깎는다
  end: { r: 190, dmg: 3, share: 0.5, kb: 700 },
  // 잡은 수마다 [이만큼부터, 장비의 가장 낮은 등급, 더 붙는 전리품 배율]. 그 아래는 골드뿐
  pay: [[20, 2, 0], [40, 3, 0], [60, 3, 0.1]],
  // 손을 떼고 있을 때: 성소 둘레에 적이 n 마리는 있고 체력이 hp 보다 많아야 간다
  auto: { n: 12, hp: 0.5, far: 720 },
  // dmg 공격력의 몇 배, share 졸개 최대 체력의 이만큼은 꼭 깎는다
  kinds: {
    fury: { c: '#ff5a3a', rgb: '255,74,44', mul: 2.2, size: 1.35, reach: 1.2 }, // 분노: 몸이 커지고 모든 공격이 세 번째 공격이 된다
    wind: { c: '#8fe0c0', rgb: '120,232,190', foe: 0.4, run: 1.25, hit: 1.5 }, // 질풍: 적만 느려진다
    guard: { c: '#74b8ff', rgb: '96,170,255', r: 76, every: 0.2, again: 0.45, dmg: 1.8, share: 0.55, kb: 950 }, // 수호: 맞지 않고, 닿는 것은 날아간다
    storm: { c: '#ffd84a', rgb: '255,212,70', n: 6, every: 0.45, r: 300, dmg: 2, share: 0.6, jump: 130, part: 0.6 }, // 폭풍: 가까운 여섯에게 벼락, 한 번 더 튄다
    soul: { c: '#ff8ae2', rgb: '255,120,220', cap: 26, v: 560, r: 360, dmg: 2, share: 0.85 }, // 영혼: 잡을 때마다 영혼이 다음 적에게 날아간다
  },
};
const SHRINERUN = (K) => {
  const { TAU, VW, calm, rnd, pick, chance, clamp, num, at, turnTo, foe, fit, wake, strike, go, burst, txt, label, el, box, fig, snd, buzz, freeze } = K, X = SHRINES, H = X.horde;
  let q = null; // 이번 힘. { w 그 층, k 종류, t 남은 시간, age 지난 시간, n 잡은 수, done 끝난 뒤로 지난 시간 }. 층이 바뀌면 w 가 달라서 저절로 끝난다
  const cur = () => (q && q.w === K.W ? q : null), on = () => !!cur() && !q.done && !K.P.dead, is = (k) => on() && q.k === k, gap = (o, p) => Math.hypot(o.x - p.x, o.y - p.y);
  const mine = (k, no) => (on() && X.kinds[q.k][k]) || no; // 지금 힘의 숫자. 없으면 no
  const ok = (e) => !e.gone && e.hp > 0 && e.k !== 'seal' && !e.box, small = (e) => e.k === 'mob' || (e.k === 'elite' && !e.lord), quake = (v) => { if (!calm) K.quake(v); };
  const ready = () => { const { W, P } = K; return !W.boss && !W.hell && !W.pen && W.lord !== 1 && !P.dead && !W.en.some((e) => e.hunt && !e.gone && gap(e, P) < X.hound) && K.quiet(); }; // 일대일 중이거나 사냥개가 붙어 있으면 잠잠하다
  const ring = (x, y, r, col, T, t) => { if (K.W.bolts.length < 120) K.W.bolts.push({ k: 'ring', x, y, r, t: -(t || 0), T: T || 0.4, col }); };
  // 힘으로 치는 한 대. 깊은 층에서도 졸개는 쓸려 나가게 체력의 몫으로 바닥을 둔다
  const force = (e, k) => Math.max(K.st.atk * k.dmg, e.k === 'mob' ? e.max * k.share : 0);

  /* ---------- 놓기와 켜기 ---------- */
  function place(kind) {
    const { W, P, R } = K, want = K.want(), first = want && !(R.n && R.n.down); if (!first && (W.task === 'run' || R.shf === W.f || (kind !== 'arena' && !chance(X.odds)))) return; // shf: 이미 쓴 층. 껐다 켜도 또 나오지 않는다
    const o = { k: 'shrine', s: want || pick(Object.keys(X.kinds)), x: W.w / 2, y: W.h * 0.46 };
    if (first) { // 시험용: 시작하는 자리 앞에 놓고 무리 하나를 곁에 재운다
      o.y = W.h - 340; const p = (W.en.find((e) => e.k === 'mob' && e.pack && !W.en.some((v) => v.pack === e.pack && v.k === 'elite')) || {}).pack, l = W.en.filter((e) => p && e.pack === p), mx = l.reduce((s, e) => s + e.x, 0) / (l.length || 1), my = l.reduce((s, e) => s + e.y, 0) / (l.length || 1); l.forEach((e) => { e.x += o.x + 150 - mx; e.y += o.y - 215 - my; });
    } else if (kind !== 'arena') for (let i = 0; i < 24; i++) { o.x = rnd(120, W.w - 120); o.y = rnd(200, W.h - 330); if (gap(o, P) > 300 && !W.objs.some((v) => gap(v, o) < 130)) break; }
    else W.objs.forEach((v) => { if (gap(v, o) < 110) { v.x += v.x < o.x ? -130 : 130; } }); // 한가운데에 먼저 놓인 것은 옆으로 비킨다. 크기(r)가 아직 없어서 fit 은 build 가 나중에 부른다
    W.objs.push(o);
  }
  // 가까이 서 있으면 차오른다. 구르며 지나가거나 저절로 사냥하다 스치는 것은 세지 않는다
  function touch(o, dt) {
    const { P } = K; if (o.used) return; const inn = gap(o, P) < X.near && !P.roll && !P.dead && !on() && (K.idle < 1.5 || o.go) && ready();
    o.h = inn ? (o.h || 0) + dt : Math.max(0, (o.h || 0) - dt * 3); if (o.h >= X.hold) start(o);
  }
  function start(o) {
    const { W, P, R } = K, k = X.kinds[o.s]; o.used = true; o.h = 0; R.shf = W.f; K.rise(); const all = Math.min(H.num[1], Math.round(H.num[0] + (W.f - 1) * H.up));
    q = { w: W, k: o.s, t: X.time, age: 0, n: 0, pop: 0, best: Math.max(X.pay[0][0] - 1, K.save().shr || 0), gold: false, done: 0, fin: false, i: 0, all, owe: [], side: [], c: 0, so: [], gh: [], gT: 0, look: 0, to: null };
    for (let i = 0; i < 3; i++) ring(o.x, o.y - 10, 110 + i * 110, i === 1 ? '#fff' : k.c, 0.7, i * 0.07); burst(o.x, o.y - 30, k.c, 36, 380); burst(P.x, P.y - 8, '#fff', 10, 260);
    q.nap = [...new Set(W.en.filter((e) => !e.aw && e.pack && small(e) && gap(e, o) < X.wake).map((e) => e.pack))].map((p) => ({ p, t: Math.min(...W.en.filter((e) => e.pack === p).map((e) => gap(e, o))) / X.call })); // 가까운 무리부터 차례로 깨어난다
    W.en.forEach((e) => { if (small(e) && e.aw && !e.hunt && gap(e, o) < X.wake + 160) e.rsh = H.rushT; });
    freeze(0.18); quake(9); snd('horn'); snd('bless'); buzz([60, 40, 120]);
  }

  function rouse(r) { const { W } = K; r.nap = r.nap.filter((v) => { if (r.age < v.t) return true; const l = W.en.filter((e) => e.pack === v.p && !e.gone), e = l.find((u) => !u.aw); if (e) { wake(e); l.forEach((u) => { u.rsh = H.rushT; }); } return false; }); }

  /* ---------- 몰려오는 떼 ---------- */
  // 화면 밖이면서 벽 안인 자리. 서로 다른 쪽에서 n 곳
  function sides(n) {
    const { W, P, vh } = K, x0 = W.w > VW ? clamp(P.x - VW / 2, -30, W.w - VW + 30) : (W.w - VW) / 2, y0 = clamp(P.y - vh * 0.47, -90, W.h - vh + 190), far = [], near = [];
    for (let i = 0; i < 24; i++) for (let r = H.far + 45; r < 480; r += 45) { const a = i * TAU / 24, x = P.x + Math.cos(a) * r, y = P.y + Math.sin(a) * r; if (x < 60 || y < 90 || x > W.w - 60 || y > W.h - 60) continue; if (x < x0 - 24 || x > x0 + VW + 24 || y < y0 - 24 || y > y0 + Math.min(vh, K.botY + 60)) { far.push({ x, y, a }); break; } near.push({ x, y, a, r }); }
    const out = [], take = (l) => { while (out.length < n && l.length) { const o = out.length ? l.reduce((m, v) => (apart(v) > apart(m) ? v : m)) : pick(l); if (out.length && apart(o) < 0.8) break; out.push(o); l.splice(l.indexOf(o), 1); } }, apart = (v) => Math.min(...out.map((o) => Math.abs(turnTo(o.a, v.a)))) + rnd(0, 0.5);
    take(far); if (!out.length) { near.sort((a, b) => b.r - a.r); take(near.slice(0, 8)); } return out;
  }
  function wave(r, i) {
    const { W } = K, m = ZONES[W.zi].m, by = (t) => m.find((v) => v[1] === t), l = sides(i ? 3 : 2), n = Math.round(r.all * (i + 1) / H.at.length) - Math.round(r.all * i / H.at.length); if (!l.length) return;
    const fast = ['eva', 'vam'].filter(by), odd = ['boom', 'psn', 'ref', 'def', 'big'].filter((t, j) => by(t) && W.f >= [2, 3, 4, 5, 6][j]);
    l.forEach((s, j) => { // 한 덩이는 같은 것끼리. 네다섯에 하나만 고약한 것이 낀다
      const t = (i + j) % 2 && fast.length ? pick(fast) : '', o = odd.length && chance(60) ? pick(odd) : t, c0 = Math.ceil((n - j) / l.length), g = { x: s.x, y: s.y, l: [] }; for (let v = 0; v < c0; v++) g.l.push(by(v % 5 === 4 ? o : t) || by('') || m[0]); r.owe.push(g); r.side.push({ x: s.x, y: s.y, t: 0 });
    }); snd('warn');
  }
  // 줄지어 빽빽하게 나온다. 깨어 있는 적이 너무 많으면 자리가 날 때까지 기다린다
  function pour(r) {
    const { W, P } = K; let left = H.cap - W.en.filter((e) => e.aw && !e.gone).length;
    r.owe = r.owe.filter((g) => {
      if (!g.on && gap(g, P) < H.far + 30) { const s = sides(1)[0]; if (!s) return true; g.x = s.x; g.y = s.y; } if (left < Math.min(4, g.l.length)) return true; if (!g.on) { g.on = true; burst(g.x, g.y, '#ff5a3a', 14, 240); ring(g.x, g.y, 90, '#ff4a2a', 0.45); }
      const a = at(g, P.x, P.y), u = Math.cos(a), v = Math.sin(a); let i = 0; const late = [];
      while (g.l.length && left > 0) {
        const d = g.l.shift(), e = foe('mob', d[0], d[1] ? [d[1]] : [], W.f, 0, 0, 0), s = (i % 4 - 1.5) * 23, b = Math.floor(i / 4) * 23; i++; e.hp = e.max = e.max * H.hp; let far = false;
        for (let j = 0; j < 8 && !far; j++) { const s2 = s * (1 + j * 0.7), b2 = b + j * 16; e.x = g.x - v * s2 - u * b2; e.y = g.y + u * s2 - v * b2; fit(e); far = gap(e, P) >= H.far; } if (!far) { late.push(d); continue; }
        e.aw = e.shr = true; e.stun = 0.12; e.rsh = H.rushT; e.cd = rnd(0.4, 1.3); e.a = a; W.en.push(e); left--;
      }
      g.l = late; if (late.length) g.on = false; return late.length > 0;
    });
  }
  function rush(dt) { const { W, P } = K; W.en.forEach((e) => { if (!(e.rsh > 0)) return; e.rsh -= dt; if (e.gone || !e.aw || e.stun > 0 || e.act || gap(e, P) < 150) return; const [x, y] = go(P, 0, e); e.x += x * H.rush * dt; e.y += y * H.rush * dt; e.ph += dt * 7; fit(e); }); }

  /* ---------- 힘마다 하는 일 ---------- */
  const POWER = {
    fury: (r, dt, k) => { const { W, P } = K; if (W.parts.length < 170 && chance(45)) W.parts.push({ x: P.x + rnd(-20, 20), y: P.y + rnd(-22, 8), vx: 0, vy: -rnd(70, 170), t: 0, T: rnd(0.3, 0.6), col: chance(50) ? '#ffb04a' : k.c, z: rnd(2, 4.5) }); },
    wind: (r, dt) => { const { P } = K; if (P.mv && (r.c -= dt) <= 0) { r.c = 0.07; ghost(r, 0.3); } },
    guard: (r, dt, k) => { // 몸에 닿는 순간 둘레가 통째로 튕겨 나간다
      const { W, P } = K; if ((r.gT -= dt) > 0 || !K.near2(P.x, P.y, P.r + 12).some(ok)) return; const l = K.near2(P.x, P.y, k.r).filter((e) => ok(e) && W.t - (e.gdT || -9) > k.again); if (!l.length) return; r.gT = k.every; r.hitT = W.t;
      ring(P.x, P.y - 6, k.r + 16, '#dcecff', 0.28); ring(P.x, P.y - 6, k.r, k.c, 0.34, 0.03); quake(4); snd('block'); if (l.length > 2) snd('blow');
      l.forEach((e) => { e.gdT = W.t; if (e.sd != null) e.gb = Math.max(e.gb, 1); strike(e, force(e, k), 'skill', k.kb); if (e.hp > 0) K.stun(e, 0.5); });
    },
    storm: (r, dt, k) => {
      if ((r.c -= dt) > 0) return; const { P, st } = K, l = K.marks(P.x, P.y, k.r).filter(ok), six = l.slice(0, k.n), rest = l.slice(k.n); r.c = l.length ? k.every : 0.1; if (!l.length) return; snd('bolt'); quake(2.5);
      six.forEach((e) => {
        if (K.P.dead) return; const x = e.x, y = e.y - 8, v = force(e, k) / st.atk; K.show({ k: 'bolt', x: x + rnd(-34, 34), y: y - 250, x2: x, y2: y, T: 0.24, col: k.c }); K.show({ k: 'ring', x, y: y + 6, r: 30, T: 0.24, col: '#fff2a0' }); K.boltHit(e, v);
        const o = rest.concat(six).filter((b) => b !== e && ok(b) && gap(b, { x, y }) < k.jump).sort((a, b) => gap(a, { x, y }) - gap(b, { x, y }))[0]; if (!o) return; if (rest.includes(o)) rest.splice(rest.indexOf(o), 1);
        K.show({ k: 'arc', x, y, x2: o.x, y2: o.y - 8, T: 0.3, col: k.c }); K.boltHit(o, force(o, k) / st.atk * k.part);
      });
    },
    soul: (r, dt, k) => { // 먹이가 없으면 내 둘레를 맴돌며 다음 떼를 기다린다
      const { W, P, st } = K, l = r.so; if (!l.length) return; const can = K.foes().filter((e) => ok(e) && (e.aw || gap(e, P) < 200)); r.so = [];
      const left = l.filter((s, i) => {
        s.t += dt; if (!s.e || !ok(s.e)) { let m = null, b = k.r; can.forEach((e) => { if (!ok(e)) return; const d = gap(e, s) + l.filter((o) => o !== s && o.e === e).length * 130; if (d < b) { b = d; m = e; } }); s.e = m; if (m) s.t = Math.min(s.t, 0.2); }
        const a = W.t * 2.6 + i * 2.4, e = s.e, x = e ? e.x : P.x + Math.cos(a) * 58, y = e ? e.y - 8 : P.y - 10 + Math.sin(a) * 46, v = e ? Math.min(k.v, 150 + s.t * 1300) : clamp(Math.hypot(x - s.x, y - s.y) * 7, 60, 420), w = (8 + s.t * 30) * dt; s.a += clamp(turnTo(s.a, Math.atan2(y - s.y, x - s.x)), -w, w); s.x += Math.cos(s.a) * v * dt; s.y += Math.sin(s.a) * v * dt;
        if (!e || s.t < 0.1 || Math.hypot(e.x - s.x, e.y - 8 - s.y) > e.r + 14) return true;
        K.show({ k: 'star', x: e.x, y: e.y - 8, r: 34, T: 0.2, col: k.c }); burst(e.x, e.y - 8, k.c, 5, 210); strike(e, force(e, k), 'corpse', 60); snd('hit'); return false;
      }); r.so = left.concat(r.so).slice(0, k.cap);
    },
  };
  function ghost(r, T) { const { P, R } = K; if (r.gh.length > 9) r.gh.shift(); r.gh.push({ x: P.x, y: P.y, a: P.sw > 0 ? P.swA : P.a, sw: P.sw, side: P.side, ph: P.ph, mv: P.mv, eq: R.eq, t: 0, T }); }

  function step(dt) {
    const r = cur(); if (!r || K.P.dead) return; r.pop = Math.max(0, r.pop - dt * 5); r.gh = r.gh.filter((g) => (g.t += dt) < g.T); r.side = r.side.filter((s) => (s.t += dt) < 0.9); rush(dt * mine('foe', 1)); if (r.done) { r.done += dt; r.so = []; return; }
    r.t -= dt; r.age += dt; if (r.nap.length) rouse(r); while (r.i < H.at.length && r.age >= H.at[r.i]) wave(r, r.i++); if (r.owe.length && r.t > 1) pour(r);
    POWER[r.k](r, dt, X.kinds[r.k]); if (r.t <= 0 && !K.P.dead) finish(r);
  }
  // 적이 하나 쓰러질 때마다 부른다
  function dead(e) {
    const r = cur(); if (!r || K.P.dead || (r.done && !r.fin)) return; const { P } = K, S = K.save(), k = X.kinds[r.k]; r.n++; r.pop = 1; if (r.n > (S.shr || 0)) S.shr = r.n;
    const p = X.pay.find((v) => v[0] === r.n); if (p) { const col = r.n >= X.pay[2][0] ? '#ffab3d' : K.RC[p[1]]; for (let i = 0; i < 2; i++) ring(P.x, P.y - 8, 80 + i * 50, i ? '#fff' : col, 0.5, i * 0.06); burst(P.x, P.y - 90, col, 18, 240); snd('good'); buzz(25); } // 받을 것이 한 단계 좋아졌다
    if (!r.gold && r.n > r.best) { r.gold = true; burst(P.x, P.y - 90, '#ffce5a', 26, 300); if (!p) snd('good'); }
    if (r.k === 'wind') ghost(r, 0.5); if (r.k === 'soul' && !r.done && r.so.length < k.cap) r.so.push({ x: e.x, y: e.y - 10, a: rnd(0, TAU), t: 0, e: null });
  }
  function finish(r) {
    const { W, P } = K, k = X.kinds[r.k], E = X.end; r.t = 0; r.done = 0.001; r.fin = true; r.owe = [];
    for (let i = 0; i < 3; i++) ring(P.x, P.y - 6, E.r - i * 40, i === 1 ? '#fff' : k.c, 0.55, i * 0.05); burst(P.x, P.y - 8, k.c, 44, 460); K.smash(P.x, P.y, E.r); quake(11); snd('kill'); snd('crash'); buzz([50, 30, 90]);
    K.near2(P.x, P.y, E.r).forEach((e) => { if (!ok(e) || (!e.aw && !small(e))) return; if (e.sd != null) e.gb = Math.max(e.gb, 1); strike(e, force(e, E), 'skill', E.kb); if (e.hp > 0) K.stun(e, 0.9); });
    r.fin = false; r.so = []; if (P.dead) return; freeze(0.15); const g = K.pay(r.n); K.coins(P.x, P.y, Math.min(20, 5 + Math.floor(r.n / 4))); txt(P.x, P.y - 32, `+${num(g.gold)} 골드`, '#ffce5a', 15); if (g.up) txt(P.x, P.y + 48, `전리품 ${g.up}`, '#ffce5a', 22);
    const a = P.x < W.w / 2 ? -0.35 : Math.PI + 0.35; g.items.forEach((it, i) => K.drop(it, P.x + Math.cos(a + i * 0.9) * 74, P.y + Math.sin(a + i * 0.9) * 58, 0.9, 0.4 + i * 0.25, { x: P.x, y: P.y + 8 })); if (r.gold) for (let i = 0; i < 2; i++) ring(P.x, P.y - 90, 60 + i * 40, '#ffce5a', 0.6, i * 0.08);
  }

  /* ---------- 손을 떼고 있을 때 ---------- */
  function auto(awake, dist, prey) {
    const { W, st, R } = K, A = X.auto; if (!X.on) return null; if (on()) return thick(dist);
    const o = W.objs.find((v) => v.k === 'shrine' && !v.used); if (!o || cur()) return null; if (!ready() || R.hp < st.hp * A.hp || (W.hold && W.hold.on && !W.lord && W.hold.t < TASK.hold.time)) { o.go = false; return null; }
    if (!awake && W.drops.some((v) => !v.far && dist(v) < 420 && K.canPick(v.it))) return null;
    if (!o.go) o.go = !prey.some((e) => e.k !== 'seal') || (dist(o) < A.far && W.en.filter((e) => small(e) && !e.gone && gap(e, o) < X.wake).length >= A.n); return o.go ? go(o, 4) : null;
  }
  function thick(dist) { // 적이 가장 빽빽한 곳으로
    const { W } = K, r = q; if (W.t > r.look || !r.to || !ok(r.to)) { const l = W.en.filter((e) => ok(e) && e.aw && dist(e) < 430); let m = null, b = -1e9; l.forEach((e) => { const v = l.filter((o) => gap(o, e) < 95).length - dist(e) / 60; if (v > b) { b = v; m = e; } }); r.to = m; r.look = W.t + 0.25; }
    return r.to ? go(r.to, r.k === 'guard' ? 3 : Math.min(K.reach() * 0.55, 120) + r.to.r) : null;
  }

  /* ---------- 그림 ---------- */
  // 멀리서도 알아보는 표. 가로세로 32 안에 그린다. 분노 엇갈린 칼, 질풍 바람, 수호 방패, 폭풍 벼락, 영혼 혼불
  const SIGN = {
    fury: (c) => [-1, 1].forEach((f) => { c.save(); c.scale(f, 1); c.rotate(0.72); c.beginPath(); [[-2.6, 7], [-2.6, -11], [0, -17], [2.6, -11], [2.6, 7], [7, 7], [7, 10.4], [1.8, 10.4], [1.8, 16], [-1.8, 16], [-1.8, 10.4], [-7, 10.4], [-7, 7]].forEach(([x, y]) => c.lineTo(x, y)); c.closePath(); c.stroke(); c.fill(); c.restore(); }),
    wind: (c) => { const l = (w) => { c.lineWidth = w; c.beginPath(); c.moveTo(-15, -5); c.lineTo(5, -5); c.arc(5, -10, 5, Math.PI / 2, -Math.PI * 0.95, true); c.moveTo(-12, 1.5); c.lineTo(10, 1.5); c.moveTo(-15, 8); c.lineTo(3, 8); c.arc(3, 12, 4, -Math.PI / 2, Math.PI * 0.8); c.stroke(); }; c.lineCap = 'round'; l(6.5); c.strokeStyle = c.fillStyle; l(3.4); },
    guard: (c) => { const s = (k) => { c.beginPath(); c.moveTo(0, -16 * k); c.quadraticCurveTo(7 * k, -11 * k, 13 * k, -11 * k); c.quadraticCurveTo(14 * k, 8 * k, 0, 16 * k); c.quadraticCurveTo(-14 * k, 8 * k, -13 * k, -11 * k); c.quadraticCurveTo(-7 * k, -11 * k, 0, -16 * k); c.closePath(); }; s(1); c.stroke(); c.fill(); s(0.62); c.fillStyle = 'rgba(8,16,40,.55)'; c.fill(); },
    storm: (c) => { c.beginPath(); [[4, -17], [-10, 2.5], [-1.5, 2.5], [-5, 17], [10, -4.5], [1.5, -4.5], [8, -17]].forEach(([x, y]) => c.lineTo(x, y)); c.closePath(); c.stroke(); c.fill(); },
    soul: (c) => { c.beginPath(); c.arc(0, -3, 10, Math.PI * 0.95, Math.PI * 0.05); c.quadraticCurveTo(10, 8, 3, 9); c.quadraticCurveTo(-1, 10, 2, 17); c.quadraticCurveTo(-10, 14, -10, -1); c.closePath(); c.stroke(); c.fill(); c.fillStyle = '#2a0a2c'; c.beginPath(); c.ellipse(-4, -3, 2.4, 3.4, 0, 0, TAU); c.ellipse(4, -3, 2.4, 3.4, 0, 0, TAU); c.fill(); },
  };
  function sign(k, x, y, s, col) { const { c } = K; c.save(); c.translate(x, y); c.scale(s, s); c.lineJoin = 'round'; c.lineWidth = 4; c.strokeStyle = 'rgba(0,0,0,.8)'; c.fillStyle = col; SIGN[k](c); c.restore(); }
  function draw(o) { // 돌 받침. 쓰고 나면 부러져 식는다
    const { W } = K, x = o.x, y = o.y, k = X.kinds[o.s], hot = !o.used && ready() && !on(); el(x, y + 7, 31, 12, 'rgba(0,0,0,.5)'); box(x - 25, y - 3, 50, 12, 3, '#3e383c'); box(x - 19, y - 12, 38, 11, 2, '#544c52'); box(x - 19, y - 12, 38, 2.5, 1, '#6d646a');
    if (o.used) { box(x - 11, y - 25, 22, 14, 1, '#4a4348'); el(x - 27, y + 6, 8, 5, '#4a4348'); el(x + 24, y + 9, 10, 5.5, '#544c52'); el(x + 31, y + 1, 5, 3.5, '#3e383c'); return; }
    box(x - 11, y - 44, 22, 34, 2, '#5f575d'); box(x - 11, y - 44, 6, 34, 2, '#746b71'); box(x - 16, y - 51, 32, 9, 2, '#7d747a'); sign(o.s, x, y - 27, 0.5, hot ? k.c : '#8a8288'); el(x, y - 52, 11, 4, '#2c2629'); if (hot) { const z = 1 + Math.sin(W.t * 11) * 0.14; el(x, y - 57, 8, 10 * z, k.c); el(x, y - 55, 4, 6 * z, '#fff'); }
  }
  // 바닥에 깔리는 것: 성소의 둘레, 바람에 붙들린 적
  function floor() {
    const { W, c } = K; if (!X.on) return; W.objs.forEach((o) => {
      if (o.k !== 'shrine' || o.used || on()) return; const k = X.kinds[o.s], hot = ready(), z = calm ? 0.5 : (W.t * 0.7) % 1; c.strokeStyle = k.c; c.globalAlpha = hot ? 0.75 : 0.2; c.lineWidth = 2; c.beginPath(); c.ellipse(o.x, o.y + 4, X.near + 8, (X.near + 8) * 0.62, 0, 0, TAU); c.stroke(); if (hot) { c.globalAlpha = (1 - z) * 0.6; c.beginPath(); c.ellipse(o.x, o.y + 4, 38 + z * 46, 24 + z * 28, 0, 0, TAU); c.stroke(); }
      if (o.h > 0) { c.globalAlpha = 1; c.lineWidth = 6; c.beginPath(); c.ellipse(o.x, o.y + 4, 44, 28, 0, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(o.h / X.hold, 0, 1)); c.stroke(); } c.globalAlpha = 1;
    });
    if (is('wind')) { const k = X.kinds.wind; c.strokeStyle = k.c; c.lineCap = 'round'; c.lineWidth = 2; W.en.forEach((e) => { if (!e.aw || e.gone || Math.abs(e.x - K.P.x) > 260 || Math.abs(e.y - K.P.y) > 420) return; const a = W.t * 3 + e.ph * 0.2; c.globalAlpha = 0.6; c.beginPath(); c.ellipse(e.x, e.y + 7, e.r * 1.35, e.r * 0.62, 0, a, a + 2); c.stroke(); c.beginPath(); c.ellipse(e.x, e.y + 7, e.r * 1.35, e.r * 0.62, 0, a + Math.PI, a + Math.PI + 2); c.stroke(); }); c.globalAlpha = 1; }
  }
  function size() { const r = cur(); if (!r || r.k !== 'fury') return 1; const m = X.kinds.fury.size - 1; if (r.done) return 1 + m * clamp(1 - r.done / 0.25, 0, 1); const u = clamp(r.age / 0.28, 0, 1); return 1 + m * (u < 1 ? u * (1 + 1.3 * Math.sin(u * Math.PI) * (calm ? 0 : 1)) : 1); }
  const LOOK = {
    fury: { eye: '#ffe27a', skin: '#c8452c', hand: '#c8452c', cape: '#e02a10', wc: '#ff9a5a', glow: 'rgba(255,70,30,.3)' }, wind: { eye: '#eafff6', cape: '#5fd8a8', wc: '#c8ffe8' }, guard: { helm: '#a9cdff', pad: '#d6e8ff', cape: '#2f62c8', wc: '#d6e8ff' },
    storm: { eye: '#fff6c0', cape: '#c8961c', wc: '#ffe76a', glow: 'rgba(255,220,80,.3)' }, soul: { eye: '#ffffff', skin: '#f6c6ec', hand: '#f6c6ec', cape: '#a02a8a', wc: '#ffc0f0', glow: 'rgba(255,120,220,.26)' },
  };
  const look = () => (on() ? LOOK[q.k] : {});
  // 몸 뒤에 깔리는 것
  function under() {
    const r = cur(); if (!r) return; const { c, W, P } = K, k = X.kinds[r.k], x = P.x, y = P.y, t = calm ? 0 : W.t;
    r.gh.forEach((g) => { c.globalAlpha = (1 - g.t / g.T) * 0.5; fig(c, g.x, g.y, Object.assign(K.heroLook(g.eq), { body: '#4fb894', pad: '#8fe0c0', skin: '#d8fff0', helm: K.heroLook(g.eq).helm && '#8fe0c0', hood: '#4fb894', cape: '#5fd8a8', wc: '#eafff6', a: g.a, sw: g.sw, side: g.side, ph: g.ph, mv: g.mv })); }); c.globalAlpha = 1; if (r.done) return;
    const g = c.createRadialGradient(x, y - 8, 6, x, y - 8, 78); g.addColorStop(0, `rgba(${k.rgb},.5)`); g.addColorStop(1, `rgba(${k.rgb},0)`); c.fillStyle = g; c.fillRect(x - 78, y - 86, 156, 156);
    if (r.k === 'fury') { const s = size(); for (let i = 0; i < 9; i++) { const u = (t * 1.5 + i * 0.37) % 1, dx = Math.sin(i * 2.1) * 20 * s; c.globalAlpha = (1 - u) * 0.8; el(x + dx * (1 - u * 0.4), y + 4 - u * 46 * s, 8 * (1 - u) + 2, 13 * (1 - u) + 3, i % 3 ? '#ff4a22' : '#ffb04a'); } c.globalAlpha = 1; }
    if (r.k === 'wind') { c.lineCap = 'round'; for (let i = 0; i < 3; i++) { const a = -t * 9 + i * TAU / 3, w = 28 + i * 9; c.strokeStyle = i % 2 ? '#fff' : k.c; c.globalAlpha = 0.75; c.lineWidth = 3; c.beginPath(); c.ellipse(x, y + 6 - i * 13, w, w * 0.4, 0, a, a + 2.4); c.stroke(); } c.globalAlpha = 1; }
    if (r.k === 'soul') for (let i = 0; i < 6; i++) { const u = (t * 0.9 + i / 6) % 1; c.globalAlpha = Math.sin(u * Math.PI) * 0.6; el(x + Math.sin(i * 2.4 + t * 2) * 21, y + 8 - u * 48, 4.5, 8, i % 2 ? '#ffd0f4' : k.c); } c.globalAlpha = 1;
  }
  // 몸 앞에 그리는 것과 남은 시간의 고리
  function over() {
    if (!on()) return; const { c, W, P } = K, r = q, k = X.kinds[r.k], x = P.x, y = P.y - 11, t = calm ? 0 : W.t;
    if (r.k === 'guard') {
      const f = clamp(1 - (W.t - (r.hitT || -9)) / 0.16, 0, 1), R = 37 + f * 7, g = c.createRadialGradient(x - 9, y - 13, 4, x, y, R); g.addColorStop(0, `rgba(235,246,255,${0.28 + f * 0.3})`); g.addColorStop(0.65, `rgba(${k.rgb},.14)`); g.addColorStop(1, `rgba(${k.rgb},.6)`); c.fillStyle = g; c.beginPath(); c.arc(x, y, R, 0, TAU); c.fill(); c.strokeStyle = f > 0.1 ? '#fff' : '#bfe0ff'; c.lineWidth = 2.5; c.stroke();
      for (let i = 0; i < 4; i++) { const a = t * 2.6 + i * TAU / 4; c.save(); c.translate(x + Math.cos(a) * R, y + Math.sin(a) * R * 0.94); c.rotate(a + Math.PI / 2); sign('guard', 0, 0, 0.62, '#d6e9ff'); c.restore(); }
    }
    if (r.k === 'storm') { const z = Math.floor(W.t * (calm ? 4 : 22)), n = (i) => { const v = Math.sin(i * 127.1 + z * 311.7) * 43758.5; return v - Math.floor(v); }; c.lineCap = c.lineJoin = 'round'; for (let j = 0; j < 4; j++) { const a = n(j) * TAU; c.beginPath(); for (let i = 0; i < 5; i++) c.lineTo(x + Math.cos(a + i * 0.4) * (16 + n(j * 7 + i) * 24), y + Math.sin(a + i * 0.4) * (18 + n(j * 5 + i + 3) * 22)); c.strokeStyle = 'rgba(255,206,50,.55)'; c.lineWidth = 6; c.stroke(); c.strokeStyle = '#fffbe0'; c.lineWidth = 1.8; c.stroke(); } }
    const u = clamp(r.t / X.time, 0, 1), R = r.k === 'fury' ? 58 : 50, last = r.t < 3 && !calm ? 0.5 + Math.abs(Math.sin(r.t * 5)) * 0.5 : 1; c.lineCap = 'butt'; c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = 5; c.beginPath(); c.arc(x, y, R, 0, TAU); c.stroke(); c.globalAlpha = last; c.strokeStyle = k.c; c.lineWidth = 3; c.beginPath(); c.arc(x, y, R, -Math.PI / 2, -Math.PI / 2 + TAU * u); c.stroke(); c.globalAlpha = 1;
  }
  // 어둠 위로 비치는 것: 성소의 빛기둥과 표, 날아다니는 영혼
  function glow(cx, cy) {
    const { W, c } = K; if (!X.on) return; W.objs.forEach((o) => {
      if (o.k !== 'shrine' || o.used || Math.abs(o.x - cx - VW / 2) > VW / 2 + 90 || o.y < cy - 60 || o.y > cy + K.vh + 440) return; const k = X.kinds[o.s], hot = ready() && !on(), b = calm ? 1 : 0.86 + Math.sin(W.t * 2.6) * 0.14, y = o.y - 96 + (calm ? 0 : Math.sin(W.t * 2.2) * 4);
      c.globalCompositeOperation = 'lighter'; K.shine(o.x, o.y - 50, 40, 420, k.rgb, (hot ? 0.5 : 0.13) * b); if (hot) K.shine(o.x, o.y - 50, 13, 400, '255,255,255', 0.34 * b); c.globalCompositeOperation = 'source-over';
      if (hot) el(o.x, y, 36 * b, 36 * b, `rgba(${k.rgb},.22)`); c.globalAlpha = hot ? 1 : 0.5; el(o.x, y, 27, 27, 'rgba(12,8,12,.82)'); c.strokeStyle = hot ? k.c : '#7d747a'; c.lineWidth = 3; c.beginPath(); c.arc(o.x, y, 27, 0, TAU); c.stroke(); sign(o.s, o.x, y, 1.12, hot ? k.c : '#9a9096'); c.globalAlpha = 1;
    });
    const r = cur(); if (r && !K.P.dead && r.so.length) { const k = X.kinds.soul; r.so.forEach((s) => { for (let i = 4; i >= 0; i--) { c.globalAlpha = i ? 0.42 - i * 0.08 : 1; el(s.x - Math.cos(s.a) * i * 9, s.y - Math.sin(s.a) * i * 9, 10 - i * 1.7, 9 - i * 1.5, i ? k.c : '#ffe6fa'); } const f = Math.cos(s.a) < 0 ? -1 : 1; el(s.x + f * 1.2 - 2.6, s.y - 1, 1.5, 2.4, '#7a1468'); el(s.x + f * 1.2 + 2.6, s.y - 1, 1.5, 2.4, '#7a1468'); }); c.globalAlpha = 1; }
  }
  // 시작할 때 화면이 한 번 밀려 들어온다
  function push() { const r = cur(); if (!r || calm || K.P.dead) return; const z = r.done ? 0.035 * clamp(1 - r.done / 0.25, 0, 1) : 0.08 * Math.pow(clamp(1 - r.age / 0.35, 0, 1), 2); if (z <= 0) return; const { c, vh } = K; c.translate(VW / 2, vh * 0.47); c.scale(1 + z, 1 + z); c.translate(-VW / 2, -vh * 0.47); }
  function tint() {
    const r = cur(); if (!r || K.P.dead) return; const { c, vh } = K, k = X.kinds[r.k], a = r.done ? clamp(1 - r.done / 0.5, 0, 1) : clamp(r.t * 2, 0.35, 1), flash = (calm ? 0.12 : 0.34) * (r.done ? clamp(1 - r.done / 0.25, 0, 1) : clamp(1 - r.age / 0.4, 0, 1)); if (a <= 0) return;
    const g = c.createRadialGradient(VW / 2, vh * 0.47, vh * 0.2, VW / 2, vh * 0.47, vh * 0.62); g.addColorStop(0, `rgba(${k.rgb},.03)`); g.addColorStop(1, `rgba(${k.rgb},${(0.4 + (calm ? 0 : Math.sin(K.W.t * 4) * 0.05)) * a})`); c.fillStyle = g; c.fillRect(0, 0, VW, vh); if (flash > 0) { c.fillStyle = `rgba(${k.rgb},${flash})`; c.fillRect(0, 0, VW, vh); }
  }
  // 머리 위의 수와 떼가 오는 쪽
  function hud(cx, cy, pins) {
    const r = cur(), { c, P, topY, botY, jobY, jobR, ultX, ultY } = K; if (!r || P.dead) return;
    r.side.forEach((s) => { const x = clamp(s.x - cx, 20, VW - 20), y = clamp(s.y - cy, topY + 46, botY - 24), a = Math.atan2(P.y - cy - y, P.x - cx - x); c.save(); c.translate(x, y); c.rotate(a); for (let i = 0; i < 3; i++) { c.globalAlpha = clamp(1.6 - Math.abs(s.t * 6 - i * 1.2 - 1), 0.15, 1) * clamp((0.9 - s.t) * 5, 0, 1); c.fillStyle = '#ff4a2a'; c.strokeStyle = 'rgba(0,0,0,.7)'; c.lineWidth = 3; const d = -4 + i * 11; c.beginPath(); c.moveTo(d + 11, 0); c.lineTo(d, -15); c.lineTo(d + 5, 0); c.lineTo(d, 15); c.closePath(); c.stroke(); c.fill(); } c.restore(); }); c.globalAlpha = 1;
    const al = r.done ? clamp((1.5 - r.done) * 4, 0, 1) : 1; if (!r.n || al <= 0 || (K.W.cut && !calm)) return; const z = 36 + Math.min(r.n, 60) * 0.25 + (calm ? 0 : r.pop * 13) + (r.done ? 8 : 0); let x = P.x - cx, y = P.y - cy - 76 - (size() - 1) * 24;
    const ban = K.W.ban ? K.banY() : -999; if (y - z < topY + 84 || (y > ban - 62 && y - z < ban + 42)) { x += x > VW / 2 - 50 ? -92 : 92; y = Math.max(P.y - cy + 4, topY + 40 + z, ban + 44 + z); } // 위 막대와 화살표, 큰 이름에 걸리면 옆으로 비킨다
    x = clamp(x, 44, VW - 44); y = Math.min(y, botY - 12); if (x - 40 < jobR && y - z < jobY) y = jobY + z + 4; if (x + 40 > ultX && y > ultY - 6) y = ultY - 6; if (y > ban - 62 && y - z < ban + 42) return; // 의뢰 목록과 단추를 가리지 않는다. 작은 화면에서 비킬 자리가 없으면 큰 이름이 지나갈 때까지 숨는다
    const w = String(r.n).length * 14 + 34; pins.forEach(([u, v]) => { if (Math.abs(u - VW / 2) > 110 && Math.abs(u - x) < w && y > v - 14 && y - z < v + 30) x = u > VW / 2 ? u - w : u + w; }); // 양옆 끝의 화살표와 그 이름에서도 비켜 준다
    c.globalAlpha = al; label(x, y, String(r.n), r.gold ? '#ffce5a' : '#fff4e4', z); c.globalAlpha = 1;
  }
  function pins(mark) { const { W, P } = K; if (!X.on || on() || !ready()) return; W.objs.forEach((o) => { if (o.k === 'shrine' && !o.used && gap(o, P) < X.see) mark({ x: o.x, y: o.y - 96 }, X.kinds[o.s].c, (x, y) => sign(o.s, x, y, 0.62, X.kinds[o.s].c)); }); }

  return {
    place, touch, step, dead, auto, on, is, wait: () => { const r = cur(); return !!r && !K.P.dead && (!r.done || r.done < 1.5); }, // 이동안에는 파수꾼이 나오지 않고 기다린다
    mul: () => mine('mul', 1), foe: () => mine('foe', 1), run: () => mine('run', 1), hit: () => mine('hit', 1), reach: () => mine('reach', 1), soft: () => (on() ? X.soft : 1), fast: () => (on() ? X.fast : 1),
    draw, floor, under, over, look, size, glow, push, tint, hud, pins,
  };
};
