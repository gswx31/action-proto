// 괴짜몬 굿즈: 몬스터 그림(Kenney Monster Builder 조각을 이어 붙임), 물건 겉면 그림, 랜덤박스 내용물, 홀로 셰이더, 검수 화면 3D
import { THREE, R, PRODUCTS, U, G, bus } from './core.js';

// Kenney Monster Builder Pack (CC0) spritesheet 좌표
const ATLAS = {"arm_blueA":[1117,176,82,176],"arm_blueB":[1402,274,51,161],"arm_blueC":[927,431,98,181],"arm_blueD":[956,612,92,197],"arm_blueE":[1216,853,71,149],"arm_darkA":[1117,352,82,176],"arm_darkB":[1399,498,51,161],"arm_darkC":[829,431,98,181],"arm_darkD":[1045,1006,92,197],"arm_darkE":[1281,1002,71,149],"arm_greenA":[1130,528,82,176],"arm_greenB":[1400,836,51,161],"arm_greenC":[950,0,98,181],"arm_greenD":[1025,181,92,197],"arm_greenE":[1281,1273,71,149],"arm_redA":[1048,751,82,176],"arm_redB":[1406,659,51,161],"arm_redC":[829,250,98,181],"arm_redD":[1025,378,92,197],"arm_redE":[1209,704,71,149],"arm_whiteA":[1048,0,82,176],"arm_whiteB":[1390,1298,51,161],"arm_whiteC":[947,1138,98,181],"arm_whiteD":[1045,1203,92,197],"arm_whiteE":[1271,244,71,149],"arm_yellowA":[1048,575,82,176],"arm_yellowB":[1400,113,51,161],"arm_yellowC":[927,250,98,181],"arm_yellowD":[956,809,92,197],"arm_yellowE":[1280,702,71,149],"body_blueA":[366,472,165,165],"body_blueB":[0,192,192,192],"body_blueC":[677,0,141,194],"body_blueD":[192,546,174,182],"body_blueE":[683,1190,132,250],"body_blueF":[366,0,170,236],"body_darkA":[531,472,165,165],"body_darkB":[0,0,192,192],"body_darkC":[677,194,141,194],"body_darkD":[192,182,174,182],"body_darkE":[697,388,132,250],"body_darkF":[348,1200,170,236],"body_greenA":[518,1129,165,165],"body_greenB":[0,768,192,192],"body_greenC":[536,194,141,194],"body_greenD":[192,0,174,182],"body_greenE":[824,888,132,250],"body_greenF":[366,236,170,236],"body_redA":[518,964,165,165],"body_redB":[0,960,192,192],"body_redC":[536,0,141,194],"body_redD":[0,1152,174,182],"body_redE":[818,0,132,250],"body_redF":[192,728,170,236],"body_whiteA":[518,1294,165,165],"body_whiteB":[0,384,192,192],"body_whiteC":[683,996,141,194],"body_whiteD":[192,364,174,182],"body_whiteE":[815,1190,132,250],"body_whiteF":[362,728,170,236],"body_yellowA":[532,637,165,165],"body_yellowB":[0,576,192,192],"body_yellowC":[683,802,141,194],"body_yellowD":[174,1152,174,182],"body_yellowE":[824,638,132,250],"body_yellowF":[348,964,170,236],"detail_blue_antenna_large":[1352,1298,38,58],"detail_blue_antenna_small":[1442,435,26,42],"detail_blue_ear":[1407,1055,38,44],"detail_blue_ear_round":[1282,1422,54,54],"detail_blue_eye":[1287,851,58,78],"detail_blue_horn_large":[1404,54,40,42],"detail_blue_horn_small":[664,415,31,27],"detail_dark_antenna_large":[1352,1356,38,58],"detail_dark_antenna_small":[1170,124,26,42],"detail_dark_ear":[1405,0,38,44],"detail_dark_ear_round":[294,1018,54,54],"detail_dark_eye":[1342,122,58,78],"detail_dark_horn_large":[1402,435,40,42],"detail_dark_horn_small":[485,695,31,27],"detail_green_antenna_large":[1407,997,38,58],"detail_green_antenna_small":[502,637,26,42],"detail_green_ear":[1407,1201,38,44],"detail_green_ear_round":[1336,1422,54,54],"detail_green_eye":[1283,531,58,78],"detail_green_horn_large":[1130,124,40,42],"detail_green_horn_small":[664,388,31,27],"detail_red_antenna_large":[1407,1143,38,58],"detail_red_antenna_small":[1443,0,26,42],"detail_red_ear":[1407,1099,38,44],"detail_red_ear_round":[1287,929,54,54],"detail_red_eye":[1283,609,58,78],"detail_red_horn_large":[306,1352,40,42],"detail_red_horn_small":[636,923,31,27],"detail_white_antenna_large":[1441,1245,38,58],"detail_white_antenna_small":[1444,42,26,42],"detail_white_ear":[1441,1405,38,44],"detail_white_ear_round":[294,964,54,54],"detail_white_eye":[1341,531,58,78],"detail_white_horn_large":[902,1138,40,42],"detail_white_horn_small":[664,442,31,27],"detail_yellow_antenna_large":[1441,1303,38,58],"detail_yellow_antenna_small":[1407,1245,26,42],"detail_yellow_ear":[1441,1361,38,44],"detail_yellow_ear_round":[1351,0,54,54],"detail_yellow_eye":[1341,609,58,78],"detail_yellow_horn_large":[306,1394,40,42],"detail_yellow_horn_small":[484,1436,31,27],"eye_angry_blue":[438,637,64,58],"eye_angry_green":[697,747,60,55],"eye_angry_red":[757,747,60,55],"eye_blue":[950,181,64,69],"eye_closed_feminine":[432,1436,50,18],"eye_closed_happy":[306,1334,42,18],"eye_cute_dark":[536,388,64,69],"eye_cute_light":[1026,1410,64,69],"eye_dead":[310,1115,32,32],"eye_human":[1090,1410,64,69],"eye_human_blue":[600,388,64,69],"eye_human_green":[1283,393,64,69],"eye_human_red":[1048,927,64,69],"eye_psycho_dark":[1283,462,64,69],"eye_psycho_light":[1154,1410,64,69],"eye_red":[1218,1422,64,58],"eye_yellow":[1216,1002,64,69],"eyebrowA":[634,802,49,32],"eyebrowB":[380,1436,52,33],"eyebrowC":[428,695,57,33],"leg_blueA":[1199,124,72,167],"leg_blueB":[1351,687,55,149],"leg_blueC":[1130,828,79,124],"leg_blueD":[1209,0,71,122],"leg_blueE":[204,1334,102,109],"leg_darkA":[1209,1243,72,167],"leg_darkB":[1347,349,55,149],"leg_darkC":[1137,952,79,124],"leg_darkD":[1212,458,71,122],"leg_darkE":[532,802,102,109],"leg_greenA":[1137,1243,72,167],"leg_greenB":[1342,200,55,149],"leg_greenC":[1130,0,79,124],"leg_greenD":[1281,1151,71,122],"leg_greenE":[697,638,102,109],"leg_redA":[1137,1076,72,167],"leg_redB":[1345,851,55,149],"leg_redC":[956,1006,79,124],"leg_redD":[1271,122,71,122],"leg_redE":[102,1334,102,109],"leg_whiteA":[1209,1076,72,167],"leg_whiteB":[1352,1000,55,149],"leg_whiteC":[1130,704,79,124],"leg_whiteD":[1280,0,71,122],"leg_whiteE":[192,964,102,109],"leg_yellowA":[1199,291,72,167],"leg_yellowB":[1352,1149,55,149],"leg_yellowC":[947,1319,79,124],"leg_yellowD":[1212,580,71,122],"leg_yellowE":[0,1334,102,109],"mouthA":[80,1443,70,34],"mouthB":[150,1443,70,34],"mouthC":[192,1073,78,38],"mouthD":[192,1115,66,27],"mouthE":[366,685,62,39],"mouthF":[306,1436,74,42],"mouthG":[586,911,50,44],"mouthH":[824,1138,78,52],"mouthI":[270,1073,74,42],"mouthJ":[366,637,72,48],"mouth_closed_fangs":[258,1115,52,20],"mouth_closed_happy":[0,1443,80,24],"mouth_closed_sad":[432,1459,52,20],"mouth_closed_teeth":[220,1443,66,26],"nose_brown":[532,911,54,48],"nose_green":[1351,54,53,59],"nose_red":[636,834,47,51],"nose_yellow":[636,885,46,38],"snot_large":[799,682,18,61],"snot_small":[799,638,21,44]};

