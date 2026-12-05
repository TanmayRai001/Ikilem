import { followOns } from './explain';
import { money, relationshipLabel } from './format';
import { ATTRIBUTES, LIFE_STAGES, stageOf } from './profile';
import type { Attributes, CoreValue, LifeEvent, LifeResult, LifeState, MetricKey, YearRecord } from './types';
import { ambitionConflicts, ambitionShifts, prioritiesByStage } from './ambitions';

/**
 * LifeComparisonEngine. Describes each life side by side and at its end,
 * without ever computing a single "better" score.
 */

export interface AgeComparisonRow {
  label: string;
  a: string;
  b: string;
}

const EDUCATION: Record<LifeState['education'], string> = { school: 'At school', none: 'No degree', studying: 'At university', degree: 'Degree' };
const VALUE: Record<CoreValue, string> = { security: 'Security', achievement: 'Achievement', connection: 'Connection', freedom: 'Freedom' };

export const educationLabel = (s: LifeState) => (s.age < 18 ? `${EDUCATION.school} (record ${Math.round(s.academics)}/100)` : EDUCATION[s.education]);
export const familyLabel = (s: LifeState) =>
  [s.children ? `${s.children} ${s.children === 1 ? 'child' : 'children'}` : null, s.caregiving > 30 ? 'caring for a relative' : null, s.flags.estranged !== undefined ? 'estranged' : null]
    .filter(Boolean)
    .join(', ') || (s.age < 18 ? (s.household.parentsTogether ? 'Two caregivers' : 'One household of several') : 'No dependants');
export const wellbeingLabel = (s: LifeState) => (s.mood > 70 ? 'Thriving' : s.mood > 55 ? 'Content' : s.mood > 42 ? 'Mixed' : s.mood > 30 ? 'Struggling' : 'In difficulty');

const lens = (m: number) => `${Math.round(m)}`;

/** Both lives at the same age, row by row. */
export function compareAt(a: YearRecord | undefined, b: YearRecord | undefined): AgeComparisonRow[] {
  const row = (label: string, f: (r: YearRecord) => string): AgeComparisonRow => ({ label, a: a ? f(a) : '—', b: b ? f(b) : '—' });
  return [
    row('Education', (r) => educationLabel(r.state)),
    row('Occupation', (r) => r.state.title),
    row('Net worth', (r) => money(r.netWorth)),
    row('Relationships', (r) => relationshipLabel(r.state)),
    row('Family', (r) => familyLabel(r.state)),
    row('Wellbeing', (r) => wellbeingLabel(r.state)),
    row('Values most', (r) => VALUE[r.state.value]),
  ];
}

export const LENSES: { key: MetricKey; label: string }[] = [
  { key: 'financial', label: 'Financial' },
  { key: 'career', label: 'Career' },
  { key: 'relationships', label: 'Relationships' },
  { key: 'wellbeing', label: 'Wellbeing' },
  { key: 'lifestyle', label: 'Lifestyle' },
  { key: 'growth', label: 'Growth' },
  { key: 'fulfilment', label: 'Satisfaction' },
];
export { lens };

/* ------------------------------------------------------------ retrospective */

export interface Retrospective {
  final: { age: number; title: string; netWorth: string; relationship: string; place: string; wellbeing: string; health: string; value: string };
  careerHistory: { from: number; to: number; title: string }[];
  relationships: { age: number; title: string; tone: LifeEvent['tone'] }[];
  financialJourney: { age: number; netWorth: number }[];
  decisions: LifeEvent[];
  influential: LifeEvent[];
  setbacks: LifeEvent[];
  achievements: LifeEvent[];
  growth: { trait: string; from: number; to: number }[];
  valueChanges: { age: number; to: string }[];
  unresolved: string[];
  chapters: { stage: string; from: number; to: number; events: LifeEvent[] }[];
  /** The people who mattered most, from the persistent cast and their shared memories. */
  people: { name: string; roles: string[]; status: string; closeness: number; metAge: number; lastSeen: number; background: string; first: string; last: string; moments: number }[];
  unexpected: LifeEvent[];
  difficultPeriods: { from: number; to: number; events: string[] }[];
  priorities: ReturnType<typeof prioritiesByStage>;
  ambitionShifts: { age: number; to: string }[];
  conflicts: string[];
  /** Chronological moments for the memory gallery: recorded events only. */
  memories: LifeEvent[];
}

const notable = (e: LifeEvent) => e.kind !== 'reaction' && (e.weight >= 0.5 || e.kind === 'decision');

