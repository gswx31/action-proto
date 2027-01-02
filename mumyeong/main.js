// 무명검객 본체: 그림판과 카메라, 캐릭터 고르기와 전직, 지역 이동, 보스전 앞뒤, 저장, 누르기, 토스 틀과 말 주고받기
import { THREE, S, V, view, time, bus, clamp, lerp, damp, fitDist, toScreen, report, load, save, level, capped, pf, track, Q, ALL, TRY, GO, RE, WHO, PALS, JOB_LV, JOB_MAX, PER, fmtNum, SLOT_IDS, land, zoneAt, arena, TOW } from './core.js';
import { DEEP } from './core.js';
import { DEPTH } from './depth.js';
import { firstWin, deepWon, deepPick, deepNext, needOf, power } from './data.js';
import { STAGES, UP_MAX, BOOK_ALL, gearP, lookOf, classLook, heroStats, offline, stageNow, stageLock, givePrize, firstBlade, rivalPrize, mateWon, mateGive, MATE, OPT, giveGear, rollOpts, fillOpts, masterTitle } from './data.js';
import { LINES, LINE_IDS, jobName, takeWay, takeJob, reborn, skillOf, tint } from './mu.js';
import { wayOpen, canReborn, RE_TOP, speed, autoBoss, JING } from './grow.js';
import { WAYS, wayMix } from './ways.js';
import { skPic } from './pics.js';
import { makeFigure, setRim } from './figure.js';
import { makeFx } from './fx.js';
import { makeSnd } from './audio.js';
import { makeField } from './field.js';
import { RIVALS } from './rival.js';
import { makeTrial } from './trial_run.js';
import { rising, rise, lightAt } from './climb.js';
import { makeUi } from './screen.js';
import { oldLand } from './old_land.js';

const $ = (id) => document.getElementById(id);
const cv = $('cv'), veilEl = $('veil'), loadEl = $('load');
const kit = (f, ...a) => { try { if (window.Playtest && window.Playtest[f]) window.Playtest[f](...a); } catch (e) { /* 평가 도구가 없어도 돼요 */ } };

let rate = null, rateHid = false, bout = null; // 평가 단추, 지금 숨겼는지, 평가 도구에 시작을 알린 보스전
function seatRate() { // 평가 단추가 아래 스킬 단추를 가리지 않게 왼쪽 가장자리로 옮겨요
  const host = document.querySelector('playtest-kit'); rate = host && host.shadowRoot ? host.shadowRoot.querySelector('.open') : null;
  if (rate) rate.style.cssText = 'left:10px;right:auto;margin:0;bottom:auto;top:36%;height:34px;padding:0 14px;font-size:13px';
}
function showRate() { const h = ctx.mode === 'pick' || ctx.mode === 'rite' || !!(ctx.ui && ctx.ui.anyOpen); if (rate && h !== rateHid) { rateHid = h; rate.style.visibility = h ? 'hidden' : ''; } }
function kitEnd(result, D, secs, summary) { if (!bout) return; bout = null; kit('fightEnd', { result, seconds: Math.round(secs), cause: masterTitle(D), summary: { 직업: jobName(), 레벨: level(), ...summary } }); }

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
  scene, cam, renderer: gl, canvas: cv, root: $('ui'), mode: 'title', // mode: title 제목, pick 캐릭터 고르기, rite 전직 연출, field 들판(보스전도 여기서), end 끝
  hero: null, world: null, field: null, ui: null, fx: null, snd: null, trial: null, heroHp: 0,
  travel, farm, towerGo, towerQuit, openPick, choose, confirmPick, cancelPick, rebirth: () => openPick(0, true), bossBegin, bossOver, bossOff, heroDown, winDone,
  shake: (k) => { shakeK = Math.max(shakeK, k); },
  dressHero() { ctx.hero.setGear({ sword: lookOf('sword'), robe: lookOf('robe'), hat: lookOf('hat'), glove: lookOf('glove'), shoe: lookOf('shoe') }); if (ctx.hero.halo) ctx.hero.halo(S.way, S.job); }, // halo: 3차 전직부터 몸 둘레에 떠다니는 것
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
let blend = 0, blendT = 1, shakeK = 0, sway = 0, wide = 1;
const PITCH = (42 * Math.PI) / 180, FOV = 34;
function glide(secs) { from.p.copy(now.p); from.t.copy(now.t); from.fov = now.fov; blend = blendT = secs; }
function snapFocus() { focus.copy(ctx.hero.root.position); ahead.set(0, 0, 0); blend = 0; }
function fieldPose(o, dt) { // 남쪽 위에서 내려다봐요. 걷는 쪽을 조금 더 보여 주고, 보스전에서는 둘의 가운데를 봐요
  const h = ctx.hero.root.position, yaw = ctx.hero.root.rotation.y, v = Math.min(1, (ctx.hero.speed || 0) / 3), b = ctx.field && ctx.field.rivalAt ? ctx.field.rivalAt() : null;
  let ax = Math.sin(yaw) * 0.9 * v, az = Math.cos(yaw) * 1.3 * v; if (b) { const dx = b.x - h.x, dz = b.z - h.z, d = Math.hypot(dx, dz) || 1, k = Math.min(d * 0.48, 2.8) / d; ax = dx * k; az = dz * k; }
  ahead.x = damp(ahead.x, ax, b ? 2.4 : 1.6, dt); ahead.z = damp(ahead.z, az, b ? 2.4 : 1.6, dt); wide = damp(wide, b ? (view.portrait ? 1.22 : 1.14) : 1, 2, dt); // 보스전에서는 붉은 바닥이 다 보이게 물러나요
  focus.x = damp(focus.x, h.x + ahead.x, 5, dt); focus.y = damp(focus.y, h.y, 5, dt); focus.z = damp(focus.z, h.z + ahead.z, 5, dt);
  const d = fitDist(FOV, view.aspect, 6.4, 9.5) * wide, low = view.portrait ? 0.1 : 0.35;
  o.t.set(focus.x, focus.y + 0.7, focus.z + low); o.p.set(o.t.x, o.t.y + Math.sin(PITCH) * d, o.t.z + Math.cos(PITCH) * d); o.fov = FOV;
}
// 세로 화면에서는 위아래 판이 화면을 많이 가려요. 그림을 통째로 밀어서, 보이는 자리의 가운데에 주인공이 오게 해요. 제목에서는 내려서 제목 글자 자리에 하늘이 오게 해요
let slid = null, slidAt = 0, slidW = 0, slidH = 0, side = 0, sideAt = 0; // side: 가로 화면의 보스전에서는 오른쪽 아래 판이 붉은 바닥을 가리지 않게 왼쪽으로 밀어요
function slideView(raw) {
  const to = !view.portrait ? 0 : ctx.mode === 'title' ? -0.11 * view.h : ctx.mode === 'field' && !rite && view.bot0 > view.top0 + 90 ? clamp((view.h - view.top0 - view.bot0) / 2, -0.04 * view.h, 0.2 * view.h) : 0;
  slid = slid === null ? to : Math.abs(to - slid) < 0.2 ? to : damp(slid, to, 3, raw);
  const over = !view.portrait && ctx.mode === 'field' && !rite && ctx.field && ctx.field.rivalAt() ? 0.13 * view.w : 0; side = view.portrait ? 0 : Math.abs(over - side) < 0.2 ? over : damp(side, over, 2.4, raw);
  if (Math.abs(slid - slidAt) < 0.15 && Math.abs(side - sideAt) < 0.15 && view.w === slidW && view.h === slidH) return; slidAt = slid; sideAt = side; slidW = view.w; slidH = view.h;
  if (Math.abs(slid) < 0.2 && Math.abs(side) < 0.2) cam.clearViewOffset(); else cam.setViewOffset(view.w, view.h, side, slid, view.w, view.h);
}
function titlePose(o) { // 객잔 앞에 선 주인공과 불 켜진 창
  const h = ctx.hero.root.position, s = Math.sin(sway * 0.22) * 0.18;
  if (view.portrait) { o.p.set(h.x + 5.3 + s, 1.55, h.z + 4.7); o.t.set(h.x - 1.2, 2.15, h.z + 0.1); o.fov = 50; } else { o.p.set(h.x + 4.6 + s, 1.5, h.z + 4.6); o.t.set(h.x - 1.9, 1.75, h.z - 0.3); o.fov = 34; }
}
let pickCover = 0.55, coverTo = 0.55; // 세로 화면에서 고르는 창이 아래에서부터 덮는 몫
function pickPose(o) { // 나란히 선 셋. 세로 화면은 창 바로 위에, 가로 화면은 오른쪽에 서요. 나머지는 글이 있는 창이에요
  const h = ctx.world.start, y = ctx.world.groundY(h.x, h.z);
  if (view.portrait) { const tall = clamp(2.15 / Math.max(0.16, 0.92 - pickCover), 5.2, 10); o.p.set(h.x + 5.3, y + 1.55, h.z + 4.7); o.t.set(h.x, y + (0.51 - pickCover) * tall, h.z); o.fov = 2 * Math.atan(tall / 14.54) * 57.3; } else { o.p.set(h.x + 4.6, y + 1.5, h.z + 4.6); o.t.set(h.x - 0.95, y + 0.95, h.z + 0.95); o.fov = 34; }
}
function ritePose(o, dt) { // 들판과 같은 쪽에서 내려다보되 더 낮고 가까이. 빛이 터지면 물러나며 넓게 보여 줘요
  const h = ctx.hero.root.position, big = rite.t > RITE_AT; rite.wide = damp(rite.wide, big ? 5 + rite.job * 0.22 : 3.5, big ? 5 : 1.6, dt);
  const d = fitDist(FOV, view.aspect, rite.wide, rite.wide * 1.45), a = 0.6; o.t.set(h.x, rite.y + 0.95, h.z + (view.portrait ? 0.35 : 0)); o.p.set(o.t.x, o.t.y + Math.sin(a) * d, o.t.z + Math.cos(a) * d); o.fov = FOV;
}
function camera(dt, raw) {
  sway += raw;
  const near = ctx.mode === 'title' || ctx.mode === 'pick';
  if (ctx.mode === 'title') titlePose(pose); else if (ctx.mode === 'pick') pickPose(pose); else if (rite) ritePose(pose, dt); else fieldPose(pose, dt);
  if (blend > 0) {
    blend -= raw; const k = clamp(1 - blend / blendT, 0, 1), e = k * k * (3 - 2 * k);
    now.p.lerpVectors(from.p, pose.p, e); now.t.lerpVectors(from.t, pose.t, e); now.fov = lerp(from.fov, pose.fov, e);
  } else { now.p.copy(pose.p); now.t.copy(pose.t); now.fov = pose.fov; }
  cam.position.copy(now.p);
  const far = now.p.distanceTo(now.t);
  if (shakeK > 0.0006) { const m = shakeK * Math.max(1, far / 6); cam.position.x += (Math.random() - 0.5) * 2 * m; cam.position.y += (Math.random() - 0.5) * 2 * m; shakeK *= Math.exp(-9 * raw); } else shakeK = 0;
  cam.lookAt(now.t);
  if (Math.abs(cam.fov - now.fov) > 0.01) { cam.fov = now.fov; cam.updateProjectionMatrix(); }
  slideView(raw);
  cam.updateMatrixWorld();
  if (scene.fog && scene.fog.isFog) { const n = near ? 14 : far * 0.95, f = near ? 74 : far + 44; scene.fog.near = n; scene.fog.far = f; }
}

