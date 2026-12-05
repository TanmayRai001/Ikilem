import { clamp } from './math';
import { LIFE_STAGES } from './profile';
import type { AmbitionId, LifeEvent, LifeResult, LifeState, Profile } from './types';

/**
 * Personal ambitions and values. Every life carries ten ambitions with a
 * strength 0..100. They start from the character (values, temperament,
 * family expectations), drift with life stage and circumstances, and are
 * nudged by what happens. Fulfilled ambitions lose urgency; frustrated ones
 * grow or fade depending on temperament.
 */
export const AMBITIONS: { id: AmbitionId; label: string }[] = [
  { id: 'financial-independence', label: 'Financial independence' },
  { id: 'family-approval', label: 'Family approval' },
  { id: 'love', label: 'Love' },
  { id: 'achievement', label: 'Professional achievement' },
  { id: 'freedom', label: 'Freedom' },
  { id: 'recognition', label: 'Recognition' },
  { id: 'travel', label: 'Travel' },
  { id: 'helping-others', label: 'Helping others' },
  { id: 'stability', label: 'Stability' },
  { id: 'fulfilment', label: 'Personal fulfilment' },
];
export const AMBITION_LABEL = Object.fromEntries(AMBITIONS.map((a) => [a.id, a.label])) as Record<AmbitionId, string>;

const t = (v: number) => v / 100;

export function initialAmbitions(p: Profile, s: LifeState): Record<AmbitionId, number> {
  const a = s.traits;
  const v = p.value;
  return {
    'financial-independence': clamp(20 + t(a.thrift) * 25 + (p.household.income === 'struggling' ? 15 : 0)),
    'family-approval': clamp(10 + s.expectation * 0.5 + t(a.approval) * 20),
    love: clamp(25 + t(a.attachment) * 25 + (v === 'connection' ? 20 : 0)),
    achievement: clamp(15 + t(a.ambition) * 35 + (v === 'achievement' ? 20 : 0)),
    freedom: clamp(15 + t(a.independence) * 30 + (v === 'freedom' ? 20 : 0)),
    recognition: clamp(10 + t(a.approval) * 20 + t(a.ambition) * 15),
    travel: clamp(10 + t(a.curiosity) * 30 + (p.childhood.exposure === 'wide' ? 10 : 0)),
    'helping-others': clamp(10 + t(a.empathy) * 30),
    stability: clamp(15 + (100 - a.risk) * 0.25 + (v === 'security' ? 20 : 0)),
    fulfilment: clamp(20 + t(a.curiosity) * 20),
  };
}

/** How fulfilled an ambition is right now, 0..100, from the life's actual state. */
export function fulfilment(id: AmbitionId, s: LifeState, netWorth: number): number {
  switch (id) {
    case 'financial-independence': return clamp(netWorth / 8000);
    case 'family-approval': return clamp(s.family * 0.6 + (100 - s.expectation) * 0.4 - (s.flags.estranged !== undefined ? 40 : 0));
    case 'love': return s.relationship.status === 'married' || s.relationship.status === 'partnered' ? clamp(40 + s.relationship.quality * 0.6) : s.relationship.status === 'dating' ? 45 : 15;
    case 'achievement': return clamp(s.level * 9 + (s.flags.breakthrough !== undefined ? 20 : 0) + (s.flags.exited !== undefined ? 25 : 0));
    case 'freedom': return clamp(60 - s.children * 10 - (s.track === 'employee' ? 15 : 0) + (s.track === 'founder' || s.track === 'creative' || s.track === 'retired' ? 20 : 0) - (s.debt > 30000 ? 20 : 0));
    case 'recognition': return clamp(s.level * 6 + (s.flags.famous !== undefined ? 50 : 0) + (s.flags.recognised !== undefined ? 25 : 0));
    case 'travel': return clamp((s.location === 'abroad' ? 70 : 10) + (s.flags.gapYear !== undefined ? 25 : 0));
    case 'helping-others': return clamp(s.caregiving * 0.6 + (s.flags.guardian !== undefined ? 30 : 0) + s.growth * 0.3);
    case 'stability': return clamp(70 - s.stress * 0.5 + (s.home ? 20 : 0) - (s.track === 'between' ? 25 : 0) - (s.debt > 20000 ? 15 : 0));
    case 'fulfilment': return clamp(s.satisfaction * 0.5 + s.growth * 0.3 + s.mood * 0.2);
  }
}

/** Direct nudges from particular kinds of event. */
const NUDGES: Record<string, Partial<Record<AmbitionId, number>>> = {
  poverty: { stability: 10, 'financial-independence': 8, travel: -4 },
  bankruptcy: { stability: 12, 'financial-independence': 6, achievement: -4 },
  'lottery-win': { 'financial-independence': -18, freedom: 6, travel: 6 },
  'sudden-wealth': { 'financial-independence': -15, freedom: 6 },
  'unexpected-breakup': { love: -3, freedom: 4 },
  betrayal: { love: -6, stability: 4 },
  'fall-in-love': { love: 6 },
  emigrate: { travel: -12, freedom: 4 },
  caregiver: { 'helping-others': 8, freedom: -4 },
  'career-peak': { achievement: -10, recognition: -6, fulfilment: 6 },
  fame: { recognition: -18, freedom: 6 },
  'parents-disappointed': { 'family-approval': 4, freedom: 5 },
  'break-with-expectations': { 'family-approval': -12, freedom: 8 },
  'new-purpose': { fulfilment: 10, 'helping-others': 6 },
  'seek-support': { fulfilment: 4 },
  'burnout-spiral': { achievement: -6, stability: 6, fulfilment: 6 },
  'sudden-dismissal': { stability: 8, achievement: 3 },
  bereavement: { love: 4, fulfilment: 4, achievement: -3 },
  'unexpected-parenthood': { stability: 8, love: 4, freedom: -6 },
  'school-ends': { freedom: 4 },
};

