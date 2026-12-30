// 스킬 동작 셋째 묶음: 돌진, 끌어모으기, 강화, 폭탄, 뱀 부리기, 기운 빨아들이기, 약화, 심검, 등 뒤 찌르기. 셋째 칸(E)의 스킬들이에요.
// F는 field.js가 건네주는 것들이에요. 저마다 (노린 적, mu.js의 숫자, 세기)를 받아 동작이 걸리는 초를 돌려줘요.
const GOLD = '#ffe08a', TOXIC = '#9ad05f';
const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
const at = (x, y, z) => ({ x, y, z });
const live = (o) => o && o.alive && !(o.drop > 0);

export function makeActsC(F) {
  const low = () => F.me.y + 0.08;
  const mid = (o, k = 0.6) => at(o.x, o.y + o.fig.height * k, o.z);
  const ringAt = (x, y, z, color, size, secs) => F.fx('ring', at(x, y, z), { color, size, secs, flat: true });
  const rank = (o) => (o.boss ? 1e15 : 0) + o.hp;
  const top = (f, r) => { let best = live(f) ? f : null; for (const o of F.around(r, 40)) if (live(o) && (!best || rank(o) > rank(best))) best = o; return best; }; // 곁에서 가장 센 적

  // ───────── 돌진: 앞으로 내달리며 지나간 적을 모두 베어요. hits가 있으면 여러 번. tox면 지나간 길에 독이 남아요 ─────────
  function dash(f, n, p) {
    const C = n.c || (n.tox ? TOXIC : '#bfe4ff'), N = n.hits || 1, gap = 0.32, secs = 0.2;
    for (let i = 0; i < N; i++) F.later(0.06 + i * gap, () => {
      if (!F.ok()) return; const me = F.me, o = F.keep(f, n.r + 2), a = o ? F.toward(me, o) + (i ? rnd(-0.25, 0.25) : 0) : me.yaw, sx = Math.sin(a), sz = Math.cos(a), cut = new Set(), x0 = me.x, y0 = me.y, z0 = me.z;
      me.yaw = a; me.fig.play(n.tox ? 'spin' : i % 2 ? 'slashL' : 'thrust', { wind: 0.05, hold: 0.14 }); F.snd('swingBig', { gain: 0.75, rate: 1.1 + i * 0.08 }); F.fx('dust', at(x0, y0 + 0.05, z0), { n: 9, size: 0.9 });
      let left = n.long, mark = 0;
      F.run(secs, (t, dt) => {
        if (!F.ok()) return; const d = Math.min(left, (n.long / secs) * dt); left -= d; F.slide(me, sx * d, sz * d); me.ix = me.iz = 0;
        if (t >= mark) { mark += 0.05; F.fx('shade', at(me.x, me.y, me.z), a, { secs: 0.34, color: C }); }
        for (const q of F.foes.slice()) if (live(q) && !cut.has(q) && F.gapOf(q, me) < n.wide + 0.4) {
          cut.add(q); const m = cut.size; F.strike(q, F.roll(n.k * p), { main: m < 4, big: m === 1, clip: F.flip(m), color: C, tox: n.tox, quiet: m > 3 }); if (m < 7) F.fx('impact', mid(q), { color: C, size: 1.7 });
        }
      }, () => {
        if (!F.ok()) return; ringAt(me.x, low(), me.z, C, 2.6, 0.35); F.shake(0.02); if (Math.hypot(me.x - x0, me.z - z0) > 0.6) F.fx('bolt', at(x0, y0 + 0.8, z0), at(me.x, me.y + 0.8, me.z), { secs: 0.24, color: C, width: 1.6 });
        if (!n.tox) return; const spots = [0.15, 0.5, 0.85].map((k) => ({ x: x0 + (me.x - x0) * k, z: z0 + (me.z - z0) * k }));
        for (const s of spots) F.fx('pool', at(s.x, low(), s.z), { kind: 'venom', r: 1.3, n: 4, secs: 2.8, color: C });
        for (let t = 1; t < 6; t++) F.later(t * 0.5, () => { if (!F.ok()) return; for (const q of F.foes) if (live(q) && spots.some((s) => Math.hypot(q.x - s.x, q.z - s.z) < 1.7)) F.taint(q, 1); });
      });
    });
    return 0.1 + N * gap;
  }

  // ───────── 끌어모으기: 둘레의 적을 발밑으로 당겨 놓고 때려요. rope면 쇠사슬이 하나씩 낚아채요 ─────────
  function pull(f, n, p) {
    const me = F.me, C = n.c || (n.tox ? TOXIC : n.rope ? '#e6d3a0' : '#dff1ff'); me.fig.play('spin', { wind: 0.22, hold: 0.1 }); F.snd('whirl', { gain: 0.8 }); ringAt(me.x, low(), me.z, C, n.wide * 2, 0.5);
    if (!n.rope) F.fx('vortex', at(me.x, low(), me.z), { r: n.wide * 0.8, secs: 0.75, color: C, turns: 2 }); if (n.tox) F.fx('cloud', at(me.x, low(), me.z), { r: n.wide * 0.7, secs: 1, color: C });
    F.around(n.wide, 30, f).forEach((o, i) => {
      if (!live(o)) return; if (n.rope && i < 10) { F.fx('lance', mid(o), at(me.x, me.y + 0.9, me.z), { secs: 0.28, color: C, size: 0.8 }); if (i < 4) F.later(i * 0.05, () => F.snd('clang', { gain: 0.2, rate: 1.5 + i * 0.1 })); }
      const d = F.gapOf(o, me); if (o.boss || d < 1.6) return; const k = ((d - 1.35) / d) * (o.big ? 0.5 : 1); F.shove(o, (me.x - o.x) * k, (me.z - o.z) * k);
    });
    for (let i = 0; i < n.hits; i++) F.later(0.34 + i * 0.12, () => {
      if (!F.ok()) return; const end = i === n.hits - 1, a = i * 2.4; F.fx('slash', F.point(a, 1.1).setY(me.y + 0.9), { angle: a, size: 3, color: C, secs: 0.24, width: 1.2 }); F.snd(end ? 'swingBig' : 'swing', { gain: 0.6, rate: 1 + i * 0.06 });
      F.area(n.wide * (i ? 0.75 : 1), n.k * p, { color: C, tox: n.tox, stun: i ? 0 : n.stun, big: end, clip: F.flip(i) }); if (end) { F.shake(0.035); ringAt(me.x, low(), me.z, C, 4.4, 0.4); }
    });
    return 0.4 + n.hits * 0.12;
  }

  // ───────── 강화: 몇 초 동안 몸이 빛나며 세져요 ─────────
  function rage(f, n, p) {
    const me = F.me, C = n.c || (n.cut ? '#a6f05a' : n.darts ? GOLD : '#ffb35a'); me.fig.play('cheer', { wind: 0.16, hold: 0.35 }); F.snd('ult', { gain: 0.6, rate: 1.15 }); F.shake(0.03);
    F.fx('burst', at(me.x, low(), me.z), { color: C, size: 3.4, secs: 0.9 }); ringAt(me.x, low(), me.z, C, 4, 0.4); ringAt(me.x, low(), me.z, '#fff2cc', 6.5, 0.6); F.fx('spark', me.fig.chest, { n: 18, color: C, power: 1.3 });
    F.buff({ secs: n.secs, atk: (n.atk || 0) * p, haste: n.haste || 0, darts: n.darts || 0, cut: n.cut || 0, tox: n.tox || 0, color: C }); return 0.32;
  }

  // ───────── 폭탄: 던진 자리에서 터져 둘레를 날려요 ─────────
  function bomb(f, n, p) {
    const C = n.c || '#ff9a4a', N = n.hits || 1;
    for (let i = 0; i < N; i++) F.later(0.08 + i * 0.16, () => {
      const list = F.ok() ? F.around(n.r + 1, 8, f) : [], o = list[i % Math.max(1, list.length)]; if (!o) return; const me = F.me, x = o.x + (i ? rnd(-0.5, 0.5) : 0), z = o.z + (i ? rnd(-0.5, 0.5) : 0), y = o.y;
      me.fig.play('throw', { wind: 0.06 }); F.snd('throw', { gain: 0.6, rate: 0.8 }); F.fx('dart', me.fig.palm, at(x, y + 0.5, z), { secs: 0.26, color: C, size: 2.4 });
      F.later(0.26, () => {
        if (!F.ok()) return; F.fx('burst', at(x, y + 0.05, z), { color: C, size: n.wide, secs: 0.5 }); ringAt(x, y + 0.08, z, C, n.wide * 2.2, 0.4); F.fx('splash', at(x, y + 0.08, z), { color: '#ffcf7a', size: n.wide * 0.9, secs: 0.45 });
        F.fx('smoke', at(x, y + 0.6, z), { n: 9, color: '#6b5a4a' }); F.fx('spark', at(x, y + 0.7, z), { n: 13, color: '#ffd27a', power: 1.4 }); F.snd('boom', { gain: N > 1 ? 0.5 : 0.8, rate: rnd(1, 1.2) }); F.shake(N > 1 ? 0.02 : 0.035); F.area(n.wide, n.k * p, { at: { x, z }, big: true, color: C });
      });
    });
    return 0.2 + N * 0.16;
  }

  // ───────── 소환: 독사 한 마리가 몇 초 동안 적 사이를 옮겨 다니며 물어요 ─────────
  function pet(f, n, p) {
    const C = n.c || TOXIC, gap = n.secs / n.hits, m0 = F.me; let from = null, last = null; m0.fig.play('palm', { wind: 0.12, hold: 0.15 }); F.snd('poison', { gain: 0.7 }); ringAt(m0.x, low(), m0.z, C, 3, 0.4); F.fx('splash', at(m0.x, low(), m0.z), { color: C, size: 1.6, secs: 0.4 });
    for (let i = 0; i < n.hits; i++) F.later(0.16 + i * gap, () => {
      if (!F.ok()) return; const me = F.me, A = from || at(me.x, me.y + 0.5, me.z), list = F.around(n.r + 1, 12).filter(live), o = list.find((q) => q !== last && q.boss) || list.find((q) => q !== last) || list[0];
      if (!o) { const a = i * 1.9; from = at(me.x + Math.sin(a) * 1.3, me.y + 0.4, me.z + Math.cos(a) * 1.3); F.fx('snake', A, from, { secs: 0.36, color: C, size: 1.5 }); return; } // 물 적이 없으면 주인공 곁을 맴돌아요
      const B = mid(o, 0.5); from = B; last = o; F.fx('snake', A, B, { secs: 0.26, color: C, size: 1.8 });
      F.later(0.26, () => { if (!F.ok() || !live(o)) return; F.strike(o, F.roll(n.k * p), { main: true, tox: n.tox, color: C }); F.fx('impact', B, { color: C, size: 1.6 }); F.snd('poison', { gain: 0.35, rate: 1.3 }); });
    });
    return 0.35;
  }

  // ───────── 회복: 둘레의 적에게서 기운을 빨아들여 체력을 채워요 ─────────
  function drain(f, n, p) {
    const C = n.c || '#ff8ab0', me = F.me; me.fig.play('palm', { wind: 0.14, hold: 0.4 }); F.snd('whirl', { gain: 0.6, rate: 0.8 }); ringAt(me.x, low(), me.z, C, n.wide * 2, 0.5); F.fx('vortex', at(me.x, low(), me.z), { r: n.wide * 0.7, secs: 0.6, color: C, turns: 1.5 });
    F.later(0.16, () => { if (!F.ok()) return; for (const o of F.around(n.wide, 12, f)) if (live(o)) F.fx('flow', mid(o), me.fig.chest, { n: 12, color: C, secs: 0.55 }); F.area(n.wide, n.k * p, { color: C, big: true }); });
    F.later(0.62, () => { if (F.ok()) F.mend(n.heal, C); }); return 0.5;
  }

  // ───────── 약화: 보이지 않는 독이 퍼져 맞는 피해가 커져요 ─────────
  function curse(f, n, p) {
    const C = n.c || '#c79bf0', me = F.me; me.fig.play('cheer', { wind: 0.14, hold: 0.3 }); F.snd('poison', { gain: 0.8, rate: 0.8 }); F.fx('cloud', at(me.x, low(), me.z), { r: n.wide * 0.75, secs: 1.3, color: C }); ringAt(me.x, low(), me.z, C, n.wide * 2, 0.6);
    F.later(0.18, () => { if (!F.ok()) return; F.shake(0.03); F.snd('boom', { gain: 0.4, rate: 0.8 }); F.area(n.wide, n.k * p, { tox: n.tox, open: n.secs, openK: n.more, color: C, big: true }); for (const o of F.around(n.wide, 10)) if (live(o)) F.fx('smoke', mid(o), { n: 4, color: C }); });
    return 0.45;
  }

  // ───────── 일격: 가장 센 적 하나를 보이지 않는 검으로 베어요 ─────────
  function mind(f, n, p) {
    const C = n.c || '#fff0b0', o = top(f, n.r + 1); if (!o) return 0.1; const me = F.me; me.yaw = F.toward(me, o); me.fig.play('draw', { wind: 0.3, hold: 0.25 }); F.snd('draw', { gain: 0.9 }); F.slow(0.4, 0.25); ringAt(o.x, o.y + 0.08, o.z, C, 4.5, 0.4);
    for (let i = 0; i < 6; i++) F.later(0.3 + i * 0.035, () => { if (!F.ok()) return; F.fx('slash', at(o.x, o.y + o.fig.height * rnd(0.35, 0.75), o.z), { angle: i * 1.05 + rnd(-0.2, 0.2), size: 3.6, color: C, secs: 0.3, width: 1.5 }); if (i % 2 === 0) F.snd('swing', { gain: 0.5, rate: 1.3 + i * 0.05 }); });
    F.later(0.52, () => {
      if (!F.ok() || !live(o)) return; const x = o.x, z = o.z; F.fx('impact', mid(o), { color: C, size: 3.4 }); F.fx('spark', mid(o), { n: 18, color: C, power: 1.5 }); F.shake(0.05); F.strike(o, F.roll(n.k * p), { main: true, big: true, color: C });
      for (const q of F.foes.slice()) if (q !== o && live(q) && Math.hypot(q.x - x, q.z - z) < 3) F.strike(q, F.roll(n.k * n.more * p), { quiet: true, color: C });
    });
    return 0.6;
  }

  // ───────── 암살: 가장 센 적의 등 뒤로 돌아가 찔러요 ─────────
  function stab(f, n, p) {
    const C = n.c || '#b89cff', o = top(f, n.r + 1); if (!o) return 0.1; F.snd('swing', { gain: 0.5, rate: 0.7 });
    F.later(0.08, () => {
      if (!F.ok() || !live(o)) return; const me = F.me, a = F.toward(me, o), r = o.boss ? 1.4 : 1.05, x0 = me.x, y0 = me.y, z0 = me.z; F.fx('shade', at(x0, y0, z0), me.yaw, { secs: 0.7, color: C }); F.fx('smoke', at(x0, y0 + 0.7, z0), { n: 10, color: '#4a3f5a' });
      for (const s of [1, -1]) { const x = o.x + Math.sin(a) * r * s, z = o.z + Math.cos(a) * r * s; if (F.blocked(x, z) || !F.clearTo(x, z)) continue; me.x = x; me.z = z; me.y = F.ground(x, z); me.ix = me.iz = 0; me.v = 0; break; }
      me.yaw = F.toward(me, o); me.fig.play('thrust', { wind: 0.1, hold: 0.2 }); F.fx('smoke', at(me.x, me.y + 0.7, me.z), { n: 8, color: '#4a3f5a' });
      F.later(0.1, () => { if (!F.ok() || !live(o)) return; F.fx('impact', mid(o), { color: C, size: 3 }); F.fx('slash', mid(o), { angle: 0.4, size: 3.4, color: C, secs: 0.3, width: 1.5 }); F.fx('slash', mid(o), { angle: 2.7, size: 3.4, color: C, secs: 0.34, width: 1.5 }); F.shake(0.04); F.strike(o, F.roll(n.k * p), { main: true, big: true, color: C, open: n.secs, openK: n.more }); });
    });
    return 0.42;
  }

  return { dash, pull, rage, bomb, pet, drain, curse, mind, stab };
}
