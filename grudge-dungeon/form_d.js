/* 공격 모양이 바뀌는 활과 지팡이: 튕기는 화살(skip), 뒤따르는 화살비(rain), 끊이지 않는 불길(beam), 얼음 별(orb).
 * 숫자는 모두 바로 아래 표에 있다. 배수는 한 번 공격의 피해(o.v)에 곱한다. */
'use strict';
{
  const Q = {
    // dmg 첫 적중, hop 튕겨 맞은 새 적, again 이미 맞은 적, n 튕기는 수, big 크게 나갈 때(세 번째, 다 당긴 것), far 다음 적까지, v 빠르기, keep 자국이 남는 시간, sk 스킬 한 발(공격력의 몇 배), skHop 스킬이 튕길 때
    skip: { dmg: 0.8, hop: 0.37, again: 0.2, n: 5, big: 8, far: 170, v: 820, keep: 0.24, max: 12, sk: 0.55, skHop: 0.7, skN: 6, col: '#b9f24e', hot: '#ffd95a' },
    // rain 떨어지는 화살, more 같은 줄에서 또 맞을 때, n 자리 수, fin 세 번째 공격의 자리 수, r 자리의 넓이, w 큰 화살의 반폭, late 뒤따르는 늦기, gap 자리 사이, fall 떨어지는 시간, row 두 줄 사이의 절반
    rain: { dmg: 0.73, rain: 0.42, more: 0.07, n: 5, fin: 7, r: 30, w: 14, v: 760, late: 0.15, gap: 0.08, fall: 0.15, stay: 0.5, row: 21, max: 12, sk: 1, col: '#ffe9b8', hot: '#ffd04a' },
    // 공격 한 번이 tick 번으로 나뉘어 들어간다. cold, hot 가늘 때와 다 굵어졌을 때의 배수, heat 굵어지는 데 걸리는 시간, w, w2 반폭, turn 도는 빠르기, seek 아무도 닿지 않을 때, em 몇 번마다 불씨, sway 곁의 적까지 훑는 폭과 swing 그 빠르기, sk 스킬이 한 바퀴 돌 때마다
    beam: { dmg: 1, tick: 3, cold: 0.15, hot: 0.25, heat: 2, w: 9, w2: 18, turn: 5, seek: 13, reach: 1.105, em: 2, sway: 1.3, swing: 4.4, sk: 1, skT: 1.1, skN: 2 }, // 무리에게 약해서 넓게 훑고 불씨를 자주 붙인다. 그만큼 바로 닿는 피해는 줄였다
    // dmg 별이 닿을 때, again 같은 적에게 또 닿을 때, shard 조각, thick 덩치 큰 적에게 드는 조각, boom 터질 때의 조각, lit, lit2 닿을 때와 터질 때 불씨가 붙는 넓이, v 느린 빠르기, fast 적에게 다가갈 때, T 머무는 시간, gap 뿌리는 사이, far 조각이 가는 거리, ice 얼 확률, max 별의 수
    orb: { rate: 0.9, dmg: 0.3, again: 0.15, shard: 0.08, thick: 0.5, boom: 0.35, lit: 90, lit2: 130, v: 120, fast: 300, T: 1.6, gap: 0.12, far: 90, ice: 20, r: 13, max: 4, sk: 0.34, skT: 1.7, skR: 42, proc: 34 }, // 적 하나에게 몰리던 피해를 나누어 별을 자주 던지고 불씨를 넓게 붙인다
  };
  Object.assign(UNI, {
    skip: { s: 'w', t: 'bow', n: '튕기는 화살', p: '화살이 적 사이를 다섯 번 튕김', af: ['bleed', 'crit'] },
    rain: { s: 'w', t: 'bow', n: '뒤따르는 화살비', p: '화살이 지난 길에 화살비가 내림', af: ['wide', 'cdmg'] },
    beam: { s: 'w', t: 'staff', n: '끊이지 않는 불길', p: '불덩이 대신 불줄기를 쏨', af: ['ls', 'atkp'] },
    orb: { s: 'w', t: 'staff', n: '얼음 별', p: '나아가며 얼음 조각을 뿌림', af: ['frost', 'wide'] },
  });
  const TAU = Math.PI * 2, EDGE = '#241206';
  // 넷이 함께 쓰는 것
  const kit = (K) => {
    const ok = (e) => e.hp > 0 && !e.gone && (e.aw || (e.k !== 'ghost' && e.k !== 'mine')) && (!K.W.pen || K.within(e));
    const cask = (e) => e.k === 'keg' && !e.used && !(e.fuse > 0); // 노린 것이 적이 아니라 터지는 통일 때. 체력이 없어서 때리지 않고 깨뜨리기만 한다
    const seen = (e) => e.aw || Math.hypot(e.x - K.P.x, e.y - K.P.y) < 200; // 멀리서 잠든 무리는 일부러 노리지 않는다
    const each = (f) => { const l = K.W.en; for (let i = 0, n = l.length; i < n; i++) if (ok(l[i])) f(l[i]); };
    const near = (x, y, r, want) => { let m = null, b = r; each((e) => { const d = Math.hypot(e.x - x, e.y - y) - e.r; if (d < b && seen(e) && (!want || want(e))) { b = d; m = e; } }); return m; };
    // 되쏘는 보스와 타락자(ref)는 맞을 때마다 조금씩 되돌려 준다. 한 번 공격이 여러 대로 나뉘어도 한 번만 되돌려 받는다
    function blow(e, v, kind, kb) { const tr = e.tr; if (kind !== 'atk' || (e.k !== 'boss' && e.k !== 'ghost' && e.k !== 'mine') || !tr.includes('ref')) return K.strike(e, v, kind, kb); if (e.rfN !== K.P.n) { e.rfN = K.P.n; return K.strike(e, v, kind, kb); } e.tr = tr.filter((q) => q !== 'ref'); const r = K.strike(e, v, kind, kb); e.tr = tr; return r; }
    const hit = (e, v, kind, kb, p) => { if (!blow(e, v, kind, kb)) return false; if (p == null || K.chance(p)) K.proc(e); return true; };
    const thump = (v) => { const W = K.W; if (!K.calm) K.quake(v); if (W.t - W.stopT > 0.35) { W.stopT = W.t; K.freeze(0.05); } }; // 묵직한 한 방. 잇달아 멈칫하지는 않는다
    const drawn = () => { const A = K.P.art; return !!A && A.w === 'bow' && A.s >= ART.bow[2].t; };
    // 꼭짓점을 이어 칠한다. l: [x, y, x, y, ...]
    const fill = (l, col) => { const c = K.c; c.fillStyle = col; c.beginPath(); for (let i = 0; i < l.length; i += 2) c[i ? 'lineTo' : 'moveTo'](l[i], l[i + 1]); c.fill(); };
    // 큰 화살 하나. 촉이 (0, 0), 오른쪽을 본다
    const bolt = (x, y, a, z, col) => { const c = K.c; c.save(); c.translate(x, y); c.rotate(a); c.scale(z, z); [[2.4, EDGE], [0, '']].forEach(([m, k]) => { const f = (q, l) => { c.fillStyle = k || q; c.beginPath(); for (let i = 0; i < l.length; i += 2) c[i ? 'lineTo' : 'moveTo'](l[i], l[i + 1]); c.fill(); if (k) { c.strokeStyle = k; c.lineWidth = m * 2; c.lineJoin = 'round'; c.stroke(); } }; f('#8d5c34', SHAFT); f('#d8432e', FLETCH); f(col, HEAD); if (!k) f('#fff', GLINT); }); c.restore(); };
    return { ok, cask, each, near, hit, thump, drawn, fill, bolt };
  };
  const SHAFT = [-33, -1.7, -8, -1.7, -8, 1.7, -33, 1.7], FLETCH = [-40, -6, -30, -6, -23, 0, -30, 6, -40, 6, -34, 0], HEAD = [0, 0, -15, -7.5, -11, 0, -15, 7.5], GLINT = [-1, -0.6, -13, -5.4, -10, -0.6];

  /* ---------- 튕기는 화살: 적에게서 적에게로 꺾여 난다 ---------- */
  FORMS.skip = (K) => {
    const q = Q.skip, { ok, cask, near, hit, thump, drawn, fill, bolt } = kit(K), fly = [];
    // 화살: e 노리는 적, n 남은 튕김, hit 맞은 적, p 꺾인 자리 [x, y, 때, ...], via 적이 하나뿐일 때 돌아 나오는 자리, end 다 튕긴 때
    function loose(x, y, e, v, o) { if (fly.length >= q.max) fly.shift(); fly.push(Object.assign({ x, y, a: K.at({ x, y }, e.x, e.y - 8), e, v, n: q.n, hop: q.hop, back: 1, hit: [], p: [x, y, K.W.t], via: null, t: 0, end: 0, z: 1, hot: false, kind: 'atk' }, o)); }
    function next(s) { // 가까운 새 적에게. 겹쳐 선 적보다 조금 떨어진 적이 먼저라서 꺾이는 것이 보인다. 새 적이 없으면 맞은 적에게 되튄다
      const e = s.e, far = (o) => o !== e && Math.hypot(o.x - s.x, o.y - s.y) > 38, fresh = (o) => !s.hit.includes(o);
      return near(s.x, s.y, q.far, (o) => far(o) && fresh(o)) || near(s.x, s.y, q.far, (o) => o !== e && fresh(o)) || near(s.x, s.y, q.far, far);
    }
    function land(s) {
      const keg = cask(s.e); K.smash(s.x, s.y + 8, 16); if (keg) { s.p.push(s.x, s.y, K.W.t); const o = next(s); if (o) s.e = o; else s.end = K.W.t; return; }
      const e = s.e, first = !s.hit.length, k = first ? 1 : s.hit.includes(e) ? (s.hit.length > 1 ? q.again : s.hop) : s.hop, W = K.W; s.p.push(s.x, s.y, W.t); s.hit.push(e);
      if (hit(e, s.v * k, s.kind, s.hot ? 95 : 50)) { K.burst(s.x, s.y, s.hot ? q.hot : q.col, s.hot ? 7 : 4, 190); K.snd('slit', { gain: 0.5, rate: 0.9 + Math.min(8, s.hit.length) * 0.07 }); if (first && s.hot) thump(4); }
      if (s.n <= 0) { s.end = W.t; return; } const o = next(s); if (o) { s.n--; s.e = o; return; }
      if (s.back-- > 0 && e.hp > 0) { const a = s.a + (s.hit.length % 2 ? 0.5 : -0.5), r = e.r + 46; s.via = [e.x + Math.cos(a) * r, e.y - 8 + Math.sin(a) * r]; } else s.end = W.t; // 혼자면 등 뒤로 돌아 나와 다시 꽂힌다
    }
    function step(dt) {
      const W = K.W; for (let i = fly.length - 1; i >= 0; i--) {
        const s = fly[i]; if (s.end) { if (W.t - s.end > q.keep) fly.splice(i, 1); continue; }
        s.t += dt; let run = q.v * dt; for (let j = 0; j < 3 && run > 0 && !s.end; j++) {
          if (!ok(s.e) && !cask(s.e)) { s.via = null; const o = near(s.x, s.y, 210, (x) => !s.hit.includes(x)) || near(s.x, s.y, 210); if (!o) { s.p.push(s.x, s.y, W.t); s.end = W.t; break; } s.p.push(s.x, s.y, W.t); s.e = o; }
          const x = s.via ? s.via[0] : s.e.x, y = s.via ? s.via[1] : s.e.y - 8, d = Math.hypot(x - s.x, y - s.y); if (d > 1) s.a = Math.atan2(y - s.y, x - s.x);
          if (d > run) { s.x += Math.cos(s.a) * run; s.y += Math.sin(s.a) * run; run = 0; } else { s.x = x; s.y = y; run -= d; if (s.via) { s.via = null; s.p.push(x, y, W.t); } else land(s); }
        }
        if (s.t > 3 && !s.end) s.end = W.t;
      }
    }
    const shaft = (x, y, x2, y2, w0, w1, col) => { const d = Math.hypot(x2 - x, y2 - y) || 1, u = -(y2 - y) / d, v = (x2 - x) / d; fill([x + u * w0, y + v * w0, x2 + u * w1, y2 + v * w1, x2 - u * w1, y2 - v * w1, x - u * w0, y - v * w0], col); };
    return {
      dmg: q.dmg, arc: 0,
      swing(o) { const P = K.P, hot = o.A.k === 'draw', big = o.fin || hot, m = Math.min(32, Math.hypot(o.t.x - P.x, o.t.y - P.y) * 0.5); loose(P.x + Math.cos(P.a) * m, P.y - 8 + Math.sin(P.a) * m, o.t, o.v, { n: big ? q.big : q.n, back: o.fin ? 2 : 1, hot, z: o.fin ? 1.35 : 1 }); return []; },
      skill(o) { // 하늘에서 떨어진 화살비가 저마다 다른 적에게서 튕겨 나간다
        const P = K.P, l = K.near2(P.x, P.y, 260).filter((e) => e.aw || e === o.t).sort((a, b) => Math.hypot(a.x - P.x, a.y - P.y) - Math.hypot(b.x - P.x, b.y - P.y)); if (!l.length) return false;
        for (let i = 0; i < q.skN; i++) { const e = l[i % l.length]; loose(e.x + 60 + (i % 3) * 34, e.y - 230 - i * 26, e, K.st.atk * q.sk * o.full, { n: q.big, hop: q.skHop, hot: true, kind: 'skill', z: 1.1, back: 1 }); } return true;
      },
      step, end() { fly.length = 0; }, look() { const A = K.P.art, on = drawn(); return { wc: on ? q.hot : q.col, glow: on ? 'rgba(255,217,90,.2)' : '', rest: A && A.s > 0.1 ? K.P.a : undefined }; },
      move: () => undefined, // 활은 본래 사거리 안에서 멈춰 선다
      over() {
        if (K.P.dead) return; const c = K.c, now = K.W.t; c.lineJoin = 'round';
        fly.forEach((s) => {
          const p = s.p, n = p.length, w = (s.hot ? 7 : 5) * s.z, col = s.hot ? q.hot : q.col;
          for (let k = 0; k < 3; k++) for (let i = 0; i < n; i += 3) { // 어두운 테두리, 빛깔, 흰 심을 차례로 깔아야 꺾인 곳이 깨끗하다
            const last = i + 3 >= n; if (last && s.end) continue; const x = last ? s.x : p[i + 3], y = last ? s.y : p[i + 4], al = last ? 1 : 1 - (now - p[i + 5]) / q.keep; if (al <= 0) continue;
            c.globalAlpha = Math.min(1, al * 1.7); const g = 0.35 + 0.65 * al; if (k === 0) shaft(p[i], p[i + 1], x, y, w * 0.45 * g + 2, w * g + 2, EDGE); else if (k === 1) shaft(p[i], p[i + 1], x, y, w * 0.4 * g, w * g, col); else shaft(p[i], p[i + 1], x, y, w * 0.1, w * 0.42 * g, '#fff');
          }
          for (let i = 3; i < n; i += 3) { const al = 1 - (now - p[i + 2]) / (q.keep * 0.8); if (al <= 0) continue; const r = (s.hot ? 19 : 14) * s.z * (1.25 - al * 0.5); c.globalAlpha = al; c.save(); c.translate(p[i], p[i + 1]); c.rotate(i); fill([r, 0, r * 0.26, r * 0.26, 0, r, -r * 0.26, r * 0.26, -r, 0, -r * 0.26, -r * 0.26, 0, -r, r * 0.26, -r * 0.26], '#fff'); c.restore(); } // 튕긴 자리의 불꽃
          c.globalAlpha = 1; if (!s.end) bolt(s.x, s.y, s.a, (s.hot ? 1 : 0.84) * s.z, s.hot ? q.hot : '#eaffc0');
        });
      },
    };
  };

  /* ---------- 뒤따르는 화살비: 큰 화살이 뚫고 간 길로 화살이 차례차례 쏟아진다 ---------- */
  FORMS.rain = (K) => {
    const q = Q.rain, { each, near, hit, thump, drawn, bolt } = kit(K), vol = [];
    // 한 발: d 나아간 거리, L 끝, hit 큰 화살에 맞은 적, wet 비에 맞은 적, s 떨어질 자리 [{ x, y, t 떨어지기 시작할 때, on 0 기다림, 1 떨어지는 중, 2 꽂힘 }]
    function shot(a, L, v, dt, o) {
      const P = K.P, n = o.fin ? q.fin : q.n, gap = Math.max(34, L / n), rows = o.hot ? [-q.row, q.row] : [0], s = [], from = dt % gap; if (vol.length >= q.max) vol.shift();
      for (let i = 0, j = 0; from + i * gap <= L + 8 && j < n; i++) { const d = from + i * gap; if (d < 22 && dt > gap * 0.9) continue; rows.forEach((r, k) => s.push({ x: P.x + Math.cos(a) * d - Math.sin(a) * r, y: P.y + Math.sin(a) * d + Math.cos(a) * r, t: q.late + j * q.gap + k * 0.03, on: 0, d })); j++; } // 자리 하나는 꼭 노린 적의 거리에 맞춘다
      vol.push(Object.assign({ x: P.x, y: P.y, a, L, v, d: 8, t: 0, hit: [], wet: [], s, hot: false, fin: false, kind: 'atk', T: q.late + n * q.gap + q.fall + q.stay }, o));
    }
    function step(dt) {
      const k = K.wide(); for (let i = vol.length - 1; i >= 0; i--) {
        const o = vol[i], u = Math.cos(o.a), w = Math.sin(o.a); o.t += dt;
        if (o.d < o.L) { // 큰 화살: 길에 있는 것을 모두 꿰뚫는다
          const d0 = o.d, r = q.w * k * (o.fin ? 1.5 : 1); o.d = Math.min(o.L, o.d + q.v * dt); let n = 0;
          each((e) => { const x = e.x - o.x, y = e.y - o.y, al = x * u + y * w, sd = Math.abs(y * u - x * w); if (al < d0 - e.r - 12 || al > o.d + e.r * 0.6 || sd > r + e.r || o.hit.includes(e)) return; o.hit.push(e); if (hit(e, o.v, o.kind, o.fin ? 130 : 75)) n++; });
          if (n) { K.snd('hit'); if (o.fin) thump(4); }
        }
        const r = q.r * k * (o.fin ? 1.25 : 1); o.s.forEach((s) => {
          if (!s.on && o.t >= s.t) { s.on = 1; const e = near(s.x, s.y, 20); if (e) { const x = e.x - s.x, y = e.y - s.y, d = Math.hypot(x, y) || 1, m = Math.min(d, 26); s.x += x / d * m; s.y += y / d * m; } } // 그새 비켜선 적에게 조금 따라붙는다
          if (s.on !== 1 || o.t < s.t + q.fall) return; s.on = 2; K.smash(s.x, s.y, r); K.burst(s.x, s.y, '#b79c78', 5, 120); let n = 0;
          each((e) => { if (Math.hypot(e.x - s.x, e.y - s.y) > r + e.r) return; if (hit(e, o.v * (o.wet.includes(e) ? q.more : q.rain), o.kind, 20)) n++; o.wet.push(e); }); K.snd(n ? 'hit' : 'trap', { gain: 0.6 }); if (!K.calm) K.quake(o.fin ? 3 : 1.6);
        });
        if (o.t > o.T) vol.splice(i, 1);
      }
    }
    const pins = [[0, 0], [-11, -5], [10, 4], [3, -12], [-6, 10]]; // 한 자리에 꽂히는 화살들
    return {
      dmg: q.dmg, arc: 0,
      swing(o) { const P = K.P, hot = o.A.k === 'draw'; const d = Math.hypot(o.t.x - P.x, o.t.y - P.y); shot(P.a, Math.max(o.R, 215, d), o.v, d, { hot, fin: o.fin }); return []; },
      skill(o) { if (!o.t) return false; const P = K.P, d = Math.hypot(o.t.x - P.x, o.t.y - P.y); for (let i = -2; i <= 2; i++) shot(P.a + i * 0.3, 250, K.st.atk * q.sk * o.full, d, { hot: true, fin: true, kind: 'skill' }); return true; }, // 다섯 갈래로 한꺼번에
      step, end() { vol.length = 0; }, look() { const A = K.P.art, on = drawn(); return { wc: on ? q.hot : q.col, glow: on ? 'rgba(255,208,74,.2)' : '', rest: A && A.s > 0.1 ? K.P.a : undefined }; },
      move: () => undefined,
      under() { // 패인 길과 화살의 그림자
        if (K.P.dead) return; const c = K.c, k = K.wide(); c.lineCap = 'round';
        vol.forEach((o) => {
          const u = Math.cos(o.a), w = Math.sin(o.a), al = K.clamp((o.T - o.t) * 3, 0, 1); c.globalAlpha = al * 0.8; [[o.fin ? 15 : 10, 'rgba(12,7,4,.6)'], [o.fin ? 5 : 3, o.hot ? '#ffcf5a' : '#c9a878']].forEach(([z, col]) => { c.strokeStyle = col; c.lineWidth = z; c.beginPath(); c.moveTo(o.x + u * 18, o.y + 4 + w * 18); c.lineTo(o.x + u * o.d, o.y + 4 + w * o.d); c.stroke(); });
          o.s.forEach((s) => { if (!s.on) return; const p = K.clamp((o.t - s.t) / q.fall, 0, 1), r = q.r * k * (o.fin ? 1.25 : 1); c.globalAlpha = al * (s.on === 2 ? 0.75 : 0.5); K.el(s.x, s.y + 3, r * (0.5 + p * 0.5), r * (0.42 + p * 0.42), 'rgba(14,8,4,.55)'); if (s.on === 2) { const z = K.clamp((o.t - s.t - q.fall) / 0.2, 0, 1); if (z < 1) { c.globalAlpha = 1 - z; c.strokeStyle = o.hot ? q.hot : '#fff2d0'; c.lineWidth = 5 * (1 - z) + 1; c.beginPath(); c.ellipse(s.x, s.y + 3, r * (0.6 + z * 0.5), r * (0.5 + z * 0.42), 0, 0, TAU); c.stroke(); } } });
        });
      },
      over() {
        if (K.P.dead) return; const c = K.c; c.lineCap = 'round'; c.lineJoin = 'round';
        vol.forEach((o) => {
          const u = Math.cos(o.a), w = Math.sin(o.a), m = o.fin ? 5 : 3, end = o.T - o.t; c.globalAlpha = K.clamp(end * 4, 0, 1);
          for (let k = 0; k < 4; k++) { // 테두리, 살대, 깃을 한 발치씩 묶어서 그린다
            c.strokeStyle = [EDGE, o.hot ? q.hot : q.col, '#d8432e', '#fff'][k]; c.lineWidth = [6.6, 3, 4.6, 1.4][k]; c.beginPath();
            o.s.forEach((s, i) => { if (!s.on) return; const h = s.on === 2 ? 0 : (1 - (o.t - s.t) / q.fall) * 190, lx = -u * 7 - 3, l = s.on === 2 ? 23 : 30; for (let j = 0; j < m; j++) { const v = pins[(j + i) % 5], x = s.x + v[0] * (o.fin ? 1.5 : 1) + lx * h / 60, y = s.y + v[1] * (o.fin ? 1.4 : 1) - h; if (k < 2) { c.moveTo(x, y); c.lineTo(x + lx, y - l); } else if (k === 2) { c.moveTo(x + lx * 0.74, y - l * 0.74); c.lineTo(x + lx, y - l); } else if (s.on === 1) { c.moveTo(x + lx * 1.3, y - l * 1.5); c.lineTo(x + lx * 2.2, y - l * 2.6); } } }); c.stroke();
          }
          if (o.d >= o.L) return; c.globalAlpha = 1; const z = o.fin ? 1.9 : 1.45, x = o.x + u * o.d, y = o.y - 8 + w * o.d, b = Math.min(o.d, 120), g = z * 8; // 큰 화살과 그 뒤의 바람
          [[1, EDGE, 0.5], [0.72, o.hot ? q.hot : q.col, 0.95], [0.3, '#fff', 1]].forEach(([f, col, al]) => { c.globalAlpha = al; c.fillStyle = col; c.beginPath(); c.moveTo(x - u * b, y - w * b); c.lineTo(x - u * 14 - w * g * f, y - w * 14 + u * g * f); c.lineTo(x, y); c.lineTo(x - u * 14 + w * g * f, y - w * 14 - u * g * f); c.fill(); });
          c.globalAlpha = 1; bolt(x + u * 10, y + w * 10, o.a, z, o.hot ? '#ffe38a' : '#f4f0e6');
        });
      },
    };
  };

  /* ---------- 끊이지 않는 불길: 지팡이 끝에서 이어져 나가는 불줄기 ---------- */
  FORMS.beam = (K) => {
    const q = Q.beam, { ok, cask, each, near, hit, thump } = kit(K);
    // a 줄기가 보는 쪽, on 0~1 켜진 만큼, e 쫓는 적, heat 0~1 굵어진 만큼, fuel 남은 타격, cd 다음 타격까지, n 타격 수, hot 세 번째 공격으로 치솟는 동안, done 이번 타격에 이미 맞은 적, spin 스킬
    const b = { a: 0, on: 0, e: null, heat: 0, fuel: 0, cd: 0, n: 0, v: 0, hot: 0, done: [], idle: 9, sw: 0, dir: 1, spin: null, snd: 0, hw: 0, len: 0, fl: [] };
    const width = () => (q.w + (q.w2 - q.w) * b.heat) * K.wide() * (b.hot > 0 ? 1.45 : 1) * (b.spin ? 1.3 : 1), long = () => K.reach() * (b.spin ? 1.05 : 1);
    const on = (e, a, hw, L) => { const x = e.x - K.P.x, y = e.y - K.P.y, al = x * Math.cos(a) + y * Math.sin(a), sd = Math.abs(y * Math.cos(a) - x * Math.sin(a)); return al > -e.r * 0.5 && al < L + e.r && sd < hw + e.r * 0.85; };
    const next = () => { const P = K.P, L = long(); let m = null, lo = 1e9; each((e) => { const d = Math.hypot(e.x - P.x, e.y - P.y) - e.r; if (d > L) return; const k = d + Math.abs(K.turnTo(b.a, K.at(P, e.x, e.y))) * 55 + (e.aw ? 0 : 200); if (k < lo) { lo = k; m = e; } }); return m; }; // 가깝고 덜 돌아도 되는 적부터
    const emb = (e) => { K.ember(e.x, e.y, 1 - e.r); K.kindle(e.x, e.y, 1 - e.r); }; // 맞은 적 하나에게만 불씨를 붙인다
    // 무리를 태울 때는 노린 적의 좌우를 훑는다. 센 적에게는 곧게 꽂는다
    function sweep(L, dt) { const P = K.P, a = K.at(P, b.e.x, b.e.y); if (b.e.k !== 'mob') return a; let lo = 0, hi = 0; each((e) => { if (!e.aw || Math.hypot(e.x - P.x, e.y - P.y) - e.r > L) return; const q2 = K.turnTo(a, K.at(P, e.x, e.y)); if (Math.abs(q2) > q.sway) return; lo = Math.min(lo, q2); hi = Math.max(hi, q2); }); if (hi - lo < 0.12) return a; b.sw += dt * b.dir * q.swing; if (b.sw > hi) { b.sw = hi; b.dir = -1; } if (b.sw < lo) { b.sw = lo; b.dir = 1; } return a + b.sw; }
    function step(dt) {
      const P = K.P, W = K.W; b.idle += dt; b.hot = Math.max(0, b.hot - dt); b.fl.forEach((f) => { f.t += dt; }); while (b.fl.length && b.fl[0].t > 0.16) b.fl.shift();
      if (b.spin) return whirl(dt);
      const free = !P.roll && !P.ult && !P.dash, L = long(); if (!b.e || !(ok(b.e) || cask(b.e)) || Math.hypot(b.e.x - P.x, b.e.y - P.y) - b.e.r > L + 12) { const e = free ? next() : null; if (e !== b.e && b.e) b.heat *= 0.6; b.e = e; }
      const live = free && b.e && b.idle < 1.2; if (!live) { b.on = Math.max(0, b.on - dt / 0.16); b.heat = Math.max(0, b.heat - dt); b.hw = width(); return; }
      b.on = Math.min(1, b.on + dt / 0.09); b.hw = width(); b.len = L; let n = 0; const to = K.turnTo(b.a, sweep(L, dt)), was = b.done.length > 0 || on(b.e, b.a, b.hw, L), m = (was ? q.turn : q.seek) * dt; b.a += K.clamp(to, -m, m);
      P.swA = b.a; P.sw = Math.max(P.sw, 0.5); if (!P.mv) P.a = b.a; // 지팡이는 늘 줄기를 따라간다
      if ((b.cd -= dt) <= 0 && b.fuel > 0) { if (b.done.length) { b.fuel--; b.n++; } b.done.length = 0; b.cd = (b.fuel > q.tick ? 0.55 : 1) / (K.st.aps * 1.7 * K.quick() * q.tick); for (let d = 30; d < L; d += 44) K.smash(P.x + Math.cos(b.a) * d, P.y + Math.sin(b.a) * d, Math.max(16, b.hw)); }
      if (b.fuel <= 0) return; const v = b.v * (q.cold + (q.hot - q.cold) * b.heat), coal = b.n % q.em === q.em - 1;
      each((e) => { if (b.done.includes(e) || !on(e, b.a, b.hw, L)) return; b.done.push(e); n++; if (hit(e, v, 'atk', b.hot > 0 ? 34 : 9, 100 / q.tick)) { if (coal) emb(e); if (b.fl.length > 16) b.fl.shift(); b.fl.push({ x: e.x, y: e.y - 8, t: 0 }); } });
      if (b.done.length) b.heat = Math.min(1, b.heat + dt / q.heat); if (n && b.hot > 0.3) thump(3.5); if ((b.snd -= dt) <= 0) { b.snd = 0.45; K.snd('flame', { gain: 0.5 + b.heat * 0.3, rate: 1.25 - b.heat * 0.3 }); }
    }
    function whirl(dt) { // 스킬: 줄기가 사방을 훑어 불의 고리를 그린다
      const s = b.spin, P = K.P, a0 = b.a, k = dt / q.skT * TAU * q.skN; s.t += dt; b.on = 1; b.heat = Math.max(b.heat, 0.7); b.hw = width(); b.len = long(); b.a += k; P.a = P.swA = b.a; P.sw = Math.max(P.sw, 0.5); const turn = Math.floor((s.a += k) / TAU); if (turn !== s.turn && turn < q.skN) { s.turn = turn; s.hit.length = 0; K.smash(P.x, P.y, b.len * 0.95); }
      each((e) => { if (s.hit.includes(e)) return; let in2 = false; for (let i = 0; i <= 4 && !in2; i++) in2 = on(e, a0 + k * i / 4, b.hw, b.len); if (!in2) return; s.hit.push(e); if (hit(e, K.st.atk * q.sk * s.full, 'skill', 70)) emb(e); });
      if (P.dash || P.roll || P.ult || s.t >= q.skT) { b.spin = null; b.e = null; b.idle = 0; }
    }
    const SK = [[1.5, '#3a0c04', 0.8], [1.22, '#e8431a', 1], [0.9, '#ff8a28', 1], [0.56, '#ffd05a', 1], [0.27, '#fffbe2', 1]];
    // 불줄기 하나. 가장자리가 물결치며 바깥으로 흐르고 끝은 갈라진 혀로 가늘어진다
    function stream(x, y, a, L, hw, al) {
      const c = K.c, t = K.W.t, n = 17, j = K.calm ? 0.06 : 0.17, wob = (d, s) => 1 + Math.sin(d * 0.085 - t * 27 + s * 2) * j + Math.sin(d * 0.19 - t * 43 + s * 5) * j * 0.6; c.save(); c.translate(x, y); c.rotate(a);
      SK.forEach(([k, col, o]) => { const l = L + (k > 1 ? 8 : 0) - (1 - Math.min(1, k)) * 46, w = (d) => hw * k * Math.min(1, 0.5 + d / 60) * (d > l - 42 ? Math.sqrt(Math.max(0, (l - d) / 42)) : 1) * (k > 1 ? 1 : 0.94); c.globalAlpha = o * al; c.fillStyle = col; c.beginPath(); c.moveTo(0, 0); for (let i = 0; i <= n; i++) { const d = l * i / n; c.lineTo(d, -w(d) * wob(d, 0)); } for (let i = n; i >= 0; i--) { const d = l * i / n; c.lineTo(d, w(d) * wob(d, 1)); } c.fill(); });
      for (let i = 0; i < 7; i++) { const u = (t * 2.6 + i / 7) % 1, d = 20 + u * (L - 34), s = i % 2 ? 1 : -1, w = hw * (1.05 + 0.3 * Math.sin(u * Math.PI)) * s, z = (5 + hw * 0.42) * Math.sin(u * Math.PI); c.globalAlpha = al; [[1.3, '#3a0c04'], [1, '#ff6a1e'], [0.55, '#ffd05a']].forEach(([k, col]) => { c.fillStyle = col; c.beginPath(); c.moveTo(d - z * 1.1 * k, w * 0.78); c.quadraticCurveTo(d, w + z * k * s, d + z * 2.3 * k, w + z * 0.9 * k * s); c.quadraticCurveTo(d + z * k, w * 0.9, d + z * 0.9 * k, w * 0.7); c.fill(); }); } // 옆으로 날름거리는 불꽃
      c.restore();
    }
    return {
      dmg: q.dmg, reach: q.reach, arc: 0,
      swing(o) { if (b.on <= 0 || !b.e || !ok(b.e) || cask(o.t)) { b.e = o.t; if (b.on <= 0) b.a = K.at(K.P, o.t.x, o.t.y); } b.v = o.v; b.fuel = Math.min(q.tick * 3, b.fuel + q.tick); b.idle = 0; b.hot = o.fin ? 0.9 / (K.st.aps * 1.7 * K.quick()) : 0; if (o.fin) { K.snd('blow', { gain: 0.5 }); if (b.on > 0.5) K.burst(K.P.x + Math.cos(b.a) * 40, K.P.y - 10 + Math.sin(b.a) * 36, '#ffb04a', 8, 260); } return []; },
      skill(o) { b.spin = { t: 0, a: 0, turn: 0, hit: [], full: o.full }; if (o.t && b.on <= 0) b.a = K.at(K.P, o.t.x, o.t.y); K.snd('flame'); return true; },
      step, end() { b.on = b.fuel = 0; b.spin = b.e = null; }, look() { const a = b.on * (0.16 + b.heat * 0.14); return { wc: '#ffb04a', glow: a > 0.02 ? `rgba(255,120,30,${a.toFixed(2)})` : '', rest: undefined }; },
      move: (t, d) => (d < K.reach() * 0.85 + t.r ? [0, 0] : undefined),
      under() { // 줄기 아래의 바닥이 달아오른다
        if (b.on <= 0 || K.P.dead) return; const c = K.c, P = K.P, u = Math.cos(b.a), w = Math.sin(b.a); c.lineCap = 'round'; c.globalAlpha = b.on; [[b.hw * 5, 'rgba(255,96,24,.13)'], [b.hw * 3, 'rgba(255,130,40,.18)']].forEach(([z, col]) => { c.strokeStyle = col; c.lineWidth = z; c.beginPath(); c.moveTo(P.x + u * 20, P.y + 6 + w * 20); c.lineTo(P.x + u * b.len, P.y + 6 + w * b.len); c.stroke(); });
        if (b.spin) { const k = Math.min(1, b.spin.a / TAU) * TAU; c.strokeStyle = 'rgba(255,120,40,.5)'; c.lineWidth = 16; c.beginPath(); c.arc(P.x, P.y, b.len * 0.94, b.a - k, b.a); c.stroke(); c.strokeStyle = '#ffd05a'; c.lineWidth = 5; c.stroke(); } // 훑고 간 자리의 고리
      },
      over() {
        if (b.on <= 0 || K.P.dead) return; const c = K.c, P = K.P, u = Math.cos(b.a), w = Math.sin(b.a), x = P.x + u * 40, y = P.y - 9 + w * 38, L = Math.max(30, (b.len - 38) * (0.35 + 0.65 * b.on));
        if (b.spin) for (let i = 3; i > 0; i--) stream(P.x + Math.cos(b.a - i * 0.13) * 40, P.y - 9 + Math.sin(b.a - i * 0.13) * 38, b.a - i * 0.13, L, b.hw * 0.8, 0.34 - i * 0.08);
        stream(x, y, b.a, L, b.hw * (0.35 + 0.65 * b.on), Math.min(1, b.on * 1.5));
        b.fl.forEach((f) => { const p = f.t / 0.16, r = (9 + b.hw) * (0.75 + p * 0.6); c.globalAlpha = (1 - p) * b.on; c.save(); c.translate(f.x, f.y); c.rotate(f.x); [[1.15, '#e8431a'], [0.85, '#ffb03a'], [0.5, '#fffbe2']].forEach(([k, col]) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 12; i++) { const q2 = i * TAU / 12, l = r * k * (i % 2 ? 0.55 : 1.1); c.lineTo(Math.cos(q2) * l, Math.sin(q2) * l); } c.fill(); }); c.restore(); }); // 꿰인 적마다 터지는 불꽃
        c.globalAlpha = b.on; const z = 8 + b.hw * 0.5; K.el(x, y, z * 1.25, z * 1.25, '#e8431a'); K.el(x, y, z * 0.95, z * 0.95, '#ffb03a'); K.el(x, y, z * 0.55, z * 0.55, '#fffbe2');
      },
    };
  };

  /* ---------- 얼음 별: 적 사이를 천천히 지나며 조각을 뿌린다 ---------- */
  FORMS.orb = (K) => {
    const q = Q.orb, { ok, each, near, hit, thump, fill } = kit(K), star = [], sprays = [];
    // 별: o 적 곁에 닿아 뿌리기 시작했는가, t 그때부터의 시간, c 다음 조각까지, w 뿌리는 쪽, hit [적, 때, ...], own 스킬로 발밑에 깐 것. 조각 한 벌: n 갈래가 한 자리에서 함께 퍼진다
    function spray(x, y, a, n, far, v, kind, z) { if (sprays.length >= 24) sprays.shift(); sprays.push({ x, y, a, n, far, v, kind, z, d: 8, hit: [] }); }
    function pop(s) { // 터진다
      const z = s.z; K.smash(s.x, s.y, 62 * z); K.show({ k: 'ring', x: s.x, y: s.y, r: 62 * z, T: 0.34, col: '#dff8ff' }); K.show({ k: 'star', x: s.x, y: s.y - 6, r: 58 * z, T: 0.24, col: '#9fe6ff' }); K.burst(s.x, s.y - 6, '#d8f6ff', 14, 300); K.snd('urn', { gain: 0.8, rate: 1.25 }); if (!K.calm) K.quake(s.fin ? 5 : 2.5);
      if (s.kind === 'atk') { const r = q.lit2 * K.wide() * (s.fin ? 1.25 : 1); K.ember(s.x, s.y, r); K.kindle(s.x, s.y, r); }
      spray(s.x, s.y, s.w, s.own ? 20 : 12, q.far * 1.4 * (s.own ? 1.3 : s.fin ? 1.25 : 1) * K.wide(), s.v * (s.own ? q.sk * 2 : q.boom), s.kind, s.fin ? 1.35 : 1.1);
    }
    function step(dt) {
      const W = K.W, P = K.P, wide = K.wide(); for (let i = star.length - 1; i >= 0; i--) {
        const s = star[i], r = s.r; s.age += dt; for (let j = s.tr.length - 2; j > 1; j -= 2) { const m = Math.min(1, dt * 14); s.tr[j] += (s.tr[j - 2] - s.tr[j]) * m; s.tr[j + 1] += (s.tr[j - 1] - s.tr[j + 1]) * m; } s.tr[0] = s.x; s.tr[1] = s.y;
        if (s.own) { s.x = P.x; s.y = P.y; } else { // 아직 안 맞은 적부터, 없으면 곁의 적을 맴돈다
          const e = near(s.x, s.y, 250, (o) => !s.hit.includes(o)) || near(s.x, s.y, 250), d = e ? Math.hypot(e.x - s.x, e.y - s.y) - e.r : 0; if (e) { const m = (d > 70 ? 7 : 2.6) * dt; s.a += K.clamp(K.turnTo(s.a, K.at(s, e.x, e.y)), -m, m); }
          if (!s.o && (!e || d < 44 || s.age > 0.9)) s.o = true; const v = e && d > 60 ? q.fast : q.v; s.v2 += (v - s.v2) * Math.min(1, 9 * dt); s.x += Math.cos(s.a) * s.v2 * dt; s.y += Math.sin(s.a) * s.v2 * dt;
        }
        each((e) => { if (Math.hypot(e.x - s.x, e.y - s.y) > r + e.r) return; const j = s.hit.indexOf(e); if (j >= 0 && W.t - s.hit[j + 1] < 0.8) return; if (j >= 0) s.hit[j + 1] = W.t; else s.hit.push(e, W.t); if (hit(e, s.v * (s.own ? 1 : j < 0 ? 1 : q.again), s.kind, s.fin ? 60 : 20)) { if (j < 0) { const r2 = s.lit++ ? 1 - e.r : q.lit * K.wide(); K.ember(e.x, e.y, r2); K.kindle(e.x, e.y, r2); } K.burst(e.x, e.y - 8, '#bfeeff', 5, 200); if (s.fin && j < 0) thump(4); } });
        if (s.o) { s.t += dt; if ((s.c -= dt) <= 0) { s.c += q.gap; s.w += 0.44; K.smash(s.x, s.y, r + 6); spray(s.x, s.y, s.w, s.own ? 6 : s.fin ? 4 : 3, q.far * (s.own ? 1.5 : s.fin ? 1.3 : 1) * wide, s.v * (s.own ? q.sk : q.shard), s.kind, s.fin ? 1.25 : 1); if (++s.n % 3 === 1) K.snd('drop', { gain: 0.28, rate: 1.1 + (s.n % 5) * 0.08 }); } }
        if (s.t >= s.T) { star.splice(i, 1); pop(s); }
      }
      for (let i = sprays.length - 1; i >= 0; i--) {
        const s = sprays[i]; s.d += 430 * dt; for (let j = 0; j < s.n; j++) { const a = s.a + j * TAU / s.n, x = s.x + Math.cos(a) * s.d, y = s.y + Math.sin(a) * s.d; each((e) => { if (s.hit.includes(e) || Math.hypot(e.x - x, e.y - y) > 9 * s.z + e.r) return; s.hit.push(e); if (hit(e, s.v * (e.r > 20 ? q.thick : 1), s.kind, 12, q.proc) && e.hp > 0 && K.chance(q.ice) && W.t > (e.frT || 0)) { e.frT = W.t + 1.7; K.ice(e, 0.9); } }); } // 한 벌은 같은 적을 한 번만 찌른다
        if (s.d > s.far) sprays.splice(i, 1);
      }
    }
    const spike = (r, w, n, off) => { const l = []; for (let i = 0; i < n * 2; i++) { const a = off + i * Math.PI / n, d = i % 2 ? w : r; l.push(Math.cos(a) * d, Math.sin(a) * d); } return l; }, BIG = spike(1, 0.42, 6, 0), SMALL = spike(0.72, 0.36, 6, Math.PI / 6), DIA = [14, 0, 0, -5.4, -13, 0, 0, 5.4], LIT = [11, 0, 0, -3, -9, 0];
    function gem(x, y, r, a, al) { // 여섯 모난 별
      const c = K.c; c.globalAlpha = al; c.save(); c.translate(x, y); c.rotate(a); c.scale(r, r); c.lineJoin = 'round'; fill(BIG, '#10243e'); c.strokeStyle = '#10243e'; c.lineWidth = 0.26; c.stroke(); fill(SMALL, '#3f9fd8'); fill(BIG, '#8fe0ff'); for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? '#dff8ff' : '#56b6ea'; const b = i * Math.PI / 3; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(b) * 0.96, Math.sin(b) * 0.96); c.lineTo(Math.cos(b + 0.52) * 0.42, Math.sin(b + 0.52) * 0.42); c.fill(); } c.restore(); K.el(x, y, r * 0.3, r * 0.3, '#fff');
    }
    function body(s) { const c = K.c, y = s.y - (s.own ? -4 : 7), left = s.T - s.t, z = s.r * (1 + Math.sin(K.W.t * 15) * 0.05) * (left < 0.25 ? 1 + (0.25 - left) * 1.6 : 1) * Math.min(1, 0.4 + s.age * 6); c.globalAlpha = 0.2; K.el(s.x, y, z * 1.9, z * 1.9, '#5fc4f4'); c.globalAlpha = 0.3; K.el(s.x, y, z * 1.4, z * 1.4, '#a8ecff'); gem(s.x, y, z * 1.3, s.w * 0.9 + s.age * 5, s.own ? 0.85 : 1); }
    return {
      dmg: q.dmg, rate: q.rate, arc: 0,
      swing(o) {
        const P = K.P, r = q.r * (o.fin ? 2 : 1) * Math.sqrt(K.wide()), free = star.filter((s) => !s.own); if (free.length >= q.max) { star.splice(star.indexOf(free[0]), 1); pop(free[0]); } const x = P.x + Math.cos(P.a) * 26, y = P.y + Math.sin(P.a) * 24;
        star.push({ x, y, a: P.a, v: o.v, v2: q.fast, r, z: o.fin ? 1.5 : 1, fin: o.fin, o: false, t: 0, T: q.T, age: 0, lit: 0, c: 0, w: P.a, n: 0, hit: [], tr: [x, y, x, y, x, y, x, y, x, y, x, y], kind: 'atk', own: false }); K.snd('ready', { gain: 0.22, rate: 1.4 }); return [];
      },
      skill(o) { // 커다란 별이 발밑에서 돌며 함께 걷는다
        const P = K.P, r = q.skR * Math.sqrt(K.wide()); for (let i = star.length - 1; i >= 0; i--) if (star[i].own) star.splice(i, 1); star.push({ x: P.x, y: P.y, a: 0, v: K.st.atk * o.full, v2: 0, r, z: 2, fin: true, o: true, t: 0, T: q.skT, age: 0, lit: 0, c: 0, w: P.a, n: 0, hit: [], tr: [P.x, P.y, P.x, P.y], kind: 'skill', own: true }); K.show({ k: 'ring', x: P.x, y: P.y, r: 90, T: 0.4, col: '#9fe6ff' }); K.snd('vortex'); return true;
      },
      step, end() { star.length = sprays.length = 0; }, look: () => ({ wc: '#9fe6ff', glow: star.length ? '' : 'rgba(120,210,255,.2)', rest: undefined }),
      move: (t, d) => (d < K.reach() * 0.85 + t.r ? [0, 0] : undefined),
      under() { if (K.P.dead) return; const c = K.c; star.forEach((s) => { for (let j = s.tr.length - 2; j >= 0; j -= 2) { c.globalAlpha = 0.34 * (1 - j / s.tr.length); K.el(s.tr[j], s.tr[j + 1] + 8, s.r * (1.5 - j * 0.06), s.r * (0.9 - j * 0.04), '#7fd0f4'); } c.globalAlpha = 0.5; K.el(s.x, s.y + 9, s.r * 0.95, s.r * 0.45, '#081420'); if (s.own) body(s); }); },
      over() {
        if (K.P.dead) return; const c = K.c;
        sprays.forEach((s) => { const p = s.d / s.far, al = K.clamp((1 - p) * 4, 0, 1); for (let j = 0; j < s.n; j++) { const a = s.a + j * TAU / s.n; c.save(); c.translate(s.x + Math.cos(a) * s.d, s.y - 6 + Math.sin(a) * s.d); c.rotate(a); c.scale(s.z, s.z); c.globalAlpha = al * 0.4; fill([-2, -3.4, -Math.min(34, s.d), 0, -2, 3.4], '#9fe6ff'); c.globalAlpha = al; fill(DIA, '#8fe0ff'); c.strokeStyle = '#10243e'; c.lineWidth = 2.2; c.lineJoin = 'round'; c.stroke(); fill(LIT, '#fff'); c.restore(); } });
        star.forEach((s) => { if (!s.own) body(s); });
      },
    };
  };
}
