// 쇼룸 상품 시세(J). 밤마다 바뀌고, 가격표 빨간 표시와 손님 사는 판단이 이 값을 본다.
// core.js만 가져다 쓴다(다른 모듈이 마음 놓고 import하게 순환을 만들지 않음).
import { G, U, PRODUCTS, GOODS } from './core.js';

// 가격표가 시세와 이만큼 넘게 다르면 빨간 표시, 아침 할 일 대상
export const OFF = 0.2;
const LO = 0.55, HI = 1.9; // 시세가 기본값에서 움직이는 폭
const r100 = (v) => Math.round(v / 100) * 100;

// 오늘 시세, 어제 시세, 지금 붙은 가격표
export function mkt(pid) { return (G.prodMkt && G.prodMkt[pid]) || (PRODUCTS[pid] && PRODUCTS[pid].market) || 0; }
export function mktY(pid) { return (G.prodMktY && G.prodMktY[pid]) || 0; }
export function tag(pid) { return (G.prices && G.prices[pid]) || mkt(pid); }
// 가격표가 시세보다 얼마나 비싼지(+면 비쌈, -면 쌈)
export function gap(pid) { const m = mkt(pid); return m ? tag(pid) / m - 1 : 0; }
export function isOff(pid) { return !!PRODUCTS[pid] && PRODUCTS[pid].market > 0 && Math.abs(gap(pid)) > OFF; }
// 고칠 가격표, 많이 어긋난 것부터
export function offList() { return GOODS.filter(isOff).sort((a, b) => Math.abs(gap(b)) - Math.abs(gap(a))); }

// 밤사이 시세 굴리기. story.js startDay에서 하루 한 번(K의 rollMonMarket 뒤에) 부른다.
// 월요일은 기본값 그대로. 같은 날 두 번 불려도(이어 하기) 다시 굴리지 않는다.
export function rollProdMarket() {
  if (!G.prodMkt || typeof G.prodMkt !== 'object') G.prodMkt = {};
  const f = G.flags || (G.flags = {});
  if (f.prodDay === G.day) return false;
  f.prodDay = G.day;
  // C(v5): 첫 주 월요일만 기본값. 2주차부터 월요일도 주말 사이 시세가 움직임
  if (G.day <= 0 && (G.week_n || 1) <= 1) { G.prodMkt = {}; G.prodMktY = {}; return false; }
  const y = {}; for (const p of GOODS) y[p] = mkt(p);
  G.prodMktY = y;
  for (const p of GOODS) {
    const base = PRODUCTS[p].market, cur = y[p];
    let k = U.rand(0.05, 0.25) * (Math.random() < 0.5 ? -1 : 1);
    // 기본값에서 많이 벗어나 있으면 대개 돌아오는 쪽으로
    const dev = cur / base;
    if (((dev > 1.25 && k > 0) || (dev < 0.8 && k < 0)) && Math.random() < 0.75) k = -k;
    // 괴짜몬 하나가 뜬 날은 랜덤박스 찾는 사람이 늘어 조금 오름(K의 G.monHot). 방송 다음 날은 더
    if (p === 'rbox' && G.monHot >= 0) k += f.monWhy === 'stream' ? 0.1 : 0.03;
    G.prodMkt[p] = r100(U.clamp(cur * (1 + k), base * LO, base * HI));
  }
  // 고칠 가격표가 하나도 없으면 하나는 크게 움직여 아침 일거리를 만든다
  if (!offList().length) {
    const p = U.pick(GOODS), base = PRODUCTS[p].market, t = tag(p);
    const s = Math.random() < 0.5 ? -1 : 1, d = U.rand(0.24, 0.32);
    let v = t * (1 + s * d);
    if (v > base * HI || v < base * LO) v = t * (1 - s * d);
    G.prodMkt[p] = r100(U.clamp(v, base * LO, base * HI));
  }
  return true;
}

// 손님이 살 확률(시세 대비 가격표). 원작 표를 이어 붙임: -20% 100%, 0% 90%, +10% 75%, +20% 60%, +30% 45%, +40% 15%, +50% 5%, +60% 1%
const CURVE = [[-0.2, 1], [0, 0.9], [0.1, 0.75], [0.2, 0.6], [0.3, 0.45], [0.4, 0.15], [0.5, 0.05], [0.6, 0.01], [0.7, 0]];
export function buyChance(g) {
  if (g <= CURVE[0][0]) return 1;
  for (let i = 1; i < CURVE.length; i++) {
    const b = CURVE[i]; if (g > b[0]) continue;
    const a = CURVE[i - 1]; return a[1] + (b[1] - a[1]) * (g - a[0]) / (b[0] - a[0]);
  }
  return 0;
}

// 값을 사람 말로: 12000 -> '만 이천 원', 9900 -> '구천구백 원'
const D1 = ['', '', '이', '삼', '사', '오', '육', '칠', '팔', '구'];
function small(n) {
  const th = Math.floor(n / 1000), h = Math.floor((n % 1000) / 100), te = Math.floor((n % 100) / 10), o = n % 10;
  return (th ? D1[th] + '천' : '') + (h ? D1[h] + '백' : '') + (te ? D1[te] + '십' : '') + (o ? (o === 1 ? '일' : D1[o]) : '');
}
export function spoken(n) {
  n = r100(Math.max(0, n || 0));
  const man = Math.floor(n / 10000), rest = n % 10000;
  let s = man ? (man === 1 ? '' : small(man)) + '만' : '';
  if (rest) s += (s ? ' ' : '') + small(rest);
  return (s || '공') + ' 원';
}
