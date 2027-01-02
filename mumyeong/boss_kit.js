// 보스전 차림표: 누가 어떤 큰 기술을 어떤 차례로 쓰는지, 마지막 발악에서 무슨 말을 하는지. 여기서는 아무것도 불러오지 않아요
// 기술이 움직이는 법은 boss_run.js에 있어요. 싸움의 느낌을 바꾸고 싶으면 아래 숫자만 고치면 돼요

export const BRAWL = {
  on: true,                       // false면 이 파일이 생기기 전의 보스전으로 돌아가요
  // 싸움의 길이와 세기. First는 맨 처음 보스, Last는 지역의 다섯째 보스, Deep은 악몽과 지옥의 나머지 넷, Light는 난입 고수, Tower는 탑의 고수
  // 권장 전투력이면 스무 초에서 서른 초, 다섯째 보스는 오십 초쯤 걸려요. 스킬이 다 찬 채로 시작하고 무력화마다 다시 차서, 체력만 보고 셈한 것보다 훨씬 빨리 깎여요
  hp: 5.4, hpFirst: 3.4, hpLast: 4, hpDeep: 4.7, hpLight: 1.8, hpTower: 1.15, zone: 0.05, // 체력에 곱하는 값. 지역이 하나 오를 때마다 1 + zone × 지역으로 나눠요(뒤로 갈수록 본래 오래 걸려요)
  dmg: 1, dmgFirst: 0.5, dmgLight: 0.45,            // 큰 기술의 피해에 곱하는 값. 지역이 오를 때마다 1 + zone × 지역을 곱해요
  small: 1.5, smallFirst: 1, smallLight: 1,         // 예전부터 있던 베기와 내려치기와 찌르기의 피해에 곱하는 값
  // 차례
  first: 0.6, rest: 0.55, tail: 0.45, fast: 0.7,    // 싸움이 시작되고 첫 기술까지, 큰 기술 뒤, 잔 공격 뒤(초). 체력이 절반 아래면 fast를 곱해요
  restLight: [1.1, 1.6],                            // 난입 고수와 탑의 고수는 이만큼 쉬어요
  wait: 1.4,                                        // 안 닿으면 이만큼 쫓다가 다음 차례로 넘어가요
  cold: 0.8,                                        // 냉기에 맞아도 큰 기술은 이보다 느려지지 않아요. 박자가 늘 비슷해야 외울 수 있어요
  // 예고. 첫 자리는 lead + 나가는 거리 / run, 이어지는 자리는 next + 나가는 거리 / run보다 짧지 않아요
  lead: 0.7, next: 0.45, run: 5.4, most: 2.4, skin: 0.03, // skin: 발끝이 이만큼 걸친 것까지 맞아요(m)
  // 자동 사냥. 모양마다 이 몫만큼 피해요. 알아채는 데 react초가 걸리고, 늦기 전에 spare초를 남기고 움직여요. 그때까지는 계속 쳐요
  dodge: 0.78, react: [0.12, 0.34], quick: [0.04, 0.14], spare: [0.3, 0.55],
  // 무력화 게이지. 체력의 fill만큼 깎으면 다 차고, 바닥 공격 하나를 피하면 save, 손으로 아슬아슬하게 빠져나오면 nick만큼 더 차요
  fill: 0.2, fillLight: 0.4, pour: 8, save: 0.14, nick: 0.06, stun: 0.08, grow: 1.25, // pour: 아무리 세게 쳐도 피해만으로 다 차는 데는 이만큼 걸려요(초), stun: 기절이 안 먹힐 때 대신 차는 몫, grow: 다음에는 이만큼 더 들어요
  down: 5, downLight: 3, soft: 1.5, gasp: 1.2,      // 비틀거리는 시간(초), 그동안 더 받는 피해, 가장 큰 기술이 빗나간 뒤 숨 고르는 시간
  // 마지막 발악(지역의 다섯째 보스)
  lastAt: 0.2, last: 10, hard: 0.4, roar: 0.8, kneel: 4, // 시작하는 체력, 몰아치는 시간(초), 그동안 받는 피해의 몫, 숨을 들이켜는 시간, 무릎 꿇는 시간
  // 손으로 빠져나온 순간
  close: 0.3, slow: [0.25, 0.12],                   // 다 차기 이만큼 앞(초), 느려지는 정도와 시간
};

