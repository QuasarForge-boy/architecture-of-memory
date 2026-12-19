/* A plotter for canvas: strokes draw on in sequence, pass through a
   distortion field, and are batched by style so a plan costs a handful of
   stroke() calls per frame. */

import { clamp, lerp } from './motion';
import type { Pt, Sink, StrokeOpts, TextOpts } from './sink';
import { GRAPHITE, INK } from './sink';

export interface Distort {
  /** maps a point in place; read X and Y afterwards */
  apply(x: number, y: number): void;
  X: number;
  Y: number;
}

interface Stroke {
  pts: number[];
  cum: number[];
  total: number;
  w: number;
  ink: string;
  alpha: number;
  t0: number;
  t1: number;
  dash: number[] | null;
}

interface Label {
  text: string;
  x: number;
  y: number;
  size: number;
  mono: boolean;
  italic: boolean;
  weight: number;
  ink: string;
  alpha: number;
  align: CanvasTextAlign;
  baseline: CanvasTextBaseline;
  t0: number;
  t1: number;
  track: number;
}

const SERIF = "'Fraunces Variable', 'Fraunces', Georgia, serif";
const MONO = "'IBM Plex Mono', ui-monospace, Menlo, monospace";

export class Draft implements Sink {
  private labels: Label[] = [];
  private buckets = new Map<string, Stroke[]>();
  /** long segments are split so the distortion field can bend them */
  maxSeg: number;

  constructor(maxSeg = 26) {
    this.maxSeg = maxSeg;
  }

  poly(pts: Pt[], o: StrokeOpts = {}) {
    if (pts.length < 2) return;
    const out: number[] = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i];
      const [bx, by] = pts[i + 1];
      const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / this.maxSeg));
      for (let k = 0; k < n; k++) out.push(lerp(ax, bx, k / n), lerp(ay, by, k / n));
    }
    const last = pts[pts.length - 1];
    out.push(last[0], last[1]);
    const cum: number[] = [0];
    for (let i = 2; i < out.length; i += 2) {
      cum.push(cum[cum.length - 1] + Math.hypot(out[i] - out[i - 2], out[i + 1] - out[i - 1]));
    }
    const w = o.w ?? 1;
    const ink = o.ink ?? INK;
    const alpha = o.alpha ?? 1;
    const [t0, t1] = o.t ?? [0, 1];
    const s: Stroke = { pts: out, cum, total: cum[cum.length - 1], w, ink, alpha, t0, t1, dash: o.dash ?? null };
    const key = `${ink}|${w}|${alpha}|${o.dash ? o.dash.join(',') : ''}`;
    const list = this.buckets.get(key);
    if (list) list.push(s);
    else this.buckets.set(key, [s]);
  }

  line(x0: number, y0: number, x1: number, y1: number, o?: StrokeOpts) {
    this.poly(
      [
        [x0, y0],
        [x1, y1],
      ],
      o,
    );
  }

  rect(x: number, y: number, w: number, h: number, o?: StrokeOpts) {
    this.poly(
      [
        [x, y],
        [x + w, y],
        [x + w, y + h],
        [x, y + h],
        [x, y],
      ],
      o,
    );
  }

  arc(cx: number, cy: number, r: number, a0: number, a1: number, o?: StrokeOpts) {
    const steps = Math.max(8, Math.ceil((Math.abs(a1 - a0) * r) / 5));
    const pts: Pt[] = [];
    for (let i = 0; i <= steps; i++) {
      const a = lerp(a0, a1, i / steps);
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
    this.poly(pts, o);
  }

  circle(cx: number, cy: number, r: number, o?: StrokeOpts) {
    this.arc(cx, cy, r, 0, Math.PI * 2, o);
  }

  text(s: string, x: number, y: number, o: TextOpts = {}) {
    this.labels.push({
      text: s,
      x,
      y,
      size: o.size ?? 10,
      mono: (o.font ?? 'mono') === 'mono',
      italic: o.italic ?? false,
      weight: o.weight ?? 400,
      ink: o.ink ?? GRAPHITE,
      alpha: o.alpha ?? 1,
      align: o.align ?? 'left',
      baseline: o.baseline ?? 'alphabetic',
      t0: o.t?.[0] ?? 0,
      t1: o.t?.[1] ?? 1,
      track: o.track ?? 0,
    });
  }

  /** progress 0..1; distort is optional; alpha multiplies everything */
  render(ctx: CanvasRenderingContext2D, progress: number, distort: Distort | null = null, alpha = 1) {
    if (alpha <= 0.002) return;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'butt';
    for (const list of this.buckets.values()) {
      const f = list[0];
      const a = f.alpha * alpha;
      if (a <= 0.002) continue;
      ctx.globalAlpha = a;
      ctx.strokeStyle = f.ink;
      ctx.lineWidth = f.w;
      ctx.setLineDash(f.dash ?? []);
      ctx.beginPath();
      for (const s of list) {
        const k = (progress - s.t0) / (s.t1 - s.t0);
        if (k <= 0) continue;
        const vis = k >= 1 ? s.total : s.total * k;
        const p = s.pts;
        if (distort) {
          distort.apply(p[0], p[1]);
          ctx.moveTo(distort.X, distort.Y);
        } else ctx.moveTo(p[0], p[1]);
        const n = s.cum.length;
        for (let i = 1; i < n; i++) {
          const x = p[i * 2];
          const y = p[i * 2 + 1];
          if (s.cum[i] <= vis) {
            if (distort) {
              distort.apply(x, y);
              ctx.lineTo(distort.X, distort.Y);
            } else ctx.lineTo(x, y);
          } else {
            const seg = s.cum[i] - s.cum[i - 1];
            const u = seg > 0 ? (vis - s.cum[i - 1]) / seg : 0;
            if (u > 0) {
              const px = lerp(p[i * 2 - 2], x, u);
              const py = lerp(p[i * 2 - 1], y, u);
              if (distort) {
                distort.apply(px, py);
                ctx.lineTo(distort.X, distort.Y);
              } else ctx.lineTo(px, py);
            }
            break;
          }
        }
      }
      ctx.stroke();
    }
    ctx.setLineDash([]);
    const spacing = 'letterSpacing' in ctx ? (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing : null;
    for (const l of this.labels) {
      const k = clamp((progress - l.t0) / (l.t1 - l.t0));
      if (k <= 0) continue;
      const a = l.alpha * k * alpha;
      if (a <= 0.002) continue;
      ctx.globalAlpha = a;
      ctx.fillStyle = l.ink;
      ctx.font = `${l.italic ? 'italic ' : ''}${l.weight} ${l.size}px ${l.mono ? MONO : SERIF}`;
      ctx.textAlign = l.align;
      ctx.textBaseline = l.baseline;
      if (spacing !== null) (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${l.track}px`;
      if (distort) {
        distort.apply(l.x, l.y);
        ctx.fillText(l.text, distort.X, distort.Y);
      } else ctx.fillText(l.text, l.x, l.y);
    }
    if (spacing !== null) (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = '0px';
    ctx.globalAlpha = 1;
  }
}
