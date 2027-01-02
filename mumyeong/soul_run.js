// 무기 혼과 합일이 들판에서 하는 일(표와 셈은 soul.js). 낀 무기의 힘에는 별을 얹어 내고, 얹은 혼은 제 시계와 제 횟수로 따로 터져요. 둘 가운데 하나가 터질 때 합일의 때가 찼으면 둘이 섞인 큰 그림이 이어서 나와요.
// 여기서 낸 피해로는 다른 힘이 또 터지지 않아요(zap). pow는 어느 힘이 때렸는지예요: 1 낀 무기, 2 혼, 3 합일. 쓰러뜨릴 때 터지는 힘이 서로를 부르지 않게 가려요.
import { makeUniq } from './uniq_run.js';
import { UNIQ } from './uniq.js';
import { SOUL, MIX, FUSE, gemStar, gemOf, gemLog, gemK, soulNow, soulK, soulUp, mixForce, pairNow, soulTry } from './soul.js';
import { S, chance } from './core.js';
import { autoSoul, foundMix, uniqName } from './data.js';
import { makeTeam, HUSH } from './climb_run.js';
import { climbZone, rise } from './climb.js';

const TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a), at = (x, y, z) => ({ x, y, z });
const live = (o) => o && o.alive && !(o.drop > 0);

// F는 field.js의 도구 묶음이에요. H: stage() 지금 스테이지, clock() 들판의 시계, fighting() 싸우는 중인지, foe() 노리는 적
export function askTag(t, text) { // 바닥의 이름 옆에 금빛 물음표. 낀 무기와 아직 못 본 합일을 낼 것이에요
  const m = t.material.map, g = m.image.getContext('2d'); g.font = '700 46px "Song Myung","Nanum Myeongjo","Batang",serif'; const x = Math.min(484, 256 + g.measureText(text).width / 2 + 34); g.font = '700 58px "Song Myung","Nanum Myeongjo","Batang",serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 11; g.strokeStyle = 'rgba(14,9,6,.95)'; g.strokeText('?', x, 41); g.fillStyle = '#ffd54a'; g.fillText('?', x, 41); m.needsUpdate = true;
}

