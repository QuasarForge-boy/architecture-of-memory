/* The renderer-agnostic drawing interface. A plan is described once and
   can be drawn to a canvas (with draw-on and distortion) or to static SVG. */

export type Pt = [number, number];

export interface StrokeOpts {
  /** line width in px */
  w?: number;
  ink?: string;
  alpha?: number;
  /** draw-on window, 0..1 of the scene's progress */
  t?: [number, number];
  dash?: number[];
}

export interface TextOpts {
  size?: number;
  font?: 'mono' | 'serif';
  italic?: boolean;
  weight?: number;
  ink?: string;
  alpha?: number;
  align?: 'left' | 'center' | 'right';
  baseline?: 'alphabetic' | 'middle' | 'top' | 'bottom';
  t?: [number, number];
  /** letter spacing in px */
  track?: number;
}

export interface Sink {
  line(x0: number, y0: number, x1: number, y1: number, o?: StrokeOpts): void;
  poly(pts: Pt[], o?: StrokeOpts): void;
  rect(x: number, y: number, w: number, h: number, o?: StrokeOpts): void;
  arc(cx: number, cy: number, r: number, a0: number, a1: number, o?: StrokeOpts): void;
  text(s: string, x: number, y: number, o?: TextOpts): void;
}

export const INK = '#17150f';
export const GRAPHITE = '#7a756b';
export const VERMILION = '#d3371b';
export const PAPER = '#ece6da';
export const CHALK = '#e4eaf0';