const COLORS = ['red', 'blue', 'green', 'yellow', 'dark', 'white'];
const BG = { red: ['#ff9a76', '#c8332b'], blue: ['#8fd3ff', '#2a62c9'], green: ['#b8f28a', '#2f9e44'], yellow: ['#fff3a0', '#f08c00'], dark: ['#8b84b8', '#2a2440'], white: ['#ffffff', '#9aa6b8'] };
export const MON_NAMES = ['꾸물곰', '뿔딱지', '눈깔단', '침흘이', '털뭉치', '삼눈이', '껌딱지', '코찔찔이', '뾰족뿔', '퉁퉁이', '깜빡이', '우걱이', '꼬부랑', '덜렁이', '쪼꼬미', '왕눈깔', '멍때리', '날름이', '뚱보괴수', '번개꼬리', '이빨요정', '구름발', '흐물이', '깡통머리', '콧김대장', '외눈박이킹', '야근요정', '월요괴물', '칼퇴수호신', '결재반려귀'];
const EYES = ['eye_human', 'eye_cute_dark', 'eye_cute_light', 'eye_blue', 'eye_yellow', 'eye_red', 'eye_psycho_dark', 'eye_human_green', 'eye_angry_red', 'eye_human_blue'];
const MOUTHS = ['mouthA', 'mouthB', 'mouthC', 'mouthD', 'mouthE', 'mouthF', 'mouthG', 'mouthH', 'mouthI', 'mouthJ', 'mouth_closed_happy', 'mouth_closed_fangs', 'mouth_closed_teeth'];
const DETS = ['', 'horn_large', 'horn_small', 'antenna_large', 'antenna_small', 'ear', 'ear_round', 'eye'];

function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export const MONSTERS = MON_NAMES.map((name, i) => {
  const r = rng(i * 9973 + 17);
  const col = COLORS[i % 6];
  const pickR = (a) => a[Math.floor(r() * a.length)];
  return {
    name, col,
    body: 'body_' + col + 'ABCDEF'[Math.floor(r() * 6)],
    arm: 'arm_' + col + 'ABCDE'[Math.floor(r() * 5)],
    leg: 'leg_' + col + 'ABCDE'[Math.floor(r() * 5)],
    eyes: 1 + Math.floor(r() * 3), eye: pickR(EYES), mouth: pickR(MOUTHS), det: pickR(DETS),
    nose: r() < 0.3, brow: r() < 0.35, snot: r() < 0.12,
  };
});

const monCache = {};
// 512 크기에 조각을 이어 그리고, 그린 범위로 잘라 256x256으로 돌려줌
export function monsterCanvas(i) {
  i = ((i % MONSTERS.length) + MONSTERS.length) % MONSTERS.length;
  if (monCache[i]) return monCache[i];
  const out = document.createElement('canvas'); out.width = out.height = 256;
  const img = R.atlas;
  if (!img) return out;
  const m = MONSTERS[i];
  const c = document.createElement('canvas'); c.width = c.height = 600;
  const g = c.getContext('2d');
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  const grow = (x, y, w, h) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + w); y1 = Math.max(y1, y + h); };
  const draw = (key, x, y, s, flip) => {
    const a = ATLAS[key]; if (!a) return;
    const w = a[2] * (s || 1), h = a[3] * (s || 1);
    if (flip) { g.save(); g.translate(x + w, y); g.scale(-1, 1); g.drawImage(img, a[0], a[1], a[2], a[3], 0, 0, w, h); g.restore(); }
    else g.drawImage(img, a[0], a[1], a[2], a[3], x, y, w, h);
    grow(x, y, w, h);
  };
  const B = ATLAS[m.body]; const bw = B[2], bh = B[3];
  const cx = 300, cy = 260, bx = cx - bw / 2, by = cy - bh / 2;
  // 다리
  const L = ATLAS[m.leg]; const lw = L[2], lh = L[3]; const hipY = by + bh * 0.8;
  draw(m.leg, cx + bw * 0.2 - lw * 0.42, hipY - lh * 0.12, 1, false);
  draw(m.leg, cx - bw * 0.2 - lw * 0.58, hipY - lh * 0.12, 1, true);
  // 팔
  const A = ATLAS[m.arm]; const aw = A[2], ah = A[3]; const shY = by + bh * 0.4;
  draw(m.arm, cx + bw * 0.38 - aw * 0.28, shY - ah * 0.13, 1, false);
  draw(m.arm, cx - bw * 0.38 - aw * 0.72, shY - ah * 0.13, 1, true);
  // 머리 장식 (몸 뒤)
  if (m.det) {
    const key = 'detail_' + m.col + '_' + m.det; const D = ATLAS[key];
    if (D) {
      if (m.det === 'eye') draw(key, cx - D[2] * 0.3, by - D[3] * 0.75, 1, false);
      else { const off = m.det.indexOf('antenna') === 0 ? 0.16 : 0.27; draw(key, cx + bw * off - D[2] * 0.2, by - D[3] * 0.62 + bh * 0.04, 1, false); draw(key, cx - bw * off - D[2] * 0.8, by - D[3] * 0.62 + bh * 0.04, 1, true); }
    }
  }
  draw(m.body, bx, by, 1, false);
  // 눈
  const E = ATLAS[m.eye]; const ew = E[2];
  const es = (bw * (m.eyes === 1 ? 0.42 : m.eyes === 2 ? 0.3 : 0.24)) / ew;
  const ey = by + bh * (bh > 200 ? 0.26 : 0.33);
  const xs = m.eyes === 1 ? [cx] : m.eyes === 2 ? [cx - bw * 0.17, cx + bw * 0.17] : [cx - bw * 0.25, cx, cx + bw * 0.25];
  xs.forEach((x, k) => { const yy = ey - (m.eyes === 3 && k === 1 ? bh * 0.06 : 0); draw(m.eye, x - E[2] * es / 2, yy - E[3] * es / 2, es, false); if (m.brow) { const b = ATLAS.eyebrowB; draw('eyebrowB', x - b[2] * es / 2, yy - E[3] * es / 2 - b[3] * es * 0.7, es, k === 0 && xs.length > 1); } });
  if (m.nose) { const n = ATLAS.nose_brown; draw('nose_brown', cx - n[2] * 0.35, by + bh * 0.48, 0.7, false); }
  const M = ATLAS[m.mouth]; const ms = (bw * 0.42) / M[2];
  draw(m.mouth, cx - M[2] * ms / 2, by + bh * (bh > 200 ? 0.5 : 0.62), ms, false);
  if (m.snot) draw('snot_small', cx + bw * 0.05, by + bh * 0.56, 0.8, false);
  // 잘라서 256에 맞추기
  const w = x1 - x0, h = y1 - y0, s = Math.min(236 / w, 236 / h);
  const o = out.getContext('2d');
  o.drawImage(c, x0, y0, w, h, 128 - (w * s) / 2, 128 - (h * s) / 2, w * s, h * s);
  monCache[i] = out;
  return out;
}

function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
const FONT = '"Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",system-ui,sans-serif';
function canvasTex(c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }

