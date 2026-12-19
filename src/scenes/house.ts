/* 02 Plan for a House I Never Lived In. Eight rooms inside an envelope that
   never changes. Four generations of remembering slide the partitions: the
   rooms that mattered grow, the corridor narrows, and the furniture passes
   from ink into red pencil as it stops being certain. */

import { fit } from '../lib/canvas';
import { Draft, type Distort } from '../lib/draft';
import { onLayout } from '../lib/layout';
import { clamp, damp, easeInOutCubic, easeOutCubic, invLerp, lerp } from '../lib/motion';
import { hashStr, range, rng, type Rng } from '../lib/noise';
import { drawPiece, Sheet, type FurnitureKind, type Opening, type Piece } from '../lib/plan';
import { furnish, type Gap, type RoomType, type Side } from '../lib/roomgen';
import { GRAPHITE, VERMILION } from '../lib/sink';
import { track, type Env } from '../lib/track';

const GENERATIONS = ['As built', 'As I remember it', 'As I tell it', 'As it might have been'];
/** share of furniture that has stopped being certain, per generation */
const UNSURE = [0, 0.3, 0.55, 1];
const DOOR = 0.85;

type Four = [string, string, string, string];

interface Kind {
  type: RoomType;
  names: Four;
  story: Four;
  /** relative size in each generation */
  size: [number, number, number, number];
  /** how much its furniture swells per generation of retelling */
  swell: number;
  /** window length in metres, 0 for none */
  win: number;
  /** something that was never in the house, and the wall it appears on */
  invented?: { kind: FurnitureKind; w: number; d: number; side: Side; u: number; from: number };
  /** a door to somewhere that did not exist */
  garden?: boolean;
}

const KINDS: Record<string, Kind> = {
  kitchen: {
    type: 'kitchen',
    names: ['Kitchen', 'The warm room', 'Where everyone ended up', 'The room I mean when I say home'],
    story: [
      'Stove, sink, a table for six. The floor is quarry tile.',
      'It was the warm room. It is always winter outside it.',
      'Everyone ended up here. The table has grown to seat eight.',
      'The room I mean when I say home. It has a door to a garden.',
    ],
    size: [1, 1.15, 1.5, 1.6],
    swell: 0.9,
    win: 1.6,
    garden: true,
  },
  hallway: {
    type: 'hallway',
    names: ['Hallway', 'The passage', 'Narrower than it was', 'A corridor, mostly dark'],
    story: [
      'Coats on hooks, a telephone, the stairs to the cellar.',
      'The passage. It took longer to walk than it should have.',
      'Narrower than it was. Two people could not pass without touching.',
      'Mostly dark. A light switch that clicked the wrong way.',
    ],
    size: [1, 0.72, 0.52, 0.46],
    swell: 0.2,
    win: 0,
  },
  bedroom: {
    type: 'bedroom',
    names: ['Bedroom', 'My room', 'Larger than it was', 'The room I still draw'],
    story: [
      'Bed, wardrobe, a desk under the window.',
      'My room. It was the largest in the house, I am sure of it.',
      'Larger than it was. The window has moved to where the light was best.',
      'The room I still draw. The one I would build if I built anything.',
    ],
    size: [1, 1.3, 1.6, 1.5],
    swell: 1.3,
    win: 1.5,
  },
  bedroom2: {
    type: 'child',
    names: ['Bedroom', 'His room', 'Smaller, I think', 'A room I can no longer enter'],
    story: [
      'A smaller room, with the same window and a shared radiator.',
      'His room. We kept the door between us shut.',
      'Smaller, I think. I have not been in it since.',
      'A room I can no longer enter. Its door opens the wrong way now.',
    ],
    size: [1, 0.9, 0.6, 0.55],
    swell: 0.6,
    win: 1.2,
  },
  bathroom: {
    type: 'bathroom',
    names: ['Bathroom', 'The cold room', 'Yellow tiles, probably', 'A room I only remember in winter'],
    story: [
      'Bath, toilet, basin. A radiator that ticked.',
      'The cold room. You could see your breath in it.',
      'Yellow tiles, probably. A mirror with a corner missing.',
      'A room I only remember in winter. It is always February in it.',
    ],
    size: [1, 0.9, 0.72, 0.7],
    swell: 0.3,
    win: 0.7,
  },
  living: {
    type: 'living',
    names: ['Living room', 'The front room', 'The room with the piano', 'A room we never used'],
    story: [
      'Two armchairs, a sideboard, a window onto the street.',
      'The front room. We were allowed in on Sundays.',
      'The room with the piano. The piano was never in this house.',
      'A room we never used, and so it is perfect. Nothing in it has been moved.',
    ],
    size: [1, 1, 1.12, 1.4],
    swell: 0.7,
    win: 1.8,
    invented: { kind: 'piano', w: 1.5, d: 0.6, side: 0, u: 0.5, from: 2 },
  },
  cellar: {
    type: 'cellar',
    names: ['Cellar', 'The stairs that creaked', 'Where the jars were', 'Somewhere below the house'],
    story: [
      'Shelves of jars, a coal bunker, the stairs coming down.',
      'The stairs that creaked. The third one announced you.',
      'Where the jars were. I can still read the labels.',
      'Somewhere below the house. The plan does not show how deep.',
    ],
    size: [1, 1, 0.9, 1],
    swell: 0.4,
    win: 0,
  },
  attic: {
    type: 'attic',
    names: ['Attic', 'The room under the roof', 'Where the boxes were', 'A room that may not have existed'],
    story: [
      'A trunk, two boxes, a round window in the gable.',
      'The room under the roof. It rained on the tin.',
      'Where the boxes were. I do not know what was in them.',
      'A room that may not have existed. I have drawn it anyway.',
    ],
    size: [1, 1.1, 1, 1.3],
    swell: 0.8,
    win: 0.9,
  },
  study: {
    type: 'study',
    names: ['Study', 'The quiet room', 'The room with the books', 'A room I was not allowed in'],
    story: [
      'A desk, shelves to the ceiling, one chair.',
      'The quiet room. You were not to run in it.',
      'The room with the books. I have read none of them.',
      'A room I was not allowed in. It has become the largest room in the house.',
    ],
    size: [1, 0.9, 1, 1.5],
    swell: 0.8,
    win: 1.3,
  },
};

