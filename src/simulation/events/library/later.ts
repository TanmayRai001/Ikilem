import type { LifeEventDef } from '../types';
import { lonely, single, t } from './helpers';

/** Adult additions in library version 3. */
export const LATER_EVENTS: LifeEventDef[] = [
  {
    id: 'unrequited-love',
    label: 'unrequited love',
    category: 'relationships',
    domain: 'relationships',
    magnitude: 'minor',
    tone: 'negative',
    origin: 'random',
    ages: [17, 70],
    attributes: ['confidence', 'empathy'],
    photo: ['portrait-gaze', 'rain-window'],
    cooldown: 8,
    eligible: (s) => single(s),
    weight: (s) => 0.02 + t(s.traits.empathy) * 0.015,
    text: () => ({ title: 'Loves someone who does not love them back', detail: 'A friend they quietly hoped for falls for someone else. They are happy for them, mostly.' }),
    effects: { stats: { mood: -7, confidence: -2 } },
  },
  {
    id: 'unexpected-companionship',
    label: 'unexpected companionship',
    category: 'relationships',
    domain: 'relationships',
    magnitude: 'notable',
    tone: 'positive',
    origin: 'random',
    ages: [55, 80],
    attributes: ['social', 'luck'],
    photo: ['everyday-coffee', 'relationship-ride'],
    once: true,
    eligible: (s) => lonely(s) || (single(s) && s.social < 55),
    weight: (s) => 0.04 + t(s.traits.social) * 0.03,
    text: (_s, _c, r) => ({
      title: 'Unexpected companionship',
      detail: r.pick(['A neighbour with a dog that needs walking becomes a daily friend.', 'A volunteer at the library, a shared crossword, then lunches every Thursday.']),
    }),
    effects: { stats: { social: 12, mood: 10, stress: -5 } },
  },
];
