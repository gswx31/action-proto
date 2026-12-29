// 화면에 그리는 그림(SVG): 장비 여섯 칸, 보스 가면, 스킬. 색은 data.js의 itemLook에서 와요. 그림판(three)은 쓰지 않아요.
import { itemLook } from './data.js';
import { svg } from './ui_kit.js';

// ───────── 그림(SVG). 색은 data.js의 look에서 가져와요 ─────────
const BOX = '0 0 64 64', DK = '#120c07', LT = '#fff4dc';
const both = (d) => `${d}<g transform="matrix(-1 0 0 1 64 0)">${d}</g>`; // 왼쪽 반을 그려 오른쪽에 뒤집어 붙여요
const r2 = (v) => +v.toFixed(2);
const mix = (a, b, k) => { const p = parseInt(a.slice(1), 16), q = parseInt(b.slice(1), 16), f = (s) => Math.round(((p >> s) & 255) * (1 - k) + ((q >> s) & 255) * k); return `rgb(${f(16)},${f(8)},${f(0)})`; };

function swordPic(k, i) {
  const g = i > 14 ? 3 : i > 2 ? 1 : 0; // 뒤로 갈수록 코등이와 수술과 보석이 붙어요
  const L = k.len * 50, w = Math.max(2.5, k.wide * 76), s = L - w * 3, up = (L - 19) / 2; // w: 날 폭의 반(그림에서는 폭을 키워요)
  const edge = `M${r2(-w)} -1V${r2(-s)}L0 ${r2(-L)}L${r2(w)} ${r2(-s)}V-1Z`;
  const d = 0.92 * (17 + up) * 0.7071, x = 32 - d, y = 31 + d; // 칼자루 끝. 붉은 수술이 여기서 아래로 늘어져요
  return svg(`${g > 0 ? `<path d="M${r2(x)} ${r2(y)}q3 .6 3.4 4" fill="none" stroke="#d9914a" stroke-width="1.3"/><path d="M${r2(x + 2)} ${r2(y + 3.6)}h3l1.4 6.2h-5.8z" fill="#b5402f"/>` : ''}
<g transform="translate(32 31) rotate(45) scale(.92) translate(0 ${r2(up)})">
${k.glow ? `<path d="${edge}" fill="none" stroke="${k.glow}" stroke-width="10" stroke-linejoin="round" opacity=".17"/><path d="${edge}" fill="none" stroke="${k.glow}" stroke-width="5" stroke-linejoin="round" opacity=".36"/>` : ''}
<path d="${edge}" fill="${mix(k.blade, LT, 0.32)}"/><path d="M0 -1V${r2(-L)}L${r2(w)} ${r2(-s)}V-1Z" fill="${mix(k.blade, DK, 0.28)}"/><path d="M0 -4V${r2(4 - L)}" stroke="#fff" stroke-opacity=".5" stroke-width=".8"/>
${i === 0 ? `<path d="M${r2(-w - 0.4)} ${r2(-L * 0.36)}l2.3 1.8-2.3 2zM${r2(-w - 0.4)} ${r2(-L * 0.63)}l1.8 1.3-1.8 1.8zM${r2(w + 0.4)} ${r2(-L * 0.5)}l-1.9 1.5 1.9 1.6z" fill="#221910"/>` : ''}
<path d="${g > 0 ? 'M-10 -3.6Q-6 .4 0 -1.8Q6 .4 10 -3.6Q9 3 0 3Q-9 3 -10 -3.6Z' : 'M-7.500 -1.700H7.500V1.900H-7.500Z'}" fill="${mix(k.guard, LT, 0.16)}"/>
<path d="M-2.500 2H2.500V15H-2.500Z" fill="${mix(k.grip, LT, 0.1)}"/><path d="M-2.500 5l5 2M-2.500 8.400l5 2M-2.500 11.800l5 2" stroke="${mix(k.grip, LT, 0.4)}" stroke-width=".9"/>
<ellipse cy="16.600" rx="3.700" ry="2.700" fill="${mix(k.guard, LT, 0.16)}"/>${g > 2 ? '<circle cy=".600" r="1.900" fill="#c8372a"/>' : ''}</g>`, BOX);
}

