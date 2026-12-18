// 오피스 인턴: shared state, constants and helpers. No top-level side effects besides plain objects.
import * as THREE from 'three';
export { THREE };

export const Q = (() => { try { return new URLSearchParams(location.search); } catch (e) { return new URLSearchParams(''); } })();

// render refs (filled by main.js)
export const R = { renderer: null, scene: null, camera: null, ov: null, ovCam: null, clock: null, protos: {}, chars: {}, clips: {}, atlas: null, mobile: false, low: false, w: 1, h: 1 };
// world refs (filled by world.js)
export const W = { colliders: [], ia: [], slots: [], surfaces: [], doors: [], boxes: [], loose: [], litter: [], spills: [], lights: {}, zones: {}, nav: null, spots: {}, insts: {}, grabs: [], grabProps: [], shards: [], sheets: [], targets: [], mess: 0 };
// player
export const P = { x: 0, z: -1.6, yaw: Math.PI, pitch: 0, vx: 0, vz: 0, held: null, sit: null, bob: 0, stepT: 0, push: 0, run: false, look: null, busy: 0, block: 0 };
// game state, replaced by newWeek()/load()
export const G = {};
// npc lists (filled by people.js)
export const N = { list: [], byId: {}, boss: null };

export const CFG = {
  SEC_PER_MIN: 0.8,       // 하루 09:00~18:00 = 540분 = 약 7분 12초
  DAY_START: 530,         // 08:50
  WORK_START: 540,        // 09:00
  LUNCH: 720,             // 12:00
  WORK_END: 1080,         // 18:00
  HARD_END: 1200,         // 20:00 경비 잠금
  SUN_END: 900,           // 일요일은 15:00까지
  REACH: 2.5,
  EYE: 1.62,
  WALK: 3.1, RUN: 5.2,
  PAY: 80000,             // 인턴 일당
  LV: [0, 150, 400, 750, 1200],
};
// C(v5): 직급과 일당. endDay가 G.rank로 고름 (인턴은 CFG.PAY 그대로)
export const RANKS = {
  intern: { name: '인턴', pay: 80000 },
  staff: { name: '정규직 사원', pay: 110000 },
  lead: { name: '팀장', pay: 140000 },
};

// R(v6): 나를 부르는 말. 직급이 오르면 말이 나가는 자리(자막, 말풍선, 톡, 직원방, 방송 채팅)에서 '인턴'을 바꿔 부름
// 도윤이 얘기, 지난 얘기('인턴 때'), 게임 이름은 그대로 둠
const CALL_KEEP = ['인턴이랑 신입', '인턴이 정규직', '인턴이 팀장', '연장된 인턴', '인턴 또 연장', '인턴 연장', '신입 인턴', '다시 인턴', '인턴 아니', '인턴 때', '오피스 인턴', '인턴 생존기', '인턴폰'];
const STAFF_JOSA = { 이에요: '예요', 이었: '였', 이: '가', 은: '는', 을: '를', 과: '와', 아: '야', 으로: '로' };
export function callAs(s) {
  const r = G.rank;
  if ((r !== 'staff' && r !== 'lead') || typeof s !== 'string' || s.indexOf('인턴') < 0) return s;
  const keep = [];
  let t = s;
  for (const k of CALL_KEEP) if (t.indexOf(k) >= 0) t = t.split(k).join('\u0001' + (keep.push(k) - 1) + '\u0002');
  if (r === 'lead') t = t.replace(/인턴( 씨|님|아)?/g, (m, h) => (h === '아' ? '팀장' : h ? '팀장님' : '팀장'));
  else {
    t = t.replace(/인턴(님| 씨)?(이에요|이었|이[랑라네구다야지고면며냐나니요죠세시던든래거잖]|이|은|을|과|아|으로)?/g, (m, h, j) => {
      if (h) return '막내' + h + (j || '');
      if (!j) return '막내';
      if (STAFF_JOSA[j]) return '막내' + STAFF_JOSA[j];
      return '막내' + j.slice(1); // 인턴이랑 -> 막내랑
    });
  }
  return keep.length ? t.replace(/\u0001(\d+)\u0002/g, (m, i) => keep[+i]) : t;
}

export const DAYS = ['월요일', '화요일', '수요일', '목요일', '금요일', '토요일', '일요일'];
export const DAYS1 = ['월', '화', '수', '목', '금', '토', '일'];

