import type { LifeEventDef, Scenario } from './types';
import { RELATIONSHIP_EVENTS } from './library/relationships';
import { CAREER_EVENTS } from './library/career';
import { PERSONAL_EVENTS } from './library/personal';
import { FINANCIAL_EVENTS } from './library/financial';
import { FAMILY_EVENTS } from './library/family';
import { UNEXPECTED_EVENTS } from './library/unexpected';
import { IDENTITY_EVENTS } from './library/identity';
import { SOCIAL_EVENTS } from './library/social';
import { HEALTH_EVENTS } from './library/health';
import { SOCIETY_EVENTS } from './library/society';
import { CHILDHOOD_EVENTS } from './library/childhood';
import { LATER_EVENTS } from './library/later';
import { MILESTONE_EVENTS } from './library/milestones';
import { RELATIONSHIP_SCENARIOS } from './library/scenarios-relationships';
import { MONEY_SCENARIOS } from './library/scenarios-money';
import { WORK_SCENARIOS } from './library/scenarios-work';
import { FAMILY_SOCIAL_SCENARIOS } from './library/scenarios-family-social';
import { WORLD_SCENARIOS } from './library/scenarios-world';
import { NARRATIVE, UPGRADES } from './library/variants';
import { PEOPLE_SCENARIOS } from './library/scenarios-people';
import { AMBITION_SCENARIOS } from './library/scenarios-ambition';

/**
 * EventRegistry. To add an archetype, add one definition to a file in
 * ./library (in the group for the next LIBRARY_VERSION) — nothing else needs
 * to change.
 */
const since = (v: number, list: LifeEventDef[]) => list.map((e) => ({ ...e, since: e.since ?? v }));

/** Every archetype exposes concrete scenarios; older ones get their text plus narrative variants. */
function withScenarios(def: LifeEventDef): LifeEventDef {
  const merged: LifeEventDef = { ...def, ...(UPGRADES[def.id] ?? {}) };
  if (merged.scenarios?.length) return merged;
  const base: Scenario = { id: 'base', text: (s, ctx, _cast, r) => def.text!(s, ctx, r) };
  const variants = (NARRATIVE[def.id] ?? []).map((text, i): Scenario => ({ id: `v${i + 1}`, text }));
  return { ...merged, scenarios: [base, ...variants] };
}

/**
 * The library, by the version each group arrived in. New archetypes go in a
 * new group with the next LIBRARY_VERSION (see version.ts) so simulations
 * saved earlier never see them. Life milestones (the end of school) belong to
 * every version: they replace the fixed dilemmas the engine used to have.
 */
export const EVENT_LIBRARY: LifeEventDef[] = [
  ...since(1, [...MILESTONE_EVENTS, ...RELATIONSHIP_EVENTS, ...CAREER_EVENTS, ...PERSONAL_EVENTS, ...FINANCIAL_EVENTS, ...FAMILY_EVENTS, ...UNEXPECTED_EVENTS]),
  ...since(2, [...IDENTITY_EVENTS, ...SOCIAL_EVENTS, ...HEALTH_EVENTS, ...SOCIETY_EVENTS]),
  ...since(3, [...CHILDHOOD_EVENTS, ...LATER_EVENTS]),
  ...since(4, [...RELATIONSHIP_SCENARIOS, ...MONEY_SCENARIOS, ...WORK_SCENARIOS, ...FAMILY_SOCIAL_SCENARIOS, ...WORLD_SCENARIOS]),
  ...since(5, [...PEOPLE_SCENARIOS, ...AMBITION_SCENARIOS]),
].map(withScenarios);

export const EVENT_BY_ID: Record<string, LifeEventDef> = Object.fromEntries(EVENT_LIBRARY.map((e) => [e.id, e]));

export const eventLabel = (id: string) => EVENT_BY_ID[id]?.label ?? id;

/** Structural checks, run by the test suite. Returns a list of problems. */
export function validateLibrary(): string[] {
  const problems: string[] = [];
  const seen = new Set<string>();
  for (const e of EVENT_LIBRARY) {
    if (seen.has(e.id)) problems.push(`duplicate id ${e.id}`);
    seen.add(e.id);
    if (e.ages[0] > e.ages[1]) problems.push(`${e.id}: bad age range`);
    if (!e.photo.length) problems.push(`${e.id}: no photograph`);
    if (!e.scenarios?.length) problems.push(`${e.id}: no scenarios`);
    const ids = new Set<string>();
    for (const sc of e.scenarios ?? []) {
      if (ids.has(sc.id)) problems.push(`${e.id}: duplicate scenario ${sc.id}`);
      ids.add(sc.id);
      if (sc.dilemma) {
        if (sc.dilemma.options.length < 2) problems.push(`${e.id}/${sc.id}: a dilemma needs at least two options`);
        const optIds = sc.dilemma.options.map((o) => o.id);
        if (new Set(optIds).size !== optIds.length) problems.push(`${e.id}/${sc.id}: duplicate option ids`);
      }
    }
    const refs = [
      ...(e.followUps ?? []),
      ...(e.response?.options.flatMap((o) => o.followUps ?? []) ?? []),
      ...(e.scenarios ?? []).flatMap((sc) => [...(sc.followUps ?? []), ...(sc.dilemma?.options.flatMap((o) => o.followUps ?? []) ?? [])]),
    ];
    for (const f of refs) if (!EVENT_BY_ID[f.id]) problems.push(`${e.id}: unknown follow-up ${f.id}`);
  }
  return problems;
}
