import { describe, expect, it } from 'vitest';
import { simulateLife } from '../engine';
import { EVENT_LIBRARY } from '../events/registry';
import { DEFAULT_PROFILE } from '../profile';
import { LIBRARY_VERSION } from '../version';

/** The content batches written for one stage of life: later life (library v10) and early adulthood (v11). */
const BATCHES = [{ version: 10, name: 'later life', ages: [58, 80] }, { version: 11, name: 'early adulthood', ages: [18, 32] }] as const;
const lives = Array.from({ length: 200 }, (_, i) => simulateLife(DEFAULT_PROFILE, { masterSeed: `STAGE-${i}`, libraryVersion: LIBRARY_VERSION }, 'A', { '*': 'auto' }));

for (const { version, name, ages } of BATCHES)
  describe(`${name} (library v${version})`, () => {
    const batch = EVENT_LIBRARY.filter((d) => d.since === version);

    it('adds five archetypes for that age, each with two or more questions', () => {
      expect(batch).toHaveLength(5);
      for (const d of batch) {
        expect(d.ages[0], d.id).toBeGreaterThanOrEqual(ages[0]);
        expect(d.ages[1], d.id).toBeLessThanOrEqual(ages[1]);
        expect(d.scenarios!.filter((s) => s.dilemma).length, d.id).toBeGreaterThanOrEqual(2);
      }
    });

    it('brings every scenario into some lives, and no archetype into most', () => {
      for (const d of batch) {
        const drawn = lives.flatMap((r) => r.events.filter((e) => e.defId === d.id));
        for (const s of d.scenarios!) expect(drawn.some((e) => e.scenario === s.id), `${d.id}:${s.id}`).toBe(true);
        expect(lives.filter((r) => r.events.some((e) => e.defId === d.id)).length / lives.length, d.id).toBeLessThan(0.5);
      }
    });
  });