function robePic(k) {
  const R = k.trim || k.robe2, rim = `stroke="${mix(k.robe, LT, 0.42)}" stroke-width=".9" stroke-linejoin="round"`, sleeve = mix(k.robe, DK, 0.13);
  const arm = k.wide
    ? `<path d="M25 13Q15 17 10 29L3.500 44Q11 49.500 19 48.500L24 33Z" fill="${sleeve}" ${rim}/><path d="M4.900 40.600L3.500 44Q11 49.500 19 48.500L20.200 45Q12 45.600 4.900 40.600Z" fill="${R}"/>`
    : `<path d="M25 13Q16.500 16 13.500 27L9 41L15.500 43.200L23.500 29Z" fill="${sleeve}" ${rim}/><path d="M12 31.800L9 41L15.500 43.200L21.300 33Z" fill="${k.robe2}"/><path d="M11 34.900L19.400 36.300M10 38.100L17.500 39.700" stroke="${k.sash}" stroke-width="1.300"/>`;
  return svg(`${k.cloak ? `<path d="M20 13Q32 8 44 13L57 50Q45 55.500 32 54.500Q19 55.500 7 50Z" fill="${mix(k.cloak, DK, 0.12)}"/>${k.trim ? `<path d="M7 50Q19 55.500 32 54.500Q45 55.500 57 50" fill="none" stroke="${k.trim}" stroke-width="1.700"/>` : ''}` : ''}${both(arm)}
<path d="M24.500 12.500Q32 16.500 39.500 12.500L42 30Q45.500 44 48.500 57Q32 62 15.500 57Q18.500 44 22 30Z" fill="${k.robe}" ${rim}/><path d="M32 14.500Q36 14.500 39.500 12.500L42 30Q45.500 44 48.500 57Q40 59.500 32 59.500Z" opacity=".13"/>
${k.quilt ? `<path d="M20 41Q32 44 44 41M18.900 46Q32 49.500 45.100 46M17.700 51Q32 54.600 46.300 51M23.500 24Q32 26.500 40.500 24" fill="none" stroke="${mix(k.robe, DK, 0.4)}" stroke-width="1" stroke-dasharray="2.200 1.500"/>` : ''}
${k.patch ? `<g fill="${k.patch}" stroke="${mix(k.patch, DK, 0.45)}" stroke-width=".7" stroke-dasharray="1.300 1"><path d="M20.500 43l6-1 .9 6.400-6 1zM37.600 38.400l5.400.900-.900 6-5.400-.900zM26 20.500l4.600-.600.500 4.600-4.600.600z"/></g>` : ''}
<path d="M16.300 53.500L15.500 57Q32 62 48.500 57L47.700 53.500Q32 58.200 16.300 53.500Z" fill="${R}"/><path d="M33.600 35L34.800 57" stroke="${R}" stroke-width="1.700"/>
<path d="M28.500 11L32 17.200L35.500 11Q32 12.700 28.500 11Z" fill="#efe6d2"/><path d="M24.500 12.500L28.500 11L35 22.500L32.400 26.600Z" fill="${mix(R, DK, 0.16)}"/><path d="M39.500 12.500L35.500 11L24.600 30L30 30Z" fill="${R}"/>
<path d="M21.900 29.500H42.100L43.200 35H20.800Z" fill="${k.sash}"/><path d="M31 34.500l-2.300 13 3.600.600 1.500-13.600zM33.600 34.500l2.600 11 3-.9-2.700-10.400z" fill="${mix(k.sash, DK, 0.18)}"/><path d="M30.300 29h4.400v6.600h-4.400z" fill="${mix(k.sash, LT, 0.14)}"/>
${k.pads ? both(`<path d="M12.500 21.500Q12 11 22 10.200Q28 10.200 28 15Q20 15.500 12.500 21.500Z" fill="${k.pads}"/><path d="M12.500 21.500Q20 15.500 28 15" fill="none" stroke="${R}" stroke-width="1.400"/>`) : ''}`, BOX);
}

