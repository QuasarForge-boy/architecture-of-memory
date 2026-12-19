/* 08 The White Room — the exit. A room named in a sentence is drawn as it is
   remembered: the plan is complete, and one piece of it is in red pencil.
   The rooms other visitors left hang on the wall below; the visitor's own
   go to the front of it and stay there. */

import { VISITOR_ROOMS, type VisitorRoom } from '../data/rooms';
import { fit } from '../lib/canvas';
import { Draft } from '../lib/draft';
import { onLayout } from '../lib/layout';
import { clamp, easeInOutCubic, motion } from '../lib/motion';
import { Sheet, type FurnitureKind } from '../lib/plan';
import { drawRoom, generateRoom, type RoomPlan } from '../lib/roomgen';
import { GRAPHITE, INK } from '../lib/sink';
import { SvgSink } from '../lib/svgsink';

const STORE = 'aom-rooms';
const KEEP = 12;
const DRAW_MS = 1600;
const WALL = 0.14;
/** the box a plan on the wall is drawn into, and the margin it keeps */
const BOX = { w: 200, h: 150, pad: 14 };
const MONO = "'IBM Plex Mono', ui-monospace, Menlo, monospace";

const mm = (m: number) => String(Math.round(m * 1000)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

/** what each piece is called in a sentence, and whether it takes a plural verb */
const NAMED: Record<FurnitureKind, [string, boolean]> = {
  bed: ['bed', false],
  box: ['box', false],
  chair: ['chair', false],
  crib: ['crib', false],
  desk: ['desk', false],
  hooks: ['coat hooks', true],
  piano: ['piano', false],
  plant: ['plant', false],
  radiator: ['radiator', false],
  rug: ['rug', false],
  shelf: ['shelves', true],
  sink: ['sink', false],
  sofa: ['sofa', false],
  stairs: ['stairs', true],
  stove: ['stove', false],
  table: ['table', false],
  toilet: ['toilet', false],
  trunk: ['trunk', false],
  tub: ['bath', false],
  wardrobe: ['wardrobe', false],
};

function ownRooms(): string[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(STORE) ?? '[]');
    if (!Array.isArray(list)) return [];
    return list.filter((v): v is string => typeof v === 'string' && v.trim().length > 0).slice(0, KEEP);
  } catch {
    return [];
  }
}

function remember(list: string[], text: string): string[] {
  const next = [text, ...list.filter((x) => x.toLowerCase() !== text.toLowerCase())].slice(0, KEEP);
  try {
    localStorage.setItem(STORE, JSON.stringify(next));
  } catch {
    /* storage unavailable: the wall keeps the room for this visit only */
  }
  return next;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text) node.textContent = text;
  return node;
}

/** A scale bar measured to the sheet rather than to the plan, so that it keeps
    the same height and the same gap whatever the drawing's scale. */
function scaleBar(sh: Sheet, x: number, y: number, seg: number, count: number, px: number, t: [number, number]) {
  const h = 5 * px;
  for (let i = 0; i < count; i++) {
    sh.rect(x + i * seg, y, seg, h, { w: 0.75, ink: INK, t });
    if (i % 2) continue;
    const n = Math.max(4, Math.round((seg * sh.s) / 2.2));
    for (let k = 0; k < n; k++) {
      const u = (k + 0.5) / n;
      sh.line(x + i * seg + u * seg, y + h, x + i * seg + u * seg, y, { w: 1.5, ink: INK, t });
    }
  }
  const o = { size: 9, ink: GRAPHITE, align: 'center' as const, baseline: 'bottom' as const, t };
  sh.text('0', x, y - 5 * px, o);
  sh.text(`${count * seg} m`, x + count * seg, y - 5 * px, o);
}

