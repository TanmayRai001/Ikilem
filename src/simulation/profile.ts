import type { AttributeKey, CoreValue, EventFrequency, Expectations, HouseholdIncome, HouseholdStructure, Level3, Profile, Setting, SimulationSettings } from './types';
import { LIBRARY_VERSION } from './version';
import { Rng } from './rng';

/** Every life runs from birth to the simulation horizon. 80 is a horizon, not a death. */
export const START_AGE = 0;
export const END_AGE = 80;

export const LIFE_STAGES: { from: number; to: number; label: string }[] = [
  { from: 0, to: 5, label: 'Early childhood' },
  { from: 6, to: 12, label: 'Childhood' },
  { from: 13, to: 17, label: 'Adolescence' },
  { from: 18, to: 25, label: 'Early adulthood' },
  { from: 26, to: 40, label: 'Adult life' },
  { from: 41, to: 60, label: 'Middle age' },
  { from: 61, to: 80, label: 'Later life' },
];
export const stageOf = (age: number) => LIFE_STAGES.find((st) => age >= st.from && age <= st.to)?.label ?? 'Later life';

export interface AttributeMeta {
  key: AttributeKey;
  label: string;
  /** What the attribute means, in one plain sentence. */
  description: string;
  /** Words for the low and high ends of the scale. */
  poles: [string, string];
  /** Five qualitative bands from low to high. */
  bands: [string, string, string, string, string];
  /** 'internal' attributes are derived at birth and not shown as sliders. */
  group: 'disposition' | 'drives' | 'appetite' | 'internal';
}

export const ATTRIBUTES: AttributeMeta[] = [
  {
    key: 'intelligence',
    label: 'Learning aptitude',
    description: 'How readily they will learn, reason and solve unfamiliar problems.',
    poles: ['Concrete', 'Analytical'],
    bands: ['Struggles with abstraction', 'Practical', 'Capable', 'Sharp', 'Exceptional'],
    group: 'disposition',
  },
  {
    key: 'confidence',
    label: 'Confidence',
    description: 'How readily they back themselves when the outcome is uncertain.',
    poles: ['Self-doubting', 'Assured'],
    bands: ['Self-doubting', 'Hesitant', 'Measured', 'Assured', 'Bold'],
    group: 'disposition',
  },
  {
    key: 'discipline',
    label: 'Discipline',
    description: 'Ability to keep going on long, unglamorous work.',
    poles: ['Impulsive', 'Methodical'],
    bands: ['Impulsive', 'Inconsistent', 'Steady', 'Diligent', 'Relentless'],
    group: 'disposition',
  },
  {
    key: 'social',
    label: 'Sociability',
    description: 'Ease with people: making friends, building trust, fitting into new places.',
    poles: ['Reserved', 'Magnetic'],
    bands: ['Isolated', 'Reserved', 'Sociable', 'Warm', 'Magnetic'],
    group: 'disposition',
  },
  {
    key: 'curiosity',
    label: 'Curiosity',
    description: 'Appetite for novelty, ideas and change. Also how much routine wears on them.',
    poles: ['Settled', 'Restless'],
    bands: ['Settled', 'Conventional', 'Open', 'Inquisitive', 'Restless'],
    group: 'disposition',
  },
  {
    key: 'steadiness',
    label: 'Emotional resilience',
    description: 'How well they absorb setbacks without being knocked off course.',
    poles: ['Volatile', 'Unshakeable'],
    bands: ['Fragile', 'Sensitive', 'Even', 'Resilient', 'Unshakeable'],
    group: 'disposition',
  },
  {
    key: 'ambition',
    label: 'Ambition',
    description: 'How much they want to rise, build and be seen to succeed.',
    poles: ['Content', 'Driven'],
    bands: ['Content', 'Easygoing', 'Purposeful', 'Driven', 'Consumed'],
    group: 'drives',
  },
  {
    key: 'empathy',
    label: 'Empathy',
    description: 'How deeply they feel and respond to other people’s lives.',
    poles: ['Detached', 'Attuned'],
    bands: ['Detached', 'Guarded', 'Considerate', 'Warm', 'Deeply attuned'],
    group: 'drives',
  },
  {
    key: 'impulsiveness',
    label: 'Impulsiveness',
    description: 'How often they act before thinking. It fades a little with age.',
    poles: ['Deliberate', 'Impulsive'],
    bands: ['Deliberate', 'Careful', 'Spontaneous', 'Rash', 'Reckless'],
    group: 'drives',
  },
  {
    key: 'thrift',
    label: 'Financial discipline',
    description: 'How carefully they spend, save and avoid debt. Derived at birth; shaped by experience.',
    poles: ['Spender', 'Saver'],
    bands: ['Spends everything', 'Loose', 'Sensible', 'Careful', 'Frugal'],
    group: 'internal',
  },
  {
    key: 'independence',
    label: 'Independence',
    description: 'How strongly they need to go their own way.',
    poles: ['Reliant', 'Self-reliant'],
    bands: ['Reliant', 'Leaning on others', 'Balanced', 'Self-reliant', 'Fiercely independent'],
    group: 'drives',
  },
  {
    key: 'attachment',
    label: 'Family attachment',
    description: 'How bound they feel to their family, its opinions and its needs.',
    poles: ['Independent', 'Bound'],
    bands: ['Independent', 'Loosely tied', 'Connected', 'Close', 'Inseparable'],
    group: 'drives',
  },
  {
    key: 'approval',
    label: 'Need for approval',
    description: 'How much other people’s opinions shape their choices.',
    poles: ['Self-directed', 'Approval-seeking'],
    bands: ['Self-directed', 'Mostly their own', 'Balanced', 'Eager to please', 'Defined by others'],
    group: 'drives',
  },
  {
    key: 'risk',
    label: 'Risk tolerance',
    description: 'Willingness to accept losses in exchange for larger possibilities.',
    poles: ['Cautious', 'Daring'],
    bands: ['Averse', 'Cautious', 'Balanced', 'Venturesome', 'Daring'],
    group: 'appetite',
  },
  {
    key: 'luck',
    label: 'Luck',
    description: 'Tilts the odds of chance events. It never guarantees an outcome.',
    poles: ['Unlucky', 'Fortunate'],
    bands: ['Ill-starred', 'Unlucky', 'Ordinary', 'Fortunate', 'Charmed'],
    group: 'appetite',
  },
];

