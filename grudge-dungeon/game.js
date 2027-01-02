/* 마왕성 정복기 시안: 저장, 장비, 보상, 마을과 창. 던전 안에서 움직이고 싸우는 것은 field.js
 * 뼈대: 실시간으로 떼를 사냥한다 → 떨어진 장비를 줍는다 → 귀환하면 내 것, 죽으면 그 층에 타락자가 되어 남는다.
 * 장비는 임자가 '더 깊은 곳에서' 죽을 때마다 마기가 1 오르고 기본 수치가 7%씩 세진다.
 * 한 층을 토벌할 때마다 전리품 배율이 오르고(loot), 귀환하면 골드에 그만큼 곱해 받는다. 죽으면 배율도 골드도 잃는다. 숫자는 data.js 의 LOOT
 * 봉인된 상자(S.run.box = { n 든 뒤로 토벌한 수, s 보여 준 단계 }): 파수꾼이 남기고, 들고 토벌할수록 자란다. 귀환하면 열리고(boxView), 죽으면 그 층의 내가 지고 있다(S.grave.box). 표는 data.js 의 BOX
 * 배율에는 토벌 수로 오르는 몫(streak, ×3.0 뒤로는 반씩)과 지옥문, 피의 제단, 복수로 붙는 몫(plus, 상한 없음)이 따로 있다.
 * 의뢰(S.jobs)는 살아서 귀환해야 보상이 나온다. 가방 속 장비 하나(S.run.safe)는 죽어도 창고로 온다. 훈련(S.tr)은 골드로 사는 영구 성장.
 * S.eq 는 집에 있는(잃지 않는) 장비, S.run.eq 는 이번 탐험에서 입고 있는 장비.
 */
