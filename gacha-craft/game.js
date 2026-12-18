/* 1/70 뽑기 난투 크래프트판. 나 + 봇 7명. 판정과 봇은 블록판(gacha-block)과 같다.
 * 다른 점: 캐릭터 등 뒤 눈높이 시점(V로 1인칭), 직접 휘두르는 공격, 하트와 칸 막대 화면, 구름과 안개와 언덕.
 * 폰(왼쪽 끌어 이동, 오른쪽 끌어 둘러보기, 오른쪽 톡 공격)과 PC(WASD, 마우스, 클릭) 둘 다 된다. */
import * as THREE from 'three';
import { GLTFLoader } from './vendor/loaders/GLTFLoader.js';

const D = window.GB_DATA;
const $ = (id) => document.getElementById(id);

// ---------------------------------------------------------------- 맵 (단위: px, 블록 하나 = 40px)
const W = 1400, H = 2100, S = 1 / 40;
const TOP = 175; // 이 위로는 학교 건물
const BEACON = { x: 700, y: 1100, r: 72 };
const BEACON_LIFT = 0.35;
const LOCKERS = [
  { x: 95, y: 1000 }, { x: 1305, y: 1000 }, { x: 95, y: 620 }, { x: 1305, y: 620 },
  { x: 95, y: 1380 }, { x: 1305, y: 1380 }, { x: 95, y: 1760 }, { x: 1305, y: 1760 },
];
const WIN_KILLS = 20;
const COLORS = ['#ff4d6d', '#3a86ff', '#ffbe0b', '#9b5de5', '#06d6a0', '#fb5607', '#00b4d8', '#f15bb5'];
const BOT_NAMES = ['민준', '서연', '지호', '하은', '도윤', '수아', '예준'];
const RESPAWN = 2.2;   // 죽고 나서 다시 나오기까지
const REVEAL_AT = 0.8; // 나오기 이만큼 전에 사물함 위에 뽑힌 이름이 뜬다
const SKILL_ANIM = {
  line: 'holding-right-shoot', multi: 'holding-right-shoot', mark: 'holding-right-shoot', radial: 'attack-melee-right',
  aoe: 'interact-right', multi_aoe: 'interact-right', ring: 'attack-melee-right', pull: 'interact-right', dash: 'attack-melee-right',
  blink: 'attack-melee-right', heal: 'interact-right', sleep: 'emote-no', call: 'interact-right', summon: 'emote-yes', warp: 'emote-yes', vacuum: 'emote-yes',
};

const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const hyp = Math.hypot;
const pick = (arr) => arr[(Math.random() * arr.length) | 0];
const hasBatchim = (s) => { const c = s.charCodeAt(s.length - 1); return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 !== 0; };
const iga = (s) => s + (hasBatchim(s) ? '이' : '가');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---------------------------------------------------------------- 평가 도구
let demo = true;
const PT = (fn, a, b) => { if (demo && fn === 'event') return; try { const p = window.Playtest; if (p && typeof p[fn] === 'function') p[fn](a, b); } catch (e) { /* ignore */ } };
PT('init', { slug: 'gacha-craft', title: '1/70 뽑기 난투 크래프트판' });
PT('setIdle', true);

const imgTag = (code, cls) => `<img class="${cls || 'ei'}" src="items/${code}.svg" alt="">`;
const skinTag = (body, cls) => `<img class="${cls || 'ei'} sk" src="skins/${body}.png" alt="">`;
const itemTag = (d, cls) => (d.item ? imgTag(d.item, cls) : skinTag(d.body || 'a', cls));

// ---------------------------------------------------------------- 소리
let AC = null, muted = false, lastHitSfx = 0;
function ac() {
  if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { AC = null; } }
  if (AC && AC.state === 'suspended') AC.resume();
  return AC;
}
function tone(f, dur, type, vol, slide, delay) {
  if (muted || demo) return;
  const a = ac(); if (!a) return;
  const t0 = a.currentTime + (delay || 0);
  const o = a.createOscillator(), g = a.createGain();
  o.type = type || 'square';
  o.frequency.setValueAtTime(f, t0);
  if (slide) o.frequency.linearRampToValueAtTime(Math.max(40, f + slide), t0 + dur);
  g.gain.setValueAtTime(vol || 0.05, t0);
  g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
  o.connect(g); g.connect(a.destination);
  o.start(t0); o.stop(t0 + dur + 0.02);
}
let NOISE = null;
function noise(dur, vol, freq, q, delay, type) {
  if (muted || demo) return;
  const a = ac(); if (!a) return;
  if (!NOISE) {
    const len = Math.floor(a.sampleRate * 0.6);
    NOISE = a.createBuffer(1, len, a.sampleRate);
    const d = NOISE.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }
  const t0 = a.currentTime + (delay || 0);
  const s = a.createBufferSource(); s.buffer = NOISE;
  const f = a.createBiquadFilter(); f.type = type || 'lowpass'; f.frequency.value = freq || 1200; f.Q.value = q || 0.7;
  const gn = a.createGain();
  gn.gain.setValueAtTime(vol, t0);
  gn.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
  s.connect(f); f.connect(gn); gn.connect(a.destination);
  s.start(t0, Math.random() * 0.3); s.stop(t0 + dur + 0.03);
}
const SFX = {
  hit() { const n = performance.now(); if (n - lastHitSfx < 60) return; lastHitSfx = n; tone(180 + Math.random() * 60, 0.05, 'square', 0.02); noise(0.04, 0.03, 1500); },
  // 내가 때렸을 때: 둔탁한 퍽 + 짧은 딱
  // 연타가 이어질수록 소리가 조금씩 높아진다
  hitMe(big, combo) {
    const n = performance.now(); if (n - lastHitSfx < 45) return; lastHitSfx = n;
    const up = 1 + Math.min(8, Math.max(0, (combo || 1) - 1)) * 0.07;
    noise(0.08, 0.16, 1700 * up, 0.9);
    tone(150 * up, 0.09, 'sine', 0.2, -90);
    tone((1100 + Math.random() * 200) * up, 0.025, 'square', 0.03);
    if (big) { tone(70, 0.16, 'sine', 0.22, -35); noise(0.14, 0.1, 500, 0.7, 0.01); }
  },
  // 내가 맞았을 때
  hurtMe() { noise(0.1, 0.12, 900); tone(240, 0.13, 'sawtooth', 0.06, -110); },
  swing() { noise(0.09, 0.05, 2600, 1.3, 0, 'bandpass'); },
  // 잡았을 때: 쾅 + 올라가는 소리
  kill(big) {
    noise(0.2, 0.2, 650, 0.8);
    tone(95, 0.3, 'sine', 0.24, -55);
    tone(48, 0.45, 'sine', 0.2, -12);
    [880, 1175, 1568].forEach((f, i) => { tone(f, 0.09, 'triangle', 0.06, 0, 0.05 + i * 0.06); tone(f, 0.09, 'triangle', 0.018, 0, 0.22 + i * 0.06); });
    if (big) [1760, 2093].forEach((f, i) => tone(f, 0.14, 'triangle', 0.06, 0, 0.25 + i * 0.08));
  },
  orb() { tone(1250 + Math.random() * 600, 0.07, 'sine', 0.05); },
  streak(n) { [659, 784, 988, 1319].slice(0, Math.min(4, n + 1)).forEach((f, i) => tone(f, 0.11, 'square', 0.04, 0, i * 0.07)); },
  die() { noise(0.25, 0.15, 500); tone(260, 0.4, 'sawtooth', 0.06, -170); },
  skill() { tone(420, 0.08, 'triangle', 0.05, 260); },
  draw(tier) {
    const up = { common: 0, normal: 1, rare: 2, hero: 3, boncae: 5 }[tier] || 0;
    [523, 659, 784, 988, 1175, 1319].slice(0, 2 + up).forEach((f, i) => tone(f, 0.1, 'triangle', 0.05, 0, i * 0.07));
  },
  alert() { [392, 523, 659, 784].forEach((f, i) => tone(f, 0.16, 'square', 0.045, 0, i * 0.11)); tone(1047, 0.4, 'square', 0.045, 0, 0.44); },
  revenge() { [784, 988, 1319].forEach((f, i) => tone(f, 0.1, 'triangle', 0.06, 0, i * 0.06)); },
  build() { tone(330, 0.08, 'triangle', 0.05); tone(495, 0.12, 'triangle', 0.05, 0, 0.08); },
  // 치명타: 쨍
  crit() { tone(2300, 0.05, 'square', 0.035); tone(3100, 0.12, 'triangle', 0.04, -400, 0.02); noise(0.06, 0.08, 4200, 1.2, 0, 'highpass'); },
  // 몸이 조각나 흩어질 때, 조각이 바닥에 부딪힐 때
  shatter() { noise(0.12, 0.14, 3000, 0.9, 0, 'bandpass'); [0, 0.04, 0.09].forEach((d) => tone(500 + Math.random() * 500, 0.04, 'square', 0.03, -200, d)); },
  clack(v) { const n = performance.now(); if (n - (SFX._ck || 0) < 35) return; SFX._ck = n; tone(260 + Math.random() * 260, 0.035, 'square', 0.03 * v); noise(0.03, 0.05 * v, 2600, 1, 0, 'bandpass'); },
  heart() { tone(62, 0.12, 'sine', 0.22, -20); tone(55, 0.14, 'sine', 0.18, -18, 0.17); },
  multi(n) { const b = [523, 659, 784, 1047, 1319], c = Math.min(5, n + 1); for (let i = 0; i < c; i++) tone(b[i], 0.09, 'square', 0.045, 0, i * 0.055); tone(b[Math.min(4, n - 1)] * 2, 0.35, 'triangle', 0.05, 0, c * 0.055); },
  stop() { [1319, 988, 1568].forEach((f, i) => tone(f, 0.12, 'square', 0.045, 0, i * 0.07)); noise(0.18, 0.12, 900, 0.8); },
};
// 폰 진동(되는 폰에서만)
const CAN_BUZZ = !!navigator.vibrate && matchMedia('(pointer: coarse)').matches;
function buzz(p) { if (!CAN_BUZZ || demo) return; try { navigator.vibrate(p); } catch (e) { /* ignore */ } }


// ---------------------------------------------------------------- 상태
let G = null;
const cam = { x: 700, y: 1000 };

function newGame(skin, name) {
  clearVis();
  G = { t: 0, players: [], units: [], shots: [], tels: [], fx: [], texts: [], over: false, nextId: 1,
    uniq: {}, wantSkill: false, startAt: performance.now(), best: null, alerts: [], feed: [] };
  const skins = D.SKINS.filter((b) => b !== skin);
  for (let i = 0; i < 8; i++) {
    const L = LOCKERS[i];
    G.players.push({
      id: i, name: i === 0 ? name : BOT_NAMES[i - 1], skin: i === 0 ? skin : skins.splice((Math.random() * skins.length) | 0, 1)[0],
      bot: i > 0, color: COLORS[i], locker: L, kills: 0, money: 0, deaths: 0, killedBy: {},
      rerolls: 0, dieN: 0, rerolling: false, run: 0,
      state: 'drawing', drawT: 0, drawDef: null, revealed: false, deathPos: null,
      unit: null, club: null, idle: 0, ai: { think: Math.random() * 0.3 }, bestTier: null,
    });
  }
  G.players.forEach((p) => startDraw(p, rnd(1.0, 1.8)));
  G.me = G.players[0];
  cam.x = G.me.locker.x; cam.y = G.me.locker.y;
  camYaw = yawToward(G.me.locker.x, G.me.locker.y, BEACON.x, BEACON.y);
  camPitch = fpv ? 0.12 : 0.3;
  G.atkBuf = 0;
  lastUnitId = -1;
  $('death').style.display = 'none';
  $('feed').innerHTML = '';
  $('alert').className = '';
  clearTimeout(alertTimer); alertTimer = null;
  updateHud(true);
}

// ---------------------------------------------------------------- 뽑기
function rollDef() {
  const r = Math.random();
  const B = 1 / 70;
  if (r < B) return 'boncae';
  const order = [['hero', D.TIERS.hero.p], ['rare', D.TIERS.rare.p], ['normal', D.TIERS.normal.p]];
  let acc = B;
  for (const [tk, p] of order) { acc += p; if (r < acc) return pickTier(tk); }
  return pickTier('common');
}
function pickTier(tk) {
  const pool = D.POOL[tk];
  let sum = 0; pool.forEach((d) => { sum += d.w || 1; });
  let r = Math.random() * sum;
  for (const d of pool) { r -= d.w || 1; if (r <= 0) return d.key; }
  return pool[pool.length - 1].key;
}
function defOf(key, p) {
  if (key === 'boncae') return Object.assign({}, D.BONCAE, { body: p.skin, name: p.name + ' 본캐' });
  return D.CHARS[key];
}
const TIER_RANK = { common: 0, normal: 1, rare: 2, hero: 3, legend: 4, boncae: 5, summon: 0 };

function startDraw(p, t) {
  p.state = 'drawing';
  p.drawT = t || RESPAWN;
  p.revealed = false;
  p.drawKey = rollDef();
  p.drawDef = defOf(p.drawKey, p);
}
function finishDraw(p) {
  const L = p.locker;
  const x = L.x + (L.x < W / 2 ? 62 : -62);
  const u = mkUnit(p.drawDef, p.id, x, L.y, 'main');
  u.face = L.x < W / 2 ? 1 : -1;
  p.unit = u;
  p.state = 'alive';
  if (p.id === 0 && !p.bot) camYaw = yawToward(x, L.y, BEACON.x, BEACON.y);
  if (p.bestTier == null || TIER_RANK[p.drawDef.tier] > TIER_RANK[p.bestTier.tier]) p.bestTier = p.drawDef;
  if (p.bot && p.rerolls > 0 && p.drawDef.tier === 'common' && !p.drawDef.beacon && Math.random() < 0.5) p.ai.rerollAt = G.t + rnd(0.8, 1.8);
  else p.ai.rerollAt = 0;
}
function revealDraw(p) {
  p.revealed = true;
  const d = p.drawDef;
  if (p.id === 0) { showReveal(d); SFX.draw(d.tier); }
  if (d.tier === 'boncae') {
    pushAlert(`${skinTag(p.skin, 'ai')}<b style="color:${p.color}">${esc(p.name)}</b> 본캐 등판!! <small>1/70</small>`, 'gold');
    if (p.id !== 0) SFX.alert(); else setTimeout(() => SFX.alert(), 400);
  } else if (d.tier === 'hero' && p.id !== 0) {
    pushFeed(`<b style="color:${p.color}">${esc(p.name)}</b> ${itemTag(d)} <span style="color:${D.TIERS.hero.color}">${esc(d.name)}</span> 뽑음`);
  }
}

// ---------------------------------------------------------------- 유닛
function mkUnit(def, pid, x, y, kind) {
  const u = {
    id: G.nextId++, def, pid, x, y, kx: 0, ky: 0, mx: 0, my: 0, hp: def.hp, maxHp: def.hp, r: def.r, kind,
    atkCd: 0.35, skCd: def.skill ? def.skill.cd * 0.35 : 0, face: 1, dirA: 0,
    st: { stun: 0, root: 0, slow: 0, mark: 0, sleep: 0, cast: 0 }, flash: 0, bob: Math.random() * 6, swing: 0,
    life: 0, link: null, home: null, born: G.t, dash: null, shout: null, moving: false, dead: false, target: null,
    yaw: 0, aimYaw: 0, aimT: 0, fire: null,
  };
  G.units.push(u);
  return u;
}
function memberDef(club, stage) {
  const c = D.CLUBS[club], s = D.CLUB_STAGE[stage - 1];
  return { key: 'm_' + club + stage, name: c.name + ' ' + ['신입', '부원', '부장'][stage - 1], body: c.bodies[(Math.random() * c.bodies.length) | 0], item: c.item, tier: 'summon', stage,
    hp: Math.round(s.hp * c.hpX), dmg: Math.round(s.dmg * c.dmgX), rng: c.rng, int: s.int, spd: s.spd, r: s.r, atk: c.atk, shotE: c.shotE, shotC: c.shotC };
}
const isEnemy = (u, e) => e !== u && !e.dead && e.pid !== u.pid;
function nearestEnemy(u, range, pref) {
  let best = null, bd = 1e9;
  for (const e of G.units) {
    if (!isEnemy(u, e)) continue;
    const d = hyp(e.x - u.x, e.y - u.y) - e.r - u.r;
    if (d > range) continue;
    const score = d - (pref && e.kind === 'main' ? 60 : 0);
    if (score < bd) { bd = score; best = e; }
  }
  return best;
}
const incap = (u) => u.st.stun > 0 || u.st.sleep > 0;
function power(u) { return u.hp * (u.def.noAtk ? 2 : u.def.dmg / u.def.int) / 100; }

// ---------------------------------------------------------------- 피해와 죽음
function hurt(e, dmg, src) {
  if (e.dead || dmg <= 0) return;
  if (e.st.mark > 0) dmg *= 2;
  if (e.st.sleep > 0) wake(e);
  e.hp -= dmg;
  e.flash = 0.12;
  e.hitT = G.t;
  const crit = !!(src && src.crit);
  const big = dmg >= 100 || crit;
  const mine = !!(src && src.unit && src.unit.pid === 0 && src.unit.kind === 'main' && !G.players[0].bot);
  const meHit = e.pid === 0 && e.kind === 'main' && !G.players[0].bot;
  let combo = 0;
  if (mine) {
    const cb = G.combo || (G.combo = { n: 0, t: -9 });
    combo = G.t - cb.t < 1.2 ? cb.n + 1 : 1;
    cb.n = combo; cb.t = G.t;
  }
  const col = big ? '#ffd23f' : (meHit ? '#ff6b6b' : (mine ? '#ffffff' : '#dddddd'));
  addText(e.x + rnd(-10, 10), e.y - e.r - 6, (crit && (mine || meHit) ? '치명! ' : '') + Math.round(dmg), col, crit ? 34 : (big ? 32 : (mine ? 24 : 18)), crit ? 0.95 : 0.75, true, mine || crit);
  hitBits(e, mine || big ? 9 : 5, big);
  if (mine) {
    SFX.hitMe(big || e.hp <= 0, combo);
    if (crit) SFX.crit();
    hitStop(crit ? 0.09 : (big ? 0.075 : 0.05));
    feelHit(big);
    impact(e, src, big);
    buzz(crit ? 25 : 12);
  } else if (meHit) {
    SFX.hurtMe();
    feelHurt(dmg / e.maxHp);
    hurtFrom(src);
    buzz(30);
    if (dmg / e.maxHp > 0.08) hitStop(0.04);
  } else if (src && src.pid === 0) SFX.hit();
  if (e.hp <= 0) kill(e, src);
}
function heal(u, amt) {
  if (u.dead) return;
  const before = u.hp;
  u.hp = Math.min(u.maxHp, u.hp + amt);
  if (u.hp - before >= 1) addText(u.x, u.y - u.r - 8, '+' + Math.round(u.hp - before), '#7cf29a', 16, 0.7, true);
}

