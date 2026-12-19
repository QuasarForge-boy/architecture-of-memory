/* 07 The Long Room. Ten doors in a line, in one-point perspective: the
   corridor you are standing in, then ten frames, each with a year on its
   lintel, then a white room with no door. Walking is scrolling — the camera
   follows the scroll, and nothing else moves it. */

import { INSCRIPTIONS } from '../data/rooms';
import { fit } from '../lib/canvas';
import { onLayout } from '../lib/layout';
import { clamp, damp, invLerp, lerp } from '../lib/motion';
import { env, track, type Env } from '../lib/track';

/** the corridor, in metres: x across, y up, z away from you */
const HALF = 3.2;
const CEIL = 5.2;
const EYE = 1.6;
const DADO = 1.05;
/** a door: an opening, two jambs, and a deep lintel that carries the year */
const OPEN = 1.1;
const HEAD = 3.7;
const JAMB = 0.25;
const BAND = 1.0;
const THICK = 0.25;
/** metres between doors, and how deep the white room is */
const GAP = 9;
const N = INSCRIPTIONS.length;
const END = GAP * (N + 1);
const DEPTH = 9;
/** the walk: from standing before the first door to the threshold of the white room */
const Z0 = 1;
const Z1 = END - 6;
const NEAR = 0.4;
/** lettering, in metres */
const YEAR = 0.44;
const LINE = 0.14;
const LEAD = 0.17;
/** the inscription is measured at this size, then scaled to its door */
const MEASURE = 100;
const MAXW = ((2 * (OPEN + JAMB) - 0.34) / LINE) * MEASURE;

const BG = '#0f2a4a';
const FRAME = '23, 57, 95';
const SHADE = '10, 29, 53';
const WHITE = '#f8f5ee';
const CHALK = '228, 234, 240';
const RED = '211, 55, 27';
const INK = '23, 21, 15';

const CORNERS: [number, number][] = [
  [-HALF, 0],
  [HALF, 0],
  [-HALF, CEIL],
  [HALF, CEIL],
];
/** the floor's cross lines, by distance: [from, to, alpha] */
const RULING: [number, number, number][] = [
  [0, 14, 0.17],
  [14, 45, 0.11],
  [45, 400, 0.06],
];

const rgba = (c: string, a: number) => `rgba(${c}, ${a.toFixed(3)})`;

/** an inscription, broken to the width of a lintel */
function wrap(text: string, g: CanvasRenderingContext2D): string[] {
  g.font = `italic 300 ${MEASURE}px "Fraunces Variable", Georgia, serif`;
  const out: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && g.measureText(next).width > MAXW) {
      out.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) out.push(line);
  return out;
}

