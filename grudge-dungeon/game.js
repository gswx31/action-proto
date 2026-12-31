/* 지하 던전 RPG 시안
 * 뼈대: 문을 골라 내려간다 → 저절로 싸운다 → 주운 장비를 챙긴다 → 귀환하면 내 것, 죽으면 그 층에 원귀가 되어 남는다.
 * 장비는 임자가 '더 깊은 곳에서' 죽을 때마다 원한이 1 오르고 기본 수치가 7%씩 세진다.
 * S.eq 는 집에 있는(잃지 않는) 장비, S.run.eq 는 이번 탐험에서 입고 있는 장비.
 */
'use strict';
(() => {
  const $ = (s) => document.querySelector(s);
  const Q = new URLSearchParams(location.search);
  const KEY = 'grudge-dungeon:v1';
  const DEMO = Q.has('new') || Q.has('deep');
  const app = $('#app'), sheet = $('#sheet'), toastEl = $('#toast');
  const rnd = (a, b) => a + Math.random() * (b - a);
  const ri = (a, b) => Math.floor(rnd(a, b + 1));
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const chance = (p) => Math.random() * 100 < p;
  const num = (n) => Math.round(n).toLocaleString('ko-KR');
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ---------- 저장 ---------- */
  let S;
  const save = () => { if (DEMO) return; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* 저장 공간이 막힌 브라우저 */ } };
  function fresh() {
    return { id: 1, name: '', lv: 1, exp: 0, gold: 0, best: 0, deaths: 0, eq: { w: { id: 0, s: 'w', t: 'sword', n: '녹슨 검', r: 0, lv: 1, af: [], gr: 0, deep: 0, hist: [], plus: 0 } },
      store: [], perks: [], perkQ: 0, perkPick: null, lifts: [1], lift: 1, boss: {}, seen: [], grave: null, run: null, x2: false, mute: false };
  }
  function load() {
    if (!DEMO) { try { const o = JSON.parse(localStorage.getItem(KEY)); if (o && o.eq && o.lv) return Object.assign(fresh(), o); } catch (e) { /* 깨진 저장은 새로 */ } }
    return null;
  }

  /* ---------- 장비 ---------- */
  function rollAf(keys, n, have) {
    const out = have.slice();
    const pool = keys.filter((k) => !out.some((x) => x[0] === k));
    while (n-- > 0 && pool.length) {
      const k = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
      out.push([k, ri(AF[k][1], AF[k][2])]);
    }
    return out;
  }
  function makeItem(lv, r, slot, uni) {
    if (r === 4 && !uni) {
      let ks = Object.keys(UNI).filter((k) => !slot || UNI[k].s === slot);
      const un = ks.filter((k) => !S.seen.includes(k));
      if (un.length && chance(70)) ks = un;
      uni = pick(ks);
    }
    if (uni) {
      const u = UNI[uni];
      return { id: S.id++, s: u.s, t: u.t, n: u.n, r: 4, lv, u: uni, af: rollAf(AFSLOT[u.s], 1, u.af.map((k) => [k, ri(Math.ceil((AF[k][1] + AF[k][2]) / 2), AF[k][2])])), gr: 0, deep: 0, hist: [], plus: 0 };
    }
    const s = slot || pick(Object.keys(SLOTS));
    const t = s === 'w' ? pick(Object.keys(WTYPE)) : undefined;
    return { id: S.id++, s, t, n: pick(PRE) + ' ' + (t ? WTYPE[t].n : pick(NOUN[s])), r, lv, af: rollAf(AFSLOT[s], r, []), gr: 0, deep: 0, hist: [], plus: 0 };
  }
  function rollRarity(min, bonus) {
    const b = 1 + bonus / 100, x = Math.random() * 100;
    const leg = 0.9 * b, ep = leg + 6 * b, ra = ep + 25 * b;
    return Math.max(min, x < leg ? 4 : x < ep ? 3 : x < ra ? 2 : 1);
  }
  const mainVal = (it) => {
    const l = it.lv, b = { w: 6 + 1.6 * l, a: 14 + 4.5 * l, h: 8 + 2.8 * l, g: 2 + 0.55 * l, r: 1.5 + 0.45 * l }[it.s];
    return b * RMUL[it.r] * (1 + 0.08 * it.plus) * (1 + 0.07 * it.gr);
  };
  const mainName = (it) => (it.s === 'a' || it.s === 'h' ? '체력' : '공격력');
  const price = (it) => Math.round((5 + it.lv * 2) * [1, 1, 2.5, 6, 20][it.r] * (1 + it.gr * 0.3));
  const plusCost = (it) => Math.round(18 * Math.pow(it.plus + 1, 1.7) * (1 + it.lv * 0.12) * [1, 1, 1.3, 1.7, 2.2][it.r]);

  /* ---------- 능력치 ---------- */
  function stats(eq) {
    const a = {}, u = {};
    Object.keys(AF).forEach((k) => { a[k] = 0; });
    let atk = 10 + 2 * S.lv, hp = 100 + 12 * S.lv, gr = 0;
    Object.values(eq).forEach((it) => {
      if (!it) return;
      if (it.s === 'a' || it.s === 'h') hp += mainVal(it); else atk += mainVal(it);
      it.af.forEach(([k, v]) => { a[k] += v; });
      if (it.u) u[it.u] = true;
      gr += it.gr;
    });
    const P = (k) => S.perks.includes(k);
    if (P('hp')) a.hpp += 20; if (P('atk')) a.atkp += 15; if (P('crit')) a.crit += 10; if (P('bolt')) a.boltDmg += 50;
    if (P('ls')) a.ls += 3; if (P('spd')) a.aspd += 12; if (P('thorn')) a.thorn += 50; if (P('find')) a.find += 30;
    const wt = WTYPE[(eq.w && eq.w.t) || 'sword'];
    return { a, u, gr, wt, atk: atk * (1 + a.atkp / 100), hp: hp * (1 + a.hpp / 100), aps: wt.aps * (1 + a.aspd / 100), crit: 5 + a.crit, cd: 1.6 + a.cdmg / 100,
      ls: a.ls * (u.hunger ? 3 : 1) / 100, red: Math.min(0.7, a.red / 100), thorn: a.thorn * (u.warden ? 3 : 1) / 100, cap: u.awl ? 9999 : 10 + (P('blood') ? 5 : 0),
      every: u.storm ? 2 : 3, bag: 5 + (u.thief ? 2 : 0) + (P('bag') ? 1 : 0), ghost: P('ghost') ? 1.35 : 1 };
  }
  // 비교용 어림값. 조합이 맞물리는 것까지 대충 본다
  function power(eq) {
    const s = stats(eq), a = s.a, hit = s.atk * s.wt.mul;
    const crit = Math.min(1, (s.crit + a.bleedCrit * (a.bleed || a.critBleed ? 0.7 : 0) + a.shCrit * (a.shield ? 0.4 : 0)) / 100);
    const st = Math.min(Math.min(s.cap, 30), s.aps * 4 * (a.bleed / 100 + crit * a.critBleed + (a.bolt ? a.boltBleed / s.every : 0)) + (s.thorn ? a.thornBleed * 2.5 : 0));
    let dps = hit * s.aps * (1 + crit * (s.cd - 1)) + s.atk * 0.1 * st * (1 + a.bleedDmg / 100) * (s.u.burst ? 1.6 : 1);
    dps += s.aps / s.every * s.atk * a.bolt / 100 * (1 + a.boltDmg / 100) * (s.u.eye ? 1 + 0.2 * st : 1);
    dps += s.thorn * s.atk / 1.5;
    dps *= 1 + a.low / 100 * 0.3 + (a.shield ? a.shDmg / 100 * 0.4 : 0) + a.full / 100 * 2.5 + (s.u.spite ? 0.06 * s.gr : 0) + (s.u.greedy ? 0.4 : 0) + a.first / 100 * 0.2 + (s.u.exec ? 0.2 : 0);
    const stun = (a.bolt ? a.boltStun / 100 * 0.3 : 0) + (s.u.bell ? 0.35 : 0) + (s.wt.stun || 0) / 200;
    const ehp = s.hp * (1 + a.shield / 100) / (1 - s.red) * (1 + s.ls * 5 + a.kill / 100 + (s.thorn ? a.thornLs / 30 : 0) + stun + (s.u.headless ? 0.35 : 0) + (s.u.coffin ? 0.2 : 0));
    return Math.sqrt(dps * ehp) * 4;
  }
  const myEq = () => (S.run ? S.run.eq : S.eq);
  const delta = (it) => power(Object.assign({}, myEq(), { [it.s]: it })) - power(myEq());

  /* ---------- 소리와 진동 ---------- */
  let ac = null;
  function snd(kind) {
    if (S.mute) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      if (ac.state === 'suspended') ac.resume();
      const t = ac.currentTime, [f0, f1, d, v, ty] = { hit: [190, 70, 0.07, 0.10, 'square'], crit: [320, 60, 0.13, 0.16, 'sawtooth'], bolt: [1400, 200, 0.1, 0.07, 'sawtooth'], hurt: [95, 45, 0.12, 0.16, 'triangle'],
        kill: [150, 32, 0.32, 0.2, 'square'], good: [520, 1040, 0.28, 0.09, 'triangle'], legend: [330, 1320, 0.7, 0.12, 'triangle'], die: [120, 25, 1.1, 0.24, 'sawtooth'], tap: [420, 380, 0.03, 0.04, 'triangle'] }[kind];
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = ty; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d);
      g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d + 0.02);
    } catch (e) { /* 소리가 없어도 게임은 돈다 */ }
  }
  const buzz = (n) => { if (!S.mute && navigator.vibrate) { try { navigator.vibrate(n); } catch (e) { /* 무시 */ } } };
  document.addEventListener('visibilitychange', () => { if (ac) { if (document.hidden) ac.suspend(); else ac.resume(); } });
  let tT = 0;
  function toast(m) { toastEl.textContent = m; toastEl.className = 'on'; clearTimeout(tT); tT = setTimeout(() => { toastEl.className = ''; }, 1500); }

  /* ---------- 문 ---------- */
  const zone = (f) => ZONES[Math.floor((f - 1) / 10) % 3];
  const base = (f) => ({ hp: 40 + 14 * f + 0.9 * f * f, atk: 5 + 1.5 * f + 0.05 * f * f });
  function mob(f, k) {
    const z = zone(f), b = base(f), m = pick(z.m), d = { k, n: m[0], tr: m[1] ? [m[1]] : [], hp: b.hp, atk: b.atk, spd: 1.5, slot: pick(Object.keys(SLOTS)), f };
    if (k === 'elite') {
      const ex = pick(['def', 'ref', 'vam', 'reg', 'psn'].filter((t) => !d.tr.includes(t)));
      d.tr.push(ex); d.n = '광포한 ' + d.n; d.hp *= 1.9; d.atk *= 1.2;
    }
    if (d.tr.includes('big')) { d.hp *= 1.4; d.atk *= 1.5; d.spd = 2.2; }
    if (d.tr.includes('eva')) { d.hp *= 0.8; d.atk *= 0.8; d.spd = 1.15; }
    return d;
  }
  function ghost(f) {
    // 원한이 쌓인 장비를 든 원귀. 앞 임자들은 저마다 더 깊은 곳에서 죽었다
    const n = Math.min(f - 1, ri(1, 3 + Math.floor(f / 10))), names = GHOSTS.slice().sort(() => Math.random() - 0.5).slice(0, n);
    const fl = new Set([f]); while (fl.size < n) fl.add(ri(1, f));
    const fs = [...fl].sort((a, b) => a - b), it = makeItem(f, chance(18) ? 4 : chance(55) ? 3 : 2);
    it.hist = names.map((x, i) => [x, fs[i]]); it.gr = n; it.deep = f;
    const b = base(f);
    return { k: 'ghost', n: names[n - 1] + '의 원귀', tr: [pick(['vam', 'ref', 'eva', 'reg'])], hp: b.hp * (1.4 + 0.12 * n), atk: b.atk * (1.1 + 0.05 * n), spd: 1.4, f, items: [it] };
  }
  function myGhost() {
    const g = S.grave, b = base(g.f);
    return { k: 'mine', n: (S.name || '이름 없는 자') + '의 원귀', tr: ['vam'], hp: b.hp * 1.6, atk: b.atk * 1.15, spd: 1.4, f: g.f, items: g.items, gold: g.gold };
  }
  function genDoors(f, last) {
    if (S.grave && S.grave.f === f && f % 10 !== 0) return [myGhost(), mob(f, 'mob')];
    if (f % 10 === 0) {
      const z = zone(f), b = base(f), d = { k: 'boss', n: z.b[0], tr: z.b[1].slice(), hp: b.hp * 4.5, atk: b.atk * 1.35, spd: z.b[1].includes('big') ? 1.8 : 1.4, f };
      return S.grave && S.grave.f === f ? [d, myGhost()] : [d];
    }
    const x = Math.random() * 100;
    const A = mob(f, 'mob');
    let B = x < 15 ? mob(f, 'elite') : x < 27 && f >= 3 ? ghost(f) : x < 36 && last !== 'spring' && f > 1 ? { k: 'spring', n: '맑은 샘', f } : x < 45 && f > 1 ? { k: 'chest', n: '저주받은 상자', f } : mob(f, 'mob');
    for (let i = 0; i < 8 && B.n === A.n; i++) B = mob(f, 'mob');
    return Math.random() < 0.5 ? [A, B] : [B, A];
  }

  /* ---------- 탐험 ---------- */
  function enter() {
    const f = S.lift;
    S.run = { f, streak: 0, dry: 0, gold: 0, bag: [], eq: Object.assign({}, S.eq), pot: 2 + (S.perks.includes('pot') ? 1 : 0), hp: 0, revived: false, loot: [], phase: 'door', doors: [], t0: Date.now(), from: f };
    S.run.hp = stats(S.run.eq).hp;
    S.run.doors = genDoors(f, '');
    S.best = Math.max(S.best, f);
    save(); show();
  }
  const greed = () => S.run.streak * 6;
  function openDoor(i) {
    const R = S.run, d = R.doors[i];
    if (!d) return;
    if (d.k === 'spring') {
      const st = stats(R.eq), h = Math.min(st.hp - R.hp, st.hp * 0.45); R.hp += h; snd('good'); toast('체력 +' + num(h)); R.last = 'spring'; nextFloor(); return;
    }
    if (d.k === 'chest') {
      const st = stats(R.eq); R.hp = Math.max(1, R.hp - st.hp * 0.2); snd('hurt'); buzz(30);
      R.loot.push(makeItem(R.f, rollRarity(2, greed() + st.a.find))); R.phase = 'clear'; R.last = 'chest'; save(); show(); return;
    }
    R.foe = Object.assign({}, d, { max: d.hp }); R.phase = 'fight'; R.last = d.k; save(); show();
  }
  function nextFloor() {
    const R = S.run; R.f++; R.streak++; S.best = Math.max(S.best, R.f); R.doors = genDoors(R.f, R.last); R.phase = 'door'; R.foe = null; save(); show();
  }
  // 특성 고르기 → 주운 장비 처리 → 다음 층
  function flow() {
    const R = S.run;
    if (S.perkQ > 0) return perkView();
    if (R.loot.length) return lootView();
    if (R.back) { R.back = 0; R.phase = 'door'; save(); return doorView(); }
    nextFloor();
  }
  function goHome() {
    const R = S.run, got = R.bag.slice();
    Object.keys(R.eq).forEach((s) => { const n = R.eq[s], o = S.eq[s]; if (n && (!o || o.id !== n.id)) { got.push(n); if (o) S.store.push(o); S.eq[s] = n; } });
    R.bag.forEach((it) => S.store.push(it));
    S.gold += R.gold; S.run = null; save(); snd('good');
    endView({ home: true, f: R.f, got, gold: R.gold, sec: (Date.now() - R.t0) / 1000 });
  }
  function die(by) {
    const R = S.run, lost = R.bag.slice();
    Object.keys(R.eq).forEach((s) => { const n = R.eq[s], o = S.eq[s]; if (n && (!o || o.id !== n.id)) lost.push(n); });
    const old = S.grave, up = {};
    lost.forEach((it) => { if (R.f > it.deep) { it.gr++; it.deep = R.f; up[it.id] = 1; } it.hist.push([S.name || '', R.f]); });
    const same = !!old && old.f === R.f, replaced = !!(lost.length && old && !same); // 같은 층에서 또 죽으면 합친다
    if (lost.length) S.grave = { f: R.f, items: same ? old.items.concat(lost) : lost, gold: Math.round(R.gold / 2) + (same ? old.gold || 0 : 0) };
    S.deaths++; S.run = null; save(); snd('die'); buzz([60, 40, 160]);
    endView({ f: R.f, by, got: lost, up, replaced, sec: (Date.now() - R.t0) / 1000 });
  }

  /* ---------- 싸움 ---------- */
  let F = null, raf = 0;
  function fightView() {
    const R = S.run, foe = R.foe, st = stats(R.eq);
    app.className = 'fight' + (foe.k === 'boss' ? ' boss' : foe.k === 'ghost' || foe.k === 'mine' ? ' spirit' : '');
    app.innerHTML = head() + `<div class="arena" id="arena"><div class="foe" id="foe"><div class="nm">${[...foe.n].map((c) => c === ' ' ? '<i class="sp"></i>' : `<b style="--x:${ri(-140, 140)}px;--y:${ri(60, 260)}px;--r:${ri(-200, 200)}deg">${esc(c)}</b>`).join('')}</div>
      <div class="trs">${foe.tr.map((t) => `<span>${TR[t]}</span>`).join('')}</div><div class="bar foeb"><u id="fh2"></u><i id="fh"></i></div><div class="sub"><span id="fhp"></span><span id="fst"></span></div></div><div id="pops"></div></div>
      <div class="me" id="me"><div class="sub"><span id="mhp"></span><span id="msh"></span></div><div class="bar meb"><u id="mh2"></u><i id="mh"></i><s id="ms"></s></div></div>
      <div class="acts"><button class="btn" id="bpot" data-a="pot"></button><button class="btn" data-a="flee">도망<small>${st.u.thief ? '잃는 것 없음' : R.bag.length ? '가방 장비 1개 잃음' : '골드 절반 잃음'}</small></button><button class="btn x" data-a="x2">x${S.x2 ? 2 : 1}</button></div>`;
    F = { st, n: 0, first: true, pt: 0.35, ft: foe.spd * 0.7, bl: 0, blT: 0, tick: 0.5, stun: 0, psn: 0, psnT: 0, sh: st.hp * st.a.shield / 100, saveT: 1, over: false, el: {} };
    F.shMax = F.sh;
    ['foe', 'fh', 'fh2', 'fhp', 'fst', 'mh', 'mh2', 'ms', 'mhp', 'msh', 'me', 'pops', 'bpot'].forEach((k) => { F.el[k] = document.getElementById(k); });
    if (window.Playtest) Playtest.fightStart();
    paint();
    let last = performance.now();
    cancelAnimationFrame(raf);
    const loop = (t) => {
      if (!F || F.over) return;
      let dt = Math.min(0.1, (t - last) / 1000) * (S.x2 ? 2 : 1); last = t;
      while (dt > 0 && F && !F.over) { step(Math.min(dt, 0.05)); dt -= 0.05; }
      if (F && !F.over) { paint(); raf = requestAnimationFrame(loop); }
    };
    raf = requestAnimationFrame(loop);
  }
  function paint() {
    const R = S.run, foe = R.foe, e = F.el, st = F.st, p = clamp(foe.hp / foe.max, 0, 1) * 100, q = clamp(R.hp / st.hp, 0, 1) * 100;
    e.fh.style.width = e.fh2.style.width = p + '%'; e.mh.style.width = e.mh2.style.width = q + '%';
    e.ms.style.width = clamp(F.sh / st.hp, 0, 1) * 100 + '%';
    e.fhp.textContent = num(Math.max(0, foe.hp)); e.mhp.textContent = `${num(Math.max(0, R.hp))} / ${num(st.hp)}`;
    e.fst.innerHTML = (F.bl ? `<em class="k-bl">출혈 ${F.bl}</em>` : '') + (F.stun > 0 ? '<em class="k-bo">기절</em>' : '');
    e.msh.innerHTML = (F.sh > 0 ? `<em class="k-sh">보호막 ${num(F.sh)}</em>` : '') + (F.psn > 0 ? '<em class="k-ps">독</em>' : '');
    e.me.classList.toggle('low', q <= 40);
    const no = st.u.hunger || R.pot <= 0; e.bpot.disabled = no;
    const tx = st.u.hunger ? '사용 불가' : '남은 수 ' + R.pot;
    if (F.pTx !== tx) { F.pTx = tx; e.bpot.innerHTML = `물약<small>${tx}</small>`; }
  }
  function pop(txt, cls, mine) {
    const p = F.el.pops; if (p.childElementCount > 22) p.firstChild.remove();
    const s = document.createElement('span'); s.className = cls + (mine ? ' mine' : ''); s.textContent = txt;
    s.style.left = rnd(mine ? 30 : 22, mine ? 70 : 78) + '%'; s.addEventListener('animationend', () => s.remove()); p.append(s);
  }
  function shake(el, cls) { el.classList.remove('hit', 'big'); void el.offsetWidth; el.classList.add(cls); }
  function mult() {
    const R = S.run, a = F.st.a, u = F.st.u;
    let m = 1;
    if (R.hp <= F.st.hp * 0.4) m += a.low / 100;
    if (F.sh > 0) m += a.shDmg / 100;
    m += a.full / 100 * R.bag.length;
    if (u.greedy && R.bag.length >= F.st.bag) m += 0.8;
    if (u.spite) m += 0.06 * F.st.gr;
    return m * (R.foe.k === 'ghost' || R.foe.k === 'mine' ? F.st.ghost : 1);
  }
  function addBleed(n) { if (n <= 0) return; if (!F.bl) F.tick = 0.5; F.bl = Math.min(F.st.cap, F.bl + n); F.blT = 4; }
  const bleedHit = () => F.st.atk * 0.1 * (1 + F.st.a.bleedDmg / 100) * mult();
  // kind: atk 기본 공격, bolt 번개, thorn 반격, scale 보호막 폭발
  function strike(v, kind) {
    const R = S.run, foe = R.foe, st = F.st, a = st.a;
    if (F.over) return false;
    if (kind === 'atk' && foe.tr.includes('eva') && chance(25)) { pop('회피', 'miss'); return false; }
    let d = v * rnd(0.9, 1.1) * mult();
    if (kind === 'atk' && F.first) { d *= 1 + a.first / 100; F.first = false; }
    const crit = chance(st.crit + (F.bl ? a.bleedCrit : 0) + (F.sh > 0 ? a.shCrit : 0));
    if (crit) d *= st.cd;
    if (foe.tr.includes('def') && kind !== 'bolt') d = Math.max(d * 0.35, d - (3 + foe.f * 1.1));
    foe.hp -= d;
    pop((kind === 'thorn' ? '반격 ' : '') + num(d), (crit ? 'crit ' : '') + (kind === 'bolt' ? 'k-bo' : kind === 'atk' ? '' : 'k-th'));
    shake(F.el.foe, crit || kind === 'bolt' ? 'big' : 'hit');
    snd(kind === 'bolt' ? 'bolt' : crit ? 'crit' : 'hit'); if (crit) buzz(12);
    if (st.ls) R.hp = Math.min(st.hp, R.hp + d * st.ls);
    if (crit) {
      addBleed(a.critBleed);
      if (st.u.burst && F.bl) { const b = F.bl * bleedHit() * Math.max(1, F.blT); F.bl = 0; foe.hp -= b; pop(num(b), 'crit k-bl'); }
    }
    if (st.u.exec && foe.hp > 0 && foe.hp <= foe.max * 0.2) { foe.hp = 0; pop('처형', 'crit k-bl'); }
    if (foe.hp <= 0) { win(); return true; }
    if (kind === 'atk' && foe.tr.includes('ref')) hurt(foe.atk * 0.14 / Math.max(1, st.aps), true);
    return true;
  }
  function swing() {
    const R = S.run, st = F.st, a = st.a; F.n++;
    const ok = strike(st.atk * st.wt.mul, 'atk'); if (F.over) return;
    if (ok) {
      if (chance(a.bleed)) addBleed(1);
      if (st.wt.stun && chance(st.wt.stun)) F.stun = Math.max(F.stun, 0.8);
    }
    if (F.n % 3 === 0 && st.u.bell) F.stun = Math.max(F.stun, 1);
    if (a.bolt && F.n % st.every === 0) {
      strike(st.atk * a.bolt / 100 * (1 + a.boltDmg / 100) * (st.u.eye ? 1 + 0.2 * F.bl : 1), 'bolt'); if (F.over) return;
      addBleed(a.boltBleed); if (chance(a.boltStun)) F.stun = Math.max(F.stun, 1);
    }
  }
  function hurt(d, quiet) {
    const R = S.run, st = F.st;
    if (F.over) return 0;
    d *= 1 - st.red; if (st.u.coffin && !R.bag.length) d *= 0.55;
    if (F.sh > 0) {
      const ab = Math.min(F.sh, d); F.sh -= ab; d -= ab;
      if (F.sh <= 0.01) { F.sh = 0; if (st.u.scale) { strike(st.atk * 6, 'scale'); if (F.over) return 0; } }
    }
    R.hp -= d;
    if (d >= 1) pop('-' + num(d), quiet ? 'small' : 'hurt', true);
    if (R.hp <= 0) {
      if (st.u.headless && !R.revived) { R.revived = true; R.hp = st.hp * 0.5; pop('부활', 'crit k-sh', true); buzz(60); } else { lose(); }
    }
    return d;
  }
  function foeSwing() {
    const R = S.run, foe = R.foe, st = F.st, a = st.a;
    const d = hurt(foe.atk * rnd(0.88, 1.12)); if (F.over) return;
    shake(F.el.me, 'hit'); snd('hurt');
    if (foe.tr.includes('vam')) foe.hp = Math.min(foe.max, foe.hp + d * 0.6);
    if (foe.tr.includes('psn')) { F.psn = Math.min(6, F.psn + 1); F.psnT = 1; }
    if (st.thorn) {
      strike(st.atk * st.thorn, 'thorn'); if (F.over) return;
      addBleed(a.thornBleed); if (a.thornLs) R.hp = Math.min(st.hp, R.hp + st.hp * a.thornLs / 100);
    }
  }
  function step(dt) {
    const R = S.run, foe = R.foe, st = F.st;
    if (F.bl) {
      F.blT -= dt; F.tick -= dt;
      if (F.tick <= 0) { F.tick += 0.5; const b = F.bl * bleedHit() * 0.5; foe.hp -= b; pop(num(b), 'k-bl small'); if (foe.hp <= 0) return win(); }
      if (F.blT <= 0) F.bl = 0;
    }
    if (foe.tr.includes('reg')) foe.hp = Math.min(foe.max, foe.hp + foe.max * (foe.k === 'boss' ? 0.007 : 0.02) * dt);
    if (F.psn) { F.psnT -= dt; if (F.psnT <= 0) { F.psnT = 1; hurt(foe.atk * 0.07 * F.psn, true); if (F.over) return; } }
    const fast = st.u.lantern && R.hp <= st.hp * 0.4 ? 1.7 : 1;
    F.pt -= dt * fast; if (F.pt <= 0) { F.pt += 1 / st.aps; swing(); if (F.over) return; }
    if (F.stun > 0) F.stun -= dt; else { F.ft -= dt; if (F.ft <= 0) { F.ft += foe.spd; foeSwing(); if (F.over) return; } }
    F.saveT -= dt; if (F.saveT <= 0) { F.saveT = 1; save(); }
  }
  function win() {
    const R = S.run, foe = R.foe, st = F.st; F.over = true; foe.hp = 0;
    if (foe.tr.includes('boom')) { const d = Math.min(R.hp - 1, foe.atk * 1.6 * (1 - st.red)); if (d > 0) { R.hp -= d; pop('-' + num(d), 'hurt', true); } }
    R.hp = Math.min(st.hp, R.hp + st.hp * st.a.kill / 100);
    const k = { mob: 1, elite: 2.5, ghost: 2, mine: 1, boss: 8 }[foe.k];
    const g = Math.round((3 + R.f * 1.2) * k * (1 + (greed() + st.a.gold) / 100)) + (foe.gold || 0);
    R.gold += g;
    const b = greed() + st.a.find;
    if (foe.k === 'mob') { if (R.dry >= 2 || chance(55)) { R.loot.push(makeItem(R.f, rollRarity(1, b), foe.slot)); R.dry = 0; } else R.dry++; }
    if (foe.k === 'elite') R.loot.push(makeItem(R.f, rollRarity(2, b * 1.5 + 60), foe.slot));
    if (foe.k === 'ghost' || foe.k === 'mine') foe.items.forEach((it) => R.loot.push(it));
    if (foe.k === 'mine') S.grave = null;
    if (foe.k === 'boss') {
      R.loot.push(makeItem(R.f, !S.boss[R.f] || chance(30) ? 4 : 3)); S.boss[R.f] = 1; R.pot++; R.hp = Math.min(st.hp, R.hp + st.hp * 0.5);
      if (!S.lifts.includes(R.f + 1)) { S.lifts.push(R.f + 1); S.lift = R.f + 1; }
    }
    R.loot.forEach((it) => { if (it.u && !S.seen.includes(it.u)) S.seen.push(it.u); });
    S.exp += Math.round((4 + 2 * R.f) * k); let up = 0;
    while (S.exp >= need()) { S.exp -= need(); S.lv++; up++; if (S.lv % 5 === 0 && S.perks.length + S.perkQ < Object.keys(PERK).length) S.perkQ++; }
    if (up) { const n = stats(R.eq); R.hp += n.hp - st.hp; }
    R.phase = 'clear'; save(); paint();
    F.el.foe.classList.add('dead'); snd('kill'); buzz(35); pop('+' + num(g) + ' 골드', 'gold');
    if (up) { toast('레벨 업  Lv.' + S.lv); snd('good'); }
    setTimeout(() => { F = null; if (S.run === R) flow(); }, foe.k === 'boss' ? 1300 : 700);
  }
  const need = () => 20 + 14 * S.lv + 3 * S.lv * S.lv;
  function lose() {
    F.over = true; paint(); const by = S.run.foe.n;
    app.classList.add('dying'); const E = F; setTimeout(() => { if (F === E) { F = null; die(by); } }, 900);
    // 여기서 앱을 꺼도 죽음은 그대로다
    S.run.phase = 'dead'; S.run.by = by; save();
  }
  function flee() {
    if (!F || F.over) return;
    const R = S.run; F.over = true; F = null;
    if (!stats(R.eq).u.thief) {
      if (R.bag.length) { const it = R.bag.splice(Math.floor(Math.random() * R.bag.length), 1)[0]; toast(it.n + ' 잃음'); } else { const g = Math.floor(R.gold / 2); R.gold -= g; toast('골드 ' + num(g) + ' 잃음'); }
    }
    R.foe = null; R.phase = 'door'; R.last = 'flee'; R.streak = Math.max(0, R.streak - 1); R.doors = genDoors(R.f, 'spring'); save(); show();
  }

  /* ---------- 화면 ---------- */
  const hl = (t) => esc(t).replace(/출혈/g, '<em class="k-bl">출혈</em>').replace(/번개/g, '<em class="k-bo">번개</em>').replace(/보호막/g, '<em class="k-sh">보호막</em>').replace(/반격/g, '<em class="k-th">반격</em>').replace(/치명타/g, '<em class="k-cr">치명타</em>').replace(/원한/g, '<em class="k-gr">원한</em>');
  const nameOf = (it) => `<span class="r${it.r}">${esc(it.n)}${it.plus ? ' +' + it.plus : ''}</span>${it.gr ? ` <em class="k-gr">원한 ${it.gr}</em>` : ''}`;
  const lines = (it) => `<li>${mainName(it)} +${num(mainVal(it))}${it.t && it.t !== 'sword' ? ` <small>공격 속도 ${WTYPE[it.t].aps}</small>` : ''}</li>` + it.af.map(([k, v]) => `<li>${hl(AF[k][0].replace('{v}', v))}</li>`).join('') + (it.u ? `<li class="uni">${hl(UNI[it.u].p)}</li>` : '');
  const histOf = (it) => (it.hist.length ? `<ol class="hist">${it.hist.slice(-5).map(([n, f]) => `<li><span>${esc(n || S.name || '이름 없는 자')}</span><span>지하 ${f}층 사망</span></li>`).join('')}</ol>` : '');
  const card = (it, cap) => `<div class="card b${it.r}"><p class="cap">${cap || RAR[it.r] + ' ' + SLOTS[it.s]}<span>Lv.${it.lv}</span></p><h3>${nameOf(it)}</h3><ul>${lines(it)}</ul>${histOf(it)}</div>`;
  const diffTag = (it) => { const d = Math.round(delta(it)); return `<span class="df ${d > 0 ? 'up' : d < 0 ? 'dn' : ''}">전투력 ${d > 0 ? '+' : ''}${num(d)}</span>`; };
  function head() {
    const R = S.run;
    return `<header><div class="fl"><small>${zone(R.f).n}</small><strong>지하 ${R.f}층</strong></div><div class="hr"><span>Lv.${S.lv}</span><span>골드 ${num(R.gold)}</span></div></header>`;
  }
  const hpLine = () => { const st = stats(S.run.eq), q = clamp(S.run.hp / st.hp, 0, 1) * 100; return `<div class="me ${q <= 40 ? 'low' : ''}"><div class="sub"><span>${num(S.run.hp)} / ${num(st.hp)}</span><span>물약 ${S.run.pot}</span></div><div class="bar meb"><i style="width:${q}%"></i></div></div>`; };
  function bagLine() {
    const R = S.run, n = Math.max(stats(R.eq).bag, R.bag.length);
    return `<div class="bag"><p><span>가방 ${R.bag.length}/${stats(R.eq).bag}</span>${R.streak ? `<span>연속 ${R.streak}층  장비 등급 +${greed()}%</span>` : ''}</p><div>${Array.from({ length: n }, (_, i) => { const it = R.bag[i]; return it ? `<button class="b${it.r}" data-a="bag:${it.id}">${SLOTS[it.s]}${it.gr ? `<em class="k-gr">${it.gr}</em>` : ''}</button>` : '<span></span>'; }).join('')}</div></div>`;
  }
  function doorView() {
    const R = S.run; app.className = 'door';
    const st = stats(R.eq);
    const D = R.doors.map((d, i) => {
      const cl = d.k === 'ghost' || d.k === 'mine' ? 'spirit' : d.k;
      if (d.k === 'spring') return `<button class="dr ${cl}" data-a="open:${i}"><h2>${d.n}</h2><p class="rw">체력 45% 회복</p></button>`;
      if (d.k === 'chest') return `<button class="dr ${cl}" data-a="open:${i}"><h2>${d.n}</h2><p class="st">체력 ${num(st.hp * 0.2)} 소모</p><p class="rw">희귀 이상 장비</p></button>`;
      const it = d.items && d.items[0];
      const rw = d.k === 'mine' ? `잃은 장비 ${d.items.length}개` : d.k === 'ghost' ? `${SLOTS[it.s]}  ${nameOf(it)}` : d.k === 'boss' ? (S.boss[R.f] ? '영웅 이상 장비' : '전설 장비') : d.k === 'elite' ? '희귀 이상 ' + SLOTS[d.slot] : SLOTS[d.slot];
      return `<button class="dr ${cl}" data-a="open:${i}"><h2>${esc(d.n)}</h2><p class="st">체력 ${num(d.hp)}  공격력 ${num(d.atk)}</p>${d.tr.length ? `<p class="trs">${d.tr.map((t) => `<span>${TR[t]}</span>`).join('')}</p>` : ''}<p class="rw">${rw}</p></button>`;
    }).join('');
    app.innerHTML = head() + `<div class="doors">${D}</div>` + hpLine() + bagLine() + `<div class="acts"><button class="btn home" data-a="home">귀환<small>골드 ${num(R.gold)}  장비 ${R.bag.length + Object.keys(R.eq).filter((s) => R.eq[s] && (!S.eq[s] || S.eq[s].id !== R.eq[s].id)).length}</small></button></div>`;
  }
  function lootView() {
    const R = S.run, it = R.loot[0], cur = R.eq[it.s], full = R.bag.length >= stats(R.eq).bag;
    app.className = 'loot';
    app.innerHTML = head() + `<div class="scroll">${card(it)}<p class="cmp">${diffTag(it)}</p>${cur ? card(cur, '착용 중') : ''}</div>` + bagLine() +
      `<div class="acts"><button class="btn" data-a="drop">버리기<small>골드 ${num(price(it))}</small></button><button class="btn" data-a="keep" ${full ? 'disabled' : ''}>담기<small>${full ? '가방 가득' : '귀환하면 획득'}</small></button><button class="btn main" data-a="wear">착용</button></div>`;
    if (R.shown !== it.id) { R.shown = it.id; snd(it.r === 4 ? 'legend' : 'good'); if (it.r === 4) buzz([30, 40, 80]); }
  }
  function perkView() {
    const ks = Object.keys(PERK).filter((k) => !S.perks.includes(k));
    if (!S.perkPick) { S.perkPick = ks.sort(() => Math.random() - 0.5).slice(0, 3); save(); }
    app.className = 'perk';
    app.innerHTML = head() + `<div class="scroll mid"><p class="big">Lv.${S.lv}</p>${S.perkPick.map((k) => `<button class="dr" data-a="perk:${k}"><h2>${PERK[k][0]}</h2><p class="rw">${hl(PERK[k][1])}</p></button>`).join('')}</div>`;
  }
  let lastEnd = null;
  function endView(o) {
    lastEnd = o; app.className = o.home ? 'end' : 'end lost';
    const list = o.got.map((it) => `<li>${nameOf(it)}${o.up && o.up[it.id] ? '<b class="k-gr">원한 +1</b>' : ''}</li>`).join('');
    app.innerHTML = `<div class="scroll mid"><p class="big">${o.home ? '귀환' : '사망'}</p><p class="wh">지하 ${o.f}층${o.by ? '  ' + esc(o.by) : ''}</p>
      ${o.got.length ? `<p class="cap2">${o.home ? '획득한 장비' : '원귀가 가져간 장비'}</p><ul class="got">${list}</ul>` : ''}${o.home ? `<p class="wh">골드 +${num(o.gold)}</p>` : ''}
      ${!o.home && o.got.length ? `<p class="wh k-gr">지하 ${o.f}층에 내 원귀가 나타났습니다</p>${o.replaced ? '<p class="wh dim">이전 원귀는 사라졌습니다</p>' : ''}` : ''}
      ${!o.home && !S.name ? '<label class="nm">묘비에 새길 이름<input id="nmIn" maxlength="8" autocomplete="off" placeholder="이름 없는 자"></label>' : ''}</div><div class="acts"><button class="btn main" data-a="town">마을로</button></div>`;
  }
  function townView() {
    app.className = 'town'; S.run = null;
    const row = (it, s) => (it ? `<button class="row b${it.r}" data-a="it:${it.id}"><small>${SLOTS[it.s]}</small><span>${nameOf(it)}</span><i>${s ? '' : diffTag(it).replace('전투력 ', '')}</i></button>` : `<div class="row none"><small>${SLOTS[s]}</small><span>없음</span></div>`);
    const st = S.store.slice().sort((a, b) => b.r - a.r || b.gr - a.gr || b.lv - a.lv), junk = S.store.filter((it) => it.r <= 2 && !it.gr);
    const g = S.grave;
    app.innerHTML = `<header><div class="fl"><small>${esc(S.name || '이름 없는 자')}</small><strong>전투력 ${num(power(S.eq))}</strong></div><div class="hr"><span>Lv.${S.lv}</span><span>골드 ${num(S.gold)}</span></div></header>
      <div class="bar xp"><i style="width:${clamp(S.exp / need(), 0, 1) * 100}%"></i></div>
      <div class="scroll"><div class="ttl"><h4>장비</h4><button data-a="codex">전설 ${S.seen.length}/${Object.keys(UNI).length}</button></div>${Object.keys(SLOTS).map((s) => row(S.eq[s], s)).join('')}
      <div class="ttl"><h4>창고 ${S.store.length}</h4>${junk.length ? `<button data-a="junk">희귀 이하 모두 판매  ${num(junk.reduce((a, it) => a + price(it), 0))}</button>` : ''}</div>${st.map((it) => row(it)).join('')}
      ${S.perks.length ? `<div class="ttl"><h4>특성</h4></div><p class="pk">${S.perks.map((k) => `<span>${PERK[k][0]}<small>${hl(PERK[k][1])}</small></span>`).join('')}</p>` : ''}
      <div class="ttl"><h4>기록</h4><button data-a="mute">소리 ${S.mute ? '꺼짐' : '켜짐'}</button></div><p class="rec">최고 지하 ${S.best}층  사망 ${S.deaths}회</p></div>
      ${g ? `<p class="grave">내 원귀  지하 ${g.f}층  장비 ${g.items.length}개</p>` : ''}
      ${S.lifts.length > 1 ? `<div class="lifts">${S.lifts.slice().sort((a, b) => a - b).map((f) => `<button class="${f === S.lift ? 'on' : ''}" data-a="lift:${f}">${f}층</button>`).join('')}</div>` : ''}
      <div class="acts"><button class="btn main" data-a="enter">지하 ${S.lift}층 입장</button></div>`;
  }
  function closeSheet() { sheet.className = ''; sheet.innerHTML = ''; }
  function openSheet(html) { sheet.innerHTML = `<div class="pane">${html}</div>`; sheet.className = 'on'; }
  function itemSheet(id) {
    const worn = Object.values(S.eq).find((x) => x && x.id === id), it = worn || S.store.find((x) => x.id === id); if (!it) return closeSheet();
    const cur = !worn && S.eq[it.s], c = plusCost(it), max = it.plus >= 15;
    openSheet(`<div class="scroll">${card(it)}${worn ? '' : `<p class="cmp">${diffTag(it)}</p>`}${cur ? card(cur, '착용 중') : ''}</div><div class="acts"><button class="btn" data-a="close">닫기</button>${worn ? '' : `<button class="btn" data-a="sell:${id}">판매<small>${num(price(it))}</small></button>`}<button class="btn" data-a="plus:${id}" ${max || S.gold < c ? 'disabled' : ''}>강화<small>${max ? '최대' : num(c)}</small></button>${worn ? '' : `<button class="btn main" data-a="eq:${id}">착용</button>`}</div>`);
  }
  function bagSheet(id) {
    const R = S.run, it = R.bag.find((x) => x.id === id); if (!it) return closeSheet();
    const cur = R.eq[it.s];
    openSheet(`<div class="scroll">${card(it)}<p class="cmp">${diffTag(it)}</p>${cur ? card(cur, '착용 중') : ''}</div><div class="acts"><button class="btn" data-a="close">닫기</button><button class="btn" data-a="bdrop:${id}">버리기<small>골드 ${num(price(it))}</small></button><button class="btn main" data-a="bwear:${id}">착용</button></div>`);
  }
  function codex() {
    openSheet(`<div class="scroll"><div class="ttl"><h4>전설 ${S.seen.length}/${Object.keys(UNI).length}</h4></div>${Object.keys(UNI).map((k) => `<div class="cx ${S.seen.includes(k) ? '' : 'no'}"><b class="r4">${UNI[k].n}</b><small>${SLOTS[UNI[k].s]}</small><p>${hl(UNI[k].p)}</p></div>`).join('')}</div><div class="acts"><button class="btn" data-a="close">닫기</button></div>`);
  }
  function show() {
    closeSheet();
    const R = S.run;
    if (!R) return townView();
    if (R.phase === 'dead') return die(R.by);
    if (R.phase === 'fight') return fightView();
    if (R.phase === 'clear') return flow();
    if (S.perkQ > 0) return perkView();
    doorView();
  }

  /* ---------- 단추 ---------- */
  // 탐험 중 착용: 벗은 것이 이번 탐험에서 주운 것이면 다시 고르게 하고, 집에서 가져온 것이면 집에 남는다
  function wearRun(it) {
    const R = S.run, old = R.eq[it.s], h0 = stats(R.eq).hp, home = S.eq[it.s];
    R.eq[it.s] = it;
    const cap = stats(R.eq).bag;
    if (old && !(home && home.id === old.id)) { if (R.bag.length < cap) R.bag.push(old); else R.loot.unshift(old); }
    while (R.bag.length > cap) R.loot.unshift(R.bag.pop());
    const h1 = stats(R.eq).hp; R.hp = clamp(R.hp + Math.max(0, h1 - h0) * (R.hp / h0), 1, h1);
  }
  const A = {
    open: (v) => openDoor(+v), home: goHome, town: () => {
      const i = $('#nmIn'), o = lastEnd;
      if (i) { const n = i.value.replace(/\s+/g, ' ').trim().slice(0, 8); if (n) S.name = n; }
      lastEnd = null; save(); townView();
      if (o && window.Playtest) { Playtest.fightEnd({ result: o.home ? 'win' : 'lose', seconds: Math.round(o.sec), cause: o.by || '', summary: `${o.home ? '귀환' : '사망'} 지하 ${o.f}층, 장비 ${o.got.length}개, Lv.${S.lv}` }); Playtest.setIdle(true); }
    },
    enter: () => { if (window.Playtest) Playtest.setIdle(false); enter(); },
    lift: (v) => { S.lift = +v; save(); townView(); },
    pot: () => {
      if (!F || F.over) return; const R = S.run, st = F.st; if (R.pot <= 0 || st.u.hunger) return;
      const h = Math.min(st.hp - R.hp, st.hp * 0.35 * (1 + st.a.pot / 100)); if (h < 1) return; R.pot--; R.hp += h; pop('+' + num(h), 'heal', true); snd('good'); save(); paint();
    },
    flee, x2: (v, b) => { S.x2 = !S.x2; b.textContent = 'x' + (S.x2 ? 2 : 1); save(); },
    drop: () => { const it = S.run.loot.shift(); S.run.gold += price(it); save(); flow(); },
    keep: () => { const R = S.run; if (R.bag.length >= stats(R.eq).bag) return; R.bag.push(R.loot.shift()); save(); flow(); },
    wear: () => { wearRun(S.run.loot.shift()); save(); flow(); },
    bag: (v) => bagSheet(+v),
    bdrop: (v) => { const R = S.run, i = R.bag.findIndex((x) => x.id === +v); if (i >= 0) R.gold += price(R.bag.splice(i, 1)[0]); after(); },
    bwear: (v) => { const R = S.run, i = R.bag.findIndex((x) => x.id === +v); if (i >= 0) wearRun(R.bag.splice(i, 1)[0]); after(); },
    perk: (v) => { if (S.perkQ <= 0) return; const h0 = stats(S.run.eq).hp; S.perks.push(v); S.perkQ--; S.perkPick = null; S.run.hp += Math.max(0, stats(S.run.eq).hp - h0); if (v === 'pot') S.run.pot++; save(); if (S.run.phase === 'clear') flow(); else show(); },
    it: (v) => itemSheet(+v), close: closeSheet, codex, mute: () => { S.mute = !S.mute; save(); townView(); },
    eq: (v) => { const i = S.store.findIndex((x) => x.id === +v); if (i < 0) return; const it = S.store.splice(i, 1)[0], o = S.eq[it.s]; S.eq[it.s] = it; if (o) S.store.push(o); save(); closeSheet(); townView(); },
    sell: (v) => { const i = S.store.findIndex((x) => x.id === +v); if (i < 0) return; S.gold += price(S.store.splice(i, 1)[0]); save(); closeSheet(); townView(); },
    plus: (v) => { const it = Object.values(S.eq).concat(S.store).find((x) => x && x.id === +v); if (!it) return; const c = plusCost(it); if (it.plus >= 15 || S.gold < c) return; S.gold -= c; it.plus++; snd('good'); save(); townView(); itemSheet(it.id); },
    junk: () => { S.store = S.store.filter((it) => { if (it.r <= 2 && !it.gr) { S.gold += price(it); return false; } return true; }); save(); townView(); },
  };
  // 가방을 만진 뒤: 줍던 중이면 줍는 화면, 문 앞이면 문 화면으로
  function after() {
    const R = S.run; closeSheet(); save();
    if (R.phase === 'clear') { if (R.loot.length) lootView(); else flow(); return; }
    if (R.loot.length) { R.phase = 'clear'; R.back = 1; save(); return lootView(); } // 가방 칸이 줄어 넘친 장비
    doorView();
  }
  document.addEventListener('click', (e) => {
    if (e.target === sheet) return closeSheet();
    const b = e.target.closest('[data-a]'); if (!b || b.disabled) return;
    const s = b.dataset.a, i = s.indexOf(':'), k = i < 0 ? s : s.slice(0, i);
    if (!['pot', 'flee', 'x2'].includes(k)) snd('tap');
    if (A[k]) A[k](i < 0 ? '' : s.slice(i + 1), b);
  });
  document.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.repeat) return;
    const i = '123456789'.indexOf(e.key); const bs = (sheet.className ? sheet : app).querySelectorAll('.dr,.acts .btn');
    if (e.key.length === 1 && i >= 0 && bs[i]) bs[i].click();
  });

  /* ---------- 시작 ---------- */
  S = load();
  const first = !S;
  if (!S) {
    S = fresh();
    const z = clamp(parseInt(Q.get('deep'), 10) || 1, 1, 3);
    if (Q.has('deep') && z > 1) {
      const f = (z - 1) * 10; S.lv = f; S.gold = f * 60; S.perkQ = f / 5; S.lifts = z === 3 ? [1, 11, 21] : [1, 11]; S.lift = f + 1; S.best = f; S.boss = z === 3 ? { 10: 1, 20: 1 } : { 10: 1 };
      Object.keys(SLOTS).forEach((s) => { const it = makeItem(f, s === 'w' || s === 'r' ? 4 : 3, s); it.plus = 3; S.eq[s] = it; if (it.u) S.seen.push(it.u); });
      for (let i = 0; i < 4; i++) { const it = makeItem(f, 4); S.store.push(it); if (!S.seen.includes(it.u)) S.seen.push(it.u); }
    }
  }
  if (window.Playtest) Playtest.init({ slug: 'grudge-dungeon', title: '지하 던전 RPG' });
  if (first && S.lift === 1) enter(); else { if (window.Playtest) Playtest.setIdle(!S.run); show(); }
})();
