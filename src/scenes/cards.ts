/* 04 Index of Absent Things. An oak drawer of twenty-four cards, filed by
   subject. The tabs re-file the drawer; a card taken out is read on both
   sides and put back where it came from. */

import { CARDS, CATEGORIES, type Card } from '../data/rooms';
import { onLayout } from '../lib/layout';
import { motion } from '../lib/motion';
import { hashStr, range, rng } from '../lib/noise';

const ALL = 'All';
/** how long a card takes to drop out of the tray, in ms */
const DROP = 420;
/** from this width the drawer is a centred object, so its tray keeps its height */
const WIDE = 900;

const TURN =
  '<svg viewBox="0 0 20 20" aria-hidden="true">' +
  '<path d="M4.2 10a5.8 5.8 0 0 1 10-4"/><path d="M14.6 2.4v3.6H11"/>' +
  '<path d="M15.8 10a5.8 5.8 0 0 1-10 4"/><path d="M5.4 17.6V14H9"/></svg>';

interface Filed {
  card: Card;
  el: HTMLButtonElement;
  timer: number;
}

export function initCards() {
  const section = document.getElementById('index-cards');
  if (!section) return;
  const tabsEl = section.querySelector<HTMLElement>('[data-card-tabs]')!;
  const grid = section.querySelector<HTMLElement>('[data-card-grid]')!;
  const countEl = section.querySelector<HTMLElement>('[data-card-count]')!;
  const view = section.querySelector<HTMLElement>('[data-cardview]')!;
  const dialog = view.querySelector<HTMLElement>('[data-cardview-card]')!;
  const prevBtn = view.querySelector<HTMLButtonElement>('[data-card-prev]')!;
  const nextBtn = view.querySelector<HTMLButtonElement>('[data-card-next]')!;
  const reFileBtn = view.querySelector<HTMLButtonElement>('.cardview__nav [data-card-close]')!;

  grid.id = 'card-grid';
  grid.setAttribute('role', 'tabpanel');
  dialog.tabIndex = 0;

  /* ── the rail ─────────────────────────────────────────────── */

  const counts = new Map<string, number>([[ALL, CARDS.length]]);
  for (const c of CATEGORIES) counts.set(c, CARDS.filter((x) => x.cat === c).length);

  const names = [ALL, ...CATEGORIES];
  const tabs = names.map((name, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'drawer__tab';
    b.id = `card-tab-${i}`;
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-controls', grid.id);
    b.setAttribute('aria-selected', String(i === 0));
    b.tabIndex = i === 0 ? 0 : -1;
    b.innerHTML = `<span>${name}</span><span class="drawer__tab-n">${counts.get(name)}</span>`;
    b.addEventListener('click', () => select(i));
    tabsEl.appendChild(b);
    return b;
  });

  function select(i: number) {
    tabs.forEach((t, k) => {
      t.setAttribute('aria-selected', String(k === i));
      t.tabIndex = k === i ? 0 : -1;
    });
    grid.setAttribute('aria-labelledby', tabs[i].id);
    file(names[i]);
  }

  tabsEl.addEventListener('keydown', (e) => {
    const i = tabs.indexOf(document.activeElement as HTMLButtonElement);
    if (i < 0) return;
    let j = -1;
    if (e.key === 'ArrowRight') j = (i + 1) % tabs.length;
    else if (e.key === 'ArrowLeft') j = (i - 1 + tabs.length) % tabs.length;
    else if (e.key === 'Home') j = 0;
    else if (e.key === 'End') j = tabs.length - 1;
    if (j < 0) return;
    e.preventDefault();
    tabs[j].focus();
    select(j);
  });

  /* ── the cards ────────────────────────────────────────────── */

  const filed: Filed[] = CARDS.map((card) => {
    // every card is filed a little out of true, and none of them the same way
    const r = rng(hashStr(`filed ${card.no}`));
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'card';
    el.style.setProperty('--r', `${range(r, -1.2, 1.2).toFixed(2)}deg`);
    el.style.setProperty('--dy', `${range(r, -2.5, 3.5).toFixed(1)}px`);
    el.innerHTML =
      `<span class="card__head"><span>${card.no}</span><span>${card.cat}</span></span>` +
      `<span class="card__title">${card.title}</span>` +
      `<span class="card__seen"><i>Last seen</i> — ${card.seen}</span>`;
    el.addEventListener('click', () => open(card, el));
    grid.appendChild(el);
    return { card, el, timer: 0 };
  });

  grid.addEventListener('keydown', (e) => {
    if (!e.key.startsWith('Arrow')) return;
    const list = filed.filter((f) => !f.el.hidden).map((f) => f.el);
    const i = list.indexOf(document.activeElement as HTMLButtonElement);
    if (i < 0) return;
    const cols = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowDown' ? cols : -cols;
    const j = i + d;
    if (j < 0 || j >= list.length) return;
    e.preventDefault();
    list[j].focus();
  });

  /* ── filing ───────────────────────────────────────────────── */

  let filedUnder = ALL;

  /** Put the drawer back in order: what leaves drops out, what arrives rises. */
  function file(under: string, stagger = 24) {
    filedUnder = under;
    const still = motion.reduced;
    const arriving: Filed[] = [];
    let shown = 0;
    let leaving = 0;
    for (const f of filed) {
      window.clearTimeout(f.timer);
      f.el.style.removeProperty('--d');
      if (under === ALL || f.card.cat === under) {
        shown++;
        if (f.el.hidden || f.el.classList.contains('is-out')) arriving.push(f);
      } else if (still) {
        f.el.hidden = true;
      } else {
        const d = leaving++ * 12;
        f.el.style.setProperty('--d', `${d}ms`);
        f.el.classList.add('is-out');
        f.timer = window.setTimeout(() => {
          if (f.el.classList.contains('is-out')) f.el.hidden = true;
        }, DROP + d);
      }
    }
    countEl.textContent = `${shown} ${shown === 1 ? 'entry' : 'entries'}`;

    // one reflow for the whole tray, so the arrivals start below it and rise
    for (const f of arriving) {
      f.el.hidden = false;
      f.el.classList.add('is-out');
    }
    void grid.offsetWidth;
    arriving.forEach((f, i) => {
      if (still) {
        f.el.classList.remove('is-out');
        return;
      }
      const d = i * stagger;
      f.el.style.setProperty('--d', `${d}ms`);
      f.el.classList.remove('is-out');
      f.timer = window.setTimeout(() => f.el.style.removeProperty('--d'), d + DROP + 260);
    });
  }

  /** On wide screens the tray keeps the height of the full drawer, so the
      object does not change shape when it is re-filed. */
  function measure() {
    const was = filed.map((f) => f.el.hidden);
    for (const f of filed) f.el.hidden = false;
    grid.style.minHeight = '';
    const h = window.innerWidth >= WIDE ? Math.ceil(grid.getBoundingClientRect().height) : 0;
    grid.style.minHeight = h ? `${h}px` : '';
    filed.forEach((f, i) => (f.el.hidden = was[i]));
  }

  /* ── reading view ─────────────────────────────────────────── */

  let current: Card | null = null;
  let opener: HTMLButtonElement | null = null;
  let isOpen = false;

  const shown = () => filed.filter((f) => !f.el.hidden);

  function paint(card: Card) {
    dialog.innerHTML =
      '<div class="cardview__sheet">' +
      '<div class="cardview__face cardview__face--front">' +
      `<p class="cardview__head"><span>${card.no}</span><span>${card.cat}</span></p>` +
      `<h3 class="cardview__title" id="cardview-title">${card.title}</h3>` +
      '<dl class="cardview__meta">' +
      `<div><dt>Last seen</dt><dd>${card.seen}</dd></div>` +
      `<div><dt>Last held by</dt><dd>${card.held}</dd></div>` +
      '</dl>' +
      `<p class="cardview__turn">${TURN}<span>Turn the card</span></p>` +
      '</div>' +
      '<div class="cardview__face cardview__face--back" aria-hidden="true">' +
      `<p class="cardview__head"><span>${card.no}</span><span>${card.cat}</span></p>` +
      `<p class="cardview__note">${card.note}</p>` +
      `<p class="cardview__turn">${TURN}<span>Turn the card</span></p>` +
      '</div></div>';
    dialog.classList.remove('is-turned');
    dialog.setAttribute('aria-label', `Card ${card.no}, ${card.cat}`);

    const list = shown();
    const i = list.findIndex((f) => f.card === card);
    const prev = list[(i - 1 + list.length) % list.length];
    const next = list[(i + 1) % list.length];
    prevBtn.setAttribute('aria-label', `Previous card: ${prev ? prev.card.title : ''}`);
    nextBtn.setAttribute('aria-label', `Next card: ${next ? next.card.title : ''}`);
  }

  /** the card comes out of the tray a little askew and settles */
  function settle() {
    dialog.classList.remove('is-settling');
    if (motion.reduced) return;
    void dialog.offsetWidth;
    dialog.classList.add('is-settling');
  }

  function open(card: Card, from: HTMLButtonElement) {
    current = card;
    if (!isOpen) {
      isOpen = true;
      opener = from;
      view.hidden = false;
      void view.offsetWidth;
      view.classList.add('is-open');
      document.documentElement.style.overflow = 'hidden';
    }
    paint(card);
    settle();
    dialog.focus();
  }

  function close() {
    if (!isOpen) return;
    isOpen = false;
    view.classList.remove('is-open');
    document.documentElement.style.overflow = '';
    const hide = () => {
      if (!isOpen) view.hidden = true;
    };
    if (motion.reduced) hide();
    else window.setTimeout(hide, 480);
    const back = opener && !opener.hidden ? opener : shown()[0]?.el;
    opener = null;
    back?.focus();
  }

  function step(d: number) {
    if (!current) return;
    const list = shown();
    const i = list.findIndex((f) => f.card === current);
    const next = list[(i + d + list.length) % list.length];
    if (!next || next.card === current) return;
    current = next.card;
    paint(next.card);
    settle();
  }

  function turn() {
    const on = dialog.classList.toggle('is-turned');
    dialog.querySelector('.cardview__face--front')?.setAttribute('aria-hidden', String(on));
    dialog.querySelector('.cardview__face--back')?.setAttribute('aria-hidden', String(!on));
  }

  dialog.addEventListener('click', turn);
  prevBtn.addEventListener('click', () => step(-1));
  nextBtn.addEventListener('click', () => step(1));
  view.querySelectorAll('[data-card-close]').forEach((el) => el.addEventListener('click', close));

  window.addEventListener('keydown', (e) => {
    if (!isOpen) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      step(-1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      step(1);
    } else if (e.key === 'Tab') {
      // the card itself, then the three buttons, and round again
      const stops = [dialog, prevBtn, reFileBtn, nextBtn];
      const i = stops.indexOf(document.activeElement as HTMLElement);
      const j = e.shiftKey ? (i <= 0 ? stops.length - 1 : i - 1) : i < 0 || i === stops.length - 1 ? 0 : i + 1;
      e.preventDefault();
      stops[j].focus();
    } else if ((e.key === 'Enter' || e.key === ' ') && document.activeElement === dialog) {
      e.preventDefault();
      turn();
    }
  });

  /* ── the drawer is opened when it is first seen ───────────── */

  for (const f of filed) f.el.classList.add('is-out');
  const io = new IntersectionObserver(
    (entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      file(filedUnder, 12);
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.05 },
  );
  io.observe(grid);

  onLayout(measure);
  measure();
  // a change of mind about motion re-files the drawer where it stands
  motion.onChange(() => {
    measure();
    file(filedUnder, 0);
  });

  if (import.meta.env.DEV) {
    (window as unknown as { __cards?: () => unknown }).__cards = () => ({
      filed: filedUnder,
      shown: shown().length,
      tray: grid.style.minHeight,
      open: isOpen,
    });
  }
}
