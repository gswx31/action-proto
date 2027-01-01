// 스킬 연계와 날아가는 적과 몰이. 숫자는 모두 여기 표에서 고치고, 몸을 움직이고 그리는 것은 field.js가 해요. 표마다 on을 false로 두면 그 기능만 꺼져요. 숫자는 어림이에요.
// 연계: 스킬을 쓰고 secs초 안에 아직 안 쓴 다른 스킬을 이으면 점점 세져요. 네 번째까지 이으면 마무리가 둘레에 터져요.
export const CHAIN = {
  on: true,
  secs: 2.5,                 // 이어지는 시간(초). 스킬을 쓰는 동안과 누른 스킬을 쓰러 다가가는 동안에는 줄지 않아요
  add: [0, 0.2, 0.4, 0.6],   // 몇 번째인지에 따라 더 세지는 몫
  end: { wait: 0.35, r: 5.5, k: 2.6, push: 1.6, stun: 0.4, slow: [0.3, 0.15] }, // 마무리: 네 번째 스킬이 끝난 뒤(초), 반지름(m), 공격력에 곱하는 값(스킬 세기를 따라 커요), 살아남은 졸개가 밀리는 거리(m), 움찔하는 시간(초), 느려지기 [배, 초]
  weak: 0.5,                 // 기절했거나 틈을 보인 보스에게 넷을 다 이으면 더 들어가는 몫
  hold: 3, part: 0.25,       // 자동이 하나만 찬 스킬을 아껴 두는 시간: 많아야 hold초이고, 그 스킬 재사용 시간의 part까지만
};
// 날아가는 적: 세게 맞아 쓰러진 졸개는 멀리 날아가며 닿는 적을 쳐요
export const FLING = {
  on: true,
  over: 2,                   // 기본 공격이라도 전체 체력의 이만큼을 넘는 피해로 쓰러지면 날아가요
  speed: [8.5, 11], up: [3, 4], // 날아가는 빠르기와 튀어 오르는 빠르기(m/s)
  hits: 3, k: 0.6, r: 0.85, stun: 0.5, // 하나가 치는 적의 수, 공격력에 곱하는 값, 닿는 거리(m), 맞은 졸개가 움찔하는 시간(초)
  deep: 2, max: 12,          // 몇 번까지 이어 날리는지, 치면서 날아가는 몸의 수
  ink: '#ff8a1e', tail: 0.55, // 끌고 가는 빛줄기의 빛깔과 굵기. 옅으면 밝은 땅에서 안 보여요
  aim: 0.6, see: 5,          // 날아가는 쪽에서 이만큼 안(라디안)에 선 적이 있으면 그쪽으로, 보는 거리(m)
  more: 0.2,                 // 날아간 적이 또 쓰러뜨리면 한꺼번에 세는 시간을 이만큼 남겨요(초)
  many: 10, slow: [0.35, 0.12], again: 3, // 한꺼번에 이만큼 쓰러지면: 느려지기 [배, 초], 다시 느려지기까지(초)
};
// 몰이: 주인공이 걸으면 쫓아오는 졸개가 등 뒤로 모이고, 멈추면 한 덩어리로 달려들어요
export const HERD = {
  on: true,
  from: 2.2, after: 0.35,    // 이 빠르기(m/s)로 이만큼(초) 걸으면 몰이예요
  tail: 1.6, gap: 3, top: 8.5, // 등 뒤 어디로 모이는지(m), 따라오는 거리(m), 쫓아오는 가장 빠른 빠르기(m/s)
  long: 6,                   // 이보다 오래 걸으면 더는 바짝 쫓지 않아요(초). 달아나면 떨어져 나가요
  rush: 1.7, stay: 4,        // 멈춘 뒤 달려드는 배, 그렇게 뭉쳐 있는 시간(초)
  tight: 0.42,               // 뭉쳤을 때 옆 졸개와 벌리는 각(라디안). 평소에는 0.72나 1.05
};
// 자동의 몰이: 스킬이 둘 이상 찼고 가까이 다른 무리가 서 있으면, 그 무리까지 데리고 와서 한꺼번에 써요
export const LURE = {
  on: true, r: 8, past: 2.5, near: 3, pack: 3, // r 안(m)에 near보다 멀리 선, pack 이상의 무리. 멀리서 알아채는 소굴에서는 알아채는 거리보다 past만큼 더 멀리 봐요
  secs: 2, every: 18, hp: 0.5, ready: 2, with: 2, // 많아야 걷는 시간(초), 다시 하기까지(초), 체력이 이 위일 때만, 차 있는 스킬의 수, 이미 쫓아오는 적의 수
  walk: 0.75,                // 닿는 적을 치면서 걸을 때의 빠르기(달릴 때에 곱해요)
};
export const LINK_LOOK = [null, { k: 1.25, ink: '#ffe07a' }, { k: 1.6, ink: '#ffc24a' }]; // '연계 2', '연계 3'의 크기와 빛깔
export const LINK_NOTE = [1, 1.125, 1.25, 1.5]; // 이을 때마다 한 음씩 올라가요
export const GILT = { cls: 'gold big', k: 1.5, ink: '#fff07a' }; // 틈을 보인 보스에게 들어간 연계의 피해 숫자

const FIRST = new Set(['pull', 'rage', 'curse', 'drain']); // 끌거나 강화하거나 약하게 만드는 것. 이런 특별한 스킬로 시작해요
const GATHERED = [2, 1, 3, 0], PLAIN = [1, 3, 2, 0];

export function makeCombo() {
  let n = 0, mask = 0, left = 0; // 몇 번 이었는지, 쓴 칸, 남은 시간
  const held = [0, 0, 0, 0];     // 칸마다 다 찬 채 기다린 시간
  const off = () => { n = mask = 0; left = 0; };
  const used = (k) => left > 0 && !!(mask & (1 << k));
  return {
    off, used, get n() { return left > 0 ? n : 0; },
    use(k) { // k번 칸을 썼어요. 몇 번째로 이었는지 돌려줘요
      if (!CHAIN.on) return 1; if (left <= 0 || used(k)) off();
      const at = ++n; mask |= 1 << k; left = CHAIN.secs; held[k] = 0; if (at > 3) off(); return at;
    },
    step(dt, still, cool) { for (let k = 0; k < 4; k++) held[k] = cool[k] <= 0 ? held[k] + dt : 0; if (left > 0 && !still && (left -= dt) <= 0) off(); },
    show: (k, cool) => (left > 0 && !used(k) && cool <= left ? left / CHAIN.secs : 0), // 누르면 이어지는 단추에 남은 몫
    // 자동 사냥이 묻는 것
    order: (kind, plain) => (!CHAIN.on ? plain : (FIRST.has(kind) ? GATHERED : PLAIN).slice().sort((a, b) => used(a) - used(b))), // 쓰는 차례. 아직 안 쓴 것이 먼저예요
    skip(k, cool) { if (!used(k)) return false; for (let i = 0; i < 4; i++) if (!used(i) && cool[i] > 0 && cool[i] <= left) return true; return false; }, // 이미 쓴 것은, 곧 차서 이을 것이 있으면 미뤄요
    wait(k, cool, all, heavy) { // 하나만 찼고 곧 다른 것이 차면 조금 아껴 뒀다가 이어요
      if (!CHAIN.on || heavy || left > 0) return false; let soon = 99; for (let i = 0; i < 4; i++) if (i !== k) { if (cool[i] <= 0) return false; soon = Math.min(soon, cool[i]); }
      return soon <= Math.min(CHAIN.hold, all * CHAIN.part) - held[k];
    },
  };
}
