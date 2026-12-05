export const clamp = (v: number, min = 0, max = 100) => Math.min(max, Math.max(min, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** 0..100 attribute -> -1..1 */
export const centered = (v: number) => (v - 50) / 50;
/** 0..100 attribute -> 0..1 */
export const unit = (v: number) => v / 100;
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

/**
 * e^x using only + - * /, so the result is bit-identical in every JavaScript
 * engine (Math.exp is implementation-approximated). Range-reduces by powers
 * of two, then sums a Taylor series; accurate to ~1e-15 relative.
 */
export function expExact(x: number): number {
  if (x > 700) return Infinity;
  if (x < -700) return 0;
  const LN2 = 0.6931471805599453;
  const k = Math.round(x / LN2);
  const r = x - k * LN2;
  let term = 1;
  let sum = 1;
  for (let i = 1; i <= 20; i++) {
    term = (term * r) / i;
    sum += term;
  }
  const scale = powInt(2, Math.abs(k));
  return k >= 0 ? sum * scale : sum / scale;
}

/** Hyperbolic tangent built on expExact, for the same reason. */
export function tanhExact(x: number): number {
  if (x > 20) return 1;
  if (x < -20) return -1;
  const e = expExact(2 * x);
  return (e - 1) / (e + 1);
}