// 경공: 땅을 누르면 v로 far까지 날아가듯 뛰고, 그 뒤에는 달려요. cool초가 지나야 다시 날아요. from보다 가까우면 그냥 걸어요
export const ZIP = { on: true, v: 11, far: 4, cool: 0.5, from: 1.1, dec: 60 };

// 큰 기술 열한 가지. secs: 첫 예고(초), gap: 다음 타격까지(초), k: 보스의 공격력에 곱하는 피해, n: 게이지를 나눠 주는 수(보통 맞닥뜨리는 타격의 수)
// big이면 다 빗나갔을 때 숨을 골라요. more는 지역의 다섯째 보스와 체력이 절반 아래인 보스가 더 얹는 수. near: 이보다 멀면 다가가서 써요(m)
export const SHAPE = {
  donut: { secs: 1.2, k: 3.6, n: 1, big: true, near: 7, hole: 2, r: 9, back: 3.4 },                       // 훌쩍 물러나 둘레를 다 태워요. 그의 발밑만 안전해요
  outin: { secs: 1.05, gap: 0.8, k: 3, n: 2, big: true, near: 4.6, r: 2.6, hole: 2.4, far: 8 },            // 안쪽이 터지고, 이어서 바깥쪽이 터져요
  quake: { secs: 1.05, gap: 0.65, k: 3.2, n: 2, big: true, near: 4.6, r: [0, 2.4, 4.6, 6.8], show: 0.25 }, // 안에서 밖으로 세 겹. 방금 터진 자리로 들어가면 돼요
  half: { secs: 1.05, gap: 0.85, k: 1.7, n: 2, more: 1, big: true, near: 9, side: 1, deep: 9, long: 18 },  // 선 하나로 땅을 갈라, 서 있는 쪽을 통째로 베어요
  rows: { secs: 1.1, gap: 0.8, k: 3, n: 2, big: true, near: 9, wide: 1.7, long: 15 },                      // 줄무늬. 홀수 줄이 터지고 짝수 줄이 터져요
  seek: { secs: 0.95, every: 0.35, k: 0.95, n: 6, more: 1, near: 9, r: 1.25, ahead: 0.7 },                 // 발밑을 쫓아와요. 셋에 하나는 뛰어가는 앞쪽을 노려요
  twin: { secs: 0.95, again: 0.85, every: 0.8, k: 1.3, n: 4, near: 9, r: 1.3, ahead: 0.8, side: 2.1 },     // 지금 자리와 곧 있을 자리에 한꺼번에
  slits: { secs: 0.95, every: 0.09, k: 3.5, n: 1, lines: 6, more: 1, near: 9, wide: 0.35, long: 14 },      // 가는 금이 차례로 그어지고, 한순간에 다 베여요
  zigzag: { secs: 0.95, every: 0.13, pace: 0.15, k: 1.7, n: 3, more: 1, near: 9, wide: 0.75 },             // 길을 먼저 긋고, 그 위를 번개처럼 지나가요
  leap: { track: 0.75, lock: 0.55, gap: 0.62, k: 3.1, k2: 2.3, n: 2, big: true, near: 9, r: 1.9, far: 4.8, run: 4.4, up: 2.6 }, // 따라다니던 자리가 멈추면 그리로 뛰어내려요. 그 뒤로는 그의 곁이 안전해요
  cross: { secs: 1.05, gap: 0.75, k: 3, n: 2, big: true, near: 5.4, wide: 0.5, long: 9, wideAt: 3.4 },     // 여섯 갈래(멀면 여덟), 이어서 그 사이
};

