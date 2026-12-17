// WebAudio로 직접 만드는 소리들. 파일 없음.
let ac = null, master = null, noiseBuf = null, amb = null, ringT = 0, ringing = false, muted = false;

function ctx() {
  if (ac) return ac;
  try {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    ac = new C();
    master = ac.createGain(); master.gain.value = muted ? 0 : 0.8; master.connect(ac.destination);
    const len = ac.sampleRate * 1.5; noiseBuf = ac.createBuffer(1, len, ac.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  } catch (e) { ac = null; }
  return ac;
}
export function resume() { const c = ctx(); if (c && c.state === 'suspended') { try { c.resume(); } catch (e) { /* ignore */ } } }
export function setMuted(m) { muted = !!m; if (master) master.gain.value = muted ? 0 : 0.8; }
export function isMuted() { return muted; }

function tone(type, f0, f1, t0, dur, vol, dest) {
  const c = ctx(); if (!c) return;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t0);
  if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(dest || master); o.start(t0); o.stop(t0 + dur + 0.02);
}
function noise(t0, dur, vol, ftype, f0, f1, q) {
  const c = ctx(); if (!c) return;
  const s = c.createBufferSource(); s.buffer = noiseBuf;
  const f = c.createBiquadFilter(); f.type = ftype || 'bandpass'; f.frequency.setValueAtTime(f0 || 1000, t0); if (f1) f.frequency.exponentialRampToValueAtTime(f1, t0 + dur); f.Q.value = q || 1;
  const g = c.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  s.connect(f); f.connect(g); g.connect(master); s.start(t0, Math.random() * 0.5); s.stop(t0 + dur + 0.02);
}
// 목소리 비슷한 소리: 톱니파를 입 모양 대역(formant)으로 거름
function voice(f0, f1, t0, dur, vol, form, q) {
  const c = ctx(); if (!c) return;
  const o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
  o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t0); if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
  f.type = 'bandpass'; f.frequency.value = form || 600; f.Q.value = q || 2.5;
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + Math.min(0.05, dur * 0.3)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(f); f.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.02);
}
// 낮게 웅웅 떠는 소리(모터, 진동): 소리 크기를 lfo로 흔듦
function hum(type, freq, lfo, t0, dur, vol, lp) {
  const c = ctx(); if (!c) return;
  const o = c.createOscillator(), f = c.createBiquadFilter(), am = c.createGain(), g = c.createGain(), m = c.createOscillator(), mg = c.createGain();
  o.type = type; o.frequency.value = freq; f.type = 'lowpass'; f.frequency.value = lp || 800;
  am.gain.value = 0.6; m.frequency.value = lfo; mg.gain.value = 0.4; m.connect(mg); mg.connect(am.gain);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.02); g.gain.setValueAtTime(vol, t0 + Math.max(0.03, dur - 0.05)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(f); f.connect(am); am.connect(g); g.connect(master); o.start(t0); m.start(t0); o.stop(t0 + dur + 0.02); m.stop(t0 + dur + 0.02);
}
const now = () => (ctx() ? ac.currentTime : 0);
// 연달아 놓을 때 반음씩 올림(최대 8단)
const up = (k) => Math.pow(2, Math.min(8, Math.max(0, k | 0)) / 12);

