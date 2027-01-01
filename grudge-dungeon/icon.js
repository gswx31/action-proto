/* 마왕성 정복기 시안: 장비 그림. 가방과 목록(svg), 던전 바닥(canvas)이 같은 그림을 쓴다.
 * 32칸 네모 안에 그린다. 무기는 오른쪽을 보게 눕혀 그리고, 내보낼 때 비스듬히 세운다.
 * 조각마다 [색, 길]. 색 m 은 등급 색이 들어갈 자리다. */
'use strict';
const TONE = { l: 'rgba(255,255,255,.42)', d: 'rgba(0,0,0,.36)', w: '#8d6840', g: '#d9b45a', r: '#c23a2c' };
const ICONS = {
  sword: [['w', 'M2 14.3h7v3.4H2z'], ['g', 'M1.6 13.6a2.4 2.4 0 1 0 .01 0zM8.4 9.2h3v13.6h-3z'], ['m', 'M11.4 13.2H27l5 2.8-5 2.8H11.4z'], ['l', 'M11.4 13.2H27l5 2.8H11.4z']],
  dagger: [['w', 'M4.5 14.2h7.4v3.6H4.5z'], ['g', 'M3.8 13.7a2.3 2.3 0 1 0 .01 0zM11 10.6h2.7v10.8H11z'], ['m', 'M13.7 12.7Q22 11.6 28.6 16 22 20 13.7 19.3z'], ['l', 'M13.7 12.7Q22 11.6 28.6 16H13.7z']],
  axe: [['w', 'M0 14.7h29.5v2.6H0z'], ['g', 'M18.6 13.6h9v4.8h-9z'], ['m', 'M19.4 14.2Q19 8 14.8 4.2 23 .8 31.4 4.6 27 8.6 26.8 14.2zM19.4 17.8Q19 24 14.8 27.8 23 31.2 31.4 27.4 27 23.4 26.8 17.8z'], ['l', 'M14.8 4.2Q23 .8 31.4 4.6L29.8 6.3Q23 3.2 16.6 6z']],
  mace: [['w', 'M0 14.6h18v2.8H0z'], ['g', 'M15.4 13.2h3.2v5.6h-3.2z'], ['m', 'M25 5.2l2 4.1 4.3-1.4-1.4 4.3L34 16l-4.1 1.9 1.4 4.3-4.3-1.4-2 4.1-2-4.1-4.3 1.4 1.4-4.3L16.6 16l3.5-3.8-1.4-4.3L23 9.3z'], ['l', 'M25 11.2a4.8 4.8 0 0 1 4.6 3.4 7 7 0 0 0-8.6 1.9A4.8 4.8 0 0 1 25 11.2z']],
  spear: [['w', 'M-2 14.9h25v2.2H-2z'], ['r', 'M19 13.1h3.4v5.8H19z'], ['m', 'M21.6 16l3-4.6L34.6 16l-10 4.6z'], ['l', 'M21.6 16l3-4.6L34.6 16z']],
  scythe: [['w', 'M0 18.9l27.6-4.6.4 2.5L.4 21.4z'], ['g', 'M23.6 13.4l4.6-.8.8 4.9-4.6.8z'], ['m', 'M28.4 13.6Q28 2.4 9.4 3.4 21.6 6 23.6 14.4z'], ['l', 'M28.4 13.6Q28 2.4 9.4 3.4 25 4.4 26.4 13.9z']],
  bow: [['m', 'M17.6 1.2Q33 16 17.6 30.8L16 29.2Q27.6 16 16 2.8z'], ['l', 'M16.3 2.2h.9v27.6h-.9z'], ['w', 'M3 15.2h25v1.6H3z'], ['g', 'M26.6 12.6L34 16l-7.4 3.4zM1.4 13.4h4.4L7.4 16l-1.6 2.6H1.4L3 16z']],
  staff: [['w', 'M-1 14.7h21v2.6H-1z'], ['g', 'M18.4 16Q18 8 28 7.2 22.4 11 22.4 16T28 24.8Q18 24 18.4 16z'], ['m', 'M27.4 11.2a4.8 4.8 0 1 0 .01 0z'], ['l', 'M26.4 12.6a2 2 0 1 0 .01 0z']],
  a: [['m', 'M9.4 3.4l3.4 2.4Q16 7.6 19.2 5.8l3.4-2.4L30 7.2l-2.6 8.2-3.2-1.2L25 28Q16 31.4 7 28l.8-13.8-3.2 1.2L2 7.2z'], ['l', 'M9.4 3.4l3.4 2.4-2 5.4-8-1.4L2 7.2zM22.6 3.4l-3.4 2.4 2 5.4 8-1.4.8-2.6z'], ['d', 'M15.3 7.4h1.4v22h-1.4zM8 17.4q8 4 16 0l.1 1.7q-8.1 4-16.2 0zM7.5 23.2q8.5 3.8 17 0l.1 1.7q-8.6 3.8-17.2 0z']],
  h: [['r', 'M13.6 1.6Q16-.6 18.4 1.6L18 8h-4z'], ['m', 'M4.6 27.2V15.4Q4.6 3.8 16 3.8t11.4 11.6v11.8L20.6 30V19.6h-9.2V30z'], ['l', 'M14.7 3.9h2.6v10.6h-2.6zM4.6 15.4Q4.6 3.8 13 4 7.6 7 7.6 15.4z'], ['d', 'M7.6 14.4h16.8l-1 5.2h-2.8v-.8h-9.2v.8H8.6z']],
  g: [['m', 'M9 5.4q1.7-1.8 3.2 0v6.8h.9V3.8q1.7-1.8 3.3 0v8.4h.9V4.6q1.7-1.7 3.2.1v8.1h.8V7.4q1.6-1.5 2.9.1V17q-.4 3.4-2.4 5.2L23 29.8H9.4l.8-7.4Q5.4 19 3.4 13.4q1.6-2.2 3.8.1L9 16z'], ['d', 'M9.9 21.6h12.2l.4 2.5H9.6z'], ['l', 'M9 9.4h3.2v1.4H9zM13.1 8.4h3.3v1.4h-3.3zM17.3 8.9h3.2v1.4h-3.2zM21.3 10.6h2.9V12h-2.9z']],
  r: [['g', 'M16 11.4a9.3 9.3 0 1 0 .01 0zM16 14.8a5.9 5.9 0 1 1-.01 0z'], ['m', 'M10.8 6.2L13.6 2h4.8l2.8 4.2L16 13.4z'], ['l', 'M10.8 6.2L13.6 2H16v4.2z']],
};
const LEAN = new Set(['sword', 'dagger', 'axe', 'mace', 'spear', 'scythe', 'bow', 'staff']);
const PULL = { axe: 3.4, mace: 4, staff: 3.4, spear: 1.5 }; // 머리가 큰 무기는 조금 당겨 그린다
const iconKey = (it) => (it.s === 'w' ? it.t || 'sword' : it.s);
function icon(it) { const k = iconKey(it), p = ICONS[k].map(([t, d]) => `<path fill="${TONE[t] || 'currentColor'}" fill-rule="evenodd" d="${d}"/>`).join(''); return `<svg class="ic" viewBox="0 0 32 32" aria-hidden="true">${LEAN.has(k) ? `<g transform="translate(16 16)rotate(-45)scale(1.14)translate(${-16 - (PULL[k] || 0)} -16)">${p}</g>` : p}</svg>`; }
const iconPath = {}, iconCut = (k) => iconPath[k] || (iconPath[k] = ICONS[k].map(([t, d]) => [TONE[t], new Path2D(d)]));
const iconFill = (c, k, col) => iconCut(k).forEach(([t, q]) => { c.fillStyle = t || col; c.fill(q, 'evenodd'); });
function drawIcon(c, it, x, y, size, col) { const k = iconKey(it); c.save(); c.translate(x, y); if (LEAN.has(k)) { c.rotate(-Math.PI / 4); c.scale(1.14, 1.14); } c.scale(size / 32, size / 32); c.translate(-16 - (PULL[k] || 0), -16); iconFill(c, k, col); c.restore(); }
// 손에 든 무기. 손은 (0, 0)에 있고 무기는 오른쪽으로 뻗는다: [쥐는 자리, 크기, 위아래 뒤집기]
const HELD = { sword: [3.6, 1.16], dagger: [3.4, 0.82], axe: [3, 1.12], mace: [0, 1.1], spear: [-1.4, 1.5], scythe: [0, 1.25, -1], bow: [16, 1.05], staff: [1, 1.25] };
function drawHeld(c, t, col) { const k = HELD[t] ? t : 'sword', [x, s, f] = HELD[k]; c.save(); c.scale(s, s * (f || 1)); c.translate(-x, k === 'scythe' ? -18 : -16); iconFill(c, k, col); c.restore(); }