// ───────── 땅과 하늘: 스테이지마다 땅이 하나씩이에요 ─────────
// 때(mood 0 낮 ~ 1 밤)와 바람 소리(air)와 흩날리는 것(fall)은 그 땅이 알려 줘요. 7지역부터는 표(STAGES의 land)에 적힌 것이 먼저예요
const warm = new THREE.Color('#ffd9a6'), cold = new THREE.Color('#93b4e6'), rim = new THREE.Color();
let landed = -1; // 지금 보이는 땅이 몇째 스테이지의 것인지
const sky = () => { const L = (ctx.world && ctx.world.land) || {}, o = (STAGES[landed] && STAGES[landed].land) || L; return { mood: rising() ? lightAt(arena.floor).mood : arena.on ? 0.95 : o.mood ?? L.mood ?? 0.1, air: arena.on ? 'night' : o.air || L.air || 'birds', fall: o.fall ?? L.fall ?? 'leaf' }; }; // 탑 안은 어느 땅이든 밤이에요
function settle(i) { // 땅을 바꿔요. 주인공을 옮기기 전에 불러야 포탈과 보스 자리가 맞아요. 0번 땅에는 객잔 마당이 딸려 있어요
  if (i === landed) return; landed = i; const st = STAGES[i], at = st.land ? st.land.like : i; // 제 땅이 없는 스테이지는 닮은 땅을 빌려 써요
  try { if (ctx.world.setTheme) ctx.world.setTheme(Math.floor(at / PER), at % PER, i); } catch (e) { report(e, '땅 바꾸기'); }
  land.i = i; land.zone = st.zone; land.yard = !!(ctx.world.land && ctx.world.land.yard);
  if (ctx.fx) ctx.fx.leaves(sky().fall); if (ctx.field) ctx.field.remap(); mood = -1; moodSet = -1;
}
let mood = -1, moodSet = -1;
const haze = { k: 0, set: 0, sky: new THREE.Color(), sun: new THREE.Color(), to: new THREE.Color() }; // 탑을 오를수록 물드는 하늘(climb.js의 LIGHT)
function tinge(raw, cut) { // 다섯 층마다 빛깔이 천천히 넘어가요. 탑을 나오면(cut) 바로 걷혀요. setMood가 제 빛으로 되돌려 놓은 다음에 불러야 깜박이지 않아요
  if (!ctx.world || !ctx.world.haze) return; const L = rising() ? lightAt(arena.floor) : null, e = cut || haze.k < 0.004 ? 1 : 1 - Math.exp(-0.9 * raw);
  if (L) { haze.sky.lerp(haze.to.set(L.sky), e); haze.sun.lerp(haze.to.set(L.sun), e); } const want = L ? L.k : 0; haze.k = cut ? want : damp(haze.k, want, 0.9, raw); if (Math.abs(haze.k - want) < 0.003) haze.k = want;
  if (haze.k > 0 || haze.set > 0) { haze.set = haze.k; ctx.world.haze(haze.sky, haze.sun, haze.k); }
}
function dusk(raw) {
  const want = sky().mood; mood = mood < 0 ? want : damp(mood, want, 0.35, raw);
  if (Math.abs(mood - moodSet) < 0.004) return; moodSet = mood;
  if (ctx.world && ctx.world.setMood) ctx.world.setMood(mood);
  rim.copy(warm).lerp(cold, mood); setRim('#' + rim.getHexString(), 0.36);
}
// 악몽과 지옥의 보스와 싸우는 동안: 해와 하늘과 안개가 보랏빛이나 검붉은 빛으로 가라앉았다가, 싸움이 어떻게 끝나든 제 빛으로 돌아와요
let gloom = 0, gloomD = 1, lights = null; const ink = new THREE.Color();
function abyss(raw, snap) { // snap: 자리를 옮긴 바로 뒤라 차츰 바꾸지 않아요
  const d = (ctx.mode === 'field' && ctx.field && ctx.field.deep) || 0, was = gloom; if (d) gloomD = d;
  gloom = snap ? (d ? 1 : 0) : clamp(gloom + (d ? raw / DEPTH.fade[0] : -raw / DEPTH.fade[1]), 0, 1); if (!gloom && !was) return;
  ctx.world.setMood(mood); rim.copy(warm).lerp(cold, mood); if (gloom) rim.lerp(ink.set(DEPTH.flame[gloomD]), 0.7 * gloom); setRim('#' + rim.getHexString(), 0.36 + 0.24 * gloom); gl.toneMappingExposure = 1.1 * (ctx.dim || 1) * (1 - DEPTH.dusk[gloomD].lens * gloom); if (!gloom) return; // 제 빛을 먼저 깔고 그 위에 물들여요
  if (!lights) lights = { sun: scene.children.find((o) => o.isDirectionalLight), sky: scene.children.find((o) => o.isHemisphereLight) };
  const C = DEPTH.dusk[gloomD], k = gloom * gloom * (3 - 2 * gloom), a = C.k * k, { sun, sky: dome } = lights;
  if (sun) { sun.color.lerp(ink.set(C.sun), a); sun.intensity *= 1 - C.dim * k; } if (dome) { dome.color.lerp(ink.set(C.sky), a); dome.groundColor.lerp(ink.set(C.soil), a); dome.intensity *= 1 - C.dim * 0.5 * k; }
  if (scene.fog) scene.fog.color.lerp(ink.set(C.fog), a); if (scene.background && scene.background.isColor) scene.background.lerp(ink.set(C.fog), a);
}
const airNow = () => { if (ctx.snd) ctx.snd.amb(sky().air); };

// ───────── 장면 바꾸기 ─────────
let veiling = false, started = false, autosave = 0, away = 0;
function veil(fn, light) { // 먹빛으로 덮고, 그 사이에 자리를 바꿔요. light면 먹빛 대신 흰빛(다시 태어날 때)
  if (veiling) return false; veiling = true; veilEl.style.background = light ? '#fff4d8' : ''; veilEl.classList.add('on');
  setTimeout(() => {
    try { fn(); } catch (e) { report(e, '장면 바꾸기'); }
    requestAnimationFrame(() => requestAnimationFrame(() => { veilEl.classList.remove('on'); veiling = false; }));
  }, 240);
  return true;
}
function setMode(m) { ctx.mode = m; if (ctx.ui) ctx.ui.mode(m); kit('setIdle', m === 'title' || m === 'end' || m === 'pick' || m === 'rite'); }
function snapStart() { focus.copy(ctx.hero.root.position); ahead.set(0, 0, 0); }
function place3(x, z, yaw) { const r = ctx.hero.root; r.position.set(x, ctx.world.groundY(x, z), z); r.rotation.y = yaw; ctx.hero.loop('idle'); }
const fullHp = () => { ctx.heroHp = heroStats().hp; };
// 고른 스테이지의 포탈 앞(boss면 보스 앞)에 세우고 바로 사냥을 열어요. 제목에서 들어올 때, 캐릭터를 처음 고른 뒤, 스테이지를 옮길 때, 쓰러졌다 일어날 때 불러요
function landHero(boss = false) {
  settle(stageNow().i); const at = (boss && ctx.field.bossSpot()) || ctx.field.padOf(); place3(at.x, at.z, Math.PI);
  if (ctx.mode !== 'field') setMode('field'); ctx.field.enter(); ctx.field.warp(); mood = -1; snapFocus(); save(); airNow();
}

// 지역 이동: 포탈에서 고른 스테이지로. toBoss면 그 스테이지의 보스 앞에 내려서 바로 싸워요
function travel(i, toBoss = false) { // 막는 것은 앞 보스뿐이에요. 레벨은 보지 않아요
  if (ctx.mode !== 'field' || !STAGES[i]) return false;
  const why = stageLock(i); if (why) { ctx.ui.toast(why); return false; }
  if (!veiling) { ctx.field.warp(); if (ctx.snd) ctx.snd.play('portal', { gain: 0.7 }); }
  return veil(() => {
    ctx.ui.closeAll(); ctx.field.leave(); if (!won) bossOff(); ctx.trial.end(); if (i !== S.stage) S.fell = 0; S.stage = i; landHero(toBoss); // 탑 안에서 옮겨 가면 탑은 거기서 끝이에요
    ctx.ui.zone(STAGES[i].name); ctx.ui.refresh();
    if (toBoss) setTimeout(() => { if (ctx.mode === 'field') ctx.field.challenge(); }, 250);
  });
}

function farm(i) { // 도감의 '파밍하러 가기': 그 스테이지로 가서 자동으로 사냥해요. 벌써 거기 있으면 창만 닫고 사냥을 켜요
  if (ctx.mode !== 'field' || !STAGES[i]) return; const why = stageLock(i); if (why) { ctx.ui.toast(why); return; }
  const here = S.stage === i && land.i === i && zoneAt(ctx.hero.root.position.z) >= 0 && !arena.on; S.auto = true; save(); ctx.ui.closeAll(); if (!here) { travel(i); return; }
  ctx.ui.toast('자동 사냥 시작', 1.4); ctx.ui.refresh();
}

// ───────── 무한의 탑 ─────────
// 지금 땅의 한가운데에 서서 밤이 되고, 층마다 몰려오는 적을 잡아요(trial_run.js). 쓰러지거나 나오면 포탈 앞으로 돌아와요. 깬 층은 그 자리에서 저장돼요
function towerGo() { // 이동 창의 '무한의 탑'
  if (ctx.mode !== 'field' || arena.on || veiling || ctx.field.owed) return false;
  if (ctx.field.busy) { ctx.ui.toast('지금은 입장할 수 없습니다'); return false; } // 보스전 중이거나 쓰러져 있어요
  ctx.field.warp(); if (ctx.snd) ctx.snd.play('portal', { gain: 0.7 });
  return veil(() => {
    ctx.ui.closeAll(); ctx.field.leave(); bossOff(); settle(stageNow().i); ctx.trial.begin();
    const at = ctx.field.mid(); place3(at.x, at.z, Math.PI); fullHp(); ctx.field.enter(); ctx.field.warp(); mood = -1; snapFocus(); airNow();
    ctx.ui.zone(`무한의 탑 ${arena.floor}층`); ctx.ui.refresh();
  });
}
let quitting = false;
function towerQuit() { // 스스로 나와요
  if (!arena.on || ctx.mode !== 'field' || quitting) return false;
  const mine = rise.held, go = () => { quitting = false; if (!arena.on || ctx.mode !== 'field' || rise.held !== mine) return; veil(() => { const end = rising() ? ctx.trial.word() : ''; ctx.ui.closeAll(); ctx.field.leave(); ctx.trial.end(); landHero(); ctx.ui.zone(stageNow().name); if (end) ctx.ui.toast(end, 2.6); ctx.ui.refresh(); }); };
  if (!rising() || !rise.held.length) { go(); return true; } quitting = true; ctx.ui.closeAll(); ctx.ui.climbOff(); ctx.trial.fade(); setTimeout(go, 500 + 200 * rise.held.length); return true; // 쌓은 혼이 하나씩 흩어진 다음에 나가요
}