// 물건 앞면 그림
const prodCache = {};
const MASCOT = { acryl: 4, keyring: 10, plush: 0, rbox: 27 };
export function productFrontCanvas(pid) {
  const p = PRODUCTS[pid];
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d');
  g.fillStyle = p.c1; g.fillRect(0, 0, 256, 256);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  if (pid === 'a4') { g.fillStyle = p.c2; g.fillRect(0, 70, 256, 116); g.fillStyle = '#fff'; g.font = '900 64px ' + FONT; g.fillText('A4', 128, 118); g.font = '700 26px ' + FONT; g.fillText('80g 500매', 128, 162); }
  else if (pid === 'toner') { g.fillStyle = p.c2; g.fillRect(0, 150, 256, 30); g.fillStyle = '#fff'; g.font = '900 46px ' + FONT; g.fillText('TONER', 128, 100); g.font = '700 22px ' + FONT; g.fillText('정품 검정', 128, 210); }
  else if (pid === 'pen') { for (let k = 0; k < 6; k++) { g.fillStyle = ['#1a4fa0', '#d62828', '#111', '#1a4fa0', '#2f9e44', '#111'][k]; g.fillRect(30 + k * 34, 40, 16, 150); g.fillStyle = '#ddd'; g.fillRect(30 + k * 34, 40, 16, 26); } g.fillStyle = p.c2; g.font = '900 30px ' + FONT; g.fillText('볼펜 12입', 128, 222); }
  else if (pid === 'postit') { g.fillStyle = '#f5d000'; g.fillRect(16, 16, 224, 224); g.fillStyle = '#7a5d00'; g.font = '900 34px ' + FONT; g.fillText('메모', 128, 128); }
  else if (pid === 'coffee') { g.fillStyle = p.c2; g.fillRect(0, 0, 256, 60); g.fillStyle = '#fff'; g.font = '900 50px ' + FONT; g.fillText('커피믹스', 128, 132); g.font = '700 26px ' + FONT; g.fillText('100개입', 128, 190); g.fillStyle = '#4a2a10'; g.font = '900 30px ' + FONT; g.fillText('달달', 128, 30); }
  else if (pid === 'ramen') { g.fillStyle = p.c2; g.fillRect(0, 0, 256, 256); g.fillStyle = '#fff'; g.font = '900 60px ' + FONT; g.fillText('매운컵', 128, 110); g.font = '700 28px ' + FONT; g.fillText('뜨거운 물 선까지', 128, 175); }
  else if (pid === 'snack') { const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#ffb703'); gr.addColorStop(1, '#f77f00'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); g.fillStyle = '#7a1d00'; g.font = '900 56px ' + FONT; g.fillText('바삭칩', 128, 92); g.fillStyle = '#fff3c4'; g.beginPath(); g.ellipse(128, 176, 70, 44, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = '#d9a441'; g.beginPath(); g.ellipse(128, 176, 52, 30, 0.3, 0, Math.PI * 2); g.fill(); }
  else if (pid === 'water') { g.fillStyle = '#e8f6ff'; g.fillRect(0, 0, 256, 256); g.fillStyle = p.c2; g.fillRect(0, 90, 256, 90); g.fillStyle = '#fff'; g.font = '900 44px ' + FONT; g.fillText('맑은샘', 128, 136); }
  // L(oi2): 라운지 간식, 음료, 커피 바 재료
  else if (pid === 'choco') { g.fillStyle = p.c2; g.fillRect(0, 96, 256, 64); g.fillStyle = '#fff'; g.font = '900 58px ' + FONT; g.fillText('초코바', 128, 58); g.fillStyle = p.c1; g.font = '900 30px ' + FONT; g.fillText('땅콩 듬뿍', 128, 129); g.fillStyle = '#f4e3c3'; g.font = '700 24px ' + FONT; g.fillText('한입에 당 충전', 128, 206); }
  else if (pid === 'cola') { g.fillStyle = p.c2; g.font = '900 84px ' + FONT; g.fillText('제로', 128, 92); g.fillStyle = '#fff'; g.font = '900 48px ' + FONT; g.fillText('콜라', 128, 168); g.fillStyle = p.c2; g.fillRect(0, 214, 256, 16); }
  else if (pid === 'energy') { g.fillStyle = p.c2; g.beginPath(); g.moveTo(150, 18); g.lineTo(84, 132); g.lineTo(130, 132); g.lineTo(104, 238); g.lineTo(178, 108); g.lineTo(132, 108); g.closePath(); g.fill(); g.fillStyle = '#fff'; g.font = '900 40px ' + FONT; g.fillText('번쩍', 128, 196); }
  else if (pid === 'beans') { g.fillStyle = p.c2; g.fillRect(28, 60, 200, 136); g.fillStyle = p.c1; g.font = '900 56px ' + FONT; g.fillText('원두', 128, 112); g.font = '700 24px ' + FONT; g.fillText('다크 로스트 1kg', 128, 162); }
  else if (pid === 'milk') { g.fillStyle = p.c2; g.fillRect(0, 0, 256, 70); g.fillStyle = '#fff'; g.font = '900 40px ' + FONT; g.fillText('1등급', 128, 36); g.fillStyle = p.c2; g.font = '900 72px ' + FONT; g.fillText('우유', 128, 140); g.font = '700 26px ' + FONT; g.fillText('흰우유 1L', 128, 208); }
  else if (pid === 'cups') { g.fillStyle = p.c2; g.fillRect(0, 70, 256, 110); g.fillStyle = '#fff'; g.font = '900 50px ' + FONT; g.fillText('종이컵', 128, 112); g.font = '700 26px ' + FONT; g.fillText('50개 한 줄', 128, 156); }
  else if (pid === 'rbox') { g.fillStyle = '#1b1b2f'; g.fillRect(0, 0, 256, 256); g.fillStyle = p.c2; g.font = '900 150px ' + FONT; g.fillText('?', 128, 120); g.font = '900 30px ' + FONT; g.fillText('랜덤박스', 128, 222); }
  else {
    // 굿즈 포장: 위 띠 + 몬스터 + 이름
    g.fillStyle = p.c2; g.fillRect(0, 0, 256, 44); g.fillStyle = '#fff'; g.font = '900 26px ' + FONT; g.fillText('괴짜몬 공식 굿즈', 128, 23);
    const mc = monsterCanvas(MASCOT[pid] || 0); g.drawImage(mc, 38, 50, 180, 180);
    g.fillStyle = p.c2; g.font = '900 26px ' + FONT; g.fillText(p.name, 128, 238);
  }
  return c;
}
export function productMats(pid) {
  if (prodCache[pid]) return prodCache[pid];
  const p = PRODUCTS[pid];
  const look = productGeo(pid).userData.look;
  let mats;
  if (look === 'plush') {
    // 인형: 몸통은 대표 괴짜몬 색의 천, 눈, 앞에 매단 그림 태그
    const bg = BG[MONSTERS[MASCOT.plush].col];
    mats = [new THREE.MeshStandardMaterial({ color: new THREE.Color(bg[0]).lerp(new THREE.Color(bg[1]), 0.5), roughness: 0.95 }),
      new THREE.MeshStandardMaterial({ color: '#f3f1ea', roughness: 0.55 }), new THREE.MeshStandardMaterial({ color: '#16171c', roughness: 0.35 }),
      new THREE.MeshStandardMaterial({ map: canvasTex(productFrontCanvas(pid)), roughness: 0.6 })];
  } else if (look === 'keyring') {
    // 키링: 그림 판 앞뒤, 고리, 판 옆면
    mats = [new THREE.MeshStandardMaterial({ map: canvasTex(charmCanvas(pid)), roughness: 0.25 }), new THREE.MeshStandardMaterial({ color: p.c2, metalness: 0.5, roughness: 0.35 }), new THREE.MeshStandardMaterial({ color: '#f4f6f8', roughness: 0.2 })];
  } else if (look === 'acryl') {
    // 아크릴 스탠드: 테두리 따라 오린 그림 판, 반들한 연하늘 받침
    mats = [new THREE.MeshStandardMaterial({ map: canvasTex(standCanvas(pid)), alphaTest: 0.5, roughness: 0.2 }), new THREE.MeshStandardMaterial({ color: '#d4e7f1', roughness: 0.08 })];
  } else {
    // 랜덤박스는 비닐 씌운 듯 반들하게
    const rough = pid === 'rbox' ? 0.26 : null;
    const front = new THREE.MeshStandardMaterial({ map: canvasTex(productFrontCanvas(pid)), roughness: rough || 0.55, metalness: 0.0 });
    const side = new THREE.MeshStandardMaterial({ color: new THREE.Color(p.shape === 'cup' ? '#f2f2f2' : p.c2), roughness: rough || 0.6 });
    const top = new THREE.MeshStandardMaterial({ color: new THREE.Color(p.c1), roughness: rough || 0.6 });
    if (p.shape === 'cup' || p.shape === 'bottle') mats = [front, p.shape === 'cup' ? side : new THREE.MeshStandardMaterial({ color: p.cap || '#1d70b8', roughness: 0.4, metalness: p.cap && p.cold ? 0.5 : 0 }), top];
    else mats = [side, side, top, top, front, front];
  }
  prodCache[pid] = mats;
  return mats;
}
const geoCache = {};
// 모두 바닥이 y=0, 앞이 +z. 기하 하나에 재질 그룹이라 진열 칸 InstancedMesh, 손에 든 것, 계산대, 상자 속에서 똑같이 씀
// 모델을 못 받았으면 예전 그림 상자
export function productGeo(pid) {
  if (geoCache[pid]) return geoCache[pid];
  const p = PRODUCTS[pid]; const d = p.dims; let geo = null, look = 'box';
  try {
    if (pid === 'plush') { geo = plushGeo(d); look = 'plush'; }
    else if (pid === 'keyring') { geo = keyringGeo(d); look = 'keyring'; }
    else if (pid === 'acryl') { geo = acrylGeo(d); look = 'acryl'; }
  } catch (e) { console.warn('goods geo ' + pid, e); geo = null; }
  if (!geo) {
    look = 'box';
    if (p.shape === 'cup') geo = new THREE.CylinderGeometry(d[0] / 2, d[0] * 0.4, d[1], 18);
    else if (p.shape === 'bottle') geo = new THREE.CylinderGeometry(d[0] / 2, d[0] / 2, d[1], 14);
    else geo = new THREE.BoxGeometry(d[0], d[1], d[2]);
    geo.translate(0, d[1] / 2, 0); // 바닥이 y=0
  }
  geo.userData.look = look;
  geoCache[pid] = geo;
  return geo;
}
export function productMesh(pid) { const m = new THREE.Mesh(productGeo(pid), productMats(pid)); m.castShadow = true; return m; }

// ---------- 상품 모델 (assets/goods/, 출처는 CREDITS.txt 9번) ----------
// 인형 몸통: Quaternius 'Green Blob'(CC0), 키링 고리: Poly by Google 'Carabiner'(CC BY 3.0). 받은 파일 그대로 두고 여기서 굳혀 씀
const PM = {};
export function loadProductModels(loader) {
  const one = (pid, file) => new Promise((res) => loader.load('assets/goods/' + file, (g) => { PM[pid] = g.scene; res(); }, undefined, (e) => { console.warn('goods ' + file, e); res(); }));
  return Promise.all([one('plush', 'blob.glb'), one('keyring', 'carabiner.glb')]);
}
const V = () => new THREE.Vector3();
// 기하(나 그 안 한 그룹)를 index 없이 펼친 새 기하로. mat: 굳힐 행렬, mi: 재질 번호
function flatPart(g, mat, mi, start, count) {
  const idx = g.index, P = g.attributes.position, Nm = g.attributes.normal, T = g.attributes.uv;
  const total = idx ? idx.count : P.count, s = start || 0, c = Math.min(count == null ? total : count, total - s);
  const pos = new Float32Array(c * 3), nor = Nm ? new Float32Array(c * 3) : null, uv = new Float32Array(c * 2);
  for (let k = 0; k < c; k++) {
    const i = idx ? idx.getX(s + k) : s + k;
    pos[k * 3] = P.getX(i); pos[k * 3 + 1] = P.getY(i); pos[k * 3 + 2] = P.getZ(i);
    if (nor) { nor[k * 3] = Nm.getX(i); nor[k * 3 + 1] = Nm.getY(i); nor[k * 3 + 2] = Nm.getZ(i); }
    if (T) { uv[k * 2] = T.getX(i); uv[k * 2 + 1] = T.getY(i); }
  }
  const o = new THREE.BufferGeometry();
  o.setAttribute('position', new THREE.BufferAttribute(pos, 3)); o.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (nor) o.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); else o.computeVertexNormals();
  if (mat) o.applyMatrix4(mat);
  return { g: o, m: mi };
}
// 상자를 면별로. mis: +x, -x, +y, -y, +z(앞), -z(뒤) 면의 재질 번호(-1이면 그 면은 뺌)
function boxParts(w, h, d, mat, mis) {
  const b = new THREE.BoxGeometry(w, h, d);
  return b.groups.map((gr, k) => (mis[k] < 0 ? null : flatPart(b, mat, mis[k], gr.start, gr.count))).filter(Boolean);
}
function partsBox(parts) { const b = new THREE.Box3(); for (const p of parts) { p.g.computeBoundingBox(); b.union(p.g.boundingBox); } return b; }
function partsApply(parts, m) { for (const p of parts) p.g.applyMatrix4(m); }
// 조각들을 재질 번호 차례로 이어 붙여 기하 하나로 (재질 하나에 그룹 하나)
function mergeParts(parts) {
  parts = parts.slice().sort((a, b) => a.m - b.m);
  let n = 0; for (const p of parts) n += p.g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  const out = new THREE.BufferGeometry(); let o = 0;
  for (const p of parts) {
    const a = p.g.attributes, c = a.position.count;
    pos.set(a.position.array, o * 3); nor.set(a.normal.array, o * 3); uv.set(a.uv.array, o * 2);
    const last = out.groups[out.groups.length - 1];
    if (last && last.materialIndex === p.m) last.count += c; else out.addGroup(o, c, p.m);
    o += c;
  }
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.computeBoundingBox(); out.computeBoundingSphere();
  return out;
}
// 모델 안 메시를 묶인 자세 그대로 장면 좌표로 굳힘. matOf(재질 이름) → 재질 번호
function modelParts(root, matOf) {
  root.updateMatrixWorld(true);
  const parts = [];
  root.traverse((o) => { if (o.isMesh && o.geometry && o.geometry.attributes.position) parts.push(flatPart(o.geometry, o.matrixWorld, matOf((o.material && o.material.name) || ''))); });
  return parts;
}
// 인형: 폭은 칸 자리에 맞추고 키는 같은 비율, 두께만 살짝 눌러 담음. 오른쪽 아래에 그림 태그
function plushGeo(d) {
  if (!PM.plush) return null;
  const parts = modelParts(PM.plush, (nm) => (nm === 'Eye_White' ? 1 : nm === 'Eye_Black' ? 2 : 0));
  if (!parts.length) return null;
  const b = partsBox(parts), sz = b.getSize(V()), c = b.getCenter(V());
  const sx = d[0] / sz.x, sy = Math.min(sx, d[1] / sz.y), sk = d[2] / sz.z;
  partsApply(parts, new THREE.Matrix4().makeScale(sx, sy, sk).multiply(new THREE.Matrix4().makeTranslation(-c.x, -b.min.y, -c.z)));
  // 태그 자리의 몸통 앞면 깊이를 찾아 그 바로 앞에 매닮
  const tx = d[0] * 0.3, ty = sz.y * sy * 0.22; let fz = -1;
  for (const p of parts) { if (p.m !== 0) continue; const a = p.g.attributes.position; for (let i = 0; i < a.count; i++) if (Math.abs(a.getX(i) - tx) < 0.025 && Math.abs(a.getY(i) - ty) < 0.025) fz = Math.max(fz, a.getZ(i)); }
  if (fz < 0) fz = d[2] / 2;
  const tm = new THREE.Matrix4().compose(new THREE.Vector3(tx, ty, fz + 0.004), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.08, 0.3, -0.14)), new THREE.Vector3(1, 1, 1));
  parts.push(flatPart(new THREE.PlaneGeometry(0.046, 0.046), tm, 3));
  return mergeParts(parts);
}
// 키링: 아래는 그림 판(아크릴 참), 위는 카라비너 고리. 고리 끝이 판 위쪽 구멍에 걸림
function keyringGeo(d) {
  if (!PM.keyring) return null;
  const ring = modelParts(PM.keyring, () => 1);
  if (!ring.length) return null;
  partsApply(ring, new THREE.Matrix4().makeRotationX(-Math.PI / 2)); // 긴 쪽(z)을 세로로
  const pw = d[0] * 0.92, ph = d[1] * 0.6, pt = 0.005, hook = 0.01;
  const b = partsBox(ring), sz = b.getSize(V()), c = b.getCenter(V()), s = (d[1] - ph + hook) / sz.y;
  partsApply(ring, new THREE.Matrix4().makeTranslation(-d[0] * 0.12, ph - hook, 0).multiply(new THREE.Matrix4().makeScale(s, s, s)).multiply(new THREE.Matrix4().makeTranslation(-c.x, -b.min.y, -c.z)));
  return mergeParts(ring.concat(boxParts(pw, ph, pt, new THREE.Matrix4().makeTranslation(0, ph / 2, 0), [2, 2, 2, 2, 0, 0])));
}
// 아크릴 스탠드: 그림 판을 얇게 세우고(테두리 따라 오린 모양은 그림의 투명한 곳) 받침에 꽂음
function acrylGeo(d) {
  const bh = 0.01, ph = d[1] - bh * 0.6, pt = 0.004;
  return mergeParts([
    ...boxParts(d[0], ph, pt, new THREE.Matrix4().makeTranslation(0, bh * 0.6 + ph / 2, 0), [-1, -1, -1, -1, 0, 0]),
    ...boxParts(d[0] * 0.8, bh, d[2], new THREE.Matrix4().makeTranslation(0, bh / 2, 0), [1, 1, 1, 1, 1, 1]),
  ]);
}
function cnv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
// 키링 판 그림: 흰 테두리 안에 괴짜몬과 이름
function charmCanvas(pid) {
  const mi = MASCOT[pid] || 0, col = BG[MONSTERS[mi].col];
  const c = cnv(256, 256), g = c.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 256, 256);
  const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, col[0]); gr.addColorStop(1, col[1]);
  g.fillStyle = gr; rr(g, 14, 14, 228, 228, 36); g.fill();
  g.drawImage(monsterCanvas(mi), 28, 18, 200, 200);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 26px ' + FONT; g.lineWidth = 6; g.strokeStyle = 'rgba(0,0,0,.45)';
  g.strokeText(MON_NAMES[mi], 128, 222); g.fillStyle = '#ffffff'; g.fillText(MON_NAMES[mi], 128, 222);
  return c;
}
// 아크릴 스탠드 그림: 둥근 배경 판 앞에 괴짜몬, 둘레에 흰 테두리, 아래에 받침에 꽂히는 혀. 나머지는 투명
function standCanvas(pid) {
  const mi = MASCOT[pid] || 0, col = BG[MONSTERS[mi].col], W2 = 256, H2 = 384;
  const art = cnv(W2, H2), a = art.getContext('2d');
  const gr = a.createLinearGradient(0, 30, 0, 300); gr.addColorStop(0, col[0]); gr.addColorStop(1, col[1]);
  a.fillStyle = gr; rr(a, 34, 34, 188, 250, 40); a.fill();
  a.drawImage(monsterCanvas(mi), 8, 136, 240, 240);
  const sil = cnv(W2, H2), s = sil.getContext('2d');
  s.drawImage(art, 0, 0); s.globalCompositeOperation = 'source-in'; s.fillStyle = '#ffffff'; s.fillRect(0, 0, W2, H2);
  const out = cnv(W2, H2), o = out.getContext('2d');
  o.fillStyle = '#ffffff'; o.fillRect(96, 330, 64, 54);
  for (let k = 0; k < 16; k++) { const t = (k / 16) * Math.PI * 2; o.drawImage(sil, Math.cos(t) * 7, Math.sin(t) * 7); }
  o.drawImage(art, 0, 0);
  return out;
}

