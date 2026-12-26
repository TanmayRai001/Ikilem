import { describe, expect, it } from 'vitest';
import { simulatePair } from '../engine';
import { EVENT_BY_ID } from '../events/registry';
import { fingerprint } from '../persistence';
import { DEFAULT_PROFILE } from '../profile';
import { LIBRARY_VERSION } from '../version';

/**
 * Golden fingerprints for every event library version. A simulation created
 * with library vN must replay exactly, whatever is added later: new systems
 * that can change outcomes are gated on libraryVersion. If one of these fails,
 * either the change is a bug, or it is deliberate and needs an ENGINE_VERSION
 * bump with the fixtures regenerated and the reason explained in the PR.
 */
const GOLDEN: Record<number, Record<string, string>> = {
  1: { 'LEGACY-ONE': '80-3eekyg', 'LEGACY-TWO': '80-15uust2', 'LEGACY-THREE': '80-dl3ayz', 'LEGACY-FOUR': '80-m34tgh' },
  2: { 'LEGACY-ONE': '80-yyyri7', 'LEGACY-TWO': '80-i5bss9', 'LEGACY-THREE': '80-uztjcd', 'LEGACY-FOUR': '80-1lpvq7s' },
  3: { 'LEGACY-ONE': '80-niqals', 'LEGACY-TWO': '80-1clsquy', 'LEGACY-THREE': '80-1ykevcs', 'LEGACY-FOUR': '80-1dbpw5l' },
  4: { 'LEGACY-ONE': '80-18ixxbr', 'LEGACY-TWO': '80-ioa6y7', 'LEGACY-THREE': '80-4hbyd0', 'LEGACY-FOUR': '80-1lw2ewc' },
  5: { 'LEGACY-ONE': '80-y4olqq', 'LEGACY-TWO': '80-2yroel', 'LEGACY-THREE': '80-oyuh1u', 'LEGACY-FOUR': '80-1jutdky' },
  6: { 'LEGACY-ONE': '80-1s3pzzg', 'LEGACY-TWO': '80-17kj75w', 'LEGACY-THREE': '80-xo5s2w', 'LEGACY-FOUR': '80-ysonor' },
  7: { 'LEGACY-ONE': '80-1s3pzzg', 'LEGACY-TWO': '80-17kj75w', 'LEGACY-THREE': '80-xo5s2w', 'LEGACY-FOUR': '80-bxw6bn' },
  8: { 'LEGACY-ONE': '80-paw7e3', 'LEGACY-TWO': '80-1rmtrhr', 'LEGACY-THREE': '80-xo5s2w', 'LEGACY-FOUR': '80-1nalxpy' },
  9: { 'LEGACY-ONE': '80-1r10yoz', 'LEGACY-TWO': '80-zitezs', 'LEGACY-THREE': '80-xyiglv', 'LEGACY-FOUR': '80-1o0h06w' },
  10: { 'LEGACY-ONE': '80-3o6rmg', 'LEGACY-TWO': '80-bsbw6a', 'LEGACY-THREE': '80-k3e35l', 'LEGACY-FOUR': '80-2phbnz' },
  11: { 'LEGACY-ONE': '80-1bi9gjr', 'LEGACY-TWO': '80-1ni6gxy', 'LEGACY-THREE': '80-1sruzo9', 'LEGACY-FOUR': '80-1owk1py' },
};

const auto = { A: { '*': 'auto' }, B: { '*': 'auto' } } as const;
const run = (masterSeed: string, libraryVersion: number) => simulatePair(DEFAULT_PROFILE, { masterSeed, libraryVersion }, { A: { ...auto.A }, B: { ...auto.B } });

describe('legacy replay', () => {
  it('has a golden set for every library version up to the current one', () => {
    expect(Object.keys(GOLDEN).map(Number)).toEqual(Array.from({ length: LIBRARY_VERSION }, (_, i) => i + 1));
  });

  for (const [version, seeds] of Object.entries(GOLDEN))
    it(`library v${version} simulations replay exactly`, () => {
      for (const [seed, fp] of Object.entries(seeds)) expect(fingerprint(run(seed, Number(version))), `${seed} v${version}`).toBe(fp);
    });

  it('a library version never emits events from a later version', () => {
    for (const version of Object.keys(GOLDEN).map(Number))
      for (const seed of Object.keys(GOLDEN[version])) {
        const r = run(seed, version);
        for (const life of [r.A, r.B])
          for (const e of life.events) {
            const def = e.defId ? EVENT_BY_ID[e.defId] : undefined;
            if (def) expect(def.since ?? 1, `${e.defId} in ${seed} v${version}`).toBeLessThanOrEqual(version);
          }
      }
  });
});
