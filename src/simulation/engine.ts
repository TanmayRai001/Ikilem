import { streamsFor } from './seed';
import { END_AGE, START_AGE } from './profile';
import { advanceChildhood } from './childhood';
import { generateWorld, type World } from './world';
import { createInitialState, netWorthOf } from './state';
import { advanceCareer } from './careers';
import { advanceFinances, advanceRelationships, advanceWellbeing } from './systems';
import { rollLifeEvents } from './events/generator';
import { advancePeople, syncPeople } from './people';
import { advanceAmbitions, initialAmbitions, topAmbitions } from './ambitions';
import { ordinaryYear } from './ordinary';
import { computeMetrics } from './metrics';
import type { SimContext } from './context';
import { bandFor, ATTRIBUTES } from './profile';
import type { WorldYear } from './world';
import type {
  DecisionMap, EventFactor, LifeEvent, LifeId, LifeResult, LifeState, Metrics, Profile,
  SimulationResult, SimulationSettings, YearRecord,
} from './types';

const snapshot = (s: LifeState): LifeState => structuredClone(s);
const LUCK = ATTRIBUTES.find((a) => a.key === 'luck')!;
const TRACK_KINDS = new Set(['career', 'milestone']);

/**
 * Attaches the reasons behind an event: the decision or event it stems from,
 * world conditions, and how much chance was involved.
 */
function explain(e: Omit<LifeEvent, 'id' | 'age'>, s: LifeState, year: WorldYear, byId: Map<string, LifeEvent>): { factors: EventFactor[]; cause?: string } {
  const factors: EventFactor[] = [...(e.factors ?? [])];
  const add = (f: EventFactor) => factors.some((x) => x.label === f.label) || factors.push(f);
  const origin = !e.cause && TRACK_KINDS.has(e.kind) && (e.domain === 'career' || e.domain === 'money') ? s.trackOrigin : undefined;
  const causeId = e.cause ?? origin;
  const cause = causeId ? byId.get(causeId) : undefined;
  if (cause) {
    add(
      cause.kind === 'decision'
        ? { kind: 'decision', label: `Earlier decision: ${cause.title.toLowerCase()} (age ${cause.age})`, ref: cause.id }
        : { kind: 'history', label: `${cause.title} (age ${cause.age})`, ref: cause.id },
    );
  }
  if (e.kind !== 'decision' && (e.domain === 'career' || e.domain === 'money' || e.domain === 'place')) {
    if (year.recession > 0) add({ kind: 'world', label: year.recession > 0.7 ? 'A deep recession was under way' : 'An economic downturn was under way' });
    if (year.boom > 0) add({ kind: 'world', label: 'A boom made jobs and funding easier to find' });
    if (year.disruption > 0) add({ kind: 'world', label: 'A global disruption was under way' });
  }
  const luck = s.traits.luck;
  const band = bandFor(LUCK, luck).toLowerCase();
  if (e.kind === 'chance' && e.origin && e.origin !== 'random') {
    if (e.origin === 'circumstance' && (e.tone === 'positive' || e.tone === 'negative')) add({ kind: 'luck', label: 'Odds set by their circumstances; luck tilted them only slightly' });
  } else if (e.kind === 'chance') {
    if (e.tone === 'positive') add({ kind: 'luck', label: luck > 55 ? `Chance, made slightly likelier by ${band} luck` : luck < 45 ? `Chance, despite ${band} luck` : 'Chance, with ordinary luck' });
    else if (e.tone === 'negative') add({ kind: 'luck', label: luck < 45 ? `Chance, made slightly likelier by ${band} luck` : luck > 55 ? `Chance, despite ${band} luck` : 'Chance, with ordinary luck' });
    else add({ kind: 'luck', label: 'Chance' });
  } else if ((e.kind === 'outcome' || e.kind === 'career') && (e.tone === 'positive' || e.tone === 'negative')) {
    add({ kind: 'luck', label: 'Drawn from weighted odds; luck tilted them only slightly' });
  }
  return { factors, cause: e.cause };
}

/** How an event came about, when the emitter did not say. */
function originOf(e: Omit<LifeEvent, 'id' | 'age'>, factors: EventFactor[]): LifeEvent['origin'] {
  if (e.origin) return e.origin;
  if (e.kind === 'decision' || e.kind === 'outcome') return 'decision';
  if (e.kind === 'reaction') return 'response';
  if (e.cause || factors.some((f) => f.kind === 'decision' || f.kind === 'history')) return 'circumstance';
  if (factors.some((f) => f.kind === 'world')) return 'external';
  return e.kind === 'chance' ? 'random' : 'circumstance';
}

/**
 * LifeSimulationEngine: simulates one life year by year from birth until
 * `untilAge`, the horizon, or a decision that has no answer yet. Pure and
 * deterministic: the same profile, master seed, decisions, library version and
 * engine version always produce the same life.
 */
