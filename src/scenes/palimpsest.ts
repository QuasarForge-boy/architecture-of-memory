/* 05 Palimpsest. Five sheets of tracing paper, one bedroom, thirty-nine years.
   Each sheet is laid over the last, so the room you see is all of them at once. */

import { onLayout } from '../lib/layout';
import { clamp, damp, easeOutCubic, invLerp, smooth } from '../lib/motion';
import { drawPiece, furniture, Sheet, type FStyle, type Opening, type Piece } from '../lib/plan';
import { GRAPHITE, INK, VERMILION } from '../lib/sink';
import { SvgSink } from '../lib/svgsink';
import { env, track, type Env } from '../lib/track';

const VW = 700;
const VH = 520;
/** px per metre */
const S = 80;
/** the room is centred on every sheet, so its walls fan out as the room grows */
const CX = 322;
const CY = 244;
/** wall thickness, metres: the survey, and the pencil sketches of it */
const T = 0.12;
const TO = 0.07;

const INK2 = '#3d3a31';
const SOFT = '#5a554a';

type Side = 0 | 1 | 2 | 3;

interface Free {
  kind: keyof typeof furniture;
  x: number;
  y: number;
  w: number;
  h: number;
  uncertain?: boolean;
}
interface Ghost {
  side: Side;
  at: number;
  len: number;
  ink?: string;
}
interface Note {
  /** sheet px, down the right margin */
  y: number;
  /** what it points at, room metres */
  to: [number, number];
  lines: string[];
}

interface Layer {
  year: string;
  note: string;
  /** the same, short enough for a tab */
  tab: string;
  ink: string;
  w: number;
  h: number;
  windows: { side: Side; at: number; len: number }[];
  door: { side: Side; at: number; len: number };
  pieces: Piece[];
  free: Free[];
  ghosts: Ghost[];
  notes: Note[];
  /** dimension strings, north arrow, scale bar */
  survey?: boolean;
  /** walls as two lines instead of poché: solid, or dashed where nobody is sure */
  sketch?: 'solid' | 'dashed';
}

const LAYERS: Layer[] = [
  {
    year: '1987',
    note: 'as built',
    tab: 'as built',
    ink: INK,
    w: 4.2,
    h: 3.4,
    windows: [{ side: 0, at: 1.05, len: 1.2 }],
    door: { side: 3, at: 2.05, len: 0.8 },
    pieces: [
      { kind: 'bed', side: 0, at: 2.55, w: 1.4, d: 2.0 },
      { kind: 'wardrobe', side: 2, at: 2.4, w: 1.6, d: 0.6 },
      { kind: 'radiator', side: 0, at: 1.15, w: 1.0, d: 0.14 },
    ],
    free: [{ kind: 'rug', x: 0.95, y: 1.5, w: 1.7, h: 1.1 }],
    ghosts: [],
    notes: [],
    survey: true,
  },
  {
    year: '1994',
    note: 'as told',
    tab: 'as told',
    ink: INK2,
    w: 4.36,
    h: 3.54,
    windows: [{ side: 0, at: 1.85, len: 1.6 }],
    door: { side: 3, at: 2.1, len: 0.8 },
    pieces: [
      { kind: 'bed', side: 0, at: 0.35, w: 1.5, d: 2.0 },
      { kind: 'desk', side: 0, at: 2.0, w: 1.2, d: 0.55 },
      { kind: 'wardrobe', side: 2, at: 2.4, w: 1.6, d: 0.6, uncertain: true },
    ],
    free: [{ kind: 'chair', x: 2.4, y: 0.72, w: 0.42, h: 0.42 }],
    ghosts: [{ side: 0, at: 1.05, len: 1.2, ink: GRAPHITE }],
    notes: [{ y: 150, to: [3.45, 0], lines: ['my mother says', 'it was here'] }],
    sketch: 'solid',
  },
  {
    year: '2003',
    note: 'as remembered',
    tab: 'as remembered',
    ink: SOFT,
    w: 4.56,
    h: 3.7,
    windows: [{ side: 1, at: 1.0, len: 1.4 }],
    door: { side: 3, at: 2.2, len: 0.8 },
    pieces: [
      { kind: 'bed', side: 0, at: 0.4, w: 1.5, d: 2.0 },
      { kind: 'shelf', side: 2, at: 0.5, w: 1.8, d: 0.35 },
    ],
    free: [
      { kind: 'rug', x: 1.9, y: 1.7, w: 1.6, h: 1.1 },
      { kind: 'plant', x: 3.7, y: 2.75, w: 0.5, h: 0.5 },
    ],
    ghosts: [{ side: 0, at: 1.85, len: 1.6 }],
    notes: [{ y: 200, to: [4.56, 1.7], lines: ['by then it had moved', 'to the east wall'] }],
    sketch: 'solid',
  },
  {
    year: '2015',
    note: 'as told to my daughter',
    tab: 'as retold',
    ink: GRAPHITE,
    w: 4.78,
    h: 3.88,
    windows: [{ side: 1, at: 0.9, len: 1.5 }],
    door: { side: 3, at: 2.3, len: 0.8 },
    pieces: [
      { kind: 'bed', side: 0, at: 0.5, w: 1.6, d: 2.05 },
      { kind: 'wardrobe', side: 2, at: 2.6, w: 1.6, d: 0.6, uncertain: true },
    ],
    free: [{ kind: 'chair', x: 3.4, y: 1.5, w: 0.45, h: 0.45 }],
    ghosts: [{ side: 0, at: 1.85, len: 1.6 }],
    notes: [{ y: 250, to: [4.78, 1.65], lines: ['I told her', 'there were two'] }],
    sketch: 'solid',
  },
  {
    year: '2026',
    note: 'as it may never have been',
    tab: 'as it never was',
    ink: VERMILION,
    w: 5.0,
    h: 4.06,
    windows: [
      { side: 0, at: 1.85, len: 1.6 },
      { side: 1, at: 0.9, len: 1.5 },
      { side: 2, at: 2.6, len: 1.2 },
    ],
    door: { side: 3, at: 2.4, len: 0.8 },
    pieces: [{ kind: 'bed', side: 0, at: 0.6, w: 1.6, d: 2.1, uncertain: true }],
    free: [{ kind: 'chair', x: 3.4, y: 1.6, w: 0.45, h: 0.45, uncertain: true }],
    ghosts: [],
    notes: [{ y: 300, to: [3.8, 4.06], lines: ['was there a', 'second window?'] }],
    sketch: 'dashed',
  },
];