export function makeSoul(F, H, bare) { // bare: 그림 없이 합일만 낼 때 쓰는 둘째 벌(climb_run.js)
  const wrap = (pow, more) => Object.create(F, { strike: { value: (f, q, o) => F.strike(f, q, { ...o, pow }) }, knife: { value: (f, q, o) => F.knife(f, q, { ...o, pow }) }, area: { value: (r, k, o) => F.area(r, k, { ...o, pow }) }, ...more });
  const mute = { addCoin: { value: () => {} } }, sets = {}, set = (id, pow, more) => sets[id] || (sets[id] = makeUniq(wrap(pow, more))); // 힘마다 따로 둬요. 둘레를 도는 칼이 서로를 걷어 내지 않아요
  const G = { fire: (u, f, k) => set('mix', 3).fire(u, f, k) }, P = wrap(3);
  let mark = 0, it = null, left = 0, next = 0, count = 0, mixT = MIX.every * 0.5, pair = -1, stageZ = 0;

  let low = null; const team = bare ? null : makeTeam(F, H, { fire: set, blend: (p, f, k, show) => (show ? { blend } : low || (low = makeSoul(Object.create(F, HUSH), H, true))).blend(p, f, k) }); // 무한의 탑에서 쌓은 혼들

  // ───────── 힘 하나를 내요. 별 다섯이면 조금 늦게 한 번 더 ─────────
  function burst(id, pow, i, f, k, rate = 1) { // rate: 피해에만 곱하는 지역의 몫
    const g = gemOf(i), u = rate === 1 ? g : { ...g, k: g.k * rate }, r = set(id, pow).fire(u, f, k); if (r === false) return false;
    if (gemStar(i) > 4 && u.fx !== 'moon') F.later(SOUL.gap, () => { if (F.ok()) set(`${id}2`, pow, mute).fire(u, f, k * SOUL.twice); });
    if (mixT <= 0 && pair >= 0) { mixT = MIX.every; F.later(0.16, () => fuse(f)); } return r;
  }
  const worn = (u, f, k) => { const i = UNIQ.indexOf(u); return burst('one', 1, i, f, k * gemK(i)); }; // 낀 무기의 힘. field.js가 터질 때마다 불러요

  // ───────── 혼: 낀 무기와 같은 규칙으로 따로 세요 ─────────
  function sync() { // 1초에 네 번. 얹은 것과 지역이 바뀌었는지 봐요
    if (!SOUL.on) { it = null; pair = -1; return; } if (S.way) soulTry(); if (autoSoul()) F.ui('log', '혼 장착', uniqName(S.soul), UNIQ[S.soul].c);
    stageZ = H.stage().zone; let i = soulNow(); pair = pairNow(); if (team && team.sync()) { pair = -1; stageZ = climbZone(); if (rise.held.some((h) => h.i === i)) i = -1; /* 탑에서 얹은 혼과 같으면 한 번만 터져요 */ } if (i < 0) { it = null; return; }
    const k = soulK(i), rate = soulUp(i, stageZ); if (it && it.i === i) { it.k = k; it.rate = rate; } else { it = { i, u: UNIQ[i], k, rate }; left = 2; next = 0; count = 0; }
  }
  function proc(on, f) {
    if (!it || it.u.on !== on) return; const { i, u, k, rate } = it, now = H.clock();
    if (on === 'every') { if (++count < u.v) return; count = 0; } else if (now < next || ((on === 'hit' || on === 'kill') && !chance(u.v))) return; else next = now + (on === 'crit' || on === 'skill' ? u.v : 0.2);
    F.later(0.09, () => { if (F.ok()) burst('two', 2, i, f, k, rate); });
  }
  function hit(f, q, o) { // 때릴 때마다. 쓰러뜨렸으면 어느 힘이었는지 적어 둬요
    if (team) team.hit(f, q, o);
    mark = f.hp <= 0 ? o.pow || 0 : 0; if (!it || !o.main || o.zap) return; const on = it.u.on; proc(q.crit && on === 'crit' ? 'crit' : on === 'every' ? 'every' : 'hit', f);
  }
  const mine = () => mark < 2; // 낀 무기의 '처치 시'를 불러도 되는지. 혼과 합일이 잡은 것으로는 안 터져요
  function kill(f, mute) { const m = mark; mark = 0; f.pow = m; /* 날아가는 몸과 옷의 폭발이 이어받아요 */ if (team) team.kill(f, m); if (it && !mute && m !== 1 && m < 3) proc('kill', { x: f.x, y: f.y, z: f.z, fig: f.fig, alive: false }); }
  const cast = (f) => { if (team) team.cast(f); if (it) F.later(0.4, () => proc('skill', f)); };
  function step(dt) {
    if (team) team.step(dt); const f = H.foe(); if (!H.fighting() || !live(f)) { if (mixT > 0) mixT = Math.max(0, mixT - dt); return; } // 걸어가는 동안에도 합일의 때는 차요
    if (it && it.u.on === 'time' && (left -= dt) <= 0) left = burst('two', 2, it.i, f, it.k, it.rate) === false ? 0.5 : it.u.v;
    if (pair >= 0 && (mixT -= dt) < -MIX.wait) { mixT = MIX.every; fuse(f); }
  }
  function leave() { mark = 0; mixT = Math.max(mixT, 1); left = Math.max(left, 0.8); }

  // ───────── 합일 ─────────
  const fx = (...a) => F.fx(...a), later = (secs, fn) => F.later(secs, () => { if (F.ok()) fn(); });
  const spot = (c, a, r, up = 0.06) => { const x = c.x + Math.sin(a) * r, z = c.z + Math.cos(a) * r; return at(x, F.ground(x, z) + up, z); };
  const foot = (o) => at(o.x, o.y + 0.07, o.z), mid = (o, k = 0.55) => at(o.x, o.y + o.fig.height * k, o.z), up = (c, h) => at(c.x, c.y + h, c.z), me = () => at(F.me.x, F.me.y + 0.07, F.me.z);
  const ring = (c, color, size, secs = 0.45) => fx('ring', c, { color, size, secs, flat: true });
  const area = (c, r, k, color, o) => P.area(r, k, { at: c, big: true, zap: true, color, ...o });
  const each = (c, r, fn) => { for (const o of F.foes) if (live(o) && Math.hypot(o.x - c.x, o.z - c.z) < r) fn(o); };
  const chill = (c, r, secs) => each(c, r, (o) => { o.cold = Math.max(o.cold || 0, secs); }), burn = (c, r, secs, k) => each(c, r, (o) => { o.burn = secs; o.burnQ = F.stat.atk * k * 0.08; });
  const all = (r, n) => F.around(r, n), one = (o, k, color, more) => { if (live(o)) P.strike(o, F.roll(k), { main: true, big: true, zap: true, color, ...more }); };
  const boom = (c, color, r, more) => { ring(c, color, r * 1.9, 0.35); fx('burst', c, { color, size: r * 0.72, secs: 0.45 }); fx('splash', c, { color, size: r * 0.8, secs: 0.4 }); F.snd('boom', { gain: 0.55, rate: rnd(1, 1.25) }); if (more) F.shake(more); };
  // 불+얼음부터 바람+짐승까지 soul.js의 FUSE와 같은 차례예요. c: 가운데 바닥, f: 노린 적, k: 한 번의 세기, q: 그 합일
  const SHOW = {
    빙화폭(c, f, k, q) { // 얼음 기둥이 둘러서고, 그 속의 불이 한꺼번에 깨고 나와요
      F.snd('cue', { gain: 0.6, rate: 1.4 }); for (let i = 0; i < 6; i++) fx('crystal', spot(c, (i / 6) * TAU, 2.5), { r: 1.1, h: 2.9, n: 5, secs: 0.62, color: q.d }); later(0.2, () => { area(c, 3.8, k * 0.6, q.d); chill(c, 3.8, 2); });
      later(0.72, () => { boom(c, q.c, 4.4, 0.04); fx('impact', up(c, 1), { color: q.c, size: 2.6 }); for (let i = 0; i < 3; i++) { const p = spot(c, (i / 3) * TAU + 0.5, 2.2); fx('lance', p, at(p.x, p.y + 3, p.z), { secs: 0.12, color: q.c, size: 1.3 }); } fx('smoke', up(c, 1.4), { n: 18, color: '#e9f4f7' }); area(c, 4, k * 1.4, q.c); });
    },
    독염(c, f, k, q) { // 독 안개에 불이 옮겨붙어 줄줄이 타올라요
      fx('pool', c, { kind: 'venom', r: 3.6, n: 10, secs: 1.5, color: '#7fd02a' }); fx('cloud', c, { r: 3.8, secs: 1.4, color: '#8fd05a' }); F.snd('palm', { gain: 0.6, rate: 0.8 });
      for (let i = 0; i < 9; i++) later(0.42 + i * 0.09, () => { const p = spot(c, i * 2.1, 0.5 + i * 0.36); fx('burst', p, { color: i % 2 ? q.c : q.d, size: 2, secs: 0.4 }); if (i % 2) fx('lance', p, at(p.x, p.y + 2.2, p.z), { secs: 0.14, color: q.c, size: 1.2 }); if (i % 3 === 0) { F.snd('boom', { gain: 0.45, rate: 1.35 }); area(c, 4, k, q.c, { tox: 3 }); burn(c, 4, 3, k); } });
    },
    뇌화(c, f, k, q) { // 번개가 옮겨 다니고, 닿은 적마다 불이 터져요
      const list = all(9, 8); F.snd('zap', { gain: 1 }); let a = null; list.forEach((o, i) => { const from = a; a = o; later(i * 0.07, () => { if (!live(o)) return; fx('bolt', from && live(from) ? mid(from) : up(foot(o), 7), mid(o), { color: q.c, secs: 0.3, width: 2.6 }); fx('impact', mid(o), { color: '#fff2c0', size: 2 }); one(o, k, q.c); const p = foot(o); later(0.24, () => { boom(p, q.d, 1.9); fx('spark', up(p, 0.8), { n: 12, color: q.c, power: 1.3 }); one(o, k, q.d); }); }); });
    },
    화염검(c, f, k, q) { // 타오르는 큰 칼이 내리꽂히고, 불기둥이 둥글게 퍼져요
      ring(c, q.c, 7, 0.5); fx('giant', c, { kind: 'sword', size: 6, secs: 0.4, stay: 0.9, color: q.c }); later(0.4, () => { boom(c, q.c, 3.6, 0.045); area(c, 3.8, k * 1.4, q.c); burn(c, 3.8, 3, k); });
      for (let j = 0; j < 2; j++) later(0.62 + j * 0.24, () => { const R = 1.8 + j * 1.5; for (let i = 0; i < 5; i++) { const p = spot(c, (i / 5) * TAU + j * 0.6, R); fx('lance', p, at(p.x, p.y + 2.4 - j * 0.5, p.z), { secs: 0.12, color: q.c, size: 1.2 }); } F.snd('hitBig', { gain: 0.5, rate: 0.9 }); area(c, 4, k * 0.8, q.c); });
    },
    유성우(c, f, k, q) { // 불붙은 바위 다섯이 비스듬히 쏟아져요
      F.snd('cue', { gain: 0.5, rate: 0.7 }); for (let i = 0; i < 5; i++) later(i * 0.19, () => { const o = F.closest(9), b = i && o && i % 2 ? foot(o) : spot(c, i * 2.5, i ? 2 : 0), from = at(b.x + 4.5, b.y + 9, b.z - 2); fx('trail', from, up(b, 0.4), { color: q.c, size: 1.3, secs: 0.55 }); fx('trail', from, up(b, 0.4), { color: '#fff0b0', size: 0.5, secs: 0.45 }); fx('giant', b, { kind: 'orb', size: 2.7, secs: 0.3, stay: 0.25, color: q.c }); later(0.3, () => { boom(b, q.c, 2.6, 0.025); fx('dust', b, { n: 10, size: 1.5, color: q.d }); area(b, 2.7, k, q.c); burn(b, 2.7, 2, k); }); });
    },
    화선풍(c, f, k, q) { walk(c, k, q, { r: 2.3, h: 5.4, n: q.hits, step(p, i) { if (i % 2) fx('burst', p, { color: q.c, size: 2, secs: 0.4 }); fx('spark', up(p, 1.4), { n: 10, color: q.c, power: 1.4 }); burn(p, 2.8, 3, k); } }); },
    주작(c, f, k, q) { // 불새가 화면을 가르며 지나가고, 지나간 자리가 타올라요
      const m = me(), yaw = F.toward(m, c), sx = Math.sin(yaw), cz = Math.cos(yaw); F.snd('roar', { gain: 0.5, rate: 1.9 }); fx('beast', at(m.x - sx * 2, m.y + 2.6, m.z - cz * 2), at(c.x + sx * 5, c.y + 1.2, c.z + cz * 5), { kind: 'bird', secs: 0.7, size: 2.6, color: q.c, stay: 0.15 });
      for (const s of [-1, 1]) fx('gale', at(m.x + cz * s * 1.6, m.y + 1, m.z - sx * s * 1.6), yaw, { long: 9, wide: 2.2, secs: 0.6, color: q.d }); for (let i = 0; i < 6; i++) later(0.12 + i * 0.1, () => { const d = (i / 5) * (Math.hypot(c.x - m.x, c.z - m.z) + 3), p = at(m.x + sx * d, 0, m.z + cz * d); p.y = F.ground(p.x, p.z) + 0.06; fx('burst', p, { color: i % 2 ? q.d : q.c, size: 2.2, secs: 0.45 }); if (i === 2 || i === 4) { F.snd('boom', { gain: 0.6, rate: 1.1 }); area(c, 4.2, k, q.c); burn(c, 4.2, 3, k); } });
    },
    빙독무(c, f, k, q) { // 서리 무늬 위로 푸른 독 안개가 끼어요
      fx('seal', c, { kind: 'frost', r: 4.2, secs: 2.2, color: q.d, spin: 0.9 }); fx('cloud', c, { r: 4.2, secs: 2.2, color: q.c }); F.snd('whirl', { gain: 0.6, rate: 0.7 }); for (let i = 0; i < 4; i++) later(0.2 + i * 0.45, () => { for (let j = 0; j < 3; j++) fx('crystal', spot(c, i * 1.1 + (j / 3) * TAU, 1.2 + i * 0.8), { r: 0.6, h: 1.3, n: 4, secs: 0.5, color: q.c }); ring(c, q.c, 8); area(c, 4.2, k, q.c, { big: i === 3, tox: 3 }); chill(c, 4.2, 2); });
    },
    빙뢰(c, f, k, q) { // 얼음 기둥 다섯 사이를 번개가 별처럼 이어요
      const top = []; for (let i = 0; i < 5; i++) { const p = spot(c, (i / 5) * TAU, 3.3); top.push(up(p, 2)); fx('crystal', p, { r: 0.8, h: 2.8, n: 4, secs: 1.25, color: q.c }); } F.snd('cue', { gain: 0.5, rate: 1.5 });
      for (let j = 0; j < 3; j++) later(0.34 + j * 0.28, () => { for (let i = 0; i < 5; i++) fx('bolt', top[i], top[(i + 2) % 5], { color: j % 2 ? q.c : q.d, secs: 0.2, width: 1 }); F.snd('zap', { gain: 0.7, rate: 1 + j * 0.12 }); area(c, 3.9, k, q.d, { stun: j ? 0 : 0.6 }); chill(c, 3.9, 1.5); });
    },
    빙검우(c, f, k, q) { // 얼음 칼이 비처럼 꽂히고, 꽂힌 자리가 얼어요
      F.snd('draw', { gain: 0.7, rate: 1.3 }); for (let i = 0; i < 16; i++) later(0.05 + i * 0.055, () => { const b = spot(c, i * 2.4, 0.4 + (i % 8) * 0.48); fx('sword', at(b.x - 1.6, b.y + 7, b.z - 0.6), b, { secs: 0.17, color: q.c, size: 1.9 }); if (i % 4 === 3) later(0.17, () => { fx('crystal', b, { r: 1, h: 1.5, n: 5, secs: 0.45, color: q.c }); F.snd('hit', { gain: 0.6, rate: 1.3 }); area(c, 4, k, q.c, { big: i > 14 }); chill(c, 4, 1.5); }); });
    },
    빙산(c, f, k, q) { // 집채만 한 얼음이 떨어져 갈라져요
      ring(c, q.c, 7, 0.5); fx('giant', c, { kind: 'orb', size: 3.8, secs: 0.42, stay: 0.02, color: q.c }); later(0.42, () => { boom(c, q.c, 3.6, 0.045); fx('crystal', c, { r: 1.9, h: 4.2, n: 7, secs: 0.9, color: q.c }); for (let i = 0; i < 4; i++) fx('crystal', spot(c, (i / 4) * TAU + 0.6, 2.9), { r: 0.8, h: 1.7, n: 5, secs: 0.8, color: q.d }); fx('dust', c, { n: 16, size: 2, color: '#dcefff' }); area(c, 4.7, k, q.c, { stun: 0.8 }); chill(c, 4.7, 3); });
    },
    빙설풍(c, f, k, q) { // 눈보라 두 줄기가 엇갈려 지나가요
      F.snd('whirl', { gain: 0.9, rate: 0.9 }); for (const s of [-1, 1]) fx('twister', spot(c, s * 1.57, 3.8), { r: 1.7, h: 4.6, secs: 1.6, color: q.c, to: spot(c, -s * 1.57, 3.8) }); fx('vortex', c, { r: 4.4, secs: 1.5, color: q.d, turns: 3 }); fx('petals', up(c, 1.2), { n: 26, r: 4.4, secs: 1.6, color: '#ffffff' });
      for (let i = 0; i < 5; i++) later(0.2 + i * 0.28, () => { if (i % 2) ring(c, q.d, 7.6, 0.3); area(c, 4.4, k, q.c, { big: i > 3 }); chill(c, 4.4, 2.5); });
    },
    백호(c, f, k, q) { // 흰 호랑이가 뛰어들어 할퀴고, 발자국마다 얼음이 솟아요
      const m = me(), yaw = F.toward(m, c), sx = Math.sin(yaw), cz = Math.cos(yaw), D = Math.hypot(c.x - m.x, c.z - m.z) + 3; F.snd('roar', { gain: 0.9, rate: 1.1 }); fx('beast', at(m.x - sx * 1.5, m.y, m.z - cz * 1.5), at(m.x + sx * D, c.y, m.z + cz * D), { kind: 'tiger', secs: 0.55, size: 2.3, color: q.c, stay: 0.3 });
      for (let i = 0; i < 5; i++) later(0.14 + i * 0.1, () => { const d = (i / 4) * D, x = m.x + sx * d + cz * (i % 2 ? 0.7 : -0.7), z = m.z + cz * d - sx * (i % 2 ? 0.7 : -0.7); fx('crystal', at(x, F.ground(x, z) + 0.06, z), { r: 1, h: 1.7, n: 5, secs: 0.6, color: q.d }); }); for (let i = 0; i < 3; i++) later(0.42 + i * 0.07, () => { fx('slash', up(c, 0.5 + i * 0.45), { angle: 0.75, size: 4.2, color: q.d, secs: 0.3, width: 1.4 }); if (!i) F.shake(0.035); area(c, 3.6, k, q.c, { big: i > 1 }); chill(c, 3.6, 2); });
    },
    독뢰(c, f, k, q) { // 초록 벼락이 적마다 떨어지고 독이 튀어요
      F.snd('zap', { gain: 1, rate: 0.8 }); F.shake(0.03); all(9, 8).forEach((o, i) => later(i * 0.05, () => { if (!live(o)) return; const p = foot(o); fx('bolt', at(p.x + rnd(-1, 1), p.y + 8, p.z), p, { color: q.c, secs: 0.3, width: 1.9 }); fx('splash', p, { color: q.c, size: 2.6, secs: 0.5 }); one(o, k, q.c, { tox: 4 }); later(0.35, () => { fx('burst', p, { color: '#7fd02a', size: 1.5, secs: 0.4 }); fx('smoke', up(p, 0.9), { n: 8, color: '#8fd05a' }); one(o, k, q.d, { tox: 4, big: false }); }); }));
    },
    독검진(c, f, k, q) { // 독 바른 칼들이 땅에서 솟은 채 둥근 진을 쳐요
      fx('seal', c, { kind: 'charm', r: 3.9, secs: 2.5, color: q.c, spin: 1.2 }); fx('pool', c, { kind: 'swords', r: 3.5, n: 12, secs: 2.4, color: q.c }); F.snd('draw', { gain: 0.9, rate: 0.8 }); for (let i = 0; i < 6; i++) later(0.25 + i * 0.36, () => { const a = i * 1.05; fx('trail', up(spot(c, a, 3.3), 0.9), up(spot(c, a + Math.PI, 3.3), 0.9), { color: q.d, size: 0.5, secs: 0.3 }); F.snd('swing', { gain: 0.45, rate: 1.2 }); area(c, 3.9, k, q.c, { big: i > 4, tox: 2 }); });
    },
    독운석(c, f, k, q) { // 독 오른 바위가 떨어져 웅덩이를 남겨요
      ring(c, q.c, 7, 0.5); fx('giant', c, { kind: 'orb', size: 3.3, secs: 0.44, stay: 0.35, color: q.c }); later(0.44, () => { boom(c, q.c, 3.8, 0.045); fx('dust', c, { n: 14, size: 1.8, color: q.d }); fx('pool', c, { kind: 'venom', r: 3.7, n: 12, secs: 2.4, color: q.c }); area(c, 4, k * 2, q.c, { tox: 6, stun: 0.5 }); }); for (let i = 0; i < 3; i++) later(0.95 + i * 0.5, () => { fx('splash', spot(c, i * 2.2, 1.8), { color: q.c, size: 2, secs: 0.5 }); area(c, 3.8, k, q.c, { big: false, tox: 3 }); });
    },
    독풍(c, f, k, q) { // 앞으로 부채처럼 독바람이 휩쓸어요
      const m = me(), yaw = F.toward(m, c); F.snd('whirl', { gain: 0.9, rate: 1.1 }); for (let j = 0; j < 3; j++) later(j * 0.17, () => { for (const a of [-0.55, 0, 0.55]) fx('gale', up(m, 0.9), yaw + a, { long: 8.5, wide: 3.2, secs: 0.6, color: j % 2 ? q.d : q.c }); fx('cloud', spot(m, yaw, 2 + j * 2), { r: 2.2 + j * 0.5, secs: 1, color: q.c }); area(c, 4.3, k, q.c, { big: j > 1, tox: 5 }); });
    },
    만사굴(c, f, k, q) { // 뱀 떼가 한가운데에서 쏟아져 나와 물어요
      fx('pool', c, { kind: 'venom', r: 2, n: 6, secs: 1, color: q.c }); ring(c, q.c, 5); F.snd('palm', { gain: 0.8, rate: 0.7 }); for (let i = 0; i < 10; i++) later(i * 0.03, () => fx('snake', up(c, 0.3), up(spot(c, (i / 10) * TAU, 4.2), 0.2), { secs: 0.5, color: i % 2 ? q.c : q.d, size: 1.7 }));
      all(9, 9).forEach((o, i) => later(0.2 + i * 0.05, () => { if (!live(o)) return; fx('snake', up(c, 0.4), mid(o), { secs: 0.24, color: q.d, size: 1.9 }); for (let j = 0; j < 2; j++) later(0.24 + j * 0.2, () => one(o, k, q.c, { tox: 5, big: !j })); }));
    },
    낙뢰검(c, f, k, q) { // 벼락이 꽂힌 칼에서 사방으로 번개가 뻗어요
      ring(c, q.d, 6, 0.5); fx('giant', c, { kind: 'sword', size: 6.6, secs: 0.38, stay: 0.9, color: q.d }); later(0.38, () => { fx('bolt', up(c, 11), up(c, 3.6), { color: q.c, secs: 0.34, width: 2.8 }); boom(c, q.c, 2.8, 0.045); F.snd('zap', { gain: 1, rate: 0.75 }); area(c, 3.9, k, q.c, { stun: 0.5 }); });
      later(0.64, () => { F.snd('zap', { gain: 0.8, rate: 1.15 }); for (let i = 0; i < 7; i++) fx('bolt', up(c, 3.4), spot(c, (i / 7) * TAU, 4), { color: i % 2 ? '#8fb4ff' : q.c, secs: 0.3, width: 1.3 }); area(c, 4.2, k, q.c); });
    },
    벽력암(c, f, k, q) { // 바위가 깨진 틈에서 번개가 거꾸로 솟구쳐요
      ring(c, q.d, 7, 0.5); fx('giant', c, { kind: 'orb', size: 3.2, secs: 0.44, stay: 0.1, color: q.d }); later(0.44, () => { fx('seal', c, { kind: 'quake', r: 4.4, secs: 1.3, color: q.c }); fx('dust', c, { n: 18, size: 2 }); F.snd('quake', { gain: 0.8 }); F.shake(0.05); area(c, 4.3, k, q.d, { stun: 0.8 }); });
      later(0.72, () => { F.snd('zap', { gain: 1, rate: 0.9 }); for (let i = 0; i < 7; i++) { const p = spot(c, (i / 7) * TAU, 2.9); fx('bolt', p, at(p.x + rnd(-0.5, 0.5), p.y + 5, p.z), { color: q.c, secs: 0.34, width: 1.7 }); } area(c, 4.3, k, q.c); });
    },
    뇌운(c, f, k, q) { // 먹구름이 머리 위에 걸리고 벼락이 이어져요
      const puff = () => { for (let i = 0; i < 5; i++) fx('smoke', up(spot(c, (i / 5) * TAU, 1.9), 4.6), { n: 9, color: i % 2 ? '#3a3a5c' : '#57527c' }); }; puff(); fx('vortex', up(c, 0), { r: 4.2, secs: 2, color: q.c, turns: 3 }); F.snd('quake', { gain: 0.5, rate: 0.8 });
      for (let i = 0; i < 10; i++) later(0.25 + i * 0.17, () => { const o = i % 2 ? null : F.closest(8), b = o ? foot(o) : spot(c, i * 2.4, rnd(0.8, 3.4)); if (i % 3 === 0) puff(); fx('bolt', at(b.x + rnd(-0.8, 0.8), c.y + 4.7, b.z), b, { color: i % 2 ? q.c : q.d, secs: 0.26, width: 2.6 }); fx('impact', b, { color: q.d, size: 2 }); if (i % 2 === 0) { F.snd('zap', { gain: 0.6, rate: rnd(0.8, 1.1) }); area(c, 4.2, k, q.d, { big: i > 7 }); } });
    },
    뇌룡(c, f, k, q) { // 번개를 두른 용이 적을 꿰며 날아요
      F.snd('roar', { gain: 0.7, rate: 0.9 }); G.fire({ fx: 'dragon', k, r: 11, hits: q.hits, c: q.c }, f, 1); for (let i = 0; i < 7; i++) later(0.15 + i * 0.11, () => { const b = spot(c, i * 2.4, 0.5 + i * 0.5); fx('bolt', up(b, 6), b, { color: i % 2 ? q.d : q.c, secs: 0.22, width: 1.4 }); if (i % 2 === 0) F.snd('zap', { gain: 0.5, rate: 1.1 }); });
    },
    검산(c, f, k, q) { // 땅에서 칼날이 겹겹이 솟아 산이 돼요
      F.snd('quake', { gain: 0.6, rate: 1.2 }); for (let j = 0; j < 3; j++) later(j * 0.19, () => { const R = 0.5 + j * 1.5, n = 2 + j * 3, H = 4 - j * 0.9; for (let i = 0; i < n; i++) { const p = spot(c, (i / n) * TAU + j * 0.5, R); fx('lance', at(p.x, p.y - 0.6, p.z), at(p.x + (p.x - c.x) * 0.14, p.y + H, p.z + (p.z - c.z) * 0.14), { secs: 0.1, color: j % 2 ? q.d : '#b8a888', size: 1.5, kind: 'pike' }); } fx('dust', spot(c, j * 2, R), { n: 9, size: 1.5 }); F.snd('hitBig', { gain: 0.6, rate: 0.85 + j * 0.1 }); F.shake(0.02); area(c, 4.2, k, q.c, { big: j > 1 }); });
    },
    질풍검(c, f, k, q) { // 주인공 둘레에서 검기가 꽃잎처럼 세 번 퍼져요
      F.snd('swingBig', { gain: 0.8, rate: 1.2 }); for (let j = 0; j < 3; j++) later(j * 0.2, () => { const m = me(); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + j * 0.52; fx('crescent', up(m, 0.8), a, { long: 6.4, secs: 0.42, color: j % 2 ? q.d : q.c, size: 2.9 }); } if (!j) fx('vortex', m, { r: 3.4, secs: 0.5, color: q.c, turns: 2 }); F.snd('swing', { gain: 0.6, rate: 1 + j * 0.15 }); area(m, 6, k, q.c, { big: j > 1 }); });
    },
    검룡(c, f, k, q) { // 은빛 용이 지나간 자리로 칼이 줄지어 꽂혀요
      F.snd('draw', { gain: 0.8, rate: 0.9 }); G.fire({ fx: 'dragon', k, r: 11, hits: q.hits, c: q.c }, f, 1); const m = me(), yaw = F.toward(m, c), D = Math.hypot(c.x - m.x, c.z - m.z) + 3; for (let i = 0; i < 12; i++) later(0.16 + i * 0.06, () => { const d = 0.8 + (i / 11) * D, w = Math.sin(i * 1.1) * 1.5, x = m.x + Math.sin(yaw) * d + Math.cos(yaw) * w, z = m.z + Math.cos(yaw) * d - Math.sin(yaw) * w, b = at(x, F.ground(x, z) + 0.06, z); fx('sword', up(b, 6.5), b, { secs: 0.15, color: i % 2 ? q.c : q.d, size: 1.9 }); if (i % 3 === 0) F.snd('hit', { gain: 0.5, rate: 1.4 }); });
    },
    황사풍(c, f, k, q) { // 모래가 크게 돌며 적을 가운데로 끌어모아요
      fx('twister', c, { r: 3.2, h: 4.4, secs: 2.1, color: q.c }); fx('cloud', c, { r: 4.6, secs: 2, color: q.c }); F.snd('whirl', { gain: 1, rate: 0.7 });
      for (let i = 0; i < 6; i++) later(0.2 + i * 0.3, () => { const p = spot(c, i * 2, 2.6); fx('dust', p, { n: 9, size: 1.7, color: q.d }); fx('impact', up(p, 1), { color: q.d, size: 1.6 }); area(c, 4.5, k, q.c, { big: i > 4 }); each(c, 5.2, (o) => { if (o.boss || o.big) return; const d = Math.hypot(o.x - c.x, o.z - c.z); if (d > 0.7) F.shove(o, ((c.x - o.x) / d) * 0.4, ((c.z - o.z) / d) * 0.4); }); });
    },
    현무(c, f, k, q) { // 큰 거북이 하늘에서 내려앉아 땅을 갈라요
      ring(c, q.c, 8, 0.5); fx('beast', up(c, 9), at(c.x + 0.3, c.y, c.z + 0.3), { kind: 'turtle', secs: 0.5, size: 1.9, color: q.c, stay: 0.55 }); later(0.5, () => { fx('seal', c, { kind: 'quake', r: 4.8, secs: 1.4, color: q.d }); boom(c, q.d, 4, 0.05); F.snd('quake', { gain: 0.9 }); fx('dust', c, { n: 20, size: 2.2 }); area(c, 4.8, k, q.d, { stun: 1 }); });
      later(0.8, () => { for (let i = 0; i < 6; i++) { const p = spot(c, (i / 6) * TAU, 3.5); fx('lance', at(p.x, p.y - 0.5, p.z), at(p.x, p.y + 1.9, p.z), { secs: 0.12, color: q.d, size: 1.4, kind: 'pike' }); } ring(c, q.c, 8.4); F.snd('boom', { gain: 0.6, rate: 0.9 }); area(c, 4.8, k, q.c); });
    },
    질풍랑(c, f, k, q) { // 늑대 떼가 바람을 타고 나란히 내달려요
      const m = me(), yaw = F.toward(m, c), sx = Math.sin(yaw), cz = Math.cos(yaw), D = Math.hypot(c.x - m.x, c.z - m.z) + 4.5; F.snd('roar', { gain: 0.6, rate: 1.4 }); [0, -1, 1, -2, 2].forEach((s, i) => later(i * 0.07, () => { const x = m.x - sx * 2 + cz * s * 1.35, z = m.z - cz * 2 - sx * s * 1.35; fx('beast', at(x, m.y, z), at(x + sx * (D + 2), m.y, z + cz * (D + 2)), { kind: 'wolf', secs: 0.6, size: 1.25, color: i % 2 ? q.c : q.d, stay: 0.05 }); fx('gale', at(x, m.y + 0.8, z), yaw, { long: D + 2, wide: 1.2, secs: 0.5, color: q.c }); })); for (let j = 0; j < 3; j++) later(0.3 + j * 0.15, () => { F.snd('swing', { gain: 0.5, rate: 1.2 }); area(c, 4, k, q.c, { big: j > 1 }); });
    },
  };
  function walk(c, k, q, o) { // 큰 회오리가 주인공 앞에서 적의 너머까지 걸어가요
    const m = me(), yaw = F.toward(m, c), a = spot(m, yaw, 1.2), b = spot(c, yaw, 2.6), secs = 1.7; F.snd('whirl', { gain: 1, rate: 0.85 }); fx('twister', a, { r: o.r, h: o.h, secs, color: q.c, to: b });
    for (let i = 0; i < o.n; i++) later(0.15 + i * (1.4 / o.n), () => { const t = (0.15 + i * (1.4 / o.n)) / secs, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t, p = at(x, F.ground(x, z) + 0.06, z); o.step(p, i); area(p, o.r + 1.3, k, q.c, { big: i === o.n - 1 }); });
  }
  function fuse(f) { // 지금 낀 것과 얹은 것이 섞여요
    const p = pairNow(); if (p < 0 || !F.ok()) { mixT = 1; return; } const o = live(f) ? f : F.closest(9); if (!o) { mixT = 0.5; return; }
    const q = FUSE[p], c = foot(o), k = (mixForce(stageZ) * q.m) / q.hits; ring(me(), q.c, 3, 0.35); const found = foundMix(p); if (!found) fx('num', up(c, 3), q.n, { cls: 'big', ink: q.c, k: 1.35 }); SHOW[q.n](c, o, k, q);
    if (found) { F.slow(0.28, 0.45); F.ui('mix', p); }
  }
  const blend = (p, f, k) => { const q = FUSE[p]; SHOW[q.n](foot(f), f, k, q); }; // 세기를 정해서 합일 하나를 내요
  // ───────── 거듭 얻은 고유 무기 ─────────
  function got(r) { // 주운 순간. 빛이 몸으로 빨려 들어가고, 왼쪽 알림에 별이 적혀요
    if (!r || !(r.u >= 0) || !r.more) return; const c = UNIQ[r.u].c, m = me(); for (let i = 0; i < 3; i++) fx('flow', up(spot(m, i * 2.1, 1.7), 0.4 + i * 0.5), F.me.fig.chest, { n: 9, color: c, secs: 0.45 });
    if (r.coin) F.ui('log', ...gemLog(r)); if (!r.rose) return; // 바닥에서 주워 안 팔린 것은 screen.js의 gear가 적어요
    ring(m, c, 4.5, 0.6); fx('burst', m, { color: c, size: 3.4, secs: 0.8 }); F.snd('level', { gain: 0.6 });
  }
  return { worn, hit, mine, kill, cast, sync, step, leave, got, blend, show: (p, f) => { const q = FUSE[p]; SHOW[q.n](foot(f), f, 0.01, q); } };
}
