// 알림의 차례: 무엇을 크게 말하고 무엇을 작게 말할지, 들판의 큰일이 언제 시작해도 되는지를 여기 한 곳에서 정해요.
// 글은 fx.js의 word와 num, screen.js의 zone과 log와 bubble이 그리기 전에 여기에 물어봐요. 그래서 부르는 쪽은 그대로 둬도 돼요. 모르는 글은 작게 떠요.
// 큰일(난입, 대두목, 비석, 전서구, 보물)은 시작하기 바로 앞에 EVENT.ask('이름')을 물어요. 참이면 시작하고, 거짓이면 다음 프레임에 다시 물어요. 잃는 것은 없고 미뤄질 뿐이에요.
// core.js만 불러와요. 화면과 효과를 그리는 함수는 painter에 걸어 둬요. 숫자는 모두 어림이에요.
import { S, view, arena, level } from './core.js';

export const LOUD = {
  on: true,                       // 거짓이면 글이 예전처럼 저마다 떠요
  big: { secs: 1.6, gap: 0.3, wait: 5 },            // 큰 글: 떠 있는 시간, 다음 글까지의 틈, 차례를 기다리는 끝(초). 끝까지 못 떴으면 왼쪽 알림 한 줄이 돼요
  small: { n: 2, secs: 0.8, size: 0.5, up: 1.2, rise: 26, wait: 0.9 }, // 작은 글: 한꺼번에 몇 줄, 떠 있는 시간, 큰 글의 몇 배, 머리 위 높이(m), 떠오르는 폭(px), 자리를 기다리는 끝(초)
  nums: 14, lines: 3,             // 한꺼번에 떠 있는 숫자와 왼쪽 알림의 수
  hush: 0.4,                      // 작아진 글이 내는 소리의 크기에 곱하는 값
  card: 8, job: [20, 40],         // 아래쪽 카드: 이만큼 안 누르면 보스 카드에 자리를 내줘요. 전직 카드는 [서 있는 시간, 비켜 있는 시간]
  light: { on: true, near: 0.55, most: 9, least: 0.6, pace: 9 }, // 스킬 빛: 붉은 자리가 곁에 있을 때의 짙기, 더하는 빛의 합이 이보다 많으면 그만큼 눌러요, 누르는 끝, 바뀌는 빠르기
};
// z: big 큰 글, small 작은 글, line 왼쪽 한 줄, off 안 보여요. p: 차례(작을수록 먼저), fight: 보스전 중에도 크게, twin: 부르는 쪽이 알림 한 줄을 따로 적어요, drop: 못 떴으면 그냥 지나가요, snd: 그 글의 큰 소리
const NAMED = { // 부르는 쪽이 say로 이름을 붙인 것
  boss: { z: 'big', p: 0, fight: 1, drop: 1 }, uniq: { z: 'big', p: 2, twin: 1 }, stage: { z: 'big', p: 5, drop: 1 },
};
const big10 = () => level() % 10 === 0 || (level() === 2 && !S.job && !S.re); // 처음 오른 레벨과 열 단위
const SAY = [
  { t: /전직 가능/, k: 'job', z: 'big', p: 1, snd: ['gong'] },
  { t: /^(패배|승리)$/, k: 'end', z: 'big', p: 0, fight: 1, drop: 1 },
  { t: /^무력화$/, k: 'weak', z: 'big', p: 0, fight: 1, drop: 1 },
  { t: /두목$/, k: 'dae', z: 'big', p: 1, fight: 1, twin: 1 },
  { t: /^(고수 난입|동료 대련)$/, k: 'rival', z: 'off' }, // 바로 이어서 이름이 크게 떠요
  { t: /^(뇌우|검우|질풍)$/, k: 'storm', z: 'off' }, // 알림 한 줄과 위쪽의 남은 시간이 있어요
  { t: / 돌파$/, k: 'realm', z: 'big', p: 2, twin: 1 },
  { t: /개방$/, k: 'open', z: 'big', p: 2, twin: 1, snd: ['gong'] },
  { t: / (합류|\d+성)$/, k: 'mate', z: 'big', p: 2, twin: 1 },
  { t: /^레벨 업!$/, k: 'lv', z: () => (big10() ? 'big' : 'small'), p: 4, twin: 1, drop: 1, as: () => `Lv.${level()}`, snd: ['level'] },
  { t: /^숙련 /, k: 'star', z: 'off', snd: ['gong'] },
  { t: /^심득 \+/, k: 'mind', z: 'line', line: (s) => ['심득 획득', '', '', s.slice(3)] },
  { t: /^연계 [23]$/, k: 'link', z: 'off' },
  { t: / 장비!$/, k: 'gear', z: 'small', snd: ['legend'] },
];
const ruleOf = (text, say) => (say && NAMED[say] ? { k: say, ...NAMED[say] } : SAY.find((r) => r.t.test(text)) || null);
const HEAVY = new Set(['level', 'gong', 'legend']); // 글에 딸린 큰 소리. 한 프레임 모아 두었다가 글이 커졌는지 작아졌는지 보고 내요

