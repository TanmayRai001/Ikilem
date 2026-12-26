import { withReturns } from './library/returns';
import type { FollowUp, LastingSpec, LifeEventDef, ResponseOption, Scenario } from './types';
import { LASTING_KEYS } from './effects';
import { SKIP_EVENT } from '../types';
import { referencedEventIds } from './themes';
import { LIBRARY_VERSION } from '../version';
import { END_AGE, START_AGE } from '../profile';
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
import { EARLY_ADULTHOOD_EVENTS } from './library/early-adulthood';
import { LATER_LIFE_EVENTS } from './library/later-life';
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
  ...since(10, LATER_LIFE_EVENTS),
  ...since(11, EARLY_ADULTHOOD_EVENTS),
].map(withScenarios).map(withReturns);

export const EVENT_BY_ID: Record<string, LifeEventDef> = Object.fromEntries(EVENT_LIBRARY.map((e) => [e.id, e]));

export const eventLabel = (id: string) => EVENT_BY_ID[id]?.label ?? id;

/** Structural checks, run by the test suite. Returns a list of problems. */
export function validateLibrary(library: LifeEventDef[] = EVENT_LIBRARY): string[] {
  const problems: string[] = [];
  const ids = new Set(library.map((e) => e.id));
  const seen = new Set<string>();
  const checkFollowUps = (where: string, list: FollowUp[] | undefined) => {
    for (const f of list ?? []) {
      if (!ids.has(f.id)) problems.push(`${where}: unknown follow-up ${f.id}`);
      if (!(f.factor > 0)) problems.push(`${where}: follow-up ${f.id} needs a positive factor`);
      if (!(f.years >= 1)) problems.push(`${where}: follow-up ${f.id} needs at least one year`);
    }
  };
  const checkLasting = (where: string, list: LastingSpec[] | undefined) => {
    for (const l of list ?? []) {
      if (!LASTING_KEYS.has(l.key)) problems.push(`${where}: lasting effect on unknown key ${l.key}`);
      if (!(l.years >= 1)) problems.push(`${where}: lasting effect on ${l.key} needs at least one year`);
    }
  };
  const checkOptions = (where: string, options: ResponseOption[]) => {
    const optIds = options.map((o) => o.id);
    if (options.length < 2) problems.push(`${where}: a dilemma needs at least two options`);
    if (new Set(optIds).size !== optIds.length) problems.push(`${where}: duplicate option ids`);
    if (optIds.includes(SKIP_EVENT) || optIds.includes('auto')) problems.push(`${where}: option ids '${SKIP_EVENT}' and 'auto' are reserved`);
    for (const o of options) {
      checkFollowUps(`${where}/${o.id}`, o.followUps);
      checkLasting(`${where}/${o.id}`, o.lasting);
    }
  };

  for (const e of library) {
    if (seen.has(e.id)) problems.push(`duplicate id ${e.id}`);
    seen.add(e.id);
    const since = e.since ?? 1;
    if (!Number.isInteger(since) || since < 1 || since > LIBRARY_VERSION) problems.push(`${e.id}: library version ${since} is outside 1..${LIBRARY_VERSION}`);
    if (e.ages[0] > e.ages[1]) problems.push(`${e.id}: bad age range`);
    if (e.ages[1] < START_AGE || e.ages[0] > END_AGE) problems.push(`${e.id}: age window ${e.ages[0]}-${e.ages[1]} never overlaps ${START_AGE}-${END_AGE}`);
    if (!e.photo.length) problems.push(`${e.id}: no photograph`);
    if (!e.scenarios?.length) problems.push(`${e.id}: no scenarios`);
    checkFollowUps(e.id, e.followUps);
    checkLasting(e.id, e.lasting);
    if (e.recursFrom !== undefined) {
      if (!Number.isInteger(e.recursFrom) || e.recursFrom < 1 || e.recursFrom > LIBRARY_VERSION) problems.push(`${e.id}: recursFrom ${e.recursFrom} is outside 1..${LIBRARY_VERSION}`);
      if ((e.scenarios ?? []).filter((x) => x.dilemma && x.dilemma.ask !== false).length < 2) problems.push(`${e.id}: recursFrom needs at least two dilemma scenarios, one to return with`);
    }
    if (e.response) checkOptions(`${e.id}/response`, e.response.options);
    const scIds = new Set<string>();
    for (const sc of e.scenarios ?? []) {
      const scSince = sc.since ?? 1;
      if (!Number.isInteger(scSince) || scSince < 1 || scSince > LIBRARY_VERSION) problems.push(`${e.id}/${sc.id}: library version ${scSince} is outside 1..${LIBRARY_VERSION}`);
      if (scIds.has(sc.id)) problems.push(`${e.id}: duplicate scenario ${sc.id}`);
      scIds.add(sc.id);
      checkFollowUps(`${e.id}/${sc.id}`, sc.followUps);
      checkLasting(`${e.id}/${sc.id}`, sc.lasting);
      if (sc.dilemma) {
        if (!sc.dilemma.shape.trim()) problems.push(`${e.id}/${sc.id}: a dilemma needs a shape`);
        checkOptions(`${e.id}/${sc.id}`, sc.dilemma.options);
      }
    }
  }
  for (const id of referencedEventIds()) if (!ids.has(id) && library === EVENT_LIBRARY) problems.push(`themes.ts names unknown event ${id}`);
  return problems;
}
