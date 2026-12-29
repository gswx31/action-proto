// 글 대신 쓰는 그림: 손가락 몸짓(톡톡, 긋기, 꾹 눌렀다 떼기)과 과녁 안의 그림. 모두 직접 그렸고, 크기는 글자 크기(em)를 따라가요.
const PALM = 'M15 9.6a4 4 0 0 1 8 0V22.4c.3-1.7 1.6-2.7 3.2-2.7 1.8 0 3.2 1.3 3.2 3.2v1.3c.4-1.4 1.5-2.2 2.9-2.2 1.8 0 3.1 1.3 3.1 3.1v1.6c.5-1 1.4-1.6 2.5-1.6 1.7 0 2.9 1.3 2.9 3V34c0 6.6-5 11.2-11.6 11.2h-3.6c-4 0-7.1-1.6-9.5-4.8L8.4 30.6c-1.2-1.6-.9-3.8.7-4.9 1.5-1.1 3.5-.8 4.7.6l1.2 1.4z';
export const HAND = `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="${PALM}" fill="#fff3d6" stroke="#1d140c" stroke-width="2.6" stroke-linejoin="round"/><path d="M23 22.4v6.4M29.4 24.2v5.2M35.4 26.7v3.6" fill="none" stroke="#1d140c" stroke-width="1.9" stroke-linecap="round"/></svg>`;

// kind: tap 톡톡, swipe 긋기, hold 꾹 눌렀다 떼기(되풀이), press 누르고 있기, lift --s초 뒤에 떼기
export const hand = (kind) => `<i class="s-hand ${kind}"><u></u>${HAND}</i>`;

const line = (d, w) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const burst = (() => { const p = []; for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 7.4 : i % 4 ? 14 : 18; p.push(`${(20 + Math.cos(a) * r).toFixed(1)} ${(20 + Math.sin(a) * r).toFixed(1)}`); } return `<path d="M${p.join('L')}Z" fill="currentColor"/>`; })();
export const BLADES = `<svg viewBox="0 0 40 40" aria-hidden="true">${line('M7 34L33 6M33 34L7 6', 3)}${line('M9.700 24.300l6.800 6.200M30.300 24.300l-6.800 6.200', 3)}</svg>`; // 받아칠 때: 엇갈린 두 칼
export const BURST = `<svg viewBox="0 0 40 40" aria-hidden="true">${burst}</svg>`; // 급소를 노릴 때: 터지는 자국

export const COIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#dcae55" fill-rule="evenodd" d="M12 1.500A10.500 10.500 0 1 0 12 22.500A10.500 10.500 0 1 0 12 1.500ZM8.700 8.700H15.300V15.300H8.700Z"/><g fill="none" stroke="#8a6122" stroke-width="1.100"><circle cx="12" cy="12" r="8.700"/><path d="M8.700 8.700H15.300V15.300H8.700Z"/></g><path d="M4.900 8.400A8.200 8.200 0 0 1 9 4.400" fill="none" stroke="#fff0c6" stroke-width="1.400" stroke-linecap="round"/></svg>'; // 은자

export const SIGN_CSS = `
.s-hand{position:relative;display:inline-block;flex:none;width:1em;height:1em;font-size:44px;font-style:normal;line-height:1}
.s-hand svg{position:absolute;left:0;top:0;width:1em;height:1em;overflow:visible;transform-origin:39.6% 12%;transform:rotate(-22deg);filter:drop-shadow(0 .04em .05em rgba(0,0,0,.45))}
.s-hand u{position:absolute;left:.396em;top:.12em;width:.8em;height:.8em;margin:-.4em 0 0 -.4em;border-radius:50%;border:.07em solid #ffd37a;opacity:0;text-decoration:none}
.s-hand.tap svg{animation:sTap .23s infinite alternate ease-in-out}.s-hand.tap u{animation:sTapR .46s infinite ease-out}
@keyframes sTap{from{transform:translate(.1em,.17em) rotate(-22deg) scale(1.07)}to{transform:rotate(-22deg) scale(.94)}}
@keyframes sTapR{0%,42%{transform:scale(.25);opacity:0}50%{transform:scale(.35);opacity:.95}100%{transform:scale(1.15);opacity:0}}
.s-hand.swipe svg{animation:sSwipe .95s infinite cubic-bezier(.5,0,.3,1)}
.s-hand.swipe u{left:-.16em;top:.1em;width:1.2em;height:.1em;margin:0;border:0;border-radius:.05em;background:linear-gradient(90deg,rgba(255,211,122,0),#ffd37a);transform-origin:0 50%;animation:sSwipeR .95s infinite cubic-bezier(.5,0,.3,1)}
@keyframes sSwipe{0%{transform:translate(-.55em,.13em) rotate(-22deg);opacity:0}14%{opacity:1}62%{transform:translate(.55em,-.13em) rotate(-22deg);opacity:1}80%,100%{transform:translate(.6em,-.14em) rotate(-22deg);opacity:0}}
@keyframes sSwipeR{0%{transform:rotate(-13deg) scaleX(0);opacity:0}14%{opacity:1}62%{transform:rotate(-13deg) scaleX(1);opacity:1}85%,100%{transform:rotate(-13deg) scaleX(1);opacity:0}}
.s-hand.hold svg{animation:sHold 1.5s infinite ease-in-out}.s-hand.hold u{animation:sHoldR 1.5s infinite linear}
@keyframes sHold{0%,100%{transform:translate(.1em,.17em) rotate(-22deg) scale(1.07)}14%,72%{transform:rotate(-22deg) scale(.94)}84%{transform:translate(.1em,.17em) rotate(-22deg) scale(1.07)}}
@keyframes sHoldR{0%,14%{transform:scale(1.2);opacity:0}20%{transform:scale(1.15);opacity:.9}72%{transform:scale(.4);opacity:.95}84%,100%{transform:scale(1.3);opacity:0}}
.s-hand.press svg{transform:rotate(-22deg) scale(.94)}.s-hand.press u{animation:sPress .7s infinite ease-out}
@keyframes sPress{from{transform:scale(.3);opacity:.95}to{transform:scale(1.2);opacity:0}}
.s-hand.lift svg{animation:sLift var(--s,.7s) linear both}
@keyframes sLift{0%,92%{transform:rotate(-22deg) scale(.94)}100%{transform:translate(.14em,.24em) rotate(-22deg) scale(1.1)}}
`;
