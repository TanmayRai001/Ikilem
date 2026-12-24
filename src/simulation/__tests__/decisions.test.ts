import { describe, expect, it } from 'vitest';
import { simulateLife } from '../engine';
import { decisionAge, reviseDecision } from '../decisions';
import { DEFAULT_PROFILE, DEFAULT_SETTINGS } from '../profile';
import { SKIP_EVENT, type DecisionMap } from '../types';

describe('decisionAge', () => {
  it('reads the age from archetype@age keys only', () => {
    expect(decisionAge('school-ends@18')).toBe(18);
    expect(decisionAge('*')).toBeNull();
    expect(decisionAge('odd@x')).toBeNull();
  });
});

describe('reviseDecision (M6)', () => {
  const decisions: DecisionMap = { '*': 'auto', 'a@10': 'x', 'b@18': 'y', 'c@18': 'z', 'd@30': 'w', 'e@40': SKIP_EVENT };

  it('removes the revised decision and every strictly later one', () => {
    expect(reviseDecision(decisions, 'b@18')).toEqual({ '*': 'auto', 'a@10': 'x', 'c@18': 'z', 'e@40': SKIP_EVENT });
  });

  it('keeps earlier decisions, other decisions at the same age, the default and skip markers', () => {
    const next = reviseDecision(decisions, 'a@10');
    expect(next['*']).toBe('auto');
    expect(next['e@40']).toBe(SKIP_EVENT);
    expect(Object.keys(reviseDecision(decisions, 'd@30')).sort()).toEqual(['*', 'a@10', 'b@18', 'c@18', 'e@40']);
  });

  it('does not change its input and tolerates keys it does not know', () => {
    const copy = { ...decisions };
    reviseDecision(decisions, 'b@18');
    expect(decisions).toEqual(copy);
    expect(reviseDecision(decisions, 'unknown')).toEqual(decisions);
  });

  it('after a revision the life replays the way a fresh run with only the kept decisions does', () => {
    const settings = { ...DEFAULT_SETTINGS, masterSeed: 'REVISE-1' };
    const auto: DecisionMap = { '*': 'auto' };
    const first = simulateLife(DEFAULT_PROFILE, settings, 'A', auto);
    const asked = first.events.filter((e) => e.kind === 'decision' && e.dilemmaId);
    expect(asked.length).toBeGreaterThanOrEqual(3);
    const mid = asked[1].dilemmaId!;
    const full: DecisionMap = { ...auto };
    for (const e of asked) full[e.dilemmaId!] = e.optionId!;
    const revised = reviseDecision(full, mid);
    const midAge = decisionAge(mid)!;
    for (const k of Object.keys(revised)) if (k !== '*') expect(decisionAge(k)!).toBeLessThan(midAge);
    // Everything before the revised age is identical to the original life.
    const replay = simulateLife(DEFAULT_PROFILE, settings, 'A', revised);
    const before = (r: typeof first) => r.events.filter((e) => e.age < midAge).map((e) => `${e.id}:${e.title}`);
    expect(before(replay)).toEqual(before(first));
  });
});
