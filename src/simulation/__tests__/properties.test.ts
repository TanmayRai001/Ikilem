import { describe, expect, it } from 'vitest';
import { simulateLife } from '../engine';
import { generateWorld } from '../world';
import { fingerprint } from '../persistence';
import { Rng } from '../rng';
import { DEFAULT_PROFILE, END_AGE } from '../profile';
import { LIBRARY_VERSION } from '../version';
import { streamsFor } from '../seed';
import type { DecisionMap, LifeId, LifeResult, Profile, SimulationSettings } from '../types';

/**
 * Property-based checks. Cases are generated from a seeded Rng (no extra
 * dependency), so a failure names its case number and reproduces exactly.
 */
const CASES = 12;
const LEVEL3 = ['low', 'moderate', 'high'] as const;

function randomProfile(r: Rng): Profile {
  const attributes = Object.fromEntries(Object.keys(DEFAULT_PROFILE.attributes).map((k) => [k, r.chance(0.2) ? r.pick([0, 100]) : r.int(0, 100)])) as Profile['attributes'];
  return {
    ...DEFAULT_PROFILE,
    setting: r.pick(['rural', 'town', 'suburb', 'city'] as const),
    household: { income: r.pick(['struggling', 'lower-middle', 'middle', 'affluent'] as const), structure: r.pick(['two', 'single', 'extended', 'grandparents', 'foster'] as const) },
    childhood: {
      support: r.pick(LEVEL3),
      involvement: r.pick(LEVEL3),
      expectations: r.pick(['none', 'gentle', 'strong'] as const),
      education: r.pick(['limited', 'standard', 'excellent'] as const),
      social: r.pick(['difficult', 'ordinary', 'nurturing'] as const),
      exposure: r.pick(['narrow', 'some', 'wide'] as const),
    },
    attributes,
    luck: r.pick(['set', 'random'] as const),
    value: r.pick(['security', 'achievement', 'connection', 'freedom'] as const),
  };
}

function randomSettings(r: Rng, n: number): SimulationSettings {
  return {
    masterSeed: `PROP-${n}`,
    libraryVersion: r.int(1, LIBRARY_VERSION),
    eventFrequency: r.pick(['quiet', 'balanced', 'eventful'] as const),
    controls: { unpredictability: r.pick(['low', 'normal', 'high'] as const), decisionFrequency: r.pick(['fewer', 'normal', 'more'] as const) },
  };
}

/** Plays a whole life, answering every dilemma with a random option (or leaving it to the character). */
function playRandomly(profile: Profile, settings: SimulationSettings, life: LifeId, r: Rng): { result: LifeResult; decisions: DecisionMap } {
  const world = generateWorld(streamsFor(settings.masterSeed).worldKey, 0, END_AGE, profile.setting);
  const decisions: DecisionMap = {};
  for (let guard = 0; guard < 500; guard++) {
    const result = simulateLife(profile, settings, life, decisions, END_AGE, world);
    if (result.complete || !result.pending) return { result, decisions };
    decisions[result.pending.dilemmaId] = r.chance(0.2) ? 'auto' : r.pick(result.pending.options).id;
  }
  throw new Error('life never completed');
}

describe('properties over random characters and decisions', () => {
  for (let n = 0; n < CASES; n++)
    it(`case ${n}: invariants hold and the life replays identically`, () => {
      const r = new Rng(`properties/${n}`);
      const profile = randomProfile(r);
      const settings = randomSettings(r, n);
      const life: LifeId = n % 2 ? 'B' : 'A';
      const { result, decisions } = playRandomly(profile, settings, life, r);
      const label = `case ${n} v${settings.libraryVersion} ${life}`;

      expect(result.complete, label).toBe(true);
      expect(result.years.map((y) => y.age), label).toEqual(Array.from({ length: END_AGE + 1 }, (_, a) => a));

      for (const y of result.years) {
        const s = y.state;
        for (const k of ['health', 'stress', 'growth', 'social', 'family', 'mood', 'motivation', 'coping', 'caregiving', 'academics', 'expectation', 'satisfaction'] as const)
          expect(s[k] >= 0 && s[k] <= 100, `${label}: ${k}=${s[k]} at ${y.age}`).toBe(true);
        for (const [k, v] of Object.entries(s.traits)) expect(v >= 0 && v <= 100, `${label}: trait ${k}=${v} at ${y.age}`).toBe(true);
        for (const v of [s.savings, s.debt, s.income, y.netWorth]) expect(Number.isFinite(v), `${label}: money at ${y.age}`).toBe(true);
        expect(s.debt, label).toBeGreaterThanOrEqual(0);
        expect(Number.isInteger(s.children) && s.children >= 0, `${label}: children at ${y.age}`).toBe(true);
        for (const [k, v] of Object.entries(y.metrics)) expect(v >= 0 && v <= 100, `${label}: metric ${k}=${v} at ${y.age}`).toBe(true);
      }

      const ids = new Set<string>();
      for (const e of result.events) {
        expect(ids.has(e.id), `${label}: duplicate event id ${e.id}`).toBe(false);
        ids.add(e.id);
        expect(e.age >= 0 && e.age <= END_AGE, `${label}: event age`).toBe(true);
        if (e.cause) {
          expect(ids.has(e.cause), `${label}: ${e.id} cites ${e.cause}, which is not an earlier event`).toBe(true);
        }
      }

      // Same inputs, same life.
      const again = simulateLife(profile, settings, life, decisions, END_AGE, generateWorld(streamsFor(settings.masterSeed).worldKey, 0, END_AGE, profile.setting));
      expect(again.events.map((e) => e.id), label).toEqual(result.events.map((e) => e.id));
      expect(fingerprint({ age: END_AGE, A: result, B: result } as never), label).toBe(fingerprint({ age: END_AGE, A: again, B: again } as never));
    });
});
