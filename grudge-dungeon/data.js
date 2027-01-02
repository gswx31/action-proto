/* 마왕성 정복기 시안: 표만 모아 둔 파일. 숫자는 전부 어림이라 해 보고 고친다. */
'use strict';
const SLOTS = { w: '무기', a: '갑옷', h: '투구', g: '장갑', r: '반지' };
const RAR = ['일반', '고급', '희귀', '영웅', '전설'];
const RMUL = [1, 1.12, 1.28, 1.5, 1.8];
const WTYPE = {
  sword: { n: '검', aps: 1, mul: 0.92 },
  dagger: { n: '단검', aps: 1.75, mul: 0.48 },
  axe: { n: '도끼', aps: 0.6, mul: 1.5 },
  mace: { n: '철퇴', aps: 0.78, mul: 1, stun: 15 },
  spear: { n: '창', aps: 0.95, mul: 0.88 },
  scythe: { n: '낫', aps: 0.7, mul: 1.2 },
  bow: { n: '활', aps: 1.15, mul: 0.78 },
  staff: { n: '지팡이', aps: 0.75, mul: 0.72 },
};
// 무기마다 다른 싸움법: [이름, 카드에 적는 한 줄, 숫자]. 하는 일은 field.js 에서 art 로 시작하는 것들
// c: 빛깔, k: 전투력을 셈할 때 싸움법을 치는 몫(그만큼 WTYPE 의 mul 을 낮춰 두었다), big: 다 모은 채로 스킬이나 필살기를 쓰면 커지는 배수
const ART = {
  sword: ['되받아 베기', '피한 직후 크게 벰', { c: '#ffce5a', k: 1.09, big: 1.35, r: 1.5, dmg: 2.5, arc: 300, t: 3, spd: 1.25 }], // t초 동안 빠르고, 그 사이 첫 공격이 크다
  dagger: ['배후', '등 뒤에서 치면 반드시 치명타', { c: '#ea8cff', k: 1.25, big: 1.35, dmg: 1.3, back: 110, v: 1.1 }], // back: 적이 보는 쪽에서 이만큼(도) 넘게 돌아간 자리가 등 뒤다
  axe: ['피의 회전', '연속 처치로 크고 빠르게', { c: '#ff5a86', k: 1.2, big: 1.35, n: 8, t: 3, r: 0.07, spd: 0.05, far: 1.55, wave: 0.6 }], // 다 차면 휘두를 때마다 far배까지 충격파
  mace: ['힘 모으기', '멈춘 뒤 첫 공격이 지진', { c: '#ffc46a', k: 1.25, big: 1.35, t: 0.55, keep: 0.4, aim: 1.35, r: 1.9, dmg: 2.4, stun: 1 }], // keep: 걸어도 힘이 남아 있는 시간
  spear: ['창끝', '먼 적에게 피해 +70%, 관통', { c: '#8fe6ff', k: 1.25, big: 1.35, from: 0.65, dmg: 1.7, far: 1.5 }], // from: 사거리의 이만큼부터가 창끝이다
  scythe: ['영혼 거두기', '8개 모으면 대수확', { c: '#cfe4ff', k: 1.125, big: 1.35, n: 8, life: 8, cap: 24, pick: 30, r: 190, dmg: 3, heal: 4 }],
  bow: ['조준', '멈춰 서면 빠르고 멀리 쏨', { c: '#ffe08a', k: 1.22, big: 1.35, t: 0.3, spd: 1.7, walk: 0.8, r: 1.25 }],
  staff: ['불씨', '3개가 쌓이면 폭발', { c: '#ffa23a', k: 1.46, big: 1, n: 3, life: 6, r: 74, dmg: 1.5, gap: 0.1, cap: 4, far: 230 }], // gap초마다 cap개까지 터진다. far: 스킬을 쓰면 여기까지의 불씨가 한꺼번에 터진다
};
const FIN = { n: 3, dmg: 1.35, r: 1.3, kb: 1.7 }; // 세 번째 공격은 크게 들어간다
// 날아가고 부딪히고 터지는 것. 하는 일은 field.js 의 '날아가고 부딪히고 터진다'
// hp: 한 방에 더 많이 쓰러지는 만큼 졸개의 체력에 곱한다, push: 세 번째 공격이 더 미는 배수, least: 세 번째 공격은 적어도 이만큼 민다(멈출 때까지 이 수를 9로 나눈 만큼 밀린다)
// fly 날아가는 몸. over 남은 체력의 이 배수를 넘게 맞으면 날아간다, v [졸개, 정예] 빠르기, r 몸이 치는 넓이, n 몸 하나가 치는 수, dmg 공격력의 몇 배, kb 맞은 적을 미는 힘, cap 한꺼번에 나는 수, deep 몇 번까지 이어지는지, word 이만큼 이어지면 이름이 뜬다, ult 그때 차는 필살기
// slam 벽에 박기. v 이보다 빠르게 닿아야 박힌다, stun 과 gap 은 [졸개, 정예]: 기절(초), 다시 박힐 때까지(초)
// keg 터지는 것. num 한 층에 몇 개, fuse 치직거리는 시간, next 옆의 것이 이어서 터지기까지, dmg [졸개, 정예, 파수꾼], crowd 저절로 사냥할 때 이만큼 모여야 노린다
// stop [맞은 수, 멈칫하는 시간]: 많이 칠수록 무겁다, many 이만큼 맞으면 들어간 피해를 한 번만 크게 적는다, fell 정예를 쓰러뜨린 순간의 [멈칫, 느린 시간], small 졸개의 작은 숫자가 떠 있는 시간
// mass 몰살. t초 안에 n마리, more 마리부터는 시간도 느려진다
const HIT = {
  hp: 1.1, push: 1.25, least: 380, lean: 0.14,
  fly: { over: 1.6, v: [640, 470], T: 0.42, r: 15, n: 3, dmg: 0.7, kb: 320, cap: 14, deep: 2, word: 5, ult: 8 },
  slam: { v: 50, dmg: 1.2, stun: [0.8, 0.5], gap: [0.4, 3] },
  keg: { num: [3, 5], r: 105, fuse: 0.45, next: 0.16, dmg: [3.5, 1.5, 0.6], crowd: 4 },
  stop: [[10, 0.07], [6, 0.05], [3, 0.03]], many: 4, fell: [0.1, 0.25], small: 0.45,
  mass: { t: 0.35, n: 8, ult: 10, more: 15, slow: 0.2 },
};
// 지역마다 터지는 것 하나. c 빛깔, kb 바깥으로 미는 힘, dmg 피해 배수, burn 불바다가 남는 시간, pike 튀어 나가는 창의 수, ice 얼어붙는 시간(얼린 것은 다음의 센 한 방에 깨진다. 그래서 피해는 작다)
const KEG = [
  { n: '화약통', c: '#ffb04a', kb: 560, dmg: 1 },
  { n: '기름 등잔', c: '#ffd05a', kb: 260, dmg: 1, burn: 4 },
  { n: '창 거치대', c: '#dfe8f2', kb: 260, dmg: 1, pike: 8 },
  { n: '서리 수정', c: '#9fecff', kb: 60, dmg: 0.25, ice: 2 },
];
const PRE = ['녹슨', '금 간', '피 묻은', '검게 탄', '무거운', '날카로운', '악마 사냥꾼의', '성기사의', '이단 심문관의', '용병의', '순례자의', '파수꾼의', '지옥불', '검은'];
const NOUN = { a: ['가죽 갑옷', '사슬 갑옷', '판금 갑옷', '수의'], h: ['두건', '철 투구', '뼈 투구', '가면'], g: ['가죽 장갑', '쇠 장갑', '손아귀', '붕대'], r: ['구리 반지', '은반지', '뼈 반지', '인장'] };

