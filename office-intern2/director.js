// 사건 진행 조율(디렉터). 특수한 일과 큰 사건은 한 번에 하나만, 끝나면 숨 돌릴 틈을 두고 다음 것.
// 시작 전에 짧은 예고(문 종, 발소리, 폰 진동)를 먼저 보여 준다.
import { G, U, bus } from './core.js';
import * as UI from './ui.js';
import { sfx } from './audio.js';

const D = { q: [], cur: null, curAt: 0, pend: null, pendT: 0, rest: 0, timed: [], idleSince: 0, seq: 1 };

export function reset() { D.q = []; D.cur = null; D.pend = null; D.rest = 0; D.timed = []; D.idleSince = G.t || 0; }

// t분 이후에 큐에 넣기. o: { cue, max, now, rest, when }
export function at(t, name, fn, o) { D.timed.push({ t, name, fn, o: o || {}, done: false }); }
// 지금 큐에 넣기. now=true면 지금 사건이 끝나자마자 쉬는 틈 없이 먼저
export function big(name, fn, o) {
  o = o || {};
  const e = { id: D.seq++, name, fn, cue: o.cue || null, max: o.max || 50, now: !!o.now, rest: o.rest, when: o.when || null, task: null };
  if (e.now) { const i = D.q.findIndex((x) => !x.now); if (i < 0) D.q.push(e); else D.q.splice(i, 0, e); } else D.q.push(e);
  return e;
}
export function busy() { return !!(D.cur || D.pend); }
export function cur() { return D.cur ? D.cur.name : D.pend ? D.pend.name : ''; }
export function curTask() { return D.cur && D.cur.task && !D.cur.task.done && !D.cur.task.failed ? D.cur.task : null; }
export function has(name) { return !!((D.cur && D.cur.name === name) || (D.pend && D.pend.name === name) || D.q.some((e) => e.name === name) || D.timed.some((e) => !e.done && e.name === name)); }
export function idleFor() { return busy() ? 0 : Math.max(0, (G.t || 0) - D.idleSince); }
export function queueLen() { return D.q.length; }
// 지금 사건 끝. 다음 사건까지 쉬는 틈(게임 20~40분)
export function done(name) {
  if (!D.cur || (name && D.cur.name !== name && !String(D.cur.name).startsWith(name + ':'))) return false;
  const e = D.cur; D.cur = null;
  D.rest = (G.t || 0) + (e.rest !== undefined ? e.rest : U.ri(20, 40));
  D.idleSince = G.t || 0;
  bus.emit('dirDone', e.name);
  return true;
}
// ---------- 저장한 시각에서 이어 가기 (J) ----------
// 중간 저장에 같이 담을 것: 지금 사건 이름과 그 할 일, 아직 시작 안 한 사건 이름들
export function snap() {
  const q = D.q.map((e) => e.name); if (D.pend) q.unshift(D.pend.name);
  return { cur: D.cur ? D.cur.name : null, task: D.cur && D.cur.task ? D.cur.task.id : null, q };
}
// t분까지 지난 시간 사건은 이미 한 것으로. keep에 든 이름은 저장할 때 줄 서 있던 것이라 다시 줄 세움
export function skipBefore(t, keep) {
  const k = (keep || []).slice();
  for (const e of D.timed) {
    if (e.done || e.t > t) continue;
    const i = k.indexOf(e.name);
    if (i >= 0) k.splice(i, 1); else e.done = true;
  }
  D.idleSince = t;
}
// 진행 중이던 할 일을 지금 사건으로 다시 붙잡아 둠(끝나거나 max분 지나면 놓음)
export function hold(name, task, max) {
  if (!task) return;
  D.cur = { id: D.seq++, name: name || task.kind, fn: null, cue: null, max: max || 50, now: false, rest: undefined, when: null, task };
  D.curAt = G.t || 0;
}
// 예고
function cue(c) {
  if (!c) return;
  if (c === 'door') { sfx.door(); UI.say('나', U.pick(['어? 누가 들어온다', '문 종소리다. 손님인가', '누가 들어오는데?']), 2.2); }
  else if (c === 'boss') { for (let i = 0; i < 4; i++) setTimeout(() => sfx.step(i % 2), i * 260); UI.say('', '사장님 구두 소리가 들린다', 2.2); }
  else if (c === 'phone') { sfx.ringOnce(); }
  else if (c === 'msg') { sfx.ping(); UI.say('', '폰이 부르르 떨린다', 1.8); }
  else if (c === 'kim') { UI.say('', '김 대리 쪽에서 킥킥대는 소리가 난다', 2.2); }
  else if (typeof c === 'string') UI.say('', c, 2.2);
}
// 매 게임 분
export function minute() {
  const t = G.t || 0;
  for (const e of D.timed) if (!e.done && t >= e.t) { e.done = true; big(e.name, e.fn, e.o); }
  if (D.cur) {
    const tk = D.cur.task;
    if (tk && (tk.done || tk.failed)) done();
    else if (t - D.curAt > D.cur.max) done();
  }
  if (D.cur || D.pend || !D.q.length) return;
  let i = D.q.findIndex((e) => e.now);
  if (i < 0) { if (t < D.rest) return; i = 0; }
  const e = D.q.splice(i, 1)[0];
  // 아직 때가 아니면 버리지 않고 뒤로 돌려 다시 본다 (여러 번 안 되면 그때 버림)
  if (e.when && !e.when()) { e.tries = (e.tries || 0) + 1; if (e.tries < 8) D.q.push(e); D.rest = Math.max(D.rest, t + 2); return; }
  D.pend = e; D.pendT = e.cue ? 2.6 : 0.05;
  cue(e.cue);
}
// 매 프레임: 예고 뒤 시작
export function update(dt) {
  if (!D.pend) return;
  D.pendT -= dt; if (D.pendT > 0) return;
  const e = D.pend; D.pend = null; D.cur = e; D.curAt = G.t || 0;
  let r;
  try { r = e.fn(e); } catch (err) { console.error(err); r = false; }
  if (r === false) { D.cur = null; D.rest = G.t || 0; D.idleSince = G.t || 0; return; }
  // 톡 한 통 같은 짧은 사건: 바로 끝내고 조금만 쉼
  if (r === 'quick') { done(); if (e.rest === undefined) D.rest = (G.t || 0) + U.ri(12, 20); return; }
  if (r && typeof r === 'object' && 'done' in r && 'failed' in r) e.task = r;
}