// ───────── 보스전 앞뒤 ─────────
const opened = (i) => { if (STAGES[i] && ctx.ui && ctx.ui.log) ctx.ui.log('스테이지 개방', STAGES[i].name, '#ffe08a'); };
const deepened = (D) => { const d = deepNext(D.stage); if (d && d > (D.deep || 0)) ctx.ui.log(`${DEPTH.name[d]} 개방`, STAGES[D.stage].boss.name, DEPTH.ink[d]); }; // 이겨서 다음 단계가 열렸어요
const full30 = () => S.job * JOB_LV + level(); // 순위에 올리는 수: 전직까지 더한 레벨
let won = null; // 이기고 아직 닫지 않은 결과: { D, first, secs }
function bossBegin(D) { if (D.rival || D.trial) return; bout = D; kit('fightStart'); track('boss_start', { who: masterTitle(D) }); }
function bossOff() { if (bout) kitEnd('quit', bout, 0, {}); } // 싸우다 말고 멀리 떠났어요
function bossOver(D, ok, secs = 0) { // 진 것은 heroDown으로 와요
  if (D.trial) { ctx.trial.bossDown(); return; } // 탑의 고수. 상은 층을 깬 것으로 줘요
  if (D.rival) { // 난입 고수. 창 없이 왼쪽 알림으로만 알리고 사냥을 이어 가요
    const r = rivalPrize(D), i = RIVALS.findIndex((R) => R.name === D.name), n = mateWon(i); ctx.dressHero(); fullHp(); save();
    if (n) { const [id, v] = mateGive(i), word = n > 1 ? `${D.name} ${n}성` : `${D.name} 합류`; ctx.ui.zone(word); ctx.ui.log(n > 1 ? '동료 성장' : '동료 합류', D.name, D.mate.c, `${OPT[id].name} +${Math.round(v * 100)}%`); } // 처음 이기면 동료가 되고, 거듭 이기면 별이 붙어요
    for (const g of r.gears) { ctx.ui.gear(g); if (g.done) ctx.ui.log('도감 완성', g.book, '#f3d48a'); } ctx.ui.log('은자 획득', '', '', `+${fmtNum(r.coin)}`); ctx.ui.log('심득 획득', '', '', `+${fmtNum(r.xin)}`); ctx.ui.refresh(); track('rival_win', { who: masterTitle(D) }); return;
  }
  const first = firstWin(D); if (D.deep) deepWon(D, autoBoss()); else if (first) S.top = Math.min(STAGES.length, D.stage + 1);
  const r = givePrize(D, first); S.duels++; won = { D, first, secs }; ctx.dressHero(); fullHp(); save();
  track('boss_win', { who: masterTitle(D), secs: Math.round(secs), first: first ? 1 : 0 }); pf('submitScore', full30());
  if (D.deep) { ctx.ui.win(D, autoBoss() ? { ...r, first: false } : r, secs); return; } // 보스 자동 진행 중이면 창 없이 알림만 띄우고 이어 사냥해요
  if (first && autoBoss() && D.stage < STAGES.length - 1) { // 보스 자동 진행: 창 없이 알림만 띄우고 다음 스테이지로 가서 이어 사냥해요
    for (const g of r.gears) { ctx.ui.gear(g); if (g.done) ctx.ui.log('도감 완성', g.book, '#f3d48a'); }
    ctx.ui.log('스테이지 클리어', `${STAGES[D.stage].no} ${STAGES[D.stage].name}`, '#ffe08a'); ctx.ui.log('은자 획득', '', '', `+${fmtNum(r.coin)}`); ctx.ui.log('심득 획득', '', '', `+${fmtNum(r.xin)}`); setTimeout(() => winDone(true), 0); return;
  }
  ctx.ui.win(D, r, secs);
}
function winDone(next) { // 이긴 창을 닫았어요. next면 다음 스테이지로
  const w = won; won = null; if (!w) return;
  kitEnd('win', w.D, w.secs, { 스테이지: STAGES[w.D.stage].name });
  if (w.first) setTimeout(() => deepened(w.D), w.D.deep ? 200 : 1100); if (w.D.deep) return;
  if (w.first && w.D.stage === PER - 1) pf('askReview');
  if (w.first && w.D.stage === STAGES.length - 1) { setMode('end'); ctx.ui.end({ secs: S.secs, masks: S.masks, duels: S.duels, lost: S.lost }); return; }
  const i = w.D.stage + 1, go = next && !!STAGES[i] && travel(i); if (w.first) setTimeout(() => opened(i), go ? 900 : 150); // 옮겨 가면 도착한 뒤에 알려요
}
function heroDown(D, left = 0, secs = 0, drop = false) { // 잃는 것 없이 그 지역 포탈 앞에서 체력을 채우고 다시 서요
  const tw = arena.on === 'tower' ? arena.floor : 0; // 탑에서 쓰러졌으면 그 층. 탑은 거기서 끝나고 깬 층까지는 남아요
  const go = () => {
    if (ctx.mode === 'pick' || rite) return; // 쓰러지자마자 전직 화면을 열었어요. 돌아올 때 체력을 채워요
    const pct = Math.max(1, Math.ceil(left * 100)), again = D && !D.rival && !D.trial && S.near[0] === D.stage && (S.near[2] || 0) === (D.deep || 0), best = again && pct < S.near[1];
    if (D && !D.rival && !D.trial) { S.lost++; if (!again || best) S.near = D.deep ? [D.stage, pct, D.deep] : [D.stage, pct]; }
    const end = rising() ? ctx.trial.word() : ''; ctx.ui.closeAll(); ctx.field.leave(); ctx.trial.end(); fullHp(); landHero();
    if (tw) { ctx.ui.toast(end || `무한의 탑 ${tw}층 실패`, end ? 2.6 : undefined); ctx.ui.refresh(); return; }
    if (D) ctx.ui.toast(`${D.rival ? '난입 고수' : '보스'} 체력 ${pct}% 남음${best ? ' | 최고 기록' : ''}`); else if (drop) ctx.ui.toast(`${stageNow().name} 사냥터로 이동`);
    ctx.ui.refresh();
    if (D && D.rival) track('rival_lose', { who: masterTitle(D) }); else if (D) { track('boss_lose', { who: masterTitle(D), secs: Math.round(secs) }); kitEnd('lose', D, secs, { 남은체력: Math.ceil(left * 100) }); }
  };
  if (!veil(go)) setTimeout(go, 300);
}

