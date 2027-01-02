// 사냥의 박자를 움직이는 곳: 대두목, 연속 처치 구슬, 일망타진의 몫, 비석과 폭풍, 소굴의 물결, 재주를 부리는 졸개. 숫자와 표는 hunt.js에 있어요.
// field.js가 makeHunt(F, H)로 만들어서 한 프레임에 한 번 step을 부르고, 제 일을 하다가 한 줄씩 물어봐요. 몸과 길과 바닥의 붉은 자리는 field.js의 것을 빌려 써요.
// 자동 사냥에 끼어드는 데는 셋이에요: prefer(누구부터 칠지), lead(치면서 어디로 다가갈지), goal(칠 적이 없을 때 어디로 갈지). 탑에서는 모두 쉬어요.
import { THREE, S, V, view, arena, TAU, clamp, damp, rnd, rint, pick, chance, angDiff, canvasTex, dotTex, capped, fmtNum, buzz } from './core.js';
import { FOES, STAGES, stageNow, starGain, gainCoin, killPay, daeOf, daePrize } from './data.js';
import { makeFigure } from './figure.js';
import { HUNT, CLAN, rolesOf } from './hunt.js';
import { EVENT } from './voice.js';
import { firstHorde } from './first.js';

const flat = (color, opacity) => new THREE.MeshBasicMaterial({ color, opacity, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, toneMapped: false, fog: false });
const glowing = (color, opacity, map = null) => new THREE.MeshBasicMaterial({ color, map, opacity, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, toneMapped: false, fog: false });
const rays = () => canvasTex(4, 64, (g) => { const r = g.createLinearGradient(0, 0, 0, 64); r.addColorStop(0, '#000'); r.addColorStop(0.5, '#444'); r.addColorStop(1, '#fff'); g.fillStyle = r; g.fillRect(0, 0, 4, 64); }); // 위로 갈수록 옅어지는 빛기둥
const carve = () => canvasTex(64, 128, (g) => { // 비석에 새긴 획
  g.fillStyle = '#000'; g.fillRect(0, 0, 64, 128); g.strokeStyle = '#fff'; g.lineWidth = 4; g.lineCap = 'round';
  for (let i = 0; i < 4; i++) { const y = 20 + i * 30; for (const [a, b, c, d] of [[14, -6, 50, -6], [32, -12, 32, 10], [[18, 46][i % 2], 2, [48, 16][i % 2], 9], [16, 9 - i, 26, 2]]) { g.beginPath(); g.moveTo(a, y + b); g.lineTo(c, y + d); g.stroke(); } }
});
const CUTS = [64, 26]; // 둥근 띠를 나눈 수: 둘레, 안팎
const SPILL = [[-1.1, -1.9], [1.3, -1.3], [-1.3, -0.7], [1.4, -0.1], [-1.1, 0.6], [0.8, 1.3]]; // 대두목이 떨군 장비가 놓이는 자리(m). 이름이 겹치지 않게 앞뒤로 하나씩 어긋나요