function kill(e, src) {
  if (e.dead) return;
  e.dead = true; e.hp = 0; e.died = true;
  const ku = src && src.unit;
  if (ku) { e.kdx = e.x - ku.x; e.kdy = e.y - ku.y; }
  e.kpow = 1 + (src && src.crit ? 0.5 : 0) + (ku && isHumanMain(ku) ? 0.35 : 0);
  burst(e.x, e.y, e.kind === 'main' ? 16 : 9, G.players[e.pid] ? G.players[e.pid].color : '#fff');
  G.fx.push({ k: 'poof', x: e.x, y: e.y, t: 0, T: 0.4, r: e.r });
  if (e.kind === 'main' || e.kind === 'summon') G.fx.push({ k: 'smoke', x: e.x, y: e.y, t: 0, T: 1.6, r: e.r });
  const kp = src && src.pid != null ? G.players[src.pid] : null;
  const vp = G.players[e.pid];
  Object.keys(G.uniq).forEach((k) => { if (G.uniq[k] === e) G.uniq[k] = null; });

  if (e.link && !e.link.dead) {
    const other = e.link;
    e.link = null; other.link = null;
    if (e.kind === 'flag' && other.kind === 'main') { kill(other, src); }
    else kill(other, null);
  }

  if (e.kind === 'main') {
    vp.unit = null;
    vp.deathPos = { x: e.x, y: e.y };
    vp.lastKiller = (kp && kp.id !== vp.id) ? { name: kp.name, color: kp.color, what: src && src.unit ? src.unit.def.name : '' } : null;
    startDraw(vp, RESPAWN);
    vp.deaths++;
    if (vp.rerolling) vp.rerolling = false;
    else {
      vp.dieN++;
      if (vp.dieN % REROLL_EVERY === 0) {
        vp.rerolls++;
        if (vp.id === 0 && !vp.bot) pushFeed(`<b style="color:#ffd23f">다시 뽑기 1번 생겼어요</b>`);
      }
    }
    const big = TIER_RANK[e.def.tier] >= 4;
    const stopN = kp && kp.id !== vp.id && vp.run >= 3 ? vp.run : 0;
    vp.run = 0;
    if (kp && kp.id !== vp.id) {
      const nemBefore = nemesisOf(kp);
      kp.kills++;
      kp.money += 100 + stopN * 50;
      kp.run++;
      if (stopN) pushFeed(`<b style="color:${kp.color}">${esc(kp.name)}</b>${hasBatchim(kp.name) ? '이' : '가'} <b style="color:${vp.color}">${esc(vp.name)}</b>의 <b style="color:#7cf2ff">${stopN}연속을 끊었어요</b>`);
      if (kp.run === 3) pushFeed(`<b style="color:${kp.color}">${esc(kp.name)}</b> <b style="color:#ffd23f">3명 연속 처치 중</b>`);
      else if (kp.run === 5 || kp.run === 8) pushAlert(`<b style="color:${kp.color}">${esc(kp.name)}</b> ${kp.run}명 연속 처치 중`, 'red');
      vp.killedBy[kp.id] = (vp.killedBy[kp.id] || 0) + 1;
      const by = src.unit ? src.unit.def.name : '';
      pushFeed(`<b style="color:${vp.color}">${esc(vp.name)}</b><span class="dim">(${esc(e.def.name)})</span>${hasBatchim(vp.name) ? '이' : '가'} <b style="color:${kp.color}">${esc(kp.name)}</b><span class="dim">(${esc(by)})</span>에게 당했어요`);
      if (kp.id === 0) {
        const bigKill = TIER_RANK[e.def.tier] >= 3;
        if (!kp.bot) {
          SFX.kill(bigKill);
          if (stopN) SFX.stop();
          hitStop(bigKill ? 0.16 : 0.11);
          G.slowT = bigKill || stopN ? 0.5 : 0.28;
          feelKill(bigKill);
          dropOrbs(e, 6 + Math.min(6, stopN));
          killBanner(kp, vp, e, nemBefore === vp.id, stopN);
          buzz(bigKill ? [30, 40, 70] : [25, 30, 40]);
        }
        if (nemBefore === vp.id) { addText(e.x, e.y - 50, '복수 성공!', '#ffd23f', 30, 1.4); SFX.revenge(); }
        PT('event', 'kill', { n: kp.kills, what: e.def.name });
      } else if (nemBefore === vp.id) {
        addText(e.x, e.y - 50, kp.name + ' 복수 성공', '#ffd23f', 20, 1.2);
      }
      if (vp.id === 0) {
        PT('event', 'death', { by: kp.name + ' ' + by });
        const nem = nemesisOf(vp);
        if (nem === kp.id && vp.killedBy[kp.id] === 2) pushFeed(`<b style="color:#ff6b6b">${esc(kp.name)} 원수 등록</b>`);
      }
      if (big) pushAlert(`<b style="color:${vp.color}">${esc(vp.name)}</b>의 ${esc(e.def.name)}, <b style="color:${kp.color}">${esc(kp.name)}</b>한테 쓰러짐`, 'red');
    } else {
      pushFeed(`<b style="color:${vp.color}">${esc(vp.name)}</b><span class="dim">${hasBatchim(vp.name) ? '이' : '가'} ${esc(e.def.name)}${hasBatchim(e.def.name) ? '을' : '를'} 버리고 다시 뽑았어요</span>`);
    }
    if (vp.id === 0) {
      SFX.die();
      if (!vp.bot) {
        feelHurt(1); hitStop(0.14);
        G.hurtDirs = [];
        if (kp && kp.id !== vp.id) {
          G.deathCam = { t: 0, x: e.x, y: e.y, ku: ku && ku.pid !== 0 ? ku : null };
          G.slowT = Math.max(G.slowT || 0, 0.45);
          buzz([60, 40, 120]);
        }
      }
    }
  } else if (kp && kp.id !== e.pid) {
    kp.money += e.kind === 'flag' ? 0 : 20;
    if (kp.id === 0 && !kp.bot && e.kind !== 'flag') { dropOrbs(e, 2); SFX.kill(false); hitStop(0.05); }
  }
}
function nemesisOf(p) {
  let best = null, bc = 1;
  for (const k in p.killedBy) { if (p.killedBy[k] > bc) { bc = p.killedBy[k]; best = +k; } }
  return best;
}
// 다시 뽑기는 처음엔 없고, 5번 죽을 때마다(다시 뽑기로 버린 건 빼고) 한 번씩 생긴다
const REROLL_EVERY = 5;
const rerollLeft = (p) => REROLL_EVERY - (p.dieN % REROLL_EVERY);
function reroll(p) {
  if (p.state !== 'alive' || !p.unit) return;
  if (p.rerolls <= 0) { if (p.id === 0 && !p.bot) noReroll(p); return; }
  if (G.t - p.unit.born < 0.8) return;
  p.rerolls--;
  p.rerolling = true;
  const u = p.unit;
  addText(u.x, u.y - u.r - 20, '다시 뽑기!', '#ffffff', 18, 0.9);
  kill(u, null);
}

// ---------------------------------------------------------------- 텔레그래프(바닥 표시)
function tel(o) { o.t = 0; G.tels.push(o); return o; }
function enemiesIn(pid, x, y, r) {
  return G.units.filter((e) => !e.dead && e.pid !== pid && hyp(e.x - x, e.y - y) <= r + e.r);
}
function enemiesOnSeg(pid, x1, y1, x2, y2, w) {
  const dx = x2 - x1, dy = y2 - y1, L2 = dx * dx + dy * dy || 1;
  return G.units.filter((e) => {
    if (e.dead || e.pid === pid) return false;
    const t = clamp(((e.x - x1) * dx + (e.y - y1) * dy) / L2, 0, 1);
    return hyp(e.x - (x1 + dx * t), e.y - (y1 + dy * t)) <= w / 2 + e.r;
  });
}
function knockFrom(e, x, y, f) {
  if (e.def.immobile) return;
  const d = hyp(e.x - x, e.y - y) || 1;
  e.kx += (e.x - x) / d * f * 6;
  e.ky += (e.y - y) / d * f * 6;
}
function pullTo(e, u) {
  if (e.def.immobile) return;
  const d = hyp(u.x - e.x, u.y - e.y) || 1;
  const go = Math.max(0, d - (u.r + e.r + 6));
  e.kx = (u.x - e.x) / d * go * 6;
  e.ky = (u.y - e.y) / d * go * 6;
}
function applyHit(e, o, src) {
  hurt(e, o.dmg || 0, src);
  if (e.dead) return;
  if (o.stun) { e.st.stun = Math.max(e.st.stun, o.stun); }
  if (o.root) { e.st.root = Math.max(e.st.root, o.root); }
  if (o.slow) { e.st.slow = Math.max(e.st.slow, o.slow); }
  if (o.mark) { e.st.mark = Math.max(e.st.mark, o.mark); }
}

// ---------------------------------------------------------------- 투사체
function shoot(u, ang, o) {
  const s = {
    x: u.x + Math.cos(ang) * (u.r * 0.6), y: u.y + Math.sin(ang) * (u.r * 0.6),
    vx: Math.cos(ang) * (o.spd || 560), vy: Math.sin(ang) * (o.spd || 560), dist: 0, max: o.range || 400,
    dmg: o.dmg, pid: u.pid, src: u, r: o.r || 7, e: o.e || null, color: o.color || '#fff', pierce: !!o.pierce, hit: new Set(),
    crit: !!o.crit, stun: o.stun, slow: o.slow, knock: o.knock, pull: o.pull, mark: o.mark, homing: o.homing || null, spin: o.e ? 1 : 0, rot: 0,
  };
  G.shots.push(s);
  return s;
}
function updateShots(dt) {
  for (const s of G.shots) {
    if (s.dead) continue;
    if (s.homing) {
      const h = s.homing;
      if (h.dead) { s.homing = null; } else {
        const a = Math.atan2(h.y - s.y, h.x - s.x), sp = hyp(s.vx, s.vy);
        s.vx = Math.cos(a) * sp; s.vy = Math.sin(a) * sp;
      }
    }
    s.x += s.vx * dt; s.y += s.vy * dt; s.dist += hyp(s.vx, s.vy) * dt; s.rot += dt * 12;
    if (s.dist > s.max || s.x < -50 || s.y < -50 || s.x > W + 50 || s.y > H + 50) { s.dead = true; continue; }
    for (const e of G.units) {
      if (e.dead || e.pid === s.pid || s.hit.has(e.id)) continue;
      if (hyp(e.x - s.x, e.y - s.y) > s.r + e.r) continue;
      if (s.homing && e !== s.homing) continue;
      s.hit.add(e.id);
      const src = { pid: s.pid, unit: s.src, crit: s.crit };
      applyHit(e, s, src);
      if (!e.dead) {
        if (s.knock) knockFrom(e, s.x - s.vx, s.y - s.vy, s.knock);
        if (s.pull && s.src && !s.src.dead) pullTo(e, s.src);
      }
      spark(s.x, s.y, s.color);
      if (!s.pierce) { s.dead = true; break; }
    }
  }
  G.shots = G.shots.filter((s) => !s.dead);
}

// ---------------------------------------------------------------- 스킬
function shout(u, text) { u.shout = { text, t: 0 }; }
function teamColor(pid) { return pid === 0 ? '#4cc9f0' : '#ff3b30'; }

function castSkill(u) {
  const sk = u.def.skill;
  if (!sk || u.skCd > 0 || incap(u) || u.dash || u.st.cast > 0) return false;
  const range = sk.range || 420;
  const needTarget = sk.t === 'mark' || sk.t === 'call' || sk.t === 'blink' || sk.t === 'warp';
  const human = isHumanMain(u);
  // 내 캐릭터는 화면 가운데 쪽 적을 먼저 노린다. 앞에 없으면 대상이 꼭 있어야 하는 기술만 가까운 적을 찾는다.
  const tgt = human ? (frontEnemy(u, range, 0.6) || (needTarget ? nearestEnemy(u, range, true) : null)) : nearestEnemy(u, range, true);
  if (needTarget && !tgt) return false;
  let ang = tgt ? Math.atan2(tgt.y - u.y, tgt.x - u.x) : (human ? camAng() : u.dirA);
  if (tgt) { u.face = tgt.x >= u.x ? 1 : -1; u.aimYaw = Math.atan2(tgt.x - u.x, tgt.y - u.y); u.aimT = 0.6; }
  else if (human) { u.aimYaw = Math.PI - camYaw; u.aimT = 0.6; }
  u.skCd = sk.cd;
  u.fire = SKILL_ANIM[sk.t] || 'interact-right';
  if (u.def.kick && (sk.t === 'ring' || sk.t === 'blink' || sk.t === 'dash')) u.fire = 'attack-kick-right';
  shout(u, sk.name);
  if (u.pid === 0) SFX.skill();
  const src = { pid: u.pid, unit: u };
  const col = teamColor(u.pid);

  switch (sk.t) {
    case 'line': case 'multi': {
      const n = sk.t === 'multi' ? sk.n : 1;
      const angs = [];
      for (let i = 0; i < n; i++) angs.push(ang + (n > 1 ? (i - (n - 1) / 2) * sk.spread : 0));
      u.st.cast = 0.3;
      const x0 = u.x, y0 = u.y;
      angs.forEach((a) => {
        tel({ kind: 'line', x: x0, y: y0, x2: x0 + Math.cos(a) * range, y2: y0 + Math.sin(a) * range, w: sk.w, delay: 0.3, color: col, src: u,
          fire: () => { if (u.dead) return; shoot(u, a, { dmg: sk.dmg, spd: sk.spd || 700, range, r: sk.w / 2, e: sk.e, pierce: sk.pierce, stun: sk.stun, slow: sk.slow, knock: sk.knock, pull: sk.pull, color: col }); } });
      });
      break;
    }
    case 'aoe': {
      const px = tgt ? tgt.x : u.x + Math.cos(ang) * range * 0.5;
      const py = tgt ? tgt.y : u.y + Math.sin(ang) * range * 0.5;
      u.st.cast = 0.2;
      tel({ kind: 'circle', x: px, y: py, r: sk.r, delay: sk.delay, color: col, pid: u.pid,
        fire: (T) => { enemiesIn(u.pid, T.x, T.y, sk.r).forEach((e) => applyHit(e, sk, src)); boom(T.x, T.y, sk.r, col); } });
      break;
    }
    case 'multi_aoe': {
      const cx = tgt ? tgt.x : u.x + Math.cos(ang) * range * 0.5;
      const cy = tgt ? tgt.y : u.y + Math.sin(ang) * range * 0.5;
      u.st.cast = 0.2;
      for (let i = 0; i < sk.n; i++) {
        const ox = i === 0 ? 0 : rnd(-sk.spread, sk.spread), oy = i === 0 ? 0 : rnd(-sk.spread, sk.spread);
        tel({ kind: 'circle', x: cx + ox, y: cy + oy, r: sk.r, delay: sk.delay + i * sk.stagger, color: col, pid: u.pid,
          fire: (T) => { enemiesIn(u.pid, T.x, T.y, sk.r).forEach((e) => applyHit(e, sk, src)); boom(T.x, T.y, sk.r, '#7bf1a8'); } });
      }
      break;
    }
    case 'ring': case 'pull': {
      u.st.cast = sk.delay;
      tel({ kind: 'ring', x: u.x, y: u.y, r: sk.r, delay: sk.delay, color: col, follow: u, pid: u.pid,
        fire: (T) => {
          if (u.dead) return;
          enemiesIn(u.pid, u.x, u.y, sk.r).forEach((e) => {
            if (sk.t === 'pull') pullTo(e, u);
            applyHit(e, sk, src);
            if (!e.dead && sk.knock) knockFrom(e, u.x, u.y, sk.knock);
          });
          boom(u.x, u.y, sk.r, col);
        } });
      break;
    }
    case 'dash': {
      const len = range;
      const x1 = clamp(u.x + Math.cos(ang) * len, 40, W - 40), y1 = clamp(u.y + Math.sin(ang) * len, TOP + 10, H - 40);
      u.st.cast = 0.25;
      if (sk.heal) heal(u, sk.heal);
      tel({ kind: 'line', x: u.x, y: u.y, x2: x1, y2: y1, w: sk.w, delay: 0.25, color: col, src: u,
        fire: () => { if (u.dead) return; u.dash = { x0: u.x, y0: u.y, x1, y1, t: 0, T: 0.16, hit: new Set(), sk }; } });
      break;
    }
    case 'blink': {
      const a2 = Math.atan2(tgt.y - u.y, tgt.x - u.x);
      const dx = clamp(tgt.x + Math.cos(a2) * (tgt.r + u.r + 6), 40, W - 40), dy = clamp(tgt.y + Math.sin(a2) * (tgt.r + u.r + 6), TOP + 10, H - 40);
      u.st.cast = sk.delay;
      tel({ kind: 'circle', x: dx, y: dy, r: sk.r, delay: sk.delay, color: col, pid: u.pid,
        fire: (T) => {
          if (u.dead) return;
          G.fx.push({ k: 'poof', x: u.x, y: u.y, t: 0, T: 0.3, r: u.r });
          u.x = T.x; u.y = T.y;
          enemiesIn(u.pid, T.x, T.y, sk.r).forEach((e) => applyHit(e, sk, src));
          boom(T.x, T.y, sk.r, col);
        } });
      break;
    }
    case 'mark': {
      u.st.cast = 0.15;
      shoot(u, ang, { dmg: sk.dmg, spd: 900, range: range + 60, r: 10, color: '#ffd166', mark: sk.dur, homing: tgt });
      break;
    }
    case 'heal': {
      G.fx.push({ k: 'ring', x: u.x, y: u.y, t: 0, T: 0.5, r: sk.r, color: '#7cf29a' });
      G.units.forEach((a) => { if (!a.dead && a.pid === u.pid && hyp(a.x - u.x, a.y - u.y) <= sk.r + a.r && !a.def.noAtk) heal(a, a.maxHp * sk.amt); });
      break;
    }
    case 'sleep': {
      u.st.sleep = sk.dur;
      break;
    }
    case 'call': {
      tel({ kind: 'circle', x: tgt.x, y: tgt.y, r: sk.r, delay: sk.follow + sk.lock, followT: sk.follow, follow: tgt, color: col, pid: u.pid, icon: D.FX.phone,
        fire: (T) => {
          enemiesIn(u.pid, T.x, T.y, sk.r).forEach((e) => applyHit(e, sk, src));
          boom(T.x, T.y, sk.r, '#ff9f1c');
          G.fx.push({ k: 'drop', x: T.x, y: T.y, t: 0, T: 0.5, e: D.FX.slipper });
          addText(T.x, T.y - 40, '찰싹!', '#ffffff', 24, 0.8);
        } });
      break;
    }
    case 'summon': {
      for (let i = 0; i < sk.n; i++) {
        const key = sk.key || pickTier(sk.tier);
        const a = (i / sk.n) * 6.283 + rnd(0, 1);
        const m = mkUnit(D.CHARS[key], u.pid, clamp(u.x + Math.cos(a) * (u.r + 30), 40, W - 40), clamp(u.y + Math.sin(a) * (u.r + 30), TOP + 10, H - 40), 'summon');
        m.life = sk.life;
        G.fx.push({ k: 'poof', x: m.x, y: m.y, t: 0, T: 0.35, r: m.r });
      }
      break;
    }
    case 'radial': {
      u.st.cast = 0.35;
      tel({ kind: 'ring', x: u.x, y: u.y, r: u.r + 40, delay: 0.35, color: col, follow: u, pid: u.pid,
        fire: () => {
          if (u.dead) return;
          for (let i = 0; i < sk.n; i++) {
            const a = ang + (i / sk.n) * 6.283;
            shoot(u, a, { dmg: sk.dmg, spd: sk.spd, range: sk.range, r: sk.w / 2, e: sk.e, pierce: true, color: '#ffd23f' });
          }
        } });
      break;
    }
    case 'warp': {
      let best = null, bc = -1;
      for (const e of G.units) {
        if (!isEnemy(u, e) || hyp(e.x - u.x, e.y - u.y) > range) continue;
        let c = e.kind === 'main' ? 2 : 1;
        for (const f of G.units) if (f !== e && isEnemy(u, f) && hyp(f.x - e.x, f.y - e.y) < sk.r) c++;
        if (c > bc) { bc = c; best = e; }
      }
      if (!best) { u.skCd = 0; return false; }
      const dx = clamp(best.x, 40, W - 40), dy = clamp(best.y, TOP + 10, H - 40);
      u.st.cast = sk.delay;
      tel({ kind: 'circle', x: dx, y: dy, r: sk.r, delay: sk.delay, color: col, pid: u.pid,
        fire: (T) => {
          if (u.dead) return;
          G.fx.push({ k: 'poof', x: u.x, y: u.y, t: 0, T: 0.3, r: u.r });
          u.x = T.x; u.y = T.y;
          enemiesIn(u.pid, T.x, T.y, sk.r).forEach((e) => { applyHit(e, sk, src); if (!e.dead) knockFrom(e, T.x, T.y, 120); });
          boom(T.x, T.y, sk.r, '#ffd23f');
          addText(T.x, T.y - u.r - 30, '삐이이익', '#ffffff', 22, 0.9);
        } });
      break;
    }
    case 'vacuum': {
      u.st.cast = sk.delay;
      tel({ kind: 'ring', x: u.x, y: u.y, r: sk.r, delay: sk.delay, color: col, follow: u, pid: u.pid, icon: D.FX.drumstick,
        fire: () => {
          if (u.dead) return;
          const hit = enemiesIn(u.pid, u.x, u.y, sk.r).filter((e) => e.kind !== 'flag');
          hit.forEach((e) => { pullTo(e, u); if (e.hp > 1) { e.hp = 1; e.flash = 0.2; addText(e.x, e.y - e.r - 10, '체력 1', '#ffd23f', 18, 0.9); } });
          boom(u.x, u.y, sk.r, '#ffb703');
        } });
      break;
    }
    default: break;
  }
  return true;
}
function wake(u) {
  u.st.sleep = 0;
  const sk = u.def.skill;
  shout(u, '누가 깨웠어!!');
  tel({ kind: 'ring', x: u.x, y: u.y, r: sk.r, delay: 0.25, color: teamColor(u.pid), follow: u, pid: u.pid,
    fire: () => {
      if (u.dead) return;
      enemiesIn(u.pid, u.x, u.y, sk.r).forEach((e) => { applyHit(e, sk, { pid: u.pid, unit: u }); if (!e.dead) knockFrom(e, u.x, u.y, sk.knock); });
      boom(u.x, u.y, sk.r, teamColor(u.pid));
    } });
}
function updateTels(dt) {
  for (const T of G.tels) {
    T.t += dt;
    if (T.follow && !T.follow.dead && (T.followT == null || T.t < T.followT)) { T.x = T.follow.x; T.y = T.follow.y; }
    if (T.src && T.src.dead) { T.done = true; continue; }
    if (T.t >= T.delay) { T.done = true; try { T.fire(T); } catch (e) { /* ignore */ } }
  }
  G.tels = G.tels.filter((T) => !T.done);
}