// ───────── 캐릭터 고르기, 전직, 환생 ─────────
// 객잔 앞에 고를 수 있는 캐릭터들이 나란히 서고(처음에는 셋, 내공 상점에서 열면 열까지. 고른 캐릭터의 양옆 둘씩만 세워요), 고른 캐릭터가 가운데로 나와 자기 무공을 되풀이해 보여요
const SHOW = { sword: ['slashR', 'slashL', 'spin'], poison: ['palm'], dart: ['throw'] }, SIDE = { x: 0.663, z: -0.748 }, BACK = { x: -0.748, z: -0.663 };
const SEEN = 2; // 양옆으로 이만큼만 세워요. 열이 다 서면 좁은 화면을 벗어나고 폰이 버거워요
const crew = []; let order = LINE_IDS.slice(0, 3), pickJob = -1, again = false, chosen = LINE_IDS[0], showT = 0, showN = 0, wasAt = 0; // order: 지금 고를 수 있는 갈래들. pickJob: 고르는 직업 단계. 고르는 중이 아니면 -1. again: 환생하러 고르는 중인지. wasAt: 고르러 오기 전에 있던 땅
const slotOf = (i) => { const n = Math.max(3, order.length), side = Math.floor((n - 1) / 2); return ((i - order.indexOf(chosen) + n + side) % n) - side; }; // 가운데가 0, 양옆이 -1과 1, 그 바깥이 -2와 2
function spotOf(i, out) { const h = ctx.world.start, k = slotOf(i), b = k ? 0.2 + Math.abs(k) * 0.4 : -0.55, w = k * (Math.abs(k) > 1 ? 0.8 : 0.85); out.x = h.x + SIDE.x * w + BACK.x * b; out.z = h.z + SIDE.z * w + BACK.z * b; return out; }
function castCrew() { // 보일 자리에 드는 캐릭터만 인형으로 세우고, 벗어난 것은 치워요
  order.forEach((id, i) => {
    const on = Math.abs(slotOf(i)) <= SEEN, n = crew.findIndex((c) => c.id === id);
    if (!on && n >= 0) { const c = crew.splice(n, 1)[0]; scene.remove(c.fig.root); c.fig.dispose(); }
    if (!on || n >= 0) return;
    const fig = makeFigure({ hero: true, mask: null, weapon: 'sword', hat: 'band' }), at = spotOf(i, {}), job = pickJob; fig.setGear(classLook(id, job)); if (fig.halo) fig.halo(id, job);
    fig.root.position.set(at.x, ctx.world.groundY(at.x, at.z), at.z); fig.root.rotation.y = 0.845; fig.loop('idle'); scene.add(fig.root); crew.push({ id, fig });
  });
}
function clearCrew() { for (const c of crew.splice(0, crew.length)) { scene.remove(c.fig.root); c.fig.dispose(); } }
function openPick(job = S.job + 1, re = false) { // re면 환생이에요. 레벨 1의 첫 직업을 골라요
  if (pickJob >= 0 || veiling || ctx.mode === 'end') return false;
  if (re ? !canReborn() : job > 0 ? !capped() || job !== S.job + 1 : !!S.way) return false;
  if (ctx.mode === 'rite') return false;
  if (ctx.field.fighting) { ctx.ui.toast(`보스전 중에는 ${re ? '환생' : '전직'}할 수 없습니다`); return false; }
  if (ctx.field.owed) return false; // 막 이긴 보스의 상이 먼저예요. 이긴 창이 고르는 화면 위에 뜨지 않게
  return veil(() => {
    ctx.ui.closeAll(); ctx.field.leave(); bossOff(); ctx.trial.end(); wasAt = Math.max(0, landed); settle(0); pickJob = job; again = re; order = LINE_IDS.filter((id) => wayOpen(id)); chosen = order.includes(S.way) ? S.way : order[0]; showT = 0.7; showN = 0; ctx.hero.root.visible = false;
    castCrew();
    setMode('pick'); blend = 0; mood = -1; pickCover = coverTo = ctx.ui.pick(job, chosen, re) || 0.55;
    if (ctx.snd && (job > 0 || re)) ctx.snd.play('gong', { gain: 0.5 }); setTimeout(() => { if (ctx.mode === 'pick') hail(); }, 350);
  }, job > 0 || re);
}
function hail() { const at = spotOf(order.indexOf(chosen), {}); if (ctx.fx) ctx.fx.burst(V(at.x, ctx.world.groundY(at.x, at.z) + 0.05, at.z), { color: LINES[chosen].color, size: 1.8, secs: 0.7 }); } // 고른 캐릭터의 발밑에서 빛이 솟아요
function choose(id) {
  if (ctx.mode !== 'pick' || !order.includes(id) || id === chosen) return;
  chosen = id; showT = 0.45; showN = 0; castCrew(); if (ctx.snd) ctx.snd.play('page', { gain: 0.6 }); coverTo = ctx.ui.pick(pickJob, id, again) || coverTo; hail();
}
const spot = { x: 0, z: 0 };
function pickStep(dt) {
  pickCover = damp(pickCover, coverTo, 7, dt);
  crew.forEach((c) => {
    const r = c.fig.root, at = spotOf(order.indexOf(c.id), spot); r.position.x = damp(r.position.x, at.x, 9, dt); r.position.z = damp(r.position.z, at.z, 9, dt); r.position.y = ctx.world.groundY(r.position.x, r.position.z);
    r.rotation.y = damp(r.rotation.y, Math.atan2(cam.position.x - r.position.x, cam.position.z - r.position.z), 8, dt);
    c.fig.loop(c.id === chosen ? 'ready' : 'idle'); c.fig.speed = 0;
  });
  if ((showT -= dt) <= 0) { showT = 1.6; coverTo = ctx.ui.pick(pickJob, chosen, again) || coverTo; const c = crew.find((q) => q.id === chosen); if (c) showOff(c); }
  for (const c of crew) c.fig.update(dt);
}
function showOff(c) { // 고른 캐릭터가 그 직업의 무공을 되풀이해 보여요. 전직할수록 크고 화려해요
  const job = Math.max(0, pickJob);
  if (WAYS[c.id]) { const r = c.fig.root; WAYS[c.id].show({ fx: ctx.fx, snd: ctx.snd, color: tint(c.id, job), fig: c.fig, job, out: (d, k, h) => { const x = Math.sin(r.rotation.y), z = Math.cos(r.rotation.y), p = r.position; return V(p.x + x * d + z * k, p.y + h, p.z + z * d - x * k); } }); return; }
  const list = SHOW[c.id], clip = list[showN++ % list.length], r = c.fig.root, x = Math.sin(r.rotation.y), z = Math.cos(r.rotation.y), p = r.position; c.fig.play(clip, { wind: 0.2 });
  setTimeout(() => {
    if (ctx.mode !== 'pick' || !crew.includes(c) || !ctx.fx) return; const fx = ctx.fx, s = ctx.snd, color = job > 2 ? tint(c.id, job) : LINES[c.id].color, front = V(p.x + x * 0.55, p.y + 1.05, p.z + z * 0.55), out = (d, k, h) => V(p.x + x * d + z * k, p.y + h, p.z + z * d - x * k); // out: 앞으로 d, 옆으로 k, 높이 h
    if (c.id === 'sword') {
      fx.slash(front, { angle: clip === 'slashL' ? 2.7 : 0.4, size: (clip === 'spin' ? 2.2 : 1.6) + job * 0.4, color, secs: 0.25 }); if (s) s.play('swing', { gain: 0.35 });
      if (job === 1 && clip === 'spin') fx.petals(front, { n: 18, r: 1.6, secs: 1.1 }); // 매화
      if (job > 1) for (let k = -1; k < 2; k++) fx.sword(out(-0.4, k * 0.6, 2.3), out(2.4, k * 0.7, 0.9), { secs: 0.22, color }); // 떠 있던 검이 날아가요
    }
    else if (c.id === 'poison') {
      fx.smoke(front, { n: 9, color: '#8fd05a' }); fx.ring(front, { color, size: 1.3 + job * 0.5, secs: 0.35 }); if (s) s.play('palm', { gain: 0.35 });
      if (job) fx.cloud(out(0, 0, 0.06), { r: 0.9 + job * 0.5, secs: 1.5, color: '#8fd05a' }); if (job > 1) fx.splash(out(0.9, 0, 0.1), { color, size: 1.6 });
    }
    else { for (let k = -1 - job; k <= 1 + job; k++) fx.dart(c.fig.palm, out(3.2, k * 0.5, 1.1), { secs: 0.22, color }); if (s) s.play('throw', { gain: 0.35 }); }
    if (job > 2) flair(c, job, out, color);
  }, 200);
}
const has = (n) => !!ctx.fx && typeof ctx.fx[n] === 'function', can = (n, ...a) => { if (has(n)) return ctx.fx[n](...a); return null; }; // fx에 그 효과가 없으면 건너뛰어요
function flair(c, job, out, color) { // 3차부터는 고르는 화면에서도 그 단계의 큰 것을 작게 보여요
  const r = c.fig.root;
  if (job === 3) { if (c.id === 'poison') can('snake', out(0.2, 0, 1), out(2.6, 0.3, 0.7), { secs: 0.5, color }); else can('orbit', r, { kind: c.id === 'sword' ? 'sword' : 'knife', n: 4, r: 0.95, y: 0.9, secs: 1.3, color, size: 0.7 }); }
  else if (job === 4) { if (c.id === 'dart') for (const k of [-0.8, 0.8]) can('shade', out(-0.2, k, 0), r.rotation.y, { secs: 0.8, color }); else can('dragon', out(-0.6, 0.4, 0.4), r.rotation.y, { kind: 'dragon', long: 5, secs: 0.9, size: 0.45, color }); }
  else can('giant', out(-1.3, 0, 0), { kind: c.id === 'sword' ? 'sword' : c.id === 'poison' ? 'orb' : 'wheel', size: c.id === 'sword' ? 3.2 : 1.8, secs: 0.35, stay: 0.6, color });
}
function closePick() { clearCrew(); pickJob = -1; again = false; ctx.ui.closePick(); ctx.hero.root.visible = true; }
function confirmPick() { // 고른 캐릭터로 다시 태어나요. 레벨 1과 새 스킬 넷으로 시작해요. 처음 고르면 바로 사냥터에 서고, 전직과 환생은 마당에서 연출을 본 뒤에 사냥터로 가요. 전직이면 장비와 은자가 그대로고, 환생이면 장비도 처음부터예요
  if (ctx.mode !== 'pick') return;
  const re = again, first = pickJob === 0 && !re, id = chosen;
  veil(() => {
    const got = re ? reborn(id) : 0; if (re ? !got : !(first ? takeWay(id) : takeJob(id))) { closePick(); backToField(); return; }
    if (ALL && !first && !re) outfit(S.job, JOB_LV);
    const i = S.job * PER, why = first || re ? '' : stageLock(i); if (!first && !re && !why && S.stage < i) S.stage = i; // 더 높은 데를 골라 두었으면 지켜요. 앞 지역의 보스가 남았으면 거기부터 마저 이겨야 해요
    closePick(); if (first) { firstBlade(); ctx.dressHero(); } fullHp(); const st = ctx.world.start; place3(st.x, st.z, 0.845);
    mood = -1; save(); airNow(); track(re ? 'rebirth' : first ? 'way_pick' : 'job_up', { way: id, job: S.job, re: S.re });
    if (!first) { if (!re) pf('submitScore', full30()); beginRite(why, got); return; }
    landHero(); ctx.field.ascend(jobName(), LINES[id].color); ctx.ui.zone(jobName()); ctx.ui.refresh(); // 직업 이름이 크게 뜨고, 그 자리에서 사냥이 시작돼요
    away = 0; // 처음 고르는 사람은 자리를 비운 몫이 없어요
  }, true);
}

