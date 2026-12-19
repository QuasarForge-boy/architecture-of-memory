/* A room, from a sentence. The generator reads a phrase the way a memory
   reads a room: it recognises a type, guesses a size, puts the furniture
   against the walls it can remember, and marks one piece as uncertain. */

import { hashStr, range, rng, type Rng } from './noise';
import { drawPiece, Sheet, type FurnitureKind, type Opening, type Piece, type Style } from './plan';

export type Side = 0 | 1 | 2 | 3;
export type RoomType = 'kitchen' | 'bedroom' | 'attic' | 'hallway' | 'cellar' | 'bathroom' | 'living' | 'study' | 'child' | 'stair' | 'room';

export interface RoomPlan {
  type: RoomType;
  label: string;
  /** metres */
  w: number;
  h: number;
  door: { side: Side; at: number; len: number; hinge: 0 | 1 };
  windows: { side: Side; at: number; len: number }[];
  pieces: Piece[];
}

const TYPES: { type: RoomType; label: string; words: string[] }[] = [
  { type: 'bathroom', label: 'Bathroom', words: ['bathroom', 'bath', '浴室', '洗手间', '厕所', 'toilet', 'washroom'] },
  { type: 'kitchen', label: 'Kitchen', words: ['kitchen', '厨房', '灶', 'cook', 'pantry', '灶台'] },
  { type: 'attic', label: 'Attic', words: ['attic', '阁楼', 'loft', 'roof'] },
  { type: 'cellar', label: 'Cellar', words: ['cellar', 'basement', '地下室', '地窖'] },
  { type: 'hallway', label: 'Hallway', words: ['hallway', 'hall', 'corridor', '走廊', '玄关', 'passage', 'landing', 'corridor'] },
  { type: 'stair', label: 'Stairwell', words: ['stair', '楼梯'] },
  { type: 'study', label: 'Study', words: ['study', 'office', '书房', '工作室', 'library', 'workshop', 'sewing', '书桌'] },
  { type: 'child', label: 'A child’s room', words: ['brother', 'sister', 'child', 'kid', 'nursery', '兄弟', '姐妹', '哥哥', '弟弟', '姐姐', '妹妹', '儿童', '童年', 'shared', 'my room', 'our room'] },
  { type: 'bedroom', label: 'Bedroom', words: ['bedroom', '卧室', '睡房', '寝室', 'bed'] },
  { type: 'living', label: 'Living room', words: ['living', 'lounge', 'sitting', '客厅', '起居', 'parlour', 'parlor', 'dining'] },
];

/** w min, w max, h min, h max */
const DIMS: Record<RoomType, [number, number, number, number]> = {
  kitchen: [3.4, 4.6, 3.0, 3.8],
  bedroom: [3.4, 4.4, 3.2, 4.0],
  attic: [4.0, 6.0, 3.2, 4.6],
  hallway: [1.5, 2.1, 4.6, 7.0],
  cellar: [3.0, 4.6, 2.6, 3.6],
  bathroom: [2.0, 2.8, 2.4, 3.2],
  living: [4.2, 5.8, 3.6, 4.6],
  study: [3.0, 3.8, 2.8, 3.6],
  child: [3.0, 3.8, 2.8, 3.6],
  stair: [2.4, 3.0, 3.6, 4.8],
  room: [3.2, 4.6, 3.0, 4.0],
};

interface Cand {
  kind: FurnitureKind;
  w: number;
  d: number;
  tall?: boolean;
  /** how likely it is to be there at all */
  p?: number;
}