// 택배 상자 라벨
export function boxLabelTex(pid, n, parcel) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 160; const g = c.getContext('2d');
  g.fillStyle = '#fbfaf5'; g.fillRect(0, 0, 256, 160); g.strokeStyle = '#333'; g.lineWidth = 4; g.strokeRect(4, 4, 248, 152);
  g.fillStyle = '#111'; g.textAlign = 'left'; g.textBaseline = 'top';
  if (parcel) {
    g.font = '900 26px ' + FONT; g.fillText('택배 송장', 14, 12);
    g.font = '700 20px ' + FONT; g.fillText('보내는 분 진수네 스튜디오', 14, 50); g.fillText('주문 ' + (pid || ''), 14, 80);
    for (let k = 0; k < 26; k++) { g.fillRect(14 + k * 8, 112, k % 3 ? 3 : 5, 36); }
  } else {
    g.font = '900 22px ' + FONT; g.fillText('진수네 스튜디오 귀하', 14, 12);
    g.font = '900 34px ' + FONT; g.fillText(PRODUCTS[pid] ? PRODUCTS[pid].name : '', 14, 50);
    g.font = '700 22px ' + FONT; g.fillText('수량 ' + n + '개', 14, 96); g.fillStyle = '#c0392b'; g.fillText('취급주의', 150, 96);
    for (let k = 0; k < 22; k++) { g.fillStyle = '#111'; g.fillRect(14 + k * 7, 128, k % 2 ? 2 : 4, 22); }
  }
  return canvasTex(c);
}