// ---------------------------------------------------------------- 조회대 변신
function transform(u) {
  const p = G.players[u.pid];
  const to = u.def.beacon;
  const cur = G.uniq[to];
  if (cur && !cur.dead) {
    if (!u.toldBusy) { shout(u, '자리가 없네…'); u.toldBusy = true; }
    return;
  }
  u.dead = true; u.vanish = true;
  G.fx.push({ k: 'ring', x: BEACON.x, y: BEACON.y, t: 0, T: 0.8, r: 220, color: '#ffd23f' });
  const nd = D.CHARS[to];
  const nu = mkUnit(nd, p.id, BEACON.x, BEACON.y + 10, 'main');
  p.unit = nu;
  G.uniq[to] = nu;
  if (TIER_RANK[nd.tier] > TIER_RANK[(p.bestTier || nd).tier] || !p.bestTier) p.bestTier = nd;
  if (to === 'cheerleader') {
    const f = mkUnit(D.CHARS.flag, p.id, BEACON.x, BEACON.y - 46, 'flag');
    f.link = nu; nu.link = f;
  }
  shout(nu, nd.skill ? nd.skill.name : '');
  pushAlert(`<b style="color:${p.color}">${esc(p.name)}</b>네 ${esc(iga(u.def.name))} 조회대에 올라가 ${itemTag(nd, 'ai')}<b>${esc(nd.name)}</b>${hasBatchim(nd.name) ? '이' : '가'} 됐다!`, 'gold');
  SFX.alert();
}

// ---------------------------------------------------------------- 동아리방
function clubCost(p) { return p.club ? (p.club.stage >= 3 ? null : D.CLUB_COST[p.club.stage]) : D.CLUB_COST[0]; }
function buildClub(p, type) {
  const cost = clubCost(p);
  if (cost == null || p.money < cost) return false;
  p.money -= cost;
  const L = p.locker;
  if (!p.club) {
    p.club = { type: type || pick(Object.keys(D.CLUBS)), stage: 1, timer: 1.5, x: L.x + (L.x < W / 2 ? 150 : -150), y: L.y + 70 };
  } else {
    p.club.stage++;
    p.club.timer = Math.min(p.club.timer, 1.5);
  }
  const cname = D.CLUBS[p.club.type].name;
  G.fx.push({ k: 'ring', x: p.club.x, y: p.club.y, t: 0, T: 0.6, r: 90, color: p.color });
  if (p.id === 0) SFX.build();
  if (p.club.stage === 3) pushAlert(`<b style="color:${p.color}">${esc(p.name)}</b>네 ${esc(cname)} 3단계! 부장 다섯이 모이면 졸업생이 온다`, '');
  else if (p.id === 0) addText(p.club.x, p.club.y - 70, `${cname} ${p.club.stage}단계`, '#ffffff', 20, 1.2);
  return true;
}
function updateClubs(dt) {
  for (const p of G.players) {
    const c = p.club;
    if (!c) continue;
    c.timer -= dt;
    const mine = G.units.filter((u) => !u.dead && u.pid === p.id && u.kind === 'member');
    if (c.timer <= 0) {
      c.timer = D.CLUB_STAGE[c.stage - 1].every;
      if (mine.length < 7) {
        const m = mkUnit(memberDef(c.type, c.stage), p.id, c.x + rnd(-30, 30), c.y + rnd(20, 50), 'member');
        m.home = c;
        G.fx.push({ k: 'poof', x: m.x, y: m.y, t: 0, T: 0.3, r: m.r });
        mine.push(m);
      }
    }
    const top = mine.filter((u) => u.def.stage === 3);
    const hasGrad = G.units.some((u) => !u.dead && u.pid === p.id && u.def.key === 'graduate');
    if (top.length >= 5 && !hasGrad) {
      top.slice(0, 5).forEach((m) => { m.dead = true; m.vanish = true; G.fx.push({ k: 'poof', x: m.x, y: m.y, t: 0, T: 0.4, r: m.r }); });
      const g = mkUnit(D.CHARS.graduate, p.id, c.x, c.y + 40, 'summon');
      g.life = 0;
      shout(g, '다들 잘 지냈냐?');
      G.fx.push({ k: 'ring', x: c.x, y: c.y, t: 0, T: 0.8, r: 240, color: '#ffd23f' });
      pushAlert(`<b style="color:${p.color}">${esc(p.name)}</b>네 동아리에 ${imgTag('1f393', 'ai')}<b>전설의 졸업생</b>이 돌아왔다!`, 'gold');
      SFX.alert();
    }
  }
}

// ---------------------------------------------------------------- 봇
function botThink(p) {
  const ai = p.ai;
  const u = p.unit;
  const cost = clubCost(p);
  if (cost != null && p.money >= cost && Math.random() < 0.5) buildClub(p);
  if (!u) return;
  if (ai.rerollAt && G.t > ai.rerollAt) { ai.rerollAt = 0; if (!nearestEnemy(u, 250)) { reroll(p); return; } }
  ai.flee = null; ai.goal = null; ai.target = null;
  if (u.def.beacon) {
    ai.goal = { x: BEACON.x, y: BEACON.y };
    const th = nearestEnemy(u, 160);
    if (th && G.uniq[u.def.beacon] && !G.uniq[u.def.beacon].dead) ai.flee = th;
    return;
  }
  const myPow = power(u);
  let threat = null, td = 1e9;
  for (const e of G.units) {
    if (!isEnemy(u, e) || e.def.noAtk) continue;
    const d = hyp(e.x - u.x, e.y - u.y);
    if (d < 360 && power(e) > myPow * 3.5 && d < td) { td = d; threat = e; }
  }
  if (threat && u.def.tier !== 'boncae' && u.def.tier !== 'legend') { ai.flee = threat; return; }
  const nem = nemesisOf(p);
  if (nem != null && TIER_RANK[u.def.tier] >= 2) {
    const np = G.players[nem];
    if (np.state !== 'alive') {
      const L = np.locker;
      ai.goal = { x: L.x + (L.x < W / 2 ? 120 : -120), y: L.y + (p.id % 2 ? 30 : -30) };
      ai.target = nearestEnemy(u, 160);
      return;
    }
  }
  let best = null, bs = 1e9;
  for (const e of G.units) {
    if (!isEnemy(u, e)) continue;
    const d = hyp(e.x - u.x, e.y - u.y);
    let s = d;
    if (e.kind === 'main') s -= 180;
    if (e.kind === 'flag') s += 250;
    if (power(e) > myPow * 1.6) s += 500;
    if (e.hp < u.def.dmg * 2) s -= 120;
    if (nem === e.pid && e.kind === 'main') s -= 200;
    if (s < bs) { bs = s; best = e; }
  }
  ai.target = best;
}
function botMove(p, dt) {
  const u = p.unit, ai = p.ai;
  let mx = 0, my = 0;
  if (ai.flee && !ai.flee.dead) {
    const f = ai.flee, d = hyp(u.x - f.x, u.y - f.y) || 1;
    mx = (u.x - f.x) / d; my = (u.y - f.y) / d;
    mx += (W / 2 - u.x) / W * 0.9; my += (H / 2 - u.y) / H * 0.9;
    if (ai.goal) { const gd = hyp(ai.goal.x - u.x, ai.goal.y - u.y) || 1; mx += (ai.goal.x - u.x) / gd * 0.6; my += (ai.goal.y - u.y) / gd * 0.6; }
  } else if (ai.target && !ai.target.dead) {
    const t = ai.target, d = hyp(t.x - u.x, t.y - u.y) || 1;
    const want = u.def.atk === 'shot' ? u.def.rng * 0.75 + u.r + t.r : u.r + t.r + 4;
    if (d > want) { mx = (t.x - u.x) / d; my = (t.y - u.y) / d; }
    else if (u.def.atk === 'shot' && d < want * 0.55) { mx = -(t.x - u.x) / d; my = -(t.y - u.y) / d; }
    else { const s = Math.sin(G.t * 1.7 + p.id) > 0 ? 1 : -1; mx = -(t.y - u.y) / d * 0.35 * s; my = (t.x - u.x) / d * 0.35 * s; }
  } else if (ai.goal) {
    const d = hyp(ai.goal.x - u.x, ai.goal.y - u.y);
    if (d > 14) { mx = (ai.goal.x - u.x) / d; my = (ai.goal.y - u.y) / d; }
  } else {
    const d = hyp(BEACON.x - u.x, BEACON.y - u.y);
    if (d > 260) { mx = (BEACON.x - u.x) / d * 0.6; my = (BEACON.y - u.y) / d * 0.6; }
  }
  const m = hyp(mx, my);
  if (m > 1) { mx /= m; my /= m; }
  u.mx = mx; u.my = my;
  if (u.def.skill && u.skCd <= 0 && !u.def.noAtk) {
    ai.skWait = (ai.skWait || 0) - dt;
    if (ai.skWait <= 0) {
      ai.skWait = rnd(0.15, 0.6);
      const sk = u.def.skill;
      const reach = sk.t === 'ring' || sk.t === 'pull' || sk.t === 'vacuum' ? (sk.r || 120) * 0.85
        : sk.t === 'heal' ? (u.hp < u.maxHp * 0.55 ? 9999 : -1)
          : sk.t === 'sleep' ? (u.hp < u.maxHp * 0.45 && !nearestEnemy(u, 90) ? 9999 : -1)
            : sk.t === 'summon' ? 420 : (sk.range || 400) * 0.9;
      if (reach > 0) {
        const e = reach > 5000 ? u : nearestEnemy(u, reach, true);
        if (e) castSkill(u);
      }
    }
  }
}
// ---------------------------------------------------------------- 부원, 소환수
function minionAI(u, dt) {
  let target = null, goal = null;
  if (u.kind === 'member' && u.home) {
    const h = u.home;
    target = null;
    let bd = 1e9;
    for (const e of G.units) {
      if (!isEnemy(u, e)) continue;
      const dh = hyp(e.x - h.x, e.y - h.y);
      if (dh > 360) continue;
      const d = hyp(e.x - u.x, e.y - u.y);
      if (d < bd) { bd = d; target = e; }
    }
    if (!target) goal = { x: h.x + Math.cos(u.id * 1.7) * 60, y: h.y + 40 + Math.sin(u.id * 1.7) * 40 };
  } else {
    const reach = u.def.key === 'graduate' ? 1400 : 600;
    target = nearestEnemy(u, reach, true);
    if (!target) {
      const owner = G.players[u.pid].unit;
      goal = owner ? { x: owner.x + Math.cos(u.id) * 70, y: owner.y + Math.sin(u.id) * 70 } : { x: BEACON.x, y: BEACON.y };
    }
  }
  let mx = 0, my = 0;
  if (target) {
    const d = hyp(target.x - u.x, target.y - u.y) || 1;
    const want = u.def.atk === 'shot' ? u.def.rng * 0.8 + u.r + target.r : u.r + target.r + 4;
    if (d > want) { mx = (target.x - u.x) / d; my = (target.y - u.y) / d; }
    if (u.def.autoSkill && u.skCd <= 0 && d < (u.def.skill.range || 400) * 0.8) castSkill(u);
  } else if (goal) {
    const d = hyp(goal.x - u.x, goal.y - u.y);
    if (d > 16) { mx = (goal.x - u.x) / d * 0.8; my = (goal.y - u.y) / d * 0.8; }
  }
  u.mx = mx; u.my = my;
  u.target = target;
}

// ---------------------------------------------------------------- 입력
const keys = {};
const joy = { id: null, ox: 0, oy: 0, x: 0, y: 0, on: false };
const look = { id: null, x: 0, y: 0, t0: 0, moved: 0 };
let lastKeyboard = 0, atkHeld = false;
let camYaw = 0, camPitch = 0.3, fpv = false;
const TOUCH = matchMedia('(pointer: coarse)').matches;
const stage = $('stage');
const locked = () => document.pointerLockElement === stage;
function lockMouse() {
  if (TOUCH || locked() || !stage.requestPointerLock) return;
  try { const r = stage.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (er) { /* ignore */ }
}
// 시뮬레이션 좌표(x 오른쪽, y 아래)에서 카메라가 보는 쪽 = (sin camYaw, -cos camYaw)
const yawToward = (x0, y0, x1, y1) => Math.atan2(x1 - x0, -(y1 - y0));
function turnCam(dx, dy) {
  camYaw += dx;
  camPitch = clamp(camPitch + dy, fpv ? -0.7 : -0.25, fpv ? 1.0 : 1.1);
}
function toggleView() {
  fpv = !fpv;
  camPitch = fpv ? clamp(camPitch - 0.18, -0.7, 1.0) : clamp(camPitch + 0.18, -0.25, 1.1);
  $('btnView').textContent = fpv ? '1인칭' : '3인칭';
}
addEventListener('keydown', (e) => {
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
  keys[e.code] = true;
  lastKeyboard = performance.now();
  if (e.code.startsWith('Arrow')) e.preventDefault();
  if (!G || G.over || !running || demo) return;
  if (e.code === 'Space' || e.code === 'KeyF' || e.code === 'KeyQ') { G.wantSkill = true; e.preventDefault(); }
  if (e.code === 'KeyR') reroll(G.me);
  if (e.code === 'KeyB') clubButton();
  if (e.code === 'KeyV' || e.code === 'F5') { toggleView(); e.preventDefault(); }
  if (e.code.startsWith('Digit')) {
    const n = +e.code.slice(5);
    if (clubPickOpen && n >= 1 && n <= 3) { pickClub(Object.keys(D.CLUBS)[n - 1]); return; }
    hotbarUse(n);
  }
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; joy.on = false; joy.id = null; look.id = null; atkHeld = false; showJoy(); });

stage.addEventListener('contextmenu', (e) => e.preventDefault());
stage.addEventListener('pointerdown', (e) => {
  if (!running || demo) return;
  ac();
  if (e.pointerType === 'mouse') {
    if (locked()) {
      if (e.button === 0) { atkHeld = true; G.wantAtk = true; }
      if (e.button === 2) G.wantSkill = true;
      return;
    }
    lockMouse();
    look.id = e.pointerId; look.x = e.clientX; look.y = e.clientY; look.t0 = performance.now(); look.moved = 0;
    return;
  }
  if (e.clientX < innerWidth * 0.45) {
    if (joy.id != null) return;
    joy.id = e.pointerId; joy.on = true; joy.ox = e.clientX; joy.oy = e.clientY; joy.x = 0; joy.y = 0;
    showJoy();
  } else {
    if (look.id != null) return;
    look.id = e.pointerId; look.x = e.clientX; look.y = e.clientY; look.t0 = performance.now(); look.moved = 0;
  }
  try { stage.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ }
});
addEventListener('mousemove', (e) => {
  if (!locked() || !running || demo) return;
  turnCam(e.movementX * 0.0032, e.movementY * 0.0026);
});
stage.addEventListener('pointermove', (e) => {
  if (e.pointerId === joy.id) {
    const dx = e.clientX - joy.ox, dy = e.clientY - joy.oy, d = hyp(dx, dy), R = 56;
    const k = d > R ? R / d : 1;
    joy.x = dx * k / R; joy.y = dy * k / R;
    showJoy();
  } else if (e.pointerId === look.id) {
    if (locked()) { look.id = null; return; }
    const dx = e.clientX - look.x, dy = e.clientY - look.y;
    look.x = e.clientX; look.y = e.clientY;
    look.moved += Math.abs(dx) + Math.abs(dy);
    turnCam(dx * 0.0062, dy * 0.0048);
  }
});
const ptrEnd = (e) => {
  if (e.pointerType === 'mouse' && e.button === 0) atkHeld = false;
  if (e.pointerId === joy.id) { joy.id = null; joy.on = false; joy.x = joy.y = 0; showJoy(); }
  if (e.pointerId === look.id) {
    // 오른쪽을 톡 치면 한 번 휘두른다
    if (e.type === 'pointerup' && look.moved < 12 && performance.now() - look.t0 < 300 && G && running && !demo) G.wantAtk = true;
    look.id = null;
  }
};
stage.addEventListener('pointerup', ptrEnd);
stage.addEventListener('pointercancel', ptrEnd);
addEventListener('mouseup', (e) => { if (e.button === 0) atkHeld = false; });
document.addEventListener('pointerlockchange', () => { if (!locked()) atkHeld = false; updateLockHint(); });
function updateLockHint() {
  const el = $('lockHint');
  el.style.display = (!TOUCH && running && !demo && G && !G.over && !locked()) ? 'block' : 'none';
}
function showJoy() {
  const b = $('joy'), k = $('joyKnob');
  if (!joy.on) { b.style.display = 'none'; return; }
  b.style.display = 'block';
  b.style.left = joy.ox + 'px'; b.style.top = joy.oy + 'px';
  k.style.transform = `translate(${joy.x * 56}px, ${joy.y * 56}px)`;
}
function inputVec() {
  let x = 0, y = 0;
  if (keys.KeyA) x -= 1;
  if (keys.KeyD) x += 1;
  if (keys.KeyW || keys.ArrowUp) y -= 1;
  if (keys.KeyS || keys.ArrowDown) y += 1;
  if (joy.on) { x += joy.x; y += joy.y; }
  const m = hyp(x, y);
  if (m > 1) { x /= m; y /= m; }
  if (m < 0.12) { x = 0; y = 0; }
  return { x, y };
}
function bindBtn(id, fn) {
  const b = $(id);
  b.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); ac(); fn(); });
}
function hotbarUse(n) {
  if (!G || !running || demo || G.over) return;
  if (n === 1) G.wantAtk = true;
  else if (n === 2) G.wantSkill = true;
  else if (n === 3) reroll(G.me);
  else if (n === 4) clubButton();
}
document.querySelectorAll('#hotbar .slot').forEach((el) => {
  el.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); ac(); hotbarUse(+el.dataset.n); });
});
const atkBtn = $('btnAtk');
atkBtn.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); ac(); atkHeld = true; if (G && running && !demo) G.wantAtk = true; });
['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => atkBtn.addEventListener(ev, () => { atkHeld = false; }));
bindBtn('btnSk', () => { if (G && running && !demo) G.wantSkill = true; });
bindBtn('btnView', () => toggleView());
bindBtn('btnMute', () => { muted = !muted; $('btnMute').textContent = muted ? '소리 꺼짐' : '소리 켜짐'; });
let clubPickOpen = false;
function clubButton() {
  const p = G.me;
  if (!p.club) {
    if (p.money < D.CLUB_COST[0]) { actionBar(`용돈 ${D.CLUB_COST[0]}원이 있어야 지어요`, 1.6); return; }
    clubPickOpen = !clubPickOpen;
    $('clubPick').style.display = clubPickOpen ? 'flex' : 'none';
    return;
  }
  const cost = clubCost(p);
  if (cost == null) return;
  if (p.money < cost) { actionBar(`용돈 ${cost}원이 있어야 올려요`, 1.6); return; }
  buildClub(p);
}
function pickClub(type) {
  clubPickOpen = false;
  $('clubPick').style.display = 'none';
  buildClub(G.me, type);
}
document.querySelectorAll('#clubPick button').forEach((b) => {
  b.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); pickClub(b.dataset.club); });
});

