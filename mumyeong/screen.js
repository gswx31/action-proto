// 무명검객 화면: 들판 위의 글자와 단추, 이름표와 말풍선, 행낭과 무공 창, 제목, 쉬는 동안 창, 끝 카드.
// 3D는 건드리지 않아요. ctx.root 안에 DOM만 넣어요. 클래스와 움직임 이름은 h-로 시작하고, on이나 ok 같은 상태 이름은 h- 클래스에 붙여서만 써요.
// refresh()는 바뀐 값만 DOM에 써요. 화면 시간은 느려짐이 없는 진짜 시간(time.raw)으로 흘러요.
import { S, save, wipe, bus, view, time, toScreen, report, buzz, clamp, lerp, smooth, damp, rnd, V, fmtYears, fmtNum } from './core.js';
import { GRADE, SLOTS, SLOT_STAT, ZONES, zoneNow, gearOf, gearPower, upCost, UP_MAX, BAG_MAX, MASTERS, masterTitle, heroStats, fullName, sellOf, wearBag, sellBag } from './data.js';
import { MU, MU_IDS, KIND_NAME, TAGS, MU_MAX, cur as build, lvOf, needOf, pctOf, has, wear as wearMu, buildTag, buildName, optText } from './mu.js';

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

// 말 이음: 받침에 맞춰 조사를 붙여요
const bat = (w) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return c >= 0 && c < 11172 ? c % 28 : 0; };
const eul = (w) => w + (bat(w) ? '을' : '를');
const eun = (w) => w + (bat(w) ? '은' : '는');
const iga = (w) => w + (bat(w) ? '이' : '가');
const ro = (s) => (/[036만]$/.test(s) ? '으로' : '로'); // 숫자 뒤: 14로, 16으로, 20으로
const spanOf = (sec) => { const m = Math.max(1, Math.round(sec / 60)), h = Math.floor(m / 60), r = m % 60; return h ? (r ? `${h}시간 ${r}분` : `${h}시간`) : `${m}분`; };
const wear = (slot, it, op) => `${eul(fullName(slot, SLOTS[slot].indexOf(it), op))} ${slot === 'sword' ? '찼어요' : slot === 'robe' ? '입었어요' : it.look.hat === 'band' ? '둘렀어요' : '썼어요'}`;
const swap = (r) => (r.coin ? `${eun(r.item.name)} 은자 ${fmtNum(r.coin)}냥에 팔았어요` : `${eul(fullName(r.slot, r.i, r.op))} 행낭에 넣었어요`);
const pageSay = (r) => (r.learned ? `새 무공 ${eul(MU[r.mu].name)} 배웠어요` : r.up ? `${iga(MU[r.mu].name)} ${lvOf(r.mu)}성이 됐어요` : r.coin ? `남는 비급을 은자 ${fmtNum(r.coin)}냥에 팔았어요` : `${MU[r.mu].name} 비급 낱장 ${r.n}장`);
const fromTo = (name, a, b) => { // 공격 14에서 17로. 반올림해서 같아 보이면 소수 한 자리까지 적어요. 붉은 글씨는 늘 때만
  if (Math.abs(a - b) < 0.05) return `${name} <b>${fmtNum(a)}</b>, 지금과 같아요`;
  const same = Math.round(a) === Math.round(b), x = same ? a.toFixed(1) : fmtNum(a), y = same ? b.toFixed(1) : fmtNum(b);
  return `${name} <b>${x}</b>에서 <b${b > a ? ' class="up"' : ''}>${y}</b>${ro(y)}`;
};

// ───────── 장비와 세기 ─────────
const SLOT = ['sword', 'robe', 'hat'];
const GRADE_INK = ['#665a44', '#36702b', '#28598f', '#93600a']; // 등급 색은 어두운 바탕에 맞춘 색이라 한지 위에서는 짙게 써요
const GRADE_SAY = ['평범한 물건이에요', '쓸 만한 물건이에요', '귀한 물건이에요', '보물이에요'];
const statOf = (slot, st) => (slot === 'sword' ? st.atk : slot === 'robe' ? st.hp : st.gi * 100);
const statWith = (slot, g) => { const keep = S.gear[slot]; S.gear[slot] = g; try { return statOf(slot, heroStats()); } finally { S.gear[slot] = keep; } }; // 그 장비를 들었다고 치고 셈해요. 셈이 터져도 원래 장비로 꼭 돌려놓아요
const gearSnap = () => { const o = {}; for (const s of SLOT) o[s] = { i: S.gear[s].i, up: S.gear[s].up }; return o; };

// ───────── 그림(SVG). 색은 data.js의 look에서 가져와요 ─────────
const BOX = '0 0 64 64', DK = '#120c07', LT = '#fff4dc';
const svg = (body, box = '0 0 24 24') => `<svg viewBox="${box}" aria-hidden="true">${body}</svg>`;
const both = (d) => `${d}<g transform="matrix(-1 0 0 1 64 0)">${d}</g>`; // 왼쪽 반을 그려 오른쪽에 뒤집어 붙여요
const r2 = (v) => +v.toFixed(2);
const mix = (a, b, k) => { const p = parseInt(a.slice(1), 16), q = parseInt(b.slice(1), 16), f = (s) => Math.round(((p >> s) & 255) * (1 - k) + ((q >> s) & 255) * k); return `rgb(${f(16)},${f(8)},${f(0)})`; };