// zone: where an item may be shelved. sup = 비품 캐비닛, goods = 굿즈 창고
// L(oi2): lounge = 라운지 간식과 음료(옛 쇼룸 선반, 탕비실 선반), cold면 음료 냉장고에도, bar = 커피 바 재료 칸
export const PRODUCTS = {
  a4:      { name: 'A4 용지', zone: 'sup', cost: 4500, perBox: 5, dims: [0.3, 0.055, 0.21], c1: '#f4f4f0', c2: '#2b6cb0', shape: 'flat' },
  toner:   { name: '토너', zone: 'sup', cost: 38000, perBox: 2, dims: [0.34, 0.11, 0.12], c1: '#202428', c2: '#e53e3e', shape: 'box' },
  pen:     { name: '볼펜 세트', zone: 'sup', cost: 3000, perBox: 12, dims: [0.16, 0.03, 0.07], c1: '#e8eef7', c2: '#1a4fa0', shape: 'flat' },
  postit:  { name: '포스트잇', zone: 'sup', cost: 1500, perBox: 12, dims: [0.08, 0.045, 0.08], c1: '#ffe14d', c2: '#e0a800', shape: 'flat' },
  ramen:   { name: '컵라면', zone: 'lounge', cost: 1000, perBox: 12, dims: [0.11, 0.1, 0.11], c1: '#f2f2f2', c2: '#d62828', shape: 'cup' },
  snack:   { name: '과자', zone: 'lounge', cost: 1200, perBox: 12, dims: [0.15, 0.21, 0.05], c1: '#f77f00', c2: '#fcbf49', shape: 'bag' },
  choco:   { name: '초코바', zone: 'lounge', cost: 800, perBox: 20, dims: [0.13, 0.025, 0.045], c1: '#4a2511', c2: '#e9c46a', shape: 'flat' },
  cola:    { name: '제로콜라', zone: 'lounge', cold: true, cost: 900, perBox: 24, dims: [0.066, 0.123, 0.066], c1: '#151515', c2: '#e63946', cap: '#c9ccd1', shape: 'bottle' },
  energy:  { name: '에너지드링크', zone: 'lounge', cold: true, cost: 1500, perBox: 12, dims: [0.058, 0.155, 0.058], c1: '#1f2b6b', c2: '#c6f432', cap: '#c9ccd1', shape: 'bottle' },
  water:   { name: '생수', zone: 'lounge', cold: true, cost: 400, perBox: 12, dims: [0.07, 0.22, 0.07], c1: '#bfe3ff', c2: '#1d70b8', shape: 'bottle' },
  beans:   { name: '원두', zone: 'bar', cost: 4500, perBox: 4, dims: [0.14, 0.22, 0.07], c1: '#3b2a20', c2: '#c8a165', shape: 'bag' },
  milk:    { name: '우유', zone: 'bar', cost: 2500, perBox: 6, dims: [0.095, 0.2, 0.095], c1: '#ffffff', c2: '#2f80ed', shape: 'box' },
  cups:    { name: '종이컵', zone: 'bar', cost: 2000, perBox: 5, dims: [0.085, 0.26, 0.085], c1: '#f7f4ee', c2: '#8b5e3c', cap: '#f7f4ee', shape: 'bottle' },
  coffee:  { name: '커피믹스', zone: 'bar', cost: 4000, perBox: 6, dims: [0.2, 0.12, 0.09], c1: '#b5121b', c2: '#f6c343', shape: 'box' },
  acryl:   { name: '아크릴 스탠드', zone: 'goods', cost: 3000, market: 12000, perBox: 10, dims: [0.1, 0.16, 0.035], c1: '#ffffff', c2: '#7b5cff', shape: 'box' },
  keyring: { name: '키링', zone: 'goods', cost: 1500, market: 7000, perBox: 16, dims: [0.075, 0.12, 0.02], c1: '#ffffff', c2: '#ff4f8b', shape: 'box' },
  plush:   { name: '괴짜몬 인형', zone: 'goods', cost: 7000, market: 25000, perBox: 6, dims: [0.17, 0.22, 0.12], c1: '#ffffff', c2: '#2ec4b6', shape: 'box' },
  rbox:    { name: '랜덤박스', zone: 'goods', cost: 4000, market: 9900, perBox: 10, dims: [0.12, 0.12, 0.12], c1: '#1b1b2f', c2: '#ffd23f', shape: 'box' },
};
export const GOODS = ['acryl', 'keyring', 'plush', 'rbox'];
// L(oi2): 라운지 간식, 음료, 커피 바 재료
export const SNACKS = ['ramen', 'snack', 'choco'];
export const DRINKS = ['cola', 'energy', 'water'];
export const BAR = ['beans', 'milk', 'cups', 'coffee'];

// 휴지통 종류 (분리수거)
export const BINS = { paper: '종이', plastic: '플라스틱', can: '캔', general: '일반' };

export const U = {
  clamp: (v, a, b) => (v < a ? a : v > b ? b : v),
  lerp: (a, b, t) => a + (b - a) * t,
  rand: (a, b) => a + Math.random() * (b - a),
  ri: (a, b) => Math.floor(a + Math.random() * (b - a + 1)),
  pick: (arr) => arr[Math.floor(Math.random() * arr.length)],
  chance: (p) => Math.random() < p,
  won: (n) => (Math.round(n) || 0).toLocaleString('ko-KR') + '원',
  num: (n) => (Math.round(n) || 0).toLocaleString('ko-KR'),
  hm: (t) => { const m = Math.max(0, Math.floor(t)); const h = Math.floor(m / 60) % 24; const mm = m % 60; return (h < 10 ? '0' : '') + h + ':' + (mm < 10 ? '0' : '') + mm; },
  dist2: (ax, az, bx, bz) => { const dx = ax - bx, dz = az - bz; return dx * dx + dz * dz; },
  angWrap: (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; },
  shuffle: (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; },
  uid: (() => { let n = 1; return (p) => (p || 'id') + (n++); })(),
  // 받침 유무로 조사 고르기
  josa: (w, a, b) => { const c = String(w || '').charCodeAt(String(w || '').length - 1); if (!(c >= 0xac00 && c <= 0xd7a3)) return w + b; return w + (((c - 0xac00) % 28) ? a : b); },
};