export const bandFor = (meta: AttributeMeta, value: number) =>
  meta.bands[Math.min(4, Math.floor(value / 20.0001))];

export interface ChoiceMeta<T extends string> {
  value: T;
  label: string;
  description: string;
}

export const HOUSEHOLD_INCOME: ChoiceMeta<HouseholdIncome>[] = [
  { value: 'struggling', label: 'Struggling', description: 'Bills are a monthly worry; there is little to spare.' },
  { value: 'lower-middle', label: 'Lower-middle', description: 'Getting by, with occasional hard months.' },
  { value: 'middle', label: 'Middle', description: 'Secure enough, with some room for extras.' },
  { value: 'affluent', label: 'Affluent', description: 'Comfortable, with savings and options.' },
];

export const HOUSEHOLD_STRUCTURE: ChoiceMeta<HouseholdStructure>[] = [
  { value: 'two', label: 'Two caregivers', description: 'Raised by two parents or caregivers.' },
  { value: 'single', label: 'Single caregiver', description: 'One parent carries most of it.' },
  { value: 'extended', label: 'Extended family', description: 'Grandparents, aunts and cousins under one roof.' },
  { value: 'grandparents', label: 'Grandparents', description: 'Raised mainly by grandparents.' },
  { value: 'foster', label: 'Foster care', description: 'Raised in foster care, with changes of home.' },
];

export const SETTINGS: ChoiceMeta<Setting>[] = [
  { value: 'rural', label: 'Rural', description: 'Fields, a long bus ride to school, everyone knows everyone.' },
  { value: 'town', label: 'Small town', description: 'A high street, one secondary school, a few employers.' },
  { value: 'suburb', label: 'Suburb', description: 'Quiet streets on the edge of somewhere bigger.' },
  { value: 'city', label: 'City', description: 'Opportunity, noise, cost and competition.' },
];

const LEVELS = (low: string, mid: string, high: string): ChoiceMeta<Level3>[] => [
  { value: 'low', label: 'Low', description: low },
  { value: 'moderate', label: 'Moderate', description: mid },
  { value: 'high', label: 'High', description: high },
];
export const SUPPORT = LEVELS('Warmth is scarce; they learn to manage alone.', 'Support is there, if not always visible.', 'They grow up knowing someone is in their corner.');
export const INVOLVEMENT = LEVELS('Caregivers are busy, absent or overwhelmed.', 'Caregivers are around for the important things.', 'Caregivers are closely involved in school and life.');