// ───────── 전직 연출 ─────────
// 빛기둥 속에서 떠오르고, 빛이 터지며 새 모습이 되고, 내려오면 새 스킬 넷을 하나씩 보여요. 들판은 끝난 뒤에 열려요(field.enter). 5초 안에 끝나고, 누르면 바로 넘어가요
const RITE_AT = 0.95, SHOWS = 1.75; // 겉모습이 바뀌는 때, 첫 스킬을 보여 주는 때(초)
let rite = null, pillar = null, riteEl = null; // rite: { t, job, id, color, y: 땅 높이, wide: 보이는 폭, n: 모인 물결 수, shown: 보여 준 스킬 수, half: 겉모습을 바꿨는지, land: 내려섰는지, why, skip, got: 환생이면 얻은 내공력 }. 환생은 3차 전직만큼 화려하게 보여요
const rp = V(); // 발밑
function makePillar() { // 겹친 빛기둥 둘. 한 번만 만들어요
  const g = new THREE.CylinderGeometry(1, 1, 1, 24, 1, true); g.translate(0, 0.5, 0); const n = g.attributes.position.count, c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.fill(g.attributes.position.getY(i) > 0.5 ? 0 : 1, i * 3, i * 3 + 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); // 위로 갈수록 사라져요
  const one = () => { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, fog: false })); m.frustumCulled = false; m.visible = false; m.renderOrder = 6; scene.add(m); return m; };
  pillar = [one(), one()];
}
function makeRiteEl() {
  const st = document.createElement('style'); st.textContent = `
#rite{position:fixed;inset:0;z-index:4;display:none;touch-action:none;color:#fff;text-align:center}
#rite.on{display:block}
#rite .fl{position:absolute;inset:0;background:radial-gradient(circle at 50% 48%,#fff 0,#fff3cf 45%,var(--rc) 100%);opacity:0}
#rite .nm{position:absolute;left:0;right:0;top:calc(var(--st,0px) + 13%);opacity:0;text-shadow:0 2px 0 #1a0f06,0 0 14px rgba(0,0,0,.75)}
#rite .nm em{display:block;font-style:normal;font-size:18px;letter-spacing:.12em;color:#fff}
#rite .nm b{display:block;font-family:var(--fh);font-weight:700;font-size:min(calc(58px + var(--rj)*7px),24vw);line-height:1.15;letter-spacing:.06em;color:#ffe08a;text-shadow:0 2px 0 #4a2a08,0 4px 10px rgba(0,0,0,.7),0 0 26px var(--rc)}
#rite .sk{position:absolute;left:0;right:0;bottom:calc(var(--sb,0px) + 9%);display:flex;justify-content:center;gap:10px;opacity:0}
#rite .sk div{width:76px}
#rite .sk i{display:grid;place-items:center;height:60px;border:3px solid #6d4c1c;border-radius:4px;background:linear-gradient(#2b2119,#15100c);box-shadow:inset 0 0 12px #000,0 2px 6px rgba(0,0,0,.6);color:#6f6251}
#rite .sk svg{width:58px;height:36px;overflow:visible}
#rite .sk b{display:block;margin-top:5px;font-family:var(--fh);font-weight:700;font-size:16px;color:#ffe08a;white-space:nowrap;opacity:0;text-shadow:0 1px 3px #000,0 0 6px #000}
#rite .sk .on i{border-color:#ffd566;color:var(--rc);box-shadow:inset 0 0 14px #000,0 0 16px var(--rc)}
#rite .sk .on b{opacity:1}
@media (max-height:480px){#rite .nm{top:4%}#rite .nm b{font-size:44px}#rite .sk{bottom:4%}}`;
  document.head.appendChild(st); riteEl = document.createElement('div'); riteEl.id = 'rite';
  riteEl.innerHTML = '<div class="fl"></div><div class="nm"><em></em><b></b></div><div class="sk">' + '<div><i></i><b></b></div>'.repeat(4) + '</div>'; document.body.appendChild(riteEl);
  riteEl.addEventListener('pointerdown', (e) => { e.preventDefault(); if (rite && rite.t > 0.35) rite.skip = true; });
}
const moveEl = (q, frames, ms, o) => { const e = riteEl.querySelector(q); if (e && e.animate) e.animate(frames, { duration: ms, fill: 'both', ...o }); };
function beginRite(why, got = 0) {
  if (!pillar) makePillar(); if (!riteEl) makeRiteEl();
  const r = ctx.hero.root; rite = { t: 0, job: got ? 3 : S.job, got, id: S.way, color: tint(), y: r.position.y, wide: 3.9, n: 0, shown: 0, why, skip: false, half: false, land: false };
  rp.copy(r.position); blend = 0; snapStart(); setMode('rite');
  const s = riteEl.style; s.setProperty('--rc', rite.color); s.setProperty('--rj', rite.job);
  for (const e of riteEl.querySelectorAll('.fl,.nm,.sk')) for (const a of e.getAnimations ? e.getAnimations() : []) a.cancel();
  riteEl.querySelector('.nm em').textContent = got ? `환생 ${S.re}회` : `${rite.job}차 전직`; riteEl.querySelector('.nm b').textContent = jobName();
  [...riteEl.querySelectorAll('.sk>div')].forEach((e, i) => { const m = skillOf(i); e.className = ''; e.firstChild.innerHTML = skPic(m); e.lastChild.textContent = m.name; });
  riteEl.classList.add('on'); for (const m of pillar) { m.material.color.set(rite.color); m.position.copy(rp); m.visible = true; }
  if (ctx.snd) { ctx.snd.play('ascend', { gain: 0.9 }); ctx.snd.play('portal', { gain: 0.5, rate: 0.8 }); }
}
const SCALE_AT = [0, 0.14, 0.3, 0.46, 0.62, 0.76]; // 모여드는 물결의 때
function riteStep(dt) {
  const R = rite, r = ctx.hero.root, t = (R.t += dt), j = R.job; if (R.skip || t > 4.85) { endRite(); return; }
  const up = 0.55 + j * 0.16, k = t < RITE_AT ? t / RITE_AT : t < 1.25 ? 1 : clamp(1 - (t - 1.25) / 0.32, 0, 1), lift = t < RITE_AT ? k * k * (3 - 2 * k) : k * k; // 떠올랐다가 툭 내려서요
  r.position.y = R.y + up * lift; if (t < RITE_AT) r.rotation.y = 0.845 + 6.2832 * lift; else r.rotation.y = 0.845; ctx.hero.speed = 0;
  const glow = t < RITE_AT ? 0.25 + 0.6 * k : Math.max(0, 1 - (t - RITE_AT) / 1.3), w = (0.42 + j * 0.09) * (t < RITE_AT ? 1.15 - 0.35 * k : 1 + (t - RITE_AT) * 0.9), high = (3 + j * 1.6) * Math.min(1, t / 0.4);
  pillar[0].scale.set(w, high, w); pillar[1].scale.set(w * 1.8, high * 0.7, w * 1.8); pillar[0].material.opacity = glow * 0.75; pillar[1].material.opacity = glow * 0.3; for (const m of pillar) m.visible = glow > 0.01;
  while (t < RITE_AT && R.n < SCALE_AT.length && t >= SCALE_AT[R.n]) { // 둘레의 빛이 몸으로 모여들어요. 전직할수록 멀리서 많이
    const a = R.n * 2.4, d = 1.6 + j * 0.25; can('ring', rp, { color: R.color, size: 3.6 + j * 0.5 - R.n * 0.45, secs: 0.35, flat: true });
    for (let q = 0; q < 2 + (j > 2 ? 1 : 0); q++) { const b = a + (q * 6.2832) / 3; can('flow', V(rp.x + Math.sin(b) * d, rp.y + 0.2, rp.z + Math.cos(b) * d), ctx.hero.chest, { n: 6 + j * 2, color: q ? '#ffe9b0' : R.color, secs: 0.4 }); }
    R.n++;
  }
  if (!R.half && t >= RITE_AT) { R.half = true; turnRite(R); }
  if (R.half && !R.land && t >= 1.57) { R.land = true; can('dust', rp, { n: 10, size: 1.1 }); can('ring', rp, { color: '#ffe9b0', size: 2.6 + j * 0.5, secs: 0.4, flat: true }); if (ctx.hero.squash) ctx.hero.squash(0.8); if (ctx.snd) ctx.snd.play('hitBig', { gain: 0.35, rate: 0.8 }); }
  if (R.shown < 4 && t >= SHOWS + R.shown * 0.68) { const i = R.shown++; riteEl.querySelectorAll('.sk>div')[i].className = 'on'; showSkill(i, R); }
}
function turnRite(R) { // 빛이 터지는 순간
  const j = R.job, c = R.color, y = rp.y; ctx.dressHero(); ctx.hero.play('cheer', { wind: 0.16, hold: 0.6 });
  moveEl('.fl', [{ opacity: 0.55 + j * 0.08 }, { opacity: 0 }], 420 + j * 60, { easing: 'ease-out' });
  moveEl('.nm', [{ opacity: 0, transform: 'scale(2.1)' }, { opacity: 1, transform: 'scale(.95)', offset: 0.7 }, { opacity: 1, transform: 'none' }], 300, { easing: 'cubic-bezier(.3,0,.5,1)' });
  moveEl('.sk', [{ opacity: 0, transform: 'translateY(26px)' }, { opacity: 1, transform: 'none' }], 300, { delay: 380, easing: 'ease-out' });
  can('burst', rp, { color: c, size: 3 + j * 0.7, secs: 1 }); can('spark', V(rp.x, y + 1.2, rp.z), { n: 14 + j * 5, color: '#ffe9b0', power: 1 + j * 0.15 });
  for (let i = 0; i < 1 + Math.min(2, j); i++) can('ring', rp, { color: i ? '#ffe9b0' : c, size: 3.2 + i * 1.5 + j * 0.4, secs: 0.5 + i * 0.15, flat: true });
  ctx.shake(0.016 + j * 0.007); if (ctx.snd) ctx.snd.play('ult', { gain: 0.5 + j * 0.07 });
  if (j === 1) { if (R.id === 'sword') can('petals', V(rp.x, y + 1, rp.z), { n: 26, r: 2, secs: 1.3 }); else can('vortex', rp, { r: 1.8, secs: 0.7, color: c }); }
  if (j === 2) { can('vortex', rp, { r: 2.4, secs: 0.8, color: c, turns: 2 }); can('impact', V(rp.x, y + 1.1, rp.z), { color: c, size: 2.6, secs: 0.3 }); }
  if (WAYS[R.id] && j > 2) { omen(R, j, c, y); return; }
  if (j === 3) { // 떠다니는 검과 비도, 몸을 감도는 뱀
    if (R.id !== 'poison') can('orbit', ctx.hero.root, { kind: R.id === 'sword' ? 'sword' : 'knife', n: 8, r: 1.7, y: 0.9, secs: 1.1, color: c });
    else for (let i = 0; i < 3; i++) { const a = i * 2.094; can('snake', V(rp.x + Math.sin(a) * 2.4, y + 0.2, rp.z + Math.cos(a) * 2.4), V(rp.x + Math.sin(a + 2.4) * 2.2, y + 2, rp.z + Math.cos(a + 2.4) * 2.2), { secs: 0.7, color: c, size: 1.1 }); }
    if (ctx.snd) ctx.snd.play('whirl', { gain: 0.6 });
  }
  if (j === 4) { can('dragon', V(rp.x - 4.5, y + 0.6, rp.z - 1.3), 1.45, { kind: 'dragon', long: 10, secs: 1.1, size: 1, color: c }); if (R.id === 'dart') for (const k of [-1.1, 1.1]) can('shade', V(rp.x + k, y, rp.z - 0.3), 0.845, { secs: 1.2, color: c }); if (ctx.snd) ctx.snd.play('roar', { gain: 0.8 }); }
  if (j === 5) { // 하늘에서 거대한 것이 등 뒤에 떨어져요
    can('giant', V(rp.x - 0.3, y, rp.z - 2.1), { kind: R.id === 'sword' ? 'sword' : R.id === 'poison' ? 'orb' : 'wheel', size: R.id === 'sword' ? 7 : 3.6, secs: 0.55, stay: 1.2, color: c });
    setTimeout(() => { if (rite !== R) return; ctx.shake(0.07); if (ctx.snd) { ctx.snd.play('boom', { gain: 1 }); ctx.snd.play('quake', { gain: 0.6 }); } }, 550);
  }
}
function omen(R, j, c, y) { // 내공 상점 캐릭터의 3차부터. 제 파일에 omen이 있으면 그것을 쓰고, 창과 도는 여기 있어요: 둘레에 꽂히는 번개 창, 둘레에 솟는 불기둥, 하늘에서 떨어지는 큰 것
  if (WAYS[R.id].omen) {
    WAYS[R.id].omen({ can, snd: (n, g, r = 1) => { if (ctx.snd) ctx.snd.play(n, { gain: g, rate: r }); }, after: (ms, fn) => setTimeout(() => { if (rite === R) try { fn(); } catch (e) { report(e, '전직 연출'); } }, ms), shake: (k) => ctx.shake(k), job: j, color: c, root: ctx.hero.root, foot: V(rp.x, y, rp.z), sky: V(rp.x - 0.3, y, rp.z - 2.1), ring: (i, N, d, h) => V(rp.x + Math.sin((i * 6.2832) / N) * d, y + h, rp.z + Math.cos((i * 6.2832) / N) * d) }); return;
  }
  const pike = R.id === 'spear', N = 4 + j, ring = (i, d, h) => V(rp.x + Math.sin((i * 6.2832) / N) * d, y + h, rp.z + Math.cos((i * 6.2832) / N) * d), snd = (n, g, r = 1) => { if (ctx.snd) ctx.snd.play(n, { gain: g, rate: r }); };
  for (let i = 0; i < N; i++) setTimeout(() => { if (rite !== R) return; if (pike) { can('lance', ring(i, 1.8, 5.5), ring(i, 1.8, 0.4), { color: c, size: 1.5, secs: 0.16, kind: 'pike' }); can('bolt', ring(i, 1.8, 0.9), ring(i + 1, 1.8, 0.9), { color: '#ffffff', secs: 0.35, width: 1.1 }); } else { can('splash', ring(i, 1.8, 0.05), { color: c, size: 2, secs: 0.6 }); can('burst', ring(i, 1.8, 0), { color: c, size: 1.4, secs: 0.6 }); } if (i % 2 === 0) snd(pike ? 'zap' : 'boom', pike ? 0.5 : 0.3, 1 + i * 0.05); }, i * 55);
  if (!pike) can('vortex', rp, { r: 2.4, secs: 0.9, color: c, turns: 2 });
  if (j === 4) { can('dragon', V(rp.x - 4.5, y + 0.6, rp.z - 1.3), 1.45, { kind: 'dragon', long: 10, secs: 1.1, size: 1, color: c }); snd('roar', 0.8); }
  if (j === 5) {
    const sky = V(rp.x - 0.3, y, rp.z - 2.1); if (pike) can('lance', V(sky.x, y + 11, sky.z), V(sky.x, y + 1, sky.z), { color: c, size: 4.6, secs: 0.5, kind: 'pike' }); else can('giant', sky, { kind: 'orb', size: 3.9, secs: 0.55, stay: 1.2, color: c });
    setTimeout(() => { if (rite !== R) return; ctx.shake(0.07); can('burst', sky, { color: c, size: 4, secs: 0.8 }); can('ring', sky, { color: c, size: 6, secs: 0.5, flat: true }); snd('boom', 1); snd('quake', 0.6); }, 520);
  }
}
const LOOK = { // 내공 상점 캐릭터의 동작을 보여 줄 때 빌려 쓰는 그림. 창과 도는 여기, 나머지는 제 파일의 look에 있어요. 없으면 그 파일의 kin에 적힌 것이에요
  ...wayMix('look'),
  spPierce: 'lance', spFlurry: 'lance', spTrident: 'lance', spMarch: 'lance', spBeam: 'lance', spHurl: 'lance', spCharge: 'dash', spCross: 'blink', spLeap: 'sky', spHeaven: 'sky', spStorm: 'sky', spForest: 'sky', spWing: 'storm', spArmor: 'storm', spSweep: 'storm', spChain: 'storm', spField: 'storm', spErupt: 'sky',
  daCleave: 'cuts', daTriple: 'cuts', daRift: 'blast', daRoll: 'burst', daLeap: 'blast', daSever: 'mind', daWave: 'wave', daCharge: 'dash', daBrand: 'bomb', daWyrm: 'dragon', daFell: 'mind', daRing: 'burst', daWhirl: 'burst', daStorm: 'burst', daMeteor: 'bomb', daQuake: 'blast', daVolcano: 'blast', daErupt: 'blast', daCage: 'curse', daScorch: 'curse',
};
function showSkill(i, R) { // 새 스킬 하나를 허공에 써 보여요. 그림은 동작 이름(act)마다 하나씩이고, 화면 폭에 맞게 줄여요
  const m = skillOf(i), W = WAYS[R.id], n = W ? { hits: 3, count: 8, wide: 2.4, ...m.n } : m.n, act = W ? LOOK[m.act] || W.kin[m.act] || '' : m.act || '', c = n.c || R.color, h = ctx.hero, r = h.root, yaw = r.rotation.y, sx = Math.sin(yaw), sz = Math.cos(yaw), j = R.job, y = rp.y, S1 = i === 3 ? 1.25 : 1;
  const out = (d, k, up) => V(rp.x + sx * d + sz * k, y + up, rp.z + sz * d - sx * k), arc = (a, d, up) => V(rp.x + Math.sin(a) * d, y + up, rp.z + Math.cos(a) * d), wait = (s, f) => (s > 0 ? setTimeout(() => { if (rite === R) f(); }, s * 1000) : f());
  const say = (name, gain = 0.45, rate = 1) => { if (ctx.snd) ctx.snd.play(name, { gain, rate }); }, body = out(0, 0, 0.9), venom = R.id === 'poison', kind = n.skin || '';
  can('ring', rp, { color: c, size: 2 * S1, secs: 0.35, flat: true }); if (i === 3) ctx.shake(0.016 + j * 0.004);
  const cut = (k, big) => { h.play(k % 2 ? 'slashL' : 'slashR', { wind: 0.06 }); can('slash', out(0.6, 0, 1), { angle: k % 2 ? 2.7 : 0.4, size: big ? 2.8 : 2, color: c, secs: 0.24, width: big ? 1.4 : 1 }); say('swing', 0.4, 1 + k * 0.06); };
  switch (act) {
    case 'cuts': case 'flurry': for (let k = 0; k < 3; k++) wait(k * 0.11, () => cut(k, k === 2)); break;
    case 'bloom': h.play('spin', { wind: 0.16 }); can('petals', body, { n: 26, r: 2, secs: 0.9 }); for (let k = 0; k < 3; k++) wait(k * 0.1, () => cut(k)); break;
    case 'wave': h.play('slashR', { wind: 0.08 }); can('crescent', out(0.4, 0, 0.9), yaw, { long: 4, secs: 0.35, color: c, size: 2.2 }); say('swingBig', 0.6); break;
    case 'nova': h.play('spin', { wind: 0.12 }); for (let q = 0; q < 2; q++) wait(q * 0.2, () => { const N = Math.min(kind === 'moon' ? 8 : 12, n.count || 8); for (let k = 0; k < N; k++) { const a = (k / N) * 6.2832 + q * 0.3; if (kind === 'moon') can('crescent', arc(a, 0.4, 0.9), a, { long: 2.8, secs: 0.32, color: c, size: 1.3 }); else if (kind === 'needle') can('dart', arc(a, 0.3, 1), arc(a, 3, 0.8), { secs: 0.2, color: c }); } if (kind === 'venom') { can('ring', rp, { color: c, size: 6, secs: 0.45, flat: true }); can('splash', rp, { color: c, size: 3.6, secs: 0.45 }); } say(kind === 'needle' ? 'throw' : 'swingBig', 0.5); }); if (kind === 'venom') { can('cloud', rp, { r: 2.4, secs: 0.8, color: c }); say('poison', 0.6); } break;
    case 'fly': h.play('cheer', { wind: 0.1, hold: 0.2 }); for (let k = 0; k < Math.min(6, n.hits); k++) wait(k * 0.05, () => { can('sword', out(-0.5, (k - 2) * 0.4, 2.2), out(2.6, (k - 2) * 0.35, 0.4), { secs: 0.2, color: c }); if (k % 2 === 0) say('swing', 0.35, 1.4); }); break;
    case 'orbit': h.play('spin', { wind: 0.14 }); can('orbit', r, { kind: kind || 'sword', n: Math.min(12, n.count || 4), r: 1.9, y: 0.95, secs: 0.95 * S1, color: c, size: 1.1, spin: 6 }); say('whirl', 0.6); break;
    case 'ground': h.play('palm', { wind: 0.1 }); can('pool', rp, { kind: kind || 'spikes', r: 2.1, n: Math.min(18, n.count || 7), secs: 1.1, color: c }); if (venom) say('poison', 0.6); else say('quake', 0.5, 1.3); break;
    case 'giant': h.play('cheer', { wind: 0.1, hold: 0.3 }); { const T = n.count > 1 ? 3 : 1; for (let k = 0; k < T; k++) wait(k * 0.13, () => { can('giant', T > 1 ? arc(1.2 + k * 2.1, 1.8, 0) : out(1.7, 0, 0), { kind: kind || 'sword', size: Math.min(kind === 'orb' ? 3.4 : 6, n.tall || 5), secs: 0.24, stay: 0.5, color: c }); wait(0.24, () => { ctx.shake(0.045); if (!k) say('boom', 0.8); }); }); } break;
    case 'blink': for (let k = 0; k < 4; k++) wait(k * 0.1, () => { const a = yaw + k * 2.4, A = arc(a, 1.7, 0), B = arc(a + 2.4, 1.7, 0.8); can('shade', A, a + 3.14, { secs: 0.4, color: c }); A.y += 0.8; can('bolt', A, B, { secs: 0.2, color: c, width: 1.2 }); can('slash', B, { angle: k * 1.3, size: 1.8, color: c, secs: 0.2 }); if (k % 2 === 0) say('zap', 0.6); }); h.play('spin', { wind: 0.14 }); break;
    case 'burst': h.play('spin', { wind: 0.14 }); can('vortex', rp, { r: 2.3, secs: 0.6, color: c, turns: 2 }); say('whirl', 0.6); say('swingBig', 0.5); break;
    case 'rain': h.play('cheer', { wind: 0.1, hold: 0.4 }); say(venom ? 'poison' : 'throw', 0.6); for (let k = 0; k < 14 + j * 2; k++) wait(k * 0.03, () => { const a = k * 2.4, d = 0.5 + ((k * 7) % 10) * 0.2, B = arc(a, d, 0.05), A = V(B.x + 0.6, y + 4.5, B.z - 0.4); can(kind === 'sword' ? 'sword' : 'dart', A, B, { secs: 0.18, color: c, size: 1.1 }); if (venom && k % 3 === 0) can('splash', B, { color: c, size: 1.2 }); if (k % 5 === 4) say('hit', 0.25, 1.2); }); break;
    case 'dragon': h.play(venom ? 'palm' : 'slashR', { wind: 0.1 }); can('dragon', V(rp.x - 3.8, y + 0.5, rp.z + 0.9), 1.5, { kind: kind || 'dragon', long: 9, secs: 0.75, size: kind === 'wheel' ? 0.9 : 1, color: c }); say(kind === 'wheel' ? 'whirl' : 'roar', 0.8); break;
    case 'needles': case 'knives': case 'point': case 'clone': case 'lance': h.play('throw', { wind: 0.07 });
      if (act === 'clone') for (const k of [-1, 1]) can('shade', out(-0.1, k, 0), yaw, { secs: 0.6, color: c });
      if (act === 'lance') { for (let k = 0; k < 3; k++) wait(k * 0.1, () => { can('lance', out(0.3, (k - 1) * 0.5, 1), out(4.5, (k - 1) * 0.8, 0.7), { secs: 0.22, color: c, size: 1.2, ...(W ? { kind: 'pike' } : {}) }); say('throw', 0.5, 0.8); }); break; }
      for (let k = 0; k < Math.min(10, n.hits); k++) wait(k * 0.035, () => { const q = act === 'clone' ? (k % 3) - 1 : 0; can('dart', out(0.3, q, 1.1), out(3, q * 1.2 + ((k * 5) % 7 - 3) * 0.22, 0.6), { secs: 0.18, color: c }); if (k % 3 === 0) say('throw', 0.4, 1 + k * 0.03); if (act === 'point') can('impact', out(3, ((k * 5) % 7 - 3) * 0.22, 0.6), { color: c, size: 1.2 }); }); break;
    case 'bounce': h.play(venom ? 'palm' : 'throw', { wind: 0.08 }); { let A = out(0.3, 0, 1); for (let k = 0; k < 4; k++) { const from1 = A, B = arc(yaw + (k % 2 ? 1.1 : -0.7) * (k + 1) * 0.6, 2, 0.8); A = B; wait(k * 0.12, () => { if (kind === 'snake') can('snake', from1, B, { secs: 0.2, color: c }); else can('dart', from1, B, { secs: 0.12, color: c, size: 1.4, off: 0 }); can('impact', B, { color: c, size: 1.3 }); if (k % 2 === 0) say(venom ? 'poison' : 'throw', 0.4, 1 + k * 0.08); }); } } break;
    case 'palm': case 'blast': h.play('palm', { wind: 0.08 }); can('smoke', out(0.8, 0, 0.9), { n: 12, color: c }); can('splash', out(1.1, 0, 0.1), { color: c, size: act === 'blast' ? 3.4 : 2.2 }); can('ring', out(0.8, 0, 0.05), { color: c, size: act === 'blast' ? 5 : 3, secs: 0.4, flat: true }); if (act === 'blast') can('burst', out(1.2, 0, 0), { color: c, size: 3, secs: 0.5 }); say('palm', 0.7); break;
    case 'mist': h.play('spin', { wind: 0.14 }); can('cloud', rp, { r: Math.min(2.6, n.wide), secs: 1, color: c }); can('smoke', body, { n: 12, color: c }); say('poison', 0.7); break;
    case 'dash': for (let k = 0; k < Math.min(3, n.hits || 1); k++) wait(k * 0.2, () => { h.play(k % 2 ? 'slashL' : 'thrust', { wind: 0.05 }); for (let s = 0; s < 4; s++) wait(s * 0.04, () => can('shade', out(s * 0.7, (k - 1) * 0.3, 0), yaw, { secs: 0.35, color: c })); can('bolt', out(0, 0, 0.8), out(2.8, (k - 1) * 0.3, 0.8), { secs: 0.24, color: c, width: 1.6 }); if (venom) can('pool', out(1.4, 0, 0.02), { kind: 'venom', r: 1.2, n: 4, secs: 1, color: c }); say('swingBig', 0.6, 1.1); }); break;
    case 'pull': h.play('spin', { wind: 0.18 }); if (n.rope) for (let k = 0; k < 7; k++) can('lance', arc(k * 0.9, 3, 0.8), body, { secs: 0.28, color: c, size: 0.8 }); else can('vortex', rp, { r: 2.6, secs: 0.7, color: c, turns: 2 }); can('ring', rp, { color: c, size: 5.4, secs: 0.45, flat: true }); say('whirl', 0.7); break;
    case 'rage': h.play('cheer', { wind: 0.12, hold: 0.35 }); can('burst', rp, { color: c, size: 3.2, secs: 0.8 }); can('spark', h.chest, { n: 16, color: c, power: 1.2 }); can('ring', rp, { color: c, size: 4.4, secs: 0.5, flat: true }); say('ult', 0.5, 1.15); break;
    case 'bomb': for (let k = 0; k < Math.min(3, n.hits || 1); k++) wait(k * 0.14, () => { h.play('throw', { wind: 0.06 }); const B = out(2.2, (k - 1) * (n.hits > 1 ? 1.1 : 0), 0.1); can('dart', out(0.3, 0, 1.1), B, { secs: 0.2, color: c, size: 2.2 }); wait(0.2, () => { can('burst', B, { color: c, size: 2.6, secs: 0.5 }); can('ring', B, { color: c, size: 4.6, secs: 0.4, flat: true }); can('spark', B, { n: 12, color: '#ffd27a', power: 1.3 }); ctx.shake(0.03); say('boom', 0.6, 1.1); }); }); break;
    case 'pet': h.play('palm', { wind: 0.1 }); { let A = out(0, 0, 0.5); for (let k = 0; k < 4; k++) { const from1 = A, B = arc(yaw + k * 1.7, 1.7, 0.6); A = B; wait(k * 0.14, () => can('snake', from1, B, { secs: 0.24, color: c, size: 1.7 })); } } say('poison', 0.6); break;
    case 'drain': h.play('palm', { wind: 0.12, hold: 0.3 }); for (let k = 0; k < 6; k++) can('flow', arc(k * 1.05, 2.6, 0.9), h.chest, { n: 9, color: c, secs: 0.5 }); can('vortex', rp, { r: 2, secs: 0.6, color: c, turns: 1.5 }); say('whirl', 0.6, 0.8); break;
    case 'curse': h.play('cheer', { wind: 0.12, hold: 0.3 }); can('cloud', rp, { r: 2.6, secs: 1.1, color: c }); can('ring', rp, { color: c, size: 6, secs: 0.5, flat: true }); say('poison', 0.7, 0.8); break;
    case 'mind': h.play('draw', { wind: 0.2, hold: 0.25 }); for (let k = 0; k < 6; k++) wait(0.16 + k * 0.04, () => can('slash', out(1.6, 0, 1), { angle: k * 1.05, size: 3, color: c, secs: 0.3, width: 1.4 })); wait(0.36, () => { can('impact', out(1.6, 0, 1), { color: c, size: 3 }); ctx.shake(0.04); say('hitBig', 0.7); }); say('draw', 0.7); break;
    case 'stab': can('shade', out(-0.8, -0.6, 0), yaw, { secs: 0.6, color: c }); can('smoke', out(-0.8, -0.6, 0.7), { n: 9, color: '#4a3f5a' }); h.play('thrust', { wind: 0.1 }); wait(0.12, () => { can('slash', out(1.1, 0, 1), { angle: 0.4, size: 3, color: c, secs: 0.3, width: 1.4 }); can('slash', out(1.1, 0, 1), { angle: 2.7, size: 3, color: c, secs: 0.34, width: 1.4 }); can('impact', out(1.1, 0, 1), { color: c, size: 2.6 }); say('hitBig', 0.6); }); break;
    case 'sky': h.play('cheer', { wind: 0.1, hold: 0.3 }); for (let k = 0; k < 3; k++) wait(k * 0.13, () => { const B = arc(1.2 + k * 2.1, 1.7, 0.35), A = V(B.x, y + 6, B.z); can('lance', A, B, { secs: 0.2, color: c, size: 2, kind: 'pike' }); wait(0.2, () => { can('burst', B, { color: c, size: 2, secs: 0.5 }); can('ring', B, { color: c, size: 3.2, secs: 0.4, flat: true }); ctx.shake(0.03); say('zap', 0.6); }); }); break;
    case 'storm': h.play('spin', { wind: 0.14 }); for (let q = 0; q < 2; q++) wait(q * 0.2, () => { for (let k = 0; k < 7; k++) can('bolt', arc(k * 0.9 + q * 0.4, 1.9, 0.8), arc((k + 1) * 0.9 + q * 0.4, 1.9, 0.9), { secs: 0.26, color: k % 2 ? '#ffffff' : c, width: 1.1 }); say('zap', 0.55, 1 + q * 0.12); }); can('vortex', rp, { r: 1.9, secs: 0.6, color: c, turns: 2 }); break;
    default: cut(0, true);
  }
}
function endRite() { // 끝났거나 눌러서 건너뛰었어요. 새 모습으로 땅에 내려 세우고 들판을 열어요
  const R = rite; if (!R) return; rite = null; const r = ctx.hero.root; r.position.y = R.y; r.rotation.y = 0.845; if (pillar) for (const m of pillar) m.visible = false; riteEl.classList.remove('on');
  if (!R.half) try { ctx.dressHero(); } catch (e) { report(e, '전직 옷'); } glide(0.9); snapStart(); setMode('field'); ctx.field.enter(); ctx.ui.refresh(); claim(); if (R.why) setTimeout(() => ctx.ui.toast(R.why), 500); if (R.got) { ctx.ui.log('환생', jobName(), tint(), `내공력 +${fmtNum(R.got)}`); setTimeout(() => ctx.ui.toast(`내공력 +${fmtNum(R.got)} 획득`, 2.6), 500); } setTimeout(() => { if (ctx.mode === 'field' && (land.i !== S.stage || zoneAt(ctx.hero.root.position.z) < 0) && !ctx.ui.blocking && !ctx.ui.anyOpen) travel(S.stage); }, 1100);
}
function backToField() { settle(wasAt); setMode('field'); ctx.field.enter(); snapFocus(); mood = -1; airNow(); ctx.ui.refresh(); claim(); }
function cancelPick() { if (ctx.mode !== 'pick' || (pickJob < 1 && !again)) return false; return veil(() => { closePick(); backToField(); }); } // 맨 처음에는 꼭 골라야 해요
bus.on('endClose', () => setMode('field'));

