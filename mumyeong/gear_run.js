// 장비의 금빛 줄과 강화의 마디가 들판에서 하는 일. 무엇이 얼마나 센지는 data.js의 GILT와 MARK에 있고, 여기서는 터질 때를 세고 그림과 피해를 내요.
// field.js가 makeGilt를 한 번 부르고, 기본 공격과 스킬과 처치 때마다 아래 이름들을 불러요. 세기는 stat.gilt(입고 있는 금빛 줄)와 강화 수에서 그때그때 읽어요.
import { THREE, S, V, view, chance, rnd, clamp, angDiff, dotTex, SLOT_IDS } from './core.js';
import { MARK, markStep, markV } from './data.js';

const INK = '#ffd76a', GLOW = ['#8fd0ff', '#ffd25a', '#ff8a3c']; // 금빛 줄의 빛깔, 마디마다 몸에 도는 빛(+10 푸른빛, +15 금빛, +20 불빛)
const WAVE = { every: 4, long: 6, wide: 1.2, mark: 0.9 }; // 검기: 금빛 줄이 세는 수, 날아가는 거리(m), 폭의 절반, 마디의 검기가 주는 피해(공격력에 곱해요)
const QUICK = 3, RUN = 2, KILLS = 30, PACK = [5, 3]; // 공격 속도와 이동 속도가 이어지는 초, 다음 스킬이 세지는 처치 수, 붙은 적의 수와 거리
const SPILL = 0.6, STOP = 1; // 늘어난 범위의 적이 받는 몫, '멈춘 뒤 첫 공격'이 되려면 걸어야 하는 거리(m)
// 기본 공격이 본디 닿는 거리(직업마다). FRONT는 주인공 앞, SPOT은 노린 적의 둘레예요
const FRONT = { sword: [2.2, 2.3, 3, 3.3, 3.6, 4], dao: [2.7, 2.9, 3.4, 3.8, 4.2, 4.7], twin: [2.5, 2.6, 2.8, 3, 3.2, 3.5], fist: [2.5, 2.6, 2.8, 3, 3.2, 3.5], spear: [3.4, 3.6, 3.9, 4.2, 4.5, 4.9], fan: [3.8, 4.1, 4.6, 5.1, 5.7, 6.4] };
const SPOT = { poison: [1.7, 2.1, 2.7, 3, 3.3, 3.6], dart: [1.5, 1.6, 1.8, 2, 2.2, 2.5], bow: [1.5, 1.6, 1.8, 2, 2.2, 2.5], beast: [1.4, 1.6, 1.9, 2.2, 2.6, 3.1] };

