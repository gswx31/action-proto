// 무명검객 본체: 그림판과 카메라, 들판과 대결 사이를 오가기, 저장, 누르기, 토스 틀과 말 주고받기
import { THREE, S, V, view, time, bus, clamp, lerp, damp, fitDist, report, load, takeOld, save, level, pf, track, Q, ALL } from './core.js';
import { MASTERS, PARTNER, lookOf, heroStats, offline, upgrade } from './data.js';
import { MU_IDS, spent, wayOf, renameMu, settleMu } from './mu.js';
import { makeFigure, setRim } from './figure.js';
import { makeFx } from './fx.js';
import { makeSnd } from './audio.js';
import { makeField } from './field.js';
import { makeDuel } from './duel.js';
import { makeUi } from './screen.js';

const $ = (id) => document.getElementById(id);
const cv = $('cv'), veilEl = $('veil'), loadEl = $('load');
const kit = (f, ...a) => { try { if (window.Playtest && window.Playtest[f]) window.Playtest[f](...a); } catch (e) { /* 평가 도구가 없어도 돼요 */ } };

// ───────── 그림판 ─────────
view.touch = matchMedia('(pointer:coarse)').matches;
view.low = (navigator.deviceMemory || 8) <= 3 || (navigator.hardwareConcurrency || 8) <= 2;
let gl = null;
try { gl = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); } catch (e) {
  loadEl.querySelector('span').textContent = '이 브라우저에서는 실행할 수 없습니다'; throw e;
}
gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.1;
gl.shadowMap.enabled = !view.low; gl.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(34, 1, 0.3, 220);
let dprCap = view.low ? 1.15 : 1.75;
function fit() {
  const w = Math.max(1, window.innerWidth), h = Math.max(1, window.innerHeight);
  view.w = w; view.h = h; view.aspect = w / h; view.portrait = h >= w; view.dpr = Math.min(window.devicePixelRatio || 1, dprCap);
  gl.setPixelRatio(view.dpr); gl.setSize(w, h, false);
  cam.aspect = view.aspect; cam.updateProjectionMatrix();
}
fit(); addEventListener('resize', fit); addEventListener('orientationchange', () => setTimeout(fit, 120));
cv.addEventListener('webglcontextlost', (e) => { // 그림판을 빼앗기면 다시 열어요. 기록은 남아 있어요. 열자마자 빼앗겼으면 다음에는 가벼운 배경으로 열어요
  e.preventDefault(); if (started) save(); if (full && !hidAt && performance.now() < 60000) memo(VER); setTimeout(() => location.reload(), 700);
});

// ───────── 나눠 쓰는 묶음 ─────────
const ctx = {
  scene, cam, renderer: gl, canvas: cv, root: $('ui'), mode: 'title',
  hero: null, world: null, field: null, duel: null, ui: null, fx: null, snd: null, heroHp: 0,
  toDuel, duelDone, pickSkill, toField: () => setMode('field'),
  shake: (k) => { shakeK = Math.max(shakeK, k); },
  dressHero() { ctx.hero.setGear({ sword: lookOf('sword'), robe: lookOf('robe'), hat: lookOf('hat') }); },
};
const build = (name, fn) => { try { ctx[name] = fn(); } catch (e) { report(e, name + ' 만들기'); } };

