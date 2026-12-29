// 무명검객 화면: 들판 위의 글자와 단추, 스킬 단추, 이름표와 말풍선, 장비와 스킬과 지역 이동 창, 캐릭터 고르기와 전직, 제목, 방치 보상, 승리 창, 끝 카드.
// 3D는 건드리지 않아요. ctx.root 안에 DOM만 넣어요. 클래스와 움직임 이름은 h-로 시작하고, on이나 ok 같은 상태 이름은 h- 클래스에 붙여서만 써요.
// refresh()는 바뀐 값만 DOM에 써요. 화면 시간은 느려짐이 없는 진짜 시간(time.raw)으로 흘러요.
// 화면에 뜨는 글은 실제 게임에서 쓰는 짧은 말로만 써요: 단추와 이름표는 낱말, 알림은 '은자가 부족합니다' 꼴. 풀어 쓴 설명은 넣지 않아요.
import { S, save, wipe, bus, view, time, toScreen, report, buzz, clamp, lerp, smooth, damp, rnd, V, fmtNum, level, capped, JOB_LV, JOB_MAX, pf, hasPf, ALL } from './core.js';
import { GRADE, SLOTS, SLOT_IDS, SLOT_NAME, SLOT_STAT, SET_K, setCount, tierOf, gearName, upCost, UP_MAX, upGear, canUpGear, power, ZONES, MASTERS, masterTitle, STAGES, stageNow, stageLock, hasBossGear, bossGearLeft, bossGearName, heroStats, jobStats } from './data.js';
import { LINES, LINE_IDS, SLOT_KIND, SK_MAX, jobName, skillOf, valOf, line, pts, canUp, raise, autoSpend } from './mu.js';
import { COIN } from './signs.js';

// ───────── 작은 도구 ─────────
const make = (tag, cls, html) => { const e = document.createElement(tag); e.className = cls; if (html) e.innerHTML = html; return e; };
const put = (e, s) => { if (e._s !== s) { e._s = s; e.textContent = s; } };
const putH = (e, s) => { if (e._s !== s) { e._s = s; e.innerHTML = s; } };
const tog = (e, c, on) => { const k = `_${c}`; on = !!on; if (e[k] !== on) { e[k] = on; e.classList.toggle(c, on); } };
const setX = (e, k) => { k = Math.round(k * 500) / 500; if (e._x !== k) { e._x = k; e.style.transform = `scaleX(${k})`; } };
const anim = (e, frames, ms, o) => { try { return e.animate ? e.animate(frames, { duration: ms, easing: 'cubic-bezier(.2,.8,.2,1)', ...o }) : null; } catch (x) { return null; } };
const stop = (e) => e.stopPropagation();
const POP = [{ transform: 'none' }, { transform: 'translateY(-3px) scale(1.14)', offset: 0.35 }, { transform: 'none' }];
const NOPE = [0, -5, 5, -3, 0].map((x) => ({ transform: `translateX(${x}px)` }));

const euro = (w) => { const k = (w.charCodeAt(w.length - 1) - 0xac00) % 28; return `${w}${k && k !== 8 ? '으로' : '로'}`; }; // 검객으로, 검호로
const spanOf = (sec) => { const m = Math.max(1, Math.round(sec / 60)), h = Math.floor(m / 60), r = m % 60; return h ? (r ? `${h}시간 ${r}분` : `${h}시간`) : `${m}분`; };

// ───────── 장비와 세기 ─────────
const GRADE_INK = ['#5d523d', '#36702b', '#28598f', '#6d3f97', '#a05a08']; // 등급 색은 어두운 바탕에 맞춘 색이라 한지 위에서는 짙게 써요
const tagOf = (g, name) => `[${GRADE[g].name}] ${name}`;
const statOf = (slot, st) => (slot === 'sword' ? fmtNum(st.atk) : slot === 'robe' ? fmtNum(st.hp) : `${Math.round(st.gi * 100)}%`);
const upped = (slot) => heroStats({ ...S.gear, [slot]: { ...S.gear[slot], up: S.gear[slot].up + 1 } }); // 한 번 더 강화했을 때의 능력치

// ───────── 그림(SVG). 색은 data.js의 look에서 가져와요 ─────────
const BOX = '0 0 64 64', DK = '#120c07', LT = '#fff4dc';
const svg = (body, box = '0 0 24 24') => `<svg viewBox="${box}" aria-hidden="true">${body}</svg>`;
const both = (d) => `${d}<g transform="matrix(-1 0 0 1 64 0)">${d}</g>`; // 왼쪽 반을 그려 오른쪽에 뒤집어 붙여요
const r2 = (v) => +v.toFixed(2);
const mix = (a, b, k) => { const p = parseInt(a.slice(1), 16), q = parseInt(b.slice(1), 16), f = (s) => Math.round(((p >> s) & 255) * (1 - k) + ((q >> s) & 255) * k); return `rgb(${f(16)},${f(8)},${f(0)})`; };

