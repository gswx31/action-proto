// 화면이 나눠 쓰는 작은 도구: DOM 만들고 고치기, 움직임, 아이콘, 모서리 깎은 네모, 창의 머리.
// screen.js(들판 화면과 창), gear_ui.js(장비 창), pics.js(그림)가 여기서 가져가요.
import { GRADE } from './data.js';

// ───────── 작은 도구 ─────────
export const make = (tag, cls, html) => { const e = document.createElement(tag); e.className = cls; if (html) e.innerHTML = html; return e; };
export const put = (e, s) => { if (e._s !== s) { e._s = s; e.textContent = s; } };
export const putH = (e, s) => { if (e._s !== s) { e._s = s; e.innerHTML = s; } };
export const tog = (e, c, on) => { const k = `_${c}`; on = !!on; if (e[k] !== on) { e[k] = on; e.classList.toggle(c, on); } };
export const setX = (e, k) => { k = Math.round(k * 500) / 500; if (e._x !== k) { e._x = k; e.style.transform = `scaleX(${k})`; } };
export const anim = (e, frames, ms, o) => { try { return e.animate ? e.animate(frames, { duration: ms, easing: 'cubic-bezier(.2,.8,.2,1)', ...o }) : null; } catch (x) { return null; } };
export const stop = (e) => e.stopPropagation();
export const POP = [{ transform: 'none' }, { transform: 'translateY(-3px) scale(1.14)', offset: 0.35 }, { transform: 'none' }];
export const NOPE = [0, -5, 5, -3, 0].map((x) => ({ transform: `translateX(${x}px)` }));

export const GLOW = [{ transform: 'scale(1)', textShadow: '0 0 0 rgba(255,200,90,0)' }, { transform: 'scale(1.25)', color: '#ffd976', textShadow: '0 0 13px rgba(255,196,84,.8)', offset: 0.3 }, { transform: 'scale(1)', textShadow: '0 0 0 rgba(255,200,90,0)' }];

export const tagOf = (it, name) => `[${GRADE[it.g].name}] ${name}`;
export const svg = (body, box = '0 0 24 24') => `<svg viewBox="${box}" aria-hidden="true">${body}</svg>`;

export const IC = {
  snd: svg('<path d="M3.500 9.300H7.200L12.200 4.800V19.200L7.200 14.700H3.500Z" fill="currentColor"/><g fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round"><path class="on" d="M15.300 9.200Q17.300 12 15.300 14.800M18.100 6.700Q21.900 12 18.100 17.300"/><path class="off" d="M15.600 9.400L20.800 14.600M20.800 9.400L15.600 14.600"/></g>'),
  opt: svg('<circle cx="12" cy="12" r="5.600" fill="none" stroke="currentColor" stroke-width="3.200"/><path d="M12 2V5M12 19V22M2 12H5M19 12H22M4.900 4.900L7.100 7.100M16.900 16.900L19.100 19.100M4.900 19.100L7.100 16.900M16.900 7.100L19.100 4.900" stroke="currentColor" stroke-width="3.200" stroke-linecap="round"/>'),
  x: svg('<path d="M5 5L19 19M19 5L5 19" fill="none" stroke="currentColor" stroke-width="2.300" stroke-linecap="round"/>'),
  gear: svg('<path d="M21.500 2.500L20.700 7.200L11.300 16.300L7.700 12.700L16.800 3.300Z" fill="currentColor"/><path d="M4.800 11.300L12.700 19.200" fill="none" stroke="currentColor" stroke-width="2.500" stroke-linecap="round"/><path d="M8 16L3.700 20.300" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>'),
  skill: svg('<path d="M2 21Q14.500 16.500 21.500 2.500Q17 17 2 21Z" fill="currentColor"/><path d="M22 21Q9.500 16.500 2.500 2.500Q7 17 22 21Z" fill="currentColor"/><path d="M12 1.500l1.100 2.900 2.900 1.100-2.900 1.100L12 9.500l-1.100-2.900L8 5.500l2.900-1.100z" fill="currentColor"/>'),
  book: svg('<path d="M12 5.600Q7.800 2.600 1.800 3.900V19.200Q7.800 18 12 20.900Q16.200 18 22.200 19.200V3.900Q16.200 2.600 12 5.600Z" fill="currentColor"/><path d="M12 5.600V20.900" stroke="#2a1c0d" stroke-width="1.500"/><path d="M4.700 8.200Q7.500 7.800 9.500 9M4.700 11.900Q7.500 11.500 9.500 12.700M19.300 8.200Q16.500 7.800 14.500 9M19.300 11.900Q16.500 11.500 14.500 12.700" fill="none" stroke="#2a1c0d" stroke-width="1.300" stroke-linecap="round"/>'),
  shop: svg('<path d="M8 2.600H16L14.200 6.800H9.800Z" fill="currentColor"/><path d="M9.400 8H14.600Q21.300 12.300 21.300 17.300Q21.300 21.800 16.700 21.800H7.300Q2.700 21.800 2.700 17.300Q2.700 12.300 9.400 8Z" fill="currentColor"/><circle cx="12" cy="15.200" r="3.700" fill="none" stroke="#2a1c0d" stroke-width="1.500"/><path d="M10.900 14.100H13.100V16.300H10.900Z" fill="#2a1c0d"/>'),
  qi: svg('<circle cx="12" cy="6" r="2.900" fill="currentColor"/><path d="M12 9.700Q15.700 9.800 16.500 13.500L17.300 16.500Q21.300 17 22 19.100Q21.600 21.500 17 21.500H7Q2.400 21.500 2 19.100Q2.700 17 6.700 16.500L7.500 13.500Q8.300 9.800 12 9.700Z" fill="currentColor"/><path d="M9 18.300Q12 16.700 15 18.300" fill="none" stroke="#2a1c0d" stroke-width="1.300" stroke-linecap="round"/><path d="M4.500 11.500Q2.600 6.200 6.500 2.300M19.500 11.500Q21.400 6.200 17.500 2.300" fill="none" stroke="currentColor" stroke-width="1.600" stroke-linecap="round"/>'),
  lock: svg('<path d="M7.200 11V7.600A4.800 4.800 0 0 1 16.800 7.600V11" fill="none" stroke="currentColor" stroke-width="2.400"/><rect x="4.500" y="10.500" width="15" height="11" rx="1.500" fill="currentColor"/>'),
  map: svg('<circle cx="12" cy="12" r="9.400" fill="none" stroke="currentColor" stroke-width="1.900"/><path d="M12 7.200a4.800 4.800 0 1 1-4.800 4.800" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="12" r="1.900" fill="currentColor"/><path d="M12 1v3M12 20v3M1 12h3M20 12h3" stroke="currentColor" stroke-width="1.700" stroke-linecap="round"/>'),
  job: svg('<path d="M12 1.500l2.700 6 6.500.7-4.900 4.300 1.400 6.400L12 15.600l-5.700 3.300 1.400-6.400L2.800 8.200l6.500-.7z" fill="currentColor"/><path d="M6 21.500h12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'),
  up: svg('<path d="M12 3L20.500 12H15.500V20.500H8.500V12H3.500Z" fill="#c98f2e"/>'),
  lamp: svg('<path d="M12 1V4M12 19.500V23" stroke="currentColor" stroke-width="1.500" stroke-linecap="round"/><path class="lb" d="M7.600 6.300H16.400Q21.500 12 16.400 17.700H7.600Q2.500 12 7.600 6.300Z" stroke="currentColor" stroke-width="1.400"/><path class="lr" d="M12 6.300V17.700M9.200 6.300Q6.400 12 9.200 17.700M14.800 6.300Q17.600 12 14.800 17.700" fill="none" stroke-width="1.100"/><path d="M8 3.900H16V6.500H8ZM8 17.500H16V20.100H8Z" fill="currentColor"/>'),
  chi: svg('<path d="M12.600 1.800Q19.600 7.600 19.600 14.200A7.600 7.600 0 0 1 4.400 14.200Q4.400 10 8.600 6.400Q8.500 10.400 10.900 11.600Q13.800 7.400 12.600 1.800Z" fill="#c98f2e"/><path d="M12.200 12.200Q15.600 14.600 14.800 17.400A3.200 3.200 0 0 1 8.900 17.200Q8.700 14.800 12.200 12.200Z" fill="#f6dc97"/>'),
};


