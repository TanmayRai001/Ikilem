/**
 * Smallest end-to-end demonstration of the engine's core guarantee:
 *   one identical character + different seeds  → different lives
 *   the same character + the same seed + same decisions → the identical life
 * Run `npm run demo` to print both lives.
 */
import { describe, expect, it } from 'vitest';
import { simulateLife, simulatePair } from '../engine';
import { createInitialState } from '../state';
import { streamsFor } from '../seed';
import { fingerprint } from '../persistence';
import { decisionLog } from '../contracts';
import { DEFAULT_PROFILE, DEFAULT_SETTINGS, END_AGE } from '../profile';
import { money } from '../format';
import type { DecisionMap, LifeResult, Profile } from '../types';

const CHARACTER: Profile = structuredClone(DEFAULT_PROFILE);
const LET_THEM_DECIDE: DecisionMap = { '*': 'auto' };
const settings = (masterSeed: string) => ({ ...DEFAULT_SETTINGS, masterSeed });
const live = (seed: string) => simulateLife(CHARACTER, settings(seed), 'A', LET_THEM_DECIDE);
const story = (r: LifeResult) => r.events.filter((e) => e.kind !== 'reaction' && (e.kind === 'decision' || e.weight >= 0.5)).map((e) => `${String(e.age).padStart(2)}  ${e.title}`);

function print(label: string, r: LifeResult) {
  const end = r.years.at(-1)!;
  console.log(
    [
      `\n── ${label} ─────────────────────────────`,
      ...story(r).slice(0, 18),
      story(r).length > 18 ? `    … ${story(r).length - 18} more` : '',
      `At ${end.age}: ${end.state.title}; ${money(end.netWorth)}; ${end.state.relationship.status}; ${end.state.children} children`,
    ].filter(Boolean).join('\n'),
  );
}

describe('prototype: identical characters, different seeds', () => {
  const one = live('ALPHA-0001');
  const two = live('BRAVO-0002');

  it('starts both from exactly the same person', () => {
    const a = createInitialState(CHARACTER, streamsFor('ALPHA-0001').master);
    const b = createInitialState(CHARACTER, streamsFor('BRAVO-0002').master);
    // Luck is set by hand here, so the seed plays no part in the starting state.
    expect(JSON.stringify(a)).toEqual(JSON.stringify(b));
  });

  it('produces different lives from different seeds', () => {
    print('Seed ALPHA-0001', one);
    print('Seed BRAVO-0002', two);
    expect(one.complete && two.complete).toBe(true);
    expect(one.years.at(-1)!.age).toBe(END_AGE);
    expect(story(one)).not.toEqual(story(two));
    expect(fingerprint({ A: one, B: one, world: [], age: END_AGE, pending: [], complete: true })).not.toEqual(
      fingerprint({ A: two, B: two, world: [], age: END_AGE, pending: [], complete: true }),
    );
  });

  it('reproduces each life exactly from its seed', () => {
    expect(JSON.stringify(live('ALPHA-0001'))).toEqual(JSON.stringify(one));
    expect(JSON.stringify(live('BRAVO-0002'))).toEqual(JSON.stringify(two));
  });

  it('under one master seed, Life A and Life B also diverge, and each replays exactly', () => {
    const run = () => simulatePair(CHARACTER, settings('PAIR-0003'), { A: LET_THEM_DECIDE, B: LET_THEM_DECIDE });
    const r = run();
    expect(story(r.A)).not.toEqual(story(r.B));
    expect(fingerprint(run())).toEqual(fingerprint(r));
    expect(decisionLog(r.A).every((d) => d.mode === 'character')).toBe(true);
  });

  it('the same seed with a different decision changes only that life, from that point on', () => {
    const base = simulatePair(CHARACTER, settings('PAIR-0003'), { A: LET_THEM_DECIDE, B: LET_THEM_DECIDE });
    const chosen = decisionLog(base.A).find((d) => d.key.startsWith('school-ends'));
    expect(chosen).toBeDefined();
    const other = chosen!.optionId === 'university' ? 'work' : 'university';
    const changed = simulatePair(CHARACTER, settings('PAIR-0003'), { A: { ...LET_THEM_DECIDE, [chosen!.key]: other }, B: LET_THEM_DECIDE });
    expect(JSON.stringify(changed.B)).toEqual(JSON.stringify(base.B));
    const before = (r: LifeResult) => JSON.stringify(r.events.filter((e) => e.age < chosen!.age));
    expect(before(changed.A)).toEqual(before(base.A));
    expect(story(changed.A)).not.toEqual(story(base.A));
  });
});