export function initWhiteRoom() {
  const section = document.getElementById('white-room');
  if (!section) return;
  const canvas = section.querySelector<HTMLCanvasElement>('[data-room-canvas]')!;
  const caption = section.querySelector<HTMLElement>('[data-room-caption]')!;
  const form = section.querySelector<HTMLFormElement>('[data-room-form]')!;
  const input = section.querySelector<HTMLInputElement>('[data-room-input]')!;
  const hint = section.querySelector<HTMLElement>('[data-room-hint]')!;
  const grid = section.querySelector<HTMLElement>('[data-wall-grid]')!;
  const ctx = canvas.getContext('2d')!;

  const hintText = hint.textContent ?? '';
  hint.setAttribute('aria-live', 'polite');

  let vw = 1;
  let vh = 1;
  let dpr = 1;
  let plan = generateRoom(input.placeholder.trim() || 'the kitchen on Alder Street');
  let shown = '';
  let draft = new Draft(30);
  let raf = 0;
  let own = ownRooms();

  /** the width of a line of mono on the sheet, in px */
  function measure(text: string, size: number, track: number): number {
    ctx.font = `400 ${size}px ${MONO}`;
    return ctx.measureText(text).width + track * text.length;
  }

  /** The room as a small sheet: plan, dimension strings, grid bubbles, and a
      title strip carrying the name, the area, the scale and the north point. */
  function build() {
    const d = new Draft(30);
    const k = clamp(vw / 720, 0.62, 1);
    // the margins are the room the annotations need, and are the same on every
    // sheet: dimension strings above and to the right, title strip below
    const top = 58;
    const right = 64;
    const bottom = 104;
    const left = 24;
    const s = Math.min((vw - left - right) / plan.w, (vh - top - bottom) / plan.h);
    const ox = left + (vw - left - right - plan.w * s) / 2;
    const oy = top + (vh - top - bottom - plan.h * s) / 2;
    const sh = new Sheet(d, ox, oy, s);
    const px = 1 / s;
    const th = WALL / 2;
    const sheetL = (left - ox) * px;
    const sheetR = (vw - right - ox) * px;

    drawRoom(sh, plan, { t: [0, 0.62], ft: [0.28, 0.92], wall: WALL, thin: 1 });

    // dimension strings in millimetres, held clear of the poché
    const off = -(th + 24 * px);
    sh.dim(0, 0, plan.w, 0, off, mm(plan.w), { t: [0.16, 0.7], size: 9.5 });
    sh.dim(plan.w, 0, plan.w, plan.h, off, mm(plan.h), { t: [0.16, 0.7], size: 9.5 });

    // the two side walls are grid lines A and B
    const by = plan.h + th + 26 * px;
    const br = 10 * px;
    sh.bubble(0, by, br, 'A', 0, plan.h + th + 2 * px, { t: [0.5, 0.94], size: 9.5 });
    sh.bubble(plan.w, by, br, 'B', plan.w, plan.h + th + 2 * px, { t: [0.5, 0.94], size: 9.5 });

    // title strip: the room, its area, the scale and the north point
    const rule = plan.h + th + 50 * px;
    const row = rule + 24 * px;
    const name = plan.label.toUpperCase();
    const area = `${(plan.w * plan.h).toFixed(1)} m²`;
    sh.line(sheetL, rule, sheetR, rule, { w: 0.75, ink: GRAPHITE, t: [0.45, 0.9] });
    sh.text(name, sheetL, row, { size: 10, ink: INK, track: 1.5, t: [0.6, 1] });
    const lw = measure(name, 10, 1.5);
    sh.text(area, sheetL + (lw + 16) * px, row, { size: 9.5, ink: GRAPHITE, track: 0.8, t: [0.66, 1] });

    const nr = 11 * px;
    const nx = sheetR - nr * 1.45 - 5 * px;
    sh.north(nx, row - 4 * px, nr, { t: [0.56, 1] });
    const barR = nx - nr - 26 * px;
    const barL = sheetL + (lw + 16 + measure(area, 9.5, 0.8) + 30) * px;
    const seg = s >= 60 ? 1 : 0.5;
    const count = clamp(Math.floor(Math.min(barR - barL, (230 * k) * px) / seg), 1, 4);
    scaleBar(sh, barR - count * seg, row + 6 * px, seg, count, px, [0.56, 1]);

    draft = d;
  }

  function paint(progress: number) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, vw, vh);
    draft.render(ctx, progress, null, 1);
  }

  /** the drawing is made from an empty sheet, at a plotter's pace */
  function play() {
    cancelAnimationFrame(raf);
    if (motion.reduced) {
      paint(1);
      return;
    }
    const start = performance.now();
    const tick = (now: number) => {
      const p = clamp((now - start) / DRAW_MS);
      paint(easeInOutCubic(p));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  }

  function layout() {
    cancelAnimationFrame(raf);
    const r = fit(canvas);
    vw = r.w;
    vh = r.h;
    dpr = r.dpr;
    build();
    paint(1);
  }

  /** the plan on the wall: the room alone, scaled into its box */
  function wallPlan(text: string): string {
    const p = generateRoom(text);
    const sink = new SvgSink();
    const s = Math.min((BOX.w - BOX.pad * 2) / p.w, (BOX.h - BOX.pad * 2) / p.h);
    const sh = new Sheet(sink, (BOX.w - p.w * s) / 2, (BOX.h - p.h * s) / 2, s);
    drawRoom(sh, p, { wall: WALL, thin: 0.8 });
    return sink.svg(BOX.w, BOX.h, 'aria-hidden="true" focusable="false"');
  }

  function wallItem(text: string, who: VisitorRoom | null): HTMLLIElement {
    const li = el('li');
    const btn = el('button', 'wallitem');
    btn.type = 'button';
    btn.dataset.room = text;
    const planEl = el('span', 'wallitem__plan');
    planEl.setAttribute('aria-hidden', 'true');
    planEl.innerHTML = wallPlan(text);
    const meta = el('span', 'wallitem__meta mono');
    if (who) meta.append(el('span', 'wallitem__who', who.name), ', ', el('span', 'wallitem__age', String(who.age)));
    else meta.append(el('b', 'wallitem__who', 'You'));
    const say = el('span', 'wallitem__text', `“${text}”`);
    btn.append(planEl, meta, say);
    btn.setAttribute('aria-label', who ? `Draw the room ${who.name}, ${who.age}, remembered: ${text}` : `Draw the room you remembered: ${text}`);
    li.append(btn);
    return li;
  }

  function markCurrent() {
    for (const btn of grid.querySelectorAll<HTMLButtonElement>('.wallitem')) {
      const on = btn.dataset.room === shown;
      btn.classList.toggle('is-current', on);
      if (on) btn.setAttribute('aria-current', 'true');
      else btn.removeAttribute('aria-current');
    }
  }

  function renderWall() {
    grid.textContent = '';
    for (const text of own) grid.append(wallItem(text, null));
    for (const who of VISITOR_ROOMS) grid.append(wallItem(who.text, who));
    markCurrent();
  }

  function describe(p: RoomPlan): string {
    const doubt = p.pieces.find((x) => x.uncertain);
    const size = `${p.label}, ${p.w.toFixed(1)} × ${p.h.toFixed(1)} m.`;
    if (!doubt) return `${size} Nothing in it is in doubt: the room is drawn exactly as it was given.`;
    const [name, many] = NAMED[doubt.kind];
    return `${size} The ${name} ${many ? 'are' : 'is'} drawn in red — ${many ? 'they' : 'it'} may not have been there.`;
  }

  function setCaption(p: RoomPlan, text: string) {
    caption.textContent = '';
    caption.append(el('span', 'white__cap-lead', `${p.label} · ${p.w.toFixed(1)} × ${p.h.toFixed(1)} m`));
    const say = el('span', 'white__cap-say');
    const doubt = p.pieces.find((x) => x.uncertain);
    if (doubt) {
      const [name, many] = NAMED[doubt.kind];
      say.append('The ', el('i', '', name), ` ${many ? 'are' : 'is'} drawn in red — ${many ? 'they' : 'it'} may not have been there.`);
    } else {
      say.textContent = 'Nothing in it is in doubt: the room is drawn exactly as it was given.';
    }
    caption.append(say);
    canvas.setAttribute('aria-label', `Floor plan drawn from “${text}”. ${describe(p)}`);
  }

  function show(text: string, mine: boolean) {
    const t = text.trim().replace(/\s+/g, ' ');
    if (!t) return;
    shown = t;
    plan = generateRoom(t);
    setCaption(plan, t);
    build();
    play();
    if (mine) {
      own = remember(own, t);
      renderWall();
    } else markCurrent();
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) {
      hint.textContent = 'Name a room first — anything you still remember.';
      input.setAttribute('aria-invalid', 'true');
      input.focus();
      return;
    }
    hint.textContent = hintText;
    input.removeAttribute('aria-invalid');
    show(text, true);
  });

  input.addEventListener('input', () => {
    if (hint.textContent !== hintText) hint.textContent = hintText;
    input.removeAttribute('aria-invalid');
  });

  grid.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('.wallitem');
    if (!btn || !btn.dataset.room) return;
    show(btn.dataset.room, false);
    // the wall is below the drawing on a narrow sheet: bring the plan back into view
    const r = canvas.getBoundingClientRect();
    const top = 56 + 20;
    const bottom = window.innerHeight - 54 - 20;
    if (r.top < top || r.bottom > bottom) {
      window.scrollTo({ top: Math.max(0, window.scrollY + r.top - (window.innerHeight - r.height) / 2), behavior: motion.reduced ? 'auto' : 'smooth' });
    }
  });

  onLayout(layout);
  renderWall();
  setCaption(plan, input.placeholder.trim() || 'the kitchen on Alder Street');
  shown = input.placeholder.trim() || 'the kitchen on Alder Street';
  markCurrent();
  layout();

  // the sheet is never empty, and it is drawn again as the visitor arrives at it
  const arrive = new IntersectionObserver(
    (entries) => {
      if (!entries.some((x) => x.isIntersecting)) return;
      arrive.disconnect();
      play();
    },
    { threshold: 0.12 },
  );
  arrive.observe(section);
}
