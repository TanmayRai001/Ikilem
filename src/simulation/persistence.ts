import { simulatePair } from './engine';
import { hashString } from './rng';
import { ENGINE_VERSION } from './version';
import type { DecisionMap, LifeId, Profile, SimulationResult, SimulationSettings } from './types';

/**
 * SimulationPersistence. A saved simulation is everything needed to replay
 * it exactly: the character, the master seed, the library version, the
 * decision history and how far it has progressed — plus the engine version
 * and a fingerprint of the outcome, so any drift is detected, never silent.
 * Storage itself (localStorage, a server) is the caller's concern.
 */
export interface SavedSimulation {
  id: string;
  name: string;
  savedAt: string;
  engineVersion: string;
  profile: Profile;
  settings: SimulationSettings;
  decisions: Record<LifeId, DecisionMap>;
  progressAge: number;
  fingerprint: string;
}

/**
 * Stable digest of both lives up to the synchronised age: every event, plus
 * each year's rounded net worth, health and mood, so a rule change that moves
 * the state without changing any event is still detected.
 */
export function fingerprint(result: SimulationResult): string {
  const digest = (['A', 'B'] as const)
    .map((l) => {
      const events = result[l].events.map((e) => `${e.age}:${e.defId ?? e.title}:${e.optionId ?? ''}`).join('|');
      const years = result[l].years.map((y) => `${y.age}:${Math.round(y.netWorth / 100)}:${Math.round(y.state.health)}:${Math.round(y.state.mood)}`).join('|');
      return `${events}~${years}`;
    })
    .join('#');
  return `${result.age}-${hashString(digest).toString(36)}`;
}

export function createRecord(
  name: string,
  profile: Profile,
  settings: SimulationSettings,
  decisions: Record<LifeId, DecisionMap>,
  progressAge: number,
  now: Date = new Date(),
): SavedSimulation {
  const result = simulatePair(profile, settings, decisions, progressAge);
  return {
    id: `${settings.masterSeed}-${now.getTime().toString(36)}`,
    name,
    savedAt: now.toISOString(),
    engineVersion: ENGINE_VERSION,
    profile,
    settings,
    decisions,
    progressAge,
    fingerprint: fingerprint(result),
  };
}

export type ReplayCheck = { status: 'exact' } | { status: 'engine-changed'; savedWith: string } | { status: 'diverged' };

/** Replays a saved simulation and reports whether it still matches exactly. */
export function checkReplay(rec: SavedSimulation): ReplayCheck {
  const result = simulatePair(rec.profile, rec.settings, rec.decisions, rec.progressAge);
  if (fingerprint(result) === rec.fingerprint) return { status: 'exact' };
  return rec.engineVersion !== ENGINE_VERSION ? { status: 'engine-changed', savedWith: rec.engineVersion } : { status: 'diverged' };
}

/** Parses stored records, dropping anything malformed. */
export function parseRecords(raw: string | null): SavedSimulation[] {
  if (!raw) return [];
  try {
    const data = JSON.parse(raw) as unknown;
    if (!Array.isArray(data)) return [];
    return data.filter(
      (r): r is SavedSimulation =>
        !!r && typeof r === 'object' && typeof (r as SavedSimulation).id === 'string' && typeof (r as SavedSimulation).fingerprint === 'string' && !!(r as SavedSimulation).settings?.masterSeed,
    );
  } catch {
    return [];
  }
}
