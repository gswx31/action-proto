/* 공격 모양이 바뀌는 전설 무기 가운데 검과 도끼. 틀은 form.js.
 * image 잔상의 검, loose 주인 잃은 검, whirl 멈추지 않는 도끼, rift 땅 가르는 도끼 */
'use strict';
(() => {
  // 숫자는 전부 여기. dmg 는 한 번의 공격에 곱하는 수, 그 아래 것들은 그 공격 피해의 몇 배인지
  //                    적 하나(보통 검, 도끼가 1)                         여덟 마리 무리
  // image   0.55 × (1 + 0.58), 세 번째는 0.55 × (1 + 0.42 × 3)
  // loose   0.58 × 두 번 남짓. 무리에서 너무 세서 날이 서는 몫(edge)을 없앴다. 찾아가는 수는 그대로다
  // whirl   0.4 × 2.6바퀴. 한 바퀴에 여럿을 베면 그만큼 더 빨라진다
  // rift    0.8 × (0.6 + 0.7)
  const N = {
    image: { dmg: 0.55, rep: 0.58, rep3: 0.42, wait: 0.32, stay: 1.5, max: 4, arc: 2.1, crowd: 3, more: 2, r: 1.1, lunge: 720, skill: 0.55 }, // rep: 잔상의 피해, rep3: 세 번째 공격에서 셋이 함께 벨 때, stay: 벨 것이 없으면 기다리는 시간, more: 한 번에 crowd 이상 벤 잔상이 사라지지 않고 더 베는 횟수
    loose: { dmg: 0.58, reach: 2.7, out: 3, cuts: 8, cuts3: 13, hop: 150, v: 760, r: 15, re: 1, edge: 0, most: 1.1, skill: 0.5, five: 5 }, // cuts: 잇달아 찾아가는 적, re: 더 벨 적이 없을 때 되돌아와 베는 횟수, edge: 셋째부터 한 번 벨 때마다 날이 서는 몫(most 까지)
    whirl: { dmg: 0.4, rate: 2.6, reach: 1.25, near: 130, more: 0.08, most: 0.6, every: 4, T: 2, big: 1.9, skill: 1.6, cap: 185 }, // more: 한 바퀴에 벤 적이 하나 늘 때마다 빨라지는 몫
    rift: { dmg: 0.8, reach: 1.7, len: 230, T: 0.22, wait: 0.35, a: 0.6, b: 0.7, w: 12, wb: 21, forks: 4, fork: 120, twice: 2, burn: 2, tick: 0.14, lines: 24, skill: 1.3 }, // a: 갈라질 때, b: 터질 때, forks: 맞은 적에게서 옆의 적에게로 갈라져 나가는 수
  };
  Object.assign(UNI, { // echo 는 메아리 갑옷의 열쇠라서 검은 image 다
    image: { s: 'w', t: 'sword', n: '잔상의 검', p: '한 박자 뒤 잔상이 같은 공격을 반복', af: ['twin', 'cdmg'] },
    loose: { s: 'w', t: 'sword', n: '주인 잃은 검', p: '검이 손을 떠나 적들을 잇달아 벰', af: ['aspd', 'crit'] },
    whirl: { s: 'w', t: 'axe', n: '멈추지 않는 도끼', p: '걸어 다니며 쉬지 않고 돎', af: ['wide', 'ls'] },
    rift: { s: 'w', t: 'axe', n: '땅 가르는 도끼', p: '땅이 갈라지며 줄지어 터짐', af: ['wide', 'atkp'] },
  });

  const TAU = Math.PI * 2, PI = Math.PI, INK = 'rgba(24,12,8,.72)';
  const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), to = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
  const wrap = (q) => { q %= TAU; return q > PI ? q - TAU : q < -PI ? q + TAU : q; };
  const near = (K, o, r, no) => { let t = null, b = r; K.foes().forEach((e) => { if (no && no(e)) return; const d = gap(o, e) - e.r; if (d < b && (e.aw || gap(K.P, e) < 200)) { b = d; t = e; } }); return t; }; // 멀리서 잠든 무리는 깨우지 않는다
  // 늦게 들어가는 공격도 제 차례의 공격처럼 친다. fin: 세 번째 공격이었는지, col: 숫자의 빛깔
  function cut(K, e, v, kb, fin, col) { const P = K.P, was = P.fin; let ok = false; P.fin = fin; K.aimed(col || '', () => { ok = K.strike(e, v, 'atk', kb); if (ok) K.proc(e); }); P.fin = was; return ok; }
  const push = (e, a, m) => { if (e.k === 'boss' || e.box || e.k === 'seal') return; m *= 12 / e.r * (e.lord ? 0.3 : 1); e.kx += Math.cos(a) * m; e.ky += Math.sin(a) * m; };
  const jolt = (K, v) => { if (!K.calm) K.quake(v); };
  // 휘두른 자국: 꼬리는 가늘고 날 쪽이 두껍다. 가운데가 (0, 0)이다
  function moon(c, r, a0, a1, w, col, al) {
    const d = a1 - a0, arc = (q0, w2, r2) => { c.beginPath(); c.arc(0, 0, r2, q0, a1, d < 0); for (let i = 16; i >= 0; i--) { const p = i / 16, q = q0 + (a1 - q0) * p, l = r2 - w2 * Math.sin(PI * Math.pow(p, 2.2)) - w2 * 0.25 * p; c.lineTo(Math.cos(q) * l, Math.sin(q) * l); } c.closePath(); };
    c.lineJoin = 'round'; c.globalAlpha = al; arc(a0, w, r); c.strokeStyle = INK; c.lineWidth = 3.5; c.stroke(); c.fillStyle = col; c.fill(); arc(a0 + d * 0.4, w * 0.5, r - 1.5); c.fillStyle = '#fff'; c.fill(); c.globalAlpha = 1;
  }

  /* ---------- 잔상의 검: 휘두른 자리에 잔상이 남아 한 박자 뒤에 같은 공격을 한다 ---------- */
  FORMS.image = (K) => {
    const q = N.image, im = [], gone = [], back = []; // im: 기다리는 잔상, gone: 베고 사라지는 잔상, back: 지난 두 번 휘두른 자리
    const COLD = { body: '#6fa9dd', pad: '#a5d2f8', skin: '#dcefff', hood: '#4f86c0', helm: '', cape: '#3b68a4', hand: '#dcefff', belt: '#4a7fb6', eye: '#132c46', w: 'sword', wc: '#f2faff', ph: 0, mv: false };
    const GOLD = Object.assign({}, COLD, { body: '#d79a34', pad: '#ffd880', skin: '#fff0c4', hood: '#b87718', cape: '#9a5a10', hand: '#fff0c4', belt: '#a96c14', eye: '#3c2206', wc: '#fffbe6' });
    const leave = (o) => { if (im.length >= q.max) { const p = im.splice(Math.max(0, im.findIndex((i) => i.dash == null)), 1)[0], t = p.dash == null && near(K, p, p.R); if (t) { p.more = q.more; slash(p, t); } } im.push(Object.assign({ x: K.P.x, y: K.P.y, r: 12, t: 0, side: -K.P.side, tg: null, more: 0 }, o)); }; // 넷이 다 서 있으면 가장 오래된 잔상이 그 자리에서 바로 벤다
    function slash(o, t) { // 잔상이 벤다
      if (t) o.a = to(o, t); const R = o.R * q.r, h = o.fin || o.ctr ? PI : q.arc; let n = 0;
      K.foes().forEach((e) => { const d = gap(o, e); if (e !== t && (d > R + e.r || Math.abs(wrap(to(o, e) - o.a)) > h)) return; if (cut(K, e, o.v, 0, o.fin, o.ctr ? '#ffce5a' : '#bfe6ff')) { n++; if (o.ctr) push(e, d < 8 ? o.a : to(o, e), 110); else if (e.k === 'mob' && d > 20) push(e, to(e, o), Math.min(150, d * 2.2)); } });
      K.snd(o.fin || o.ctr ? 'crit' : 'slit', { gain: o.fin ? 0.7 : 1, rate: o.fin ? 1 : 0.75 }); if (n) K.snd('hit'); if (o.fin || o.ctr) jolt(K, 4); o.h = h; if (gone.length > 8) gone.shift();
      const on = n >= q.crowd && o.more < q.more && !o.ctr && o.dash == null && im.length < q.max; gone.push(Object.assign({}, o, { t: 0, R, mute: on })); if (on) { o.more++; o.t = 0; o.tg = null; o.side *= -1; im.push(o); } // 무리 속에서는 잔상이 다시 벤다
    }
    function draw(c, o, al, sw) { const l = o.ctr ? GOLD : COLD; l.helm = K.R.eq.h ? l.pad : ''; l.a = o.a; l.sw = sw; l.side = o.side; l.s = o.ctr ? 1.3 : o.fin ? 1.12 : 1; c.globalAlpha = al; K.fig(c, o.x, o.y, l); c.globalAlpha = 1; }
    return {
      dmg: q.dmg,
      swing(o) {
        const P = K.P, ctr = !!o.A.k, h = P.ring ? PI : ctr ? ART.sword[2].arc / 360 * PI : o.fin ? 1.9 : 1.05; if (ctr) P.aR = o.R;
        const v = o.v * (o.fin ? q.rep3 : q.rep), a = P.a, put = (x, y) => leave({ x, y, a, v, R: o.R, fin: o.fin, ctr }); put(P.x, P.y);
        if (o.fin) back.forEach((b, i) => { const s = i ? 1 : -1, d = Math.hypot(b.x - P.x, b.y - P.y), far = d > 26 && d < 150; put(far ? b.x : P.x - Math.sin(a) * 36 * s, far ? b.y : P.y + Math.cos(a) * 36 * s); }); // 세 번째에는 지난 두 자리의 잔상까지 일어나 함께 벤다. 제자리에서 싸웠으면 양옆에 선다
        if (o.fin) back.length = 0; else { back.push({ x: P.x, y: P.y }); if (back.length > 2) back.shift(); }
        return K.foes().filter((e) => e === o.t || (o.inR(e, o.R) && o.off(e) < h));
      },
      skill(o) { const P = K.P; leave({ a: P.a, v: K.st.atk * 2.2 * q.skill * o.full, R: 60 * K.wide(), fin: true, ctr: o.full > 1, dash: 0.24, big: o.full, hit: [], side: 1 }); }, // 돌진은 그대로 나가고, 한 박자 뒤에 잔상이 같은 길을 달린다
      step(dt) {
        for (let i = im.length - 1; i >= 0; i--) {
          const o = im[i]; if (o.dash != null && !o.t && K.P.dash) o.a = K.P.dash.a; o.t += dt;
          if (o.dash != null) { // 돌진 베기의 잔상
            if (o.t < q.wait) continue; o.dash -= dt; o.x += Math.cos(o.a) * 720 * dt; o.y += Math.sin(o.a) * 720 * dt; K.fit(o); if (!o.go) { o.go = true; K.snd('dash'); }
            K.near2(o.x, o.y, 36 * K.wide() * o.big).forEach((e) => { if (o.hit.includes(e)) return; o.hit.push(e); if (K.strike(e, o.v, 'skill', 0)) { K.proc(e); push(e, o.a, 90); } });
            if (o.dash <= 0) { im.splice(i, 1); o.v *= 0.4; slash(o, near(K, o, o.R)); } continue;
          }
          if (o.t < q.wait - 0.11) continue; // 그때까지는 그 자리에 서 있다
          if (!o.tg || o.tg.hp <= 0 || o.tg.gone) { o.tg = near(K, o, o.R + 90, (e) => im.some((p) => p !== o && p.tg === e)) || near(K, o, o.R + 90); if (o.tg) { o.seen = o.t; o.flank = gap(o, K.P) < 34; } }
          if (!o.tg) { if (o.t > q.stay) { im.splice(i, 1); o.miss = true; o.t = 0; gone.push(o); } continue; } // 벨 것이 올 때까지 칼을 들고 기다린다
          const e = o.tg, want = o.R * 0.45, b = to(e, o.flank ? K.P : o) + (o.flank ? 1.25 * o.side : 0), g = { x: e.x + Math.cos(b) * (e.r + want), y: e.y + Math.sin(b) * (e.r + want) }, l = gap(o, g); let d = gap(o, e) - e.r; if (d > want || o.flank) { const m = Math.min(l, q.lunge * dt), h = to(o, g); o.x += Math.cos(h) * m; o.y += Math.sin(h) * m; d = gap(o, e) - e.r; } o.a = to(o, e); // 나와 겹쳐 서 있었으면 적의 옆구리로 돌아 들어간다
          if (o.t >= q.wait && ((o.flank ? l < 14 : d <= want + 2) || (d < o.R && o.t - o.seen > 0.2))) { im.splice(i, 1); slash(o, e); } else if (d > o.R + 130) o.tg = null;
        }
        for (let i = gone.length - 1; i >= 0; i--) if ((gone[i].t += dt) > 0.34) gone.splice(i, 1);
      },
      under() { // 기다리는 잔상은 발밑에 깔린다. 휘두른 반대쪽으로 조금 벗겨져 나와서 서 있어도 보인다
        if (K.P.dead) return; const c = K.c; im.forEach((o) => { const u = K.clamp(o.t / 0.12, 0, 1), b = o.tg || o.dash != null ? 0 : 15 * u, x = o.x, y = o.y; if (o.dash != null && o.t >= q.wait) return; K.el(x, y + 8, 21, 10.5, o.ctr ? 'rgba(255,206,90,.34)' : 'rgba(130,200,255,.32)'); o.x -= Math.cos(o.a) * b; o.y -= Math.sin(o.a) * b; draw(c, o, 0.78 * u * (o.t > q.stay - 0.3 ? Math.max(0, (q.stay - o.t) / 0.3) : 1), 0.98); o.x = x; o.y = y; });
      },
      over() {
        if (K.P.dead) return; const c = K.c; im.forEach((o) => { if (o.dash == null || o.t < q.wait) return; const x = o.x, y = o.y; for (let i = 3; i >= 0; i--) { o.x = x - Math.cos(o.a) * i * 26; o.y = y - Math.sin(o.a) * i * 26; draw(c, o, [0.85, 0.4, 0.22, 0.1][i], 0.45); } o.x = x; o.y = y; });
        gone.forEach((o) => {
          const p = o.t / 0.34; if (o.miss) return draw(c, o, 0.4 * (1 - p), 0.98); const g = Math.min(1, 0.35 + p * 3), s = o.side, al = K.clamp((1 - p) * 1.7, 0, 1);
          if (!o.mute || p < 0.5) draw(c, o, al * 0.85, Math.max(0.02, 1 - p * 2.4)); c.save(); c.translate(o.x, o.y - 6); c.rotate(o.a); const w = o.R * (o.fin || o.ctr ? 0.46 : 0.36), col = o.ctr ? '#ffc23c' : '#7cc4ff'; moon(c, o.R, -o.h * 0.94 * s, (-o.h * 0.94 + 2 * o.h * 0.94 * g) * s, w, col, al); c.restore();
        });
      },
    };
  };

  /* ---------- 주인 잃은 검: 손을 떠나 적에서 적으로 날아다니다가 돌아온다 ---------- */
  FORMS.loose = (K) => {
    const q = N.loose, out = [], TR = 11, L = new Float32Array(TR * 4); let puff = 0; // out: 나가 있는 검
    function fly(o) {
      const P = K.P, s = { x: P.x, y: P.y - 6, a: P.a, v: q.v, t: 0, leg: 0, tg: null, hit: [], left: q.cuts, re: q.re, z: 1, home: false, huge: false, fin: false, dm: 0, tr: new Float32Array(TR * 2), n: 0, tt: 0, col: '#ffcf70', rest: 0 };
      Object.assign(s, o); for (let i = 0; i < TR; i++) { s.tr[i * 2] = s.x; s.tr[i * 2 + 1] = s.y; } out.push(s); return s;
    }
    const seen = (s, e) => s.hit.find((h) => h.e === e);
    function touch(s) { // 검이 닿은 것은 그 순간 베인다. 한 번 빠져나온 뒤에야 다시 벤다
      const r = (s.huge ? 30 : q.r) * s.z * K.wide(); let n = 0;
      K.foes().forEach((e) => {
        const on = Math.hypot(e.x - s.x, e.y - 6 - s.y) < r + e.r, h = seen(s, e); if (!on) { if (h) h.in = false; return; } if (h && (h.in || h.n >= s.cap)) return;
        if (h) { h.n++; h.in = true; } else s.hit.push({ e, n: 1, in: true }); if (cut(K, e, s.dm * (1 + (s.huge ? 0 : Math.min(q.most, Math.max(0, s.n - 1) * q.edge))), 0, s.fin, s.huge || s.n > 8 ? '#ffce5a' : '')) { n++; s.n++; push(e, s.a, s.huge ? 150 : s.fin ? 30 : 12); if (K.W.bolts.length < 90) { const l = e.r + (s.huge ? 30 : 17); K.show({ k: 'cut', x: e.x - Math.cos(s.a) * l, y: e.y - 8 - Math.sin(s.a) * l, x2: e.x + Math.cos(s.a) * l, y2: e.y - 8 + Math.sin(s.a) * l, T: 0.16, col: s.col }); } }
        if (e === s.tg) { if (h) s.re--; else s.left--; s.tg = null; s.leg = 0; s.rest = 0.05; }
      });
      if (n) { K.snd('hit'); if (s.huge) { jolt(K, 5); K.snd('crit'); } }
    }
    function seek(s) { // 아직 안 벤 가장 가까운 적. 없으면 벤 적에게 되돌아간다
      let t = s.left > 0 ? near(K, s, q.hop + (s.hit.length ? 0 : 140), (e) => seen(s, e) || (s.sk && !s.hit.length && out.some((p) => p !== s && p.tg === e))) : null; if (!t && s.sk && !s.hit.length) t = near(K, s, 260);
      if (!t && s.re > 0) { t = near(K, s, q.hop + 60, (e) => { const h = seen(s, e); return !h || h.n >= s.cap; }); } if (t) { s.tg = t; s.leg = 0; } else s.home = true;
    }
    return {
      dmg: q.dmg, reach: q.reach,
      swing(o) {
        const P = K.P; puff = 1;
        if (o.A.k) { fly({ huge: true, z: 1.15, dm: o.v, fin: o.fin, cap: 2, v: 820, col: '#ffce5a', T: 0.35 * Math.max(1, K.wide()) }); if (out.length > 9) out.shift(); return []; } // 피한 직후: 커다란 검 하나가 모든 것을 뚫고 갔다가 돌아온다
        const busy = out.filter((s) => !s.huge && !s.sk); if (busy.length >= q.out) { const s = busy[0]; s.left += o.fin ? 4 : 2; s.re += 2; s.cap += 2; s.home = false; s.v = q.v; s.t = Math.min(s.t, 0.4); return []; } // 셋이 다 나가 있으면 가장 먼저 나간 검이 더 벤다
        fly({ a: P.a + 0.62 * P.side, tg: o.t.hp > 0 ? o.t : null, fin: o.fin, left: o.fin ? q.cuts3 : q.cuts, z: o.fin ? 1.35 : 1, dm: o.v, cap: 2, col: o.fin ? '#ffb43c' : '#ffdc92' }); return [];
      },
      skill(o) { const P = K.P; puff = 1; for (let i = 0; i < q.five; i++) fly({ a: P.a + (i - (q.five - 1) / 2) * 1.05, sk: true, left: 5, re: 0, cap: 1, fin: true, z: 0.95 * Math.sqrt(o.full), dm: K.st.atk * q.skill * o.full, rest: 0.1 + i * 0.015, col: o.full > 1 ? '#ffce5a' : '#ffe6a8' }); while (out.length > 9) out.shift(); K.show({ k: 'ring', x: P.x, y: P.y - 6, r: 60, T: 0.3, col: '#ffe6a8' }); return true; }, // 다섯 자루가 저마다 다른 적을 찾아간다
      step(dt) {
        const P = K.P; puff = Math.max(0, puff - dt * 5);
        for (let i = out.length - 1; i >= 0; i--) {
          const s = out[i]; s.t += dt; s.leg += dt; if (s.rest > 0) s.rest -= dt;
          if (s.huge) { if (s.t > s.T) s.home = true; } else if (!s.home) { if (s.tg && (s.tg.hp <= 0 || s.tg.gone)) s.tg = null; if (s.t > 2.4) s.home = true; else if (!s.tg && s.rest <= 0) seek(s); }
          if (s.home) { s.a = s.huge ? to(s, { x: P.x, y: P.y - 6 }) : s.a + K.clamp(wrap(to(s, { x: P.x, y: P.y - 6 }) - s.a), -(14 + s.leg * 50) * dt, (14 + s.leg * 50) * dt); s.v += 700 * dt; } else if (s.tg && s.rest <= 0) { const w = (12 + s.leg * 46) * dt; s.a += K.clamp(wrap(to(s, { x: s.tg.x, y: s.tg.y - 6 }) - s.a), -w, w); } // 오래 헤맬수록 급하게 꺾어서 맴돌기만 하지 않는다
          const m = Math.min(s.v * dt, 40), k = Math.ceil(m / 12); for (let j = 0; j < k; j++) { s.x += Math.cos(s.a) * m / k; s.y += Math.sin(s.a) * m / k; touch(s); } K.smash(s.x, s.y + 6, 16);
          if ((s.tt -= dt) <= 0) { s.tt = 0.014; s.tr.copyWithin(2, 0, TR * 2 - 2); s.tr[0] = s.x; s.tr[1] = s.y; }
          if (s.home && Math.hypot(s.x - P.x, s.y - P.y + 6) < 20 + m) { out.splice(i, 1); if (!out.length) K.snd('slit', { gain: 0.5, rate: 1.3 }); if (!out.length || s.huge) K.show({ k: 'star', x: P.x, y: P.y - 8, r: 26, T: 0.14, col: '#ffe6a8' }); } else if (s.t > 5) out.splice(i, 1);
        }
      },
      arc() { const c = K.c, P = K.P; c.translate(P.x, P.y - 6); c.rotate(P.swA); moon(c, 38, -1.1 * P.side, 0.7 * P.side, 15, '#ffdc92', Math.min(1, P.sw * 1.4) * 0.9); }, // 던진 손짓
      over() {
        if (K.P.dead) return; const c = K.c; out.forEach((s) => {
          const w = (s.huge ? 20 : 8) * s.z; let px = s.x, py = s.y; // 꼬리: 지나온 길을 따라 가늘어지는 띠
          for (let i = 0; i < TR; i++) { const x = s.tr[i * 2], y = s.tr[i * 2 + 1], d = Math.hypot(px - x, py - y) || 1, k = (d < 1 ? 0 : 1) * w * (1 - i / TR), nx = -(py - y) / d * k, ny = (px - x) / d * k; L[i * 4] = x + nx; L[i * 4 + 1] = y + ny; L[i * 4 + 2] = x - nx; L[i * 4 + 3] = y - ny; px = x; py = y; }
          c.lineJoin = 'round'; c.globalAlpha = 0.86; c.beginPath(); c.moveTo(s.x, s.y); for (let i = 0; i < TR; i++) c.lineTo(L[i * 4], L[i * 4 + 1]); for (let i = TR - 1; i >= 0; i--) c.lineTo(L[i * 4 + 2], L[i * 4 + 3]); c.closePath(); c.strokeStyle = INK; c.lineWidth = 2.5; c.stroke(); c.fillStyle = s.col; c.fill(); c.globalAlpha = 0.9; c.strokeStyle = '#fff'; c.lineWidth = w * 0.4; c.lineCap = 'round'; c.beginPath(); c.moveTo(s.x, s.y); for (let i = 0; i < 5; i++) c.lineTo(s.tr[i * 2], s.tr[i * 2 + 1]); c.stroke(); c.globalAlpha = 1;
          const z = s.z * (s.huge ? 2.9 : 1.1 + Math.min(0.4, s.n * 0.03)); c.save(); c.translate(s.x, s.y); c.rotate(s.a); c.scale(z, z); c.lineJoin = 'round'; // 검: 앞이 오른쪽
          c.beginPath(); c.moveTo(30, 0); c.lineTo(20, -5.4); c.lineTo(-9, -4.4); c.lineTo(-9, 4.4); c.lineTo(20, 5.4); c.closePath(); c.strokeStyle = '#1d110a'; c.lineWidth = 3.4 / Math.sqrt(z); c.stroke(); c.fillStyle = s.huge ? '#ffe08a' : '#dfe6f2'; c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(30, 0); c.lineTo(20, -5.4); c.lineTo(-9, -4.4); c.lineTo(-9, 0); c.fill();
          c.fillStyle = '#1d110a'; c.fillRect(-13.6, -9.6, 6.2, 19.2); c.fillRect(-23, -3.4, 11, 6.8); c.fillStyle = '#e0a93e'; c.fillRect(-12.4, -8.4, 3.8, 16.8); c.fillStyle = '#8a3a28'; c.fillRect(-21, -2, 9, 4); K.el(-22.5, 0, 3, 3, '#e0a93e'); c.restore();
        });
      },
      look: () => (out.length ? { w: '' } : null), // 검이 나가 있는 동안 손은 비어 있다
      move: (t, d) => (d < K.reach() * 0.85 + t.r ? [0, 0] : undefined),
      end() { out.length = 0; },
    };
  };

  /* ---------- 멈추지 않는 도끼: 적이 곁에 있는 동안 걸으면서 쉬지 않고 돈다 ---------- */
  FORMS.whirl = (K) => {
    const q = N.whirl; let a = 0, spd = 0, rr = 60, v = 0, per = 0.4, at = -9, kr = 0, rev = 0, n = 0, left = TAU, turns = 0, tw = 0, big = 0, full = 1, fin = false, hot = 0, heat = 0; // a 도끼의 자리, spd 도는 빠르기, rr 지금 닿는 거리, at 마지막 공격, rev 많이 벨수록 빨라진 몫, n 이번 바퀴에 벤 수, tw 맞은편 날이 돌 몫, big 스킬이 남은 시간
    const on = () => spd > 4;
    const sweep = (da, off) => { // 이번 순간 날이 지나간 곳의 적
      const P = K.P; let c = 0; K.foes().forEach((e) => {
        const d = Math.hypot(e.x - P.x, e.y - P.y); if (d > rr + e.r || (e.whT && K.W.t - e.whT < per * 0.45 * (off ? 0.5 : 1))) return; const w = Math.asin(Math.min(1, e.r * 0.5 / Math.max(d, 1))), b = ((Math.atan2(e.y - P.y, e.x - P.x) - a - off + w) % TAU + TAU) % TAU; if (b > da + w) return;
        e.whT = K.W.t; if (!cut(K, e, v, 0, fin, hot ? ART.axe[2].c : '')) return; c++; n++; const s = Math.atan2(e.y - P.y, e.x - P.x); if (e.k === 'mob') { push(e, s + PI / 2, 130); push(e, s, d < rr * 0.45 ? 50 : -24); } // 졸개는 도는 쪽으로 끌려간다
      }); if (c) { K.snd('hit'); if (fin) jolt(K, 3); }
    };
    return {
      get dmg() { return q.dmg * (big > 0 ? q.skill : 1); },
      get rate() { return q.rate * (1 + rev) * (big > 0 ? 1.2 : 1); },
      get reach() { const k = q.reach * (big > 0 ? q.big * full : 1); return Math.min(k, q.cap / (64 * K.wide() * K.artR())); },
      swing(o) {
        const P = K.P; if (K.W.t - at < per * 0.7) { tw = TAU; return []; } // 한 번 더 공격: 맞은편에 날이 하나 더 돈다
        at = K.W.t; per = Math.max(0.1, P.cd); v = o.v; fin = o.fin; hot = o.A.k ? 1 : 0; kr = Math.min(o.R, q.cap * 1.1);
        if (o.A.k) { o.A.k = ''; if (++turns % q.every === 0) { K.shock(o.R, K.near2(P.x, P.y, o.R)); jolt(K, 7); K.snd('blow'); } } return []; // 피의 회전이 다 차면 네 바퀴마다 충격파
      },
      skill(o) { const P = K.P; big = q.T; full = o.full; spd = Math.max(spd, 16); P.cd = 0; K.show({ k: 'ring', x: P.x, y: P.y, r: 150 * o.full, T: 0.4, col: '#ffd9a0' }); K.show({ k: 'ring', x: P.x, y: P.y, r: 110 * o.full, t: -0.06, T: 0.4, col: '#fff' }); return true; }, // 회오리: 두 배 넓게
      step(dt) {
        const P = K.P, W = K.W, R = K.reach(); big = Math.max(0, big - dt); const ok = !P.dead && !P.dash && !P.roll && !P.ult, go = ok && (big > 0 || W.t - at < per * 1.3 || K.aim(Math.max(q.near, R + 20))), want = go ? TAU / per : 0;
        if (W.t - at > 0.7) { per += (1 / (K.st.aps * 1.7 * q.rate) - per) * Math.min(1, dt * 6); rev = 0; kr = R; hot = 0; } spd += (want - spd) * Math.min(1, dt * (go ? 16 : 7)); rr += ((go ? Math.max(kr, big > 0 ? R : 0) : R * 0.6) - rr) * Math.min(1, dt * 13); heat += ((hot ? 1 : rev / q.most * 0.6) - heat) * Math.min(1, dt * 6);
        if (spd < 0.6) { spd = 0; return; } const da = spd * dt, live = ok && W.t - at < per * 1.3; if (live) { sweep(da, 0); if (tw > 0) { sweep(da, PI); tw -= da; } } else tw = 0;
        a = (a + da) % TAU; if ((left -= da) <= 0) { left += TAU; rev = Math.min(q.most, Math.max(0, n - 1) * q.more); n = 0; }
        if (on()) { P.swA = a; P.sw = 0.6; P.side = 1; if (fin && live && W.parts.length < 120 && !K.calm) K.burst(P.x + Math.cos(a) * rr, P.y - 6 + Math.sin(a) * rr, '#ffe2b0', 1, 90); }
      },
      under() { // 날이 쓸고 가는 자리
        if (!on() || K.P.dead) return; const c = K.c, P = K.P, al = Math.min(1, spd / 14), w = rr * 0.3, col = heat > 0.85 ? '255,90,134' : heat > 0.3 ? '255,160,84' : '255,214,150'; c.globalAlpha = al; c.lineWidth = w; c.strokeStyle = `rgba(${col},.3)`; c.beginPath(); c.arc(P.x, P.y - 6, rr - w / 2, 0, TAU); c.stroke(); c.lineWidth = 6; c.strokeStyle = 'rgba(24,12,8,.45)'; c.beginPath(); c.arc(P.x, P.y - 6, rr, 0, TAU); c.stroke(); c.lineWidth = 3; c.strokeStyle = `rgba(${col},.95)`; c.stroke(); c.globalAlpha = 1;
      },
      axe(off) { // 도끼 하나: 자루는 손에서 뻗고 머리는 둘레에 닿는다
        const c = K.c, P = K.P, k = rr / 64, h = Math.min(2.1, 0.85 + k * 0.5); c.save(); c.translate(P.x, P.y - 6); c.rotate(a + off); moon(c, rr, -2.5 - heat * 0.7, 0.02, rr * (0.34 + heat * 0.08), heat > 0.85 ? '#ff5a86' : heat > 0.3 ? '#ff9e50' : '#ffcf86', rr > 105 ? Math.max(0.55, 0.92 - (rr - 105) * 0.005) : 0.92); // 날 뒤로 끌리는 빛
        c.lineCap = 'round'; c.strokeStyle = '#1d110a'; c.lineWidth = 7; c.beginPath(); c.moveTo(10, 0); c.lineTo(rr - 6, 0); c.stroke(); c.strokeStyle = '#9a6f42'; c.lineWidth = 3.8; c.stroke();
        c.translate(rr - 11 * h, 0); c.scale(h, h); c.lineJoin = 'round'; c.beginPath(); c.moveTo(-5, -3); c.quadraticCurveTo(-4, -12, -11, -18); c.quadraticCurveTo(4, -23, 15, -13); c.quadraticCurveTo(9, -8, 9, 0); c.quadraticCurveTo(9, 8, 15, 13); c.quadraticCurveTo(4, 23, -11, 18); c.quadraticCurveTo(-4, 12, -5, 3); c.closePath(); c.strokeStyle = '#1d110a'; c.lineWidth = 3.6; c.stroke(); c.fillStyle = heat > 0.85 ? '#ffc2d2' : '#f2ece2'; c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(-11, 18); c.quadraticCurveTo(4, 23, 15, 13); c.lineTo(11.4, 9.6); c.quadraticCurveTo(3, 18, -11, 18); c.fill(); K.el(1, 0, 4, 4, '#d9a440'); c.restore();
      },
      arc() { if (on() && Math.sin(a) < -0.15) this.axe(0); if (tw > 0 && Math.sin(a) >= -0.15) this.axe(PI); }, // 몸 뒤로 지나갈 때
      over() { if (!on() || K.P.roll || K.P.dead) return; if (Math.sin(a) >= -0.15) this.axe(0); else if (tw > 0) this.axe(PI); },
      look: () => (on() ? { w: '' } : null),
      move(t, d) { // 무리 한가운데로 걸어 들어간다. 멀찍이 둘러선 적뿐이면 가까운 적부터 쫓는다
        const P = K.P; let x = 0, y = 0, m = 0; K.foes().forEach((e) => { if (e.aw && !e.box && gap(P, e) < 180) { x += e.x; y += e.y; m++; } }); if (m > 2 && d < K.reach() * 0.85 + t.r) return K.go({ x: x / m, y: y / m }, 16); return d < K.reach() * 0.62 + t.r ? [0, 0] : K.go(t, K.reach() * 0.5 + t.r);
      },
    };
  };

  /* ---------- 땅 가르는 도끼: 내리친 자리에서 땅이 갈라지고, 한 박자 뒤에 줄지어 터진다 ---------- */
  FORMS.rift = (K) => {
    const q = N.rift, li = [], up = []; let chop = 0; // li: 갈라진 줄, up: 튀어 오른 졸개
    const wide = () => Math.min(1.5, K.wide() * (1 + (K.artR() - 1) * 0.6));
    const off = (l, e) => { const x = e.x - l.x, y = e.y - l.y; l.s = x * l.c + y * l.n; return Math.abs(x * l.n - y * l.c); }; // 줄에서 옆으로 떨어진 거리. l.s 는 줄을 따라 간 거리
    // g: 한 번 내리친 것이 함께 쓰는 것. 같은 적은 갈라질 때 한 번, 터질 때 한 번만 맞는다
    function crack(g, x, y, a, len, w, late, kid) {
      if (li.length >= q.lines) { let i = li.findIndex((l) => l.t > l.T + q.wait + 0.3); if (i < 0 && !kid) i = Math.max(0, li.findIndex((l) => l.kid)); if (i < 0) return null; li.splice(i, 1); }
      const k = Math.max(2, Math.round(len / 24)), p = new Float32Array((k + 1) * 2), c = Math.cos(a), n = Math.sin(a); for (let i = 0; i <= k; i++) { const s = len * i / k, o = i && i < k ? (i % 2 ? 1 : -1) * K.rnd(3, 9) : 0; p[i * 2] = x + c * s - n * o; p[i * 2 + 1] = y + n * s + c * o; }
      const l = { g, x, y, c, n, len, w, p, k, B: [], t: -(late || 0), T: q.T * len / q.len, s: 0, b: false, tick: 0, seed: K.rnd(0, 9), kid }; li.push(l); return l;
    }
    const many = (x, y, a, len) => { const c = Math.cos(a), n = Math.sin(a); let m = 0; K.foes().forEach((e) => { const u = e.x - x, v = e.y - y, s = u * c + v * n; if (s > -e.r && s < len && Math.abs(u * n - v * c) < q.w + e.r) m++; }); return m; };
    function throwUp(e, big) { if (e.k !== 'mob' || e.box || e.hp <= 0) return; K.stun(e, big ? 0.75 : 0.55); if (up.length > 20) up.shift(); up.push({ e, t: 0, T: big ? 0.6 : 0.45, h: big ? 42 : 28 }); }
    return {
      dmg: q.dmg, reach: q.reach,
      swing(o) {
        const P = K.P, k = wide(), len = q.len * k, hot = !!o.A.k, x = P.x + Math.cos(P.a) * 16, y = P.y + Math.sin(P.a) * 16 + 2; o.A.k = ''; chop = 1;
        let a = Math.atan2(o.t.y - y, o.t.x - x), b = -1; const d = gap(P, o.t), lean = Math.atan2(q.w * 0.5 + o.t.r * 0.5, Math.max(30, d)); let best = a; for (let i = -2; i <= 2; i++) { const m = many(x, y, a + lean * i / 2, len) - Math.abs(i) * 0.1; if (m > b) { b = m; best = a + lean * i / 2; } } a = best; // 노린 적을 지나면서 가장 많이 걸리는 쪽으로
        const g = { v: o.v, kind: 'atk', fin: o.fin, hot, A: [], B: [], forks: q.forks + (o.fin ? 2 : 0), col: hot ? ART.axe[2].c : '' }, w = (o.fin ? 1.25 : 1) * Math.min(1.3, k); crack(g, x, y, a, len, w);
        if (o.fin) [-1, 1].forEach((s) => { let t = null, c = 0.42; K.foes().forEach((e) => { if (e === o.t || gap(P, e) > len + e.r || (!e.aw && gap(P, e) > 200)) return; const u = Math.abs(wrap(Math.atan2(e.y - y, e.x - x) - a - s * 0.6)); if (u < c) { c = u; t = e; } }); crack(g, x, y, t ? Math.atan2(t.y - y, t.x - x) : a + s * 0.6, len * 0.86, w * 0.9); }); // 세 번째: 세 갈래. 곁의 적이 있으면 그쪽으로
        K.snd('spike', { rate: 0.7 }); jolt(K, o.fin ? 6 : 3); return [];
      },
      skill(o) { // 사방으로 갈라진다
        const P = K.P, g = { v: K.st.atk * q.skill * o.full * 1.5, kind: 'skill', fin: true, hot: o.full > 1, A: [], B: [], forks: 4, col: '' }; chop = 1; for (let i = 0; i < 8; i++) { const a = P.a + i * TAU / 8; crack(g, P.x + Math.cos(a) * 18, P.y + Math.sin(a) * 18, a, (i % 2 ? 140 : 185) * Math.min(1.45, o.m), 1.25); } K.cracks(P.x, P.y, 46); K.snd('crash'); jolt(K, 10); return true;
      },
      step(dt) {
        chop = Math.max(0, chop - dt * 3.4); const W = K.W;
        for (let i = li.length - 1; i >= 0; i--) {
          const l = li[i], g = l.g; l.t += dt; if (l.t < 0) continue; const tb = l.T + q.wait, f = l.len * Math.min(1, l.t / l.T);
          const end = tb + 0.12 + (g.hot ? q.burn : 0.75); if (l.t > end) { li.splice(i, 1); continue; }
          if (l.t < l.T + 0.05) K.smash(l.x + l.c * f, l.y + l.n * f, 18);
          if (l.t < l.T + 0.05) K.foes().forEach((e) => { // 갈라지는 끝이 지나가는 순간
            if (g.A.includes(e) || off(l, e) > q.w * l.w + e.r || l.s < -e.r || l.s > f) return; g.A.push(e); if (g.kind === 'atk' ? cut(K, e, g.v * q.a, 0, g.fin, g.col) : K.strike(e, g.v * q.a, 'skill', 0) && (K.proc(e), true)) { K.snd('hit'); if (e.k === 'mob') e.stun = Math.max(e.stun, 0.12); }
            if (g.forks > 0) { let t = null, b = q.fork; K.foes().forEach((o) => { if (g.A.includes(o) || gap(e, o) >= b || (!o.aw && gap(K.P, o) > 200) || (off(l, o) < q.w * l.w + o.r && l.s > f && l.s < l.len)) return; b = gap(e, o); t = o; }); if (t && crack(g, e.x, e.y, to(e, t), b + 34, l.w * 0.8, 0, true)) g.forks--; } // 맞은 적에게서 옆의 적에게로 갈라져 나간다
          });
          if (l.t < tb) continue; const w = q.wb * l.w, u = l.len * Math.min(1, (l.t - tb) / 0.12);
          if (!l.b) { l.b = true; K.snd(g.fin || g.hot ? 'crash' : 'blow', { gain: g.fin ? 0.8 : 1 }); jolt(K, g.fin ? 8 : 5); if (g.fin) K.buzz(15); for (let j = 0; j <= l.k; j += 2) K.burst(l.p[j * 2], l.p[j * 2 + 1] - 6, j % 4 ? '#a08a72' : '#ffc46a', 3, 190); }
          if (l.t < tb + 0.16) K.foes().forEach((e) => { if (l.B.includes(e) || off(l, e) > w + e.r || l.s < -e.r - 4 || l.s > u + 8) return; l.B.push(e); let m = 0; for (const o of g.B) if (o === e) m++; if (m && (!l.kid || m > q.twice)) return; g.B.push(e); if (g.kind === 'atk' ? cut(K, e, g.v * q.b, 0, g.fin, g.col || '#ffc46a') : K.strike(e, g.v * q.b, 'skill', 0) && (K.proc(e), true)) { if (g.fin && g.kind === 'atk') { push(e, Math.atan2(l.n, l.c), HIT.least); e.hv = W.t + 0.45; e.hg = null; } else push(e, Math.atan2(l.n, l.c), 50); throwUp(e, g.fin); } }); // 줄을 따라 터진다
          else if (g.hot && (l.tick -= dt) <= 0) { l.tick = 0.1; K.foes().forEach((e) => { if (W.t - (e.rfT || -9) < 0.4 || off(l, e) > q.w * l.w + e.r || l.s < 0 || l.s > l.len) return; e.rfT = W.t; K.strike(e, g.v * q.tick, 'skill', 0); }); } // 달아오른 틈은 밟은 것을 태운다
        }
        for (let i = up.length - 1; i >= 0; i--) { const o = up[i]; o.t += dt; if (o.t >= o.T || o.e.gone || o.e.hp <= 0) { o.e.z = 0; up.splice(i, 1); } }
      },
      under() {
        const c = K.c; up.forEach((o) => { o.e.z = o.e.stun > 0 ? Math.sin(Math.min(1, o.t / o.T) * PI) * o.h : 0; }); // 뜬 높이는 그림뿐이다
        c.lineJoin = 'round'; c.lineCap = 'round'; li.forEach((l) => {
          if (l.t < 0) return; const f = Math.min(1, l.t / l.T), tb = l.T + q.wait, hot = l.g.hot, blown = l.t > tb, end = tb + 0.12 + (hot ? q.burn : 0.75), al = K.clamp((end - l.t) / 0.45, 0, 1), heat = blown ? (hot ? 0.75 + Math.sin(l.t * 17 + l.seed) * 0.25 : Math.max(0, 1 - (l.t - tb) / 0.35)) : 0.55 + 0.45 * f * Math.min(1, (l.t - l.T) / q.wait + 0.3), wd = l.w * (blown ? 1.5 : 1 + K.clamp((l.t - l.T) / q.wait, 0, 1) * 0.45);
          const path = (wm) => { const m = f * l.k, h = Math.floor(m); for (let s = -1; s < 2; s += 2) { for (let j = 0; j <= h; j++) { const i = s < 0 ? j : h - j, t = wm * (1 - i / l.k * 0.72) * (i ? 1 : 0.5); c[j || s > 0 ? 'lineTo' : 'moveTo'](l.p[i * 2] + l.n * t * s, l.p[i * 2 + 1] - l.c * t * s); } if (s < 0) { const r = m - h, i = Math.min(l.k, h + 1); c.lineTo(l.p[h * 2] + (l.p[i * 2] - l.p[h * 2]) * r + l.c * 8, l.p[h * 2 + 1] + (l.p[i * 2 + 1] - l.p[h * 2 + 1]) * r + l.n * 8); } } c.closePath(); };
          c.globalAlpha = al; c.beginPath(); path(8.5 * wd); c.strokeStyle = '#57473a'; c.lineWidth = 3; c.stroke(); c.fillStyle = '#0c0605'; c.fill(); // 벌어진 틈
          c.globalAlpha = al * K.clamp(heat, 0, 1); c.beginPath(); path(5.6 * wd); c.fillStyle = hot ? '#ff4f5e' : '#ff8a28'; c.fill(); c.beginPath(); path(2.6 * wd); c.fillStyle = '#fff0b0'; c.fill();
        }); c.globalAlpha = 1;
      },
      over() {
        if (K.P.dead) return; const c = K.c, P = K.P; c.lineJoin = 'round';
        li.forEach((l) => { // 솟구치는 돌
          const tb = l.T + q.wait; if (l.t < tb) return; const m = Math.max(2, Math.round(l.len / 21)), hot = l.g.hot;
          for (let i = 0; i < m; i++) {
            const s = (i + 0.6) / m, u = (l.t - tb - s * 0.12) / 0.42; if (u < 0 || u > 1) { if (hot && u > 1 && i % 2 === 0 && l.t < tb + q.burn) { const z = 1 + Math.sin(l.t * 15 + i * 2) * 0.3, x = l.x + l.c * l.len * s, y = l.y + l.n * l.len * s; K.el(x, y - 5 * z, 5, 10 * z, '#ff5a4a'); K.el(x, y - 3 * z, 2.6, 6 * z, '#ffe0a0'); } continue; }
            const v = ((i * 37 + l.seed * 11) % 10) / 10, side = (i % 2 ? 1 : -1) * (3 + v * 9), x = l.x + l.c * l.len * s - l.n * side, y = l.y + l.n * l.len * s + l.c * side, h = (26 + v * 20) * l.w * Math.sin(Math.min(1, u * 1.9) * PI / 2) * (u > 0.55 ? 1 - (u - 0.55) / 0.45 : 1), w = (8 + v * 5) * l.w, t = side * 0.9;
            c.globalAlpha = 1; c.beginPath(); c.moveTo(x - w, y + 3); c.lineTo(x - w * 0.55 + t, y - h * 0.72); c.lineTo(x + t * 1.3, y - h); c.lineTo(x + w * 0.6 + t, y - h * 0.55); c.lineTo(x + w, y + 3); c.closePath(); c.strokeStyle = '#1a0f0a'; c.lineWidth = 3; c.stroke(); c.fillStyle = '#7d6652'; c.fill(); // 그늘진 돌
            c.beginPath(); c.moveTo(x - w, y + 3); c.lineTo(x - w * 0.55 + t, y - h * 0.72); c.lineTo(x + t * 1.3, y - h); c.lineTo(x - w * 0.1, y + 3); c.closePath(); c.fillStyle = u < 0.45 ? (hot ? '#ff8a8e' : '#ffc46a') : '#a98d72'; c.fill();
          }
        });
        if (chop > 0 && !P.dead && !P.roll) { // 머리 위에서 내리친다
          const p = 1 - chop, g = Math.min(1, p * 3.2), s = Math.cos(P.swA) >= 0 ? 1 : -1, r = 52 * Math.min(1.35, K.wide() * K.artR()); c.save(); c.translate(P.x, P.y - 8); c.rotate(P.swA); moon(c, r, -2.3 * s, (-2.3 + 2.3 * g) * s, r * 0.46, '#ffc46a', K.clamp(chop * 1.6, 0, 1)); c.rotate((-2.3 + 2.3 * g) * s); c.translate(4, 0); c.scale(1.35, 1.35 * s); K.blade('axe', '#ffe6bc'); c.restore(); c.globalAlpha = 1;
        }
      },
      arc: 0, look: () => (chop > 0 ? { w: '' } : null),
      move: (t, d) => (d < K.reach() * 0.85 + t.r ? [0, 0] : undefined),
      end() { up.forEach((o) => { o.e.z = 0; }); },
    };
  };
})();