// 보스마다 쓰는 기술: '처음부터 쓰는 것|체력이 절반 아래일 때 더하는 것'. 적힌 차례대로 돌아가고, 사이마다 그 보스의 잔 공격이 하나씩 들어가요
// 지역마다 다섯이고 다섯째는 셋을 들고 시작해요. 같은 지역 안에서는 겹치지 않고, 이웃 지역의 같은 자리와도 달라요
const KITS = [
  ['leap|twin', 'half twin|outin', 'zigzag slits|cross', 'quake leap|rows', 'outin zigzag seek|half'],             // 1 대나무숲
  ['rows zigzag|twin', 'seek donut|twin', 'slits half|cross', 'zigzag slits|donut', 'quake leap rows|half'],       // 2
  ['zigzag leap|rows', 'half twin|rows', 'seek cross|quake', 'donut cross|half', 'leap half outin|cross'],         // 3
  ['cross zigzag|slits', 'quake leap|outin', 'donut half|rows', 'twin slits|zigzag', 'slits donut quake|cross'],   // 4
  ['half leap|zigzag', 'seek donut|rows', 'outin twin|slits', 'cross rows|donut', 'zigzag half seek|outin'],       // 5
  ['quake rows|leap', 'cross twin|half', 'zigzag slits|seek', 'donut outin|rows', 'slits quake cross|donut'],      // 6
  ['zigzag twin|outin', 'half rows|outin', 'seek donut|slits', 'cross leap|zigzag', 'rows half leap|quake'],       // 7
  ['quake twin|leap', 'seek twin|rows', 'outin zigzag|slits', 'donut half|cross', 'cross seek quake|leap'],        // 8
  ['rows leap|seek', 'twin quake|outin', 'cross seek|twin', 'slits zigzag|donut', 'donut seek slits|rows'],        // 9
  ['leap half|quake', 'seek twin|cross', 'rows outin|donut', 'zigzag cross|leap', 'half rows leap|outin'],         // 10
  ['rows cross|twin', 'leap quake|outin', 'seek slits|donut', 'outin zigzag|half', 'donut cross quake|slits'],     // 11
  ['half donut|cross', 'rows zigzag|leap', 'slits twin|rows', 'zigzag twin|slits', 'quake rows half|leap'],        // 12
  ['zigzag leap|quake', 'leap twin|half', 'outin half|rows', 'slits cross|seek', 'cross zigzag slits|outin'],      // 13
  ['leap seek|twin', 'zigzag twin|outin', 'donut rows|seek', 'quake half|leap', 'rows leap zigzag|quake'],         // 14
  ['twin quake|half', 'seek donut|twin', 'quake slits|leap', 'outin zigzag|cross', 'half slits outin|seek'],       // 15
  ['leap quake|rows', 'slits zigzag|rows', 'half donut|cross', 'zigzag rows|leap', 'cross leap rows|donut'],       // 16
  ['zigzag half|cross', 'twin slits|outin', 'rows half|outin', 'seek cross|slits', 'quake outin half|seek'],       // 17
  ['leap twin|zigzag', 'donut seek|twin', 'cross leap|slits', 'rows quake|twin', 'slits donut cross|zigzag'],      // 18
  ['zigzag cross|leap', 'outin slits|half', 'seek twin|donut', 'quake seek|leap', 'donut leap half|rows'],         // 19
  ['slits rows|cross', 'zigzag half|twin', 'outin cross|donut', 'half quake|leap', 'cross slits half|zigzag'],     // 20
];
// 난입 고수와 탑의 고수는 가벼운 것 하나씩이에요
const GUESTS = { 강이루: 'zigzag', 연하린: 'outin', 마휘: 'cross', 석파: 'quake', 설무: 'donut', 뇌광: 'seek', 초련: 'rows', 고탄: 'leap' };

