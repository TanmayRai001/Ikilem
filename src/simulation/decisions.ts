import { SKIP_EVENT, type DecisionMap } from './types';

/** The age a decision key refers to (`archetype@age`), or null for keys without one, such as the '*' default. */
export function decisionAge(key: string): number | null {
  const at = key.lastIndexOf('@');
  if (at < 0) return null;
  const age = Number(key.slice(at + 1));
  return Number.isInteger(age) ? age : null;
}

/**
 * Revising a decision (ARCHITECTURE 11.2, M6): the decision is removed along
 * with every decision made after it in the same life, because those answers
 * were given to situations that grew out of the old choice and may no longer
 * arise, or may now be a different situation. Kept: the 'character decides'
 * default and skip markers, so revising never brings back content the reader
 * chose to leave out. Pure; returns a new map.
 */
export function reviseDecision(decisions: DecisionMap, key: string): DecisionMap {
  const from = decisionAge(key);
  const next: DecisionMap = {};
  for (const [k, v] of Object.entries(decisions)) {
    if (k === key) continue;
    const age = decisionAge(k);
    if (from !== null && age !== null && age > from && v !== SKIP_EVENT) continue;
    next[k] = v;
  }
  return next;
}
