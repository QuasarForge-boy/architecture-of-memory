/* Text reveals: line masks that lift as a headline enters, and slow
   translate for plates. All of it is skipped when motion is reduced. */

import { motion } from './motion';
import { onFrame } from './track';

/** Wrap every line of an element in a mask so each can rise into place.
    Inline wrappers such as <em> are carried over to the lines they fall on. */
export function splitLines(el: HTMLElement) {
  interface Word {
    el: HTMLElement;
    parent: Element | null;
    top: number;
  }
  const words: Word[] = [];
  const walk = (node: Node, parent: Element | null) => {
    for (const child of Array.from(node.childNodes)) {
      if (child.nodeType === Node.TEXT_NODE) {
        const frag = document.createDocumentFragment();
        for (const part of (child.textContent ?? '').split(/(\s+)/)) {
          if (!part) continue;
          if (/^\s+$/.test(part)) frag.appendChild(document.createTextNode(' '));
          else {
            const s = document.createElement('span');
            s.textContent = part;
            frag.appendChild(s);
            words.push({ el: s, parent, top: 0 });
          }
        }
        child.replaceWith(frag);
      } else if (child.nodeType === Node.ELEMENT_NODE) walk(child, child as Element);
    }
  };
  walk(el, null);
  for (const w of words) w.top = Math.round(w.el.getBoundingClientRect().top);

  const lines: Word[][] = [];
  for (const w of words) {
    const last = lines[lines.length - 1];
    if (!last || Math.abs(w.top - last[0].top) > 6) lines.push([w]);
    else last.push(w);
  }

  const frag = document.createDocumentFragment();
  lines.forEach((line, i) => {
    const mask = document.createElement('span');
    mask.className = 'line-mask';
    mask.style.setProperty('--d', `${i * 0.09}s`);
    const inner = document.createElement('span');
    let host: Element = inner;
    line.forEach((w, k) => {
      if (w.parent !== host) {
        if (k > 0) inner.appendChild(document.createTextNode(' '));
        if (w.parent) {
          host = w.parent.cloneNode(false) as Element;
          inner.appendChild(host);
        } else host = inner;
      } else if (k > 0) host.appendChild(document.createTextNode(' '));
      host.appendChild(w.el);
    });
    mask.appendChild(inner);
    frag.appendChild(mask);
  });
  el.replaceChildren(frag);
}

export function initReveals() {
  const targets = Array.from(document.querySelectorAll<HTMLElement>('[data-reveal-lines]'));
  for (const el of targets) splitLines(el);

  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        e.target.classList.add('is-in');
        io.unobserve(e.target);
      }
    },
    { rootMargin: '0px 0px -10% 0px', threshold: 0.05 },
  );
  document.querySelectorAll<HTMLElement>('[data-reveal], [data-reveal-lines]').forEach((el) => io.observe(el));

  const plates = Array.from(document.querySelectorAll<HTMLElement>('[data-parallax]')).map((el) => ({
    el,
    k: Number(el.dataset.parallax) || 0.1,
  }));
  if (plates.length) {
    onFrame((_, env) => {
      if (env.reduced) {
        for (const p of plates) p.el.style.transform = '';
        return;
      }
      for (const p of plates) {
        const r = p.el.getBoundingClientRect();
        if (r.bottom < -200 || r.top > env.vh + 200) continue;
        const scale = env.vw <= 900 ? 0.35 : 1;
        const raw = (r.top + r.height / 2 - env.vh / 2) * -p.k * scale;
        const dy = env.vw <= 900 ? Math.max(-18, Math.min(18, raw)) : raw;
        p.el.style.transform = `translate3d(0, ${dy.toFixed(2)}px, 0)`;
      }
    });
  }

  motion.onChange((reduced) => {
    if (reduced) document.querySelectorAll('[data-reveal], [data-reveal-lines]').forEach((el) => el.classList.add('is-in'));
  });
}
