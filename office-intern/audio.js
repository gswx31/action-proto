// WebAudio로 직접 만드는 소리들. 파일 없음.
let ac = null, master = null, noiseBuf = null, amb = null, ringT = 0, ringing = false, muted = false;

function ctx() {
  if (ac) return ac;
  try {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    ac = new C();
    master = ac.createGain(); master.gain.value = 0.8; master.connect(ac.destination);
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
const now = () => (ctx() ? ac.currentTime : 0);

export const sfx = {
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
};

// 전화벨: tick()에서 1.6초마다 울림
export function setRinging(on) { ringing = !!on; ringT = 0; }
export function tick(dt) {
  if (ringing) { ringT -= dt; if (ringT <= 0) { sfx.ringOnce(); ringT = 1.8; } }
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