export function simulateLife(
  profile: Profile,
  settings: SimulationSettings,
  life: LifeId,
  decisions: DecisionMap,
  untilAge: number = END_AGE,
  world: World = generateWorld(streamsFor(settings.masterSeed).worldKey, START_AGE, END_AGE, profile.setting),
): LifeResult {
  const seeds = streamsFor(settings.masterSeed);
  const fortune = seeds.life(life);
  // Both lives start as the same person: the birth state uses only the master seed.
  const state = createInitialState(profile, seeds.master);
  state.ambitions = initialAmbitions(profile, state);
  const years: YearRecord[] = [];
  const events: LifeEvent[] = [];
  let prevMetrics: Metrics | null = null;
  let counter = 0;
  const byId = new Map<string, LifeEvent>();
  const last = Math.min(END_AGE, untilAge);

  for (let age = START_AGE; age <= last; age++) {
    // AnnualProgressionEngine — one year:
    // 1 read state · 2 childhood, career and relationship systems · 3-7 the
    // scenario engine: eligible archetypes, weights, selection, automatic or
    // asked, contextual options · 8 apply the response · 9 consequences,
    // wellbeing and money · 10 snapshot. Decisions arise only from scenarios.
    state.age = age;
    const yearEvents: LifeEvent[] = [];
    const ctx: SimContext = {
      profile,
      life,
      state,
      world,
      year: world.at(age),
      fortune,
      libraryVersion: settings.libraryVersion,
      frequency: settings.eventFrequency ?? 'balanced',
      coherent: settings.libraryVersion >= 5,
      controls: settings.controls ?? {},
      emit(e) {
        const { factors, cause } = explain(e, state, world.at(age), byId);
        const event: LifeEvent = { ...e, cause, factors, origin: originOf(e, factors), id: `${life}-${age}-${counter++}`, age };
        yearEvents.push(event);
        byId.set(event.id, event);
        return event;
      },
    };

    if (age < 18) advanceChildhood(ctx);
    const trackBeforeCareer = state.track;
    advanceCareer(ctx);
    if (state.track !== trackBeforeCareer) {
      const turn = [...yearEvents].reverse().find((e) => e.kind === 'career' || e.kind === 'milestone');
      if (turn) state.trackOrigin = turn.id;
    }
    advanceRelationships(ctx);
    syncPeople(state, fortune.key);
    const generated = rollLifeEvents(ctx, decisions);
    if (generated.pause) {
      // The year is replayed in full once the user has responded.
      return { life, years, events, pending: generated.pause, complete: false };
    }
    advanceWellbeing(ctx);
    advanceFinances(ctx);
    syncPeople(state, fortune.key);
    const peopleNews = advancePeople(state, fortune.fork(`y${age}/people`));
    const topBefore = topAmbitions(state, 1)[0]?.label;
    advanceAmbitions(state, netWorthOf(state), yearEvents);
    if (ctx.coherent) ordinaryYear(ctx, yearEvents, peopleNews, topBefore);

    const metrics = computeMetrics(state, profile, prevMetrics);
    prevMetrics = metrics;
    years.push({ age, metrics, netWorth: Math.round(netWorthOf(state)), income: state.income, state: snapshot(state), events: yearEvents });
    events.push(...yearEvents);
  }

  return { life, years, events, pending: null, complete: last >= END_AGE };
}

/** Drops everything after `age` so both lives are shown at the same point. */
function truncate(r: LifeResult, age: number): LifeResult {
  if ((r.years.at(-1)?.age ?? -1) <= age && !r.pending) return r;
  const keepPending = r.pending && r.pending.age === age + 1 ? r.pending : null;
  return {
    ...r,
    years: r.years.filter((y) => y.age <= age),
    events: r.events.filter((e) => e.age <= age),
    pending: keepPending,
    complete: false,
  };
}

/**
 * Parallel simulation with synchronised progression: both lives advance
 * through the same ages. If one life reaches a decision, the other waits at
 * that same age until it is resolved. The lives share only the starting
 * character and the historical era; their fortunes are independent.
 */
export function simulatePair(
  profile: Profile,
  settings: SimulationSettings,
  decisions: Record<LifeId, DecisionMap>,
  untilAge: number = END_AGE,
): SimulationResult {
  const world = generateWorld(streamsFor(settings.masterSeed).worldKey, START_AGE, END_AGE, profile.setting);
  let A = simulateLife(profile, settings, 'A', decisions.A, untilAge, world);
  let B = simulateLife(profile, settings, 'B', decisions.B, untilAge, world);
  const reached = (r: LifeResult) => (r.pending ? r.pending.age - 1 : r.years.at(-1)?.age ?? START_AGE - 1);
  const age = Math.min(reached(A), reached(B), Math.min(untilAge, END_AGE));
  A = truncate(A, age);
  B = truncate(B, age);
  const pending = (['A', 'B'] as const).filter((l) => (l === 'A' ? A : B).pending);
  return { A, B, world: world.events.filter((w) => w.age <= age), age, pending, complete: A.complete && B.complete };
}