'use strict';
(() => {
  const $ = (s) => document.querySelector(s);
  const laid = matchMedia('(orientation:landscape) and (max-height:520px) and (pointer:coarse)'); // 눕힌 폰. index.html의 #turn과 같은 조건
  const Q = new URLSearchParams(location.search);
  const KEY = 'grudge-dungeon:v2';
  const TRY = ['hell', 'imp', 'altar', 'rev', 'shop', 'boss', 'ult', 'hunt', 'cage', 'anvil', 'raid', 'keg', 'exit'].find((k) => Q.has(k)) || ''; // 시험용: 그것을 첫 층에서 바로 본다
  const AT = Math.max(0, Math.min(90, parseInt(Q.get('f'), 10) || (DUO[Q.get('duo')] || Q.has('exit') ? 12 : Q.get('land') ? 4 + 10 * (parseInt(Q.get('land'), 10) || 0) : 0))); // 시험용: 그 층에서 바로 시작한다
  const WENT = Math.max(0, Math.min(60, parseInt(Q.get('went'), 10) || 0)), BX = Q.has('box') ? Math.max(0, Math.min(60, parseInt(Q.get('box'), 10) || 0)) : -1; // 시험용: 그만큼 토벌한 채로, 그만큼 자란 상자를 들고
  const DEMO = !!AT || !!WENT || BX >= 0 || Q.has('elite') || Q.has('task') || Q.has('new') || Q.has('deep') || Q.has('w') || Q.has('w2') || Q.has('sun') || Q.has('dog') || Q.has('folk') || Q.has('duo') || Q.has('bare') || Q.has('shrine') || !!TRY;
  const app = $('#app'), sheet = $('#sheet'), toastEl = $('#toast'), story = $('#story');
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
      store: [], lifts: [1], lift: 1, boss: {}, seen: [], duo: [], grave: null, run: null, mute: false, nobgm: false, tr: {}, jobs: [], wins: 0, sun: 0, tip: {}, dog: null, folk: [], bareBest: 0, bareW: '', shr: 0, w2: null }; // shr: 성소 한 번에 가장 많이 잡은 수
  }
  function load() {
    if (!DEMO) { try { const o = JSON.parse(localStorage.getItem(KEY)); if (o && o.eq && o.lv) { if (o.mute && o.nobgm === undefined) o.nobgm = true; return Object.assign(fresh(), o); } } catch (e) { /* 깨진 저장은 새로 */ } }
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
      if (!slot) slot = pick([...'wwwwwwwwwggghhaarrrrr']); // 부위부터 고른다. 무기 전설이 많아져도 나머지가 묻히지 않게
      let ks = Object.keys(UNI).filter((k) => UNI[k].b == null && (!slot || UNI[k].s === slot)); // 보스 전용은 그 보스만 떨어뜨린다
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
    return { id: S.id++, s, t, n: pick(PRE) + ' ' + (t ? WTYPE[t].n : pick(NOUN[s])), r, lv, af: r < 2 ? rollAf(AFSLOT[s], r, []) : rollAf(AFSLOT[s], r - 1, rollAf(FORM[s], 1, [])), gr: 0, deep: 0, hist: [], plus: 0 };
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
  const plusCost = (it) => Math.round(18 * Math.pow(it.plus + 1, 1.7) * (1 + it.lv * 0.12) * [1, 1, 1.3, 1.7, 2.2][it.r] * (has('smith') ? 0.75 : 1));
  const has = (k) => S.folk.includes(k); // 마을에 그 사람이 살고 있는지

  /* ---------- 맨몸 입장. 숫자는 data.js 의 BARE ---------- */
  // S.run.bare 인 동안 레벨, 경험치, 사냥개는 S 가 아니라 S.run 의 것이고 훈련, 도감, 마을 사람은 없는 셈 친다. 마을로 돌아오면 S.run 이 비어서 저절로 집의 나로 돌아간다
  const bare = () => !!S.run && !!S.run.bare, who = () => (bare() ? S.run : S), aid = (k) => !bare() && has(k);
  const since = (i) => (bare() ? S.run.cx[i] : 0); // 도감은 이번 탐험에서 찾은 것만 친다. cx: 들어올 때의 [전설, 조합] 수
  // 집의 것을 모두 벗고 아무 무기나 하나 쥔다. 지난번과 같은 무기는 나오지 않는다. lent: 쥐여 준 것이라 가방에 남지 않고 끝나면 사라진다
  function strip(R) {
    const t = pick(Object.keys(WTYPE).filter((k) => k !== S.bareW)), w = makeItem(1, 0, 'w'); S.bareW = t; S.w1 = 1; w.t = t; w.n = '녹슨 ' + WTYPE[t].n; w.lent = 1;
    Object.assign(R, { bare: 1, plus: BARE.plus, lv: 1, exp: 0, dog: null, cx: [S.seen.length, S.duo.length], b0: S.bareBest || 0, eq: { w }, w2: null });
  }
  // 지금 낀 것과 맞물려 새 조합이 켜지는 장비. ss 안의 부위로만 찾고, 처음 보는 조합이 먼저다. deep 이면 최종 진화부터. 없으면 null
  function match(lv, r, ss, deep) {
    const t = S.run.eq.w && S.run.eq.w.t, l = [], can = soon(); ss.forEach((s) => FORM[s].forEach((q) => { const o = { s, t, r, lv, gr: 0, plus: 0, af: [[q, AF[q][1]]] }, on = lights(o), big = on.some(fin); if (on.length) l.push([s, q, big ? (deep ? 4 : -1) : (deep || !can(o) ? 2 : 0) + (on.some((k) => !known(k)) ? 1 : 0)]); }));
    if (!l.length) return null; const top = Math.max(...l.map((x) => x[2])), [s, q] = pick(l.filter((x) => x[2] === top)), v = [q, ri(AF[q][1], AF[q][2])], it = makeItem(lv, r, s);
    if (r < 4) it.af = rollAf(AFSLOT[s], r - 1, [v]); else if (!it.af.some(([k]) => k === q)) it.af[it.af.length - 1] = v; return it;
  }
  // 손에 든 것(입은 것, 가방, 바닥)에 이것을 더하면 최종 진화가 되는지 묻는 것을 돌려준다. 너무 일찍 되면 더 모을 것이 없어서 처음 몇 층은 이것으로 거른다. 이미 되는 것이 있으면 거르지 않는다
  function soon(more = []) {
    const R = S.run, all = Object.values(R.eq).filter(Boolean).concat(R.w2 || [], R.bag, more, field.ground() || []), F = Object.keys(DUO).filter(fin), has1 = (l) => F.some((k) => { const q = DUO[k].slice(1), go = (i, on) => i > 2 || l.some((it) => it.af.some(([x]) => x === q[i]) && (!on[it.s] || on[it.s] === it) && go(i + 1, Object.assign({}, on, { [it.s]: it }))); return go(0, {}); }), had = R.f >= BARE.fin[0] || has1(all);
    return (it, keep) => { const v = !had && has1(all.concat(it)); if (keep && !v) all.push(it); return v; };
  }
  const sift = (l, more) => { if (!bare() || !l.length) return l; const can = soon(more); return l.map((it) => { for (let i = 0; i < 12 && can(it, true); i++) it = makeItem(it.lv, it.r, it.s); return it; }); };
  // 파수꾼이 남기는 것: 빈자리부터, 다음은 가장 약한 자리. 같은 부위는 겹치지 않는다
  function spoils(f, b) {
    const R = S.run, n = R.gd = (R.gd || 0) + 1, v = {}, lv = Math.round(f * BARE.up), r = () => Math.min(n < 2 ? 3 : 4, rollRarity(2, b * 2 + BARE.luck)); // 첫 파수꾼의 것은 꼭 공격 방식이 붙게 전설을 뺀다
    Object.keys(SLOTS).forEach((s) => { const o = s === 'w' && R.w2 && (!R.eq.w || R.eq.w.lent) ? R.w2 : R.eq[s]; v[s] = o && !o.lent ? 2 + o.r + o.lv / f + Math.random() : Math.random() / 2 + (R.bag.some((it) => it.s === s) ? 1 : 0); });
    const ss = Object.keys(SLOTS).sort((p, q) => v[p] - v[q]), gap = ss.filter((s) => v[s] < 1), deep = f >= BARE.fin[1], one = n < BARE.pair ? null : (!deep && match(lv, r(), gap)) || match(lv, r(), ss, deep);
    const more = one ? [one] : []; return more.concat(sift(ss.filter((s) => !one || s !== one.s).slice(0, BARE.n - more.length).map((s) => makeItem(lv, r(), s)), more));
  }
  // 맨몸으로 얻은 것은 입지 않고 모두 창고로 온다. 깊이 가 본 사람에게도 쓸모 있게 레벨이 최고 층까지 오른다. lvs: 오르기 전의 레벨
  function grown(R, it) { if (R.bare) { R.lvs = R.lvs || {}; R.lvs[it.id] = it.lv; it.lv = Math.max(it.lv, Math.round(S.best * Math.min(1, R.f / 10))); } return it; } // 깊이 내려간 만큼 자란다. 10층부터는 최고 층만큼
  function bareHome(R) { R.bag.push(...Object.values(R.eq).concat(R.w2).filter((it) => it && !it.lent)); R.eq = {}; R.w2 = null; R.bag.sort((a, b) => a.r - b.r).forEach((it) => grown(R, it)); }
  // 시험용(?bare&f=12): 그 층까지 맨몸으로 내려온 사람이 지니고 있을 만한 것
  function bareTo(f) {
    const R = S.run; R.w1 = 1;
    for (let k = 1; k < f; k++) { R.f = R.lv = k; R.streak = k - 1; if (k > 1) R.bag.push(...sift([makeItem(k, rollRarity(2, greed() * 1.5 + 60))])); if (k % 10) R.bag.push(...spoils(k, greed())); else R.bag.push(makeItem(k, 4), match(k, 3, Object.keys(SLOTS), true) || makeItem(k, 3)); for (let i = k > BARE.rich[0] ? 2 : 4; i > 0; i--) R.bag.push(...sift([makeItem(k, rollRarity(1, greed()))])); const b = bestEq(R.eq, R.bag), on = Object.values(b.eq); R.eq = b.eq; R.bag = b.all.filter((it) => !on.includes(it) && !it.lent).sort((p, q) => q.r - p.r || q.lv - p.lv).slice(0, 5); found(); }
    R.f = R.lv = f; R.streak = f - 1; R.gold = 12 * f * f; if (f > 1) { const n = f - 2; R.box = { n, s: boxAt(n) }; }
  }

  /* ---------- 훈련 ---------- */
  const trLv = (k) => clamp(Math.floor(S.tr[k]) || 0, 0, TRAIN[k][2]), tr = (k) => (bare() ? 0 : trLv(k) * TRAIN[k][1]);
  const trCost = (k) => Math.round(TRAIN[k][3] * Math.pow(trLv(k) + 1, 1.9) / 10) * 10;
  const trUp = () => canFeed() || Object.keys(TRAIN).some((k) => trLv(k) < TRAIN[k][2] && S.gold >= trCost(k));

  /* ---------- 길들인 사냥개. S.dog = { n 이름, lv 단계 } ---------- */
  const jo = (w, a, b) => { const q = w.charCodeAt(w.length - 1) - 0xac00; return w + (q >= 0 && q < 11172 && q % 28 ? a : b); }; // 받침이 있으면 a, 없으면 b
  const dogName = () => (!bare() && S.dog && S.dog.n) || DOG.n, feedCost = () => Math.round(DOG.cost * Math.pow(S.dog.lv, 1.8) / 10) * 10, canFeed = () => !!S.dog && S.dog.lv < DOG.max && S.gold >= feedCost();
  const bite = (l) => Math.round((DOG.bite + DOG.up * (l - 1)) * (l >= DOG.king ? 150 : 100)) + '%';
  function dogUp(o = S) { if (!o.dog) o.dog = { n: '', lv: 1 }; else o.dog.lv = Math.min(DOG.max, o.dog.lv + 1); return DOGS.filter(([l]) => l === o.dog.lv && l > 1).map((q) => q[1]).join(', '); } // 새로 익힌 것
  // 쓰러지면 가방에서 아무것이나 물고 나온다. 보관해 둔 것은 따로 돌아온다
  function dogTake(R) { const l = R.bag.filter((it) => it.id !== R.safe), out = [], d = who().dog; if (d) for (let n = d.lv >= DOG.two ? 2 : 1; n > 0 && l.length; n--) out.push(l.splice(Math.floor(Math.random() * l.length), 1)[0].id); return out; }

  /* ---------- 능력치 ---------- */
  function stats(eq) {
    const a = {}, u = {};
    Object.keys(AF).forEach((k) => { a[k] = 0; });
    let atk = 10 + 2 * who().lv, hp = 100 + 12 * who().lv, gr = 0; a.gold += tr('gold'); if (aid('herb')) a.pot += 50; if (aid('alch')) a.find += 30;
    Object.values(eq).forEach((it) => {
      if (!it) return;
      if (it.s === 'a' || it.s === 'h') hp += mainVal(it); else atk += mainVal(it);
      it.af.forEach(([k, v]) => { a[k] += v; });
      if (it.u) u[it.u] = true;
      gr += it.gr;
    });
    const book = 1 + ((S.seen.length - since(0)) * CODEX + (S.duo.length - since(1)) * FIND) / 100, wt = WTYPE[(eq.w && eq.w.t) || 'sword'], d = {}; Object.keys(DUO).forEach((k) => { if (DUO[k].slice(1).every((q) => a[q])) d[k] = true; });
    return { a, u, d, gr, wt, atk: atk * (1 + a.atkp / 100) * (1 + tr('atk') / 100) * book, hp: hp * (1 + a.hpp / 100) * (1 + tr('hp') / 100) * (aid('priest') ? 1.2 : 1), aps: wt.aps * (1 + a.aspd / 100), crit: 5 + a.crit, cd: 1.6 + a.cdmg / 100,
      ls: a.ls * (u.hunger ? 3 : 1) / 100, red: Math.min(0.7, a.red / 100), thorn: a.thorn * (u.warden ? 3 : 1) / 100, cap: u.awl ? 9999 : 10,
      every: u.storm ? 2 : 3, bag: 8 + tr('bag') + (u.thief ? 3 : 0) + (aid('thief') ? 2 : 0) };
  }
  // 비교용 어림값. 조합이 맞물리는 것까지 대충 본다
  function power(eq) {
    const s = stats(eq), a = s.a, hit = s.atk * s.wt.mul * ART[(eq.w && eq.w.t) || 'sword'][2].k; // k: 무기마다의 싸움법을 반쯤 살렸을 때의 몫
    const crit = Math.min(1, (s.crit + a.bleedCrit * (a.bleed || a.critBleed ? 0.7 : 0) + a.shCrit * (a.shield ? 0.4 : 0)) / 100);
    const st = Math.min(Math.min(s.cap, 30), s.aps * 4 * (a.bleed / 100 + crit * a.critBleed + (a.bolt ? a.boltBleed / s.every : 0)) + (s.thorn ? a.thornBleed * 2.5 : 0));
    let dps = hit * s.aps * (1 + crit * (s.cd - 1)) + s.atk * 0.1 * st * (1 + a.bleedDmg / 100) * (s.u.burst ? 1.6 : 1);
    dps += s.aps / s.every * s.atk * a.bolt / 100 * (1 + a.boltDmg / 100) * (s.u.eye ? 1 + 0.2 * st : 1);
    dps += s.thorn * s.atk / 1.5;
    dps += s.atk / 100 * (s.aps * a.wave + a.orbit * 40 + a.corpse * 0.6 + a.trail * 1.12 + a.meteor * 0.35);
    dps *= (1 + a.twin / 100) * (1 + a.wide / 100 * 0.6) * (1 + Object.keys(s.d).reduce((n, k) => n + (DUO[k].length > 3 ? 0.3 : 0.08), 0));
    dps *= 1 + a.low / 100 * 0.3 + (a.shield ? a.shDmg / 100 * 0.4 : 0) + a.full / 100 * 2.5 + (s.u.spite ? 0.06 * s.gr : 0) + (s.u.greedy ? 0.4 : 0) + a.first / 100 * 0.2 + (s.u.exec ? 0.2 : 0) + (s.u.devour ? 0.35 : 0) + (s.u.fang ? 0.2 : 0) + (s.u.crown ? 0.15 : 0) + (s.u.chain ? 0.08 : 0) + (s.u.echo ? 0.12 : 0) + (eq.w && WFORM[eq.w.u] ? 0.35 : 0);
    const stun = (a.bolt ? a.boltStun / 100 * 0.3 : 0) + (s.u.bell ? 0.35 : 0) + (s.wt.stun || 0) / 200 + a.frost / 100;
    const ehp = s.hp * (1 + a.shield / 100) / (1 - s.red) * (1 + s.ls * 5 + a.kill / 150 + (s.thorn ? a.thornLs / 30 : 0) + stun + (s.u.headless ? 0.35 : 0) + (s.u.coffin ? 0.2 : 0) + (s.u.chalice ? 0.25 : 0));
    return Math.sqrt(dps * ehp) * 4;
  }
  const myEq = () => (S.run ? S.run.eq : S.eq);
  // 창고까지 뒤져 전투력이 가장 높게 맞춘다. 옵션이 서로 맞물려서 세 바퀴를 돈다
  function bestEq(own = bkEq(), more = S.store, w2 = bkLow()) {
    const all = Object.values(own).filter(Boolean).concat(w2 || [], more), eq = Object.assign({}, own);
    for (let n = 0; n < 3; n++) Object.keys(SLOTS).forEach((s) => { let v = power(eq); all.forEach((it) => { if (it.s !== s || it === eq[s]) return; const q = power(Object.assign({}, eq, { [s]: it })); if (q > v + 0.5) { v = q; eq[s] = it; } }); });
    let b = w2 === eq.w ? null : w2; if (SWAP.on) all.forEach((it) => { if (it.s === 'w' && it !== eq.w && it !== b && (!b || bkRank(eq, it) > bkRank(eq, b) + 0.5)) b = it; }); // 등에는 남은 것 가운데 가장 나은 것을
    return { eq, all, up: Math.round(power(eq) - power(own)), w2: b, bk: !!b && b !== w2 };
  }
  const delta = (it) => { const o = myEq(), eq = it.s === 'w' && o.w && o.w.id === it.id ? o : bkEq(); return power(Object.assign({}, eq, { [it.s]: it })) - power(eq); };
  /* ---------- 등에 멘 무기. S.w2 는 집의 것, S.run.w2 는 이번 탐험에서 멘 것 ---------- */
  const bkT = (it) => (it && it.t) || 'sword';
  // 두 무기를 번갈아 든 차림 둘. 전투력과 가방의 표시는 늘 센 쪽으로 잰다. 바꿔 들 때마다 숫자가 흔들리지 않게
  const bkEqs = () => { const eq = myEq(), b = SWAP.on ? (S.run || S).w2 : null; return b ? [eq, Object.assign({}, eq, { w: b })] : [eq]; };
  const bkEq = () => { const l = bkEqs(); return l.length > 1 && (!l[0].w || power(l[1]) > power(l[0])) ? l[1] : l[0]; };
  const bkLow = () => { const b = SWAP.on ? (S.run || S).w2 : null; return b && bkEq().w === b ? myEq().w || null : b || null; }; // 둘 가운데 약한 쪽
  const bkRank = (eq, it) => power(Object.assign({}, eq, { w: it })) + (bkT(it) !== bkT(eq.w) ? 1e9 : 0); // 둘째 무기로서의 값. 종류가 다른 것이 먼저다
  const bkUp = (it) => { if (!SWAP.on || it.s !== 'w') return false; const eq = bkEq(), low = bkLow(); return it !== eq.w && it !== low && (!low || bkRank(eq, it) > bkRank(eq, low) + 0.5); }; // 둘째 무기로 더 나은가
  const homely = (it) => !!it && ((!!S.eq[it.s] && S.eq[it.s].id === it.id) || (!!S.w2 && S.w2.id === it.id)); // 집에서 가져온 것인가. 손에 있든 등에 있든 같다
  const toBack = (it) => SWAP.on && it.s === 'w' && !!S.run && !S.run.w2; // 등이 비어 있으면 주운 무기는 바로 등으로 간다
  function bkFlip() { const R = S.run, h0 = stats(R.eq).hp, o = R.eq.w; R.eq.w = R.w2; R.w2 = o || null; const h1 = stats(R.eq).hp; R.hp = clamp(R.hp * h1 / h0, 1, h1); } // 손과 등을 맞바꾼다. 체력은 비율을 지킨다
  function bkFit() { const R = S.run, cap = stats(R.eq).bag; let n = 0; while (R.bag.length > cap) { const low = R.bag.filter((x) => x.id !== R.safe || R.bag.length === 1).reduce((m, x) => (price(x) < price(m) ? x : m)); R.bag.splice(R.bag.indexOf(low), 1); field.toss(low); n++; } if (n) toast(`가방이 넘쳐 ${n}개를 내려놓았습니다`); }
  function bkWear(it) { const R = S.run, o = R.w2; R.w2 = it; if (o && !o.lent && !homely(o)) R.bag.push(o); snd('equip'); bkFit(); field.refresh(); } // 등에 멘다. 메고 있던 것은 얻은 것이면 가방으로, 집에서 온 것이면 집에 남는다
  const bkTag = () => (S.run.w2 && bkLow() === S.run.eq.w ? '착용' : '등에'); // 둘째 무기로 나은 것을 주웠을 때: 약한 쪽이 지금 손에 있으면 손의 것을, 등에 있으면 등의 것을 바꾼다
  // 첫 층을 다 잡도록 손에 든 것과 다른 무기가 하나도 안 나왔는가
  const bkLack = (out) => { const R = S.run; return SWAP.on && R.streak < 2 && ![R.w2].concat(R.bag, field.ground() || [], out).some((it) => it && it.s === 'w' && bkT(it) !== bkT(R.eq.w)); };
  // 귀환: 얻어 온 무기에 제자리를 찾아 준다. 집에서 온 것은 제 칸에 그대로 있다
  function bkHome(R, got) {
    const h = R.eq.w, b = R.w2, nu = [h, b].filter((it) => it && !homely(it)), put = (k, it) => { const o = k ? S.w2 : S.eq.w; if (o) S.store.push(o); if (k) S.w2 = it; else S.eq.w = it; }; if (!nu.length) return; got.push(...nu);
    if (nu.length > 1) { put(0, h); put(1, b); } else { const o = nu[0] === h ? b : h; put(o && S.eq.w && S.eq.w.id === o.id ? 1 : 0, nu[0]); }
  }
  function bkUi() {
    const b = $('#bk'), R = S.run; if (!b || !R) return; const it = SWAP.on && !field.flying() ? R.w2 : null, k = it ? [it.id, it.r, it.t].join() : ''; if (b.dataset.k === k) return;
    b.dataset.k = k; b.dataset.v = ''; b.className = it ? 'b' + it.r : 'no'; b.innerHTML = it ? icon(it) : ''; field.edges();
  }
  function bkHud() {
    bkUi(); const b = $('#bk'); if (!b || b.className === 'no') return; const [q, hot] = field.drawn(), p = 100 - Math.ceil(q * 50) * 2, v = p + (hot ? 'h' : ''); if (b.dataset.v === v) return;
    b.dataset.v = v; b.style.setProperty('--d', p + '%'); b.classList.toggle('on', p >= 100); b.classList.toggle('hot', hot);
  }
  // 마을: 장비 탭의 무기 옆에 작은 둘째 칸
  const bkRow = (r) => (SWAP.on ? `<div class="two">${r}<button class="row sec ${S.w2 ? 'b' + S.w2.r : 'none'}" data-a="backs" aria-label="등에 멜 무기"><small>${icon(S.w2 || { s: 'w', t: 'dagger' })}</small><span>등</span></button></div>` : r);
  function backSheet() {
    if (S.run || !SWAP.on) return; const o = S.w2, l = S.store.filter((it) => it.s === 'w').sort((x, y) => bkRank(S.eq, y) - bkRank(S.eq, x)), c = o ? plusCost(o) : 0;
    openSheet(`<div class="scroll"><div class="ttl"><h4>등에 멜 무기</h4></div>${o ? card(o, '등') : ''}${l.map((it) => `<button class="row b${it.r}" data-a="hback:${it.id}"><small>${icon(it)}</small><span>${nameOf(it)}</span><i class="lt">${WSK[bkT(it)][0]}</i></button>`).join('') || (o ? '' : '<div class="row none"><span>창고에 무기 없음</span></div>')}</div><div class="acts"><button class="btn" data-a="close">닫기</button>${o ? `<button class="btn" data-a="plus:${o.id}" ${o.plus >= 15 || S.gold < c ? 'disabled' : ''}>강화<small>${o.plus >= 15 ? '최대' : num(c)}</small></button><button class="btn main" data-a="hswap">손에 들기</button>` : ''}</div>`);
  }

  /* ---------- 조합 찾기. S.duo 는 한 번이라도 켜 본 것 ---------- */
  const fin = (k) => DUO[k].length > 3, known = (k) => S.duo.includes(k), DUOS = Object.keys(DUO).length;
  // 이 장비를 끼면 새로 켜지는 조합. 최종 진화, 처음 보는 것 차례
  function lights(it) { const l = bkEqs(), all = (q) => Object.assign({}, ...l.map((eq) => stats(Object.assign({}, eq, q)).d)), on = all({}), v = (k) => (fin(k) ? 2 : 0) + (known(k) ? 0 : 1); return Object.keys(all({ [it.s]: it })).filter((k) => !on[k]).sort((a, b) => v(b) - v(a)); }
  const hint = (it) => lights(it).reduce((m, k) => (known(k) ? m : Math.max(m, fin(k) ? 2 : 1)), 0); // 0 없음, 1 처음 보는 조합, 2 처음 보는 최종 진화
  const duoTags = (it, max = 9) => { const l = lights(it); return l.length ? `<span class="dts">${l.slice(0, max).map((k) => `<b class="dt${fin(k) ? ' fin' : ''}">${fin(k) ? '최종 진화' : '조합'} ${known(k) ? DUO[k][0] : '?'}</b>`).join('')}${l.length > max ? `<b class="dt">+${l.length - max}</b>` : ''}</span>` : ''; };
  // 지금 낀 것으로 켜진 조합 가운데 처음 보는 것을 적어 두고 돌려준다. 최종 진화가 맨 나중
  function found() { const l = Object.keys(stats(myEq()).d).filter((k) => !known(k)).sort((a, b) => fin(a) - fin(b)); S.duo.push(...l); return l; }
  // 던전에서 장비가 바뀔 때마다 부른다. 처음 켠 조합은 하나씩 크게 터진다
  function lightUp(wait) { if (!S.run || S.run.phase !== 'run') return; const n = S.duo.length, l = found(); if (!l.length) return; save(); field.refresh(); l.forEach((k, i) => field.duo(k, n + i + 1, wait)); }
  const duoNames = (l) => (l.length > 2 ? `${DUO[l[l.length - 1]][0]} 외 ${l.length - 1}` : l.map((k) => DUO[k][0]).join(', ')); // 여럿을 다 적으면 화면 밖으로 잘린다
  // 마을에서는 금빛 카드 한 장으로
  function reveal(l) {
    if (!l.length) return; const k = l[l.length - 1]; toast(''); toastEl.innerHTML = `<small>${fin(k) ? '최종 진화' : '새로운 조합'}</small><b>${l.length > 2 ? `${DUO[k][0]} 외 ${l.length - 1}` : l.map((q) => DUO[q][0]).join(', ')}</b>${l.length > 1 ? '' : `<span>${DUOP[k]}</span>`}<small>조합 ${S.duo.length}/${DUOS}  공격력 +${l.length * FIND}%</small>`;
    toastEl.className = 'on dc' + (fin(k) ? ' fin' : ''); clearTimeout(tT); tT = setTimeout(() => { toastEl.className = toastEl.className.replace('on ', ''); }, 2800); snd(fin(k) ? 'legend' : 'duo'); buzz([25, 30, 50]);
  }
  // 지금 낀 것에 하나만 보태면 처음 보는 조합이 켜지는 장비. 최종 진화까지 하나 남았으면 그쪽부터. 그런 것이 없으면 null
  function lure(lv, r) {
    const eq = myEq(), l = []; Object.keys(FORM).forEach((s) => FORM[s].forEach((q) => { const h = hint({ s, t: eq.w && eq.w.t, r, lv, gr: 0, plus: 0, af: [[q, AF[q][1]]] }); if (h) l.push([s, q, h]); }));
    if (!l.length) return null; const two = l.filter((x) => x[2] > 1), [s, q] = pick(two.length ? two : l), v = [q, ri(AF[q][1], AF[q][2])], it = makeItem(lv, r, s);
    if (r < 4) it.af = rollAf(AFSLOT[s], r - 1, [v]); else if (!it.af.some(([k]) => k === q)) it.af[it.af.length - 1] = v;
    return hint(it) ? it : null;
  }
  const gift = (lv, r) => (chance(50) && lure(lv, r)) || makeItem(lv, r);

  /* ---------- 소리와 진동. 소리는 전부 sound.js ---------- */
  const sound = window.makeSound({ sfx: () => !!S && !S.mute, bgm: () => !!S && !S.nobgm });
  const snd = (kind, o) => sound.play(kind, o);
  const volUi = () => { const e = $('#vol'); if (e) e.className = S.mute && S.nobgm ? 'off' : ''; };
  const VOL = () => `<button id="vol" data-a="vol" class="${S.mute && S.nobgm ? 'off' : ''}" aria-label="소리"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 9.500v5h3.500L12.500 19V5L7.500 9.500z" fill="currentColor" stroke-linejoin="round"/><path class="w" d="M16 9.200a4 4 0 010 5.600M18.600 6.600a7.600 7.600 0 010 10.800"/><path class="x" d="M16.500 9.500l5 5M21.500 9.500l-5 5"/></svg></button>`;
  const buzz = (n) => { if (!S.mute && navigator.vibrate) { try { navigator.vibrate(n); } catch (e) { /* 무시 */ } } };
  let tT = 0;
  function toast(m) { if (LOUD.on && m && app.className === 'run' && live() && !(sheet.className && sheet.querySelector('.shop'))) { field.line(m); return; } toastEl.textContent = m; toastEl.className = 'on'; clearTimeout(tT); tT = setTimeout(() => { toastEl.className = ''; }, 1500); }

  /* ---------- 탐험 ---------- */
  const zi = (f) => Math.floor((f - 1) / 10) % ZONES.length, zone = (f) => ZONES[zi(f)];
  const needAt = (l) => 20 + 14 * l + 3 * l * l, need = () => needAt(who().lv);
  const lootAt = (n, p) => { const k = Math.round((LOOT.max - 1) / LOOT.step); return Math.max(1, 1 + LOOT.step * Math.min(n, k) + LOOT.far * Math.max(0, n - k) + (p || 0)); }, loot = () => lootAt(S.run.streak, S.run.plus), xs = (v) => '×' + v.toFixed(1);
  const more = (v) => { const R = S.run; R.plus = Math.round(((R.plus || 0) + v) * 10) / 10; return xs(loot()); };
  const greed = () => (loot() - 1) * 100; // 장비 등급 확률에 얹는 몫(%)
  const cash = () => Math.round(S.run.gold * loot()); // 지금 귀환하면 받는 골드
  const risk = (n) => Math.round(LOOT.danger * 100 * n) + '%'; // 토벌 수만큼 세진 적
  const boxBest = (a, b) => (!a || (b && b.n > a.n) ? b : a) || undefined; // 상자는 하나만 든다. 더 자란 쪽이 남는다
  // 다음 단계까지 남은 칸. add: 이번 토벌로 채울 칸을 밝게
  const boxPip = (n, add) => { const i = boxAt(n), a = n - BOX[i][0]; return BOX[i + 1] ? `<span class="pips">${Array.from({ length: BOX[i + 1][0] - BOX[i][0] }, (_, j) => `<i class="${j < a ? 'd' : add && j === a ? 'n' : ''}"></i>`).join('')}</span>` : ''; };
  const short = (n) => (n >= 1e5 ? num(Math.floor(n / 1e4)) + '만' : num(n));
  let saveT = 0, hudKey = '', hudLv = 0;
  // 의뢰. 셋 다 늘 받아 둔 것이고, 끝낸 자리만 귀환할 때 새것으로 바뀐다
  function newJob(i, not) {
    const g = JOBS[i], ks = Object.keys(g).filter((k) => k !== not && (k !== 'boss' || S.lifts.length > 1) && (k !== 'hell' || S.best > HELL.from + 1)), k = pick(ks), f = S.lift;
    return Object.assign({ k, n: g[k][2]() }, i === 2 ? { r: k === 'boss' || chance(20) ? 4 : 3 } : { g: Math.round((70 + 20 * f) * g[k][3] / 10) * 10 });
  }
  function jobsOk() { const ok = (j, i) => j && JOBS[i][j.k] && j.n > 0; S.jobs = JOBS.map((_, i) => (S.jobs && ok(S.jobs[i], i) ? S.jobs[i] : newJob(i))); return S.jobs; }
  const jobText = (j, i) => JOBS[i][j.k][0].replace('{n}', j.n).replace('{x}', xs(lootAt(j.n, bare() ? BARE.plus : 0))); // 맨몸은 높은 배율로 시작하므로 그만큼 얹어 적는다
  const jobPay = (j) => (j.r ? `<b class="r${j.r}">${RAR[j.r]} 장비</b>` : `<b class="lt">골드 ${num(j.g)}</b>`);
  const swapCost = () => 50 + 15 * S.best;
  const fresh3 = (R) => R.bag.concat(Object.keys(R.eq).filter((s) => R.eq[s] && !R.eq[s].lent && !homely(R.eq[s])).map((s) => R.eq[s]), R.w2 && !R.w2.lent && !homely(R.w2) ? [R.w2] : []); // 이번 탐험에서 얻은 장비
  const jobV = (j) => { const R = S.run; return j.k === 'loot' ? R.streak : j.k === 'epic' ? fresh3(R).filter((it) => it.r >= 3).length : (R.n && R.n[j.k]) || 0; };
  const tick = (k) => { const R = S.run; R.n = R.n || {}; R.n[k] = (R.n[k] || 0) + 1; };
  function jobHud() {
    const el = $('#job'); if (!el) return; const R = S.run; R.jd = R.jd || []; let won = 0;
    const h = S.jobs.map((j, i) => { const v = jobV(j), ok = v >= j.n, nm = JOBS[i][j.k][1]; if (ok && !R.jd.includes(i)) { R.jd.push(i); won++; } return `<span${ok ? ' class="ok"' : ''}>${nm} ${ok ? '완료' : j.k === 'loot' ? xs(lootAt(j.n, R.bare ? BARE.plus : 0)) : `${v}/${j.n}`}</span>`; }).join('');
    const t = (R.folk ? `<span class="fk">${FOLK[R.folk].n} 동행</span>` : '') + h; if (el.dataset.h !== t) { el.dataset.h = t; el.innerHTML = t; }
    if (won) { toast('의뢰 완료  귀환 시 보상'); snd('good'); }
  }
  function enter(b) {
    const f = b ? Math.max(1, AT) : TRY === 'boss' ? Math.ceil(S.lift / 10) * 10 : S.lift;
    S.run = { f, streak: 0, plus: 0, dry: 0, gold: 0, bag: [], eq: Object.assign({}, S.eq), hp: 0, revived: false, ground: [], mine: [], phase: 'run', t0: Date.now(), n: {}, jd: [], safe: 0, b0: S.best }; if (b) { strip(S.run); if (f > 1) bareTo(f); S.bareBest = Math.max(S.bareBest || 0, f); } if (AT && KINDS[Q.get('room')]) { S.run.kind = Q.get('room'); if (S.run.kind === 'rest') S.run.done = f; } jobsOk();
    if (TRY === 'hunt') S.run.chase = true; if (TRY === 'hell') S.run.streak = HELL.from; if (TRY === 'ult') S.run.ult = 100; else if (aid('knight')) S.run.ult = 50; if (WENT) S.run.streak = WENT; if (BX >= 0 && TRY !== 'rev') S.run.box = { n: BX, s: boxAt(BX) };
    if (TRY === 'exit') { if (!WENT) S.run.streak = 4; S.run.gold = 420; S.run.box = { n: 3, s: boxAt(3) }; for (let i = 0; i < 3; i++) S.run.bag.push(makeItem(f, i + 1)); } // 시험용: 네 층을 쓸고 가방을 조금 채운 채로
    S.run.w2 = (SWAP.on && !S.run.bare && S.w2) || null;
    if (TRY === 'anvil') for (let i = 0; i < 4; i++) S.run.bag.push((i < 3 && lure(f, 3)) || makeItem(f, 3, pick(['w', 'g', 'a', 'h', 'r'])));
    S.run.hp = stats(S.run.eq).hp; S.best = Math.max(S.best, f); save(); show(); snd(TRY === 'hell' ? 'hell' : 'gate'); setTimeout(() => sound.soon('boss'), 5000); // 보스 곡은 미리 구워 둔다
  }
  // 되찾다 만 내 장비는 그 층의 타락자에게 돌아간다
  function leftMine() { const R = S.run; return (field.ground() || R.ground || []).filter((it) => R.mine.includes(it.id)); }
  function leaveFloor() { const m = leftMine(); if (m.length) S.grave = { f: S.run.f, items: m, gold: 0, w: (S.run.eq.w || {}).t || 'sword' }; S.run.ground = []; S.run.mine = []; }
  let goT = -1e9; // 마지막으로 내려간 때. 두 번 두드려도 한 층만 내려간다
  function descend(kind) {
    const R = S.run; if (!R || R.phase !== 'run') return; goT = performance.now();
    field.sweep(); leaveFloor(); hidePick(); R.kind = KINDS[kind] ? kind : ''; R.f++; tick('down'); if (R.kind === 'rest') { more(-REST.fee); R.done = R.f; } S.best = Math.max(S.best, R.f); if (R.bare) S.bareBest = Math.max(S.bareBest || 0, R.f); field.next(); snd(R.kind === 'hell' ? 'hell' : 'gate'); save(); hud(true);
  }
  function goHome() {
    const R = S.run; if (!R || R.phase !== 'run') return; field.sweep(); leaveFloor(); field.stop();
    if (R.bare) bareHome(R);
    const got = R.bag.slice(), jobs = S.jobs.map((j, i) => (jobV(j) >= j.n ? { i, t: jobText(j, i), j } : null)).filter(Boolean);
    if (SWAP.on) bkHome(R, got);
    Object.keys(R.eq).forEach((s) => { const n = R.eq[s], o = S.eq[s]; if (s === 'w' && SWAP.on) return; if (n && (!o || o.id !== n.id)) { got.push(n); if (o) S.store.push(o); S.eq[s] = n; } });
    R.bag.forEach((it) => S.store.push(it));
    const gold = cash(), x = loot(); S.gold += gold;
    jobs.forEach((o) => { if (o.j.r) { o.it = grown(R, seen(makeItem(R.f, o.j.r))); S.store.push(o.it); } else S.gold += o.j.g; S.jobs[o.i] = newJob(o.i, o.j.k); });
    const box = R.box ? { n: R.box.n, nu: {}, items: Array.from({ length: BOX[boxAt(R.box.n)][2] }, () => grown(R, makeItem(R.f, boxRar(R.box.n)))) } : null; if (box) box.items.forEach((it) => { if (it.u && !S.seen.includes(it.u)) { S.seen.push(it.u); box.nu[it.id] = 1; } S.store.push(it); }); // 열리는 장면보다 먼저 창고에 넣어 둔다
    const free = R.folk && !has(R.folk) ? R.folk : ''; if (free) { S.folk.push(free); S.fkNew = 1; }
    S.run = null; save(); snd('win');
    endView({ home: true, bare: R.bare, lvs: R.lvs, lv: R.lv, slip: R.xs === R.f, box, top: R.top || 0, free, f: R.f, got, gold, x, jobs, rec: R.f > R.b0, kills: (R.n && R.n.kill) || 0, sec: (Date.now() - R.t0) / 1000 });
  }
  function die(by) {
    const R = S.run, near = field.near(), left = leftMine(), keep = R.bag.find((it) => it.id === R.safe), fetch = R.bag.filter((it) => it !== keep && (R.take || []).includes(it.id)), lost = R.bag.filter((it) => it !== keep && !fetch.includes(it)), miss = cash(), x = loot(); field.stop(); if (keep) S.store.push(keep); S.store.push(...fetch);
    Object.keys(R.eq).forEach((s) => { const n = R.eq[s]; if (n && !homely(n)) lost[s === 'w' && R.w2 ? 'unshift' : 'push'](n); }); if (R.w2 && !homely(R.w2)) lost.push(R.w2); // 타락한 나는 죽을 때 손에 든 무기를 든다
    if (R.bare) lost.splice(0, lost.length, ...lost.filter((it) => !it.lent)); // 맨몸으로 죽으면 들고 있던 것만 사라진다. 타락한 나도, 마기도 남지 않는다
    const old = R.bare ? null : S.grave, up = {};
    lost.forEach((it) => { if (R.f > it.deep && !R.bare) { it.gr++; it.deep = R.f; up[it.id] = 1; } it.hist.push([S.name || '', R.f]); });
    const all = lost.concat(left), same = !!old && old.f === R.f, replaced = !!((all.length || R.box) && old && !same && (old.items.length || old.box)); // 같은 층에서 또 죽으면 합친다
    if (!R.bare && (all.length || R.box)) S.grave = { f: R.f, box: boxBest(R.box, same && old.box), items: same ? old.items.concat(all) : all, gold: Math.round(R.gold / 2) + (same ? old.gold || 0 : 0), w: (R.eq.w || {}).t || 'sword' }; // w: 그때 쥐고 있던 무기. 타락한 내가 그것으로 싸운다
    S.deaths++; S.run = null; save();
    endView({ near, bare: R.bare, lv: R.lv, box: R.box, top: R.top || 0, free: R.folk || '', f: R.f, by, miss, x, got: all, up, replaced, keep, fetch, rec: R.f > R.b0, kills: (R.n && R.n.kill) || 0, sec: (Date.now() - R.t0) / 1000 });
  }
  const seen = (it) => { if (it.u && !S.seen.includes(it.u)) { S.seen.push(it.u); toast(`새로운 전설  공격력 +${CODEX}%`); } return it; };
  // 처치 보상. 바닥에 떨어질 장비를 돌려준다
  function onKill(e) {
    const R = S.run, st = stats(R.eq), f = R.f, out = [];
    if (e.call) return out;
    tick('kill'); if (e.k !== 'mob') tick(e.k === 'mine' ? 'ghost' : e.k); if (e.hunt) tick('hunt');
    const k = { mob: 1, elite: 6, ghost: 8, mine: 4, boss: 40, imp: 12 }[e.k] * (e.rich ? 2 : e.xw ? EXIT.pay : 1), b = greed() + st.a.find;
    R.gold += Math.floor((0.6 + 0.2 * f) * k * (1 + st.a.gold / 100) * (R.kind === 'gild' ? ODD.gold : 1) + Math.random()) + (e.gold || 0); // 끝수는 확률로 올려서 골드 옵션이 잡졸에게도 먹는다
    if (!S.w1) { S.w1 = 1; let q; do q = makeItem(f, 2, 'w'); while (q.t === 'sword'); out.push(q); } // 첫 처치에는 새 무기. 처음 쥔 검과는 다르게 싸우는 것으로
    if (R.bare && !R.w1) { R.w1 = 1; let q; do q = makeItem(f, 2, 'w'); while (q.t === R.eq.w.t); out.push(q); }
    const rich = R.bare && f <= BARE.rich[0] ? BARE.rich[1] : 1;
    if (e.k === 'mob') { R.dry++; if (chance((e.tr.includes('big') ? 8 : 3) * rich) || R.dry > 40 / rich) { out.push(makeItem(f, rollRarity(R.kind === 'curse' ? 2 : 1, b))); R.dry = 0; } }
    if (e.k === 'elite') out.push(makeItem(f, rollRarity(2, b * 1.5 + 60)));
    const paid = e.half && R.half === f; if (e.half) R.half = f;
    if (e.lord && !paid) { out.push(makeItem(f, rollRarity(2, b * 2 + 250))); if (chance(50)) out.push(makeItem(f, rollRarity(2, b + 60))); R.gold += Math.round((4 + f) * 4 * (1 + st.a.gold / 100)); snd('good'); }
    if (R.bare) out.splice(0, out.length, ...sift(out));
    if (e.lord && R.bare) out.splice(0, out.length, ...spoils(f, b)); // 맨몸일 때는 셋, 부위가 겹치지 않게
    if (e.lord && bkLack(out)) { const i = out.length - 1, r = out[i].r, t = bkT(R.eq.w); let q, n = 0; do q = makeItem(f, r, 'w'); while (bkT(q) === t && n++ < 60); out[i] = q; } // 첫 층의 파수꾼은 다른 무기를 들고 있었다
    if (e.sack) { out.push(makeItem(f, rollRarity(2, b * 2 + 200))); R.gold += Math.round((4 + f) * 5 * (1 + st.a.gold / 100)); snd('coins'); } // 약탈대장의 자루
    if (e.lord && R.kind === 'hell') out.push(makeItem(f, 4)); // 지옥문을 이겨 내면 전설 하나
    if (e.k === 'imp') { R.gold += Math.round((0.6 + 0.2 * f) * 60 * (1 + st.a.gold / 100) * (R.kind === 'gild' ? ODD.gold : 1)); out.push(makeItem(f, rollRarity(3, b + 150)), makeItem(f, rollRarity(2, b + 100))); snd('coins'); }
    if (e.hunt) { R.chase = false; out.push(makeItem(f, chance(30) ? 4 : 3)); snd('good'); const s0 = dogUp(), s = R.bare ? dogUp(R) : s0; if (s) toast(`${dogName()}  ${s}`); setTimeout(() => hud(true), 0); }
    if (e.items) e.items.forEach((it) => out.push(it));
    if (R.kind === 'gild' && e.k !== 'mine' && !e.hunt) out.length = 0; // 황금의 방에는 장비가 없다
    if ((e.lord || e.k === 'boss') && !R.box) { R.box = { n: 0, s: 0 }; setTimeout(() => hud(true), 0); } if (e.chest) R.box = boxBest(R.box, e.chest);
    if (e.k === 'mine') { S.grave = null; R.mine = e.items.map((it) => it.id); more(LOOT.mine); setTimeout(() => hud(true), 0); }
    if (e.k === 'boss') {
      const own = Object.keys(UNI).find((k) => UNI[k].b === zi(f)), got = S.seen.includes(own), last = f % (ZONES.length * 10) === 0, king = zi(f) === 2;
      out.push(!got || chance(OWN) ? makeItem(f, 4, '', own) : makeItem(f, !S.boss[f] || chance(30) ? 4 : 3)); out.push(makeItem(f, rollRarity(2, b))); if (R.bare) out.push(match(f, rollRarity(3, b), Object.keys(SLOTS), true) || makeItem(f, 3)); S.boss[f] = 1; R.won = f; snd('win');
      if (king) S.wins++; if (last) { S.sun++; document.body.classList.add('sun'); } if (king || last) setTimeout(() => { if (!S.run) return; field.release(); tell(last ? SUN : END); }, last ? 3200 : 1900); R.hp = Math.min(st.hp, R.hp + st.hp * 0.5);
      if (!S.lifts.includes(f + 1)) { S.lifts.push(f + 1); S.lift = f + 1; }
    }
    const xp = Math.max(1, Math.round((0.6 + 0.3 * f + 0.045 * f * f) * k * (e.k === 'mob' ? 0.75 : 1) * (has('scholar') ? 1.3 : 1) * (R.kind === 'horde' ? ODD.exp : 1))); let up = 0; S.exp += xp;
    while (S.exp >= needAt(S.lv)) { S.exp -= needAt(S.lv); S.lv++; up++; }
    if (R.bare) for (up = 0, R.exp += xp * BARE.exp / (has('scholar') ? 1.3 : 1); R.exp >= need(); up++) { R.exp -= need(); R.lv++; } // 맨몸의 레벨은 이번 탐험의 것만. 집의 나도 그대로 자란다
    if (up) { const n = stats(R.eq).hp; R.hp = Math.min(n, R.hp + n - st.hp + n * 0.3); field.level(up); snd('level'); }
    return out;
  }
  // 한 층을 토벌했다. 층마다 한 번만 오른다
  function onClear() {
    const R = S.run; if (!R || R.phase !== 'run' || R.done === R.f) return ''; R.done = R.f; const was = loot(); R.streak++; if (R.box) R.box.n++; if (R.kind) tick(R.kind); if (ROOMUP[R.kind]) more(ROOMUP[R.kind]);
    if (R.streak % LOOT.hunt === 0 && !R.chase) { R.chase = true; toast('마왕의 사냥개가 뒤를 쫓습니다'); }
    hud(true); if (!matchMedia('(prefers-reduced-motion: reduce)').matches) { document.querySelectorAll('#near .btn').forEach((b) => b.animate && b.animate([{ filter: 'brightness(1)' }, { filter: 'brightness(1.9)' }, { filter: 'brightness(1)' }], { duration: 480, iterations: 2 })); document.querySelectorAll('#risk>*').forEach((b) => bump(b, 1.12)); } // 더 갈지 돌아갈지 고를 때라고 단추가 번쩍인다
    return loot() > was ? '전리품 ' + xs(loot()) : '';
  }
  const bump = (b, k) => { if (b.animate && !calm()) b.animate([{ filter: 'brightness(1)', transform: 'none' }, { filter: 'brightness(2.2)', transform: `scale(${k || 1.28})` }, { filter: 'brightness(1)', transform: 'none' }], 620); };
  // 맨몸일 때 던전이 보는 저장: 타락한 나는 없고 사냥개는 이번 탐험에서 길들인 것뿐이다. 나머지는 읽고 쓰는 것이 모두 S 로 간다
  const asBare = new Proxy({}, { get: (_, k) => (k === 'grave' ? null : k === 'dog' ? S.run && S.run.dog : S[k]), set: (_, k, v) => { S[k] = v; return true; } });
  // 맨몸일 때 이 층에 모루가 꼭 있어야 하는가. 쉼터나 보스 층에 걸리면 다음 층으로 미룬다
  const anvilDue = (f) => { const R = S.run; if (!R.bare || R.anv === f || (R.av !== f && f - (R.av || 0) < BARE.anvil)) return false; R.av = f; return true; };
  const field = window.makeField({
    run: () => S.run, save: () => (bare() ? asBare : S), stats, makeItem, snd, buzz, toast, onKill, onClear,
    captive: (f) => { const k = Object.keys(FOLK).find((q) => !has(q)); return k && !S.run.folk && (TRY === 'cage' || (f >= FOLK[k].from && chance(CAGE.odds))) ? k : ''; }, // 이 층에 갇혀 있는 사람
    onFree: (k) => { S.run.folk = k; save(); setTimeout(() => hud(true), 0); },
    hint, gift, onAnvil: (o) => { anv = o; snd('anvil'); anvilSheet(); },
    elite: () => (Q.get('elite') || '').split(/[\s+,]+/).filter((k) => MODS[k]), // 시험용: 정예가 모두 그 힘을 지닌다
    jo, task: () => Q.get('task') || (TRY === 'exit' ? 'sweep' : ''), // 시험용: 그 일만 나온다
    land: () => Q.get('land'), // 시험용: 그 지역의 규칙만 켠다(0~3)
    gate: () => { const R = S.run, n = Object.assign({}, R.n), l = onKill({ k: 'elite', lord: true, tr: [] }); R.n = n; return l; }, // 불길을 뚫고 문에 닿았다. 파수꾼을 잡은 만큼 받되 처치한 수로는 세지 않는다
    exitUp: (v) => { const s = more(v), b = $('#ht'); hud(true); if (b) bump(b); return s; }, exitNow: () => (xitDue ? !(xitDue = false) : false), // 열린 문 앞에서 버틴 몫. exitNow: 시험용으로 처음부터 열어 둔다
    has: aid, anvil: anvilDue, dogName, force: () => TRY, loot: () => xs(loot()),
    spill: () => { const R = S.run, v = Math.max(1, Math.round((0.6 + 0.2 * R.f) * 2 * (1 + stats(R.eq).a.gold / 100))); R.gold += v; return v; }, // 임프가 맞을 때 흘리는 골드
    bless: () => { const s = more(LOOT.altar); hud(true); return s; },
    shrineKind: () => (!Q.has('shrine') ? '' : SHRINES.kinds[Q.get('shrine')] ? Q.get('shrine') : 'fury'), // 시험용: 그 성소를 첫 층에서 바로 본다
    shrinePay: (n) => { // 성소에서 잡은 수만큼 준다. 황금의 방에서는 장비 대신 골드
      const R = S.run, g = R.kind === 'gild', q = SHRINES.pay.filter((v) => n >= v[0]).pop(), v = Math.round((4 + R.f) * (1 + Math.min(n, 60) / 15) * (1 + stats(R.eq).a.gold / 100) * (g ? ODD.gold : 1)); R.gold += v;
      const up = q && q[2] ? more(q[2]) : ''; hud(true); save(); return { gold: v, up, items: q && !g ? [makeItem(R.f, rollRarity(q[1], greed() + 60 + stats(R.eq).a.find))] : [] };
    },
    worth, // 끼면 세지거나 처음 보는 조합이 켜지는 장비인가
    pop: () => { const e = $('#hf'); if (e && e.animate) e.animate([Object.assign({ textShadow: '0 0 18px #ffce5a', filter: 'brightness(1.7)' }, calm() ? {} : { transform: 'scale(1.35)' }), Object.assign({ textShadow: '0 1px 3px #000', filter: 'none' }, calm() ? {} : { transform: 'none' })], { duration: 300, easing: 'ease-out' }); }, // 새 층에 들어섰다
    full: (m) => { const b = $('#bag'); if (!b) return; b.dataset.m = m; b.classList.remove('full'); void b.offsetWidth; b.classList.add('full'); },
    neat: () => { const s = more(LOOT.neat); setTimeout(() => hud(true), 0); return [s, S.run.kind === 'gild' ? null : sift([makeItem(S.run.f, rollRarity(2, greed() + 250 + stats(S.run.eq).a.find))])[0]]; }, // 파수꾼을 한 대도 안 맞고 잡았다
    clean: () => { const s = more(LOOT.clean); setTimeout(() => hud(true), 0); return s; }, // 보스를 한 대도 안 맞고 잡았다
    tip: (k, t) => { if (S.tip[k]) return; S.tip[k] = 1; toast(t); save(); }, // 한 번만 알려 준다
    onShop: (o) => { shop = o; if (!o.pay) stock(o); snd('coins'); shopSheet(); },
    onBox: () => { save(); hud(true); const b = $('#hb'); if (b) bump(b); }, // 상자를 등에 졌거나 상자가 자랐다
    chest: () => sift([makeItem(S.run.f, rollRarity(2, greed() + 40 + stats(S.run.eq).a.find))]),
    toBack, swap: () => { if (!S.run || !S.run.w2) return false; bkFlip(); return true; },
    drew: () => { const w = bkT(S.run.eq.w), d = $('#bag [data-a=book]'), g = $('#pick [data-a^=bfit]'); if (g) g.textContent = bkTag(); $('#skill').innerHTML = skillIcon(SKILL[w]) + WSK[w][0]; $('#ult').innerHTML = skillIcon(ULTI[w]) + ULT[w][0]; if (d) d.textContent = `조합 ${Object.keys(stats(S.run.eq).d).length}`; bkUi(); const b = $('#bk'); if (b) bump(b, 1.16); save(); lightUp(0.5); }, // 바꿔 들었다. 열린 창과 아래 카드는 그대로 둔다
    backOn: () => { bkUi(); const b = $('#bk'); if (b) bump(b, 1.5); },
    canPick: (it) => toBack(it) || S.run.bag.length < stats(S.run.eq).bag || junk(it) || !!spare(it),
    onPick: (it) => { const nu = it.u && !S.seen.includes(it.u); seen(it); if (nu) field.legend(it); if (toBack(it)) { S.run.w2 = it; field.bkFly(it); hud(true); return 0; } if (junk(it)) { const g = price(it); S.run.gold += g; return g; } const R = S.run, low = R.bag.length >= stats(R.eq).bag ? spare(it) : null; if (low) { R.gold += price(low); R.bag.splice(R.bag.indexOf(low), 1); } R.bag.push(it); hud(true); showPick(it); return low ? -price(low) : 0; }, // 0보다 작으면 가방에서 하나 팔고 주웠다는 뜻
    onDying: (by) => { S.run.phase = 'dead'; S.run.by = by; S.run.take = dogTake(S.run); S.run.ground = field.ground(); closeSheet(); save(); buzz([60, 40, 160]); snd('die'); sound.music(''); if (window.Playtest) Playtest.event('death', { by }); },
    onDie: () => die(S.run.by),
    onNear: () => exits(), onHome: () => goHome(), onWay: (i) => { const k = field.exits()[i]; if (k !== undefined) descend(k); else exits(); },
    onHud: () => { hud(false); xitHud(); bkHud(); if (LOUD.on) quietDown(); sound.music(...field.mood()); const g = $('#globe'); if (g) { const v = Math.max(0, Math.ceil(S.run.hp)), p = Math.round(v / stats(S.run.eq).hp * 100) + '%'; if (g.dataset.v !== v + p) { g.dataset.v = v + p; g.style.setProperty('--h', p); g.firstChild.textContent = num(v); } } const b = $('#skill'); if (b) { const v = Math.ceil(field.cool() * 50) * 2 + '%'; if (b.dataset.v !== v) { b.dataset.v = v; b.style.setProperty('--c', v); } } const u = $('#ult'); if (u) { const v = Math.floor(S.run.ult || 0); if (u.dataset.v !== '' + v) { u.dataset.v = v; u.style.setProperty('--u', v + '%'); u.classList.toggle('on', v >= 100); } } }, paused: () => !!sheet.className || !!story.className || document.hidden || laid.matches,
  });
  // 고급 이하이면서 지금 낀 것보다 약하면(희귀부터는 공격 방식이 달라지니 직접 고르게 둔다) 줍는 순간 팔린다. 가방을 채워 세지는 조합이면 팔지 않는다
  function junk(it) { if (it.r > 1 || it.gr || bkUp(it) || hint(it)) return false; const s = stats(S.run.eq); return !s.a.full && !s.u.greedy && delta(it) <= 0.5; }
  // 가방이 가득 찼을 때 더 높은 등급이 나오면 팔아서 자리를 낼 것. 보관한 것, 마기가 깃든 것, 지금 낀 것보다 센 것은 팔지 않는다
  let spKey = '', spIt = null, woKey = '', woIs = {};
  // 끼면 세지거나 처음 보는 조합이 켜지는가. 맨몸일 때는 이런 것이면 같은 등급도 팔아 자리를 낸다. 바닥의 것마다 매번 세지 않게 갈아입을 때만 비운다
  function worth(it) { const k = Object.values(S.run.eq).map((x) => x && x.id).join() + S.duo.length; if (k !== woKey) { woKey = k; woIs = {}; } return it.id in woIs ? woIs[it.id] : (woIs[it.id] = delta(it) > 0.5 || !!hint(it)); }
  function spare(it) {
    const R = S.run, top = it.r + (R.bare && worth(it) ? 1 : 0), key = [top, R.safe, R.w2 && R.w2.id].concat(R.bag.map((x) => x.id), Object.values(R.eq).map((x) => x && x.id)).join(); if (key === spKey) return spIt; spKey = key; spIt = null;
    R.bag.forEach((x) => { if (x.r < top && x.id !== R.safe && !x.gr && (!spIt || x.r < spIt.r || (x.r === spIt.r && price(x) < price(spIt))) && delta(x) <= 0.5 && !bkUp(x)) spIt = x; });
    if (spIt && hint(spIt)) spIt = R.bag.filter((x) => x.r < top && x.id !== R.safe && !x.gr && delta(x) <= 0.5 && !bkUp(x) && !hint(x)).sort((a, b) => a.r - b.r || price(a) - price(b))[0] || spIt; // 처음 보는 조합을 켤 장비는 맨 나중에 판다
    return spIt;
  }
  // 큰 귀환문: 솟는 동안에는 빛 셋, 열리면 금빛 배율, 닫힌 뒤와 파수꾼 앞에서는 잠긴다. 늘 하던 귀환이면 빈 글
  let xitDue = Q.get('exit') === 'open';
  function xitBtn() {
    const q = field.exit(); if (!q) return ''; if (q.s === 'rise') return '<button class="btn home xr" id="xr" disabled>귀환문<small><i></i><i></i><i></i></small></button>';
    return q.s === 'open' ? `<button class="btn home xo" data-a="go:home">귀환<b>${xs(loot())}</b></button>` : '<button class="btn home shut xs" id="xr" disabled>귀환 불가</button>';
  }
  function xitHud() {
    const e = $('#xr'); if (!e) return; const l = e.querySelectorAll('i'), one = (b, v) => { const t = Math.floor(v * 50) * 2 + '%'; if (b.dataset.v === t) return; b.dataset.v = t; b.style.setProperty('--p', t); b.classList.toggle('f', v >= 1); };
    if (l.length) l.forEach((b, i) => one(b, field.exitLight(i))); else one(e, field.exitLight(0));
  }
  let pickT = 0, pkLate = 0, pkUp = false, fold = false;
  // 싸우는 동안 갈림길 단추를 한 줄로 접고, 일대일에서는 착용 카드를 내려 두었다가 끝나면 다시 보인다
  function quietDown() {
    const on = live() && field.fighting(); const p = $('#pick'); if (on !== fold) { fold = on; if (p) p.classList.toggle('fold', fold); exits(); field.edges(); }
    if (field.dueling()) { if (p && p.firstChild) { const g = p.querySelector('.go'); if (g) pkLate = +g.dataset.a.split(':')[1]; hidePick(); } } else if (pkLate) { const it = S.run.bag.find((q) => q.id === pkLate); pkLate = 0; if (it) showPick(it); }
  }
  function hidePick() { clearTimeout(pickT); const p = $('#pick'); if (p) p.innerHTML = ''; pkUp = false; }
  function showPick(it) {
    const p = $('#pick'); if (!p) return; const up = delta(it) > 0.5 || !!hint(it), bk = !up && bkUp(it);
    if (LOUD.on) { if (field.dueling()) { if (up) pkLate = it.id; return; } if (pkUp && !up && p.firstChild) return; pkUp = up; } // 착용할 만한 것이 떠 있으면 시시한 것이 밀어내지 못한다
    p.innerHTML = `<div class="pk1 b${it.r}"><button class="in" data-a="bag:${it.id}">${icon(it)}<span><b>${nameOf(it)}</b><small>${SLOTS[it.s]}  ${diffTag(it)}</small>${duoTags(it, 2)}</span></button>${up ? `<button class="go" data-a="bwear:${it.id}">착용</button>` : bk ? `<button class="go" data-a="bfit:${it.id}">${bkTag()}</button>` : ''}</div>`;
    clearTimeout(pickT); pickT = setTimeout(hidePick, up || bk ? 6000 : 2500);
  }
  // 아래에 늘 떠 있는 단추: 귀환, 다음 층으로, 갈림길
  function exits() {
    const n = $('#near'); if (!n) return; const R = S.run, x = field.exits(), f = R.f + 1, slim = x.length > 2; n.classList.toggle('slim', slim); n.classList.toggle('fold', fold);
    if (field.locked()) { n.innerHTML = '<button class="btn shut" disabled>귀환 불가</button>'; return; }
    if (fold) { n.innerHTML = `<button class="btn home" data-a="go:home">${field.homing() === 'home' ? '귀환 중' : '귀환'}</button>` + x.map((k, i) => `<button class="btn ${k ? 'way' : 'main'} ${k}" data-a="go:${i}">${field.homing() === i ? '이동 중' : k ? KINDS[k][0] : (f % 10 ? f + '층' : '보스') + `<b class="lt">${xs(lootAt(R.streak + 1, R.plus || 0))}</b>`}</button>`).join(''); return; }
    n.innerHTML = (xitBtn() || `<button class="btn home " data-a="go:home">${field.homing() === 'home' ? '귀환 중<small>취소\n&nbsp;</small>' : `귀환<small>장비 ${carried()}\n<span id="hc">골드 ${short(cash())}</span>${R.box && !field.boxLoose() ? `\n<b class="r${boxRar(R.box.n)}">${slim || BOX[boxAt(R.box.n)][2] > 1 ? '' : '상자 '}${boxName(R.box.n)}</b>` : ''}</small>`}</button>`) + x.map((k, i) => (field.homing() === i ? `<button class="btn ${k ? 'way' : 'main'}" data-a="go:${i}">이동 중<small>취소\n&nbsp;</small></button>` : wayBtn(k, i, f, slim))).join('');
  }
  // 다음 층 단추. 얻는 것은 금색, 치르는 것은 붉은색. 배율과 적은 그 층까지 토벌했을 때의 값이다. slim: 갈림길이 셋이라 좁을 때
  function wayBtn(k, i, f, slim) {
    const R = S.run, q = KINDS[k], boss = !k && f % 10 === 0, rest = k === 'rest', name = boss ? '보스' : q ? q[0] : f + '층', x = rest ? lootAt(R.streak, (R.plus || 0) - REST.fee) : lootAt(R.streak + 1, (R.plus || 0) + (ROOMUP[k] || 0));
    return `<button class="btn ${k ? 'way' : 'main'} ${k}" data-a="go:${i}">${rest ? '' : boxTag(slim)}${name}${slim ? '' : boss ? '에게' : ['horde', 'vault', 'rest'].includes(k) ? '로' : '으로'}<small class="of">${q ? `<span><b class="lt">${q[1]}</b> <b class="k-bl">${q[2]}</b></span>` : ''}<span><b class="lt">${xs(x)}</b></span>${R.chase && f % 10 && !rest && k !== 'hell' ? `<span class="k-bl">${slim ? '' : '마왕의 '}사냥개</span>` : ''}</small></button>`;
  }
  // 단추 위의 꼬리표: 그 층을 토벌하면 상자가 어떻게 되는지
  function boxTag(slim) {
    const B = S.run.box, t = `${icon({ s: 'box' })}${slim ? '' : '<s>상자 </s>'}`; if (!B) return `<i class="cb b2">${t}${boxName(0)}</i>`; if (!BOX[boxAt(B.n) + 1]) return '';
    return boxAt(B.n + 1) > boxAt(B.n) ? `<i class="cb up b${boxRar(B.n + 1)}">${t}${slim ? '' : '→ '}${boxName(B.n + 1)}</i>` : `<i class="cb b${boxRar(B.n)}">${t}${boxPip(B.n, true)}</i>`;
  }
  // 위 막대의 상자. 자라는 장면이 나오기 전에는 지난 단계로 보인다
  function boxHud() {
    const B = S.run.box, e = $('#hb'); if (!e) return; if (!B || field.boxLoose()) { e.innerHTML = ''; return; } const s = Math.min(B.s || 0, boxAt(B.n)), n = BOX[s + 1] ? Math.min(B.n, BOX[s + 1][0] - 1) : B.n;
    e.className = 'b' + boxRar(n); e.innerHTML = `${icon({ s: 'box' })}<b>${boxName(n)}</b>${boxPip(n, n < B.n)}`;
  }
  const carried = () => fresh3(S.run).length;

  /* ---------- 화면 ---------- */
  const hl = (t) => esc(t).replace(/출혈/g, '<em class="k-bl">출혈</em>').replace(/번개/g, '<em class="k-bo">번개</em>').replace(/보호막/g, '<em class="k-sh">보호막</em>').replace(/반격/g, '<em class="k-th">반격</em>').replace(/치명타/g, '<em class="k-cr">치명타</em>').replace(/마기/g, '<em class="k-gr">마기</em>');
  const nameOf = (it) => `<span class="r${it.r}">${esc(it.n)}${it.plus ? ' +' + it.plus : ''}</span>${it.gr ? ` <em class="k-gr">마기 ${it.gr}</em>` : ''}`;
  const lines = (it) => `<li>${mainName(it)} +${num(mainVal(it))}${it.t && it.t !== 'sword' ? ` <small>공격 속도 ${WTYPE[it.t].aps}</small>` : ''}</li>` + (it.t ? `<li class="art"><b>${ART[it.t][0]}</b>${hl(ART[it.t][1])}</li>` : '') + (it.t ? `<li>스킬 ${WSK[it.t][0]}  필살기 ${ULT[it.t][0]}</li>` : '') + it.af.map(([k, v]) => `<li${ISFORM.has(k) ? ' class="fm"' : ''}>${hl(AF[k][0].replace('{v}', v))}</li>`).join('') + (it.u ? `<li class="uni">${hl(UNI[it.u].p)}</li>` : '');
  // 이 장비를 끼면 켜지는 조합
  const duoOf = (it) => { const eq = Object.assign({}, myEq(), { [it.s]: it }), on = stats(eq).d; return Object.keys(on).filter((k) => it.af.some(([q]) => DUO[k].indexOf(q) > 0)); };
  const histOf = (it) => (it.hist.length ? `<ol class="hist">${it.hist.slice(-5).map(([n, f]) => `<li><span>${esc(n || S.name || '이름 없는 자')}</span><span>마왕성 ${f}층 사망</span></li>`).join('')}</ol>` : '');
  const card = (it, cap) => `<div class="card b${it.r}">${icon(it)}<p class="cap">${cap || RAR[it.r] + ' ' + SLOTS[it.s]}<span>Lv.${it.lv}</span></p><h3>${nameOf(it)}</h3><ul>${lines(it)}${duoOf(it).filter((k) => !lights(it).includes(k)).map((k) => `<li class="duo${fin(k) ? ' fin' : ''}">${fin(k) ? '최종 진화' : '조합'} ${known(k) ? DUO[k][0] : '?'}</li>`).join('')}</ul>${duoTags(it)}${histOf(it)}</div>`;
  const diffTag = (it) => { const d = Math.round(delta(it)); return `<span class="df ${d > 0 ? 'up' : d < 0 ? 'dn' : ''}">전투력 ${d > 0 ? '+' : ''}${num(d)}</span>`; };
  function runView() {
    app.className = 'run'; hudKey = '';
    app.innerHTML = `<canvas id="cv"></canvas><header><div class="fl"><small><span id="hz"></span><span id="pip"></span></small><strong id="hf"${bare() ? ' class="bf"' : ''}></strong>${bare() ? '<b class="bm">맨몸</b>' : ''}</div><div class="hr"><span id="hl"></span><span id="hg"></span></div>${VOL()}</header><div id="risk"><span id="hb"></span><b id="ht"></b><b id="hd" class="k-bl"></b></div><div class="bar xp"><i id="hx"></i></div><div id="job"></div>
      <div class="gap"><button id="bk" class="no" aria-label="무기 교체"></button><button id="ult" data-a="ult"></button></div><div id="pick"></div><div id="near" class="acts"></div><div class="dock"><div class="globe" id="globe"><b></b></div><div class="bag" id="bag"></div><button class="btn skill" id="skill" data-a="skill"></button></div>`;
    field.start($('#cv')); if (window.Playtest) { Playtest.setIdle(false); Playtest.fightStart(); }
    lightUp(); hud(true);
    if (S.best === 1 && !S.deaths) toast('화면을 끌어 이동');
  }
  function hud(all) {
    const R = S.run; if (!R || app.className !== 'run') return; if (hudLv !== who().lv) { hudLv = who().lv; all = true; }
    const now = Date.now(); if (all || now - saveT > 1500) { saveT = now; if (R.phase === 'run') R.ground = field.ground(); save(); }
    const key = [R.f, who().lv, R.gold, who().exp, R.streak, R.n && R.n.kill].join();
    if (all || key !== hudKey) { hudKey = key; $('#hz').textContent = R.kind === 'hell' ? KINDS.hell[0] : placeOf(R.f, R.kind).n; $('#hf').textContent = `마왕성 ${R.f}층`; $('#hf').classList.toggle('lt', R.f > R.b0 && R.b0 > 2); const q = (R.f - 1) % 10; $('#pip').innerHTML = Array.from({ length: 9 }, (_, i) => `<i class="${i < q ? 'd' : i === q ? 'n' : ''}"></i>`).join('') + `<b class="${q === 9 ? 'n' : ''}">${mark('skull')}</b>`; $('#hl').textContent = 'Lv.' + who().lv; $('#hg').textContent = '골드 ' + num(R.gold); $('#ht').textContent = '전리품 ' + xs(loot()); $('#hd').textContent = R.streak ? '적 +' + risk(R.streak) : ''; boxHud(); const hc = $('#hc'); if (hc) hc.textContent = '골드 ' + short(cash()); $('#hx').style.width = clamp(who().exp / need(), 0, 1) * 100 + '%'; jobHud(); }
    if (!all) return;
    const st = stats(R.eq), n = Math.max(st.bag, R.bag.length), best = R.bag.some((it) => delta(it) > 0.5 || bkUp(it));
    $('#bag').innerHTML = `<p><span>가방 ${R.bag.length}/${st.bag}</span>${best ? '<button class="bb" data-a="bbest">추천 착용</button>' : ''}<button class="bb dk" data-a="book">조합 ${Object.keys(st.d).length}</button><span>${best ? '' : '<i>전투력 </i>'}${num(power(bkEq()))}</span></p><div>${Array.from({ length: n }, (_, i) => { const it = R.bag[i]; return it ? `<button class="b${it.r}${it.id === R.safe ? ' safe' : ''}" data-a="bag:${it.id}" aria-label="${esc(it.n)}">${icon(it)}${it.gr ? `<em>${it.gr}</em>` : ''}${delta(it) > 0.5 || bkUp(it) ? '<b class="up">▲</b>' : ''}${duoDot(it)}</button>` : '<span></span>'; }).join('')}</div>`;
    exits();
    const w = (R.eq.w && R.eq.w.t) || 'sword'; $('#skill').innerHTML = skillIcon(SKILL[w]) + WSK[w][0]; $('#ult').innerHTML = skillIcon(ULTI[w]) + ULT[w][0]; bkUi(); field.edges();
  }
  const duoDot = (it) => { const h = hint(it); return h ? `<b class="nw${h > 1 ? ' fin' : ''}">?</b>` : lights(it).length ? '<b class="nw old">◆</b>' : ''; }; // 끼면 조합이 켜지는 장비에 붙는 금빛 표
  let lastEnd = null;
  // 귀환하면 봉인된 상자부터 연다: 흔들리다 열리고 장비가 하나씩 튀어나온다
  const boxCard = (o, it) => (o.box.items.length < 2 ? card(it, o.box.nu[it.id] ? `새로운 전설  공격력 +${CODEX}%` : '') : `<div class="card mini b${it.r}">${icon(it)}<p class="cap">${o.box.nu[it.id] ? `새로운 전설  공격력 +${CODEX}%` : `${RAR[it.r]} ${SLOTS[it.s]}`}</p><h3>${nameOf(it)}</h3>${it.u ? `<p class="uni">${hl(UNI[it.u].p)}</p>` : ''}</div>`);
  function boxView(o) {
    sound.music('town'); lastEnd = o; app.className = 'end'; const r = boxRar(o.box.n);
    app.innerHTML = `<div class="bx b${r}" data-a="box"><div class="bxs"><i></i>${icon({ s: 'boxb' })}${icon({ s: 'boxl' })}</div><h3 class="r${r}">상자 ${boxName(o.box.n)}</h3><div class="bxc"></div></div><div class="acts"><button class="btn main" data-a="box">열기</button></div>`;
    if (calm()) return openBox(o); [0, 620, 1160].forEach((t) => setTimeout(() => { if (lastEnd === o && !o.box.up) { snd('urn'); buzz(15); } }, 250 + t)); setTimeout(() => { if (lastEnd === o) openBox(o); }, 1900);
  }
  function openBox(o) {
    const e = app.querySelector('.bx'); if (!e || o.box.up) return; o.box.up = performance.now(); e.classList.add('open'); e.querySelector('.bxc').innerHTML = o.box.items.map((it, i) => `<div style="--i:${i}">${boxCard(o, it)}</div>`).join(''); app.querySelector('.acts .btn').textContent = '확인'; snd('chest'); buzz([40, 30, 90]);
    o.box.items.forEach((it, i) => setTimeout(() => { if (lastEnd === o) snd(it.r === 4 ? 'legend' : it.r === 3 ? 'rare' : 'drop'); }, 220 + i * 420));
  }
  // 맨몸으로 가져온 장비: 레벨이 하나씩 차례로 차오른다. 손을 대기 전까지는 오르는 줄을 따라 내려간다
  const lvTag = (o, it) => { const a = o.lvs && o.lvs[it.id]; return a ? `<b class="lvu" data-l="${a}" data-t="${it.lv}"><s>Lv.${a}</s>${it.lv > a ? `<u> → <em>Lv.${it.lv}</em></u>` : ''}</b>` : ''; };
  function rise(o) {
    const l = [...app.querySelectorAll('.lvu')].filter((e) => e.lastChild.tagName === 'U'), box = app.querySelector('.scroll'), gap = Math.min(260, 3200 / l.length), T = 420; let hand = false; box.addEventListener('pointerdown', () => { hand = true; });
    l.forEach((e) => { e.classList.add('wait'); e.querySelector('em').textContent = e.firstChild.textContent; });
    l.forEach((e, i) => setTimeout(() => {
      if (lastEnd !== o || !e.isConnected) return; const a = +e.dataset.l, b = +e.dataset.t, n = e.querySelector('em'), t0 = performance.now(); e.classList.remove('wait'); snd('tap'); if (!hand) { const r = e.parentNode.getBoundingClientRect(), v = box.getBoundingClientRect(); if (r.bottom > v.bottom) box.scrollTop += r.bottom - v.bottom + 6; }
      const f = (t) => { if (lastEnd !== o) return; const p = clamp((t - t0) / T, 0, 1); n.textContent = 'Lv.' + Math.round(a + (b - a) * p); if (p < 1) return requestAnimationFrame(f); e.parentNode.animate([{ filter: 'brightness(1.9)' }, { filter: 'none' }], 380); if (i === l.length - 1) { snd('forge'); buzz(25); if (!hand) box.scrollTop = box.scrollHeight; } }; requestAnimationFrame(f);
    }, 700 + i * gap));
  }
  function endView(o) {
    if (o.home && o.box && !o.box.open) return boxView(o);
    sound.music(o.home ? 'town' : '');
    lastEnd = o; app.className = o.home ? 'end' : 'end lost';
    const list = o.got.map((it, i) => `<li class="b${it.r}" style="--i:${i}">${icon(it)}${nameOf(it)}${o.up && o.up[it.id] ? '<b class="k-gr">마기 +1</b>' : ''}${lvTag(o, it)}</li>`).join('');
    app.innerHTML = `<div class="scroll mid"><p class="big">${o.home ? '귀환' : '사망'}</p><p class="wh">${o.bare ? '<b class="bm">맨몸</b>  ' : ''}마왕성 ${o.f}층${o.rec ? '  <b class="lt">최고 기록</b>' : ''}${o.by && !(o.near && o.near[0] === o.by) ? '  ' + esc(o.by) : ''}</p>${o.near ? `<div class="bh"><p><span>${esc(o.near[0])}</span><b>${o.near[1]}% 남음</b></p><i><u style="width:${o.near[1]}%"></u></i></div>` : ''}${o.kills ? `<div class="sum"><p><small>처치</small><b data-n="${o.kills}">${num(o.kills)}</b></p><p><small>연속 처치</small><b data-n="${o.top}">${num(o.top)}</b></p><p><small>전리품</small><b class="lt">${xs(o.x)}</b>${o.slip ? '<em class="xn">간발</em>' : ''}</p></div>` : ''}
      ${o.box && o.home ? `<p class="cap2">상자 ${boxName(o.box.n)}</p><ul class="got">${o.box.items.map((it) => `<li class="b${it.r}">${icon(it)}${nameOf(it)}${lvTag(o, it)}</li>`).join('')}</ul>${boxAt(o.box.n + 1) > boxAt(o.box.n) ? `<p class="wh dim">다음 층이었다면 <b class="r${boxRar(o.box.n + 1)}">상자 ${boxName(o.box.n + 1)}</b></p>` : ''}` : o.box ? `<p class="bxl b${boxRar(o.box.n)}">${icon({ s: 'box' })}<span>잃은 상자 <b>${boxName(o.box.n)}</b></span></p>` : ''}
      ${o.free ? (o.home ? `<p class="cap2">마을에 합류</p><ul class="got fk"><li>${FOLK[o.free].n}<b class="lt">${FOLK[o.free].p}</b></li></ul>` : `<p class="wh fk">${jo(FOLK[o.free].n, '이', '가')} 다시 붙잡혔습니다</p>`) : ''}
      ${o.jobs && o.jobs.length ? `<p class="cap2">완료한 의뢰</p><ul class="got jb">${o.jobs.map((q) => `<li>${q.t}${q.it ? (o.lvs ? '' : `<span>${nameOf(q.it)}</span>`) : `<b class="lt">골드 +${num(q.j.g)}</b>`}</li>`).join('')}</ul>${o.lvs && o.jobs.some((q) => q.it) ? `<ul class="got">${o.jobs.filter((q) => q.it).map((q) => `<li class="b${q.it.r}">${icon(q.it)}${nameOf(q.it)}${lvTag(o, q.it)}</li>`).join('')}</ul>` : ''}` : ''}
      ${o.keep ? `<p class="cap2">지켜 낸 장비</p><ul class="got"><li class="b${o.keep.r}">${icon(o.keep)}${nameOf(o.keep)}</li></ul>` : ''}
      ${o.fetch && o.fetch.length ? `<p class="cap2">${esc(jo(o.bare ? DOG.n : dogName(), '이', '가'))} 물고 온 장비</p><ul class="got">${o.fetch.map((it) => `<li class="b${it.r}">${icon(it)}${nameOf(it)}</li>`).join('')}</ul>` : ''}
      ${o.got.length ? `<p class="cap2">${o.home ? '획득한 장비' : o.bare ? '잃은 장비' : '빼앗긴 장비'}</p><ul class="got">${list}</ul>` : ''}${o.home ? `<p class="wh">골드 +<b class="lt" data-n="${o.gold}">${num(o.gold)}</b></p>` : o.miss ? `<p class="wh dim">잃은 골드 ${num(o.miss)}</p>` : ''}
      ${((b) => (o.home && (b.up > 0 || b.bk) ? `<button class="btn best" id="best" data-a="best">추천 장착<small>${b.up > 0 ? '전투력 +' + num(b.up) : '등  ' + esc(b.w2.n)}</small></button>` : ''))(bestEq())}
      ${!o.home && !o.bare && (o.got.length || o.box) ? `<p class="wh k-gr">마왕성 ${o.f}층에 타락한 내가 나타났습니다</p>${o.replaced ? '<p class="wh dim">이전에 잃은 장비는 사라졌습니다</p>' : ''}` : ''}
      ${S.dog && !S.dog.n && !S.dog.ask && (o.home || S.name) ? '<label class="nm">사냥개 이름<input id="dnIn" maxlength="6" autocomplete="off" placeholder="사냥개"></label>' : ''}
      ${!o.home && !o.bare && !S.name ? '<label class="nm">묘비에 새길 이름<input id="nmIn" maxlength="8" autocomplete="off" placeholder="이름 없는 자"></label>' : ''}</div><div class="acts"><button class="btn" data-a="town">마을로</button><button class="btn main" data-a="again">다시 입장<small>${o.bare ? `맨몸  <b class="lt">전리품 ${xs(lootAt(0, BARE.plus))}</b>` : `마왕성 ${S.lift}층`}</small></button></div>`;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    app.querySelectorAll('[data-n]').forEach((el) => { const n = +el.dataset.n, t0 = performance.now(), f = () => { if (lastEnd !== o) return; const p = Math.min(1, (performance.now() - t0) / 900); el.textContent = num(n * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(f); }; f(); });
    if (o.home) o.got.slice(0, 12).forEach((it, i) => setTimeout(() => { if (lastEnd === o) snd(it.r === 4 ? 'rare' : 'drop'); }, 250 + i * 90));
    if (o.home && o.lvs) rise(o);
  }
  const nameDog = (v) => { const n = v.replace(/\s+/g, ' ').trim().slice(0, 6); if (n) S.dog.n = n; };
  // 끝 화면을 닫는다: 이름을 적었으면 받아 두고 평가 카드에 알린다
  function closeEnd() {
    const i = $('#nmIn'), o = lastEnd; if (i) { const n = i.value.replace(/\s+/g, ' ').trim().slice(0, 8); if (n) S.name = n; } const d = $('#dnIn'); if (d && S.dog) { S.dog.ask = 1; nameDog(d.value); } lastEnd = null; save();
    if (o && window.Playtest) Playtest.fightEnd({ result: o.home ? 'win' : 'lose', seconds: Math.round(o.sec), cause: o.by || '', summary: `${o.bare ? '맨몸 ' : ''}${o.home ? '귀환' : '사망'} 마왕성 ${o.f}층, 장비 ${o.got.length}개, Lv.${o.lv || S.lv}` });
  }
  let tab = 'gear', shown = '';
  const TABS = { gear: '장비', job: '의뢰', train: '훈련', log: '마을' };
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches, blink = (el) => { if (el && !calm()) el.animate([{ filter: 'brightness(2.4)', transform: 'scale(.96)' }, { filter: 'none', transform: 'none' }], 320); };
  // 세진 만큼 숫자가 차오르고 아래에 얼마나 올랐는지 뜬다
  let pwAt = 0;
  function powUp() {
    const el = app.querySelector('.fl strong'), from = pwAt, to = pwAt = Math.round(power(bkEq())); if (!from || to <= from || calm()) return;
    const u = document.createElement('em'), n = el.firstChild, t0 = performance.now(); u.className = 'pu'; u.textContent = '+' + num(to - from); el.appendChild(u); blink(u);
    const go = (t) => { if (!el.isConnected) return; const k = clamp((t - t0) / 450, 0, 1); n.nodeValue = '전투력 ' + num(from + (to - from) * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(go); }; go(t0); requestAnimationFrame(go);
  }
  // 강화한 순간: 모루를 친 것처럼 번쩍이고 불꽃이 튀며 단계가 찍힌다. 다섯 단계마다 더 크게
  function forged(it, s) {
    const c = sheet.querySelector('.card'); if (!c || calm()) return; const big = it.plus % 5 === 0, f = document.createElement('div'); f.className = 'fg' + (big ? ' big' : '');
    f.innerHTML = Array.from({ length: big ? 26 : 13 }, () => { const a = Math.random() * Math.PI * 2, d = (big ? 60 : 34) + Math.random() * (big ? 90 : 52); return `<i style="--x:${Math.round(Math.cos(a) * d)}px;--y:${Math.round(Math.sin(a) * d)}px"></i>`; }).join('') + `<b>+${it.plus}</b><span>${s}</span>`;
    c.appendChild(f); setTimeout(() => f.remove(), 1100); c.animate([{ filter: `brightness(${big ? 2.6 : 1.8})`, transform: 'translateY(4px)' }, { filter: 'none', transform: 'none' }], big ? 420 : 240);
    const ic = c.querySelector('.ic'); if (ic) ic.animate([{ transform: 'scale(.8) rotate(-16deg)' }, { transform: 'scale(1.4) rotate(5deg)' }, { transform: 'none' }], 340);
  }
  function townView() {
    const at = app.className === 'town' && shown === tab ? app.querySelector('.scroll').scrollTop : 0; app.className = 'town'; S.run = null; sound.music('town'); shown = tab; jobsOk(); const nw = found(); if (nw.length) save();
    const row = (it, s) => (it ? `<button class="row b${it.r}" data-a="it:${it.id}"><small>${icon(it)}</small><span>${nameOf(it)}</span>${s ? '' : duoDot(it)}<i>${s ? '' : diffTag(it).replace('전투력 ', '')}</i></button>` : `<div class="row none"><small>${icon({ s })}</small><span>${SLOTS[s]} 없음</span></div>`);
    const st = S.store.slice().sort((a, b) => b.r - a.r || b.gr - a.gr || b.lv - a.lv), junk = S.store.filter((it) => it.r <= 2 && !it.gr);
    const g = S.grave, mine = stats(S.eq), bb = tab === 'gear' ? bestEq() : null, up = bb ? bb.up : 0;
    const page = {
      gear: () => `<div class="ttl gt"><h4>장비</h4>${up > 0 || bb.bk ? `<button class="better" data-a="best">추천 장착${up > 0 ? '  +' + num(up) : ''}</button>` : ''}<button data-a="book">조합 ${S.duo.length}/${DUOS}</button><button data-a="codex">전설 ${S.seen.length}/${Object.keys(UNI).length}</button></div>${Object.keys(SLOTS).map((s) => (s === 'w' ? bkRow(row(S.eq[s], s)) : row(S.eq[s], s))).join('')}${Object.keys(mine.d).length ? `<div class="duos">${Object.keys(mine.d).map((k) => `<span${fin(k) ? ' class="fin"' : ''}>${DUO[k][0]}</span>`).join('')}</div>` : ''}
      <div class="ttl"><h4>창고 ${S.store.length}</h4>${junk.length ? `<button data-a="junk">희귀 이하 모두 판매  ${num(junk.reduce((a, it) => a + price(it), 0))}</button>` : ''}</div>${st.map((it) => row(it)).join('')}`,
      job: () => `<div class="ttl"><h4>귀환 시 보상</h4><button data-a="swap" ${S.gold < swapCost() ? 'disabled' : ''}>교체  골드 ${num(swapCost())}</button></div>${S.jobs.map((j, i) => `<div class="row job b${i + 1}"><span>${jobText(j, i)}</span><i>${jobPay(j)}</i></div>`).join('')}`,
      train: () => `${dogCard()}<div class="trs">${Object.keys(TRAIN).map((k) => { const t = TRAIN[k], n = trLv(k), end = n >= t[2], c = trCost(k), v = (q) => (k === 'bag' ? 8 + q * t[1] : '+' + q * t[1]) + t[4]; return `<button data-a="train:${k}" ${end || S.gold < c ? 'disabled' : ''}>${mark(k)}<b>${t[0]}</b><span>${v(n)}${end ? '' : ` → <em>${v(n + 1)}</em>`}</span><i>${end ? '최대' : '골드 ' + num(c)}</i></button>`; }).join('')}</div>`,
      log: () => `${folkList()}<div class="ttl"><h4>기록</h4><button data-a="tale">이야기</button><button data-a="mute">효과음 ${S.mute ? '꺼짐' : '켜짐'}</button><button data-a="bgm">음악 ${S.nobgm ? '꺼짐' : '켜짐'}</button></div><p class="rec">최고 ${S.best}층\n사망 ${S.deaths}회${S.wins ? '\n마왕 처치 ' + S.wins + '회' : ''}${S.sun ? '\n벨가르 처치 ' + S.sun + '회' : ''}</p>`,
    };
    app.innerHTML = `<header><div class="fl"><small>${esc(S.name || '이름 없는 자')}</small><strong>전투력 ${num(power(bkEq()))}</strong></div><div class="hr"><span>Lv.${S.lv}</span><span>골드 ${num(S.gold)}</span></div>${VOL()}</header>
      <div class="bar xp"><i style="width:${clamp(S.exp / need(), 0, 1) * 100}%"></i></div>
      <canvas id="me"${S.dog ? ' data-a="pet"' : ''}></canvas><nav>${Object.keys(TABS).map((k) => `<button class="${k === tab ? 'on' : ''}${(k === 'train' && trUp()) || (k === 'log' && S.fkNew && tab !== k) ? ' dot' : ''}" data-a="tab:${k}">${mark(k)}${TABS[k]}</button>`).join('')}</nav><div class="scroll">${page[tab]()}</div>
      ${g ? `<p class="grave">타락한 나  마왕성 ${g.f}층${g.items.length ? `  장비 ${g.items.length}개` : ''}${g.box ? `  상자 ${boxName(g.box.n)}` : ''}</p>` : ''}
      <div class="lifts">${zones()}</div>
      <div class="acts"><button class="btn main" data-a="enter">마왕성 ${S.lift}층 입장</button>${BARE.on && S.best >= BARE.from ? `<button class="btn bare" data-a="bare">맨몸 입장<small><b class="lt">전리품 ${xs(lootAt(0, BARE.plus))}</b>${S.bareBest ? `\n최고 ${S.bareBest}층` : ''}</small></button>` : ''}</div>`;
    powUp(); reveal(nw); field.portrait($('#me'), S.eq, S.dog, 0, S.folk); app.querySelector('.scroll').scrollTop = at; const on = app.querySelector('.lifts .on'); if (on) on.parentNode.scrollLeft = on.offsetLeft - on.parentNode.offsetLeft - 70;
  }
  // 갈 수 있는 지역과 아직 잠긴 지역. 심연은 마왕을 잡고 길이 열리기 전에는 보이지 않는다
  function zones() {
    return [...new Set([1, 11, 21].concat(S.lifts))].sort((a, b) => a - b).map((f) => { const open = S.lifts.includes(f), n = ZONES[Math.floor((f - 1) / 10) % ZONES.length].n.split(' ').pop(), w = clamp((S.best - f + 1) * 10, 0, 100); return `<button class="${f === S.lift ? 'on' : ''}" data-a="lift:${f}" ${open ? '' : 'disabled'}><small>${n}</small><b>${open ? '' : mark('lock')}${f}층</b>${S.boss[f + 9] ? `<em>${mark('skull')}</em>` : ''}<u style="width:${w}%"></u></button>`; }).join('');
  }
  // 마을 탭: 구한 사람들과 다음 사람
  function folkList() {
    S.fkNew = 0; const ks = Object.keys(FOLK), next = ks.find((k) => !has(k));
    return `<div class="ttl"><h4>마을 사람 ${S.folk.length}/${ks.length}</h4></div>${S.folk.map((k) => `<div class="row fkr"><span>${FOLK[k].n}</span><i class="lt">${FOLK[k].p}</i></div>`).join('')}${next ? `<div class="row none dg0"><span>${FOLK[next].n}</span><i>마왕성 ${FOLK[next].from}층부터 갇혀 있음</i></div>` : ''}`;
  }
  // 훈련 탭 맨 위: 이름과 할 줄 아는 것, 먹이
  function dogCard() {
    const d = S.dog; if (!d) return `<div class="ttl"><h4>사냥개</h4></div><div class="row none dg0"><span>마왕의 사냥개를 잡으면 길들임</span></div>`;
    const end = d.lv >= DOG.max, know = DOGS.filter(([l, t]) => l <= d.lv && !(d.lv >= DOG.two && t === DOGS[1][1])), next = DOGS.find(([l]) => l > d.lv);
    return `<div class="ttl"><h4 class="dgn">${esc(dogName())} <b class="lt">Lv.${d.lv}</b></h4><button data-a="dname">이름 바꾸기</button></div><div class="duos">${know.map(([, t]) => `<span>${t}</span>`).join('')}${next ? `<span class="no">Lv.${next[0]} ${next[1]}</span>` : ''}</div><div class="trs fd"><button data-a="feed" ${canFeed() ? '' : 'disabled'}><b>먹이 주기</b><span>물기 공격력의 ${bite(d.lv)}${end ? '' : ` → <em>${bite(d.lv + 1)}</em>`}</span><i>${end ? '최대' : '골드 ' + num(feedCost())}</i></button></div><div class="ttl"><h4>영구 강화</h4></div>`;
  }
  // 마을에서 쓰다듬으면 폴짝 뛰며 짖는다
  let petR = 0;
  function pet() {
    if (!S.dog || petR || app.className !== 'town') return; snd('bark'); buzz(15); const t0 = performance.now(), T = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 760;
    const go = () => { const m = $('#me'), t = Math.min(1, (performance.now() - t0) / T); petR = 0; if (!m) return; field.portrait(m, S.eq, S.dog, t, S.folk); if (t < 1) petR = requestAnimationFrame(go); }; petR = requestAnimationFrame(go);
  }
  function closeSheet() { sheet.className = ''; sheet.innerHTML = ''; }
  function openSheet(html) { field.release(); sheet.innerHTML = `<div class="pane">${html}</div>`; sheet.className = 'on'; }
  function itemSheet(id) {
    const worn = Object.values(S.eq).concat(S.w2).find((x) => x && x.id === id), it = worn || S.store.find((x) => x.id === id); if (!it) return closeSheet();
    const cur = !worn && S.eq[it.s], c = plusCost(it), max = it.plus >= 15, can = cur && cur.r >= 2 && formOf(it);
    openSheet(`<div class="scroll">${card(it)}${worn ? '' : `<p class="cmp">${diffTag(it)}</p>`}${cur ? card(cur, '착용 중') : ''}</div><div class="acts">${can ? '' : '<button class="btn" data-a="close">닫기</button>'}${can ? `<button class="btn" data-a="mark:${id}">각인</button>` : ''}${worn ? '' : `<button class="btn" data-a="sell:${id}">판매<small>${num(price(it))}</small></button>`}<button class="btn" data-a="plus:${id}" ${max || S.gold < c ? 'disabled' : ''}>강화<small>${max ? '최대' : num(c)}</small></button>${!worn && it.s === 'w' && SWAP.on ? `<button class="btn" data-a="hback:${id}">등에</button>` : ''}${worn && worn === S.w2 ? '<button class="btn main" data-a="hswap">손에 들기</button>' : ''}${worn ? '' : `<button class="btn main" data-a="eq:${id}">착용</button>`}</div>`);
  }
  // 각인: 창고 장비를 부수고 그 공격 방식을 지금 낀 같은 부위 장비에 옮긴다
  const formOf = (it) => (it.r >= 2 ? it.af.find(([k]) => ISFORM.has(k)) : null);
  const markCost = (it) => Math.round(price(it) * 1.5 + 30);
  const NEED = { awl: 'bleed', storm: 'bolt', warden: 'thorn' };
  function marked(cur, it) { const f = formOf(it), old = cur.af.find((x) => x[0] === f[0]) || cur.af.find(([k]) => ISFORM.has(k) && k !== NEED[cur.u]), af = cur.af.filter((x) => x !== old); return Object.assign({}, cur, { af: [f.slice(), ...af] }); }
  function markSheet(id) {
    const it = S.store.find((x) => x.id === id), cur = it && S.eq[it.s]; if (!cur || !formOf(it)) return closeSheet(); const c = markCost(it), n = marked(cur, it);
    openSheet(`<div class="scroll">${card(n, '각인 후')}<p class="cmp">${diffTag(n)}</p><p class="cmp lose">${esc(it.n)} 파괴</p></div><div class="acts"><button class="btn" data-a="it:${id}">취소</button><button class="btn main" data-a="domark:${id}" ${S.gold < c ? 'disabled' : ''}>각인<small>${num(c)}</small></button></div>`);
  }
  function bagSheet(id) {
    const R = S.run, it = R.bag.find((x) => x.id === id); if (!it) return closeSheet();
    const cur = R.eq[it.s], safe = R.safe === it.id;
    openSheet(`<div class="scroll">${card(it)}<p class="cmp">${diffTag(it)}</p>${cur ? card(cur, '착용 중') : ''}${it.s === 'w' && SWAP.on && R.w2 ? card(R.w2, '등') : ''}</div><div class="acts"><button class="btn" data-a="bdrop:${id}">버리기<small>골드 ${num(price(it))}</small></button><button class="btn ${safe ? 'safe' : ''}" data-a="bsafe:${id}">${safe ? '보관 중' : '보관'}<small>사망 시 유지</small></button>${it.s === 'w' && SWAP.on ? `<button class="btn" data-a="bback:${id}">등에</button>` : ''}<button class="btn main" data-a="bwear:${id}">착용</button></div>`);
  }
  // 떠돌이 상인: 이번 탐험에서 번 골드로만 산다. 지금 쓸지, 배율을 곱해 가져갈지는 고르기 나름
  let shop = null;
  const SAY = ['오랜만에 산 사람이군.', '금화만 받네.', '그 골드, 들고 나갈 수는 있겠나.', '더 내려가려면 사 두게.', '죽은 자는 손님으로 안 쳐.'];
  function stock(o) { const f = S.run.f, u = 0.6 + 0.2 * f, leg = chance(SHOP.leg); o.it = gift(f, leg ? 4 : 3); o.pay = [SHOP.heal, leg ? SHOP.legend : SHOP.gear, SHOP.luck].map((v) => Math.round(u * v)); o.out = []; o.say = pick(SAY); }
  function shopSheet() {
    const o = shop, R = S.run; if (!o || !R) return closeSheet(); const st = stats(R.eq);
    const b = (i, t, no) => `<button class="btn${i === 1 ? ' main' : ''}" data-a="buy:${i}" ${o.out[i] || no || R.gold < o.pay[i] ? 'disabled' : ''}>${t}<small>${o.out[i] ? '판매 완료' : no || '골드 ' + num(o.pay[i])}</small></button>`;
    openSheet(`<div class="scroll shop"><div class="ttl"><h4>떠돌이 상인</h4><b class="lt">골드 ${num(R.gold)}</b></div><p class="say">“${o.say}”</p>${o.out[1] ? '' : `${card(o.it)}<p class="cmp">${diffTag(o.it)}</p>`}</div><div class="acts shop">${b(0, '체력 회복', R.hp >= st.hp * 0.995 ? '체력 가득' : '')}${b(1, '장비', R.bag.length >= st.bag ? '가방 가득' : '')}${b(2, '전리품 +' + SHOP.plus)}<button class="btn x" data-a="close">닫기</button></div>`);
  }
  // 모루: 가방 속 장비를 부수고 그 공격 방식을 지금 낀 같은 부위에 옮긴다. 집에서 입고 온 장비면 집에 있는 것도 같이 바뀌어서 쓰러져도 남는다
  let anv = null;
  const chip = (q, c = '') => `<em class="ch ${c}" style="--k:${FORMN[q][1]}">${FORMN[q][0]}</em>`;
  const canMove = (it) => { const cur = S.run.eq[it.s], f = formOf(it); return !!(cur && f && !cur.af.some(([k]) => k === f[0])); };
  const atHome = homely;
  function anvilSheet() {
    const R = S.run; if (!anv || anv.used || !R) return closeSheet(); const l = R.bag.filter(canMove).map((it) => { const cur = R.eq[it.s], n = marked(cur, it); return { it, cur, n, old: cur.af.find((x) => !n.af.includes(x)), h: hint(n), d: delta(n) }; }).sort((a, b) => b.h - a.h || b.d - a.d);
    openSheet(`<div class="scroll"><div class="ttl"><h4>모루</h4></div>${l.map((o) => `<button class="row an b${o.it.r}" data-a="anvil:${o.it.id}"><small>${icon(o.it)}</small><span>${nameOf(o.it)}<u>${SLOTS[o.it.s]} ${o.old ? chip(o.old[0], 'off') + '→' : '+'}${chip(formOf(o.it)[0])}</u>${duoTags(o.n, 2)}</span><i>${diffTag(o.n).replace('전투력 ', '')}</i></button>`).join('') || '<div class="row none dg0"><span>각인할 장비 없음</span></div>'}</div><div class="acts"><button class="btn" data-a="close">닫기</button></div>`);
  }
  function anvilPick(id) {
    const R = S.run, it = R.bag.find((x) => x.id === id); if (!it || !anv || anv.used || !canMove(it)) return anvilSheet(); const cur = R.eq[it.s], n = marked(cur, it);
    openSheet(`<div class="scroll">${card(n, '각인 후')}<p class="cmp">${diffTag(n)}</p><p class="cmp lose">${esc(it.n)} 파괴</p>${atHome(cur) ? '<p class="cmp keep">사망 시에도 유지</p>' : ''}</div><div class="acts"><button class="btn" data-a="anvil:">취소</button><button class="btn main" data-a="strike:${id}">각인</button></div>`);
  }
  // 조합 도감: 조합법은 늘 보이고 무엇이 되는지는 한 번 켜 볼 때까지 가려 둔다. 하나만 모자란 것이 맨 위
  function book() {
    const st = stats(myEq()), ks = Object.keys(DUO), miss = (k) => DUO[k].slice(1).filter((q) => !st.a[q]).length, v = (k) => { const m = miss(k); return (m === 1 ? 0 : m ? m * 2 + 1 : 2) + (known(k) ? 1 : 0); };
    const row = (k) => { const on = st.d[k], ok = known(k), one = miss(k) === 1; return `<div class="dx${fin(k) ? ' fin' : ''}${on ? ' on' : ''}${ok ? '' : ' no'}"><p>${DUO[k].slice(1).map((q) => chip(q, st.a[q] ? '' : one ? 'want' : 'off')).join('')}<b>${ok ? DUO[k][0] : '???'}</b></p>${ok ? `<small>${hl(DUOP[k])}</small>` : ''}</div>`; };
    const part = (t, l) => `<div class="ttl"><h4>${t} ${l.filter(known).length}/${l.length}</h4></div>${l.sort((a, b) => v(a) - v(b)).map(row).join('')}`;
    openSheet(`<div class="scroll"><div class="ttl"><h4>조합 ${S.duo.length}/${DUOS}</h4><b class="lt">공격력 +${(S.duo.length - since(1)) * FIND}%</b></div>${part('최종 진화', ks.filter(fin))}${part('조합', ks.filter((k) => !fin(k)))}</div><div class="acts"><button class="btn" data-a="close">닫기</button></div>`);
  }
  function codex() {
    openSheet(`<div class="scroll"><div class="ttl"><h4>전설 ${S.seen.length}/${Object.keys(UNI).length}</h4><b class="lt">공격력 +${S.seen.length * CODEX}%</b></div>${Object.keys(UNI).map((k) => `<div class="cx ${S.seen.includes(k) ? '' : 'no'}">${icon(UNI[k])}<b class="r4">${UNI[k].n}</b><small>${SLOTS[UNI[k].s]}${UNI[k].b == null ? '' : `  <em class="k-bl">${ZONES[UNI[k].b].b[0]}</em>`}</small><p>${hl(UNI[k].p)}</p></div>`).join('')}</div><div class="acts"><button class="btn" data-a="close">닫기</button></div>`);
  }
  function show() {
    closeSheet();
    if (!S.run) return townView();
    if (S.run.phase === 'dead') return die(S.run.by);
    runView();
  }

  /* ---------- 이야기 그림 ---------- */
  const OPEN = [['castle', '해가 사라진 지 삼 년.\n남은 마을은 이곳 하나뿐이다.', 1], ['throne', '성 꼭대기에는\n마왕 아스카론이 앉아 있다.'], ['fallen', '성에 들어간 용사는 많았다.\n죽은 자는 타락하여 성을 지킨다.']];
  const END = [['throne', '마왕 아스카론이 쓰러졌다.\n해는 아직 뜨지 않는다.'], ['throne', '부서진 옥좌 아래로\n계단이 이어져 있다.']];
  const DAWN = 'radial-gradient(circle at 50% 31%,#fff3c8,#ffc560 13%,rgba(255,140,50,.62) 30%,rgba(170,80,50,.34) 56%,rgba(90,50,60,.2) 90%)';
  const SUN = [['castle', '벨가르의 배가 갈라지고\n삼킨 해가 떠올랐다.', 0, DAWN], ['castle', '삼 년 만의 아침이다.\n죽은 자들은 아직 성에 남아 있다.', 0, DAWN]];
  let pages = [], told = null;
  function tell(list, done) { pages = list.slice(); told = done || null; turn(); }
  function turn() {
    const p = pages.shift(); if (!p) { const d = told; told = null; story.className = ''; story.innerHTML = ''; if (d) d(); return; }
    story.innerHTML = `<div class="pg" data-a="story" style="background-image:${p[3] ? p[3] + ',' : ''}url(img/${p[0]}.webp?v=15)${p[3] ? ';background-blend-mode:screen,normal' : ''}">${pages.length ? '<button data-a="skip">건너뛰기</button>' : ''}<div>${p[2] ? '<h1>마왕성 정복기</h1>' : ''}<p>${p[1]}</p></div></div>`; story.className = 'on';
  }

  /* ---------- 단추 ---------- */
  // 탐험 중 착용: 벗은 것이 이번 탐험에서 주운 것이면 가방으로, 집에서 가져온 것이면 집에 남는다
  function wearRun(it) {
    const R = S.run, old = R.eq[it.s], h0 = stats(R.eq).hp, d0 = stats(R.eq).d; let n = 0;
    R.eq[it.s] = it; const nd = Object.keys(stats(R.eq).d).filter((k) => !d0[k] && known(k)); if (nd.length) { toast('조합  ' + duoNames(nd)); snd('rare'); } else snd('equip');
    const cap = stats(R.eq).bag;
    if (old && toBack(it)) R.w2 = old; else if (old && !old.lent && !homely(old)) R.bag.push(old);
    while (R.bag.length > cap) { const low = R.bag.filter((x) => x.id !== R.safe || R.bag.length === 1).reduce((m, x) => (price(x) < price(m) ? x : m)); R.bag.splice(R.bag.indexOf(low), 1); field.toss(low); n++; }
    if (n) toast(`가방이 넘쳐 ${n}개를 내려놓았습니다`);
    const h1 = stats(R.eq).hp; R.hp = clamp(R.hp * h1 / h0, 1, h1); field.refresh();
  }
  const live = () => !!S.run && S.run.phase === 'run';
  const A = {
    ult: () => { if (live()) field.ult(); },
    box: () => { const o = lastEnd; if (!o || !o.box || !o.home || o.box.open) return; if (!o.box.up) openBox(o); else if (performance.now() - o.box.up > 600) { o.box.open = 1; endView(o); } },
    story: () => turn(), skip: () => { pages = []; turn(); }, tale: () => tell(OPEN.concat(S.wins ? END : [], S.sun ? SUN : [])),
    go: (v) => { if (!S.run || S.run.phase !== 'run') return; if (v === 'home') { field.recall(); return exits(); } if (performance.now() - goT < 500) return; if (field.dueling()) { toast(field.facing() ? '타락한 내가 길을 막았습니다' : '파수꾼이 길을 막았습니다'); return; } const k = field.exits()[+v]; if (k === undefined) return; if (field.homing() === +v || (S.run.done !== S.run.f && field.chased())) { field.recall(+v); return exits(); } descend(k); }, skill: () => { if (S.run && S.run.phase === 'run') field.skill(); }, town: () => { closeEnd(); townView(); if (window.Playtest) Playtest.setIdle(true); },
    again: () => { const b = !!lastEnd && !!lastEnd.bare; closeEnd(); tab = 'gear'; enter(b); },
    bare: () => { if (S.run) return; tab = 'gear'; enter(true); },
    enter: () => { tab = 'gear'; enter(); },
    lift: (v) => { S.lift = +v; save(); townView(); },
    tab: (v) => { if (TABS[v]) { tab = v; townView(); } },
    swap: () => { const c = swapCost(); if (S.run || S.gold < c) return; S.gold -= c; S.jobs = S.jobs.map((j, i) => newJob(i, j.k)); save(); townView(); },
    train: (v) => { if (S.run || !TRAIN[v] || trLv(v) >= TRAIN[v][2] || S.gold < trCost(v)) return; S.gold -= trCost(v); S.tr[v] = trLv(v) + 1; snd('good'); buzz(20); save(); townView(); blink(app.querySelector(`[data-a="train:${v}"]`)); },
    feed: () => { if (S.run || !canFeed()) return; S.gold -= feedCost(); const s = dogUp(); buzz(20); save(); townView(); pet(); if (s) toast(`${dogName()}  ${s}`); },
    pet, dname: () => { if (!S.run && S.dog) openSheet(`<div class="scroll"><label class="nm">사냥개 이름<input id="dnIn" maxlength="6" autocomplete="off" placeholder="사냥개" value="${esc(S.dog.n)}"></label></div><div class="acts"><button class="btn" data-a="close">닫기</button><button class="btn main" data-a="dnset">확인</button></div>`); },
    dnset: () => { const i = $('#dnIn'); if (i && S.dog) { S.dog.n = ''; nameDog(i.value); S.dog.ask = 1; save(); } closeSheet(); townView(); },
    buy: (v) => {
      const o = shop, R = S.run, i = +v; if (!live() || !o || !o.pay || o.out[i] || R.gold < o.pay[i] || (i === 1 && R.bag.length >= stats(R.eq).bag)) return;
      R.gold -= o.pay[i]; o.out[i] = 1; if (i === 0) { const m = stats(R.eq).hp; field.healed(m - R.hp); R.hp = m; } if (i === 1 && toBack(o.it)) { R.w2 = seen(o.it); field.bkFly(o.it); } else if (i === 1) { R.bag.push(seen(o.it)); showPick(o.it); } if (i === 2) { toast('전리품 ' + more(SHOP.plus)); }
      snd(i === 1 && o.it.r === 4 ? 'legend' : 'coins'); buzz(25); save(); hud(true); shopSheet();
    },
    book, anvil: (v) => { if (!live()) return; if (v) anvilPick(+v); else anvilSheet(); },
    strike: (v) => {
      if (!live() || !anv || anv.used) return; const R = S.run, i = R.bag.findIndex((x) => x.id === +v), it = R.bag[i]; if (!it || !canMove(it)) return; const cur = R.eq[it.s], n = marked(cur, it), d0 = stats(R.eq).d, o = anv; delete n.lent; // 쥐여 준 무기도 각인하면 내 것이 된다
      if (S.w2 && S.w2.id === cur.id) S.w2 = n; else if (atHome(cur)) S.eq[it.s] = n; R.eq[it.s] = n; woKey = spKey = ''; R.bag.splice(i, 1); if (R.safe === it.id) R.safe = 0; R.anv = R.f; anv = null; save(); field.struck(o); field.refresh();
      const nd = Object.keys(stats(R.eq).d).filter((k) => !d0[k] && known(k)); if (nd.length) toast('조합  ' + duoNames(nd)); after(0.5);
    },
    bsafe: (v) => { if (!live()) return; const R = S.run; R.safe = R.safe === +v ? 0 : +v; save(); after(); },
    bag: (v) => { if (live()) bagSheet(+v); },
    bdrop: (v) => { if (!live()) return; const R = S.run, i = R.bag.findIndex((x) => x.id === +v); if (i >= 0) R.gold += price(R.bag.splice(i, 1)[0]); after(); },
    bwear: (v) => { if (!live()) return; const R = S.run, i = R.bag.findIndex((x) => x.id === +v); if (i >= 0) { const it = R.bag.splice(i, 1)[0], up = Math.round(delta(it)); if (up > 0) toast(`전투력 +${num(up)}`); wearRun(it); } after(); },
    draw: () => { if (!live() || sheet.className || story.className || !S.run.w2) return; if (field.draw()) return; const b = $('#bk'); if (b && b.animate && !calm()) b.animate([0, -5, 5, -3, 3, 0].map((x) => ({ transform: `translateX(${x}px)` })), 240); }, // 아직이면 단추만 흔들린다
    bback: (v) => { if (!live()) return; const R = S.run, i = R.bag.findIndex((x) => x.id === +v); if (i >= 0) bkWear(R.bag.splice(i, 1)[0]); after(); },
    bfit: (v) => { if (live()) A[bkTag() === '착용' ? 'bwear' : 'bback'](v); },
    backs: () => backSheet(),
    hback: (v) => { const i = S.store.findIndex((x) => x.id === +v); if (S.run || i < 0) return; const it = S.store.splice(i, 1)[0], o = S.w2; S.w2 = it; if (o) S.store.push(o); snd('equip'); save(); closeSheet(); townView(); },
    hswap: () => { if (S.run || !S.w2) return; const o = S.eq.w; S.eq.w = S.w2; S.w2 = o || null; snd('equip'); save(); closeSheet(); townView(); },
    it: (v) => itemSheet(+v), close: closeSheet, codex, mute: () => { S.mute = !S.mute; save(); sound.sync(); townView(); }, bgm: () => { S.nobgm = !S.nobgm; save(); sound.sync(); townView(); }, vol: () => { const off = S.mute && S.nobgm; S.mute = S.nobgm = !off; save(); sound.sync(); volUi(); if (app.className === 'town' && tab === 'log') townView(); },
    eq: (v) => { const i = S.store.findIndex((x) => x.id === +v); if (i < 0) return; const it = S.store.splice(i, 1)[0], o = S.eq[it.s]; S.eq[it.s] = it; if (o && it.s === 'w' && SWAP.on && !S.w2) S.w2 = o; else if (o) S.store.push(o); snd('equip'); save(); closeSheet(); townView(); },
    sell: (v) => { const i = S.store.findIndex((x) => x.id === +v); if (i < 0) return; S.gold += price(S.store.splice(i, 1)[0]); snd('coins'); save(); closeSheet(); townView(); },
    plus: (v) => { const it = Object.values(S.eq).concat(S.w2, S.store).find((x) => x && x.id === +v); if (!it) return; const c = plusCost(it); if (it.plus >= 15 || S.gold < c) return; const v0 = mainVal(it), p0 = power(bkEq()); S.gold -= c; it.plus++; const up = Math.round(power(bkEq()) - p0); snd('forge'); if (it.plus % 5 === 0) { snd('rare'); buzz([30, 40, 70]); } else buzz(25); save(); townView(); itemSheet(it.id); forged(it, up > 0 ? `전투력 +${num(up)}` : `${mainName(it)} +${num(mainVal(it) - v0)}`); },
    mark: (v) => markSheet(+v),
    domark: (v) => { const i = S.store.findIndex((x) => x.id === +v), it = S.store[i], cur = it && S.eq[it.s]; if (!cur || !formOf(it) || S.gold < markCost(it)) return; S.gold -= markCost(it); S.eq[it.s] = marked(cur, it); S.store.splice(i, 1); snd('forge'); buzz(40); save(); townView(); itemSheet(cur.id); },
    bbest: () => { if (!live()) return; const R = S.run, p0 = power(bkEq()), b = bestEq(bkEq(), R.bag, bkLow()); Object.keys(SLOTS).forEach((s) => { const i = R.bag.indexOf(b.eq[s]); if (s !== 'w' && i >= 0) wearRun(R.bag.splice(i, 1)[0]); });
      const two = [b.eq.w, b.w2], won = two.filter((it) => it && R.bag.includes(it)); won.forEach((it) => { const i = R.bag.indexOf(it); if (i < 0) return; R.bag.splice(i, 1); if (two.includes(R.eq.w) && SWAP.on) bkWear(it); else wearRun(it); }); if (won.length && R.w2 && R.w2 === b.eq.w) { bkFlip(); field.refresh(); } // 둘 가운데 센 것이 손에 온다
      const up = Math.round(power(bkEq()) - p0); if (up > 0) toast(`전투력 +${num(up)}`); save(); after(); },
    best: () => { if (S.run) return; const b = bestEq(); if (b.up < 1 && !b.bk) return; S.eq = b.eq; if (SWAP.on) S.w2 = b.w2; const on = Object.values(S.eq).concat(b.w2); S.store = b.all.filter((it) => !on.includes(it)); snd('equip'); buzz(30); save(); if (app.className === 'town') townView(); else { if (b.up > 0) toast(`전투력 +${num(b.up)}`); const e = $('#best'); if (e) e.remove(); } },
    junk: () => { S.store = S.store.filter((it) => { if (it.r <= 2 && !it.gr) { S.gold += price(it); return false; } return true; }); snd('coins'); save(); townView(); },
  };
  function after(wait) { closeSheet(); hidePick(); lightUp(wait); hud(true); }
  // 걷는 손가락이 화면에 있어도 스킬이 나가게 누르는 순간 받는다
  let tapT = -9999;
  document.addEventListener('pointerdown', (e) => { if (e.target.closest('#bk')) return A.draw(); if (e.target.closest('#skill')) return A.skill(); if (e.target.closest('#ult')) return A.ult(); const b = !e.isPrimary && e.target.closest('[data-a]'); if (b) { tapT = performance.now(); b.click(); } });
  document.addEventListener('click', (e) => {
    if (e.isTrusted && performance.now() - tapT < 400) return; // 위에서 이미 눌렀다
    if (e.target === sheet) return closeSheet(); if (!e.detail && e.target.closest('#bk')) return A.draw(); // 글쇠로 누른 것. 손가락은 위에서 받았다
    const b = e.target.closest('[data-a]'); if (!b || b.disabled) return;
    const s = b.dataset.a, i = s.indexOf(':'), k = i < 0 ? s : s.slice(0, i);
    if (k !== 'skill' && k !== 'ult' && k !== 'pet' && k !== 'feed') snd('tap');
    b.blur();
    if (A[k]) A[k](i < 0 ? '' : s.slice(i + 1), b);
  });
  document.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (story.className) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); turn(); } else if (e.key === 'Escape') A.skip(); return; }
    if (e.key === 'Escape' && sheet.className) return closeSheet();
    if (e.code === 'KeyQ') return A.draw();
    const i = '123456789'.indexOf(e.key); const bs = (sheet.className ? sheet : app).querySelectorAll('.dr,.acts .btn,.skill');
    if (e.key.length === 1 && i >= 0 && bs[i]) bs[i].click();
  });

  addEventListener('resize', () => { const m = $('#me'); if (m) field.portrait(m, S.eq, S.dog, 0, S.folk); });

  /* ---------- 시작 ---------- */
  S = load();
  const first = !S; if (S) S.duo = (Array.isArray(S.duo) ? S.duo : []).filter((k, i, l) => DUO[k] && l.indexOf(k) === i); // 표에서 빠진 조합은 세지 않는다
  if (!S) {
    S = fresh();
    const z = clamp(AT ? Math.ceil(AT / 10) : parseInt(Q.get('deep'), 10) || 1, 1, ZONES.length);
    if ((Q.has('deep') && z > 1) || AT > 1) {
      const f = AT ? AT - 1 : (z - 1) * 10; S.lv = f; S.gold = f * 60; S.lift = f + 1; S.best = f; for (let i = 1; i < z; i++) { S.lifts.push(i * 10 + 1); S.boss[i * 10] = 1; }
      Object.keys(SLOTS).forEach((s) => { const it = makeItem(f, s === 'w' || s === 'r' ? 4 : 3, s); it.plus = 3; S.eq[s] = it; if (it.u) S.seen.push(it.u); });
      for (let i = 0; i < 4; i++) { const it = makeItem(f, 4); S.store.push(it); if (!S.seen.includes(it.u)) S.seen.push(it.u); }
    }
  }
  if (UNI[Q.get('w')] && UNI[Q.get('w')].s === 'w') { S.eq.w = makeItem(Math.max(S.lv, AT || 1), 4, 'w', Q.get('w')); S.w1 = 1; } // 시험용: 그 전설 무기를 들고 시작한다
  if (!SWAP.on) { if (S.run && S.run.w2) { const q = S.run; if (S.w2 && q.eq.w && q.eq.w.id === S.w2.id) [q.eq.w, q.w2] = [q.w2, q.eq.w]; if (!homely(S.run.w2)) S.run.bag.push(S.run.w2); S.run.w2 = null; } if (S.w2) { S.store.push(S.w2); S.w2 = null; } } // 등에 메기를 끄면 멨던 무기는 가방과 창고로 돌아온다
  if (Q.has('w') && WTYPE[Q.get('w')]) { const it = makeItem(S.lv, 3, 'w'); it.t = Q.get('w'); it.n = pick(PRE) + ' ' + WTYPE[it.t].n; S.eq.w = it; S.w1 = 1; }
  if (Q.has('w2') && WTYPE[Q.get('w2')]) { const it = makeItem(S.lv, 3, 'w'); it.t = Q.get('w2'); it.n = pick(PRE) + ' ' + WTYPE[it.t].n; S.w2 = it; S.told = S.w1 = 1; if (Q.get('q') === '1') SWAP.cd = 0.3; } // 시험용: 등에 그 무기를 메고, q=1 이면 곧바로 다시 뽑는다
  if (UNI[Q.get('w2')] && UNI[Q.get('w2')].s === 'w') { S.w2 = makeItem(Math.max(S.lv, AT || 1), 4, 'w', Q.get('w2')); S.told = S.w1 = 1; } // 시험용: 등에 그 전설 무기를 멘다
  if (DUO[Q.get('duo')]) { // 시험용: 그 조합만 켜지는 희귀 장비 다섯. 공격 방식을 붙을 수 있는 자리에 하나씩 나눈다
    const need = DUO[Q.get('duo')].slice(1), lv = Math.max(12, AT), can = (s, k) => (FORM[s] || []).includes(k) || AFSLOT[s].includes(k), at = {};
    const fitAll = (i) => i >= need.length || Object.keys(SLOTS).some((s) => { if (at[s] || !can(s, need[i])) return false; at[s] = need[i]; if (fitAll(i + 1)) return true; delete at[s]; return false; }); fitAll(0); S.lv = Math.max(S.lv, lv);
    Object.keys(SLOTS).forEach((s) => { const it = makeItem(lv, 2, s), k = at[s], v = (q) => [q, Math.round(AF[q][1] + (AF[q][2] - AF[q][1]) * 0.75)]; it.af = (k ? [v(k)] : []).concat(rollAf(AFSLOT[s].filter((q) => !ISFORM.has(q)), 1, [])); if (s === 'w') { it.t = WTYPE[Q.get('w')] ? Q.get('w') : 'sword'; it.n = pick(PRE) + ' ' + WTYPE[it.t].n; } S.eq[s] = it; });
  }
  const RV = WTYPE[Q.get('rev')] ? Q.get('rev') : ''; if (TRY === 'rev') S.grave = { f: S.lift, gold: 300, w: RV || 'sword', items: [['w', 3], ['h', 3], ['r', 3]].map(([s, r]) => { let it = makeItem(S.lift + 2, r, s); while (RV && s === 'w' && it.t !== RV) it = makeItem(S.lift + 2, r, s); it.gr = +Q.get('gr') || 1; it.deep = S.lift; it.hist = [[S.name || '', S.lift]]; return it; }), box: BX >= 0 ? { n: BX, s: boxAt(BX) } : undefined };
  if (Q.has('dog')) { S.dog = { n: '', lv: clamp(parseInt(Q.get('dog'), 10) || 1, 1, DOG.max) }; S.gold = Math.max(S.gold, 9000); }
  if (Q.has('folk')) S.folk = Object.keys(FOLK).slice(0, clamp(parseInt(Q.get('folk'), 10) || 9, 1, 9));
  if (Q.has('sun')) S.sun = 1;
  jobsOk(); document.body.classList.toggle('sun', !!S.sun);
  if (window.Playtest) Playtest.init({ slug: 'grudge-dungeon', title: '마왕성 정복기' });
  const begin = () => { if (Q.has('bare')) enter(true); else if (TRY || AT || Q.has('elite') || Q.has('task') || Q.has('shrine') || WENT || BX >= 0 || (first && S.lift === 1 && !Q.has('dog') && !Q.has('folk'))) enter(); else { if (window.Playtest) Playtest.setIdle(!S.run); show(); } };
  if (S.told || AT || WENT || BX >= 0 || Q.has('elite') || Q.has('task') || Q.has('shrine') || Q.has('deep') || Q.has('w') || Q.has('sun') || Q.has('dog') || Q.has('folk') || Q.has('bare') || TRY) begin(); else { if (window.Playtest) Playtest.setIdle(true); tell(OPEN, () => { S.told = 1; save(); begin(); }); }
})();
