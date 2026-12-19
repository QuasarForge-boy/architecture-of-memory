/* 01 The First Room. The only thing drawn here is a small figure: one room,
   three times, each telling further from the first. */

import { furniture, Sheet } from '../lib/plan';
import { GRAPHITE, VERMILION } from '../lib/sink';
import { SvgSink } from '../lib/svgsink';

export function initThesis() {
  const fig = document.querySelector<HTMLElement>('[data-fig]');
  if (!fig) return;

  const w = 84;
  const h = 62;
  const gap = 26;
  const sink = new SvgSink();
  const sh = new Sheet(sink, 0, 0, 1);
  const labels = ['as built', 'as told', 'as remembered'];
  const t = 4;
  const ext: [number, number] = [t / 2, t / 2];

  for (let i = 0; i < 3; i++) {
    const x = i * (w + gap);
    const y = 2;
    sh.wall(x, y, x + w, y, t, [{ at: 12 + i * 15, len: 22 + i * 9, kind: 'window' }], { ext });
    sh.wall(x, y + h, x + w, y + h, t, i === 2 ? [{ at: 50, len: 20, kind: 'door', hinge: 0, swing: -1 }] : [], { ext });
    sh.wall(x, y, x, y + h, t, i === 1 ? [{ at: 22, len: 20, kind: 'door', hinge: 0, swing: -1 }] : []);
    sh.wall(x + w, y, x + w, y + h, t, []);
    const st = i === 2 ? { ink: VERMILION, dash: [3, 2], w: 0.9 } : {};
    furniture.table(sh, x + 14, y + 18, 26 + i * 9, 15 + i * 4, st);
    if (i === 0) furniture.plant(sh, x + 62, y + 38, 12, 12);
    if (i === 2) furniture.piano(sh, x + 46, y + 6, 30, 12);
    sink.text(labels[i], x, y + h + 24, { size: 8.5, ink: i === 2 ? VERMILION : GRAPHITE, track: 1 });
  }

  fig.innerHTML =
    sink.svg(w * 3 + gap * 2, h + 34, 'role="img" aria-label="Three small plans of the same room. As built, the window is on the left. As told, the window has moved and the table has grown. As remembered, the table is drawn in red, uncertain."') +
    `<figcaption class="mono"><span>Fig. 1</span> One room, three times.</figcaption>`;
}