export const painter = { big: null, small: null, log: null, low: 0, busy: null }; // busy: 그림이 딸린 알림(보물, 합일)이 화면에 떠 있거나 곧 뜨는지. screen.js가 걸어요.
// big(글, { color, secs, ask })와 log는 screen.js가, small(글, 빛깔, 몇째 줄)은 fx.js가 걸어요
export const lamp = { sum: 0, dim: 1, near: false }; // fx.js가 적어요: 바로 앞 프레임에 더한 빛의 합, 지금의 짙기, 붉은 자리가 곁에 있는지
let ctx = null, raw0 = null, now = null, rest = 0, queue = [], minor = [], slots = [0, 0], held = [], claim = {}, clock = 0;
const live = () => !!ctx && ctx.mode === 'field' && !view.rest, field = () => ctx && ctx.field, open = () => !!(ctx && ((ctx.ui && ctx.ui.anyOpen) || (ctx.trial && ctx.trial.still))); // 탑의 카드가 떠 있는 동안에도 기다려요
export const fighting = () => { const f = field(); return !!(f && f.bossBar && f.bossBar()); }; // 보스, 난입 고수, 대두목과 싸우는 중인지

export function hook(c) { // fx.js가 만들어질 때 한 번. 소리는 이보다 먼저 만들어져 있어요
  ctx = c; const s = c.snd; if (!s || s._v) return; s._v = raw0 = s.play;
  s.play = (n, o) => { if (LOUD.on && HEAVY.has(n) && live()) { held.push([n, o]); return undefined; } return raw0(n, o); };
}
const sound = ([n, o], k = 1) => { if (raw0) raw0(n, k === 1 ? o : { ...o, gain: ((o && o.gain) || 1) * k }); };
const write = (a) => { if (painter.log) painter.log(...a); };
function missed(q) { if (q.run) { q.run(true); return; } if (!q.twin && !q.drop) write([q.text]); } // 크게 못 뜬 것
function showBig(q) {
  now = q; q.left = q.secs || LOUD.big.secs; for (const s of q.sounds) sound(s); q.sounds.length = 0;
  if (q.run) q.run(false); else if (painter.big) painter.big(q.text, { color: q.color, secs: q.left, ask: q.ask });
}
function shrink(text, color) { // 작은 글. 두 줄이 다 찼으면 잠깐 기다렸다가, 그래도 안 되면 지나가요
  if (!minor.some((q) => q.text === text)) minor.push({ text, color, left: LOUD.small.wait }); if (minor.length > 4) minor.shift();
}
// 큰 글을 부르는 모든 데가 여기를 지나요. 참을 돌려주면 여기서 맡았으니 그리지 않아요. from: 'zone'은 이름을 모르면 크게, 'word'는 작게
export function speak(text, o = {}, from = 'word') {
  if (!LOUD.on || !ctx) return false; const s = String(text == null ? '' : text); if (!s) return true;
  const r = ruleOf(s, o.say) || (from === 'zone' ? { k: 'stage', ...NAMED.stage } : { k: 'etc', z: 'small' }), z = typeof r.z === 'function' ? r.z() : r.z;
  if (z !== 'big') for (const n of r.snd || []) claim[n] = 'hush'; if (!live()) { if (z === 'big' && !r.twin && !r.drop) write([s]); return true; }
  if (z === 'line') write(r.line ? r.line(s) : [s]); if (z === 'line' || z === 'off') return true;
  const say = r.as ? r.as(s) : s; if (z === 'small') { shrink(say, o.color || ''); return true; }
  const same = r.k === 'job' ? queue.find((q) => q.key === 'job') : null; if (same) { for (const n of r.snd || []) claim[n] = same; return true; } // 소리는 기다리는 그 글을 따라가요
  if (now && now.key === r.k && (r.k === 'job' || now.text === s)) return true; // 같은 말을 두 번 하지 않아요
  if (r.k === 'stage') queue = queue.filter((q) => q.key !== 'stage'); const q = { key: r.k, text: s, p: r.p, fight: !!r.fight, twin: !!r.twin, drop: !!r.drop, color: o.color || '', ask: !!o.ask, left: LOUD.big.wait, sounds: [], at: clock };
  queue.push(q); for (const n of r.snd || []) claim[n] = q; return true;
}
// 그림이 딸린 큰 알림(보물을 얻은 카드, 처음 터뜨린 합일)도 큰 글과 같은 차례를 서요. run(late): 시작할 때 불러요. late면 제때 못 떴어요
export function card(key, secs, run) { if (!LOUD.on || !ctx || !live()) { run(false); return; } queue.push({ key, text: '', p: 1, fight: false, secs, run, left: LOUD.big.wait * 4, sounds: [], at: clock }); }
// fx.js의 num이 글을 띄우기 전에 물어요. 참이면 그리지 않아요. 숫자가 없는 금빛 글은 스킬 이름이라 필살기만 작게 남겨요
export function numText(text, o) {
  if (!LOUD.on || !ctx || typeof text !== 'string' || !text || (o && o.key != null)) return false; const c = String((o && o.cls) || ''), big = c.includes('big'); if (!live()) return false;
  if (/일망타진$/.test(text)) { shrink(text, '#ffe08a'); return true; } if (/^연계 [23]$/.test(text) || /^심득 \+/.test(text)) return true; if (/\d/.test(text) || !/gold|^big$/.test(c)) return false;
  if (/^(빈틈|탈진|기절|회피)$/.test(text)) return false; if (big) shrink(text, (o && o.ink) || ''); return true;
}
export const logSkip = (text) => LOUD.on && text === '레벨 업' && live() && !(now && now.run); // 머리 위에 벌써 떴어요
export const folds = (a, b) => a && a === b && /장비 (획득|판매|수집)$/.test(a); // 이름이 달라도 한 줄로 접는 알림
export const keeps = (text) => /전직|개방|합류|돌파|보물|고유 무기|합일|대두목/.test(text); // 조금 더 오래 남는 알림

