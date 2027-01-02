// 오래 키우는 것 다섯: 수련과 영약(은자로 사요), 경지(심득을 모아 돌파해요), 환생과 내공(내공력으로 배워요). 숫자는 전부 어림이고 해 본 말로 고쳐요.
// 은자를 쓰는 곳은 다섯이에요: 강화와 재련은 장비 창, 장비 상자와 영약과 수련은 상점 창. 상자와 재련의 셈은 장비를 다루는 data.js에 있어요.
// 환생하면 레벨, 전직, 스킬, 장비, 강화, 스테이지가 처음으로 돌아가고 내공력을 얻어요. 은자, 도감, 수련, 내공, 경지, 동료는 그대로예요. 내공력은 환생으로만 얻어요.
// 여기서는 core.js만 가져와요. data.js와 mu.js가 이 파일을 가져가요.
import { S, full, PER, ALL, TRY, GO, bareGear, MORE_WAYS } from './core.js';

const P = (v) => `${+(v * 100).toFixed(1)}%`;
let turn = 0; // 여기 것이 바뀔 때마다 하나씩 올라가요. data.js가 셈을 다시 할 때를 알아채는 데 써요
export const growKey = () => turn;
const pay = (n) => { if (S.coin < n) return false; S.coin -= n; return true; };

// ───────── 수련: 은자로 능력치를 조금씩 영영 올려요. 환생해도 그대로예요 ─────────
// v: 한 번에 오르는 몫. 이름은 data.js의 능력치 이름(OPT)과 같아요
export const TRAIN = {
  atk: { name: '공격력', v: 0.01 }, hp: { name: '체력', v: 0.015 }, def: { name: '방어력', v: 0.015 }, critK: { name: '치명타 피해', v: 0.02 },
  boss: { name: '보스 피해', v: 0.01 }, coin: { name: '은자 획득', v: 0.015 }, exp: { name: '경험치 획득', v: 0.01 }, drop: { name: '장비 드롭', v: 0.01 },
};
export const TRAIN_IDS = Object.keys(TRAIN), TR_MAX = 100;
export const trLv = (id) => S.tr[id] || 0;
export const trVal = (id, more = 0) => TRAIN[id].v * (trLv(id) + more);
export const trCost = (id) => Math.round(8 * 1.13 ** trLv(id)) * 10;
export const canTrain = (id) => trLv(id) < TR_MAX && S.coin >= trCost(id);
export function train(id) { if (!canTrain(id)) return false; pay(trCost(id)); S.tr[id] = trLv(id) + 1; turn++; return true; }

// ───────── 영약: 정해진 시간 동안 세져요(처음에는 십 분). 여러 개를 마시면 시간이 쌓여요. 사냥하는 동안만 시간이 가요 ─────────
export const BREW = {
  pow: { name: '대력단', say: '공격력 +25%', color: '#ff7a5a', add: { atk: 0.25 } },
  iron: { name: '금강단', say: '체력 +30%, 방어력 +30%', color: '#ffd24a', add: { hp: 0.3, def: 0.3 } },
  wit: { name: '총명단', say: '경험치 획득 +50%', color: '#7fc4ff', add: { exp: 0.5 } },
  luck: { name: '천운단', say: '장비 드롭 +60%', color: '#8fe07a', add: { drop: 0.6 } },
};
export const BREW_IDS = Object.keys(BREW);
export const brewSecs = () => (10 + qiV('brew')) * 60; // 한 번 마시면 가는 시간(초). 내공으로 늘려요
export const brewLeft = (id) => S.br[id] || 0; // 남은 초
export const brewCost = () => Math.round(4.5 * Math.max(full(), Math.max(S.best, S.top) * 3)) * 10; // 레벨을 따라 비싸져요. 환생한 뒤에도 가 본 데까지는 셈에 넣어요
export const brewFull = (id) => brewLeft(id) > brewSecs() * 5; // 여섯 번까지 쌓여요
export function drink(id) { if (!BREW[id] || brewFull(id) || !pay(brewCost())) return false; S.br[id] = brewLeft(id) + brewSecs(); turn++; return true; }
export function giveBrew(id, secs) { S.br[id] = Math.min(7200, brewLeft(id) + secs); turn++; } // 은자 없이 얻은 영약(황금 도적)
export function brewStep(dt) { let end = ''; for (const id in S.br) if ((S.br[id] -= dt) <= 0) { delete S.br[id]; turn++; end = id; } return end; } // 방금 다한 영약을 돌려줘요

