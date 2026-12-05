export const clamp = (v: number, min = 0, max = 100) => Math.min(max, Math.max(min, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** 0..100 attribute -> -1..1 */
export const centered = (v: number) => (v - 50) / 50;
/** 0..100 attribute -> 0..1 */
export const unit = (v: number) => v / 100;
export const logistic = (x: number) => 1 / (1 + Math.exp(-x));
export const round = (v: number, step = 1) => Math.round(v / step) * step;

/**
 * base^n for a whole number n, by repeated multiplication. Basic IEEE-754
 * arithmetic is identical in every JavaScript engine; Math.pow and `**` are
 * not guaranteed to be, and a one-ulp difference could flip a threshold and
 * break cross-browser replay.
 */
export function powInt(base: number, n: number): number {
  let v = 1;
  for (let i = 0; i < Math.round(n); i++) v *= base;
  return v;
}
