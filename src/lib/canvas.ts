/* Canvas sizing: CSS pixels in, backing store sized for the device, capped. */

export function fit(canvas: HTMLCanvasElement, maxDpr = 2) {
  const r = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
  const w = Math.max(1, Math.round(r.width * dpr));
  const h = Math.max(1, Math.round(r.height * dpr));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  return { w: r.width, h: r.height, dpr };
}

export function fitAll(list: { canvas: HTMLCanvasElement; resized: () => void }[]) {
  let timer = 0;
  const run = () => {
    for (const item of list) {
      fit(item.canvas);
      item.resized();
    }
  };
  window.addEventListener('resize', () => {
    clearTimeout(timer);
    timer = window.setTimeout(run, 120);
  });
}