// ───────── 모양새에 쓰는 것 ─────────
// 모서리를 깎은 네모의 점들. c: 깎는 길이, t: 안쪽으로 들인 길이(px)
export const rim8 = (c, t) => {
  const a = (c + t * 0.414).toFixed(1), A = `${a}px`, T = `${t}px`, Z = `calc(100% - ${a}px)`, Y = `calc(100% - ${t}px)`;
  return [[A, T], [Z, T], [Y, A], [Y, Z], [Z, Y], [A, Y], [T, Z], [T, A], [A, T]].map((p) => p.join(' ')).join(',');
};
export const cut = (c) => `polygon(${rim8(c, 0)})`;
export const ring = (c, ...t) => `polygon(evenodd,${t.map((v) => rim8(c, v)).join(',')})`; // 들인 길이를 둘씩 짝지어 그 사이만 남겨요(가는 줄 테두리)
export const GOLD = 'linear-gradient(180deg,#f4d996,#d9aa52 52%,#bf8a36)';

// ───────── 옆으로 미는 줄 ─────────
// 손가락으로도 마우스 바퀴로도 밀려요. 돌려주는 함수는 고른 것을 가운데로 데려와요
export function railOf(el) {
  el.addEventListener('wheel', (e) => { if (!e.deltaY || el.scrollWidth <= el.clientWidth) return; e.preventDefault(); el.scrollLeft += e.deltaY; }, { passive: false });
  return (t, soft = true) => { const left = Math.max(0, t.offsetLeft - el.offsetLeft - (el.clientWidth - t.offsetWidth) / 2); if (soft && el.scrollTo) el.scrollTo({ left, behavior: 'smooth' }); else el.scrollLeft = left; };
}

// ───────── 누르고 있으면 되풀이하는 단추 ─────────
// fn(held)은 한 번 하는 일이에요. 거짓을 돌려주면 멈춰요. held는 누르고 있어서 저절로 되풀이된 것인지예요
export function holdOf(press, e, fn) {
  let t = 0, n = 0; const off = () => { clearTimeout(t); t = 0; };
  e.addEventListener('pointerdown', (ev) => {
    if (ev.button > 0) return; n = 0; off();
    const go = () => { n++; if (fn(true)) t = setTimeout(go, Math.max(60, 150 - n * 7)); else off(); }; t = setTimeout(go, 380);
  });
  for (const k of ['pointerup', 'pointercancel', 'pointerleave']) e.addEventListener(k, off);
  press(e, () => { off(); if (n) { n = 0; return; } fn(false); }); // 되풀이한 뒤에 손을 뗀 것은 누른 것으로 치지 않아요
}

// ───────── 창의 머리와 그림 칸 ─────────
export const headHTML = (name, mid) => `<header class="h-hd"><h2>${name}</h2><span class="h-seal"></span><span class="h-sp">${mid}</span><button class="h-b h-x" type="button" aria-label="닫기">${IC.x}</button></header>`;
export const trayHTML = (inner = '') => `<i class="h-tray"><i class="h-pic">${inner}</i></i>`;
