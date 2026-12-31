/* 지하 던전 RPG 시안: 저장, 장비, 보상, 마을과 창. 던전 안에서 움직이고 싸우는 것은 field.js
 * 뼈대: 실시간으로 떼를 사냥한다 → 떨어진 장비를 줍는다 → 귀환하면 내 것, 죽으면 그 층에 원귀가 되어 남는다.
 * 장비는 임자가 '더 깊은 곳에서' 죽을 때마다 원한이 1 오르고 기본 수치가 7%씩 세진다.
 * S.eq 는 집에 있는(잃지 않는) 장비, S.run.eq 는 이번 탐험에서 입고 있는 장비.
 */
'use strict';
(() => {
  const $ = (s) => document.querySelector(s);
  const Q = new URLSearchParams(location.search);
  const KEY = 'grudge-dungeon:v2';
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
      store: [], perks: [], perkQ: 0, perkPick: null, lifts: [1], lift: 1, boss: {}, seen: [], grave: null, run: null, mute: false };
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
      every: u.storm ? 2 : 3, bag: 6 + (u.thief ? 3 : 0) + (P('bag') ? 1 : 0), ghost: P('ghost') ? 1.35 : 1 };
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

  /* ---------- 탐험 ---------- */
  const zone = (f) => ZONES[Math.floor((f - 1) / 10) % 3];
  const need = () => 20 + 14 * S.lv + 3 * S.lv * S.lv;
  const greed = () => S.run.streak * 6;
  let saveT = 0, hudKey = '';
  function enter() {
    const f = S.lift;
    S.run = { f, streak: 0, dry: 0, gold: 0, bag: [], eq: Object.assign({}, S.eq), pot: 3 + (S.perks.includes('pot') ? 1 : 0), hp: 0, revived: false, ground: [], mine: [], phase: 'run', t0: Date.now() };
    S.run.hp = stats(S.run.eq).hp; S.best = Math.max(S.best, f); save(); show();
  }
  // 되찾다 만 내 장비는 그 층의 원귀에게 돌아간다
  function leftMine() { const R = S.run; return field.ground().filter((it) => R.mine.includes(it.id)); }
  function leaveFloor() { const m = leftMine(); if (m.length) S.grave = { f: S.run.f, items: m, gold: 0 }; S.run.ground = []; S.run.mine = []; }
  function descend() {
    const R = S.run; if (!R || R.phase !== 'run') return;
    leaveFloor(); R.f++; R.streak++; S.best = Math.max(S.best, R.f); field.next(); save(); hud(true); toast(zone(R.f).n + ' 지하 ' + R.f + '층');
  }
  function goHome() {
    const R = S.run; if (!R || R.phase !== 'run') return; leaveFloor(); field.stop();
    const got = R.bag.slice();
    Object.keys(R.eq).forEach((s) => { const n = R.eq[s], o = S.eq[s]; if (n && (!o || o.id !== n.id)) { got.push(n); if (o) S.store.push(o); S.eq[s] = n; } });
    R.bag.forEach((it) => S.store.push(it));
    S.gold += R.gold; S.run = null; save(); snd('good');
    endView({ home: true, f: R.f, got, gold: R.gold, sec: (Date.now() - R.t0) / 1000 });
  }
  function die(by) {
    const R = S.run, left = leftMine(), lost = R.bag.slice(); field.stop();
    Object.keys(R.eq).forEach((s) => { const n = R.eq[s], o = S.eq[s]; if (n && (!o || o.id !== n.id)) lost.push(n); });
    const old = S.grave, up = {};
    lost.forEach((it) => { if (R.f > it.deep) { it.gr++; it.deep = R.f; up[it.id] = 1; } it.hist.push([S.name || '', R.f]); });
    const all = lost.concat(left), same = !!old && old.f === R.f, replaced = !!(all.length && old && !same); // 같은 층에서 또 죽으면 합친다
    if (all.length) S.grave = { f: R.f, items: same ? old.items.concat(all) : all, gold: Math.round(R.gold / 2) + (same ? old.gold || 0 : 0) };
    S.deaths++; S.run = null; save(); snd('die'); buzz([60, 40, 160]);
    endView({ f: R.f, by, got: all, up, replaced, sec: (Date.now() - R.t0) / 1000 });
  }
  const seen = (it) => { if (it.u && !S.seen.includes(it.u)) S.seen.push(it.u); return it; };
  // 처치 보상. 바닥에 떨어질 장비를 돌려준다
  function onKill(e) {
    const R = S.run, st = stats(R.eq), f = R.f, out = [];
    if (e.call) return out;
    const k = { mob: 1, elite: 6, ghost: 8, mine: 4, boss: 40 }[e.k], b = greed() + st.a.find;
    R.gold += Math.round((1 + 0.35 * f) * k * (1 + (greed() + st.a.gold) / 100)) + (e.gold || 0);
    if (e.k === 'mob') { R.dry++; if (chance(e.tr.includes('big') ? 14 : 6.5) || R.dry > 22) { out.push(makeItem(f, rollRarity(1, b))); R.dry = 0; } }
    if (e.k === 'elite') out.push(makeItem(f, rollRarity(2, b * 1.5 + 60)));
    if (e.items) e.items.forEach((it) => out.push(it));
    if (e.k === 'mine') { S.grave = null; R.mine = e.items.map((it) => it.id); }
    if (e.k === 'boss') {
      out.push(makeItem(f, !S.boss[f] || chance(30) ? 4 : 3)); out.push(makeItem(f, rollRarity(2, b))); S.boss[f] = 1; R.pot++; R.hp = Math.min(st.hp, R.hp + st.hp * 0.5);
      if (!S.lifts.includes(f + 1)) { S.lifts.push(f + 1); S.lift = f + 1; }
    }
    S.exp += Math.round((1 + 0.5 * f + 0.08 * f * f) * k); let up = 0;
    while (S.exp >= need()) { S.exp -= need(); S.lv++; up++; if (S.lv % 5 === 0 && S.perks.length + S.perkQ < Object.keys(PERK).length) S.perkQ++; }
    if (up) { const n = stats(R.eq).hp; R.hp = Math.min(n, R.hp + n - st.hp + n * 0.3); field.level(); snd('good'); if (S.perkQ > 0) setTimeout(() => { if (S.run === R && R.phase === 'run') perkSheet(); }, 500); }
    return out;
  }
  function potion() {
    const R = S.run; if (!R || R.phase !== 'run') return; const st = stats(R.eq); if (R.pot <= 0 || st.u.hunger) return;
    const h = Math.min(st.hp - R.hp, st.hp * 0.4 * (1 + st.a.pot / 100)); if (h < 1) return; R.pot--; R.hp += h; field.healed(h); snd('good'); hud(true);
  }
  const field = window.makeField({
    run: () => S.run, save: () => S, stats, makeItem, snd, buzz, toast, onKill, potion,
    chest: () => [makeItem(S.run.f, rollRarity(2, greed() + 40 + stats(S.run.eq).a.find))],
    canPick: () => S.run.bag.length < stats(S.run.eq).bag,
    onPick: (it) => { seen(it); S.run.bag.push(it); hud(true); },
    onDying: (by) => { S.run.phase = 'dead'; S.run.by = by; closeSheet(true); save(); buzz([60, 40, 160]); snd('die'); if (window.Playtest) Playtest.event('death', { by }); },
    onDie: () => die(S.run.by),
    onNear: (k) => { const n = $('#near'); if (n) n.innerHTML = !k ? '' : `<button class="btn home" data-a="home">귀환<small>골드 ${num(S.run.gold)}  장비 ${carried()}</small></button>` + (k === 'stairs' ? `<button class="btn main" data-a="down">지하 ${S.run.f + 1}층<small>장비 등급 +${greed() + 6}%</small></button>` : ''); },
    onHud: () => hud(false), paused: () => !!sheet.className || document.hidden,
  });
  const carried = () => { const R = S.run; return R.bag.length + Object.keys(R.eq).filter((s) => R.eq[s] && (!S.eq[s] || S.eq[s].id !== R.eq[s].id)).length; };

  /* ---------- 화면 ---------- */
  const hl = (t) => esc(t).replace(/출혈/g, '<em class="k-bl">출혈</em>').replace(/번개/g, '<em class="k-bo">번개</em>').replace(/보호막/g, '<em class="k-sh">보호막</em>').replace(/반격/g, '<em class="k-th">반격</em>').replace(/치명타/g, '<em class="k-cr">치명타</em>').replace(/원한/g, '<em class="k-gr">원한</em>');
  const nameOf = (it) => `<span class="r${it.r}">${esc(it.n)}${it.plus ? ' +' + it.plus : ''}</span>${it.gr ? ` <em class="k-gr">원한 ${it.gr}</em>` : ''}`;
  const lines = (it) => `<li>${mainName(it)} +${num(mainVal(it))}${it.t && it.t !== 'sword' ? ` <small>공격 속도 ${WTYPE[it.t].aps}</small>` : ''}</li>` + it.af.map(([k, v]) => `<li>${hl(AF[k][0].replace('{v}', v))}</li>`).join('') + (it.u ? `<li class="uni">${hl(UNI[it.u].p)}</li>` : '');
  const histOf = (it) => (it.hist.length ? `<ol class="hist">${it.hist.slice(-5).map(([n, f]) => `<li><span>${esc(n || S.name || '이름 없는 자')}</span><span>지하 ${f}층 사망</span></li>`).join('')}</ol>` : '');
  const card = (it, cap) => `<div class="card b${it.r}"><p class="cap">${cap || RAR[it.r] + ' ' + SLOTS[it.s]}<span>Lv.${it.lv}</span></p><h3>${nameOf(it)}</h3><ul>${lines(it)}</ul>${histOf(it)}</div>`;
  const diffTag = (it) => { const d = Math.round(delta(it)); return `<span class="df ${d > 0 ? 'up' : d < 0 ? 'dn' : ''}">전투력 ${d > 0 ? '+' : ''}${num(d)}</span>`; };
  function runView() {
    app.className = 'run'; hudKey = '';
    app.innerHTML = `<canvas id="cv"></canvas><header><div class="fl"><small id="hz"></small><strong id="hf"></strong></div><div class="hr"><span id="hl"></span><span id="hg"></span></div></header><div class="bar xp"><i id="hx"></i></div>
      <div class="gap"></div><div id="near" class="acts"></div><div class="dock"><div class="bag" id="bag"></div><button class="btn pot" id="pot" data-a="pot"></button></div>`;
    field.start($('#cv')); if (window.Playtest) { Playtest.setIdle(false); Playtest.fightStart(); }
    hud(true); if (S.perkQ > 0) perkSheet();
    if (S.best === 1 && !S.deaths) toast('화면을 끌어 이동');
  }
  function hud(all) {
    const R = S.run; if (!R || app.className !== 'run') return;
    const now = Date.now(); if (all || now - saveT > 1500) { saveT = now; if (R.phase === 'run') R.ground = field.ground(); save(); }
    const key = [R.f, S.lv, R.gold, S.exp].join();
    if (all || key !== hudKey) { hudKey = key; $('#hz').textContent = zone(R.f).n; $('#hf').textContent = `지하 ${R.f}층`; $('#hl').textContent = 'Lv.' + S.lv; $('#hg').textContent = '골드 ' + num(R.gold); $('#hx').style.width = clamp(S.exp / need(), 0, 1) * 100 + '%'; }
    if (!all) return;
    const st = stats(R.eq), n = Math.max(st.bag, R.bag.length);
    $('#bag').innerHTML = `<p><span>가방 ${R.bag.length}/${st.bag}</span><span>전투력 ${num(power(R.eq))}</span></p><div>${Array.from({ length: n }, (_, i) => { const it = R.bag[i]; return it ? `<button class="b${it.r}" data-a="bag:${it.id}">${SLOTS[it.s]}${delta(it) > 0.5 ? '<b class="up">▲</b>' : ''}</button>` : '<span></span>'; }).join('')}</div>`;
    const p = $('#pot'), no = R.pot <= 0 || st.u.hunger; p.disabled = !!no; p.innerHTML = `물약<small>${st.u.hunger ? '사용 불가' : R.pot + '개'}</small>`;
  }
  function perkSheet() {
    const ks = Object.keys(PERK).filter((k) => !S.perks.includes(k));
    if (!S.perkPick) { S.perkPick = ks.sort(() => Math.random() - 0.5).slice(0, 3); save(); }
    field.release();
    openSheet(`<p class="big">Lv.${S.lv}</p>${S.perkPick.map((k) => `<button class="dr" data-a="perk:${k}"><h2>${PERK[k][0]}</h2><p class="rw">${hl(PERK[k][1])}</p></button>`).join('')}`); sheet.dataset.lock = '1';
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
      <canvas id="me"></canvas><div class="scroll"><div class="ttl"><h4>장비</h4><button data-a="codex">전설 ${S.seen.length}/${Object.keys(UNI).length}</button></div>${Object.keys(SLOTS).map((s) => row(S.eq[s], s)).join('')}
      <div class="ttl"><h4>창고 ${S.store.length}</h4>${junk.length ? `<button data-a="junk">희귀 이하 모두 판매  ${num(junk.reduce((a, it) => a + price(it), 0))}</button>` : ''}</div>${st.map((it) => row(it)).join('')}
      ${S.perks.length ? `<div class="ttl"><h4>특성</h4></div><p class="pk">${S.perks.map((k) => `<span>${PERK[k][0]}<small>${hl(PERK[k][1])}</small></span>`).join('')}</p>` : ''}
      <div class="ttl"><h4>기록</h4><button data-a="mute">소리 ${S.mute ? '꺼짐' : '켜짐'}</button></div><p class="rec">최고 지하 ${S.best}층  사망 ${S.deaths}회</p></div>
      ${g ? `<p class="grave">내 원귀  지하 ${g.f}층  장비 ${g.items.length}개</p>` : ''}
      ${S.lifts.length > 1 ? `<div class="lifts">${S.lifts.slice().sort((a, b) => a - b).map((f) => `<button class="${f === S.lift ? 'on' : ''}" data-a="lift:${f}">${f}층</button>`).join('')}</div>` : ''}
      <div class="acts"><button class="btn main" data-a="enter">지하 ${S.lift}층 입장</button></div>`;
    field.portrait($('#me'), S.eq);
  }
  function closeSheet(force) { if (sheet.dataset.lock && force !== true) return; delete sheet.dataset.lock; sheet.className = ''; sheet.innerHTML = ''; }
  function openSheet(html) { field.release(); sheet.innerHTML = `<div class="pane">${html}</div>`; sheet.className = 'on'; }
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
    closeSheet(true);
    if (!S.run) return townView();
    if (S.run.phase === 'dead') return die(S.run.by);
    runView();
  }

  /* ---------- 단추 ---------- */
  // 탐험 중 착용: 벗은 것이 이번 탐험에서 주운 것이면 가방으로, 집에서 가져온 것이면 집에 남는다
  function wearRun(it) {
    const R = S.run, old = R.eq[it.s], h0 = stats(R.eq).hp, home = S.eq[it.s];
    R.eq[it.s] = it;
    const cap = stats(R.eq).bag;
    if (old && !(home && home.id === old.id)) R.bag.push(old);
    while (R.bag.length > cap) field.toss(R.bag.pop());
    const h1 = stats(R.eq).hp; R.hp = clamp(R.hp + Math.max(0, h1 - h0) * (R.hp / h0), 1, h1); field.refresh();
  }
  const A = {
    down: descend, home: goHome, pot: potion, town: () => {
      const i = $('#nmIn'), o = lastEnd;
      if (i) { const n = i.value.replace(/\s+/g, ' ').trim().slice(0, 8); if (n) S.name = n; }
      lastEnd = null; save(); townView();
      if (o && window.Playtest) { Playtest.fightEnd({ result: o.home ? 'win' : 'lose', seconds: Math.round(o.sec), cause: o.by || '', summary: `${o.home ? '귀환' : '사망'} 지하 ${o.f}층, 장비 ${o.got.length}개, Lv.${S.lv}` }); Playtest.setIdle(true); }
    },
    enter: () => { enter(); },
    lift: (v) => { S.lift = +v; save(); townView(); },
    bag: (v) => bagSheet(+v),
    bdrop: (v) => { const R = S.run, i = R.bag.findIndex((x) => x.id === +v); if (i >= 0) R.gold += price(R.bag.splice(i, 1)[0]); after(); },
    bwear: (v) => { const R = S.run, i = R.bag.findIndex((x) => x.id === +v); if (i >= 0) wearRun(R.bag.splice(i, 1)[0]); after(); },
    perk: (v) => {
      if (S.perkQ <= 0 || !S.run || !PERK[v] || S.perks.includes(v)) return;
      const R = S.run, h0 = stats(R.eq).hp; S.perks.push(v); S.perkQ--; S.perkPick = null; R.hp += Math.max(0, stats(R.eq).hp - h0); if (v === 'pot') R.pot++;
      closeSheet(true); field.refresh(); hud(true); if (S.perkQ > 0) perkSheet();
    },
    it: (v) => itemSheet(+v), close: closeSheet, codex, mute: () => { S.mute = !S.mute; save(); townView(); },
    eq: (v) => { const i = S.store.findIndex((x) => x.id === +v); if (i < 0) return; const it = S.store.splice(i, 1)[0], o = S.eq[it.s]; S.eq[it.s] = it; if (o) S.store.push(o); save(); closeSheet(); townView(); },
    sell: (v) => { const i = S.store.findIndex((x) => x.id === +v); if (i < 0) return; S.gold += price(S.store.splice(i, 1)[0]); save(); closeSheet(); townView(); },
    plus: (v) => { const it = Object.values(S.eq).concat(S.store).find((x) => x && x.id === +v); if (!it) return; const c = plusCost(it); if (it.plus >= 15 || S.gold < c) return; S.gold -= c; it.plus++; snd('good'); save(); townView(); itemSheet(it.id); },
    junk: () => { S.store = S.store.filter((it) => { if (it.r <= 2 && !it.gr) { S.gold += price(it); return false; } return true; }); save(); townView(); },
  };
  function after() { closeSheet(); hud(true); }
  document.addEventListener('click', (e) => {
    if (e.target === sheet) return closeSheet();
    const b = e.target.closest('[data-a]'); if (!b || b.disabled) return;
    const s = b.dataset.a, i = s.indexOf(':'), k = i < 0 ? s : s.slice(0, i);
    if (k !== 'pot') snd('tap');
    if (A[k]) A[k](i < 0 ? '' : s.slice(i + 1), b);
  });
  document.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.repeat) return;
    const i = '123456789'.indexOf(e.key); const bs = (sheet.className ? sheet : app).querySelectorAll('.dr,.acts .btn,.pot');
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