// ───────── 배경 ─────────
// 배경은 크고 셰이더가 많아서 따로 불러와요. 만들다 멈추거나 이 기기에서 못 그리면 가벼운 배경(world_lite.js)으로 바꿔 열어요
const BG = 'mumyeong:bg', VER = (/[?&]v=(\w+)/.exec(import.meta.url) || [])[1] || '0', wantLite = Q.get('bg') === 'lite';
const memo = (v) => { try { if (v === undefined) return localStorage.getItem(BG); localStorage.setItem(BG, v); } catch (e) { /* 저장을 막아 둔 브라우저 */ } return null; }; // 이 판에서 못 그렸다고 적어 두면 다음 판까지만 가벼운 배경이에요
let plain = wantLite || memo() === VER, full = false;
async function place() {
  const had = new Set(scene.children);
  if (!plain) {
    try { ctx.world = (await import('./world.js')).makeWorld(ctx); full = true; return; } catch (e) { report(e, '배경 만들기'); plain = true; }
    for (const o of scene.children.slice()) if (!had.has(o)) scene.remove(o);
  }
  try { ctx.world = (await import('./world_lite.js')).makeWorld(ctx); } catch (e) { report(e, '가벼운 배경 만들기'); }
}
gl.debug.onShaderError = (g, prog, vs, fs) => {
  report(new Error([g.getProgramInfoLog(prog), g.getShaderInfoLog(vs), g.getShaderInfoLog(fs)].filter(Boolean).join('\n')), '셰이더');
  if (full && !started) { memo(VER); if (memo() === VER) location.reload(); } // 제목 화면을 처음 그릴 때 드러나요
};

// ───────── 카메라 ─────────
const newPose = () => ({ p: V(), t: V(), fov: 40 });
const pose = newPose(), now = newPose(), from = newPose(), focus = V(), ahead = V();
let blend = 0, blendT = 1, shakeK = 0, sway = 0;
const PITCH = (42 * Math.PI) / 180, FOV = 34;
function glide(secs) { from.p.copy(now.p); from.t.copy(now.t); from.fov = now.fov; blend = blendT = secs; }
function snapFocus() { focus.copy(ctx.hero.root.position); ahead.set(0, 0, 0); blend = 0; }
function fieldPose(o, dt) { // 남쪽 위에서 내려다봐요. 걷는 쪽을 조금 더 보여 줘요
  const h = ctx.hero.root.position, yaw = ctx.hero.root.rotation.y, v = Math.min(1, (ctx.hero.speed || 0) / 3);
  ahead.x = damp(ahead.x, Math.sin(yaw) * 0.9 * v, 1.6, dt); ahead.z = damp(ahead.z, Math.cos(yaw) * 1.3 * v, 1.6, dt);
  focus.x = damp(focus.x, h.x + ahead.x, 5, dt); focus.y = damp(focus.y, h.y, 5, dt); focus.z = damp(focus.z, h.z + ahead.z, 5, dt);
  const d = fitDist(FOV, view.aspect, 6.4, 9.5), low = view.portrait ? 1.05 : 0.35; // 아래쪽 단추에 가리지 않게 주인공을 조금 위로
  o.t.set(focus.x, focus.y + 0.7, focus.z + low); o.p.set(o.t.x, o.t.y + Math.sin(PITCH) * d, o.t.z + Math.cos(PITCH) * d); o.fov = FOV;
}
function titlePose(o) { // 객잔 앞에 선 주인공과 불 켜진 창
  const h = ctx.hero.root.position, s = Math.sin(sway * 0.22) * 0.18;
  if (view.portrait) { o.p.set(h.x + 5.3 + s, 1.55, h.z + 4.7); o.t.set(h.x - 1.2, 2.15, h.z + 0.1); o.fov = 44; } else { o.p.set(h.x + 4.6 + s, 1.5, h.z + 4.6); o.t.set(h.x - 1.9, 1.75, h.z - 0.3); o.fov = 34; }
}
function camera(dt, raw) {
  sway += raw;
  const duel = ctx.mode === 'duel' && ctx.duel;
  if (duel) ctx.duel.shot(pose, raw); else if (ctx.mode === 'title') titlePose(pose); else fieldPose(pose, dt);
  if (blend > 0) {
    blend -= raw; const k = clamp(1 - blend / blendT, 0, 1), e = k * k * (3 - 2 * k);
    now.p.lerpVectors(from.p, pose.p, e); now.t.lerpVectors(from.t, pose.t, e); now.fov = lerp(from.fov, pose.fov, e);
  } else { now.p.copy(pose.p); now.t.copy(pose.t); now.fov = pose.fov; }
  cam.position.copy(now.p);
  const far = now.p.distanceTo(now.t);
  if (shakeK > 0.0006) { const m = shakeK * Math.max(1, far / 6); cam.position.x += (Math.random() - 0.5) * 2 * m; cam.position.y += (Math.random() - 0.5) * 2 * m; shakeK *= Math.exp(-9 * raw); } else shakeK = 0;
  cam.lookAt(now.t);
  if (Math.abs(cam.fov - now.fov) > 0.01) { cam.fov = now.fov; cam.updateProjectionMatrix(); }
  cam.updateMatrixWorld();
  if (scene.fog && scene.fog.isFog) { const n = duel ? 9 : ctx.mode === 'title' ? 14 : far * 0.95, f = duel ? 62 : ctx.mode === 'title' ? 74 : far + 44; scene.fog.near = n; scene.fog.far = f; }
}