// ---------------------------------------------------------------- 갱신
function updatePlayers(dt) {
  for (const p of G.players) {
    if (p.state === 'drawing') {
      p.drawT -= dt;
      if (!p.revealed && p.drawT <= REVEAL_AT) revealDraw(p);
      if (p.drawT <= 0) finishDraw(p);
    } else if (p.state === 'alive' && p.unit) {
      if (p.bot) {
        p.ai.think -= dt;
        if (p.ai.think <= 0) { p.ai.think = 0.22; botThink(p); }
        if (p.unit) botMove(p, dt);
      } else {
        const v = inputVec();
        const turn = (keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0);
        if (turn) camYaw += turn * dt * 2.6;
        const c = Math.cos(camYaw), s = Math.sin(camYaw);
        p.unit.mx = c * v.x - s * v.y; p.unit.my = s * v.x + c * v.y;
        if (G.wantSkill) { castSkill(p.unit); }
        if (G.wantAtk) G.atkBuf = 0.2;
        if ((G.atkBuf > 0 || atkHeld) && playerAttack(p.unit)) G.atkBuf = 0;
      }
    }
  }
  G.atkBuf = Math.max(0, (G.atkBuf || 0) - dt);
  G.wantSkill = false; G.wantAtk = false;
}

function updateUnits(dt) {
  for (const u of G.units) {
    if (u.dead) continue;
    const st = u.st;
    const wasSleep = st.sleep > 0;
    for (const k in st) if (st[k] > 0) st[k] = Math.max(0, st[k] - dt);
    u.flash = Math.max(0, u.flash - dt);
    u.swing = Math.max(0, u.swing - dt);
    u.atkCd -= dt; u.skCd -= dt;
    if (u.shout) { u.shout.t += dt; if (u.shout.t > 1.4) u.shout = null; }
    if (u.kind === 'summon' && u.life > 0) { u.life -= dt; if (u.life <= 0) { u.dead = true; G.fx.push({ k: 'poof', x: u.x, y: u.y, t: 0, T: 0.35, r: u.r }); continue; } }
    if (u.kind === 'member' || u.kind === 'summon') minionAI(u, dt);

    if (wasSleep) {
      const sk = u.def.skill;
      heal(u, u.maxHp * sk.heal / sk.dur * dt);
      if (st.sleep <= 0) wake(u);
    }

    // 돌진
    if (u.dash) {
      const D2 = u.dash;
      D2.t += dt;
      const k = Math.min(1, D2.t / D2.T);
      const px = u.x, py = u.y;
      u.x = D2.x0 + (D2.x1 - D2.x0) * k; u.y = D2.y0 + (D2.y1 - D2.y0) * k;
      enemiesOnSeg(u.pid, px, py, u.x, u.y, D2.sk.w).forEach((e) => {
        if (D2.hit.has(e.id)) return;
        D2.hit.add(e.id);
        applyHit(e, D2.sk, { pid: u.pid, unit: u });
        if (!e.dead && D2.sk.knock) knockFrom(e, px, py, D2.sk.knock);
      });
      if (Math.random() < 0.6) G.fx.push({ k: 'dust', x: u.x, y: u.y + u.r * 0.6, t: 0, T: 0.35 });
      if (k >= 1) u.dash = null;
      continue;
    }

    // 이동
    let sp = u.def.spd * (st.slow > 0 ? 0.5 : 1);
    if (incap(u) || st.root > 0 || st.cast > 0 || u.def.immobile) sp = 0;
    const vx = u.mx * sp + u.kx, vy = u.my * sp + u.ky;
    u.x += vx * dt; u.y += vy * dt;
    const dec = Math.exp(-7 * dt);
    u.kx *= dec; u.ky *= dec;
    u.x = clamp(u.x, 92, W - 92); u.y = clamp(u.y, TOP + 8, H - 36);
    u.moving = sp > 0 && hyp(u.mx, u.my) > 0.1;
    if (u.moving) { u.dirA = Math.atan2(u.my, u.mx); u.yaw = Math.atan2(u.mx, u.my); if (Math.abs(u.mx) > 0.15) u.face = u.mx > 0 ? 1 : -1; }

    // 조회대
    if (u.kind === 'main' && u.def.beacon && hyp(u.x - BEACON.x, u.y - BEACON.y) < BEACON.r) transform(u);
    if (u.dead) continue;

    // 기본 공격
    if (!u.def.noAtk && !incap(u) && u.atkCd <= 0 && st.cast <= 0 && !isHumanMain(u)) {
      let t = u.target && !u.target.dead && hyp(u.target.x - u.x, u.target.y - u.y) - u.target.r - u.r <= u.def.rng ? u.target : null;
      if (!t && u.kind === 'main' && G.players[u.pid].bot) {
        const bt = G.players[u.pid].ai.target;
        if (bt && !bt.dead && hyp(bt.x - u.x, bt.y - u.y) - bt.r - u.r <= u.def.rng) t = bt;
      }
      if (!t) t = nearestEnemy(u, u.def.rng, true);
      if (t) attack(u, t);
    }
  }
}
// ---------------------------------------------------------------- 내 공격(눌러서 휘두르기, 화면 가운데 쪽을 살짝 도와 맞춤)
const isHumanMain = (u) => u.kind === 'main' && G.players[u.pid] && !G.players[u.pid].bot;
const camAng = () => Math.atan2(-Math.cos(camYaw), Math.sin(camYaw));
function angDiff(a, b) { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; }
function frontEnemy(u, range, cone) {
  const fa = camAng();
  let best = null, bs = 1e9;
  for (const e of G.units) {
    if (!isEnemy(u, e)) continue;
    const dx = e.x - u.x, dy = e.y - u.y, d = hyp(dx, dy) - e.r - u.r;
    if (d > range) continue;
    const da = Math.abs(angDiff(Math.atan2(dy, dx), fa));
    if (da > cone && d > 6) continue;
    const sc = da * 1.6 + Math.max(0, d) / Math.max(60, range) + (e.kind === 'main' ? 0 : 0.25);
    if (sc < bs) { bs = sc; best = e; }
  }
  return best;
}
function playerAttack(u) {
  if (u.def.noAtk || incap(u) || u.atkCd > 0 || u.st.cast > 0 || u.dash) return false;
  const melee = u.def.atk === 'melee';
  const t = frontEnemy(u, u.def.rng + (melee ? 24 : 70), melee ? 0.8 : 0.4);
  if (t) { attack(u, t); return true; }
  // 허공에 휘두르기. 원거리는 보는 쪽으로 곧게 날아간다.
  u.atkCd = u.def.int * (melee ? 0.55 : 1);
  u.swing = 0.14;
  u.aimYaw = Math.PI - camYaw; u.aimT = 0.45;
  u.fire = melee ? (u.def.kick ? 'attack-kick-right' : 'attack-melee-right') : (u.def.kickShot ? 'attack-kick-right' : 'holding-right-shoot');
  SFX.swing();
  FEEL.kick = Math.max(FEEL.kick, 0.4);
  if (melee) slashFx(u, camAng(), u.r + u.def.rng * 0.9, false);
  const cr = Math.random() < CRIT_P;
  if (!melee) shoot(u, camAng(), { dmg: u.def.dmg * (cr ? 1.5 : 1), crit: cr, spd: 620, range: u.def.rng + 260, r: u.def.shotE ? 10 : 6, e: u.def.shotE, color: u.def.shotC || '#ffffff', knock: 10 });
  return true;
}
function attack(u, e) {
  u.atkCd = u.def.int;
  u.swing = 0.14;
  u.face = e.x >= u.x ? 1 : -1;
  u.aimYaw = Math.atan2(e.x - u.x, e.y - u.y); u.aimT = 0.45;
  u.fire = u.def.atk === 'melee' ? (u.def.kick ? 'attack-kick-right' : 'attack-melee-right') : (u.def.kickShot ? 'attack-kick-right' : 'holding-right-shoot');
  const crit = Math.random() < CRIT_P;
  const dmg = u.def.dmg * (crit ? 1.5 : 1);
  const src = { pid: u.pid, unit: u, crit };
  if (isHumanMain(u)) SFX.swing();
  if (u.def.atk === 'melee') {
    hurt(e, dmg, src);
    if (!e.dead) knockFrom(e, u.x, u.y, (u.kind === 'main' ? 38 : 18) * clamp(34 / e.r, 0.35, 1.2) * (crit ? 1.4 : 1));
    slashFx(u, Math.atan2(e.y - u.y, e.x - u.x), hyp(e.x - u.x, e.y - u.y) + e.r * 0.4, crit);
  } else {
    shoot(u, Math.atan2(e.y - u.y, e.x - u.x), { dmg, crit, spd: 620, range: u.def.rng + 260, r: u.def.shotE ? 10 : 6, e: u.def.shotE, color: u.def.shotC || '#ffffff', homing: e, knock: 10 });
  }
}
function separate() {
  const us = G.units.filter((u) => !u.dead);
  for (let i = 0; i < us.length; i++) {
    const a = us[i];
    for (let j = i + 1; j < us.length; j++) {
      const b = us[j];
      const dx = b.x - a.x, dy = b.y - a.y, min = (a.r + b.r) * 0.85;
      if (Math.abs(dx) > min || Math.abs(dy) > min) continue;
      const d = hyp(dx, dy) || 0.01;
      if (d >= min) continue;
      const push = (min - d) / 2, nx = dx / d, ny = dy / d;
      const am = a.def.immobile || a.dash ? 0 : 1, bm = b.def.immobile || b.dash ? 0 : 1;
      const tot = am + bm || 1;
      a.x -= nx * push * 2 * am / tot; a.y -= ny * push * 2 * am / tot;
      b.x += nx * push * 2 * bm / tot; b.y += ny * push * 2 * bm / tot;
    }
  }
}

// ---------------------------------------------------------------- 효과
function addText(x, y, text, color, size, T, rise, pop) { G.texts.push({ x, y, text, color, size, t: 0, T, rise: rise !== false, pop: !!pop }); }
// 손맛: 멈칫(히트스톱), 화면 흔들림, 맞은 표시
const FEEL = { shake: 0, roll: 0, kick: 0 };
function hitStop(s) { if (demo || !G) return; G.freeze = Math.max(G.freeze || 0, s); }
function feelHit(big) {
  FEEL.shake = Math.max(FEEL.shake, big ? 0.12 : 0.06);
  FEEL.kick = Math.max(FEEL.kick, big ? 1.6 : 1);
  flashEl('hitmark', big ? 'on big' : 'on');
}
function feelHurt(r) {
  FEEL.shake = Math.max(FEEL.shake, 0.08 + Math.min(0.25, r * 0.6));
  FEEL.roll = (Math.random() < 0.5 ? -1 : 1) * (0.05 + Math.min(0.12, r * 0.4));
  flashEl('hurtflash', 'on');
}
function feelKill(big) {
  FEEL.shake = Math.max(FEEL.shake, big ? 0.3 : 0.18);
  FEEL.kick = Math.max(FEEL.kick, big ? 3 : 2);
  flashEl('hitmark', 'on kill');
  flashEl('killflash', 'on');
  const x = $('xpNum'); if (x) { x.classList.remove('pop'); void x.offsetWidth; x.classList.add('pop'); }
}
function flashEl(id, cls) {
  const el = $(id); if (!el) return;
  el.className = ''; void el.offsetWidth; el.className = cls;
}
// 맞은 자리에서 튀는 조각(빨강, 큰 건 흰 별)
function hitBits(e, n, big) {
  const h0 = unitHeight(e) * 0.55;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.283, s = rnd(60, 200);
    G.fx.push({ k: 'hb', x: e.x, y: e.y, h: h0 + rnd(-0.2, 0.3), vx: Math.cos(a) * s, vy: Math.sin(a) * s, vh: rnd(1.5, 4.2), t: 0, T: rnd(0.35, 0.6),
      color: big && i % 2 ? '#fff6c0' : (i % 3 === 0 ? '#ffffff' : '#c81e2e'), s: big ? 0.11 : 0.08 });
  }
}
// 잡으면 용돈 구슬이 튀어나와 내 쪽으로 빨려 온다
function dropOrbs(e, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.283, s = rnd(40, 140);
    G.fx.push({ k: 'orb', x: e.x, y: e.y, h: 0.8, vx: Math.cos(a) * s, vy: Math.sin(a) * s, vh: rnd(2.5, 4.5), t: 0, T: 3, wait: rnd(0.3, 0.5) });
  }
}
const CRIT_P = 0.12;
// 휘두른 궤적(반달). 내 것은 희고 크게
function slashFx(u, a, reach, big) {
  u.swN = (u.swN || 0) + 1;
  const p = G.players[u.pid];
  G.fx.push({ k: 'slash', x: u.x, y: u.y, a, t: 0, T: big ? 0.2 : 0.16, r: Math.max(u.r + 14, reach), h: unitHeight(u) * 0.55,
    tilt: (u.swN % 2 ? 1 : -1) * 0.38, dir: u.swN % 2 ? 1 : -1, big: !!big, color: isHumanMain(u) ? '#ffffff' : (p ? p.color : '#ffffff') });
}
// 맞은 자리에 터지는 별
function impact(e, src, big) {
  const su = src && src.unit;
  let dx = su ? su.x - e.x : rnd(-1, 1), dy = su ? su.y - e.y : rnd(-1, 1);
  const d = hyp(dx, dy) || 1; dx /= d; dy /= d;
  G.fx.push({ k: 'imp', x: e.x + dx * e.r * 0.7, y: e.y + dy * e.r * 0.7, h: unitHeight(e) * 0.6 + rnd(-0.1, 0.15), t: 0, T: big ? 0.16 : 0.12, s: big ? 1.25 : 0.85, rot: rnd(0, 1.5), color: big ? '#fff2a0' : '#ffffff' });
}
// 날 때린 쪽을 화면에 표시
function hurtFrom(src) {
  const su = src && src.unit;
  if (!su) return;
  const L = G.hurtDirs || (G.hurtDirs = []);
  const old = L.find((h) => h.u === su);
  if (old) { old.t0 = G.t; old.x = su.x; old.y = su.y; return; }
  L.push({ u: su, x: su.x, y: su.y, t0: G.t });
  if (L.length > 4) L.shift();
}
// 한 순간 흑백 반전
function impactFrame() {
  const c = $('cv'); if (!c) return;
  c.classList.remove('impact'); void c.offsetWidth; c.classList.add('impact');
  clearTimeout(impactFrame.tm);
  impactFrame.tm = setTimeout(() => c.classList.remove('impact'), 90);
}
const MULTI = ['', '처치!', '더블 킬!', '트리플 킬!', '쿼드라 킬!', '펜타 킬!'];
function killBanner(kp, vp, e, revenge, stopN) {
  const st = G.streak || (G.streak = { n: 0, t: -9 });
  st.n = G.t - st.t < 4.5 ? st.n + 1 : 1;
  st.t = G.t;
  const n = st.n, lv = Math.min(5, n);
  const T = D.TIERS[e.def.tier] || D.TIERS.common;
  const head = revenge ? '복수 성공!' : (stopN ? `${stopN}연속 저지!` : (n > 5 ? `${n}연속 킬!` : MULTI[n]));
  const el = $('killmsg');
  if (!el) return;
  const run = kp.run >= 2 ? `<i>이번 목숨 ${kp.run}킬</i>` : '';
  el.innerHTML = `<div class="kh m${lv}${revenge ? ' rv' : ''}${stopN ? ' sd' : ''}">${head}</div><div class="ks"><span style="color:${vp.color}">${esc(vp.name)}</span>의 <span style="color:${T.color}">${esc(e.def.tier === 'boncae' ? '본캐' : e.def.name)}</span>  <b>+${100 + stopN * 50}원</b>${run}</div>`;
  el.className = ''; void el.offsetWidth; el.className = 'on';
  clearTimeout(killBanner.tm);
  killBanner.tm = setTimeout(() => { el.className = ''; }, 1600 + lv * 120);
  if (n >= 2) SFX.multi(n);
  if (n >= 3 || stopN || TIER_RANK[e.def.tier] >= 3) impactFrame();
}
function burst(x, y, n, color) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.283, s = rnd(80, 260);
    G.fx.push({ k: 'bit', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0, T: rnd(0.35, 0.6), color });
  }
}
function spark(x, y, color) { G.fx.push({ k: 'spark', x, y, t: 0, T: 0.18, color }); }
function boom(x, y, r, color) { G.fx.push({ k: 'ring', x, y, t: 0, T: 0.35, r, color }); G.fx.push({ k: 'flashc', x, y, t: 0, T: 0.18, r, color }); }
function updateFx(dt) {
  for (const f of G.fx) {
    f.t += dt;
    if (f.k === 'bit') { f.x += f.vx * dt; f.y += f.vy * dt; f.vx *= 0.92; f.vy *= 0.92; }
    else if (f.k === 'hb') { f.x += f.vx * dt; f.y += f.vy * dt; f.h += f.vh * dt; f.vh -= 11 * dt; if (f.h < 0.05) { f.h = 0.05; f.vh *= -0.3; f.vx *= 0.6; f.vy *= 0.6; } }
    else if (f.k === 'orb') {
      const mu = G.me && G.me.unit;
      if (f.t < f.wait || !mu) {
        f.x += f.vx * dt; f.y += f.vy * dt; f.h += f.vh * dt; f.vh -= 12 * dt;
        if (f.h < 0.15) { f.h = 0.15; f.vh *= -0.4; f.vx *= 0.5; f.vy *= 0.5; }
      } else {
        const dx = mu.x - f.x, dy = mu.y - f.y, d = hyp(dx, dy);
        f.sp = Math.min(1100, (f.sp || 120) + 1800 * dt);
        const st = Math.min(d, f.sp * dt);
        f.x += dx / (d || 1) * st; f.y += dy / (d || 1) * st;
        f.h += (unitHeight(mu) * 0.5 - f.h) * Math.min(1, dt * 8);
        if (d < mu.r * 0.8) { f.t = f.T; SFX.orb(); }
      }
    }
  }
  G.fx = G.fx.filter((f) => f.t < f.T);
  for (const s of G.texts) { s.t += dt; if (s.rise) s.y -= 40 * dt; }
  G.texts = G.texts.filter((s) => s.t < s.T);
}