// 옵션: [문구, 최소, 최대]
const AF = {
  atkp: ['공격력 +{v}%', 6, 15], aspd: ['공격 속도 +{v}%', 6, 16], hpp: ['최대 체력 +{v}%', 7, 18], red: ['받는 피해 -{v}%', 4, 9],
  crit: ['치명타 확률 +{v}%', 5, 12], cdmg: ['치명타 피해 +{v}%', 20, 50], ls: ['피해의 {v}% 흡혈', 2, 5],
  bleed: ['공격 시 {v}% 확률로 출혈', 18, 40], bleedDmg: ['출혈 피해 +{v}%', 25, 60], bleedCrit: ['출혈 중인 적에게 치명타 확률 +{v}%', 10, 22], critBleed: ['치명타 시 출혈 {v}중첩', 1, 3],
  bolt: ['3번째 공격마다 번개 (공격력의 {v}%)', 50, 120], boltDmg: ['번개 피해 +{v}%', 30, 70], boltStun: ['번개 적중 시 {v}% 확률로 기절', 20, 45], boltBleed: ['번개 적중 시 출혈 {v}중첩', 1, 3],
  thorn: ['피격 시 반격 (공격력의 {v}%)', 30, 80], thornBleed: ['반격 시 출혈 {v}중첩', 1, 2], thornLs: ['반격 시 체력 {v}% 회복', 1, 2],
  shield: ['8초마다 보호막 (체력의 {v}%)', 8, 18], shDmg: ['보호막이 있는 동안 피해 +{v}%', 20, 45], shCrit: ['보호막이 있는 동안 치명타 확률 +{v}%', 10, 20],
  low: ['체력 40% 이하에서 피해 +{v}%', 30, 70], first: ['적마다 첫 공격 피해 +{v}%', 100, 250], kill: ['10마리 처치마다 체력 {v}% 회복', 5, 11],
  full: ['가방 속 장비 1개당 피해 +{v}%', 4, 9], pot: ['생명 구슬 회복량 +{v}%', 20, 50], gold: ['골드 획득 +{v}%', 15, 40], find: ['장비 등급 확률 +{v}%', 10, 30],
};
// 공격 방식을 바꾸는 옵션. 희귀 이상 장비에는 반드시 하나 붙는다
Object.assign(AF, {
  wave: ['공격할 때마다 검기 발사 (공격력의 {v}%)', 30, 60], twin: ['{v}% 확률로 한 번 더 공격', 20, 40], wide: ['공격 범위 +{v}%', 15, 35],
  frost: ['공격 시 {v}% 확률로 빙결', 10, 22], orbit: ['주위를 도는 칼날 {v}개', 2, 4], corpse: ['처치 시 시체 폭발 (공격력의 {v}%)', 60, 140],
  trail: ['지나간 자리에 불길 (공격력의 {v}%)', 20, 50], meteor: ['4초마다 운석 낙하 (공격력의 {v}%)', 150, 350],
});
const FORM = {
  w: ['wave', 'twin', 'wide', 'frost', 'bleed', 'bolt'], g: ['twin', 'wave', 'wide', 'frost', 'bolt'],
  a: ['trail', 'thorn', 'orbit'], h: ['meteor', 'orbit', 'corpse'], r: ['corpse', 'orbit', 'frost', 'meteor'],
};
const ISFORM = new Set(Object.values(FORM).flat());
const AFSLOT = {
  w: ['atkp', 'aspd', 'crit', 'cdmg', 'ls', 'bleed', 'bleedDmg', 'critBleed', 'bolt', 'boltDmg', 'low', 'first', 'full'],
  a: ['hpp', 'red', 'thorn', 'thornBleed', 'thornLs', 'shield', 'shDmg', 'kill', 'low', 'pot'],
  h: ['hpp', 'red', 'crit', 'bleedCrit', 'boltStun', 'shield', 'shCrit', 'kill', 'find', 'gold'],
  g: ['aspd', 'atkp', 'crit', 'cdmg', 'bleed', 'critBleed', 'bolt', 'boltBleed', 'thorn', 'first'],
  r: ['atkp', 'cdmg', 'ls', 'bleedDmg', 'bleedCrit', 'boltDmg', 'boltStun', 'shDmg', 'thornBleed', 'full', 'find', 'gold'],
};

