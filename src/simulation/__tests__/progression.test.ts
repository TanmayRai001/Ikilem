import { describe, expect, it } from 'vitest';
import { simulateLife, simulatePair } from '../engine';
import { DEFAULT_PROFILE, DEFAULT_SETTINGS, END_AGE } from '../profile';
import { EVENT_LIBRARY } from '../events/registry';
import { checkReplay, createRecord, fingerprint, parseRecords } from '../persistence';
import { compareAt, retrospective } from '../comparison';
import { ENGINE_VERSION, LIBRARY_VERSION } from '../version';
import type { DecisionMap, LifeResult } from '../types';

const AUTO: DecisionMap = { '*': 'auto' };
const S = (masterSeed: string) => ({ ...DEFAULT_SETTINGS, masterSeed });
const LIVES = Array.from({ length: 30 }, (_, i) => simulateLife(DEFAULT_PROFILE, S(`STAGE-${i}`), 'A', AUTO));

describe('birth to 80', () => {
  it('every life starts at 0 and reaches the horizon of 80 (not a death)', () => {
    for (const r of LIVES) {
      expect(r.years[0].age).toBe(0);
      expect(r.years.at(-1)!.age).toBe(END_AGE);
      expect(r.complete).toBe(true);
    }
  });

  it('events respect life stages', () => {
    for (const r of LIVES) {
      for (const e of r.events) {
        const def = EVENT_LIBRARY.find((d) => d.id === e.defId);
        if (def) {
          expect(e.age).toBeGreaterThanOrEqual(def.ages[0]);
          expect(e.age).toBeLessThanOrEqual(def.ages[1]);
        }
        if (e.age < 18) {
          expect(e.kind === 'decision' && !e.dilemmaId?.includes('@')).toBe(false); // no adult-style decisions in childhood
          expect(['Marries', 'Becomes a parent', 'Founds a company', 'Buys a home', 'Divorce'].includes(e.title)).toBe(false);
        }
      }
      for (const y of r.years) {
        if (y.age < 18) expect(y.state.track).toBe('school');
        if (y.age < 16) expect(y.state.relationship.status).toBe('single');
        if (y.age < 18) expect(y.state.children).toBe(0);
      }
    }
  });

  it('childhood has its own events, and personality forms through it', () => {
    const childEvents = LIVES.flatMap((r) => r.events.filter((e) => e.age < 18 && e.defId));
    expect(new Set(childEvents.map((e) => e.defId)).size).toBeGreaterThan(12);
    const shifted = LIVES.filter((r) => {
      const at18 = r.years.find((y) => y.age === 18)!.state.traits;
      return (Object.keys(at18) as (keyof typeof at18)[]).some((k) => k !== 'thrift' && Math.abs(at18[k] - DEFAULT_PROFILE.attributes[k]) >= 6);
    });
    expect(shifted.length / LIVES.length).toBeGreaterThan(0.7);
  });

  it('retirement is possible but not compulsory; parenthood is not assumed', () => {
    const retired = LIVES.filter((r) => r.years.at(-1)!.state.track === 'retired').length;
    expect(retired).toBeGreaterThan(0);
    expect(retired).toBeLessThan(LIVES.length);
    expect(LIVES.some((r) => r.years.at(-1)!.state.children === 0)).toBe(true);
  });
});

