// 동료와 함께하는 순간의 움직임. 숫자와 말은 duo.js의 표, 평소의 동료는 mate.js예요. mate.js가 매 프레임 step과 ring을, 땅을 떠날 때 stop을 불러요.
// 합격: field.js가 연계 마무리 자리에서 join을 불러요. 할 수 있으면 참을 돌려주고, 둘이 같이 친 순간 field.js의 마무리를 부른 뒤 동료의 기술 하나가 들판을 쓸어요.
// 구원: 쓰러질 한 방을 맞은 자리에서 save를 불러요. 적을 세고 있는 도중이라, 밀어내는 일은 같은 프레임의 step에서 해요.
// 피해는 모두 by와 zap을 달아서 연계와 무공과 금빛 줄과 보물을 건드리지 않아요. 뛰어드는 시간과 느려짐은 진짜 시간, 나머지는 들판의 시간으로 세요.
import { THREE, S, V, view, rnd, clamp, angDiff, damp, pick, FORCE, TAU } from './core.js';
import { RIVALS } from './rival.js';
import { MATE, mateHit } from './data.js';
import { endPow } from './mu.js';
import { DUET, SIGN } from './duo.js';

const now = () => performance.now() / 1000;
const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const live = (f) => f.alive && !(f.drop > 0), tough = (f) => f.boss || f.big || f.rich;
const HERO = { poison: 'palm', dart: 'throw', spear: 'thrust', fist: 'jabR', bow: 'shoot', fan: 'gust', beast: 'call' }; // 같이 칠 때 주인공의 동작. 없으면 slashR
const BLUNT = new Set(['none', 'maul']), NODE = 20, FIRE = 9; // 갈라진 땅의 마디 수, 불기둥의 수

