// 무명검객 본체: 그림판과 카메라, 캐릭터 고르기와 전직, 지역 이동, 보스전 앞뒤, 저장, 누르기, 토스 틀과 말 주고받기
import { THREE, S, V, view, time, bus, clamp, lerp, damp, fitDist, toScreen, report, load, save, level, capped, pf, track, Q, ALL, TRY, JOB_LV, PER, SLOT_IDS, land, zoneAt } from './core.js';
import { STAGES, UP_MAX, GRADE, BOOK_ALL, lookOf, classLook, heroStats, offline, stageNow, stageLock, givePrize, masterTitle } from './data.js';
import { LINES, LINE_IDS, jobName, takeWay, takeJob } from './mu.js';
import { makeFigure, setRim } from './figure.js';
import { makeFx } from './fx.js';
import { makeSnd } from './audio.js';
import { makeField } from './field.js';
import { makeUi } from './screen.js';

const $ = (id) => document.getElementById(id);
const cv = $('cv'), veilEl = $('veil'), loadEl = $('load');
const kit = (f, ...a) => { try { if (window.Playtest && window.Playtest[f]) window.Playtest[f](...a); } catch (e) { /* 평가 도구가 없어도 돼요 */ } };

let rate = null, rateHid = false, bout = null; // 평가 단추, 지금 숨겼는지, 평가 도구에 시작을 알린 보스전
function seatRate() { // 평가 단추가 아래 스킬 단추를 가리지 않게 왼쪽 가장자리로 옮겨요
  const host = document.querySelector('playtest-kit'); rate = host && host.shadowRoot ? host.shadowRoot.querySelector('.open') : null;
  if (rate) rate.style.cssText = 'left:10px;right:auto;margin:0;bottom:auto;top:36%;height:34px;padding:0 14px;font-size:13px';
}
function showRate() { const h = ctx.mode === 'pick' || !!(ctx.ui && ctx.ui.anyOpen); if (rate && h !== rateHid) { rateHid = h; rate.style.visibility = h ? 'hidden' : ''; } }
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
  scene, cam, renderer: gl, canvas: cv, root: $('ui'), mode: 'title', // mode: title 제목, pick 캐릭터 고르기, field 들판(보스전도 여기서), end 끝
  hero: null, world: null, field: null, ui: null, fx: null, snd: null, heroHp: 0,
  travel, openPick, choose, confirmPick, cancelPick, bossBegin, bossOver, bossOff, heroDown, winDone,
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
let pickCover = 0.55, coverTo = 0.55; // 세로 화면에서 고르는 창이 아래에서부터 덮는 몫
function pickPose(o) { // 나란히 선 셋. 세로 화면은 창 바로 위에, 가로 화면은 오른쪽에 서요. 나머지는 글이 있는 창이에요
  const h = ctx.world.start, y = ctx.world.groundY(h.x, h.z);
  if (view.portrait) { const tall = clamp(2.15 / Math.max(0.16, 0.92 - pickCover), 5.2, 10); o.p.set(h.x + 5.3, y + 1.55, h.z + 4.7); o.t.set(h.x, y + (0.51 - pickCover) * tall, h.z); o.fov = 2 * Math.atan(tall / 14.54) * 57.3; } else { o.p.set(h.x + 4.6, y + 1.5, h.z + 4.6); o.t.set(h.x - 0.95, y + 0.95, h.z + 0.95); o.fov = 34; }
}
function camera(dt, raw) {
  sway += raw;
  const near = ctx.mode === 'title' || ctx.mode === 'pick';
  if (ctx.mode === 'title') titlePose(pose); else if (ctx.mode === 'pick') pickPose(pose); else fieldPose(pose, dt);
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
  if (scene.fog && scene.fog.isFog) { const n = near ? 14 : far * 0.95, f = near ? 74 : far + 44; scene.fog.near = n; scene.fog.far = f; }
}

