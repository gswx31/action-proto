// 무한의 탑: 이동 창에서 들어가요. 지금 있는 땅 한가운데에서 층마다 몰려오는 적을 다 잡으면 다음 층이고, 쓰러지거나 나가면 끝이에요.
// 가장 높이 깬 층(S.tower)의 다음 층에서 시작해요. 층을 깨면 은자가(고수를 이긴 층은 장비도) 바로 들어오고, 열 층마다 공격력과 체력이 영구히 올라요(data.js의 towerK). 잃는 것도 횟수 제한도 없어요.
// 들판 쪽 절반은 field.js에 있어요(arena를 보고 적의 수를 세고, 포탈과 스테이지 보스와 난입 고수를 쉬게 해요). 여기는 층을 넘기는 일만 해요. 들어가고 나오는 것은 main.js의 towerGo와 towerQuit이에요.
import { S, arena, save, fmtNum } from './core.js';
import { TOWER, towerStage, towerBoss, towerBossAt, towerN, towerCoin, towerPrize, towerK, climbed, gainCoin, heroStats } from './data.js';
import { RIVALS } from './rival.js';

export function makeTrial(ctx) {
  let state = '', t = 0, kills = 0, stall = 0; // state: wave 졸개를 잡는 층, call 고수를 부르는 틈, boss 고수와 싸우는 층, rest 다음 층으로 넘어가는 틈
  const on = () => arena.on === 'tower';
  function open(f) { // f층을 열어요. 졸개는 field.js가 arena.left만큼 세워요
    arena.floor = f; arena.st = towerStage(f); arena.rich = 0; kills = S.masks; stall = 0;
    if (towerBossAt(f)) { arena.left = 0; state = 'call'; t = 0.6; } else { arena.left = towerN(f); state = 'wave'; }
  }
  function begin() { arena.on = 'tower'; open(S.tower + 1); } // 들판에 들어서기(field.enter) 전에 불러야 첫 무리가 탑의 적으로 나와요
  function end() { if (!arena.on) return; arena.on = ''; arena.st = null; arena.left = arena.rich = 0; arena.floor = 0; state = ''; } // 들판을 떠난(field.leave) 뒤에 불러요
  function win() { // 한 층을 깼어요. 은자는 바로 들어오고, 체력을 채우고, 조금 뒤에 다음 층이 열려요
    const f = arena.floor, was = towerK(), coin = gainCoin(towerCoin(f)); climbed(f);
    ctx.ui.log(`${f}층 돌파`, '', '', `은자 +${fmtNum(coin)}`);
    if (towerBossAt(f)) { const g = towerPrize(); ctx.dressHero(); ctx.ui.gear(g); if (g.done) ctx.ui.log('도감 완성', g.book, '#f3d48a'); } // 고수를 이긴 층은 장비도 하나 줘요
    if (towerK() > was) { ctx.ui.log(`무한의 탑 ${f}층`, '', '', `공격력, 체력 +${Math.round(towerK() * 100)}%`); if (ctx.snd) ctx.snd.play('gong', { gain: 0.5 }); }
    const k = 1 - ctx.heroHp / heroStats().hp; if (k > 0.005) ctx.field.heal(k); // 채운 만큼만 숫자로 떠요
    state = 'rest'; t = TOWER.rest; save(); ctx.ui.refresh();
  }
  function step(dt) {
    if (!on() || ctx.mode !== 'field' || !(ctx.heroHp > 0)) return; // 쓰러진 뒤에는 층을 넘기지 않아요
    if (state === 'wave') {
      if (arena.left <= 0 && ctx.field.clear()) { win(); return; }
      if (S.masks !== kills) { kills = S.masks; stall = 0; } else if ((stall += dt) > TOWER.stall) { stall = 0; ctx.field.regroup(); } // 한참 아무도 못 잡았어요. 담 너머에 선 적을 가까이 다시 불러요
    } else if (state === 'call') {
      if ((t -= dt) <= 0) { if (ctx.field.summon(towerBoss(arena.floor, RIVALS[(arena.floor / TOWER.boss - 1) % RIVALS.length]))) state = 'boss'; else t = 0.3; }
    } else if (state === 'rest') { if ((t -= dt) <= 0) open(arena.floor + 1); }
  }
  function bossDown() { if (on() && state === 'boss') win(); } // 고수를 이겼어요(main.js의 bossOver)
  return { get on() { return on(); }, begin, end, step, bossDown };
}