/** room metres → sheet px */
const P = (L: Layer, x: number, y: number): [number, number] => [CX + (x - L.w / 2) * S, CY + (y - L.h / 2) * S];

/** A wall drawn as two lines instead of poché: the pencil version of a room. */
function sketchWall(sh: Sheet, x0: number, y0: number, x1: number, y1: number, t: number, ops: Opening[], ink: string, dash?: number[]) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const L = Math.hypot(dx, dy);
  const ux = dx / L;
  const uy = dy / L;
  const nx = -uy;
  const ny = ux;
  const face = (a: number, b: number, s: number) => {
    if (b - a < 0.01) return;
    const o = (t / 2) * s;
    sh.line(x0 + ux * a + nx * o, y0 + uy * a + ny * o, x0 + ux * b + nx * o, y0 + uy * b + ny * o, { w: 1, ink, dash });
  };
  let s = -t / 2;
  for (const op of [...ops].sort((a, b) => a.at - b.at)) {
    const a = Math.max(0, op.at);
    const b = Math.min(L, op.at + op.len);
    face(s, a, 1);
    face(s, a, -1);
    if (op.kind === 'window') {
      for (const k of [0.2, -0.2]) {
        sh.line(x0 + ux * a + nx * t * k, y0 + uy * a + ny * t * k, x0 + ux * b + nx * t * k, y0 + uy * b + ny * t * k, { w: 0.9, ink });
      }
      for (const e of [a, b]) {
        sh.line(x0 + ux * e + nx * (t / 2), y0 + uy * e + ny * (t / 2), x0 + ux * e - nx * (t / 2), y0 + uy * e - ny * (t / 2), { w: 0.9, ink });
      }
    } else {
      const sw = op.swing ?? 1;
      const hx = x0 + ux * a;
      const hy = y0 + uy * a;
      sh.line(hx, hy, hx + nx * sw * (b - a), hy + ny * sw * (b - a), { w: 0.9, ink });
      const aLeaf = Math.atan2(ny * sw, nx * sw);
      let d = Math.atan2(uy, ux) - aLeaf;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      sh.arc(hx, hy, b - a, aLeaf, aLeaf + d, { w: 0.9, ink, dash });
    }
    s = b;
  }
  face(s, L + t / 2, 1);
  face(s, L + t / 2, -1);
}