// ───────── 때: 고수를 이길수록 밤이 깊어져요 ─────────
const MOODS = [0, 0.15, 0.55, 0.9, 1], warm = new THREE.Color('#ffd9a6'), cold = new THREE.Color('#93b4e6'), rim = new THREE.Color();
let mood = -1, moodSet = -1;
function dusk(raw) {
  const want = MOODS[Math.min(S.beaten, 4)]; mood = mood < 0 ? want : damp(mood, want, 0.35, raw);
  if (Math.abs(mood - moodSet) < 0.004) return; moodSet = mood;
  if (ctx.world && ctx.world.setMood) ctx.world.setMood(mood);
  rim.copy(warm).lerp(cold, mood); setRim('#' + rim.getHexString(), 0.36);
}
const airOf = () => (S.beaten >= 3 ? 'night' : S.beaten === 2 ? 'wind' : 'birds');

// ───────── 장면 바꾸기 ─────────
let veiling = false, started = false, autosave = 0;
function veil(fn) { // 먹빛으로 덮고, 그 사이에 자리를 바꿔요
  if (veiling) return false; veiling = true; veilEl.classList.add('on');
  setTimeout(() => {
    try { fn(); } catch (e) { report(e, '장면 바꾸기'); }
    requestAnimationFrame(() => requestAnimationFrame(() => { veilEl.classList.remove('on'); veiling = false; }));
  }, 240);
  return true;
}
function setMode(m) { ctx.mode = m; if (ctx.ui) ctx.ui.mode(m); kit('setIdle', m === 'title' || m === 'end'); }
const SOUTH = V(0, 0, 1);
let asked = false; // 스킬 고르기를 이번에 한 번이라도 띄웠는지
function enterDuel(who) {
  const fig = ctx.field.figOf(who); if (!fig) return;
  if (who && who.show) asked = true;
  ctx.field.leave(); ctx.ui.closeAll(); setMode('duel');
  if (ctx.world.duelMode) ctx.world.duelMode(true, fig.root.position.clone(), SOUTH);
  ctx.duel.start(who);
}
function toDuel(who) { if (ctx.mode === 'field' && !veiling) veil(() => enterDuel(who)); }
// 스킬 고르기: 첫 고수가 섰던 자리에서 검객이 스킬을 써 보여요. redo면 은자를 내고 처음부터 다시 고르는 것. 끝나면 서 있던 데로 돌아와요
const partner = (redo) => { const m = ctx.world.masters[0], h = ctx.hero.root; return { ...PARTNER, redo: !!redo, at: [m.x, m.z], from: { x: h.position.x, z: h.position.z, r: h.rotation.y } }; };
function pickSkill(redo) { toDuel(partner(redo)); }
const unpicked = () => !S.way && S.beaten > 0;
function askPick() { // 아직 안 골랐으면 열린 창이 다 닫힌 뒤에 한 번만 띄워요. 방치 보상을 받는 동안에는 기다려요
  if (asked || !unpicked()) return;
  if (ctx.mode === 'field' && !ctx.ui.anyOpen && !veiling) { pickSkill(false); return; }
  setTimeout(askPick, 700);
}
function duelDone(who, won) {
  const at = ctx.hero.root.position.clone(), foe = ctx.field.figOf(who), f = foe ? foe.root.position.clone() : at;
  const go = () => {
    const w = ctx.world, h = ctx.hero.root;
    if (w.duelMode) w.duelMode(false);
    if (who.show) { h.position.set(who.from.x, 0, who.from.z); h.rotation.y = who.from.r; } else {
      if (won) { if (typeof who === 'number') w.openGate(who); h.position.set(f.x, 0, f.z + 2.4); } else for (let d = 7; d >= 2; d -= 0.5) if (!w.blocked(f.x, f.z + d) || d === 2) { h.position.set(f.x, 0, f.z + d); break; }
      h.rotation.y = Math.PI;
    }
    h.position.y = w.groundY(h.position.x, h.position.z); ctx.heroHp = heroStats().hp; ctx.hero.loop('idle');
    setMode('field'); ctx.field.back(who, won); snapFocus(); save();
    if (!who.show && unpicked()) { enterDuel(partner(false)); return; } // 첫 승리 뒤에는 바로 스킬을 골라요
    if (ctx.snd) ctx.snd.amb(airOf()); if (who.redo) ctx.ui.open('mu');
    if (won && who === MASTERS.length - 1) setTimeout(() => { if (ctx.mode === 'field') { setMode('end'); ctx.ui.end({ secs: S.secs, masks: S.masks, duels: S.duels, lost: S.lost }); } }, 1400);
  };
  if (!veil(go)) setTimeout(go, 300);
}
bus.on('endClose', () => setMode('field'));

