/* 03 Window, 4:17 PM. One room, one window, one winter day. The sun enters at
   7:30 and leaves at 5:30; between them it draws the room from the far wall to
   the near one. The room is a box, the window a hole in it, the light a prism:
   everything here is a projection. */

import { fit } from '../lib/canvas';
import { onLayout } from '../lib/layout';
import { clamp, damp, lerp, smooth } from '../lib/motion';
import { hashStr, rng } from '../lib/noise';
import { track, type Env } from '../lib/track';

const SUNRISE = 7.5;
const SUNSET = 17.5;
/** the hour the work is named for */
const TITLE = 16.283;
const ROOM = { W: 4.6, H: 3.0, D: 5.6 };
const WIN = { x0: 1.2, x1: 3.4, y0: 0.95, y1: 2.45 };
/** glazing bar, and how deep the glass sits in the wall */
const BAR = 0.05;
const REVEAL = 0.24;
const CHAIR = { x: 2.6, z: 4.2, s: 0.45, seat: 0.45, back: 0.95 };

type P2 = [number, number];
type V3 = [number, number, number];

const MX = (WIN.x0 + WIN.x1) / 2;
const MY = (WIN.y0 + WIN.y1) / 2;
const PANES: [number, number, number, number][] = [
  [WIN.x0, WIN.y0, MX - BAR / 2, MY - BAR / 2],
  [MX + BAR / 2, WIN.y0, WIN.x1, MY - BAR / 2],
  [WIN.x0, MY + BAR / 2, MX - BAR / 2, WIN.y1],
  [MX + BAR / 2, MY + BAR / 2, WIN.x1, WIN.y1],
];

const cam = { ex: ROOM.W / 2, ey: 1.45, ez: -2.2, f: 700, cx: 0, cy: 0 };

function project(x: number, y: number, z: number): P2 {
  const d = z - cam.ez;
  return [cam.cx + (cam.f * (x - cam.ex)) / d, cam.cy - (cam.f * (y - cam.ey)) / d];
}

interface Sun {
  /** the direction the light travels */
  bx: number;
  by: number;
  bz: number;
  /** how much of the day's light there is, 0..1 */
  k: number;
  alt: number;
}

function sunAt(t: number): Sun {
  const fr = (t - SUNRISE) / (SUNSET - SUNRISE);
  const f = clamp(fr);
  const alt = ((34 * Math.PI) / 180) * Math.sin(Math.PI * f);
  const az = (lerp(26, -26, f) * Math.PI) / 180;
  const ca = Math.cos(alt);
  const edge = smooth(clamp(f / 0.05)) * smooth(clamp((1 - f) / 0.05));
  const k = fr > 0 && fr < 1 ? edge * (0.45 + 0.55 * clamp(Math.sin(alt) / 0.56)) : 0;
  return { bx: -ca * Math.sin(az), by: -Math.sin(alt), bz: -ca * Math.cos(az), k, alt };
}

function clipPoly(pts: P2[], inside: (p: P2) => boolean, cut: (a: P2, b: P2) => P2): P2[] {
  const out: P2[] = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const ia = inside(a);
    if (ia) out.push(a);
    if (ia !== inside(b)) out.push(cut(a, b));
  }
  return out;
}

/** Sutherland–Hodgman against an axis-aligned rectangle */
function clipRect(pts: P2[], x0: number, y0: number, x1: number, y1: number): P2[] {
  let p = pts;
  p = clipPoly(p, (q) => q[0] >= x0, (a, b) => [x0, a[1] + ((b[1] - a[1]) * (x0 - a[0])) / (b[0] - a[0])]);
  p = clipPoly(p, (q) => q[0] <= x1, (a, b) => [x1, a[1] + ((b[1] - a[1]) * (x1 - a[0])) / (b[0] - a[0])]);
  p = clipPoly(p, (q) => q[1] >= y0, (a, b) => [a[0] + ((b[0] - a[0]) * (y0 - a[1])) / (b[1] - a[1]), y0]);
  p = clipPoly(p, (q) => q[1] <= y1, (a, b) => [a[0] + ((b[0] - a[0]) * (y1 - a[1])) / (b[1] - a[1]), y1]);
  return p;
}

