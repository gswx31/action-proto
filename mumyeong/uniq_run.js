// 고유 무기의 힘을 보여 주고 때리는 곳. 스킬 파일(acts_a, b, c)의 동작을 빌려 쓰되 주인공의 몸은 움직이지 않아요. 여기서 낸 피해로는 다른 특수 효과가 또 터지지 않아요(zap).
// fire(u, f, k): u는 uniq.js의 UNIQ 하나, f는 노린 적(쓰러진 자리여도 돼요), k는 등급의 배수예요
import { makeActsA } from './acts_a.js';
import { makeActsB } from './acts_b.js';
import { makeActsC } from './acts_c.js';
const TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a), at = (x, y, z) => ({ x, y, z }), live = (o) => o && o.alive && !(o.drop > 0);

export function makeUniq(F) {
  // 주인공의 그림자: 자리는 주인공 그대로이고, 움직이라거나 몸짓을 하라는 말은 흘려들어요
  const still = { play() {}, squash() {}, get root() { return F.me.fig.root; }, get chest() { return F.me.fig.chest; }, get palm() { return F.me.fig.palm; }, get height() { return F.me.fig.height; } };
  const ghost = { fig: still, get x() { return F.me.x; }, set x(v) {}, get y() { return F.me.y; }, set y(v) {}, get z() { return F.me.z; }, set z(v) {}, get yaw() { return F.me.yaw; }, set yaw(v) {}, get ix() { return 0; }, set ix(v) {}, get iz() { return 0; }, set iz(v) {}, get v() { return 0; }, set v(v) {} };
  const own = (value) => ({ value }), quiet = (o) => ({ ...o, zap: true });
  const U = Object.create(F, {
    me: { get: () => ghost }, slow: own(() => {}), shake: own((k) => F.shake(k * 0.5)), beam: own((c, s, k = 1) => F.beam(c, s, k * 0.7)), snd: own((n, o) => F.snd(n, { ...o, gain: ((o && o.gain) || 1) * 0.6 })),
    strike: own((f, q, o) => F.strike(f, q, quiet(o))), knife: own((f, q, o) => F.knife(f, q, quiet(o))), area: own((r, k, o) => F.area(r, k, quiet(o))),
  });
  const ACT = { ...makeActsA(U), ...makeActsB(U), ...makeActsC(U) };
  const GUARD = makeActsA(Object.create(U, { snd: own((n, o) => U.snd(n, { ...o, gain: ((o && o.gain) || 1) * 0.35 })) })); // 내공 이기어검이 쓰는 것. 고유 무기의 도는 칼과 서로 걷어 내지 않게 따로 둬요
  const mid = (o, k = 0.6) => at(o.x, o.y + o.fig.height * k, o.z), foot = (o) => at(o.x, o.y + 0.07, o.z), here = (up = 0.07) => at(ghost.x, ghost.y + up, ghost.z);
  const ring = (p, c, size, secs = 0.4) => U.fx('ring', p, { color: c, size, secs, flat: true });
  const each = (c, r, fn) => { for (const o of F.foes) if (live(o) && Math.hypot(o.x - c.x, o.z - c.z) < r) fn(o); };
  // 맞은 적에게 얹는 덤: 불, 추위. 기절과 받는 피해와 중독은 때릴 때 같이 넘겨요
  const more = (u, k, c, r) => { if (u.cold) each(c, r, (o) => { o.cold = Math.max(o.cold || 0, u.cold); }); if (u.burn) each(c, r, (o) => { o.burn = u.burn; o.burnQ = F.stat.atk * k * 0.08; }); };
  const opt = (u, o) => ({ color: u.c, tox: u.tox, stun: u.stun, ...(u.open ? { open: 4, openK: u.open } : {}), ...o });
  const area = (u, k, c, r = u.r, o) => { U.area(r, k, opt(u, { at: c, big: true, ...o })); more(u, k, c, r); };
  const burst = (u, k, c, r = u.r) => { ring(c, u.c, r * 2.1); U.fx('burst', c, { color: u.c, size: r, secs: 0.5 }); U.fx('splash', c, { color: u.c, size: r * 0.9, secs: 0.45 }); U.snd('boom', { gain: 0.6, rate: rnd(1.1, 1.3) }); U.shake(0.02); area(u, k, c, r); };
  const near = (f, r) => (live(f) ? f : F.keep(f, r)); // 노린 적이 쓰러졌으면 곁의 다른 적
  function fall(u, k, f, kind, tall) { // 하늘에서 큰 것이 떨어져요
    const c = foot(f); ring(c, u.c, u.r * 2, 0.5); U.fx('giant', c, { kind, size: tall, secs: 0.42, stay: 0.4, color: u.c });
    U.later(0.42, () => { if (!U.ok()) return; U.fx('dust', c, { n: 12, size: 1.6 }); U.fx('impact', at(c.x, c.y + 0.8, c.z), { color: u.c, size: 2.8 }); ring(c, u.c, u.r * 2.3); U.snd('boom', { gain: 0.9, rate: 1.05 }); U.shake(0.04); area(u, k, c); });
  }
  const RUN = {
    boom: (u, f, k) => { burst(u, k, foot(f)); if (u.coin) { F.addCoin(u.coin); U.fx('coins', mid(f), F.me.fig.chest, { n: 6 }); } },
    fire: (u, f, k) => { burst(u, k, foot(f)); U.fx('spark', mid(f), { n: 16, color: u.c, power: 1.2 }); },
    ice: (u, f, k) => { burst(u, k, foot(f)); U.fx('impact', mid(f), { color: '#ffffff', size: 2.2 }); },
    venom: (u, f, k) => { burst(u, k, foot(f)); U.fx('cloud', foot(f), { r: u.r, secs: 1, color: u.c }); },
    palm: (u, f, k) => { const c = foot(f); U.fx('smoke', mid(f), { n: 12, color: u.c }); U.snd('palm', { gain: 0.9 }); burst(u, k, c); each(c, u.r, (o) => { if (!o.boss) { const a = F.toward(F.me, o); F.shove(o, Math.sin(a) * 0.8, Math.cos(a) * 0.8); } }); },
    petal: (u, f, k) => { U.fx('petals', here(0.9), { n: 16, r: u.r, secs: 0.9, color: u.c }); ring(here(), u.c, u.r * 1.8, 0.5); U.snd('whirl', { gain: 0.5 }); for (let i = 0; i < u.hits; i++) U.later(0.08 + i * 0.14, () => { if (U.ok()) area(u, k, here(), u.r, { clip: F.flip(i), big: i === u.hits - 1 }); }); },
    spike: (u, f, k) => { F.around(u.r, u.hits, live(f) ? f : null).forEach((o, i) => U.later(i * 0.07, () => { if (!U.ok() || !live(o)) return; U.fx('lance', at(o.x, o.y - 0.4, o.z), at(o.x, o.y + 2.3, o.z), { secs: 0.12, color: u.c, size: 1.3 }); U.fx('dust', foot(o), { n: 6, size: 0.9 }); ring(foot(o), u.c, 1.8); if (i < 3) U.snd('hit', { gain: 0.5, rate: 0.8 }); U.strike(o, F.roll(k), opt(u, { main: true, big: true })); })); },
    claw: (u, f, k) => { const o = near(f, 5); if (!o) return; const a = rnd(-0.3, 0.3); U.snd('roar', { gain: 0.3, rate: 1.5 }); for (let i = 0; i < u.hits; i++) U.later(i * 0.06, () => { if (!U.ok()) return; const p = mid(o, 0.35 + i * 0.22); U.fx('slash', p, { angle: a + 0.7, size: 3.6, color: u.c, secs: 0.28, width: 1.5 }); if (i === 1) U.fx('impact', p, { color: u.c, size: 2 }); area(u, k, foot(o), u.r, { big: i === u.hits - 1 }); }); },
    cuts: (u, f, k) => { let o = near(f, u.r); if (!o) return; U.snd('draw', { gain: 0.7, rate: 1.2 }); for (let i = 0; i < u.hits; i++) U.later(0.05 + i * 0.04, () => { o = near(o, u.r); if (!U.ok() || !o) return; U.fx('slash', mid(o, rnd(0.3, 0.8)), { angle: rnd(0, TAU), size: 3, color: u.c, secs: 0.22, width: 1.3 }); U.strike(o, F.roll(k), opt(u, { quiet: i % 3 > 0, big: i === u.hits - 1 })); }); },
    echo: (u, f, k) => { U.fx('shade', at(ghost.x, ghost.y, ghost.z), ghost.yaw, { secs: 0.4, color: u.c }); U.later(0.1, () => { const o = near(f, u.r); if (!U.ok() || !o) return; U.fx('slash', mid(o), { angle: rnd(0, TAU), size: 2.8, color: u.c, secs: 0.24, width: 1.3 }); U.strike(o, F.roll(k), opt(u, { main: true })); }); },
    wolf: (u, f, k) => { const list = F.around(u.r, u.hits, live(f) ? f : null); if (!list.length) return; U.snd('roar', { gain: 0.35, rate: 1.4 }); for (let i = 0; i < u.hits; i++) { const o = list[i % list.length], a = ghost.yaw + (i % 2 ? 2.2 : -2.2), p = at(ghost.x + Math.sin(a) * 1.6, ghost.y + 0.5, ghost.z + Math.cos(a) * 1.6); U.later(i * 0.12, () => { if (!U.ok() || !live(o)) return; const q = mid(o, 0.5); U.fx('smoke', p, { n: 6, color: '#4a3a44' }); U.fx('flow', p, q, { n: 10, color: u.c, secs: 0.2 }); U.fx('lance', p, q, { secs: 0.16, color: u.c, size: 0.9 }); U.later(0.16, () => { if (!U.ok() || !live(o)) return; for (const s of [-0.35, 0, 0.35]) U.fx('slash', mid(o, 0.55 + s * 0.5), { angle: 0.8, size: 2.4, color: u.c, secs: 0.24 }); U.strike(o, F.roll(k), opt(u, { main: true, big: true })); }); }); } },
    wave: (u, f, k) => { const o = near(f, u.r), yaw = o ? F.toward(ghost, o) : ghost.yaw, x = ghost.x, y = ghost.y + 0.8, z = ghost.z, sx = Math.sin(yaw), cz = Math.cos(yaw), cut = new Set(); U.snd('swingBig', { gain: 0.6, rate: 1.15 }); U.fx('crescent', at(x, y, z), yaw, { long: u.r, secs: 0.36, color: u.c, size: 2.8 }); U.run(0.34, (t) => { if (!U.ok()) return; const h = u.r * Math.min(1, t / 0.3); each(at(x + sx * h, 0, z + cz * h), 1.8, (e) => { if (!cut.has(e)) { cut.add(e); U.strike(e, F.roll(k), opt(u, { main: cut.size < 3, big: cut.size === 1 })); } }); }); },
    lance: (u, f, k) => ACT.lance(near(f, u.r), { k, hits: 1, r: u.r, long: u.r, wide: 1.5, c: u.c }, 1),
    waves: (u, f, k) => ACT.nova(f, { k, hits: u.hits, count: 8, r: u.r, wide: u.r, skin: 'moon', c: u.c, tox: u.tox }, 1),
    needles: (u, f, k) => ACT.nova(f, { k, hits: u.hits, count: 16, r: u.r, wide: u.r, skin: 'needle', c: u.c, tox: u.tox }, 1),
    snake: (u, f, k) => ACT.bounce(near(f, u.r), { k, hits: u.hits, r: u.r, skin: 'snake', c: u.c, tox: u.tox }, 1),
    knives: (u, f, k) => ACT.bounce(near(f, u.r), { k, hits: u.hits, r: u.r, skin: 'knife', c: u.c }, 1),
    pillars: (u, f, k) => { const o = near(f, u.r), yaw = o ? F.toward(ghost, o) : ghost.yaw, x = ghost.x, z = ghost.z, cut = new Set(); for (let i = 0; i < 5; i++) U.later(i * 0.08, () => { if (!U.ok()) return; const d = 1.4 + i * 1.35, px = x + Math.sin(yaw) * d, pz = z + Math.cos(yaw) * d, c = at(px, F.ground(px, pz) + 0.05, pz); U.fx('burst', c, { color: u.c, size: 1.9, secs: 0.5 }); U.fx('lance', at(px, c.y - 0.5, pz), at(px, c.y + 2.6, pz), { secs: 0.12, color: u.c, size: 1.6 }); if (i % 2 === 0) U.snd('hitBig', { gain: 0.45, rate: 1.3 }); each(c, 1.7, (e) => { if (!cut.has(e)) { cut.add(e); U.strike(e, F.roll(k), opt(u, { main: cut.size < 3, big: true })); if (u.cold) e.cold = Math.max(e.cold || 0, u.cold); } }); }); },
    quake: (u, f, k) => { const c = here(); U.snd('quake', { gain: 0.8 }); U.shake(0.05); U.fx('dust', c, { n: 16, size: 1.8 }); ring(c, u.c, u.r * 1.2, 0.3); ring(c, u.c, u.r * 2.1, 0.5); area(u, k, c); },
    roar: (u, f, k) => { const c = here(); U.snd('roar', { gain: 1 }); U.shake(0.03); for (let i = 0; i < 3; i++) U.later(i * 0.09, () => ring(here(0.4 + i * 0.3), u.c, u.r * (1.2 + i * 0.4), 0.5)); area(u, k, c); },
    crack: (u, f, k) => { const o = near(f, 5); if (!o) return; const c = foot(o); U.snd('crack', { gain: 0.9 }); U.fx('impact', mid(o), { color: u.c, size: 3.2 }); U.fx('spark', mid(o), { n: 14, color: u.c, power: 1.3 }); ring(c, u.c, u.r * 2); area(u, k, c); },
    snow: (u, f, k) => { U.fx('vortex', here(), { r: u.r, secs: 0.9, color: u.c, turns: 2 }); U.fx('cloud', here(), { r: u.r * 0.9, secs: 1.2, color: u.c }); U.snd('whirl', { gain: 0.7, rate: 0.8 }); for (let i = 0; i < u.hits; i++) U.later(0.12 + i * 0.22, () => { if (U.ok()) area(u, k, here(), u.r, { big: false }); }); },
    storm: (u, f, k) => { const c = foot(f); U.snd('whirl', { gain: 0.8 }); for (let i = 0; i < u.hits; i++) U.later(i * 0.25, () => { if (!U.ok()) return; const o = F.closest(8); if (o) { c.x += (o.x - c.x) * 0.5; c.z += (o.z - c.z) * 0.5; c.y = o.y + 0.07; } U.fx('vortex', c, { r: u.r, secs: 0.45, color: u.c, turns: 1.6 }); if (i % 2 === 0) U.fx('dust', c, { n: 6, size: 1.1 }); area(u, k, { ...c }, u.r, { big: false }); }); },
    whirl: (u, f, k) => ACT.pull(f, { k, hits: u.hits, wide: u.r, r: u.r, c: u.c }, 1),
    bomb: (u, f, k) => ACT.bomb(near(f, 7), { k, hits: u.hits, r: 7, wide: u.r, c: u.c }, 1),
    sword: (u, f, k) => fall(u, k, near(f, 6) || f, 'sword', 5.4), rock: (u, f, k) => fall(u, k, near(f, 6) || f, 'orb', 3.4), wheel: (u, f, k) => fall(u, k, near(f, 6) || f, 'wheel', 4),
    arrows: (u, f, k) => ACT.rain(f, { k, hits: u.hits, r: u.r, wide: u.r, c: u.c }, 1), swords: (u, f, k) => ACT.rain(f, { k, hits: u.hits, r: u.r, wide: u.r, skin: 'sword', c: u.c }, 1),
    dragon: (u, f, k) => ACT.dragon(near(f, u.r), { k, hits: u.hits, r: 7, long: u.r, wide: 2.4, skin: 'dragon', c: u.c, tox: u.tox }, 1), disc: (u, f, k) => ACT.dragon(near(f, u.r), { k, hits: u.hits, r: 7, long: u.r, wide: 2, skin: 'wheel', c: u.c }, 1),
    bolt: (u, f, k) => { // 적에서 적으로 튀어요. 혼자면 하늘에서 떨어져요
      const seen = new Set(); let a = null, b = near(f, 6); U.snd('zap', { gain: 0.9 });
      for (let i = 0; i < u.hits && b; i++) { const from = a, to = b; seen.add(to); U.later(0.05 * i, () => { if (!U.ok() || !live(to)) return; U.fx('bolt', from ? mid(from) : at(to.x, to.y + 6, to.z), mid(to), { color: u.c, secs: 0.24, width: 1.5 }); U.fx('impact', mid(to), { color: u.c, size: 1.6 }); U.strike(to, F.roll(k), opt(u, { main: i === 0, quiet: i > 1 })); }); a = b; b = null; let bd = u.r; for (const e of F.foes) if (live(e) && !seen.has(e)) { const d = F.gapOf(e, a); if (d < bd) { bd = d; b = e; } } if (!b && seen.size === 1 && i < 2) b = a; }
    },
    doom: (u, f, k) => { U.beam(u.c, 0.9, 1); U.snd('ult', { gain: 0.8, rate: 0.9 }); F.slow(0.5, 0.15); F.around(u.r, 16).forEach((o, i) => U.later(0.12 + i * 0.035, () => { if (!U.ok() || !live(o)) return; U.fx('bolt', at(o.x + rnd(-0.6, 0.6), o.y + 8, o.z), foot(o), { color: u.c, secs: 0.3, width: 2.4 }); U.fx('burst', foot(o), { color: u.c, size: 1.8, secs: 0.5 }); if (i < 4) U.snd('zap', { gain: 0.8, rate: 0.8 }); if (i % 3 === 0) U.shake(0.05); U.strike(o, F.roll(k), opt(u, { main: i < 3, big: true, quiet: i > 3 })); })); },
    shade: (u, f, k) => ACT.clone(near(f, u.r), { k, hits: u.hits, count: 2, r: u.r, c: u.c }, 1),
    orbs: (u, f, k) => { // 불덩이 셋이 둘레를 돌며 태워요
      const secs = u.secs || u.v || 6, R = u.r * 0.75, gap = secs / u.hits; let next = 0, n = 0; U.snd('cue', { gain: 0.5, rate: 0.8 });
      U.run(secs, (t) => { if (!U.ok()) return; if (t >= next) { next += 0.07; for (let j = 0; j < 3; j++) { const a = t * 3.6 + (j / 3) * TAU, p = at(ghost.x + Math.sin(a) * R, ghost.y + 0.9, ghost.z + Math.cos(a) * R); U.fx('spark', p, { n: 3, color: u.c, power: 0.35 }); U.fx('impact', p, { color: u.c, size: 0.9 }); } } if (t >= (n + 0.5) * gap) { n++; area(u, k, here(), u.r, { big: false }); } });
    },
    blades: (u, f, k) => ACT.orbit(f, { k, hits: u.hits, count: 5, secs: u.secs || Math.min(8, u.v || 6), r: u.r, wide: u.r, skin: 'knife', c: u.c }, 1),
    guard: (u, f, k) => GUARD.orbit(f, { k, hits: u.hits, count: u.count, secs: u.secs, r: u.r, wide: u.r, skin: 'sword', c: u.c }, 1),
    pool: (u, f, k) => ACT.ground(near(f, 7), { k, hits: u.hits, secs: 4, r: 6, wide: u.r, tox: u.tox, skin: 'venom', c: u.c }, 1), thorns: (u, f, k) => ACT.ground(near(f, 7), { k, hits: u.hits, secs: 4, count: 12, r: 6, wide: u.r, skin: 'spikes', c: u.c }, 1), array: (u, f, k) => ACT.ground(near(f, 7), { k, hits: u.hits, secs: 4, count: 6, r: 6, wide: u.r, skin: 'swords', c: u.c }, 1),
    pet: (u, f, k) => ACT.pet(near(f, u.r), { k, hits: u.hits, secs: 5, r: u.r, tox: u.tox, c: u.c }, 1),
    drink: (u, f, k, g) => { const o = near(f, u.r); if (!o) return; U.fx('flow', mid(o), F.me.fig.chest, { n: 10, color: u.c, secs: 0.45 }); U.strike(o, F.roll(k), opt(u, { main: true })); F.ctx.heroHp = Math.min(F.stat.hp, F.ctx.heroHp + F.stat.hp * u.heal * g); },
    moon: (u, f, k, g) => { if (F.rage) return false; U.beam(u.c, 0.8, 1); U.fx('vortex', here(), { r: 2.6, secs: 0.8, color: u.c, turns: 1.6 }); U.snd('ult', { gain: 0.6, rate: 0.8 }); F.buff({ secs: u.secs, atk: u.atk * g, haste: 0, darts: 0, cut: 0, tox: 0, color: u.c }); return true; },
  };
  return { fire(u, f, g) { const go = RUN[u.fx]; return go ? go(u, f, u.k * g, g) : null; } };
}