function start() {
  if (started || ctx.mode !== 'title') return; started = true;
  const s = ctx.snd; if (s) { s.wake(); s.preload(); s.play('draw', { gain: 0.6 }); s.amb(airOf()); }
  const gone = S.at ? Date.now() - S.at : 0;
  glide(1.7); snapStart(); setMode('field');
  if (gone) welcome(gone);
  if (S.beaten === 0) setTimeout(() => { if (ctx.mode === 'field') ctx.field.challenge(0); }, 1500); // 처음에는 길을 막은 졸개부터
  if (unpicked()) setTimeout(askPick, 1800);
  if (ALL) setTimeout(() => { if (ctx.mode === 'field') ctx.ui.open('mu'); }, 900);
  save(); track('start', { lv: level(), beaten: S.beaten, bg: full ? 1 : 0 });
}
function snapStart() { focus.copy(ctx.hero.root.position); ahead.set(0, 0, 0); }
function welcome(ms) { const r = offline(ms); if (!r) return; ctx.dressHero(); ctx.heroHp = heroStats().hp; ctx.ui.away(r); save(); }

// ───────── 매 프레임 ─────────
const faults = {};
function run(name, fn) { // 한 군데가 고장 나도 나머지는 돌아가요
  if (faults[name] > 40) return;
  try { fn(); } catch (e) { faults[name] = (faults[name] || 0) + 1; if (faults[name] < 6) report(e, name); }
}
let last = 0, slowN = 0, slowT = 0, warmUp = 2;
function frame(t) {
  requestAnimationFrame(frame);
  const raw0 = (t - last) / 1000; last = t; if (!(raw0 > 0) || document.hidden) return;
  const raw = Math.min(raw0, 0.1); time.raw = raw; time.scale = performance.now() < time._to ? time._k : 1; time.dt = raw * time.scale; time.t += time.dt;
  const dt = time.dt, hero = ctx.hero;
  if (ctx.mode === 'duel') run('대결', () => ctx.duel.update(dt)); else run('들판', () => ctx.field.update(dt));
  run('주인공', () => hero.update(dt));
  run('카메라', () => camera(dt, raw));
  run('때', () => dusk(raw));
  run('세상', () => ctx.world.update(dt, hero.root.position));
  run('효과', () => ctx.fx.update(dt));
  run('화면', () => ctx.ui.update(dt));
  if (ctx.mode === 'duel') run('고리', () => ctx.duel.late());
  run('그리기', () => gl.render(scene, cam));
  if (started) {
    S.secs += raw; if ((autosave += raw) > 5) { autosave = 0; save(); }
    pace(raw0);
  }
}
// 버거우면 먼저 해상도를, 그래도 버거우면 그림자를 낮춰요
function pace(raw) {
  if (raw > 0.25) return; if (warmUp > 0) { warmUp -= raw; return; }
  slowT += raw; slowN++; if (slowT < 2.5) return;
  const avg = slowT / slowN; slowT = slowN = 0; if (avg < 0.027) return;
  if (dprCap > 1.05) { dprCap = Math.max(1, dprCap - 0.35); fit(); } else if (gl.shadowMap.enabled) { gl.shadowMap.enabled = false; scene.traverse((o) => { if (o.isLight) o.castShadow = false; if (o.material) for (const m of [].concat(o.material)) m.needsUpdate = true; }); }
  warmUp = 1.5;
}

