// 무한의 탑에서 얹은 혼들이 들판에서 하는 일(표와 셈은 climb.js). soul_run.js가 낀 무기와 얹은 혼에 하는 것을 탑의 혼 다섯에도 똑같이 해요: 저마다 제 시계와 제 횟수로 터지고, 기운이 다른 둘이 있으면 합일이 저마다의 때에 터져요.
// 여기서 낸 피해로는 다른 힘이 또 터지지 않아요(zap). 쓰러뜨릴 때 터지는 혼은 주인공의 공격이나 제가 잡은 것에만 이어져요. 그림이 한꺼번에 너무 많으면 그림만 건너뛰고 피해는 그대로 들어가요.
import { UNIQ } from './uniq.js';
import { SOUL, MIX, FUSE, gemOf, mixHas, soulUp } from './soul.js';
import { CLIMB, rise, rising, climbK, climbZone, mixList, mixPay } from './climb.js';
import { chance } from './core.js';
import { foundMix } from './data.js';

const live = (o) => o && o.alive && !(o.drop > 0), rnd = (a, b) => a + Math.random() * (b - a);
const own = (value) => ({ value }), none = () => {};
export const HUSH = { fx: own(none), snd: own(none), shake: own(none), beam: own(none), slow: own(none) }; // 그림도 소리도 없이 피해만

