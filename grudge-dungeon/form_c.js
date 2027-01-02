/* 공격 모양이 바뀌는 전설 무기: 창과 철퇴 넷. 틀은 form.js, 빌려 쓰는 것은 field.js 의 FK.
 * rod 벼락 꽂는 창, spine 솟구치는 창, spiral 맴도는 망치, waves 세 겹 망치 */
'use strict';
Object.assign(UNI, {
  rod: { s: 'w', t: 'spear', n: '벼락 꽂는 창', p: '꽂힌 창끼리 번개로 이어짐', af: ['bolt', 'boltDmg'] },
  spine: { s: 'w', t: 'spear', n: '솟구치는 창', p: '찌른 줄을 따라 창이 솟음', af: ['wide', 'atkp'] },
  spiral: { s: 'w', t: 'mace', n: '맴도는 망치', p: '망치가 나선을 그리며 퍼짐', af: ['aspd', 'twin'] },
  waves: { s: 'w', t: 'mace', n: '세 겹 망치', p: '충격파가 세 겹으로 퍼짐', af: ['wide', 'cdmg'] },
});
{
  const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), hyp = Math.hypot;
  // 숫자는 전부 여기. 피해는 그 무기의 보통 공격 한 번을 1로 친 몫이고, 거리는 px, 시간은 초
  const C = {
    // hit 던진 창, link 번개 줄에 한 번 닿을 때, gap 같은 적에게 다시 닿기까지, bolt 세 번째 공격에 선 창마다 떨어지는 벼락
    rod: { reach: 1.8, hit: 0.6, link: 0.3, gap: 0.35, bolt: 0.7, boltR: 62, n: 5, life: 5, v: 1050, far: 250, arm: 300, z: 14, big: 3, bigLink: 1.6 },
    // hit 찌르기, pop 솟는 창, n 과 fin 솟는 수, step 사이, wait 하나마다 늦게, side 세 번째 공격에 옆줄까지의 거리
    spine: { reach: 1.25, hit: 0.5, pop: 0.58, n: 6, fin: 10, step: 42, wait: 0.05, r: 30, side: 38, big: 1.7 },
    // hit 망치 하나, T 도는 시간, r0 에서 r1 까지 퍼진다, v 도는 빠르기, gap 같은 적을 다시 칠 때까지, grow 하나를 칠 때마다 망치가 커지고 세지는 몫
    spiral: { reach: 3, hit: 0.7, T: 1.5, r0: 24, r1: 190, v: 560, gap: 0.5, z: 17, huge: 34, n: 10, big: 0.9, grow: 0.2, most: 1 }, // 스킬(big)만 유난히 세서 낮추고, 적 하나에게 약하던 것(hit)은 올렸다
    // hit 내리친 자리, k 겹마다의 피해, r 겹마다의 크기. 힘을 모았으면 K 와 R
    waves: { reach: 1.9, hit: 0.42, push: 40, k: [0.42, 0.34, 0.28], r: [80, 130, 180], K: [0.34, 0.24, 0.2, 0.17, 0.14], R: [95, 150, 205, 260, 315], wait: 0.12, v: 560, big: 2.6 },
  };
  const LIT = { bolt: '#ffd84a', hot: '#8fe6ff' }, DARK = '#170d06';
  const turn = (a, b) => { let q = (b - a) % TAU; if (q > Math.PI) q -= TAU; if (q < -Math.PI) q += TAU; return q; };
  const gapTo = (x1, y1, x2, y2, x, y) => { const dx = x2 - x1, dy = y2 - y1, k = clamp(((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy || 1), 0, 1); return hyp(x1 + dx * k - x, y1 + dy * k - y); };
  // 늦게 닿는 것들의 먹이. 멀리서 잠든 무리는 깨우지 않는다. 그래도 노리고 친 적(t)은 잠들어 있어도 맞는다
  const prey = (K, x, y, r, t) => K.near2(x, y, r).filter((e) => e.aw || e === t || hyp(e.x - K.P.x, e.y - K.P.y) < 200);
  const tipR = (K) => K.reach() * ART.spear[2].from, one = (K) => K.st.atk * K.st.wt.mul; // 창끝이 시작되는 거리, 보통 공격 한 번
  // 늦게 닿는 공격 하나. 그것을 낸 공격이 세 번째였는지를 되살려서 친다
  function land(K, e, v, kind, kb, fin, col) { const P = K.P, f = P.fin; let ok = false; P.fin = !!fin; K.aimed(col || '', () => { ok = K.strike(e, v, kind, kb); }); P.fin = f; if (ok) K.proc(e); return ok; }
  const smash = (K, x, y, r) => { if (K.smash) K.smash(x, y, r); };
  const room = (K, x, y) => x > 24 && y > 42 && x < K.W.w - 24 && y < K.W.h - 24 && !(K.W.pen && hyp(x - K.W.pen.x, y - K.W.pen.y) > K.W.pen.r);
  // 창 한 자루. 끝이 (0, 0)이고 오른쪽을 본다
  function lance(c, L, z, col) {
    c.lineCap = 'round'; c.strokeStyle = DARK; c.lineWidth = 7.5 * z; c.beginPath(); c.moveTo(-L, 0); c.lineTo(-18 * z, 0); c.stroke(); c.strokeStyle = '#a9743a'; c.lineWidth = 4 * z; c.stroke(); c.strokeStyle = 'rgba(255,240,200,.55)'; c.lineWidth = 1.3 * z; c.beginPath(); c.moveTo(-L, -1 * z); c.lineTo(-20 * z, -1 * z); c.stroke();
    c.beginPath(); c.moveTo(0, 0); c.lineTo(-15 * z, -8 * z); c.lineTo(-27 * z, 0); c.lineTo(-15 * z, 8 * z); c.closePath(); c.lineJoin = 'round'; c.strokeStyle = DARK; c.lineWidth = 3.5 * z; c.stroke(); c.fillStyle = col; c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(0, 0); c.lineTo(-15 * z, -8 * z); c.lineTo(-27 * z, 0); c.fill();
    c.fillStyle = '#d8402c'; c.fillRect(-31 * z, -4.5 * z, 5 * z, 9 * z);
  }

  /* ---------- 벼락 꽂는 창 ---------- */
  // 던진 창이 적을 꿰고 그 뒤에 꽂힌다. 꽂힌 차례대로 번개 줄이 이어지고, 줄의 끝은 늘 손에 있다: 걸어 다니면 줄이 함께 쓸고 간다
  FORMS.rod = (K) => {
    const T = C.rod, S = [], L = Array.from({ length: 8 }, () => ({ on: false, x: 0, y: 0, x2: 0, y2: 0, hot: false, z: 1 }));
    let bare = 0, chk = 0, pulse = 0;
    const standing = (q) => !q.fly && q.t < q.life;
    // 어디에 꽂을까: 노린 적을 꿰는 길 가운데, 다른 창과 겹치지 않고 새로 생기는 줄이 적을 많이 지나는 곳
    function spot(t) {
      const P = K.P, d = hyp(t.x - P.x, t.y - P.y) || 1, a = Math.atan2(t.y - P.y, t.x - P.x), l = K.foes().filter((e) => e.aw), lat = Math.asin(Math.min(0.5, (t.r * 0.6 + 4) / d)); let last = null, top = -1e9, best = null; S.forEach((q) => { if (q.fly || q.t < q.life) last = q; });
      for (let i = 0; i < 9; i++) {
        const b = a + [-1, 1, 0][i % 3] * lat, far = d + 34 + 44 * Math.floor(i / 3), x = P.x + Math.cos(b) * far, y = P.y + Math.sin(b) * far; let v = Math.random() * 0.4 - i * 0.02; if (!room(K, x, y)) v -= 4;
        S.forEach((q) => { const g = hyp(q.tx - x, q.ty - y); if (g < 52) v -= 3 - g / 26; }); if (last) { if (hyp(last.tx - x, last.ty - y) > T.far) v -= 2; else l.forEach((e) => { if (gapTo(last.tx, last.ty, x, y, e.x, e.y) < T.z + e.r) v += e === t ? 1.6 : 1; }); }
        if (v > top) { top = v; best = { x, y, a: b }; }
      }
      return best;
    }
    function toss(o) { const P = K.P; const q = { x: P.x, y: P.y, x0: P.x, y0: P.y, tx: o.x, ty: o.y, a: o.a, go: 0, len: hyp(o.x - P.x, o.y - P.y), fly: true, t: 0, life: T.life, hit: [], bz: 0, fl: 0, big: false, hot: false, fin: false, v: 0, z: 1, r: 13 }; Object.assign(q, o.q); S.push(q); while (S.length > 11) S.shift(); return q; }
    function plant(q) {
      const o = { x: q.x, y: q.y, r: 9 }; K.fit(o); q.fly = false; q.x = q.tx = o.x; q.y = q.ty = o.y; q.t = 0; q.fl = 0.18; K.burst(q.x, q.y + 4, '#9a8468', q.big ? 16 : 6, q.big ? 260 : 130); K.show({ k: 'ring', x: q.x, y: q.y + 4, r: q.big ? 70 : 24, T: 0.24, col: q.hot ? LIT.hot : LIT.bolt }); K.snd(q.big ? 'crash' : 'block', { gain: q.big ? 0.7 : 0.5, rate: 1.3 }); if (q.big && !K.calm) K.quake(7);
      const l = S.filter((p) => standing(p) && !p.big); for (let i = 0; i < l.length - T.n; i++) l[i].t = l[i].life; // 여섯째가 꽂히면 첫째가 스러진다
      if (q.fin || q.big) { let i = 0; pulse = 0.4; S.forEach((p) => { if (standing(p)) { p.bz = 0.02 + i++ * 0.05; p.bh = p.hot || q.hot; } }); }
    }
    function thunder(q) { // 선 창에 벼락이 떨어진다. 한 번에 여러 창 곁에 있어도 한 번만 맞는다
      q.fl = 0.3; K.snd('bolt'); K.burst(q.x, q.y - 10, '#ffe88a', 7, 260); if (!K.calm) K.quake(3);
      prey(K, q.x, q.y, T.boltR * K.wide() * (q.big ? 1.4 : 1)).forEach((e) => { if (K.W.t < (e.rodB || 0)) return; e.rodB = K.W.t + 0.3; K.zap(q.x, q.y - 34, e, K.st.wt.mul * T.bolt * FIN.dmg * (q.bh ? ART.spear[2].dmg : 1)); });
    }
    function wires() { // 지금 이어진 줄. 그리는 것과 맞는 것이 같은 줄을 본다
      let n = 0, p = null; const P = K.P, put = (a, x, y, hot, z) => { const s = L[n++]; s.on = true; s.x = a.x; s.y = a.y; s.x2 = x; s.y2 = y; s.hot = hot; s.z = z; };
      for (let i = 0; i < S.length && n < 7; i++) { const q = S[i]; if (!standing(q)) continue; if (p && hyp(p.x - q.x, p.y - q.y) < T.far * (q.big || p.big ? 1.5 : 1)) put(p, q.x, q.y, q.hot, q.big || p.big ? T.bigLink : 1); p = q; }
      if (p && !P.dead && hyp(p.x - P.x, p.y - P.y) < T.arm) put(p, P.x, P.y, p.hot, p.big ? T.bigLink : 1);
      for (; n < 8; n++) L[n].on = false;
    }
    function touch() {
      const W = K.W, v = one(K) * T.link * (1 + K.st.a.boltDmg / 100); let n = 0;
      if (L[0].on) K.foes().forEach((e) => { if (!e.aw || W.t < (e.rodT || 0)) return; let m = null; for (let i = 0; i < 8; i++) { const s = L[i]; if (s.on && gapTo(s.x, s.y, s.x2, s.y2, e.x, e.y) < T.z * s.z + e.r && (!m || s.z * (s.hot ? 2 : 1) > m.z * (m.hot ? 2 : 1))) m = s; } if (!m) return;
        e.rodT = W.t + T.gap; n++; if (K.strike(e, v * m.z * (m.hot ? ART.spear[2].dmg : 1), 'bolt') && Math.random() < 0.5) K.proc(e); }); // 자주 닿으니 옵션은 두 번에 한 번
      if (n) { pulse = Math.max(pulse, 0.1); if (n > 2) K.snd('bolt', { gain: 0.5 }); }
    }
    const wire = (c, s, j, k) => { // 굵은 번개 줄 하나
      const dx = s.x2 - s.x, dy = s.y2 - s.y, l = hyp(dx, dy) || 1, n = Math.max(2, Math.round(l / 16)), b = pulse > 0 ? 1.45 : 1; c.beginPath(); for (let i = 0; i <= n; i++) { const v = i && i < n ? Math.sin(i * 91.7 + k * 37.3 + s.x) * j : 0; c[i ? 'lineTo' : 'moveTo'](s.x + dx * i / n - dy / l * v, s.y - 15 + dy * i / n + dx / l * v); }
      c.strokeStyle = 'rgba(28,12,2,.6)'; c.lineWidth = 11 * b * s.z; c.stroke(); c.strokeStyle = s.hot ? '#3fc0f4' : '#ffb81e'; c.lineWidth = 7 * b * s.z; c.stroke(); c.strokeStyle = '#fffbe4'; c.lineWidth = 2.8 * b * s.z; c.stroke();
    };
    return {
      reach: T.reach, dmg: T.hit, arc: 0,
      swing(o) {
        const t = o.t, hot = hyp(t.x - K.P.x, t.y - K.P.y) >= tipR(K); bare = 0.16; const q = spot(t); toss({ x: q.x, y: q.y, a: q.a, q: { e: t, hot, fin: o.fin, v: o.v, z: o.fin ? 1.3 : 1, r: (o.fin ? 17 : 13) * K.wide(), max: hot || o.fin ? 99 : 3 } });
        return [];
      },
      skill(o) { // 커다란 창 하나가 줄의 기둥이 된다
        const P = K.P; let far = 300; while (far > 90 && !room(K, P.x + Math.cos(P.a) * far, P.y + Math.sin(P.a) * far)) far -= 20; bare = 0.3; for (let i = S.length; i--;) if (S[i].big) S[i].t = S[i].life;
        toss({ x: P.x + Math.cos(P.a) * far, y: P.y + Math.sin(P.a) * far, a: P.a, q: { e: o.t, big: true, hot: o.full > 1, v: K.st.atk * T.big, z: 2.3, r: 30 * o.m, max: 99, life: T.life + 2, kind: 'skill' } }); K.snd('dash'); if (!K.calm) K.quake(6); return true;
      },
      step(dt) {
        const P = K.P; bare -= dt; pulse = Math.max(0, pulse - dt);
        for (let i = S.length; i--;) {
          const q = S[i]; q.fl = Math.max(0, q.fl - dt); if (!q.fly) { q.t += dt; if (q.bz > 0 && (q.bz -= dt) <= 0) thunder(q); if (q.t > q.life + 0.3) S.splice(i, 1); continue; }
          const far = tipR(K); for (let left = T.v * dt; left > 0 && q.fly; left -= 16) {
            q.go = Math.min(q.len, q.go + Math.min(16, left)); q.x = q.x0 + Math.cos(q.a) * q.go; q.y = q.y0 + Math.sin(q.a) * q.go;
            for (const e of prey(K, q.x, q.y, q.r, q.e)) { if (q.hit.includes(e) || !q.fly) continue; q.hit.push(e); const s = !q.big && hyp(e.x - q.x0, e.y - q.y0) >= far; land(K, e, q.v * (s ? ART.spear[2].dmg : 1), q.kind || 'atk', q.big ? 150 : q.fin ? HIT.least : 60, q.fin, s || q.big ? LIT.hot : ''); K.snd('hit'); if (q.hit.length >= q.max) { q.x += Math.cos(q.a) * 14; q.y += Math.sin(q.a) * 14; plant(q); } }
            if (q.fly && q.go >= q.len) plant(q);
          }
        }
        wires(); if ((chk -= dt) <= 0 && !P.dead) { chk = 0.05; touch(); S.forEach((q) => { if (q.fly) smash(K, q.x, q.y, 20); }); }
      },
      under() {
        const c = K.c, W = K.W; if (L[0].on) { c.lineCap = 'round'; c.strokeStyle = 'rgba(255,214,90,.2)'; c.lineWidth = 26; c.beginPath(); L.forEach((s) => { if (s.on) { c.moveTo(s.x, s.y + 3); c.lineTo(s.x2, s.y2 + 3); } }); c.stroke(); }
        S.forEach((q) => { if (q.fly) return K.el(q.x - Math.cos(q.a) * 20, q.y + 8, 22 * q.z, 4 * q.z, 'rgba(0,0,0,.35)'); const k = clamp((q.life + 0.3 - q.t) / 0.3, 0, 1), z = q.z * k; K.el(q.x, q.y + 5, 19 * z, 9 * z, 'rgba(8,4,2,.6)'); K.el(q.x, q.y + 5, 14 * z, 6.5 * z, q.hot ? 'rgba(90,200,255,.55)' : `rgba(255,200,60,${0.45 + Math.sin(W.t * 11 + q.x) * 0.15})`); });
      },
      over() {
        const c = K.c, W = K.W; c.lineJoin = 'round'; c.lineCap = 'round';
        S.forEach((q) => {
          const col = q.hot ? LIT.hot : LIT.bolt; c.save(); if (q.fly) { c.translate(q.x, q.y - 9); c.rotate(q.a); c.globalAlpha = 0.4; c.fillStyle = col; c.beginPath(); c.moveTo(-Math.min(q.go, 130 * q.z), 0); c.lineTo(-20, -8 * q.z); c.lineTo(0, 0); c.lineTo(-20, 8 * q.z); c.fill(); c.globalAlpha = 1; lance(c, 58 * q.z, q.z, col); return c.restore(); }
          const k = clamp((q.life + 0.3 - q.t) / 0.3, 0, 1), old = q.life - q.t < 0.8 && q.t < q.life ? 0.55 + Math.sin(q.t * 30) * 0.35 : 1; c.globalAlpha = k * old; c.translate(q.x, q.y + 5); c.rotate(Math.atan2(1, Math.cos(q.a) * 0.45) + Math.sin(q.t * 46) * Math.exp(-q.t * 9) * 0.16); c.save(); c.beginPath(); c.rect(-90 * q.z, -40 * q.z, 90 * q.z - 2, 80 * q.z); c.clip(); c.translate(13 * q.z * (2 - k), 0); lance(c, 56 * q.z, q.z, q.fl > 0 ? '#fff' : col); c.restore();
          c.globalAlpha = k; K.el(-22 * q.z, 0, 7.5 * q.z, 7.5 * q.z, DARK); K.el(-22 * q.z, 0, 5.6 * q.z, 5.6 * q.z, col); K.el(-22 * q.z, 0, 2.8 * q.z, 2.8 * q.z, '#fff'); c.restore();
        });
        c.globalAlpha = 1; const j = K.calm ? 3 : 7, k = Math.floor(W.t * (K.calm ? 6 : 24)); L.forEach((s, i) => { if (s.on) wire(c, s, j, k + i); });
        S.forEach((q) => { if (q.fly || q.bh == null || q.fl < 0.05 || q.t < 0.05) return; const p = q.fl / 0.3, h = 250; c.beginPath(); for (let i = 0; i <= 9; i++) c[i ? 'lineTo' : 'moveTo'](q.x + (i && i < 9 ? Math.sin(i * 77 + k * 13 + q.x) * 13 : 0), q.y + 4 - h * (1 - i / 9)); c.globalAlpha = clamp(p * 1.8, 0, 1) * (K.calm ? 0.6 : 1); [[24, q.bh ? 'rgba(80,190,255,.45)' : 'rgba(255,190,40,.45)'], [12, q.bh ? LIT.hot : LIT.bolt], [5, '#fff']].forEach(([w, f]) => { c.lineWidth = w * p * (q.big ? 1.6 : 1); c.strokeStyle = f; c.stroke(); }); c.globalAlpha = 1; });
      },
      look: () => (bare > 0 ? { w: '' } : null),
      move(t, d) { // 줄이 적을 지나가게 거리를 둔다. 센 적은 둘레를 돌며 창으로 에워싼다
        const P = K.P, R = K.reach(), u = (P.x - t.x) / (d || 1), v = (P.y - t.y) / (d || 1), mob = t.k === 'mob', lo = mob ? 84 : tipR(K) + 4;
        if (d < lo) return K.peril(P.x + u * 50, P.y + v * 50) < 0.5 ? [u, v] : mob ? [0, 0] : undefined; if (d > R * 0.9 + t.r) return K.go(t, R * 0.84);
        if (mob || t.box) return [0, 0]; const s = Math.floor(K.W.t / 4) % 2 ? 1 : -1, x = -v * s, y = u * s; return K.peril(P.x + x * 50, P.y + y * 50) < 0.5 ? [x, y] : [0, 0];
      },
    };
  };

  /* ---------- 솟구치는 창 ---------- */
  // 찌른 줄을 따라 땅에서 창이 차례로 솟는다. 줄은 노린 적의 발밑을 꼭 지나고, 그 뒤로는 다음 적 쪽으로 조금씩 휜다
  FORMS.spine = (K) => {
    const T = C.spine, rows = [], S = [], hop = [];
    function row(a, n, d, o) { const k = d > T.step ? d - T.step * Math.round((d - 40) / T.step) : 30; if (rows.length > 5) rows.shift(); rows.push(Object.assign({ x: K.P.x + Math.cos(a) * (Math.max(k, 22) - T.step), y: K.P.y + Math.sin(a) * (Math.max(k, 22) - T.step), a, n, d, go: Math.max(k, 22) - T.step, t: 0, hit: [], kind: 'atk', z: 1 }, o)); }
    function pop(w) {
      const P = K.P; w.go += T.step; if (w.go > w.d + 10) { // 노린 적을 지났으면 다음 적 쪽으로 휜다
        let b = null, m = 190; K.foes().forEach((e) => { const q = hyp(e.x - w.x, e.y - w.y); if (e.aw && q < m && !w.hit.includes(e) && Math.abs(turn(w.a, Math.atan2(e.y - w.y, e.x - w.x))) < 1.1) { m = q; b = e; } }); if (b) w.a += clamp(turn(w.a, Math.atan2(b.y - w.y, b.x - w.x)), -0.42, 0.42);
      }
      w.x += Math.cos(w.a) * T.step; w.y += Math.sin(w.a) * T.step; if (!room(K, w.x, w.y)) { w.n = 0; return; } w.n--;
      const u = -Math.sin(w.a) * T.side, v = Math.cos(w.a) * T.side, m = w.fin ? 1 : 0, r = T.r * K.wide() * (w.z > 1.3 ? 1.2 : 1), far = tipR(K); if (S.length > 23) S.shift(); S.push({ x: w.x, y: w.y, u: u * m, v: v * m, t: 0, z: w.z, hot: w.hot, s: Math.random() * 2 - 1 }); S.sort((p, q) => p.y - q.y);
      let n = 0; for (let i = -m; i <= m; i++) { smash(K, w.x + u * i, w.y + v * i, r); prey(K, w.x + u * i, w.y + v * i, r, w.e).forEach((e) => { if (w.hit.includes(e)) return; w.hit.push(e); n++; const s = w.kind === 'atk' && hyp(e.x - P.x, e.y - P.y) >= far; if (land(K, e, w.v * (s ? ART.spear[2].dmg : 1), w.kind, 20, w.fin, s || w.z > 1.3 ? LIT.hot : '') && e.hp > 0 && e.k === 'mob' && !e.box && !e.tr.includes('big') && e.act !== 'leap' && hop.length < 24) hop.push({ e, t: 0, h: w.fin ? 34 : 24 }); }); }
      K.burst(w.x, w.y + 4, '#8d7860', 4, 150); if (n) K.snd('hit'); else if (w.n % 2) K.snd('leap', { gain: 0.5 }); if (w.fin && !K.calm) K.quake(3.5);
    }
    // 솟은 창 하나: 흙을 가르고 나온 창날과 짧은 자루
    function spike(c, x, y, h, w, lean, col) {
      const g = h * 0.42, q = lean * h; c.lineJoin = 'round'; c.fillStyle = DARK; c.beginPath(); c.moveTo(x - w * 0.62, y); c.lineTo(x + q * 0.5 - w * 0.34, y - g); c.lineTo(x + q * 0.5 + w * 0.34, y - g); c.lineTo(x + w * 0.62, y); c.fill(); c.fillStyle = '#9a6a38'; c.beginPath(); c.moveTo(x - w * 0.34, y); c.lineTo(x + q * 0.5 - w * 0.16, y - g); c.lineTo(x + q * 0.5 + w * 0.16, y - g); c.lineTo(x + w * 0.34, y); c.fill();
      const b = x + q * 0.44, k = x + q * 0.66, e = x + q; c.beginPath(); c.moveTo(b, y - g * 0.8); c.lineTo(k - w, y - h * 0.58); c.lineTo(e, y - h); c.lineTo(k + w, y - h * 0.58); c.closePath(); c.strokeStyle = DARK; c.lineWidth = 4; c.stroke(); c.fillStyle = col; c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(b, y - g * 0.8); c.lineTo(k - w, y - h * 0.58); c.lineTo(e, y - h); c.fill(); c.fillStyle = '#d8402c'; c.fillRect(x + q * 0.42 - w * 0.5, y - g * 0.86, w, 4);
    }
    return {
      reach: T.reach, dmg: T.hit,
      swing(o) {
        const t = o.t, P = K.P, d = hyp(t.x - P.x, t.y - P.y), hot = d >= tipR(K); row(P.a, o.fin ? T.fin : T.n, d, { e: t, fin: o.fin, hot, v: o.v / T.hit * T.pop, z: (o.fin ? 1.3 : 1) * (hot ? 1.12 : 1) });
        return K.foes().filter((e) => e === t || (o.inR(e, o.R) && o.off(e) < 0.2));
      },
      skill(o) { const P = K.P, t = o.t; K.fling('lance', P.a, { r: 24 * o.m, v: 620, T: 0.5, dmg: 3 - T.big }); row(P.a, 9, t ? hyp(t.x - P.x, t.y - P.y) : 120, { e: t, fin: true, hot: o.full > 1, v: K.st.atk * T.big * o.full, z: 1.6, kind: 'skill' }); if (!K.calm) K.quake(7); K.snd('crash', { gain: 0.6 }); return true; },
      step(dt) {
        for (let i = rows.length; i--;) { const w = rows[i]; w.t -= dt; while (w.t <= 0 && w.n > 0) { w.t += T.wait; pop(w); } if (w.n <= 0) rows.splice(i, 1); }
        for (let i = S.length; i--;) if ((S[i].t += dt) > 0.52) S.splice(i, 1);
        for (let i = hop.length; i--;) { const q = hop[i]; if ((q.t += dt) > 0.34 || q.e.gone) { if (q.e.act !== 'leap') q.e.z = 0; hop.splice(i, 1); } }
      },
      under() {
        hop.forEach((q) => { if (q.e.act !== 'leap') q.e.z = Math.sin(clamp(q.t / 0.34, 0, 1) * Math.PI) * q.h; }); // 떠오른 높이는 그리기에만 쓰인다
        S.forEach((q) => { const k = clamp((0.52 - q.t) / 0.2, 0, 1); K.c.globalAlpha = k; for (let i = q.u || q.v ? -1 : 0; i <= (q.u || q.v ? 1 : 0); i++) { const x = q.x + q.u * i, y = q.y + q.v * i; K.el(x, y + 5, 23 * q.z, 11 * q.z, 'rgba(10,5,3,.75)'); K.el(x, y + 5, 15 * q.z, 7 * q.z, q.hot ? 'rgba(110,215,255,.5)' : 'rgba(255,170,80,.4)'); } });
      },
      over() {
        const c = K.c; S.forEach((q) => {
          const u = q.t < 0.07 ? 0.25 + 1.0 * q.t / 0.07 : q.t < 0.12 ? 1.25 - 0.25 * (q.t - 0.07) / 0.05 : q.t < 0.36 ? 1 : Math.max(0, 1 - (q.t - 0.36) / 0.16), m = q.u || q.v ? 1 : 0, col = q.hot ? '#7fdcff' : '#e8c27a', h = 54 * q.z * u; if (u <= 0.02) return; c.globalAlpha = clamp(u * 1.6, 0, 1);
          for (let j = m ? -1 : 0; j <= m; j++) { const i = q.v > 0 ? j : -j, x = q.x + q.u * i, y = q.y + q.v * i + 7, z = j ? 0.8 : 1; spike(c, x - 11 * q.z * z, y - 1, h * 0.62 * z, 5.5 * q.z * z, -0.34, col); spike(c, x + 11 * q.z * z, y - 1, h * 0.56 * z, 5.5 * q.z * z, 0.36, col); spike(c, x, y + 2, h * z, 8 * q.z * z, q.s * 0.1, col); }
        }); c.globalAlpha = 1;
      },
      move(t, d) { const R = K.reach(); return t.k === 'mob' && d >= 74 && d < R * 0.92 + t.r ? [0, 0] : undefined; }, // 줄 서서 오는 졸개 앞에서는 물러서지 않고 찌른다
      end() { hop.forEach((q) => { if (q.e.act !== 'leap') q.e.z = 0; }); },
    };
  };

  /* ---------- 맴도는 망치 ---------- */
  // 나선은 한 번만 셈해 둔다. 어느 적을 노리든 그 거리에 닿는 순간 그 적을 지나도록 첫 방향을 돌려 놓는다
  const SPIN = (() => { const T = C.spiral, n = 90, r = [], a = []; let q = 0; for (let i = 0; i <= n; i++) { const u = i / n, v = T.r0 + (T.r1 - T.r0) * Math.pow(u, 0.85); r.push(v); a.push(q); q += Math.min(11, T.v / v) * T.T / n; } return { n, r, a }; })();
  const along = (l, t) => { const q = clamp(t / C.spiral.T, 0, 1) * SPIN.n, i = Math.min(SPIN.n - 1, Math.floor(q)); return l[i] + (l[i + 1] - l[i]) * (q - i); };
  const when = (d) => { let i = 0; while (i < SPIN.n && SPIN.r[i] < d) i++; return i / SPIN.n * C.spiral.T; };
  FORMS.spiral = (K) => {
    const T = C.spiral, S = []; let bare = 0, chk = 0;
    const fat = (q) => 1 + Math.min(T.most, T.grow * q.n), size = (q) => (q.hot ? T.huge : T.z) * (q.fin ? 1.2 : 1) * (1 + (fat(q) - 1) * 0.7) * K.wide(); // 떼를 지날수록 커진다
    function next(r0) { let b = null, m = T.r1 * K.wide() + 20; K.foes().forEach((e) => { const d = hyp(e.x - K.P.x, e.y - K.P.y); if (e.aw && d > r0 - 10 && d < m) { m = d; b = e; } }); return b; }
    const line = (q, e) => Math.atan2(e.y - K.P.y, e.x - K.P.x) - q.dir * along(SPIN.a, Math.max(when(hyp(e.x - K.P.x, e.y - K.P.y) / K.wide()), q.t)); // 이 방향에서 떠났으면 그 적을 지난다
    function loose(t, o) { const q = Object.assign({ t: 0, a: 0, dir: K.P.side, e: t, v: 0, hot: false, fin: false, kind: 'atk', x: K.P.x, y: K.P.y, s: 0, n: 0, g: 0, seen: new Map() }, o); q.a = (t ? line(q, t) : K.P.a) + (q.s || 0); while (S.length >= T.n) S.shift(); S.push(q); return q; }
    const at = (q, t, o) => { const r = along(SPIN.r, t) * K.wide(), a = q.a + q.dir * along(SPIN.a, t); o.x = K.P.x + Math.cos(a) * r; o.y = K.P.y + Math.sin(a) * r; o.b = a; return o; }, spot = { x: 0, y: 0, b: 0 };
    function bash(q) {
      const W = K.W, r = size(q); let n = 0;
      prey(K, q.x, q.y, r, q.e).forEach((e) => {
        if (W.t < (q.seen.get(e) || 0)) return; q.seen.set(e, W.t + T.gap); n++; const v = q.v * fat(q); q.n++; // 망치마다 따로 친다. 함께 세면 이어 치기와 공격 속도로 늘어난 망치가 그냥 지나간다
        if (land(K, e, v, q.kind, q.hot ? 150 : 50 * (q.fin ? FIN.kb : 1), q.fin, q.hot ? ART.mace[2].c : '') && e.hp > 0 && q.stun && (e.k === 'mob' || q.kind === 'skill')) K.stun(e, q.stun);
      });
      if (n) { K.snd(q.hot ? 'blow' : 'hit'); if (q.hot) { K.show({ k: 'ring', x: q.x, y: q.y, r: r + 16, T: 0.22, col: '#ffe2a8' }); if (!K.calm) K.quake(5); } }
    }
    // 머리가 네모난 망치. 가운데가 머리이고 자루가 왼쪽으로 뻗는다
    function hammer(c, z, hot) {
      c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = DARK; c.lineWidth = 7.5 * z; c.beginPath(); c.moveTo(-27 * z, 0); c.lineTo(0, 0); c.stroke(); c.strokeStyle = '#a06a34'; c.lineWidth = 4 * z; c.stroke(); K.el(-27 * z, 0, 3.6 * z, 3.6 * z, '#e0b050');
      c.beginPath(); c.moveTo(-7 * z, -11 * z); c.lineTo(-8.5 * z, -15 * z); c.lineTo(8.5 * z, -15 * z); c.lineTo(7 * z, -11 * z); c.lineTo(7 * z, 11 * z); c.lineTo(8.5 * z, 15 * z); c.lineTo(-8.5 * z, 15 * z); c.lineTo(-7 * z, 11 * z); c.closePath(); c.strokeStyle = DARK; c.lineWidth = 4 * Math.sqrt(z); c.stroke(); c.fillStyle = hot ? '#ffb43c' : '#ffce7a'; c.fill(); c.fillStyle = 'rgba(255,255,255,.72)'; c.fillRect(1 * z, -13.5 * z, 4.4 * z, 27 * z); c.fillStyle = hot ? '#a8401c' : '#8d6a3a'; c.fillRect(-6.6 * z, -4 * z, 13.2 * z, 8 * z); K.el(0, 0, 2.8 * z, 2.8 * z, '#fff6d8');
    }
    function tail(c, q, z, hot) { // 지나온 자리를 따라 가늘어지는 꼬리
      const P = K.P, m = 9, back = Math.min(q.t, hot ? 0.24 : 0.19), W2 = K.wide(); [[1, hot ? 'rgba(255,120,30,.55)' : 'rgba(255,170,60,.5)'], [0.5, hot ? 'rgba(255,214,120,.85)' : 'rgba(255,232,170,.75)']].forEach(([k, col]) => {
        c.fillStyle = col; c.beginPath(); for (let j = 0; j < 2; j++) for (let i = 0; i <= m; i++) { const h = j ? m - i : i, t = q.t - back * (1 - h / m), a = q.a + q.dir * along(SPIN.a, t), r = along(SPIN.r, t) * W2 + (j ? -1 : 1) * z * 13 * k * h / m; c[i || j ? 'lineTo' : 'moveTo'](P.x + Math.cos(a) * r, P.y - 9 + Math.sin(a) * r); } c.fill();
      });
    }
    return {
      get reach() { return T.reach / K.artR(); }, dmg: T.hit, arc: 0, // 힘을 모아도 더 멀리 노리지 않는다. 나선의 끝보다 먼 적에게는 망치가 닿지 못한다
      swing(o) {
        bare = 0.14; const hot = o.A.k === 'quake', put = { hot, fin: o.fin, v: o.v, stun: hot ? ART.mace[2].stun : 0 }; loose(o.t, put); if (o.fin) { const e = next(40); loose(e && e !== o.t ? e : o.t, Object.assign({}, put, { s: e && e !== o.t ? 0 : Math.PI, e: e && e !== o.t ? e : null })); } // 세 번째에는 둘이 마주 돈다
        if (hot) { K.show({ k: 'ring', x: K.P.x, y: K.P.y, r: 60, T: 0.3, col: ART.mace[2].c }); if (!K.calm) K.quake(5); } return [];
      },
      skill(o) { // 여섯이 바퀴살처럼 한꺼번에 퍼진다
        const P = K.P; bare = 0.3; const seen = new Map(); for (let i = 0; i < 6; i++) loose(null, { seen, s: i * TAU / 6, dir: P.side, hot: true, kind: 'skill', v: K.st.atk * T.big * o.full, stun: 1.5 }); K.show({ k: 'ring', x: P.x, y: P.y, r: 120 * o.m, T: 0.4, col: '#ffe9a8' }); K.snd('crash', { gain: 0.7 }); if (!K.calm) K.quake(11); return true;
      },
      step(dt) {
        bare -= dt; chk -= dt; for (let i = S.length; i--;) {
          const q = S[i]; q.t += dt; if (q.t >= T.T) { K.burst(q.x, q.y, '#ffce7a', q.hot ? 10 : 4, 160); S.splice(i, 1); continue; }
          const r = along(SPIN.r, q.t) * K.wide(); if (q.e && (q.e.hp <= 0 || q.e.gone || q.e.used)) q.e = next(r); // 노린 적이 쓰러졌으면 아직 지나지 않은 다음 적으로
          if (q.e && hyp(q.e.x - K.P.x, q.e.y - K.P.y) > r) q.a += q.dir * clamp(q.dir * turn(q.a, line(q, q.e)), -3.2 * dt, 7 * dt); at(q, q.t, q); bash(q); q.g += (fat(q) - 1 - q.g) * Math.min(1, 14 * dt); if (chk <= 0) smash(K, q.x, q.y, q.hot ? 34 : 18);
        } if (chk <= 0) chk = 0.08;
      },
      under() { S.forEach((q) => { const z = q.hot ? 1.9 : 1; K.el(q.x, q.y + 9, 15 * z, 7 * z, 'rgba(0,0,0,.42)'); }); },
      over() {
        const c = K.c; S.forEach((q) => { const z = (q.hot ? 1.95 * (q.fin ? 1.2 : 1) : 1.06 * (q.fin ? 1.2 : 1)) * Math.min(1, 0.5 + q.t * 6) * (1 + q.g * 0.7) * (T.T - q.t < 0.14 ? 0.4 + (T.T - q.t) / 0.14 * 0.6 : 1); tail(c, q, z, q.hot); at(q, q.t, spot); c.save(); c.translate(spot.x, spot.y - 9); if (q.hot) { K.el(0, 0, 21 * z, 21 * z, 'rgba(255,150,50,.3)'); } c.rotate(spot.b + q.dir * (Math.PI / 2 + q.t * 17)); hammer(c, z, q.hot); c.restore(); });
      },
      look: () => (bare > 0 ? { w: '' } : null),
      move(t, d) { return d < T.r1 * K.wide() * 0.84 + t.r ? [0, 0] : K.go(t, 120 + t.r); }, // 몰려올 때까지 서서 힘을 모은다
    };
  };

  /* ---------- 세 겹 망치 ---------- */
  // 내리친 자리에서 충격파가 겹겹이 나간다. 앞이 지나가는 순간에 맞고, 작은 적은 겹마다 바깥으로 밀려난다
  const CROWN = Array.from({ length: 64 }, (_, i) => { const a = i * TAU / 64; return [Math.cos(a), Math.sin(a), i % 2 ? 1 : 0.9 - (i * 7 % 5) * 0.012]; }); // 땅이 이빨처럼 일어선 둘레
  const BAND = [['#fff3c8', '#ffc24e'], ['#ffdf8e', '#ff9a30'], ['#ffc06a', '#f0661e'], ['#ffa652', '#d8481a'], ['#ff8c44', '#b43416']];
  FORMS.waves = (K) => {
    const T = C.waves, S = [];
    const front = (q) => 26 + (q.r - 26) * (1 - Math.pow(1 - clamp(q.t / q.T, 0, 1), 1.5));
    function blow(x, y, l, r, o) { l.forEach((k, i) => { if (S.length > 22) S.shift(); S.push(Object.assign({ x, y, r: r[i], k, i, n: l.length, t: -i * T.wait, T: 0.1 + r[i] / T.v, hit: [], a: Math.random() * TAU, kind: 'atk', stun: 0, top: false }, o, { v: o.v * k })); }); }
    return {
      reach: T.reach, dmg: T.hit,
      swing(o) {
        const P = K.P, w = K.wide(), hot = o.A.k === 'quake', d = clamp(hyp(o.t.x - P.x, o.t.y - P.y), 18, 34), x = P.x + Math.cos(P.a) * d, y = P.y + Math.sin(P.a) * d, z = w * (o.fin ? 1.2 : 1), r0 = 48 * w * (o.fin ? 1.3 : 1) * (hot ? 1.3 : 1), hit = K.foes().filter((e) => hyp(e.x - x, e.y - y) < r0 + e.r);
        blow(x, y, hot ? T.K : T.k, (hot ? T.R : T.r).map((r) => r * z), { e: o.t, v: o.v / T.hit, hot, fin: o.fin, stun: hot ? ART.mace[2].stun : 0 }); S[S.length - (hot ? 5 : 3)].hit = hit.slice(); // 바로 맞은 적은 첫 겹을 맞은 셈이다
        if (hot) K.cracks(x, y, r0 * 1.25); K.burst(x, y + 5, '#a89a84', o.fin ? 16 : 9, 220); if (!K.calm) K.quake(o.fin || hot ? 6 : 3); return hit;
      },
      skill(o) { const P = K.P; blow(P.x, P.y, [0.3, 0.22, 0.18, 0.16, 0.14], T.R.map((r) => r * o.m), { v: K.st.atk * T.big, hot: true, fin: true, kind: 'skill', stun: 1.5 }); K.cracks(P.x, P.y, 120 * o.m); K.snd('blow'); if (!K.calm) K.quake(12); return true; },
      step(dt) {
        for (let i = S.length; i--;) {
          const q = S[i], was = q.t; q.t += dt; if (q.t < 0) continue; if (q.t > q.T + 0.16) { S.splice(i, 1); continue; } if (was >= q.T) continue; const r = front(q); let n = 0;
          if (was < 0 && q.i) K.snd('blow', { gain: 0.5 - q.i * 0.06, rate: 1.1 - q.i * 0.08 }); smash(K, q.x, q.y, r);
          prey(K, q.x, q.y, r, q.e).forEach((e) => { if (q.hit.includes(e)) return; q.hit.push(e); n++; if (land(K, e, q.v, q.kind, e.k === 'mob' ? T.push : 0, q.fin && !q.i, q.hot ? ART.mace[2].c : '') && e.hp > 0 && q.stun && (e.k === 'mob' || !q.i)) K.stun(e, q.stun * (q.i ? 0.2 : 1)); }); // 뒤따르는 겹까지 길게 재우면 밀려난 적이 돌아오지 못한다
          if (n > 2 && !K.calm) K.quake(2.5); if (n) K.snd('hit');
        }
      },
      over() {
        const c = K.c; c.lineJoin = 'round'; for (let i = S.length; i--;) {
          const q = S[i]; if (q.t < 0) continue; const u = clamp(q.t / q.T, 0, 1), r = front(q), fade = q.t > q.T ? 1 - (q.t - q.T) / 0.16 : 1, w = (q.hot ? 27 : 20) * (q.fin ? 1.25 : 1) * (1 - u * 0.45) * fade, [hi, lo] = BAND[Math.min(4, q.i)], ca = Math.cos(q.a), sa = Math.sin(q.a); if (w < 1) continue;
          const path = (z, o) => { c.beginPath(); CROWN.forEach(([x, y, t], j) => { const l = (r + o) * (1 - (1 - t) * z), X = q.x + (x * ca - y * sa) * l, Y = q.y + (x * sa + y * ca) * l; c[j ? 'lineTo' : 'moveTo'](X, Y); }); c.closePath(); };
          c.globalAlpha = 0.95 * Math.min(1, fade * 1.4); path(1, 3); c.strokeStyle = 'rgba(24,9,3,.8)'; c.lineWidth = 5; c.stroke(); c.moveTo(q.x + Math.max(1, r - w), q.y); c.arc(q.x, q.y, Math.max(1, r - w), 0, TAU, true); c.fillStyle = lo; c.fill('evenodd'); path(0.55, -w * 0.12); c.moveTo(q.x + Math.max(1, r - w * 0.66), q.y); c.arc(q.x, q.y, Math.max(1, r - w * 0.66), 0, TAU, true); c.fillStyle = hi; c.fill('evenodd');
          if (q.t < q.T + 0.05) for (let j = 0; j < 14; j++) { // 앞에서 들썩이는 돌판
            const a = q.a + j * TAU / 14, l = r * 0.97, x = q.x + Math.cos(a) * l, y = q.y + Math.sin(a) * l, h = (9 + (j * 5 % 4) * 3) * (1 - u * 0.5), s = 6 + (j * 3 % 3) * 2; c.fillStyle = DARK; c.beginPath(); c.moveTo(x - s - 2, y + 3); c.lineTo(x - s * 0.7, y - h - 2); c.lineTo(x + s * 0.8, y - h * 0.8 - 2); c.lineTo(x + s + 2, y + 3); c.fill(); c.fillStyle = '#8a7560'; c.beginPath(); c.moveTo(x - s, y + 1); c.lineTo(x - s * 0.6, y - h); c.lineTo(x + s * 0.7, y - h * 0.8); c.lineTo(x + s, y + 1); c.fill();
          }
        } c.globalAlpha = 1;
      },
      move: (t, d) => (d < K.reach() * 0.92 + t.r ? [0, 0] : undefined),
    };
  };
  // 쓰러지면 step 이 멈춘다. 날던 것과 떠오른 적이 허공에 걸려 있지 않게 거둔다
  ['rod', 'spine', 'spiral', 'waves'].forEach((k) => { const f = FORMS[k]; FORMS[k] = (K) => { const o = f(K); ['under', 'over'].forEach((q) => { const g = o[q]; if (g) o[q] = () => { if (!(K.P.dead > 0.05)) g(); else if (o.end) o.end(); }; }); return o; }; });
}