const base = {
  beep() { const t = now(); tone('square', 1850, 1850, t, 0.075, 0.12); },
  till() { const t = now(); tone('triangle', 1318, 1318, t, 0.25, 0.18); tone('triangle', 1760, 1760, t + 0.07, 0.35, 0.16); noise(t, 0.18, 0.12, 'bandpass', 2500, 1200, 2); },
  tape() { const t = now(); noise(t, 0.32, 0.35, 'bandpass', 900, 3200, 1.5); noise(t + 0.05, 0.25, 0.2, 'highpass', 3000, 6000, 0.7); },
  rip() { const t = now(); for (let i = 0; i < 5; i++) noise(t + i * 0.035, 0.07, 0.28, 'bandpass', 1400 + i * 500, 4000, 2); },
  sparkle(lv) { const t = now(); const base = lv >= 2 ? 784 : 659; const seq = lv >= 2 ? [0, 4, 7, 12, 16, 19, 24] : [0, 4, 7, 12]; seq.forEach((s, i) => tone('sine', base * Math.pow(2, s / 12), 0, t + i * 0.07, 0.45, 0.12)); if (lv >= 2) noise(t, 1.2, 0.06, 'highpass', 6000, 9000, 0.5); },
  step(alt) { const t = now(); noise(t, 0.09, 0.07, 'lowpass', alt ? 380 : 320, 120, 0.7); },
  door() { const t = now(); tone('sine', 1046, 1046, t, 0.5, 0.14); tone('sine', 784, 784, t + 0.32, 0.7, 0.13); },
  ping() { const t = now(); tone('sine', 1568, 1568, t, 0.12, 0.13); tone('sine', 2093, 2093, t + 0.09, 0.2, 0.12); },
  pick() { const t = now(); noise(t, 0.06, 0.18, 'bandpass', 1800, 900, 1.2); tone('sine', 520, 700, t, 0.06, 0.05); },
  place() { const t = now(); noise(t, 0.07, 0.22, 'lowpass', 900, 300, 0.8); tone('sine', 260, 180, t, 0.07, 0.08); },
  thud() { const t = now(); tone('sine', 120, 55, t, 0.22, 0.32); noise(t, 0.12, 0.2, 'lowpass', 500, 150, 0.7); },
  copier() { const t = now(); for (let i = 0; i < 6; i++) { noise(t + i * 0.42, 0.34, 0.08, 'bandpass', 600, 1800, 3); tone('sawtooth', 110, 130, t + i * 0.42, 0.3, 0.025); } },
  coffee() { const t = now(); noise(t, 1.6, 0.12, 'bandpass', 500, 900, 0.6); tone('sawtooth', 70, 72, t, 1.4, 0.03); },
  trash(ok) { const t = now(); noise(t, 0.16, 0.25, 'lowpass', 1200, 300, 0.7); if (ok === false) tone('square', 180, 140, t + 0.12, 0.25, 0.08); },
  good() { const t = now(); tone('sine', 880, 880, t, 0.12, 0.12); tone('sine', 1318, 1318, t + 0.08, 0.2, 0.12); },
  bad() { const t = now(); tone('square', 220, 160, t, 0.25, 0.09); },
  ui() { const t = now(); tone('sine', 900, 1200, t, 0.05, 0.06); },
  key() { const t = now(); noise(t, 0.04, 0.12, 'bandpass', 2600, 2000, 3); },
  label() { const t = now(); noise(t, 0.55, 0.12, 'bandpass', 3000, 2500, 4); tone('square', 60, 60, t, 0.5, 0.02); },
  cash() { const t = now(); noise(t, 0.12, 0.15, 'highpass', 4000, 6000, 0.6); noise(t + 0.08, 0.1, 0.12, 'highpass', 4500, 7000, 0.6); },
  coin() { const t = now(); tone('triangle', 3520, 3520, t, 0.15, 0.06); tone('triangle', 4186, 4186, t + 0.03, 0.12, 0.04); },
  clock() { const t = now(); tone('square', 2000, 2000, t, 0.05, 0.08); tone('square', 2400, 2400, t + 0.09, 0.07, 0.08); },
  woosh() { const t = now(); noise(t, 0.35, 0.15, 'bandpass', 400, 2200, 1); },
  open() { const t = now(); noise(t, 0.2, 0.2, 'bandpass', 700, 1500, 1); tone('sine', 300, 420, t, 0.12, 0.05); },
  spray() { const t = now(); noise(t, 0.5, 0.15, 'highpass', 3500, 5000, 0.4); },
  crowd() { const t = now(); for (let i = 0; i < 8; i++) noise(t + i * 0.05, 0.6, 0.05, 'bandpass', 500 + Math.random() * 900, 0, 1.5); },
  ringOnce() { const t = now(); for (let i = 0; i < 8; i++) { tone('square', 1400, 1400, t + i * 0.05, 0.045, 0.05); tone('square', 1750, 1750, t + i * 0.05 + 0.025, 0.045, 0.04); } },
  mop() { const t = now(); noise(t, 0.3, 0.12, 'lowpass', 700, 400, 0.6); },
  sit() { const t = now(); noise(t, 0.25, 0.2, 'lowpass', 400, 120, 0.7); tone('sine', 140, 90, t, 0.2, 0.08); },
  // 난장판 소리
  swing(big) { const t = now(); noise(t, big ? 0.32 : 0.2, big ? 0.3 : 0.2, 'bandpass', big ? 300 : 500, big ? 2600 : 3200, 1.2); },
  punch(big) { const t = now(); tone('sine', big ? 150 : 190, 45, t, big ? 0.24 : 0.16, big ? 0.55 : 0.4); noise(t, 0.09, big ? 0.5 : 0.35, 'lowpass', 1600, 300, 0.8); noise(t, 0.03, 0.3, 'highpass', 2500, 4000, 0.7); },
  slap() { const t = now(); noise(t, 0.07, 0.5, 'highpass', 1800, 5000, 0.6); tone('sine', 420, 200, t, 0.05, 0.12); },
  block() { const t = now(); tone('square', 160, 120, t, 0.08, 0.12); noise(t, 0.06, 0.3, 'bandpass', 900, 500, 2); },
  bonk() { const t = now(); tone('sine', 620, 240, t, 0.18, 0.3); tone('triangle', 900, 500, t, 0.12, 0.12); },
  fall() { const t = now(); tone('sine', 95, 40, t, 0.35, 0.5); noise(t, 0.22, 0.32, 'lowpass', 600, 120, 0.7); },
  smash() { const t = now(); noise(t, 0.5, 0.45, 'highpass', 3000, 7000, 0.5); for (let i = 0; i < 7; i++) tone('triangle', 2400 + Math.random() * 3200, 0, t + i * 0.03 + Math.random() * 0.03, 0.18, 0.05); noise(t, 0.08, 0.3, 'lowpass', 1200, 300, 0.8); },
  crack() { const t = now(); noise(t, 0.12, 0.45, 'highpass', 2200, 5000, 0.6); tone('square', 90, 60, t, 0.1, 0.06); },
  clang() { const t = now(); tone('triangle', 520, 500, t, 0.5, 0.14); tone('triangle', 1310, 1290, t, 0.35, 0.08); noise(t, 0.05, 0.3, 'bandpass', 2500, 1500, 2); },
  charge(k) { const t = now(); tone('sine', 260 + k * 520, 0, t, 0.06, 0.04); },
  flutter() { const t = now(); for (let i = 0; i < 6; i++) noise(t + i * 0.06, 0.09, 0.1, 'bandpass', 2200 + i * 300, 3500, 2); },
  shutter() { const t = now(); noise(t, 0.03, 0.3, 'highpass', 3000, 6000, 0.7); noise(t + 0.07, 0.04, 0.25, 'highpass', 2500, 5000, 0.7); },
  whistle() { const t = now(); tone('sine', 2600, 2600, t, 0.35, 0.12); tone('sine', 2750, 2750, t + 0.05, 0.3, 0.06); tone('sine', 2600, 2600, t + 0.42, 0.5, 0.12); },
  squawk() { const t = now(); tone('sawtooth', 1300, 2100, t, 0.12, 0.08); tone('sawtooth', 1800, 900, t + 0.13, 0.16, 0.07); },
  boing() { const t = now(); tone('sine', 180, 520, t, 0.25, 0.14); },
  ooh() { const t = now(); for (let i = 0; i < 6; i++) tone('sine', 220 + Math.random() * 160, 150 + Math.random() * 80, t + i * 0.03, 0.7, 0.025); noise(t, 0.7, 0.04, 'bandpass', 700, 400, 1); },
  snore() { const t = now(); noise(t, 0.8, 0.08, 'lowpass', 300, 160, 1.5); tone('sawtooth', 70, 60, t, 0.7, 0.02); },
  // 진열 (k: 연달아 놓은 단, 0~8)
  placeSoft(k) { const t = now(), m = up(k); noise(t, 0.1, 0.24, 'lowpass', 750 * m, 220, 0.8); tone('sine', 190 * m, 125 * m, t, 0.09, 0.08); },
  placeHard(k) { const t = now(), m = up(k); noise(t, 0.045, 0.26, 'bandpass', 1900 * m, 950 * m, 2); tone('triangle', 540 * m, 390 * m, t, 0.06, 0.09); noise(t, 0.015, 0.12, 'highpass', 4500, 6000, 0.7); },
  placeClink(k) { const t = now(), m = up(k); tone('triangle', 2093 * m, 2093 * m, t, 0.13, 0.065); tone('sine', 3136 * m, 3136 * m, t + 0.018, 0.1, 0.04); noise(t, 0.025, 0.12, 'highpass', 4200, 6500, 0.7); },
  boxOpen() { const t = now(); noise(t, 0.13, 0.22, 'bandpass', 500, 1500, 1.2); noise(t + 0.1, 0.06, 0.24, 'lowpass', 900, 250, 0.8); noise(t + 0.15, 0.06, 0.2, 'lowpass', 800, 230, 0.8); tone('sine', 210, 140, t + 0.1, 0.08, 0.07); },
  boxFold() { const t = now(); for (let i = 0; i < 4; i++) noise(t + i * 0.045, 0.05, 0.2 - i * 0.03, 'bandpass', 900 + i * 350, 1800, 1.6); noise(t + 0.2, 0.08, 0.2, 'lowpass', 700, 200, 0.8); tone('sine', 160, 100, t + 0.2, 0.09, 0.07); },
  slotFull() { const t = now(); noise(t, 0.05, 0.16, 'lowpass', 900, 300, 0.8); tone('sine', 784, 784, t + 0.03, 0.12, 0.09); tone('sine', 1175, 1175, t + 0.11, 0.22, 0.08); },
  // 계산과 출고
  scan() { const t = now(); tone('square', 2650, 2650, t, 0.055, 0.09); tone('sine', 2650, 2650, t, 0.05, 0.05); },
  drawerOpen() { const t = now(); noise(t, 0.18, 0.16, 'bandpass', 1300, 450, 1.5); tone('sine', 120, 70, t + 0.15, 0.12, 0.22); noise(t + 0.15, 0.05, 0.2, 'lowpass', 1200, 300, 0.8); tone('triangle', 2637, 2637, t + 0.17, 0.45, 0.06); tone('triangle', 3520, 3520, t + 0.2, 0.35, 0.035); },
  drawerClose() { const t = now(); noise(t, 0.08, 0.28, 'lowpass', 1500, 300, 0.8); tone('sine', 140, 60, t, 0.12, 0.26); tone('triangle', 900, 860, t + 0.01, 0.09, 0.035); },
  bill() { const t = now(); noise(t, 0.07, 0.18, 'highpass', 3000, 5200, 0.6); noise(t + 0.01, 0.05, 0.1, 'bandpass', 1500, 2200, 1.5); },
  cardTap() { const t = now(); noise(t, 0.025, 0.15, 'bandpass', 2500, 1800, 2); tone('sine', 1200, 1200, t + 0.03, 0.05, 0.055); },
  cardOk() { const t = now(); tone('sine', 1318, 1318, t, 0.09, 0.11); tone('sine', 1760, 1760, t + 0.1, 0.18, 0.11); },
  receipt() { const t = now(); for (let i = 0; i < 14; i++) noise(t + i * 0.045, 0.035, 0.09, 'bandpass', 2600 + (i % 3) * 400, 3400, 5); tone('sawtooth', 90, 92, t, 0.65, 0.018); },
  tapeRip() { const t = now(); noise(t, 0.45, 0.26, 'bandpass', 600, 3600, 1.4); for (let i = 0; i < 9; i++) noise(t + i * 0.045, 0.04, 0.12, 'highpass', 2500 + i * 250, 5000, 0.8); },
  labelPrint() { const t = now(); hum('sawtooth', 140, 22, t, 0.6, 0.03, 600); noise(t, 0.6, 0.09, 'bandpass', 2800, 2600, 4); noise(t + 0.62, 0.03, 0.2, 'highpass', 3000, 5000, 0.7); },
  tally() { const t = now(); tone('triangle', 1800, 1800, t, 0.025, 0.045); noise(t, 0.012, 0.06, 'highpass', 4000, 5000, 0.7); },
  stamp() { const t = now(); tone('sine', 160, 60, t, 0.14, 0.28); noise(t, 0.08, 0.24, 'lowpass', 900, 200, 0.8); noise(t, 0.02, 0.1, 'highpass', 3000, 5000, 0.7); },
  // 딴짓
  vend() { const t = now(); tone('sine', 90, 45, t, 0.25, 0.36); noise(t, 0.2, 0.26, 'lowpass', 600, 150, 0.8); for (let i = 0; i < 3; i++) tone('triangle', 420 + i * 140, 380, t + 0.08 + i * 0.05, 0.06, 0.045); tone('sine', 130, 70, t + 0.28, 0.12, 0.28); noise(t + 0.28, 0.08, 0.2, 'lowpass', 800, 200, 0.8); },
  canOpen() { const t = now(); noise(t, 0.02, 0.3, 'highpass', 4000, 6000, 0.7); noise(t + 0.02, 0.35, 0.14, 'highpass', 5000, 3000, 0.5); },
  gulp() { const t = now(); for (let i = 0; i < 2; i++) { tone('sine', 300, 170, t + i * 0.28, 0.09, 0.17); noise(t + i * 0.28, 0.08, 0.09, 'lowpass', 500, 200, 1); } },
  munch() { const t = now(); for (let i = 0; i < 4; i++) { const s = t + i * 0.11 + Math.random() * 0.03; noise(s, 0.05, 0.2, 'bandpass', 1200 + Math.random() * 1200, 2600, 1.4); noise(s, 0.04, 0.12, 'lowpass', 400, 150, 0.8); } },
  flush() { const t = now(); noise(t, 0.5, 0.22, 'lowpass', 600, 1800, 0.7); noise(t + 0.45, 0.9, 0.2, 'lowpass', 1800, 260, 0.7); for (let i = 0; i < 5; i++) tone('sine', 260 + Math.random() * 200, 160, t + 0.5 + i * 0.13, 0.08, 0.03); },
  chairRoll() { const t = now(); noise(t, 0.35, 0.12, 'lowpass', 260, 180, 0.9); hum('square', 55, 18, t, 0.35, 0.02, 300); },
  chairSpin() { const t = now(); noise(t, 0.4, 0.1, 'bandpass', 600, 1500, 1.2); tone('sawtooth', 300, 420, t, 0.22, 0.02); },
  doorCreak() { const t = now(); for (let i = 0; i < 11; i++) voice(190 + Math.sin(i * 1.3) * 50, 210 + Math.sin(i * 1.3 + 0.6) * 50, t + i * 0.06, 0.075, 0.035, 900, 5); },
  microwave() { const t = now(); tone('sine', 2093, 2093, t, 0.9, 0.13); tone('sine', 4186, 4186, t, 0.5, 0.035); },
  // 사람
  gasp() { const t = now(); noise(t, 0.32, 0.18, 'bandpass', 1200, 2600, 1.5); voice(520, 780, t + 0.02, 0.2, 0.03, 1400, 2); },
  grumble() { const t = now(); voice(125, 108, t, 0.5, 0.06, 500, 2.2); voice(116, 98, t + 0.36, 0.42, 0.05, 450, 2.2); },
  laughLow() { const t = now(); for (let i = 0; i < 4; i++) { voice(165 - i * 6, 140 - i * 6, t + i * 0.16, 0.12, 0.05, 700, 2); noise(t + i * 0.16, 0.1, 0.04, 'bandpass', 1500, 1200, 1.5); } },
  typing() { const t = now(); let s = t; for (let i = 0; i < 6; i++) { noise(s, 0.03, 0.06 + Math.random() * 0.03, 'bandpass', 2600 + Math.random() * 900, 2000, 3); s += 0.06 + Math.random() * 0.07; } },
  phoneVibe() { const t = now(); hum('square', 165, 30, t, 0.35, 0.04, 420); hum('square', 165, 30, t + 0.5, 0.35, 0.04, 420); },
};
// 없는 이름을 불러도 터지지 않고 부드러운 기본음(ui)이 나요
export const sfx = new Proxy(base, { get(o, k) { if (k in o || typeof k === 'symbol') return o[k]; return o.ui; } });

