// 화면에 그리는 그림(SVG): 장비 여섯 칸, 전설 무기, 보스 가면, 스킬, 영웅 초상. 색은 data.js의 SETS와 itemLook에서, 전설 무기의 생김새는 uniq_art.js에서 와요. 그림판(three)은 쓰지 않아요.
import { SETS, itemLook, classLook } from './data.js';
import { svg } from './ui_kit.js';
import { mix, uniqSvg } from './uniq_art.js';

// ───────── 도구 ─────────
const BOX = '0 0 64 64', DK = '#120c07', LT = '#fff4dc';
const both = (d) => `${d}<g transform="matrix(-1 0 0 1 64 0)">${d}</g>`; // 왼쪽 반을 그려 오른쪽에 뒤집어 붙여요
const r2 = (v) => +v.toFixed(2);
// 한 번 만든 그림은 기억해 두고 다시 써요. 창 하나에 서른 칸이 한꺼번에 떠요. 너무 쌓이면 비워요
const made = new Map(), keep = (key, make) => { let s = made.get(key); if (s === undefined) { if (made.size > 700) made.clear(); s = make(); made.set(key, s); } return s; };
const rimOf = (c, k = 0.42) => `stroke="${mix(c, LT, k)}" stroke-width=".9" stroke-linejoin="round"`;
const zoneOf = (i) => (i > 0 ? Math.min(5, Math.floor((i - 1) / 5)) : -1); // 몇 번째 지역의 벌인지. 처음 차림은 -1
const GC = 'style="fill:var(--gc,#e3b55c)"'; // 등급 색. 그림을 담은 칸의 --gc를 그대로 써요
const P = (d, fill, more = '') => `<path d="${d}" fill="${fill}" ${more}/>`;
const L = (d, c, w = 1, more = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" ${more}/>`;
const star = (x, y, r, c) => P(`M${x} ${y - r}L${r2(x + r * 0.24)} ${r2(y - r * 0.24)}L${x + r} ${y}L${r2(x + r * 0.24)} ${r2(y + r * 0.24)}L${x} ${y + r}L${r2(x - r * 0.24)} ${r2(y + r * 0.24)}L${x - r} ${y}L${r2(x - r * 0.24)} ${r2(y - r * 0.24)}Z`, c);
const rays = (n, r0, r1, w, c, o) => `<g fill="${c}" opacity="${o}">${Array.from({ length: n }, (_, i) => `<path d="M32 ${32 - r1}L${32 + w} ${32 - r0}H${32 - w}Z" transform="rotate(${r2((i * 360) / n)} 32 32)"/>`).join('')}</g>`;
// 뒤에 깔리는 빛. 뒤 지역의 벌일수록 커지고 빛살이 서요
const aura = (z, w) => (!w || z < 1 ? '' : `<circle cx="32" cy="32" r="${22 + z * 1.6}" fill="${w}" opacity="${r2(0.05 + z * 0.018)}"/><circle cx="32" cy="32" r="${13 + z * 1.6}" fill="${w}" opacity="${r2(0.07 + z * 0.02)}"/>${z > 2 ? rays(z > 4 ? 16 : 8, 12, z > 4 ? 32 : 30, 2.6, w, r2(0.1 + z * 0.025)) : ''}${z > 4 ? `<circle cx="32" cy="32" r="27" fill="none" stroke="${w}" stroke-width="1" stroke-dasharray="7 3 1.5 3" opacity=".6"/>` : ''}`);
const spark = (z, w) => (!w || z < 2 ? '' : star(52, 13, 2.4 + z * 0.5, mix(w, '#ffffff', 0.55)) + (z > 3 ? star(11, 20, 3, mix(w, '#ffffff', 0.4)) + star(50, 51, 2.6, mix(w, '#ffffff', 0.4)) : ''));

// ───────── 무기 ─────────
const GUARD = ['M-7.5 -1.7H7.5V1.9H-7.5Z', 'M-10 -3.6Q-6 .4 0 -1.8Q6 .4 10 -3.6Q9 3 0 3Q-9 3 -10 -3.6Z', 'M-11.5 -6Q-8 -.6 0 -2Q8 -.6 11.5 -6Q12 2.6 4 3L0 4.6L-4 3Q-12 2.6 -11.5 -6Z', 'M-12 -1L-7 -4.4L-4 -1.8L0 -4L4 -1.8L7 -4.4L12 -1L6 1.2L3.4 4L0 2.6L-3.4 4L-6 1.2Z', 'M-12 -8Q-10 -3 -6.5 -3.4Q-3 -3.6 0 -1.4Q3 -3.6 6.5 -3.4Q10 -3 12 -8Q14.5 1 7 2.8Q8.6 4.6 8 7Q4.6 3 0 3.4Q-4.6 3 -8 7Q-8.6 4.6 -7 2.8Q-14.5 1 -12 -8Z', 'M-14 -9Q-9.5 -6.6 -8 -3.2Q-4 -4.4 0 -2.4Q4 -4.4 8 -3.2Q9.5 -6.6 14 -9Q14.6 -4.6 11.6 -1.4L14 1Q9 3.8 4 3L0 5.4L-4 3Q-9 3.8 -14 1L-11.6 -1.4Q-14.6 -4.6 -14 -9Z'];
// 날의 오른쪽 반(밑에서 끝으로). 지역마다 결이 달라요: 곧은 날, 가시 돋은 날, 얼음 날, 불꽃 날, 끝이 넓은 용의 날
const HALF = [null, null, (w, s) => [[w, -1], [w, -7], [w + 2.6, -10.5], [w, -12.5], [w, -s]], (w, s) => [[w * 0.75, -1], [w * 1.25, -s * 0.3], [w * 0.85, -s * 0.4], [w * 1.3, -s * 0.72], [w * 0.95, -s * 0.84], [w * 1.05, -s]], (w, s) => Array.from({ length: 13 }, (_, i) => [w * (0.95 + 0.3 * Math.sin(i * 1.57)), -1 - ((s - 1) * i) / 12]), (w, s) => [[w * 0.8, -1], [w * 0.85, -s * 0.55], [w * 1.5, -s * 0.86], [w * 1.2, -s]]];
const line = (pts) => pts.map(([x, y]) => `L${r2(x)} ${r2(y)}`).join('');
function bladePic(k, i, z) {
  const g = i < 3 ? 0 : Math.max(1, z), len = k.len * 50, w = Math.max(2.5, k.wide * 76), s = len - w * 3, up = (len - 19) / 2; // w: 날 폭의 반(그림에서는 폭을 키워요)
  const half = (HALF[Math.max(0, z)] || ((a, b) => [[a, -1], [a, -b]]))(w, s), tip = `L0 ${r2(-len)}`, edge = `M0 -1${line(half.map(([x, y]) => [-x, y]))}${tip}${line(half.slice().reverse())}Z`;
  const d = 0.92 * (17 + up) * 0.7071, x = 32 - d, y = 31 + d, tas = z > 2 ? k.guard : '#b5402f'; // 칼자루 끝. 수술이 여기서 아래로 늘어져요
  return `${g > 0 ? `${L(`M${r2(x)} ${r2(y)}q3 .6 3.4 4`, '#d9914a', 1.3)}${P(`M${r2(x + 2)} ${r2(y + 3.6)}h3l1.4 6.2h-5.8z`, mix(tas, LT, 0.12))}` : ''}
<g transform="translate(32 31) rotate(45) scale(.92) translate(0 ${r2(up)})">
${k.glow ? `<path d="${edge}" fill="none" stroke="${k.glow}" stroke-width="10" stroke-linejoin="round" opacity=".17"/><path d="${edge}" fill="none" stroke="${k.glow}" stroke-width="5" stroke-linejoin="round" opacity=".36"/>` : ''}
${P(edge, mix(k.blade, LT, 0.32))}${P(`M0 -1${line(half)}${tip}Z`, mix(k.blade, DK, 0.28))}${L(`M0 -4V${r2(4 - len)}`, z > 2 && k.glow ? k.glow : '#fff', z > 2 ? 1.3 : 0.8, `opacity="${z > 2 ? 0.95 : 0.5}"`)}
${i === 0 ? P(`M${r2(-w - 0.4)} ${r2(-len * 0.36)}l2.3 1.8-2.3 2zM${r2(-w - 0.4)} ${r2(-len * 0.63)}l1.8 1.3-1.8 1.8zM${r2(w + 0.4)} ${r2(-len * 0.5)}l-1.9 1.5 1.9 1.6z`, '#221910') : ''}
${P(GUARD[g], mix(k.guard, LT, 0.2), rimOf(k.guard, 0.5))}${P('M-2.5 2H2.5V15H-2.5Z', mix(k.grip, LT, 0.1))}${L('M-2.5 5l5 2M-2.5 8.4l5 2M-2.5 11.8l5 2', mix(k.grip, LT, 0.4), 0.9)}
<ellipse cy="16.6" rx="3.7" ry="2.7" fill="${mix(k.guard, LT, 0.2)}"/>${g > 1 ? `<circle cy=".4" r="${g > 3 ? 2.4 : 1.9}" fill="${g > 2 && k.glow ? k.glow : '#c8372a'}"/><circle cx="-.6" cy="-.3" r=".7" fill="#fff" opacity=".8"/>` : ''}</g>`;
}
function clawPic(k, i, z) { // 권갑: 손등 쇠판에 굽은 발톱 셋
  const len = 20 + Math.max(0, z) * 1.6, w = 2.5 + Math.max(0, z) * 0.16, m = mix(k.blade, LT, 0.3), dk = mix(k.blade, DK, 0.3);
  const one = (n) => { const x = 32 + n * 8, X = x + n * 2 + 4, t = 31 - len + Math.abs(n) * 3, d = `M${r2(x - w)} 32Q${r2(x - w - 1.5)} ${r2(31 - len * 0.6)} ${r2(X)} ${r2(t)}Q${r2(x + w - 0.5)} ${r2(31 - len * 0.45)} ${r2(x + w)} 32Z`; return `${k.glow ? `<path d="${d}" fill="none" stroke="${k.glow}" stroke-width="4.5" opacity=".35" stroke-linejoin="round"/>` : ''}${P(d, m)}${P(`M${x} 32Q${r2(x - 0.5)} ${r2(31 - len * 0.5)} ${r2(X)} ${r2(t)}Q${r2(x + w - 0.5)} ${r2(31 - len * 0.45)} ${r2(x + w)} 32Z`, dk)}`; };
  return `<g transform="rotate(14 32 34)">${one(-1)}${one(1)}${one(0)}${P('M22 44Q32 48 42 44L45 58Q32 62.5 19 58Z', mix(k.grip, LT, 0.12), rimOf(k.grip, 0.3))}${L('M21.3 49Q32 53 42.7 49M20.3 53.5Q32 57.5 43.7 53.5', mix(k.guard, LT, 0.35), 1.6)}
${P(z > 2 ? 'M15 25L22 29Q32 24 42 29L49 25L46 39L43 46Q32 50 21 46L18 39Z' : 'M18.5 30Q32 24 45.5 30L43 45Q32 49 21 45Z', mix(k.guard, LT, 0.16), rimOf(k.guard, 0.5))}${[24, 32, 40].map((x) => `<circle cx="${x}" cy="${x === 32 ? 31.6 : 33}" r="1.9" fill="${m}"/>`).join('')}${z > 0 ? `<path d="M32 36L36 40.5L32 45L28 40.5Z" fill="${k.glow || '#7fae5a'}"/><path d="M32 36L34 38.2L32 40.5L30 38.2Z" fill="#fff" opacity=".6"/>` : ''}</g>`;
}
function dartPic(k, i, z) { // 비도: 부채처럼 편 날렵한 칼. 뒤로 갈수록 자루 수가 늘고 날이 넓어요
  const w = 3.6 + Math.max(0, z) * 0.42, m = mix(k.blade, LT, 0.3), dk = mix(k.blade, DK, 0.3), d = z > 2 ? `M32 3L${32 + w} 15L${r2(32 + w * 0.6)} 21L${r2(32 + w * 1.25)} 27L34.4 36H29.6L${r2(32 - w * 1.25)} 27L${r2(32 - w * 0.6)} 21L${32 - w} 15Z` : `M32 4L${32 + w} 15L34.4 36H29.6L${32 - w} 15Z`, R = z > 2 ? `M32 3L${32 + w} 15L${r2(32 + w * 0.6)} 21L${r2(32 + w * 1.25)} 27L34.4 36H32Z` : `M32 4L${32 + w} 15L34.4 36H32Z`;
  const one = (a) => `<g transform="rotate(${a} 32 55)">${k.glow ? `<path d="${d}" fill="none" stroke="${k.glow}" stroke-width="4.5" opacity=".35" stroke-linejoin="round"/>` : ''}${P(d, m)}${P(R, dk)}${P('M27 35.5H37V38.5H27Z', mix(k.guard, LT, 0.25))}${P('M30 38.5H34V50H30Z', mix(k.grip, LT, 0.16))}${L('M30 41.5l4 1.5M30 45l4 1.5', mix(k.grip, LT, 0.45), 0.9)}<circle cx="32" cy="52.6" r="2.5" fill="none" stroke="${mix(k.guard, LT, 0.35)}" stroke-width="1.7"/></g>`;
  return `${z > -1 ? P('M31 54Q24 57 22.5 63H27Q28 58.5 33 56ZM33 54Q40 57 41.5 63H37Q36 58.5 31 56Z', z > 2 ? mix(k.guard, LT, 0.2) : '#b5402f') : ''}${(z < 1 ? [-17, 17] : z < 4 ? [-27, 27, 0] : [-36, 36, -18, 18, 0]).map(one).join('')}`;
}
const LEAF = (w, s) => [[w * 0.5, -1], [w, -s * 0.4], [w * 0.86, -s * 0.8]]; // 앞 지역의 창날은 밋밋한 버들잎
const halo = (d, c) => (c ? `<path d="${d}" fill="none" stroke="${c}" stroke-width="10" stroke-linejoin="round" opacity=".17"/><path d="${d}" fill="none" stroke="${c}" stroke-width="5" stroke-linejoin="round" opacity=".36"/>` : '');
function pikePic(k, i, z) { // 창: 비스듬히 선 긴 자루 끝에 날과 술. 날의 결은 검과 같은 규칙으로 지역마다 달라요
  const g = i < 3 ? 0 : Math.max(1, z), len = 22 + Math.max(0, z) + k.len * 3, w = Math.max(3.8, k.wide * 104), y = r2(len - 37), wood = mix(k.grip, LT, 0.2), tas = z > 2 ? mix(k.guard, LT, 0.1) : '#b5402f';
  const half = (HALF[Math.max(0, z)] || LEAF)(w, len - w * 1.8), tip = `L0 ${r2(-len)}`, edge = `M0 -1${line(half.map(([a, b]) => [-a, b]))}${tip}${line(half.slice().reverse())}Z`;
  return `<g transform="translate(32 32) rotate(45)">${P(`M-1.6 ${y}H1.6V35H-1.6Z`, wood)}${P(`M0 ${y}H1.6V35H0Z`, mix(k.grip, DK, 0.2))}${L('M-1.9 13H1.9M-1.9 16H1.9', mix(k.guard, LT, 0.2), 1.4)}${P('M-2.3 32.5H2.3L0 38Z', mix(k.guard, LT, 0.2), rimOf(k.guard, 0.5))}
<g transform="translate(0 ${y})">${P('M-2 2L-5.6 11L-2.4 9.6L0 13L2.4 9.6L5.6 11L2 2Z', tas, rimOf(tas, 0.3))}${halo(edge, k.glow)}${P(edge, mix(k.blade, LT, 0.32))}${P(`M0 -1${line(half)}${tip}Z`, mix(k.blade, DK, 0.28))}${L(`M0 -4V${r2(4 - len)}`, z > 2 && k.glow ? k.glow : '#fff', z > 2 ? 1.3 : 0.8, `opacity="${z > 2 ? 0.95 : 0.5}"`)}
${i === 0 ? P(`M${r2(-w - 0.3)} ${r2(-len * 0.4)}l2.2 1.6-2.2 1.8zM${r2(w + 0.3)} ${r2(-len * 0.55)}l-1.9 1.4 1.9 1.5z`, '#221910') : ''}<g transform="scale(.76)">${P(GUARD[g], mix(k.guard, LT, 0.2), rimOf(k.guard, 0.5))}</g>${g > 1 ? `<circle r="${g > 3 ? 2.2 : 1.7}" fill="${g > 2 && k.glow ? k.glow : '#c8372a'}"/><circle cx="-.6" cy="-.6" r=".6" fill="#fff" opacity=".8"/>` : ''}</g></g>`;
}
// 도의 등(왼쪽)과 배(오른쪽). [폭의 배, 길이의 배]. 앞 지역은 밋밋하고, 가시, 얼음, 불꽃, 용의 이빨로 갈수록 거칠어요
const BACK = [[[-0.72, 0.02], [-0.64, 0.35], [-0.6, 0.62], [-0.82, 0.84]], [[-0.72, 0.02], [-0.64, 0.35], [-0.6, 0.66], [-1.1, 0.78], [-0.8, 0.88]], [[-0.72, 0.02], [-0.66, 0.28], [-1.6, 0.43], [-0.62, 0.48], [-0.66, 0.72], [-1.2, 0.84]], [[-0.7, 0.02], [-0.95, 0.2], [-0.6, 0.28], [-1.1, 0.5], [-0.62, 0.58], [-0.9, 0.84]], [[-0.72, 0.02], [-0.5, 0.18], [-0.88, 0.34], [-0.5, 0.5], [-1, 0.66], [-0.65, 0.84]], [[-0.75, 0.02], [-0.6, 0.2], [-1.5, 0.35], [-0.6, 0.4], [-1.7, 0.57], [-0.6, 0.62], [-1.6, 0.8], [-0.9, 0.86]]];
const SMOOTH = [[0.72, 0.02], [0.92, 0.28], [1.24, 0.55], [1.3, 0.74], [0.72, 0.92]];
const BELLY = [SMOOTH, SMOOTH, SMOOTH, [[0.7, 0.02], [1.1, 0.2], [0.85, 0.28], [1.4, 0.5], [1.1, 0.58], [1.45, 0.78], [0.75, 0.92]], [[0.72, 0.02], [1.05, 0.16], [0.8, 0.3], [1.35, 0.46], [1.05, 0.6], [1.5, 0.76], [0.85, 0.92]], [[0.75, 0.02], [0.9, 0.3], [1.45, 0.6], [1.75, 0.8], [0.95, 0.92]]];
function broadPic(k, i, z) { // 도: 배가 부르고 끝이 뒤로 젖혀진 넓은 칼. 자루 끝에 고리
  const g = i < 3 ? 0 : Math.max(1, z), n = Math.max(0, z), len = 38 + k.len * 6, w = Math.max(5.4, k.wide * 150), up = (len - 17) / 2, at = ([a, b]) => [a * w, -b * len];
  const back = BACK[n].map(at), belly = BELLY[n].map(at), tip = at([-0.95, 1]), turn = belly.slice().reverse(), edge = `M0 -.5${line([...back, tip, ...turn])}Z`, keen = `M${line([...belly, tip, ...turn.map(([a, b]) => [a * 0.42 - w * 0.02, b])]).slice(1)}Z`; // keen: 숫돌에 갈린 배
  const d = 0.98 * (17.6 + up) * 0.7071, x = 32 - d + 1.7, y = 31 + d + 1.7, tas = z > 2 ? k.guard : '#b5402f';
  return `${P(`M${r2(x)} ${r2(y)}q4.5 -1 7.5 2.4l-1.6 1.4q3 2 1.8 5.2q-2.4-4.2-6.2-4.4z`, mix(tas, LT, 0.12))}<g transform="translate(32 31) rotate(45) scale(.98) translate(2.4 ${r2(up)})">${halo(edge, k.glow)}${P(edge, mix(k.blade, DK, 0.16), rimOf(k.blade, 0.5))}${P(keen, mix(k.blade, LT, 0.55))}${L(`M${r2(-w * 0.12)} -5${line([at([-0.12, 0.4]), at([-0.1, 0.66])])}`, z > 2 && k.glow ? k.glow : mix(k.blade, DK, 0.5), z > 2 ? 1.5 : 1.1, `opacity="${z > 2 ? 0.95 : 0.6}"`)}
${i === 0 ? P(`M${r2(w * 1.06)} ${r2(-len * 0.36)}l-2.6 1.5 2.4 2zM${r2(w * 1.34)} ${r2(-len * 0.64)}l-2.4 1.3 2.2 2z`, '#221910') : ''}${P(GUARD[g], mix(k.guard, LT, 0.2), rimOf(k.guard, 0.5))}${P('M-2.8 2H2.8V14.5H-2.8Z', mix(k.grip, LT, 0.1))}${L('M-2.8 4.8l5.6 2M-2.8 8.2l5.6 2M-2.8 11.6l5.6 2', mix(k.grip, LT, 0.4), 0.9)}
<circle cy="17.6" r="3.2" fill="none" stroke="${mix(k.guard, LT, 0.25)}" stroke-width="2"/>${g > 1 ? `<circle cy=".4" r="${g > 3 ? 2.5 : 2}" fill="${g > 2 && k.glow ? k.glow : '#c8372a'}"/><circle cx="-.6" cy="-.3" r=".7" fill="#fff" opacity=".8"/>` : ''}</g>`;
}
const swordPic = (k, i) => { const z = zoneOf(i); return aura(z, k.glow) + ({ claw: clawPic, daggers: dartPic, pike: pikePic, broad: broadPic }[k.kind] || bladePic)(k, i, z) + spark(z, k.glow); };

// ───────── 갑옷 ─────────
function robePic(k0, i) {
  const z = zoneOf(i), e = SETS[i], k = { ...k0 };
  if (z >= 0) k.robe = [mix(k.robe, e.d, 0.12), mix(k.robe, e.d, 0.62), mix(e.d, e.m, 0.1), mix(e.m, e.d, 0.22), mix(e.d, e.m, 0.06), mix(e.d, DK, 0.12)][z]; // 지역마다 바탕이 달라요: 삼베, 물들인 베, 옻칠, 흰 비단, 붉은 비단, 검은 비단
  if (z > 1) { k.trim = z === 3 ? mix(e.d, DK, 0.1) : e.m; k.robe2 = k.trim; k.pads = z === 3 ? mix(e.d, LT, 0.1) : mix(e.d, LT, 0.22); }
  if (z > 2) { k.cloak = z === 3 ? e.d : mix(e.d, e.w || e.m, 0.3); k.wide = z > 3; k.sash = mix(e.g, e.w || e.m, 0.45); }
  const R = k.trim || k.robe2, rim = rimOf(k.robe), sleeve = mix(k.robe, DK, 0.13);
  const arm = k.wide
    ? `<path d="M25 13Q15 17 10 29L3.5 44Q11 49.5 19 48.5L24 33Z" fill="${sleeve}" ${rim}/><path d="M4.9 40.6L3.5 44Q11 49.5 19 48.5L20.2 45Q12 45.6 4.9 40.6Z" fill="${R}"/>`
    : `<path d="M25 13Q16.5 16 13.5 27L9 41L15.5 43.2L23.5 29Z" fill="${sleeve}" ${rim}/><path d="M12 31.8L9 41L15.5 43.2L21.3 33Z" fill="${k.robe2}"/><path d="M11 34.9L19.4 36.3M10 38.1L17.5 39.7" stroke="${k.sash}" stroke-width="1.3"/>`;
  const pad = z > 4 ? 'M12 22Q9 14 3 9.5Q14 7 22 9.6Q28 10.2 28 15Q20 15.5 12 22Z' : z > 3 ? 'M12 22Q9 16 6 13.5Q14 9 22 10Q28 10.2 28 15Q20 15.5 12 22Z' : 'M12.5 21.5Q12 11 22 10.2Q28 10.2 28 15Q20 15.5 12.5 21.5Z';
  return `${aura(z, e.w)}${k.cloak ? `<path d="M20 13Q32 8 44 13L57 50Q45 55.5 32 54.5Q19 55.5 7 50Z" fill="${mix(k.cloak, DK, 0.12)}"/>${k.trim ? `<path d="M7 50Q19 55.5 32 54.5Q45 55.5 57 50" fill="none" stroke="${k.trim}" stroke-width="1.7"/>` : ''}` : ''}${both(arm)}
<path d="M24.5 12.5Q32 16.5 39.5 12.5L42 30Q45.5 44 48.5 57Q32 62 15.5 57Q18.5 44 22 30Z" fill="${k.robe}" ${rim}/><path d="M32 14.5Q36 14.5 39.5 12.5L42 30Q45.5 44 48.5 57Q40 59.5 32 59.5Z" opacity=".13"/>
${k.quilt ? `<path d="M20 41Q32 44 44 41M18.9 46Q32 49.5 45.1 46M17.7 51Q32 54.6 46.3 51M23.5 24Q32 26.5 40.5 24" fill="none" stroke="${mix(k.robe, DK, 0.4)}" stroke-width="1" stroke-dasharray="2.2 1.5"/>` : ''}
${k.patch ? `<g fill="${k.patch}" stroke="${mix(k.patch, DK, 0.45)}" stroke-width=".7" stroke-dasharray="1.3 1"><path d="M20.5 43l6-1 .9 6.4-6 1zM37.6 38.4l5.4.900-.900 6-5.4-.900zM26 20.5l4.6-.600.5 4.6-4.6.600z"/></g>` : ''}
<path d="M16.3 53.5L15.5 57Q32 62 48.5 57L47.7 53.5Q32 58.2 16.3 53.5Z" fill="${R}"/><path d="M33.6 35L34.8 57" stroke="${R}" stroke-width="1.7"/>
<path d="M28.5 11L32 17.2L35.5 11Q32 12.7 28.5 11Z" fill="#efe6d2"/><path d="M24.5 12.5L28.5 11L35 22.5L32.4 26.6Z" fill="${mix(R, DK, 0.16)}"/><path d="M39.5 12.5L35.5 11L24.6 30L30 30Z" fill="${R}"/>
${z === 2 || z > 3 ? both(P('M31.5 19Q25 18.5 23 16.5L22.3 28.5Q27 30 31.5 30Z', mix(k.pads, LT, 0.06), rimOf(k.pads, 0.35))) + L('M23 22.5Q32 25.5 41 22.5', mix(k.pads, DK, 0.35), 1) : ''}
<path d="M21.9 29.5H42.1L43.2 35H20.8Z" fill="${k.sash}"/><path d="M31 34.5l-2.3 13 3.6.600 1.5-13.6zM33.6 34.5l2.6 11 3-.9-2.7-10.4z" fill="${mix(k.sash, DK, 0.18)}"/><path d="M30.3 29h4.4v6.6h-4.4z" ${GC}/>
${k.pads ? both(`<path d="${pad}" fill="${k.pads}" ${rimOf(k.pads, 0.4)}/><path d="M12.5 21.5Q20 15.5 28 15" fill="none" stroke="${R}" stroke-width="1.4"/>`) : ''}
${z === 3 ? `<g fill="#f7fbff">${[[21, 13], [25, 11.4], [29, 13.4], [35, 13.4], [39, 11.4], [43, 13]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.1"/>`).join('')}</g>` : ''}${z > 3 ? `<circle cx="32" cy="23" r="3.3" fill="${e.w}"/><circle cx="31" cy="22" r="1.1" fill="#fff" opacity=".85"/>` : ''}${z > 2 ? L('M21 49Q26 44 30 48.5M43.5 49Q39 44 36.5 48.5', mix(e.w || e.m, LT, 0.3), 1.3, 'opacity=".8"') : ''}${spark(z, e.w)}`;
}

// ───────── 투구 ─────────
const HEAD = '<path d="M28 47H36V58H28Z" fill="#574329"/><path d="M21 29Q20.5 17 32 17Q43.5 17 43 29L41.5 41Q38 50.5 32 50.5Q26 50.5 22.5 41Z" fill="#8a6c48"/><path d="M32 17Q43.5 17 43 29L41.5 41Q38 50.5 32 50.5Z" opacity=".17"/>'; // 나무 머리 모형
// 머리 위에 얹는 것만 그려요. 장비 그림은 나무 머리 위에, 초상은 얼굴 위에 얹어요. back은 머리 뒤에 깔리는 것
function hatArt(hat, a, b, z, gem = '#c8372a') {
  const rim = rimOf(a), dark = mix(a, DK, 0.3), horn = mix(mix(a, b, 0.35), LT, 0.3);
  const cone = `<path d="M32 8Q42 20 61 32.5Q48 41 32 41Q16 41 3 32.5Q22 20 32 8Z" fill="${a}" ${rim}/><path d="M32 8L13 36M32 8L23 39M32 8V39M32 8L41 39M32 8L51 36M21 20.5Q32 25 43 20.5M12 27.3Q32 34.5 52 27.3" fill="none" stroke="${mix(b, a, 0.25)}" stroke-width=".9" opacity=".8"/><path d="M3 32.5Q16 41 32 41Q48 41 61 32.5Q48 37.4 32 37.4Q16 37.4 3 32.5Z" fill="${b}"/>${z > 0 ? L('M12.5 26.5Q32 34 51.5 26.5', mix(b, LT, 0.4), 1.8) : ''}`, veil = mix(b, '#a7a2b4', 0.34);
  const wing = both(`<path d="M22 27Q11 24 5.5 10Q14 14.5 19 14.5Q21 18 22 27Z" fill="${mix(a, LT, 0.12)}" ${rim}/><path d="M21 24.5Q14 20.5 9.5 14.5" fill="none" stroke="${b}" stroke-width="1.1"/>`); // 뒤 지역의 관에 돋은 날개
  const art = {
    band: { back: `<path d="M42.6 26.5Q51 26 57 35L53.6 37.2Q49 31.5 42.8 31Z" fill="${dark}"/><path d="M42.8 29Q49.5 33 50.5 45L46.6 45.4Q46 36.5 42.6 32.5Z" fill="${a}"/>`, on: `<path d="M20.7 25.5Q32 30 43.3 25.5L43 31.5Q32 36 21 31.5Z" fill="${a}" ${rim}/><path d="M28.8 27.7Q32 28.6 35.2 27.7V33.4Q32 34.3 28.8 33.4Z" fill="${mix(b, LT, 0.25)}"/>` },
    satgat: { back: '', strap: L('M17.5 38Q22 50.5 32 53Q42 50.5 46.5 38', b, 1.3), on: cone },
    veil: { back: '', on: `<path d="M8 34Q32 43 56 34L53.5 57Q48.5 60.5 43.5 57.5Q38 61.5 32 58.5Q26 61.5 20.5 57.5Q15.5 60.5 10.5 57Z" fill="${veil}" opacity=".8"/><path d="M16 39L17.5 57M24.5 41L25 58.5M32 41.5V58M39.5 41L39 58.5M48 39L46.5 57" stroke="${LT}" stroke-opacity=".22" stroke-width="1"/>${cone}` },
    silk: { back: `<path d="M43 29Q50 36 48.5 50L44.6 49.5Q45.5 38 41.5 32Z" fill="${dark}"/>`, on: `<path d="M20.5 30Q17 13 32 11.5Q47 13 43.5 30Q32 25 20.5 30Z" fill="${a}" ${rim}/><path d="M25.5 14.5Q32 4.5 38.5 14.5Q32 18.5 25.5 14.5Z" fill="${mix(a, LT, 0.16)}" ${rim}/><path d="M20.4 30.2Q32 25.2 43.6 30.2" fill="none" stroke="${b}" stroke-width="2.2" stroke-linecap="round"/><ellipse cx="32" cy="21.5" rx="2.9" ry="3.7" fill="${b}"/>${z > 2 ? L('M23 20Q25 15 29 14.5M41 20Q39 15 35 14.5', b, 1.3) : ''}` },
    crown: { back: z > 2 ? wing : '', on: `<path d="M11 22.5L53 19.5" stroke="${b}" stroke-width="2.2" stroke-linecap="round"/><circle cx="11" cy="22.5" r="2.4" fill="${a}"/><circle cx="53" cy="19.5" r="2.4" fill="${a}"/><path d="M22 27L20.5 13.5L27 19.5L32 ${z > 2 ? 4 : 7.5}L37 19.5L43.5 13.5L42 27Q32 23.4 22 27Z" fill="${a}" ${rim}/><path d="M21 27.5Q32 23.5 43 27.5L42.5 32.5Q32 28.6 21.5 32.5Z" fill="${b}"/><path d="M32 15.5L34.8 19.6L32 23.7L29.2 19.6Z" fill="${gem}"/>` },
    horn: { back: both(`<path d="M22 24Q9 23 6.5 3.5Q1 20 9 28Q15 32.5 22 29.5Z" fill="${horn}" stroke="${mix(horn, DK, 0.45)}" stroke-width=".9"/><path d="M5.5 17Q8 17 10 15M8.5 24.5Q11.5 23 12.5 20.5M14.5 29.5Q16.5 27 16.5 24.5" fill="none" stroke="${mix(horn, DK, 0.4)}" stroke-width="1.2"/>`), on: `<path d="M20.2 31Q17.5 12 32 9.5Q46.5 12 43.8 31L39.5 28.5Q32 25.5 24.5 28.5Z" fill="${a}" ${rim}/><path d="M32 9.5Q46.5 12 43.8 31L39.5 28.5Q35.5 26.8 32 26.8Z" opacity=".18"/><path d="M30 26L29 8Q32 1.5 35 8L34 26Z" fill="${mix(b, LT, 0.16)}" ${rimOf(b, 0.5)}/><path d="M19.8 31.5Q26 26 32 26.2Q38 26 44.2 31.5L43 34.5Q37 30.5 32 33Q27 30.5 21 34.5Z" fill="${mix(b, LT, 0.1)}" ${rimOf(b, 0.5)}/><path d="M32 17L35.2 22L32 27L28.8 22Z" fill="${gem}"/><path d="M32 17L33.6 19.5L32 22L30.4 19.5Z" fill="#fff" opacity=".7"/>` },
  };
  return art[hat] || art.band;
}
function hatPic(k, i) { const z = zoneOf(i), w = SETS[i].w, h = hatArt(k.hat, k.color, k.color2, z, z > 1 && w ? w : '#c8372a'); return aura(z, w) + h.back + HEAD + (h.strap || '') + h.on + spark(z, w); }

// ───────── 장갑, 신발, 목걸이 ─────────
function glovePic(k, i) { // 손목 보호대가 달린 장갑. 앞 지역은 가죽끈, 뒤로 갈수록 쇠판과 날개와 보석
  const z = zoneOf(i), c = mix(k.color, LT, 0.12), m = mix(k.color2, DK, 0.08), dk = mix(k.color, DK, 0.35), sk = '#d9ab82', plate = z > 1;
  const finger = (x, y, n) => `<rect x="${x}" y="${y}" width="5.8" height="${30 - y}" rx="2.9" fill="${plate ? c : sk}" stroke="${dk}" stroke-width=".8"/>${plate ? `<path d="M${x + 0.7} ${y + 7}H${x + 5.1}V${y + 11}H${x + 0.7}ZM${x + 0.7} ${y + 12.5}H${x + 5.1}V${y + 16}H${x + 0.7}Z" fill="${m}"/>${z > 3 ? `<path d="M${x + 0.6} ${y + 3.5}L${x + 2.9} ${y - 3.5}L${x + 5.2} ${y + 3.5}Z" fill="${m}"/>` : ''}` : `<rect x="${x}" y="${y + 8.5}" width="5.8" height="${21.5 - y}" fill="${c}"/>`}`;
  const cuff = z > 2 ? 'M20.5 42H43.5L49 57Q32 63 15 57Z' : 'M21.5 42H42.5L45.5 57Q32 61.5 18.5 57Z';
  return `${aura(z, k.glow)}${z > 2 ? both(P(z > 4 ? 'M19 45L6 33L10.5 43L5 43.5L15 57Z' : 'M19 46L8.5 37.5L15.5 56Z', mix(k.color2, LT, 0.15), rimOf(k.color2, 0.6))) : ''}<g transform="rotate(-6 32 40)">
${P('M43 33Q46.5 25 51 23Q55 23 54 27.5Q51.5 36.5 42.5 42Z', plate ? c : sk, `stroke="${dk}" stroke-width=".8"`)}${finger(19.4, 12)}${finger(25.7, 8)}${finger(32, 9)}${finger(38.3, 13)}
${P('M19.4 26H44.2V35Q43.8 41 41 44H23Q19.4 41 19.4 35Z', c, `stroke="${dk}" stroke-width=".8"`)}${plate ? P('M21 25.5H42.7L41.5 35Q32 39.5 22.2 35Z', m, rimOf(k.color2, 0.6)) + [24.6, 32, 39.2].map((x) => `<circle cx="${x}" cy="29.2" r="1.5" fill="${mix(k.color2, LT, 0.6)}"/>`).join('') : L('M21 32Q32 35 43 32M22 37.5Q32 40.5 42 37.5', mix(k.color, LT, 0.4), 1.2, 'stroke-dasharray="2.2 2"')}
${P(cuff, z < 1 ? mix(k.color, LT, 0.2) : m, rimOf(z < 1 ? k.color : k.color2, 0.55))}${P('M32 42H42.5L45.5 57Q40 59.5 32 59.7Z', DK, 'opacity=".2"')}${z < 1 ? L('M25 45L39 50M39 45L25 50M24.5 50.5L40 56M39.5 50.5L24 56', k.color2, 1.5) : L('M20.5 47Q32 50.5 43.5 47M19.3 52Q32 56 44.7 52', dk, 1.5)}
<path d="M20.5 41H43.5V44.5H20.5Z" ${GC}/>${z > 0 ? `<path d="M32 45.5L36 50.5L32 55.5L28 50.5Z" fill="${k.glow || k.color}" stroke="${LT}" stroke-width=".8"/><circle cx="31" cy="49.3" r="1.1" fill="#fff" opacity=".8"/>` : ''}</g>${spark(z, k.glow)}`;
}
function shoePic(k, i) { // 코가 들린 가죽신 한 켤레. 뒤로 갈수록 쇠 정강이, 털, 날개, 불꽃
  const z = zoneOf(i), c = mix(k.color, LT, 0.1), m = mix(k.color2, DK, 0.06), dk = mix(k.color, DK, 0.4), low = z < 1; // 앞 지역은 목이 짧아요
  const body = low ? 'M20 25Q28 28 37 25L37.5 34Q39 40.5 47 42.5Q55 44.5 58.5 39.5Q62 45 58 51Q55.5 54.5 48 54.5H18.5Q17 45 19.5 36Z' : 'M18.5 10Q27 13 37 10L37.5 33Q38.5 40 47 42.5Q55 44.5 59 37.5Q62.5 44.5 58 51Q55.5 54.5 48 54.5H18.5Q16.5 45 19 34Z';
  const sole = 'M17.8 52.5H49Q55.5 52.5 59 48.5Q59 54 55.5 56.5Q53 58.5 48 58.5H17.8Z', y = low ? 22.5 : 7.5, cuff = `M17.5 ${y}Q27 ${y + 4} 38 ${y}L38.5 ${y + 7.5}Q28 ${y + 11.5} 17.5 ${y + 7.5}Z`;
  const boot = `${P(body, c, rimOf(k.color, 0.4))}${P('M37.5 33Q38.5 40 47 42.5Q55 44.5 59 40Q61 46 58 51Q55.5 54.5 48 54.5H30Q40 50 37.5 33Z', DK, 'opacity=".16"')}${P(sole, dk)}`;
  return `${aura(z, k.glow)}<g transform="translate(${low ? '-4 1' : '-1 0'})"><g transform="translate(-8 -4)" opacity=".62">${boot}</g>${z > 3 ? P('M20 44Q9 43 4 30Q11 34 13 33Q9 27 9.5 20Q16 29 20.5 33Z', z > 4 ? mix(k.glow || k.color2, LT, 0.4) : k.glow || k.color2, rimOf(k.color2, 0.7)) + L('M18.5 40Q12 38 8.5 34M18.5 35Q14.5 32 12.5 27', dk, 1) : ''}${boot}
${z > 0 ? P('M24.5 18Q29.5 19.5 35 17.5L35.5 33Q31 38 25.5 34Z', z > 1 ? m : mix(k.color, LT, 0.28), rimOf(k.color2, 0.5)) + L('M30 19V35', dk, 1) : L('M22 34L36 31.5M21.5 39.5L38 37', k.color2, 1.8)}${z > 1 ? P('M47 42.5Q55 44.5 59 37.5Q62.5 44.5 58 51Q55.5 53.5 50 53.5Q51.5 47 47 42.5Z', m, rimOf(k.color2, 0.6)) : ''}
${P('M18.2 40Q28 43.5 39.5 38.5L41.5 42Q29 47.5 18 44Z', mix(k.color2, k.color, z > 1 ? 0.1 : 0.5))}<path d="M27.5 40.5h5v5h-5z" ${GC}/>${z === 3 ? `<g fill="#f7fbff">${[19.5, 24, 28.5, 33, 37].map((x, n) => `<circle cx="${x}" cy="${n % 2 ? 13 : 11.5}" r="3.7"/>`).join('')}</g>` : P(cuff, z < 1 ? mix(k.color, k.color2, 0.4) : m, rimOf(k.color2, 0.55))}${z > 1 && k.glow ? `<circle cx="30" cy="25" r="2.4" fill="${k.glow}"/><circle cx="29.3" cy="24.3" r=".8" fill="#fff"/>` : ''}</g>${spark(z, k.glow)}`;
}
const CORD = ['#b5402f', '#b5402f', '#3f8a5a', '#c9962f', '#4f8fd0', '#d8453a', '#8a4ad0']; // 목걸이 끈. 처음 차림부터 지역 차례로
// 옥의 모양: 둥근 옥, 대나무 마디, 방패, 눈꽃, 초승달, 용의 고리
const JADE = ['M32 20A12 12 0 1 1 32 44A12 12 0 1 1 32 20ZM32 28A4 4 0 1 0 32 36A4 4 0 1 0 32 28Z', 'M23 20.5Q32 17.5 41 20.5L39.5 31L41.5 42.5Q32 46.5 22.5 42.5L24.5 31ZM32 27.5A3.5 3.5 0 1 0 32 34.5A3.5 3.5 0 1 0 32 27.5Z', 'M19 22Q25.5 24 32 18Q38.5 24 45 22Q46 38 32 47Q18 38 19 22ZM32 27L28 32L32 37L36 32Z', 'M32 16.5L36.5 24.5L45.5 24.5L41 32.5L45.5 40.5L36.5 40.5L32 48.5L27.5 40.5L18.5 40.5L23 32.5L18.5 24.5L27.5 24.5ZM32 28A4.5 4.5 0 1 0 32 37A4.5 4.5 0 1 0 32 28Z', 'M39 18A15 15 0 1 0 46.5 36A11.5 11.5 0 1 1 39 18Z', 'M32 17A15 15 0 1 1 32 47A15 15 0 1 1 32 17ZM32 23A9 9 0 1 0 32 41A9 9 0 1 0 32 23Z'];
function charmPic(k, i) {
  const z = zoneOf(i), e = SETS[i], n = Math.max(0, z), j = e.w ? mix(k.gem, '#a8f0cc', z < 2 ? 0.4 : 0.1) : mix('#8fcfae', k.gem, z < 0 ? 0.6 : 0.3), cord = CORD[z + 1], hi = mix(j, '#ffffff', 0.55), cap = mix(k.color, LT, 0.1); // 빛이 없는 벌은 옅은 옥빛이에요
  const tassel = (x, y, s) => `${L(`M32 ${z > 1 ? 45 : 43}Q${(32 + x) / 2} ${y - 2} ${x} ${y}`, cord, 1.5)}<path d="M${x - 2.2 * s} ${y}H${x + 2.2 * s}V${y + 2.6}H${x - 2.2 * s}Z" ${GC}/>${P(`M${r2(x - 2 * s)} ${y + 2.6}H${r2(x + 2 * s)}L${r2(x + 3.2 * s)} ${62 - (1 - s) * 6}H${r2(x - 3.2 * s)}Z`, cord)}${L(`M${x} ${y + 4}V${r2(61 - (1 - s) * 6)}`, mix(cord, LT, 0.4), 0.8)}`;
  return `${aura(z, e.w)}${L('M32 14Q22 9 27 3.5Q32 0 37 3.5Q42 9 32 14', cord, 1.9)}${z > 1 ? tassel(21, 49, 0.8) + tassel(43, 49, 0.8) : ''}${tassel(32, z > 1 ? 50 : 47.5, 1)}
<g transform="translate(32 13) rotate(45)"><rect x="-4.2" y="-4.2" width="8.4" height="8.4" fill="${cord}" stroke="${mix(cord, LT, 0.4)}" stroke-width=".9"/><path d="M-4.2 0H4.2M0 -4.2V4.2" stroke="${mix(cord, LT, 0.4)}" stroke-width=".9"/></g>
${k.gem && e.w ? `<path d="${JADE[n]}" fill="none" stroke="${e.w}" stroke-width="5" stroke-linejoin="round" opacity=".32"/>` : ''}<path d="${JADE[n]}" fill="${j}" fill-rule="evenodd" stroke="${z > 1 ? cap : mix(j, DK, 0.4)}" stroke-width="${z > 1 ? 1.7 : 1}" stroke-linejoin="round"/>${z < 2 ? L('M24.5 27Q27 22.5 32 22', hi, 1.7) : L('M22.5 28Q24 24.5 26.5 25', hi, 1.5)}
${z === 4 ? `<circle cx="38" cy="29" r="4.3" fill="${e.w}"/><circle cx="36.7" cy="27.6" r="1.3" fill="#fff"/>` : ''}${z > 4 ? `<circle cx="32" cy="32" r="5.6" fill="${mix(e.w, '#ffffff', 0.25)}"/>${star(32, 32, 5, '#ffffff')}${both(P('M20 24Q14 22 13 15Q19 19 24 20.5Z', cap))}` : ''}${spark(z, e.w)}`;
}
const DRAW = { sword: swordPic, robe: robePic, hat: hatPic, glove: glovePic, shoe: shoePic, charm: charmPic };
// 전설 무기 하나의 그림. i는 0~99(스테이지 차례), way는 무기의 모양을 정하는 캐릭터
export function uniqPic(i, way) { const kind = itemLook('sword', 0, way).kind; return keep(`u${i}${kind}`, () => svg(uniqSvg(i, kind), BOX)); }
// 장비 하나의 그림. s는 몇 번째 벌인지(data.js의 SETS), way는 무기의 모양을 정하는 캐릭터, uq는 고유 무기면 몇째 것인지(아니면 -1)
export function pic(slot, s, way, uq = -1) {
  if (slot === 'sword' && uq >= 0) return uniqPic(uq, way);
  const k = itemLook(slot, s, way); return keep(`${slot}${s}${k.kind || ''}`, () => svg(DRAW[slot](k, s), BOX));
}

// ───────── 영웅 초상 ─────────
// 명령판 왼쪽 칸에 들어가요. 얼굴과 갓. 검은 짙은 눈썹과 수염, 독은 푸르스름한 낯과 눈 밑 무늬, 암기는 복면과 흉터, 창은 풀어 내린 옆머리와 뺨의 번개 무늬, 도는 턱을 덮은 수염과 눈가의 흉터. 단계가 오를수록 뒤의 빛과 머리 모양과 뜬 것이 늘어요
const WAY = {
  sword: { c: '#7fbcff', deep: '#16294a', skin: '#e2b48c', hair: ['#241a14', '#241a14', '#2a2422', '#5a5a62', '#aeb8c4', '#f1f5fb'] },
  poison: { c: '#a6e05a', deep: '#17331a', skin: '#cfc79a', hair: ['#1e2a1c', '#1e2a1c', '#2c1f38', '#3f2358', '#1f5a3a', '#dff7a8'] },
  dart: { c: '#ffb45a', deep: '#3a1614', skin: '#d8a47c', hair: ['#1a171f', '#1a171f', '#1a171f', '#3a1412', '#3a2f5e', '#f2dfa6'] },
  spear: { c: '#8fb4ff', deep: '#1b1f56', skin: '#e0b592', hair: ['#1c1b2c', '#1c1b2c', '#262a52', '#3f4689', '#7485da', '#eaf0ff'] },
  dao: { c: '#ff9a5a', deep: '#47190d', skin: '#cd9266', hair: ['#1f1411', '#1f1411', '#33190f', '#612817', '#b4421d', '#ffdca6'] },
};
const BROW = { sword: 'M23.3 33.3L30 34.6', dao: 'M22.9 32.7L30.2 34.7' }; // 짙은 눈썹
const FLOAT = { // 3차부터 어깨 뒤에 뜬 것
  sword: (c) => P('M9 44L7 38V17L9 12L11 17V38Z', mix(c, '#ffffff', 0.5)) + P('M5 38.5H13V40.5H5ZM8 40.5H10V46H8Z', c),
  poison: (c) => `<circle cx="9.5" cy="37" r="4.2" fill="${c}"/><circle cx="8.3" cy="35.7" r="1.3" fill="#fff" opacity=".8"/><circle cx="7.5" cy="25" r="2.5" fill="${c}" opacity=".8"/>`,
  dart: (c) => P('M4 25L13 33L11.5 35ZM4 37L14 41L13 43.5Z', mix(c, '#ffffff', 0.5)) + L('M12.5 34.5L16 37.5M13.5 42.5L17 44', c, 1.9),
  spear: (c) => P('M9.5 9L13 20L11 29.5H8L6 20Z', mix(c, '#ffffff', 0.55)) + P('M9.5 9L13 20L11 29.5H9.5Z', mix(c, '#ffffff', 0.15)) + P('M8.5 29.5H10.5V47H8.5ZM6 29H13V31H6Z', c) + P('M4.6 15L1.8 21.5H4.2L2.4 28L6.4 19.6H4Z', mix(c, '#ffffff', 0.7)),
  dao: (c) => P('M8.6 44Q2.6 29 7 11.5Q14.6 26 12.6 44Z', mix(c, '#ffffff', 0.6)) + P('M7 11.5Q14.6 26 12.6 44H10.6Q11.4 26 7 11.5Z', mix(c, '#ffffff', 0.2)) + P('M6 43.5H15V45.7H6ZM9.4 45.7H11.6V50.5H9.4Z', c) + P('M5.4 25Q1 21.5 2.6 14.5Q4.4 18.5 6 16.5Q7.2 21 5.4 25Z', c),
};
export function heroPic(way, job) { const id = WAY[way] ? way : 'sword', n = Math.max(0, Math.min(5, Math.floor(job) || 0)); return keep(`h${id}${n}`, () => facePic(id, n)); }
function facePic(id, n) {
  const W = WAY[id], look = classLook(id, n), r = look.robe, set = n ? n * 5 + 5 : 0, hair = W.hair[n], glow = (set && SETS[set].w) || W.c;
  const kind = look.hat.hat === 'veil' ? 'satgat' : look.hat.hat, h = hatArt(kind, look.hat.color, look.hat.color2, n, glow), R = r.trim || r.robe2, eye = n > 3 ? mix(W.c, '#ffffff', 0.45) : id === 'poison' ? '#d8f06a' : '#fff8ea', sash = r.sash;
  const lift = { satgat: '3.2 -7.5) scale(.9', horn: '1.28 -1) scale(.96' }[kind], worn = (d) => (lift ? `<g transform="translate(${lift})">${d}</g>` : d); // 삿갓과 뿔투구는 눈을 덮지 않게 조금 올려 써요
  return svg(`<path d="M0 0H64V64H0Z" fill="${mix(W.deep, n > 4 ? glow : DK, n > 4 ? 0.3 : 0.45 - n * 0.09)}"/><circle cx="32" cy="30" r="${22 + n * 1.5}" fill="${W.c}" opacity="${r2(0.12 + n * 0.045)}"/>${n > 1 ? rays(n > 3 ? 16 : 10, 14, 44, 3.4, n > 4 ? glow : W.c, r2(0.1 + n * 0.05)) : ''}${n > 3 ? `<circle cx="32" cy="29" r="25" fill="none" stroke="${mix(glow, '#ffffff', 0.3)}" stroke-width="1.5" opacity=".75"/>` : ''}
${n > 2 ? both(FLOAT[id](n > 4 ? mix(W.c, glow, 0.4) : W.c)) : ''}${r.cloak ? P('M3 64Q4 47 22 45H42Q60 47 61 64Z', mix(r.cloak, DK, 0.15), rimOf(r.cloak, 0.3)) : ''}${worn(h.back)}
${both(P('M22 22Q17.5 34 19.5 47L25 45V24Z', hair))}${n > 2 ? both(P('M20.5 40Q17 50 19 58L24 52Z', hair)) : ''}${P('M27.5 44H36.5V56H27.5Z', mix(W.skin, DK, 0.25))}
${P('M6 64Q8 53.5 24 50.5L32 57L40 50.5Q56 53.5 58 64Z', r.robe, rimOf(r.robe, 0.35))}${both(P('M24 49L32 59.5V64H29L20.5 51Z', R))}${P('M28 62H36V64H28Z', sash)}${r.pads ? both(P(n > 3 ? 'M7 60Q4 53 1.5 50.5Q10 47.5 20.5 51.5Q17 56 7 60Z' : 'M7 60Q6.5 51 20.5 51.5Q17 56 7 60Z', r.pads, rimOf(r.pads, 0.45))) : ''}
${both(P('M22.5 32Q19 30.5 19.5 34.5Q20.2 39 23 39.5Z', mix(W.skin, DK, 0.1)))}${P('M21.5 28Q21 17 32 17Q43 17 42.5 28L41.5 39.5Q38.5 48.5 32 50.5Q25.5 48.5 22.5 39.5Z', W.skin)}${P('M32 17Q43 17 42.5 28L41.5 39.5Q38.5 48.5 32 50.5Z', DK, 'opacity=".12"')}
${P('M20.8 31Q20 16 32 15.5Q44 16 43.2 31Q41 25 36.5 24L32 26L27.5 24Q23 25 20.8 31Z', hair)}
${both(P('M23.8 36.3Q27 33.3 30.3 37Q27 38.7 23.8 36.3Z', eye) + (n > 3 ? '' : '<circle cx="27.3" cy="36.3" r="1.3" fill="#1a120c"/>') + L(BROW[id] || 'M23.5 33L30 34.8', n > 3 && BROW[id] ? hair : mix(hair, DK, 0.3), { sword: 2, dao: 2.7 }[id] || 1.4))}${L('M32 37.5L31 41.3H33', mix(W.skin, DK, 0.35), 1)}
${id === 'dart' ? P('M22.3 39.3Q32 37 41.7 39.3L41 43Q38.5 49.5 32 52Q25.5 49.5 23 43Z', n > 4 ? '#2a2018' : mix(r.robe2, DK, 0.35), rimOf(r.robe2, 0.3)) + L('M25 43Q32 41.5 39 43M26.5 46.5Q32 45 37.5 46.5', mix(r.robe2, LT, 0.25), 0.9) + L('M38.5 31L35.5 39', '#a8472f', 1.2) : L('M29 44.3Q32 45.3 35 44.3', '#7d3a2a', 1.3)}
${id === 'poison' ? both(P(n > 1 ? 'M23.5 38.5L27.5 39.5L24.8 45Z' : 'M24 39L27 39.7L25.2 42.5Z', n > 2 ? '#7d3fae' : '#5f8f3a')) + (n > 1 ? P('M32 46.5L33.3 50.5H30.7Z', '#7d3fae') : '') : ''}${id === 'sword' && n > 1 ? both(L('M31 43Q28 42.7 26.5 45.5', hair, 1.3)) + P(n > 3 ? 'M28.5 47.5Q32 49 35.5 47.5L32 60Z' : 'M29.8 48Q32 49 34.2 48L32 53.5Z', hair) : ''}
${id === 'spear' ? both(P('M21.6 29Q17.6 38 19.2 49L22.4 45.5Q21.8 37 24.6 30Z', hair)) + P(n > 1 ? 'M39.4 38.4L35.8 43.2H38.6L36.6 48.4L42 42H39.2L41.4 38.6Z' : 'M39.4 39L37 42.6H39L37.8 45.6L41 41.6H39.2Z', n > 3 ? '#ffffff' : W.c) : ''}${id === 'dao' ? both(P(n > 2 ? 'M22.4 37.5Q21.6 47 25.4 52.5Q28.6 58 32 60V50.6Q29.6 50.6 27.6 48.6Q24.6 44 22.4 37.5Z' : 'M22.4 38.5Q22 46 25.6 50.5Q28.6 54 32 54.6V50.4Q29.6 50.4 27.6 48.4Q24.6 44.4 22.4 38.5Z', hair) + L('M31.6 42.9Q28 42.2 25.8 45.4', hair, 1.9)) + L('M38.2 29.5L36.6 33M36 37.8L35 41.6', '#8f3a22', 1.4) : ''}
${kind === 'satgat' ? L('M20 30Q22.5 46 32 51.5Q41.5 46 44 30', look.hat.color2, 1.2) : ''}${worn(h.on)}${n > 3 ? star(51, 11, 3.6, '#ffffff') + star(12, 14, 2.6, mix(glow, '#ffffff', 0.6)) : ''}`, '3 2 58 58').replace('<svg ', '<svg preserveAspectRatio="xMidYMin slice" '); // 세로로 긴 칸도 꽉 채워요
}

// 스킬 그림(40×24). 그림은 mu.js에 스킬마다 하나씩 있어요
export const skPic = (m) => svg(m.icon, '0 0 40 24');

// 가면. figure.js가 3D 가면에 그리는 그림과 같은 생김새예요(그쪽 256칸을 64칸으로 줄였어요)
const FACE = 'M32 3.500C51.500 3.500 60.500 15 59.500 30.500C58.500 47.500 44 61 32 61.500C20 61 5.500 47.500 4.500 30.500C3.500 15 12.500 3.500 32 3.500Z';
const duo = (x, f) => f(x, 1) + f(64 - x, -1);
const face = (a, b) => `<path d="${FACE}" fill="${b}"/><path d="${FACE}" fill="${a}" transform="translate(3.400 2.500) scale(.894)"/>`;
const eyes = (x, y, rx, ry, deg, c) => duo(x, (X, s) => `<ellipse rx="${rx}" ry="${ry}" fill="${c}" transform="translate(${X} ${y}) rotate(${deg * s})"/>`);
const brows = (x, y, w, deg, sw, c) => duo(x, (X, s) => `<path d="M${-w} 0H${w}" stroke="${c}" stroke-width="${sw}" transform="translate(${X} ${y}) rotate(${deg * s})"/>`);
const dots = (x, y, r, c) => duo(x, (X) => `<circle cx="${X}" cy="${y}" r="${r}" fill="${c}"/>`);
const fangs = (x, y, d) => duo(x, (X) => `<path d="M${X - 2} ${y}H${X + 2}L${X} ${y + 4.6 * d}Z" fill="#fbf3df"/>`);
const nose = (c) => `<path d="M32 29L36 38H28Z" fill="${c}"/>`;
const grin = (y, w, h, c) => `<path d="M${32 - w} ${y}Q32 ${r2(y + h * 2.4)} ${32 + w} ${y}Q32 ${r2(y + h * 0.7)} ${32 - w} ${y}Z" fill="${c}"/>`;
const MASK = {
  wood: () => `${face('#b08350', '#7d5630')}<path d="M15 11Q11 30 14.500 46M26 6Q25 30 22 57M40 6Q39 30 43 56M50 12Q53 30 49 47" fill="none" stroke="#503016" stroke-opacity=".38" stroke-width="1"/>${eyes(19.5, 26, 6, 2.7, 10, '#1c120b')}${nose('#8d6238')}${grin(44, 11.5, 5, '#1c120b')}<path d="M25.500 45.300h3v2.400h-3zM30.500 45.900h3v2.500h-3zM35.500 45.300h3v2.400h-3z" fill="#e8d3a2"/>`,
  pale: () => `${face('#f1e9d8', '#c9bda4')}${dots(17.5, 37.5, 4.7, '#d4573f')}${eyes(20.5, 27, 4.8, 3, -7, '#231815')}${brows(20.5, 19.5, 6, -14, 1.9, '#231815')}${nose('#d9ccb2')}<circle cx="32" cy="46.500" r="2.900" fill="#a8372b"/>`,
  red: () => `${face('#bd3a2a', '#7c1f17')}${brows(20, 20.5, 7.5, 24, 3.2, '#1d1010')}${eyes(20.5, 28.5, 5.7, 3.5, 14, '#f3c74f')}${dots(21, 28.7, 1.8, '#1d1010')}${nose('#8f281d')}<path d="M19.500 49.500Q32 39.500 44.500 49.500Q32 48.500 19.500 49.500Z" fill="#2a0d0a"/>${fangs(24.5, 46, 1)}`,
  ox: () => `${both('<path d="M24 6Q12 8 7 1.500Q3.500 -4 3 -12Q-5 2 3.500 11.500Q9 17 15 15Z" fill="#efe2c4"/>')}${face('#6e452d', '#3e2416')}<ellipse cx="32" cy="46.500" rx="15.500" ry="11.500" fill="#c39768"/>${dots(26.5, 45, 2.3, '#2a160d')}<path d="M36.200 51.700A4.750 4.750 0 0 1 27.800 51.700" fill="none" stroke="#e3b14a" stroke-width="2"/>${eyes(19.5, 27, 5, 3.3, 11, '#f6e6c4')}${dots(20.5, 27.5, 2, '#1a0d08')}<path d="M32 8.500L37.500 19L32 24.500L26.500 19Z" fill="#e9dcc0"/>`,
  ghost: () => `${face('#6b7d99', '#35415a')}${brows(20, 20.5, 7.5, 28, 3, '#161c2a')}${eyes(20, 28, 6.3, 4.3, 11, '#ffe27a')}${dots(21, 28.5, 2, '#161c2a')}${nose('#46546e')}${grin(44, 14, 6.5, '#161c2a')}${fangs(24.5, 45, 1)}${fangs(29, 51.6, -1)}`,
  fox: () => `${both('<path d="M10 13Q9.500 -2 14 -12Q25 -5 29 5Z" fill="#f0e4d2"/><path d="M14.500 8Q14 -1 16 -6Q22 -2 24.500 4Z" fill="#c9705c"/>')}${face('#f6efe3', '#cdbfa8')}${both('<path d="M28.500 15Q19.500 18.500 12.500 14.500M19 40.500L11 39M19 44.500L11 44.600" fill="none" stroke="#c23b28" stroke-width="2.200" stroke-linecap="round"/>')}${eyes(20, 28, 6.8, 2.5, 22, '#c23b28')}${eyes(20, 28, 5, 1.4, 22, '#1d1210')}<path d="M28.500 43H35.500L32 47Z" fill="#1d1210"/><path d="M25 50Q28.500 53 32 48.500Q35.500 53 39 50" fill="none" stroke="#1d1210" stroke-width="1.400"/><circle cx="32" cy="13" r="3" fill="#c23b28"/>`,
  tiger: () => `${both('<circle cx="12.500" cy="3" r="8" fill="#d2822a"/><circle cx="13.500" cy="4" r="4" fill="#7a3d14"/>')}${face('#dd8d30', '#9c5516')}<ellipse cx="32" cy="47" rx="14.500" ry="10.500" fill="#f6ead2"/><g fill="none" stroke="#1f1310" stroke-width="2.700" stroke-linecap="round">${both('<path d="M29.500 11Q26 8 23.500 11.500M29.500 17.500Q24 14.500 20.500 18M8 34.500L15.500 36M8.800 40L15.500 41.500"/>')}<path d="M32 7V17.500"/></g>${eyes(20, 28.5, 6.3, 3.6, 19, '#e8e06a')}${dots(21, 28.5, 2, '#1f1310')}<path d="M27.500 39H36.500L32 43.500Z" fill="#7d2a22"/>${grin(47.5, 10.5, 5, '#3a120d')}${fangs(26.5, 48.4, 1)}`,
  ice: () => `${both('<path d="M27 6L29.5 -11L33 5ZM18 9L15 -8L25 6ZM9 18L-1 1L16 11ZM6 40L-3 35L6 32Z" fill="#aee6ff"/><path d="M29.5 -11L33 5L30 5.5ZM15 -8L25 6L21.5 7.5ZM-1 1L16 11L12.5 14.5Z" fill="#6fb4e0"/>')}${face('#d3efff', '#5f9cc8')}${both('<path d="M32 4.5L21 10L32 23Z" fill="#fff" opacity=".75"/><path d="M21 10L8 24L23 21Z" fill="#6eb0dc" opacity=".55"/><path d="M7 29.5L17.5 33.5L12.5 47Z" fill="#fff" opacity=".6"/><path d="M17.5 33.5L12.5 47L23.5 41.5Z" fill="#5494c8" opacity=".6"/><path d="M32 59L22 53.5L32 49Z" fill="#78bee8" opacity=".6"/>')}${brows(20, 21, 8, 21, 2.3, '#2f6fa8')}${eyes(20, 28.5, 6.8, 2.8, 17, '#153a63')}${eyes(20.5, 28.5, 3.8, 1.5, 17, '#9ff4ff')}<path d="M32 26L35.5 38.5H28.5Z" fill="#a5d6f2"/><path d="M24.5 46.5L32 44.5L39.5 46.5" fill="none" stroke="#1f4f80" stroke-width="1.8"/>`,
  blood: () => `${face('#a5141c', '#43060a')}${both('<path d="M29.5 7.5C25.5 15 17.5 10 15.5 15.5M17 48Q20.5 54 28 57M7 26L10 33.5M19.7 41.5A4.25 4.25 0 1 0 15.5 45.7" fill="none" stroke="#f0c258" stroke-width="1.5" stroke-linecap="round"/><circle cx="15.5" cy="41.5" r="1.5" fill="none" stroke="#f0c258" stroke-width="1.3"/>')}${brows(20, 21.5, 8, 23, 2.7, '#f0c258')}${eyes(20, 28.5, 7.2, 3.8, 15, '#f0c258')}${eyes(20, 28.5, 5.7, 2.5, 15, '#170406')}${dots(21.5, 28.7, 1.3, '#ffe9a0')}<path d="M32 10L35.2 16L32 23L28.8 16Z" fill="#f0c258"/><circle cx="32" cy="16.2" r="1.5" fill="#a5141c"/>${nose('#6f0c12')}<path d="M23.5 50.7Q32 46.2 40.5 50.7Q32 49.8 23.5 50.7Z" fill="#170406" stroke="#170406" stroke-width=".8"/>`,
  demon: () => `${both('<path d="M22 6.5Q9 8 4 -1Q1 -7 5 -13Q8 -4 14 -2Q22 0 27 5Z" fill="#e2d2a8"/><path d="M4 -1Q1 -7 5 -13Q6 -6 9.5 -3.5Z" fill="#a8925e"/>')}${face('#2b2634', '#09070d')}${both('<path d="M27 7L23.5 12L25 16.5M8 32L13 36L11 42.5M13 36L18.5 39L17.5 44" fill="none" stroke="#8a4ad8" stroke-width="1.4" stroke-linecap="round"/>')}${brows(19.5, 20.5, 8.5, 30, 3.2, '#d9a63f')}${eyes(20, 28.5, 7.2, 4.2, 19, '#5a1a12')}${eyes(20, 28.5, 6, 3, 19, '#ff5a2a')}${eyes(21, 28.7, 2.2, 1.7, 19, '#ffe9a0')}${nose('#14101a')}${grin(43, 15, 7, '#5a0f14')}${fangs(22.5, 44, 1.5)}${fangs(28, 52, -1)}<path d="M30.3 49H33.7L32 52Z" fill="#fbf3df"/>`,
};
// 7지역부터의 탈 여섯
Object.assign(MASK, {
  sand: () => `${face('#d9bd8a', '#8f7144')}<g fill="none" stroke-width="1.8" stroke-linecap="round"><path d="M12 11Q32 4 52 11M6 18Q32 13 58 20M7 42Q32 35 57 43M13 51Q32 45 51 52" stroke="#6e5028" stroke-opacity=".6"/><path d="M8 14.5Q32 8 56 15M6 38Q32 32 58 38M10 47Q32 41 54 48" stroke="#fff0cd" stroke-opacity=".6"/></g><path d="M5 24Q32 20.5 59 24L58 34Q32 31 6 34Z" fill="#3a2414"/>${eyes(20, 28.5, 6.2, 2.8, 9, '#ffe9bd')}${dots(21, 28.5, 2, '#1b6f74')}<path d="M32 10L35.8 15L32 20.5L28.2 15Z" fill="#2f9aa0"/><circle cx="32" cy="15" r="1.5" fill="#d8fff8"/>`,
  gold: () => `${both('<path d="M27 9L20.5 -11L13.5 7L16 13Z" fill="#f0c24a"/><path d="M20.5 -11L13.5 7L16 13Z" fill="#a8741c"/>')}${face('#f2c34c', '#9a6416')}${both('<path d="M29.5 6.5L17.5 8.5M26.500 7L11.500 12.500M23.500 7.500L7 17M7 32Q11 44 20.500 54" fill="none" stroke="#8a5510" stroke-width="1.700" stroke-linecap="round"/>')}${brows(20, 21, 7.5, 3, 2.3, '#3b230a')}${eyes(20, 27.5, 6.8, 2.8, 1, '#3b230a')}${eyes(20, 27.5, 3.5, 1.5, 1, '#7ff0e0')}<path d="M32 22L35.800 38.500H28.200Z" fill="#d29a2a"/><path d="M24.500 46Q32 48 39.500 46" fill="none" stroke="#3b230a" stroke-width="2" stroke-linecap="round"/><circle cx="32" cy="13.500" r="3.300" fill="#2aa79a"/><circle cx="31" cy="12.500" r="1" fill="#dffff8"/><path d="M29 51h6v8.500h-6z" fill="#c98e22"/>`,
  clay: () => `${face('#b77a55', '#6f442c')}${brows(20, 21.5, 6.5, -6, 2.3, '#7d4c31')}${eyes(20, 28, 5.5, 2.3, 0, '#5c3521')}${eyes(20, 28.5, 5, 1.2, 0, '#c98d68')}${nose('#8f5a3b')}<path d="M26 45.500H38M30.500 42.500Q24.500 41.500 21.500 46M33.500 42.500Q39.500 41.500 42.500 46" fill="none" stroke="#5c3521" stroke-width="1.900" stroke-linecap="round"/><path d="M46.500 6.500L42.500 15L47.500 21L44.500 26M10 37.500L16 42L14.500 48.500L20 53.500M53.500 37.500L49 41L51 46" fill="none" stroke="#3a1e10" stroke-opacity=".85" stroke-width="1.200"/>`,
  sea: () => `${both('<path d="M7 24L-4 14L-2 25L-5 34L6.500 36Z" fill="#5fc0e0"/><path d="M-4 14L-2 25L-5 34L1 27Z" fill="#2a6f98"/>')}${face('#2f86b8', '#123f66')}<g fill="none" stroke="#aaebff" stroke-opacity=".55" stroke-width="1.100"><path d="M14 8a4.500 4.500 0 0 0 9 0a4.500 4.500 0 0 0 9 0a4.500 4.500 0 0 0 9 0a4.500 4.500 0 0 0 9 0M9.500 13.500a4.500 4.500 0 0 0 9 0a4.500 4.500 0 0 0 9 0a4.500 4.500 0 0 0 9 0a4.500 4.500 0 0 0 9 0a4.500 4.500 0 0 0 9 0"/></g>${dots(18.5, 29, 7.2, '#e8fbff')}${dots(19.5, 29.500, 4, '#ffb03a')}${dots(20, 29.700, 2, '#0a1c2c')}<ellipse cx="32" cy="49" rx="14" ry="8" fill="#bfeefa"/><ellipse cx="32" cy="48.500" rx="10" ry="4.300" fill="#0d2b44"/>${fangs(25, 45, 0.9)}${fangs(29.700, 45, 0.9)}`,
  skull: () => `${face('#f3eee0', '#b3a88c')}${eyes(20, 27.5, 8.2, 7, 6, '#15100c')}${dots(20.5, 28.5, 2.800, '#ff6a2a')}${dots(20.5, 28.500, 1.300, '#ffe7a8')}<path d="M32 33L36.300 41L32 39L27.700 41Z" fill="#15100c"/><path d="M19 46H45V53.500H19Z" fill="#15100c"/><path d="M20 45h3v4h-3zM24.300 45h3v4h-3zM28.600 45h3v4h-3zM32.900 45h3v4h-3zM37.200 45h3v4h-3zM41.500 45h3v4h-3zM20 50.500h3v4h-3zM24.300 50.500h3v4h-3zM28.600 50.500h3v4h-3zM32.900 50.500h3v4h-3zM37.200 50.500h3v4h-3zM41.500 50.500h3v4h-3z" fill="#f3eee0"/><path d="M37.500 4.500L35.500 10.500L39.500 15.500" fill="none" stroke="#8d8167" stroke-width="1.300"/>`,
  jade: () => `${both('<path d="M24 6Q17 2 15 -4Q13 -9 14 -13Q17 -8 19 -5L15.500 -11Q20 -6 22 -1Q25 3 28 5Z" fill="#e6c25a"/><path d="M16 -1Q9 -2 6 -8Q12 -6 17 -5Z" fill="#e6c25a"/>')}${face('#6fd8ae', '#1f7258')}${both('<path d="M30 10Q22 6.500 16.500 13Q12 18 7 16.500M24.500 44Q13 40 8 50M15 37.500A3.300 3.300 0 1 0 11.500 41" fill="none" stroke="#d9b04a" stroke-width="1.900" stroke-linecap="round"/>')}${brows(20, 22, 7.5, 22, 2.7, '#0f4a3a')}${eyes(20, 28.5, 6.8, 3.3, 17, '#0f4a3a')}${eyes(20, 28.5, 5.200, 2.200, 17, '#ffe37a')}${eyes(21, 28.700, 1.300, 2, 10, '#12241d')}<ellipse cx="32" cy="41" rx="7.500" ry="4.500" fill="#4bb48c"/>${dots(29, 41, 1.300, '#0f4a3a')}${grin(47, 11.5, 3.2, '#0c3429')}${fangs(24.5, 47.5, 1.1)}<circle cx="32" cy="15.500" r="2.500" fill="#ffe9a8"/>`,
});
export const maskPic = (kind) => svg((MASK[kind] || MASK.wood)(), '-5 -13 74 76');
