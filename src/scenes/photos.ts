/* 06 Rooms I Have Left. Five plates hang on a paper wall in a strip that the
   scroll walks along. Each room comes to rest beside the wall text, holds
   while it is read, and is then walked out of the room; the last one leaves
   the sheet. Inside its mount the print slides against the strip, so the room
   keeps some depth. The counter under the caption is the one thing here that
   is not drawn: it is measured from the day the room was left to today. */

import { PHOTOS } from '../data/rooms';
import { onLayout } from '../lib/layout';
import { clamp, damp, easeInOutCubic, invLerp, motion } from '../lib/motion';
import { track, type Env } from '../lib/track';

const N = PHOTOS.length;
const ASPECT = 1413 / 778;
/** the print is hung a little larger than its mount, so that it has room to slide */
const HANG = 1.16;
/** how far the room may slide inside its mount, as a share of the mount's width */
const SLIDE = 0.06;
/** the most the framing may lean toward the photograph's focus */
const LEAN = 0.02;
/** share of the track spent at rest, spread over the five plates */
const DWELL = 0.3;
/** the chain under the strip: one tick and one number per plate */
const RULER = 26;
const RULER_GAP = 10;
/** the last plate leaves with this much of its trailing edge still on the sheet */
const EXIT = 0.06;

/** How long ago a day was, in whole years, months and days. */
function since(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const now = new Date();
  let years = now.getFullYear() - y;
  let months = now.getMonth() - (m - 1);
  let days = now.getDate() - d;
  if (days < 0) {
    months -= 1;
    days += new Date(now.getFullYear(), now.getMonth(), 0).getDate();
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }
  const parts = [years, months, Math.max(0, days)];
  const words = ['year', 'month', 'day'];
  let first = parts.findIndex((n) => n > 0);
  if (first < 0) first = 2;
  const text = parts
    .slice(first)
    .map((n, k) => `${n} ${words[first + k]}${n === 1 ? '' : 's'}`)
    .join(', ');
  return `<time datetime="${iso}">Left ${text} ago</time>`;
}

