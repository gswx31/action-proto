// 고유 무기: 스테이지마다 거기서만 나오는 무기가 하나씩이에요. 무기 칸의 전설, 신화, 불멸은 모두 이 무기예요(data.js의 uniqOf). 그림과 피해는 uniq_run.js가 내요.
// n 이름 앞 글자(뒤에는 캐릭터의 무기 이름이 붙어요), c 빛깔, on 언제, v 그 값, fx 무엇을(아래 EFF), name 화면에 적는 이름
// on: hit 맞힐 때 v의 확률, every 공격 v번마다, crit 치명타(v초에 한 번까지), kill 처치할 때 v의 확률, skill 스킬을 쓸 때(v초에 한 번까지), time 싸우는 동안 v초마다
// 피해는 적지 않아요. 얼마나 자주 터지는지에 맞춰 아래에서 셈하니까, 어느 무기든 그 지역에서는 비슷하게 세요
// 이 파일은 data.js를 불러오지 않아요(서로 물려요)
import { FAR } from './far.js';
const pc = (v) => `${+(v * 100).toFixed(1)}%`;
// hits 때리는 수, m 힘의 몫(여럿을 때리면 작게, 하나만 때리면 크게), r 넓이(m), 나머지는 덤이에요: stun 기절 초, cold 느려지는 초, burn 불타는 초, tox 중독, open 받는 피해가 느는 몫, heal 체력을 채우는 몫, atk 공격력이 오르는 몫, secs 이어지는 초
export const EFF = {
  boom: { hits: 1, m: 0.85, r: 2.4 },               // 펑 터지기
  fire: { hits: 1, m: 0.7, r: 2.2, burn: 3 },       // 불길
  ice: { hits: 1, m: 0.75, r: 2.4, cold: 2 },       // 얼어 터지기
  venom: { hits: 1, m: 0.7, r: 2.4, tox: 8 },       // 독 폭발
  palm: { hits: 1, m: 0.8, r: 3 },                  // 거대한 손바닥
  petal: { hits: 3, m: 0.8, r: 3.2 },               // 둘레의 꽃잎 폭풍
  spike: { hits: 4, m: 0.9, r: 6 },                 // 적의 발밑에서 솟기
  claw: { hits: 3, m: 0.9, r: 2.4 },                // 발톱 자국 셋
  cuts: { hits: 10, m: 1.15, r: 6 },                // 한 적을 마구 베기
  echo: { hits: 1, m: 1.2, r: 6 },                  // 잔상이 한 번 더
  wolf: { hits: 2, m: 1, r: 6 },                    // 그림자 짐승이 물기
  snake: { hits: 5, m: 1, r: 6.5, tox: 3 },         // 튕기는 독사
  knives: { hits: 6, m: 1, r: 6.5 },                // 튕기는 칼날
  wave: { hits: 1, m: 0.85, r: 7 },                 // 앞으로 날아가는 초승달
  waves: { hits: 2, m: 0.8, r: 5 },                 // 사방으로 검기
  needles: { hits: 2, m: 0.8, r: 5.5 },             // 사방으로 침
  lance: { hits: 1, m: 0.85, r: 9 },                // 한 줄로 꿰뚫기
  pillars: { hits: 1, m: 0.85, r: 7, cold: 1.5 },   // 앞으로 줄지어 솟는 기둥
  quake: { hits: 1, m: 0.6, r: 4, stun: 0.8 },      // 땅울림
  roar: { hits: 1, m: 0.45, r: 5, stun: 1.4 },      // 포효
  crack: { hits: 1, m: 0.55, r: 2.8, open: 0.2 },   // 맞은 적이 더 아파해요
  snow: { hits: 3, m: 0.7, r: 5, cold: 2.5 },       // 눈보라
  storm: { hits: 6, m: 0.85, r: 2.6 },              // 회오리
  whirl: { hits: 3, m: 0.65, r: 5.5 },              // 끌어모으기
  bomb: { hits: 3, m: 0.85, r: 2.3 },               // 폭탄
  sword: { hits: 1, m: 0.85, r: 3 },                // 하늘에서 거대한 검
  rock: { hits: 1, m: 0.85, r: 3 },                 // 하늘에서 큰 덩이
  wheel: { hits: 1, m: 0.85, r: 3 },                // 하늘에서 거대한 표창
  arrows: { hits: 10, m: 0.95, r: 5.5 },            // 화살비
  swords: { hits: 10, m: 0.95, r: 5.5 },            // 검 비
  dragon: { hits: 6, m: 0.8, r: 10 },               // 용이 휩쓸기
  disc: { hits: 6, m: 0.8, r: 10 },                 // 거대한 표창이 구르기
  bolt: { hits: 5, m: 0.95, r: 5 },                 // 적에서 적으로 튀는 번개
  doom: { hits: 1, m: 0.6, r: 12 },                 // 보이는 적 모두에게 벼락
  shade: { hits: 6, m: 1, r: 7 },                   // 분신이 함께 공격
  orbs: { hits: 8, m: 0.85, r: 2.8 },               // 둘레를 도는 불덩이
  blades: { hits: 8, m: 0.85, r: 2.8 },             // 둘레를 도는 칼날
  pool: { hits: 8, m: 0.75, r: 2.8, tox: 2 },       // 독 웅덩이
  thorns: { hits: 8, m: 0.85, r: 2.8 },             // 가시밭
  array: { hits: 8, m: 0.85, r: 3 },                // 땅에 꽂힌 검진
  pet: { hits: 6, m: 1, r: 6, tox: 2 },             // 독사 소환
  drink: { hits: 1, m: 0.5, r: 6, heal: 0.02 },     // 체력 빨아들이기
  moon: { hits: 0, m: 0, r: 0, atk: 0.3, secs: 6 }, // 몇 초 동안 공격력 증가
};
const ROW = [
  // 1 객잔 앞길
  ['만금', '#ffd24a', 'kill', 0.2, 'boom', '은자 폭발', { coin: 6 }], ['열화', '#ff7a2a', 'hit', 0.15, 'fire', '불길'], ['홍화', '#ff7fa6', 'crit', 1.2, 'petal', '꽃잎 폭풍'], ['진산', '#d9a066', 'every', 7, 'quake', '땅울림'], ['호왕', '#ffb13a', 'every', 5, 'claw', '호랑이 발톱'],
  // 2 깊은 대숲
  ['취죽', '#7fe07a', 'time', 3, 'spike', '죽창 솟음'], ['청사', '#3fe0b0', 'hit', 0.1, 'snake', '독사'], ['신월', '#cfe0ff', 'every', 4, 'wave', '초승달 검기'], ['묵광', '#9aa4c8', 'every', 12, 'cuts', '연속 베기'], ['파암', '#e8c98a', 'every', 8, 'crack', '방어 파괴'],
  // 3 귀면방 산채
  ['관일', '#ffe27a', 'hit', 0.15, 'lance', '꿰뚫는 빛'], ['귀화', '#7ad0ff', 'time', 8, 'orbs', '도깨비불'], ['굉천', '#ff9a3a', 'skill', 2, 'bomb', '폭탄'], ['거령', '#a8c0e8', 'skill', 3, 'sword', '거대한 검'], ['노호', '#ffa04a', 'time', 8, 'roar', '호랑이 포효'],
  // 4 설산 고개
  ['설풍', '#e6f6ff', 'time', 5, 'snow', '눈보라'], ['설붕', '#a8e4ff', 'every', 9, 'rock', '얼음덩이'], ['빙벽', '#7fd0ff', 'every', 7, 'pillars', '얼음 기둥'], ['쌍영', '#b8d8ff', 'hit', 0.3, 'echo', '잔상 공격'], ['빙하', '#5fc8ff', 'kill', 0.35, 'ice', '얼음 폭발'],
  // 5 핏빛 숲
  ['야랑', '#ff7a5a', 'time', 2.5, 'wolf', '늑대 그림자'], ['흡혼', '#ff4a7a', 'hit', 0.12, 'drink', '흡기'], ['낙화', '#ff9ac0', 'skill', 3, 'whirl', '꽃잎 소용돌이'], ['홍월', '#ff5a4a', 'time', 14, 'moon', '붉은 달'], ['적룡', '#ff3a2a', 'every', 14, 'dragon', '붉은 용'],
  // 6 마교 총단
  ['붕산', '#b09ac8', 'every', 9, 'rock', '거대한 바위'], ['추성', '#ffcf7a', 'skill', 2.5, 'arrows', '화살비'], ['흑영', '#8a7ac8', 'hit', 0.1, 'shade', '그림자 분신'], ['흑뢰', '#b06aff', 'hit', 0.14, 'bolt', '검은 번개'], ['천벌', '#fff0a8', 'time', 12, 'doom', '하늘의 벼락'],
];
for (const r of FAR) for (const w of r.uniq) ROW.push([w.n, w.c, w.on, w.v, w.fx, w.name, w.more]); // 7지역부터는 far.js에 있어요
export const UNIQ = ROW.map(([n, c, on, v, fx, name, more]) => ({ ...EFF[fx], n, c, on, v, fx, name, ...more }));
// 1초에 몇 번쯤 터지는지(어림)와 지역마다 고유 무기가 1초에 내는 몫(공격력의 몇 배). 전체를 세게, 약하게 할 때는 여기만 고쳐요
const RATE = { hit: (v) => 2.2 * v, every: (v) => 2.2 / v, crit: (v) => Math.min(0.6, 1 / v), kill: (v) => 0.6 * v, skill: (v) => Math.min(0.5, 1 / v), time: (v) => 1 / v };
const SHARE = [0.7, 0.8, 1, 1.2, 1.5, 1.8], by5 = (v) => Math.max(1, Math.round(v * 20)) / 20;
UNIQ.forEach((u, i) => { const z = Math.floor(i / 5); u.k = u.hits ? by5(((z < 6 ? SHARE[z] : 1.8 + 0.06 * (z - 5)) * u.m) / RATE[u.on](u.v) / u.hits) : 0; }); // 한 번 때리는 세기
const WHEN = { hit: (v) => `공격 시 ${pc(v)} 확률로`, every: (v) => `공격 ${v}번마다`, crit: () => '치명타 시', kill: (v) => (v < 1 ? `처치 시 ${pc(v)} 확률로` : '처치 시'), skill: () => '스킬 사용 시', time: (v) => `${v}초마다` };
export function uniqSay(i, k = 1, u = UNIQ[i]) { // 특수 효과를 적은 글. k는 등급의 배수, u는 별이 붙어 달라진 숫자(soul.js)
  const L = [`${WHEN[u.on](u.v)} ${u.name}`]; if (u.hits) L.push(`공격력의 ${pc(u.k * k)} 피해${u.hits > 1 ? ` ${u.hits}회` : ''}`); if (u.atk) L.push(`${u.secs}초 동안 공격력 +${pc(u.atk * k)}`);
  if (u.stun) L.push(`기절 ${u.stun}초`); if (u.cold) L.push('느려짐'); if (u.burn) L.push(`${u.burn}초 동안 불탐`); if (u.open) L.push(`받는 피해 +${pc(u.open)}`); if (u.heal) L.push(`체력 ${pc(u.heal * k)} 회복`); if (u.coin) L.push('은자 추가 획득'); return L.join(', ');
}
