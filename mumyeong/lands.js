// 스테이지 서른 곳의 땅을 갈아 끼우는 틀. land_1.js ~ land_6.js가 저마다 한 지역의 다섯 칸을 내보내요. 칸이 null이면 옛 땅(world.js)의 띠를 빌려 써요.
// 땅은 처음 갈 때 지어요. 지금 땅과 바로 앞의 땅, 둘까지만 갖고 있고 나머지는 버려요. 다시 지어도 씨앗이 같아서 똑같은 모습이에요. 짓는 법은 KIT.md에 있어요.
import { report } from './core.js';
import { makeKit } from './landkit.js';
import { LANDS as L1 } from './land_1.js';
import { LANDS as L2 } from './land_2.js';
import { LANDS as L3 } from './land_3.js';
import { LANDS as L4 } from './land_4.js';
import { LANDS as L5 } from './land_5.js';
import { LANDS as L6 } from './land_6.js';

const BOOK = [L1, L2, L3, L4, L5, L6].flatMap((five) => [0, 1, 2, 3, 4].map((n) => (five && five[n]) || null));
for (const i of [0, 5, 14]) BOOK[i] = null; // 1-1 객잔 마당, 2-1 대숲, 3-5 산채 앞은 늘 옛 땅이에요

export function makeLands({ M, G, scene }) { // M 옛 땅의 재질, G 번짐과 빛이 함께 쓰는 값
  const kept = [], bad = new Set(); // 지어 둔 땅(맨 뒤가 지금 땅), 짓다가 오류가 난 스테이지
  function build(i) {
    const def = BOOK[i], K = makeKit({ M, G }, i);
    try { const l = K.done(def, def.build(K) || {}); scene.add(l.root); return l; } catch (e) { K.scrap(); throw e; }
  }
  return {
    open(i) { // i번째 스테이지(0~29)의 땅을 보이게 하고 돌려줘요. 옛 땅을 쓸 스테이지면 null
      for (const l of kept) l.root.visible = false; if (!BOOK[i] || bad.has(i)) return null;
      const at = kept.findIndex((l) => l.i === i); let l = at < 0 ? null : kept.splice(at, 1)[0];
      if (!l) { try { l = build(i); } catch (e) { bad.add(i); report(e, `땅 ${i + 1}`); return null; } } // 못 지으면 옛 띠로 놀게 하고, 다시 짓지 않아요
      l.root.visible = true; kept.push(l); while (kept.length > 2) kept.shift().dispose(); return l;
    },
  };
}
