import { describe, expect, it } from 'vitest';
import { simulateLife } from '../engine';
import { DEFAULT_PROFILE, DEFAULT_SETTINGS } from '../profile';
import { EVENT_BY_ID, EVENT_LIBRARY, validateLibrary } from '../events/registry';
import type { DecisionMap, LifeEvent, LifeResult, LifeState, Profile } from '../types';

const AUTO: DecisionMap = { '*': 'auto' };
const SEEDS = Array.from({ length: 24 }, (_, i) => `SEED-${i * 7919}`);
const run = (seed: string, profile: Profile = DEFAULT_PROFILE, decisions: DecisionMap = AUTO) =>
  simulateLife(profile, { ...DEFAULT_SETTINGS, masterSeed: seed }, 'A', decisions);
const lib = (r: LifeResult) => r.events.filter((e) => e.defId);
const seq = (e: LifeEvent) => Number(e.id.split('-').at(-1));
const before = (r: LifeResult, e: LifeEvent, test: (x: LifeEvent) => boolean) => r.events.some((x) => test(x) && (x.age < e.age || (x.age === e.age && seq(x) < seq(e))));
const stateAt = (r: LifeResult, age: number): LifeState | undefined => r.years.find((y) => y.age === age)?.state;

const LIVES = SEEDS.map((s) => run(s));

describe('life-event library', () => {
  it('is structurally valid', () => {
    expect(validateLibrary()).toEqual([]);
    expect(EVENT_LIBRARY.length).toBeGreaterThanOrEqual(55);
    for (const cat of ['relationships', 'career', 'personal', 'financial', 'family', 'unexpected']) {
      expect(EVENT_LIBRARY.some((e) => e.category === cat)).toBe(true);
    }
  });
});