function hatPic({ hat, color: a, color2: b }) {
  const rim = `stroke="${mix(a, LT, 0.42)}" stroke-width=".9" stroke-linejoin="round"`, dark = mix(a, DK, 0.3);
  const head = '<path d="M28 47H36V58H28Z" fill="#574329"/><path d="M21 29Q20.500 17 32 17Q43.500 17 43 29L41.500 41Q38 50.500 32 50.500Q26 50.500 22.500 41Z" fill="#8a6c48"/><path d="M32 17Q43.500 17 43 29L41.500 41Q38 50.500 32 50.500Z" opacity=".17"/>'; // 나무 머리 모형
  const cone = `<path d="M32 8Q42 20 61 32.500Q48 41 32 41Q16 41 3 32.500Q22 20 32 8Z" fill="${a}" ${rim}/><path d="M32 8L13 36M32 8L23 39M32 8V39M32 8L41 39M32 8L51 36M21 20.500Q32 25 43 20.500M12 27.300Q32 34.500 52 27.300" fill="none" stroke="${mix(b, a, 0.25)}" stroke-width=".9" opacity=".8"/><path d="M3 32.500Q16 41 32 41Q48 41 61 32.500Q48 37.400 32 37.400Q16 37.400 3 32.500Z" fill="${b}"/>`;
  const veil = mix(b, '#a7a2b4', 0.34);
  const draw = {
    band: () => `${head}<path d="M42.600 26.500Q51 26 57 35L53.600 37.200Q49 31.500 42.800 31Z" fill="${dark}"/><path d="M42.800 29Q49.500 33 50.500 45L46.600 45.400Q46 36.500 42.600 32.500Z" fill="${a}"/><path d="M20.700 25.500Q32 30 43.300 25.500L43 31.500Q32 36 21 31.500Z" fill="${a}" ${rim}/><path d="M28.800 27.700Q32 28.600 35.200 27.700V33.400Q32 34.300 28.800 33.400Z" fill="${b}"/>`,
    satgat: () => `${head}<path d="M17.500 38Q22 50.500 32 53Q42 50.500 46.500 38" fill="none" stroke="${b}" stroke-width="1.300"/>${cone}`,
    veil: () => `${head}<path d="M8 34Q32 43 56 34L53.500 57Q48.500 60.500 43.500 57.500Q38 61.500 32 58.500Q26 61.500 20.500 57.500Q15.500 60.500 10.500 57Z" fill="${veil}" opacity=".8"/><path d="M16 39L17.500 57M24.500 41L25 58.500M32 41.500V58M39.500 41L39 58.500M48 39L46.500 57" stroke="${LT}" stroke-opacity=".22" stroke-width="1"/>${cone}`,
    silk: () => `<path d="M43 29Q50 36 48.500 50L44.600 49.500Q45.500 38 41.500 32Z" fill="${dark}"/>${head}<path d="M20.500 30Q17 13 32 11.500Q47 13 43.500 30Q32 25 20.500 30Z" fill="${a}" ${rim}/><path d="M25.500 14.500Q32 4.500 38.500 14.500Q32 18.500 25.500 14.500Z" fill="${mix(a, LT, 0.16)}" ${rim}/><path d="M20.400 30.200Q32 25.200 43.600 30.200" fill="none" stroke="${b}" stroke-width="2.200" stroke-linecap="round"/><ellipse cx="32" cy="21.500" rx="2.900" ry="3.700" fill="${b}"/>`,
    crown: () => `${head}<path d="M11 22.500L53 19.500" stroke="${b}" stroke-width="2.200" stroke-linecap="round"/><circle cx="11" cy="22.500" r="2.400" fill="${a}"/><circle cx="53" cy="19.500" r="2.400" fill="${a}"/><path d="M22 27L20.500 13.500L27 19.500L32 7.500L37 19.500L43.500 13.500L42 27Q32 23.400 22 27Z" fill="${a}" ${rim}/><path d="M21 27.500Q32 23.500 43 27.500L42.500 32.500Q32 28.600 21.500 32.500Z" fill="${b}"/><path d="M32 15.500L34.800 19.600L32 23.700L29.200 19.600Z" fill="#c8372a"/>`,
  };
  return svg((draw[hat] || draw.band)(), BOX);
}
// 장갑, 신발, 목걸이. 장갑과 신발은 color 바탕에 color2 쇠붙이, 목걸이는 color 줄에 gem 구슬이에요
const glovePic = (k) => svg(`<path d="M20 58V40Q13 34 13 26l5-3 5 9V12h6v16h2V8h6v20h2V11h6v20h2V17h5v22q0 9-6 14v5z" fill="${k.color}" stroke="${mix(k.color, LT, 0.4)}" stroke-width="1"/><path d="M19 44h28v8H19z" fill="${k.color2}"/>`, BOX);
const shoePic = (k) => svg(`<path d="M22 8h18v28q12 4 16 12v8H18V44z" fill="${k.color}" stroke="${mix(k.color, LT, 0.4)}" stroke-width="1"/><path d="M18 52h38v5H18zM22 14h18v5H22z" fill="${k.color2}"/>`, BOX);
const charmPic = (k) => svg(`<path d="M12 10Q14 40 32 42Q50 40 52 10" fill="none" stroke="${k.color}" stroke-width="3" stroke-dasharray="4 2"/><circle cx="32" cy="47" r="10" fill="${k.gem}" stroke="${mix(k.gem, LT, 0.5)}" stroke-width="2"/><circle cx="29" cy="44" r="3" fill="#fff" opacity=".6"/>`, BOX);
const DRAW = { sword: swordPic, robe: robePic, hat: hatPic, glove: glovePic, shoe: shoePic, charm: charmPic };
export const pic = (slot, s, way) => DRAW[slot](itemLook(slot, s, way), s); // 장비 하나의 그림. s는 몇 번째 벌인지(data.js의 SETS), way는 무기의 모양을 정하는 캐릭터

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
};
export const maskPic = (kind) => svg((MASK[kind] || MASK.wood)(), '-5 -13 74 76');
