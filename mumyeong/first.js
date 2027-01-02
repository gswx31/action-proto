// 처음 10분: 첫 생의 첫 걸음들이 아무리 늦어도 언제 처음 일어나는지를 정한 표와, 그때까지 저절로 안 일어난 것을 불러오는 진행이에요.
// 글로 가르치지 않아요. 차례는 지키고, 늦으면 뒤의 것도 같이 밀려요. 첫 생이 끝났거나 벌써 오래 사냥한 기록에는 아무 일도 안 해요.
// 기록은 core.js의 S.fi 하나(몇 걸음을 마쳤는지)예요. 들판을 만지는 일은 field.js가 H로 건네줘요. 숫자는 모두 어림이에요. 시험: ?new&first=5면 다섯째 걸음부터예요
import { S, Q, arena } from './core.js';
import { EVENT } from './voice.js';

export const FIRST = {
  on: true, kills: 1500, gap: 25, late: 300, // 거짓이면 모두 꺼져요. kills: 이보다 많이 잡은 옛 기록은 보지 않아요, gap: 두 걸음 사이(초), late: 제 차례가 되고도 이만큼 안 일어나면 그냥 다음으로 넘어가요(초). 꺼 둔 것이 있어도 안 막혀요
  steps: [ // at: 들판에서 보낸 시간(초)
    { k: 'crowd', at: 2 },    // 가까이 몰린 두 무리 한가운데
    { k: 'blade', at: 15 },   // 지금 것보다 센 속성 무기(희귀)
    { k: 'chief', at: 50 },   // 첫 우두머리. 금빛 줄이 붙은 영웅 장비
    { k: 'boss', at: 90 },    // 1-1의 보스를 이길 만한 전투력
    { k: 'dae', at: 180 },    // 첫 대두목
    { k: 'stone', at: 240 },  // 첫 비석
    { k: 'relic', at: 300 },  // 첫 지역의 보물
    { k: 'rival', at: 390 },  // 첫 난입 고수. 이기면 첫 동료가 돼요
    { k: 'uniq', at: 480 },   // 첫 고유 무기, 이어서 하나 더. 둘을 얹으면 첫 합일이 터져요
  ],
  ground: { max: 22, low: 14, pack: [6, 8], near: [4.3, 5.8], room: 9, hp: 2.4, atk: 0.5, exp: 0.35, coin: 0.35, drop: 0.35 }, // 첫 생의 1-1: 한꺼번에 나와 있는 수, 약한 기기에서의 수, 한 무리, 무리가 서는 거리(m), 둘레에 이만큼 있으면 더 가까이 안 세워요, 졸개의 세기와 몫에 곱하는 값. 더 많이 잡히는 만큼 한 명의 경험치와 은자와 장비를 줄여서, 1분에 얻는 것은 예전과 비슷해요
  throw: 5, far: 5.2,         // 첫 스킬이 날리는 수와 거리(m)
  blade: 1.3, hero: 1.1,      // 첫 속성 무기와 첫 영웅 장비의 세기에 곱하는 값
  help: 3, wait: 12,          // 전투력이 모자랄 때 장비를 더 떨구는 횟수와 사이(초)
  dae: 3, relic: [0.9, 1 / 3], horde: 30, // 첫 대두목까지의 우두머리, 첫 보물까지 잡는 수에 곱하는 값(제 차례 전, 제 차례부터), 1-2의 첫 물결
  rival: { hp: 0.55, atk: 0.5, again: 90, n: 3 }, // 첫 난입 고수의 세기, 졌을 때 다시 오기까지(초), 몇 번까지
};
export const walked = []; // 마친 걸음 [이름, 들판에서 보낸 시간(초)]
const N = FIRST.steps.length, NAMES = FIRST.steps.map((s) => s.k), TEST = Q.has('new') ? Math.min(N, Math.max(0, Math.floor(+Q.get('first')) || 0)) : 0;
const SKIP = TEST === 0 && !Q.has('new') && ['job', 'zone', 'all', 're'].some((k) => Q.has(k)); // 다른 시험 주소에서는 안 봐요
export const firstLife = () => FIRST.on && !S.re && !SKIP; // 첫 생
export const walking = () => firstLife() && S.fi < N && !!S.way;
export const firstGround = () => (firstLife() && !S.job && !arena.on && S.stage === 0 && S.masks <= FIRST.kills ? FIRST.ground : null);
export const firstRelic = (z) => (firstLife() && S.fi < N && !S.tz.some((n) => n > 0) ? FIRST.relic[S.fi < NAMES.indexOf('relic') ? 0 : 1] : 1); // 첫 보물까지 드는 수에 곱하는 값
export const firstHorde = (n) => (firstLife() && S.stage === 1 && S.top < 2 && S.masks <= FIRST.kills ? Math.max(n, FIRST.horde) : n);

