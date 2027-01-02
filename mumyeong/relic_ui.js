// 지역 보물과 불타는 사냥터를 보여 주는 것. 들판 위쪽의 금빛 줄과 그림자, 보물이 나오는 순간, '착용' 카드, 장비 창의 일곱째 칸과 목록, 이동 창의 그림과 불타는 사냥터 줄이에요.
// 아직 없는 보물은 이름 없이 어두운 그림자로만 보여요. 셈은 relic.js, 들판은 relic_run.js에 있어요. 클래스는 rz-로 시작해요.
// screen.js가 RELIC_CSS와 RELIC_HTML을 자기 것에 끼워 넣고, makeRelicUi가 돌려준 draw를 1초에 네 번, map을 이동 창을 그릴 때, update를 매 프레임, got을 보물이 나올 때 불러요.
import { S, save, view, toScreen, arena, PER, fmtNum, clamp, smooth } from './core.js';
import { ZONES, STAGES, stageNow, stageLock, power } from './data.js';
import { RELIC, TREASURE, relicSay, relicSum, chaseK, burning, burnOn, burnLeft } from './relic.js';
import { relicPic } from './relic_art.js';
import { make, put, putH, tog, setX, anim, cut, ring, GOLD, svg, POP, GLOW } from './ui_kit.js';

const TOP = TREASURE.top, PIPS = `<span class="rz-p">${'<i></i>'.repeat(TOP)}</span>`;
const fire = (a, b) => `<path d="M12.600 1.800Q19.600 7.600 19.600 14.200A7.600 7.600 0 0 1 4.400 14.200Q4.400 10 8.600 6.400Q8.500 10.400 10.900 11.600Q13.800 7.400 12.600 1.800Z" fill="${a}"/><path d="M12.200 12.200Q15.600 14.600 14.800 17.400A3.200 3.200 0 0 1 8.900 17.200Q8.700 14.800 12.200 12.200Z" fill="${b}"/>`;
const FIRE = svg(fire('#ff7a2a', '#fff0b0')), FIRE_URL = `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">${fire('#ff7a2a', '#fff0b0')}</svg>`)}")`;

