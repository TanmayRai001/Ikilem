import { EVENT_BY_ID } from './events/registry';
import { METRICS } from './metrics';
import type { LifeEvent, LifeResult, MetricKey, YearRecord } from './types';

export interface DivergencePoint {
  age: number;
  divergence: number; // 0..100 mean absolute difference across metrics
}

export interface TurningPoint {
  age: number;
  kind: 'decision' | 'event';
  headline: string;
  detail: string;
  /** Change in divergence over the following years. */
  impact: number;
  lives: ('A' | 'B')[];
}

export interface TradeOff {
  metric: MetricKey;
  label: string;
  leader: 'A' | 'B' | null;
  gap: number;
}

const byAge = (years: YearRecord[]) => new Map(years.map((y) => [y.age, y]));

export function divergenceSeries(a: LifeResult, b: LifeResult): DivergencePoint[] {
  const bm = byAge(b.years);
  return a.years
    .filter((y) => bm.has(y.age))
    .map((ya) => {
      const yb = bm.get(ya.age)!;
      const sum = METRICS.reduce((acc, m) => acc + Math.abs(ya.metrics[m.key] - yb.metrics[m.key]), 0);
      return { age: ya.age, divergence: Math.round((sum / METRICS.length) * 10) / 10 };
    });
}

/**
 * Explains *why* the lives diverged: decisions that differed, and events that
 * happened to only one life, ranked by how much the gap widened afterwards.
 */
export function turningPoints(a: LifeResult, b: LifeResult, limit = 6): TurningPoint[] {
  const series = divergenceSeries(a, b);
  const div = new Map(series.map((p) => [p.age, p.divergence]));
  const lastAge = series.at(-1)?.age ?? 0;
  const impactAt = (age: number) => {
    const before = div.get(age - 1) ?? 0;
    const after = div.get(Math.min(lastAge, age + 3)) ?? div.get(age) ?? before;
    return Math.round((after - before) * 10) / 10;
  };

  const points: TurningPoint[] = [];
  const decisions = (r: LifeResult) => new Map(r.events.filter((e) => e.kind === 'decision' && e.dilemmaId).map((e) => [e.dilemmaId!.split('@')[0], e]));
  const da = decisions(a);
  const db = decisions(b);
  for (const id of new Set([...da.keys(), ...db.keys()])) {
    const ea = da.get(id);
    const eb = db.get(id);
    if (ea && eb && ea.optionId === eb.optionId) continue;
    const label = EVENT_BY_ID[id]?.label ?? id;
    const title = label.charAt(0).toUpperCase() + label.slice(1);
    const age = Math.min(ea?.age ?? Infinity, eb?.age ?? Infinity);
    const headline = ea && eb ? `${title}: the paths split` : `${title}: only Life ${ea ? 'A' : 'B'} faced it`;
    const detail =
      ea && eb
        ? `Life A chose “${ea.title.toLowerCase()}”${ea.age !== eb.age ? ` at ${ea.age}` : ''}; Life B chose “${eb.title.toLowerCase()}”${ea.age !== eb.age ? ` at ${eb.age}` : ''}.`
        : `Earlier differences meant this question never arose in Life ${ea ? 'B' : 'A'}. Life ${ea ? 'A' : 'B'} chose “${(ea ?? eb)!.title.toLowerCase()}”.`;
    points.push({ age, kind: 'decision', headline, detail, impact: impactAt(age), lives: ea && eb ? ['A', 'B'] : [ea ? 'A' : 'B'] });
  }

  const unique = (mine: LifeEvent[], theirs: LifeEvent[], life: 'A' | 'B') => {
    for (const e of mine) {
      if (e.kind === 'decision' || e.kind === 'reaction' || e.weight < 0.55) continue;
      const mirrored = theirs.some((o) => o.title === e.title && Math.abs(o.age - e.age) <= 1);
      if (mirrored) continue;
      points.push({ age: e.age, kind: 'event', headline: `Life ${life}: ${e.title}`, detail: e.detail, impact: impactAt(e.age), lives: [life] });
    }
  };
  unique(a.events, b.events, 'A');
  unique(b.events, a.events, 'B');

  const decisionsFirst = points.filter((p) => p.kind === 'decision');
  const events = points.filter((p) => p.kind === 'event').sort((x, y) => Math.abs(y.impact) - Math.abs(x.impact));
  return [...decisionsFirst, ...events].slice(0, Math.max(limit, decisionsFirst.length)).sort((x, y) => x.age - y.age);
}

/** Where each life ends up ahead — per lens, no overall verdict. */
export function tradeOffs(a: LifeResult, b: LifeResult): TradeOff[] {
  const bm = byAge(b.years);
  const shared = a.years.filter((y) => bm.has(y.age));
  const last = shared.at(-1);
  if (!last) return [];
  const lb = bm.get(last.age)!;
  return METRICS.map((m) => {
    const gap = Math.round(last.metrics[m.key] - lb.metrics[m.key]);
    return { metric: m.key, label: m.label, gap: Math.abs(gap), leader: Math.abs(gap) < 4 ? null : gap > 0 ? 'A' : 'B' };
  });
}