// ───────── 경지: 심득을 모아 돌파해요. 실패는 없고 환생해도 그대로예요 ─────────
// need: 그 경지로 오르는 데 드는 심득. 한 단계마다 공격력과 체력과 스킬 피해가 JING_K만큼 커져요. 숫자는 어림이에요(보통으로 사냥하면 한 시간에 지역 번호의 백삼십 배쯤 모여요)
export const JING = [['삼류', 0, '#b9b2a4'], ['이류', 10, '#8fd07a'], ['일류', 80, '#6fb4ff'], ['절정', 300, '#c08bff'], ['초절정', 1500, '#ffb04a'], ['화경', 6000, '#ff6a4a'], ['현경', 20000, '#ff8ad0'], ['생사경', 60000, '#fff0c0']].map(([name, need, color]) => ({ name, need, color }));
export const XIN = { rich: 1, elite: 0.12, rival: 3, boss: 5, big: 10, again: 1, rest: 30 }; // 심득이 나오는 곳: 우두머리, 정예(이 확률로 하나), 난입 고수, 처음 이긴 보스와 지역의 우두머리, 다시 이긴 보스, 꺼 둔 한 시간. 모두 지역 번호를 곱해요
export const jingNow = () => JING[S.jing], jingNext = () => JING[S.jing + 1] || null; // 지금 경지, 다음 경지(끝이면 null)
export const jingK = (n = S.jing) => 0.1 * n; // 그 경지에서 커지는 몫
export const canBreak = () => !!jingNext() && S.xin >= jingNext().need;
export function breakJing() { if (!canBreak()) return false; S.xin -= jingNext().need; S.jing++; turn++; return true; }
export function gainXin(n, zone) { const got = Math.round(n * (zone + 1)); S.xin += got; return got; } // zone은 0부터 세는 지역

// ───────── 환생 ─────────
export const RE_TOP = 10, RE_EXP = 0.3; // 환생하려면 이번 생에 이겨야 하는 스테이지 수(2-5의 보스까지), 환생할 때마다 느는 경험치 획득
export const qiOpen = () => S.re > 0 || S.top >= RE_TOP; // 내공 상점이 열렸는지
export const canReborn = () => S.top >= RE_TOP;
export const qiGain = () => Math.round(10 * 1.35 ** ((Math.max(RE_TOP, S.top) - RE_TOP) / PER) * (1 + qiV('gain'))); // 한 지역을 더 갈 때마다 1.35배
export const wayNeed = (id) => (HEROES.includes(id) ? '내공 상점에서 해금' : ''); // 잠긴 캐릭터에 적는 조건
export const wayOpen = (id) => ALL || TRY > 0 || GO > 0 || !wayNeed(id) || qiLv(id) > 0;
export function turnOver() { // 내공력을 받고 레벨과 전직과 장비와 스테이지를 처음으로 돌려요. 캐릭터는 mu.js의 reborn이 바꿔요
  const got = qiGain(); S.best = Math.max(S.best, S.top); S.qi += got; S.re++; S.lv = 1 + qiV('start'); S.job = 0; S.top = S.stage = 0; S.hush = {}; S.near = []; S.dm.fill(0);
  S.gear = bareGear(); S.bag = []; S.dryG = 0; S.fell = 0; turn++; return got;
}

