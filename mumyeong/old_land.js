// 땅이 하나뿐이던 때의 world를, 스테이지마다 땅이 하나씩 있는 것처럼 보이게 해 주는 이음새예요. world.land를 스스로 갖춘 world가 오면 아무 일도 안 해요
// 옛 땅은 세 띠(앞길, 대숲, 산채)를 좌우로 뒤집고 물들여 여섯 지역으로 써요. 여기서는 그 띠 하나를 땅 하나로 쳐요
const PAD = [[0, -8.4], [0, -38.2], [6, -71.6]], EDGE = [[-6, -35], [-35, -68], [-68, -101.5]]; // 띠마다 들머리의 포탈, 띠의 남쪽 끝과 북쪽 끝
const BOX = [[-24.5, -35, 49], [-18.5, -70, 37], [-18.5, -101.5, 37]]; // 미니맵에 보여 줄 네모: 서쪽 끝 x, 북쪽 끝 z, 한 변. 첫 띠는 마당까지 넣어요
const FLOOR = [[176, 138, 88], [104, 148, 74], [150, 134, 116], [214, 226, 238], [150, 70, 62], [130, 94, 172]]; // 앞길, 대숲, 산채, 설산, 핏빛 숲, 마교
const MOOD = [0.1, 0.55, 0.95, 0.15, 0.6, 0.95], AIR = ['birds', 'wind', 'night', 'snow', 'maple', 'demon'], FALL = ['leaf', 'leaf', 'leaf', 'snow', 'maple', 'ember'];
const stepName = (x, z) => (Math.abs(x - 6) < 2.2 && z < -62.5 && z > -68 ? 'stepWood' : z < -35 && z > -68 ? 'stepLeaf' : 'step');
export function oldLand(world) {
  if (!world || world.land) return world; const raw = world.setTheme;
  const look = (zone) => {
    const k = zone % 3, s = world.flip || 1, free = (x, z) => !world.blocked(x, z) && !world.blocked(x + 0.8, z) && !world.blocked(x - 0.8, z) && !world.blocked(x, z + 0.8) && !world.blocked(x, z - 0.8);
    let pad = { x: PAD[k][0] * s, z: PAD[k][1] }; const x0 = pad.x, z0 = pad.z;
    find: for (let r = 0; r < 7; r += 0.6) for (let j = 0; j < 12; j++) { const a = (j * Math.PI) / 6, x = x0 + Math.sin(a) * r, z = z0 + Math.cos(a) * r; if (z < EDGE[k][0] && z > EDGE[k][1] && free(x, z)) { pad = { x, z }; break find; } }
    world.land = { i: zone * 5, yard: zone === 0, box: BOX[k], floor: FLOOR[zone], pad, master: world.masters[k + 1], spots: world.zones[k].spots, step: (x, z) => stepName(x * s, z), mood: MOOD[zone], air: AIR[zone], fall: FALL[zone] };
  };
  world.setTheme = (zone, n) => { if (raw) raw.call(world, zone, n); look(zone); }; look(0); return world;
}