// 스킬과 필살기 그림: 조각(SH)을 [이름, 돌리기, x, y, 크기]로 늘어놓는다. 가운데가 (0, 0)이고 위를 본다
const SH = {
  knife: 'M0-11L2.2-3.5 2.2 1H3.8V3H1.2V7H-1.2V3H-3.8V1H-2.2V-3.5z', sword: 'M0-15L2.3-11 2.3 5H6V7.4H1.3V13H-1.3V7.4H-6V5H-2.3V-11z', arrow: 'M0 9L-3.8 3H-1.1V-9H1.1V3H3.8z', lance: 'M0 13L-3.6 4.6-1.1 5.6V-13H1.1V5.6L3.6 4.6z',
  cut: 'M-12 5Q0-13 12 5 0-4.5-12 5z', flame: 'M0-9.5Q5.4-3.4 5 2 4.6 7.6 0 7.8-4.6 7.6-5 2-4.8-1-2.6-3.6-1.8-.6-.5-1.4 1-4.4 0-9.5z', crack: 'M-1.7 0L-.2 4.4-3 8 .2 15 .4 9 3 5 1.7 0z', line: 'M-1-7H1V7H-1z', dot: 'M0-2.6A2.6 2.6 0 1 0 .01-2.6z', ring: 'M0-6.4A6.4 6.4 0 1 0 .01-6.4zM0-3.6A3.6 3.6 0 1 1-.01-3.6z',
  skull: 'M0-11Q10-11 10-1.4 10 3.6 6.2 5.6V10H2.8V7.4H1.4V10H-1.4V7.4H-2.8V10H-6.2V5.6Q-10 3.6-10-1.4-10-11 0-11zM-4.3-4A2.7 3 0 1 0-4.29-4zM4.3-4A2.7 3 0 1 0 4.31-4zM0 1.6L-1.5 4.8H1.5z', fist: 'M-6-6H6V3H2.6L0 7-2.6 3H-6z',
};
const around = (n, name, r, k, turn = 0, out = 0) => Array.from({ length: n }, (_, i) => { const a = i * 360 / n + turn, q = a * Math.PI / 180; return [name, a + out, Math.sin(q) * r, -Math.cos(q) * r, k]; });
const SKILL = {
  sword: [['sword', 45, 2.5, -2.5, 0.98], ['line', 45, -11, 1, 0.9], ['line', 45, -3, 11, 0.9], ['line', 45, -11.5, 10.5, 0.7]], dagger: [-56, -28, 0, 28, 56].map((a) => ['knife', a, Math.sin(a * Math.PI / 180) * 12, 10 - Math.cos(a * Math.PI / 180) * 14, 0.92]),
  axe: around(3, 'cut', 6.4, 0.95, 0, 14), mace: [['fist', 0, 0, -7, 1.15], ...[-72, -36, 0, 36, 72].map((a) => ['crack', -a, Math.sin(a * Math.PI / 180) * 3, 3, 0.86])], spear: [['lance', -135, 0, 0, 1.12], ['line', 45, -9, -1, 0.7], ['line', 45, 1, 9, 0.7]],
  scythe: [['cut', -28, 1, -4, 1.25], ['dot', 0, -5, 7, 1], ['dot', 0, 4, 9.5, 0.75], ['dot', 0, 9, 4, 0.55]], bow: [['arrow', 18, -8, -2, 0.95], ['arrow', 18, 1, 3, 1.1], ['arrow', 18, 9, -3, 0.95]], staff: [...around(7, 'flame', 10, 0.66), ['ring', 0, 0, 0, 0.62]],
};
const ULTI = {
  sword: [['cut', 20, 0, 1, 1.25], ['cut', 78, -1, 0, 1.15], ['cut', 140, 0, -1, 1.25]], dagger: [...around(8, 'knife', 8.8, 0.72), ['dot', 0, 0, 0, 0.7]], axe: [...around(4, 'cut', 7.4, 0.98, 20, 16), ['dot', 0, 0, 0, 1.1]], mace: [...around(7, 'crack', 3.4, 0.92, 0, 180), ['dot', 0, 0, 0, 1]],
  spear: [['lance', 0, -8.5, -2.5, 0.92], ['lance', 0, 8.5, -2.5, 0.92], ['lance', 0, 0, 1.5, 1.15]], scythe: [['skull', 0, 0, 0.5, 1.26]], bow: [['arrow', 0, -11, -3, 0.85], ['arrow', 0, -5.5, 4, 0.95], ['arrow', 0, 0, -4, 1], ['arrow', 0, 5.5, 4, 0.95], ['arrow', 0, 11, -3, 0.85]],
  staff: [['flame', 0, 0, 1, 1.55], ['flame', -14, -10.5, 6, 0.7], ['flame', 14, 10.5, 6, 0.7]],
};
const skillIcon = (l) => `<svg class="sk" viewBox="-16 -16 32 32" aria-hidden="true"><g fill="currentColor" fill-rule="evenodd">${l.map(([n, a, x, y, k]) => `<path transform="translate(${x.toFixed(1)} ${y.toFixed(1)})rotate(${a.toFixed(0)})scale(${k})" d="${SH[n]}"/>`).join('')}</g></svg>`;
