// 무기 혼과 합일을 보여 주는 것: 장비 창 무기 칸 구석의 둥근 자리와 고를 목록, 들판 위쪽과 이동 창의 별, 도감의 '합일' 장, 처음 터뜨린 합일의 큰 이름이에요.
// 셈은 soul.js, 들판은 soul_run.js에 있어요. 클래스는 sl-로 시작해요.
// screen.js가 SOUL_CSS와 SOUL_HTML을 자기 것에 끼워 넣고, makeSoulUi가 돌려준 draw를 1초에 네 번, map을 이동 창을 그릴 때, update를 매 프레임, mix를 합일을 처음 터뜨릴 때 불러요.
import { S, save, view, arena, PER, STAGE_N, fmtNum, clamp, smooth } from './core.js';
import { stageNow, uniqName, power, putSoul, GRADE } from './data.js';
import { UNIQ } from './uniq.js';
import { SOUL, MIX, ELEM, FUSE, signOf, elemOf, mixOf, mixHas, mixCount, mixK, gemStar, gemNext, wornUniq, soulNow, soulSay, soulK, soulUp, askOf } from './soul.js';
import { pic } from './pics.js';
import { make, put, putH, tog, anim, cut, GOLD, GLOW } from './ui_kit.js';

const PIPS = `<span class="sl-p">${'<i></i>'.repeat(SOUL.steps.length)}</span>`, countOf = (i) => { const g = S.uq[i] > 0 && gemNext(i); return g ? `${g.n}/${g.to}` : ''; };

