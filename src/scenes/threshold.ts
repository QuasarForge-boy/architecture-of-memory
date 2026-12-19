/* 00 Threshold. The plan of six rooms is drawn around the title: the walls cut
   through it, the rooms hold its pieces, and scrolling walks the camera into
   the first room until only paper is left. */

import { fit } from '../lib/canvas';
import { Draft, type Distort } from '../lib/draft';
import { onLayout } from '../lib/layout';
import { clamp, damp, easeInCubic, easeInOutCubic, easeOutCubic, invLerp, lerp, smooth } from '../lib/motion';
import { Sheet, type Opening } from '../lib/plan';
import { GRAPHITE, VERMILION } from '../lib/sink';
import { track, type Env } from '../lib/track';

/** where the partitions fall, as fractions of the title's width */
const CUTS = [0.225, 0.461, 0.611, 0.783, 0.864];
const NAMES = ['What is kept', 'What is altered', 'What is lost', 'What is invented', 'What is left', 'What is built'];
const NAMES_TALL = ['What is kept', 'What is altered', 'What is lost', 'What is built'];
const STRIP = 54;

interface Lens extends Distort {
  cx: number;
  cy: number;
  k: number;
  r: number;
  t: number;
}

const mm = (px: number, perM: number) => {
  const v = Math.round((px / perM) * 1000 / 50) * 50;
  return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
};