// 마지막 발악에서 하는 말. 지역의 다섯째 보스마다 하나
const LAST = [
  '아직 안 끝났다. 여기서 물러날 곳은 나도 없다!', '이 다리만은 내줄 수 없네. 끝까지 서 있겠네!', '방주가 제 뜰에서 무릎을 꿇을 성싶으냐!', '빙궁의 겨울은 아직 끝나지 않았다.', '이렇게 즐거운 싸움을 벌써 끝낼 성싶으냐!',
  '천마라는 이름이 여기서 끝날 줄 아느냐!', '왕은 등을 보이지 않는다. 더 가까이 오너라!', '이 산이 다 타도록 나는 물러서지 않는다.', '내 꽃밭에서 쓰러질 사람은 내가 아니란다.', '배가 가라앉아도 나는 안 내린다!',
  '이 강에서 무릎 꿇어 본 적이 없네. 오늘도 마찬가지일세!', '짐은 두 번 쓰러지지 않는다!', '맹을 무너뜨린 손이다. 너 하나를 못 꺾을 것 같으냐!', '초원의 족장은 서서 끝을 본다!', '내가 쓰러지면 이 마을은 누가 지키겠나!',
  '용께서 보고 계신다. 물러설 수 없다!', '이 문은 내가 선 동안 열리지 않는다!', '신선도 이기고 싶을 때가 있다. 끝까지 상대해 주마.', '하늘이 무릎 꿇는 것을 보겠다는 것이냐!', '이 한 판을 백 년 기다렸다. 끝까지 가자.',
];

const ids = (s) => (s || '').split(' ').filter((id) => SHAPE[id]);
// 악몽과 지옥(depth.js): 절반 아래에서 나오던 것을 처음부터 쓰고, 절반 아래에서는 하나를 더 얹어요. 그 하나는 그가 안 쓰던 것이고, 바로 앞 보스와 앞 지역의 같은 자리와는 달라요
// 빠른 것이 하나도 없던 보스는 빠른 것을, 큰 것이 하나도 없던 보스는 큰 것을 얻어요
export const FAST = ['seek', 'twin', 'slits', 'zigzag'];
const EXTRA = KITS.reduce((all, row, z) => { all.push(row.reduce((r, say, n) => {
  const own = ids(say.replace('|', ' ')), no = [...own, r[n - 1], z ? all[z - 1][n] : ''], every = Object.keys(SHAPE), slow = every.filter((id) => !FAST.includes(id)), pool = own.some((id) => FAST.includes(id)) ? own.some((id) => slow.includes(id)) ? every : slow : FAST, from = z * 3 + n * 4;
  r.push(pool.map((_, k) => pool[(from + k) % pool.length]).find((id) => !no.includes(id))); return r;
}, [])); return all; }, []);
// 보스 하나의 차림. light: 난입 고수와 탑의 고수, last: 마지막 발악에서 하는 말(없으면 발악도 없어요)
export function kitOf(D, test = '') {
  const light = !!(D.rival || D.trial), deep = light ? 0 : D.deep || 0, i = D.stage || 0, zone = Math.floor(i / 5), n = i % 5, say = light ? GUESTS[D.name] || 'outin' : (KITS[zone] || KITS[0])[n] || 'outin|half';
  const [base, more] = (test ? `${test}|${test}` : say).split('|');
  if (deep) return { light, deep, zone: zone + deep, first: false, base: ids(`${base} ${test ? '' : more}`), more: test ? '' : EXTRA[zone][n], last: n === 4 ? LAST[zone] || ' ' : ' ' }; // 깊은 단계는 누구든 마지막 발악을 해요. 할 말이 없는 보스는 울부짖기만 해요
  return { light, zone: light ? 0 : zone, first: !light && i === 0, base: ids(base), more: ids(more)[0] || '', last: !light && n === 4 ? LAST[zone] || '' : '' };
}
