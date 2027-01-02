// 악몽과 지옥: 이긴 보스를 더 세게 다시 만나는 두 단계의 숫자와 셈. 여기서는 아무것도 불러오지 않아요
// 세기와 상은 data.js, 싸움의 모양은 boss_kit.js와 boss_run.js, 몸집과 불꽃과 자동은 field.js, 들판의 빛은 main.js, 카드와 등불은 screen.js가 맡아요
// 이긴 단계는 S.dm에 스테이지마다 0~2로 적어요(1이면 악몽까지). 환생하면 지워요

export const DEPTH = {
  on: true,                                   // false면 악몽과 지옥이 생기기 전으로 돌아가요. 이긴 기록은 지우지 않아요
  step: 5,                                    // 한 단계가 이만큼 뒤 스테이지의 세기예요: 악몽은 다섯, 지옥은 열 스테이지 뒤
  name: ['', '악몽', '지옥'],
  ink: ['#f3d48a', '#cfa2ff', '#ff7c62'],     // 글자와 등불의 빛깔: 보통, 악몽, 지옥
  flame: ['', '#9a3dff', '#ff2412'],          // 몸에서 이는 불꽃과 눈빛
  size: [1, 1.12, 1.25],                      // 보통일 때의 몸집에 곱하는 값
  rest: [1, 0.85, 0.7],                       // 공격 사이에 쉬는 시간에 곱하는 값
  show: 0.6,                                  // 도착했을 때 권장 전투력의 이만큼을 채웠으면 다음 단계를 먼저 보여 줘요
  auto: [1, 1, 1.15],                         // 보스 자동 진행이 권장 전투력의 이만큼을 채워야 도전해요
  uniq: [0, 0.15, 0.3],                       // 다시 이겼을 때 그 스테이지의 고유 무기가 나오는 몫
  again: 180,                                 // 거듭 이긴 뒤 그 보스가 다시 나오기까지(초). 처음 이긴 뒤에는 보통처럼 금방 나와요
  // 지옥: 큰 기술 every번에 한 번은, 마지막 타격이 left초 남았을 때 그의 빠른 기술이 이어져요
  chase: { from: 2, every: 2, left: 0.3 },
  // 지옥의 불씨: 큰 타격이 지나간 자리에 n개, 반지름 r로 secs초 동안 타요. 켜지고 warn초 뒤부터 tick초마다 보스 공격력의 k배로 아파요
  // away: 켜질 때 주인공에게서 떨어진 거리, gap: 불씨끼리 떨어진 거리, most: 한꺼번에 타는 수, free: 막히지 않아야 하는 방향의 몫
  ember: { from: 2, n: [2, 3], r: 0.85, secs: 4, warn: 0.6, tick: 0.5, k: 0.5, away: 1.9, far: 5.5, gap: 2.5, most: 6, free: 0.6 },
  // 싸우는 동안의 빛: 해와 하늘과 땅에서 되비치는 빛, 안개의 빛깔. k: 그 빛깔로 물드는 몫, dim: 해가 어두워지는 몫, lens: 화면 전체가 가라앉는 몫(붉은 자리와 숫자는 그대로 밝아요)
  dusk: [null,
    { sun: '#9a7cff', sky: '#7a5ae0', soil: '#4a2f80', fog: '#2b1a4d', k: 0.82, dim: 0.66, lens: 0.34 },
    { sun: '#ff4630', sky: '#b02a2c', soil: '#6a1620', fog: '#3d0e0c', k: 0.9, dim: 0.7, lens: 0.38 }],
  fade: [0.9, 0.5],                           // 물드는 시간과 돌아오는 시간(초)
};

const cap = (d) => Math.max(0, Math.min(2, Math.floor(d) || 0));
export const openTo = (beaten, dm) => (DEPTH.on && beaten ? Math.min(2, cap(dm) + 1) : 0);           // 도전할 수 있는 가장 깊은 단계. beaten: 보통을 이겼는지
export const nextOf = (beaten, dm) => (DEPTH.on && beaten && cap(dm) < 2 ? cap(dm) + 1 : 0);          // 아직 못 이긴 다음 단계. 없으면 0
export const aimAt = (dm, mine, need) => { const n = Math.min(2, cap(dm) + 1); return mine >= need(n) * DEPTH.show ? n : cap(dm); }; // 도착했을 때 카드에 올릴 단계. need(d): 그 단계의 권장 전투력
export const keepAt = (now, dm, mine, need) => { const n = cap(dm) + 1; return n < 3 && mine >= need(n) ? n : Math.min(cap(now), n); }; // 자동으로 이긴 뒤. 다음 단계가 버겁거나 다 이겼으면 하던 단계를 이어 해요
export const turnTo = (now, open) => (open > 0 ? (cap(now) + 1) % (open + 1) : 0);                    // 낱말을 누를 때마다 보통, 악몽, 지옥의 차례로