// F: 스킬 파일이 쓰는 도구 묶음, H: { cool: 스킬마다 남은 시간, casting: 스킬을 쓰는 중인지, calm: 강화 스킬인지, again: 스킬 한 번 더, label: 머리 위 글, over: 머리 위 자리 }
export function makeGilt(F, H) {
  let t = 0, beat = 0, beatM = 0, mine = null, walk = 0, quick = 0, run = 0, kills = 0, loaded = false, packed = false, lookT = 0, trailT = 0; // beat와 beatM: 금빛 줄과 마디가 따로 세는 공격 수, mine: 지금 내는 기본 공격의 표 { at: 낸 때, end: 마지막 것이 닿는 때, done: 첫 타격이 지났는지 }
  let aura = null, auraOn = null, word = []; // word: 창을 닫으면 보여 줄 새 마디들
  const on = (id) => (F.stat.gilt && F.stat.gilt[id]) || 0, mark = (slot) => markV(slot), far = () => !!SPOT[S.way];
  const live = (f) => f && f.alive && f.drop <= 0, heavy = (f) => f.boss || f.rich || f.big, ready = (i, say) => { H.cool[i] = 0; H.label(say); F.snd('cue', { gain: 0.5, rate: 1.5 }); F.fx('glint', F.me.fig.chest, { secs: 0.45, size: 0.9 }); };

  function wave(f, k, color) { // 앞으로 날아가는 초승달. 지나간 자리의 적이 모두 맞아요
    if (!F.ok()) return; const me = F.me, yaw = live(f) ? F.toward(me, f) : me.yaw, x = me.x, y = me.y + 0.8, z = me.z, long = Math.max(WAVE.long, live(f) ? F.gapOf(f, me) + 0.6 : 0), cut = new Set(), sx = Math.sin(yaw), cz = Math.cos(yaw);
    F.fx('crescent', V(x + sx * 0.4, y, z + cz * 0.4), yaw, { long, secs: 0.4, color, size: 2.5 }); F.fx('crescent', V(x, y + 0.12, z), yaw, { long: long * 0.9, secs: 0.34, color: '#fffbe8', size: 1.5 }); F.snd('swingBig', { gain: 0.45, rate: 1.3 });
    for (let i = 0; i < 5; i++) F.later(0.03 + i * 0.06, () => {
      if (!F.ok()) return; const r = 0.7 + ((long - 0.7) * i) / 4, px = x + sx * r, pz = z + cz * r;
      for (const o of F.foes.slice()) if (live(o) && !cut.has(o) && Math.hypot(o.x - px, o.z - pz) < WAVE.wide) { cut.add(o); F.strike(o, F.roll(k), { zap: true, main: cut.size === 1, quiet: cut.size > 2, color }); }
    });
  }
  function land(f, q, w) { // 기본 공격이 처음 닿은 순간. 넓어진 범위, 둘 더, 연타, 치명타가 여기서 나와요
    const at = far() ? w.at : t - 0.01, spot = { x: f.x, y: f.y, z: f.z }, wide = on('gWide'), more = on('gMore'), cut = on('gCrit'), part = (k) => ({ dmg: q.dmg * k, crit: false, of: false }), fresh = (o) => live(o) && o !== f && !(o.struck >= at); // fresh: 이번 공격에 안 맞은 적
    if (cut && q.crit) { for (let i = 0; i < 4; i++) if (H.cool[i] > 0) H.cool[i] = Math.max(0, H.cool[i] - cut); F.fx('flow', V(f.x, f.y + 1, f.z), F.me.fig.chest, { n: 4, color: INK, secs: 0.35 }); }
    if (chance(mark('glove'))) F.later(0.11, () => { const o = F.ok() && (live(f) ? f : F.foes.filter((e) => live(e) && F.gapOf(e, spot) < 3).sort((a, b) => F.gapOf(a, spot) - F.gapOf(b, spot))[0]); if (!o) return; F.fx('impact', V(o.x, o.y + o.fig.height * 0.6, o.z), { color: GLOW[1], size: 1.5 }); F.strike(o, { dmg: q.dmg, crit: q.crit, of: false }, { main: true, big: true, color: GLOW[1] }); });
    if (!wide && !more) return;
    F.later(far() ? Math.max(0.2, w.end - t) : 0.04, () => { // 멀리서 던지는 쪽은 남은 것까지 다 닿은 뒤에
      if (!F.ok()) return; const me = F.me, j = clamp(S.job, 0, 5);
      if (wide) {
        const R = (far() ? SPOT[S.way] : FRONT[S.way] || FRONT.sword)[j] * (1 + wide), c = far() ? spot : me; let n = 0;
        if (far()) F.fx('ring', V(c.x, c.y + 0.08, c.z), { color: INK, size: R * 1.9, secs: 0.32, flat: true }); else F.fx('crescent', V(me.x, me.y + 0.7, me.z), me.yaw, { long: R * 0.9, secs: 0.26, color: INK, size: R * 0.75 });
        for (const o of F.foes.slice()) if (fresh(o) && F.gapOf(o, c) < R && (far() || Math.abs(angDiff(me.yaw, F.toward(me, o))) < 1.5)) F.strike(o, part(SPILL), { quiet: n++ > 1, color: INK });
      }
      if (more) F.around(far() ? 7.5 : 5, 99).filter(fresh).slice(0, 2).forEach((o) => { F.fx('lance', V(spot.x, spot.y + 1, spot.z), V(o.x, o.y + 1, o.z), { secs: 0.16, color: INK, size: 0.6 }); F.strike(o, part(more), { quiet: true, color: INK }); });
    });
  }

  // ───────── 몸에 도는 빛 ─────────
  const AT = { sword: ['tip', 'hand'], glove: ['palm', 'hand'], hat: ['head'], robe: ['chest'], shoe: ['root'], charm: ['chest'] }, SIZE = { sword: 0.62, glove: 0.34, hat: 0.5, robe: 0.95, shoe: 0.8, charm: 0.34 };
  let fig = null, worn = '', dots = [], tex = null;
  function dress() { // +10이 넘은 칸마다 그 자리에 둥근 빛을 달아요. 인형이 바뀌면 새 인형에 옮겨 달아요
    const key = SLOT_IDS.map((k) => markStep(k)).join(''); if (F.me.fig === fig && key === worn) return; fig = F.me.fig; worn = key;
    for (const d of dots) { d.removeFromParent(); d.material.dispose(); } dots = []; if (!tex) tex = dotTex();
    for (const slot of SLOT_IDS) {
      const n = markStep(slot); if (!n) continue;
      for (const name of AT[slot]) {
        if (!fig[name]) continue; const d = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: GLOW[n - 1], transparent: true, opacity: 0.2 + n * 0.11, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
        d.userData = { shared: true, size: SIZE[slot] * (0.8 + n * 0.22), a: rnd(6) }; d.position.set(0, slot === 'shoe' ? 0.12 : slot === 'hat' ? 0.12 : slot === 'charm' ? 0.12 : 0, slot === 'charm' ? 0.12 : 0); d.renderOrder = 4; fig[name].add(d); dots.push(d);
      }
    }
  }
  function pulse() { for (const d of dots) d.scale.setScalar(d.userData.size * (1 + 0.14 * Math.sin(t * 4 + d.userData.a))); }
  function trail() { // 질풍과 처치한 뒤의 빠른 걸음: 발 뒤로 바람 줄기와 먼지
    const n = markStep('shoe'), me = F.me; if (!(n || t < run) || Math.abs(me.v) < 1.5 || trailT > 0) return; trailT = 0.22;
    const sx = Math.sin(me.yaw), cz = Math.cos(me.yaw), s = rnd(-0.3, 0.3), y = me.y + rnd(0.15, 0.7), long = 0.9 + n * 0.3; F.fx('lance', V(me.x - sx * (0.4 + long) + cz * s, y, me.z - cz * (0.4 + long) - sx * s), V(me.x - sx * 0.3 + cz * s, y, me.z - cz * 0.3 - sx * s), { secs: 0.2, color: t < run ? INK : '#dff3ff', size: 0.14 + n * 0.03 });
    if (n > 1 || t < run) F.fx('dust', V(me.x - sx * 0.3, me.y + 0.05, me.z - cz * 0.3), { n: 2, size: 0.5 + n * 0.1 });
  }
  function shineOff() { if (aura && aura.stop) aura.stop(); aura = null; auraOn = null; }
  function tell() { // 창을 닫으면 새로 닿은 마디를 하나씩 크게 보여 줘요
    word.forEach((slot, i) => F.later(0.15 + i * 0.5, () => {
      const me = F.me, C = GLOW[Math.max(0, markStep(slot) - 1)], at = V(me.x, me.y + 0.06, me.z); F.beam(C, 1, 1.1); F.fx('word', MARK[slot].name, { p: H.over(), cls: 'gold', secs: 1.1 });
      F.fx('burst', at, { color: C, size: 3, secs: 0.9 }); F.fx('ring', at, { color: C, size: 4, secs: 0.6, flat: true }); F.snd('gong', { gain: 0.5 }); F.snd('level', { gain: 0.5, delay: 0.05 });
    })); word = [];
  }

  return {
    style(T) { const k = on('gFirst'); if (!k || walk < STOP) { walk = 0; return T; } walk = 0; const me = F.me; F.fx('ring', V(me.x, me.y + 0.07, me.z), { color: INK, size: 2, secs: 0.25, flat: true }); return { ...T, dmg: T.dmg * (1 + k) }; }, // 걷다가 멈춘 뒤 첫 공격
    swing(f) { // 기본 공격을 시작할 때
      mine = { at: t, end: 0, done: false }; const k = on('gWave'), n = mark('sword');
      if (k && ++beat >= WAVE.every) { beat = 0; F.later(0.16, () => wave(f, k, INK)); }
      if (n && ++beatM >= n) { beatM = 0; F.later(0.24, () => wave(f, WAVE.mark, GLOW[markStep('sword') - 1] || INK)); }
    },
    // 누가 낸 피해인지 q.of에 적어요. 표: 기본 공격, null: 스킬, false: 여기서 더 때린 것, 없으면 기본 공격이 곁의 적에게 나눠 준 것
    own(q, w = mine) { q.of = w; return q; }, span(secs) { if (mine) mine.end = t + secs; return mine; }, done() { mine = null; }, // span: 여러 개를 이어 던질 때, 마지막 것이 닿기까지의 초
    hit(f, q, o) { const w = q.of; if (o.by || o.zap || w === null || w === false) return; f.struck = t; if (w && o.main && !w.done) { w.done = true; land(f, q, w); } }, // 무엇이든 맞을 때마다
    hunt: (f, q, o) => (q.of === null && !o.by && !o.zap && heavy(f) ? 1 + on('gHunt') : 1), pace: () => 1 + (t < run ? on('gRun') : 0), // 우두머리와 정예와 보스가 스킬에 더 받는 몫, 걸음에 곱하는 몫
    haste: () => (t < quick ? on('gQuick') : 0), atk: () => (packed ? on('gPack') : 0), shield: () => (H.casting() ? Math.min(0.6, on('gGuard')) : 0),
    cool: (k) => (k === 3 ? 1 - on('gUlt') : 1), // 필살기 대기 시간에 곱하는 몫
    num(k, n) { // 둘째 스킬의 범위와 셋째 스킬의 세기
      const b = k === 1 ? on('gBroad') : 0, p = k === 2 && H.calm(k) ? on('gThird') : 0; if (!b && !p) return n; const o = { ...n };
      if (b) { let any = false; for (const q of ['wide', 'long', 'half']) if (o[q]) { o[q] *= 1 + b; any = true; } if (o.half) o.half = Math.min(1.55, o.half); if (!any && o.hits) o.hits = Math.ceil(o.hits * (1 + b)); } // 범위가 따로 없이 여럿에게 날아가는 스킬은 수가 늘어요
      if (p) { if (o.haste) o.haste *= 1 + p; if (o.darts) o.darts = Math.ceil(o.darts * (1 + p)); } return o;
    },
    up(k) { // 이번 스킬의 위력에 곱하는 몫
      let m = k === 2 ? 1 + on('gThird') : 1; if (H.calm(k)) return m;
      const load = on('gLoad');
      if (loaded && load) { loaded = false; kills = 0; m *= 1 + load; shineOff(); const me = F.me; F.fx('burst', V(me.x, me.y + 0.05, me.z), { color: INK, size: 3.4, secs: 0.8 }); F.snd('legend', { gain: 0.4, rate: 1.3 }); } return m;
    },
    cast(k, f, secs, m) { // 스킬을 쓴 바로 뒤. 돌려주는 값은 더 걸리는 시간
      if (on('gQuick')) { quick = t + QUICK; F.fx('glint', F.me.fig.palm, { secs: 0.5, size: 0.8 }); } if (k === 3 && on('gMend')) F.mend(on('gMend'), INK);
      if (on('gGuard')) F.fx('ring', V(F.me.x, F.me.y + 0.9, F.me.z), { color: INK, size: 2, secs: Math.min(0.9, secs + 0.1), flat: true });
      let more = 0; if (!k && chance(on('gAgain'))) { more = secs; F.later(secs + 0.06, () => { const o = F.ok() && (F.keep(f, 8) || null); if (!o) return; H.label('한 번 더'); F.snd('skill', { gain: 0.5, rate: 1.15 }); H.again(k, o, m); }); }
      if (chance(mark('hat'))) F.later(secs + more + 0.3, () => { if (F.ok()) ready(k, MARK.hat.name); }); return more;
    },
    kill() {
      if (on('gRun')) run = t + RUN; if (on('gLoad') && !loaded && ++kills >= KILLS) { loaded = true; H.label('기운 충만'); F.snd('cue', { gain: 0.5, rate: 0.9 }); }
      if (chance(on('gReady'))) { let i = -1; for (let n = 0; n < 4; n++) if (H.cool[n] > 0.5 && (i < 0 || H.cool[n] > H.cool[i])) i = n; if (i >= 0) ready(i, '스킬 준비'); } // 가장 오래 남은 것이 준비돼요
    },
    loot() { const v = on('gLoot'); return Math.floor(v) + (chance(v % 1) ? 1 : 0); }, // 우두머리가 더 떨구는 수
    step(dt) { // 주인공이 서 있는 동안 매번
      t += dt; trailT -= dt; const me = F.me; if (Math.abs(me.v) > 0.8) walk += Math.abs(me.v) * dt;
      if ((lookT -= dt) <= 0) { lookT = 0.25; dress(); const was = packed; packed = !!on('gPack') && F.crowd(PACK[1]) >= PACK[0]; if (packed && !was) F.fx('ring', V(me.x, me.y + 0.07, me.z), { color: INK, size: PACK[1] * 1.6, secs: 0.5, flat: true }); if (loaded && !on('gLoad')) { loaded = false; kills = 0; } }
      if (loaded && auraOn !== me.fig) { shineOff(); auraOn = me.fig; aura = F.fx('aura', me.fig.root, { color: INK, r: 0.9 }); } else if (!loaded && auraOn) shineOff();
      if (view.rest) return; pulse(); trail();
    },
    note(list) { for (const k of list) if (!word.includes(k)) word.push(k); }, tell,
    off() { shineOff(); mine = null; walk = quick = run = 0; packed = false; }, // 들판을 떠날 때
  };
}