// ---------------------------------------------------------------- 알림, 피드
let alertTimer = null;
function pushAlert(html, cls) {
  G.alerts.push({ html, cls });
  if (!alertTimer) nextAlert();
}
function nextAlert() {
  const el = $('alert');
  const a = G && G.alerts.shift();
  if (!a) { el.className = ''; alertTimer = null; return; }
  el.innerHTML = a.html;
  el.className = 'on ' + (a.cls || '');
  alertTimer = setTimeout(() => { el.className = ''; alertTimer = setTimeout(nextAlert, 250); }, 2300);
}
function pushFeed(html) {
  const f = $('feed');
  const d = document.createElement('div');
  d.innerHTML = html;
  f.prepend(d);
  while (f.children.length > 6) f.lastChild.remove();
  setTimeout(() => { d.classList.add('old'); }, 7000);
}
let revealTimer = null;
function showReveal(d) {
  const el = $('reveal');
  const T = D.TIERS[d.tier] || D.TIERS.common;
  const big = d.tier === 'boncae' ? '본캐 등판!' : T.name;
  const sub = d.tier === 'boncae' ? '내 아바타가 크게 나왔어요' : d.name;
  const tip = d.beacon ? '공격 못 해요. 조회대로 데려가면 변신해요' : (d.skill ? `스킬: ${d.skill.name}` : '');
  el.innerHTML = `<div class="tt" style="color:${T.color}">${esc(big)}</div><div class="st">${esc(sub)}</div>${tip ? `<div class="tip">${esc(tip)}</div>` : ''}`;
  el.className = 'on ' + d.tier;
  clearTimeout(revealTimer);
  revealTimer = setTimeout(() => { el.className = ''; }, d.tier === 'boncae' ? 2600 : 1700);
}
let abTimer = null;
function noReroll(p) { actionBar(`다시 뽑기는 ${rerollLeft(p)}번 더 죽으면 생겨요`, 1.8); }
function actionBar(html, secs, raw) {
  const el = $('actionbar');
  el.innerHTML = raw ? html : esc(html);
  el.classList.add('on');
  clearTimeout(abTimer);
  abTimer = setTimeout(() => el.classList.remove('on'), (secs || 1.6) * 1000);
}

// ---------------------------------------------------------------- HUD
let hudT = 0, lastUnitId = -1;
function setH(el, html) { if (el._h !== html) { el._h = html; el.innerHTML = html; } }
function heartsHtml(r) {
  const v = clamp(r, 0, 1) * 20;
  let h = '';
  for (let i = 0; i < 10; i++) { const k = v - i * 2; h += `<i class="ht ${k >= 1.5 ? 'f' : k >= 0.5 ? 'h' : 'e'}"></i>`; }
  return h;
}
function updateHud(force) {
  const p = G.me, u = p.unit;
  const alive = !!(p.state === 'alive' && u);
  setH($('hearts'), (alive ? heartsHtml(u.hp / u.maxHp) : heartsHtml(0)) + `<span class="hpn">${alive ? Math.ceil(u.hp) : 0}</span>`);
  $('xpFill').style.width = Math.min(100, p.kills / WIN_KILLS * 100) + '%';
  setH($('xpNum'), String(p.kills));
  setH($('money'), `${imgTag('1fa99', 'ei sm')}${p.money}원`);
  if (alive && u.id !== lastUnitId) {
    lastUnitId = u.id;
    const T = D.TIERS[u.def.tier] || D.TIERS.common;
    actionBar(`<span style="color:${T.color}">${T.name}</span> ${esc(u.def.tier === 'boncae' ? '본캐 등판' : u.def.name)}`, 2.4, true);
  }
  // 점수판
  const rank = G.players.slice().sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);
  const nem = nemesisOf(G.me);
  setH($('score'), `<div class="sh">킬 (먼저 ${WIN_KILLS}킬)</div>` + rank.map((q) => `<div class="${q.id === 0 ? 'meRow' : ''}"><span style="color:${q.color}">${esc(q.name)}</span>${q.id === nem ? imgTag(D.FX.angry, 'ei sm') : ''}<b>${q.kills}</b></div>`).join(''));
  // 칸 막대
  const sk = alive && u.def.skill;
  const atkIcon = alive && u.def.item ? imgTag(u.def.item, 'si') : imgTag('1f44a', 'si');
  const s1 = $('slot1'), s2 = $('slot2'), s3 = $('slot3'), s4 = $('slot4');
  setH(s1, `<em>1</em>${atkIcon}`);
  s1.classList.toggle('off', !alive || !!u.def.noAtk);
  let skHtml;
  if (sk && !u.def.noAtk) {
    const left = Math.max(0, u.skCd);
    skHtml = `${sk.e ? imgTag(sk.e, 'si') : `<b>${esc(sk.name)}</b>`}<s style="height:${Math.round(left > 0 ? left / sk.cd * 100 : 0)}%"></s>${left > 0 ? `<u>${Math.ceil(left)}</u>` : ''}`;
    s2.classList.remove('off'); s2.classList.toggle('ready', left <= 0);
  } else {
    skHtml = `<b>${alive && u.def.beacon ? '조회대로!' : '스킬'}</b>`;
    s2.classList.add('off'); s2.classList.remove('ready');
  }
  setH(s2, `<em>2</em>${skHtml}`);
  setH(s3, `<em>3</em>${imgTag(D.FX.machine, 'si')}<u>${p.rerolls}번</u>`);
  s3.classList.toggle('off', !alive || p.rerolls <= 0);
  const cost = clubCost(p);
  setH(s4, `<em>4</em>${imgTag(p.club ? D.CLUBS[p.club.type].item : '1f3e0', 'si')}<u>${cost == null ? '끝' : cost + '원'}</u>`);
  s4.classList.toggle('off', cost == null || p.money < cost);
  // 폰 버튼
  setH($('btnAtk'), atkIcon);
  $('btnAtk').classList.toggle('off', !alive || !!u.def.noAtk);
  setH($('btnSk'), skHtml);
  $('btnSk').classList.toggle('off', s2.classList.contains('off'));
  $('btnSk').classList.toggle('ready', s2.classList.contains('ready'));
  // 죽었을 때(자동으로 다시 뽑힌다. 기다리게 하지 않는다)
  const ds = $('death');
  if (p.state === 'drawing' && p.deathPos && running && !demo) {
    ds.style.display = 'flex';
    const k = p.lastKiller;
    setH($('deathT'), k ? '죽었습니다!' : '다시 뽑기');
    setH($('deathBy'), k ? `<b style="color:${k.color}">${esc(k.name)}</b>${k.what ? `의 ${esc(k.what)}` : ''}에게 당했어요` : '');
    setH($('deathScore'), `점수: <b>${p.kills}</b>킬`);
    setH($('deathRe'), `다시 뽑기 <b>${p.rerolls}</b>번 남음, ${rerollLeft(p)}번 더 죽으면 하나 더`);
  } else ds.style.display = 'none';
}

// ================================================================ 3D 화면
const cv = $('cv');
const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const SKY = new THREE.Color('#8fbaff');
scene.background = SKY;
scene.fog = new THREE.Fog(SKY, 34, 92);
const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 340);
scene.add(camera);
scene.add(new THREE.HemisphereLight(0xffffff, 0x6d7f5e, 1.35));
const sun = new THREE.DirectionalLight(0xffffff, 1.6);
sun.position.set(-6, 14, 9);
scene.add(sun);
const ov = $('ov'), octx = ov.getContext('2d');
let SW = innerWidth, SH = innerHeight, DPR = 1, camDist = 20;
function resize() {
  SW = innerWidth; SH = innerHeight;
  const coarse = matchMedia('(pointer: coarse)').matches;
  DPR = Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2);
  renderer.setPixelRatio(DPR);
  renderer.setSize(SW, SH, false);
  ov.width = Math.round(SW * DPR); ov.height = Math.round(SH * DPR);
  camera.aspect = SW / SH;
  camera.updateProjectionMatrix();
  const vf = camera.fov * Math.PI / 180, hf = 2 * Math.atan(Math.tan(vf / 2) * camera.aspect);
  camDist = Math.max(6.4 / Math.tan(hf / 2), 7.4 / Math.tan(vf / 2));
}
addEventListener('resize', resize);
resize();

// ---------------------------------------------------------------- 블록 재료
const texLoader = new THREE.TextureLoader();
const TEX = {}, MAT = {};
function tex(name) {
  if (TEX[name]) return TEX[name];
  const t = texLoader.load('tiles/' + name + '.png');
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestMipmapLinearFilter;
  TEX[name] = t;
  return t;
}
function mat(name, color) {
  const k = name + (color || '');
  if (!MAT[k]) MAT[k] = new THREE.MeshLambertMaterial({ map: tex(name), color: color || 0xffffff });
  return MAT[k];
}
const BOX = new THREE.BoxGeometry(1, 1, 1);
const _o = new THREE.Object3D();
function blocks(list, material) {
  const m = new THREE.InstancedMesh(BOX, material, Math.max(1, list.length));
  list.forEach((p, i) => {
    _o.position.set(p[0], p[1], p[2]);
    _o.scale.set(1, p[3] || 1, 1);
    _o.rotation.set(0, 0, 0);
    _o.updateMatrix();
    m.setMatrixAt(i, _o.matrix);
  });
  m.count = list.length;
  m.instanceMatrix.needsUpdate = true;
  return m;
}
let GRASS_MATS = null;
function addBlocks(groups, parent) {
  for (const k in groups) {
    if (!groups[k].length) continue;
    const [name, color] = k.split('|');
    if (name === 'GRASS') {
      if (!GRASS_MATS) { const sd = mat('dirt_grass'); GRASS_MATS = [sd, sd, mat('grass_top'), mat('dirt'), sd, sd]; }
      parent.add(blocks(groups[k], GRASS_MATS));
      continue;
    }
    if (name === 'LOG') {
      const sd = mat('trunk_side'), tp = mat('trunk_top');
      parent.add(blocks(groups[k], [sd, sd, tp, tp, sd, sd]));
      continue;
    }
    parent.add(blocks(groups[k], mat(name, color || undefined)));
  }
}
const push = (g, k, p) => { (g[k] || (g[k] = [])).push(p); };

// ---------------------------------------------------------------- 픽셀 아이템(그림을 16칸으로 줄여 블록으로 튀어나오게)
const VOX = {}, ICON = {};
const VOX_MAT = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
function buildVoxGeo(im) {
  const N = 16;
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(im, 0, 0, N, N);
  const d = g.getImageData(0, 0, N, N).data;
  const solid = (x, y) => x >= 0 && y >= 0 && x < N && y < N && d[(y * N + x) * 4 + 3] > 100;
  const pos = [], nor = [], col = [];
  const cc = new THREE.Color();
  const quad = (a, b, c2, e, n, r, gg, bb) => {
    for (const p of [a, b, c2, a, c2, e]) { pos.push(p[0], p[1], p[2]); nor.push(n[0], n[1], n[2]); col.push(r, gg, bb); }
  };
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      if (!solid(x, y)) continue;
      const i = (y * N + x) * 4;
      cc.setRGB(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255, THREE.SRGBColorSpace);
      const r = cc.r, gg = cc.g, bb = cc.b;
      const x0 = x - N / 2, x1 = x0 + 1, y1 = N / 2 - y, y0 = y1 - 1, z0 = -0.6, z1 = 0.6;
      quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], r, gg, bb);
      quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], r, gg, bb);
      const k = 0.78;
      if (!solid(x - 1, y)) quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], r * k, gg * k, bb * k);
      if (!solid(x + 1, y)) quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], r * k, gg * k, bb * k);
      if (!solid(x, y - 1)) quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], r, gg, bb);
      if (!solid(x, y + 1)) quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], r * 0.65, gg * 0.65, bb * 0.65);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeBoundingSphere();
  return geo;
}
function loadVox(code) {
  return new Promise((res) => {
    const im = new Image();
    im.onload = () => { try { VOX[code] = buildVoxGeo(im); ICON[code] = im; } catch (e) { /* ignore */ } res(); };
    im.onerror = () => res();
    im.src = 'items/' + code + '.svg';
  });
}
function voxMesh(code, size) {
  const g = VOX[code];
  if (!g) return null;
  const m = new THREE.Mesh(g, VOX_MAT);
  m.scale.setScalar(size / 16);
  return m;
}

// ---------------------------------------------------------------- 블록 캐릭터
const CH = {};
const gltf = new GLTFLoader();
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e = new THREE.Euler();
async function loadChar(b) {
  const g = await gltf.loadAsync('chars/character-' + b + '.glb');
  const sc = g.scene;
  sc.traverse((o) => {
    if (o.isMesh && o.material && o.material.map) {
      const t = o.material.map;
      t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true;
    }
  });
  sc.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(sc);
  const arm = sc.getObjectByName('arm-right'), head = sc.getObjectByName('head'), torso = sc.getObjectByName('torso');
  const info = { scene: sc, h: box.max.y - box.min.y, minY: box.min.y, clips: {}, hand: new THREE.Vector3(0, -0.3, 0), headTop: 0.3, chest: new THREE.Vector3(0, 0.6, 0.25) };
  g.animations.forEach((c) => { info.clips[c.name] = c; });
  if (arm) {
    const ab = new THREE.Box3().setFromObject(arm); arm.getWorldPosition(_v);
    info.hand.set((ab.min.x + ab.max.x) / 2 - _v.x, ab.min.y - _v.y + 0.04, (ab.min.z + ab.max.z) / 2 - _v.z + 0.08);
  }
  if (head) { const hb = new THREE.Box3().setFromObject(head); head.getWorldPosition(_v); info.headTop = hb.max.y - _v.y; }
  if (torso) { const tb = new THREE.Box3().setFromObject(torso); torso.getWorldPosition(_v); info.chest.set(0, (tb.min.y + tb.max.y) / 2 - _v.y, tb.max.z - _v.z + 0.12); }
  CH[b] = info;
}
function makeAvatar(body) {
  const C0 = CH[body] || CH.a;
  const obj = C0.scene.clone(true);
  const mats = new Map();
  obj.traverse((o) => {
    if (!o.isMesh) return;
    let m = mats.get(o.material);
    if (!m) { m = o.material.clone(); if (m.emissive) { m.emissive.set(0xff1f1f); m.emissiveIntensity = 0; } mats.set(o.material, m); }
    o.material = m;
  });
  return { obj, C: C0, mixer: new THREE.AnimationMixer(obj), mats: [...mats.values()], acts: {}, cur: null, shot: null, list: [] };
}
function act(av, name) {
  let a = av.acts[name];
  if (!a) {
    const clip = av.C.clips[name];
    if (!clip) return null;
    a = av.mixer.clipAction(clip);
    a.__w = 0;
    av.acts[name] = a;
  }
  return a;
}
function animShot(av, name, speed) {
  const a = act(av, name);
  if (!a) return;
  a.reset();
  a.setLoop(THREE.LoopOnce, 1);
  a.clampWhenFinished = true;
  a.timeScale = speed || 1;
  a.play();
  av.shot = { a, t: a.getClip().duration / (speed || 1) };
  av.cur = a;
  if (!av.list.includes(a)) av.list.push(a);
}
function animUpdate(av, base, speed, dt) {
  if (av.shot) { av.shot.t -= dt; if (av.shot.t <= 0) av.shot = null; }
  if (!av.shot) {
    const want = act(av, base) || act(av, 'idle');
    if (want && want !== av.cur) {
      want.reset(); want.setLoop(THREE.LoopRepeat, Infinity); want.clampWhenFinished = false; want.play();
      av.cur = want;
      if (!av.list.includes(want)) av.list.push(want);
    }
    if (want) want.timeScale = speed;
  }
  for (const a of av.list) {
    const tgt = a === av.cur ? 1 : 0;
    a.__w += (tgt - a.__w) * Math.min(1, dt * 16);
    if (tgt === 0 && a.__w < 0.03) { a.__w = 0; a.stop(); }
    a.setEffectiveWeight(a.__w);
  }
  av.list = av.list.filter((a) => a === av.cur || a.__w > 0);
  av.mixer.update(dt);
}
function faceCam(m, tilt) {
  m.parent.getWorldQuaternion(_q);
  _q.invert().multiply(camera.quaternion);
  if (tilt) { _q2.setFromEuler(_e.set(0, tilt, 0)); _q.multiply(_q2); }
  m.quaternion.copy(_q);
}