// ───────── 누르기 ─────────
const wake = () => { if (ctx.snd) ctx.snd.wake(); };
for (const n of ['touchend', 'click', 'keydown']) addEventListener(n, wake, { passive: true });
cv.addEventListener('pointerdown', (e) => {
  if (e.button > 0) return; e.preventDefault();
  if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
  if (ctx.mode === 'duel') ctx.duel.down(e.clientX, e.clientY, e.timeStamp); else if (ctx.mode === 'field') run('누르기', () => ctx.field.tap(e.clientX, e.clientY));
});
addEventListener('pointermove', (e) => { if (ctx.mode === 'duel' && ctx.duel) ctx.duel.move(e.clientX, e.clientY); });
const lift = (e) => { if (ctx.mode === 'duel' && ctx.duel) ctx.duel.up(e.clientX, e.clientY, e.timeStamp); };
addEventListener('pointerup', (e) => { lift(e); if (ctx.mode === 'title' && e.target === cv) start(); }); addEventListener('pointercancel', lift);
for (const n of ['touchstart', 'touchmove']) cv.addEventListener(n, (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false }); // 화면이 끌려 움직이지 않게
cv.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault());

const WAY = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }, held = new Set(); let walkT = 0;
function walkKeys() { let x = 0, z = 0; for (const k of held) { x += WAY[k][0]; z += WAY[k][1]; } if ((x || z) && ctx.mode === 'field' && ctx.field.nudge) ctx.field.nudge(x, z); }
setInterval(() => { if (held.size && ++walkT % 2 === 0) walkKeys(); }, 90);
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (ctx.mode === 'title') { if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat) { e.preventDefault(); start(); } return; }
  if (ctx.mode === 'duel') { if (e.code === 'Escape') { ctx.duel.quit(); return; } if (WAY[e.code] || !e.repeat ? ctx.duel.key(e.code, true, e.timeStamp) : e.code === 'Space') e.preventDefault(); return; }
  if (ctx.mode !== 'field' || (ctx.ui && ctx.ui.anyOpen)) return;
  if (WAY[e.code]) { e.preventDefault(); if (!held.has(e.code)) { held.add(e.code); walkKeys(); } } else if ((e.code === 'Space' || e.code === 'KeyJ') && !e.repeat) { e.preventDefault(); if (ctx.field.help) ctx.field.help(); }
});
addEventListener('keyup', (e) => { held.delete(e.code); if (ctx.mode === 'duel') ctx.duel.key(e.code, false, e.timeStamp); });
addEventListener('blur', () => held.clear());

// ───────── 화면이 뒤로 갔다 올 때 ─────────
let hidAt = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hidAt = Date.now(); if (started) save(); return; }
  last = performance.now(); warmUp = 1.5; if (!started || !hidAt) return;
  const ms = Date.now() - hidAt; hidAt = 0;
  if (ctx.mode === 'field' && !ctx.ui.anyOpen) welcome(ms); else if (ctx.mode === 'duel') time.slow(0.25, 0.7); // 대결 중이었으면 잠깐 천천히
});
addEventListener('pagehide', () => { if (started) save(); });