interface HRoom {
  kind: Kind;
  col: number;
  w0: number;
  h0: number;
  pieces: Piece[];
  /** where its doors sit along their walls, 0..1 */
  f: [number, number, number];
  /** something that was never in the house */
  inv?: { kind: FurnitureKind; w: number; d: number; side: Side; u: number; from: number };
}

interface House {
  seed: number;
  W: number;
  H: number;
  hall: number;
  cols: { rooms: HRoom[]; w: number[]; hs: number[][] }[];
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
  room: HRoom;
  n: number;
}

interface Lens extends Distort {
  cx: number;
  cy: number;
  k: number;
  r: number;
  t: number;
}

function shuffle<T>(r: Rng, list: T[]): T[] {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

const mm = (m: number) => String(Math.round(m * 1000)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

function wrap(text: string, max: number): string[] {
  const lines: string[] = [];
  let cur = '';
  for (const word of text.toUpperCase().split(' ')) {
    if (!cur) cur = word;
    else if (cur.length + 1 + word.length <= max) cur += ` ${word}`;
    else {
      lines.push(cur);
      cur = word;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

function makeHouse(seed: number): House {
  const r = rng(hashStr(`house ${seed}`));
  const W = range(r, 11.8, 13.4);
  const H = range(r, 8, 9.2);
  const nCols = r() < 0.5 ? 3 : 4;
  const pool = shuffle(r, ['kitchen', 'living', 'bedroom', 'bedroom2', 'bathroom', 'cellar', 'attic', 'study']);
  pool.length = nCols === 3 ? 6 : 7;
  const nLeft = nCols === 3 ? 3 : 2 + Math.floor(r() * 2);
  const nRight = nCols === 3 ? 3 : nLeft === 2 ? 2 + Math.floor(r() * 2) : 2;
  const groups = [pool.slice(0, nLeft), ['hallway'], pool.slice(nLeft, nLeft + nRight), pool.slice(nLeft + nRight)].filter((g) => g.length);
  const hall = 1;

  // generation 0: widths and heights from the seed, scaled to the envelope
  const baseW = groups.map((_, c) => (c === hall ? 1.9 : range(r, 3, 4.4)));
  const k = W / baseW.reduce((a, b) => a + b, 0);
  const cols = groups.map((g, c) => {
    const baseH = g.map(() => range(r, 2.7, 4.6));
    const kh = H / baseH.reduce((a, b) => a + b, 0);
    const rooms: HRoom[] = g.map((key) => ({
      kind: KINDS[key],
      col: c,
      w0: baseW[c] * k,
      h0: 0,
      pieces: [],
      f: [range(r, 0.3, 0.7), range(r, 0.3, 0.7), range(r, 0.3, 0.7)],
      inv: KINDS[key].invented ? { ...KINDS[key].invented!, u: 0 } : undefined,
    }));
    rooms.forEach((room) => {
      if (room.inv) room.inv.u = room.f[1] < 0.5 ? 0.8 : 0.2;
    });
    rooms.forEach((room, i) => (room.h0 = baseH[i] * kh));
    // each generation re-weights the column by the rooms it holds
    const w: number[] = [];
    const hs: number[][] = [];
    const tot0 = rooms.reduce((a, room) => a + room.h0, 0);
    for (let g4 = 0; g4 < 4; g4++) {
      const tot = rooms.reduce((a, room) => a + room.h0 * room.kind.size[g4], 0);
      w.push(baseW[c] * (tot / tot0));
      hs.push(rooms.map((room) => (H * room.h0 * room.kind.size[g4]) / tot));
    }
    return { rooms, w, hs };
  });
  const house: House = { seed, W, H, hall, cols };

  // furniture, placed for the house as built and kept clear of its doors
  let n = 0;
  for (const col of cols) {
    for (const room of col.rooms) {
      const rr = rng(hashStr(`room ${seed} ${n++}`));
      const doors: Gap[] = [];
      const wins: Gap[] = [];
      const { w0, h0 } = room;
      if (room.col > 0) doors.push({ side: 3, at: h0 * room.f[0], len: DOOR });
      if (room.col < cols.length - 1) doors.push({ side: 1, at: h0 * room.f[0], len: DOOR });
      if (room.kind === KINDS.hallway) doors.push({ side: 2, at: w0 * 0.2, len: 0.95 });
      else if (room !== col.rooms[col.rooms.length - 1]) doors.push({ side: 2, at: w0 * room.f[1], len: DOOR });
      const wl = Math.min(room.kind.win, w0 - 0.9);
      if (wl > 0.6 && room.col !== hall) wins.push({ side: 0, at: (w0 - wl) / 2, len: wl });
      const wl2 = Math.min(room.kind.win, h0 - 0.9);
      if (wl2 > 0.6 && (room.col === 0 || room.col === cols.length - 1)) wins.push({ side: room.col === 0 ? 3 : 1, at: (h0 - wl2) / 2, len: wl2 });
      if (room.inv) doors.push({ side: room.inv.side, at: room.inv.u * w0 - room.inv.w / 2, len: room.inv.w });
      if (room.kind === KINDS.hallway) doors.push({ side: 3, at: h0 * 0.52, len: 1 });
      room.pieces = furnish(room.kind.type, w0, h0, rr, doors, wins);
      if (room.kind === KINDS.hallway) room.pieces.push({ kind: 'stairs', w: 0.95, d: 1, side: 3, at: h0 * 0.52 });
    }
  }
  return house;
}

export function initHouse() {
  const section = document.getElementById('house');
  if (!section) return;
  const stage = section.querySelector<HTMLElement>('.stage')!;
  const canvas = section.querySelector<HTMLCanvasElement>('[data-house-canvas]')!;
  const stateEl = section.querySelector<HTMLElement>('[data-house-state]')!;
  const countEl = section.querySelector<HTMLElement>('[data-house-count]')!;
  const noteEl = section.querySelector<HTMLElement>('[data-house-note]')!;
  const rebuildBtn = section.querySelector<HTMLButtonElement>('[data-house-rebuild]')!;
  const nextBtn = section.querySelector<HTMLButtonElement>('[data-house-next]')!;
  const ctx = canvas.getContext('2d')!;

  let vw = 1;
  let vh = 1;
  let dpr = 1;
  let s = 40;
  let ox = 0;
  let oy = 0;
  let house = makeHouse(1);
  let draft = new Draft(30);
  let rects: Rect[] = [];
  let built = '';
  let g = 0;
  let step = 0;
  let t0 = -1;
  let hover = -1;
  let shown = '';
  const ptr = { x: -9999, y: -9999, inside: false };

  const lens: Lens = {
    X: 0,
    Y: 0,
    cx: -9999,
    cy: -9999,
    k: 0,
    r: 170,
    t: 0,
    apply(x: number, y: number) {
      const ox2 = Math.sin(y * 0.013 + this.t * 0.6) * 0.5;
      const oy2 = Math.cos(x * 0.011 + this.t * 0.5) * 0.5;
      const dx = x - this.cx;
      const dy = y - this.cy;
      const f = this.k * Math.exp(-(dx * dx + dy * dy) / (this.r * this.r));
      this.X = x + ox2 + dx * f * 0.16;
      this.Y = y + oy2 + dy * f * 0.16;
    },
  };

  function layout() {
    const r = stage.getBoundingClientRect();
    vw = r.width;
    vh = r.height;
    dpr = fit(canvas).dpr;
    const tall = vw / vh < 0.9;
    const left = tall ? 18 : Math.max(vw * 0.375, 360);
    const right = vw - (tall ? 18 : 40);
    const top = 56 + (tall ? 44 : 78);
    const bottom = tall ? vh * 0.5 : vh - 54 - 26;
    s = Math.min((right - left) / (house.W + 1.9), (bottom - top) / (house.H + 3.1));
    ox = left + (right - left - house.W * s) / 2 - 0.1 * s;
    oy = top + (bottom - top - (house.H + 3.1) * s) / 2 + 1.05 * s;
    built = '';
  }

  /** every room's rectangle at a point between two generations */
  function place(gg: number): Rect[] {
    const i = Math.min(3, Math.floor(gg));
    const j = Math.min(3, i + 1);
    const f = gg - i;
    const out: Rect[] = [];
    const tot = (k: number) => house.cols.reduce((a, col) => a + col.w[k], 0);
    const ti = tot(i);
    const tj = tot(j);
    let x = 0;
    let n = 0;
    for (const col of house.cols) {
      const w = house.W * lerp(col.w[i] / ti, col.w[j] / tj, f);
      let y = 0;
      col.rooms.forEach((room, row) => {
        const h = col.hs[i][row] + (col.hs[j][row] - col.hs[i][row]) * f;
        out.push({ x, y, w, h, room, n: n++ });
        y += h;
      });
      x += w;
    }
    return out;
  }

  function build(gg: number) {
    const key = `${gg.toFixed(3)}|${house.seed}|${hover}`;
    if (key === built) return;
    built = key;
    rects = place(gg);
    const i = Math.min(3, Math.floor(gg));
    const j = Math.min(3, i + 1);
    const f = gg - i;
    const gen = Math.round(gg);
    const d = new Draft(30);
    const sh = new Sheet(d, ox, oy, s);
    const wallSt = { t: [0, 0.5] as [number, number], thin: 1 };
    const te = 0.26;
    const ti = 0.15;
    const ext: [number, number] = [te / 2, te / 2];
    const { W, H } = house;
    const px = 1 / s;

    const colX = [0];
    house.cols.forEach((_, c) => {
      const q = rects.find((r) => r.room.col === c)!;
      colX.push(q.x + q.w);
    });

    // openings in the envelope
    const top: Opening[] = [];
    const bot: Opening[] = [];
    const left: Opening[] = [];
    const right: Opening[] = [];
    for (const q of rects) {
      const wl = Math.min(q.room.kind.win, q.w - 0.9);
      if (wl > 0.6 && q.room.kind !== KINDS.hallway) {
        if (q.y < 0.01) top.push({ at: q.x + (q.w - wl) / 2, len: wl, kind: 'window' });
        if (Math.abs(q.y + q.h - H) < 0.01) bot.push({ at: q.x + (q.w - wl) / 2, len: wl, kind: 'window' });
      }
      const wl2 = Math.min(q.room.kind.win, q.h - 0.9);
      if (wl2 > 0.6) {
        if (q.x < 0.01) left.push({ at: q.y + (q.h - wl2) / 2, len: wl2, kind: 'window' });
        if (Math.abs(q.x + q.w - W) < 0.01) right.push({ at: q.y + (q.h - wl2) / 2, len: wl2, kind: 'window' });
      }
    }
    const hallRect = rects.find((q) => q.room.kind === KINDS.hallway)!;
    bot.push({ at: hallRect.x + hallRect.w * 0.2, len: 0.95, kind: 'door', hinge: 0, swing: -1 });
    // the door to the garden that was never there
    const garden = gen === 3 ? rects.find((q) => q.room.kind.garden) : undefined;
    if (garden) {
      const op: Opening = { at: garden.y + garden.h * 0.5, len: 0.9, kind: 'door', hinge: 1, swing: -1, ink: VERMILION };
      if (garden.x < 0.01) left.push(op);
      else if (Math.abs(garden.x + garden.w - W) < 0.01) right.push(op);
      else if (Math.abs(garden.y + garden.h - H) < 0.01) bot.push({ ...op, at: garden.x + garden.w * 0.5, swing: -1 });
      else top.push({ ...op, at: garden.x + garden.w * 0.5, swing: 1 });
    }
    sh.wall(0, 0, W, 0, te, top, { ...wallSt, ext });
    sh.wall(0, H, W, H, te, bot, { ...wallSt, ext });
    sh.wall(0, 0, 0, H, te, left, wallSt);
    sh.wall(W, 0, W, H, te, right, wallSt);

    // partitions between columns
    const free = (list: Opening[], at: number, len: number): number | null =>
      list.some((o) => at < o.at + o.len + 0.2 && at + len + 0.2 > o.at) ? null : at;
    for (let c = 1; c < colX.length - 1; c++) {
      const ops: Opening[] = [];
      const put = (q: Rect, swing: 1 | -1) => {
        const len = Math.min(DOOR, q.h - 0.5);
        if (len < 0.6) return;
        const at = q.y + clamp(q.h * q.room.f[0], 0.25, q.h - 0.25 - len);
        const ok = free(ops, at, len) ?? free(ops, q.y + q.h - 0.25 - len - (at - q.y - 0.25), len);
        if (ok !== null) ops.push({ at: ok, len, kind: 'door', hinge: 0, swing });
      };
      if (c - 1 === house.hall || c === house.hall) {
        for (const q of rects) if (q.room.col === (c - 1 === house.hall ? c : c - 1)) put(q, c === house.hall ? 1 : -1);
      } else {
        for (const q of rects) {
          if (q.room.col !== c - 1) continue;
          const other = rects.filter((o) => o.room.col === c);
          let best = 0;
          let lo = 0;
          for (const o of other) {
            const l = Math.max(q.y, o.y);
            const h = Math.min(q.y + q.h, o.y + o.h);
            if (h - l > best) {
              best = h - l;
              lo = l;
            }
          }
          if (best < 1.15) continue;
          const len = Math.min(DOOR, best - 0.4);
          const at = lo + clamp(best * q.room.f[0], 0.2, best - 0.2 - len);
          const ok = free(ops, at, len);
          if (ok !== null) ops.push({ at: ok, len, kind: 'door', hinge: 0, swing: -1 });
        }
      }
      sh.wall(colX[c], 0, colX[c], H, ti, ops, wallSt);
    }
    // partitions within a column
    for (const col of house.cols) {
      const qs = rects.filter((q) => q.room.col === col.rooms[0].col);
      for (let row = 1; row < qs.length; row++) {
        const q = qs[row - 1];
        const len = Math.min(DOOR, q.w - 0.5);
        const at = q.x + clamp(q.w * q.room.f[1], 0.25, q.w - 0.25 - len);
        sh.wall(q.x, q.y + q.h, q.x + q.w, q.y + q.h, ti, [{ at, len, kind: 'door', hinge: 0, swing: row % 2 ? 1 : -1 }], wallSt);
      }
    }

    // furniture: slid along its wall, swollen by the telling, doubted by degrees
    for (const q of rects) {
      const room = q.room;
      const local = new Sheet(d, sh.X(q.x), sh.Y(q.y), s);
      const L0 = [room.w0, room.h0, room.w0, room.h0];
      const L = [q.w, q.h, q.w, q.h];
      const swell = 1 + room.kind.swell * 0.1 * gg;
      const depth = (side: Side) => (side === 0 || side === 2 ? q.h : q.w);
      room.pieces.forEach((p, k) => {
        const len = L[p.side];
        const pw = p.w * swell;
        const pd = p.d * swell;
        if (pw > len - 0.16 || pd > depth(p.side) * 0.62) return;
        const u = hashStr(`${house.seed}:${q.n}:${k}`) / 4294967296;
        const piece: Piece = { kind: p.kind, w: pw, d: pd, side: p.side, at: clamp(p.at * (len / L0[p.side]), 0.06, len - pw - 0.06), uncertain: u < UNSURE[gen] };
        drawPiece(local, q, piece, [0.4, 0.9]);
      });
      const inv = room.inv;
      if (inv && gen >= inv.from) {
        const len = L[inv.side];
        if (inv.w < len - 0.16) drawPiece(local, q, { kind: inv.kind, w: inv.w, d: inv.d, side: inv.side, at: clamp(inv.u * len - inv.w / 2, 0.06, len - inv.w - 0.06), uncertain: true }, [0.4, 0.9]);
      }

      // the name of the room, changing
      const cx = q.x + q.w / 2;
      const cy = q.y + q.h / 2;
      const wpx = q.w * s;
      const longest = Math.max(...room.kind.names[gen].toUpperCase().split(' ').map((w) => w.length));
      const size = clamp((wpx - 10) / (longest * 0.64) - 1.2, 4.4, 8.5);
      const track = size * 0.1;
      const max = Math.max(longest, Math.floor((wpx - 10) / (0.6 * size + track)));
      const lh = size * 1.32 * px;
      const ink = q.n === hover ? VERMILION : GRAPHITE;
      const label = (text: string, alpha: number) => {
        if (alpha <= 0.02) return;
        const lines = wrap(text, max);
        lines.forEach((line, k) => {
          sh.text(line, cx, cy - 7 * px + (k - (lines.length - 1) / 2) * lh, { size, ink, alpha, align: 'center', baseline: 'middle', track, t: [0.6, 1] });
        });
      };
      if (i === j || f < 0.02) label(room.kind.names[i], 1);
      else if (f > 0.98) label(room.kind.names[j], 1);
      else {
        label(room.kind.names[i], 1 - f);
        label(room.kind.names[j], f);
      }
      sh.text(`${(q.w * q.h).toFixed(1)} m²`, cx, cy - 7 * px + (wrap(room.kind.names[gen], max).length * lh) / 2 + 2 * px, {
        size: Math.min(8, size),
        ink: GRAPHITE,
        alpha: 0.72,
        align: 'center',
        baseline: 'middle',
        track: 0.6,
        t: [0.7, 1],
      });
    }

    // the drawing set around it
    for (let c = 0; c < house.cols.length; c++) sh.dim(colX[c], 0, colX[c + 1], 0, -0.6, mm(colX[c + 1] - colX[c]), { t: [0.15, 0.7], size: 9 });
    sh.dim(W, 0, W, H, -0.6, mm(H), { t: [0.15, 0.7], size: 9 });
    for (let c = 0; c < colX.length; c++) sh.bubble(colX[c], H + 0.78, 10 * px, 'ABCDEF'[c] ?? String(c + 1), colX[c], H + te / 2 + 2 * px, { t: [0.5, 1], size: 9 });
    sh.north(W - 0.3, H + 1.55, 0.27, { t: [0.3, 1] });
    sh.scaleBar(W - 4.35, H + 1.5, 1, 3, { t: [0.3, 1], label: '3 m' });

    draft = d;
  }

  function frame(p: number, env: Env) {
    const red = env.reduced;
    if (t0 < 0) t0 = env.time;
    const raw = p * 3;
    const i = Math.min(3, Math.floor(raw));
    const target = red ? step : i + easeInOutCubic(invLerp(0.42, 1, raw - i));
    g = red ? target : damp(g, target, 7, env.dt);
    if (Math.abs(g - target) < 0.0015) g = target;
    build(g);

    const gen = Math.round(g);
    const key = `${gen}`;
    if (key !== shown) {
      shown = key;
      stateEl.textContent = GENERATIONS[gen];
      countEl.textContent = `0${gen + 1} / 04`;
    }

    // which room is under the pointer
    const mx = (ptr.x - ox) / s;
    const my = (ptr.y - oy) / s;
    const hit = ptr.inside ? rects.findIndex((q) => mx >= q.x && mx <= q.x + q.w && my >= q.y && my <= q.y + q.h) : -1;
    if (hit !== hover) {
      hover = hit;
      if (hit >= 0) {
        const q = rects[hit];
        noteEl.textContent = `${q.room.kind.names[gen]} — ${(q.w * q.h).toFixed(1)} m². ${q.room.kind.story[gen]}`;
      }
      noteEl.classList.toggle('is-on', hit >= 0);
    }
    if (hit >= 0) {
      const nw = noteEl.offsetWidth;
      const nh = noteEl.offsetHeight;
      noteEl.style.transform = `translate3d(${clamp(ptr.x + 20, 12, vw - nw - 12).toFixed(1)}px, ${clamp(ptr.y + 20, 70, vh - nh - 70).toFixed(1)}px, 0)`;
    }

    lens.t = env.time;
    lens.cx = ptr.x;
    lens.cy = ptr.y;
    lens.k = damp(lens.k, red || !ptr.inside ? 0 : 0.5 + 0.12 * g, 5, env.dt);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, vw, vh);
    draft.render(ctx, red ? 1 : easeOutCubic(clamp((env.time - t0) / 2.6)), red ? null : lens, 1);
  }

  const move = (e: PointerEvent) => {
    const r = stage.getBoundingClientRect();
    ptr.x = e.clientX - r.left;
    ptr.y = e.clientY - r.top;
    ptr.inside = ptr.x >= 0 && ptr.x <= vw && ptr.y >= 0 && ptr.y <= vh;
  };
  stage.addEventListener('pointermove', move, { passive: true });
  stage.addEventListener('pointerdown', move, { passive: true });
  stage.addEventListener('pointerleave', () => {
    ptr.inside = false;
  });

  rebuildBtn.addEventListener('click', () => {
    house = makeHouse(house.seed + 1);
    t0 = -1;
    step = 0;
    layout();
  });
  nextBtn.addEventListener('click', () => {
    step = (step + 1) % 4;
  });

  onLayout(layout);
  layout();
  track(section.querySelector<HTMLElement>('.track')!, frame);
  if (import.meta.env.DEV) {
    (window as unknown as { __house?: () => unknown }).__house = () => ({
      W: house.W,
      H: house.H,
      s,
      ox,
      oy,
      vw,
      vh,
      cols: house.cols.map((c) => ({ w: c.w, hs: c.hs, rooms: c.rooms.map((r) => ({ k: r.kind.names[0], w0: r.w0, h0: r.h0, n: r.pieces.length })) })),
      rects: rects.map((q) => [q.x, q.y, q.w, q.h, q.room.kind.names[0]]),
    });
  }
}
