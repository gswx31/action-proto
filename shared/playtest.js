/* action-proto playtest kit. Plain ES2018, no dependencies, no build step.
 * Load it before the game script:  <script src="../shared/playtest.js"></script>
 *   Playtest.init({slug, title})   on load: version badge, fps sampler, version.json polling
 *   Playtest.setIdle(bool)         true on title/result screens, false during a fight
 *   Playtest.fightStart()          a fight starts: hides the rating button, starts fps sampling
 *   Playtest.event(type, data)     'hit' {by}, 'death' {by}, payoff events such as 'pierce' {n}, 'crash' {kind}
 *   Playtest.fightEnd({result, seconds, cause, summary})   result screen: stores the run, shows "평가 남기기"
 * URL values: ?rec=1 hides everything. The card auto-opens once per slug+build after the first finished
 * fight; never for dev builds or with ?bot=1 / ?test=1 (?kit=1 forces it).
 * Tests: window.__playtest = {runs(), lastIssueUrl(), state(), poll(), open(), close(), issueUrl(), copyText()}
 */
(() => {
  'use strict';
  try {
    if (window.Playtest && window.Playtest.__kit) return;
    const REPO = 'https://github.com/gswx31/action-proto';
    // Login-free sending: a free public relay (ntfy.sh). The topic name is the only "key", so nobody should write secrets here.
    // ntfy turns bodies over 4096 bytes into file attachments, so payloads stay under RELAY_MAX bytes.
    const RELAY = (typeof window.__PLAYTEST_RELAY === 'string' && window.__PLAYTEST_RELAY) || 'https://ntfy.sh/ap-8f3ed0c76f6d4f368dfd';
    const RELAY_MAX = 3800;
    const u8len = (s) => { try { return new TextEncoder().encode(s).length; } catch (e) { return unescape(encodeURIComponent(s)).length; } };
    const NS = 'actionproto:', MAX_RUNS = 30, URL_MAX = 6900, POLL_MS = 45000, AUTO_MS = 600, GUARD_MS = 350;
    const RATES = [['hand', '손맛(타격감)', '손맛'], ['weight', '묵직함', '묵직'], ['resp', '조작 반응', '반응'], ['again', '또 하고 싶음', '또']];
    const DIFFS = [['easy', '쉬움'], ['ok', '적당'], ['hard', '어려움']];
    // where the maker wants the work to go next (read by the main session to steer the next round)
    const DIRS = [['keep', '더 다듬기'], ['controls', '조작 바꾸기'], ['boss', '보스 바꾸기'], ['other', '다른 게임']];
    const dirName = (k) => { const d = DIRS.find((x) => x[0] === k); return d ? d[1] : ''; };
    const F = 'system-ui,-apple-system,"Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic","Segoe UI",sans-serif';
    const safe = (fn) => function () { try { return fn.apply(this, arguments); } catch (e) { return undefined; } };
    const r1 = (n) => Math.round(n * 10) / 10;
    const str = (v, n) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n);
    const diffName = (k) => { const d = DIFFS.find((x) => x[0] === k); return d ? d[1] : ''; };
    let src = '', Q = null;
    try { src = (document.currentScript && document.currentScript.src) || ''; Q = new URLSearchParams(location.search); } catch (e) { /* old browser */ }
    const qp = (k) => (Q ? Q.get(k) : null);
    const REC = qp('rec') === '1', MODE = qp('bot') === '1' ? 'bot' : qp('test') === '1' ? 'test' : '', FORCE = qp('kit') === '1';

    // storage: every gswx31.github.io app shares this origin, so keys are namespaced; memory fallback if blocked
    const mem = {};
    const lsGet = (k) => { try { const v = localStorage.getItem(NS + k); if (v !== null) return v; } catch (e) { /* blocked */ } return k in mem ? mem[k] : null; };
    const lsSet = (k, v) => { mem[k] = v; try { localStorage.setItem(NS + k, v); } catch (e) { /* full or blocked */ } };
    const jGet = (k, d) => { try { const v = lsGet(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
    const jSet = (k, v) => { try { lsSet(k, JSON.stringify(v)); } catch (e) { /* ignore */ } };

    const S = { slug: '', title: '', build: 'dev', num: 0, inited: false, mounted: false, idle: true, fighting: false, latest: 0,
      note: '', lastPoll: 0, btn: false, card: false, auto: 0, autoOpened: false, openedAt: 0, status: '', lastUrl: '', lastEnd: 0, snap: null };
    const E = {};
    let cur = null, D = null;
    const ver = () => (S.num ? 'v' + S.num : 'dev');
    const loadRuns = () => { const a = jGet('runs:' + S.slug, []); return Array.isArray(a) ? a.filter((r) => r && typeof r === 'object') : []; };
    const saveRuns = (a) => jSet('runs:' + S.slug, a.slice(-MAX_RUNS));
    const dKey = () => 'draft:' + S.slug + ':' + S.build;
    const draft = () => {
      if (!D) { const d = jGet(dKey(), null) || {}; D = { r: d.r && typeof d.r === 'object' ? d.r : {}, d: str(d.d, 8), n: str(d.n, 12), m: String(d.m || '').slice(0, 500) }; }
      return D;
    };
    const saveDraft = () => jSet(dKey(), draft());

    // fps sampler: rAF intervals during fights only, 0.25 ms histogram up to 100 ms (no per-frame allocation)
    const HB = 400, hist = new Uint32Array(HB + 1);
    let fN = 0, fLong = 0, fMax = 0, lastT = 0, raf = 0;
    const tick = (t) => {
      raf = 0;
      if (!S.fighting) return;
      if (lastT && !document.hidden) {
        const d = t - lastT;
        if (d > 0 && d < 1000) { hist[Math.min(HB, (d * 4) | 0)]++; fN++; if (d > 50) fLong++; if (d > fMax) fMax = d; }
      }
      lastT = t;
      raf = requestAnimationFrame(tick);
    };
    const pctl = (p) => { const want = fN * p; let c = 0; for (let i = 0; i <= HB; i++) { c += hist[i]; if (c >= want) return (i + 0.5) / 4; } return 100; };
    const fps = () => (fN ? { med: r1(pctl(0.5)), p95: r1(pctl(0.95)), long: fLong, max: Math.round(fMax), n: fN } : null);

    // version.json sits next to shared/, so resolve it from this script's own URL (same as ../version.json for games)
    const vUrl = () => { try { return new URL('../version.json', src || location.href).href; } catch (e) { return '../version.json'; } };
    const poll = () => {
      try {
        if (REC || !S.slug || !window.fetch || location.protocol === 'file:') return Promise.resolve(null);
        S.lastPoll = Date.now();
        return fetch(vUrl() + '?t=' + Date.now(), { cache: 'no-store' })
          .then((r) => (r.ok ? r.json() : null))
          .then(safe((j) => { const g = j && j.games && j.games[S.slug]; if (g && +g.v > 0) { S.latest = +g.v; S.note = str(g.note, 200); render(); } return j || null; }))
          .catch(() => null);
      } catch (e) { return Promise.resolve(null); }
    };

    // ---- report text ----
    // runs in a report: unreported fights of this build (else the last few, marked as sent before).
    // Fixed while the card is open, so copy and send carry the same text.
    const pick = () => {
      if (S.snap) return S.snap;
      const all = loadRuns().filter((r) => r.build === S.build && (r.mode || '') === MODE);
      const fresh = all.filter((r) => !r.reported);
      return fresh.length ? { list: fresh.slice(-10).reverse(), old: false } : { list: all.slice(-5).reverse(), old: all.length > 0 };
    };
    const resK = (r) => (r === 'win' ? '이김' : r === 'lose' ? '짐' : str(r, 10));
    const kv = (o, f) => Object.keys(o || {}).map((k) => `${k} ${o[k]}${f ? f(k) : ''}`).join(', ');
    const runText = (r, i) => {
      const p = [], h = kv(r.hits), sm = kv(r.summary);
      const ev = kv(r.ev, (k) => (r.mx && r.mx[k] ? `(최대 ${r.mx[k]})` : '') + (r.kinds && r.kinds[k] ? `[${kv(r.kinds[k])}]` : ''));
      if (h) p.push('맞은 공격: ' + h);
      if (ev) p.push(ev);
      if (sm) p.push(sm);
      if (r.fps) p.push(`프레임 ${r.fps.med}ms(p95 ${r.fps.p95}) 끊김 ${r.fps.long}`);
      return `${i + 1}) ${resK(r.result)} · ${r.seconds}초${r.cause ? ' · ' + r.cause : ''}${p.length ? '\n   ' + p.join(' · ') : ''}`;
    };
    const shortUA = () => {
      const ua = navigator.userAgent || '';
      const os = ((ua.match(/Android [\d.]+/) || ua.match(/(?:iPhone|CPU) OS [\d_]+/) || ua.match(/Windows NT [\d.]+|Mac OS X [\d_.]+/) || [''])[0])
        .replace(/_/g, '.').replace(/^(iPhone|CPU) OS/, 'iOS');
      const tests = [[/SamsungBrowser\/(\d+)/, '삼성 인터넷'], [/CriOS\/(\d+)/, 'Chrome'], [/EdgA?\/(\d+)/, 'Edge'], [/Firefox\/(\d+)/, 'Firefox'], [/Chrome\/(\d+)/, 'Chrome'], [/Version\/([\d.]+).*Safari/, 'Safari']];
      let br = '';
      for (let i = 0; i < tests.length && !br; i++) { const m = ua.match(tests[i][0]); if (m) br = tests[i][1] + ' ' + m[1]; }
      const s = [os, br + (/; wv\)/.test(ua) ? ' WebView' : ''), /toss/i.test(ua) ? '토스' : ''].filter((x) => x.trim()).join(' · ');
      return s || ua.slice(0, 60);
    };
    const statsLines = (rr, lines) => {
      const L = [], list = rr.list;
      if (list.length) {
        const w = list.filter((r) => r.result === 'win').length, secs = list.map((r) => +r.seconds || 0);
        const hits = {}, f = list.filter((r) => r.fps);
        list.forEach((r) => Object.keys(r.hits || {}).forEach((k) => { hits[k] = (hits[k] || 0) + r.hits[k]; }));
        const head = `${list.length}판${rr.old ? ' (전에 보낸 판)' : ''}`;
        if (list.length === 1) { if (rr.old) L.push(head); } else {
          L.push(`${head}: 이김 ${w} · 짐 ${list.length - w} · 평균 ${r1(secs.reduce((a, b) => a + b, 0) / list.length)}초 · 가장 길게 ${Math.max.apply(null, secs)}초`);
          if (Object.keys(hits).length) L.push('맞은 공격 합계: ' + kv(hits));
        }
        if (f.length > 1) {
          const med = f.map((r) => r.fps.med).sort((a, b) => a - b)[f.length >> 1];
          L.push(`프레임: 중앙 ${med}ms(${Math.round(1000 / med)}fps) · 가장 나쁜 p95 ${Math.max.apply(null, f.map((r) => r.fps.p95))}ms · 50ms 넘는 끊김 ${f.reduce((a, r) => a + r.fps.long, 0)}번`);
        }
        L.push(...(lines || list.map(runText)));
      } else L.push('끝낸 판 없음');
      L.push(`기기: ${shortUA()} · ${innerWidth}×${innerHeight} · DPR ${Math.round((window.devicePixelRatio || 1) * 100) / 100}`);
      L.push('주소 값: ' + (location.search || '없음'));
      return L;
    };
    const title = () => {
      const d = draft(), memo = d.m.trim().replace(/\s+/g, ' ');
      const rs = RATES.filter((x) => +d.r[x[0]]).map((x) => x[2] + d.r[x[0]]).join(' ');
      let t = `[평가] ${S.title} ${ver()}`;
      if (rs) t += ' · ' + rs;
      if (d.d) t += ' · ' + diffName(d.d);
      if (d.n) t += ' · 다음: ' + dirName(d.n);
      if (!rs && !d.d && !d.n) t += memo ? ' · ' + memo.slice(0, 24) : ' · 기록만';
      return t;
    };
    // limit = max length of the encoded body (0 = no limit: the plain copy text)
    const body = (limit) => {
      const d = draft(), rr = pick(), lines = rr.list.map(runText), enc = encodeURIComponent;
      let memo = d.m.trim(), cut = 0, clipped = false;
      const make = () => {
        const L = [`## ${S.title} ${ver()} 평가`, ''];
        RATES.forEach((x) => L.push(`- ${x[1]}: ${+d.r[x[0]] || '-'}`));
        L.push(`- 난이도: ${diffName(d.d) || '-'}`);
        L.push(`- 다음엔: ${dirName(d.n) || '-'}`);
        if (memo) L.push('', '**메모**', memo + (clipped ? ' …(잘림)' : ''));
        L.push('', '---', '**자동 기록**', ...statsLines(rr, cut ? lines.concat(`(오래된 ${cut}판은 줄였어요)`) : lines));
        if (limit) L.push(`<!-- playtest ${JSON.stringify({ slug: S.slug, build: S.num || 'dev', r: d.r, d: d.d, n: d.n, runs: rr.list.length })} -->`);
        return L.join('\n');
      };
      let b = make();
      if (!limit) return b;
      while (enc(b).length > limit && lines.length) { lines.pop(); cut++; b = make(); }
      while (enc(b).length > limit && memo.length) { memo = memo.slice(0, Math.floor(memo.length * 0.8)); clipped = true; b = make(); }
      while (enc(b).length > limit) b = b.slice(0, Math.floor(b.length * 0.9));
      return b;
    };
    const issueUrl = () => {
      const enc = encodeURIComponent, base = `${REPO}/issues/new?labels=${enc('평가')}&title=${enc(title())}&body=`;
      return base + enc(body(URL_MAX - base.length));
    };
    const copyText = () => title() + '\n\n' + body(0);
    // JSON for the relay: ratings, direction and memo first; stats trimmed (newest kept) until it fits
    const relayBody = () => {
      const d = draft(), stats = statsLines(pick());
      let memo = d.m.trim();
      const make = () => JSON.stringify({ k: 'eval', v: 1, slug: S.slug, title: S.title, build: S.num || 'dev', head: title(),
        r: d.r, d: d.d, n: d.n, m: memo, s: stats, at: new Date().toISOString() });
      let b = make();
      while (u8len(b) > RELAY_MAX && stats.length > 2) { stats.splice(stats.length - 3, 1); b = make(); }
      while (u8len(b) > RELAY_MAX && memo.length) { memo = memo.slice(0, Math.floor(memo.length * 0.8)); b = make(); }
      return b;
    };
    const post = (b) => {
      let ctl = null, to = 0;
      try { ctl = new AbortController(); to = setTimeout(() => { try { ctl.abort(); } catch (e) { /* ignore */ } }, 9000); } catch (e) { /* old browser */ }
      return fetch(RELAY, { method: 'POST', body: b, signal: ctl ? ctl.signal : undefined, keepalive: true })
        .then((r) => !!(r && r.ok), () => false).then((ok) => { clearTimeout(to); return ok; });
    };
    const markReported = () => {
      const ids = pick().list.map((r) => r.id), all = loadRuns();
      if (!ids.length) return;
      all.forEach((r) => { if (ids.indexOf(r.id) >= 0) r.reported = true; });
      saveRuns(all);
    };

    // ---- DOM (shadow root, so game CSS and kit CSS never touch each other) ----
    const CSS = `:host{all:initial}*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}[hidden]{display:none!important}
.badge{position:fixed;left:max(5px,env(safe-area-inset-left));bottom:max(3px,env(safe-area-inset-bottom));font:600 11px/1 ${F};color:#f4ecdb;opacity:.4;pointer-events:none;text-shadow:0 0 2px #000;letter-spacing:.03em}
.pill,.open{position:fixed;left:0;right:0;margin:0 auto;width:max-content;max-width:calc(100vw - 24px);height:36px;padding:0 16px;pointer-events:auto;cursor:pointer;border-radius:18px;border:1px solid rgba(244,236,219,.6);background:rgba(38,32,27,.95);color:#f4ecdb;font:600 13.5px/34px ${F};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;animation:ptIn .22s ease-out}
.pill{top:max(10px,env(safe-area-inset-top))}.open{bottom:max(6px,env(safe-area-inset-bottom));padding:0 20px;font-size:14px}
.pill:active,.open:active{transform:scale(.96)}
.ov{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:auto;background:rgba(8,6,5,.5);padding:max(10px,env(safe-area-inset-top)) max(10px,env(safe-area-inset-right)) max(10px,env(safe-area-inset-bottom)) max(10px,env(safe-area-inset-left));animation:ptFade .18s ease-out}
.card{width:100%;max-width:420px;max-height:100%;overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y;padding:18px 16px 12px;border-radius:16px;border:1px solid rgba(244,236,219,.14);color:#ede4d2;font:14px/1.45 ${F};word-break:keep-all;overflow-wrap:break-word;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;background:radial-gradient(130% 70% at 0% 0%,rgba(236,226,204,.09),rgba(236,226,204,0) 60%),radial-gradient(100% 70% at 100% 100%,rgba(0,0,0,.5),rgba(0,0,0,0) 70%),linear-gradient(165deg,#221d18,#12100e);box-shadow:0 12px 40px rgba(0,0,0,.55);animation:ptUp .22s ease-out}
.t{margin:0;font:700 19px/1.3 ${F};color:#f4ecdb;letter-spacing:-.01em}
.t::after{content:"";display:block;width:72px;height:3px;margin-top:9px;border-radius:3px;background:linear-gradient(90deg,#e9ddc4,rgba(233,221,196,.08))}
.hint{margin:9px 0 12px;font-size:12px;color:rgba(237,228,210,.58)}
.rows{display:grid;grid-template-columns:minmax(56px,max-content) minmax(240px,1fr);gap:9px 12px;align-items:center}
.lb{font:600 14px/1.2 ${F};color:#efe6d3}.lb small{display:block;margin-top:2px;font-size:11px;font-weight:400;color:rgba(237,228,210,.55)}
.opts{display:flex;gap:5px}
.opts button{flex:1 1 0;min-width:44px;height:44px;padding:0;cursor:pointer;border-radius:22px;border:1px solid rgba(237,228,210,.25);background:rgba(255,255,255,.03);color:#e9e0cc;font:600 16px/1 ${F};transition:background .12s,color .12s,transform .08s}
.opts button.on{background:rgba(233,221,196,.16);border-color:rgba(233,221,196,.4)}
.opts button[aria-pressed=true]{background:#e9ddc4;border-color:#e9ddc4;color:#17130f}
.opts button:active{transform:scale(.93)}.opts.three button{border-radius:14px;font-size:15px}
.opts.four{flex-wrap:wrap}.opts.four button{flex:1 1 calc(50% - 5px);border-radius:14px;font-size:14px}
.memo{display:block;width:100%;min-height:44px;max-height:120px;margin:14px 0 0;padding:11px 12px;resize:none;outline:none;border-radius:12px;border:1px solid rgba(237,228,210,.22);background:rgba(0,0,0,.3);color:#f1e9d7;font:16px/1.35 ${F};-webkit-user-select:text;user-select:text}
.memo::placeholder{color:rgba(237,228,210,.42)}.memo:focus{border-color:rgba(237,228,210,.55)}
details{margin-top:8px}summary{display:flex;align-items:center;min-height:44px;cursor:pointer;list-style:none;color:rgba(237,228,210,.72);font-size:13px}
summary::-webkit-details-marker{display:none}
summary::before{content:"";margin:0 9px 0 3px;border-left:6px solid currentColor;border-top:4px solid transparent;border-bottom:4px solid transparent;transition:transform .15s}
details[open] summary::before{transform:rotate(90deg)}
.sumtxt,.manual{white-space:pre-wrap;word-break:keep-all;overflow-wrap:anywhere;font:12px/1.55 ${F};color:rgba(237,228,210,.82);background:rgba(0,0,0,.28);border-radius:10px;padding:10px 11px;max-height:190px;overflow:auto;-webkit-user-select:text;user-select:text}
.manual{display:block;width:100%;height:150px;margin-top:8px;border:1px solid rgba(237,228,210,.3);resize:none;outline:none}
.acts{display:flex;gap:8px;margin-top:10px}
.b{flex:1 1 0;display:flex;align-items:center;justify-content:center;height:48px;padding:0 6px;cursor:pointer;border-radius:12px;border:1px solid rgba(237,228,210,.3);background:rgba(255,255,255,.02);color:#efe6d3;font:600 15px/1 ${F};text-decoration:none;white-space:nowrap}
.b.pri{flex:1.9 1 0;background:#e9ddc4;border-color:#e9ddc4;color:#17130f}[data-a=close].b{flex:.8 1 0}.b:active{transform:scale(.97)}.b:disabled{opacity:.6}
.gh{display:block;width:max-content;max-width:100%;min-height:44px;margin:4px auto 0;padding:0 12px;color:rgba(237,228,210,.6);font:13px/44px ${F};text-decoration:underline;text-underline-offset:3px;white-space:nowrap}
.st{min-height:18px;margin:8px 2px 0;font-size:12.5px;line-height:1.4;color:rgba(237,228,210,.75)}
@keyframes ptIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}@keyframes ptFade{from{opacity:0}to{opacity:1}}
@keyframes ptUp{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
@media (max-width:350px){.card{padding:14px 10px 10px}.rows{column-gap:8px}.opts{gap:3px}}`;
    const btns = (a, k, list) => list.map((x) => `<button type="button" data-a="${a}" data-k="${k}" data-v="${x[0]}" aria-pressed="false">${x[1]}</button>`).join('');
    const HTML = `<div class="badge" hidden></div><button type="button" class="pill" data-a="pill" hidden></button>
<button type="button" class="open" data-a="open" hidden>평가 남기기</button>
<div class="ov" data-a="close" hidden><div class="card" data-a="card" role="dialog" aria-modal="true" aria-labelledby="ptt">
<h2 class="t" id="ptt"></h2><p class="hint">1은 별로, 5는 아주 좋음</p><div class="rows">${RATES.map((x) => {
      const m = x[1].match(/^(.+)\((.+)\)$/);
      return `<div class="lb">${m ? m[1] + '<small>' + m[2] + '</small>' : x[1]}</div><div class="opts">${btns('rate', x[0], [1, 2, 3, 4, 5].map((n) => [n, n]))}</div>`;
    }).join('')}<div class="lb">난이도</div><div class="opts three">${btns('diff', 'd', DIFFS)}</div><div class="lb">다음엔</div><div class="opts four">${btns('dir', 'n', DIRS)}</div></div>
<textarea class="memo" rows="1" maxlength="500" placeholder="좋았던 순간, 답답했던 순간"></textarea>
<details><summary></summary><div class="sumtxt"></div><textarea class="manual" readonly hidden></textarea><a class="gh" data-a="send" href="#" target="_blank" rel="noopener">깃허브로 보내기 (로그인 필요)</a></details>
<div class="acts"><button type="button" class="b pri" data-a="relay">바로 보내기</button><button type="button" class="b" data-a="copy">복사</button><button type="button" class="b" data-a="close">닫기</button></div>
<p class="st" aria-live="polite"></p></div></div>`;

    const render = safe(() => {
      if (!S.mounted) return;
      E.badge.textContent = ver();
      E.badge.hidden = REC;
      const pill = !REC && S.idle && !S.fighting && !S.card && S.num > 0 && S.latest > S.num;
      if (pill) E.pill.textContent = `새 버전 v${S.latest} 나왔어요 · 눌러서 보기`;
      E.pill.hidden = !pill;
      E.open.hidden = REC || !S.btn || S.fighting || S.card;
      E.ov.hidden = !S.card;
    });
    const grow = () => { E.memo.style.height = 'auto'; E.memo.style.height = Math.min(120, Math.max(44, E.memo.scrollHeight + 2)) + 'px'; };
    const fill = safe(() => {
      if (!S.mounted) return;
      const d = draft(), rr = pick();
      E.title.textContent = `${ver()} ${S.title} 평가`;
      E.root.querySelectorAll('[data-a=rate]').forEach((b) => {
        const v = +b.dataset.v, sel = +d.r[b.dataset.k] || 0;
        b.setAttribute('aria-pressed', String(v === sel));
        b.classList.toggle('on', v <= sel);
      });
      E.root.querySelectorAll('[data-a=diff]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === d.d)));
      E.root.querySelectorAll('[data-a=dir]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === d.n)));
      if (E.memo.value !== d.m) E.memo.value = d.m;
      grow();
      E.sumH.textContent = rr.list.length ? `자동 기록 ${rr.list.length}판 ${rr.old ? '(전에 보낸 판)' : '(함께 보내요)'}` : '자동 기록 (아직 끝낸 판이 없어요)';
      E.sumT.textContent = statsLines(rr).join('\n');
      E.st.textContent = S.status;
      E.send.href = issueUrl();
    });
    const mount = safe(() => {
      if (S.mounted || !document.body) return;
      const host = document.createElement('playtest-kit');
      host.setAttribute('style', 'position:fixed;left:0;top:0;width:0;height:0;z-index:2147483000;pointer-events:none;display:block');
      const root = host.attachShadow({ mode: 'open' });
      root.innerHTML = `<style>${CSS}</style>${HTML}`;
      const $ = (s) => root.querySelector(s);
      Object.assign(E, { host, root, badge: $('.badge'), pill: $('.pill'), open: $('.open'), ov: $('.ov'), title: $('.t'), memo: $('.memo'),
        det: $('details'), sumH: $('summary'), sumT: $('.sumtxt'), manual: $('.manual'), send: $('[data-a=send]'), relay: $('[data-a=relay]'), copy: $('.acts [data-a=copy]'), st: $('.st') });
      E.memo.addEventListener('input', safe(() => { draft().m = E.memo.value.slice(0, 500); saveDraft(); grow(); E.send.href = issueUrl(); }));
      document.body.appendChild(host);
      S.mounted = true;
      render();
    });
    const openCard = safe((auto) => {
      if (!S.mounted || REC) return;
      S.snap = null; S.snap = pick();
      S.card = true; S.status = ''; S.openedAt = auto ? performance.now() : 0;
      if (auto) S.autoOpened = true;
      E.manual.hidden = true;
      fill(); render();
    });
    const closeCard = safe(() => {
      S.card = false; S.status = ''; S.snap = null;
      const a = E.root && E.root.activeElement;
      if (a && a.blur) a.blur();
      render();
    });
    const clip = (text) => new Promise((res) => {
      const old = () => {
        try {
          const ta = document.createElement('textarea');
          ta.value = text; ta.setAttribute('readonly', '');
          ta.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;-webkit-user-select:text;user-select:text';
          document.body.appendChild(ta); ta.focus({ preventScroll: true }); ta.select(); ta.setSelectionRange(0, text.length);
          const ok = document.execCommand('copy'); ta.remove(); res(!!ok);
        } catch (e) { res(false); }
      };
      try { if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(() => res(true), old); else old(); } catch (e) { old(); }
    });
    const doCopy = () => {
      const text = copyText();
      clip(text).then(safe((ok) => {
        if (ok) {
          markReported(); S.status = '';
          fill();
          E.copy.textContent = '복사했어요';
          setTimeout(safe(() => { E.copy.textContent = '복사'; }), 1600);
        } else {
          S.status = '자동 복사가 안 돼요. 아래 글을 길게 눌러 복사해 주세요';
          fill();
          E.manual.value = text; E.manual.hidden = false; E.det.open = true;
        }
      }));
    };
    const doRelay = () => {
      if (S.sending) return;
      const b = relayBody();
      S.sending = true; S.status = ''; E.relay.disabled = true; E.relay.textContent = '보내는 중…'; fill();
      post(b).then(safe((ok) => {
        S.sending = false; E.relay.disabled = false;
        if (ok) {
          markReported(); S.lastRelay = b;
          S.status = '보냈어요. 1분 안에 전해지고, 답은 첫 화면의 평가 모아보기에 달려요';
          E.relay.textContent = '보냈어요';
          setTimeout(safe(() => { if (!S.sending) E.relay.textContent = '바로 보내기'; }), 2500);
        } else {
          S.status = '못 보냈어요. 인터넷을 확인하고 다시 누르거나, 복사해서 보내 주세요';
          E.relay.textContent = '바로 보내기';
        }
        fill();
      }));
    };
    const act = safe((e) => {
      const path = e.composedPath ? e.composedPath() : [];
      let el = null;
      for (let i = 0; i < path.length && path[i] !== E.host; i++) if (path[i].dataset && path[i].dataset.a) { el = path[i]; break; }
      if (!el) return;
      if (S.openedAt && performance.now() - S.openedAt < GUARD_MS) { e.preventDefault(); return; } // a fast "다시" tap must not land on a fresh card
      const a = el.dataset.a, d = draft();
      if (a === 'pill') { const u = new URL(location.href); u.searchParams.set('v', String(S.latest)); location.replace(u.href); }
      else if (a === 'open') openCard(false);
      else if (a === 'close') closeCard();
      else if (a === 'rate') { const v = +el.dataset.v; d.r[el.dataset.k] = +d.r[el.dataset.k] === v ? 0 : v; saveDraft(); fill(); }
      else if (a === 'diff') { d.d = d.d === el.dataset.v ? '' : el.dataset.v; saveDraft(); fill(); }
      else if (a === 'dir') { d.n = d.n === el.dataset.v ? '' : el.dataset.v; saveDraft(); fill(); }
      else if (a === 'send') { // the link opens after this handler, with this href
        el.href = S.lastUrl = issueUrl(); markReported();
        S.status = '깃허브 창에서 초록 버튼을 누르면 올라가요';
        setTimeout(fill, 0);
      } else if (a === 'relay') doRelay();
      else if (a === 'copy') doCopy();
    });

    // Registered before the game script runs, so this capture listener on window sees every event first.
    // Events that belong to the kit stop here; everything else (canvas taps) passes through untouched.
    const ptrs = new Set();
    let mouseMine = false;
    const guard = safe((e) => {
      if (!S.mounted) return;
      const t = e.type;
      let mine = e.target === E.host;
      if (t === 'pointerdown') { if (mine) ptrs.add(e.pointerId); }
      else if (t === 'pointermove') mine = ptrs.has(e.pointerId);
      else if (t === 'pointerup' || t === 'pointercancel') { mine = ptrs.has(e.pointerId); ptrs.delete(e.pointerId); }
      else if (t === 'mousedown') mouseMine = mine;
      else if (t === 'mouseup') { mine = mouseMine; mouseMine = false; }
      if (t === 'keydown' && S.card && e.key === 'Escape') { closeCard(); mine = true; }
      if (!mine) return;
      e.stopImmediatePropagation();
      if (t === 'click') act(e);
    });
    ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'touchstart', 'touchmove', 'touchend', 'touchcancel', 'mousedown', 'mouseup',
      'click', 'dblclick', 'auxclick', 'contextmenu', 'wheel', 'keydown', 'keyup', 'keypress', 'selectstart'].forEach((t) => {
      try { window.addEventListener(t, guard, { capture: true, passive: /^(touch|wheel|pointermove)/.test(t) }); } catch (e) { /* ignore */ }
    });
    document.addEventListener('visibilitychange', safe(() => { lastT = 0; if (!document.hidden && S.inited && Date.now() - S.lastPoll > POLL_MS) poll(); }));

    // ---- public API ----
    const lbl = (v) => str(v, 30) || '?';
    const bump = (o, k) => { if (k in o || Object.keys(o).length < 24) o[k] = (o[k] || 0) + 1; };
    const newFight = () => ({ t0: Date.now(), hits: {}, death: '', ev: {}, mx: {}, kinds: {} });
    const API = {
      __kit: 1,
      init: safe((o) => {
        o = o && typeof o === 'object' ? o : {};
        S.slug = str(o.slug, 40) || S.slug || 'game';
        S.title = str(o.title, 40) || S.title || S.slug;
        const m = document.querySelector('meta[name="build"]');
        S.build = (m && str(m.getAttribute('content'), 12)) || 'dev';
        S.num = /^\d+$/.test(S.build) ? +S.build : 0;
        D = null;
        if (!S.inited) {
          S.inited = true;
          setInterval(safe(() => { if (!document.hidden) poll(); }), POLL_MS);
          if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
        }
        poll(); render();
      }),
      setIdle: safe((v) => { S.idle = !!v; render(); }),
      fightStart: safe(() => {
        if (S.auto) { clearTimeout(S.auto); S.auto = 0; }
        if (S.card) closeCard();
        S.fighting = true; S.idle = false; S.btn = false;
        cur = newFight();
        hist.fill(0); fN = fLong = fMax = 0; lastT = 0;
        if (!raf) raf = requestAnimationFrame(tick);
        render();
      }),
      event: safe((type, data) => {
        if (!cur) return;
        type = str(type, 24);
        data = data && typeof data === 'object' ? data : {};
        if (!type) return;
        if (type === 'hit') bump(cur.hits, lbl(data.by));
        else if (type === 'death') cur.death = lbl(data.by);
        else {
          bump(cur.ev, type);
          const n = +data.n;
          if (isFinite(n) && data.n !== null && data.n !== '') cur.mx[type] = Math.max(cur.mx[type] || 0, r1(n));
          if (typeof data.kind === 'string') bump(cur.kinds[type] || (cur.kinds[type] = {}), lbl(data.kind));
        }
      }),
      fightEnd: safe((o) => {
        o = o && typeof o === 'object' ? o : {};
        if (!cur && Date.now() - S.lastEnd < 1000) return; // same result reported twice
        const c = cur || newFight(), sm = {};
        cur = null; S.fighting = false; S.idle = true; S.lastEnd = Date.now();
        if (raf) { cancelAnimationFrame(raf); raf = 0; }
        Object.keys(o.summary && typeof o.summary === 'object' ? o.summary : {}).slice(0, 12).forEach((k) => {
          const v = o.summary[k];
          if (typeof v === 'number' && isFinite(v)) sm[str(k, 20)] = Math.round(v * 100) / 100;
          else if (typeof v === 'string') sm[str(k, 20)] = str(v, 20);
        });
        const secs = typeof o.seconds === 'number' && isFinite(o.seconds) ? o.seconds : (Date.now() - c.t0) / 1000;
        const runs = loadRuns();
        runs.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), at: Date.now(), build: S.build, mode: MODE,
          result: str(o.result, 10) || 'lose', seconds: r1(secs), cause: str(o.cause || c.death, 60), death: c.death,
          hits: c.hits, ev: c.ev, mx: c.mx, kinds: c.kinds, summary: sm, fps: fps(), reported: false });
        saveRuns(runs);
        S.btn = true;
        const key = 'auto:' + S.slug + ':' + S.build;
        if (!REC && (FORCE || (S.num > 0 && !MODE)) && !lsGet(key)) {
          clearTimeout(S.auto);
          S.auto = setTimeout(safe(() => { S.auto = 0; if (S.fighting || S.card) return; lsSet(key, '1'); openCard(true); }), AUTO_MS);
        }
        render();
      }),
      // free-form message without any login (used by the hub's "한마디 보내기"); resolves true when the relay accepted it
      talk: (text, from) => {
        try {
          const m = String(text == null ? '' : text).trim().slice(0, 1000);
          if (!m) return Promise.resolve(false);
          return post(JSON.stringify({ k: 'talk', v: 1, from: str(from, 40) || 'hub', m, ua: shortUA(), at: new Date().toISOString() }));
        } catch (e) { return Promise.resolve(false); }
      }
    };
    window.Playtest = API;
    window.__playtest = {
      runs: safe(() => loadRuns()),
      lastIssueUrl: safe(() => S.lastUrl),
      issueUrl: safe(issueUrl),
      copyText: safe(copyText),
      relayBody: safe(relayBody),
      lastRelay: safe(() => S.lastRelay || ''),
      poll: () => poll(),
      open: () => openCard(false),
      close: () => closeCard(),
      state: safe(() => ({ slug: S.slug, title: S.title, build: S.build, idle: S.idle, fighting: S.fighting, latest: S.latest, mode: MODE, rec: REC,
        mounted: S.mounted, badge: S.mounted && !E.badge.hidden ? E.badge.textContent : '', pill: S.mounted && !E.pill.hidden,
        button: S.mounted && !E.open.hidden, card: S.card, autoOpened: S.autoOpened, autoPending: !!S.auto, status: S.status,
        draft: JSON.parse(JSON.stringify(draft())), fps: fps() }))
    };
  } catch (e) { /* the kit must never break a game */ }
})();
