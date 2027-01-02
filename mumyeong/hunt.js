// 사냥의 박자: 들판 사냥에 높낮이를 만드는 것들의 숫자와 표. 여기서는 아무것도 불러오지 않아요.
// 움직임과 그림은 hunt_run.js, 대두목의 세기와 상은 data.js(daeOf, daePrize, killPay), 화면의 표시는 star_ui.js(열 개의 점, 특산)와 screen.js(연속 처치, 물결, 폭풍의 남은 시간, 비석 화살표)에 있어요.
// 갈래마다 on을 false로 바꾸면 그것만 빠지고 나머지는 그대로 돌아가요. 탑에서는 모두 쉬어요. 숫자는 전부 어림이고 해 본 말로 고쳐요
export const HUNT = {
  // 대두목: 우두머리를 need만큼 잡으면 걸어 들어와요. 센 만큼은 data.js의 daeOf가 정해요
  dae: {
    on: true, need: 10,           // 우두머리 몇에 하나인지. 정예 스테이지에는 우두머리가 없어서 심득을 준 정예를 세요
    wait: 3, again: 90, moved: 12, // 다 모인 뒤 나오기까지(초), 물러난 뒤 다시 오기까지, 다른 땅에 가거나 새로 켰을 때
    size: 1.65,                   // 보통 졸개의 몇 배인지
    secs: 20, bite: 0.06,         // 권장 전투력의 주인공이 이기는 데 드는 초(어림. 그 8할이면 25초쯤), 주인공의 체력에 견준 공격력
    far: [7.5, 10], walk: 2.7, run: 3.6, near: 1.9, arm: 2.7, // 나오는 거리(m), 걷는 빠르기, 멀어지면 뛰는 빠르기, 서는 거리, 보통 공격이 닿는 거리
    jab: 0.35, every: 1.6,        // 보통 공격: 공격력에 곱하는 값, 간격(초)
    rest: 1.2, leap: 3,           // 큰 공격 사이의 시간(초), 이만큼 못 닿으면 뛰어와요(초)
    firm: 6, heal: 0.15, storm: 0.35, // 기절은 이만큼에 한 번만 먹혀요(초). 물러났다 오면 차는 체력, 폭풍에게 받는 피해의 몫
    cap: 0.5, dark: 0.62,         // 싸우는 동안 졸개의 수와 들판의 밝기에 곱하는 값
    // 큰 공격 셋을 이 차례로 되풀이해요. wind는 예고(초)이고 0.7 + 빠져나갈 거리 / 5.4예요
    slam: { r: 2.6, wind: 1.2, dmg: 1.7, from: 6 },                          // 주인공이 선 자리를 내려찍어요
    charge: { long: 9, wide: 1.1, wind: 0.92, dmg: 1.9, from: 8, gasp: 1.5, open: 0.25 }, // 길게 들이받고 나면 숨이 차서 멈추고, 그동안 더 아파요
    spin: { r: 3, wind: 1.27, r2: 5.6, wind2: 0.96, dmg: 1.6, from: 6 },      // 제 둘레를 쓸고, 바로 이어서 그 바깥을 쓸어요. 두 번째에는 안이 비어 있어요
    loot: 6, uniq: 0.1, coin: 60, exp: 20, lie: 0.5, linger: 1.7, // 장비 수, 그 가운데 하나가 고유 무기일 확률, 은자와 경험치가 졸개 몇 마리 몫인지, 장비가 바닥에 더 놓여 있는 시간(초), 칠 적이 없으면 그 자리에 머무는 시간(초)
    rush: 30,                     // 이긴 뒤 몰려오는 시간(초). 얼마나 몰려오는지는 아래 thick이에요. 그동안 나온 졸개는 바로 달려들어요
    names: [['흑풍두목', '#a58cff'], ['적염두목', '#ff7a3a'], ['철탑두목', '#ffd24a'], ['벽력두목', '#8fd8ff'], ['혈풍두목', '#ff5566'], ['청룡두목', '#4ae0b0']],
  },
  // 연속 처치 구슬: step마다 마지막 적이 쓰러진 자리에 하나
  orb: {
    on: true, step: 50, life: 20, max: 5, touch: 1.1, // 몇 처치마다, 놓여 있는 시간(초), 한꺼번에 놓이는 수, 닿는 거리(m)
    exp: 12, more: 2, top: 30,    // 첫 구슬이 졸개 몇 마리 몫인지, 하나마다 느는 몫, 끝
    see: 7,                       // 자동 사냥이 주우러 가는 거리(m)
    tier: [[0, 0.2, '#ffe27a'], [200, 0.27, '#ff8f3a'], [500, 0.35, '#7fe4ff']], // 이 수부터의 크기(m)와 빛깔
    shout: [200, 500, 1000],      // 숫자가 크게 번쩍이는 수. 마지막 것은 그만큼마다 되풀이해요
  },
  // 일망타진: 0.3초 안에 n 넘게 쓸면 한 명마다 졸개 k마리 몫의 경험치와 은자를 더 줘요. top명까지만 세요
  sweep: { on: true, n: 6, top: 15, k: 0.5, gap: 0.8 }, // gap: 글을 다시 띄우기까지(초)
  // 비석: 사냥하는 시간이 이만큼 쌓이면 솟아요. 닿으면 세 폭풍 가운데 하나가 secs초 동안 불고, 그동안 경험치가 exp배예요
  stone: {
    on: true, every: [720, 900], far: [6, 10], touch: 1.4, walk: 20, secs: 60, exp: 2, c: '#9dffe0', // walk: 이만큼 지나면 자동 사냥이 걸어가요(초)
    storms: {
      bolt: { n: '뇌우', c: '#a9c8ff', every: 0.35, k: 1.4, r: 2.2, see: 9 },            // 가까운 무리에 벼락이 잇달아 떨어져요
      sword: { n: '검우', c: '#ffd98a', every: 1.6, k: 4.2, r: 4, see: 9, fall: 0.45, stun: 1.2 }, // 가장 몰린 데에 큰 검이 떨어져요
      wind: { n: '질풍', c: '#8ff5c8', haste: 1.3, move: 1.4 },                           // 빨라지고, 졸개도 두 배로 몰려와요
    },
  },
  // 소굴 물결: 한 물결이 사방에서 한꺼번에 달려들어요. 다 잡으면 바로 다음 물결이 오고, 다섯째에는 우두머리가 둘이에요
  wave: {
    on: true, n: 24, up: 1.15, top: 5, rich: 2, // 첫 물결의 수, 물결마다 곱하는 값, 물결의 수, 마지막 물결의 우두머리
    hp: 1.8,                      // 물결 졸개의 체력에 곱하는 값. 한데 몰려와 한꺼번에 쓰러지는 만큼 단단하게 해서 한 시간에 잡는 수를 예전 소굴과 비슷하게 맞춰요(한 물결에 13초쯤). 그래도 보통 졸개의 4분의 3이에요
    left: 2, near: 8, lag: 10, secs: 14, // 남은 적이 left이거나, near(m) 안에 아무도 없는데 lag보다 적게 남았거나, 이만큼 지나면(초) 다음 물결이 와요
    max: 34, low: 0.6, far: [8.5, 12], // 한꺼번에 살아 있는 수의 끝, 약한 기기에서 곱하는 값, 달려오기 시작하는 거리(m)
  },
  // 몰려올 때(대두목을 이긴 뒤와 질풍이 부는 동안): more 한 무리의 수, full 나와 있는 수, elite 정예 스테이지에서는 둘 다 이 값, horde 소굴의 물결에 곱하는 값
  thick: { more: 2, full: 1.8, elite: 1.4, horde: 1.5 },
  // 섞이는 싸움꾼: 스테이지마다 한 종류(정예는 두 종류)가 저마다의 재주를 써요. 누가 무엇인지는 아래 rolesOf가 무기를 보고 골라요
  role: {
    on: true, p: 0.25, horde: 0.16, elite: 0.5, // 재주꾼의 몫: 보통, 소굴, 정예
    lights: 3, shy: 0.7, react: 0.6,  // 가벼운 붉은 자리가 한꺼번에 깔리는 수, 자동 사냥이 비켜서는 몫, 다 차기 몇 초 전부터 비키는지
    see: 4,                       // 자동 사냥은 칠 수 있는 거리보다 이만큼 먼 주술사와 궁수까지 먼저 찾아가요(m)
    bow: { c: '#ffd23a', near: 4.6, far: 6.3, back: 2.2, long: 8.5, wide: 0.42, wind: 0.8, dmg: 1.2, every: [2.2, 3] },             // 궁수: 떨어져서 곧은 자리로 쏴요
    rush: { c: '#ff4a3a', from: [2.9, 5.6], over: 2.2, wide: 0.55, wind: 0.8, dash: 0.16, dmg: 1.5, gasp: 1, open: 0.25, every: [4.5, 6] }, // 돌격: 들이받고 나면 숨이 차요
    guard: { c: '#9cc4ec', hits: 4, cut: 0.75, pace: 0.85, dizzy: 0.6, open: 3, openK: 0.3 }, // 방패: 앞에서 오는 것을 네 번 막고, 부서지면 더 아파요
    heal: { c: '#6dff8c', near: 4.8, far: 6.8, back: 2.4, every: 4, wind: 0.6, r: 6, n: 2, k: 0.3, big: 0.1, low: 0.92 }, // 주술사: 다친 둘을 낫게 해요. big은 정예에게 주는 몫, low는 이보다 적게 남았을 때만
  },
  // 특산: 스테이지마다 한 칸의 장비가 k배로 잘 나와요
  fav: { on: true, k: 3 },
};
// 대두목 이름 앞에 붙는 말. 지역 차례예요
export const CLAN = ['산적', '대숲', '귀면방', '빙궁', '혈교', '마교', '사막', '화맥문', '독충골', '해적', '수채', '황릉', '반란군', '초원', '귀신', '용곡', '지옥문', '선계', '천군', '무덤'];

