// 절전 모드: 화면은 검게 쉬고 사냥은 그대로 이어져요. 이동 창의 '옵션' 탭이나 Z로 켜고, 맨 아래 손잡이를 끝까지 밀거나 아무 글쇠나 누르면 꺼져요.
// 켜져 있는 동안(view.rest) main.js는 그림을 그리지 않고 셈만 1초에 스무 번 해요. 소리와 진동도 쉬어요. 여기 숫자는 켠 뒤로 얻은 것이고 저장하지 않아요.
// 클래스는 zz-로 시작해요. screen.js가 REST_CSS와 REST_HTML을 자기 것에 끼워 넣고, makeRestUi가 돌려준 step을 매 프레임 불러요.
import { S, save, view, level, capped, fmtNum, arena } from './core.js';
import { GRADE, STAGES, stageNow } from './data.js';
import { canBreak } from './grow.js';
import { put, putH, tog, anim } from './ui_kit.js';

export const REST_CSS = `
.h-zz{position:absolute;inset:0;z-index:60;display:none;overflow:hidden;background:#000;color:#9a9284;pointer-events:auto;touch-action:none;cursor:default}
.h-root.zz .h-zz{display:block}
.h-root.zz>:not(.h-zz){visibility:hidden}
body.zz #cv,body.zz .f-layer,body.zz #veil,body.zz playtest-kit{visibility:hidden}
.zz-in{position:absolute;left:50%;top:44%;width:min(300px,calc(100% - 56px));transform:translate(-50%,-50%);transition:opacity .15s}
.h-zz:not(.lit) .zz-in{opacity:.5;transition-duration:1.2s}
.zz-clk{font:700 74px/1 var(--fh);color:#e9dfc8;text-align:center;font-variant-numeric:tabular-nums;letter-spacing:.02em}
.zz-st{margin-top:10px;font-size:15px;text-align:center;color:#b9a87f}
.zz-st b{display:block;font-size:18px;color:#d9c088}
.zz-l{margin-top:22px;border-top:1px solid #2b2620}
.zz-l li{display:flex;align-items:baseline;gap:12px;padding:8px 2px;border-bottom:1px solid #1d1a16;font-size:15px}
.zz-l span{flex:none}
.zz-l b{flex:1;font:700 16px/1.35 var(--fb);color:#d8cfbd;text-align:right;font-variant-numeric:tabular-nums}
.zz-l em{margin-left:8px;font-weight:400;font-size:13px;color:#8d8577}
.zz-l b i{display:inline-block;margin-left:9px;white-space:nowrap}
.zz-tip{min-height:24px;margin-top:14px;font:700 16px/24px var(--fb);text-align:center;color:#ffd56a}
.zz-bar{position:absolute;left:50%;bottom:calc(var(--sb) + 7%);width:min(300px,calc(100% - 56px));height:58px;transform:translateX(-50%);border:1px solid #3a342a;border-radius:29px;background:#0d0b09;touch-action:none}
.zz-bar span{position:absolute;inset:0;padding-left:44px;font-size:15px;line-height:56px;text-align:center;color:#8d8577}
.zz-bar i{position:absolute;left:4px;top:4px;display:grid;place-items:center;width:48px;height:48px;border-radius:50%;background:#2c261d;color:#d9c088}
.zz-bar svg{width:20px;height:20px}
@media (max-height:480px){.zz-in{display:grid;grid-template-columns:1fr 1.25fr;align-items:center;column-gap:34px;top:39%;width:min(600px,calc(100% - 48px))}.zz-clk{font-size:60px}.zz-l{grid-column:2;grid-row:1/4;margin-top:0}.zz-l li{padding:3px 2px;font-size:14px}.zz-l b{font-size:14.5px}.zz-tip{margin-top:4px}.zz-bar{height:46px;bottom:calc(var(--sb) + 10px)}.zz-bar span{line-height:44px}.zz-bar i{width:36px;height:36px}}
`;
const ROWS = ['사냥 시간', '레벨', '경험치', '처치', '은자', '심득', '장비'];
export const REST_HTML = `<section class="h-zz" role="dialog" aria-label="절전 모드"><div class="zz-in"><p class="zz-clk"></p><p class="zz-st"><b></b><span></span></p><ul class="zz-l">${ROWS.map((n) => `<li><span>${n}</span><b></b></li>`).join('')}</ul><p class="zz-tip"></p></div><div class="zz-bar"><span>밀어서 해제</span><i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5L12 12L5 19M12 5L19 12L12 19" fill="none" stroke="currentColor" stroke-width="2.400" stroke-linecap="round" stroke-linejoin="round"/></svg></i></div></section>`;

const two = (n) => String(n).padStart(2, '0');
const span = (s) => `${two(Math.floor(s / 3600))}:${two(Math.floor(s / 60) % 60)}:${two(Math.floor(s) % 60)}`;
const pct = (v) => `${(v * 100).toLocaleString('ko-KR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`; // 경험치는 레벨 하나를 100%로 세요