/** A full account of one life, for the age-80 summary. */
export function retrospective(life: LifeResult, start: Attributes): Retrospective | null {
  const last = life.years.at(-1);
  if (!last) return null;
  const s = last.state;

  // Career history: consecutive spans of the same title (adult years only).
  const careerHistory: Retrospective['careerHistory'] = [];
  for (const y of life.years.filter((y) => y.age >= 16)) {
    const prev = careerHistory.at(-1);
    if (prev && prev.title === y.state.title) prev.to = y.age;
    else careerHistory.push({ from: y.age, to: y.age, title: y.state.title });
  }

  const relationships = life.events
    .filter((e) => e.domain === 'relationships' && e.kind !== 'reaction' && (e.weight >= 0.4 || /marr|divorce|separat|partner|love/i.test(e.title)))
    .map((e) => ({ age: e.age, title: e.title, tone: e.tone }));

  const financialJourney = life.years.filter((y) => y.age % 5 === 0 || y === last).map((y) => ({ age: y.age, netWorth: y.netWorth }));

  const influence = (e: LifeEvent) => e.weight * 2 + followOns(life, e, 8).length * 0.6 + (e.kind === 'decision' ? 0.5 : 0);
  const influential = life.events.filter((e) => e.kind !== 'reaction').sort((x, y) => influence(y) - influence(x)).slice(0, 6).sort((x, y) => x.age - y.age);

  const setbacks = life.events.filter((e) => e.tone === 'negative' && e.weight >= 0.55).slice(0, 12);
  const achievements = life.events.filter((e) => e.tone === 'positive' && e.weight >= 0.5 && e.kind !== 'reaction').slice(0, 12);

  const growth = ATTRIBUTES.filter((a) => a.group !== 'internal' && a.key !== 'luck')
    .map((a) => ({ trait: a.label, from: Math.round(start[a.key]), to: Math.round(s.traits[a.key]) }))
    .filter((g) => Math.abs(g.to - g.from) >= 8)
    .sort((x, y) => Math.abs(y.to - y.from) - Math.abs(x.to - x.from));

  const valueChanges: Retrospective['valueChanges'] = [];
  let v = life.years[0]?.state.value;
  for (const y of life.years) {
    if (y.state.value !== v) {
      v = y.state.value;
      valueChanges.push({ age: y.age, to: VALUE[v] });
    }
  }

  const unresolved = [
    s.debt > 20000 ? `Still carrying ${money(s.debt)} of debt` : null,
    s.flags.estranged !== undefined ? 'Estranged from their family' : null,
    s.substance === 'struggling' ? 'Still struggling with substance use' : s.substance === 'recovering' ? 'Still in recovery' : null,
    s.caregiving > 30 ? 'Caring for a relative' : null,
    s.social < 35 && s.relationship.status !== 'married' && s.relationship.status !== 'partnered' ? 'Often lonely' : null,
    s.flags.chronic !== undefined ? 'Living with a chronic illness' : null,
    s.flags.disability !== undefined ? 'Living with a disability' : null,
    s.flags.livingExpectations !== undefined && s.flags.ownPath === undefined ? 'Never quite sure whose ambition they followed' : null,
    s.flags.regret !== undefined ? 'An unanswered question about the road not taken' : null,
    s.flags.riskyCircle !== undefined ? 'Still entangled with a harmful circle' : null,
  ].filter((x): x is string => !!x);

  const chapters = LIFE_STAGES.filter((st) => st.from <= last.age).map((st) => ({
    stage: st.label,
    from: st.from,
    to: Math.min(st.to, last.age),
    events: life.events.filter((e) => e.age >= st.from && e.age <= st.to && notable(e)).slice(0, 8),
  }));

  const people = Object.values(s.npcs ?? {})
    .filter((n) => n.memories.length > 0)
    .map((n) => ({ n, score: n.memories.length * 4 + n.closeness + (n.lastSeen - n.metAge) * 0.5 }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 8)
    .map(({ n }) => ({
      name: n.name,
      roles: n.roles,
      status: n.status,
      closeness: Math.round(n.closeness),
      metAge: n.metAge,
      lastSeen: n.lastSeen,
      background: n.background,
      first: `${n.memories[0].title} (age ${n.memories[0].age})`,
      last: `${n.memories.at(-1)!.title} (age ${n.memories.at(-1)!.age})`,
      moments: n.memories.length,
    }));

  const unexpected = life.events.filter((e) => (e.origin === 'random' || e.origin === 'external') && e.defId && e.magnitude !== 'minor').slice(0, 12);

  const difficultPeriods: Retrospective['difficultPeriods'] = [];
  let run: YearRecord[] = [];
  const flush = () => {
    if (run.length >= 2) difficultPeriods.push({ from: run[0].age, to: run.at(-1)!.age, events: life.events.filter((e) => e.age >= run[0].age && e.age <= run.at(-1)!.age && e.tone === 'negative' && e.kind !== 'reaction' && e.kind !== 'routine').slice(0, 4).map((e) => e.title) });
    run = [];
  };
  for (const y of life.years) {
    if (y.age >= 12 && (y.state.mood < 42 || y.state.stress > 72)) run.push(y);
    else flush();
  }
  flush();

  const memories = life.events
    .filter((e) => e.kind !== 'reaction' && e.kind !== 'routine' && (e.kind === 'decision' || e.kind === 'milestone' || e.weight >= 0.5 || (e.people?.length && e.weight >= 0.3)))
    .slice(0, 40);

  return {
    people,
    unexpected,
    difficultPeriods,
    priorities: prioritiesByStage(life),
    ambitionShifts: ambitionShifts(life),
    conflicts: ambitionConflicts(s, last.netWorth).map((c) => c.text),
    memories,
    final: {
      age: last.age,
      title: s.title,
      netWorth: money(last.netWorth),
      relationship: relationshipLabel(s),
      place: s.location === 'abroad' ? 'Living abroad' : 'In their home country',
      wellbeing: wellbeingLabel(s),
      health: s.health > 75 ? 'Good health' : s.health > 55 ? 'Fair health' : 'Poor health',
      value: VALUE[s.value],
    },
    careerHistory,
    relationships,
    financialJourney,
    decisions: life.events.filter((e) => e.kind === 'decision'),
    influential,
    setbacks,
    achievements,
    growth,
    valueChanges,
    unresolved,
    chapters,
  };
}

export { stageOf };
