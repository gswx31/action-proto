/* 마왕성 정복기: 지역마다 다른 싸움. 차례대로 성문 '나팔수', 예배당 '일어나는 망자', 옥좌 '군기', 심연 '빛샘'.
 * 층을 지을 때마다 field.js 의 landIn 이 새로 불러서, 그 층에서만 쓰는 것은 모두 이 안에 둔다. 비워 두면([]) 규칙 없는 던전이 된다.
 * K 는 field.js 가 넘겨 주는 것. W, P, st, R, c 는 층마다 바뀌므로 쓸 때마다 K 에서 읽는다.
 * 쓰는 이름: hp 무리의 체력 배수, make() 층을 다 지은 뒤, tick(dt), hurt(e, v, kind) 적이 받는 피해의 배수, died(e) 쓰러지는 순간(true 면 아직 안 죽은 것), walk(e, dt, d, dx, dy) 나팔수와 기수의 걸음, auto(awake) 손을 뗐을 때 갈 쪽, body(e) 나팔수와 기수의 그림, props() 깊이를 맞춰 그릴 것, floor() over() glow() 바닥, 모두의 위, 어둠의 위, lit() 어둠을 걷어 낼 자리, see() 횃불이 닿는 거리
 * 적에게 붙이는 칸: bear 나팔수('horn')와 기수('flag'), tint 몸에 물드는 빛깔(걸음마다 새로 정한다), prone 쓰러져 누운 쪽, rich 골드와 경험치 두 배
 */
