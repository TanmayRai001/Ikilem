import { describe, expect, it } from 'vitest';
import { simulateLife, simulatePair } from '../engine';
import { DEFAULT_PROFILE, DEFAULT_SETTINGS } from '../profile';
import { EVENT_BY_ID, EVENT_LIBRARY } from '../events/registry';
import type { DecisionMap, LifeResult, Profile } from '../types';

const AUTO: DecisionMap = { '*': 'auto' };
const run = (seed: string, profile: Profile = DEFAULT_PROFILE) => simulateLife(profile, { ...DEFAULT_SETTINGS, masterSeed: seed }, 'A', AUTO);
const share = (lives: LifeResult[], test: (r: LifeResult) => boolean) => lives.filter(test).length / lives.length;
const has = (r: LifeResult, id: string) => r.events.some((e) => e.defId === id);

const LIVES = Array.from({ length: 200 }, (_, i) => run(`HC-${i}`));

describe('the event universe', () => {
  it('covers every area of life and stays extensible', () => {
    expect(EVENT_LIBRARY.length).toBeGreaterThanOrEqual(95);
    const required = [
      // relationships
      'fall-in-love', 'unexpected-breakup', 'betrayal', 'leave-long-term', 'content-single', 'reconcile-partner', 'loneliness',
      // career
      'workplace-exploitation', 'automation', 'career-change', 'career-peak', 'unexpected-opportunity', 'long-unemployment',
      // financial
      'poverty', 'bankruptcy', 'financial-recovery', 'inheritance', 'investment-loss', 'sudden-wealth', 'financial-independence',
      // family
      'parental-pressure', 'inheritance-dispute', 'estrangement', 'caregiver', 'family-support', 'late-parenthood',
      // personal struggles
      'burnout-spiral', 'depression', 'emotional-crisis', 'unhealthy-coping', 'substance-difficulty', 'recovery', 'identity-shift', 'whose-ambition',
      // social environments
      'dangerous-circle', 'criminal-exploitation', 'legal-trouble', 'leave-harmful-circle', 'manipulated',
      // health
      'illness', 'disability', 'adapting', 'medical-bills',
      // society
      'political-unrest', 'environmental-disaster', 'emigrate', 'changing-times',
      // unexpected experiences
      'fame', 'new-purpose', 'rebuild', 'life-changing-meeting',
    ];
    for (const id of required) expect(EVENT_BY_ID[id], id).toBeDefined();
  });

  it('treats serious subjects without graphic or harmful language', () => {
    const banned = /suicid|self-harm|self harm|kill (him|her|them)self|overdos|slit|gang life|easy money is/i;
    for (const r of LIVES) for (const e of r.events) expect(banned.test(`${e.title} ${e.detail}`), e.title).toBe(false);
    // Harmful environments always offer a way out.
    expect(EVENT_BY_ID['criminal-exploitation'].response!.options.some((o) => o.id === 'step-away')).toBe(true);
    expect(EVENT_BY_ID['emotional-crisis'].text!(LIVES[0].years[0].state, {} as never, {} as never).detail).toMatch(/support/);
  });
});