export const EXPECTATIONS: ChoiceMeta<Expectations>[] = [
  { value: 'none', label: 'Free to choose', description: 'Their family wants them happy, whatever that looks like.' },
  { value: 'gentle', label: 'Hopeful', description: 'A degree and a steady career would make their parents proud.' },
  { value: 'strong', label: 'Expected', description: 'A professional career is not a hope but an assumption, especially their mother’s.' },
];

export const EDUCATION_OPPORTUNITY: ChoiceMeta<Profile['childhood']['education']>[] = [
  { value: 'limited', label: 'Limited', description: 'Overstretched schools and few resources.' },
  { value: 'standard', label: 'Standard', description: 'Ordinary schools with some good teachers.' },
  { value: 'excellent', label: 'Excellent', description: 'Strong schools, tutoring and books at home.' },
];

export const SOCIAL_ENVIRONMENT: ChoiceMeta<Profile['childhood']['social']>[] = [
  { value: 'difficult', label: 'Difficult', description: 'A rough neighbourhood and few safe places.' },
  { value: 'ordinary', label: 'Ordinary', description: 'Some friends, some trouble, mostly fine.' },
  { value: 'nurturing', label: 'Nurturing', description: 'A close community with people looking out for them.' },
];

export const EXPOSURE: ChoiceMeta<Profile['childhood']['exposure']>[] = [
  { value: 'narrow', label: 'Narrow', description: 'Few people around them have done anything different.' },
  { value: 'some', label: 'Some', description: 'Glimpses of other lives, through school and relatives.' },
  { value: 'wide', label: 'Wide', description: 'Travel, books, people from many walks of life.' },
];

export const EVENT_FREQUENCY: ChoiceMeta<EventFrequency>[] = [
  { value: 'quiet', label: 'Quiet', description: 'More ordinary years, fewer turning points. Decisions arrive every few years.' },
  { value: 'balanced', label: 'Balanced', description: 'Ordinary years, small surprises, a decision every two or three years and rare turning points.' },
  { value: 'eventful', label: 'Eventful', description: 'A fuller life: more situations, more decisions, still with quiet years between them.' },
];

export const VALUES: ChoiceMeta<CoreValue>[] = [
  { value: 'security', label: 'Security', description: 'Stability, a safety margin, no nasty surprises.' },
  { value: 'achievement', label: 'Achievement', description: 'Mastery, status and visible progress.' },
  { value: 'connection', label: 'Connection', description: 'Partner, family, friends and belonging.' },
  { value: 'freedom', label: 'Freedom', description: 'Autonomy, novelty and owning their time.' },
];

const FIRST = ['Elena', 'Jonah', 'Mira', 'Tomas', 'Ines', 'Felix', 'Noor', 'Adrian', 'Lena', 'Kai', 'Sofia', 'Ravi', 'Clara', 'Theo', 'Amara', 'Lucas', 'Yara', 'Oskar', 'Hana', 'Milo'];
const LAST = ['Marsh', 'Okafor', 'Lindqvist', 'Moreau', 'Castell', 'Ahn', 'Varga', 'Rowe', 'Sato', 'Delacroix', 'Brennan', 'Haas', 'Iyer', 'Novak', 'Quinn', 'Reyes', 'Falk', 'Mendes', 'Wilde', 'Kerr'];

/** Deterministic fictional name for a seed. */
export function fictionalName(seed: string): string {
  const r = new Rng(`name/${seed}`);
  return `${r.pick(FIRST)} ${r.pick(LAST)}`;
}

export const DEFAULT_PROFILE: Profile = {
  name: 'Elena Marsh',
  description: '',
  birthYear: 2000,
  setting: 'town',
  place: '',
  household: { income: 'lower-middle', structure: 'two' },
  childhood: { support: 'moderate', involvement: 'moderate', expectations: 'gentle', education: 'standard', social: 'ordinary', exposure: 'some' },
  attributes: {
    intelligence: 60,
    confidence: 50,
    discipline: 52,
    social: 58,
    curiosity: 66,
    steadiness: 50,
    risk: 50,
    luck: 50,
    ambition: 56,
    empathy: 60,
    impulsiveness: 46,
    thrift: 50,
    attachment: 58,
    approval: 52,
    independence: 52,
  },
  luck: 'set',
  value: 'connection',
};

export const DEFAULT_SETTINGS: SimulationSettings = {
  masterSeed: 'K7Q2-M94X',
  libraryVersion: LIBRARY_VERSION,
};