// ───────── 때: 앞길은 낮, 대숲은 해 질 녘, 산채는 밤. 설산은 흐린 낮, 혈림은 해 질 녘, 마교는 밤이에요 ─────────
const MOODS = [0.1, 0.55, 0.95, 0.15, 0.6, 0.95], AIR = ['birds', 'wind', 'night', 'wind', 'wind', 'night'], FALL = ['leaf', 'leaf', 'leaf', 'snow', 'maple', 'ember'], // FALL: 흩날리는 것(fx.leaves)
  warm = new THREE.Color('#ffd9a6'), cold = new THREE.Color('#93b4e6'), rim = new THREE.Color();
let landed = -1, tone = -1; // 지금 보이는 지역(0~5)과 그 안의 스테이지(0~4)
function settle(zone, n = 0) { // 지역을 바꿔요: 철과 빛, 좌우, 흩날리는 것. n은 지역 안의 몇째 스테이지인지(빛만 조금 달라요). 주인공을 옮기기 전에 불러야 포탈과 보스 자리가 맞아요
  if (zone === landed && n === tone) return; const moved = zone !== landed; landed = zone; tone = n; land.realm = zone > 2 ? 1 : 0;
  try { if (ctx.world.setTheme) ctx.world.setTheme(zone, n); } catch (e) { report(e, '지역 모습'); }
  if (!moved) return;
  if (ctx.fx) ctx.fx.leaves(FALL[zone]); if (ctx.field) ctx.field.remap(); mood = -1; moodSet = -1;
}
function zoneOf() { const z = ctx.mode === 'pick' ? -1 : zoneAt(ctx.hero.root.position.z); return z < 0 ? Math.max(0, landed) : z; } // 마당은 맞닿은 지역을 따라가요
let mood = -1, moodSet = -1;
function dusk(raw) {
  const want = MOODS[zoneOf()]; mood = mood < 0 ? want : damp(mood, want, 0.35, raw);
  if (Math.abs(mood - moodSet) < 0.004) return; moodSet = mood;
  if (ctx.world && ctx.world.setMood) ctx.world.setMood(mood);
  rim.copy(warm).lerp(cold, mood); setRim('#' + rim.getHexString(), 0.36);
}
const airNow = () => { if (ctx.snd) ctx.snd.amb(AIR[zoneOf()]); };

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
function setMode(m) { ctx.mode = m; if (ctx.ui) ctx.ui.mode(m); kit('setIdle', m === 'title' || m === 'end' || m === 'pick'); }
function snapStart() { focus.copy(ctx.hero.root.position); ahead.set(0, 0, 0); }
function place3(x, z, yaw) { const r = ctx.hero.root; r.position.set(x, ctx.world.groundY(x, z), z); r.rotation.y = yaw; ctx.hero.loop('idle'); }
const fullHp = () => { ctx.heroHp = heroStats().hp; };
const tollFight = (ms) => { if (!S.beaten) setTimeout(() => { if (ctx.mode === 'field' && !S.beaten) ctx.field.challenge(); }, ms); }; // 처음에는 길을 막은 졸개부터

// 지역 이동: 포탈에서 고른 스테이지로. toBoss면 그 스테이지의 보스 앞에 내려서 바로 싸워요
function travel(i, toBoss = false) {
  if (ctx.mode !== 'field' || !S.beaten || !STAGES[i]) return false;
  const why = stageLock(i); if (why) { ctx.ui.toast(why); return false; }
  if (!veiling) { ctx.field.warp(); if (ctx.snd) ctx.snd.play('portal', { gain: 0.7 }); }
  return veil(() => {
    ctx.ui.closeAll(); ctx.field.leave(); bossOff(); S.stage = i; settle(STAGES[i].zone, STAGES[i].n);
    const at = (toBoss && ctx.field.bossSpot()) || ctx.field.padOf(STAGES[i].zone);
    place3(at.x, at.z, Math.PI); ctx.field.enter(); ctx.field.warp(); mood = -1; snapFocus(); save(); airNow();
    ctx.ui.zone(STAGES[i].name); ctx.ui.refresh();
    if (toBoss) setTimeout(() => { if (ctx.mode === 'field') ctx.field.challenge(); }, 250);
  });
}

