import type { Rng } from '../rng';
import type { SimContext } from '../context';
import type { Cast } from '../people';
import type { AttributeKey, Domain, EventCategory, EventFactor, LifeState, Magnitude, Profile, Tone } from '../types';

/**
 * Life-event library schema. Every event in the registry is plain data plus a
 * few small functions; adding an event means adding one object to a library
 * file. Nothing here knows about React.
 */

export type StatKey =
  | 'mood'
  | 'motivation'
  | 'stress'
  | 'health'
  | 'social'
  | 'family'
  | 'growth'
  | 'coping'
  | 'caregiving'
  | 'workConflict'
  | 'satisfaction'
  | 'quality' // relationship quality
  | 'expectation' // felt family expectation
  | 'academics' // school performance
  // personality: these evolve through experience
  | 'confidence'
  | 'steadiness'
  | 'ambition'
  | 'empathy'
  | 'impulsiveness'
  | 'thrift'
  | 'attachment'
  | 'approval'
  | 'risk'
  | 'curiosity'
  | 'independence'
  | 'intelligence'
  | 'discipline';

/** A fixed number or a [min, max] range rolled from the seeded stream. */
export type Amount = number | [number, number];

export interface EffectSpec {
  stats?: Partial<Record<StatKey, Amount>>;
  /** Dollars added (negative = a cost; shortfalls become debt). */
  savings?: Amount;
  /** Fraction of current savings gained or lost, e.g. -0.3. */
  savingsPct?: Amount;
  debt?: Amount;
  /** Change in seniority / standing. */
  level?: number;
}

/**
 * A lasting effect created by an event. Stat keys drift that field every year;
 * 'expenses' adds yearly costs; 'p:<eventId>' multiplies that event's odds.
 */
export interface LastingSpec {
  key: string;
  amount: number;
  years: number;
  fade?: boolean;
}

/** Makes another event likelier (never certain) for a number of years. */
export interface FollowUp {
  id: string;
  factor: number;
  years: number;
}

export interface ResponseOption {
  id: string;
  label: string;
  summary: string;
  /** What they did, as a short headline for the timeline. */
  headline: string;
  /** Pull towards this option when the character responds on their own. */
  affinity(s: LifeState, p: Profile): number;
  effects?: EffectSpec;
  lasting?: LastingSpec[];
  followUps?: FollowUp[];
  /** `cause` is the id of the decision/response event, for outcomes it emits. */
  apply?(ctx: SimContext, r: Rng, cause: string, cast: Cast): void;
  /** Possible consequences in plain words, shown before choosing. Never a guarantee. */
  possibilities?: string[];
  /** Only offered when this holds. */
  when?(s: LifeState, ctx: SimContext): boolean;
}

export type TextFn = (s: LifeState, ctx: SimContext, cast: Cast, r: Rng) => { title: string; detail: string };

/**
 * A dilemma raised by a particular situation. The prompt and options belong to
 * the scenario, so the same archetype asks different questions in different
 * circumstances.
 */
export interface ScenarioDilemma {
  prompt: string | ((s: LifeState, ctx: SimContext, cast: Cast) => string);
  /**
   * The structure of the choice ('commit-or-keep', 'confront-or-let-go'…).
   * The generator avoids asking the same shape twice in quick succession.
   */
  shape: string;
  /** Default true: the user decides (or lets the character decide). */
  ask?: boolean;
  options: ResponseOption[];
}

/**
 * One concrete situation an archetype can take: its own circumstances, people,
 * stakes, wording, consequences and (optionally) its own dilemma.
 */
export interface Scenario {
  id: string;
  /** Library version this scenario arrived in; older simulations never draw it (default 1). */
  since?: number;
  when?(s: LifeState, ctx: SimContext): boolean;
  weight?(s: LifeState, ctx: SimContext): number;
  text: TextFn;
  effects?: EffectSpec;
  lasting?: LastingSpec[];
  followUps?: FollowUp[];
  apply?(ctx: SimContext, r: Rng, cast: Cast): void;
  tone?: Tone;
  dilemma?: ScenarioDilemma;
}

export interface EventResponse {
  prompt: string;
  /** true: the simulation pauses for the user. false: the character responds by disposition. */
  ask: boolean;
  options: ResponseOption[];
}

export interface LifeEventDef {
  id: string;
  /** Short name used when another event refers to this one ("Likelier: burnout"). */
  label: string;
  category: EventCategory;
  domain: Domain;
  magnitude: Magnitude;
  tone: Tone;
  /** How the event typically arises. */
  origin: 'random' | 'circumstance' | 'external';
  ages: [number, number];
  /** Character attributes that shape this event's odds or outcome. */
  attributes: AttributeKey[];
  /** Photographs from the library that suit the event. */
  photo: string[];
  once?: boolean;
  cooldown?: number;
  /** Library version this event arrived in (set by the registry). */
  since?: number;
  /** Prerequisites: the event can only happen when these make sense. */
  eligible(s: LifeState, ctx: SimContext): boolean;
  /** Base annual probability in context, before luck, follow-ups and pacing. */
  weight(s: LifeState, ctx: SimContext): number;
  /** Base wording. Optional when `scenarios` provide it. */
  text?(s: LifeState, ctx: SimContext, r: Rng): { title: string; detail: string };
  /**
   * Concrete situations this archetype can take. One eligible, unused scenario
   * is drawn from the seeded stream each time the archetype occurs.
   */
  scenarios?: Scenario[];
  /** May happen again with an unused scenario, at a diminishing rate. Default: once per life if it has a dilemma. */
  repeatable?: boolean;
  /**
   * From this library version on, a dilemma archetype may return later in life
   * (after its cooldown) with a scenario it has not used yet, so it needs return
   * scenarios written for the later circumstances. Older versions keep it once per life.
   */
  recursFrom?: number;
  /** Life milestones (end of school) happen whenever eligible, outside caps and pacing. */
  milestone?: boolean;
  effects?: EffectSpec;
  /** Changes of status that are not simple stat shifts (e.g. becoming single). */
  apply?(ctx: SimContext, r: Rng): void;
  lasting?: LastingSpec[];
  followUps?: FollowUp[];
  response?: EventResponse;
  /** Contextual reasons shown in the interface. */
  factors?(s: LifeState, ctx: SimContext): EventFactor[];
}
