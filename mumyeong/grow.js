// 오래 키우는 것 넷: 수련과 영약(은자로 사요), 환생과 내공(내공력으로 배워요). 숫자는 전부 어림이고 해 본 말로 고쳐요.
// 은자를 쓰는 곳은 다섯이에요: 강화와 재련은 장비 창, 장비 상자와 영약과 수련은 상점 창. 상자와 재련의 셈은 장비를 다루는 data.js에 있어요.
// 환생하면 레벨, 전직, 스킬, 스테이지가 처음으로 돌아가고 내공력을 얻어요. 장비, 강화, 은자, 도감, 수련, 내공은 그대로예요. 내공력은 환생으로만 얻어요.
// 여기서는 core.js만 가져와요. data.js와 mu.js가 이 파일을 가져가요.
import { S, full, PER, ALL, TRY, GO } from './core.js';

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

// ───────── 영약: 십 분 동안 세져요. 여러 개를 마시면 시간이 쌓여요. 사냥하는 동안만 시간이 가요 ─────────
export const BREW = {
  pow: { name: '힘의 영약', say: '공격력 +25%', color: '#ff7a5a', add: { atk: 0.25 } },
  iron: { name: '금강의 영약', say: '체력 +30%, 방어력 +30%', color: '#ffd24a', add: { hp: 0.3, def: 0.3 } },
  wit: { name: '깨달음의 영약', say: '경험치 획득 +50%', color: '#7fc4ff', add: { exp: 0.5 } },
  luck: { name: '행운의 영약', say: '장비 드롭 +60%', color: '#8fe07a', add: { drop: 0.6 } },
};
export const BREW_IDS = Object.keys(BREW), BREW_SECS = 600, BREW_MAX = 3600;
export const brewLeft = (id) => S.br[id] || 0; // 남은 초
export const brewCost = () => Math.round(4.5 * Math.max(full(), Math.max(S.best, S.top) * 3)) * 10; // 레벨을 따라 비싸져요. 환생한 뒤에도 가 본 데까지는 셈에 넣어요
export const brewFull = (id) => brewLeft(id) > BREW_MAX - BREW_SECS;
export function drink(id) { if (!BREW[id] || brewFull(id) || !pay(brewCost())) return false; S.br[id] = brewLeft(id) + BREW_SECS; turn++; return true; }
export function brewStep(dt) { let end = ''; for (const id in S.br) if ((S.br[id] -= dt) <= 0) { delete S.br[id]; turn++; end = id; } return end; } // 방금 다한 영약을 돌려줘요

// ───────── 환생 ─────────
export const RE_TOP = 15, RE_EXP = 0.3; // 처음 환생하려면 이겨야 하는 스테이지 수(3-5의 보스까지), 환생할 때마다 느는 경험치 획득
export const qiOpen = () => S.re > 0 || S.top >= RE_TOP; // 내공 창이 열렸는지
export const reNeed = () => Math.max(RE_TOP, S.from + PER); // 이번에 환생하려면 이겨야 하는 스테이지 수. 축지로 건너뛰었으면 거기서 한 지역은 더 가야 해요
export const canReborn = () => S.beaten > 0 && S.top >= reNeed();
export const qiGain = () => Math.round(10 * (Math.max(RE_TOP, S.top) / RE_TOP) ** 1.9); // 멀리 갈수록 훨씬 많이 줘요
export const WAY_AT = { spear: 1, dao: 2 }; // 환생해야 열리는 캐릭터와 그 횟수
export const wayNeed = (id) => (WAY_AT[id] ? `환생 ${WAY_AT[id]}회` : ''); // 잠긴 캐릭터에 적는 조건
export const wayOpen = (id, more = 0) => ALL || TRY > 0 || GO > 0 || S.re + more >= (WAY_AT[id] || 0);
export function turnOver() { // 내공력을 받고 레벨과 전직과 스테이지를 처음으로 돌려요. 스킬과 캐릭터는 mu.js의 reborn이 바꿔요
  const got = qiGain(); S.best = Math.max(S.best, S.top); S.qi += got; S.re++; S.lv = 1; S.job = 0; S.top = S.from = startTop(); S.stage = 0; S.hush = {}; turn++; return got;
}

