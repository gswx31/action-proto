// 임무 줄: 왼쪽 위 이름판 바로 아래에 늘 떠 있는 한 칸. 지금 할 일과 보상이 보이고, 누르면 그 일을 하는 곳으로 데려가요. 마쳤으면 누를 때 보상을 받고 다음 임무로 넘어가요.
// 셈은 여기 없어요. quest.js에 있어요. 클래스는 qs-로 시작해요. screen.js가 QUEST_CSS와 QUEST_HTML을 자기 것에 끼워 넣고, makeQuestUi가 돌려준 draw를 1초에 네 번 불러요.
import { S, save, fmtNum, capped, arena } from './core.js';
import { questInfo, claim } from './quest.js';
import { COIN, MIND } from './signs.js';
import { put, putH, tog, anim, setX } from './ui_kit.js';

export const QUEST_CSS = `
.h-qst{position:absolute;z-index:3;left:0;top:calc(var(--st) + 95px);display:block;min-width:158px;max-width:calc(100% - 128px);height:47px;padding:4px 20px 0 calc(var(--sl) + 11px);overflow:hidden;isolation:isolate;color:#f4efe2;text-align:left;white-space:nowrap;background:linear-gradient(90deg,rgba(14,10,7,.84),rgba(14,10,7,.66) 72%,rgba(14,10,7,.16));box-shadow:inset 3px 0 0 #a57a34}
.h-root:not([data-m=field]) .h-qst,.h-root.boss .h-qst{display:none}
.h-qst p{display:flex;align-items:center;line-height:1.35}
.qs-a{gap:4px;font-size:12.5px;color:rgba(241,230,205,.74)}
.qs-a b{margin-right:5px;font:700 12.5px/1.35 var(--fb);color:#f3d48a}
.qs-a i{flex:none;width:14px;height:14px}
.qs-a em{font-variant-numeric:tabular-nums}
.qs-b{gap:7px;font-size:15px}
.qs-b b{font:700 15px/1.35 var(--fb);color:#fff;text-shadow:0 1px 2px #000}
.qs-b em{font-size:13.5px;color:#ffe08a;font-variant-numeric:tabular-nums}
.qs-c{position:absolute;left:3px;right:0;bottom:0;height:3px;background:rgba(0,0,0,.45)}
.qs-c i{display:block;height:100%;background:linear-gradient(90deg,#c98f2e,#ffe08a);transform-origin:0 50%;transform:scaleX(0)}
.h-qst.ok{color:#2a1c0d;background:linear-gradient(90deg,#f4d996,#d9aa52 70%,rgba(217,170,82,.5));box-shadow:inset 3px 0 0 #fff3c8,0 0 12px rgba(255,205,100,.55)}
.h-qst.ok .qs-a,.h-qst.ok .qs-a b,.h-qst.ok .qs-b b{color:#2a1c0d;text-shadow:none}
.h-qst.ok .qs-b em{padding:0 8px;border-radius:3px;background:#b8402a;color:#fff2da;font:700 13px/20px var(--fb)}
.h-qst.ok .qs-c{display:none}
.h-qst.ok::after{content:"";position:absolute;inset:0;z-index:-1;background:#fff8e0;opacity:0;animation:h-glow 1.6s ease-in-out infinite;pointer-events:none}
.h-low .h-qst.ok::after{animation:none}
`;
export const QUEST_HTML = '<button class="h-b h-qst" type="button" hidden><p class="qs-a"><b></b><i></i><em></em></p><p class="qs-b"><b></b><em></em></p><span class="qs-c"><i></i></span></button>';

export function makeQuestUi(U, e) {
  const { q, press, play, call, field, toast } = U, no = q('.qs-a b', e), ic = q('.qs-a i', e), pay = q('.qs-a em', e), t = q('.qs-b b', e), n = q('.qs-b em', e), bar = q('.qs-c i', e);
  let at = -1, was = false, size = '';
  function draw() { // 키나 폭이 달라졌으면 참
    const on = !!S.way && !S.noq; if (e.hidden === on) e.hidden = !on; if (!on) return false;
    const o = questInfo(), fresh = o.no !== at, x = o.pay.xin; put(no, `임무 ${o.no}`); putH(ic, x ? MIND : COIN); put(pay, fmtNum(x || o.pay.coin)); put(t, o.text); put(n, o.ok ? '받기' : o.n > 1 ? `${fmtNum(o.now)}/${fmtNum(o.n)}` : ''); setX(bar, o.now / o.n); tog(e, 'ok', o.ok);
    if (fresh) { if (at >= 0) anim(e, [{ transform: 'translateX(-40px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 320); at = o.no; }
    if (o.ok && !was && !fresh) { play('level', { gain: 0.22, rate: 1.2 }); anim(e, [{ transform: 'none' }, { transform: 'translateX(9px) scale(1.05)', offset: 0.35 }, { transform: 'none' }], 460); } was = o.ok;
    const key = `${o.no}|${o.ok}|${n._s.length}`, moved = key !== size; size = key; return moved;
  }
  const hunt = () => call('farm', S.stage);
  const GO = { // 누르면 가는 곳
    kill: hunt, wear: () => U.open('bag'), up: () => U.open('bag'), box: () => U.open('shop', 'box'), brew: () => U.open('shop', 'brew'), train: () => U.open('shop', 'train'), jing: () => U.open('mu'),
    boss: () => { if (S.stage !== S.top) call('travel', S.top, false); else field('challenge'); }, job: () => (capped() ? call('openPick', S.job + 1) : hunt()), tower: () => call('towerGo'),
  }, FIELD = ['kill', 'boss', 'job', 'tower']; // 사냥터에서 하는 것. 탑 안에서는 못 가요
  press(e, () => {
    const o = claim(); if (!o) { const k = questInfo().q.k; if (arena.on && FIELD.includes(k)) toast('무한의 탑 도전 중', 1.4); else GO[k](); return; }
    save(); play('coin', { gain: 0.7 }); play('skill', { gain: 0.3, rate: 1.15 }); U.log('임무 완료', o.text, '#f3d48a', o.pay.xin ? `심득 +${fmtNum(o.pay.xin)}` : `은자 +${fmtNum(o.pay.coin)}`); U.refresh();
  });
  return { draw };
}
