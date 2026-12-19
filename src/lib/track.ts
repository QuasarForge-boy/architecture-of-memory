/* Scroll engine: every pinned scene is a "track" whose progress runs 0..1
   while its sticky stage is held. Native scrolling throughout; nothing is
   hijacked. The loop only touches scenes that are on screen. */

import { clamp, motion } from './motion';

export interface Env {
  vw: number;
  vh: number;
  scroll: number;
  /** seconds since load */
  time: number;
  /** seconds since the previous frame, capped */
  dt: number;
  reduced: boolean;
}

export type Updater = (p: number, env: Env) => void;

class Track {
  top = 0;
  height = 0;
  visible = false;
  constructor(
    public el: HTMLElement,
    private updater: Updater,
  ) {}

  measure() {
    const r = this.el.getBoundingClientRect();
    this.top = r.top + window.scrollY;
    this.height = r.height;
  }

  tick(env: Env) {
    const range = this.height - env.vh;
    const p = range > 1 ? clamp((env.scroll - this.top) / range) : env.scroll + env.vh > this.top ? 1 : 0;
    this.updater(p, env);
  }
}

const tracks: Track[] = [];
const frameCbs = new Set<Updater>();
const io = new IntersectionObserver(
  (entries) => {
    for (const e of entries) {
      const t = tracks.find((x) => x.el === e.target);
      if (t) t.visible = e.isIntersecting;
    }
  },
  { rootMargin: '20% 0px 20% 0px' },
);

export const env: Env = {
  vw: window.innerWidth,
  vh: window.innerHeight,
  scroll: window.scrollY,
  time: 0,
  dt: 0.016,
  reduced: motion.reduced,
};

export function track(el: HTMLElement, updater: Updater) {
  const t = new Track(el, updater);
  tracks.push(t);
  io.observe(el);
  t.measure();
  return t;
}

export function onFrame(cb: Updater) {
  frameCbs.add(cb);
  return () => frameCbs.delete(cb);
}

export function measureAll() {
  env.vw = window.innerWidth;
  env.vh = window.innerHeight;
  for (const t of tracks) t.measure();
}

let last = performance.now();
function frame(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  env.scroll = window.scrollY;
  env.time = now / 1000;
  env.dt = dt;
  env.reduced = motion.reduced;
  for (const t of tracks) if (t.visible) t.tick(env);
  for (const cb of frameCbs) cb(0, env);
  requestAnimationFrame(frame);
}

let started = false;
export function start() {
  if (started) return;
  started = true;
  measureAll();
  requestAnimationFrame(frame);
  window.addEventListener('resize', measureAll);
  motion.onChange(measureAll);
}
