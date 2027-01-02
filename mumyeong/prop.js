// 사냥터에 서 있다가 치면 터지는 물건: 화약통, 기름 항아리, 얼음 기둥, 큰 종, 나무, 쇠 깃대, 돌탑, 꽃무더기. 여기에는 표와 숫자만 있어요. 세우고 그리고 터뜨리는 것은 prop_run.js가 해요.
// 적만 다쳐요. 주인공과 동료는 맞지 않아요. 저장하는 것은 없어요. 숫자는 모두 어림이에요.
// 어림한 셈: 보통 사냥터는 1분에 쉰쯤 잡아요. 물건 다섯이 저마다 30초 만에 다시 서고 45초쯤 기다리면 1분에 넷이 터지고, 하나가 두셋을 쓰러뜨리니 1분에 여덟, 곧 여섯에 하나예요.
import { Q } from './core.js';

export const PROPS = {
  on: true,                  // 거짓이면 아무것도 서지 않아요(45판 그대로)
  n: [4, 6], horde: 2, elite: -2, // 한 땅에 서 있는 수, 소굴에서 더 서는 수, 정예에서 덜 서는 수
  apart: 5, near: 9, want: 2, // 서로 떨어진 거리(m), 무리가 선 터에서 이만큼 안(m)에 want개는 있게 해요
  ring: [2.3, 4.6],          // 무리의 터에서 떨어진 거리(m)
  clear: { pad: 4, master: 5.5, path: 1.4, jar: 1.3, hero: 3 }, // 비켜 서는 거리(m): 포탈, 보스 자리, 포탈에서 보스로 가는 길, 항아리와 상자, 다시 설 때 주인공
  again: [25, 35], rise: 0.8, // 터진 뒤 다시 서기까지(초), 솟아나는 시간(초)
  rare: 0.3,                 // 둘째 종류가 서는 몫
  touch: 1,                  // 맞은 적이나 날아가는 적에게서 이만큼 안이면 같이 맞아요(m)
  chain: 0.12,               // 터지는 자리에 든 다른 물건이 뒤따라 터지기까지(초)
  rich: 0.12, boss: 0.02,    // 우두머리와 정예, 보스가 물건 하나에 잃는 끝(전체 체력의 몫)
  many: 5,                   // 한 번에 이만큼 쓰러지면 한꺼번에 잡았을 때의 느려짐을 같이 써요
  auto: { from: 5, with: 3, secs: 1.5, every: 3, next: 0.8, step: 4.6, hp: 0.35 }, // 자동: 이 거리 안(m)의 물건을, 쫓아오는 적이 with 이상일 때, 많아야 secs초 걸어서 써요. 못 쓰고 그만뒀을 때 다시 하기까지와 쓴 뒤 다음 것을 보기까지(초), 걷는 끝(m), 체력이 이 위일 때만
};

// r 닿는 반지름(m), k 전체 체력에서 깎는 몫, secs 이어지는 시간(초), c 빛깔, size 바닥에서 차지하는 반지름(m), high 누르는 자리의 높이(m)
export const PROP = {
  keg: { name: '화약통', c: '#ff8a2a', r: 3.2, k: 0.6, fuse: 0.35, push: 1.7, lift: 0.9, size: 0.62, high: 0.6, link: 5.8 },                 // 심지가 타고 터져요. link: 튄 불씨가 다른 화약통에 닿는 거리
  oil: { name: '기름 항아리', c: '#ffa02e', r: 2.6, k: 0.14, secs: 5, tick: 0.5, keep: 2, touch: 1.1, size: 0.55, high: 0.6 },                // k는 1초에. 불붙은 적은 불에서 나와도 keep초 더 타고, 처음 닿은 적 하나에게 옮겨요
  ice: { name: '얼음 기둥', c: '#9fe6ff', r: 3.4, secs: 2.2, burst: 1.5, k: 0.35, size: 0.6, high: 0.9 },                                     // 언 채로 쓰러지면 burst 안의 적에게 파편이 튀어요
  bell: { name: '큰 종', c: '#ffd36a', r: 6.5, wave: 0.7, secs: 1.6, keep: 6, size: 0.95, high: 1.1 },                                       // 물결이 r까지 가는 시간(초), 기절(초), 다음 한 방이 치명타가 되는 시간(초)
  tree: { name: '나무', c: '#d8f08a', r: 7, wide: 0.8, k: 0.6, fall: 0.5, size: 0.5, high: 1.3 },                                           // 친 사람의 반대쪽으로 쓰러져요. r 길이, wide 폭의 절반
  rod: { name: '쇠 깃대', c: '#9fc4ff', r: 5, k: 0.18, hits: 6, secs: 3, to: 3, size: 0.45, high: 1.3 },                                     // secs초 동안 벼락이 hits번, 한 번에 가까운 적 to명에게
  tower: { name: '돌탑', c: '#ffe2a8', r: 3, wide: 0.6, k: 0.45, lines: 6, roll: 0.42, size: 0.62, high: 0.9 },                             // 돌 여섯이 r까지 굴러가요. 한 적은 한 번만 맞아요
  bloom: { name: '꽃무더기', c: '#ff7fb0', r: 4, secs: 5, open: 0.6, size: 0.6, high: 0.45 },                                               // open: 받는 피해가 느는 몫
};

// 지역마다 [으뜸, 드물게 서는 것, 모습]. 이웃한 지역은 으뜸이 서로 달라요. 모습: 나무는 pine bamboo maple dead peach, 돌탑은 cairn lamp, 꽃은 꽃잎의 빛깔
export const PLACES = [
  ['keg', 'tree', { tree: 'pine' }],          // 객잔 앞길
  ['tree', '', { tree: 'bamboo' }],           // 깊은 대숲
  ['oil', 'bell'],                            // 귀면방 산채
  ['ice', 'tower', { tower: 'cairn' }],       // 설산 고개
  ['bloom', 'tree', { bloom: '#ff3350', tree: 'maple' }], // 핏빛 숲
  ['rod', 'keg'],                             // 마교 총단
  ['tower', 'oil', { tower: 'cairn' }],       // 서역 사막
  ['keg', 'rod'],                             // 불타는 산
  ['bloom', 'tree', { bloom: '#c06aff', tree: 'dead' }], // 독충 골짜기
  ['keg', 'bell'],                            // 동해 해적섬
  ['oil', 'bloom', { bloom: '#ff9ac8' }],     // 큰 강 수채
  ['tower', 'bell', { tower: 'lamp' }],       // 잊힌 황릉
  ['rod', 'tree', { tree: 'dead' }],          // 무너진 무림맹
  ['tower', 'keg', { tower: 'cairn' }],       // 북방 초원
  ['bell', 'bloom', { bloom: '#ff4a3a' }],    // 귀신 마을
  ['rod', 'tree', { tree: 'pine' }],          // 용의 골짜기
  ['oil', 'keg'],                             // 지옥문
  ['bloom', 'tree', { bloom: '#ffa8d0', tree: 'peach' }], // 구름 위 선계
  ['bell', 'rod'],                            // 하늘 궁전
  ['ice', 'tower', { tower: 'lamp' }],        // 검의 무덤
];
export const placeOf = (zone) => PLACES[zone] || PLACES[0];
// 시험: 주소에 ?prop을 붙이면 들머리 가까이에 셋과 두 무리가 서고, ?prop=bell이면 그 종류만, ?prop=all이면 여덟이 다 서요
export const PROP_TEST = Q.has('prop'), PROP_KIND = PROP[Q.get('prop')] || Q.get('prop') === 'all' ? Q.get('prop') : '';
