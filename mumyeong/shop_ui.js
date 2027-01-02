// 상점 창: 은자를 쓰는 곳 셋을 탭으로 넘겨요. 장비 상자(고른 부위의 장비가 나와요), 영약(정해진 시간 동안 강해져요), 수련(조금씩 영영 강해져요).
// 셈은 여기 없어요. 상자는 data.js, 영약과 수련은 grow.js에 있어요. 클래스는 sh-로 시작해요.
// screen.js가 SHOP_CSS와 SHOP_HTML을 자기 것에 끼워 넣고, makeShopUi가 돌려준 draw를 창이 열려 있는 동안 불러요.
import { S, save, fmtNum } from './core.js';
import { GRADE, SLOT_IDS, SLOT_NAME, BOX, boxCost, openBox, stageNow, inkOf, gainOf } from './data.js';
import { TRAIN, TRAIN_IDS, TR_MAX, trLv, trVal, trCost, train, BREW, BREW_IDS, brewLeft, brewCost, brewSecs, brewFull, drink } from './grow.js';
import { COIN } from './signs.js';
import { put, putH, tog, anim, POP, GLOW, headHTML, holdOf, svg, IC } from './ui_kit.js';
import { did } from './quest.js';
import { gemLog } from './soul.js';
import { pic } from './pics.js';

const pct = (v) => `${+(v * 100).toFixed(1)}%`, clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const CHEST = svg('<path d="M3 9.500Q3 4 8.500 4H15.500Q21 4 21 9.500V10.800H3Z" fill="#9a5a2c"/><path d="M3 11.800H21V20H3Z" fill="#7a4220"/><path d="M6.200 4.500V20M17.800 4.500V20" stroke="#e0b04e" stroke-width="2"/><path d="M3 11.300H21" stroke="#e0b04e" stroke-width="1.800"/><rect x="9.700" y="9.400" width="4.600" height="5.200" rx=".8" fill="#ffe08a"/><circle cx="12" cy="11.600" r="1" fill="#4a2a10"/>');
const TABS = [
  ['box', '장비 상자', CHEST],
  ['brew', '영약', svg('<circle cx="12" cy="12" r="8.800" fill="#c8452e"/><path d="M3.600 13.800Q12 18.200 20.400 13.800" fill="none" stroke="#f0c860" stroke-width="2.200"/><ellipse cx="9" cy="8" rx="2.700" ry="1.700" fill="#ffd9c4" opacity=".85"/>')],
  ['train', '수련', svg('<path d="M9.300 2.500H14.700V21.500H9.300Z" fill="#b98350"/><path d="M14 7L20.500 5.500M14 11L20.500 12.500M10 8.500L3.500 7.500M10 15L4 17.500" stroke="#e6bd86" stroke-width="2.300" stroke-linecap="round"/><path d="M5.500 21.600H18.500" stroke="#8a5a30" stroke-width="2.200" stroke-linecap="round"/>')],
];
export const ICON = { // 수련 여덟 가지의 그림. 내공 상점도 같이 써요
  atk: IC.gear, exp: IC.chi, coin: COIN, drop: CHEST,
  hp: svg('<path d="M12 20.800Q2.500 14 2.500 8.200A4.900 4.900 0 0 1 12 6.600A4.900 4.900 0 0 1 21.500 8.200Q21.500 14 12 20.800Z" fill="currentColor"/>'),
  def: svg('<path d="M12 2L20.500 5V11.500Q20.500 18.500 12 22Q3.500 18.500 3.500 11.500V5Z" fill="currentColor"/><path d="M12 5.300V18.600M6.800 10.500H17.200" stroke="#2a1c0d" stroke-width="1.500"/>'),
  critK: svg('<path d="M12 1.500L14.600 8.300L21.800 5.800L17.600 12L22.500 17.300L15.300 16.400L12 22.800L9.200 16.400L1.800 18L6.300 12L2.200 5.800L9.400 8.300Z" fill="currentColor"/>'),
  boss: svg('<path d="M3.200 2.200Q3.600 7 7 7.500H17Q20.400 7 20.800 2.200Q23 8.500 19.400 11V14.500Q18.600 19.800 12 22.300Q5.400 19.800 4.600 14.500V11Q1 8.500 3.200 2.200Z" fill="currentColor"/><path d="M7 12.200L10.600 13.800M17 12.200L13.400 13.800M8.800 17.600Q12 19 15.200 17.600" stroke="#2a1c0d" stroke-width="1.700" stroke-linecap="round" fill="none"/>'),
};