describe('no predetermined storyline (200 lives)', () => {
  it('produces many kinds of lives and no single correct ending', () => {
    const outcomes: [string, (r: LifeResult) => boolean][] = [
      ['never married', (r) => r.years.at(-1)!.state.flags.married === undefined],
      ['no children', (r) => r.years.at(-1)!.state.children === 0],
      ['never owned a home', (r) => !r.events.some((e) => e.title === 'Buys a home')],
      ['wealthy at the end', (r) => r.years.at(-1)!.netWorth > 1_000_000],
      ['little money at the end', (r) => r.years.at(-1)!.netWorth < 60_000],
      ['changed careers twice or more', (r) => r.events.filter((e) => ['career-change', 'retrain'].includes(e.defId!) || e.title.startsWith('Leaves to')).length >= 2],
      ['experienced hardship', (r) => has(r, 'poverty') || has(r, 'bankruptcy') || has(r, 'long-unemployment')],
      ['moved abroad', (r) => r.events.some((e) => e.title.startsWith('Move abroad') || e.defId === 'emigrate' || e.title.startsWith('Takes the offer'))],
    ];
    for (const [name, test] of outcomes) {
      const p = share(LIVES, test);
      expect(p, name).toBeGreaterThan(0.04);
      expect(p, name).toBeLessThan(0.96);
    }
  });

  it('lets personality evolve through experience', () => {
    const shifted = share(LIVES, (r) => {
      const end = r.years.at(-1)!.state.traits;
      return (Object.keys(end) as (keyof typeof end)[]).some((k) => Math.abs(end[k] - DEFAULT_PROFILE.attributes[k]) >= 8);
    });
    expect(shifted).toBeGreaterThan(0.6);
    expect(share(LIVES, (r) => r.years.at(-1)!.state.value !== DEFAULT_PROFILE.value)).toBeGreaterThan(0.05);
  });

  it('family expectations can be lived, owned, questioned or rejected', () => {
    const strong: Profile = { ...DEFAULT_PROFILE, childhood: { ...DEFAULT_PROFILE.childhood, expectations: 'strong' } };
    const lives = Array.from({ length: 200 }, (_, i) => run(`EXP-${i}`, strong));
    expect(share(lives, (r) => r.years.at(-1)!.state.flags.livingExpectations !== undefined)).toBeGreaterThan(0.1);
    expect(share(lives, (r) => has(r, 'break-with-expectations'))).toBeGreaterThan(0.05);
    const questioned = lives.flatMap((r) => r.events.filter((e) => e.cause && r.events.find((x) => x.id === e.cause)?.defId === 'whose-ambition'));
    expect(questioned.length).toBeGreaterThan(0);
    // Expectations shift what the character chooses on their own.
    const free: Profile = { ...DEFAULT_PROFILE, childhood: { ...DEFAULT_PROFILE.childhood, expectations: 'none' } };
    const freeLives = Array.from({ length: 200 }, (_, i) => run(`EXP-${i}`, free));
    const uni = (rs: LifeResult[]) => share(rs, (r) => r.events.some((e) => e.dilemmaId?.startsWith('school-ends') && e.optionId === 'university'));
    expect(uni(lives)).toBeGreaterThan(uni(freeLives));
  }, 30000);

  it('harmful environments are rare, consequential and can be left', { timeout: 30000 }, () => {
    const inCircle = LIVES.filter((r) => has(r, 'dangerous-circle'));
    expect(inCircle.length / LIVES.length).toBeLessThan(0.2);
    const all = Array.from({ length: 400 }, (_, i) => run(`CRIME-${i}`)).filter((r) => has(r, 'dangerous-circle'));
    expect(all.some((r) => has(r, 'leave-harmful-circle'))).toBe(true);
    for (const r of all) {
      const legal = r.events.find((e) => e.defId === 'legal-trouble');
      if (legal) expect(r.years.find((y) => y.age === legal.age)!.state.flags.record).toBeDefined();
    }
  });

  it('keeps quiet years common and turning points rare', () => {
    let years = 0;
    let quiet = 0;
    let majors = 0;
    for (const r of LIVES)
      for (const y of r.years) {
        years++;
        if (!y.events.some((e) => e.defId && e.magnitude !== 'minor')) quiet++;
        majors += y.events.filter((e) => e.defId && e.magnitude === 'major').length;
      }
    expect(quiet / years).toBeGreaterThan(0.45);
    expect((majors / years) * 10).toBeLessThan(1.8);
  });
});

describe('two lives from one character', () => {
  it('different seeds give genuinely different lives; neither is fated to succeed or fail', () => {
    let differ = 0;
    let aBetter = 0;
    for (let i = 0; i < 40; i++) {
      const decisions = { A: AUTO, B: AUTO };
      const r = simulatePair(DEFAULT_PROFILE, { ...DEFAULT_SETTINGS, masterSeed: `PAIR-${i}` }, decisions);
      const a = new Set(r.A.events.filter((e) => e.defId).map((e) => e.defId));
      const b = new Set(r.B.events.filter((e) => e.defId).map((e) => e.defId));
      if ([...a].some((x) => !b.has(x)) || [...b].some((x) => !a.has(x))) differ++;
      for (const life of [r.A, r.B]) {
        expect(life.events.some((e) => e.defId && e.tone === 'positive')).toBe(true);
        expect(life.events.some((e) => e.defId && e.tone === 'negative')).toBe(true);
      }
      if (r.A.years.at(-1)!.metrics.fulfilment > r.B.years.at(-1)!.metrics.fulfilment) aBetter++;
    }
    expect(differ).toBeGreaterThanOrEqual(38);
    expect(aBetter).toBeGreaterThan(8);
    expect(aBetter).toBeLessThan(32);
  });

  it('replays a seed exactly, and an early change of decision changes the future', () => {
    const s = { ...DEFAULT_SETTINGS, masterSeed: 'REPLAY' };
    const one = simulatePair(DEFAULT_PROFILE, s, { A: AUTO, B: AUTO });
    const two = simulatePair(DEFAULT_PROFILE, s, { A: AUTO, B: AUTO });
    expect(JSON.stringify(one)).toEqual(JSON.stringify(two));
    const changed = simulatePair(DEFAULT_PROFILE, s, { A: { ...AUTO, 'school-ends@18': 'work' }, B: AUTO });
    const titles = (r: LifeResult) => r.events.map((e) => e.title).join('|');
    expect(titles(changed.A)).not.toEqual(titles(one.A));
  });

  it('classifies the origin of every event', () => {
    for (const r of LIVES.slice(0, 40))
      for (const e of r.events) expect(['decision', 'random', 'circumstance', 'external', 'response']).toContain(e.origin);
  });
});
