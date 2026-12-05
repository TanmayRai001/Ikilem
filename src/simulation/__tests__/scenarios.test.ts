import { describe, expect, it } from 'vitest';
import { simulateLife } from '../engine';
import { consequencesOf, followOns } from '../explain';
import { DEFAULT_PROFILE, DEFAULT_SETTINGS, START_AGE } from '../profile';
import type { DecisionMap, Profile } from '../types';

const allAuto: DecisionMap = { '*': 'auto' };
const profiles: Record<string, Profile> = {
  favoured: { ...DEFAULT_PROFILE, attributes: { ...DEFAULT_PROFILE.attributes, intelligence: 85, discipline: 80, luck: 85 }, household: { ...DEFAULT_PROFILE.household, income: 'affluent' } },
  disadvantaged: { ...DEFAULT_PROFILE, attributes: { ...DEFAULT_PROFILE.attributes, intelligence: 35, discipline: 30, luck: 15, steadiness: 25 }, household: { ...DEFAULT_PROFILE.household, income: 'struggling' } },
  gambler: { ...DEFAULT_PROFILE, attributes: { ...DEFAULT_PROFILE.attributes, risk: 95, confidence: 85, curiosity: 90 } },
};

describe('scenarios across profiles and seeds', () => {
  it('produces successful, unsuccessful and unpredictable trajectories', () => {
    const titles = new Set<string>();
    const finals: number[] = [];
    for (const p of Object.values(profiles)) {
      for (let i = 0; i < 40; i++) {
        const r = simulateLife(p, { ...DEFAULT_SETTINGS, masterSeed: `SC${i}` }, 'A', allAuto);
        r.events.forEach((e) => titles.add(e.title));
        finals.push(r.years.at(-1)!.metrics.financial);
      }
    }
    const all = [...titles].join('\n');
    for (const t of [/^Sells (the company|for)/m, /^The company fails/m, /^(Divorce|A bitter divorce|Ends the marriage)/m, /^Laid off|^Let go/m, /inheritance|estate is settled|leaves them money/im]) expect(all).toMatch(t);
    expect(Math.max(...finals) - Math.min(...finals)).toBeGreaterThan(40);
  });

  it('every event carries explanation data the interface can show', () => {
    const r = simulateLife(profiles.gambler, DEFAULT_SETTINGS, 'A', allAuto);
    for (const e of r.events) {
      expect(Array.isArray(e.factors)).toBe(true);
      if (e.kind === 'outcome') expect(e.factors!.some((f) => f.kind === 'decision')).toBe(true);
      if (e.age > START_AGE) expect(consequencesOf(r, e)).not.toBeNull();
      expect(() => followOns(r, e)).not.toThrow();
    }
  });
});