export const SHOP_CSS = `
.sh-tabs{flex:none;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;padding:2px 0 10px}
.sh-tab{display:flex;align-items:center;justify-content:center;gap:6px;height:46px;border:2px solid #7d5b26;background:linear-gradient(180deg,#4b4132,#231c14);box-shadow:0 0 0 1px #120c07,inset 0 2px 5px rgba(0,0,0,.5);color:rgba(244,239,226,.8)}
.sh-tab i{flex:none;width:23px;height:23px}
.sh-tab b{font-size:15.5px;line-height:1.2;white-space:nowrap}
.sh-tab.on{border-color:#ffe08a;background:linear-gradient(180deg,#f4d996,#d9aa52 52%,#bf8a36);color:#2a1c0d;box-shadow:0 0 0 1px #120c07,0 0 9px rgba(255,205,100,.45)}
.h-shop .h-scroll{min-height:min(436px,56vh)}
.sh-at{padding:0 2px 7px;font-size:14px;line-height:1.3;color:rgba(244,239,226,.7)}
.sh-at b{margin-right:7px;font-size:17px;color:var(--g2)}
.sh-ks{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:5px}
.sh-k{height:66px;padding:5px 3px 3px;border:2px solid #5c4a30;background:linear-gradient(180deg,rgba(20,15,10,.5),rgba(20,15,10,.82));box-shadow:0 0 0 1px #120c07;color:rgba(244,239,226,.7)}
.sh-k i{display:block;height:38px}
.sh-k b{display:block;font:700 13px/1.4 var(--fb);white-space:nowrap}
.sh-k.on{border-color:#ffe08a;color:#fff;background:linear-gradient(180deg,rgba(255,224,138,.26),rgba(255,224,138,.06));box-shadow:0 0 0 1px #120c07,0 0 9px rgba(255,205,100,.4)}
.sh-out{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:5px;margin-top:9px;padding:8px;background:rgba(8,5,3,.5);box-shadow:inset 0 0 0 1px rgba(214,170,92,.28),inset 0 3px 9px rgba(0,0,0,.6)}
.sh-c{--gc:#4a4540;position:relative;height:58px;background:#15110d;box-shadow:inset 0 0 0 1.5px var(--gc)}
.sh-c>i{position:absolute;inset:7px}
.sh-c:not(.on)>i{opacity:.34;inset:12px}
.sh-c.on{background:radial-gradient(circle at 50% 46%,color-mix(in srgb,var(--gc) 42%,#15110d),#15110d 80%);box-shadow:inset 0 0 0 2px var(--gc)}
.sh-c.leg{box-shadow:inset 0 0 0 2px var(--gc),0 0 12px var(--gc)}
.sh-c.sold>i{opacity:.4;filter:grayscale(.7)}
.sh-c em{position:absolute;right:3px;top:1px;font:700 13px/1.2 var(--fb);color:#7fe37a;text-shadow:0 0 3px #000,0 1px 1px #000}
.sh-c.sold em{left:0;right:0;top:auto;bottom:3px;text-align:center;font-size:12px;color:#ffe08a}
.sh-rs{display:flex;align-items:center;gap:8px;min-height:46px;padding:4px 2px 0;font-size:14px;line-height:1.35;color:rgba(244,239,226,.8);font-variant-numeric:tabular-nums}
.sh-rs p{flex:1;min-width:0}
.sh-rs p b{margin-right:8px;font:700 15px/1.35 var(--fb);color:#7fe37a}
.h-shop .sh-fit{flex:none;width:84px;height:40px;font:700 16px/1 var(--fh);color:#2a1c0d}
.sh-two{display:grid;grid-template-columns:1fr 1.35fr;gap:7px;margin-top:5px}
.h-shop .sh-open{height:54px;display:grid;place-content:center;gap:3px;color:#f4efe2}
.h-shop .sh-open.h-gold{color:#2a1c0d}
.sh-open b{font-size:18px;line-height:1.15;white-space:nowrap}
.sh-open small{margin-left:6px;font:700 12.5px/1 var(--fb)}
.sh-pr{display:flex;align-items:center;justify-content:center;gap:4px;font-size:15px;line-height:1.1;font-variant-numeric:tabular-nums;white-space:nowrap}
.sh-od{display:flex;flex-wrap:wrap;justify-content:center;gap:0 11px;padding:9px 0 2px;font-size:13px;line-height:1.5;font-variant-numeric:tabular-nums}
.sh-list{display:grid;gap:6px}
.sh-list[hidden]{display:none}
.sh-row{--bc:#e3b55c;display:flex;align-items:center;gap:10px;min-height:62px;padding:6px 8px 6px 9px;border:2px solid #7d5b26;background:linear-gradient(180deg,rgba(20,15,10,.5),rgba(20,15,10,.78));box-shadow:0 0 0 1px #120c07,inset 0 2px 6px rgba(0,0,0,.5)}
.sh-row.on{border-color:var(--bc);box-shadow:0 0 0 1px #120c07,0 0 9px color-mix(in srgb,var(--bc) 45%,transparent)}
.sh-i{flex:none;width:34px;height:34px;color:var(--g2)}
.sh-pill{position:relative;flex:none;width:42px;height:42px;overflow:hidden;border-radius:50%;background:radial-gradient(circle at 34% 28%,#fff 0 5%,color-mix(in srgb,var(--bc) 55%,#fff) 16%,var(--bc) 46%,color-mix(in srgb,var(--bc) 38%,#1a0c06) 100%);box-shadow:0 0 0 1.5px #1a100a,0 0 9px color-mix(in srgb,var(--bc) 50%,transparent)}
.sh-pill::after{content:"";position:absolute;left:-15%;right:-15%;top:58%;height:7px;border-radius:50%;background:linear-gradient(180deg,#ffeebb,#d9a63f);transform:rotate(-7deg);opacity:.9}
.sh-t{flex:1;min-width:0}
.sh-t p{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.sh-n b{font-size:16.5px;line-height:1.35;color:var(--g2)}
.sh-n i{margin-left:6px;font:700 14.5px/1.35 var(--fb);color:#fff;font-variant-numeric:tabular-nums}
.sh-v{font-size:14px;line-height:1.4;color:rgba(244,239,226,.76);font-variant-numeric:tabular-nums}
.sh-v b{font:700 14.5px/1.4 var(--fb);color:#c9e6a8}
.sh-v u{margin-left:8px;text-decoration:none;color:var(--bc)}
.h-shop .sh-buy{flex:none;width:98px;height:48px;display:grid;place-content:center;gap:2px;color:#f4efe2;touch-action:pan-y}
.sh-buy>b{font-size:15.5px;line-height:1.15}
.sh-buy.max .sh-pr{display:none}
.h-shop :is(.sh-open,.sh-buy,.sh-fit).no{opacity:.5}
@media (max-width:380px){.sh-tab{gap:4px}.sh-tab b{font-size:14.5px}.sh-tab i{width:20px;height:20px}.h-shop .sh-buy{width:88px}.sh-row{gap:8px;padding-left:7px}.sh-c{height:52px}}
@media (max-height:480px){.sh-tab{height:38px}.sh-k{height:54px}.sh-k i{height:28px}.sh-c{height:44px}.h-shop .h-scroll{min-height:0}.sh-row{min-height:54px}}
`;
const price = `<span class="sh-pr"><i class="h-ci">${COIN}</i><em></em></span>`;
export const SHOP_HTML = `<section class="h-sheet h-shop h-stn" role="dialog" aria-label="상점">${headHTML('상점', `<i>${COIN}</i><b></b>`)}
<div class="sh-tabs">${TABS.map(([id, name, art]) => `<button class="h-b sh-tab" data-t="${id}" type="button"><i>${art}</i><b>${name}</b></button>`).join('')}</div>
<div class="h-scroll">
<div class="sh-p" data-p="box"><p class="sh-at"><b></b>스테이지 장비</p>
<div class="sh-ks">${SLOT_IDS.map((k) => `<button class="h-b sh-k" data-k="${k}" type="button"><i></i><b>${SLOT_NAME[k]}</b></button>`).join('')}</div>
<div class="sh-out">${`<i class="sh-c"><i></i><em></em></i>`.repeat(10)}</div>
<div class="sh-rs"><p></p><button class="h-b sh-fit h-gold h-lac" type="button" hidden>장착</button></div>
<div class="sh-two">${[1, 10].map((n) => `<button class="h-b sh-open h-lac${n > 1 ? ' h-gold' : ''}" data-n="${n}" type="button"><b>${n}회${n > 1 ? '<small>영웅 이상 1개 확정</small>' : ''}</b>${price}</button>`).join('')}</div>
<p class="sh-od">${BOX.map((v, g) => (v ? `<span style="color:${GRADE[g].color}">${GRADE[g].name} ${v}%</span>` : '')).join('')}</p></div>
<div class="sh-p sh-list" data-p="brew" hidden>${BREW_IDS.map((id) => `<div class="sh-row" data-b="${id}" style="--bc:${BREW[id].color}"><i class="sh-pill"></i><div class="sh-t"><p class="sh-n"><b>${BREW[id].name}</b></p><p class="sh-v">${BREW[id].say}</p><p class="sh-v"><span></span></p></div><button class="h-b sh-buy h-lac" type="button"><b></b>${price}</button></div>`).join('')}</div>
<div class="sh-p sh-list" data-p="train" hidden>${TRAIN_IDS.map((id) => `<div class="sh-row" data-r="${id}"><i class="sh-i">${ICON[id]}</i><div class="sh-t"><p class="sh-n"><b>${TRAIN[id].name}</b><i></i></p><p class="sh-v"></p></div><button class="h-b sh-buy h-lac" type="button"><b>수련</b>${price}</button></div>`).join('')}</div>
</div></section>`;

