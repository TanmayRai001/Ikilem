import { describe, expect, it } from 'vitest';
import { simulateLife } from '../engine';
import { DEFAULT_PROFILE } from '../profile';
import type { LifeResult } from '../types';

/**
 * Tail test (risk R4): averages can look healthy while a minority of lives
 * pile misfortune into one decade. Measure the worst ten-year window of major
 * negative events across many lives, before (v5) and after (v6) damping.
 */
const SEEDS = Array.from({ length: 200 }, (_, i) => `TAIL-${i}`);
const lives = (libraryVersion: number): LifeResult[] => SEEDS.map((masterSeed) => simulateLife(DEFAULT_PROFILE, { masterSeed, libraryVersion }, 'A', { '*': 'auto' }));

/** Most major negative events in any window of ten consecutive ages. */
function worstDecade(r: LifeResult): number {
  const ages = r.events.filter((e) => e.tone === 'negative' && e.weight >= 0.7 && e.kind !== 'world').map((e) => e.age);
  let worst = 0;
  for (let a = 0; a <= 80; a++) worst = Math.max(worst, ages.filter((x) => x >= a && x < a + 10).length);
  return worst;
}

describe('misfortune clusters (R4)', () => {
  const before = lives(5).map(worstDecade);
  const after = lives(6).map(worstDecade);
  const count = (xs: number[], min: number) => xs.filter((x) => x >= min).length;

  it('v6 has fewer heavy-tailed lives than v5', () => {
    expect(count(after, 5)).toBeLessThan(count(before, 5));
    expect(Math.max(...after)).toBeLessThanOrEqual(Math.max(...before));
  });

  it('at most one life in fifty has five or more major misfortunes in a decade, and none has seven', () => {
    expect(count(after, 5) / SEEDS.length).toBeLessThanOrEqual(0.02);
    expect(Math.max(...after)).toBeLessThanOrEqual(6);
  });

  it('damping does not erase misfortune: most lives still meet some hardship', () => {
    expect(count(after, 1) / SEEDS.length).toBeGreaterThan(0.9);
  });
});