// 전설: 놀이 방식을 바꾸는 효과 하나씩
const UNI = {
  awl: { s: 'w', t: 'dagger', n: '백 번 찌른 송곳', p: '출혈이 제한 없이 중첩', af: ['bleed', 'aspd'] },
  exec: { s: 'w', t: 'axe', n: '사형 집행인의 도끼', p: '체력 20% 이하인 적 즉시 처치', af: ['atkp', 'cdmg'] },
  hunger: { s: 'w', t: 'sword', n: '굶주린 검', p: '흡혈량 3배, 생명 구슬 효과 없음', af: ['ls', 'low'] },
  bell: { s: 'w', t: 'mace', n: '성당 종망치', p: '3번째 공격마다 기절', af: ['bolt', 'atkp'] },
  storm: { s: 'w', t: 'sword', n: '벼락 맞은 검', p: '2번째 공격마다 번개', af: ['bolt', 'boltDmg'] },
  trident: { s: 'w', t: 'spear', n: '세 갈래 창', p: '찌르기가 세 갈래로 나감', af: ['wide', 'atkp'] },
  reaper: { s: 'w', t: 'scythe', n: '사신의 낫', p: '사방을 한 바퀴 벰', af: ['ls', 'bleed'] },
  volley: { s: 'w', t: 'bow', n: '까마귀 떼', p: '화살 5발을 부채꼴로 발사', af: ['twin', 'aspd'] },
  sun: { s: 'w', t: 'staff', n: '꺼지지 않는 불씨', p: '화염구 폭발 범위 2배', af: ['wide', 'cdmg'] },
  coffin: { s: 'a', n: '빈 관', p: '가방이 비어 있으면 받는 피해 -45%', af: ['hpp', 'kill'] },
  headless: { s: 'h', n: '목 없는 자의 투구', p: '탐험마다 한 번, 죽으면 체력 50%로 부활', af: ['hpp', 'shield'] },
  lantern: { s: 'h', n: '마지막 등불', p: '체력 40% 이하에서 공격 속도 +70%', af: ['crit', 'red'] },
  thief: { s: 'g', n: '도둑왕의 장갑', p: '가방 +3칸', af: ['aspd', 'first'] },
  burst: { s: 'g', n: '핏빛 장갑', p: '치명타가 쌓인 출혈을 한 번에 터뜨림', af: ['crit', 'critBleed'] },
  spite: { s: 'r', n: '타락자의 반지', p: '착용 장비의 마기 1당 피해 +6%', af: ['atkp', 'ls'] },
  greedy: { s: 'r', n: '욕심쟁이의 반지', p: '가방이 가득 차면 피해 +80%', af: ['full', 'find'] },
  eye: { s: 'r', n: '폭풍의 눈', p: '적의 출혈 1중첩당 번개 피해 +20%', af: ['boltDmg', 'bleedDmg'] },
  scale: { s: 'r', n: '왕의 저울', p: '보호막이 깨지면 공격력의 600% 피해', af: ['shDmg', 'cdmg'] },
  echo: { s: 'a', n: '메아리 갑옷', p: '피격 시 사방으로 검기 발사', af: ['thorn', 'hpp'] },
  fang: { s: 'g', n: '사냥개의 송곳니', p: '정예와 보스에게 주는 피해 +60%', af: ['atkp', 'first'] },
  chain: { s: 'r', n: '학살자의 고리', p: '연속 처치가 끊기는 시간 2배', af: ['atkp', 'gold'] },
  // 보스 전용. b 는 지역 번호이고, 그 지역의 보스만 떨어뜨린다
  warden: { s: 'a', b: 0, n: '바르곤의 갑옷', p: '반격 피해 3배', af: ['thorn', 'red'] },
  chalice: { s: 'g', b: 1, n: '모르가의 손', p: '넘친 회복량이 보호막으로 바뀜 (체력의 30%까지)', af: ['ls', 'aspd'] },
  crown: { s: 'h', b: 2, n: '아스카론의 왕관', p: '스킬 재사용 시간 절반', af: ['crit', 'hpp'] },
  devour: { s: 'w', t: 'scythe', b: 3, n: '벨가르의 낫', p: '이번 탐험에서 10마리 처치할 때마다 피해 +1% (최대 100%)', af: ['ls', 'atkp'] },
};

