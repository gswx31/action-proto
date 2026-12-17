/* 1/70 뽑기 난투 (학교편) 웹 시험판. 나 + 봇 7명. 폰(조이스틱, 버튼)과 PC(WASD, 스페이스) 둘 다 된다. */
(() => {
  'use strict';
  const D = window.GB_DATA;
  const cv = document.getElementById('cv');
  const ctx = cv.getContext('2d');
  const $ = (id) => document.getElementById(id);

  // ---------------------------------------------------------------- 맵
  const W = 1400, H = 2100;
  const TOP = 175; // 이 위로는 학교 건물
  const MACHINE = { x: 700, y: 245 };
  const BEACON = { x: 700, y: 1080, r: 72 };
  const LOCKERS = [
    { x: 95, y: 1000 }, { x: 1305, y: 1000 }, { x: 95, y: 620 }, { x: 1305, y: 620 },
    { x: 95, y: 1380 }, { x: 1305, y: 1380 }, { x: 95, y: 1760 }, { x: 1305, y: 1760 },
  ];
  const WIN_KILLS = 20;
  const COLORS = ['#ff4d6d', '#3a86ff', '#ffbe0b', '#9b5de5', '#06d6a0', '#fb5607', '#00b4d8', '#f15bb5'];
  const BOT_NAMES = ['민준', '서연', '지호', '하은', '도윤', '수아', '예준'];
  const GHOST_SPD = 560;
  const DRAW_TIME = 1.1;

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
  PT('init', { slug: 'gacha-brawl', title: '1/70 뽑기 난투' });
  PT('setIdle', true);

  // ---------------------------------------------------------------- 그림
  const IMG = {};
  function img(code) {
    let o = IMG[code];
    if (o) return o;
    o = { ok: false, c: null };
    IMG[code] = o;
    const im = new Image();
    im.onload = () => {
      const c = document.createElement('canvas');
      c.width = c.height = 128;
      c.getContext('2d').drawImage(im, 0, 0, 128, 128);
      o.c = c; o.ok = true;
    };
    im.src = 'img/' + code + '.svg';
    return o;
  }
  Object.values(D.CHARS).forEach((d) => { img(d.e); if (d.shotE) img(d.shotE); if (d.skill && d.skill.e) img(d.skill.e); });
  Object.values(D.CLUBS).forEach((c) => { img(c.e); if (c.shotE) img(c.shotE); });
  D.SKINS.forEach((s) => img(s.e));
  D.CLUB_HOUSE.forEach(img);
  Object.values(D.FX).forEach(img);

  function drawE(code, x, y, size, flip, rot) {
    const o = img(code);
    if (!o.ok) {
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.beginPath(); ctx.arc(x, y, size * 0.4, 0, 6.283); ctx.fill();
      return;
    }
    if (flip || rot) {
      ctx.save(); ctx.translate(x, y);
      if (rot) ctx.rotate(rot);
      if (flip) ctx.scale(-1, 1);
      ctx.drawImage(o.c, -size / 2, -size / 2, size, size);
      ctx.restore();
    } else {
      ctx.drawImage(o.c, x - size / 2, y - size / 2, size, size);
    }
  }
  const imgTag = (code, cls) => `<img class="${cls || 'ei'}" src="img/${code}.svg" alt="">`;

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
  const SFX = {
    hit() { const n = performance.now(); if (n - lastHitSfx < 60) return; lastHitSfx = n; tone(180 + Math.random() * 60, 0.05, 'square', 0.03); },
    kill() { tone(660, 0.07, 'square', 0.05); tone(990, 0.12, 'square', 0.05, 0, 0.07); },
    die() { tone(260, 0.35, 'sawtooth', 0.05, -160); },
    skill() { tone(420, 0.08, 'triangle', 0.05, 260); },
    draw(tier) {
      const up = { common: 0, normal: 1, rare: 2, hero: 3, boncae: 5 }[tier] || 0;
      [523, 659, 784, 988, 1175, 1319].slice(0, 2 + up).forEach((f, i) => tone(f, 0.1, 'triangle', 0.05, 0, i * 0.07));
    },
    alert() { [392, 523, 659, 784].forEach((f, i) => tone(f, 0.16, 'square', 0.045, 0, i * 0.11)); tone(1047, 0.4, 'square', 0.045, 0, 0.44); },
    revenge() { [784, 988, 1319].forEach((f, i) => tone(f, 0.1, 'triangle', 0.06, 0, i * 0.06)); },
    build() { tone(330, 0.08, 'triangle', 0.05); tone(495, 0.12, 'triangle', 0.05, 0, 0.08); },
  };

  // ---------------------------------------------------------------- 상태
  let G = null;
  const cam = { x: 700, y: 1000, z: 1 };
  let bgCanvas = null;

  function newGame(skin, name) {
    G = { t: 0, players: [], units: [], shots: [], tels: [], fx: [], texts: [], over: false, nextId: 1,
      uniq: {}, wantSkill: false, startAt: performance.now(), best: null, alerts: [], feed: [] };
    const skins = D.SKINS.map((s) => s.e).filter((e) => e !== skin);
    for (let i = 0; i < 8; i++) {
      const L = LOCKERS[i];
      G.players.push({
        id: i, name: i === 0 ? name : BOT_NAMES[i - 1], skin: i === 0 ? skin : skins.splice((Math.random() * skins.length) | 0, 1)[0],
        bot: i > 0, color: COLORS[i], locker: L, kills: 0, money: 0, deaths: 0, killedBy: {},
        state: 'ghost', ghost: { x: L.x + (L.x < W / 2 ? 60 : -60), y: L.y }, gdir: 0, drawT: 0, drawDef: null, revealed: false,
        unit: null, club: null, idle: 0, ai: { think: Math.random() * 0.3, wait: rnd(0.2, 0.9) }, bestTier: null,
      });
    }
    G.me = G.players[0];
    cam.x = G.me.ghost.x; cam.y = G.me.ghost.y;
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
    if (key === 'boncae') return Object.assign({}, D.BONCAE, { e: p.skin, name: p.name + ' 본캐' });
    return D.CHARS[key];
  }
  const TIER_RANK = { common: 0, normal: 1, rare: 2, hero: 3, legend: 4, boncae: 5, summon: 0 };

  function startDraw(p) {
    p.state = 'drawing';
    p.drawT = DRAW_TIME;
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
    if (p.bestTier == null || TIER_RANK[p.drawDef.tier] > TIER_RANK[p.bestTier.tier]) p.bestTier = p.drawDef;
    if (p.bot && p.drawDef.tier === 'common' && !p.drawDef.beacon && Math.random() < 0.12) p.ai.rerollAt = G.t + rnd(0.8, 1.8);
    else p.ai.rerollAt = 0;
  }
  function revealDraw(p) {
    p.revealed = true;
    const d = p.drawDef;
    if (p.id === 0) { showReveal(d); SFX.draw(d.tier); }
    if (d.tier === 'boncae') {
      pushAlert(`${imgTag(p.skin, 'ai')}<b style="color:${p.color}">${esc(p.name)}</b> 본캐 등판!! <small>1/70</small>`, 'gold');
      if (p.id !== 0) SFX.alert(); else setTimeout(() => SFX.alert(), 400);
    } else if (d.tier === 'hero' && p.id !== 0) {
      pushFeed(`<b style="color:${p.color}">${esc(p.name)}</b> ${imgTag(d.e)} <span style="color:${D.TIERS.hero.color}">${esc(d.name)}</span> 뽑음`);
    }
  }

  // ---------------------------------------------------------------- 유닛
  function mkUnit(def, pid, x, y, kind) {
    const u = {
      id: G.nextId++, def, pid, x, y, kx: 0, ky: 0, mx: 0, my: 0, hp: def.hp, maxHp: def.hp, r: def.r, kind,
      atkCd: 0.35, skCd: def.skill ? def.skill.cd * 0.35 : 0, face: 1, dirA: 0,
      st: { stun: 0, root: 0, slow: 0, mark: 0, sleep: 0, cast: 0 }, flash: 0, bob: Math.random() * 6, swing: 0,
      life: 0, link: null, home: null, born: G.t, dash: null, shout: null, moving: false, dead: false, target: null,
    };
    G.units.push(u);
    return u;
  }
  function memberDef(club, stage) {
    const c = D.CLUBS[club], s = D.CLUB_STAGE[stage - 1];
    return { key: 'm_' + club + stage, name: c.name + ' ' + ['신입', '부원', '부장'][stage - 1], e: c.e, tier: 'summon', stage,
      hp: Math.round(s.hp * c.hpX), dmg: Math.round(s.dmg * c.dmgX), rng: c.rng, int: s.int, spd: s.spd, r: s.r, atk: c.atk, shotE: c.shotE };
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
    const big = dmg >= 100;
    addText(e.x + rnd(-8, 8), e.y - e.r - 6, String(Math.round(dmg)), big ? '#ffd23f' : (e.pid === 0 ? '#ff6b6b' : '#ffffff'), big ? 30 : 20, 0.7, true);
    if ((src && src.pid === 0) || e.pid === 0) SFX.hit();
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
    e.dead = true; e.hp = 0;
    burst(e.x, e.y, e.kind === 'main' ? 16 : 9, G.players[e.pid] ? G.players[e.pid].color : '#fff');
    G.fx.push({ k: 'poof', x: e.x, y: e.y, t: 0, T: 0.4, r: e.r });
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
      vp.state = 'ghost';
      const L = vp.locker;
      vp.ghost = { x: L.x + (L.x < W / 2 ? 60 : -60), y: L.y };
      vp.idle = 0;
      vp.ai.wait = rnd(0.3, 1.0);
      vp.deaths++;
      const big = TIER_RANK[e.def.tier] >= 4;
      if (kp && kp.id !== vp.id) {
        const nemBefore = nemesisOf(kp);
        kp.kills++;
        kp.money += 100;
        vp.killedBy[kp.id] = (vp.killedBy[kp.id] || 0) + 1;
        const by = src.unit ? src.unit.def.name : '';
        pushFeed(`<b style="color:${kp.color}">${esc(kp.name)}</b> <span class="dim">${esc(by)}</span> ▸ <b style="color:${vp.color}">${esc(vp.name)}</b> <span class="dim">${esc(e.def.name)}</span>`);
        if (kp.id === 0) {
          SFX.kill();
          if (nemBefore === vp.id) { addText(e.x, e.y - 50, '복수 성공!', '#ffd23f', 30, 1.4); SFX.revenge(); }
          PT('event', 'kill', { n: kp.kills, what: e.def.name });
        } else if (nemBefore === vp.id) {
          addText(e.x, e.y - 50, kp.name + ' 복수 성공', '#ffd23f', 20, 1.2);
        }
        if (vp.id === 0) {
          PT('event', 'death', { by: kp.name + ' ' + by });
          const nem = nemesisOf(vp);
          if (nem === kp.id && vp.killedBy[kp.id] === 2) addText(cam.x, cam.y - 120, kp.name + ' 원수 등록', '#ff6b6b', 22, 1.6);
        }
        if (big) pushAlert(`<b style="color:${vp.color}">${esc(vp.name)}</b>의 ${esc(e.def.name)}, <b style="color:${kp.color}">${esc(kp.name)}</b>한테 쓰러짐`, 'red');
      } else {
        pushFeed(`<b style="color:${vp.color}">${esc(vp.name)}</b> <span class="dim">${esc(e.def.name)} 버리고 다시 뽑기</span>`);
      }
      if (vp.id === 0) SFX.die();
    } else if (kp && kp.id !== e.pid) {
      kp.money += e.kind === 'flag' ? 0 : 20;
    }
  }
  function nemesisOf(p) {
    let best = null, bc = 1;
    for (const k in p.killedBy) { if (p.killedBy[k] > bc) { bc = p.killedBy[k]; best = +k; } }
    return best;
  }
  function reroll(p) {
    if (p.state !== 'alive' || !p.unit) return;
    if (G.t - p.unit.born < 0.8) return;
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
      stun: o.stun, slow: o.slow, knock: o.knock, pull: o.pull, mark: o.mark, homing: o.homing || null, spin: o.e ? 1 : 0, rot: 0,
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
        const src = { pid: s.pid, unit: s.src };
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
    const tgt = nearestEnemy(u, range, true);
    const needTarget = sk.t === 'mark' || sk.t === 'call' || sk.t === 'blink' || sk.t === 'warp';
    if (needTarget && !tgt) return false;
    let ang = tgt ? Math.atan2(tgt.y - u.y, tgt.x - u.x) : u.dirA;
    if (tgt) u.face = tgt.x >= u.x ? 1 : -1;
    u.skCd = sk.cd;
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
    u.dead = true;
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
    pushAlert(`<b style="color:${p.color}">${esc(p.name)}</b>네 ${esc(iga(u.def.name))} 조회대에 올라가 ${imgTag(nd.e, 'ai')}<b>${esc(nd.name)}</b>${hasBatchim(nd.name) ? '이' : '가'} 됐다!`, 'gold');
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
        top.slice(0, 5).forEach((m) => { m.dead = true; G.fx.push({ k: 'poof', x: m.x, y: m.y, t: 0, T: 0.4, r: m.r }); });
        const g = mkUnit(D.CHARS.graduate, p.id, c.x, c.y + 40, 'summon');
        g.life = 0;
        shout(g, '다들 잘 지냈냐?');
        G.fx.push({ k: 'ring', x: c.x, y: c.y, t: 0, T: 0.8, r: 240, color: '#ffd23f' });
        pushAlert(`<b style="color:${p.color}">${esc(p.name)}</b>네 동아리에 ${imgTag(D.CHARS.graduate.e, 'ai')}<b>전설의 졸업생</b>이 돌아왔다!`, 'gold');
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
  function botGhost(p, dt) {
    const ai = p.ai;
    if (ai.wait > 0) { ai.wait -= dt; return; }
    const g = p.ghost, d = hyp(MACHINE.x - g.x, MACHINE.y - g.y);
    const sp = GHOST_SPD * 0.92;
    if (d < 50) { startDraw(p); return; }
    const wob = Math.sin(G.t * 3 + p.id) * 0.25;
    const a = Math.atan2(MACHINE.y - g.y, MACHINE.x - g.x) + wob;
    g.x += Math.cos(a) * sp * dt; g.y += Math.sin(a) * sp * dt;
    p.gdir = a;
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
  let lastKeyboard = 0;
  addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    keys[e.code] = true;
    lastKeyboard = performance.now();
    if (!G || G.over || !running || demo) return;
    if (e.code === 'Space' || e.code === 'KeyJ' || e.code === 'KeyK') { G.wantSkill = true; e.preventDefault(); }
    if (e.code === 'KeyR') reroll(G.me);
    if (e.code === 'KeyB') clubButton();
    if (clubPickOpen && (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3')) pickClub(Object.keys(D.CLUBS)[+e.code.slice(5) - 1]);
  });
  addEventListener('keyup', (e) => { keys[e.code] = false; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; joy.on = false; joy.id = null; });

  const stage = $('stage');
  stage.addEventListener('pointerdown', (e) => {
    if (!running || demo || joy.id != null) return;
    if (e.clientX > innerWidth * 0.62 && e.pointerType !== 'mouse') return;
    joy.id = e.pointerId; joy.on = true; joy.ox = e.clientX; joy.oy = e.clientY; joy.x = 0; joy.y = 0;
    try { stage.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ }
    ac();
    showJoy();
  });
  stage.addEventListener('pointermove', (e) => {
    if (e.pointerId !== joy.id) return;
    const dx = e.clientX - joy.ox, dy = e.clientY - joy.oy, d = hyp(dx, dy), R = 56;
    const k = d > R ? R / d : 1;
    joy.x = dx * k / R; joy.y = dy * k / R;
    showJoy();
  });
  const joyEnd = (e) => { if (e.pointerId !== joy.id) return; joy.id = null; joy.on = false; joy.x = joy.y = 0; showJoy(); };
  stage.addEventListener('pointerup', joyEnd);
  stage.addEventListener('pointercancel', joyEnd);
  function showJoy() {
    const b = $('joy'), k = $('joyKnob');
    if (!joy.on) { b.style.display = 'none'; return; }
    b.style.display = 'block';
    b.style.left = joy.ox + 'px'; b.style.top = joy.oy + 'px';
    k.style.transform = `translate(${joy.x * 56}px, ${joy.y * 56}px)`;
  }
  function inputVec() {
    let x = 0, y = 0;
    if (keys.KeyA || keys.ArrowLeft) x -= 1;
    if (keys.KeyD || keys.ArrowRight) x += 1;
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
  bindBtn('btnSkill', () => { if (G && running) G.wantSkill = true; });
  bindBtn('btnReroll', () => { if (G && running) reroll(G.me); });
  bindBtn('btnClub', () => { if (G && running) clubButton(); });
  bindBtn('btnMute', () => { muted = !muted; $('btnMute').textContent = muted ? '소리 꺼짐' : '소리 켜짐'; });
  let clubPickOpen = false;
  function clubButton() {
    const p = G.me;
    if (!p.club) {
      if (p.money < D.CLUB_COST[0]) { addText(cam.x, cam.y + 40, `용돈 ${D.CLUB_COST[0]}원이 있어야 지어요`, '#ffffff', 18, 1.1); return; }
      clubPickOpen = !clubPickOpen;
      $('clubPick').style.display = clubPickOpen ? 'flex' : 'none';
      return;
    }
    const cost = clubCost(p);
    if (cost == null) return;
    if (p.money < cost) { addText(cam.x, cam.y + 40, `용돈 ${cost}원이 있어야 올려요`, '#ffffff', 18, 1.1); return; }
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
      if (p.state === 'ghost') {
        if (p.bot) botGhost(p, dt);
        else {
          const v = inputVec();
          const g = p.ghost;
          if (v.x || v.y) { p.idle = 0; g.x += v.x * GHOST_SPD * dt; g.y += v.y * GHOST_SPD * dt; p.gdir = Math.atan2(v.y, v.x); }
          else {
            p.idle += dt;
            if (p.idle > 0.6) {
              const a = Math.atan2(MACHINE.y - g.y, MACHINE.x - g.x);
              g.x += Math.cos(a) * GHOST_SPD * 0.85 * dt; g.y += Math.sin(a) * GHOST_SPD * 0.85 * dt; p.gdir = a;
            }
          }
          g.x = clamp(g.x, 20, W - 20); g.y = clamp(g.y, 60, H - 20);
          if (hyp(MACHINE.x - g.x, MACHINE.y - g.y) < 60) startDraw(p);
        }
      } else if (p.state === 'drawing') {
        p.drawT -= dt;
        if (!p.revealed && p.drawT <= DRAW_TIME * 0.5) revealDraw(p);
        if (p.drawT <= 0) finishDraw(p);
      } else if (p.state === 'alive' && p.unit) {
        if (p.bot) {
          p.ai.think -= dt;
          if (p.ai.think <= 0) { p.ai.think = 0.22; botThink(p); }
          if (p.unit) botMove(p, dt);
        } else {
          const v = inputVec();
          p.unit.mx = v.x; p.unit.my = v.y;
          if (G.wantSkill) { castSkill(p.unit); }
        }
      }
    }
    G.wantSkill = false;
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
      u.x = clamp(u.x, 36, W - 36); u.y = clamp(u.y, TOP + 8, H - 36);
      u.moving = sp > 0 && hyp(u.mx, u.my) > 0.1;
      if (u.moving) { u.dirA = Math.atan2(u.my, u.mx); if (Math.abs(u.mx) > 0.15) u.face = u.mx > 0 ? 1 : -1; }

      // 조회대
      if (u.kind === 'main' && u.def.beacon && hyp(u.x - BEACON.x, u.y - BEACON.y) < BEACON.r) transform(u);
      if (u.dead) continue;

      // 기본 공격
      if (!u.def.noAtk && !incap(u) && u.atkCd <= 0 && st.cast <= 0) {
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
  function attack(u, e) {
    u.atkCd = u.def.int;
    u.swing = 0.14;
    u.face = e.x >= u.x ? 1 : -1;
    const src = { pid: u.pid, unit: u };
    if (u.def.atk === 'melee') {
      hurt(e, u.def.dmg, src);
      G.fx.push({ k: 'slash', x: (u.x + e.x) / 2, y: (u.y + e.y) / 2, a: Math.atan2(e.y - u.y, e.x - u.x), t: 0, T: 0.15, r: u.r + 10, color: G.players[u.pid].color });
    } else {
      shoot(u, Math.atan2(e.y - u.y, e.x - u.x), { dmg: u.def.dmg, spd: 620, range: u.def.rng + 260, r: u.def.shotE ? 10 : 6, e: u.def.shotE, color: u.def.shotC || '#ffffff', homing: e });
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
  function addText(x, y, text, color, size, T, rise) { G.texts.push({ x, y, text, color, size, t: 0, T, rise: rise !== false }); }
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
    while (f.children.length > 4) f.lastChild.remove();
    setTimeout(() => { d.classList.add('old'); }, 5000);
  }
  let revealTimer = null;
  function showReveal(d) {
    const el = $('reveal');
    const T = D.TIERS[d.tier] || D.TIERS.common;
    el.innerHTML = `<div class="rt" style="background:${T.color}">${T.name}</div>${imgTag(d.e, 'ri')}<div class="rn">${esc(d.name)}</div>${d.beacon ? '<div class="rs">공격 못 해요. 조회대로 데려가면 변신!</div>' : (d.skill ? `<div class="rs">스킬: ${esc(d.skill.name)}</div>` : '')}`;
    el.className = 'on ' + d.tier;
    clearTimeout(revealTimer);
    revealTimer = setTimeout(() => { el.className = ''; }, d.tier === 'boncae' ? 2400 : 1500);
  }

  // ---------------------------------------------------------------- HUD
  let hudT = 0;
  function updateHud(force) {
    const p = G.me;
    const u = p.unit;
    const box = $('me');
    if (p.state === 'alive' && u) {
      const T = D.TIERS[u.def.tier] || D.TIERS.common;
      box.innerHTML = `<div class="mrow"><span class="chip" style="background:${T.color}">${T.name}</span><b>${esc(u.def.name)}</b></div>
        <div class="hp"><i style="width:${Math.max(0, u.hp / u.maxHp * 100)}%"></i><span>${Math.ceil(u.hp)} / ${u.maxHp}</span></div>`;
    } else if (p.state === 'drawing') {
      box.innerHTML = `<div class="mrow"><b>뽑는 중…</b></div><div class="sub">사물함 앞에서 나와요</div>`;
    } else {
      box.innerHTML = `<div class="mrow">${imgTag(D.FX.plane)}<b>종이비행기</b></div><div class="sub">뽑기 기계까지 날아가요</div>`;
    }
    $('kills').innerHTML = `<b>${p.kills}</b> / ${WIN_KILLS}킬<span class="money">용돈 ${p.money}원</span>`;
    // 순위
    const rank = G.players.slice().sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);
    const nem = nemesisOf(G.me);
    $('rank').innerHTML = rank.map((q, i) => `<div class="${q.id === 0 ? 'meRow' : ''}"><span class="rk">${i + 1}</span><i style="background:${q.color}"></i>${esc(q.name)}${q.id === nem ? imgTag(D.FX.angry, 'ei sm') : ''}<b>${q.kills}</b></div>`).join('');
    // 버튼
    const sk = u && u.def.skill;
    const bs = $('btnSkill');
    if (p.state === 'alive' && u && sk && !u.def.noAtk) {
      bs.classList.remove('off');
      const left = Math.max(0, u.skCd);
      $('skName').textContent = sk.name;
      $('skCd').textContent = left > 0 ? left.toFixed(1) : '';
      bs.style.setProperty('--cd', String(left > 0 ? left / sk.cd : 0));
      bs.classList.toggle('ready', left <= 0);
    } else {
      bs.classList.add('off');
      $('skName').textContent = p.state === 'alive' && u && u.def.beacon ? '조회대로!' : '스킬';
      $('skCd').textContent = '';
      bs.style.setProperty('--cd', '0');
      bs.classList.remove('ready');
    }
    $('btnReroll').classList.toggle('off', !(p.state === 'alive' && u));
    const cost = clubCost(p);
    const cb = $('btnClub');
    if (cost == null) { cb.innerHTML = `${D.CLUBS[p.club.type].name}<small>3단계</small>`; cb.classList.add('off'); }
    else {
      cb.innerHTML = p.club ? `${D.CLUBS[p.club.type].name} ${p.club.stage + 1}단계<small>${cost}원</small>` : `동아리방<small>${cost}원</small>`;
      cb.classList.toggle('off', p.money < cost);
    }
  }

  // ---------------------------------------------------------------- 그리기
  function buildBg() {
    const S = 0.5;
    const c = document.createElement('canvas');
    c.width = W * S; c.height = H * S;
    const g = c.getContext('2d');
    g.scale(S, S);
    // 잔디 테두리
    g.fillStyle = '#6fa85a'; g.fillRect(0, 0, W, H);
    // 흙 운동장
    g.fillStyle = '#cfa56c';
    roundRect(g, 60, TOP + 20, W - 120, H - TOP - 80, 60); g.fill();
    // 흙 결
    g.fillStyle = 'rgba(120,80,40,0.08)';
    for (let i = 0; i < 900; i++) { g.fillRect(rnd(70, W - 70), rnd(TOP + 30, H - 70), rnd(2, 6), rnd(1, 3)); }
    // 트랙
    g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 5;
    g.beginPath(); g.ellipse(BEACON.x, BEACON.y + 40, 470, 700, 0, 0, 6.283); g.stroke();
    g.beginPath(); g.ellipse(BEACON.x, BEACON.y + 40, 400, 625, 0, 0, 6.283); g.stroke();
    g.setLineDash([16, 18]);
    g.beginPath(); g.moveTo(BEACON.x - 470, BEACON.y + 40); g.lineTo(BEACON.x - 400, BEACON.y + 40); g.stroke();
    g.setLineDash([]);
    // 축구 골대
    g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 6;
    g.strokeRect(BEACON.x - 90, H - 120, 180, 50);
    // 학교 건물
    g.fillStyle = '#e9dcc4'; g.fillRect(0, 0, W, TOP);
    g.fillStyle = '#c9b89a'; g.fillRect(0, TOP - 14, W, 14);
    g.fillStyle = '#7fb7d9';
    for (let x = 40; x < W - 60; x += 90) { if (Math.abs(x + 25 - W / 2) < 120) continue; g.fillRect(x, 30, 50, 40); g.fillRect(x, 95, 50, 40); }
    g.fillStyle = '#8b5a3c'; g.fillRect(W / 2 - 60, 60, 120, TOP - 74);
    g.fillStyle = '#fff'; g.font = 'bold 30px sans-serif'; g.textAlign = 'center';
    g.fillText('중앙초', W / 2, 46);
    // 사물함 줄
    g.fillStyle = '#5d6d7e';
    g.fillRect(0, 520, 46, 1400); g.fillRect(W - 46, 520, 46, 1400);
    return c;
  }
  function roundRect(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
    g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
    g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath();
  }
  const TREES = [[30, 260], [1370, 260], [30, 420], [1370, 420], [30, 2060], [1370, 2060], [250, 2070], [1150, 2070], [500, 2075], [900, 2075]];

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(innerWidth * dpr);
    cv.height = Math.round(innerHeight * dpr);
  }
  addEventListener('resize', resize);
  resize();

  function camTarget() {
    const p = G.me;
    if (p.state === 'alive' && p.unit) return p.unit;
    if (p.state === 'drawing') return p.drawT < DRAW_TIME * 0.75 ? p.locker : MACHINE;
    return p.ghost;
  }

  function render(dt) {
    const sw = innerWidth, sh = innerHeight;
    const dpr = cv.width / sw;
    const z = Math.min(sw / 540, sh / 780);
    cam.z = z;
    const tg = camTarget();
    const k = Math.min(1, dt * 6);
    cam.x += (tg.x - cam.x) * k; cam.y += (tg.y - cam.y) * k;
    const vw = sw / z, vh = sh / z;
    const cx = vw >= W ? W / 2 : clamp(cam.x, vw / 2, W - vw / 2);
    const cy = vh >= H ? H / 2 : clamp(cam.y, vh / 2, H - vh / 2);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#4e7d40'; ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.setTransform(dpr * z, 0, 0, dpr * z, dpr * (sw / 2 - cx * z), dpr * (sh / 2 - cy * z));
    G.view = { x0: cx - vw / 2, y0: cy - vh / 2, x1: cx + vw / 2, y1: cy + vh / 2, cx, cy, z };

    if (!bgCanvas) bgCanvas = buildBg();
    ctx.drawImage(bgCanvas, 0, 0, W, H);
    TREES.forEach(([x, y]) => drawE(D.FX.tree, x, y, 70));
    drawBeacon();
    drawLockers();
    drawClubs();
    drawMachine();
    drawTels();
    const list = G.units.filter((u) => !u.dead).sort((a, b) => a.y - b.y);
    list.forEach(drawUnit);
    G.players.forEach(drawGhost);
    drawShots();
    drawFx();
    drawTexts();
    list.forEach(drawShout);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawPointers(sw, sh);
    drawMinimap();
  }

  function drawBeacon() {
    const b = BEACON, pulse = 0.5 + 0.5 * Math.sin(G.t * 3);
    ctx.fillStyle = `rgba(255,214,60,${0.12 + pulse * 0.12})`;
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r + 26, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#8d6e4f'; roundRect(ctx, b.x - 80, b.y - 50, 160, 100, 12); ctx.fill();
    ctx.fillStyle = '#a98763'; roundRect(ctx, b.x - 70, b.y - 42, 140, 70, 10); ctx.fill();
    ctx.strokeStyle = `rgba(255,214,60,${0.5 + pulse * 0.5})`; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 6.283); ctx.stroke();
    label('조회대', b.x, b.y + 72, 20, '#fff8e1');
  }
  function label(text, x, y, size, color, bg) {
    ctx.font = `bold ${size}px system-ui, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (bg) {
      const w = ctx.measureText(text).width + size * 0.8;
      ctx.fillStyle = bg; roundRect(ctx, x - w / 2, y - size * 0.7, w, size * 1.4, size * 0.5); ctx.fill();
    }
    ctx.lineWidth = Math.max(2, size / 6); ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color; ctx.fillText(text, x, y);
  }
  function drawLockers() {
    const nem = nemesisOf(G.me);
    G.players.forEach((p, i) => {
      const L = p.locker, left = L.x < W / 2;
      const x = left ? 0 : W - 70;
      ctx.fillStyle = '#7f8c99'; ctx.fillRect(x, L.y - 60, 70, 120);
      ctx.fillStyle = p.color; ctx.fillRect(left ? 62 : W - 70, L.y - 60, 8, 120);
      ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 2;
      ctx.strokeRect(x + 6, L.y - 54, 26, 108); ctx.strokeRect(x + 36, L.y - 54, 26, 108);
      label(`${i + 1}번 ${p.name}`, L.x + (left ? 40 : -40), L.y - 78, 18, '#ffffff', 'rgba(0,0,0,0.45)');
      if (p.id === nem) drawE(D.FX.angry, L.x + (left ? 40 : -40), L.y - 108, 30);
      if (p.state === 'drawing') {
        const sx = L.x + (left ? 62 : -62);
        if (!p.revealed) {
          const sh = Math.sin(G.t * 40) * 4;
          ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(sx + sh, L.y, 22, 0, 6.283); ctx.fill();
          ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(sx + sh, L.y, 22, Math.PI, 0); ctx.fill();
          label('?', sx + sh, L.y, 22, '#333');
        } else {
          const d = p.drawDef, T = D.TIERS[d.tier] || D.TIERS.common;
          const a = 0.5 + 0.5 * Math.sin(G.t * 20);
          ctx.globalAlpha = 0.6 + a * 0.4;
          drawE(d.e, sx, L.y, d.r * 2.3);
          ctx.globalAlpha = 1;
          label(d.name, sx, L.y - d.r - 24, 18, T.color, 'rgba(0,0,0,0.6)');
        }
      }
    });
  }
  function drawClubs() {
    G.players.forEach((p) => {
      const c = p.club;
      if (!c) return;
      const size = [80, 100, 120][c.stage - 1];
      ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.ellipse(c.x, c.y + size * 0.38, size * 0.5, size * 0.16, 0, 0, 6.283); ctx.fill();
      drawE(D.CLUB_HOUSE[c.stage - 1], c.x, c.y, size);
      drawE(D.CLUBS[c.type].e, c.x + size * 0.38, c.y + size * 0.2, 34);
      label(`${D.CLUBS[c.type].name} ${c.stage}단계`, c.x, c.y - size * 0.62, 15, p.color, 'rgba(0,0,0,0.5)');
    });
  }
  function drawMachine() {
    const m = MACHINE;
    ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.beginPath(); ctx.ellipse(m.x, m.y + 48, 60, 16, 0, 0, 6.283); ctx.fill();
    drawE(D.FX.machine, m.x, m.y, 116);
    label('뽑기 기계', m.x, m.y + 74, 20, '#fff8e1', 'rgba(0,0,0,0.45)');
    let n = 0;
    G.players.forEach((p) => {
      if (p.state !== 'drawing') return;
      const a = n * 1.2 + G.t * 2, rr = 74;
      const x = m.x + Math.cos(a) * rr, y = m.y - 20 + Math.sin(a) * rr * 0.4;
      ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(x, y, 14, 0, 6.283); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, 14, Math.PI, 0); ctx.fill();
      n++;
    });
  }
  function drawTels() {
    for (const T of G.tels) {
      const prog = clamp(T.t / T.delay, 0, 1);
      ctx.save();
      if (T.kind === 'circle' || T.kind === 'ring') {
        ctx.globalAlpha = 0.18 + 0.2 * prog;
        ctx.fillStyle = T.color;
        ctx.beginPath(); ctx.arc(T.x, T.y, T.r, 0, 6.283); ctx.fill();
        ctx.globalAlpha = 0.35 + 0.3 * prog;
        ctx.beginPath(); ctx.arc(T.x, T.y, T.r * prog, 0, 6.283); ctx.fill();
        ctx.globalAlpha = 0.9;
        ctx.strokeStyle = T.color; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(T.x, T.y, T.r, 0, 6.283); ctx.stroke();
        if (T.icon) { ctx.globalAlpha = 1; drawE(T.icon, T.x, T.y - T.r - 18, 30); }
        if (T.followT != null && T.t >= T.followT) { ctx.globalAlpha = 1; label('!', T.x, T.y, 34, '#ffffff'); }
      } else if (T.kind === 'line') {
        const dx = T.x2 - T.x, dy = T.y2 - T.y, L = hyp(dx, dy) || 1;
        ctx.translate(T.x, T.y); ctx.rotate(Math.atan2(dy, dx));
        ctx.globalAlpha = 0.2 + 0.2 * prog; ctx.fillStyle = T.color;
        ctx.fillRect(0, -T.w / 2, L, T.w);
        ctx.globalAlpha = 0.5; ctx.fillRect(0, -T.w / 2, L * prog, T.w);
        ctx.globalAlpha = 0.9; ctx.strokeStyle = T.color; ctx.lineWidth = 2; ctx.strokeRect(0, -T.w / 2, L, T.w);
      }
      ctx.restore();
    }
  }
  function drawUnit(u) {
    const p = G.players[u.pid];
    const s = u.r * 2.3;
    const bob = u.moving ? Math.abs(Math.sin(G.t * 11 + u.bob)) * -4 : Math.sin(G.t * 2 + u.bob) * 1.2;
    // 그림자와 팀 고리
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(u.x, u.y + u.r * 0.78, u.r * 0.9, u.r * 0.32, 0, 0, 6.283); ctx.fill();
    ctx.strokeStyle = p.color; ctx.lineWidth = u.kind === 'main' ? 4 : 2.5;
    ctx.beginPath(); ctx.ellipse(u.x, u.y + u.r * 0.78, u.r * 0.95, u.r * 0.36, 0, 0, 6.283); ctx.stroke();
    const tier = u.def.tier;
    if (u.kind === 'main' && (tier === 'hero' || tier === 'boncae' || tier === 'legend')) {
      const col = D.TIERS[tier].color;
      const gr = ctx.createRadialGradient(u.x, u.y, u.r * 0.3, u.x, u.y, u.r * 1.6);
      gr.addColorStop(0, col + '66'); gr.addColorStop(1, col + '00');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(u.x, u.y, u.r * 1.6, 0, 6.283); ctx.fill();
    }
    // 몸
    let sx = 1, sy = 1;
    if (u.swing > 0) { sx = 1.15; sy = 0.88; }
    if (u.st.sleep > 0) { sy = 0.8; }
    ctx.save();
    ctx.translate(u.x, u.y + bob);
    ctx.scale(sx * (u.face < 0 ? -1 : 1), sy);
    if (u.st.stun > 0) ctx.rotate(Math.sin(G.t * 20) * 0.15);
    const o = img(u.def.e);
    if (o.ok) ctx.drawImage(o.c, -s / 2, -s / 2, s, s);
    else { ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(0, 0, u.r, 0, 6.283); ctx.fill(); }
    if (u.flash > 0) {
      ctx.globalAlpha = Math.min(0.7, u.flash * 6);
      ctx.globalCompositeOperation = 'lighter';
      if (o.ok) ctx.drawImage(o.c, -s / 2, -s / 2, s, s);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    }
    ctx.restore();
    if (tier === 'boncae') drawE(D.FX.crown, u.x, u.y - u.r - 14 + bob, 34);
    // 상태
    let iy = u.y - u.r - (tier === 'boncae' ? 40 : 18);
    if (u.st.stun > 0) drawE(D.FX.stun, u.x, iy - 6, 24);
    if (u.st.sleep > 0) drawE(D.FX.zzz, u.x + u.r * 0.6, iy - 6 - Math.sin(G.t * 3) * 4, 24);
    if (u.st.root > 0) label('시험 중', u.x, iy - 6, 13, '#ffffff', 'rgba(60,60,200,0.75)');
    if (u.st.mark > 0) label('떠든 사람', u.x, iy - 6, 13, '#ffffff', 'rgba(220,40,40,0.8)');
    // 체력 줄
    const bw = clamp(u.r * 2, 28, 90), by = u.y - u.r - 10;
    if (u.kind !== 'main' && u.hp >= u.maxHp) { /* 꽉 찬 부원 체력 줄은 숨김 */ }
    else {
      ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(u.x - bw / 2 - 1, by - 1, bw + 2, 7);
      const r = u.hp / u.maxHp;
      ctx.fillStyle = r > 0.5 ? '#5ee06e' : r > 0.25 ? '#ffd23f' : '#ff5b5b';
      ctx.fillRect(u.x - bw / 2, by, bw * r, 5);
    }
    if (u.kind === 'main') {
      const T = D.TIERS[tier] || D.TIERS.common;
      const nem = nemesisOf(G.me);
      const nm = (u.pid === 0 ? '나' : p.name) + ' ' + (tier === 'boncae' ? '본캐' : u.def.name);
      label(nm, u.x, by - 13, 16, u.pid === 0 ? '#ffffff' : T.color === '#9aa7b2' ? '#e8eef2' : T.color, u.pid === 0 ? 'rgba(20,120,200,0.75)' : 'rgba(0,0,0,0.5)');
      if (u.pid === nem) drawE(D.FX.angry, u.x + ctx.measureText(nm).width / 2 + 16, by - 12, 20);
    }
  }
  function drawShout(u) {
    if (!u.shout) return;
    const a = u.shout.t < 1.1 ? 1 : 1 - (u.shout.t - 1.1) / 0.3;
    ctx.globalAlpha = clamp(a, 0, 1);
    const y = u.y - u.r - 52 - Math.min(10, u.shout.t * 30);
    ctx.font = 'bold 18px system-ui, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
    const w = ctx.measureText(u.shout.text).width + 18;
    ctx.fillStyle = '#ffffff'; roundRect(ctx, u.x - w / 2, y - 15, w, 30, 12); ctx.fill();
    ctx.beginPath(); ctx.moveTo(u.x - 6, y + 14); ctx.lineTo(u.x + 6, y + 14); ctx.lineTo(u.x, y + 24); ctx.fill();
    ctx.fillStyle = '#222'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(u.shout.text, u.x, y);
    ctx.globalAlpha = 1;
  }
  function drawGhost(p) {
    if (p.state !== 'ghost') return;
    const g = p.ghost;
    if (p.bot && p.ai.wait > 0) {
      ctx.globalAlpha = 0.5;
    } else ctx.globalAlpha = 0.9;
    ctx.fillStyle = 'rgba(0,0,0,0.15)'; ctx.beginPath(); ctx.ellipse(g.x, g.y + 26, 14, 5, 0, 0, 6.283); ctx.fill();
    drawE(D.FX.plane, g.x, g.y, 38, false, p.gdir + Math.PI / 4);
    ctx.globalAlpha = 1;
    label(p.id === 0 ? '나' : p.name, g.x, g.y - 30, 13, p.color, 'rgba(0,0,0,0.45)');
  }
  function drawShots() {
    for (const s of G.shots) {
      if (s.e) drawE(s.e, s.x, s.y, s.r * 2.6, false, s.rot);
      else {
        ctx.fillStyle = s.color;
        ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.283); ctx.fill();
        ctx.globalAlpha = 0.35;
        ctx.beginPath(); ctx.arc(s.x - s.vx * 0.02, s.y - s.vy * 0.02, s.r * 0.8, 0, 6.283); ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
  }
  function drawFx() {
    for (const f of G.fx) {
      const k = f.t / f.T;
      if (f.k === 'bit') {
        ctx.globalAlpha = 1 - k; ctx.fillStyle = f.color; ctx.fillRect(f.x - 4, f.y - 4, 8, 8);
      } else if (f.k === 'ring') {
        ctx.globalAlpha = 1 - k; ctx.strokeStyle = f.color; ctx.lineWidth = 6 * (1 - k) + 1;
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r * (0.4 + 0.6 * k), 0, 6.283); ctx.stroke();
      } else if (f.k === 'flashc') {
        ctx.globalAlpha = 0.45 * (1 - k); ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.283); ctx.fill();
      } else if (f.k === 'spark') {
        ctx.globalAlpha = 1 - k; ctx.fillStyle = f.color;
        ctx.beginPath(); ctx.arc(f.x, f.y, 6 + 10 * k, 0, 6.283); ctx.fill();
      } else if (f.k === 'slash') {
        ctx.globalAlpha = 1 - k; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r * 0.6, f.a - 1, f.a + 1); ctx.stroke();
      } else if (f.k === 'poof') {
        ctx.globalAlpha = 0.6 * (1 - k); ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r * (0.8 + k), 0, 6.283); ctx.fill();
      } else if (f.k === 'dust') {
        ctx.globalAlpha = 0.5 * (1 - k); ctx.fillStyle = '#e8d3a8';
        ctx.beginPath(); ctx.arc(f.x, f.y, 8 + 10 * k, 0, 6.283); ctx.fill();
      } else if (f.k === 'drop') {
        ctx.globalAlpha = 1 - Math.max(0, k - 0.6) / 0.4;
        drawE(f.e, f.x, f.y - 90 * (1 - Math.min(1, k * 3)), 70, false, 0.4);
      }
    }
    ctx.globalAlpha = 1;
  }
  function drawTexts() {
    for (const s of G.texts) {
      ctx.globalAlpha = clamp(1 - (s.t / s.T - 0.6) / 0.4, 0, 1);
      label(s.text, s.x, s.y, s.size, s.color);
    }
    ctx.globalAlpha = 1;
  }
  function drawPointers(sw, sh) {
    const p = G.me, v = G.view;
    if (!v) return;
    const pts = [];
    if (p.state === 'ghost') pts.push({ x: MACHINE.x, y: MACHINE.y, e: D.FX.machine, c: '#ffd23f' });
    G.units.forEach((u) => {
      if (u.dead || u.pid === 0 || u.kind === 'member') return;
      if (u.def.tier === 'boncae' || u.def.tier === 'legend') pts.push({ x: u.x, y: u.y, e: u.def.e, c: D.TIERS[u.def.tier].color });
    });
    pts.forEach((t) => {
      if (t.x > v.x0 + 20 && t.x < v.x1 - 20 && t.y > v.y0 + 20 && t.y < v.y1 - 20) return;
      const sx = (t.x - v.cx) * v.z + sw / 2, sy = (t.y - v.cy) * v.z + sh / 2;
      const a = Math.atan2(sy - sh / 2, sx - sw / 2);
      const m = 34;
      const ex = clamp(sw / 2 + Math.cos(a) * sw, m, sw - m), ey = clamp(sh / 2 + Math.sin(a) * sh, m + 40, sh - m - 110);
      ctx.save(); ctx.translate(ex, ey); ctx.rotate(a);
      ctx.fillStyle = t.c; ctx.beginPath(); ctx.moveTo(22, 0); ctx.lineTo(6, -10); ctx.lineTo(6, 10); ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.arc(ex, ey, 17, 0, 6.283); ctx.fill();
      drawE(t.e, ex, ey, 26);
    });
  }
  const mm = $('mini'), mctx = mm.getContext('2d');
  function drawMinimap() {
    const w = mm.width, h = mm.height, s = w / W;
    mctx.fillStyle = '#5d8f4c'; mctx.fillRect(0, 0, w, h);
    mctx.fillStyle = '#cfa56c'; mctx.fillRect(60 * s, (TOP + 20) * s, (W - 120) * s, (H - TOP - 80) * s);
    mctx.fillStyle = '#e9dcc4'; mctx.fillRect(0, 0, w, TOP * s);
    mctx.fillStyle = '#ffd23f'; mctx.beginPath(); mctx.arc(BEACON.x * s, BEACON.y * s, 5, 0, 6.283); mctx.fill();
    mctx.fillStyle = '#ff7b00'; mctx.fillRect(MACHINE.x * s - 4, MACHINE.y * s - 4, 8, 8);
    G.units.forEach((u) => {
      if (u.dead) return;
      const p = G.players[u.pid];
      const rr = u.kind === 'main' ? Math.max(2.5, u.r * s * 1.6) : 1.6;
      mctx.fillStyle = p.color;
      mctx.beginPath(); mctx.arc(u.x * s, u.y * s, rr, 0, 6.283); mctx.fill();
      if (u.pid === 0 && u.kind === 'main') { mctx.strokeStyle = '#fff'; mctx.lineWidth = 1.5; mctx.stroke(); }
    });
    G.players.forEach((p) => {
      if (p.state !== 'ghost') return;
      mctx.fillStyle = p.id === 0 ? '#ffffff' : 'rgba(255,255,255,0.55)';
      mctx.fillRect(p.ghost.x * s - 1.5, p.ghost.y * s - 1.5, 3, 3);
    });
    const v = G.view;
    if (v) { mctx.strokeStyle = 'rgba(255,255,255,0.7)'; mctx.lineWidth = 1; mctx.strokeRect(v.x0 * s, v.y0 * s, (v.x1 - v.x0) * s, (v.y1 - v.y0) * s); }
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
      ${best ? `<p>제일 좋았던 뽑기: ${imgTag(best.e)} <b style="color:${(D.TIERS[best.tier] || D.TIERS.common).color}">${esc(best.name)}</b></p>` : ''}
      <ol class="final">${rank.map((q) => `<li class="${q.id === 0 ? 'meRow' : ''}"><i style="background:${q.color}"></i>${esc(q.name)} <b>${q.kills}킬</b></li>`).join('')}</ol>`;
    $('result').style.display = 'flex';
    $('hud').style.display = 'none';
    PT('fightEnd', { result: w.id === 0 ? 'win' : 'lose', seconds: Math.round(secs), cause: w.id === 0 ? '' : w.name + ' 1등',
      summary: `${myRank}등 ${me.kills}킬 ${me.deaths}데스${best ? ', 최고 ' + best.name : ''}` });
    PT('setIdle', true);
  }

  // ---------------------------------------------------------------- 루프
  let running = false, last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (G) {
      if (running && !document.hidden) {
        updatePlayers(dt);
        updateUnits(dt);
        updateShots(dt);
        updateTels(dt);
        separate();
        updateClubs(dt);
        G.units = G.units.filter((u) => !u.dead);
        updateFx(dt);
        checkWin();
        G.t += dt;
      }
      render(dt);
      hudT -= dt;
      if (hudT <= 0 && running) { hudT = 0.1; updateHud(); }
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // ---------------------------------------------------------------- 시작 화면
  let mySkin = D.SKINS[0].e;
  try { const s = localStorage.getItem('gb:skin'); if (s && D.SKINS.some((k) => k.e === s)) mySkin = s; } catch (e) { /* ignore */ }
  try { const n = localStorage.getItem('gb:name'); if (n) $('nameIn').value = n; } catch (e) { /* ignore */ }
  function drawSkins() {
    $('skins').innerHTML = D.SKINS.map((s) => `<button type="button" data-e="${s.e}" class="${s.e === mySkin ? 'on' : ''}" aria-label="${s.name}">${imgTag(s.e, 'si')}</button>`).join('');
    $('skinBig').innerHTML = imgTag(mySkin, 'sb');
    document.querySelectorAll('#skins button').forEach((b) => b.addEventListener('click', () => { mySkin = b.dataset.e; drawSkins(); }));
  }
  drawSkins();
  $('oddsBody').innerHTML = ['common', 'normal', 'rare', 'hero'].map((tk) => {
    const T = D.TIERS[tk], pct = { common: '55%', normal: '27%', rare: '12%', hero: '4.57%' }[tk];
    return `<div class="orow"><span class="chip" style="background:${T.color}">${T.name} ${pct}</span>${D.POOL[tk].map((d) => imgTag(d.e, 'ei sm')).join('')}</div>`;
  }).join('') + `<div class="orow"><span class="chip" style="background:${D.TIERS.boncae.color}">본캐 1/70</span>내 스킨 그대로</div>`;

  function start() {
    const name = ($('nameIn').value || '').trim().slice(0, 6) || '나';
    try { localStorage.setItem('gb:skin', mySkin); localStorage.setItem('gb:name', name); } catch (e) { /* ignore */ }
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
    const touch = matchMedia('(pointer: coarse)').matches;
    $('hint').textContent = touch ? '왼쪽을 끌어서 움직이고, 공격은 저절로 나가요' : 'WASD 이동  스페이스 스킬  R 다시 뽑기  B 동아리방';
    setTimeout(() => { $('hint').classList.add('fade'); }, 6000);
    $('hint').classList.remove('fade');
  }
  $('btnStart').addEventListener('click', start);
  $('btnAgain').addEventListener('click', start);
  $('btnSkin').addEventListener('click', () => { $('result').style.display = 'none'; $('title').style.display = 'flex'; startDemo(); });

  // 시작 화면 뒤에서는 봇 여덟이 싸우는 판이 돈다(소리, 평가 기록 없음)
  function startDemo() {
    demo = true;
    newGame(mySkin, '나');
    G.players[0].bot = true;
    running = true;
    $('hud').style.display = 'none';
  }
  startDemo();
})();