export const RELIC_CSS = `
.rz-k svg{display:block;width:100%;height:100%}
.rz-k.nil svg{filter:brightness(0) drop-shadow(0 0 1px rgba(255,224,138,.9))}
.rz-p{display:inline-flex;gap:2px}
.rz-p i{flex:none;width:6px;height:6px;border-radius:50%;background:rgba(255,246,224,.2);box-shadow:0 0 0 1px rgba(0,0,0,.6)}
.rz-p i.on{background:#ffd24a;box-shadow:0 0 0 1px rgba(0,0,0,.6),0 0 4px rgba(255,186,60,.8)}
/* 들판: 사냥터 이름 바로 아래의 가는 금빛 줄. 끝에 그 지역의 보물이 그림자로 있어요 */
.rz-c{position:absolute;z-index:3;left:calc(var(--sl) + 142px);right:calc(var(--sr) + 100px);top:calc(var(--st) + 70px);display:flex;justify-content:center;align-items:center;gap:5px;height:28px;pointer-events:none}
.rz-c[hidden],.h-root:not([data-m=field]) .rz-c,.h-root.boss .rz-c{display:none}
.rz-c s{position:relative;flex:0 1 84px;height:5px;background:rgba(0,0,0,.6);box-shadow:0 0 0 1px rgba(214,170,92,.5);text-decoration:none}
.rz-c s>i{position:absolute;inset:0;background:linear-gradient(180deg,#fff0b4,#f0b93c);transform-origin:0 50%;transform:scaleX(0)}
.rz-c.full s{box-shadow:0 0 0 1px #ffe08a,0 0 7px rgba(255,205,100,.7)}
.rz-c .rz-p{position:absolute;left:0;top:8px;width:100%;justify-content:center;gap:3px}
.rz-c .rz-p[hidden]{display:none}
.rz-c .rz-p i{width:5px;height:5px}
.rz-c .rz-k{flex:none;width:26px;height:26px}
.rz-c.hit .rz-k{animation:rz-hit .7s ease-out}
@keyframes rz-hit{40%{transform:scale(1.5)}}
@media (max-width:380px){.rz-c{left:calc(var(--sl) + 134px);right:calc(var(--sr) + 92px)}}
@media (orientation:landscape),(min-width:901px){.rz-c{left:calc(var(--sl) + 168px);right:auto;width:190px}}
/* 보물이 나오는 순간: 기둥을 타고 내려와 커지고, 이름과 효과가 떠요 */
.rz-m{position:absolute;z-index:6;inset:0;overflow:hidden;pointer-events:none}
.rz-m[hidden],.h-root:not([data-m=field]) .rz-m{display:none}
.rz-m:not([hidden])~.h-bot :is(.h-logs,.h-fit){visibility:hidden} /* 이름과 효과가 뜬 동안 그 밑의 글은 비켜 줘요 */
.rz-m>*{position:absolute;left:0;top:0;will-change:transform}
.rz-m .rz-g{width:260px;height:260px;margin:-130px 0 0 -130px;background:radial-gradient(circle,rgba(255,224,138,.5),rgba(255,190,80,.16) 46%,rgba(255,190,80,0) 70%)}
.rz-m .rz-k{width:120px;height:120px;margin:-60px 0 0 -60px;filter:drop-shadow(0 0 10px rgba(255,214,110,.9)) drop-shadow(0 2px 3px #000)}
.rz-m p{left:0;right:0;padding:0 18px;text-align:center}
.rz-m p b{display:block;font:700 clamp(32px,10vw,44px)/1.2 var(--fh);color:#ffe9a8;text-shadow:0 2px 3px #000,0 0 3px #000,0 0 18px rgba(255,180,60,.9)}
.rz-m p em{display:inline-block;margin-top:5px;padding:4px 14px 5px;font:700 16px/1.35 var(--fb);color:#fff;background:rgba(14,10,7,.72);word-break:keep-all}
/* '착용' 카드. 더 좋은 장비 카드와 같은 모양이에요 */
.rz-card{--gc:#ffd35a}
.rz-card::after{clip-path:${ring(8, 2, 4)};background:var(--gc)}
.rz-card .rz-k{flex:none;width:44px;height:44px}
.rz-card .h-rt b{color:var(--gc)}
.rz-card .h-rt em{color:#9be27f;white-space:normal;line-height:1.25;max-height:2.5em}
.rz-card .h-go{background:${GOLD};color:#2a1c0d}
.rz-card:not([hidden])+.h-fit{display:none}
@media (max-height:700px){.h-vo.on~.rz-card{display:none}}
/* 장비 창의 일곱째 칸과 목록 */
.h-bag .rz-s{position:relative;grid-column:1/-1;display:flex;align-items:center;gap:11px;height:66px;padding:5px 12px;text-align:left;isolation:isolate;--gc:#6d6455;color:var(--pap)}
.rz-s::before,.rz-s::after{content:"";position:absolute;inset:0;z-index:-1;clip-path:${cut(5)}}
.rz-s::before{background:linear-gradient(150deg,#0c0a09,#2b2724 70%,#3a3531)}
.rz-s::after{z-index:1;clip-path:${ring(5, 1.5, 4.5)};background:var(--gc);pointer-events:none}
.rz-s .rz-k{flex:none;width:46px;height:46px}
.rz-st{flex:1;min-width:0}
.rz-st b{display:block;font:700 16.5px/1.3 var(--fh);color:var(--gc)}
.rz-st em{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;word-break:keep-all;font-size:12.5px;line-height:1.25;color:rgba(241,230,205,.8)}
.rz-s .rz-p{flex:none}
.h-bag.rz>.h-pwr,.h-bag.rz>.h-sub,.h-bag.rz>.h-scroll:not(.rz-pan){display:none}
.h-bag:not(.rz)>.rz-pan{display:none}
.rz-pan{min-height:min(470px,60vh)}
.rz-hd{position:sticky;z-index:2;top:0;padding:2px 2px 6px;background:#1d1813;display:flex;align-items:center;gap:10px;margin-bottom:5px;font-size:15px;color:rgba(244,239,226,.8)}
.rz-hd b{font-size:19px;color:#f3d48a}
.rz-hd .rz-x{margin-left:auto;height:40px;padding:0 17px;font:700 16px/1 var(--fh);clip-path:${cut(6)};background:${GOLD};color:#2a1c0d}
.rz-l{display:grid;gap:6px;padding-bottom:8px}
.rz-r{position:relative;display:flex;align-items:center;gap:10px;width:100%;min-height:62px;padding:5px 9px 6px;text-align:left;border:2px solid #7d5b26;background:#1b140d;box-shadow:0 0 0 1px #120c07,inset 0 2px 6px rgba(0,0,0,.5);color:#f4efe2;touch-action:pan-y}
.rz-r.on{border-color:#ffe08a;box-shadow:0 0 0 1px #120c07,0 0 11px rgba(255,205,100,.5),inset 0 0 18px rgba(255,205,100,.16)}
.rz-r .rz-k{flex:none;width:48px;height:48px;padding:3px;background:radial-gradient(circle,rgba(255,224,138,.34),rgba(255,224,138,0) 70%)}
.rz-r>.st-b{position:absolute;left:0;right:0;bottom:0}
.rz-r .rz-t{flex:1;min-width:0}
.rz-n{display:flex;align-items:baseline;gap:7px}
.rz-t u{flex:none;font-size:13px;text-decoration:none;color:rgba(244,239,226,.64)}
.rz-t b{font:700 16.5px/1.35 var(--fb);color:#ffd976}
.rz-t em{display:block;font-size:13.5px;line-height:1.35;color:#c9e6a8;word-break:keep-all}
.rz-r .rz-e{flex:none;display:grid;justify-items:end;gap:6px;min-width:52px;font-size:13px}
.rz-e b{font:700 13px/1.2 var(--fb);color:#ffe08a}
/* 이동 창: 지역 탭의 작은 그림, 불타는 사냥터 */
.h-zt .rz-k{position:absolute;right:1px;bottom:1px;width:19px;height:19px}
.h-zt small{padding-right:11px}
.rz-hot{flex:none;display:flex;align-items:center;gap:5px;margin:0 0 3px;padding:5px 9px 5px 6px;background:linear-gradient(90deg,rgba(190,60,20,.5),rgba(190,60,20,.14));box-shadow:inset 0 0 0 1px rgba(255,150,70,.45)}
.rz-hot[hidden]{display:none}
.rz-hot>i{flex:none;width:20px;height:22px}
.rz-hot button{flex:0 1 auto;min-width:0;height:36px;padding:0 9px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font:700 14.5px/1 var(--fb);color:#ffe3c0;background:rgba(20,10,5,.62);box-shadow:inset 0 0 0 1px rgba(255,150,70,.6)}
.rz-hot button.on{color:#2a1c0d;background:${GOLD}}
.rz-hot span{flex:none;margin-left:auto;font-size:14px;color:#ffd7b0;font-variant-numeric:tabular-nums}
.h-cell.burn{border-color:#c25a26;background:linear-gradient(90deg,rgba(150,48,14,.55),rgba(20,15,10,.7) 60%)}
.h-cell.burn.on{border-color:#ffe08a}
.h-cell.burn .h-cn1::before,.h-stg.burn b::before{content:"";flex:none;display:inline-block;width:14px;height:16px;margin-right:3px;background:${FIRE_URL} center/contain no-repeat;vertical-align:-2px}
/* 불타는 사냥터의 들판에는 불티가 올라와요 */
.rz-e0{position:absolute;z-index:0;inset:0;overflow:hidden;pointer-events:none;background:radial-gradient(120% 60% at 50% 88%,rgba(255,96,24,.24),rgba(255,96,24,0) 72%)}
.rz-e0[hidden],.h-root:not([data-m=field]) .rz-e0{display:none}
.rz-e0 i{position:absolute;bottom:22%;width:6px;height:6px;border-radius:50%;background:radial-gradient(circle,#fff6c8 0 12%,#ff8a2a 28%,rgba(255,80,20,.5) 42%,rgba(255,70,20,0) 70%);opacity:0;animation:rz-up 5s linear infinite}
@keyframes rz-up{0%{transform:translate3d(0,0,0);opacity:0}12%{opacity:.95}60%{opacity:.7}100%{transform:translate3d(26px,-56vh,0) scale(.45);opacity:0}}
@media (max-height:480px){.rz-pan{min-height:0}.h-bag .rz-s{height:48px}.rz-s .rz-k{width:38px;height:38px}.rz-hot button{height:30px}}
@media (max-width:380px){.rz-hot button{padding:0 6px;font-size:13px}.rz-hot span{font-size:13px}}
`;
const EMB = [[4, 0, 22], [13, 2.4, 15], [22, 4.3, 18], [31, 1.1, 13], [43, 3.6, 17], [55, 0.6, 14], [66, 2.9, 20], [75, 4.7, 14], [84, 1.7, 23], [93, 3.9, 16]]; // 불티의 자리(%), 늦은 시간, 크기
export const RELIC_HTML = `<div class="rz-e0" hidden>${EMB.map(([x, d, s]) => `<i style="left:${x}%;width:${s}px;height:${s}px;animation-delay:-${d}s;animation-duration:${(3.8 + (x % 7) * 0.35).toFixed(2)}s"></i>`).join('')}</div>
<div class="rz-c" hidden><s><i></i>${PIPS}</s><i class="rz-k nil"></i></div><div class="rz-m" hidden><i class="rz-g"></i><i class="rz-k"></i><p><b></b><em></em></p></div>`;

