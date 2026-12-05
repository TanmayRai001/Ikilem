import type { LifeState } from '../../types';

export const employed = (s: LifeState) => s.track === 'employee' || s.track === 'entry';
export const working = (s: LifeState) => employed(s) || s.track === 'founder' || s.track === 'creative';
export const together = (s: LifeState) => s.relationship.status === 'partnered' || s.relationship.status === 'married';
export const inRelationship = (s: LifeState) => together(s) || s.relationship.status === 'dating';
export const single = (s: LifeState) => s.relationship.status === 'single';
/** Flag set within the last `years` years. */
export const recent = (s: LifeState, flag: string, years: number) => s.flags[flag] !== undefined && s.age - s.flags[flag] <= years;
export const t = (v: number) => v / 100;
export const lonely = (s: LifeState) => s.social < 38 && !together(s);

import type { ResponseOption } from '../types';
/** Builds a dilemma option; the timeline headline defaults to the label. */
export const option = (o: Omit<ResponseOption, 'headline'> & { headline?: string }): ResponseOption => ({ headline: o.label, ...o } as ResponseOption);
export const k$ = (n: number) => `$${Math.round(n / 1000)}k`;