// ---------- 랜덤박스 내용물 ----------
export const ITEM_KIND = { card: '포토카드', acryl: '아크릴 스탠드', badge: '캔뱃지', keyring: '미니 키링', sticker: '스티커' };
export const RAR_NAME = { N: '일반', R: '홀로 레어', S: '시크릿' };
export const DEFECT_NAME = { scratch: '긁힘', print: '인쇄 번짐', cut: '재단 불량' };
export function rollBox(luck) {
  const items = []; const kinds = Object.keys(ITEM_KIND);
  // 150번에 한 번쯤 다섯 장 모두 레어 이상인 대박 박스 (불량 없음)
  const jackpot = Math.random() < 1 / 150;
  for (let k = 0; k < 5; k++) {
    const roll = Math.random();
    const sP = 0.012 + (luck || 0) * 0.02, rP = 0.075 + (luck || 0) * 0.05;
    const rar = jackpot ? (roll < 0.25 ? 'S' : 'R') : roll < sP ? 'S' : roll < sP + rP ? 'R' : 'N';
    const mon = U.ri(0, MONSTERS.length - 1);
    const kind = k === 4 ? 'card' : U.pick(kinds);
    const defect = !jackpot && Math.random() < 0.13 ? U.pick(Object.keys(DEFECT_NAME)) : '';
    const value = rar === 'S' ? U.ri(12, 20) * 10000 : rar === 'R' ? U.ri(20, 35) * 1000 : U.ri(3, 6) * 1000;
    const base = defect ? Math.round(value * 0.2) : value;
    items.push({ mon, kind, rar, defect, base, value: monValue(base, mon), name: MONSTERS[mon].name + ' ' + ITEM_KIND[kind] }); // 값은 오늘 괴짜몬 시세를 곱함
  }
  if (jackpot) items.jackpot = true;
  return items;
}
// ---------- 진수네 굿즈 대장 (G.book: mon 번호 -> { n 받은 수, kinds: { kind: 가장 좋은 rar } }) ----------
export const RAR_RANK = { N: 0, R: 1, S: 2 };
export function bookCount() { const B = G.book || {}; let n = 0; for (const k in B) if (B[k] && B[k].n > 0) n++; return n; }
// 검수, 방송, 몰래 까기 어디서 나와도 채움. 처음 채운 괴짜몬 번호들을 돌려줌
export function bookAdd(items) {
  const B = G.book || (G.book = {}); const fresh = [];
  for (const it of items) {
    if (it.mon == null || !MONSTERS[it.mon]) continue;
    let e = B[it.mon]; const first = !e || !e.n;
    if (!e) e = B[it.mon] = { n: 0, kinds: {} };
    e.kinds = e.kinds || {}; e.n = (e.n || 0) + 1;
    const was = e.kinds[it.kind];
    if (!was || RAR_RANK[it.rar] > RAR_RANK[was]) e.kinds[it.kind] = it.rar;
    if (first) { fresh.push(it.mon); bus.emit('bookNew', { mon: it.mon, kind: it.kind, rar: it.rar, count: bookCount() }); }
  }
  return fresh;
}
// 폰 목록용 작은 그림. dark면 받은 적 없는 검은 그림자
const thumbCache = new Map();
export function monThumb(i, dark) {
  const key = i + (dark ? 'd' : 'c');
  if (thumbCache.has(key)) return thumbCache.get(key);
  if (!R.atlas || typeof document === 'undefined') return '';
  const c = document.createElement('canvas'); c.width = c.height = 72; const g = c.getContext('2d');
  g.drawImage(monsterCanvas(i), 0, 0, 72, 72);
  if (dark) { g.globalCompositeOperation = 'source-in'; g.fillStyle = '#23272f'; g.fillRect(0, 0, 72, 72); }
  let url = ''; try { url = c.toDataURL('image/png'); } catch (e) { url = ''; }
  thumbCache.set(key, url);
  return url;
}

export function itemThumb(it) {
  const key = 'i' + itemKey(it);
  if (thumbCache.has(key)) return thumbCache.get(key);
  if (!R.atlas || typeof document === 'undefined' || !MONSTERS[it.mon]) return '';
  const c = document.createElement('canvas'); c.width = 48; c.height = 67;
  c.getContext('2d').drawImage(itemCanvas(it), 0, 0, 48, 67);
  let url = ''; try { url = c.toDataURL('image/png'); } catch (e) { url = ''; }
  thumbCache.set(key, url);
  return url;
}

// ---------- 괴짜몬 시세 (G.monMkt: 30마리 배율, 화요일부터 밤마다 바뀜) ----------
export function monRate(mon) { const v = G.monMkt && G.monMkt[mon]; return v > 0 ? v : 1; }
export function monRateY(mon) { const v = G.monMktY && G.monMktY[mon]; return v > 0 ? v : 1; }
const r100 = (v) => Math.max(100, Math.round(v / 100) * 100);
export function monValue(base, mon) { return r100(base * monRate(mon)); }
// 몰래 챙긴 것 하나의 오늘 값. 괴짜몬 굿즈만 시세를 탐 (옛 저장 항목, 돈, 법카 물건은 그대로)
// v6 M: 사장님 사인(s.sign 1~10)은 1 + 등급 x 0.3배(10등급 4배), 반려(s.sign 0)는 0.7배. 가품인 걸 알게 되면(s.fakeSeen) 0원
export function signMul(s) { return !s || s.sign == null ? 1 : s.sign > 0 ? 1 + U.clamp(s.sign, 1, 10) * 0.3 : 0.7; }
function signed(s, v) { return s && s.sign != null ? r100(v * signMul(s)) : v; }
export function stashValue(s) {
  if (s && s.fake && s.fakeSeen) return 0;
  return signed(s, s && s.mon != null && s.base > 0 ? monValue(s.base, s.mon) : (s && s.value) || 0);
}
export function stashValueY(s) {
  if (s && s.fake && s.fakeSeen) return 0;
  return s && s.mon != null && s.base > 0 ? signed(s, r100(s.base * monRateY(s.mon))) : stashValue(s);
}
// '어제보다 3,000원 올랐어요'. 차이가 작으면 빈 글
export function diffText(now, was) {
  const d = Math.round((now - was) / 100) * 100;
  if (!was || Math.abs(d) < Math.max(500, was * 0.05)) return '';
  return '어제보다 ' + U.won(Math.abs(d)) + (d > 0 ? ' 올랐어요' : ' 내렸어요');
}
// 밤마다 한 번 (story.js startDay). 월요일은 그대로 두고 화요일부터 굴림.
// 대부분 0.8~1.3배, 가끔 하나가 2배 근처로 뛰거나 뚝 떨어짐. 어제 방송에서 제일 좋게 나온 괴짜몬(G.flags.monStream)은 2배 근처로 뜀.
// G.monHot은 그날 가장 오른 괴짜몬, G.flags.monWhy는 'stream'(방송 때문) 또는 ''
export function rollMonMarket() {
  const n = MONSTERS.length, F = G.flags || (G.flags = {});
  // 같은 날 다시 불리면(이어 하기) 그날 시세를 그대로 되살림
  if (F.monDay === G.day && F.monSnap && F.monSnap.m && F.monSnap.m.length === n) { G.monMkt = F.monSnap.m.slice(); G.monMktY = F.monSnap.y.slice(); G.monHot = F.monSnap.hot; return; }
  const y = Array.isArray(G.monMkt) && G.monMkt.length === n ? G.monMkt.slice() : new Array(n).fill(1);
  let m, hot = -1, why = '';
  const first = G.day < 1 && (G.week_n || 1) <= 1; // C(v5): 2주차부터 월요일도 굴림
  if (first) m = new Array(n).fill(1);
  else {
    m = y.map((v) => 0.4 * v + 0.6 * U.rand(0.8, 1.3));
    if (Math.random() < 0.45) m[U.ri(0, n - 1)] = U.rand(1.75, 2.2);
    if (Math.random() < 0.3) m[U.ri(0, n - 1)] = U.rand(0.62, 0.75);
    const st = F.monStream;
    if (typeof st === 'number' && st >= 0 && st < n) { m[st] = Math.max(m[st], U.rand(1.9, 2.3)); hot = st; why = 'stream'; }
    m = m.map((v) => U.clamp(Math.round(v * 20) / 20, 0.6, 2.5));
    if (hot < 0) { let hv = -9; for (let i = 0; i < n; i++) { const d = m[i] - y[i]; if (d > hv) { hv = d; hot = i; } } }
  }
  delete F.monStream;
  G.monMkt = m; G.monMktY = first ? m.slice() : y; G.monHot = hot; F.monWhy = why;
  F.monDay = G.day; F.monSnap = { m: m.slice(), y: G.monMktY.slice(), hot };
}
// 중고장터 중복: 같은 괴짜몬 같은 종류가 둘 이상인 칸. dup은 표시할 번호, extra는 가장 좋은 하나를 뺀 나머지(팔 것)
// v6 M: 사인 받은 것과 가품으로 드러난 것은 중복에 안 셈. 아직 모르는 가품은 남기는 쪽에서 밀림(팔 때 걸러짐)
const keepScore = (s) => (s.fake ? -1e9 : 0) + (RAR_RANK[s.rar] || 0) * 1e8 + (s.defect ? 0 : 5e7) + stashValue(s);
export function dupKeys(stash) {
  const groups = {};
  (stash || []).forEach((s, i) => { if (!s || s.mon == null || !s.kind || s.sell === false || s.sign != null || s.fakeSeen) return; const k = s.mon + ':' + s.kind; (groups[k] = groups[k] || []).push(i); });
  const dup = new Set(), extra = [];
  for (const k in groups) {
    const L = groups[k]; if (L.length < 2) continue;
    let keep = L[0]; for (const i of L) { dup.add(i); if (keepScore(stash[i]) > keepScore(stash[keep])) keep = i; }
    for (const i of L) if (i !== keep) extra.push(i);
  }
  return { dup, extra };
}