export function makeRelicUi(U, sheets, dirty) {
  const { ctx, root, q, qa, press, play } = U, pips = (e) => qa('.rz-p i', e), lit = (list, n) => list.forEach((o, k) => tog(o, 'on', k < n));
  function face(e, z) { const n = S.tz[z]; putH(e, relicPic(z)); tog(e, 'nil', n < 1); return n; } // 없는 것은 그림자
  function put1(z) { // 지녀요
    if (!(S.tz[z] > 0) || S.tw === z) return; const was = power(); S.tw = z; save(); play('level', { gain: 0.5 }); U.field('forged'); U.log('보물 착용', RELIC[z].name, '#ffd976', `전투력 +${fmtNum(Math.max(0, power() - was))}`); U.refresh();
  }

  // ───────── 들판의 줄 ─────────
  const c = { e: q('.rz-c'), bar: q('.rz-c s i'), k: q('.rz-c .rz-k'), p: q('.rz-c .rz-p') }, cp = pips(c.e), stg = q('.h-stg'), emb = q('.rz-e0'); let low = false;
  function drawField() {
    const on = TREASURE.on && !!S.way && !arena.on; if (c.e.hidden === on) c.e.hidden = !on; const T = stageNow(), hot = !arena.on && burnOn(T.i); tog(stg, 'burn', hot); const em = hot && !view.rest && !!S.way; if (emb.hidden === em) emb.hidden = !em; if (view.low && !low) { low = true; qa('i', emb).forEach((o, i) => { if (i % 2) o.remove(); }); }
    if (!on) return; const n = face(c.k, T.zone); setX(c.bar, chaseK(T.zone)); tog(c.e, 'full', n >= TOP); if (c.p.hidden !== !n) c.p.hidden = !n; lit(cp, n);
  }

  // ───────── '착용' 카드 ─────────
  const card = make('div', 'h-row rz-card h-card h-lac', '<i class="rz-k"></i><span class="h-rt"><b></b><em></em></span><button class="h-b h-no" type="button">닫기</button><button class="h-b h-go" type="button">착용</button>'); card.hidden = true; q('.h-bot').insertBefore(card, q('.h-fit')); let offer = -1, first = true;
  function ask(z) { offer = z; const on = z >= 0; if (card.hidden === !on) { if (!on) return; } else { card.hidden = !on; dirty(); } if (!on) return; face(q('.rz-k', card), z); put(q('b', card), RELIC[z].name); put(q('em', card), relicSay(z)); anim(card, [{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], 260); }
  press(q('.h-go', card), () => { const z = offer; ask(-1); put1(z); }); press(q('.h-no', card), () => ask(-1));

  // ───────── 나오는 순간 ─────────
  const m = { e: q('.rz-m'), g: q('.rz-m .rz-g'), k: q('.rz-m .rz-k'), t: q('.rz-m p'), b: q('.rz-m p b'), s: q('.rz-m p em') }, MS = 4.6, line = [], out = {}; let now = null, t = 0;
  function got(o) { save(); line.push(o); U.log(o.n > 1 ? '보물 강화' : '보물 획득', RELIC[o.z].name, '#ffd976', o.n > 1 ? `★ ${o.n}` : ''); tog(c.e, 'hit', false); setTimeout(() => tog(c.e, 'hit', true), 30); drawField(); }
  const end = () => { if (!now) return; const o = now; now = null; m.e.hidden = true; if (S.tw !== o.z && (o.n < 2 || offer === o.z)) ask(o.z); U.refresh(); };
  function hide() { if (now) { if (t > 2.6) end(); else { line.unshift(now); now = null; m.e.hidden = true; } } for (const o of line) o.p = null; } // 다른 화면으로 넘어갈 때. 덜 본 것은 들판에 돌아와서 가운데에 다시 보여 줘요
  function update(r) {
    if (!now) { if (!line.length || view.rest || (ctx.ui && ctx.ui.anyOpen)) return; now = line.shift(); t = 0; putH(m.k, relicPic(now.z)); put(m.b, now.n > 1 ? `${RELIC[now.z].name} ★ ${now.n}` : RELIC[now.z].name); put(m.s, relicSay(now.z, now.n)); m.e.hidden = false; }
    t += r; if (t > MS) { end(); return; }
    // 기둥 위에서 그 자리로 천천히(0~1.5초), 그다음 주인공 위쪽으로 가며 커져요
    const w = view.w, h = view.h, side = w > h || w > 900 ? Math.min(430, w * 0.52) : 0, hx = (w - side) / 2, hy = h * 0.33; // side: 누운 화면에서 오른쪽 명령판이 쓰는 너비
    let x = hx, y = hy; if (ctx.cam && now.p) { const a = now.p.y; now.p.y = a + 1; toScreen(now.p, ctx.cam, out); now.p.y = a; if (!out.behind) { x = clamp(out.x, 50, w - 50); y = clamp(out.y, Math.min(150, hy), h * 0.62); } }
    const f = smooth(0, 1.5, t), g = smooth(1.5, 2.05, t), bye = clamp((MS - t) / 0.4, 0, 1), X = x + (hx - x) * g, Y = y - 190 * (1 - f) + (hy - y) * g, s = 0.42 + 0.68 * g + 0.02 * Math.sin(t * 4);
    m.k.style.transform = `translate(${X.toFixed(1)}px,${Y.toFixed(1)}px) scale(${s.toFixed(3)})`; m.g.style.transform = `translate(${X.toFixed(1)}px,${Y.toFixed(1)}px) scale(${(s * 1.05).toFixed(3)})`; m.k.style.opacity = m.g.style.opacity = (clamp(t * 4, 0, 1) * bye).toFixed(2);
    const n = clamp((t - 1.85) / 0.25, 0, 1); m.t.style.transform = `translateY(${(hy + 76).toFixed(0)}px) scale(${(1.35 - 0.35 * n).toFixed(3)})`; m.t.style.right = `${side}px`; m.t.style.opacity = (n * bye).toFixed(2);
  }

  // ───────── 장비 창: 일곱째 칸을 누르면 보물 스물의 목록이 나와요 ─────────
  const bag = sheets.bag, cell = make('button', 'h-b rz-s', `<i class="rz-k"></i><span class="rz-st"><b></b><em></em></span>${PIPS}`); cell.type = 'button'; cell.setAttribute('aria-label', '보물'); q('.h-six', bag).append(cell); const cb = q('b', cell), cs = q('em', cell), ck = q('.rz-k', cell), sp = pips(cell);
  const pan = make('div', 'h-scroll rz-pan', `<div class="rz-hd"><b>보물</b><span></span><button class="h-b rz-x" type="button">뒤로</button></div><div class="rz-l">${RELIC.map(() => `<button class="h-b rz-r" type="button"><i class="rz-k nil"></i><span class="rz-t"><span class="rz-n"><u></u><b></b></span><em></em></span><span class="rz-e"><b></b>${PIPS}</span><s class="st-b"><i></i></s></button>`).join('')}</div>`); bag.append(pan); const sum = q('.rz-hd span', pan);
  const rows = qa('.rz-r', pan).map((e, z) => { press(e, () => { if (S.tz[z] > 0) { put1(z); drawBag(); anim(q('.rz-k', e), POP, 420); } }); return { e, k: q('.rz-k', e), u: q('u', e), n: q('.rz-n b', e), s: q('em', e), w: q('.rz-e b', e), pe: q('.rz-p', e), p: pips(e), bar: q('.st-b i', e) }; });
  press(cell, () => { tog(bag, 'rz', true); drawBag(); pan.scrollTop = 0; const r = rows[S.tw]; if (r) pan.scrollTop = Math.max(0, r.e.offsetTop - pan.offsetTop - 60); }); press(q('.rz-x', pan), () => tog(bag, 'rz', false));
  function drawBag() {
    const z = S.tw, n = z >= 0 ? face(ck, z) : face(ck, stageNow().zone), on = z >= 0 && n > 0; tog(ck, 'nil', !on); put(cb, on ? RELIC[z].name : '보물'); put(cs, on ? relicSay(z) : relicSum() ? '미착용' : '없음'); cell.style.setProperty('--gc', on ? '#ffd35a' : '#8a7c66'); lit(sp, on ? n : 0);
    if (!bag._rz) return; put(sum, `${relicSum()}/${RELIC.length}`);
    rows.forEach((o, i) => { const v = face(o.k, i); tog(o.e, 'has', v > 0); tog(o.e, 'on', S.tw === i); put(o.u, ZONES[i].short); put(o.n, v ? RELIC[i].name : ''); put(o.s, v ? relicSay(i) : ''); put(o.w, S.tw === i ? '착용 중' : ''); if (o.pe.hidden !== !v) o.pe.hidden = !v; lit(o.p, v); setX(o.bar, chaseK(i)); });
  }

  // ───────── 이동 창 ─────────
  const tabs = qa('.h-zt', sheets.map).map((e) => { const k = make('i', 'rz-k nil'); e.append(k); return k; }), cells = qa('.h-cell', sheets.map);
  const hot = make('div', 'rz-hot', `<i>${FIRE}</i>${'<button class="h-b" type="button"></button>'.repeat(3)}<span></span>`), hb = qa('button', hot).map((e, k) => { const o = { e, i: -1 }; press(e, () => { if (o.i < 0) return; if (stageLock(o.i)) { U.poor(e, stageLock(o.i)); return; } U.close(); ctx.travel(o.i, false); }); return o; }), left = q('span', hot); sheets.map.insertBefore(hot, q('.h-twr', sheets.map));
  function map(z) {
    if (TREASURE.on) tabs.forEach((e, i) => face(e, i)); const list = burning(), at = stageNow().i; if (hot.hidden === !!list.length) hot.hidden = !list.length; put(left, `${burnLeft()}분`);
    hb.forEach((o, k) => { const i = k < list.length ? list[k] : -1; o.i = i; if (o.e.hidden !== i < 0) o.e.hidden = i < 0; if (i < 0) return; put(o.e, `${STAGES[i].no} ${ZONES[STAGES[i].zone].short}`); tog(o.e, 'on', i === at && !arena.on); }); cells.forEach((e, n) => tog(e, 'burn', burnOn(z * PER + n)));
  }

  function draw() {
    drawField(); if (bag._on) drawBag(); else if (bag._rz) tog(bag, 'rz', false); // 창을 닫으면 목록도 접혀요
    if (offer >= 0 && S.tw === offer) ask(-1); if (first && S.way) { first = false; if (S.tw < 0 && relicSum()) ask(S.tz.indexOf(Math.max(...S.tz))); } // 얻고 나서 안 지닌 채 껐으면 다시 물어요
  }
  return { draw, map, got, update, hide, get on() { return !!now || line.length > 0; }, get wait() { return !card.hidden && S.tw < 0; } }; // on: 얻은 그림이 떠 있거나 기다리는지, wait: 지닌 것이 없는데 '착용' 카드에 답하지 않았는지
}