export function initThreshold() {
  const section = document.getElementById('threshold');
  if (!section) return;
  const stage = section.querySelector<HTMLElement>('.stage')!;
  const canvas = section.querySelector<HTMLCanvasElement>('[data-hero-canvas]')!;
  const title = section.querySelector<HTMLElement>('[data-hero-title]')!;
  const ctx = canvas.getContext('2d')!;

  let vw = 1;
  let vh = 1;
  let dpr = 1;
  let fs = 100;
  let tall = false;
  let draft = new Draft(34);
  let slices: HTMLElement[] = [];
  let walls: number[] = [];
  let box = { x: 0, y: 0, w: 0, h: 0 };
  let focus = { x: 0, y: 0 };
  const fault = [0, 0, 0, 0, 0, 0, 0];
  const ptr = { x: -9999, y: -9999, speed: 0, inside: false, lx: 0, ly: 0, lt: 0 };
  let t0 = -1;

  const lens: Lens = {
    X: 0,
    Y: 0,
    cx: -9999,
    cy: -9999,
    k: 0,
    r: 190,
    t: 0,
    apply(x: number, y: number) {
      const ox = Math.sin(y * 0.011 + this.t * 0.7) * 0.5;
      const oy = Math.cos(x * 0.009 + this.t * 0.55) * 0.5;
      const dx = x - this.cx;
      const dy = y - this.cy;
      const f = this.k * Math.exp(-(dx * dx + dy * dy) / (this.r * this.r));
      this.X = x + ox + dx * f * 0.2 - dy * f * 0.08;
      this.Y = y + oy + dy * f * 0.2 + dx * f * 0.08;
    },
  };

  function layout() {
    const r = stage.getBoundingClientRect();
    vw = r.width;
    vh = r.height;
    dpr = fit(canvas).dpr;
    tall = vw / vh < 0.9;
    stage.classList.toggle('is-tall', tall);

    // fit the title to its box by measuring at a known size
    const line = title.querySelector<HTMLElement>('.hero__line')!;
    const arch = title.querySelector<HTMLElement>('.hero__w--arch')!;
    title.style.fontSize = '100px';
    const range = document.createRange();
    range.selectNodeContents(tall ? arch : line);
    const ref = range.getBoundingClientRect().width / 100;
    title.style.fontSize = '';
    const X0 = vw * (tall ? 0.07 : 0.055);
    const X1 = vw * (tall ? 0.93 : 0.945);
    const Y0 = clamp(vh * 0.15, 96, 150);
    const Y1 = tall ? vh - STRIP - 182 : vh - STRIP - clamp(vh * 0.125, 96, 130);
    const D = Y1 - Y0;

    // as wide as the room allows, but never so tall that it crowds out the wall text
    const tx = tall ? X0 + 18 : vw * 0.12;
    const tw = tall ? (X1 - X0 - 44) * 0.88 : Math.min(vw * 0.76, ((D * 0.875 - 190) / 1.72) * ref);
    fs = tw / ref;
    stage.style.setProperty('--fs', `${fs.toFixed(2)}px`);
    stage.style.setProperty('--tx', `${tx.toFixed(1)}px`);
    stage.style.setProperty('--tw', `${tw.toFixed(1)}px`);

    const h0 = title.getBoundingClientRect().height;
    const ty = tall ? Y0 + (D - h0) / 2 : Y0 + D * 0.125;
    stage.style.setProperty('--ty', `${ty.toFixed(1)}px`);
    const tb = title.getBoundingClientRect();
    box = { x: tb.left - r.left, y: tb.top - r.top, w: tb.width, h: tb.height };

    // the title, cut into rooms
    for (const s of slices) s.remove();
    slices = [];
    const cut = () => {
      const c = title.cloneNode(true) as HTMLElement;
      c.classList.add('hero__slice');
      c.setAttribute('aria-hidden', 'true');
      c.removeAttribute('data-hero-title');
      stage.appendChild(c);
      slices.push(c);
      return c;
    };
    walls = [];
    if (!tall) {
      const edges = [0, ...CUTS, 1].map((f) => f * box.w);
      walls = CUTS.map((f) => box.x + f * box.w);
      for (let i = 0; i < 6; i++) {
        cut().style.clipPath = `inset(-40px ${(box.w - edges[i + 1]).toFixed(1)}px -40px ${edges[i].toFixed(1)}px)`;
      }
    } else {
      const words = Array.from(title.querySelectorAll<HTMLElement>('.hero__w'));
      const rects = words.map((w) => w.getBoundingClientRect());
      words.forEach((_, i) => {
        const top = rects[i].top - tb.top;
        const bottom = rects[i].bottom - tb.top;
        cut().style.clipPath = `inset(${(top - 6).toFixed(1)}px -60px ${(box.h - bottom - 6).toFixed(1)}px -60px)`;
        if (i < words.length - 1) walls.push((rects[i].bottom + rects[i + 1].top) / 2 - r.top);
      });
    }

    // the plan
    draft = new Draft(34);
    const sh = new Sheet(draft, 0, 0, 1);
    const st = { t: [0, 0.55] as [number, number], thin: 1 };
    const door = (at: number, len: number, hinge: 0 | 1 = 0, swing: 1 | -1 = 1): Opening => ({ at, len, kind: 'door', hinge, swing });
    const win = (at: number, len: number): Opening => ({ at, len, kind: 'window' });

    if (!tall) {
      const t = clamp(vw * 0.0075, 7, 12);
      const xs = [X0, ...walls, X1];
      const ext: [number, number] = [t / 2, t / 2];
      const top: Opening[] = [];
      const bot: Opening[] = [];
      for (let i = 0; i < 6; i++) {
        const a = xs[i] - X0;
        const w = xs[i + 1] - xs[i];
        if (w > 90) top.push(win(a + w * 0.3, w * 0.4));
        if (i === 3) bot.push(door(a + w * 0.36, Math.min(52, w * 0.3), 0, -1));
        if (i === 1) bot.push(win(a + w * 0.3, w * 0.4));
      }
      sh.wall(X0, Y0, X1, Y0, t, top, { ...st, ext });
      sh.wall(X0, Y1, X1, Y1, t, bot, { ...st, ext });
      sh.wall(X0, Y0, X0, Y1, t, [win(D * 0.2, D * 0.16)], st);
      sh.wall(X1, Y0, X1, Y1, t, [win(D * 0.46, D * 0.2)], st);
      const dl = Math.min(48, D * 0.085);
      const swings: (1 | -1)[] = [1, -1, 1, 1, -1];
      walls.forEach((x, i) => sh.wall(x, Y0, x, Y1, t, [door(20, dl, 0, swings[i])], st));

      // dimension string along the top
      const perM = fs * 0.5;
      const off = -(Y0 - clamp(vh * 0.105, 72, 98));
      for (let i = 0; i < 6; i++) sh.dim(xs[i], Y0, xs[i + 1], Y0, off, mm(xs[i + 1] - xs[i], perM), { t: [0.15, 0.8], size: 9 });

      // grid bubbles and room names along the bottom
      const row = Y1 + clamp(vh * 0.036, 24, 36);
      xs.forEach((x, k) => sh.bubble(x, row, 10, String(k + 1), x, Y1 + t / 2 + 3, { t: [0.5, 1], size: 9 }));
      for (let i = 0; i < 6; i++) {
        const cx = (xs[i] + xs[i + 1]) / 2;
        const w = xs[i + 1] - xs[i];
        const name = NAMES[i].toUpperCase();
        const o = { size: 9, ink: GRAPHITE, align: 'center' as const, baseline: 'middle' as const, track: 1.3, t: [0.7, 1] as [number, number] };
        if (w < 130) {
          const parts = name.split(' ');
          const a = parts.slice(0, -1).join(' ');
          const b = parts[parts.length - 1];
          sh.text('ABCDEF'[i], cx, row - 8, { ...o, ink: VERMILION, size: 8, track: 0.6 });
          sh.text(a, cx, row + 4, { ...o, size: 7.5, track: 0.5 });
          sh.text(b, cx, row + 14, { ...o, size: 7.5, track: 0.5 });
        } else {
          const half = (name.length * 6.7) / 2;
          sh.text('ABCDEF'[i], cx - half - 9, row, { ...o, ink: VERMILION, track: 0.6 });
          sh.text(name, cx, row, o);
        }
      }

      // north and scale, in the first room
      sh.north(X0 + 38, Y1 - 84, 16, { t: [0.3, 1] });
      sh.scaleBar(X0 + 26, Y1 - 30, perM, 2, { t: [0.3, 1], label: '2 m' });
      focus = { x: (X0 + walls[0]) / 2, y: Y0 + D * 0.55 };

      const my = box.y + box.h + clamp(D * 0.06, 24, 40);
      stage.style.setProperty('--m-x', `${(walls[0] + 16).toFixed(1)}px`);
      stage.style.setProperty('--m-w', `${(walls[1] - walls[0] - 32).toFixed(1)}px`);
      stage.style.setProperty('--m-y', `${my.toFixed(1)}px`);
      stage.style.setProperty('--e-x', `${(walls[1] + 18).toFixed(1)}px`);
      stage.style.setProperty('--e-y', `${my.toFixed(1)}px`);
    } else {
      const t = clamp(vw * 0.018, 6, 9);
      const ys = [Y0, ...walls, Y1];
      const ext: [number, number] = [t / 2, t / 2];
      const left: Opening[] = [];
      for (let i = 0; i < 4; i++) {
        const a = ys[i] - Y0;
        const h = ys[i + 1] - ys[i];
        left.push(win(a + h * 0.3, h * 0.4));
      }
      sh.wall(X0, Y0, X0, Y1, t, left, st);
      sh.wall(X1, Y0, X1, Y1, t, [], st);
      sh.wall(X0, Y0, X1, Y0, t, [], { ...st, ext });
      sh.wall(X0, Y1, X1, Y1, t, [door((X1 - X0) * 0.62, 46, 0, -1)], { ...st, ext });
      const dl = Math.min(48, (X1 - X0) * 0.14);
      walls.forEach((y, i) => sh.wall(X0, y, X1, y, t, [door(i % 2 ? (X1 - X0) - 18 - dl : 18, dl, 0, i % 2 ? 1 : -1)], st));
      for (let i = 0; i < 4; i++) {
        const right = i < 3 ? i % 2 === 0 : false;
        sh.text(`${'ABCD'[i]}  ${NAMES_TALL[i].toUpperCase()}`, right ? X1 - 12 : X0 + 12, (i === 0 ? Y0 : walls[i - 1]) - 7, {
          size: 8,
          ink: GRAPHITE,
          align: right ? 'right' : 'left',
          baseline: 'bottom',
          track: 1.1,
          t: [0.7, 1],
        });
      }
      focus = { x: vw / 2, y: (Y0 + walls[0]) / 2 };

      stage.style.setProperty('--m-x', `${X0.toFixed(1)}px`);
      stage.style.setProperty('--m-w', `${(X1 - X0).toFixed(1)}px`);
      stage.style.setProperty('--m-y', `${(Y1 + 22).toFixed(1)}px`);
      stage.style.setProperty('--e-x', `${(X1 - 96).toFixed(1)}px`);
      stage.style.setProperty('--e-y', `${(Y1 + 26).toFixed(1)}px`);
    }
  }

  function frame(p: number, env: Env) {
    const red = env.reduced;
    if (t0 < 0) t0 = env.time;
    const q = red ? 0 : p;
    const intro = red ? 1 : easeOutCubic(clamp((env.time - t0) / 2.8));
    const sep = easeInOutCubic(invLerp(0.03, 0.55, q));
    const ui = 1 - invLerp(0.28, 0.58, q);
    const ink = 1 - invLerp(0.3, 0.66, q);
    stage.style.setProperty('--hero-ui', ui.toFixed(3));
    stage.style.setProperty('--hero-ink', ink.toFixed(3));
    stage.classList.toggle('is-deep', ui < 0.05);

    const pos = tall ? ptr.y : ptr.x;
    for (let j = 0; j < walls.length; j++) {
      const f = !red && ptr.inside ? clamp(1 - Math.abs(pos - walls[j]) / 130) : 0;
      fault[j] = damp(fault[j], f, 7, env.dt);
    }
    for (let i = 0; i < slices.length; i++) {
      const sign = i % 2 ? -1 : 1;
      const edge = sign * Math.max(fault[i - 1] ?? 0, fault[i] ?? 0);
      const off = (sign * ((1 - intro) * (0.17 + i * 0.04) + sep * (0.15 + i * 0.035)) + edge * 0.075) * fs;
      slices[i].style.transform = tall ? `translate3d(${off.toFixed(2)}px,0,0)` : `translate3d(0,${off.toFixed(2)}px,0)`;
    }

    const zoom = invLerp(0.16, 1, q);
    const z = 1 + easeInCubic(zoom) * 7;
    const cam = smooth(invLerp(0, 0.5, zoom));
    const cy = vh * 0.46;
    const fx = lerp(vw / 2, focus.x, cam);
    const fy = lerp(cy, focus.y, cam);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, vw, vh);
    ctx.translate(vw / 2, cy);
    ctx.scale(z, z);
    ctx.translate(-fx, -fy);
    lens.t = env.time;
    lens.cx = (ptr.x - vw / 2) / z + fx;
    lens.cy = (ptr.y - cy) / z + fy;
    lens.k = damp(lens.k, red || !ptr.inside ? 0 : 0.35 + Math.min(0.65, ptr.speed / 1400), 5, env.dt);
    ptr.speed *= 0.92;
    draft.render(ctx, intro, red ? null : lens, 1);
  }

  window.addEventListener(
    'pointermove',
    (e) => {
      const r = stage.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;
      const now = performance.now();
      ptr.speed = (Math.hypot(x - ptr.lx, y - ptr.ly) / Math.max(1, now - ptr.lt)) * 1000;
      ptr.lx = x;
      ptr.ly = y;
      ptr.lt = now;
      ptr.x = x;
      ptr.y = y;
      ptr.inside = x >= 0 && x <= vw && y >= 0 && y <= vh;
    },
    { passive: true },
  );
  window.addEventListener('pointerleave', () => {
    ptr.inside = false;
  });

  onLayout(layout);
  layout();
  track(section.querySelector<HTMLElement>('.track')!, frame);
}
