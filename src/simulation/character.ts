import type { FamilySupport, Hometown, LifeState, Profile, Wealth } from './types';

/**
 * CharacterCreation helpers: translate the birth profile and the evolving
 * household into the coarse categories the systems reason with.
 */

export const HOUSEHOLD_WEALTH = { struggling: 15, 'lower-middle': 35, middle: 58, affluent: 86 } as const;

/** Family wealth as a category; it can change during childhood. */
export function wealthOf(s: LifeState): Wealth {
  const w = s.household.wealth;
  return w < 25 ? 'precarious' : w < 48 ? 'modest' : w < 72 ? 'comfortable' : 'affluent';
}

export function supportOf(p: Profile): FamilySupport {
  return p.childhood.support === 'high' ? 'close' : p.childhood.support === 'low' ? 'distant' : 'present';
}

export function settingOf(p: Profile): Hometown {
  return p.setting === 'rural' ? 'rural' : p.setting === 'city' ? 'city' : 'town';
}

export const isChild = (s: LifeState) => s.age < 18;
