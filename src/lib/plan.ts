/* Architectural conventions, in metres, drawn through a Sink:
   poché walls with door and window openings, dimension strings, grid bubbles,
   north arrow, scale bar, and the plan symbols for furniture. */

import type { Sink, StrokeOpts, TextOpts } from './sink';
import { GRAPHITE, INK, VERMILION } from './sink';

export interface Opening {
  /** distance from the wall's start, metres */
  at: number;
  len: number;
  kind: 'door' | 'window';
  hinge?: 0 | 1;
  swing?: 1 | -1;
  ink?: string;
}

export interface Style {
  ink?: string;
  /** width of thin lines, px */
  thin?: number;
  t?: [number, number];
  dash?: number[];
  /** omit door leaves and swings */
  noDoor?: boolean;
  /** extend the wall past both ends, metres */
  ext?: [number, number];
}

export type Mark = StrokeOpts & { size?: number; track?: number };

const T = (st: Style, a: number, b: number): [number, number] => [st.t ? st.t[0] + (st.t[1] - st.t[0]) * a : 0, st.t ? st.t[0] + (st.t[1] - st.t[0]) * b : 1];

export class Sheet {
  constructor(
    public sink: Sink,
    public ox: number,
    public oy: number,
    /** px per metre */
    public s: number,
  ) {}

  X(x: number) {
    return this.ox + x * this.s;
  }
  Y(y: number) {
    return this.oy + y * this.s;
  }

  line(x0: number, y0: number, x1: number, y1: number, o?: StrokeOpts) {
    this.sink.line(this.X(x0), this.Y(y0), this.X(x1), this.Y(y1), o);
  }
  rect(x: number, y: number, w: number, h: number, o?: StrokeOpts) {
    this.sink.rect(this.X(x), this.Y(y), w * this.s, h * this.s, o);
  }
  arc(cx: number, cy: number, r: number, a0: number, a1: number, o?: StrokeOpts) {
    this.sink.arc(this.X(cx), this.Y(cy), r * this.s, a0, a1, o);
  }
  circle(cx: number, cy: number, r: number, o?: StrokeOpts) {
    this.arc(cx, cy, r, 0, Math.PI * 2, o);
  }
  text(s: string, x: number, y: number, o?: TextOpts) {
    this.sink.text(s, this.X(x), this.Y(y), o);
  }

