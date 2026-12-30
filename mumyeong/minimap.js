// 미니맵과 처치 수판: 오른쪽 위 돌판 하나. 지금 지역의 길, 주인공, 적, 보스, 포탈, 떨어진 장비를 보여요. 누르면 이동 창이 열려요.
// 땅은 world.blocked를 몇 줄씩 나눠 물어 한 번만 그려 두고, 그 위의 점은 1초에 여섯 번만 다시 그려요. 탈이 나면 스스로 꺼져요.
import { S, land, zoneAt, report, clamp, fmtNum } from './core.js';
import { make, put, setX, tog, GOLD } from './ui_kit.js';
import { TALLY } from './data.js';

// --mt: 위에서 떨어진 거리, --mm: 판의 폭. 연속 처치(h-stk)는 판 바로 아래로 내려요
export const MINI_CSS = `
.h-root{--mm:78px;--mt:114px}
.h-root.boss{--mt:177px}
.h-root .h-mini{position:absolute;z-index:3;right:calc(var(--sr) + 8px);top:calc(var(--st) + var(--mt));width:var(--mm);padding:4px 4px 5px;opacity:0;visibility:hidden;contain:layout style;transition:opacity .2s,visibility 0s .2s}
.h-root[data-m=field] .h-mini:not(.off){opacity:1;visibility:visible;transition:opacity .25s}
.h-mini canvas{display:block;width:100%;aspect-ratio:1;background:#120d09;box-shadow:0 0 0 1px #6f4f1e}
.h-kn{display:block;margin-top:2px;font:700 12px/16px var(--fb);color:var(--g2);text-align:center;white-space:nowrap;letter-spacing:-.2px;text-shadow:0 1px 2px #000;font-variant-numeric:tabular-nums}
.h-kb{display:block;height:4px;overflow:hidden;background:#0d0906;box-shadow:0 0 0 1px #6f4f1e}
.h-kb i{display:block;height:100%;background:${GOLD};transform-origin:0 50%;transform:scaleX(0)}
@media (min-height:481px){.h-root .h-stk,.h-root.boss .h-stk{top:calc(var(--st) + var(--mt) + var(--mm) + 30px)}}
@media (orientation:landscape),(min-width:901px){.h-root.boss{--mt:114px}}
@media (min-width:901px) and (min-height:621px){.h-root{--mm:120px}.h-kn{font-size:14px;line-height:19px}}
@media (orientation:landscape) and (max-height:480px){.h-root,.h-root.boss{--mm:66px;--mt:8px}.h-root .h-mini{right:calc(var(--sr) + 200px);padding:3px 3px 4px}.h-kn{margin-top:1px;font-size:11px;line-height:14px}.h-boss{left:calc(var(--sl) + 166px);right:calc(var(--sr) + 276px)}.h-boss b{min-width:0;overflow:hidden;text-overflow:ellipsis}} /* 전직 줄과 보스 체력 줄에 겹치지 않게 맨 위에 붙이고, 보스 줄은 그 왼쪽에서 끝나요 */
@media (orientation:landscape) and (max-height:480px){.h-root[data-m=field]:has(.h-vo.on) .h-mini:not(.off){opacity:0;visibility:hidden}} /* 누운 폰에서는 말 상자가 미니맵 자리까지 올라와요 */
`;

const CELL = 0.5, MAX = 98, ROWS = 6; // 한 칸의 길이(m), 가장 큰 땅의 칸 수, 한 프레임에 묻는 줄 수
const BOX = [[-24.5, -35, 49], [-18.5, -70, 37], [-18.5, -101.5, 37]]; // 지역마다 보여 줄 네모: 서쪽 끝 x, 북쪽 끝 z, 한 변. 첫 지역은 마당까지 넣어요
const FLOOR = [[176, 138, 88], [104, 148, 74], [150, 134, 116], [214, 226, 238], [150, 70, 62], [130, 94, 172]]; // 앞길, 대숲, 산채, 설산, 핏빛 숲, 마교
const TAU = Math.PI * 2, RIM = 'rgba(18,9,5,.9)';