// F는 field.js의 도구 묶음, H는 soul_run.js와 같아요. T: fire(id, pow, more) 힘을 내는 것, blend(p, f, k, show) 합일 하나를 내요
export function makeTeam(F, H, T) {
  let seats = [], mixes = [], gapT = 0, askT = 0, rage = null, zone = 0, key = ''; const arts = [], owns = [], named = new Set();
  const room = (list, [n, secs]) => { const now = H.clock(); while (list.length && list[0] <= now) list.shift(); if (list.length >= n) return false; list.push(now + secs); return true; }; // 큰 그림이 들어설 자리가 있는지
  function clear() { seats = []; mixes = []; key = ''; rage = null; gapT = askT = 0; arts.length = owns.length = 0; named.clear(); }

  function sync() { // 1초에 네 번, 그리고 고른 바로 뒤에. 얹은 것이 바뀌었는지 봐요. 탑을 오르는 중이면 참
    if (!rising()) { if (seats.length || mixes.length) clear(); return false; }
    zone = climbZone(); rise.held.forEach((h, n) => {
      const s = seats[n], k = climbK(h.i, h.star), rate = soulUp(h.i, zone); if (s && s.i === h.i) { s.star = h.star; s.k = k; s.rate = rate; return; }
      seats[n] = { i: h.i, n, pow: 4 + n, u: UNIQ[h.i], star: h.star, k, rate, left: 0.5, next: 0, count: 1e9 }; // 얹자마자 한 번 보여 줘요
    }); seats.length = rise.held.length;
    const list = mixList(), now = list.map((m) => `${m.p}:${m.star}`).join(); if (now === key) return true; key = now; let fresh = 0;
    mixes = list.map((m) => { const was = mixes.find((o) => o.p === m.p); return was ? Object.assign(was, { star: m.star }) : { ...m, t: rise.n ? CLIMB.first + 0.9 * fresh++ : rnd(1, MIX.every) }; }); return true;
  }

  // ───────── 혼 하나 ─────────
  function burst(s, f) {
    if (s.u.fx === 'moon' && F.rage) return false; // 이미 몸에 힘이 실려 있으면 그림 자리도 쓰지 않아요
    const g = gemOf(s.i, s.star), u = s.rate === 1 ? g : { ...g, k: g.k * s.rate }, hush = !room(owns, CLIMB.own), id = `c${s.n}`, more = { addCoin: own(none), ...(hush ? HUSH : {}) };
    const r = T.fire(hush ? `${id}h` : id, s.pow, more).fire(u, f, s.k); if (r === false) return false;
    if (s.star > 4 && u.fx !== 'moon') F.later(SOUL.gap, () => { if (F.ok()) T.fire(`${id}2`, s.pow, { addCoin: own(none), ...HUSH }).fire(u, f, s.k * SOUL.twice); });
    F.ui('soulHit', s.n); return r;
  }
  function proc(s, on, f) {
    if (s.u.on !== on) return; const v = s.u.v, now = H.clock();
    if (on === 'every') { if (++s.count < v) return; s.count = 0; } else if (now < s.next || ((on === 'hit' || on === 'kill') && !chance(v))) return; else s.next = now + (on === 'crit' || on === 'skill' ? v : 0.2);
    F.later(0.06 + 0.05 * s.n, () => { if (F.ok() && seats[s.n] === s) burst(s, f); });
  }
  function hit(f, q, o) { if (!seats.length || !o.main || o.zap) return; for (const s of seats) proc(s, q.crit && s.u.on === 'crit' ? 'crit' : s.u.on === 'every' ? 'every' : 'hit', f); }
  function kill(f, m) { if (!seats.length) return; const c = { x: f.x, y: f.y, z: f.z, fig: f.fig, alive: false }; for (const s of seats) if (m === 0 || m === s.pow) proc(s, 'kill', c); } // m: 어느 힘이 잡았는지
  function cast(f) { for (const s of seats) F.later(0.4, () => proc(s, 'skill', f)); }

  // ───────── 합일들 ─────────
  function fuse(m, f) {
    const o = live(f) ? f : F.closest(9); if (!o) return false;
    const q = FUSE[m.p], found = foundMix(m.p), first = !named.has(m.p), show = room(arts, CLIMB.big) || found; named.add(m.p); m.t = MIX.every * rnd(0.85, 1.15); gapT = CLIMB.gap;
    if (show) { F.fx('ring', { x: F.me.x, y: F.me.y + 0.07, z: F.me.z }, { color: q.c, size: first ? 4.6 : 3, secs: 0.35, flat: true }); if (first && !found) { F.fx('num', { x: o.x, y: o.y + 3, z: o.z }, q.n, { cls: 'big', ink: q.c, k: 1.5 }); F.shake(0.03); } }
    T.blend(m.p, o, (mixPay(m, zone, mixes.length) * q.m) / q.hits, show); F.ui('fused', m.p);
    if (found) { gapT = 0.7; askT = CLIMB.ask; F.slow(0.28, 0.45); F.ui('mix', m.p); }
    return true;
  }
  function last() { // 쓰러지기 바로 앞에서 한 번: 지닌 합일이 줄지어 다 터져요
    if (rise.stood || mixes.length < 2 || !(F.ctx.heroHp > 0) || F.ctx.heroHp > F.stat.hp * CLIMB.rage[0]) return; rise.stood = true; rage = mixes.filter((m) => mixHas(m.p)); gapT = 0.35;
    const p = { x: F.me.x, y: F.me.y + 0.07, z: F.me.z }; for (let i = 0; i < 3; i++) F.later(i * 0.1, () => F.fx('ring', p, { color: i % 2 ? '#ffffff' : '#ffd24a', size: 5 + i * 3, secs: 0.5, flat: true })); F.fx('burst', p, { color: '#ffd24a', size: 4, secs: 0.6 }); F.snd('gong', { gain: 0.6 }); F.shake(0.05); F.slow(0.3, 0.4);
  }
  function step(dt) { // 참이면 예전의 합일 하나는 쉬어요(soul_run.js)
    if (!seats.length && !mixes.length) return; const f = H.foe(), on = H.fighting() && live(f); if (gapT > 0) gapT -= dt; if (askT > 0) askT -= dt;
    for (const m of mixes) if (m.t > 0) m.t -= dt; if (!on) return; last();
    for (const s of seats) if (s.u.on === 'time' && (s.left -= dt) <= 0) s.left = burst(s, f) === false ? 0.5 : s.u.v;
    if (gapT > 0) return; if (rage) { const m = rage.shift(); if (m && mixes.includes(m)) { fuse(m, f); gapT = CLIMB.rage[1]; } if (!rage.length) rage = null; return; }
    let best = null; for (const m of mixes) if (m.t <= 0 && (!best || m.t < best.t) && (askT <= 0 || mixHas(m.p))) best = m; if (best) { if (!fuse(best, f)) gapT = 0.4; } else gapT = 0.05;
  }
  return { sync, hit, kill, cast, step, clear };
}
