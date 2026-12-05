import type { Rng } from '../rng';
import { clamp } from '../math';
import type { AttributeKey, LifeState, Modifier } from '../types';

/** Personality traits (stored on state.traits). 'social' is the friendship network, not the trait. */
const TRAITS = new Set<string>(['confidence', 'steadiness', 'ambition', 'empathy', 'impulsiveness', 'thrift', 'attachment', 'approval', 'risk', 'curiosity', 'independence', 'intelligence', 'discipline']);
import type { Amount, EffectSpec, FollowUp, LastingSpec, StatKey } from './types';

const STAT_LABEL: Record<StatKey, string> = {
  mood: 'Mood',
  motivation: 'Motivation',
  stress: 'Stress',
  health: 'Health',
  social: 'Friendships',
  family: 'Family closeness',
  growth: 'Personal growth',
  coping: 'Unhealthy coping',
  caregiving: 'Family responsibilities',
  workConflict: 'Friction at work',
  satisfaction: 'Work satisfaction',
  quality: 'Relationship',
  expectation: 'Family expectations felt',
  academics: 'School performance',
  independence: 'Independence',
  intelligence: 'Learning aptitude',
  discipline: 'Discipline',
  confidence: 'Confidence',
  steadiness: 'Resilience',
  ambition: 'Ambition',
  empathy: 'Empathy',
  impulsiveness: 'Impulsiveness',
  thrift: 'Financial discipline',
  attachment: 'Family attachment',
  approval: 'Need for approval',
  risk: 'Risk tolerance',
  curiosity: 'Curiosity',
};

const roll = (a: Amount, r: Rng) => (typeof a === 'number' ? a : r.range(a[0], a[1]));
const k = (n: number) => `$${Math.round(Math.abs(n) / 1000)}k`;

function getStat(s: LifeState, key: StatKey): number {
  switch (key) {
    case 'quality':
      return s.relationship.quality;
    default:
      return TRAITS.has(key) ? s.traits[key as AttributeKey] : s[key as Exclude<StatKey, 'quality'> & keyof LifeState] as number;
  }
}

function setStat(s: LifeState, key: StatKey, v: number) {
  const value = clamp(v);
  switch (key) {
    case 'quality':
      if (s.relationship.status !== 'single' && s.relationship.status !== 'separated') s.relationship.quality = value;
      break;
    default:
      if (TRAITS.has(key)) s.traits[key as AttributeKey] = value;
      else (s as unknown as Record<string, number>)[key] = value;
  }
}

/** Adds money, turning any shortfall into debt. */
export function addMoney(s: LifeState, amount: number) {
  s.savings += Math.round(amount);
  if (s.savings < 0) {
    s.debt += -s.savings;
    s.savings = 0;
  }
}

/** Applies immediate effects; returns them in plain words for the interface. */
export function applyEffects(s: LifeState, spec: EffectSpec | undefined, r: Rng): string[] {
  if (!spec) return [];
  const out: string[] = [];
  for (const [key, amt] of Object.entries(spec.stats ?? {}) as [StatKey, Amount][]) {
    if (key === 'quality' && (s.relationship.status === 'single' || s.relationship.status === 'separated')) continue;
    const before = getStat(s, key);
    const plastic = TRAITS.has(key) && s.age < 18 ? 1.5 : 1; // personality forms in childhood
    setStat(s, key, before + roll(amt, r) * plastic);
    const d = Math.round(getStat(s, key) - before);
    if (d) out.push(`${STAT_LABEL[key]} ${d > 0 ? '+' : '−'}${Math.abs(d)}`);
  }
  if (spec.savingsPct !== undefined && s.savings > 0) {
    const d = Math.round(s.savings * roll(spec.savingsPct, r));
    addMoney(s, d);
    if (Math.abs(d) >= 1000) out.push(`Savings ${d > 0 ? '+' : '−'}${k(d)}`);
  }
  if (spec.savings !== undefined) {
    const d = Math.round(roll(spec.savings, r));
    addMoney(s, d);
    if (Math.abs(d) >= 1000) out.push(`${d > 0 ? 'Savings +' : 'Cost '}${k(d)}`);
  }
  if (spec.debt !== undefined) {
    const d = Math.round(roll(spec.debt, r));
    s.debt = Math.max(0, s.debt + d);
    if (Math.abs(d) >= 1000) out.push(`Debt ${d > 0 ? '+' : '−'}${k(d)}`);
  }
  if (spec.level) {
    s.level = Math.max(0, Math.min(10, s.level + spec.level));
    out.push(spec.level > 0 ? 'A step up in standing' : 'A step down in standing');
  }
  return out;
}

