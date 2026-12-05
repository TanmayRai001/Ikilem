import { clamp, tanhExact } from './math';
import { netWorthOf } from './state';
import type { LifeState, MetricKey, Metrics, Profile } from './types';

export interface MetricMeta {
  key: MetricKey;
  label: string;
  short: string;
  description: string;
}

/** Seven separate lenses. Deliberately no combined "score". */
export const METRICS: MetricMeta[] = [
  { key: 'financial', label: 'Financial stability', short: 'Finance', description: 'Net worth for their age, income and the weight of debt.' },
  { key: 'career', label: 'Career progression', short: 'Career', description: 'Standing and momentum in their chosen work.' },
  { key: 'relationships', label: 'Relationships', short: 'Relations', description: 'Partner, friendships, family and children.' },
  { key: 'growth', label: 'Personal growth', short: 'Growth', description: 'Learning, perspective and range of experience.' },
  { key: 'lifestyle', label: 'Lifestyle', short: 'Lifestyle', description: 'Comfort, freedom of time and quality of surroundings.' },
  { key: 'wellbeing', label: 'Wellbeing', short: 'Wellbeing', description: 'Physical health and freedom from chronic stress.' },
  { key: 'fulfilment', label: 'Life fulfilment', short: 'Fulfilment', description: 'How well life matches what this person values.' },
];

const tanh = tanhExact; // engine-independent, unlike Math.tanh

function careerScore(s: LifeState): number {
  switch (s.track) {
    case 'school':
      return 20;
    case 'student':
      return 30 + s.growth * 0.1;
    case 'entry':
      return 18 + s.level * 6 + s.satisfaction * 0.1;
    case 'employee':
      return 24 + s.level * 6.5 + s.satisfaction * 0.12;
    case 'founder': {
      const stage = s.venture?.stage ?? 'early';
      return ({ early: 38, growing: 62, stalled: 32, mature: 78, sold: 85, failed: 20 }[stage]) + s.satisfaction * 0.08;
    }
    case 'creative':
      return 26 + s.level * 9 + (s.flags.breakthrough !== undefined ? 20 : 0);
    case 'between':
      return s.flags.exited !== undefined ? 70 : 16;
    case 'retired':
      return 30 + (s.flags.careerPeak ?? s.level) * 5;
  }
}

export function computeMetrics(s: LifeState, profile: Profile, prev: Metrics | null): Metrics {
  const nw = netWorthOf(s);
  const bench = Math.max(15000, (s.age - 19) * 14000);
  const debtLoad = s.debt / Math.max(15000, s.income);
  const financial = clamp(45 + 30 * tanh((nw - bench) / (bench * 1.4)) + 12 * tanh(s.income / 50000 - 0.5) - Math.min(28, debtLoad * 9));

  const career = clamp(careerScore(s));

  const rel = s.relationship;
  const partner = rel.status === 'married' ? rel.quality * 0.5 : rel.status === 'partnered' ? rel.quality * 0.42 : rel.status === 'dating' ? 14 : rel.status === 'separated' ? -6 : 0;
  const lonely = s.social < 38 && rel.status !== 'married' && rel.status !== 'partnered';
  const relationships = clamp(partner + s.social * 0.28 + s.family * 0.2 + s.children * 4 + 4 - (lonely ? 6 : 0));

  const growth = clamp(s.growth);

  const disposable = s.income - 20000 - s.children * 8000;
  const lifestyle = clamp(36 + 26 * tanh(disposable / 40000) + (s.home ? 8 : 0) + (s.location === 'abroad' ? 5 : 0) - s.stress * 0.22 + s.health * 0.12 + (s.track === 'retired' ? 8 : 0));

  const wellbeing = clamp(s.health * 0.33 + (100 - s.stress) * 0.27 + s.mood * 0.3 + relationships * 0.06 + financial * 0.04 - (s.substance === 'struggling' ? 6 : 0));

  const autonomy = clamp(
    ({ school: 20, student: 50, entry: 25, employee: 30 + s.level * 3, founder: 80, creative: 85, between: 45, retired: 85 }[s.track]) +
      (s.location === 'abroad' ? 10 : 0) - Math.min(25, debtLoad * 8) - s.children * 4,
  );
  const borrowedLife = s.flags.livingExpectations !== undefined && s.flags.ownPath === undefined && s.age > 32 ? 3 + Math.max(0, s.traits.curiosity - 50) * 0.08 : 0;
  const regret = (s.flags.regret !== undefined ? 7 : 0) + (s.flags.heldSteady !== undefined && s.traits.risk > 60 ? 4 : 0) + borrowedLife - (s.flags.ownPath !== undefined ? 4 : 0);
  const v = s.value ?? profile.value;
  const valueFit =
    v === 'security' ? financial * 0.4 + wellbeing * 0.2 + relationships * 0.2 + career * 0.2
    : v === 'achievement' ? career * 0.45 + growth * 0.3 + financial * 0.15 + wellbeing * 0.1
    : v === 'connection' ? relationships * 0.5 + wellbeing * 0.2 + growth * 0.15 + lifestyle * 0.15
    : autonomy * 0.35 + growth * 0.3 + lifestyle * 0.2 + wellbeing * 0.15;
  const fulfilment = clamp(valueFit * 0.78 + s.satisfaction * 0.1 + s.motivation * 0.12 - regret);

  const next: Metrics = { financial, career, relationships, growth, lifestyle, wellbeing, fulfilment };
  if (!prev) return roundAll(next);
  // Mild smoothing: lives change faster than perception of them.
  const out = {} as Metrics;
  for (const k of Object.keys(next) as MetricKey[]) out[k] = next[k] * 0.7 + prev[k] * 0.3;
  return roundAll(out);
}

const roundAll = (m: Metrics) => {
  const out = {} as Metrics;
  for (const k of Object.keys(m) as MetricKey[]) out[k] = Math.round(m[k] * 10) / 10;
  return out;
};
