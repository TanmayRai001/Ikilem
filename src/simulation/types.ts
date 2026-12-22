/**
 * Core simulation types. This module (and everything in /simulation) has no
 * dependency on React or the DOM, so the engine can run in tests, workers or
 * on a server unchanged.
 */

export type LifeId = 'A' | 'B';

/* ------------------------------------------------------------------ profile */

export type AttributeKey =
  | 'intelligence'
  | 'confidence'
  | 'discipline'
  | 'social' // social adaptability
  | 'curiosity'
  | 'steadiness' // emotional resilience
  | 'risk'
  | 'luck'
  | 'ambition'
  | 'empathy'
  | 'impulsiveness'
  | 'thrift' // financial discipline
  | 'attachment' // family attachment
  | 'approval' // need for approval
  | 'independence';

/** All attributes are 0..100, 50 = population median. At birth they are predispositions. */
export type Attributes = Record<AttributeKey, number>;

/** Internal categories derived from the character's situation (see character.ts). */
export type Wealth = 'precarious' | 'modest' | 'comfortable' | 'affluent';
export type FamilySupport = 'distant' | 'present' | 'close';
export type Hometown = 'rural' | 'town' | 'city';

export type CoreValue = 'security' | 'achievement' | 'connection' | 'freedom';
/** How strongly the family expects a particular, conventional path. */
export type Expectations = 'none' | 'gentle' | 'strong';
export type HouseholdIncome = 'struggling' | 'lower-middle' | 'middle' | 'affluent';
export type HouseholdStructure = 'two' | 'single' | 'extended' | 'grandparents' | 'foster';
export type Setting = 'rural' | 'town' | 'suburb' | 'city';
export type Level3 = 'low' | 'moderate' | 'high';

/** The character at birth. Both lives begin from exactly this. */
export interface Profile {
  name: string;
  description: string;
  birthYear: number;
  setting: Setting;
  /** Optional place name, e.g. "a coastal town in the north". */
  place: string;
  household: {
    income: HouseholdIncome;
    structure: HouseholdStructure;
  };
  childhood: {
    support: Level3;
    involvement: Level3;
    expectations: Expectations;
    education: 'limited' | 'standard' | 'excellent';
    social: 'difficult' | 'ordinary' | 'nurturing';
    exposure: 'narrow' | 'some' | 'wide';
  };
  /** Predispositions. 'thrift' is derived at birth, not set by the user. */
  attributes: Attributes;
  /** 'random': luck is drawn from the master seed instead of the slider. */
  luck: 'set' | 'random';
  /** Values the child is raised with; they can change. */
  value: CoreValue;
}

export interface SimulationSettings {
  /** One master identifier; Life A and Life B derive separate streams from it. */
  masterSeed: string;
  /**
   * Event-library version the simulation was created with. Events added in
   * later versions are excluded, so saved simulations replay unchanged.
   */
  libraryVersion: number;
  /** How eventful lives are. Optional so older saved simulations stay valid ('balanced'). */
  eventFrequency?: EventFrequency;
  /** Further controls (optional; omitted means the defaults). Part of the replay input. */
  controls?: SimulationControls;
}

export interface SimulationControls {
  /** How much chance shapes a life: rarer random events and more in-character choices, or the opposite. */
  unpredictability?: 'low' | 'normal' | 'high';
  /** How often dilemmas arise. */
  decisionFrequency?: 'fewer' | 'normal' | 'more';
  /** Themes switched off (milestones always happen). */
  disabledThemes?: string[];
  /** Per sensitive tag: include as written, include with a gentler narrative, or leave out. */
  sensitive?: Partial<Record<string, 'include' | 'alternative' | 'exclude'>>;
}

export type EventFrequency = 'quiet' | 'balanced' | 'eventful';

/**
 * Chosen option per dilemma or response key. 'auto' lets the character's
 * disposition decide; the key '*' sets a default for anything not listed.
 */
export type DecisionMap = Partial<Record<string, string>>;

/**
 * Decision value meaning "skip this sensitive event": it does not happen and
 * carries no consequence. Reserved: no dilemma option may use it.
 */
export const SKIP_EVENT = '__skip__';

/* -------------------------------------------------------------------- state */

export type Track =
  | 'school'
  | 'student'
  | 'entry'
  | 'employee'
  | 'founder'
  | 'creative'
  | 'between'
  | 'retired';

export type VentureStage = 'early' | 'growing' | 'stalled' | 'mature' | 'sold' | 'failed';
export type Education = 'school' | 'none' | 'studying' | 'degree';
export type RelationshipStatus = 'single' | 'dating' | 'partnered' | 'married' | 'separated';