// tiny event bus so modules can talk without importing each other at top level
const subs = {};
export const bus = {
  on(ev, fn) { (subs[ev] || (subs[ev] = [])).push(fn); },
  emit(ev, a, b, c) { const l = subs[ev]; if (!l) return; for (let i = 0; i < l.length; i++) { try { l[i](a, b, c); } catch (e) { console.error(ev, e); } } },
};

// localStorage, always wrapped
// save: 그날 아침 상태(하루 끝에 씀). mid: 하루 중간 저장(게임 1시간마다 진열, 상자, 돈)
const KEY = 'office-intern2:save', MID = 'office-intern2:mid';
const rd = (k) => { try { const s = localStorage.getItem(k); return s ? JSON.parse(s) : null; } catch (e) { return null; } };
const wr = (k, obj) => { try { localStorage.setItem(k, JSON.stringify(obj)); return true; } catch (e) { return false; } };
export const store = {
  load() { return rd(KEY); },
  save(obj) { return wr(KEY, obj); },
  mid() { return rd(MID); },
  saveMid(obj) { return wr(MID, obj); },
  clear() { try { localStorage.removeItem(KEY); localStorage.removeItem(MID); } catch (e) { /* blocked */ } },
  get(k, d) { try { const v = localStorage.getItem('office-intern2:' + k); return v === null ? d : v; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('office-intern2:' + k, String(v)); } catch (e) { /* blocked */ } },
};

// 기기 설정(시선 감도 0.5~2배, 소리). 저장 파일과 따로 남아서 새 판에도 그대로
export const OPT = (() => { const o = { sens: 1, mute: false }; try { const v = parseFloat(localStorage.getItem('office-intern2:sens')); if (v >= 0.5 && v <= 2) o.sens = v; o.mute = localStorage.getItem('office-intern2:mute') === '1'; } catch (e) { /* blocked */ } return o; })();
export function setOpt(k, v) { OPT[k] = v; store.set(k, typeof v === 'boolean' ? (v ? '1' : '0') : v); }

// 옛 저장 옮기기. fresh(새 판 상태)에 있고 저장에 없는 칸을 채우고 v를 3으로 올림. 깨진 저장이면 null
export function migrate(s, fresh) {
  if (!s || typeof s !== 'object' || typeof s.day !== 'number' || !s.s) return null;
  if (fresh) {
    for (const k in fresh) if (s[k] === undefined) s[k] = fresh[k];
    for (const k of ['today', 'week']) if (s[k] && fresh[k]) for (const f in fresh[k]) if (s[k][f] === undefined) s[k][f] = fresh[k][f];
  }
  for (const k of ['desk', 'fun', 'ppl']) if (!s[k] || typeof s[k] !== 'object') s[k] = {};
  // C(v5): 주차와 직급. 깨졌으면 첫 주 인턴으로
  if (!(s.week_n >= 1)) s.week_n = 1;
  if (!RANKS[s.rank]) s.rank = 'intern';
  if (!Array.isArray(s.career)) s.career = [];
  // D(v5): 내 책상. 깨졌으면 빈 책상으로
  if (!s.deco || typeof s.deco !== 'object') s.deco = { items: [], goods: [] };
  if (!Array.isArray(s.deco.items)) s.deco.items = [];
  if (!Array.isArray(s.deco.goods)) s.deco.goods = [];
  // M(v6): 사장님 사인 맡긴 것. 깨졌으면 비움
  if (!Array.isArray(s.signs)) s.signs = [];
  // 사무실판(오피스 인턴 2)은 저장 판을 1부터 센다. 저장 열쇠가 office-intern과 따로라 옛 v3~v5 저장은 들어오지 않아서 옛 판 옮기기는 뺌
  if (!(s.v >= 1)) s.v = 1;
  return s;
}

// 평가 도구. event는 Playtest.event(type, data) 꼴이라 {type, ...}을 둘로 나눠 넘김
export function PT(fn, a) {
  try {
    const p = window.Playtest; if (!p || typeof p[fn] !== 'function') return;
    if (fn === 'event' && a && typeof a === 'object') { const d = Object.assign({}, a); const t = d.type; delete d.type; p.event(t, d); }
    else if (a === undefined) p[fn](); else p[fn](a);
  } catch (e) { /* kit missing */ }
}
