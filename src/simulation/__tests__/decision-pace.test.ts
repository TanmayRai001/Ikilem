import { describe, expect, it } from 'vitest';
import { simulateLife } from '../engine';
import { DEFAULT_PROFILE, DEFAULT_SETTINGS } from '../profile';
import type { LifeResult, SimulationSettings } from '../types';

/** Library v9 raised the pace of decisions from about 15 to about 17 a life. */
const lives = (patch: Partial<SimulationSettings>, n = 60): LifeResult[] =>
  Array.from({ length: n }, (_, i) => simulateLife(DEFAULT_PROFILE, { ...DEFAULT_SETTINGS, ...patch, masterSeed: `PACE-${i}` }, 'A', { '*': 'auto' }));
const ages = (r: LifeResult) => r.events.filter((e) => e.kind === 'decision').map((e) => e.age);
const perLife = (rs: LifeResult[]) => rs.reduce((n, r) => n + ages(r).length, 0) / rs.length;
/** Stretches of ten years or more between two decisions, per life. */
const longGaps = (rs: LifeResult[]) => rs.reduce((n, r) => n + ages(r).filter((a, i, all) => i > 0 && a - all[i - 1] >= 10).length, 0) / rs.length;

describe('the pace of decisions', () => {
  const now = lives({});
  const v8 = lives({ libraryVersion: 8 });

  it('averages about 17 decisions a life, up from about 15', () => {
    expect(perLife(now)).toBeGreaterThan(16);
    expect(perLife(now)).toBeLessThan(18.5);
    expect(perLife(v8)).toBeLessThan(16);
  });

  it('leaves few long stretches without a decision', () => {
    expect(longGaps(now)).toBeLessThan(longGaps(v8));
    expect(longGaps(now)).toBeLessThan(0.2);
  });

  it('keeps the frequency settings in order', () => {
    const fewer = perLife(lives({ controls: { decisionFrequency: 'fewer' } }, 30));
    const more = perLife(lives({ controls: { decisionFrequency: 'more' } }, 30));
    expect(fewer).toBeLessThan(perLife(now));
    expect(more).toBeGreaterThan(perLife(now));
  });
});