export function makeHunt(F, H) {
  const { dae: DAE, orb: ORB, sweep: SWEEP, stone: STONE, wave: WAVE, role: ROLE, thick: THICK } = HUNT, { ctx, foes, fx, snd } = F, scene = ctx.scene, BRIGHT = ctx.renderer ? ctx.renderer.toneMappingExposure : 1;
  const off = () => !!arena.on;
  const up = (x, z, h = 0.08) => V(x, F.ground(x, z) + h, z), gap = (p) => Math.hypot(p.x - F.me.x, p.z - F.me.z), over = (h = 0.2) => V(F.me.x, F.me.y + F.me.fig.height + h, F.me.z);

  // ───────── 나눠 쓰는 셈 ─────────
  const rich = () => (storm && !off() ? STONE.exp : 1); // 경험치에 곱하는 값
  function pay(exp, coin, big = 0) { // 졸개 몇 마리 몫을 더해요. 전직 앞이라 레벨이 막혀 있으면 경험치 대신 은자로 줘요. big이 있으면 얻은 경험치를 그만큼 크게 바로 띄워요. 돌려주는 값은 받은 은자
    const P = killPay(), st = F.stat, c = coin + (capped() ? exp : 0); if (!capped() && exp > 0) H.exp(P.exp * exp * (1 + st.exp) * rich(), big);
    return c > 0 ? gainCoin(P.coin * c * (1 + st.coin + starGain(stageNow().i))) : 0;
  }
  // 주인공에게서 a~b m 떨어지고 곧게 트인 자리. see가 1이면 화면에 보이는 데를, -1이면 안 보이는 데를 먼저 골라요. way가 있으면 그쪽부터 물어봐요
  function edge(a, b, see = 0, way = null) {
    const me = F.me, a0 = way === null ? rnd(TAU) : way; let best = null, bs = 1e9;
    for (let i = 0; i < 20 && bs >= 20; i++) {
      const k = a0 + (way === null ? i * 2.4 : (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.32), r = rnd(a, b), x = me.x + Math.sin(k) * r, z = me.z + Math.cos(k) * r; if (F.blocked(x, z) || !F.clearTo(x, z)) continue;
      const s = see && H.onScreen(x, z) !== see > 0 ? 20 + i : i; if (s < bs) { bs = s; best = { x, z }; }
    }
    return best;
  }
  function lay(g, x, z, r) { // 비탈에 맞게 눕혀요. field.js의 붉은 자리와 같은 셈이에요
    const y = F.ground(x, z), h = (a, b) => { const v = F.ground(x + a, z + b); return Number.isFinite(v) ? v : y; }, n = r * 0.72, back = h(0, -n), fore = h(0, n), left = h(-n, 0), right = h(n, 0);
    g.rotation.set(-Math.atan2(fore - back, n * 2), 0, Math.atan2(right - left, n * 2), 'YXZ'); g.position.set(x, 0.075 + Math.max(y, (back + fore + left + right) / 4), z); g.scale.set(r, 1, r);
  }

  // ───────── 안이 빈 붉은 자리: 안쪽에서 바깥쪽으로 차올라요 ─────────
  let band = null;
  function hoop(x, z, r0, r1, secs) {
    if (!band) {
      const g = new THREE.Group(), k = r0 / r1, mk = (geo, o) => { const m = new THREE.Mesh(geo, flat('#ff3b1f', o)); m.rotation.x = -Math.PI / 2; m.renderOrder = 2; g.add(m); return m; };
      mk(new THREE.RingGeometry(k, 1, CUTS[0], 1), 0.2); const fill = mk(new THREE.RingGeometry(k, 1, CUTS[0], CUTS[1]), 0.34); mk(new THREE.RingGeometry(0.97, 1, CUTS[0]), 0.85); mk(new THREE.RingGeometry(k, k + 0.03, CUTS[0]), 0.85); scene.add(g); band = { g, fill, on: false, t: 0, secs: 1 };
    }
    band.on = true; band.t = 0; band.secs = secs; lay(band.g, x, z, r1); band.g.visible = true; fillHoop(0); return band;
  }
  function fillHoop(dt) { if (!band || !band.on) return; band.t += dt; band.fill.geometry.setDrawRange(0, Math.ceil(CUTS[1] * clamp(band.t / band.secs, 0.02, 1)) * CUTS[0] * 6); if (band.t > band.secs + 0.08) hideHoop(); }
  function hideHoop() { if (band) { band.on = false; band.g.visible = false; } }

  // ═════════ 대두목 ═════════
  // S.dae가 잡은 우두머리를 세고, 다 차면 걸어 들어와요. 이겨야 0으로 돌아가요. 그래서 쓰러지거나 떠나도, 껐다 켜도 다시 와요
  let dae = null, daeT = DAE.moved, hurt = null, thickT = 0, title = -1, dim = 1; // daeT: 나오기까지, hurt: 물러난 대두목 { i: 스테이지, k: 남은 체력 }, thickT: 몰려오는 시간
  const due = () => DAE.on && S.dae >= DAE.need, fighting = () => !!dae && dae.alive;
  function chief(f) { // 우두머리를 하나 잡았어요
    if (!DAE.on || off() || S.dae >= DAE.need) return; S.dae++; if (S.dae < DAE.need) return;
    daeT = DAE.wait; snd('drum', { gain: 0.9 }); F.later(0.7, () => snd('drum', { gain: 1, rate: 0.92 })); F.later(1.4, () => snd('drum', { gain: 1, rate: 0.85 })); fx('ring', up(f.x, f.z), { color: '#ff7a3a', size: 5, secs: 0.8, flat: true });
  }
  function arrive() {
    const at = edge(DAE.far[0], DAE.far[1], -1, Math.PI) || H.beside(); if (!at) { daeT = 2; return; } // 되도록 화면 위쪽에서 걸어 들어와요
    const st = stageNow(), Z = daeOf(st), kinds = [...new Set(STAGES.filter((o) => o.zone === st.zone).flatMap((o) => o.foes))], kind = kinds.sort((a, b) => FOES[b].hpK - FOES[a].hpK)[0], look = FOES[kind].fig, tall = clamp(DAE.size * st.foes.reduce((n, k) => n + (FOES[k].fig.size || 1), 0) / st.foes.length, 1.5, 2); // 그 지역에서 가장 우람한 졸개의 생김새. 키는 지금 스테이지의 졸개에 견줘요
    const back = hurt && hurt.i === st.i ? hurt : null; hurt = null; if (!back) title = (title + rint(1, DAE.names.length - 1)) % DAE.names.length; const [nick, c] = DAE.names[title], // back: 물러났던 그 대두목이 다시 온 것
      name = `${CLAN[st.zone]} ${nick}`;
    const fig = makeFigure({ ...look, size: tall, hat: 'horn', hatColor: c, hatColor2: '#2a1a1c', sash: c, cape: look.cape || 'tiger', light: view.low }), f = H.newActor(fig), x = at.x, z = at.z, k = back ? Math.min(1, back.k + DAE.heal) : 1;
    Object.assign(f, {
      stage: st, kind, key: '', role: '', big: true, rich: false, boss: false, alive: true, trait: null, aura: null, plate: null, pace: 1, wake: 0.2, lag: 0, id: H.id(), rank: 0, blow: null, broke: false, slamT: 1e9, lv: Z.lv, L: Z.full, spot: null,
      st: { hp: Z.hp, atk: Z.atk, exp: 0, coin: 0 }, hp: Z.hp * k, max: Z.hp, due: 0, crack: 0, psn: 0, psnT: 0, psnL: 0, stunT: 0, open: 0, openK: 0, weak: 0, weakK: 0, chip: H.chip(look.mask), clips: H.clips(look.weapon),
      mode: 'come', t: 0, hurt: 0, busy: 0, cd: 0.6, hit: 0, blind: 0, late: 0, gasped: false, ran: false, hop: 0, x, z, y: F.ground(x, z), yaw: Math.atan2(F.me.x - x, F.me.z - z), look: 0, hx: x, hz: z, gx: x, gz: z, going: false, wait: 0, mate: null, sits: false, d: gap(at), drop: 0,
      shield: 0, gasp: 0, cast: 0, rt: 0, dae: { name, c, lv: Z.lv, n: 0, rest: DAE.rest, gasp: 0, far: 0, firm: 0, met: false, go: null },
    });
    f.aura = fx('aura', fig.root, { color: c, r: 1.25 }) || null; fig.root.visible = true; scene.add(fig.root); H.setLoop(f, 'walk'); H.put(f); foes.push(f); dae = f;
    F.ui('zone', name); F.ui('log', '대두목 출현', name, c); snd('bossIn', { gain: 0.9 }); F.later(0.45, () => snd('roar', { gain: 0.7, rate: 0.75 })); F.shake(0.02); buzz(40); fx('ring', up(x, z), { color: c, size: 6, secs: 0.8, flat: true }); fx('smoke', up(x, z, 0.5), { n: 14 });
  }
  EVENT.watch('dae', () => fighting() || (thickT > 0 && !off())); EVENT.watch('stone', () => (!!storm && !off()) || (!!stone && stone.on && stone.t < 40));
  const size = (id) => DAE[id]; // 큰 공격 하나의 숫자
  const MOVES = ['slam', 'charge', 'spin'];
  function runway(x, z, yaw, long) { let r = 0.6; while (r < long && !F.blocked(x + Math.sin(yaw) * r, z + Math.cos(yaw) * r)) r += 0.4; return Math.max(2.2, Math.min(r, long)); } // 벽 앞까지만
  function begin(f, id) { // 큰 공격 하나. 바닥의 붉은 자리가 다 차면 맞아요
    const me = F.me, q = f.dae, M = size(id), yaw = F.toward(f, me); q.n++; f.hit = 0; snd('cue', { gain: 0.5, rate: 0.85, pan: H.panOf(f) });
    const part = id === 'slam' ? H.disc(me.x, me.z, M.r, M.wind) : id === 'charge' ? H.strip(f.x, f.z, yaw, runway(f.x, f.z, yaw, M.long), M.wide, M.wind) : H.disc(f.x, f.z, M.r, M.wind);
    f.blow = Object.assign(H.blowOf([part], M.wind, yaw), { id, k: M.dmg }); f.fig.play(id === 'slam' ? 'overhead' : id === 'charge' ? 'thrust' : 'spin', { wind: M.wind });
  }
  function windup(f, dt) { // 힘을 모으다가, 차기 바로 앞에 그 자리로 몸을 던져요
    const h = f.blow, q = f.dae, p = h.parts[0]; H.turnTo(f, h.yaw, 8, dt); H.speedTo(f, 0, 10, 20, dt); H.setLoop(f, 'guard'); h.t -= dt; H.brush(h);
    if (!h.gone && h.id === 'slam' && h.t < 0.44) { h.gone = true; const dx = p.x - f.x, dz = p.z - f.z, d = Math.hypot(dx, dz) || 1, go = Math.max(0, d - 1.35) / 0.42; q.go = { t: 0, secs: 0.42, vx: (dx / d) * go, vz: (dz / d) * go, up: 1.7 }; snd('swingBig', { gain: 0.6, rate: 0.7, pan: H.panOf(f) }); fx('dust', up(f.x, f.z), { n: 12, size: 1.3 }); }
    if (!h.gone && h.id === 'charge' && h.t < 0.2) { h.gone = true; const go = Math.max(0, p.long - 1.3) / 0.2; q.go = { t: 0, secs: 0.2, vx: Math.sin(h.yaw) * go, vz: Math.cos(h.yaw) * go, up: 0 }; snd('swingBig', { gain: 0.8, rate: 0.6, pan: H.panOf(f) }); fx('shade', V(f.x, f.y, f.z), f.yaw, { secs: 0.4, color: q.c }); }
    if (h.t <= 0) land(f, h);
  }
  function land(f, h) {
    const q = f.dae, p = h.parts[0], C = q.c, at = up(p.x, p.z), hit = H.able() && H.inBlow(h); f.blow = null; q.rest = DAE.rest; q.go = null; f.hop = 0; f.cd = Math.max(f.cd, 0.5);
    if (h.id === 'charge') { // 들이받고 나면 숨이 차서 멈춰 서요
      fx('crescent', up(p.x, p.z, 0.8), p.yaw, { long: p.long, secs: 0.26, color: C, size: 2.6 }); for (let r = 1.5; r < p.long; r += 2) fx('dust', up(p.x + Math.sin(p.yaw) * r, p.z + Math.cos(p.yaw) * r), { n: 7, size: 1.3 });
      q.gasp = DAE.charge.gasp; f.open = DAE.charge.gasp; f.openK = DAE.charge.open; snd('hitBig', { gain: 0.6, rate: 0.7, pan: H.panOf(f) });
    } else if (h.id === 'ring') { hideHoop(); fx('ring', at, { color: C, size: p.r * 2.1, secs: 0.5, flat: true }); for (let i = 0; i < 8; i++) { const a = (i * TAU) / 8, r = (p.r + p.hole) / 2; fx('splash', up(p.x + Math.sin(a) * r, p.z + Math.cos(a) * r), { color: C, size: 1.5, secs: 0.45 }); } snd('boom', { gain: 0.6, rate: 0.8 }); }
    else { fx('ring', at, { color: C, size: p.r * 2.2, secs: 0.45, flat: true }); fx('dust', at, { n: 18, size: 1.5 }); if (h.id === 'slam') { fx('splash', at, { color: C, size: p.r * 1.2, secs: 0.5 }); fx('burst', at, { color: C, size: p.r * 1.2, secs: 0.6 }); } snd('boom', { gain: 0.55, rate: h.id === 'slam' ? 0.85 : 1.1 }); }
    F.shake(0.026); if (hit) H.hurtHero(f, f.st.atk * h.k, true); if (!f.alive || !H.able()) return;
    if (h.id === 'spin') { const M = DAE.spin; f.blow = Object.assign(H.blowOf([{ round: true, x: f.x, z: f.z, r: M.r2, hole: M.r, yaw: 0, long: 0, wide: 0, mark: hoop(f.x, f.z, M.r, M.r2, M.wind2) }], M.wind2, f.yaw), { id: 'ring', k: M.dmg }); f.fig.play('stomp', { wind: M.wind2 }); snd('cue', { gain: 0.5, rate: 1.05, pan: H.panOf(f) }); } // 이번에는 안쪽이 비어 있어요
  }
  function walk(f, dt) { // 대두목의 한 프레임: 걸어 들어와서, 틈틈이 치면서 큰 공격 셋을 차례로
    const me = F.me, q = f.dae, dx = me.x - f.x, dz = me.z - f.z, d = Math.hypot(dx, dz) || 0.001, face = Math.atan2(dx, dz); q.firm -= dt;
    if (q.go) { const g = q.go, k = Math.min(1, (g.t += dt) / g.secs); F.slide(f, g.vx * dt, g.vz * dt); f.hop = g.up ? Math.max(0.001, 4 * g.up * k * (1 - k)) : 0; if (k >= 1) { q.go = null; f.hop = 0; } }
    if (H.truce()) { H.dropSlam(f); hideHoop(); f.hit = 0; f.hop = 0; q.go = null; H.turnTo(f, face, 4, dt); H.speedTo(f, 0, 10, 12, dt); H.glide(f, dt); H.setLoop(f, 'guard'); return; }
    if (f.blow) { windup(f, dt); return; }
    if (q.gasp > 0) { q.gasp -= dt; H.speedTo(f, 0, 10, 16, dt); H.glide(f, dt); H.setLoop(f, 'stagger'); if ((q.puff = (q.puff || 0) - dt) <= 0) { q.puff = 0.45; fx('smoke', V(f.x + Math.sin(f.yaw) * 0.5, f.y + f.fig.height * 0.8, f.z + Math.cos(f.yaw) * 0.5), { n: 3, color: '#dfe8ee' }); } return; }
    if (f.hit > 0 && (f.hit -= dt) <= 0) { f.hit = 0; if (d < DAE.arm + 0.4) H.hurtHero(f, f.st.atk * DAE.jab); if (!H.able()) return; }
    if (!q.met && d < 4.6) { q.met = true; q.rest = 0.7; f.fig.play('taunt', { wind: 0.25 }); snd('roar', { gain: 0.5, rate: 0.9, pan: H.panOf(f) }); }
    const aim = H.turnTo(f, d > 3 ? F.freeDir(f, face, 0.6) : face, 8, dt), want = d > DAE.near ? Math.min(q.met ? DAE.run : DAE.walk, (d - DAE.near) * 4) * clamp(1.2 - aim * 0.7, 0.1, 1) : 0;
    H.speedTo(f, f.busy > 0 ? want * 0.3 : want, 9, 14, dt); H.glide(f, dt); if (q.met) H.gait(f, 'guard', 0.5); else H.setLoop(f, f.v > 0.3 ? 'walk' : 'guard');
    if (d > 6.5) { if ((q.far += dt) > DAE.leap && (q.met || q.far > 6)) { leap(f); return; } } else q.far = 0;
    if (q.met) q.rest -= dt; const id = MOVES[q.n % MOVES.length];
    if (q.rest <= 0 && f.hit <= 0 && aim < 0.9 && H.able() && d < size(id).from) { begin(f, id); return; }
    if (f.hit > 0 || f.cd > 0 || d > DAE.arm || aim > 0.7) return;
    f.cd = DAE.every * rnd(0.9, 1.1); f.hit = 0.32; f.busy = 0.5; f.fig.play(pick(f.clips), { wind: 0.32 }); snd('swing', { gain: 0.45, rate: 0.7, pan: H.panOf(f) });
  }
  function leap(f) { // 오래 못 닿으면 곁으로 뛰어와요
    const at = H.front(F.me, 2.8), q = f.dae; q.far = 0; if (F.blocked(at.x, at.z)) return;
    fx('smoke', V(f.x, f.y + 0.8, f.z), { n: 14 }); f.x = at.x; f.z = at.z; f.y = F.ground(f.x, f.z) + 2.4; f.v = f.ix = f.iz = 0; f.yaw = F.toward(f, F.me); q.rest = Math.max(q.rest, 0.6); q.met = true; fx('dust', up(f.x, f.z), { n: 16, size: 1.3 }); snd('hitBig', { gain: 0.5, rate: 0.7, pan: H.panOf(f) });
  }
  const firm = (f) => { const q = f.dae; if (f.blow || q.gasp > 0 || q.firm > 0) return true; q.firm = DAE.firm; return false; }; // 큰 공격을 하는 동안에는 기절하지 않고, 아니어도 드문드문만
  function win(f) { // 이겼어요. 가면이 쪼개지고 무릎을 꿇은 둘레로 장비가 쏟아져요
    const q = f.dae, st = f.stage, C = q.c, { x, z } = f, h = f.fig.height; if (f.aura) { f.aura.stop(); f.aura = null; } H.dropSlam(f); hideHoop();
    Object.assign(f, { alive: false, mode: 'flee', t: 2.6, hop: 0, ran: true, v: 0, ix: 0, iz: 0, due: 0, psn: 0, stunT: 0, burn: 0, cold: 0, hit: 0, busy: 0, hp: 0 }); q.go = null;
    f.fig.crack(1); const bits = f.fig.split(); if (bits && bits.length) fx('shards', bits, { p: V(x, f.y + h * 0.84, z), power: 1.5 }); f.broke = true; f.fig.play('hit', { wind: 0.05 }); H.setLoop(f, 'kneel');
    snd('split', { gain: 1 }); snd('gong', { gain: 0.9 }); F.slow(0.22, 0.55); F.shake(0.045); buzz(60); fx('burst', up(x, z), { color: C, size: 4, secs: 0.9 }); fx('burst', up(x, z), { color: '#ffe08a', size: 3, secs: 1.2 }); fx('spark', V(x, f.y + 1.4, z), { n: 30, color: '#ffe08a', power: 1.6 }); fx('ring', up(x, z), { color: C, size: 9, secs: 0.8, flat: true });
    S.dae = 0; thickT = DAE.rush; const gold = pay(DAE.exp, DAE.coin, 1.5), P = daePrize(st); F.ui('log', '대두목 격파', q.name, C); fx('num', V(x, f.y + h + 0.5, z), `+${fmtNum(gold)}`, { cls: 'gold big', k: 1.3 });
    for (let i = 0; i < 5; i++) F.later(0.1 + i * 0.16, () => { fx('coins', V(x, F.ground(x, z) + 1, z), F.me.fig.chest, { n: 12 }); snd('coin', { gain: 0.5, rate: 0.85 + i * 0.07 }); });
    P.gears.forEach((got, i) => { // 둘레로 하나씩 튀어나와요. 좋은 것이 나중이고 앞쪽이에요. 큰 글은 마지막 하나만 띄워요
      const [ax, az] = SPILL[i % SPILL.length], k = [1, 0.7, 0.4].find((q) => !F.blocked(x + ax * q, z + az * q)) || 0, gx = x + ax * k + rnd(-0.15, 0.15) * k, gz = z + az * k; F.later(0.35 + i * 0.17, () => H.dropGear(gx, F.ground(gx, gz), gz, got, true, (P.gears.length - 1 - i) * 0.17 + DAE.lie, i < P.gears.length - 1), true);
    });
    F.ui('log', '심득 획득', '', '', `+${fmtNum(P.xin)}`); F.later(0.3, () => fx('num', V(x, F.ground(x, z) + h + 1, z), `심득 +${fmtNum(P.xin)}`, { cls: 'gold big', k: 1.3 })); H.flowUp(5, f); H.linger(DAE.linger);
    F.later(2.3, () => { if (thickT > 0) { fx('word', '대습격!', { cls: 'big', color: '#ff9a5a', secs: 1 }); snd('drum', { gain: 1 }); snd('roar', { gain: 0.35, rate: 1.2 }); wakeAll(); } }); // 잠깐 뒤 졸개가 곱절로 몰려와요
  }
  const wakeAll = () => { if (rushing() && !H.truce()) for (const f of foes.slice()) if (f.alive && f.mode === 'idle' && f.drop <= 0 && f.d < 12) H.rouse(f); }; // 둘레에 서 있던 졸개도 다 덤벼요
  function lost(f) { hideHoop(); if (dae === f) dae = null; if (f.alive) { hurt = { i: f.stage.i, k: f.hp / f.max }; daeT = DAE.again; } } // 치운 인형. 살아 있었으면 물러난 거예요
  function gloom(dt) { // 싸우는 동안 들판이 어두워져요
    const to = fighting() ? DAE.dark : storm && storm.id === 'bolt' && !off() ? 0.8 : 1; if (dim === to || !ctx.renderer) return; dim = Math.abs(dim - to) < 0.004 ? to : damp(dim, to, 2.4, dt); ctx.dim = dim; ctx.renderer.toneMappingExposure = BRIGHT * dim;
  }

  // ═════════ 연속 처치 구슬 ═════════
  const orbs = []; let record = 0, ball = null, tube = null, ray = null;
  const shapes = () => { if (ball) return; ball = new THREE.SphereGeometry(1, 20, 14); tube = new THREE.CylinderGeometry(1, 1, 1, 14, 1, true); tube.translate(0, 0.5, 0); ray = rays(); };
  const rankOf = (n) => { const L = ORB.shout, top = L[L.length - 1]; return n >= top ? L.length - 1 + Math.floor(n / top) : L.filter((v) => n >= v).length; }; // 크게 번쩍이는 수를 몇 번 지났는지
  function flow(was, now, f) { // 연속 처치가 늘 때마다. 돌려주는 값은 화면이 써요 { pop: 크게 번쩍일지, best: 최고 기록을 넘었는지 }
    if (!ORB.on || off()) return null; if (!was) record = S.fb; if (now > S.fb) S.fb = now;
    const a = Math.floor(was / ORB.step), b = Math.floor(now / ORB.step), pop = rankOf(now) > rankOf(was); if (b > a && f) dropOrb(f, b);
    if (pop) { snd('gong', { gain: 0.6, rate: 1.2 }); snd('level', { gain: 0.5, rate: 1.1 }); F.beam('#ffd24a', 0.9, 1.1); fx('ring', up(F.me.x, F.me.z), { color: '#ffd24a', size: 7, secs: 0.7, flat: true }); buzz(35); }
    return { pop, best: record >= ORB.step && now > record };
  }
  function makeOrb() {
    shapes(); const g = new THREE.Group(), core = new THREE.Mesh(ball, new THREE.MeshBasicMaterial({ color: '#fff', toneMapped: false, fog: false })), skin = new THREE.Mesh(ball, glowing('#fff', 0.5)), halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false })), beam = new THREE.Mesh(tube, glowing('#fff', 0.55, ray)), base = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 32), glowing('#fff', 0.7));
    base.rotation.x = -Math.PI / 2; base.position.y = 0.06; beam.renderOrder = 3; g.add(core, skin, halo, beam, base); g.visible = false; scene.add(g); const o = { g, core, skin, halo, beam, base, on: false, x: 0, z: 0, t: 0, n: 0, r: 0.2, c: '#fff', tries: 0, skip: false }; orbs.push(o); return o;
  }
  function dropOrb(f, b) { // b째 구슬. 마지막 적이 쓰러진 자리에
    const o = orbs.find((q) => !q.on) || (orbs.length < ORB.max ? makeOrb() : orbs.reduce((m, q) => (q.t > m.t ? q : m))), [, r, c] = ORB.tier.filter((q) => b * ORB.step >= q[0]).pop(), y = F.ground(f.x, f.z);
    Object.assign(o, { on: true, x: f.x, z: f.z, t: 0, n: Math.min(ORB.top, ORB.exp + ORB.more * (b - 1)), r, c, tries: 0, skip: false }); for (const m of [o.skin, o.halo, o.beam, o.base]) m.material.color.set(c);
    o.core.scale.setScalar(r * 0.62); o.skin.scale.setScalar(r); o.halo.scale.setScalar(r * 7); o.beam.scale.set(r * 0.55, 1.6 + r * 9, r * 0.55); o.base.scale.set(r * 3.2, r * 3.2, 1); o.g.position.set(f.x, y, f.z); o.g.visible = true;
    fx('ring', up(f.x, f.z), { color: c, size: 2 + r * 6, secs: 0.5, flat: true }); fx('spark', V(f.x, y + 0.6, f.z), { n: 12, color: c, power: 1 }); snd('cue', { gain: 0.6, rate: 1.5 });
  }
  function hideOrb(o) { o.on = false; o.g.visible = false; }
  function takeOrb(o) {
    hideOrb(o); const me = F.me, gold = pay(o.n, 0, 1 + o.r); if (gold) fx('num', over(0.3), `+${fmtNum(gold)}`, { cls: 'gold', k: 1 + o.r });
    fx('flow', up(o.x, o.z, 0.7), me.fig.chest, { n: 16, color: o.c, secs: 0.45 }); fx('ring', up(me.x, me.z), { color: o.c, size: 3 + o.r * 6, secs: 0.45, flat: true }); fx('burst', up(me.x, me.z, 0.05), { color: o.c, size: 1.6 + o.r * 4, secs: 0.6 }); snd('level', { gain: 0.45, rate: 1.35 }); buzz(18); H.unspot(o.x, o.z);
  }
  function orbStep(dt) {
    for (const o of orbs) {
      if (!o.on) continue; if (!H.truce()) o.t += dt; if (o.t > ORB.life) { hideOrb(o); H.unspot(o.x, o.z); continue; }
      const k = Math.min(1, o.t * 3), h = 0.62 + Math.sin(o.t * 3.2) * 0.09, left = ORB.life - o.t; o.core.position.y = o.skin.position.y = o.halo.position.y = h * k; o.halo.material.opacity = 0.75 + 0.25 * Math.sin(o.t * 7); o.g.visible = left > 4 || (left * 5) % 1 < 0.62; // 사라지기 전에 깜박여요
      if (H.able() && o.t > 0.25 && gap(o) < ORB.touch + o.r) takeOrb(o);
    }
  }

  // ═════════ 일망타진 ═════════
  let sweepAt = -9;
  function sweep(n) { // 한 번에 쓸어 낸 수만큼 더 줘요. 많을수록 글이 커요. 거짓을 돌려주면 field.js가 예전처럼 글만 띄워요
    if (!SWEEP.on || off()) return false; const k = Math.min(n, SWEEP.top) * SWEEP.k, much = clamp((n - SWEEP.n) / (SWEEP.top - SWEEP.n), 0, 1), gold = pay(k, k, 1.05 + much * 0.4); if (H.clock() - sweepAt < SWEEP.gap) return true; sweepAt = H.clock();
    fx('num', over(0.9), `${n}명 일망타진`, { cls: 'gold big', k: 1 + much * 0.5 }); fx('num', over(0.45), `+${fmtNum(gold)}`, { cls: 'gold', k: 1.1 + much * 0.4 }); fx('ring', up(F.me.x, F.me.z), { color: '#ffe08a', size: 4.4 + much * 4, secs: 0.45, flat: true }); fx('coins', over(0.6), F.me.fig.chest, { n: 4 + Math.round(much * 8) });
    snd('cue', { gain: 0.5 + much * 0.3, rate: 1.3 - much * 0.2 }); snd('coins', { gain: 0.35 + much * 0.25 }); if (much > 0.5) F.shake(0.012); return true;
  }

  // ═════════ 비석과 폭풍 ═════════
  // S.stl은 다음 비석까지 남은 사냥 시간이에요. 0이 되면 솟고, 닿을 때까지 0으로 있어요. 그래서 떠났다 와도 다시 솟아요
  let stone = null, storm = null, lastStorm = ''; // storm: { id, M: 숫자, left: 남은 초, next, aura }
  function makeStone() {
    shapes(); const g = new THREE.Group(), body = new THREE.Group(), rock = new THREE.MeshLambertMaterial({ color: '#8b9a92', emissive: '#16352c' }), dark = new THREE.MeshLambertMaterial({ color: '#5f6e66', emissive: '#0e241d' }), mk = (w, h, d, y, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.y = y; body.add(b); return b; };
    mk(1.35, 0.3, 0.85, 0.15, dark); mk(0.88, 1.75, 0.3, 1.15, rock); const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.86, 0.34, 4, 1), dark); roof.rotation.y = Math.PI / 4; roof.position.y = 2.16; const cap = new THREE.Group(); cap.scale.z = 0.62; cap.add(roof); body.add(cap);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 1.5), glowing(STONE.c, 1, carve())); face.position.set(0, 1.16, 0.165); body.add(face); g.add(body);
    const light = new THREE.Mesh(tube, glowing(STONE.c, 0.5, ray)), core = new THREE.Mesh(tube, glowing('#ffffff', 0.5, ray)), base = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 48), glowing(STONE.c, 0.8)); light.scale.set(0.7, 6, 0.7); core.scale.set(0.18, 6, 0.18); light.renderOrder = core.renderOrder = 3; base.rotation.x = -Math.PI / 2; base.position.y = 0.07; base.scale.setScalar(STONE.touch); g.add(light, core, base);
    g.visible = false; scene.add(g); return { g, body, light, core, face, base, on: false, x: 0, z: 0, t: 0, tries: 0, tip: V() };
  }
  function raise(a = STONE.far[0], b = STONE.far[1]) { // 비석이 땅에서 솟아요
    const at = edge(a, b, 1) || H.beside(); if (!at) return; if (!stone) stone = makeStone(); const fresh = !stone.on; Object.assign(stone, { on: true, x: at.x, z: at.z, t: fresh ? 0 : stone.t, tries: 0 }); stone.g.position.set(at.x, F.ground(at.x, at.z), at.z); stone.g.visible = true; stone.tip.set(at.x, F.ground(at.x, at.z) + 1, at.z);
    fx('dust', up(at.x, at.z), { n: 22, size: 1.6 }); fx('ring', up(at.x, at.z), { color: STONE.c, size: 5, secs: 0.8, flat: true }); if (fresh) { snd('quake', { gain: 0.5 }); F.later(0.5, () => snd('portal', { gain: 0.6 })); F.shake(0.014); }
  }
  function hideStone() { if (stone) { stone.on = false; stone.g.visible = false; } }
  function touch() { // 닿았어요. 세 폭풍 가운데 하나가 불어요. 지난번 것은 빼고요
    const id = pick(Object.keys(STONE.storms).filter((k) => k !== lastStorm)), M = STONE.storms[id], me = F.me, { x, z } = stone; lastStorm = id; S.stl = rnd(STONE.every[0], STONE.every[1]); hideStone(); H.unspot(x, z); calmStorm();
    storm = { id, M, left: STONE.secs, next: 0.5, aura: fx('aura', me.fig.root, { color: M.c, r: 0.95 }) || null }; F.ui('zone', M.n); F.ui('log', '', M.n, M.c, `경험치 ${STONE.exp}배`);
    fx('burst', up(x, z), { color: STONE.c, size: 4, secs: 0.9 }); fx('flow', up(x, z, 1.2), me.fig.chest, { n: 26, color: M.c, secs: 0.6 }); F.beam(M.c, 1.4, 1.2); fx('ring', up(me.x, me.z), { color: M.c, size: 9, secs: 0.8, flat: true }); snd('ascend', { gain: 0.7 }); snd(id === 'wind' ? 'whirl' : 'zap', { gain: 0.6 }); F.shake(0.025); buzz(50); wakeAll();
  }
  function calmStorm() { if (storm && storm.aura) storm.aura.stop(); storm = null; }
  function blast(x, z, r, k, o) { // 폭풍이 친 자리의 적을 한꺼번에. 대두목은 덜 아파요
    let n = 0; for (const f of foes.slice()) if (f.alive && f.drop <= 0 && Math.hypot(f.x - x, f.z - z) < r) { F.strike(f, F.roll(k * (f.dae ? DAE.storm : 1)), { ...o, zap: true, blunt: true, main: n === 0, quiet: n > 0 }); n++; } return n;
  }
  const near = (r) => foes.filter((f) => f.alive && f.drop <= 0 && !f.boss && f.d < r);
  function stormStep(free, dt) {
    if (!storm || !free) return; const { id, M } = storm, me = F.me; if ((storm.left -= dt) <= 0) { F.ui('log', '폭풍 종료', M.n, M.c); calmStorm(); return; } if ((storm.next -= dt) > 0) return;
    if (id === 'wind') { storm.next = 1.1; fx('vortex', up(me.x, me.z, 0.05), { r: 2.4, secs: 1, color: M.c, turns: 1.3 }); return; }
    const list = near(M.see); if (!list.length) { storm.next = 0.25; return; } storm.next = M.every;
    if (id === 'bolt') { // 가까운 다섯 가운데 하나의 머리 위로
      const f = pick(list.sort((a, b) => a.d - b.d).slice(0, 5)), at = up(f.x, f.z); fx('bolt', V(f.x + rnd(-1.6, 1.6), at.y + 9, f.z - 1.2), at, { color: M.c, secs: 0.22, width: 1.7 }); fx('impact', V(f.x, at.y + 0.3, f.z), { color: M.c, size: 2.2 }); fx('ring', at, { color: M.c, size: M.r * 2, secs: 0.32, flat: true }); snd('zap', { gain: 0.32, rate: rnd(0.9, 1.15), pan: H.panOf(f) }); blast(f.x, f.z, M.r, M.k, { color: M.c, big: true }); return;
    }
    let best = null, bn = 0; for (const f of list) { let n = f.dae ? 2 : 0; for (const o of list) if (F.gapOf(o, f) < M.r * 0.8) n++; if (n > bn) { bn = n; best = f; } } // 가장 몰린 데에 큰 검이 떨어져요
    const { x, z } = best; fx('giant', up(x, z), { kind: 'sword', size: 5, secs: M.fall, stay: 0.45, color: M.c }); snd('swingBig', { gain: 0.4, rate: 0.6 });
    F.later(M.fall, () => { if (!F.ok()) return; F.shake(0.016); snd('boom', { gain: 0.4, rate: 0.9 }); for (const f of foes) if (f.alive && !f.boss && !f.dae && f.drop <= 0 && Math.hypot(f.x - x, f.z - z) < M.r) { f.stunT = Math.max(f.stunT || 0, M.stun * (f.big || f.rich ? 0.6 : 1)); H.dropSlam(f); } blast(x, z, M.r, M.k, { color: M.c, big: true }); });
  }
  function stoneStep(free, dt) {
    if (!STONE.on) return;
    if (H.hold() && !(stone && stone.on)) return; // 황금 도적이 나와 있거나 황금 시간이면 비석도 기다려요
    if (!stone || !stone.on) { if (!free || storm) return; S.stl -= dt; if (S.stl <= 0) { S.stl = 0; if (!fighting() && !(due() && daeT < 6) && EVENT.ask('stone')) raise(); } return; }
    if (!H.truce()) stone.t += dt; const k = Math.min(1, stone.t / 1.1), s = Math.sin(stone.t * 2.4); stone.body.position.y = -2.4 * (1 - k) * (1 - k); stone.light.material.opacity = (0.3 + 0.08 * s) * k; stone.core.material.opacity = 0.4 * k; stone.face.material.opacity = 0.75 + 0.25 * s; stone.base.material.opacity = 0.55 + 0.3 * s;
    if (free && !H.gold() && stone.t > 0.7 && gap(stone) < STONE.touch) touch();
  }

  // ═════════ 소굴의 물결 ═════════
  let waveN = 0, waveT = 0; // 지금 몇째 물결인지, 다음 물결이 저절로 오기까지
  const waves = () => WAVE.on && !off() && stageNow().kind === 'horde', thick = () => thickT > 0 || H.gold() || (!!storm && storm.id === 'wind' && !off());
  const swell = (k) => (!thick() ? 1 : stageNow().kind === 'elite' ? THICK.elite : k), rushing = () => thick() && !off() && stageNow().kind !== 'elite'; // rushing: 나오는 졸개가 서성이지 않고 바로 달려드는지
  const alive = (r = 99) => { let n = 0; for (const f of foes) if (f.alive && !f.boss && !f.dae && !f.thief && f.d < r) n++; return n; }, few = () => view.low || view.few;
  const room = () => alive() < H.most(Math.round(WAVE.max * (few() ? WAVE.low : 1)), few()); // 벌집 향낭을 지녔으면 더 많이 나와 있어요
  function wave() { // 다 잡았거나 때가 됐으면 다음 물결
    if (waveN && (H.truce() || (waveT > 0 && alive() > (alive(WAVE.near) ? WAVE.left : WAVE.lag)))) return null; // 담 너머에 뒤처진 몇을 기다리느라 쉬지 않아요
    for (const f of foes.slice()) if (f.alive && f.mode === 'idle' && f.d > 15) H.banish(f); // 멀리 두고 온 적은 치워요
    waveN = (waveN % WAVE.top) + 1; waveT = WAVE.secs; snd('drum', { gain: waveN === WAVE.top ? 0.8 : 0.5, rate: 1.1 - waveN * 0.03 });
    return { st: stageNow(), spot: null, n: H.pack(Math.max(6, Math.round((waveN === 1 ? firstHorde(WAVE.n) : WAVE.n) * WAVE.up ** (waveN - 1) * (few() ? WAVE.low : 1) * (fighting() ? DAE.cap : 1) * (thick() ? THICK.horde : 1)))), i: 0, a: rnd(TAU), lead: null, wave: true, tough: WAVE.hp, rich: waveN === WAVE.top ? WAVE.rich : 0, miss: 0 };
  }
  function from(b) { // 물결의 다음 하나가 달려오기 시작하는 자리. 사방에서 고르게
    const me = F.me, open = (x, z) => !F.blocked(x, z) && !foes.some((f) => Math.hypot(f.x - x, f.z - z) < 0.9);
    for (let i = 0; i < 7; i++) { const a = b.a + (b.i + b.miss + i * 3) * 2.4, r = rnd(WAVE.far[0], WAVE.far[1]) - i * 0.5, x = me.x + Math.sin(a) * r, z = me.z + Math.cos(a) * r; if (open(x, z) && F.clearTo(x, z)) return { x, z }; }
    const list = ((F.world.land && F.world.land.spots) || []).filter((p) => { const d = gap(p); return d > 6 && d < 18; }); if (!list.length) return null; const p = pick(list), x = p.x + rnd(-1.4, 1.4), z = p.z + rnd(-1.4, 1.4); return open(x, z) ? { x, z } : null; // 사방이 막힌 데서는 가까운 터에서
  }

  // ═════════ 재주를 부리는 졸개 ═════════
  // 궁수는 떨어져서 쏘고, 돌격은 들이받고, 방패는 앞을 막고, 주술사는 다친 편을 낫게 해요. f.role이 비어 있으면 여느 졸개예요
  const roleOf = (st, kind) => { if (off()) return ''; const q = rolesOf(st, FOES, STAGES)[kind]; return q && chance(q[1]) ? q[0] : ''; };
  const look = (role) => { // 한눈에 알아보게 바꿔 입혀요: 노란 띠에 활, 뿔 달린 붉은 투구, 푸른 띠에 둥근 방패, 초록 띠에 빛나는 지팡이
    const c = ROLE[role].c; if (role === 'bow') return { sash: c, weapon: 'sword', blade: { kind: 'bow', blade: '#c98f45', guard: c, grip: '#5a3a1c', len: 1.1, wide: 0.05, glow: null } };
    if (role === 'heal') return { sash: c, weapon: 'sword', blade: { kind: 'staff', blade: '#dff0d0', guard: '#c9a24a', grip: '#4a3320', len: 0.9, wide: 0.06, glow: c } };
    return role === 'rush' ? { sash: c, hat: 'horn', hatColor: c, hatColor2: '#4a1410' } : { sash: c };
  };
  let plate = null; // 방패의 모양과 빛깔. 모두 나눠 써요
  function arm(fig, role) {
    if (role !== 'guard') return; if (fig.guard) { fig.guard.visible = true; return; }
    if (!plate) { const wood = new THREE.MeshLambertMaterial({ color: '#7d93ad', emissive: '#1c2a3a' }), iron = new THREE.MeshLambertMaterial({ color: '#dfeaf6', emissive: '#34485c' }), disc = new THREE.CylinderGeometry(0.4, 0.4, 0.05, 24), rim = new THREE.TorusGeometry(0.4, 0.04, 6, 28), knob = new THREE.SphereGeometry(0.11, 12, 8); disc.rotateX(Math.PI / 2); plate = [[disc, wood, 0], [rim, iron, 0.01], [knob, iron, 0.03]]; }
    const g = new THREE.Group(); for (const [geo, mat, z] of plate) { const m = new THREE.Mesh(geo, mat); m.position.z = z; g.add(m); } g.position.set(0.1, -0.12, 0.36); g.rotation.x = 0.08; fig.chest.add(g); fig.guard = g;
  }
  function suit(f) { // 막 세운 졸개에게 재주를 쥐여 줘요
    const k = f.role; f.gasp = 0; f.cast = 0; f.shield = 0; f.rt = 0; f.shift = 0; if (!k) return; f.rt = k === 'rush' ? rnd(0.7) : k === 'bow' ? rnd(0.3, 1.4) : rnd(0.8, 2);
    if (k === 'guard') { f.shield = f.stage.kind === 'horde' ? 2 : ROLE.guard.hits; f.pace *= ROLE.guard.pace; } // 소굴의 졸개는 약해서 방패도 두 번이면 부서져요
  }
  const lights = () => { let n = 0; for (const f of foes) if (f.blow && f.blow.light) n++; return n; };
  function light(f, yaw, long, M, clip) { // 가벼운 붉은 자리 하나. 자동 사냥은 이것 때문에 물러나지 않고, 치면서 옆으로 비켜서요
    f.blow = Object.assign(H.blowOf([H.strip(f.x, f.z, yaw, long, M.wide, M.wind)], M.wind, yaw), { light: true, dodge: false, shy: chance(ROLE.shy) }); f.hit = 0; f.rt = rnd(M.every[0], M.every[1]); f.fig.play(clip, { wind: M.wind }); H.setLoop(f, 'guard');
  }
  function stop(f, dt, face, loop) { H.turnTo(f, face, 9, dt); H.speedTo(f, 0, 12, 20, dt); H.glide(f, dt); H.setLoop(f, loop); }
  function apart(f, dt, d, face, M) { // 떨어져 서기. 세로 화면은 옆이 좁아서 되도록 주인공의 위아래에 서요
    const me = F.me, side = view.portrait ? 2.4 : 5; f.late = 0; if (d < M.near || Math.abs(f.x - me.x) > side + 0.5) f.shift = 0.5; else f.shift -= dt;
    if (f.shift > 0) {
      const mid = (M.near + M.far) / 2, ox = clamp(f.x - me.x, -side, side), ax = me.x + ox - f.x, az = me.z + (f.z < me.z ? -1 : 1) * Math.sqrt(Math.max(1, mid * mid - ox * ox)) - f.z;
      if (Math.hypot(ax, az) < 0.35) f.shift = 0; else { const way = F.freeDir(f, Math.atan2(ax, az), 0.6); H.speedTo(f, d < M.near ? M.back : 3, 9, 14, dt); F.slide(f, Math.sin(way) * f.v * dt, Math.cos(way) * f.v * dt); }
    } else H.speedTo(f, 0, 10, 16, dt);
    H.turnTo(f, face, 9, dt); H.gait(f, 'guard', 0.5);
  }
  function hurtOnes(f) { const M = ROLE.heal; return foes.filter((o) => o !== f && o.alive && !o.boss && !o.dae && !o.thief && o.drop <= 0 && o.hp < o.max * M.low && F.gapOf(o, f) < M.r).sort((a, b) => a.hp / a.max - b.hp / b.max).slice(0, M.n); }
  function cure(f) { // 손에 모은 기운이 다친 둘에게 이어져요
    const M = ROLE.heal; for (const o of hurtOnes(f)) { const n = o.max * (o.big || o.rich ? M.big : M.k); o.hp = Math.min(o.max, o.hp + n); o.crack = clamp(1 - o.hp / o.max, 0, 1); o.fig.crack(o.crack); fx('bolt', V(f.x, f.y + f.fig.height * 0.8, f.z), V(o.x, o.y + o.fig.height * 0.6, o.z), { color: M.c, secs: 0.4, width: 1.3 }); fx('ring', up(o.x, o.z), { color: M.c, size: 1.8, secs: 0.4, flat: true }); fx('num', V(o.x, o.y + o.fig.height + 0.2, o.z), `+${fmtNum(n)}`, { cls: 'heal' }); }
    snd('skill', { gain: 0.3, rate: 1.4, pan: H.panOf(f) });
  }
  function act(f, dt, d, face) { // 재주꾼의 한 프레임. 참을 돌려주면 여느 졸개처럼 둘러서지 않아요
    const k = f.role, M = ROLE[k], me = F.me; if (f.gasp > 0) { f.gasp -= dt; stop(f, dt, f.yaw, 'stagger'); return true; } f.rt -= dt; if (k === 'guard') return false;
    if (k === 'rush') { // 달려오다가 멀찍이서 들이받아요
      if (f.rt > 0 || d < M.from[0] || d > M.from[1] || lights() >= ROLE.lights || !H.able() || !F.clearTo(f.x, f.z)) return false;
      light(f, face, runway(f.x, f.z, face, d + M.over), M, 'thrust'); snd('cue', { gain: 0.26, rate: 1.3, pan: H.panOf(f) }); return true;
    }
    if (f.cast > 0) { if ((f.cast -= dt) <= 0) cure(f); stop(f, dt, face, 'guard'); return true; }
    if (d > M.far || !F.clearTo(f.x, f.z)) return false; // 아직 멀거나 가렸으면 여느 졸개처럼 다가와요
    if (k === 'heal' && f.rt <= 0) { const list = hurtOnes(f); f.rt = list.length ? M.every : 0.4; if (list.length) { f.cast = M.wind; f.fig.play('call', { wind: M.wind }); for (const o of list) fx('flow', V(f.x, f.y + f.fig.height * 0.9, f.z), o.fig.chest, { n: 9, color: M.c, secs: M.wind + 0.15 }); } }
    else if (k === 'bow' && f.rt <= 0 && lights() < ROLE.lights && H.able() && d < M.long - 0.6 && (Math.abs(f.x - me.x) < (view.portrait ? 3.3 : 6) || f.rt < -2)) { light(f, face, runway(f.x, f.z, face, M.long), M, 'shoot'); return true; }
    apart(f, dt, d, face, M); return true;
  }
  function shot(f, dt) { // 가벼운 붉은 자리가 차는 동안과 다 찬 순간: 궁수의 화살, 돌격의 들이받기
    const h = f.blow, p = h.parts[0], rush = f.role === 'rush', M = rush ? ROLE.rush : ROLE.bow, sx = Math.sin(h.yaw), cz = Math.cos(h.yaw); stop(f, dt, h.yaw, 'guard'); h.t -= dt;
    if (!h.gone && h.t < (rush ? M.dash : 0.1)) { h.gone = true; if (rush) { F.shove(f, sx * (p.long - 0.9), cz * (p.long - 0.9)); snd('swingBig', { gain: 0.45, rate: 0.95, pan: H.panOf(f) }); fx('dust', up(f.x, f.z), { n: 7, size: 1 }); } else { fx('arrow', V(f.x + sx * 0.5, f.y + 1.2, f.z + cz * 0.5), up(p.x + sx * p.long, p.z + cz * p.long, 0.5), { color: M.c, size: 1.3, secs: 0.11, stick: 0.15 }); snd('throw', { gain: 0.4, rate: 0.85, pan: H.panOf(f) }); } }
    if (h.t > 0) return; const hit = H.able() && H.inBlow(h); f.blow = null; f.cd = Math.max(f.cd, 0.5);
    if (rush) { fx('crescent', up(p.x, p.z, 0.6), p.yaw, { long: p.long, secs: 0.22, color: M.c, size: 1.3 }); f.gasp = f.open = M.gasp; f.openK = M.open; } if (hit) { H.hurtHero(f, f.st.atk * M.dmg); F.shake(0.012); }
  }
  let clangAt = -9;
  function block(f, at) { // 방패: 앞에서 온 것만 막아요. 돌려주는 값은 들어가는 피해의 몫
    const M = ROLE.guard; if (Math.abs(angDiff(f.yaw, F.toward(f, at))) > 1.4) return 1; const sx = Math.sin(f.yaw), cz = Math.cos(f.yaw), p = V(f.x + sx * 0.5, f.y + f.fig.height * 0.62, f.z + cz * 0.5), now = H.clock();
    if (--f.shield > 0) { fx('spark', p, { n: 5, color: M.c, power: 0.7 }); if (now > clangAt) { clangAt = now + 0.07; snd('clang', { gain: 0.3, rate: rnd(0.95, 1.2), pan: H.panOf(f) }); } return 1 - M.cut; }
    if (f.fig.guard) f.fig.guard.visible = false; fx('chips', p, { n: 18, color: '#b9cbe0', power: 1.6 }); fx('impact', p, { color: '#eaf4ff', size: 2.6, secs: 0.22 }); fx('ring', up(f.x, f.z), { color: M.c, size: 3, secs: 0.4, flat: true }); snd('crack', { gain: 0.8, rate: 0.9, pan: H.panOf(f) }); snd('clang', { gain: 0.45, rate: 0.7, pan: H.panOf(f) });
    f.stunT = Math.max(f.stunT || 0, M.dizzy); f.open = M.open; f.openK = M.openK; H.dropSlam(f); return 1 - M.cut; // 부서졌어요. 비틀거리고 한동안 더 아파요
  }

  // ═════════ 자동 사냥 ═════════
  const rank = (f) => (f.dae ? 3 : f.role === 'heal' ? 2 : f.role === 'bow' ? 1 : 0), path = H.newPath(), aim = { x: 0, z: 0, stop: 0 }; let want = null, pathAt = -9; // want: 아직 멀어서 다가가고 있는 적
  function prefer(cur, arms, r) { // 대두목, 주술사, 궁수부터. 팔이 닿으면 그 적을 돌려주고, 조금 더 멀면 기억해 뒀다가 lead가 그쪽으로 걸어요
    want = null; const was = rank(cur); let best = null, bk = was, far = null, fk = was;
    for (const f of foes) {
      const k = rank(f); if (k <= was || !f.alive || f.drop > 0 || f.mode === 'idle' || f.d > r + ROLE.see) continue;
      if (f.d <= arms + 0.1) { if ((k > bk || (k === bk && best && f.d < best.d)) && H.eyes(f)) { best = f; bk = k; } } else if (k > fk || (k === fk && far && f.d < far.d)) { far = f; fk = k; }
    }
    if (fk > bk) want = far; return best;
  }
  const put = (x, z, stop2) => { aim.x = x; aim.z = z; aim.stop = stop2; return aim; };
  function steer(x, z, stop2) { // 곧게 갈 수 있으면 곧장, 아니면 길의 다음 모퉁이로
    if (F.clearTo(x, z)) return put(x, z, stop2); const me = F.me, now = H.clock(); if (now > pathAt || Math.abs(path.tx - x) + Math.abs(path.tz - z) > 0.6) { pathAt = now + 0.5; H.find(x, z, path); }
    if (!path.ok || !path.n) return null; while (path.i < path.n - 1 && Math.hypot(path.x[path.i] - me.x, path.z[path.i] - me.z) < 0.5) path.i++; return put(path.x[path.i], path.z[path.i], path.i === path.n - 1 ? stop2 : 0);
  }
  const nextOrb = (r) => { let best = null, bd = r; for (const o of orbs) if (o.on && !o.skip) { const d = gap(o); if (d < bd && H.safe(o.x, o.z)) { bd = d; best = o; } } return best; };
  const calls = () => !!stone && stone.on && stone.t > STONE.walk && !fighting() && !H.hold(); // 비석으로 갈 때가 됐는지
  function lead(f, arms) { // 싸우는 동안 발이 갈 데. 그동안에도 f를 쳐요. 갈 데가 없으면 null
    const me = F.me; if (off()) return null;
    for (const o of foes) { // 곧 꽂힐 화살과 들이받기에서 옆으로 비켜서요
      const h = o.blow; if (!o.alive || !h || !h.light || !h.shy || h.t > ROLE.react || !H.inBlow(h)) continue; const p = h.parts[0], cx = Math.cos(p.yaw), cz = -Math.sin(p.yaw), at = (me.x - p.x) * cx + (me.z - p.z) * cz, far = p.wide + 0.4;
      for (const s of at < 0 ? [-1, 1] : [1, -1]) { const go = s * far - at, x = me.x + cx * go, z = me.z + cz * go; if (!F.blocked(x, z) && H.safe(x, z)) return put(x, z, 0.03); }
    }
    const o = ORB.on ? nextOrb(ORB.see) : null, to = o && steer(o.x, o.z, 0.4); if (to) return to; if (o) o.skip = true; // 갈 수 없는 구슬
    if (want && want.alive && want !== f) { const w = steer(want.x, want.z, Math.max(0.9, arms - 0.3)); if (w) return w; }
    return calls() ? steer(stone.x, stone.z, 0.5) : null;
  }
  function goal() { // 칠 적이 없을 때 갈 데: 구슬이 먼저, 오래 기다린 비석이 다음
    if (!H.free()) return null; const o = ORB.on ? nextOrb(ORB.see * 1.4) : null; if (o) { if (++o.tries > 4) o.skip = true; return o; }
    if (!calls()) return null; if (++stone.tries > 5) raise(3, 6); return stone; // 몇 번을 가도 못 닿았으면 더 가까운 데서 다시 솟아요
  }

  // ═════════ 드나들기와 매 프레임 ═════════
  function enter() { // 들판에 설 때마다. 다른 땅이면 물러난 대두목은 잊고 새로 와요
    waveN = 0; waveT = 0; want = null; hideHoop(); if (hurt && hurt.i !== stageNow().i) hurt = null; if (!hurt) daeT = Math.min(daeT, DAE.moved); if (storm) { if (storm.aura) storm.aura.stop(); storm.aura = off() ? null : fx('aura', F.me.fig.root, { color: storm.M.c, r: 0.95 }) || null; }
  }
  function leave() { want = null; waveN = 0; hideHoop(); hideStone(); for (const o of orbs) hideOrb(o); if (storm && storm.aura) { storm.aura.stop(); storm.aura = null; } dim = ctx.dim = 1; if (ctx.renderer) ctx.renderer.toneMappingExposure = BRIGHT; }
  function step(dt, live) {
    if (!live) return; fillHoop(dt); gloom(dt); orbStep(dt); if (off()) return; const free = H.free();
    if (thickT > 0 && free) thickT -= dt; if (waveT > 0 && !H.truce()) waveT -= dt;
    if (!dae && due() && free && !H.hold() && (daeT -= dt) <= 0) { if (ctx.heroHp < F.stat.hp * 0.5) daeT = 1; else if (EVENT.ask('dae')) arrive(); } // 지쳐 있으면 조금 기다려 줘요
    stoneStep(free, dt); stormStep(free, dt);
  }

  return {
    step, enter, leave, chief, walk, win, lost, firm, flow, sweep, rich, waves, wave, room, from, look, arm, suit, act, shot, block, prefer, lead, goal, role: roleOf,
    fall() { hideHoop(); return fighting(); }, // 주인공이 쓰러졌어요. 대두목과 싸우다 쓰러졌으면 참
    crowd: () => (off() ? 1 : fighting() ? DAE.cap : swell(THICK.full)), // 나와 있는 졸개의 수에 곱하는 값
    more: () => (off() || fighting() ? 1 : swell(THICK.more)), rush: () => !fighting() && rushing(), // 한 무리의 수에 곱하는 값, 나오자마자 달려드는지
    free: () => H.free(), swollen: () => thick(), wake: () => wakeAll(), // 황금 도적이 물어봐요
    busy: () => !off() && (H.hold() || fighting() || !!storm || (due() && daeT < 5)), // 이동안에는 난입 고수도, 자동 보스 도전도 기다려요
    boost(st) { if (storm && storm.id === 'wind' && !off()) { st.haste *= storm.M.haste; st.move *= storm.M.move; } return st; }, // 질풍
    seen: () => (fighting() && dae.d < 8.5 ? dae : null), // 카메라가 같이 담을 대두목
    bar: () => (fighting() ? { name: dae.dae.name, lv: dae.dae.lv, k: clamp(dae.hp / dae.max, 0, 1), hp: Math.max(0, dae.hp), max: dae.max } : null),
    waveNo: () => (waves() ? waveN : 0), storm: () => (storm && !off() ? { n: storm.M.n, c: storm.M.c, left: storm.left } : null), stone: () => (stone && stone.on ? stone.tip : null),
  };
}