export function makeRestUi(U, onEnd) { // onEnd: 꺼진 뒤에 들판 화면을 다시 맞추는 일
  const { ctx, root: R, q, qa, play, toast } = U, box = q('.h-zz'), body = q('.zz-in', box), clk = q('.zz-clk', box), st = q('.zz-st b', box), how = q('.zz-st span', box), tip = q('.zz-tip', box), val = qa('.zz-l b', box), bar = q('.zz-bar', box), knob = q('i', bar);
  let on = false, t = 0, tick = 0, lit = 0, from = null, got = [], awake = null;

  async function hold() { // 켜 둔 동안 폰 화면이 저절로 꺼지지 않게 해요. 못 하는 브라우저에서는 그냥 지나가요
    try { const w = await navigator.wakeLock.request('screen'); if (on) awake = w; else w.release(); } catch (e) { /* 없음 */ }
  }
  document.addEventListener('visibilitychange', () => { if (on && !document.hidden) hold(); });

  function start() {
    if (on || ctx.mode !== 'field' || !S.way) return false;
    if (ctx.field.busy) { toast('지금은 사용할 수 없습니다', 1.6); return false; } // 보스전 중이거나 쓰러져 있어요
    U.close(); S.auto = true; save(); on = view.rest = true; t = tick = 0; lit = 6; got = GRADE.map(() => 0);
    from = { lv: S.lv, masks: S.masks, coin: S.coin, xin: S.xin, stage: S.stage };
    tog(R, 'zz', true); document.body.classList.add('zz'); tog(box, 'lit', true); slide(0); body.style.marginLeft = body.style.marginTop = ''; if (ctx.snd) ctx.snd.setMute(true); hold(); draw(); return true;
  }
  function stop() {
    if (!on) return false; on = view.rest = false; drag = null; tog(R, 'zz', false); document.body.classList.remove('zz'); if (awake) { awake.release().catch(() => {}); awake = null; }
    if (ctx.snd) ctx.snd.setMute(S.mute); onEnd(); play('page'); return true;
  }
  function draw() {
    const d = new Date(), s = stageNow(), up = S.lv - from.lv, moved = S.stage !== from.stage && !arena.on;
    put(clk, `${two(d.getHours())}:${two(d.getMinutes())}`); put(st, arena.on ? `무한의 탑 ${arena.floor}층` : moved ? `${STAGES[from.stage].no} → ${s.no} ${s.name}` : `${s.no} ${s.name}`); put(how, '자동 사냥 중');
    const V = [span(t), `Lv.${level()}`, capped() && up <= 0 ? '최대' : `+${pct(up)}${t > 60 ? `<em>시간당 ${pct((up / t) * 3600)}</em>` : ''}`, fmtNum(S.masks - from.masks), `+${fmtNum(Math.max(0, S.coin - from.coin))}`, `+${fmtNum(Math.max(0, S.xin - from.xin))}`,
      got.map((n, g) => (n ? `<i style="color:${GRADE[g].color}">${GRADE[g].name} ${fmtNum(n)}</i>` : '')).reverse().filter(Boolean).slice(0, 3).join('') || '-'];
    V.forEach((v, i) => putH(val[i], v)); put(tip, capped() ? '전직 가능' : canBreak() ? '경지 돌파 가능' : '');
  }
  function step(r) {
    if (!on) return; t += r; if (lit > 0 && (lit -= r) <= 0) tog(box, 'lit', false);
    const n = Math.floor(t); if (n === tick) return; tick = n; draw();
    if (n % 60 === 0) { body.style.marginLeft = `${Math.round(Math.random() * 20 - 10)}px`; body.style.marginTop = `${Math.round(Math.random() * 28 - 14)}px`; } // 같은 자리에 오래 켜 두면 화면에 자국이 남아서 일 분마다 조금 옮겨요
  }
  const gear = (r) => { if (on && got[r.g] !== undefined) got[r.g]++; };

  // ───────── 밀어서 해제 ─────────
  let drag = null; // { id, x: 누른 자리, far: 밀 수 있는 길이 }
  const slide = (x, soft) => { knob.style.transition = soft ? 'transform .25s' : 'none'; knob.style.transform = `translateX(${Math.round(x)}px)`; };
  const pull = (e) => Math.max(0, Math.min(drag.far, e.clientX - drag.x));
  box.addEventListener('pointerdown', () => { lit = 6; tog(box, 'lit', true); });
  bar.addEventListener('pointerdown', (e) => { if (e.button > 0) return; drag = { id: e.pointerId, x: e.clientX, far: bar.clientWidth - knob.offsetWidth - 8 }; try { bar.setPointerCapture(e.pointerId); } catch (x) { /* 없음 */ } });
  bar.addEventListener('pointermove', (e) => { if (drag && e.pointerId === drag.id) slide(pull(e)); });
  for (const k of ['pointerup', 'pointercancel']) bar.addEventListener(k, (e) => {
    if (!drag || e.pointerId !== drag.id) return; const x = pull(e), far = drag.far; drag = null; if (k === 'pointerup' && x > far * 0.8) { stop(); return; }
    slide(0, true); if (x < 6) anim(knob, [{ transform: 'none' }, { transform: 'translateX(26px)', offset: 0.4 }, { transform: 'none' }], 520); // 톡 누르기만 했으면 미는 쪽을 보여 줘요
  });
  return { start, stop, step, gear, get on() { return on; } };
}