const LASTING_LABEL: Record<string, [string, string]> = {
  mood: ['Mood lifted', 'Mood lowered'],
  stress: ['Stress raised', 'Stress eased'],
  health: ['Health improving', 'Health declining'],
  social: ['Friendships growing', 'Friendships thinning'],
  motivation: ['Motivation rising', 'Motivation falling'],
  growth: ['Ongoing personal growth', 'Growth stalling'],
  coping: ['Unhealthy coping increasing', 'Unhealthy coping easing'],
  quality: ['Relationship strengthening', 'Relationship under strain'],
  workConflict: ['Friction at work rising', 'Friction at work easing'],
  expenses: ['Ongoing extra costs', 'Lower costs'],
  family: ['Family drawing closer', 'Family drifting apart'],
  expectation: ['Family pressure growing', 'Family pressure easing'],
};

/** Records lasting effects and follow-up odds; returns them in plain words. */
export function addLasting(
  s: LifeState,
  lasting: LastingSpec[] | undefined,
  followUps: FollowUp[] | undefined,
  source: string,
  labelOf: (id: string) => string,
): string[] {
  const out: string[] = [];
  for (const l of lasting ?? []) {
    s.modifiers.push({ key: l.key, amount: l.amount, until: s.age + l.years, fade: l.fade, source });
    const [up, down] = LASTING_LABEL[l.key] ?? [l.key, l.key];
    const positiveWord = l.key === 'stress' || l.key === 'expenses' || l.key === 'coping' || l.key === 'workConflict' ? l.amount > 0 : l.amount > 0;
    out.push(`${positiveWord ? up : down} for ${l.years} year${l.years > 1 ? 's' : ''}`);
  }
  const likelier = (followUps ?? []).filter((f) => f.factor > 1);
  const lessLikely = (followUps ?? []).filter((f) => f.factor < 1);
  for (const f of followUps ?? []) {
    s.modifiers.push({ key: `p:${f.id}`, amount: f.factor, until: s.age + f.years, source, label: labelOf(f.id) });
  }
  if (likelier.length) out.push(`Likelier for a while: ${likelier.map((f) => labelOf(f.id)).join(', ')}`);
  if (lessLikely.length) out.push(`Less likely for a while: ${lessLikely.map((f) => labelOf(f.id)).join(', ')}`);
  return out;
}

const DRIFT_KEYS = new Set<string>(['mood', 'stress', 'health', 'social', 'motivation', 'growth', 'coping', 'quality', 'workConflict', 'family', 'expectation']);

/** Keys a lasting effect may use: yearly stat drifts, or extra yearly costs. */
export const LASTING_KEYS: ReadonlySet<string> = new Set([...DRIFT_KEYS, 'expenses']);

/** Yearly: apply stat drifts from active modifiers and drop expired ones. */
export function tickModifiers(s: LifeState) {
  s.modifiers = s.modifiers.filter((m) => m.until >= s.age);
  for (const m of s.modifiers) {
    if (!DRIFT_KEYS.has(m.key)) continue;
    const strength = m.fade ? Math.max(0.25, (m.until - s.age + 1) / (m.until - s.age + 2)) : 1;
    const key = m.key as StatKey;
    setStat(s, key, getStat(s, key) + m.amount * strength);
  }
}

/** Extra yearly costs from active modifiers. */
export const extraExpenses = (s: LifeState) => s.modifiers.filter((m) => m.key === 'expenses' && m.until >= s.age).reduce((t, m) => t + m.amount, 0);

/** Combined odds multiplier for an event, and the modifiers responsible. */
export function oddsFor(s: LifeState, id: string): { factor: number; sources: Modifier[] } {
  const active = s.modifiers.filter((m) => m.key === `p:${id}` && m.until >= s.age);
  return { factor: active.reduce((t, m) => t * m.amount, 1), sources: active };
}
