/* 던전 안: 위에서 내려다보는 실시간 사냥터.
 * 화면을 끌면 걷고, 손을 떼면 알아서 사냥한다. 공격은 닿으면 저절로 나간다.
 * 그림은 전부 임시(도형)다. 나중에 fig(), beast(), paintGround()만 갈아 끼우면 된다.
 * G 는 game.js 가 넘겨 주는 것: run(), stats(), snd, buzz, toast, onKill, onDie, onPick, canPick, onNear, onHud
 */
'use strict';
window.makeField = (G) => {
  const VW = 400, TAU = Math.PI * 2;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const ri = (a, b) => Math.floor(rnd(a, b + 1));
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const chance = (p) => Math.random() * 100 < p;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const num = (n) => Math.round(n).toLocaleString('ko-KR');
  const RC = ['#b9b4ab', '#7fd07a', '#6fa8ff', '#c78bff', '#ffab3d'];
  const HOT = { g: '#2b120e', s: '#381812', d: '#180907', w: '#4f1d13', p: '#8a3420' }; // 지옥문 안
  const look = () => (W.hell ? HOT : W.look);
  const base = (f) => { const k = 1 + LOOT.danger * Math.min(20, G.run().streak || 0); return { hp: (14 + 5.5 * f + 0.4 * f * f) * k, atk: (4 + 0.95 * f + 0.022 * f * f) * k }; }; // 오래 머물수록 조금씩 더 세다

  let cv = null, c = null, sc = 1, vh = 700, dpr = 1, ground = null;
  let W = null, P = null, st = null, raf = 0, last = 0, stop = 0, slow = 0, shake = 0; // stop: 멈칫, slow: 느리게 흐르는 시간
  let combo = { n: 0, t: 0, nova: 0 }, buff = null, topY = 81, botY = 500, jobY = 0, jobR = 0, ultX = 1e9, ultY = 1e9, edgeT = 0, lid = null; // topY, botY: 위 막대의 아래 끝과 아래 단추의 위 끝(캔버스 좌표). ultX, ultY: 필살기 단추의 왼쪽과 위. lid: 던전 안의 것을 그리는 동안의 화면 왼쪽 위
  const rage = () => COMBO.filter((q) => combo.n >= q[0]).length, comboT = () => (st.u.chain ? 6.4 : 3.2) + (G.has('bard') ? 2 : 0);
  const quick = () => (1 + 0.12 * rage()) * (buff && buff.k === 'wind' ? 1.35 : 1) * (W.rage ? ODD.me : 1);
  let D = null, F = null; // 길들인 사냥개, 데리고 나가는 사람. 없으면 null
  const inp = { on: false, id: -1, sx: 0, sy: 0, x: 0, y: 0, idle: 9, keys: {} };

  /* ---------- 층 만들기 ---------- */
  function foe(k, name, tr, f, x, y, pack) {
    const b = base(f), e = { k, n: name, tr, f, x, y, r: 12, hp: b.hp, atk: b.atk, spd: 78, cd: rnd(0.2, 0.8), wind: 0, stun: 0, flash: 0, kx: 0, ky: 0, aw: false, pack, bl: 0, blT: 0, tick: 0.5, fresh: true, a: rnd(0, TAU), ph: rnd(0, 9), range: 12, every: 1.5, act: '' };
    const has = (t) => tr.includes(t);
    if (has('big')) { e.hp *= 2.6; e.atk *= 1.5; e.spd = 54; e.r = 19; e.every = 2.6; }
    if (has('eva')) { e.hp *= 0.6; e.atk *= 0.8; e.spd = 128; e.r = 9; e.every = 1.5; }
    if (has('vam')) { e.spd = 118; e.every = 1.7; }
    if (has('def')) { e.hp *= 1.3; e.spd = 64; e.every = 2; if (k === 'mob' || k === 'elite') { e.sd = rnd(0, TAU); e.gm = 0; e.gb = 0; } } // sd: 방패가 보는 쪽, gm: 막은 만큼, gb: 방패가 깨져 있는 시간
    if (has('ref')) { e.hp *= 1.2; e.every = 2.2; }
    if (has('reg')) { e.hp *= 1.3; e.spd = 92; e.every = 3; }
    if (has('psn')) { e.spd = 62; e.every = 2.6; e.hp *= 0.8; }
    if (has('boom')) { e.spd = 88; e.hp *= 0.8; e.r = 14; }
    if (k === 'elite') { e.hp *= 5; e.atk *= 1.4; e.r *= 1.45; }
    if (k === 'ghost' || k === 'mine') { e.hp = b.hp * 8; e.atk = b.atk * 1.7; e.r = 13; e.spd = 96; e.every = 1.3; e.range = 16; }
    if (k === 'imp') { e.hp = b.hp * 9; e.atk = 0; e.r = 13; e.spd = 158; e.life = IMP.life; }
    if (k === 'boss') { e.hp = b.hp * 28; e.atk = b.atk * 1.9; e.r = 34; e.spd = 56; e.every = 2.1; e.range = 30; }
    if (W.rage && k !== 'imp') { e.spd *= ODD.fast; e.every /= ODD.fast; }
    e.max = e.hp;
    return e;
  }
  // 다음이 보스 층이면 계단 하나, 아니면 보통 층과 특별한 층으로 갈라진다
  function fork(f, x1, x2, y) {
    if ((f + 1) % 10 === 0) return [{ x: chance(50) ? x1 : x2, y, kind: '' }];
    const R = G.run(), s = [{ x: x1, y, kind: '' }, { x: x2, y, kind: '' }], hell = R.kind !== 'hell' && (G.force() === 'hell' || (R.streak >= HELL.from && chance(HELL.odds)));
    const ks = Object.keys(KINDS).filter((k) => k !== 'hell' && (f > 3 || !ROOMUP[k])), want = G.save().jobs.filter((j, i) => j && ks.includes(j.k) && !(R.jd || []).includes(i)).map((j) => j.k); // 의뢰받은 방은 더 자주 나온다
    pick(s).kind = hell ? 'hell' : want.length && chance(35) ? pick(want) : pick(ks.concat(ks.filter((k) => JOBS[1][k]))); return s;
  }
  function build() {
    const R = G.run(), f = R.f, zi = Math.floor((f - 1) / 10) % ZONES.length, z = ZONES[zi], boss = f % 10 === 0, won = boss && R.won === f;
    const kind = boss ? '' : R.kind || '', pit = kind === 'hell', shut = pit && R.done !== f, small = boss || pit; // shut: 이겨 낼 때까지 나갈 수 없는 지옥문
    const pl = pit ? { t: 'brick', p: 'stone', c: [] } : placeOf(f, kind), mk = small ? '' : pl.m[f % pl.m.length], sh = SHAPES[mk], w = small ? 620 : sh.w, h = small ? 820 : sh.h, sx = Math.min(w / 2 - 110, 320); // 자리와 방 모양은 place.js
    W = { f, zi, w, h, boss, pl, mk, look: { g: pl.c[0], s: pl.c[1], d: pl.c[2], w: pl.c[3], p: pl.c[4] }, traps: [], pil: [], en: [], drops: [], orbs: [], shots: [], zones: [], parts: [], nums: [], bolts: [], objs: [], t: 0,
      portal: { x: w / 2, y: h - 80 }, stairs: won || (pit && !shut) ? fork(f, w / 2 - 110, w / 2 + 110, 110) : small ? [] : fork(f, w / 2 - rnd(sx * 0.6, sx), w / 2 + rnd(sx * 0.6, sx), 100), kn: [], met: [], fire: [], dead: [], pools: [], corpse: [], stopT: 0, kills: 0, hT: R.chase && !small ? 6 : 0,
      coin: [], ban: null, cut: null, hits: 0, later: [], fell: [], pen: null, pc: null, cm: 0, tk: 0, tkT: 0, chain: 0, gild: kind === 'gild', dark: kind === 'dark', rage: kind === 'rage', dawn: won && zi === 3 ? 9 : 0, hell: pit ? { on: shut, t: shut ? HELL.time : 0, n: 1.8, e: 2 } : null };
    document.body.classList.toggle('bs', boss); if (f > R.b0 && R.b0 > 2 && !R.recd) { R.recd = 1; W.rec = 0.3; }
    if (!small && !kind && (f - 1) % 10 % 3 === 0) title(pl.n, `마왕성 ${f}층`); else title(pit ? KINDS.hell[0] : `마왕성 ${f}층`, pit && !shut ? '' : pit ? `${HELL.time}초 생존` : kind ? KINDS[kind].join('  ') : pl.n, small ? '#ff6a4a' : kind ? '#ffce5a' : '#e9e4dc'); // 새 자리에 들어서면 그 이름이 크게 뜬다
    P = { x: w / 2, y: h - 130, r: 12, a: -Math.PI / 2, cd: 0, sw: 0, swA: 0, n: 0, sh: 0, shT: 0, psn: 0, psnT: 0, ph: 0, flash: 0, mv: false, dead: 0, side: 1, sk: 0, dash: null, spin: 0, spinT: 0, tw: 0, oa: 0, fT: 0, fH: 0, mT: 1.5, home: 0, fed: 0, ult: null, roll: null, rc: 0, vx: 0, vy: 0, kx: 0, ky: 0, inv: 0, fle: null };
    refresh(); P.sh = shieldOwn(); dogIn(P.x - 34, P.y + 16); folkIn(P.x + 34, P.y + 22);
    // 칸을 나눠 무리를 놓는다. 시작하는 자리 둘레는 비운다
    const cells = [];
    if (!small) for (let cx = 0; cx < sh.nx; cx++) for (let cy = 0; cy < sh.ny; cy++) { const x = (cx + 0.5) * w / sh.nx, y = (cy + 0.5) * h / sh.ny; if (Math.hypot(x - P.x, y - P.y) > 230) cells.push({ x: x + rnd(-45, 45), y: y + rnd(-45, 45) }); }
    cells.sort(() => Math.random() - 0.5);
    const S = G.save(), posts = () => [[150, 270], [w - 150, 270], [150, 560], [w - 150, 560]].forEach(([x, y]) => W.pil.push({ x, y, r: 24, s: pl.p, v: Math.random() }));
    if (boss) {
      const b = foe('boss', z.b[0], z.b[1].slice(), f, w / 2, 240, 0); b.hp = b.max = base(f).hp * 46; if (!won) W.en.push(b);
      posts();
    } else if (pit) { posts(); if (shut) W.objs.push({ k: 'shrine', s: pick(Object.keys(SHRINE)), x: w / 2, y: h / 2, r: 12 }); } else {
      const nG = kind === 'tomb' ? 3 : f >= 2 && !(S.grave && S.grave.f === f) && (S.best <= 2 || chance(45)) ? 1 : 0, nC = kind === 'vault' ? 3 : f > 1 && chance(35) ? 1 : 0;
      for (let i = 0; i < nG; i++) W.en.push(wraith(f, cells.pop()));
      for (let i = 0; i < nC; i++) W.objs.push(Object.assign({ k: 'chest' }, cells.pop()));
      if (chance(35)) W.objs.push(Object.assign({ k: 'spring' }, cells.pop()));
      if (G.force() === 'imp' || (f > 1 && chance(W.gild ? 50 : IMP.odds))) { const q = cells.pop(); W.en.push(foe('imp', '보물 임프', [], f, q.x, q.y, 0)); }
      const spot = () => { let q; for (let i = 0; i < 12; i++) { q = { x: rnd(120, w - 120), y: rnd(240, h - 360) }; if (!W.objs.some((o) => Math.hypot(o.x - q.x, o.y - q.y) < 130)) break; } return q; };
      if (G.force() === 'altar' || (f > 2 && chance(ALTAR.odds))) W.objs.push(Object.assign({ k: 'altar', h: 0 }, spot()));
      if (G.force() === 'shop' || (f > 2 && chance(SHOP.odds))) W.objs.push(Object.assign({ k: 'shop' }, G.force() === 'shop' ? { x: w / 2 + 60, y: h - 260 } : spot()));
      const elites = kind === 'arena' ? 4 : f > 12 ? 2 : f > 1 ? 1 : 0, who = G.captive(f); if (who) W.objs.push({ k: 'cage', who, x: cells[0].x, y: cells[0].y, h: 0 }); // 첫 칸의 무리가 지킨다
      const by = (t) => (z.m.find((v) => v[1] === t) || [])[0], squads = SQUAD.filter((v) => v.from <= f && v.l.every(([t]) => by(t))).sort(() => Math.random() - 0.5); // 이 층에 나올 짜임들
      cells.forEach((q, i) => {
        if (i >= 8) return;
        const sq = squads[i % squads.length], ok = sq.l.map((v) => v[0]).filter((v) => v !== 'boom' && v !== 'reg'), boss1 = (i < elites || (who && i === 0)) ? (ok.length > 1 && chance(60) ? ok[1] : ok[0]) : null; // boss1: 이 무리를 이끄는 정예의 특성
        if (boss1 !== null) { const e = foe('elite', by(boss1), boss1 ? [boss1] : [], f, q.x, q.y, i + 1); empower(e, f > 20 ? 2 : 1); W.en.push(e); }
        sq.l.forEach(([tr, lo, hi], g) => { // 방패는 앞(들어오는 쪽)에, 던지고 되살리는 것은 뒤에 선다
          const cnt = Math.round(ri(lo, hi) * (kind === 'horde' ? (g ? 1.25 : 1.7) : 1)), oy = tr === 'def' ? 62 : tr === 'psn' || tr === 'reg' ? -66 : 0, flat = oy ? 24 : 85;
          for (let j = 0; j < cnt; j++) W.en.push(foe('mob', by(tr), tr ? [tr] : [], f, q.x + rnd(-85, 85), q.y + oy + rnd(-flat, flat), i + 1));
        });
      });
      if (chance(60)) W.objs.push({ k: 'shrine', s: pick(Object.keys(SHRINE)), x: rnd(120, w - 120), y: rnd(200, h - 330) });
      layTraps(pl, f);
      const post = (x, y, r) => { const p = { x, y, r, s: pl.p, v: Math.random() }; if (x > 40 && x < w - 40 && Math.hypot(x - P.x, y - P.y) > 130 && W.stairs.every((q) => Math.hypot(x - q.x, y - q.y) > 90) && !W.objs.some((o) => Math.hypot(o.x - x, o.y - y) < 80) && W.traps.every((q) => trapGap(q, p) > r + 12)) W.pil.push(p); };
      if (mk === 'lane') for (let y = 190; y < h - 230; y += 205) { post(100, y, 23); post(w - 100, y, 23); } else if (mk === 'court') { for (let i = 0; i < 10; i++) post(w / 2 + Math.cos(i * TAU / 10 + 0.3) * 372, h * 0.46 + Math.sin(i * TAU / 10 + 0.3) * 342, 24); if (kind !== 'arena') post(w / 2, h * 0.46, 32); } else if (mk === 'grove') { for (let j = 0; j < 8; j++) for (let i = 0; i < 5; i++) post(115 + i * 168 + (j % 2 ? 84 : 0) + rnd(-15, 15), 180 + j * 135 + rnd(-15, 15), rnd(15, 20)); } else for (let i = 0; i < 11; i++) post(rnd(60, w - 60), rnd(60, h - 60), rnd(17, 30));
      for (let i = 0; i < (W.gild ? 18 : 6); i++) { const x = rnd(60, w - 60), y = rnd(80, h - 220), n = ri(2, 4); for (let j = 0; j < n; j++) W.objs.push({ k: 'urn', x: x + rnd(-24, 24), y: y + rnd(-18, 18), z: rnd(0.8, 1.15) }); }
      W.objs.forEach((o) => { const r = { urn: 12, shrine: 12, altar: 26, shop: 20, cage: 30 }[o.k]; if (r) { o.r = r; fit(o); } });
      W.goal = Math.ceil(W.en.filter((e) => e.k === 'mob' || e.k === 'elite').length * 0.6); W.got = 0;
    }
    if (S.grave && S.grave.f === f) {
      const g = foe('mine', '타락한 ' + (S.name || '나'), ['vam'], f, small ? w / 2 + 170 : clamp(w / 2 + rnd(-200, 200), 80, w - 80), small ? 420 : h * 0.55, 0);
      g.items = S.grave.items; g.gold = S.grave.gold || 0; arm(g); W.en.push(g);
    }
    (R.ground || []).forEach((it) => drop(it, P.x + rnd(-50, 50), P.y - 40, 0));
    W.en.forEach((e) => fit(e));
    shelf.clear(); paintGround(); inp.idle = 0; stop = 0; slow = 0; shake = 0;
  }
  // 보스와 타락한 나의 말. 위쪽에 한 줄로 뜬다
  function say(s, T) { W.say = { s: `“${s}”`, t: 0, T: T || 2.8 }; W.sayT = W.t; }
  function talk(k) { const s = SAYS[W.zi][k]; if (s && W.t - (W.sayT || -9) > 6 && chance(60)) say(s); }
  // 화면 가운데에 잠깐 뜨는 큰 이름
  function title(s, sub, col) { W.ban = { s, sub: sub || '', col: col || '#e9e4dc', t: 0, T: 1.7 }; }
  const at = (o, x, y) => Math.atan2(y - o.y, x - o.x), turnTo = (a, b) => { let q = (b - a) % TAU; if (q > Math.PI) q -= TAU; if (q < -Math.PI) q += TAU; return q; }; // at: o에서 본 쪽, turnTo: a에서 b까지 도는 각
  function empower(e, n) { e.mod = Object.keys(MODS).filter((k) => e.pack || k !== 'ward').sort(() => Math.random() - 0.5).slice(0, n); e.mT = 1.4; e.n = MODS[e.mod[0]] + ' ' + e.n; if (e.mod.includes('haste')) { e.spd *= 1.5; e.every *= 0.65; } return e; }
  // 층을 웬만큼 쓸면 그 자리의 파수꾼이 나온다. 둘레에 불길이 솟아 일대일이 된다
  function lord() {
    const L = W.hell ? pick(LORDS[W.zi]) : LORDS[W.zi][Math.min(2, Math.floor(((W.f - 1) % 10) / 3))], b = base(W.f), a = at(P, W.w / 2, W.h / 2) + rnd(-0.6, 0.6), e = foe('elite', L.n, [], W.f, P.x + Math.cos(a) * 165, P.y + Math.sin(a) * 165, 0);
    Object.assign(e, { lord: true, look: L.b, col: L.c, pats: L.p, aw: true, r: 25, spd: 74, every: 1.4, range: 16, stun: 1.15, pt: 0.35, h0: W.hits, redo: G.run().done === W.f, hp: b.hp * (W.hell ? 32 : 15 + Math.min(9, W.f * 3)), atk: b.atk * (W.hell ? 1.7 : 1.45) }); e.max = e.hp; if (W.rage) e.spd *= ODD.fast;
    W.en.push(e); W.lord = 1; document.body.classList.add('bs'); penUp(e, L.c); title(L.n, W.hell ? '지옥 파수꾼' : '파수꾼', '#ff5a4a'); W.sayT = -9; say(L.s, 2.6);
    for (let i = 0; i < 2; i++) W.bolts.push({ k: 'ring', x: e.x, y: e.y, r: 110 + i * 90, t: -i * 0.1, T: 0.7, col: L.c }); burst(e.x, e.y, L.c, 30, 280); stop = Math.max(stop, 0.3); shake = Math.max(shake, 7); G.snd('boss'); G.buzz(60);
  }
  // 파수꾼과 싸우는 동안 둘레를 막는 불길. 안의 둘은 나가지 못하고, 남은 악마는 둘러서서 구경한다
  const pen = () => W.pen || { x: W.w / 2, y: W.h / 2 + 10, r: Math.min(W.w, W.h) / 2 - 12 };
  const within = (o) => o === P || o.lord || o.in || o.k === 'boss';
  function hold(o) {
    const q = W.pen; if (!q || !(o === P || o.spd)) return; const x = o.x - q.x, y = o.y - q.y, d = Math.hypot(x, y) || 1, inn = within(o), r = inn ? q.r - o.r - 4 : q.r + o.r + 8;
    if (inn ? d > r : d < r) { o.x = q.x + x / d * r; o.y = q.y + y / d * r; }
  }
  function penUp(e, col) {
    const r = Math.min(235, W.w / 2 - 24), x = clamp((P.x + e.x) / 2, r + 20, W.w - r - 20), y = clamp((P.y + e.y) / 2, r + 44, W.h - r - 24); W.pen = W.pc = { x, y, r, t: 0, col };
    W.zones = []; W.shots = []; W.later = []; W.pools = []; W.traps.forEach((q) => { if (q.head) q.head.hot = false; }); W.traps = W.traps.filter((q) => trapGap(q, W.pen) > r);
    W.en.forEach((o) => {
      if (within(o)) return; o.wind = 0; o.act = ''; o.z = 0; o.again = 0; if (Math.hypot(o.x - x, o.y - y) > r + o.r) return;
      for (let i = 0; i < 16; i++) { const a = Math.atan2(o.y - y, o.x - x) + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.36, nx = x + Math.cos(a) * (r + o.r + 16), ny = y + Math.sin(a) * (r + o.r + 16); if (nx > 30 && nx < W.w - 30 && ny > 56 && ny < W.h - 30) { o.x = nx; o.y = ny; break; } }
    });
    fit(P); fit(e); W.objs.forEach((o) => { if (o.k === 'urn' && Math.hypot(o.x - x, o.y - y) < r) { o.used = true; } });
    if (e.pats.includes('rush')) for (let i = 0, a = rnd(0, TAU); i < 3 && W.pil.filter((p) => Math.hypot(p.x - x, p.y - y) < r * 0.8).length < 3; i++) { const p = { x: x + Math.cos(a + i * 2.1) * r * 0.6, y: y + Math.sin(a + i * 2.1) * r * 0.6, r: 22, s: W.pl.p, v: Math.random() }; if (Math.hypot(p.x - P.x, p.y - P.y) > 62 && Math.hypot(p.x - e.x, p.y - e.y) > 62) { W.pil.push(p); burst(p.x, p.y, '#a89a84', 14, 180); } } // 들이받게 할 기둥
  }
  // 지옥문 안: 시간이 다 될 때까지 사방에서 몰려오고, 다 버티면 지옥 파수꾼이 나온다
  function hellStep(dt) {
    const H = W.hell; if (!H || !H.on || H.t <= 0) return; H.t -= dt; H.n -= dt;
    if (H.t <= 0) { H.t = 0; lord(); return; }
    // 벽에 밀려 코앞에 나오게 되면 다른 쪽에서 나온다
    const put = (e, a, r) => { for (let i = 0; i < 4; i++) { const q = a + i * TAU / 4; e.x = P.x + Math.cos(q) * r; e.y = P.y + Math.sin(q) * r; fit(e); if (Math.hypot(e.x - P.x, e.y - P.y) < 95) continue; e.aw = true; e.stun = 0.55; W.en.push(e); burst(e.x, e.y, '#ff5a3a', e.k === 'mob' ? 4 : 20, 150); return true; } return false; };
    if (H.t < H.e * HELL.time / 3) { const [n, tr] = pick(ZONES[W.zi].m), e = foe('elite', n, tr ? [tr] : [], W.f, 0, 0, 0); empower(e, 2); if (put(e, rnd(0, TAU), 200)) { H.e--; W.bolts.push({ k: 'ring', x: e.x, y: e.y, r: 90, t: 0, T: 0.5, col: '#ff5a3a' }); } }
    if (H.n > 0) return; H.n = HELL.gap;
    const [m, tr] = pick(ZONES[W.zi].m), few = ['big', 'psn', 'boom', 'reg', 'def', 'ref'].includes(tr), n = Math.min(Math.round((4 + 7 * (1 - H.t / HELL.time)) / (few ? 2.5 : 1)), HELL.cap - W.en.length), a0 = rnd(0, TAU);
    for (let i = 0; i < n; i++) { const e = foe('mob', m, tr ? [tr] : [], W.f, 0, 0, 0); e.hp = e.max = e.max * 0.7; put(e, a0 + i * TAU / n, rnd(180, 250)); }
  }
  // 마왕의 사냥개: 토벌을 거듭하면 뒤를 쫓아온다. 잡지 않고 내려가면 다음 층에도 온다
  function hound() {
    const a = rnd(0, TAU), e = foe('elite', '마왕의 사냥개', ['vam'], W.f, P.x + Math.cos(a) * 210, P.y + Math.sin(a) * 210, 0);
    e.mod = W.f > 10 ? ['blink', 'haste', 'lava'] : ['blink', 'haste']; e.mT = 2; e.spd *= 1.3; e.every *= 0.7; e.hp = e.max = e.max * 2.2; e.r *= 1.35; e.hunt = true; e.aw = true; e.stun = 0.9; fit(e); W.en.push(e);
    W.bolts.push({ k: 'ring', x: e.x, y: e.y, r: 130, t: 0, T: 0.8, col: '#ff4a2a' }); burst(e.x, e.y, '#ff4a2a', 30, 280); shake = 11; G.snd('howl'); G.buzz([40, 40, 80]); G.toast('마왕의 사냥개 출현');
  }
  function cleared() { const s = G.onClear(); if (s) { txt(P.x, P.y - 76, s, '#ffce5a', 24); G.snd('good'); } }
  function modStep(e, d, dt) {
    if ((e.mT -= dt) > 0 || P.dead || (e.act && e.mod.includes('blink'))) return; e.mT = e.lord ? 2.6 : 3.4;
    if (e.mod.includes('lava')) for (let i = 0; i < 3; i++) W.zones.push({ k: 'c', x: P.x + (i ? rnd(-85, 85) : 0), y: P.y + (i ? rnd(-85, 85) : 0), r: 40, t: -i * 0.2, T: 0.95, dmg: e.atk * 0.8, by: e });
    if (e.mod.includes('frost')) { const a = at(e, P.x, P.y); for (let j = 0; j < (W.f > 20 ? 2 : 1); j++) for (let i = 0; i < 6; i++) W.zones.push({ k: 'l', x: e.x, y: e.y, a: a + (i + j / 2) * TAU / 6, len: 205, wd: 13, t: -j * 0.5, T: 0.9, dmg: e.atk * 0.8, by: e, ice: true }); }
    if (e.mod.includes('blink') && d > 95) { burst(e.x, e.y, '#8a5ad8', 14, 200); const q = rnd(0, TAU); e.x = P.x + Math.cos(q) * 62; e.y = P.y + Math.sin(q) * 62; fit(e); burst(e.x, e.y, '#8a5ad8', 14, 200); e.cd = Math.max(e.cd, 0.45); }
    if (e.mod.includes('mark') && d < 330) W.zones.push({ k: 'c', x: P.x, y: P.y, r: 56, t: 0, T: 1.55, dmg: e.atk * 1.1, by: e, hom: 0.62 });
  }
  // 항아리는 휘두르거나 지나가면 깨진다
  function smash(x, y, r) {
    W.objs.forEach((o) => {
      if (o.k !== 'urn' || o.used || Math.hypot(o.x - x, o.y - y) > r + 10) return; o.used = true; burst(o.x, o.y - 6, '#8a6a4a', 8, 160); G.snd('urn');
      if (chance(W.gild ? 80 : 35)) { const v = Math.max(1, Math.round(W.f * rnd(0.6, 1.6) * (1 + st.a.gold / 100) * (W.gild ? ODD.gold : 1))); if (W.gild) coins(o.x, o.y, 3); G.run().gold += v; txt(o.x, o.y - 18, '+' + num(v), '#ffce5a', 12); } else if (chance(14)) W.orbs.push({ x: o.x, y: o.y, t: 0 });
    });
  }
  // 마기가 쌓인 장비를 든 남의 타락자
  function wraith(f, q) {
    const n = Math.min(f, ri(1, 3 + Math.floor(f / 10))), names = GHOSTS.slice().sort(() => Math.random() - 0.5).slice(0, n);
    const fl = new Set([f]); while (fl.size < n) fl.add(ri(1, f));
    const fs = [...fl].sort((a, b) => a - b), it = G.makeItem(f, chance(18) ? 4 : chance(55) ? 3 : 2);
    it.hist = names.map((x, i) => [x, fs[i]]); it.gr = n; it.deep = f;
    const e = foe('ghost', '타락한 ' + names[n - 1], [pick(['vam', 'ref', 'eva', 'reg'])], f, q.x, q.y, 0);
    e.hp = e.max = e.max * (1 + 0.12 * n); e.items = [it]; return arm(e);
  }
  // 타락자는 들고 있는 장비의 공격 방식으로 싸운다
  function arm(e) { e.fm = [...new Set(e.items.flatMap((it) => it.af.map(([k]) => k)))].filter((k) => ISFORM.has(k)); if (e.fm.includes('thorn') && !e.tr.includes('ref')) e.tr = e.tr.concat('ref'); return e; }
  const shoot = (e, a, v, r, k, col, cut) => W.shots.push({ x: e.x, y: e.y - 6, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r, t: 0, dmg: e.atk * k, by: e, col, cut });
  const hole = (e, x, y, r, t, T, k, o) => W.zones.push(Object.assign({ k: 'c', x, y, r, t, T, dmg: e.atk * k, by: e }, o));
  const FORMS = {
    wave: (e, a) => { [-0.34, 0, 0.34].forEach((q) => shoot(e, a + q, 185, 9, 0.8, '#a8dcff', true)); G.snd('crit'); },
    twin: (e) => { e.again = 1; lineUp(e, P.x - e.x, P.y - e.y, 0.42); },
    wide: (e) => { e.act = 'slam'; e.wind = 0.75; hole(e, e.x, e.y, 92, 0, 0.75, 1.2); },
    frost: (e) => { for (let i = 0; i < 10; i++) shoot(e, e.ph + i * TAU / 10, 125, 6, 0.6, '#9fdcff'); G.snd('bolt'); },
    bleed: (e, a) => { [-0.13, 0, 0.13].forEach((q) => shoot(e, a + q, 235, 5, 0.5, '#ff5a4a')); G.snd('crit'); },
    bolt: (e) => { for (let i = 0; i < 3; i++) hole(e, P.x + (i ? rnd(-46, 46) : 0), P.y + (i ? rnd(-46, 46) : 0), 34, -i * 0.28, 0.7, 0.8, { zap: true }); },
    meteor: (e) => hole(e, P.x, P.y, 66, 0, 1.1, 1.6, { met: true }),
    corpse: (e) => { for (let i = 0; i < 4; i++) hole(e, P.x + Math.cos(e.ph + i * TAU / 4) * 62, P.y + Math.sin(e.ph + i * TAU / 4) * 62, 42, -i * 0.12, 0.85, 1); },
  };
  // 늘 켜져 있는 것: 도는 칼날, 지나간 자리의 불길
  function aura(e, dt) {
    if (e.fm.includes('orbit')) { e.oa = (e.oa || 0) + dt * 2.8; if ((e.oH = (e.oH || 0) - dt) <= 0) for (let i = 0; i < 3; i++) { const q = e.oa + i * TAU / 3; if (Math.hypot(e.x + Math.cos(q) * 50 - P.x, e.y - 6 + Math.sin(q) * 50 - P.y) < 8 + P.r) { e.oH = 0.7; hitMe(e, e.atk * 0.5); break; } } }
    if (e.fm.includes('trail') && (e.fT = (e.fT || 0) - dt) <= 0) { e.fT = 0.3; W.pools.push({ x: e.x, y: e.y + 5, r: 15, t: 0, T: 2.6, c: 0.3, dmg: e.atk * 0.25, by: e, fire: true }); }
  }
  // 번갈아 쓰는 것. 쓰면 true
  function act(e, d, dx, dy, dt) {
    if ((e.gT = (e.gT == null ? 0.9 : e.gT) - dt) > 0 || d > 280) return false; const l = e.fm.filter((k) => FORMS[k]); if (!l.length) return false;
    e.gT = e.k === 'mine' ? 1.8 : 2.5; e.gi = (e.gi || 0) + 1; FORMS[l[e.gi % l.length]](e, Math.atan2(dy, dx)); return true;
  }
  // 보물 임프: 들키면 달아난다. 벽에 몰리면 옆으로 빠진다
  function impStep(e, dt, dx, dy, d) {
    e.ph += dt * 13; if ((e.life -= dt) <= 0) { e.gone = true; W.bolts.push({ k: 'ring', x: e.x, y: e.y, r: 60, t: 0, T: 0.4, col: '#c78bff' }); burst(e.x, e.y, '#c78bff', 18, 200); G.toast('보물 임프 도주'); return; }
    const m = 130, out = (v, top) => Math.max(0, (m - v) / m) - Math.max(0, (v - (top - m)) / m), s = Math.sin(e.ph * 0.33) * 0.7;
    let ax = -dx / d, ay = -dy / d; [ax, ay] = [ax - ay * s + out(e.x, W.w) * 1.9, ay + ax * s + out(e.y, W.h) * 1.9];
    const q = Math.hypot(ax, ay) || 1, v = d > 230 ? 92 : e.spd; e.vx = (e.vx || 0) + (ax / q * v - (e.vx || 0)) * Math.min(1, 7 * dt); e.vy = (e.vy || 0) + (ay / q * v - (e.vy || 0)) * Math.min(1, 7 * dt);
    e.x += e.vx * dt; e.y += e.vy * dt; e.a = Math.atan2(e.vy, e.vx); fit(e);
  }
  function paintGround() {
    const L = look(); ground = document.createElement('canvas'); ground.width = W.w; ground.height = W.h;
    const g = ground.getContext('2d');
    paintPlace(g, W, L, W.pl, W.mk);
    for (let i = 0; i < (W.hell ? 15 : W.pl.mark ? 0 : 1 + W.zi * 3); i++) { // 바닥 틈으로 비치는 용암
      let x = rnd(60, W.w - 60), y = rnd(60, W.h - 60); const pts = [[x, y]]; for (let k = 0; k < 5; k++) { x += rnd(-34, 34); y += rnd(6, 30); pts.push([x, y]); }
      (W.zi === 3 && !W.hell ? [['rgba(96,80,255,.15)', 17], ['rgba(126,108,255,.42)', 5], ['#c4baff', 1.6]] : [['rgba(255,70,20,.13)', 17], ['rgba(255,90,30,.4)', 5], ['#ffb04a', 1.6]]).forEach(([col, lw]) => { g.strokeStyle = col; g.lineWidth = lw; g.lineJoin = 'round'; g.beginPath(); pts.forEach((q, k) => (k ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.stroke(); });
    }
    if (W.zi === 3 && !W.hell) for (let i = 0; i < W.w * W.h / 3600; i++) { g.fillStyle = `rgba(${pick(['214,208,255', '255,226,170', '170,190,255'])},${rnd(0.12, 0.62).toFixed(2)})`; const r = rnd(0.5, 1.7); g.beginPath(); g.arc(rnd(20, W.w - 20), rnd(36, W.h - 20), r, 0, TAU); g.fill(); } // 삼켜진 별들
    // 먼저 온 자들의 흔적: 마른 피, 뼈, 촛불
    for (let i = 0; i < 16; i++) splat(rnd(40, W.w - 40), rnd(60, W.h - 40), ri(5, 13), 'rgba(58,10,9,.42)');
    for (let i = 0; i < 9; i++) { const x = rnd(50, W.w - 50), y = rnd(70, W.h - 50), k = chance(50) ? 1 : -1; g.strokeStyle = '#6f665a'; g.lineWidth = 2; g.lineCap = 'round'; for (let j = 0; j < 4; j++) { g.beginPath(); g.moveTo(x + k * (9 + j * 5), y - 5 + j * 0.6); g.quadraticCurveTo(x + k * (13 + j * 5), y, x + k * (9 + j * 5), y + 6 - j * 0.6); g.stroke(); } g.beginPath(); g.moveTo(x + k * 6, y); g.lineTo(x + k * 27, y); g.stroke(); g.fillStyle = '#857b6c'; g.beginPath(); g.ellipse(x, y, 6, 5.2, 0, 0, TAU); g.fill(); g.fillStyle = '#120d0c'; g.fillRect(x - 3.4, y - 1.5, 2.4, 2.6); g.fillRect(x + 0.9, y - 1.5, 2.4, 2.6); }
    for (let i = 0; i < 8; i++) { const x = chance(50) ? rnd(26, 60) : W.w - rnd(26, 60), y = rnd(80, W.h - 60), q = g.createRadialGradient(x, y, 2, x, y, 58); q.addColorStop(0, 'rgba(255,150,60,.34)'); q.addColorStop(1, 'rgba(255,120,40,0)'); g.fillStyle = q; g.fillRect(x - 58, y - 58, 116, 116); for (let j = 0; j < 3; j++) { const cx2 = x + (j - 1) * 8, hh = 7 + j % 2 * 5; g.fillStyle = '#a89a80'; g.fillRect(cx2 - 2, y - hh, 4, hh); g.fillStyle = '#ffce7a'; g.beginPath(); g.ellipse(cx2, y - hh - 3, 1.6, 3.2, 0, 0, TAU); g.fill(); } }
    g.fillStyle = L.w; g.fillRect(0, 0, W.w, 26); g.fillRect(0, W.h - 14, W.w, 14); g.fillRect(0, 0, 14, W.h); g.fillRect(W.w - 14, 0, 14, W.h);
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(14, 26, W.w - 28, 9);
  }
  // 바닥에 남는 핏자국. 바닥 그림에 바로 찍어서 그 층에 있는 동안 지워지지 않는다
  function splat(x, y, n, col) { if (!ground) return; const g = ground.getContext('2d'); g.fillStyle = col; for (let i = 0; i < n; i++) { const a = rnd(0, TAU), q = Math.random(), d = q * q * (8 + n * 2.4), r = rnd(1.4, 7) * (1 - q * 0.6); g.beginPath(); g.ellipse(x + Math.cos(a) * d, y + 5 + Math.sin(a) * d * 0.65, r, r * 0.65, 0, 0, TAU); g.fill(); } }
  function fit(e) {
    W.pil.forEach((p) => { const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1, m = p.r + e.r; if (d < m) { e.x = p.x + dx / d * m; e.y = p.y + dy / d * m; } }); if (W.pen) hold(e);
    e.x = clamp(e.x, 16 + e.r, W.w - 16 - e.r); e.y = clamp(e.y, 34 + e.r, W.h - 16 - e.r);
  }
  function refresh() { st = G.stats(G.run().eq); const R = G.run(); R.hp = Math.min(R.hp, st.hp); if (P) P.sh = Math.min(P.sh, shieldMax()); }
  const shieldOwn = () => st.hp * st.a.shield / 100, shieldMax = () => Math.max(shieldOwn(), st.u.chalice ? st.hp * 0.3 : 0); // shieldOwn: 저절로 차는 몫, 그 위는 넘친 회복량으로만 찬다
  // late만큼 기다렸다가 from에서 튀어나온다
  function drop(it, x, y, wait, late, from) { const d = { it, x, y, r: 8, t: -(late || 0), wait: (wait == null ? 0.5 : wait) + (late || 0) }; fit(d); if (from) { d.ox = from.x; d.oy = from.y; d.pop = true; } W.drops.push(d); return d; }
  // 장비가 튀어나오는 순간. 전설이면 크게 알린다
  function popped(q) {
    q.pop = false; const r = q.it.r; if (r < 2) return; if (r < 4) { G.snd(r === 3 ? 'rare' : 'drop'); return; }
    txt(q.ox, q.oy - 50, '전설', '#ffab3d', 28); stop = Math.max(stop, 0.22); shake = 8; W.bolts.push({ k: 'ring', x: q.ox, y: q.oy, r: 90, t: 0, T: 0.5, col: '#ffab3d' }); G.snd('legend'); G.buzz([30, 40, 80]);
  }

  /* ---------- 효과 ---------- */
  // 같은 적에게 잇달아 들어간 피해는 숫자 하나로 합치고, 떼로 맞을 때 졸개의 작은 숫자는 줄인다
  function hitNum(e, d, col, z) {
    const n = e.nm; if (n && n.t < 0.24 && n.w === W) { n.v += d; n.s = num(n.v); n.t = Math.min(n.t, 0.07); if (z > n.z) { n.z = z; n.col = col; } return; }
    if (z < 20 && e.k === 'mob' && W.nums.length > 26) return; txt(e.x, e.y - e.r - 14, num(d), col, z); const m = e.nm = W.nums[W.nums.length - 1]; m.v = d; m.w = W;
  }
  function txt(x, y, s, col, size) { if (W.nums.length > 60) W.nums.shift(); W.nums.push({ x: x + rnd(-9, 9), y, s, col: col || '#fff', z: size || 15, t: 0 }); }
  function coins(x, y, n) { for (let i = 0; i < n && W.coin.length < 70; i++) { const a = rnd(0, TAU), v = rnd(50, 210); W.coin.push({ x, y: y - 6, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: rnd(-0.15, 0) }); } } // 보이는 것만. 골드는 잡는 순간 이미 들어온다
  function burst(x, y, col, n, v) { for (let i = 0; i < n && W.parts.length < 220; i++) { const a = rnd(0, TAU), q = rnd(0.3, 1) * (v || 150); W.parts.push({ x, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q, t: 0, T: rnd(0.25, 0.55), col, z: rnd(2, 4.5) }); } }

  /* ---------- 싸움 ---------- */
  function mult(e) {
    const R = G.run(), a = st.a, u = st.u; let m = 1;
    if (R.hp <= st.hp * 0.4) m += a.low / 100;
    if (P.sh > 0) m += a.shDmg / 100;
    m += a.full / 100 * R.bag.length;
    if (u.greedy && R.bag.length >= st.bag) m += 0.8;
    if (u.spite) m += 0.06 * st.gr;
    if (u.devour) m += Math.min(1, Math.floor(((R.n && R.n.kill) || 0) / 10) / 100);
    return buff && buff.k === 'fury' ? m * 1.6 : m;
  }
  const heal = (v) => { const R = G.run(), over = R.hp + v - st.hp; R.hp = Math.min(st.hp, R.hp + v); if (over > 0 && st.u.chalice) P.sh = Math.max(P.sh, Math.min(shieldMax(), P.sh + over)); };
  function bleed(e, n) { if (n <= 0 || e.hp <= 0) return; if (!e.bl) e.tick = 0.5; e.bl = Math.min(st.cap, e.bl + n); e.blT = 4; }
  const bleedHit = (e) => st.atk * 0.1 * (1 + st.a.bleedDmg / 100) * mult(e);
  function wake(e) {
    if (e.aw) return; e.aw = true;
    if (e.k === 'mine') { title(e.n, `장비 ${e.items.length}개`, '#5fe0b0'); stop = 0.16; shake = 10; for (let i = 0; i < 2; i++) W.bolts.push({ k: 'ring', x: e.x, y: e.y, r: 90 + i * 70, t: 0, T: 0.7, col: '#5fe0b0' }); G.snd('altar'); G.buzz([30, 30, 60]); }
    if (e.k === 'mine') say(pick(MINE), 3.4);
    if (e.k === 'boss') { G.snd('boss'); G.buzz([40, 60, 40]); W.cine = { e, t: 0, T: 1.6 }; stop = W.cine.T; W.sayT = W.t; W.ban = null; } // 화면이 보스에게 옮겨 갔다가 돌아온다
    if (e.k === 'imp') { G.snd('giggle'); G.toast('보물 임프 발견'); }
    if (e.pack) { W.en.forEach((o) => { if (o.pack === e.pack) o.aw = true; }); if (!e.lord) W.bolts.push({ k: 'bang', x: e.x, y: e.y - e.r * 2.6 - 8, t: 0, T: 0.6, col: '#ffd84a' }); } // 무리가 알아챘다
  }
  const least = (e) => (e.k !== 'boss' || e.end === 2 ? -1e12 : e.max * (e.end === 1 ? 0.03 + 0.15 * e.last.length / LAST[W.zi].length : 0.19)); // 보스의 체력이 내려갈 수 있는 끝: 마지막 발악을 다 보기 전에는 죽지 않는다
  function strike(e, v, kind, kb) {
    if (e.hp <= 0 || P.dead) return false;
    wake(e);
    if (kind === 'atk' && sp(e) && e.tr.includes('eva') && chance(20)) { txt(e.x, e.y - e.r - 14, '회피', '#8d8790', 13); return false; }
    const a = st.a; let d = v * rnd(0.9, 1.1) * mult(e);
    if (kind === 'atk' && e.fresh) { d *= 1 + a.first / 100; e.fresh = false; }
    const crit = chance(st.crit + (e.bl ? a.bleedCrit : 0) + (P.sh > 0 ? a.shCrit : 0));
    if (crit) d *= st.cd;
    if (e.tr.includes('def') && e.sd == null && kind !== 'bolt') d *= 0.65;
    if (e.daze > 0) d *= 1.5; else if (e.gb > 0) d *= 1.3; else if (e.end === 1) d *= 0.4; // 뻗었거나 방패가 깨진 동안
    let held = false; if (guard(e) && kind !== 'bolt' && kind !== 'corpse' && kind !== 'dog') { // 앞에서 치면 방패가 막는다. 거듭 치면 깨진다
      e.gm += P.ult ? 9 : kind === 'atk' ? (P.fin ? 2 : 1) : 0.6; if (e.gm >= (e.k === 'mob' ? 3 : 6)) { e.gm = 0; e.gb = 2.4; e.wind = 0; e.act = ''; e.stun = Math.max(e.stun, 0.5); burst(e.x + Math.cos(e.sd) * 14, e.y - 6 + Math.sin(e.sd) * 14, '#a9b6c6', 12, 220); W.bolts.push({ k: 'ring', x: e.x, y: e.y - 5, r: e.r + 26, t: 0, T: 0.26, col: '#dfe8f2' }); G.snd('crack'); } else { held = true; d *= 0.22; kb = 0; e.bf = W.t; G.snd('block'); }
    }
    if (st.u.fang && e.k !== 'mob') d *= 1.6;
    if (!e.mod && e.pack && W.en.some((o) => o.pack === e.pack && o.hp > 0 && o.mod && o.mod.includes('ward'))) d *= 0.5;
    e.hp = Math.max(e.hp - d, least(e)); e.flash = 0.06; if (e.k === 'boss') charge(Math.min(d, e.max * 0.2) / e.max * 100 * FILL.hit); if (e.k === 'imp' && W.t - (e.lk || -9) > 0.15) { e.lk = W.t; const g = G.spill(); coins(e.x, e.y, 2); txt(e.x, e.y - 40, '+' + num(g), '#ffce5a', 13); }
    if (held) hitNum(e, d, '#8f98a4', 12); else hitNum(e, d, kind === 'bolt' ? '#ffd84a' : kind === 'atk' ? (crit ? '#ffb0a0' : '#fff') : kind === 'skill' ? '#ffe9a8' : '#ff9b45', crit ? 24 : e.k === 'mob' ? 14 : 16);
    burst(e.x, e.y - 6, held ? '#c8d2de' : e.box ? '#7a6a58' : kind === 'bolt' ? '#ffd84a' : e.k === 'ghost' || e.k === 'mine' ? '#5fe0b0' : '#a81c16', crit ? 11 : 5); if (crit && !held && !e.box && e.k !== 'ghost' && e.k !== 'mine') splat(e.x, e.y, 4, 'rgba(96,12,10,.5)');
    if (kind !== 'bolt' && W.sparks < 7) { W.sparks++; W.bolts.push({ k: 'star', x: e.x + rnd(-5, 5), y: e.y - 9 + rnd(-4, 4), r: (crit ? 30 : kind === 'atk' && P.fin ? 25 : 17) + (e.k === 'mob' ? 0 : 6), a: rnd(0, TAU), t: 0, T: crit ? 0.17 : 0.12, col: crit ? '#ffc98a' : '#fff' }); }
    if (kb && e.k !== 'boss' && !e.box) { const q = Math.atan2(e.y - P.y, e.x - P.x), m = kb / (e.r / 12) * (e.tr.includes('boom') ? 2.4 : e.lord ? 0.3 : 1); e.kx += Math.cos(q) * m; e.ky += Math.sin(q) * m; }
    if (crit) { if (W.t - W.stopT > 0.35) { W.stopT = W.t; stop = Math.max(stop, 0.04); } shake = Math.max(shake, 3); }
    if (st.ls) heal(d * st.ls); if (kind === 'atk' && (wt() === 'bow' || wt() === 'staff')) G.snd('hit');
    if (crit) {
      bleed(e, a.critBleed);
      if (st.u.burst && e.bl) { const b = e.bl * bleedHit(e) * Math.max(1, e.blT); e.bl = 0; e.hp = Math.max(e.hp - b, least(e)); txt(e.x, e.y - e.r - 30, num(b), '#ff5a4a', 26); burst(e.x, e.y, '#d8241a', 18, 230); splat(e.x, e.y, 9, 'rgba(110,14,11,.5)'); }
    }
    if (st.u.exec && e.hp > 0 && e.hp <= e.max * 0.2 && (e.k !== 'boss' || e.end === 2)) { e.hp = 0; txt(e.x, e.y - e.r - 30, '처형', '#ff5a4a', 24); }
    if (kind === 'atk' && e.hp > 0 && e.tr.includes('ref')) { if (sp(e)) hurt(e.atk * 0.08 / Math.max(1, st.aps), e, true); else if (e.act === 'curl' && W.t - (e.rT || -9) > 0.3) { e.rT = W.t; hurt(e.atk * 0.35, e, true); } } // 웅크린 가시를 치면 찔린다
    if (kind === 'atk' && P.fin && !held && e.k === 'mob' && !e.box && e.hp > 0 && !e.tr.includes('big')) { e.stun = Math.max(e.stun, 0.32); e.wind = 0; e.act = ''; e.z = 0; } // 세 번째 공격에는 졸개가 움찔한다
    if (e.k === 'boss' && e.hp > 0 && e.hp < e.max * (e.ob == null ? (e.ob = 0.8) : e.ob)) { e.ob -= 0.2; const o = { x: e.x + rnd(-80, 80), y: e.y + rnd(50, 100), r: 8, t: 0 }; fit(o); W.orbs.push(o); }
    if (e.hp <= 0) kill(e);
    return true;
  }
  const sp = (e) => e.k === 'boss' || e.k === 'ghost' || e.k === 'mine'; // 특성을 몸에 늘 두르고 있는 쪽
  const guard = (e) => e.sd != null && !(e.gb > 0) && e.stun <= 0 && Math.abs(turnTo(e.sd, at(e, P.x, P.y))) < 1.15;
  // 토벌 수. 스스로 터진 적도 센다
  function tally(e) { if (e.lord) { W.lord = 2; if (W.hell) W.hell.on = false; cleared(); } else if (W.goal && !e.call && !e.hunt && (e.k === 'mob' || e.k === 'elite')) { W.got++; if (!W.lord && W.got >= W.goal && !P.dead) lord(); } }
  function kill(e) {
    if (e.gone) return; e.gone = true; e.hp = 0; W.kills++;
    const r0 = rage(), R0 = G.run(); combo.n++; combo.t = comboT(); R0.top = Math.max(R0.top || 0, combo.n); if (rage() > r0) { combo.nova = 1; txt(P.x, P.y - 58, COMBO[r0][1], '#ff8a3a', 26); G.snd('good'); }
    if (e.mod && e.mod.includes('split')) for (let i = 0; i < 4; i++) { const o = foe('mob', e.n.split(' ').slice(1).join(' '), e.tr.slice(), W.f, e.x + rnd(-34, 34), e.y + rnd(-34, 34), 0); o.aw = true; o.stun = 0.35; fit(o); W.en.push(o); }
    tally(e); charge(FILL[e.k] || 0);
    burst(e.x, e.y, e.k === 'ghost' || e.k === 'mine' ? '#5fe0b0' : '#8f1712', e.k === 'mob' ? 12 : 34, e.k === 'mob' ? 170 : 280); if (!e.box) splat(e.x, e.y, e.k === 'mob' ? 9 : e.k === 'boss' ? 46 : 20, e.k === 'ghost' || e.k === 'mine' ? 'rgba(40,120,94,.35)' : 'rgba(96,12,10,.55)');
    if (e.k === 'mob' || e.k === 'elite') { const a = Math.hypot(e.kx, e.ky) > 40 ? Math.atan2(e.ky, e.kx) : Math.atan2(e.y - P.y, e.x - P.x), v = e.tr.includes('boom') && !e.lord ? 320 : e.k === 'mob' ? rnd(190, 330) : 150; if (W.dead.length > 44) W.dead.shift(); e.flash = 0; W.dead.push({ e, x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.8, r: 0, vr: (Math.cos(a) < 0 ? -1 : 1) * rnd(5, 11), t: 0, T: e.tr.includes('boom') && !e.lord ? 0.42 : e.k === 'mob' ? rnd(0.34, 0.48) : 0.6, up: rnd(16, 34) });
      if (e.tr.includes('boom') && !e.lord) { const q = { x: e.x + Math.cos(a) * 82, y: e.y + Math.sin(a) * 66, r: 10 }; fit(q); W.zones.push({ k: 'c', x: q.x, y: q.y, r: e.k === 'mob' ? 60 : 84, t: 0, T: 0.42, dmg: e.atk * 1.5, by: e, blow: W.chain + 1 }); } // 맞은 쪽으로 날아가 떨어진 자리에서 터진다. 적도 휩쓸린다
      if (e.k === 'mob' && !e.call && !e.box && !e.tr.includes('boom')) { if (W.fell.length > 30) W.fell.shift(); W.fell.push({ x: e.x, y: e.y, t: W.t, n: e.n, tr: e.tr }); } }
    if (e.k !== 'mob') { stop = 0.12; shake = 9; G.buzz(40); }
    if (st.a.corpse) W.corpse.push({ x: e.x, y: e.y, t: 0.09 });
    if (st.d.pyre && W.fire.length < 70) for (let i = 0; i < 3; i++) W.fire.push({ x: e.x + rnd(-14, 14), y: e.y + rnd(-10, 10), t: 0 });
    if (st.d.starfall && chance(e.k === 'mob' ? 14 : 100)) { const t = aim(260) || e; W.met.push({ x: t.x, y: t.y, t: 0, T: 0.45, r: 56 * wide(), dmg: st.a.meteor / 100 * 0.6 }); }
    G.snd(e.k === 'mob' ? 'slay' : 'kill');
    if (st.a.kill && ++P.fed >= 10) { P.fed = 0; const v = st.hp * st.a.kill / 100; if (G.run().hp < st.hp) txt(P.x, P.y - 40, '+' + num(v), '#8fe08a', 14); heal(v); }
    if (chance(e.box ? 0 : e.k === 'mob' ? 4 : 100)) W.orbs.push({ x: e.x, y: e.y, t: 0 });
    if (e.k === 'boss') {
      cleared(); title(e.n, W.hits ? '처치' : `완벽한 승리  전리품 ${G.clean()}`, '#ffce5a'); slow = 0.9; for (let i = 0; i < 3; i++) W.bolts.push({ k: 'ring', x: e.x, y: e.y, r: 110 + i * 90, t: -i * 0.09, T: 0.9, col: i ? '#ffce5a' : '#ff5a3a' });
      say(SAYS[W.zi].out, 3.6); if (W.zi === 3) { W.dawn = 0.001; burst(e.x, e.y - 40, '#ffe9a8', 60, 420); }
    }
    if (e.lord) { // 불길이 걷히고 일대일이 끝난다
      const neat = !e.redo && W.hits === e.h0; W.pen = null; W.later = []; W.zones = W.zones.filter((z) => z.by !== e); W.shots = W.shots.filter((s) => s.by !== e); W.en.forEach((o) => { if (o.in) o.gone = true; else if (o !== e) o.cd = Math.max(o.cd, rnd(0.6, 1.4)); }); slow = 0.7; shake = Math.max(shake, 9); for (let i = 0; i < 3; i++) W.bolts.push({ k: 'ring', x: e.x, y: e.y, r: 90 + i * 80, t: -i * 0.08, T: 0.8, col: i ? '#ffce5a' : e.col });
      if (neat) { const [s, it] = G.neat(); title('완벽한 승리', `전리품 ${s}`, '#ffce5a'); drop(it, e.x, e.y + 30, null, 0.5, e); } else title(e.n, '처치', '#ffce5a');
    }
    coins(e.x, e.y, e.k === 'mob' ? (W.gild ? ri(1, 3) : chance(12) ? 1 : 0) : e.lord ? 10 : { elite: 5, ghost: 4, mine: 8, boss: 18, imp: 20 }[e.k]);
    const way = G.save().lifts.length, got = G.onKill(e); if (G.save().lifts.length > way) W.soon = 1.8; // 떨어뜨릴 장비. 새 지역이 열렸으면 조금 뒤에 알린다
    if (e.hunt) { // 처음 잡은 사냥개는 다시 일어나 따라온다. 그다음부터는 내 사냥개가 큰다
      if (!D) { dogIn(e.x, e.y, 1.25); slow = 0.9; title('길들이기 성공', G.dogName(), '#ffce5a'); G.buzz([40, 60, 40]); } else dogUp();
    }
    if (e.k === 'mine') { // 복수
      say('이제… 돌아가자.', 3.2); slow = 0.9; title('복수', `장비 ${e.items.length}개 회수  전리품 ${G.loot()}`, '#ffce5a'); for (let i = 0; i < 3; i++) W.bolts.push({ k: 'ring', x: e.x, y: e.y, r: 80 + i * 75, t: -i * 0.08, T: 0.8, col: i ? '#ffce5a' : '#5fe0b0' });
      burst(e.x, e.y, '#ffce5a', 30, 320); heal(st.hp * 0.5); buff = { k: 'fury', t: 20, c: 0 }; G.snd('win'); G.buzz([60, 40, 120]);
    }
    const many = got.length; got.sort((a, b) => a.r - b.r).forEach((it, i) => { // 여럿이면 하나씩, 좋은 것을 맨 나중에
      const a = many > 6 ? i * 2.4 : i * TAU / many, r = many < 2 ? 0 : many > 6 ? 17 * Math.sqrt(i + 2) : many > 3 ? 58 : 36, q = drop(it, e.x + Math.cos(a) * r, e.y + Math.sin(a) * r, null, e.k === 'boss' ? 1.25 + i * 0.35 : many < 2 || e.k === 'mob' ? 0 : 0.15 + i * Math.min(0.22, 1.3 / many), e); if (q.t >= 0) popped(q);
    });
    if (e.k === 'boss' || (e.lord && W.hell)) { W.en.forEach((o) => { if (o !== e && (o.k === 'mob' || (W.hell && o.k === 'elite'))) { o.hp = 0; o.gone = true; } }); W.zones = []; W.shots = []; W.stairs = fork(W.f, W.w / 2 - 110, W.w / 2 + 110, 110); G.onNear(); }
    refresh();
  }
  function hurt(d, by, quiet) {
    const R = G.run(); if (P.dead || P.dash || P.ult || P.roll) return 0; // 돌진 중이나 필살기를 쓰는 동안, 구르는 동안에는 맞지 않는다
    d *= (1 - st.red) * (buff && buff.k === 'guard' ? 0.4 : 1); if (st.u.coffin && !R.bag.length) d *= 0.55;
    if (P.sh > 0) {
      const ab = Math.min(P.sh, d); P.sh -= ab; d -= ab; P.shT = 0;
      if (P.sh <= 0.01) { P.sh = 0; burst(P.x, P.y, '#74b8ff', 14, 200); if (st.u.scale) foes().forEach((e) => { if (Math.hypot(e.x - P.x, e.y - P.y) < 130) strike(e, st.atk * 6, 'scale', 200); }); }
    }
    R.hp -= d; if (d >= 1) { P.flash = 0.12; txt(P.x, P.y - 34, '-' + num(d), '#ff5a4a', quiet ? 12 : 17); }
    if (!quiet) { shake = Math.max(shake, 4); G.snd('hurt'); }
    if (R.hp <= 0) {
      if (st.u.headless && !R.revived) { R.revived = true; R.hp = st.hp * 0.5; txt(P.x, P.y - 50, '부활', '#74b8ff', 26); G.buzz(60); W.en.forEach((e) => { if (e.aw) { e.stun = 1.2; e.wind = 0; e.act = ''; } }); } else {
        R.hp = 0; P.dead = 0.01; splat(P.x, P.y, 26, 'rgba(110,14,11,.6)'); stop = 0.25; shake = 12; G.onDying(by.n);
      }
    }
    return d;
  }
  // 적의 공격이 내게 닿았을 때
  function hitMe(e, d) {
    if (P.roll) return dodge(e); if (P.dash || P.ult || P.inv > 0) return;
    W.hits++; if (P.home > 0) P.home = 2; const big = d * (1 - st.red) > st.hp * 0.05; P.inv = big ? 0.5 : 0.12; if (big) { const q = at(e, P.x, P.y); P.kx = Math.cos(q) * 250; P.ky = Math.sin(q) * 250; } // 크게 맞으면 밀려나고 잠깐 무적이다
    if (e.k !== 'mob') G.tip('roll', '빠르게 밀면 구르기');
    const got = hurt(d, e); if (P.dead) return;
    if (e.tr.includes('vam')) e.hp = Math.min(e.max, e.hp + got * (e.k === 'mob' ? 1 : 1.5));
    if (e.tr.includes('psn')) { P.psn = Math.min(6, P.psn + 1); P.psnT = 1; P.psnBy = e; }
    if (st.thorn) {
      W.bolts.push({ k: 'ring', x: P.x, y: P.y, r: 78, t: 0, T: 0.22, col: '#ff9b45' });
      foes().forEach((o) => { if (Math.hypot(o.x - P.x, o.y - P.y) < 78 + o.r) { if (strike(o, st.atk * st.thorn, 'thorn', 60)) bleed(o, st.a.thornBleed); if (st.d.icethorn && o.hp > 0) ice(o, 1.2); } });
      if (st.d.stormthorn && e.hp > 0) zap(P.x, P.y - 12, e, st.a.bolt / 100);
      if (st.a.thornLs) heal(st.hp * st.a.thornLs / 100);
    }
    if (st.u.echo && W.t - (P.eT || -9) > 0.7) { P.eT = W.t; for (let i = 0; i < 8; i++) fling('wave', P.a + i * TAU / 8, { r: 18 * wide(), v: 380, T: 0.5, dmg: 0.8 }); G.snd('crit'); }
  }
  // 구르기: 그쪽으로 한 번 굴러 나간다. 센 적의 공격을 굴러서 피하면 시간이 느려지고 필살기가 찬다
  function roll(a) {
    if (!P || P.dead || P.ult || P.dash || P.roll || P.rc > 0 || !G.run() || G.paused()) return;
    P.roll = { t: ROLL.t, a }; P.rc = ROLL.cd; P.a = a; inp.idle = 0; G.snd('roll'); for (let i = 0; i < 7; i++) W.parts.push({ x: P.x + rnd(-8, 8), y: P.y + rnd(0, 8), vx: -Math.cos(a) * rnd(30, 120) + rnd(-30, 30), vy: -Math.sin(a) * rnd(30, 120) - rnd(0, 30), t: 0, T: rnd(0.25, 0.45), col: '#8d8378', z: rnd(2, 5) });
  }
  function dodge(e) {
    if (P.roll.ok) return; P.roll.ok = true; const m = e.k === 'mob'; slow = Math.max(slow, m ? 0.12 : 0.32); charge(m ? ROLL.gain / 3 : ROLL.gain); txt(P.x, P.y - 54, '회피', '#9fe8ff', m ? 18 : 24); for (let i = 0; i < (m ? 1 : 2); i++) W.bolts.push({ k: 'ring', x: P.x, y: P.y - 6, r: 46 + i * 34, t: -i * 0.06, T: 0.4, col: '#9fe8ff' }); G.snd('dodge'); G.buzz(20);
  }
  // 맞기 직전에 걸어서 비켜섰다: 필살기가 조금 차고, 다음 공격이 바로 세 번째 공격으로 나간다
  function graze(e) {
    const m = e.k === 'mob'; if (P.dead || P.inv > 0 || P.roll || P.dash || P.ult || W.t - (P.gT || -9) < (m ? 1.2 : 0.6)) return; P.gT = W.t; charge(m ? 2 : 6); P.n += FIN.n - 1 - P.n % FIN.n; P.cd = Math.min(P.cd, 0.05);
    W.bolts.push({ k: 'ring', x: P.x, y: P.y - 6, r: m ? 30 : 48, t: 0, T: 0.3, col: '#ffe28a' }); if (!m) { txt(P.x, P.y - 54, '간발', '#ffe28a', 20); slow = Math.max(slow, 0.1); G.snd('dodge'); G.buzz(12); }
  }
  const wt = () => { const w = G.run().eq.w; return (w && w.t) || 'sword'; };
  const wide = () => 1 + st.a.wide / 100;
  const reach = () => ({ sword: 60, dagger: 50, axe: 64, mace: 62, spear: 100, scythe: 74, bow: 215, staff: 190 })[wt()] * (wt() === 'staff' ? 1 : wide());
  const near2 = (x, y, r) => foes().filter((e) => Math.hypot(e.x - x, e.y - y) < r + e.r);
  // 공격이 닿을 때마다 장비 옵션이 붙는다
  function ice(e, t) { stun(e, t); if (e.stun > 0) e.ice = Math.min(t, e.stun); }
  function boltHit(e, k) { const a = st.a; strike(e, st.atk * k * (1 + a.boltDmg / 100) * (st.u.eye ? 1 + 0.2 * e.bl : 1), 'bolt'); bleed(e, a.boltBleed); if (chance(a.boltStun)) stun(e, 1); }
  function zap(x, y, e, k) { W.bolts.push({ k: 'bolt', x, y, x2: e.x, y2: e.y - 8, t: 0, T: 0.2, col: '#ffd84a' }); boltHit(e, k); G.snd('bolt'); }
  function proc(e) { const a = st.a; if (chance(a.bleed)) bleed(e, 1); if (chance(a.frost)) ice(e, 1.3); if (st.wt.stun && chance(st.wt.stun)) stun(e, 0.8); }
  function fling(k, a, o) { if (W.kn.length < 90) W.kn.push(Object.assign({ k, x: P.x, y: P.y - 6, a, t: 0, T: 0.55, v: 420, r: 8, dmg: 0.9, kind: 'skill', pierce: true, hit: [] }, o)); }
  function blast(x, y, r, v, kind, col) { W.bolts.push({ k: 'ring', x, y, r, t: 0, T: 0.25, col }); burst(x, y, col, 8, r * 4); smash(x, y, r); near2(x, y, r).forEach((e) => { if (strike(e, v, kind, 60) && kind !== 'corpse') proc(e); }); }
  // 잠든 타락자는 휘두른 칼이나 번개에 휩쓸려 깨지 않는다
  const foes = () => W.en.filter((e) => e.hp > 0 && (e.aw || (e.k !== 'ghost' && e.k !== 'mine')) && (!W.pen || within(e))); // 불길 밖에서 구경하는 것은 맞지 않는다
  function aim(r) { let t = null, b = r; foes().forEach((e) => { const d = Math.hypot(e.x - P.x, e.y - P.y) - e.r; if (d < b) { b = d; t = e; } }); return t; }
  const coolT = () => WSK[wt()][1] * (st.u.crown ? 0.5 : 1);
  function skill() {
    if (P.dead || P.sk > 0 || !G.run()) return;
    const w = wt(), t = aim(240), m = wide(); P.fin = false; P.sk = coolT(); if (t) P.a = Math.atan2(t.y - P.y, t.x - P.x);
    if (w === 'sword') { P.dash = { t: 0.24, a: P.a, hit: [] }; P.sw = 1; P.swA = P.a; }
    if (w === 'dagger') for (let i = -5; i <= 5; i++) fling('knife', P.a + i * 0.15);
    if (w === 'axe') { P.spin = 2; P.spinT = 0; }
    if (w === 'mace') { shake = 11; blast(P.x, P.y, 135 * m, st.atk * 2.4, 'skill', '#ffe9a8'); near2(P.x, P.y, 135 * m).forEach((e) => stun(e, 1.5)); }
    if (w === 'spear') { fling('lance', P.a, { r: 30 * m, v: 620, T: 0.5, dmg: 3 }); shake = 6; }
    if (w === 'scythe') { W.bolts.push({ k: 'ring', x: P.x, y: P.y, r: 175 * m, t: 0, T: 0.4, col: '#c78bff' }); near2(P.x, P.y, 175 * m).forEach((e) => { if (strike(e, st.atk * 2, 'skill', -420)) proc(e); }); }
    if (w === 'bow') { const x = t ? t.x : P.x, y = t ? t.y : P.y - 90; for (let i = 0; i < 12; i++) W.met.push({ x: x + rnd(-80, 80), y: y + rnd(-80, 80), t: -i * 0.09, T: 0.3, r: 34 * m, dmg: 0.9, arrow: true }); }
    if (w === 'staff') for (let i = 0; i < 10; i++) fling('fire', i * TAU / 10, { T: 0.6, v: 260, dmg: 1, pierce: false });
    G.snd('crit'); G.buzz(25);
  }
  // 필살기: 적을 잡을수록 차오르고, 가득 차면 한 번에 쏟아 낸다
  function charge(v) { const R = G.run(), was = R.ult || 0; if (P.ult || P.dead || was >= 100) return; R.ult = Math.min(100, was + v); if (R.ult >= 100) { G.snd('ready'); G.buzz(30); } }
  function ult() {
    const R = G.run(); if (!R || P.dead || P.ult || P.dash || (R.ult || 0) < 100) return; const w = wt(), t = aim(260);
    R.ult = 0; P.ult = { w, t: 0, n: 0, x: P.x, y: P.y }; P.spin = 0; P.fin = false; if (t) P.a = Math.atan2(t.y - P.y, t.x - P.x); W.cut = { t: 0, T: calm ? 0.2 : 0.6, n: ULT[w][0] }; stop = W.cut.T; shake = 0; G.snd('ult'); G.buzz([30, 40, 90]);
  }
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function ultStep(dt) {
    const U = P.ult; if (!U) return; const w = U.w, m = wide(), v = st.atk, T = ULT[w][1]; U.t += dt;
    const beat = (gap, n, fn) => { while (U.n < n && U.t >= U.n * gap) fn(U.n++); };
    const prey = (r) => { const l = foes().filter((e) => Math.hypot(e.x - U.x, e.y - U.y) < r + e.r); return l.length ? pick(l) : null; };
    const spot = (r, j) => { const e = prey(r), q = rnd(0, TAU), d = rnd(40, r * 0.8); return e ? { x: e.x + rnd(-j, j), y: e.y + rnd(-j, j) } : { x: P.x + Math.cos(q) * d, y: P.y + Math.sin(q) * d }; };
    if (w !== 'sword') { U.x = P.x; U.y = P.y; }
    if (w === 'sword') beat(0.085, 16, () => { // 적 사이를 옮겨 다니며 벤다
      const e = prey(270), q = rnd(0, TAU), x = P.x, y = P.y; if (e) { P.x = e.x + Math.cos(q) * (e.r + 24); P.y = e.y + Math.sin(q) * (e.r + 24); fit(P); P.a = P.swA = Math.atan2(e.y - P.y, e.x - P.x); } P.sw = 1; P.side *= -1;
      W.bolts.push({ k: 'cut', x, y: y - 8, x2: P.x, y2: P.y - 8, t: 0, T: 0.3, col: '#ffce7a' }); near2(P.x, P.y, 74 * m).forEach((o) => { if (strike(o, v * 1.5, 'skill', 20)) proc(o); }); smash(P.x, P.y, 74); G.snd('crit');
    });
    if (w === 'dagger') beat(0.1, 17, (i) => { for (let k = 0; k < 9; k++) fling('knife', i * 0.27 + k * TAU / 9, { dmg: 0.8, v: 520, T: 0.6 }); G.snd('hit'); });
    if (w === 'axe') {
      P.sw = 0.5 + (U.t * 3) % 0.5; P.swA += dt * 26; near2(P.x, P.y, 240 * m).forEach((e) => { if (e.k === 'boss') return; const q = Math.atan2(P.y - e.y, P.x - e.x); e.kx += Math.cos(q) * 1100 * dt; e.ky += Math.sin(q) * 1100 * dt; });
      beat(0.17, 17, () => { shake = Math.max(shake, 4); blast(P.x, P.y, 150 * m, v * 0.85, 'skill', '#ff5a3a'); G.snd('crit'); });
    }
    if (w === 'mace') beat(0.27, 4, (i) => { const r = (95 + 80 * i) * m; shake = 15; G.snd('kill'); G.buzz(40); blast(P.x, P.y, r, v * (3.6 - i * 0.5), 'skill', '#ffe9a8'); near2(P.x, P.y, r).forEach((e) => stun(e, 1.6)); for (let k = 0; k < 12; k++) { const q = k * TAU / 12 + i * 0.3; burst(P.x + Math.cos(q) * r * 0.9, P.y + Math.sin(q) * r * 0.9, '#c9a24a', 2, 120); } });
    if (w === 'spear') beat(0.075, 16, () => { const q = spot(310, 14); W.met.push({ x: q.x, y: q.y, t: 0, T: 0.26, r: 54 * m, dmg: 2.1, arrow: true, lance: true }); });
    if (w === 'scythe') {
      if (U.t < 0.6) { near2(P.x, P.y, 340 * m).forEach((e) => { if (e.k === 'boss') return; const q = Math.atan2(P.y - e.y, P.x - e.x); e.kx += Math.cos(q) * 2600 * dt; e.ky += Math.sin(q) * 2600 * dt; e.stun = Math.max(e.stun, 0.2); }); for (let i = 0; i < 3 && W.parts.length < 210; i++) { const q = rnd(0, TAU), r = rnd(150, 300); W.parts.push({ x: P.x + Math.cos(q) * r, y: P.y + Math.sin(q) * r, vx: -Math.cos(q + 0.5) * r * 4, vy: -Math.sin(q + 0.5) * r * 4, t: 0, T: 0.4, col: '#c78bff', z: rnd(2, 4.5) }); } } else beat(0, 1, () => {
        for (let i = 0; i < 3; i++) W.bolts.push({ k: 'ring', x: P.x, y: P.y, r: (150 + i * 50) * m, t: -i * 0.05, T: 0.5, col: i === 1 ? '#fff' : '#c78bff' }); P.sw = 1; P.swA = P.a; shake = 16; stop = Math.max(stop, 0.08); let n = 0; near2(P.x, P.y, 240 * m).forEach((e) => { n++; if (strike(e, v * 7, 'skill', 240)) proc(e); }); smash(P.x, P.y, 240); if (n) { heal(st.hp * 0.3); txt(P.x, P.y - 40, '+' + num(st.hp * 0.3), '#8fe08a', 22); } G.snd('kill');
      });
    }
    if (w === 'bow') beat(0.038, 58, () => { const q = spot(330, 30); W.met.push({ x: q.x, y: q.y, t: 0, T: 0.28, r: 36 * m, dmg: 0.95, arrow: true }); });
    if (w === 'staff') beat(0.2, 7, () => { const q = spot(290, 22); W.met.push({ x: q.x, y: q.y, t: 0, T: 0.5, r: 112 * m, dmg: 2.6 }); });
    if (U.t < T) return;
    if (w === 'sword') { P.x = U.x; P.y = U.y; fit(P); blast(P.x, P.y, 210 * m, v * 4.5, 'skill', '#ffe9a8'); W.bolts.push({ k: 'ring', x: P.x, y: P.y, r: 240 * m, t: -0.06, T: 0.5, col: '#ffce7a' }); shake = 15; stop = Math.max(stop, 0.06); G.snd('kill'); }
    P.ult = null;
  }
  function gearStep(dt) {
    const a = st.a; P.sk = Math.max(0, P.sk - dt); ultStep(dt);
    if (combo.n && (combo.t -= dt) <= 0) combo.n = 0;
    if (combo.nova) { combo.nova = 0; shake = 9; blast(P.x, P.y, 150, st.atk * 2.5, 'skill', '#ff8a3a'); }
    if (buff) { buff.t -= dt; if (buff.k === 'storm' && (buff.c -= dt) <= 0) { buff.c = 0.45; const l = foes().filter((e) => Math.hypot(e.x - P.x, e.y - P.y) < 230); if (l.length) { const e = pick(l); W.bolts.push({ k: 'bolt', x: e.x + rnd(-30, 30), y: e.y - 230, x2: e.x, y2: e.y - 8, t: 0, T: 0.2, col: '#ffd84a' }); boltHit(e, 1.5); G.snd('bolt'); } } if (buff.t <= 0) buff = null; }
    if (P.dash) {
      const D = P.dash; D.t -= dt; P.x += Math.cos(D.a) * 720 * dt; P.y += Math.sin(D.a) * 720 * dt; fit(P); burst(P.x, P.y, '#e9e4dc', 2, 50);
      near2(P.x, P.y, 36 * wide()).forEach((e) => { if (!D.hit.includes(e)) { D.hit.push(e); if (strike(e, st.atk * 2.2, 'skill', 90)) proc(e); } });
      if (D.t <= 0) P.dash = null;
    }
    if (P.spin > 0) {
      P.spin -= dt; P.spinT -= dt; P.sw = 0.5 + (P.spin * 3) % 0.5; P.swA += dt * 20;
      if (P.spinT <= 0) { P.spinT = 0.2; blast(P.x, P.y, 84 * wide(), st.atk * 0.55, 'skill', '#ffe9a8'); }
    }
    if (P.tw > 0) { P.tw -= dt; if (P.tw <= 0) { const t = aim(reach()); if (t) attack(t); } }
    W.kn = W.kn.filter((k) => {
      k.t += dt; k.x += Math.cos(k.a) * k.v * dt; k.y += Math.sin(k.a) * k.v * dt;
      for (const e of near2(k.x, k.y, k.r)) {
        if (k.hit.includes(e)) continue; k.hit.push(e);
        if (k.k === 'fire') { blast(k.x, k.y, (st.u.sun ? 96 : 48) * wide() * (k.big || 1), st.atk * k.dmg, k.kind, '#ff8a3a'); return false; }
        if (strike(e, st.atk * k.dmg, k.kind, 25)) proc(e); if (k.k === 'wave' && st.d.frostwave && e.hp > 0 && chance(45)) ice(e, 1.1); if (!k.pierce) return false;
      }
      return k.t < k.T;
    });
    if (a.orbit) { P.oa += dt * 3.4; for (let i = 0; i < a.orbit; i++) { const q = P.oa + i * TAU / a.orbit, r = 54 * wide(); near2(P.x + Math.cos(q) * r, P.y + Math.sin(q) * r, 10).forEach((e) => { if (W.t - (e.oT || -9) > 0.4) { e.oT = W.t; if (strike(e, st.atk * 0.4, 'skill', 20)) proc(e); if (st.d.zapblade && chance(40)) { const o = foes().find((q2) => q2 !== e && Math.hypot(q2.x - e.x, q2.y - e.y) < 130); if (o) zap(e.x, e.y - 8, o, a.bolt / 100 * 0.6); else if (e.hp > 0) zap(P.x, P.y - 12, e, a.bolt / 100 * 0.6); } } }); if (st.d.fireblade && W.fire.length < 70 && chance(9)) W.fire.push({ x: P.x + Math.cos(q) * r, y: P.y + Math.sin(q) * r, t: 0.6 }); } }
    if (a.trail) {
      P.fT -= dt; if (P.mv && P.fT <= 0) { P.fT = 0.14; W.fire.push({ x: P.x, y: P.y + 6, t: 0 }); }
      P.fH -= dt; if (P.fH <= 0 && W.fire.length) { P.fH = 0.4; foes().forEach((e) => { if (W.fire.some((q) => Math.hypot(q.x - e.x, q.y - e.y) < 15 + e.r)) strike(e, st.atk * a.trail / 100, 'skill'); }); }
    }
    W.fire = W.fire.filter((q) => (q.t += dt) < 2);
    if (a.meteor) { P.mT -= dt; if (P.mT <= 0) { const t = aim(230); if (t) { P.mT = 4; W.met.push({ x: t.x, y: t.y, t: 0, T: 0.5, r: 64 * wide(), dmg: a.meteor / 100 }); } } }
    const land = []; W.met = W.met.filter((q) => { q.t += dt; if (q.t < q.T) return true; land.push(q); return false; });
    land.forEach((q) => { blast(q.x, q.y, q.r, st.atk * q.dmg, 'skill', q.arrow ? '#e9e4dc' : st.d.icemeteor ? '#9fdcff' : '#ff8a3a'); if (!q.arrow && st.d.icemeteor) near2(q.x, q.y, q.r).forEach((e) => ice(e, 1.6)); if (!q.arrow) shake = Math.max(shake, 5); });
    const cs = W.corpse; W.corpse = []; cs.forEach((q) => { if ((q.t -= dt) > 0) W.corpse.push(q); else { blast(q.x, q.y, 56 * wide(), st.atk * a.corpse / 100, 'corpse', '#c02a1e'); if (st.d.bloodburst) near2(q.x, q.y, 56 * wide()).forEach((e) => bleed(e, 3)); } });
  }
  function swing(t) { attack(t); if (chance(st.a.twin)) P.tw = 0.13; }
  function attack(t) {
    const a = st.a, w = wt(), fin = ++P.n % FIN.n === 0, R = reach() * (fin ? FIN.r : 1), big = fin ? FIN.dmg : 1, v = st.atk * st.wt.mul * big; P.fin = fin; P.a = P.swA = Math.atan2(t.y - P.y, t.x - P.x); P.sw = 1; P.side *= -1; smash(P.x, P.y, Math.min(R, 100) * 0.8);
    const inR = (e, r) => Math.hypot(e.x - P.x, e.y - P.y) < r + e.r;
    const off = (e, b) => { let q = Math.atan2(e.y - P.y, e.x - P.x) - (b == null ? P.a : b); while (q > Math.PI) q -= TAU; while (q < -Math.PI) q += TAU; return Math.abs(q); };
    let hit = [];
    if (w === 'axe' || (w === 'scythe' && st.u.reaper)) hit = foes().filter((e) => inR(e, R));
    else if (w === 'mace') { const x = P.x + Math.cos(P.a) * 34, y = P.y + Math.sin(P.a) * 34, r = 48 * wide() * (fin ? 1.5 : 1); hit = near2(x, y, r); W.bolts.push({ k: 'ring', x, y, r, t: 0, T: fin ? 0.34 : 0.25, col: fin ? '#ffe9a8' : '#e9e4dc' }); if (fin) { W.bolts.push({ k: 'ring', x, y, r: r * 0.66, t: -0.05, T: 0.3, col: '#fff' }); burst(x, y + 6, '#a89a84', 12, 200); } shake = Math.max(shake, 2.5); }
    else if (w === 'dagger') hit = foes().filter((e) => e === t || (inR(e, R + 12) && off(e) < (fin ? 0.62 : 0.35)));
    else if (w === 'spear') { const as = st.u.trident ? [P.a, P.a - 0.5, P.a + 0.5] : [P.a]; hit = foes().filter((e) => e === t || (inR(e, R) && as.some((q) => off(e, q) < 0.2))); }
    else if (w === 'scythe') hit = foes().filter((e) => e === t || (inR(e, R) && off(e) < (fin ? 4 : 1.5)));
    else if (w === 'bow') { const n = st.u.volley ? 2 : 0; for (let i = -n; i <= n; i++) fling('arrow', P.a + i * 0.17, { v: fin ? 680 : 560, T: 0.45 * wide(), r: (fin ? 14 : 8) * wide(), dmg: st.wt.mul * big, kind: 'atk', pierce: fin }); }
    else if (w === 'staff') fling('fire', P.a, { v: 330, T: 0.7, dmg: st.wt.mul * big, kind: 'atk', pierce: false, big: fin ? 1.6 : 1 });
    else hit = foes().filter((e) => e === t || (inR(e, R) && off(e) < (fin ? 1.9 : 1.05)));
    const kb = ({ mace: 190, axe: 110, dagger: 25, spear: 60, scythe: -70 }[w] || 70) * (fin ? FIN.kb : 1);
    if (fin && hit.length) { shake = Math.max(shake, 5); if (W.t - W.stopT > 0.35) { W.stopT = W.t; stop = Math.max(stop, 0.05); } }
    hit.forEach((e) => { if (strike(e, v, 'atk', kb)) proc(e); });
    if (st.u.bell && P.n % 3 === 0) hit.forEach((e) => stun(e, 1));
    if (a.wave) for (let i = 0; i < (st.d.cross ? 4 : 1); i++) fling('wave', P.a + i * TAU / 4, { r: 20 * wide() * (st.d.bigwave ? 1.7 : 1), v: 380, T: st.d.bigwave ? 0.65 : 0.5, dmg: a.wave / 100 * (st.d.bigwave ? 1.4 : 1) });
    G.snd('atk', { w, n: hit.length, fin });
    if (a.bolt && P.n % st.every === 0 && !P.dead) {
      // 번개는 가까운 적 다섯에게 이어진다
      let fx2 = P.x, fy = P.y - 20; const left = foes().filter((e) => Math.hypot(e.x - P.x, e.y - P.y) < 240);
      for (let i = 0; i < 5 && left.length; i++) {
        left.sort((p, q) => Math.hypot(p.x - fx2, p.y - fy) - Math.hypot(q.x - fx2, q.y - fy)); const e = left.shift(); if (i && Math.hypot(e.x - fx2, e.y - fy) > 150) break;
        W.bolts.push({ k: 'bolt', x: fx2, y: fy, x2: e.x, y2: e.y - 8, t: 0, T: 0.2, col: '#ffd84a' }); fx2 = e.x; fy = e.y - 8;
        boltHit(e, a.bolt / 100);
      }
      G.snd('bolt');
    }
  }
  function stun(e, t) { const top = e.k === 'boss' || e.lord; if (e.box) return; if (top) { if (W.t < (e.sIm || 0) || e.end === 1 || (e.act && e.act !== 'hit')) return; e.sIm = W.t + 5; } e.stun = Math.max(e.stun, top ? t * 0.35 : t); e.wind = 0; e.act = ''; e.z = 0; }

  /* ---------- 적 ---------- */
  // 졸개가 한꺼번에 덤비는 수를 묶고, 사이를 조금씩 띄운다. 차례가 오면 true
  function turn(e) { if (e.k !== 'mob') return true; if (W.tkT > 0 || W.tk >= Math.min(7, 3 + Math.floor(W.f / 8)) + (W.rage ? 2 : 0)) return false; W.tk++; W.tkT = 0.14; return true; }
  const ahead = (t) => ({ x: clamp(P.x + P.vx * t, 30, W.w - 30), y: clamp(P.y + P.vy * t, 50, W.h - 30) }); // 내가 가던 대로면 t초 뒤에 있을 자리
  const later = (e, t, f) => W.later.push({ e, t, f }); // t초 뒤에 할 일. 그 전에 쓰러지거나 기절하면 없던 일이 된다
  // 곧게 덤비기: t초 동안 길을 보여 주고 달려든다. o: { len 거리, v 빠르기, dm 피해 배수, rush 들이받기, ram 벽에는 안 뻗고 기둥에만 뻗는다 }
  function lineUp(e, dx, dy, t, o = {}) { const len = o.len || 215 + e.r; e.lo = o; e.a = e.da = Math.atan2(dy, dx); if (e.sd != null) e.sd = e.da; e.act = 'line'; e.wind = t; W.zones.push({ k: 'l', x: e.x, y: e.y, a: e.da, len: len + e.r, wd: e.r + 5, t: 0, T: t, dmg: 0, by: e, own: true, fol: true }); return true; }
  // 특성마다 다른 공격. 시작했으면 true
  const MOVE = {
    '': (e, d, dx, dy) => d > 36 && d < 138 && turn(e) && lineUp(e, dx, dy, 0.62 - Math.min(0.12, W.f * 0.006), { len: 126, v: 620, dm: 1.35 }), // 뿔을 세우고 짧게 내지른다
    eva: (e, d) => { if (d < 36 || d > 185 || !turn(e)) return false; const q = ahead(0.3); e.act = 'leap'; e.wind = 0.74; e.air = false; e.tx = q.x; e.ty = q.y; hole(e, q.x, q.y, e.r + 15, 0, 0.74, 1.3, { own: true }); return true; }, // 뛰어올라 덮친다
    vam: (e, d, dx, dy) => d < 180 && turn(e) && lineUp(e, dx, dy, 0.55, { len: 175, v: 640, dm: 1.2 }), // 맴돌다가 문다
    def: (e, d, dx, dy) => d < 92 && turn(e) && lineUp(e, dx, dy, 0.55, { len: 74, v: 380, dm: 1.3 }), // 방패로 민다. 밀고 나면 빈틈이 난다
    big: (e, d, dx, dy) => { if (d > 84) return d < 290 && turn(e) && lineUp(e, dx, dy, 0.85, { len: 330, v: 450, dm: 1.7, rush: true }); if (!turn(e)) return false; e.act = 'slam'; e.wind = 1; hole(e, P.x, P.y, 50, 0, 1, 1.3, { own: true }); return true; }, // 들이받는다. 벽이나 기둥에 박으면 뻗는다
    psn: (e, d) => { if (d > 245 || !turn(e)) return false; const q = ahead(0.35), el = e.k === 'elite'; e.act = 'spit'; e.wind = 0.4; for (let i = 0; i < (el ? 3 : 1); i++) hole(e, q.x + (i ? rnd(-75, 75) : 0), q.y + (i ? rnd(-75, 75) : 0), el ? 42 : 35, -i * 0.18, 1.05, 0.9, { lob: [e.x, e.y - 18], pool: 3.4 }); return true; }, // 던진 자리에 웅덩이가 남는다
    ref: (e, d) => { if (d > 74 || !turn(e)) return false; e.act = 'curl'; e.wind = 0.78; hole(e, e.x, e.y, e.r + 54, 0, 0.75, 1.3, { own: true, fol: true, spike: true }); return true; }, // 웅크렸다가 가시를 쏟는다
    reg: (e, d) => { // 쓰러진 것을 일으키고 다친 것을 고친다
      if (d > 340) return false; const l = W.fell.filter((q) => W.t - q.t < 8 && Math.hypot(q.x - e.x, q.y - e.y) < 240).slice(-2); if (!l.length && !sick(e).length) { e.cd = 0.5; return false; }
      e.act = 'pray'; e.wind = 1.15; e.pr = l; G.snd('pray'); return true;
    },
    boom: (e, d) => { if (d > 46) return false; e.act = 'boom'; e.wind = 0.56; hole(e, e.x, e.y, e.r + 46, 0, 0.53, 1.6, { own: true, fol: true, blow: 1 }); return true; },
  };
  const sick = (e) => W.en.filter((o) => o !== e && !o.gone && o.aw && !o.box && o.hp < o.max * 0.8 && Math.hypot(o.x - e.x, o.y - e.y) < 190);
  function raise(e) {
    (e.pr || []).forEach((q) => { const i = W.fell.indexOf(q); if (i < 0) return; W.fell.splice(i, 1); const o = foe('mob', q.n, q.tr, W.f, q.x, q.y, e.pack); o.hp *= 0.6; o.call = o.aw = true; o.stun = 0.5; fit(o); W.en.push(o); burst(o.x, o.y, '#8fe08a', 10, 170); W.bolts.push({ k: 'ring', x: o.x, y: o.y, r: 34, t: 0, T: 0.35, col: '#8fe08a' }); });
    sick(e).slice(0, 5).forEach((o) => { o.hp = Math.min(o.max, o.hp + o.max * (o.k === 'mob' ? 0.4 : 0.1)); W.bolts.push({ k: 'cut', x: e.x, y: e.y - 16, x2: o.x, y2: o.y - 8, t: 0, T: 0.3, col: '#8fe08a' }); });
  }
  // 들이받다가 벽이나 기둥에 박았다. 한동안 뻗어서 크게 다친다
  function crash(e, p) {
    const top = e.k === 'boss' || e.lord; e.act = ''; e.wind = 0; e.again = 0; e.cd = e.every; e.pt = 0.5; e.stun = e.daze = top ? 2.7 : e.k === 'elite' ? 2 : 2.3; const x = e.x + Math.cos(e.da) * e.r, y = e.y + Math.sin(e.da) * e.r;
    if (p && top && p.s !== 'head') { W.pil.splice(W.pil.indexOf(p), 1); burst(p.x, p.y - 10, '#a89a84', 30, 300); for (let i = 0; i < 8; i++) splat(p.x + rnd(-20, 20), p.y + rnd(-14, 14), 2, 'rgba(120,110,96,.5)'); } else burst(x, y - 8, '#a89a84', 14, 220); // 파수꾼과 보스는 기둥을 부순다
    W.bolts.push({ k: 'star', x, y: y - 10, r: top ? 70 : 44, a: rnd(0, TAU), t: 0, T: 0.25, col: '#ffe9a8' }); txt(e.x, e.y - e.r * 2.6, '기절', '#ffd84a', top ? 28 : 18); shake = Math.max(shake, top ? 8 : 4); if (top) { stop = Math.max(stop, 0.1); G.buzz(50); } G.snd('crash');
  }
  function foeStep(e, dt) {
    if (e.flash > 0) e.flash -= dt;
    if (e.box) { if ((e.box -= dt) <= 0 && !P.dead) { e.gone = true; burst(e.x, e.y - 8, '#7a6a58', 16, 220); G.snd('urn'); for (let i = 0; i < 3; i++) { const m = ZONES[W.zi].m.find((v) => v[1] === '') || ZONES[W.zi].m[0], o = foe('mob', m[0], m[1] ? [m[1]] : [], W.f, e.x + Math.cos(i * 2.1) * 22, e.y + Math.sin(i * 2.1) * 22, 0); o.aw = o.call = o.in = true; o.stun = 0.5; fit(o); W.en.push(o); } } return; } // 관: 때맞춰 부수지 않으면 열린다
    if (e.bl && !P.dead) { e.blT -= dt; e.tick -= dt; if (e.tick <= 0) { e.tick += 0.5; const b = e.bl * bleedHit(e) * 0.5; e.hp = Math.max(e.hp - b, least(e)); txt(e.x, e.y - e.r - 6, num(b), '#ff5a4a', 12); burst(e.x, e.y, '#a81c16', 2, 60); if (chance(25)) splat(e.x, e.y, 2, 'rgba(96,12,10,.5)'); if (e.hp <= 0) return kill(e); } if (e.blT <= 0) e.bl = 0; }
    e.x += e.kx * dt; e.y += e.ky * dt; e.kx *= Math.max(0, 1 - 9 * dt); e.ky *= Math.max(0, 1 - 9 * dt);
    const dx = P.x - e.x, dy = P.y - e.y, d = Math.hypot(dx, dy) || 1, mob = (e.k === 'mob' || e.k === 'elite') && !e.lord, t = mob ? (e.tr[0] || '') : null; // t: 싸우는 법이 갈리는 특성. 보스와 파수꾼과 타락자는 null
    if (W.pen && !within(e)) { if (!e.aw) return; if (e.stun > 0) { e.stun -= dt; if (e.daze > 0) e.daze = Math.max(0, e.stun); } e.ph += dt * 3; e.a = Math.atan2(dy, dx); return fit(e); } // 둘러서서 구경한다
    if ((e.k === 'boss' && !e.rg && e.hp < e.max * 0.5) || (e.lord && !e.rg && e.hp < e.max * 0.45)) {
      const boss = e.k === 'boss'; e.rg = true; e.daze = e.stun = 0; e.wind = 0; e.act = ''; e.again = 0; e.fly = null; e.z = 0; e.cd = 0.9; e.pt = 0.7; e.step = boss ? 3 : -1; W.shots = W.shots.filter((s) => s.by !== e); W.later = []; W.zones = W.zones.filter((z) => z.by !== e); W.bolts.push({ k: 'ring', x: e.x, y: e.y, r: 210, t: 0, T: 0.8, col: '#ff4a2a' }); burst(e.x, e.y, '#ff4a2a', 40, 320); if (boss) say(SAYS[W.zi].rage); shake = boss ? 12 : 7; stop = 0.15; G.snd('rage'); G.buzz(80);
    }
    if (e.k === 'boss' && e.rg && !e.end && e.hp < e.max * 0.2 && !P.dead) { // 마지막 발악
      e.end = 1; e.last = LAST[W.zi].slice(); e.daze = e.stun = e.tired = 0; e.wind = 0; e.act = ''; e.again = 0; e.fly = null; e.z = 0; e.cd = 0.8; W.later = []; W.shots = W.shots.filter((s) => s.by !== e); W.zones = W.zones.filter((z) => z.by !== e); title('최후의 발악', e.n, '#ff5a4a'); W.sayT = -9; say(SAYS[W.zi].last, 2.8);
      for (let i = 0; i < 3; i++) W.bolts.push({ k: 'ring', x: e.x, y: e.y, r: 120 + i * 90, t: -i * 0.1, T: 0.8, col: i % 2 ? '#ffce5a' : '#ff4a2a' }); burst(e.x, e.y - 10, '#ff4a2a', 50, 360); shake = 14; stop = 0.25; G.snd('rage'); G.buzz([60, 40, 100]);
    }
    if (!e.aw) { e.ph += dt * 3; if (!P.dead && d < (e.k === 'boss' ? 300 : e.k === 'ghost' || e.k === 'mine' ? 105 : 165)) wake(e); return; }
    if (e.ice > 0) e.ice -= dt;
    if (e.gb > 0) e.gb -= dt;
    if (e.stun > 0) { e.stun -= dt; e.act = ''; e.wind = 0; e.again = 0; e.z = 0; e.fly = null; if (e.daze > 0) e.daze = Math.max(0, e.stun); fit(e); return; }
    if (e.tr.includes('reg') && !mob) e.hp = Math.min(e.max, e.hp + e.max * (e.k === 'boss' ? 0.004 : 0.03) * dt);
    if (e.k === 'imp') return impStep(e, dt, dx, dy, d);
    e.cd -= dt; if (e.mod) modStep(e, d, dt); if (e.fm && !P.dead) { aura(e, dt); if (P.dead) return; }
    if (e.act === 'dash') {
      const o = e.lo || {}, v = o.v || 430, x0 = e.x + Math.cos(e.da) * v * dt, y0 = e.y + Math.sin(e.da) * v * dt; e.x = x0; e.y = y0; e.wind -= dt; e.ph += dt * 9; fit(e);
      if (!e.dh && Math.hypot(P.x - e.x, P.y - e.y) < e.r + P.r + 24) e.nr = true; if (!e.dh && Math.hypot(P.x - e.x, P.y - e.y) < e.r + P.r + 6) { e.dh = true; hitMe(e, e.atk * (o.dm || 1.4)); if (e.gone) return; }
      if (o.rush) {
        W.en.forEach((q) => { if (q === e || q.gone || !q.aw || q.box || q.lord || q.k === 'boss' || e.rh.includes(q) || Math.hypot(q.x - e.x, q.y - e.y) > e.r + q.r + 5) return; e.rh.push(q); const s = turnTo(e.da, at(e, q.x, q.y)) > 0 ? 1 : -1, w = q.max * (q.k === 'mob' ? 0.55 : 0.08); q.kx += Math.cos(e.da + s) * 420; q.ky += Math.sin(e.da + s) * 420; q.stun = Math.max(q.stun, 0.5); q.wind = 0; q.act = ''; q.hp -= w; q.flash = 0.09; txt(q.x, q.y - q.r - 14, num(w), '#ffb45a', 15); if (q.hp <= 0) kill(q); }); // 제 편도 친다
        const p = W.pil.find((q) => Math.hypot(q.x - x0, q.y - y0) < q.r + e.r * 0.72), cu = Math.cos(e.da), su = Math.sin(e.da), wall = !o.ram && ((cu < -0.15 && x0 < 18 + e.r) || (cu > 0.15 && x0 > W.w - 18 - e.r) || (su < -0.15 && y0 < 36 + e.r) || (su > 0.15 && y0 > W.h - 18 - e.r)); if (p || wall) { if (e.nr && !e.dh) graze(e); return crash(e, p); }
      }
      if (e.wind <= 0) {
        if (e.nr && !e.dh) graze(e); e.act = ''; e.cd = e.every * rnd(0.85, 1.3); if (e.again > 0 && !P.dead) { e.again--; lineUp(e, P.x - e.x, P.y - e.y, (o.ram ? 0.52 : 0.36) * (e.rg ? 0.82 : 1), o); return; }
        e.pt = e.rg ? 0.8 : 1.3; e.tired = t === '' ? 0.5 : t === 'big' ? 0.7 : e.lord ? 0.8 : 0; if (t === 'def') e.gb = 0.9; // 덤비고 난 뒤의 빈틈
      } return;
    }
    if (e.tired > 0) { e.tired -= dt; fit(e); return; }
    if (e.wind > 0) {
      if (e.fly) { const o = e.fly, u = clamp(o.z.t / o.z.T, 0, 1), k = u * u * (3 - 2 * u); e.x = o.x + (o.z.x - o.x) * k; e.y = o.y + (o.z.y - o.y) * k; e.z = Math.sin(u * Math.PI) * 95; }
      e.wind -= dt; if (e.act === 'hit') { if (d > e.r + P.r) { e.x += dx / d * e.spd * 0.6 * dt; e.y += dy / d * e.spd * 0.6 * dt; fit(e); } } // 따라오며 친다
      if (e.act === 'leap' && e.wind < 0.3) { if (!e.air) { e.air = true; e.lx = e.x; e.ly = e.y; G.snd('leap'); } const u = clamp(1 - e.wind / 0.3, 0, 1); e.x = e.lx + (e.tx - e.lx) * u; e.y = e.ly + (e.ty - e.ly) * u; e.z = Math.sin(u * Math.PI) * 36; }
      if (e.act === 'pray' && W.parts.length < 200 && chance(40)) W.parts.push({ x: e.x + rnd(-14, 14), y: e.y + 4, vx: 0, vy: -rnd(40, 90), t: 0, T: 0.5, col: '#8fe08a', z: 3 });
      if (e.wind > 0) return; const was = e.act; e.act = ''; e.z = 0; e.cd = e.every * (mob ? rnd(0.85, 1.25) : 1);
      if (was === 'hit' && d < e.r + P.r + e.range + 10) hitMe(e, e.atk * rnd(0.88, 1.12));
      if (was === 'boom') { e.gone = true; e.hp = 0; W.kills++; tally(e); return; } // 터지는 것은 미리 깔아 둔 자리(blow)가 한다
      if (was === 'pray') raise(e);
      if (was === 'line') { e.act = 'dash'; e.wind = (e.lo.len || 215 + e.r) / (e.lo.v || 430); e.dh = e.nr = false; e.rh = []; G.snd('dash'); return; }
      if (was === 'leap' || was === 'curl') e.tired = 0.4;
      if (was === 'cast') e.pt = e.rg ? 0.8 : 1.25;
      return;
    }
    if (e.fm && !P.dead && act(e, d, dx, dy, dt)) return;
    if (e.lord && !P.dead && (e.pt -= dt) <= 0) return lordAct(e);
    if (e.end === 1) e.cd = Math.min(e.cd, 0.1); if (e.cd <= 0 && !P.dead) {
      if (e.k === 'boss') return bossAct(e, d, dx, dy);
      if ((e.k === 'ghost' || e.k === 'mine') && d > 70 && d < 220 && chance(4)) return lineUp(e, dx, dy, 0.55);
      if (mob && MOVE[t] && MOVE[t](e, d, dx, dy)) return;
      if (d < e.r + P.r + e.range) { e.act = 'hit'; e.wind = e.k === 'mob' ? 0.32 : 0.42; return; }
    }
    // 걷기: 특성마다 자리 잡는 법이 다르고, 서로 겹치지 않게 밀어낸다
    if (e.sd != null && !(e.gb > 0)) e.sd += clamp(turnTo(e.sd, Math.atan2(dy, dx)), -1.7 * dt, 1.7 * dt); // 방패를 돌리는 것은 느리다. 옆으로 돌면 뚫린다
    let mx = dx / d, my = dy / d; const far = t === 'psn' ? 150 : t === 'reg' ? 185 : 0;
    if (far) { if (d < far - 45) { mx = -mx; my = -my; } else if (d < far) mx = my = 0; } else if (t === 'vam' && d < 175) { e.os = e.os || (chance(50) ? 1 : -1); const k = clamp((d - 92) / 36, -1, 1), x = mx, y = my; mx = x * k - y * e.os * 0.95; my = y * k + x * e.os * 0.95; } else if (d < e.r + P.r + Math.min(e.range, 12) * 0.6) mx = my = 0;
    if (e.tr.includes('eva') && d > 60) { const s = Math.sin(e.ph * 1.7) * 0.7, t2 = mx; mx -= my * s; my += t2 * s; }
    W.en.forEach((o) => { if (o === e || !o.aw) return; const ox = e.x - o.x, oy = e.y - o.y, m = e.r + o.r; if (Math.abs(ox) < m && Math.abs(oy) < m) { const q = Math.hypot(ox, oy) || 1; if (q < m) { mx += ox / q * 0.9; my += oy / q * 0.9; } } });
    e.x += mx * e.spd * dt; e.y += my * e.spd * dt; if (mx || my) { e.ph += dt * e.spd / 9; } e.a = Math.atan2(dy, dx); fit(e);
  }

  /* ---------- 큰 기술 ---------- */
  const lane = (e, a, t, T, k, o) => W.zones.push(Object.assign({ k: 'l', x: e.x, y: e.y, a, len: 470, wd: 18, t: -t, T, dmg: e.atk * k, by: e, own: true }, o));
  const ROCK = ['rgba(150,140,126,.35)', '#6a625a', '#a89e90'], STAR = ['rgba(255,226,138,.35)', '#c8902a', '#fff2c0'];
  const rain = (n, gap, r, T, k, o) => (e, q, hard) => { const m = n + (hard ? 3 : 0); for (let i = 0; i < m; i++) later(e, i * gap * q, () => { const p = i % 3 === 2 ? ahead(0.5) : P; hole(e, p.x, p.y, r, 0, T * q, k, Object.assign({ own: true }, o)); }); return (m * gap + 0.35) * q; }; // 내 발밑을 쫓아오며 떨어진다. 셋째마다 가는 길 앞에
  // 파수꾼과 보스가 나눠 쓴다. q: 빠르기(작을수록 빠르다), hard: 격노했는지. 걸리는 시간(초)을 돌려준다. 어느 것이든 큰 도형 몇 개로 피할 자리가 보이게 한다
  const PAT = {
    rush: (e, q, hard) => { e.again = hard ? 3 : 2; lineUp(e, P.x - e.x, P.y - e.y, 0.85 * q, { len: 420, v: 600, dm: 1.25, rush: true, ram: true }); return 0; }, // 잇달아 들이받기. 기둥으로 꾀면 뻗는다
    fan: (e, q, hard) => { const a = at(e, P.x, P.y), n = 11, s = chance(50) ? 1 : -1, one = (w, t0) => { for (let i = 0; i < n; i++) lane(e, a + w * (i - 5) * 0.27, (t0 + i * 0.1) * q, 0.75 * q, 1.1, { wd: 17 }); }; one(s, 0); if (hard) one(-s, 1.2); return (hard ? 3 : 1.85) * q; }, // 부채처럼 차례로 내려찍기
    cross: (e, q, hard) => { const a = at(e, P.x, P.y), n = hard ? 3 : 2; for (let j = 0; j < n; j++) for (let i = 0; i < 6; i++) lane(e, a + i * TAU / 6 + (j % 2) * TAU / 12, j * 0.75 * q, 0.85 * q, 1.1, { wd: 20 }); return (0.95 + (n - 1) * 0.75) * q; }, // 여섯 갈래, 다음은 그 사이
    donut: (e, q, hard) => { const n = hard ? 4 : 2, s = chance(50) ? 1 : 0; for (let i = 0; i < n; i++) { const o = { x: e.x, y: e.y, t: -i * 0.82 * q, T: 1.15 * q, dmg: e.atk * 1.2, by: e, own: true }; W.zones.push((i + s) % 2 ? Object.assign({ k: 'c', r: 112 }, o) : Object.assign({ k: 'r', r1: 112, r2: 330 }, o)); } return (1.2 + (n - 1) * 0.82) * q; }, // 안과 밖을 번갈아
    chase: rain(7, 0.3, 44, 0.72, 1), rock: rain(6, 0.42, 54, 1, 1.2, { met: ROCK }),
    star: (e, q, hard) => { const n = hard ? 6 : 4, T = 0.8 * q; for (let i = 0; i < n; i++) later(e, i * 0.62 * q, () => { hole(e, P.x, P.y, 34, 0, T, 1, { own: true, met: STAR }); const x = P.x, y = P.y; for (let j = 0; j < 4; j++) lane(e, (i % 2 ? Math.PI / 4 : 0) + j * TAU / 4, T, 0.5 * q, 0.9, { x, y, len: 200, wd: 13 }); }); return (n * 0.62 + 0.8) * q; }, // 별이 떨어진 자리에서 십자로 터진다
    half: (e, q, hard) => { const n = hard ? 4 : 3, A = pen(); for (let i = 0; i < n; i++) later(e, i * 0.88 * q, () => { const c0 = Math.hypot(P.x - A.x, P.y - A.y) < 40 ? rnd(0, TAU) : at(A, P.x, P.y) + rnd(-0.8, 0.8), u = c0 + Math.PI / 2, x = P.x - Math.cos(c0) * 52, y = P.y - Math.sin(c0) * 52; W.zones.push({ k: 'l', x: x + Math.cos(c0) * 300 - Math.cos(u) * 560, y: y + Math.sin(c0) * 300 - Math.sin(u) * 560, a: u, len: 1120, wd: 300, t: 0, T: 1.1 * q, dmg: e.atk * 1.35, by: e, own: true, cut: [x - Math.cos(u) * 300, y - Math.sin(u) * 300, x + Math.cos(u) * 300, y + Math.sin(u) * 300] }); }); return (n * 0.88 + 0.35) * q; }, // 내가 선 쪽을 통째로 가른다. 금을 넘어가면 산다
    sheath: (e, q, hard) => { const n = hard ? 8 : 6, g = 0.19 * q, S = n * g + 0.58 * q; let a = rnd(0, TAU); for (let i = 0; i < n; i++) later(e, i * g, () => { const p = i % 2 ? ahead(0.5) : P; a += rnd(0.7, 1.3); W.zones.push({ k: 'l', x: p.x - Math.cos(a) * 600, y: p.y - Math.sin(a) * 600, a, len: 1200, wd: 12, t: 0, T: S - i * g, dmg: e.atk * 1.2, by: e, own: true, slit: i + 1 }); G.snd('slit'); }); return S + 0.15; }, // 칼길이 하나씩 쌓이다가 한꺼번에 베인다
    hunt: (e, q, hard) => { // 지나갈 길을 먼저 다 긋고 그 길로 단숨에 가른다
      const A = pen(), n = hard ? 5 : 3, l = [[e.x, e.y]], edge = (x, y, a) => {
        const u = Math.cos(a), v = Math.sin(a); let t; if (W.pen) { const X = x - A.x, Y = y - A.y, r = A.r - e.r - 6, b = X * u + Y * v; t = Math.sqrt(Math.max(0, b * b - X * X - Y * Y + r * r)) - b; } else t = Math.min(u > 0 ? (W.w - 46 - x) / u : u < 0 ? (46 - x) / u : 1e4, v > 0 ? (W.h - 50 - y) / v : v < 0 ? (80 - y) / v : 1e4);
        return [x + u * Math.max(0, t), y + v * Math.max(0, t)];
      };
      let sd = chance(50) ? 1 : -1; for (let i = 0; i < n; i++) { const p = i ? ahead(0.25 * i) : P, o = { x: l[i][0], y: l[i][1] }, a = at(o, p.x, p.y), w = i ? rnd(62, 104) * (sd = -sd) : 0; l.push(edge(o.x, o.y, at(o, p.x - Math.sin(a) * w, p.y + Math.cos(a) * w))); } // 둘째 길부터는 곁을 스쳐 꺾인다
      for (let i = 0; i < n; i++) { const [x, y] = l[i], [x2, y2] = l[i + 1], a = Math.atan2(y2 - y, x2 - x), t0 = i * 0.15 * q; W.zones.push({ k: 'l', x, y, a, len: Math.hypot(x2 - x, y2 - y), wd: 23, t: -t0, T: (0.95 + i * 0.14) * q - t0, dmg: e.atk * 1.25, by: e, own: true, end: () => { W.bolts.push({ k: 'cut', x, y: y - 8, x2, y2: y2 - 8, t: 0, T: 0.32, col: e.col || '#ffe2b8' }); e.x = x2; e.y = y2; e.a = a; fit(e); G.snd('dash'); } }); }
      return (1.05 + n * 0.14) * q;
    },
    rift: (e, q, hard) => { const n = hard ? 5 : 3, T = 0.95 * q, g = 1.05 * q; for (let i = 0; i < n; i++) later(e, i * g, () => { const p = ahead(0.28), a = rnd(0, TAU), z = { k: 'c', x: p.x + Math.cos(a) * 22, y: p.y + Math.sin(a) * 22, r: 70 + i * 8, t: 0, T, dmg: e.atk * 1.2, by: e, own: true, end: () => { burst(e.x, e.y - 10, '#8a5ad8', 18, 240); e.x = z.x; e.y = z.y; fit(e); burst(e.x, e.y - 10, '#b4a2ff', 22, 300); } }; W.zones.push(z); W.bolts.push({ k: 'ring', x: e.x, y: e.y, r: 60, t: 0, T: 0.4, col: '#8a5ad8' }); }); return n * g + 0.1; }, // 틈으로 사라졌다가 내 곁에서 거듭 솟는다
    twin: (e, q, hard) => { const n = hard ? 7 : 5, g = 0.52 * q; for (let i = 0; i < n; i++) later(e, i * g, () => { const p = ahead(0.85); hole(e, P.x, P.y, 43, 0, 0.74 * q, 1.05, { own: true }); if (Math.hypot(p.x - P.x, p.y - P.y) > 50) hole(e, p.x, p.y, 43, 0, 0.74 * q, 1.05, { own: true }); }); return n * g + 0.45 * q; }, // 지금 선 자리와 가던 대로면 닿을 자리를 같이 노린다
    ember: rain(6, 0.38, 46, 0.74, 1, { burn: 2.6 }), // 터진 자리에 불씨가 남는다
    leap: (e, q, hard) => { const n = hard ? 3 : 2, T = 1.15 * q, g = T + 0.62 * q; for (let i = 0; i < n; i++) later(e, i * g, () => { const z = { k: 'c', x: P.x, y: P.y, r: 76, t: 0, T, dmg: e.atk * 1.4, by: e, own: true, hom: 0.55 * q, end: () => { e.x = z.x; e.y = z.y; e.fly = null; e.z = 0; fit(e); shake = Math.max(shake, 8); burst(z.x, z.y, '#a89a84', 24, 300); W.zones.push({ k: 'r', x: z.x, y: z.y, r1: 74, r2: 168, t: 0, T: 0.58 * q, dmg: e.atk * 1.1, by: e, own: true }); G.snd('crash'); } }; W.zones.push(z); e.fly = { z, x: e.x, y: e.y }; G.snd('leap'); }); return n * g; }, // 높이 뛰어 내 위로 떨어지고, 떨어진 둘레로 한 겹이 더 퍼진다. 파고들면 산다
    lamp: (e, q, hard) => { const A = pen(), n = hard ? 3 : 2, T = 1.4 * q, g = T + 0.3 * q, R = W.pen ? A.r + 14 : 620; for (let i = 0; i < n; i++) later(e, i * g, () => { // 불이 꺼진다. 등불 안에 들어가야 산다
      const S = [], m = 3 - Math.min(1, i), a0 = rnd(0, TAU), put = (a, r) => { let x = P.x + Math.cos(a) * r, y = P.y + Math.sin(a) * r; if (W.pen) { const u = x - A.x, v = y - A.y, d = Math.hypot(u, v) || 1, k = Math.min(1, (A.r - 50) / d); x = A.x + u * k; y = A.y + v * k; } S.push({ x: clamp(x, 70, W.w - 70), y: clamp(y, 100, W.h - 80), r: 58 }); };
      for (let j = 0; j < m; j++) put(a0 + j * TAU / m + rnd(-0.3, 0.3), rnd(125, 165)); W.zones.push({ k: 'd', x: A.x, y: A.y, r: R, safe: S, t: 0, T, dmg: e.atk * 1.5, by: e, own: true }); G.snd('dusk'); }); return n * g; },
    board: (e, q, hard) => { const A = pen(), s = 46, n = hard ? 3 : 2, m = Math.ceil(A.r / s / 2) + 1, pi = Math.round((P.x - A.x) / (2 * s)), pj = Math.round((P.y - A.y) / (2 * s)); for (let i = -m; i <= m; i++) for (let j = -m; j <= m; j++) { const x = A.x + i * 2 * s, y = A.y + j * 2 * s; if (Math.hypot(x - A.x, y - A.y) > A.r + 24 || x < 20 || y < 40 || x > W.w - 20 || y > W.h - 20) continue; for (let k = 0; k < n; k++) if (Math.abs(i + j + pi + pj + k) % 2 === 0) W.zones.push({ k: 'q', x, y, s: s - 1, t: -k * 0.88 * q, T: 1.05 * q, dmg: e.atk * 1.1, by: e, own: true }); } return (1.15 + (n - 1) * 0.88) * q; }, // 바닥을 한 칸 건너 한 칸씩
    coffin: (e, q, hard) => { const A = pen(), n = hard ? 4 : 3, a0 = rnd(0, TAU); for (let i = 0; i < n; i++) { const o = foe('mob', '관', [], W.f, A.x + Math.cos(a0 + i * TAU / n) * A.r * 0.62, A.y + Math.sin(a0 + i * TAU / n) * A.r * 0.62, 0); o.hp = o.max = base(W.f).hp * 1.8; o.box = 5.5 * q; o.aw = o.in = o.call = true; o.r = 15; fit(o); W.en.push(o); burst(o.x, o.y, '#7a6a58', 12, 170); } G.snd('gate'); return 0.9 * q; }, // 열리기 전에 부술 관
  };
  function lordAct(e) { const q = e.rg ? 0.82 : 1; e.step = (e.step == null ? -1 : e.step) + 1; e.a = at(e, P.x, P.y); G.snd('warn'); const T = PAT[e.pats[e.step % e.pats.length]](e, q, e.rg); if (T) { e.act = 'cast'; e.wind = T; } }
  // 이 위험한 자리(z)가 한 점을 덮는가. m: 몸집. k: c 둥근 자리, r 고리, l 곧은 길, q 네모, d 등불(safe) 밖 전부
  function covers(z, x, y, m) {
    const dx = x - z.x, dy = y - z.y, d = Math.hypot(dx, dy); if (z.k === 'c') return d < z.r + m * 0.5; if (z.k === 'r') return d > z.r1 - m * 0.3 && d < z.r2 + m * 0.3; if (z.k === 'q') return Math.abs(dx) < z.s + m * 0.3 && Math.abs(dy) < z.s + m * 0.3;
    if (z.k === 'd') return z.safe.every((s) => Math.hypot(x - s.x, y - s.y) > s.r + 4 - (m - P.r) * 1.5); const C = Math.cos(z.a), S = Math.sin(z.a), al = dx * C + dy * S; return al > 0 && al < z.len && Math.abs(dy * C - dx * S) < z.wd + m * 0.4;
  }
  function lateStep(dt) {
    const q = W.later; W.later = []; q.forEach((o) => { if (o.e.gone || o.e.stun > 0 || P.dead) return; if ((o.t -= dt) > 0) W.later.push(o); else o.f(); });
  }
  function bossAct(e, d, dx, dy) {
    const rage = !!e.rg; e.step = (e.step || 0) + 1; G.snd('warn');
    if (e.end === 1) { const k = e.last.shift(); if (!k) { e.end = 2; e.stun = e.daze = 3.6; txt(e.x, e.y - e.r * 2.6, '탈진', '#ffd84a', 28); G.snd('crash'); return; } const T = PAT[k](e, 0.86, true); if (T) { e.act = 'cast'; e.wind = T; } return; } // 마지막 발악: 쉬지 않고 잇달아 쓰고 지쳐 쓰러진다
    const set = [['*rush', 'slam', 'quake', '*leap'], ['call', '*twin', 'lanes', '*ember'], ['*half', '*hunt', '*fan', '*sheath'], ['*rift', 'cross', 'star', '*leap']][W.zi], a = set[e.step % (set.length + (rage ? 1 : 0))] || ['', '', '*board', '*lamp'][W.zi]; talk(a.replace('*', '')); // 격노하면 고유 기술이 하나 더 돈다
    if (a[0] === '*') { const T = PAT[a.slice(1)](e, rage ? 0.86 : 1, rage); if (T) { e.act = 'cast'; e.wind = T; } return; } // *가 붙은 것은 파수꾼과 나눠 쓰는 PAT
    if (!a) {
      if (W.zi === 0) { e.act = 'slam'; e.wind = 1.1; const q0 = Math.atan2(dy, dx); for (let i = 0; i < 6; i++) W.zones.push({ k: 'l', x: e.x, y: e.y, a: q0 + i * TAU / 6, len: 430, wd: 21, t: 0, T: 1.1, dmg: e.atk * 1.3, by: e }); }
      if (W.zi === 1) { e.act = 'slam'; e.wind = 1; for (let i = 0; i < 6; i++) W.zones.push({ k: 'c', x: i ? rnd(70, W.w - 70) : P.x, y: i ? rnd(110, W.h - 90) : P.y, r: 58, t: 0, T: 1, dmg: e.atk * 0.8, by: e, pool: true }); }
      return;
    }
    e.wind = rage ? 0.9 : 1;
    if (a === 'slam') { e.act = 'slam'; W.zones.push({ k: 'c', x: e.x, y: e.y, r: 120, t: 0, T: e.wind, dmg: e.atk * 1.3, by: e }); }
    if (a === 'quake') { e.act = 'slam'; const n = rage ? 4 : 3, out = rage && chance(50); e.wind = 0.5 * n + 0.4; for (let i = 0; i < n; i++) W.zones.push({ k: 'r', x: e.x, y: e.y, r1: i * 92, r2: i * 92 + 92, t: -(out ? n - 1 - i : i) * 0.5, T: 1, dmg: e.atk * 1.2, by: e }); } // 바르곤: 안쪽부터 바깥쪽으로(격노하면 거꾸로도) 번지는 지진. 터진 자리로 들어가면 산다
    if (a === 'lanes') { e.act = 'slam'; const n = 6, lw = W.w / n, T = rage ? 0.85 : 1; e.wind = T + 0.55; for (let i = 0; i < n; i++) W.zones.push({ k: 'l', x: (i + 0.5) * lw, y: 30, a: Math.PI / 2, len: W.h - 50, wd: lw / 2 - 2, t: i % 2 === (e.step & 1) ? 0 : -0.7, T, dmg: e.atk * 1.1, by: e }); } // 모르가: 한 줄 건너 한 줄씩 솟는 피의 기둥
    if (a === 'star') { e.act = 'slam'; const q0 = Math.atan2(dy, dx), n = rage ? 5 : 3; for (let j = 0; j < n; j++) for (let i = 1; i < 9; i++) { const q = q0 + (j - (n - 1) / 2) * 0.5, x = e.x + Math.cos(q) * i * 56, y = e.y + Math.sin(q) * i * 56; if (x > 16 && y > 30 && x < W.w - 16 && y < W.h - 20) W.zones.push({ k: 'c', x, y, r: 32, t: -i * 0.09, T: 0.72, dmg: e.atk, by: e }); } } // 벨가르: 내 쪽으로 줄지어 떨어지는 별
    if (a === 'cross') { e.act = 'slam'; const q0 = Math.atan2(dy, dx), T = e.wind; e.wind += 0.55; for (let i = 0; i < 8; i++) W.zones.push({ k: 'l', x: e.x, y: e.y, a: q0 + i * TAU / 8, len: 460, wd: 19, t: i % 2 ? -0.55 : 0, T, dmg: e.atk * 1.1, by: e }); } // 십자로 한 번, 빗금으로 한 번
    if (a === 'call') { e.act = 'call'; const n = Math.min(rage ? 5 : 3, 10 - W.en.length); for (let i = 0; i < n; i++) { const m = pick(ZONES[W.zi].m), o = foe('mob', m[0], m[1] ? [m[1]] : [], W.f, e.x + rnd(-90, 90), e.y + rnd(40, 100), 0); o.aw = true; o.call = true; fit(o); W.en.push(o); burst(o.x, o.y, '#d45cff', 8); } }
  }

  /* ---------- 길들인 사냥개 ---------- */
  // 곁을 따라다니며 깨어 있는 적을 물고, 떨어진 장비를 물어 온다. 적이 노리지 않고 쓰러지지도 않는다
  const dogLv = () => { const q = G.save().dog; return q ? q.lv : 0; };
  function dogIn(x, y, born) { D = dogLv() ? { x, y, r: 9, vx: 0, vy: 0, f: 1, ph: 0, cd: 0.5, bite: 0, look: 0, q: null, got: false, e: null, hT: 4, born: born || 0, sad: false } : null; if (D) fit(D); }
  function dogUp() { W.bolts.push({ k: 'ring', x: D.x, y: D.y, r: 54, t: 0, T: 0.5, col: '#ffce5a' }); txt(D.x, D.y - 34, `${G.dogName()} Lv.${dogLv()}`, '#ffce5a', 20); G.snd('bark'); }
  function dogStep(dt) {
    if (!D) return; const R = G.run(), lv = dogLv(), far = (o, q) => Math.hypot(o.x - q.x, o.y - q.y);
    if (D.born > 0) { if ((D.born -= dt) <= 0) { D.flash = 0.16; burst(D.x, D.y, '#ffce5a', 22, 220); dogUp(); } return; }
    D.cd -= dt; D.look -= dt; D.hT -= dt; D.bite = Math.max(0, D.bite - dt * 5); if (D.flash > 0) D.flash -= dt;
    const near = (l, me) => l.reduce((m, o) => (!m || far(o, me) < far(m, me) ? o : m), null);
    let to = null, stopAt = 14, v = DOG.v * (1 + (quick() - 1) * 0.5);
    if (P.dead) { // 주인이 쓰러지면 곁에 왔다가, 챙긴 것이 있으면 물고 달아난다
      if (!D.sad) { D.sad = true; D.q = D.e = null; G.snd('whine'); }
      const run = P.dead > 0.75 && R.take && R.take.length; to = run ? { x: D.x + (D.x < W.w / 2 ? -300 : 300), y: D.y + 120 } : { x: P.x + (D.x < P.x ? -24 : 24), y: P.y + 8 }; stopAt = 4; if (run) { v = 380; D.run = true; }
    } else {
      if (far(D, P) > 430) { D.x = P.x - 24; D.y = P.y + 12; fit(D); D.q = D.e = null; D.got = false; burst(D.x, D.y, '#8d8378', 8, 90); }
      if (D.q && (!(D.q.it ? W.drops : W.orbs).includes(D.q) || (D.q.it && (D.q.far || !G.canPick(D.q.it))))) { if (D.q.it) fit(D.q); D.q = null; D.got = false; }
      if (D.look <= 0) {
        D.look = 0.22;
        if (!D.q) { // 피가 모자라면 생명 구슬부터, 그다음이 장비
          const o = R.hp < st.hp * 0.6 && !st.u.hunger ? near(W.orbs.filter((q) => far(q, P) < 340), D) : null, it = o || near(W.drops.filter((q) => q.t > 0.5 && q.wait <= 0 && !q.far && far(q, P) < 400 && G.canPick(q.it)), D);
          if (it) { D.q = it; D.got = false; }
        }
        const l = foes().filter((e) => e.aw && far(e, P) < (e.k === 'imp' ? 380 : 230)); D.e = l.find((e) => e.k === 'imp') || near(l, D);
        if (lv >= DOG.roar && D.hT <= 0) { const s = near2(D.x, D.y, 125).filter((e) => e.aw); if (s.length >= 4 || s.some((e) => e.k !== 'mob')) { D.hT = 9; s.forEach((e) => stun(e, 1.3)); W.bolts.push({ k: 'ring', x: D.x, y: D.y, r: 125, t: 0, T: 0.45, col: '#ffb060' }); txt(D.x, D.y - 32, '포효', '#ffb060', 20); G.snd('howl', { gain: 0.5, rate: 1.25 }); } }
      }
      if (D.q) { if (!D.got && far(D, D.q) < 15) D.got = true; to = D.got ? P : D.q; stopAt = D.got ? 15 : 4; if (D.got) v *= 1.15; } else if (D.e && !D.e.gone) {
        to = D.e; stopAt = D.e.r + 13; if (far(D, D.e) < D.e.r + 22 && D.cd <= 0) {
          const e = D.e, m = (DOG.bite + DOG.up * (lv - 1)) * (lv >= DOG.king ? 1.5 : 1) * (G.has('hunter') ? 1.5 : 1); D.cd = DOG.every; D.bite = 1; D.f = e.x >= D.x ? 1 : -1; const x = e.x, y = e.y; strike(e, st.atk * m, 'dog', 45); G.snd('bite');
          if (lv >= DOG.fire && !P.dead) blast(x, y, 48, st.atk * m * 0.55, 'dog', '#ff8a3a');
        }
      } else { to = { x: P.x - Math.cos(P.a) * 32, y: P.y - Math.sin(P.a) * 20 + 12 }; if (far(D, to) < 60) v = 175; }
    }
    if (!D || D.born > 0) return; // 무는 사이에 층이 바뀌었을 수 있다
    const [mx, my] = go(to, stopAt, D), k = Math.min(1, 11 * dt); D.vx += (mx * v - D.vx) * k; D.vy += (my * v - D.vy) * k; D.x += D.vx * dt; D.y += D.vy * dt; if (!D.run) fit(D);
    const s = Math.hypot(D.vx, D.vy); D.mv = s > 26; if (D.mv) D.ph += dt * s / 15; if (Math.abs(D.vx) > 22 && D.bite <= 0) D.f = D.vx > 0 ? 1 : -1; else if (!D.mv && !D.e) D.f = P.x >= D.x ? 1 : -1;
    if (D.q && D.got) { D.q.x = D.x + D.f * 19; D.q.y = D.y + 1; }
  }

  /* ---------- 데리고 나가는 사람 ---------- */
  function folkIn(x, y) { const k = G.run().folk; F = k ? { k, x, y, r: 9, vx: 0, vy: 0, a: 0, ph: 0, mv: false, say: 0 } : null; if (F) fit(F); }
  function folkStep(dt) { // 사람 뒤를 졸졸 따라온다. 적이 노리지 않는다
    if (!F) return; if (F.say > 0 && !W.ban) F.say -= dt; const d = Math.hypot(P.x - F.x, P.y - F.y); if (d > 420 && !P.dead) { F.x = P.x + 26; F.y = P.y + 18; fit(F); return; }
    const [mx, my] = go(P, F.mv ? 44 : 64, F), v = d > 150 ? 250 : 178, k = Math.min(1, 10 * dt); F.vx += (mx * v - F.vx) * k; F.vy += (my * v - F.vy) * k; F.x += F.vx * dt; F.y += F.vy * dt; fit(F); const s = Math.hypot(F.vx, F.vy); F.mv = s > 24; if (F.mv) { F.ph += dt * 13; F.a = Math.atan2(F.vy, F.vx); } else F.a = P.x >= F.x ? 0 : Math.PI;
  }

  /* ---------- 함정 ---------- */
  function layTraps(pl, f) {
    const ks = trapKinds(f, pl), n = ks.length ? (W.mk === 'lane' ? 4 : 3) + (f > 40 ? 1 : 0) : 0, mid = { x: W.w / 2, y: W.h * 0.46, r: 32 };
    for (let i = 0; i < n; i++) for (let j = 0; j < 30; j++) {
      const k = ks[i % ks.length], q = { k, s: 0, t: rnd(0.5, 2.3), p: 0 };
      if (k === 'flame') { q.f = chance(50) ? 1 : -1; q.x = q.f > 0 ? 34 : W.w - 34; q.y = rnd(250, W.h - 330); q.w = 46; q.len = Math.min(380, W.w * 0.52); } else if (k === 'saw') { q.up = chance(40); q.len = rnd(230, 320); q.r = 21; q.a = rnd(0, TAU); q.x = q.up ? rnd(120, W.w - 120) : rnd(q.len / 2 + 60, W.w - q.len / 2 - 60); q.y = q.up ? rnd(230 + q.len / 2, W.h - 330 - q.len / 2) : rnd(250, W.h - 330); q.cx = q.x; q.cy = q.y; } else { q.x = rnd(120, W.w - 120); q.y = rnd(260, W.h - 340); if (k === 'spike') q.w = 104; else q.r = 104; }
      if (trapGap(q, P) < 130 || (W.mk === 'court' && trapGap(q, mid) < 50) || W.stairs.some((o) => trapGap(q, o) < 70) || W.objs.some((o) => trapGap(q, o) < 40) || W.traps.some((o) => Math.hypot(o.x - q.x, o.y - q.y) < 190)) continue;
      W.traps.push(q); if (k === 'flame') W.pil.push(q.head = { x: q.x, y: q.y, r: 18, s: 'head', f: q.f }); break;
    }
  }
  const TRAPPER = Object.fromEntries(Object.keys(TRAP).map((k) => [k, { k: 'trap', n: TRAP[k].n, atk: 0, tr: [] }])); // 쓰러진 까닭에 적히는 이름
  function trapStep(dt) {
    W.traps.forEach((q) => {
      const T = TRAP[q.k], d0 = Math.hypot(q.x - P.x, q.y - P.y), saw = q.k === 'saw';
      if (saw) { q.a += dt * 290 / q.len; const z = Math.sin(q.a) * q.len / 2; q.cx = q.up ? q.x : q.x + z; q.cy = q.up ? q.y + z : q.y; if ((q.sn = (q.sn || 0) - dt) <= 0 && Math.hypot(q.cx - P.x, q.cy - P.y) < 120) { q.sn = 1; G.snd('saw'); } } else {
        q.t -= dt; const l = [T.rest, T.warn, T.on]; if (q.t <= 0) { q.s = (q.s + 1) % 3; q.t += l[q.s]; if (q.head) q.head.hot = q.s > 0; if (q.s && d0 < 340) G.snd(q.s === 2 ? q.k : q.k === 'vortex' ? 'pull' : 'trap'); if (q.s === 2 && q.k === 'vortex' && d0 < 500) { W.bolts.push({ k: 'ring', x: q.x, y: q.y, r: q.r, t: 0, T: 0.35, col: '#b4a2ff' }); burst(q.x, q.y, '#b4a2ff', 26, 330); shake = Math.max(shake, 4); } } q.p = clamp(1 - q.t / l[q.s], 0, 1);
      }
      if (d0 > 640) return;
      if (q.k === 'vortex' && q.s === 1) { // 악마만 빨아들인다
        const suck = (o, v) => { const x = q.x - o.x, y = q.y - o.y, d = Math.hypot(x, y); if (d > 12 && d < q.r * 1.5) { o.x += x / d * v * dt; o.y += y / d * v * dt; fit(o); } };
        W.en.forEach((e) => { if (e.aw && !e.gone) suck(e, (e.k === 'mob' ? 150 : 60) * (0.5 + q.p)); }); 
      }
      if (!saw && (q.s !== 2 || q.p > 0.85)) return;
      if (!P.dead && W.t - (P.tT || -9) > T.gap && trapGap(q, P, true) <= P.r * 0.35) { P.tT = W.t; hurt(st.hp * T.me, TRAPPER[q.k]); }
      W.en.slice().forEach((e) => { // 깨어 있는 적만 다친다. 잠든 무리가 저절로 줄지는 않는다
        if (e.gone || e.hp <= 0 || !e.aw || e.k === 'boss' || P.dead || W.t - (e.tT || -9) < T.gap || trapGap(q, e, true) > e.r * 0.5) return; e.tT = W.t; const v = e.max * (e.k === 'mob' ? T.mob : T.elite); e.hp -= v; e.flash = 0.09; txt(e.x, e.y - e.r - 14, num(v), '#ffb45a', 15); burst(e.x, e.y - 6, '#a81c16', 5); splat(e.x, e.y, 3, 'rgba(96,12,10,.5)'); if (e.hp <= 0) kill(e);
      });
    });
  }
  // 저절로 사냥할 때는 켜지려는 함정에서 비켜선다
  function shy() {
    for (const q of W.traps) {
      const x = P.x - q.x, y = P.y - q.y, sx = x < 0 ? -1 : 1, sy = y < 0 ? -1 : 1;
      if (q.k === 'saw') { if (trapGap(q, P, true) < 46) return q.up ? [sx, 0] : [0, sy]; } else if (q.s && trapGap(q, P) < P.r) { if (q.k === 'flame') return [0, sy]; if (q.k === 'spike') return Math.abs(x) > Math.abs(y) ? [sx, 0] : [0, sy]; const d = Math.hypot(x, y) || 1; return [x / d, y / d || 1]; }
    }
    return null;
  }

  // 저절로 사냥할 때도 곧 터질 자리에서는 비켜선다. 알아채는 것이 조금 늦고 구르지는 못한다
  function peril(x, y) {
    let n = 0; const m = P.r * 1.7; W.zones.forEach((z) => { if (z.t > z.T * 0.35 && covers(z, x, y, m)) n += 1 + z.t / z.T; });
    W.shots.forEach((s) => { if (Math.hypot(s.x - x, s.y - y) < s.r + 26) n += 0.8; }); W.pools.forEach((q) => { if (Math.hypot(q.x - x, q.y - y) < q.r + 4) n += 0.6; });
    if (x < 34 || y < 52 || x > W.w - 34 || y > W.h - 34 || (W.pen && Math.hypot(x - W.pen.x, y - W.pen.y) > W.pen.r - 20)) n += 0.9; return n;
  }
  function flee() {
    const dk = W.zones.find((z) => z.k === 'd' && z.t > z.T * 0.22); if (dk) { const s = dk.safe.reduce((m, o) => (Math.hypot(o.x - P.x, o.y - P.y) < Math.hypot(m.x - P.x, m.y - P.y) ? o : m)), x = s.x - P.x, y = s.y - P.y, d = Math.hypot(x, y); return d > s.r * 0.5 ? [x / d, y / d] : [0, 0]; }
    const was = P.fle; if (was && W.t < was.t) return was.v; P.fle = null; const now = peril(P.x, P.y); if (now < 1) return null; let best = null, low = now - 0.2;
    for (let i = 0; i < 16; i++) { const a = i * TAU / 16, x = Math.cos(a), y = Math.sin(a), v = peril(P.x + x * 38, P.y + y * 38) * 0.45 + peril(P.x + x * 84, P.y + y * 84) + (was ? 0.12 * (1 - x * was.v[0] - y * was.v[1]) : 0); if (v < low) { low = v; best = [x, y]; } }
    if (!best) return null; P.fle = { t: W.t + 0.11, v: best }; return best;
  }

  /* ---------- 한 걸음 ---------- */
  function autoMove() {
    // 손을 떼고 있으면 알아서 사냥한다. 잠든 타락자와 상자는 건드리지 않는다
    const R = G.run(), dist = (o) => Math.hypot(o.x - P.x, o.y - P.y), prey = W.en.filter((e) => (e.aw || e.k === 'mob' || e.k === 'elite' || e.k === 'boss') && (!W.pen || within(e)));
    const awake = prey.some((e) => e.aw), low = R.hp < st.hp * 0.35, aside = flee() || shy(); if (aside && !P.ult) return aside;
    if ((R.ult || 0) >= 100) { const nr = foes().filter((e) => e.aw && dist(e) < 200 + e.r); if (nr.length >= 8 || nr.some((e) => e.k === 'boss' || e.lord || e.hunt || e.k === 'ghost' || e.k === 'mine')) ult(); }
    if (P.sk <= 0) { const nr = foes().filter((e) => dist(e) < 100 + e.r); if (nr.length >= 3 || nr.some((e) => e.k !== 'mob')) skill(); }
    const best = (a) => a.reduce((m, o) => (!m || dist(o) < dist(m) ? o : m), null);
    const orb = best(W.pen ? W.orbs.filter((o) => Math.hypot(o.x - W.pen.x, o.y - W.pen.y) < W.pen.r + 40) : W.orbs); if (orb && !st.u.hunger && R.hp < st.hp * (awake ? 0.5 : 0.95) && dist(orb) < (awake ? 260 : 900)) return go(orb, 4);
    if (!awake) {
      const sp = W.objs.find((o) => o.k === 'spring' && !o.used); if (sp && R.hp < st.hp * 0.65) return go(sp, 6);
      const d = best(W.drops.filter((q) => !q.far && G.canPick(q.it))); if (d) return go(d, 4);
      const sh = best(W.objs.filter((o) => o.k === 'shrine' && !o.used)); if (sh && dist(sh) < 420) return go(sh, 6);
      if (low) return go(best(W.stairs.concat(W.portal)), 14);
      const cg = W.objs.find((o) => o.k === 'cage' && !o.used); if (cg && dist(cg) < 460) return go(cg, 30);
    }
    const t = best(awake ? prey.filter((e) => e.aw) : prey);
    if (t) return go(t, Math.min(reach() * 0.75, 162) + t.r);
    return go(best(W.stairs) || W.portal, 14);
  }
  function go(o, stopAt, me = P) {
    const dx = o.x - me.x, dy = o.y - me.y, d = Math.hypot(dx, dy); if (d <= stopAt) return [0, 0];
    let mx = dx / d, my = dy / d;
    // 기둥은 옆으로 돌아간다
    W.pil.forEach((p) => { const px = p.x - me.x, py = p.y - me.y, q = Math.hypot(px, py), al = px * mx + py * my; if (q < p.r + 34 && al > 0 && al < d) { const s = px * my - py * mx > 0 ? 1 : -1; const nx = -py / q * s, ny = px / q * s; mx = mx * 0.35 + nx; my = my * 0.35 + ny; } });
    const m = Math.hypot(mx, my) || 1; return [mx / m, my / m];
  }
  function step(dt) {
    const R = G.run(); W.t += dt;
    if (W.hT > 0 && !P.dead && (W.hT -= dt) <= 0) hound();
    if (W.dawn) W.dawn += dt;
    if (!P.dead) hellStep(dt);
    if (P.dead) { P.dead += dt; if (P.dead > 1.5) { G.onDie(); return; } } else {
      let mx = 0, my = 0; const k = inp.keys;
      if (inp.on) { const dx = inp.x - inp.sx, dy = inp.y - inp.sy, d = Math.hypot(dx, dy); if (d > 7) { mx = dx / d; my = dy / d; } inp.idle = 0; }
      if (k.l || k.r || k.u || k.d) { mx = (k.r ? 1 : 0) - (k.l ? 1 : 0); my = (k.d ? 1 : 0) - (k.u ? 1 : 0); const m = Math.hypot(mx, my) || 1; mx /= m; my /= m; inp.idle = 0; }
      inp.idle += dt; if (inp.idle > 0.7 && !W.objs.some((o) => o.k === 'altar' && o.h > 0)) [mx, my] = autoMove();
      if (P.ult && P.ult.w === 'sword') mx = my = 0;
      if (P.rc > 0) P.rc -= dt; if (P.roll) { const q = P.roll, v = ROLL.v * (0.55 + 0.9 * q.t / ROLL.t); mx = my = 0; P.x += Math.cos(q.a) * v * dt; P.y += Math.sin(q.a) * v * dt; if ((q.t -= dt) <= 0) P.roll = null; }
      P.inv = Math.max(0, P.inv - dt); P.x += P.kx * dt; P.y += P.ky * dt; P.kx *= Math.max(0, 1 - 9 * dt); P.ky *= Math.max(0, 1 - 9 * dt); P.vx = P.vy = 0;
      P.mv = !!(mx || my); if (P.mv) { const v = 165 * (1 + (quick() - 1) * 0.6); P.vx = mx * v; P.vy = my * v; P.x += mx * v * dt; P.y += my * v * dt; P.ph += dt * 13; if (P.sw < 0.4) P.a = Math.atan2(my, mx); }
      fit(P);
      if (P.flash > 0) P.flash -= dt;
      P.sw = Math.max(0, P.sw - dt * Math.max(4.5, st.aps * 2) * (P.fin ? 0.75 : 1));
      P.cd -= dt * (st.u.lantern && R.hp <= st.hp * 0.4 ? 1.7 : 1);
      gearStep(dt);
      if (P.cd <= 0 && !P.dash && !P.roll && P.spin <= 0 && !P.ult && !P.dead) {
        const t = aim(reach());
        if (t) { P.cd = 1 / (st.aps * 1.7 * quick()); swing(t); }
      }
      if (st.a.shield) { P.shT += dt; if (P.shT > 8 && P.sh < shieldOwn()) { P.sh = shieldOwn(); P.shT = 0; } }
      if (P.psn) { P.psnT -= dt; if (P.psnT <= 0) { P.psnT = 1; const n = P.psn--; hurt(P.psnBy.atk * 0.12 * n, P.psnBy, true); } }
    }
    if (W.pen) W.pen.t += dt; W.tkT -= dt; W.tk = W.en.filter((e) => e.k === 'mob' && e.act && e.act !== 'hit' && e.wind > 0).length;
    W.en.slice().forEach((e) => { if (!e.gone) foeStep(e, dt); }); if (W.traps.length) trapStep(dt); W.en = W.en.filter((e) => !e.gone); lateStep(dt);
    dogStep(dt); folkStep(dt);
    const sh = W.shots, keep = sh.filter((s) => {
      if (W.shots !== sh) return false; // 맞는 사이에 보스가 쓰러져 다 비워졌다
      s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt;
      if (Math.hypot(s.x - P.x, s.y - P.y) < s.r + P.r && !P.dead) { hitMe(s.by, s.dmg); burst(s.x, s.y, s.col, 5); return false; }
      return s.t < 4 && s.x > 14 && s.y > 26 && s.x < W.w - 14 && s.y < W.h - 14 && !W.pil.some((p) => Math.hypot(p.x - s.x, p.y - s.y) < p.r);
    }); if (W.shots === sh) W.shots = keep;
    const boom = []; W.zones = W.zones.filter((z) => { z.t += dt; if (z.own && (z.by.gone || z.by.stun > 0)) return false; if (z.fol) { z.x = z.by.x; z.y = z.by.y; } if (z.hom && z.t < z.T - z.hom && !P.dead) { const k = Math.min(1, 7 * dt); z.x += (P.x - z.x) * k; z.y += (P.y - z.y) * k; } if (z.dmg && z.t > z.T - 0.28 && !z.near && !P.dead && covers(z, P.x, P.y, P.r)) z.near = true; if (z.t < z.T) return true; if (z.near && !covers(z, P.x, P.y, P.r)) graze(z.by); boom.push(z); return false; }); // own: 쓰던 적이 쓰러지거나 기절하면 사라진다, fol: 그 적을 따라다닌다, hom: 터지기 몇 초 전까지 나를 따라온다, end: 터질 때 할 일
    W.pools = W.pools.filter((q) => { q.t += dt; q.c -= dt; if (q.c <= 0 && !P.dead && Math.hypot(q.x - P.x, q.y - P.y) < q.r) { q.c = 0.5; hurt(q.dmg, q.by, true); } return q.t < (q.T || 7) && !q.by.gone; });
    boom.forEach((z) => {
      if (z.end) z.end();
      if (z.k === 'd') { z.safe.forEach((s) => W.bolts.push({ k: 'ring', x: s.x, y: s.y, r: s.r + 20, t: 0, T: 0.4, col: '#ffe28a' })); shake = Math.max(shake, 7); G.snd('kill'); W.bolts.push({ k: 'night', x: z.x, y: z.y, r: z.r, safe: z.safe, t: 0, T: 0.3, col: '#000' }); if (!P.dead && covers(z, P.x, P.y, P.r)) hitMe(z.by, z.dmg); return; }
      if (z.slit) { const A = pen(), u = Math.cos(z.a), v = Math.sin(z.a), k = (A.x - z.x) * u + (A.y - z.y) * v, L = W.pen ? A.r : 470; W.bolts.push({ k: 'cut', x: z.x + u * (k - L), y: z.y + v * (k - L), x2: z.x + u * (k + L), y2: z.y + v * (k + L), t: 0, T: 0.34, col: '#dff0ff' }); if (z.slit === 1) { G.snd('kill'); shake = Math.max(shake, 8); } if (!P.dead && covers(z, P.x, P.y, P.r)) hitMe(z.by, z.dmg); return; }
      if (z.blow) { // 터지는 악마: 곁의 악마도 휩쓸리고, 그 가운데 터지는 것이 있으면 잇달아 터진다
        const n = z.blow; W.chain = n; if (n > 1) txt(z.x, z.y - 34, `연쇄 폭발 ${n}`, '#ffb04a', Math.min(30, 17 + n * 1.5)); G.snd('blow'); splat(z.x, z.y, 7, 'rgba(70,42,16,.5)');
        W.en.slice().forEach((o) => { if (o.gone || o === z.by || o.hp <= 0 || (!o.aw && sp(o)) || (W.pen && !within(o)) || Math.hypot(o.x - z.x, o.y - z.y) > z.r + o.r * 0.6) return; const v = o.max * (o.k === 'mob' ? 0.65 : o.lord || o.k === 'boss' ? 0.03 : 0.12), q = at(z, o.x, o.y); wake(o); o.hp -= v; o.flash = 0.09; o.kx += Math.cos(q) * 260 * 12 / o.r; o.ky += Math.sin(q) * 260 * 12 / o.r; txt(o.x, o.y - o.r - 14, num(v), '#ffb45a', 15); if (o.hp <= 0) kill(o); }); W.chain = 0;
      }
      if (z.spike) for (let i = 0; i < 12; i++) { const q = i * TAU / 12 + 0.2; W.bolts.push({ k: 'cut', x: z.x + Math.cos(q) * 10, y: z.y - 6 + Math.sin(q) * 10, x2: z.x + Math.cos(q) * z.r, y2: z.y - 6 + Math.sin(q) * z.r, t: 0, T: 0.22, col: '#e6ddc8' }); }
      if (z.k === 'q') { for (let i = 0; i < 3; i++) burst(z.x + rnd(-30, 30), z.y + rnd(-30, 30), '#ff7a3a', 2, 150); W.bolts.push({ k: 'tile', x: z.x, y: z.y, r: z.s, t: 0, T: 0.22, col: '#ff8a4a' }); shake = Math.max(shake, 4); if (!P.dead && covers(z, P.x, P.y, P.r)) hitMe(z.by, z.dmg); return; }
      if (z.cut) { const q = z.cut; W.bolts.push({ k: 'cut', x: q[0], y: q[1], x2: q[2], y2: q[3], t: 0, T: 0.34, col: '#ff8a4a' }); shake = Math.max(shake, 7); G.snd('kill'); if (!P.dead && covers(z, P.x, P.y, P.r)) hitMe(z.by, z.dmg); return; }
      if (z.k === 'l' && z.dmg) { const vx = P.x - z.x, vy = P.y - z.y, al = vx * Math.cos(z.a) + vy * Math.sin(z.a), sd = Math.abs(vy * Math.cos(z.a) - vx * Math.sin(z.a)); for (let i = 1; i < 9; i++) burst(z.x + Math.cos(z.a) * i * z.len / 9, z.y + Math.sin(z.a) * i * z.len / 9, '#ff7a3a', 3, 160); shake = Math.max(shake, 6); if (!P.dead && al > 0 && al < z.len && sd < z.wd + P.r * 0.4) hitMe(z.by, z.dmg); } if (z.k === 'r') { const r = (z.r1 + z.r2) / 2, d2 = Math.hypot(z.x - P.x, z.y - P.y); W.bolts.push({ k: 'ring', x: z.x, y: z.y, r: z.r2, t: 0, T: 0.3, col: '#ff7a3a' }); for (let i = 0; i < 16; i++) { const q = i * TAU / 16; burst(z.x + Math.cos(q) * r, z.y + Math.sin(q) * r, '#ff7a3a', 3, 170); } shake = Math.max(shake, 7); G.snd('hit'); if (!P.dead && d2 > z.r1 - P.r * 0.3 && d2 < z.r2 + P.r * 0.3) hitMe(z.by, z.dmg); return; } if (z.k !== 'c') return; if (z.zap) { W.bolts.push({ k: 'bolt', x: z.x + rnd(-30, 30), y: z.y - 230, x2: z.x, y2: z.y, t: 0, T: 0.2, col: '#ffd84a' }); G.snd('bolt'); } if (z.burn) W.pools.push({ x: z.x, y: z.y, r: z.r * 0.82, t: 0, T: z.burn, c: 0.3, dmg: z.dmg * 0.24, by: z.by, ember: true }); if (z.pool) W.pools.push({ x: z.x, y: z.y, r: z.r, t: 0, c: 0.4, dmg: z.dmg * (z.lob ? 0.28 : 0.35), by: z.by, T: z.lob ? z.pool : 7, acid: z.lob ? SPIT[W.zi] : '' }); W.bolts.push({ k: 'ring', x: z.x, y: z.y, r: z.r, t: 0, T: 0.25, col: '#ff7a3a' }); burst(z.x, z.y, '#ff7a3a', 12, 220); shake = Math.max(shake, 4); if (!P.dead && Math.hypot(z.x - P.x, z.y - P.y) < z.r + P.r * 0.5) hitMe(z.by, z.dmg); });
    W.drops = W.drops.filter((q) => {
      q.t += dt; q.wait -= dt; if (q.pop && q.t >= 0) popped(q); const d = Math.hypot(q.x - P.x, q.y - P.y);
      if (q.far && d > 60) q.far = false;
      if (P.dead || q.wait > 0 || q.far || d > 26 || !G.canPick(q.it)) { if (d < 26 && !q.told && !P.dead && q.wait <= 0 && !q.far) { q.told = true; G.toast('가방이 가득 찼습니다'); } if (d > 60) q.told = false; return true; }
      q.took = true; const sold = G.onPick(q.it); if (sold) txt(P.x, P.y - 40, '+' + num(Math.abs(sold)) + ' 골드', '#ffce5a', 13); G.snd(sold > 0 ? 'coin' : 'take'); return false;
    });
    W.orbs = W.orbs.filter((o) => { o.t += dt; const d = Math.hypot(o.x - P.x, o.y - P.y); if (P.dead) return true; if (d < 80 && R.hp < st.hp && !st.u.hunger) { o.x += (P.x - o.x) * 6 * dt; o.y += (P.y - o.y) * 6 * dt; if (d < 18) { const v = st.hp * 0.15 * (1 + st.a.pot / 100); heal(v); txt(P.x, P.y - 34, '+' + num(v), '#8fe08a', 14); return false; } } return true; });
    if (!P.dead) smash(P.x, P.y, 14);
    W.objs.forEach((o) => {
      if (o.k === 'shop') { const d = Math.hypot(o.x - P.x, o.y - P.y); if (d > 72) o.met = false; else if (d < 42 && !o.met && !P.dead && inp.idle < 1.5) { o.met = true; G.onShop(o); } return; } // 직접 걸어왔을 때만 말을 건다
      if (o.k === 'altar') { // 직접 걸어와서 서 있을 때만 바친다. 저절로 사냥하다 지나가는 것은 세지 않는다
        if (o.used || P.dead) return; o.h = Math.hypot(o.x - P.x, o.y - P.y) < 30 && inp.idle < 1.5 ? o.h + dt : 0; if (o.h < 0.8) return;
        o.used = true; o.h = 0; const v = R.hp / 2; R.hp = Math.max(1, v); P.flash = 0.2; txt(P.x, P.y - 34, '-' + num(v), '#ff5a4a', 20); txt(P.x, P.y - 62, '전리품 ' + G.bless(), '#ffce5a', 24); burst(o.x, o.y - 12, '#c8221a', 34, 260); W.bolts.push({ k: 'ring', x: o.x, y: o.y, r: 110, t: 0, T: 0.5, col: '#ff3a2a' }); shake = 8; G.snd('altar'); G.buzz([40, 30, 80]); return;
      }
      if (o.k === 'cage') { // 지키는 악마를 치우고 곁에 1초 서 있으면 열린다
        if (o.used || P.dead) return; const d = Math.hypot(o.x - P.x, o.y - P.y); if (d > 52) { o.h = 0; return; } if (W.en.some((e) => e.aw && Math.hypot(e.x - o.x, e.y - o.y) < 130)) return;
        if ((o.h += dt) < 1) return; o.used = true; G.onFree(o.who); folkIn(o.x, o.y + 20); F.say = 3.6; title('구출', FOLK[o.who].n, '#9fe8ff'); W.bolts.push({ k: 'ring', x: o.x, y: o.y, r: 90, t: 0, T: 0.5, col: '#9fe8ff' }); burst(o.x, o.y - 16, '#8a8478', 16, 190); shake = 5; G.snd('chest'); G.snd('bless'); G.buzz([30, 40, 60]); return;
      }
      if (o.k === 'urn' || o.used || P.dead || Math.hypot(o.x - P.x, o.y - P.y) > 30) return;
      if (o.k === 'shrine') { o.used = true; buff = { k: o.s, t: 20, c: 0 }; const q = SHRINE[o.s]; W.bolts.push({ k: 'ring', x: o.x, y: o.y, r: 110, t: 0, T: 0.5, col: q[1] }); txt(P.x, P.y - 54, q[0], q[1], 24); G.snd('bless'); G.buzz(30); return; }
      if (o.k === 'spring') { if (R.hp >= st.hp * 0.97) return; o.used = true; heal(st.hp * 0.45); txt(P.x, P.y - 40, '+' + num(st.hp * 0.45), '#8fe08a', 22); G.snd('good'); } else {
        o.used = true; G.snd('chest'); shake = 6; const v = Math.round((6 + 2 * W.f) * (1 + st.a.gold / 100)); R.gold += v; coins(o.x, o.y, 10); txt(o.x, o.y - 44, '+' + num(v) + ' 골드', '#ffce5a', 14); W.bolts.push({ k: 'ring', x: o.x, y: o.y, r: 84, t: 0, T: 0.45, col: '#ffce5a' });
        G.chest().forEach((it, i) => drop(it, o.x + (i % 2 ? 30 : -30) * (i ? 1 : 0), o.y + 38, null, 0.3 + i * 0.25, o));
        for (let i = 0; i < 6; i++) { const m = pick(ZONES[W.zi].m), q = i * TAU / 6, e = foe('mob', m[0], m[1] ? [m[1]] : [], W.f, o.x + Math.cos(q) * 105, o.y + Math.sin(q) * 105, 99); e.aw = true; e.stun = 0.6; fit(e); W.en.push(e); burst(e.x, e.y, '#d45cff', 8); }
      }
    });
    // 귀환은 2초를 버텨야 된다. 쫓기면서 다음 층으로 갈 때도 같다(P.way: 갈림길의 차례, -1은 귀환). 맞으면 처음부터 다시 센다(hitMe)
    if (P.home > 0 && P.way >= 0 && W.pen) { P.home = 0; G.onNear(); }
    if (P.home > 0 && !P.dead) { P.home -= dt; if (P.home <= 0) { if (P.way < 0) G.onHome(); else G.onWay(P.way); } }
  }
  function fx(dt) {
    W.nums = W.nums.filter((n) => (n.t += dt) < 0.75);
    W.parts = W.parts.filter((p) => { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 1 - 4 * dt; p.vy *= 1 - 4 * dt; return p.t < p.T; });
    W.bolts = W.bolts.filter((b) => (b.t += dt) < b.T);
    W.dead = W.dead.filter((q) => { q.t += dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 1 - 2.6 * dt; q.vy *= 1 - 2.6 * dt; q.r += q.vr * dt; return q.t < q.T; });
    if (W.ban && (W.ban.t += dt) > W.ban.T) W.ban = null;
    if (W.soon > 0 && !W.ban && (W.soon -= dt) <= 0) { title(W.f < ZONES.length * 10 ? ZONES[W.zi + 1].n : `${W.f + 1}층`, `개방  ${W.f + 1}층부터 입장`, '#ffce5a'); W.ban.way = true; G.snd('good'); G.buzz(40); }
    if (W.rec > 0 && !W.ban && !W.cine && !P.dead && (W.rec -= dt) <= 0) { title('최고 기록', `마왕성 ${W.f}층`, '#ffce5a'); for (let i = 0; i < 3; i++) W.bolts.push({ k: 'ring', x: P.x, y: P.y, r: 70 + i * 60, t: -i * 0.08, T: 0.7, col: i % 2 ? '#fff2c0' : '#ffce5a' }); burst(P.x, P.y - 10, '#ffce5a', 24, 280); G.snd('good'); G.buzz([30, 40, 60]); } // 층 이름이 지나간 뒤에 뜬다
    if (W.cut && (W.cut.t += dt) > W.cut.T) W.cut = null;
    if (W.say && (W.say.t += dt) > W.say.T) W.say = null;
    if (W.cine) { const q = W.cine, was = q.t; q.t += dt; if (was < 0.5 && q.t >= 0.5) shake = calm ? 0 : 9; if (q.t > q.T) W.cine = null; }
    W.coin = W.coin.filter((q) => {
      q.t += dt; if (q.t < 0.45) { q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 1 - 5 * dt; q.vy *= 1 - 5 * dt; return true; }
      const dx = P.x - q.x, dy = P.y - 10 - q.y, d = Math.hypot(dx, dy) || 1, v = (240 + (q.t - 0.45) * 900) * dt; if (d < v + 9) { G.snd('coin'); return false; } q.x += dx / d * v; q.y += dy / d * v; return q.t < 3;
    });
    shake = Math.max(0, shake - dt * 28); W.cm += ((W.pen ? 0.42 : 0) - W.cm) * Math.min(1, 3.5 * dt);
  }

  /* ---------- 임시 그림 ---------- */
  const el = (x, y, rx, ry, col) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); c.fill(); };
  const box = (x, y, w, h, r, col) => { c.fillStyle = col; c.beginPath(); if (c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h); c.fill(); };
  function blade(t, col) { if (t === 'staff') el(33, 0, 9, 9, 'rgba(255,150,60,.35)'); drawHeld(c, t, col); }
  // 사람 모양. o: {s 크기, body, skin, cape, hood, helm, w 무기, wc, a 방향, sw 휘두름, side, ph 걸음, mv, white, shield}
  function fig(g, x, y, o) {
    const old = c; c = g; const s = o.s || 1, fx2 = Math.cos(o.a) >= 0 ? 1 : -1, C = (v) => (o.white ? '#fff' : v), b = o.mv ? Math.abs(Math.sin(o.ph)) * 2.4 : Math.sin(o.ph * 0.4) * 0.6, lg = o.mv ? Math.sin(o.ph) * 4.5 : 0;
    c.save(); c.translate(x, y); c.scale(s, s); el(0, 9, 12, 5, 'rgba(0,0,0,.4)');
    c.save(); c.translate(0, -b);
    if (o.cape) { c.fillStyle = C(o.cape); c.beginPath(); c.moveTo(-5 * fx2, -15); c.quadraticCurveTo(-17 * fx2, -4, (-13 - lg * 0.6) * fx2, 8); c.lineTo(3 * fx2, 6); c.fill(); }
    const wp = () => {
      if (!o.w) return; c.save(); const p = 1 - o.sw; // 0 → 1
      let ang = o.a, ox = 0;
      if (o.sw > 0) { if (o.w === 'dagger' || o.w === 'spear') ox = Math.sin(p * Math.PI) * 12; else if (o.w === 'bow' || o.w === 'staff') ox = -o.sw * 4; else if (o.w === 'axe') ang += (p * TAU) * o.side; else if (o.w === 'mace') ang += (-1.5 + Math.min(1, p * 2.2) * 1.6) * fx2; else ang += (-1.3 + Math.min(1, p * 1.8) * 2.6) * o.side; } else ang = o.rest != null ? o.rest : fx2 > 0 ? -0.75 : Math.PI + 0.75;
      const gx = Math.cos(ang) * (9 + ox), gy = -7 + Math.sin(ang) * (7 + ox); c.strokeStyle = C(o.pad || o.body); c.lineCap = 'round'; c.lineWidth = 4.2; c.beginPath(); c.moveTo(Math.cos(ang) * 5, -11); c.lineTo(gx, gy); c.stroke(); // 팔
      c.translate(gx, gy); c.rotate(ang); blade(o.w, C(o.wc)); el(0.6, 0, 3, 3, C(o.hand || o.skin)); c.restore();
    };
    const up = Math.sin(o.a) < -0.35 && o.sw > 0; if (up) wp();
    box(-6, 1 + Math.max(0, lg) * 0.3, 5, 9 - Math.max(0, lg), 2, C('#2a2320')); box(1.5, 1 + Math.max(0, -lg) * 0.3, 5, 9 - Math.max(0, -lg), 2, C('#2a2320'));
    box(-8, -16, 16, 19, 5, C(o.body)); box(-8, -4, 16, 3, 1, C(o.belt || '#4a3524'));
    el(-8, -13, 4.6, 4, C(o.pad || o.belt || '#2b2422')); el(8, -13, 4.6, 4, C(o.pad || o.belt || '#2b2422'));
    el(0, -21, 6.8, 7.2, C(o.skin));
    if (o.helm) { c.fillStyle = C(o.helm); c.beginPath(); c.moveTo(-7.8, -15); c.lineTo(-7.8, -23); c.quadraticCurveTo(-6, -30.5, 0, -31); c.quadraticCurveTo(6, -30.5, 7.8, -23); c.lineTo(7.8, -15); c.lineTo(4.6, -18); c.lineTo(4.6, -21.5); c.lineTo(-4.6, -21.5); c.lineTo(-4.6, -18); c.fill(); } else if (o.hood) { c.fillStyle = C(o.hood); c.beginPath(); c.moveTo(-9, -13); c.quadraticCurveTo(-10, -27, 0, -32); c.quadraticCurveTo(10, -27, 9, -13); c.lineTo(5, -17); c.quadraticCurveTo(5, -25, 0, -26); c.quadraticCurveTo(-5, -25, -5, -17); c.fill(); }
    if (o.horn) { c.fillStyle = C(o.horn); [-1, 1].forEach((q) => { c.beginPath(); c.moveTo(q * 3.5, -28); c.quadraticCurveTo(q * 13, -30, q * 11.5, -41); c.quadraticCurveTo(q * 8, -33, q * 7.5, -25); c.fill(); }); }
    c.fillStyle = o.eye || '#1a1412'; c.fillRect(-0.6 * fx2 - 1, -21.5, 2, 1.8); c.fillRect(3.4 * fx2 - 1, -21.5, 2, 1.8);
    if (o.shield) { el(9 * fx2, -6, 6, 9, C('#8a8478')); el(9 * fx2, -6, 2, 3, C('#5a554c')); }
    if (!up) wp();
    c.restore(); c.restore(); c = old;
  }
  // 사냥개. o: { s 크기, f 보는 쪽(1이나 -1), ph 걸음, mv, bite 0~1, lv, lie 쓰러짐, wag, t 시간, white, item 문 것의 빛깔, wild 길들지 않은 지옥견 }
  function hnd(g, x, y, o) {
    const old = c; c = g; const C = (v) => (o.white ? '#fff' : v), king = o.lv >= DOG.king, t = o.t || 0, b = o.wild ? '#7c2f26' : o.lie ? '#4c2226' : king ? '#4a3a40' : '#a39da6', b2 = o.wild ? '#561f1a' : o.lie ? '#381a1d' : king ? '#2e2428' : '#7b7580', q = o.mv ? Math.sin(o.ph) * 5.5 : 0, hop = o.mv ? Math.abs(Math.sin(o.ph)) * 2.6 : 0;
    const leg = (x0, d) => { c.beginPath(); c.moveTo(x0, -4); c.lineTo(x0 + d, 8 + hop); c.stroke(); };
    c.save(); c.translate(x, y); c.scale(o.s * o.f, o.s); el(0, 8, 15, 5, 'rgba(0,0,0,.42)'); if (o.lie) { c.translate(0, 5); c.scale(1, 0.66); } c.translate((o.bite || 0) * 9, -hop); c.lineCap = 'round';
    if (king) for (let i = 0; i < 6; i++) { const u = (t * 1.9 + i * 0.37) % 1; el(9 - i * 4.4 - u * 5, -13 - u * 11 + i * 0.6, 4.4 * (1 - u) + 1, 5.4 * (1 - u) + 1, `rgba(255,${120 + i * 14},50,${0.72 * (1 - u)})`); }
    c.strokeStyle = C(b2); c.lineWidth = 3.1; leg(-8, q); leg(7, -q);
    c.strokeStyle = C(b); c.lineWidth = 3.6; c.beginPath(); c.moveTo(-10, -8); c.quadraticCurveTo(-17, -9, -19.5, -16 + (o.wag ? Math.sin(t * 17) * 4 : Math.sin(t * 5) * 1.6)); c.stroke(); c.lineWidth = 3.3; leg(-5.5, -q); leg(9.5, q);
    el(-1, -7, 12.2, 6, C(b)); el(7, -8.4, 6.6, 6.8, C(b)); el(-1, -4.2, 9, 2.6, C(o.lie || king || o.wild ? b2 : '#c9c3ca'));
    if (!o.lie && !o.wild) { c.fillStyle = C('#c02a1e'); c.beginPath(); c.moveTo(4.4, -15.4); c.lineTo(12.4, -7.4); c.lineTo(8.6, -3.4); c.lineTo(1.6, -11.6); c.fill(); const w = Math.sin(t * 7) * 1.6; c.beginPath(); c.moveTo(4, -12.6); c.lineTo(-6.5, -16.5 + w); c.lineTo(-4.5, -10.4 + w); c.fill(); }
    el(13.4, -14.6, 6.2, 5.5, C(b)); el(18.8, -12.6, 4.6, 3.1, C(b)); c.fillStyle = C(b2); c.beginPath(); c.moveTo(9, -17); c.lineTo(8.2, -26); c.lineTo(14, -19.4); c.fill(); c.beginPath(); c.moveTo(12.6, -18.6); c.lineTo(13.6, -26.4); c.lineTo(17, -18.4); c.fill();
    el(22.9, -13.7, 1.6, 1.4, '#15100f'); if (o.lie) { c.strokeStyle = '#15100f'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(13.6, -15.4); c.lineTo(16.4, -15.4); c.stroke(); } else el(15.2, -15.6, 1.4, 1.5, king || o.wild ? '#ffd84a' : '#3a2410');
    if (o.lv >= DOG.fire && !o.lie) el(19.6, -10, 3.6 + Math.sin(t * 13) * 0.5, 1.9, 'rgba(255,140,50,.8)'); if (o.item) { el(21, -8.6, 6, 6, o.item); el(19.6, -10, 2, 2, '#fff'); }
    c.restore(); c = old;
  }
  const dogSize = (lv) => 0.98 + 0.016 * lv;
  function heroLook(eq) { return { body: eq.a ? ['#57524c', '#46604a', '#42557c', '#5d467a', '#8a6230'][eq.a.r] : '#4d3a30', pad: eq.a ? ['#7d776e', '#64856a', '#6480b4', '#8667ac', '#c08a3c'][eq.a.r] : '#5f4a3c', skin: '#c49a7a', hood: '#3b2723', helm: eq.h ? ['#7d786f', '#5f8a62', '#6080b8', '#8c68b4', '#c48a36'][eq.h.r] : '', cape: '#7a1c16', hand: eq.g ? ['#8f887e', '#6f9676', '#6f90c8', '#9676c0', '#d09a46'][eq.g.r] : '', w: (eq.w && eq.w.t) || 'sword', wc: eq.w ? ['#c9c5bd', '#bfe8bb', '#b5d0ff', '#e0c2ff', '#ffce7a'][eq.w.r] : '#c9c5bd' }; }
  // 졸개는 한 층에 백 마리가 넘고 같은 모습이 많아서, 걸음마다 한 번 그려 둔 그림을 찍는다. 때리거나 터지려는 순간과 정예부터는 그때그때 그린다
  const shelf = new Map(), desk = document.createElement('canvas'), dg = desk.getContext('2d', { willReadFrequently: true }); let shelfK = '';
  function beast(e) {
    if (e.k !== 'mob' || e.box || (e.act && e.wind > 0)) return sketch(e);
    const z = Math.min(2, dpr * sc), on = e.aw && e.stun <= 0, n = on ? 16 : 12, fr = Math.floor((e.ph / (TAU * 2) % 1) * n), white = e.flash > 0, key = (e.tr[0] || '') + (white ? 'w' : (on ? 'm' : 's') + fr), s = e.r / 12, rx = Math.ceil(s * 58), ry = Math.ceil(s * 62), h = ry + Math.ceil(s * 18); if (shelfK !== W.zi + '/' + z) { shelfK = W.zi + '/' + z; shelf.clear(); }
    let q = shelf.get(key); if (!q) {
      const w = desk.width = Math.ceil(rx * 2 * z), h2 = desk.height = Math.ceil(h * z), old = c, was = [e.x, e.y, e.a, e.ph, W.t]; dg.scale(z, z); c = dg; e.x = rx; e.y = ry; e.a = 0; e.ph = white ? 0 : (fr + 0.5) / n * TAU * 2; W.t = 1.7; sketch(e); [e.x, e.y, e.a, e.ph, W.t] = was; c = old;
      const d = dg.getImageData(0, 0, w, h2).data; let x0 = w, x1 = 0, y0 = h2, y1 = 0; for (let y = 0, i = 3; y < h2; y++) for (let x = 0; x < w; x++, i += 4) if (d[i]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y; } // 빈 둘레는 잘라 낸다
      const im = document.createElement('canvas'); im.width = Math.max(1, x1 - x0 + 1); im.height = Math.max(1, y1 - y0 + 1); im.getContext('2d').drawImage(desk, -x0, -y0); q = { im, x: x0 / z - rx, y: y0 / z - ry, w: im.width / z, h: im.height / z }; shelf.set(key, q);
    }
    if (Math.cos(e.a) >= 0) c.drawImage(q.im, e.x + q.x, e.y + q.y, q.w, q.h); else { c.save(); c.translate(e.x, e.y); c.scale(-1, 1); c.drawImage(q.im, q.x, q.y, q.w, q.h); c.restore(); }
  }
  function sketch(e) {
    const C = (v) => (e.flash > 0 ? '#fff' : v), t = e.look != null ? e.look : e.tr[0] || '', s = e.r / 12, sw = (e.act === 'hit' || e.act === 'cast') && e.wind > 0 ? 0.95 : 0, f = Math.cos(e.a) >= 0 ? 1 : -1, hop = Math.abs(Math.sin(e.ph)) * 3;
    if (e.box) { // 곧 열릴 관
      const u = clamp(1 - e.box / 5.5, 0, 1), x = e.x + Math.sin(W.t * (14 + u * 30)) * u * 3, y = e.y, lid2 = (k, col) => { c.fillStyle = C(col); c.beginPath(); [[-9, -34], [9, -34], [15, -20], [9, 10], [-9, 10], [-15, -20]].forEach(([a, b]) => c.lineTo(x + a * k, y - 12 + (b + 12) * k)); c.fill(); };
      el(e.x, y + 10, 19, 7, 'rgba(0,0,0,.45)'); c.strokeStyle = u > 0.7 ? '#ff6a4a' : '#8fe08a'; c.lineWidth = 2.6; c.beginPath(); c.ellipse(e.x, y + 9, 26, 11, 0, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - u)); c.stroke(); lid2(1.14, '#8fe08a'); lid2(1, '#33271e'); lid2(0.78, '#6b523c'); box(x - 1.6, y - 29, 3.2, 25, 1, C('#c9a24a')); box(x - 6, y - 23, 12, 3.2, 1, C('#c9a24a')); if (u > 0.25) { c.globalAlpha = u; lid2(0.3 + u * 0.3, '#8fe08a'); c.globalAlpha = 1; } return;
    }
    if (e.k === 'imp') { // 금화 자루를 멘 임프
      const y = e.y - (e.aw ? hop * 2 : Math.sin(W.t * 2.4) * 0.8); el(e.x, e.y + 9, 15, 5, 'rgba(0,0,0,.4)'); el(e.x, y - 10, 32, 32, 'rgba(255,206,90,.14)');
      c.strokeStyle = C('#4e2360'); c.lineWidth = 3.6; c.lineCap = 'round'; [-1, 1].forEach((q) => { c.beginPath(); c.moveTo(e.x + q * 3, y - 2); c.lineTo(e.x + q * 4 + (e.aw ? Math.sin(e.ph + q * 1.6) * 5 : 0), e.y + 9); c.stroke(); });
      el(e.x - 11 * f, y - 14, 12.5, 13.5, C('#b4832f')); el(e.x - 14 * f, y - 19, 4, 5, C('#e6bb62')); box(e.x - 12 * f - 3.5, y - 31, 7, 7, 2, C('#6f4a1c'));
      el(e.x, y - 8, 7.5, 9, C('#6f3484')); el(e.x + 3 * f, y - 20, 8, 7.2, C('#9148aa')); c.fillStyle = C('#9148aa'); [-1, 1].forEach((q) => { c.beginPath(); c.moveTo(e.x + 3 * f + q * 6, y - 23); c.lineTo(e.x + 3 * f + q * 15, y - 29); c.lineTo(e.x + 3 * f + q * 7, y - 17); c.fill(); });
      el(e.x + 5.5 * f, y - 21, 2.1, 2.1, '#ffe25a'); el(e.x + 0.5 * f, y - 21, 1.9, 1.9, '#ffe25a'); return;
    }
    if (e.k === 'ghost' || e.k === 'mine') {
      const it = e.items.find((q) => q.s === 'w'); if (e.aw && e.fm.includes('orbit')) for (let i = 0; i < 3; i++) { const q = (e.oa || 0) + i * TAU / 3; c.save(); c.translate(e.x + Math.cos(q) * 50, e.y - 6 + Math.sin(q) * 50); c.rotate(q + Math.PI / 2); c.translate(-12, 0); blade('dagger', '#8ff0cc'); c.restore(); }
      c.globalAlpha = 0.86; el(e.x, e.y - 8, 26, 30, 'rgba(95,224,176,.13)');
      fig(c, e.x, e.y + Math.sin(W.t * 2.4 + e.ph) * 2 - 3, { body: '#2f7a62', skin: '#a8f0d6', cape: '#1d5646', helm: '#3f9a7c', belt: '#1d5646', eye: '#04130e', w: (it && it.t) || 'sword', wc: it ? RC[it.r] : '#a8f0d6', a: e.a, sw, side: 1, ph: 0, mv: false, white: e.flash > 0, s: 1.12 }); c.globalAlpha = 1; return;
    }
    if (e.k === 'boss') {
      if (W.zi === 3) { // 등 뒤에 삼킨 해가 가려진 채 떠 있다
        const y = e.y - 58, z = (1 + Math.sin(W.t * 2.2) * 0.03) * (e.end === 1 ? 1.25 : 1); el(e.x, y, 88 * z, 88 * z, 'rgba(255,150,50,.1)'); el(e.x, y, 66 * z, 66 * z, 'rgba(255,190,90,.24)');
        c.strokeStyle = 'rgba(255,206,110,.55)'; c.lineWidth = 3; for (let i = 0; i < 14; i++) { const q = i * TAU / 14 + W.t * 0.25, r = (i % 2 ? 74 : 84) * z; c.beginPath(); c.moveTo(e.x + Math.cos(q) * 52 * z, y + Math.sin(q) * 52 * z); c.lineTo(e.x + Math.cos(q) * r, y + Math.sin(q) * r); c.stroke(); }
        el(e.x, y, 53 * z, 53 * z, '#ffd98a'); el(e.x, y, 48 * z, 48 * z, '#090714');
      }
      fig(c, e.x, e.y, { s: 2.7, horn: W.zi === 3 ? '#8a80c8' : '#e8d8b8', body: ['#3a302c', '#5a1018', '#1c1416', '#1b1830'][W.zi], pad: ['#5a524c', '#7d1c26', '#4a1a14', '#3d3670'][W.zi], skin: ['#7e3020', '#a88484', '#8a1812', '#6a60a4'][W.zi], helm: ['#4a4744', '', '#e8b83a', ''][W.zi], cape: ['#2d2622', '#2c1434', '#6d1f1a', '#0d0b1c'][W.zi], eye: '#ffd84a', w: ['mace', 'sword', 'axe', 'scythe'][W.zi], wc: ['#77716a', '#c78bff', '#ffce7a', '#ffd27a'][W.zi], a: e.a, sw: e.wind > 0 ? 0.92 : 0, side: 1, ph: e.ph, mv: e.wind <= 0, white: e.flash > 0 }); return; }
    if (drawFoe(c, e, W.zi, W.t, fig, hnd)) return; // 지역마다 다른 악마는 foes.js
    if (t === 'eva' || t === 'vam') { // 네발짐승
      el(e.x, e.y + 7, 13 * s, 5 * s, 'rgba(0,0,0,.4)'); const b = t === 'eva' ? '#7e2a1c' : '#4c2226', y = e.y - hop; c.strokeStyle = C(b); c.lineWidth = 2.6 * s; c.beginPath(); c.moveTo(e.x - 10 * s * f, y); c.quadraticCurveTo(e.x - 20 * s * f, y - 9 * s, e.x - 23 * s * f, y + Math.sin(e.ph) * 5); c.stroke();
      el(e.x, y, 13 * s, 8 * s, C(b)); el(e.x + 11 * s * f, y - 5 * s, 7 * s, 6 * s, C(b)); el(e.x + 8 * s * f, y - 11 * s, 2.6 * s, 4 * s, C(b)); el(e.x + 14 * s * f, y - 6 * s, 1.8 * s, 1.8 * s, '#ffd84a'); return;
    }
    if (t === 'psn' || t === 'boom') { // 덩어리
      const q = t === 'boom' && e.act === 'boom' ? 1.25 + Math.sin(W.t * 40) * 0.1 : 1 + Math.sin(e.ph * 1.4) * 0.06, b = t === 'boom' ? '#84402c' : '#4c6a2c'; el(e.x, e.y + 8, 14 * s, 5 * s, 'rgba(0,0,0,.4)');
      el(e.x, e.y - 4 * s, 13 * s * q, 12 * s / (q > 1.1 ? 1 : q) * (q > 1.1 ? q : 1), C(b)); el(e.x - 4 * s, e.y - 9 * s, 4 * s, 3 * s, C(t === 'boom' ? '#c0663e' : '#78a044')); el(e.x + 3 * s * f, e.y - 4 * s, 2 * s, 2.6 * s, '#160f0c'); el(e.x + 8 * s * f, e.y - 4 * s, 2 * s, 2.6 * s, '#160f0c'); return;
    }
    const L = { '': { body: '#43221b', skin: '#8e3322', horn: '#a89878', w: 'spear' }, def: { body: '#3a353c', pad: '#5a545e', skin: '#4a434c', horn: '#8a8078', w: 'sword', shield: true }, ref: { body: '#451824', skin: '#7e2838', w: '' }, reg: { body: '#34203e', skin: '#8a6a94', hood: '#40264c', w: 'staff' }, big: { body: '#4f2c1e', pad: '#6a4a36', skin: '#88402a', horn: '#b8a888', w: 'axe' } }[t];
    if (t === 'ref') { c.strokeStyle = C('#d8c8a8'); c.lineWidth = 2.5; for (let i = 0; i < 9; i++) { const a = i * TAU / 9 + 0.2; c.beginPath(); c.moveTo(e.x + Math.cos(a) * 9 * s, e.y - 8 * s + Math.sin(a) * 9 * s); c.lineTo(e.x + Math.cos(a) * 18 * s, e.y - 8 * s + Math.sin(a) * 18 * s); c.stroke(); } }
    fig(c, e.x, e.y, { s: s * 0.95, body: L.body, pad: L.pad, skin: L.skin, hood: L.hood, horn: L.horn, shield: L.shield, w: L.w, wc: '#847e76', eye: '#ffb02a', a: e.a, sw, side: 1, ph: e.ph, mv: e.aw && e.stun <= 0 && !e.wind, white: e.flash > 0 });
  }
  const under = (x, y) => y < topY + 12 || y > botY + 4 || (x > ultX - 14 && y > ultY - 4) || (x < jobR && y < jobY + 4); // 위 막대, 아래 단추, 필살기 단추, 의뢰 글자에 깔리는 자리
  function label(x, y, s, col, z) { if (lid && under(x - lid[0], y - lid[1])) return; c.font = `700 ${z || 12}px system-ui,"Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",sans-serif`; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineWidth = 3.4; c.strokeStyle = 'rgba(0,0,0,.85)'; c.strokeText(s, x, y); c.fillStyle = col; c.fillText(s, x, y); }
  // 곧 터질 자리. 붉은 곳이 다 차오르면 터진다
  function drawZones() {
    W.zones.forEach((z) => {
      if (z.t < 0) return; const p = clamp(z.t / z.T, 0, 1);
      if (z.k === 'q') { c.fillStyle = 'rgba(255,60,40,.17)'; c.fillRect(z.x - z.s, z.y - z.s, z.s * 2, z.s * 2); c.fillStyle = 'rgba(255,60,40,.3)'; c.fillRect(z.x - z.s * p, z.y - z.s * p, z.s * 2 * p, z.s * 2 * p); c.strokeStyle = 'rgba(255,90,60,.7)'; c.lineWidth = 2; c.strokeRect(z.x - z.s, z.y - z.s, z.s * 2, z.s * 2); } else if (z.k === 'c') { el(z.x, z.y, z.r, z.r, 'rgba(255,60,40,.16)'); el(z.x, z.y, z.r * p, z.r * p, 'rgba(255,60,40,.3)'); c.strokeStyle = 'rgba(255,90,60,.8)'; c.lineWidth = 2; c.beginPath(); c.arc(z.x, z.y, z.r, 0, TAU); c.stroke(); } else if (z.k === 'r') {
        const band = (r, col) => { c.fillStyle = col; c.beginPath(); c.arc(z.x, z.y, r, 0, TAU); if (z.r1) c.arc(z.x, z.y, z.r1, 0, TAU, true); c.fill(); }; band(z.r2, 'rgba(255,60,40,.17)'); band(z.r1 + (z.r2 - z.r1) * p, 'rgba(255,60,40,.3)'); c.strokeStyle = 'rgba(255,90,60,.8)'; c.lineWidth = 2; [z.r1, z.r2].forEach((r) => { if (r) { c.beginPath(); c.arc(z.x, z.y, r, 0, TAU); c.stroke(); } });
      } else if (z.k === 'd') { // 등불 밖이 어두워진다
        c.fillStyle = `rgba(16,4,38,${0.3 + 0.5 * p})`; c.beginPath(); c.rect(z.x - z.r, z.y - z.r, z.r * 2, z.r * 2); z.safe.forEach((s) => { c.moveTo(s.x + s.r, s.y); c.arc(s.x, s.y, s.r, 0, TAU); }); c.fill('evenodd');
        z.safe.forEach((s) => { el(s.x, s.y, s.r, s.r, 'rgba(255,214,120,.2)'); c.strokeStyle = '#ffe28a'; c.lineWidth = 3; c.beginPath(); c.arc(s.x, s.y, s.r, 0, TAU); c.stroke(); c.globalAlpha = 0.7; c.lineWidth = 2; c.beginPath(); c.arc(s.x, s.y, s.r * (1.9 - 0.9 * p), 0, TAU); c.stroke(); c.globalAlpha = 1; box(s.x - 5, s.y - 12, 10, 14, 2, '#5a4422'); box(s.x - 3.5, s.y - 10, 7, 10, 1, '#fff2c0'); el(s.x, s.y - 5, 15, 15, 'rgba(255,226,138,.3)'); });
      } else if (z.slit) { // 칼길
        c.save(); c.translate(z.x, z.y); c.rotate(z.a); c.fillStyle = `rgba(255,70,50,${0.12 + 0.22 * p})`; c.fillRect(0, -z.wd, z.len, z.wd * 2); c.fillStyle = `rgba(255,${200 + 55 * p | 0},${180 + 75 * p | 0},${0.45 + 0.5 * p})`; c.fillRect(0, -0.8 - p, z.len, 1.6 + 2 * p); c.restore();
      } else if (z.cut) { // 한쪽을 통째로 가르기: 금이 또렷해야 어디로 넘어갈지 보인다
        c.save(); c.translate(z.x, z.y); c.rotate(z.a); c.fillStyle = `rgba(255,60,40,${0.14 + 0.24 * p * p})`; c.fillRect(0, -z.wd, z.len, z.wd * 2); c.restore(); c.lineCap = 'round'; c.strokeStyle = `rgba(255,190,140,${0.5 + 0.5 * p})`; c.lineWidth = 2 + 3 * p; c.beginPath(); c.moveTo(z.cut[0], z.cut[1]); c.lineTo(z.cut[2], z.cut[3]); c.stroke();
      } else { c.save(); c.translate(z.x, z.y); c.rotate(z.a); c.fillStyle = z.ice ? 'rgba(90,170,255,.2)' : 'rgba(255,60,40,.18)'; c.fillRect(0, -z.wd, z.len, z.wd * 2); c.fillStyle = z.ice ? 'rgba(130,210,255,.4)' : 'rgba(255,60,40,.32)'; c.fillRect(0, -z.wd, z.len * p, z.wd * 2); c.restore(); }
    });
  }
  function drawPen() { // 둘레를 막은 불길
    const q = W.pen, k = clamp(q.t / 0.45, 0, 1), n = 34; c.lineCap = 'round'; c.strokeStyle = 'rgba(255,80,30,.24)'; c.lineWidth = 20; c.beginPath(); c.arc(q.x, q.y, q.r + 6, -Math.PI / 2, -Math.PI / 2 + TAU * k); c.stroke(); c.strokeStyle = q.col; c.lineWidth = 2.5; c.beginPath(); c.arc(q.x, q.y, q.r, -Math.PI / 2, -Math.PI / 2 + TAU * k); c.stroke();
    for (let i = 0; i < n * k; i++) { const a = -Math.PI / 2 + i * TAU / n, z = 1 + Math.sin(W.t * 11 + i * 2.3) * 0.3, x = q.x + Math.cos(a) * (q.r + 7), y = q.y + Math.sin(a) * (q.r + 7); el(x, y - 7 * z, 6.5, 13 * z, 'rgba(255,90,30,.5)'); el(x, y - 5 * z, 3.2, 8 * z, '#ffc266'); }
  }
  // 적 위에 덧그리는 것: 방패, 뻗은 별, 되살리는 기도
  function drawMore(e) {
    if (e.sd != null && e.aw && !(e.gb > 0) && e.stun <= 0) { const r = e.r + 11, y = e.y - 6, hit = W.t - (e.bf || -9) < 0.09; c.lineCap = 'round'; [[8.5, 'rgba(14,14,20,.8)'], [5, hit ? '#fff' : '#aab7c8'], [1.6, hit ? '#fff' : '#eef3f8']].forEach(([w, col]) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(e.x, y, r, e.sd - 0.85, e.sd + 0.85); c.stroke(); }); }
    if (e.daze > 0) for (let i = 0; i < 3; i++) { const a = W.t * 5 + i * TAU / 3; el(e.x + Math.cos(a) * e.r * 1.1, e.y - e.r * 2.5 + Math.sin(a) * 4, 3.4, 3.4, '#ffe27a'); }
    if (e.act === 'pray' && e.wind > 0) { const u = clamp(1 - e.wind / 1.15, 0, 1); c.strokeStyle = `rgba(143,224,138,${0.35 + 0.5 * u})`; c.lineWidth = 2.5; c.beginPath(); c.ellipse(e.x, e.y + 8, 26, 12, 0, -Math.PI / 2, -Math.PI / 2 + TAU * u); c.stroke(); (e.pr || []).forEach((q) => { if (!W.fell.includes(q)) return; el(q.x, q.y + 4, 15, 7, `rgba(143,224,138,${0.12 + 0.3 * u})`); c.lineWidth = 1.5; c.beginPath(); c.moveTo(e.x, e.y - 14); c.lineTo(q.x, q.y); c.stroke(); }); }
    if (e.act === 'curl' && e.wind > 0) { const u = clamp(1 - e.wind / 0.78, 0, 1); c.strokeStyle = '#e6ddc8'; c.lineWidth = 2.4; c.lineCap = 'round'; for (let i = 0; i < 10; i++) { const a = i * TAU / 10 + W.t * 2, r0 = e.r, r1 = e.r + 5 + u * 13; c.beginPath(); c.moveTo(e.x + Math.cos(a) * r0, e.y - 7 + Math.sin(a) * r0); c.lineTo(e.x + Math.cos(a) * r1, e.y - 7 + Math.sin(a) * r1); c.stroke(); } }
  }
  function draw() {
    const R = G.run(); if (!R) return;
    let E = P.ult && P.ult.w === 'sword' ? P.ult : P; // 난무 중에는 화면이 처음 자리에 머문다
    if (W.cine) { const q = W.cine, s = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, k = Math.min(s(q.t / 0.45), s((q.T - q.t) / 0.35)); E = { x: P.x + (q.e.x - P.x) * k, y: P.y + (q.e.y - 20 - P.y) * k }; }
    const cx = W.w > VW ? clamp(E.x - VW / 2, -30, W.w - VW + 30) : (W.w - VW) / 2, cy = clamp(E.y - vh * 0.47, -90, W.h - vh + 190), sx = rnd(-shake, shake), sy = rnd(-shake, shake);
    c.setTransform(dpr * sc, 0, 0, dpr * sc, 0, 0); c.fillStyle = '#0c0b0d'; c.fillRect(0, 0, VW, vh); c.save(); c.translate(-cx + sx, -cy + sy); c.drawImage(ground, 0, 0); lid = [cx, cy];
    // 귀환문과 계단
    const pt = W.portal; if (!shutIn()) for (let i = 0; i < 3; i++) { c.strokeStyle = `rgba(116,184,255,${0.75 - i * 0.2})`; c.lineWidth = 3; c.beginPath(); c.ellipse(pt.x, pt.y, 26 - i * 7 + Math.sin(W.t * 3 + i) * 2, 15 - i * 4, 0, 0, TAU); c.stroke(); } if (!shutIn()) label(pt.x, pt.y + 32, '귀환문', '#9fcbff');
    W.stairs.forEach((s) => {
      if (s.kind === 'hell') { el(s.x, s.y - 8, 46 + Math.sin(W.t * 3) * 3, 40, 'rgba(255,60,20,.16)'); box(s.x - 30, s.y - 44, 60, 66, 6, '#1a0705'); for (let i = 0; i < 4; i++) { c.strokeStyle = `rgba(255,${90 + i * 40},40,${0.95 - i * 0.18})`; c.lineWidth = 3; c.beginPath(); c.ellipse(s.x, s.y - 10, 24 - i * 6 + Math.sin(W.t * 5 + i) * 1.6, 29 - i * 7, 0, 0, TAU); c.stroke(); } label(s.x, s.y + 40, KINDS.hell[0], '#ff6a4a', 16); label(s.x, s.y + 57, KINDS.hell[1], '#ffce5a', 11.5); return; }
      box(s.x - 27, s.y - 22, 54, 44, 4, '#0a090b'); for (let i = 0; i < 5; i++) { c.fillStyle = `rgba(190,180,165,${0.75 - i * 0.14})`; c.fillRect(s.x - 24 + i * 2, s.y + 13 - i * 8, 48 - i * 4, 5); } label(s.x, s.y + 38, s.kind ? KINDS[s.kind][0] : `마왕성 ${W.f + 1}층`, s.kind ? '#ffce5a' : '#e9e4dc', s.kind ? 15 : 12); if (s.kind) label(s.x, s.y + 54, KINDS[s.kind][1], '#ffce5a', 11.5); });
    W.traps.forEach((q) => { if (Math.abs(q.y - cy - vh / 2) < vh / 2 + 220) drawTrap(c, q, W.t); });
    if (W.pen) { c.save(); c.beginPath(); c.arc(W.pen.x, W.pen.y, W.pen.r, 0, TAU); c.clip(); } drawZones(); if (W.pen) { c.restore(); drawPen(); }
    W.pools.forEach((q) => { if (q.fire) { c.globalAlpha = Math.min(1, (q.T - q.t) * 1.6); const z = 10 + Math.sin(W.t * 13 + q.x) * 2; el(q.x, q.y, z + 6, z * 0.75, 'rgba(60,200,150,.4)'); el(q.x, q.y - 3, z * 0.6, z * 0.85, '#8ff0cc'); return; } c.globalAlpha = Math.min(1, ((q.T || 7) - q.t) * 1.5) * 0.85; if (q.ember) { el(q.x, q.y, q.r, q.r * 0.94, 'rgba(150,40,10,.5)'); for (let i = 0; i < 6; i++) { const a = i * 1.05 + q.x, k = q.r * (i % 2 ? 0.62 : 0.3), z = 1 + Math.sin(W.t * 12 + i * 2.1) * 0.3, x = q.x + Math.cos(a) * k, y = q.y + Math.sin(a) * k * 0.9; el(x, y - 5 * z, 6, 11 * z, '#ff7a2a'); el(x, y - 3 * z, 3, 6.5 * z, '#ffd88a'); } return; } if (q.acid) { c.globalAlpha *= 0.55; el(q.x, q.y, q.r, q.r * 0.96, q.acid); c.globalAlpha *= 1.5; el(q.x, q.y, q.r * 0.84, q.r * 0.8, 'rgba(10,16,8,.55)'); for (let i = 0; i < 3; i++) { const u = (q.t * 0.9 + i * 0.37) % 1; el(q.x + Math.cos(i * 2.3 + q.x) * q.r * 0.5, q.y + Math.sin(i * 2.3 + q.x) * q.r * 0.45, 5 * u, 4.4 * u, q.acid); } return; } el(q.x, q.y, q.r, q.r * 0.96, '#4a0c0c'); el(q.x, q.y, q.r * 0.82, q.r * 0.78, '#6e1412'); el(q.x + Math.sin(W.t * 3 + q.x) * q.r * 0.3, q.y + Math.cos(W.t * 2.3) * q.r * 0.3, 6, 5, '#a8241c'); }); c.globalAlpha = 1;
    W.fire.forEach((q) => { c.globalAlpha = 1 - q.t / 2; const z = 9 + Math.sin(W.t * 14 + q.x) * 2; el(q.x, q.y, z + 5, z * 0.7, 'rgba(255,90,30,.45)'); el(q.x, q.y - 3, z * 0.6, z * 0.8, '#ffae42'); }); c.globalAlpha = 1;
    W.drops.forEach((q) => { // 튀어나와 떨어진 뒤에 빛기둥이 솟는다
      if (q.t < 0) return; const col = RC[q.it.r], k = Math.min(1, q.t / 0.35), hh = [0, 34, 60, 95, 150][q.it.r] * clamp((q.t - 0.3) * 6, 0, 1), fly = q.ox != null, x = fly ? q.ox + (q.x - q.ox) * k : q.x, y = fly ? q.oy + (q.y - q.oy) * k : q.y, j = k < 1 ? Math.sin(k * Math.PI) * (fly ? 52 : 30) : 0;
      if (hh > 1) { const g = c.createLinearGradient(0, y - hh, 0, y); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, col); c.globalAlpha = 0.6 + Math.sin(W.t * 4) * 0.15; c.fillStyle = g; c.fillRect(x - 4, y - hh, 8, hh); c.globalAlpha = 1; }
      c.save(); c.translate(x, y); el(0, 2, 11 - j * 0.1, 5 - j * 0.05, 'rgba(0,0,0,.45)'); if (k < 1 && fly) c.rotate((1 - k) * 5 * (q.x < q.ox ? 1 : -1) * 0.25); drawIcon(c, q.it, 0, -9 - j, q.it.r >= 3 ? 30 : 26, col); c.restore();
    });
    W.orbs.forEach((o) => { el(o.x, o.y - 4 + Math.sin(o.t * 5) * 2, 5, 5, '#e2453c'); el(o.x - 1.5, o.y - 6 + Math.sin(o.t * 5) * 2, 1.6, 1.6, '#ffb0a0'); });
    const all = []; if (D) all.push([D.y, 4, D]); if (F) all.push([F.y, 5, F]); W.pil.forEach((p) => all.push([p.y, 0, p])); W.objs.forEach((o) => all.push([o.y, 1, o])); W.en.forEach((e) => all.push([e.y, 2, e])); all.push([P.y, 3, P]); W.dead.forEach((q) => all.push([q.y, 6, q])); all.sort((a, b) => a[0] - b[0]);
    const L = look();
    all.forEach(([, k, o]) => {
      if (o.y < cy - 90 || o.y > cy + vh + 120 || ((o.x < cx - 130 || o.x > cx + VW + 130) && k !== 3)) return;
      if (k === 0) return drawPil(c, o, L, W.t);
      if (k === 6) { const u = o.t / o.T; c.save(); c.globalAlpha = clamp((1 - u) * 2.2, 0, 1); c.translate(o.x, o.y - Math.sin(u * Math.PI) * o.up - 8); c.rotate(o.r); c.translate(-o.e.x, -o.e.y + 8); o.e.flash = u < 0.14 ? 1 : 0; o.e.act = ''; beast(o.e); c.restore(); return; }
      if (k === 1 && o.k === 'urn') { if (o.used) { el(o.x - 4, o.y + 3, 5, 2, '#4a372a'); el(o.x + 5, o.y + 5, 4, 1.8, '#3c2c22'); } else { const z = o.z; el(o.x, o.y + 6 * z, 9 * z, 3.5 * z, 'rgba(0,0,0,.4)'); el(o.x, o.y - 3 * z, 8 * z, 9 * z, '#6a4c38'); el(o.x - 2.5 * z, o.y - 5 * z, 2.4 * z, 4.5 * z, '#85634a'); box(o.x - 5 * z, o.y - 15 * z, 10 * z, 4 * z, 1.5, '#503828'); } return; }
      if (k === 1 && o.k === 'shrine') { const q = SHRINE[o.s]; el(o.x, o.y + 6, 22, 9, 'rgba(0,0,0,.45)'); box(o.x - 17, o.y - 4, 34, 11, 2, '#4a4346'); box(o.x - 9, o.y - 28, 18, 26, 2, '#5c5458'); box(o.x - 13, o.y - 34, 26, 8, 2, '#6d6468'); if (!o.used) { c.globalAlpha = 0.28; el(o.x, o.y - 42, 17, 19, q[1]); c.globalAlpha = 1; el(o.x, o.y - 41 + Math.sin(W.t * 6), 6, 9, q[1]); el(o.x, o.y - 39, 2.6, 4.5, '#fff2d0'); label(o.x, o.y + 24, q[0] + '의 성소', q[1]); } return; }
      if (k === 1 && o.k === 'altar') {
        el(o.x, o.y + 8, 30, 12, 'rgba(0,0,0,.45)'); box(o.x - 25, o.y - 6, 50, 15, 3, '#3a2729'); box(o.x - 18, o.y - 15, 36, 11, 3, '#573639'); el(o.x, o.y - 15, 14, 5.5, o.used ? '#211314' : '#b0170f'); [-22, 22].forEach((q) => { box(o.x + q - 3, o.y - 20, 6, 16, 2, '#c9b48a'); if (!o.used) el(o.x + q, o.y - 24 + Math.sin(W.t * 9 + q), 2.6, 5, '#ff7a3a'); });
        if (!o.used) { label(o.x, o.y + 28, '피의 제단', '#ff7a6a', 13.5); label(o.x, o.y + 45, `체력 절반  전리품 +${LOOT.altar}`, '#ffce5a', 11.5); if (o.h > 0) { c.lineCap = 'round'; c.lineWidth = 5; c.strokeStyle = 'rgba(0,0,0,.5)'; c.beginPath(); c.ellipse(o.x, o.y + 2, 42, 26, 0, 0, TAU); c.stroke(); c.strokeStyle = '#ff4a3a'; c.beginPath(); c.ellipse(o.x, o.y + 2, 42, 26, 0, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(o.h / 0.8, 0, 1)); c.stroke(); } } return;
      }
      if (k === 1 && o.k === 'shop') {
        el(o.x, o.y + 8, 24, 9, 'rgba(0,0,0,.45)'); el(o.x + 26, o.y - 20, 26 + Math.sin(W.t * 5) * 1.5, 26, 'rgba(255,190,90,.16)'); box(o.x - 21, o.y - 30, 17, 32, 6, '#5d4426'); box(o.x - 23, o.y - 36, 21, 8, 4, '#7a5b34'); box(o.x - 20, o.y - 20, 15, 4, 1, '#3b2a17'); // 등짐
        fig(c, o.x, o.y, { s: 1.15, body: '#4d5a3c', pad: '#3a4530', skin: '#b08a68', hood: '#39452e', cape: '#2c3524', belt: '#8a6a34', w: '', a: 0, sw: 0, side: 1, ph: W.t * 2, mv: false });
        c.strokeStyle = '#6b4a2e'; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(o.x + 12, o.y - 2); c.lineTo(o.x + 25, o.y - 33); c.stroke(); box(o.x + 20, o.y - 30, 11, 13, 3, '#3b3026'); box(o.x + 22, o.y - 28, 7, 9, 2, '#ffd27a'); label(o.x, o.y + 28, '떠돌이 상인', '#ffce5a', 13.5); return;
      }
      if (k === 1) { if (o.k === 'spring') { el(o.x, o.y, 30, 19, '#6d6a72'); el(o.x, o.y - 1, 24, 14, o.used ? '#2a2830' : '#4aa3e0'); if (!o.used) { el(o.x + Math.sin(W.t * 2) * 8, o.y - 3, 7, 3, 'rgba(255,255,255,.45)'); label(o.x, o.y + 34, '성수', '#9fcbff'); } } else { el(o.x, o.y + 9, 22, 7, 'rgba(0,0,0,.4)'); box(o.x - 18, o.y - 8, 36, 18, 3, '#6b4322'); box(o.x - 19, o.y - (o.used ? 26 : 19), 38, 13, 5, '#8a5a2e'); if (!o.used) { box(o.x - 4, o.y - 10, 8, 9, 2, '#ffce5a'); label(o.x, o.y + 28, '저주받은 상자', '#ffab3d'); } } }
      if (k === 5) { const q = FOLK[F.k]; fig(c, F.x, F.y, Object.assign({ sw: 0, side: 1 }, q.look, { a: F.a, ph: F.mv ? F.ph : W.t * 5, mv: F.mv })); if (F.say > 0 && !W.ban) label(clamp(F.x, cx + 110, cx + VW - 110), F.y - 46, `“${q.say}”`, '#dff4ff', 12.5); else if (W.t < 3.2 && !P.dead) label(F.x, F.y + 25, q.n, '#9fe8ff', 11.5); return; }
      if (k === 1 && o.k === 'cage') { // 쇠창살 우리
        const q = FOLK[o.who]; el(o.x, o.y + 10, 32, 12, 'rgba(0,0,0,.5)'); box(o.x - 27, o.y + 4, 54, 8, 2, '#3a3536'); if (!o.used) fig(c, o.x, o.y - 2, Object.assign({ sw: 0, side: 1 }, q.look, { w: '', a: Math.sin(W.t * 0.8) > 0 ? 0 : Math.PI, ph: W.t * 4, mv: false }));
        box(o.x - 29, o.y - 50, 58, 7, 3, '#57504f'); el(o.x, o.y - 52, 5, 4, '#57504f'); c.lineCap = 'round'; c.lineWidth = 3; c.strokeStyle = '#7d7571'; (o.used ? [-26, -18, 26] : [-26, -15.6, -5.2, 5.2, 15.6, 26]).forEach((x) => { c.beginPath(); c.moveTo(o.x + x, o.y - 44); c.lineTo(o.x + x, o.y + 6); c.stroke(); });
        if (!o.used) { box(o.x + 7, o.y - 22, 9, 10, 2, '#c9a24a'); label(o.x, o.y + 30, q.n, '#9fe8ff', 13.5); if (o.h > 0) { c.lineWidth = 5; c.strokeStyle = 'rgba(0,0,0,.5)'; c.beginPath(); c.ellipse(o.x, o.y + 6, 46, 24, 0, 0, TAU); c.stroke(); c.strokeStyle = '#9fe8ff'; c.beginPath(); c.ellipse(o.x, o.y + 6, 46, 24, 0, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(o.h, 0, 1)); c.stroke(); } } return;
      }
      if (k === 4) { const l = dogLv(), it = D.run && R.take ? R.bag.find((q) => q.id === R.take[0]) : null; hnd(c, D.x, D.y, { s: dogSize(l), f: D.f, ph: D.ph, mv: D.mv, bite: D.bite, lv: l, lie: D.born > 0, wag: !D.mv && !D.e && !P.dead, t: W.t, white: D.flash > 0, item: it ? RC[it.r] : '' }); if (W.t < 3.2 && !P.dead) label(D.x, D.y + 25, G.dogName(), '#d8cdbd', 11.5); return; }
      if (k === 2) { if (e4(o)) { c.strokeStyle = o.lord ? o.col : 'rgba(199,139,255,.8)'; c.lineWidth = 2.5; c.beginPath(); c.ellipse(o.x, o.y + 8, o.r * 1.5, o.r * 0.75, 0, 0, TAU); c.stroke(); } if (o.flash > 0 && o.k !== 'boss') { c.save(); c.translate(o.x, o.y + 8); c.scale(1.13, 0.87); c.translate(-o.x, -o.y - 8); beast(o); c.restore(); } else if (o.z > 0) { el(o.x, o.y + 8, o.r * 0.9, o.r * 0.4, 'rgba(0,0,0,.4)'); c.save(); c.translate(0, -o.z); beast(o); c.restore(); } else beast(o); if (o.k !== 'imp') drawMore(o); }
      if (k === 3) {
        if (P.dead) { c.save(); c.translate(P.x, P.y); c.rotate(Math.min(1, P.dead * 4) * 1.5); fig(c, 0, 0, Object.assign(heroLook(R.eq), { a: 0, sw: 0, side: 1, ph: 0, mv: false })); c.restore(); if (P.dead > 0.5) { c.globalAlpha = clamp((P.dead - 0.5) * 1.6, 0, 0.9); fig(c, P.x, P.y - (P.dead - 0.5) * 34, { body: '#2f7a62', skin: '#a8f0d6', cape: '#1d5646', helm: '#3f9a7c', eye: '#04130e', w: heroLook(R.eq).w, wc: '#a8f0d6', a: 0, sw: 0, side: 1, ph: 0, mv: false }); c.globalAlpha = 1; } } else {
          if (P.rc > 0 && !P.roll) { c.lineCap = 'round'; c.lineWidth = 2.5; c.strokeStyle = 'rgba(190,225,240,.5)'; c.beginPath(); c.ellipse(P.x, P.y + 8, 19, 9, 0, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - P.rc / ROLL.cd)); c.stroke(); }
          if (P.roll) { const q = P.roll, pr = 1 - q.t / ROLL.t, s = Math.cos(q.a) >= 0 ? 1 : -1, l = Object.assign(heroLook(R.eq), { a: 0, sw: 0, side: 1, ph: 0, mv: false }); el(P.x, P.y + 8, 14, 6, 'rgba(0,0,0,.4)'); for (let i = 2; i >= 0; i--) { c.save(); c.globalAlpha = [1, 0.34, 0.16][i]; c.translate(P.x - Math.cos(q.a) * i * 17, P.y - 11 - Math.sin(q.a) * i * 17); c.rotate(s * (pr - i * 0.1) * TAU); c.scale(0.92, 0.92); c.translate(0, 12); fig(c, 0, 0, l); c.restore(); } } else { arc(); if (P.inv > 0.13 && Math.sin(W.t * 46) > 0) c.globalAlpha = 0.45; fig(c, P.x, P.y, Object.assign(heroLook(R.eq), { a: P.sw > 0 ? P.swA : P.a, sw: P.sw, side: P.side, ph: P.mv ? P.ph : W.t * 5, mv: P.mv, white: P.flash > 0.05 })); c.globalAlpha = 1; }
          if (buff) { const q = SHRINE[buff.k], z = 1 + Math.sin(W.t * 6) * 0.05; c.strokeStyle = q[1]; c.lineWidth = 2.5; c.globalAlpha = buff.t < 4 ? 0.35 + Math.abs(Math.sin(W.t * 7)) * 0.5 : 0.8; c.beginPath(); c.ellipse(P.x, P.y + 8, 24 * z, 12 * z, 0, 0, TAU); c.stroke(); c.globalAlpha = 1; label(P.x, P.y + 32, `${q[0]} ${Math.ceil(buff.t)}`, q[1], 12); }
          if (P.home > 0) { const q = 1 - P.home / 2; el(P.x, P.y + 8, 34, 17, 'rgba(116,184,255,.22)'); c.lineCap = 'round'; c.lineWidth = 5; c.strokeStyle = 'rgba(0,0,0,.5)'; c.beginPath(); c.arc(P.x, P.y - 12, 36, 0, TAU); c.stroke(); c.strokeStyle = '#8fc6ff'; c.beginPath(); c.arc(P.x, P.y - 12, 36, -Math.PI / 2, -Math.PI / 2 + TAU * q); c.stroke(); }
          if (P.sh > 0) { const q = clamp(P.sh / (shieldMax() || 1), 0, 1); el(P.x, P.y - 10, 24, 27, `rgba(116,184,255,${0.08 + q * 0.14})`); c.strokeStyle = `rgba(150,205,255,${0.35 + q * 0.5})`; c.lineWidth = 2; c.beginPath(); c.ellipse(P.x, P.y - 10, 24, 27, 0, 0, TAU); c.stroke(); }
        }
      }
    });
    W.zones.forEach((z) => { if (z.t < 0 || !(z.met || z.lob)) return; const p = clamp(z.t / z.T, 0, 1); if (z.lob) { const x = z.lob[0] + (z.x - z.lob[0]) * p, y = z.lob[1] + (z.y - z.lob[1]) * p - Math.sin(p * Math.PI) * 74; el(x, y, 9, 9, 'rgba(0,0,0,.35)'); el(x, y, 7, 7, SPIT[W.zi]); el(x - 2, y - 2, 2.4, 2.4, '#fff'); return; } const [a, b, d] = z.met === true ? ['rgba(95,224,176,.35)', '#1d5646', '#a8f0d6'] : z.met, h = (1 - p) * 250, x = z.x + h * 0.35, y = z.y - h, r = Math.min(20, z.r * 0.36); el(x, y, r * 1.55, r * 1.55, a); el(x, y, r, r, b); el(x - r * 0.25, y - r * 0.25, r * 0.5, r * 0.5, d); });
    W.kn.forEach((k) => {
      if (k.k === 'fire') { const z = k.big || 1; for (let i = 3; i > 0; i--) el(k.x - Math.cos(k.a) * i * 8 * z, k.y - Math.sin(k.a) * i * 8 * z, (9 - i * 2) * z, (9 - i * 2) * z, `rgba(255,${130 - i * 26},40,${0.5 - i * 0.11})`); el(k.x, k.y, 14 * z, 14 * z, 'rgba(255,120,40,.35)'); el(k.x, k.y, 8 * z, 8 * z, '#ff9a3a'); el(k.x, k.y, 4 * z, 4 * z, '#fff2c0'); return; }
      c.save(); c.translate(k.x, k.y); c.rotate(k.a);
      if (k.k === 'arrow') { c.scale(k.r / 8, k.r / 8); const g = c.createLinearGradient(-46, 0, 8, 0); g.addColorStop(0, 'rgba(255,236,190,0)'); g.addColorStop(1, k.pierce ? 'rgba(255,214,120,.85)' : 'rgba(255,236,190,.5)'); c.fillStyle = g; c.beginPath(); c.moveTo(-46, 0); c.lineTo(4, -3.4); c.lineTo(4, 3.4); c.fill(); c.strokeStyle = '#d9c8a0'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(-16, 0); c.lineTo(6, 0); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(12, 0); c.lineTo(4, -4); c.lineTo(4, 4); c.fill(); } else if (k.k === 'knife') blade('dagger', '#ffe9a8'); else { c.globalAlpha = 0.85 * (1 - k.t / k.T * 0.7); c.fillStyle = k.k === 'lance' ? '#ffe9a8' : '#a8dcff'; c.beginPath(); if (k.k === 'lance') { c.moveTo(k.r * 2, 0); c.lineTo(-k.r * 2, -k.r * 0.6); c.lineTo(-k.r, 0); c.lineTo(-k.r * 2, k.r * 0.6); } else { c.arc(-k.r * 0.7, 0, k.r * 1.2, -1.1, 1.1); c.quadraticCurveTo(k.r * 0.2, 0, -k.r * 0.7 + k.r * 1.2 * Math.cos(1.1), -k.r * 1.2 * Math.sin(1.1)); } c.fill(); }
      c.restore();
    });
    W.met.forEach((q) => { if (q.t < 0) return; const p = clamp(q.t / q.T, 0, 1), h = (1 - p) * 230; if (q.arrow) { if (q.lance) { c.strokeStyle = 'rgba(255,206,110,.35)'; c.lineWidth = 15; c.beginPath(); c.moveTo(q.x, q.y - h - 96); c.lineTo(q.x, q.y - h); c.stroke(); } c.strokeStyle = '#ffe9a8'; c.lineWidth = q.lance ? 5 : 2.4; c.beginPath(); c.moveTo(q.x, q.y - h - (q.lance ? 84 : 26)); c.lineTo(q.x, q.y - h); c.stroke(); } else { el(q.x, q.y, q.r * p, q.r * p * 0.6, 'rgba(255,190,80,.25)'); el(q.x + h * 0.4, q.y - h, 20, 20, 'rgba(255,120,40,.4)'); el(q.x + h * 0.4, q.y - h, 13, 13, st.d.icemeteor ? '#4a8ab0' : '#8a3a1c'); el(q.x + h * 0.4 - 3, q.y - h + 3, 7, 7, st.d.icemeteor ? '#d8f2ff' : '#ffb04a'); } });
    if (st.a.orbit && !P.dead) for (let i = 0; i < st.a.orbit; i++) { const q = P.oa + i * TAU / st.a.orbit, r = 54 * wide(); c.save(); c.translate(P.x + Math.cos(q) * r, P.y - 6 + Math.sin(q) * r); c.rotate(q + Math.PI / 2); c.translate(-12, 0); blade('dagger', st.d.zapblade ? '#ffe27a' : st.d.fireblade ? '#ff9a4a' : '#cfe6ff'); c.restore(); }
    W.shots.forEach((s) => { if (s.cut) { c.save(); c.translate(s.x, s.y); c.rotate(Math.atan2(s.vy, s.vx)); c.globalAlpha = 0.9; c.fillStyle = s.col; c.beginPath(); c.arc(-8, 0, 17, -1.1, 1.1); c.quadraticCurveTo(3, 0, -8 + 17 * Math.cos(1.1), -17 * Math.sin(1.1)); c.fill(); c.restore(); return; } el(s.x, s.y, s.r + 3, s.r + 3, 'rgba(255,255,255,.18)'); el(s.x, s.y, s.r, s.r, s.col); el(s.x - 2, s.y - 2, s.r * 0.35, s.r * 0.35, '#fff'); });
    W.parts.forEach((p) => { c.globalAlpha = 1 - p.t / p.T; c.fillStyle = p.col; c.fillRect(p.x - p.z / 2, p.y - p.z / 2, p.z, p.z); }); c.globalAlpha = 1;
    W.coin.forEach((q) => { const w2 = Math.abs(Math.cos(q.t * 11 + q.vx)) * 4.4 + 1; el(q.x, q.y, w2, 5, '#a8741c'); el(q.x, q.y - 0.8, w2 * 0.8, 4, '#ffd666'); });
    // 횃불이 닿는 데까지만 밝다. 지옥문 안은 더 멀리까지 붉게 보인다
    const dark = W.dark && !W.pen, deep = W.zi === 3 && !W.hell && !W.pen, up = clamp(W.dawn / 2, 0, 1), gl = c.createRadialGradient(E.x, E.y, dark ? 34 : 60, E.x, E.y, (dark ? ODD.see : W.pen ? 372 : deep ? 276 + up * 160 : 318) + Math.sin(W.t * 7) * 3 + Math.sin(W.t * 17) * 2); gl.addColorStop(0, up ? `rgba(255,196,96,${0.09 + up * 0.12})` : 'rgba(255,140,50,.09)'); gl.addColorStop(0.4, up ? `rgba(255,150,60,${0.05 + up * 0.1})` : deep ? 'rgba(14,10,44,.24)' : 'rgba(40,12,4,.2)'); gl.addColorStop(1, W.hell ? 'rgba(46,7,3,.74)' : dark ? 'rgba(2,2,7,.975)' : up ? `rgba(60,26,10,${0.92 - up * 0.52})` : deep ? 'rgba(4,3,14,.93)' : 'rgba(5,2,3,.9)'); c.fillStyle = gl; c.fillRect(cx - 20, cy - 20, VW + 40, vh + 40);
    const see = W.dark ? 96 : 170; if ((deep && !up) || W.dark) W.en.forEach((e) => { const d = Math.hypot(e.x - P.x, e.y - P.y); if (d < see || e.k === 'boss' || e.box) return; c.globalAlpha = clamp((d - see) / 70, 0, 1) * (Math.sin(W.t * 1.3 + e.ph * 3) > -0.94 ? 0.9 : 0); const s = e.r / 12, t = e.look != null ? e.look : e.k === 'mob' || e.k === 'elite' ? e.tr[0] : '', f = Math.cos(e.a) >= 0 ? 1 : -1, q = EYES[t], [x, y, g] = q ? [q[0] * s * f, q[1] * s, q[2] * s] : [1.4 * f * s, 20.5 * s, 2.2 * s]; el(e.x + x - g, e.y - y, 1.9, 1.6, '#ffd27a'); el(e.x + x + g, e.y - y, 1.9, 1.6, '#ffd27a'); c.globalAlpha = 1; }); // 어둠 속에는 눈만 보인다
    W.bolts.forEach((b) => { if (b.t < 0) return; const p = b.t / b.T; c.globalAlpha = 1 - p; c.strokeStyle = b.col; if (b.k === 'bang') { c.globalAlpha = Math.min(1, (1 - p) * 3); label(b.x, b.y - Math.sin(Math.min(1, p * 3) * Math.PI / 2) * 9, '!', b.col, 28 * (p < 0.15 ? 0.6 + p * 4 : 1.2 - Math.min(0.2, (p - 0.15) * 2))); } else if (b.k === 'star') { const r = b.r * (0.55 + 0.6 * p), n = b.r * 0.17 * (1 - p * 0.8); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 1 - p * p; c.fillStyle = b.col; c.beginPath(); for (let i = 0; i < 8; i++) { const q = b.a + i * Math.PI / 4, l = i % 2 ? n : i % 4 ? r * 0.6 : r; c.lineTo(b.x + Math.cos(q) * l, b.y + Math.sin(q) * l); } c.fill(); c.globalCompositeOperation = 'source-over'; } else if (b.k === 'night') { c.globalAlpha = (1 - p) * 0.9; c.fillStyle = '#08021a'; c.beginPath(); c.rect(b.x - b.r, b.y - b.r, b.r * 2, b.r * 2); b.safe.forEach((s) => { c.moveTo(s.x + s.r, s.y); c.arc(s.x, s.y, s.r, 0, TAU); }); c.fill('evenodd'); } else if (b.k === 'tile') { c.globalAlpha = (1 - p) * 0.75; c.fillStyle = b.col; c.fillRect(b.x - b.r, b.y - b.r, b.r * 2, b.r * 2); } else if (b.k === 'ring') { c.lineWidth = 6 * (1 - p) + 1; c.beginPath(); c.arc(b.x, b.y, b.r * (0.4 + 0.6 * p), 0, TAU); c.stroke(); } else if (b.k === 'cut') { c.lineCap = 'round'; [[9, b.col], [3, '#fff']].forEach(([z, col]) => { c.lineWidth = z * (1 - p) + 0.5; c.strokeStyle = col; c.beginPath(); c.moveTo(b.x, b.y); c.lineTo(b.x2, b.y2); c.stroke(); }); } else { for (let q = 0; q < 2; q++) { c.lineWidth = q ? 1.6 : 5; c.strokeStyle = q ? '#fff' : b.col; c.beginPath(); c.moveTo(b.x, b.y); for (let i = 1; i < 6; i++) c.lineTo(b.x + (b.x2 - b.x) * i / 6 + rnd(-9, 9), b.y + (b.y2 - b.y) * i / 6 + rnd(-9, 9)); c.lineTo(b.x2, b.y2); c.stroke(); } } }); c.globalAlpha = 1;
    // 이름, 체력, 숫자
    W.en.forEach((e) => {
      if (e.x < cx - 110 || e.x > cx + VW + 110 || e.y < cy - 40 || e.y > cy + vh + 130) return; const top = e.y - (e.k === 'boss' ? 92 : e.r * 2.6 + 10), sp = e.k === 'ghost' || e.k === 'mine';
      if (e.k !== 'boss' && (e.hp < e.max || e.k !== 'mob')) { const w2 = e.k === 'mob' ? 26 : 52; c.fillStyle = 'rgba(0,0,0,.7)'; c.fillRect(e.x - w2 / 2 - 1, top - 1, w2 + 2, 6); c.fillStyle = sp ? '#5fe0b0' : '#d8392f'; c.fillRect(e.x - w2 / 2, top, w2 * clamp(e.hp / e.max, 0, 1), 4); }
      if (sp) { label(e.x, top - 8, e.k === 'mine' ? `${e.n}  장비 ${e.items.length}개` : `${e.items[0].n}  마기 ${e.items[0].gr}`, e.k === 'mine' ? '#5fe0b0' : RC[e.items[0].r], 12.5); if (e.k === 'ghost') label(e.x, top - 24, e.n, '#5fe0b0', 13); } else if (e.k === 'elite' && !e.lord) label(e.x, top - 7, e.n, e.hunt ? '#ff5a4a' : '#c78bff', e.hunt ? 14 : 12.5); else if (e.k === 'imp') label(e.x, top - 7, '보물 임프' + (e.aw ? ' ' + Math.ceil(e.life) : ''), '#ffce5a', 13);
      if (e.bl) label(e.x + e.r + 9, e.y, String(e.bl), '#ff5a4a', 13); if (e.ice > 0) { box(e.x - e.r - 4, e.y - e.r * 2.2, e.r * 2 + 8, e.r * 2.2 + 12, 5, 'rgba(150,215,255,.45)'); } else if (e.stun > 0 && e.k !== 'mob') label(e.x, e.k === 'boss' ? top - 6 : e.y + e.r + 18, '기절', '#ffd84a', 12);
    });
    const tags = []; W.drops.forEach((q) => { // 이름표끼리 겹치면 아래로 비켜 준다
      if (q.t <= 0.35) return; const s = q.it.n + (q.it.gr ? ` 마기 ${q.it.gr}` : ''), z = q.it.r >= 3 ? 13 : 11, w = s.length * z * 0.46; let y = q.y + 20; for (let i = 0; i < tags.length; i++) { const t = tags[i]; if (Math.abs(t.y - y) < 13 && Math.abs(t.x - q.x) < t.w + w) { y = t.y + 14; i = -1; } }
      tags.push({ x: q.x, y, w }); label(q.x, y, s, RC[q.it.r], z);
    });
    if (!P.dead) { const q = clamp(R.hp / st.hp, 0, 1); c.fillStyle = 'rgba(0,0,0,.75)'; c.fillRect(P.x - 21, P.y - 45, 42, 7); c.fillStyle = q < 0.35 ? '#ff5a4a' : '#7fd07a'; c.fillRect(P.x - 20, P.y - 44, 40 * q, 5); if (P.sh > 0) { c.fillStyle = '#74b8ff'; c.fillRect(P.x - 20, P.y - 44, 40 * clamp(P.sh / st.hp, 0, 1), 2); } }
    W.nums.forEach((n) => { const p = n.t / 0.75; c.globalAlpha = p < 0.6 ? 1 : 1 - (p - 0.6) / 0.4; label(n.x, n.y - p * 26, n.s, n.col, n.z * (p < 0.12 ? 1.5 - p * 4 : 1)); }); c.globalAlpha = 1; c.restore(); lid = null;
    // 화면 밖에 있는 것 가리키기
    const pins = combo.n >= 5 ? [[VW - 48, 178], [VW - 48, 225]] : [], ty = topY + 20, mark = (o, col, s) => { const x = o.x - cx, y = o.y - cy; if (x > 10 && x < VW - 10 && y > topY && y < botY) return; const mx = VW / 2, my = vh * 0.45, a = Math.atan2(y - my, x - mx), kx = (VW / 2 - 24) / Math.abs(Math.cos(a) || 0.001), ky = (vh * 0.45 - 105) / Math.abs(Math.sin(a) || 0.001), k = Math.min(kx, ky); let ax = mx + Math.cos(a) * k, ay = Math.min(botY - 34, Math.max(my + Math.sin(a) * k, ty + 36)); if (ax < Math.max(132, jobR + 26)) ay = Math.max(ay, jobY + 16); const low = ax > ultX - 16 ? Math.min(botY - 34, ultY - 36) : botY - 34; ay = Math.min(ay, low);
      for (let i = 0; i < 5; i++) { const q = pins.find((q) => Math.abs(q[0] - ax) < 44 && Math.abs(q[1] - ay) < 34); if (!q) break; const ny = q[1] + (q[1] > my ? -38 : 38); if (ky < kx || ny > low) ax = q[0] + (q[0] > VW / 2 ? -46 : 46); else ay = ny; } pins.push([ax, ay]); c.save(); // 가리키는 것끼리 겹치면 안쪽으로 비켜 준다
      c.translate(ax, ay); c.rotate(a); c.fillStyle = col; c.strokeStyle = 'rgba(0,0,0,.7)'; c.lineWidth = 3; c.beginPath(); c.moveTo(12, 0); c.lineTo(-7, -8); c.lineTo(-3, 0); c.lineTo(-7, 8); c.closePath(); c.stroke(); c.fill(); c.restore(); label(clamp(ax, 34, VW - 34), ay + 24, s, col, 11.5); };
    W.en.forEach((e) => { if (e.hunt) mark(e, '#ff4a2a', '사냥개'); if (e.k === 'imp') mark(e, '#ffce5a', '보물 임프'); if (e.k === 'mine') mark(e, '#5fe0b0', '타락한 나'); if (e.k === 'ghost') mark(e, RC[e.items[0].r], '타락자'); }); W.objs.forEach((o) => { if (o.k === 'shop') mark(o, '#ffce5a', '상인'); if (o.k === 'cage' && !o.used) mark(o, '#9fe8ff', '갇힌 사람'); if (o.k === 'chest' && !o.used && R.kind === 'vault') mark(o, '#e0a53a', '상자'); }); W.drops.forEach((q) => { if (q.it.r === 4 && q.t > 0.35 && !q.far) mark(q, '#ffab3d', '전설'); });
    if (combo.n >= 5) { const r = rage(), z = 26 + r * 5 + Math.max(0, combo.t - comboT() + 0.2) * 40; label(VW - 48, 206, String(combo.n), ['#e9e4dc', '#ffce5a', '#ff8a3a', '#ff4a2a'][r], z); label(VW - 48, 224, r ? COMBO[r - 1][1] : '연속 처치', '#c9bdae', 12); c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(VW - 74, 230, 52, 4); c.fillStyle = '#ff8a3a'; c.fillRect(VW - 74, 230, 52 * clamp(combo.t / comboT(), 0, 1), 4); }
    const b = W.en.find((e) => e.k === 'boss' || e.lord || (e.k === 'mine' && e.aw)); if (!b && W.hell) { if (W.hell.on) label(VW / 2, ty + 10, '0:' + String(Math.ceil(W.hell.t)).padStart(2, '0'), W.hell.t < 10 ? '#ffce5a' : '#ff8a6a', 27); else label(VW / 2, ty, '토벌 완료', '#ffce5a', 13); }
    if (!b && W.goal) { const q = clamp(W.got / W.goal, 0, 1); label(VW / 2, ty, W.lord === 2 ? '토벌 완료' : `토벌 ${Math.floor(q * 100)}%`, W.lord === 2 ? '#ffce5a' : '#c9bdae', 13); if (!W.lord) { c.fillStyle = 'rgba(0,0,0,.7)'; c.fillRect(VW / 2 - 61, ty + 5, 122, 6); c.fillStyle = '#a8743a'; c.fillRect(VW / 2 - 60, ty + 6, 120 * q, 4); } }
    if (b) { label(VW / 2, ty, b.n + (b.rg ? '  격노' : ''), '#ff5a4a', 17); c.fillStyle = 'rgba(0,0,0,.75)'; c.fillRect(39, ty + 7, VW - 78, 12); c.fillStyle = '#d8392f'; c.fillRect(41, ty + 9, (VW - 82) * clamp(b.hp / b.max, 0, 1), 8); }
    if (W.t < 0.5) { c.fillStyle = `rgba(0,0,0,${1 - W.t / 0.5})`; c.fillRect(0, 0, VW, vh); } // 새 층은 어둠에서 밝아진다
    if (W.ban) {
      const q = W.ban, y = Math.max(topY + 96, vh * 0.28, jobY + 48), z = Math.min(36, 350 / q.s.length) * (1 + Math.max(0, 0.16 - q.t) * 2.4); c.globalAlpha = clamp(Math.min(q.t * 7, (q.T - q.t) * 2.6), 0, 1); const g = c.createLinearGradient(0, 0, VW, 0); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, 'rgba(0,0,0,.6)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, y - 40, VW, q.sub ? 78 : 56);
      c.textAlign = 'center'; c.lineJoin = 'round'; c.font = `800 ${z}px "Nanum Myeongjo","Noto Serif KR","Noto Serif CJK KR",AppleMyungjo,Batang,serif`; c.lineWidth = 5; c.strokeStyle = 'rgba(0,0,0,.85)'; c.strokeText(q.s, VW / 2, y); c.fillStyle = q.col; c.fillText(q.s, VW / 2, y); if (q.sub) label(VW / 2, y + 25, q.sub, '#e9e4dc', Math.min(14.5, 470 / q.sub.length)); c.globalAlpha = 1;
    }
    const serif = (s, x, y, z, col, lw) => { c.textAlign = 'center'; c.lineJoin = 'round'; c.font = `800 ${z}px "Nanum Myeongjo","Noto Serif KR","Noto Serif CJK KR",AppleMyungjo,Batang,serif`; c.lineWidth = lw; c.strokeStyle = 'rgba(0,0,0,.88)'; c.strokeText(s, x, y); c.fillStyle = col; c.fillText(s, x, y); };
    const veil = (y, h, a) => { const g = c.createLinearGradient(0, y - h, 0, y + h); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, `rgba(0,0,0,${a})`); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, y - h, VW, h * 2); };
    if (W.say && !W.cine) { const q = W.say, y = W.ban ? Math.max(topY + 96, vh * 0.28, jobY + 48) + 62 : Math.max(jobY + 30, ty + 92); c.globalAlpha = clamp(Math.min(q.t * 6, (q.T - q.t) * 3), 0, 1); veil(y - 5, 26, 0.6); serif(q.s, VW / 2, y, Math.min(17, 350 / q.s.length), '#ffe3cf', 4); c.globalAlpha = 1; }
    if (W.cine) { // 보스 등장: 어두워지며 이름과 첫마디
      const q = W.cine, a = clamp(Math.min(q.t * 4, (q.T - q.t) * 4), 0, 1), b = clamp((q.t - 0.35) * 5, 0, 1) * a, y = Math.min(botY - 146, vh * 0.56), s = `“${SAYS[W.zi].in}”`; c.fillStyle = `rgba(0,0,0,${0.62 * a})`; c.fillRect(0, 0, VW, topY + 34 * a); c.fillRect(0, y + 74 - 34 * a, VW, vh);
      c.globalAlpha = b; veil(y, 74, 0.8); serif(q.e.n, VW / 2, y, Math.min(38, 330 / q.e.n.length) * (1 + (1 - b) * 0.3), '#ff6a4a', 6); serif(s, VW / 2, y + 32, Math.min(16.5, 350 / s.length), '#ffe3cf', 4); c.globalAlpha = 1;
    }
    if (W.cut && !calm) { // 필살기 장면: 비스듬한 띠에 영웅과 이름
      const q = W.cut, p = q.t / q.T, a = clamp(Math.min(p * 7, (1 - p) * 6), 0, 1), y = vh * 0.4, h = 76 * a, k = 24; c.fillStyle = `rgba(0,0,0,${0.55 * a})`; c.fillRect(0, 0, VW, vh); c.save();
      c.beginPath(); c.moveTo(-9, y - h + k); c.lineTo(VW + 9, y - h - k); c.lineTo(VW + 9, y + h - k); c.lineTo(-9, y + h + k); c.closePath(); const g = c.createLinearGradient(0, 0, VW, 0); g.addColorStop(0, '#4a0d09'); g.addColorStop(0.5, '#a82416'); g.addColorStop(1, '#2c0907'); c.fillStyle = g; c.fill(); c.strokeStyle = '#ffce5a'; c.lineWidth = 3; c.stroke(); c.clip();
      for (let i = 0; i < 18; i++) { const x = (i * 131 + q.t * 1700) % (VW + 260) - 130, yy = y - 92 + i * 10.6; c.strokeStyle = `rgba(255,222,160,${0.1 + i % 3 * 0.09})`; c.lineWidth = 1.5 + i % 2; c.beginPath(); c.moveTo(x, yy); c.lineTo(x - 120, yy + 14); c.stroke(); }
      fig(c, 84 + p * 22, y + 92, Object.assign(heroLook(R.eq), { s: 5.4, a: -0.35, sw: 0, rest: -0.62, side: 1, ph: 0, mv: false })); c.restore();
      const z = Math.min(56, 208 / q.n.replace(' ', '').length) * (1 + (1 - Math.min(1, p * 5)) * 0.5); c.globalAlpha = a; c.textAlign = 'center'; c.lineJoin = 'round'; c.font = `800 ${z}px "Nanum Myeongjo","Noto Serif KR","Noto Serif CJK KR",AppleMyungjo,Batang,serif`; c.lineWidth = 7; c.strokeStyle = 'rgba(20,4,2,.9)'; c.strokeText(q.n, VW * 0.66, y + z * 0.3); c.fillStyle = '#ffe9b8'; c.fillText(q.n, VW * 0.66, y + z * 0.3); c.globalAlpha = 1;
    }
    if (inp.on) { const x = inp.sx / sc, y = inp.sy / sc, dx = inp.x / sc - x, dy = inp.y / sc - y, d = Math.hypot(dx, dy) || 1, m = Math.min(d, 38); c.strokeStyle = 'rgba(255,255,255,.28)'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, 38, 0, TAU); c.stroke(); el(x + dx / d * m, y + dy / d * m, 16, 16, 'rgba(255,255,255,.3)'); }
    if (R.hp < st.hp * 0.3 && !P.dead) { const g = c.createRadialGradient(VW / 2, vh / 2, vh * 0.3, VW / 2, vh / 2, vh * 0.68); g.addColorStop(0, 'rgba(180,0,0,0)'); g.addColorStop(1, `rgba(180,0,0,${0.32 + Math.sin(W.t * 6) * 0.1})`); c.fillStyle = g; c.fillRect(0, 0, VW, vh); }
  }
  const e4 = (e) => e.k === 'elite';
  const shutIn = () => !!(W && W.hell && W.hell.on); // 지옥문 안에 갇혀 있는 동안
  // 휘두른 자국. 꼬리는 옅고 날 끝은 밝다
  function arc() {
    if (P.sw <= 0) return; const w = wt(), fin = P.fin, R = (reach() + 8) * (fin ? FIN.r : 1), p = 1 - P.sw, s = P.side, col = heroLook(G.run().eq).wc;
    const moon = (a0, a1, r, thick) => { // a0 꼬리에서 a1 날 끝까지의 초승달
      const d = a1 - a0, u = Math.min(0.998, Math.abs(d) / TAU), g = c.createConicGradient ? c.createConicGradient(Math.min(a0, a1), 0, 0) : null; if (g) [[0, 'rgba(255,255,255,0)'], [0.7, col], [1, '#fff']].forEach(([q, v]) => g.addColorStop((d > 0 ? q : 1 - q) * u, v));
      c.fillStyle = g || col; c.beginPath(); c.arc(0, 0, r, a0, a1, d < 0); for (let i = 30; i >= 0; i--) { const q = a0 + d * i / 30, l = r * (1 - thick * Math.sin(Math.PI * Math.pow(i / 30, 1.9))); c.lineTo(Math.cos(q) * l, Math.sin(q) * l); } c.fill();
    };
    const pin = (q, l, z) => { // 찌른 자국
      const x0 = 12 + l * 0.3 * p, g = c.createLinearGradient(x0, 0, l, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.6, col); g.addColorStop(1, '#fff'); c.save(); c.rotate(q); c.fillStyle = g; c.beginPath(); c.moveTo(x0, 0); c.lineTo(l * 0.62, -z); c.lineTo(l, 0); c.lineTo(l * 0.62, z); c.fill(); c.restore();
    };
    c.save(); c.translate(P.x, P.y - 6); c.rotate(P.swA); c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.min(1, P.sw * 1.6) * (fin ? 0.9 : 0.62); const go2 = Math.min(1, 0.3 + p * 2);
    if (w === 'spear') (st.u.trident ? [0, -0.5, 0.5] : [0]).forEach((q) => pin(q, R + 10, fin ? 12 : 7)); else if (w === 'dagger') (fin ? [-0.34, 0, 0.34] : [s * 0.1]).forEach((q) => pin(q, R + 10, 6));
    else if (w === 'mace') moon(-2 * s, (-2 + 2.3 * go2) * s, 46 * (fin ? 1.25 : 1), 0.5);
    else if (w === 'axe' || (w === 'scythe' && st.u.reaper)) moon(-Math.PI * s, (-Math.PI + TAU * go2) * s, R, 0.44);
    else if (w === 'sword' || w === 'scythe') { const h = w === 'sword' ? (fin ? 1.9 : 1.15) : fin ? 3.1 : 1.6; moon(-h * s, (-h + 2 * h * go2) * s, R, w === 'sword' ? 0.5 : 0.4); if (fin) moon(-h * s, (-h + 2 * h * go2 * 0.9) * s, R * 1.16, 0.12); }
    c.restore();
  }

  /* ---------- 돌리기 ---------- */
  function size() { if (!cv) return; const b = cv.getBoundingClientRect(); if (!b.width) return; dpr = Math.min(2, window.devicePixelRatio || 1); sc = b.width / VW; vh = b.height / sc; cv.width = Math.round(b.width * dpr); cv.height = Math.round(b.height * dpr); edges(); }
  function edges() { // 글자와 화살표가 피할 자리. 장비 카드가 뜨면 필살기 단추가 위로 밀리므로 0.2초마다 다시 잰다
    if (!cv || !cv.parentNode) return; const o = cv.getBoundingClientRect(), q = (s) => { const e = cv.parentNode.querySelector(s), b = e && e.getBoundingClientRect(); return b && b.width && b.height ? { x: (b.left - o.left) / sc, y: (b.top - o.top) / sc, r: (b.right - o.left) / sc, b: (b.bottom - o.top) / sc } : null; };
    const x = q('.xp'), n = q('#pick') || q('#near'), j = cv.parentNode.querySelector('#job'), k = j && j.textContent ? q('#job') : null, u = q('#ult');
    topY = x ? x.b : 81; botY = n ? n.y : vh - 230; jobY = k ? k.b : 0; jobR = k ? k.r : 0; ultX = u ? u.x : 1e9; ultY = u ? u.y : 1e9;
  }
  function loop(t) {
    raf = 0; if (!cv || !G.run()) return;
    const dt = Math.min(0.05, Math.max(0, (t - last) / 1000)); last = t;
    if (!G.paused()) { if (stop > 0) stop -= dt; else { const q = slow > 0 ? 0.3 : 1; slow = Math.max(0, slow - dt); step(dt * q); } if (!cv || !G.run()) return; fx(dt); G.onHud(); }
    if ((edgeT -= dt) <= 0) { edgeT = 0.2; edges(); } draw(); if (W) W.sparks = 0; raf = requestAnimationFrame(loop);
  }
  const pos = (e) => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  function start(canvas) {
    stopAll(); combo = { n: 0, t: 0, nova: 0 }; buff = null; cv = canvas; c = cv.getContext('2d'); size(); build(); last = performance.now(); inp.on = false; inp.keys = {};
    cv.addEventListener('pointerdown', (e) => { if (W && W.cine && W.cine.t > 0.35 && W.cine.t < W.cine.T - 0.35) { W.cine.t = W.cine.T - 0.35; stop = 0.35; } if (W && W.cine && inp.on) return; if (inp.on) { const dx = inp.x - inp.sx, dy = inp.y - inp.sy; if (e.pointerId !== inp.id) roll(Math.hypot(dx, dy) > 7 ? Math.atan2(dy, dx) : P.a); return; } const [x, y] = pos(e); inp.on = true; inp.id = e.pointerId; inp.sx = inp.x = inp.ox = x; inp.sy = inp.y = inp.oy = y; inp.t0 = performance.now(); try { cv.setPointerCapture(e.pointerId); } catch (q) { /* 무시 */ } });
    cv.addEventListener('pointermove', (e) => { if (!inp.on || e.pointerId !== inp.id) return; [inp.x, inp.y] = pos(e); const dx = inp.x - inp.sx, dy = inp.y - inp.sy, d = Math.hypot(dx, dy), m = 46 * sc; if (d > m) { inp.sx += dx / d * (d - m); inp.sy += dy / d * (d - m); } });
    const up = (e) => { if (!inp.on || e.pointerId !== inp.id) return; inp.on = false; if (e.type !== 'pointerup' || performance.now() - inp.t0 > ROLL.flick * 1000) return; const [x, y] = pos(e), dx = x - inp.ox, dy = y - inp.oy; if (Math.hypot(dx, dy) > ROLL.min * sc) roll(Math.atan2(dy, dx)); }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    raf = requestAnimationFrame(loop);
  }
  function stopAll() { cancelAnimationFrame(raf); raf = 0; cv = null; }
  const KEYS = { ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 'd', KeyA: 'l', KeyD: 'r', KeyW: 'u', KeyS: 'd' };
  addEventListener('keydown', (e) => { if (e.ctrlKey || e.metaKey || e.altKey) return; if (cv && KEYS[e.code] && e.target.tagName !== 'INPUT') { inp.keys[KEYS[e.code]] = true; e.preventDefault(); } if (cv && e.code === 'Space' && !e.repeat && !G.paused()) { skill(); e.preventDefault(); } if (cv && (e.code === 'ShiftLeft' || e.code === 'ShiftRight') && !e.repeat) { const q = inp.keys, x = (q.r ? 1 : 0) - (q.l ? 1 : 0), y = (q.d ? 1 : 0) - (q.u ? 1 : 0); if (P) roll(x || y ? Math.atan2(y, x) : P.a); } if (cv && e.code === 'KeyE' && !e.repeat && !G.paused() && e.target.tagName !== 'INPUT') ult(); });
  addEventListener('keyup', (e) => { if (KEYS[e.code]) inp.keys[KEYS[e.code]] = false; });
  addEventListener('blur', () => { inp.keys = {}; inp.on = false; });
  addEventListener('resize', size);

  return {
    start, stop: stopAll, edges, refresh, skill, ult, cool: () => (P ? clamp(P.sk / coolT(), 0, 1) : 0), next: build, homing: () => (P && P.home > 0 ? (P.way < 0 ? 'home' : P.way) : false), recall: (i = -1) => { if (P.dead || shutIn()) return; if (P.home > 0 && P.way === i) { P.home = 0; return; } P.way = i; P.home = 2; G.snd('home'); },
    chased: () => W.en.some((e) => e.aw && !e.gone && !e.box && e.hp > 0 && Math.hypot(e.x - P.x, e.y - P.y) < 270), // 쫓기는 중인가
    mood: () => { const b = W.en.find((e) => e.k === 'boss' && e.aw && e.hp > 0); return b ? ['boss', b.rg ? 1.06 : 1] : W.pen || (W.hell && W.hell.on) ? ['boss', 1.06] : ['z' + W.zi, 1]; }, // 지금 어울리는 곡과 빠르기(sound.js). 격노하면 빨라진다
    dueling: () => !!(W && W.pen),
    near: () => { const b = W && W.en.find((e) => (e.k === 'boss' || e.lord) && e.aw && e.hp > 0); return b ? [b.n, Math.max(1, Math.ceil(b.hp / b.max * 100))] : null; }, // 싸우던 보스의 이름과 남은 체력(%). 사망 화면에 쓴다
    locked: shutIn, exits: () => W.stairs.map((q) => q.kind),
    // 떠날 때 바닥에 남은 것. 일부러 내려놓은 것은 뺀다
    sweep: () => { const l = W.drops.filter((q) => !q.far && G.canPick(q.it)); l.forEach((q) => { if (G.canPick(q.it)) { q.took = true; G.onPick(q.it); W.drops.splice(W.drops.indexOf(q), 1); } }); },
    release: () => { inp.on = false; inp.keys = {}; },
    toss: (it) => { drop(it, P.x, P.y + 6, 0.4); W.drops[W.drops.length - 1].far = true; }, // 내려놓은 것은 한 번 멀어져야 다시 줍는다
    ground: () => (W ? W.drops.filter((d) => !d.took).map((d) => d.it) : null), // 던전을 아직 안 만들었으면 null
    healed: (v) => txt(P.x, P.y - 40, '+' + num(v), '#8fe08a', 20),
    legend: (it) => { if (W.ban && W.ban.way) W.soon = 0.4; title(it.n, UNI[it.u].p, '#ffab3d'); W.ban.T = 2.8; slow = 0.8; for (let i = 0; i < 4; i++) W.bolts.push({ k: 'ring', x: P.x, y: P.y, r: 60 + i * 55, t: -i * 0.07, T: 0.7, col: i % 2 ? '#fff2c0' : '#ffab3d' }); burst(P.x, P.y - 10, '#ffce5a', 30, 320); G.snd('legend'); G.buzz([30, 40, 80]); },
    level: () => { W.bolts.push({ k: 'ring', x: P.x, y: P.y, r: 90, t: 0, T: 0.5, col: '#ffe9a8' }); txt(P.x, P.y - 54, '레벨 업', '#ffe9a8', 22); },
    portrait: (canvas, eq, dog, t = 0, folk = []) => { const d = Math.min(2, window.devicePixelRatio || 1), b = canvas.getBoundingClientRect(); canvas.width = b.width * d; canvas.height = b.height * d; const g = canvas.getContext('2d'); g.scale(d, d); const gl = g.createRadialGradient(b.width / 2, b.height * 0.6, 8, b.width / 2, b.height * 0.6, b.height * 0.58); gl.addColorStop(0, 'rgba(255,170,80,.28)'); gl.addColorStop(1, 'rgba(255,170,80,0)'); g.fillStyle = gl; g.fillRect(0, 0, b.width, b.height); folk.forEach((k, i) => { const x = [112, -134, 148, -164, 76, -104, 168, -52, 46][i % 9]; fig(g, b.width / 2 + x * Math.min(1, b.width / 358), b.height * (i % 2 ? 0.66 : 0.63), Object.assign({ sw: 0, side: 1 }, FOLK[k].look, { s: 1.34, a: x > 0 ? Math.PI : 0, ph: i * 2, mv: false })); }); fig(g, b.width / 2, b.height * 0.76, Object.assign(heroLook(eq), { s: 2.5, a: 0, rest: -0.42, sw: 0, side: 1, ph: 0, mv: false }));
      if (dog) hnd(g, b.width / 2 - 82, b.height * 0.8 - Math.abs(Math.sin(t * TAU)) * 13, { s: 1.62 * dogSize(dog.lv), f: 1, ph: 0, mv: false, lv: dog.lv, wag: t > 0, t: 0.35 + t }); }, // t: 쓰다듬은 뒤 0에서 1까지
  };
};