describe('across 24 seeds', () => {
  it('identical seeds reproduce identical lives', () => {
    for (const seed of SEEDS.slice(0, 10)) expect(JSON.stringify(run(seed))).toEqual(JSON.stringify(run(seed)));
  });

  it('different seeds produce genuinely different event sequences', () => {
    const sequences = new Set(LIVES.map((r) => lib(r).map((e) => `${e.age}:${e.defId}`).join('|')));
    expect(sequences.size).toBe(SEEDS.length);
    // Pairwise overlap of which events happened at all stays well below identical.
    const sets = LIVES.map((r) => new Set(lib(r).map((e) => e.defId)));
    let total = 0;
    let pairs = 0;
    for (let i = 0; i < sets.length; i++)
      for (let j = i + 1; j < sets.length; j++) {
        const inter = [...sets[i]].filter((x) => sets[j].has(x)).length;
        total += inter / new Set([...sets[i], ...sets[j]]).size;
        pairs++;
      }
    expect(total / pairs).toBeLessThan(0.6);
  });

  it('every life contains both favourable and unfavourable events, and automatic ones the user never chose', () => {
    for (const r of LIVES) {
      expect(lib(r).some((e) => e.tone === 'positive')).toBe(true);
      expect(lib(r).some((e) => e.tone === 'negative')).toBe(true);
      expect(r.events.some((e) => e.origin === 'random')).toBe(true);
      expect(r.events.some((e) => e.origin === 'circumstance')).toBe(true);
    }
  });

  it('events respect their prerequisites', () => {
    for (const r of LIVES) {
      for (const e of r.events) {
        const prev = stateAt(r, e.age - 1);
        const relStart = (x: LifeEvent) => x.defId === 'fall-in-love' || x.title.startsWith('Moves in');
        switch (e.defId) {
          case 'recovery':
          case 'recovery-setback':
          case 'recovery-milestone':
            expect(before(r, e, (x) => x.defId === 'substance-difficulty')).toBe(true);
            break;
          case 'unexpected-breakup':
          case 'relationship-conflict':
          case 'betrayal':
          case 'reconcile-partner':
            expect(prev?.relationship.status !== 'single' || before(r, e, (x) => x.age === e.age && relStart(x))).toBe(true);
            break;
          case 'business-breakthrough':
            expect(before(r, e, (x) => /^(Founds a company|Starts another company|Starts a business|Takes over)/.test(x.title))).toBe(true);
            break;
          case 'child-leaves-home':
            expect(before(r, e, (x) => ((['Becomes a parent', 'Adopts a child', 'Becomes a co-parent'].includes(x.title) || x.defId === 'late-parenthood') && e.age - x.age >= 18) || (x.title === 'Becomes a guardian' && e.age - x.age >= 8))).toBe(true);
            break;
          case 'workplace-conflict':
          case 'unexpected-promotion':
          case 'career-change':
            expect(
              ['employee', 'entry'].includes(prev?.track ?? '') ||
                before(r, e, (x) => x.age === e.age && /^(Hired|Joins|Commits|Graduates|Earns a degree|An unexpected door|Returns to steady|Lands a job|Finds steady|Only low-paid|Not admitted|Retrains|Leaves university)/.test(x.title)),
            ).toBe(true);
            break;
        }
        if (e.title === 'Divorce') expect(before(r, e, (x) => x.title === 'Marries')).toBe(true);
        if (e.title === 'Becomes a parent') expect(before(r, e, (x) => x.title === 'Marries' || x.defId === 'unexpected-parenthood')).toBe(true);
      }
      // Once-only events happen at most once.
      for (const def of EVENT_LIBRARY.filter((d) => d.once)) expect(lib(r).filter((e) => e.defId === def.id).length).toBeLessThanOrEqual(1);
    }
  });

  it('never produces contradictory circumstances', () => {
    for (const r of LIVES) {
      for (const y of r.years) {
        const s = y.state;
        if (s.track === 'founder') expect(s.venture && ['early', 'growing', 'stalled', 'mature'].includes(s.venture.stage)).toBeTruthy();
        if (s.relationship.status === 'single') expect(s.relationship.quality).toBe(0);
        if (s.children > 0) expect(s.flags.married ?? s.flags.lateParent ?? s.flags.firstChild ?? s.flags.guardian).toBeDefined();
        if (s.substance !== 'none') expect(s.flags.substance).toBeDefined();
        if (s.track !== 'employee' && s.track !== 'entry') expect(s.workConflict).toBe(0);
        expect(s.savings).toBeGreaterThanOrEqual(0);
        expect(s.debt).toBeGreaterThanOrEqual(0);
        for (const k of ['mood', 'motivation', 'coping', 'caregiving', 'health', 'stress', 'social', 'family', 'growth'] as const) {
          expect(s[k]).toBeGreaterThanOrEqual(0);
          expect(s[k]).toBeLessThanOrEqual(100);
        }
      }
    }
  });

  it('paces life realistically: quiet years, few major turning points', () => {
    for (const r of LIVES) {
      const quiet = r.years.filter((y) => !y.events.some((e) => e.defId && e.magnitude !== 'minor')).length;
      expect(quiet / r.years.length).toBeGreaterThan(0.4);
      for (const y of r.years) {
        // Life milestones (the end of school) sit outside the annual caps.
        const libThisYear = y.events.filter((e) => e.defId && e.kind !== 'milestone');
        expect(libThisYear.length).toBeLessThanOrEqual(3);
        expect(libThisYear.filter((e) => e.magnitude === 'major').length).toBeLessThanOrEqual(1);
      }
    }
    const majors = LIVES.reduce((t, r) => t + lib(r).filter((e) => e.magnitude === 'major').length, 0);
    const years = LIVES.reduce((t, r) => t + r.years.length, 0);
    const perDecade = (majors / years) * 10;
    expect(perDecade).toBeGreaterThan(0.3);
    expect(perDecade).toBeLessThan(2);
  });

  it('consequences persist after the event year', () => {
    let checked = 0;
    for (const r of LIVES) {
      for (const e of lib(r).filter((x) => x.defId === 'unexpected-breakup' || x.defId === 'seek-support' || x.defId === 'bereavement')) {
        const next = stateAt(r, e.age + 1);
        if (!next) continue;
        expect(next.modifiers.some((m) => m.source === e.id)).toBe(true);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(0);
  });
});

describe('interconnected odds (statistical, 300 lives)', () => {
  const many = Array.from({ length: 300 }, (_, i) => run(`STAT-${i}`));

  it('earlier events make related events likelier without guaranteeing them', () => {
    // Family reconciliation within 4 years after a family rift, versus any 4-year window.
    let after = 0;
    let afterN = 0;
    let base = 0;
    let baseN = 0;
    for (const r of many) {
      const rifts = lib(r).filter((e) => e.defId === 'family-disagreement');
      const recon = lib(r).filter((e) => e.defId === 'family-reconciliation');
      for (const rift of rifts) {
        afterN++;
        if (recon.some((x) => x.age > rift.age && x.age <= rift.age + 4)) after++;
      }
      for (let a = 25; a <= 65; a += 10) {
        baseN++;
        if (recon.some((x) => x.age > a && x.age <= a + 4)) base++;
      }
    }
    expect(after / afterN).toBeGreaterThan((base / baseN) * 1.3);
    expect(after / afterN).toBeLessThan(0.95);
  });

  it('cites the earlier event that made a later one likelier', () => {
    const cited = many.flatMap((r) => lib(r)).filter((e) => e.factors?.some((f) => f.label.startsWith('Made likelier by:') && f.ref));
    expect(cited.length).toBeGreaterThan(50);
  });

  it('luck tilts odds but high luck still meets setbacks and low luck still meets fortune', () => {
    const lucky: Profile = { ...DEFAULT_PROFILE, attributes: { ...DEFAULT_PROFILE.attributes, luck: 95 } };
    const unlucky: Profile = { ...DEFAULT_PROFILE, attributes: { ...DEFAULT_PROFILE.attributes, luck: 5 } };
    const L = Array.from({ length: 30 }, (_, i) => run(`LUCK-${i}`, lucky));
    const U = Array.from({ length: 30 }, (_, i) => run(`LUCK-${i}`, unlucky));
    const neg = (rs: LifeResult[]) => rs.reduce((t, r) => t + lib(r).filter((e) => e.tone === 'negative').length, 0);
    const pos = (rs: LifeResult[]) => rs.reduce((t, r) => t + lib(r).filter((e) => e.tone === 'positive').length, 0);
    expect(neg(L)).toBeLessThan(neg(U));
    expect(pos(L)).toBeGreaterThan(pos(U));
    expect(L.some((r) => lib(r).some((e) => e.tone === 'negative' && e.magnitude === 'major'))).toBe(true);
    expect(U.some((r) => lib(r).some((e) => e.tone === 'positive' && e.magnitude !== 'minor'))).toBe(true);
  });

  it('includes recovery paths for health difficulties', () => {
    const all = many.flatMap((r) => lib(r));
    expect(all.some((e) => e.defId === 'substance-difficulty')).toBe(true);
    expect(all.some((e) => e.defId === 'recovery')).toBe(true);
    expect(all.some((e) => e.defId === 'seek-support')).toBe(true);
  });

  it('asks the user only in situations that call for it, and replays deterministically once answered', () => {
    const decisions = { ...AUTO };
    delete decisions['*'];
    let paused: LifeResult | undefined;
    for (let i = 0; i < 200 && !paused; i++) {
      const r = run(`ASK-${i}`, DEFAULT_PROFILE, decisions);
      if (r.pending?.type === 'response') paused = r;
    }
    expect(paused).toBeDefined();
    const seed = `ASK-${Array.from({ length: 200 }).findIndex((_, i) => run(`ASK-${i}`, DEFAULT_PROFILE, decisions).pending?.type === 'response')}`;
    const key = paused!.pending!.dilemmaId;
    const resumed = run(seed, DEFAULT_PROFILE, { ...decisions, [key]: paused!.pending!.options[0].id });
    expect(resumed.events.some((e) => e.kind === 'decision' && e.dilemmaId === key)).toBe(true);
    const def = EVENT_BY_ID[key.split('@')[0]];
    expect(!!def.response?.ask || !!def.scenarios?.some((sc) => sc.dilemma)).toBe(true);
  });
});
