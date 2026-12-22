import { Rng } from './rng';
import { clamp } from './math';
import { titleFor } from './careers';
import { HOUSEHOLD_WEALTH } from './character';
import type { LifeState, Profile } from './types';

/**
 * CharacterState at birth. Derived from the character alone, so the same
 * character always starts from the same state, whatever the seed. The only
 * exception is a trait the user explicitly hands to chance (luck: 'random'),
 * drawn from the master seed (never the life id), so Life A and Life B still
 * begin identical.
 */
export function createInitialState(profile: Profile, masterSeed: string): LifeState {
  const r = new Rng(`init/${masterSeed}`);
  const a = { ...profile.attributes };
  const c = profile.childhood;
  if (profile.luck === 'random') a.luck = r.int(5, 95);
  // Financial discipline is not chosen; it starts from temperament.
  a.thrift = clamp(50 + (a.discipline - 50) * 0.5 - (a.impulsiveness - 50) * 0.4);
  const lvl = (v: string) => (v === 'high' ? 1 : v === 'low' ? -1 : 0);
  const family = clamp(55 + lvl(c.support) * 18 + lvl(c.involvement) * 8 + (profile.household.structure === 'foster' ? -20 : 0));

  const s: LifeState = {
    age: 0,
    traits: a,
    education: 'school',
    studyYearsLeft: 0,
    track: 'school',
    title: '',
    level: 0,
    yearsInRole: 0,
    satisfaction: 60,
    income: 0,
    venture: null,
    savings: 0,
    debt: 0,
    home: null,
    relationship: { status: 'single', quality: 0, years: 0 },
    children: 0,
    social: clamp(a.social * 0.5 + 25 + (c.social === 'nurturing' ? 8 : c.social === 'difficult' ? -6 : 0)),
    family,
    health: 86,
    stress: clamp(18 + (profile.household.income === 'struggling' ? 10 : 0) + (profile.household.structure === 'foster' ? 10 : 0)),
    growth: 4,
    location: 'home',
    household: {
      wealth: HOUSEHOLD_WEALTH[profile.household.income],
      structure: profile.household.structure,
      parentsTogether: profile.household.structure === 'two',
    },
    academics: clamp(48 + (a.intelligence - 50) * 0.4 + (c.education === 'excellent' ? 8 : c.education === 'limited' ? -8 : 0)),
    value: profile.value,
    expectation: { none: 5, gentle: 40, strong: 75 }[c.expectations] * (0.5 + a.approval / 100),
    mood: clamp(66 + (a.steadiness - 50) * 0.2 + lvl(c.support) * 6),
    motivation: clamp(60 + (a.curiosity - 50) * 0.2),
    coping: 5,
    substance: 'none',
    caregiving: 0,
    workConflict: 0,
    interests: 0,
    modifiers: [],
    flags: {},
    people: {},
    npcs: {},
    ambitions: {},
    history: { count: {}, signatures: [], shapes: {}, categories: {}, lastDilemma: -1, dilemmas: 0, hardships: [] },
  };
  s.title = titleFor(s);
  return s;
}

export const netWorthOf = (s: LifeState) =>
  s.savings - s.debt + (s.home ? s.home.value - s.home.mortgage : 0) + (s.venture && s.venture.stage !== 'failed' ? s.venture.value * 0.2 : 0);
