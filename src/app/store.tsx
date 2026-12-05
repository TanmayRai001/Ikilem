import { createContext, useContext, useEffect, useMemo, useReducer, type ReactNode } from 'react';
import {
  DEFAULT_PROFILE, DEFAULT_SETTINGS, END_AGE, LIBRARY_VERSION, createSeed, fictionalName, parseRecords,
  type AttributeKey, type DecisionMap, type LifeId, type Profile, type SavedSimulation, type SimulationSettings,
} from '../simulation';

export interface LabState {
  profile: Profile;
  settings: SimulationSettings;
  decisions: Record<LifeId, DecisionMap>;
  /** How far the user has advanced both lives (the annual progression cursor). */
  progressAge: number;
  saved: SavedSimulation[];
}

type Action =
  | { type: 'profile'; patch: Partial<Profile> }
  | { type: 'attribute'; key: AttributeKey; value: number }
  | { type: 'household'; patch: Partial<Profile['household']> }
  | { type: 'childhood'; patch: Partial<Profile['childhood']> }
  | { type: 'settings'; patch: Partial<SimulationSettings> }
  | { type: 'decide'; life: LifeId; dilemmaId: string; optionId: string }
  | { type: 'revise'; life: LifeId; dilemmaId: string }
  | { type: 'characterDecidesAll'; life: LifeId; on: boolean }
  | { type: 'advance'; to: number }
  | { type: 'restart' }
  | { type: 'newSeed' }
  | { type: 'newSimulation' }
  | { type: 'replay' }
  | { type: 'save'; record: SavedSimulation }
  | { type: 'load'; record: SavedSimulation }
  | { type: 'deleteSaved'; id: string };

const STORAGE_KEY = 'parallel-life/v3';
const SAVED_KEY = 'parallel-life/saved';

function reducer(state: LabState, action: Action): LabState {
  switch (action.type) {
    case 'profile':
      return { ...state, profile: { ...state.profile, ...action.patch } };
    case 'attribute':
      return { ...state, profile: { ...state.profile, attributes: { ...state.profile.attributes, [action.key]: action.value } } };
    case 'household':
      return { ...state, profile: { ...state.profile, household: { ...state.profile.household, ...action.patch } } };
    case 'childhood':
      return { ...state, profile: { ...state.profile, childhood: { ...state.profile.childhood, ...action.patch } } };
    case 'settings':
      return { ...state, settings: { ...state.settings, ...action.patch } };
    case 'decide':
      return { ...state, decisions: { ...state.decisions, [action.life]: { ...state.decisions[action.life], [action.dilemmaId]: action.optionId } } };
    case 'revise': {
      const next = { ...state.decisions[action.life] };
      delete next[action.dilemmaId];
      return { ...state, decisions: { ...state.decisions, [action.life]: next } };
    }
    case 'characterDecidesAll': {
      const next = { ...state.decisions[action.life] };
      if (action.on) next['*'] = 'auto';
      else delete next['*'];
      return { ...state, decisions: { ...state.decisions, [action.life]: next } };
    }
    case 'advance':
      return { ...state, progressAge: Math.max(0, Math.min(END_AGE, action.to)) };
    case 'restart':
      return { ...state, decisions: { A: {}, B: {} }, progressAge: 0 };
    case 'newSeed':
      // Explore another possibility: the same character, a new master seed, new lives from birth.
      return { ...state, settings: { ...state.settings, masterSeed: createSeed(), libraryVersion: LIBRARY_VERSION }, decisions: { A: {}, B: {} }, progressAge: 0 };
    case 'newSimulation': {
      // A new simulation: a new character to configure, a new seed, nothing decided.
      const masterSeed = createSeed();
      return { ...state, profile: { ...DEFAULT_PROFILE, name: fictionalName(masterSeed) }, settings: { ...state.settings, masterSeed, libraryVersion: LIBRARY_VERSION }, decisions: { A: {}, B: {} }, progressAge: 0 };
    }
    case 'replay':
      // Replay: rewind to birth with the same seed and the same decisions; stepping forward reproduces every event exactly.
      return { ...state, progressAge: 0 };
    case 'save':
      return { ...state, saved: [action.record, ...state.saved.filter((r) => r.id !== action.record.id)].slice(0, 30) };
    case 'load':
      return { ...state, profile: action.record.profile, settings: action.record.settings, decisions: action.record.decisions, progressAge: action.record.progressAge };
    case 'deleteSaved':
      return { ...state, saved: state.saved.filter((r) => r.id !== action.id) };
  }
}

function load(): LabState {
  const saved = (() => {
    try {
      return parseRecords(localStorage.getItem(SAVED_KEY));
    } catch {
      return [];
    }
  })();
  const fallback: LabState = { profile: DEFAULT_PROFILE, settings: DEFAULT_SETTINGS, decisions: { A: {}, B: {} }, progressAge: 0, saved };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<LabState>;
    const p = parsed.profile;
    return {
      profile: {
        ...DEFAULT_PROFILE,
        ...p,
        household: { ...DEFAULT_PROFILE.household, ...p?.household },
        childhood: { ...DEFAULT_PROFILE.childhood, ...p?.childhood },
        attributes: { ...DEFAULT_PROFILE.attributes, ...p?.attributes },
      },
      settings: { ...DEFAULT_SETTINGS, ...parsed.settings },
      decisions: { A: parsed.decisions?.A ?? {}, B: parsed.decisions?.B ?? {} },
      progressAge: typeof parsed.progressAge === 'number' ? parsed.progressAge : 0,
      saved,
    };
  } catch {
    return fallback;
  }
}

const Ctx = createContext<{ state: LabState; dispatch: (a: Action) => void } | null>(null);

export function LabProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, load);
  useEffect(() => {
    const id = setTimeout(() => {
      try {
        const { saved, ...current } = state;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
        localStorage.setItem(SAVED_KEY, JSON.stringify(saved));
      } catch {
        /* storage unavailable (private or sandboxed frame): continue without saving */
      }
    }, 250);
    return () => clearTimeout(id);
  }, [state]);
  const value = useMemo(() => ({ state, dispatch }), [state]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useLab() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useLab must be used inside <LabProvider>');
  return ctx;
}