// 적 특성: field.js 에서 움직임과 생김새가 이것으로 갈린다
const TR = {
  def: '방패', eva: '뛰어듦', ref: '가시', vam: '맴돌다 덮침', reg: '되살림', psn: '독을 던짐', big: '들이받음', boom: '터짐',
};
const ZONES = [
  { n: '성문', m: [['지옥 임프', 'eva'], ['뿔 달린 병졸', ''], ['성문 파괴자', 'big'], ['뼈 방패병', 'def'], ['지옥견', 'vam'], ['가시 악마', 'ref'], ['유황 고름', 'boom'], ['산성 거머리', 'psn']], b: ['성문지기 바르곤', ['def', 'big']] },
  { n: '피의 예배당', m: [['피의 사제', 'reg'], ['불타는 광신도', 'boom'], ['고문관', 'ref'], ['검은 기사', 'def'], ['박쥐 악마', 'eva'], ['흡혈귀', 'vam'], ['도살자의 하수인', 'big'], ['독안개 악마', 'psn'], ['타락한 수도병', '']], b: ['피의 대주교 모르가', ['vam', 'reg']] },
  { n: '마왕의 옥좌', m: [['마왕의 친위병', ''], ['흑철 기사', 'def'], ['지옥불 술사', 'psn'], ['처형 악마', 'big'], ['그림자 악마', 'eva'], ['칼날 악마', 'ref'], ['저주 술사', 'reg'], ['용암 악마', 'boom']], b: ['마왕 아스카론', ['ref', 'big']] },
  { n: '심연', m: [['심연의 망령', 'eva'], ['눈먼 병사', ''], ['심연 거인', 'big'], ['돌가죽 파수병', 'def'], ['굶주린 그림자', 'vam'], ['뼈가시 괴물', 'ref'], ['부푼 망자', 'boom'], ['검은 촉수', 'psn'], ['별을 먹는 사제', 'reg']], b: ['해를 삼킨 벨가르', ['vam', 'big']] },
];
// 무리의 짜임. l: [특성, 최소, 최대]를 바탕이 되는 것부터 적는다. from: 이 층부터. 그 지역에 없는 특성이 끼면 건너뛴다
// 특성마다 덤비는 법이 달라서(field.js 의 MOVE) 짜임마다 먼저 칠 것이 달라진다
const SQUAD = [
  { from: 1, l: [['', 10, 12]] },
  { from: 1, l: [['eva', 12, 15]] },
  { from: 1, l: [['eva', 8, 10], ['boom', 3, 4]] },
  { from: 1, l: [['', 7, 8], ['big', 1, 1]] },
  { from: 2, l: [['vam', 6, 7]] },
  { from: 3, l: [['eva', 8, 10], ['psn', 2, 2]] },
  { from: 3, l: [['', 7, 9], ['ref', 2, 2]] },
  { from: 4, l: [['', 7, 8], ['def', 3, 4]] },
  { from: 4, l: [['vam', 4, 5], ['boom', 3, 4]] },
  { from: 5, l: [['', 9, 11], ['reg', 1, 1]] },
  { from: 6, l: [['def', 4, 5], ['psn', 2, 3]] },
  { from: 7, l: [['eva', 9, 11], ['big', 2, 2]] },
  { from: 9, l: [['', 6, 8], ['boom', 3, 4], ['ref', 2, 2]] },
  { from: 12, l: [['def', 4, 5], ['reg', 1, 1], ['psn', 1, 2]] },
  { from: 14, l: [['vam', 5, 6], ['reg', 1, 1]] },
  { from: 16, l: [['big', 2, 3], ['boom', 3, 4], ['eva', 5, 6]] },
  { from: 21, l: [['', 6, 7], ['def', 3, 3], ['psn', 2, 2], ['reg', 1, 1]] },
];
// 층의 끝을 지키는 파수꾼. 지역마다 셋, 자리(place.js)마다 하나. n 이름, b 생김새로 빌려 올 특성, p 차례로 쓰는 기술(field.js 의 PAT), c 빛깔, s 나타날 때 하는 말
const LORDS = [
  [
    { n: '쇠뿔 고르드', b: 'big', p: ['rush', 'donut', 'chase'], c: '#ff8a4a', s: '뿔이 근질거리던 참이다.' },
    { n: '성벽지기 우르', b: 'def', p: ['rock', 'leap', 'cross'], c: '#d8b48a', s: '돌 하나에 하나씩 묻어 주마.' },
    { n: '칼 가는 메즈', b: 'ref', p: ['sheath', 'half', 'fan'], c: '#cfd6dc', s: '마침 날을 다 갈았다.' },
  ], [
    { n: '길 잃은 엘름', b: 'reg', p: ['twin', 'cross', 'chase'], c: '#ff8a7a', s: '같이 걷자. 이 길에는 끝이 없다.' },
    { n: '관지기 오벨', b: 'def', p: ['coffin', 'donut', 'fan'], c: '#8fc0a8', s: '빈 관이 하나 남았는데.' },
    { n: '고해를 삼킨 베린', b: 'boom', p: ['ember', 'fan', 'twin'], c: '#ffb04a', s: '네 죄는 벌써 내가 먹었다.' },
  ], [
    { n: '근위대장 하르트', b: '', p: ['hunt', 'rush', 'fan'], c: '#ffce5a', s: '전열, 앞으로.' },
    { n: '처형관 바스크', b: 'big', p: ['half', 'leap', 'donut'], c: '#ff5a4a', s: '목을 빼라. 금방 끝난다.' },
    { n: '금고지기 골로드', b: 'def', p: ['board', 'rock', 'donut'], c: '#ffd84a', s: '내 것에 손댄 손부터 내놔라.' },
  ], [
    { n: '틈새의 사울', b: 'big', p: ['rift', 'cross', 'hunt'], c: '#a99cff', s: '틈은 늘 발밑에서 벌어진다.' },
    { n: '별 줍는 이르마', b: 'reg', p: ['star', 'board', 'twin'], c: '#ffe28a', s: '네 눈도 예쁘게 떨어지겠지.' },
    { n: '등불지기 넬', b: 'eva', p: ['lamp', 'chase', 'star'], c: '#9fe0ff', s: '불을 꺼라. 바다가 깬다.' },
  ],
];
// 층의 할 일. n 화면에 뜨는 이름, w 6층 꼴부터 뽑힐 무게. 하는 일은 field.js 의 taskStep
// seal: num 봉인석 수, hp 졸개 몇 마리 몫인지, blast 깨질 때 휩쓰는 거리. hold: r 진의 크기, time 채우는 시간(초), cap 한꺼번에 몰리는 수, wave 몰려오는 횟수
// run: wait 불길이 일기까지(초), v 불길의 빠르기 [처음, 끝], burn 불 속에서 0.5초마다 잃는 체력의 몫
const TASK = {
  sweep: { n: '토벌', w: 35 },
  seal: { n: '봉인석', w: 25, num: 3, hp: 14, blast: 130 },
  hold: { n: '의식', w: 20, r: 105, time: 24, cap: 34, wave: 8 },
  run: { n: '탈출', w: 20, wait: 3, v: [52, 82], burn: 0.09 },
};
// 지역마다 처음 다섯 층은 차례가 정해져 있다(층의 끝자리). 5층은 파수꾼 둘. 나머지는 바로 앞 층과 겹치지 않게 뽑는다
const TASKAT = { 1: 'sweep', 2: 'seal', 3: 'hold', 4: 'run', 5: 'sweep' };
// 파수꾼 둘이 함께 나오는 층(끝자리). hp 저마다 지니는 체력의 몫, r 불길의 크기, jab 곁에서 거드는 짧은 찌르기를 알리는 시간(초)
const TWIN = { at: 5, hp: 0.65, r: 255, jab: 0.95 };
// 짝을 잃은 파수꾼이 하는 말
const LEFT = {
  '쇠뿔 고르드': '그 녀석 빚은 내가 갚는다.', '성벽지기 우르': '돌 하나 더 쌓을 이유가 생겼군.', '칼 가는 메즈': '좋다. 숫돌은 네 뼈로 하지.',
  '길 잃은 엘름': '또 나 혼자 걷는구나.', '관지기 오벨': '관을 하나 더 짜야겠군.', '고해를 삼킨 베린': '그 죄까지 내가 삼키마.',
  '근위대장 하르트': '전열은 나 하나로 충분하다.', '처형관 바스크': '순서가 바뀌었을 뿐이다.', '금고지기 골로드': '그놈 몫도 이제 내 것이다.',
  '틈새의 사울': '먼저 떨어졌군. 바닥은 멀다.', '별 줍는 이르마': '하나 주웠다. 하나 남았네.', '등불지기 넬': '불이 하나 꺼졌구나.',
};
// 토벌하는 도중에 벽 쪽에서 들이치는 약탈대. from 이 층부터, at 토벌이 이만큼 됐을 때, num 졸개 수, warn 벽이 붉어지고 들이치기까지(초), time 이 안에 잡아야 자루를 빼앗는다(초)
const RAID = { from: 3, at: [0.45, 0.6], num: [12, 16], warn: 1, time: 15, mods: ['lava', 'frost', 'blink', 'haste', 'mark'], n: ['성문 약탈대장', '예배당 약탈대장', '옥좌 약탈대장', '심연 약탈대장'] };
// 보스의 마지막 발악: 체력이 얼마 남지 않으면 쉬지 않고 잇달아 쓰는 기술(field.js 의 PAT). 다 쓰면 지쳐 쓰러진다
const RITES = []; // 보스마다 제 기술과 방을 적은 파일(rite1.js ~ rite4.js)이 채운다. 비어 있으면 field.js 의 PAT 과 아래 LAST 로 싸운다
const LAST = [['leap', 'fan', 'rush'], ['twin', 'board', 'ember'], ['sheath', 'hunt', 'half', 'hunt', 'sheath'], ['star', 'lamp', 'cross']];
// 보스의 말. in: 나타날 때, 기술 이름: 그 기술을 쓸 때 가끔, rage: 격노할 때, last: 마지막 발악, out: 쓰러질 때. 기술을 설명하지 않고 성격만 드러낸다
const SAYS = [
  { in: '이 문은 삼 년 동안 한 번도 열리지 않았다.', rush: '비켜서지 마라.', quake: '땅이 먼저 안다.', slam: '무릎 꿇어라.', rage: '문에… 금이 갔다고?', last: '무너져도 문은 문이다.', out: '들어가라. 나올 문은 없다.' },
  { in: '어서 오세요. 마침 잔이 비었습니다.', call: '형제들이여, 식사 시간입니다.', twin: '기도하세요. 짧게.', lanes: '줄을 서세요. 차례가 옵니다.', rage: '내 피를… 흘리게 했군요.', last: '왕이시여, 남은 피를 다 드립니다.', out: '왕께서… 들으셨습니다.' },
  { in: '또 하나 왔군. 무기는 거기 두어라.', half: '왕 앞이다.', hunt: '어디로 갈 셈이냐.', sheath: '고개를 들어라.', rage: '일어서 본 것이 얼마 만인가.', last: '비워 줄 자리는 없다.', out: '해는… 내가 가져간 것이 아니다.' },
  { in: '작은 불빛이 제 발로 왔구나.', star: '별도 한입이었다.', rift: '어둠이 먼저 맛을 보겠단다.', cross: '가만히 있으면 금방 끝난다.', lamp: '이리 온. 따뜻하다.', rage: '아직… 배가 고프다.', last: '남은 빛도 마저 다오.', out: '뜨거워… 해가…' },
];
// 타락한 내가 깨어날 때 하는 말
const MINE = ['왜 나만 두고 갔어.', '그 얼굴, 내 얼굴이잖아.', '이번엔 네가 남아.', '돌아온다고 했잖아.'];
const MINE2 = ['둘 다 진짜일 순 없지.', '같은 걸 또 쥐고 왔네.', '그 손버릇, 아직 못 고쳤구나.', '그걸로 한 번 죽어 봤잖아.']; // 같은 무기를 쥐고 다시 만났을 때
// 시안용으로 지어낸 이름. 출시판에서는 실제로 죽은 사람이 들어온다.
const GHOSTS = ['검은고양이', '야근요정', '두부한모', '김도끼', '새벽세시', '초보용사', '한층만더', '감자전', '무과금전사', '돌아갈걸', '붕어빵', '철수아님', '국밥기사', '왼손잡이', '비오는날', '라면물올림'];

