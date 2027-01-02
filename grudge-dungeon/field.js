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
  const base = (f) => { const k = 1 + LOOT.danger * (G.run().streak || 0); return { hp: (14 + 5.5 * f + 0.4 * f * f) * k * (SWAP.on && G.run().w2 ? SWAP.foe : 1) * (G.run().bare ? 1 : 1 + BOOKFOE[1] * Math.max(0, G.save().seen.length - BOOKFOE[0])), atk: (4 + 0.95 * f + 0.022 * f * f) * k }; }; // 오래 머물수록 조금씩 더 세다. 등에 무기를 메면 파수꾼과 보스까지 그만큼 더 버틴다

  let cv = null, c = null, sc = 1, vh = 700, dpr = 1, ground = null;
  let W = null, P = null, st = null, raf = 0, last = 0, stop = 0, slow = 0, shake = 0; // stop: 멈칫, slow: 느리게 흐르는 시간
  let combo = { n: 0, t: 0, nova: 0 }, buff = null, topY = 81, botY = 500, jobY = 0, jobR = 0, ultX = 1e9, ultY = 1e9, edgeT = 0, lid = null; // topY, botY: 위 막대의 아래 끝과 아래 단추의 위 끝(캔버스 좌표). ultX, ultY: 필살기 단추의 왼쪽과 위. lid: 던전 안의 것을 그리는 동안의 화면 왼쪽 위
  const rage = () => COMBO.filter((q) => combo.n >= q[0]).length, comboT = () => (st.u.chain ? 6.4 : 3.2) + (G.has('bard') ? 2 : 0);
  const quick = () => (1 + 0.12 * rage()) * (buff && buff.k === 'wind' ? 1.35 : 1) * (W.rage ? ODD.me : 1) * (W.swift > 0 ? ELITE.haste.fast : 1);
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
    if (k === 'seal') { e.hp = b.hp * TASK.seal.hp; e.atk = e.spd = 0; e.r = 22; e.aw = true; }
    if (k === 'imp') { e.hp = b.hp * 9; e.atk = 0; e.r = 13; e.spd = 158; e.life = IMP.life; }
    if (k === 'boss') { e.hp = b.hp * 28; e.atk = b.atk * 1.9; e.r = 34; e.spd = 56; e.every = 2.1; e.range = 30; }
    if (W.rage && k !== 'imp') { e.spd *= ODD.fast; e.every /= ODD.fast; }
    if (k === 'mob') e.hp *= HIT.hp;
    if (SWAP.on && G.run().w2 && (k === 'seal' || k === 'imp')) e.hp /= SWAP.foe; // 저절로 싸울 때 무기를 뽑지 않는 둘은 그대로 둔다
    e.max = e.hp;
    return e;
  }
  // 다음이 보스 층이면 계단 하나, 아니면 보통 층과 특별한 층으로 갈라진다
  function fork(f, x1, x2, y) {
    if ((f + 1) % 10 === 0) return [{ x: chance(50) ? x1 : x2, y, kind: '' }];
    const R = G.run(), grave = G.save().grave, hell = R.kind !== 'hell' && (G.force() === 'hell' || (R.streak >= HELL.from && chance(HELL.odds)));
    const ks = Object.keys(KINDS).filter((k) => k !== 'hell' && (f > 3 || !(ROOMUP[k] >= 0.3)) && (k !== 'rest' || (R.kind !== 'rest' && R.streak > 0 && !(grave && grave.f === f + 1)))), want = G.save().jobs.filter((j, i) => j && ks.includes(j.k) && !(R.jd || []).includes(i)).map((j) => j.k); // 의뢰받은 방은 더 자주 나온다
    const pool = ks.concat(ks.filter((k) => JOBS[1][k] || k === 'rest')), one = hell ? 'hell' : want.length && chance(35) ? pick(want) : pick(pool), l = ['', one]; if (f >= FORK3.from && chance(FORK3.odds)) l.push(pick(pool.filter((k) => k !== one))); // 셋이면 보통 층과 서로 다른 특별한 방 둘
    l.sort(() => Math.random() - 0.5); return l.map((kind, i) => ({ x: x1 + (x2 - x1) * i / (l.length - 1), y, kind }));
  }
  function build() {
    const R = G.run(), f = R.f, zi = Math.floor((f - 1) / 10) % ZONES.length, z = ZONES[zi], boss = f % 10 === 0, won = boss && R.won === f;
    const kind = boss ? '' : R.kind || '', pit = kind === 'hell', shut = pit && R.done !== f, rest = kind === 'rest', small = boss || pit || rest; // shut: 이겨 낼 때까지 나갈 수 없는 지옥문
    const task = small || kind ? '' : taskOf(f), done = R.done === f; // 층의 할 일. 특별한 방과 보스 층에는 없다
    const pl = pit ? { t: 'brick', p: 'stone', c: [] } : placeOf(f, kind), mk = small ? '' : task === 'run' ? 'lane' : pl.m[f % pl.m.length], sh = SHAPES[mk], w = small ? 620 : sh.w, h = small ? 820 : sh.h, sx = Math.min(w / 2 - 110, 320); // 자리와 방 모양은 place.js
    W = { f, zi, w, h, boss, pl, mk, look: { g: pl.c[0], s: pl.c[1], d: pl.c[2], w: pl.c[3], p: pl.c[4] }, traps: [], pil: [], en: [], drops: [], orbs: [], shots: [], zones: [], parts: [], nums: [], bolts: [], objs: [], t: 0,
      portal: { x: w / 2, y: h - 80 }, stairs: won || rest || (pit && !shut) ? fork(f, w / 2 - 110, w / 2 + 110, 110) : small ? [] : fork(f, w / 2 - rnd(sx * 0.6, sx), w / 2 + rnd(sx * 0.6, sx), 100), kn: [], met: [], fire: [], dead: [], pools: [], corpse: [], stopT: 0, kills: 0, hT: R.chase && !small ? 6 : 0,
      coin: [], ban: null, cut: null, hits: 0, later: [], fell: [], pen: null, pc: null, cm: 0, tk: 0, tkT: 0, chain: 0, gild: kind === 'gild', dark: kind === 'dark', rage: kind === 'rage', rest, curse: kind === 'curse', tomb: kind === 'tomb', wrath: WRATH.filter((q) => LOOT.danger * 100 * (R.streak || 0) >= q[0] - 0.01).length, wrT: 0, boxD: null, boxJ: null, boxT: 0, dawn: won && zi === 3 ? 9 : 0, hell: pit ? { on: shut, t: shut ? HELL.time : 0, n: 1.8, e: 2 } : null };
    W.task = task; W.twin = !small && f % 10 === TWIN.at; W.due = 0; W.kegs = []; W.oil = []; W.dent = []; W.scar = []; W.ms = { n: 0, l: [], t: 0, big: false }; W.shout = W.big = W.gp = null;
    W.fall = STYLES(K); // 타락자가 싸우는 법은 fallen.js
    if (LOUD.on) V.enter(small); const may = (k) => !LOUD.on || V.may(k); // 첫 탐험의 얕은 층에는 특별한 것이 하나뿐이다
    document.body.classList.toggle('bs', boss); const best1 = f > R.b0 && R.b0 > 2 && !R.recd; if (best1) R.recd = 1;
    if (!small && !kind && (f - 1) % 10 % 3 === 0) title(pl.n, `마왕성 ${f}층`); else title(pit ? KINDS.hell[0] : `마왕성 ${f}층`, pit && !shut ? '' : pit ? `${HELL.time}초 생존` : kind ? KINDS[kind].join('  ') : pl.n, boss || pit ? '#ff6a4a' : kind ? '#ffce5a' : '#e9e4dc'); // 새 자리에 들어서면 그 이름이 크게 뜬다
    if (task && task !== 'sweep' && !done) W.ban.sub += (W.ban.sub ? '  ' : '') + TASK[task].n;
    if (best1) { W.ban.sub = '최고 기록' + (W.ban.sub ? '  ' + W.ban.sub : ''); W.ban.col = '#ffce5a'; G.snd('good'); } // 큰 글자를 두 번 띄우지 않는다
    if (R.bare && !R.met) { const w = R.eq.w, q = ART[w.t]; R.met = 1; title(w.n, `${q[0]}  ${q[1]}`, q[2].c); W.ban.it = w; W.ban.T = 2.8; } // 맨몸 입장: 손에 쥔 무기와 그 싸움법부터 보여 준다
    P = { x: w / 2, y: h - 130, r: 12, a: -Math.PI / 2, cd: 0, sw: 0, swA: 0, n: 0, sh: 0, shT: 0, psn: 0, psnT: 0, ph: 0, flash: 0, mv: false, dead: 0, side: 1, sk: 0, dash: null, spin: 0, spinT: 0, tw: 0, oa: 0, fT: 0, fH: 0, mT: 1.5, home: 0, fed: 0, ult: null, roll: null, rc: 0, vx: 0, vy: 0, kx: 0, ky: 0, inv: 0, fle: null };
    refresh(); P.sh = shieldOwn(); dogIn(P.x - 34, P.y + 16); folkIn(P.x + 34, P.y + 22);
    artIn(); bkIn();
    // 칸을 나눠 무리를 놓는다. 시작하는 자리 둘레는 비운다
    const cells = [];
    if (!small) for (let cx = 0; cx < sh.nx; cx++) for (let cy = 0; cy < sh.ny; cy++) { const x = (cx + 0.5) * w / sh.nx, y = (cy + 0.5) * h / sh.ny; if (Math.hypot(x - P.x, y - P.y) > 230) cells.push({ x: x + rnd(-45, 45), y: y + rnd(-45, 45) }); }
    cells.sort(() => Math.random() - 0.5);
    const S = G.save(), posts = () => [[150, 270], [w - 150, 270], [150, 560], [w - 150, 560]].forEach(([x, y]) => W.pil.push({ x, y, r: 24, s: pl.p, v: Math.random() }));
    if (boss) {
      const b = foe('boss', z.b[0], z.b[1].slice(), f, w / 2, 240, 0); b.hp = b.max = base(f).hp * 46; if (!won) W.en.push(b);
      posts(); W.rite = RITES[zi] ? RITES[zi](K) : null; rite('room', won ? null : b);
    } else if (pit) { posts(); if (shut && !SHRINES.on) W.objs.push({ k: 'shrine', s: pick(Object.keys(SHRINE)), x: w / 2, y: h / 2, r: 12 }); } else if (rest) { // 쉼터: 모닥불과 샘. 악마가 없다
      W.camp = { x: w / 2, y: h * 0.56, r: 17, s: 'camp', v: 0 }; W.pil.push(W.camp); [[70, 300], [w - 74, 560], [66, 640]].forEach(([x, y]) => W.pil.push({ x, y, r: 21, s: pl.p, v: Math.random() })); W.objs.push({ k: 'spring', full: 1, x: w / 2 - 120, y: h * 0.47 });
      if (G.force() === 'shop' || chance(REST.shop)) W.objs.push({ k: 'shop', x: w / 2 + 118, y: h * 0.49, r: 20 });
    } else {
      const nG = kind === 'tomb' ? 3 : W.gild ? 0 : f >= 2 && !(S.grave && S.grave.f === f) && (S.best <= 2 || chance(45)) && may('ghost') ? 1 : 0, nC = kind === 'vault' ? 3 : W.gild ? 0 : f > 1 && chance(35) && may('chest') ? 1 : 0;
      for (let i = 0; i < nG; i++) W.en.push(wraith(f, cells.pop()));
      for (let i = 0; i < nC; i++) W.objs.push(Object.assign({ k: 'chest' }, cells.pop()));
      if (chance(35)) W.objs.push(Object.assign({ k: 'spring' }, cells.pop()));
      if (G.force() === 'imp' || (f > 1 && chance(W.gild ? 50 : IMP.odds) && may('imp'))) { const q = cells.pop(); W.en.push(foe('imp', '보물 임프', [], f, q.x, q.y, 0)); }
      const spot = () => { let q; for (let i = 0; i < 12; i++) { q = { x: rnd(120, w - 120), y: rnd(240, h - 360) }; if (!W.objs.some((o) => Math.hypot(o.x - q.x, o.y - q.y) < 130)) break; } return q; };
      if (G.force() === 'altar' || (f > 2 && chance(ALTAR.odds) && may('altar'))) W.objs.push(Object.assign({ k: 'altar', h: 0 }, spot()));
      if (G.force() === 'shop' || (f > 2 && chance(SHOP.odds) && may('shop'))) W.objs.push(Object.assign({ k: 'shop' }, G.force() === 'shop' ? { x: w / 2 + 60, y: h - 260 } : spot()));
      if (G.force() === 'anvil' || G.anvil(f) || (f > 1 && G.run().anv !== f && W.objs.filter((o) => o.k === 'altar' || o.k === 'shop').length < 2 && chance(ANVIL.odds) && may('anvil'))) W.objs.push(Object.assign({ k: 'anvil' }, G.force() === 'anvil' ? { x: w / 2 + 60, y: h - 260 } : spot())); // anv: 이미 쓴 층. 껐다 켜도 또 나오지 않는다
      const elites = kind === 'arena' ? (W.wrath > 1 ? 3 : 4) : (f > 12 ? 2 : f > 1 ? 1 : G.elite().length ? 2 : 0) + (W.wrath ? 1 : 0), who0 = task === 'run' ? '' : G.captive(f), who = who0 && may('cage') ? who0 : ''; if (who) W.objs.push({ k: 'cage', who, x: cells[0].x, y: cells[0].y, h: 0 }); // 첫 칸의 무리가 지킨다
      const by = (t) => (z.m.find((v) => v[1] === t) || [])[0], squads = SQUAD.filter((v) => v.from <= f && v.l.every(([t]) => by(t))).sort(() => Math.random() - 0.5); // 이 층에 나올 짜임들
      cells.forEach((q, i) => {
        if (i >= 8) return;
        const sq = squads[i % squads.length], ok = sq.l.map((v) => v[0]).filter((v) => v !== 'boom' && v !== 'reg'), boss1 = (i < elites || (who && i === 0)) ? (ok.length > 1 && chance(60) ? ok[1] : ok[0]) : null; // boss1: 이 무리를 이끄는 정예의 특성
        if (boss1 !== null) { const e = foe('elite', by(boss1), boss1 ? [boss1] : [], f, q.x, q.y, i + 1); empower(e, f > 20 ? 2 : 1); W.en.push(e); if (i === 0 && W.wrath > 1) { const q2 = ok[0], e2 = foe('elite', by(q2), q2 ? [q2] : [], f, q.x + 52, q.y + 24, i + 1); W.en.push(empower(e2, f > 20 ? 2 : 1)); } }
        sq.l.forEach(([tr, lo, hi], g) => { // 방패는 앞(들어오는 쪽)에, 던지고 되살리는 것은 뒤에 선다
          const cnt = Math.round(ri(lo, hi) * (kind === 'horde' ? (g ? 1.25 : 1.7) : 1)), oy = tr === 'def' ? 62 : tr === 'psn' || tr === 'reg' ? -66 : 0, flat = oy ? 24 : 85;
          for (let j = 0; j < cnt; j++) W.en.push(foe('mob', by(tr), tr ? [tr] : [], f, q.x + rnd(-85, 85), q.y + oy + rnd(-flat, flat), i + 1));
        });
      });
      if (!may('shrine')) { /* 이 층에는 성소가 없다 */ } else if (SHRINES.on) SR.place(kind); else if (chance(60)) W.objs.push({ k: 'shrine', s: pick(Object.keys(SHRINE)), x: rnd(120, w - 120), y: rnd(200, h - 330) });
      layTraps(kind === 'vault' ? Object.assign({}, pl, { x: PLACES[zi][2].x }) : pl, f); // 금고에는 그 지역의 함정이 깔린다
      const post = (x, y, r) => { const p = { x, y, r, s: pl.p, v: Math.random() }; if (x > 40 && x < w - 40 && Math.hypot(x - P.x, y - P.y) > 130 && W.stairs.every((q) => Math.hypot(x - q.x, y - q.y) > 90) && !W.objs.some((o) => Math.hypot(o.x - x, o.y - y) < 80) && W.traps.every((q) => trapGap(q, p) > r + 12)) W.pil.push(p); };
      if (mk === 'lane') for (let y = 190; y < h - 230; y += 205) { post(100, y, 23); post(w - 100, y, 23); } else if (mk === 'court') { for (let i = 0; i < 10; i++) post(w / 2 + Math.cos(i * TAU / 10 + 0.3) * 372, h * 0.46 + Math.sin(i * TAU / 10 + 0.3) * 342, 24); if (kind !== 'arena') post(w / 2, h * 0.46, 32); } else if (mk === 'grove') { for (let j = 0; j < 8; j++) for (let i = 0; i < 5; i++) post(115 + i * 168 + (j % 2 ? 84 : 0) + rnd(-15, 15), 180 + j * 135 + rnd(-15, 15), rnd(15, 20)); } else for (let i = 0; i < 11; i++) post(rnd(60, w - 60), rnd(60, h - 60), rnd(17, 30));
      for (let i = 0; i < (W.gild ? 18 : 6); i++) { const x = rnd(60, w - 60), y = rnd(80, h - 220), n = ri(2, 4); for (let j = 0; j < n; j++) W.objs.push({ k: 'urn', x: x + rnd(-24, 24), y: y + rnd(-18, 18), z: rnd(0.8, 1.15) }); }
      W.objs.forEach((o) => { const r = { urn: 12, shrine: 12, altar: 26, shop: 20, cage: 30, anvil: 24 }[o.k]; if (r) { o.r = r; fit(o); } });
      W.goal = Math.ceil(W.en.filter((e) => e.k === 'mob' || e.k === 'elite').length * 0.6); W.got = 0;
    }
    if (S.grave && S.grave.f === f) {
      const g = foe('mine', '타락한 ' + (S.name || '나'), ['vam'], f, small ? w / 2 + 170 : clamp(w / 2 + rnd(-200, 200), 80, w - 80), small ? 420 : h * 0.55, 0); if (boss) { g.x = w / 2 + 120; g.y = 600; } // 보스가 깨지 않을 만큼 떨어져 잔다
      g.items = S.grave.items; g.chest = S.grave.box; g.gold = S.grave.gold || 0; arm(g, S.grave.w); W.en.push(g);
    }
    (R.ground || []).forEach((it) => drop(it, P.x + rnd(-50, 50), P.y - 40, 0));
    if (task) layTask(cells, done); if (done && !small) W.lord = 2; // 이미 끝낸 층을 다시 만들 때는 파수꾼이 또 나오지 않는다
    if (!small) layKegs(cells);
    landIn(small || kind === 'vault');
    W.en.forEach((e) => fit(e));
    shelf.clear(); paintGround(); inp.idle = 0; stop = 0; slow = 0; shake = 0;
  }
  // 지역의 규칙(lands.js). W.land: 이 층에서 도는 것들. 지역의 첫 층은 비워 두고, 41층부터는 다음 지역의 것도 함께 돈다
  const land = (k, ...a) => { let r; if (W.land) for (const q of W.land) { const v = q[k] && q[k](...a); if (v && !r) r = v; } return r; }; // 먼저 대답한 것을 돌려준다
  const toll = (e, v, kind) => (W.land ? Math.max(0.5, W.land.reduce((m, q) => (q.hurt ? m * q.hurt(e, v, kind) : m), 1)) : 1); // 적이 받는 피해의 배수. 깃발과 어둠이 겹쳐도 반보다 더 막지는 못한다
  const lure = (e) => (e.bear && inp.idle > 0.7 ? 60 : 0); // 손을 떼고 있으면 나팔수와 기수부터 노린다
  function landIn(off) {
    const t = parseInt(G.land(), 10), f = W.f, l = off ? [] : t >= 0 ? [t] : f > 40 ? [W.zi, (W.zi + 1) % LANDS.length] : f % 10 === 1 ? [] : [W.zi]; W.land = l.filter((i) => LANDS[i]).map((i) => LANDS[i](K)); if (!W.land.length) { W.land = null; return; }
    land('make'); const hp = Math.max(...W.land.map((q) => q.hp || 1)); W.en.forEach((e) => { if (e.pack && (e.k === 'mob' || e.k === 'elite')) { e.hp *= hp; e.max = e.hp; } });
  }
  function spot(x, y, m) { // 화면 안에서 위 막대와 글자와 단추에 안 가리는 자리. m 은 그릴 것의 반지름
    const cx = W.w > VW ? clamp(P.x - VW / 2, -30, W.w - VW + 30) : (W.w - VW) / 2, cy = clamp(P.y - vh * 0.47, -90, W.h - vh + 190), a = clamp(x - cx, m + 4, VW - m - 4); let b = clamp(y - cy, topY + m + 4, botY - m - 6); if (a + m > ultX - 14) b = Math.min(b, ultY - m - 8);
    for (let i = 0; i < 40 && b < vh * 0.5 && (under(a - m, b - m) || under(a + m, b - m) || under(a, b - m)); i++) b += 5; return [a + cx, b + cy];
  }
  function landStep(dt) { W.en.forEach((e) => { e.tint = ''; }); land('tick', dt); } // 몸빛은 걸음마다 새로 정한다
  function dusk(cx, cy) { const l = land('lit'); c.save(); if (l) l.forEach((q) => { c.beginPath(); c.rect(cx - 20, cy - 20, VW + 40, vh + 40); c.moveTo(q.x + Math.max(1, q.r), q.y); c.arc(q.x, q.y, Math.max(1, q.r), 0, TAU); c.clip('evenodd'); }); c.fillRect(cx - 20, cy - 20, VW + 40, vh + 40); c.restore(); } // 빛이 있는 자리만 어둠을 걷어 낸다
  // 보스의 제 파일(W.rite)에 그 일이 적혀 있으면 부른다
  const rite = (k, ...a) => (W.rite && W.rite[k] ? W.rite[k](...a) : undefined), word = (k) => ((W.rite && W.rite.says) || {})[k] || SAYS[W.zi][k], lastOf = () => (W.rite && W.rite.last) || LAST[W.zi], art = (k) => (W.rite && W.rite.pats && W.rite.pats[k]) || PAT[k];
  // 보스와 타락한 나의 말. 위쪽에 한 줄로 뜬다
  function say(s, T) { W.say = { s: `“${s}”`, t: 0, T: T || 2.8 }; W.sayT = W.t; if (LOUD.on) V.say(W.say); }
  function talk(k) { const s = word(k); if (s && W.t - (W.sayT || -9) > 6 && chance(60)) say(s); }
  // 화면 가운데에 잠깐 뜨는 큰 이름
  function title(s, sub, col) { const q = { s, sub: sub || '', col: col || '#e9e4dc', t: 0, T: 1.7 }; if (LOUD.on) V.title(q); W.ban = q; }
  const at = (o, x, y) => Math.atan2(y - o.y, x - o.x), turnTo = (a, b) => { let q = (b - a) % TAU; if (q > Math.PI) q -= TAU; if (q < -Math.PI) q += TAU; return q; }; // at: o에서 본 쪽, turnTo: a에서 b까지 도는 각
  function empower(e, n) { if (LOUD.on && !V.power()) return e; if (ELITE.on) return EP.give(e, n); e.mod = Object.keys(MODS).slice(0, 7).filter((k) => e.pack || k !== 'ward').sort(() => Math.random() - 0.5).slice(0, n); e.mT = 1.4; e.n = MODS[e.mod[0]] + ' ' + e.n; if (e.mod.includes('haste')) { e.spd *= 1.5; e.every *= 0.65; } return e; }
  // 층을 웬만큼 쓸면 그 자리의 파수꾼이 나온다. 둘레에 불길이 솟아 일대일이 된다
  function lord() {
    W.due = 0; if (W.pen) { W.due = 1.2; return; } W.due = 0; // 타락한 나와 싸우는 동안에는 기다린다
    if (SR.wait()) { W.due = 0.5; return; } // due 를 비워야 기다리던 차례가 남아 일대일 뒤에 또 나오지 않는다. 성소의 힘이 남아 있으면 끝날 때까지 나오지 않는다
    if (XG.hold()) return;
    if (LOUD.on && !V.turn('duel')) { W.due = 0.4; return; } // 다른 것이 막 덮쳐 왔으면 잠깐 뒤에 나온다
    if (W.twin && !W.hell) return twins();
    const L = W.hell ? pick(LORDS[W.zi]) : LORDS[W.zi][Math.min(2, Math.floor(((W.f - 1) % 10) / 3))], b = base(W.f), a = at(P, W.w / 2, W.h / 2) + rnd(-0.6, 0.6), e = foe('elite', L.n, [], W.f, P.x + Math.cos(a) * 165, P.y + Math.sin(a) * 165, 0);
    Object.assign(e, { lord: true, look: L.b, col: L.c, pats: L.p, aw: true, r: 25, spd: 74, every: 1.4, range: 16, stun: 1.15, pt: 0.35, h0: W.hits, redo: G.run().done === W.f, hp: b.hp * (W.hell ? 32 : 15 + Math.min(9, W.f * 3)), atk: b.atk * (W.hell ? 1.7 : 1.45) }); e.max = e.hp; if (W.rage) e.spd *= ODD.fast;
    W.en.push(e); W.lord = 1; document.body.classList.add('bs'); penUp(e, L.c); title(L.n, W.hell ? '지옥 파수꾼' : '파수꾼', '#ff5a4a'); W.sayT = -9; say(L.s, 2.6);
    for (let i = 0; i < 2; i++) W.bolts.push({ k: 'ring', x: e.x, y: e.y, r: 110 + i * 90, t: -i * 0.1, T: 0.7, col: L.c }); burst(e.x, e.y, L.c, 30, 280); stop = Math.max(stop, 0.3); shake = Math.max(shake, 7); G.snd('boss'); G.buzz(60);
  }
  // 파수꾼과 싸우는 동안 둘레를 막는 불길. 안의 둘은 나가지 못하고, 남은 악마는 둘러서서 구경한다
  const pen = () => W.pen || { x: W.w / 2, y: W.h / 2 + 10, r: Math.min(W.w, W.h) / 2 - 12 };
  const within = (o) => o === P || o.lord || o.in || (o.k === 'boss' && !(W.pen && W.pen.me)); // pen.me: 타락한 나와 둘이 선 둘레
  function hold(o) {
    const q = W.pen; if (!q || !(o === P || o.spd)) return; const x = o.x - q.x, y = o.y - q.y, d = Math.hypot(x, y) || 1, inn = within(o), r = inn ? q.r - o.r - 4 : q.r + o.r + 8;
    if (inn ? d > r : d < r) { o.x = q.x + x / d * r; o.y = q.y + y / d * r; }
  }
  function penUp(e, col) {
    if (LOUD.on) V.began();
    const r = Math.min(W.twin ? TWIN.r : 235, W.w / 2 - 24), x = clamp((P.x + e.x) / 2, r + 20, W.w - r - 20), y = clamp((P.y + e.y) / 2, r + 44, W.h - r - 24); W.pen = W.pc = { x, y, r, t: 0, col };
    W.zones = []; W.shots = []; W.later = []; W.pools = []; W.traps.forEach((q) => { if (q.head) q.head.hot = false; }); W.traps = W.traps.filter((q) => trapGap(q, W.pen) > r);
    W.en.forEach((o) => {
      if (within(o)) return; o.wind = 0; o.act = ''; o.z = 0; o.again = 0; o.rl = null; if (Math.hypot(o.x - x, o.y - y) > r + o.r) return;
      for (let i = 0; i < 16; i++) { const a = Math.atan2(o.y - y, o.x - x) + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.36, nx = x + Math.cos(a) * (r + o.r + 16), ny = y + Math.sin(a) * (r + o.r + 16); if (nx > 30 && nx < W.w - 30 && ny > 56 && ny < W.h - 30) { o.x = nx; o.y = ny; break; } }
    });
    fit(P); fit(e); W.objs.forEach((o) => { if (o.k === 'urn' && Math.hypot(o.x - x, o.y - y) < r) { o.used = true; } });
    if (e.pats.includes('rush')) for (let i = 0, a = rnd(0, TAU); i < 3 && W.pil.filter((p) => Math.hypot(p.x - x, p.y - y) < r * 0.8).length < 3; i++) { const p = { x: x + Math.cos(a + i * 2.1) * r * 0.6, y: y + Math.sin(a + i * 2.1) * r * 0.6, r: 22, s: W.pl.p, v: Math.random() }; if (Math.hypot(p.x - P.x, p.y - P.y) > 62 && Math.hypot(p.x - e.x, p.y - e.y) > 62) { W.pil.push(p); burst(p.x, p.y, '#a89a84', 14, 180); } } // 들이받게 할 기둥
    kegPen();
  }
  // 지옥문 안: 시간이 다 될 때까지 사방에서 몰려오고, 다 버티면 지옥 파수꾼이 나온다
  function hellStep(dt) {
    const H = W.hell; if (!H || !H.on || H.t <= 0 || (W.pen && W.pen.me)) return; H.t -= dt; H.n -= dt;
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
    if (ELITE.on) EP.wear(e, e.mod);
    W.bolts.push({ k: 'ring', x: e.x, y: e.y, r: 130, t: 0, T: 0.8, col: '#ff4a2a' }); burst(e.x, e.y, '#ff4a2a', 30, 280); shake = 11; G.snd('howl'); G.buzz([40, 40, 80]); G.toast('마왕의 사냥개 출현');
  }
  function cleared() { const s = G.onClear(); if (s && LOUD.on) { V.put('done', '토벌 완료  ' + s); G.snd('good'); } else if (s) { txt(P.x, P.y - 76, s, '#ffce5a', 24); G.snd('good'); } }
  function modStep(e, d, dt) {
    if (e.ep) return EP.step(e, d, dt); // elite.js 가 맡는다. true 면 힘에 매여 서 있다
    if ((e.mT -= dt) > 0 || P.dead || (e.act && e.mod.includes('blink'))) return; e.mT = e.lord ? 2.6 : 3.4;
    if (e.mod.includes('lava')) for (let i = 0; i < 3; i++) W.zones.push({ k: 'c', x: P.x + (i ? rnd(-85, 85) : 0), y: P.y + (i ? rnd(-85, 85) : 0), r: 40, t: -i * 0.2, T: 0.95, dmg: e.atk * 0.8, by: e });
    if (e.mod.includes('frost')) { const a = at(e, P.x, P.y); for (let j = 0; j < (W.f > 20 ? 2 : 1); j++) for (let i = 0; i < 6; i++) W.zones.push({ k: 'l', x: e.x, y: e.y, a: a + (i + j / 2) * TAU / 6, len: 205, wd: 13, t: -j * 0.5, T: 0.9, dmg: e.atk * 0.8, by: e, ice: true }); }
    if (e.mod.includes('blink') && d > 95) { burst(e.x, e.y, '#8a5ad8', 14, 200); const q = rnd(0, TAU); e.x = P.x + Math.cos(q) * 62; e.y = P.y + Math.sin(q) * 62; fit(e); burst(e.x, e.y, '#8a5ad8', 14, 200); e.cd = Math.max(e.cd, 0.45); }
    if (e.mod.includes('mark') && d < 330) W.zones.push({ k: 'c', x: P.x, y: P.y, r: 56, t: 0, T: 1.55, dmg: e.atk * 1.1, by: e, hom: 0.62 });
  }
  // 항아리는 휘두르거나 지나가면 깨진다
  function smash(x, y, r, no) { // no: 터지는 것은 건드리지 않는다
    if (!no && r > 14) tap(x, y, r);
    W.objs.forEach((o) => {
      if (o.k !== 'urn' || o.used || Math.hypot(o.x - x, o.y - y) > r + 10) return; o.used = true; burst(o.x, o.y - 6, '#8a6a4a', 8, 160); G.snd('urn');
      if (chance(W.gild ? 80 : 35)) { const v = Math.max(1, Math.round(W.f * rnd(0.6, 1.6) * (1 + st.a.gold / 100) * (W.gild ? ODD.gold : 1))); if (W.gild) coins(o.x, o.y, 3); G.run().gold += v; txt(o.x, o.y - 18, '+' + num(v), '#ffce5a', 12); } else if (chance(14)) W.orbs.push({ x: o.x, y: o.y, t: 0 });
    });
  }
  // 마기가 쌓인 장비를 든 남의 타락자
  function wraith(f, q) {
    const n = Math.min(f, ri(1, 3 + Math.floor(f / 10))), names = GHOSTS.slice().sort(() => Math.random() - 0.5).slice(0, n);
    const fl = new Set([f]); while (fl.size < n) fl.add(ri(1, f));
    const fs = [...fl].sort((a, b) => a - b), it = G.gift(f, chance(18) ? 4 : chance(55) ? 3 : 2); // 절반은 처음 보는 조합의 모자란 한쪽을 들고 있다
    it.hist = names.map((x, i) => [x, fs[i]]); it.gr = n; it.deep = f;
    const e = foe('ghost', '타락한 ' + names[n - 1], [pick(['vam', 'ref', 'eva', 'reg'])], f, q.x, q.y, 0);
    e.hp = e.max = e.max * (1 + 0.12 * n); e.items = [it]; return arm(e);
  }
  // 타락자는 들고 있는 장비의 공격 방식으로 싸운다
  function arm(e, w) { W.fall.on(e, w); e.fm = [...new Set(e.items.flatMap((it) => it.af.map(([k]) => k)))].filter((k) => ISFORM.has(k)); if (e.fm.includes('thorn') && !e.tr.includes('ref')) e.tr = e.tr.concat('ref'); return e; }
  const shoot = (e, a, v, r, k, col, cut) => W.shots.push({ x: e.x, y: e.y - 6, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r, t: 0, dmg: e.atk * k, by: e, col, cut });
  const hole = (e, x, y, r, t, T, k, o) => W.zones.push(Object.assign({ k: 'c', x, y, r, t, T, dmg: e.atk * k, by: e }, o));
  const FORMS = {
    wave: (e, a) => { [-0.34, 0, 0.34].forEach((q) => lane(e, a + q, 0, 1.06, 0.8, { len: 300, wd: 19, end: () => { for (let i = 1; i < 4; i++) W.bolts.push({ k: 'own', t: -i * 0.05, T: 0.24, col: '#a8dcff', draw: (p) => crescent(e.x + Math.cos(a + q) * i * 85, e.y - 4 + Math.sin(a + q) * i * 85, a + q, 18, '#a8dcff', 1 - p) }); if (!q) G.snd('crit'); } })); return 1.23; },
    twin: (e) => { e.again = 1; lineUp(e, P.x - e.x, P.y - e.y, 0.85, { len: 228, v: 520, ram: true, gap: 0.6 }); return 0; },
    wide: (e) => { hole(e, e.x, e.y, 92, 0, 1.15, 1.2, { own: true }); return 1.3; },
    frost: (e, a) => { for (let i = 0; i < 6; i++) lane(e, a + i * TAU / 6, 0, 0.98, 0.7, { len: 205, wd: 14, ice: true }); return 1.15; },
    bleed: (e, a) => { [-0.3, -0.1, 0.1, 0.3].forEach((q, i) => lane(e, a + q, i * 0.1, 0.9, 0.5, { len: 260, wd: 9, end: () => { W.bolts.push({ k: 'cut', x: e.x, y: e.y - 5, x2: e.x + Math.cos(a + q) * 260, y2: e.y - 5 + Math.sin(a + q) * 260, t: 0, T: 0.26, col: '#ff5a4a' }); if (i % 2) G.snd('crit'); } })); return 1.4; },
    bolt: (e) => { for (let i = 0; i < 3; i++) hole(e, P.x + (i ? rnd(-46, 46) : 0), P.y + (i ? rnd(-46, 46) : 0), 34, -i * 0.28, 0.95, 0.8, { zap: true }); return 1.7; },
    meteor: (e) => { hole(e, P.x, P.y, 66, 0, 1.2, 1.4, { met: true }); return 1.25; },
    corpse: (e) => { for (let i = 0; i < 4; i++) hole(e, P.x + Math.cos(e.ph + i * TAU / 4) * 62, P.y + Math.sin(e.ph + i * TAU / 4) * 62, 42, -i * 0.12, 0.98, 1); return 1.5; },
  };
  // 늘 켜져 있는 것: 도는 칼날, 지나간 자리의 불길
  function aura(e, dt) {
    if (e.fm.includes('orbit')) { e.oa = (e.oa || 0) + dt * 2.8; if ((e.oH = (e.oH || 0) - dt) <= 0) for (let i = 0; i < 3; i++) { const q = e.oa + i * TAU / 3; if (Math.hypot(e.x + Math.cos(q) * 50 - P.x, e.y - 6 + Math.sin(q) * 50 - P.y) < 8 + P.r) { e.oH = 0.9; hitMe(e, e.atk * 0.35); break; } } }
    if (e.fm.includes('trail') && (e.fT = (e.fT || 0) - dt) <= 0) { e.fT = 0.3; W.pools.push({ x: e.x, y: e.y + 5, r: 15, t: 0, T: 2.6, c: 0.3, dmg: e.atk * 0.25, by: e, fire: true }); }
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
    for (let i = W.rest ? 16 : 0; i < 16; i++) splat(rnd(40, W.w - 40), rnd(60, W.h - 40), ri(5, 13), 'rgba(58,10,9,.42)');
    for (let i = W.rest ? 9 : 0; i < 9; i++) { const x = rnd(50, W.w - 50), y = rnd(70, W.h - 50), k = chance(50) ? 1 : -1; g.strokeStyle = '#6f665a'; g.lineWidth = 2; g.lineCap = 'round'; for (let j = 0; j < 4; j++) { g.beginPath(); g.moveTo(x + k * (9 + j * 5), y - 5 + j * 0.6); g.quadraticCurveTo(x + k * (13 + j * 5), y, x + k * (9 + j * 5), y + 6 - j * 0.6); g.stroke(); } g.beginPath(); g.moveTo(x + k * 6, y); g.lineTo(x + k * 27, y); g.stroke(); g.fillStyle = '#857b6c'; g.beginPath(); g.ellipse(x, y, 6, 5.2, 0, 0, TAU); g.fill(); g.fillStyle = '#120d0c'; g.fillRect(x - 3.4, y - 1.5, 2.4, 2.6); g.fillRect(x + 0.9, y - 1.5, 2.4, 2.6); }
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
  // 봉인된 상자: 쓰러진 자리에서 튀어나와 떨어졌다가, 가까이 가면 날아와 등에 붙는다. 저장에는 나온 순간부터 내 것이다
  const boxR = (b) => BOX[Math.min(b.s || 0, boxAt(b.n))][1]; // 보여 주는 등급. 자라는 장면이 나오기 전에는 지난 단계
  function boxOut(e, b) { const a = at(e, P.x, P.y) + (chance(50) ? 1 : -1) * rnd(0.8, 1.1), q = { x: e.x + Math.cos(a) * 54, y: e.y + Math.sin(a) * 44 + 8, r: 13 }; fit(q); W.boxD = { x: q.x, y: q.y, ox: e.x, oy: e.y, c: boxR(b), t: -0.25, v: 90 }; }
  function boxStep(dt) {
    const q = W.boxD; if (!q || (q.t < 0 && W.ban)) return; const was = q.t, col = RC[q.c]; // 처치 글자가 걷힌 뒤에 튀어나온다
    q.t += dt;
    if (was < 0 && q.t >= 0) { burst(q.ox, q.oy - 10, col, 22, 260); W.bolts.push({ k: 'ring', x: q.ox, y: q.oy, r: 80, t: 0, T: 0.45, col }); G.snd('chest'); }
    if (was < 0.5 && q.t >= 0.5) { burst(q.x, q.y, '#8d8378', 8, 120); shake = Math.max(shake, 4); G.snd('crash', { gain: 0.5 }); }
    if (q.t < 1.3 || P.dead) return; const dx = P.x - q.x, dy = P.y - 8 - q.y, d = Math.hypot(dx, dy) || 1; if (!q.fly && d > 150) return; q.fly = true; q.v += 1100 * dt;
    if (d > q.v * dt + 10) { q.x += dx / d * q.v * dt; q.y += dy / d * q.v * dt; return; }
    W.boxD = null; for (let i = 0; i < 2; i++) W.bolts.push({ k: 'ring', x: P.x, y: P.y - 8, r: 50 + i * 34, t: -i * 0.07, T: 0.45, col }); txt(P.x, P.y - 62, '봉인된 상자', col, 20); G.snd('rare'); G.buzz(30); G.onBox();
  }
  // 상자가 다음 단계가 되면 등에서 튀어 올라 색이 바뀐다. 큰 이름이 떠 있으면 기다린다
  function boxRise(dt) {
    const b = G.run().box, j = W.boxJ; if (P.dead) { W.boxJ = null; return; } if (j) { if (W.cine) return;
      const was = j.t; j.t += dt; if (was < 0.6 && j.t >= 0.6) {
        b.s = boxAt(b.n); j.c = boxR(b); const col = RC[j.c]; title(`상자 ${boxName(b.n)}`, '', col); for (let i = 0; i < 3; i++) W.bolts.push({ k: 'ring', x: P.x, y: P.y - 78, r: 46 + i * 46, t: -i * 0.07, T: 0.6, col: i === 1 ? '#fff2c0' : col }); burst(P.x, P.y - 78, col, 34, 300); if (!calm) shake = Math.max(shake, 6); G.snd('level'); G.buzz([30, 30, 70]); G.onBox();
      }
      if (j.t > 1.9) W.boxJ = null; return;
    }
    if (!b || W.boxD || W.ban || W.cine || P.dead || boxAt(b.n) <= (b.s || 0)) { W.boxT = 0; return; }
    if ((W.boxT += dt) > 0.4) { W.boxJ = { t: 0, c: boxR(b) }; G.snd('chest'); }
  }
  // 장비가 튀어나오는 순간. 전설이면 크게 알린다
  function popped(q) {
    q.pop = false; const r = q.it.r; if (r < 2) return; if (r < 4) { G.snd(r === 3 ? 'rare' : 'drop'); return; }
    txt(q.ox, q.oy - 50, '전설', '#ffab3d', 28); stop = Math.max(stop, 0.22); shake = 8; W.bolts.push({ k: 'ring', x: q.ox, y: q.oy, r: 90, t: 0, T: 0.5, col: '#ffab3d' }); G.snd('legend'); G.buzz([30, 40, 80]);
  }

  /* ---------- 효과 ---------- */
  // 같은 적에게 잇달아 들어간 피해는 숫자 하나로 합치고, 떼로 맞을 때 졸개의 작은 숫자는 줄인다
  function hitNum(e, d, col, z) {
    if (LOUD.on) z = V.size(z); const n = e.nm; if (n && n.t < 0.24 && n.w === W) { n.v += d; n.s = num(n.v); n.t = Math.min(n.t, 0.07); if (z > n.z) { n.z = z; n.col = col; } return; }
    if (z < 20 && e.k === 'mob' && W.nums.length > 26) return; if (LOUD.on && !V.num(d, z)) return; txt(e.x, e.y - e.r - 14, num(d), col, z); const m = e.nm = W.nums[W.nums.length - 1]; m.v = d; m.w = W; if (z < 20 && e.k === 'mob') m.T = HIT.small;
  }
  function txt(x, y, s, col, size) { let d = 0; if (LOUD.on) { const q = V.txt(x, y, s, size || 15); if (!q) return; size = q.z; d = q.d; } if (W.nums.length > 60) W.nums.shift().t = 9; W.nums.push({ x: x + rnd(-9, 9), y, s, col: col || '#fff', z: size || 15, t: 0, d }); }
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
    m *= SR.mul();
    return buff && buff.k === 'fury' ? m * 1.6 : m;
  }
  const heal = (v) => { const R = G.run(), over = R.hp + v - st.hp; R.hp = Math.min(st.hp, R.hp + v); if (over > 0 && st.u.chalice) P.sh = Math.max(P.sh, Math.min(shieldMax(), P.sh + over)); };
  function bleed(e, n) { if (n <= 0 || e.hp <= 0 || e.k === 'seal') return; if (!e.bl) e.tick = 0.5; e.bl = Math.max(e.bl, Math.min(st.cap, e.bl + n)); e.blT = 4; }
  const bleedHit = (e) => st.atk * 0.1 * (1 + st.a.bleedDmg / 100) * mult(e) * toll(e, 0, 'bleed');
  const loads = (e) => [e.items.length && `장비 ${e.items.length}개`, e.chest && `상자 ${boxName(e.chest.n)}`].filter(Boolean).join('  '); // 타락한 내가 지닌 것
  function wake(e) {
    if (e.aw) return; e.aw = true;
    if (e.k === 'mine') { title(e.n, [WTYPE[e.sy].n, loads(e)].filter(Boolean).join('  '), '#5fe0b0'); stop = 0.16; shake = 10; for (let i = 0; i < 2; i++) W.bolts.push({ k: 'ring', x: e.x, y: e.y, r: 90 + i * 70, t: 0, T: 0.7, col: '#5fe0b0' }); G.snd('altar'); G.buzz([30, 30, 60]); }
    if (e.k === 'mine') say(pick(wt() === e.sy ? MINE2 : MINE), 3.4); if (e.sy) W.fall.meet(e);
    if (e.k === 'boss') { G.snd('boss'); G.buzz([40, 60, 40]); W.cine = { e, t: 0, T: 1.6 }; stop = W.cine.T; W.sayT = W.t; W.ban = null; } // 화면이 보스에게 옮겨 갔다가 돌아온다
    if (e.k === 'imp') { G.snd('giggle'); G.toast('보물 임프 발견'); }
    if (e.pack) { W.en.forEach((o) => { if (o.pack === e.pack) o.aw = true; }); if (!e.lord) W.bolts.push({ k: 'bang', x: e.x, y: e.y - e.r * 2.6 - 8, t: 0, T: 0.6, col: '#ffd84a' }); } // 무리가 알아챘다
  }
  const least = (e) => (e.sy ? W.fall.low(e) : e.k !== 'boss' || e.end === 2 ? -1e12 : e.max * (e.end === 1 ? 0.03 + 0.15 * e.last.length / lastOf().length : 0.19)); // 보스의 체력이 내려갈 수 있는 끝: 마지막 발악을 다 보기 전에는 죽지 않는다
  function strike(e, v, kind, kb) {
    if (e.hp <= 0 || P.dead) return false;
    if (e.k === 'seal') return chip(e, v, kind);
    if (e.rl) return W.fall.slip(e);
    wake(e);
    if (kind === 'atk' && sp(e) && e.tr.includes('eva') && chance(20)) { txt(e.x, e.y - e.r - 14, '회피', '#8d8790', 13); return false; }
    const a = st.a; let d = v * rnd(0.9, 1.1) * mult(e) * (ent ? ent.dm : 1);
    if (kind === 'atk' && e.fresh) { d *= 1 + a.first / 100; e.fresh = false; }
    const back = kind === 'back' || (kind === 'atk' && !shot && wt() === 'dagger' && behind(e)), tint = back ? ART.dagger[2].c : edge; // 단검으로 등 뒤를 치면 반드시 치명타
    const crit = back || chance(st.crit + (e.bl ? a.bleedCrit : 0) + (P.sh > 0 ? a.shCrit : 0));
    if (back) { d *= ART.dagger[2].dmg; stab(e); }
    if (crit) d *= st.cd;
    if (e.tr.includes('def') && e.sd == null && kind !== 'bolt') d *= 0.65;
    if (e.daze > 0) d *= 1.5; else if (e.gb > 0) d *= 1.3; else if (e.end === 1) d *= 0.4; // 뻗었거나 방패가 깨진 동안
    if (e.sy) d *= W.fall.hit(e);
    let held = false; if (guard(e) && !from && kind !== 'keg' && kind !== 'bolt' && kind !== 'corpse' && kind !== 'dog') { // 앞에서 치면 방패가 막는다. 거듭 치면 깨진다
      e.gm += P.ult ? 9 : kind === 'atk' ? (P.fin ? 2 : 1) : 0.6; if (e.gm >= (e.k === 'mob' ? 3 : 6)) { e.gm = 0; e.gb = 2.4; e.wind = 0; e.act = ''; e.stun = Math.max(e.stun, 0.5); burst(e.x + Math.cos(e.sd) * 14, e.y - 6 + Math.sin(e.sd) * 14, '#a9b6c6', 12, 220); W.bolts.push({ k: 'ring', x: e.x, y: e.y - 5, r: e.r + 26, t: 0, T: 0.26, col: '#dfe8f2' }); G.snd('crack'); } else { held = true; d *= 0.22; kb = 0; e.bf = W.t; G.snd('block'); }
    }
    if (e.k === 'boss') { const q = rite('hit', e, kind, d); if (q != null) { d *= q; if (q < 0.5) held = true; } }
    if (st.u.fang && e.k !== 'mob') d *= 1.6;
    if (!ELITE.on && !e.mod && e.pack && W.en.some((o) => o.pack === e.pack && o.hp > 0 && o.mod && o.mod.includes('ward'))) d *= 0.5;
    if (W.land) { const q = toll(e, d, kind); d *= q; if (q < 0.6) held = true; } // 아래의 정예가 한 방에 잃는 끝을 넘지 않게 먼저 곱한다
    if (ELITE.on) { d = EP.hit(e, d, kind); if (EP.shut()) held = true; } // 돔, 사슬, 빈틈
    e.hp = Math.max(e.hp - d, least(e)); e.flash = 0.06; if (e.k === 'boss') charge(Math.min(d, e.max * 0.2) / e.max * 100 * FILL.hit); if (e.k === 'imp' && W.t - (e.lk || -9) > 0.15) { e.lk = W.t; const g = G.spill(); coins(e.x, e.y, 2); txt(e.x, e.y - 40, '+' + num(g), '#ffce5a', 13); }
    if (held) hitNum(e, d, '#8f98a4', 12); else hitNum(e, d, tint ? tint : kind === 'bolt' ? '#ffd84a' : kind === 'atk' ? (crit ? '#ffb0a0' : '#fff') : kind === 'skill' ? '#ffe9a8' : '#ff9b45', crit ? 24 : tint ? 20 : e.k === 'mob' ? 14 : 16);
    burst(e.x, e.y - 6, held ? '#c8d2de' : e.box ? '#7a6a58' : kind === 'bolt' ? '#ffd84a' : e.k === 'ghost' || e.k === 'mine' ? '#5fe0b0' : '#a81c16', crit ? 11 : 5); if (crit && !held && !e.box && e.k !== 'ghost' && e.k !== 'mine') splat(e.x, e.y, 4, 'rgba(96,12,10,.5)');
    if (kind !== 'bolt' && W.sparks < 7) { W.sparks++; W.bolts.push({ k: 'star', x: e.x + rnd(-5, 5), y: e.y - 9 + rnd(-4, 4), r: (crit ? 30 : kind === 'atk' && P.fin ? 25 : 17) + (e.k === 'mob' ? 0 : 6), a: rnd(0, TAU), t: 0, T: crit ? 0.17 : 0.12, col: tint || (crit ? '#ffc98a' : '#fff') }); }
    if (kb && e.k !== 'boss' && !e.box) { const q = way != null ? way : Math.atan2(e.y - P.y, e.x - P.x), m = kb / (e.r / 12) * (e.tr.includes('boom') ? 2.4 : e.lord || e.sy ? 0.3 : 1); e.kx += Math.cos(q) * m; e.ky += Math.sin(q) * m; }
    if (crit) { if (W.t - W.stopT > 0.35) { W.stopT = W.t; stop = Math.max(stop, 0.04); } shake = Math.max(shake, 3); }
    if (st.ls) heal(d * st.ls); if (kind === 'atk' && (wt() === 'bow' || wt() === 'staff')) G.snd('hit');
    if (crit) {
      bleed(e, a.critBleed);
      if (st.u.burst && e.bl) { let b = e.bl * bleedHit(e) * Math.max(1, e.blT); if (ELITE.on && e.ep) b = EP.hit(e, b, 'skill'); e.bl = 0; e.hp = Math.max(e.hp - b, least(e)); txt(e.x, e.y - e.r - 30, num(b), '#ff5a4a', 26); burst(e.x, e.y, '#d8241a', 18, 230); splat(e.x, e.y, 9, 'rgba(110,14,11,.5)'); }
    }
    if (st.u.exec && e.hp > 0 && e.hp <= e.max * 0.2 && least(e) < 0) { e.hp = 0; txt(e.x, e.y - e.r - 30, '처형', '#ff5a4a', 24); }
    if (kind === 'atk' && e.hp > 0 && e.tr.includes('ref')) { if (sp(e)) { const F = fm(); if (!(F || past) || e.rfA !== P.n) { e.rfA = P.n; hurt(e.atk * 0.08 / Math.max(1, st.aps) / ((F && F.rate) || 1), e, true); } } else if (e.act === 'curl' && W.t - (e.rT || -9) > 0.3) { e.rT = W.t; hurt(e.atk * 0.35, e, true); } } // 웅크린 가시를 치면 찔린다
    if (kind === 'atk' && P.fin && !held && e.k === 'mob' && !e.box && e.hp > 0 && !e.tr.includes('big')) { e.stun = Math.max(e.stun, 0.32); e.wind = 0; e.act = ''; e.z = 0; } // 세 번째 공격에는 졸개가 움찔한다
    if (e.k === 'boss' && e.hp > 0 && e.hp < e.max * (e.ob == null ? (e.ob = 0.8) : e.ob)) { e.ob -= 0.2; const o = { x: e.x + rnd(-80, 80), y: e.y + rnd(50, 100), r: 8, t: 0 }; fit(o); W.orbs.push(o); }
    dealt(e, d, kind, kb, back);
    if (st.d.zero && e.ice > 0) nought(e);
    if (e.hp <= 0) kill(e);
    return true;
  }
  const sp = (e) => e.k === 'boss' || e.k === 'ghost' || e.k === 'mine'; // 특성을 몸에 늘 두르고 있는 쪽
  const guard = (e) => e.sd != null && !(e.gb > 0) && e.stun <= 0 && Math.abs(turnTo(e.sd, at(e, P.x, P.y))) < 1.15;
  // 토벌 수. 스스로 터진 적도 센다
  function tally(e) { if (e.lord) { if (mate(e)) return; W.lord = 2; if (W.hell) W.hell.on = false; cleared(); } else if (W.goal && !e.call && !e.hunt && !e.raid && !e.shr && !e.xw && (e.k === 'mob' || e.k === 'elite')) { W.got++; if (!W.lord && W.got >= W.goal && !P.dead) lord(); } }
  function kill(e) {
    if (e.k === 'seal') return shatter(e);
    if (!e.gone && land('died', e)) return;
    if (e.gone) return; e.gone = true; e.hp = 0; W.kills++;
    const r0 = rage(), R0 = G.run(); combo.n++; combo.t = comboT(); R0.top = Math.max(R0.top || 0, combo.n); if (rage() > r0) { combo.nova = 1; if (!SR.wait()) shout(COMBO[r0][1], 0, 12 + r0 * 13, '#ff8a3a', e.y); G.snd('good'); }
    if (e.ep) EP.dead(e);
    if (!e.ep && e.mod && e.mod.includes('split')) for (let i = 0; i < 4; i++) { const o = foe('mob', e.n.split(' ').slice(1).join(' '), e.tr.slice(), W.f, e.x + rnd(-34, 34), e.y + rnd(-34, 34), 0); o.aw = true; o.stun = 0.35; fit(o); W.en.push(o); }
    tally(e); SR.dead(e); rite('dead', e); charge(FILL[e.k] || 0);
    artKill(e);
    burst(e.x, e.y, e.k === 'ghost' || e.k === 'mine' ? '#5fe0b0' : '#8f1712', e.k === 'mob' ? 12 : 34, e.k === 'mob' ? 170 : 280); if (!e.box) splat(e.x, e.y, e.k === 'mob' ? 9 : e.k === 'boss' ? 46 : 20, e.k === 'ghost' || e.k === 'mine' ? 'rgba(40,120,94,.35)' : 'rgba(96,12,10,.55)');
    if (e.k === 'mob' || e.k === 'elite') { const a = Math.hypot(e.kx, e.ky) > 40 ? Math.atan2(e.ky, e.kx) : Math.atan2(e.y - P.y, e.x - P.x), v = e.tr.includes('boom') && !e.lord ? 320 : e.k === 'mob' ? rnd(190, 330) : 150; if (W.dead.length > 44) W.dead.shift(); e.flash = 0; W.dead.push({ e, x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.8, r: 0, vr: (Math.cos(a) < 0 ? -1 : 1) * rnd(5, 11), t: 0, T: e.tr.includes('boom') && !e.lord ? 0.42 : e.k === 'mob' ? rnd(0.34, 0.48) : 0.6, up: rnd(16, 34) });
      if (e.tr.includes('boom') && !e.lord) { const q = { x: e.x + Math.cos(a) * 82, y: e.y + Math.sin(a) * 66, r: 10 }; fit(q); W.zones.push({ k: 'c', x: q.x, y: q.y, r: e.k === 'mob' ? 60 : 84, t: 0, T: 0.42, dmg: e.atk * 1.5, by: e, blow: W.chain + 1 }); } // 맞은 쪽으로 날아가 떨어진 자리에서 터진다. 적도 휩쓸린다
      if (e.k === 'mob' && !e.call && !e.box && !e.tr.includes('boom')) { if (W.fell.length > 30) W.fell.shift(); W.fell.push({ x: e.x, y: e.y, t: W.t, n: e.n, tr: e.tr }); } }
    hurl(e); if (!e.box) mass(e);
    if (e.k !== 'mob') { stop = 0.12; shake = 9; G.buzz(40); }
    if (e.k === 'elite' && !e.lord) { stop = HIT.fell[0] * (calm ? 0.5 : 1); slow = Math.max(slow, HIT.fell[1] * (calm ? 0.5 : 1)); }
    perish(e); if (e.sy) W.fall.fall(e);
    if (st.a.corpse) W.corpse.push({ x: e.x, y: e.y, t: 0.09 });
    if (st.d.pyre && W.fire.length < 70) for (let i = 0; i < 3; i++) W.fire.push({ x: e.x + rnd(-14, 14), y: e.y + rnd(-10, 10), t: 0 });
    if (st.d.starfall && chance(e.k === 'mob' ? 14 : 100)) { const t = aim(260) || e; W.met.push({ x: t.x, y: t.y, t: 0, T: 0.45, r: 56 * wide(), dmg: st.a.meteor / 100 * 0.6, sm: true }); }
    G.snd(e.k === 'mob' ? 'slay' : 'kill');
    if (st.a.kill && ++P.fed >= 10) { P.fed = 0; const v = st.hp * st.a.kill / 100; if (G.run().hp < st.hp) txt(P.x, P.y - 40, '+' + num(v), '#8fe08a', 14); heal(v); }
    if (chance(e.box ? 0 : e.k === 'mob' ? 4 : 100)) W.orbs.push({ x: e.x, y: e.y, t: 0 });
    if (e.k === 'boss') {
      cleared(); title(e.n, W.hits ? '처치' : `완벽한 승리  전리품 ${G.clean()}`, '#ffce5a'); slow = 0.9; for (let i = 0; i < 3; i++) W.bolts.push({ k: 'ring', x: e.x, y: e.y, r: 110 + i * 90, t: -i * 0.09, T: 0.9, col: i ? '#ffce5a' : '#ff5a3a' });
      say(word('out'), 3.6); if (W.zi === 3) { W.dawn = 0.001; burst(e.x, e.y - 40, '#ffe9a8', 60, 420); }
    }
    if (e.lord && mate(e)) alone(e); else if (e.lord) { // 불길이 걷히고 일대일이 끝난다
      const neat = !e.redo && W.hits === e.h0; W.pen = null; W.later = []; W.zones = W.zones.filter((z) => z.by !== e); W.shots = W.shots.filter((s) => s.by !== e); W.en.forEach((o) => { if (o.in) o.gone = true; else if (o !== e) o.cd = Math.max(o.cd, rnd(0.6, 1.4)); }); slow = 0.7; shake = Math.max(shake, 9); for (let i = 0; i < 3; i++) W.bolts.push({ k: 'ring', x: e.x, y: e.y, r: 90 + i * 80, t: -i * 0.08, T: 0.8, col: i ? '#ffce5a' : e.col });
      if (neat) { const [s, it] = G.neat(); title('완벽한 승리', `전리품 ${s}`, '#ffce5a'); if (it) drop(it, e.x, e.y + 30, null, 0.5, e); } else title(e.n, '처치', '#ffce5a');
    }
    coins(e.x, e.y, e.k === 'mob' ? (W.gild ? ri(1, 3) : chance(12) ? 1 : 0) : e.lord ? 10 : { elite: 5, ghost: 4, mine: 8, boss: 18, imp: 20 }[e.k]);
    if (W.tomb && e.k === 'ghost' && !e.items.some((it) => it.r > 2) && !W.en.some((o) => o !== e && o.k === 'ghost' && o.hp > 0)) e.items.push(G.makeItem(W.f, 3)); // 마지막 타락자는 영웅 장비를 꼭 내놓는다
    e.half = !!(e.lord && mate(e)); // 둘 가운데 먼저 쓰러진 쪽. 껐다 켜도 그 몫은 한 번만 준다
    const way = G.save().lifts.length, had = R0.box, got = XG.take(e, G.onKill(e)); if (R0.box && R0.box !== had) boxOut(e, R0.box); if (G.save().lifts.length > way) W.soon = 1.8; // 떨어뜨릴 장비. 새 지역이 열렸으면 조금 뒤에 알린다
    if (e.hunt) { // 처음 잡은 사냥개는 다시 일어나 따라온다. 그다음부터는 내 사냥개가 큰다
      if (!D) { dogIn(e.x, e.y, 1.25); slow = 0.9; title('길들이기 성공', G.dogName(), '#ffce5a'); G.buzz([40, 60, 40]); } else dogUp();
    }
    if (e.k === 'mine') { // 복수
      say('이제… 돌아가자.', 3.2); slow = 0.9; title('복수', `${loads(e)} 회수  전리품 ${G.loot()}`, '#ffce5a'); for (let i = 0; i < 3; i++) W.bolts.push({ k: 'ring', x: e.x, y: e.y, r: 80 + i * 75, t: -i * 0.08, T: 0.8, col: i ? '#ffce5a' : '#5fe0b0' });
      burst(e.x, e.y, '#ffce5a', 30, 320); heal(st.hp * 0.5); buff = { k: 'fury', t: 20, c: 0 }; G.snd('win'); G.buzz([60, 40, 120]);
    }
    if (e.ep && EP.keep(e, got)) got.length = 0; // 갈라지는 정예의 장비는 마지막 하나가 쓰러질 때 나온다
    const many = got.length; got.sort((a, b) => a.r - b.r).forEach((it, i) => { // 여럿이면 하나씩, 좋은 것을 맨 나중에
      const a = many > 6 ? i * 2.4 : i * TAU / many, r = many < 2 ? 0 : many > 6 ? 17 * Math.sqrt(i + 2) : many > 3 ? 58 : 36, q = drop(it, e.x + Math.cos(a) * r, e.y + Math.sin(a) * r, null, e.k === 'boss' ? 1.25 + i * 0.35 : (e.sy ? 0.65 : 0) + (e.ep ? ELITE.loot + i * 0.2 : many < 2 || e.k === 'mob' ? 0 : 0.15 + i * Math.min(0.22, 1.3 / many)), e); if (q.t >= 0) popped(q);
    });
    if (e.k === 'boss' || (e.lord && W.hell)) { W.en.forEach((o) => { if (o !== e && (o.k === 'mob' || (W.hell && o.k === 'elite'))) { o.hp = 0; o.gone = true; } }); W.zones = []; W.shots = []; W.stairs = fork(W.f, W.w / 2 - 110, W.w / 2 + 110, 110); G.onNear(); }
    refresh();
  }
  function hurt(d, by, quiet) {
    const R = G.run(); if (P.dead || P.dash || P.ult || P.roll || SR.is('guard') || P.out) return 0; // 돌진 중이나 필살기를 쓰는 동안, 구르는 동안에는 맞지 않는다
    d *= (1 - st.red) * (buff && buff.k === 'guard' ? 0.4 : 1); if (st.u.coffin && !R.bag.length) d *= 0.55; if (W.curse) d *= ODD.hurt; d *= SR.soft();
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
    if (P.roll) return dodge(e); if (P.dash || P.ult || P.inv > 0 || SR.is('guard') || P.out) return;
    W.hits++; if (P.home > 0) P.home = 2; const big = d * (1 - st.red) > st.hp * 0.05; P.inv = big ? 0.5 : 0.12; if (big) { const q = at(e, P.x, P.y); P.kx = Math.cos(q) * 250; P.ky = Math.sin(q) * 250; } // 크게 맞으면 밀려나고 잠깐 무적이다
    if (e.k !== 'mob') G.tip('roll', '빠르게 밀면 구르기');
    const got = hurt(d, e); if (P.dead) return; if (e.sy) W.fall.got(e);
    if (e.tr.includes('vam')) e.hp = Math.min(e.max, e.hp + got * (e.k === 'mob' ? 1 : 1.5));
    if (e.tr.includes('psn')) { P.psn = Math.min(6, P.psn + 1); P.psnT = 1; P.psnBy = e; }
    if (st.thorn) {
      W.bolts.push({ k: 'ring', x: P.x, y: P.y, r: thornR(), t: 0, T: 0.22, col: '#ff9b45' }); thorned();
      foes().forEach((o) => { if (Math.hypot(o.x - P.x, o.y - P.y) < thornR() + o.r) { if (strike(o, st.atk * st.thorn, 'thorn', 60)) bleed(o, st.a.thornBleed); if (st.d.icethorn && o.hp > 0) ice(o, 1.2); } });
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
    artDodge();
  }
  // 맞기 직전에 걸어서 비켜섰다: 필살기가 조금 차고, 다음 공격이 바로 세 번째 공격으로 나간다
  function graze(e) {
    if (P.roll && !P.dead) return dodge(e); // 마지막 순간에 굴러서 빠져나온 것도 회피다
    const m = e.k === 'mob'; if (P.dead || P.inv > 0 || P.roll || P.dash || P.ult || W.t - (P.gT || -9) < (m ? 1.2 : 0.6)) return; P.gT = W.t; charge(m ? 2 : 6); P.n += FIN.n - 1 - P.n % FIN.n; P.cd = Math.min(P.cd, 0.05);
    W.bolts.push({ k: 'ring', x: P.x, y: P.y - 6, r: m ? 30 : 48, t: 0, T: 0.3, col: '#ffe28a' }); if (!m) { txt(P.x, P.y - 54, '간발', '#ffe28a', 20); slow = Math.max(slow, 0.1); G.snd('dodge'); G.buzz(12); }
    artDodge();
  }
  const wt = () => { const w = G.run().eq.w; return (w && w.t) || 'sword'; };
  // 공격 모양을 바꾸는 전설 무기(form.js). 지금 든 것이 그것이면 그 꼴을, 아니면 null
  let form = null, formK = '', past = null; // past: 바꿔 들기 전의 무기가 이미 내보낸 것. 잠깐은 마저 친다
  const HELD = ['whirl', 'beam', 'hook', 'swell'], THROWN = ['loose', 'rift', 'recall', 'hook', 'rod', 'spiral', 'waves'], ROUND = ['loose', 'whirl', 'rift', 'rod', 'spine', 'spiral']; // HELD 손에 쥐고 있어야 하는 것, THROWN 사거리가 휘두르는 거리가 아닌 것, ROUND 회전 베기를 스스로 그리지 않는 것
  const pastOff = () => { if (past && past.f.end) past.f.end(); past = null; };
  function pastStep(dt) { if (!past) return; if ((past.t -= dt) <= 0) return pastOff(); shot = true; past.f.step(dt); shot = false; }
  const formDraw = (k) => [past && past.f, fm()].forEach((f) => { if (f && f[k]) { c.save(); f[k](); c.restore(); } });
  function fm() { const w = G.run().eq.w, u = (w && w.u) || ''; if (u !== formK) { pastOff(); if (form && form.step && !HELD.includes(formK)) past = { f: form, t: 2.4 }; else if (form && form.end) form.end(); formK = u; form = WFORM[u] ? WFORM[u](FK) : null; } return form; }
  const wide = () => 1 + st.a.wide / 100;
  const reach = () => ({ sword: 60, dagger: 50, axe: 64, mace: 62, spear: 100, scythe: 74, bow: 215, staff: 190 })[wt()] * (wt() === 'staff' ? 1 : wide()) * artR() * ((fm() && form.reach) || 1) * SR.reach();
  const near2 = (x, y, r) => foes().filter((e) => Math.hypot(e.x - x, e.y - y) < r + e.r);
  // 공격이 닿을 때마다 장비 옵션이 붙는다
  function ice(e, t) { if (!(e.ice > 0)) e.zd = false; stun(e, t); if (e.stun > 0) e.ice = Math.min(t, e.stun); }
  function boltHit(e, k) { const a = st.a; if (e.bl && st.d.conduct) conduct(e, k); strike(e, st.atk * k * (1 + a.boltDmg / 100) * (st.u.eye ? 1 + 0.2 * e.bl : 1), 'bolt'); bleed(e, a.boltBleed); if (chance(a.boltStun)) stun(e, 1); }
  function zap(x, y, e, k) { W.bolts.push({ k: 'bolt', x, y, x2: e.x, y2: e.y - 8, t: 0, T: 0.2, col: '#ffd84a' }); boltHit(e, k); G.snd('bolt'); }
  function proc(e) { const a = st.a; if (chance(a.bleed)) bleed(e, 1); if (chance(a.frost)) ice(e, 1.3); if (st.wt.stun && chance(st.wt.stun)) stun(e, 0.8); }
  function fling(k, a, o) { if (W.kn.length < 90) W.kn.push(Object.assign({ k, x: P.x, y: P.y - 6, a, t: 0, T: 0.55, v: 420, r: 8, dmg: 0.9, kind: 'skill', pierce: true, hit: [] }, o)); }
  function blast(x, y, r, v, kind, col, kb) { const s0 = sum; let n = 0; sum = 0; W.bolts.push({ k: 'ring', x, y, r, t: 0, T: 0.25, col }); burst(x, y, col, 8, r * 4); smash(x, y, r); near2(x, y, r).forEach((e) => { if (!strike(e, v, kind, kb || (kind === 'atk' && P.fin ? HIT.least : 60))) return; n++; if (kind !== 'corpse') proc(e); }); if (kind !== 'corpse') weigh(n, x, y - 44, sum, true); sum = s0; }
  // 잠든 타락자는 휘두른 칼이나 번개에 휩쓸려 깨지 않는다
  const foes = () => W.en.filter((e) => e.hp > 0 && (e.aw || (e.k !== 'ghost' && e.k !== 'mine')) && (!W.pen || within(e))); // 불길 밖에서 구경하는 것은 맞지 않는다
  function aim(r) { let t = null, b = r; foes().forEach((e) => { const d0 = Math.hypot(e.x - P.x, e.y - P.y) - e.r, d = d0 - lure(e); if (d0 < r && d < b) { b = d; t = e; } }); return t; }
  const coolT = () => WSK[wt()][1] * (st.u.crown ? 0.5 : 1);
  function part(f) { const v = st.atk; if (ent && ent.dm < 1) st.atk = v * ent.dm; const r = f(); st.atk = v; return r; } // 뽑으면서 나가는 스킬은 나중에 닿아도 그 몫만큼만 아프다
  function skill() {
    if (P.dead || P.sk > 0 || !G.run()) return;
    if (P.art && P.art.w !== wt()) artIn(true); // 방금 바꿔 든 무기라면 먼저 새로 쥔다. 나중에 쥐면 이 스킬이 내보낸 것까지 지워진다
    const w = wt(), t = aim(240), full = artBig(t), m = wide() * full; P.fin = false; P.sk = coolT(); W.fall.wary(145); if (t) P.a = Math.atan2(t.y - P.y, t.x - P.x);
    if (fm() && form.skill && part(() => form.skill({ t, full, m }))) { G.snd('crit'); G.buzz(25); return; }
    if (w === 'sword') { P.dash = { t: 0.24, a: P.a, hit: [], big: full }; P.sw = 1; P.swA = P.a; }
    if (w === 'dagger') for (let i = -5; i <= 5; i++) fling('knife', P.a + i * 0.15, { kb: 90, kind: full > 1 ? 'back' : 'skill' });
    if (w === 'axe') { P.spin = 2; P.spinT = 0; P.spinB = full; }
    if (w === 'mace') { shake = 11; blast(P.x, P.y, 135 * m, st.atk * 2.4, 'skill', '#ffe9a8', 300); near2(P.x, P.y, 135 * m).forEach((e) => stun(e, 1.5)); cracks(P.x, P.y, 135 * m); }
    if (w === 'spear') { fling('lance', P.a, { kb: 300, r: 30 * m, v: 620, T: 0.5, dmg: 3 }); shake = 6; }
    if (w === 'scythe') { W.bolts.push({ k: 'ring', x: P.x, y: P.y, r: 175 * m, t: 0, T: 0.4, col: '#c78bff' }); tap(P.x, P.y, 175 * m); near2(P.x, P.y, 175 * m).forEach((e) => { if (strike(e, st.atk * 2, 'skill', -420)) proc(e); }); }
    if (w === 'bow') { const x = t ? t.x : P.x, y = t ? t.y : P.y - 90; for (let i = 0; i < 12; i++) W.met.push({ x: x + rnd(-80, 80), y: y + rnd(-80, 80), t: -i * 0.09, T: 0.3, r: 34 * m, dmg: 0.9, arrow: true }); }
    if (w === 'staff') for (let i = 0; i < 10; i++) fling('fire', i * TAU / 10, { T: 0.6, v: 260, dmg: 1, pierce: false });
    G.snd('crit'); G.buzz(25);
  }
  // 필살기: 적을 잡을수록 차오르고, 가득 차면 한 번에 쏟아 낸다
  function charge(v) { const R = G.run(), was = R.ult || 0; if (P.ult || P.dead || was >= 100) return; R.ult = Math.min(100, was + v * SR.fast()); if (R.ult >= 100) { G.snd('ready'); G.buzz(30); } }
  function ult() {
    const R = G.run(); if (!R || P.dead || P.ult || P.dash || (R.ult || 0) < 100) return; const w = wt(), t = aim(260);
    R.ult = 0; P.ult = { w, t: 0, n: 0, x: P.x, y: P.y, big: artBig(t) }; P.spin = 0; P.fin = false; if (t) P.a = Math.atan2(t.y - P.y, t.x - P.x); W.cut = { t: 0, T: calm ? 0.2 : 0.6, n: ULT[w][0] }; stop = Math.max(stop, W.cut.T); shake = 0; W.fall.wary(230); G.snd('ult'); G.buzz([30, 40, 90]);
  }
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function ultStep(dt) {
    const U = P.ult; if (!U) return; const w = U.w, m = wide() * U.big, v = st.atk, T = ULT[w][1]; U.t += dt;
    const beat = (gap, n, fn) => { while (U.n < n && U.t >= U.n * gap) fn(U.n++); };
    const prey = (r) => { const l = foes().filter((e) => Math.hypot(e.x - U.x, e.y - U.y) < r + e.r); return l.length ? pick(l) : null; };
    const spot = (r, j) => { const e = prey(r), q = rnd(0, TAU), d = rnd(40, r * 0.8); return e ? { x: e.x + rnd(-j, j), y: e.y + rnd(-j, j) } : { x: P.x + Math.cos(q) * d, y: P.y + Math.sin(q) * d }; };
    if (w !== 'sword') { U.x = P.x; U.y = P.y; }
    if (w === 'sword') beat(0.085, 16, () => { // 적 사이를 옮겨 다니며 벤다
      const e = prey(270), q = rnd(0, TAU), x = P.x, y = P.y; if (e) { P.x = e.x + Math.cos(q) * (e.r + 24); P.y = e.y + Math.sin(q) * (e.r + 24); fit(P); P.a = P.swA = Math.atan2(e.y - P.y, e.x - P.x); } P.sw = 1; P.side *= -1;
      W.bolts.push({ k: 'cut', x, y: y - 8, x2: P.x, y2: P.y - 8, t: 0, T: 0.3, col: '#ffce7a' }); near2(P.x, P.y, 74 * m).forEach((o) => { if (strike(o, v * 1.5, 'skill', 20)) proc(o); }); smash(P.x, P.y, 74); G.snd('crit');
    });
    if (w === 'dagger') beat(0.1, 17, (i) => { for (let k = 0; k < 9; k++) fling('knife', i * 0.27 + k * TAU / 9, { dmg: 0.8, v: 520, T: 0.6, kind: U.big > 1 ? 'back' : 'skill' }); G.snd('hit'); });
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
    const a = st.a; P.sk = Math.max(0, P.sk - dt * SR.fast()); ultStep(dt);
    if (combo.n && (combo.t -= dt) <= 0) combo.n = 0;
    if (combo.nova) { combo.nova = 0; shake = 9; blast(P.x, P.y, 150, st.atk * 2.5, 'skill', '#ff8a3a'); }
    if (buff) { buff.t -= dt; if (buff.k === 'storm' && (buff.c -= dt) <= 0) { buff.c = 0.45; const l = foes().filter((e) => Math.hypot(e.x - P.x, e.y - P.y) < 230); if (l.length) { const e = pick(l); W.bolts.push({ k: 'bolt', x: e.x + rnd(-30, 30), y: e.y - 230, x2: e.x, y2: e.y - 8, t: 0, T: 0.2, col: '#ffd84a' }); boltHit(e, 1.5); G.snd('bolt'); } } if (buff.t <= 0) buff = null; }
    if (P.dash) {
      const D = P.dash; D.t -= dt; P.x += Math.cos(D.a) * 720 * dt; P.y += Math.sin(D.a) * 720 * dt; fit(P); burst(P.x, P.y, '#e9e4dc', 2, 50);
      near2(P.x, P.y, 36 * wide() * D.big).forEach((e) => { if (!D.hit.includes(e)) { D.hit.push(e); if (strike(e, st.atk * 2.2 * (D.dm || 1), 'skill', 260)) proc(e); } });
      if (D.t <= 0) P.dash = null;
    }
    if (P.spin > 0) {
      P.spin -= dt; P.spinT -= dt; P.sw = 0.5 + (P.spin * 3) % 0.5; P.swA += dt * 20;
      if (P.spinT <= 0) { P.spinT = 0.2; blast(P.x, P.y, 84 * wide() * (P.spinB || 1), st.atk * 0.55 * (P.spinD || 1), 'skill', '#ffe9a8'); }
    }
    if (P.tw > 0) { P.tw -= dt; if (P.tw <= 0) { const t = aim(reach()); if (t) again(t); } }
    W.kn = W.kn.filter((k) => {
      if (k.k === 'wave' && !fly(k, dt)) return false; k.t += dt; k.x += Math.cos(k.a) * k.v * dt; k.y += Math.sin(k.a) * k.v * dt;
      const f0 = P.fin, s0 = sum; if (k.kind === 'atk') P.fin = !!k.fin; // 날아가는 사이에 다음 공격이 나가도 저를 쏜 공격이 세 번째였는지는 그대로다
      for (const e of near2(k.x, k.y, k.r)) {
        if (k.hit.includes(e)) continue; k.hit.push(e);
        if (k.k === 'fire') { const fr = (st.u.sun ? 96 : 48) * wide() * (k.big || 1); ember(k.x, k.y, fr); shot = true; blast(k.x, k.y, fr, st.atk * k.dmg, k.kind, '#ff8a3a'); shot = false; kindle(k.x, k.y, fr); P.fin = f0; return false; }
        full = !!k.glow; way = k.k === 'pike' ? k.a : null; shot = true; const ok = strike(e, st.atk * k.dmg, k.kind, k.kb || 25); full = shot = false; way = null; if (ok) proc(e); waved(k, e); if (k.k === 'wave' && st.d.frostwave && e.hp > 0 && chance(45)) ice(e, 1.1); if (!k.pierce) { P.fin = f0; return false; }
      } P.fin = f0;
      if (sum > s0 && (k.k === 'arrow' || k.k === 'lance')) { const n = k.hit.length; k.sm = (k.sm || 0) + sum - s0; weigh(n, k.x, k.y - 44, k.sm); if (n >= HIT.many) k.sm = 0; } // 꿰뚫는 것도 여럿을 맞히면 무겁고 합이 뜬다
      return k.t < k.T || turnBack(k);
    });
    if (a.orbit) { P.oa += dt * 3.4; const on = orbN(); for (let i = 0; i < on; i++) { if (cb().out[i]) continue; const q = P.oa + i * TAU / on, r = orbR(); near2(P.x + Math.cos(q) * r, P.y + Math.sin(q) * r, orbZ()).forEach((e) => { if (W.t - (e.oT || -9) > 0.4) { e.oT = W.t; bladeHit(e); if (st.d.zapblade && chance(40)) { const o = foes().find((q2) => q2 !== e && Math.hypot(q2.x - e.x, q2.y - e.y) < 130); if (o) zap(e.x, e.y - 8, o, a.bolt / 100 * 0.6); else if (e.hp > 0) zap(P.x, P.y - 12, e, a.bolt / 100 * 0.6); } } }); if (st.d.fireblade && W.fire.length < 70 && chance(9)) W.fire.push({ x: P.x + Math.cos(q) * r, y: P.y + Math.sin(q) * r, t: 0.6 }); } }
    if (a.trail) {
      P.fT -= dt; if (P.mv && P.fT <= 0) { P.fT = 0.14; W.fire.push({ x: P.x, y: P.y + 6, t: 0 }); }
      P.fH -= dt; if (P.fH <= 0 && W.fire.length) { P.fH = 0.4; foes().forEach((e) => { if (W.fire.some((q) => Math.hypot(q.x - e.x, q.y - e.y) < 15 + e.r)) strike(e, st.atk * a.trail / 100, 'skill'); }); }
    }
    W.fire = W.fire.filter((q) => (q.t += dt) < 2);
    if (a.meteor) { P.mT -= dt; if (P.mT <= 0) { const t = aim(230); if (t) { P.mT = 4; sky(t); } } }
    const land = []; W.met = W.met.filter((q) => { q.t += dt; if (q.t < q.T) return true; land.push(q); return false; });
    land.forEach((q) => { blast(q.x, q.y, q.r, st.atk * q.dmg, 'skill', q.arrow ? '#e9e4dc' : st.d.icemeteor ? '#9fdcff' : '#ff8a3a'); if (!q.arrow && st.d.icemeteor) near2(q.x, q.y, q.r).forEach((e) => ice(e, 1.6)); if (!q.arrow) { shake = Math.max(shake, 5); landed(q); } });
    const cs = W.corpse; W.corpse = []; cs.forEach((q) => { if ((q.t -= dt) > 0) W.corpse.push(q); else { blast(q.x, q.y, 56 * wide(), st.atk * a.corpse / 100, 'corpse', '#c02a1e'); if (st.d.bloodburst) near2(q.x, q.y, 56 * wide()).forEach((e) => bleed(e, 3)); } });
    comboStep(dt);
  }
  function swing(t) { attack(t); if (chance(st.a.twin)) { if (P.tw > 0 && !P.dead) again(t); P.tw = 0.13; } } // 아주 빠르게 휘두르면 앞의 연격을 먼저 낸다
  function attack(t) {
    const A = artUse(), a = st.a, w = wt(), F = fm(), fin = ++P.n % FIN.n === 0 || SR.is('fury'), R = reach() * (fin ? FIN.r : 1) * (P.ring ? 1.15 : 1) * A.r, big = (fin ? FIN.dmg : 1) * A.d * ((F && F.dmg) || 1), v = st.atk * st.wt.mul * big; P.fin = fin; P.a = P.swA = Math.atan2(t.y - P.y, t.x - P.x); P.sw = 1; P.side *= -1; smash(P.x, P.y, Math.min(R, 100) * 0.8, 1); slash(t, F && THROWN.includes(formK) ? R / F.reach : R, w, fin, A);
    const inR = (e, r) => Math.hypot(e.x - P.x, e.y - P.y) < r + e.r;
    const off = (e, b) => { let q = Math.atan2(e.y - P.y, e.x - P.x) - (b == null ? P.a : b); while (q > Math.PI) q -= TAU; while (q < -Math.PI) q += TAU; return Math.abs(q); };
    let hit = [];
    if (F && F.swing) hit = F.swing({ t, fin, R, A, big, v, off, inR }) || [];
    else if (P.ring && !ranged()) hit = foes().filter((e) => inR(e, R)); // 회전 베기
    else if (w === 'axe' || (w === 'scythe' && st.u.reaper)) hit = foes().filter((e) => inR(e, R));
    else if (w === 'mace') { const x = P.x + Math.cos(P.a) * 34, y = P.y + Math.sin(P.a) * 34, r = 48 * wide() * (fin ? 1.5 : 1) * A.q; hit = near2(x, y, r); if (A.k === 'quake') cracks(x, y, r); W.bolts.push({ k: 'ring', x, y, r, t: 0, T: fin ? 0.34 : 0.25, col: fin ? '#ffe9a8' : '#e9e4dc' }); if (fin) { W.bolts.push({ k: 'ring', x, y, r: r * 0.66, t: -0.05, T: 0.3, col: '#fff' }); burst(x, y + 6, '#a89a84', 12, 200); } shake = Math.max(shake, 2.5); }
    else if (w === 'dagger') hit = foes().filter((e) => e === t || (inR(e, R + 12) && off(e) < (fin ? 0.62 : 0.35)));
    else if (w === 'spear') { const as = st.u.trident ? [P.a, P.a - 0.5, P.a + 0.5] : [P.a]; hit = foes().filter((e) => e === t || (inR(e, R) && as.some((q) => off(e, q) < 0.2))); }
    else if (w === 'scythe') hit = foes().filter((e) => e === t || (inR(e, R) && off(e) < (fin ? 4 : 1.5)));
    else if (w === 'bow') { const n = st.u.volley ? 2 : 0; for (let i = -n; i <= n; i++) fling('arrow', P.a + i * 0.17, { v: fin ? 680 : 560, T: 0.45 * wide() * artR(), glow: A.k === 'draw', r: (fin ? 14 : 8) * wide(), dmg: st.wt.mul * big, kind: 'atk', pierce: fin, kb: fin ? HIT.least : 25, fin }); }
    else if (w === 'staff') fling('fire', P.a, { v: 330, T: 0.7, dmg: st.wt.mul * big, kind: 'atk', pierce: false, big: fin ? 1.6 : 1, fin });
    else hit = foes().filter((e) => e === t || (inR(e, R) && off(e) < (fin ? 1.9 : 1.05)));
    if (A.k === 'ctr' && !(F && F.swing)) { P.aR = R; hit = foes().filter((e) => e === t || (inR(e, R) && off(e) < ART.sword[2].arc / 360 * Math.PI)); } // 되받아 베기
    const tip = w === 'spear' ? hit.filter((e) => (P.art && P.art.g > 0) || Math.hypot(e.x - P.x, e.y - P.y) >= reach() * ART.spear[2].from) : []; // 창끝에 맞은 적
    if (tip.length) { const far = R * ART.spear[2].far, as = st.u.trident ? [P.a, P.a - 0.5, P.a + 0.5] : [P.a]; P.aR = far; P.aw = ART.spear[2].c; foes().forEach((e) => { if (!hit.includes(e) && inR(e, far) && as.some((q) => off(e, q) < 0.2)) hit.push(e); }); } // 그 뒤까지 꿰뚫는다
    const kb0 = ({ mace: 190, axe: 110, dagger: 25, spear: 110, scythe: -70 }[w] || 70) * (fin ? FIN.kb : 1), kb = fin && kb0 > 0 ? Math.max(HIT.least, kb0 * HIT.push) : kb0;
    if (fin && hit.length) { shake = Math.max(shake, 5); if (W.t - W.stopT > 0.35) { W.stopT = W.t; stop = Math.max(stop, 0.05); } }
    sum = 0; full = !!A.k; if (fin && !ranged()) scar(w, R);
    hit.forEach((e) => { const s = tip.includes(e); edge = s || A.d > 1 ? ART[w][2].c : ''; if (strike(e, s ? v * ART.spear[2].dmg : v, 'atk', kb)) proc(e); edge = ''; }); full = false; weigh(hit.length, ...beside(R), sum);
    if (A.k === 'quake') hit.forEach((e) => { if (e.hp > 0 && e.k === 'mob') stun(e, ART.mace[2].stun); }); else if (A.k === 'storm') shock(R, hit);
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
    combine(t, fin);
  }
  function stun(e, t) { const top = e.k === 'boss' || e.lord || e.k === 'mine'; if (e.box || e.k === 'seal' || e.rl) return; if (top) { if (W.t < (e.sIm || 0) || e.end === 1 || (e.act && e.act !== 'hit')) return; e.sIm = W.t + 5; } e.stun = Math.max(e.stun, top ? t * 0.35 : t); e.wind = 0; e.act = ''; e.z = 0; }

  /* ---------- 날아가고 부딪히고 터진다. 숫자는 data.js 의 HIT 과 KEG ---------- */
  // from: 지금 치고 있는 것이 내가 아닐 때(날아온 몸, 벽, 터진 것). { d 몇 번째로 이어진 몸인지, a 날아갈 쪽, g 같은 한 방에서 나온 것들, n 연쇄로 셀지, st 박힌 자리 }
  // way: 나에게서 먼 쪽이 아닌 다른 쪽으로 밀 때의 각, full: 싸움법이 가득 찬 공격, sum: 한 번 휘둘러 들어간 피해, shot: 날아간 것이 맞힌 것. 그사이 단검으로 바꿔 들어도 등을 찌른 것으로 치지 않는다
  let from = null, way = null, full = false, sum = 0, shot = false;
  const blowOf = () => { if (!W.gp || W.gp.t !== W.t) W.gp = { t: W.t, n: 0 }; return W.gp; }; // 같은 순간에 들어간 것은 한 방이다
  const heavy = (kind, kb, back) => !!from || !!P.ult || full || back || kind === 'ember' || kind === 'keg' || (kind === 'atk' && (P.fin || !!edge)) || (kind === 'skill' && Math.abs(kb || 0) >= 50);
  // 피해가 들어간 뒤: 몸이 눌리고, 세게 밀렸으면 벽에 박힐 수 있고, 쓰러졌으면 어떻게 날아갈지 적어 둔다
  function dealt(e, d, kind, kb, back) {
    sum += d; const hard = heavy(kind, kb, back); if (from || kb) { e.sqT = HIT.lean; e.sqA = from && from.a != null ? from.a : way != null ? way : at(P, e.x, e.y); }
    if (hard && e.brk > W.t && e.ice > 0 && e.hp > 0) { e.brk = 0; nought(e); }
    if (kb > 0 && !from && (hard || kb >= 100)) { e.hv = W.t + 0.45; e.hg = null; }
    if (e.hp <= 0) e.hl = from || (hard || d >= HIT.fly.over * (e.hp + d) ? { d: 1, a: way, g: blowOf() } : null);
  }
  // 세게 맞아 쓰러진 몸(W.dead 의 맨 끝)은 더 멀리 날아가며 깨어 있는 악마를 친다
  function hurl(e) {
    const h = e.hl, q = W.dead[W.dead.length - 1], F = HIT.fly; e.hl = from = null; // 쓰러지며 벌어지는 다른 일은 이 한 방의 것이 아니다
    if (!h || !q || q.e !== e || e.lord || e.box) return;
    if (h.g && h.n && ++h.g.n >= F.word) { const n = h.g.n; shout('연쇄', n, n, '#ffb45a', e.y); if (n === F.word) { charge(F.ult); show({ k: 'ring', x: e.x, y: e.y, r: 130, T: 0.45, col: '#ffb45a' }); show({ k: 'ring', x: e.x, y: e.y, r: 92, T: 0.4, col: '#fff2c0' }); } }
    if (e.tr.includes('boom') || (e.ep && e.ep.gone)) return; if (h.st) return plaster(q, h.st); const a = h.a != null ? h.a : at(P, e.x, e.y), m = e.k === 'mob' ? 0 : 1; // 터지는 것은 제 갈 길로 날아가서 터진다. 갈라진 정예는 몸이 안 보이니 날지 않는다
    const on = h.d <= F.deep && W.dead.reduce((n, o) => n + (o.fl ? 1 : 0), 0) < F.cap, v = on ? F.v[m] * rnd(0.92, 1.08) : 300; q.vx = Math.cos(a) * v; q.vy = Math.sin(a) * v; if (!on) return;
    q.T = F.T; q.up = 13; q.vr = (Math.cos(a) < 0 ? -1 : 1) * rnd(13, 18); q.fl = { a, d: h.d, g: h.g || blowOf(), n: 0, l: [], r: F.r * (m ? 1.4 : 1), inn: null };
  }
  function flyStep(dt) {
    const F = HIT.fly; for (let i = 0; i < W.dead.length; i++) {
      const q = W.dead[i], f = q.fl; if (!f || q.t >= q.T) continue; q.t += dt; q.x += q.vx * dt; q.y += q.vy * dt; const s = 1 - 2.6 * dt; q.vx *= s; q.vy *= s; q.r += q.vr * dt;
      if (f.n < F.n && !P.dead) for (let j = 0; j < W.en.length && f.n < F.n; j++) { const e = W.en[j]; if (!e.aw || e.gone || e.hp <= 0 || e.box || e.k === 'seal' || Math.abs(e.x - q.x) > 60 || Math.hypot(e.x - q.x, e.y - q.y) > f.r + e.r || (W.pen && !within(e)) || f.l.includes(e)) continue; f.l.push(e); f.n++; q.vx *= 0.84; q.vy *= 0.84; bowl(e, f); }
      tap(q.x, q.y, 8); const o = wallAt(q, 9, Math.cos(f.a), Math.sin(f.a), f); if (o) plaster(q, o);
    }
  }
  // 날아온 몸에 맞았다. 파수꾼과 보스와 타락자는 다치기만 한다
  function bowl(e, f) {
    const F = HIT.fly, m = 12 / e.r; from = { d: f.d + 1, a: f.a, g: f.g, n: true }; strike(e, st.atk * F.dmg, 'body', 0); from = null; G.snd('bump'); if (e.gone || e.lord || sp(e) || e.k === 'imp') return;
    e.kx += Math.cos(f.a) * F.kb * m; e.ky += Math.sin(f.a) * F.kb * m; e.hv = W.t + 0.45; e.hg = f.g; if (e.k === 'mob') stun(e, 0.4); else if (W.t - (e.bsT || -9) > 1.2) { e.bsT = W.t; stun(e, 0.2); }
  }
  // 이쪽(ux, uy)으로 가던 몸이 벽이나 기둥이나 불의 둘레에 닿았는가. f.inn: 불의 둘레 안에서 떠난 몸인지
  function wallAt(o, r, ux, uy, f) {
    for (const p of W.pil) { const dx = p.x - o.x, dy = p.y - o.y, d = Math.hypot(dx, dy) || 1; if (d < p.r + r + 2 && dx * ux + dy * uy > d * 0.35) return { x: p.x - dx / d * p.r, y: p.y - dy / d * p.r, a: Math.atan2(dy, dx), p }; }
    if (o.x < 18 + r && ux < -0.35) return { x: 15, y: o.y, a: Math.PI }; if (o.x > W.w - 18 - r && ux > 0.35) return { x: W.w - 15, y: o.y, a: 0 }; if (o.y < 36 + r && uy < -0.35) return { x: o.x, y: 31, a: -Math.PI / 2 }; if (o.y > W.h - 18 - r && uy > 0.35) return { x: o.x, y: W.h - 14, a: Math.PI / 2 };
    const q = W.pen; if (!q) return null; const dx = o.x - q.x, dy = o.y - q.y, d = Math.hypot(dx, dy) || 1, s = (dx * ux + dy * uy) / d, inn = f ? (f.inn == null ? (f.inn = d < q.r) : f.inn) : within(o), a = Math.atan2(dy, dx); if (inn ? d > q.r - r - 6 && s > 0.35 : d < q.r + r + 10 && s < -0.35) return { x: q.x + dx / d * q.r, y: q.y + dy / d * q.r, a: inn ? a : a + Math.PI, fire: true }; return null;
  }
  // 밀려난 악마가 어디에 닿았는지. 박혀서 죽으면 true
  function shoved(e) {
    const v = Math.hypot(e.kx, e.ky), m = e.k === 'mob' ? 0 : 1; if (v < HIT.slam.v || (e.k !== 'mob' && e.k !== 'elite') || e.lord || W.t - (e.slT || -9) < HIT.slam.gap[m]) return false;
    const o = wallAt(e, e.r, e.kx / v, e.ky / v); if (o) slam(e, o); return !!e.gone;
  }
  function slam(e, o) { // o: wallAt 이 돌려준 자리. o.trap 이면 켜진 함정으로 떠밀린 것
    const H = HIT.slam, m = e.k === 'mob' ? 0 : 1, g = e.hg; e.hv = 0; e.hg = null; e.slT = W.t; if (!o.trap) { e.kx *= -0.25; e.ky *= -0.25; dent(o, m); } burst(o.x, o.y - 8, o.fire ? '#ff8a3a' : '#b8aa94', m ? 16 : 9, 210);
    if (W.bolts.length < 100) W.bolts.push({ k: 'star', x: o.x, y: o.y - 11, r: m ? 54 : 38, a: rnd(0, TAU), t: 0, T: 0.17, col: '#ffe9c8' }); G.snd('thud', { gain: m ? 1.2 : 0.9 }); if (m) jolt(4);
    from = { d: 9, a: o.a, g, n: !!g, st: o.trap ? null : o }; strike(e, st.atk * H.dmg, 'slam', 0); from = null; if (!e.gone) stun(e, H.stun[m]);
  }
  function plaster(q, o) { // 벽에 붙었다가 미끄러져 내린다
    q.fl = null; q.vx = q.vy = q.vr = q.r = q.t = 0; q.up = 0; q.T = o.fire ? 0.3 : 0.95; q.st = o.a; if (o.fire) return burst(q.x, q.y - 8, '#ff8a3a', 10, 190); splat(o.x, o.y - 8, 5, 'rgba(96,12,10,.55)'); if (q.e.hp <= 0 && W.t - (q.e.slT || -9) > 0.05) { dent(o, 0); burst(o.x, o.y - 8, '#b8aa94', 6, 160); G.snd('thud', { gain: 0.5 }); }
  }
  // 부딪힌 자리에 남는 금. 기둥의 것은 기둥이, 벽의 것은 W.dent 가 들고 있다
  function dent(o, big) {
    if (o.fire) return; if (!o.p) for (const q of W.dent) if (Math.abs(q.x - o.x) < 40 && Math.abs(q.y - o.y) < 40) { q.t = W.t; return; } // 같은 데를 또 박으면 금이 늘지 않고 오래간다
    const side = !o.p && Math.abs(Math.cos(o.a)) > 0.5, fx = side ? 0.6 : o.p ? 0.9 : 1.35, fy = side ? 1.35 : o.p ? 1.15 : 0.6, r = (!o.p ? 24 : o.p.s === 'tree' ? 9 : Math.min(17, o.p.r * 0.72)) * (big ? 1.3 : 1), l = [], hole = [], n = big ? 7 : 5; // 벽을 따라 길게 갈라진다
    for (let i = 0; i < 11; i++) { const a = i * TAU / 11, s = r * (i % 2 ? 0.3 : 0.17) * rnd(0.85, 1.2); hole.push(Math.cos(a) * s * fx, Math.sin(a) * s * fy); } l.push(hole);
    for (let i = 0; i < n; i++) { // 끝으로 갈수록 가늘다
      const a = i * TAU / n + rnd(-0.25, 0.25), b = a + rnd(-0.5, 0.5), e = r * rnd(0.8, 1.15), x1 = Math.cos(a) * e * 0.55, y1 = Math.sin(a) * e * 0.55, x2 = x1 + Math.cos(b) * e * 0.5, y2 = y1 + Math.sin(b) * e * 0.5, u = -Math.sin(a), v = Math.cos(a); l.push([u * 1.9, v * 1.9, x1 + u, y1 + v, x2, y2, x1 - u, y1 - v, -u * 1.9, -v * 1.9].map((q, j) => q * (j % 2 ? fy : fx)));
    }
    const d = { x: o.p ? Math.cos(o.a + Math.PI) * o.p.r * 0.32 : o.x, y: o.p ? (Math.sin(o.a) > 0.3 ? -36 : -19) : o.y, l, t: W.t, r }, to = o.p ? o.p.dn || (o.p.dn = []) : W.dent; if (to.length >= (o.p ? 3 : 12)) to.shift(); to.push(d);
  }

  /* 터지는 것 */
  const kegIn = (o) => !W.pen || gapTo(o, W.pen) < W.pen.r + 6; // 불의 둘레 안팎은 서로 닿지 않는다
  function light(o, t) { if (o.used || o.fuse > 0 || !kegIn(o)) return; o.fuse = o.f0 = t || HIT.keg.fuse; G.snd('hiss'); }
  function tap(x, y, r, t) { for (const o of W.kegs) if (!o.used && Math.abs(o.x - x) < r + 20 && Math.hypot(o.x - x, o.y - y) < r + o.r) light(o, t); }
  // 깨어 있는 악마가 넉넉히 둘러싼 것. 닿는 거리에 있으면 그것부터 친다
  function kegAim(r) {
    for (const o of W.kegs) { if (o.used || o.fuse > 0 || !kegIn(o) || Math.hypot(o.x - P.x, o.y - P.y) - o.r > r) continue; let n = 0; for (const e of W.en) if (e.aw && !e.gone && e.hp > 0 && !e.box && e.k !== 'seal' && (!W.pen || within(e)) && Math.hypot(e.x - o.x, e.y - o.y) < HIT.keg.r) n++; if (n >= HIT.keg.crowd) return o; } return null;
  }
  // 칼이 지나간 쪽에 있던 것만 불이 붙는다. 등 뒤의 것은 그대로다
  function slash(t, R, w, fin, A) {
    if (!W.kegs.length || ranged()) return; const half = P.ring || w === 'axe' || (w === 'scythe' && (fin || st.u.reaper)) ? 9 : A.k === 'ctr' ? 2.6 : { sword: fin ? 1.9 : 1.05, mace: 1.25, dagger: fin ? 0.62 : 0.4, spear: 0.24, scythe: 1.5 }[w] || 1;
    for (const o of W.kegs) if (o === t || (Math.hypot(o.x - P.x, o.y - P.y) < R + o.r && Math.abs(turnTo(P.a, at(P, o.x, o.y))) < half)) light(o);
  }
  function kegStep(dt) {
    W.oil = W.oil.filter((q) => { q.t += dt; if ((q.c -= dt) <= 0) { q.c = 0.4; near2(q.x, q.y, q.r * 0.9).forEach((e) => strike(e, st.atk * 0.4, 'skill')); } return q.t < q.T; });
    if (!W.kegs.length) return; if (P.dash) tap(P.x, P.y, 36 * wide()); const on = st.a.orbit ? orbN() : 0, hot = (W.kfT = (W.kfT || 0) - dt) <= 0; if (hot) W.kfT = 0.12;
    for (const o of W.kegs) {
      if (o.used) continue; if (o.fuse > 0) { if (W.parts.length < 190 && chance(55)) W.parts.push({ x: o.x + rnd(-5, 5), y: o.y - 30, vx: rnd(-70, 70), vy: -rnd(40, 150), t: 0, T: rnd(0.2, 0.4), col: chance(50) ? '#fff2c0' : KEG[o.s].c, z: rnd(1.6, 3.4) }); if ((o.fuse -= dt) <= 0) bang(o); continue; }
      if (W.run && W.run.on && !W.run.out && o.y > W.run.y - 46) { light(o, 0.3); continue; }
      if (W.kn.some((k) => k.t > 0 && Math.abs(k.x - o.x) < 60 && Math.hypot(k.x - o.x, k.y + 6 - o.y) < k.r + o.r)) { light(o); continue; }
      if (on && Math.abs(Math.hypot(o.x - P.x, o.y - P.y) - orbR()) < orbZ() + o.r) for (let i = 0; i < on; i++) { const a = P.oa + i * TAU / on, r = orbR(); if (!cb().out[i] && Math.hypot(P.x + Math.cos(a) * r - o.x, P.y + Math.sin(a) * r - o.y) < orbZ() + o.r) { light(o); break; } }
      if (hot && (W.fire.some((q) => Math.hypot(q.x - o.x, q.y - o.y) < 14 + o.r) || W.oil.some((q) => gapTo(q, o) < q.r))) light(o);
    }
  }
  function bang(o) {
    const H = HIT.keg, q = KEG[o.s], R = H.r, g = { t: W.t, n: 0 }, s0 = sum; o.used = true; o.fuse = 0; sum = 0; let n = 0; G.snd('keg', { s: o.s }); G.buzz(35); jolt(7); smash(o.x, o.y, R, 1); splat(o.x, o.y, 12, o.s === 3 ? 'rgba(150,220,240,.22)' : 'rgba(14,8,6,.55)');
    if (W.bolts.length > 104) W.bolts.splice(0, 8); show({ k: 'keg', x: o.x, y: o.y, r: R, s: o.s, T: o.s === 3 ? 0.55 : 0.5, col: q.c }); show({ k: 'ring', x: o.x, y: o.y, r: R + 14, T: 0.34, col: q.c }); burst(o.x, o.y - 10, o.s === 3 ? '#d8f6ff' : o.s === 2 ? '#8a6238' : '#6b3c1c', 16, 420); burst(o.x, o.y - 10, q.c, 14, 340);
    near2(o.x, o.y, R).forEach((e) => {
      const i = e.k === 'mob' ? 0 : e.k === 'elite' && !e.lord ? 1 : 2, a = at(o, e.x, e.y), m = 12 / e.r; from = { d: 1, a, g }; const ok = strike(e, st.atk * H.dmg[i] * q.dmg, 'keg', 0); from = null; if (ok) n++; if (!ok || e.gone) return;
      if (i < 2) { e.kx += Math.cos(a) * q.kb * m; e.ky += Math.sin(a) * q.kb * m; e.hv = W.t + 0.45; e.hg = g; if (!q.ice) stun(e, i ? 0.3 : 0.6); } if (q.ice) { ice(e, i ? q.ice / 2 : q.ice); e.brk = W.t + q.ice; }
    });
    weigh(n, o.x, o.y - 62, sum, true); sum = s0; if (q.burn) W.oil.push({ x: o.x, y: o.y, r: R * 0.86, t: 0, T: q.burn, c: 0.4 });
    const hit = q.pike ? near2(o.x, o.y, R).filter((e) => e.lord || e.k !== 'mob') : null; // 한 마리에 창 하나. 큰 것은 터질 때 이미 맞았다
    for (let i = 0, a = rnd(0, TAU); i < (q.pike || 0); i++) fling('pike', a + i * TAU / q.pike, { hit, x: o.x, y: o.y - 6, v: 600, T: 0.5, r: 13, dmg: 1.6, kind: 'keg', kb: 240 }); tap(o.x, o.y, R, H.next + rnd(0, 0.08));
  }
  // 들이받던 악마가 부딪혔다. 파수꾼은 그 자리에서 잠깐 뻗는다
  function ram(e) {
    const o = W.kegs.find((q) => !q.used && gapTo(q, e) < q.r + e.r + 2); if (!o || !kegIn(o)) return false; light(o); if (!e.lord) return false; if (e.nr && !e.dh) graze(e); e.act = ''; e.wind = 0; e.again = 0; e.cd = e.every; e.pt = 0.5; daze(e, 1); return true;
  }
  // 무리 곁에 세운다. 둘은 벽 가까이에 있어서 파수꾼과 싸울 때도 쓸 수 있다
  function layKegs(cells) {
    const put = (x, y, r0) => { // 비어 있는 가장 가까운 자리
      for (let i = 0; i < 26; i++) { const a = rnd(0, TAU), d = i * 5 + rnd(0, r0 || 20), q = { k: 'keg', s: W.zi, x: clamp(x + Math.cos(a) * d, 52, W.w - 52), y: clamp(y + Math.sin(a) * d, 96, W.h - 120), r: 13, fuse: 0, f0: 1, v: rnd(0, 9) };
        if (gapTo(q, P) < 120 || W.pil.some((p) => gapTo(p, q) < p.r + 24) || W.traps.some((p) => trapGap(p, q) < 16) || W.stairs.some((p) => gapTo(p, q) < 84) || gapTo(W.portal, q) < 80 || W.objs.some((p) => p.k !== 'urn' && gapTo(p, q) < (p.k === 'keg' ? 70 : 76)) || W.en.some((e) => (e.k === 'seal' || !e.pack) && gapTo(e, q) < 52) || (W.hold && gapTo(W.hold, q) < W.hold.r + 18) || (W.gate && gapTo(W.gate, q) < 90)) continue;
        W.objs = W.objs.filter((p) => p.k !== 'urn' || gapTo(p, q) > 26); W.objs.push(q); W.kegs.push(q); return q; } return null;
    };
    if (G.force() === 'keg') { // 시험용: 시작하는 자리 앞의 무리 하나와 둘레의 넷
      const x = P.x, y = P.y - 215, z = ZONES[W.zi].m, m = z.find((v) => v[1] === '') || z[0]; W.traps = W.traps.filter((p) => trapGap(p, { x, y }) > 150); W.pil = W.pil.filter((p) => gapTo(p, { x, y }) > 190 && (p.s !== 'head' || W.traps.some((q) => q.head === p))); [[-78, -46], [82, -30], [-58, 62], [66, 70]].forEach(([a, b]) => { const q = { k: 'keg', s: W.zi, x: x + a, y: y + b, r: 13, fuse: 0, f0: 1, v: rnd(0, 9) }; W.objs.push(q); W.kegs.push(q); });
      for (let i = 0; i < 16; i++) W.en.push(foe('mob', m[0], m[1] ? [m[1]] : [], W.f, x + rnd(-62, 62), y + rnd(-50, 50), 98)); return;
    }
    const l = cells.slice(0, 8).filter((q, i) => W.en.some((e) => e.pack === i + 1)).sort(() => Math.random() - 0.5), n = ri(...HIT.keg.num); let k = 0; if (!l.length) l.push({ x: W.w / 2, y: W.h / 2 });
    [0, 1].forEach((s) => { const c0 = l.reduce((m, q) => ((s ? q.x > m.x : q.x < m.x) ? q : m)), o = put(s ? W.w - 92 : 92, c0.y + rnd(-40, 40), 30); if (o) { o.edge = true; k++; } });
    if (W.hold) { const a = rnd(0, TAU), q = put(W.hold.x + Math.cos(a) * 168, W.hold.y + Math.sin(a) * 168); if (q) k++; } for (let i = 0; i < 12 && k < n; i++) { const q = l[i % l.length]; if (put(q.x, q.y, 48)) k++; }
  }
  // 불의 둘레 안에 하나도 없으면 벽 가까이 있던 것 하나가 안으로 굴러 들어온다
  function kegPen() {
    const q = W.pen, l = W.kegs.filter((o) => !o.used); l.forEach((o) => { const p = W.pil.find((v) => gapTo(v, o) < v.r + 14); if (p) { const a = at(p, o.x, o.y); o.x = p.x + Math.cos(a) * (p.r + 24); o.y = p.y + Math.sin(a) * (p.r + 24); } }); /* 방금 솟은 기둥에 묻히지 않는다 */ if (!l.length || l.some((o) => gapTo(o, q) < q.r - 20)) return; const o = l.find((v) => v.edge) || l[0]; let best = null, top = 0;
    for (let i = 0; i < 16; i++) { const a = i * TAU / 16, p = { x: q.x + Math.cos(a) * q.r * 0.7, y: q.y + Math.sin(a) * q.r * 0.7 }, d = Math.min(gapTo(p, P), ...W.pil.map((v) => gapTo(v, p) - v.r + 30), ...W.en.filter(within).map((v) => gapTo(v, p) - 20)); if (d > top) { top = d; best = p; } } if (!best || top < 50) return;
    o.x = best.x; o.y = best.y; o.edge = false; burst(o.x, o.y, '#a89a84', 14, 180);
  }

  /* 손에 남는 타격 */
  // n마리를 한 번에 쳤다: 많을수록 무겁게 멈칫하고, 들어간 피해는 한 번만 크게 적는다
  function weigh(n, x, y, v, blown) {
    const T = HIT.stop.find((q) => n >= q[0]); if (!T) return; if (W.stopT === W.t || W.t - W.stopT > 0.35) { W.stopT = W.t; stop = Math.max(stop, calm ? T[1] / 2 : T[1]); } if (blown && n > 5) G.snd('thud', { gain: 0.5 });
    if (n < HIT.many || v < 1) return; const say1 = LOUD.on ? V.won : num; if (LOUD.on) V.sum(); const o = W.big; if (o && o.t < 0.3 && W.t - o.w0 < 0.3) { o.v += v; o.s = say1(o.v); o.t = Math.min(o.t, 0.08); return; } if (o) o.t = Math.max(o.t, 0.55); // 잇달아 들어간 것은 합친다
    txt(clamp(x, 60, W.w - 60), y, say1(v), '#ffdf8a', Math.min(36, 25 + n * 0.8)); const q = W.big = W.nums[W.nums.length - 1]; q.v = v; q.w0 = W.t; q.T = 0.9;
  }
  const beside = (R) => [P.x + Math.cos(P.a) * Math.min(R, 100) * 0.9, P.y + Math.sin(P.a) * Math.min(R, 100) * 0.7 - (Math.sin(P.a) < -0.4 ? 56 : Math.sin(P.a) > 0.6 ? -34 : 92)]; // 작은 숫자들을 가리지 않는 자리
  function scar(w, R) { if (W.scar.length >= 12) W.scar.shift(); W.scar.push({ w, x: P.x, y: P.y + 4, a: P.a, r: w === 'mace' ? 46 : Math.min(R * 0.94, 120), h: w === 'axe' || (w === 'scythe' && st.u.reaper) ? Math.PI : w === 'scythe' ? 2.6 : P.aR ? 2.6 : 1.8, t: W.t, v: P.side }); } // 세 번째 공격이 바닥에 남긴 자국
  // 몰살: 잠깐 사이에 떼로 쓰러졌다. 그 동전이 한꺼번에 빨려 온다
  function mass(e) {
    const M = HIT.mass, q = W.ms; while (q.l.length && W.t - q.l[0][2] > M.t) q.l.shift(); q.l.push([e.x, e.y, W.t]); q.t = W.t;
    if (q.n) { q.n++; coins(e.x, e.y, 2); } else if (q.l.length >= M.n) { q.n = q.l.length; q.l.forEach((o) => coins(o[0], o[1], 2)); charge(M.ult); G.snd('mass', { n: q.n }); G.buzz([25, 20, 45]); } else return; shout('몰살', q.n, 10 + q.n, '#ff6a3a', e.y);
    if (q.n >= M.more && !q.big) { q.big = true; slow = Math.max(slow, calm ? M.slow / 2 : M.slow); W.bolts.push({ k: 'halo', x: P.x, y: P.y, r: 470, t: 0, T: calm ? 0.35 : 0.6, col: '#ffe2a0' }); G.snd('mass', { n: 16, at: 0.1 }); }
  }
  // 큰 글자는 한 번에 하나. 더 큰 것이 이긴다. w: 크기를 견주는 수, y: 일이 벌어진 자리. 그 반대쪽에 떠서 싸움을 가리지 않는다
  function shout(s, n, w, col, y) { if (LOUD.on && V.shout(s)) return; const q = W.shout; if (q && q.w > w && q.t < q.T * 0.75) return; W.shout = { s, n: n ? String(n) : '', w, col, t: 0, T: 1.15, lo: q ? q.lo : y == null ? Math.sin(P.a) < 0 : y < P.y }; }
  function hitStep(dt) { flyStep(dt); kegStep(dt); const q = W.ms; if (q.n && W.t - q.t > HIT.mass.t) { q.n = 0; q.big = false; q.l = []; } }

  /* 그림 */
  const jag = (l, x, y, col) => { c.fillStyle = col; c.beginPath(); l.forEach((p) => { for (let i = 0; i < p.length; i += 2) c[i ? 'lineTo' : 'moveTo'](x + p[i], y + p[i + 1]); c.closePath(); }); c.fill(); };
  function drawDent(d, x, y) { const a = clamp((8 - (W.t - d.t)) * 0.8, 0, 1); if (a <= 0) return; c.globalAlpha = a; jag(d.l, x + 1, y + 1.4, 'rgba(255,226,190,.32)'); jag(d.l, x, y, '#0b0606'); c.globalAlpha = 1; }
  function drawScars() { // 바닥의 벤 자국, 벽의 금, 기름 불
    W.scar.forEach((q) => {
      const u = W.t - q.t, a = clamp((3.4 - u) * 0.7, 0, 1); if (a <= 0 || Math.abs(q.x - P.x) > 340 || Math.abs(q.y - P.y) > 560) return; const hot = clamp(1 - u * 2.2, 0, 1); c.save(); c.translate(q.x, q.y); c.rotate(q.a);
      const cut = (k, col, al) => { c.globalAlpha = al * a; c.fillStyle = col; c.beginPath(); if (q.w === 'sword' || q.w === 'axe' || q.w === 'scythe') { c.arc(0, 0, q.r, -q.h, q.h); for (let i = 18; i >= 0; i--) { const b = -q.h + q.h * 2 * i / 18, l = q.r - (q.r * 0.1 + 2) * k * Math.sin(Math.PI * i / 18); c.lineTo(Math.cos(b) * l, Math.sin(b) * l); } } else if (q.w === 'mace') { for (let i = 0; i < 7; i++) tri(38, 0, i * TAU / 7 + q.v, 5, q.r * (i % 2 ? 1 : 0.7), 3.4 * k); } else (q.w === 'dagger' ? [-0.34, 0, 0.34] : [0]).forEach((b) => { tri(0, 0, b, q.r * 0.6, q.r, 4.2 * k); tri(0, 0, b, q.r * 0.6, q.r * 0.2, 4.2 * k); }); c.fill(); };
      cut(1.5, 'rgba(255,236,210,.2)', 1); cut(1, 'rgba(7,4,4,.85)', 1); if (hot > 0) cut(0.8, '#ffd08a', hot); c.restore();
    }); c.globalAlpha = 1; W.dent.forEach((d) => { if (Math.abs(d.x - P.x) < 300 && Math.abs(d.y - P.y) < 520) drawDent(d, d.x, d.y); });
    W.oil.forEach((q) => {
      const a = clamp((q.T - q.t) * 2, 0, 1) * clamp(q.t * 8, 0, 1); c.globalAlpha = a; el(q.x, q.y, q.r, q.r * 0.96, 'rgba(54,22,6,.62)'); el(q.x, q.y, q.r * 0.9, q.r * 0.86, 'rgba(226,98,18,.3)'); el(q.x, q.y, q.r * 0.6, q.r * 0.56, 'rgba(255,170,50,.24)'); c.strokeStyle = 'rgba(255,200,90,.8)'; c.lineWidth = 2; c.beginPath(); c.ellipse(q.x, q.y, q.r, q.r * 0.96, 0, 0, TAU); c.stroke();
      [['rgba(255,104,20,.72)', 1], ['#ffb03a', 0.66], ['#fff2b0', 0.32]].forEach(([col, k]) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 24; i++) { const b = i * 2.4, l = q.r * 0.95 * Math.sqrt((i + 0.5) / 24), h = (22 + (i * 7 % 5) * 5 + Math.sin(W.t * 11 + i * 2.1) * 6) * k, w = (7.5 + (i % 3) * 1.6) * (0.3 + k * 0.7), x = q.x + Math.cos(b) * l, y = q.y + Math.sin(b) * l * 0.95, s = Math.sin(W.t * 7 + i) * 4 * k; c.moveTo(x - w, y); c.quadraticCurveTo(x - w, y - h * 0.5, x + s, y - h); c.quadraticCurveTo(x + w, y - h * 0.5, x + w, y); c.quadraticCurveTo(x, y + w * 0.9, x - w, y); } c.fill(); }); // 혀를 날름거리는 불꽃
    }); c.globalAlpha = 1;
  }
  function lean(o) { // 맞은 쪽으로 눌리고 기운다
    const u = clamp(o.sqT / HIT.lean, 0, 1) * (o.lord || o.k === 'boss' ? 0.35 : 1), x = Math.cos(o.sqA), y = Math.sin(o.sqA); c.save(); c.translate(o.x + x * 4 * u, o.y + 8 + y * 3 * u); c.transform(1 - 0.24 * Math.abs(x) * u + 0.16 * Math.abs(y) * u, 0, -x * 0.42 * u, 1 + 0.1 * Math.abs(x) * u - 0.24 * Math.abs(y) * u, 0, 0); c.translate(-o.x, -o.y - 8); beast(o); c.restore();
  }
  function streak(o) { // 날아가는 몸 뒤의 꼬리
    const v = Math.hypot(o.vx, o.vy); if (v < 120) return; const u = o.t / o.T, x = o.x, y = o.y - Math.sin(u * Math.PI) * o.up - 12, a = Math.atan2(o.vy, o.vx), l = Math.min(v * 0.13, o.t * v + 8), s = o.fl.r / 15; c.save(); c.translate(x, y); c.rotate(a); [[13, 0.34, '#ff8a4a'], [6, 0.7, '#ffe6c0']].forEach(([w, al, col]) => { c.globalAlpha = al * clamp((1 - u) * 2.2, 0, 1); c.fillStyle = col; c.beginPath(); c.moveTo(4, -w * s); c.lineTo(-l * s, 0); c.lineTo(4, w * s); c.fill(); }); c.restore();
  }
  function drawStuck(o) {
    const u = clamp((o.t - 0.34) / 0.5, 0, 1), k = Math.max(0, 1 - o.t * 9), x = Math.abs(Math.cos(o.st)); c.save(); c.globalAlpha = clamp((1 - o.t / o.T) * 3.2, 0, 1); c.translate(o.x + Math.cos(o.st) * 5, o.y + 8 - 15 * (1 - u * u)); c.rotate(Math.cos(o.st) * 0.2 * u); c.scale(1 - x * (0.3 + 0.2 * k) + (1 - x) * 0.14, 1 - (1 - x) * (0.18 + 0.2 * k) + x * 0.06); c.translate(-o.e.x, -o.e.y - 8); o.e.flash = o.t < 0.06 ? 1 : 0; o.e.act = ''; beast(o.e); c.restore();
  }
  function drawKeg(o) {
    const q = KEG[o.s], hot = o.fuse > 0, u = hot ? 1 - o.fuse / o.f0 : 0, x = o.x + (hot && !calm ? Math.sin(W.t * 90) * (1 + u * 2) : 0), y = o.y, z = hot ? 1 + u * 0.14 : 1, R = HIT.keg.r;
    const line = (col, w, ...p) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); }, shape = (col, ...p) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.fill(); };
    if (o.used) { c.save(); c.translate(o.x, y); if (o.s === 3) { [[-9, 2], [6, 4], [0, -3]].forEach(([a, b], i) => shape(i % 2 ? '#8fd4f2' : '#d8f6ff', a - 4, b + 3, a, b - 6, a + 4, b + 3)); } else { box(-13, 1, 12, 4, 1, o.s === 1 ? '#3a3234' : '#3b2415'); box(3, 4, 11, 3.5, 1, '#2e1c10'); line('#57504c', 2.4, -3, 5, 4, -3, 9, -1); } c.restore(); return; }
    if (hot) { c.globalAlpha = 0.1 + u * 0.14; el(o.x, y, R * (0.3 + 0.7 * u), R * (0.3 + 0.7 * u), q.c); c.globalAlpha = 0.5 + u * 0.4; c.strokeStyle = q.c; c.lineWidth = 2.5; c.setLineDash([12, 9]); c.beginPath(); c.arc(o.x, y, R, W.t * 2, W.t * 2 + TAU); c.stroke(); c.setLineDash([]); c.globalAlpha = 1; } // 어디까지 터지는지
    else { const p = (W.t * 0.7 + o.v) % 1; c.globalAlpha = (1 - p) * 0.55; c.strokeStyle = q.c; c.lineWidth = 2; c.beginPath(); c.ellipse(x, y + 6, 16 + p * 13, 8 + p * 7, 0, 0, TAU); c.stroke(); c.globalAlpha = 1; }
    el(x, y + 7, 19, 7.5, 'rgba(0,0,0,.5)'); c.save(); c.translate(x, y); c.scale(z, z);
    if (o.s === 0) { // 붉은 띠를 두른 나무통과 심지
      box(-14, -27, 28, 35, 8, '#2c170b'); box(-12, -26, 24, 33, 7, '#96592b'); c.fillStyle = 'rgba(0,0,0,.28)'; [-5, 1.5, 7].forEach((a) => c.fillRect(a, -25, 1.6, 31)); box(-14, -15, 28, 13, 1, '#c22a1a'); [[-21, 4], [1, 4]].forEach(([b, h]) => box(-14.5, b, 29, h, 1.5, '#3a3638')); el(0, -26.5, 11.5, 4.6, '#6d3f1d'); el(0, -26.5, 8.5, 3, '#40230f');
      c.fillStyle = '#ffe2a0'; c.beginPath(); c.moveTo(-4, -4.5); c.quadraticCurveTo(-6.5, -9, 0, -14); c.quadraticCurveTo(0.5, -10.5, 3.5, -10); c.quadraticCurveTo(6, -6, 3, -4.5); c.fill(); c.strokeStyle = '#d8c8a0'; c.lineWidth = 2.2; c.beginPath(); c.moveTo(0, -27); c.quadraticCurveTo(1, -36, 8, -37 + u * 8); c.stroke(); if (hot) { el(8 - u * 7, -37 + u * 9, 6 + Math.sin(W.t * 50) * 1.6, 6, '#ffe28a'); el(8 - u * 7, -37 + u * 9, 3, 3, '#fff'); }
    } else if (o.s === 1) { // 세 발 위의 둥근 유리 등잔
      const f = Math.sin(W.t * 11 + o.v) * 1.4; el(0, -25, 27, 27, 'rgba(255,190,80,.16)'); line('#2b2426', 4.4, -13, 8, -6, -12); line('#2b2426', 4.4, 13, 8, 6, -12); line('#2b2426', 4.4, 0, 10, 0, -10); line('#6b5a50', 1.6, -12, 7, -6, -11); line('#6b5a50', 1.6, 12, 7, 6, -11); box(-10, -15, 20, 5, 2, '#a87a34');
      el(0, -26, 15, 14.5, '#4a2c0c'); el(0, -26, 13, 12.5, '#e08a1e'); el(0, -29, 11.5, 8, '#ffbe4a'); el(0, -27 - f * 0.5, 4.6, 8 + f, '#fff0b0'); el(-6, -31, 2.4, 4, 'rgba(255,255,255,.85)'); box(-7, -43, 14, 5, 2, '#a87a34'); c.strokeStyle = '#a87a34'; c.lineWidth = 2.4; c.beginPath(); c.arc(0, -46, 4.6, Math.PI, 0); c.stroke();
    } else if (o.s === 2) { // 창을 부챗살로 꽂은 거치대
      [[-0.5, 0], [0.5, 1], [-0.26, 2], [0.26, 3], [0, 4]].forEach(([a]) => { c.save(); c.translate(0, 2); c.rotate(a); box(-1.7, -48, 3.4, 52, 1, '#7a5230'); shape('#3a4048', -5.6, -46, 0, -63, 5.6, -46, 0, -41); shape('#e8eff6', -4, -46, 0, -60, 0, -42.5); shape('#a9b6c4', 4, -46, 0, -60, 0, -42.5); c.restore(); }); line('#3a2414', 6.5, -17, 8, 9, -19); line('#3a2414', 6.5, 17, 8, -9, -19); line('#8a5a32', 3, -17, 7, 9, -20); line('#8a5a32', 3, 17, 7, -9, -20); box(-16, -12, 32, 5, 2, '#b3261a');
    } else { // 희고 푸른 얼음 송이
      el(0, 6, 25, 10.5, 'rgba(190,240,255,.3)'); const k = 0.5 + Math.sin(W.t * 2.4 + o.v) * 0.5; el(0, -17, 27, 28, `rgba(150,230,255,${0.12 + k * 0.1})`); [[-12, 6, 19, -9], [12, 6, 17, 9], [-5.5, 7, 31, -4], [6, 7, 28, 5], [0, 8, 41, 0]].forEach(([a, w, h, l]) => { shape('#3f9cc8', a - w, 7, a + l - 1, -h, a + w, 7); shape('#9fe6fb', a - w, 7, a + l - 1, -h, a + w * 0.1, 8); shape('#f2fdff', a - w * 0.55, 4, a + l - 1, -h + 3, a - w * 0.15, 5); });
    }
    if (hot) { c.globalAlpha = u * 0.55; el(0, -16, 17 + u * 5, 21 + u * 4, '#fff'); c.globalAlpha = 1; } c.restore();
  }
  function drawShout(cy) { // 내 머리 위나 발밑. 위에 다른 글자가 있으면 발밑으로 간다
    const q = W.shout; if (!q || W.cine || W.cut) return; const y1 = Math.max(topY + 96, vh * 0.28, jobY + 48), top = LOUD.on ? Math.max(topY + 36 + V.low(), W.ban && !W.ban.raw ? V.y() + (W.ban.it ? 98 : 36) : 0, W.say && !W.say.hold ? V.sayAt() + 14 : 0) : W.say ? (W.ban ? y1 + 72 : Math.max(jobY + 30, topY + 112) + 14) : W.ban ? y1 + (W.ban.sub ? 36 : 14) : topY + 36, hy = P.y - cy, z = Math.min(44, 27 + q.w * 0.75), p = calm ? 0 : Math.max(0, 1 - q.t * 8); const up = hy - (SR.wait() ? 148 : 112), down = Math.max(hy + 104, top + z * 1.15), y = (q.lo && botY - 30 > hy + 58) || up - z * 1.15 < top ? Math.min(down, botY - 30) : up;
    c.save(); c.globalAlpha = clamp((q.T - q.t) * 4, 0, 1); c.textAlign = 'left'; c.lineJoin = 'round'; const F = (s) => `900 ${s}px system-ui,"Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",sans-serif`; c.font = F(z); const a = c.measureText(q.s).width; c.font = F(z * 1.35); const b = q.n ? c.measureText(q.n).width + z * 0.28 : 0; const x = -(a + b) / 2, over = y - z * 1.1, from0 = over < jobY + 6 ? jobR + 8 : 6, to0 = y > ultY - 8 ? ultX - 10 : combo.n >= 5 && over < 240 && y > 172 ? VW - 84 : VW - 8, k0 = Math.min(1, (to0 - from0) / (a + b + 14)), half = (a + b + 14) * k0 / 2; // 의뢰와 연속 처치와 필살기 단추를 비켜 선다. 모자라면 줄인다
    c.translate(clamp(VW / 2, from0 + half, to0 - half), y); c.transform(1, 0, -0.13, 1, 0, 0); c.scale(k0 * (1 + p * 0.45), k0 * (1 + p * 0.45));
    [[q.s, z, q.col, 0], [q.n, z * 1.35, '#fff3cf', a + z * 0.28]].forEach(([s, k, col, dx]) => { if (!s) return; c.font = F(k); c.lineWidth = 8; c.strokeStyle = 'rgba(20,4,2,.92)'; c.strokeText(s, x + dx, 0); c.fillStyle = col; c.fillText(s, x + dx, 0); }); c.restore();
  }

  /* ---------- 조합과 최종 진화 ---------- */
  // 조합이 벌이는 일은 여기 모은다. 층마다 W와 함께 새로 생긴다. due: 조금 뒤에 할 일, mol: 들끓거나 얼어붙은 바닥, gs: 떠도는 낫, out: 둘레를 떠난 칼날(차례마다 하나), xb: 불어난 칼날의 남은 시간
  const cb = () => W.cb || (W.cb = { due: [], mol: [], gs: [], out: {}, xb: [], inf: [], con: false, cT: 0, sT: 0, tT: 0, zT: 0, spk: 0, pool: 0, sip: 0, sipT: 0 });
  const show = (o) => { if (W.bolts.length < 110) { if (calm && o.T > 0.3) o.T *= 0.6; W.bolts.push(Object.assign({ t: 0, T: 0.4, a: rnd(0, TAU), col: '#fff' }, o)); } };
  const thunder = (x, y, e, col) => show({ k: 'bolt', x, y, x2: e.x, y2: e.y - 8, T: 0.2, col: col || '#ffd84a' });
  const quake = (v) => { if (!calm) shake = Math.max(shake, v); };
  const soon = (t, f) => cb().due.push({ t, f }); // 날아가는 것을 훑는 동안에는 새것을 더할 수 없어서 한 박자 미룬다
  const flame = (x, y, t) => { if (W.fire.length >= 70) W.fire.shift(); W.fire.push({ x, y, t: t || 0 }); };
  const pour = (o) => { const l = cb().mol; if (l.length > 5) l.shift(); l.push(Object.assign({ t: 0, T: 3, c: 0.3 }, o)); };
  const shards = (x, y, n, dmg, cold) => soon(0, () => { const a = rnd(0, TAU); for (let i = 0; i < n && W.kn.length < 60; i++) fling('shard', a + i * TAU / n, { x, y, v: 470, T: 0.4, r: 9, dmg, cold }); });
  const marks = (x, y, r) => foes().filter((e) => Math.hypot(e.x - x, e.y - y) < r && (e.aw || Math.hypot(e.x - P.x, e.y - P.y) < 200)).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y)); // 날아가서 치는 것들의 먹이. 멀리서 잠든 무리는 깨우지 않는다
  const thornR = () => (st.d.bigthorn ? 150 : 78);
  // 칼날: 몇 개가, 얼마나 멀리, 얼마나 크게 도는가
  const orbN = () => (!st.a.orbit ? 0 : st.d.bloodlord ? 6 : (st.d.swordstorm ? Math.max(5, st.a.orbit) : st.a.orbit) + cb().xb.length);
  const orbR = () => (st.d.bloodlord ? 104 : st.d.bigblade ? 92 : 54) * wide(), orbZ = () => (st.d.bloodlord ? 30 : st.d.bigblade ? 21 : 10);
  function bladeHit(e) {
    const d = st.d, k = cb(); if (e.hp <= 0) return;
    if (d.iceblade && e.ice > 0) { show({ k: 'shatter', x: e.x, y: e.y - 8, r: 50, T: 0.34, col: '#bff0ff' }); burst(e.x, e.y - 8, '#d8f6ff', 10, 260); shards(e.x, e.y - 8, 6, 0.4, 0); G.snd('urn'); strike(e, st.atk * 1.2, 'skill', 30); e.ice = 0; if (!(e.daze > 0)) e.stun = 0; }
    if (strike(e, st.atk * (d.bloodlord ? 0.55 : d.bigblade ? 0.5 : 0.4), 'skill', 20)) proc(e);
    if (d.bloodlord && !P.dead) { bleed(e, 1); const v = Math.min(0.004, k.pool); k.pool -= v; if (v > 0 && G.run().hp < st.hp) k.sip += st.hp * v; if (v > 0) heal(st.hp * v); } // 1초에 체력의 3%까지만 되찾는다
    more(e);
  }
  function more(e) { // 칼날로 잡으면 칼날이 는다
    const d = st.d, k = cb(); if (d.bloodblade && !d.bloodlord && e.hp <= 0) { if (k.xb.length < 4) k.xb.push(6); else { k.xb.sort((a, b) => a - b); k.xb[0] = 6; } show({ k: 'ring', x: P.x, y: P.y - 6, r: orbR() + 14, T: 0.28, col: '#ff3b30' }); }
  }
  // 연이은 공격
  const ranged = () => wt() === 'bow' || wt() === 'staff';
  function again(t) {
    const d = st.d; P.ring = !!d.spin; attack(t); P.ring = false; if (P.dead) return;
    if (d.spin) { const far = ranged() || (!!fm() && ROUND.includes(formK)), r = (far ? 84 * wide() : reach() * 1.15) * (P.fin ? FIN.r : 1); show({ k: 'whirl', r, T: 0.36, a: P.swA, col: '#ffdf9a' }); if (far) near2(P.x, P.y, r).forEach((e) => { if (strike(e, st.atk * st.wt.mul * 0.8, 'atk', 90)) proc(e); }); }
    if (d.shred) { // 쌓인 출혈의 절반을 한꺼번에 흘리게 한다. 노린 적이 이미 쓰러졌으면 가장 많이 흘리는 적에게
      const l = near2(P.x, P.y, reach() * 1.15).filter((e) => e.bl > 1).sort((a, b) => b.bl - a.bl), e = t.hp > 0 && t.bl > 1 ? t : l[0]; if (!e) return;
      const n = Math.ceil(e.bl / 2); let v = n * bleedHit(e) * Math.max(1, e.blT) * 1.5; if (ELITE.on && e.ep) v = EP.hit(e, v, 'skill'); e.bl -= n; e.hp = Math.max(e.hp - v, least(e)); txt(e.x, e.y - e.r - 30, num(v), '#ff4a3a', 26); show({ k: 'shatter', x: e.x, y: e.y - 8, r: 72, T: 0.4, col: '#ff3020' }); show({ k: 'ring', x: e.x, y: e.y - 8, r: 50, T: 0.3, col: '#ff6a50' }); burst(e.x, e.y - 6, '#d8241a', 20, 280); splat(e.x, e.y, 9, 'rgba(110,14,11,.5)'); G.snd('crit'); if (e.hp <= 0) kill(e);
    }
  }
  // 공격을 마친 뒤. fin: 세 번째 공격이었는지
  function combine(t, fin) {
    const d = st.d; if (P.dead) return;
    if (fin && d.bloodmist) { const n = Math.max(2, t.bl || 0); show({ k: 'mist', x: t.x, y: t.y - 6, r: 120, T: 0.6, col: '#d0201a' }); near2(t.x, t.y, 120).forEach((e) => { if (e.bl < n) { wake(e); bleed(e, n - e.bl); } }); }
    if (fin && d.blizzard) { show({ k: 'snow', x: P.x, y: P.y, r: 115, T: 0.6, col: '#c8f0ff' }); near2(P.x, P.y, 115).forEach((e) => ice(e, 1)); G.snd('urn'); }
    if (d.swordstorm) { const k = cb(), on = orbN(), l = marks(P.x, P.y, 300); let j = 0; if (l.length) for (let i = 0; i < on; i++) { if (k.out[i]) continue; const q = P.oa + i * TAU / on, r = orbR(); k.out[i] = { x: P.x + Math.cos(q) * r, y: P.y - 6 + Math.sin(q) * r, a: q, e: l[j++ % l.length], t: 0, hit: [], back: false }; } }
  }
  // 검기가 나는 동안. false면 사라진다
  function fly(k, dt) {
    if (k.home) { const d = Math.hypot(P.x - k.x, P.y - 6 - k.y); k.a = Math.atan2(P.y - 6 - k.y, P.x - k.x); if (d < 20) return false; }
    if (st.d.firewave && (k.fd = (k.fd || 0) - dt) <= 0) { k.fd = 0.065; flame(k.x, k.y + 6, 0.5); }
    return true;
  }
  function turnBack(k) { if (k.k !== 'wave' || !st.d.bloodwave || k.home) return false; k.home = true; k.t = 0; k.T = 1.1; k.v = 430; k.hit = []; return true; }
  function waved(k, e) { // 검기에 맞았다
    if (k.cold && e.hp > 0 && chance(k.cold)) ice(e, 1); if (k.k !== 'wave') return;
    if (st.d.bloodwave) bleed(e, 2);
    if (st.d.boltwave && (k.zn || 0) < 3) { k.zn = (k.zn || 0) + 1; thunder(e.x + rnd(-26, 26), e.y - 120, e, '#fff07a'); show({ k: 'ring', x: e.x, y: e.y - 4, r: 26, T: 0.22, col: '#ffe27a' }); boltHit(e, st.a.bolt / 100 * 0.5); G.snd('bolt'); }
  }
  const waveC = () => (st.d.bloodwave ? '#ff3428' : st.d.firewave ? '#ff8a2a' : st.d.boltwave ? '#ffe04a' : st.d.frostwave ? '#9fecff' : '');
  // 번개가 출혈 중인 적에게 닿으면 피를 타고 번진다. 번진 번개는 다시 번지지 않는다
  function conduct(e, k) {
    const q = cb(); if (q.con || W.t < q.cT) return; const l = foes().filter((o) => o !== e && o.bl > 0 && Math.hypot(o.x - e.x, o.y - e.y) < 200).slice(0, 8); if (!l.length) return;
    q.cT = W.t + 0.2; q.con = true; l.forEach((o) => { show({ k: 'arc', x: e.x, y: e.y - 8, x2: o.x, y2: o.y - 8, T: 0.36, col: '#ff4a3c' }); boltHit(o, k * 0.6); }); q.con = false;
  }
  // 반격할 때
  function thorned() {
    const d = st.d; if (d.bigthorn) { show({ k: 'spikes', x: P.x, y: P.y - 4, r: thornR(), T: 0.4, col: '#ffb45a' }); quake(5); }
    if (d.bladethorn && W.t - (P.bT || -9) > 0.8) { P.bT = W.t; const a = P.oa; for (let i = 0; i < 8; i++) fling('blade', a + i * TAU / 8, { v: 460, T: 0.55, r: 13, dmg: 0.7 }); G.snd('crit'); }
  }
  // 운석이 떨어질 차례에 무엇이 떨어지는가
  function sky(t) {
    const d = st.d, v = st.a.meteor / 100, put = (x, y, t0) => W.met.push({ x, y, t: t0, T: d.bigmeteor ? 0.7 : 0.5, r: 64 * wide() * (d.bigmeteor ? 1.9 : 1), dmg: v, big: !!d.bigmeteor });
    if (d.thunderlord) { if (marks(P.x, P.y, 270).length) { P.mT = 3; pillar(5, P.x, P.y, []); } else if (!d.iceage) P.mT = 0.2; } if (d.iceage) W.met.push({ x: t.x, y: t.y, t: 0, T: 0.85, r: 170, dmg: v, berg: true }); if (d.thunderlord || d.iceage) return;
    put(t.x, t.y, 0); if (d.twinmeteor) { const o = marks(t.x, t.y, 260).find((e) => e !== t && Math.hypot(e.x - t.x, e.y - t.y) > 40), q = rnd(0, TAU); if (o) put(o.x, o.y, -0.25); else put(t.x + Math.cos(q) * 46, t.y + Math.sin(q) * 46, -0.25); }
  }
  function landed(q) {
    const d = st.d;
    if (q.berg) { near2(q.x, q.y, q.r).forEach((e) => { ice(e, 2.2); e.frT = W.t + 2.8; }); pour({ k: 'frost', x: q.x, y: q.y, r: q.r }); show({ k: 'berg', x: q.x, y: q.y, r: q.r, T: 0.85 }); burst(q.x, q.y - 10, '#d8f6ff', 30, 420); quake(12); G.snd('crash'); G.snd('urn'); G.buzz(40); return; }
    if (q.big) { show({ k: 'ring', x: q.x, y: q.y, r: q.r * 1.1, T: 0.5, col: '#ffe0a0' }); show({ k: 'flare', x: q.x, y: q.y, r: q.r * 0.7, T: 0.5 }); burst(q.x, q.y, '#ffb04a', 24, 420); quake(11); G.snd('crash'); G.buzz(30); }
    if (q.sm) return; if (d.lavameteor) pour({ k: 'lava', x: q.x, y: q.y, r: q.r * 0.9 }); if (d.boltmeteor) spray(q.x, q.y);
  }
  // 떨어진 자리에서 사방으로 번개
  function spray(x, y) { const k = cb(); if (W.t < k.zT) return; k.zT = W.t + 0.15; marks(x, y, 170).slice(0, 6).forEach((e) => { show({ k: 'arc', x, y: y - 4, x2: e.x, y2: e.y - 8, T: 0.36, col: '#ffe04a' }); show({ k: 'ring', x: e.x, y: e.y - 4, r: 30, T: 0.3, col: '#ffe27a' }); boltHit(e, st.a.bolt / 100 * 0.7); }); G.snd('bolt'); }
  // 벼락 기둥: 적에게서 적에게로 옮겨 가며 떨어진다. 같은 적에게 또 떨어지면 절반만 아프다
  function pillar(n, x, y, hit) {
    if (P.dead) return; const l = marks(x, y, 270); if (!l.length) return; const e = l.find((o) => !hit.includes(o) && Math.hypot(o.x - x, o.y - y) > 55) || l.find((o) => !hit.includes(o)) || l[0], old = hit.includes(e), px = e.x + (old ? rnd(-28, 28) : 0), py = e.y + (old ? rnd(-22, 22) : 0); hit.push(e);
    show({ k: 'pillar', x: px, y: py, r: 60, T: 0.46, col: '#ffe04a' }); quake(6); smash(px, py, 60); near2(px, py, 60).forEach((o) => boltHit(o, old ? 0.8 : 1.6)); burst(px, py, '#ffe88a', 8, 300); G.snd('bolt'); G.snd('blow');
    if (n > 1) soon(0.12, () => pillar(n - 1, px, py, hit)); else if (st.d.boltmeteor) spray(px, py);
  }
  // 적이 쓰러진 자리에서
  function perish(e) {
    const d = st.d, k = cb(), x = e.x, y = e.y;
    if (d.icecorpse && e.ice > 0) { show({ k: 'shatter', x, y: y - 8, r: 44, T: 0.32, col: '#bff0ff' }); shards(x, y - 8, 8, 0.5, 15); }
    if (d.inferno && (W.fire.some((q) => Math.hypot(q.x - x, q.y - y) < 18 + e.r) || k.mol.some((q) => q.k === 'lava' && Math.hypot(q.x - x, q.y - y) < q.r))) { k.inf = k.inf.filter((q) => W.t - q < 0.5); if (k.inf.length < 6) { k.inf.push(W.t); soon(0.1, () => erupt(x, y)); } }
    if (d.soulmarch && k.gs.length < 14) k.gs.push({ x, y: y - 10, a: rnd(0, TAU), t: 0, e: null });
  }
  function erupt(x, y) { show({ k: 'flare', x, y, r: 74, T: 0.6 }); quake(5); blast(x, y, 74, st.atk * (0.4 + st.a.corpse / 200), 'corpse', '#ff7a2a'); for (let i = 0; i < 5; i++) flame(x + Math.cos(i * TAU / 5) * 38, y + Math.sin(i * TAU / 5) * 34, 0.3); G.snd('blow'); G.snd('flame'); }
  // 얼어붙은 적은 깨진다. 센 적은 얼 때마다 한 번만 금이 간다
  function nought(e) {
    const m = e.k === 'mob'; if (!m && e.zd) return; e.zd = true; const v = m ? Math.max(0, e.hp) : e.max * (e.lord || e.k === 'boss' || e.k === 'mine' ? 0.02 : 0.12); e.hp = Math.max(e.hp - v, least(e)); if (!m) txt(e.x, e.y - e.r - 34, num(v), '#9fecff', 26);
    const many = W.bolts.filter((b) => b.k === 'shatter').length > 9; show({ k: 'shatter', x: e.x, y: e.y - 8, r: m ? (many ? 44 : 74) : 110, T: 0.42, col: '#c8f4ff' }); if (!many) show({ k: 'ring', x: e.x, y: e.y - 8, r: m ? 54 : 84, T: 0.3, col: '#e8fbff' }); burst(e.x, e.y - 8, '#d8f6ff', m ? 8 : 20, 320); if (!m) quake(6); G.snd('urn');
  }
  function comboStep(dt) {
    const k = cb(), d = st.d, near = (e, x, y) => Math.hypot(e.x - x, e.y - y);
    const due = k.due; k.due = []; due.forEach((q) => { if ((q.t -= dt) > 0) k.due.push(q); else q.f(); });
    k.xb = k.xb.map((q) => q - dt).filter((q) => q > 0); k.spk = Math.max(0, k.spk - dt * 5); while (W.fire.length > 70) W.fire.shift();
    k.pool = Math.min(0.03, k.pool + 0.03 * dt); if ((k.sipT -= dt) <= 0) { k.sipT = 1; if (k.sip >= 1) txt(P.x, P.y - 42, '+' + num(k.sip), '#8fe08a', 14); k.sip = 0; }
    k.mol = k.mol.filter((q) => {
      q.t += dt; if ((q.c -= dt) <= 0) { q.c = q.k === 'lava' ? 0.5 : 0.15; near2(q.x, q.y, q.r * 0.92).forEach((e) => { if (q.k === 'lava') strike(e, st.atk * st.a.meteor / 100 * 0.14, 'skill'); else if (W.t > (e.frT || 0)) { e.frT = W.t + 1.7; ice(e, 0.6); } }); }
      return q.t < q.T;
    });
    // 떠도는 낫: 잠깐 떠올랐다가 가까운 적에게 꽂힌다. 먹이가 없으면 내 둘레를 맴돈다
    const gs = k.gs, can = gs.length ? foes() : []; k.gs = []; const left = gs.filter((g) => {
      g.t += dt; if (!g.e || g.e.hp <= 0 || !can.includes(g.e)) { const l = marks(g.x, g.y, 320); g.e = l.find((e) => !gs.some((o) => o !== g && o.e === e)) || l[0] || null; }
      const u = W.t * 2.4 + gs.indexOf(g) * 1.3, tx = g.e ? g.e.x : P.x + Math.cos(u) * 74, ty = g.e ? g.e.y - 8 : P.y - 8 + Math.sin(u) * 74, v = g.e ? Math.min(460, 90 + g.t * 900) : 230; g.a += clamp(turnTo(g.a, Math.atan2(ty - g.y, tx - g.x)), -(7 + g.t * 26) * dt, (7 + g.t * 26) * dt); g.x += Math.cos(g.a) * v * dt; g.y += Math.sin(g.a) * v * dt;
      if (g.e && g.t > 0.12 && near(g.e, g.x, g.y + 8) < g.e.r + 14) { const e = g.e; show({ k: 'gash', x: e.x, y: e.y - 8, a: g.a, r: 34, T: 0.26, col: '#d8a8ff' }); if (strike(e, st.atk * 1.1, 'skill', 40)) bleed(e, 2); G.snd('hit'); return false; }
      return g.t < (g.e ? 4 : 2.6);
    }); k.gs = left.concat(k.gs).slice(0, 14);
    // 검의 폭풍: 떠난 칼날은 저마다 다른 적을 베고 제자리로 돌아온다
    if (!d.swordstorm) k.out = {}; else { const on = orbN(); for (const i in k.out) {
      const b = k.out[i], q = P.oa + i * TAU / on, hx = P.x + Math.cos(q) * orbR(), hy = P.y - 6 + Math.sin(q) * orbR(); b.t += dt; if (+i >= on) { delete k.out[i]; continue; }
      if (!b.back && b.e.hp <= 0) { const e = marks(b.x, b.y, 190).find((o) => !b.hit.includes(o)); if (e && b.t < 0.5) b.e = e; else b.back = true; } if (b.t > 0.75) b.back = true;
      const w = b.back ? Math.atan2(hy - b.y, hx - b.x) : Math.atan2(b.e.y - 6 - b.y, b.e.x - b.x), s = (13 + b.t * 40) * dt; b.a += clamp(turnTo(b.a, w), -s, s); b.x += Math.cos(b.a) * 600 * dt; b.y += Math.sin(b.a) * 600 * dt;
      near2(b.x, b.y + 6, 17).forEach((e) => { if (b.hit.includes(e)) return; b.hit.push(e); if (strike(e, st.atk * 0.5, 'skill', 25)) { proc(e); more(e); } if (e === b.e) b.back = true; });
      if ((b.back && Math.hypot(hx - b.x, hy - b.y) < 26) || b.t > 1.8) delete k.out[i];
    } }
    // 가시 군주: 몸 가까이 온 것은 모두 베인다
    if (d.thornlord && (k.tT -= dt) <= 0) { k.tT = 0.06; near2(P.x, P.y, 46).forEach((e) => { if (W.t - (e.cwT || -9) < 0.35) return; e.cwT = W.t; k.spk = 1; const q = at(P, e.x, e.y); show({ k: 'cut', x: P.x + Math.cos(q) * 22, y: P.y - 6 + Math.sin(q) * 22, x2: e.x + Math.cos(q) * 12, y2: e.y - 6 + Math.sin(q) * 12, T: 0.2, col: '#ffb45a' }); if (strike(e, st.atk * st.thorn * 0.6, 'thorn', 50)) bleed(e, st.a.thornBleed); if (d.icethorn && e.hp > 0) ice(e, 0.8); }); }
    // 폭풍의 눈: 둘레 안에 든 적에게 벼락
    if (d.stormeye && (k.sT -= dt) <= 0) { const l = marks(P.x, P.y, 120 + 10).sort(() => Math.random() - 0.5).slice(0, 4); k.sT = l.length ? 0.6 : 0.1; l.forEach((e) => { const q = at(P, e.x, e.y) + rnd(-0.5, 0.5); show({ k: 'arc', x: P.x + Math.cos(q) * 120, y: P.y - 4 + Math.sin(q) * 120, x2: e.x, y2: e.y - 8, T: 0.32, col: '#ffe04a' }); show({ k: 'ring', x: e.x, y: e.y - 4, r: 28, T: 0.24, col: '#fff2a0' }); boltHit(e, st.a.bolt / 100 * 0.7); }); if (l.length) { k.spk = 1; G.snd('bolt'); } }
  }

  /* ---------- 무기마다 다른 싸움법. 이름과 숫자는 data.js 의 ART ---------- */
  // P.art: { w 무기, n 쌓인 수, t 남은 시간, on 되받아 벨 차례, s 멈춰 선 시간, c 모인 힘(0~1), h 기다리는 시간 }
  let edge = ''; // 지금 들어가는 공격이 싸움법을 살린 것이면 그 빛깔
  function artIn(swap) {
    const w = wt(), R = G.run(); pastOff(); if (form && form.end) form.end(); form = null; formK = ''; P.art = { w, n: w === 'scythe' ? Math.min(ART.scythe[2].n, R.soul || 0) : 0, t: 0, on: false, s: 0, c: 0, h: 0 }; P.aw = ''; P.aR = 0; W.souls = []; W.crack = []; W.pop = []; W.popT = 0; W.popN = 0; // 거둔 영혼은 층을 넘어도 남는다
    if (swap) { const q = ART[w]; txt(P.x, P.y - 62, q[0], q[2].c, 24); W.bolts.push({ k: 'ring', x: P.x, y: P.y, r: 54, t: 0, T: 0.4, col: q[2].c }); } // 무기를 바꿔 들었다
  }
  const artR = () => { const A = P.art, w = wt(), q = ART[w][2]; return !A || A.w !== w ? 1 : w === 'axe' ? 1 + q.r * A.n : (w === 'sword' && A.on) || (w === 'bow' && A.s >= q.t) ? q.r : w === 'mace' && A.c >= 1 ? q.aim : 1; }; // 사거리
  const artV = () => { const A = P.art, w = wt(), q = ART[w][2]; return A.w !== w ? 1 : w === 'axe' ? 1 + q.spd * A.n : w === 'sword' && A.t > 0 ? q.spd : w === 'bow' ? (A.s >= q.t ? q.spd : P.mv ? q.walk : 1) : 1; }; // 공격 속도
  // 적의 등 뒤에 있는가. 덤비려고 힘을 모으는 동안에는 더 넓게 잡힌다
  const behind = (e) => !e.box && (P.art && P.art.g > 0 ? 361 : 0) + Math.abs(turnTo(e.a, at(e, P.x, P.y))) > (e.wind > 0 || e.stun > 0 ? 90 : ART.dagger[2].back) * Math.PI / 180;
  function stab(e) { // 등을 그은 자국
    if (W.bolts.length > 90 || W.t - (e.bkT || -9) < 0.1) return; e.bkT = W.t; const a = rnd(-0.5, 0.5) + (P.side > 0 ? 0.8 : -0.8), l = e.r + 11, x = Math.cos(a) * l, y = Math.sin(a) * l; W.bolts.push({ k: 'cut', x: e.x - x, y: e.y - 9 - y, x2: e.x + x, y2: e.y - 9 + y, t: 0, T: 0.26, col: ART.dagger[2].c });
  }
  function artDodge() { const A = P.art; if (!A || A.w !== 'sword' || wt() !== 'sword') return; A.on = true; A.t = ART.sword[2].t; P.cd = Math.min(P.cd, 0.05); W.bolts.push({ k: 'ring', x: P.x, y: P.y - 6, r: 62, t: 0, T: 0.35, col: ART.sword[2].c }); }
  function artKill(e) {
    if (fm() && form.kill) form.kill(e);
    const A = P.art, w = wt(), q = ART[w][2]; if (!A || A.w !== w) return;
    if (w === 'axe') { if (A.n < q.n && ++A.n === q.n) { txt(P.x, P.y - 62, ART.axe[0], q.c, 24); W.bolts.push({ k: 'ring', x: P.x, y: P.y, r: 80, t: 0, T: 0.45, col: q.c }); G.snd('ready', { gain: 0.6 }); G.buzz(25); } A.t = q.t; }
    if (w === 'scythe' && !e.box) { if (W.souls.length >= q.cap) W.souls.shift(); W.souls.push({ x: e.x, y: e.y, t: 0 }); }
    if (w === 'staff' && e.em && W.t < e.emT) { // 불씨를 둘 넘게 안고 쓰러지면 그 자리에서 터지고, 하나면 곁의 적에게 옮겨붙는다
      const n = e.em; e.em = 0; if (n > 1) { W.pop.push({ x: e.x, y: e.y }); return; } let m = null, b = 95; foes().forEach((o) => { const d = Math.hypot(o.x - e.x, o.y - e.y); if (d < b && !o.box) { b = d; m = o; } }); if (!m) return;
      if (W.bolts.length < 110) W.bolts.push({ k: 'cut', x: e.x, y: e.y - 10, x2: m.x, y2: m.y - m.r * 2, t: 0, T: 0.22, col: '#ff7a22' }); m.em = W.t < (m.emT || 0) ? m.em + 1 : 1; m.emT = W.t + q.life; if (m.em >= q.n) { m.em = 0; m.emX = W.t + 0.8; W.pop.push({ x: m.x, y: m.y, e: m }); }
    }
  }
  // 이번 공격에 실리는 것. 모은 것은 여기서 써 버린다. k 이름, d 피해 배수, r 사거리 배수, q 철퇴가 치는 넓이 배수
  function artUse() {
    const A = P.art, w = wt(), q = ART[w][2], u = { k: '', d: 1, r: 1, q: 1 }; P.aw = ''; P.aR = 0; if (A.w !== w) return u;
    if (w === 'sword' && A.on) { A.on = false; u.k = 'ctr'; u.d = q.dmg; u.r = q.r; shake = Math.max(shake, 6); G.snd('crit'); W.bolts.push({ k: 'ring', x: P.x, y: P.y, r: 60 * q.r * wide(), t: 0, T: 0.3, col: q.c }); }
    if (w === 'mace' && A.c >= 1) { A.c = 0; u.k = 'quake'; u.d = q.dmg; u.q = q.r; }
    if (w === 'axe' && A.n >= q.n) u.k = 'storm'; if (w === 'bow' && A.s >= q.t) u.k = 'draw';
    if (u.k) P.aw = q.c; return u;
  }
  function shock(R, hit) { // 도끼: 휘두른 바깥까지 충격파가 나간다
    const q = ART.axe[2], r = R * q.far; tap(P.x, P.y, r); W.bolts.push({ k: 'ring', x: P.x, y: P.y, r, t: 0, T: 0.34, col: q.c }, { k: 'ring', x: P.x, y: P.y, r: r * 0.86, t: -0.05, T: 0.34, col: '#ffd0dc' }); near2(P.x, P.y, r).forEach((e) => { if (!hit.includes(e) && strike(e, st.atk * q.wave, 'skill', 60)) proc(e); });
  }
  function cracks(x, y, r) { // 땅이 갈라진다
    const l = []; for (let i = 0; i < 9; i++) { let a = i * TAU / 9 + rnd(-0.2, 0.2); const p = [[x + Math.cos(a) * 8, y + Math.sin(a) * 8]]; for (let j = 1; j < 5; j++) { a += rnd(-0.28, 0.28); const q = r * j / 4 * rnd(0.86, 1); p.push([x + Math.cos(a) * q, y + Math.sin(a) * q]); } l.push(p); }
    if (W.crack.length > 5) W.crack.shift(); W.crack.push({ x, y, r, l, t: 0 }); shake = Math.max(shake, 9); G.snd('crash', { gain: 0.6 }); G.buzz(25); W.bolts.push({ k: 'ring', x, y, r: r * 1.06, t: 0, T: 0.4, col: ART.mace[2].c });
    for (let i = 0; i < 16; i++) { const a = i * TAU / 16; burst(x + Math.cos(a) * r * 0.75, y + Math.sin(a) * r * 0.75, i % 2 ? '#a89a84' : '#ffc46a', 1, 150); }
  }
  // 불씨: 맞은 적에게 하나씩 붙고(ember), 셋이 되면 터진다(kindle). 터지는 것은 줄을 서서 차례로 번진다(W.pop)
  function ember(x, y, r, by) { if (wt() === 'staff') near2(x, y, r).forEach((e) => { if (e.box || (by && by.e !== e && W.t < (e.emX || 0))) return; e.em = Math.min(ART.staff[2].n, (W.t < (e.emT || 0) ? e.em : 0) + (!by && P.art && P.art.g > 0 ? 2 : 1)); e.emT = W.t + ART.staff[2].life; }); }
  function kindle(x, y, r) { near2(x, y, r).forEach((e) => { if (e.em >= ART.staff[2].n && W.t < e.emT) { e.em = 0; e.emX = W.t + 0.8; W.pop.push({ x: e.x, y: e.y, e }); } }); } // emX: 막 터진 적은 그때까지 남의 폭발로는 불씨가 붙지 않는다. 튼튼한 적 셋이 모이면 끝없이 터지기 때문이다
  function harvest() {
    const A = P.art, q = ART.scythe[2], r = q.r * wide(); A.n = A.h = 0; G.run().soul = 0; for (let i = 0; i < 3; i++) W.bolts.push({ k: 'ring', x: P.x, y: P.y, r: r * (1 - i * 0.22), t: -i * 0.05, T: 0.5, col: i === 1 ? '#fff' : i ? '#c78bff' : q.c });
    for (let i = 0; i < 28; i++) { const a = P.a + i * TAU / 28, b = a + 0.24, k = 0.9; W.bolts.push({ k: 'cut', x: P.x + Math.cos(a) * r * k, y: P.y + Math.sin(a) * r * k, x2: P.x + Math.cos(b) * r * k, y2: P.y + Math.sin(b) * r * k, t: -(i % 14) * 0.014, T: 0.3, col: q.c }); } // 둘레를 한 바퀴 벤 자국
    txt(P.x, P.y - 62, '대수확', q.c, 28); heal(st.hp * q.heal / 100); P.fin = true; P.sw = 1; P.swA = P.a; shake = Math.max(shake, 10); stop = Math.max(stop, 0.06); G.snd('kill'); G.buzz(40); smash(P.x, P.y, r); near2(P.x, P.y, r).forEach((e) => { if (strike(e, st.atk * q.dmg, 'skill', 120)) proc(e); });
  }
  // 다 모은 채로 스킬이나 필살기를 쓰면 더 크게 나가고, 모은 것은 사라진다. 커지는 배수를 돌려준다
  function artBig(t) {
    if (ent) return ent.big; P.spinD = 1; const A = P.art, w = wt(), q = ART[w][2]; P.aw = ''; P.aR = 0; if (!A || A.w !== w) return 1; let on = false; const d = t ? Math.hypot(t.x - P.x, t.y - P.y) : 1e9;
    if (w === 'sword') { on = A.on; A.on = false; } else if (w === 'dagger') on = d < 110 && behind(t); else if (w === 'axe') { on = A.n >= q.n; if (on) A.n = A.t = 0; } else if (w === 'mace') { on = A.c >= 1; if (on) A.c = 0; } else if (w === 'spear') on = !!t && d >= reach() * q.from && d < reach() + t.r;
    else if (w === 'scythe') { on = A.n >= q.n; if (on) A.n = A.h = G.run().soul = 0; } else if (w === 'bow') { on = A.s >= q.t; if (on) A.s = 0; } else near2(P.x, P.y, q.far).forEach((e) => { if (e.em && W.t < e.emT && W.pop.length < 40) { on = true; e.em = 0; e.emX = W.t + 0.8; W.pop.push({ x: e.x, y: e.y, e }); } });
    if (!on) return 1; txt(P.x, P.y - 62, ART[w][0], q.c, 24); for (let i = 0; i < 2; i++) W.bolts.push({ k: 'ring', x: P.x, y: P.y, r: 60 + i * 50, t: -i * 0.06, T: 0.45, col: q.c }); return q.big;
  }
  function artStep(dt) {
    if (!P.art || P.art.w !== wt()) artIn(!!P.art); const A = P.art, w = A.w, q = ART[w][2], still = !P.mv && !P.roll && !P.dash && !P.ult, s0 = A.s; A.s = still ? A.s + dt : 0;
    W.crack = W.crack.filter((k) => (k.t += dt) < 3.2);
    if (fm() && form.step) form.step(dt); pastStep(dt);
    if ((w === 'sword' || w === 'axe') && A.t > 0 && (A.t -= dt) <= 0) { A.t = A.n = 0; A.on = false; }
    if (w === 'bow' && A.s >= q.t && s0 < q.t) { P.cd = Math.min(P.cd, 0.05); G.snd('slit', { gain: 0.6, rate: 0.8 }); W.bolts.push({ k: 'ring', x: P.x, y: P.y + 4, r: 38, t: 0, T: 0.22, col: q.c }); } // 다 당겼다
    if (w === 'mace') {
      if (still) { A.h = q.keep; if (A.c < 1 && (A.c += dt / q.t) >= 1) { A.c = 1; G.snd('block', { gain: 0.9, rate: 0.72 }); G.buzz(12); W.bolts.push({ k: 'ring', x: P.x, y: P.y + 4, r: 46, t: 0, T: 0.26, col: q.c }); } } else if (A.c >= 1) { if ((A.h -= dt) <= 0) A.c = 0; } else A.c = Math.max(0, A.c - dt * 5);
    }
    if (w === 'scythe') {
      W.souls = W.souls.filter((o) => { o.t += dt; if (A.n < q.n && o.t > 0.25 && Math.hypot(o.x - P.x, o.y - P.y) < q.pick) { G.run().soul = ++A.n; burst(o.x, o.y - 8, q.c, 6, 120); W.bolts.push({ k: 'cut', x: o.x, y: o.y - 8, x2: P.x, y2: P.y - 8, t: 0, T: 0.18, col: q.c }); G.snd('drop', { gain: 0.5, rate: 0.9 + A.n * 0.07 }); if (A.n === q.n) { A.h = 0; G.snd('ready', { gain: 0.6 }); G.buzz(25); } return false; } return o.t < q.life; });
      if (A.n >= q.n && !P.ult && near2(P.x, P.y, q.r * wide() * 0.85).some((e) => e.aw) && (A.h += dt) > 0.35) harvest(); // 벨 것이 곁에 올 때까지 쥐고 있는다
    }
    if ((w === 'staff' || W.pop.length) && (W.popT -= dt) <= 0) { const q = ART.staff[2]; // 터지던 것은 지팡이를 등에 메어도 마저 터진다
      if (W.pop.length) { W.popT = q.gap; W.pop.splice(0, q.cap).forEach((o) => { const r = q.r * wide(); W.popN++; W.bolts.push({ k: 'star', x: o.x, y: o.y - 6, r: 62, a: rnd(0, TAU), t: 0, T: 0.22, col: '#ffd88a' }, { k: 'ring', x: o.x, y: o.y, r: r * 0.66, t: -0.03, T: 0.28, col: '#fff2c0' }); ember(o.x, o.y, r, o); blast(o.x, o.y, r, st.atk * q.dmg, 'ember', q.c); kindle(o.x, o.y, r); }); if (W.pop.length > 40) W.pop.length = 40; shake = Math.max(shake, 4); G.snd('blow'); } else if (W.popN) { if (W.popN > 3) shout('연쇄 폭발', W.popN, W.popN, q.c); W.popN = 0; }
    }
  }
  /* ---------- 등에 멘 무기. 숫자는 data.js 의 SWAP ---------- */
  // P.dr 다시 뽑을 때까지(초), P.sk2 등에 멘 무기의 스킬이 돌아올 때까지, P.art2 { A 집어넣을 때의 싸움법 상태, t 그 뒤로 지난 시간 }, P.art.g 거저 얻은 '다 찬 상태'가 남은 시간
  // P.fu 지금 바꾸면 크게 나가는가(단추가 금빛이 된다), P.fw 저절로 사냥할 때 기다리기 시작한 때, W.bkF 등으로 날아오는 무기, ent 뽑으면서 나가는 스킬의 { big 크기, dm 피해 }
  let ent = null;
  const bkReady = () => SWAP.on && !!P && !P.dead && !!G.run().w2 && !(P.dr > 0) && !P.ult && !W.cine && !W.bkF;
  const bkArt = (w) => ({ w, n: 0, t: 0, on: false, s: 0, c: 0, h: 0 });
  // 손에 든 무기의 싸움법이 다 찼는가. 자리로 정해지는 것(등 뒤, 창끝, 불씨)은 지금 그 자리인지를 본다
  function bkFull() {
    const A = P.art, w = wt(), q = ART[w][2]; if (!A || A.w !== w) return false;
    if (w === 'sword') return A.on; if (w === 'axe' || w === 'scythe') return A.n >= q.n; if (w === 'mace') return A.c >= 1; if (w === 'bow') return A.s >= q.t;
    if (w === 'staff') return near2(P.x, P.y, q.far).reduce((n, e) => n + (e.em && W.t < e.emT ? e.em : 0), 0) >= SWAP.em;
    const t = aim(150); if (!t || !t.aw || t.k === 'seal') return false; const d = Math.hypot(t.x - P.x, t.y - P.y); return w === 'dagger' ? d < 110 && behind(t) : d >= reach() * q.from && d < reach() + t.r;
  }
  // 다 찬 채로 시작하게 한다. 자리로 정해지는 무기와 활은 잠깐 동안 어디서 쳐도 그 자리로 친다
  function bkGive(A) { const q = ART[A.w][2]; if (A.w === 'sword') { A.on = true; A.t = q.t; } else if (A.w === 'axe') { A.n = q.n; A.t = q.t; } else if (A.w === 'scythe') { A.n = q.n; A.h = 0; } else if (A.w === 'mace') { A.c = 1; A.h = SWAP.hold; } else A.g = SWAP.hold; }
  function bkDraw() {
    if (!bkReady()) return false; const R = G.run(), old = wt(), full = bkFull(), A = P.art && P.art.w === old ? P.art : bkArt(old), b = P.art2, s1 = P.sk, s2 = P.sk2 || 0;
    if (full) { A.on = false; A.n = A.t = A.s = A.c = A.h = 0; } A.g = 0;
    if (P.spin > 0) { const n = Math.ceil(P.spin / 0.2); P.spin = 0; blast(P.x, P.y, 96 * wide() * (P.spinB || 1), st.atk * 0.4 * n * (P.spinD || 1), 'skill', '#ffe9a8'); if (P.dead) return false; } // 돌던 회오리는 남은 만큼 한 번에 터진다
    if (!G.swap()) return false; refresh(); const w = wt(), q = ART[w], col = q[2].c, rc = RC[R.eq.w.r];
    P.art = b && b.A.w === w ? b.A : bkArt(w); P.art2 = { A, t: 0 }; if (full) bkGive(P.art); R.soul = w === 'scythe' ? P.art.n : old === 'scythe' ? A.n : 0;
    P.aw = ''; P.aR = 0; P.fw = 0; P.fu = false; P.side *= -1; P.sw = 1; P.dr = SWAP.cd; P.inv = Math.max(P.inv, SWAP.inv);
    // 뽑으면서 나가는 스킬. 그 무기의 스킬이 돌아오는 시간은 건드리지 않는다
    const k0 = W.kn.length, m0 = W.met.length, dm = full ? SWAP.full : SWAP.part, big = full ? SWAP.big : 1; ent = { big, dm }; P.sk = 0; P.spinD = dm; skill(); ent = null; P.sk = s2; P.sk2 = s1; P.cd = SWAP.lag; P.swA = P.a;
    if (w === 'dagger' && full) [-7, -6, 6, 7].forEach((i) => fling('knife', P.a + i * 0.15, { kind: 'back' })); // 부챗살이 넓어진다
    W.kn.slice(k0).forEach((k) => { k.dmg *= dm; if (k.k === 'fire') k.big = big; }); W.met.slice(m0).forEach((k) => { if (k.arrow) k.dmg *= dm; });
    if (w === 'sword' && P.dash) { P.dash.dm = dm; if (inp.idle < 0.7 && (P.vx || P.vy)) P.dash.a = P.a = P.swA = Math.atan2(P.vy, P.vx); } // 걷던 쪽으로, 서 있으면 가까운 적에게
    // 등에서 손으로 넘어오는 빛줄기
    const f = Math.cos(P.a) >= 0 ? 1 : -1, x = P.x, y = P.y - 8; W.bolts.push({ k: 'cut', x: x - f * 20, y: y - 26, x2: x + Math.cos(P.a) * 36, y2: y + Math.sin(P.a) * 30, t: 0, T: 0.26, col: rc }, { k: 'star', x, y: y - 6, r: full ? 70 : 46, a: rnd(0, TAU), t: 0, T: 0.18, col: '#fff' }, { k: 'ring', x, y: y + 4, r: full ? 84 : 56, t: 0, T: 0.34, col });
    if (full) { for (let i = 0; i < 2; i++) W.bolts.push({ k: 'ring', x, y: y + 4, r: 120 + i * 46, t: -0.05 - i * 0.05, T: 0.42, col: i ? col : '#ffe28a' }); burst(x, y, col, 18, 300); if (!calm) shake = Math.max(shake, 8); } else if (!calm) shake = Math.max(shake, 3);
    txt(P.x, P.y - (full ? 90 : 82), WSK[w][0], col, full ? 29 : 20); stop = Math.max(stop, SWAP.stop); G.snd('draw', full ? { gain: 1.25, rate: 0.9 } : undefined); if (full) G.snd('slit', { rate: 0.7 }); G.buzz(full ? [20, 20, 50] : 18); G.drew(); return true;
  }
  // 층이 바뀌어도 등에 멘 낫의 영혼은 남아 있다
  function bkIn() { const R = G.run(); if (SWAP.on && R.w2 && R.w2.t === 'scythe' && wt() !== 'scythe' && R.soul) P.art2 = { A: Object.assign(bkArt('scythe'), { n: Math.min(ART.scythe[2].n, R.soul) }), t: 0 }; }
  function bkStep(dt) {
    if (P.dr > 0 && (P.dr -= dt) <= 0) { P.dr = 0; if (G.run().w2) G.snd('ready', { gain: 0.3 }); } if (P.sk2 > 0) P.sk2 = Math.max(0, P.sk2 - dt); if (!(P.spin > 0)) P.spinD = 1;
    const A = P.art; if (A.g > 0) { A.g -= dt; if (A.w === 'bow') A.s = A.g > 0 ? Math.max(A.s, ART.bow[2].t) : 0; }
    if (P.art2 && (P.art2.t += dt) > SWAP.keep) { if (P.art2.A.w === 'scythe' && A.w !== 'scythe') G.run().soul = 0; P.art2 = null; }
    if (A.w !== 'scythe' && W.souls.length) W.souls = W.souls.filter((o) => (o.t += dt) < ART.scythe[2].life); // 낫을 등에 메고 있어도 바닥의 영혼은 제 시간만큼 남는다
    if ((P.fuT = (P.fuT || 0) - dt) <= 0) { P.fuT = 0.1; P.fu = bkReady() && bkFull(); }
    const q = W.bkF; if (q && (q.t += dt) >= q.T) { W.bkF = null; const col = RC[q.it.r]; for (let i = 0; i < 2; i++) W.bolts.push({ k: 'ring', x: P.x, y: P.y - 8, r: 44 + i * 30, t: -i * 0.07, T: 0.4, col }); burst(P.x, P.y - 12, col, 14, 210); G.snd('equip'); G.buzz(25); G.backOn(); }
  }
  // 저절로 사냥할 때: 그 스킬에 넷이 걸리거나 센 적이 있으면 뽑는다. 싸움법이 반 넘게 찼으면 다 찰 때까지 조금 기다린다
  function bkAuto(dist) {
    if (!bkReady() || P.spin > 0 || P.dash) return; const r = SWAP.reach[G.run().w2.t || 'sword'], l = foes().filter((e) => e.aw && e.k !== 'seal' && e.k !== 'imp' && dist(e) < r + e.r); if (l.length < 4 && !l.some((e) => e.k !== 'mob')) { P.fw = 0; return; }
    const A = P.art, w = wt(), q = ART[w][2], k = bkFull() ? 1 : !A || A.w !== w ? 0 : w === 'axe' || w === 'scythe' ? A.n / q.n : w === 'mace' ? A.c : w === 'bow' ? A.s / q.t : 0;
    if (k > 0.5 && k < 1) { if (!P.fw) P.fw = W.t; if (W.t - P.fw < SWAP.wait) return; } bkDraw();
  }
  // 등에 멘 무기의 그림을 누구에게 붙일지. 던전 안의 나와 마을의 나에게만
  function bkOf(eq) { if (!SWAP.on) return null; const R = G.run(); return R ? (eq === R.eq && !(W && W.bkF) ? R.w2 || null : null) : eq === G.save().eq ? G.save().w2 || null : null; }
  const BKC = ['#c9c5bd', '#bfe8bb', '#b5d0ff', '#e0c2ff', '#ffce7a'], BKP = { bow: [-9, -11, 1], sword: [0, -6, 1.15], dagger: [-3, -10, 1.4], spear: [7, 3, 0.94], staff: [6, 2, 1], axe: [6, 1, 1], mace: [6, 1, 1], scythe: [6, 2, 1] }; // BKP: 무기마다 비껴 메는 자리와 크기
  function bkFig(it, f, C) { const [x, y, z] = BKP[it.t] || [6, 1, 1]; c.save(); c.translate(x * f, y); c.scale(f * z, z); c.rotate(-Math.PI / 2 - 0.74); blade(it.t || 'sword', C(BKC[it.r])); c.restore(); }
  // 거저 얻은 '다 찬 상태'는 발밑의 고리가 줄어드는 것으로 보인다
  function bkGround() { const A = P.art; if (!A || !(A.g > 0) || P.dead) return; const q = ART[A.w][2], k = Math.sin(W.t * 9) * 0.5 + 0.5; c.globalAlpha = 0.16 + k * 0.16; el(P.x, P.y + 8, 34, 18, q.c); c.globalAlpha = 1; foot(32, A.g / SWAP.hold, q.c, 4); }
  function bkTop() { const q = W.bkF; if (!q) return; const k = clamp(q.t / q.T, 0, 1), u = k * k, x = q.x + (P.x - q.x) * u, y = q.y - 9 + (P.y - 14 - q.y + 9) * u - Math.sin(k * Math.PI) * 46, col = RC[q.it.r]; el(x, y, 20, 20, col + '33'); c.save(); c.translate(x, y); c.rotate(k * TAU * 1.25); drawIcon(c, q.it, 0, 0, 32, col); c.restore(); }
  // 저절로 사냥할 때의 움직임. 정할 것이 없으면 null
  function artMove(prey, awake) {
    const A = P.art, w = wt(), q = ART[w][2], dist = (o) => Math.hypot(o.x - P.x, o.y - P.y), near = (l) => l.reduce((m, o) => (!m || dist(o) < dist(m) ? o : m), null); if (!A || A.w !== w) return null;
    if (w === 'scythe' && A.n < q.n) { const s = near(W.pen ? W.souls.filter((o) => Math.hypot(o.x - W.pen.x, o.y - W.pen.y) < W.pen.r - 12) : W.souls); if (s && dist(s) < (awake ? 230 : 420)) return go(s, 8); }
    const t = awake ? near(prey.filter((e) => e.aw)) : null; if (!t) return null; const d = dist(t), stay = [0, 0];
    if (fm() && form.move) { const m = form.move(t, d); if (m !== undefined) return m; }
    if (w === 'bow' && d < reach() * 0.9 + t.r) return stay;
    if (w === 'mace' && (A.c < 1 ? d < 170 : d < reach() + t.r)) return stay;
    if (w === 'spear') { const lo = reach() * q.from + 4, x = (P.x - t.x) / (d || 1), y = (P.y - t.y) / (d || 1); if (d < lo) return peril(P.x + x * 50, P.y + y * 50) < 0.5 ? [x, y] : null; return d < reach() * 0.92 ? stay : go(t, reach() * 0.88); }
    if (w === 'dagger' && t.k !== 'mob' && !t.box && d < 150 + t.r) { if (behind(t) && d < reach() + t.r) return stay; const c0 = at(t, P.x, P.y), a = c0 + clamp(turnTo(c0, t.a + Math.PI), -0.75, 0.75), r = t.r + 34; return go({ x: t.x + Math.cos(a) * r, y: t.y + Math.sin(a) * r }, 3); }
    return null;
  }
  // 발밑의 고리. k: 차오른 만큼(0~1). 아래에서 시작해 양쪽으로 올라와 맞물린다
  function foot(r, k, col, lw) { c.lineCap = 'round'; c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = lw + 2.5; c.beginPath(); c.ellipse(P.x, P.y + 8, r, r * 0.52, 0, Math.PI / 2 - Math.PI * k, Math.PI / 2 + Math.PI * k); c.stroke(); c.strokeStyle = col; c.lineWidth = lw; c.stroke(); }
  function beads(n, m, col, spin) { for (let i = 0; i < m; i++) { const a = -Math.PI / 2 + i * TAU / m + spin, x = P.x + Math.cos(a) * 33, y = P.y + 8 + Math.sin(a) * 17, on = i < n; el(x, y, on ? 5 : 3, on ? 4.2 : 2.4, 'rgba(0,0,0,.5)'); el(x, y, on ? 3.8 : 1.8, on ? 3.2 : 1.4, on ? col : 'rgba(255,255,255,.28)'); if (on) el(x - 0.8, y - 0.8, 1.3, 1.1, '#fff'); } }
  // 바닥에 그리는 것: 갈라진 땅, 영혼, 발밑의 고리, 창끝의 거리, 적의 등
  function artGround() {
    formDraw('under');
    W.crack.forEach((k) => { const hot = clamp(1 - k.t / 0.7, 0, 1); c.lineJoin = c.lineCap = 'round'; c.globalAlpha = clamp((3.2 - k.t) / 1.4, 0, 1) * 0.9; el(k.x, k.y, k.r * 0.34, k.r * 0.3, 'rgba(8,5,4,.5)'); [[6, '#0d0806'], [2.6, hot > 0 ? '#ffc46a' : '#33261c']].forEach(([lw, col]) => { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); k.l.forEach((p) => p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)))); c.stroke(); }); }); c.globalAlpha = 1;
    const A = P.art, w = wt(), q = ART[w][2], pulse = 0.5 + Math.sin(W.t * 9) * 0.5; if (!A || A.w !== w) return;
    W.souls.forEach((o) => { const y = o.y - 9 - Math.sin(W.t * 3 + o.x) * 3 - Math.min(1, o.t * 3) * 4, s = Math.sin(W.t * 5 + o.x) * 2.5; c.globalAlpha = clamp(o.t * 5, 0, 1) * (q.life - o.t < 2 ? 0.35 + Math.abs(Math.sin(o.t * 8)) * 0.55 : 1); el(o.x, o.y + 4, 8, 3, 'rgba(150,190,255,.3)'); el(o.x, y, 14, 15, 'rgba(160,200,255,.24)'); c.fillStyle = q.c; c.beginPath(); c.moveTo(o.x - 6, y); c.quadraticCurveTo(o.x - 6, y - 8, o.x, y - 8); c.quadraticCurveTo(o.x + 6, y - 8, o.x + 6, y); c.quadraticCurveTo(o.x + 4, y + 8, o.x + s, y + 14); c.quadraticCurveTo(o.x - 4, y + 8, o.x - 6, y); c.fill(); el(o.x - 2.2, y - 2, 1.3, 1.9, '#26335c'); el(o.x + 2.2, y - 2, 1.3, 1.9, '#26335c'); }); c.globalAlpha = 1;
    if (P.dead) return;
    if (w === 'sword' && A.t > 0) { if (A.on) el(P.x, P.y + 8, 32, 17, `rgba(255,206,90,${0.2 + pulse * 0.2})`); foot(30, A.t / q.t, q.c, A.on ? 4 : 2.2); }
    if (w === 'axe' && A.n) { if (A.n >= q.n) el(P.x, P.y + 8, 42, 22, `rgba(255,70,120,${0.18 + pulse * 0.2})`); beads(A.n, q.n, q.c, A.n >= q.n ? W.t * 4 : 0); foot(41, A.t / q.t, q.c, 1.6); }
    if (w === 'scythe' && A.n) { if (A.n >= q.n) el(P.x, P.y + 8, 42, 22, `rgba(190,215,255,${0.2 + pulse * 0.2})`); beads(A.n, q.n, q.c, W.t * (A.n >= q.n ? 5 : 0.8)); }
    if (w === 'mace' && A.c > 0.04) { const on = A.c >= 1; if (on) el(P.x, P.y + 8, 32, 17, `rgba(255,190,90,${0.22 + pulse * 0.24})`); foot(30, on && P.mv ? clamp(A.h / q.keep, 0, 1) : A.c, on ? '#ffe2a8' : q.c, on ? 4.5 : 2.6); }
    if (w === 'bow' && A.s > 0.02) { const on = A.s >= q.t; foot(28, clamp(A.s / q.t, 0, 1), on ? '#fff0b8' : q.c, on ? 3.2 : 2); if (on) for (let i = 0; i < 4; i++) { const a = i * TAU / 4; c.lineWidth = 3; c.beginPath(); c.moveTo(P.x + Math.cos(a) * 24, P.y + 8 + Math.sin(a) * 12.5); c.lineTo(P.x + Math.cos(a) * 34, P.y + 8 + Math.sin(a) * 17.7); c.stroke(); } }
    if (w === 'spear') { // 창끝이 닿는 띠. 적이 들어오면 밝아진다
      const t = aim(reach() * 1.5); if (t && t.aw) { const a = at(P, t.x, t.y), r1 = reach() * q.from, r2 = reach(), d = Math.hypot(t.x - P.x, t.y - P.y), on = d >= r1 && d <= r2 + t.r; c.fillStyle = on ? 'rgba(143,230,255,.24)' : 'rgba(143,230,255,.09)'; c.beginPath(); c.arc(P.x, P.y, r2, a - 0.5, a + 0.5); c.arc(P.x, P.y, r1, a + 0.5, a - 0.5, true); c.fill(); c.lineCap = 'round'; c.strokeStyle = on ? '#c8f4ff' : 'rgba(143,230,255,.5)'; c.lineWidth = on ? 3 : 1.6; c.beginPath(); c.arc(P.x, P.y, r2, a - 0.5, a + 0.5); c.stroke(); c.lineWidth = 1.2; c.beginPath(); c.arc(P.x, P.y, r1, a - 0.5, a + 0.5); c.stroke(); }
    }
    if (w === 'dagger') foes().filter((e) => e.aw && !e.box && Math.hypot(e.x - P.x, e.y - P.y) < 135 + e.r).sort((a, b) => Math.hypot(a.x - P.x, a.y - P.y) - Math.hypot(b.x - P.x, b.y - P.y)).slice(0, 5).forEach((e) => { const on = behind(e), h = Math.PI - (e.wind > 0 || e.stun > 0 ? 90 : q.back) * Math.PI / 180, b = e.a + Math.PI, r = e.r + 11; c.fillStyle = on ? 'rgba(234,140,255,.34)' : 'rgba(234,140,255,.13)'; c.beginPath(); c.arc(e.x, e.y + 1, r + 7, b - h, b + h); c.arc(e.x, e.y + 1, r - 5, b + h, b - h, true); c.fill(); c.lineCap = 'round'; c.strokeStyle = on ? '#f9dcff' : 'rgba(234,140,255,.7)'; c.lineWidth = on ? 3.4 : 1.8; c.beginPath(); c.arc(e.x, e.y + 1, r + 7, b - h, b + h); c.stroke(); }); // 등 뒤
  }
  // 어둠 위에 그리는 것: 머리 위의 불씨, 활이 겨눈 적
  function artTop() {
    const A = P.art, w = wt(), q = ART[w][2]; if (!A || A.w !== w || P.dead) return;
    if (w === 'staff') W.en.forEach((e) => { if (!e.em || W.t > e.emT || e.gone) return; const z = e.k === 'mob' ? 1 : 1.35, y = e.k === 'boss' ? e.y - 116 : e.y - e.r * 2.6 - (e.k === 'mob' ? 15 : e.lord ? 16 : e.k === 'elite' ? 36 : 52); for (let i = 0; i < e.em; i++) { const x = e.x + (i - (e.em - 1) / 2) * 9.5 * z, f = 1 + Math.sin(W.t * 15 + i * 2 + e.x) * 0.16; el(x, y, 5.4 * z, 7.4 * z * f, 'rgba(20,6,2,.6)'); el(x, y - 0.5, 4 * z, 6.2 * z * f, '#ff7a22'); el(x, y + 1.2, 2.2 * z, 3.4 * z, '#ffe08a'); } });
    if (w === 'bow' && A.s >= q.t) { const t = aim(reach()); if (t) { const r = t.r + 9, y = t.y - t.r * 0.6; c.lineCap = 'round'; c.strokeStyle = q.c; c.lineWidth = 2.4; for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * TAU / 4; c.beginPath(); c.arc(t.x, y, r, a - 0.34, a + 0.34); c.stroke(); } } }
  }
  // 손에 든 무기에 드러나는 것: 철퇴는 머리 위로 들고, 활은 겨누고, 다 모이면 빛난다
  function artLook() {
    if (fm() && form.look) { const l = form.look(); if (l) return Object.assign(l, XG.pose()); } // 문을 부르는 손짓은 어느 무기에서나 같다
    const xp = XG.pose(); if (xp) return xp;
    const A = P.art, w = wt(), q = ART[w][2]; if (!A || A.w !== w) return {};
    if (w === 'mace' && A.c > 0.25) return { rest: -Math.PI / 2, glow: A.c >= 1 ? 'rgba(255,196,106,.24)' : '' }; if (w === 'bow' && A.s > 0.1) return { rest: P.a };
    if (w === 'axe' && A.n >= q.n) return { wc: '#ff9ab4', glow: 'rgba(255,70,120,.24)' }; if (w === 'sword' && A.on) return { wc: '#ffe28a', glow: 'rgba(255,206,90,.24)' }; if (w === 'scythe' && A.n >= q.n) return { wc: '#eef5ff', glow: 'rgba(190,215,255,.24)' }; return {};
  }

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
  const sick = (e) => W.en.filter((o) => o !== e && !o.gone && o.aw && !o.box && o.k !== 'seal' && o.hp < o.max * 0.8 && Math.hypot(o.x - e.x, o.y - e.y) < 190);
  function raise(e) {
    (e.pr || []).forEach((q) => { const i = W.fell.indexOf(q); if (i < 0) return; W.fell.splice(i, 1); const o = foe('mob', q.n, q.tr, W.f, q.x, q.y, e.pack); o.hp *= 0.6; o.call = o.aw = true; o.stun = 0.5; fit(o); W.en.push(o); burst(o.x, o.y, '#8fe08a', 10, 170); W.bolts.push({ k: 'ring', x: o.x, y: o.y, r: 34, t: 0, T: 0.35, col: '#8fe08a' }); });
    sick(e).slice(0, 5).forEach((o) => { o.hp = Math.min(o.max, o.hp + o.max * (o.k === 'mob' ? 0.4 : 0.1)); W.bolts.push({ k: 'cut', x: e.x, y: e.y - 16, x2: o.x, y2: o.y - 8, t: 0, T: 0.3, col: '#8fe08a' }); });
  }
  // 들이받다가 벽이나 기둥에 박았다. 한동안 뻗어서 크게 다친다
  function crash(e, p) {
    const top = e.k === 'boss' || e.lord; e.act = ''; e.wind = 0; e.again = 0; e.cd = e.every; e.pt = 0.5; e.stun = e.daze = top ? 2.7 : e.k === 'elite' ? 2 : 2.3; const x = e.x + Math.cos(e.da) * e.r, y = e.y + Math.sin(e.da) * e.r;
    if (p && top && p.s !== 'head') { W.pil.splice(W.pil.indexOf(p), 1); burst(p.x, p.y - 10, '#a89a84', 30, 300); for (let i = 0; i < 8; i++) splat(p.x + rnd(-20, 20), p.y + rnd(-14, 14), 2, 'rgba(120,110,96,.5)'); } else burst(x, y - 8, '#a89a84', 14, 220); // 파수꾼과 보스는 기둥을 부순다
    W.bolts.push({ k: 'star', x, y: y - 10, r: top ? 70 : 44, a: rnd(0, TAU), t: 0, T: 0.25, col: '#ffe9a8' }); txt(e.x, e.y - e.r * 2.6, '기절', '#ffd84a', top ? 28 : 18); shake = Math.max(shake, top ? 8 : 4); if (top) { stop = Math.max(stop, 0.1); G.buzz(50); } G.snd('crash'); if (e.k === 'boss') rite('crash', e, p);
  }
  function foeStep(e, dt) {
    if (e.k === 'seal') return sealStep(e, dt);
    if (e.flash > 0) e.flash -= dt; if (e.sqT > 0) e.sqT -= dt;
    if (e.box) { if ((e.box -= dt) <= 0 && !P.dead) { e.gone = true; burst(e.x, e.y - 8, '#7a6a58', 16, 220); G.snd('urn'); for (let i = 0; i < 3; i++) { const m = ZONES[W.zi].m.find((v) => v[1] === '') || ZONES[W.zi].m[0], o = foe('mob', m[0], m[1] ? [m[1]] : [], W.f, e.x + Math.cos(i * 2.1) * 22, e.y + Math.sin(i * 2.1) * 22, 0); o.aw = o.call = o.in = true; o.stun = 0.5; fit(o); W.en.push(o); } } return; } // 관: 때맞춰 부수지 않으면 열린다
    if (e.bl && !P.dead) { e.blT -= dt; e.tick -= dt; if (e.tick <= 0) { e.tick += 0.5; const b = e.bl * bleedHit(e) * 0.5; e.hp = Math.max(e.hp - b, least(e)); txt(e.x, e.y - e.r - 6, num(b), '#ff5a4a', 12); burst(e.x, e.y, '#a81c16', 2, 60); if (chance(25)) splat(e.x, e.y, 2, 'rgba(96,12,10,.5)'); if (e.hp <= 0) return kill(e); } if (e.blT <= 0) e.bl = 0; }
    e.x += e.kx * dt; e.y += e.ky * dt; e.kx *= Math.max(0, 1 - 9 * dt); e.ky *= Math.max(0, 1 - 9 * dt);
    if (e.hv > W.t && shoved(e)) return;
    const dx = P.x - e.x, dy = P.y - e.y, d = Math.hypot(dx, dy) || 1, mob = (e.k === 'mob' || e.k === 'elite') && !e.lord, t = mob ? (e.tr[0] || '') : null; // t: 싸우는 법이 갈리는 특성. 보스와 파수꾼과 타락자는 null
    if (e.k === 'boss' && e.aw && !P.dead) { rite('tick', e, dt); if (e.gone) return; }
    if (W.pen && !within(e)) { if (!e.aw) return; if (e.stun > 0) { e.stun -= dt; if (e.daze > 0) e.daze = Math.max(0, e.stun); } e.ph += dt * 3; e.a = Math.atan2(dy, dx); return fit(e); } // 둘러서서 구경한다
    if ((e.k === 'boss' && !e.rg && e.hp < e.max * 0.5) || (e.lord && !e.rg && (e.alone || e.hp < e.max * 0.45))) {
      const boss = e.k === 'boss'; e.rg = true; e.daze = e.stun = 0; e.wind = 0; e.act = ''; e.again = 0; e.fly = null; e.z = 0; e.cd = 0.9; e.pt = 0.7; e.step = boss ? 3 : -1; W.shots = W.shots.filter((s) => s.by !== e); W.later = W.later.filter((q) => q.e !== e); e.fly = null; e.z = 0; W.zones = W.zones.filter((z) => z.by !== e); W.bolts.push({ k: 'ring', x: e.x, y: e.y, r: 210, t: 0, T: 0.8, col: '#ff4a2a' }); burst(e.x, e.y, '#ff4a2a', 40, 320); if (boss) { say(word('rage')); e.rs = -1; } shake = boss ? 12 : 7; stop = 0.15; G.snd('rage'); G.buzz(80); if (boss) rite('rage', e);
    }
    if (e.k === 'boss' && e.rg && !e.end && e.hp < e.max * 0.2 && !P.dead) { // 마지막 발악
      e.end = 1; e.last = lastOf().slice(); e.daze = e.stun = e.tired = 0; e.wind = 0; e.act = ''; e.again = 0; e.fly = null; e.z = 0; e.cd = 0.8; W.later = []; W.shots = W.shots.filter((s) => s.by !== e); W.zones = W.zones.filter((z) => z.by !== e); title('최후의 발악', e.n, '#ff5a4a'); W.sayT = -9; say(word('last'), 2.8);
      for (let i = 0; i < 3; i++) W.bolts.push({ k: 'ring', x: e.x, y: e.y, r: 120 + i * 90, t: -i * 0.1, T: 0.8, col: i % 2 ? '#ffce5a' : '#ff4a2a' }); burst(e.x, e.y - 10, '#ff4a2a', 50, 360); shake = 14; stop = 0.25; G.snd('rage'); G.buzz([60, 40, 100]); rite('end', e);
    }
    if (!e.aw) { e.ph += dt * 3; if (!P.dead && d < (e.k === 'boss' ? 300 : e.sy ? 105 : 165) && (!e.sy || (W.fall.may(e) && !(e.k === 'mine' && (SR.wait() || XG.on()))))) wake(e); return; } // 타락한 나도 파수꾼처럼 성소의 힘이 끝나고 귀환문이 닫히기를 기다린다
    if (e.ice > 0) e.ice -= dt;
    if (e.gb > 0) e.gb -= dt;
    if (e.stun > 0) { e.stun -= dt; e.act = ''; e.wind = 0; e.again = 0; e.z = 0; e.fly = e.rl = null; if (e.daze > 0) e.daze = Math.max(0, e.stun); fit(e); return; }
    if (e.tr.includes('reg') && !mob) e.hp = Math.min(e.max, e.hp + e.max * (e.k === 'boss' ? 0.004 : e.sy ? 0.012 : 0.03) * dt);
    if (e.k === 'imp') return impStep(e, dt, dx, dy, d);
    if (e.sy && e.act !== 'line' && e.act !== 'dash') return W.fall.step(e, dt, d); // 곧게 덤비는 것만 아래와 함께 쓴다
    if (e.bear && !P.dead && land('walk', e, dt, d, dx, dy)) return fit(e);
    e.cd -= dt; if (e.mod && modStep(e, d, dt)) return; if (e.ec && EP.lead(e, d, dx, dy, dt)) return; if (e.fm && !P.dead) { aura(e, dt); if (P.dead) return; }
    if (e.act === 'dash') {
      const o = e.lo || {}, v = o.v || 430, x0 = e.x + Math.cos(e.da) * v * dt, y0 = e.y + Math.sin(e.da) * v * dt; e.x = x0; e.y = y0; e.wind -= dt; e.ph += dt * 9; fit(e);
      if (!e.dh && Math.hypot(P.x - e.x, P.y - e.y) < e.r + P.r + 24) e.nr = true; if (!e.dh && Math.hypot(P.x - e.x, P.y - e.y) < e.r + P.r + 6) { e.dh = true; hitMe(e, e.atk * (o.dm || 1.4)); if (e.gone) return; }
      if (o.rush) {
        W.en.forEach((q) => { if (q === e || q.gone || !q.aw || q.box || q.lord || q.k === 'boss' || e.rh.includes(q) || Math.hypot(q.x - e.x, q.y - e.y) > e.r + q.r + 5) return; e.rh.push(q); const s = turnTo(e.da, at(e, q.x, q.y)) > 0 ? 1 : -1, w = q.max * (q.k === 'mob' ? 0.55 : 0.08); q.kx += Math.cos(e.da + s) * 420; q.ky += Math.sin(e.da + s) * 420; q.stun = Math.max(q.stun, 0.5); q.wind = 0; q.act = ''; q.hp -= w; q.flash = 0.09; txt(q.x, q.y - q.r - 14, num(w), '#ffb45a', 15); if (q.hp <= 0) kill(q); }); // 제 편도 친다
        if (W.kegs.length && ram(e)) return;
        const p = W.pil.find((q) => Math.hypot(q.x - x0, q.y - y0) < q.r + e.r * 0.72), cu = Math.cos(e.da), su = Math.sin(e.da), wall = !o.ram && ((cu < -0.15 && x0 < 18 + e.r) || (cu > 0.15 && x0 > W.w - 18 - e.r) || (su < -0.15 && y0 < 36 + e.r) || (su > 0.15 && y0 > W.h - 18 - e.r)); if (p || wall) { if (e.nr && !e.dh) graze(e); return crash(e, p); }
      }
      if (e.wind <= 0) {
        if (e.nr && !e.dh) graze(e); e.act = ''; e.cd = e.every * rnd(0.85, 1.3); if (e.again > 0 && !P.dead) { e.again--; lineUp(e, P.x - e.x, P.y - e.y, (o.gap || (o.ram ? 0.52 : 0.36)) * (e.rg ? 0.82 : 1), o); return; }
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
    if (e.lord && !P.dead && (e.pt -= dt) <= 0 && myTurn(e)) return lordAct(e);
    if (e.lord && !P.dead && e.cd <= 0 && mate(e) && jab(e, d, dx, dy)) return;
    if (e.end === 1) e.cd = Math.min(e.cd, 0.1); if (e.cd <= 0 && !P.dead) {
      if (e.k === 'boss') return bossAct(e, d, dx, dy);
      if (mob && MOVE[t] && MOVE[t](e, d, dx, dy)) return;
      if (d < e.r + P.r + e.range) { e.act = 'hit'; e.wind = e.k === 'mob' ? 0.32 : 0.42; return; }
    }
    // 걷기: 특성마다 자리 잡는 법이 다르고, 서로 겹치지 않게 밀어낸다
    if (e.sd != null && !(e.gb > 0)) e.sd += clamp(turnTo(e.sd, Math.atan2(dy, dx)), -1.7 * dt, 1.7 * dt); // 방패를 돌리는 것은 느리다. 옆으로 돌면 뚫린다
    if (e.k === 'boss' && rite('walk', e, dt, d, dx, dy)) return fit(e);
    let mx = dx / d, my = dy / d; const far = t === 'psn' ? 150 : t === 'reg' ? 185 : 0;
    if (far) { if (d < far - 45) { mx = -mx; my = -my; } else if (d < far) mx = my = 0; } else if (t === 'vam' && d < 175) { e.os = e.os || (chance(50) ? 1 : -1); const k = clamp((d - 92) / 36, -1, 1), x = mx, y = my; mx = x * k - y * e.os * 0.95; my = y * k + x * e.os * 0.95; } else if (d < e.r + P.r + Math.min(e.range, 12) * 0.6) mx = my = 0;
    if (e.tr.includes('eva') && d > 60) { const s = Math.sin(e.ph * 1.7) * 0.7, t2 = mx; mx -= my * s; my += t2 * s; }
    W.en.forEach((o) => { if (o === e || !o.aw) return; const ox = e.x - o.x, oy = e.y - o.y, m = e.r + o.r; if (Math.abs(ox) < m && Math.abs(oy) < m) { const q = Math.hypot(ox, oy) || 1; if (q < m) { mx += ox / q * 0.9; my += oy / q * 0.9; } } });
    e.x += mx * e.spd * dt; e.y += my * e.spd * dt; if (mx || my) { e.ph += dt * e.spd / 9; } const look2 = d > 115 ? 9 : e.k === 'mob' ? 3 : mob ? 2.1 : 1.7; e.a += clamp(turnTo(e.a, Math.atan2(dy, dx)), -look2 * dt, look2 * dt); fit(e); // 가까이에서는 천천히 돌아본다. 빠르게 돌면 등을 잡힌다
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
  function lordAct(e) { e.jab = false; const q = e.rg ? 0.82 : 1; e.step = (e.step == null ? -1 : e.step) + 1; e.a = at(e, P.x, P.y); G.snd('warn'); const T = PAT[e.pats[e.step % e.pats.length]](e, q, e.rg); if (T) { e.act = 'cast'; e.wind = T; } }
  // 보스를 잠깐 무너뜨린다. 쓰던 기술은 끊기고 t초 동안 크게 다친다
  function daze(e, t, s) { e.act = ''; e.wind = 0; e.again = 0; e.fly = null; e.z = 0; e.tired = 0; e.cd = 0.7; e.stun = e.daze = t; txt(e.x, e.y - e.r * 2.6, s || '기절', '#ffd84a', 28); W.bolts.push({ k: 'star', x: e.x, y: e.y - 20, r: 80, a: rnd(0, TAU), t: 0, T: 0.28, col: '#ffe9a8' }); stop = Math.max(stop, 0.1); shake = Math.max(shake, 8); G.snd('crash'); G.buzz(50); }
  // 여러 모난 자리(pts: [x, y] 를 차례로)와 부채꼴 자리. t초 뒤에 나타나 T초 동안 차오르고 터진다
  const poly = (e, pts, t, T, k, o) => { const n = pts.length, z = Object.assign({ k: 'p', pts, x: pts.reduce((s, q) => s + q[0], 0) / n, y: pts.reduce((s, q) => s + q[1], 0) / n, t: -t, T, dmg: e.atk * k, by: e, own: true }, o); W.zones.push(z); return z; };
  const wedge = (e, x, y, a, half, r, t, T, k, o) => { const z = Object.assign({ k: 'w', x, y, a, half, r, t: -t, T, dmg: e.atk * k, by: e, own: true }, o); W.zones.push(z); return z; };
  function riteAct(e) { // 제 파일이 있는 보스는 적어 둔 차례대로 쓴다. 41층부터는 하나가 더 낀다
    const R = W.rite, h = e.rg ? 1 : 0, l = R.sets[h].concat(W.f > 40 && R.sets[2] ? R.sets[2] : []); e.rs = (e.rs == null ? -1 : e.rs) + 1; const k = l[e.rs % l.length]; if (R.every) e.every = R.every[h]; talk(k); const T = art(k)(e, h ? 0.86 : 1, !!h); if (T) { e.act = 'cast'; e.wind = T; }
  }
  // 모난 자리의 안인가. m: 둘레에서 이만큼 밖까지 친다
  function inPoly(l, x, y, m) { let on = false, near = 1e9; for (let i = 0, j = l.length - 1; i < l.length; j = i++) { const [x1, y1] = l[i], [x2, y2] = l[j], vx = x2 - x1, vy = y2 - y1, u = clamp(((x - x1) * vx + (y - y1) * vy) / (vx * vx + vy * vy || 1), 0, 1); if ((y1 > y) !== (y2 > y) && x < vx * (y - y1) / vy + x1) on = !on; near = Math.min(near, Math.hypot(x - x1 - vx * u, y - y1 - vy * u)); } return on || near < m; }
  // 모난 자리와 부채꼴의 둘레를 긋는다. k: 얼마나 찼는지
  function trace(z, k) { c.beginPath(); if (z.k === 'p') z.pts.forEach(([x, y]) => c.lineTo(z.x + (x - z.x) * k, z.y + (y - z.y) * k)); else { const r0 = z.r0 || 0; if (r0) c.arc(z.x, z.y, r0, z.a + z.half, z.a - z.half, true); else c.moveTo(z.x, z.y); c.arc(z.x, z.y, r0 + (z.r - r0) * k, z.a - z.half, z.a + z.half); } c.closePath(); }
  // 이 위험한 자리(z)가 한 점을 덮는가. m: 몸집. k: c 둥근 자리, r 고리, l 곧은 길, q 네모, d 등불(safe) 밖 전부
  function covers(z, x, y, m) {
    if (z.k === 'p') return inPoly(z.pts, x, y, m * 0.35); if (z.k === 'f') return z.in(x, y, m);
    if (z.k === 'w') { const l = Math.hypot(x - z.x, y - z.y), g = Math.abs(turnTo(z.a, Math.atan2(y - z.y, x - z.x))) - z.half; return l < z.r + m * 0.4 && l > (z.r0 || 0) - m * 0.3 && (g < 0 || l * Math.sin(Math.min(Math.PI / 2, g)) < m * 0.35); }
    const dx = x - z.x, dy = y - z.y, d = Math.hypot(dx, dy); if (z.k === 'c') return d < z.r + m * 0.5; if (z.k === 'r') return d > z.r1 - m * 0.3 && d < z.r2 + m * 0.3; if (z.k === 'q') return Math.abs(dx) < z.s + m * 0.3 && Math.abs(dy) < z.s + m * 0.3;
    if (z.k === 'd') return z.safe.every((s) => Math.hypot(x - s.x, y - s.y) > s.r + 4 - (m - P.r) * 1.5); const C = Math.cos(z.a), S = Math.sin(z.a), al = dx * C + dy * S; return al > 0 && al < z.len && Math.abs(dy * C - dx * S) < z.wd + m * 0.4;
  }
  function lateStep(dt) {
    const q = W.later; W.later = []; q.forEach((o) => { if (o.e.gone || o.e.stun > 0 || P.dead) return; if ((o.t -= dt) > 0) W.later.push(o); else o.f(); });
  }
  function bossAct(e, d, dx, dy) {
    const rage = !!e.rg; e.step = (e.step || 0) + 1; G.snd('warn');
    if (e.end === 1) { const k = e.last.shift(); if (!k) { e.end = 2; e.stun = e.daze = 3.6; txt(e.x, e.y - e.r * 2.6, '탈진', '#ffd84a', 28); G.snd('crash'); return; } const T = art(k)(e, 0.86, true); if (T) { e.act = 'cast'; e.wind = T; } return; } // 마지막 발악: 쉬지 않고 잇달아 쓰고 지쳐 쓰러진다
    if (W.rite && W.rite.sets) return riteAct(e);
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
        if (e.gone || e.hp <= 0 || !e.aw || e.k === 'boss' || P.dead || W.t - (e.tT || -9) < T.gap || trapGap(q, e, true) > e.r * 0.5) return; e.tT = W.t; if (e.hv > W.t && !e.lord && (e.k === 'mob' || e.k === 'elite') && W.t - (e.slT || -9) > HIT.slam.gap[e.k === 'mob' ? 0 : 1]) slam(e, { x: e.x, y: e.y, a: Math.atan2(e.ky, e.kx), trap: true }); if (e.gone) return; const v = e.max * (e.k === 'mob' ? T.mob : T.elite); e.hp -= v; e.flash = 0.09; txt(e.x, e.y - e.r - 14, num(v), '#ffb45a', 15); burst(e.x, e.y - 6, '#a81c16', 5); splat(e.x, e.y, 3, 'rgba(96,12,10,.5)'); if (e.hp <= 0) kill(e);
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
    let n = 0; const m = P.r * 1.7; W.zones.forEach((z) => { if (!(z.stick && z.t < z.T - z.hom) && z.t > z.T * 0.35 && covers(z, x, y, m)) n += 1 + z.t / z.T; });
    W.shots.forEach((s) => { if (Math.hypot(s.x - x, s.y - y) < s.r + 26) n += 0.8; }); W.pools.forEach((q) => { if (Math.hypot(q.x - x, q.y - y) < q.r + 4) n += 0.6; });
    if (W.run && !W.run.out && y > W.run.y - 34) n += 3;
    if (x < 34 || y < 52 || x > W.w - 34 || y > W.h - 34 || (W.pen && Math.hypot(x - W.pen.x, y - W.pen.y) > W.pen.r - 20)) n += 0.9; return n;
  }
  function flee() {
    const dk = W.zones.find((z) => z.k === 'd' && z.t > z.T * 0.22); if (dk) { const s = dk.safe.reduce((m, o) => (Math.hypot(o.x - P.x, o.y - P.y) < Math.hypot(m.x - P.x, m.y - P.y) ? o : m)), x = s.x - P.x, y = s.y - P.y, d = Math.hypot(x, y); return d > s.r * 0.5 ? [x / d, y / d] : [0, 0]; }
    const was = P.fle; if (was && W.t < was.t) return was.v; P.fle = null; const now = peril(P.x, P.y); if (now < 1) return null; let best = null, low = now - 0.2;
    for (let i = 0; i < 16; i++) { const a = i * TAU / 16, x = Math.cos(a), y = Math.sin(a), v = peril(P.x + x * 38, P.y + y * 38) * 0.45 + peril(P.x + x * 84, P.y + y * 84) + (was ? 0.12 * (1 - x * was.v[0] - y * was.v[1]) : 0); if (v < low) { low = v; best = [x, y]; } }
    if (!best) return null; P.fle = { t: W.t + 0.11, v: best }; return best;
  }

  /* ---------- 층의 할 일 ---------- */
  const jolt = (v) => { if (!calm) shake = Math.max(shake, v); }, gapTo = (o, q) => Math.hypot(o.x - q.x, o.y - q.y);
  // 이 층의 할 일을 고른다. 같은 층을 다시 만들면 같은 일이고, 정해진 차례가 없는 층은 바로 앞의 일과 겹치지 않는다
  function taskOf(f) {
    const R = G.run(), g = G.save().grave, was = R.task || {}, want = TASK[G.task()] ? G.task() : ''; if (was.f === f) return was.k;
    const ok = (k) => k !== 'run' || !(g && g.f === f); let k = want || (ok(TASKAT[f % 10]) ? TASKAT[f % 10] : 'sweep'); // 타락한 내가 기다리는 층은 태우지 않는다
    if (!k) { const l = Object.keys(TASK).filter((q) => q !== was.k && ok(q)); let n = Math.random() * l.reduce((s, q) => s + TASK[q].w, 0); k = l.find((q) => (n -= TASK[q].w) < 0) || l[0]; }
    R.task = { f, k }; return k;
  }
  // 한 점에서 d만큼 떼어 놓는다
  function aside(o, x, y, d) {
    const a = gapTo(o, { x, y }) > 1 ? at({ x, y }, o.x, o.y) : rnd(0, TAU);
    for (let i = 0; i < 14 && Math.hypot(o.x - x, o.y - y) < d; i++) { const q = a + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.45; o.x = clamp(x + Math.cos(q) * (d + 4), 70, W.w - 70); o.y = clamp(y + Math.sin(q) * (d + 4), 130, W.h - 120); }
  }
  // 그 자리의 기둥, 함정, 놓인 것을 치운다
  function room(q, r) {
    W.pil = W.pil.filter((p) => p.s === 'head' || gapTo(p, q) > r + p.r + 16); W.objs = W.objs.filter((o) => o.k !== 'urn' || gapTo(o, q) > r + 14);
    W.traps = W.traps.filter((t) => { if (trapGap(t, q) > r + 20) return true; if (t.head) W.pil.splice(W.pil.indexOf(t.head), 1); return false; });
    W.objs.forEach((o) => { if (o.k !== 'urn') aside(o, q.x, q.y, r + 62); }); W.en.forEach((e) => { if (!e.pack && e.k !== 'seal') aside(e, q.x, q.y, r + 130); });
  }
  function layTask(cells, done) {
    const T = TASK[W.task], caged = W.objs.some((o) => o.k === 'cage'), posts = cells.slice(0, 8).map((q, i) => ({ x: q.x, y: q.y, p: i + 1 }));
    if (W.task === 'sweep') { const [a, b] = RAID.at; if (!W.twin && !done && (W.f >= RAID.from || G.force() === 'raid') && (!LOUD.on || V.may('raid'))) W.raid = { at: G.force() === 'raid' ? 1 : Math.ceil(W.goal * rnd(a, b)), t: 0 }; return; }
    W.goal = 0;
    if (W.task === 'seal') {
      const l = posts.filter((q) => !caged || q.p > 1), s = [l.splice(Math.floor(Math.random() * l.length), 1)[0]]; W.seal = { n: done ? T.num : 0 }; if (done) return;
      while (s.length < T.num && l.length) { const far = (q) => Math.min(...s.map((o) => gapTo(o, q))); l.sort((a, b) => far(b) - far(a)); s.push(l.shift()); } // 서로 가장 먼 무리 셋을 고른다
      s.forEach((q) => { room(q, 34); const e = foe('seal', T.n, [], W.f, q.x, q.y, 0); e.pk = q.p; e.hx = e.hy = null; e.fl = 0; W.en.push(e); });
    }
    if (W.task === 'hold') {
      const shy2 = W.objs.filter((o) => o.k !== 'urn').concat(W.en.filter((e) => !e.pack)); let best = null, top = -1;
      for (let i = 0; i < 30; i++) { const q = { x: W.w / 2 + rnd(-100, 100), y: W.h * 0.46 + rnd(-110, 110) }, d = Math.min(260, ...shy2.map((o) => gapTo(o, q))); if (d > top) { top = d; best = q; } }
      W.hold = { x: best.x, y: best.y, r: T.r, t: done ? T.time : 0, on: done, w: done ? T.wave : 0, lit: 0 }; room(W.hold, T.r);
      const keep = posts.filter((q) => gapTo(q, W.hold) > T.r + 150 || (caged && q.p === 1)).slice(0, 5).map((q) => q.p); W.en = W.en.filter((e) => !e.pack || keep.includes(e.pack)); // 진 둘레는 비우고, 몰려올 것이 많으니 잠든 무리는 줄인다
    }
    if (W.task === 'run') { W.gate = { x: W.w / 2, y: 74 }; W.run = { y: W.h + 30, t: 0, on: false, c: 0, out: done ? 9 : 0 }; W.objs = W.objs.filter((o) => o.k !== 'altar' && o.k !== 'shop'); room({ x: W.w / 2, y: 120 }, 90); W.stairs.forEach((s) => { if (Math.abs(s.x - W.gate.x) < 70) s.y = 210; }); } // 가운데 계단이 문에 가리지 않게 내려놓는다
  }
  function taskStep(dt) {
    if (W.pen && W.pen.me) return; // 타락한 나와 싸우는 동안 층의 할 일은 멈춰 있다
    if (W.due > 0 && !W.pen && (W.due -= dt) <= 0) { W.due = 0; lord(); return; }
    if (W.raid) raidStep(dt); if (W.hold) holdStep(dt); if (W.run) runStep(dt);
  }
  // 봉인석: 밀리지도 얼지도 않는다. 부수면 둘레가 한꺼번에 휩쓸린다
  function sealStep(e, dt) { if (e.hx == null) { e.hx = e.x; e.hy = e.y; } e.x = e.hx; e.y = e.hy; e.kx = e.ky = e.stun = e.ice = e.bl = e.wind = 0; e.act = ''; if (e.flash > 0) e.flash -= dt; if (e.fl > 0) e.fl -= dt; }
  const rouse = (e, r) => W.en.forEach((o) => { if (!o.aw && o.pack && (o.pack === e.pk || gapTo(o, e) < r)) o.aw = true; });
  function chip(e, v, kind) {
    const crit = chance(st.crit), d = v * rnd(0.9, 1.1) * mult(e) * (crit ? st.cd : 1); if (!e.woke) { e.woke = true; rouse(e, 0); W.bolts.push({ k: 'bang', x: e.x, y: e.y - 78, t: 0, T: 0.6, col: '#d9b8ff' }); }
    e.hp -= d; e.flash = 0.06; hitNum(e, d, crit ? '#ffd0ff' : '#e2ccff', crit ? 22 : 16); burst(e.x, e.y - 16, '#b98aff', crit ? 9 : 4, 190); if (st.ls) heal(d * st.ls); G.snd('block');
    if (W.sparks < 7 && kind !== 'bolt') { W.sparks++; W.bolts.push({ k: 'star', x: e.x + rnd(-9, 9), y: e.y - 20 + rnd(-12, 12), r: crit ? 30 : 19, a: rnd(0, TAU), t: 0, T: 0.13, col: '#e2ccff' }); } if (e.hp <= 0) shatter(e); return true;
  }
  function shatter(e) {
    if (e.gone) return; e.gone = true; e.hp = 0; const q = W.seal, T = TASK.seal; q.n++; rouse(e, 260);
    for (let i = 0; i < 3; i++) W.bolts.push({ k: 'ring', x: e.x, y: e.y - 6, r: T.blast - i * 26, t: -i * 0.05, T: 0.55, col: i % 2 ? '#fff' : '#b98aff' }); burst(e.x, e.y - 20, '#c9a2ff', 40, 380); burst(e.x, e.y - 8, '#6d5f7a', 14, 220); splat(e.x, e.y, 16, 'rgba(46,22,82,.5)'); coins(e.x, e.y, 6); G.run().gold += Math.round((3 + W.f) * (1 + st.a.gold / 100)); txt(e.x, e.y - 74, `${q.n}/${T.num}`, '#e2ccff', 30);
    jolt(11); stop = Math.max(stop, 0.12); G.snd('shatter'); G.buzz([40, 30, 60]);
    W.en.slice().forEach((o) => { if (o === e || o.gone || o.k === 'seal' || (!o.aw && sp(o)) || gapTo(o, e) > T.blast + o.r) return; const a = at(e, o.x, o.y), v = o.max * (o.k === 'mob' ? 0.6 : 0.14); wake(o); o.kx += Math.cos(a) * 620 * 12 / o.r; o.ky += Math.sin(a) * 620 * 12 / o.r; o.hv = W.t + 0.45; o.hg = null; o.hp -= v; o.flash = 0.09; txt(o.x, o.y - o.r - 14, num(v), '#d9b8ff', 15); if (o.hp <= 0) kill(o); else stun(o, 0.8); });
    const l = W.en.filter((o) => o.k === 'seal' && !o.gone); if (l.length) l.reduce((m, o) => (gapTo(o, e) < gapTo(m, e) ? o : m)).fl = 2.4; else if (!W.lord) W.due = 1; // 다음 돌의 빛이 솟구친다. 셋 다 깨지면 파수꾼이 나온다
  }
  // 의식: 진 안에 서 있는 동안만 차오른다. 차오른 만큼씩 몰려오므로 밖에서 기다리면 더 오지 않는다
  function holdStep(dt) {
    const q = W.hold, T = TASK.hold; if (W.lord || q.t >= T.time || XG.on()) return; const inn = gapTo(P, q) < q.r + 4; q.lit = clamp(q.lit + (inn ? dt : -dt) * 4, 0, 1); if (!inn) return;
    if (!q.on && LOUD.on && !V.turn('wave')) return;
    if (!q.on) { q.on = true; W.bolts.push({ k: 'ring', x: q.x, y: q.y, r: q.r + 70, t: 0, T: 0.6, col: '#ff8a3a' }); burst(q.x, q.y, '#ff8a3a', 26, 300); jolt(8); G.snd('altar'); G.buzz([30, 30, 60]); }
    q.t = Math.min(T.time, q.t + dt); if (chance(30) && W.parts.length < 170) { const a = rnd(0, TAU), r = rnd(20, q.r); W.parts.push({ x: q.x + Math.cos(a) * r, y: q.y + Math.sin(a) * r, vx: 0, vy: -rnd(50, 130), t: 0, T: rnd(0.4, 0.8), col: '#ffb45a', z: rnd(2, 4) }); }
    if (q.w < T.wave && q.t >= q.w * T.time / T.wave + 0.25) horde(q, q.w++);
    if (q.t < T.time) return; // 다 찼다: 한꺼번에 터지며 졸개를 쓸어버린다
    for (let i = 0; i < 4; i++) W.bolts.push({ k: 'ring', x: q.x, y: q.y, r: 130 + i * 95, t: -i * 0.07, T: 0.75, col: i % 2 ? '#fff2c0' : '#ff8a3a' }); burst(q.x, q.y, '#ffce5a', 60, 520); jolt(15); stop = Math.max(stop, 0.16); G.snd('kill'); G.snd('bless'); G.buzz([60, 40, 120]);
    W.en.slice().forEach((o) => { if (o.k === 'mob' && o.aw && !o.gone && Math.abs(o.x - P.x) < 240 && Math.abs(o.y - P.y) < 430) { const a = at(q, o.x, o.y); o.kx = Math.cos(a) * 400; o.ky = Math.sin(a) * 400; kill(o); } }); W.zones = W.zones.filter((z) => !z.by.gone); W.due = 1.1;
  }
  // i번째로 몰려오는 무리. 뒤로 갈수록 고약한 짜임이 걸린다
  function horde(q, i) {
    const T = TASK.hold, u = i / T.wave, z = ZONES[W.zi], by = (t) => (z.m.find((v) => v[1] === t) || [])[0], l = SQUAD.filter((v) => v.from <= W.f && v.l.every(([t]) => by(t))), sq = l[Math.floor(clamp(rnd(u - 0.3, u + 0.3), 0, 0.999) * l.length)], a0 = rnd(0, TAU), side = i < 2 ? 2 : 3;
    let left = T.cap - W.en.filter((e) => e.aw && !e.gone && e.k !== 'seal').length, n = 0;
    const put = (e) => { const a = a0 + (n++ % side) * TAU / side + rnd(-0.5, 0.5); for (let j = 0; j < 6; j++) { const b = a + j * TAU / 6, r = rnd(225, 285); e.x = q.x + Math.cos(b) * r; e.y = q.y + Math.sin(b) * r; fit(e); if (gapTo(e, P) > 120) break; } e.aw = true; if (e.k === 'mob') e.stun = 0.55; else e.cd = 1.2; W.en.push(e); burst(e.x, e.y, '#ff5a3a', e.k === 'mob' ? 4 : 20, 150); };
    if (W.f > 2 && (i === T.wave - 1 || (W.f > 12 && i === T.wave / 2))) { const t = pick(sq.l)[0], tr = t === 'reg' || t === 'boom' ? '' : t, e = foe('elite', by(tr), tr ? [tr] : [], W.f, 0, 0, 0); empower(e, W.f > 20 ? 2 : 1); put(e); W.bolts.push({ k: 'ring', x: e.x, y: e.y, r: 90, t: 0, T: 0.5, col: '#ff5a3a' }); left--; }
    sq.l.forEach(([tr, lo, hi]) => { for (let j = Math.round(ri(lo, hi) * (0.75 + u * 0.5)); j > 0 && left > 0; j--, left--) { const e = foe('mob', by(tr), tr ? [tr] : [], W.f, 0, 0, 0); e.hp = e.max = e.max * 0.8; put(e); } }); G.snd('warn');
  }
  // 무너지는 길: 들어온 쪽에서 불길이 올라온다. 지나간 자리의 것은 모두 탄다
  const BLAZE = { k: 'trap', n: '무너지는 불길', atk: 0, tr: [] };
  function runStep(dt) {
    const q = W.run, T = TASK.run, [v0, v1] = T.v; if (q.out) { q.out += dt; return; } q.t += dt; if (P.y < 168 && !(P.ult && P.ult.w === 'sword')) return escape();
    if (q.t < T.wait) { if (q.t > T.wait - 1 && chance(20)) jolt(2.5); return; } if (!q.on) { q.on = true; G.snd('hell'); G.snd('flame'); jolt(11); G.buzz([60, 40, 100]); }
    q.y = Math.max(186, q.y - (v0 + (v1 - v0) * clamp((W.h - q.y) / (W.h - 186), 0, 1)) * (XG.on() ? 0 : dt)); if ((q.s = (q.s || 0) - dt) <= 0 && q.y - P.y < 260) { q.s = 1.1; G.snd('flame', { gain: 0.6 }); }
    const ash = (o, n) => { burst(o.x, o.y - 6, '#ff8a3a', n, 130); burst(o.x, o.y - 8, '#4a403c', n, 80); }, mine = G.run().mine || [];
    W.drops = W.drops.filter((o) => { if (o.y < q.y + 8 || o.t < 0.4 || mine.includes(o.it.id)) return true; ash(o, 7); G.snd('urn'); return false; }); W.orbs = W.orbs.filter((o) => o.y < q.y + 8); W.objs = W.objs.filter((o) => { if (o.y < q.y + 10) return true; if (!o.used) ash(o, 5); return false; });
    q.c -= dt; q.b = (q.b || 0) - dt; const bite = q.b <= 0; if (bite) q.b = 0.5; // c: 내가, b: 정예가 다시 데일 때까지
    W.en.slice().forEach((e) => { if (e.gone || e.y < q.y + 8 || e.hunt || e.k === 'mine') return; if (e.k !== 'elite') { e.gone = true; e.hp = 0; ash(e, 5); return; } if (bite) { const v = e.max * 0.12; e.aw = true; e.hp -= v; e.flash = 0.09; txt(e.x, e.y - e.r - 14, num(v), '#ffb45a', 15); if (e.hp <= 0) kill(e); } });
    if (P.y > q.y && q.c <= 0) { q.c = 0.5; hurt(st.hp * T.burn, BLAZE); burst(P.x, P.y, '#ff8a3a', 8, 170); }
  }
  function escape() {
    const q = W.run, g = W.gate; q.out = 0.001; W.lord = 2; W.zones = []; W.shots = []; cleared(); title('탈출', `마왕성 ${W.f}층`, '#ffe9a8'); slow = 0.7; jolt(9); G.snd('win'); G.buzz([40, 40, 90]);
    for (let i = 0; i < 4; i++) W.bolts.push({ k: 'ring', x: g.x, y: g.y, r: 110 + i * 90, t: -i * 0.07, T: 0.8, col: i % 2 ? '#fff' : '#ffe28a' }); burst(g.x, g.y + 10, '#ffe9a8', 50, 420); coins(g.x, g.y + 20, 10);
    W.en.forEach((e) => { if (!e.aw || e.gone) return; const a = at(g, e.x, e.y); e.kx += Math.cos(a) * 420; e.ky += Math.sin(a) * 420; stun(e, 1.6); }); // 문에서 쏟아진 빛에 눈이 먼다
    const l = G.gate(); l.sort((a, b) => a.r - b.r).forEach((it, i) => drop(it, g.x + (i - (l.length - 1) / 2) * 62, 196, null, 0.35 + i * 0.25, g)); refresh();
  }
  // 약탈대: 가까운 벽이 붉어지고 뿔피리가 울린 뒤 그쪽에서 들이친다. 자루를 멘 대장을 때맞춰 잡으면 자루가 내 것이다
  function raidStep(dt) {
    const q = W.raid, s0 = q.gone; if (s0 && s0.t < 0.7 && (s0.t += dt) >= 0.7) { const x = s0.x + s0.vx, y = s0.y + 20; burst(x, y, '#b4832f', 10, 150); burst(x, y, '#ffd666', 12, 220); }
    if (q.end) return; if (W.lord && !q.on) { q.end = true; return; } if (W.pen) return;
    if (!q.x) {
      if (W.got < q.at || (LOUD.on && !V.turn('raid'))) return; const s = [[P.x, 0], [W.w - P.x, Math.PI], [P.y, Math.PI / 2], [W.h - P.y, -Math.PI / 2]].reduce((a, b) => (b[0] < a[0] ? b : a)); q.a = s[1];
      q.x = s[1] === 0 ? 34 : s[1] === Math.PI ? W.w - 34 : clamp(P.x, 150, W.w - 150); q.y = s[1] === Math.PI / 2 ? 54 : s[1] === -Math.PI / 2 ? W.h - 34 : clamp(P.y, 170, W.h - 150); G.snd('horn'); G.buzz([60, 50, 60]); jolt(5); return;
    }
    q.t += dt; if (!q.on) { if (q.t >= RAID.warn) raid(q); return; }
    if (q.t < 2.6) q.l.forEach((e) => { if (e.gone || e.stun > 0 || e.act) return; const d = gapTo(e, P); if (d > 150) { const v = 165 * dt * SR.foe(); e.x += (P.x - e.x) / d * v; e.y += (P.y - e.y) / d * v; fit(e); } }); // 들이치는 기세
    const e = q.e; if (e.gone) { q.end = true; if (e.sack) { coins(e.x, e.y, 20); for (let i = 0; i < 2; i++) W.bolts.push({ k: 'ring', x: e.x, y: e.y, r: 70 + i * 50, t: -i * 0.07, T: 0.55, col: '#ffce5a' }); txt(e.x, e.y - 58, '약탈품', '#ffce5a', 24); } return; }
    if (q.t < RAID.time) return; q.end = true; e.sack = false; const f = P.x > e.x ? -1 : 1; q.gone = { x: e.x + f * 12, y: e.y - 14, vx: f * 210, t: 0 }; G.snd('coins', { gain: 0.5 }); // 자루를 멀리 던져 버린다
  }
  function raid(q) {
    const z = ZONES[W.zi], plain = z.m.find((v) => v[1] === ''), fast = z.m.filter((v) => v[1] === 'vam' || v[1] === 'eva'), ux = Math.cos(q.a), uy = Math.sin(q.a); q.on = true; q.t = 0; q.l = [];
    const put = (e, i) => { const s = ((i + 1) >> 1) * (i % 2 ? 1 : -1) * 21, b = 14 + (i % 3) * 20; e.x = q.x - uy * s + ux * b; e.y = q.y + ux * s + uy * b; fit(e); e.aw = e.raid = true; if (e.k === 'mob') e.stun = 0.25; else e.cd = 0.9; q.l.push(e); W.en.push(e); burst(e.x, e.y, '#ff5a3a', 4, 160); };
    const e = q.e = foe('elite', RAID.n[W.zi], [], W.f, 0, 0, 0), m = pick(RAID.mods); e.mod = [m]; e.mT = 1.6; e.n = MODS[m] + ' ' + e.n; if (m === 'haste') { e.spd *= 1.5; e.every *= 0.65; } if (ELITE.on) EP.wear(e, [m], true); e.sack = true; put(e, 0);
    for (let i = 1, n = ri(...RAID.num); i <= n; i++) { const v = i % 3 ? plain : pick(fast); put(foe('mob', v[0], v[1] ? [v[1]] : [], W.f, 0, 0, 0), i); } W.bolts.push({ k: 'ring', x: q.x, y: q.y, r: 170, t: 0, T: 0.5, col: '#ff4a2a' }); jolt(7); G.snd('leap');
  }
  // 저절로 사냥할 때 할 일을 따라간다. 따로 할 것이 없으면 null
  function taskMove(awake, dist, best) {
    if (W.lord || W.pen) return null;
    if (W.seal) { if (awake && W.en.some((e) => e.aw && !e.gone && e.k !== 'seal' && dist(e) < 190)) return null; if (!awake && W.drops.some((q) => !q.far && dist(q) < 420 && G.canPick(q.it))) return null; const s = best(W.en.filter((e) => e.k === 'seal' && !e.gone)); return s ? go(s, Math.min(reach() * 0.6, 120) + s.r) : null; }
    if (W.hold) {
      const q = W.hold, d = dist(q); if (q.t >= TASK.hold.time) return null; if (!q.on) return awake || W.drops.some((o) => !o.far && dist(o) < 420 && G.canPick(o.it)) ? null : go(q, 30); if (d > q.r - 14) return go(q, q.r * 0.3);
      const t = best(foes().filter((e) => e.aw && gapTo(e, q) < q.r + reach() * 0.7)); if (!t) return d > 24 ? go(q, 18) : [0, 0]; const v = go(t, Math.min(reach() * 0.75, 162) + t.r); return Math.hypot(P.x + v[0] * 20 - q.x, P.y + v[1] * 20 - q.y) > q.r - 18 ? go(q, 14) : v;
    }
    if (W.run) { const gap = W.run.y - P.y, d = gap > 130 ? best(W.drops.filter((o) => !o.far && o.t > 0.4 && o.y < W.run.y - 90 && dist(o) < (gap > 260 ? 180 : 70) && G.canPick(o.it))) : null; if (d) return go(d, 4); if (gap > 420 && W.en.some((e) => e.aw && !e.gone && dist(e) < 130)) return null; return go(W.gate, 4); }
    return null;
  }

  /* ---------- 파수꾼 둘 ---------- */
  const mate = (e) => (W.twin ? W.en.find((o) => o !== e && o.lord && !o.gone && o.hp > 0) : null); // 살아 있는 짝
  function twins() {
    const l = LORDS[W.zi], L = l[Math.min(2, Math.floor(((W.f - 1) % 10) / 3))], M = pick(l.filter((q) => q !== L)), b = base(W.f), a0 = at(P, W.w / 2, W.h / 2), hp = b.hp * (15 + Math.min(9, W.f * 3)) * TWIN.hp;
    const two = [L, M].map((q, i) => { const a = a0 + (i ? 0.7 : -0.7), e = foe('elite', q.n, [], W.f, P.x + Math.cos(a) * 170, P.y + Math.sin(a) * 170, 0); Object.assign(e, { lord: true, look: q.b, col: q.c, pats: q.p, aw: true, r: 25, spd: W.rage ? 74 * ODD.fast : 74, every: 1.7, range: 16, stun: 1.15, pt: 0.35, cd: 1.5, h0: W.hits, hp, max: hp, atk: b.atk * 1.45 }); W.en.push(e); return e; });
    document.body.classList.add('bs');
    W.lord = 1; W.who = null; const e = two.find((q) => q.pats.includes('rush')) || two[0]; penUp(e, L.c); two.forEach((q) => { fit(q); for (let i = 0; i < 2; i++) W.bolts.push({ k: 'ring', x: q.x, y: q.y, r: 100 + i * 80, t: -i * 0.1, T: 0.7, col: q.col }); burst(q.x, q.y, q.col, 24, 280); });
    title(`${G.jo(L.n, '과', '와')} ${M.n}`, '파수꾼 둘', '#ff5a4a'); W.sayT = -9; say(pick([L, M]).s, 2.6); stop = Math.max(stop, 0.3); jolt(9); G.snd('boss'); G.buzz([60, 40, 60]);
  }
  // 둘은 번갈아 큰 기술을 쓴다. 짝이 쓰는 동안에는 곁에서 짧게 찌르기만 한다
  const busy = (e) => (!!e.act && e.act !== 'hit' && !e.jab) || W.later.some((q) => q.e === e) || W.zones.some((z) => z.by === e && z.dmg);
  function myTurn(e) { const m = mate(e); if (!m) return true; if (busy(m)) { e.pt = 0.55; return false; } if (W.who === e || !W.who || m.stun > 0) { W.who = m; return true; } e.pt = 0; return false; }
  function jab(e, d, dx, dy) { if (d > 150 || !busy(mate(e))) { e.cd = 0.15; return false; } e.jab = true; e.again = 0; return lineUp(e, dx, dy, TWIN.jab, { len: 112, v: 520, dm: 0.75 }); }
  function alone(e) { // 하나가 쓰러지면 남은 하나가 그 자리에서 격노한다
    const m = mate(e); m.alone = true; W.who = null; W.later = W.later.filter((q) => q.e !== e); W.zones = W.zones.filter((z) => z.by !== e); W.shots = W.shots.filter((s) => s.by !== e); W.pen.col = m.col; title(e.n, '처치', '#ffce5a'); W.sayT = -9; say(LEFT[m.n], 2.6); slow = Math.max(slow, 0.5); jolt(8);
    for (let i = 0; i < 3; i++) W.bolts.push({ k: 'ring', x: e.x, y: e.y, r: 80 + i * 60, t: -i * 0.08, T: 0.7, col: i ? '#ffce5a' : e.col });
  }

  /* ---------- 한 걸음 ---------- */
  function autoMove() {
    // 손을 떼고 있으면 알아서 사냥한다. 잠든 타락자와 상자는 건드리지 않는다
    const R = G.run(), dist = (o) => Math.hypot(o.x - P.x, o.y - P.y), prey = W.en.filter((e) => (e.aw || e.k === 'mob' || e.k === 'elite' || e.k === 'boss') && (!W.pen || within(e)));
    const awake = prey.some((e) => e.aw && e.k !== 'seal'), low = R.hp < st.hp * 0.35, aside = SR.is('guard') ? null : flee() || shy(); if (aside && !P.ult) return aside; const led = W.pen && W.pen.me ? null : rite('auto'); if (led) return led;
    if ((R.ult || 0) >= 100) { const nr = foes().filter((e) => e.aw && dist(e) < 200 + e.r); if (nr.length >= 8 || nr.some((e) => e.k === 'boss' || e.lord || e.hunt || e.k === 'ghost' || e.k === 'mine')) ult(); }
    if (P.sk <= 0) { const nr = foes().filter((e) => dist(e) < 100 + e.r); if (nr.length >= 3 || nr.some((e) => e.k !== 'mob')) skill(); }
    bkAuto(dist);
    const best = (a) => a.reduce((m, o) => (!m || dist(o) < dist(m) ? o : m), null);
    const orb = best(W.pen ? W.orbs.filter((o) => Math.hypot(o.x - W.pen.x, o.y - W.pen.y) < W.pen.r + 40) : W.orbs); if (orb && !st.u.hunger && R.hp < st.hp * (awake ? 0.5 : 0.95) && dist(orb) < (awake ? 260 : 900)) return go(orb, 4);
    const lure = EP.auto(); if (lure) return lure; const sr = SR.auto(awake, dist, prey); if (sr) return sr;
    const led2 = !W.pen && land('auto', awake); if (led2) return led2;
    const xa = XG.auto(best); if (xa) return xa;
    const job = taskMove(awake, dist, best); if (job) return job;
    if (!awake) {
      const sp = W.objs.find((o) => o.k === 'spring' && !o.used); if (sp && R.hp < st.hp * (sp.full ? 0.96 : 0.65)) return go(sp, 6); if (W.boxD) return go(W.boxD, 8);
      const d = best(W.drops.filter((q) => !q.far && G.canPick(q.it))); if (d) return go(d, 4);
      const sh = best(W.objs.filter((o) => o.k === 'shrine' && !o.used)); if (sh && !SHRINES.on && dist(sh) < 420) return go(sh, 6);
      if (low) return go(best(W.stairs.concat(W.portal)), 14);
      const cg = W.objs.find((o) => o.k === 'cage' && !o.used); if (cg && dist(cg) < 460) return go(cg, 30);
    }
    const kg = W.kegs.length ? kegAim(240) : null; if (kg) return go(kg, Math.min(reach() * 0.75, 162) + kg.r);
    const am = artMove(prey, awake); if (am) return am;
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
    if (LOUD.on && XG.on()) V.began(); // 귀환문이 서 있는 동안과 그 뒤 잠깐은 다른 것이 덮쳐 오지 않는다
    if (XG.step(dt)) return;
    if (W.hT > 0 && !P.dead && (W.hT -= dt) <= 0) { if (LOUD.on && !V.turn('hound')) W.hT = 0.3; else hound(); } boxStep(dt);
    if (W.dawn) W.dawn += dt;
    if (W.land && !P.dead) landStep(dt);
    if (!P.dead) { hellStep(dt); taskStep(dt); }
    if (P.dead) { P.dead += dt; if (P.dead > 1.5) { G.onDie(); return; } } else {
      let mx = 0, my = 0; const k = inp.keys;
      if (inp.on) { const dx = inp.x - inp.sx, dy = inp.y - inp.sy, d = Math.hypot(dx, dy); if (d > 7) { mx = dx / d; my = dy / d; } inp.idle = 0; }
      if (k.l || k.r || k.u || k.d) { mx = (k.r ? 1 : 0) - (k.l ? 1 : 0); my = (k.d ? 1 : 0) - (k.u ? 1 : 0); const m = Math.hypot(mx, my) || 1; mx /= m; my /= m; inp.idle = 0; }
      inp.idle += dt; if (inp.idle > 0.7 && !W.objs.some((o) => o.k === 'altar' && o.h > 0)) [mx, my] = autoMove();
      const xl = XG.lead(); if (xl) [mx, my] = xl;
      if (P.ult && P.ult.w === 'sword') mx = my = 0;
      if (P.rc > 0) P.rc -= dt; if (P.roll) { const q = P.roll, v = ROLL.v * (0.55 + 0.9 * q.t / ROLL.t); mx = my = 0; P.x += Math.cos(q.a) * v * dt; P.y += Math.sin(q.a) * v * dt; if ((q.t -= dt) <= 0) P.roll = null; }
      P.inv = Math.max(0, P.inv - dt); P.x += P.kx * dt; P.y += P.ky * dt; P.kx *= Math.max(0, 1 - 9 * dt); P.ky *= Math.max(0, 1 - 9 * dt); P.vx = P.vy = 0;
      P.mv = !!(mx || my); if (P.mv) { const v = 165 * (1 + (quick() - 1) * 0.6) * (wt() === 'dagger' ? ART.dagger[2].v : 1) * SR.run(); P.vx = mx * v; P.vy = my * v; P.x += mx * v * dt; P.y += my * v * dt; P.ph += dt * 13; if (P.sw < 0.4) P.a = Math.atan2(my, mx); }
      fit(P);
      if (P.flash > 0) P.flash -= dt;
      P.sw = Math.max(0, P.sw - dt * Math.max(4.5, st.aps * 2) * (P.fin ? 0.75 : 1));
      P.cd -= dt * (st.u.lantern && R.hp <= st.hp * 0.4 ? 1.7 : 1);
      artStep(dt); bkStep(dt);
      gearStep(dt);
      SR.step(dt);
      if (P.cd <= 0 && !P.dash && !P.roll && P.spin <= 0 && !P.ult && !P.dead) {
        const t = (inp.idle > 0.7 && W.kegs.length && kegAim(reach())) || aim(reach());
        if (t) { P.cd = 1 / (st.aps * 1.7 * quick() * artV() * ((fm() && form.rate) || 1) * SR.hit()); swing(t); }
      }
      if (st.a.shield) { P.shT += dt; if (P.shT > 8 && P.sh < shieldOwn()) { P.sh = shieldOwn(); P.shT = 0; } }
      if (P.psn) { P.psnT -= dt; if (P.psnT <= 0) { P.psnT = 1; const n = P.psn--; hurt(P.psnBy.atk * 0.12 * n, P.psnBy, true); } }
    }
    hitStep(dt);
    if (W.pen) W.pen.t += dt; W.tkT -= dt; W.tk = W.en.filter((e) => e.k === 'mob' && e.act && e.act !== 'hit' && e.wind > 0).length;
    W.en.slice().forEach((e) => { if (!e.gone) foeStep(e, dt * SR.foe()); }); if (W.traps.length) trapStep(dt); W.en = W.en.filter((e) => !e.gone); lateStep(dt * SR.foe());
    EP.tick(dt);
    dogStep(dt); folkStep(dt);
    const sh = W.shots, keep = sh.filter((s) => {
      if (W.shots !== sh) return false; // 맞는 사이에 보스가 쓰러져 다 비워졌다
      const d2 = dt * SR.foe(); s.t += d2; s.x += s.vx * d2; s.y += s.vy * d2;
      if (Math.hypot(s.x - P.x, s.y - P.y) < s.r + P.r && !P.dead) { hitMe(s.by, s.dmg); burst(s.x, s.y, s.col, 5); return false; }
      return s.t < 4 && s.x > 14 && s.y > 26 && s.x < W.w - 14 && s.y < W.h - 14 && !W.pil.some((p) => Math.hypot(p.x - s.x, p.y - s.y) < p.r);
    }); if (W.shots === sh) W.shots = keep;
    const boom = []; W.zones = W.zones.filter((z) => { z.t += z.blow && !z.own ? dt : dt * SR.foe(); if (z.own && (z.by.gone || z.by.stun > 0)) return false; if (z.fol) { z.x = z.by.x; z.y = z.by.y; } if (z.hom && z.t < z.T - z.hom && !P.dead) { const k = Math.min(1, 7 * dt); z.x += (P.x - z.x) * k; z.y += (P.y - z.y) * k; } if (z.dmg && z.t > z.T - 0.28 && !z.near && !P.dead && covers(z, P.x, P.y, P.r)) z.near = true; if (z.t < z.T) return true; if (z.near && !covers(z, P.x, P.y, P.r)) { if (z.miss) z.miss(z); graze(z.by); } boom.push(z); return false; }); // own: 쓰던 적이 쓰러지거나 기절하면 사라진다, fol: 그 적을 따라다닌다, hom: 터지기 몇 초 전까지 나를 따라온다, end: 터질 때 할 일
    W.pools = W.pools.filter((q) => { q.t += dt; q.c -= dt; if (q.c <= 0 && !P.dead && Math.hypot(q.x - P.x, q.y - P.y) < q.r) { q.c = 0.5; hurt(q.dmg, q.by, true); } return q.t < (q.T || 7) && !q.by.gone; });
    boom.forEach((z) => {
      if (z.miss && P.roll && covers(z, P.x, P.y, P.r)) z.miss(z); if (z.end) z.end();
      if (z.k === 'p' || z.k === 'w' || z.k === 'f') { if (z.fx) z.fx(z); else { if (z.k !== 'f') W.bolts.push({ k: 'shape', z, t: 0, T: 0.26, col: '#ffb27a' }); shake = Math.max(shake, 6); G.snd('hit'); } if (!P.dead && z.dmg && covers(z, P.x, P.y, P.r)) hitMe(z.by, z.dmg); return; }
      if (z.k === 'd') { z.safe.forEach((s) => W.bolts.push({ k: 'ring', x: s.x, y: s.y, r: s.r + 20, t: 0, T: 0.4, col: '#ffe28a' })); shake = Math.max(shake, 7); G.snd('kill'); W.bolts.push({ k: 'night', x: z.x, y: z.y, r: z.r, safe: z.safe, t: 0, T: 0.3, col: '#000' }); if (!P.dead && covers(z, P.x, P.y, P.r)) hitMe(z.by, z.dmg); return; }
      if (z.slit) { const A = pen(), u = Math.cos(z.a), v = Math.sin(z.a), k = (A.x - z.x) * u + (A.y - z.y) * v, L = W.pen ? A.r : 470; W.bolts.push({ k: 'cut', x: z.x + u * (k - L), y: z.y + v * (k - L), x2: z.x + u * (k + L), y2: z.y + v * (k + L), t: 0, T: 0.34, col: '#dff0ff' }); if (z.slit === 1) { G.snd('kill'); shake = Math.max(shake, 8); } if (!P.dead && covers(z, P.x, P.y, P.r)) hitMe(z.by, z.dmg); return; }
      if (z.blow) { // 터지는 악마: 곁의 악마도 휩쓸리고, 그 가운데 터지는 것이 있으면 잇달아 터진다
        const n = z.blow; W.chain = n; tap(z.x, z.y, z.r); if (n > 3) shout('연쇄 폭발', n, n, '#ffb04a', z.y); else if (n > 1) txt(z.x, z.y - 34, `연쇄 폭발 ${n}`, '#ffb04a', Math.min(30, 17 + n * 1.5)); G.snd('blow'); splat(z.x, z.y, 7, 'rgba(70,42,16,.5)');
        W.en.slice().forEach((o) => { if (o.gone || o === z.by || o.hp <= 0 || (!o.aw && sp(o)) || (W.pen && !within(o)) || Math.hypot(o.x - z.x, o.y - z.y) > z.r + o.r * 0.6) return; const v = o.max * (o.k === 'mob' ? 0.65 : o.lord || o.k === 'boss' ? 0.03 : 0.12), q = at(z, o.x, o.y); wake(o); o.hp = Math.max(o.hp - v, least(o)); o.flash = 0.09; o.kx += Math.cos(q) * 260 * 12 / o.r; o.ky += Math.sin(q) * 260 * 12 / o.r; o.hv = W.t + 0.45; o.hg = null; txt(o.x, o.y - o.r - 14, num(v), '#ffb45a', 15); if (o.hp <= 0) kill(o); }); W.chain = 0;
      }
      if (z.spike) for (let i = 0; i < 12; i++) { const q = i * TAU / 12 + 0.2; W.bolts.push({ k: 'cut', x: z.x + Math.cos(q) * 10, y: z.y - 6 + Math.sin(q) * 10, x2: z.x + Math.cos(q) * z.r, y2: z.y - 6 + Math.sin(q) * z.r, t: 0, T: 0.22, col: '#e6ddc8' }); }
      if (z.k === 'q') { for (let i = 0; i < 3; i++) burst(z.x + rnd(-30, 30), z.y + rnd(-30, 30), '#ff7a3a', 2, 150); W.bolts.push({ k: 'tile', x: z.x, y: z.y, r: z.s, t: 0, T: 0.22, col: '#ff8a4a' }); shake = Math.max(shake, 4); if (!P.dead && covers(z, P.x, P.y, P.r)) hitMe(z.by, z.dmg); return; }
      if (z.cut) { const q = z.cut; W.bolts.push({ k: 'cut', x: q[0], y: q[1], x2: q[2], y2: q[3], t: 0, T: 0.34, col: '#ff8a4a' }); shake = Math.max(shake, 7); G.snd('kill'); if (!P.dead && covers(z, P.x, P.y, P.r)) hitMe(z.by, z.dmg); return; }
      if (z.k === 'l' && z.dmg) { const vx = P.x - z.x, vy = P.y - z.y, al = vx * Math.cos(z.a) + vy * Math.sin(z.a), sd = Math.abs(vy * Math.cos(z.a) - vx * Math.sin(z.a)); for (let i = 1; i < 9; i++) burst(z.x + Math.cos(z.a) * i * z.len / 9, z.y + Math.sin(z.a) * i * z.len / 9, '#ff7a3a', 3, 160); shake = Math.max(shake, 6); if (!P.dead && al > 0 && al < z.len && sd < z.wd + P.r * 0.4) hitMe(z.by, z.dmg); } if (z.k === 'r') { const r = (z.r1 + z.r2) / 2, d2 = Math.hypot(z.x - P.x, z.y - P.y); W.bolts.push({ k: 'ring', x: z.x, y: z.y, r: z.r2, t: 0, T: 0.3, col: '#ff7a3a' }); for (let i = 0; i < 16; i++) { const q = i * TAU / 16; burst(z.x + Math.cos(q) * r, z.y + Math.sin(q) * r, '#ff7a3a', 3, 170); } shake = Math.max(shake, 7); G.snd('hit'); if (!P.dead && d2 > z.r1 - P.r * 0.3 && d2 < z.r2 + P.r * 0.3) hitMe(z.by, z.dmg); return; } if (z.k !== 'c') return; if (z.zap) { W.bolts.push({ k: 'bolt', x: z.x + rnd(-30, 30), y: z.y - 230, x2: z.x, y2: z.y, t: 0, T: 0.2, col: '#ffd84a' }); G.snd('bolt'); } if (z.burn) W.pools.push({ x: z.x, y: z.y, r: z.r * 0.82, t: 0, T: z.burn, c: 0.3, dmg: z.dmg * 0.24, by: z.by, ember: true }); if (z.pool) W.pools.push({ x: z.x, y: z.y, r: z.r, t: 0, c: 0.4, dmg: z.dmg * (z.lob ? 0.28 : 0.35), by: z.by, T: z.lob ? z.pool : 7, acid: z.lob ? SPIT[W.zi] : '' }); W.bolts.push({ k: 'ring', x: z.x, y: z.y, r: z.r, t: 0, T: 0.25, col: '#ff7a3a' }); burst(z.x, z.y, '#ff7a3a', 12, 220); shake = Math.max(shake, 4); if (!P.dead && Math.hypot(z.x - P.x, z.y - P.y) < z.r + P.r * 0.5) hitMe(z.by, z.dmg); });
    W.drops = W.drops.filter((q) => {
      q.t += dt; q.wait -= dt; if (q.pop && q.t >= 0) popped(q); const d = Math.hypot(q.x - P.x, q.y - P.y);
      if (q.far && d > 60) q.far = false;
      if (P.dead || q.wait > 0 || q.far || d > (G.toBack(q.it) ? SWAP.near : 26) || !G.canPick(q.it)) { if (d < 26 && !q.told && !P.dead && q.wait <= 0 && !q.far) { q.told = true; G.toast('가방이 가득 찼습니다'); } if (d > 60) q.told = false; return true; }
      q.took = true; const sold = G.onPick(q.it); if (sold) txt(P.x, P.y - 40, '+' + num(Math.abs(sold)) + ' 골드', '#ffce5a', 13); G.snd(sold > 0 ? 'coin' : 'take'); return false;
    });
    W.orbs = W.orbs.filter((o) => { o.t += dt; const d = Math.hypot(o.x - P.x, o.y - P.y); if (P.dead) return true; if (d < 80 && R.hp < st.hp && !st.u.hunger) { o.x += (P.x - o.x) * 6 * dt; o.y += (P.y - o.y) * 6 * dt; if (d < 18) { const v = st.hp * 0.15 * (1 + st.a.pot / 100); heal(v); txt(P.x, P.y - 34, '+' + num(v), '#8fe08a', 14); return false; } } return true; });
    if (!P.dead) smash(P.x, P.y, 14);
    W.objs.forEach((o) => {
      if (P.ult && P.ult.w === 'sword') return; // 난무로 적 사이를 옮겨 다니는 것은 걸어간 것이 아니다
      if (o.k === 'keg') return;
      if (o.k === 'shop') { const d = Math.hypot(o.x - P.x, o.y - P.y); if (d > 72) o.met = false; else if (d < 42 && !o.met && !P.dead && !W.pen && inp.idle < 1.5) { o.met = true; G.onShop(o); } return; } // 직접 걸어왔을 때만 말을 건다
      if (o.k === 'anvil') { const d = Math.hypot(o.x - P.x, o.y - P.y); if (d > 76) o.met = false; else if (d < 46 && !o.met && !o.used && !P.dead && !W.pen && inp.idle < 1.5) { o.met = true; G.onAnvil(o); } return; }
      if (o.k === 'altar') { // 직접 걸어와서 서 있을 때만 바친다. 저절로 사냥하다 지나가는 것은 세지 않는다
        if (o.used || P.dead) return; o.h = Math.hypot(o.x - P.x, o.y - P.y) < 30 && inp.idle < 1.5 ? o.h + dt : 0; if (o.h < 0.8) return;
        o.used = true; o.h = 0; const v = R.hp / 2; R.hp = Math.max(1, v); P.flash = 0.2; txt(P.x, P.y - 34, '-' + num(v), '#ff5a4a', 20); txt(P.x, P.y - 62, '전리품 ' + G.bless(), '#ffce5a', 24); burst(o.x, o.y - 12, '#c8221a', 34, 260); W.bolts.push({ k: 'ring', x: o.x, y: o.y, r: 110, t: 0, T: 0.5, col: '#ff3a2a' }); shake = 8; G.snd('altar'); G.buzz([40, 30, 80]); return;
      }
      if (o.k === 'cage') { // 지키는 악마를 치우고 곁에 1초 서 있으면 열린다
        if (o.used || P.dead) return; const d = Math.hypot(o.x - P.x, o.y - P.y); if (d > 52) { o.h = 0; return; } if (W.en.some((e) => e.aw && Math.hypot(e.x - o.x, e.y - o.y) < 130)) return;
        if ((o.h += dt) < 1) return; o.used = true; G.onFree(o.who); folkIn(o.x, o.y + 20); F.say = 3.6; title('구출', FOLK[o.who].n, '#9fe8ff'); W.bolts.push({ k: 'ring', x: o.x, y: o.y, r: 90, t: 0, T: 0.5, col: '#9fe8ff' }); burst(o.x, o.y - 16, '#8a8478', 16, 190); shake = 5; G.snd('chest'); G.snd('bless'); G.buzz([30, 40, 60]); return;
      }
      if (o.k === 'shrine' && SHRINES.on) return SR.touch(o, dt);
      if (o.k === 'urn' || o.used || P.dead || Math.hypot(o.x - P.x, o.y - P.y) > 30) return;
      if (o.k === 'shrine') { o.used = true; buff = { k: o.s, t: 20, c: 0 }; const q = SHRINE[o.s]; W.bolts.push({ k: 'ring', x: o.x, y: o.y, r: 110, t: 0, T: 0.5, col: q[1] }); txt(P.x, P.y - 54, q[0], q[1], 24); G.snd('bless'); G.buzz(30); return; }
      if (o.k === 'spring') { if (R.hp >= st.hp * 0.97) return; o.used = true; const v = o.full ? st.hp - R.hp : st.hp * 0.45; heal(v); txt(P.x, P.y - 40, '+' + num(v), '#8fe08a', 22); if (o.full) { P.psn = 0; W.bolts.push({ k: 'ring', x: o.x, y: o.y, r: 90, t: 0, T: 0.5, col: '#8fe08a' }); burst(o.x, o.y - 8, '#8fd8ff', 22, 190); } G.snd('good'); } else {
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
    EP.age(dt); if (LOUD.on) V.step(dt);
    W.nums = W.nums.filter((n) => (n.t += dt) < (n.T || 0.75)); if (W.shout && (W.shout.t += dt) > W.shout.T) W.shout = null;
    W.parts = W.parts.filter((p) => { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 1 - 4 * dt; p.vy *= 1 - 4 * dt; return p.t < p.T; });
    W.bolts = W.bolts.filter((b) => (b.t += dt) < b.T);
    W.dead = W.dead.filter((q) => { if (q.fl) return q.t < q.T; q.t += dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 1 - 2.6 * dt; q.vy *= 1 - 2.6 * dt; q.r += q.vr * dt; return q.t < q.T; });
    if (W.ban && (W.ban.t += dt) > W.ban.T) W.ban = null;
    { const B = W.cine || P.dead ? null : W.en.find((e) => e.k === 'boss' && e.aw && e.hp > 0), to = B ? clamp(B.y - 92 - (P.y - vh * 0.47) - topY - 40, -vh * 0.16, 0) : 0; W.lean = (W.lean || 0) + (to - (W.lean || 0)) * Math.min(1, dt * 2.6); } // 보스가 위쪽 막대에 가리면 화면이 그만큼 위를 본다
    findStep(dt); XG.fx(dt);
    if (W.soon > 0 && !W.ban && (W.soon -= dt) <= 0) { title(W.f < ZONES.length * 10 ? ZONES[W.zi + 1].n : `${W.f + 1}층`, `개방  ${W.f + 1}층부터 입장`, '#ffce5a'); W.ban.way = true; G.snd('good'); G.buzz(40); }
    if (W.wrath > (G.run().wk || 0) && !W.rest && !W.ban && !W.cine && !W.boxJ && !P.dead && (W.wrT += dt) > 0.3) { G.run().wk = W.wrath; title(WRATH[W.wrath - 1][1], `적 +${Math.round(LOOT.danger * 100 * G.run().streak)}%`, '#ff4a3a'); if (!calm) shake = Math.max(shake, 9); G.snd('rage'); G.buzz([40, 40, 80]); } // 한 탐험에 한 번씩
    boxRise(dt);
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
    c.save(); c.translate(x, y); c.scale(s, s); if (!o.air) el(0, 9, 12, 5, 'rgba(0,0,0,.4)'); // air: 그림자와 빛 없이 몸만(loud.js 의 테)
    c.save(); c.translate(0, -b);
    if (o.cape) { c.fillStyle = C(o.cape); c.beginPath(); c.moveTo(-5 * fx2, -15); c.quadraticCurveTo(-17 * fx2, -4, (-13 - lg * 0.6) * fx2, 8); c.lineTo(3 * fx2, 6); c.fill(); }
    if (o.bk) bkFig(o.bk, fx2, C);
    const wp = () => {
      if (!o.w) return; c.save(); const p = 1 - o.sw; // 0 → 1
      let ang = o.a, ox = 0;
      if (o.sw > 0) { if (o.w === 'dagger' || o.w === 'spear') ox = Math.sin(p * Math.PI) * 12; else if (o.w === 'bow' || o.w === 'staff') ox = -o.sw * 4; else if (o.w === 'axe') ang += (p * TAU) * o.side; else if (o.w === 'mace') ang += (-1.5 + Math.min(1, p * 2.2) * 1.6) * fx2; else ang += (-1.3 + Math.min(1, p * 1.8) * 2.6) * o.side; } else ang = o.rest != null ? o.rest : fx2 > 0 ? -0.75 : Math.PI + 0.75;
      const gx = Math.cos(ang) * (9 + ox), gy = -7 + Math.sin(ang) * (7 + ox); c.strokeStyle = C(o.pad || o.body); c.lineCap = 'round'; c.lineWidth = 4.2; c.beginPath(); c.moveTo(Math.cos(ang) * 5, -11); c.lineTo(gx, gy); c.stroke(); // 팔
      c.translate(gx, gy); c.rotate(ang); if (o.glow) [[24, 20], [17, 14], [10, 8]].forEach(([q, r]) => el(22, 0, q, r, o.glow)); if (o.air) drawHeld(c, o.w, C(o.wc)); else blade(o.w, C(o.wc)); el(0.6, 0, 3, 3, C(o.hand || o.skin)); c.restore();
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
  function heroLook(eq) { return { body: eq.a ? ['#57524c', '#46604a', '#42557c', '#5d467a', '#8a6230'][eq.a.r] : '#4d3a30', pad: eq.a ? ['#7d776e', '#64856a', '#6480b4', '#8667ac', '#c08a3c'][eq.a.r] : '#5f4a3c', skin: '#c49a7a', hood: '#3b2723', helm: eq.h ? ['#7d786f', '#5f8a62', '#6080b8', '#8c68b4', '#c48a36'][eq.h.r] : '', cape: '#7a1c16', hand: eq.g ? ['#8f887e', '#6f9676', '#6f90c8', '#9676c0', '#d09a46'][eq.g.r] : '', w: (eq.w && eq.w.t) || 'sword', wc: eq.w ? ['#c9c5bd', '#bfe8bb', '#b5d0ff', '#e0c2ff', '#ffce7a'][eq.w.r] : '#c9c5bd', bk: bkOf(eq) }; }
  // 졸개는 한 층에 백 마리가 넘고 같은 모습이 많아서, 걸음마다 한 번 그려 둔 그림을 찍는다. 때리거나 터지려는 순간과 정예부터는 그때그때 그린다
  const shelf = new Map(), desk = document.createElement('canvas'), dg = desk.getContext('2d', { willReadFrequently: true }); let shelfK = '';
  // 빛깔이 물든 적(e.tint). 그때그때 그리는 것은 다른 종이에 그려 물들인 뒤 옮긴다. 발밑의 그림자에는 안 묻힌다
  let pot = null, pg = null;
  function dyed(e) {
    if (e.flash > 0) return sketch(e); if (!pot) { pot = document.createElement('canvas'); pg = pot.getContext('2d'); }
    const z = Math.min(2, dpr * sc), s = e.r / 12, rx = Math.ceil(s * 62), ry = Math.ceil(s * 66), h = ry + Math.ceil(s * 20), old = c, x = e.x, y = e.y; const w2 = Math.ceil(rx * 2 * z), h2 = Math.ceil(h * z); if (pot.width < w2 || pot.height < h2) { pot.width = Math.max(pot.width, w2); pot.height = Math.max(pot.height, h2); } pg.setTransform(1, 0, 0, 1, 0, 0); pg.globalCompositeOperation = 'source-over'; pg.clearRect(0, 0, w2, h2); pg.setTransform(z, 0, 0, z, 0, 0); c = pg; pg.save(); e.x = rx; e.y = ry; sketch(e); pg.restore(); c = old; e.x = x; e.y = y;
    pg.globalAlpha = 1; pg.globalCompositeOperation = 'source-atop'; pg.fillStyle = e.tint; pg.fillRect(0, 0, rx * 2, ry + 5 * s); c.drawImage(pot, 0, 0, w2, h2, x - rx, y - ry, w2 / z, h2 / z);
  }
  function laid(e) { const k = e.prone; e.prone = 0; c.save(); c.translate(e.x, e.y + 3); c.rotate(k * 1.4); c.translate(-e.x - k * e.r * 0.3, -e.y - 1); beast(e); c.restore(); e.prone = k; } // 나자빠져 누웠다
  function beast(e) {
    if (e.dye || (e.ep && !e.ep.plain)) return dye(e);
    if (e.prone) return laid(e);
    if (e.k !== 'mob' || e.box || e.bear || (e.act && e.wind > 0)) { if (W.wrath && !(e.flash > 0) && (e.k === 'mob' || (e.k === 'elite' && !e.lord))) { const s2 = e.r / 12; el(e.x, e.y - 9 * s2, 17 * s2, 20 * s2, `rgba(255,40,20,${0.13 + W.wrath * 0.06})`); } return e.tint ? dyed(e) : sketch(e); }
    const z = Math.min(2, dpr * sc), on = e.aw && e.stun <= 0, n = on ? 16 : 12, fr = Math.floor((e.ph / (TAU * 2) % 1) * n), white = e.flash > 0, key = (e.tint || '') + (e.tr[0] || '') + (white ? 'w' : (on ? 'm' : 's') + fr), s = e.r / 12, rx = Math.ceil(s * 58), ry = Math.ceil(s * 62), h = ry + Math.ceil(s * 18); if (shelfK !== W.zi + '/' + z) { shelfK = W.zi + '/' + z; shelf.clear(); }
    let q = shelf.get(key); if (!q) {
      const w = desk.width = Math.ceil(rx * 2 * z), h2 = desk.height = Math.ceil(h * z), old = c, was = [e.x, e.y, e.a, e.ph, W.t]; dg.scale(z, z); c = dg; e.x = rx; e.y = ry; e.a = 0; e.ph = white ? 0 : (fr + 0.5) / n * TAU * 2; W.t = 1.7; sketch(e); [e.x, e.y, e.a, e.ph, W.t] = was; c = old;
      const d = dg.getImageData(0, 0, w, h2).data; let x0 = w, x1 = 0, y0 = h2, y1 = 0; for (let y = 0, i = 3; y < h2; y++) for (let x = 0; x < w; x++, i += 4) if (d[i]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y; } // 빈 둘레는 잘라 낸다
      const im = document.createElement('canvas'); im.width = Math.max(1, x1 - x0 + 1); im.height = Math.max(1, y1 - y0 + 1); im.getContext('2d').drawImage(desk, -x0, -y0); if (e.tint && !white) { const g = im.getContext('2d'); g.globalCompositeOperation = 'source-atop'; g.fillStyle = e.tint; g.fillRect(0, 0, w, (ry + 5 * s) * z - y0); } q = { im, x: x0 / z - rx, y: y0 / z - ry, w: im.width / z, h: im.height / z }; if (W.wrath && !white) q = redRim(q, z); shelf.set(key, q);
    }
    if (Math.cos(e.a) >= 0) c.drawImage(q.im, e.x + q.x, e.y + q.y, q.w, q.h); else { c.save(); c.translate(e.x, e.y); c.scale(-1, 1); c.drawImage(q.im, q.x, q.y, q.w, q.h); c.restore(); }
  }
  // 정예의 몸: 빈 종이에 그려 제 힘의 빛깔로 물들이고 둘레를 두른 뒤 찍는다. 앞뒤에 붙는 표시는 elite.js 가 그린다
  const vat = document.createElement('canvas'), vg = vat.getContext('2d'), hem = document.createElement('canvas'), hg = hem.getContext('2d');
  function dip(e, col, k) {
    const z = Math.min(2, dpr * sc), s = e.r / 12, x = Math.ceil(s * 50), y = Math.ceil(s * 52), w = Math.ceil(x * 2 * z), h = Math.ceil((y + s * 20) * z), old = c; [vat, hem].forEach((q) => { if (q.width < w) q.width = w; if (q.height < h) q.height = h; });
    vg.setTransform(1, 0, 0, 1, 0, 0); vg.clearRect(0, 0, w, h); vg.setTransform(z, 0, 0, z, (x - e.x) * z, (y - e.y) * z); c = vg; sketch(e); c = old; if (!(e.flash > 0)) { vg.globalCompositeOperation = 'source-atop'; vg.globalAlpha = k; vg.fillStyle = col; vg.fillRect(e.x - x, e.y - y, x * 2, h / z); vg.globalAlpha = 1; vg.globalCompositeOperation = 'source-over'; } return { x, y, w, h, z };
  }
  const stamp = (im, q, x, y) => c.drawImage(im, 0, 0, q.w, q.h, x - q.x, y - q.y, q.w / q.z, q.h / q.z);
  function dye(e) {
    if (e.ep && e.ep.gone) return; const col = e.dye || e.ep.col; if (e.ep) EP.back(e, e.x, e.y); const q = dip(e, col, 0.36); hg.setTransform(1, 0, 0, 1, 0, 0); hg.globalCompositeOperation = 'copy'; hg.drawImage(vat, 0, 0); hg.globalCompositeOperation = 'source-in'; hg.fillStyle = col; hg.fillRect(0, 0, hem.width, hem.height);
    for (let i = 0; i < 4; i++) stamp(hem, q, e.x + [-2, 2, 0, 0][i], e.y + [0, 0, -2, 2][i]); stamp(vat, q, e.x, e.y); if (e.ep) EP.front(e, e.x, e.y);
  }
  // 한 빛깔로 칠한 몸만 찍는다: 잔상, 남은 그림자. a: 보는 쪽
  function husk(e, x, y, col, k, al, a) { const f0 = e.flash, a0 = e.a, g0 = c.globalAlpha; e.flash = 0; if (a != null) e.a = a; const q = dip(e, col, k); e.flash = f0; e.a = a0; c.globalAlpha = g0 * al; stamp(vat, q, x, y); c.globalAlpha = g0; }
  // 성이 깨어나면 악마의 둘레가 붉게 달아오른다. 찍어 둘 그림에 미리 둘러 두어서 그릴 때는 공짜다
  function redRim(q, z) {
    const k = Math.ceil((1 + W.wrath * 0.7) * z), a = document.createElement('canvas'), b = document.createElement('canvas'); a.width = b.width = q.im.width + k * 2; a.height = b.height = q.im.height + k * 2; const g = a.getContext('2d'), h = b.getContext('2d');
    for (let i = 0; i < 8; i++) g.drawImage(q.im, k + Math.cos(i * TAU / 8) * k * 0.9, k + Math.sin(i * TAU / 8) * k * 0.9); g.globalCompositeOperation = 'source-in'; g.fillStyle = W.wrath > 1 ? '#ff2a18' : '#d8301c'; g.fillRect(0, 0, a.width, a.height);
    h.globalAlpha = W.wrath > 1 ? 0.95 : 0.75; h.drawImage(a, 0, 0); h.globalAlpha = 1; h.drawImage(q.im, k, k); return { im: b, x: q.x - k / z, y: q.y - k / z, w: b.width / z, h: b.height / z };
  }
  // 등에 진 상자. a: 보는 쪽
  function packBox(x, y, a, r) { const f = Math.cos(a) >= 0 ? 1 : -1; c.save(); c.translate(x - f * 11.5, y - 11); el(0, 0, 14 + Math.sin(W.t * 4) * 1.2, 14, RC[r] + '38'); c.rotate(-f * 0.2); drawIcon(c, { s: 'box' }, 0, 0, 19, RC[r]); c.restore(); }
  function sketch(e) {
    if (e.k === 'seal') return drawSeal(e);
    if (e.bear && land('body', e)) return;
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
      if (e.aw && e.fm.includes('orbit')) for (let i = 0; i < 3; i++) { const q = (e.oa || 0) + i * TAU / 3; c.save(); c.translate(e.x + Math.cos(q) * 50, e.y - 6 + Math.sin(q) * 50); c.rotate(q + Math.PI / 2); c.translate(-12, 0); blade('dagger', '#8ff0cc'); c.restore(); }
      if (e.chest) packBox(e.x - (Math.cos(e.a) >= 0 ? 3 : -3), e.y + Math.sin(W.t * 2.4 + e.ph) * 2 - 4, e.a, boxRar(e.chest.n));
      return W.fall.body(e, e.flash > 0);
    }
    if (e.k === 'boss') {
      if (rite('body', e, sw, C)) return;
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
  const banY = () => LOUD.on ? V.y() : Math.max(topY + 96, vh * 0.28, jobY + 48); // 큰 이름이 뜨는 높이
  let sayY = -99; // 지금 떠 있는 말의 높이
  const under = (x, y) => Math.abs(y + 6 - sayY) < 22 || (!!W.ban && W.ban.t > 0 && Math.abs(y + 2 - banY()) < 42) || y < topY + 12 || y > botY + 4 || (x > ultX - 14 && y > ultY - 4) || (x < jobR && y < jobY + 4) || (y < topY + 38 && Math.abs(x - VW / 2) < 122) || (LOUD.on && Math.abs(y - V.lineAt()) < 17 && Math.abs(x - VW / 2) < 160); // 토벌 막대, 위 막대, 아래 단추, 필살기 단추, 의뢰 글자에 깔리는 자리
  function label(x, y, s, col, z) { if (lid && under(x - lid[0], y - lid[1])) return; c.font = `700 ${z || 12}px system-ui,"Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",sans-serif`; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineWidth = 3.4; c.strokeStyle = 'rgba(0,0,0,.85)'; c.strokeText(s, x, y); c.fillStyle = col; c.fillText(s, x, y); }
  function camp(o) { // 쉼터의 모닥불
    const t = W.t; el(o.x, o.y, 150 + Math.sin(t * 7) * 4, 120, 'rgba(255,150,50,.07)'); el(o.x, o.y, 82 + Math.sin(t * 9) * 3, 66, 'rgba(255,170,70,.1)'); box(o.x - 68, o.y + 14, 34, 11, 5, '#4a2f1c'); el(o.x - 35, o.y + 19.5, 4, 5.5, '#8a6238'); box(o.x + 36, o.y + 8, 34, 11, 5, '#4a2f1c'); el(o.x + 37, o.y + 13.5, 4, 5.5, '#8a6238');
    el(o.x, o.y + 6, 24, 10, '#1c110a'); for (let i = 0; i < 9; i++) { const a = i * TAU / 9; el(o.x + Math.cos(a) * 23, o.y + 6 + Math.sin(a) * 9.5, 5, 4, i % 2 ? '#6a625c' : '#7d746c'); } c.lineCap = 'round'; c.lineWidth = 6; [[-14, 9, 11, 1, '#5a3820'], [14, 9, -11, 1, '#6d4526']].forEach(([x1, y1, x2, y2, col]) => { c.strokeStyle = col; c.beginPath(); c.moveTo(o.x + x1, o.y + y1); c.lineTo(o.x + x2, o.y + y2); c.stroke(); });
    [[-7, 15, '#e8541e'], [7, 14, '#e8541e'], [0, 23, '#ff8a2e'], [-3, 13, '#ffc04a'], [4, 11, '#ffc04a'], [0, 8, '#fff0b8']].forEach(([x, h, col], i) => { const z = h * (1 + Math.sin(t * 11 + i * 2.1) * 0.16), w = h * 0.5, x0 = o.x + x, y0 = o.y + 4; c.fillStyle = col; c.beginPath(); c.moveTo(x0 - w, y0 - z * 0.3); c.quadraticCurveTo(x0 - w * 0.7, y0 - z, x0 + Math.sin(t * 8 + i) * 2.5, y0 - z * 1.75); c.quadraticCurveTo(x0 + w * 0.8, y0 - z, x0 + w, y0 - z * 0.3); c.quadraticCurveTo(x0, y0 + 5, x0 - w, y0 - z * 0.3); c.fill(); });
    for (let i = 0; i < 4; i++) { const u = (t * 0.6 + i * 0.27) % 1; c.globalAlpha = 1 - u; el(o.x + Math.sin(t * 2 + i * 2.4) * 9, o.y - 24 - u * 46, 1.6, 1.6, '#ffce7a'); } c.globalAlpha = 1;
  }
  // 곧 터질 자리. 붉은 곳이 다 차오르면 터진다
  function drawZones() {
    W.zones.forEach((z) => {
      if (z.t < 0) return; const p = clamp(z.t / z.T, 0, 1); if (z.k === 'f') return z.draw(p, z);
      if (z.k === 'p' || z.k === 'w') { trace(z, 1); c.fillStyle = 'rgba(255,60,40,.17)'; c.fill(); trace(z, p); c.fillStyle = 'rgba(255,60,40,.3)'; c.fill(); trace(z, 1); c.strokeStyle = 'rgba(255,90,60,.8)'; c.lineWidth = 2; c.stroke(); return; }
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
    if (e.raid && e.k === 'elite') drawSack(e);
    if (e.sd != null && e.aw && !(e.gb > 0) && e.stun <= 0) { const r = e.r + 11, y = e.y - 6, hit = W.t - (e.bf || -9) < 0.09; c.lineCap = 'round'; [[8.5, 'rgba(14,14,20,.8)'], [5, hit ? '#fff' : '#aab7c8'], [1.6, hit ? '#fff' : '#eef3f8']].forEach(([w, col]) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(e.x, y, r, e.sd - 0.85, e.sd + 0.85); c.stroke(); }); }
    if (e.daze > 0) for (let i = 0; i < 3; i++) { const a = W.t * 5 + i * TAU / 3; el(e.x + Math.cos(a) * e.r * 1.1, e.y - e.r * 2.5 + Math.sin(a) * 4, 3.4, 3.4, '#ffe27a'); }
    if (e.act === 'pray' && e.wind > 0) { const u = clamp(1 - e.wind / 1.15, 0, 1); c.strokeStyle = `rgba(143,224,138,${0.35 + 0.5 * u})`; c.lineWidth = 2.5; c.beginPath(); c.ellipse(e.x, e.y + 8, 26, 12, 0, -Math.PI / 2, -Math.PI / 2 + TAU * u); c.stroke(); (e.pr || []).forEach((q) => { if (!W.fell.includes(q)) return; el(q.x, q.y + 4, 15, 7, `rgba(143,224,138,${0.12 + 0.3 * u})`); c.lineWidth = 1.5; c.beginPath(); c.moveTo(e.x, e.y - 14); c.lineTo(q.x, q.y); c.stroke(); }); }
    if (e.act === 'curl' && e.wind > 0) { const u = clamp(1 - e.wind / 0.78, 0, 1); c.strokeStyle = '#e6ddc8'; c.lineWidth = 2.4; c.lineCap = 'round'; for (let i = 0; i < 10; i++) { const a = i * TAU / 10 + W.t * 2, r0 = e.r, r1 = e.r + 5 + u * 13; c.beginPath(); c.moveTo(e.x + Math.cos(a) * r0, e.y - 7 + Math.sin(a) * r0); c.lineTo(e.x + Math.cos(a) * r1, e.y - 7 + Math.sin(a) * r1); c.stroke(); } }
  }
  /* ---------- 층의 할 일 그림 ---------- */
  const shine = (x, y, w, h, col, a) => { const g = c.createLinearGradient(0, y - h, 0, y); g.addColorStop(0, `rgba(${col},0)`); g.addColorStop(1, `rgba(${col},${a})`); c.fillStyle = g; c.beginPath(); c.moveTo(x - w * 0.5, y); c.lineTo(x - w * 0.8, y - h); c.lineTo(x + w * 0.8, y - h); c.lineTo(x + w * 0.5, y); c.fill(); }; // 솟는 빛기둥
  function drawSeal(e) { // 금 간 받침 위의 보랏빛 수정. 깎일수록 금이 번진다
    const x = e.x, y = e.y, hurt2 = 1 - clamp(e.hp / e.max, 0, 1), C = (v) => (e.flash > 0 ? '#fff' : v), k = Math.sin(W.t * 2.6 + e.ph) * 2, poly = (col, ...p) => { c.fillStyle = C(col); c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(x + p[i], y + p[i + 1]); c.fill(); };
    el(x, y + 9, 36, 14, 'rgba(0,0,0,.5)'); el(x, y - 24, 48, 52, `rgba(150,90,255,${0.13 + Math.sin(W.t * 3 + e.ph) * 0.04})`); poly('#3b3340', -29, 4, -23, -7, 24, -8, 30, 3, 21, 14, -20, 15); poly('#5a4f61', -23, -7, 24, -8, 27, -3, -26, -2); c.strokeStyle = '#1b1620'; c.lineWidth = 2; c.beginPath(); c.moveTo(x - 9, y - 4); c.lineTo(x - 4, y + 5); c.lineTo(x - 9, y + 13); c.moveTo(x + 13, y - 5); c.lineTo(x + 9, y + 4); c.lineTo(x + 15, y + 11); c.stroke();
    poly('#5b32a8', -21, -6, -27, -28, -19, -37, -9, -6); poly('#8a5ce0', -19, -37, -9, -6, -14, -6, -24, -27); poly('#5b32a8', 9, -6, 18, -33, 26, -24, 21, -5); poly('#8a5ce0', 18, -33, 21, -5, 13, -6);
    poly('#4b2695', -15, -6, -16, -44 + k, -3, -68 + k, 13, -47 + k, 14, -6); poly('#9a6cf0', -15, -6, -16, -44 + k, -3, -68 + k, -2, -6); poly('#d9bcff', -11, -12, -11, -42 + k, -4, -58 + k, -5, -12); poly('#7245cc', -2, -6, -3, -68 + k, 13, -47 + k, 5, -6);
    if (hurt2 > 0.08) { c.strokeStyle = '#fff'; c.lineWidth = 1.6 + hurt2 * 1.4; c.lineCap = 'round'; c.beginPath(); [[-3, -60, 4, -48, -2, -38], [-2, -38, -10, -28, -6, -16], [4, -48, 10, -36, 6, -20]].forEach((q, i) => { if (hurt2 < 0.1 + i * 0.28) return; c.moveTo(x + q[0], y + q[1] + k); c.lineTo(x + q[2], y + q[3]); c.lineTo(x + q[4], y + q[5]); }); c.stroke(); }
    label(x, y + 31, '봉인석', '#d9b8ff', 13);
  }
  // 바닥에 깔리는 것
  function drawTask(cx, cy) {
    if (W.hold) {
      const q = W.hold, T = TASK.hold, u = clamp(q.t / T.time, 0, 1), full = u >= 1, on = q.on && !full, beat = 0.5 + Math.sin(W.t * (on ? 5 : 2.6)) * 0.5, hot = full ? 0.25 : q.on ? 0.35 + q.lit * 0.65 : 0.55 + beat * 0.3; if (Math.abs(q.y - cy - vh / 2) > vh / 2 + 160) return;
      el(q.x, q.y, q.r + 7, q.r + 7, 'rgba(22,6,3,.5)'); const g = c.createRadialGradient(q.x, q.y, 6, q.x, q.y, q.r); g.addColorStop(0, `rgba(255,${120 + u * 90 | 0},50,${(0.1 + u * 0.5) * hot})`); g.addColorStop(1, `rgba(255,80,20,${(0.14 + u * 0.28) * hot})`); c.fillStyle = g; c.beginPath(); c.arc(q.x, q.y, q.r, 0, TAU); c.fill();
      c.save(); c.translate(q.x, q.y); c.globalAlpha = hot; c.strokeStyle = '#ff8a3a'; c.lineJoin = 'round'; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, q.r * 0.8, 0, TAU); c.stroke(); c.rotate(W.t * 0.12 * (on ? 1 + u * 3 : 1));
      for (let j = 0; j < 2; j++) { c.beginPath(); for (let i = 0; i < 3; i++) { const a = j * Math.PI + i * TAU / 3; c.lineTo(Math.cos(a) * q.r * 0.8, Math.sin(a) * q.r * 0.8); } c.closePath(); c.stroke(); } for (let i = 0; i < 12; i++) { c.save(); c.rotate(i * TAU / 12 + 0.13); c.translate(q.r * 0.9, 0); c.beginPath(); c.moveTo(-5, -4); c.lineTo(5, 0); c.lineTo(-5, 4); if (i % 2) c.lineTo(3, -4); c.stroke(); c.restore(); } c.restore();
      c.lineCap = 'butt'; c.lineWidth = 7; c.strokeStyle = 'rgba(18,8,6,.85)'; c.beginPath(); c.arc(q.x, q.y, q.r, 0, TAU); c.stroke(); c.lineWidth = 2; c.strokeStyle = `rgba(255,150,70,${0.35 + hot * 0.4})`; c.beginPath(); c.arc(q.x, q.y, q.r + 4, 0, TAU); c.stroke(); if (u > 0) { c.lineWidth = 6; c.strokeStyle = full ? '#8a5a34' : q.lit > 0.4 ? '#ffd27a' : '#a8794a'; c.beginPath(); c.arc(q.x, q.y, q.r, -Math.PI / 2, -Math.PI / 2 + TAU * u); c.stroke(); } // 테두리가 찬 만큼이 지난 시간
      if (!q.on) { const z = (W.t * 0.8) % 1; c.globalAlpha = 1 - z; c.lineWidth = 3; c.strokeStyle = '#ffb45a'; c.beginPath(); c.arc(q.x, q.y, q.r * (1.35 - 0.35 * z), 0, TAU); c.stroke(); c.globalAlpha = 1; label(q.x, q.y + q.r + 24, TASK.hold.n, '#ffb45a', 14); }
    }
    if (W.gate) { // 길 끝의 문
      const q = W.gate, out = W.run.out > 0, k = Math.sin(W.t * 4) * 2; box(q.x - 50, q.y - 62, 100, 78, 5, '#2b2422'); box(q.x - 58, q.y - 68, 20, 88, 4, '#5d5350'); box(q.x + 38, q.y - 68, 20, 88, 4, '#5d5350'); box(q.x - 62, q.y - 72, 28, 10, 3, '#7d716c'); box(q.x + 34, q.y - 72, 28, 10, 3, '#7d716c');
      const g = c.createLinearGradient(0, q.y - 60, 0, q.y + 20); g.addColorStop(0, '#ffcf7a'); g.addColorStop(1, '#fff7e0'); c.fillStyle = g; c.beginPath(); c.moveTo(q.x - 36, q.y + 18); c.lineTo(q.x - 36, q.y - 30); c.quadraticCurveTo(q.x, q.y - 82, q.x + 36, q.y - 30); c.lineTo(q.x + 36, q.y + 18); c.fill(); el(q.x, q.y + 20, 62 + k, 20, 'rgba(255,226,150,.4)'); label(q.x, q.y + 46, out ? '탈출 완료' : '탈출구', '#ffe9a8', 13.5);
    }
    if (W.run && W.run.y < W.h) { const q = W.run, y = q.y; const g = c.createLinearGradient(0, y - 8, 0, y + 90); g.addColorStop(0, 'rgba(120,34,8,.75)'); g.addColorStop(1, 'rgba(12,5,4,.93)'); c.fillStyle = g; c.fillRect(0, y - 8, W.w, W.h - y + 220); } // 지나간 자리는 까맣게 탄다
    const q = W.raid; if (q && q.x && !q.on && !q.end) { const p = clamp(q.t / RAID.warn, 0, 1), ux = Math.cos(q.a), uy = Math.sin(q.a); c.save(); c.translate(q.x, q.y); c.rotate(q.a); const g = c.createLinearGradient(-14, 0, 90, 0); g.addColorStop(0, `rgba(255,50,30,${0.35 + p * 0.45})`); g.addColorStop(1, 'rgba(255,50,30,0)'); c.fillStyle = g; c.fillRect(-20, -135, 110, 270); c.fillStyle = `rgba(255,${90 + p * 110 | 0},60,.95)`; for (let i = -2; i < 3; i++) { const x = 4 + ((W.t * 2.4 + Math.abs(i) * 0.2) % 1) * 30, y = i * 50; c.beginPath(); c.moveTo(x + 20, y); c.lineTo(x, y - 15); c.lineTo(x + 7, y); c.lineTo(x, y + 15); c.fill(); } c.restore(); } // 들이칠 벽
    if (q && q.gone && q.gone.t < 0.7) { const s = q.gone, u = s.t / 0.7; c.save(); c.globalAlpha = Math.min(1, (1 - u) * 3); c.translate(s.x + s.vx * u, s.y - Math.sin(u * Math.PI) * 60 + u * 20); c.rotate(u * 7); sack(0, 0, 1); c.restore(); }
  }
  const sack = (x, y, s) => { el(x, y, 13 * s, 14 * s, '#7a5428'); el(x - 2 * s, y - 1 * s, 10.5 * s, 11.5 * s, '#b4832f'); el(x - 5 * s, y - 5 * s, 3.6 * s, 4.8 * s, '#e6bb62'); box(x - 4 * s, y - 20 * s, 8 * s, 8 * s, 2, '#6f4a1c'); el(x + 1 * s, y - 20 * s, 5 * s, 3 * s, '#ffd666'); };
  function drawSack(e) { // 자루와 남은 시간
    if (!e.sack) return; const f = Math.cos(e.a) >= 0 ? 1 : -1, y = e.y - e.r * 1.3, u = clamp(1 - W.raid.t / RAID.time, 0, 1), ty = e.y - e.r * 2.6 - 36; el(e.x - f * 15, y, 27, 27, `rgba(255,206,90,${0.16 + Math.sin(W.t * 6) * 0.06})`); sack(e.x - f * 15, y, 1.12);
    c.lineCap = 'butt'; c.lineWidth = 5.5; c.strokeStyle = 'rgba(0,0,0,.75)'; c.beginPath(); c.arc(e.x, ty, 9, 0, TAU); c.stroke(); c.lineWidth = 3.6; c.strokeStyle = u < 0.3 ? '#ff5a4a' : '#ffce5a'; c.beginPath(); c.arc(e.x, ty, 9, -Math.PI / 2, -Math.PI / 2 + TAU * u); c.stroke();
  }
  // 어둠 위로 비치는 것: 봉인석과 문의 빛기둥, 올라오는 불길
  function drawGlow(cx, cy) {
    c.globalCompositeOperation = 'lighter'; if (W.seal) W.en.forEach((e) => { if (e.k !== 'seal') return; const f = clamp(e.fl, 0, 1), k = 0.85 + Math.sin(W.t * 3 + e.ph) * 0.15; shine(e.x, e.y - 14, 26 + f * 26, 330 + f * 120, '150,90,255', (0.34 + f * 0.4) * k); shine(e.x, e.y - 14, 9 + f * 9, 300 + f * 120, '226,204,255', (0.4 + f * 0.4) * k); });
    if (W.gate) { const q = W.gate, o = W.run.out > 0 ? clamp(1 - W.run.out * 1.3, 0, 1) : 0; c.fillStyle = 'rgba(255,214,130,.12)'; c.beginPath(); c.moveTo(q.x - 34, q.y); c.lineTo(q.x - 110, q.y + 190); c.lineTo(q.x + 110, q.y + 190); c.lineTo(q.x + 34, q.y); c.fill(); if (o > 0 && !calm) { const g = c.createRadialGradient(q.x, q.y, 10, q.x, q.y, 420); g.addColorStop(0, `rgba(255,240,200,${o * 0.8})`); g.addColorStop(0.35, `rgba(255,214,140,${o * 0.3})`); g.addColorStop(1, 'rgba(255,200,110,0)'); c.fillStyle = g; c.fillRect(q.x - 420, q.y - 420, 840, 840); } }
    if (W.hold && W.hold.on && W.hold.t < TASK.hold.time) { const q = W.hold, u = q.t / TASK.hold.time, g = c.createRadialGradient(q.x, q.y, 20, q.x, q.y, q.r * 1.5); g.addColorStop(0, `rgba(255,150,60,${(0.05 + u * 0.3) * (0.35 + q.lit * 0.65)})`); g.addColorStop(1, 'rgba(255,110,40,0)'); c.fillStyle = g; c.fillRect(q.x - q.r * 1.5, q.y - q.r * 1.5, q.r * 3, q.r * 3); }
    c.globalCompositeOperation = 'source-over'; const q = W.run, a = q ? (q.out ? clamp(1.4 - q.out, 0, 1) : 1) : 0; if (!q || a <= 0) return;
    const y = q.y, bot = cy + botY; if (y - 60 < bot + 40) { // 불길의 앞머리
      c.globalAlpha = a; const g = c.createLinearGradient(0, y - 74, 0, y + 46); g.addColorStop(0, 'rgba(255,90,20,0)'); g.addColorStop(0.62, 'rgba(255,110,30,.62)'); g.addColorStop(1, 'rgba(90,20,6,0)'); c.fillStyle = g; c.fillRect(cx - 20, y - 74, VW + 40, 120);
      for (let j = 0; j < 3; j++) { c.fillStyle = ['#c83a12', '#ff7a22', '#ffd88a'][j]; c.beginPath(); const s = [26, 20, 15][j], h0 = [54, 37, 18][j]; c.moveTo(cx - 30, y + 22); for (let i = Math.floor((cx - 30) / s); i * s < cx + VW + 50; i++) { const h = h0 * (0.62 + 0.38 * Math.sin(W.t * (8 + j * 2) + i * 2.3) * Math.sin(i * 1.7 + W.t * 3)); const lean = Math.sin(W.t * 5 + i * 1.9) * s * 0.4; c.bezierCurveTo(i * s - s * 0.1, y - h * 0.45, i * s + s * 0.35 + lean, y - h * 0.55, i * s + s * 0.5 + lean, y - h); c.bezierCurveTo(i * s + s * 0.62 + lean * 0.6, y - h * 0.6, i * s + s * 1.1, y - h * 0.5, i * s + s, y - h * 0.12); } c.lineTo(cx + VW + 60, y + 22 - j * 7); c.lineTo(cx - 30, y + 22 - j * 7); c.fill(); }
      c.globalAlpha = a; c.fillStyle = '#fff2c0'; c.fillRect(cx - 20, y + 3, VW + 40, 2.5); c.globalAlpha = 1;
    } else if (q.t > TASK.run.wait - 2) { const k = clamp(1 - (y - bot) / 420, 0.12, 1) * (0.8 + Math.sin(W.t * 9) * 0.2) * a, g = c.createLinearGradient(0, bot - 90, 0, bot + 10); g.addColorStop(0, 'rgba(255,80,20,0)'); g.addColorStop(1, `rgba(255,90,20,${0.75 * k})`); c.fillStyle = g; c.fillRect(cx - 20, bot - 90, VW + 40, 100); } // 아직 화면 아래에 있어도 뒤가 붉게 비친다
  }
  function taskPins(mark) {
    if (W.seal) W.en.forEach((e) => { if (e.k === 'seal') mark(e, '#c79bff', '봉인석'); }); if (W.hold && !W.lord && W.hold.t < TASK.hold.time) mark(W.hold, '#ffb45a', '의식'); if (W.run && !W.run.out) mark(W.gate, '#ffe9a8', '탈출구');
    const q = W.raid; if (q && q.x && !q.on && !q.end) mark({ x: q.x, y: q.y }, '#ff4a2a', '약탈대');
  }
  function taskBar(ty) { // 할 일이 얼마나 됐는지. '토벌 42%'와 같은 자리, 같은 막대
    const over = W.lord === 2, T = TASK[W.task], bar = (q, col) => { c.fillStyle = col; c.fillRect(VW / 2 - 60, ty + 6, 120 * clamp(q, 0, 1), 4); }; let s = T.n, q = 0, col = '#a8743a', fire = 0;
    if (W.seal) { const hurt2 = W.en.reduce((m, e) => (e.k === 'seal' ? Math.max(m, 1 - e.hp / e.max) : m), 0); s += ` ${W.seal.n}/${T.num}`; q = (W.seal.n + clamp(hurt2, 0, 1)) / T.num; col = '#9a6cf0'; }
    if (W.hold) { q = W.hold.t / T.time; s += ` ${Math.floor(q * 100)}%`; col = '#ff9a3a'; } if (W.run) { q = (W.h - 130 - P.y) / (W.h - 298); col = '#ffe28a'; fire = (W.h - 130 - W.run.y) / (W.h - 298); }
    label(VW / 2, ty, over ? (W.run ? '탈출 완료' : '토벌 완료') : s, over ? '#ffce5a' : '#c9bdae', 13); if (over) return; c.fillStyle = 'rgba(0,0,0,.7)'; c.fillRect(VW / 2 - 61, ty + 5, 122, 6); bar(q, col); if (W.run) { bar(fire, '#ff4a1a'); c.fillStyle = '#fff'; c.fillRect(VW / 2 - 61.5 + 120 * clamp(q, 0, 1), ty + 3, 3, 10); }
  }
  function twinBars(ty) { // 둘의 체력을 나란히
    const l = W.twin && W.pen ? W.en.filter((e) => e.lord && !e.gone) : []; if (l.length < 2) return false; l.forEach((e, i) => { const x = i ? 206 : 36, w = VW / 2 - 42; label(x + w / 2, ty, e.n, e.rg ? '#ff5a4a' : '#ffb09a', 13.5); c.fillStyle = 'rgba(0,0,0,.75)'; c.fillRect(x, ty + 7, w, 12); c.fillStyle = e.col; c.fillRect(x + 2, ty + 9, w - 4, 1.6); c.fillStyle = '#d8392f'; c.fillRect(x + 2, ty + 11, (w - 4) * clamp(e.hp / e.max, 0, 1), 6); }); return true;
  }
  function draw() {
    const R = G.run(); if (!R) return;
    let E = P.ult && P.ult.w === 'sword' ? P.ult : P; // 난무 중에는 화면이 처음 자리에 머문다
    if (W.cine) { const q = W.cine, s = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, k = Math.min(s(q.t / 0.45), s((q.T - q.t) / 0.35)); E = { x: P.x + (q.e.x - P.x) * k, y: P.y + (q.e.y - 20 - P.y) * k }; }
    const cx = W.w > VW ? clamp(E.x - VW / 2, -30, W.w - VW + 30) : (W.w - VW) / 2, cy = clamp(E.y - vh * 0.47 + (W.cine ? 0 : W.lean || 0), -90, W.h - vh + 190), sx = rnd(-shake, shake), sy = rnd(-shake, shake);
    c.setTransform(dpr * sc, 0, 0, dpr * sc, 0, 0); c.fillStyle = '#0c0b0d'; c.fillRect(0, 0, VW, vh); c.save(); SR.push(); c.translate(-cx + sx, -cy + sy); c.drawImage(ground, 0, 0); lid = [cx, cy]; if (LOUD.on) V.see(cx, cy);
    // 귀환문과 계단
    const pt = W.portal; if (!shutIn() && !W.xg) for (let i = 0; i < 3; i++) { c.strokeStyle = `rgba(116,184,255,${0.75 - i * 0.2})`; c.lineWidth = 3; c.beginPath(); c.ellipse(pt.x, pt.y, 26 - i * 7 + Math.sin(W.t * 3 + i) * 2, 15 - i * 4, 0, 0, TAU); c.stroke(); } if (!shutIn() && !W.xg) label(pt.x, pt.y + 32, '귀환문', '#9fcbff');
    W.stairs.forEach((s) => {
      if (s.kind === 'hell') { el(s.x, s.y - 8, 46 + Math.sin(W.t * 3) * 3, 40, 'rgba(255,60,20,.16)'); box(s.x - 30, s.y - 44, 60, 66, 6, '#1a0705'); for (let i = 0; i < 4; i++) { c.strokeStyle = `rgba(255,${90 + i * 40},40,${0.95 - i * 0.18})`; c.lineWidth = 3; c.beginPath(); c.ellipse(s.x, s.y - 10, 24 - i * 6 + Math.sin(W.t * 5 + i) * 1.6, 29 - i * 7, 0, 0, TAU); c.stroke(); } label(s.x, s.y + 40, KINDS.hell[0], '#ff6a4a', 16); label(s.x, s.y + 57, KINDS.hell[1], '#ffce5a', 11.5); label(s.x, s.y + 72, KINDS.hell[2], '#ff6a5a', 11.5); return; }
      box(s.x - 27, s.y - 22, 54, 44, 4, '#0a090b'); for (let i = 0; i < 5; i++) { c.fillStyle = `rgba(190,180,165,${0.75 - i * 0.14})`; c.fillRect(s.x - 24 + i * 2, s.y + 13 - i * 8, 48 - i * 4, 5); } label(s.x, s.y + 38, s.kind ? KINDS[s.kind][0] : `마왕성 ${W.f + 1}층`, s.kind ? '#ffce5a' : '#e9e4dc', s.kind ? 15 : 12); if (s.kind) { label(s.x, s.y + 54, KINDS[s.kind][1], '#ffce5a', 11.5); label(s.x, s.y + 69, KINDS[s.kind][2], '#ff6a5a', 11.5); } });
    if (W.task) drawTask(cx, cy);
    W.traps.forEach((q) => { if (Math.abs(q.y - cy - vh / 2) < vh / 2 + 220) drawTrap(c, q, W.t); });
    land('floor');
    rite('floor'); SR.floor(); if (LOUD.on) V.faint(drawFloor); else drawFloor(); XG.floor(); // 붉은 경고보다 먼저 그려야 경고가 가리지 않는다
    drawScars();
    if (W.pen) { c.save(); c.beginPath(); c.arc(W.pen.x, W.pen.y, W.pen.r, 0, TAU); c.clip(); } drawZones(); if (W.pen) { c.restore(); drawPen(); }
    EP.floor();
    W.pools.forEach((q) => { if (q.fire) { c.globalAlpha = Math.min(1, (q.T - q.t) * 1.6); const z = 10 + Math.sin(W.t * 13 + q.x) * 2; el(q.x, q.y, z + 6, z * 0.75, 'rgba(60,200,150,.4)'); el(q.x, q.y - 3, z * 0.6, z * 0.85, '#8ff0cc'); return; } c.globalAlpha = Math.min(1, ((q.T || 7) - q.t) * 1.5) * 0.85; if (q.ember) { el(q.x, q.y, q.r, q.r * 0.94, 'rgba(150,40,10,.5)'); for (let i = 0; i < 6; i++) { const a = i * 1.05 + q.x, k = q.r * (i % 2 ? 0.62 : 0.3), z = 1 + Math.sin(W.t * 12 + i * 2.1) * 0.3, x = q.x + Math.cos(a) * k, y = q.y + Math.sin(a) * k * 0.9; el(x, y - 5 * z, 6, 11 * z, '#ff7a2a'); el(x, y - 3 * z, 3, 6.5 * z, '#ffd88a'); } return; } if (q.acid) { c.globalAlpha *= 0.55; el(q.x, q.y, q.r, q.r * 0.96, q.acid); c.globalAlpha *= 1.5; el(q.x, q.y, q.r * 0.84, q.r * 0.8, 'rgba(10,16,8,.55)'); for (let i = 0; i < 3; i++) { const u = (q.t * 0.9 + i * 0.37) % 1; el(q.x + Math.cos(i * 2.3 + q.x) * q.r * 0.5, q.y + Math.sin(i * 2.3 + q.x) * q.r * 0.45, 5 * u, 4.4 * u, q.acid); } return; } el(q.x, q.y, q.r, q.r * 0.96, '#4a0c0c'); el(q.x, q.y, q.r * 0.82, q.r * 0.78, '#6e1412'); el(q.x + Math.sin(W.t * 3 + q.x) * q.r * 0.3, q.y + Math.cos(W.t * 2.3) * q.r * 0.3, 6, 5, '#a8241c'); }); c.globalAlpha = 1;
    W.fire.forEach((q) => { c.globalAlpha = 1 - q.t / 2; const z = 9 + Math.sin(W.t * 14 + q.x) * 2; el(q.x, q.y, z + 5, z * 0.7, 'rgba(255,90,30,.45)'); el(q.x, q.y - 3, z * 0.6, z * 0.8, '#ffae42'); }); c.globalAlpha = 1;
    W.drops.forEach((q) => { // 튀어나와 떨어진 뒤에 빛기둥이 솟는다
      if (q.t < 0) return; const col = RC[q.it.r], k = Math.min(1, q.t / 0.35), hh = [0, 34, 60, 95, 150][q.it.r] * clamp((q.t - 0.3) * 6, 0, 1), fly = q.ox != null, x = fly ? q.ox + (q.x - q.ox) * k : q.x, y = fly ? q.oy + (q.y - q.oy) * k : q.y, j = k < 1 ? Math.sin(k * Math.PI) * (fly ? 52 : 30) : 0;
      if (hh > 1) { const g = c.createLinearGradient(0, y - hh, 0, y); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, col); c.globalAlpha = 0.6 + Math.sin(W.t * 4) * 0.15; c.fillStyle = g; c.fillRect(x - 4, y - hh, 8, hh); c.globalAlpha = 1; }
      c.save(); c.translate(x, y); el(0, 2, 11 - j * 0.1, 5 - j * 0.05, 'rgba(0,0,0,.45)'); if (k < 1 && fly) c.rotate((1 - k) * 5 * (q.x < q.ox ? 1 : -1) * 0.25); drawIcon(c, q.it, 0, -9 - j, q.it.r >= 3 ? 30 : 26, col); c.restore(); if (q.t > 0.35 && hintOf(q, [q.it])) findMark(x, y - 52, q.hn, y);
    });
    if (W.boxD && W.boxD.t >= 0) { // 파수꾼이 남긴 상자
      const q = W.boxD, k = Math.min(1, q.t / 0.5), x = q.fly ? q.x : q.ox + (q.x - q.ox) * k, y = q.fly ? q.y : q.oy + (q.y - q.oy) * k, j = k < 1 ? Math.sin(k * Math.PI) * 70 : 0, col = RC[q.c], up = clamp((q.t - 0.5) * 5, 0, 1); if (up > 0 && !q.fly) { const g = c.createLinearGradient(0, y - 120, 0, y); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, col); c.globalAlpha = 0.5 * up; c.fillStyle = g; c.fillRect(x - 15, y - 120, 30, 120); c.globalAlpha = 1; }
      el(x, y + 4, 19 - j * 0.1, 7, 'rgba(0,0,0,.5)'); el(x, y - 11 - j, 27 + Math.sin(W.t * 6) * 2, 25, col + '40'); c.save(); c.translate(x, y - 12 - j); c.rotate((1 - k) * 4); drawIcon(c, { s: 'box' }, 0, 0, q.fly ? 27 : 36, col); c.restore(); if (up === 1 && !q.fly) label(x, y + 22, '봉인된 상자', col, 13);
    }
    W.orbs.forEach((o) => { el(o.x, o.y - 4 + Math.sin(o.t * 5) * 2, 5, 5, '#e2453c'); el(o.x - 1.5, o.y - 6 + Math.sin(o.t * 5) * 2, 1.6, 1.6, '#ffb0a0'); });
    artGround(); bkGround();
    const all = []; if (D) all.push([D.y, 4, D]); if (F) all.push([F.y, 5, F]); W.pil.forEach((p) => all.push([p.y, 0, p])); W.objs.forEach((o) => all.push([o.y, 1, o])); W.en.forEach((e) => all.push([e.y, 2, e])); all.push([P.y, 3, P]); W.dead.forEach((q) => all.push([q.y, 6, q])); (rite('props') || []).forEach((q) => all.push([q.y, 8, q])); if (W.xg) all.push([W.xg.y, 8, W.xg]); all.sort((a, b) => a[0] - b[0]);
    const L = look();
    if (W.land) { W.land.forEach((q) => { if (q.props) q.props().forEach((o) => all.push([o.y, 8, o])); }); all.sort((a, b) => a[0] - b[0]); }
    all.forEach(([, k, o]) => {
      if (o.y < cy - 90 || o.y > cy + vh + 120 || ((o.x < cx - 130 || o.x > cx + VW + 130) && k !== 3)) return;
      if (k === 0 && o.s === 'camp') return camp(o); if (k === 0) { drawPil(c, o, L, W.t); if (o.dn) o.dn.forEach((d) => drawDent(d, o.x + d.x, o.y + d.y)); return; } if (k === 8) return o.draw(o);
      if (k === 1 && o.k === 'keg') return drawKeg(o); if (k === 6 && o.st != null) return drawStuck(o); if (k === 6 && o.fl) streak(o);
      if (k === 6) { const u = o.t / o.T; c.save(); c.globalAlpha = clamp((1 - u) * 2.2, 0, 1); c.translate(o.x, o.y - Math.sin(u * Math.PI) * o.up - 8); c.rotate(o.r); c.translate(-o.e.x, -o.e.y + 8); o.e.flash = u < 0.14 ? 1 : 0; o.e.act = ''; beast(o.e); c.restore(); return; }
      if (k === 1 && o.k === 'urn') { if (o.used) { el(o.x - 4, o.y + 3, 5, 2, '#4a372a'); el(o.x + 5, o.y + 5, 4, 1.8, '#3c2c22'); } else { const z = o.z; el(o.x, o.y + 6 * z, 9 * z, 3.5 * z, 'rgba(0,0,0,.4)'); el(o.x, o.y - 3 * z, 8 * z, 9 * z, '#6a4c38'); el(o.x - 2.5 * z, o.y - 5 * z, 2.4 * z, 4.5 * z, '#85634a'); box(o.x - 5 * z, o.y - 15 * z, 10 * z, 4 * z, 1.5, '#503828'); } return; }
      if (k === 1 && o.k === 'shrine' && SHRINES.on) return SR.draw(o);
      if (k === 1 && o.k === 'shrine') { const q = SHRINE[o.s]; el(o.x, o.y + 6, 22, 9, 'rgba(0,0,0,.45)'); box(o.x - 17, o.y - 4, 34, 11, 2, '#4a4346'); box(o.x - 9, o.y - 28, 18, 26, 2, '#5c5458'); box(o.x - 13, o.y - 34, 26, 8, 2, '#6d6468'); if (!o.used) { c.globalAlpha = 0.28; el(o.x, o.y - 42, 17, 19, q[1]); c.globalAlpha = 1; el(o.x, o.y - 41 + Math.sin(W.t * 6), 6, 9, q[1]); el(o.x, o.y - 39, 2.6, 4.5, '#fff2d0'); label(o.x, o.y + 24, q[0] + '의 성소', q[1]); } return; }
      if (k === 1 && o.k === 'altar') {
        el(o.x, o.y + 8, 30, 12, 'rgba(0,0,0,.45)'); box(o.x - 25, o.y - 6, 50, 15, 3, '#3a2729'); box(o.x - 18, o.y - 15, 36, 11, 3, '#573639'); el(o.x, o.y - 15, 14, 5.5, o.used ? '#211314' : '#b0170f'); [-22, 22].forEach((q) => { box(o.x + q - 3, o.y - 20, 6, 16, 2, '#c9b48a'); if (!o.used) el(o.x + q, o.y - 24 + Math.sin(W.t * 9 + q), 2.6, 5, '#ff7a3a'); });
        if (!o.used) { label(o.x, o.y + 28, '피의 제단', '#ff7a6a', 13.5); label(o.x, o.y + 45, `체력 절반  전리품 +${LOOT.altar}`, '#ffce5a', 11.5); if (o.h > 0) { c.lineCap = 'round'; c.lineWidth = 5; c.strokeStyle = 'rgba(0,0,0,.5)'; c.beginPath(); c.ellipse(o.x, o.y + 2, 42, 26, 0, 0, TAU); c.stroke(); c.strokeStyle = '#ff4a3a'; c.beginPath(); c.ellipse(o.x, o.y + 2, 42, 26, 0, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(o.h / 0.8, 0, 1)); c.stroke(); } } return;
      }
      if (k === 1 && o.k === 'anvil') return drawAnvil(o);
      if (k === 1 && o.k === 'shop') {
        el(o.x, o.y + 8, 24, 9, 'rgba(0,0,0,.45)'); el(o.x + 26, o.y - 20, 26 + Math.sin(W.t * 5) * 1.5, 26, 'rgba(255,190,90,.16)'); box(o.x - 21, o.y - 30, 17, 32, 6, '#5d4426'); box(o.x - 23, o.y - 36, 21, 8, 4, '#7a5b34'); box(o.x - 20, o.y - 20, 15, 4, 1, '#3b2a17'); // 등짐
        fig(c, o.x, o.y, { s: 1.15, body: '#4d5a3c', pad: '#3a4530', skin: '#b08a68', hood: '#39452e', cape: '#2c3524', belt: '#8a6a34', w: '', a: 0, sw: 0, side: 1, ph: W.t * 2, mv: false });
        c.strokeStyle = '#6b4a2e'; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(o.x + 12, o.y - 2); c.lineTo(o.x + 25, o.y - 33); c.stroke(); box(o.x + 20, o.y - 30, 11, 13, 3, '#3b3026'); box(o.x + 22, o.y - 28, 7, 9, 2, '#ffd27a'); label(o.x, o.y + 28, '떠돌이 상인', '#ffce5a', 13.5); return;
      }
      if (k === 1) { if (o.k === 'spring') { el(o.x, o.y, 30, 19, '#6d6a72'); el(o.x, o.y - 1, 24, 14, o.used ? '#2a2830' : '#4aa3e0'); if (!o.used) { el(o.x + Math.sin(W.t * 2) * 8, o.y - 3, 7, 3, 'rgba(255,255,255,.45)'); label(o.x, o.y + 34, o.full ? '체력 회복' : '성수', o.full ? '#8fe08a' : '#9fcbff'); } } else { el(o.x, o.y + 9, 22, 7, 'rgba(0,0,0,.4)'); box(o.x - 18, o.y - 8, 36, 18, 3, '#6b4322'); box(o.x - 19, o.y - (o.used ? 26 : 19), 38, 13, 5, '#8a5a2e'); if (!o.used) { box(o.x - 4, o.y - 10, 8, 9, 2, '#ffce5a'); label(o.x, o.y + 28, '저주받은 상자', '#ffab3d'); } } }
      if (k === 5) { const q = FOLK[F.k]; fig(c, F.x, F.y, Object.assign({ sw: 0, side: 1 }, q.look, { a: F.a, ph: F.mv ? F.ph : W.t * 5, mv: F.mv })); if (F.say > 0 && !W.ban) label(clamp(F.x, cx + 110, cx + VW - 110), F.y - 46, `“${q.say}”`, '#dff4ff', 12.5); else if (W.t < 3.2 && !P.dead) label(F.x, F.y + 25, q.n, '#9fe8ff', 11.5); return; }
      if (k === 1 && o.k === 'cage') { // 쇠창살 우리
        const q = FOLK[o.who]; el(o.x, o.y + 10, 32, 12, 'rgba(0,0,0,.5)'); box(o.x - 27, o.y + 4, 54, 8, 2, '#3a3536'); if (!o.used) fig(c, o.x, o.y - 2, Object.assign({ sw: 0, side: 1 }, q.look, { w: '', a: Math.sin(W.t * 0.8) > 0 ? 0 : Math.PI, ph: W.t * 4, mv: false }));
        box(o.x - 29, o.y - 50, 58, 7, 3, '#57504f'); el(o.x, o.y - 52, 5, 4, '#57504f'); c.lineCap = 'round'; c.lineWidth = 3; c.strokeStyle = '#7d7571'; (o.used ? [-26, -18, 26] : [-26, -15.6, -5.2, 5.2, 15.6, 26]).forEach((x) => { c.beginPath(); c.moveTo(o.x + x, o.y - 44); c.lineTo(o.x + x, o.y + 6); c.stroke(); });
        if (!o.used) { box(o.x + 7, o.y - 22, 9, 10, 2, '#c9a24a'); label(o.x, o.y + 30, q.n, '#9fe8ff', 13.5); if (o.h > 0) { c.lineWidth = 5; c.strokeStyle = 'rgba(0,0,0,.5)'; c.beginPath(); c.ellipse(o.x, o.y + 6, 46, 24, 0, 0, TAU); c.stroke(); c.strokeStyle = '#9fe8ff'; c.beginPath(); c.ellipse(o.x, o.y + 6, 46, 24, 0, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(o.h, 0, 1)); c.stroke(); } } return;
      }
      if (k === 4) { const l = dogLv(), it = D.run && R.take ? R.bag.find((q) => q.id === R.take[0]) : null; hnd(c, D.x, D.y, { s: dogSize(l), f: D.f, ph: D.ph, mv: D.mv, bite: D.bite, lv: l, lie: D.born > 0, wag: !D.mv && !D.e && !P.dead, t: W.t, white: D.flash > 0, item: it ? RC[it.r] : '' }); if (W.t < 3.2 && !P.dead) label(D.x, D.y + 25, G.dogName(), '#d8cdbd', 11.5); return; }
      if (k === 2) { if (e4(o)) { c.strokeStyle = o.lord ? o.col : o.ep ? o.ep.col : 'rgba(199,139,255,.8)'; c.lineWidth = 2.5; c.beginPath(); c.ellipse(o.x, o.y + 8, o.r * 1.5, o.r * 0.75, 0, 0, TAU); c.stroke(); } if (o.sqT > 0 && o.k !== 'boss' && !(o.z > 0)) lean(o); else if (o.flash > 0 && o.k !== 'boss') { c.save(); c.translate(o.x, o.y + 8); c.scale(1.13, 0.87); c.translate(-o.x, -o.y - 8); beast(o); c.restore(); } else if (o.z > 0) { el(o.x, o.y + 8, o.r * 0.9, o.r * 0.4, 'rgba(0,0,0,.4)'); c.save(); c.translate(0, -o.z); beast(o); c.restore(); } else beast(o); if (o.k !== 'imp') drawMore(o); }
      if (k === 3) {
        if (P.dead) { c.save(); c.translate(P.x, P.y); c.rotate(Math.min(1, P.dead * 4) * 1.5); fig(c, 0, 0, Object.assign(heroLook(R.eq), { a: 0, sw: 0, side: 1, ph: 0, mv: false })); c.restore(); if (P.dead > 0.5) { c.globalAlpha = clamp((P.dead - 0.5) * 1.6, 0, 0.9); fig(c, P.x, P.y - (P.dead - 0.5) * 34, { body: '#2f7a62', skin: '#a8f0d6', cape: '#1d5646', helm: '#3f9a7c', eye: '#04130e', w: heroLook(R.eq).w, wc: '#a8f0d6', a: 0, sw: 0, side: 1, ph: 0, mv: false }); c.globalAlpha = 1; } } else {
          SR.under(); const big = SR.size();
          if (P.rc > 0 && !P.roll) { c.lineCap = 'round'; c.lineWidth = 2.5; c.strokeStyle = 'rgba(190,225,240,.5)'; c.beginPath(); c.ellipse(P.x, P.y + 8, 19, 9, 0, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - P.rc / ROLL.cd)); c.stroke(); }
          if (P.roll) { const q = P.roll, pr = 1 - q.t / ROLL.t, s = Math.cos(q.a) >= 0 ? 1 : -1, l = Object.assign(heroLook(R.eq), SR.look(), { s: big, a: 0, sw: 0, side: 1, ph: 0, mv: false }); el(P.x, P.y + 8, 14, 6, 'rgba(0,0,0,.4)'); for (let i = 2; i >= 0; i--) { c.save(); c.globalAlpha = [1, 0.34, 0.16][i]; c.translate(P.x - Math.cos(q.a) * i * 17, P.y - 11 - Math.sin(q.a) * i * 17); c.rotate(s * (pr - i * 0.1) * TAU); c.scale(0.92, 0.92); c.translate(0, 12); fig(c, 0, 0, l); c.restore(); } } else { arc(); const bk = R.box && !W.boxD && !W.boxJ, ba = P.sw > 0 ? P.swA : P.a, bu = Math.sin(ba) < -0.75; if (bk && !bu) packBox(P.x, P.y, ba, boxR(R.box)); if (P.inv > 0.13 && Math.sin(W.t * 46) > 0) c.globalAlpha = 0.45; fig(c, P.x, P.y, (LOUD.on ? V.rim : Object)(Object.assign(heroLook(R.eq), artLook(), SR.look(), { s: big, a: P.sw > 0 ? P.swA : P.a, sw: P.sw, side: P.side, ph: P.mv ? P.ph : W.t * 5, mv: P.mv, white: P.flash > 0.05 }))); c.globalAlpha = 1; if (bk && bu) packBox(P.x + (Math.cos(ba) >= 0 ? 8 : -8), P.y, ba, boxR(R.box)); }
          SR.over();
          if (buff && !SR.on()) { const q = SHRINE[buff.k], z = 1 + Math.sin(W.t * 6) * 0.05; c.strokeStyle = q[1]; c.lineWidth = 2.5; c.globalAlpha = buff.t < 4 ? 0.35 + Math.abs(Math.sin(W.t * 7)) * 0.5 : 0.8; c.beginPath(); c.ellipse(P.x, P.y + 8, 24 * z, 12 * z, 0, 0, TAU); c.stroke(); c.globalAlpha = 1; label(P.x, P.y + 32, `${q[0]} ${Math.ceil(buff.t)}`, q[1], 12); }
          if (P.home > 0) { const q = 1 - P.home / 2; el(P.x, P.y + 8, 34, 17, 'rgba(116,184,255,.22)'); c.lineCap = 'round'; c.lineWidth = 5; c.strokeStyle = 'rgba(0,0,0,.5)'; c.beginPath(); c.arc(P.x, P.y - 12, 36, 0, TAU); c.stroke(); c.strokeStyle = '#8fc6ff'; c.beginPath(); c.arc(P.x, P.y - 12, 36, -Math.PI / 2, -Math.PI / 2 + TAU * q); c.stroke(); }
          if (P.sh > 0) { const q = clamp(P.sh / (shieldMax() || 1), 0, 1); el(P.x, P.y - 10, 24, 27, `rgba(116,184,255,${0.08 + q * 0.14})`); c.strokeStyle = `rgba(150,205,255,${0.35 + q * 0.5})`; c.lineWidth = 2; c.beginPath(); c.ellipse(P.x, P.y - 10, 24, 27, 0, 0, TAU); c.stroke(); }
        }
      }
    });
    W.zones.forEach((z) => { if (z.t < 0 || !(z.met || z.lob)) return; const p = clamp(z.t / z.T, 0, 1); if (z.lob) { const x = z.lob[0] + (z.x - z.lob[0]) * p, y = z.lob[1] + (z.y - z.lob[1]) * p - Math.sin(p * Math.PI) * 74; el(x, y, 9, 9, 'rgba(0,0,0,.35)'); el(x, y, 7, 7, SPIT[W.zi]); el(x - 2, y - 2, 2.4, 2.4, '#fff'); return; } const [a, b, d] = z.met === true ? ['rgba(95,224,176,.35)', '#1d5646', '#a8f0d6'] : z.met, h = (1 - p) * 250, x = z.x + h * 0.35, y = z.y - h, r = Math.min(20, z.r * 0.36); el(x, y, r * 1.55, r * 1.55, a); el(x, y, r, r, b); el(x - r * 0.25, y - r * 0.25, r * 0.5, r * 0.5, d); });
    W.kn.forEach((k) => {
      if (KNP[k.k]) return KNP[k.k](k); if (k.k === 'wave' && waveC()) return crescent(k.x, k.y, k.a, k.r * 1.3, waveC(), k.home ? 1 : 1 - k.t / k.T * 0.4);
      if (k.k === 'fire') { const z = k.big || 1; for (let i = 3; i > 0; i--) el(k.x - Math.cos(k.a) * i * 8 * z, k.y - Math.sin(k.a) * i * 8 * z, (9 - i * 2) * z, (9 - i * 2) * z, `rgba(255,${130 - i * 26},40,${0.5 - i * 0.11})`); el(k.x, k.y, 14 * z, 14 * z, 'rgba(255,120,40,.35)'); el(k.x, k.y, 8 * z, 8 * z, '#ff9a3a'); el(k.x, k.y, 4 * z, 4 * z, '#fff2c0'); return; }
      c.save(); c.translate(k.x, k.y); c.rotate(k.a);
      if (k.k === 'arrow') { c.scale(k.r / 8, k.r / 8); if (k.glow) { el(0, 0, 24, 8, 'rgba(255,214,110,.3)'); el(6, 0, 11, 6, 'rgba(255,240,180,.55)'); } const g = c.createLinearGradient(-46, 0, 8, 0); g.addColorStop(0, 'rgba(255,236,190,0)'); g.addColorStop(1, k.pierce ? 'rgba(255,214,120,.85)' : 'rgba(255,236,190,.5)'); c.fillStyle = g; c.beginPath(); c.moveTo(-46, 0); c.lineTo(4, -3.4); c.lineTo(4, 3.4); c.fill(); c.strokeStyle = '#d9c8a0'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(-16, 0); c.lineTo(6, 0); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(12, 0); c.lineTo(4, -4); c.lineTo(4, 4); c.fill(); } else if (k.k === 'knife') blade('dagger', k.kind === 'back' ? ART.dagger[2].c : '#ffe9a8'); else { c.globalAlpha = 0.85 * (1 - k.t / k.T * 0.7); c.fillStyle = k.k === 'lance' ? '#ffe9a8' : '#a8dcff'; c.beginPath(); if (k.k === 'lance') { c.moveTo(k.r * 2, 0); c.lineTo(-k.r * 2, -k.r * 0.6); c.lineTo(-k.r, 0); c.lineTo(-k.r * 2, k.r * 0.6); } else { c.arc(-k.r * 0.7, 0, k.r * 1.2, -1.1, 1.1); c.quadraticCurveTo(k.r * 0.2, 0, -k.r * 0.7 + k.r * 1.2 * Math.cos(1.1), -k.r * 1.2 * Math.sin(1.1)); } c.fill(); }
      c.restore();
    });
    W.met.forEach((q) => { if (q.t < 0) return; const p = clamp(q.t / q.T, 0, 1), h = (1 - p) * 230; if (q.big || q.berg) return bigMet(q, p, h); if (q.arrow) { if (q.lance) { c.strokeStyle = 'rgba(255,206,110,.35)'; c.lineWidth = 15; c.beginPath(); c.moveTo(q.x, q.y - h - 96); c.lineTo(q.x, q.y - h); c.stroke(); } c.strokeStyle = '#ffe9a8'; c.lineWidth = q.lance ? 5 : 2.4; c.beginPath(); c.moveTo(q.x, q.y - h - (q.lance ? 84 : 26)); c.lineTo(q.x, q.y - h); c.stroke(); } else { el(q.x, q.y, q.r * p, q.r * p * 0.6, 'rgba(255,190,80,.25)'); el(q.x + h * 0.4, q.y - h, 20, 20, 'rgba(255,120,40,.4)'); el(q.x + h * 0.4, q.y - h, 13, 13, st.d.icemeteor ? '#4a8ab0' : '#8a3a1c'); el(q.x + h * 0.4 - 3, q.y - h + 3, 7, 7, st.d.icemeteor ? '#d8f2ff' : '#ffb04a'); } });
    if (st.a.orbit && !P.dead) { if (LOUD.on) V.faint(drawBlades); else drawBlades(); } drawSouls();
    W.shots.forEach((s) => { if (s.cut) { c.save(); c.translate(s.x, s.y); c.rotate(Math.atan2(s.vy, s.vx)); c.globalAlpha = 0.9; c.fillStyle = s.col; c.beginPath(); c.arc(-8, 0, 17, -1.1, 1.1); c.quadraticCurveTo(3, 0, -8 + 17 * Math.cos(1.1), -17 * Math.sin(1.1)); c.fill(); c.restore(); return; } el(s.x, s.y, s.r + 3, s.r + 3, 'rgba(255,255,255,.18)'); el(s.x, s.y, s.r, s.r, s.col); el(s.x - 2, s.y - 2, s.r * 0.35, s.r * 0.35, '#fff'); });
    W.parts.forEach((p) => { c.globalAlpha = 1 - p.t / p.T; c.fillStyle = p.col; c.fillRect(p.x - p.z / 2, p.y - p.z / 2, p.z, p.z); }); c.globalAlpha = 1;
    W.coin.forEach((q) => { const w2 = Math.abs(Math.cos(q.t * 11 + q.vx)) * 4.4 + 1; el(q.x, q.y, w2, 5, '#a8741c'); el(q.x, q.y - 0.8, w2 * 0.8, 4, '#ffd666'); });
    rite('over');
    EP.over();
    land('over');
    // 횃불이 닿는 데까지만 밝다. 지옥문 안은 더 멀리까지 붉게 보인다
    const dark = W.dark && !W.pen, deep = W.zi === 3 && !W.hell && !W.pen, up = clamp(W.dawn / 2, 0, 1), gl = c.createRadialGradient(E.x, E.y, dark ? 34 : 60, E.x, E.y, (rite('see') || (!W.pen && !dark && land('see')) || (dark ? ODD.see : W.pen ? 372 : deep ? 276 + up * 160 : W.rest ? 430 : 318)) + Math.sin(W.t * 7) * 3 + Math.sin(W.t * 17) * 2); gl.addColorStop(0, up ? `rgba(255,196,96,${0.09 + up * 0.12})` : 'rgba(255,140,50,.09)'); gl.addColorStop(0.4, up ? `rgba(255,150,60,${0.05 + up * 0.1})` : deep ? 'rgba(14,10,44,.24)' : 'rgba(40,12,4,.2)'); gl.addColorStop(1, W.hell ? 'rgba(46,7,3,.74)' : dark ? 'rgba(2,2,7,.975)' : up ? `rgba(60,26,10,${0.92 - up * 0.52})` : deep ? 'rgba(4,3,14,.93)' : W.rest ? 'rgba(24,9,3,.7)' : 'rgba(5,2,3,.9)'); c.fillStyle = gl; dusk(cx, cy);
    rite('glow');
    EP.glow();
    land('glow');
    const see = W.dark ? 96 : 170; if ((deep && !up) || W.dark) W.en.forEach((e) => { const d = Math.hypot(e.x - P.x, e.y - P.y); if (d < see || e.k === 'boss' || e.box || e.k === 'seal') return; c.globalAlpha = clamp((d - see) / 70, 0, 1) * (Math.sin(W.t * 1.3 + e.ph * 3) > -0.94 ? 0.9 : 0); const s = e.r / 12, t = e.look != null ? e.look : e.k === 'mob' || e.k === 'elite' ? e.tr[0] : '', f = Math.cos(e.a) >= 0 ? 1 : -1, q = EYES[t], [x, y, g] = q ? [q[0] * s * f, q[1] * s, q[2] * s] : [1.4 * f * s, 20.5 * s, 2.2 * s]; el(e.x + x - g, e.y - y, 1.9, 1.6, '#ffd27a'); el(e.x + x + g, e.y - y, 1.9, 1.6, '#ffd27a'); c.globalAlpha = 1; }); // 어둠 속에는 눈만 보인다
    if (W.task) drawGlow(cx, cy);
    SR.glow(cx, cy);
    XG.glow();
    if (W.wrath) W.en.forEach((e) => { // 깨어난 성: 악마의 눈이 붉게 탄다
      if ((e.k !== 'mob' && e.k !== 'elite') || e.lord || e.box || e.flash > 0 || e.x < cx - 20 || e.x > cx + VW + 20 || e.y < cy - 20 || e.y > cy + vh + 40) return; const s = e.r / 12, t = e.look != null ? e.look : e.tr[0], f = Math.cos(e.a) >= 0 ? 1 : -1, q = EYES[t], [x, y, g] = q ? [q[0] * s * f, q[1] * s, q[2] * s] : [1.4 * f * s, 20.5 * s, 2.2 * s], yy = e.y - y - (e.z || 0), z = (W.wrath > 1 ? 1.35 : 1.1) * Math.max(1, s * 0.85);
      [-g, g].forEach((o) => { el(e.x + x + o, yy, 3.4 * z, 3 * z, 'rgba(255,40,20,.4)'); el(e.x + x + o, yy, 1.7 * z, 1.4 * z, '#ff6a4a'); });
    });
    if (W.boxJ) { const q = W.boxJ, k = clamp(q.t / 0.3, 0, 1), o = clamp((q.t - 1.55) / 0.35, 0, 1), pop = q.t > 0.6 ? Math.max(0, 1 - (q.t - 0.6) * 4) : 0, x = P.x + (q.t < 0.6 ? Math.sin(q.t * 70) * q.t * 5 : 0), low = Math.max(P.y - 78, cy + Math.max(topY + 96, vh * 0.28, jobY + 48) + 50), y = P.y - 11 + (low - P.y + 11) * Math.sin(k * Math.PI / 2) * (1 - o), z = (19 + 25 * k) * (1 - 0.55 * o) * (1 + pop * 0.5), col = RC[q.c]; el(x, y, z * 0.95, z * 0.95, col + '3c'); drawIcon(c, { s: 'box' }, x, y, z, col); if (pop > 0) { c.globalAlpha = pop * (calm ? 0.3 : 0.8); el(x, y, z * 0.8, z * 0.7, '#fff'); c.globalAlpha = 1; } }
    if (LOUD.on) V.rings();
    W.bolts.forEach((b) => { if (b.t < 0 || b.hid) return; const p = b.t / b.T, dm = LOUD.on ? V.dim(b) : 1; c.globalAlpha = (1 - p) * dm; c.strokeStyle = b.col; if (b.draw) return b.draw(p); if (SHOW[b.k]) return SHOW[b.k](b, p); if (b.k === 'shape') { c.globalAlpha = (1 - p) * 0.75; trace(b.z, 1); c.fillStyle = b.col; c.fill(); return; } if (b.k === 'bang') { c.globalAlpha = Math.min(1, (1 - p) * 3); label(b.x, b.y - Math.sin(Math.min(1, p * 3) * Math.PI / 2) * 9, '!', b.col, 28 * (p < 0.15 ? 0.6 + p * 4 : 1.2 - Math.min(0.2, (p - 0.15) * 2))); } else if (b.k === 'star') { const r = b.r * (0.55 + 0.6 * p), n = b.r * 0.17 * (1 - p * 0.8); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 1 - p * p; c.fillStyle = b.col; c.beginPath(); for (let i = 0; i < 8; i++) { const q = b.a + i * Math.PI / 4, l = i % 2 ? n : i % 4 ? r * 0.6 : r; c.lineTo(b.x + Math.cos(q) * l, b.y + Math.sin(q) * l); } c.fill(); c.globalCompositeOperation = 'source-over'; } else if (b.k === 'night') { c.globalAlpha = (1 - p) * 0.9; c.fillStyle = '#08021a'; c.beginPath(); c.rect(b.x - b.r, b.y - b.r, b.r * 2, b.r * 2); b.safe.forEach((s) => { c.moveTo(s.x + s.r, s.y); c.arc(s.x, s.y, s.r, 0, TAU); }); c.fill('evenodd'); } else if (b.k === 'tile') { c.globalAlpha = (1 - p) * 0.75; c.fillStyle = b.col; c.fillRect(b.x - b.r, b.y - b.r, b.r * 2, b.r * 2); } else if (b.k === 'ring') { c.lineWidth = (6 * (1 - p) + 1) * dm; c.beginPath(); c.arc(b.x, b.y, b.r * (0.4 + 0.6 * p), 0, TAU); c.stroke(); } else if (b.k === 'cut') { c.lineCap = 'round'; [[9, b.col], [3, '#fff']].forEach(([z, col]) => { c.lineWidth = z * (1 - p) + 0.5; c.strokeStyle = col; c.beginPath(); c.moveTo(b.x, b.y); c.lineTo(b.x2, b.y2); c.stroke(); }); } else { for (let q = 0; q < 2; q++) { c.lineWidth = q ? 1.6 : 5; c.strokeStyle = q ? '#fff' : b.col; c.beginPath(); c.moveTo(b.x, b.y); for (let i = 1; i < 6; i++) c.lineTo(b.x + (b.x2 - b.x) * i / 6 + rnd(-9, 9), b.y + (b.y2 - b.y) * i / 6 + rnd(-9, 9)); c.lineTo(b.x2, b.y2); c.stroke(); } } }); c.globalAlpha = 1;
    formDraw('over'); // 무기의 큰 그림 위에 붉은 자리의 둘레와 적의 이름, 체력이 온다
    if (LOUD.on) V.red(); // 적의 붉은 자리는 내 빛에 묻히지 않는다
    // 이름, 체력, 숫자
    W.en.forEach((e) => {
      if (e.x < cx - 110 || e.x > cx + VW + 110 || e.y < cy - 40 || e.y > cy + vh + 130) return; const top = e.y - (e.k === 'boss' ? 92 : e.r * (e.ep && !e.ep.plain ? 3.3 : 2.6) + 10), sp = e.k === 'ghost' || e.k === 'mine';
      if (e.k !== 'boss' && (e.hp < e.max || e.k !== 'mob')) { const w2 = e.k === 'mob' ? 26 : 52; c.fillStyle = 'rgba(0,0,0,.7)'; c.fillRect(e.x - w2 / 2 - 1, top - 1, w2 + 2, 6); c.fillStyle = sp ? '#5fe0b0' : '#d8392f'; c.fillRect(e.x - w2 / 2, top, w2 * clamp(e.hp / e.max, 0, 1), 4); }
      if (sp && !(W.pen && W.pen.me && e.k === 'mine')) { label(e.x, top - 8, e.k === 'mine' ? `${e.n}  ${loads(e)}` : `${e.items[0].n}  마기 ${e.items[0].gr}`, e.k === 'mine' ? '#5fe0b0' : RC[e.items[0].r], 12.5); if (e.k === 'ghost' && !(W.tomb && e.aw)) label(e.x, top - 24, e.n, '#5fe0b0', 13); if (W.tomb && e.k === 'ghost' && W.en.filter((o) => o.k === 'ghost').length === 1) label(e.x, top - 41, '영웅 장비', '#c78bff', 14.5); } else if (e.k === 'elite' && !e.lord) label(e.x, top - 7, e.n, e.hunt ? '#ff5a4a' : e.ep ? e.ep.col : '#c78bff', e.hunt ? 14 : 12.5); else if (e.k === 'imp') label(e.x, top - 7, '보물 임프' + (e.aw ? ' ' + Math.ceil(e.life) : ''), '#ffce5a', 13);
      if (e.bl) label(e.x + e.r + 9, e.y, String(e.bl), '#ff5a4a', 13); if (e.ice > 0) { box(e.x - e.r - 4, e.y - e.r * 2.2, e.r * 2 + 8, e.r * 2.2 + 12, 5, 'rgba(150,215,255,.45)'); } else if (e.stun > 0 && e.k !== 'mob') label(e.x, e.k === 'boss' ? top - 6 : e.y + e.r + 18, e.op > W.t ? e.opS : '기절', '#ffd84a', 12);
    });
    W.en.forEach((e) => { if (e.items && (e.k === 'ghost' || e.k === 'mine') && e.hp > 0 && !(W.pen && W.pen.me) && hintOf(e, e.items)) findMark(e.x, e.y - e.r * 2.6 - (e.k === 'ghost' ? 56 : 40), e.hn); });
    artTop(); bkTop();
    XG.top();
    if (LOUD.on) V.tags();
    const tags = []; W.drops.forEach((q) => { // 이름표끼리 겹치면 아래로 비켜 준다
      if (q.t <= 0.35 || (LOUD.on && !V.tag(q))) return; const s = q.it.n + (q.it.gr ? ` 마기 ${q.it.gr}` : ''), z = q.it.r >= 3 ? 13 : 11, w = s.length * z * 0.46; let y = q.y + 20; for (let i = 0; i < tags.length; i++) { const t = tags[i]; if (Math.abs(t.y - y) < 13 && Math.abs(t.x - q.x) < t.w + w) { y = t.y + 14; i = -1; } }
      tags.push({ x: q.x, y, w }); label(q.x, y, s, RC[q.it.r], z);
    });
    if (!P.dead) { const q = clamp(R.hp / st.hp, 0, 1); c.fillStyle = 'rgba(0,0,0,.75)'; c.fillRect(P.x - 21, P.y - 45, 42, 7); c.fillStyle = q < 0.35 ? '#ff5a4a' : '#7fd07a'; c.fillRect(P.x - 20, P.y - 44, 40 * q, 5); if (P.sh > 0) { c.fillStyle = '#74b8ff'; c.fillRect(P.x - 20, P.y - 44, 40 * clamp(P.sh / st.hp, 0, 1), 2); } }
    W.nums.forEach((n) => { const p = n.t / (n.T || 0.75); c.globalAlpha = p < 0.6 ? 1 : 1 - (p - 0.6) / 0.4; label(n.x, n.y - p * 26, n.s, n.col, n.z * (p < 0.12 ? 1.5 - p * 4 : 1)); }); c.globalAlpha = 1; c.restore(); lid = null;
    // 화면 밖에 있는 것 가리키기
    const pins = combo.n >= 5 && !SR.wait() ? [[VW - 48, 178], [VW - 48, 225]] : [], ty = topY + 20, mark0 = (o, col, s) => { const x = o.x - cx, y = o.y - cy; if (x > 10 && x < VW - 10 && y > topY && y < botY) return; const mx = VW / 2, my = vh * 0.45, a = Math.atan2(y - my, x - mx), kx = (VW / 2 - 24) / Math.abs(Math.cos(a) || 0.001), ky = (vh * 0.45 - 105) / Math.abs(Math.sin(a) || 0.001), k = Math.min(kx, ky); let ax = mx + Math.cos(a) * k, ay = Math.min(botY - 34, Math.max(my + Math.sin(a) * k, ty + 36 + (LOUD.on ? V.low() : 0))); if (ax < Math.max(132, jobR + 26)) ay = Math.max(ay, jobY + 16); const low = ax > ultX - 16 ? Math.min(botY - 34, ultY - 36) : botY - 34; ay = Math.min(ay, low);
      let gx = 0; for (let i = 0; i < 5; i++) { const q = pins.find((q) => Math.abs(q[0] - ax) < 44 && Math.abs(q[1] - ay) < 34); if (!q) break; const ny = q[1] + (q[1] > my ? -38 : 38); if (ky < kx || ny > low) { gx = gx || (q[0] > VW / 2 ? -46 : 46); if (q[0] + gx < (ay < jobY + 16 ? Math.max(132, jobR + 26) : 24) || q[0] + gx > VW - 24) gx = -gx; ax = q[0] + gx; } else ay = ny; } pins.push([ax, ay]); c.save(); // 가리키는 것끼리 겹치면 안쪽으로 비켜 준다
      c.translate(ax, ay); c.rotate(a); c.fillStyle = col; c.strokeStyle = 'rgba(0,0,0,.7)'; c.lineWidth = 3; c.beginPath(); c.moveTo(12, 0); c.lineTo(-7, -8); c.lineTo(-3, 0); c.lineTo(-7, 8); c.closePath(); c.stroke(); c.fill(); c.restore(); if (typeof s === 'function') s(clamp(ax, 34, VW - 34), ay + 25); else label(clamp(ax, 34, VW - 34), ay + 24, s, col, 11.5); }, mark = LOUD.on ? V.pin : mark0; // s 는 이름이나 작은 표를 그리는 함수
    SR.pins(mark);
    W.en.forEach((e) => { if (e.hunt) mark(e, '#ff4a2a', '사냥개'); if (e.k === 'imp') mark(e, '#ffce5a', '보물 임프'); if (e.k === 'mine') mark(e, '#5fe0b0', '타락한 나'); if (e.k === 'ghost') mark(e, RC[e.items[0].r], '타락자'); }); W.objs.forEach((o) => { if (o.k === 'shop') mark(o, '#ffce5a', '상인'); if (o.k === 'cage' && !o.used) mark(o, '#9fe8ff', '갇힌 사람'); if (o.k === 'chest' && !o.used && R.kind === 'vault') mark(o, '#e0a53a', '상자'); }); if (W.boxD && W.boxD.t > 0.5) mark(W.boxD, RC[W.boxD.c], '상자'); W.drops.forEach((q) => { if (q.it.r === 4 && q.t > 0.35 && !q.far) mark(q, '#ffab3d', '전설'); }); taskPins(LOUD.on ? V.goal : mark); XG.pins(mark);
    W.objs.forEach((o) => { if (o.k === 'anvil' && !o.used) mark(o, '#ffb45a', '모루'); }); W.drops.forEach((q) => { if (q.it.r < 4 && q.t > 0.35 && !q.far && hintOf(q, [q.it])) mark(q, '#ffce5a', q.hn > 1 ? '최종 진화 ?' : '조합 ?'); });
    if (LOUD.on) V.flush(mark0, cx, cy); // 모아 둔 화살표 가운데 셋만 그린다
    if (combo.n >= 5 && !SR.wait()) { const up = LOUD.on ? V.pop() : 0, r = rage(), z = 26 + r * 5 + up * 16 + Math.max(0, combo.t - comboT() + 0.2) * 40; label(VW - 48, 206, String(combo.n), ['#e9e4dc', '#ffce5a', '#ff8a3a', '#ff4a2a'][r], z); label(VW - 48, 224, r ? COMBO[r - 1][1] : '연속 처치', up > 0 ? '#ffce5a' : '#c9bdae', 12 + up * 11); c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(VW - 74, 230, 52, 4); c.fillStyle = '#ff8a3a'; c.fillRect(VW - 74, 230, 52 * clamp(combo.t / comboT(), 0, 1), 4); }
    const b = W.en.find((e) => (W.pen && W.pen.me ? e.k === 'mine' : e.k === 'boss' || e.lord) || (W.hell && W.hell.on ? null : W.en.find((e) => e.k === 'mine' && e.aw))); if (!b && W.hell) { if (W.hell.on) label(VW / 2, ty + 10, '0:' + String(Math.ceil(W.hell.t)).padStart(2, '0'), W.hell.t < 10 ? '#ffce5a' : '#ff8a6a', 27); else label(VW / 2, ty, '토벌 완료', '#ffce5a', 13); }
    if (!b && W.task && W.task !== 'sweep') taskBar(ty); else if (!b && W.goal) { const q = clamp(W.got / W.goal, 0, 1); label(VW / 2, ty, W.lord === 2 ? '토벌 완료' : `토벌 ${Math.floor(q * 100)}%`, W.lord === 2 ? '#ffce5a' : '#c9bdae', 13); if (!W.lord) { c.fillStyle = 'rgba(0,0,0,.7)'; c.fillRect(VW / 2 - 61, ty + 5, 122, 6); c.fillStyle = '#a8743a'; c.fillRect(VW / 2 - 60, ty + 6, 120 * q, 4); } }
    if (b && !twinBars(ty)) { label(VW / 2, ty, b.n + (b.sy ? '  ' + WTYPE[b.sy].n : b.rg ? '  격노' : ''), b.sy ? '#5fe0b0' : '#ff5a4a', 17); c.fillStyle = 'rgba(0,0,0,.75)'; c.fillRect(39, ty + 7, VW - 78, 12); c.fillStyle = b.sy ? '#3fb98e' : '#d8392f'; c.fillRect(41, ty + 9, (VW - 82) * clamp(b.hp / b.max, 0, 1), 8); }
    rite('hud', VW, ty);
    XG.hud();
    if (W.t < 0.5) { c.fillStyle = `rgba(0,0,0,${1 - W.t / 0.5})`; c.fillRect(0, 0, VW, vh); } // 새 층은 어둠에서 밝아진다
    drawShout(cy);
    if (LOUD.on) V.draw(findDraw); else if (W.ban) {
      const q = W.ban, y = Math.max(topY + 96, vh * 0.28, jobY + 48), z = Math.min(36, 350 / q.s.length) * (1 + Math.max(0, 0.16 - q.t) * 2.4); c.globalAlpha = clamp(Math.min(q.t * 7, (q.T - q.t) * 2.6), 0, 1); const g = c.createLinearGradient(0, 0, VW, 0); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, 'rgba(0,0,0,.6)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, y - 40, VW, q.sub ? 78 : 56); const half = Math.max(Math.min(36 * q.s.length, 350) * 0.47, Math.min(14.5 * q.sub.length, 470) * 0.4); if (ultY < y + 30) q.dx = Math.min(q.dx || 0, Math.max(ultX - 6 - VW / 2 - half, half + 6 - VW / 2)); c.translate(q.dx || 0, 0); if (q.duo) findDraw(q, y); if (q.it) { el(VW / 2, y - 62, 42, 36, q.col + '33'); drawIcon(c, q.it, VW / 2, y - 62, 54 * (1 + Math.max(0, 0.2 - q.t) * 2), q.it.r ? RC[q.it.r] : '#d8cdbd'); } // 줍는 카드에 밀려 올라온 필살기 단추와 겹치면 왼쪽으로 비켜 준다
      c.textAlign = 'center'; c.lineJoin = 'round'; c.font = `800 ${z}px "Nanum Myeongjo","Noto Serif KR","Noto Serif CJK KR",AppleMyungjo,Batang,serif`; c.lineWidth = 5; c.strokeStyle = 'rgba(0,0,0,.85)'; c.strokeText(q.s, VW / 2, y); c.fillStyle = q.col; c.fillText(q.s, VW / 2, y); if (q.sub) label(VW / 2, y + 25, q.sub, '#e9e4dc', Math.min(14.5, 470 / q.sub.length)); c.globalAlpha = 1; c.translate(-(q.dx || 0), 0);
    }
    const serif = (s, x, y, z, col, lw) => { c.textAlign = 'center'; c.lineJoin = 'round'; c.font = `800 ${z}px "Nanum Myeongjo","Noto Serif KR","Noto Serif CJK KR",AppleMyungjo,Batang,serif`; c.lineWidth = lw; c.strokeStyle = 'rgba(0,0,0,.88)'; c.strokeText(s, x, y); c.fillStyle = col; c.fillText(s, x, y); };
    const veil = (y, h, a) => { const g = c.createLinearGradient(0, y - h, 0, y + h); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, `rgba(0,0,0,${a})`); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, y - h, VW, h * 2); };
    if (!W.say || W.say.hold || W.cine) sayY = -99; else { const q = W.say, y = sayY = LOUD.on ? V.sayAt() : W.ban ? Math.max(topY + 96, vh * 0.28, jobY + 48) + 62 : Math.max(jobY + 30, ty + 92); c.globalAlpha = clamp(Math.min(q.t * 6, (q.T - q.t) * 3), 0, 1); veil(y - 5, 26, 0.6); serif(q.s, VW / 2, y, Math.min(17, 350 / q.s.length), '#ffe3cf', 4); c.globalAlpha = 1; }
    if (W.cine) { // 보스 등장: 어두워지며 이름과 첫마디
      const q = W.cine, a = clamp(Math.min(q.t * 4, (q.T - q.t) * 4), 0, 1), b = clamp((q.t - 0.35) * 5, 0, 1) * a, y = Math.min(botY - 146, vh * 0.56), s = `“${word('in')}”`; c.fillStyle = `rgba(0,0,0,${0.62 * a})`; c.fillRect(0, 0, VW, topY + 34 * a); c.fillRect(0, y + 74 - 34 * a, VW, vh);
      c.globalAlpha = b; veil(y, 74, 0.8); serif(q.e.n, VW / 2, y, Math.min(38, 330 / q.e.n.length) * (1 + (1 - b) * 0.3), '#ff6a4a', 6); serif(s, VW / 2, y + 32, Math.min(16.5, 350 / s.length), '#ffe3cf', 4); c.globalAlpha = 1;
    }
    if (W.cut && !calm) { // 필살기 장면: 비스듬한 띠에 영웅과 이름
      const q = W.cut, p = q.t / q.T, a = clamp(Math.min(p * 7, (1 - p) * 6), 0, 1), y = vh * 0.4, h = 76 * a, k = 24; c.fillStyle = `rgba(0,0,0,${0.55 * a})`; c.fillRect(0, 0, VW, vh); c.save();
      c.beginPath(); c.moveTo(-9, y - h + k); c.lineTo(VW + 9, y - h - k); c.lineTo(VW + 9, y + h - k); c.lineTo(-9, y + h + k); c.closePath(); const g = c.createLinearGradient(0, 0, VW, 0); (q.e ? ['#061d17', '#1f7d62', '#0a3a2d'] : ['#4a0d09', '#a82416', '#2c0907']).forEach((v, i) => g.addColorStop(i / 2, v)); c.fillStyle = g; c.fill(); c.strokeStyle = q.e ? '#8ff0cc' : '#ffce5a'; c.lineWidth = 3; c.stroke(); c.clip();
      for (let i = 0; i < 18; i++) { const x = (i * 131 + q.t * 1700) % (VW + 260) - 130, yy = y - 92 + i * 10.6; c.strokeStyle = `rgba(255,222,160,${0.1 + i % 3 * 0.09})`; c.lineWidth = 1.5 + i % 2; c.beginPath(); c.moveTo(x, yy); c.lineTo(x - 120, yy + 14); c.stroke(); }
      if (q.e) fig(c, VW - 84 - p * 22, y + 92, Object.assign(W.fall.look(q.e), { s: 5.4, a: Math.PI + 0.35, sw: 0, rest: Math.PI + 0.62, side: 1, ph: 0, mv: false })); else fig(c, 84 + p * 22, y + 92, Object.assign(heroLook(R.eq), { s: 5.4, a: -0.35, sw: 0, rest: -0.62, side: 1, ph: 0, mv: false })); c.restore();
      const z = Math.min(56, 208 / q.n.replace(' ', '').length) * (1 + (1 - Math.min(1, p * 5)) * 0.5); c.globalAlpha = a; c.textAlign = 'center'; c.lineJoin = 'round'; c.font = `800 ${z}px "Nanum Myeongjo","Noto Serif KR","Noto Serif CJK KR",AppleMyungjo,Batang,serif`; c.lineWidth = 7; c.strokeStyle = q.e ? 'rgba(2,16,12,.9)' : 'rgba(20,4,2,.9)'; c.strokeText(q.n, VW * (q.e ? 0.34 : 0.66), y + z * 0.3); c.fillStyle = q.e ? '#d6fff0' : '#ffe9b8'; c.fillText(q.n, VW * (q.e ? 0.34 : 0.66), y + z * 0.3); c.globalAlpha = 1;
    }
    if (inp.on) { const x = inp.sx / sc, y = inp.sy / sc, dx = inp.x / sc - x, dy = inp.y / sc - y, d = Math.hypot(dx, dy) || 1, m = Math.min(d, 38); c.strokeStyle = 'rgba(255,255,255,.28)'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, 38, 0, TAU); c.stroke(); el(x + dx / d * m, y + dy / d * m, 16, 16, 'rgba(255,255,255,.3)'); }
    SR.tint(); SR.hud(cx, cy, pins);
    if (W.curse && !P.dead) { const g = c.createRadialGradient(VW / 2, vh / 2, vh * 0.3, VW / 2, vh / 2, vh * 0.66); g.addColorStop(0, 'rgba(120,40,210,0)'); g.addColorStop(1, `rgba(138,48,230,${0.38 + Math.sin(W.t * 2.2) * 0.08})`); c.fillStyle = g; c.fillRect(0, 0, VW, vh); } // 저주의 방은 가장자리가 보랏빛이다
    if (R.hp < st.hp * 0.3 && !P.dead) { const g = c.createRadialGradient(VW / 2, vh / 2, vh * 0.3, VW / 2, vh / 2, vh * 0.68); g.addColorStop(0, 'rgba(180,0,0,0)'); g.addColorStop(1, `rgba(180,0,0,${0.32 + Math.sin(W.t * 6) * 0.1})`); c.fillStyle = g; c.fillRect(0, 0, VW, vh); }
  }
  const e4 = (e) => e.k === 'elite';
  const shutIn = () => !!(W && W.hell && W.hell.on); // 지옥문 안에 갇혀 있는 동안
  // 휘두른 자국. 꼬리는 옅고 날 끝은 밝다
  function arc() {
    if (fm() && form.arc !== undefined) { if (form.arc && P.sw > 0) { c.save(); form.arc(); c.restore(); } return; }
    if (P.sw <= 0) return; const w = wt(), fin = P.fin, R = P.aR ? P.aR + 8 : (reach() + 8) * (fin ? FIN.r : 1), p = 1 - P.sw, s = P.side, col = P.aw || heroLook(G.run().eq).wc;
    const moon = (a0, a1, r, thick) => { // a0 꼬리에서 a1 날 끝까지의 초승달
      const d = a1 - a0, u = Math.min(0.998, Math.abs(d) / TAU), g = c.createConicGradient ? c.createConicGradient(Math.min(a0, a1), 0, 0) : null; if (g) [[0, 'rgba(255,255,255,0)'], [0.7, col], [1, '#fff']].forEach(([q, v]) => g.addColorStop((d > 0 ? q : 1 - q) * u, v));
      c.fillStyle = g || col; c.beginPath(); c.arc(0, 0, r, a0, a1, d < 0); for (let i = 30; i >= 0; i--) { const q = a0 + d * i / 30, l = r * (1 - thick * Math.sin(Math.PI * Math.pow(i / 30, 1.9))); c.lineTo(Math.cos(q) * l, Math.sin(q) * l); } c.fill();
    };
    const pin = (q, l, z) => { // 찌른 자국
      const x0 = 12 + l * 0.3 * p, g = c.createLinearGradient(x0, 0, l, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.6, col); g.addColorStop(1, '#fff'); c.save(); c.rotate(q); c.fillStyle = g; c.beginPath(); c.moveTo(x0, 0); c.lineTo(l * 0.62, -z); c.lineTo(l, 0); c.lineTo(l * 0.62, z); c.fill(); c.restore();
    };
    c.save(); c.translate(P.x, P.y - 6); c.rotate(P.swA); c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.min(1, P.sw * 1.6) * (fin ? 0.9 : 0.62); const go2 = Math.min(1, 0.3 + p * 2);
    if (w === 'spear') (st.u.trident ? [0, -0.5, 0.5] : [0]).forEach((q) => pin(q, R + 10, fin ? 12 : 7)); else if (w === 'dagger') (fin ? [-0.34, 0, 0.34] : [s * 0.1]).forEach((q) => pin(q, R + 10, 6));
    else if (w === 'mace') moon(-2 * s, (-2 + 2.3 * go2) * s, 46 * (fin ? 1.25 : 1) * (P.aw ? 1.35 : 1), 0.5);
    else if (w === 'axe' || (w === 'scythe' && st.u.reaper)) moon(-Math.PI * s, (-Math.PI + TAU * go2) * s, R, 0.44);
    else if (w === 'sword' || w === 'scythe') { const h = w === 'sword' ? (P.aR ? ART.sword[2].arc / 360 * Math.PI : fin ? 1.9 : 1.15) : fin ? 3.1 : 1.6; moon(-h * s, (-h + 2 * h * go2) * s, R, w === 'sword' ? 0.5 : 0.4); if (fin) moon(-h * s, (-h + 2 * h * go2 * 0.9) * s, R * 1.16, 0.12); }
    if (fin && !ranged()) { // 세 번째 공격은 날이 두껍고 바깥에 흰 결이 하나 더 따라온다
      c.globalAlpha = Math.min(1, P.sw * 1.8); const h = { sword: P.aR ? 2.3 : 1.9, scythe: st.u.reaper ? Math.PI : 3.1, axe: Math.PI, mace: 1.6 }[w]; if (w === 'spear' || w === 'dagger') (w === 'spear' ? [0] : [-0.34, 0, 0.34]).forEach((q) => { pin(q, R + 22, w === 'spear' ? 7 : 4); pin(q, R + 16, w === 'spear' ? 17 : 10); }); else if (w === 'mace') { moon(-h * s, (-h + 2 * h * go2) * s, 66, 0.3); moon(-h * s, (-h + 2 * h * go2 * 0.85) * s, 82, 0.12); } else { moon(-h * s, (-h + 2 * h * go2) * s, R * 1.05, 0.34); moon(-h * s, (-h + 2 * h * go2 * 0.8) * s, R * 1.26, 0.07); }
    }
    c.restore();
  }

  /* ---------- 조합의 그림 ---------- */
  function crescent(x, y, a, r, col, al) { // 초승달 하나. 바깥은 빛깔, 날 끝은 희다
    const m = (k, f, o) => { c.globalAlpha = o * al; c.fillStyle = f; c.beginPath(); c.arc(-r * 0.7, 0, r * k, -1.15, 1.15); c.quadraticCurveTo(r * (k - 1.05), 0, -r * 0.7 + r * k * Math.cos(1.15), -r * k * Math.sin(1.15)); c.fill(); };
    c.save(); c.translate(x, y); c.rotate(a); m(1.5, col, 0.35); m(1.25, col, 0.95); c.lineWidth = Math.max(1.5, r * 0.1); c.strokeStyle = '#fff'; c.globalAlpha = 0.9 * al; c.beginPath(); c.arc(-r * 0.7, 0, r * 1.2, -0.85, 0.85); c.stroke(); c.restore(); c.globalAlpha = 1;
  }
  const KNP = {
    shard: (k) => { const z = k.r / 9; c.save(); c.translate(k.x, k.y); c.rotate(k.a); c.globalAlpha = clamp((1 - k.t / k.T) * 2, 0, 1); [[-26, 5, 13, 'rgba(120,205,255,.45)'], [-10, 5, 13, '#9fe0ff'], [-5, 2.2, 10, '#fff']].forEach(([b, h, f, col]) => { c.fillStyle = col; c.beginPath(); c.moveTo(f * z, 0); c.lineTo(0, -h * z); c.lineTo(b * z, 0); c.lineTo(0, h * z); c.fill(); }); c.restore(); c.globalAlpha = 1; },
    pike: (k) => { const u = clamp((1 - k.t / k.T) * 3, 0, 1); c.save(); c.translate(k.x, k.y); c.rotate(k.a); c.globalAlpha = u * 0.5; c.fillStyle = '#dfe8f2'; c.beginPath(); c.moveTo(-86, 0); c.lineTo(0, -5); c.lineTo(0, 5); c.fill(); c.globalAlpha = u; box(-38, -2.4, 50, 4.8, 1.5, '#3a2414'); box(-38, -1.5, 50, 3, 1, '#a87444'); c.fillStyle = '#3a4048'; c.beginPath(); c.moveTo(9, -8); c.lineTo(35, 0); c.lineTo(9, 8); c.fill(); c.fillStyle = '#f2f7fc'; c.beginPath(); c.moveTo(11, -5.5); c.lineTo(31, 0); c.lineTo(11, 5.5); c.fill(); c.restore(); c.globalAlpha = 1; },
    blade: (k) => { c.save(); c.translate(k.x, k.y); c.rotate(k.a); c.globalAlpha = 0.35; c.fillStyle = orbC(0); c.beginPath(); c.moveTo(-44, 0); c.lineTo(0, -6); c.lineTo(0, 6); c.fill(); c.globalAlpha = 1; c.scale(1.25, 1.25); blade('dagger', orbC(0)); c.restore(); },
  };
  const orbC = (i) => (st.d.bloodlord || i >= orbN() - cb().xb.length ? '#ff4a3c' : st.d.zapblade ? '#ffe27a' : st.d.fireblade ? '#ff9a4a' : st.d.iceblade ? '#aef0ff' : '#cfe6ff');
  function drawBlades() {
    const on = orbN(), r = orbR(), k = cb(), d = st.d, wide2 = d.bloodlord || d.bigblade;
    for (let i = 0; i < on; i++) {
      const more = !d.bloodlord && i >= on - k.xb.length, big = wide2 || more; // 불어난 칼날은 크고 붉다
      if (k.out[i]) continue; const q = P.oa + i * TAU / on, col = orbC(i); if (big) { c.lineCap = 'butt'; c.strokeStyle = col; for (let j = 0; j < 7; j++) { c.globalAlpha = 0.42 * (1 - j / 7); c.lineWidth = (wide2 ? 18 : 11) * (1 - j / 8); c.beginPath(); c.arc(P.x, P.y - 6, r, q - (j + 1) * 0.1, q - j * 0.1 + 0.004); c.stroke(); } c.globalAlpha = 1; }
      c.save(); c.translate(P.x + Math.cos(q) * r, P.y - 6 + Math.sin(q) * r); if (d.bloodlord) { c.rotate(q + Math.PI / 2 - 0.35); c.scale(2, 2); c.translate(-20, 0); blade('scythe', col); } else { c.rotate(q + Math.PI / 2); if (big) c.scale(wide2 ? 2 : 1.6, wide2 ? 2 : 1.6); c.translate(-12, 0); blade('dagger', col); } c.restore();
    }
    for (const i in k.out) { const b = k.out[i], col = d.bloodlord ? '#ff4a3c' : '#a8dcff'; for (let j = 2; j >= 0; j--) crescent(b.x - Math.cos(b.a) * j * 15, b.y - Math.sin(b.a) * j * 15, b.a, 27 - j * 4, col, [1, 0.5, 0.22][j]); }
  }
  // 바닥에 깔리는 것과 몸을 두르는 것. 사람과 악마보다 먼저 그린다
  function drawFloor() {
    const k = cb(), d = st.d;
    k.mol.forEach((q) => {
      const al = clamp((q.T - q.t) * 2, 0, 1) * clamp(q.t * 8, 0, 1), r = q.r; c.globalAlpha = al;
      if (q.k === 'lava') { // 검은 껍질 사이로 쇳물이 비친다. 붉은 경고가 묻히지 않게 바탕은 어둡게 둔다
        el(q.x, q.y, r, r * 0.96, 'rgba(255,120,30,.3)'); el(q.x, q.y, r * 0.92, r * 0.88, 'rgba(34,13,9,.94)'); c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < 9; i++) { const a = i * TAU / 9 + q.x, b = a + (i % 2 ? 0.34 : -0.3), d = (l, v) => [q.x + Math.cos(v) * r * l, q.y + Math.sin(v) * r * l * 0.95]; c.moveTo(...d(0.1, a)); c.lineTo(...d(0.36, b)); c.lineTo(...d(0.6, a)); c.lineTo(...d(0.88, b)); c.moveTo(...d(0.6, a)); c.lineTo(...d(0.72, a + 0.34)); } const g = 0.75 + Math.sin(W.t * 7) * 0.25; [[7, '#ff6a14', 0.5], [3, '#ffb030', g], [1.2, '#fff0b0', g]].forEach(([w, col, o]) => { c.globalAlpha = al * o; c.lineWidth = w; c.strokeStyle = col; c.stroke(); });
        c.globalAlpha = al; for (let i = 0; i < 4; i++) { const a = i * 2.4 + q.x, l = r * (0.24 + (i % 3) * 0.22), u = (W.t * 1.1 + i * 0.31) % 1; el(q.x + Math.cos(a) * l, q.y + Math.sin(a) * l * 0.94, 7 * u, 6 * u, u > 0.75 ? '#fff0b0' : '#ffb43a'); } c.strokeStyle = '#ff9a2a'; c.lineWidth = 3.5; c.beginPath(); c.ellipse(q.x, q.y, r * 0.94, r * 0.9, 0, 0, TAU); c.stroke(); } else {
        el(q.x, q.y, r, r * 0.96, 'rgba(120,195,240,.34)'); el(q.x, q.y, r * 0.66, r * 0.62, 'rgba(190,235,255,.26)'); c.strokeStyle = '#d8f6ff'; c.lineCap = 'round'; c.globalAlpha = al * 0.75; c.lineWidth = 2; c.beginPath(); c.ellipse(q.x, q.y, r, r * 0.96, 0, 0, TAU); c.stroke(); for (let i = 0; i < 9; i++) { const a = i * TAU / 9 + 0.3, l = r * (i % 2 ? 0.86 : 0.58), b = a + (i % 2 ? 0.3 : -0.3); c.lineWidth = 1.5; c.beginPath(); c.moveTo(q.x + Math.cos(a) * r * 0.16, q.y + Math.sin(a) * r * 0.16); c.lineTo(q.x + Math.cos(a) * l, q.y + Math.sin(a) * l); c.moveTo(q.x + Math.cos(a) * l * 0.62, q.y + Math.sin(a) * l * 0.62); c.lineTo(q.x + Math.cos(b) * l * 0.82, q.y + Math.sin(b) * l * 0.82); c.stroke(); }
      }
    }); c.globalAlpha = 1; if (P.dead) return;
    if (d.stormeye) { // 지직거리는 둥근 벼락
      const j = calm ? 3 : 11, n = 46, z = Math.floor(W.t * (calm ? 4 : 20)), x = P.x, y = P.y - 4; el(x, y, 120, 120, `rgba(255,220,80,${0.05 + k.spk * 0.08})`); c.lineJoin = 'round'; for (let s = 0; s < 2; s++) { c.beginPath(); for (let i = 0; i <= n; i++) { const a = i % n * TAU / n + W.t * (s ? 0.9 : -0.6), v = Math.sin(i % n * 127.1 + z * 311.7 + s * 74.7) * 43758.5, r = 120 + (v - Math.floor(v) - 0.5) * 2 * j; c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y + Math.sin(a) * r); } c.strokeStyle = 'rgba(255,214,60,.28)'; c.lineWidth = 9 + k.spk * 5; c.stroke(); c.strokeStyle = s ? '#fff6c8' : '#ffdc4a'; c.lineWidth = s ? 1.8 : 3; c.stroke(); }
    }
    if (d.thornlord) { const r = 46 + k.spk * 16, n = 14, x = P.x, y = P.y - 4; c.save(); c.translate(x, y); c.rotate(W.t * 1.5); for (let s = 0; s < 2; s++) { c.beginPath(); for (let i = 0; i < n; i++) { const a = i * TAU / n, w = 0.13; c.moveTo(Math.cos(a - w) * 27, Math.sin(a - w) * 27); c.lineTo(Math.cos(a + 0.1) * r, Math.sin(a + 0.1) * r); c.lineTo(Math.cos(a + w) * 27, Math.sin(a + w) * 27); } if (!s) { c.lineJoin = 'miter'; c.strokeStyle = 'rgba(20,8,4,.85)'; c.lineWidth = 4; c.stroke(); } else { c.fillStyle = k.spk > 0.3 ? '#ffe0a0' : '#d8a050'; c.fill(); } } c.strokeStyle = '#8a4a1c'; c.lineWidth = 4; c.beginPath(); c.arc(0, 0, 27, 0, TAU); c.stroke(); c.strokeStyle = '#ffce7a'; c.lineWidth = 1.5; c.stroke(); c.restore(); }
  }
  function drawSouls() { cb().gs.forEach((g) => { for (let i = 3; i >= 0; i--) { const x = g.x - Math.cos(g.a) * i * 13, y = g.y - Math.sin(g.a) * i * 13 + Math.sin(W.t * 9 + i) * 2; if (i) { c.globalAlpha = 0.34 - i * 0.08; el(x, y, 15 - i * 2.5, 11 - i * 2, '#c890ff'); continue; } c.globalAlpha = 0.95; c.save(); c.translate(x, y); c.rotate(g.t * 15 * (Math.cos(g.a) < 0 ? -1 : 1)); c.scale(0.95, 0.95); c.translate(-20, 0); blade('scythe', '#e6c8ff'); c.restore(); } }); c.globalAlpha = 1; }
  // 크거나 얼어붙은 운석
  function bigMet(q, p, h) {
    const x = q.x + h * 0.4, y = q.y - h * 1.35; el(q.x, q.y, q.r * p, q.r * p * 0.6, q.berg ? 'rgba(120,200,255,.28)' : 'rgba(255,170,60,.28)'); c.strokeStyle = q.berg ? 'rgba(200,240,255,.7)' : 'rgba(255,206,120,.6)'; c.lineWidth = 2; c.beginPath(); c.ellipse(q.x, q.y, q.r, q.r * 0.6, 0, 0, TAU); c.stroke();
    if (q.berg) { c.save(); c.translate(x - h * 0.4, y); [[1, '#4f9cc8'], [0.84, '#8fd4f2']].forEach(([z, col]) => { c.fillStyle = col; c.beginPath(); [[-58, -62], [-26, -98], [10, -112], [44, -84], [62, -46], [34, 2], [8, 30], [-22, 6], [-48, -24]].forEach(([a, b]) => c.lineTo(a * z, (b + 34) * z - 34)); c.fill(); }); c.fillStyle = '#dff7ff'; c.beginPath(); c.moveTo(-26, -92); c.lineTo(10, -104); c.lineTo(-4, -40); c.lineTo(-40, -52); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.moveTo(10, -104); c.lineTo(-4, -40); c.lineTo(8, 22); c.moveTo(-4, -40); c.lineTo(50, -48); c.stroke(); c.restore(); return; }
    for (let i = 5; i > 0; i--) el(x + i * 9, y - i * 30, 38 - i * 5, 42 - i * 4, `rgba(255,${150 - i * 20},40,${0.42 - i * 0.06})`); el(x, y, 44, 44, 'rgba(255,120,40,.5)'); el(x, y, 33, 33, '#5a2410'); el(x - 6, y + 7, 21, 20, '#ff8a2a'); el(x - 9, y + 11, 11, 10, '#ffe9a0');
  }
  const tri = (x, y, a, r0, r1, w) => { const u = Math.cos(a), v = Math.sin(a); c.moveTo(x + u * r0 - v * w, y + v * r0 + u * w); c.lineTo(x + u * r1, y + v * r1); c.lineTo(x + u * r0 + v * w, y + v * r0 - u * w); };
  const SHOW = { // 번쩍하고 사라지는 것. p: 0에서 1까지
    keg: (b, p) => { // 터지는 것마다 모양이 다르다. 0 불덩이와 연기, 1 기름 불꽃, 2 갈라진 나무와 쇳빛, 3 얼음 꽃
      const u = Math.min(1, p * 4.5), r = b.r * (0.35 + 0.65 * u), fade = clamp((1 - p) * 1.8, 0, 1);
      if (b.s === 3) { c.globalAlpha = fade * 0.4; el(b.x, b.y, r, r, '#a8e8ff'); [['#5fb8e0', 1, 0.11], ['#e8fbff', 0.8, 0.05]].forEach(([col, k, w]) => { c.globalAlpha = fade; c.fillStyle = col; c.beginPath(); for (let i = 0; i < 13; i++) tri(b.x, b.y, b.a + i * TAU / 13, r * 0.14, r * k * (i % 2 ? 1 : 0.7), b.r * w); c.fill(); }); return; }
      const q = (1 - p) * (1 - p); c.globalAlpha = q * 0.5; el(b.x, b.y, r, r, b.s === 2 ? '#8a94a4' : '#ff6a1a'); c.globalAlpha = q * 0.45; el(b.x, b.y, r * 0.7, r * 0.7, b.s === 2 ? '#c8b89a' : '#ffae3a'); if (p < 0.5) for (let i = 0; i < 9; i++) { const a = b.a + i * TAU / 9, l = r * (0.5 + (i % 3) * 0.14), z = b.r * (0.3 - p * 0.22); c.globalAlpha = 1 - p * 2; el(b.x + Math.cos(a) * l, b.y + Math.sin(a) * l, z, z, b.s === 2 ? '#b9a58a' : i % 2 ? '#ff8a24' : '#ffc24a'); }
      if (b.s !== 2) for (let i = 0; i < 14; i++) { const a = b.a + i * 2.4, l = r * (0.28 + (i * 7 % 10) * 0.06 + p * 0.12), z = b.r * (0.15 + (i * 3 % 5) * 0.035 + p * 0.16); c.globalAlpha = Math.min(1, p * 5) * fade * 0.34; el(b.x + Math.cos(a) * l, b.y + Math.sin(a) * l - p * (20 + (i % 4) * 14), z, z * 0.9, i % 3 ? '#2b201c' : '#4a3a32'); }
      if (p < 0.3) { c.globalAlpha = (1 - p / 0.3) * (calm ? 0.5 : 1); el(b.x, b.y, b.r * (0.62 - p), b.r * (0.62 - p), '#fff6d8'); } c.globalAlpha = fade; c.fillStyle = b.s === 2 ? '#f2f7fc' : '#ffe9a8'; c.beginPath(); for (let i = 0; i < 12; i++) tri(b.x, b.y, b.a + i * TAU / 12, r * (0.3 + p * 0.6), r * (i % 2 ? 1.12 : 0.86), 5 * (1 - p)); c.fill();
    },
    halo: (b, p) => { const r = b.r * (0.12 + 0.88 * (1 - (1 - p) * (1 - p))), a = (1 - p) * (calm ? 0.5 : 1); c.save(); c.globalCompositeOperation = 'lighter'; [[46, b.col, 0.28], [20, b.col, 0.6], [7, '#fff', 0.95]].forEach(([w, col, k]) => { c.globalAlpha = a * k; c.strokeStyle = col; c.lineWidth = w * (1 - p * 0.5); c.beginPath(); c.arc(b.x, b.y, r, 0, TAU); c.stroke(); }); c.restore(); }, // 화면을 훑고 지나가는 밝은 고리
    arc: (b, p) => { const dx = b.x2 - b.x, dy = b.y2 - b.y, l = Math.hypot(dx, dy) || 1, n = Math.max(3, Math.round(l / 18)), k = Math.floor(b.t * 30); c.globalAlpha = 1 - p * p; c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i <= n; i++) { const v = i && i < n ? Math.sin(i * 91.7 + k * 37.3 + b.a * 50) * 11 : 0; c[i ? 'lineTo' : 'moveTo'](b.x + dx * i / n - dy / l * v, b.y + dy * i / n + dx / l * v); } [[13, b.col, 0.3], [5.5, b.col, 1], [2, '#fff', 1]].forEach(([w, col, al]) => { c.globalAlpha = (1 - p * p) * al; c.lineWidth = w * (1 - p * 0.5); c.strokeStyle = col; c.stroke(); }); }, // 굵은 번개
    whirl: (b, p) => { const r = b.r * Math.min(1, 0.72 + p * 1.2); c.save(); c.translate(P.x, P.y - 6); c.rotate(b.a + p * 5 * P.side); c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.min(1, (1 - p) * 1.7); const g = c.createConicGradient ? c.createConicGradient(0, 0, 0) : null; if (g) [[0, 'rgba(255,200,110,.16)'], [0.6, b.col], [0.98, '#fff'], [1, 'rgba(255,200,110,.16)']].forEach(([q, v]) => g.addColorStop(q, v)); c.fillStyle = g || b.col; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.arc(0, 0, r * (0.62 + p * 0.3), 0, TAU, true); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2.5; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke(); c.restore(); },
    mist: (b, p) => { const r = b.r * (0.35 + 0.65 * Math.min(1, p * 2)); c.globalAlpha = (1 - p) * 0.34; el(b.x, b.y, r, r * 0.94, b.col); for (let i = 0; i < 16; i++) { const a = b.a + i * TAU / 16 + p * 0.6, z = 20 + (i % 3) * 7; c.globalAlpha = (1 - p) * 0.4; el(b.x + Math.cos(a) * r, b.y + Math.sin(a) * r * 0.94, z, z * 0.8, i % 2 ? '#8a0f0c' : b.col); } c.globalAlpha = (1 - p) * 0.9; c.strokeStyle = '#ff5a48'; c.lineWidth = 3; c.beginPath(); c.arc(b.x, b.y, r, 0, TAU); c.stroke(); },
    snow: (b, p) => { const r = b.r * (0.4 + 0.6 * Math.min(1, p * 2.4)); c.globalAlpha = (1 - p) * 0.28; el(b.x, b.y, r, r, '#a8e4ff'); c.globalAlpha = 1 - p; c.strokeStyle = b.col; c.lineWidth = 4 * (1 - p) + 1.5; c.beginPath(); c.arc(b.x, b.y, r, 0, TAU); c.stroke(); c.strokeStyle = '#fff'; c.lineCap = 'round'; c.lineWidth = 2; for (let i = 0; i < 12; i++) { const a = b.a + i * TAU / 12 + p, l = r * (i % 2 ? 0.98 : 0.6), x = b.x + Math.cos(a) * l, y = b.y + Math.sin(a) * l, z = i % 2 ? 9 : 7; c.beginPath(); for (let j = 0; j < 3; j++) { const q = a + j * Math.PI / 3; c.moveTo(x - Math.cos(q) * z, y - Math.sin(q) * z); c.lineTo(x + Math.cos(q) * z, y + Math.sin(q) * z); } c.stroke(); } },
    shatter: (b, p) => { c.globalAlpha = 1 - p * p; [[b.col, 1, 0.13], ['#fff', 0.72, 0.06]].forEach(([col, k, w]) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 11; i++) { const l = b.r * k * (i % 2 ? 1 : 0.66) * (0.5 + 0.5 * Math.min(1, p * 3)); tri(b.x, b.y, b.a + i * TAU / 11, l * (0.12 + p * 0.62), l, b.r * w); } c.fill(); }); },
    gash: (b, p) => { crescent(b.x, b.y, b.a, b.r * (0.8 + p * 0.5), b.col, 1 - p); },
    spikes: (b, p) => { const u = Math.min(1, p * 3.2), r = b.r * u; c.globalAlpha = Math.min(1, (1 - p) * 1.8); [['#5a2a10', 9], [b.col, 6.5], ['#fff0d0', 2.4]].forEach(([col, w]) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 20; i++) tri(b.x, b.y, b.a + i * TAU / 20, r * (0.3 + p * 0.45), r * (i % 2 ? 1 : 0.8), w); c.fill(); }); c.strokeStyle = b.col; c.lineWidth = 2.5; c.beginPath(); c.arc(b.x, b.y, r, 0, TAU); c.stroke(); },
    pillar: (b, p) => { const k = p < 0.15 ? 1 : 1 - (p - 0.15) / 0.85, h = 460; c.save(); c.globalCompositeOperation = 'lighter'; [[62, 'rgba(255,190,40,.34)'], [36, 'rgba(255,224,90,.75)'], [15, '#fff']].forEach(([w, col]) => { c.fillStyle = col; c.fillRect(b.x - w * k / 2, b.y - h, w * k, h); }); c.globalCompositeOperation = 'source-over'; c.globalAlpha = k; el(b.x, b.y, 40 * k, 20 * k, '#fff6c8'); c.strokeStyle = b.col; c.lineWidth = 7 * k + 1; c.beginPath(); c.ellipse(b.x, b.y, b.r * (0.5 + p * 0.7), b.r * (0.32 + p * 0.45), 0, 0, TAU); c.stroke(); c.lineWidth = 2; c.strokeStyle = '#fff'; c.beginPath(); for (let i = 0; i < 9; i++) c[i ? 'lineTo' : 'moveTo'](b.x + (i % 2 ? 1 : -1) * 22 * k * (0.6 + Math.sin(b.a * 9 + i * 5) * 0.4), b.y - i * 50); c.stroke(); c.restore(); },
    flare: (b, p) => { const k = Math.sin(Math.min(1, p * 1.25 + 0.18) * Math.PI), h = Math.min(165, b.r * 2.3); c.globalAlpha = Math.min(1, (1 - p) * 2); el(b.x, b.y, b.r, b.r * 0.6, 'rgba(255,90,20,.4)'); [[0.66, 1, '#d8340c'], [0.47, 0.86, '#ff7a1e'], [0.27, 0.66, '#ffc848'], [0.12, 0.42, '#fffbe0']].forEach(([w, t, col], i) => { const s = Math.sin(W.t * 30 + i) * 4, z = b.r * w * (0.55 + 0.45 * k), y = b.y - h * t * (0.35 + 0.65 * k); c.fillStyle = col; c.beginPath(); c.moveTo(b.x - z, b.y); c.quadraticCurveTo(b.x - z * 1.25, b.y - h * t * 0.35, b.x + s, y); c.quadraticCurveTo(b.x + z * 1.25, b.y - h * t * 0.35, b.x + z, b.y); c.quadraticCurveTo(b.x, b.y + z * 0.7, b.x - z, b.y); c.fill(); }); },
    berg: (b, p) => { const u = Math.min(1, p * 7), al = Math.min(1, (1 - p) * 2.4); [[0.92, 15, 38, 12], [0.56, 9, 62, 15], [0, 1, 98, 23]].forEach(([d, n, h, w], j) => { for (let i = 0; i < n; i++) { const a = b.a + i * TAU / n + j, x = b.x + Math.cos(a) * b.r * d, y = b.y + Math.sin(a) * b.r * d * 0.94, z = h * u * (0.75 + (i * 7 % 5) * 0.1), s = Math.cos(a) * 12; c.globalAlpha = al; c.fillStyle = '#5fb0dc'; c.beginPath(); c.moveTo(x - w, y); c.lineTo(x + s, y - z); c.lineTo(x + w, y); c.lineTo(x, y + w * 0.5); c.fill(); c.fillStyle = '#e2f8ff'; c.beginPath(); c.moveTo(x - w, y); c.lineTo(x + s, y - z); c.lineTo(x - w * 0.1, y + w * 0.4); c.fill(); } }); c.globalAlpha = (1 - p) * 0.9; c.strokeStyle = '#d8f6ff'; c.lineWidth = 6 * (1 - p) + 1; c.beginPath(); c.arc(b.x, b.y, b.r * Math.min(1, 0.5 + p * 2), 0, TAU); c.stroke(); },
  };

  /* ---------- 조합 찾기 ---------- */
  let finds = [], findT = 0; // 처음 켠 조합의 차례. 한꺼번에 여럿이면 하나씩 터뜨린다
  const hintOf = (q, l) => { if (q.hs !== st) { q.hs = st; q.hn = Math.max(0, ...l.map(G.hint)); } return q.hn; }; // 끼면 처음 보는 조합이 켜지는 장비인지(0 아님, 1 조합, 2 최종 진화). 갈아입을 때만 다시 센다
  function findStep(dt) {
    const q = finds[0]; if (!q || P.dead) return;
    if (!q.on) { // 다른 큰 글자가 지나가기를 기다린다
      if ((findT -= dt) > 0 || W.ban || W.cine || W.cut || (LOUD.on && !V.find(q, dt))) return; const fin = DUO[q.k].length > 3; q.on = 1; title(DUO[q.k][0], DUOP[q.k], fin ? '#ffe9a0' : '#ffce5a');
      q.b = Object.assign(W.ban, { duo: q.k, t: -0.36, T: finds.length > 1 ? 1.35 : fin ? 3.4 : 2.5 }); slow = Math.max(slow, calm ? 0.5 : fin ? 2 : 1.1); return;
    }
    if (q.on === 1 && W.ban !== q.b) { q.on = 0; return; } // 그사이 다른 이름이 떴으면 처음부터 다시
    if (q.on === 1 && q.b.t >= 0) {
      q.on = 2; const F = DUO[q.k].slice(1).map((v) => FORMN[v][1]), fin = F.length > 2, n = fin ? 7 : 4; for (let i = 0; i < n; i++) W.bolts.push({ k: 'ring', x: P.x, y: P.y - 6, r: 60 + i * (fin ? 48 : 46), t: -i * 0.06, T: fin ? 0.95 : 0.7, col: i % 2 ? (fin ? '#ff6a3a' : F[i >> 1]) : '#ffce5a' });
      F.forEach((col) => burst(P.x, P.y - 10, col, fin ? 22 : 14, fin ? 420 : 300)); W.bolts.push({ k: 'star', x: P.x, y: P.y - 12, r: fin ? 190 : 110, a: 0, t: 0, T: fin ? 0.5 : 0.34, col: '#ffe9a8' });
      if (fin) for (let i = 0; i < 12; i++) { const a = i * TAU / 12 + 0.13, x = Math.cos(a), y = Math.sin(a); W.bolts.push({ k: 'cut', x: P.x + x * 46, y: P.y - 8 + y * 46, x2: P.x + x * (i % 2 ? 150 : 215), y2: P.y - 8 + y * (i % 2 ? 150 : 215), t: 0, T: 0.5, col: F[i % F.length] }); }
      stop = Math.max(stop, fin ? 0.3 : 0.12); if (!calm) shake = Math.max(shake, fin ? 14 : 5); G.snd(fin ? 'legend' : 'duo'); G.buzz(fin ? [40, 40, 60, 40, 140] : [25, 30, 50]);
    }
    if (q.on === 2 && (q.b.t > 0.8 || W.ban !== q.b)) { q.on = 3; G.toast(`조합 ${q.n}/${Object.keys(DUO).length}  공격력 +${FIND}%`); }
    if (q.on === 3 && W.ban !== q.b) finds.shift();
  }
  // 재료가 된 공격 방식들이 양쪽에서 날아와 부딪치고 그 자리에 이름이 찍힌다
  function findDraw(q, y) {
    const l = DUO[q.duo].slice(1).map((v) => FORMN[v]), fin = l.length > 2, out = clamp((q.T - q.t) * 2.6, 0, 1), u = clamp((q.t + 0.36) / 0.36, 0, 1), go2 = u * u * u, a0 = c.globalAlpha, gap = fin ? 62 : 66, yy = y - 44;
    if (q.t > 0) {
      const p = clamp(q.t / 0.25, 0, 1), R = (fin ? 190 : 130) * (0.5 + 0.5 * p), n = fin ? 14 : 10; c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = out * (fin ? 0.3 : 0.2); c.translate(VW / 2, y - 12); c.scale(1, 0.55); c.rotate(calm ? 0 : q.t * 0.35);
      const g = c.createRadialGradient(0, 0, 8, 0, 0, R); g.addColorStop(0, '#ffdf8a'); g.addColorStop(1, 'rgba(255,170,60,0)'); c.fillStyle = g; for (let i = 0; i < n; i++) { const a = i * TAU / n, w2 = fin && i % 2 ? 0.07 : 0.13; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a - w2) * R, Math.sin(a - w2) * R); c.lineTo(Math.cos(a + w2) * R, Math.sin(a + w2) * R); c.fill(); } c.restore();
      if (fin && q.t < 0.3 && !calm) { c.globalAlpha = 0.42 * (1 - q.t / 0.3); c.fillStyle = '#ffe2a0'; c.fillRect(-VW, 0, VW * 3, vh); }
    }
    c.globalAlpha = Math.min(u * 2, out); l.forEach(([s, col], i) => { const k = i - (l.length - 1) / 2, x = VW / 2 + k * gap + (k ? Math.sign(k) : 0) * (1 - go2) * (LOUD.on ? 40 : 230), dy = k ? 0 : -(1 - go2) * 90; label(x, yy + dy, s, col, 16); if (i && q.t > 0) label(x - gap / 2, yy, '+', '#e9dcc0', 14); });
    if (fin && q.t > 0) label(VW / 2, yy - 23, '최종 진화', '#ffce5a', 15); c.globalAlpha = a0;
  }
  // 끼면 처음 보는 조합이 켜지는 장비 위에 뜨는 금빛 물음표. y0이 있으면 바닥에서 빛줄기가 솟는다
  function findMark(x, y, n, y0) {
    const b = Math.sin(W.t * 4 + x) * 3, k = n > 1 ? 1.3 : 1; if (y0) { const g = c.createLinearGradient(0, y0 - 104, 0, y0); g.addColorStop(0, 'rgba(255,206,90,0)'); g.addColorStop(1, n > 1 ? '#ffe28a' : '#ffce5a'); c.globalAlpha = 0.55 + Math.sin(W.t * 5) * 0.2; c.fillStyle = g; [-11, 9].forEach((q) => c.fillRect(x + q, y0 - 104, 2, 104)); c.globalAlpha = 1; }
    el(x, y - 7 + b, 15 * k, 15 * k, 'rgba(255,190,70,.2)'); if (n > 1) { c.strokeStyle = 'rgba(255,226,138,.85)'; c.lineWidth = 2; c.beginPath(); c.arc(x, y - 7 + b, 17, 0, TAU); c.stroke(); } label(x, y + b, '?', '#ffd75a', 21 * k);
  }
  // 모루: 검은 쇠, 달아오른 모서리. 쓰고 나면 식는다
  function drawAnvil(o) {
    const x = o.x, y = o.y, hot = !o.used, z = 0.75 + Math.sin(W.t * 4) * 0.25; if (hot) el(x, y - 18, 44, 34, `rgba(255,120,40,${0.1 + z * 0.08})`); el(x, y + 9, 30, 11, 'rgba(0,0,0,.5)'); box(x - 19, y - 5, 38, 15, 4, '#3b2a1d'); box(x - 19, y - 1, 38, 3, 1, '#57504a');
    box(x - 16, y - 13, 32, 9, 2, '#25242b'); box(x - 9, y - 22, 18, 11, 1, '#302f38'); c.fillStyle = '#3f3e49'; c.beginPath(); c.moveTo(x - 36, y - 33); c.quadraticCurveTo(x - 20, y - 36, x - 14, y - 36); c.lineTo(x + 26, y - 36); c.lineTo(x + 26, y - 24); c.lineTo(x - 12, y - 21); c.quadraticCurveTo(x - 24, y - 24, x - 36, y - 33); c.fill(); c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(x - 12, y - 27, 38, 4);
    c.lineCap = 'round'; c.lineJoin = 'round'; (hot ? [[6, `rgba(255,110,40,${0.3 + z * 0.25})`], [2.2, '#ffc27a']] : [[1.6, '#5e5c68']]).forEach(([w2, col]) => { c.strokeStyle = col; c.lineWidth = w2; c.beginPath(); c.moveTo(x - 35, y - 33); c.quadraticCurveTo(x - 20, y - 36, x - 14, y - 36); c.lineTo(x + 26, y - 36); c.stroke(); });
    c.save(); c.translate(x + 8, y - 40); c.rotate(-0.22); box(-16, -2, 26, 4, 1.5, '#7a5636'); box(7, -7, 10, 14, 2, '#6c6a76'); c.restore(); if (!hot) return;
    for (let i = 0; i < 4; i++) { const u = (W.t * 0.7 + i * 0.27) % 1; c.globalAlpha = (1 - u) * 0.9; el(x - 12 + i * 10 + Math.sin(u * 5 + i) * 4, y - 38 - u * 26, 1.5, 1.5, '#ffb45a'); } c.globalAlpha = 1; label(x, y + 29, '모루', '#ffb45a', 13.5);
  }

  /* ---------- 돌리기 ---------- */
  function size() { if (!cv) return; const b = cv.getBoundingClientRect(); if (!b.width) return; dpr = Math.min(2, window.devicePixelRatio || 1); sc = b.width / VW; vh = b.height / sc; cv.width = Math.round(b.width * dpr); cv.height = Math.round(b.height * dpr); edges(); }
  function edges() { // 글자와 화살표가 피할 자리. 장비 카드가 뜨면 필살기 단추가 위로 밀리므로 0.2초마다 다시 잰다
    if (!cv || !cv.parentNode) return; const o = cv.getBoundingClientRect(), q = (s) => { const e = cv.parentNode.querySelector(s), b = e && e.getBoundingClientRect(); return b && b.width && b.height ? { x: (b.left - o.left) / sc, y: (b.top - o.top) / sc, r: (b.right - o.left) / sc, b: (b.bottom - o.top) / sc } : null; };
    const x = q('.xp'), n = q('#pick') || q('#near'), j = cv.parentNode.querySelector('#job'), k = j && j.textContent ? (([a, z]) => ({ b: (z.bottom - o.top) / sc, r: (a.right - o.left) / sc }))([j, j.lastElementChild].map((e) => e.getBoundingClientRect())) : null, u = q('#ult');
    topY = x ? x.b : 81; botY = n ? n.y : vh - 230; jobY = k ? k.b : 0; jobR = k ? k.r : 0; ultX = u ? u.x : 1e9; ultY = u ? u.y : 1e9; const b2 = q('#bk'); if (b2) ultX = Math.min(ultX, b2.x); // 등에 멘 무기의 단추까지
  }
  function loop(t) {
    raf = 0; if (!cv || !G.run()) return;
    const dt = Math.min(0.05, Math.max(0, (t - last) / 1000)); last = t;
    if (!G.paused()) { if (stop > 0) stop -= dt; else { const q = slow > 0 ? 0.3 : 1; slow = Math.max(0, slow - dt); step(dt * q); } if (!cv || !G.run()) return; fx(dt); G.onHud(); }
    if ((edgeT -= dt) <= 0) { edgeT = 0.2; edges(); } draw(); if (W) W.sparks = 0; raf = requestAnimationFrame(loop);
  }
  const pos = (e) => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  function start(canvas) {
    stopAll(); finds = []; combo = { n: 0, t: 0, nova: 0 }; buff = null; cv = canvas; c = cv.getContext('2d'); size(); build(); last = performance.now(); inp.on = false; inp.keys = {};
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

  // 보스 파일과 지역 파일(lands.js)이 쓰는 것. W, P, st, R, c 는 그때그때의 것을 읽는다
  const K = {
    TAU, VW, calm, PAT, rnd, ri, pick, chance, clamp, num, at, turnTo, ahead, later, hole, lane, poly, wedge, lineUp, daze, pen, foe, fit, wake, kill, strike, hitMe, hurt, graze, foes, go, burst, splat, txt, title, say, talk, label, el, box, fig, blade, snd: G.snd, buzz: G.buzz,
    penUp, aura, forms: FORMS, covers, crescent,
    stun, charge, coins, reach, peril, spot, // 지역 파일만 쓰는 것
    freeze: (t) => { stop = Math.max(stop, t); }, slowly: (t) => { slow = Math.max(slow, t); }, quake: (v) => { shake = Math.max(shake, v); }, // 멈칫, 느린 시간, 흔들림
    get W() { return W; }, get P() { return P; }, get st() { return st; }, get R() { return G.run(); }, get c() { return c; }, get look() { return look(); },
  };
  const EP = EPOWER(K, { stun, ice, drop, covers, num: hitNum, body: husk, reach, want: () => G.elite() }); // 정예의 힘(elite.js)
  // 공격 모양을 바꾸는 무기(form.js)가 빌려 쓰는 것. K 에 있는 것도 다 쓴다
  const FK = Object.create(K, Object.getOwnPropertyDescriptors({ aim, near2, smash, proc, fling, blast, soon, show, wide, reach, wt, ranged, stun, ice, bleed, zap, ember, kindle, peril, quick, heal, foot, beads, cracks, shock, artR, within, aimed: (col, f) => { edge = col; f(); edge = ''; } }));
  // 성소(shrine.js)가 더 쓰는 것
  const SR = SHRINERUN({ __proto__: K, near2, marks, smash, stun, drop, boltHit, show, shine, coins, reach, heroLook, banY, RC, canPick: G.canPick, want: G.shrineKind, pay: G.shrinePay, save: G.save, quiet: () => !LOUD.on || V.quiet(), rise: () => { if (LOUD.on) V.began(); }, get idle() { return inp.idle; }, get vh() { return vh; }, get topY() { return topY; }, get botY() { return botY; }, get jobY() { return jobY; }, get jobR() { return jobR; }, get ultX() { return ultX; }, get ultY() { return ultY; } });
  // 큰 귀환(exit.js). 보스 파일이 쓰는 것에 몇 가지를 더 얹어 준다
  const XG = EXITRUN(Object.create(K, Object.getOwnPropertyDescriptors({ G, empower, hound, stun, shine, drawZones, under, flee, reach, inp, get vh() { return vh; }, get topY() { return topY; }, get botY() { return botY; }, get cam() { return lid; } })));
  // 무엇을 언제 어디에 얼마나 크게 알릴지(loud.js)
  const V = LOUDRUN({ __proto__: K, drawIcon, RC, trace, save: G.save, worth: G.worth, pop: G.pop, full: G.full, force: G.force, want: G.elite, due: G.anvil, get n() { return SR.wait() ? 0 : combo.n; }, get vh() { return vh; }, get topY() { return topY; }, get botY() { return botY; }, get jobY() { return jobY; }, get jobR() { return jobR; } });
  return {
    start, stop: stopAll, edges, refresh, skill, ult, cool: () => (P ? clamp(P.sk / coolT(), 0, 1) : 0), next: build, homing: () => (P && P.home > 0 ? (P.way < 0 ? 'home' : P.way) : false), recall: (i = -1) => { if (P.dead || shutIn() || (i < 0 && XG.call())) return; if (P.home > 0 && P.way === i) { P.home = 0; return; } P.way = i; P.home = 2; G.snd('home'); },
    chased: () => (W.run && !W.run.out) || W.en.some((e) => e.aw && !e.gone && !e.box && e.k !== 'seal' && e.hp > 0 && Math.hypot(e.x - P.x, e.y - P.y) < 270), // 쫓기는 중인가
    draw: bkDraw, drawn: () => (!P ? [0, false] : [P.ult ? 1 : clamp((P.dr || 0) / SWAP.cd, 0, 1), !(P.dr > 0) && !!P.fu]), flying: () => !!(W && W.bkF), // 바꿔 들기, 단추에 보일 것(기다릴 몫, 금빛인지), 등으로 날아오는 중인지
    bkFly: (it) => { const q = W.drops.find((d) => d.it === it); W.bkF = { it, x: q ? q.x : P.x, y: q ? q.y : P.y - 60, t: 0, T: 0.34 }; G.snd('leap'); },
    line: (m) => V.toast(m), fighting: () => V.busy(), // 작은 한 줄, 깨어 있는 적과 싸우는 중인가
    boxLoose: () => !!(W && W.boxD), // 상자가 아직 바닥에 있다
    exit: XG.ui, exitLight: XG.light, // 귀환 단추에 보여 줄 것
    mood: () => { const xm = XG.mood(); if (xm) return xm; if (W.rest) return ['town', 1]; const b = W.en.find((e) => e.k === 'boss' && e.aw && e.hp > 0); return b ? ['boss', b.rg ? 1.06 : 1] : W.pen || (W.hell && W.hell.on) ? ['boss', 1.06] : ['z' + W.zi, SR.on() ? 1.08 : 1]; }, // 지금 어울리는 곡과 빠르기(sound.js). 격노하면 빨라진다
    dueling: () => !!(W && W.pen), facing: () => !!(W && W.pen && W.pen.me),
    near: () => { const b = W && W.en.find((e) => (e.k === 'boss' || e.lord || e.k === 'mine') && e.aw && e.hp > 0); return b ? [b.n, Math.max(1, Math.ceil(b.hp / b.max * 100))] : null; }, // 싸우던 보스의 이름과 남은 체력(%). 사망 화면에 쓴다
    locked: shutIn, exits: () => W.stairs.map((q) => q.kind),
    // 떠날 때 바닥에 남은 것. 일부러 내려놓은 것은 뺀다
    sweep: () => { const l = W.drops.filter((q) => !q.far && G.canPick(q.it)); l.forEach((q) => { if (G.canPick(q.it)) { q.took = true; G.onPick(q.it); W.drops.splice(W.drops.indexOf(q), 1); } }); },
    release: () => { inp.on = false; inp.keys = {}; },
    toss: (it) => { drop(it, P.x, P.y + 6, 0.4); W.drops[W.drops.length - 1].far = true; }, // 내려놓은 것은 한 번 멀어져야 다시 줍는다
    ground: () => (W ? W.drops.filter((d) => !d.took).map((d) => d.it) : null), // 던전을 아직 안 만들었으면 null
    healed: (v) => txt(P.x, P.y - 40, '+' + num(v), '#8fe08a', 20),
    legend: (it) => { if (W.ban && W.ban.way) W.soon = 0.4; title(it.n, UNI[it.u].p, '#ffab3d'); W.ban.T = 2.8; slow = 0.8; for (let i = 0; i < 4; i++) W.bolts.push({ k: 'ring', x: P.x, y: P.y, r: 60 + i * 55, t: -i * 0.07, T: 0.7, col: i % 2 ? '#fff2c0' : '#ffab3d' }); burst(P.x, P.y - 10, '#ffce5a', 30, 320); G.snd('legend'); G.buzz([30, 40, 80]); },
    duo: (k, n, wait) => { if (!finds.length) findT = wait || 0; finds.push({ k, n }); }, // 처음 켠 조합. n: 몇 번째로 찾은 것인지
    struck: (o) => { o.used = true; burst(o.x, o.y - 34, '#ffb45a', 34, 340); burst(o.x, o.y - 34, '#fff2c0', 12, 220); [[84, '#ff8a3a'], [130, '#ffce5a']].forEach(([r, col], i) => W.bolts.push({ k: 'ring', x: o.x, y: o.y - 20, r, t: -i * 0.07, T: 0.45, col })); W.bolts.push({ k: 'star', x: o.x, y: o.y - 36, r: 74, a: 0, t: 0, T: 0.26, col: '#ffe2a0' }); stop = Math.max(stop, 0.14); if (!calm) shake = Math.max(shake, 7); G.snd('forge'); G.buzz([30, 20, 60]); }, // 모루를 내리친 순간
    level: (up) => { if (LOUD.on && V.level(G.run().bare ? G.run().lv : G.save().lv, up || 1)) return; W.bolts.push({ k: 'ring', x: P.x, y: P.y, r: 90, t: 0, T: 0.5, col: '#ffe9a8' }); txt(P.x, P.y - 54, '레벨 업', '#ffe9a8', 22); },
    portrait: (canvas, eq, dog, t = 0, folk = []) => { const d = Math.min(2, window.devicePixelRatio || 1), b = canvas.getBoundingClientRect(); canvas.width = b.width * d; canvas.height = b.height * d; const g = canvas.getContext('2d'); g.scale(d, d); const gl = g.createRadialGradient(b.width / 2, b.height * 0.6, 8, b.width / 2, b.height * 0.6, b.height * 0.58); gl.addColorStop(0, 'rgba(255,170,80,.28)'); gl.addColorStop(1, 'rgba(255,170,80,0)'); g.fillStyle = gl; g.fillRect(0, 0, b.width, b.height); folk.forEach((k, i) => { const x = [112, -134, 148, -164, 76, -104, 168, -52, 46][i % 9]; fig(g, b.width / 2 + x * Math.min(1, b.width / 358), b.height * (i % 2 ? 0.66 : 0.63), Object.assign({ sw: 0, side: 1 }, FOLK[k].look, { s: 1.34, a: x > 0 ? Math.PI : 0, ph: i * 2, mv: false })); }); fig(g, b.width / 2, b.height * 0.76, Object.assign(heroLook(eq), { s: 2.5, a: 0, rest: -0.42, sw: 0, side: 1, ph: 0, mv: false }));
      if (dog) hnd(g, b.width / 2 - 82, b.height * 0.8 - Math.abs(Math.sin(t * TAU)) * 13, { s: 1.62 * dogSize(dog.lv), f: 1, ph: 0, mv: false, lv: dog.lv, wag: t > 0, t: 0.35 + t }); }, // t: 쓰다듬은 뒤 0에서 1까지
  };
};