let booted = false; // 다 불러왔는지. 그 전에 누르면 아직 읽지 않은 저장을 덮어쓰거나 제목에서 멈춰서, 시작을 받지 않아요
function start() {
  if (!booted || started || ctx.mode !== 'title') return; started = true;
  const s = ctx.snd; if (s) { s.wake(); s.preload(); s.play('draw', { gain: 0.6 }); } airNow();
  away = S.at && S.way ? Date.now() - S.at : 0;
  save(); track('start', { lv: level(), job: S.job, stage: S.stage, bg: full ? 1 : 0 });
  if (!S.way) { openPick(0); return; }
  veil(() => { ctx.field.leave(); landHero(); ctx.ui.zone(stageNow().name); ctx.ui.refresh(); claim(); if (Q.has('low')) ctx.heroHp = heroStats().hp * 0.15; if (TOW) setTimeout(towerGo, 900); }); // 하던 사냥터에서 바로 이어 해요
}
function claim() { const ms = away; away = 0; if (ms) welcome(ms); } // 고르는 화면이나 전직 연출에서 자리를 비운 몫
function welcome(ms) { const r = offline(ms); if (!r) return; ctx.dressHero(); if (!arena.on) fullHp(); ctx.ui.away(r); save(); }

// ───────── 매 프레임 ─────────
const faults = {};
function run(name, fn) { // 한 군데가 고장 나도 나머지는 돌아가요
  if (faults[name] > 40) return;
  try { fn(); } catch (e) { faults[name] = (faults[name] || 0) + 1; if (faults[name] < 6) report(e, name); }
}
let last = 0, slowN = 0, slowT = 0, warmUp = 2, slept = false; // slept: 절전 모드여서 그림을 안 그렸는지
function frame(t) {
  requestAnimationFrame(frame);
  const raw0 = (t - last) / 1000; if (view.rest && raw0 < 0.048) return; last = t; if (!(raw0 > 0) || document.hidden) return; // 절전 모드에서는 1초에 스무 번만 셈하고 그리지 않아요
  const raw = Math.min(raw0, 0.1); time.raw = raw; time.scale = performance.now() < time._to ? time._k : 1; time.dt = raw * time.scale; time.t += time.dt;
  const dt = time.dt, hero = ctx.hero, k = ctx.mode === 'field' ? speed() * (ctx.trial && ctx.trial.still ? 0.05 : 1) : 1, n = Math.max(Math.ceil(k), view.rest ? Math.ceil((dt * k) / 0.034) : 1); // k: 배속. 빨라진 만큼 잘게 나눠 여러 번 셈해요. 드문드문 셈하는 절전 모드에서도 한 번의 폭은 평소만큼만 둬요
  if (ctx.mode === 'pick') run('고르기', () => pickStep(dt)); else if (rite) { run('전직', () => { try { riteStep(raw); } catch (e) { report(e, '전직 연출'); endRite(); } }); run('주인공', () => hero.update(dt)); } else for (let i = 0; i < n && (!i || ctx.mode === 'field'); i++) { run('들판', () => { if (!ctx.trial.still) ctx.field.update((dt * k) / n); }); run('탑', () => ctx.trial.step((dt * k) / n)); run('주인공', () => hero.update((dt * k) / n)); }
  const see = !view.rest; if (see && slept) { snapFocus(); warmUp = 1.5; } slept = !see;
  if (see) {
    run('카메라', () => camera(dt, raw));
    run('때', () => { const snap = mood < 0; dusk(raw); abyss(raw, snap); tinge(raw, snap); });
    run('세상', () => ctx.world.update(dt, ctx.mode === 'pick' && crew.length ? (crew[order.indexOf(chosen)] || crew[0]).fig.root.position : hero.root.position));
  }
  run('효과', () => ctx.fx.update(dt * k));
  run('화면', () => { ctx.ui.update(dt); showRate(); });
  if (see) run('그리기', () => gl.render(scene, cam));
  if (started) {
    S.secs += raw; if ((autosave += raw) > 5) { autosave = 0; save(); }
    if (see) pace(raw0);
  }
}
// 버거우면 먼저 해상도를, 그래도 버거우면 그림자를, 그래도 버거우면 한꺼번에 나오는 적의 수를 낮춰요
function pace(raw) {
  if (raw > 0.25) return; if (warmUp > 0) { warmUp -= raw; return; }
  slowT += raw; slowN++; if (slowT < 2.5) return;
  const avg = slowT / slowN; slowT = slowN = 0; if (avg < 0.027) return;
  if (dprCap > 1.05) { dprCap = Math.max(1, dprCap - 0.35); fit(); } else if (gl.shadowMap.enabled) { gl.shadowMap.enabled = false; scene.traverse((o) => { if (o.isLight) o.castShadow = false; if (o.material) for (const m of [].concat(o.material)) m.needsUpdate = true; }); } else if (avg > 0.036) view.few = true; // 30프레임으로 묶인 폰(저전력 모드)은 버거운 것이 아니라서 적을 줄이지 않아요
  warmUp = 1.5;
}