const CAND: Record<RoomType, Cand[]> = {
  kitchen: [
    { kind: 'stove', w: 0.6, d: 0.6 },
    { kind: 'sink', w: 0.9, d: 0.6 },
    { kind: 'table', w: 1.5, d: 0.85, p: 0.85 },
    { kind: 'shelf', w: 0.9, d: 0.35, tall: true, p: 0.7 },
    { kind: 'radiator', w: 0.8, d: 0.14, p: 0.6 },
    { kind: 'plant', w: 0.45, d: 0.45, p: 0.5 },
  ],
  bedroom: [
    { kind: 'bed', w: 1.5, d: 2.0 },
    { kind: 'wardrobe', w: 1.2, d: 0.6, tall: true },
    { kind: 'desk', w: 1.0, d: 0.55, p: 0.7 },
    { kind: 'radiator', w: 0.8, d: 0.14, p: 0.6 },
    { kind: 'plant', w: 0.45, d: 0.45, p: 0.5 },
  ],
  attic: [
    { kind: 'trunk', w: 1.0, d: 0.5 },
    { kind: 'bed', w: 0.9, d: 1.9, p: 0.8 },
    { kind: 'box', w: 0.6, d: 0.5, p: 0.8 },
    { kind: 'table', w: 1.0, d: 0.6, p: 0.6 },
    { kind: 'shelf', w: 0.9, d: 0.35, tall: true, p: 0.5 },
  ],
  hallway: [
    { kind: 'wardrobe', w: 0.9, d: 0.55, tall: true },
    { kind: 'hooks', w: 1.2, d: 0.12 },
    { kind: 'trunk', w: 0.9, d: 0.45, p: 0.8 },
    { kind: 'radiator', w: 0.7, d: 0.14, p: 0.6 },
    { kind: 'plant', w: 0.42, d: 0.42, p: 0.6 },
  ],
  cellar: [
    { kind: 'shelf', w: 1.2, d: 0.4, tall: true },
    { kind: 'trunk', w: 0.9, d: 0.5 },
    { kind: 'stove', w: 0.7, d: 0.7, p: 0.8 },
    { kind: 'box', w: 0.6, d: 0.5, p: 0.8 },
  ],
  bathroom: [
    { kind: 'tub', w: 1.6, d: 0.7 },
    { kind: 'toilet', w: 0.42, d: 0.66 },
    { kind: 'sink', w: 0.6, d: 0.45 },
    { kind: 'radiator', w: 0.6, d: 0.12, p: 0.7 },
  ],
  living: [
    { kind: 'sofa', w: 2.0, d: 0.85 },
    { kind: 'table', w: 1.0, d: 0.6, p: 0.8 },
    { kind: 'shelf', w: 1.6, d: 0.35, tall: true, p: 0.8 },
    { kind: 'piano', w: 1.5, d: 0.6, tall: true, p: 0.5 },
    { kind: 'plant', w: 0.5, d: 0.5, p: 0.7 },
    { kind: 'radiator', w: 0.9, d: 0.14, p: 0.6 },
  ],
  study: [
    { kind: 'desk', w: 1.4, d: 0.65 },
    { kind: 'shelf', w: 1.8, d: 0.35, tall: true },
    { kind: 'chair', w: 0.45, d: 0.45, p: 0.8 },
    { kind: 'box', w: 0.5, d: 0.5, p: 0.5 },
    { kind: 'plant', w: 0.45, d: 0.45, p: 0.6 },
  ],
  child: [
    { kind: 'bed', w: 0.9, d: 1.9 },
    { kind: 'desk', w: 1.0, d: 0.55, p: 0.8 },
    { kind: 'shelf', w: 0.9, d: 0.35, tall: true, p: 0.8 },
    { kind: 'trunk', w: 0.8, d: 0.45, p: 0.7 },
    { kind: 'box', w: 0.5, d: 0.5, p: 0.6 },
  ],
  stair: [
    { kind: 'stairs', w: 1.0, d: 0.95 },
    { kind: 'radiator', w: 0.7, d: 0.14, p: 0.5 },
    { kind: 'plant', w: 0.45, d: 0.45, p: 0.6 },
  ],
  room: [
    { kind: 'table', w: 1.2, d: 0.7 },
    { kind: 'bed', w: 1.2, d: 1.9, p: 0.7 },
    { kind: 'shelf', w: 1.2, d: 0.35, tall: true, p: 0.8 },
    { kind: 'sofa', w: 1.8, d: 0.8, p: 0.6 },
    { kind: 'plant', w: 0.45, d: 0.45, p: 0.7 },
    { kind: 'trunk', w: 0.9, d: 0.45, p: 0.5 },
  ],
};

