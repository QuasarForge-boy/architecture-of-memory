/* Static SVG output for the same drawing interface. */

import type { Pt, Sink, StrokeOpts, TextOpts } from './sink';
import { GRAPHITE, INK } from './sink';

const SERIF = "'Fraunces Variable', 'Fraunces', Georgia, serif";
const MONO = "'IBM Plex Mono', ui-monospace, Menlo, monospace";
const n = (v: number) => Math.round(v * 100) / 100;

export class SvgSink implements Sink {
  private body: string[] = [];

  poly(pts: Pt[], o: StrokeOpts = {}) {
    const d = pts.map((p, i) => `${i ? 'L' : 'M'}${n(p[0])} ${n(p[1])}`).join('');
    const dash = o.dash ? ` stroke-dasharray="${o.dash.join(' ')}"` : '';
    const a = o.alpha ?? 1;
    this.body.push(
      `<path d="${d}" fill="none" stroke="${o.ink ?? INK}" stroke-width="${o.w ?? 1}"${a < 1 ? ` opacity="${a}"` : ''}${dash}/>`,
    );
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
      const a = a0 + ((a1 - a0) * i) / steps;
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
    this.poly(pts, o);
  }
  text(s: string, x: number, y: number, o: TextOpts = {}) {
    const anchor = o.align === 'center' ? 'middle' : o.align === 'right' ? 'end' : 'start';
    const dy = o.baseline === 'middle' ? '0.34em' : o.baseline === 'top' ? '0.85em' : o.baseline === 'bottom' ? '-0.15em' : '0';
    const a = o.alpha ?? 1;
    const esc = s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    this.body.push(
      `<text x="${n(x)}" y="${n(y)}" dy="${dy}" font-family="${(o.font ?? 'mono') === 'mono' ? MONO : SERIF}" font-size="${o.size ?? 10}"` +
        `${o.italic ? ' font-style="italic"' : ''} font-weight="${o.weight ?? 400}" fill="${o.ink ?? GRAPHITE}"` +
        `${a < 1 ? ` opacity="${a}"` : ''} text-anchor="${anchor}"${o.track ? ` letter-spacing="${o.track}"` : ''}>${esc}</text>`,
    );
  }

  /** the drawing as a standalone <svg> */
  svg(width: number, height: number, attrs = '') {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n(width)} ${n(height)}" ${attrs}>${this.body.join('')}</svg>`;
  }
  /** the drawing as a <g>, for embedding */
  get group() {
    return `<g>${this.body.join('')}</g>`;
  }
}