export function step(raw) { // 매 프레임 한 번(fx.js). 진짜 시간으로 흘러요
  clock += raw; EVENT.step(raw);
  if (held.length) { const list = held; held = []; for (const s of list) { const c = claim[s[0]]; if (c === 'hush') sound(s, LOUD.hush); else if (c) { if (!c.gone) c.sounds.push(s); } else sound(s); } } claim = {};
  if (!live()) { if (queue.length || minor.length) leave(); return; }
  const F = fighting(), shut = open(), B = !now && !!(painter.busy && painter.busy()); if (now) { if ((now.left -= raw) <= 0) { now = null; rest = LOUD.big.gap; } } else if (rest > 0) rest -= raw;
  for (const q of queue.slice()) { const wait = F && !q.fight; if (!shut && !wait && !B && !now && rest <= 0 && slots[1] <= 0 && !queue.some((a) => a !== q && (a.fight || !F) && (a.p < q.p || (a.p === q.p && a.at < q.at)))) { queue.splice(queue.indexOf(q), 1); showBig(q); } else if (q.run && (shut || wait || B)) continue; /* 그림이 딸린 알림은 싸움이 끝나거나 창이 닫힌 뒤에 보여요 */ else if ((q.left -= raw) <= 0) { q.gone = true; queue.splice(queue.indexOf(q), 1); missed(q); } }
  for (let i = 0; i < LOUD.small.n; i++) if (slots[i] > 0) slots[i] -= raw;
  const two = !now && !queue.length; // 큰 글이 떠 있거나 기다리면 작은 글은 아래 한 줄만 써요. 위아래로 안 겹쳐요
  for (const q of minor.slice()) { const i = slots.findIndex((t, j) => t <= 0 && (two || !j)); if (shut || B || (now && now.run) || i < 0) { if ((q.left -= raw) <= 0) minor.splice(minor.indexOf(q), 1); continue; } minor.splice(minor.indexOf(q), 1); slots[i] = LOUD.small.secs + 0.05; if (painter.small) painter.small(q.text, q.color, i); }
}
export const lowOf = () => (now && !now.run ? painter.low : 0); // 작은 글은 이 아래에 떠요
export function leave() { // 들판을 떠나요. 줄을 비우고, 놓치면 안 되는 것만 알림 한 줄로 남겨요. 방금 도착한 곳의 이름은 지키고요
  const keep = [], list = queue; queue = []; for (const q of list) if (q.key === 'stage' && clock - q.at < 0.2) keep.push(q); else { q.gone = true; missed(q); } queue = keep; minor = []; now = null; rest = 0; slots.fill(0);
}

