import type { LifeEventDef } from './types';

/**
 * Broad themes (for the category controls and reports) and sensitive-content
 * tags (for content preferences). Pure lookups: no engine state.
 */
export type Theme = 'relationships' | 'career' | 'financial' | 'family' | 'social' | 'personal' | 'health' | 'crime' | 'unexpected';
export const THEMES: { id: Theme; label: string }[] = [
  { id: 'relationships', label: 'Relationships' },
  { id: 'career', label: 'Career' },
  { id: 'financial', label: 'Money' },
  { id: 'family', label: 'Family' },
  { id: 'social', label: 'Social life' },
  { id: 'personal', label: 'Personal life' },
  { id: 'health', label: 'Health and wellbeing' },
  { id: 'crime', label: 'Crime and dangerous environments' },
  { id: 'unexpected', label: 'Unexpected circumstances' },
];

const CRIME = new Set(['dangerous-circle', 'criminal-exploitation', 'legal-trouble', 'leave-harmful-circle', 'partner-criminal-links', 'loan-shark', 'crime-witness', 'neighbourhood-trouble']);
const SOCIAL = new Set(['inner-circle', 'influential-person', 'fame', 'life-changing-meeting', 'close-friends', 'losing-touch', 'friendship-breaks', 'reconnect-friend', 'friend-confession', 'friend-betrayal', 'friend-in-need', 'dishonesty-discovered', 'manipulated', 'chance-encounter', 'best-friend', 'bullied', 'public-recognition', 'mentor-someone', 'old-friend-returns', 'school-reunion']);

export function themeOfDef(def: LifeEventDef): Theme {
  if (CRIME.has(def.id)) return 'crime';
  if (SOCIAL.has(def.id)) return 'social';
  if (def.domain === 'health') return 'health';
  if (def.category === 'relationships') return 'relationships';
  if (def.category === 'financial' || def.domain === 'money') return 'financial';
  if (def.category === 'career' || def.domain === 'career') return 'career';
  if (def.category === 'family' || def.domain === 'family') return 'family';
  if (def.category === 'unexpected' || def.domain === 'world' || def.domain === 'place') return 'unexpected';
  return 'personal';
}

export type SensitiveTag = 'substance' | 'mental-health' | 'crime' | 'death' | 'illness' | 'financial-harm' | 'betrayal';
export type SensitiveMode = 'include' | 'alternative' | 'exclude';
export const SENSITIVE: { id: SensitiveTag; label: string; alternative: { title: string; detail: string } }[] = [
  { id: 'substance', label: 'Substance use', alternative: { title: 'A difficult stretch', detail: 'A hard period, handled privately. Life is heavier for a while, and then slowly lighter.' } },
  { id: 'mental-health', label: 'Mental-health crises', alternative: { title: 'A low period', detail: 'They go through a hard time emotionally, and in time find their footing again.' } },
  { id: 'crime', label: 'Crime and dangerous people', alternative: { title: 'Trouble nearby', detail: 'They come close to a harmful situation. It shapes them, but it is not described here.' } },
  { id: 'death', label: 'Death and bereavement', alternative: { title: 'A loss', detail: 'Someone leaves their life. They carry it with them.' } },
  { id: 'illness', label: 'Serious illness and injury', alternative: { title: 'A health setback', detail: 'A health problem interrupts life for a while.' } },
  { id: 'financial-harm', label: 'Fraud and financial exploitation', alternative: { title: 'Money trouble', detail: 'Something goes wrong with money, through no simple fault of their own.' } },
  { id: 'betrayal', label: 'Infidelity and betrayal', alternative: { title: 'Trust is broken', detail: 'Someone close lets them down badly.' } },
];
export const SENSITIVE_BY_ID = Object.fromEntries(SENSITIVE.map((x) => [x.id, x])) as Record<SensitiveTag, (typeof SENSITIVE)[number]>;

const TAGS: Record<string, SensitiveTag[]> = {
  'substance-difficulty': ['substance'], 'unhealthy-coping': ['substance'], recovery: ['substance'], 'recovery-setback': ['substance'], 'recovery-milestone': ['substance'],
  depression: ['mental-health'], 'emotional-crisis': ['mental-health'], 'burnout-spiral': ['mental-health'],
  'dangerous-circle': ['crime'], 'criminal-exploitation': ['crime'], 'legal-trouble': ['crime'], 'leave-harmful-circle': ['crime'], 'partner-criminal-links': ['crime'], 'loan-shark': ['crime', 'financial-harm'], 'crime-witness': ['crime'], 'neighbourhood-trouble': ['crime'],
  bereavement: ['death'], 'grandparent-loss': ['death'],
  illness: ['illness'], 'childhood-illness': ['illness'], 'health-scare': ['illness'], disability: ['illness'], accident: ['illness'], 'medical-bills': ['illness'],
  fraud: ['financial-harm'], 'financial-exploitation': ['financial-harm'], manipulated: ['financial-harm'],
  betrayal: ['betrayal'], 'friend-betrayal': ['betrayal'], 'dishonesty-discovered': ['betrayal'],
};
export const sensitiveTags = (defId: string): SensitiveTag[] => TAGS[defId] ?? [];

/** Every event id these tables name, so validation can check they all exist. */
export const referencedEventIds = (): string[] => [...CRIME, ...SOCIAL, ...Object.keys(TAGS)];