function swordPic({ look: k, g }, i) {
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
const pic = (slot, it, i) => (slot === 'sword' ? swordPic(it, i) : slot === 'robe' ? robePic(it) : hatPic(it));

// 무공 그림(40×24). 초식은 대결 카드와 같은 그림(mu.js의 icon)이고, 거기에 그림이 없는 심법과 절기는 여기서 그려요
const lineP = (d, w = 2.6) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const fillP = (d, at) => `<path d="${d}" fill="currentColor"${at ? ` transform="${at}"` : ''}/>`;
const dotP = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor"/>`;
const DROP = 'M0-7c3.2 3.9 4.6 5.8 4.6 8a4.6 4.4 0 0 1-9.2 0c0-2.2 1.4-4.1 4.6-8z';
const MU_ART = {
  tonap: lineP('M5 9H25a3.6 3.6 0 1 0-3.6-3.6M35 15H15a3.6 3.6 0 1 0 3.6 3.6'), // 들숨과 날숨
  sojucheon: lineP('M20 3.6a8.6 8.6 0 1 1-8.2 6') + dotP(11.8, 9.6, 2.3) + dotP(20, 12.2, 2.8), // 몸 안을 한 바퀴 도는 기운
  mandok: fillP(DROP, 'translate(20 8)') + fillP(DROP, 'translate(9 16.5) scale(.8)') + fillP(DROP, 'translate(31 16.5) scale(.8)'), // 쌓이는 독 방울
  siman: lineP('M4 12q16-15 32 0q-16 15-32 0z') + dotP(20, 12, 3.6), // 마음의 눈
  cheolpo: lineP('M14 3l3.5-1q2.5 3 5 0l3.5 1 8 5.5-3.5 5-4.5-2.500V22H14V11l-4.5 2.5L6 8.500zM14 16.500H26', 2.3), // 쇠로 짠 적삼
  myeong: lineP('M14.6 7a5.400 5.400 0 1 0 10.800 0a5.400 5.400 0 1 0-10.800 0zM5 16.600q7.500-3.600 15 0t15 0M12 21.600q4-2 8 0t8 0', 2.4), // 잔잔한 물에 비친 달
  yeon: fillP('M3 21.500Q22 15 37 2Q27 19 3 21.500Z') + fillP('M37 21.500Q18 15 3 2Q13 19 37 21.500Z'), // 엇갈려 이어지는 칼자국
  bal: fillP('M1 18Q24 15 39 2.500Q27 20.500 1 18Z') + fillP('M10 3l1.2 3 3 1.2-3 1.2L10 11.4 8.800 8.400l-3-1.2 3-1.2z'), // 한 칼과 반짝임
  jang: dotP(20, 12, 4.4) + lineP('M11.5 5.6a10.6 10.6 0 0 0 0 12.8M28.5 5.6a10.6 10.6 0 0 1 0 12.8') + lineP('M5.5 3.4a17 17 0 0 0 0 17.2M34.5 3.4a17 17 0 0 1 0 17.2', 2), // 퍼져 나가는 기운
};
const muPic = (id) => svg(MU[id].icon || MU_ART[id] || '', '0 0 40 24');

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
  coin: svg('<path fill="#dcae55" fill-rule="evenodd" d="M12 1.500A10.500 10.500 0 1 0 12 22.500A10.500 10.500 0 1 0 12 1.500ZM8.700 8.700H15.300V15.300H8.700Z"/><g fill="none" stroke="#8a6122" stroke-width="1.100"><circle cx="12" cy="12" r="8.700"/><path d="M8.700 8.700H15.300V15.300H8.700Z"/></g><path d="M4.900 8.400A8.200 8.200 0 0 1 9 4.400" fill="none" stroke="#fff0c6" stroke-width="1.400" stroke-linecap="round"/>'),
  snd: svg('<path d="M3.500 9.300H7.200L12.200 4.800V19.200L7.200 14.700H3.500Z" fill="currentColor"/><g fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round"><path class="on" d="M15.300 9.200Q17.300 12 15.300 14.800M18.100 6.700Q21.900 12 18.100 17.300"/><path class="off" d="M15.600 9.400L20.800 14.600M20.800 9.400L15.600 14.600"/></g>'),
  x: svg('<path d="M5 5L19 19M19 5L5 19" fill="none" stroke="currentColor" stroke-width="2.300" stroke-linecap="round"/>'),
  bag: svg('<path d="M9.600 8.200Q5.200 6.800 5.400 3Q9.600 3 12 6.600Q14.400 3 18.600 3Q18.800 6.800 14.400 8.200Q20.500 10.600 20.500 16Q20.500 21.500 12 21.500Q3.500 21.500 3.500 16Q3.500 10.600 9.600 8.200Z" fill="currentColor"/><path d="M8.800 9Q12 10.600 15.200 9M12 10V13" fill="none" stroke="#1a140e" stroke-width="1.300" stroke-linecap="round"/>'),
  sit: svg('<circle cx="12" cy="5.300" r="3.200" fill="currentColor"/><path d="M12 9.500C8.800 9.500 7.400 12 7 15.300L3.100 18.500Q3.500 21.200 7 21.200H17Q20.500 21.200 20.900 18.500L17 15.300C16.600 12 15.200 9.500 12 9.500Z" fill="currentColor"/><path d="M8.300 18.300Q12 16.200 15.700 18.300" fill="none" stroke="#1a140e" stroke-width="1.300" stroke-linecap="round"/>'),
  lamp: svg('<path d="M12 1V4M12 19.500V23" stroke="currentColor" stroke-width="1.500" stroke-linecap="round"/><path class="lb" d="M7.600 6.300H16.400Q21.500 12 16.400 17.700H7.600Q2.500 12 7.600 6.300Z" stroke="currentColor" stroke-width="1.400"/><path class="lr" d="M12 6.300V17.700M9.200 6.300Q6.400 12 9.200 17.700M14.800 6.300Q17.600 12 14.800 17.700" fill="none" stroke-width="1.100"/><path d="M8 3.900H16V6.500H8ZM8 17.500H16V20.100H8Z" fill="currentColor"/>'),
  chi: svg('<path d="M12.600 1.800Q19.600 7.600 19.600 14.200A7.600 7.600 0 0 1 4.400 14.200Q4.400 10 8.600 6.400Q8.500 10.400 10.900 11.600Q13.800 7.400 12.600 1.800Z" fill="#c98f2e"/><path d="M12.200 12.200Q15.600 14.600 14.800 17.400A3.200 3.200 0 0 1 8.900 17.200Q8.700 14.800 12.200 12.200Z" fill="#f6dc97"/>'),
  half: svg(`<g transform="rotate(-9 32 62) translate(-4 0)"><path d="M31 3.500C12.500 3.500 3.500 15 4.500 30.500C5.500 47.500 20 61 31 61.500L33.500 52L29 42L33.500 32L29 22L33 12Z" fill="#b08350" stroke="#7d5630" stroke-width="2"/><ellipse rx="6" ry="2.900" fill="#1c120b" transform="translate(18.500 26) rotate(10)"/><path d="M19 44Q24 49 30 49" fill="none" stroke="#1c120b" stroke-width="3"/></g><g transform="rotate(9 32 62) translate(4 0)"><path d="M33 3.500C51.500 3.500 60.500 15 59.500 30.500C58.500 47.500 44 61 33 61.500L36 52L31.500 42L36 32L31.500 22L35.500 12Z" fill="#9c7244" stroke="#7d5630" stroke-width="2"/><ellipse rx="6" ry="2.900" fill="#1c120b" transform="translate(46 26) rotate(-10)"/><path d="M35 49Q40 49 45 44" fill="none" stroke="#1c120b" stroke-width="3"/></g>`, '-9 -5 82 72'),
};

// 붉은 도장. 별호를 새기고, 세 글자 별호는 옛 도장처럼 끝에 '인'을 붙여 네 칸을 채워요. 별호가 없으면 '무명'
function sealIn(nick) {
  const t = /\s/.test(nick) || nick.length > 4 || nick.length < 2 ? '무명' : nick.length === 3 ? `${nick}인` : nick;
  return [...t].map((c) => `<i>${c}</i>`).join('');
}
const TILT = [[-2, 1.05], [1.6, 0.97], [-1.2, 1.06], [2, 1]]; // 붓글씨처럼 글자마다 기울기와 크기를 조금씩 달리해요
const vert = (t) => [...t].map((c, i) => `<i style="--r:${TILT[i % 4][0]}deg;--z:${TILT[i % 4][1]};--d:${i}">${c}</i>`).join('');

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
const pts = (c, t) => {
  const a = (c + t * 0.414).toFixed(1), A = `${a}px`, T = `${t}px`, Z = `calc(100% - ${a}px)`, Y = `calc(100% - ${t}px)`;
  return [[A, T], [Z, T], [Y, A], [Y, Z], [Z, Y], [A, Y], [T, Z], [T, A], [A, T]].map((p) => p.join(' ')).join(',');
};
const cut = (c) => `polygon(${pts(c, 0)})`;
const ring = (c, ...t) => `polygon(evenodd,${t.map((v) => pts(c, v)).join(',')})`; // 들인 길이를 둘씩 짝지어 그 사이만 남겨요(가는 줄 테두리)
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
.h-tl,.h-tr,.h-hunt,.h-bot,.h-live,.h-sh{opacity:0;visibility:hidden;transition:opacity .22s,transform .22s,visibility 0s .22s}
.h-tl{transform:translate3d(-24px,0,0)}.h-bot{transform:translate3d(0,26px,0)}
.h-root[data-m=field]>:is(.h-tl,.h-tr,.h-bot,.h-live,.h-sh),.h-root[data-m=title]>.h-tr{opacity:1;visibility:visible;transform:none;transition:opacity .4s .08s,transform .55s .08s cubic-bezier(.2,.8,.2,1),visibility 0s}
.h-root[data-m=field]>.h-hunt{opacity:1;visibility:visible;transition:opacity .4s .08s,transform .13s ease-out}
.h-sh{position:absolute;left:0;right:0}
.h-sh1{top:0;height:calc(var(--st) + 130px);background:linear-gradient(180deg,rgba(14,10,7,.42),rgba(14,10,7,0))}
.h-sh2{bottom:0;height:calc(var(--sb) + 210px);background:linear-gradient(0deg,rgba(14,10,7,.58),rgba(14,10,7,0))}