/** Yearly drift towards what this stage of life and these circumstances pull for. */
export function advanceAmbitions(s: LifeState, netWorth: number, events: LifeEvent[]) {
  const a = s.ambitions as Record<AmbitionId, number>;
  if (!Object.keys(a).length) return;
  const age = s.age;
  const pull: Partial<Record<AmbitionId, number>> = {
    freedom: age >= 13 && age <= 30 ? 6 + (s.traits.independence - 50) * 0.08 : age > 60 ? -2 : 0,
    'family-approval': age < 18 ? s.expectation * 0.04 : -1.5,
    achievement: age >= 20 && age <= 55 ? (s.traits.ambition - 50) * 0.06 + 1 : age > 62 ? -4 : 0,
    recognition: age > 60 ? -3 : 0,
    stability: (s.children > 0 ? 3 : 0) + (s.debt > 20000 ? 3 : 0) + (age > 35 ? 1 : 0),
    love: s.relationship.status === 'single' && s.social < 45 ? 3 : 0,
    'helping-others': age > 50 ? 3 : 0,
    fulfilment: age > 45 ? 2.5 : 0,
    travel: age >= 18 && age <= 35 ? 1.5 : age > 70 ? -2 : 0,
  };
  for (const { id } of AMBITIONS) {
    const met = fulfilment(id, s, netWorth);
    // Fulfilled ambitions lose urgency; long-frustrated ones fade for the steady and sharpen for the restless.
    const satisfied = met > 70 ? -2.5 : met < 25 ? (s.traits.steadiness > 55 ? -0.8 : 1) : 0;
    a[id] = clamp(a[id] + (pull[id] ?? 0) * 0.5 + satisfied);
  }
  for (const e of events) {
    const n = e.defId ? NUDGES[e.defId] : undefined;
    if (n) for (const [id, d] of Object.entries(n) as [AmbitionId, number][]) a[id] = clamp(a[id] + d);
  }
}

export const topAmbitions = (s: LifeState, n = 3) =>
  (Object.entries(s.ambitions) as [AmbitionId, number][]).sort((x, y) => y[1] - x[1]).slice(0, n).map(([id, v]) => ({ id, label: AMBITION_LABEL[id], strength: Math.round(v) }));

export interface AmbitionConflict {
  kind: 'family' | 'circumstance' | 'inner';
  text: string;
}

/** Tensions between what they want, what their family expects and what life has given them. */
export function ambitionConflicts(s: LifeState, netWorth: number): AmbitionConflict[] {
  const a = s.ambitions as Record<AmbitionId, number>;
  if (!Object.keys(a).length) return [];
  const out: AmbitionConflict[] = [];
  const top = topAmbitions(s, 2).map((x) => x.id);
  if (s.expectation > 50 && top.some((id) => id === 'freedom' || id === 'travel' || id === 'fulfilment') && s.flags.livingExpectations !== undefined)
    out.push({ kind: 'family', text: `Wants ${AMBITION_LABEL[top[0]].toLowerCase()}, while their family still expects a conventional path` });
  for (const id of top) if (a[id] > 60 && fulfilment(id, s, netWorth) < 25) out.push({ kind: 'circumstance', text: `${AMBITION_LABEL[id]} matters deeply and is out of reach` });
  if (a.freedom > 60 && a.stability > 60) out.push({ kind: 'inner', text: 'Torn between freedom and stability' });
  if (a.achievement > 65 && a.love > 65 && s.flags.workaholic !== undefined) out.push({ kind: 'inner', text: 'Ambition at work is crowding out love' });
  return out;
}

/** Their top priorities at the end of each life stage, from the recorded yearly state. */
export function prioritiesByStage(life: LifeResult) {
  return LIFE_STAGES.map((st) => {
    const y = [...life.years].reverse().find((r) => r.age <= st.to && r.age >= st.from);
    return y ? { stage: st.label, age: y.age, top: topAmbitions(y.state, 3) } : null;
  }).filter((x): x is NonNullable<typeof x> => !!x && x.top.length > 0);
}

/** Which ambition rose to first place, and when. */
export function ambitionShifts(life: LifeResult): { age: number; to: string }[] {
  const out: { age: number; to: string }[] = [];
  let current = '';
  for (const y of life.years) {
    const top = topAmbitions(y.state, 1)[0];
    if (top && top.id !== current) {
      if (current) out.push({ age: y.age, to: top.label });
      current = top.id;
    }
  }
  return out;
}