function swordPic({ look: k }, i) {
  const g = i > 5 ? 3 : i > 1 ? 1 : 0; // 뒤로 갈수록 코등이와 수술과 보석이 붙어요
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

function robePic({ look: k }) {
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

function hatPic({ look: { hat, color: a, color2: b } }) {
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
const pic = (slot, i) => { const it = SLOTS[slot][i]; return slot === 'sword' ? swordPic(it, i) : slot === 'robe' ? robePic(it) : hatPic(it); };

// 스킬 그림(40×24). 그림은 mu.js에 스킬마다 하나씩 있어요
const skPic = (m) => svg(m.icon, '0 0 40 24');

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
const maskPic = (kind) => svg((MASK[kind] || MASK.wood)(), '-5 -13 74 76');

const IC = {
  snd: svg('<path d="M3.500 9.300H7.200L12.200 4.800V19.200L7.200 14.700H3.500Z" fill="currentColor"/><g fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round"><path class="on" d="M15.300 9.200Q17.300 12 15.300 14.800M18.100 6.700Q21.900 12 18.100 17.300"/><path class="off" d="M15.600 9.400L20.800 14.600M20.800 9.400L15.600 14.600"/></g>'),
  x: svg('<path d="M5 5L19 19M19 5L5 19" fill="none" stroke="currentColor" stroke-width="2.300" stroke-linecap="round"/>'),
  gear: svg('<path d="M21.500 2.500L20.700 7.200L11.300 16.300L7.700 12.700L16.800 3.300Z" fill="currentColor"/><path d="M4.800 11.300L12.700 19.200" fill="none" stroke="currentColor" stroke-width="2.500" stroke-linecap="round"/><path d="M8 16L3.700 20.300" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>'),
  skill: svg('<path d="M2 21Q14.500 16.500 21.500 2.500Q17 17 2 21Z" fill="currentColor"/><path d="M22 21Q9.500 16.500 2.500 2.500Q7 17 22 21Z" fill="currentColor"/><path d="M12 1.500l1.100 2.900 2.900 1.100-2.900 1.100L12 9.500l-1.100-2.900L8 5.500l2.900-1.100z" fill="currentColor"/>'),
  map: svg('<circle cx="12" cy="12" r="9.400" fill="none" stroke="currentColor" stroke-width="1.900"/><path d="M12 7.200a4.800 4.800 0 1 1-4.800 4.800" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="12" r="1.900" fill="currentColor"/><path d="M12 1v3M12 20v3M1 12h3M20 12h3" stroke="currentColor" stroke-width="1.700" stroke-linecap="round"/>'),
  job: svg('<path d="M12 1.500l2.700 6 6.500.7-4.900 4.300 1.400 6.400L12 15.600l-5.700 3.300 1.400-6.400L2.800 8.200l6.500-.7z" fill="currentColor"/><path d="M6 21.500h12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'),
  up: svg('<path d="M12 3L20.500 12H15.500V20.500H8.500V12H3.500Z" fill="#c98f2e"/>'),
  lamp: svg('<path d="M12 1V4M12 19.500V23" stroke="currentColor" stroke-width="1.500" stroke-linecap="round"/><path class="lb" d="M7.600 6.300H16.400Q21.500 12 16.400 17.700H7.600Q2.500 12 7.600 6.300Z" stroke="currentColor" stroke-width="1.400"/><path class="lr" d="M12 6.300V17.700M9.200 6.300Q6.400 12 9.200 17.700M14.800 6.300Q17.600 12 14.800 17.700" fill="none" stroke-width="1.100"/><path d="M8 3.900H16V6.500H8ZM8 17.500H16V20.100H8Z" fill="currentColor"/>'),
  chi: svg('<path d="M12.600 1.800Q19.600 7.600 19.600 14.200A7.600 7.600 0 0 1 4.400 14.200Q4.400 10 8.600 6.400Q8.500 10.400 10.900 11.600Q13.800 7.400 12.600 1.800Z" fill="#c98f2e"/><path d="M12.200 12.200Q15.600 14.600 14.800 17.400A3.200 3.200 0 0 1 8.900 17.200Q8.700 14.800 12.200 12.200Z" fill="#f6dc97"/>'),
};

// 붉은 도장. 칭호를 새기고, 세 글자 칭호는 옛 도장처럼 끝에 '인'을 붙여 네 칸을 채워요. 못 새기는 칭호면 '무명'
function sealIn(nick) {
  const t = /\s/.test(nick) || nick.length > 4 || nick.length < 2 ? '무명' : nick.length === 3 ? `${nick}인` : nick;
  return [...t].map((c) => `<i>${c}</i>`).join('');
}
const TILT = [[-2, 1.05], [1.6, 0.97], [-1.2, 1.06], [2, 1]]; // 붓글씨처럼 글자마다 기울기와 크기를 조금씩 달리해요
const vert = (t) => [...t].map((c, i) => `<i style="--r:${TILT[i % 4][0]}deg;--z:${TILT[i % 4][1]};--d:${i}">${c}</i>`).join('');
const GAME = '떠돌이 검객 키우기'; // 게임 이름. 제목 화면에 써요. index.html에 적힌 이름과 같게 맞춰요(스토어판은 build.mjs가 이 줄을 바꿔요)
// 제목 화면의 이름. 네 글자까지는 세로 한 줄 그대로 써요. 더 길면 글자를 줄여서 세우고, 띄어 쓴 이름은 마지막 낱말을 큰 줄 아래에 작게 가로로 놓아요
function titleHTML(name) {
  const safe = name.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`), words = name.trim().split(/\s+/), all = [...words.join('')];
  if (all.length <= 4) return `<h1 class="h-v" aria-label="${safe}">${vert(all.join(''))}</h1>`;
  const sub = words.length > 1 ? words.pop() : '', last = Math.max(1, all.length - 1);
  let k = 0; // 글자가 나타나는 차례. 이름이 길어도 네 글자 이름과 같은 시간 안에 다 나와요
  const glyphs = (w) => [...w].map((c) => { const [r, z] = TILT[k % 4]; return `<i style="--r:${r}deg;--z:${z};--d:${r2((k++ * 3) / last)}">${c}</i>`; }).join('');
  const rows = [...words.join('')].length + (words.length - 1) * 0.4; // 큰 줄의 높이: 글자 수에 낱말 사이 틈을 더해요
  const f = r2(Math.min(1, (sub ? 3.47 : 4) / rows)); // 큰 줄의 글자 크기. 작은 줄이 있으면 그 자리(.62em)만큼 큰 줄이 짧아져요
  return `<h1 class="h-v2${sub ? ' two' : ''}" aria-label="${safe}"><span class="h-v h-vm" style="font-size:${f}em${sub ? `;bottom:${r2(0.62 / f)}em` : ''}">${words.map(glyphs).join('<u></u>')}</span>${sub ? `<span class="h-vs">${glyphs(sub)}</span>` : ''}</h1>`;
}

// ───────── 그림판으로 그리는 바탕: 한지와 붓 자국 ─────────
function hanji() {
  const n = 200, c = document.createElement('canvas'); c.width = c.height = n;
  const g = c.getContext('2d'); g.fillStyle = '#f1e6cd'; g.fillRect(0, 0, n, n); g.lineCap = 'round';
  const tile = (x, y, m, f) => { for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const X = x + i * n, Y = y + j * n; if (X > -m && X < n + m && Y > -m && Y < n + m) f(X, Y); } }; // 가장자리를 넘는 것은 맞은편에도 그려서 이어 붙인 티를 없애요
  for (let k = 0; k < 22; k++) { // 옅은 얼룩
    const r = rnd(18, 46), col = k % 2 ? '150,112,62' : '255,250,236';
    tile(rnd(n), rnd(n), r, (x, y) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${col},.1)`); q.addColorStop(1, `rgba(${col},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); });
  }
  for (let k = 0; k < 110; k++) { // 닥나무 섬유
    const a = rnd(Math.PI * 2), l = rnd(8, 34), b = rnd(-0.22, 0.22), dx = Math.cos(a) * l, dy = Math.sin(a) * l, w = rnd(0.4, 1.1);
    const ink = k % 3 ? `rgba(122,92,52,${rnd(0.07, 0.2).toFixed(2)})` : `rgba(255,252,242,${rnd(0.25, 0.5).toFixed(2)})`;
    tile(rnd(n), rnd(n), 40, (x, y) => { g.strokeStyle = ink; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + dx / 2 - dy * b, y + dy / 2 + dx * b, x + dx, y + dy); g.stroke(); });
  }
  return c.toDataURL('image/jpeg', 0.88);
}
// 마른 붓이 지나간 자국. 뒤로 갈수록 갈라져요. w: 길이, h: 붓 폭, down이면 위에서 아래로
function brush(w, h, down) {
  const c = document.createElement('canvas'); c.width = down ? h : w; c.height = down ? w : h;
  const g = c.getContext('2d'), n = Math.round(h / 2), ph = rnd(6), bend = (x) => Math.sin((x / w) * 2.4 + ph) * h * 0.022;
  if (down) { g.translate(h, 0); g.rotate(Math.PI / 2); }
  g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const v = (i + 0.5) / n, e = Math.sin(v * Math.PI), y = h * (0.07 + 0.86 * v) + rnd(-1.5, 1.5); // e: 붓 한가운데가 1, 가장자리가 0
    const end = w * (0.985 - (1 - e) * rnd(0.03, 0.14) - rnd(0.06)), dry = w * rnd(0.42, 0.88);
    let x = w * (0.012 + (1 - e) * rnd(0.01, 0.06) + rnd(0.012));
    g.lineWidth = rnd(1.8, 4);
    while (x < end) {
      const wet = x < dry, to = Math.min(end, wet ? dry + rnd(w * 0.08) : x + rnd(w * 0.03, w * 0.13)), mid = (x + to) / 2;
      g.strokeStyle = `rgba(20,15,11,${((wet ? 0.62 : 0.4) + 0.3 * e).toFixed(2)})`;
      g.beginPath(); g.moveTo(x, y + bend(x)); g.quadraticCurveTo(mid, y + bend(mid), to, y + bend(to)); g.stroke();
      x = to + rnd(w * 0.006, w * 0.045);
    }
  }
  return c;
}

// ───────── 모양새 ─────────
// 모서리를 깎은 네모의 점들. c: 깎는 길이, t: 안쪽으로 들인 길이(px)
const rim8 = (c, t) => {
  const a = (c + t * 0.414).toFixed(1), A = `${a}px`, T = `${t}px`, Z = `calc(100% - ${a}px)`, Y = `calc(100% - ${t}px)`;
  return [[A, T], [Z, T], [Y, A], [Y, Z], [Z, Y], [A, Y], [T, Z], [T, A], [A, T]].map((p) => p.join(' ')).join(',');
};
const cut = (c) => `polygon(${rim8(c, 0)})`;
const ring = (c, ...t) => `polygon(evenodd,${t.map((v) => rim8(c, v)).join(',')})`; // 들인 길이를 둘씩 짝지어 그 사이만 남겨요(가는 줄 테두리)
const GOLD = 'linear-gradient(180deg,#f4d996,#d9aa52 52%,#bf8a36)';

const CSS = `
:where(.h-root) :where(h1,h2,p,ul,li){margin:0;padding:0;list-style:none;font-size:inherit;font-weight:inherit}
:where(.h-root) :where(i,em){font-style:normal}
:where(.h-root) :where(b,h1,h2){font-family:var(--fh);font-weight:700}
.h-root,.h-root *,.h-root *::before,.h-root *::after{box-sizing:border-box}
.h-root [hidden]{display:none!important}
.h-root svg{display:block;width:100%;height:100%}
.h-root{position:fixed;inset:0;z-index:5;overflow:hidden;pointer-events:none;color:var(--pap);font:15px/1.4 var(--fb);font-synthesis:none;word-break:keep-all;text-align:left;
-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;-webkit-text-size-adjust:100%;
--g2:#f3d48a;--dim:rgba(241,230,205,.72);--ik2:rgba(42,33,25,.78);--ln:rgba(42,33,25,.17)}

/* 바탕 둘: 옻칠한 나무판(h-lac)과 한지(h-pap). 모서리를 깎고 안쪽에 가는 줄을 둘러요 */
.h-lac,.h-pap{position:relative;isolation:isolate}
.h-lac::before,.h-lac::after,.h-pap::before,.h-pap::after{content:"";position:absolute;inset:0;z-index:-1;pointer-events:none}
.h-lac::before{clip-path:${cut(8)};background:linear-gradient(180deg,rgba(255,232,190,.13),rgba(255,232,190,.02) 42%,rgba(0,0,0,.14)),repeating-linear-gradient(91deg,rgba(255,206,140,.045) 0 1px,rgba(255,206,140,0) 1px 5px,rgba(0,0,0,.07) 5px 6px,rgba(0,0,0,0) 6px 11px),rgba(26,20,14,.82)}
.h-lac::after{clip-path:${ring(8, 3, 4)};background:linear-gradient(180deg,rgba(228,183,95,.8),rgba(190,138,56,.42))}
.h-pap{color:var(--ink)}
.h-pap::before{clip-path:${cut(14)};background:radial-gradient(130% 80% at 50% 0,rgba(255,250,235,.4),rgba(150,112,62,.17)),var(--h-hanji,none),var(--pap)}
.h-pap::after{clip-path:${ring(14, 5, 6.2, 9, 9.7)};background:rgba(92,66,36,.5)}
.h-pap .h-lac{color:var(--pap)}
.h-pap .h-lac::before{background:linear-gradient(180deg,#4a3926,#241a11 72%)}
.h-seal{display:inline-grid;flex:none;grid-auto-flow:column;grid-template-rows:1fr 1fr;direction:rtl;padding:.2em .22em;background:var(--seal);color:#fcefdb;font:700 15px/1.06 var(--fh);text-align:center;clip-path:polygon(3% 5%,20% 0,46% 3%,78% 0,97% 4%,100% 28%,96% 51%,100% 80%,95% 97%,70% 100%,45% 96%,17% 100%,0 95%,4% 64%,0 36%);transform:rotate(-4deg)}
.h-seal i{width:1.08em}
.h-tray{display:block;position:relative;isolation:isolate;flex:none;width:60px;height:60px;--gc:#c9bfa8}
.h-tray::before,.h-tray::after{content:"";position:absolute;inset:0;z-index:-1}
.h-tray::before{clip-path:${cut(7)};background:radial-gradient(circle at 50% 46%,#4a3a25,#1c150f 80%)}
.h-tray::after{clip-path:${ring(7, 2, 3.3)};background:var(--gc)}
.h-pic{position:absolute;inset:5px}

/* 누르는 것 */
.h-b{position:relative;appearance:none;-webkit-appearance:none;margin:0;border:0;border-radius:0;padding:0;background:none;color:inherit;font:15px/1.25 var(--fb);text-align:center;cursor:pointer;pointer-events:auto;touch-action:manipulation;transition:transform .13s ease-out}
.h-b:active{transform:translateY(1px) scale(.96);transition-duration:.04s}
.h-b:focus{outline:none}
.h-b:focus-visible{outline:2px solid var(--g2);outline-offset:1px}
.h-big{display:grid;place-items:center;width:100%;height:54px;font:700 18px/1 var(--fh)}
.h-gold,.h-pap .h-gold{color:#2a1c0d}
.h-gold::before,.h-pap .h-gold::before{background:${GOLD}}
.h-gold::after{background:rgba(74,45,12,.5)}

/* 모드에 따라 보이고 숨기기 */
.h-tl,.h-tr,.h-bot,.h-live,.h-sh{opacity:0;visibility:hidden;transition:opacity .22s,transform .22s,visibility 0s .22s}
.h-tl{transform:translate3d(-24px,0,0)}.h-bot{transform:translate3d(0,26px,0)}
.h-root[data-m=field]>:is(.h-tl,.h-tr,.h-bot,.h-live,.h-sh),.h-root[data-m=title]>.h-tr{opacity:1;visibility:visible;transform:none;transition:opacity .4s .08s,transform .55s .08s cubic-bezier(.2,.8,.2,1),visibility 0s}
.h-sh{position:absolute;left:0;right:0}
.h-sh1{top:0;height:calc(var(--st) + 130px);background:linear-gradient(180deg,rgba(14,10,7,.42),rgba(14,10,7,0))}
.h-sh2{bottom:0;height:calc(var(--sb) + 210px);background:linear-gradient(0deg,rgba(14,10,7,.58),rgba(14,10,7,0))}

/* 위 왼쪽: 칭호, 레벨, 전투력, 체력, 경험치. 화면 왼쪽 끝에 꽂힌 나무패 */
.h-tl{position:absolute;z-index:3;left:0;top:calc(var(--st) + 8px);min-width:186px;padding:8px 24px 13px calc(var(--sl) + 14px);contain:layout style}
.h-tl::before,.h-tl::after{left:-20px}
.h-tl::before{clip-path:${cut(11)}}
.h-tl::after{clip-path:${ring(11, 3, 4)}}
.h-nick{display:inline-block;font:700 15px/1.3 var(--fh);color:var(--g2);white-space:nowrap;transform-origin:0 50%}
.h-l1{display:flex;align-items:baseline;justify-content:space-between;gap:14px;white-space:nowrap}
.h-lv{display:flex;align-items:baseline;gap:7px;white-space:nowrap}
.h-jb{display:inline-block;font-size:20px;line-height:1.25;transform-origin:0 60%}
.h-goal{margin-left:-4px;font-size:14px;color:var(--dim)}
.h-goal.on{color:#ffb27a}
.h-lvn{display:inline-block;font-size:27px;line-height:1.25;transform-origin:0 62%;font-variant-numeric:tabular-nums}
.h-pw{display:flex;align-items:baseline;gap:5px;font-size:13.5px;color:var(--dim)}
.h-pw b{display:inline-block;font-size:16.5px;color:var(--g2);font-variant-numeric:tabular-nums}
.h-hp{position:relative;height:9px;margin-top:4px;overflow:hidden;background:rgba(0,0,0,.52);clip-path:polygon(0 0,100% 0,calc(100% - 6px) 100%,0 100%)}
.h-hp i,.h-yr i{position:absolute;inset:0;transform-origin:0 50%}
.h-hpg{background:#f0dcae;opacity:.55}
.h-hpf{background:linear-gradient(180deg,#ec8f6c,#c44d36 46%,#993322)}
.h-yr{position:relative;height:4px;margin:5px 7px 0 0;background:rgba(228,183,95,.24)}
.h-yr i{background:linear-gradient(90deg,#bb8634,#f8df9f)}

/* 오른쪽: 은자와 소리. 맨 위 오른쪽은 토스 단추 자리라 비워 둬요 */
.h-tr{position:absolute;z-index:16;right:0;top:calc(var(--st) + 60px);display:flex;gap:5px;padding-right:calc(var(--sr) + 8px);contain:layout style}
.h-purse{display:flex;align-items:center;height:48px;padding:0 15px 0 12px}
.h-root[data-m=title] .h-purse{display:none}
.h-root[data-m=title] .h-tr{right:auto;left:calc(var(--sl) + 10px);top:calc(var(--st) + 10px)}
.h-cn{display:flex;align-items:center;gap:7px}
.h-cn i{width:21px;height:21px}
.h-cn b{font-size:20px;line-height:1.1;font-variant-numeric:tabular-nums;white-space:nowrap}
.h-mute{width:48px;height:48px;padding:12px}
.h-mute .off,.h-mute.no .on{display:none}
.h-mute.no .off{display:inline}
.h-mute.no{color:rgba(241,230,205,.55)}

/* 아래: 전직, 보스, 스킬 단추 넷, 큰 단추 넷 */
.h-bot{position:absolute;z-index:2;left:0;right:0;bottom:0;max-width:540px;margin:0 auto;padding:0 calc(var(--sr) + 10px) calc(var(--sb) + 10px) calc(var(--sl) + 10px);display:flex;flex-direction:column;gap:6px}
.h-row{display:flex;align-items:center;gap:9px;width:100%;min-height:52px;padding:5px 7px 5px 11px;text-align:left}
.h-mk{flex:none;width:36px;height:37px}
.h-rt{flex:1;min-width:0}
.h-rt b,.h-rt em{display:block;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.h-rt b{font-size:clamp(15px,4.5vw,17px);line-height:1.3}
.h-rt em{font-size:13.5px;line-height:1.3;color:var(--dim)}
.h-go{position:relative;isolation:isolate;flex:none;display:grid;place-items:center;height:40px;padding:1px 13px 0;font:700 16px/1 var(--fh);white-space:nowrap;clip-path:${cut(6)};background:rgba(241,230,205,.14);color:var(--dim)}
.h-next:not(.ok) .h-rt b{color:var(--dim)}
.h-next:not(.ok) .h-mk{opacity:.66}
.h-next.ok::after{clip-path:${ring(8, 2, 4)};background:linear-gradient(180deg,#f8dea0,#c99238)}
.h-next.ok .h-rt em{color:var(--g2)}
.h-next.ok .h-go{background:${GOLD};color:#2a1c0d}
.h-next.ok .h-go::after{content:"";position:absolute;inset:0;z-index:-1;background:#fff8e0;opacity:0;animation:h-glow 2.8s ease-in-out infinite}
.h-acts{display:flex;gap:6px}
.h-ab{flex:1 1 0;min-width:0;height:56px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px}
.h-ab b{font-size:15.5px;line-height:1.15;white-space:nowrap}
.h-ic{flex:none;width:24px;height:24px;color:var(--g2)}
.h-ab kbd{display:none;position:absolute;left:9px;top:7px;font:13px/1 var(--fb);opacity:.55}
.h-auto{flex:1.9 1 0;flex-direction:row;gap:8px}
.h-auto b{display:block;font-size:clamp(14px,4.1vw,16px)}
.h-at{text-align:left}
.h-at em{display:block;font-size:14px;line-height:1.2;white-space:nowrap}
.h-auto .lb{fill:rgba(241,230,205,.1)}.h-auto .lr{stroke:currentColor;opacity:.6}
.h-auto:not(.on){color:rgba(241,230,205,.66)}
.h-auto:not(.on) .h-ic{color:rgba(241,230,205,.6)}
.h-auto:not(.on)::after{background:rgba(241,230,205,.3)}
.h-auto.on{color:#2a1c0d}
.h-auto.on::before{background:${GOLD}}
.h-auto.on::after{background:rgba(74,45,12,.5)}
.h-auto.on .h-ic{color:#3a2410}
.h-auto.on .lb{fill:#fff6d6}.h-auto.on .lr{stroke:#c65a26;opacity:.85}
.h-dot:empty{display:none}
.h-dot{position:absolute;right:-1px;top:-9px;min-width:26px;height:26px;padding:0 6px;background:var(--seal);color:#fff2da;font:700 15px/26px var(--fb);clip-path:polygon(4% 6%,50% 0,96% 5%,100% 52%,95% 96%,48% 100%,5% 94%,0 48%)}
.h-red{position:absolute;right:5px;top:-4px;width:14px;height:14px;border-radius:50%;background:#e2452f;box-shadow:0 0 0 2px rgba(26,20,14,.9)}
.h-ci{display:inline-block;flex:none;width:17px;height:17px}

/* 더 센 장비를 얻었을 때의 쪽지 */
.h-slips{position:absolute;left:calc(var(--sl) + 10px);right:calc(var(--sr) + 10px);bottom:100%;padding-bottom:9px;display:flex;flex-direction:column;align-items:flex-start;gap:6px}
.h-slip{position:relative;isolation:isolate;display:none;align-items:center;gap:11px;max-width:100%;padding:7px 20px 7px 15px;color:var(--ink);filter:drop-shadow(0 3px 5px rgba(0,0,0,.42));transition:transform .24s ease-in,opacity .24s ease-in}
.h-slip.on{display:flex}
.h-slip.bye{transform:translate3d(-46px,0,0);opacity:0}
.h-slip::before{content:"";position:absolute;inset:0;z-index:-1;clip-path:${cut(7)};background:linear-gradient(90deg,var(--gc) 0 6px,rgba(42,33,25,.42) 6px 7px,rgba(42,33,25,0) 7px),var(--h-hanji,none),var(--pap)}
.h-slip .h-tray{width:50px;height:50px}
.h-slip p{font:700 16.5px/1.3 var(--fh);color:var(--gi)}
.h-slip em{display:block;font:700 19px/1.25 var(--fh);color:#a2361f;font-variant-numeric:tabular-nums}
.h-slip.top{padding-top:10px;padding-bottom:10px}
.h-slip.top .h-tray{width:60px;height:60px}
.h-slip.top p{font-size:19px}
.h-slip.top em{font-size:22px}
.h-g .up{color:#a2361f}

/* 이름표와 말풍선 */
.h-live{position:absolute;inset:0;z-index:1}
.h-plate,.h-bub{position:absolute;left:0;top:0;display:none;transition:none}
.h-plate.on,.h-bub.on{display:block;will-change:transform}
.h-plate{padding-bottom:7px;white-space:nowrap}
.h-pi{display:block;min-height:48px;padding:6px 15px 7px;text-align:center;transform-origin:50% 100%;transition:transform .13s ease-out}
.h-plate:active .h-pi{transform:scale(.94)}
.h-pi b{display:block;font-size:16.5px;line-height:1.25}
.h-pi em{display:block;font-size:13.5px;line-height:1.25;color:#f0b09a}
.h-plate.ok .h-pi em{color:var(--g2)}
.h-plate.ok .h-pi::after{clip-path:${ring(8, 2, 4)};background:linear-gradient(180deg,#f8dea0,#c99238)}
.h-tail{position:absolute;left:-7px;bottom:0;width:14px;height:8px;clip-path:polygon(0 0,100% 0,50% 100%);background:rgba(26,20,14,.88)}
.h-bub{padding-bottom:7px}
.h-bb{position:relative;isolation:isolate;display:block;width:max-content;max-width:min(250px,76vw);padding:7px 14px 8px;color:var(--ink);font-size:15.5px;line-height:1.3;text-align:center}
.h-bb::before{content:"";position:absolute;inset:0;z-index:-1;clip-path:${cut(6)};background:#f6ecd5}
.h-bub .h-tail{background:#f6ecd5}

/* 구역 이름과 알림 한 줄. 위에서부터 알림, 구역 이름 차례로 서로 겹치지 않게 놓아요 */
.h-zone{position:absolute;z-index:4;left:50%;top:calc(var(--st) + max(24%,172px));width:320px;height:86px;margin-left:-160px;display:none}
.h-zone.on{display:block}
.h-zone canvas{position:absolute;inset:0;width:100%;height:100%;opacity:0;transform-origin:0 50%}
.h-zone b{position:absolute;inset:0;display:grid;place-items:center;opacity:0;font-size:36px;line-height:1.1;letter-spacing:.05em;white-space:nowrap;color:#f8efd9;text-shadow:0 1px 5px rgba(0,0,0,.6)}
.h-toasts{position:absolute;z-index:50;left:0;right:0;top:calc(var(--st) + 122px);display:flex;flex-direction:column;align-items:center;gap:5px}
.h-toast{position:relative;display:none;max-width:min(96%,460px);padding:8px 38px 9px;text-align:center;font-size:16px;line-height:1.35;color:#f8efd9;background:linear-gradient(90deg,rgba(23,18,13,0),rgba(23,18,13,.86) 15%,rgba(23,18,13,.86) 85%,rgba(23,18,13,0));transition:opacity .2s}
.h-toast.on{display:block}
.h-toast.bye{opacity:0}
.h-toast::before,.h-toast::after{content:"";position:absolute;left:0;right:0;height:1px;background:linear-gradient(90deg,rgba(228,183,95,0),rgba(228,183,95,.85) 30%,rgba(228,183,95,.85) 70%,rgba(228,183,95,0))}
.h-toast::before{top:0}.h-toast::after{bottom:0}

/* 창: 아래에서 올라오는 한지 */
.h-scrim{position:absolute;inset:0;z-index:20;pointer-events:auto;touch-action:none;background:rgba(12,9,6,.36);opacity:0;visibility:hidden;transition:opacity .22s,visibility 0s .22s}
.h-scrim.on{opacity:1;visibility:visible;transition:opacity .22s}
.h-sheet{position:absolute;z-index:30;left:0;right:0;bottom:0;max-width:560px;max-height:86%;margin:0 auto;padding:12px 20px 0;display:flex;flex-direction:column;pointer-events:auto;touch-action:none;visibility:hidden;transform:translate3d(0,105%,0);transition:transform .22s cubic-bezier(.5,0,.9,.5),visibility 0s .22s}
.h-sheet.on{visibility:visible;transform:none;transition:transform .36s cubic-bezier(.16,.9,.24,1),visibility 0s}
.h-sheet::before,.h-sheet::after{bottom:-30px}
.h-hd{display:flex;align-items:center;gap:10px;flex:none;min-height:50px;padding-left:3px}
.h-hd h2{font-size:27px;line-height:1.2}
.h-sp{flex:1;min-width:0;display:flex;align-items:center;justify-content:flex-end;gap:6px;white-space:nowrap}
.h-sp i{width:19px;height:19px}
.h-sp em{font-size:15px;color:var(--ik2)}
.h-sp b{font-size:18px;line-height:1.1;font-variant-numeric:tabular-nums}
.h-x{flex:none;width:48px;height:48px;padding:13px;margin-right:-10px}
.h-scroll{flex:0 1 auto;min-height:0;overflow-x:hidden;overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y;margin:0 -6px;padding:0 6px calc(var(--sb) + 14px);scrollbar-width:thin;scrollbar-color:rgba(42,33,25,.3) transparent}
.h-g{display:flex;align-items:center;gap:12px;padding:8px 0;border-top:1px solid var(--ln)}
.h-g:first-child{border-top:0}
.h-gt{flex:1;min-width:0}
.h-gn{display:flex;flex-wrap:wrap;align-items:baseline;gap:0 6px}
.h-gn b{font-size:17px;line-height:1.3;color:var(--gi)}
.h-gn i{display:inline-block;font:700 17px/1 var(--fh);color:var(--seal)}
.h-gs{font-size:15px;line-height:1.4;color:var(--ik2)}
.h-gs b{font-size:16px;color:var(--ink);font-variant-numeric:tabular-nums}
.h-up{flex:none;width:88px;height:56px;display:grid;place-content:center;gap:4px}
.h-up b{font-size:16.5px;line-height:1.1;white-space:nowrap}
.h-up span{display:flex;align-items:center;justify-content:center;gap:4px;font-size:15px;line-height:1.1;color:var(--g2);white-space:nowrap}
.h-up em{font-variant-numeric:tabular-nums}
.h-up.no{opacity:.45}
.h-up.max::before{background:none}.h-up.max{color:var(--ik2)}.h-up.max::after{background:var(--ln)}
.h-pwr{flex:none;display:flex;align-items:baseline;gap:9px;padding:0 3px 8px;font-size:15px;color:var(--ik2)}
.h-pwr b{display:inline-block;font-size:28px;line-height:1.2;color:var(--ink);font-variant-numeric:tabular-nums;transform-origin:0 60%}
/* 전직 줄, 스킬 단추 넷, 보스 체력 */
.h-job::after{clip-path:${ring(8, 2, 4)};background:linear-gradient(180deg,#fff0bd,#e0a23a)}
.h-job .h-mk{height:36px;padding:3px;color:var(--g2)}
.h-job .h-rt em{color:var(--g2)}
.h-job .h-go{background:${GOLD};color:#2a1c0d}
.h-job::before{animation:h-lit 1.5s ease-in-out infinite}
.h-job{min-height:64px}
.h-job .h-rt b{font-size:20px;color:#fff0c4}
.h-job .h-go{height:46px;padding:1px 19px 0;font-size:19px}
.h-next.wait .h-go{background:none}
.h-sb{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}
.h-sw{position:relative}
.h-skb{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;width:100%;height:58px;padding:4px 2px 3px}
.h-skb .h-mi{flex:none;width:44px;height:26px;color:var(--g2)}
.h-skn{display:flex;align-items:baseline;justify-content:center;gap:4px;max-width:100%;white-space:nowrap}
.h-skn b{font-size:clamp(12.5px,3.6vw,14.5px);line-height:1.2;letter-spacing:-.4px}
.h-skn s{font:12px/1.2 var(--fb);color:var(--g2);text-decoration:none}
.h-pas{color:var(--dim);pointer-events:auto}
.h-pas .h-mi{opacity:.72}
.h-pas::after{background:rgba(241,230,205,.26)}
.h-skb.big::after{clip-path:${ring(8, 2, 4)};background:linear-gradient(180deg,#ffb27a,#b5402f)}
.h-skb.big.rdy .h-mi{color:#ffd9a0;animation:h-breath 1.6s ease-in-out infinite}
.h-skb.on::after{clip-path:${ring(8, 1, 4)};background:#ffe08a}
.h-cd{position:absolute;inset:0;clip-path:${cut(8)};overflow:hidden;pointer-events:none}
.h-cd::before{content:"";position:absolute;inset:0;background:rgba(9,6,4,.68);transform-origin:50% 100%;transform:scaleY(var(--c,0))}
.h-cs{position:absolute;left:0;right:0;top:9px;font:700 20px/1.1 var(--fh);color:#fff6dd;text-shadow:0 1px 4px #000;pointer-events:none;font-variant-numeric:tabular-nums}
.h-skb kbd{display:none;position:absolute;left:8px;top:6px;font:12.5px/1 var(--fb);opacity:.55}
.h-plus{position:absolute;z-index:2;right:-8px;top:-17px;width:46px;height:44px;display:grid;place-items:center}
.h-plus i{display:grid;place-items:center;width:28px;height:28px;border-radius:50%;background:${GOLD};color:#2a1c0d;font:700 21px/1 var(--fh);box-shadow:0 0 0 2px rgba(26,20,14,.9),0 0 11px rgba(255,205,100,.75);animation:h-plus 1.3s ease-in-out infinite}
.h-boss{position:absolute;z-index:3;left:calc(var(--sl) + 10px);right:calc(var(--sr) + 10px);top:calc(var(--st) + 116px);max-width:520px;margin:0 auto;padding:7px 15px 11px;opacity:0;visibility:hidden;transform:translate3d(0,-10px,0);transition:opacity .2s,transform .2s,visibility 0s .2s}
.h-boss.on{opacity:1;visibility:visible;transform:none;transition:opacity .25s,transform .35s cubic-bezier(.2,.8,.2,1)}
.h-boss p{display:flex;align-items:baseline;justify-content:space-between;gap:10px;white-space:nowrap}
.h-boss b{font-size:17px;line-height:1.35}
.h-boss span{font-size:14px;color:var(--dim);font-variant-numeric:tabular-nums}
.h-bh{position:relative;height:11px;margin-top:3px;overflow:hidden;background:rgba(0,0,0,.6);clip-path:polygon(5px 0,calc(100% - 5px) 0,100% 50%,calc(100% - 5px) 100%,5px 100%,0 50%)}
.h-bh i{position:absolute;inset:0;transform-origin:0 50%}
.h-bh .g{background:#ffdf9a;opacity:.6}
.h-bh .f{background:linear-gradient(180deg,#ff8a5c,#cf3b24 48%,#8f1f14)}
.h-root.boss .h-toasts{top:calc(var(--st) + 176px)}

/* 스킬 창: 네 줄이 다예요 */
.h-mi{display:block}
.h-mj{flex:none;display:flex;align-items:baseline;gap:9px;padding:0 3px 8px;font-size:15px;color:var(--ik2)}
.h-mj b{font-size:20px;line-height:1.2;color:#a2361f}
.h-mr{display:flex;align-items:center;gap:12px;padding:9px 0;border-top:1px solid var(--ln)}
.h-mr .h-mi,.h-pks .h-mi{flex:none;color:#f3d48a;background:radial-gradient(circle at 50% 46%,#4a3a25,#1c150f 80%);clip-path:${cut(6)}}
.h-mr .h-mi{width:60px;height:50px;padding:10px 6px}
.h-mn{display:flex;align-items:baseline;gap:7px;white-space:nowrap}
.h-mn b{font-size:18px;line-height:1.3}
.h-mn i{display:inline-block;font:700 16px/1 var(--fh);color:#a2361f}
.h-mn em{margin-left:auto;font-size:13px;color:var(--ik2)}
.h-ms{font-size:14.5px;line-height:1.35;color:var(--ik2)}
.h-mv{font-size:14.5px;line-height:1.4;color:var(--ink)}
.h-mv b{color:#a2361f;font-size:15px}
.h-mu{flex:none;width:52px;height:52px;font:700 27px/1 var(--fh)}
.h-mu.no{opacity:.32}
.h-mu.max{font-size:14.5px}

/* 보스 세트 */
.h-sets{padding:9px 3px 2px;border-top:1px solid var(--ln);font-size:14.5px;line-height:1.5;color:var(--ik2)}
.h-sets p{display:flex;align-items:baseline;gap:8px;white-space:nowrap}
.h-sets b{font-size:15px;color:var(--ink)}
.h-sets i{font:700 15px/1 var(--fh);color:#a2361f}
.h-sets span{margin-left:auto}
.h-sets .on span{color:#a2361f}
.h-sets ul{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:4px 0 9px}
.h-sets li{padding:6px 2px 7px;text-align:center;line-height:1.3;white-space:nowrap;background:rgba(92,66,36,.11)}
.h-sets li b{display:block;font-size:15.5px}
.h-sets li em{font-size:13px}
.h-sets li u{display:block;font-size:clamp(11.5px,3.4vw,13px);text-decoration:none}
.h-sets li.on{background:rgba(181,64,47,.15)}
.h-sets li.on u{color:#a2361f}

/* 지역 이동 */
.h-zn{padding:9px 0 10px;border-top:1px solid var(--ln)}
.h-zn:first-child{border-top:0;padding-top:2px}
.h-zh{display:flex;align-items:baseline;gap:9px;padding:0 3px 6px;white-space:nowrap}
.h-zh b{font-size:18px;line-height:1.3}
.h-zh span{margin-left:auto;font-size:14px;color:var(--ik2)}
.h-zn.no .h-zh span{color:#a2361f}
.h-cells{display:grid;gap:6px}
.h-cell{isolation:isolate;display:flex;align-items:center;gap:10px;min-height:62px;padding:6px 12px 6px 8px;text-align:left;color:var(--ink)}
.h-cell::before,.h-cell::after{content:"";position:absolute;inset:0;z-index:-1}
.h-cell::before{clip-path:${cut(8)};background:rgba(92,66,36,.1)}
.h-cell::after{clip-path:${ring(8, 0, 1)};background:rgba(92,66,36,.45)}
.h-c0{flex:none;width:54px;text-align:center}
.h-c0 .h-mk{display:block;margin:0 auto;width:34px;height:35px}
.h-c0 small{display:block;font-size:12.5px;line-height:1.2;white-space:nowrap}
.h-c1{flex:1 0 auto;white-space:nowrap}
.h-c1 b{font-size:17px;line-height:1.3}
.h-c1 em{margin-left:7px;font-size:13px;color:var(--ik2)}
.h-cd1{display:block;font-size:13px;line-height:1.35;color:var(--ik2)}
.h-c2{flex:0 1 auto;min-width:0;text-align:right}
.h-c2 b,.h-c2 em{display:block;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.h-c2 b{font-size:14px;line-height:1.35;color:rgba(42,33,25,.48)}
.h-c2 em{font-size:13px;line-height:1.35;color:var(--ik2)}
.h-cell.own .h-c2 b{color:#a05a08}
.h-cell.on::before{background:rgba(181,64,47,.14)}
.h-cell.on::after{clip-path:${ring(8, 0, 2)};background:var(--seal)}
.h-cell.no .h-mk{opacity:.4;filter:grayscale(1)}
.h-cell.no :is(.h-c0 small,.h-c1,.h-c2){opacity:.62}
.h-tag{position:absolute;left:3px;top:3px;z-index:1;padding:2px 6px;background:#a86a12;color:#fff4de;font:12px/1.25 var(--fb);text-decoration:none}
.h-tag:empty{display:none}
.h-tag.in{background:var(--seal)}
.h-tag.lk{background:#6d6455}
.h-db{display:flex;gap:8px;margin-top:10px}
.h-big.no{opacity:.45}
.h-ft{flex:none;display:flex;gap:8px;padding:11px 0 calc(var(--sb) + 14px);border-top:1px solid var(--ln)}
.h-ft .h-big{height:50px;font-size:16.5px}
.h-mus .h-scroll{padding-bottom:0}

/* 캐릭터 고르기와 전직. 뒤에 3D 인형 셋이 서 있어서 창 바깥은 비워 둬요 */
.h-pick{position:absolute;z-index:34;left:0;right:0;bottom:0;display:none;padding:0 calc(var(--sr) + 8px) calc(var(--sb) + 8px) calc(var(--sl) + 8px)}
.h-pick.on{display:block;animation:h-fade .3s both}
.h-pk{max-width:520px;margin:0 auto;padding:13px 17px 15px;pointer-events:auto;--pc:#bfe4ff}
.h-pk::before{background:linear-gradient(180deg,rgba(255,232,190,.12),rgba(255,232,190,.02) 42%,rgba(0,0,0,.14)),rgba(22,16,11,.9)}
.h-pkt{text-align:center;font:700 17px/1.2 var(--fh);color:var(--g2)}
.h-pkb{display:grid;grid-template-columns:repeat(3,1fr);gap:7px;padding:9px 0 9px}
.h-ptab{isolation:isolate;height:46px;color:var(--dim)}
.h-ptab b{font-size:19px;line-height:1}
.h-ptab::before,.h-ptab::after{content:"";position:absolute;inset:0;z-index:-1}
.h-ptab::before{clip-path:${cut(7)};background:rgba(241,230,205,.08)}
.h-ptab::after{clip-path:${ring(7, 0, 1.2)};background:rgba(241,230,205,.3)}
.h-ptab.on{color:#1c130b}
.h-ptab.on::before{background:var(--pc)}
.h-ptab.on::after{clip-path:${ring(7, 1.6, 2.6)};background:rgba(28,19,11,.45)}
.h-pkn{display:flex;align-items:baseline;gap:11px;padding:1px 2px 6px;white-space:nowrap}
.h-pkn b{font-size:30px;line-height:1.2;color:var(--pc)}
.h-pkn span{font-size:clamp(13.5px,3.9vw,15.5px);color:var(--pap)}
.h-pks li{display:flex;align-items:center;gap:9px;min-height:37px;padding:3px 0;border-top:1px solid rgba(241,230,205,.13)}
.h-pks .h-mi{width:44px;height:30px;padding:5px 4px;color:var(--pc)}
.h-pks .o{color:rgba(241,230,205,.6);opacity:.8}
.h-pks .h-ar{flex:none;width:0;height:0;border:5px solid transparent;border-left:8px solid var(--g2);border-right:0}
.h-pks div{flex:1;min-width:0;display:flex;align-items:baseline;gap:9px;white-space:nowrap}
.h-pks b{font-size:16.5px;line-height:1.25}
.h-pks s{display:none;text-decoration:none;font-size:13.5px;color:var(--dim)}
.h-pks span{margin-left:auto;font-size:clamp(12.5px,3.6vw,14px);line-height:1.3;color:var(--dim);overflow:hidden;text-overflow:ellipsis}
.h-pick:not(.up) :is(.o,.h-ar){display:none}
.h-pick.up .h-pkt{font-size:21px}
.h-pick.up .h-pks li{min-height:42px}
.h-pick.up .h-pks div{display:block}
.h-pick.up .h-pks s{display:inline}
.h-pick.up .h-pks s::after{content:"→";padding:0 5px;color:var(--g2)}
.h-pick.up .h-pks span{display:block}
.h-pkd{display:none;flex-wrap:wrap;gap:1px 15px;padding:7px 2px 0;border-top:1px solid rgba(241,230,205,.13);font-size:14.5px;line-height:1.5}
.h-pick.up .h-pkd{display:flex}
.h-pkd p{white-space:nowrap}
.h-pkd em{margin-right:6px;color:var(--dim)}
.h-pkd s{text-decoration:none;color:var(--dim)}
.h-pkd s::after{content:"→";padding:0 5px;color:var(--g2)}
.h-pkd b{font-size:16px;color:var(--g2);font-variant-numeric:tabular-nums}
.h-pkd .k{color:#c9e6a8}
.h-pick:not(.up) .h-pl{display:none}
.h-pick .h-pl{flex:0 0 32%}
.h-away .h-big+.h-big{margin-top:8px}
.h-spk{position:absolute;left:50%;top:50%;width:0;height:0}
.h-spk i{position:absolute;left:0;top:-1px;width:11px;height:2px;background:#e9a63c;opacity:0;transform-origin:0 50%}

/* 방치 보상. 얻은 것이 많으면 목록만 밀려 올라가요 */
.h-away{position:absolute;z-index:32;left:50%;top:50%;width:min(350px,calc(100% - 32px));max-height:calc(100% - 124px - var(--st) - var(--sb));display:flex;flex-direction:column;padding:24px 26px 22px;pointer-events:auto;touch-action:pan-y;opacity:0;visibility:hidden;transform:translate(-50%,-46%);transition:opacity .2s,transform .2s,visibility 0s .2s}
.h-away.on{opacity:1;visibility:visible;transform:translate(-50%,-50%);transition:opacity .28s,transform .42s cubic-bezier(.16,.9,.24,1)}
.h-away>*{flex:none}
.h-away .h-list{flex:0 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain}
.h-away h2{padding-right:46px;font-size:24px;line-height:1.3}
.h-away .h-seal{position:absolute;right:24px;top:22px}
.h-awt{margin-top:4px;color:var(--ik2)}
.h-list{margin:13px 0 18px;font-size:16px;line-height:1.35}
.h-list li{display:flex;align-items:center;gap:11px;min-height:38px;padding:4px 0}
.h-list li+li{border-top:1px solid var(--ln)}
.h-list b{margin-left:auto;font-size:18px;white-space:nowrap;font-variant-numeric:tabular-nums}
.h-list .h-tray+span,.h-list span{min-width:0}
.h-li>svg{color:#93600a}
.h-li{position:relative;flex:none;width:28px;height:28px;display:grid;place-items:center}
.h-li>svg{width:25px;height:25px}
.h-li .h-tray{width:34px;height:34px;margin:-3px}.h-li .h-pic{inset:3px}

/* 제목 */
.h-v{writing-mode:vertical-rl;display:flex;align-items:center;font-family:var(--fh);font-weight:700}
.h-v i{display:block;flex:none;writing-mode:horizontal-tb;width:1.2em;height:1.06em;line-height:1.06em;text-align:center;transform:rotate(var(--r)) scale(var(--z))}
.h-title{position:absolute;inset:0;z-index:15;opacity:0;visibility:hidden;transition:opacity .55s,visibility 0s .55s;background:linear-gradient(180deg,rgba(14,10,7,.3),rgba(14,10,7,0) 30%,rgba(14,10,7,0) 58%,rgba(14,10,7,.7))}
.h-root[data-m=title] .h-title{opacity:1;visibility:visible;transition:opacity .4s}
.h-logo{position:absolute;right:calc(var(--sr) + 8vw);top:calc(var(--st) + max(9vh,58px));width:1.62em;height:4.96em;font-size:clamp(54px,min(9vh,23vw),126px)} /* 세로 화면에서는 주인공 머리 위에서 끝나요 */
.h-logo canvas{position:absolute;inset:0;width:100%;height:100%}
.h-logo h1{position:absolute;left:0;right:0;top:.3em;height:4.3em;font-size:inherit;color:#f8efd9;text-shadow:0 .03em .1em rgba(0,0,0,.55)}
.h-logo .h-seal{position:absolute;left:-1.25em;bottom:1.1em;font-size:.27em}
.h-v u{display:block;flex:none;width:1em;height:.4em} /* 낱말 사이 틈 */
.h-logo h1.h-v2{font-family:var(--fh);font-weight:700} /* 긴 이름: 큰 줄은 세로로, 마지막 낱말은 그 아래에 작게 가로로 놓아요 */
.h-v2 .h-vm{position:absolute;left:0;right:0;top:0;bottom:0;justify-content:center}
.h-v2 .h-vs{position:absolute;left:50%;bottom:-.1em;display:flex;transform:translateX(-50%);padding:.16em .32em .2em;font-size:.36em;color:var(--gold);background:rgba(20,15,11,.9);clip-path:polygon(1.5% 10%,22% 3%,48% 7%,77% 2%,98.5% 9%,100% 50%,98% 91%,74% 100%,46% 95%,20% 100%,1.5% 90%,0 48%)} /* 붓 자국이 성긴 끝자락이라 먹빛 판을 깔아요. 판이 없으면 밝은 배경에서 금색 글자가 묻혀요 */
.h-vs i{display:block;flex:none;width:1.16em;height:1.06em;line-height:1.06em;text-align:center;transform:rotate(var(--r)) scale(var(--z))}
.h-logo .h-v2.two~.h-seal{bottom:3.25em} /* 도장은 작은 줄의 판 위로 올려요 */
.h-start{position:absolute;left:0;right:0;bottom:calc(var(--sb) + 10.5vh);text-align:center;text-shadow:0 1px 5px rgba(0,0,0,.75)}
.h-start em{display:block;margin-bottom:5px;font-size:17px;color:var(--g2)}
.h-start em:empty{display:none}
.h-start b{display:block;font-size:23px;line-height:1.3;color:#f8efd9}
.h-root[data-m=title] .h-start b{animation:h-breath 3.4s ease-in-out infinite}
.h-title.go canvas{animation:h-down .75s .1s cubic-bezier(.45,.1,.3,1) both}
.h-title.go .h-v i,.h-title.go .h-vs i{animation:h-ltr .5s calc(.38s + var(--d)*.13s) cubic-bezier(.2,.8,.2,1) both}
.h-title.go .h-vs{animation:h-fade .4s .6s both} /* 판은 붓 자국이 다 내려온 뒤에 떠요 */
.h-title.go .h-seal,.h-end.on .h-seal{animation:h-stamp .3s 1.05s cubic-bezier(.3,.7,.4,1) both}
.h-title.go .h-start{animation:h-fade .6s 1.1s both}

/* 끝 카드: 족자가 펼쳐지고 칭호가 나와요 */
.h-end{position:absolute;inset:0;z-index:40;overflow-y:auto;overscroll-behavior:contain;pointer-events:auto;touch-action:pan-y;opacity:0;visibility:hidden;transition:opacity .3s,visibility 0s .3s;background:radial-gradient(120% 70% at 50% 36%,rgba(40,29,19,.76),rgba(12,9,6,.94))}
.h-end.on{opacity:1;visibility:visible;transition:opacity .5s}
.h-ebox{min-height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:20px;padding:calc(var(--st) + 56px) 20px calc(var(--sb) + 20px)}
.h-roll{flex:none;width:2.5em;font-size:min(22vw,clamp(38px,calc((100vh - 426px - var(--st) - var(--sb)) / 5.4),84px))} /* 단추 둘까지 한 화면에 들어오게 족자 크기를 화면 높이에서 정해요 */
@supports (height:1dvh){.h-roll{font-size:min(22vw,clamp(38px,calc((100dvh - 426px - var(--st) - var(--sb)) / 5.4),84px))}}
.h-rp{position:relative;display:flex;justify-content:center;height:5em;padding-top:.36em;color:var(--ink);background:linear-gradient(90deg,rgba(90,62,30,.28),rgba(90,62,30,0) 12%,rgba(90,62,30,0) 88%,rgba(90,62,30,.28)),var(--h-hanji,none),var(--pap)}
.h-rp::after{content:"";position:absolute;inset:.1em .15em;border:1px solid rgba(92,66,36,.5)}
.h-rp .h-seal{position:absolute;left:.72em;bottom:1.15em;font-size:.235em}
.h-rod{position:relative;z-index:1;display:block;height:.19em;margin:0 -.17em;background:linear-gradient(90deg,var(--gold) 0 .1em,rgba(0,0,0,0) .1em calc(100% - .1em),var(--gold) calc(100% - .1em)),linear-gradient(180deg,#7a5030,#3b2312 60%,#24150a)}
.h-end.on .h-rp{animation:h-roll .8s .15s cubic-bezier(.35,.6,.2,1) both}
.h-end.on .h-rod.b{animation:h-rod .8s .15s cubic-bezier(.35,.6,.2,1) both}
.h-end.on .h-v i{animation:h-ltr .5s calc(.55s + var(--d)*.12s) cubic-bezier(.2,.8,.2,1) both}
.h-end.on .h-seal{animation-delay:1.3s}
.h-end.on .h-etx{animation:h-fade .5s .85s both}
.h-etx{width:min(340px,100%);text-align:center}
.h-from{font:700 17px/1.4 var(--fh);color:var(--g2)}
.h-end .h-list{width:min(230px,100%);margin:9px auto 10px;font-size:16px;color:#f1e6cd}
.h-end .h-list li{min-height:0;padding:2px 0;border:0}
.h-end .h-list b{color:#fbe3a6}
.h-note{margin-bottom:16px;font-size:15px;line-height:1.45;color:var(--dim)}
.h-etx .h-big+.h-big{margin-top:9px}
.h-wipe.arm{color:#ffd9c8}
.h-wipe.arm::before{background:linear-gradient(180deg,#a83c2b,#7c2719)}

@keyframes h-lit{0%,100%{filter:brightness(1)}50%{filter:brightness(1.9) saturate(1.3)}}
@keyframes h-plus{0%,100%{transform:none}50%{transform:scale(1.13)}}
@keyframes h-glow{0%,100%{opacity:0}50%{opacity:.42}}
@keyframes h-breath{0%,100%{opacity:.5}50%{opacity:1}}
@keyframes h-fade{from{opacity:0}to{opacity:1}}
@keyframes h-down{from{clip-path:inset(0 0 100% 0)}to{clip-path:inset(0 0 0 0)}}
@keyframes h-ltr{from{opacity:0;transform:translateY(-.07em) rotate(var(--r)) scale(calc(var(--z)*1.14))}}
@keyframes h-stamp{0%{opacity:0;transform:rotate(-13deg) scale(1.9)}65%{opacity:1;transform:rotate(-4deg) scale(.93)}100%{opacity:1;transform:rotate(-4deg)}}
@keyframes h-roll{from{clip-path:inset(0 0 100% 0)}to{clip-path:inset(0 0 0 0)}}
@keyframes h-rod{from{transform:translateY(-5em)}to{transform:none}}

/* 가로 화면과 PC: 창은 오른쪽에 뜨고 아래 단추는 오른쪽 아래에 모여요 */
@media (orientation:landscape),(min-width:901px){
.h-bot{left:auto;right:0;width:calc(420px + var(--sr));max-width:none;margin:0;padding:0 calc(var(--sr) + 14px) calc(var(--sb) + 14px) 0}
.h-slips{left:0;right:calc(var(--sr) + 14px);align-items:flex-end}
.h-slip.bye{transform:translate3d(46px,0,0)}
.h-sh2{height:190px}
.h-boss{top:calc(var(--st) + 12px);left:calc(var(--sl) + 226px);right:calc(var(--sr) + 200px);max-width:460px}
.h-root.boss .h-toasts{top:calc(var(--st) + 78px)}
.h-pick{left:calc(var(--sl) + 22px);right:auto;top:0;bottom:0;width:400px;padding:0;align-items:center}
.h-pick.on{display:flex}
.h-pk{width:100%;margin:0}
.h-toasts{top:calc(var(--st) + 16px)}
.h-zone{top:calc(var(--st) + 17%)}
.h-sheet{left:auto;right:calc(var(--sr) + 14px);bottom:calc(var(--sb) + 14px);width:400px;max-width:none;max-height:calc(100% - 76px - var(--st) - var(--sb));margin:0;padding:14px 22px 6px;transform:translate3d(calc(100% + 70px),0,0)} /* 맨 위 54px는 토스 단추 자리라 창도 그 아래에서 시작해요 */
.h-sheet::before,.h-sheet::after{bottom:0}
.h-scroll{padding-bottom:12px}
.h-ft{padding-bottom:10px}
.h-logo{right:max(15vw,130px);font-size:clamp(54px,min(11.6vh,25vw),126px)}
.h-ebox{flex-direction:row;gap:52px;padding-top:calc(var(--st) + 20px)}
.h-roll{font-size:min(13.4vh,84px)}
}
/* 세로가 짧은 폰(높이 780px 아래): 창을 토스 단추 자리(맨 위 54px) 바로 아래까지 올리고 줄 높이를 줄여요 */
@media (orientation:portrait) and (max-width:900px) and (max-height:780px){.h-sheet{max-height:calc(100% - var(--st) - 54px);padding-top:10px}.h-hd{min-height:44px}.h-mr{padding:7px 0}.h-ft{padding-top:8px}.h-ft .h-big{height:46px}.h-pk{padding:10px 15px 11px}.h-pkb{padding:7px 0 5px}.h-ptab{height:44px}.h-pkn b{font-size:25px}.h-pks li{min-height:33px;padding:2px 0}.h-pick.up .h-pks li{min-height:38px}.h-pick .h-big{height:48px}}
@media (max-width:380px){.h-tl{min-width:0;padding-right:17px}.h-l1{gap:9px}.h-purse{padding:0 11px 0 9px}.h-cell{gap:7px;padding-right:9px}}
@media (max-height:480px){.h-ab{height:48px}.h-skb{height:48px;gap:1px}.h-skb .h-mi{height:21px}.h-cs{top:4px}.h-row{min-height:46px}.h-bot{gap:4px}.h-logo{top:calc(var(--st) + 5vh)}.h-start{bottom:calc(var(--sb) + 6vh)}.h-pk{max-height:calc(100vh - 12px);overflow-y:auto;touch-action:pan-y;padding:8px 14px 9px}.h-pkb{padding:5px 0 3px}.h-ptab{height:44px}.h-pkn{padding-bottom:3px}.h-pkn b{font-size:23px}.h-pks li,.h-pick.up .h-pks li{min-height:30px;padding:1px 0}.h-pks .h-mi{height:25px;padding:4px}.h-pick.up .h-pks div{display:flex}.h-pick .h-big{height:44px}.h-db{margin-top:6px}}
@media (hover:hover) and (pointer:fine){.h-ab kbd,.h-skb kbd{display:block}.h-b:hover:not(.h-plate):not(.no){filter:brightness(1.1)}}
@media (prefers-reduced-motion:reduce){.h-root *,.h-root *::after{animation-duration:.01s!important;animation-delay:0s!important;animation-iteration-count:1!important}}
.h-root:not([data-m=field]) .h-boss{display:none}
.h-low .h-go::after,.h-low .h-start b,.h-low .h-job::before,.h-low .h-plus i{animation:none!important}
`;

// ───────── 뼈대 ─────────
const rowHTML = (c, go, mk = '') => `<button class="h-b h-row ${c} h-lac" type="button" hidden><i class="h-mk">${mk}</i><span class="h-rt"><b></b><em></em></span><i class="h-go">${go}</i></button>`;
const headHTML = (name, mid) => `<header class="h-hd"><h2>${name}</h2><span class="h-seal"></span><span class="h-sp">${mid}</span><button class="h-b h-x" type="button" aria-label="닫기">${IC.x}</button></header>`;
const trayHTML = (inner = '') => `<i class="h-tray"><i class="h-pic">${inner}</i></i>`;
const FOUR = [0, 1, 2, 3], KEYS = ['Q', 'W', '', 'E'];
const skillBtn = (i) => { const [a, z] = i === 2 ? ['div class="h-skb h-pas h-lac"', 'div'] : ['button class="h-b h-skb h-lac" type="button"', 'button']; return `<div class="h-sw" data-i="${i}"><${a}>${KEYS[i] ? `<kbd>${KEYS[i]}</kbd>` : ''}<i class="h-mi"></i><span class="h-skn"><b></b><s></s></span><i class="h-cd"></i><em class="h-cs"></em></${z}><button class="h-b h-plus" type="button" aria-label="스킬 레벨 올리기" hidden><i>+</i></button></div>`; };
const HTML = `
<div class="h-sh h-sh1"></div><div class="h-sh h-sh2"></div>
<div class="h-live"></div>
<div class="h-tl h-lac"><div class="h-l1"><span class="h-nick"></span><span class="h-pw">전투력<b></b></span></div><div class="h-lv"><b class="h-jb"></b><b class="h-lvn"></b><span class="h-goal"></span></div><div class="h-hp" role="img" aria-label="체력"><i class="h-hpg"></i><i class="h-hpf"></i></div><div class="h-yr" role="img" aria-label="경험치"><i></i></div></div>
<div class="h-tr"><div class="h-purse h-lac" aria-label="은자"><span class="h-cn"><i>${COIN}</i><b></b></span></div><button class="h-b h-mute h-lac" type="button">${IC.snd}</button></div>
<div class="h-boss h-lac" role="img" aria-label="보스 체력"><p><b></b><span></span></p><div class="h-bh"><i class="g"></i><i class="f"></i></div></div>
<div class="h-bot"><div class="h-slips"></div>${rowHTML('h-job', '전직', IC.job)}${rowHTML('h-next', '도전')}
<div class="h-sb" hidden>${FOUR.map(skillBtn).join('')}</div><div class="h-acts">
<button class="h-b h-ab h-lac" data-w="bag" type="button"><kbd>B</kbd><i class="h-ic">${IC.gear}</i><b>장비</b><span class="h-red" hidden></span></button>
<button class="h-b h-ab h-lac" data-w="mu" type="button"><kbd>K</kbd><i class="h-ic">${IC.skill}</i><b>스킬</b><span class="h-dot"></span></button>
<button class="h-b h-ab h-lac" data-w="map" type="button"><kbd>P</kbd><i class="h-ic">${IC.map}</i><b>이동</b><span class="h-red" hidden></span></button>
<button class="h-b h-ab h-auto h-lac" type="button"><kbd>A</kbd><i class="h-ic">${IC.lamp}</i><span class="h-at"><b>자동 사냥</b><em></em></span></button></div></div>
<div class="h-zone"><b></b></div>
<div class="h-scrim"></div>
<section class="h-sheet h-bag h-pap" role="dialog" aria-label="장비">${headHTML('장비', `<i>${COIN}</i><b></b>`)}
<p class="h-pwr"><span>전투력</span><b></b></p><div class="h-scroll">
${SLOT_IDS.map((s) => `<div class="h-g" data-s="${s}">${trayHTML()}<div class="h-gt"><p class="h-gn"><b></b><i></i></p><p class="h-gs"></p></div><button class="h-b h-up h-lac" type="button"><b></b><span><i class="h-ci">${COIN}</i><em></em></span></button></div>`).join('')}
<div class="h-sets">${ZONES.map((z, k) => `<div><p><b>${z.short} 보스 세트</b><i></i><span>공격력, 체력 +${Math.round(SET_K * 100)}%</span></p><ul>${STAGES.filter((s) => s.zone === k).map((s) => `<li data-i="${s.i}"><em>${SLOT_NAME[s.slot]}</em><b>${s.boss.name}</b><u></u></li>`).join('')}</ul></div>`).join('')}</div></div></section>
<section class="h-sheet h-mus h-pap" role="dialog" aria-label="스킬">${headHTML('스킬', '<em>스킬 포인트</em><b></b>')}
<p class="h-mj"><b></b><span></span></p><div class="h-scroll">
${FOUR.map((i) => `<div class="h-mr" data-i="${i}"><i class="h-mi"></i><div class="h-gt"><p class="h-mn"><b></b><i></i><em>${SLOT_KIND[i]}</em></p><p class="h-ms"></p><p class="h-mv"></p></div><button class="h-b h-mu h-gold h-lac" type="button" aria-label="레벨 올리기">+</button></div>`).join('')}</div>
<div class="h-ft"><button class="h-b h-big h-spread h-lac" type="button">모두 올리기</button></div></section>
<section class="h-sheet h-map h-pap" role="dialog" aria-label="지역 이동">${headHTML('지역 이동', '')}
<div class="h-scroll">${ZONES.map((z, k) => `<div class="h-zn" data-z="${k}"><p class="h-zh"><b>${z.name}</b><span></span></p><div class="h-cells">${STAGES.filter((s) => s.zone === k).map((s) => `<button class="h-b h-cell" data-i="${s.i}" type="button"><u class="h-tag"></u><span class="h-c0"><i class="h-mk">${maskPic(s.boss.fig.mask)}</i><small>${s.boss.name}</small></span><span class="h-c1"><b>${s.short}</b><em>Lv.${s.lv[0]}~${s.lv[1]}</em><small class="h-cd1"></small></span><span class="h-c2"><b class="h-cg"></b><em class="h-cl"></em></span></button>`).join('')}</div></div>`).join('')}</div></section>
<section class="h-away h-off h-pap" role="dialog" aria-label="방치 보상"><h2>방치 보상</h2><span class="h-seal"></span><p class="h-awt"></p><ul class="h-list"></ul><button class="h-b h-big h-ok h-gold h-lac" type="button">받기</button></section>
<section class="h-away h-win h-pap" role="dialog" aria-label="보스 격파"><h2></h2><span class="h-seal"></span><p class="h-awt"></p><ul class="h-list"></ul><button class="h-b h-big h-wn h-gold h-lac" type="button"></button><button class="h-b h-big h-wk h-lac" type="button">계속 사냥</button><button class="h-b h-big h-ws h-lac" type="button" hidden>공유</button></section>
<section class="h-pick" role="dialog" aria-label="캐릭터 선택"><div class="h-pk h-lac"><p class="h-pkt"></p><div class="h-pkb">${LINE_IDS.map((id) => `<button class="h-b h-ptab" data-id="${id}" type="button" style="--pc:${LINES[id].color}"><b>${LINES[id].name}</b></button>`).join('')}</div>
<p class="h-pkn"><b></b><span></span></p><ul class="h-pks">${FOUR.map(() => '<li><i class="h-mi o"></i><i class="h-ar"></i><i class="h-mi n"></i><div><p><s></s><b></b></p><span></span></div></li>').join('')}</ul>
<div class="h-pkd"><p><em>레벨</em><s></s><b></b></p><p><em>공격력</em><s></s><b></b></p><p><em>체력</em><s></s><b></b></p><p class="k">장비와 은자는 그대로</p></div>
<div class="h-db"><button class="h-b h-big h-pl h-lac" type="button">나중에</button><button class="h-b h-big h-pg h-gold h-lac" type="button"></button></div></div></section>
<div class="h-title"><div class="h-logo">${titleHTML(GAME)}<span class="h-seal"></span></div><div class="h-start"><em></em><b></b></div></div>
<div class="h-end" role="dialog" aria-label="격파 기록"><div class="h-ebox"><div class="h-roll"><i class="h-rod"></i><div class="h-rp"><div class="h-v"></div><span class="h-seal"></span></div><i class="h-rod b"></i></div>
<div class="h-etx"><p class="h-from"></p><ul class="h-list"></ul><p class="h-note">다음 지역은 업데이트 예정입니다</p><button class="h-b h-big h-more h-gold h-lac" type="button">계속하기</button><button class="h-b h-big h-wipe h-lac" type="button"><span></span></button></div></div></div>
<div class="h-toasts" role="status"></div>`;

const WIPE = ['처음부터 다시 시작', '한 번 더 누르면 초기화'];
const CAP = 11; // 들판에서 쪽지와 알림을 미뤄 두는 개수의 끝

export function makeUi(ctx) {
  if (!document.getElementById('h-style')) { const s = document.createElement('style'); s.id = 'h-style'; s.textContent = CSS; document.head.appendChild(s); }
  const R = make('div', 'h-root', HTML);
  R.style.setProperty('--h-hanji', `url(${hanji()})`);
  (ctx.root || document.body).appendChild(R);
  const q = (s, p = R) => p.querySelector(s), qa = (s, p = R) => [...p.querySelectorAll(s)];
  const D = {
    live: q('.h-live'), tl: q('.h-tl'), nick: q('.h-nick'), jb: q('.h-jb'), lvn: q('.h-lvn'), goal: q('.h-goal'), pw: q('.h-pw b'), hpg: q('.h-hpg'), hpf: q('.h-hpf'), yr: q('.h-yr i'), yrBox: q('.h-yr'),
    tr: q('.h-tr'), cn: q('.h-cn'), coin: q('.h-cn b'), mute: q('.h-mute'), boss: q('.h-boss'), bot: q('.h-bot'), slips: q('.h-slips'), job: q('.h-job'), next: q('.h-next'), sb: q('.h-sb'),
    acts: q('.h-acts'), red: q('.h-ab[data-w=bag] .h-red'), redM: q('.h-ab[data-w=map] .h-red'), dotM: q('.h-dot'), auto: q('.h-auto'), autoS: q('.h-at em'), zone: q('.h-zone'), scrim: q('.h-scrim'), away: q('.h-off'), win: q('.h-win'), pick: q('.h-pick'), title: q('.h-title'), end: q('.h-end'), wipe: q('.h-wipe'), toasts: q('.h-toasts'),
  };
  const sheets = { bag: q('.h-bag'), mu: q('.h-mus'), map: q('.h-map') };
  q('.h-logo').prepend(brush(700, 230, true));
  const zoneInk = brush(640, 172); D.zone.prepend(zoneInk);

  let cur = '', sheet = null, awayOn = false, winOn = false, endOn = false, pickOn = false; // 지금 모드와 열린 창
  let dirty = true, poll = 0, lock = 0; // lock: 이 시각까지는 누름을 받지 않아요
  let st = heroStats(); // 지금 능력치
  const field = (f, ...a) => { const m = ctx.field; return m && m[f] ? m[f](...a) : undefined; };
  const call = (f, ...a) => { if (ctx[f]) ctx[f](...a); };

  // ───────── 누르기 ─────────
  // 뒤의 게임 화면으로 새지 않게 여기서 멈춰요. 제목 화면은 아무것도 받지 않아서 캔버스가 그대로 받아요
  for (const n of ['pointerdown', 'mousedown', 'touchstart', 'touchmove', 'wheel']) R.addEventListener(n, stop, { passive: true });
  R.addEventListener('contextmenu', (e) => e.preventDefault());
  const play = (n, o) => { if (ctx.snd && ctx.snd.play) ctx.snd.play(n, o); };
  const press = (e, fn, quiet) => e.addEventListener('click', (ev) => {
    ev.stopPropagation();
    if (ev.detail) e.blur(); // 손으로 누른 뒤에는 초점을 남기지 않아요(스페이스 바가 또 누르지 않게)
    if (performance.now() < lock) return;
    if (ctx.snd && ctx.snd.wake) ctx.snd.wake();
    if (!quiet) play('tap');
    buzz(6);
    try { fn(); } catch (x) { report(x, '화면 단추'); }
  });

  // ───────── 위쪽: 레벨, 전투력, 은자, 체력 ─────────
  let lv = -1, lvN = -1, pwN = -1, coin = -1, coinN = -1, coinL = 0, coinWas = 0, hold = 0; // 화면에 보이는 값. 진짜 값을 따라 부드럽게 올라가요
  let hp = -1, hpG = 1, hpK = 1, hpWait = 0;
  const GLOW = [{ transform: 'scale(1)', textShadow: '0 0 0 rgba(255,200,90,0)' }, { transform: 'scale(1.25)', color: '#ffd976', textShadow: '0 0 13px rgba(255,196,84,.8)', offset: 0.3 }, { transform: 'scale(1)', textShadow: '0 0 0 rgba(255,200,90,0)' }];
  function drawLv() {
    const n = Math.floor(lv + 1e-9); setX(D.yr, n >= JOB_LV && capped() ? 1 : clamp(lv - n, 0, 1)); // 레벨 30이면 전직할 때까지 가득 차 있어요
    if (n !== lvN) { lvN = n; put(D.lvn, `Lv.${n}`); dirty = true; }
  }
  function drawPower() {
    const n = power(); if (n === pwN) return; const up = pwN >= 0 && n > pwN; pwN = n; put(D.pw, fmtNum(n)); dirty = true; if (up) anim(D.pw, GLOW, 620);
  }
  function drawCoin() {
    const n = Math.round(coin); if (n === coinN) return; coinN = n;
    const s = fmtNum(n); put(D.coin, s); if (s.length !== coinL) { coinL = s.length; dirty = true; } // 자릿수가 바뀌면 주머니 폭도 달라져요
  }
  function lvUp() {
    anim(D.lvn, GLOW, 820); anim(D.yrBox, [{ backgroundColor: '#f8df9f' }, { backgroundColor: 'rgba(228,183,95,.24)' }], 700);
  }
  function roll(r) {
    if (lv < 0 || S.lv < lv - 1e-6) { lv = S.lv; drawLv(); }
    if (coin < 0) { coin = coinWas = S.coin; drawCoin(); }
    if (awayOn) return; // 방치 보상을 받은 뒤에 올라가요
    if (hold > 0) { hold -= r; return; }
    if (lv !== S.lv) {
      const y = Math.floor(lv + 1e-9);
      lv = S.lv - lv < 0.01 ? S.lv : Math.min(S.lv, Math.max(damp(lv, S.lv, 5, r), lv + r * 0.15));
      drawLv(); if (Math.floor(lv + 1e-9) > y) lvUp();
    }
    if (S.coin > coinWas) anim(D.cn, POP, 260);
    coinWas = S.coin;
    if (coin !== S.coin) { coin = Math.abs(S.coin - coin) < 0.6 ? S.coin : damp(coin, S.coin, 9, r); drawCoin(); }
  }
  function hpBar(r) {
    const h = ctx.heroHp, k = typeof h === 'number' && st.hp > 0 ? clamp(h / st.hp, 0, 1) : 1;
    if (hp < 0) hp = hpG = hpK = k;
    if (k < hpK - 0.001) hpWait = 0.3; // 줄어든 자리에 옅은 잔상이 잠깐 머물렀다가 따라와요
    hpK = k;
    hp = Math.abs(k - hp) < 0.002 ? k : damp(hp, k, 16, r);
    if (hpG <= hp) hpG = hp; else if (hpWait > 0) hpWait -= r; else hpG = hpG - hp < 0.003 ? hp : damp(hpG, hp, 4.5, r);
    setX(D.hpf, hp); setX(D.hpg, hpG);
  }

  // ───────── 아래쪽: 전직, 보스, 스킬 단추, 단추 넷 ─────────
  const jobE = { t: q('b', D.job), s: q('em', D.job) }, nx = { mk: q('.h-mk', D.next), t: q('b', D.next), s: q('em', D.next), go: q('.h-go', D.next), key: '' };
  function drawJob() {
    const on = capped(); if (D.job.hidden === on) { D.job.hidden = !on; dirty = true; if (on) { anim(D.job, [{ opacity: 0, transform: 'translateY(22px) scale(.94)' }, { opacity: 1, transform: 'translateY(-5px) scale(1.04)', offset: 0.55 }, { opacity: 1, transform: 'none' }], 620); zone(`${S.job + 1}차 전직 가능`); play('gong', { gain: 0.5 }); } }
    if (on) { put(jobE.t, `${S.job + 1}차 전직 가능`); put(jobE.s, '새 스킬 4개, 공격력과 체력 증가'); }
  }
  function bossNow() { const b = field('bossInfo'); return b && b.D ? b : { D: S.beaten > 0 ? stageNow().boss : MASTERS[0], state: 'stand', wait: 0 }; }
  function higher() { const i = Math.min(S.top, S.job * 3 + 2, STAGES.length - 1); return S.beaten > 0 && i > S.stage ? STAGES[i] : null; } // 갈 수 있는 더 높은 스테이지
  // 다음에 할 일 한 줄. 고른 스테이지의 보스고, 이긴 보스가 다시 나오길 기다리는 동안에는 더 높은 스테이지예요. 싸우는 동안에는 치우고 위쪽 체력 줄만 보여요
  function drawNext() {
    const b = bossNow(), m = b.D, toll = m.stage === undefined, wait = b.state === 'wait', up = wait ? higher() : null, beat = !toll && m.stage < S.top;
    const hide = b.state === 'meet' || b.state === 'fight' || (beat && capped()), ok = !!up || (!wait && (toll || S.job > Math.floor(m.stage / 3) || level() >= m.lv)); // 전직만 남았으면 전직 줄 하나만 보여요
    const who = up ? up.name : masterTitle(m), sub = up ? `다음 사냥터 | Lv.${up.lv[0]}~${up.lv[1]}` : wait ? (S.job < JOB_MAX && m.stage % 3 === 2 && !capped() ? `Lv.${JOB_LV} 전직 후 다음 지역` : '재등장 대기 중') : toll ? `Lv.${m.lv}` : beat ? `${SLOT_NAME[m.slot]} 드롭 | 확정까지 ${bossGearLeft(m.stage)}회` : `권장 Lv.${m.lv} | ${SLOT_NAME[m.slot]} 확정 드롭`;
    put(nx.go, up ? '이동' : wait ? `${Math.max(1, Math.ceil(b.wait))}초` : '도전'); nx.up = up;
    const key = `${who}|${sub}|${hide}|${ok}`; if (key === nx.key) return;
    const ripe = ok && !hide && nx.who === who && !nx.ok; nx.key = key; nx.who = who; nx.ok = ok; dirty = true;
    D.next.hidden = hide; putH(nx.mk, maskPic((up ? up.boss : m).fig.mask)); put(nx.t, who); tog(D.next, 'ok', ok); tog(D.next, 'wait', wait && !up); put(nx.s, sub);
    if (ripe) anim(D.next, [{ transform: 'none' }, { transform: 'translateY(-7px) scale(1.02)', offset: 0.4 }, { transform: 'none' }], 520); // 방금 권장 레벨이 됐어요
  }
  press(D.job, () => { if (capped()) call('openPick', S.job + 1); });
  press(D.next, () => { if (nx.up) call('travel', nx.up.i, false); else if (bossNow().state === 'wait') toast('보스 재등장 대기 중'); else field('challenge'); });

  // 스킬 단추. 패시브 칸은 누르지 못하고, 찍을 포인트가 있으면 칸마다 '+'가 떠요
  const sk = FOUR.map((i) => { const e = q(`.h-sw[data-i="${i}"]`), o = { e, b: q('.h-skb', e), ic: q('.h-mi', e), n: q('.h-skn b', e), l: q('.h-skn s', e), cd: q('.h-cd', e), cs: q('.h-cs', e), up: q('.h-plus', e), k: -1 }; tog(o.b, 'big', i === 3); if (i !== 2) press(o.b, () => cast(i)); press(o.up, () => grow(i)); return o; });
  let skKey = '';
  function cast(i) { if (field('press', i) === false) anim(sk[i].b, NOPE, 220); }
  function grow(i) {
    const o = rows[i];
    if (!raise(i)) { poor(sheet === 'mu' ? o.up : sk[i].e, S.sk[i] >= SK_MAX ? '최대 레벨입니다' : '스킬 포인트가 부족합니다'); return; }
    save(); refresh(); play('level', { gain: 0.5 }); anim(sk[i].ic, POP, 320); anim(sk[i].l, GLOW, 520);
    if (sheet === 'mu') { anim(o.ic, POP, 320); anim(o.l, GLOW, 520); anim(o.val, [{ transform: 'translateX(5px)', opacity: 0.3 }, { transform: 'none', opacity: 1 }], 260); }
  }
  function drawSkills() {
    const on = !!S.way; if (D.sb.hidden === on) { D.sb.hidden = !on; dirty = true; } if (!on) return;
    const key = `${S.way}|${S.job}`, fresh = key !== skKey, was = skKey; skKey = key;
    sk.forEach((o, i) => {
      if (fresh) { const m = skillOf(i); o.ic.innerHTML = skPic(m); put(o.n, m.name); if (was) { anim(o.b, [{ transform: 'rotateY(90deg) scale(1.2)', filter: 'brightness(2.4)' }, { transform: 'scale(1.16)', filter: 'brightness(1.8)', offset: 0.5 }, { transform: 'none', filter: 'none' }], 620, { delay: 600 + i * 240, fill: 'backwards' }); play('skill', { gain: 0.4, rate: 1 + i * 0.09, delay: 0.6 + i * 0.24 }); } } // 전직하면 하나씩 새 스킬로 뒤집혀요
      put(o.l, String(S.sk[i])); const up = canUp(i); if (o.up.hidden === up) o.up.hidden = !up;
    });
  }
  function coolDown() { // 재사용 시간은 매 프레임 줄어들어요
    const a = field('skills'); if (!a) return;
    for (const i of [0, 1, 3]) {
      const o = sk[i], s = a[i]; if (!s) continue; const k = s.all > 0 ? clamp(s.left / s.all, 0, 1) : 0, c = Math.round(k * 100) / 100;
      if (o.k !== c) { if (o.k > 0 && c === 0) anim(o.b, POP, 260); o.k = c; o.cd.style.setProperty('--c', c); }
      put(o.cs, s.left > 0.05 ? String(Math.ceil(s.left)) : ''); tog(o.b, 'on', s.on); tog(o.b, 'rdy', c === 0);
    }
  }
  // 보스 체력
  const bb = { n: q('b', D.boss), p: q('span', D.boss), g: q('.g', D.boss), f: q('.f', D.boss), on: false, k: 1, w: 1 };
  function bossHp(r) {
    const b = field('bossBar') || null;
    if (!!b !== bb.on) { bb.on = !!b; tog(D.boss, 'on', bb.on); tog(R, 'boss', bb.on); if (b) bb.k = bb.w = b.k; }
    if (!b) return;
    bb.k = Math.abs(b.k - bb.k) < 0.002 ? b.k : damp(bb.k, b.k, 18, r); bb.w = Math.max(bb.k, damp(bb.w, bb.k, 3.2, r));
    put(bb.n, `${b.name} Lv.${b.lv}`); put(bb.p, `${Math.ceil(clamp(b.k, 0, 1) * 100)}%`); setX(bb.f, clamp(bb.k, 0, 1)); setX(bb.g, clamp(bb.w, 0, 1));
  }

  function toggleAuto() { S.auto = !S.auto; save(); refresh(); }
  press(D.auto, toggleAuto);
  function drawMute() { tog(D.mute, 'no', S.mute); const l = S.mute ? '소리 켜기' : '소리 끄기'; if (D.mute._l !== l) { D.mute._l = l; D.mute.setAttribute('aria-label', l); } }
  press(D.mute, () => { S.mute = !S.mute; if (ctx.snd && ctx.snd.setMute) ctx.snd.setMute(S.mute); save(); drawMute(); play('tap'); }, true);
  for (const e of qa('.h-ab[data-w]')) press(e, () => open(e.dataset.w));

  // ───────── 장비 창: 세 칸을 은자로 강화해요. 더 센 장비는 주울 때 저절로 갈아입어요 ─────────
  const purse2 = q('.h-sp b', sheets.bag), pw2 = q('.h-pwr b'), gr = {};
  const spk = make('i', 'h-spk', '<i></i>'.repeat(8)); // 강화할 때 튀는 불티. 칸을 옮겨 다니며 써요
  for (const slot of SLOT_IDS) {
    const e = q(`.h-g[data-s=${slot}]`), o = { e, i: -1, g: -1, tray: q('.h-tray', e), pic: q('.h-pic', e), name: q('.h-gn b', e), up: q('.h-gn i', e), stat: q('.h-gs', e), btn: q('.h-up', e), lab: q('.h-up b', e), cost: q('.h-up span', e), num: q('.h-up em', e) };
    gr[slot] = o; press(o.btn, () => forge(slot));
  }
  const setE = qa('.h-sets>div').map((e, z) => ({ e, z, n: q('i', e), ul: q('ul', e), li: qa('li', e).map((c) => ({ c, i: +c.dataset.i, u: q('u', c) })) })); // 같은 지역 보스의 장비를 셋 다 갖추면 세트
  function drawBag() {
    put(purse2, fmtNum(S.coin)); put(pw2, fmtNum(power()));
    for (const slot of SLOT_IDS) {
      const o = gr[slot], g = S.gear[slot], i = tierOf(g.p), max = g.up >= UP_MAX;
      if (o.i !== i || o.g !== g.g) { const first = o.i < 0; o.i = i; o.g = g.g; o.pic.innerHTML = pic(slot, i); o.tray.style.setProperty('--gc', GRADE[g.g].color); o.e.style.setProperty('--gi', GRADE_INK[g.g]); if (!first) anim(o.tray, POP, 320); }
      put(o.name, tagOf(g.g, gearName(slot))); put(o.up, g.up ? `+${g.up}` : '');
      putH(o.stat, `${SLOT_STAT[slot]} <b>${statOf(slot, st)}</b>${max ? '' : ` → <b class="up">${statOf(slot, upped(slot))}</b>`}`);
      put(o.lab, max ? '최대 강화' : '강화'); o.cost.hidden = max; if (!max) put(o.num, fmtNum(upCost(slot)));
      tog(o.btn, 'no', !max && !canUpGear(slot)); tog(o.btn, 'max', max);
    }
    for (const o of setE) { // 지금 지역의 보스 장비 셋: 입고 있는지, 몇 번 더 이기면 꼭 나오는지
      const n = setCount(o.z), mine = o.z === S.job; o.e.hidden = !n && !mine; o.ul.hidden = !mine; put(o.n, `${n}/3`); tog(o.e, 'on', n === 3); if (!mine) continue;
      for (const c of o.li) { const worn = S.gear[STAGES[c.i].slot].b === c.i + 1; tog(c.c, 'on', worn); put(c.u, worn ? '착용 중' : c.i < S.top ? `확정까지 ${bossGearLeft(c.i)}회` : c.i === S.top ? '첫 격파 시 확정' : '잠김'); }
    }
  }
  function spark(tray) {
    tray.appendChild(spk);
    for (const s of spk.children) { const a = Math.round(rnd(360)), d = Math.round(rnd(28, 48)); anim(s, [{ transform: `rotate(${a}deg) translateX(9px)`, opacity: 1 }, { transform: `rotate(${a}deg) translateX(${d}px) scaleX(.2)`, opacity: 0 }], rnd(260, 480), { easing: 'cubic-bezier(.1,.7,.3,1)' }); }
  }
  const poor = (e, text) => { anim(e, NOPE, 260); toast(text, 1.6); };
  function forge(slot) {
    const o = gr[slot]; if (S.gear[slot].up >= UP_MAX) return;
    if (!upGear(slot)) { poor(o.btn, '은자가 부족합니다'); return; }
    save(); play('gear'); play('clang', { gain: 0.3, rate: 0.82, delay: 0.03 }); // 모루에 망치가 닿는 소리
    refresh(); spark(o.tray); anim(o.pic, POP, 300); anim(o.up, [{ transform: 'scale(1.7)' }, { transform: 'none' }], 320); anim(o.stat, [{ transform: 'translateX(5px)', opacity: 0.3 }, { transform: 'none', opacity: 1 }], 260); anim(pw2, GLOW, 520);
  }

  // ───────── 스킬 창: 네 줄이 다예요. +를 누르면 한 레벨 올라요 ─────────
  const ptsT = q('.h-sp b', sheets.mu), muJ = q('.h-mj b'), muS = q('.h-mj span'), allB = q('.h-spread');
  const rows = FOUR.map((i) => { const e = q(`.h-mr[data-i="${i}"]`), o = { e, ic: q('.h-mi', e), n: q('.h-mn b', e), l: q('.h-mn i', e), say: q('.h-ms', e), val: q('.h-mv', e), up: q('.h-mu', e) }; press(o.up, () => grow(i)); return o; });
  function drawMu() {
    const L = line(); put(ptsT, String(pts())); put(muJ, jobName()); put(muS, S.way ? L.say[S.job] : '');
    rows.forEach((o, i) => {
      const m = skillOf(i), max = S.sk[i] >= SK_MAX; putH(o.ic, skPic(m)); put(o.n, m.name); put(o.l, `Lv.${S.sk[i]}`); put(o.say, m.say);
      putH(o.val, `${valOf(i)}${max ? '' : ` → <b>${valOf(i, 1)}</b>`}`); put(o.up, max ? '최대' : '+'); tog(o.up, 'max', max); tog(o.up, 'no', !canUp(i));
    });
    tog(allB, 'no', !FOUR.some(canUp));
  }
  press(allB, () => {
    const n = autoSpend(); if (!n) { poor(allB, pts() ? '모두 최대 레벨입니다' : '스킬 포인트가 부족합니다'); return; }
    save(); refresh(); play('level', { gain: 0.6 }); for (const o of rows) { anim(o.ic, POP, 360); anim(o.l, GLOW, 520); }
  });

  // ───────── 지역 이동 창: 지역 셋에 스테이지 셋씩. 누르면 그 스테이지로 가서 사냥해요 ─────────
  const zones = qa('.h-zn').map((e, z) => ({ e, z, s: q('.h-zh span', e) }));
  const cells = STAGES.map((s) => { const e = q(`.h-cell[data-i="${s.i}"]`), o = { s, e, tag: q('.h-tag', e), drop: q('.h-cd1', e), gear: q('.h-cg', e), left: q('.h-cl', e) }; press(e, () => goStage(s.i, o)); return o; });
  function goStage(i, o) {
    const lockT = stageLock(i); if (lockT) { poor(o.e, lockT); return; }
    close(); call('travel', i, false);
  }
  function drawMap() {
    for (const o of zones) { const no = o.z > S.job, n = setCount(o.z); tog(o.e, 'no', no); put(o.s, no ? `${o.z}차 전직 필요` : `보스 세트 ${n}/3`); }
    for (const o of cells) {
      const i = o.s.i, lockT = stageLock(i), here = i === stageNow().i && S.beaten > 0, won = i < S.top, has = hasBossGear(i);
      tog(o.e, 'on', here); tog(o.e, 'no', !!lockT); tog(o.e, 'own', has); tog(o.tag, 'in', here); tog(o.tag, 'lk', !!lockT);
      put(o.tag, here ? (S.auto ? '사냥 중' : '현재') : lockT ? '잠김' : won ? '격파' : '');
      put(o.drop, `${SLOT_NAME[o.s.slot || o.s.boss.slot]} 잘 나옴`); put(o.gear, bossGearName(i)); put(o.left, lockT && o.s.zone <= S.job ? lockT : has || won ? `확정까지 ${bossGearLeft(i)}회` : lockT ? '' : '첫 격파 시 확정');
    }
  }

  // ───────── 창 열고 닫기 ─────────
  const DRAW = { bag: drawBag, mu: drawMu, map: drawMap };
  const busy = () => awayOn || winOn || endOn || pickOn;
  const scrim = () => tog(D.scrim, 'on', !!sheet || awayOn || winOn);
  function open(name) {
    if (cur !== 'field' || busy() || !sheets[name]) return;
    if (sheet === name) { close(); return; }
    if (sheet) tog(sheets[sheet], 'on', false);
    sheet = name; st = heroStats(); DRAW[name]();
    const sc = q('.h-scroll', sheets[name]); sc.scrollTop = 0; tog(sheets[name], 'on', true); scrim(); play('page', { delay: 0.03 });
    if (name === 'map') { const c = q('.h-cell.on', sheets.map); if (c) sc.scrollTop = Math.max(0, c.offsetTop - sc.offsetTop - 120); }
  }
  function close() { if (!sheet) return; tog(sheets[sheet], 'on', false); sheet = null; scrim(); }
  function closeAway() { if (!awayOn) return; awayOn = false; tog(D.away, 'on', false); scrim(); hold = 0.25; }
  function hideEnd() { if (!endOn) return; endOn = false; tog(D.end, 'on', false); disarm(); }
  function closeAll() { const e = endOn; close(); closeAway(); if (winOn) closeWin(false); if (e) moreWalk(); } // 안드로이드 뒤로 가기도 여기로 와요. 끝 카드를 닫는 것은 '계속하기'와 같아서 endClose도 알려요
  press(D.scrim, () => { if (awayOn) closeAway(); else if (winOn) closeWin(false); else close(); });
  for (const e of qa('.h-x')) press(e, close);
  press(q('.h-ok'), closeAway);
  const CAST = { KeyQ: 0, Digit1: 0, Numpad1: 0, KeyW: 1, Digit2: 1, Numpad2: 1, KeyE: 3, Space: 3, Digit3: 3, Numpad3: 3 }, OPEN = { KeyB: 'bag', KeyK: 'mu', KeyP: 'map' };
  window.addEventListener('keydown', (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const c = e.code;
    if (pickOn) return; // 캐릭터 고르기의 글쇠는 main.js가 맡아요
    if (c === 'Escape') { if (sheet) close(); else if (awayOn) closeAway(); else if (winOn) closeWin(false); else if (endOn) moreWalk(); return; }
    if (c === 'Enter' && performance.now() > lock) { if (winOn) { e.preventDefault(); closeWin(true); } else if (awayOn) { e.preventDefault(); closeAway(); } return; }
    if (cur !== 'field' || busy() || performance.now() < lock) return; // 제목에서 누른 스페이스가 필살기로 새지 않게
    if (OPEN[c] && !D.acts.hidden) { play('tap'); open(OPEN[c]); return; }
    if (c === 'KeyA' && !D.acts.hidden) { play('tap'); toggleAuto(); return; }
    if (CAST[c] !== undefined && !sheet && S.way) { e.preventDefault(); cast(CAST[c]); }
  });

  // ───────── 방치 보상 ─────────
  let awayQ = null;
  const li = (icon, name, val, ink = '') => `<li><i class="h-li">${icon}</i><span${ink ? ` style="color:${ink}"` : ''}>${name}</span><b>${val}</b></li>`;
  function away(res) {
    if (!res) return;
    if (cur !== 'field') { awayQ = res; return; } // 들판이 나오면 그때 보여요
    close(); awayQ = null;
    const L = [li(IC.chi, '경험치', `+${fmtNum(res.exp)}`)];
    if (res.to > res.from) L.push(li(IC.up, '레벨 업', `Lv.${res.to}`));
    L.push(li(COIN, '은자', `+${fmtNum(res.coin)}`));
    for (const d of res.gear) L.push(li(trayHTML(pic(d.slot, d.t)), tagOf(d.g, d.name), `전투력 +${fmtNum(d.up)}`, GRADE_INK[d.g]));
    putH(q('.h-list', D.away), L.join(''));
    res.gear.forEach((d, i) => { const t = qa('.h-tray', D.away)[i]; if (t) t.style.setProperty('--gc', GRADE[d.g].color); });
    put(q('.h-awt', D.away), `${res.name ? `${res.name} | ` : ''}${spanOf(res.hours * 3600)}${res.hours >= 12 ? ' (최대)' : ''}`);
    lv = res.lv0; coin = coinWas = Math.max(0, S.coin - res.coin); drawLv(); drawCoin(); // 창을 닫으면 위쪽 숫자가 여기서부터 올라가요
    awayOn = true; tog(D.away, 'on', true); scrim(); lock = performance.now() + 350; play('page');
  }

  // ───────── 끝 카드 ─────────
  let armId = 0, armed = false;
  const wipeT = q('span', D.wipe);
  function disarm() { clearTimeout(armId); armed = false; put(wipeT, WIPE[0]); tog(D.wipe, 'arm', false); }
  function moreWalk() { hideEnd(); bus.emit('endClose'); }
  press(q('.h-more'), moreWalk);
  press(D.wipe, () => {
    if (armed) { clearTimeout(armId); wipe(); location.reload(); return; }
    armed = true; put(wipeT, WIPE[1]); tog(D.wipe, 'arm', true); armId = setTimeout(disarm, 3500);
  });
  disarm();
  function end(data) {
    const d = { secs: S.secs, masks: S.masks, duels: S.duels, lost: S.lost, ...data }, last = MASTERS[MASTERS.length - 1];
    close(); closeAway(); disarm();
    putH(q('.h-v', D.end), vert(S.nick)); putH(q('.h-seal', D.end), sealIn(S.nick));
    put(q('.h-from'), `${masterTitle(last)} 격파`);
    putH(q('.h-list', D.end), [['플레이 시간', spanOf(d.secs)], ['처치', fmtNum(d.masks)], ['보스전', `${fmtNum(d.duels)}승 ${fmtNum(d.lost)}패`]].map(([k, v]) => `<li><span>${k}</span><b>${v}</b></li>`).join(''));
    endOn = true; D.end.scrollTop = 0; tog(D.end, 'on', true); lock = performance.now() + 900; // 싸우며 톡톡 치던 손가락이 단추를 누르지 않게
    play('page'); play('block', { gain: 0.45, rate: 0.7, delay: 1.42 }); // 도장 찍는 소리
  }

  // ───────── 보스 격파 창 ─────────
  const wn = { h: q('h2', D.win), seal: q('.h-seal', D.win), t: q('.h-awt', D.win), l: q('.h-list', D.win), go: q('.h-wn'), keep: q('.h-wk'), share: q('.h-ws') };
  let winNext = false, winJob = 0, winText = '';
  function win(D0, r, secs) {
    if (!D0 || !r) return; const name = masterTitle(D0), toll = D0.stage === undefined;
    if (!r.first) { // 다시 잡은 보스는 창 없이 한 줄로만 알려요
      toast(`${name} 격파`); if (r.gear && r.gear.better) gear(r.gear); else if (r.gear) toast(`${tagOf(r.gear.g, r.gear.name)} 판매 +${fmtNum(r.gear.coin)}`); refresh(); setTimeout(() => call('winDone', false), 0); return;
    }
    close(); const next = toll ? null : STAGES[D0.stage + 1], lockT = next ? stageLock(next.i) : '', L = [], g = r.gear;
    if (g) L.push(li(trayHTML(pic(g.slot, g.t)), tagOf(g.g, g.name), g.better ? `전투력 +${fmtNum(g.up)}` : `은자 +${fmtNum(g.coin)}`, GRADE_INK[g.g]));
    if (r.nick) L.push(li(IC.job, '칭호', r.nick));
    if (r.pt) L.push(li(IC.skill, '스킬 포인트', `+${r.pt}`));
    if (r.to > r.from) L.push(li(IC.up, '레벨 업', `Lv.${r.to}`));
    L.push(li(COIN, '은자', `+${fmtNum(r.coin)}`));
    if (toll || next) L.push(li(IC.map, lockT ? '다음 지역' : '새 스테이지', lockT || (next || STAGES[0]).name));
    winNext = !!next && !lockT; winJob = !winNext && capped() ? S.job + 1 : 0;
    put(wn.h, `${name} 격파`); putH(wn.seal, sealIn(S.nick)); put(wn.t, secs > 0 ? `${Math.round(secs)}초` : ''); putH(wn.l, L.join(''));
    if (g) q('.h-tray', D.win).style.setProperty('--gc', GRADE[g.g].color);
    put(wn.go, winNext ? '다음 스테이지' : winJob ? `${winJob}차 전직` : toll ? '사냥 시작' : '계속 사냥'); wn.keep.hidden = !(winNext || winJob);
    winText = `${name} 격파! 칭호 '${S.nick}' 획득`; wn.share.hidden = !(r.nick && !toll && hasPf('share'));
    winOn = true; tog(D.win, 'on', true); scrim(); lock = performance.now() + 700; play('page'); // 싸우며 톡톡 치던 손가락이 단추를 누르지 않게
  }
  function closeWin(next) {
    if (!winOn) return; const job = next && winJob; winOn = false; tog(D.win, 'on', false); scrim(); refresh();
    call('winDone', !!next && winNext); if (job) call('openPick', job);
  }
  press(wn.go, () => closeWin(true)); press(wn.keep, () => closeWin(false)); press(wn.share, () => { pf('share', winText); });

  // ───────── 캐릭터 고르기와 전직 ─────────
  // job이 0이면 처음 고르기, 1과 2는 전직이에요. 전직이면 칸마다 옛 스킬에서 새 스킬로 바뀌는 것이 그대로 보여요
  let pickJob = 0, pickId = 'sword';
  const pk = { box: q('.h-pk'), t: q('.h-pkt'), tabs: qa('.h-ptab'), n: q('.h-pkn b'), say: q('.h-pkn span'), sk: qa('.h-pks li').map((e) => ({ e, o: q('.o', e), n: q('.n', e), was: q('s', e), name: q('b', e), say: q('span', e) })), d: qa('.h-pkd p:not(.k)').map((e) => ({ a: q('s', e), b: q('b', e) })), go: q('.h-pg'), late: q('.h-pl') };
  function pick(job, id) {
    const first = !pickOn, moved = first || id !== pickId; pickOn = true; pickJob = job; pickId = LINES[id] ? id : 'sword';
    const L = LINES[pickId], up = job > 0; if (first) { close(); lock = performance.now() + 350; }
    tog(D.pick, 'up', up); pk.box.style.setProperty('--pc', L.color); for (const e of pk.tabs) tog(e, 'on', e.dataset.id === pickId);
    put(pk.t, up ? `${job}차 전직` : '캐릭터 선택'); put(pk.n, jobName(pickId, job)); put(pk.say, L.say[job]);
    pk.sk.forEach((o, i) => {
      const m = skillOf(i, pickId, job); putH(o.n, skPic(m)); put(o.name, m.name); put(o.say, m.say);
      if (up) { const w = skillOf(i, S.way, S.job); putH(o.o, skPic(w)); put(o.was, w.name); }
      if (moved) anim(o.n, [{ transform: 'rotateY(90deg) scale(.8)' }, { transform: 'none' }], 300, { delay: 40 + i * 70, fill: 'backwards' });
    });
    if (up) { const a = heroStats(), b = jobStats(); [[JOB_LV, 1], [a.atk, b.atk], [a.hp, b.hp]].forEach(([x, y], i) => { put(pk.d[i].a, fmtNum(x)); put(pk.d[i].b, fmtNum(y)); }); }
    put(pk.go, `${euro(jobName(pickId, job))} ${up ? '환생' : '시작'}`);
    if (moved) anim(pk.n, [{ transform: 'translateX(-14px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 260);
    tog(D.pick, 'on', true); scrim();
    return view.portrait ? pk.box.offsetHeight / Math.max(1, view.h) : 0; // 창이 아래에서부터 덮는 몫. 인형을 그 위에 세워요
  }
  function closePick() { if (!pickOn) return; pickOn = false; tog(D.pick, 'on', false); dirty = true; }
  for (const e of pk.tabs) press(e, () => call('choose', e.dataset.id));
  press(pk.go, () => call('confirmPick')); press(pk.late, () => call('cancelPick'));

  // ───────── 제목 ─────────
  const tGo = q('.h-start b'), tWho = q('.h-start em');
  function drawTitle() {
    const old = S.at > 0 && (S.secs > 3 || S.beaten > 0 || S.masks > 0 || S.lv > 1.001); // 저장이 있고 조금이라도 했던 사람
    put(tGo, view.touch ? '터치하여 시작' : '클릭하여 시작'); put(tWho, old ? `${jobName()} Lv.${level()}` : '');
    putH(q('.h-logo .h-seal'), sealIn(S.nick));
    D.title.classList.remove('go'); void D.title.offsetWidth; D.title.classList.add('go'); // 붓 자국부터 다시 그려요
  }

  // ───────── 쪽지, 알림, 구역 이름 ─────────
  const slips = [], gearQ = []; let gearT = 0;
  for (let i = 0; i < 3; i++) { const e = make('div', 'h-slip', `${trayHTML()}<div><p></p><em></em></div>`); D.slips.appendChild(e); slips.push({ e, pic: q('.h-pic', e), a: q('p', e), b: q('em', e), on: false, left: 0 }); }
  const wide = window.matchMedia('(orientation:landscape),(min-width:901px)');
  function gear(res) {
    if (!res || !res.better) return; // 더 센 장비만 알려요
    if (cur === 'field' && !gearQ.length) showSlip(res); else if (gearQ.length < CAP) gearQ.push(res);
  }
  function showSlip(res) {
    let o = slips.find((s) => !s.on), pushed = slips.some((s) => s.on);
    if (!o) { o = slips[0]; for (const s of slips) if (s.left < o.left) o = s; } // 셋이 다 차면 가장 오래된 것부터 치워요
    o.on = true; o.left = res.g > 2 ? 4 : 2.6; tog(o.e, 'top', res.g > 2); o.e.style.setProperty('--gc', GRADE[res.g].color); o.e.style.setProperty('--gi', GRADE_INK[res.g]); q('.h-tray', o.e).style.setProperty('--gc', GRADE[res.g].color); tog(o.e, 'bye', false);
    putH(o.pic, pic(res.slot, res.t)); put(o.a, tagOf(res.g, res.name)); put(o.b, `전투력 +${fmtNum(res.up)}`);
    D.slips.appendChild(o.e); tog(o.e, 'on', true); // 새것이 맨 아래에 오고 앞의 것은 위로 밀려요
    if (pushed) anim(D.slips, [{ transform: `translateY(${o.e.offsetHeight + 6}px)` }, { transform: 'none' }], 240);
    anim(o.e, [{ transform: `translateX(${wide.matches ? 70 : -70}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], 320, { easing: 'cubic-bezier(.16,.9,.24,1)' });
  }
  const toasts = []; let toastQ = null, zoneQ = '', zoneT = 0;
  for (let i = 0; i < 2; i++) { const e = make('div', 'h-toast'); D.toasts.appendChild(e); toasts.push({ e, on: false, left: 0, s: '' }); }
  function toast(text, secs = 2.2) {
    if (!text) return;
    if (cur !== 'field') { toastQ = [text, secs]; return; } // 들판이 아니면 마지막 하나만 기억해 뒀다가 보여요
    let o = toasts.find((x) => x.on && x.s === text);
    if (o) { o.left = secs; tog(o.e, 'bye', false); return; }
    o = toasts.find((x) => !x.on) || (toasts[0].left < toasts[1].left ? toasts[0] : toasts[1]);
    o.on = true; o.left = secs; o.s = text; put(o.e, text); tog(o.e, 'bye', false);
    D.toasts.appendChild(o.e); tog(o.e, 'on', true);
    anim(o.e, [{ transform: 'translateY(-8px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 240);
  }
  function zone(name) {
    if (!name) return;
    if (cur !== 'field') { zoneQ = name; return; }
    const t = q('b', D.zone); put(t, name); zoneT = 1.8; tog(D.zone, 'on', true);
    anim(zoneInk, [{ transform: 'scaleX(.04)', opacity: 0.2 }, { transform: 'scaleX(1)', opacity: 0.92, offset: 0.17 }, { transform: 'scaleX(1)', opacity: 0.92, offset: 0.82 }, { transform: 'scaleX(1)', opacity: 0 }], 1800, { easing: 'ease-out' });
    anim(t, [{ transform: 'translateX(-12px)', opacity: 0 }, { transform: 'translateX(-12px)', opacity: 0, offset: 0.07 }, { transform: 'none', opacity: 1, offset: 0.24 }, { transform: 'none', opacity: 1, offset: 0.82 }, { transform: 'translateX(6px)', opacity: 0 }], 1800, { easing: 'ease-out' });
  }
  function fade(list, r, out) { // 시간이 다 된 쪽지와 알림을 내보내요
    for (const o of list) {
      if (!o.on) continue;
      o.left -= r; if (o.left <= 0) tog(o.e, 'bye', true);
      if (o.left <= -out) { o.on = false; tog(o.e, 'on', false); tog(o.e, 'bye', false); }
    }
  }

  // ───────── 이름표와 말풍선 ─────────
  const lim = { top: 8, hudR: 200, hudB: 110, trL: 1e4, trB: 8, bot: 0, botL: 0 }; // 이름표가 비켜 갈 자리. 화면 크기나 글자가 바뀔 때만 다시 재요
  function measure() {
    dirty = false;
    lim.top = D.tl.offsetTop; lim.hudR = D.tl.offsetWidth; lim.hudB = D.tl.offsetTop + D.tl.offsetHeight;
    lim.trL = D.tr.offsetLeft; lim.trB = D.tr.offsetTop + D.tr.offsetHeight; lim.bot = D.bot.offsetTop; lim.botL = D.bot.offsetLeft;
  }
  const plateP = [], bubP = [], _w = V(), _s = { x: 0, y: 0, behind: false };
  let plateList = null, bubN = 0;
  for (let i = 0; i < 6; i++) {
    const e = make('button', 'h-b h-plate', '<span class="h-pi h-lac"><b></b><em></em></span><i class="h-tail"></i>'); e.type = 'button'; D.live.appendChild(e);
    const o = { e, tail: q('.h-tail', e), t: q('b', e), s: q('em', e), title: '', sub: '', ok: false, on: false, d: null, w: 0, h: 0, px: NaN, py: NaN, tx: NaN };
    plateP.push(o); press(e, () => { if (o.d && o.d.tap) o.d.tap(); });
  }
  for (let i = 0; i < 8; i++) {
    const e = make('div', 'h-bub', '<span class="h-bb"></span><i class="h-tail"></i>'); D.live.appendChild(e);
    bubP.push({ e, b: q('.h-bb', e), tail: q('.h-tail', e), obj: null, off: 0, left: 0, on: false, vis: true, dim: 1, w: 0, h: 0, px: NaN, py: NaN, tx: NaN });
  }
  // 화면 자리 (x, y) 위에 올려놓아요. 화면 끝에서는 안쪽으로 밀고, 꼬리는 가리키던 곳을 그대로 가리켜요
  function place(o, x, y, dodge) {
    const half = o.w / 2, lo = half + 7, hi = view.w - half - 7, left = (hi > lo ? clamp(x, lo, hi) : view.w / 2) - half;
    let top = lim.top; if (dodge) top += Math.max(lerp(lim.hudB - lim.top + 4, 0, smooth(lim.hudR - 14, lim.hudR + 46, left)), lerp(0, lim.trB - lim.top + 4, smooth(lim.trL - 46, lim.trL + 14, left + o.w))); // 위쪽 두 귀퉁이의 글자를 부드럽게 비켜요
    let base = Math.max(y, top + o.h); if (dodge && left + o.w > lim.botL && lim.bot > 0) base = Math.max(Math.min(base, lim.bot - 5), lim.top + o.h);
    const px = Math.round(left * 2) / 2, py = Math.round((base - o.h) * 2) / 2, tx = Math.round(clamp(x - left, 14, Math.max(14, o.w - 14)));
    if (px !== o.px || py !== o.py) { o.px = px; o.py = py; o.e.style.transform = `translate3d(${px}px,${py}px,0)`; }
    if (tx !== o.tx) { o.tx = tx; o.tail.style.transform = `translateX(${tx}px)`; }
  }
  const inView = () => !_s.behind && _s.x > -30 && _s.x < view.w + 30 && _s.y > 2 && _s.y < view.h;
  function plates(list) { plateList = list; } // 자리는 update에서 잡아요(카메라가 움직인 뒤라서 떨리지 않아요)
  function layPlates() {
    const n = plateList ? Math.min(plateList.length, plateP.length) : 0;
    for (let i = 0; i < plateP.length; i++) {
      const o = plateP[i], d = i < n ? plateList[i] : null; let vis = false;
      if (d && d.p) { toScreen(d.p, ctx.cam, _s); vis = inView(); }
      if (vis !== o.on) { o.on = vis; o.e.classList.toggle('on', vis); }
      o.d = vis ? d : null; if (!vis) continue;
      if (o.title !== d.title) { o.title = d.title; o.t.textContent = d.title || ''; o.w = 0; }
      if (o.sub !== d.sub) { o.sub = d.sub; o.s.textContent = d.sub || ''; o.w = 0; }
      const ok = !!d.ok; if (o.ok !== ok) { o.ok = ok; o.e.classList.toggle('ok', ok); }
      if (!o.w) { o.w = o.e.offsetWidth; o.h = o.e.offsetHeight; }
      place(o, _s.x, _s.y - 4, true);
    }
  }
  function bubble(obj, text, secs = 1.4) {
    if (!obj || !text || cur !== 'field') return;
    if (!obj.isObject3D && !obj.isVector3) { obj = obj.head || obj.root; if (!obj) return; } // 인형째 넘겨도 머리를 찾아요
    let o = bubP.find((b) => b.on && b.obj === obj) || bubP.find((b) => !b.on);
    if (!o) { o = bubP[0]; for (const b of bubP) if (b.left < o.left) o = b; }
    if (!o.on) bubN++;
    if (obj.isVector3) _w.copy(obj); else obj.getWorldPosition(_w);
    o.on = true; o.obj = obj; o.left = secs; o.off = _w.y < 0.6 ? 1.95 : 0.42; // 발밑을 넘겨받으면 키만큼 올려요
    o.vis = true; o.dim = 1; o.e.style.visibility = ''; o.b.style.opacity = '';
    o.b.textContent = text; o.e.classList.add('on'); o.w = o.e.offsetWidth; o.h = o.e.offsetHeight; o.px = NaN;
    anim(o.b, [{ transform: 'translateY(6px) scale(.7)', opacity: 0 }, { transform: 'translateY(-1px) scale(1.05)', opacity: 1, offset: 0.6 }, { transform: 'none', opacity: 1 }], 240, { easing: 'ease-out' });
  }
  function layBubs(r) {
    if (!bubN) return;
    for (const o of bubP) {
      if (!o.on) continue;
      o.left -= r;
      if (o.left <= 0) { o.on = false; o.obj = null; bubN--; o.e.classList.remove('on'); continue; }
      if (o.obj.isVector3) _w.copy(o.obj); else o.obj.getWorldPosition(_w);
      _w.y += o.off; toScreen(_w, ctx.cam, _s);
      const vis = inView(); if (vis !== o.vis) { o.vis = vis; o.e.style.visibility = vis ? '' : 'hidden'; }
      if (!vis) continue;
      const dim = o.left < 0.18 ? Math.round((o.left / 0.18) * 10) / 10 : 1; if (dim !== o.dim) { o.dim = dim; o.b.style.opacity = dim; }
      place(o, _s.x, _s.y, false);
    }
  }
  function clearLive() { // 들판을 떠날 때 글자를 모두 치워요
    plateList = null; for (const o of plateP) { o.d = null; if (o.on) { o.on = false; o.e.classList.remove('on'); } }
    bubN = 0; for (const o of bubP) { o.on = false; o.obj = null; o.e.classList.remove('on'); }
    for (const o of [...slips, ...toasts]) { o.on = false; tog(o.e, 'on', false); tog(o.e, 'bye', false); }
    zoneT = 0; tog(D.zone, 'on', false);
  }

  // ───────── 다시 쓰기와 모드 ─────────
  let nick = null;
  function refresh() {
    if (cur !== 'field') return;
    st = heroStats();
    if (nick !== S.nick) {
      const first = nick === null; nick = S.nick; put(D.nick, nick); dirty = true; for (const e of qa('.h-hd .h-seal,.h-off .h-seal')) putH(e, sealIn(nick));
      if (!first) anim(D.nick, [{ transform: 'none', color: '#f3d48a' }, { transform: 'scale(1.3)', color: '#fff3c8', offset: 0.35 }, { transform: 'none', color: '#f3d48a' }], 900, { delay: 500 }); // 새 칭호
    }
    const jb = jobName(); if (D.jb._s !== jb) { const was = D.jb._s; put(D.jb, jb); dirty = true; if (was) anim(D.jb, GLOW, 1100, { delay: 300 }); }
    put(D.goal, S.job < JOB_MAX ? `/${JOB_LV}` : ''); tog(D.goal, 'on', capped());
    const acts = S.beaten > 0 || ALL; if (D.acts.hidden === acts) { D.acts.hidden = !acts; dirty = true; } // 첫 상대를 이기기 전에는 도전과 스킬만 보여요
    D.red.hidden = !SLOT_IDS.some(canUpGear); const n = FOUR.some(canUp) ? pts() : 0, was = +D.dotM._s || 0; put(D.dotM, n ? String(n) : ''); if (n > was) anim(D.dotM, POP, 360);
    D.redM.hidden = !higher(); // 더 높은 스테이지가 열려 있어요
    drawPower();
    tog(D.auto, 'on', S.auto); put(D.autoS, S.beaten > 0 ? `${S.auto ? '' : 'OFF | '}${stageNow().short}` : S.auto ? 'ON' : 'OFF'); if (D.auto._p !== S.auto) { D.auto._p = S.auto; D.auto.setAttribute('aria-pressed', S.auto); }
    drawMute(); drawJob(); drawNext(); drawSkills();
    if (sheet) DRAW[sheet]();
  }
  function mode(m) {
    const was = cur; cur = m; R.dataset.m = m; tog(R, 'h-low', view.low); drawMute();
    if (m !== 'end') hideEnd();
    if (m === 'title') drawTitle();
    if (m === 'field' || m === 'title') closePick();
    if (m !== 'field') { close(); closeAway(); clearLive(); return; }
    if (was === m) { refresh(); return; }
    lock = performance.now() + 420; hold = 0.55; poll = 0.25; gearT = 0.7; dirty = true; refresh();
    if (toastQ) { const a = toastQ; toastQ = null; toast(a[0], a[1]); }
    if (zoneQ) { const a = zoneQ; zoneQ = ''; zone(a); }
    if (awayQ) away(awayQ);
  }
  window.addEventListener('resize', () => { dirty = true; });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { dirty = true; for (const o of plateP) o.w = 0; }); // 글꼴이 늦게 오면 폭을 다시 재요

  function update(dt) {
    if (cur !== 'field') return;
    const r = Math.min(0.1, time.raw > 0 ? time.raw : dt || 0);
    if ((poll -= r) <= 0) { poll = 0.25; refresh(); }
    if (dirty) measure();
    roll(r); hpBar(r); coolDown(); bossHp(r);
    if (gearQ.length && (gearT -= r) <= 0) { gearT = 0.4; showSlip(gearQ.shift()); }
    fade(slips, r, 0.25); fade(toasts, r, 0.21);
    if (zoneT > 0 && (zoneT -= r) <= 0) tog(D.zone, 'on', false);
    if (ctx.cam) {
      if ((plateList && plateList.length) || bubN) ctx.cam.updateMatrixWorld(); // 카메라가 방금 옮겨 간 자리로 맞춰요. 안 그러면 한 박자 늦게 따라와요
      layPlates(); layBubs(r);
    }
  }

  mode(ctx.mode || 'title');
  return { mode, refresh, toast, gear, zone, bubble, plates, away, end, win, pick, closePick, open, closeAll, get anyOpen() { return !!sheet || awayOn || winOn || endOn; }, get blocking() { return awayOn || winOn || endOn; }, update };
}