/* 위 왼쪽: 별호, 내공, 체력. 화면 왼쪽 끝에 꽂힌 나무패 */
.h-tl{position:absolute;z-index:3;left:0;top:calc(var(--st) + 8px);min-width:186px;padding:8px 24px 13px calc(var(--sl) + 14px);contain:layout style}
.h-tl::before,.h-tl::after{left:-20px}
.h-tl::before{clip-path:${cut(11)}}
.h-tl::after{clip-path:${ring(11, 3, 4)}}
.h-nick{display:inline-block;font:700 15px/1.3 var(--fh);color:var(--g2);white-space:nowrap;transform-origin:0 50%}
.h-lv{display:flex;align-items:baseline;gap:7px;white-space:nowrap}
.h-lv>span{font-size:15px;color:var(--dim)}
.h-lvn{display:inline-block;font-size:29px;line-height:1.2;transform-origin:0 62%;font-variant-numeric:tabular-nums}
.h-lvn em{font-size:.62em;margin-left:1px}
.h-lvn em+i{margin-left:6px}
.h-hp{position:relative;height:9px;margin-top:4px;overflow:hidden;background:rgba(0,0,0,.52);clip-path:polygon(0 0,100% 0,calc(100% - 6px) 100%,0 100%)}
.h-hp i,.h-yr i{position:absolute;inset:0;transform-origin:0 50%}
.h-hpg{background:#f0dcae;opacity:.55}
.h-hpf{background:linear-gradient(180deg,#ec8f6c,#c44d36 46%,#993322)}
.h-yr{position:relative;height:3px;margin:5px 7px 0 0;background:rgba(228,183,95,.24)}
.h-yr i{background:linear-gradient(90deg,#bb8634,#f8df9f)}

/* 오른쪽: 은자와 소리. 맨 위 오른쪽은 토스 단추 자리라 비워 둬요 */
.h-tr{position:absolute;z-index:16;right:0;top:calc(var(--st) + 60px);display:flex;gap:5px;padding-right:calc(var(--sr) + 8px);contain:layout style}
.h-purse{display:flex;align-items:center;height:48px;padding:0 15px 0 12px}
.h-root[data-m=title] .h-purse{display:none}
.h-root[data-m=title] .h-tr{right:auto;left:calc(var(--sl) + 10px);top:calc(var(--st) + 10px)}
.h-hunt{position:absolute;z-index:3;left:calc(var(--sl) + 10px);top:calc(var(--st) + 114px);height:48px;padding:0 14px;font-size:14px;color:var(--dim);white-space:nowrap}
.h-hunt b{margin-left:5px;font-size:16px;color:var(--g2)}
.h-cn{display:flex;align-items:center;gap:7px}
.h-cn i{width:21px;height:21px}
.h-cn b{font-size:20px;line-height:1.1;font-variant-numeric:tabular-nums;white-space:nowrap}
.h-mute{width:48px;height:48px;padding:12px}
.h-mute .off,.h-mute.no .on{display:none}
.h-mute.no .off{display:inline}
.h-mute.no{color:rgba(241,230,205,.55)}

/* 아래: 떠돌이, 다음 고수, 큰 단추 셋 */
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
.h-rival::after{clip-path:${ring(8, 2, 4)};background:linear-gradient(180deg,#e58667,#a83a2a)}
.h-rival .h-go{background:linear-gradient(180deg,#d2614a,#a03526);color:#fff0da}
.h-acts{display:flex;gap:6px}
.h-ab{flex:1 1 0;min-width:0;height:56px;display:flex;align-items:center;justify-content:center;gap:7px}
.h-ab b{font-size:18px;line-height:1.15;white-space:nowrap}
.h-ic{flex:none;width:24px;height:24px;color:var(--g2)}
.h-ab kbd{display:none;position:absolute;left:9px;top:7px;font:13px/1 var(--fb);opacity:.55}
.h-auto{flex:1.56 1 0}
.h-auto b{display:block;font-size:clamp(14px,4.1vw,16px)}
.h-at{text-align:left}
.h-at em{display:block;font-size:14px;line-height:1.2}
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

/* 장비를 얻었을 때의 쪽지 */
.h-slips{position:absolute;left:calc(var(--sl) + 10px);right:calc(var(--sr) + 10px);bottom:100%;padding-bottom:9px;display:flex;flex-direction:column;align-items:flex-start;gap:6px}
.h-slip{position:relative;isolation:isolate;display:none;align-items:center;gap:11px;max-width:100%;padding:7px 20px 7px 15px;color:var(--ink);filter:drop-shadow(0 3px 5px rgba(0,0,0,.42));transition:transform .24s ease-in,opacity .24s ease-in}
.h-slip.on{display:flex}
.h-slip.bye{transform:translate3d(-46px,0,0);opacity:0}
.h-slip::before{content:"";position:absolute;inset:0;z-index:-1;clip-path:${cut(7)};background:linear-gradient(90deg,var(--gc) 0 6px,rgba(42,33,25,.42) 6px 7px,rgba(42,33,25,0) 7px),var(--h-hanji,none),var(--pap)}
.h-slip .h-tray{width:50px;height:50px}
.h-slip p{font:700 17px/1.3 var(--fh)}
.h-slip em{display:block;font-size:14.5px;line-height:1.35;color:var(--ik2)}
.h-slip.sm{gap:8px;padding:7px 15px 7px 14px}
.h-slip.sm .h-tray{width:22px;height:22px}
.h-slip.sm .h-tray::before,.h-slip.sm .h-tray::after{display:none}
.h-slip.sm .h-pic{inset:0}
.h-slip.sm p{font:14.5px/1.35 var(--fb)}
.h-pc{display:grid;place-items:center;height:100%;color:#f3d48a}.h-slip.sm .h-pc{color:#93600a}.h-li>svg{color:#93600a}
.h-slip .up,.h-g .up,.h-pick .up{color:#a2361f}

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

/* 구역 이름과 알림 한 줄. 위에서부터 사냥터 단추, 알림, 구역 이름 차례로 서로 겹치지 않게 놓아요 */
.h-zone{position:absolute;z-index:4;left:50%;top:calc(var(--st) + max(26%,214px));width:320px;height:86px;margin-left:-160px;display:none}
.h-zone.on{display:block}
.h-zone canvas{position:absolute;inset:0;width:100%;height:100%;opacity:0;transform-origin:0 50%}
.h-zone b{position:absolute;inset:0;display:grid;place-items:center;opacity:0;font-size:36px;line-height:1.1;letter-spacing:.05em;white-space:nowrap;color:#f8efd9;text-shadow:0 1px 5px rgba(0,0,0,.6)}
.h-toasts{position:absolute;z-index:50;left:0;right:0;top:calc(var(--st) + 168px);display:flex;flex-direction:column;align-items:center;gap:5px}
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
.h-sp b{font-size:18px;line-height:1.1;font-variant-numeric:tabular-nums}
.h-x{flex:none;width:48px;height:48px;padding:13px;margin-right:-10px}
.h-scroll{flex:0 1 auto;min-height:0;overflow-x:hidden;overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y;margin:0 -6px;padding:0 6px calc(var(--sb) + 14px);scrollbar-width:thin;scrollbar-color:rgba(42,33,25,.3) transparent}
.h-g{display:flex;align-items:center;gap:12px;padding:8px 0;border-top:1px solid var(--ln)}
.h-g:first-child{border-top:0}
.h-gt{flex:1;min-width:0}
.h-gn{display:flex;align-items:baseline;gap:6px;white-space:nowrap}
.h-gn b{font-size:18px;line-height:1.35;color:var(--gi)}
.h-gn i{display:inline-block;font:700 17px/1 var(--fh);color:var(--seal)}
.h-gs{font-size:14.5px;line-height:1.4;color:var(--ik2)}
.h-gs b{font-size:16px;color:var(--ink);font-variant-numeric:tabular-nums}
.h-up{flex:none;width:84px;height:54px;display:grid;place-content:center;gap:3px}
.h-up b{font-size:16.5px;line-height:1.1}
.h-up span{font-size:14px;line-height:1.1;color:var(--g2);white-space:nowrap}
.h-up.no{opacity:.45}
.h-up.max::before{background:none}.h-up.max{color:var(--ik2)}.h-up.max::after{background:var(--ln)}
.h-sub{padding:9px 3px 6px;border-top:1px solid var(--ln);font:700 19px/1.2 var(--fh)}
.h-op{margin-top:1px;font-size:14.5px;line-height:1.35;color:#a2361f}
.h-op:empty{display:none}
.h-bh{display:flex;align-items:center;justify-content:space-between}
.h-all{height:48px;padding:0 13px;font-size:14px}
.h-all.no{opacity:.4}
.h-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(62px,1fr));gap:7px;padding:3px 0 10px;justify-items:center}
.h-cell.none{opacity:.45;pointer-events:none}
.h-cell .h-tray::after{clip-path:${ring(7, 2, 3.6)}}
.h-cell.on .h-tray{outline:2px solid var(--seal);outline-offset:2px}
.h-cell.up::after{content:"";position:absolute;right:-1px;top:-1px;width:17px;height:15px;background:#c8372a;clip-path:polygon(50% 0,100% 100%,0 100%)}
.h-pick{padding:10px 0 13px;border-top:1px solid var(--ln)}
.h-pb{display:flex;gap:9px;margin-top:9px}
.h-pb .h-big{height:48px;font-size:17px}
.h-none{padding:4px 0 12px;font-size:14.5px;color:var(--ik2)}
.h-tabs{flex:none;display:flex;align-items:center;gap:7px;padding:2px 0 9px}
.h-tab{width:48px;height:48px}
.h-tab b{font-size:19px}
.h-pap .h-tab:not(.on)::before{background:none}.h-tab:not(.on){color:var(--ink)}.h-tab:not(.on)::after{background:var(--ln)}
.h-bn{flex:1;min-width:0;text-align:right;white-space:nowrap}
.h-bn em{display:block;font-size:13.5px;line-height:1.2;color:var(--ik2)}
.h-bn b{display:block;font-size:20px;line-height:1.25;color:#a2361f}
.h-slots{flex:none;display:grid;grid-template-columns:repeat(4,1fr);gap:6px;padding-bottom:10px}
.h-slot{height:98px;padding:7px 2px 6px;display:flex;flex-direction:column;align-items:center;justify-content:space-between}
.h-slot em{font-size:13px;line-height:1.1;color:var(--dim)}
.h-slot .h-mi{width:38px;height:23px;color:var(--g2)}
.h-slot b{font-size:clamp(13.5px,4vw,16.5px);line-height:1.15;letter-spacing:-.4px;white-space:nowrap}
.h-slot span{font-size:13px;line-height:1.1;color:var(--g2)}
.h-slot.on::after{clip-path:${ring(8, 1, 3.6)};background:linear-gradient(180deg,#f8dea0,#e0a23a)}
.h-m{border-top:1px solid var(--ln)}
.h-mb{display:flex;align-items:flex-start;gap:11px;width:100%;padding:11px 2px 10px 0;text-align:left}
.h-mb>.h-mi{flex:none;width:44px;height:44px;padding:8px 5px;color:#f3d48a;background:radial-gradient(circle at 50% 46%,#4a3a25,#1c150f 80%);clip-path:${cut(7)}}
.h-mt{flex:1;min-width:0}
.h-mt b{font-size:18px;line-height:1.3}
.h-mt .h-lvl{margin-left:7px;font-size:14.5px;color:#a2361f}
.h-mt em{display:block;font-size:14.5px;line-height:1.4;color:var(--ik2)}
.h-mt .h-fit u{text-decoration:none;color:#a2361f}
.h-mg{display:flex;align-items:center;gap:8px;margin-top:4px;font-size:13.5px;color:var(--ik2)}
.h-mg s{position:relative;flex:1;max-width:130px;height:6px;background:rgba(42,33,25,.17);text-decoration:none}
.h-mg s i{position:absolute;inset:0;background:#b98533;transform-origin:0 50%}
.h-m.no .h-mb{opacity:.62}
.h-m .h-st{align-self:center}
.h-m.on .h-st{visibility:visible}
.h-find{width:100%;height:48px;margin:0 0 11px;font-size:15px}
.h-find.no{color:var(--ik2)}.h-find.no::before{background:none}.h-find.no::after{background:var(--ln)}
.h-mus{height:min(86%,780px)}.h-mus .h-scroll{flex:1 1 auto}
.h-st{flex:none;visibility:hidden;padding:5px 7px 4px;border:2px solid var(--seal);color:var(--seal);font:700 14px/1 var(--fh);white-space:nowrap;transform:rotate(-6deg)}
.h-cnt{display:flex;align-items:center;gap:8px;padding:10px 3px 2px;border-top:1px solid var(--ln);color:var(--ik2)}
.h-cnt i{width:27px;height:24px}
.h-spk{position:absolute;left:50%;top:50%;width:0;height:0}
.h-spk i{position:absolute;left:0;top:-1px;width:11px;height:2px;background:#e9a63c;opacity:0;transform-origin:0 50%}

/* 쉬는 동안 얻은 것. 얻은 것이 많으면 목록만 밀려 올라가요 */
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
.h-list b{font-size:18px}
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
.h-start{position:absolute;left:0;right:0;bottom:calc(var(--sb) + 10.5vh);text-align:center;text-shadow:0 1px 5px rgba(0,0,0,.75)}
.h-start em{display:block;margin-bottom:5px;font-size:17px;color:var(--g2)}
.h-start em:empty{display:none}
.h-start b{display:block;font-size:23px;line-height:1.3;color:#f8efd9}
.h-root[data-m=title] .h-start b{animation:h-breath 3.4s ease-in-out infinite}
.h-title.go canvas{animation:h-down .75s .1s cubic-bezier(.45,.1,.3,1) both}
.h-title.go .h-v i{animation:h-ltr .5s calc(.38s + var(--d)*.13s) cubic-bezier(.2,.8,.2,1) both}
.h-title.go .h-seal,.h-end.on .h-seal{animation:h-stamp .3s 1.05s cubic-bezier(.3,.7,.4,1) both}
.h-title.go .h-start{animation:h-fade .6s 1.1s both}

/* 끝 카드: 족자가 펼쳐지고 별호가 나와요 */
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
.h-end .h-list{margin:9px 0 10px;font-size:16px;color:#f1e6cd}
.h-end .h-list li{justify-content:center;min-height:0;padding:2px 0;border:0}
.h-end .h-list b{color:#fbe3a6}
.h-note{margin-bottom:16px;font-size:15px;line-height:1.45;color:var(--dim)}
.h-etx .h-big+.h-big{margin-top:9px}
.h-wipe.arm{color:#ffd9c8}
.h-wipe.arm::before{background:linear-gradient(180deg,#a83c2b,#7c2719)}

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
.h-sh2{height:150px}
.h-toasts{top:calc(var(--st) + 16px)}
.h-zone{top:calc(var(--st) + 17%)}
.h-sheet{left:auto;right:calc(var(--sr) + 14px);bottom:calc(var(--sb) + 14px);width:400px;max-width:none;max-height:calc(100% - 76px - var(--st) - var(--sb));margin:0;padding:14px 22px 6px;transform:translate3d(calc(100% + 70px),0,0)} /* 맨 위 54px는 토스 단추 자리라 창도 그 아래에서 시작해요 */
.h-mus{height:min(calc(100% - 76px - var(--st) - var(--sb)),780px)}
.h-sheet::before,.h-sheet::after{bottom:0}
.h-scroll{padding-bottom:12px}
.h-logo{right:max(15vw,130px);font-size:clamp(54px,min(11.6vh,25vw),126px)}
.h-ebox{flex-direction:row;gap:52px;padding-top:calc(var(--st) + 20px)}
.h-roll{font-size:min(13.4vh,84px)}
}
@media (max-height:480px){.h-ab{height:50px}.h-row{min-height:48px}.h-bot{gap:5px}.h-slot{height:50px}.h-slot em,.h-slot .h-mi{display:none}.h-logo{top:calc(var(--st) + 5vh)}.h-start{bottom:calc(var(--sb) + 6vh)}}
@media (hover:hover) and (pointer:fine){.h-ab kbd{display:block}.h-b:hover:not(.h-plate):not(.no){filter:brightness(1.1)}}
@media (prefers-reduced-motion:reduce){.h-root *,.h-root *::after{animation-duration:.01s!important;animation-delay:0s!important;animation-iteration-count:1!important}}
.h-low .h-go::after,.h-low .h-start b{animation:none!important}
`;

// ───────── 뼈대 ─────────
const rowHTML = (c, go) => `<button class="h-b h-row ${c} h-lac" type="button" hidden><i class="h-mk"></i><span class="h-rt"><b></b><em></em></span><i class="h-go">${go}</i></button>`;
const headHTML = (name, mid) => `<header class="h-hd"><h2>${name}</h2><span class="h-seal"></span><span class="h-sp">${mid}</span><button class="h-b h-x" type="button" aria-label="닫기">${IC.x}</button></header>`;
const trayHTML = (inner = '') => `<i class="h-tray"><i class="h-pic">${inner}</i></i>`;
const HTML = `
<div class="h-sh h-sh1"></div><div class="h-sh h-sh2"></div>
<div class="h-live"></div>
<div class="h-tl h-lac"><div class="h-nick"></div><div class="h-lv"><span>내공</span><b class="h-lvn"><i></i><em></em><i></i><em></em></b></div><div class="h-hp" role="img" aria-label="체력"><i class="h-hpg"></i><i class="h-hpf"></i></div><div class="h-yr"><i></i></div></div>
<div class="h-tr"><div class="h-purse h-lac" aria-label="은자"><span class="h-cn"><i>${IC.coin}</i><b></b></span></div><button class="h-b h-mute h-lac" type="button">${IC.snd}</button></div>
<button class="h-b h-hunt h-lac" type="button" hidden>사냥터<b></b></button>
<div class="h-bot"><div class="h-slips"></div>${rowHTML('h-rival', '겨루기')}${rowHTML('h-next', '겨루러 가기')}<div class="h-acts">
<button class="h-b h-ab h-lac" data-w="bag" type="button"><kbd>B</kbd><i class="h-ic">${IC.bag}</i><b>행낭</b><span class="h-dot"></span></button>
<button class="h-b h-ab h-lac" data-w="mu" type="button"><kbd>M</kbd><i class="h-ic">${IC.sit}</i><b>무공</b><span class="h-dot"></span></button>
<button class="h-b h-ab h-auto h-lac" type="button"><kbd>A</kbd><i class="h-ic">${IC.lamp}</i><span class="h-at"><b>알아서 다니기</b><em></em></span></button></div></div>
<div class="h-zone"><b></b></div>
<div class="h-scrim"></div>
<section class="h-sheet h-bag h-pap" role="dialog" aria-label="행낭">${headHTML('행낭', `<i>${IC.coin}</i><b></b>`)}<div class="h-scroll">
${SLOT.map((s) => `<div class="h-g" data-s="${s}">${trayHTML()}<div class="h-gt"><p class="h-gn"><b></b><i></i></p><p class="h-gs"></p><p class="h-op"></p></div><button class="h-b h-up h-lac" type="button"><b>벼리기</b><span></span></button></div>`).join('')}
<div class="h-sub h-bh"><span>주운 장비</span><button class="h-b h-all h-lac" type="button"></button></div>
<p class="h-none">졸개가 떨어뜨린 장비가 여기 모여요.</p><div class="h-grid"></div>
<div class="h-pick" hidden><p class="h-gn"><b></b></p><p class="h-gs"></p><p class="h-op"></p><div class="h-pb"><button class="h-b h-big h-gold h-lac" type="button">바꿔 차기</button><button class="h-b h-big h-lac" type="button"></button></div></div>
<p class="h-cnt"><i>${IC.half}</i><span></span></p></div></section>
<section class="h-sheet h-mus h-pap" role="dialog" aria-label="무공">${headHTML('무공', '')}
<div class="h-tabs">${['갑', '을', '병'].map((t, i) => `<button class="h-b h-tab h-lac" data-i="${i}" type="button" aria-label="${t} 검법"><b>${t}</b></button>`).join('')}<span class="h-bn"><em>내 검법</em><b></b></span></div>
<div class="h-slots">${['초식', '초식', '심법', '절기'].map((t, i) => `<button class="h-b h-slot h-lac" data-i="${i}" type="button"><em>${t}</em><i class="h-mi"></i><b></b><span></span></button>`).join('')}</div>
<div class="h-scroll">${MU_IDS.map((id) => `<div class="h-m" data-id="${id}"><button class="h-b h-mb" type="button"><i class="h-mi">${muPic(id)}</i><span class="h-mt"><b>${MU[id].name}</b><i class="h-lvl"></i><em>${MU[id].how}</em>${MU[id].field ? `<em>${MU[id].field}.</em>` : ''}<em class="h-fit"></em><span class="h-mg"><span></span><s><i></i></s></span></span><i class="h-st">쓰는 중</i></button><button class="h-b h-find h-lac" type="button" hidden></button></div>`).join('')}</div></section>
<section class="h-away h-pap" role="dialog" aria-label="쉬는 동안 얻은 것"><h2>쉬는 동안에도 걸었어요</h2><span class="h-seal"></span><p class="h-awt"></p><ul class="h-list"></ul><button class="h-b h-big h-ok h-lac" type="button">좋아요</button></section>
<div class="h-title"><div class="h-logo"><h1 class="h-v" aria-label="무명검객">${vert('무명검객')}</h1><span class="h-seal"></span></div><div class="h-start"><em></em><b></b></div></div>
<div class="h-end" role="dialog" aria-label="별호를 얻었어요"><div class="h-ebox"><div class="h-roll"><i class="h-rod"></i><div class="h-rp"><div class="h-v"></div><span class="h-seal"></span></div><i class="h-rod b"></i></div>
<div class="h-etx"><p class="h-from"></p><ul class="h-list"></ul><p class="h-note">시안은 여기까지예요.<br>더 걸으면 떠돌이 고수를 또 만나요.</p><button class="h-b h-big h-more h-gold h-lac" type="button">더 걸을래요</button><button class="h-b h-big h-wipe h-lac" type="button"><span></span></button></div></div></div>
<div class="h-toasts" role="status"></div>`;

const WIPE = ['처음부터 다시 할래요', '한 번 더 누르면 지워져요'];
const CAP = 11; // 들판에서 쪽지와 알림을 미뤄 두는 개수의 끝

export function makeUi(ctx) {
  if (!document.getElementById('h-style')) { const s = document.createElement('style'); s.id = 'h-style'; s.textContent = CSS; document.head.appendChild(s); }
  const R = make('div', 'h-root', HTML);
  R.style.setProperty('--h-hanji', `url(${hanji()})`);
  (ctx.root || document.body).appendChild(R);
  const q = (s, p = R) => p.querySelector(s), qa = (s, p = R) => [...p.querySelectorAll(s)];
  const D = {
    live: q('.h-live'), tl: q('.h-tl'), nick: q('.h-nick'), lvn: q('.h-lvn'), lv: [...q('.h-lvn').children], hpg: q('.h-hpg'), hpf: q('.h-hpf'), yr: q('.h-yr i'), yrBox: q('.h-yr'),
    tr: q('.h-tr'), cn: q('.h-cn'), coin: q('.h-cn b'), mute: q('.h-mute'), bot: q('.h-bot'), slips: q('.h-slips'), rival: q('.h-rival'), next: q('.h-next'),
    dotB: q('[data-w=bag] .h-dot'), dotM: q('[data-w=mu] .h-dot'), hunt: q('.h-hunt'), huntB: q('.h-hunt b'), auto: q('.h-auto'), autoS: q('.h-at em'), zone: q('.h-zone'), scrim: q('.h-scrim'), away: q('.h-away'), title: q('.h-title'), end: q('.h-end'), wipe: q('.h-wipe'), toasts: q('.h-toasts'),
  };
  const sheets = { bag: q('.h-bag'), mu: q('.h-mus') };
  q('.h-logo').prepend(brush(700, 230, true));
  const zoneInk = brush(640, 172); D.zone.prepend(zoneInk);

  let cur = '', sheet = null, awayOn = false, endOn = false; // 지금 모드와 열린 창
  let dirty = true, poll = 0, lock = 0; // lock: 이 시각까지는 누름을 받지 않아요
  let st = heroStats(), seen = null; // 지금 세기, 마지막으로 보여 준 장비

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

  // ───────── 위쪽: 내공, 은자, 체력 ─────────
  let lv = -1, lvM = -1, coin = -1, coinN = -1, coinL = 0, coinWas = 0, hold = 0; // 화면에 보이는 값. 진짜 값을 따라 부드럽게 올라가요
  let hp = -1, hpG = 1, hpK = 1, hpWait = 0;
  function drawLv() {
    setX(D.yr, clamp(lv - Math.floor(lv + 1e-9), 0, 1));
    const m = Math.floor(lv * 12 + 1e-6); if (m === lvM) return; lvM = m;
    const a = Math.floor(m / 12), b = m % 12, two = b > 0 || !a;
    put(D.lv[0], a ? `${a}` : ''); put(D.lv[1], a ? '년' : ''); put(D.lv[2], two ? `${b}` : ''); put(D.lv[3], two ? '달' : '');
  }
  function drawCoin() {
    const n = Math.round(coin); if (n === coinN) return; coinN = n;
    const s = fmtNum(n); put(D.coin, s); if (s.length !== coinL) { coinL = s.length; dirty = true; } // 자릿수가 바뀌면 주머니 폭도 달라져요
  }
  function yearUp() { // 한 해가 찼어요
    anim(D.lvn, [{ transform: 'scale(1)', color: '#f1e6cd', textShadow: '0 0 0 rgba(255,200,90,0)' }, { transform: 'scale(1.25)', color: '#ffd976', textShadow: '0 0 13px rgba(255,196,84,.8)', offset: 0.3 }, { transform: 'scale(1)', color: '#f1e6cd', textShadow: '0 0 0 rgba(255,200,90,0)' }], 820);
    anim(D.yrBox, [{ backgroundColor: '#f8df9f' }, { backgroundColor: 'rgba(228,183,95,.24)' }], 700);
  }
  function roll(r) {
    if (lv < 0 || S.lv < lv - 1e-6) { lv = S.lv; drawLv(); }
    if (coin < 0) { coin = coinWas = S.coin; drawCoin(); }
    if (awayOn) return; // 쉬는 동안 창을 닫은 뒤에 올라가요
    if (hold > 0) { hold -= r; return; }
    if (lv !== S.lv) {
      const y = Math.floor(lv + 1e-9);
      lv = S.lv - lv < 0.01 ? S.lv : Math.min(S.lv, Math.max(damp(lv, S.lv, 5, r), lv + r * 0.15));
      drawLv(); if (Math.floor(lv + 1e-9) > y) yearUp();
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

  // ───────── 아래쪽: 다음 고수, 떠돌이, 단추 ─────────
  const parts = (e) => ({ e, mk: q('.h-mk', e), t: q('b', e), s: q('em', e) });
  const nx = { ...parts(D.next), i: -1, ok: false }, rv = { ...parts(D.rival), who: null };
  const rivalNow = () => (ctx.field && ctx.field.rival) || null;
  function drawNext() {
    const i = S.beaten, m = MASTERS[i], ok = !!m && S.lv >= m.lv - 1e-6;
    if (i === nx.i && ok === nx.ok) return;
    const ripe = i === nx.i && ok; nx.i = i; nx.ok = ok; dirty = true;
    nx.e.hidden = !m; if (!m) return;
    putH(nx.mk, maskPic(m.fig.mask)); put(nx.t, masterTitle(m)); put(nx.s, `내공 ${m.lv}년, ${ok ? '이제 겨룰 만해요' : '아직은 벅차요'}`); tog(nx.e, 'ok', ok);
    if (ripe) anim(nx.e, [{ transform: 'none' }, { transform: 'translateY(-7px) scale(1.02)', offset: 0.4 }, { transform: 'none' }], 520); // 방금 겨룰 만해졌어요
  }
  function drawRival() {
    const w = rivalNow(); if (w === rv.who) return; rv.who = w; dirty = true;
    rv.e.hidden = !w; if (!w) return;
    putH(rv.mk, maskPic(w.fig && w.fig.mask)); put(rv.t, `떠돌이 ${masterTitle(w)}`); put(rv.s, w.prize && w.prize.pages ? `내공 ${w.lv}년, ${MU[w.prize.pages[0]].name} 비급을 지녔어요` : `내공 ${w.lv}년`);
    anim(rv.e, [{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], 380);
  }
  function go(who) {
    if (who === null || who === undefined || !ctx.field || !ctx.field.challenge) return;
    const m = typeof who === 'number' ? MASTERS[who] : who; if (!m) return;
    toast(`${eul(masterTitle(m))} 만나러 가요`, 1.7); ctx.field.challenge(who);
  }
  press(D.next, () => go(S.beaten));
  press(D.rival, () => go(rivalNow()));
  function toggleAuto() { S.auto = !S.auto; save(); refresh(); toast(S.auto ? '이제 알아서 다녀요' : '이제 누르는 데로만 가요', 1.6); }
  press(D.auto, toggleAuto);
  function drawMute() { tog(D.mute, 'no', S.mute); const l = S.mute ? '소리 켜기' : '소리 끄기'; if (D.mute._l !== l) { D.mute._l = l; D.mute.setAttribute('aria-label', l); } }
  press(D.mute, () => { S.mute = !S.mute; if (ctx.snd && ctx.snd.setMute) ctx.snd.setMute(S.mute); save(); drawMute(); play('tap'); }, true);
  for (const e of qa('.h-ab[data-w]')) press(e, () => open(e.dataset.w));

  // ───────── 행낭 ─────────
  const purse2 = q('.h-sp b', sheets.bag), masksT = q('.h-cnt span'), gr = {};
  const spk = make('i', 'h-spk', '<i></i>'.repeat(8)); // 벼릴 때 튀는 불티. 칸을 옮겨 다니며 써요
  for (const slot of SLOT) {
    const e = q(`.h-g[data-s=${slot}]`), o = { e, i: -1, tray: q('.h-tray', e), pic: q('.h-pic', e), name: q('.h-gn b', e), up: q('.h-gn i', e), stat: q('.h-gs', e), op: q('.h-op', e), btn: q('.h-up', e), cost: q('.h-up span', e) };
    gr[slot] = o; press(o.btn, () => forge(slot));
  }
  // 주운 장비 열두 칸. 누르면 아래에 자세히 보이고, 거기서 바꿔 차거나 팔아요
  const cells = [], grid = q('.h-grid'), allB = q('.h-all'), noneT = q('.h-none'), pk = { e: q('.h-pick'), name: q('.h-pick b'), stat: q('.h-pick .h-gs'), op: q('.h-pick .h-op'), wear: qa('.h-pick .h-big')[0], sell: qa('.h-pick .h-big')[1] }; let picked = -1, bagSig = null;
  for (let k = 0; k < BAG_MAX; k++) { const e = make('button', 'h-b h-cell', trayHTML()); e.type = 'button'; grid.appendChild(e); cells.push({ e, tray: q('.h-tray', e), pic: q('.h-pic', e) }); press(e, () => { picked = picked === k ? -1 : k; drawBag(); if (picked < 0) return; lock = performance.now() + 280; pk.e.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }); } // 창이 자라며 칸이 밀리니, 두 번 톡톡 눌러도 팔리지 않게 잠깐 쉬어요
  const itemOf = (it) => SLOTS[it.slot][it.i], stronger = (it) => gearPower(it.slot, it.i) > gearPower(it.slot);
  const spare = () => S.bag.filter((it) => !stronger(it)); // 지금 찬 것보다 약한 것
  function drawGrid() {
    const sig = S.bag.map((it) => it.slot + it.i + (it.op ? it.op.k + it.op.v : '')).join();
    if (sig !== bagSig) { bagSig = sig; cells.forEach((c, k) => { const it = S.bag[k]; tog(c.e, 'none', !it); c.pic.innerHTML = it ? pic(it.slot, itemOf(it), it.i) : ''; c.tray.style.setProperty('--gc', it ? GRADE[itemOf(it).g].color : 'rgba(42,33,25,.4)'); }); }
    if (picked >= S.bag.length) picked = -1;
    cells.forEach((c, k) => { tog(c.e, 'up', !!S.bag[k] && stronger(S.bag[k])); tog(c.e, 'on', k === picked); });
    noneT.hidden = S.bag.length > 0; grid.hidden = !S.bag.length;
    const sp = spare(); allB.hidden = !S.bag.length; tog(allB, 'no', !sp.length); put(allB, sp.length ? `약한 것 다 팔기 ${fmtNum(sp.reduce((n, it) => n + sellOf(it), 0))}냥` : '약한 것 다 팔기');
    const it = S.bag[picked]; pk.e.hidden = !it; if (!it) return;
    const t = itemOf(it); put(pk.name, fullName(it.slot, it.i, it.op)); pk.e.style.setProperty('--gi', GRADE_INK[t.g]); put(pk.op, optText(it.op));
    putH(pk.stat, fromTo(SLOT_STAT[it.slot], statOf(it.slot, st), statWith(it.slot, { i: it.i, up: S.gear[it.slot].up }))); put(pk.wear, it.slot === 'sword' ? '바꿔 차기' : it.slot === 'robe' ? '갈아입기' : '바꿔 쓰기'); put(pk.sell, `팔기 ${fmtNum(sellOf(it))}냥`);
  }
  press(pk.wear, () => { const it = wearBag(picked); if (!it) return; picked = -1; mark(it.slot); save(); play('gear'); if (ctx.dressHero) ctx.dressHero(); refresh(); anim(gr[it.slot].tray, POP, 320); });
  press(pk.sell, () => { const c = sellBag(picked); if (!c) return; picked = -1; save(); play('coins'); refresh(); });
  press(allB, () => { const sp = spare(); if (!sp.length) { toast('지금 찬 것보다 약한 게 없어요', 1.6); return; } let c = 0; for (const it of sp) c += sellBag(S.bag.indexOf(it)); picked = -1; save(); play('coins'); toast(`은자 ${fmtNum(c)}냥에 팔았어요`, 1.6); refresh(); });
  function drawBag() {
    put(purse2, fmtNum(S.coin));
    for (const slot of SLOT) {
      const o = gr[slot], g = S.gear[slot], it = gearOf(slot), max = g.up >= UP_MAX, now = statOf(slot, st);
      if (o.i !== g.i) { const first = o.i < 0; o.i = g.i; o.pic.innerHTML = pic(slot, it, g.i); o.tray.style.setProperty('--gc', GRADE[it.g].color); o.e.style.setProperty('--gi', GRADE_INK[it.g]); if (!first) anim(o.tray, POP, 320); }
      put(o.name, fullName(slot, g.i, g.op)); put(o.op, optText(g.op)); put(o.up, g.up ? `+${g.up}` : '');
      putH(o.stat, max ? `${SLOT_STAT[slot]} <b>${fmtNum(now)}</b>` : fromTo(SLOT_STAT[slot], now, statWith(slot, { i: g.i, up: g.up + 1 })));
      const cost = max ? 0 : upCost(slot);
      put(o.cost, max ? '다 했어요' : `${fmtNum(cost)}냥`); tog(o.btn, 'no', !max && S.coin < cost); tog(o.btn, 'max', max);
    }
    drawGrid();
    put(masksT, `쪼갠 가면이 ${fmtNum(S.masks)}개예요`);
  }
  function spark(tray) {
    tray.appendChild(spk);
    for (const s of spk.children) { const a = Math.round(rnd(360)), d = Math.round(rnd(28, 48)); anim(s, [{ transform: `rotate(${a}deg) translateX(9px)`, opacity: 1 }, { transform: `rotate(${a}deg) translateX(${d}px) scaleX(.2)`, opacity: 0 }], rnd(260, 480), { easing: 'cubic-bezier(.1,.7,.3,1)' }); }
  }
  function forge(slot) {
    const g = S.gear[slot], o = gr[slot];
    if (g.up >= UP_MAX) { toast('더는 벼릴 수 없어요', 1.6); return; }
    const cost = upCost(slot);
    if (S.coin < cost) { anim(o.btn, NOPE, 260); toast(`은자가 ${fmtNum(cost - S.coin)}냥 모자라요`, 1.8); return; }
    S.coin -= cost; g.up++; save(); mark(slot);
    play('gear'); play('clang', { gain: 0.3, rate: 0.82, delay: 0.03 }); // 모루에 망치가 닿는 소리
    if (ctx.dressHero) ctx.dressHero();
    refresh(); spark(o.tray); anim(o.pic, POP, 300); anim(o.up, [{ transform: 'scale(1.7)' }, { transform: 'none' }], 320); anim(o.stat, [{ transform: 'translateX(5px)', opacity: 0.3 }, { transform: 'none', opacity: 1 }], 260);
  }

  // ───────── 무공: 네 칸에 골라 끼우기 ─────────
  const KIND4 = ['cho', 'cho', 'sim', 'jeol'], tabs = qa('.h-tab'), bn = q('.h-bn b'), slotE = qa('.h-slot').map((e) => ({ e, ic: q('.h-mi', e), n: q('b', e), l: q('span', e), id: '' })); let at4 = 0;
  const idAt = (i) => { const b = build(); return i < 2 ? b.cho[i] : i === 2 ? b.sim : b.jeol; };
  const rows = MU_IDS.map((id) => { const e = q(`.h-m[data-id=${id}]`), o = { id, e, lv: q('.h-lvl', e), fit: q('.h-fit', e), gt: q('.h-mg span', e), bar: q('.h-mg s i', e), box: q('.h-mg s', e), find: q('.h-find', e), stamp: q('.h-st', e) }; press(q('.h-mb', e), () => pickMu(o)); press(o.find, () => hunt(MU[id].zone, id)); return o; });
  tabs.forEach((e, i) => press(e, () => { S.si = i; save(); play('page', { gain: 0.5 }); refresh(); }));
  slotE.forEach((o, i) => press(o.e, () => { at4 = i; q('.h-scroll', sheets.mu).scrollTop = 0; drawMu(); }));
  function drawMu() {
    tabs.forEach((e, i) => tog(e, 'on', i === S.si)); put(bn, buildName());
    slotE.forEach((o, i) => { const id = idAt(i); if (o.id !== id) { const first = !o.id; o.id = id; o.ic.innerHTML = muPic(id); put(o.n, MU[id].name); if (!first) anim(o.e, POP, 300); } put(o.l, `${lvOf(id)}성`); tog(o.e, 'on', i === at4); });
    for (const o of rows) {
      const m = MU[o.id], l = lvOf(o.id), show = m.kind === KIND4[at4]; if (o.e.hidden === show) o.e.hidden = !show; if (!show) continue;
      const p = S.mu[o.id] ? S.mu[o.id].p : 0, need = needOf(o.id), max = l >= MU_MAX;
      put(o.lv, l ? `${l}성${l > 1 ? `, 세기 ${pctOf(o.id)}%` : ''}` : '아직 못 배웠어요'); tog(o.e, 'no', !l); tog(o.e, 'on', has(o.id));
      putH(o.fit, m.fit ? `잘 맞는 무공: ${m.fit.map((f) => (has(f) ? `<u>${MU[f].name}</u>` : MU[f].name)).join(', ')}` : '');
      put(o.gt, max ? '다 익혔어요' : `비급 낱장 ${p}/${need}`); o.box.hidden = max; setX(o.bar, clamp(p / need, 0, 1));
      const open = m.zone <= zoneNow() && S.beaten > 0; o.find.hidden = max; tog(o.find, 'no', !open);
      put(o.find, !open ? `${ZONES[m.zone].name} 졸개가 지니고 있어요` : S.hunt === m.zone ? `${ZONES[m.zone].name}에서 찾는 중이에요` : `${ZONES[m.zone].name}에서 찾기`);
    }
  }
  function pickMu(o) {
    if (!lvOf(o.id)) { anim(o.e, NOPE, 260); toast('비급 낱장을 모으면 배워요', 1.6); return; }
    if (idAt(at4) === o.id) return;
    wearMu(o.id, at4 === 1 ? 1 : 0); save(); refresh(); play('gear', { gain: 0.5 });
    anim(o.stamp, [{ transform: 'rotate(-15deg) scale(1.8)', opacity: 0 }, { transform: 'rotate(-6deg) scale(.94)', opacity: 1, offset: 0.7 }, { transform: 'rotate(-6deg)', opacity: 1 }], 260);
  }
  // 사냥터 고르기. -1이면 알아서 골라요
  const dropsOf = (z) => MU_IDS.filter((id) => MU[id].zone === z && lvOf(id) < MU_MAX).slice(0, 3).map((id) => MU[id].name).join(', ');
  function hunt(z, id) {
    if (z >= 0 && (z > zoneNow() || S.beaten < 1)) { toast('아직 못 가는 곳이에요', 1.6); return; }
    S.hunt = z; S.auto = true; save(); if (id) close(); refresh();
    const drops = z < 0 || id ? '' : dropsOf(z); // 그 구역 무공을 다 익혔으면 빈 글이에요
    toast(z < 0 ? '사냥터를 알아서 골라요' : id ? `${eul(MU[id].name)} 찾으러 가요` : drops ? `${ZONES[z].name}: ${drops} 비급이 나와요` : `${ZONES[z].name}에서 사냥해요`, 2.2);
  }
  press(D.hunt, () => hunt(S.hunt >= zoneNow() ? -1 : S.hunt + 1));

  // ───────── 창 열고 닫기 ─────────
  function open(name) {
    if (cur !== 'field' || awayOn || endOn) return;
    if (sheet === name) { close(); return; }
    if (sheet) tog(sheets[sheet], 'on', false);
    sheet = name; st = heroStats(); S.news[name] = 0; if (name === 'bag') { picked = -1; drawBag(); } else drawMu();
    q('.h-scroll', sheets[name]).scrollTop = 0; tog(sheets[name], 'on', true); tog(D.scrim, 'on', true); play('page', { delay: 0.03 });
  }
  function close() { if (!sheet) return; tog(sheets[sheet], 'on', false); sheet = null; tog(D.scrim, 'on', awayOn); }
  function closeAway() { if (!awayOn) return; awayOn = false; tog(D.away, 'on', false); tog(D.scrim, 'on', !!sheet); hold = 0.25; }
  function hideEnd() { if (!endOn) return; endOn = false; tog(D.end, 'on', false); disarm(); }
  function closeAll() { close(); closeAway(); if (endOn) moreWalk(); } // 안드로이드 뒤로 가기도 여기로 와요. 끝 카드를 닫는 것은 '더 걸을래요'와 같아서 endClose도 알려요
  press(D.scrim, () => { if (awayOn) closeAway(); else close(); });
  for (const e of qa('.h-x')) press(e, close);
  press(q('.h-ok'), closeAway);
  window.addEventListener('keydown', (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Escape') { if (sheet) close(); else if (awayOn) closeAway(); else if (endOn) moreWalk(); return; }
    if (cur !== 'field' || awayOn || endOn) return;
    const w = e.code === 'KeyB' ? 'bag' : e.code === 'KeyM' ? 'mu' : e.code === 'KeyA' ? 'auto' : '';
    if (!w) return;
    play('tap'); if (w === 'auto') toggleAuto(); else open(w);
  });

  // ───────── 쉬는 동안 얻은 것 ─────────
  let awayQ = null;
  const li = (icon, text, c = '') => `<li><i class="h-li ${c}">${icon}</i><span>${text}</span></li>`;
  function away(res) {
    if (!res) return;
    if (cur !== 'field') { awayQ = res; return; } // 들판이 나오면 그때 보여요
    close(); awayQ = null; seen = gearSnap();
    const drops = res.drops || [], extra = drops.reduce((s, d) => s + (d.coin || 0), 0), L = [];
    L.push(li(IC.chi, res.years * 12 >= 1 ? `내공이 <b>${fmtYears(res.years)}</b> 늘었어요` : '내공이 조금 늘었어요'));
    if (res.coin > 0) L.push(li(IC.coin, `은자를 <b>${fmtNum(res.coin)}냥</b> 모았어요`));
    if (res.masks > 0) L.push(li(IC.half, `가면을 <b>${fmtNum(res.masks)}개</b> 쪼갰어요`));
    for (const g of res.pages || []) L.push(li(muPic(g.mu), g.learned ? `새 무공 <b>${eul(MU[g.mu].name)}</b> 배웠어요` : `${MU[g.mu].name} 비급 낱장을 <b>${g.n}장</b> 주웠어요`));
    for (const d of drops) L.push(li(trayHTML(pic(d.slot, d.item, d.i)), d.better ? wear(d.slot, d.item, d.op) : swap(d)));
    putH(q('.h-list', D.away), L.join(''));
    drops.forEach((d, i) => { const t = qa('.h-tray', D.away)[i]; if (t) t.style.setProperty('--gc', GRADE[d.item.g].color); });
    put(q('.h-awt'), res.hours >= 12 ? '열두 시간이 넘어서 열두 시간만큼 모았어요' : `${spanOf(res.hours * 3600)} 동안 이만큼 모았어요`);
    lv = Math.max(0, S.lv - (res.years || 0)); coin = coinWas = Math.max(0, S.coin - (res.coin || 0) - extra); drawLv(); drawCoin(); // 창을 닫으면 위쪽 숫자가 여기서부터 올라가요
    awayOn = true; tog(D.away, 'on', true); tog(D.scrim, 'on', true); lock = performance.now() + 350; play('page');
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
    put(q('.h-from'), `${iga(masterTitle(last))} 붙여 준 별호예요`);
    putH(q('.h-list', D.end), `<li><span><b>${spanOf(d.secs)}</b> 동안 걸었어요</span></li><li><span>가면을 <b>${fmtNum(d.masks)}개</b> 쪼갰어요</span></li><li><span>대결에서 <b>${fmtNum(d.duels)}번</b> 이${d.lost > 0 ? `기고 ${fmtNum(d.lost)}번 졌어요` : '겼어요'}</span></li>`);
    endOn = true; D.end.scrollTop = 0; tog(D.end, 'on', true); lock = performance.now() + 900; // 대결에서 톡톡 치던 손가락이 단추를 누르지 않게
    play('page'); play('block', { gain: 0.45, rate: 0.7, delay: 1.42 }); // 도장 찍는 소리
  }

  // ───────── 제목 ─────────
  const tGo = q('.h-start b'), tWho = q('.h-start em');
  function drawTitle() {
    const old = S.at > 0 && (S.secs > 3 || S.beaten > 0 || S.masks > 0 || S.lv > 1.001); // 저장이 있고 조금이라도 걸었던 사람
    put(tGo, old ? '이어서 걸어요' : '눌러서 시작해요'); put(tWho, old ? `${S.nick}, 내공 ${fmtYears(S.lv)}` : '');
    putH(q('.h-logo .h-seal'), sealIn(S.nick));
    D.title.classList.remove('go'); void D.title.offsetWidth; D.title.classList.add('go'); // 붓 자국부터 다시 그려요
  }

  // ───────── 쪽지, 알림, 구역 이름 ─────────
  const slips = [], gearQ = []; let gearT = 0;
  for (let i = 0; i < 3; i++) { const e = make('div', 'h-slip', `${trayHTML()}<div><p></p><em></em></div>`); D.slips.appendChild(e); slips.push({ e, pic: q('.h-pic', e), a: q('p', e), b: q('em', e), on: false, left: 0 }); }
  const wide = window.matchMedia('(orientation:landscape),(min-width:901px)');
  function mark(slot) { if (seen) { seen[slot].i = S.gear[slot].i; seen[slot].up = S.gear[slot].up; } }
  function gear(res) {
    if (!res || (!res.item && !res.mu)) return;
    if (cur === 'field' && !gearQ.length) showSlip(res); else if (gearQ.length < CAP) gearQ.push(res);
  }
  function showSlip(res) {
    const { slot, item, i } = res, better = res.mu ? res.learned || res.up > 0 : res.better, color = res.mu ? '#d9a94e' : GRADE[item.g].color;
    let o = slips.find((s) => !s.on), pushed = slips.some((s) => s.on);
    if (!o) { o = slips[0]; for (const s of slips) if (s.left < o.left) o = s; } // 셋이 다 차면 가장 오래된 것부터 치워요
    o.on = true; o.left = better ? 2.6 : 2; o.e.style.setProperty('--gc', color); q('.h-tray', o.e).style.setProperty('--gc', color);
    tog(o.e, 'sm', !better); tog(o.e, 'bye', false);
    if (res.mu) { putH(o.pic, `<i class="h-pc">${muPic(res.mu)}</i>`); put(o.a, pageSay(res)); putH(o.b, res.learned ? '무공 창에서 끼워 봐요' : res.up ? `세기가 ${pctOf(res.mu)}%가 됐어요` : ''); } else if (better) {
      const now = statOf(slot, heroStats()), was = seen ? statWith(slot, seen[slot]) : now;
      putH(o.pic, pic(slot, item, i)); put(o.a, wear(slot, item, res.op)); putH(o.b, res.op ? optText(res.op) : now > was + 0.05 ? fromTo(SLOT_STAT[slot], was, now) : GRADE_SAY[item.g]);
      mark(slot);
    } else { putH(o.pic, res.coin ? IC.coin : pic(slot, item, i)); put(o.a, swap(res)); putH(o.b, ''); }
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
    dirty = false; const low = D.hunt.hidden ? D.tl : D.hunt; // 왼쪽 위 글자 가운데 맨 아래 것
    lim.top = D.tl.offsetTop; lim.hudR = D.tl.offsetWidth; lim.hudB = low.offsetTop + low.offsetHeight;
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
  function clearLive() { // 대결로 갈 때 들판의 글자를 모두 치워요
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
      const first = nick === null; nick = S.nick; put(D.nick, nick); dirty = true; for (const e of qa('.h-hd .h-seal,.h-away .h-seal')) putH(e, sealIn(nick));
      if (!first) anim(D.nick, [{ transform: 'none', color: '#f3d48a' }, { transform: 'scale(1.3)', color: '#fff3c8', offset: 0.35 }, { transform: 'none', color: '#f3d48a' }], 900, { delay: 500 }); // 새 별호
    }
    if (sheet) S.news[sheet] = 0; // 창을 열어 둔 동안 들어온 것은 이미 본 것이에요
    put(D.dotB, S.news.bag ? '새' : ''); put(D.dotM, S.news.mu ? '새' : '');
    D.hunt.hidden = S.beaten < 2; put(D.huntB, S.hunt < 0 ? '알아서' : ZONES[Math.min(S.hunt, 2)].name);
    tog(D.auto, 'on', S.auto); put(D.autoS, S.auto ? '켬' : '끔'); if (D.auto._p !== S.auto) { D.auto._p = S.auto; D.auto.setAttribute('aria-pressed', S.auto); }
    drawMute(); drawNext(); drawRival();
    if (sheet === 'bag') drawBag(); else if (sheet === 'mu') drawMu();
  }
  function mode(m) {
    const was = cur; cur = m; R.dataset.m = m; tog(R, 'h-low', view.low); drawMute();
    if (m !== 'end') hideEnd();
    if (m === 'title') drawTitle();
    if (m !== 'field') { close(); closeAway(); clearLive(); return; }
    if (was === m) { refresh(); return; }
    if (!seen) seen = gearSnap();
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
    if ((poll -= r) <= 0) { poll = 0.25; refresh(); } else if (rivalNow() !== rv.who) drawRival();
    if (dirty) measure();
    roll(r); hpBar(r);
    if (gearQ.length && (gearT -= r) <= 0) { gearT = 0.4; showSlip(gearQ.shift()); }
    fade(slips, r, 0.25); fade(toasts, r, 0.21);
    if (zoneT > 0 && (zoneT -= r) <= 0) tog(D.zone, 'on', false);
    if (ctx.cam) {
      if ((plateList && plateList.length) || bubN) ctx.cam.updateMatrixWorld(); // 카메라가 방금 옮겨 간 자리로 맞춰요. 안 그러면 한 박자 늦게 따라와요
      layPlates(); layBubs(r);
    }
  }

  mode(ctx.mode || 'title');
  return { mode, refresh, toast, gear, zone, bubble, plates, away, end, closeAll, get anyOpen() { return !!sheet || awayOn || endOn; }, update };
}