'use strict';
const LANDS = (() => {
  const TAU = Math.PI * 2, gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (u) => { u = clamp(u, 0, 1); return 1 - (1 - u) * (1 - u); };
  const own = (e) => (e.k === 'mob' || e.k === 'elite') && !e.lord && !e.box && !e.in && !e.gone; // 규칙에 걸리는 적. 파수꾼과 보스와 타락자는 아니다
  const near = (K, o) => Math.abs(o.x - K.P.x) < 430 && Math.abs(o.y - K.P.y) < 760; // 화면에 들 만한 것만 그린다
  const packs = (K) => { const m = {}; K.W.en.forEach((e) => { if (e.pack && own(e)) (m[e.pack] = m[e.pack] || []).push(e); }); return Object.values(m).sort(() => Math.random() - 0.5); };
  const ringed = (K, o) => !K.W.hold || !K.W.hold.on || K.W.lord || gap(o, K.W.hold) < K.W.hold.r; // 의식을 치르는 동안에는 진 밖으로 나가지 않는다
  const inPen = (K, o, r) => K.W.pen && gap(o, K.W.pen) < K.W.pen.r + r;
  const off = (P, was, o) => { const dx = P.x - was.x, dy = P.y - was.y, l = dx * dx + dy * dy, t = l > 1 && l < 8100 ? clamp(((o.x - was.x) * dx + (o.y - was.y) * dy) / l, 0, 1) : 1; return Math.hypot(was.x + dx * t - o.x, was.y + dy * t - o.y); }; // 구르며 지나간 길에서 얼마나 떨어져 있나
  const word = (K, x, y, s, col, z) => { const q = K.spot(x, y - 26, 34); if (Math.abs(q[0] - x) < 60 && Math.abs(q[1] + 26 - y) < 160) K.txt(q[0], q[1] + 26, s, col, z); }; // 화면 끝에 걸친 글자는 안으로 당긴다. 아주 밖의 일은 길잡이 화살표와 겹치므로 쓰지 않는다
  const beside = (K, x, y, m) => { const W = K.W, hit = (o) => Math.hypot(o.x - x, o.y - y) < m, s = W.en.find((e) => e.k === 'seal' && hit(e)) || W.objs.find((o) => o.k !== 'urn' && hit(o)); return s ? s.x + (s.x < W.w / 2 ? m : -m) : x; }; // 봉인석과 갇힌 사람을 몸으로 가리지 않게 곁에 세운다
  const spent = (K, awake) => K.W.run || (!awake && K.R.hp < K.st.hp * 0.35); // 지쳤으면 자는 무리를 일부러 깨우러 가지 않는다
  const turn = (K, e, dt, dx, dy) => { const q = 3 * dt; e.a += clamp(K.turnTo(e.a, Math.atan2(dy, dx)), -q, q); }; // 다른 졸개처럼 천천히 돌아본다. 바로 돌면 등을 잡을 수 없다
  const gold = (K, k) => Math.max(1, Math.round((0.6 + 0.2 * K.W.f) * k * (1 + K.st.a.gold / 100)));

  /* ---------- 성문: 나팔수 ----------
   * 무리가 깨면 뒤에 선 나팔수가 숨을 들이켠다. 다 차기 전에 잡으면 나팔이 내 것이고, 불게 두면 자던 무리 둘이 달려오는 대신 두 배를 준다 */
  const horn = (K) => {
    const BREATH = 2.8, AGAIN = 10, fell = []; let all = [], waves = [];
    // 커다란 쇠나팔. 입에 대는 쪽이 (0, 0)이고 앞으로 늘어졌다가 머리보다 높이 솟는다. f 보는 쪽, a 기울기, z 크기, C 맞았을 때 하얗게
    function tube(x, y, f, a, z, C = (v) => v) {
      const c = K.c, l = [], r = []; c.save(); c.translate(x, y); c.scale(f * z, z); c.rotate(a);
      for (let i = 0; i <= 14; i++) { const t = i / 14, u = 1 - t, px = 3 * u * u * t * 6 + 3 * u * t * t * 34 + t * t * t * 25, py = 3 * u * u * t * 21 + 3 * u * t * t * 19 - t * t * t * 42, qx = 18 * u * u + 6 * u * t * 28 - 27 * t * t, qy = 63 * u * u - 12 * u * t - 183 * t * t, n = Math.hypot(qx, qy) || 1, w = 1.7 + t * t * 6.5 + (t > 0.9 ? (t - 0.9) * 42 : 0); l.push([px - qy / n * w, py + qx / n * w]); r.push([px + qy / n * w, py - qx / n * w]); }
      const path = () => { c.beginPath(); l.forEach((q) => c.lineTo(q[0], q[1])); r.slice().reverse().forEach((q) => c.lineTo(q[0], q[1])); c.closePath(); };
      c.lineJoin = 'round'; path(); c.strokeStyle = '#2e1a06'; c.lineWidth = 4; c.stroke(); c.fillStyle = C('#c98a22'); c.fill(); c.strokeStyle = C('#ffe08a'); c.lineWidth = 2; c.lineCap = 'round'; c.beginPath(); r.slice(3, 14).forEach((q) => c.lineTo(q[0] - 1.6, q[1])); c.stroke();
      const e0 = l[14], e1 = r[14], mx = (e0[0] + e1[0]) / 2, my = (e0[1] + e1[1]) / 2, ma = Math.atan2(e1[1] - e0[1], e1[0] - e0[0]), ml = Math.hypot(e1[0] - e0[0], e1[1] - e0[1]) / 2 + 1; c.beginPath(); c.ellipse(mx, my, ml, 5.4, ma, 0, TAU); c.fillStyle = C('#ffd873'); c.fill(); c.beginPath(); c.ellipse(mx, my - 0.6, ml - 2.8, 3.1, ma, 0, TAU); c.fillStyle = '#3a1e06'; c.fill();
      [5, 9].forEach((i) => { c.strokeStyle = C('#fff0b0'); c.lineWidth = 2.6; c.beginPath(); c.moveTo(...l[i]); c.lineTo(...r[i]); c.stroke(); }); c.restore();
    }
    const face = (e) => (Math.cos(e.a) >= 0 ? 1 : -1), tilt = (e) => (e.hb > 0 ? 0.2 * Math.min(1, e.hb * 4) + Math.sin(K.W.t * 30) * 0.012 * e.hb : e.puff > 0 ? 0.42 : 0), lift = (e) => (e.hb > 0 || e.puff > 0 ? 3 : 0);
    const asleep = () => { const m = {}; K.W.en.forEach((o) => { if (o.pack && !o.aw && own(o) && !(m[o.pack] && gap(m[o.pack], K.P) < gap(o, K.P))) m[o.pack] = o; }); return Object.values(m); }; // 자는 무리마다 내게 가장 가까운 하나
    function blow(e) {
      const W = K.W, l = asleep().sort((a, b) => gap(a, e) - gap(b, e)).slice(0, 2); e.hb = 0; e.hw = AGAIN; if (!l.length) return; e.blew = true; e.puff = 0.7; // 그사이 부를 무리가 없어졌으면 분 것으로 치지 않는다
     
      l.forEach((q) => { W.en.forEach((o) => { if (o.pack !== q.pack || !own(o)) return; o.aw = true; if (o.bear) return; o.rich = o.hot = true; o.rush = 3.4; }); W.bolts.push({ k: 'bang', x: q.x, y: q.y - q.r * 2.6 - 8, t: 0, T: 0.9, col: '#ff4a2a' }); });
      waves.push({ x: e.x, y: e.y - 20, t: 0 }); word(K, e.x, e.y - 92, '총공격', '#ff6a3a', 27); K.quake(K.calm ? 0 : 6); K.snd('bray'); K.buzz([50, 30, 90]);
    }
    return {
      hp: 1.15,
      make() {
        const W = K.W, l = packs(K).filter((q) => q.length > 3); l.slice(0, Math.ceil(l.length / 2)).forEach((q) => {
          const e0 = ['', 'eva', 'vam', 'ref', 'psn'].map((t) => q.find((e) => e.k === 'mob' && !e.bear && (e.tr[0] || '') === t)).find(Boolean); if (!e0) return;
          const x = q.reduce((s, e) => s + e.x, 0) / q.length, y = Math.max(96, Math.min(...q.map((e) => e.y)) - 26), e = K.foe('mob', '나팔수', [], W.f, beside(K, x + K.rnd(-16, 16), y, 46), y, e0.pack); e.hp *= 1.6; e.max = e.hp; e.r = 13; e.bear = 'horn'; e.hb = 0; e.hw = 0.3; K.fit(e); W.en[W.en.indexOf(e0)] = e; all.push(e); // 무리의 맨 뒤에 선다
        });
      },
      tick(dt) {
        const W = K.W, P = K.P; all = all.filter((e) => !e.gone); waves = waves.filter((q) => (q.t += dt) < 1.2); for (let i = fell.length; i--;) if ((fell[i].t += dt) > 5) fell.splice(i, 1);
        if (W.pen) { all.forEach((e) => { e.hb = 0; e.hw = Math.max(e.hw, 1); }); return; } // 일대일을 하는 동안에는 아무도 부르지 않는다
        W.en.forEach((e) => { if (!(e.rush > 0)) return; e.rush -= dt; const d = gap(e, P); if (d < 140 || e.stun > 0 || e.act) return; e.x += (P.x - e.x) / d * 125 * dt; e.y += (P.y - e.y) / d * 125 * dt; K.fit(e); }); // 부름을 듣고 내달린다
        all.forEach((e) => {
          if (e.puff > 0) e.puff -= dt; if (!e.aw || e.stun > 0) return; // 맞고 비틀거리는 동안에는 숨이 안 찬다
          if (e.hb > 0) { e.hb += dt; if (e.hb >= BREATH) blow(e); return; } if ((e.hw -= dt) > 0) return; if (!asleep().length) { e.hw = 0.5; return; } e.hb = 0.001; K.snd('inhale');
        });
      },
      died(e) {
        const W = K.W; if (e.rich && !W.pen) K.coins(e.x, e.y, 2); if (e.bear !== 'horn') return; fell.push({ x: e.x + face(e) * 10, y: e.y, f: face(e), t: 0 });
        K.snd('clang'); if (W.pen || (e.blew && !(e.hb > 0))) return; e.gold = (e.gold || 0) + gold(K, 7); K.coins(e.x, e.y, 9); K.charge(12); word(K, e.x, e.y - 74, '저지', '#ffd873', 25); W.bolts.push({ k: 'ring', x: e.x, y: e.y - 8, r: 78, t: 0, T: 0.45, col: '#ffd873' }); K.burst(e.x, e.y - 20, '#ffd873', 18, 260); K.freeze(0.06);
      },
      walk(e, dt, d, dx, dy) { // 싸우지 않는다. 숨을 쉬는 동안에는 제자리에 서고, 아니면 물러난다
        if (e.bear !== 'horn') return false; turn(K, e, dt, dx, dy); if (e.hb > 0 || e.puff > 0) { e.ph += dt * 2; return true; }
        const W = K.W, wall = (v, m) => Math.max(0, (90 - v) / 90) - Math.max(0, (v - m + 90) / 90); let x = 0, y = 0; if (d < 235) { x = -dx / d + wall(e.x, W.w) * 1.8; y = -dy / d + wall(e.y - 20, W.h) * 1.8; } else if (d > 330) { x = dx / d; y = dy / d; }
        const q = Math.hypot(x, y); if (q > 0.05) { e.x += x / q * 66 * dt; e.y += y / q * 66 * dt; e.ph += dt * 8; } return true;
      },
      auto(awake) { if (spent(K, awake)) return null; const e = all.filter((q) => !q.gone && ringed(K, q) && gap(q, K.P) < 220).sort((a, b) => gap(a, K.P) - gap(b, K.P))[0]; return e ? K.go(e, Math.min(K.reach() * 0.75, 162) + e.r) : null; },
      body(e) {
        if (e.bear !== 'horn') return false; const c = K.c, C = (v) => (e.flash > 0 ? '#fff' : v), f = face(e), u = clamp(e.hb / BREATH, 0, 1), on = e.aw && e.stun <= 0, x = e.x - f * 3 - f * u * 3;
        K.fig(c, x, e.y, { s: 1.16, body: '#8c2f1a', pad: '#c08a2c', belt: '#3a1a10', skin: '#c9603a', horn: '#e6d6b0', w: '', a: e.a, sw: 0, side: 1, ph: e.ph, mv: on && !(e.hb > 0), white: e.flash > 0, eye: '#ffe25a' });
        K.el(x + f * 1, e.y - 11, 9.5 + u * 5, 9 + u * 4, C('#a33c20')); K.el(x + f * 2.4, e.y - 13, 4 + u * 3, 3.4 + u * 2, C('#c65a34')); // 들이켤수록 가슴이 부푼다
        if (e.hb > 0) K.el(x + f * 7.4, e.y - 21.5, 3.2 + u * 3, 2.8 + u * 2.6, C('#e2784a'));
        if (!e.gone) { tube(x + f * 7, e.y - 19 - lift(e), f, tilt(e), 1, C); c.strokeStyle = C('#c9603a'); c.lineWidth = 4.4; c.lineCap = 'round'; [[-4, -12, 15, -6], [4, -13, 21, -10]].forEach(([x1, y1, x2, y2]) => { c.beginPath(); c.moveTo(x + f * x1, e.y + y1); c.lineTo(x + f * x2, e.y + y2 - lift(e)); c.stroke(); K.el(x + f * x2, e.y + y2 - lift(e), 3.2, 3.2, C('#e2784a')); }); }
        return true;
      },
      props: () => fell.map((q) => ({ x: q.x, y: q.y, draw() { const u = Math.min(1, q.t / 0.5), b = q.t > 0.5 ? Math.max(0, Math.sin((q.t - 0.5) * 12)) * Math.max(0, 1 - (q.t - 0.5) * 3) * 9 : 0; K.c.globalAlpha = clamp((5 - q.t) * 1.5, 0, 1); K.el(q.x + q.f * 16, q.y + 7, 26, 6, 'rgba(0,0,0,.4)'); tube(q.x - q.f * 6, q.y + 2 - Math.sin(u * Math.PI) * 44 - b, q.f, u * 1.45 + (1 - u) * -3, 0.95); K.c.globalAlpha = 1; } })),
      glow() {
        const W = K.W, c = K.c; waves.forEach((q) => { for (let i = 0; i < 4; i++) { const t = q.t - i * 0.11; if (t <= 0) continue; const u = Math.min(1, t / 0.85); c.globalAlpha = (1 - u) * 0.85; c.strokeStyle = i % 2 ? '#fff0b0' : '#ffb03a'; c.lineWidth = 9 * (1 - u) + 2; c.beginPath(); c.arc(q.x, q.y, 20 + 620 * u, 0, TAU); c.stroke(); } c.globalAlpha = 1; });
        all.forEach((e) => {
          if (e.gone || !near(K, e)) return; const d = gap(e, K.P), f = face(e), far = clamp((d - 150) / 120, 0, 1); if (far > 0) { c.globalAlpha = far * 0.8; tube(e.x + f * 4, e.y - 19 - lift(e), f, tilt(e), 1); c.globalAlpha = 1; }
          const s = (W.t * 0.7 + e.ph * 0.01) % 1; if (s < 0.3 && !(e.hb > 0)) { const z = Math.sin(s / 0.3 * Math.PI) * 9, x = e.x + f * 29, y = e.y - 62; c.fillStyle = '#fff6cf'; c.beginPath(); for (let i = 0; i < 8; i++) { const a = i * TAU / 8, r = i % 2 ? z * 0.2 : z; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } c.fill(); } // 멀리서도 쇠가 번뜩인다
          if (!(e.hb > 0) || W.pen) return; const u = e.hb / BREATH, [x, y] = K.spot(e.x, e.y - 88, 20), r = 15 + (u > 0.75 && !K.calm ? Math.sin(W.t * 26) * 1.6 : 0), col = u > 0.7 ? '#ff4a2a' : u > 0.4 ? '#ff9a3a' : '#ffd873'; if (Math.abs(x - e.x) > 50 || Math.abs(y - e.y + 88) > 160) return; // 차오르는 숨
          K.el(x, y, r + 4, r + 4, 'rgba(10,6,4,.82)'); c.lineCap = 'butt'; c.lineWidth = 5.5; c.strokeStyle = 'rgba(255,255,255,.16)'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); c.strokeStyle = col; c.beginPath(); c.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * u); c.stroke(); c.lineCap = 'round'; c.lineWidth = 2.6; c.fillStyle = col; c.beginPath(); c.moveTo(x - 8, y - 2.5); c.lineTo(x - 4, y - 2.5); c.lineTo(x + 0.5, y - 6.5); c.lineTo(x + 0.5, y + 6.5); c.lineTo(x - 4, y + 2.5); c.lineTo(x - 8, y + 2.5); c.fill(); for (let i = 0; i < (u > 0.66 ? 2 : 1); i++) { c.beginPath(); c.arc(x + 1, y, 4.5 + i * 4, -0.8, 0.8); c.stroke(); }
        });
        W.en.forEach((e) => { if (!e.hot || e.gone || !near(K, e)) return; const s = e.r / 12, t = e.tr[0] || '', f = face(e), q = W.zi === 3 && EYES[t], [x, y, g] = q ? [q[0] * s * f, q[1] * s, q[2] * s] : t === 'vam' || t === 'hound' ? [14 * f * s, 15 * s, 2 * s] : [1.4 * f * s, 20.5 * s, 2.3 * s], yy = e.y - y - (e.z || 0), b = Math.cos(e.a) * 9, h = Math.sin(e.a) * 9, z = Math.max(1, s * 0.9); // 불려 온 무리의 타는 눈
          if (e.rush > 0) { c.strokeStyle = 'rgba(255,50,24,.55)'; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(e.x + x, yy); c.lineTo(e.x + x - b * 1.9, yy - h * 1.9); c.stroke(); } [-g, g].forEach((o) => { K.el(e.x + x + o, yy, 4 * z, 3.4 * z, 'rgba(255,30,14,.5)'); K.el(e.x + x + o, yy, 2 * z, 1.7 * z, '#ff5a3a'); }); });
      },
    };
  };

  /* ---------- 피의 예배당: 일어나는 망자 ----------
   * 쓰러진 자리에 남은 뼈가 붉게 달아오르다 다시 일어난다. 밟으면 부서진다. 칼과 불로는 안 되고 발로만 된다 */
  const bones = (K) => {
    const RISE = 4.5, MAX = 30, PALE = 'rgba(206,222,232,.62)', { rnd } = K; let l = [], bits = [], n = 0, hot = 0, last = -9, shown = 0; const was = { x: 0, y: 0 };
    const odds = () => (K.W.task === 'hold' || K.W.task === 'run' ? 0.25 : 0.4); // 몰려오는 것이 많은 층에서는 덜 일어난다
    const fly = (x, y, m, v) => { for (let i = 0; i < m && bits.length < 70; i++) { const a = rnd(0, TAU), q = rnd(0.4, 1) * v; bits.push({ x: x + rnd(-6, 6), y, z: 4, vx: Math.cos(a) * q + K.P.vx * 0.35, vy: Math.sin(a) * q * 0.7 + K.P.vy * 0.35, vz: rnd(90, 210), a: rnd(0, TAU), va: rnd(-14, 14), l: rnd(4, 8), t: 0, s: i === 0 }); } };
    const bone = (x, y, a, r, col) => { const c = K.c, u = Math.cos(a) * r, v = Math.sin(a) * r * 0.75; c.strokeStyle = col; c.lineCap = 'round'; c.lineWidth = 3; c.beginPath(); c.moveTo(x - u, y - v); c.lineTo(x + u, y + v); c.stroke(); [-1, 1].forEach((k) => { K.el(x + u * k - v * 0.28, y + v * k + u * 0.2, 1.9, 1.7, col); K.el(x + u * k + v * 0.28, y + v * k - u * 0.2, 1.9, 1.7, col); }); };
    const skull = (x, y, z, f, eye) => { const col = '#e4dac4'; K.el(x, y, 6.6 * z, 5.9 * z, col); K.box(x - 3.6 * z, y + 2.6 * z, 7.2 * z, 4.8 * z, 1.4, col); K.el(x - 2.3 * z + f, y + 0.6 * z, 1.9 * z, 2.1 * z, eye); K.el(x + 2.6 * z + f, y + 0.6 * z, 1.9 * z, 2.1 * z, eye); };
    function crush(h) {
      const W = K.W, P = K.P; hot = W.t - last < 1.5 ? hot + 1 : 0; last = W.t; n++; const g = gold(K, 0.55); K.R.gold += g; K.coins(h.x, h.y, 2); K.charge(0.8); fly(h.x, h.y, 7, 190); K.burst(h.x, h.y - 4, '#d8ccb0', 6, 150); K.burst(h.x, h.y - 4, '#ff5a3a', 4, 130); W.bolts.push({ k: 'ring', x: h.x, y: h.y, r: 26 + Math.min(20, hot * 3), t: 0, T: 0.24, col: hot > 3 ? '#ffe08a' : '#e4dac4' }); K.splat(h.x, h.y, 3, 'rgba(206,194,166,.3)');
      K.snd('crunch', { n: hot }); if (hot % 3 === 0) K.buzz(8); if (hot % 5 === 4) { K.txt(P.x, P.y - 62, '싹쓸이', '#ffe08a', Math.min(30, 20 + hot * 0.6)); if (!K.calm) K.quake(4); }
      if (n % 10) return; const o = { x: h.x, y: h.y, r: 8, t: 0 }; K.fit(o); W.orbs.push(o); for (let i = 0; i < 2; i++) W.bolts.push({ k: 'ring', x: h.x, y: h.y - 4, r: 48 + i * 34, t: -i * 0.07, T: 0.5, col: i ? '#fff' : '#ff6a5a' }); K.snd('good', { gain: 0.6 }); // 열 번째마다 생명 구슬
    }
    function stand(h) {
      const W = K.W, e = K.foe('mob', h.e.n, h.e.tr.slice(), W.f, h.x, h.y, 0); e.hp = e.max = h.e.max * 0.6; e.aw = e.call = e.rose = true; e.stun = 0.5; e.tint = PALE; e.a = h.e.a; K.fit(e); W.en.push(e); fly(h.x, h.y, 3, 80); K.burst(h.x, h.y - 10, '#ff4a2a', 10, 170); W.bolts.push({ k: 'ring', x: h.x, y: h.y, r: 40, t: 0, T: 0.35, col: '#ff4a2a' }); if (near(K, h)) K.snd('rattle');
    }
    return {
      hp: 1.1,
      died(e) {
        const W = K.W; if (e.k !== 'mob' || !own(e) || e.call || e.rose || e.bear || e.tr.includes('boom') || W.pen || l.length >= MAX || Math.random() > odds()) return;
        const a = Math.atan2(e.y - K.P.y, e.x - K.P.x), h = { x: e.x + Math.cos(a) * 20, y: e.y + Math.sin(a) * 16, r: 10, ox: e.x, oy: e.y, t: 0, e, z: e.tr.includes('big') ? 1.35 : 1, a: rnd(0, TAU), f: Math.random() < 0.5 ? 1 : -1 };
        for (let i = 0; i < 6 && l.some((q) => gap(q, h) < 24); i++) { h.x += Math.cos(a + (i % 2 ? 1 : -1) * 1.3) * 15; h.y += Math.sin(a + (i % 2 ? 1 : -1) * 1.3) * 13; } K.fit(h); l.push(h); // 겹쳐 쌓이면 몇인지 안 보인다
      },
      tick(dt) {
        const W = K.W, P = K.P; W.en.forEach((e) => { if (e.rose) e.tint = PALE; }); bits = bits.filter((q) => { q.t += dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.vz -= 620 * dt; q.a += q.va * dt; if (q.z < 0) { q.z = 0; q.vz *= -0.35; q.vx *= 0.5; q.vy *= 0.5; q.va *= 0.4; } return q.t < 0.95; });
        if (W.pen) { l = l.filter((h) => { if (!inPen(K, h, 12)) return true; K.burst(h.x, h.y - 4, '#d8ccb0', 5, 90); return false; }); was.x = P.x; was.y = P.y; return; } // 일대일의 둘레 안은 비우고, 밖의 것은 멈춰 기다린다
        const fast = P.roll || P.dash, r = P.r + (fast ? 26 : 18); l = l.filter((h) => {
          if (h.t === 0) W.fell = W.fell.filter((q) => q.x !== h.ox || q.y !== h.oy); h.t += dt; if (W.run && h.y > W.run.y + 8) return false; // 제 발로 일어날 것은 사제가 일으키지 않는다
          if (h.t > 0.22 && off(P, was, h) < r) { crush(h); return false; } if (h.t < RISE) return true; stand(h); return false;
        }); was.x = P.x; was.y = P.y; shown = l.length;
      },
      auto(awake) { // 식기 전에 밟으러 간다
        const W = K.W, P = K.P, far = K.reach() > 120; if (!shown || (W.run && W.run.y - P.y < 210)) return null;
        const h = l.filter((q) => gap(q, P) < 104 && ringed(K, q) && (!W.run || q.y < P.y + 30) && K.peril(q.x, q.y) < 0.5 && !(far && awake && W.en.some((e) => e.aw && own(e) && gap(e, q) < 62))).sort((a, b) => gap(a, P) - gap(b, P))[0]; return h ? K.go(h, 3) : null;
      },
      floor() {
        const c = K.c, W = K.W; l.forEach((h) => {
          if (!near(K, h)) return; const u = clamp(h.t / RISE, 0, 1), pop = h.t < 0.2 ? 0.6 + h.t * 2.6 - Math.max(0, h.t - 0.15) * 2.4 : 1, late = clamp((h.t - RISE + 1.2) / 1.2, 0, 1), sh = late && !W.pen ? Math.sin(W.t * 42) * late * 2 : 0, x = h.x + sh, y = h.y, z = h.z * pop;
          K.el(h.x, y + 4, 19 * z, 9 * z, 'rgba(0,0,0,.5)'); c.save(); c.translate(x, y); c.scale(z, z); K.el(0, 0, 9 + u * 11, 6 + u * 7, `rgba(255,44,20,${0.12 + u * 0.34})`); for (let i = 0; i < 5; i++) { const a = h.a + i * 1.27, k = 6 + (i % 3) * 3.4; bone(Math.cos(a) * k, 3 + Math.sin(a) * k * 0.55, a * 1.7, 7.4, i % 2 ? '#b8ac92' : '#d6cab0'); }
          K.el(0, 1, 5 + u * 5, 3.4 + u * 3.4, `rgba(255,${90 + u * 110 | 0},50,${0.25 + u * 0.6})`); skull(h.f * 3, -5 - late * 11, 1, h.f, u > 0.35 ? '#ff3a1e' : '#3a1c18'); if (late > 0) { bone(-h.f * 9, -3 - late * 8, 1.35, 6.4, '#d6cab0'); } c.restore();
        });
      },
      glow() { const W = K.W; l.forEach((h) => { if (!near(K, h)) return; const u = clamp(h.t / RISE, 0, 1), b = 0.8 + Math.sin(W.t * (4 + u * 14) + h.a) * 0.2; K.el(h.x, h.y - 3, 12 + u * 14, 9 + u * 11, `rgba(255,50,24,${(0.06 + u * 0.16) * b})`); }); },
      over() {
        bits.forEach((q) => { const c = K.c; c.globalAlpha = clamp((0.95 - q.t) * 4, 0, 1); if (q.s) skull(q.x, q.y - q.z, 0.85, 0, '#3a1c18'); else bone(q.x, q.y - q.z, q.a, q.l, '#e4dac4'); c.globalAlpha = 1; });
      },
    };
  };

  /* ---------- 마왕의 옥좌: 군기 ----------
   * 기수의 금빛 둘레 안에서는 반만 다친다. 한가운데를 뚫어 깃발을 꺾으면 모두 나자빠진다 */
  const flag = (K) => {
    const R = 130, DOWN = 1.8, LIFE = 0.9, GILT = 'rgba(255,196,64,.3)', fell = []; let all = []; // LIFE: 기수의 체력. 그가 서 있는 동안에는 모두 반만 다친다
    const live = () => all.filter((b) => !b.gone), held = (e) => own(e) && !e.bear && !(e.daze > 0) && !K.W.pen && all.some((b) => !b.gone && gap(b, e) < R);
    // 깃발. (x, y)는 깃대가 땅에 닿는 곳, f 보는 쪽, a 기울기. 어떤 악마보다도 높다
    function banner(x, y, f, a, C = (v) => v) {
      const c = K.c, t = K.W.t; c.save(); c.translate(x, y); c.rotate(a * f); c.scale(f, 1); K.box(-2.6, -122, 5.2, 126, 2, C('#2c1a0c')); K.box(-1.3, -122, 2, 126, 1, C('#a8742c')); K.box(-4, -114, 46, 4.4, 2, C('#d8a63a')); c.fillStyle = C('#ffe08a'); c.beginPath(); c.moveTo(0, -140); c.lineTo(6, -128); c.lineTo(0, -119); c.lineTo(-6, -128); c.fill();
      const w = (v, k) => Math.sin(t * 3.4 + v * 0.06 + k) * 3.4 * Math.max(0, (v + 110) / 60), edge = []; for (let i = 0; i <= 6; i++) edge.push(-110 + i * 9);
      const cloth = (x0, x1, dip, col) => { c.fillStyle = C(col); c.beginPath(); edge.forEach((v) => c.lineTo(x0 + w(v, 0), v)); c.lineTo((x0 + x1) / 2 + w(-50, 0.5), -56 - dip); edge.slice().reverse().forEach((v) => c.lineTo(x1 + w(v, 1), v)); c.fill(); };
      cloth(0, 42, 11, '#3a0a08'); cloth(1.5, 40.5, 12, '#d8a63a'); cloth(4, 38, 13, '#b01c14'); c.translate(21 + w(-88, 0.5), -87); K.el(0, 0, 8.6, 8, C('#ffe08a')); K.box(-5, 4.5, 10, 7, 1.6, C('#ffe08a')); K.el(-3.2, 0.6, 2.4, 2.8, C('#6a0f0a')); K.el(3.2, 0.6, 2.4, 2.8, C('#6a0f0a')); c.fillStyle = C('#ffe08a'); [-1, 1].forEach((k) => { c.beginPath(); c.moveTo(k * 5, -6); c.quadraticCurveTo(k * 14, -8, k * 13, -17); c.quadraticCurveTo(k * 8, -12, k * 2, -8); c.fill(); }); c.restore();
    }
    const face = (e) => (Math.cos(e.a) >= 0 ? 1 : -1);
    function rank(q, W) { // 방패는 앞줄, 정예는 기수 곁, 던지고 되살리는 것은 맨 뒤
      const y = clamp(q.reduce((s, e) => s + e.y, 0) / q.length, 170, W.h - 150), x = clamp(beside(K, clamp(q.reduce((s, e) => s + e.x, 0) / q.length, 150, W.w - 150), y, 76), 150, W.w - 150), b = K.foe('mob', '기수', ['big'], W.f, x, y, q[0].pack); b.hp *= LIFE; b.max = b.hp; b.r = 18; b.spd = 50 * (b.spd > 60 ? 1.3 : 1); b.bear = 'flag';
      W.pil = W.pil.filter((p) => p.s === 'head' || Math.hypot(p.x - x, p.y - y) > p.r + 62); const tail = (e) => (e.tr[0] === 'psn' || e.tr[0] === 'reg' ? 1 : 0), el = q.filter((e) => e.k === 'elite'), def = q.filter((e) => e.k === 'mob' && e.tr[0] === 'def'), rest = q.filter((e) => !el.includes(e) && !def.includes(e)).sort((a, c) => tail(a) - tail(c)), front = def.length ? def : rest.splice(0, Math.min(5, Math.ceil(rest.length / 3)));
      front.forEach((e, i) => { const k = i - (front.length - 1) / 2; e.x = x + k * 35; e.y = y + 72 - Math.abs(k) * 7; }); el.forEach((e, i) => { e.x = x + (i % 2 ? -1 : 1) * 56; e.y = y + 22; });
      const seats = [[-68, 30], [68, 30], [-102, 24], [102, 24], [-52, -14], [52, -14], [-88, -18], [88, -18], [0, -48], [-34, -52], [34, -52], [-68, -56], [68, -56], [-17, -86], [17, -86], [-51, -88], [51, -88]].filter(([, sy]) => !el.length || sy !== 30); rest.forEach((e, i) => { const p = seats[i] || [K.rnd(-70, 70), K.rnd(-70, 70)]; e.x = x + p[0]; e.y = y + p[1]; }); q.forEach((e) => { e.a = Math.PI / 2; e.x += K.rnd(-3, 3); }); b.a = Math.PI / 2; K.fit(b); W.en.push(b); all.push(b);
    }
    return {
      hp: 1.1,
      make() { const W = K.W, l = packs(K).filter((q) => q.length > 3); l.slice(0, Math.ceil(l.length / 2)).forEach((q) => rank(q, W)); if (W.goal) W.goal += Math.round(all.length * 0.6); }, // 기수도 토벌에 든다
      tick(dt) {
        const W = K.W; for (let i = fell.length; i--;) if ((fell[i].t += dt) > 3.6) fell.splice(i, 1); W.en.forEach((e) => { if (e.prone && e.stun <= 0) e.prone = 0; }); all = live(); if (W.pen || !all.length) return;
        W.en.forEach((e) => {
          if (!held(e)) return; e.tint = GILT; if (!e.aw || e.stun > 0) return; e.cd -= dt * 0.25; // 깃발 아래에서는 손이 빠르다
          if (e.k !== 'mob' || e.act || e.tired > 0) return; const b = all.find((q) => q.pack === e.pack); if (!b) return; const d = gap(b, e); if (d > 110) { const v = e.spd * 1.08 * dt; e.x += (b.x - e.x) / d * v; e.y += (b.y - e.y) / d * v; K.fit(e); } // 제 발로는 대열을 벗어나지 않는다
        });
      },
      hurt(e, v, kind) { if (!held(e)) return 1; if (kind !== 'bleed') { if (K.W.t - (e.gs || -9) > 0.12) K.snd('block', { gain: 0.4 }); e.gs = K.W.t; } return 0.5; },
      died(e) {
        const W = K.W; if (e.bear !== 'flag') return; fell.push({ x: e.x, y: e.y, f: face(e), t: 0 }); if (W.pen) return; e.gold = (e.gold || 0) + gold(K, 3); K.coins(e.x, e.y, 5); let n = 0;
        W.en.forEach((o) => { if (o === e || !own(o) || o.bear || gap(o, e) > R + 6) return; n++; K.wake(o); K.stun(o, DOWN); o.daze = o.stun; const a = Math.atan2(o.y - e.y, o.x - e.x); o.kx += Math.cos(a) * 260 * 12 / o.r; o.ky += Math.sin(a) * 260 * 12 / o.r; o.prone = Math.cos(a) < 0 ? -1 : 1; }); // 뻗은 동안에는 1.5배로 다친다(field.js 의 daze)
        if (n) word(K, e.x, e.y - 84, '대열 붕괴', '#ffd24a', 29); for (let i = 0; i < 3; i++) W.bolts.push({ k: 'ring', x: e.x, y: e.y, r: R + 10 + i * 24, t: -i * 0.05, T: 0.55, col: i % 2 ? '#fff' : '#ffc83a' }); K.burst(e.x, e.y - 30, '#ffc83a', 30, 360); K.burst(e.x, e.y - 60, '#b01c14', 16, 240); K.freeze(0.1); K.quake(K.calm ? 0 : 9); K.snd('topple'); K.buzz([40, 30, 80]);
      },
      walk(e, dt, d, dx, dy) { // 덤비지 않고 대열을 이끌고 다가온다
        if (e.bear !== 'flag') return false; turn(K, e, dt, dx, dy); if (d > 62) { e.x += dx / d * e.spd * dt; e.y += dy / d * e.spd * dt; e.ph += dt * 6; } return true;
      },
      auto(awake) { if (spent(K, awake)) return null; const r = K.reach(), e = live().filter((q) => ringed(K, q) && gap(q, K.P) < r + 90 + q.r).sort((a, b) => gap(a, K.P) - gap(b, K.P))[0]; return e ? K.go(e, Math.min(r * 0.75, 162) + e.r) : null; },
      body(e) {
        if (e.bear !== 'flag') return false; const C = (v) => (e.flash > 0 ? '#fff' : v), f = face(e), on = e.aw && e.stun <= 0, b = on ? Math.abs(Math.sin(e.ph)) * 2.4 : 0; if (!e.gone) banner(e.x - f * 17, e.y + 9 - b, f, Math.sin(K.W.t * 1.7 + e.r) * 0.03, C);
        K.fig(K.c, e.x, e.y, { s: 1.62, body: '#241512', pad: '#d8a63a', belt: '#d8a63a', skin: '#76301f', helm: '#cf9a34', horn: '#f0dcae', cape: '#8a1a14', w: '', a: e.a, sw: 0, side: 1, ph: e.ph, mv: on, white: e.flash > 0, eye: '#ffe25a' }); if (!e.gone) { K.c.strokeStyle = C('#d8a63a'); K.c.lineWidth = 6.4; K.c.lineCap = 'round'; K.c.beginPath(); K.c.moveTo(e.x - f * 9, e.y - 19 - b); K.c.lineTo(e.x - f * 17, e.y - 26 - b); K.c.stroke(); K.el(e.x - f * 17, e.y - 27 - b, 4.4, 4.4, C('#76301f')); } return true;
      },
      props: () => fell.map((q) => ({ x: q.x, y: q.y, draw() { const u = Math.min(1, q.t / 0.42), a = u * u * 1.5 + (q.t > 0.42 ? Math.sin((q.t - 0.42) * 16) * Math.max(0, 0.45 - q.t + 0.42) * 0.16 : 0); K.c.globalAlpha = clamp((3.6 - q.t) * 1.4, 0, 1); banner(q.x - q.f * 17, q.y + 8, q.f, a); K.c.globalAlpha = 1; } })),
      floor() {
        const c = K.c, W = K.W; if (W.pen) return; live().forEach((b) => {
          if (!near(K, b)) return; const g = c.createRadialGradient(b.x, b.y, 20, b.x, b.y, R); g.addColorStop(0, 'rgba(255,196,64,.05)'); g.addColorStop(1, 'rgba(255,196,64,.2)'); c.fillStyle = g; c.beginPath(); c.arc(b.x, b.y, R, 0, TAU); c.fill(); c.lineCap = 'butt'; c.strokeStyle = 'rgba(40,20,4,.6)'; c.lineWidth = 6; c.stroke(); c.strokeStyle = '#ffc83a'; c.lineWidth = 2.6; c.stroke();
          c.fillStyle = '#ffdc7a'; for (let i = 0; i < 16; i++) { const a = i * TAU / 16 + W.t * 0.16, x = b.x + Math.cos(a) * (R - 8), y = b.y + Math.sin(a) * (R - 8), u = Math.cos(a), v = Math.sin(a); c.beginPath(); c.moveTo(x + u * 6, y + v * 6); c.lineTo(x - v * 4, y + u * 4); c.lineTo(x + v * 4, y - u * 4); c.fill(); } // 창끝이 둘러선 모양
        });
      },
      over() { const c = K.c, W = K.W; W.en.forEach((e) => { const u = (W.t - (e.gs || -9)) / 0.16; if (u >= 1 || e.gone) return; c.globalAlpha = 1 - u; c.strokeStyle = '#ffe9a0'; c.lineWidth = 3; c.beginPath(); c.ellipse(e.x, e.y - e.r * 0.8, e.r * (1.1 + u * 0.3), e.r * (1.45 + u * 0.3), 0, 0, TAU); c.stroke(); c.globalAlpha = 1; }); },
      glow() { live().forEach((b) => { if (!near(K, b)) return; const k = clamp((gap(b, K.P) - 170) / 130, 0, 1); if (k <= 0) return; const f = face(b); K.c.globalAlpha = k * 0.62; banner(b.x - f * 17, b.y + 9, f, Math.sin(K.W.t * 1.7 + b.r) * 0.03); if (!K.W.pen) { K.c.strokeStyle = 'rgba(255,200,58,.7)'; K.c.lineWidth = 2; K.c.beginPath(); K.c.arc(b.x, b.y, R, 0, TAU); K.c.stroke(); } K.c.globalAlpha = 1; }); }, // 어둠 너머로 깃발부터 보인다
    };
  };

  /* ---------- 심연: 빛샘 ----------
   * 어둠 속의 적은 눈만 보이고 덜 다친다. 빛샘을 터뜨리면 그 자리의 적은 눈이 멀어 크게 다친다. 어디에서 싸울지를 고른다 */
  const well = (K) => {
    const R = 190, HOLD = 10, NAP = 25, DARK = 'rgba(8,6,30,.8)'; let l = []; const was = { x: 0, y: 0 };
    const size = (q) => (q.s !== 'lit' ? 0 : R * ease(q.t / 0.24) * (q.t > HOLD - 0.3 ? clamp((HOLD - q.t) / 0.3, 0, 1) : 1)), lit = (e) => l.some((q) => q.s === 'lit' && gap(q, e) < size(q) + e.r * 0.4);
    function gleam(q) {
      const W = K.W; q.s = 'lit'; q.t = 0; q.h = 0; let n = 0; K.foes().forEach((e) => { if (gap(e, q) > R + e.r || e.k === 'boss' || e.k === 'seal' || e.lord) return; K.wake(e); K.stun(e, 1); if (own(e)) n++; });
      if (n) word(K, q.x, q.y - 96, '실명', '#fff2c0', 28); for (let i = 0; i < 3; i++) W.bolts.push({ k: 'ring', x: q.x, y: q.y, r: R + i * 30, t: -i * 0.06, T: 0.6, col: i % 2 ? '#fff' : '#ffe08a' }); K.burst(q.x, q.y - 40, '#fff2c0', 34, 420); K.freeze(0.07); K.quake(K.calm ? 0 : 7); K.snd('gleam'); K.buzz([30, 20, 60]);
    }
    function shard(x, y, z, k, W) { // 떠 있는 해 조각. k 속이 차 있는 만큼(0~1)
      const c = K.c, b = Math.sin(W.t * 1.8 + x) * 3, cy = y - 30 * z - b, h = 21 * z, w = 11.5 * z, tri = (col, ...p) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(x + p[i], cy + p[i + 1]); c.fill(); };
      K.el(x, y + 5, 20, 8, 'rgba(0,0,0,.5)'); K.el(x, y + 2, 18, 8, '#3d3a52'); K.el(x, y, 15, 6, '#6a668a'); K.el(x, y, 10, 3.8, k >= 1 ? '#ffdf8a' : '#2a2840'); [-1, 1].forEach((s) => { c.fillStyle = '#56527a'; c.beginPath(); c.moveTo(x + s * 18, y + 3); c.lineTo(x + s * 15, y - 13); c.lineTo(x + s * 10, y + 1); c.fill(); });
      tri('#14122a', 0, -h - 2.5, w + 2.5, 0, 0, h + 2.5, -w - 2.5, 0); tri('#545074', 0, -h, w, 0, 0, h, -w, 0); tri('#7a769c', 0, -h, 0, h, -w, 0); if (k <= 0) return; c.save(); c.beginPath(); c.rect(x - w - 2, cy + h - 2 * h * k, w * 2 + 4, 2 * h * k + 2); c.clip(); tri(k < 1 ? '#a8813c' : '#ffc24a', 0, -h, w, 0, 0, h, -w, 0); tri(k < 1 ? '#c9a45a' : '#fff0b8', 0, -h, 0, h, -w, 0); c.restore(); if (k >= 1) tri('#fff', -w * 0.2, -h * 0.5, w * 0.12, 0, -w * 0.2, h * 0.5, -w * 0.5, 0);
    }
    const hide = (q) => inPen(K, q, 20);
    return {
      hp: 1.1,
      make() {
        const W = K.W, n = W.w * W.h > 1.1e6 ? 6 : 5, ok = (x, y) => { const o = { x, y, r: 20 }; return gap(o, K.P) > 190 && W.stairs.every((s) => gap(s, o) > 120) && gap(W.portal, o) > 110 && W.objs.every((s) => s.k === 'urn' || gap(s, o) > 84) && W.pil.every((p) => gap(p, o) > p.r + 40) && W.traps.every((t) => trapGap(t, o) > 46) && !W.en.some((e) => e.k === 'seal' && gap(e, o) < 110) && !(W.hold && gap(W.hold, o) < W.hold.r + 34) && !(W.gate && gap(W.gate, o) < 150); };
        for (let i = 0; i < n; i++) { let best = null, top = -1e9; for (let j = 0; j < 60; j++) { const x = K.rnd(80, W.w - 80), y = K.rnd(150, W.h - 190); if (!ok(x, y)) continue; const d = l.length ? Math.min(...l.map((q) => Math.hypot(q.x - x, q.y - y))) : 300; if (d < 215) continue; const v = i < 3 ? Math.min(d, 560) : -Math.abs(d - 270); if (v + Math.random() * 30 > top) { top = v; best = { x, y }; } } if (best) l.push(Object.assign(best, { s: 'on', t: 0, h: 0 })); } // 셋은 멀리 흩고, 나머지는 그 곁에 두어 잇달아 쓸 수 있게 한다
      },
      tick(dt) {
        const W = K.W, P = K.P; if (W.pen) { l.forEach((q) => { if (q.s === 'lit') { q.s = 'nap'; q.t = 0; } q.h = 0; }); was.x = P.x; was.y = P.y; return; }
        if (W.run) l = l.filter((q) => q.y < W.run.y + 8); l.forEach((q) => {
          q.t += dt; if (q.s === 'lit') { if (q.t >= HOLD) { q.s = 'nap'; q.t = 0; } return; } if (q.s === 'nap') { if (q.t >= NAP) { q.s = 'on'; q.t = 0; W.bolts.push({ k: 'ring', x: q.x, y: q.y - 28, r: 46, t: 0, T: 0.5, col: '#ffe08a' }); } return; }
          const fast = P.roll || P.dash; if (fast && off(P, was, q) < 36) return gleam(q); q.h = gap(P, q) < 44 ? q.h + dt : Math.max(0, q.h - dt * 2); if (q.h >= 0.35) gleam(q);
        }); was.x = P.x; was.y = P.y;
        W.en.forEach((e) => { if (own(e) && !e.bear && !e.tint && !lit(e)) e.tint = DARK; e.lt = !e.tint && own(e) && lit(e); }); // 금빛을 두른 대열은 어둠 속에서도 빛난다
      },
      hurt(e) { return !own(e) || K.W.pen ? 1 : lit(e) ? 1.6 : 0.65; },
      auto() { // 여섯 넘게 깨어 있으면 가까운 빛샘으로 끌고 간다
        const W = K.W, P = K.P; if (W.run || l.some((q) => q.s === 'lit' && gap(q, P) < R - 30)) return null; const q = l.filter((o) => o.s === 'on' && gap(o, P) < 260 && ringed(K, o)).sort((a, b) => gap(a, P) - gap(b, P))[0]; return q && W.en.filter((e) => e.aw && own(e) && gap(e, P) < 260).length >= 6 ? K.go(q, 12) : null;
      },
      lit: () => { const a = l.filter((q) => q.s === 'lit' && near(K, q)); return a.length ? a.map((q) => ({ x: q.x, y: q.y, r: size(q) })) : null; },
      see: () => (K.W.zi === 3 ? 0 : 262), // 다른 지역에서도 심연만큼 어둡다
      props: () => l.filter((q) => !hide(q)).map((q) => ({ x: q.x, y: q.y, draw() { shard(q.x, q.y, 1, q.s === 'on' ? 1 : q.s === 'lit' ? clamp(1 - q.t / HOLD, 0, 0.99) : 0.99 * q.t / NAP, K.W); } })),
      floor() {
        const c = K.c, W = K.W; l.forEach((q) => {
          if (!near(K, q) || hide(q)) return; if (q.s === 'on') { const b = 0.5 + Math.sin(W.t * 2.1 + q.x) * 0.5; K.el(q.x, q.y + 2, 44, 44, `rgba(255,206,110,${0.07 + b * 0.07})`); c.strokeStyle = `rgba(255,214,120,${0.3 + b * 0.35})`; c.lineWidth = 2; c.beginPath(); c.arc(q.x, q.y + 2, 44, 0, TAU); c.stroke(); if (q.h > 0) { c.lineCap = 'round'; c.lineWidth = 6; c.strokeStyle = '#fff2c0'; c.beginPath(); c.arc(q.x, q.y + 2, 44, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(q.h / 0.35, 0, 1)); c.stroke(); } return; }
          const r = size(q); if (r < 2) return; const k = q.t > HOLD - 2 ? 0.78 + Math.sin(W.t * 15) * 0.22 : 1, g = c.createRadialGradient(q.x, q.y, 4, q.x, q.y, r); g.addColorStop(0, `rgba(255,232,170,${0.8 * k})`); g.addColorStop(0.45, `rgba(226,176,104,${0.62 * k})`); g.addColorStop(1, `rgba(190,138,74,${0.5 * k})`); c.globalCompositeOperation = 'lighter'; c.fillStyle = g; c.beginPath(); c.arc(q.x, q.y, r, 0, TAU); c.fill(); c.globalCompositeOperation = 'source-over'; c.lineCap = 'butt'; c.lineWidth = 2; c.strokeStyle = 'rgba(255,226,140,.5)'; c.stroke(); c.lineWidth = 5; c.strokeStyle = '#fff2c0'; c.beginPath(); c.arc(q.x, q.y, Math.max(1, r - 2), -Math.PI / 2, -Math.PI / 2 + TAU * clamp(1 - q.t / HOLD, 0, 1)); c.stroke(); // 줄어드는 테두리가 남은 시간
        });
      },
      over() { const W = K.W; if (W.pen) return; W.en.forEach((e) => { if (!e.lt || e.gone || !near(K, e)) return; for (let i = 0; i < 3; i++) { const u = (W.t * 1.1 + e.ph * 0.02 + i / 3 + e.r) % 1; K.el(e.x + Math.sin(i * 2.4 + W.t * 2) * 6, e.y - e.r * 1.6 - u * 30, 3.5 + u * 6, 3 + u * 5, `rgba(250,240,222,${0.42 * (1 - u)})`); } }); }, // 빛에 그을려 연기가 난다
      glow() {
        const c = K.c, W = K.W; l.forEach((q) => {
          if (!near(K, q) || hide(q)) return; if (q.s === 'on') { const b = 0.72 + Math.sin(W.t * 2.1 + q.x) * 0.28; c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(q.x, q.y - 30, 3, q.x, q.y - 30, 62); g.addColorStop(0, `rgba(255,214,120,${0.5 * b})`); g.addColorStop(1, 'rgba(255,180,70,0)'); c.fillStyle = g; c.fillRect(q.x - 62, q.y - 92, 124, 124); c.globalCompositeOperation = 'source-over'; K.el(q.x - 2, q.y - 30 - Math.sin(W.t * 1.8 + q.x) * 3, 3.4, 8, `rgba(255,250,225,${0.85 * b})`); } // 어둠 속에서 숨 쉬듯 흐린 빛
          if (q.s === 'lit' && q.t < (K.calm ? 0.18 : 0.42)) { const u = q.t / (K.calm ? 0.18 : 0.42); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(q.x, q.y - 20, 4, q.x, q.y - 20, 300); g.addColorStop(0, `rgba(255,250,226,${(1 - u) * (K.calm ? 0.4 : 0.95)})`); g.addColorStop(1, 'rgba(255,226,150,0)'); c.fillStyle = g; c.fillRect(q.x - 300, q.y - 320, 600, 600); c.globalCompositeOperation = 'source-over'; }
        });
        if (W.pen) return; W.en.forEach((e) => { // 어둠 속에는 눈만 보인다
          if (e.tint !== DARK || e.gone || e.hot || e.flash > 0 || (e.act && e.wind > 0 && e.k !== 'mob') || !near(K, e)) return; const s = e.r / 12, t = e.tr[0] || '', f = Math.cos(e.a) >= 0 ? 1 : -1, q = W.zi === 3 && EYES[t], [x, y, g] = q ? [q[0] * s * f, q[1] * s, q[2] * s] : [1.4 * f * s, 20.5 * s, 2.2 * s], yy = e.y - y - (e.z || 0); if (e.prone) return; [-g, g].forEach((o) => { K.el(e.x + x + o, yy, 3.4, 2.9, 'rgba(255,190,90,.28)'); K.el(e.x + x + o, yy, 1.9, 1.6, '#ffd27a'); });
        });
      },
    };
  };
  return [horn, bones, flag, well];
})();
