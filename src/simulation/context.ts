import type { Rng } from './rng';
import type { World, WorldYear } from './world';
import type { EventFrequency, LifeEvent, LifeId, LifeState, Profile } from './types';

/** Everything a system needs to advance one life by one step. */
export interface SimContext {
  profile: Profile;
  life: LifeId;
  state: LifeState;
  world: World;
  year: WorldYear;
  /** Root of this life's personal fortune. Fork it per age + system. */
  fortune: Rng;
  /** Events newer than this library version are excluded. */
  libraryVersion: number;
  /** Event frequency setting (default 'balanced'). */
  frequency: EventFrequency;
  emit(event: Omit<LifeEvent, 'id' | 'age'>): LifeEvent;
}

/**
 * Luck shifts odds by at most ±25%. High luck never guarantees a good outcome
 * and low luck never guarantees a bad one.
 */
export const goodOdds = (p: number, luck: number) => p * (0.75 + luck / 200);
export const badOdds = (p: number, luck: number) => p * (1.25 - luck / 200);

/** Work-relevant ability blend, 0..1. */
export const ability = (s: LifeState) =>
  (s.traits.intelligence * 0.35 + s.traits.discipline * 0.35 + s.traits.social * 0.2 + s.traits.confidence * 0.1) / 100;
