/* The sheet's margins: top bar, plan strip, index overlay, drafting cursor,
   paper grain. Everything here follows the room that is under it. */

import { ROOMS } from '../data/rooms';
import { onLayout } from '../lib/layout';
import { clamp, damp, motion } from '../lib/motion';
import { Sheet, type Opening } from '../lib/plan';
import { INK, VERMILION } from '../lib/sink';
import { SvgSink } from '../lib/svgsink';
import { measureAll, onFrame } from '../lib/track';

function grain() {
  const size = 200;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const img = g.createImageData(size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.random();
    const tone = v < 0.5 ? 0 : 255;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = tone;
    img.data[i + 3] = Math.abs(v - 0.5) * 2 * 22;
  }
  g.putImageData(img, 0, 0);
  document.documentElement.style.setProperty('--grain', `url(${c.toDataURL('image/png')})`);
  const d = document.createElement('div');
  d.className = 'grain';
  d.setAttribute('aria-hidden', 'true');
  document.body.appendChild(d);
}

/** the nine rooms in a line, as a small plan */
function planSvg(active: number) {
  const W = 920;
  const H = 150;
  const sink = new SvgSink();
  const sh = new Sheet(sink, 0, 0, 1);
  const weights = [1, 1.2, 2.2, 1.4, 1.5, 2, 2.2, 3, 1.6];
  const total = weights.reduce((a, b) => a + b, 0);
  const X0 = 14;
  const X1 = W - 14;
  const Y0 = 22;
  const Y1 = H - 34;
  const xs = [X0];
  for (const w of weights) xs.push(xs[xs.length - 1] + (w / total) * (X1 - X0));
  const t = 5;
  const ext: [number, number] = [t / 2, t / 2];
  const top: Opening[] = [];
  const bot: Opening[] = [];
  for (let i = 0; i < 9; i++) {
    const a = xs[i] - X0;
    const w = xs[i + 1] - xs[i];
    top.push({ at: a + w * 0.3, len: w * 0.4, kind: 'window' });
    if (i === 0) bot.push({ at: a + w * 0.3, len: Math.min(34, w * 0.4), kind: 'door', hinge: 0, swing: -1 });
  }
  sh.wall(X0, Y0, X1, Y0, t, top, { ext });
  sh.wall(X0, Y1, X1, Y1, t, bot, { ext });
  sh.wall(X0, Y0, X0, Y1, t, []);
  sh.wall(X1, Y0, X1, Y1, t, []);
  for (let i = 1; i < 9; i++) {
    const len = 26;
    sh.wall(xs[i], Y0, xs[i], Y1, t, [{ at: i % 2 ? 12 : Y1 - Y0 - 12 - len, len, kind: 'door', hinge: 0, swing: i % 2 ? 1 : -1 }]);
  }
  for (let i = 0; i < 9; i++) {
    const cx = (xs[i] + xs[i + 1]) / 2;
    const on = i === active;
    sink.text(ROOMS[i].no, cx, (Y0 + Y1) / 2 + (on ? 0 : 4), {
      size: on ? 20 : 12,
      ink: on ? VERMILION : INK,
      align: 'center',
      baseline: 'middle',
      weight: on ? 300 : 400,
      font: on ? 'serif' : 'mono',
    });
    if (on) sh.circle(cx, Y1 + 15, 4, { w: 1.4, ink: VERMILION });
  }
  sh.north(W - 34, Y1 + 16, 10);
  return sink.svg(W, H, 'role="img" aria-label="Plan of the exhibition: nine rooms in a line, with the room you are in marked."');
}

