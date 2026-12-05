import type { LifeState, RelationshipStatus } from './types';

export function money(n: number, opts: { sign?: boolean } = {}): string {
  const sign = n < 0 ? '−' : opts.sign && n > 0 ? '+' : '';
  const v = Math.abs(n);
  const body = v >= 1e6 ? `${(v / 1e6).toFixed(v >= 1e7 ? 0 : 1)}M` : v >= 1000 ? `${Math.round(v / 1000)}k` : `${Math.round(v)}`;
  return `${sign}$${body}`;
}

const REL: Record<RelationshipStatus, string> = {
  single: 'Single',
  dating: 'Dating',
  partnered: 'Living with a partner',
  married: 'Married',
  separated: 'Recently separated',
};

export function relationshipLabel(s: LifeState): string {
  const base = REL[s.relationship.status];
  return s.children ? `${base}, ${s.children} ${s.children === 1 ? 'child' : 'children'}` : base;
}

export const placeLabel = (s: LifeState) => (s.location === 'abroad' ? 'Abroad' : 'Home country');

export function healthLabel(v: number): string {
  return v > 80 ? 'Excellent' : v > 65 ? 'Good' : v > 50 ? 'Fair' : v > 35 ? 'Poor' : 'Fragile';
}

export function stressLabel(v: number): string {
  return v > 75 ? 'Severe' : v > 58 ? 'High' : v > 40 ? 'Moderate' : 'Low';
}