  /** A wall on its centre line. Openings are cut out; doors get a leaf and a swing. */
  wall(x0: number, y0: number, x1: number, y1: number, thick: number, openings: Opening[] = [], st: Style = {}) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const L = Math.hypot(dx, dy);
    if (L < 0.02) return;
    const ux = dx / L;
    const uy = dy / L;
    const nx = -uy;
    const ny = ux;
    const ink = st.ink ?? INK;
    const thin = st.thin ?? 1;
    const wpx = Math.max(1.2, thick * this.s);
    const seg = (a: number, b: number, ta: number, tb: number) => {
      if (b - a < 0.01) return;
      this.line(x0 + ux * a, y0 + uy * a, x0 + ux * b, y0 + uy * b, { w: wpx, ink, t: T(st, ta, tb) });
    };
    const ops = [...openings].sort((a, b) => a.at - b.at);
    const span = Math.max(0.001, L);
    const tn = (v: number) => Math.min(1, Math.max(0, v / span));
    let s = -(st.ext?.[0] ?? 0);
    for (const op of ops) {
      const a = Math.max(0, op.at);
      const b = Math.min(L, op.at + op.len);
      if (b <= a) continue;
      seg(s, a, tn(s), tn(a));
      const ta = tn(a);
      const tb = tn(b);
      if (op.kind === 'window') {
        const o = thick * 0.2;
        const o2: StrokeOpts = { w: thin, ink, t: T(st, ta, tb) };
        this.line(x0 + ux * a + nx * o, y0 + uy * a + ny * o, x0 + ux * b + nx * o, y0 + uy * b + ny * o, o2);
        this.line(x0 + ux * a - nx * o, y0 + uy * a - ny * o, x0 + ux * b - nx * o, y0 + uy * b - ny * o, o2);
      } else if (!st.noDoor) {
        const hinge = op.hinge ?? 0;
        const swing = op.swing ?? 1;
        const hx = x0 + ux * (hinge ? b : a);
        const hy = y0 + uy * (hinge ? b : a);
        const dir = hinge ? -1 : 1;
        const len = b - a;
        const lx = hx + nx * swing * len;
        const ly = hy + ny * swing * len;
        const o2: StrokeOpts = { w: thin, ink: op.ink ?? ink, t: T(st, ta, Math.min(1, tb + 0.06)) };
        this.line(hx, hy, lx, ly, o2);
        const aLeaf = Math.atan2(ny * swing, nx * swing);
        let d = Math.atan2(uy * dir, ux * dir) - aLeaf;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        this.arc(hx, hy, len, aLeaf, aLeaf + d, { ...o2, dash: st.dash });
      }
      s = b;
    }
    seg(s, L + (st.ext?.[1] ?? 0), tn(s), 1);
  }

  /** A dimension string: line, extension lines, 45° ticks, centred figure. */
  dim(x0: number, y0: number, x1: number, y1: number, off: number, label: string, st: Style & { size?: number; track?: number } = {}) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const L = Math.hypot(dx, dy);
    if (L < 0.01) return;
    const ux = dx / L;
    const uy = dy / L;
    const nx = -uy;
    const ny = ux;
    const ink = st.ink ?? GRAPHITE;
    const o: StrokeOpts = { w: st.thin ?? 0.75, ink, t: T(st, 0, 0.7) };
    const over = 0.12;
    const px = this.s;
    // extension lines
    this.line(x0 + nx * off * 0.2, y0 + ny * off * 0.2, x0 + nx * (off + Math.sign(off) * over), y0 + ny * (off + Math.sign(off) * over), o);
    this.line(x1 + nx * off * 0.2, y1 + ny * off * 0.2, x1 + nx * (off + Math.sign(off) * over), y1 + ny * (off + Math.sign(off) * over), o);
    // the string itself
    const ax = x0 + nx * off - ux * over * 0.5;
    const ay = y0 + ny * off - uy * over * 0.5;
    const bx = x1 + nx * off + ux * over * 0.5;
    const by = y1 + ny * off + uy * over * 0.5;
    this.line(ax, ay, bx, by, o);
    // ticks
    const tk = 5 / px;
    const o2: StrokeOpts = { w: (st.thin ?? 0.75) * 1.6, ink, t: T(st, 0.5, 1) };
    for (const [cx, cy] of [
      [x0 + nx * off, y0 + ny * off],
      [x1 + nx * off, y1 + ny * off],
    ]) {
      this.line(cx - (ux + nx) * tk, cy - (uy + ny) * tk, cx + (ux + nx) * tk, cy + (uy + ny) * tk, o2);
    }
    if (label) {
      const up = off < 0 ? -1 : 1;
      this.text(label, (x0 + x1) / 2 + nx * (off + up * (6 / px)), (y0 + y1) / 2 + ny * (off + up * (6 / px)), {
        size: st.size ?? 9,
        ink,
        align: 'center',
        baseline: up < 0 ? 'bottom' : 'top',
        track: st.track ?? 0.6,
        t: T(st, 0.6, 1),
      });
    }
  }

  /** A grid bubble with a letter, and a leader to the point it marks. */
  bubble(x: number, y: number, r: number, letter: string, toX: number, toY: number, st: Style & { size?: number } = {}) {
    const ink = st.ink ?? GRAPHITE;
    const o: StrokeOpts = { w: st.thin ?? 0.75, ink, t: T(st, 0, 0.8) };
    this.circle(x, y, r, o);
    const a = Math.atan2(toY - y, toX - x);
    this.line(x + Math.cos(a) * r, y + Math.sin(a) * r, toX, toY, { ...o, dash: [6, 4] });
    this.text(letter, x, y, { size: st.size ?? 10, ink, align: 'center', baseline: 'middle', t: T(st, 0.6, 1) });
  }

  /** North arrow: a circle, an arrow, an N. */
  north(x: number, y: number, r: number, st: Style = {}) {
    const ink = st.ink ?? INK;
    const o: StrokeOpts = { w: st.thin ?? 0.75, ink, t: T(st, 0, 1) };
    this.circle(x, y, r, o);
    this.line(x, y + r * 0.8, x, y - r * 0.8, o);
    this.line(x, y - r * 0.8, x - r * 0.26, y - r * 0.36, o);
    this.line(x, y - r * 0.8, x + r * 0.26, y - r * 0.36, o);
    this.text('N', x + r * 1.45, y, { size: 9, ink, align: 'center', baseline: 'middle', t: T(st, 0.6, 1) });
  }

  /** Scale bar: alternating open and solid segments, each `seg` metres. */
  scaleBar(x: number, y: number, seg: number, count: number, st: Style & { label?: string } = {}) {
    const ink = st.ink ?? INK;
    const h = 0.09;
    const o: StrokeOpts = { w: st.thin ?? 0.75, ink, t: T(st, 0, 1) };
    for (let i = 0; i < count; i++) {
      this.rect(x + i * seg, y, seg, h, o);
      if (i % 2 === 0) {
        // hatch the solid segments
        const n = Math.max(2, Math.round((seg * this.s) / 4));
        for (let k = 0; k < n; k++) {
          const u = (k + 0.5) / n;
          this.line(x + i * seg + u * seg, y + h, x + i * seg + u * seg, y, { w: (st.thin ?? 0.75) * 1.5, ink, t: T(st, 0, 1) });
        }
      }
    }
    this.text('0', x, y - 0.1, { size: 9, ink: GRAPHITE, align: 'center', baseline: 'bottom', t: T(st, 0.6, 1) });
    this.text(st.label ?? `${count * seg} m`, x + count * seg, y - 0.1, { size: 9, ink: GRAPHITE, align: 'center', baseline: 'bottom', t: T(st, 0.6, 1) });
  }

  /** Diagonal hatch inside a rectangle. */
  hatch(x: number, y: number, w: number, h: number, step: number, st: Style = {}) {
    const o: StrokeOpts = { w: st.thin ?? 0.6, ink: st.ink ?? GRAPHITE, alpha: 0.6, t: T(st, 0, 1) };
    const px = step / this.s;
    for (let d = px; d < w + h; d += px) {
      const ax = x + Math.min(d, w);
      const ay = y + Math.max(0, d - w);
      const bx = x + Math.max(0, d - h);
      const by = y + Math.min(d, h);
      this.line(ax, ay, bx, by, o);
    }
  }
}

