// 스킬 동작 뒷묶음: 번개처럼 옮겨 다니기, 튕기기, 분신, 중독 터뜨리기, 꿰뚫기, 하늘에서 쏟기, 독 안개, 침.
// F는 field.js가 건네주는 것들이에요. 저마다 (노린 적, mu.js의 숫자, 세기)를 받아 동작이 걸리는 초를 돌려줘요.
const TAU = Math.PI * 2, GOLD = '#ffe08a', TOXIC = '#9ad05f', FOG = '#8fd05a', BOLT = '#fff0b0';
const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const at = (x, y, z) => ({ x, y, z });
const live = (o) => o && o.alive && !(o.drop > 0);

export function makeActsB(F) {
  const low = () => F.me.y + 0.08;                                 // 바닥에 깔리는 고리의 높이
  const mid = (o, k = 0.6) => at(o.x, o.y + o.fig.height * k, o.z); // 적의 몸통
  const ringAt = (x, y, z, color, size, secs) => F.fx('ring', at(x, y, z), { color, size, secs, flat: true });

  // (x, z) 곁의 적을 가까운 차례로. seen에 없는 적이 먼저고, 다 맞혔으면 last가 아닌 적, 그래도 없으면 last예요
  function next(x, z, r, seen, last, see) {
    let best = null, bw = 1e9;
    for (let i = 0; i < F.foes.length; i++) {
      const o = F.foes[i]; if (!live(o)) continue; const d = Math.hypot(o.x - x, o.z - z); if (d > r || (o.mode === 'idle' && d > 4)) continue;
      const w = d + (o === last ? 200 : 0) + (seen.get(o) || 0) * 30; if (w < bw && (!see || F.clearTo(o.x, o.z))) { bw = w; best = o; }
    }
    return best;
  }

  // ───────── 섬전검: 적에서 적으로 번쩍 옮겨 다니며 베어요. 마지막 적 곁에 서요 ─────────
  function blink(f, n, p) {
    const C = n.c || BOLT, gap = 0.075, home = at(F.me.x, 0, F.me.z), seen = new Map(); let last = null;
    F.me.fig.play('draw', { wind: 0.1 }); F.snd('draw', { gain: 0.7, rate: 1.3 }); ringAt(F.me.x, low(), F.me.z, C, 3, 0.35);
    for (let i = 0; i < n.hits; i++) F.later(0.1 + i * gap, () => {
      if (!F.ok()) return; const me = F.me, end = i === n.hits - 1, o = i === 0 && live(f) && F.clearTo(f.x, f.z) ? f : next(home.x, home.z, n.r + 0.6, seen, last, true); if (!o) return;
      seen.set(o, (seen.get(o) || 0) + 1); const x0 = me.x, y0 = me.y, z0 = me.z, yaw0 = me.yaw, a = o === last ? F.toward(me, o) + (i % 2 ? 0.7 : -0.7) : F.toward(me, o), r = o.boss ? 1.4 : 1;
      last = o;
      for (const s of [1, -1]) { // 지나쳐 등 뒤에 서고, 거기가 막혔으면 앞에 서요. 둘 다 막혔으면 제자리에서 그어요
        const x = o.x + Math.sin(a) * r * s, z = o.z + Math.cos(a) * r * s; if (F.blocked(x, z) || !F.clearTo(x, z)) continue;
        me.x = x; me.z = z; me.y = F.ground(x, z); me.ix = me.iz = 0; me.v = 0; break;
      }
      me.yaw = F.toward(me, o); const clip = end ? 'spin' : F.flip(i); me.fig.play(clip, { wind: 0.03, hold: 0.03 });
      if (Math.hypot(me.x - x0, me.z - z0) > 0.4) {
        F.fx('shade', at(x0, y0, z0), yaw0, { secs: 0.34, color: C }); F.fx('bolt', at(x0, y0 + 0.95, z0), at(me.x, me.y + 0.95, me.z), { secs: 0.2, color: C, width: end ? 1.8 : 1.2 });
      } else F.fx('bolt', at(o.x + rnd(-0.5, 0.5), o.y + 3.4, o.z), mid(o), { secs: 0.16, color: C }); // 한 자리에서 벨 때는 위에서 내리쳐요
      F.fx('impact', mid(o, rnd(0.45, 0.75)), { color: C, size: end ? 2.6 : 1.7 }); if (i % 3 === 0) F.fx('spark', mid(o), { n: 6, color: C, power: 0.9 });
      F.snd('zap', { gain: i % 2 ? 0.3 : 0.5, rate: 1 + i * 0.03 + rnd(-0.04, 0.04) });
      F.strike(o, F.roll(n.k * p), { main: true, big: end, clip: clip === 'spin' ? 'slashR' : clip, color: C, quiet: i % 2 > 0 && !end });
      if (end) { F.shake(0.03); ringAt(o.x, o.y + 0.08, o.z, C, 4.4, 0.45); F.fx('dust', at(me.x, me.y + 0.05, me.z), { n: 8, size: 0.9 }); } else if (i % 4 === 3) F.shake(0.01);
    });
    return 0.2 + n.hits * gap;
  }

  // ───────── 비천독사, 회선비도: 적 사이를 튕겨 다녀요. 던지고 나면 주인공은 바로 다시 싸워요 ─────────
  function bounce(f, n, p) {
    const snake = n.skin === 'snake', C = n.c || (n.tox ? TOXIC : GOLD), fly = 0.12, seen = new Map();
    F.me.fig.play(snake ? 'palm' : 'throw', { wind: 0.12, hold: 0.12 }); F.snd(snake ? 'poison' : 'throw', { gain: 0.7 });
    if (snake) ringAt(F.me.x, low(), F.me.z, C, 2.6, 0.4);
    const hop = (i, x, y, z, last) => {
      if (!F.ok() || i >= n.hits) return; const o = i === 0 && live(f) ? f : next(x, z, i ? 6.5 : n.r + 1, seen, last, false); if (!o) return;
      seen.set(o, (seen.get(o) || 0) + 1);
      let from = at(x, y, z); if (o === last) { const a = i * 2.4 + 0.6; from = at(o.x + Math.sin(a) * 2.2, y + 0.5, o.z + Math.cos(a) * 2.2); } // 혼자 남은 적은 빙 돌아서 다시 물어요
      const to = mid(o, 0.62); F.fx(snake ? 'snake' : 'lance', from, to, { secs: fly, color: C, size: snake ? 1.15 : 0.6 });
      if (!snake) F.snd('whirl', { gain: 0.22, rate: 1.25 + i * 0.05 });
      F.later(fly, () => {
        if (!F.ok()) return; const end = i === n.hits - 1, b = mid(o, 0.62); if (live(o)) {
          F.fx('impact', b, { color: C, size: end ? 2.4 : 1.6 });
          if (snake) { F.fx('splash', at(o.x, o.y + 0.08, o.z), { color: C, size: 1.5 }); F.fx('smoke', b, { n: 5, color: C }); } else F.fx('spark', b, { n: 7, color: C, power: 1 });
          F.strike(o, F.roll(n.k * p), { main: true, big: end, clip: F.flip(i), color: C, tox: n.tox || 0 });
        }
        hop(i + 1, b.x, b.y, b.z, o);
      });
    };
    F.later(0.12, () => { const me = F.me; if (F.ok()) hop(0, me.x + Math.sin(me.yaw) * 0.4, me.y + 1.1, me.z + Math.cos(me.yaw) * 0.4, null); });
    return 0.42;
  }

  // ───────── 환영비도: 분신이 양옆에 서서 함께 던져요 ─────────
  function clone(f, n, p) {
    const C = n.c || '#b89cff', me = F.me, hands = n.count + 1, turns = Math.ceil(n.hits / hands), gap = 0.11, yaw = me.yaw, secs = 0.2 + turns * gap, spots = [];
    for (let j = 0; j < n.count; j++) { const s = (j % 2 ? 1 : -1) * (1.25 + 0.95 * Math.floor(j / 2)), b = 0.25 + 0.3 * Math.floor(j / 2); spots.push({ s, b }); }
    const place = (q) => { const m = F.me; return at(m.x + Math.cos(yaw) * q.s - Math.sin(yaw) * q.b, m.y, m.z - Math.sin(yaw) * q.s - Math.cos(yaw) * q.b); };
    F.snd('whirl', { gain: 0.45, rate: 1.2 }); ringAt(me.x, low(), me.z, C, 4, 0.5);
    for (const q of spots) { const g = place(q); F.fx('bolt', at(me.x, me.y + 0.9, me.z), at(g.x, g.y + 0.9, g.z), { secs: 0.16, color: C, width: 0.8 }); F.fx('smoke', at(g.x, g.y + 0.5, g.z), { n: 5, color: C }); }
    let beat = 0; const show = () => { for (const q of spots) { const g = place(q); F.fx('shade', g, yaw, { secs: 0.36, color: C, size: 1 }); } }; show();
    F.run(secs, (t) => { if (t > (beat + 1) * 0.17) { beat++; show(); } }); // 옅어지기 전에 이어서 그려요
    let left = n.hits;
    for (let i = 0; i < turns; i++) F.later(0.14 + i * gap, () => {
      if (!F.ok()) return; const m = F.me, list = F.around(n.r + 0.6, 9, f); if (!list.length) return; m.fig.play('throw', { wind: 0.05, hold: 0.04 }); F.snd('throw', { gain: 0.5, rate: rnd(1, 1.15) });
      for (let j = 0; j < hands && left > 0; j++) {
        left--; const o = list[(i * hands + j) % list.length], g = j ? place(spots[j - 1]) : m, end = i === turns - 1 && j === 0, hand = at(g.x + Math.sin(yaw) * 0.35, g.y + 1.1, g.z + Math.cos(yaw) * 0.35);
        F.knife(o, F.roll(n.k * p), { main: j === 0, big: end, quiet: j > 0, color: C, size: 1.5, from: hand });
        const a = yaw + (j ? Math.sign(spots[j - 1].s) * 0.3 : 0) + rnd(-0.45, 0.45); // 부채꼴로 흩어지는 것
        F.fx('dart', hand, at(g.x + Math.sin(a) * n.r, g.y + 0.5, g.z + Math.cos(a) * n.r), { secs: 0.2, color: C, size: 1.2 });
      }
    });
    F.later(secs, () => { if (F.ok()) for (const q of spots) { const g = place(q); F.fx('smoke', at(g.x, g.y + 0.7, g.z), { n: 6, color: C }); } });
    return secs + 0.04;
  }

  // ───────── 폭독장: 쌓인 중독이 적마다 펑펑 터져요 ─────────
  function blast(f, n, p) {
    const C = n.c || TOXIC, me = F.me; me.fig.play('palm', { wind: 0.2, hold: 0.18 }); F.snd('palm', { gain: 0.9 });
    const d = Math.min(1.2, Math.max(0, F.gapOf(f, me) - 1.2)); if (d > 0) F.shove(me, Math.sin(me.yaw) * d, Math.cos(me.yaw) * d);
    F.later(0.2, () => {
      if (!F.ok()) return; const m = F.me, list = F.around(n.wide, 99, F.gapOf(f, m) < n.wide + 0.6 ? f : null);
      ringAt(m.x, low(), m.z, C, n.wide * 2.1, 0.5); F.fx('cloud', at(m.x, m.y + 0.06, m.z), { r: n.wide * 0.9, secs: 1.1, color: C }); F.snd('poison', { gain: 0.6, rate: 1.1 }); F.shake(0.022);
      const gap = Math.min(0.055, 0.5 / Math.max(1, list.length)); // 가까운 적부터 차례로. 많아도 반 초 안에 다 터져요
      list.forEach((o, i) => F.later(i * gap, () => {
        if (!F.ok() || !live(o)) return; const psn = Math.min(o.psn || 0, 40), full = psn / 40, q = F.roll(n.k * p * (1 + n.more * psn)), foot = at(o.x, o.y + 0.08, o.z); o.psn = Math.floor((o.psn || 0) / 2);
        if (i < 14) F.fx('splash', foot, { color: C, size: 1.6 + 2 * full, secs: 0.45 }); F.fx('impact', mid(o), { color: C, size: 1.6 + 1.8 * full });
        if (i < 8) { ringAt(foot.x, foot.y, foot.z, C, 2 + 2.4 * full, 0.36); F.fx('smoke', mid(o, 0.5), { n: 6 + Math.round(8 * full), color: C }); }
        if (i < 6) F.snd('boom', { gain: 0.5 - i * 0.05, rate: 1.35 + i * 0.08 }); if (psn > 8 && i < 4) F.shake(0.012 + 0.014 * full);
        F.strike(o, q, { main: i === 0, big: i === 0 || psn > 12, quiet: i > 0, color: C, tox: n.tox });
      }));
    });
    return 0.5;
  }

  // ───────── 파공비도: 길 위의 적을 모두 꿰뚫어요 ─────────
  function lance(f, n, p) {
    const C = n.c || GOLD, gap = 0.17, fly = 0.2; F.snd('draw', { gain: 0.5, rate: 1.3 });
    for (let i = 0; i < n.hits; i++) {
      F.later(i * gap, () => { if (F.ok()) F.me.fig.play('throw', { wind: 0.1, hold: 0.05 }); });
      F.later(0.1 + i * gap, () => {
        if (!F.ok()) return; const me = F.me, o = F.keep(f, n.r + 1), yaw = o ? F.toward(me, o) : me.yaw, sx = Math.sin(yaw), cz = Math.cos(yaw), x = me.x, y = me.y, z = me.z, end = i === n.hits - 1, cut = new Set(); me.yaw = yaw;
        F.fx('lance', at(x + sx * 0.4, y + 1, z + cz * 0.4), at(x + sx * n.long, y + 0.9, z + cz * n.long), { secs: fly, color: C, size: n.wide * (end ? 1.25 : 1) });
        ringAt(x + sx * 0.7, y + 0.08, z + cz * 0.7, C, 2.4, 0.26); F.fx('dust', at(x + sx, y + 0.05, z + cz), { n: 6, size: 0.8 });
        F.snd('throw', { gain: 0.75, rate: 0.8 }); F.snd('swingBig', { gain: 0.4, rate: 1.25 }); F.shake(end ? 0.026 : 0.014); F.shove(me, -sx * 0.12, -cz * 0.12);
        const sweep = (head) => {
          for (const e of F.foes.slice()) {
            if (!live(e) || cut.has(e)) continue; const dx = e.x - x, dz = e.z - z, along = dx * sx + dz * cz; if (along < -0.3 || along > head + 0.4 || Math.abs(dx * cz - dz * sx) > n.wide * 0.5 + 0.35) continue;
            const first = !cut.size; cut.add(e); if (cut.size < 7) F.fx('impact', mid(e), { color: C, size: first ? 2.2 : 1.6 });
            F.strike(e, F.roll(n.k * p), { main: first, big: first, quiet: cut.size > 2, clip: F.flip(i), color: C }); if (e.alive && !e.boss) F.shove(e, sx * 0.45, cz * 0.45);
          }
        };
        F.run(fly, (t) => { if (F.ok()) sweep(n.long * Math.min(1, t / fly)); }, () => { if (F.ok()) sweep(n.long); });
      });
    }
    return 0.24 + n.hits * gap;
  }

  // ───────── 하늘에서 쏟아져요. skin이 sword면 검, knife면 큰 단검, end가 있으면 마지막에 거대한 표창 ─────────
  function rain(f, n, p) {
    const C = n.c || (n.tox ? TOXIC : GOLD), wet = new Set(), skin = n.skin || '', sword = skin === 'sword', gap = skin ? Math.min(0.045, 1.35 / n.hits) : 0.045, me = F.me;
    me.fig.play('cheer', { wind: 0.18, hold: 0.5 }); F.snd('swingBig', { gain: 0.7, rate: 1.3 }); ringAt(me.x, low(), me.z, C, n.wide * 2, 0.9);
    if (skin) { F.fx('vortex', at(me.x, me.y + 0.05, me.z), { r: n.wide * 0.8, secs: 0.7, color: C, turns: 1.5 }); F.snd('whirl', { gain: 0.5 }); }
    if (sword) F.later(0.3, () => { if (F.ok()) F.fx('pool', at(F.me.x, F.me.y + 0.04, F.me.z), { kind: 'swords', r: n.wide * 0.8, n: 10, secs: n.hits * gap + 0.8, color: C }); }); // 둘레에 꽂혀 남는 검
    for (let i = 0; i < n.hits; i++) F.later(0.2 + i * gap, () => {
      if (!F.ok()) return; const m = F.me;
      if (!skin || i % 3 === 0) { // 빈 땅에 꽂히는 것
        const g = F.point(rnd(TAU), rnd(n.wide)); if (skin) g.y = F.ground(g.x, g.z);
        if (!skin) { F.fx('dart', at(g.x + 0.3, g.y + 3.6, g.z), g, { secs: 0.2, color: C }); if (n.tox && i % 3 === 0) F.later(0.2, () => F.fx('splash', g, { color: C, size: 0.9 })); }
        else { F.fx(sword ? 'sword' : 'dart', at(g.x + 0.7, g.y + 5.5, g.z - 0.3), g, { secs: 0.18, color: C, size: sword ? 1.35 : 2.6 }); if (i % 6 === 0) F.later(0.18, () => F.fx('dust', at(g.x, g.y + 0.05, g.z), { n: 4, size: 0.7 })); }
      }
      const list = F.foes.filter((e) => live(e) && F.gapOf(e, m) < n.wide), o = list.length ? pick(list) : null; if (!o) return; const tox = n.tox && !wet.has(o) ? n.tox : 0; wet.add(o);
      if (!skin) F.knife(o, F.roll(n.k * p), { main: i % 2 === 0, quiet: i % 3 > 0, color: C, from: at(o.x + rnd(-0.6, 0.6), o.y + 3.5, o.z + rnd(-0.6, 0.6)), tox });
      else {
        F.knife(o, F.roll(n.k * p), { main: i % 4 === 0, quiet: i % 3 > 0, blade: sword, size: sword ? 1.35 : 2.6, color: C, from: at(o.x + rnd(0.3, 1), o.y + 5.5, o.z + rnd(-0.8, 0.2)), tox });
        if (i % 4 === 1) F.later(0.16, () => { if (live(o)) F.fx('impact', mid(o), { color: C, size: 1.5 }); });
        if (i % 5 === 0) F.snd('throw', { gain: 0.3, rate: rnd(1.1, 1.3) });
      }
      if (i % 6 === 5) F.shake(0.012);
    });
    const over = 0.2 + n.hits * gap; if (!n.end) return over + 0.1;
    F.later(over - 0.25, () => { // 마지막 한 방. 가장 가까운 무리 위로 떨어져요
      if (!F.ok()) return; const m = F.me, o = F.keep(f, n.wide), g = o ? at(o.x, o.y, o.z) : at(m.x, m.y, m.z), secs = 0.5; m.fig.play('overhead', { wind: secs, hold: 0.25 }); F.beam(C, 0.7, 1);
      ringAt(g.x, g.y + 0.08, g.z, C, n.wide * 1.2, secs); F.fx('giant', g, { kind: 'wheel', size: 5, secs, stay: 0.6, color: C }); F.snd('whirl', { gain: 0.7, rate: 0.7 });
      F.later(secs, () => {
        if (!F.ok()) return; F.snd('boom', { gain: 0.95 }); F.snd('quake', { gain: 0.6 }); F.shake(0.05); F.slow(0.35, 0.12); ringAt(g.x, g.y + 0.1, g.z, C, n.wide * 2.2, 0.6); F.fx('burst', at(g.x, g.y + 0.05, g.z), { color: C, size: 4.5 });
        F.area(n.wide * 0.8, n.k * p, { at: g, color: C, big: true });
      });
    });
    return over + 0.45;
  }

  // ───────── 독 안개. 힘이 빠지면 때리는 피해가 줄어요 ─────────
  function mist(f, n, p) {
    const C = n.c || FOG, R = n.c || TOXIC; F.me.fig.play('spin', { wind: 0.2 }); F.snd('poison', { gain: 0.8 });
    F.later(0.2, () => {
      if (!F.ok()) return; const me = F.me; F.fx('cloud', at(me.x, me.y + 0.06, me.z), { r: n.wide, secs: 1.8 + F.job * 0.5, color: C }); ringAt(me.x, low(), me.z, R, n.wide * 2, 0.7);
      for (let i = 0; i < 10; i++) { const g = F.point((i / 10) * TAU, n.wide * (i % 2 ? 0.8 : 0.45)); g.y = me.y + 0.5; F.fx('smoke', g, { n: 5, color: C }); }
      if (n.c) { // 높은 단계는 바닥에 독 웅덩이가 남고 안에서 독이 솟아요
        F.fx('pool', at(me.x, me.y + 0.04, me.z), { kind: 'venom', r: n.wide * 0.85, n: 8, secs: 2.6, color: C }); F.fx('vortex', at(me.x, me.y + 0.05, me.z), { r: n.wide, secs: 0.8, color: C, turns: 1.6 }); F.shake(0.022); F.snd('boom', { gain: 0.45, rate: 1.3 });
        for (let i = 0; i < 6; i++) F.later(0.08 + i * 0.09, () => { if (!F.ok()) return; const g = F.point(i * 2.4, n.wide * (0.3 + 0.1 * i)); g.y = F.ground(g.x, g.z) + 0.05; F.fx('splash', g, { color: C, size: 1.8, secs: 0.45 }); });
      }
      F.area(n.wide, n.k * p, { tox: n.tox, color: R }); if (n.cut) for (const o of F.around(n.wide)) { o.weak = n.secs; o.weakK = n.cut; }
    });
    return 0.5;
  }

  // ───────── 침: 맞은 적은 굳고, 한동안 더 아파해요 ─────────
  function point(f, n, p) {
    const C = n.c || '#fff0a8'; F.me.fig.play('throw', { wind: 0.12, hold: 0.14 }); F.snd('cue', { gain: 0.5, rate: 1.4 }); if (n.c) ringAt(F.me.x, low(), F.me.z, C, 3.4, 0.45);
    F.later(0.12, () => {
      if (!F.ok()) return; const list = F.around(n.r + 0.6, n.hits, f);
      list.forEach((o, i) => F.knife(o, F.roll(n.k * p), { main: !n.c || i === 0, big: true, quiet: i > 2, color: C, size: n.c ? 1.7 : 1, star: !n.c, stun: n.stun, open: n.secs, openK: n.more }));
      if (n.c) F.later(0.15, () => { // 침을 맞은 적끼리 빛줄기로 이어져요
        if (!F.ok()) return; F.snd('zap', { gain: 0.4, rate: 0.85 }); let a = null;
        for (const o of list) { if (!live(o)) continue; const b = mid(o); if (a) F.fx('bolt', a, b, { secs: 0.3, color: C, width: 0.8 }); F.fx('impact', b, { color: C, size: 2 }); ringAt(o.x, o.y + 0.08, o.z, C, 1.8, 0.4); a = b; }
      });
    });
    return 0.4;
  }

  return { blink, bounce, clone, blast, lance, rain, mist, point };
}
