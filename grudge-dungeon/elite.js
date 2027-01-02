/* 마왕성 정복기: 정예의 힘 열 가지. 힘마다 다르게 걷게 만들고, 눈에 보이는 빈틈이 하나씩 있고, 쓰러질 때 그 힘이 무리에게 터진다.
 * 숫자는 ELITE, 하는 일은 EPOWER. field.js 가 층을 돌리면서 부른다(give, step, lead, tick, hit, dead, auto, 그리기 셋).
 * ELITE.on 을 끄면 field.js 의 empower 와 modStep 이 34판처럼 움직인다.
 * 붉은 자리는 모두 W.zones 에 깔고 own 을 붙인다: 쓰던 정예가 기절하거나 얼거나 쓰러지면 함께 사라진다. */
'use strict';
const ELITE = {
  on: true,
  rest: [2.2, 3.2], big: 1.2, loot: 0.55, // rest: 한 번 쓰고 쉬는 시간(초), big: 몸집 배수, loot: 터지는 장면이 지나고 장비가 튀어나오기까지(초)
  // 좋은 장비로는 0.3초에 쓰러져 힘을 한 번도 못 보였다. 그래서 짧은 사이에 잃는 체력에 둑을 둔다.
  // full: 한꺼번에 받아 내는 몫, rate: 1초에 다시 차는 몫(최대 체력의 배수), over: 그 위로 넘친 피해에 곱하는 수와 한 번에 잃는 끝, heavy: 세 번째 공격, 기술, 필살기일 때(0.25초에 한 번). 빈틈을 보인 동안에는 둑이 없다
  tough: { full: 0.34, rate: 0.3, over: [0.34, 0.05], heavy: [0.7, 0.16] }, first: [0.25, 0.6], // first: 깨어나 처음 쓰기까지
  from: ['haste', 'lava', 'ward'], // 1~3층에는 읽기 쉬운 셋만
  at: [['haste', 'drum', 'ward'], ['blink', 'link', 'lava'], ['thorn', 'mark', 'ward', 'haste'], ['frost', 'split', 'blink', 'link']], // 지역마다
  lone: [['haste', 'lava', 'mark'], ['blink', 'lava', 'thorn'], ['thorn', 'mark', 'haste'], ['frost', 'split', 'blink']], // 무리 없이 나오는 정예(투기장, 지옥문, 의식)
  pairs: [['drum', 'link'], ['lava', 'thorn'], ['frost', 'mark'], ['blink', 'mark'], ['ward', 'drum'], ['haste', 'split'], ['link', 'mark'], ['blink', 'split']], // 21층부터 둘씩. 첫째가 이름과 빛깔을 정한다
  // c 빛깔, dmg 사람이 입는 피해(공격력의 배수), own 제 편 졸개가 잃는 체력의 몫, kin 무리가 있어야 하는 힘, still 꼭 서서 쓴다, far 이 거리 안에서 쓴다
  lava: { c: '#ff6220', far: 300, still: true, r: 46, T: 1.05, gap: 0.55, eye: 90, burn: 2.5, dmg: 0.85, own: 0.35, blast: 130 }, // eye: 몸에서 이만큼 안에는 떨어지지 않는다
  frost: { c: '#8fdcff', far: 215, still: true, n: 6, len: 225, wd: 15, T: 1, gap: 0.62, dmg: 0.85, blast: 170, ice: 2.5, vul: 1.5 },
  blink: { c: '#8b54ff', far: 200, still: true, half: 0.5, half2: 0.62, back: 88, gap: 0.5, T: 0.95, dmg: 0.95, own: 0.35, cut: 0.65 }, // back: 내 등 뒤 이만큼에서 솟는다
  split: { c: '#8fe04a', n: 4, few: 2, hp: 0.8, gap: 0.5 },
  haste: { c: '#2fe0c0', far: 300, still: true, T: [0.95, 0.7, 0.7], past: 130, len: 340, run: 0.17, dmg: 1, own: 0.5, tired: 1.6, vul: 1.6, gift: 4, fast: 1.35 }, // past: 나를 지나쳐 더 달리는 거리
  ward: { c: '#ffcf4a', kin: true, r: 120, out: 0.5, stun: 1.6 },
  mark: { c: '#ff4fa0', far: 330, r: 52, T: 1.6, lock: 0.76, dmg: 1.1, own: 0.7, hop: 6, near: 300 }, // lock: 떨어지기 이만큼 전에 바닥에 박힌다
  link: { c: '#dfe6f2', kin: true, far: 320, still: true, n: 6, share: 0.35, wd: 20, T: [1, 0.85], dmg: 1, snap: 0.3 },
  drum: { c: '#c9813a', kin: true, beat: 2, T: 1.05, step: 46, hits: 7, dmg: 1.15, r: 76, flee: 3, vul: 1.3 },
  thorn: { c: '#d23a56', far: 125, still: true, r: 80, max: 130, add: 6, T: 1.3, lock: 0.6, dmg: 1.15, own: 0.4, bare: 1.5, vul: 1.6, fly: 8 },
};
const EPOWER = (K, X) => { // X: 보스에게는 없고 정예에게만 필요한 것 { stun, ice, drop, num, body, want }
  const { TAU, calm, rnd, pick, chance, clamp, at, turnTo, ahead, lineUp, wedge, foe, fit, wake, kill, foes, go, burst, splat, txt, el, snd, buzz } = K;
  const S = () => K.W.ep || (K.W.ep = { who: null, free: 0, jobs: [], ef: [], kids: [] }); // who: 지금 힘을 쓰는 정예(하나씩만), free: 다음 차례가 열리는 때, jobs: 조금 뒤에 할 일, ef: 번쩍이는 그림, kids: 갈라져 나온 것들
  const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), quake = (v) => { if (!calm) K.quake(v); };
  const job = (t, f) => { const s = S(); if (s.jobs.length < 60) s.jobs.push({ t, f }); };
  const show = (T, f, t) => { const s = S(); if (s.ef.length > 46) s.ef.shift(); s.ef.push({ t: -(t || 0), T: calm ? T * 0.7 : T, f }); };
  const ring = (x, y, r, col, T, t) => { if (K.W.bolts.length < 110) K.W.bolts.push({ k: 'ring', x, y, r, t: -(t || 0), T: T || 0.4, col }); };
  const bolt = (x, y, x2, y2, col, T) => { if (K.W.bolts.length < 110) K.W.bolts.push({ k: 'cut', x, y, x2, y2, t: 0, T: T || 0.26, col }); };
  let DT = 0; // 이번 걸음의 길이(초)
  const live = (o) => o && !o.gone && o.hp > 0;
  const kin = (e) => (e.pack ? K.W.en.filter((o) => o.k === 'mob' && o.pack === e.pack && live(o)) : []);
  const tame = (o) => o.k === 'boss' || o.lord || o.k === 'ghost' || o.k === 'mine' || o.k === 'seal' || o.k === 'imp' || o.box; // 정예의 힘에 휩쓸리지 않는 것
  const prey = (x, y, r) => foes().filter((o) => !tame(o) && Math.hypot(o.x - x, o.y - y) < r + o.r).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y));
  const weaken = (o, m, t) => { o.vul = m; o.vulT = K.W.t + t; }; // t초 동안 m배로 다친다

  // 정예의 힘에 맞은 적. v: 졸개가 잃는 체력의 몫(정예는 그 2할)
  function harm(o, v, col, a, push) {
    if (!live(o) || tame(o)) return; wake(o); const d = o.max * (o.k === 'elite' ? v * 0.2 : v) * (o.vulT > K.W.t ? o.vul : 1); o.hp -= d; o.flash = 0.09;
    if (push) { o.kx += Math.cos(a) * push * 12 / o.r; o.ky += Math.sin(a) * push * 12 / o.r; } X.num(o, d, col, 16); burst(o.x, o.y - 6, col, 4, 170); if (o.hp <= 0) kill(o);
  }
  const under = (z, e, v, col, push) => foes().forEach((o) => { if (o === e || tame(o) || !X.covers(z, o.x, o.y, o.r)) return; harm(o, v, col, at(e, o.x, o.y), push || 120); });

  /* ---------- 누가 무엇을 지니는가 ---------- */
  function choose(e, n) {
    const W = K.W, ok = (k) => e.pack || !ELITE[k].kin, want = X.want().filter((k) => ELITE[k] && MODS[k]), here = (e.pack ? ELITE.at : ELITE.lone)[W.zi];
    if (want.length && want.every(ok)) return want.slice(0, 2); const used = new Set(); W.en.forEach((o) => { if (o.ep && !o.gone) o.mod.forEach((k) => used.add(k)); }); const fresh = (l, f) => { const q = l.filter(f); return q.length ? q : l; }; // 한 층에서는 되도록 서로 다르게
    if (n > 1) { const l = fresh(ELITE.pairs.filter((q) => q.every(ok)), (q) => !q.some((k) => used.has(k))); return pick(l.concat(l.filter((q) => here.includes(q[0])))).slice(); }
    return [pick(fresh((W.f <= 3 ? ELITE.from : here).filter(ok), (k) => !used.has(k)))];
  }
  function give(e, n) { const l = choose(e, n); wear(e, l, true); e.n = MODS[l[0]] + ' ' + e.n; if (l.includes('haste')) { e.spd *= 1.25; e.every *= 0.8; } if (l.includes('ward')) e.spd *= 0.75; return e; }
  // 힘을 입힌다. big: 몸집을 키운다. 사냥개는 제 모습 그대로다
  function wear(e, l, big) {
    e.mod = l; e.ep = { col: ELITE[l[0]].c, l: l.filter((k) => RUN[k]), i: 0, cd: rnd(...ELITE.first), dam: ELITE.tough.full, tough: !!big, on: '', t: 0, s: 0, up: 0, bt: 1.3, sb: 0, pain: [], hot: 0, blk: -9, bare: 0, grow: 0, kin: [], plain: !big };
    if (big) e.r = Math.max(e.r, Math.min(30, e.r * ELITE.big)); return e;
  }

  /* ---------- 붉은 자리 ---------- */
  const inLane = (q, x, y, m) => { const X1 = x - q.x, Y1 = y - q.y, C = Math.cos(q.a), D = Math.sin(q.a), u = X1 * C + Y1 * D; return u > 0 && u < q.len && Math.abs(Y1 * C - X1 * D) < q.wd + m * 0.4; };
  // 곧은 길 여럿을 한꺼번에. col: 차오르는 빛깔, mark: 길 위에 얹을 무늬
  function strips(e, l, T, k, col, o) {
    const z = Object.assign({ k: 'f', x: e.x, y: e.y, l, t: 0, T, dmg: e.atk * k, by: e, own: true, in: (x, y, m) => l.some((q) => inLane(q, x, y, m)), draw: (p) => {
      const c = K.c; l.forEach((q) => { c.save(); c.translate(q.x, q.y); c.rotate(q.a); c.fillStyle = 'rgba(255,60,40,.2)'; c.fillRect(0, -q.wd, q.len, q.wd * 2); c.globalAlpha = 0.42; c.fillStyle = col; c.fillRect(0, -q.wd, q.len * p, q.wd * 2); c.globalAlpha = 1; c.strokeStyle = 'rgba(255,96,64,.9)'; c.lineWidth = 2; c.strokeRect(0, -q.wd, q.len, q.wd * 2);
        if (z.arrow) { c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 3; c.lineCap = 'round'; for (let i = 0; i < 4; i++) { const x = (i / 4 + K.W.t * 1.6) % 1 * (q.len - 20) + 6; c.beginPath(); c.moveTo(x, -q.wd * 0.5); c.lineTo(x + 9, 0); c.lineTo(x, q.wd * 0.5); c.stroke(); } } c.restore(); });
    } }, o); K.W.zones.push(z); return z;
  }
  const spot = (e, x, y, r, T, k, o) => { const z = Object.assign({ k: 'c', x, y, r, t: 0, T, dmg: e.atk * k, by: e, own: true }, o); K.W.zones.push(z); return z; };

  /* ---------- 힘을 쓰는 차례 ---------- */
  // 곁에 세운 것(돔, 사슬, 북)은 늘 켜져 있고, 아래 것은 하나씩 돌아가며 쓴다. 끝났으면 true
  const RUN = {
    lava: (e, q) => { // 선 자리, 가는 길 앞, 그 사이. 몸 둘레 eye 안에는 떨어지지 않는다
      const L = ELITE.lava, W = K.W, P = K.P; if (q.s < 3 && q.t >= q.s * L.gap) {
        const p = ahead(0.65), a0 = rnd(0, TAU), g = gap(p, P) < 24 ? { x: P.x + Math.cos(a0) * 48, y: P.y + Math.sin(a0) * 48 } : p, o = q.s === 0 ? P : q.s === 1 ? g : { x: (P.x + g.x) / 2, y: (P.y + g.y) / 2 }, m = L.eye + L.r, d = gap(o, e), a = d > 1 ? at(e, o.x, o.y) : e.a;
        const x = clamp(d < m ? e.x + Math.cos(a) * m : o.x, 30, W.w - 30), y = clamp(d < m ? e.y + Math.sin(a) * m : o.y, 50, W.h - 30);
        if (Math.hypot(x - e.x, y - e.y) > m - 2) { const z = spot(e, x, y, L.r, L.T, L.dmg, { burn: L.burn, ball: [e.x, e.y - e.r * 1.6] }); z.end = () => { under(z, e, L.own, '#ff9a4a'); snd('flame', { gain: 0.7 }); }; } q.s++; burst(e.x, e.y - e.r * 1.6, '#ffb04a', 6, 150);
      } return q.t >= L.gap * 2 + L.T + 0.05;
    },
    frost: (e, q) => { // 여섯 갈래, 다음은 그 사이
      const L = ELITE.frost, P = K.P; if (q.s < 2 && q.t >= q.s * L.gap) {
        if (!q.s) q.a = at(e, P.x, P.y); const l = []; for (let i = 0; i < L.n; i++) l.push({ x: e.x, y: e.y, a: q.a + (i + q.s / 2) * TAU / L.n, len: L.len, wd: L.wd }); q.s++; snd('slit');
        strips(e, l, L.T, L.dmg, '#a8e6ff', { fx: () => { snd('crack'); quake(5); l.forEach((o) => icicles(o)); foes().forEach((o) => { if (o !== e && !tame(o) && o.k === 'mob' && l.some((w) => inLane(w, o.x, o.y, o.r))) X.ice(o, 1); }); } });
      } return q.t >= L.gap + L.T + 0.1;
    },
    blink: (e, q) => { // 그림자가 남아 베고, 몸은 등 뒤에서 솟아 한 번 더 벤다
      const L = ELITE.blink, P = K.P, d = gap(e, P); if (!q.s) { q.s = 1; q.a = at(e, P.x, P.y); q.sh = { x: e.x, y: e.y, a: q.a, t: 0 }; q.T1 = Math.max(1.05, 0.75 + (d * Math.sin(L.half) + 6) / 165); smoke(e.x, e.y); snd('dusk'); slash(wedge(e, e.x, e.y, q.a, L.half, Math.max(120, d + 48), 0, q.T1, L.dmg), e); }
      if (q.s === 1 && q.t >= L.gap) { q.s = 2; const a = at(q.sh, P.x, P.y), x = P.x + Math.cos(a) * L.back, y = P.y + Math.sin(a) * L.back; e.x = x; e.y = y; fit(e); e.a = at(e, P.x, P.y); smoke(e.x, e.y); snd('dash'); q.T2 = Math.max(L.T, q.T1 - L.gap + 0.32); slash(wedge(e, e.x, e.y, e.a, L.half2, Math.max(112, gap(e, P) + 46), 0, q.T2, L.dmg), e); }
      if (q.sh) { q.sh.t += DT; if (q.t > q.T1) { smoke(q.sh.x, q.sh.y); q.sh = null; } } return q.s === 2 && q.t >= L.gap + q.T2 + 0.06;
    },
    haste: (e, q) => { // 세 번 꿰뚫고 지쳐 선다
      const L = ELITE.haste, W = K.W, P = K.P; if (q.run) { const u = q.run, k = Math.min(1, (u.t += DT) / L.run); e.x = u.x + (u.x2 - u.x) * k; e.y = u.y + (u.y2 - u.y) * k; e.ph += DT * 40; if (k < 1) return false; q.run = null; fit(e); q.w = 0.1; if (q.s >= 3) { e.tired = L.tired; weaken(e, L.vul, L.tired); snd('growl'); burst(e.x, e.y + 6, '#cfc4b4', 10, 90); return true; } }
      if (q.z && !W.zones.includes(q.z)) q.z = null; if (q.z || (q.w = (q.w || 0) - DT) > 0) return false;
      const a = at(e, P.x, P.y), wd = Math.min(26, e.r + 4), n = Math.min(L.len, gap(e, P) + L.past), x2 = clamp(e.x + Math.cos(a) * n, 24 + e.r, W.w - 24 - e.r), y2 = clamp(e.y + Math.sin(a) * n, 44 + e.r, W.h - 24 - e.r), o = { x: e.x, y: e.y, a: Math.atan2(y2 - e.y, x2 - e.x), len: Math.max(40, Math.hypot(x2 - e.x, y2 - e.y)) + e.r * 0.6, wd };
      e.a = o.a; q.z = strips(e, [o], L.T[q.s++], L.dmg, '#5ff0d4', { arrow: true, fx: (z) => { q.z = null; q.run = { x: e.x, y: e.y, x2, y2, t: 0 }; gust(o, e); snd('dash'); quake(4); foes().forEach((m) => { if (m === e || tame(m) || !z.in(m.x, m.y, m.r)) return; const s = turnTo(o.a, at(o, m.x, m.y)) > 0 ? 1 : -1; if (m.k === 'mob') { m.stun = Math.max(m.stun, 0.5); m.wind = 0; m.act = ''; } harm(m, L.own, '#7ff5dc', o.a + s * 1.1, 430); }); } }); return false;
    },
    mark: (e, q) => { // 머리 위에 붙어 다니다가 바닥에 박히고 떨어진다. 밑에 있던 적은 세 배로 다친다
      const L = ELITE.mark, P = K.P; if (!q.s) { q.s = 1; e.a = at(e, P.x, P.y); const z = spot(e, P.x, P.y, L.r, L.T, L.dmg, { hom: L.lock, stick: true }); q.z = z; z.end = () => { q.z = null; brandHit(z.x, z.y, L.r); snd('blow'); foes().forEach((o) => { if (o !== e && X.covers(z, o.x, o.y, o.r)) harm(o, Math.max(L.own, z.dmg * 3 / o.max), '#ff8ac4', at(z, o.x, o.y), 200); }); }; bolt(e.x, e.y - e.r * 1.6, P.x, P.y - 20, L.c, 0.3); snd('slit'); }
      if (q.s === 1 && q.t >= L.T - L.lock) { q.s = 2; snd('trap'); } return q.t >= L.T + 0.05;
    },
    link: (e, q) => { // 내 곁을 지나는 가장 긴 사슬이 달아올라 훑는다. 두 번
      const L = ELITE.link, P = K.P; if (q.s < 2 && q.t >= q.s * 0.62) {
        const l = (q.tie || []).filter((o) => live(o) && o !== q.m), side = (o) => { const a = at(e, o.x, o.y), n = Math.max(gap(e, o), gap(e, P)); return Math.abs((P.y - e.y) * Math.cos(a) - (P.x - e.x) * Math.sin(a)) + (Math.cos(a - at(e, P.x, P.y)) < 0 ? 300 : 0) - n * 0.5; }, m = l.sort((a, b) => side(a) - side(b))[0];
        const a = m ? at(e, m.x, m.y) : at(e, P.x, P.y), far = Math.max(150, (m ? gap(e, m) : 0) + 50, gap(e, P) + 40), T = L.T[q.s]; q.m = m; if (m) { m.tired = Math.max(m.tired || 0, T); m.hotT = K.W.t + T; } const o = { x: e.x, y: e.y, a, len: Math.min(330, far), wd: L.wd };
        strips(e, [o], T, L.dmg, '#ffd2a0', { chain: true, fx: () => { lash(o); snd('crack'); quake(5); } }); q.s++; snd('block', { gain: 0.8, rate: 0.7 });
      } return q.t >= 0.62 + L.T[1] + 0.1;
    },
    thorn: (e, q) => { // 부풀었다가 쏟는다. 그동안 맞을수록 넓어지고, 쏟고 나면 알몸이다
      const L = ELITE.thorn; if (!q.s) { q.s = 1; q.grow = 0; q.z = spot(e, e.x, e.y, L.r, L.T, L.dmg, { fol: true }); const z = q.z; z.end = () => { q.z = null; spikes(z.x, z.y, z.r); snd('spike'); quake(6); under(z, e, L.own, '#f0e2c8', 260); }; snd('growl'); }
      if (q.z && q.z.t < q.z.T - L.lock) q.z.r += clamp(Math.min(L.max, L.r + q.grow) - q.z.r, 0, 130 * DT);
      if (q.t < L.T + 0.05) return false; q.bare = K.W.t + L.bare; e.tired = L.bare; weaken(e, L.vul, L.bare); return true;
    },
  };
  const ready = (e, k, d) => d < ELITE[k].far && (k !== 'blink' || d > 36) && (k !== 'link' || (e.ep.tie || []).some(live));
  function stopIt(e) { const q = e.ep, s = S(); if (s.who === e) { s.who = null; s.free = K.W.t + 0.3; } if (!q.on) return; q.on = ''; q.cd = rnd(...ELITE.rest); q.z = q.run = q.sh = q.m = null; q.w = 0; }
  // 깨어 있는 정예의 한 걸음. 힘에 매여 서 있으면 true: 걷지도 덤비지도 않는다
  function step(e, d, dt) {
    DT = dt; const q = e.ep, W = K.W, P = K.P, s = S(); if (P.dead) return false;
    if (q.on) {
      q.t += dt; const L = ELITE[q.on], still = L.still || q.t < 0.45;
      if (RUN[q.on](e, q)) { stopIt(e); e.act = ''; e.wind = 0; e.cd = Math.max(e.cd, 0.5); return e.tired > 0; } if (still) { e.act = 'cast'; e.wind = 0.2; if (q.on !== 'haste' && q.on !== 'blink') e.a += clamp(turnTo(e.a, at(e, P.x, P.y)), -4 * dt, 4 * dt); if (!q.run) fit(e); return true; } if (e.act === 'cast') { e.act = ''; e.wind = 0; } e.cd = Math.max(e.cd, 0.3); return false;
    }
    if (q.l.length && (q.cd -= dt) <= 0 && !e.act && !(e.tired > 0) && (!s.who || s.who === e) && W.t >= s.free) for (let i = 0; i < q.l.length; i++) { // 둘을 지녔으면 번갈아 쓴다
      const k = q.l[(q.i + i) % q.l.length]; if (!ready(e, k, d)) continue; q.i += i + 1; q.on = k; q.t = q.s = 0; s.who = e; return true;
    }
    if (e.mod.includes('drum') && q.kin.length && !e.act && d < 250) { e.a += clamp(turnTo(e.a, at(e, P.x, P.y)), -4 * dt, 4 * dt); fit(e); return true; } return false; // 북잡이는 무리 뒤에 버티고 선다
  }

  /* ---------- 무리를 부리는 힘 ---------- */
  // 정예에게 매인 졸개의 걸음. 제 뜻대로 움직이지 못하면 true
  function lead(e, d, dx, dy, dt) {
    const W = K.W, P = K.P, w = e.ldr; if (e.ec !== 'panic' && e.ec !== 'shard' && !live(w)) { e.ec = ''; return false; } if (P.dead || e.act || e.tired > 0) return false;
    const walk = (x, y, v) => { const n = Math.hypot(x, y) || 1; e.x += x / n * v * dt; e.y += y / n * v * dt; e.ph += dt * v / 9; }, face = () => { const a = Math.atan2(dy, dx); e.a += clamp(turnTo(e.a, a), -5 * dt, 5 * dt); if (e.sd != null) e.sd += clamp(turnTo(e.sd, a), -1.7 * dt, 1.7 * dt); };
    if (e.ec === 'panic') { // 북이 찢어져 달아난다
      if (W.t > e.panT) { e.ec = ''; return false; } const s = Math.sin(W.t * 7 + e.ph) * 0.7, x = -dx / d, y = -dy / d; walk(x - y * s, y + x * s, 165); e.a = Math.atan2(-dy, -dx); fit(e); return true;
    }
    if (e.ec === 'shard') { // 흩어졌다가 하나씩 뛰어든다
      const q = e.sh; q.t += dt; if (q.t < 0.62) { walk(Math.cos(q.a), Math.sin(q.a), 330 * (1 - q.t) * (q.t < 0.1 ? 1.4 : 1)); fit(e); return true; }
      if (q.t >= q.at && d < 235) { q.at = q.t + Math.max(1.5, q.g.l.filter(live).length * ELITE.split.gap); const o = ahead(0.3); e.act = 'leap'; e.wind = q.n++ ? 0.82 : 0.95; e.air = false; e.tx = o.x; e.ty = o.y; spot(e, o.x, o.y, e.r + 17, e.wind, 1.15); return true; }
      const k = clamp((d - 128) / 40, -1, 1), x = dx / d, y = dy / d; walk(x * k - y * q.o, y * k + x * q.o, 135); face(); W.en.forEach((o) => { if (o !== e && o.ec === 'shard' && gap(o, e) < 30) { e.x += (e.x - o.x) * 2 * dt; e.y += (e.y - o.y) * 2 * dt; } }); fit(e); return true;
    }
    const q = w.ep, t = e.tr[0] || '', out = gap(e, w) - ELITE.ward.r + e.r + 4, dome = w.mod.includes('ward');
    if (dome && out > 0 && gap(P, w) > ELITE.ward.r + 34) { walk(w.x - e.x, w.y - e.y, 120); face(); fit(e); return true; } // 돔 밖으로는 쫓아 나가지 않는다
    if (e.ec === 'ward') { if (gap(P, w) < ELITE.ward.r + 34 || t === 'psn' || t === 'reg') return false; e.ph += dt * 2; face(); return true; }
    if (t === 'reg' || (t === 'boom' && d < 60)) return false; if (e.hopT > 0) { e.hopT -= dt; walk(dx, dy, d > 44 ? ELITE.drum.step / 0.24 : 0); e.z = Math.max(0, Math.sin(clamp(1 - e.hopT / 0.24, 0, 1) * Math.PI) * 9); if (e.hopT <= 0) e.z = 0; fit(e); return true; } // 북소리에 한 걸음
    if (!dome && d > 215) return false; face(); return true; // 북소리가 날 때까지는 서 있는다
  }
  // 북소리: 무리가 한 걸음 내딛고 한꺼번에 찌른다
  function beat(e, q, dt) {
    const L = ELITE.drum, W = K.W, P = K.P, s = S(), d = gap(e, P);
    if (e.stun > 0) { q.sb = 0; return; } if (q.sb > 0) { if ((q.sb -= dt) > 0) return; const l = q.kin.filter((o) => o.aw && !o.bear && o.stun <= 0 && !o.act && o.tr[0] !== 'reg' && o.tr[0] !== 'boom' && gap(o, P) < (o.tr[0] === 'psn' ? 230 : 158)).sort((a, b) => gap(a, P) - gap(b, P)).slice(0, L.hits);
      l.forEach((o) => { if (o.tr[0] === 'psn') { o.act = 'spit'; o.wind = 0.4; const a = rnd(0, TAU); spot(o, P.x + Math.cos(a) * 34, P.y + Math.sin(a) * 34, 34, 1, 0.9, { lob: [o.x, o.y - 18] }); return; } lineUp(o, P.x - o.x, P.y - o.y, L.T, { len: clamp(gap(o, P) + 24, 62, 130), v: 600, dm: L.dmg }); }); if (d < 155) spot(e, e.x, e.y, L.r, 1.2, 1, { fol: true }); return; }
    if (q.on) return; if ((q.bt -= dt) > 0) return; if ((s.who && s.who !== e) || W.t < s.free || d > 420) { q.bt = 0.12; return; }
    q.bt = L.beat; q.sb = 0.24; q.hot = 1; s.free = Math.max(s.free, W.t + L.T + 0.3); ring(e.x, e.y - 8, 120, '#ffce8a', 0.45); ring(e.x, e.y - 8, 210, L.c, 0.55, 0.05); snd('drum'); if (d < 300) buzz(15); q.kin.forEach((o) => { if (o.aw && o.stun <= 0 && !o.act && o.ec === 'drum') o.hopT = 0.24; });
  }
  // 사슬: 깨어난 무리 여섯을 묶는다. 하나가 맞으면 모두 나눠 맞는다(hit 이 모아 두고 여기서 나눈다)
  function chains(e, q) {
    const L = ELITE.link; if (q.tie) q.tie = q.tie.filter((o) => { const on = live(o) && o.tie === e; if (!on && o.tie === e) o.tie = null; return on; });
    if (!q.on && (!q.tie || !q.tie.length)) { q.tie = q.kin.filter((o) => o.aw && !o.tie && gap(o, e) < 340).sort((a, b) => gap(a, e) - gap(b, e)).slice(0, L.n); if (q.tie.length) { q.tie.forEach((o) => { o.tie = e; }); q.hot = 1; snd('block', { rate: 0.8 }); } }
    if (!q.pain.length) return; const l = q.pain, sum = l.reduce((n, v) => n + v[1], 0); q.pain = []; q.hot = 1;
    q.tie.concat(e).forEach((o) => { const v = (sum - l.reduce((n, w) => n + (w[0] === o ? w[1] : 0), 0)) * L.share; if (v < 0.5 || !live(o)) return; const w = o === e ? dike(e, q, v) : v; o.hp -= w; o.flash = Math.max(o.flash, 0.05); X.num(o, w, '#ffd9a8', 13); if (o.hp <= 0) kill(o); });
  }
  // 한 층에 하나씩 도는 일: 끊긴 힘 거두기, 무리 부리기, 미뤄 둔 일
  function tick(dt) {
    const W = K.W, P = K.P, s = S(); if (W.swift > 0) { W.swift -= dt; if (P.mv && W.parts.length < 200) W.parts.push({ x: P.x + rnd(-5, 5), y: P.y + rnd(-22, 6), vx: -P.vx * 0.3, vy: -P.vy * 0.3, t: 0, T: 0.3, col: ELITE.haste.c, z: rnd(2, 4) }); }
    if (s.who && !live(s.who)) s.who = null; s.dome = W.en.filter((e) => e.ep && e.aw && live(e) && e.mod.includes('ward') && !(W.pen && !e.in));
    W.en.slice().forEach((e) => {
      const q = e.ep; if (!q || !live(e)) return; const shut = W.pen && !(e.in || e.lord); if (q.on && (e.stun > 0 || P.dead || shut)) { stopIt(e); q.cd = rnd(0.9, 1.5); } if (!e.aw || P.dead || shut) return;
      q.dam = Math.min(ELITE.tough.full, q.dam + ELITE.tough.rate * dt); q.up = Math.min(1, q.up + dt * 2.5); q.hot = Math.max(0, q.hot - dt * 5); const W1 = e.mod.includes('ward'), D1 = e.mod.includes('drum'), L1 = e.mod.includes('link'); if (!W1 && !D1 && !L1) return;
      q.kin = kin(e); if (W1 || D1) q.kin.forEach((o) => { if (o.ec || o.k !== 'mob') return; o.ec = D1 ? 'drum' : 'ward'; o.ldr = e; }); if (L1) chains(e, q); if (D1 && live(e)) beat(e, q, dt);
    });
    s.kids = s.kids.filter((g) => { const on = g.l.filter(live); if (on.length) { const o = on[on.length - 1]; g.x = o.x; g.y = o.y; o.bag = on.length === 1 && g.loot.length > 0; return true; } g.loot.forEach((it, i) => X.drop(it, g.x + (g.loot.length > 1 ? (i - 0.5) * 50 : 0), g.y, null, 0.1 + i * 0.22, { x: g.x, y: g.y })); return false; }); // 마지막 하나가 쓰러진 자리에 떨어진다
  }
  // 터지는 장면은 멈칫하거나 느려진 사이에도 제 빠르기로 흐른다. 그래서 0.9초 안에 끝난다
  function age(dt) { const s = S(), l = s.jobs; s.jobs = []; l.forEach((o) => { if ((o.t -= dt) > 0) s.jobs.push(o); else if (!K.P.dead) o.f(); }); s.ef = s.ef.filter((o) => (o.t += dt) < o.T); }
  // 적이 맞기 직전에 피해를 고친다. shut: 방금 것이 돔에 막혔는지
  let BLK = false;
  function dike(e, q, d) { // 빈틈이 아닐 때는 둑을 넘친 피해가 깎인다
    if (!q || !q.tough || e.vulT > K.W.t) return d; const L = ELITE.tough, room = q.dam * e.max, v = Math.min(d, room); q.dam = Math.max(0, q.dam - v / e.max); const big = v < d && q.heavy && K.W.t - (q.hv || -9) > 0.25, o = big ? L.heavy : L.over; if (big) q.hv = K.W.t; return v + Math.min((d - v) * o[0], e.max * o[1]);
  }
  function hit(e, d, kind) {
    BLK = false; const W = K.W, P = K.P, q = e.ep; if (q) { q.heavy = kind === 'skill' || !!P.ult || (kind === 'atk' && P.fin); if (q.on === 'thorn' && q.z && q.z.t < q.z.T - ELITE.thorn.lock && W.t - (q.hT || -9) > 0.07) { q.hT = W.t; q.grow = Math.min(ELITE.thorn.max - ELITE.thorn.r, q.grow + ELITE.thorn.add); } }
    if (e.vulT > W.t) d *= e.vul; const g = e.tie && live(e.tie) ? e.tie : q && q.tie && q.tie.length ? e : null; if (g && g.ep.pain.length < 40) g.ep.pain.push([e, d]);
    if (!tame(e)) for (const o of S().dome || []) if (live(o) && gap(o, e) < ELITE.ward.r + 4 && gap(o, P) > ELITE.ward.r) { if (W.t - o.ep.blk > 0.1) { o.ep.blk = W.t; o.ep.bx = at(o, P.x, P.y); snd('block', { gain: 0.6 }); } BLK = true; d *= ELITE.ward.out; break; } return dike(e, q, d);
  }

  /* ---------- 쓰러질 때 ---------- */
  const PAY = {
    lava: (x, y) => { const L = ELITE.lava, r = L.blast; erupt(x, y, r); ring(x, y, r, '#ffd08a', 0.45); ring(x, y, r * 0.7, '#ff6220', 0.5, 0.05); burst(x, y - 10, '#ff8a3a', 34, 420); splat(x, y, 16, 'rgba(70,26,8,.6)'); quake(11); snd('hell'); snd('blow'); prey(x, y, r).forEach((o) => harm(o, Math.hypot(o.x - x, o.y - y) < r * 0.62 ? 1.2 : 0.75, '#ff9a4a', at({ x, y }, o.x, o.y), 460)); },
    frost: (x, y) => { const L = ELITE.frost; nova(x, y, L.blast); ring(x, y, L.blast, '#dff6ff', 0.5); burst(x, y - 8, '#c8f0ff', 30, 380); quake(7); snd('shatter'); prey(x, y, L.blast).forEach((o) => { wake(o); X.ice(o, L.ice); weaken(o, L.vul, L.ice); }); },
    blink: (x, y) => { // 그림자가 가까운 것들을 꿰뚫고 지나간다
      let p = { x, y }; const done = []; for (let i = 0; i < 3; i++) job(i * 0.12, () => { const l = prey(p.x, p.y, 210), o = l.find((v) => !done.includes(v)) || l[0], a = o ? at(p, o.x, o.y) : rnd(0, TAU), x0 = p.x - Math.cos(a) * 46, y0 = p.y - Math.sin(a) * 46, n = Math.max(190, (o ? gap(o, p) : 0) + 110), w = { x: x0, y: y0, a, len: n + 46, wd: 30 }; done.push(o); shade(w); snd('slit'); snd('crit'); quake(5); foes().forEach((m) => { if (inLane(w, m.x, m.y, m.r)) harm(m, ELITE.blink.cut, '#b894ff', a, 200); }); p = { x: clamp(x0 + Math.cos(a) * n * 0.8, 30, K.W.w - 30), y: clamp(y0 + Math.sin(a) * n * 0.8, 50, K.W.h - 30) }; });
    },
    haste: (x, y) => { const L = ELITE.haste, W = K.W, P = K.P; W.swift = L.gift; whirl(x, y, 125); ring(x, y, 125, L.c, 0.4); snd('leap'); quake(5); bolt(x, y - 10, P.x, P.y - 10, L.c, 0.35); ring(P.x, P.y - 6, 54, '#b8fff0', 0.45, 0.08); prey(x, y, 125).forEach((o) => { harm(o, 0.3, '#7ff5dc', at({ x, y }, o.x, o.y), 560); if (live(o)) X.stun(o, 0.7); }); },
    ward: (x, y) => { const L = ELITE.ward; glass(x, y, L.r); ring(x, y, L.r + 20, '#fff2c0', 0.45); quake(8); snd('shatter'); snd('crack'); prey(x, y, L.r).forEach((o) => { harm(o, 0.25, '#ffe28a', at({ x, y }, o.x, o.y), 90); if (live(o)) { X.stun(o, L.stun); weaken(o, 1.3, L.stun); } }); },
    mark: (x, y) => { // 낙인이 여섯에게 옮겨붙어 한꺼번에 떨어진다
      const L = ELITE.mark, l = prey(x, y, L.near).slice(0, L.hop); snd('slit'); l.forEach((o) => show(0.3, (p) => { const u = p * p * (3 - 2 * p), X1 = x + (o.x - x) * u, Y1 = y - 20 + (o.y - y + 20) * u - Math.sin(p * Math.PI) * 46; brand(X1, Y1, 15, 1, 1); el(x + (o.x - x) * u * 0.86, y - 20 + (o.y - y + 20) * u * 0.86 - Math.sin(p * 0.9 * Math.PI) * 46, 5, 5, 'rgba(255,79,160,.5)'); })); show(0.12, (p) => l.forEach((o) => brand(o.x, o.y, 38, 1 - p * 0.3, 1)), 0.3);
      job(0.4, () => { if (l.length) { quake(8); snd('blow'); snd('kill'); } l.forEach((o) => { brandHit(o.x, o.y, 40); harm(o, 1.05, '#ff8ac4', rnd(0, TAU), 260); }); });
    },
    link: (x, y, q) => { const l = (q.tie || []).filter(live); snd('shatter'); snd('bolt'); quake(7); l.forEach((o) => { snapped(x, y - 14, o.x, o.y - 8); o.tie = null; harm(o, ELITE.link.snap, '#fff2dc', at({ x, y }, o.x, o.y), 190); if (live(o)) X.stun(o, 0.5); }); ring(x, y, 90, '#fff', 0.35); burst(x, y - 10, '#dfe6f2', 26, 360); },
    drum: (x, y, q, e) => { const L = ELITE.drum, W = K.W; ring(x, y, 190, '#ffce8a', 0.5); ring(x, y, 300, L.c, 0.6, 0.06); torn(x, y); snd('drum'); snd('crash'); quake(8); W.en.forEach((o) => { if (o.k !== 'mob' || !live(o) || !o.aw || tame(o) || (o.ldr !== e && gap(o, { x, y }) > 200)) return; o.ec = 'panic'; o.panT = W.t + L.flee; o.act = ''; o.wind = 0; o.z = 0; o.hopT = 0; weaken(o, L.vul, L.flee); }); W.zones = W.zones.filter((z) => !(z.own && z.by.ec === 'panic')); },
    thorn: (x, y) => { const L = ELITE.thorn, l = prey(x, y, 270).slice(0, L.fly); snd('spike'); quake(6); ring(x, y, 80, '#f0e2c8', 0.3); for (let i = 0; i < L.fly; i++) { const o = l[i], a = o ? 0 : i * TAU / L.fly; show(0.2, (p) => dart(x, y - 12, o ? o.x : x + Math.cos(a) * 170, o ? o.y - 8 : y + Math.sin(a) * 170, p)); } job(0.2, () => { if (l.length) snd('crit'); l.forEach((o) => harm(o, 0.7, '#f0e2c8', at({ x, y }, o.x, o.y), 330)); }); },
  };
  // 정예가 쓰러졌다. 잠깐 멈춘 뒤 제 빛깔로 터진다
  function dead(e) {
    const q = e.ep, { x, y } = e, W = K.W; stopIt(e); W.zones = W.zones.filter((z) => !(z.own && z.by === e)); flash(x, y, q.col); burst(x, y - 10, q.col, 22, 340); K.slowly(calm ? 0 : 0.16);
    e.mod.forEach((k, i) => { if (PAY[k]) job(0.12 + i * 0.12, () => PAY[k](x, y, q, e)); }); if (e.mod.includes('split')) burstOut(e, q);
  }
  function burstOut(e, q) { // 세게 쳐서 끝내면 둘만 나온다
    const L = ELITE.split, W = K.W, n = q.heavy ? L.few : L.n, g = { l: [], loot: [], x: e.x, y: e.y }, a0 = rnd(0, TAU); q.kids = g; q.gone = true;
    for (let i = 0; i < n; i++) { const o = foe('mob', e.n.replace(MODS[e.mod[0]] + ' ', ''), e.tr.filter((t) => t !== 'boom' && t !== 'reg' && t !== 'def'), W.f, e.x + Math.cos(a0 + i * TAU / n) * 8, e.y + Math.sin(a0 + i * TAU / n) * 8, 0); o.r = clamp(o.r * 0.9, 9, 13); o.hp = o.max = o.max * L.hp; o.aw = true; o.ec = 'shard'; o.dye = L.c; o.sh = { t: 0, n: 0, a: a0 + i * TAU / n, at: 1 + i * L.gap, g, o: i % 2 ? 0.8 : -0.8 }; fit(o); W.en.push(o); g.l.push(o); }
    S().kids.push(g); snd('urn'); snd('leap'); halves(e.x, e.y, e.r); ring(e.x, e.y, 70, L.c, 0.35);
  }
  // 갈라져 나온 것이 있으면 전리품은 마지막 것이 지닌다
  function keep(e, got) { const g = e.ep.kids; if (!g) return false; g.loot = got.slice(); return true; }

  /* ---------- 저절로 사냥할 때 ---------- */
  function auto() {
    const W = K.W, P = K.P, l = W.en.filter((e) => e.ep && e.aw && live(e) && gap(e, P) < 330), by = S().who; if (W.pen || (W.run && !W.run.out)) return null;
    const z = W.zones.find((q) => q.stick && q.by.hp > 0); if (z && z.t < z.T - z.hom) { let b = null, top = 1; prey(P.x, P.y, 200).forEach((o) => { if (o === z.by) return; const n = prey(o.x, o.y, 50).length; if (n > top) { top = n; b = o; } }); if (b) return go(b, 6); } // 낙인을 무리 속으로 나른다
    if (by && live(by)) { const q = by.ep, d = gap(by, P); if (q.on === 'lava' && d < 260 && d > by.r + 46) return go(by, by.r + 40); if (q.on === 'frost') { const z = W.zones.find((v) => v.by === by && v.l); if (z) { const A = TAU / ELITE.frost.n, a0 = z.l[0].a + A / 2, a = a0 + Math.round(turnTo(a0, at(by, P.x, P.y)) / A) * A, n = Math.max(64, Math.min(d, X.reach() * 0.7 + by.r)); return go({ x: by.x + Math.cos(a) * n, y: by.y + Math.sin(a) * n }, 5); } } if (q.on === 'thorn' && q.z) { const r = q.z.r + 20; if (d < r && q.z.t > q.z.T * 0.3) return go({ x: by.x + (P.x - by.x) / (d || 1) * (r + 40), y: by.y + (P.y - by.y) / (d || 1) * (r + 40) }, 4); if (d >= r && d < r + 30) return [0, 0]; } } // 용암은 파고들고, 서리는 갈래 사이에 서고, 가시는 물러선다
    const t = l.find((e) => e.vulT > W.t && e.tired > 0.25 && gap(e, P) < 240); if (t && gap(t, P) > X.reach() * 0.75 + t.r) return go(t, X.reach() * 0.7 + t.r); // 지친 놈부터
    const w = l.find((e) => e.mod.includes('ward') && gap(e, P) < 270); if (!w) return null; const n = gap(w, P); if (n < ELITE.ward.r - 56) w.ep.din = true; else if (n > ELITE.ward.r - 8) w.ep.din = false; return w.ep.din ? null : go(w, ELITE.ward.r - 60); // 돔 안으로. 깊이 들어갔다가 밖으로 나가야 다시 부른다. 경계에서 떨지 않게
  }

  /* ---------- 번쩍이는 그림 ---------- */
  const tri = (c, x, y, a, r0, r1, w) => { const u = Math.cos(a), v = Math.sin(a); c.moveTo(x + u * r0 - v * w, y + v * r0 + u * w); c.lineTo(x + u * r1, y + v * r1); c.lineTo(x + u * r0 + v * w, y + v * r0 - u * w); };
  const shapes = (c, col, f) => { c.fillStyle = col; c.beginPath(); f(); c.fill(); };
  const line = (c, col, w, ...p) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < p.length; i += 2) c[i ? 'lineTo' : 'moveTo'](p[i], p[i + 1]); c.stroke(); };
  function flash(x, y, col) { const a = rnd(0, TAU); show(0.3, (p) => { const c = K.c; c.globalAlpha = (1 - p) * (1 - p) * (calm ? 0.4 : 0.9); el(x, y - 10, 40 * (1 - p), 40 * (1 - p), '#fff'); c.globalAlpha = (1 - p) * (calm ? 0.4 : 0.9); shapes(c, col, () => { for (let i = 0; i < 9; i++) tri(c, x, y - 10, a + i * TAU / 9, 20 + p * 60, 62 + p * 100 * (i % 2 ? 1 : 0.7), 7 * (1 - p)); }); }); }
  function smoke(x, y) { const a = rnd(0, TAU); show(0.42, (p) => { const c = K.c; for (let i = 0; i < 8; i++) { const b = a + i * TAU / 8, r = 10 + p * 34; c.globalAlpha = (1 - p) * 0.75; el(x + Math.cos(b) * r, y - 14 + Math.sin(b) * r * 0.8, 15 * (1 - p * 0.5), 14 * (1 - p * 0.5), i % 2 ? '#3a1c78' : '#8b54ff'); } }); }
  function icicles(o) { const C = Math.cos(o.a), D = Math.sin(o.a); show(0.5, (p) => { const c = K.c, h = Math.min(1, p * 6) * (p > 0.6 ? (1 - p) / 0.4 : 1); for (let i = 1; i < 9; i++) { const x = o.x + C * i * o.len / 9 - D * (i % 2 ? 6 : -6), y = o.y + D * i * o.len / 9 + C * (i % 2 ? 6 : -6), k = (i % 3 ? 26 : 36) * h; shapes(c, '#7cc4f0', () => { c.moveTo(x - 7, y + 3); c.lineTo(x + 2, y - k); c.lineTo(x + 7, y + 3); }); shapes(c, '#effbff', () => { c.moveTo(x - 1, y + 3); c.lineTo(x + 2, y - k); c.lineTo(x + 6, y + 3); }); } }); }
  function slash(z, e) { // 부채꼴을 가르는 초승달
    z.fx = () => { under(z, e, ELITE.blink.own, '#b894ff', 160); snd('crit'); quake(5); show(0.26, (p) => { const c = K.c, b = z.a - z.half + z.half * 2 * Math.min(1, p * 2.2); c.globalAlpha = 1 - p; for (let i = 0; i < 3; i++) { c.strokeStyle = ['#6a35e0', '#b894ff', '#fff'][i]; c.lineWidth = [30, 15, 5][i] * (1 - p * 0.6); c.lineCap = 'butt'; c.beginPath(); c.arc(z.x, z.y, z.r * 0.72, z.a - z.half, Math.max(z.a - z.half + 0.01, b)); c.stroke(); } }); };
  }
  function gust(o, e) { const C = Math.cos(o.a), D = Math.sin(o.a); show(0.38, (p) => { const c = K.c; c.globalAlpha = (1 - p) * 0.9; for (let i = -2; i <= 2; i++) { const w = i * o.wd * 0.42, a = o.len * p * 0.7; line(c, i ? '#5ff0d4' : '#fff', i ? 5 : 8, o.x + C * a - D * w, o.y + D * a + C * w - 8, o.x + C * o.len - D * w, o.y + D * o.len + C * w - 8); } }); burst(o.x + C * o.len, o.y + D * o.len, '#a89a84', 8, 150); }
  // 낙인: 둥근 표적과 넷으로 갈라진 못. k: 진하기, lock: 바닥에 박혔는지
  function brand(x, y, r, k, lock) { const c = K.c, t = K.W.t; c.globalAlpha = k; [['rgba(40,0,22,.75)', 6], ['#ff4fa0', 3.2]].forEach(([col, w]) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.arc(x, y, r * 0.66, 0, TAU); c.stroke(); for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + (lock ? Math.PI / 4 : t * 2.4), b = lock ? 0.3 : 0.5; c.beginPath(); c.moveTo(x + Math.cos(a) * r * b, y + Math.sin(a) * r * b); c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); c.stroke(); } }); el(x, y, r * 0.17, r * 0.17, '#fff'); c.globalAlpha = 1; }
  function brandHit(x, y, r) { ring(x, y, r + 10, '#ff8ac4', 0.35); burst(x, y, '#ff4fa0', 12, 260); show(0.34, (p) => { const c = K.c, w = (1 - p) * r * 0.55; c.globalAlpha = 1 - p * p; c.fillStyle = '#ff4fa0'; c.fillRect(x - w, y - 260 * (1 - p * 0.3), w * 2, 260 * (1 - p * 0.3)); c.fillStyle = '#ffe2f0'; c.fillRect(x - w * 0.4, y - 250 * (1 - p * 0.3), w * 0.8, 250 * (1 - p * 0.3)); el(x, y, r * (0.6 + p * 0.5), r * (0.6 + p * 0.5) * 0.8, 'rgba(255,79,160,.5)'); }); }
  function lash(o) { const C = Math.cos(o.a), D = Math.sin(o.a); show(0.34, (p) => { const c = K.c; c.globalAlpha = 1 - p; [[20, '#ff8a3a'], [10, '#ffe0b0'], [4, '#fff']].forEach(([w, col]) => { const l = []; for (let i = 0; i <= 12; i++) { const k = Math.sin(i * 1.9 + p * 22) * 9 * (1 - p); l.push(o.x + C * o.len * i / 12 - D * k, o.y - 6 + D * o.len * i / 12 + C * k); } line(c, col, w * (1 - p * 0.5), ...l); }); }); for (let i = 1; i < 6; i++) burst(o.x + C * o.len * i / 6, o.y + D * o.len * i / 6, '#ffb45a', 2, 150); }
  function spikes(x, y, r) { const a = rnd(0, TAU); show(0.42, (p) => { const c = K.c, k = Math.min(1, p * 5), f = p > 0.5 ? (1 - p) * 2 : 1; c.globalAlpha = f; [['#4a1622', 9, 1], ['#e8d9be', 6, 0.97], ['#fff', 2, 0.9]].forEach(([col, w, l]) => shapes(c, col, () => { for (let i = 0; i < 18; i++) tri(c, x, y - 4, a + i * TAU / 18, r * 0.2 * k, r * k * l * (i % 2 ? 1 : 0.84), w); })); }); }
  const tongue = (c, x, y, w, h, s) => { c.moveTo(x - w, y - w * 0.3); c.bezierCurveTo(x - w * 1.25, y - h * 0.42, x - w * 0.2 + s * 0.4, y - h * 0.5, x + s, y - h); c.bezierCurveTo(x + w * 0.55 + s * 0.5, y - h * 0.62, x + w * 1.3, y - h * 0.34, x + w, y - w * 0.3); c.quadraticCurveTo(x, y + w * 0.7, x - w, y - w * 0.3); }; // 불길 한 갈래
  function erupt(x, y, r) { const a = rnd(0, TAU); show(0.62, (p) => { const c = K.c, k = Math.min(1, p * 4), f = Math.min(1, (1 - p) * 2); c.globalAlpha = f * 0.8; el(x, y, r * k, r * k, 'rgba(255,90,20,.42)'); el(x, y, r * k * 0.66, r * k * 0.66, 'rgba(255,170,60,.5)'); c.globalAlpha = f; [['#c8300a', 1, 17], ['#ff8a2a', 0.84, 12], ['#ffe28a', 0.6, 7]].forEach(([col, l, w]) => shapes(c, col, () => { for (let i = 0; i < 11; i++) { const b = a + i * TAU / 11, X1 = x + Math.cos(b) * r * 0.62 * k, Y1 = y + Math.sin(b) * r * 0.62 * k, h = (60 + (i * 37 % 45)) * l * Math.sin(Math.min(1, p * 1.5 + 0.1) * Math.PI); tongue(c, X1, Y1 + 4, w, h, Math.sin(i * 2.3 + p * 14) * 9 * l); } const h = 170 * l * Math.sin(Math.min(1, p * 1.4 + 0.12) * Math.PI); tongue(c, x, y + 8, w * 1.9, h, Math.sin(p * 12) * 14 * l); })); }); }
  function nova(x, y, r) { const a = rnd(0, TAU); show(0.6, (p) => { const c = K.c, k = Math.min(1, p * 3.6); c.globalAlpha = (1 - p) * 0.55; el(x, y, r * k, r * k, '#9fe0ff'); c.globalAlpha = Math.min(1, (1 - p) * 2); [['#5fb4ea', 11, 1], ['#e9faff', 5, 0.95]].forEach(([col, w, l]) => shapes(c, col, () => { for (let i = 0; i < 16; i++) tri(c, x, y - 4, a + i * TAU / 16, r * k * 0.34, r * k * l * (i % 2 ? 1 : 0.72), w); })); }); }
  function shade(w) { const C = Math.cos(w.a), D = Math.sin(w.a); show(0.4, (p) => { const c = K.c, u = Math.min(1, p * 2.6); c.globalAlpha = Math.min(1, (1 - p) * 1.6); c.save(); c.translate(w.x, w.y - 8); c.rotate(w.a); [['#35128a', 30], ['#8b54ff', 19], ['#fff', 6]].forEach(([col, h]) => shapes(c, col, () => { const f = h * (1 - p * 0.7); c.moveTo(w.len * Math.max(0, p - 0.3), 0); c.quadraticCurveTo(w.len * u * 0.6, -f, w.len * u, 0); c.quadraticCurveTo(w.len * u * 0.6, f, w.len * Math.max(0, p - 0.3), 0); })); c.restore(); if (p < 0.5) { el(w.x + C * w.len * u, w.y + D * w.len * u - 20, 13, 24, 'rgba(40,16,96,.85)'); el(w.x + C * w.len * u + C * 4, w.y + D * w.len * u - 30, 4, 2.4, '#e2d2ff'); } }); }
  function whirl(x, y, r) { show(0.5, (p) => { const c = K.c; c.globalAlpha = 1 - p; for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + p * 7, q = r * (0.25 + p * 0.75); [['#2fe0c0', 9], ['#e6fff9', 3]].forEach(([col, w]) => { c.strokeStyle = col; c.lineWidth = w * (1 - p * 0.6); c.lineCap = 'round'; c.beginPath(); c.arc(x, y - 6, q * (0.7 + (i % 3) * 0.15), a, a + 0.8); c.stroke(); }); } }); }
  function glass(x, y, r) { const l = []; for (let i = 0; i < 22; i++) { const a = i * TAU / 22 + rnd(-0.1, 0.1); l.push([a, rnd(0.55, 1), rnd(7, 15), rnd(0, TAU), rnd(40, 110)]); } show(0.6, (p) => { const c = K.c; c.globalAlpha = 1 - p; el(x, y, r, r, `rgba(255,226,138,${0.34 * (1 - p)})`); l.forEach(([a, k, z, s, v]) => { const q = r * k + v * p, X1 = x + Math.cos(a) * q, Y1 = y + Math.sin(a) * q - Math.sin(p * Math.PI) * 30; shapes(c, k > 0.8 ? '#fff6d8' : '#ffcf4a', () => { for (let j = 0; j < 3; j++) c.lineTo(X1 + Math.cos(s + p * 6 + j * 2.1) * z * (j ? 1 : 1.7), Y1 + Math.sin(s + p * 6 + j * 2.1) * z * (j ? 1 : 1.7)); }); }); }); }
  function snapped(x, y, x2, y2) { show(0.45, (p) => { const c = K.c, n = 9; c.globalAlpha = 1 - p; for (let i = 0; i <= n; i++) { const u = i / n, s = (i % 2 ? 1 : -1) * (14 + i * 3) * p, X1 = x + (x2 - x) * u + (y2 - y) / (Math.hypot(x2 - x, y2 - y) || 1) * s, Y1 = y + (y2 - y) * u - p * 26 + p * p * 46; c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.ellipse(X1, Y1, 6, 3.6, i + p * 9, 0, TAU); c.stroke(); } if (p < 0.35) { c.globalAlpha = 1 - p * 2.8; line(c, '#ffe0b0', 10, x, y, x2, y2); line(c, '#fff', 4, x, y, x2, y2); } }); }
  function torn(x, y) { show(0.6, (p) => { const c = K.c; c.globalAlpha = 1 - p; for (let i = 0; i < 3; i++) { c.strokeStyle = i % 2 ? '#fff2d8' : '#c9813a'; c.lineWidth = 9 * (1 - p); c.beginPath(); for (let j = 0; j <= 24; j++) { const a = j * TAU / 24, r = (60 + i * 52) * (0.4 + p) + (j % 2 ? 9 : -9); c.lineTo(x + Math.cos(a) * r, y - 6 + Math.sin(a) * r); } c.stroke(); } [-1, 1].forEach((s) => { c.save(); c.translate(x + s * (12 + 70 * p), y - 30 - Math.sin(p * Math.PI) * 50); c.rotate(s * p * 6); el(0, 0, 15, 11, '#7a4420'); el(0, -3, 13, 8, '#ecd2a4'); c.restore(); }); }); }
  function dart(x, y, x2, y2, p) { const c = K.c, a = Math.atan2(y2 - y, x2 - x), X1 = x + (x2 - x) * p, Y1 = y + (y2 - y) * p; shapes(c, 'rgba(240,226,200,.4)', () => tri(c, X1, Y1, a + Math.PI, -6, 44, 5)); shapes(c, '#5a1a28', () => tri(c, X1, Y1, a, -12, 24, 7)); shapes(c, '#fff4dc', () => tri(c, X1, Y1, a, -10, 20, 4)); }
  function halves(x, y, r) { show(0.4, (p) => { const c = K.c; c.globalAlpha = 1 - p; [-1, 1].forEach((s) => { c.save(); c.translate(x + s * p * 46, y - r - Math.sin(p * Math.PI) * 16); c.rotate(s * p * 1.5); shapes(c, '#8fe04a', () => c.arc(0, 0, r * 1.25, s > 0 ? -Math.PI / 2 : Math.PI / 2, s > 0 ? Math.PI / 2 : Math.PI * 1.5)); line(c, '#efffd8', 3, 0, -r * 1.2, s * 5, -r * 0.5, s * -3, 0, s * 5, r * 0.5, 0, r * 1.2); c.restore(); }); }); }

  /* ---------- 몸에 붙는 표시 ---------- */
  // 몸 뒤에 그리는 것. 멀리서도 무슨 정예인지 이것과 빛깔로 알아본다
  const BACK = {
    lava: (c, x, y, s, f, t) => { el(x, y + 8 * s, 19 * s, 9 * s, 'rgba(255,90,20,.35)'); [-13, -7, 0, 7, 13].forEach((u, i) => { const h = (12 + (i % 2) * 6) * s * (1 + Math.sin(t * 9 + i * 1.9) * 0.18), X1 = x + u * s, Y1 = y - 9 * s, w = 5.5 * s; [['#d8340c', 1], ['#ff9a2e', 0.68], ['#ffe28a', 0.36]].forEach(([col, k]) => shapes(c, col, () => { c.moveTo(X1 - w * k, Y1); c.quadraticCurveTo(X1 - w * k, Y1 - h * 0.5 * k, X1 + Math.sin(t * 7 + i) * 3, Y1 - h * k - 7 * s * k); c.quadraticCurveTo(X1 + w * k, Y1 - h * 0.5 * k, X1 + w * k, Y1); })); }); },
    frost: (c, x, y, s) => { [[-2.6, 24], [-2.1, 28], [-1.57, 32], [-1.04, 28], [-0.54, 24]].forEach(([a, l]) => { shapes(c, '#4f9fd8', () => tri(c, x, y - 12 * s, a, 7 * s, l * s, 5.4 * s)); shapes(c, '#dff6ff', () => tri(c, x + 1, y - 12 * s, a, 8 * s, l * s * 0.94, 2.4 * s)); }); },
    blink: (c, x, y, s, f, t, e) => { [3, 2, 1].forEach((i) => X.body(e, x - f * i * 9 * s + Math.sin(t * 3 + i) * 3, y + Math.sin(t * 4 + i * 1.7) * 2, '#3b1690', 1, 0.52 - i * 0.12)); },
    split: (c, x, y, s, f, t, e) => { const k = (3.5 + (1 - e.hp / e.max) * 6) * s + Math.sin(t * 6) * 1.6; [-1, 1].forEach((u) => X.body(e, x + u * k, y, '#8fe04a', 1, 0.55)); },
    haste: (c, x, y, s, f, t, e) => { if (e.tired > 0) return; for (let i = 0; i < 5; i++) { const u = (t * 1.9 + i * 0.23) % 1, Y1 = y - (2 + i * 7) * s, X1 = x - f * (9 + u * 20) * s; c.globalAlpha = (1 - u) * 0.95; line(c, i % 2 ? '#eafffa' : '#2fe0c0', 3.4, X1, Y1, X1 - f * (17 + (i % 2) * 8) * s, Y1 + Math.sin(t * 5 + i) * 2); } c.globalAlpha = 1; },
    ward: (c, x, y, s, f, t) => { c.strokeStyle = '#ffcf4a'; c.lineWidth = 3; c.beginPath(); c.arc(x, y - 21 * s, 12.5 * s, 0, TAU); c.stroke(); shapes(c, '#fff2c0', () => { for (let i = 0; i < 8; i++) tri(c, x, y - 21 * s, i * TAU / 8 + t * 0.5, 12.5 * s, (i % 2 ? 16 : 19.5) * s, 2.2 * s); }); },
    mark: (c, x, y, s) => brand(x, y - 17 * s, 22 * s, 0.95, 0),
    link: (c, x, y, s) => el(x, y - 10 * s, 20 * s, 23 * s, 'rgba(223,230,242,.2)'),
    drum: (c, x, y, s, f, t, e) => { const q = e.ep, b = q.sb > 0 ? 1.22 : 1 + Math.max(0, 0.5 - q.bt) * 0.16, X1 = x - f * 14 * s, Y1 = y - 16 * s; c.save(); c.translate(X1, Y1); c.scale(b, b); c.rotate(-f * 0.25); el(0, 0, 15 * s, 17 * s, '#4a2812'); el(-f * 2 * s, 0, 13 * s, 15.5 * s, '#a8642a'); el(-f * 3.6 * s, 0, 10.6 * s, 13 * s, q.hot > 0.3 ? '#fff' : '#f0dab0'); el(-f * 3.6 * s, 0, 4 * s, 5 * s, '#b8482a'); for (let i = 0; i < 8; i++) { const a = i * TAU / 8; el(-f * 2 * s + Math.cos(a) * 12 * s, Math.sin(a) * 14.4 * s, 1.5 * s, 1.5 * s, '#ffe2a0'); } c.restore(); },
    thorn: (c, x, y, s, f, t, e) => { const q = e.ep, up = q.on === 'thorn' ? 1 + Math.min(1, q.t) * 0.55 + Math.sin(t * 50) * 0.05 : 1; if (q.bare > K.W.t) return; for (const [col, w, l] of [['#4a1220', 4.6, 1], ['#f0e2c8', 2.8, 0.95]]) shapes(c, col, () => { for (let i = 0; i < 13; i++) tri(c, x, y - 11 * s, i * TAU / 13 + 0.24, 8 * s, (i % 2 ? 25 : 30) * s * up * l, w * s); }); },
  };
  // 몸 앞에 그리는 것
  const FRONT = {
    lava: (c, x, y, s, f, t) => { for (let i = 0; i < 5; i++) { const u = (t * 0.9 + i * 0.21) % 1; c.globalAlpha = 1 - u; el(x + Math.sin(i * 2.4 + t) * 14 * s, y - (4 + u * 38) * s, 2.3, 2.3, i % 2 ? '#ffe28a' : '#ff8a32'); } c.globalAlpha = 1; },
    split: (c, x, y, s) => line(c, '#f2ffdc', 2.4, x + 1, y - 27 * s, x - 3 * s, y - 20 * s, x + 2.5 * s, y - 13 * s, x - 2.5 * s, y - 6 * s, x + 1, y + 2 * s),
    link: (c, x, y, s) => { [[-0.5, -12], [0.5, -6]].forEach(([a, h]) => { for (let i = -2; i <= 2; i++) { const X1 = x + Math.cos(a) * i * 5.2 * s, Y1 = y + h * s + Math.sin(a) * i * 5.2 * s; c.lineWidth = 4; c.strokeStyle = '#3c4252'; c.beginPath(); c.ellipse(X1, Y1, 3.9 * s, 2.3 * s, a, 0, TAU); c.stroke(); c.lineWidth = 2; c.strokeStyle = '#f4f8ff'; c.stroke(); } }); },
  };
  const sign = (L, e, x, y) => { if (e.ep.plain || e.gone) return; const c = K.c, s = e.r / 12, f = Math.cos(e.a) >= 0 ? 1 : -1; for (let i = e.mod.length - 1; i >= 0; i--) if (L[e.mod[i]]) { c.save(); L[e.mod[i]](c, x, y, s, f, K.W.t, e); c.restore(); } };

  /* ---------- 바닥과 허공 ---------- */
  const near = (e, m) => Math.abs(e.x - K.P.x) < 230 + m && Math.abs(e.y - K.P.y) < 440 + m;
  function chain(c, x, y, x2, y2, hot) { // 사슬 한 줄
    const d = Math.hypot(x2 - x, y2 - y) || 1, n = Math.max(2, Math.min(26, Math.round(d / 11))), a = Math.atan2(y2 - y, x2 - x), sag = hot ? 0 : Math.min(16, d * 0.07), pts = []; for (let i = 0; i <= n; i++) pts.push(x + (x2 - x) * i / n, y + (y2 - y) * i / n + Math.sin(i / n * Math.PI) * sag);
    line(c, hot ? 'rgba(255,150,70,.55)' : 'rgba(214,228,255,.3)', hot ? 15 : 9, ...pts); for (const [col, w] of [['#262b38', 5], [hot ? '#fff0d0' : '#cdd7ea', 2.2]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); for (let i = 0; i <= n; i++) { const X1 = pts[i * 2], Y1 = pts[i * 2 + 1], b = a + (i % 2 ? 0.5 : -0.2), rx = i % 2 ? 6 : 4.4; c.moveTo(X1 + Math.cos(b) * rx, Y1 + Math.sin(b) * rx); c.ellipse(X1, Y1, rx, i % 2 ? 3.4 : 2.2, b, 0, TAU); } c.stroke(); }
  }
  function floor() {
    const W = K.W, P = K.P, c = K.c; if (!W.ep) return;
    W.en.forEach((e) => {
      const q = e.ep; if (!q || !live(e) || !e.aw || !near(e, 200)) return;
      if (q.on === 'lava') { const r = ELITE.lava.eye, k = Math.min(1, q.t * 4); c.globalAlpha = k; el(e.x, e.y, r, r, 'rgba(120,214,255,.13)'); c.strokeStyle = 'rgba(190,236,255,.85)'; c.lineWidth = 2.5; c.setLineDash([12, 9]); c.beginPath(); c.arc(e.x, e.y, r, W.t * 0.8, W.t * 0.8 + TAU); c.stroke(); c.setLineDash([]); c.globalAlpha = 1; } // 여기 안에는 떨어지지 않는다
      if (e.mod.includes('ward')) { const inn = gap(e, P) < ELITE.ward.r, r = ELITE.ward.r * (0.3 + 0.7 * q.up), g = c.createRadialGradient(e.x, e.y, r * 0.55, e.x, e.y, r); g.addColorStop(0, 'rgba(255,207,74,0)'); g.addColorStop(1, `rgba(255,207,74,${inn ? 0.14 : 0.3})`); el(e.x, e.y, r, r, g); }
      if (e.mod.includes('drum') && e.stun <= 0) { const u = q.sb > 0 ? 1 : clamp(1 - q.bt / ELITE.drum.beat, 0, 1), r = e.r * 2.1; c.lineWidth = 7; c.strokeStyle = 'rgba(0,0,0,.5)'; c.beginPath(); c.ellipse(e.x, e.y + 8, r, r * 0.6, 0, 0, TAU); c.stroke(); c.lineWidth = 4.5; c.strokeStyle = u > 0.8 ? '#fff' : '#ffc46a'; c.beginPath(); c.ellipse(e.x, e.y + 8, r, r * 0.6, 0, -Math.PI / 2, -Math.PI / 2 + TAU * u); c.stroke(); }
      if (q.sh) X.body(e, q.sh.x, q.sh.y, '#1d0a52', 1, 0.9, q.sh.a);
      if (e.vulT > W.t && e.tired > 0) { const u = clamp(e.tired / ELITE.haste.tired, 0, 1), r = e.r * 1.9; el(e.x, e.y + 8, r, r * 0.6, 'rgba(255,226,122,.25)'); c.lineWidth = 5; c.strokeStyle = '#ffe27a'; c.beginPath(); c.ellipse(e.x, e.y + 8, r, r * 0.6, 0, -Math.PI / 2, -Math.PI / 2 + TAU * u); c.stroke(); } // 빈틈이 얼마나 남았는지
    });
    W.en.forEach((o) => { const e = o.tie; if (!e || !live(e) || !e.ep || !live(o) || !near(o, 120)) return; const q = e.ep; chain(c, e.x, e.y - e.r, o.x, o.y - 6, q.hot > 0.1 || o.hotT > W.t); el(o.x, o.y + 6, o.r * 1.15, o.r * 0.6, 'rgba(223,230,242,.3)'); });
  }
  function over() {
    const W = K.W, P = K.P, c = K.c; if (!W.ep) return;
    W.zones.forEach((z) => { if (z.ball && z.t >= 0) { const p = clamp(z.t / z.T, 0, 1), x = z.ball[0] + (z.x - z.ball[0]) * p, y = z.ball[1] + (z.y - z.ball[1]) * p - Math.sin(p * Math.PI) * 120; el(x, y, 19, 19, 'rgba(255,110,30,.35)'); el(x, y, 12, 12, '#7a2408'); el(x - 2, y - 2, 8, 8, '#ff8a2e'); el(x - 3, y - 3, 3.6, 3.6, '#fff0b8'); } if (z.stick) { const lock = z.t >= z.T - z.hom; if (!lock && !P.dead) { const y = P.y - 74 + Math.sin(W.t * 7) * 3; line(c, 'rgba(255,79,160,.6)', 2.5, P.x, y + 16, P.x, P.y - 48); brand(P.x, y, 18, 1, 0); } brand(z.x, z.y, z.r * (lock ? 0.9 : 0.6), lock ? 1 : 0.5, lock ? 1 : 0); } });
    W.en.forEach((e) => {
      const q = e.ep; if (e.bag && live(e)) { const y = e.y - e.r * 2.2 - 8 + Math.sin(W.t * 6) * 2 - (e.z || 0); el(e.x, y, 13, 13, 'rgba(255,206,90,.3)'); el(e.x, y, 7, 7.6, '#b4832f'); el(e.x - 1.6, y - 1, 4.6, 5.4, '#e6bb62'); K.box(e.x - 2.6, y - 11, 5.2, 5, 1.5, '#6f4a1c'); } // 전리품을 지닌 마지막 하나
      if (e.ec === 'panic' && live(e)) for (let i = 0; i < 2; i++) { const u = (W.t * 2.6 + i * 0.5 + e.ph) % 1; c.globalAlpha = 1 - u; el(e.x + (i ? 1 : -1) * (7 + u * 9), e.y - e.r * 2.4 - u * 10, 2.2, 3.4, '#bfe9ff'); c.globalAlpha = 1; }
      if (!q || !live(e) || !e.aw || !near(e, 160)) return;
      if (e.mod.includes('ward')) { const inn = gap(e, P) < ELITE.ward.r, r = ELITE.ward.r * (0.3 + 0.7 * q.up), h = W.t - q.blk, n = 14; c.globalAlpha = inn ? 0.45 : 1; c.lineWidth = 7; c.strokeStyle = 'rgba(255,190,60,.28)'; c.beginPath(); c.arc(e.x, e.y, r, 0, TAU); c.stroke(); c.lineWidth = 2.5; c.strokeStyle = '#ffe08a'; c.beginPath(); c.arc(e.x, e.y, r, 0, TAU); c.stroke(); for (let i = 0; i < n; i++) { const a = i * TAU / n + W.t * 0.25; c.lineWidth = 5; c.strokeStyle = '#fff2c0'; c.beginPath(); c.arc(e.x, e.y, r, a, a + 0.13); c.stroke(); } if (!inn) { c.lineWidth = 2; c.strokeStyle = 'rgba(255,244,206,.5)'; c.beginPath(); c.arc(e.x, e.y, r * 0.86, -2.5, -1.75); c.stroke(); } if (h < 0.16) { c.globalAlpha = 1 - h / 0.16; c.lineCap = 'round'; c.lineWidth = 12; c.strokeStyle = '#fff'; c.beginPath(); c.arc(e.x, e.y, r, q.bx - 0.35, q.bx + 0.35); c.stroke(); } c.globalAlpha = 1; }
      if (e.vulT > W.t && e.tired > 0) for (let i = 0; i < 3; i++) { const a = W.t * 5 + i * TAU / 3; el(e.x + Math.cos(a) * e.r * 1.1, e.y - e.r * 2.5 + Math.sin(a) * 4, 3.6, 3.6, '#ffe27a'); }
    });
    W.ep.ef.forEach((o) => { if (o.t < 0) return; c.save(); o.f(clamp(o.t / o.T, 0, 1)); c.restore(); });
  }
  // 횃불이 닿지 않는 데서도 제 빛깔로 비친다
  function glow() {
    const W = K.W, P = K.P, c = K.c; c.globalCompositeOperation = 'lighter';
    W.en.forEach((e) => { if (!e.ep || e.ep.plain || !live(e) || !near(e, 60) || gap(e, P) < 120) return; const r = e.r * 3.2, k = clamp((gap(e, P) - 120) / 160, 0, 1) * (e.aw ? 1 : 0.7), y = e.y - e.r, g = c.createRadialGradient(e.x, y, 0, e.x, y, r); g.addColorStop(0, e.ep.col); g.addColorStop(1, e.ep.col + '00'); c.globalAlpha = 0.3 * k; c.fillStyle = g; c.fillRect(e.x - r, y - r, r * 2, r * 2); c.globalAlpha = 1; X.body(e, e.x, e.y, e.ep.col, 0.5, 0.42 * k); }); c.globalCompositeOperation = 'source-over';
  }
  return { give, wear, step, lead, tick, age, hit, shut: () => BLK, dead, keep, auto, floor, over, glow, back: (e, x, y) => sign(BACK, e, x, y), front: (e, x, y) => sign(FRONT, e, x, y) };
};