// ───────── 보스전 앞뒤 ─────────
const full30 = () => S.job * JOB_LV + level(); // 순위에 올리는 수: 전직까지 더한 레벨
let won = null; // 이기고 아직 닫지 않은 결과: { D, first, secs }
function bossBegin(D) { if (D.stage === undefined) return; bout = D; kit('fightStart'); track('boss_start', { who: masterTitle(D) }); }
function bossOff() { if (bout) kitEnd('quit', bout, 0, {}); } // 싸우다 말고 멀리 떠났어요
function bossOver(D, ok, secs = 0) { // 진 것은 heroDown으로 와요
  if (D.stage === undefined) { // 객잔 앞을 막은 첫 상대. 문이 열리고 창 없이 이어 가요
    S.beaten = 1; if (ctx.world.openGate) ctx.world.openGate(0);
    const r = givePrize(D, true); ctx.dressHero(); fullHp(); save(); for (const g of r.gears) ctx.ui.gear(g); ctx.ui.refresh(); track('toll_win'); return;
  }
  const first = D.stage >= S.top; if (first) S.top = Math.min(STAGES.length, D.stage + 1);
  const r = givePrize(D, first); S.duels++; won = { D, first, secs }; ctx.dressHero(); fullHp(); save();
  track('boss_win', { who: masterTitle(D), secs: Math.round(secs), first: first ? 1 : 0 }); pf('submitScore', full30());
  ctx.ui.win(D, r, secs);
}
function winDone(next) { // 이긴 창을 닫았어요. next면 다음 스테이지로
  const w = won; won = null; if (!w) return;
  kitEnd('win', w.D, w.secs, { 스테이지: STAGES[w.D.stage].name });
  if (w.first && w.D.stage === PER - 1) pf('askReview');
  if (w.first && w.D.stage === STAGES.length - 1) { setMode('end'); ctx.ui.end({ secs: S.secs, masks: S.masks, duels: S.duels, lost: S.lost }); return; }
  const i = w.D.stage + 1; if (!next || !STAGES[i]) return;
  travel(i);
}
function heroDown(D, left = 0, secs = 0, drop = false) { // 잃는 것 없이 그 지역 포탈 앞에서 체력을 채우고 다시 서요
  const go = () => {
    if (ctx.mode === 'pick') return; // 쓰러지자마자 전직 화면을 열었어요. 돌아올 때 체력을 채워요
    const toll = !S.beaten; if (D) S.lost++;
    ctx.ui.closeAll(); ctx.field.leave(); settle(toll ? 0 : stageNow().zone, toll ? 0 : stageNow().n);
    const at = toll ? ctx.world.start : ctx.field.padOf(stageNow().zone);
    place3(at.x, at.z, Math.PI); fullHp(); ctx.field.enter(); if (!toll) ctx.field.warp(); mood = -1; snapFocus(); save(); airNow();
    if (D) ctx.ui.toast(`보스 체력 ${Math.max(1, Math.ceil(left * 100))}% 남음`); else if (drop) ctx.ui.toast(`${stageNow().name} 사냥터로 이동`);
    ctx.ui.refresh(); tollFight(1200);
    if (D && D.stage !== undefined) { track('boss_lose', { who: masterTitle(D), secs: Math.round(secs) }); kitEnd('lose', D, secs, { 남은체력: Math.ceil(left * 100) }); }
  };
  if (!veil(go)) setTimeout(go, 300);
}