// H: now() 지금 스테이지, hero() 주인공의 자리, blade(k), chief(), help(), strong() 이길 만한지, rival(), uniq(i), fling(n, r)
export function makeFirst(H) {
  let t = -1, last = 0, tries = 0, next = 0, thrown = false, rich = false, soft = false, pace = 0, slow = 0; // slow: 제 차례가 된 뒤로 불러 본 시간, t: 들판에서 보낸 시간, last: 마지막 걸음 뒤로 흐른 시간
  const k = () => NAMES[S.fi], at = () => FIRST.steps[S.fi].at;
  const uniqs = () => S.uq.reduce((n, g) => n + (g > 0 ? 1 : 0), 0);
  const HAD = { // 저절로 벌써 일어났는지
    dae: () => EVENT.begun.has('dae'), stone: () => EVENT.begun.has('stone'), relic: () => S.tz.some((n) => n > 0), rival: () => S.mates.some((n) => n > 0), uniq: () => uniqs() > 1, /* 합일은 탑에서 빌린 혼으로도 보니까 세지 않아요 */ boss: () => S.top > 0 || H.strong(),
  };
  const DO = { // 불러와요. 참을 돌려주면 마친 거예요
    crowd: () => true,
    blade: () => H.blade(FIRST.blade),
    chief: () => { if (!tries) { tries = 1; rich = true; } return false; }, // 세워지고 쓰러지면 gold가 마쳐요
    boss: () => { if (next > 0) return false; next = FIRST.wait; H.help(); return ++tries >= FIRST.help; },
    dae: () => { if (S.dae < 10) S.dae = 10; return false; },
    stone: () => { S.stl = 0; return false; },
    relic: () => { const z = H.now().zone; S.th[z] = 1e6; return false; }, // 다음에 잡는 적이 줘요
    rival: () => { if (next > 0) return false; if (tries >= FIRST.rival.n) return true; if (H.rival()) { tries++; soft = true; next = FIRST.rival.again; } return false; },
    uniq: () => { if (next > 0) return false; const i = H.now().i; next = FIRST.gap + 5; H.uniq([i, i - 1, 1, 0].find((q) => q >= 0 && !(S.uq[q] > 0)) ?? i); return false; }, // 아직 없는 것으로 줘요. 있는 것을 또 주면 둘이 안 돼서 끝이 안 나요
  };
  function done() { walked.push([k(), Math.round(t)]); if (S.fi > 1) t = Math.min(t, at()); S.fi++; last = 0; tries = 0; next = 0; rich = false; soft = false; slow = 0; } // 늦었으면 뒤의 것도 그만큼 밀려요
  return {
    step(dt, free) { // free: 마음 놓고 사냥하는 동안인지
      if (!walking()) { EVENT.next = null; return; }
      if (t < 0) { if (S.fi < TEST - 1) S.fi = TEST - 1; t = S.fi ? Math.max(FIRST.steps[S.fi - 1].at, TEST ? at() - 4 : 0) : 0; last = S.fi ? 15 : 99; if (S.fi < 5 && S.dae < 10 - FIRST.dae) S.dae = 10 - FIRST.dae; }
      t += dt; last += dt; if (next > 0) next -= dt; EVENT.next = { k: k(), left: Math.max(at() - t, FIRST.gap - last), gap: FIRST.gap - last, after: NAMES.slice(S.fi + 1) };
      if ((pace -= dt) > 0) return; pace = 0.25; const had = HAD[k()]; if (had && had()) { done(); return; }
      if (t < at() || (S.fi > 2 && last < FIRST.gap) || !free || (EVENT.on && EVENT.now && k() !== 'rival')) return; if (DO[k()]() || (slow += 0.25) > FIRST.late) done();
    },
    cast() { if (thrown || !walking() || S.fi > 1 || arena.on) return; thrown = true; H.fling(FIRST.throw, FIRST.far); },
    rich: () => rich && !arena.on, // 다음에 서는 졸개가 첫 우두머리인지
    made(f) { rich = false; f.first = true; },
    gold() { if (walking() && k() === 'chief') done(); return true; }, // 첫 우두머리가 쓰러졌어요
    lost() { if (k() === 'chief') tries = 0; }, // 못 잡고 치워졌으면 다시 세워요
    soft(D) { if (!soft) return D; soft = false; return { ...D, hp: Math.round(D.hp * FIRST.rival.hp), atk: D.atk * FIRST.rival.atk }; },
    due: () => walking() && k() === 'rival' && soft,
  };
}