export function makeShopUi(U, sheet) {
  const { q, qa, press, play, toast, poor } = U, NO = '은자가 부족합니다';
  const purse = q('.h-sp b', sheet), box = q('.h-scroll', sheet), at = q('.sh-at b', sheet), say = q('.sh-rs p', sheet), fit = q('.sh-fit', sheet);
  let tab = 'box', kind = 'sword', out = [], sold = 0; // out: 방금 연 상자에서 나온 것들, sold: 그 가운데 바로 팔린 값
  const pages = qa('.sh-p', sheet).map((e) => ({ e, id: e.dataset.p }));
  const tabs = qa('.sh-tab', sheet).map((e) => { const id = e.dataset.t; press(e, () => { if (tab === id) return; tab = id; box.scrollTop = 0; draw(); anim(pages.find((p) => p.id === id).e, [{ opacity: 0.2, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], 200); }); return { e, id }; });

  // ───────── 장비 상자 ─────────
  const ks = qa('.sh-k', sheet).map((e) => { const o = { e, k: e.dataset.k, pic: q('i', e), key: '' }; press(e, () => { if (kind === o.k) return; kind = o.k; out = []; draw(); }); return o; });
  const cells = qa('.sh-c', sheet).map((e) => ({ e, pic: q('i', e), t: q('em', e), key: '-' }));
  const opens = qa('.sh-open', sheet).map((e) => { const o = { e, n: +e.dataset.n, c: q('em', e) }; press(e, () => open(o)); return o; });
  function open(o) {
    const got = openBox(kind, o.n); if (!got) { poor(o.e, NO); return; }
    did('box', o.n); out = got; sold = got.reduce((n, r) => n + r.coin, 0); save(); U.refresh(); draw(); play('gear'); let top = 0, topAt = 0;
    got.forEach((r, i) => { // 하나씩 뒤집혀요. 좋은 것일수록 크게 번쩍여요
      const g = r.g, wait = 60 + i * 75; anim(cells[i].e, [{ transform: 'rotateY(90deg) scale(.86)', filter: 'brightness(3)' }, { transform: `scale(${1.06 + Math.max(0, g - 2) * 0.09})`, filter: `brightness(${1.5 + g * 0.3})`, offset: 0.55 }, { transform: 'none', filter: 'none' }], 330 + g * 40, { delay: wait, fill: 'backwards' });
      if (g > 2) play(g > 3 ? 'gong' : 'skill', { gain: g > 3 ? 0.5 : 0.28, rate: 1 + i * 0.03, delay: wait / 1000 }); if (g > top) { top = g; topAt = i; }
      if (r.done) U.log('도감 완성', r.book, '#f3d48a');
      U.log(...gemLog(r)); // 거듭 얻은 고유 무기의 별
    });
    if (top > 3) { const r = got[topAt]; toast(`${GRADE[r.g].name}${r.u >= 0 ? ' 고유 무기' : ' 장비'} 획득: ${r.name}`, 2.4); }
  }
  const best = () => { let it = null, v = 0.5; for (const b of S.bag) if (b.k === kind) { const d = gainOf(b); if (d > v) { v = d; it = b; } } return it; }; // 고른 부위에서 끼면 가장 세지는 것
  press(fit, () => { const it = best(); if (!it) return; U.fit(it); for (const r of out) r.better = false; draw(); });
  function drawBox() {
    const st = stageNow(), n = out.filter((r) => r.better).length, less = out.filter((r) => r.coin > 0).length; put(at, `${st.no} ${st.name}`);
    for (const o of ks) { const key = `${S.way}|${st.set}`; if (o.key !== key) { o.key = key; o.pic.innerHTML = pic(o.k, st.set, S.way); } tog(o.e, 'on', o.k === kind); }
    for (const o of opens) { const c = boxCost(o.n); put(o.c, fmtNum(c)); tog(o.e, 'no', S.coin < c); }
    cells.forEach((o, i) => {
      const r = out[i], key = r ? `${S.way}|${r.slot}|${r.s}|${r.g}|${r.u}` : ''; if (o.key !== key) { o.key = key; o.pic.innerHTML = r ? pic(r.slot, r.s, S.way, r.u) : CHEST; o.e.style.setProperty('--gc', r ? inkOf(r) : '#4a4540'); }
      tog(o.e, 'on', !!r); tog(o.e, 'leg', !!r && r.g > 3); tog(o.e, 'sold', !!r && r.coin > 0); put(o.t, !r ? '' : r.coin > 0 ? '판매' : r.better ? '▲' : '');
    });
    putH(say, out.length ? `${n ? `<b>▲ ${n}개</b>` : ''}${less ? `자동 판매 ${less}개, 은자 +${fmtNum(sold)}` : n ? '' : '인벤토리에 보관'}` : ''); const up = out.length > 0 && !!best(); if (fit.hidden === up) fit.hidden = !up;
  }

  // ───────── 영약 ─────────
  const brews = qa('.sh-row[data-b]', sheet).map((e) => {
    const id = e.dataset.b, o = { e, id, left: q('.sh-v span', e), go: q('.sh-buy', e), t: q('.sh-buy>b', e), c: q('.sh-pr em', e), pill: q('.sh-pill', e) };
    press(o.go, () => { if (brewFull(id)) { poor(o.go, '더 이상 사용할 수 없습니다'); return; } if (!drink(id)) { poor(o.go, NO); return; } did('brew'); save(); U.refresh(); draw(); play('skill', { gain: 0.5, rate: 0.9 }); play('level', { gain: 0.35 }); anim(o.pill, POP, 380); anim(o.left, GLOW, 620); U.log('영약 사용', BREW[id].name, BREW[id].color, BREW[id].say); }); return o;
  });
  function drawBrew() { const c = brewCost(), min = `${brewSecs() / 60}분`; for (const o of brews) { const s = brewLeft(o.id); put(o.t, min); put(o.left, s > 0 ? `남은 시간 ${clock(s)}` : '미사용'); tog(o.e, 'on', s > 0); put(o.c, fmtNum(c)); tog(o.go, 'no', S.coin < c || brewFull(o.id)); } }

  // ───────── 수련: 누르고 있으면 이어서 올라요 ─────────
  const rows = qa('.sh-row[data-r]', sheet).map((e) => {
    const id = e.dataset.r, o = { e, id, lv: q('.sh-n i', e), v: q('.sh-v', e), go: q('.sh-buy', e), t: q('.sh-buy>b', e), c: q('.sh-pr em', e), ic: q('.sh-i', e) };
    holdOf(press, o.go, (held) => { if (!train(id)) { if (!held) poor(o.go, trLv(id) >= TR_MAX ? '최대 레벨입니다' : NO); return false; } did('train'); save(); U.refresh(); draw(); play('level', { gain: held ? 0.28 : 0.42, rate: 1 + trLv(id) * 0.004 }); anim(o.ic, POP, 260); anim(o.lv, GLOW, 420); return true; }); return o;
  });
  function drawTrain() { for (const o of rows) { const n = trLv(o.id), max = n >= TR_MAX, c = trCost(o.id); put(o.lv, `Lv.${n}`); putH(o.v, `+${pct(trVal(o.id))}${max ? '' : ` → <b>+${pct(trVal(o.id, 1))}</b>`}`); put(o.t, max ? '최대' : '수련'); tog(o.go, 'max', max); put(o.c, fmtNum(c)); tog(o.go, 'no', !max && S.coin < c); } }

  function draw() {
    put(purse, fmtNum(S.coin)); for (const o of tabs) tog(o.e, 'on', o.id === tab); for (const p of pages) if (p.e.hidden === (p.id === tab)) p.e.hidden = p.id !== tab;
    if (tab === 'box') drawBox(); else if (tab === 'brew') drawBrew(); else drawTrain();
  }
  return { draw, turn(t) { tab = t; }, aim() { out = []; draw(); } }; // 창을 열 때마다 지난번에 연 상자는 치워요
}