// ───────── 캐릭터 고르기와 전직 ─────────
// 객잔 앞에 셋이 나란히 서고, 고른 캐릭터가 가운데로 나와 자기 무공을 되풀이해 보여요
const SHOW = { sword: ['slashR', 'slashL', 'spin'], poison: ['palm'], dart: ['throw'] }, SIDE = { x: 0.663, z: -0.748 }, BACK = { x: -0.748, z: -0.663 };
const crew = []; let pickJob = -1, chosen = LINE_IDS[0], showT = 0, showN = 0, wasAt = 0, wasTone = 0; // pickJob: 고르는 직업 단계. 고르는 중이 아니면 -1. wasAt: 고르러 오기 전에 있던 지역
const slotOf = (i) => ((i - LINE_IDS.indexOf(chosen) + 4) % 3) - 1; // 가운데가 0, 양옆이 -1과 1
function spotOf(i, out) { const h = ctx.world.start, k = slotOf(i), b = k ? 0.6 : -0.55; out.x = h.x + SIDE.x * 0.85 * k + BACK.x * b; out.z = h.z + SIDE.z * 0.85 * k + BACK.z * b; return out; }
function clearCrew() { for (const c of crew.splice(0, crew.length)) { scene.remove(c.fig.root); c.fig.dispose(); } }
function openPick(job = S.job + 1) {
  if (pickJob >= 0 || veiling || ctx.mode === 'end') return false;
  if (job > 0 ? !capped() || job !== S.job + 1 : !!S.way) return false;
  if (ctx.field.fighting) { ctx.ui.toast('보스전 중에는 전직할 수 없습니다'); return false; }
  return veil(() => {
    ctx.ui.closeAll(); ctx.field.leave(); wasAt = Math.max(0, landed); wasTone = Math.max(0, tone); settle(0); pickJob = job; chosen = LINES[S.way] ? S.way : LINE_IDS[0]; showT = 0.7; showN = 0; ctx.hero.root.visible = false;
    LINE_IDS.forEach((id, i) => {
      const fig = makeFigure({ hero: true, mask: null, weapon: 'sword', hat: 'band' }), at = spotOf(i, {}); fig.setGear(classLook(id, job));
      fig.root.position.set(at.x, ctx.world.groundY(at.x, at.z), at.z); fig.root.rotation.y = 0.845; fig.loop('idle'); scene.add(fig.root); crew.push({ id, fig });
    });
    setMode('pick'); blend = 0; mood = -1; pickCover = coverTo = ctx.ui.pick(job, chosen) || 0.55;
    if (ctx.snd && job > 0) ctx.snd.play('gong', { gain: 0.5 }); setTimeout(() => { if (ctx.mode === 'pick') hail(); }, 350);
  }, job > 0);
}
function hail() { const at = spotOf(LINE_IDS.indexOf(chosen), {}); if (ctx.fx) ctx.fx.burst(V(at.x, ctx.world.groundY(at.x, at.z) + 0.05, at.z), { color: LINES[chosen].color, size: 1.8, secs: 0.7 }); } // 고른 캐릭터의 발밑에서 빛이 솟아요
function choose(id) {
  if (ctx.mode !== 'pick' || !LINES[id] || id === chosen) return;
  chosen = id; showT = 0.45; showN = 0; if (ctx.snd) ctx.snd.play('page', { gain: 0.6 }); coverTo = ctx.ui.pick(pickJob, id) || coverTo; hail();
}
const spot = { x: 0, z: 0 };
function pickStep(dt) {
  pickCover = damp(pickCover, coverTo, 7, dt);
  crew.forEach((c, i) => {
    const r = c.fig.root, at = spotOf(i, spot); r.position.x = damp(r.position.x, at.x, 9, dt); r.position.z = damp(r.position.z, at.z, 9, dt); r.position.y = ctx.world.groundY(r.position.x, r.position.z);
    r.rotation.y = damp(r.rotation.y, Math.atan2(cam.position.x - r.position.x, cam.position.z - r.position.z), 8, dt);
    c.fig.loop(c.id === chosen ? 'ready' : 'idle'); c.fig.speed = 0;
  });
  if ((showT -= dt) <= 0) { showT = 1.6; coverTo = ctx.ui.pick(pickJob, chosen) || coverTo; const c = crew.find((q) => q.id === chosen); if (c) showOff(c); }
  for (const c of crew) c.fig.update(dt);
}
function showOff(c) { // 고른 캐릭터가 그 직업의 무공을 되풀이해 보여요. 전직할수록 크고 화려해요
  const job = Math.max(0, pickJob);
  const list = SHOW[c.id], clip = list[showN++ % list.length], r = c.fig.root, x = Math.sin(r.rotation.y), z = Math.cos(r.rotation.y), p = r.position; c.fig.play(clip, { wind: 0.2 });
  setTimeout(() => {
    if (ctx.mode !== 'pick' || !crew.includes(c) || !ctx.fx) return; const fx = ctx.fx, s = ctx.snd, color = LINES[c.id].color, front = V(p.x + x * 0.55, p.y + 1.05, p.z + z * 0.55), out = (d, k, h) => V(p.x + x * d + z * k, p.y + h, p.z + z * d - x * k); // out: 앞으로 d, 옆으로 k, 높이 h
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
  }, 200);
}
function closePick() { clearCrew(); pickJob = -1; ctx.ui.closePick(); ctx.hero.root.visible = true; }
function confirmPick() { // 고른 캐릭터로 다시 태어나요. 레벨 1과 새 스킬 넷으로 마당에서 시작하고, 장비와 은자는 그대로예요
  if (ctx.mode !== 'pick') return;
  const first = pickJob === 0, id = chosen;
  veil(() => {
    if (!(first ? takeWay(id) : takeJob(id))) { closePick(); backToField(); return; }
    if (ALL && !first) outfit(S.job, JOB_LV);
    const i = S.job * PER, why = first ? '' : stageLock(i); if (!first && !why) S.stage = i; // 앞 지역의 보스가 남았으면 거기부터 마저 이겨야 해요
    if (why) setTimeout(() => ctx.ui.toast(why), 2400);
    closePick(); ctx.dressHero(); fullHp(); if (!first) settle(STAGES[S.stage].zone < 3 ? 0 : 3, 0); const st = ctx.world.start; place3(st.x, st.z, 0.845);
    glide(1.7); snapStart(); setMode('field'); ctx.field.enter(); ctx.field.ascend(jobName(), LINES[id].color); ctx.ui.zone(jobName()); // 새 직업 이름이 크게 떠요
    mood = -1; save(); airNow(); ctx.ui.refresh(); track(first ? 'way_pick' : 'job_up', { way: id, job: S.job });
    if (first) { if (away) welcome(away); away = 0; tollFight(1200); } else pf('submitScore', full30());
  }, true);
}
function backToField() { settle(wasAt, wasTone); setMode('field'); ctx.field.enter(); snapFocus(); mood = -1; airNow(); ctx.ui.refresh(); }
function cancelPick() { if (ctx.mode !== 'pick' || pickJob < 1) return false; return veil(() => { closePick(); backToField(); }); } // 맨 처음에는 꼭 골라야 해요
bus.on('endClose', () => setMode('field'));