function hull(pts: P2[]): P2[] {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: P2, a: P2, b: P2) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: P2[] = [];
  for (const q of p) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop();
    lower.push(q);
  }
  const upper: P2[] = [];
  for (let i = p.length - 1; i >= 0; i--) {
    const q = p[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop();
    upper.push(q);
  }
  lower.pop();
  upper.pop();
  return lower.concat(upper);
}

/** where the light through each pane lands, as polygons on screen */
function lightPatches(s: Sun): P2[][] {
  const { W, H, D } = ROOM;
  const out: P2[][] = [];
  const add = (pts: P2[]) => {
    if (pts.length >= 3) out.push(pts);
  };
  for (const [xa, ya, xb, yb] of PANES) {
    const quad: V3[] = [
      [xa, ya, D],
      [xb, ya, D],
      [xb, yb, D],
      [xa, yb, D],
    ];
    const floor = quad.map((p) => {
      const u = p[1] / -s.by;
      return [p[0] + u * s.bx, p[2] + u * s.bz] as P2;
    });
    add(clipRect(floor, 0, 0, W, D).map((q) => project(q[0], 0, q[1])));
    if (Math.abs(s.bx) > 1e-4) {
      const wall = s.bx > 0 ? W : 0;
      const side = quad.map((p) => {
        const u = (wall - p[0]) / s.bx;
        return [p[1] + u * s.by, p[2] + u * s.bz] as P2;
      });
      add(clipRect(side, 0, 0, H, D).map((q) => project(wall, q[0], q[1])));
    }
  }
  return out;
}

/** is a point in the room inside the beam? back-project it onto the window */
function lit(s: Sun, x: number, y: number, z: number): boolean {
  const u = (ROOM.D - z) / -s.bz;
  if (u <= 0) return false;
  const wx = x - s.bx * u;
  const wy = y - s.by * u;
  return wx > WIN.x0 && wx < WIN.x1 && wy > WIN.y0 && wy < WIN.y1;
}

/* the sky through the glass, hour by hour: [hour, top, bottom] */
const SKY: [number, number[], number[]][] = [
  [5.0, [6, 9, 18], [14, 18, 30]],
  [6.6, [10, 14, 28], [30, 30, 46]],
  [7.5, [42, 58, 92], [217, 139, 95]],
  [8.6, [98, 128, 160], [214, 200, 190]],
  [10.5, [126, 156, 186], [214, 222, 224]],
  [12.5, [140, 168, 196], [222, 228, 226]],
  [15.0, [128, 152, 178], [226, 214, 196]],
  [16.3, [104, 124, 158], [232, 190, 150]],
  [17.5, [44, 52, 86], [214, 118, 76]],
  [18.4, [14, 18, 34], [40, 34, 48]],
  [21.0, [6, 9, 18], [12, 16, 28]],
];

function sky(t: number): [number[], number[]] {
  let i = 0;
  while (i < SKY.length - 2 && t > SKY[i + 1][0]) i++;
  const [h0, a0, b0] = SKY[i];
  const [h1, a1, b1] = SKY[i + 1];
  const f = clamp((t - h0) / (h1 - h0));
  const mix = (p: number[], q: number[]) => p.map((v, k) => Math.round(lerp(v, q[k], f)));
  return [mix(a0, a1), mix(b0, b1)];
}

