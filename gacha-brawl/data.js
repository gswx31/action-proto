/* 1/70 뽑기 난투 (학교편) 캐릭터 표.
 * e: Twemoji 그림 파일 이름(img/<e>.svg). 그림은 전부 Twemoji(CC BY 4.0).
 * hp 체력, dmg 한 방, rng 사거리(몸 가장자리끼리), int 공격 간격(초), spd 이동 속도, r 몸 크기.
 * atk: 'melee' 근접, 'shot' 원거리(기본 공격은 따라가서 맞음). 스킬은 바닥 표시나 궤적을 먼저 보여 준 뒤 터진다.
 */
window.GB_DATA = (() => {
  'use strict';
  const TIERS = {
    common: { name: '흔함', color: '#9aa7b2', p: 0.55 },
    normal: { name: '보통', color: '#3fbf6a', p: 0.27 },
    rare: { name: '희귀', color: '#3d8bff', p: 0.12 },
    hero: { name: '영웅', color: '#b45cff', p: 0.0457 },
    boncae: { name: '1/70', color: '#ffb400' },
    legend: { name: '변신', color: '#ff5a3c' },
    summon: { name: '소환', color: '#e08a2c' },
  };

  const C = {};
  const add = (key, o) => { o.key = key; C[key] = o; };

  // ---------- 흔함 (55%) ----------
  add('milk', { name: '흰 우유', e: '1f95b', tier: 'common', hp: 60, dmg: 12, rng: 170, int: 0.8, spd: 170, r: 20, atk: 'shot', shotC: '#ffffff',
    skill: { t: 'aoe', name: '우유 폭탄!', cd: 6, range: 300, r: 75, delay: 0.7, dmg: 32 } });
  add('slipper', { name: '실내화', e: '1f97f', tier: 'common', hp: 70, dmg: 14, rng: 14, int: 0.6, spd: 205, r: 20, atk: 'melee',
    skill: { t: 'line', name: '실내화 날아간다', cd: 5, range: 380, w: 26, spd: 720, dmg: 32, e: '1f97f' } });
  add('flute', { name: '리코더', e: '1fa88', tier: 'common', hp: 55, dmg: 11, rng: 190, int: 0.7, spd: 170, r: 20, atk: 'shot', shotE: '1f3b5',
    skill: { t: 'line', name: '삐익~', cd: 6, range: 420, w: 44, spd: 600, dmg: 26, pierce: true, slow: 1.5, e: '1f3b5' } });
  add('crayon', { name: '크레파스', e: '1f58d', tier: 'common', hp: 55, dmg: 13, rng: 180, int: 0.7, spd: 175, r: 20, atk: 'shot', shotC: '#ff8a3d',
    skill: { t: 'multi', name: '책상 낙서 난사', cd: 6, range: 360, w: 20, spd: 650, dmg: 20, n: 3, spread: 0.28 } });
  add('sponge', { name: '칠판지우개', e: '1f9fd', tier: 'common', hp: 80, dmg: 12, rng: 14, int: 0.7, spd: 175, r: 20, atk: 'melee',
    skill: { t: 'ring', name: '분필 가루 펑!', cd: 6, r: 95, delay: 0.35, dmg: 26, slow: 2 } });
  add('broom', { name: '빗자루', e: '1f9f9', tier: 'common', hp: 85, dmg: 15, rng: 22, int: 0.75, spd: 170, r: 20, atk: 'melee',
    skill: { t: 'ring', name: '싹 쓸어 버린다', cd: 5, r: 90, delay: 0.25, dmg: 30, knock: 90 } });
  add('broccoli', { name: '급식 브로콜리', e: '1f966', tier: 'common', hp: 90, dmg: 12, rng: 14, int: 0.7, spd: 165, r: 20, atk: 'melee',
    skill: { t: 'dash', name: '아무도 날 안 먹어!', cd: 5, range: 260, w: 40, dmg: 28 } });
  add('bird', { name: '운동장 비둘기', e: '1f426', tier: 'common', hp: 45, dmg: 10, rng: 12, int: 0.5, spd: 230, r: 19, atk: 'melee',
    skill: { t: 'aoe', name: '구구구', cd: 5, range: 300, r: 55, delay: 0.8, dmg: 34 } });
  add('bento', { name: '급식판', e: '1f371', tier: 'common', hp: 75, dmg: 13, rng: 14, int: 0.65, spd: 170, r: 20, atk: 'melee',
    skill: { t: 'line', name: '식판 던진다', cd: 6, range: 360, w: 32, spd: 650, dmg: 32, pierce: true, e: '1f371' } });
  add('backpack', { name: '책가방', e: '1f392', tier: 'common', hp: 95, dmg: 14, rng: 14, int: 0.8, spd: 160, r: 21, atk: 'melee',
    skill: { t: 'dash', name: '가방 들이받기', cd: 6, range: 200, w: 44, dmg: 30, knock: 120 } });
  // 조회대에 올라가면 변신하는 셋. 공격을 못 하고 느리다. 뽑힐 확률은 다른 흔함의 0.6배.
  add('crutch', { name: '목발 짚은 애', e: '1fa7c', tier: 'common', w: 0.6, hp: 120, dmg: 0, rng: 0, int: 1, spd: 95, r: 21, noAtk: true, beacon: 'cheerleader' });
  add('trainee', { name: '첫날 교생쌤', e: '1f9d1-200d-1f4bc', tier: 'common', w: 0.6, hp: 120, dmg: 0, rng: 0, int: 1, spd: 95, r: 21, noAtk: true, beacon: 'principal' });
  add('parcel', { name: '굴러가는 택배 상자', e: '1f4e6', tier: 'common', w: 0.6, hp: 120, dmg: 0, rng: 0, int: 1, spd: 95, r: 21, noAtk: true, beacon: 'truck' });

  // ---------- 보통 (27%) ----------
  add('late', { name: '지각생', e: '1f3c3', tier: 'normal', hp: 130, dmg: 18, rng: 14, int: 0.55, spd: 240, r: 23, atk: 'melee',
    skill: { t: 'dash', name: '늦었다!!', cd: 5, range: 340, w: 44, dmg: 45 } });
  add('sleeper', { name: '엎드려 자는 애', e: '1f634', tier: 'normal', hp: 170, dmg: 20, rng: 14, int: 0.8, spd: 150, r: 23, atk: 'melee',
    skill: { t: 'sleep', name: '5분만 더…', cd: 9, dur: 2.2, heal: 0.5, r: 120, dmg: 50, knock: 100 } });
  add('leader', { name: '반장', e: '1f64b', tier: 'normal', hp: 140, dmg: 16, rng: 200, int: 0.7, spd: 175, r: 23, atk: 'shot', shotC: '#ffd166',
    skill: { t: 'mark', name: '떠든 사람 적는다', cd: 8, range: 380, dur: 5, dmg: 10 } });
  add('hungry', { name: '급식 1등', e: '1f924', tier: 'normal', hp: 160, dmg: 18, rng: 14, int: 0.6, spd: 210, r: 23, atk: 'melee',
    skill: { t: 'dash', name: '급식실까지 전력질주', cd: 6, range: 300, w: 44, dmg: 30, heal: 40 } });
  add('soccer', { name: '축구부', e: '26bd', tier: 'normal', hp: 140, dmg: 17, rng: 220, int: 0.7, spd: 195, r: 22, atk: 'shot', shotE: '26bd',
    skill: { t: 'line', name: '강슛!', cd: 6, range: 480, w: 30, spd: 900, dmg: 55, knock: 160, e: '26bd' } });
  add('broadcast', { name: '방송부', e: '1f399', tier: 'normal', hp: 130, dmg: 15, rng: 230, int: 0.6, spd: 170, r: 23, atk: 'shot', shotC: '#c77dff',
    skill: { t: 'ring', name: '아아, 마이크 테스트', cd: 7, r: 170, delay: 0.5, dmg: 40, slow: 2.5 } });
  add('transfer', { name: '전학생', e: '1f60e', tier: 'normal', hp: 150, dmg: 22, rng: 14, int: 0.6, spd: 190, r: 23, atk: 'melee',
    skill: { t: 'blink', name: '어디서 왔냐고?', cd: 6, range: 380, delay: 0.35, dmg: 55, r: 70 } });
  add('discipline', { name: '선도부', e: '1f46e', tier: 'normal', hp: 160, dmg: 18, rng: 14, int: 0.65, spd: 180, r: 23, atk: 'melee',
    skill: { t: 'line', name: '복장 불량!', cd: 7, range: 380, w: 26, spd: 700, dmg: 30, stun: 1.2 } });
  add('taekwondo', { name: '태권도부', e: '1f94b', tier: 'normal', hp: 170, dmg: 21, rng: 14, int: 0.6, spd: 190, r: 23, atk: 'melee',
    skill: { t: 'ring', name: '돌려차기!', cd: 5, r: 110, delay: 0.3, dmg: 50, knock: 150 } });

  // ---------- 희귀 (12%) ----------
  add('pe', { name: '체육쌤', e: '1f3cb', tier: 'rare', hp: 340, dmg: 36, rng: 16, int: 0.7, spd: 190, r: 27, atk: 'melee',
    skill: { t: 'dash', name: '운동장 한 바퀴!', cd: 7, range: 520, w: 56, dmg: 70, knock: 140 } });
  add('lunchlady', { name: '급식 이모', e: '1f469-200d-1f373', tier: 'rare', hp: 380, dmg: 34, rng: 16, int: 0.8, spd: 160, r: 27, atk: 'melee',
    skill: { t: 'aoe', name: '국자 떤다', cd: 7, range: 280, r: 140, delay: 0.75, dmg: 90, stun: 1 } });
  add('math', { name: '수학쌤', e: '1f468-200d-1f3eb', tier: 'rare', hp: 290, dmg: 30, rng: 240, int: 0.7, spd: 170, r: 27, atk: 'shot', shotC: '#ffffff',
    skill: { t: 'aoe', name: '쪽지시험 본다', cd: 8, range: 300, r: 160, delay: 0.6, dmg: 40, root: 1.8 } });
  add('science', { name: '과학쌤', e: '1f468-200d-1f52c', tier: 'rare', hp: 280, dmg: 30, rng: 230, int: 0.75, spd: 170, r: 27, atk: 'shot', shotC: '#7bf1a8',
    skill: { t: 'multi_aoe', name: '어? 이거 아닌데', cd: 7, range: 320, n: 3, r: 80, delay: 0.7, stagger: 0.25, spread: 90, dmg: 70 } });
  add('nurse', { name: '보건쌤', e: '1f469-200d-2695-fe0f', tier: 'rare', hp: 320, dmg: 28, rng: 220, int: 0.65, spd: 175, r: 27, atk: 'shot', shotC: '#ff8fab',
    skill: { t: 'heal', name: '연고 발라 줄게', cd: 8, r: 200, amt: 0.6 } });
  add('homeroom', { name: '담임쌤', e: '1f469-200d-1f3eb', tier: 'rare', hp: 300, dmg: 32, rng: 230, int: 0.7, spd: 170, r: 27, atk: 'shot', shotC: '#ffe066',
    skill: { t: 'call', name: '어머님께 전화드릴게', cd: 9, range: 420, follow: 1.0, lock: 0.8, r: 85, dmg: 160 } });
  add('guard', { name: '경비 아저씨', e: '1f482', tier: 'rare', hp: 400, dmg: 34, rng: 16, int: 0.75, spd: 165, r: 27, atk: 'melee',
    skill: { t: 'ring', name: '교문 닫는다!', cd: 8, r: 150, delay: 0.5, dmg: 50, stun: 1.3, knock: 180 } });

  // ---------- 영웅 (4.57%) ----------
  add('dean', { name: '학생주임', e: '1f9d4', tier: 'hero', hp: 850, dmg: 70, rng: 30, int: 0.75, spd: 180, r: 32, atk: 'melee',
    skill: { t: 'pull', name: '너 이리 와!', cd: 8, r: 260, delay: 0.6, dmg: 80, stun: 0.8 } });
  add('vice', { name: '교감쌤', e: '1f468-200d-1f4bc', tier: 'hero', hp: 900, dmg: 65, rng: 260, int: 0.7, spd: 170, r: 32, atk: 'shot', shotC: '#ffffff',
    skill: { t: 'line', name: '교무실로 따라와', cd: 7, range: 450, w: 34, spd: 800, dmg: 150, pull: true } });
  add('store', { name: '문방구 사장', e: '1f3ea', tier: 'hero', hp: 800, dmg: 60, rng: 250, int: 0.7, spd: 165, r: 32, atk: 'shot', shotC: '#ffd166',
    skill: { t: 'summon', name: '100원 뽑기 한 판!', cd: 12, n: 2, tier: 'normal', life: 12 } });
  add('mom', { name: '엄마', e: '1f469-200d-1f9b1', tier: 'hero', hp: 1000, dmg: 85, rng: 280, int: 0.8, spd: 150, r: 33, atk: 'shot', shotE: '1fa74',
    skill: { t: 'dash', name: '등짝 스매싱', cd: 8, range: 380, w: 60, dmg: 260, knock: 200 } });

  // ---------- 1/70: 본캐 (뽑은 사람 스킨 그대로) ----------
  const BONCAE = { key: 'boncae', name: '본캐', e: '', tier: 'boncae', hp: 5000, dmg: 200, rng: 40, int: 0.7, spd: 175, r: 48, atk: 'melee',
    skill: { t: 'radial', name: '본캐 등판이다', cd: 6, n: 12, range: 500, spd: 650, dmg: 120, w: 30 } };

  // ---------- 조회대 변신 ----------
  add('cheerleader', { name: '응원단장', e: '1f4e3', tier: 'legend', hp: 2600, dmg: 90, rng: 280, int: 0.6, spd: 150, r: 40, atk: 'shot', shotC: '#ffbe0b',
    skill: { t: 'summon', name: '응원단, 나와라!', cd: 10, n: 4, key: 'cheer', life: 12 } });
  add('flag', { name: '응원 깃발', e: '1f6a9', tier: 'legend', hp: 3000, dmg: 0, rng: 0, int: 1, spd: 0, r: 34, noAtk: true, immobile: true });
  add('principal', { name: '교장쌤', e: '1f474', tier: 'legend', hp: 3500, dmg: 110, rng: 30, int: 0.75, spd: 160, r: 40, atk: 'melee',
    skill: { t: 'warp', name: '교장선생님 말씀이 있겠습니다', cd: 8, range: 900, delay: 0.7, r: 200, dmg: 160, stun: 0.8 } });
  add('truck', { name: '급식 트럭', e: '1f69a', tier: 'legend', hp: 4500, dmg: 140, rng: 20, int: 0.9, spd: 150, r: 48, atk: 'melee',
    skill: { t: 'vacuum', name: '오늘 급식 치킨!', cd: 12, r: 300, delay: 1.0 } });

  // ---------- 소환 ----------
  add('cheer', { name: '응원단', e: '1f64c', tier: 'summon', hp: 160, dmg: 22, rng: 200, int: 0.6, spd: 190, r: 20, atk: 'shot', shotC: '#ffbe0b' });
  add('graduate', { name: '전설의 졸업생', e: '1f9d1-200d-1f393', tier: 'legend', hp: 4000, dmg: 150, rng: 300, int: 0.7, spd: 180, r: 46, atk: 'shot', shotE: '1f393',
    skill: { t: 'radial', name: '졸업 축하해!', cd: 6, n: 10, range: 480, spd: 620, dmg: 110, w: 30, e: '1f393' }, autoSkill: true });

  // 동아리: 단계별 부원 세기. 3단계 부원 다섯이 모이면 전설의 졸업생.
  const CLUBS = {
    band: { name: '밴드부', e: '1f9d1-200d-1f3a4', atk: 'shot', rng: 200, shotE: '1f3b5', hpX: 1, dmgX: 1 },
    cook: { name: '요리부', e: '1f9d1-200d-1f373', atk: 'melee', rng: 16, hpX: 1.4, dmgX: 1.15 },
    art: { name: '미술부', e: '1f9d1-200d-1f3a8', atk: 'shot', rng: 280, shotE: '1f3a8', hpX: 0.8, dmgX: 1 },
  };
  const CLUB_STAGE = [
    { hp: 70, dmg: 10, r: 18, spd: 175, int: 0.75, every: 9 },
    { hp: 150, dmg: 18, r: 21, spd: 180, int: 0.7, every: 8 },
    { hp: 300, dmg: 32, r: 24, spd: 185, int: 0.65, every: 7 },
  ];
  const CLUB_COST = [300, 500, 800];
  const CLUB_HOUSE = ['1f3e0', '1f3e1', '1f3eb'];

  const POOL = { common: [], normal: [], rare: [], hero: [] };
  Object.values(C).forEach((d) => { if (POOL[d.tier]) POOL[d.tier].push(d); });

  const SKINS = [
    { e: '1f466', name: '남학생' }, { e: '1f467', name: '여학생' }, { e: '1f9d1-200d-1f9b1', name: '곱슬머리' },
    { e: '1f471', name: '금발' }, { e: '1f9d1-200d-1f9b0', name: '빨간 머리' }, { e: '1f438', name: '개구리' },
    { e: '1f431', name: '고양이' }, { e: '1f916', name: '로봇' }, { e: '1f98a', name: '여우' }, { e: '1f43c', name: '판다' },
  ];

  const FX = { slipper: '1fa74', phone: '1f4de', stun: '1f4ab', zzz: '1f4a4', heal: '1f49a', crown: '1f451', angry: '1f621',
    boom: '1f4a5', spark: '2728', plane: '2708', machine: '1f3b0', tree: '1f333', locker: '1f5c4', drumstick: '1f357', bell: '1f514' };

  return { TIERS, CHARS: C, POOL, BONCAE, CLUBS, CLUB_STAGE, CLUB_COST, CLUB_HOUSE, SKINS, FX };
})();