// 무기 스킬: 하나씩, 재사용 대기 시간(초)
const WSK = { sword: ['돌진 베기', 6], dagger: ['칼날 부채', 6], axe: ['회오리', 9], mace: ['대지 강타', 8], spear: ['꿰뚫기', 6], scythe: ['영혼 수확', 8], bow: ['화살비', 8], staff: ['불꽃 고리', 7] };
// 필살기: 무기마다 하나. [이름, 이어지는 시간(초)]. 하는 일은 field.js 의 ultStep. 쓰는 동안에는 맞지 않는다
const ULT = { sword: ['난무', 1.5], dagger: ['칼날 폭풍', 1.7], axe: ['피바람', 3], mace: ['대지 붕괴', 1.1], spear: ['천벌', 1.3], scythe: ['사신 강림', 0.95], bow: ['화살 폭우', 2.4], staff: ['종말의 불', 1.7] };
// 등에 멘 무기: 누르면 바꿔 들면서 새로 든 무기의 스킬이 바로 나간다. 하는 일은 field.js 와 game.js 의 bk 로 시작하는 것들. on 을 끄면 무기 하나로 싸운다
// cd 다시 뽑기까지(초), stop 뽑는 순간의 멈칫, inv 안 맞는 시간, lag 뽑고 나서 첫 공격까지, keep 등에 멘 무기의 싸움법이 그대로 남아 있는 시간, near 등이 비었을 때 바닥의 무기가 날아와 붙는 거리
// big, full: 싸움법을 다 채우고 바꿨을 때 그 스킬의 크기와 피해, part: 덜 채우고 바꿨을 때의 피해. hold: 새로 든 무기가 다 찬 채로 있는 시간(초), em: 둘레의 불씨가 이만큼이면 지팡이는 다 찬 것으로 친다
// foe: 등에 무기를 멘 탐험에서 적의 체력(파수꾼과 보스까지). 하나만 놓고 싸울 때 늘어나는 힘만큼이다. reach: 저절로 사냥할 때 뽑을지 재는 거리, wait: 싸움법이 반 넘게 찼으면 기다려 주는 시간(초)
const SWAP = { on: true, cd: 5, stop: 0.07, inv: 0.25, lag: 0.18, keep: 6, near: 120, big: 1.35, full: 1.35, part: 0.8, hold: 2.5, em: 5, foe: 1.16, wait: 3, reach: { sword: 170, dagger: 170, axe: 96, mace: 130, spear: 240, scythe: 170, bow: 230, staff: 150 } };
// 처치할 때마다 차는 양(100이면 가득). hit: 보스 체력을 1% 깎을 때마다
// 구르기: 화면을 빠르게 밀고 떼면 그쪽으로 구른다. 구르는 동안에는 맞지 않고, 센 적의 공격을 굴러서 피하면 잠깐 느려지며 필살기가 gain만큼 찬다
// t: 구르는 시간(초), v: 빠르기, cd: 다시 구를 때까지(초), flick: 이보다 짧게 밀어야 구르기(초), min: 이만큼은 밀어야 한다(점)
const ROLL = { t: 0.3, v: 440, cd: 1.4, flick: 0.26, min: 24, gain: 12 };
const FILL = { mob: 2.2, elite: 12, ghost: 16, mine: 16, imp: 8, hit: 1.1 };
// 조합: 공격 방식 옵션 둘을 함께 끼면 저절로 켜진다. 셋을 모으면 최종 진화. [이름, 옵션, 옵션(, 옵션)]. 하는 일은 field.js 의 st.d
const DUO = {
  cross: ['사방 검기', 'wave', 'twin'], frostwave: ['서리 검기', 'wave', 'frost'], bigwave: ['참마 검기', 'wave', 'wide'], bloodwave: ['핏빛 검기', 'wave', 'bleed'], boltwave: ['뇌전 검기', 'wave', 'bolt'], firewave: ['불의 검기', 'wave', 'trail'],
  spin: ['회전 베기', 'twin', 'wide'], shred: ['난도질', 'twin', 'bleed'], twinmeteor: ['쌍둥이 운석', 'twin', 'meteor'],
  bloodmist: ['피보라', 'wide', 'bleed'], blizzard: ['눈보라', 'wide', 'frost'], bigblade: ['거대 칼날', 'wide', 'orbit'], bigmeteor: ['멸망의 운석', 'wide', 'meteor'], bigthorn: ['가시 폭풍', 'wide', 'thorn'],
  icemeteor: ['얼음 운석', 'meteor', 'frost'], icethorn: ['얼음 가시', 'thorn', 'frost'], iceblade: ['서리 칼날', 'orbit', 'frost'], icecorpse: ['얼음 파편', 'corpse', 'frost'],
  bloodburst: ['피의 연쇄', 'bleed', 'corpse'], conduct: ['피뢰침', 'bleed', 'bolt'], bloodblade: ['흡혈 칼날', 'orbit', 'bleed'],
  zapblade: ['번개 칼날', 'orbit', 'bolt'], stormthorn: ['벼락 가시', 'thorn', 'bolt'], boltmeteor: ['벼락 운석', 'meteor', 'bolt'],
  fireblade: ['화염 칼날', 'orbit', 'trail'], pyre: ['화장', 'trail', 'corpse'], lavameteor: ['용암 운석', 'meteor', 'trail'], bladethorn: ['칼날 갑옷', 'thorn', 'orbit'], starfall: ['유성우', 'meteor', 'corpse'],
  // 최종 진화
  swordstorm: ['검의 폭풍', 'wave', 'twin', 'orbit'], thunderlord: ['천둥 군주', 'bolt', 'orbit', 'meteor'], iceage: ['대빙하', 'frost', 'wide', 'meteor'], inferno: ['불바다', 'trail', 'meteor', 'corpse'], bloodlord: ['피의 군주', 'bleed', 'corpse', 'orbit'],
  thornlord: ['가시 군주', 'thorn', 'orbit', 'wide'], soulmarch: ['사신의 행렬', 'wave', 'corpse', 'bleed'], zero: ['절대 영도', 'frost', 'twin', 'corpse'], stormeye: ['폭풍의 눈', 'bolt', 'thorn', 'trail'],
};
// 조합이 하는 일 한 줄. 도감에서는 처음 켜 볼 때까지 이름과 함께 가려 둔다
const DUOP = {
  cross: '검기가 네 방향으로 나감', frostwave: '검기에 맞은 적이 얼어붙음', bigwave: '검기가 크고 멀리 나감', bloodwave: '검기가 되돌아오며 출혈', boltwave: '검기에 맞은 적에게 번개', firewave: '검기가 지나간 자리에 불길',
  spin: '연이은 공격이 둘레를 한 바퀴 벰', shred: '연이은 공격이 쌓인 출혈을 터뜨림', twinmeteor: '운석이 둘씩 떨어짐',
  bloodmist: '세 번째 공격이 출혈을 둘레로 퍼뜨림', blizzard: '세 번째 공격마다 둘레가 얼어붙음', bigblade: '칼날이 크고 멀리 돎', bigmeteor: '운석이 두 배로 커짐', bigthorn: '반격이 두 배로 넓어짐',
  icemeteor: '운석에 맞은 적이 얼어붙음', icethorn: '반격에 맞은 적이 얼어붙음', iceblade: '칼날이 얼어붙은 적을 깨뜨림', icecorpse: '얼어붙은 적이 죽으면 파편이 튐',
  bloodburst: '시체 폭발에 출혈 3중첩', conduct: '번개가 출혈 중인 적 모두에게 이어짐', bloodblade: '칼날로 잡을 때마다 칼날이 늘어남',
  zapblade: '칼날이 닿으면 번개', stormthorn: '반격할 때 번개', boltmeteor: '운석이 떨어지면 사방으로 번개',
  fireblade: '칼날이 불길을 남김', pyre: '처치한 자리에 불길', lavameteor: '운석 자리가 한동안 들끓음', bladethorn: '맞으면 칼날이 사방으로 날아감', starfall: '처치할 때 작은 운석',
  swordstorm: '공격마다 칼날이 검기가 되어 쏟아짐', thunderlord: '운석 대신 벼락 기둥이 잇달아 떨어짐', iceage: '빙산이 떨어져 온 둘레가 얼어붙음', inferno: '불길 속에서 죽은 적이 불기둥이 됨', bloodlord: '핏빛 낫 여섯 자루가 돌며 흡혈',
  thornlord: '몸에 닿는 적이 모두 베임', soulmarch: '처치할 때마다 다음 적에게 낫이 날아감', zero: '얼어붙은 적은 한 번에 깨짐', stormeye: '둘레에 벼락이 끊이지 않음',
};
// 조합을 새로 하나 찾을 때마다 영구히 오르는 공격력(%). 찾은 것은 S.duo
const FIND = 1;
// 공격 방식의 짧은 이름과 빛깔. 조합 도감, 장비에 붙는 표, 모루가 같이 쓴다
const FORMN = {
  wave: ['검기', '#b4c6ff'], twin: ['연격', '#f0e6d2'], wide: ['범위', '#6fe0b0'], frost: ['빙결', '#5cc8ff'], bleed: ['출혈', '#e8493a'], bolt: ['번개', '#ffd84a'],
  trail: ['불길', '#ff6b2b'], thorn: ['반격', '#ff9b45'], orbit: ['칼날', '#9fb4c8'], meteor: ['운석', '#c79bff'], corpse: ['폭발', '#b7d65a'],
};
// 정예가 지니는 힘. 숫자와 하는 일은 elite.js. 앞의 일곱은 34판부터 있던 것이라 차례를 바꾸지 않는다
const MODS = { lava: '용암의', frost: '서리의', blink: '그림자', split: '분열하는', haste: '질주하는', ward: '수호하는', mark: '노리는', link: '사슬의', drum: '북치는', thorn: '가시 돋친' };
// 성소: 닿으면 20초 동안
const SHRINE = { fury: ['분노', '#ff5a3a'], wind: ['질풍', '#8fe0c0'], guard: ['수호', '#74b8ff'], storm: ['폭풍', '#ffd84a'] };
// 연속 처치가 이 수에 닿을 때마다 빨라지고 둘레가 터진다
const COMBO = [[15, '학살'], [40, '대학살'], [80, '지옥도']];
// 전리품 배율: 한 층을 토벌할 때마다 step씩 오르고 귀환하면 처음으로 돌아간다. 골드는 귀환할 때 통째로 곱하고, 장비는 높은 등급이 나올 확률에 곱한다
// danger: 배율이 한 칸 오를 때마다 적이 세지는 몫, hunt: 이만큼 토벌할 때마다 사냥개가 붙는다. 잡거나 귀환할 때까지 다음 층으로도 따라온다
// hell, altar, mine, clean, neat: 지옥문을 이겨 냈을 때, 피의 제단에 바쳤을 때, 타락한 나에게 복수했을 때, 보스와 파수꾼을 한 대도 안 맞고 잡았을 때 max 와 상관없이 더 붙는 배율
// max 를 넘은 뒤로는 한 층에 far 씩, 끝없이 오른다
const LOOT = { step: 0.2, max: 3, far: 0.1, danger: 0.05, hunt: 3, hell: 0.5, altar: 0.3, mine: 0.2, clean: 0.3, neat: 0.1 };
// 맨몸 입장: 집의 것을 하나도 안 들고(레벨, 장비, 훈련, 도감, 마을 사람, 사냥개) 1층부터. from: 이 층을 가 본 뒤부터 단추가 나온다, plus: 처음부터 얹어 주는 배율
// n: 파수꾼이 남기는 장비 수(희귀 이상, 부위가 겹치지 않게), up: 그 장비의 레벨이 층의 몇 배인지, luck: 그때 등급 확률에 더하는 몫(%), pair: 이 파수꾼부터 하나는 지금 낀 것과 조합이 맞는다, fin: [이 층까지는 손에 든 것만으로 최종 진화가 되지 않게 고른다, 이 층부터는 모자란 하나를 준다]
// rich: 처음 [몇 층까지, 졸개가 장비를 떨어뜨리는 배수], anvil: 이만큼 내려갈 때마다 모루가 꼭 있다, exp: 경험치 배수. 레벨이 층수만큼 오르게 맞춘 값
const BARE = { on: true, from: 5, plus: 1, n: 3, up: 1.4, luck: 250, pair: 2, fin: [7, 9], rich: [3, 2], anvil: 3, exp: 1.15 };
// 지옥문: from번 넘게 토벌하면 갈림길에 odds(%)로 열린다. 들어가면 time초를 버티고 지옥 파수꾼을 잡을 때까지 귀환도 계단도 없다. 이기면 전설 하나
// gap: 몰려오는 간격(초), cap: 한꺼번에 있는 수
const HELL = { from: 5, odds: 40, time: 40, gap: 1, cap: 60 };
// 보물 임프: 한 층에 나올 확률(%), 들킨 뒤 달아나는 시간(초). 맞을 때마다 골드를 흘린다
const IMP = { odds: 16, life: 14 };
// 피의 제단: 한 층에 나올 확률(%). 위에 서 있으면 남은 체력의 절반을 바친다
const ALTAR = { odds: 22 };
// 모루: 한 층에 나올 확률(%). 가방 속 장비를 부수고 그 공격 방식을 지금 낀 것에 옮긴다. 하나에 한 번
const ANVIL = { odds: 26 };
// 떠돌이 상인: 한 층에 나올 확률(%)과 물건값. 값에는 (0.6 + 0.2 × 층)을 곱한다. leg: 장비가 전설일 확률(%), plus: 사면 붙는 배율
const SHOP = { odds: 20, heal: 35, gear: 150, legend: 400, luck: 110, leg: 18, plus: 0.3 };
// 보스 전용 전설을 이미 얻은 뒤에 또 나올 확률(%). 처음에는 꼭 나온다
const OWN = 25;
// 전설을 새로 하나 얻을 때마다 영구히 오르는 공격력(%)
const CODEX = 2, BOOKFOE = [25, 0.01]; // BOOKFOE: 도감이 이만큼을 넘으면 하나마다 적의 체력도 이 몫씩 는다
// 훈련: 골드로 사는 영구 성장. [이름, 한 단계에 오르는 값, 최대 단계, 첫 값, 단위]
const TRAIN = { atk: ['공격력', 10, 10, 120, '%'], hp: ['체력', 10, 10, 120, '%'], gold: ['골드 획득', 10, 10, 160, '%'], bag: ['가방', 1, 4, 300, '칸'] };
// 길들인 사냥개: 마왕의 사냥개를 처음 잡으면 얻는다. 그 뒤로 사냥개를 또 잡거나 마을에서 먹이(골드)를 주면 한 단계씩 큰다. 하는 일은 field.js 의 dogStep
// bite: 무는 피해(공격력의 몇 배), up: 한 단계에 오르는 몫, every: 무는 간격(초), v: 달리는 빠르기, cost: 먹이 첫 값
const DOG = { n: '사냥개', max: 20, bite: 0.6, up: 0.08, every: 0.8, v: 240, cost: 60, fire: 5, two: 10, roar: 15, king: 20 };
// 단계마다 할 줄 알게 되는 것 [단계, 문구]
const DOGS = [[1, '장비 물어 오기'], [1, '사망 시 장비 1개 회수'], [DOG.fire, '지옥불 이빨'], [DOG.two, '사망 시 장비 2개 회수'], [DOG.roar, '포효'], [DOG.king, '지옥견']];
// 갇힌 사람들: 적힌 차례대로 한 번에 한 명씩 나온다. 데리고 살아서 귀환하면 마을에 살며 힘을 보태고, 쓰러지면 다시 붙잡혀 간다
// from: 이 층부터 나온다, p: 보태는 것, say: 풀려났을 때 하는 말, look: 생김새(field.js 의 fig). 하는 일은 game.js 와 field.js 의 has('이름')
const FOLK = {
  smith: { n: '대장장이 브람', from: 2, p: '강화 비용 -25%', say: '망치만 쥐여 주게. 은혜는 갚지.', look: { body: '#6a4a30', belt: '#33261c', skin: '#b88a68', hood: '', w: 'mace', wc: '#a8a29a' } },
  herb: { n: '약초꾼 리나', from: 4, p: '생명 구슬 회복량 +50%', say: '여긴 풀 한 포기 없더라고요.', look: { body: '#4f6b3c', skin: '#d8b090', hood: '#3c5a34', cape: '#2e4428', w: '' } },
  thief: { n: '도둑 핀', from: 7, p: '가방 +2칸', say: '자물쇠만 아니었어도 혼자 나갔어.', look: { body: '#33303a', skin: '#c49a7a', hood: '#24222a', w: 'dagger', wc: '#cfd6dc' } },
  knight: { n: '기사 로웬', from: 10, p: '필살기 50% 충전 상태로 입장', say: '검을 빌려 다오. 아직 싸울 수 있다.', look: { body: '#68707e', pad: '#8f98a8', skin: '#c9a184', helm: '#8f98a8', cape: '#28406a', w: 'sword', wc: '#dfe6ee' } },
  hunter: { n: '사냥꾼 카일', from: 13, p: '사냥개 피해 +50%', say: '발소리를 죽여. 놈들은 귀가 밝아.', look: { body: '#5b4a2e', skin: '#b88a68', hood: '#4a3c26', cape: '#3a3020', w: 'bow', wc: '#b08a54' } },
  priest: { n: '사제 세라', from: 17, p: '최대 체력 +20%', say: '기도가 닿았군요.', look: { body: '#cfc6b4', belt: '#b08a34', skin: '#dcb898', hood: '#e6dfd0', cape: '#b8ae9a', w: 'staff', wc: '#ffe9a8' } },
  scholar: { n: '학자 오웬', from: 22, p: '경험치 +30%', say: '성의 기록을 절반은 외웠네. 어서 나가세.', look: { body: '#3e4a6c', belt: '#a08a50', skin: '#cfa88a', hood: '#2e3852', w: '' } },
  bard: { n: '악사 엘로', from: 27, p: '연속 처치 유지 +2초', say: '노래는 나가서 불러 줄게.', look: { body: '#7a3452', belt: '#c9a24a', skin: '#d8b090', hood: '#5c2440', cape: '#c08a34', w: '' } },
  alch: { n: '연금술사 미르', from: 32, p: '장비 등급 확률 +30%', say: '병이 다 깨졌어. 그래도 손은 멀쩡해.', look: { body: '#2f5f62', belt: '#8fe0c0', skin: '#d0a888', hood: '#234a4e', w: 'staff', wc: '#8fe0c0' } },
};
// 갇힌 사람이 한 층에 나올 확률(%)
const CAGE = { odds: 50 };
// 의뢰: 늘 셋(쉬움, 보통, 어려움). 한 번의 탐험에서 채우고 살아서 귀환해야 보상을 받는다. [문구, 진행 표시에 쓰는 짧은 이름, 목표 수, 보상 무게]
const JOBS = [
  { kill: ['악마 {n}마리 처치', '악마', () => 120 + 20 * Math.floor(Math.random() * 6), 1.1], elite: ['정예 {n}마리 처치', '정예', () => 3 + Math.floor(Math.random() * 3), 1.2], ghost: ['타락자 {n}명 처치', '타락자', () => 2, 1.4] },
  { down: ['계단 {n}번 내려가기', '계단', () => 3 + Math.floor(Math.random() * 3), 2], loot: ['전리품 {x} 달성', '전리품', () => 3 + Math.floor(Math.random() * 3), 2.6], horde: ['악마 소굴 토벌', '악마 소굴', () => 1, 2], tomb: ['타락의 방 토벌', '타락의 방', () => 1, 2], vault: ['금고 토벌', '금고', () => 1, 1.8], arena: ['투기장 토벌', '투기장', () => 1, 2.2] },
  { hunt: ['마왕의 사냥개 처치', '사냥개', () => 1, 3], epic: ['영웅 장비 {n}개 획득', '영웅 장비', () => 2, 3], boss: ['보스 처치', '보스', () => 1, 4], hell: ['지옥문 돌파', '지옥문', () => 1, 4] },
];
// 갈림길: 계단마다 다음 층이 다르다
// [이름, 얻는 것, 치르는 것]. 단추와 계단에 얻는 것은 금색, 치르는 것은 붉은색으로 적힌다. 적힌 것은 꼭 지킨다
const KINDS = { horde: ['악마 소굴', '경험치 2배', '적 1.7배'], tomb: ['타락의 방', '영웅 장비', '타락자 셋'], vault: ['금고', '상자 셋', '함정 매복'], arena: ['투기장', '전리품 +0.2', '정예 넷'], gild: ['황금의 방', '골드 3배', '장비 없음'], dark: ['칠흑의 방', '전리품 +0.3', '어둠'], rage: ['광란의 방', '전리품 +0.3', '모두 가속'], rest: ['쉼터', '체력 회복', '전리품 -0.2'], curse: ['저주의 방', '희귀 이상', '피해 1.5배'], hell: ['지옥문', '전설 확정', '귀환 불가'] };
// 위험한 방을 토벌하면 max 와 상관없이 더 붙는 배율. 들어가기 전에 단추의 배율에 더해서 보여 준다
const ROOMUP = { hell: LOOT.hell, dark: 0.3, rage: 0.3, arena: 0.2 };
// 쉼터: 들어갈 때 내는 배율, 떠돌이 상인이 있을 확률(%)
const REST = { fee: 0.2, shop: 50 };
// 갈림길이 셋으로 갈라질 확률(%)과 그때부터의 층
const FORK3 = { from: 3, odds: 40 };
// 그 방의 규칙. 황금: 골드 배수, 칠흑: 보이는 거리, 광란: 적의 빠르기(me는 나)
// exp: 소굴의 경험치 배수, hurt: 저주의 방에서 내가 받는 피해 배수
const ODD = { gold: 3, see: 172, fast: 1.3, me: 1.35, exp: 2, hurt: 1.5 };
// 봉인된 상자: 첫 파수꾼이 남기고, 들고서 토벌할 때마다 자란다. 집에서만 열리고 죽으면 잃는다. [이만큼 토벌한 뒤부터, 등급, 장비 수]
const BOX = [[0, 2, 1], [2, 3, 1], [5, 4, 1], [8, 4, 2], [12, 4, 3]];
const boxAt = (n) => BOX.reduce((m, q, i) => (n >= q[0] ? i : m), 0), boxRar = (n) => BOX[boxAt(n)][1], boxName = (n) => { const q = BOX[boxAt(n)]; return RAR[q[1]] + (q[2] > 1 ? ` ${q[2]}개` : ''); };
// 성이 깨어나는 정도: 적이 이만큼(%) 세질 때마다 눈과 둘레가 붉어진다. 1단계부터 정예가 한 무리 더, 2단계에는 한 무리에 정예가 둘
const WRATH = [[50, '성이 깨어난다'], [100, '성이 깨어났다']];
// 무엇을 얼마나 크게 알리는가(loud.js). 종류: [자리, 글자 크기, 앞서는 차례, 떠 있는 시간(초), 기다리는 시간(초), 빛깔]
// 자리 top 큰 이름(한 번에 하나, 차례가 높은 것이 먼저), line 위 막대 밑의 작은 한 줄. 너무 기다린 큰 이름은 late 로 내려간다
// say 말이 때를 기다리는 시간, word 그 자리에 뜨는 글의 크기, gap 덮쳐 오는 일 사이의 시간(초), pins 화살표 수, tag 평범한 장비의 이름이 보이는 거리와 수, 그리고 발밑으로 치는 거리와 거기서 이름을 보이는 수
// num 피해 숫자: max 한꺼번에 뜨는 수, least 가장 큰 것의 이 몫보다 작으면 적지 않는다, small 보통 숫자의 크기 배율. ring 내 고리의 수와 옅어지는 때(초), faint 늘 켜진 조합의 진하기, rim 사람 둘레의 테
const LOUD = {
  on: true, say: 4, word: 18, gap: 8, pins: 3, tag: [90, 2, 130, 3], num: { max: 16, least: 0.05, small: 0.8 }, ring: [6, 0.15], faint: 0.6, rim: '#fff3d4',
  kind: {
    room: ['top', 27, 3, 1.2, 4], lair: ['top', 27, 3, 1.2, 4], land: ['top', 31, 4, 1.5, 4], open: ['top', 28, 2, 1.5, 4], arms: ['top', 28, 4, 1.8, 4],
    guard: ['top', 31, 8, 1.5, 4], mine: ['top', 31, 8, 1.5, 4], back: ['top', 32, 8, 1.6, 4], last: ['top', 32, 9, 1.4, 4], won: ['top', 32, 9, 1.6, 4], find: ['top', 32, 5, 1.5, 8], legend: ['top', 30, 7, 1.7, 4],
    task: ['line', 0, 0, 1.2, 6], done: ['line', 0, 0, 1.1, 6, '#ffce5a'], neat: ['line', 0, 0, 1.1, 6], fell: ['line', 0, 0, 0.9, 4], free: ['line', 0, 0, 1.1, 6], box: ['line', 0, 0, 0.9, 6], wrath: ['line', 0, 0, 1.2, 8], late: ['line', 0, 0, 0.9, 4],
    dog: ['line', 0, 0, 0.9, 5, '#ff8a6a'], imp: ['line', 0, 0, 0.9, 4, '#ffce5a'], job: ['line', 0, 0, 0.9, 8, '#ffce5a'], power: ['line', 0, 0, 0.9, 4, '#8fe08a'], known: ['line', 0, 0, 0.9, 6, '#ffce5a'], codex: ['line', 0, 0, 0.9, 8, '#ffab3d'], loot: ['line', 0, 0, 0.9, 6, '#ffce5a'],
    tip: ['line', 0, 0, 2, 9], shut: ['line', 0, 0, 0.9, 3, '#ff8a6a'], etc: ['line', 0, 0, 0.9, 5],
  },
};
// 가장 깊이 간 층이 below 보다 얕은 동안, 그 층에 나올 수 있는 특별한 것. 한 층에 하나만, 앞의 것이 먼저다. 여기 없는 층은 누구에게나 같다
// 1층은 손에 쥔 무기와 파수꾼, 2층은 조합의 한쪽을 든 타락자, 3층은 상자나 상인, 4층은 약탈대, 갇힌 사람, 사냥개, 성소. 정예의 힘(power)은 그다음부터
const FIRST = { below: 5, floor: { 1: [], 2: ['ghost'], 3: ['chest', 'shop'], 4: ['raid', 'cage', 'hound', 'shrine'] } };