export interface Venture {
  stage: VentureStage;
  years: number;
  value: number;
}

export interface LifeState {
  age: number;
  traits: Attributes;
  education: Education;
  studyYearsLeft: number;
  track: Track;
  title: string;
  level: number; // 0..10 seniority / standing within the track
  yearsInRole: number;
  satisfaction: number; // 0..100 with the current work
  income: number; // annual, after tax-ish
  venture: Venture | null;
  savings: number;
  debt: number;
  home: { value: number; mortgage: number } | null;
  relationship: { status: RelationshipStatus; quality: number; years: number };
  children: number;
  social: number; // friendship network 0..100
  family: number; // closeness to family 0..100
  health: number; // 0..100
  stress: number; // 0..100
  growth: number; // personal development 0..100
  location: 'home' | 'abroad';
  /** The household they grow up in (wealth 0..100 can change in childhood). */
  household: { wealth: number; structure: HouseholdStructure; parentsTogether: boolean };
  /** School performance 0..100 (childhood and adolescence). */
  academics: number;
  /** Core value now; it can change through experience. */
  value: CoreValue;
  /** Felt pressure to live up to family expectations 0..100. */
  expectation: number;
  /** Emotional wellbeing 0..100. */
  mood: number;
  /** Drive and sense of purpose 0..100. */
  motivation: number;
  /** Reliance on unhealthy coping habits 0..100. */
  coping: number;
  /** Substance-use difficulties, framed as a health condition with recovery. */
  substance: 'none' | 'struggling' | 'recovering';
  /** Care for a relative or other family responsibilities 0..100. */
  caregiving: number;
  /** Friction at work 0..100. */
  workConflict: number;
  /** Number of sustained interests outside work. */
  interests: number;
  /** Lasting effects of past events; they fade or expire. */
  modifiers: Modifier[];
  /** Persistent consequences: flag -> age it was set. */
  flags: Record<string, number>;
  /** Recurring people in this life, by role ('partner', 'friend', 'cofounder'…) → name. */
  people: Partial<Record<string, string>>;
  /** Everyone who has mattered in this life, by name. Nobody is removed. */
  npcs: Record<string, Npc>;
  /** What they want from life, and how strongly (see ambitions.ts). */
  ambitions: Partial<Record<AmbitionId, number>>;
  /** What this life has already lived through, so it is not served again. */
  history: LifeHistory;
  /** Id of the decision or event that put them on their current track. */
  trackOrigin?: string;
}

/** A persistent person in the protagonist's life. */
export interface Npc {
  id: string;
  name: string;
  /** Current role ('friend', 'partner', 'cofounder', 'acquaintance'…). */
  role: string;
  /** Every role they have held, in order: a friend who became a co-founder. */
  roles: string[];
  personality: { warmth: number; ambition: number; reliability: number; volatility: number };
  background: string;
  goals: string[];
  /** Their own situation, which changes over the years. */
  circumstances: string;
  /** 0..100. */
  closeness: number;
  trust: number;
  status: 'active' | 'dormant' | 'estranged' | 'lost';
  metAge: number;
  lastSeen: number;
  /** Their age relative to the protagonist. */
  ageOffset: number;
  memories: { age: number; eventId: string; title: string; tone: Tone }[];
}

export type AmbitionId =
  | 'financial-independence' | 'family-approval' | 'love' | 'achievement' | 'freedom'
  | 'recognition' | 'travel' | 'helping-others' | 'stability' | 'fulfilment';

/** Per-life registry used to keep events and dilemmas from repeating. */
export interface LifeHistory {
  /** Archetype id -> times it has happened. */
  count: Record<string, number>;
  /** `${archetype}:${scenario}` signatures already used. Never served twice. */
  signatures: string[];
  /** Dilemma shape -> last age a dilemma of that shape was asked. */
  shapes: Record<string, number>;
  /** Event category -> last age an event of that category happened. */
  categories: Record<string, number>;
  /** Age of the most recent dilemma (-1 = none yet). */
  lastDilemma: number;
  dilemmas: number;
  /** Ages of major and notable misfortunes from the library (library v6+ uses them to damp clusters). */
  hardships: { age: number; load: number }[];
}

/**
 * A lasting effect. `key` is either a state field drifted every year
 * (e.g. 'mood', 'stress', 'expenses') or 'p:<eventId>' — a multiplier on that
 * event's probability, which is how events make later events likelier
 * without guaranteeing them.
 */