// ───────── 큰일은 한 번에 하나 ─────────
// p: 차례(작을수록 먼저), calm: 끝난 뒤 조용히 사냥하는 시간(초), hold: 이만큼 미뤄졌으면 least만 쉬고 시작해요, secs: 스스로 끝을 알리지 않는 것이 이어지는 시간
export const EVENT = {
  on: true, // 거짓이면 저마다의 시계대로 바로 시작해요
  calm: 22, hold: 60, secs: 12, least: 10, p: 4, // 표에 없는 이름의 값
  rows: {
    relic: { p: 0, calm: 20, hold: 0, least: 0, secs: 5 },  // 지역 보물이 나온 순간
    dae: { p: 1, calm: 25, hold: 45 },                      // 대두목(뒤따르는 대습격까지)
    stone: { p: 2, calm: 22, hold: 60 },                    // 비석(솟은 뒤 마흔 초, 폭풍이 부는 동안)
    rival: { p: 3, calm: 25, hold: 60 },                    // 고수 난입과 동료 대련
    thief: { p: 4, calm: 22, hold: 60, secs: 20 },          // 금빛 도둑
    duo: { p: 4, calm: 20, hold: 30, secs: 6 },             // 기다리는 합격
    dove: { p: 5, calm: 20, hold: 90, secs: 10 },           // 전서구
    fight: { calm: 22 },                                    // 보스전
  },
  now: null, rest: 99, calmNow: 0, was: false, next: null, begun: new Set(), log: [], // now: 지금 이어지는 것 { k, t }, rest: 마지막 것이 끝난 뒤 사냥한 시간, next: 처음 10분(first.js)이 다음에 부를 것 { k, left, gap, after }
  live: {}, wants: new Map(),
  row: (k) => ({ p: EVENT.p, calm: EVENT.calm, hold: EVENT.hold, least: EVENT.least, secs: EVENT.secs, ...EVENT.rows[k] }),
  watch(k, fn) { EVENT.live[k] = fn; }, // fn: 그 일이 아직 이어지는지
  bout: () => { const f = field(); return !!(f && (f.fighting || f.owed)) || !!(ctx && ctx.ui && ctx.ui.blocking); },
  ask(k, part = '') { // 시작해도 되는지. part: 이것에 딸린 일이면 그 이름
    if (!EVENT.on || !ctx) { EVENT.begun.add(k); return true; } if (part && EVENT.now && EVENT.now.k === part) return true;
    const R = EVENT.row(k), w = EVENT.wants.get(k) || { t: 0, at: 0 }, N = EVENT.next; w.at = clock; EVENT.wants.set(k, w);
    if (EVENT.now || EVENT.bout()) return false; if (N && N.k === k && N.gap > 0) return false; if (N && N.k !== k && k !== 'relic' && (N.after.includes(k) || (N.left < 32 && w.t < R.hold))) return false; // 처음 10분의 차례를 지켜요. 벌써 얻은 보물과 hold만큼 기다린 것은 보내 줘요. 물러났던 대두목이 여기서 막히면 난입 고수도 비석도 같이 막혀요
    if (EVENT.rest < (w.t >= R.hold ? Math.min(R.least, EVENT.calmNow) : EVENT.calmNow)) return false;
    for (const [q, v] of EVENT.wants) if (q !== k && clock - v.at < 0.6 && EVENT.row(q).p < R.p && w.t < R.hold && !(N && N.after.includes(q))) return false;
    EVENT.begin(k, R); return true;
  },
  begin(k, R = EVENT.row(k)) { EVENT.wants.delete(k); EVENT.now = { k, t: 0, secs: R.secs }; EVENT.begun.add(k); if (EVENT.log.length < 60) EVENT.log.push([k, Math.round(clock)]); },
  done(k) { if (!EVENT.now || (k && EVENT.now.k !== k)) return; EVENT.calmNow = EVENT.row(EVENT.now.k).calm; EVENT.now = null; EVENT.rest = 0; },
  step(raw) {
    const bout = EVENT.bout(), n = EVENT.now; for (const [k, w] of EVENT.wants) if (clock - w.at < 0.6) w.t += raw; else if (clock - w.at > 5) EVENT.wants.delete(k);
    if (bout) { if (!n) EVENT.now = { k: 'fight', t: 0, secs: 0 }; else n.t += raw; EVENT.was = true; return; }
    if (EVENT.was) { EVENT.was = false; EVENT.done(); return; }
    if (!n) { for (const k in EVENT.live) if (EVENT.live[k]()) { EVENT.now = { k, t: 1, secs: 0 }; return; } if (ctx && ctx.mode === 'field' && !arena.on) EVENT.rest += raw; return; } // 스스로 시작한 것(늦게 만진 비석)도 맡아요
    n.t += raw; const fn = EVENT.live[n.k]; if (n.t > 0.5 && !(fn ? fn() : n.t < n.secs)) EVENT.done();
  },
};