// ---------------------------------------------------------------- 세상 짓기
let world = null;
const TH = new Map();
function hash2(i, j) { let h = (i * 374761393 + j * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vnoise(i, j, s) {
  const x = i / s, y = j / s, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
  const a = hash2(x0, y0), b = hash2(x0 + 1, y0), c = hash2(x0, y0 + 1), d = hash2(x0 + 1, y0 + 1);
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}
function groundAt(x, z) { const h = TH.get(Math.floor(x) + ',' + Math.floor(z)); return h == null ? 0 : h; }
const LOCKV = [];
const TREES = [[1, 6], [33, 6], [1, 10], [33, 10], [1, 50], [33, 50], [6, 51], [28, 51], [11, 51], [23, 51], [3, 4.6], [31, 4.6]];
const inField = (px, py) => px >= 60 && px <= W - 60 && py >= TOP + 20 && py <= H - 60;
function buildWorld() {
  world = new THREE.Group();
  scene.add(world);
  const g = {};
  const NX = 35, NZ = 53;
  for (let i = 0; i < NX; i++) {
    for (let j = 0; j < NZ; j++) {
      const px = (i + 0.5) * 40, py = (j + 0.5) * 40;
      let k = 'grass_top';
      if (j <= 3) continue; // 학교 건물 자리
      if (j === 4) k = 'stone';
      else if (inField(px, py)) {
        k = 'dirt';
        for (const [a, b] of [[470, 700], [400, 625]]) {
          const dx = px - BEACON.x, dy = py - (BEACON.y + 20);
          const f = Math.sqrt((dx / a) ** 2 + (dy / b) ** 2);
          if (Math.abs(f - 1) * Math.min(a, b) < 17) k = 'snow';
        }
      }
      push(g, k, [i + 0.5, -0.5, j + 0.5]);
    }
  }
  // 학교 건물
  for (let i = 0; i < NX; i++) {
    for (let j = 0; j <= 3; j++) {
      for (let y = 0; y <= 3; y++) {
        let k = 'brick_red';
        if (y === 3) k = 'brick_grey';
        else if (j === 3) {
          if (i >= 16 && i <= 18 && y <= 1) k = 'wood';
          else if (y >= 1 && (i % 4 === 1 || i % 4 === 2)) k = 'glass';
        }
        push(g, k, [i + 0.5, y + 0.5, j + 0.5]);
      }
    }
  }
  // 조회대
  for (let i = 16; i <= 18; i++) for (let j = 26; j <= 28; j++) push(g, 'brick_grey', [i + 0.5, BEACON_LIFT / 2, j + 0.5, BEACON_LIFT]);
  // 나무
  for (const [ti, tj] of TREES) {
    for (let y = 0; y < 3; y++) push(g, 'LOG', [ti + 0.5, y + 0.5, tj + 0.5]);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let y = 3; y <= 4; y++) if (!(y === 4 && Math.abs(a) + Math.abs(b) === 2)) push(g, 'leaves', [ti + a + 0.5, y + 0.5, tj + b + 0.5]);
    push(g, 'leaves', [ti + 0.5, 5.5, tj + 0.5]);
  }
  // 축구 골대
  for (let y = 0; y < 2; y++) { push(g, 'snow', [15.5, y + 0.5, 50.5]); push(g, 'snow', [19.5, y + 0.5, 50.5]); }
  for (let i = 15; i <= 19; i++) push(g, 'snow', [i + 0.5, 2.5, 50.5]);
  // 사물함
  LOCKERS.forEach((L, idx) => {
    const left = L.x < W / 2, jc = Math.floor(L.y / 40);
    const is = left ? [0, 1] : [33, 34];
    for (const i of is) for (let j = jc - 1; j <= jc + 1; j++) for (let y = 0; y <= 1; y++) push(g, 'greystone', [i + 0.5, y + 0.5, j + 0.5]);
    for (const i of is) push(g, 'cotton_tan|' + COLORS[idx], [i + 0.5, 2.5, jc + 0.5]);
    const m = voxMesh(D.FX.machine, 1.25);
    if (m) { m.position.set(left ? 1.0 : 34.0, 3.65, jc + 0.5); world.add(m); }
    LOCKV[idx] = { m, x: left ? 1.0 : 34.0, z: jc + 0.5 };
  });
  // 맵 밖: 울타리 너머로 언덕과 나무
  const hAt = (i, j) => {
    const dx = i < 0 ? -i : i >= NX ? i - NX + 1 : 0;
    const dz = j < 0 ? -j : j >= NZ ? j - NZ + 1 : 0;
    const dd = Math.max(dx, dz);
    if (dd <= 2) return 0;
    return clamp(Math.round((dd - 2) * 0.2 + vnoise(i + 100, j + 100, 7) * 4.2 - 1.4), 0, 8);
  };
  for (let i = -26; i <= 61; i++) {
    for (let j = -24; j <= 78; j++) {
      if (i >= 0 && i < NX && j >= 0 && j < NZ) continue;
      const h = hAt(i, j);
      TH.set(i + ',' + j, h);
      if (h === 0) { push(g, 'GRASS', [i + 0.5, -0.5, j + 0.5]); continue; }
      const nmin = Math.min(hAt(i + 1, j), hAt(i - 1, j), hAt(i, j + 1), hAt(i, j - 1));
      for (let y = Math.min(nmin, h - 1); y < h; y++) {
        const top = y === h - 1;
        push(g, top ? (h >= 7 ? 'snow' : 'GRASS') : (y < h - 3 ? 'stone' : 'dirt'), [i + 0.5, y + 0.5, j + 0.5]);
      }
      const dd = Math.max(i < 0 ? -i : i >= NX ? i - NX + 1 : 0, j < 0 ? -j : j >= NZ ? j - NZ + 1 : 0);
      if (dd >= 4 && h < 7 && hash2(i * 7 + 3, j * 13 + 5) < 0.035) {
        for (let y = 0; y < 3; y++) push(g, 'LOG', [i + 0.5, h + y + 0.5, j + 0.5]);
        for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let y = 3; y <= 4; y++) if (!(y === 4 && Math.abs(a) + Math.abs(b) === 2)) push(g, 'leaves', [i + a + 0.5, h + y + 0.5, j + b + 0.5]);
        push(g, 'leaves', [i + 0.5, h + 5.5, j + 0.5]);
      }
    }
  }
  for (let j = 4; j <= NZ; j++) { push(g, 'wood', [-0.5, 0.5, j + 0.5]); push(g, 'wood', [NX + 0.5, 0.5, j + 0.5]); }
  for (let i = -1; i <= NX; i++) push(g, 'wood', [i + 0.5, 0.5, NZ + 0.5]);
  addBlocks(g, world);
  // 네모난 해
  const sunM = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.MeshBasicMaterial({ color: 0xfff4c2, fog: false }));
  scene.add(sunM);
  world.userData.sun = sunM;
  // 납작한 네모 구름(그림 한 장을 하늘에 깔고 천천히 흘린다)
  const cc = document.createElement('canvas'); cc.width = cc.height = 48;
  const cg = cc.getContext('2d');
  for (let x = 0; x < 48; x++) for (let y = 0; y < 48; y++) {
    if (vnoise(x, y, 4) * 0.75 + hash2(x + 9, y + 31) * 0.25 > 0.62) { cg.fillStyle = '#ffffff'; cg.fillRect(x, y, 1, 1); }
  }
  const ct = new THREE.CanvasTexture(cc);
  ct.magFilter = THREE.NearestFilter; ct.minFilter = THREE.NearestFilter;
  ct.wrapS = ct.wrapT = THREE.RepeatWrapping;
  ct.repeat.set(1.6, 1.6);
  const cloud = new THREE.Mesh(new THREE.PlaneGeometry(640, 640).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: ct, transparent: true, opacity: 0.82, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  cloud.position.y = 16;
  scene.add(cloud);
  world.userData.cloud = cloud;
  // 바닥 밑 큰 잔디판(맵 밖이 비어 보이지 않게)
  const under = new THREE.Mesh(new THREE.PlaneGeometry(600, 600).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x5f9e4a }));
  under.position.set(17.5, -1.01, 26);
  world.add(under);
  // 조회대 빛
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.7, depthWrite: false }));
  ring.position.set(BEACON.x * S, BEACON_LIFT + 0.03, BEACON.y * S);
  ring.scale.setScalar(BEACON.r * S);
  world.add(ring);
  world.userData.ring = ring;
}

// ---------------------------------------------------------------- 동아리방
const CLUBV = new Map();
function buildClubHouse(p) {
  const old = CLUBV.get(p.id);
  if (old) { scene.remove(old.group); }
  const c = p.club, st = c.stage;
  const n = [2, 3, 4][st - 1], hgt = [2, 2, 3][st - 1];
  const group = new THREE.Group();
  const g = {};
  const wall = st === 3 ? 'brick_red' : 'wood';
  for (let a = 0; a < n; a++) {
    for (let b = 0; b < n; b++) {
      for (let y = 0; y < hgt; y++) {
        let k = wall;
        if (b === n - 1 && y === 0 && a === Math.floor((n - 1) / 2)) k = 'cotton_tan|' + p.color;
        else if (st === 3 && y === 1 && (b === n - 1) && (a === 0 || a === n - 1)) k = 'glass';
        push(g, k, [a - n / 2 + 0.5, y + 0.5, b - n / 2 + 0.5]);
      }
      push(g, 'wood_red', [a - n / 2 + 0.5, hgt + 0.5, b - n / 2 + 0.5]);
    }
  }
  if (st >= 2) for (let a = 1; a < n - 1; a++) for (let b = 1; b < n - 1; b++) push(g, 'wood_red', [a - n / 2 + 0.5, hgt + 1.5, b - n / 2 + 0.5]);
  addBlocks(g, group);
  const icon = voxMesh(D.CLUBS[c.type].item, 1.1);
  if (icon) { icon.position.set(0, hgt + (st >= 2 ? 3 : 2), 0); group.add(icon); }
  group.position.set(c.x * S, 0, c.y * S);
  scene.add(group);
  CLUBV.set(p.id, { group, stage: st, icon, h: hgt + (st >= 2 ? 2 : 1) });
}

// ---------------------------------------------------------------- 유닛 모습
const VIS = new Map();
const SHADOW_GEO = new THREE.CircleGeometry(0.5, 20).rotateX(-Math.PI / 2);
const SHADOW_MAT = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false });
const RING_GEO = new THREE.RingGeometry(0.4, 0.5, 28).rotateX(-Math.PI / 2);
const RMAT = {};
function ringMat(c, add) {
  const k = c + (add ? '+' : '');
  if (!RMAT[k]) RMAT[k] = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: add ? 0.55 : 0.9, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending });
  return RMAT[k];
}
const onBeacon = (x, y) => Math.abs(x - BEACON.x) <= 60 && Math.abs(y - BEACON.y) <= 60;
function unitHeight(u) { return u.r * 2.7 * S; }
function makeVis(u) {
  const root = new THREE.Group();
  const v = { u, root, av: null, item: null, hat: null, prop: null, veh: null, aura: null, dying: false, dieT: 0, h: unitHeight(u), yaw: u.yaw || 0, lift: 0 };
  const shadow = new THREE.Mesh(SHADOW_GEO, SHADOW_MAT);
  shadow.position.y = 0.02;
  shadow.scale.setScalar(u.r * S * 2.1);
  root.add(shadow);
  const tier = u.def.tier;
  if (u.kind === 'main' && (tier === 'hero' || tier === 'boncae' || tier === 'legend')) {
    const a = new THREE.Mesh(RING_GEO, ringMat(D.TIERS[tier].color, true));
    a.position.y = 0.04;
    a.scale.setScalar(u.r * S * 3.4);
    root.add(a);
    v.aura = a;
  }
  if (u.def.prop) {
    const m = voxMesh(u.def.prop, 2.6);
    if (m) { m.position.y = 1.3; root.add(m); v.prop = m; }
    v.h = 2.6;
  } else {
    const av = makeAvatar(u.def.body || 'a');
    const C0 = av.C, sc = v.h / C0.h;
    av.obj.scale.setScalar(sc);
    av.obj.position.y = -C0.minY * sc;
    root.add(av.obj);
    v.av = av;
    if (u.def.item) {
      const both = !!u.def.both;
      const m = voxMesh(u.def.item, C0.h * (both ? 0.5 : 0.4));
      if (m) {
        if (both) { m.position.set(0, C0.minY + C0.h * 0.5, C0.chest.z + 0.1); av.obj.add(m); }
        else {
          const arm = av.obj.getObjectByName('arm-right');
          if (arm) { m.position.copy(C0.hand); arm.add(m); } else { m.position.set(-0.3, C0.h * 0.4, 0.2); av.obj.add(m); }
        }
        v.item = m;
      }
    }
    if (u.def.hat) {
      const head = av.obj.getObjectByName('head');
      const m = voxMesh(u.def.hat, C0.h * 0.32);
      if (m && head) { m.position.set(0, C0.headTop + C0.h * 0.12, 0); head.add(m); v.hat = m; }
    }
    if (u.def.vehicle) {
      const m = voxMesh(u.def.vehicle, v.h * 1.7);
      if (m) { m.position.set(0, v.h * 0.62, 0); root.add(m); v.veh = m; }
      av.obj.position.y += v.h * 0.55;
      av.obj.scale.multiplyScalar(0.7);
    }
    v.sc = av.obj.scale.x;
    animUpdate(av, 'idle', 1, 0);
  }
  scene.add(root);
  VIS.set(u.id, v);
  return v;
}
function disposeVis(v, keepMats) {
  scene.remove(v.root);
  if (v.av) { v.av.mixer.stopAllAction(); if (!keepMats) v.av.mats.forEach((m) => m.dispose()); }
}
function clearVis() {
  VIS.forEach(disposeVis); VIS.clear();
  SHOTV.forEach((m) => scene.remove(m)); SHOTV.clear();
  TELV.forEach((o) => { scene.remove(o.g); o.mats.forEach((m) => m.dispose()); }); TELV.clear();
  FXV.forEach((m) => { scene.remove(m); if (m.material && m.material !== VOX_MAT) m.material.dispose(); }); FXV.clear();
  CLUBV.forEach((c) => scene.remove(c.group)); CLUBV.clear();
  DEBRIS.forEach((d) => { d.parts.forEach((p) => scene.remove(p.m)); d.mats.forEach((m) => m.dispose()); });
  DEBRIS.length = 0;
}
function lerpAngle(a, b, k) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * k;
}
function updateVis(v, dt) {
  const u = v.u;
  if (u.dead) {
    if (!v.dying) {
      v.dying = true; v.dieT = 0;
      if (v.av && u.died && !u.vanish) {
        if (breakApart(v)) { disposeVis(v, true); VIS.delete(u.id); return; }
        animShot(v.av, 'die', 1.3);
      } else v.dieT = 1.0;
    }
    v.dieT += dt;
    if (v.av) { animUpdate(v.av, 'idle', 1, dt); for (const m of v.av.mats) if (m.emissive) m.emissiveIntensity = 0.55; }
    if (v.dieT > 0.85) v.root.position.y = v.lift - (v.dieT - 0.85) * 2.2;
    if (v.dieT > 1.35) { disposeVis(v); VIS.delete(u.id); }
    return;
  }
  const lift = onBeacon(u.x, u.y) ? BEACON_LIFT : 0;
  v.lift += (lift - v.lift) * Math.min(1, dt * 12);
  const hk = u.hitT != null ? Math.max(0, 1 - (G.t - u.hitT) / 0.3) : 0;
  v.root.position.set(u.x * S, v.lift + Math.sin(hk * Math.PI) * 0.22, u.y * S);
  if (v.aura) { const k = 0.85 + Math.sin(G.t * 4) * 0.15; v.aura.scale.setScalar(u.r * S * 3.4 * k); }
  if (v.prop) { faceCam(v.prop, 0.35); return; }
  const av = v.av;
  if (!av) return;
  u.aimT = Math.max(0, (u.aimT || 0) - dt);
  const want = u.aimT > 0 ? u.aimYaw : u.yaw;
  v.yaw = lerpAngle(v.yaw, want, Math.min(1, dt * 14));
  av.obj.rotation.order = 'YXZ';
  av.obj.rotation.y = v.yaw;
  av.obj.rotation.x = -hk * 0.35;
  av.obj.rotation.z = u.st.stun > 0 ? Math.sin(G.t * 22) * 0.18 : 0;
  const sq = u.hitT != null ? Math.max(0, 1 - (G.t - u.hitT) / 0.16) : 0;
  if (v.sc) av.obj.scale.set(v.sc * (1 + sq * 0.14), v.sc * (1 - sq * 0.2), v.sc * (1 + sq * 0.14));
  let base = 'idle', spd = 1;
  const f = u.def.spd * (u.st.slow > 0 ? 0.5 : 1);
  if (u.def.vehicle) base = 'drive';
  else if (u.st.sleep > 0) base = 'sit';
  else if (u.dash) { base = 'sprint'; spd = 1.7; }
  else if (u.moving) {
    if (u.def.run || f >= 200) { base = 'sprint'; spd = clamp(f / 230, 0.8, 1.4); }
    else { base = 'walk'; spd = clamp(f / 130, 0.6, 1.5); }
  } else if (u.def.item) base = u.def.both ? 'holding-both' : 'holding-right';
  if (u.fire) {
    if (!(u.st.sleep > 0)) animShot(av, u.fire, u.fire === 'holding-right-shoot' ? 1.5 : 1.7);
    u.fire = null;
  }
  animUpdate(av, base, spd, dt);
  const fl = u.hitT != null ? Math.max(0, 1 - (G.t - u.hitT) / 0.35) * 0.75 : 0;
  for (const m of av.mats) if (m.emissive) m.emissiveIntensity = fl;
  if (v.item) faceCam(v.item, u.face < 0 ? -0.5 : 0.5);
  if (v.hat) faceCam(v.hat, 0.3);
  if (v.veh) { faceCam(v.veh, 0.25); v.veh.scale.x = Math.abs(v.veh.scale.x) * (u.face > 0 ? -1 : 1); }
}

// 로블록스처럼: 쓰러지면 머리, 몸통, 팔, 다리가 떨어져 때린 반대쪽으로 날아간다
const DEBRIS = [];
const PART_NAMES = ['head', 'arm-left', 'arm-right', 'leg-left', 'leg-right', 'torso'];
function breakApart(v) {
  const av = v.av, u = v.u;
  const parts = PART_NAMES.map((n) => av.obj.getObjectByName(n)).filter(Boolean);
  if (parts.length < 4) return false;
  av.mixer.stopAllAction();
  v.root.updateMatrixWorld(true);
  const kd = hyp(u.kdx || 0, u.kdy || 0);
  const dx = kd ? u.kdx / kd : 0, dz = kd ? u.kdy / kd : 0;
  const pw = u.kpow || 1;
  const near = camera.position.distanceTo(v.root.position) < 18;
  const d = { parts: [], mats: av.mats, t: 0, near, g0: v.lift };
  for (const p of parts) scene.attach(p);
  for (const p of parts) {
    const mesh = p.isMesh ? p : p.children.find((c) => c.isMesh);
    const geo = mesh && mesh.geometry;
    if (geo && !geo.boundingSphere) geo.computeBoundingSphere();
    const bs = geo && geo.boundingSphere;
    const a = Math.random() * 6.283, sp = rnd(0.6, 2.2);
    d.parts.push({ m: p, c: bs ? bs.center.clone() : new THREE.Vector3(), r: (bs ? bs.radius : 0.3) * p.scale.y, s0: p.scale.clone(),
      vx: dx * 3.4 * pw + Math.cos(a) * sp, vz: dz * 3.4 * pw + Math.sin(a) * sp, vy: rnd(2.6, 5) * (0.8 + pw * 0.25),
      wx: rnd(-10, 10), wy: rnd(-6, 6), wz: rnd(-10, 10) });
  }
  for (const m of av.mats) if (m.emissive) m.emissiveIntensity = 0.75;
  DEBRIS.push(d);
  if (near) SFX.shatter();
  return true;
}
function updateDebris(dt) {
  if (!DEBRIS.length || dt <= 0) return;
  for (let i = DEBRIS.length - 1; i >= 0; i--) {
    const d = DEBRIS[i];
    d.t += dt;
    const fl = Math.max(0, 0.75 - d.t * 1.5);
    for (const m of d.mats) if (m.emissive) m.emissiveIntensity = fl;
    for (const p of d.parts) {
      const o = p.m;
      p.vy -= 18 * dt;
      o.position.x += p.vx * dt; o.position.y += p.vy * dt; o.position.z += p.vz * dt;
      o.rotation.x += p.wx * dt; o.rotation.y += p.wy * dt; o.rotation.z += p.wz * dt;
      o.updateMatrix();
      _v.copy(p.c).applyMatrix4(o.matrix);
      const floor = d.g0 + p.r * 0.5;
      if (_v.y < floor) {
        o.position.y += floor - _v.y;
        if (p.vy < -1.5 && d.near) SFX.clack(Math.min(1, -p.vy / 8));
        if (p.vy < 0) p.vy = -p.vy * 0.32;
        p.vx *= 0.55; p.vz *= 0.55; p.wx *= 0.5; p.wy *= 0.5; p.wz *= 0.5;
      }
      if (d.t > 1.45) o.scale.copy(p.s0).multiplyScalar(Math.max(0.001, 1 - (d.t - 1.45) / 0.35));
    }
    if (d.t > 1.8) {
      for (const p of d.parts) scene.remove(p.m);
      d.mats.forEach((m) => m.dispose());
      DEBRIS.splice(i, 1);
    }
  }
}

// ---------------------------------------------------------------- 투사체, 바닥 표시, 효과
const SHOTV = new Map();
const SMAT = {};
function shotMat(c) { if (!SMAT[c]) SMAT[c] = new THREE.MeshBasicMaterial({ color: c }); return SMAT[c]; }
function updateShotsVis() {
  const seen = new Set();
  for (const s of G.shots) {
    let m = SHOTV.get(s);
    if (!m) {
      m = s.e ? voxMesh(s.e, Math.max(0.5, s.r * 2.6 * S)) : null;
      if (!m) { m = new THREE.Mesh(BOX, shotMat(s.color)); m.scale.setScalar(Math.max(0.16, s.r * S * 1.5)); m.userData.cube = true; }
      scene.add(m);
      SHOTV.set(s, m);
    }
    const h = s.src ? Math.min(2.2, unitHeight(s.src) * 0.55) : 0.7;
    m.position.set(s.x * S, h + (onBeacon(s.x, s.y) ? BEACON_LIFT : 0), s.y * S);
    if (m.userData.cube) m.rotation.set(s.rot, s.rot * 0.7, 0);
    else { m.quaternion.copy(camera.quaternion); _q2.setFromEuler(_e.set(0, 0, -s.rot)); m.quaternion.multiply(_q2); }
    seen.add(s);
  }
  SHOTV.forEach((m, s) => { if (!seen.has(s)) { scene.remove(m); SHOTV.delete(s); } });
}