describe('annual progression', () => {
  it('stepping year by year gives exactly the same lives as running to the end', () => {
    const full = simulatePair(DEFAULT_PROFILE, S('STEP'), { A: AUTO, B: AUTO });
    for (const age of [0, 7, 18, 33, 60]) {
      const partial = simulatePair(DEFAULT_PROFILE, S('STEP'), { A: AUTO, B: AUTO }, age);
      expect(partial.age).toBe(age);
      for (const l of ['A', 'B'] as const) {
        expect(partial[l].years.length).toBe(age + 1);
        expect(JSON.stringify(partial[l].events)).toEqual(JSON.stringify(full[l].events.filter((e) => e.age <= age)));
      }
    }
  });

  it('when one life reaches a decision, the other waits at the same age', () => {
    const r = simulatePair(DEFAULT_PROFILE, S('SYNC'), { A: {}, B: AUTO });
    expect(r.pending).toEqual(['A']);
    const age = r.A.pending!.age - 1;
    expect(r.age).toBe(age);
    expect(r.B.years.at(-1)!.age).toBe(age);
    expect(r.B.events.every((e) => e.age <= age)).toBe(true);
  });

  it('a decision in Life A never changes Life B', () => {
    const one = simulatePair(DEFAULT_PROFILE, S('INDEP'), { A: { ...AUTO, 'school-ends@18': 'university' }, B: AUTO });
    const two = simulatePair(DEFAULT_PROFILE, S('INDEP'), { A: { ...AUTO, 'school-ends@18': 'work' }, B: AUTO });
    expect(JSON.stringify(one.B)).toEqual(JSON.stringify(two.B));
    expect(JSON.stringify(one.A.events)).not.toEqual(JSON.stringify(two.A.events));
  });

  it('decisions have persistent consequences', () => {
    const r = simulateLife(DEFAULT_PROFILE, S('PERSIST'), 'A', { ...AUTO, 'school-ends@18': 'work' });
    const after = r.years.filter((y) => y.age >= 20);
    expect(after.every((y) => y.state.education !== 'studying' || y.state.flags.notAdmitted === undefined)).toBe(true);
    expect(r.years.at(-1)!.state.flags.notAdmitted === undefined).toBe(true);
    const uni = simulateLife(DEFAULT_PROFILE, S('PERSIST'), 'A', { ...AUTO, 'school-ends@18': 'university' });
    expect(uni.events.some((e) => e.dilemmaId?.startsWith('school-ends') && e.optionId === 'university')).toBe(true);
  });
});