// ───────── 누르기 ─────────
const wake = () => { if (ctx.snd) ctx.snd.wake(); };
for (const n of ['touchend', 'click', 'keydown']) addEventListener(n, wake, { passive: true });
cv.addEventListener('pointerdown', (e) => {
  if (e.button > 0) return; e.preventDefault();
  if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
  if (ctx.mode === 'field') run('누르기', () => ctx.field.tap(e.clientX, e.clientY)); else if (ctx.mode === 'pick') run('고르기 누르기', () => tapCrew(e.clientX, e.clientY));
});
const tapAt = V(), tapPx = { x: 0, y: 0, behind: false };
function tapCrew(x, y) { // 서 있는 캐릭터를 바로 눌러도 골라져요
  let best = null, bd = Math.min(140, view.w * 0.2);
  for (const c of crew) { tapAt.copy(c.fig.root.position); tapAt.y += 0.95; toScreen(tapAt, cam, tapPx); const d = Math.abs(tapPx.x - x) + Math.max(0, Math.abs(tapPx.y - y) - 90); if (!tapPx.behind && d < bd) { bd = d; best = c; } }
  if (best) choose(best.id);
}
addEventListener('pointerup', (e) => { if (ctx.mode === 'title' && e.target === cv) start(); });
for (const n of ['touchstart', 'touchmove']) cv.addEventListener(n, (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false }); // 화면이 끌려 움직이지 않게
cv.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault());

