export const clamp = (v: number, min = 0, max = 100) => Math.min(max, Math.max(min, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** 0..100 attribute -> -1..1 */
export const centered = (v: number) => (v - 50) / 50;
/** 0..100 attribute -> 0..1 */
export const unit = (v: number) => v / 100;
export const logistic = (x: number) => 1 / (1 + Math.exp(-x));
export const round = (v: number, step = 1) => Math.round(v / step) * step;