export function makeMini(ctx, after) {
  const el = make('button', 'h-b h-mini h-stn', '<canvas></canvas><span class="h-kn"></span><i class="h-kb"><i></i></i>'); el.type = 'button'; el.setAttribute('aria-label', '이동');
  const cv = el.querySelector('canvas'), g = cv.getContext('2d'), num = el.querySelector('.h-kn'), bar = el.querySelector('.h-kb i');
  const base = document.createElement('canvas'); base.width = base.height = MAX; const bg = base.getContext('2d'), open = new Uint8Array(MAX * MAX);
  let zone = -1, rev = null, flip = 0, row = 0, n = 0, ready = false, pad = null; // 그려 둔 땅과 만드는 중인 줄
  let W = 0, u = 1, sized = false, t = 0, kills = -1, dead = false;
  after.after(el); window.addEventListener('resize', () => { sized = false; });

  function fit() {
    const w = cv.clientWidth; if (!w) return false; const d = clamp(window.devicePixelRatio || 1, 1, 2);
    W = Math.round(w * d); u = d * (w > 90 ? 1.4 : 1); cv.width = cv.height = W; sized = true; return true;
  }
  // ───────── 땅 ─────────
  function ground(z) {
    const w = ctx.world, B = BOX[z % 3];
    if (z !== zone || w.gateRev !== rev || w.flip !== flip) { if (z !== zone || w.flip !== flip) { ready = false; pad = null; } zone = z; rev = w.gateRev; flip = w.flip; n = Math.round(B[2] / CELL); row = 0; }
    if (row >= n) return;
    for (const end = Math.min(n, row + ROWS); row < end; row++) for (let i = 0, y = B[1] + (row + 0.5) * CELL, a = zoneAt(y); i < n; i++) open[row * MAX + i] = a !== zone && !(a < 0 && zone % 3 === 0) ? 2 : w.blocked(B[0] + (i + 0.5) * CELL, y) ? 0 : 1; // 2는 다른 지역
    if (row >= n) { paint(); pad = ctx.field && ctx.field.padOf ? ctx.field.padOf(zone) : null; ready = true; t = 0; }
  }
  const at = (i, j) => (i < 0 || j < 0 || i >= n || j >= n ? 0 : open[j * MAX + i] === 1 ? 1 : 0);
  function paint() {
    const im = bg.createImageData(n, n), p = im.data, F = FLOOR[zone] || FLOOR[0];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const o = (j * n + i) * 4, near = at(i - 1, j) + at(i + 1, j) + at(i, j - 1) + at(i, j + 1); if (open[j * MAX + i] === 2) continue;
      const way = at(i, j) ? near > 0 : near > 2, k = way ? (near < 4 ? 0.8 : 0.96) + ((i * 7 + j * 13) % 5) * 0.015 : near ? 0.12 : 0.24; // 길, 길 가장자리, 막힌 곳. 길에 홀로 박힌 것은 지워요
      p[o] = F[0] * k; p[o + 1] = F[1] * k; p[o + 2] = F[2] * k; p[o + 3] = 255;
    }
    bg.clearRect(0, 0, MAX, MAX); bg.putImageData(im, 0, 0);
  }
  // ───────── 그 위의 점 ─────────
  function draw(d) {
    const B = BOX[zone % 3], k = W / B[2], X = (x) => (x - B[0]) * k, Y = (z) => (z - B[1]) * k, inside = (o) => o.x > B[0] && o.x < B[0] + B[2] && o.z > B[1] && o.z < B[1] + B[2];
    const spot = (o, r) => { if (!inside(o)) return; const x = X(o.x), y = Y(o.z); g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU); };
    const fill = (c, w = 1.6) => { g.lineWidth = w * u; g.strokeStyle = RIM; g.stroke(); g.fillStyle = c; g.fill(); };
    g.clearRect(0, 0, W, W); if (!ready) return; g.drawImage(base, 0, 0, n, n, 0, 0, W, W);
    if (pad && S.beaten > 0 && inside(pad)) { g.beginPath(); spot(pad, 3.2 * u); g.lineWidth = 3.4 * u; g.strokeStyle = RIM; g.stroke(); g.lineWidth = 1.7 * u; g.strokeStyle = '#7fdcff'; g.stroke(); }
    if (d.loot) { g.beginPath(); for (const l of d.loot) if (l.on) spot(l, 1.8 * u); fill('#ffd64a'); }
    if (d.foes) {
      g.beginPath(); for (const f of d.foes) if (f.alive && !f.boss && !f.rich && !f.big) spot(f, 1.7 * u); fill('#ff4632');
      g.beginPath(); for (const f of d.foes) if (f.alive && !f.boss && (f.rich || f.big)) spot(f, 3 * u); fill('#ff9d2e');
    }
    const b = d.boss, me = d.me;
    if (b && b.state !== 'done' && inside(b)) { // 붉은 해골. 싸우기 전에 서 있는 보스는 alive가 아직 false라서 state로 봐요
      const x = clamp(X(b.x), 5 * u, W - 5 * u), y = clamp(Y(b.z), 5 * u, W - 6 * u);
      g.beginPath(); g.moveTo(x + 4.4 * u, y); g.arc(x, y, 4.4 * u, 0, TAU); g.rect(x - 2.4 * u, y + 2.4 * u, 4.8 * u, 3.4 * u); fill('#ff3a26', 2);
      g.beginPath(); g.arc(x - 1.8 * u, y + 0.3 * u, 1.2 * u, 0, TAU); g.arc(x + 1.8 * u, y + 0.3 * u, 1.2 * u, 0, TAU); g.fillStyle = '#1c0805'; g.fill();
    }
    if (me) { // 보는 쪽으로 뾰족한 초록 세모
      const x = X(me.x), y = Y(me.z), to = (a, r, f) => g[f](x + Math.sin(a) * r * u, y + Math.cos(a) * r * u);
      g.beginPath(); to(me.yaw, 5.4, 'moveTo'); to(me.yaw + 2.45, 4.4, 'lineTo'); to(me.yaw + Math.PI, 1.6, 'lineTo'); to(me.yaw - 2.45, 4.4, 'lineTo'); g.closePath(); fill('#6bff72', 2);
    }
  }
  function step(r, hide) {
    tog(el, 'off', hide); if (hide || !ctx.world || !ctx.field) return;
    const d = ctx.field.dots; if (!d || !d.me) return;
    const z = zoneAt(d.me.z); ground(z < 0 ? land.realm * 3 : z);
    if ((t -= r) > 0) return; t = 1 / 6;
    if (kills !== S.masks) { kills = S.masks; put(num, `처치 ${fmtNum(kills)}`); setX(bar, (kills % TALLY) / TALLY); }
    if (sized || fit()) draw(d);
  }
  return { el, update(r, hide) { if (dead) return; try { step(r, hide); } catch (e) { dead = true; el.hidden = true; report(e, '미니맵'); } } };
}
