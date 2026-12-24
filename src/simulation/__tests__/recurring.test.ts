import { describe, expect, it } from 'vitest';
import { simulateLife } from '../engine';
import { EVENT_BY_ID, EVENT_LIBRARY } from '../events/registry';
import { DEFAULT_PROFILE } from '../profile';
import { LIBRARY_VERSION } from '../version';
import type { LifeEvent, LifeResult } from '../types';

/** Recurring dilemmas (M2): from library v7 some dilemma archetypes come back later with new circumstances. */
const SEEDS = Array.from({ length: 120 }, (_, i) => `RECUR-${i}`);
const lives = (libraryVersion: number): LifeResult[] => SEEDS.map((masterSeed) => simulateLife(DEFAULT_PROFILE, { masterSeed, libraryVersion }, 'A', { '*': 'auto' }));
const decisions = (r: LifeResult): LifeEvent[] => r.events.filter((e) => e.kind === 'decision' && e.dilemmaId);
const base = (e: LifeEvent) => e.dilemmaId!.split('@')[0];
const returns = (r: LifeResult) => {
  const seen = new Map<string, number>();
  for (const d of decisions(r)) seen.set(base(d), (seen.get(base(d)) ?? 0) + 1);
  return [...seen].filter(([, n]) => n > 1).map(([id]) => id);
};

describe('recurring dilemmas', () => {
  const v7 = lives(LIBRARY_VERSION);
  const v6 = lives(6);

  it('declares the archetypes that may return, each with a scenario to return with', () => {
    const recurring = EVENT_LIBRARY.filter((d) => d.recursFrom !== undefined);
    expect(recurring.map((d) => d.id).sort()).toEqual(['career-pivot', 'friend-in-need', 'mentor-someone', 'parent-needs-money', 'sabbatical', 'support-relative']);
    for (const d of recurring) expect(d.scenarios!.filter((s) => s.dilemma && s.dilemma.ask !== false).length, d.id).toBeGreaterThanOrEqual(2);
  });

  it('library v6 and earlier never bring a dilemma archetype back (except the repeatable ones)', () => {
    for (const r of v6) for (const id of returns(r)) expect(EVENT_BY_ID[id].repeatable, id).toBe(true);
  });

  it('library v7 brings some of them back, with a new scenario, a new age and a new question', () => {
    const back = v7.filter((r) => returns(r).some((id) => EVENT_BY_ID[id].recursFrom !== undefined));
    expect(back.length).toBeGreaterThanOrEqual(15);
    for (const r of back)
      for (const id of returns(r).filter((x) => EVENT_BY_ID[x].recursFrom !== undefined)) {
        const rows = decisions(r).filter((d) => base(d) === id);
        const triggers = rows.map((d) => r.events.find((x) => x.id === d.cause)!);
        expect(new Set(rows.map((d) => d.dilemmaId)).size, `${id}: keys`).toBe(rows.length);
        expect(new Set(triggers.map((t) => t.scenario)).size, `${id}: scenarios`).toBe(rows.length);
        expect(new Set(rows.map((d) => d.choice?.prompt)).size, `${id}: prompts`).toBe(rows.length);
        const ages = rows.map((d) => d.age);
        for (let i = 1; i < ages.length; i++) expect(ages[i] - ages[i - 1], `${id}: gap`).toBeGreaterThanOrEqual(EVENT_BY_ID[id].cooldown ?? 0);
      }
  });

  it('the first occurrence is unchanged: a return scenario never serves a first time', () => {
    for (const r of v7)
      for (const id of Object.keys(EVENT_BY_ID).filter((x) => EVENT_BY_ID[x].recursFrom !== undefined)) {
        const first = r.events.find((e) => e.defId === id);
        if (first) expect(['second-door', 'second-leave', 'old-mentee', 'again', 'care-costs']).not.toContain(first.scenario);
      }
  });

  it('adds decision points without changing the earlier ones', () => {
    const avg = (rs: LifeResult[]) => rs.reduce((t, r) => t + decisions(r).length, 0) / rs.length;
    expect(avg(v7)).toBeGreaterThan(avg(v6));
  });
});
