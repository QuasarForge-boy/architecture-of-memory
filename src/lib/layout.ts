/* One place to re-run every scene's layout when the window, the fonts or the
   motion preference change. */

const fns = new Set<() => void>();

export function onLayout(fn: () => void) {
  fns.add(fn);
  return () => fns.delete(fn);
}

export function runLayouts() {
  for (const fn of fns) fn();
}