export function initLongRoom() {
  const section = document.getElementById('long-room');
  if (!section) return;
  const canvas = section.querySelector<HTMLCanvasElement>('[data-long-canvas]')!;
  const stage = section.querySelector<HTMLElement>('.stage')!;
  const intro = section.querySelector<HTMLElement>('.long__intro')!;
  const count = section.querySelector<HTMLElement>('[data-long-count]')!;
  const g = canvas.getContext('2d')!;

  let lines = INSCRIPTIONS.map((d) => wrap(d.text, g));

  // the doors as text: for anyone the drawing cannot reach, and for the still version
  const list = document.createElement('ol');
  list.className = 'long__list';
  list.setAttribute('aria-label', 'The ten doors, in the order you walk through them');
  list.innerHTML = INSCRIPTIONS.map((d) => `<li><b>${d.year}</b><span>${d.text}</span></li>`).join('');
  section.appendChild(list);

  let vw = 1;
  let vh = 1;
  let dpr = 1;
  let f = 1;
  let cx = 0;
  let cy = 0;
  let z = Z0;
  let shown = 0;
  let lastIntro = '';
  const ptr = { x: 0, y: 0, tx: 0, ty: 0 };

  function layout() {
    const r = stage.getBoundingClientRect();
    vw = r.width || 1;
    vh = r.height || 1;
    dpr = fit(canvas).dpr;
    lines = INSCRIPTIONS.map((d) => wrap(d.text, g));
    const tall = vw < 760;
    f = Math.min(vh * 1.08, vw * 2.07);
    cx = vw * (tall ? 0.5 : 0.56);
    cy = vh * (tall ? 0.5 : 0.52);
  }

  function draw(cam: number, still: boolean) {
    const ox = cx + (still ? 0 : ptr.x * 26);
    const oy = cy + (still ? 0 : ptr.y * 14) + Math.sin(cam * 0.9) * 2;
    const X = (x: number, d: number) => ox + (f * x) / d;
    const Y = (y: number, d: number) => oy - (f * (y - EYE)) / d;
    const far = END - cam;

    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = BG;
    g.fillRect(0, 0, vw, vh);

    // the light that comes down the corridor
    const glow = g.createRadialGradient(ox, oy, 0, ox, oy, f * 1.2);
    glow.addColorStop(0, rgba(CHALK, 0.3));
    glow.addColorStop(0.3, rgba(CHALK, 0.09));
    glow.addColorStop(1, rgba(CHALK, 0));
    g.fillStyle = glow;
    g.fillRect(0, 0, vw, vh);

    // the white room: an opening, and a room behind it
    const wb = far + DEPTH;
    g.fillStyle = WHITE;
    g.fillRect(X(-HALF, far), Y(CEIL, far), X(HALF, far) - X(-HALF, far), Y(0, far) - Y(CEIL, far));
    g.strokeStyle = rgba(INK, 0.16);
    g.lineWidth = 1;
    g.beginPath();
    g.rect(X(-HALF, wb), Y(CEIL, wb), X(HALF, wb) - X(-HALF, wb), Y(0, wb) - Y(CEIL, wb));
    for (const [x, y] of CORNERS) {
      g.moveTo(X(x, far), Y(y, far));
      g.lineTo(X(x, wb), Y(y, wb));
    }
    g.stroke();

    // the corridor: four corners, a dado, and a floor ruled in metres
    g.strokeStyle = rgba(CHALK, 0.34);
    g.beginPath();
    for (const [x, y] of CORNERS) {
      g.moveTo(X(x, NEAR), Y(y, NEAR));
      g.lineTo(X(x, far), Y(y, far));
    }
    g.stroke();

    g.strokeStyle = rgba(CHALK, 0.15);
    g.beginPath();
    for (const x of [-HALF, HALF]) {
      g.moveTo(X(x, NEAR), Y(DADO, NEAR));
      g.lineTo(X(x, far), Y(DADO, far));
    }
    g.stroke();

    g.strokeStyle = rgba(CHALK, 0.12);
    g.beginPath();
    for (let x = -HALF + 0.8; x < HALF - 0.01; x += 0.8) {
      g.moveTo(X(x, NEAR), Y(0, NEAR));
      g.lineTo(X(x, far), Y(0, far));
    }
    g.stroke();

    for (const [a, b, alpha] of RULING) {
      g.strokeStyle = rgba(CHALK, alpha);
      g.beginPath();
      for (let m = Math.max(1, Math.ceil(cam + a)); m < Math.min(END, cam + b); m++) {
        const d = m - cam;
        g.moveTo(X(-HALF, d), Y(0, d));
        g.lineTo(X(HALF, d), Y(0, d));
      }
      g.stroke();
    }

    // the doors, far to near
    const door = clamp(Math.floor(cam / GAP) + 1, 1, N) - 1;
    for (let i = N - 1; i >= 0; i--) {
      const d = GAP * (i + 1) - cam;
      if (d > NEAR) portal(i, d, i === door);
    }

    const vg = g.createRadialGradient(vw / 2, vh / 2, Math.min(vw, vh) * 0.34, vw / 2, vh / 2, Math.max(vw, vh) * 0.8);
    vg.addColorStop(0, 'rgba(6, 16, 30, 0)');
    vg.addColorStop(1, 'rgba(6, 16, 30, 0.5)');
    g.fillStyle = vg;
    g.fillRect(0, 0, vw, vh);

    function portal(i: number, d: number, now: boolean) {
      const k = clamp(1.12 - d / 92, 0.22, 1);
      const o = OPEN + JAMB;
      const top = HEAD + BAND;
      const b = d + THICK;

      // the reveals: the inside of the jambs, and the underside of the lintel
      g.fillStyle = rgba(SHADE, 0.92 * k);
      g.beginPath();
      g.moveTo(X(-OPEN, d), Y(0, d));
      g.lineTo(X(-OPEN, d), Y(HEAD, d));
      g.lineTo(X(-OPEN, b), Y(HEAD, b));
      g.lineTo(X(-OPEN, b), Y(0, b));
      g.closePath();
      g.moveTo(X(OPEN, d), Y(0, d));
      g.lineTo(X(OPEN, d), Y(HEAD, d));
      g.lineTo(X(OPEN, b), Y(HEAD, b));
      g.lineTo(X(OPEN, b), Y(0, b));
      g.closePath();
      g.moveTo(X(-OPEN, d), Y(HEAD, d));
      g.lineTo(X(OPEN, d), Y(HEAD, d));
      g.lineTo(X(OPEN, b), Y(HEAD, b));
      g.lineTo(X(-OPEN, b), Y(HEAD, b));
      g.closePath();
      g.fill();

      // the face of the frame
      g.fillStyle = rgba(FRAME, k);
      g.beginPath();
      g.rect(X(-o, d), Y(top, d), X(o, d) - X(-o, d), Y(0, d) - Y(top, d));
      g.rect(X(-OPEN, d), Y(HEAD, d), X(OPEN, d) - X(-OPEN, d), Y(0, d) - Y(HEAD, d));
      g.fill('evenodd');
      g.strokeStyle = rgba(CHALK, 0.7 * k);
      g.lineWidth = 1;
      g.stroke();

      // the threshold, in the one red pencil
      g.strokeStyle = rgba(RED, (now ? 1 : 0.45) * k);
      g.lineWidth = now ? 2 : 1.2;
      g.beginPath();
      g.moveTo(X(-OPEN, d), Y(0, d));
      g.lineTo(X(OPEN, d), Y(0, d));
      g.stroke();

      // the year, and the line under it
      g.textAlign = 'center';
      g.textBaseline = 'alphabetic';
      g.fillStyle = rgba(CHALK, k);
      g.font = `500 ${((f * YEAR) / d).toFixed(2)}px "IBM Plex Mono", ui-monospace, monospace`;
      g.fillText(String(INSCRIPTIONS[i].year), ox, Y(top - 0.4, d));
      g.fillStyle = rgba(CHALK, 0.84 * k);
      g.font = `italic 300 ${((f * LINE) / d).toFixed(2)}px "Fraunces Variable", Georgia, serif`;
      const ls = lines[i];
      const base = HEAD + 0.2 - (ls.length - 2) * 0.085;
      for (let j = 0; j < ls.length; j++) g.fillText(ls[j], ox, Y(base + (ls.length - 1 - j) * LEAD, d));
    }
  }

  const frame = (p: number, e: Env) => {
    const red = e.reduced;
    ptr.x = red ? 0 : damp(ptr.x, ptr.tx, 3, e.dt);
    ptr.y = red ? 0 : damp(ptr.y, ptr.ty, 3, e.dt);
    z = red ? Z0 : damp(z, lerp(Z0, Z1, p), 9, e.dt);
    draw(z, red);

    const door = clamp(Math.floor(z / GAP) + 1, 1, N);
    if (door !== shown) {
      shown = door;
      count.innerHTML = `Door <b>${String(door).padStart(2, '0')}</b> / ${N}`;
    }

    const k = red ? 1 : 1 - invLerp(0.012, 0.075, p);
    const t = `${k.toFixed(3)}|${(-16 * (1 - k)).toFixed(1)}`;
    if (t !== lastIntro) {
      lastIntro = t;
      intro.style.opacity = k.toFixed(3);
      intro.style.transform = `translate3d(0, ${(-16 * (1 - k)).toFixed(1)}px, 0)`;
      intro.style.pointerEvents = k < 0.05 ? 'none' : '';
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
  frame(0, env);
  track(section.querySelector<HTMLElement>('.track')!, frame);
}