// ───────── 내공 상점: 내공력으로 사요. 환생해도 그대로예요 ─────────
// v: 그 레벨에서의 크기, cost: 다음 한 번의 값, say: 크기를 적는 글. 숫자는 전부 어림이에요
const grown = (name, base, up, max, v, say = more) => ({ name, max, cost: (n) => Math.round(base * up ** n), v, say }); // 조금씩 여러 번 올리는 것
const steps = (name, list, v, say) => ({ name, max: list.length, cost: (n) => list[n], v, say }); // 값을 하나씩 정해 둔 것
const once = (name, price) => ({ name, max: 1, cost: () => price, v: (n) => n, say: (v) => (v ? '해금' : '미해금') }); // 한 번만 사는 것
const more = (v) => `+${P(v)}`, less = (v) => `-${P(v)}`;
export const QI = {
  // 공격
  atk: grown('공격력', 3, 1.16, 100, (n) => 1.15 ** n - 1),
  boss: grown('보스 피해량', 4, 1.16, 50, (n) => 0.12 * n),
  skill: grown('스킬 피해량', 4, 1.16, 50, (n) => 0.1 * n),
  elem: grown('속성 피해량', 4, 1.16, 50, (n) => 0.1 * n),
  crit: grown('치명타 확률', 5, 1.35, 10, (n) => 0.02 * n),
  critK: grown('치명타 공격력', 4, 1.16, 50, (n) => 0.2 * n),
  haste: grown('공격 속도', 6, 1.35, 10, (n) => 0.03 * n),
  cool: grown('스킬 쿨타임 감소', 6, 1.45, 10, (n) => 0.03 * n, less),
  // 방어
  hp: grown('체력', 3, 1.16, 100, (n) => 1.15 ** n - 1),
  def: grown('방어력', 3, 1.16, 50, (n) => 0.1 * n),
  dodge: grown('회피율', 8, 1.6, 5, (n) => 0.02 * n),
  leech: grown('처치 시 체력 회복', 6, 1.5, 6, (n) => 0.005 * n),
  move: grown('이동 속도', 5, 1.4, 7, (n) => 0.03 * n),
  // 획득
  exp: grown('경험치 획득량', 4, 1.16, 50, (n) => 0.2 * n),
  coin: grown('은자 획득량', 4, 1.16, 30, (n) => 0.2 * n),
  drop: grown('장비 드롭률', 4, 1.16, 30, (n) => 0.15 * n),
  fine: grown('영웅 이상 드롭률', 5, 1.18, 30, (n) => 0.1 * n),
  uniq: grown('고유 무기 드롭률', 6, 1.18, 50, (n) => 0.1 * n),
  rich: grown('우두머리 출현율', 5, 1.18, 30, (n) => 0.1 * n),
  idle: grown('방치 보상', 4, 1.18, 30, (n) => 0.1 * n),
  gain: grown('환생 내공력', 10, 1.45, 10, (n) => 0.1 * n),
  // 편의
  speed: steps('게임 배속', [10, 100, 300, 1000], (n) => 1 + 0.5 * n, (v) => `×${v}`),
  auto: once('보스 자동 진행', 100),
  bag: steps('인벤토리 확장', [20, 40, 80, 160, 320], (n) => 6 * n, (v) => `${30 + v}칸`),
  rest: steps('방치 시간 연장', [20, 60, 150, 300], (n) => 3 * n, (v) => `${12 + v}시간`),
  brew: steps('영약 지속 시간', [15, 30, 60, 120, 240], (n) => 2 * n, (v) => `${10 + v}분`),
  forge: grown('강화 비용 감소', 6, 1.4, 12, (n) => 0.05 * n, less),
  start: steps('환생 시작 레벨', [30, 90, 200, 400], (n) => 5 * n, (v) => `Lv.${1 + v}`),
  // 캐릭터
  spear: once('창', 30), twin: once('쌍검', 60), fist: once('권', 100), dao: once('도', 150), bow: once('활', 200), fan: once('부채', 300), beast: once('소환', 500),
};
export const HEROES = MORE_WAYS; // 내공력으로 여는 캐릭터
export const QI_TABS = [ // 상점의 탭과 거기 놓는 것
  ['atk', '공격', ['atk', 'boss', 'skill', 'elem', 'crit', 'critK', 'haste', 'cool']],
  ['def', '방어', ['hp', 'def', 'dodge', 'leech', 'move']],
  ['get', '획득', ['exp', 'coin', 'drop', 'fine', 'uniq', 'rich', 'idle', 'gain']],
  ['use', '편의', ['speed', 'auto', 'bag', 'rest', 'brew', 'forge', 'start']],
  ['way', '캐릭터', HEROES],
];
export const QI_IDS = Object.keys(QI);
export const qiLv = (id) => Math.min(QI[id].max, S.qk[id] || 0);
export const qiV = (id) => (qiLv(id) > 0 ? QI[id].v(qiLv(id)) : 0); // 지금의 크기. 안 샀으면 0
export const qiSay = (id, more = 0) => QI[id].say(QI[id].v(qiLv(id) + more)); // 그 레벨의 크기를 적은 글
export const qiCost = (id) => QI[id].cost(qiLv(id));
export const canLearn = (id) => qiLv(id) < QI[id].max && S.qi >= qiCost(id);
export function learn(id) { if (!canLearn(id)) return false; S.qi -= qiCost(id); S.qk[id] = qiLv(id) + 1; if (id === 'speed') S.spd = qiLv(id); if (id === 'auto') S.abo = true; turn++; return true; } // 배속과 보스 자동은 사자마자 켜져요
export const speed = () => 1 + 0.5 * Math.min(S.spd, qiLv('speed')); // 지금 배속
export const autoBoss = () => S.auto && S.abo && qiLv('auto') > 0; // 보스까지 알아서 도전하는지
export const BAG_TOP = 60, bagMax = () => 30 + qiV('bag'); // 인벤토리 칸 수. 앞의 것은 가장 많이 늘렸을 때예요
export const restH = () => 12 + qiV('rest'); // 꺼 둔 동안 쌓이는 시간(시간)

// ───────── 능력치에 얹는 몫 ─────────
export function addGrow(t, brew = true) { // t는 data.js가 장비와 도감을 더한 것. brew가 거짓이면 영약은 빼요
  for (const id of TRAIN_IDS) t[id] += trVal(id);
  if (brew) for (const id in S.br) if (S.br[id] > 0 && BREW[id]) for (const k in BREW[id].add) t[k] += BREW[id].add[k];
  for (const id of ['boss', 'crit', 'critK', 'haste', 'cool', 'def', 'dodge', 'leech', 'move', 'exp', 'coin', 'drop']) t[id] += qiV(id); t.exp += RE_EXP * S.re; return t; // 공격력과 체력과 속성은 맨 끝에 통째로 곱하고(data.js의 heroStats), 스킬 피해는 스킬 값에 곱해요(mu.js의 lift)
}