// 몰래 챙긴 것(G.stash) 한 줄. 그림은 저장에 넣지 않고 그때그때 그림 (저장 공간)
export function stashOf(it) {
  return { name: it.name, value: it.value, base: it.base || it.value, mon: it.mon, kind: it.kind, rar: it.rar, defect: it.defect || '', co: true };
}
// v6 M: 가품 이름은 모음 하나가 비슷한 글자로 바뀜 (꾸물곰 -> 뀨물곰). 괴짜몬마다 바뀌는 자리가 정해져 있음
const VSWAP = { 0: 2, 2: 0, 4: 6, 6: 4, 8: 12, 12: 8, 13: 17, 17: 13, 1: 5, 5: 1 };
export function fakeName(name, seed) {
  const ch = [...name], n = ch.length;
  for (let k = 0; k < n; k++) {
    const i = ((seed | 0) + k) % n, c = ch[i].charCodeAt(0) - 0xAC00;
    if (c < 0 || c > 11171) continue;
    const jong = c % 28, jung = Math.floor(c / 28) % 21, cho = Math.floor(c / 588);
    if (VSWAP[jung] == null) continue;
    ch[i] = String.fromCharCode(0xAC00 + (cho * 21 + VSWAP[jung]) * 28 + jong);
    return ch.join('');
  }
  return n > 1 ? ch[1] + ch[0] + ch.slice(2).join('') : name;
}
// 그림 기억 열쇠: 사인(|s등급:씨앗)과 가품(|f)도 넣음
function itemKey(it) { return it.mon + it.kind + it.rar + (it.defect || '') + (it.fake ? '|f' : '') + (it.sign != null ? '|s' + it.sign + ':' + (it.signSeed || 0) : ''); }
// 사인 한마디 손글씨 글꼴 (trade.js가 assets/sign/pen.woff를 다 받으면 알려 줌). 그 전에 그린 사인 그림은 버리고 새로 그림
let SIGN_FONT = '';
export function setSignFont(fam) {
  SIGN_FONT = fam || '';
  for (const k of [...itemCache.keys()]) if (k.includes('|s')) itemCache.delete(k);
  for (const k of [...thumbCache.keys()]) if (k.includes('|s')) thumbCache.delete(k);
}
// 등급별 사장님 한마디. 0은 반려 도장
export const SIGN_WORD = ['', '일해라', '일 좀 해라', '바쁘다', '됐지?', '수고', '고맙다', '수고했다', '번창하자', '오늘도 힘내', '최고다'];
function heartPath(g, x, y, s) {
  g.beginPath(); g.moveTo(x, y + s * 0.3);
  g.bezierCurveTo(x, y, x - s * 0.5, y, x - s * 0.5, y + s * 0.3);
  g.bezierCurveTo(x - s * 0.5, y + s * 0.6, x, y + s * 0.78, x, y + s);
  g.bezierCurveTo(x, y + s * 0.78, x + s * 0.5, y + s * 0.6, x + s * 0.5, y + s * 0.3);
  g.bezierCurveTo(x + s * 0.5, y, x, y, x, y + s * 0.3); g.closePath();
}
// 흰 테두리 먼저, 잉크 다음. 점 사이는 부드럽게 이음
function inkLine(g, pts, w, ink) {
  for (let pass = 0; pass < 2; pass++) {
    g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length - 1; i++) g.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2);
    const L = pts[pts.length - 1]; g.lineTo(L[0], L[1]);
    g.strokeStyle = pass ? ink : 'rgba(255,255,255,0.78)'; g.lineWidth = pass ? w : w + 5; g.stroke();
  }
}
// 사장님 사인: 흘려 쓴 '마'와 밑줄, 등급이 낮을수록 손이 떨리고 휘갈김. 10등급은 하트
function drawSign(g, W, H, it) {
  const gr = it.sign | 0, rnd = rng(((it.signSeed || 1) * 7919 + gr * 131) >>> 0);
  g.save(); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.lineCap = 'round'; g.lineJoin = 'round';
  if (gr <= 0) {
    const c = cnv(180, 96), s = c.getContext('2d');
    s.strokeStyle = s.fillStyle = '#d6332b'; s.lineWidth = 7; rr(s, 6, 6, 168, 84, 10); s.stroke(); s.lineWidth = 2.5; rr(s, 16, 16, 148, 64, 6); s.stroke();
    s.font = '900 46px ' + FONT; s.textAlign = 'center'; s.textBaseline = 'middle'; s.fillText('반려', 90, 50);
    s.globalCompositeOperation = 'destination-out'; for (let k = 0; k < 34; k++) { s.beginPath(); s.arc(rnd() * 180, rnd() * 96, 0.8 + rnd() * 3.2, 0, Math.PI * 2); s.fill(); }
    g.translate(W / 2 + (rnd() - 0.5) * 30, H * 0.5 + (rnd() - 0.5) * 36); g.rotate(-0.38 + (rnd() - 0.5) * 0.3); g.globalAlpha = 0.86; g.drawImage(c, -90, -48);
    g.restore(); return;
  }
  const ink = '#151925', shake = (10 - gr) * 0.62 + 0.35, J = () => (rnd() - 0.5) * shake * 2;
  const sc = 1.4, ox = W * 0.3 + (rnd() - 0.5) * 16, oy = H * (it.kind === 'badge' ? 0.4 : 0.5) + (rnd() - 0.5) * 14;
  g.translate(ox, oy); g.rotate(-0.2 + (rnd() - 0.5) * 0.12); g.scale(sc, sc);
  const P = (L) => L.map(([x, y]) => [x + J(), y + J()]);
  const w = gr >= 7 ? 3.2 : 2.6;
  if (gr <= 2) {
    // 대충 휘갈김
    inkLine(g, P([[0, 4], [6, 30], [16, 2], [24, 30], [34, 0], [44, 28], [58, 6], [74, 26], [108, 14]]), w, ink);
    inkLine(g, P([[-6, 40], [40, 34], [90, 36]]), w * 0.8, ink);
  } else {
    inkLine(g, P([[0, 0], [1, 30]]), w, ink);
    inkLine(g, P([[0, 0], [16, -1], [28, -2], [29, 14], [28, 29]]), w, ink);
    inkLine(g, P([[1, 30], [15, 29], [28, 29]]), w, ink);
    inkLine(g, P([[42, -16], [43, 6], [43, 26], [42, 48]]), w, ink);
    inkLine(g, P([[43, 13], [50, 12], [56, 11]]), w, ink);
    inkLine(g, P([[42, 48], [30, 58], [4, 60], [-10, 54], [8, 48], [50, 46], [96, 42], [128, 36]]), w * 0.85, ink);
    if (gr >= 6) inkLine(g, P([[64, 0], [76, 14], [70, 26], [84, 22]]), w * 0.8, ink);
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  // 한마디 (손글씨 글꼴, 없으면 기본 글꼴)
  const word = SIGN_WORD[U.clamp(gr, 1, 10)];
  // 이름 글자와 아크릴 받침, 뱃지 테두리를 피함
  const wy = it.kind === 'acryl' ? 0.13 : it.kind === 'badge' ? 0.72 : 0.8;
  g.translate(W * 0.5 + (rnd() - 0.5) * 20, H * wy + (rnd() - 0.5) * 8); g.rotate(-0.1 + (rnd() - 0.5) * 0.1);
  g.font = (SIGN_FONT ? '40px "' + SIGN_FONT + '",' : '700 26px ') + FONT; g.textAlign = 'center'; g.textBaseline = 'middle';
  const tw = g.measureText(word).width, hx = gr >= 10 ? 16 : 0;
  g.lineWidth = 6; g.strokeStyle = 'rgba(255,255,255,0.8)'; g.strokeText(word, -hx, 0);
  g.fillStyle = gr >= 10 ? '#c2255c' : ink; g.fillText(word, -hx, 0);
  if (gr >= 10) {
    heartPath(g, tw / 2 + 4, -16, 30); g.lineWidth = 5; g.strokeStyle = 'rgba(255,255,255,0.85)'; g.stroke(); g.fillStyle = '#e03131'; g.fill();
  }
  g.restore();
}
// 그림은 최근 40장만 기억 (오래 하면 캔버스가 끝없이 쌓이던 것)
const itemCache = new Map();
export function itemCanvas(it) {
  const key = itemKey(it);
  if (itemCache.has(key)) return itemCache.get(key);
  const W = 256, H = 356; const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const m = MONSTERS[it.mon]; const bg = BG[m.col];
  const nm = it.fake ? fakeName(m.name, it.mon) : m.name; // v6 M: 가품은 이름 한 글자가 틀림
  const gold = it.rar === 'S';
  const frame = gold ? '#e8b923' : it.rar === 'R' ? '#9ad7ff' : '#ffffff';
  g.save();
  if (it.defect === 'cut') { g.beginPath(); g.moveTo(0, 0); g.lineTo(W - 34, 0); g.lineTo(W, 40); g.lineTo(W, H); g.lineTo(0, H); g.closePath(); g.clip(); }
  if (it.kind === 'badge') {
    g.beginPath(); g.arc(W / 2, H / 2, 122, 0, Math.PI * 2); g.clip();
    const gr = g.createRadialGradient(W / 2, H / 2 - 30, 10, W / 2, H / 2, 130); gr.addColorStop(0, bg[0]); gr.addColorStop(1, bg[1]); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.drawImage(monsterCanvas(it.mon), W / 2 - 95, H / 2 - 100, 190, 190);
    g.strokeStyle = frame; g.lineWidth = 12; g.beginPath(); g.arc(W / 2, H / 2, 116, 0, Math.PI * 2); g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.28)'; g.beginPath(); g.ellipse(W / 2 - 40, H / 2 - 60, 60, 26, -0.6, 0, Math.PI * 2); g.fill();
  } else if (it.kind === 'acryl' || it.kind === 'keyring') {
    // 투명 아크릴: 몬스터 둘레 흰 테두리, 아래 받침 또는 위 고리
    const mc = monsterCanvas(it.mon); const s = 220, x = W / 2 - s / 2, y = it.kind === 'acryl' ? 40 : 90;
    g.globalAlpha = 0.95; for (let a = 0; a < 12; a++) { const dx = Math.cos(a / 12 * Math.PI * 2) * 8, dy = Math.sin(a / 12 * Math.PI * 2) * 8; g.drawImage(mc, x + dx, y + dy, s, s); }
    g.globalCompositeOperation = 'source-in'; g.fillStyle = frame === '#ffffff' ? 'rgba(235,245,255,0.95)' : frame; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.drawImage(mc, x, y, s, s);
    if (it.kind === 'acryl') { g.fillStyle = 'rgba(220,235,255,0.9)'; rr(g, 38, 276, 180, 40, 10); g.fill(); g.fillStyle = '#334'; g.font = '900 20px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(nm, W / 2, 296); }
    else { g.strokeStyle = '#c9ced6'; g.lineWidth = 9; g.beginPath(); g.arc(W / 2, 52, 30, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.moveTo(W / 2, 82); g.lineTo(W / 2, 108); g.stroke(); }
  } else {
    // 포토카드, 스티커
    rr(g, 4, 4, W - 8, H - 8, 18); g.clip();
    g.fillStyle = frame; g.fillRect(0, 0, W, H);
    const gr = g.createLinearGradient(0, 20, 0, H - 20); gr.addColorStop(0, bg[0]); gr.addColorStop(1, bg[1]);
    g.fillStyle = gr; rr(g, 14, 14, W - 28, H - 70, 12); g.fill();
    g.save(); g.globalAlpha = 0.16; g.fillStyle = '#fff'; for (let k = 0; k < 9; k++) { g.beginPath(); g.arc(30 + (k * 53) % 220, 40 + (k * 97) % 230, 6 + (k % 3) * 5, 0, Math.PI * 2); g.fill(); } g.restore();
    g.drawImage(monsterCanvas(it.mon), 22, 40, W - 44, W - 44);
    g.fillStyle = gold ? '#4a3500' : '#1d2433'; g.font = '900 26px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(nm, W / 2, H - 34);
    if (it.kind === 'sticker') { g.strokeStyle = '#fff'; g.lineWidth = 10; rr(g, 8, 8, W - 16, H - 16, 16); g.stroke(); }
  }
  if (gold) { g.fillStyle = '#e8b923'; g.font = '900 22px ' + FONT; g.textAlign = 'center'; g.fillText(it.fake ? 'SECERT' : 'SECRET', W / 2, 22); }
  // v6 M: 가품은 판이 살짝 어긋나게 찍혀 번져 보임 (불량 '인쇄 번짐'보다 옅고 분홍기가 없음)
  if (it.fake) { g.globalAlpha = 0.2; g.drawImage(c, 4, 3); g.globalAlpha = 1; }
  if (it.defect === 'print') { g.globalCompositeOperation = 'multiply'; g.fillStyle = 'rgba(255,0,180,0.38)'; g.fillRect(0, 0, W, H * 0.55); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 0.4; g.drawImage(monsterCanvas(it.mon), 34, 50, W - 44, W - 44); g.globalAlpha = 1; }
  if (it.defect === 'scratch') { g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 3; g.beginPath(); g.moveTo(40, 70); g.lineTo(210, 250); g.moveTo(60, 60); g.lineTo(200, 220); g.stroke(); g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 1; g.beginPath(); g.moveTo(42, 73); g.lineTo(212, 253); g.stroke(); }
  if (it.sign != null) drawSign(g, W, H, it);
  g.restore();
  itemCache.set(key, c);
  if (itemCache.size > 40) itemCache.delete(itemCache.keys().next().value);
  return c;
}

// 홀로 셰이더: rar 0 일반, 1 홀로, 2 시크릿(금빛)
const VERT = `varying vec2 vUv; varying vec3 vN; varying vec3 vV;
void main(){ vUv = uv; vec4 wp = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - wp.xyz); gl_Position = projectionMatrix * viewMatrix * wp; }`;
const FRAG = `uniform sampler2D map; uniform float rar; uniform float time; uniform float bright; uniform vec2 tilt;
varying vec2 vUv; varying vec3 vN; varying vec3 vV;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main(){
  vec4 c = texture2D(map, vUv);
  if (c.a < 0.06) discard;
  vec3 col = c.rgb;
  vec2 tl = tilt + vN.xy * 0.6;
  if (rar > 0.5) {
    float t = vUv.x * 1.3 + vUv.y * 0.8 + tl.x * 2.2 + tl.y * 1.6 + time * 0.05;
    vec3 rb = 0.5 + 0.5 * cos(6.2831 * (t + vec3(0.0, 0.33, 0.67)));
    if (rar > 1.5) rb = mix(rb, vec3(1.0, 0.82, 0.35), 0.55);
    float band = pow(max(0.0, sin((vUv.x - vUv.y * 0.6 + tl.x * 1.8) * 9.0)), 8.0);
    float k = rar > 1.5 ? 0.5 : 0.36;
    col = mix(col, col * 0.55 + rb * 0.75, k);
    col += band * (rar > 1.5 ? vec3(1.0, 0.86, 0.45) : vec3(0.75, 0.92, 1.0)) * 0.5;
    vec2 gq = floor(vUv * vec2(56.0, 78.0));
    float sp = hash(gq);
    col += step(0.965, sp) * pow(0.5 + 0.5 * sin(time * 3.0 + sp * 40.0 + tl.x * 18.0), 10.0) * 1.1;
  }
  gl_FragColor = vec4(col * bright, c.a);
  #include <colorspace_fragment>
}`;
export function holoMat(tex, rar) {
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: tex }, rar: { value: rar === 'S' ? 2 : rar === 'R' ? 1 : 0 }, time: { value: 0 }, bright: { value: 1 }, tilt: { value: new THREE.Vector2() } },
    vertexShader: VERT, fragmentShader: FRAG, transparent: true, side: THREE.DoubleSide, toneMapped: false,
  });
}