export function initChrome() {
  grain();

  const body = document.body;
  const sections = ROOMS.map((r) => document.getElementById(r.id)).filter((el): el is HTMLElement => !!el);
  const strip = document.querySelector<HTMLElement>('[data-planstrip-track]')!;
  const marker = document.querySelector<HTMLElement>('[data-planstrip-marker]')!;

  const btns = ROOMS.map((r, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'planstrip__room';
    b.innerHTML = `<b>${r.no}</b><span>${r.short}</span>`;
    b.setAttribute('aria-label', `${r.no} — ${r.title}`);
    b.addEventListener('click', () => sections[i]?.scrollIntoView({ behavior: motion.reduced ? 'auto' : 'smooth' }));
    strip.appendChild(b);
    return b;
  });

  let sources: { top: number; theme: string }[] = [];
  let sec: { top: number; h: number }[] = [];
  let stripW = 1;
  const measure = () => {
    const sy = window.scrollY;
    sources = Array.from(document.querySelectorAll<HTMLElement>('main > section.room, main > .wallband, footer.titleblock')).map((el) => ({
      top: el.getBoundingClientRect().top + sy,
      theme: el.classList.contains('wallband') ? 'night' : (el.dataset.theme ?? 'paper'),
    }));
    sources.sort((a, b) => a.top - b.top);
    sec = sections.map((el) => ({ top: el.getBoundingClientRect().top + sy, h: el.offsetHeight }));
    stripW = strip.clientWidth;
  };
  const under = (y: number) => {
    let theme = 'paper';
    for (const s of sources) if (y >= s.top) theme = s.theme;
    return theme;
  };

  let lastBar = '';
  let lastStrip = '';
  let active = 0;
  onFrame((_, env) => {
    const bar = under(env.scroll + 30);
    const stripTheme = under(env.scroll + env.vh - 30);
    if (bar !== lastBar) {
      body.dataset.bar = bar;
      lastBar = bar;
    }
    if (stripTheme !== lastStrip) {
      body.dataset.theme = stripTheme;
      lastStrip = stripTheme;
    }
    const y = env.scroll + env.vh * 0.5;
    let f = 0;
    for (let i = 0; i < sec.length; i++) if (y >= sec[i].top) f = i + clamp((y - sec[i].top) / sec[i].h);
    const a = Math.min(sec.length - 1, Math.floor(f));
    if (a !== active) {
      btns.forEach((b, i) => {
        b.classList.toggle('is-active', i === a);
        if (i === a) b.setAttribute('aria-current', 'true');
        else b.removeAttribute('aria-current');
      });
      active = a;
    }
    marker.style.transform = `translate3d(${((f / sec.length) * stripW).toFixed(1)}px,0,0)`;
  });
  onLayout(measure);
  measure();
  if ('ResizeObserver' in window) {
    let lastH = 0;
    const ro = new ResizeObserver(() => {
      const h = document.body.scrollHeight;
      if (Math.abs(h - lastH) < 2) return;
      lastH = h;
      measure();
      measureAll();
    });
    ro.observe(document.body);
  }

  // motion toggle
  const toggle = document.querySelector<HTMLButtonElement>('[data-motion-toggle]')!;
  const sync = () => {
    const on = !motion.reduced;
    toggle.setAttribute('aria-pressed', String(on));
    toggle.innerHTML = `Motion <b>${on ? 'on' : 'off'}</b>`;
  };
  toggle.addEventListener('click', () => {
    motion.set(motion.reduced);
    sync();
  });
  sync();

  // index overlay
  const overlay = document.querySelector<HTMLElement>('[data-index]')!;
  const openBtn = document.querySelector<HTMLButtonElement>('[data-index-open]')!;
  const planBox = overlay.querySelector<HTMLElement>('[data-index-plan]')!;
  const list = overlay.querySelector<HTMLElement>('[data-index-list]')!;
  ROOMS.forEach((r) => {
    const li = document.createElement('li');
    li.innerHTML = `<a href="#${r.id}"><span>${r.no}</span><b>${r.title}</b><em>${r.artist ? `${r.artist} · ` : ''}${r.kind}</em></a>`;
    list.appendChild(li);
  });
  let open = false;
  const setOpen = (v: boolean, restoreFocus = true) => {
    if (v === open) return;
    open = v;
    openBtn.setAttribute('aria-expanded', String(v));
    if (v) {
      planBox.innerHTML = planSvg(active);
      overlay.hidden = false;
      void overlay.offsetWidth;
      overlay.classList.add('is-open');
      document.documentElement.style.overflow = 'hidden';
      overlay.querySelector<HTMLElement>('button[data-index-close]')?.focus();
    } else {
      overlay.classList.remove('is-open');
      document.documentElement.style.overflow = '';
      window.setTimeout(() => {
        if (!open) overlay.hidden = true;
      }, motion.reduced ? 0 : 900);
      if (restoreFocus) openBtn.focus();
    }
  };
  openBtn.addEventListener('click', () => setOpen(!open));
  overlay.querySelectorAll('[data-index-close]').forEach((el) => el.addEventListener('click', () => setOpen(false)));
  list.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest('a')) setOpen(false, false);
  });
  window.addEventListener('keydown', (e) => {
    if (!open) return;
    if (e.key === 'Escape') {
      setOpen(false);
      return;
    }
    if (e.key !== 'Tab') return;
    const f = Array.from(overlay.querySelectorAll<HTMLElement>('a[href], button'));
    const first = f[0];
    const last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  });

  // the drafting cross
  const cursor = document.querySelector<HTMLElement>('[data-cursor]');
  if (cursor) {
    const label = cursor.querySelector<HTMLElement>('span')!;
    let x = 0;
    let y = 0;
    let tx = 0;
    let ty = 0;
    let on = false;
    const pad = (v: number) => String(Math.round(v * 10)).padStart(5, '0');
    window.addEventListener(
      'pointermove',
      (e) => {
        tx = e.clientX;
        ty = e.clientY;
        if (!on) {
          on = true;
          x = tx;
          y = ty;
          cursor.classList.add('is-on');
        }
        cursor.classList.toggle('is-link', !!(e.target as HTMLElement).closest('a, button, input, [role="tab"]'));
      },
      { passive: true },
    );
    document.addEventListener('pointerleave', () => {
      on = false;
      cursor.classList.remove('is-on');
    });
    onFrame((_, env) => {
      if (!on) return;
      x = env.reduced ? tx : damp(x, tx, 22, env.dt);
      y = env.reduced ? ty : damp(y, ty, 22, env.dt);
      cursor.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
      label.textContent = `${pad(x)} ${pad(y)}`;
    });
  }
}