describe('reproducibility and versioning', () => {
  // Regression fixtures: if these change, outcomes changed. Update only on purpose and bump ENGINE_VERSION.
  const FIXTURES: Record<string, string> = {
    'FIXTURE-ONE': '80-1i4lfqs',
    'FIXTURE-TWO': '80-1iox1z9',
    'FIXTURE-THREE': '80-1je732b',
  };
  // As pinned under library v10.
  const FIXTURES_V10: Record<string, string> = {
    'FIXTURE-ONE': '80-m7xb9e',
    'FIXTURE-TWO': '80-1k8put1',
    'FIXTURE-THREE': '80-yxdru2',
  };
  // As pinned under library v9.
  const FIXTURES_V9: Record<string, string> = {
    'FIXTURE-ONE': '80-1nayawm',
    'FIXTURE-TWO': '80-eof93u',
    'FIXTURE-THREE': '80-8437vv',
  };
  // As pinned under engine 5.3 (library v8); library v9 raised the pace of decisions, which changes most lives.
  const FIXTURES_V8: Record<string, string> = {
    'FIXTURE-ONE': '80-tadrc9',
    'FIXTURE-TWO': '80-1ukw59w',
    'FIXTURE-THREE': '80-qt4dz2',
  };
  // As pinned under engine 5.2 (library v7); library v8 only changes lives where one of ten more archetypes returns.
  const FIXTURES_V7: Record<string, string> = {
    'FIXTURE-ONE': '80-1pmawji',
    'FIXTURE-TWO': '80-1ukw59w',
    'FIXTURE-THREE': '80-qt4dz2',
  };
  // As pinned under engine 5.1 (library v6); library v7 only changes lives where an archetype returns.
  const FIXTURES_V6: Record<string, string> = {
    'FIXTURE-ONE': '80-1pmawji',
    'FIXTURE-TWO': '80-1ukw59w',
    'FIXTURE-THREE': '80-138a29v',
  };
  // The same seeds as they were pinned under engine 5.0 (library v5); library v6 changed the current values above.
  const FIXTURES_V5: Record<string, string> = {
    'FIXTURE-ONE': '80-1ynptmy',
    'FIXTURE-TWO': '80-jp6xmh',
    'FIXTURE-THREE': '80-195hxsg',
  };
  it('replays pinned seeds exactly', () => {
    for (const [seed, fp] of Object.entries(FIXTURES)) expect(fingerprint(simulatePair(DEFAULT_PROFILE, S(seed), { A: AUTO, B: AUTO }))).toBe(fp);
    for (const [seed, fp] of Object.entries(FIXTURES_V5)) expect(fingerprint(simulatePair(DEFAULT_PROFILE, { ...S(seed), libraryVersion: 5 }, { A: AUTO, B: AUTO }))).toBe(fp);
    for (const [seed, fp] of Object.entries(FIXTURES_V6)) expect(fingerprint(simulatePair(DEFAULT_PROFILE, { ...S(seed), libraryVersion: 6 }, { A: AUTO, B: AUTO }))).toBe(fp);
    for (const [seed, fp] of Object.entries(FIXTURES_V7)) expect(fingerprint(simulatePair(DEFAULT_PROFILE, { ...S(seed), libraryVersion: 7 }, { A: AUTO, B: AUTO }))).toBe(fp);
    for (const [seed, fp] of Object.entries(FIXTURES_V8)) expect(fingerprint(simulatePair(DEFAULT_PROFILE, { ...S(seed), libraryVersion: 8 }, { A: AUTO, B: AUTO }))).toBe(fp);
    for (const [seed, fp] of Object.entries(FIXTURES_V9)) expect(fingerprint(simulatePair(DEFAULT_PROFILE, { ...S(seed), libraryVersion: 9 }, { A: AUTO, B: AUTO }))).toBe(fp);
    for (const [seed, fp] of Object.entries(FIXTURES_V10)) expect(fingerprint(simulatePair(DEFAULT_PROFILE, { ...S(seed), libraryVersion: 10 }, { A: AUTO, B: AUTO }))).toBe(fp);
    expect(ENGINE_VERSION).toBe('5.6.0');
  });

  it('a simulation saved on an older library version never sees newer events', () => {
    const v2 = Array.from({ length: 20 }, (_, i) => simulateLife(DEFAULT_PROFILE, { masterSeed: `V-${i}`, libraryVersion: 2 }, 'A', AUTO));
    const newer = new Set(EVENT_LIBRARY.filter((d) => (d.since ?? 1) > 2).map((d) => d.id));
    for (const r of v2) expect(r.events.some((e) => e.defId && newer.has(e.defId))).toBe(false);
    expect(LIBRARY_VERSION).toBeGreaterThanOrEqual(3);
  });

  it('saved records replay exactly and detect drift', () => {
    const decisions = { A: { ...AUTO, 'school-ends@18': 'university' }, B: AUTO };
    const rec = createRecord('Test', DEFAULT_PROFILE, S('SAVE'), decisions, 40, new Date(0));
    expect(checkReplay(rec)).toEqual({ status: 'exact' });
    expect(checkReplay({ ...rec, fingerprint: 'x' })).toEqual({ status: 'diverged' });
    expect(checkReplay({ ...rec, fingerprint: 'x', engineVersion: '0.1.0' })).toEqual({ status: 'engine-changed', savedWith: '0.1.0' });
    expect(parseRecords(JSON.stringify([rec, { junk: true }]))).toHaveLength(1);
    expect(parseRecords('not json')).toEqual([]);
  });
});

describe('comparison and retrospective', () => {
  it('compares at equal ages and summarises a whole life without a universal score', () => {
    const r = simulatePair(DEFAULT_PROFILE, S('RETRO'), { A: AUTO, B: AUTO });
    const rows = compareAt(r.A.years[40], r.B.years[40]);
    expect(rows.map((x) => x.label)).toEqual(['Education', 'Occupation', 'Net worth', 'Relationships', 'Family', 'Wellbeing', 'Values most']);
    for (const life of [r.A, r.B] as LifeResult[]) {
      const retro = retrospective(life, DEFAULT_PROFILE.attributes)!;
      expect(retro.final.age).toBe(80);
      expect(retro.chapters.map((c) => c.stage)).toEqual(['Early childhood', 'Childhood', 'Adolescence', 'Early adulthood', 'Adult life', 'Middle age', 'Later life']);
      expect(retro.careerHistory.length).toBeGreaterThan(1);
      expect(retro.influential.length).toBeGreaterThan(0);
      expect('score' in retro).toBe(false);
    }
  });
});
