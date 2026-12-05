/**
 * The six domain contracts named in Product Specification V1.0, mapped onto
 * the engine's types. Nothing here changes behaviour: it gives the spec's
 * vocabulary a single, typed home and defines the two aggregates the engine
 * does not need internally (Decision log, Simulation record).
 *
 *   Character       = Profile          (types.ts)  the person at birth
 *   LifeState       = LifeState        (types.ts)  one life, mutable during a year
 *   LifeEvent       = LifeEvent        (types.ts)  something that happened, immutable
 *   AnnualSnapshot  = YearRecord       (types.ts)  end-of-year copy of LifeState + metrics
 *   Decision        defined below                 a resolved choice, derived from events
 *   Simulation      defined below                 the persisted aggregate (see persistence.ts)
 */
import type { DecisionMap, LifeEvent, LifeId, LifeResult, Profile, SimulationSettings, YearRecord } from './types';

export type Character = Profile;
export type AnnualSnapshot = YearRecord;
export type { LifeState, LifeEvent } from './types';

/** Who made a decision. 'character' = the user let the character decide, in character. */
export type DecisionMode = 'user' | 'character';

/**
 * A resolved decision. The *input* that drives replay is the DecisionMap
 * (key → optionId | 'auto'); this record is the readable log derived from the
 * decision events the engine emitted.
 */
export interface Decision {
  life: LifeId;
  /** Dilemma id ('education') or response key ('betrayal@34'). */
  key: string;
  type: 'life' | 'response';
  age: number;
  optionId: string;
  optionLabel: string;
  mode: DecisionMode;
  /** The decision event on the timeline. */
  eventId: string;
}

/** The persisted aggregate: everything required to replay, plus what is needed to verify it. */
export interface Simulation {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  engineVersion: string;
  character: Character;
  settings: SimulationSettings; // masterSeed + libraryVersion
  /** Replay input per life. */
  decisions: Record<LifeId, DecisionMap>;
  /** Synchronised progression cursor (0..80). */
  progressAge: number;
  /** Digest of both lives' event sequences up to progressAge. */
  fingerprint: string;
}

/** The readable decision log of one life. */
export function decisionLog(life: LifeResult): Decision[] {
  return life.events
    .filter((e): e is LifeEvent & { dilemmaId: string; optionId: string } => e.kind === 'decision' && !!e.dilemmaId && !!e.optionId)
    .map((e) => ({
      life: life.life,
      key: e.dilemmaId,
      type: e.dilemmaId.includes('@') ? 'response' : 'life',
      age: e.age,
      optionId: e.optionId,
      optionLabel: e.title,
      mode: e.auto ? 'character' : 'user',
      eventId: e.id,
    }));
}

/** Annual snapshots of one life, in order. */
export const annualSnapshots = (life: LifeResult): AnnualSnapshot[] => life.years;