const TELV = new Map();
const CIRC_GEO = new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2);
const RLINE_GEO = new THREE.RingGeometry(0.94, 1, 48).rotateX(-Math.PI / 2);
const PLANE_GEO = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
function telMats(color) {
  const mk = (o) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: o, depthWrite: false });
  return [mk(0.2), mk(0.35), mk(0.9)];
}
function updateTelsVis() {
  const seen = new Set();
  for (const T of G.tels) {
    let o = TELV.get(T);
    if (!o) {
      const g = new THREE.Group(), mats = telMats(T.color);
      if (T.kind === 'line') {
        const fill = new THREE.Mesh(PLANE_GEO, mats[0]), inner = new THREE.Mesh(PLANE_GEO, mats[1]);
        g.add(fill); g.add(inner);
        o = { g, mats, fill, inner };
      } else {
        const fill = new THREE.Mesh(CIRC_GEO, mats[0]), inner = new THREE.Mesh(CIRC_GEO, mats[1]), edge = new THREE.Mesh(RLINE_GEO, mats[2]);
        g.add(fill); g.add(inner); g.add(edge);
        o = { g, mats, fill, inner, edge };
      }
      scene.add(g);
      TELV.set(T, o);
    }
    const prog = clamp(T.t / T.delay, 0, 1);
    o.mats[0].opacity = 0.16 + 0.2 * prog;
    o.mats[1].opacity = 0.3 + 0.3 * prog;
    if (T.kind === 'line') {
      const dx = T.x2 - T.x, dy = T.y2 - T.y, L = hyp(dx, dy) || 1, a = Math.atan2(dy, dx);
      o.g.position.set(T.x * S, 0.05 + (onBeacon(T.x, T.y) ? BEACON_LIFT : 0), T.y * S);
      o.g.rotation.y = -a;
      o.fill.scale.set(L * S, 1, T.w * S); o.fill.position.set(L * S / 2, 0, 0);
      o.inner.scale.set(L * S * prog, 1, T.w * S); o.inner.position.set(L * S * prog / 2, 0.005, 0);
    } else {
      o.g.position.set(T.x * S, 0.05 + (onBeacon(T.x, T.y) ? BEACON_LIFT : 0), T.y * S);
      o.fill.scale.setScalar(T.r * S);
      o.inner.scale.setScalar(Math.max(0.001, T.r * S * prog)); o.inner.position.y = 0.005;
      o.edge.scale.setScalar(T.r * S); o.edge.position.y = 0.01;
    }
    seen.add(T);
  }
  TELV.forEach((o, T) => { if (!seen.has(T)) { scene.remove(o.g); o.mats.forEach((m) => m.dispose()); TELV.delete(T); } });
}