export const SOUL_CSS = `
.sl-k svg,.sl-g svg{display:block;width:100%;height:100%}
.sl-g{flex:none;display:block;filter:drop-shadow(0 0 1px #000) drop-shadow(0 1px 1px #000)}
.sl-p{flex:none;display:inline-flex;gap:3px}
.sl-p i{flex:none;width:6px;height:6px;transform:rotate(45deg);background:rgba(20,14,9,.9);box-shadow:0 0 0 1px rgba(255,214,130,.5)}
.sl-p i.on{background:#ffd24a;box-shadow:0 0 0 1px #5a3a08,0 0 5px rgba(255,186,60,.9)}
.sl-q{flex:none;font:700 17px/1 var(--fh);color:#ffd54a;text-shadow:0 0 3px #000,0 1px 1px #000,0 0 8px rgba(255,190,60,.9)}
.sl-q[hidden]{display:none}
/* 들판: 사냥터 이름 아래 줄의 왼쪽 끝에 그 스테이지의 고유 무기 */
.rz-c .sl-c{flex:none;display:flex;align-items:center;gap:4px;height:28px}
.sl-c[hidden]{display:none}
.sl-c .sl-k{flex:none;width:25px;height:25px}
.sl-c.nil .sl-k svg{filter:brightness(0) drop-shadow(0 0 1px rgba(255,224,138,.9))}
.sl-c>span{display:grid;justify-items:center;gap:4px}
.sl-c b{font:700 11.5px/1 var(--fb);color:#ffe9b4;text-shadow:0 0 2px #000,0 1px 2px #000;font-variant-numeric:tabular-nums}
.sl-c .sl-p{gap:2.5px}.sl-c .sl-p i{width:4.5px;height:4.5px}
.sl-c.nil>span{display:none}
.sl-c.hit .sl-k{animation:rz-hit .7s ease-out}
/* 장비 창: 무기 칸 왼쪽 아래의 둥근 자리 */
.h-six>.h-sl[data-s=sword]{grid-area:1/1}
.h-bag .sl-b{grid-area:1/1;align-self:end;justify-self:start;position:relative;z-index:3;width:46px;height:46px;--ec:#8a7c66}
.sl-b::before{content:"";position:absolute;left:4px;bottom:4px;width:37px;height:37px;border-radius:50%;background:radial-gradient(circle at 50% 40%,color-mix(in srgb,var(--ec) 48%,#14100d),#0b0908 76%);box-shadow:0 0 0 2px var(--ec),0 0 0 3.5px #120c07,0 0 9px 1px color-mix(in srgb,var(--ec) 65%,transparent)}
.sl-b.nil::before{box-shadow:0 0 0 2px #6d6455,0 0 0 3.5px #120c07,inset 0 3px 7px #000}
.sl-b .sl-k{position:absolute;left:9px;bottom:9px;width:27px;height:27px}
.sl-b.nil .sl-k{opacity:0}
.sl-b .sl-g{position:absolute;right:0;bottom:1px;width:16px;height:16px}
.sl-b .sl-q{position:absolute;right:0;top:1px}
.h-sl[data-s=sword] u{bottom:51px}.h-sl[data-s=sword] .h-gm{bottom:53px}
/* 고르는 목록 */
.h-bag.sl>.h-pwr,.h-bag.sl>.h-sub,.h-bag.sl>.h-scroll:not(.sl-pan){display:none}
.h-bag:not(.sl)>.sl-pan{display:none}
.sl-pan{min-height:min(470px,60vh)}
.sl-hd{position:sticky;z-index:2;top:0;display:flex;align-items:center;gap:8px;margin-bottom:5px;padding:2px 2px 6px;background:#1d1813;font-size:15px;color:rgba(244,239,226,.8)}
.sl-hd b{flex:none;font-size:19px;color:#f3d48a}
.sl-hd .sl-g{width:20px;height:20px}
.sl-hd span{min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.sl-hd .sl-x{flex:none;margin-left:auto;height:40px;padding:0 17px;font:700 16px/1 var(--fh);clip-path:${cut(6)};background:${GOLD};color:#2a1c0d}
.sl-l{display:grid;gap:6px;padding-bottom:8px}
.sl-r{position:relative;display:flex;align-items:center;gap:9px;width:100%;min-height:64px;padding:5px 9px 6px 7px;text-align:left;border:2px solid #7d5b26;background:#1b140d;box-shadow:0 0 0 1px #120c07,inset 0 2px 6px rgba(0,0,0,.5);color:#f4efe2;touch-action:pan-y}
.sl-r[hidden]{display:none}
.sl-r.on{border-color:#ffe08a;box-shadow:0 0 0 1px #120c07,0 0 11px rgba(255,205,100,.5),inset 0 0 18px rgba(255,205,100,.16)}
.sl-r>.sl-k{flex:none;width:46px;height:46px;padding:3px;background:radial-gradient(circle,color-mix(in srgb,var(--uc) 46%,#15110d),#15110d 80%);box-shadow:inset 0 0 0 1.5px var(--gc)}
.sl-t{flex:1;min-width:0}
.sl-n{display:flex;align-items:center;gap:8px;white-space:nowrap}
.sl-n b{font:700 16.5px/1.35 var(--fb);color:var(--uc)}
.sl-n u{font-size:12.5px;text-decoration:none;color:rgba(244,239,226,.72);font-variant-numeric:tabular-nums}
.sl-t em{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;font-size:13px;line-height:1.32;color:#c9e6a8;word-break:keep-all}
.sl-e{flex:none;display:grid;justify-items:center;gap:5px;width:54px;font:700 13px/1.1 var(--fb);text-align:center}
.sl-e .sl-g{width:24px;height:24px}
.sl-e .sl-q{font-size:21px;line-height:16px}
.sl-e s{text-decoration:none;color:#ffe08a}
.sl-e s[hidden]{display:none}
/* 이동 창 */
.h-c1>.sl-u{display:flex;align-items:center;gap:6px}
.sl-u .h-cu{min-width:0;overflow:hidden;text-overflow:ellipsis}
.sl-u .sl-g{width:15px;height:15px}
.sl-u>b{font:700 12px/1 var(--fb);color:rgba(244,239,226,.78);font-variant-numeric:tabular-nums}
.sl-u .sl-p[hidden],.sl-u>b[hidden]{display:none}
.sl-u .sl-p{gap:2.5px}.sl-u .sl-p i{width:5px;height:5px}
/* 도감의 합일 */
.sl-tb{flex:none;display:grid;grid-template-columns:1fr 1fr;gap:6px;padding:0 0 9px}
.sl-tb .h-b{height:38px;font:700 15.5px/1 var(--fh);color:rgba(244,239,226,.62);background:rgba(0,0,0,.36);box-shadow:inset 0 0 0 1px rgba(227,181,92,.35)}
.sl-tb .h-b.on{color:#2a1c0d;background:${GOLD}}
.sl-tb span{margin-left:6px;font-variant-numeric:tabular-nums}
.h-book.sl>.bk-sum,.h-book.sl>.bk-tabs,.h-book.sl>.h-scroll:not(.sl-mix){display:none}
.h-book:not(.sl)>.sl-mix{display:none}
.sl-sum{padding:0 3px 8px;font-size:14px;line-height:1.35;color:#c9e6a8}
.sl-ms{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;padding-bottom:8px}
.sl-o{position:relative;display:grid;justify-items:center;align-content:center;gap:5px;height:70px;padding:3px 2px;border:1.5px solid #4f4128;background:rgba(12,9,6,.72);--fc:#8d8371}
.sl-o p{display:flex;align-items:center;gap:7px}
.sl-o .sl-g{width:24px;height:24px}
.sl-o .sl-g.no{opacity:.34;filter:grayscale(.8)}
.sl-o b{font:700 14.5px/1.15 var(--fh);color:rgba(244,239,226,.42);white-space:nowrap}
.sl-o.has{border-color:color-mix(in srgb,var(--fc) 72%,#3a2a14);background:radial-gradient(circle at 50% 30%,color-mix(in srgb,var(--fc) 34%,#15110d),#100c08 82%)}
.sl-o.has b{color:var(--fc);text-shadow:0 1px 2px #000}
.sl-o.now{border-color:#ffe08a;box-shadow:0 0 9px rgba(255,205,100,.55)}
/* 처음 터뜨린 합일 */
.sl-m{position:absolute;z-index:6;inset:0;overflow:hidden;pointer-events:none;--fc:#ffe9a8}
.sl-m[hidden],.h-root:not([data-m=field]) .sl-m{display:none}
.sl-m>*{position:absolute;left:0;top:0;will-change:transform}
.sl-m .sl-w{width:320px;height:320px;margin:-160px 0 0 -160px;background:radial-gradient(circle,color-mix(in srgb,var(--fc) 62%,transparent),color-mix(in srgb,var(--fc) 20%,transparent) 44%,transparent 70%)}
.sl-m .sl-g{width:72px;height:72px;margin:-36px 0 0 -36px;filter:drop-shadow(0 0 9px rgba(0,0,0,.9)) drop-shadow(0 2px 3px #000)}
.sl-m p{left:0;right:0;padding:0 14px;text-align:center}
.sl-m p b{display:block;font:700 clamp(44px,15vw,68px)/1.15 var(--fh);color:var(--fc);text-shadow:0 2px 3px #000,0 0 3px #000,0 0 22px color-mix(in srgb,var(--fc) 80%,transparent)}
.sl-m p em{display:inline-block;margin-top:5px;padding:4px 14px 5px;font:700 16px/1.35 var(--fb);color:#fff;background:rgba(14,10,7,.72)}
@media (max-height:700px){.sl-o{height:62px}.h-bag .sl-b{width:43px;height:43px}.sl-b::before{width:34px;height:34px}.sl-b .sl-k{width:24px;height:24px}.h-sl[data-s=sword] u{bottom:45px;left:10px}.h-sl[data-s=sword] .h-gm{bottom:47px}}
@media (max-height:480px){.sl-pan{min-height:0}.h-bag .sl-b{width:26px;height:26px}.sl-b::before{left:2px;bottom:2px;width:22px;height:22px}.sl-b .sl-k{left:5px;bottom:5px;width:16px;height:16px}.sl-b .sl-g{width:10px;height:10px}.sl-b .sl-q{font-size:11px}.h-sl[data-s=sword] u{left:auto;right:6px;bottom:24px}.h-sl[data-s=sword] .h-gm{left:auto;right:20px;bottom:25px}}
@media (max-width:380px){.sl-c b{font-size:11px}.sl-e{width:48px}.sl-t em{-webkit-line-clamp:3}}
`;
export const SOUL_HTML = '<div class="sl-m" hidden><i class="sl-w"></i><i class="sl-g"></i><i class="sl-g"></i><p><b></b><em></em></p></div>';

