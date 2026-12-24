import { describe, expect, it } from 'vitest';
import { simulateLife, simulatePair } from '../engine';
import { EVENT_BY_ID, EVENT_LIBRARY } from '../events/registry';
import { DEFAULT_PROFILE, DEFAULT_SETTINGS } from '../profile';
import { seedReport, similarity } from '../report';
import type { DecisionMap, EventFrequency, LifeResult } from '../types';

const AUTO: DecisionMap = { '*': 'auto' };
const SEEDS = Array.from({ length: 30 }, (_, i) => `VARIETY-${(i * 104729) % 999983}`);
const pairs = SEEDS.map((seed) => simulatePair(DEFAULT_PROFILE, { ...DEFAULT_SETTINGS, masterSeed: seed }, { A: AUTO, B: AUTO }));
const lives: LifeResult[] = pairs.flatMap((p) => [p.A, p.B]);
const dilemmaKeys = (r: LifeResult) => r.events.filter((e) => e.kind === 'decision').map((e) => e.dilemmaId!.split('@')[0]);
const sequence = (r: LifeResult) => r.events.filter((e) => e.defId).map((e) => `${e.age}:${e.defId}:${e.scenario}`);

describe('scenario engine: seed-driven variety (30 seeds, 60 lives)', () => {
  it('has a library of at least 150 archetypes, each with concrete scenarios', () => {
    expect(EVENT_LIBRARY.length).toBeGreaterThanOrEqual(150);
    const withVariants = EVENT_LIBRARY.filter((d) => (d.scenarios?.length ?? 0) >= 2).length;
    expect(withVariants / EVENT_LIBRARY.length).toBeGreaterThan(0.8);
    const withDilemmas = EVENT_LIBRARY.filter((d) => d.scenarios?.some((s) => s.dilemma) || d.response?.ask).length;
    expect(withDilemmas).toBeGreaterThanOrEqual(45);
  });

  it('different seeds produce different event sequences and different dilemmas', () => {
    expect(new Set(lives.map((r) => sequence(r).join('|'))).size).toBe(lives.length);
    let total = 0;
    let n = 0;
    for (let i = 0; i < lives.length; i++)
      for (let j = i + 1; j < lives.length; j++) {
        total += similarity(dilemmaKeys(lives[i]), dilemmaKeys(lives[j]));
        n++;
      }
    expect(total / n).toBeLessThan(0.35); // on average lives share few of the same dilemmas
    // No dilemma is universal: even the most common appears in a minority of lives (school-ends aside).
    const share = new Map<string, number>();
    for (const r of lives) for (const k of new Set(dilemmaKeys(r))) share.set(k, (share.get(k) ?? 0) + 1);
    for (const [k, v] of share) if (k !== 'school-ends') expect(v / lives.length, k).toBeLessThan(0.65);
    expect(share.size).toBeGreaterThanOrEqual(35);
  });

  it('the same seed and decisions reproduce exactly the same lives', () => {
    for (const seed of SEEDS.slice(0, 6)) {
      const a = simulatePair(DEFAULT_PROFILE, { ...DEFAULT_SETTINGS, masterSeed: seed }, { A: AUTO, B: AUTO });
      const b = simulatePair(DEFAULT_PROFILE, { ...DEFAULT_SETTINGS, masterSeed: seed }, { A: AUTO, B: AUTO });
      expect(JSON.stringify(a)).toEqual(JSON.stringify(b));
    }
  });

  it('never asks the same dilemma twice in a life, and never repeats question wording', () => {
    for (const r of lives) {
      const decisions = r.events.filter((e) => e.kind === 'decision');
      const scenarios = decisions.map((d) => r.events.find((x) => x.id === d.cause)).map((t) => `${t?.defId}:${t?.scenario}`);
      expect(new Set(scenarios).size).toBe(scenarios.length);
      const prompts = decisions.map((d) => d.choice?.prompt);
      expect(new Set(prompts).size).toBe(prompts.length);
      // Each archetype that asks is asked at most once unless it is repeatable or may return (recursFrom).
      const asked = new Map<string, number>();
      for (const d of decisions) asked.set(d.dilemmaId!.split('@')[0], (asked.get(d.dilemmaId!.split('@')[0]) ?? 0) + 1);
      for (const [id, n] of asked) if (!EVENT_BY_ID[id]?.repeatable && EVENT_BY_ID[id]?.recursFrom === undefined) expect(n, id).toBe(1);
    }
  });

  it('dilemmas emerge from circumstances: every decision follows its triggering situation', () => {
    for (const r of lives)
      for (const d of r.events.filter((e) => e.kind === 'decision')) {
        const trigger = r.events.find((x) => x.id === d.cause);
        expect(trigger, d.title).toBeDefined();
        expect(trigger!.age).toBe(d.age);
        expect(trigger!.defId).toBe(d.dilemmaId!.split('@')[0]);
      }
  });

  it('respects prerequisites for the situations most likely to be nonsensical', () => {
    const stateBefore = (r: LifeResult, age: number) => r.years.find((y) => y.age === age - 1)?.state;
    for (const r of lives)
      for (const e of r.events.filter((x) => x.defId)) {
        const s = stateBefore(r, e.age);
        if (!s) continue;
        switch (e.defId) {
          case 'marriage-proposal':
          case 'drifting-apart':
            expect(e.age).toBeGreaterThanOrEqual(18);
            break;
          case 'sudden-dismissal':
          case 'major-promotion':
          case 'credit-stolen':
            expect(e.age).toBeGreaterThanOrEqual(16);
            break;
          case 'cofounder-leaves':
          case 'acquisition-offer':
          case 'partner-criminal-links':
            expect(r.events.some((x) => x.age <= e.age && /company|business/i.test(x.title) && x.kind !== 'chance') || s.track === 'founder').toBe(true);
            break;
          case 'old-flame':
            expect(r.events.some((x) => x.age < e.age && x.domain === 'relationships')).toBe(true);
            break;
        }
        if (e.age < 16) expect(['relationships', 'career', 'financial'].includes(e.category!) && /marr|divorce|fired|promot|lottery/i.test(e.title)).toBe(false);
      }
    // A lottery win happens at most once in any life.
    for (const r of lives) expect(r.events.filter((e) => e.defId === 'lottery-win').length).toBeLessThanOrEqual(1);
  });

  it('includes positive and negative circumstances in every life', () => {
    for (const r of lives) {
      expect(r.events.some((e) => e.defId && e.tone === 'positive')).toBe(true);
      expect(r.events.some((e) => e.defId && e.tone === 'negative')).toBe(true);
    }
  });

  it('a different decision changes what follows', () => {
    let changed = 0;
    for (const p of pairs.slice(0, 10)) {
      const d = p.A.events.find((e) => e.kind === 'decision' && e.choice && e.choice.options.length > 1)!;
      const other = d.choice!.options.find((o) => o.id !== d.optionId)!.id;
      const seed = SEEDS[pairs.indexOf(p)];
      const alt = simulateLife(DEFAULT_PROFILE, { ...DEFAULT_SETTINGS, masterSeed: seed }, 'A', { ...AUTO, [d.dilemmaId!]: other });
      const later = (r: LifeResult) => JSON.stringify(r.years.filter((y) => y.age >= d.age).map((y) => y.state));
      if (later(alt) !== later(p.A)) changed++;
      // Everything before the decision is untouched.
      expect(JSON.stringify(alt.events.filter((e) => e.age < d.age))).toEqual(JSON.stringify(p.A.events.filter((e) => e.age < d.age)));
    }
    expect(changed).toBe(10);
    // Turning-point decisions reshape the rest of the life, not just the moment.
    let reshaped = 0;
    for (const [i, p] of pairs.slice(0, 10).entries()) {
      const d = p.A.events.find((e) => e.kind === 'decision' && e.dilemmaId?.startsWith('school-ends'))!;
      const other = d.choice!.options.find((o) => o.id !== d.optionId)!.id;
      const alt = simulateLife(DEFAULT_PROFILE, { ...DEFAULT_SETTINGS, masterSeed: SEEDS[i] }, 'A', { ...AUTO, [d.dilemmaId!]: other });
      if (sequence(alt).join('|') !== sequence(p.A).join('|')) reshaped++;
    }
    expect(reshaped).toBeGreaterThanOrEqual(8);
  });

  it('keeps Life A and Life B independent', () => {
    for (const p of pairs) expect(sequence(p.A).join('|')).not.toEqual(sequence(p.B).join('|'));
    const base = pairs[0];
    const d = base.A.events.find((e) => e.kind === 'decision')!;
    const other = d.choice!.options.find((o) => o.id !== d.optionId)!.id;
    const alt = simulatePair(DEFAULT_PROFILE, { ...DEFAULT_SETTINGS, masterSeed: SEEDS[0] }, { A: { ...AUTO, [d.dilemmaId!]: other }, B: AUTO });
    expect(JSON.stringify(alt.B)).toEqual(JSON.stringify(base.B));
  });

  it('balances rich lives against quiet years, and the frequency setting works', () => {
    const rows = seedReport(DEFAULT_PROFILE, { libraryVersion: DEFAULT_SETTINGS.libraryVersion }, SEEDS.slice(0, 10));
    for (const r of rows) {
      expect(r.dilemmas).toBeGreaterThanOrEqual(6); // never boring
      expect(r.dilemmas).toBeLessThanOrEqual(26); // never a question every year
      expect(r.quietYears).toBeGreaterThan(25);
      expect(r.categories.length).toBeGreaterThanOrEqual(6);
    }
    const avgDilemmas = (f: EventFrequency) =>
      seedReport(DEFAULT_PROFILE, { libraryVersion: DEFAULT_SETTINGS.libraryVersion, eventFrequency: f }, SEEDS.slice(0, 8)).reduce((t, r) => t + r.dilemmas + r.automatic, 0);
    expect(avgDilemmas('quiet')).toBeLessThan(avgDilemmas('balanced'));
    expect(avgDilemmas('balanced')).toBeLessThan(avgDilemmas('eventful'));
  }, 30000);
});