const FXV = new Map();
// 가운데가 두껍고 끝이 가는 반달
const SLASH_GEO = (() => {
  const N = 20, pos = [], idx = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, th = -1.2 + 2.4 * t, w = 0.42 * Math.sin(Math.PI * t);
    pos.push(Math.cos(th), 0, -Math.sin(th), Math.cos(th) * (1 - w), 0, -Math.sin(th) * (1 - w));
    if (i < N) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
})();
const IMP_GEO = new THREE.PlaneGeometry(1, 1);
let IMP_TEX = null;
function impTex() {
  if (IMP_TEX) return IMP_TEX;
  const c = document.createElement('canvas'); c.width = c.height = 16;
  const g = c.getContext('2d'); g.fillStyle = '#ffffff';
  g.fillRect(7, 0, 2, 16); g.fillRect(0, 7, 16, 2); g.fillRect(5, 5, 6, 6);
  [[3, 3], [12, 3], [3, 12], [12, 12], [4, 4], [11, 4], [4, 11], [11, 11]].forEach(([x, y]) => g.fillRect(x, y, 1, 1));
  IMP_TEX = new THREE.CanvasTexture(c);
  IMP_TEX.magFilter = THREE.NearestFilter; IMP_TEX.minFilter = THREE.NearestFilter; IMP_TEX.generateMipmaps = false;
  return IMP_TEX;
}
const PCOUNT = 500;
const particles = new THREE.InstancedMesh(BOX, new THREE.MeshLambertMaterial({ color: 0xffffff }), PCOUNT);
particles.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
particles.count = 0;
particles.frustumCulled = false;
scene.add(particles);
const _c = new THREE.Color();
function updateFxVis() {
  let n = 0;
  const cube = (x, h, z, s, color) => {
    if (n >= PCOUNT || s <= 0.005) return;
    _o.position.set(x, h, z); _o.scale.setScalar(s); _o.rotation.set(0, 0, 0); _o.updateMatrix();
    particles.setMatrixAt(n, _o.matrix); particles.setColorAt(n, _c.set(color)); n++;
  };
  const seen = new Set();
  for (const f of G.fx) {
    const k = f.t / f.T;
    const lift = onBeacon(f.x, f.y) ? BEACON_LIFT : 0;
    if (f.k === 'bit') cube(f.x * S, lift + 0.3 + Math.sin(k * Math.PI) * 0.9, f.y * S, 0.16 * (1 - k * 0.6), f.color);
    else if (f.k === 'spark') { for (let i = 0; i < 3; i++) cube(f.x * S + Math.cos(i * 2.1) * 0.15 * (1 + k * 2), lift + 0.8 + Math.sin(i * 2.1) * 0.15, f.y * S, 0.12 * (1 - k), f.color); }
    else if (f.k === 'poof') { for (let i = 0; i < 7; i++) { const a = i * 0.9; cube(f.x * S + Math.cos(a) * f.r * S * (0.5 + k), lift + 0.3 + k * 0.8 + (i % 2) * 0.2, f.y * S + Math.sin(a) * f.r * S * (0.5 + k), 0.24 * (1 - k), '#ffffff'); } }
    else if (f.k === 'dust') cube(f.x * S, lift + 0.15 + k * 0.5, f.y * S, 0.2 * (1 - k), '#d9c7a0');
    else if (f.k === 'hb') cube(f.x * S, lift + f.h, f.y * S, f.s * (1 - k * 0.5), f.color);
    else if (f.k === 'smoke') {
      if (f.t < 0.75) continue;
      const kk = (f.t - 0.75) / (f.T - 0.75);
      for (let i = 0; i < 10; i++) { const a = i * 0.63; const rr2 = f.r * S * (0.3 + kk * 0.9) * (0.6 + (i % 3) * 0.2); cube(f.x * S + Math.cos(a) * rr2, lift + 0.2 + kk * 1.4 + (i % 4) * 0.18, f.y * S + Math.sin(a) * rr2, 0.22 * (1 - kk), i % 2 ? '#e8e8e8' : '#bdbdbd'); }
    }
    else if (f.k === 'orb') { const pl = 0.13 + Math.sin(f.t * 18) * 0.03; cube(f.x * S, lift + f.h, f.y * S, pl, Math.sin(f.t * 12) > 0 ? '#ffe14d' : '#c8ff5a'); }
    else if (f.k === 'slash' || f.k === 'imp') {
      let m = FXV.get(f);
      if (!m) {
        m = new THREE.Mesh(f.k === 'slash' ? SLASH_GEO : IMP_GEO, new THREE.MeshBasicMaterial({ color: f.color, map: f.k === 'imp' ? impTex() : null,
          transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
        m.rotation.order = 'YXZ';
        scene.add(m);
        FXV.set(f, m);
      }
      m.position.set(f.x * S, lift + f.h, f.y * S);
      if (f.k === 'slash') {
        m.rotation.set(f.tilt, -f.a + (k - 0.5) * 0.9 * f.dir, 0);
        m.scale.setScalar(f.r * S * (0.8 + 0.3 * Math.min(1, k * 2)));
        m.material.opacity = (f.big ? 1 : 0.85) * (1 - k * k);
      } else {
        m.quaternion.copy(camera.quaternion);
        m.rotateZ(f.rot);
        m.scale.setScalar(f.s * (0.35 + 0.65 * Math.min(1, k * 3)));
        m.material.opacity = 1 - k;
      }
      seen.add(f);
    }
    else if (f.k === 'ring' || f.k === 'flashc' || f.k === 'drop') {
      let m = FXV.get(f);
      if (!m) {
        if (f.k === 'drop') m = voxMesh(f.e, 1.4);
        else m = new THREE.Mesh(f.k === 'ring' ? RLINE_GEO : CIRC_GEO, new THREE.MeshBasicMaterial({ color: f.k === 'ring' ? f.color : '#ffffff', transparent: true, depthWrite: false }));
        if (!m) continue;
        scene.add(m);
        FXV.set(f, m);
      }
      if (f.k === 'ring') { m.position.set(f.x * S, lift + 0.08, f.y * S); m.scale.setScalar(f.r * S * (0.4 + 0.6 * k)); m.material.opacity = 1 - k; }
      else if (f.k === 'flashc') { m.position.set(f.x * S, lift + 0.07, f.y * S); m.scale.setScalar(f.r * S); m.material.opacity = 0.45 * (1 - k); }
      else { m.position.set(f.x * S, lift + 0.5 + 4 * (1 - Math.min(1, k * 3)), f.y * S); faceCam(m, 0.6); }
      seen.add(f);
    }
  }
  particles.count = n;
  particles.instanceMatrix.needsUpdate = true;
  if (particles.instanceColor) particles.instanceColor.needsUpdate = true;
  FXV.forEach((m, f) => { if (!seen.has(f)) { scene.remove(m); if (m.material && m.material !== VOX_MAT) m.material.dispose(); FXV.delete(f); } });
}

// ---------------------------------------------------------------- 손맛 겹판: 날 때린 쪽 표시, 연타 수
const _cr = new THREE.Vector3(), _cf = new THREE.Vector3();
function drawFeelOverlay() {
  const me = G.me && G.me.state === 'alive' && !G.me.bot ? G.me.unit : null;
  const L = G.hurtDirs;
  if (!me) { if (L) L.length = 0; return; }
  if (L && L.length) {
    _cr.setFromMatrixColumn(camera.matrixWorld, 0);
    camera.getWorldDirection(_cf);
    let fx = _cf.x, fz = _cf.z, fl = Math.hypot(fx, fz);
    if (fl < 0.01) { fx = -_cr.z; fz = _cr.x; fl = Math.hypot(fx, fz) || 1; }
    fx /= fl; fz /= fl;
    const rl = Math.hypot(_cr.x, _cr.z) || 1, rx = _cr.x / rl, rz = _cr.z / rl;
    const R = Math.min(SW, SH) * 0.2 + 46, cx = SW / 2, cy = SH / 2;
    octx.lineCap = 'butt';
    for (let i = L.length - 1; i >= 0; i--) {
      const h = L[i], age = G.t - h.t0;
      if (age > 1.1) { L.splice(i, 1); continue; }
      if (h.u && !h.u.dead) { h.x = h.u.x; h.y = h.u.y; }
      const dx = h.x - me.x, dy = h.y - me.y;
      const th = Math.atan2(dx * rx + dy * rz, dx * fx + dy * fz) - Math.PI / 2;
      const al = 0.9 * clamp(1 - age / 1.1, 0, 1);
      octx.strokeStyle = `rgba(0,0,0,${al * 0.5})`; octx.lineWidth = 14;
      octx.beginPath(); octx.arc(cx, cy, R, th - 0.34, th + 0.34); octx.stroke();
      octx.strokeStyle = `rgba(255,40,40,${al})`; octx.lineWidth = 9;
      octx.beginPath(); octx.arc(cx, cy, R, th - 0.32, th + 0.32); octx.stroke();
      const tx = cx + Math.cos(th) * (R + 16), ty = cy + Math.sin(th) * (R + 16);
      octx.fillStyle = `rgba(255,40,40,${al})`;
      octx.beginPath();
      octx.moveTo(tx + Math.cos(th) * 10, ty + Math.sin(th) * 10);
      octx.lineTo(tx + Math.cos(th + 1.9) * 8, ty + Math.sin(th + 1.9) * 8);
      octx.lineTo(tx + Math.cos(th - 1.9) * 8, ty + Math.sin(th - 1.9) * 8);
      octx.closePath(); octx.fill();
    }
  }
  const cb = G.combo;
  if (cb && cb.n >= 2 && G.t - cb.t < 1.2) {
    const cx0 = SW / 2 + 54, cy0 = SH / 2 + 30;
    const age = G.t - cb.t, pk = age < 0.1 ? 1.5 - age * 5 : 1;
    const col = cb.n >= 8 ? '#ff5a36' : cb.n >= 5 ? '#ffb02e' : cb.n >= 3 ? '#ffff55' : '#ffffff';
    octx.globalAlpha = clamp(1 - (age - 0.8) / 0.4, 0, 1);
    label(cb.n + '연타', cx0, cy0, Math.round((16 + Math.min(10, cb.n)) * pk), col);
    octx.globalAlpha = 1;
  }
}

// ---------------------------------------------------------------- 글자(2D 겹판)
const FONT = 'G11, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
function proj(x, y, h) {
  _v2.set(x * S, h, y * S);
  const d = _v2.distanceTo(camera.position);
  _v2.project(camera);
  return { x: (_v2.x + 1) / 2 * SW, y: (1 - _v2.y) / 2 * SH, ok: _v2.z < 1 && _v2.z > -1 && d < 50, d };
}
// 멀수록 글자를 작게
const fsz = (d, base) => Math.round(clamp(base * 10 / Math.max(3, d), base * 0.6, base * 1.3));
// 마크 이름표처럼: 반투명 검은 띠 위에 그림자 진 글자, 색 여러 개
function tag(parts, x, y, size) {
  octx.font = `700 ${size}px ${FONT}`;
  octx.textBaseline = 'middle'; octx.textAlign = 'left';
  const ws = parts.map((p) => octx.measureText(p[0]).width);
  const tw = ws.reduce((a, b) => a + b, 0), pad = Math.round(size * 0.35);
  octx.fillStyle = 'rgba(0,0,0,0.38)';
  octx.fillRect(Math.round(x - tw / 2 - pad), Math.round(y - size * 0.7), Math.round(tw + pad * 2), Math.round(size * 1.4));
  let cx = x - tw / 2;
  const sh = Math.max(1, Math.round(size / 10));
  parts.forEach((p, i) => {
    octx.fillStyle = 'rgba(0,0,0,0.55)'; octx.fillText(p[0], cx + sh, y + sh);
    octx.fillStyle = p[1]; octx.fillText(p[0], cx, y);
    cx += ws[i];
  });
  octx.textAlign = 'center';
  return tw;
}
function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
  g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
  g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath();
}
function label(text, x, y, size, color, bg, bold) {
  octx.font = `${bold === false ? 400 : 700} ${size}px ${FONT}`;
  octx.textAlign = 'center'; octx.textBaseline = 'middle';
  if (bg) {
    const w = octx.measureText(text).width + size * 0.8;
    octx.fillStyle = bg; octx.fillRect(Math.round(x - w / 2), Math.round(y - size * 0.72), Math.round(w), Math.round(size * 1.44));
  }
  octx.lineWidth = Math.max(2, size / 5); octx.strokeStyle = 'rgba(0,0,0,0.7)';
  octx.strokeText(text, x, y);
  octx.fillStyle = color; octx.fillText(text, x, y);
}
function icon(code, x, y, size) {
  const im = ICON[code];
  if (im) octx.drawImage(im, x - size / 2, y - size / 2, size, size);
}
function drawOverlay() {
  octx.setTransform(DPR, 0, 0, DPR, 0, 0);
  octx.clearRect(0, 0, SW, SH);
  const nem = nemesisOf(G.me);
  // 학교 이름, 조회대
  let q = proj(W / 2, 3.2 * 40, 4.4);
  if (q.ok) label('중앙초등학교', q.x, q.y, fsz(q.d, 18), '#fff8e1', 'rgba(60,30,10,0.6)');
  q = proj(BEACON.x, BEACON.y + 80, 0.4);
  if (q.ok) label('조회대', q.x, q.y, fsz(q.d, 13), '#fff3b0', 'rgba(0,0,0,0.45)');
  // 사물함
  G.players.forEach((p, i) => {
    const L = p.locker, left = L.x < W / 2, lv = LOCKV[i];
    if (lv && lv.m) {
      if (p.state === 'drawing') {
        lv.m.position.x = lv.x + Math.sin(G.t * 45) * 0.06;
        lv.m.position.y = 3.65 + Math.abs(Math.sin(G.t * 12)) * 0.15;
      } else { lv.m.position.x = lv.x; lv.m.position.y = 3.65; }
      faceCam(lv.m, left ? 0.4 : -0.4);
    }
    const a = proj(left ? 40 : W - 40, L.y, 4.6);
    if (!a.ok) return;
    const ls = fsz(a.d, 13);
    tag([[`${i + 1}번 ${p.id === 0 ? p.name + '(나)' : p.name}`, p.color]], a.x, a.y, ls);
    if (p.id === nem) icon(D.FX.angry, a.x, a.y - ls * 1.6, ls * 1.6);
    if (p.state === 'drawing') {
      const b = proj(L.x + (left ? 62 : -62), L.y, 1.6);
      if (!b.ok) return;
      const bs = fsz(b.d, 22);
      if (!p.revealed) label('?', b.x, b.y + Math.sin(G.t * 10) * 3, bs, '#ffffff', p.color);
      else {
        const d = p.drawDef, T = D.TIERS[d.tier] || D.TIERS.common;
        const pulse = 1 + Math.sin(G.t * 18) * 0.06;
        if (d.item) icon(d.item, b.x, b.y - bs * 1.1, bs * 1.4 * pulse);
        tag([[d.name, T.color === '#9aa7b2' ? '#eef3f6' : T.color]], b.x, b.y + 4, Math.round(bs * 0.6));
      }
    }
  });
  // 동아리방
  G.players.forEach((p) => {
    if (!p.club) return;
    const cvh = CLUBV.get(p.id);
    const a = proj(p.club.x, p.club.y, (cvh ? cvh.h : 3) + 1.6);
    if (a.ok) tag([[`${D.CLUBS[p.club.type].name} ${p.club.stage}단계`, p.color]], a.x, a.y, fsz(a.d, 12));
  });
  // 바닥 표시 아이콘
  for (const T of G.tels) {
    if (!T.icon && T.followT == null) continue;
    const a = proj(T.x, T.y, 1.9);
    if (!a.ok) continue;
    const ts = fsz(a.d, 24);
    if (T.icon) icon(T.icon, a.x, a.y - 8, ts);
    if (T.followT != null && T.t >= T.followT) label('!', a.x, a.y + ts * 0.7, ts, '#ffffff', 'rgba(220,40,40,0.8)');
  }
  // 유닛 이름표(내 것은 안 보임), 체력 숫자
  const list = G.units.filter((u) => !u.dead);
  for (const u of list) {
    if (u.kind === 'main' && u.pid === 0 && !G.me.bot) continue;
    const v = VIS.get(u.id);
    const top = (v ? v.h : unitHeight(u)) + (v ? v.lift : 0);
    const a = proj(u.x, u.y, top + 0.3);
    if (!a.ok || a.x < -80 || a.x > SW + 80 || a.y < -40 || a.y > SH + 40) continue;
    const p = G.players[u.pid];
    const sz = fsz(a.d, 14);
    let sy = a.y;
    if (u.kind === 'main') {
      const T = D.TIERS[u.def.tier] || D.TIERS.common;
      const nm = u.def.tier === 'boncae' ? '본캐' : u.def.name;
      const tw = tag([[p.name + ' ', p.color], [nm, T.color === '#9aa7b2' ? '#e8eef2' : T.color]], a.x, a.y, sz);
      if (u.pid === nem) icon(D.FX.angry, a.x + tw / 2 + sz * 1.1, a.y, sz * 1.3);
      label('♥ ' + Math.ceil(u.hp), a.x, a.y + sz * 1.3, Math.max(8, sz - 3), '#ff5a5a');
      sy = a.y - sz * 1.4;
    } else if (u.hp < u.maxHp || u.kind === 'flag') {
      label('♥ ' + Math.ceil(u.hp), a.x, a.y, Math.max(8, sz - 4), p.color);
      sy = a.y - sz;
    }
    const is = sz * 1.4;
    if (u.st.stun > 0) { icon(D.FX.stun, a.x, sy, is); sy -= is * 0.9; }
    if (u.st.sleep > 0) { icon(D.FX.zzz, a.x + sz, sy - Math.sin(G.t * 3) * 3, is); sy -= is * 0.9; }
    if (u.st.root > 0) { tag([['시험 중', '#aab8ff']], a.x, sy, Math.max(8, sz - 2)); sy -= sz * 1.3; }
    if (u.st.mark > 0) { tag([['떠든 사람', '#ff6b6b']], a.x, sy, Math.max(8, sz - 2)); sy -= sz * 1.3; }
    if (u.shout) {
      const al = u.shout.t < 1.1 ? 1 : 1 - (u.shout.t - 1.1) / 0.3;
      octx.globalAlpha = clamp(al, 0, 1);
      tag([[u.shout.text, '#ffff55']], a.x, sy - sz * 0.6 - Math.min(8, u.shout.t * 24), Math.max(9, sz - 1));
      octx.globalAlpha = 1;
    }
  }
  // 숫자
  for (const s of G.texts) {
    const a = proj(s.x, s.y, 1.5);
    if (!a.ok || a.d > 28) continue;
    octx.globalAlpha = clamp(1 - (s.t / s.T - 0.6) / 0.4, 0, 1);
    const pk = s.pop && s.t < 0.14 ? 1.7 - s.t / 0.14 * 0.7 : 1;
    label(s.text, a.x, a.y, Math.round(fsz(a.d, Math.round(s.size * 0.7)) * pk), s.color);
  }
  octx.globalAlpha = 1;
  drawFeelOverlay();
  drawBoss();
}
// 본캐와 전설의 졸업생은 화면 위 보스 막대로 알린다(작은 화살표가 그쪽을 가리킨다)
function drawBoss() {
  const bs = G.units.filter((u) => !u.dead && u.kind !== 'member' && (u.def.tier === 'boncae' || u.def.tier === 'legend')).slice(0, 2);
  let y = 22;
  for (const u of bs) {
    const p = G.players[u.pid], T = D.TIERS[u.def.tier];
    const w = Math.round(Math.min(SW * 0.56, 320)), x = Math.round((SW - w) / 2);
    const mine = u.pid === 0 && !G.me.bot;
    label(`${mine ? '내' : p.name + '의'} ${u.def.tier === 'boncae' ? '본캐' : u.def.name}`, SW / 2, y, 13, '#ffffff');
    const by = y + 11;
    octx.fillStyle = 'rgba(30,10,30,0.85)'; octx.fillRect(x - 1, by - 1, w + 2, 7);
    octx.fillStyle = T.color; octx.fillRect(x, by, Math.round(w * clamp(u.hp / u.maxHp, 0, 1)), 5);
    octx.fillStyle = 'rgba(0,0,0,0.35)';
    for (let i = 1; i < 10; i++) octx.fillRect(Math.round(x + w * i / 10), by, 1, 5);
    if (!mine) {
      const rel = angDiff(Math.atan2(u.y - cam.y, u.x - cam.x), camAng());
      octx.save(); octx.translate(x + w + 16, by + 2); octx.rotate(rel);
      octx.fillStyle = T.color; octx.strokeStyle = 'rgba(0,0,0,0.7)'; octx.lineWidth = 2;
      octx.beginPath(); octx.moveTo(0, -8); octx.lineTo(6, 5); octx.lineTo(-6, 5); octx.closePath(); octx.stroke(); octx.fill();
      octx.restore();
    }
    y += 30;
  }
}
const SKIN_IMG = {};
D.SKINS.forEach((b) => { const im = new Image(); im.src = 'skins/' + b + '.png'; SKIN_IMG[b] = im; });

// ---------------------------------------------------------------- 그리기 한 번
function camTarget() {
  const p = G.me;
  if (p.state === 'alive' && p.unit) return p.unit;
  const L = p.locker;
  if (p.state === 'drawing' && p.deathPos && p.drawT > RESPAWN - 1.2) return p.deathPos;
  return { x: L.x + (L.x < W / 2 ? 120 : -120), y: L.y };
}
// 1인칭일 때 오른쪽 아래에 보이는 손의 물건
const hand = new THREE.Group();
hand.position.set(0.42, -0.36, -0.75);
camera.add(hand);
let handCode = null, handMesh = null;
function updateHand() {
  const p = G.me, u = p.unit;
  const show = !!(fpv && u && p.state === 'alive' && !p.bot);
  hand.visible = show;
  if (!show) return;
  const code = u.def.item || u.def.prop || '1f44a';
  if (code !== handCode) {
    if (handMesh) hand.remove(handMesh);
    handMesh = voxMesh(code, 0.42);
    handCode = code;
    if (handMesh) { handMesh.rotation.set(0, -0.5, 0.1); hand.add(handMesh); }
  }
  const sw = u.swing > 0 ? Math.sin((1 - u.swing / 0.14) * Math.PI) : 0;
  hand.rotation.set(-sw * 0.9, sw * 0.3, 0);
  hand.position.y = -0.36 + Math.sin(G.t * (u.moving ? 9 : 2)) * (u.moving ? 0.02 : 0.006);
}
const SUN_DIR = new THREE.Vector3(-6, 14, 9).normalize();
function render3d(dt) {
  const p = G.me;
  const alive = !!(p.state === 'alive' && p.unit);
  const tg = camTarget();
  const k = Math.min(1, dt * 12);
  cam.x += (tg.x - cam.x) * k; cam.y += (tg.y - cam.y) * k;
  const v = alive ? VIS.get(p.unit.id) : null;
  // 시작 화면 뒤 봇 판: 봇이 가는 쪽을 천천히 따라 돈다
  if (alive && p.bot && v) camYaw = lerpAngle(camYaw, Math.PI - v.yaw, Math.min(1, dt * 1.2));
  const h = v ? v.h : 1.8, lift = v ? v.lift : 0;
  const fx = Math.sin(camYaw), fz = -Math.cos(camYaw);
  const px = cam.x * S, pz = cam.y * S, py = lift + h * 0.88;
  const dc = G.deathCam;
  if (!alive && dc && dc.t < 1.35 && !p.bot) {
    // 쓰러진 순간: 내 몸이 흩어지는 걸 옆에서 보고, 날 잡은 쪽을 비춘다
    dc.t += dt;
    const ku = dc.ku && !dc.ku.dead ? dc.ku : null;
    const ax = dc.x * S, az = dc.y * S;
    let dx = ku ? ku.x * S - ax : Math.sin(camYaw), dz = ku ? ku.y * S - az : -Math.cos(camYaw);
    const L0 = Math.hypot(dx, dz) || 1; dx /= L0; dz /= L0;
    const ee = Math.min(1, dc.t / 1.35), side = 3.4 + ee * 1.6;
    const cx = ax - dz * side - dx * 1.6, cz = az + dx * side - dz * 1.6;
    let cy = 2.3 + ee * 1.3;
    if (cz < 4.4) cy = Math.max(cy, 5.0);
    cy = Math.max(cy, groundAt(cx, cz) + 0.6);
    camera.position.set(cx, cy, cz);
    const look = ku ? Math.min(L0, 7) * 0.45 : 1;
    camera.lookAt(ax + dx * look, 0.8, az + dz * look);
  } else if (!alive) {
    // 다시 뽑는 동안: 내 사물함 위 뽑기 기계를 본다
    const L = p.locker, left = L.x < W / 2;
    const lx = left ? 1.0 : 34.0, lz = L.y * S;
    camera.position.set(lx + (left ? 6.5 : -6.5), 4.0, lz + 2.2);
    camera.lookAt(lx, 2.4, lz);
  } else if (fpv && !p.bot) {
    const cp = Math.cos(camPitch);
    camera.position.set(px, py, pz);
    camera.lookAt(px + fx * cp, py - Math.sin(camPitch), pz + fz * cp);
  } else {
    const dist = 2.6 + h * 0.9;
    const cp = Math.cos(camPitch), sp = Math.sin(camPitch);
    let cx = px - fx * dist * cp, cz = pz - fz * dist * cp;
    let cy = py + dist * sp;
    if (cz < 4.4) cy = Math.max(cy, 5.0); // 학교 건물 속으로 안 들어가게(지붕 위로)
    cy = Math.max(cy, groundAt(cx, cz) + 0.6, 0.4);
    camera.position.set(cx, cy, cz);
    camera.lookAt(px + fx * 1.2, py + 0.15, pz + fz * 1.2);
  }
  // 손맛: 흔들림, 맞았을 때 기울기, 때릴 때 시야가 살짝 좁아짐
  const rnow = performance.now();
  const rdt = Math.min(0.05, (rnow - (render3d.last || rnow)) / 1000);
  render3d.last = rnow;
  if (FEEL.shake > 0.002) {
    camera.position.x += (Math.random() - 0.5) * FEEL.shake;
    camera.position.y += (Math.random() - 0.5) * FEEL.shake;
    camera.position.z += (Math.random() - 0.5) * FEEL.shake;
  }
  if (Math.abs(FEEL.roll) > 0.001) camera.rotateZ(FEEL.roll);
  const fov = 70 - FEEL.kick;
  if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
  FEEL.shake *= Math.exp(-rdt * 13);
  FEEL.roll *= Math.exp(-rdt * 8);
  FEEL.kick *= Math.exp(-rdt * 11);
  camera.updateMatrixWorld();
  if (world) {
    if (world.userData.ring) world.userData.ring.material.opacity = 0.45 + Math.sin(G.t * 3) * 0.3;
    const sm = world.userData.sun;
    if (sm) { sm.position.copy(camera.position).addScaledVector(SUN_DIR, 170); sm.lookAt(camera.position); }
    const cl = world.userData.cloud;
    if (cl) {
      cl.position.x = camera.position.x; cl.position.z = camera.position.z;
      const drift = performance.now() / 1000 * 0.6;
      cl.material.map.offset.set((camera.position.x + drift) / 400, -camera.position.z / 400);
    }
  }
  // 동아리방
  G.players.forEach((q) => { if (q.club) { const c = CLUBV.get(q.id); if (!c || c.stage !== q.club.stage) buildClubHouse(q); } });
  CLUBV.forEach((c) => { if (c.icon) { faceCam(c.icon, 0.4); c.icon.position.y = c.h + 1 + Math.sin(G.t * 2) * 0.15; } });
  // 유닛
  for (const u of G.units) if (!u.dead && !VIS.has(u.id)) makeVis(u);
  VIS.forEach((vv) => updateVis(vv, dt));
  if (v) v.root.visible = !(fpv && !p.bot);
  updateHand();
  updateDebris(dt);
  updateShotsVis();
  updateTelsVis();
  updateFxVis();
  renderer.render(scene, camera);
  drawOverlay();
}

// ---------------------------------------------------------------- 판 끝
function checkWin() {
  const w = G.players.find((p) => p.kills >= WIN_KILLS);
  if (!w) return;
  if (demo) { startDemo(); return; }
  G.over = true;
  running = false;
  const secs = (performance.now() - G.startAt) / 1000;
  const rank = G.players.slice().sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);
  const myRank = rank.indexOf(G.me) + 1;
  const me = G.me;
  const best = me.bestTier;
  $('resTitle').innerHTML = w.id === 0 ? '내가 1등!' : `${esc(w.name)} 1등`;
  $('resBody').innerHTML = `<p>나는 ${myRank}등, ${me.kills}킬 ${me.deaths}번 죽음</p>
    ${best ? `<p>제일 좋았던 뽑기: ${itemTag(best)} <b style="color:${(D.TIERS[best.tier] || D.TIERS.common).color}">${esc(best.name)}</b></p>` : ''}
    <ol class="final">${rank.map((q) => `<li class="${q.id === 0 ? 'meRow' : ''}"><i style="background:${q.color}"></i>${esc(q.name)} <b>${q.kills}킬</b></li>`).join('')}</ol>`;
  $('result').style.display = 'flex';
  $('hud').style.display = 'none';
  $('death').style.display = 'none';
  if (locked() && document.exitPointerLock) document.exitPointerLock();
  updateLockHint();
  PT('fightEnd', { result: w.id === 0 ? 'win' : 'lose', seconds: Math.round(secs), cause: w.id === 0 ? '' : w.name + ' 1등',
    summary: `${myRank}등 ${me.kills}킬 ${me.deaths}데스${best ? ', 최고 ' + best.name : ''}` });
  PT('setIdle', true);
}

// 피가 30% 아래면 심장이 뛰고 화면 가장자리가 빨갛게 맥박친다
let hbT = 0, lowOn = false;
function lowHpTick(dt) {
  const u = G.me && G.me.state === 'alive' && !G.me.bot ? G.me.unit : null;
  const r = u ? u.hp / u.maxHp : 1;
  const on = r < 0.3;
  if (on !== lowOn) { lowOn = on; const el = $('lowhp'); if (el) el.className = on ? 'on' : ''; }
  if (on) { hbT -= dt; if (hbT <= 0) { hbT = r < 0.15 ? 0.62 : 0.85; SFX.heart(); } } else hbT = 0;
}

// ---------------------------------------------------------------- 루프
let running = false, ready = false, last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (G && ready) {
    let sdt = dt;
    if (G.freeze > 0) { G.freeze -= dt; sdt = 0; }
    else if (G.slowT > 0) { G.slowT -= dt; sdt = dt * 0.35; }
    if (running && !document.hidden && sdt > 0) {
      updatePlayers(sdt);
      updateUnits(sdt);
      updateShots(sdt);
      updateTels(sdt);
      separate();
      updateClubs(sdt);
      G.units = G.units.filter((u) => !u.dead);
      updateFx(sdt);
      checkWin();
      G.t += sdt;
    }
    render3d(sdt);
    hudT -= dt;
    if (hudT <= 0 && running) { hudT = 0.1; updateHud(); }
    if (running) lowHpTick(dt);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ---------------------------------------------------------------- 시작 화면
// 스킨은 고르지 않는다. 로블록스에서 내 아바타가 정해져 있듯, 처음 온 사람에게 하나를 정해 주고 계속 쓴다.
let mySkin = pick(D.SKINS);
try { const s = localStorage.getItem('gbk:skin'); if (s && D.SKINS.includes(s)) mySkin = s; else localStorage.setItem('gbk:skin', mySkin); } catch (e) { /* ignore */ }
try { const n = localStorage.getItem('gb:name'); if (n) $('nameIn').value = n; } catch (e) { /* ignore */ }
$('oddsBody').innerHTML = ['common', 'normal', 'rare', 'hero'].map((tk) => {
  const T = D.TIERS[tk], pct = { common: '55%', normal: '27%', rare: '12%', hero: '4.57%' }[tk];
  return `<div class="orow"><span class="chip" style="background:${T.color}">${T.name} ${pct}</span>${D.POOL[tk].map((d) => esc(d.name)).join(', ')}</div>`;
}).join('') + `<div class="orow"><span class="chip" style="background:${D.TIERS.boncae.color}">본캐 1/70</span>내 아바타 그대로 크게</div>`;

function start() {
  if (!ready) return;
  const name = ($('nameIn').value || '').trim().slice(0, 6) || '나';
  try { localStorage.setItem('gb:name', name); } catch (e) { /* ignore */ }
  ac();
  demo = false;
  newGame(mySkin, name);
  $('title').style.display = 'none';
  $('result').style.display = 'none';
  $('hud').style.display = 'block';
  clubPickOpen = false; $('clubPick').style.display = 'none';
  running = true;
  last = performance.now();
  PT('setIdle', false);
  PT('fightStart');
  lockMouse();
  updateLockHint();
  $('hint').textContent = TOUCH ? '왼쪽을 끌어 걷고, 오른쪽을 끌어 둘러봐요. 오른쪽을 톡 치면 휘둘러요' : 'WASD 걷기  마우스 둘러보기  클릭 공격  스페이스 스킬  V 시점';
  $('hint').classList.remove('fade');
  setTimeout(() => { $('hint').classList.add('fade'); }, 6000);
}
$('btnStart').addEventListener('click', start);
$('btnAgain').addEventListener('click', start);
$('btnHome').addEventListener('click', () => { $('result').style.display = 'none'; $('title').style.display = 'flex'; startDemo(); });

// 시작 화면 뒤에서는 봇 여덟이 싸우는 판이 돈다(소리, 평가 기록 없음)
function startDemo() {
  demo = true;
  newGame(mySkin, '나');
  G.players[0].bot = true;
  running = true;
  $('hud').style.display = 'none';
  updateLockHint();
}

// ---------------------------------------------------------------- 불러오기
// 하트 그림(Twemoji 하트를 9칸으로 줄여 픽셀 하트로)
function pixelHearts() {
  const im = ICON['2764'];
  if (!im) return;
  const N = 9;
  const mk = (mode) => {
    const c = document.createElement('canvas'); c.width = c.height = N;
    const g2 = c.getContext('2d', { willReadFrequently: true });
    if (mode !== 'f') { g2.drawImage(im, 0, 0, N, N); g2.globalCompositeOperation = 'source-in'; g2.fillStyle = '#3a1414'; g2.fillRect(0, 0, N, N); g2.globalCompositeOperation = 'source-over'; }
    if (mode !== 'e') { g2.save(); if (mode === 'h') { g2.beginPath(); g2.rect(0, 0, Math.ceil(N / 2), N); g2.clip(); } g2.drawImage(im, 0, 0, N, N); g2.restore(); }
    const d = g2.getImageData(0, 0, N, N);
    for (let i = 3; i < d.data.length; i += 4) d.data[i] = d.data[i] > 90 ? 255 : 0;
    g2.putImageData(d, 0, 0);
    return c.toDataURL();
  };
  const st = document.createElement('style');
  st.textContent = `.ht.f{background-image:url(${mk('f')})}.ht.h{background-image:url(${mk('h')})}.ht.e{background-image:url(${mk('e')})}`;
  document.head.appendChild(st);
}
(async () => {
  const btn = $('btnStart');
  const codes = new Set();
  const addC = (c) => { if (c) codes.add(c); };
  Object.values(D.CHARS).forEach((d) => { addC(d.item); addC(d.shotE); addC(d.prop); addC(d.vehicle); addC(d.hat); if (d.skill) addC(d.skill.e); });
  addC(D.BONCAE.hat);
  Object.values(D.CLUBS).forEach((c) => { addC(c.item); addC(c.shotE); });
  Object.values(D.FX).forEach(addC);
  ['2764', '1f44a', '1f3e0', '1fa99'].forEach(addC);
  const jobs = [...D.SKINS.map((b) => () => loadChar(b)), ...[...codes].map((c) => () => loadVox(c))];
  const total = jobs.length + 1;
  let done = 0;
  const tick = () => { done++; btn.textContent = `블록 불러오는 중 ${Math.round(done / total * 100)}%`; };
  btn.disabled = true;
  btn.textContent = '블록 불러오는 중 0%';
  const fontJob = (document.fonts && document.fonts.load ? Promise.all([document.fonts.load('400 11px G11'), document.fonts.load('700 11px G11')]) : Promise.resolve()).catch(() => {}).then(tick);
  try {
    await Promise.all([fontJob, ...jobs.map((j) => j().catch((e) => { console.warn(e); }).then(tick))]);
  } catch (e) { console.warn(e); }
  if (!CH.a) { btn.textContent = '불러오기 실패. 새로고침해 주세요'; return; }
  D.SKINS.forEach((b) => { if (!CH[b]) CH[b] = CH.a; });
  pixelHearts();
  buildWorld();
  ready = true;
  btn.disabled = false;
  btn.textContent = '시작';
  startDemo();
})();