export function initPhotos() {
  const section = document.getElementById('rooms');
  if (!section) return;
  const stage = section.querySelector<HTMLElement>('.stage')!;
  const wall = section.querySelector<HTMLElement>('.walltext--photos')!;
  const strip = section.querySelector<HTMLElement>('[data-photos-strip]')!;
  const caption = section.querySelector<HTMLElement>('.photos__caption')!;
  const capNo = section.querySelector<HTMLElement>('[data-photos-no]')!;
  const capPlace = section.querySelector<HTMLElement>('[data-photos-place]')!;
  const capSince = section.querySelector<HTMLElement>('[data-photos-since]')!;

  const items: HTMLElement[] = [];
  const imgs: HTMLImageElement[] = [];
  const caps: HTMLElement[] = [];
  const ticks: HTMLElement[] = [];

  PHOTOS.forEach((photo, i) => {
    const item = document.createElement('figure');
    item.className = 'photos__item';
    const mount = document.createElement('div');
    mount.className = 'photos__plate plate';
    const img = document.createElement('img');
    img.src = photo.src;
    img.width = 1413;
    img.height = 778;
    img.alt = photo.alt;
    img.decoding = 'async';
    if (i > 0) img.loading = 'lazy';
    mount.appendChild(img);
    const cap = document.createElement('figcaption');
    cap.className = 'photos__cap';
    cap.innerHTML = `<p class="mono photos__cap-no">${photo.plate}</p><p class="photos__place">${photo.place}</p><p class="mono photos__since"></p>`;
    item.append(mount, cap);
    strip.appendChild(item);
    items.push(item);
    imgs.push(img);
    caps.push(cap.querySelector<HTMLElement>('.photos__since')!);
  });

  // the surveyor's chain: it is laid along the strip and moves with it
  const ruler = document.createElement('div');
  ruler.className = 'photos__ruler';
  ruler.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < N; i++) {
    const t = document.createElement('span');
    t.className = 'photos__tick';
    t.innerHTML = `<i></i><b>${i + 1}</b>`;
    ruler.appendChild(t);
    ticks.push(t);
  }
  strip.after(ruler);

  let vw = 1;
  let vh = 1;
  let pw = 1;
  let ph = 1;
  let pitch = 1;
  let startX = 0;
  let slack = 0;
  let slide = 0;
  let x = 0;
  let snap = true;
  let active = 0;
  let swap = 0;
  let segs: number[] = [];
  let stopP: number[] = [];
  let segP: [number, number][] = [];
  const lean: number[] = [];

  function fill(i: number) {
    capNo.textContent = PHOTOS[i].plate;
    capPlace.textContent = PHOTOS[i].place;
    capSince.innerHTML = since(PHOTOS[i].left);
  }

  function setActive(i: number, quiet: boolean) {
    if (i === active) return;
    active = i;
    ticks.forEach((t, k) => t.classList.toggle('is-active', k === i));
    if (quiet) return;
    caption.classList.add('is-out');
    window.clearTimeout(swap);
    swap = window.setTimeout(() => {
      fill(i);
      caption.classList.remove('is-out');
    }, 150);
  }

  function layout() {
    if (motion.reduced) {
      strip.style.transform = '';
      ruler.style.transform = '';
      for (const img of imgs) img.style.transform = '';
      return;
    }
    const r = stage.getBoundingClientRect();
    vw = r.width;
    vh = r.height;
    const narrow = vw <= 760;
    const cs = getComputedStyle(document.documentElement);
    const foot = parseFloat(cs.getPropertyValue('--strip-h')) || 54;
    const w = wall.getBoundingClientRect();
    const gutter = Math.round(w.left - r.left);
    const top = w.bottom - r.top + clamp(vh * 0.02, 14, 26);
    const bottom = vh - foot - clamp(vh * 0.02, 12, 26);
    // on a phone the caption sits under the strip instead of beside the wall text
    const capGap = clamp(vh * 0.022, 12, 22);
    const capH = narrow ? caption.offsetHeight + capGap : 0;
    const avail = bottom - top - RULER - RULER_GAP - capH;

    const start = narrow ? gutter : Math.round(w.right - r.left + clamp(vw * 0.028, 24, 44));
    pw = Math.min(vw * (narrow ? 0.86 : 0.58), avail * ASPECT, vw - start - gutter);
    pw = Math.max(120, Math.round(pw / 2) * 2);
    ph = pw / ASPECT;
    // the pitch is a whole number of links, so the chain's ticks stay crisp
    pitch = Math.round((pw + vw * (narrow ? 0.07 : 0.055)) / 10) * 10;
    startX = start;
    slack = ((HANG - 1) / 2) * pw;
    slide = Math.min(SLIDE * pw, slack - LEAN * pw);
    for (let i = 0; i < N; i++) lean[i] = clamp((0.5 - PHOTOS[i].focus) * HANG * pw, -LEAN * pw, LEAN * pw);

    const block = ph + RULER_GAP + RULER;
    const y = Math.round(top + Math.max(0, (avail - block) / 2));
    stage.style.setProperty('--pw', `${pw}px`);
    stage.style.setProperty('--pg', `${pitch - pw}px`);
    stage.style.setProperty('--ph', `${ph.toFixed(1)}px`);
    stage.style.setProperty('--py', `${y}px`);
    stage.style.setProperty('--ry', `${Math.round(y + ph + RULER_GAP)}px`);
    stage.style.setProperty('--cap-y', `${narrow ? Math.round(y + block + capGap) : Math.round(w.top - r.top)}px`);

    // five rests and five walks: the first four by a plate, the last one off the sheet
    segs = [];
    for (let i = 0; i < N - 1; i++) segs.push(pitch);
    segs.push(startX + pw - vw * EXIT);
    const total = segs.reduce((a, b) => a + b, 0);
    const per = (1 - DWELL) / total;
    const dwell = DWELL / N;
    stopP = [];
    segP = [];
    let acc = 0;
    for (let i = 0; i < N; i++) {
      stopP.push(acc);
      acc += dwell;
      segP.push([acc, acc + segs[i] * per]);
      acc += segs[i] * per;
    }
    snap = true;
  }

  /** where the strip sits at a point in the track: each plate rests in the same place */
  function walk(p: number): number {
    for (let i = N - 1; i >= 0; i--) {
      if (p < stopP[i]) continue;
      const rest = startX - i * pitch;
      if (p <= segP[i][0]) return rest;
      return rest - segs[i] * easeInOutCubic(invLerp(segP[i][0], segP[i][1], p));
    }
    return startX;
  }

  function frame(p: number, env: Env) {
    if (env.reduced) return;
    const target = walk(p);
    x = snap ? target : damp(x, target, 10, env.dt);
    if (Math.abs(x - target) < 0.05) x = target;
    snap = false;
    const tf = `translate3d(${x.toFixed(2)}px,0,0)`;
    strip.style.transform = tf;
    ruler.style.transform = tf;

    // the room inside the mount lags the strip, so the mount reads as a window
    const rest = startX + pw / 2;
    let near = 0;
    let best = Infinity;
    for (let i = 0; i < N; i++) {
      const cx = x + i * pitch + pw / 2;
      const d = Math.abs(cx - rest);
      if (d < best) {
        best = d;
        near = i;
      }
      const t = clamp((cx - rest) / (vw * 0.55), -1, 1);
      imgs[i].style.transform = `translate3d(${clamp(lean[i] - t * slide, -slack, slack).toFixed(2)}px,0,0)`;
    }
    setActive(near, false);
  }

  fill(0);
  ticks[0].classList.add('is-active');
  caps.forEach((el, i) => (el.innerHTML = since(PHOTOS[i].left)));

  // the counter is measured, never animated: it is simply kept correct
  const tick = () => {
    caps.forEach((el, i) => (el.innerHTML = since(PHOTOS[i].left)));
    capSince.innerHTML = since(PHOTOS[Math.max(0, active)].left);
  };
  window.setInterval(tick, 60_000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) tick();
  });

  // with motion reduced the strip is a native scroller and the chain marks the plate in view
  strip.addEventListener(
    'scroll',
    () => {
      if (!motion.reduced || items.length < 2) return;
      const step = items[1].offsetLeft - items[0].offsetLeft;
      if (step > 0) setActive(clamp(Math.round(strip.scrollLeft / step), 0, N - 1), true);
    },
    { passive: true },
  );

  onLayout(layout);
  layout();
  track(section.querySelector<HTMLElement>('.track')!, frame);
  if (import.meta.env.DEV) {
    (window as unknown as { __photos?: () => unknown }).__photos = () => ({ vw, vh, pw, ph, pitch, startX, x, active, stopP, segP });
  }
}