function draw(L: Layer): string {
  const sink = new SvgSink();
  const sh = new Sheet(sink, CX - (L.w * S) / 2, CY - (L.h * S) / 2, S);
  const px = new Sheet(sink, 0, 0, 1);
  const room = { w: L.w, h: L.h };
  const ink = L.ink;

  const ops = (side: Side): Opening[] => {
    const list: Opening[] = L.windows.filter((w) => w.side === side).map((w) => ({ at: w.at, len: w.len, kind: 'window' as const }));
    if (L.door.side === side) {
      list.push({ at: L.door.at, len: L.door.len, kind: 'door', hinge: 0, swing: side === 0 || side === 1 ? 1 : -1 });
    }
    return list;
  };
  const seg: Record<Side, [number, number, number, number]> = {
    0: [0, 0, L.w, 0],
    1: [L.w, 0, L.w, L.h],
    2: [0, L.h, L.w, L.h],
    3: [0, 0, 0, L.h],
  };
  for (const side of [0, 1, 2, 3] as Side[]) {
    const [x0, y0, x1, y1] = seg[side];
    if (L.sketch) sketchWall(sh, x0, y0, x1, y1, TO, ops(side), ink, L.sketch === 'dashed' ? [5, 3] : undefined);
    else sh.wall(x0, y0, x1, y1, T, ops(side), { ink, ext: [T / 2, T / 2] });
  }

  // where a window used to be, or was said to be
  const wt = L.sketch ? TO : T;
  for (const g of L.ghosts) {
    const gi = g.ink ?? VERMILION;
    const box: [number, number, number, number] =
      g.side === 0
        ? [g.at, -wt / 2, g.len, wt]
        : g.side === 2
          ? [g.at, L.h - wt / 2, g.len, wt]
          : g.side === 3
            ? [-wt / 2, g.at, wt, g.len]
            : [L.w - wt / 2, g.at, wt, g.len];
    const [x, y, w, h] = box;
    const o = { w: 1, ink: gi, dash: [4, 3] };
    sh.rect(x, y, w, h, o);
    if (g.side === 0 || g.side === 2) sh.line(x, y + h / 2, x + w, y + h / 2, { ...o, w: 0.8 });
    else sh.line(x + w / 2, y, x + w / 2, y + h, { ...o, w: 0.8 });
  }

  for (const p of L.pieces) drawPiece(sh, room, p);
  const put = furniture as unknown as Record<string, (sh: Sheet, x: number, y: number, w: number, h: number, st?: FStyle) => void>;
  for (const f of L.free) {
    put[f.kind](sh, f.x, f.y, f.w, f.h, f.uncertain ? { ink: VERMILION, w: 0.9, dash: [4, 3] } : {});
  }

  if (L.survey) {
    sh.dim(0, 0, L.w, 0, -0.44, L.w.toFixed(2), { ink: GRAPHITE });
    sh.dim(0, 0, 0, L.h, 0.52, '', { ink: GRAPHITE });
    sh.text(L.h.toFixed(2), -0.6, L.h / 2, { size: 9, ink: GRAPHITE, align: 'right', baseline: 'middle', track: 0.6 });
    sh.dim(1.05, 0, 2.25, 0, -0.8, '1.20', { ink: GRAPHITE });
    sh.north(2.75, L.h + 0.62, 0.24, { ink });
    sh.scaleBar(0, L.h + 0.62, 1, 2, { ink });
  }

  // margin notes, each with a leader to the thing it doubts
  for (const n of L.notes) {
    const [tx, ty] = P(L, n.to[0], n.to[1]);
    const o = { w: 0.7, ink: VERMILION };
    px.line(539, n.y - 3.5, tx, ty, { ...o, dash: [3, 3] });
    px.circle(tx, ty, 1.8, o);
    n.lines.forEach((line, k) => px.text(line, 545, n.y + k * 13, { size: 10.5, font: 'serif', italic: true, ink: VERMILION }));
  }

  // registration crosses in the corners of the sheet
  const reg = { w: 0.6, ink: GRAPHITE, alpha: 0.55 };
  for (const [x, y] of [
    [20, 20],
    [VW - 20, 20],
    [20, VH - 20],
    [VW - 20, VH - 20],
  ]) {
    px.line(x - 7, y, x + 7, y, reg);
    px.line(x, y - 7, x, y + 7, reg);
  }

  return sink.svg(VW, VH, 'aria-hidden="true"');
}

