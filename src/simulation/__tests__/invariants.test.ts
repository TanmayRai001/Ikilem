import { describe, expect, it } from 'vitest';
import { simulatePair } from '../engine';
import { DEFAULT_PROFILE, DEFAULT_SETTINGS, END_AGE } from '../profile';
import type { LifeState, Profile } from '../types';

/** State invariants that must hold every year of every life, across varied characters. */
const BOUNDED: (keyof LifeState)[] = ['health', 'stress', 'growth', 'social', 'family', 'mood', 'motivation', 'coping', 'caregiving', 'academics', 'expectation', 'satisfaction'];

const variants: Profile[] = [
  DEFAULT_PROFILE,
  { ...DEFAULT_PROFILE, household: { income: 'struggling', structure: 'single' }, childhood: { ...DEFAULT_PROFILE.childhood, support: 'low', social: 'difficult', education: 'limited' } },
  { ...DEFAULT_PROFILE, household: { income: 'affluent', structure: 'two' }, childhood: { ...DEFAULT_PROFILE.childhood, expectations: 'strong', exposure: 'wide' }, luck: 'random' },
  { ...DEFAULT_PROFILE, attributes: Object.fromEntries(Object.keys(DEFAULT_PROFILE.attributes).map((k) => [k, 0])) as Profile['attributes'] },
  { ...DEFAULT_PROFILE, attributes: Object.fromEntries(Object.keys(DEFAULT_PROFILE.attributes).map((k) => [k, 100])) as Profile['attributes'] },
];

describe('state invariants', () => {
  it('stays finite and in range for extreme and ordinary characters', () => {
    for (const [vi, profile] of variants.entries())
      for (let i = 0; i < 8; i++) {
        const r = simulatePair(profile, { ...DEFAULT_SETTINGS, masterSeed: `INV-${vi}-${i}` }, { A: { '*': 'auto' }, B: { '*': 'auto' } });
        expect(r.complete).toBe(true);
        for (const life of [r.A, r.B]) {
          expect(life.years.map((y) => y.age)).toEqual(Array.from({ length: END_AGE + 1 }, (_, a) => a));
          for (const y of life.years) {
            const s = y.state;
            for (const k of BOUNDED) {
              const v = s[k] as number;
              expect(Number.isFinite(v), `${k} at ${y.age}`).toBe(true);
              expect(v, `${k} at ${y.age}`).toBeGreaterThanOrEqual(0);
              expect(v, `${k} at ${y.age}`).toBeLessThanOrEqual(100);
            }
            for (const [k, v] of Object.entries(s.traits)) expect(v >= 0 && v <= 100, `trait ${k} at ${y.age}`).toBe(true);
            for (const v of [s.savings, s.debt, s.income, y.netWorth]) expect(Number.isFinite(v)).toBe(true);
            expect(s.debt).toBeGreaterThanOrEqual(0);
            expect(s.children).toBeGreaterThanOrEqual(0);
            for (const m of Object.values(y.metrics)) expect(m >= 0 && m <= 100).toBe(true);
          }
        }
      }
  });

  it('runs a full pair to 80 fast enough to recompute on every step', () => {
    const t = performance.now();
    for (let i = 0; i < 10; i++) simulatePair(DEFAULT_PROFILE, { ...DEFAULT_SETTINGS, masterSeed: `PERF-${i}` }, { A: { '*': 'auto' }, B: { '*': 'auto' } });
    const per = (performance.now() - t) / 10;
    console.log(`full pair 0→80: ${per.toFixed(1)} ms`);
    expect(per).toBeLessThan(150);
  });
});