export interface Modifier {
  key: string;
  amount: number;
  /** Last age at which it applies. */
  until: number;
  /** Fades linearly to nothing by `until`. */
  fade?: boolean;
  /** Event that created it. */
  source?: string;
  /** Title and age of the event that created it, for explanations. */
  sourceTitle?: string;
  label?: string;
}

/* ------------------------------------------------------------------- events */

export type Domain = 'career' | 'money' | 'relationships' | 'health' | 'growth' | 'place' | 'family' | 'world';
export type Tone = 'positive' | 'negative' | 'mixed' | 'neutral';
export type EventKind = 'decision' | 'outcome' | 'career' | 'chance' | 'world' | 'reaction' | 'milestone' | 'routine';
/** How an event came about. */
export type EventOrigin = 'decision' | 'random' | 'circumstance' | 'external' | 'response';
export type EventCategory = 'relationships' | 'career' | 'personal' | 'financial' | 'family' | 'unexpected';
export type Magnitude = 'minor' | 'notable' | 'major';

/** One contributing reason behind an event. */
export interface EventFactor {
  kind: 'decision' | 'history' | 'world' | 'luck' | 'disposition' | 'circumstance';
  label: string;
  /** Id of an earlier event, when the factor is one. */
  ref?: string;
}

export interface LifeEvent {
  id: string;
  age: number;
  kind: EventKind;
  domain: Domain;
  tone: Tone;
  title: string;
  detail: string;
  /** 0..1 — how much this event matters, used for layout and divergence notes. */
  weight: number;
  /** Id of the event / decision that led to this one, if any. */
  cause?: string;
  /** Why it happened: decisions, history, world conditions, luck, disposition. */
  factors?: EventFactor[];
  /** For decision events. */
  dilemmaId?: string;
  optionId?: string;
  auto?: boolean;
  /** Registry id, for events from the life-event library. */
  defId?: string;
  /** Which concrete scenario of the archetype this was. */
  scenario?: string;
  /** Names of the people who took part. */
  people?: string[];
  /** Sensitive-content tags, so the interface can offer to skip it. */
  sensitive?: string[];
  /** Later events this one made likelier (or less likely), as recorded when it happened. */
  raises?: { id: string; label: string; factor: number; until: number }[];
  origin?: EventOrigin;
  category?: EventCategory;
  magnitude?: Magnitude;
  /** Immediate effects in plain words ("Mood −12", "Single"). */
  effects?: string[];
  /** Lasting effects in plain words ("Stress raised for 3 years"). */
  lasting?: string[];
  /** Preferred photographs (library ids). */
  photo?: string[];
  /** For decisions: what was on the table. */
  choice?: { prompt: string; options: { id: string; label: string; summary: string; possibilities?: string[] }[] };
}

/* ------------------------------------------------------------------ metrics */

export type MetricKey =
  | 'financial'
  | 'career'
  | 'relationships'
  | 'growth'
  | 'lifestyle'
  | 'wellbeing'
  | 'fulfilment';

export type Metrics = Record<MetricKey, number>;

export interface YearRecord {
  age: number;
  metrics: Metrics;
  netWorth: number;
  income: number;
  state: LifeState; // snapshot at the end of the year
  events: LifeEvent[];
}

/* ----------------------------------------------------------------- dilemmas */

export interface DilemmaOptionView {
  id: string;
  label: string;
  summary: string;
  /** Possible outcomes in plain words — never a guarantee. */
  possibilities: string[];
}

export interface PendingDilemma {
  dilemmaId: string;
  /** 'life' = a planned life decision; 'response' = how to respond to an event. */
  type: 'life' | 'response';
  domain: Domain;
  age: number;
  title: string;
  prompt: string;
  context: string;
  options: DilemmaOptionView[];
  /** Sensitive-content tags: the user may skip the situation without penalty. */
  sensitive?: string[];
}

export interface WorldEvent {
  age: number; // aligned to the character's age
  id: string;
  title: string;
  detail: string;
  /** Strength of effect in that year (e.g. recession severity). */
  intensity: number;
  type: 'recession' | 'boom' | 'disruption' | 'housing' | 'political' | 'technology' | 'environment' | 'social' | 'regional';
}

export interface LifeResult {
  life: LifeId;
  years: YearRecord[];
  events: LifeEvent[];
  pending: PendingDilemma | null;
  complete: boolean;
}

export interface SimulationResult {
  A: LifeResult;
  B: LifeResult;
  world: WorldEvent[];
  /** Both lives have been simulated through this age (synchronised). */
  age: number;
  /** Lives waiting for the user at the synchronised age. */
  pending: LifeId[];
  complete: boolean;
}