export function makeDuo(F, H, body) { // body: 지금 곁에 있는 동료의 몸
  const { ctx, foes, snd, gapOf, toward } = F, { clock } = H;
  const fx = (name, a, b, c) => (view.rest ? undefined : F.fx(name, a, b, c)); // 절전 모드에서는 그리지 않아요
  const flat = (r0, r1, n, o) => { const q = new THREE.Mesh(new THREE.RingGeometry(r0, r1, n), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, toneMapped: false, fog: false, ...o })); q.rotation.x = -Math.PI / 2; q.renderOrder = 2; q.scale.setScalar(0.56); q.visible = false; ctx.scene.add(q); return q; };
  const fill = flat(0.78, 1.04, 48, { opacity: 1 }), halo = flat(1.06, 1.5, 48, { opacity: 0.3, blending: THREE.AdditiveBlending }); // 차오르는 고리, 다 찼을 때의 빛
  let readyAt = -99, saveAt = -99, safe = -99, kneelTill = -99, kneelWho = -1, going = false, beat = 0, full = true;
  let leap = null, play = null, fog = null, guard = null; // 뛰어드는 중, 쓰고 있는 기술, 동료 없이도 남아 있는 안개, 막아서는 중
  const airs = [], tilts = []; let rift = null, swamp = null, hold = null; // hold: 벼르고 있는 합격을 그만두는 함수

  const who = (m) => RIVALS.indexOf(m.D), down = () => { const m = body(); return !!m && who(m) === kneelWho && clock() < kneelTill; };
  const slow = (list, to) => { if (!H.owed() && F.ok() && to > now()) F.slow(list[0], to - now()); }; // 이긴 순간과 쓰러진 순간의 느려짐은 건드리지 않아요
  const near = (p, r) => foes.filter((f) => live(f) && Math.hypot(f.x - p.x, f.z - p.z) < r + (f.boss ? 0.5 : 0));
  const up = (p, h) => V(p.x, F.ground(p.x, p.z) + h, p.z), go = (p, a, r) => ({ x: p.x + Math.sin(a) * r, z: p.z + Math.cos(a) * r });
  function free(p, a, r) { let k = 0; while (k < r && !F.blocked(p.x + Math.sin(a) * (k + 0.4), p.z + Math.cos(a) * (k + 0.4))) k += 0.4; return Math.min(k, r); } // 벽에 닿지 않고 갈 수 있는 거리
  const sees = (p, o) => { const r = Math.max(0.4, gapOf(p, o) - 0.6); return free(p, toward(p, o), r) >= r; }; // 곧장 뻗는 기술이 벽에 막히지 않고 닿는지
  function set(m, p, y = 0) { m.x = p.x; m.z = p.z; m.y = F.ground(p.x, p.z) + y; }
  function settle(m) { // 기술이 끝난 자리가 막혔거나 벽 너머면 주인공 곁으로
    m.v = m.ix = m.iz = 0; if (!F.blocked(m.x, m.z) && F.clearTo(m.x, m.z)) return;
    const me = F.me; for (let k = 0; k < 8; k++) { const p = go(me, me.yaw + 2.4 + k * 0.785, 1.3); if (!F.blocked(p.x, p.z) && F.clearTo(p.x, p.z)) { set(m, p); return; } } set(m, me);
  }
  function toss(f, h, secs) { if (f.boss || !live(f)) return; const k = tough(f) ? 0.35 : 1; airs.push({ f, t: 0, secs: secs * (k < 1 ? 0.6 : 1), h: h * k }); f.hurt = Math.max(f.hurt, secs * k + 0.1); } // 위로 떴다가 떨어져요. 그림만 띄우니 자리는 그대로예요
  function sway(b, a, secs) { tilts.push({ b, a, secs, t: 0 }); b.fig.root.rotation.order = 'YXZ'; if (!b.blow && !(b.hit > 0)) b.fig.play('hit', { wind: 0.05 }); } // 보스가 휘청여요. 치려던 것은 그대로예요

  // ───────── 합격 ─────────
  function prey() { // 둘이 같이 칠 적. 보스가 있으면 보스, 아니면 주인공이 치던 적, 그다음은 가장 가까운 적
    const b = H.boss(); if (b && b.alive && b.state === 'fight') return gapOf(b, F.me) < DUET.duel ? b : null;
    const a = H.aimed(); if (a && live(a) && gapOf(a, F.me) < DUET.from) return a;
    let best = null, bd = DUET.from; for (const f of foes) if (live(f) && gapOf(f, F.me) < bd) { bd = gapOf(f, F.me); best = f; } return best;
  }
  function join(C, blast) { // 연계를 다 이었어요. 둘이 같이 칠 수 있으면 참
    const m = body(), me = F.me; if (!DUET.on || !m || !F.ok() || leap || play || guard || down() || clock() < readyAt) return false;
    const foe = prey(); if (!foe) { if (!near(me, 5.6).length) wait(C, blast); return false; } readyAt = clock() + DUET.cool; full = false;
    const a = toward(me, foe), L = [a + 1.5, a - 1.5, a + 2.4, a - 2.4].map((q) => go(me, q, 1)).filter((p) => !F.blocked(p.x, p.z)).concat({ x: me.x, z: me.z, far: 40 }).map((p) => ({ x: p.x, z: p.z, far: (p.far || 0) + gapOf(p, m) + (sees(p, foe) ? 0 : 60) })).sort((p, q) => p.far - q.far)[0];
    const w = { go: false, done: false, name: '' }, stop = F.run(20, () => { if (!w.go || w.done) return; w.done = true; stop(); blast(w.name); if (w.name) for (const f of foes) if (!f.boss) f.ix = f.iz = 0; const q = now(); if (F.ok() && !H.owed() && w.to) F.slow(w.pace[0], Math.max(0.01, w.to - q)); }); // 주인공의 마무리는 연계에서 이어진 것으로 남겨 둬야 해서 여기서 걸어 둬요. 마무리가 무리를 밖으로 날려 버리면 뒤이은 기술이 헛치니, 밀린 것은 지워요
    const d = Math.hypot(m.x - L.x, m.z - L.z), from = d > DUET.far ? go(L, toward(L, m), DUET.far) : { x: m.x, z: m.z }; if (d > DUET.far) fx('smoke', V(m.x, m.y + 0.8, m.z), { n: 8 });
    const pace = calm() ? DUET.still : DUET.slow; Object.assign(w, { pace, to: now() + pace[1] }); leap = { t0: now(), secs: Math.min(DUET.leap, pace[1] * 0.6), pace, to: now() + pace[1], from, at: L, foe, C, w, last: null, x: foe.x, z: foe.z };
    fx('shade', up(from, 0), toward(from, L), { secs: 0.3, color: m.c }); m.v = m.ix = m.iz = 0; H.setLoop(m, 'guard'); m.fig.play('draw', { wind: 0.05, hold: 0.06 }); me.fig.play(HERO[S.way] || 'slashR', { wind: 0.07 }); snd('swingBig', { gain: 0.6, rate: 1.1 }); slow(pace, leap.to); return true;
  }
  function wait(C, blast) { // 마지막 스킬이 무리를 다 잡아서 칠 적이 없어요. 들판의 run으로 기다려서, 쓰러지거나 땅을 떠나면 저절로 없어져요
    if (hold) hold(); const stop = hold = F.run(DUET.late, () => { const f = body() && prey(); if (!f || !(f.boss || gapOf(f, F.me) < 2.8 || near(F.me, DUET.from).length > 2)) return; stop(); join(C, blast); });
  }
  function leapStep(m) {
    const q = leap, k = clamp((now() - q.t0) / q.secs, 0, 1), e = 1 - (1 - k) * (1 - k), p = { x: q.from.x + (q.at.x - q.from.x) * e, z: q.from.z + (q.at.z - q.from.z) * e };
    if (q.foe.alive) { q.x = q.foe.x; q.z = q.foe.z; } set(m, p, Math.sin(k * Math.PI) * DUET.hop); m.yaw = toward(p, q); slow(q.pace, q.to);
    const here = V(m.x, m.y + 0.8, m.z); if (q.last) fx('trail', q.last, here, { color: m.c, size: 0.4, secs: 0.16 }); q.last = here;
    if (k < 1) return; leap = null; cross(m, q);
  }
  function cross(m, q) { // 두 빛이 같은 자리에서 엇갈려요
    const me = F.me, i = who(m), c = SIGN[i].ink || m.c, T = up(q, 1), far = (p) => { const a = toward(p, q), e = go(q, a, 2.6); return V(e.x, T.y + 0.25, e.z); };
    for (const [p, col] of [[me, q.C], [m, c]]) { const s = V(p.x, p.y + 0.9, p.z), e = far(p); fx('trail', s, e, { color: col, size: 0.4, secs: 0.42 }); fx('trail', s, e, { color: '#fffaf0', size: 0.1, secs: 0.3 }); }
    fx('slash', T, { angle: 0.72, size: 3.8, color: q.C, secs: 0.34, width: 1.2 }); fx('slash', T, { angle: Math.PI - 0.72, size: 3.8, color: c, secs: 0.34, width: 1.2 }); fx('impact', T, { color: c, size: 1.6, secs: 0.2 });
    snd('clang', { gain: 0.5, rate: 1.15 }); snd('swingBig', { gain: 0.5 }); m.fig.play('slashL', { wind: 0.02, hold: 0.1 }); if (q.foe.boss && q.foe.alive) { sway(q.foe, 0.3, DUET.stagger); q.foe.fig.flash(c, 0.2); }
    q.w.name = SIGN[i].name; q.w.go = true; play = begin(m, i, q);
  }
  // 기술 하나. hit는 적 하나가 받을 몫을 넘지 않게 나눠 줘요. 그래서 몇 번을 맞든 모두 더하면 표의 숫자예요
  function begin(m, i, q) {
    const Q = SIGN[i], star = 1 + DUET.grow * (mateHit(i) / MATE.k - 1), p = endPow() * star, heavy = Q.boss * (FORCE[S.job] / FORCE[0]), given = new Map(), blunt = BLUNT.has(m.D.fig.weapon), boss = q.foe.boss ? q.foe : null;
    const g = { m, Q, c: Q.ink || m.c, boss, foe: q.foe, T: boss ? { x: boss.x, z: boss.z } : thick(q, Q.r, Q.long ? m : null), a: 0, t: -0.1, n: 0, got: given, // 살짝 뒤에 시작해야 엇갈린 빛이 먼저 보여요
      hit(f, part, o) {
        if (!live(f) || !F.ok()) return; const was = given.get(f) || 0, k = Math.min(part, 1 - was); if (k < 0.004) return; given.set(f, was + k); const ix = f.ix, iz = f.iz;
        F.strike(f, F.roll((f.boss ? heavy : tough(f) ? Math.max(Q.k, heavy) : Q.k) * p * k), { by: m, zap: true, quiet: true, blunt, color: Q.ink || m.c, ...o }); if (live(f) && !(o && o.big)) { f.ix = ix; f.iz = iz; } // 잔타에는 밀리지 않아요. 밀리면 마지막 한 방이 헛쳐요
      },
      end(list, o) { (boss && live(boss) && gapOf(boss, F.me) < 12 ? [...new Set([boss, ...list])] : list).forEach((f, k) => g.hit(f, 1, { main: k < 6, big: true, ...o })); }, // 남은 몫을 다 줘요. 보스는 움직여도 빠뜨리지 않아요
    };
    g.a = toward(m, g.T); const act = ACT[Q.act](g); g.step = act.step; g.hold = act.hold; g.secs = act.secs; g.quit = act.quit; return g;
  }
  function thick(q, r, line) { let best = { x: q.x, z: q.z }, bn = near(q, r * 0.6).length; for (const f of foes) { if (!live(f) || gapOf(f, F.me) > (line ? 5.5 : DUET.view + r * 0.55)) continue; const n = near(f, r * 0.6).length; if (n > bn && (!line || sees(line, f))) { bn = n; best = { x: f.x, z: f.z }; } } const d = gapOf(best, F.me); return d > DUET.view && !line ? go(F.me, toward(F.me, best), Math.max(DUET.view, d - r * 0.55)) : best; } // 적이 가장 많이 모인 자리. 화면을 벗어나지 않게 주인공 가까이로 당기되, 그 적이 가장자리에 걸치지는 않게 해요. 줄로 뻗는 기술(line: 뻗는 사람)은 벽에 안 막힌 적을 그대로 겨눠요
  const ray = (p, a, f) => { const dx = f.x - p.x, dz = f.z - p.z; return [dx * Math.sin(a) + dz * Math.cos(a), Math.abs(dx * Math.cos(a) - dz * Math.sin(a))]; }; // 줄에서 잰 [앞으로, 옆으로]
  const pin = (g) => { for (const f of near(g.T, g.Q.r)) if (!tough(f)) f.ix = f.iz = 0; }; // 칼바람과 서리 안의 졸개는 주인공이 쳐도 밖으로 밀려나지 않아요
  const ping = (k, name = 'hit', g = 0.4) => snd(name, { gain: g, rate: k });

  const ACT = {
    cuts(g) { // 강이루: 무리를 가로지르는 곧은 칼자국 열하나. 다 그은 뒤 한꺼번에 빛나요
      const { m, T, c, Q } = g, lines = [], gap = 0.085, last = Q.n * gap + 0.14; let done = false;
      return { hold: last + 0.3, secs: last + 0.3, step(t) {
        if (!done) pin(g); while (g.n < Q.n && t >= g.n * gap) {
          const a = g.a + g.n * 2.4, l = free(T, a, Q.r - 0.4), b = free(T, a + Math.PI, Q.r - 0.4), p = go(T, a + Math.PI, b), e = go(T, a, l), h = 0.55 + (g.n % 3) * 0.3, s = up(p, h), d = up(e, h); lines.push([s, d]);
          set(m, e); m.yaw = a; m.fig.play(g.n % 2 ? 'slashL' : 'slashR', { wind: 0.02, hold: 0.05 }); fx('shade', up(p, 0), a, { secs: 0.22, color: c });
          fx('trail', s, d, { color: c, size: 0.24, secs: 0.85 }); ping(1 + g.n * 0.06, 'swing', 0.42);
          for (const f of near(T, Q.r)) if (ray(T, a, f)[1] < 0.9) g.hit(f, 0.05, { main: g.n % 3 === 0, clip: g.n % 2 ? 'slashL' : 'slashR' }); g.n++;
        }
        if (done || t < last) return; done = true; const p = go(T, g.a + Math.PI, Math.min(1.4, free(T, g.a + Math.PI, 1.4))); set(m, p); m.yaw = g.a; m.fig.play('draw', { wind: 0.04, hold: 0.22 });
        for (const [s, d] of lines) { fx('trail', s, d, { color: '#ffffff', size: 0.14, secs: 0.26 }); fx('trail', d, s, { color: c, size: 0.42, secs: 0.36 }); } fx('ring', up(T, 0.06), { color: c, size: Q.r * 2.1, secs: 0.4, flat: true }); snd('clang', { gain: 0.45, rate: 1.4 }); snd('hitBig', { gain: 0.6 }); F.shake(0.022); g.end(near(T, Q.r));
      } };
    },
    dance(g) { // 연하린: 그림자와 둘이 마주 돌며 좁혀 들어와요. 끝에 꽃잎이 크게 터져요
      const { m, T, c, Q } = g, secs = 1.25; let la = null, lb = null, st = 0, sp = 0, done = false; fx('petals', up(T, 0.1), { n: 18, r: Q.r, secs: 1.3, color: c }); fx('ring', up(T, 0.06), { color: c, size: Q.r * 2.1, secs: 0.5, flat: true });
      return { hold: secs + 0.25, secs: secs + 0.25, step(t, dt) {
        const k = clamp(t / secs, 0, 1), th = g.a + Math.PI + k * k * 4 + k * 9, R = Q.r * 0.9 * (1 - 0.66 * k);
        if (k < 1) {
          pin(g); const a = go(T, th, R), b = go(T, th + Math.PI, R); set(m, a, 0.15 * Math.abs(Math.sin(t * 14))); m.yaw = th + 1.9; const A = up(a, 0.85), B = up(b, 0.85); if (la) { fx('trail', la, A, { color: c, size: 0.5, secs: 0.42 }); fx('trail', lb, B, { color: '#fff0f6', size: 0.5, secs: 0.42 }); } la = A; lb = B;
          if ((st -= dt) <= 0) { st = 0.09; fx('shade', up(b, 0), th + Math.PI + 1.9, { secs: 0.24, color: c }); } if ((sp -= dt) <= 0) { sp = 0.3; m.fig.play('spin', { wind: 0.08, hold: 0.04 }); }
          while (g.n < Q.n && t >= (g.n + 0.5) * (secs / Q.n)) { for (const f of near(T, Q.r)) g.hit(f, 0.07, { main: g.n % 2 === 0, clip: g.n % 2 ? 'slashL' : 'slashR' }); ping(1 + g.n * 0.05, 'swing', 0.35); g.n++; } return;
        }
        if (done) return; done = true; m.fig.play('cheer', { wind: 0.05, hold: 0.25 }); fx('petals', up(T, 0.1), { n: 24, r: Q.r * 1.25, secs: 0.9, color: c }); fx('petals', up(T, 0.1), { n: 24, r: Q.r * 0.8, secs: 0.8, color: '#fff0f6' }); fx('burst', up(T, 0.05), { color: c, size: 4, secs: 0.6 }); fx('ring', up(T, 0.06), { color: c, size: Q.r * 2.3, secs: 0.42, flat: true }); snd('swingBig', { gain: 0.7, rate: 1.2 }); snd('hitBig', { gain: 0.5 }); F.shake(0.016); g.end(near(T, Q.r));
      } };
    },
    pierce(g) { // 마휘: 몸을 던져 한 줄로 꿰뚫고, 돌아서서 다시 꿰뚫으며 돌아와요
      const { m, c, Q } = g, s0 = { x: m.x, z: m.z }, a = g.a, L = Math.max(1.5, free(s0, a, Q.long)), met = [new Set(), new Set()], e0 = go(s0, a, L), A = [0.14, 0.56], D = 0.2; let last = null, lay = 0; m.fig.play('thrust', { wind: 0.1, hold: 0.3 });
      return { hold: 1, secs: 1, step(t) {
        const back = t >= A[1] - 0.1, u = clamp((t - A[back ? 1 : 0]) / D, 0, 1), run = back ? L * (1 - u) : L * u; if (lay === (back ? 1 : 0) && t >= A[lay]) {
          lay++; const p = back ? e0 : s0, y = back ? a + Math.PI : a; if (back) m.fig.play('thrust', { wind: 0.03, hold: 0.25 }); fx('lance', up(p, 0.9), up(go(p, y, L + 1.4), 0.9), { color: c, size: 2, secs: D, kind: 'pike' }); fx('crescent', up(p, 0.8), y, { long: L + 1, color: c, size: 2.4, secs: 0.3 }); fx('ring', up(p, 0.9), { color: c, size: 2.2, secs: 0.25 }); snd('swingBig', { gain: 0.7, rate: back ? 1.1 : 0.9 });
        }
        set(m, go(s0, a, run)); m.yaw = back ? a + Math.PI : a; const here = V(m.x, m.y + 0.85, m.z); if (last && u > 0) { fx('trail', last, here, { color: c, size: 0.5, secs: 0.5 }); fx('trail', last, here, { color: '#fffaf0', size: 0.13, secs: 0.4 }); } last = here;
        if (u <= 0) return; for (const f of foes) { if (!live(f) || met[back ? 1 : 0].has(f)) continue; const [x, y] = ray(s0, a, f); if (y > Q.r + (f.boss ? 0.5 : 0) || x < -1 || x > L + 1.4 || (back ? x < run - 0.3 : x > run + 0.6)) continue; met[back ? 1 : 0].add(f); g.hit(f, 0.5, { main: true, big: true, clip: 'thrust' }); if (!tough(f)) { F.shove(f, Math.sin(m.yaw) * 0.8, Math.cos(m.yaw) * 0.8); toss(f, 0.6, 0.35); } ping(rnd(0.9, 1.1), 'hitBig', 0.35); }
        if (back && u >= 1 && !g.n) { g.n = 1; fx('ring', up(m, 0.06), { color: c, size: 2.6, secs: 0.35, flat: true }); g.end([]); }
      } };
    },
    quake(g) { // 석파: 높이 뛰어올라 산만 한 주먹을 내리꽂아요. 뛰는 동안 무리가 옮겨 갔으면 내려꽂기 바로 앞에 다시 겨눠요
      const { m, T, c, Q } = g, s0 = { x: m.x, z: m.z }, p1 = go(T, toward(T, s0), 1.1), hitAt = 0.56; let fell = false, down1 = false; fx('dust', up(s0, 0.05), { n: 12, size: 1.1 }); m.fig.play('upper', { wind: 0.05, hold: 0.1 }); snd('swingBig', { gain: 0.5, rate: 0.8 });
      return { hold: 1.1, secs: 1.1, step(t) {
        const u = clamp(t / hitAt, 0, 1), y = u < 0.6 ? 3.4 * Math.sin((u / 0.6) * Math.PI * 0.5) : 3.4 * (1 - ((u - 0.6) / 0.4) ** 2); set(m, { x: s0.x + (p1.x - s0.x) * u, z: s0.z + (p1.z - s0.z) * u }, y); m.yaw = toward(m, T);
        if (boss(g)) { T.x = g.boss.x; T.z = g.boss.z; }
        if (!fell && t > hitAt - 0.28) { fell = true; if (!g.boss) { const n = thick(live(g.foe) ? g.foe : T, Q.r), p = go(n, toward(n, m), 1.1); T.x = n.x; T.z = n.z; for (const k of ['x', 'z']) { p1[k] = p[k]; s0[k] = (m[k] - p[k] * u) / (1 - u); } } m.fig.play('overhead', { wind: 0.26, hold: 0.3 }); fx('fist', up(T, 0.05), m.yaw, { kind: 'drop', size: 2.2, secs: 0.28, stay: 0.22, color: c }); }
        if (down1 || t < hitAt) return; down1 = true; fx('burst', up(T, 0.05), { color: c, size: g.boss ? 2.4 : 5, secs: g.boss ? 0.3 : 0.6 }); fx('ring', up(T, 0.06), { color: c, size: Q.r * 2.3, secs: 0.45, flat: true }); fx('dust', up(T, 0.05), { n: 20, size: 1.6 }); snd('quake', { gain: 0.6 }); snd('boom', { gain: 0.7, rate: 0.8 }); F.shake(0.032);
        const list = near(T, Q.r); g.end(list, { clip: 'overhead' }); for (const f of list) toss(f, 1.9, 0.75); if (g.boss && g.boss.alive) sway(g.boss, 0.34, DUET.stagger);
      } };
    },
    frost(g) { // 설무: 넓은 서리가 퍼지며 다 얼고, 한꺼번에 부서져요
      const { m, T, c, Q } = g, snap = 0.78; let froze = false, done = false; m.fig.play('cheer', { wind: 0.06, hold: 0.45 });
      const ice = (f) => { if (tough(f)) { f.cold = Math.max(f.cold || 0, 1.6); return; } f.stunT = Math.max(f.stunT || 0, snap + 0.1 - g.t); f.iced = clock() + snap - g.t; f.fig.flash('#9fe2ff', snap); };
      return { hold: 1.1, secs: 1.1, step(t) {
        if (!froze && t >= 0) {
          froze = true; const list = near(T, Q.r).sort((p, q) => gapOf(p, F.me) - gapOf(q, F.me)); fx('ring', up(T, 0.06), { color: c, size: Q.r * 2.2, secs: 0.45, flat: true }); fx('vortex', up(T, 0.05), { r: Q.r, secs: 0.7, color: '#e6f9ff', turns: 0.8 }); snd('crisp', { gain: 0.6 }); snd('skill', { gain: 0.35, rate: 1.3 });
          for (let k = 0; k < 5; k++) { const p = go(T, g.a + k * 1.257, Q.r * 0.72); fx('crystal', up(p, 0), { r: 0.75, h: 1, n: 5, secs: snap, color: c }); }
          list.forEach((f, k) => { ice(f); g.hit(f, 0.15, { main: k < 4 }); if (k < 7) fx('crystal', V(f.x, f.y, f.z), { r: f.boss ? 1.5 : 0.85, h: f.boss ? 1.5 : 1.25, n: 7, secs: snap, color: c }); });
        }
        if (froze && !done) pin(g); if (froze && !done && t < snap) for (const f of near(T, Q.r)) if (!g.got.has(f)) { ice(f); g.hit(f, 0.15, {}); } // 늦게 들어온 적도 얼어요
        if (!g.n && t > snap - 0.16) { g.n = 1; m.fig.play('slashR', { wind: 0.15, hold: 0.2 }); } if (done || t < snap) return; done = true;
        fx('ring', up(T, 0.06), { color: '#f2fcff', size: Q.r * 2.4, secs: 0.35, flat: true }); fx('burst', up(T, 0.05), { color: c, size: 4.6, secs: 0.5 }); const list = near(T, Q.r); list.forEach((f, k) => { if (k < 8) fx('spark', V(f.x, f.y + 0.8, f.z), { n: 9, color: '#dff6ff', power: 1.2 }); f.iced = 0; f.cold = 1.6; }); snd('crack', { gain: 0.8 }); snd('crisp', { gain: 0.7, rate: 0.8 }); snd('hitBig', { gain: 0.5 }); F.shake(0.022); g.end(list);
      } };
    },
    storm(g) { // 뇌광: 벼락이 되어 적에서 적으로 아홉 번 건너뛰어요
      const { m, c, Q } = g, line = [], gap = 0.1, last = Q.n * gap + 0.1; let at = V(m.x, m.y + 1, m.z), done = false, p = { x: m.x, z: m.z }; const pool = near(F.me, Q.r); while (pool.length && line.length < Q.n) { pool.sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)); p = pool.shift(); line.push(p); }
      const many = Math.max(1, Math.ceil(Q.n / Math.max(1, line.length))), met = new Set();
      return { hold: last + 0.35, secs: last + 0.35, step(t) {
        while (g.n < Q.n && t >= g.n * gap) {
          const k = g.n++; let f = line[k % Math.max(1, line.length)]; if (!f || !live(f)) f = near(F.me, Q.r).sort((a, b) => (g.got.get(a) || 0) - (g.got.get(b) || 0))[0];
          const q = f || go(g.T, k * 2.4, 1.6), a = Math.atan2(q.x - at.x, q.z - at.z), e = up(q, 1); fx('bolt', at, e, { color: c, secs: 0.26, width: 0.95 }); if (k % 2 === 0) fx('bolt', V(q.x + rnd(-1, 1), e.y + 7, q.z - 1), up(q, 0.1), { color: '#fff6c0', secs: 0.24, width: 0.8 }); fx('ring', up(q, 0.06), { color: c, size: 1.9, secs: 0.3, flat: true }); fx('shade', V(m.x, m.y, m.z), a, { secs: 0.24, color: c });
          const s = go(q, a, 0.7); set(m, F.blocked(s.x, s.z) ? q : s, 0.25); m.yaw = a + Math.PI; m.fig.play(k % 2 ? 'slashL' : 'slashR', { wind: 0.02, hold: 0.05 }); ping(0.95 + k * 0.06, 'zap', 0.42); if (f) { met.add(f); g.hit(f, 1 / many, { main: true, big: true }); } at = e;
        }
        if (done || t < last) return; done = true; const q = { x: at.x, z: at.z }; for (let k = 0; k < 3; k++) fx('bolt', V(q.x + (k - 1) * 1.6, at.y + 8, q.z - 1), up(go(q, k * 2.1, k ? 1.1 : 0), 0.1), { color: k ? c : '#fffbe0', secs: 0.36, width: 1.25 }); fx('impact', up(q, 0.5), { color: c, size: 2.8 }); fx('ring', up(q, 0.06), { color: c, size: 5, secs: 0.42, flat: true }); m.fig.play('overhead', { wind: 0.03, hold: 0.25 }); m.y = F.ground(m.x, m.z); snd('boom', { gain: 0.6, rate: 1.2 }); snd('zap', { gain: 0.5, rate: 0.8 }); F.shake(0.022); g.end([...met]);
      } };
    },
    mist(g) { // 초련: 독 안개를 깔아 두고 싸움으로 돌아가요. 들어온 적은 계속 중독돼요
      const { m, T, c, Q } = g, r = g.boss ? 2.3 : Q.r, gap = Q.secs / Q.n; let on = false; m.fig.play('throw', { wind: 0.1, hold: 0.25 }); snd('poison', { gain: 0.6 });
      return { hold: 0.75, secs: Q.secs + 0.1, quit() { marsh(null); }, step(t) {
        if (t < 0.1) return; if (!on) { on = true; fx('splash', up(T, 0.05), { color: c, size: r, secs: 0.45 }); fx('cloud', up(T, 0.1), { r, secs: 1.6, color: c }); fx('dart', V(m.x, m.y + 1, m.z), up(T, 0.3), { secs: 0.12, color: c }); fx('ring', up(T, 0.06), { color: c, size: r * 2.2, secs: 0.5, flat: true }); }
        if (boss(g)) { T.x = g.boss.x; T.z = g.boss.z; }
        marsh(T, r * Math.min(1, t * 4), c, Math.min(1, (Q.secs - t) * 2.5), t);
        while (g.n < Q.n && t >= 0.1 + g.n * gap) {
          const list = near(T, r), k = g.n++; if (k % 2 === 0) fx('smoke', up(go(T, k * 1.9, r * 0.5), 0.6), { n: 7, color: c }); if (k % 3 === 1) fx('cloud', up(T, 0.1), { r: r * 0.9, secs: 1.4, color: c });
          for (let j = 0; j < 3; j++) { const f = list[(k + j * 2) % Math.max(1, list.length)]; if (f && (j < list.length || g.boss)) fx('snake', up(go(T, k * 1.3 + j * 2.1, r), 0.15), V(f.x, f.y + 0.9, f.z), { secs: 0.3, color: j ? c : '#b77adf', size: 1.15 }); }
          for (const f of list) { g.hit(f, 1 / Q.n, { main: k % 2 === 0, big: k === 0 }); F.taint(f, 1); } if (list.length) ping(0.9 + k * 0.03, 'poison', 0.28);
        }
        if (g.boss && g.n >= Q.n && !g.last) { g.last = true; g.end([]); }
      } };
    },
    crack(g) { // 고탄: 땅을 내리쳐 길게 갈라요. 틈에서 불기둥이 차례로 솟아요
      const { m, c, Q } = g, s0 = { x: m.x, z: m.z }, a = g.a, L = Math.max(4, free(s0, a, Q.long)), A = 0.28, met = new Set(); let on = false, node = 0; m.fig.play('overhead', { wind: A, hold: 0.4 });
      return { hold: 1.1, secs: 1.1, step(t) {
        set(m, s0, t < A ? 0.9 * Math.sin(clamp(t / A, 0, 1) * Math.PI) : 0); m.yaw = a; if (t < A) return;
        if (!on) { on = true; split(go(s0, a, 0.8), a, L); F.shake(0.032); snd('quake', { gain: 0.7 }); snd('boom', { gain: 0.6, rate: 0.85 }); fx('impact', up(go(s0, a, 0.9), 0.4), { color: c, size: 2.4 }); fx('dust', up(go(s0, a, 0.9), 0.05), { n: 16, size: 1.4 }); }
        const head = clamp((t - A) / 0.42, 0, 1) * (L + 0.8); while (node < 8 && head >= (node + 0.5) * ((L + 0.8) / 8)) { const p = go(s0, a, (node + 0.5) * ((L + 0.8) / 8) + 0.6); fx('splash', up(p, 0.05), { color: node % 2 ? '#ffd36a' : c, size: 2.2, secs: 0.45 }); fx('spark', up(p, 0.4), { n: 7, color: c, power: 1.2 }); if (node % 2) fx('dust', up(p, 0.05), { n: 5, size: 1 }); node++; }
        for (const f of foes) { if (!live(f) || met.has(f)) continue; const [x, y] = ray(s0, a, f); if (y > Q.r + (f.boss ? 0.5 : 0) || x < -0.6 || x > head + 0.8) continue; met.add(f); g.hit(f, 1, { main: true, big: true }); f.burn = 3; f.burnQ = Math.max(f.burnQ || 0, F.stat.atk * 0.12 * mateHit(who(m))); toss(f, 1.7, 0.7); ping(rnd(0.85, 1), 'hitBig', 0.35); }
        if (t > A + 0.5 && !g.n) { g.n = 1; g.end([]); if (g.boss && g.boss.alive) sway(g.boss, 0.24, DUET.stagger); }
      } };
    },
  };
  const boss = (g) => !!g.boss && g.boss.alive; // 겨루는 보스를 따라가야 하는지

  function marsh(p, r, c, k, t) { // 독이 깔린 바닥. 옅게, 붉은 자리보다 먼저 그려서 경고가 가려지지 않아요
    if (!p || view.rest || !(k > 0)) { if (swamp) for (const q of swamp) q.visible = false; return; } if (!swamp) swamp = [flat(0, 1, 48, { opacity: 0.3 }), flat(0.94, 1, 64, { opacity: 0.8 }), flat(0.9, 1, 48, { opacity: 0.4 })];
    swamp.forEach((q, i) => { const w = i < 2 ? 1 : (t * 0.6) % 1; q.visible = true; q.renderOrder = 1; q.material.color.set(i ? c : '#5f9a2c'); q.material.opacity = k * (i === 0 ? 0.34 : i === 1 ? 0.85 : 0.5 * (1 - w)); q.scale.setScalar(Math.max(0.01, r * w)); q.position.set(p.x, F.ground(p.x, p.z) + 0.04 + i * 0.005, p.z); });
  }

  // ───────── 갈라진 땅 ─────────
  function makeRift() {
    const mk = (o) => { const q = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, toneMapped: false, fog: false, ...o })), ix = []; for (let i = 0; i < NODE; i++) { const b = i * 2; ix.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } q.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array((NODE + 1) * 6), 3)); q.geometry.setIndex(ix); q.frustumCulled = false; q.visible = false; q.renderOrder = 1; ctx.scene.add(q); return q; };
    const dark = mk({ color: '#1c0d08', opacity: 0.85 }), hot = mk({ color: '#ff9a2e', opacity: 1 });
    const G = new THREE.BufferGeometry(), P = [], C = [], tri = (x0, z0, w, h, low, top) => { for (const [x, y, z, r, gg, b] of [[-x0 * w, 0, -z0 * w, ...low], [x0 * w, 0, z0 * w, ...low], [0, h, 0, ...top]]) { P.push(x, y, z); C.push(r, gg, b); } };
    for (const [w, h, low, top] of [[0.5, 1, [1, 0.5, 0.1], [0.72, 0.1, 0.02]], [0.27, 0.66, [1, 0.9, 0.5], [1, 0.45, 0.08]]]) for (let k = 0; k < 4; k++) { const q = (k * Math.PI) / 4; tri(Math.cos(q), Math.sin(q), w, h, low, top); } G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    const M = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, toneMapped: false, fog: false });
    const fire = Array.from({ length: view.low ? 5 : FIRE }, () => { const q = new THREE.Mesh(G, M); q.visible = false; q.renderOrder = 4; ctx.scene.add(q); return q; }); return { dark, hot, fire, t: -1, h: [] };
  }
  function split(p, a, L) { // p에서 a쪽으로 L미터를 갈라요
    if (view.rest) return; if (!rift) rift = makeRift(); const R = rift, sx = Math.sin(a), cz = Math.cos(a); R.t = 0; let side = 0;
    for (let i = 0; i <= NODE; i++) {
      const u = i / NODE, w = 0.42 * Math.min(1, (1 - u) * 3.5) * (0.7 + 0.3 * Math.min(1, u * 6)) * rnd(0.75, 1.2); side = i ? (i % 2 ? 1 : -1) * rnd(0.1, 0.28) : 0; const x = p.x + sx * L * u + cz * side, z = p.z + cz * L * u - sx * side;
      [[R.dark, 1.5, 0.03], [R.hot, 0.62, 0.045]].forEach(([q, k, y]) => { const at = q.geometry.attributes.position, d = w * k; for (const s of [-1, 1]) { const X = x + cz * d * s, Z = z - sx * d * s; at.setXYZ(i * 2 + (s > 0 ? 1 : 0), X, F.ground(X, Z) + y, Z); } at.needsUpdate = true; });
    }
    R.fire.forEach((q, i) => { const u = (i + 0.6) / R.fire.length, o = rnd(-0.16, 0.16); q.position.set(p.x + sx * L * u + cz * o, 0, p.z + cz * L * u - sx * o); q.position.y = F.ground(q.position.x, q.position.z); q.rotation.y = rnd(TAU); q.userData.u = u; R.h[i] = rnd(1.7, 2.5); });
  }
  function riftStep(dt) {
    const R = rift; if (!R || R.t < 0) return; R.t += dt; const t = R.t, n = Math.min(NODE, Math.ceil((t / 0.42) * NODE)) * 6, off = clamp((t - 0.95) / 0.5, 0, 1);
    for (const q of [R.dark, R.hot]) { q.visible = off < 1; q.geometry.setDrawRange(0, n); } R.dark.material.opacity = 0.85 * (1 - off); R.hot.material.opacity = 1 - clamp((t - 0.6) / 0.6, 0, 1);
    R.fire.forEach((q, i) => { const k = (t - q.userData.u * 0.42) / 0.62; q.visible = k > 0 && k < 1; if (!q.visible) return; const h = Math.min(1, k * 6) * (1 - k * k); q.scale.set(0.9 - 0.35 * k, Math.max(0.01, R.h[i] * h), 0.9 - 0.35 * k); q.rotation.y += dt * 5; });
    if (off >= 1) { R.t = -1; for (const q of R.fire) q.visible = false; }
  }

  // ───────── 구원 ─────────
  function save(f) { // 쓰러질 한 방이에요. 막아섰으면 참
    const m = body(), me = F.me, R = DUET.save; if (!DUET.on || !m || !F.ok() || guard || down()) return false; const b = H.boss(), duel = b && b.state === 'fight' ? b : null; if (duel ? duel.helped : clock() < saveAt) return false;
    if (duel) duel.helped = true; saveAt = clock() + R.every; safe = clock() + R.ward; F.ctx.heroHp = F.stat.hp * R.hp; cut();
    const a = Math.hypot(f.x - me.x, f.z - me.z) > 0.2 ? toward(me, f) : me.yaw, old = V(m.x, m.y + 0.8, m.z), i = who(m); let p = go(me, a + 0.62 * (Math.sin(a) < 0 ? 1 : -1), 1.05); if (F.blocked(p.x, p.z)) p = go(me, a, 0.5); // 살짝 비껴 서야 주인공에게 가려지지 않아요
    set(m, p); m.yaw = a; m.v = m.ix = m.iz = 0;
    const pace = calm() ? R.still : R.slow, at = V(m.x + Math.sin(a) * 0.45, m.y + 1, m.z + Math.cos(a) * 0.45), c = m.c; guard = { t: 0, to: now() + pace[1], pace, fresh: true, a, by: f, i };
    fx('trail', old, V(m.x, m.y + 0.8, m.z), { color: c, size: 0.7, secs: 0.3 }); H.setLoop(m, 'guard'); m.fig.play('block', { wind: 0.02, hold: 0.42 }); m.fig.flash(c, 0.05);
    fx('impact', at, { color: c, size: 1.7, secs: 0.16 }); fx('slash', at, { angle: 0.75, size: 2.7, color: c, secs: 0.2, width: 0.9 }); fx('slash', at, { angle: Math.PI - 0.75, size: 2.7, color: c, secs: 0.2, width: 0.9 }); fx('ring', at, { color: c, size: 4.2, secs: 0.16 }); fx('ring', V(me.x, me.y + 0.06, me.z), { color: c, size: R.r * 2, secs: 0.4, flat: true }); fx('burst', V(me.x, me.y + 0.05, me.z), { color: c, size: 3, secs: 0.4 });
    fx('word', '구원', { p: V(me.x, me.y + me.fig.height + 2.9, me.z), cls: 'gold', secs: 0.8 }); F.ui('bubble', m.fig.head, pick(SIGN[i].say), 2.4); snd('clang', { gain: 1, rate: 0.85 }); snd('gong', { gain: 0.4, rate: 1.2 }); F.shake(0.03); slow(pace, guard.to); return true;
  }
  function throwBack(q) { // 덤비던 것들을 밀어내요. 보스는 휘청이고 치려던 것이 끊겨요
    const me = F.me, R = DUET.save; for (const f of foes.slice()) {
      if (!live(f)) continue; if (f.boss) { H.dropBlow(f); H.halt(R.rest); sway(f, 0.42, 0.7); f.rest = Math.max(f.rest || 0, 1); f.fig.flash(body().c, 0.3); continue; } if (f !== q.by && gapOf(f, me) > R.r) continue;
      H.dropSlam(f); const a = toward(me, f), k = tough(f) ? 0.5 : 1; f.hit = 0; F.shove(f, Math.sin(a) * R.push * k, Math.cos(a) * R.push * k); if (f.mode === 'come') f.fig.play('hit', { wind: 0.05 }); toss(f, 0.8, 0.45); f.hurt = Math.max(f.hurt, R.stun * k);
    }
    H.dropTraps(); // 바닥에서 터지려던 것도 같이 걷어요
  }
  function guardStep(m, dt) {
    const q = guard; if (q.fresh) { q.fresh = false; throwBack(q); } q.t += dt; slow(q.pace, q.to); m.yaw = q.a; if (q.t < 0.42 || now() < q.to) return; guard = null; kneelWho = q.i; kneelTill = clock() + DUET.save.kneel; going = false; fx('dust', V(m.x, m.y + 0.05, m.z), { n: 6, size: 0.8 });
  }
  function kneelStep(m, dt) { // 주인공 곁에서 숨을 골라요. 멀어지면 절뚝이며 따라가요
    const me = F.me, d = gapOf(m, me); if (d > 11) { fx('smoke', V(m.x, m.y + 0.8, m.z), { n: 8 }); set(m, go(me, me.yaw + 2.5, 1.5)); settle(m); going = false; }
    H.drift(m, dt); going = going ? d > 1.7 : d > 3.2; if (going) H.turnTo(m, F.freeDir(m, toward(m, me), 0.6), 8, dt); H.speedTo(m, going ? Math.min(4.6, d * 1.4) : 0, 14, 20, dt); H.glide(m, dt); H.keepOff(m); H.shoo(m, me.x, me.z, 0.9); H.gait(m, 'kneel', 0.4); m.y = damp(m.y, F.ground(m.x, m.z), 16, dt);
  }

  // ───────── 나머지 ─────────
  function cut() { // 하던 합격을 멈춰요. 주인공의 마무리는 남겨서 터뜨려요
    if (leap) { leap.w.to = 0; leap.w.go = true; leap = null; } if (play) { if (play.secs > play.hold) fog = play; else if (play.quit) play.quit(); play = null; }
  }
  function slip(dt) { // 떠오른 적과 휘청이는 보스
    for (let i = airs.length - 1; i >= 0; i--) { const q = airs[i], f = q.f, u = (q.t += dt) / q.secs; if (!f.alive || f.hop > 0 || u >= 1) { airs.splice(i, 1); if (f.alive) fx('dust', V(f.x, f.y + 0.05, f.z), { n: 4, size: 0.7 }); continue; } f.fig.root.position.y = f.y + 4 * q.h * u * (1 - u); }
    for (let i = tilts.length - 1; i >= 0; i--) { const q = tilts[i], u = (q.t += dt) / q.secs; if (u >= 1) { tilts.splice(i, 1); q.b.fig.root.rotation.x = 0; continue; } q.b.fig.root.rotation.x = -q.a * Math.sin(Math.min(1, u * 2.4) * Math.PI * 0.5) * (1 - u * u); }
  }
  function run(g, dt) { if (g.t > 90) return false; g.t += dt; try { g.step(g.t, dt); } catch (e) { g.t = 99; throw e; } return g.t < g.secs; }
  function step(dt) { // 몸을 여기서 움직였으면 참. 그 프레임에는 mate.js가 쉬어요
    const m = body(); if (!DUET.on || !m) return false; slip(dt); riftStep(dt); if (fog && !run(fog, dt)) { if (fog.quit) fog.quit(); fog = null; }
    if (guard) guardStep(m, dt); else if (leap) leapStep(m); else if (play) { const g = play; if (!run(g, dt)) { play = null; settle(m); } else if (g.t >= g.hold) { play = null; fog = g; settle(m); return false; } }
    else if (kneelWho >= 0 && who(m) === kneelWho) {
      if (down()) kneelStep(m, dt); else { kneelWho = -1; H.setLoop(m, 'guard'); m.fig.play('draw', { wind: 0.12, hold: 0.2 }); fx('ring', V(m.x, m.y + 0.06, m.z), { color: m.c, size: 2.6, secs: 0.4, flat: true }); snd('cue', { gain: 0.25, rate: 1.3 }); return false; }
    } else return false;
    H.put(m); m.fig.speed = Math.abs(m.v); m.fig.update(dt); return true;
  }
  function ring(foot, dt) { // 발밑의 고리: 차오르는 만큼 밝은 줄이 돌고, 다 차면 빛나요. 무릎 꿇은 동안은 옅어요
    const m = body(); if (!DUET.on || !m) { fill.visible = halo.visible = false; return; }
    const low = down() || !!guard, k = clamp(1 - (readyAt - clock()) / DUET.cool, 0, 1), on = k >= 1 && !low && !play && !leap, y = F.ground(m.x, m.z); beat += dt; foot.visible = true; foot.position.set(m.x, y + 0.05, m.z); foot.material.opacity = low ? 0.16 : on ? 0.75 : 0.26;
    fill.visible = !low && k > 0.02; fill.position.set(m.x, y + 0.055, m.z); fill.material.color.set(m.c); fill.material.opacity = on ? 1 : 0.9; fill.geometry.setDrawRange(0, Math.round(48 * k) * 6); const s = on ? 0.56 * (1 + 0.05 * Math.sin(beat * 5)) : 0.56; fill.scale.setScalar(s);
    halo.visible = on; halo.position.set(m.x, y + 0.052, m.z); halo.scale.setScalar(s); halo.material.color.set(m.c); halo.material.opacity = 0.34 + 0.2 * Math.sin(beat * 5);
    if (on && !full) { full = true; fx('ring', V(m.x, y + 0.06, m.z), { color: m.c, size: 2.4, secs: 0.45, flat: true }); } // 다 찬 순간
  }
  function stop() { // 동료가 자리를 떴어요
    cut(); if (fog) { if (fog.quit) fog.quit(); fog = null; } guard = null; for (const q of tilts) q.b.fig.root.rotation.x = 0; tilts.length = airs.length = 0; fill.visible = halo.visible = false;
    if (rift) { rift.t = -1; rift.dark.visible = rift.hot.visible = false; for (const q of rift.fire) q.visible = false; }
  }

  // ───────── 뒤를 지킨다 ─────────
  function eye(f, big) { // 이 적을 얼마나 더 가깝다고 칠지(m). 등 뒤에서 치려는 적과, 가장자리의 활과 치료를 먼저 봐요
    if (!DUET.on || f.boss) return 0; const E = DUET.eye, me = F.me, back = f.d < E.near && Math.abs(angDiff(me.yaw, toward(me, f))) > E.back, wind = f.hit > 0 || !!f.blow || !!f.cast; let k = 0;
    if (f.role === 'bow' || f.role === 'heal') k += E.far; if (wind) k += back ? E.behind : E.wind; else if (back) k += E.wind; if (wind && big) k += E.wind; if (f === H.aimed()) k -= E.same; return k;
  }
  const reach = (f) => (DUET.on && (f.role === 'bow' || f.role === 'heal') ? DUET.eye.reach : 0);
  function foil(f) { // 큰 한 방이 졸개가 치려던 것을 끊어요
    if (!DUET.on || tough(f) || !live(f) || !(f.hit > 0 || f.blow || f.cast)) return; H.dropSlam(f); f.hit = 0; F.later(0, () => { if (live(f)) f.hurt = Math.max(f.hurt, DUET.foil); }); fx('impact', V(f.x, f.y + f.fig.height * 0.7, f.z), { color: '#fff6dd', size: 2, secs: 0.2 }); snd('clang', { gain: 0.28, rate: 1.3, pan: H.panOf(f) });
  }

  return { join, save, step, ring, stop, eye, reach, foil, get ward() { return clock() < safe; } };
}