// 전화벨: tick()에서 1.6초마다 울림
export function setRinging(on) { ringing = !!on; ringT = 0; }
export function tick(dt) {
  if (ringing) { ringT -= dt; if (ringT <= 0) { sfx.ringOnce(); ringT = 1.8; } }
}

// 내 책상 미니 선풍기 바람 소리 (v5 deco.js가 0.2초마다 거리에 맞춰 부름). 부르지 않으면 1초 안에 잦아듦
let fanS = null;
export function fanHum(v) {
  const c = ac; if (!c || !noiseBuf || (!fanS && !(v > 0.001))) return;
  if (!fanS) {
    const s = c.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 820; f.Q.value = 0.7;
    const g = c.createGain(); g.gain.value = 0;
    s.connect(f); f.connect(g); g.connect(master); s.start();
    fanS = { s, g };
  }
  const t = c.currentTime, g = fanS.g.gain;
  if (g.cancelAndHoldAtTime) g.cancelAndHoldAtTime(t); else g.cancelScheduledValues(t);
  g.setTargetAtTime(Math.max(0, v || 0), t, 0.15); g.setTargetAtTime(0, t + 0.6, 0.3);
}

// 사무실 공기 소리(에어컨 웅웅, 멀리 차 소리)
export function ambience(on) {
  const c = ctx(); if (!c) return;
  if (on && !amb) {
    const s = c.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 260;
    const g = c.createGain(); g.gain.value = 0.035;
    const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = 60; const og = c.createGain(); og.gain.value = 0.012;
    s.connect(f); f.connect(g); g.connect(master); o.connect(og); og.connect(master);
    s.start(); o.start();
    amb = { s, o };
  } else if (!on && amb) {
    try { amb.s.stop(); amb.o.stop(); } catch (e) { /* stopped */ }
    amb = null;
  }
}
