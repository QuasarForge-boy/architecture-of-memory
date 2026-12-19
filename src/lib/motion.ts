/* Easing, interpolation and the motion preference. */

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const invLerp = (a: number, b: number, v: number) => clamp((v - a) / (b - a));
export const map = (v: number, a: number, b: number, c: number, d: number) => lerp(c, d, invLerp(a, b, v));
export const smooth = (t: number) => t * t * (3 - 2 * t);
export const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
export const easeInCubic = (t: number) => t * t * t;
export const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeOutExpo = (t: number) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
export const easeInOutQuart = (t: number) => (t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2);

/** Frame-rate independent approach to a target. */
export const damp = (cur: number, target: number, lambda: number, dt: number) =>
  lerp(cur, target, 1 - Math.exp(-lambda * dt));

const KEY = 'aom-motion';
const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
let override: boolean | null = null;
try {
  const v = localStorage.getItem(KEY);
  override = v === null ? null : v === 'off';
} catch {
  /* storage unavailable */
}
const listeners = new Set<(reduced: boolean) => void>();

function apply() {
  const reduced = override ?? mq.matches;
  document.documentElement.classList.toggle('reduced', reduced);
  for (const cb of listeners) cb(reduced);
}

export const motion = {
  get reduced() {
    return override ?? mq.matches;
  },
  /** null returns to the system preference */
  set(on: boolean | null) {
    override = on === null ? null : !on;
    try {
      if (on === null) localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, on ? 'on' : 'off');
    } catch {
      /* storage unavailable */
    }
    apply();
  },
  onChange(cb: (reduced: boolean) => void) {
    listeners.add(cb);
    return () => listeners.delete(cb);
  },
};

mq.addEventListener('change', apply);
apply();