export interface FStyle {
  ink?: string;
  w?: number;
  dash?: number[];
  alpha?: number;
  t?: [number, number];
}

const fo = (st: FStyle, w = 0.8): StrokeOpts => ({ w: st.w ?? w, ink: st.ink ?? INK, dash: st.dash, alpha: st.alpha ?? 1, t: st.t });
const RED: FStyle = { ink: VERMILION, w: 0.9 };

/** Plan symbols. Each takes a rectangle in metres and a facing: the side the piece backs onto. */
export const furniture = {
  bed(sh: Sheet, x: number, y: number, w: number, h: number, st: FStyle = {}) {
    const o = fo(st);
    sh.rect(x, y, w, h, o);
    sh.rect(x + w * 0.12, y + h * 0.05, w * 0.76, h * 0.17, o);
    sh.line(x, y + h * 0.3, x + w, y + h * 0.3, o);
  },
  wardrobe(sh: Sheet, x: number, y: number, w: number, h: number, st: FStyle = {}) {
    const o = fo(st);
    sh.rect(x, y, w, h, o);
    sh.line(x, y, x + w, y + h, o);
    sh.line(x + w, y, x, y + h, o);
  },
  table(sh: Sheet, x: number, y: number, w: number, h: number, st: FStyle = {}) {
    const o = fo(st);
    sh.rect(x, y, w, h, o);
  },
  chair(sh: Sheet, x: number, y: number, w: number, h: number, st: FStyle = {}) {
    const o = fo(st);
    sh.rect(x, y, w, h, o);
    sh.line(x, y + h * 0.2, x + w, y + h * 0.2, o);
  },
  sofa(sh: Sheet, x: number, y: number, w: number, h: number, st: FStyle = {}) {
    const o = fo(st);
    const back = Math.min(w, h) * 0.24;
    sh.rect(x, y, w, h, o);
    if (w >= h) {
      sh.line(x, y + back, x + w, y + back, o);
      sh.line(x + back * 0.7, y + back, x + back * 0.7, y + h, o);
      sh.line(x + w - back * 0.7, y + back, x + w - back * 0.7, y + h, o);
    } else {
      sh.line(x + back, y, x + back, y + h, o);
      sh.line(x + back, y + back * 0.7, x + w, y + back * 0.7, o);
      sh.line(x + back, y + h - back * 0.7, x + w, y + h - back * 0.7, o);
    }
  },
  stove(sh: Sheet, x: number, y: number, w: number, h: number, st: FStyle = {}) {
    const o = fo(st);
    sh.rect(x, y, w, h, o);
    const r = Math.min(w, h) * 0.17;
    for (const [u, v] of [
      [0.28, 0.3],
      [0.72, 0.3],
      [0.28, 0.7],
      [0.72, 0.7],
    ])
      sh.circle(x + w * u, y + h * v, r, o);
  },
  sink(sh: Sheet, x: number, y: number, w: number, h: number, st: FStyle = {}) {
    const o = fo(st);
    sh.rect(x, y, w, h, o);
    sh.rect(x + w * 0.14, y + h * 0.18, w * 0.72, h * 0.64, o);
    sh.circle(x + w * 0.5, y + h * 0.5, Math.min(w, h) * 0.07, o);
  },
  tub(sh: Sheet, x: number, y: number, w: number, h: number, st: FStyle = {}) {
    const o = fo(st);
    sh.rect(x, y, w, h, o);
    const inset = Math.min(w, h) * 0.12;
    sh.rect(x + inset, y + inset, w - inset * 2, h - inset * 2, o);
    sh.circle(x + w * 0.5, y + h * 0.5, Math.min(w, h) * 0.06, o);
  },
  toilet(sh: Sheet, x: number, y: number, w: number, h: number, st: FStyle = {}) {
    const o = fo(st);
    sh.rect(x, y, w, h * 0.3, o);
    sh.circle(x + w / 2, y + h * 0.66, Math.min(w, h * 0.7) * 0.46, o);
  },
  shelf(sh: Sheet, x: number, y: number, w: number, h: number, st: FStyle = {}) {
    const o = fo(st);
    sh.rect(x, y, w, h, o);
    const n = Math.max(2, Math.round(Math.max(w, h) / 0.42));
    for (let i = 1; i < n; i++) {
      if (w >= h) sh.line(x + (w * i) / n, y, x + (w * i) / n, y + h, o);
      else sh.line(x, y + (h * i) / n, x + w, y + (h * i) / n, o);
    }
  },
  desk(sh: Sheet, x: number, y: number, w: number, h: number, st: FStyle = {}) {
    const o = fo(st);
    sh.rect(x, y, w, h, o);
  },
  plant(sh: Sheet, x: number, y: number, w: number, h: number, st: FStyle = {}) {
    const o = fo(st);
    const r = Math.min(w, h) / 2;
    sh.circle(x + w / 2, y + h / 2, r, o);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      sh.line(x + w / 2, y + h / 2, x + w / 2 + Math.cos(a) * r, y + h / 2 + Math.sin(a) * r, o);
    }
  },
  rug(sh: Sheet, x: number, y: number, w: number, h: number, st: FStyle = {}) {
    const o = fo(st, 0.6);
    sh.rect(x, y, w, h, o);
    sh.rect(x + 0.12, y + 0.12, w - 0.24, h - 0.24, { ...o, dash: [3, 3] });
  },
  box(sh: Sheet, x: number, y: number, w: number, h: number, st: FStyle = {}) {
    const o = fo(st);
    sh.rect(x, y, w, h, o);
    sh.line(x, y, x + w, y + h, o);
    sh.line(x + w, y, x, y + h, o);
  },
  trunk(sh: Sheet, x: number, y: number, w: number, h: number, st: FStyle = {}) {
    const o = fo(st);
    sh.rect(x, y, w, h, o);
    sh.line(x + w * 0.25, y, x + w * 0.25, y + h, o);
    sh.line(x + w * 0.75, y, x + w * 0.75, y + h, o);
  },
  radiator(sh: Sheet, x: number, y: number, w: number, h: number, st: FStyle = {}) {
    const o = fo(st, 0.6);
    sh.rect(x, y, w, h, o);
    const n = Math.max(3, Math.round(Math.max(w, h) / 0.1));
    for (let i = 1; i < n; i++) {
      if (w >= h) sh.line(x + (w * i) / n, y, x + (w * i) / n, y + h, o);
      else sh.line(x, y + (h * i) / n, x + w, y + (h * i) / n, o);
    }
  },
  stairs(sh: Sheet, x: number, y: number, w: number, h: number, st: FStyle = {}) {
    const o = fo(st);
    sh.rect(x, y, w, h, o);
    const n = Math.max(3, Math.round(Math.max(w, h) / 0.28));
    for (let i = 1; i < n; i++) {
      if (w >= h) sh.line(x + (w * i) / n, y, x + (w * i) / n, y + h, o);
      else sh.line(x, y + (h * i) / n, x + w, y + (h * i) / n, o);
    }
  },
  piano(sh: Sheet, x: number, y: number, w: number, h: number, st: FStyle = {}) {
    const o = fo(st);
    sh.rect(x, y, w, h, o);
    sh.rect(x + w * 0.06, y + h * 0.62, w * 0.88, h * 0.3, o);
    const n = Math.max(6, Math.round(w / 0.07));
    for (let i = 1; i < n; i++) sh.line(x + w * 0.06 + (w * 0.88 * i) / n, y + h * 0.62, x + w * 0.06 + (w * 0.88 * i) / n, y + h * 0.92, o);
  },
  crib(sh: Sheet, x: number, y: number, w: number, h: number, st: FStyle = {}) {
    const o = fo(st);
    sh.rect(x, y, w, h, o);
    sh.rect(x + 0.07, y + 0.07, w - 0.14, h - 0.14, o);
  },
  hooks(sh: Sheet, x: number, y: number, w: number, h: number, st: FStyle = {}) {
    const o = fo(st);
    sh.line(x, y + h / 2, x + w, y + h / 2, o);
    const n = Math.max(3, Math.round(Math.max(w, h) / 0.3));
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n;
      if (w >= h) sh.line(x + w * u, y + h / 2, x + w * u, y + h, o);
      else sh.line(x + w / 2, y + h * u, x + w, y + h * u, o);
    }
  },
};

export type FurnitureKind = keyof typeof furniture;

/** A furniture piece placed against a wall. side: 0 top, 1 right, 2 bottom, 3 left. */
export interface Piece {
  kind: FurnitureKind;
  /** size along the wall and depth from it, metres */
  w: number;
  d: number;
  side: 0 | 1 | 2 | 3;
  /** offset along the wall from its start, metres */
  at: number;
  /** which face of the piece is its front, for drawing a chair pulled up to it */
  face?: 1 | -1;
  uncertain?: boolean;
}

export function drawPiece(sh: Sheet, room: { w: number; h: number }, p: Piece, t?: [number, number]) {
  const st: FStyle = p.uncertain ? { ...RED, dash: [4, 3], t } : { t };
  // local frame: u along the wall, v out from the wall
  const horiz = p.side === 0 || p.side === 2;
  const W = horiz ? p.w : p.d;
  const H = horiz ? p.d : p.w;
  const x = p.side === 1 ? room.w - p.d : p.side === 3 ? 0 : p.at;
  const y = p.side === 2 ? room.h - p.d : p.side === 0 ? 0 : p.at;
  furniture[p.kind](sh, x, y, W, H, st);
}

export { INK, GRAPHITE, VERMILION };
