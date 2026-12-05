import { describe, expect, it } from 'vitest';
import { simulatePair } from '../engine';
import { fingerprint } from '../persistence';
import { DEFAULT_PROFILE } from '../profile';

/**
 * Regression guard: simulations created with event library v4 must replay
 * exactly, whatever is added for later library versions. New systems that can
 * change outcomes are gated on libraryVersion >= 5.
 */
const V4: Record<string, string> = {
  'LEGACY-ONE': '80-18ixxbr',
  'LEGACY-TWO': '80-ioa6y7',
  'LEGACY-THREE': '80-4hbyd0',
  'LEGACY-FOUR': '80-1lw2ewc',
};

describe('legacy replay', () => {
  it('library v4 simulations replay exactly', () => {
    for (const [seed, fp] of Object.entries(V4)) {
      const r = simulatePair(DEFAULT_PROFILE, { masterSeed: seed, libraryVersion: 4 }, { A: { '*': 'auto' }, B: { '*': 'auto' } });
      expect(fingerprint(r), seed).toBe(fp);
    }
  });
});