function start() {
  if (started || ctx.mode !== 'title') return; started = true;
  const s = ctx.snd; if (s) { s.wake(); s.preload(); s.play('draw', { gain: 0.6 }); } airNow();
  away = S.at ? Date.now() - S.at : 0;
  save(); track('start', { lv: level(), job: S.job, stage: S.stage, bg: full ? 1 : 0 });
  if (!S.way) { openPick(0); return; }
  glide(1.7); snapStart(); setMode('field');
  if (away) welcome(away); away = 0; tollFight(1500);
}
function welcome(ms) { const r = offline(ms); if (!r) return; ctx.dressHero(); fullHp(); ctx.ui.away(r); save(); }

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
  if (ctx.mode === 'pick') run('고르기', () => pickStep(dt)); else { run('들판', () => ctx.field.update(dt)); run('주인공', () => hero.update(dt)); }
  run('카메라', () => camera(dt, raw));
  run('때', () => dusk(raw));
  run('세상', () => ctx.world.update(dt, ctx.mode === 'pick' && crew.length ? crew[LINE_IDS.indexOf(chosen)].fig.root.position : hero.root.position));
  run('효과', () => ctx.fx.update(dt));
  run('화면', () => { ctx.ui.update(dt); showRate(); });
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
    if (by) { e.preventDefault(); choose(LINE_IDS[(LINE_IDS.indexOf(chosen) + by + LINE_IDS.length) % LINE_IDS.length]); } else if (enter && !e.repeat) { e.preventDefault(); confirmPick(); } else if (e.code === 'Escape') cancelPick();
    return;
  }
  if (ctx.mode !== 'field' || (ctx.ui && ctx.ui.anyOpen)) return;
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
  if (ctx.mode !== 'field') return; if (ctx.field.fighting) time.slow(0.25, 0.7); else if (!ctx.ui.anyOpen) welcome(ms); // 보스전 중이었으면 잠깐 천천히
});
addEventListener('pagehide', () => { if (started) save(); });