const rgb = (c: number[], a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

/** the bare tree outside, in the glass's own coordinates (0..1, y up) */
const TREE: [number, number, number, number, number][] = (() => {
  const r = rng(hashStr('the tree outside the window'));
  const out: [number, number, number, number, number][] = [];
  const grow = (x: number, y: number, a: number, len: number, w: number, depth: number) => {
    const x2 = x + Math.cos(a) * len;
    const y2 = y + Math.sin(a) * len;
    out.push([x, y, x2, y2, w]);
    if (depth <= 0) return;
    grow(x2, y2, a + 0.3 + r() * 0.32, len * (0.66 + r() * 0.1), w * 0.72, depth - 1);
    grow(x2, y2, a - 0.28 - r() * 0.32, len * (0.62 + r() * 0.1), w * 0.72, depth - 1);
  };
  grow(0.24, 0, 1.42, 0.36, 0.03, 4);
  grow(0.7, 0, 1.72, 0.26, 0.02, 3);
  return out;
})();

/** the roofs beyond, as a horizon line across the glass */
const HORIZON: [number, number][] = (() => {
  const r = rng(hashStr('the roofs beyond'));
  const out: [number, number][] = [[0, 0]];
  for (let i = 0; i <= 14; i++) out.push([i / 14, 0.1 + r() * 0.09 + (i % 4 === 2 ? 0.05 : 0)]);
  out.push([1, 0]);
  return out;
})();

const CHAIR_EDGES: [V3, V3][] = (() => {
  const { x, z, s, seat, back } = CHAIR;
  const a = x - s / 2;
  const b = x + s / 2;
  const n = z - s / 2;
  const f = z + s / 2;
  const e: [V3, V3][] = [];
  for (const [lx, lz] of [
    [a, n],
    [b, n],
    [a, f],
    [b, f],
  ])
    e.push([
      [lx, 0, lz],
      [lx, seat, lz],
    ]);
  e.push(
    [
      [a, seat, n],
      [b, seat, n],
    ],
    [
      [b, seat, n],
      [b, seat, f],
    ],
    [
      [b, seat, f],
      [a, seat, f],
    ],
    [
      [a, seat, f],
      [a, seat, n],
    ],
    [
      [a, seat, n],
      [a, back, n],
    ],
    [
      [b, seat, n],
      [b, back, n],
    ],
    [
      [a, back, n],
      [b, back, n],
    ],
    [
      [a, (seat + back) / 2, n],
      [b, (seat + back) / 2, n],
    ],
  );
  return e;
})();

const MOTES = Array.from({ length: 110 }, (_, i) => {
  const r = rng(hashStr(`mote ${i}`));
  return { x: r() * ROOM.W, y: 0.1 + r() * 2.6, z: r() * ROOM.D, ph: r() * 6.283, sp: 0.25 + r() * 0.6, s: 0.5 + r() * 0.9 };
});

function clockText(t: number): string {
  const total = Math.round(t * 60);
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

export function initWindow() {
  const section = document.getElementById('window');
  if (!section) return;
  const stage = section.querySelector<HTMLElement>('.stage')!;
  const canvas = section.querySelector<HTMLCanvasElement>('[data-window-canvas]')!;
  const clockEl = section.querySelector<HTMLElement>('[data-window-clock]')!;
  const range = section.querySelector<HTMLInputElement>('[data-window-range]')!;
  const ctx = canvas.getContext('2d')!;

  let vw = 1;
  let vh = 1;
  let dpr = 1;
  let top = 0;
  let height = 1;
  let time = TITLE;
  let held = false;
  let t0 = -1;
  let shown = '';

  function layout() {
    const r = stage.getBoundingClientRect();
    vw = r.width;
    vh = r.height;
    dpr = fit(canvas).dpr;
    const s = section!.getBoundingClientRect();
    top = s.top + window.scrollY;
    height = s.height;
    const portrait = vw / vh < 0.9;
    cam.ez = portrait ? -1.2 : -2.2;
    cam.f = portrait ? (vw * 0.72 * (ROOM.D - cam.ez)) / ROOM.W : (vw * 1.04 * -cam.ez) / ROOM.W;
    cam.cx = vw * (portrait ? 0.5 : 0.5);
    cam.cy = vh * (portrait ? 0.54 : 0.47);
  }

  const path = (pts: P2[]) => {
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      if (i) ctx.lineTo(pts[i][0], pts[i][1]);
      else ctx.moveTo(pts[i][0], pts[i][1]);
    }
    ctx.closePath();
  };
  const fillPoly = (pts: P2[], style: string | CanvasGradient) => {
    path(pts);
    ctx.fillStyle = style;
    ctx.fill();
  };
  const line = (a: P2, b: P2) => {
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.stroke();
  };
  /** a fill whose edge is soft: the shape is drawn off-canvas and only its shadow lands */
  const soft = (pts: P2[], color: string, blur: number) => {
    const off = 30000;
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = blur * dpr;
    ctx.shadowOffsetX = off;
    ctx.fillStyle = '#000';
    path(pts.map(([x, y]) => [x - off / dpr, y] as P2));
    ctx.fill();
    ctx.restore();
  };

  function draw(s: Sun, intro: number, env: Env) {
    const { W, H, D } = ROOM;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#0b0907';
    ctx.fillRect(0, 0, vw, vh);

    const amb = 0.8 + 0.6 * s.k;
    const tone = (c: number[]) => rgb(c.map((v) => Math.round(v * amb)));

    // the room, as five planes
    fillPoly([project(0, 0, 0), project(W, 0, 0), project(W, 0, D), project(0, 0, D)], tone([27, 23, 18]));
    fillPoly([project(0, H, 0), project(W, H, 0), project(W, H, D), project(0, H, D)], tone([13, 11, 9]));
    fillPoly([project(0, 0, 0), project(0, 0, D), project(0, H, D), project(0, H, 0)], tone([20, 17, 13]));
    fillPoly([project(W, 0, 0), project(W, 0, D), project(W, H, D), project(W, H, 0)], tone([20, 17, 13]));
    fillPoly([project(0, 0, D), project(W, 0, D), project(W, H, D), project(0, H, D)], tone([23, 20, 15]));

    // floorboards run away from the eye
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(228,234,240,0.045)';
    for (let x = 0.28; x < W - 0.1; x += 0.28) line(project(x, 0, 0), project(x, 0, D));

    // skirting and the corners of the room
    ctx.strokeStyle = 'rgba(228,234,240,0.07)';
    line(project(0, 0.11, 0), project(0, 0.11, D));
    line(project(W, 0.11, 0), project(W, 0.11, D));
    line(project(0, 0.11, D), project(W, 0.11, D));
    ctx.strokeStyle = 'rgba(228,234,240,0.13)';
    line(project(0, 0, D), project(0, H, D));
    line(project(W, 0, D), project(W, H, D));
    line(project(0, 0, D), project(W, 0, D));
    line(project(0, H, D), project(W, H, D));
    line(project(0, 0, 0), project(0, 0, D));
    line(project(W, 0, 0), project(W, 0, D));
    line(project(0, H, 0), project(0, H, D));
    line(project(W, H, 0), project(W, H, D));

    // the window: an opening in the wall, a glass set back in it
    const zg = D + REVEAL;
    const outer: P2[] = [project(WIN.x0, WIN.y0, D), project(WIN.x1, WIN.y0, D), project(WIN.x1, WIN.y1, D), project(WIN.x0, WIN.y1, D)];
    const inner: P2[] = [project(WIN.x0, WIN.y0, zg), project(WIN.x1, WIN.y0, zg), project(WIN.x1, WIN.y1, zg), project(WIN.x0, WIN.y1, zg)];
    const [topC, botC] = sky(time);
    const glow = clamp(0.25 + s.k);
    fillPoly([outer[0], outer[1], inner[1], inner[0]], rgb(botC.map((v) => Math.round(v * 0.5 * glow))));
    fillPoly([outer[1], outer[2], inner[2], inner[1]], rgb(topC.map((v) => Math.round(v * 0.34 * glow))));
    fillPoly([outer[2], outer[3], inner[3], inner[2]], rgb(topC.map((v) => Math.round(v * 0.22 * glow))));
    fillPoly([outer[3], outer[0], inner[0], inner[3]], rgb(botC.map((v) => Math.round(v * 0.38 * glow))));

    const gx0 = inner[0][0];
    const gx1 = inner[1][0];
    const gy0 = inner[3][1];
    const gy1 = inner[0][1];
    const gw = gx1 - gx0;
    const gh = gy1 - gy0;
    const grad = ctx.createLinearGradient(0, gy0, 0, gy1);
    grad.addColorStop(0, rgb(topC));
    grad.addColorStop(1, rgb(botC));
    ctx.save();
    ctx.beginPath();
    ctx.rect(gx0, gy0, gw, gh);
    ctx.clip();
    ctx.fillStyle = grad;
    ctx.fillRect(gx0, gy0, gw, gh);
    // roofs
    ctx.fillStyle = rgb(botC.map((v) => Math.round(v * 0.24)));
    ctx.beginPath();
    HORIZON.forEach(([u, v], i) => {
      const x = gx0 + u * gw;
      const y = gy1 - v * gh * 2.1;
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    });
    ctx.closePath();
    ctx.fill();
    // the tree
    ctx.strokeStyle = rgb(topC.map((v) => Math.round(v * 0.16)));
    ctx.lineCap = 'round';
    for (const [x0, y0, x1, y1, w] of TREE) {
      ctx.lineWidth = Math.max(0.6, w * gw);
      line([gx0 + x0 * gw, gy1 - y0 * gh], [gx0 + x1 * gw, gy1 - y1 * gh]);
    }
    ctx.restore();
    ctx.lineCap = 'butt';

    // glazing bars
    ctx.fillStyle = '#0b0907';
    const bar = (xa: number, ya: number, xb: number, yb: number) =>
      fillPoly([project(xa, ya, zg), project(xb, ya, zg), project(xb, yb, zg), project(xa, yb, zg)], '#0b0907');
    bar(MX - BAR / 2, WIN.y0, MX + BAR / 2, WIN.y1);
    bar(WIN.x0, MY - BAR / 2, WIN.x1, MY + BAR / 2);
    ctx.strokeStyle = 'rgba(228,234,240,0.2)';
    ctx.lineWidth = 1;
    path(outer);
    ctx.stroke();

    // the light
    const patches = s.k > 0.01 ? lightPatches(s) : [];
    const warm = [247, 234, 210].map((v, i) => Math.round(lerp([236, 150, 92][i], v, clamp(s.alt / 0.42))));
    if (patches.length) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const pts of patches) soft(pts, rgb(warm, 0.42 * s.k), 16);
      for (const pts of patches) soft(pts, rgb(warm, 0.3 * s.k), 3);

      // the shaft of light in the air
      const all = patches.flat();
      const hullPts = hull([...outer, ...all]);
      const c = all.reduce((a, q) => [a[0] + q[0] / all.length, a[1] + q[1] / all.length] as P2, [0, 0]);
      const from = project(MX, MY, D);
      const shaft = ctx.createLinearGradient(from[0], from[1], c[0], c[1]);
      shaft.addColorStop(0, rgb(warm, 0.2 * s.k));
      shaft.addColorStop(1, rgb(warm, 0.035 * s.k));
      fillPoly(hullPts, shaft);

      // what the room throws back
      const bounce = ctx.createRadialGradient(c[0], c[1], 0, c[0], c[1], Math.max(vw, vh) * 0.42);
      bounce.addColorStop(0, rgb(warm, 0.1 * s.k));
      bounce.addColorStop(1, rgb(warm, 0));
      ctx.fillStyle = bounce;
      ctx.fillRect(0, 0, vw, vh);

      // dust, lit only where it drifts through the beam
      for (const m of MOTES) {
        const dx = Math.sin(env.time * 0.11 * m.sp + m.ph) * 0.22;
        const dy = Math.sin(env.time * 0.07 * m.sp + m.ph * 1.7) * 0.16;
        const x = m.x + dx;
        const y = m.y + dy;
        if (!lit(s, x, y, m.z)) continue;
        const p = project(x, y, m.z);
        const r = Math.min(3.6, (m.s * 1.5 * cam.f) / (m.z - cam.ez) / 60);
        ctx.fillStyle = rgb(warm, 0.42 * s.k);
        ctx.beginPath();
        ctx.arc(p[0], p[1], Math.max(0.5, r), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // the chair's shadow, which only exists where the light is
      ctx.save();
      ctx.beginPath();
      for (const pts of patches) {
        pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.closePath();
      }
      ctx.clip();
      ctx.strokeStyle = `rgba(12,10,8,${0.62 * s.k})`;
      ctx.lineWidth = 2.2;
      ctx.lineJoin = 'round';
      for (const [a, b] of CHAIR_EDGES) {
        ctx.beginPath();
        let open = false;
        for (let i = 0; i <= 10; i++) {
          const u = i / 10;
          const x = lerp(a[0], b[0], u);
          const y = lerp(a[1], b[1], u);
          const z = lerp(a[2], b[2], u);
          const t = y / -s.by;
          let px = x + t * s.bx;
          const pz = z + t * s.bz;
          if (pz < 0) break;
          let py = 0;
          if (px > W || px < 0) {
            const tw = ((px > W ? W : 0) - x) / s.bx;
            py = y + tw * s.by;
            px = px > W ? W : 0;
            if (py < 0 || pz + (tw - t) * s.bz < 0) continue;
            const q = project(px, py, z + tw * s.bz);
            if (open) ctx.lineTo(q[0], q[1]);
            else ctx.moveTo(q[0], q[1]);
            open = true;
            continue;
          }
          const q = project(px, py, pz);
          if (open) ctx.lineTo(q[0], q[1]);
          else ctx.moveTo(q[0], q[1]);
          open = true;
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    // the chair: a wire frame, brighter where the beam crosses it
    ctx.lineWidth = 1;
    ctx.lineJoin = 'round';
    for (const [a, b] of CHAIR_EDGES) {
      const A = project(a[0], a[1], a[2]);
      const B = project(b[0], b[1], b[2]);
      ctx.strokeStyle = 'rgba(228,234,240,0.2)';
      line(A, B);
      if (s.k <= 0.01) continue;
      ctx.strokeStyle = rgb(warm, 0.85 * s.k);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      let open = false;
      for (let i = 0; i <= 10; i++) {
        const u = i / 10;
        const x = lerp(a[0], b[0], u);
        const y = lerp(a[1], b[1], u);
        const z = lerp(a[2], b[2], u);
        if (!lit(s, x, y, z)) {
          open = false;
          continue;
        }
        const q = project(x, y, z);
        if (open) ctx.lineTo(q[0], q[1]);
        else ctx.moveTo(q[0], q[1]);
        open = true;
      }
      ctx.stroke();
      ctx.lineWidth = 1;
    }

    // the edges of the sheet
    const vig = ctx.createRadialGradient(vw / 2, vh * 0.5, Math.min(vw, vh) * 0.3, vw / 2, vh * 0.5, Math.max(vw, vh) * 0.78);
    vig.addColorStop(0, 'rgba(8,6,5,0)');
    vig.addColorStop(1, 'rgba(8,6,5,0.62)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, vw, vh);

    if (intro < 1) {
      ctx.fillStyle = `rgba(11,9,7,${1 - intro})`;
      ctx.fillRect(0, 0, vw, vh);
    }
  }

  function frame(p: number, env: Env) {
    const red = env.reduced;
    if (t0 < 0) t0 = env.time;
    // the visitor's hand on the ruler holds until the room is out of sight
    if (env.scroll + env.vh < top || env.scroll > top + height) held = false;
    const target = red ? TITLE : lerp(SUNRISE, SUNSET, p);
    if (!held) {
      time = red ? target : damp(time, target, 7, env.dt);
      if (Math.abs(time - target) < 0.002) time = target;
      range.value = time.toFixed(2);
    }
    const label = clockText(time);
    if (label !== shown) {
      shown = label;
      clockEl.textContent = label;
    }
    draw(sunAt(time), red ? 1 : clamp((env.time - t0) / 1.6), env);
  }

  range.addEventListener('input', () => {
    held = true;
    time = Number(range.value);
  });

  onLayout(layout);
  layout();
  track(section.querySelector<HTMLElement>('.track')!, frame);
}