// 무기마다 어울리는 재주와, 지역의 스테이지마다(보통, 소굴, 보통, 정예, 보통) 먼저 고르는 차례
const ARMS = { none: 'heal', spear: 'bow', sword: 'guard', dao: 'guard', glaive: 'guard', club: 'rush', maul: 'rush', sickle: 'rush', sickles: 'rush', twin: 'rush' };
const LIKE = [['bow', 'rush', 'guard', 'heal'], ['rush', 'heal', 'guard', 'bow'], ['heal', 'guard', 'bow', 'rush'], [], ['guard', 'rush', 'heal', 'bow']];
const memo = [];
// 그 지역의 다섯 스테이지에서 재주를 쓰는 졸개: 스테이지마다 { 종류: [재주, 그 종류가 나올 때 재주꾼일 확률] }. 한 지역 안에서는 되도록 서로 다른 재주가 나와요
function zoneRoles(list, FOES) {
  const used = {}, R = HUNT.role;
  return list.map((st) => {
    const out = {}, kinds = [...new Set(st.foes)], share = (k) => st.foes.filter((q) => q === k).length / st.foes.length, of = (k) => (st.zone ? ARMS[FOES[k].fig.weapon] || 'rush' : 'rush'); // 첫 지역은 세 번째 스테이지부터, 돌격만 나와요
    if (st.zone === 0 && st.n < 2) return out;
    if (st.kind === 'elite') { for (const k of kinds) out[k] = [of(k), R.elite]; return out; }
    const score = (k) => (used[of(k)] || 0) * 10 + (share(k) > 0.5 ? 3.5 : 0) + LIKE[st.n].indexOf(of(k)), best = [...kinds].sort((a, b) => score(a) - score(b) || share(a) - share(b))[0]; // 아직 안 나온 재주, 가장 흔한 종류 말고, 어울리는 차례
    used[of(best)] = (used[of(best)] || 0) + 1; out[best] = [of(best), Math.min(1, (st.kind === 'horde' ? R.horde : R.p) / share(best))]; return out;
  });
}
export function rolesOf(st, FOES, STAGES) { if (!HUNT.role.on) return {}; const z = st.zone; return (memo[z] || (memo[z] = zoneRoles(STAGES.filter((o) => o.zone === z), FOES)))[st.n] || {}; }
