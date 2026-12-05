import { describe, expect, it } from 'vitest';
import { simulateLife, simulatePair } from '../engine';
import { createInitialState } from '../state';
import { DEFAULT_PROFILE, DEFAULT_SETTINGS, END_AGE } from '../profile';
import type { DecisionMap, Profile } from '../types';

const allAuto: DecisionMap = { '*': 'auto' };
const choose = (pick: 0 | 1): DecisionMap => ({ 'school-ends@18': pick ? 'work' : 'university', '*': 'auto' });

describe('simulation engine', () => {
  it('is deterministic for the same seed, profile and decisions', () => {
    const a = simulatePair(DEFAULT_PROFILE, DEFAULT_SETTINGS, { A: choose(0), B: choose(1) });
    const b = simulatePair(DEFAULT_PROFILE, DEFAULT_SETTINGS, { A: choose(0), B: choose(1) });
    expect(JSON.stringify(a)).toEqual(JSON.stringify(b));
  });

  it('produces different circumstances for a different seed', () => {
    const a = simulateLife(DEFAULT_PROFILE, DEFAULT_SETTINGS, 'A', allAuto);
    const b = simulateLife(DEFAULT_PROFILE, { ...DEFAULT_SETTINGS, masterSeed: 'OTHER-SEED' }, 'A', allAuto);
    expect(JSON.stringify(a.events)).not.toEqual(JSON.stringify(b.events));
  });

  it('starts both lives from an identical state, then lets them meet different situations', () => {
    const a = createInitialState(DEFAULT_PROFILE, 'ONE');
    expect(JSON.stringify(createInitialState(DEFAULT_PROFILE, 'TWO'))).toEqual(JSON.stringify(a));
    const r = simulatePair(DEFAULT_PROFILE, DEFAULT_SETTINGS, { A: {}, B: {} });
    expect(r.A.pending && r.B.pending).toBeTruthy();
  });

  it('keeps the two lives independent: identical decisions still lead to different lives', () => {
    const r = simulatePair(DEFAULT_PROFILE, DEFAULT_SETTINGS, { A: choose(0), B: choose(0) });
    expect(JSON.stringify(r.A.events.map((e) => e.title))).not.toEqual(JSON.stringify(r.B.events.map((e) => e.title)));
  });

  it('pauses at the first undecided dilemma', () => {
    const r = simulateLife(DEFAULT_PROFILE, DEFAULT_SETTINGS, 'A', {});
    expect(r.complete).toBe(false);
    expect(r.pending?.dilemmaId).toBe('school-ends@18');
    expect(r.pending?.options.length).toBeGreaterThanOrEqual(2);
  });

  it('keeps every metric within 0..100 and runs to the end age', () => {
    const r = simulateLife(DEFAULT_PROFILE, DEFAULT_SETTINGS, 'A', allAuto);
    expect(r.complete).toBe(true);
    expect(r.years.at(-1)?.age).toBe(END_AGE);
    for (const y of r.years) for (const v of Object.values(y.metrics)) expect(v).toBeGreaterThanOrEqual(0), expect(v).toBeLessThanOrEqual(100);
  });

  it('does not guarantee outcomes: entrepreneurship both succeeds and fails across seeds', () => {
    const outcomes = new Set<string>();
    for (let i = 0; i < 120; i++) {
      const risky: Profile = { ...DEFAULT_PROFILE, attributes: { ...DEFAULT_PROFILE.attributes, risk: 92, curiosity: 85, confidence: 80 } };
      const r = simulateLife(risky, { ...DEFAULT_SETTINGS, masterSeed: `S${i}` }, 'A', allAuto);
      const titles = r.events.map((e) => e.title);
      if (titles.includes('The company fails')) outcomes.add('failed');
      if (titles.some((t) => /^Sells (the company|for)/.test(t))) outcomes.add('sold');
      if (titles.includes('The company becomes established')) outcomes.add('established');
      if (titles.includes('The company stalls')) outcomes.add('stalled');
    }
    expect(outcomes.size).toBeGreaterThanOrEqual(3);
  });

  it('luck tilts but never decides', () => {
    const run = (luck: number) => {
      const p: Profile = { ...DEFAULT_PROFILE, attributes: { ...DEFAULT_PROFILE.attributes, luck } };
      let sum = 0;
      let min = Infinity;
      let max = -Infinity;
      for (let i = 0; i < 80; i++) {
        const r = simulateLife(p, { ...DEFAULT_SETTINGS, masterSeed: `L${i}` }, 'A', allAuto);
        const f = r.years.at(-1)!.metrics.financial;
        sum += f;
        min = Math.min(min, f);
        max = Math.max(max, f);
      }
      return { mean: sum / 80, min, max };
    };
    const lucky = run(95);
    const unlucky = run(5);
    expect(lucky.mean).toBeGreaterThan(unlucky.mean);
    expect(unlucky.max).toBeGreaterThan(lucky.min); // overlap: no guarantees
  });
});