// ───────── 토스 틀이 부르는 것 ─────────
window.MM_GAME = {
  setInsets(i) { const s = document.documentElement.style; for (const [k, n] of [['--st', 'top'], ['--sr', 'right'], ['--sb', 'bottom'], ['--sl', 'left']]) s.setProperty(k, `${Math.max(0, (i && i[n]) || 0)}px`); dispatchEvent(new Event('resize')); },
  back() { // 안드로이드 뒤로 가기. 닫을 것이 있으면 닫고 참을 돌려줘요
    if (ctx.mode === 'duel') return !!ctx.duel.quit();
    if (ctx.ui && ctx.ui.anyOpen) { ctx.ui.closeAll(); if (ctx.mode === 'end') setMode('field'); return true; }
    return false;
  },
};

// ───────── 처음 ─────────
function preview() { // ?all: 스킬을 다 배운 채로 빌드 셋을 바로 견줘 보는 판. 기록은 따로 남아요
  Object.assign(S, { beaten: 3, lv: 14, coin: 4000, nick: '철벽검', way: 'sword', bonus: 0 });
  for (const id of MU_IDS) S.mu[id] = { l: 4 };
  S.gear = { sword: { g: 2, p: 14, up: 3 }, robe: { g: 2, p: 14, up: 3 }, hat: { g: 1, p: 11, up: 2 } };
  S.sets = [{ cho: ['kwae', 'maehwa'], sim: 'geomsim', jeol: 'bal' }, { cho: ['dokjang', 'sangong'], sim: 'mandok', jeol: 'yeon' }, { cho: ['bido', 'jeomhyeol'], sim: 'tucheok', jeol: 'mancheon' }]; S.si = 0;
  S.bonus = Math.max(0, spent() - (level() - 1)) + 6;
}
async function boot() {
  const P = window.MM_PLATFORM;
  if (P && P.ready) await Promise.race([Promise.resolve(P.ready).catch(() => {}), new Promise((ok) => setTimeout(ok, 1500))]);
  const had = load(), old = takeOld(), moved = renameMu(S); if (old) renameMu(old); if (ALL && (!had || old)) preview(); else if (old) upgrade(old); // old: 네 번째 시안까지의 기록
  if (S.way && !wayOf(S.way)) S.way = '';
  if (moved) settleMu(); // v8까지의 스킬을 지금 것으로 옮긴 기록
  build('snd', () => makeSnd()); if (ctx.snd) ctx.snd.setMute(S.mute);
  build('fx', () => makeFx(ctx)); if (ctx.fx) ctx.fx.leaves(true);
  await place();
  build('hero', () => makeFigure({ hero: true, mask: null, weapon: 'sword', hat: 'band' }));
  scene.add(ctx.hero.root); ctx.dressHero(); ctx.heroHp = heroStats().hp;
  build('duel', () => makeDuel(ctx));
  build('ui', () => makeUi(ctx));
  build('field', () => makeField(ctx));
  const st = ctx.world.start; ctx.hero.root.position.set(st.x, ctx.world.groundY(st.x, st.z), st.z); ctx.hero.root.rotation.y = 0.35; ctx.hero.loop('idle');
  if (ctx.world.openGate) for (let i = 0; i < S.beaten; i++) ctx.world.openGate(i);
  snapFocus(); setMode('title'); ctx.field.enter();
  dusk(0.016); camera(0.016, 0.016); ctx.world.update(0.016, ctx.hero.root.position);
  try { await Promise.race([gl.compileAsync(scene, cam), new Promise((ok) => setTimeout(ok, 2500))]); } catch (e) { /* 못 미리 만들면 그릴 때 만들어요 */ }
  last = performance.now(); requestAnimationFrame(frame);
  requestAnimationFrame(() => requestAnimationFrame(() => { loadEl.classList.add('off'); setTimeout(() => loadEl.remove(), 700); }));
  kit('init', { slug: 'mumyeong', title: '떠돌이 검객 키우기' }); kit('setIdle', true); pf('opened');
}
boot().catch((e) => { report(e, '처음'); const s = loadEl.querySelector('span'); if (s) s.textContent = '실행 중 오류가 발생했습니다. 새로고침해 주세요'; });