// ---------- 검수/개봉 화면 3D (메인 장면 위에 겹쳐 그림) ----------
// state: off, box(뜯기 전), rip(뜯는 중), show(한 장씩), sum(다섯 장 늘어놓고 합계)
const RV = { scene: null, cam: null, box: null, lid: null, items: [], glow: null, cur: -1, state: 'off', t: 0, tilt: new THREE.Vector2(), tTilt: new THREE.Vector2(), onShow: null, onEnd: null, list: [], shake: 0, best: -1 };
export function revealInit() {
  const s = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(38, 1, 0.1, 50); cam.position.set(0, 0, 4.2);
  s.add(new THREE.AmbientLight(0xffffff, 1.2));
  const dl = new THREE.DirectionalLight(0xffffff, 2.2); dl.position.set(2, 3, 4); s.add(dl);
  const dim = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshBasicMaterial({ color: 0x07080c, transparent: true, opacity: 0.78, depthWrite: false }));
  dim.position.z = -3; dim.renderOrder = -1; s.add(dim);
  // 뒤에서 퍼지는 빛
  const gc = document.createElement('canvas'); gc.width = gc.height = 128; const gg = gc.getContext('2d');
  const gr = gg.createRadialGradient(64, 64, 4, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,230,160,0.45)'); gr.addColorStop(1, 'rgba(255,200,100,0)');
  gg.fillStyle = gr; gg.fillRect(0, 0, 128, 128);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 4.2), new THREE.MeshBasicMaterial({ map: canvasTex(gc), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  glow.position.z = -0.5; glow.visible = false; s.add(glow);
  RV.scene = s; RV.cam = cam; RV.glow = glow;
  const bm = productMats('rbox');
  RV.box = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.0, 1.1), bm); s.add(RV.box);
  RV.lid = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.14, 1.16), new THREE.MeshStandardMaterial({ color: '#ffd23f', roughness: 0.5 })); s.add(RV.lid);
  RV.box.visible = RV.lid.visible = false;
  R.ov = s; R.ovCam = cam;
}
export function revealActive() { return RV.state !== 'off'; }
export function revealState() { return RV.state; }
export function revealItem() { return RV.list[RV.cur] || null; }
export function revealIndex() { return RV.cur; }
// list: rollBox() 결과. onShow(i, item) 아이템이 다 보였을 때, onEnd() 끝
export function revealStart(list, onShow, onEnd) {
  revealClear();
  RV.list = list; RV.onShow = onShow; RV.onEnd = onEnd; RV.cur = -1; RV.state = 'box'; RV.t = 0; RV.best = -1; RV.shake = 0;
  RV.box.visible = RV.lid.visible = true; RV.box.position.set(0, -0.15, 0); RV.box.rotation.set(0.35, -0.5, 0); RV.lid.position.set(0, 0.42, 0); RV.lid.rotation.set(0.35, -0.5, 0);
  for (const it of list) {
    const tex = canvasTex(itemCanvas(it));
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.28, 1.78), holoMat(tex, it.rar));
    mesh.visible = false; RV.scene.add(mesh); RV.items.push(mesh);
  }
}
export function revealClear() {
  for (const m of RV.items) { RV.scene.remove(m); m.geometry.dispose(); if (m.material.uniforms) m.material.uniforms.map.value.dispose(); m.material.dispose(); }
  RV.items = []; RV.state = 'off'; RV.best = -1; RV.shake = 0; RV.glow.visible = false; if (RV.box) RV.box.visible = RV.lid.visible = false;
}
export function revealPointer(nx, ny) { RV.tTilt.set(U.clamp(nx, -1, 1), U.clamp(ny, -1, 1)); }
// 탭: 상자 뜯기 또는 다음 물건. 돌려준 값: 'rip', 'next', 'busy', 'end'
export function revealTap() {
  if (RV.state === 'box') { RV.state = 'rip'; RV.t = 0; RV.shake = 0.4; return 'rip'; }
  if (RV.state === 'show' && RV.t > 0.35) { return revealNext(); }
  return 'busy';
}
export function revealNext() {
  if (RV.cur >= 0) { const prev = RV.items[RV.cur]; prev.userData.out = true; }
  RV.cur++;
  if (RV.cur >= RV.list.length) { revealSum(); if (RV.onEnd) RV.onEnd(); return 'end'; }
  const m = RV.items[RV.cur]; m.visible = true; m.position.set(0, -0.6, -0.2); m.scale.setScalar(0.4); m.userData.in = 0;
  RV.state = 'show'; RV.t = 0;
  const it = RV.list[RV.cur];
  // 나오는 순간 손에서 떨리듯 흔들림. 귀할수록 세게
  RV.shake = it.rar === 'S' ? 0.6 : it.rar === 'R' ? 0.45 : 0.25;
  RV.glow.visible = it.rar !== 'N'; RV.glow.material.color.set(it.rar === 'S' ? '#ffd36b' : '#9fdcff');
  if (RV.onShow) RV.onShow(RV.cur, it);
  return 'next';
}
// 다 넘기면 다섯 장을 위쪽에 늘어놓고 제일 비싼 것을 앞으로 빼서 반짝이게 함
function revealSum() {
  RV.state = 'sum'; RV.t = 0;
  let best = 0; RV.list.forEach((it, k) => { if (it.value > RV.list[best].value) best = k; });
  RV.best = best;
  // 앞서 왼쪽으로 치운 장은 다시 왼쪽에서 들어오고, 방금 본 장은 그 자리에서 옮겨 감
  for (const m of RV.items) { m.userData.out = false; m.userData.sumT = 0; m.userData.enter = !m.visible || Math.abs(m.position.x) > 1.5; m.visible = !m.userData.enter; }
  const it = RV.list[best];
  RV.glow.visible = true; RV.glow.material.color.set(it.rar === 'S' ? '#ffd36b' : it.rar === 'R' ? '#9fdcff' : '#fff1c9');
}
export function revealBest() { return RV.best; }
export function revealUpdate(dt, aspect) {
  if (RV.state === 'off') return;
  RV.cam.aspect = aspect; RV.cam.fov = aspect < 0.8 ? 52 : 38; RV.cam.updateProjectionMatrix();
  RV.t += dt;
  RV.tilt.lerp(RV.tTilt, Math.min(1, dt * 8));
  const time = performance.now() / 1000;
  if (RV.state === 'box') { RV.box.rotation.y = -0.5 + Math.sin(time * 2) * 0.08; RV.lid.rotation.y = RV.box.rotation.y; RV.box.position.y = -0.15 + Math.sin(time * 3) * 0.02; RV.lid.position.y = RV.box.position.y + 0.57; }
  if (RV.state === 'rip') {
    const k = Math.min(1, RV.t / 0.55);
    RV.lid.position.set(k * 1.8, 0.42 + k * 2.2, k * 0.6); RV.lid.rotation.z = k * 2.4;
    RV.box.position.y = -0.15 - k * k * 2.6; RV.box.rotation.x = 0.35 + k * 0.4;
    RV.box.position.x = Math.sin(time * 60) * RV.shake * 0.08;
    if (k >= 1) { RV.box.visible = RV.lid.visible = false; revealNext(); }
  }
  RV.shake = Math.max(0, RV.shake - dt * 1.4);
  if (RV.state === 'sum') { sumUpdate(dt, aspect, time); return; }
  for (let k = 0; k < RV.items.length; k++) {
    const m = RV.items[k]; if (!m.visible) continue;
    const u = m.material.uniforms; u.time.value = time; u.tilt.value.copy(RV.tilt);
    if (m.userData.out) { m.position.x += (-3.4 - m.position.x) * Math.min(1, dt * 7); m.rotation.z += dt * 2; if (m.position.x < -3.2) m.visible = false; continue; }
    if (k === RV.cur) {
      m.userData.in = Math.min(1, (m.userData.in || 0) + dt * 3.2);
      const e = 1 - Math.pow(1 - m.userData.in, 3);
      const it = RV.list[k];
      const big = it.rar === 'S' ? 1.08 : 1;
      m.position.set(0, -0.6 + e * 0.7, -0.2 + e * 0.3);
      m.scale.setScalar((0.4 + e * 0.6) * big * (1 + (it.rar !== 'N' ? Math.sin(time * 4) * 0.015 : 0)));
      m.rotation.set(-RV.tilt.y * 0.35 + Math.sin(time * 1.3) * 0.03, RV.tilt.x * 0.5 + Math.sin(time * 0.9) * 0.05, 0);
      if (RV.shake > 0) { m.position.x += Math.sin(time * 70) * RV.shake * 0.11; m.rotation.z = Math.sin(time * 53) * RV.shake * 0.12; }
      RV.glow.position.set(m.position.x, m.position.y, -0.5); RV.glow.scale.setScalar(0.8 + Math.sin(time * 3) * 0.08 + (it.rar === 'S' ? 0.5 : 0));
      RV.glow.rotation.z = time * 0.3;
    }
  }
}
// 합계 때 늘어놓기: 화면 폭에 맞춰 다섯 장을 위쪽 한 줄에, 하나씩 차례로 미끄러져 들어옴
// 낮은 가로 화면(폰 눕힘)은 검수표가 오른쪽에 붙으니 왼쪽 가운데에 늘어놓음
function sumUpdate(dt, aspect, time) {
  const n = RV.items.length; if (!n) return;
  const hh = RV.cam.position.z * Math.tan(RV.cam.fov * Math.PI / 360), hw = hh * aspect;
  const side = aspect > 1 && R.h <= 560;
  const cx = side ? -hw * 0.4 : 0, cy = side ? 0 : hh * 0.36, span = side ? hw * 1.1 : hw * 1.86;
  const gap = Math.min(0.95, span / n), sc = Math.min(0.62, gap / 1.42);
  const a = Math.min(1, dt * 9);
  for (let k = 0; k < n; k++) {
    const m = RV.items[k]; const u = m.material.uniforms; u.time.value = time; u.tilt.value.copy(RV.tilt);
    m.userData.sumT = (m.userData.sumT || 0) + dt;
    if (m.userData.enter) { if (m.userData.sumT < k * 0.07) continue; m.userData.enter = false; m.visible = true; m.position.set(-hw - 1, cy, 0); m.rotation.z = 0; }
    const best = k === RV.best;
    const tx = cx + (k - (n - 1) / 2) * gap, ty = cy + (best ? Math.sin(time * 2.4) * 0.03 : 0), tz = best ? 0.4 : 0;
    m.position.x += (tx - m.position.x) * a; m.position.y += (ty - m.position.y) * a; m.position.z += (tz - m.position.z) * a;
    const s = sc * (best ? 1.28 : 1); m.scale.setScalar(m.scale.x + (s - m.scale.x) * a);
    m.rotation.set(-RV.tilt.y * 0.25, RV.tilt.x * 0.35 + (best ? Math.sin(time * 1.6) * 0.12 : 0), 0);
    u.bright.value = best ? 1.08 + Math.max(0, Math.sin(time * 5)) * 0.25 : 0.92;
    if (best) { RV.glow.position.set(m.position.x, m.position.y, -0.05); RV.glow.scale.setScalar(sc * 1.2 + Math.sin(time * 3) * 0.05); RV.glow.rotation.z = time * 0.3; }
  }
}