// ───────── 내공: 내공력으로 배워요. 앞의 여섯은 싸울 때 스스로 터져요(field.js) ─────────
const no = (k) => `${Math.floor(k / PER) + 1}-${(k % PER) + 1}`, sp = (name, v, say) => ({ name, max: 10, cost: (n) => 4 + 3 * n, v, say });
export const STEP_N = 8, BOLT_SECS = 5; // 진각이 터지는 기본 공격 수, 낙뢰의 간격(초)
export const QI = {
  step: sp('진각', (n) => 1 + 0.5 * n, (v) => `기본 공격 ${STEP_N}번마다 주변에 피해 ${P(v)}`),
  bolt: sp('낙뢰', (n) => 1 + 0.5 * n, (v) => `${BOLT_SECS}초마다 적 셋에게 번개, 피해 ${P(v)}`),
  sword: sp('이기어검', (n) => 0.2 + 0.06 * n, (v) => `검 3자루가 주변을 돌며 벰, 피해 ${P(v)}`),
  chain: sp('연환', (n) => 0.04 + 0.02 * n, (v) => `스킬 사용 시 ${P(v)} 확률로 대기 시간 초기화`),
  again: sp('기사회생', (n) => 0.2 + 0.06 * n, (v) => `보스전에서 쓰러지면 체력 ${P(v)}로 1회 부활`),
  breath: sp('운기조식', (n) => 0.004 + 0.002 * n, (v) => `1초마다 체력 ${P(v)} 회복`),
  root: { name: '공력', max: 100, cost: (n) => 3 + n, v: (n) => 0.04 * n, say: (v) => `공격력, 체력 +${P(v)}` },
  warp: sp('축지', (n) => 3 * n, (v) => `환생하면 ${no(v)}부터 시작`),
};
export const QI_IDS = Object.keys(QI);
export const qiLv = (id) => S.qk[id] || 0;
export const qiV = (id) => (qiLv(id) > 0 ? QI[id].v(qiLv(id)) : 0); // 지금의 세기. 안 배웠으면 0
export const qiSay = (id, more = 0) => QI[id].say(QI[id].v(qiLv(id) + more)); // 그 레벨의 설명
export const qiNum = (id, more = 0) => { const v = QI[id].v(qiLv(id) + more); return id === 'warp' ? no(v) : P(v); }; // 그 레벨의 숫자만
export const qiCost = (id) => QI[id].cost(qiLv(id));
export const canLearn = (id) => qiLv(id) < QI[id].max && S.qi >= qiCost(id);
export function learn(id) { if (!canLearn(id)) return false; S.qi -= qiCost(id); S.qk[id] = qiLv(id) + 1; turn++; return true; }
const startTop = () => Math.min(qiV('warp'), Math.max(0, S.best - PER)); // 환생하고 열려 있는 스테이지 수. 가 본 데보다 한 지역은 앞이에요

// ───────── 능력치에 얹는 몫 ─────────
export function addGrow(t, brew = true) { // t는 data.js가 장비와 도감을 더한 것. brew가 거짓이면 영약은 빼요
  for (const id of TRAIN_IDS) t[id] += trVal(id);
  if (brew) for (const id in S.br) if (S.br[id] > 0 && BREW[id]) for (const k in BREW[id].add) t[k] += BREW[id].add[k];
  t.atk += qiV('root'); t.hp += qiV('root'); t.exp += RE_EXP * S.re; return t;
}
export const qiFlair = () => 1 + 0.02 * ['step', 'bolt', 'sword', 'chain', 'again', 'breath'].reduce((n, id) => n + qiLv(id), 0); // 저절로 터지는 내공도 전투력에 넣어요(어림)