// ───────── 토스 틀이 부르는 것 ─────────
window.MM_GAME = {
  setInsets(i) { const s = document.documentElement.style; for (const [k, n] of [['--st', 'top'], ['--sr', 'right'], ['--sb', 'bottom'], ['--sl', 'left']]) s.setProperty(k, `${Math.max(0, (i && i[n]) || 0)}px`); dispatchEvent(new Event('resize')); },
  back() { // 안드로이드 뒤로 가기. 닫을 것이 있으면 닫고 참을 돌려줘요
    if (ctx.mode === 'pick') return !!cancelPick();
    if (ctx.ui && ctx.ui.anyOpen) { ctx.ui.closeAll(); if (won) winDone(false); return true; }
    return false;
  },
};

// ───────── 처음 ─────────
function outfit(job, lv) { // 맛보기 판(?all, ?job=3): 그 전직 단계의 레벨에 어울리는 장비와 스테이지를 갖춰 줘요. 레벨 30이면 그 지역의 마지막 스테이지에 서요
  const top = job * PER + (lv >= JOB_LV ? PER - 1 : 0), from = Math.max(0, top - 1), L = (from + 1) * (JOB_LV / PER), up = Math.min(UP_MAX, 3 + job * 3); // 바로 앞 스테이지에서 맞춘 차림
  Object.assign(S, { beaten: 1, job, lv, top, stage: top, coin: Math.round(3000 * 3 ** job), sk: lv >= JOB_LV ? [8, 8, 8, 8] : [1, 1, 1, 1] });
  SLOT_IDS.forEach((k, i) => { const g = i % 3 ? 2 : 3; S.gear[k] = { g, p: (L + 0.5) * GRADE[g].k, up, s: from + 1 }; });
  S.own = S.own.map((n, i) => (i < top ? BOOK_ALL : 0)); S.seen.p11 = 1; if (!S.way) S.way = LINE_IDS[0];
}
async function boot() {
  const P = window.MM_PLATFORM;
  if (P && P.ready) await Promise.race([Promise.resolve(P.ready).catch(() => {}), new Promise((ok) => setTimeout(ok, 1500))]);
  const had = load(); if (!had || !S.seen.p11) { if (ALL) outfit(0, JOB_LV); else if (TRY) outfit(TRY - 1, JOB_LV); }
  build('snd', () => makeSnd()); if (ctx.snd) ctx.snd.setMute(S.mute);
  build('fx', () => makeFx(ctx)); if (ctx.fx) ctx.fx.leaves(FALL[0]);
  await place();
  build('hero', () => makeFigure({ hero: true, mask: null, weapon: 'sword', hat: 'band' }));
  scene.add(ctx.hero.root); ctx.dressHero(); ctx.heroHp = heroStats().hp;
  build('ui', () => makeUi(ctx));
  build('field', () => makeField(ctx));
  const st = ctx.world.start; ctx.hero.root.position.set(st.x, ctx.world.groundY(st.x, st.z), st.z); ctx.hero.root.rotation.y = 0.35; ctx.hero.loop('idle');
  if (ctx.world.openGate && S.beaten > 0) ctx.world.openGate(0); // 다른 지역에는 포탈로 가요
  settle(0); snapFocus(); setMode('title'); ctx.field.enter();
  dusk(0.016); camera(0.016, 0.016); ctx.world.update(0.016, ctx.hero.root.position);
  try { await Promise.race([gl.compileAsync(scene, cam), new Promise((ok) => setTimeout(ok, 2500))]); } catch (e) { /* 못 미리 만들면 그릴 때 만들어요 */ }
  last = performance.now(); requestAnimationFrame(frame);
  requestAnimationFrame(() => requestAnimationFrame(() => { loadEl.classList.add('off'); setTimeout(() => loadEl.remove(), 700); }));
  kit('init', { slug: 'mumyeong', title: '떠돌이 검객 키우기' }); kit('setIdle', true); seatRate(); pf('opened');
}
boot().catch((e) => { report(e, '처음'); const s = loadEl.querySelector('span'); if (s) s.textContent = '실행 중 오류가 발생했습니다. 새로고침해 주세요'; });
