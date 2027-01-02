/* 공격 모양이 바뀌는 전설 무기: 단검 둘, 낫 둘. 틀은 form.js
 * shade  그림자 단검        적의 등 뒤에서 그림자가 함께 찌른다
 * recall 되돌아오는 단검    던진 단검이 바닥에 꽂혔다가 한꺼번에 손으로 돌아오며 벤다
 * hook   사슬 낫            사슬로 쓸어 끌어모으고, 모인 것을 가까이서 크게 벤다
 * swell  불어나는 낫        벤 만큼 다음 낫이 커진다 */
'use strict';
{
  // 피해는 모두 '그 무기의 보통 한 번'을 1로 본 몫이다. 등 뒤에서 친 것은 치명타라서 두 배쯤 된다
  // 보통 무기와 견준 초당 피해(치명타 10%, 치명타 피해 1.7배, 세 번째 공격 포함. 단검은 넷에 한 번 등 뒤를 친다고 보았다)
  const N = {
    shade: { hero: 0.52, dark: 0.37, n: 3, far: 130, off: 24, run: 0.16, pass: 0.35, skill: 0.92, more: 0.3, skillN: 8, skillR: 200, rise: 0.2 }, // dark: 그림자 하나의 몫, more: 한 적에게 둘째부터 더 붙는 그림자의 몫
    recall: { reach: 3.4, out: 0.4, back: 0.3, side: 0.45, v: 660, past: 62, wait: 1.6, warn: 0.5, max: 12, skill: 0.9, skillN: 12, skillR: 150, skillW: 0.3 }, // past: 맞힌 뒤 더 나아가는 거리, side: 세 번째 공격의 양옆 단검
    hook: { reach: 2.5, pull: 0.45, cut: 1.1, heap: 1.35, half: 0.61, near: 1.3, gap: 0.43, hold: 0.9, drag: 46, skillR: 175, skill: 0.7, skillCut: 1.4 }, // gap: 사슬 다음 공격은 이만큼 빨리 나온다, near: 가까이 베는 사거리, heap: 막 끌려온 적이 더 아픈 배수
    swell: { dmg: 1, grow: 0.12, per: 0.16, max: 2.5, full: 2.25, keep: 2, line: 0.35, skill: 2, reap: 3, far: 0.5 }, // grow: 크기 1마다 더 아픈 몫, full: 한 바퀴가 되는 크기, far: 스킬과 대수확이 커지는 비율
  };
  Object.assign(UNI, {
    shade: { s: 'w', t: 'dagger', n: '그림자 단검', p: '그림자가 등 뒤에서 함께 찌름', af: ['aspd', 'cdmg'] },
    recall: { s: 'w', t: 'dagger', n: '되돌아오는 단검', p: '꽂힌 단검이 한꺼번에 돌아옴', af: ['aspd', 'bleed'] },
    hook: { s: 'w', t: 'scythe', n: '사슬 낫', p: '먼 적들을 끌어당겨 벰', af: ['wide', 'ls'] },
    swell: { s: 'w', t: 'scythe', n: '불어나는 낫', p: '많이 벨수록 다음 공격이 커짐', af: ['ls', 'atkp'] },
  });

  const TAU = Math.PI * 2, { cos, sin, min, max, hypot, atan2, abs, PI } = Math;
  const out = (p) => 1 - (1 - p) * (1 - p); // 빠르게 나가서 천천히 멎는다
  // 늦게 들어가는 공격도 나갈 때의 세 번째 공격 여부를 따른다
  function hit(K, e, v, kind, kb, fin) { const P = K.P, was = P.fin; P.fin = !!fin; const on = e.hp > 0 && !e.gone && K.strike(e, v, kind, kb); P.fin = was; if (on && kind !== 'back') K.snd('hit'); if (on && e.hp > 0) K.proc(e); return on; }
  // (x, y)에서 친다. 방패는 그쪽을 보고 있을 때만 막는다
  function hitFrom(K, x, y, e, v, kind, kb, fin) { const sd = e.sd; if (sd == null) return hit(K, e, v, kind, kb, fin); e.sd = sd + K.turnTo(K.at(e, x, y), K.at(e, K.P.x, K.P.y)); const on = hit(K, e, v, kind, kb, fin); e.sd = sd; return on; }
  const gap = (e, x0, y0, x1, y1) => { const dx = x1 - x0, dy = y1 - y0, u = max(0, min(1, ((e.x - x0) * dx + (e.y - 6 - y0) * dy) / (dx * dx + dy * dy || 1))); return hypot(e.x - x0 - dx * u, e.y - 6 - y0 - dy * u); }; // 지나간 길과 적 사이의 거리
  const far = (K, e) => hypot(e.x - K.P.x, e.y - K.P.y);
  // 비어 있는 곳에서 끝이 뾰족한 자국. (x, y)에서 a 쪽으로 l만큼
  function spike(c, x, y, a, l, w, col, al) { c.save(); c.translate(x, y); c.rotate(a); c.globalAlpha = al; [[w + 2.4, 4, 'rgba(14,5,26,.7)'], [w, 0, col], [w * 0.42, -6, '#fff']].forEach(([h, p, f]) => { c.fillStyle = f; c.beginPath(); c.moveTo(-3 - p, 0); c.lineTo(l * 0.6, -h); c.lineTo(l + p, 0); c.lineTo(l * 0.6, h); c.fill(); }); c.restore(); }
  // 초승달 자국. a0 꼬리, a1 날 끝. 어두운 테두리와 흰 날을 두른다
  function moon(c, x, y, a0, a1, r, thick, col, al) {
    const d = a1 - a0; if (abs(d) < 0.03 || al <= 0) return; const u = min(0.998, abs(d) / TAU), n = 26;
    const path = (r1, k) => { c.beginPath(); c.arc(0, 0, r1, a0, a1, d < 0); for (let i = n; i >= 0; i--) { const q = a0 + d * i / n, l = r1 * (1 - k * sin(PI * Math.pow(i / n, 1.8))); c.lineTo(cos(q) * l, sin(q) * l); } };
    const g = (f) => { if (!c.createConicGradient) return f[1]; const q = c.createConicGradient(min(a0, a1), 0, 0); f.forEach((v, i) => q.addColorStop((d > 0 ? i / (f.length - 1) : 1 - i / (f.length - 1)) * u, v)); return q; };
    c.save(); c.translate(x, y); c.globalAlpha = al * 0.55; c.fillStyle = g(['rgba(8,6,16,0)', '#08060f', '#08060f']); path(r + 4, thick * 1.12); c.fill();
    c.globalAlpha = al; c.fillStyle = g(['rgba(255,255,255,0)', col, col, '#fff']); path(r, thick); c.fill();
    c.fillStyle = g(['rgba(255,255,255,0)', 'rgba(255,255,255,.5)', '#fff']); path(r, thick * 0.24); c.fill(); c.restore();
  }
  // 날이 지나가는 베기. 날이 닿는 순간에 맞는다. o: { a 가운데, half 벌린 각, side 도는 쪽, R, T, on(적) }
  const cutIn = (l, o) => { if (l.length > 3) l.shift(); l.push(Object.assign({ t: 0, p: 0, n: 0, hit: [], fade: 0.14, end: false }, o)); };
  const cutStep = (K, l, dt) => l.filter((s) => {
    s.t += dt; s.p = out(min(1, s.t / s.T));
    if (!s.end) K.foes().forEach((e) => {
      if (s.hit.includes(e)) return; const d = far(K, e); if (d > s.R + e.r) return;
      const w = d < e.r + 14 ? 9 : Math.asin(min(1, e.r / d)), q = K.turnTo(s.a, K.at(K.P, e.x, e.y)) * s.side; if (abs(q) > s.half + w || q - w > s.half * (2 * s.p - 1)) return;
      s.hit.push(e); if (s.on(e, s) && !e.box) s.n++;
    });
    if (s.t >= s.T && !s.end) { s.end = true; if (s.done) s.done(s); }
    return s.t < s.T + s.fade;
  });
  const edgeAt = (s) => s.a + s.side * s.half * (2 * s.p - 1); // 지금 날이 있는 각
  const drawCut = (K, s, col, thick) => { const a1 = edgeAt(s), a0 = s.a - s.side * s.half; moon(K.c, K.P.x, K.P.y - 6, abs(a1 - a0) > 4.6 ? a1 - s.side * 4.6 : a0, a1, s.R + 6, thick, col, s.end ? max(0, 1 - (s.t - s.T) / s.fade) * 0.9 : 0.95); };

  /* ---------- 그림자 단검 ---------- */
  FORMS.shade = (K) => {
    const q = N.shade, L = [], VIO = '#a24dff', LIT = '#e7a6ff'; let side = 1;
    const DARK = { body: '#2c1348', pad: '#45206e', skin: '#1c0b30', cape: '#180926', hood: '#180926', belt: '#45206e', hand: '#2c1348', eye: '#ffd6ff', w: 'dagger', wc: '#f0b8ff', side: 1, ph: 0, mv: false }, RIM = { body: VIO, pad: VIO, skin: VIO, cape: VIO, hood: VIO, belt: VIO, hand: VIO, eye: VIO, w: 'dagger', wc: VIO, side: 1, ph: 0, mv: false };
    // 적 e의 a 쪽에 그림자를 하나 세운다. wait초 뒤에 찌른다. run: 적을 꿰뚫고 달려 나간다
    function call(e, a, v, o) { if (L.length > 23) L.shift(); const s = Object.assign({ e, a, v, t: 0, wait: 0, T: 0.3, run: false, fin: false, kind: 'back', hit: [], did: false, x: 0, y: 0, x0: 0, y0: 0, z: e.r + q.off }, o); stand(s); L.push(s); return s; }
    function stand(s) { s.x = s.x0 = K.clamp(s.e.x + cos(s.a) * s.z, 22, K.W.w - 22); s.y = s.y0 = K.clamp(s.e.y + sin(s.a) * s.z, 44, K.W.h - 20); s.dir = K.at({ x: s.x, y: s.y }, s.e.x, s.e.y); }
    function stab(s) { s.did = true; K.smash(s.x, s.y, 16); hitFrom(K, s.x, s.y, s.e, s.v, s.kind, 0, s.fin); }
    const next = (s) => { const l = K.near2(s.x, s.y, 150).filter((e) => e.aw || far(K, e) < q.far); return l.reduce((m, e) => (!m || hypot(e.x - s.x, e.y - s.y) < hypot(m.x - s.x, m.y - s.y) ? e : m), null); };
    function shape(s) {
      const c = K.c, t = s.t, up = s.wait ? K.clamp((t + s.wait) / s.wait, 0, 1) : 1, al = t < 0 ? 1 : K.clamp((s.T - t) / (s.T * 0.5), 0, 1), lunge = t < 0 ? 0.999 : s.run ? 0.5 : max(0.001, 0.62 - t * 2.6);
      c.globalAlpha = al; K.el(s.x, s.y + 9, 17, 7.5, VIO); K.el(s.x, s.y + 9, 14.5, 5.8, '#140720'); // 발밑의 그림자 웅덩이
      const body = (x, y, k) => { c.save(); c.translate(x, y + 9); c.scale(1, up); c.translate(0, -9); c.globalAlpha = al * k; RIM.a = DARK.a = s.dir; RIM.sw = DARK.sw = lunge; RIM.s = 1.17; K.fig(c, 0, 1.5, RIM); if (k > 0.9) K.fig(c, 0, 0, DARK); c.restore(); };
      if (s.run && t > 0) for (let i = 3; i > 0; i--) body(s.x - cos(s.dir) * i * 15, s.y - sin(s.dir) * i * 15, 0.46 - i * 0.12);
      body(s.x, s.y, 1); c.globalAlpha = 1;
    }
    function mark(s) { // 찌른 자국. 몸보다 위에 그린다
      if (s.t < 0) return; const c = K.c, t = s.t, l = s.z + s.e.r + 16;
      if (s.run) { const d = hypot(s.x - s.x0, s.y - s.y0); spike(c, s.x0, s.y0 - 8, s.dir, d + 20, 9, LIT, K.clamp((s.T - t) / 0.16, 0, 1)); } else if (t < 0.15) spike(c, s.x + cos(s.dir) * 10, s.y - 8 + sin(s.dir) * 10, s.dir, l * (0.72 + min(1, t * 14) * 0.28), s.fin ? 8 : 6, LIT, 1 - t / 0.15);
    }
    return {
      dmg: q.hero,
      swing({ t, fin, R, v, off, inR }) {
        side = -side; const P = K.P, l = K.foes().filter((e) => e !== t && !e.box && far(K, e) < q.far * K.wide() + e.r).sort((a, b) => far(K, a) - far(K, b)).slice(0, q.n - 1); l.unshift(t);
        l.forEach((e, i) => { const s = call(e, K.at(P, e.x, e.y) + side * (i % 2 ? -0.4 : 0.4) * (fin ? 0.5 : 1), v * q.dark / q.hero, { fin }); if (fin) { s.run = true; s.z = e.r + 34; stand(s); s.T = q.run + 0.2; } else stab(s); });
        if (fin) K.snd('dash', { gain: 0.8, rate: 1.3 });
        return K.foes().filter((e) => e === t || (inR(e, R + 12) && (P.ring || off(e) < (fin ? 0.62 : 0.35))));
      },
      skill({ t, full }) { // 둘레의 모든 적 뒤에서 한꺼번에 일어선다. 적이 적으면 남는 그림자가 한 적을 에워싼다
        const P = K.P, l = K.foes().filter((e) => !e.box && (e.aw || far(K, e) < q.far) && far(K, e) < q.skillR * K.wide() + e.r).sort((a, b) => far(K, a) - far(K, b)).slice(0, q.skillN); if (!l.length && t) l.push(t); if (!l.length) return false;
        const per = min(5, max(1, Math.floor(q.skillN / l.length))); l.forEach((e) => { const a = K.at(P, e.x, e.y); for (let i = 0; i < per; i++) call(e, a + i * TAU / per, K.st.atk * full * q.skill * (i ? q.more : 1), { t: -q.rise, wait: q.rise, T: 0.42, fin: true }); });
        K.show({ k: 'ring', x: P.x, y: P.y, r: min(q.skillR * K.wide(), 60 + far(K, l[l.length - 1])), T: 0.3, col: VIO }); P.sw = 1; P.swA = P.a; K.snd('dodge', { gain: 0.5, rate: 0.7 }); return true;
      },
      step(dt) {
        let all = 0;
        for (let i = L.length - 1; i >= 0; i--) {
          const s = L[i], was = s.t; s.t += dt; if (s.t >= s.T) { L.splice(i, 1); continue; }
          if (!s.did && (s.e.hp <= 0 || s.e.gone) && !s.run) { const e = next(s); if (e) { s.e = e; s.z = e.r + q.off; } }
          if (s.t < 0) { stand(s); continue; }
          if (!s.run) { if (!s.did) { stand(s); stab(s); all++; } continue; }
          const k = min(1, s.t / q.run), k0 = min(1, max(0, was) / q.run); if (k0 >= 1) continue; const len = s.z * 2 + 12, x = s.x, y = s.y; s.x = s.x0 + cos(s.dir) * len * out(k); s.y = s.y0 + sin(s.dir) * len * out(k);
          K.foes().forEach((e) => { if (!s.hit.includes(e) && gap(e, x, y - 6, s.x, s.y - 6) < e.r + 11) { s.hit.push(e); hitFrom(K, s.x0, s.y0, e, e === s.e ? s.v : s.v * q.pass, s.kind, 0, true); } });
        }
        if (all) { K.freeze(0.07); if (!K.calm) K.quake(7); K.snd('kill', { gain: 0.5, rate: 1.4 }); K.buzz(25); }
      },
      over() { if (K.P.dead) return; L.forEach(shape); L.forEach(mark); },
      arc() { const P = K.P, p = 1 - P.sw; if (P.sw > 0.25) (P.fin ? [-0.34, 0, 0.34] : [P.side * 0.1]).forEach((a) => spike(K.c, P.x + cos(P.swA + a) * 12, P.y - 7 + sin(P.swA + a) * 12, P.swA + a, 30 + p * 26 * K.wide() + (P.fin ? 12 : 0), 5, '#d9c4ff', min(1, P.sw * 1.5))); },
      move: (t, d) => (t.k !== 'mob' && !t.box ? undefined : d < 40 * K.wide() + t.r ? [0, 0] : K.go(t, 34 + t.r)), // 졸개에게는 바로 붙고, 센 적에게는 나도 등 뒤로 돌아 그림자와 앞뒤에서 찌른다
    };
  };

  /* ---------- 되돌아오는 단검 ---------- */
  FORMS.recall = (K) => {
    const q = N.recall, L = [], GOLD = '#ffd27a', PINK = '#ff8ce6'; let wait = 0, roll = false, got = 0, gotT = 0; // L의 m: 0 날아간다, 1 꽂혀 있다, 2 돌아온다
    const stuck = () => L.some((b) => b.m === 1 && !b.own);
    function toss(a, v, o) { if (L.length > 23) return; const P = K.P; L.push(Object.assign({ m: 0, x: P.x + cos(a) * 12, y: P.y - 6 + sin(a) * 12, a, v, e: null, left: q.reach * 50, sp: q.v, t: 0, hit: [], kind: 'atk', fin: false, own: 0, lean: K.rnd(-0.3, 0.3), px: P.x, py: P.y }, o)); }
    function call() { // 전부 뽑혀 돌아온다
      let n = 0; L.forEach((b) => { if (b.m === 2) return; if (b.m === 0 && !b.own && b.t < 0.08) return; b.m = 2; b.t = 0; b.sp = 60; b.hit = []; b.own = 0; n++; }); wait = 0; if (!n) return; got = 0;
      K.show({ k: 'ring', x: K.P.x, y: K.P.y - 6, r: 44, T: 0.25, col: PINK }); K.snd('slit', { gain: 1, rate: 0.75 }); K.snd('dash', { gain: 0.7, rate: 1.2 }); if (n > 5) K.buzz(20);
    }
    function dagger(b, x, y, a, z, col) { const c = K.c; c.save(); c.translate(x, y); c.rotate(a); c.scale(z, z); c.fillStyle = 'rgba(12,6,20,.85)'; c.beginPath(); c.moveTo(-3, -3.4); c.lineTo(9, -7.5); c.lineTo(12, -5); c.lineTo(28, 0); c.lineTo(12, 5); c.lineTo(9, 7.5); c.lineTo(-3, 3.4); c.fill(); K.blade('dagger', col); c.restore(); }
    return {
      reach: q.reach,
      swing({ t, fin, v }) {
        const P = K.P, a = K.at({ x: P.x, y: P.y }, t.x, t.y), n = P.ring ? 6 : fin ? 3 : 1;
        for (let i = 0; i < n; i++) toss(a + (P.ring ? i * TAU / 6 : [0, 0.26, -0.26][i]), v * (i ? q.side : 1), { e: i ? null : t, fin });
        return [];
      },
      skill({ full, m }) { // 꽂힌 것은 바로 돌아오고, 열두 자루가 사방으로 나갔다가 곧 돌아온다
        call(); const P = K.P; for (let i = 0; i < q.skillN; i++) toss(P.a + i * TAU / q.skillN, K.st.atk * q.skill * full / q.out, { own: q.skillW, left: q.skillR * m, sp: 780, kind: full > 1 ? 'back' : 'skill', fin: true }); P.sw = 1; P.swA = P.a; return true;
      },
      step(dt) {
        const P = K.P; if (P.roll && !roll) call(); roll = !!P.roll; if ((gotT -= dt) <= 0) got = 0;
        if (stuck()) { wait += dt; if (wait >= q.wait || L.filter((b) => b.m < 2 && !b.own).length >= q.max) call(); } else wait = 0;
        for (let i = L.length - 1; i >= 0; i--) {
          const b = L[i]; b.t += dt;
          if (b.m === 1) { if (b.own && b.t > b.own) { b.m = 2; b.t = 0; b.sp = 60; b.hit = []; if (!b.mute) K.snd('slit', { gain: 0.8, rate: 0.8 }); b.own = 0; } continue; }
          const x = b.x, y = b.y; K.smash(x, y + 6, 15);
          if (b.m === 0) {
            if (b.t > 1) b.e = null; if (b.e && (b.e.hp <= 0 || b.e.gone)) b.e = K.near2(x, y, 130).find((e) => !b.hit.includes(e) && abs(K.turnTo(b.a, K.at(b, e.x, e.y))) < 1) || null; // 날아가는 사이에 쓰러지면 다음 적을 찾는다
            if (b.e && !b.hit.includes(b.e)) { const w = K.turnTo(b.a, atan2(b.e.y - 6 - y, b.e.x - x)); b.a += K.clamp(w, -14 * dt, 14 * dt); b.left = max(b.left, hypot(b.e.x - x, b.e.y - y) + b.e.r); }
            const go = min(b.left, b.sp * dt); b.x += cos(b.a) * go; b.y += sin(b.a) * go; b.left -= go;
            K.foes().forEach((e) => { if (b.hit.includes(e) || gap(e, x, y, b.x, b.y) > e.r + 9) return; b.hit.push(e); if (e === b.e) b.left = min(b.left, e.r + q.past); hitFrom(K, x, y, e, b.v * q.out, b.kind, 15, b.fin); });
            if (b.e && !b.hit.includes(b.e) && gap(b.e, x, y, b.x, b.y) < b.e.r + 9) { b.hit.push(b.e); b.left = min(b.left, b.e.r + q.past); } // 적이 아닌 것이나 칠 수 없게 된 것을 노렸으면 지나쳐 가서 꽂힌다
            const wall = b.x < 24 || b.y < 44 || b.x > K.W.w - 24 || b.y > K.W.h - 20; if (b.left > 0.5 && !wall) continue;
            b.x = K.clamp(b.x, 24, K.W.w - 24); b.y = K.clamp(b.y, 44, K.W.h - 20); b.m = 1; b.t = 0; K.burst(b.x, b.y + 4, '#a89a84', 3, 70); continue;
          }
          const d = hypot(P.x - x, P.y - 6 - y); b.a = atan2(P.y - 6 - y, P.x - x); b.sp = min(1050, b.sp + 5200 * dt); const go = min(d, b.sp * dt); b.x += cos(b.a) * go; b.y += sin(b.a) * go;
          K.foes().forEach((e) => { if (b.hit.includes(e) || gap(e, x, y, b.x, b.y) > e.r + 12) return; b.hit.push(e); if (hitFrom(K, x, y, e, b.v * q.back, 'back', 0, b.fin)) K.snd('hit'); });
          if (d - go < 16) { L.splice(i, 1); got++; gotT = 0.3; K.burst(P.x, P.y - 8, PINK, 2, 90); if (got < 7) K.snd('slit', { gain: 0.32, rate: 1 + got * 0.08 }); if (got === 6) { K.show({ k: 'star', x: P.x, y: P.y - 8, r: 40, T: 0.18, col: PINK }); if (!K.calm) K.quake(4); } }
        }
      },
      under() { // 바닥에 꽂힌 단검. 손잡이가 위로 섰다
        const c = K.c, P = K.P, near = !P.dead && wait > q.wait - q.warn, k = near ? (wait - q.wait + q.warn) / q.warn : 0; if (!P.dead && stuck()) K.foot(28, K.clamp(wait / q.wait, 0, 1), near ? '#fff' : PINK, near ? 3.4 : 2.2);
        L.forEach((b) => { if (b.m !== 1) return; if (near || b.own) { c.globalAlpha = 0.25 + 0.45 * k; c.strokeStyle = PINK; c.lineWidth = 1.5 + 2 * k; c.beginPath(); c.moveTo(b.x, b.y); c.lineTo(P.x, P.y); c.stroke(); } c.globalAlpha = 1; K.el(b.x, b.y + 4, 11, 5, 'rgba(0,0,0,.5)'); K.el(b.x, b.y + 3.5, 7.5, 3.2, near ? '#fff' : 'rgba(255,140,230,.85)'); });
      },
      over() {
        const c = K.c, dead = K.P.dead, near = !dead && wait > q.wait - q.warn;
        L.forEach((b) => {
          if (dead && b.m !== 1) return;
          if (b.m === 1) { const j = near && !K.calm ? sin(K.W.t * 60 + b.x) * 0.1 : 0, pop = max(0, 1 - b.t * 9) * 0.3; c.save(); c.beginPath(); c.rect(b.x - 30, b.y - 44, 60, 47); c.clip(); dagger(b, b.x - sin(b.lean) * 24, b.y - 24 - cos(b.lean) * 2, PI / 2 - b.lean * 0.8 + j + pop, 1.22, near ? '#fff' : GOLD); c.restore(); return; } // 날 끝은 바닥에 묻혀 있다
          const back = b.m === 2, l = back ? min(86, 14 + b.sp * 0.085) : min(54, hypot(b.x - b.px, b.y - b.py)); spike(c, b.x - cos(b.a) * l, b.y - sin(b.a) * l, b.a, l + 14, back ? 8 : 5, back ? PINK : GOLD, back ? 0.85 : 0.7); dagger(b, b.x - cos(b.a) * 10, b.y - sin(b.a) * 10, b.a, back ? 1.35 : 1.15, back ? '#ffe3fa' : GOLD);
        }); c.globalAlpha = 1;
      },
      arc: 0,
      move: (t, d) => (d < q.reach * 50 * 0.85 + t.r ? [0, 0] : undefined),
    };
  };

  /* ---------- 사슬 낫 ---------- */
  FORMS.hook = (K) => {
    const q = N.hook, C = [], S = [], M = [], G = [], D = [], BR = '#ffb056', IRON = '#d9e2ea'; // C 쓸고 있는 사슬, S 가까이 베기, M 끌려오는 적, G 낫이 박힌 큰 적, D 이번에 끌려온 적
    let heap = 0, tw = false, last = '', turn = 1, auto = 0, autoV = 0, spin = 0, head = null, home = null;
    const small = (e) => e.k === 'mob' && !e.box;
    function grab(e, s) { // 사슬이 적에게 닿았다
      if (!hit(K, e, s.v * (s.skill ? 1 : q.pull), s.kind, 0, s.fin)) return false; heap = q.hold; K.burst(e.x, e.y - 8, IRON, 3, 130); if (e.hp <= 0) return true;
      if (small(e)) { const d = far(K, e); if (d > q.drag + 12 && M.length < 24 && !M.some((m) => m.e === e)) { const a = K.turnTo(s.a, K.at(K.P, e.x, e.y)); K.stun(e, 0.5); D.push(e); M.push({ e, t: 0, T: s.pt, x: e.x, y: e.y, a: s.skill ? s.a + a : s.a + a * 0.4, d: q.drag + K.rnd(-4, 14) }); } } else if (G.length < 8 && !G.some((g) => g.e === e)) G.push({ e, t: 0 });
      return true;
    }
    function near(v, o) { // 모인 것을 크게 벤다. 낫이 박힌 적은 멀어도 뽑으며 벤다
      const R = 74 * K.wide() * q.near * (o.fin ? 1.25 : 1) * (o.big || 1), T = o.T || 0.13; cutIn(S, { a: K.P.a, side: (turn = -turn), half: o.fin || K.P.ring || o.skill ? PI : 2.2, R, T, fin: o.fin, on: (e, s) => hit(K, e, v * (D.includes(e) ? q.heap : 1), o.kind || 'atk', small(e) ? 105 : 20, o.fin), done: (s) => { if (s.n > 4) { K.freeze(0.05); if (!K.calm) K.quake(6); K.snd('blow', { gain: 0.6 }); } } });
      const s = S[S.length - 1]; if (G.length) { G.forEach((g) => { const e = g.e; if (e.hp <= 0 || e.gone) return; if (far(K, e) > 330) return; const a = K.at(K.P, e.x, e.y); s.hit.push(e); K.burst(e.x, e.y - 8, '#d8241a', 12, 260); K.show({ k: 'gash', x: e.x, y: e.y - 8, a: a + PI, r: 34 + e.r, T: 0.28, col: BR }); hit(K, e, v, o.kind || 'atk', 0, o.fin); home = { x: e.x, y: e.y - 8, t: 0, T: 0.15, v, fin: o.fin, hit: [e] }; }); K.snd('crit', { gain: 0.8 }); G.length = 0; }
      heap = 0;
    }
    function links(x0, y0, x1, y1, bend) { // 사슬: 어두운 줄 위에 고리를 띄엄띄엄 얹는다
      const c = K.c, dx = x1 - x0, dy = y1 - y0, mx = (x0 + x1) / 2 - dy * bend, my = (y0 + y1) / 2 + dx * bend; c.lineCap = 'butt'; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(mx, my, x1, y1); c.strokeStyle = '#1a1009'; c.lineWidth = 7.5; c.stroke(); c.strokeStyle = BR; c.lineWidth = 2; c.stroke(); c.setLineDash([6, 4]); c.lineWidth = 5; c.stroke(); c.strokeStyle = '#fff1cf'; c.lineWidth = 1.6; c.stroke(); c.setLineDash([]);
    }
    function sickle(x, y, a, z, sd) { // 사슬 끝의 낫. a 는 사슬이 뻗은 쪽, sd 는 도는 쪽
      const c = K.c; c.save(); c.translate(x, y); c.rotate(a); c.scale(z, z * sd); const p = (w) => { c.beginPath(); c.moveTo(-5 - w, -5 - w); c.lineTo(7, -7 - w); c.quadraticCurveTo(25 + w, 0, 15, 27 + w * 1.6); c.quadraticCurveTo(13 - w, 9, -5 - w, 4 + w); c.closePath(); c.fill(); };
      c.fillStyle = '#1a1009'; p(2.4); c.fillStyle = IRON; p(0); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(7, -6); c.quadraticCurveTo(24, 0, 15, 26); c.quadraticCurveTo(19, 4, 5, -3); c.fill(); K.el(-3, -1, 4.4, 4.4, BR); K.el(-3, -1, 1.7, 1.7, '#1a1009'); c.restore();
    }
    return {
      reach: q.reach,
      swing({ t, fin, v, R }) {
        const P = K.P, two = tw && !(P.tw > 0), mode = two && last ? last : heap > 0 && (G.length || M.length || K.near2(P.x, P.y, 74 * K.wide() * q.near).length) ? 'cut' : 'pull'; last = mode; tw = false;
        if (mode === 'cut') { near(v * q.cut, { fin, T: min(0.15, P.cd > 0 ? P.cd * 0.35 : 0.13) }); return []; }
        if (!two) P.cd *= q.gap; const T = two ? 0.12 : K.clamp(P.cd * 0.46, 0.07, 0.17); if (C.length > 2) C.shift(); turn = -turn;
        if (!two) D.length = 0; C.push({ t: 0, p: 0, T, pt: T, a: P.a, half: P.ring ? PI : q.half * (fin ? 1.9 : 1), side: turn, R, v, fin, kind: 'atk', hit: [], e: t, lag: 0 }); K.snd('dash', { gain: 0.9, rate: 0.9 }); return [];
      },
      skill({ full, m }) { // 사슬을 한 바퀴 돌려 모두 끌어온 뒤 벤다
        const P = K.P; M.forEach((m) => { m.e.z = 0; }); C.length = M.length = D.length = 0; turn = -turn; C.push({ t: 0, p: 0, T: 0.3, pt: 0.16, a: P.a, half: PI, side: turn, R: q.skillR * m, v: K.st.atk * q.skill * full, fin: true, kind: 'skill', hit: [], e: null, lag: 0, skill: true }); auto = 0.5; autoV = K.st.atk * q.skillCut * full; P.cd = max(P.cd, 0.62); P.sw = 1; P.swA = P.a; K.smash(P.x, P.y, q.skillR * m); K.snd('dash', { gain: 1, rate: 0.7 }); return true;
      },
      step(dt) {
        const P = K.P; tw = P.tw > 0; heap = max(0, heap - dt); spin += dt * (K.aim(230) ? 11 : 2.5);
        for (let i = C.length - 1; i >= 0; i--) {
          const s = C[i], was = s.p; s.t += dt; s.p = min(1, s.t / s.T); const rr = s.R * min(1, 0.35 + s.p * 2.2), sa = s.a + s.side * s.half * (2 * s.p - 1); if (was < 1) K.smash(P.x + cos(sa) * (rr - 12), P.y + sin(sa) * (rr - 12), 28);
          if (was < 1) K.foes().forEach((e) => { if (s.hit.includes(e)) return; const d = far(K, e); if (d > rr + e.r + 4) return; const w = d < e.r + 14 ? 9 : Math.asin(min(1, (e.r + 5) / d)), b = K.turnTo(s.a, K.at(P, e.x, e.y)) * s.side; if (abs(b) > s.half + w || b - w > s.half * (2 * s.p - 1)) return; s.hit.push(e); grab(e, s); });
          if (s.p >= 1 && was < 1) { const e = s.e; if (e && !s.hit.includes(e) && e.hp > 0 && !e.gone && far(K, e) < s.R + e.r + 30) { s.hit.push(e); grab(e, s); } if (s.hit.length > 3) { K.freeze(0.03); K.snd('pull', { gain: 0.35, rate: 1.9 }); } } // 노린 적이 걸어서 비켜났어도 마지막에는 걸린다
          if (s.t > s.T + 0.13) C.splice(i, 1);
        }
        for (let i = M.length - 1; i >= 0; i--) { // 끌려온다. 내가 걷는 만큼 따라온다
          const m = M[i], e = m.e; m.t += dt; const k = min(1, m.t / m.T), u = k * k * (3 - 2 * k); if (e.hp <= 0 || e.gone) { M.splice(i, 1); continue; } e.kx = e.ky = 0; e.x = m.x + (P.x + cos(m.a) * m.d - m.x) * u; e.y = m.y + (P.y + sin(m.a) * m.d - m.y) * u; e.z = k < 1 ? sin(k * PI) * 15 : 0; K.fit(e); if (k >= 1) M.splice(i, 1);
        }
        for (let i = G.length - 1; i >= 0; i--) { const g = G[i]; g.t += dt; if (g.e.hp <= 0 || g.e.gone || g.t > q.hold || far(K, g.e) > 330) G.splice(i, 1); }
        if (auto > 0 && (auto -= dt) <= 0) near(autoV, { fin: true, kind: 'skill', skill: true, big: 1.15, T: 0.18 });
        const l = cutStep(K, S, dt); S.length = 0; l.forEach((s) => S.push(s));
        if (home) { const h = home, x = h.px == null ? h.x : h.px, y = h.px == null ? h.y : h.py; h.t += dt; const k = min(1, h.t / h.T); h.px = h.x + (P.x - h.x) * k * k; h.py = h.y + (P.y - 8 - h.y) * k * k; K.foes().forEach((e) => { if (!h.hit.includes(e) && gap(e, x, y, h.px, h.py) < e.r + 10) { h.hit.push(e); hit(K, e, h.v * 0.5, 'atk', 0, h.fin); } }); if (k >= 1) home = null; }
      },
      look: () => ({ w: '' }),
      over() {
        const c = K.c, P = K.P, hx = P.x + cos(P.a) * 7, hy = P.y - 9, cx = P.x, cy = P.y - 6; let busy = false; if (P.dead) return;
        K.el(hx, hy, 3.6, 3.6, '#c49a7a');
        C.forEach((s) => { // 사슬이 쓸고 간 자리와 낫
          busy = true; const p = s.p, b = s.a + s.side * s.half * (2 * p - 1), done = s.t > s.T ? (s.t - s.T) / 0.13 : 0, r = (s.R - 12) * min(1, 0.35 + p * 2.2) * (1 - done * done * 0.7); if (!done) moon(c, cx, cy, s.a - s.side * s.half * (s.half > 2 ? 2 * p - 1 > 0 ? 1 - 2 * p * 0.5 : 1 : 1), b, r + 14, 0.3, BR, 0.5); else moon(c, cx, cy, s.a - s.side * min(s.half, 2.4), b, s.R + 2, 0.3, BR, 0.5 * (1 - done));
          const x = cx + cos(b) * r, y = cy + sin(b) * r; links(hx, hy, x, y, -0.12 * s.side * (1 - done)); sickle(x, y, b, s.skill || s.fin ? 1.5 : 1.25, s.side);
        });
        M.forEach((m) => { const e = m.e; c.globalAlpha = 0.9; links(hx, hy, e.x, e.y - 8 - e.z, 0); c.globalAlpha = 1; });
        G.forEach((g) => { busy = true; const e = g.e, a = atan2(e.y - 8 - hy, e.x - hx), j = K.calm ? 0 : sin(K.W.t * 70) * 1.2; links(hx, hy, e.x - cos(a) * e.r * 0.4, e.y - 8 - sin(a) * e.r * 0.4 + j, 0); sickle(e.x - cos(a) * e.r * 0.5, e.y - 8 - sin(a) * e.r * 0.5, a, 1.3, turn); }); // 박힌 채로 팽팽하다
        S.forEach((s) => { busy = true; drawCut(K, s, BR, 0.52); if (s.end) return; const a = edgeAt(s), r = s.R - 14; links(hx, hy, cx + cos(a) * r, cy + sin(a) * r, 0); sickle(cx + cos(a) * r, cy + sin(a) * r, a, s.fin ? 1.9 : 1.6, s.side); });
        if (home && home.px != null) { busy = true; const a = atan2(home.y - hy, home.x - hx); links(hx, hy, home.px, home.py, 0.1); sickle(home.px, home.py, a, 1.45, turn); }
        if (busy) return; const on = K.aim(230); // 쉬는 동안: 적이 가까우면 머리 위에서 돌리고, 없으면 늘어뜨린다
        if (on) { const x = P.x + cos(spin) * 25, y = P.y - 30 + sin(spin) * 9.5; c.globalAlpha = 0.35; c.strokeStyle = IRON; c.lineWidth = 7; c.beginPath(); c.ellipse(P.x, P.y - 30, 25, 9.5, 0, spin - 1.7, spin); c.stroke(); c.globalAlpha = 1; links(hx, hy, x, y, 0.05); sickle(x, y, spin, 0.85, 1); } else { const s = cos(P.a) >= 0 ? 1 : -1, w = sin(spin) * 2.5; links(P.x - s * 8, P.y - 9, P.x - s * 15 + w, P.y + 3, 0.15 * s); sickle(P.x - s * 15 + w, P.y + 3, PI / 2, 0.8, s); }
      },
      arc: 0,
      move: (t, d) => (d < K.reach() * 0.85 + t.r ? [0, 0] : K.go(t, K.reach() * 0.8 + t.r)),
      end() { M.forEach((m) => { m.e.z = 0; }); },
    };
  };

  /* ---------- 불어나는 낫 ---------- */
  FORMS.swell = (K) => {
    const q = N.swell, S = [], R0 = []; let g = 1, gv = 1, keep = 0, side = 1, pop = 0; // g: 다음 공격의 크기, gv: 손에 보이는 크기, R0: 밖으로 번지는 선
    const tone = (v) => (v >= q.full ? '#ffe98a' : v > 1.55 ? '#7df5c4' : '#79d9f2'), wide = () => 1 + (g - 1) * q.far;
    function grow(n) { // 벤 수만큼 커진다
      if (!n) return; const was = g; g = min(q.max, 1 + q.per * n); keep = q.keep; if (g > was + 0.25) { pop = 1; K.snd('ready', { gain: 0.16 + g * 0.1, rate: 1.7 - g * 0.3 }); } if (g >= q.full && was < q.full) { K.show({ k: 'ring', x: K.P.x, y: K.P.y - 6, r: 60, T: 0.3, col: tone(g) }); K.buzz(20); }
    }
    const line = (r, v, hit0) => { if (R0.length > 2) R0.shift(); R0.push({ r0: r, r1: r * 1.28, t: 0, v, hit: hit0.slice() }); };
    return {
      get reach() { return g; }, dmg: q.dmg,
      swing({ t, fin, R, v }) {
        const P = K.P, g0 = g, big = g >= q.full, half = P.ring || big ? PI : min(PI, (1.5 + (g - 1) * 0.9) * (fin ? 1.6 : 1)); side = -side;
        cutIn(S, { a: P.a, side, half, R, T: 0.1 + 0.045 * g, fade: 0.1 + g * 0.05, g, fin, big, on: (e) => hit(K, e, v * (1 + (g0 - 1) * q.grow), 'atk', -70 * (fin ? FIN.kb : 1), fin), done: (s) => { if (!s.hit.includes(t) && t.hp > 0 && !t.gone && far(K, t) < R + t.r + 30) { s.hit.push(t); if (s.on(t) && !t.box) s.n++; } if (big) { line(R, v * q.line, s.hit); if (!K.calm) K.quake(8); K.freeze(0.05); K.snd('blow', { gain: 0.9, rate: 0.9 }); } else if (s.n > 3 && !K.calm) K.quake(3); grow(s.n); } });
        if (g > 1.5) K.snd('crit', { gain: 0.3 + g * 0.16, rate: 1.25 - g * 0.16 }); return [];
      },
      skill({ full, m }) { // 지금 크기로 한 바퀴. 맞은 적은 끌려오고, 그 수만큼 다음 낫이 커진다
        const P = K.P, r = 175 * m * wide(), v = K.st.atk * q.skill * full; side = -side; K.smash(P.x, P.y, r); cutIn(S, { a: P.a + PI, side, half: PI, R: r, T: 0.24, fade: 0.25, g: max(g, 1.8), fin: true, big: true, on: (e) => hit(K, e, v, 'skill', -420, true), done: (s) => { line(r, 0, s.hit); grow(s.n); if (!K.calm) K.quake(8); } }); P.sw = 1; P.swA = P.a; return true;
      },
      step(dt) {
        const P = K.P, A = P.art, h = ART.scythe[2]; keep -= dt; if (keep <= 0) g = max(1, g - dt * 5); pop = max(0, pop - dt * 4); gv += (g - gv) * min(1, dt * (g > gv ? 16 : 9));
        if (A.n >= h.n && !P.ult && g > 1.05 && A.h > 0 && A.h + dt > 0.35 && K.near2(P.x, P.y, h.r * K.wide() * 0.85).some((e) => e.aw)) { // 대수확도 커진 만큼 넓게 벤다
          const r = h.r * K.wide() * wide(); A.n = A.h = 0; K.R.soul = 0; side = -side; K.txt(P.x, P.y - 62, '대수확', h.c, 30); K.heal(K.st.hp * h.heal / 100); P.fin = true; P.sw = 1; P.swA = P.a; K.freeze(0.06); K.snd('kill'); K.buzz(40);
          cutIn(S, { a: P.a, side, half: PI, R: r, T: 0.26, fade: 0.3, g: q.max, fin: true, big: true, on: (e) => hit(K, e, K.st.atk * q.reap, 'skill', 120, true), done: (s) => { line(r, 0, s.hit); grow(s.n); if (!K.calm) K.quake(12); } });
        }
        const l = cutStep(K, S, dt); S.length = 0; l.forEach((s) => S.push(s));
        for (let i = R0.length - 1; i >= 0; i--) { const s = R0[i]; s.t += dt; const r = s.r0 + (s.r1 - s.r0) * out(min(1, s.t / 0.16)); if (s.v) K.near2(P.x, P.y, r).forEach((e) => { if (!s.hit.includes(e)) { s.hit.push(e); hit(K, e, s.v, 'skill', 40, false); } }); if (s.t > 0.3) R0.splice(i, 1); }
      },
      look: () => ({ w: '' }),
      over() {
        const c = K.c, P = K.P, cx = P.x, cy = P.y - 6; if (P.dead) return;
        R0.forEach((s) => { const p = min(1, s.t / 0.3), r = s.r0 + (s.r1 - s.r0) * out(min(1, s.t / 0.16)); c.globalAlpha = 1 - p; [[9, 'rgba(8,6,16,.55)'], [5.5, '#ffe98a'], [2, '#fff']].forEach(([w, col]) => { c.lineWidth = w; c.strokeStyle = col; c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.stroke(); }); });
        S.forEach((s) => drawCut(K, s, tone(s.g), 0.34 + s.g * 0.09)); c.globalAlpha = 1;
        const s = S.find((o) => !o.end) || S[S.length - 1], rest = cos(P.a) >= 0 ? -2.25 : -0.9, a = s ? edgeAt(s) : rest, sd = s ? s.side : cos(P.a) >= 0 ? -1 : 1, z = s ? max(gv, (s.R - 6) / 47) : gv * 1.08 + pop * 0.3, x = P.x + cos(a) * 9, y = P.y - 7 + sin(a) * 7;
        c.lineCap = 'round'; c.lineWidth = 4.2; c.strokeStyle = K.R.eq.a ? '#7d776e' : '#5f4a3c'; c.beginPath(); c.moveTo(P.x + cos(a) * 4, P.y - 11); c.lineTo(x, y); c.stroke(); // 팔
        c.save(); c.translate(x, y); c.rotate(a); c.scale(z, z * sd); if (gv > 1.5 || s) [[30, 17], [20, 11]].forEach(([w, h]) => { c.globalAlpha = 0.16; K.el(26, 4, w, h, tone(s ? s.g : gv)); }); c.globalAlpha = 1; c.save(); c.scale(1.07, 1.1); c.translate(-1, -0.6); K.blade('scythe', '#0b0713'); c.restore(); K.blade('scythe', s ? '#fff' : tone(gv)); c.restore(); K.el(x, y, 3.2, 3.2, '#c49a7a');
      },
      arc: 0,
      move: (t, d) => (d < 46 + t.r ? [0, 0] : K.go(t, 42 + t.r)), // 커져도 무리 한가운데 가까이 붙어야 많이 벤다
    };
  };
}