export function makeSoulUi(U, sheets) {
  const { ctx, q, qa, press, play } = U, pips = (e) => qa('.sl-p i', e), lit = (list, n) => list.forEach((o, k) => tog(o, 'on', k < n)), hide = (e, v) => { if (e.hidden !== v) e.hidden = v; };
  const face = (e, i) => putH(e, pic('sword', 0, S.way, i)), sign = (e, i) => putH(e, signOf(i));

  // ───────── 들판: 지금 스테이지의 고유 무기 ─────────
  const chip = make('div', 'sl-c', `<i class="sl-k"></i><span>${PIPS}<b></b></span><em class="sl-q" hidden>?</em>`), ck = q('.sl-k', chip), cp = pips(chip), cb = q('b', chip), cq = q('.sl-q', chip); q('.rz-c').prepend(chip); let was = '';
  function drawField() {
    const on = SOUL.on && !!S.way && !arena.on; hide(chip, !on); if (!on) return; const i = stageNow().i, s = gemStar(i), key = `${i}|${S.uq[i] > 0 ? S.us[i] + 1 : 0}`; face(ck, i); tog(chip, 'nil', !(S.uq[i] > 0)); lit(cp, s); put(cb, countOf(i)); hide(cb, !countOf(i)); hide(cq, !askOf(i));
    if (was && was !== key && was.split('|')[0] === String(i)) { tog(chip, 'hit', false); setTimeout(() => tog(chip, 'hit', true), 30); } was = key;
  }

  // ───────── 장비 창: 둥근 자리와 목록 ─────────
  const bag = sheets.bag, cell = make('button', 'h-b sl-b nil', '<i class="sl-k"></i><i class="sl-g"></i><em class="sl-q" hidden>?</em>'), sk = q('.sl-k', cell), sg = q('.sl-g', cell), sq = q('.sl-q', cell); cell.type = 'button'; cell.setAttribute('aria-label', '무기 혼'); q('.h-six', bag).append(cell); cell.hidden = !SOUL.on;
  const pan = make('div', 'h-scroll sl-pan', '<div class="sl-hd"><b>무기 혼</b><i class="sl-g"></i><span></span><button class="h-b sl-x" type="button">뒤로</button></div><div class="sl-l"></div>'), list = q('.sl-l', pan), hg = q('.sl-hd .sl-g', pan), hn = q('.sl-hd span', pan), rows = []; bag.append(pan); let order = [], panKey = '';
  const owned = () => { const L = []; for (let i = 0; i < STAGE_N; i++) if (S.uq[i] > 0) L.push(i); return L; };
  function rowAt(n) {
    while (rows.length <= n) { const e = make('button', 'h-b sl-r', `<i class="sl-k"></i><span class="sl-t"><span class="sl-n"><b></b>${PIPS}<u></u></span><em></em></span><span class="sl-e"><i class="sl-g"></i><s></s><em class="sl-q" hidden>?</em></span>`), o = { e, i: -1, k: q('.sl-k', e), n: q('b', e), c: q('u', e), t: q('.sl-t em', e), g: q('.sl-g', e), s: q('s', e), q: q('.sl-q', e), p: pips(e) }; e.type = 'button'; press(e, () => pickIt(o.i)); list.append(e); rows.push(o); } return rows[n];
  }
  function pickIt(i) { // 누르면 바로 얹고 목록을 닫아요
    if (!(S.uq[i] > 0)) return; tog(bag, 'sl', false); if (i === S.soul) return; const old = power(); putSoul(i); save(); const up = power() - old; play('level', { gain: 0.5 }); U.field('forged'); U.log('혼 장착', uniqName(i), UNIQ[i].c, `전투력 ${up < 0 ? '-' : '+'}${fmtNum(Math.abs(up))}`); U.refresh(); drawBag(); anim(cell, [{ transform: 'scale(1)' }, { transform: 'scale(1.45)', filter: 'brightness(2)', offset: 0.35 }, { transform: 'none', filter: 'none' }], 420); anim(q('.h-pwr b', bag), GLOW, 520);
  }
  press(cell, () => {
    const L = owned(); if (!L.length) { U.poor(cell, '고유 무기가 없습니다'); return; } const now = soulNow(), z = stageNow().zone, v = (i) => (i === now ? 1e6 : 0) + (askOf(i) ? 100 : 0) + soulK(i) * soulUp(i, z); order = L.sort((a, b) => v(b) - v(a)); panKey = ''; tog(bag, 'sl', true); drawBag(); pan.scrollTop = 0;
  });
  press(q('.sl-x', pan), () => tog(bag, 'sl', false));
  function drawBag() {
    if (!SOUL.on) return; const now = soulNow(), a = wornUniq(), z = stageNow().zone; tog(cell, 'nil', now < 0); hide(sg, now < 0); if (now >= 0) { face(sk, now); sign(sg, elemOf(now)); cell.style.setProperty('--ec', ELEM[elemOf(now)].c); }
    const key = `${now}|${a}|${z}|${S.fu}|${S.way}|${S.us.reduce((n, v, i) => n + v * (i + 1), 0)}|${S.uq.reduce((n, v, i) => n + v * (i + 1), 0)}`; if (key + (bag._sl ? 1 : 0) === panKey) return; panKey = key + (bag._sl ? 1 : 0);
    const L = owned(), cur = now >= 0 && a >= 0 ? mixOf(elemOf(a), elemOf(now)) : -1; hide(sq, !((cur < 0 || mixHas(cur)) && L.some((i) => askOf(i)))); // 지금 것 말고 아직 못 본 합일을 낼 것이 있어요
    if (!bag._sl) return; hide(hg, a < 0); if (a >= 0) sign(hg, elemOf(a)); put(hn, a >= 0 ? uniqName(a) : ''); for (const i of L) if (!order.includes(i)) order.push(i);
    order.forEach((i, n) => {
      const o = rowAt(n), u = UNIQ[i], p = a >= 0 ? mixOf(elemOf(a), elemOf(i)) : -1, ask = askOf(i); o.i = i; hide(o.e, false); tog(o.e, 'on', i === now); face(o.k, i); o.e.style.setProperty('--uc', u.c); o.e.style.setProperty('--gc', GRADE[S.uq[i]].color); put(o.n, uniqName(i)); lit(o.p, gemStar(i)); put(o.c, countOf(i)); put(o.t, soulSay(i, z)); sign(o.g, elemOf(i));
      hide(o.q, !ask); const say = ask ? '' : p >= 0 && MIX.on ? FUSE[p].n : i === a ? '착용 중' : ''; hide(o.s, !say); put(o.s, say); o.s.style.color = p >= 0 ? FUSE[p].c : '';
    }); for (let n = order.length; n < rows.length; n++) hide(rows[n].e, true);
  }

  // ───────── 이동 창: 고유 무기의 이름 옆에 기운, 별, 다음 별까지 ─────────
  const maps = qa('.h-cell', sheets.map).map((e) => { const cu = q('.h-cu', e), w = make('span', 'sl-u'); cu.replaceWith(w); w.append(cu); const g = make('i', 'sl-g'), b = make('b', ''), ask = make('em', 'sl-q', '?'); w.insertAdjacentHTML('beforeend', PIPS); w.prepend(g); w.append(b, ask); return { g, b, ask, pe: q('.sl-p', w), p: pips(w) }; });
  function map(z) { if (!SOUL.on) { for (const o of maps) for (const e of [o.g, o.b, o.ask, o.pe]) hide(e, true); return; } maps.forEach((o, n) => { const i = z * PER + n, has = S.uq[i] > 0; sign(o.g, elemOf(i)); hide(o.pe, !has); lit(o.p, gemStar(i)); put(o.b, countOf(i)); hide(o.b, !countOf(i)); hide(o.ask, !askOf(i)); }); }

  // ───────── 도감의 합일 ─────────
  const book = sheets.book, tb = make('div', 'sl-tb', '<button class="h-b on" type="button">수집</button><button class="h-b" type="button">합일<span></span></button>'), [t1, t2] = qa('button', tb), tn = q('span', t2), mixE = make('div', 'h-scroll sl-mix', `<p class="sl-sum"></p><div class="sl-ms">${FUSE.map((f) => `<div class="sl-o" style="--fc:${f.c}"><p><i class="sl-g">${signOf(f.a)}</i><i class="sl-g">${signOf(f.b)}</i></p><b></b></div>`).join('')}</div>`), ms = qa('.sl-o', mixE).map((e) => ({ e, n: q('b', e), g: qa('.sl-g', e) })), sum = q('.sl-sum', mixE);
  q('.bk-sum', book).before(tb); book.append(mixE); tb.hidden = !(SOUL.on && MIX.on); if (tb.hidden) tb.style.display = 'none';
  const page = (v) => { tog(book, 'sl', v); tog(t1, 'on', !v); tog(t2, 'on', v); drawBook(); }; press(t1, () => page(false)); press(t2, () => { page(true); mixE.scrollTop = 0; });
  function drawBook() {
    put(tn, `${mixCount()}/${FUSE.length}`); if (!book._sl) return; put(sum, `공격력, 체력 +${Math.round(mixK() * 100)}%`); const have = new Set(owned().map(elemOf)), a = wornUniq(), b = soulNow(), now = a >= 0 && b >= 0 ? mixOf(elemOf(a), elemOf(b)) : -1;
    ms.forEach((o, p) => { const f = FUSE[p], has = mixHas(p); tog(o.e, 'has', has); tog(o.e, 'now', p === now); put(o.n, has ? f.n : '???'); tog(o.g[0], 'no', !has && !have.has(f.a)); tog(o.g[1], 'no', !has && !have.has(f.b)); });
  }

  // ───────── 처음 터뜨린 합일: 두 기운이 부딪치고 이름이 떠요 ─────────
  const m = { e: q('.sl-m'), w: q('.sl-m .sl-w'), g: qa('.sl-m .sl-g'), t: q('.sl-m p'), b: q('.sl-m p b'), s: q('.sl-m p em') }, MS = 2.9, line = []; let now = -1, t = 0;
  function mix(p) { save(); line.push(p); U.log('합일 발견', FUSE[p].n, FUSE[p].c, `${mixCount()}/${FUSE.length}`); play('link', { gain: 0.9, rate: 1.5 }); }
  const stop = () => { if (now >= 0) { now = -1; m.e.hidden = true; } };
  function update(r) {
    if (now < 0) { if (!line.length || view.rest || U.root._cl || (ctx.ui && ctx.ui.anyOpen)) return; now = line.shift(); t = 0; const f = FUSE[now]; m.e.style.setProperty('--fc', f.c); sign(m.g[0], f.a); sign(m.g[1], f.b); put(m.b, f.n); put(m.s, `공격력, 체력 +${Math.round(MIX.gain * 100)}%`); m.e.hidden = false; }
    t += r; if (t > MS) { stop(); return; }
    const w = view.w, h = view.h, side = w > h || w > 900 ? Math.min(430, w * 0.52) : 0, x = (w - side) / 2, y = h * 0.3, k = smooth(0, 0.3, t), pop = t < 0.3 ? 0 : Math.exp(-(t - 0.3) * 5), bye = clamp((MS - t) / 0.35, 0, 1), gap = 150 * (1 - k) + 40 * k - pop * 12;
    m.g.forEach((e, i) => { e.style.transform = `translate(${(x + (i ? gap : -gap)).toFixed(1)}px,${y.toFixed(1)}px) scale(${(1 + pop * 0.5).toFixed(3)})`; e.style.opacity = (clamp(t * 8, 0, 1) * bye).toFixed(2); });
    m.w.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${(0.5 + k * 0.5 + pop * 0.8).toFixed(3)})`; m.w.style.opacity = (k * bye).toFixed(2);
    const n = clamp((t - 0.3) / 0.16, 0, 1); m.t.style.transform = `translateY(${(y + 38).toFixed(0)}px) scale(${(1.6 - 0.6 * n).toFixed(3)})`; m.t.style.right = `${side}px`; m.t.style.opacity = (n * bye).toFixed(2);
  }

  function draw() {
    drawField(); if (bag._on) drawBag(); else if (bag._sl) tog(bag, 'sl', false); if (book._on) drawBook(); else if (book._sl) page(false); // 창을 닫으면 첫 장으로 돌아가요
  }
  return { draw, map, mix, update, hide: stop, get on() { return now >= 0 || line.length > 0; } };
}