function shuffle<T>(r: Rng, list: T[]): T[] {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

const r2 = (v: number) => Math.round(v * 100) / 100;
const r1 = (v: number) => Math.round(v * 10) / 10;

export interface Gap {
  side: Side;
  at: number;
  len: number;
}

/** Furniture for a room of a given size, kept clear of its doors and windows. */
export function furnish(type: RoomType, w: number, h: number, r: Rng, doors: Gap[] = [], windows: Gap[] = []): Piece[] {
  const L = [w, h, w, h];
  const blocked: { a: number; b: number; tallOnly: boolean }[][] = [[], [], [], []];
  const free = (s: Side, a: number, len: number, tall: boolean) =>
    !blocked[s].some((b) => (tall || !b.tallOnly) && a < b.b && a + len > b.a);

  for (const d of doors) blocked[d.side].push({ a: d.at - 0.12, b: d.at + d.len + 0.12, tallOnly: false });
  for (const wn of windows) blocked[wn.side].push({ a: wn.at - 0.05, b: wn.at + wn.len + 0.05, tallOnly: true });

  const pieces: Piece[] = [];
  const boxes: [number, number, number, number][] = [];
  const boxOf = (s: Side, at: number, pw: number, pd: number): [number, number, number, number] => {
    const horiz = s === 0 || s === 2;
    const bw = horiz ? pw : pd;
    const bh = horiz ? pd : pw;
    const bx = s === 1 ? w - pd : s === 3 ? 0 : at;
    const by = s === 2 ? h - pd : s === 0 ? 0 : at;
    return [bx, by, bx + bw, by + bh];
  };
  const doorBoxes: [number, number, number, number][] = doors.map((d) =>
    boxOf(d.side, Math.max(0, d.at - 0.05), d.len + 0.1, Math.min(d.len * 0.55, 0.48)),
  );
  const overlaps = (a: [number, number, number, number], b: [number, number, number, number], pad: number) =>
    a[0] < b[2] + pad && a[2] + pad > b[0] && a[1] < b[3] + pad && a[3] + pad > b[1];
  const clear2D = (s: Side, at: number, pw: number, pd: number) => {
    const box = boxOf(s, at, pw, pd);
    if (box[0] < -1e-4 || box[1] < -1e-4 || box[2] > w + 1e-4 || box[3] > h + 1e-4) return false;
    if (boxes.some((b) => overlaps(box, b, 0.06))) return false;
    if (doorBoxes.some((b) => overlaps(box, b, 0.02))) return false;
    return true;
  };
  const corner = (s: Side, atStart: boolean, d: number): [Side, number, number] => {
    if (s === 0) return atStart ? [3, 0, d] : [1, 0, d];
    if (s === 1) return atStart ? [0, w - d, w] : [2, w - d, w];
    if (s === 2) return atStart ? [3, h - d, h] : [1, h - d, h];
    return atStart ? [0, 0, d] : [2, 0, d];
  };
  const area = w * h;
  const maxPieces = area < 8 ? 3 : area < 14 ? 4 : 6;

  for (const c of CAND[type]) {
    if (pieces.length >= maxPieces) break;
    if (c.p !== undefined && r() > c.p) continue;
    let placed = false;
    for (const s of shuffle(r, [0, 1, 2, 3] as Side[])) {
      if (c.w > L[s] - 0.12) continue;
      const positions: number[] = [];
      for (let a = 0.06; a <= L[s] - c.w - 0.06 + 1e-6; a += 0.06) positions.push(a);
      for (const a of shuffle(r, positions)) {
        if (!free(s, a, c.w, !!c.tall)) continue;
        const at = r2(a);
        if (!clear2D(s, at, c.w, c.d)) continue;
        pieces.push({ kind: c.kind, w: c.w, d: c.d, side: s, at });
        boxes.push(boxOf(s, at, c.w, c.d));
        blocked[s].push({ a: at - 0.04, b: at + c.w + 0.04, tallOnly: false });
        if (at <= 0.09) {
          const [cs, ca, cb] = corner(s, true, c.d);
          blocked[cs].push({ a: ca, b: cb, tallOnly: false });
        }
        if (at + c.w >= L[s] - 0.09) {
          const [cs, ca, cb] = corner(s, false, c.d);
          blocked[cs].push({ a: ca, b: cb, tallOnly: false });
        }
        placed = true;
        break;
      }
      if (placed) break;
    }
  }
  return pieces;
}

export function generateRoom(text: string): RoomPlan {
  const t = text.toLowerCase();
  const r = rng(hashStr(t.trim().replace(/\s+/g, ' ')) || 1);
  let type: RoomType = 'room';
  let label = 'Room';
  for (const d of TYPES) {
    if (d.words.some((w) => t.includes(w))) {
      type = d.type;
      label = d.label;
      break;
    }
  }

  const dims = DIMS[type];
  let w = range(r, dims[0], dims[1]);
  let h = range(r, dims[2], dims[3]);
  if (/narrow|窄/.test(t)) {
    w *= 0.66;
    h *= 1.12;
  }
  if (/small|tiny|little|小/.test(t)) {
    w *= 0.82;
    h *= 0.82;
  }
  if (/big|large|huge|大/.test(t)) {
    w *= 1.2;
    h *= 1.2;
  }
  if (/long|长/.test(t)) h *= 1.32;
  if (/wide|宽/.test(t)) w *= 1.28;
  if (/square|方/.test(t)) w = h = (w + h) / 2;
  const both = t.match(/(\d+(?:\.\d+)?)\s*(?:m|metres?|meters?|米)?\s*(?:x|×|by)\s*(\d+(?:\.\d+)?)/);
  const one = t.match(/(\d+(?:\.\d+)?)\s*(?:m|metres?|meters?|米)/);
  if (both) {
    w = Math.min(9, Math.max(1.4, Number(both[1])));
    h = Math.min(9, Math.max(1.4, Number(both[2])));
  } else if (one) {
    const v = Math.min(8, Math.max(1.6, Number(one[1])));
    w = v;
    h = r1(v * range(r, 0.8, 1.1));
  }
  w = r1(w);
  h = r1(h);

  const L = [w, h, w, h];
  const ds = Math.floor(r() * 4) as Side;
  const dlen = 0.9;
  const dat = r2(range(r, 0.25, Math.max(0.3, L[ds] - dlen - 0.25)));
  const door = { side: ds, at: dat, len: dlen, hinge: r() < 0.5 ? (0 as const) : (1 as const) };

  const windows: RoomPlan['windows'] = [];
  const nWin = type === 'hallway' || type === 'cellar' || type === 'stair' ? (r() < 0.45 ? 1 : 0) : r() < 0.55 ? 2 : 1;
  for (let i = 0; i < nWin; i++) {
    const ws = ((ds + 1 + Math.floor(r() * 3)) % 4) as Side;
    if (L[ws] < 2.2) continue;
    const len = r2(range(r, 0.9, Math.min(1.8, L[ws] - 0.9)));
    const at = r2(range(r, 0.45, L[ws] - len - 0.45));
    if (windows.some((o) => o.side === ws && Math.abs(o.at - at) < 1.2)) continue;
    windows.push({ side: ws, at, len });
  }

  const pieces = furnish(type, w, h, r, [door], windows);
  // one thing in every remembered room is probably wrong
  if (pieces.length > 1) pieces[1 + Math.floor(r() * (pieces.length - 1))].uncertain = true;

  return { type, label, w, h, door, windows, pieces };
}

export interface DrawOpts {
  x?: number;
  y?: number;
  t?: [number, number];
  /** furniture draw-on window; defaults to the walls' */
  ft?: [number, number];
  ink?: string;
  wall?: number;
  thin?: number;
}

/** Walls, openings and furniture of a plan, placed with its top-left corner at x, y. */
export function drawRoom(sh: Sheet, plan: RoomPlan, o: DrawOpts = {}) {
  const x = o.x ?? 0;
  const y = o.y ?? 0;
  const t = o.t ?? [0, 1];
  const st: Style = { t, ink: o.ink, thin: o.thin ?? 1 };
  const th = o.wall ?? 0.2;
  const ext: [number, number] = [th / 2, th / 2];
  const seg = (s: Side): [number, number, number, number, 1 | -1] =>
    s === 0 ? [x, y, x + plan.w, y, 1] : s === 1 ? [x + plan.w, y, x + plan.w, y + plan.h, 1] : s === 2 ? [x, y + plan.h, x + plan.w, y + plan.h, -1] : [x, y, x, y + plan.h, -1];
  for (const s of [0, 1, 2, 3] as Side[]) {
    const [x0, y0, x1, y1, inward] = seg(s);
    const ops: Opening[] = [];
    if (plan.door.side === s) ops.push({ at: plan.door.at, len: plan.door.len, kind: 'door', hinge: plan.door.hinge, swing: inward });
    for (const wn of plan.windows) if (wn.side === s) ops.push({ at: wn.at, len: wn.len, kind: 'window' });
    sh.wall(x0, y0, x1, y1, th, ops, { ...st, ext });
  }
  const local = new Sheet(sh.sink, sh.X(x), sh.Y(y), sh.s);
  for (const p of plan.pieces) drawPiece(local, plan, p, o.ft ?? t);
}