/** when each sheet is laid down, as progress through the room */
const START = [0, 0.06, 0.26, 0.46, 0.66];
const SPAN = 0.16;
/** how each sheet sits once it is down: registration is never perfect */
const REST = [
  { x: 0, y: 0, r: 0 },
  { x: 3, y: -2, r: 0.35 },
  { x: -4, y: 2, r: -0.5 },
  { x: 2, y: 1.5, r: 0.2 },
  { x: -3, y: -2, r: 0.55 },
];
/** where each sheet comes from, in viewBox units */
const FROM = [
  { x: 0, y: 0, r: 0 },
  { x: 70, y: 10, r: 2.6 },
  { x: -12, y: -80, r: -2 },
  { x: -84, y: 8, r: 1.4 },
  { x: 10, y: 84, r: -2.4 },
];
/** the stack never quite stops shifting */
const DRIFT = [
  { x: 0, y: 0 },
  { x: -2, y: 1 },
  { x: 2, y: -1.5 },
  { x: -3, y: 1 },
  { x: 3, y: -1 },
];
/** the top sheet moves most when the stack is looked at from the side */
const DEPTH = [1.5, 3.5, 6, 8.5, 11];

export function initPalimpsest() {
  const stack = document.querySelector<HTMLElement>('[data-pal-stack]');
  const years = document.querySelector<HTMLElement>('[data-pal-years]');
  const section = document.getElementById('palimpsest');
  if (!stack || !years || !section) return;
  stack.setAttribute('role', 'img');

  const N = LAYERS.length;
  let solo = -1;
  let current = 0;
  let unit = 1;
  let lastP = 0;
  const ptr = { x: 0, y: 0, tx: 0, ty: 0 };
  const written: string[] = [];

  const toggle = (i: number) => {
    solo = solo === i ? -1 : i;
    paint();
    frame(lastP, env);
  };

  const sheets = LAYERS.map((L, i) => {
    const el = document.createElement('div');
    el.className = 'pal__sheet';
    el.style.setProperty('--i', String(i));
    el.style.setProperty('--sw', L.ink);
    el.innerHTML = `${draw(L)}<span class="pal__tab" aria-hidden="true"><b>${L.year}</b><i>${L.tab}</i></span>`;
    el.querySelector<HTMLElement>('.pal__tab')!.addEventListener('click', () => toggle(i));
    stack.appendChild(el);
    return el;
  });

  years.innerHTML = LAYERS.map(
    (L) =>
      `<li><button type="button" aria-pressed="false"><i class="pal__sw${L.sketch === 'dashed' ? ' is-dashed' : ''}" style="--sw:${L.ink}"></i>` +
      `<span class="pal__y">${L.year}</span><span class="pal__n">${L.note}</span></button></li>`,
  ).join('');
  const buttons = Array.from(years.querySelectorAll<HTMLButtonElement>('button'));
  buttons.forEach((b, i) => b.addEventListener('click', () => toggle(i)));

  function paint() {
    stack!.classList.toggle('has-solo', solo >= 0);
    sheets.forEach((el, i) => el.classList.toggle('is-solo', i === solo));
    buttons.forEach((b, i) => {
      b.setAttribute('aria-pressed', String(i === solo));
      b.parentElement!.classList.toggle('is-current', i === current);
    });
  }

  const layout = () => {
    unit = stack.clientWidth / VW || 1;
  };

  const frame = (p: number, e: Env) => {
    lastP = p;
    const red = e.reduced;
    ptr.x = red ? 0 : damp(ptr.x, ptr.tx, 3.5, e.dt);
    ptr.y = red ? 0 : damp(ptr.y, ptr.ty, 3.5, e.dt);
    const settle = red ? 1 : smooth(invLerp(0.8, 1, p));
    let active = 0;
    for (let i = 0; i < N; i++) {
      const scrolled = i === 0 || red ? 1 : easeOutCubic(invLerp(START[i], START[i] + SPAN, p));
      if (scrolled > 0.5) active = i;
      const a = i === solo ? 1 : scrolled;
      const k = 1 - a;
      const x = (REST[i].x + FROM[i].x * k + DRIFT[i].x * settle) * unit + ptr.x * DEPTH[i];
      const y = (REST[i].y + FROM[i].y * k + DRIFT[i].y * settle) * unit + ptr.y * DEPTH[i];
      const t = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) rotate(${(REST[i].r + FROM[i].r * k).toFixed(3)}deg)`;
      if (written[i] !== t) {
        written[i] = t;
        sheets[i].style.transform = t;
      }
      const o = a.toFixed(3);
      if (sheets[i].style.opacity !== o) sheets[i].style.opacity = o;
    }
    if (active !== current) {
      current = active;
      solo = -1;
      paint();
    }
  };

  window.addEventListener(
    'pointermove',
    (ev) => {
      ptr.tx = clamp((ev.clientX / window.innerWidth) * 2 - 1, -1, 1);
      ptr.ty = clamp((ev.clientY / window.innerHeight) * 2 - 1, -1, 1);
    },
    { passive: true },
  );

  onLayout(layout);
  layout();
  paint();
  frame(0, env);
  track(section.querySelector<HTMLElement>('.track')!, frame);
}