const WAY = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }, held = new Set(); let walkT = 0;
function walkKeys() { let x = 0, z = 0; for (const k of held) { x += WAY[k][0]; z += WAY[k][1]; } if ((x || z) && ctx.mode === 'field' && !ctx.ui.anyOpen && ctx.field.nudge) ctx.field.nudge(x, z); }
setInterval(() => { if (held.size && ++walkT % 2 === 0) walkKeys(); }, 90);
addEventListener('keydown', (e) => { // 스킬과 창 글쇠는 screen.js가 맡아요
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const enter = e.code === 'Space' || e.code === 'Enter';
  if (ctx.mode === 'title') { if (enter && !e.repeat) { e.preventDefault(); start(); } return; }
  if (ctx.mode === 'pick') {
    const by = e.code === 'ArrowLeft' ? -1 : e.code === 'ArrowRight' ? 1 : 0;
    if (by) { e.preventDefault(); choose(order[(order.indexOf(chosen) + by + order.length) % order.length]); } else if (enter && !e.repeat) { e.preventDefault(); confirmPick(); } else if (e.code === 'Escape') cancelPick();
    return;
  }
  if (rite) { if ((enter || e.code === 'Escape') && !e.repeat && rite.t > 0.35) { e.preventDefault(); rite.skip = true; } return; }
  if (ctx.mode !== 'field' || view.rest || (ctx.ui && ctx.ui.anyOpen)) return;
  if (WAY[e.code]) { e.preventDefault(); if (!held.has(e.code)) { held.add(e.code); walkKeys(); } }
});
addEventListener('keyup', (e) => { held.delete(e.code); });
addEventListener('blur', () => held.clear());

// ───────── 화면이 뒤로 갔다 올 때 ─────────
let hidAt = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hidAt = Date.now(); if (started) save(); return; }
  last = performance.now(); warmUp = 1.5; if (!started || !hidAt) return;
  const ms = Date.now() - hidAt; hidAt = 0;
  if (ctx.mode === 'pick' || ctx.mode === 'rite') { away += ms; return; } if (ctx.mode !== 'field') return;
  if (ctx.field.fighting) time.slow(0.25, 0.7); else if (!ctx.ui.blocking) { if (ms >= 60000) ctx.ui.closeAll(); welcome(ms); } // 보스전 중이었으면 잠깐 천천히
});
addEventListener('pagehide', () => { if (started) save(); });

// ───────── 토스 틀이 부르는 것 ─────────
window.MM_GAME = {
  setInsets(i) { const s = document.documentElement.style; for (const [k, n] of [['--st', 'top'], ['--sr', 'right'], ['--sb', 'bottom'], ['--sl', 'left']]) s.setProperty(k, `${Math.max(0, (i && i[n]) || 0)}px`); dispatchEvent(new Event('resize')); },
  back() { // 안드로이드 뒤로 가기. 닫을 것이 있으면 닫고 참을 돌려줘요
    if (rite) { rite.skip = true; return true; }
    if (ctx.mode === 'pick') return !!cancelPick(); if (view.rest) return ctx.ui.wakeUp();
    if (ctx.ui && ctx.ui.anyOpen) { ctx.ui.closeAll(); if (won) winDone(false); return true; }
    return false;
  },
};

// ───────── 처음 ─────────
function outfit(job, lv, at = -1) { // 맛보기 판(?all, ?job=3): 그 전직 단계의 레벨에 어울리는 장비와 스테이지를 갖춰 줘요. 레벨 30이면 그 지역의 마지막 스테이지에 서요. at을 주면 그 스테이지예요(?zone=9)
  const top = at >= 0 ? at : job * PER + (lv >= JOB_LV ? PER - 1 : 0), from = Math.max(0, top - 1), L = (from + 1) * (JOB_LV / PER), up = Math.min(UP_MAX, Math.max(5 + job * 3, Math.round(2 + L / 12))); // 바로 앞 스테이지에서 맞춘 차림
  const z = Math.floor(top / PER), jing = [0, 2, 3, 3, 4, 4, 5, 5, 5, 6, 6, 6, 6, 6][z] ?? 7; // 그 지역쯤의 경지. 다음 돌파에 드는 심득은 채워 줘요
  Object.assign(S, { job, lv, top, stage: top, coin: Math.round(3000 * 3 ** job), jing, xin: JING[jing + 1] ? JING[jing + 1].need : 0, qs: -1 });
  SLOT_IDS.forEach((k, i) => { const g = i % 3 ? 2 : 3; S.gear[k] = { g, p: gearP(L, g), up, s: from + 1, o: rollOpts(k, g) }; }); const low = S.low; S.bag = []; S.low = 0; for (const [i, g] of [[0, 4], [5, 6], [1, 5], [2, 4], [3, 3], [4, 2], [5, 1], [0, 5]]) giveGear(SLOT_IDS[i], STAGES[Math.max(0, i ? top : top - 1)], g); S.low = low; // 인벤토리에 등급마다 하나씩 넣어 둬요
  S.own = S.own.map((n, i) => (i < top - 1 ? BOOK_ALL : n)); S.uq = S.uq.map((n, i) => (i < top - 1 && i % 2 ? 4 : n)); S.seen.p11 = 1; if (!S.way) S.way = WHO || LINE_IDS[0];
}
function deepOut() { // 맛보기 판(?zone=4&deep=1): 그 지역 앞까지 다 이기고, 마지막으로 이긴 보스의 악몽(2면 지옥) 앞에 서요. 그 단계를 이길 만한 차림이에요
  const top = Math.max(1, (GO ? GO - 1 : 3) * PER), i = top - 1, at = Math.min(STAGES.length - 1, i + DEEP * DEPTH.step), z = Math.floor(at / PER);
  outfit(Math.min(JOB_MAX, z), Math.max(0, z - JOB_MAX) * JOB_LV + JOB_LV - 1, at); Object.assign(S, { top, stage: i }); S.dm.fill(DEEP - 1, 0, top); S.own = S.own.map((n, k) => (k < top ? n : 0)); S.uq = S.uq.map((n, k) => (k < top ? n : 0));
  for (let n = 0; n < 60 && power() < needOf(i, DEEP) * (DEEP > 1 ? 1.2 : 1.08); n++) for (const k of SLOT_IDS) S.gear[k].p *= 1.05; deepPick(i, DEEP);
}
const step = (k) => new Promise((ok) => { if (window.LOAD) window.LOAD(k); requestAnimationFrame(() => setTimeout(ok, 0)); setTimeout(ok, 120); }); // 불러오는 막대를 채우고, 그것이 그려질 틈을 한 번 줘요
async function boot() {
  const P = window.MM_PLATFORM;
  if (P && P.ready) await Promise.race([Promise.resolve(P.ready).catch(() => {}), new Promise((ok) => setTimeout(ok, 1500))]);
  const had = load(); if (!had || !S.seen.p11) { if (DEEP) deepOut(); else if (RE >= 0) { outfit(1, JOB_LV); Object.assign(S, { top: RE_TOP, stage: RE_TOP - 1 }); if (RE) Object.assign(S, { re: RE, qi: 150 * RE, best: RE_TOP }); } else if (ALL) outfit(0, JOB_LV); else if (GO) outfit(Math.min(JOB_MAX, GO - 1), Math.max(0, GO - 1 - JOB_MAX) * JOB_LV + 1, (GO - 1) * PER); else if (TRY) outfit(TRY - 1, JOB_LV); if (PALS) { S.mates = RIVALS.map((R, i) => (i < 7 ? MATE.up[i % MATE.up.length] : 0)); S.mate = 0; } }
  const pal = PALS && Q.get('mate') ? Math.floor(+Q.get('mate')) : -1; if (RIVALS[pal]) { S.mates[pal] = Math.max(1, S.mates[pal]); S.mate = pal; } // ?mate=3이면 그 동료(rival.js의 차례, 0부터)를 데리고 시작해요. &low면 체력 15%로 시작해요
  if (TOW) { const L = 4 + 2 * TOW, z = Math.min(19, Math.ceil(L / JOB_LV) - 1), j = Math.min(JOB_MAX, z); if (!GO) outfit(j, L - j * JOB_LV, z * PER + Math.min(PER - 1, Math.floor((L - z * JOB_LV - 1) / (JOB_LV / PER)))); S.tower = TOW; } // 시험: 그 층에 어울리는 모습으로 바로 탑에 들어가요
  await step(0.74); fillOpts(); build('snd', () => makeSnd()); if (ctx.snd) ctx.snd.setMute(S.mute);
  build('fx', () => makeFx(ctx)); if (ctx.fx) ctx.fx.leaves('leaf');
  await place(); await step(0.88); oldLand(ctx.world); // 스테이지마다의 땅을 갖춘 배경이면 oldLand는 아무 일도 안 해요
  build('hero', () => makeFigure({ hero: true, mask: null, weapon: 'sword', hat: 'band' }));
  scene.add(ctx.hero.root); ctx.dressHero(); ctx.heroHp = heroStats().hp;
  build('ui', () => makeUi(ctx));
  build('field', () => makeField(ctx)); build('trial', () => makeTrial(ctx)); await step(0.95);
  const st = ctx.world.start; ctx.hero.root.position.set(st.x, ctx.world.groundY(st.x, st.z), st.z); ctx.hero.root.rotation.y = 0.35; ctx.hero.loop('idle');
  settle(0); snapFocus(); setMode('title'); ctx.field.enter(); run('빛기둥', makePillar); // 빛기둥은 미리 만들어 두어야 전직할 때 안 멈칫해요
  dusk(0.016); camera(0.016, 0.016); ctx.world.update(0.016, ctx.hero.root.position);
  try { await Promise.race([gl.compileAsync(scene, cam), new Promise((ok) => setTimeout(ok, 2500))]); } catch (e) { /* 못 미리 만들면 그릴 때 만들어요 */ }
  if (window.LOAD) window.LOAD(1); booted = true; last = performance.now(); requestAnimationFrame(frame);
  requestAnimationFrame(() => requestAnimationFrame(() => { loadEl.classList.add('off'); setTimeout(() => loadEl.remove(), 700); }));
  kit('init', { slug: 'mumyeong', title: '무협 키우기 RPG' }); kit('setIdle', true); seatRate(); pf('opened');
}
boot().catch((e) => { report(e, '처음'); const s = loadEl.querySelector('span'); if (s) s.textContent = '실행 중 오류가 발생했습니다. 새로고침해 주세요'; });
