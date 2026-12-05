import { describe, expect, it } from 'vitest';
import { expExact, powInt, tanhExact } from '../math';

describe('engine-independent math', () => {
  it('powInt matches exact powers for whole exponents', () => {
    expect(powInt(2, 10)).toBe(1024);
    expect(powInt(0.5, 3)).toBe(0.125);
    expect(powInt(7, 0)).toBe(1);
    expect(powInt(1.165, 5)).toBeCloseTo(1.165 ** 5, 12);
  });

  it('expExact agrees with Math.exp to ~1e-14 relative', () => {
    for (let x = -30; x <= 30; x += 0.37) {
      const want = Math.exp(x);
      expect(Math.abs(expExact(x) - want) / want).toBeLessThan(1e-13);
    }
    expect(expExact(0)).toBe(1);
    expect(expExact(800)).toBe(Infinity);
    expect(expExact(-800)).toBe(0);
  });

  it('tanhExact agrees with Math.tanh and saturates', () => {
    for (let x = -6; x <= 6; x += 0.13) expect(Math.abs(tanhExact(x) - Math.tanh(x))).toBeLessThan(1e-13);
    expect(tanhExact(0)).toBe(0);
    expect(tanhExact(50)).toBe(1);
    expect(tanhExact(-50)).toBe(-1);
  });
});
