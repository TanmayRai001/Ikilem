import { EVENT_BY_ID } from './events/registry';
import { money, relationshipLabel } from './format';
import type { LifeEvent, LifeId, LifeResult, MetricKey, SimulationResult, YearRecord } from './types';

/**
 * Read-only analysis of simulation results, used to explain events. No UI
 * concerns here: callers decide how to present it.
 */

export interface Change {
  label: string;
  value: string;
  delta: number;
  /** true = favourable, false = adverse, null = neither. */
  good: boolean | null;
}

export interface Consequences {
  changes: Change[];
  /** Shifts in circumstance, e.g. "Founder, early-stage venture → Between jobs". */
  transitions: string[];
  /** Ages the comparison spans. */
  from: number;
  to: number;
}

const METRIC_LABEL: Partial<Record<MetricKey, string>> = {
  financial: 'Financial stability',
  career: 'Career',
  relationships: 'Relationships',
  wellbeing: 'Wellbeing',
  fulfilment: 'Fulfilment',
  growth: 'Personal growth',
};

const yearAt = (life: LifeResult, age: number) => life.years.find((y) => y.age === age);

/** What changed across the year the event happened in (end of previous year → end of this year). */
export function consequencesOf(life: LifeResult, event: LifeEvent): Consequences | null {
  const cur = yearAt(life, event.age);
  const prev = yearAt(life, event.age - 1);
  if (!cur || !prev) return null;
  const changes: Change[] = [];
  const nw = cur.netWorth - prev.netWorth;
  if (Math.abs(nw) >= 1000) changes.push({ label: 'Net worth', value: money(nw, { sign: true }), delta: nw, good: nw > 0 });
  const inc = cur.income - prev.income;
  if (Math.abs(inc) >= 1000) changes.push({ label: 'Annual income', value: money(inc, { sign: true }), delta: inc, good: inc > 0 });
  const debt = cur.state.debt - prev.state.debt;
  if (Math.abs(debt) >= 1000) changes.push({ label: 'Debt', value: money(debt, { sign: true }), delta: debt, good: debt < 0 });
  for (const key of Object.keys(METRIC_LABEL) as MetricKey[]) {
    const d = Math.round(cur.metrics[key] - prev.metrics[key]);
    if (Math.abs(d) >= 3) changes.push({ label: METRIC_LABEL[key]!, value: `${d > 0 ? '+' : '−'}${Math.abs(d)}`, delta: d, good: d > 0 });
  }
  changes.sort((a, b) => Number(b.label === 'Net worth') - Number(a.label === 'Net worth'));

  const transitions: string[] = [];
  if (cur.state.title !== prev.state.title) transitions.push(`${prev.state.title} → ${cur.state.title}`);
  const ra = relationshipLabel(prev.state);
  const rb = relationshipLabel(cur.state);
  if (ra !== rb) transitions.push(`${ra} → ${rb}`);
  if (cur.state.location !== prev.state.location) transitions.push(cur.state.location === 'abroad' ? 'Home country → Abroad' : 'Abroad → Home country');
  return { changes: changes.slice(0, 6), transitions, from: prev.age, to: cur.age };
}

/** Later events this one led to: explicit links first, then same-area events soon after. */
export function followOns(life: LifeResult, event: LifeEvent, limit = 4): LifeEvent[] {
  const later = life.events.filter((e) => e.age >= event.age && e.id !== event.id);
  const linked = later.filter((e) => e.cause === event.id || e.factors?.some((f) => f.ref === event.id));
  const near = later.filter(
    (e) => !linked.includes(e) && e.domain === event.domain && e.age <= event.age + 4 && e.kind !== 'reaction' && e.weight >= 0.4,
  );
  return [...linked, ...near].slice(0, limit);
}

/** Events in both lives at one age. */
export function eventsAtAge(result: SimulationResult, age: number): { life: LifeId; event: LifeEvent }[] {
  return (['A', 'B'] as const).flatMap((life) => result[life].events.filter((e) => e.age === age).map((event) => ({ life, event })));
}

export interface DecisionContext {
  dilemmaTitle: string;
  prompt: string;
  options: { id: string; label: string; summary: string; chosen: boolean; possibilities: string[] }[];
  other: { life: LifeId; label: string; age: number; same: boolean } | null;
}

/** For a decision event: the options on the table and what the other life did. */
export function decisionContext(result: SimulationResult, life: LifeId, event: LifeEvent): DecisionContext | null {
  if (event.kind !== 'decision' || !event.dilemmaId) return null;
  const choice = event.choice;
  if (!choice) return null;
  const trigger = event.cause ? result[life].events.find((e) => e.id === event.cause) : undefined;
  const otherLife: LifeId = life === 'A' ? 'B' : 'A';
  const base = event.dilemmaId.split('@')[0];
  const theirs = result[otherLife].events.find((e) => e.kind === 'decision' && e.dilemmaId?.split('@')[0] === base);
  return {
    dilemmaTitle: trigger?.title ?? EVENT_BY_ID[base]?.label ?? event.title,
    prompt: choice.prompt,
    options: choice.options.map((o) => ({ id: o.id, label: o.label, summary: o.summary, possibilities: o.possibilities ?? [], chosen: o.id === event.optionId })),
    other: theirs ? { life: otherLife, label: theirs.title, age: theirs.age, same: theirs.optionId === event.optionId } : null,
  };
}

/** The year record at an age, or the closest earlier one. */
export function recordAtOrBefore(life: LifeResult, age: number): YearRecord | undefined {
  let found: YearRecord | undefined;
  for (const y of life.years) {
    if (y.age > age) break;
    found = y;
  }
  return found;
}
