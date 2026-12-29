// 스킬 동작 첫 묶음: 둘레를 도는 것(orbit), 땅에 까는 것(ground), 사방으로 터지는 것(nova), 하늘에서 떨어지는 것(giant), 앞으로 휩쓰는 것(dragon).
// 저마다 (f 노린 적, n mu.js의 숫자, p 세기)를 받아 동작이 걸리는 초를 돌려줘요. F는 field.js가 건네는 손발이에요.
const TAU = Math.PI * 2, SMOKE = '#8fd05a', EMPTY = {};
const SPIN = 3.4; // fx orbit과 같은 빠르기. 도는 칼이 지나간 자리에 벤 자국을 맞춰 그려요

export function makeActsA(F) {
  const { fx, snd, shake, later, run, ok, point, area, gapOf, toward } = F;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const here = (up = 0) => ({ x: F.me.x, y: F.me.y + up, z: F.me.z });
  const live = (f) => f.alive && !(f.drop > 0);

  // 중독은 첫 닿음에 다 걸고, 그다음부터는 1씩만 더해요. wet은 이미 닿은 적
  function soak(tox, wet, hits) { if (tox > 1) for (const f of F.foes) if (live(f) && !wet.has(f) && hits(f)) { wet.add(f); F.taint(f, tox - 1); } }
  function round(r, k, n, wet, o = EMPTY) { // 둘레를 한 번 치기. 맞은 수를 돌려줘요
    const c = o.at || F.me; soak(n.tox, wet, (f) => gapOf(f, c) < r);
    return area(r, k, { color: n.c, tox: n.tox ? 1 : 0, ...o }) || 0;
  }
  function blast(c, r, m) { for (const f of F.foes) if (live(f) && !f.boss) { const dx = f.x - c.x, dz = f.z - c.z, d = Math.hypot(dx, dz) || 1; if (d < r) F.shove(f, (dx / d) * m, (dz / d) * m); } } // 마지막 한 방에 바깥으로 날려요
  function beats(secs, hits, hit, frame, end) { // secs초를 hits번으로 고르게 나눠요. 화면이 버벅여도 한 프레임에 한 번씩만
    let i = 0; const gap = secs / hits;
    return run(secs, (t, dt) => { if (frame) frame(t, dt); if (i < hits && t >= (i + 0.5) * gap && ok()) hit(i++, t); }, end);
  }
  function thick(f, reach, r) { // 무리가 가장 빽빽한 자리의 한가운데
    let best = f, most = 0; const list = F.around(reach, 12, f);
    for (const a of list) { let m = 0; for (const b of list) if (gapOf(a, b) < r) m++; if (m > most) { most = m; best = a; } }
    if (!best) return { x: F.me.x, z: F.me.z };
    let x = 0, z = 0, m = 0; for (const b of list) if (gapOf(best, b) < r) { x += b.x; z += b.z; m++; }
    return m ? { x: x / m, z: z / m } : { x: best.x, z: best.z };
  }

  // ───────── 둘레를 도는 것: 검륜, 천지검륜, 혈선풍, 독충난무 ─────────
  let wheel = null; // 앞서 부른 것이 남아 있으면 걷고 새로 돌려요
  function orbit(f, n, p) {
    if (wheel) wheel(); const bug = n.skin === 'bug', num = n.count, two = num > 9, out = two ? Math.ceil(num * 0.6) : num, R = n.wide * 0.8, wet = new Set();
    let hung = [], root = null, over = false;
    const drop = () => { for (const h of hung) if (h && h.stop) h.stop(); hung = []; };
    const hang = (left) => { // 많으면 두 겹으로, 안쪽은 거꾸로 돌아요
      drop(); root = F.me.fig.root; const size = bug ? 1 : num > 6 ? 1.25 : 1.1;
      hung.push(fx('orbit', root, { kind: n.skin, n: out, r: R, y: bug ? 1.1 : 0.95, secs: left, color: n.c, size, spin: SPIN }));
      if (two) hung.push(fx('orbit', root, { kind: n.skin, n: num - out, r: R * 0.55, y: bug ? 1.6 : 1.35, secs: left, color: n.c, size: size * 0.85, spin: -SPIN * 1.25 }));
    };
    const end = () => { if (over) return; over = true; drop(); if (wheel === stop) wheel = null; };
    F.me.fig.play(bug ? 'cheer' : 'spin', { wind: 0.18, hold: 0.12 }); hang(n.secs); snd('whirl', { gain: 0.5 }); if (bug) snd('poison', { gain: 0.6, rate: 1.3 });
    fx('vortex', here(0.05), { r: n.wide, secs: 0.6, color: n.c, turns: 1.6 }); fx('ring', here(0.08), { color: n.c, size: n.wide * 2, secs: 0.5, flat: true });
    const halt = beats(n.secs, n.hits, (i, t) => {
      const last = i === n.hits - 1, hard = last || i % 6 === 5, got = round(n.wide, n.k * p, n, wet, { big: hard, clip: F.flip(i) });
      if (i % 4 === 0) snd('whirl', { gain: 0.24, rate: rnd(0.95, 1.12) });
      if (got) { const a = ((i % out) / out) * TAU + t * SPIN, at = point(a, R); at.y += 0.95; if (bug) fx('smoke', at, { n: 3, color: n.c }); else fx('slash', at, { angle: a, size: 1.9, color: n.c, secs: 0.18 }); } // 도는 칼이 벤 자국
      if (hard && got) { fx('ring', here(0.7), { color: n.c, size: n.wide * 2.1, secs: 0.3, flat: true }); blast(F.me, n.wide, 0.35); }
      if (last) { fx('vortex', here(0.05), { r: n.wide * 1.1, secs: 0.4, color: n.c, turns: 1 }); snd('swingBig', { gain: 0.5 }); }
    }, (t) => { if (!over && F.me && F.me.fig.root !== root) hang(Math.max(0.1, n.secs - t)); }, end);
    function stop() { if (over) return; end(); if (typeof halt === 'function') halt(); }
    wheel = stop; return 0.4;
  }

  // ───────── 땅에 까는 것: 칠성검진, 부골독, 독지옥, 철질려 ─────────
  function ground(f, n, p) {
    const venom = n.skin === 'venom', iron = n.skin === 'spikes', far = f && f.alive && (iron || gapOf(f, F.me) > 2.4), c = far ? { x: f.x, z: f.z } : { x: F.me.x, z: F.me.z }, y = F.ground(c.x, c.z);
    const num = n.count || 7, wet = new Set(), at = (a, r, up) => ({ x: c.x + Math.sin(a) * r, y: y + up, z: c.z + Math.cos(a) * r });
    F.me.fig.play(iron ? 'throw' : venom ? 'palm' : 'cheer', { wind: 0.16, hold: 0.16 }); snd(iron ? 'throw' : venom ? 'poison' : 'draw', { gain: 0.8 });
    if (iron) for (let i = 0; i < 9; i++) fx('dart', here(1.3), at((i / 9) * TAU, n.wide * (i % 2 ? 0.8 : 0.4), 0.05), { secs: 0.16, color: n.c }); // 손에서 흩뿌려요
    later(0.16, () => {
      if (!ok()) return; const mid = at(0, 0, 0.06); shake(0.016);
      const bed = fx('pool', at(0, 0, 0), { kind: n.skin, r: n.wide, n: num, secs: n.secs, color: n.c }); fx('ring', mid, { color: n.c, size: n.wide * 2.1, secs: 0.55, flat: true });
      if (venom) { fx('splash', mid, { color: n.c, size: n.wide * 1.2, secs: 0.55 }); for (let i = 0; i < 6; i++) fx('smoke', at((i / 6) * TAU, n.wide * 0.6, 0.5), { n: 4, color: SMOKE }); }
      else { fx('dust', mid, { n: 12, size: 1.5 }); if (!iron) { fx('burst', mid, { color: n.c, size: n.wide * 0.9, secs: 0.6 }); snd('swingBig', { gain: 0.6 }); } }
      beats(n.secs, n.hits, (i) => {
        const last = i === n.hits - 1, got = round(n.wide, n.k * p, n, wet, { at: c, big: last, clip: F.flip(i) }), a = ((i * 3) % num) * (TAU / num);
        if (n.cut) for (const o of F.foes) if (live(o) && gapOf(o, c) < n.wide) { o.weak = 2; o.weakK = n.cut; }
        if (venom) { fx('smoke', at(i * 2.4, n.wide * rnd(0.2, 0.85), 0.4), { n: 3, color: SMOKE }); if (i % 2 === 0) fx('splash', at(i * 2.4 + 1, n.wide * rnd(0.2, 0.75), 0.05), { color: n.c, size: 1.2 }); if (i % 4 === 0) snd('poison', { gain: 0.25, rate: rnd(0.85, 1) }); }
        else if (got && iron) { fx('spark', at(i * 2.4, n.wide * rnd(0.1, 0.7), 0.2), { n: 6, color: n.c, power: 0.8 }); }
        else if (got) { fx('slash', at(a, n.wide * 0.45, 0.8), { angle: a, size: 3, color: n.c, secs: 0.22, width: 1.1 }); fx('impact', at(a, n.wide * 0.82, 0.9), { color: n.c, size: 1.1 }); if (i % 2 === 0) snd('swing', { gain: 0.3, rate: rnd(1.1, 1.3) }); } // 꽂힌 검이 차례로 번뜩여요
        if (last) { fx('ring', mid, { color: n.c, size: n.wide * 2.2, secs: 0.45, flat: true }); if (got) blast(c, n.wide, 0.5); }
      }, null, () => { if (!ok() && bed && bed.stop) bed.stop(); }); // 다 되면 저절로 옅어지고, 도중에 멈추면 바로 걷어요
    });
    return 0.42;
  }

  // ───────── 사방으로 터지는 것: 월영참, 천독파, 폭우비침 ─────────
  function nova(f, n, p) {
    const moon = n.skin === 'moon', venom = n.skin === 'venom', gap = moon ? 0.24 : venom ? 0.26 : 0.17, wind = 0.16, step = TAU / n.count, wet = new Set();
    if (!moon && !venom) F.slow(0.45, 0.1);
    for (let i = 0; i < n.hits; i++) {
      const last = i === n.hits - 1, off = step * i * 0.5 + i * 0.13; // 물결마다 조금씩 돌려요
      later(i * gap, () => { if (ok() && (moon || last || i === 0)) F.me.fig.play(last || i === 0 ? 'spin' : F.flip(i), { wind }); }); // 잦은 물결은 처음과 끝에만 돌아요
      later(wind + i * gap, () => {
        if (!ok()) return; const base = F.me.yaw + off;
        fx('ring', here(0.08), { color: n.c, size: n.wide * 2, secs: last ? 0.55 : 0.4, flat: true });
        if (moon) {
          for (const odd of [1, 0]) for (let j = odd; j < n.count; j += 2) fx('crescent', here(0.8), base + j * step, { long: n.wide, secs: 0.3, color: n.c, size: last ? 2.6 : 2.2 });
          snd('swingBig', { gain: 0.65, rate: 0.95 + i * 0.1 });
        } else if (venom) {
          fx('splash', here(0.05), { color: n.c, size: n.wide * 1.1, secs: 0.45 }); for (let j = 0; j < 5; j++) fx('splash', point(base + (j / 5) * TAU, n.wide * 0.7), { color: n.c, size: 1.7, secs: 0.4 });
          for (let j = 0; j < n.count; j++) { const at = point(base + j * step, n.wide * (j % 2 ? 0.75 : 0.4)); at.y += 0.5; fx('smoke', at, { n: 3, color: SMOKE }); }
          snd('palm', { gain: 0.6, rate: 0.9 + i * 0.08 }); snd('poison', { gain: 0.5, rate: 0.9 + i * 0.1 });
        } else {
          const from = here(1.15); for (let j = 0; j < n.count; j++) { const at = point(base + j * step, n.wide); at.y += j % 2 ? 0.25 : 1; fx('dart', from, at, { secs: 0.16, color: n.c, size: 1.15 }); }
          snd('throw', { gain: 0.7, rate: 0.95 + i * 0.05 });
        }
        if (last) { fx('vortex', here(0.05), { r: n.wide, secs: 0.5, color: n.c, turns: 1.2 }); if (n.count > 20) fx('burst', here(0.05), { color: n.c, size: 3.6, secs: 0.6 }); }
      });
      later(wind + i * gap + 0.07, () => { // 물결이 닿는 때
        if (!ok()) return; const got = round(n.wide, n.k * p, n, wet, { big: true, clip: F.flip(i) });
        shake(last ? 0.028 : 0.012); if (last && got) blast(F.me, n.wide + 0.5, 0.7);
      });
    }
    return wind + n.hits * gap;
  }

  // ───────── 하늘에서 떨어지는 것: 파천검, 천지개벽, 만독천하 ─────────
  function giant(f, n, p) {
    const orb = n.skin === 'orb', num = n.count || 1, wide = n.wide > 6, wet = new Set(), fall = orb ? 0.55 : 0.4, gap = 0.2, lead = 0.18;
    const c = wide ? thick(f, n.r + 1, n.wide * 0.6) : f ? { x: f.x, z: f.z } : { x: F.me.x, z: F.me.z }, y = F.ground(c.x, c.z), mid = { x: c.x, y: y + 0.06, z: c.z };
    F.me.fig.play('cheer', { wind: 0.2, hold: 0.35 }); snd('draw', { gain: 0.8, rate: 0.85 }); if (wide) F.slow(0.5, 0.12);
    fx('ring', mid, { color: n.c, size: n.wide * 2, secs: lead + fall, flat: true });
    const turnOf = (i) => (num > n.hits ? Math.floor((i * n.hits) / num) : i), turns = turnOf(num - 1) + 1; // 몇째로 떨어지는지. 때리는 수보다 많으면 앞의 것들이 같이 떨어져요
    for (let i = 0; i < num; i++) { // 마지막 것이 한가운데에 가장 크게
      const core = i === num - 1, a = (i / Math.max(1, num - 1)) * TAU + 0.7, r = core ? 0 : n.wide * 0.5, x = c.x + Math.sin(a) * r, z = c.z + Math.cos(a) * r;
      later(lead + turnOf(i) * gap, () => { if (ok()) fx('giant', { x, y: F.ground(x, z), z }, { kind: n.skin, size: n.tall * (core ? 1 : 0.68), secs: fall, stay: core ? 0.8 : 0.5, color: n.c }); });
    }
    const down = lead + fall + (turns - 1) * gap;
    for (let i = 0; i < n.hits; i++) { // 떨어질 때마다 한 번, 남은 수는 땅 울림으로
      const core = i === turns - 1, after = i >= turns, last = i === n.hits - 1;
      later(after ? down + (i - turns + 1) * 0.15 : lead + fall + i * gap, () => {
        if (!ok()) return; const got = round(n.wide, n.k * p, n, wet, { at: c, big: true });
        if (!after) { snd('boom', { gain: core ? 1 : 0.65, rate: core ? 0.9 : 1.15 }); shake(core ? (wide ? 0.036 : 0.028) : 0.016); fx('impact', { x: c.x, y: y + 0.8, z: c.z }, { color: n.c, size: core ? 3.4 : 2, secs: 0.3 }); }
        else fx('dust', mid, { n: 10, size: 1.6 });
        fx('ring', mid, { color: n.c, size: n.wide * (1.6 + 0.4 * (i / Math.max(1, n.hits - 1))), secs: 0.45, flat: true });
        if (core && wide) { snd('quake', { gain: 0.6 }); fx('burst', mid, { color: n.c, size: 5.5, secs: 0.8 }); fx('vortex', mid, { r: n.wide, secs: 0.6, color: n.c, turns: 0.8 }); }
        if (orb) { // 구슬이 깨지며 독이 번져요
          if (core) { fx('splash', mid, { color: n.c, size: n.wide * 1.3, secs: 0.7 }); fx('pool', { x: c.x, y, z: c.z }, { kind: 'venom', r: n.wide * 0.8, n: 7, secs: 1.8, color: n.c }); }
          for (let j = 0; j < 5; j++) { const a = (j / 5) * TAU + i * 0.6, r = n.wide * (0.35 + 0.2 * i), at = { x: c.x + Math.sin(a) * r, y: y + 0.5, z: c.z + Math.cos(a) * r }; fx('smoke', at, { n: 4, color: SMOKE }); if (j < 3) fx('splash', at, { color: n.c, size: 1.8 }); }
        }
        if (got && last) blast(c, n.wide, wide ? 1 : 0.7);
      });
    }
    return lead + fall + (wide ? 0.35 : 0.1);
  }

  // ───────── 앞으로 휩쓰는 것: 검룡승천, 독룡강림, 혈륜 ─────────
  function dragon(f, n, p) {
    const disc = n.skin === 'wheel', body = disc ? 0.8 : 5, secs = disc ? 0.55 : 0.85, go = Math.ceil(n.hits / 2), wet = new Set(), up = disc ? 0.8 : 1.1, voice = disc ? 'whirl' : 'roar';
    F.me.fig.play(disc ? 'throw' : 'cheer', { wind: 0.18, hold: 0.25 }); if (!disc) F.slow(0.5, 0.12);
    // 한 번 지나가기. 머리부터 몸통 길이만큼이 닿는 데예요. 맞은 졸개는 가는 쪽으로 쓸려 가요
    function leg(x, z, yaw, long, hits, end) {
      const s = Math.sin(yaw), c = Math.cos(yaw), y = F.me.y; let head = 0;
      const inside = (o) => { const dx = o.x - x, dz = o.z - z, u = dx * s + dz * c, v = dx * c - dz * s, tail = Math.max(-1, head - body), over = u > head ? u - head : u < tail ? tail - u : 0; return Math.hypot(over, v) < n.wide; };
      fx('dragon', { x, y: y + up, z }, yaw, { kind: n.skin, long, secs, size: disc ? 1.2 : 1.15, color: n.c }); snd(voice, { gain: end ? 0.55 : 0.95, rate: end ? 1.12 : 1 }); shake(end ? 0.012 : 0.022);
      beats(secs, hits, (i) => {
        const last = i === hits - 1; let m = 0; soak(n.tox, wet, inside);
        for (const o of F.foes.slice()) if (live(o) && inside(o)) { F.strike(o, F.roll(n.k * p), { main: m === 0, quiet: m > 0, big: last || i % 2 === 1, clip: F.flip(i), color: n.c, tox: n.tox ? 1 : 0 }); m++; if (o.alive && !o.boss) F.shove(o, s * 0.55, c * 0.55); }
        const at = { x: x + s * head, y: y + 0.6, z: z + c * head }; fx('ring', at, { color: n.c, size: n.wide * 1.6, secs: 0.35, flat: true });
        if (n.tox) { fx('splash', at, { color: n.c, size: n.wide * 0.8 }); fx('smoke', at, { n: 6, color: SMOKE }); } else if (disc) fx('spark', at, { n: 8, color: n.c, power: 1 }); else { fx('impact', at, { color: n.c, size: 1.8 }); fx('dust', at, { n: 6, size: 1.2 }); }
        if (m) shake(0.01);
      }, (t) => { head = long * Math.min(1, t / secs); });
    }
    later(0.18, () => {
      if (!ok()) return; const o = F.keep(f, n.r + 1), yaw = o ? toward(F.me, o) : F.me.yaw, x = F.me.x, z = F.me.z; leg(x, z, yaw, n.long, go, false);
      if (n.hits > go) later(secs + 0.06, () => { // 끝에서 돌아 주인공 쪽으로 되짚어 와요
        if (!ok()) return; const e = { x: x + Math.sin(yaw) * n.long, z: z + Math.cos(yaw) * n.long }; leg(e.x, e.z, toward(e, F.me), Math.max(5, gapOf(e, F.me)) + 1, n.hits - go, true);
      });
    });
    return disc ? 0.42 : 0.6;
  }

  return { orbit, ground, nova, giant, dragon };
}
