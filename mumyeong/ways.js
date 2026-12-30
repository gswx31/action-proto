// 내공 상점에서 여는 캐릭터 일곱. 저마다 way_<이름>.js 한 파일에 스킬, 기본 공격, 옷, 시범이 다 들어 있어요. 여기서는 모으기만 해요.
// 하나를 더하려면 그 파일을 만들어 여기 넣고, core.js의 MORE_WAYS에 이름을, grow.js의 QI에 값을 적어요. 무기 모양은 figure.js와 uniq_art.js, 창에 뜨는 그림은 pics.js에 있어요.
import { spear } from './way_spear.js';
import { twin } from './way_twin.js';
import { fist } from './way_fist.js';
import { dao } from './way_dao.js';
import { bow } from './way_bow.js';
import { fan } from './way_fan.js';
import { beast } from './way_beast.js';

export const WAYS = { spear, twin, fist, dao, bow, fan, beast };
export const WAY_LIST = Object.values(WAYS);
export const wayMap = (key) => Object.fromEntries(WAY_LIST.map((w) => [w.id, w[key]])); // 캐릭터마다 그 이름의 값 하나씩
export const wayMix = (key) => Object.assign({}, ...WAY_LIST.map((w) => w[key] || {})); // 스킬 동작(act)마다 적어 둔 표를 하나로
export const WAY_KIN = wayMix('kin'); // 자동 사냥과 스킬 세기가 그 동작을 무엇처럼 다룰지
